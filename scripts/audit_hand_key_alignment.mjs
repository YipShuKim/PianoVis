#!/usr/bin/env node
/**
 * Code-level hand-to-key alignment auditor for PianoVis.
 *
 * Modes:
 *   node scripts/audit_hand_key_alignment.mjs                 # Full offline kinematic scan (all public/scores/*.json)
 *   node scripts/audit_hand_key_alignment.mjs --live          # Offline scan + Playwright WebGL runtime probe
 *   node scripts/audit_hand_key_alignment.mjs --live-only     # Playwright WebGL runtime probe only
 *   node scripts/audit_hand_key_alignment.mjs --song <id>     # Filter offline scan to one song
 *   node scripts/audit_hand_key_alignment.mjs --json          # Emit JSON summary at end
 *
 * Reads the real GLB skeletons (`public/models/hands/{left,right}.glb`),
 * loads live solver constants from `src/utils/handReach.ts` and
 * `src/scene/TranslucentHands3D.ts`, and asserts:
 *   1. Zero ghost lit keys (score-lit keys === solved pressed fingertip set, 1:1)
 *   2. Zero finger conflicts or inversions (strictly monotonic unique fingers per hand/frame)
 *   3. Zero fingertip out-of-bounds (`|tipWorld.x - keyX| <= 0.40 * WHITE_KEY_PITCH`,
 *      plus black-key Z depth inside `[KEY_BACK_Z, KEY_BACK_Z + BLACK_KEY_DEPTH]`)
 *   4. Zero unreasonable cross-hand rescues (never steal cross-beat sustains, earlier
 *      onset buckets, onto an idle/empty opposite hand, or out of natural register)
 *   5. Zero note resurrections, mid-sustain hand swaps, phantom boomerang jumps
 *      (>= 15st & snap back <= 0.6s), non-score teleport/velocity spikes (>= 15st in
 *      < 0.3s or > 70 keys/sec), and zero excessive active finger spans (> 13st sim /
 *      > 10st cross-beat / > 5 polyphony)
 *
 * In `--live` mode, starts a local `vite preview` server and queries
 * `window.__PIANOVIS_AUDIT__()` via headless Playwright on key stress songs,
 * asserting 0 ghost lit keys, valid hand registers, and `maxErrKeys < 0.35`.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import * as THREE from 'three';
import { buildSync } from 'esbuild';
import { hands, createHandPlanner } from './hand_planner.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

// ---------------------------------------------------------------------------
// CLI flags
// ---------------------------------------------------------------------------
const args = process.argv.slice(2);
const FLAG_LIVE = args.includes('--live');
const FLAG_LIVE_ONLY = args.includes('--live-only');
const FLAG_OFFLINE_ONLY = args.includes('--offline-only');
const FLAG_MULTIFRAME_ONLY = args.includes('--multiframe-only');
const FLAG_JSON = args.includes('--json');
const songArgIdx = args.indexOf('--song');
const FILTER_SONG = songArgIdx >= 0 ? args[songArgIdx + 1] : null;
const RUN_OFFLINE = !FLAG_LIVE_ONLY && !FLAG_MULTIFRAME_ONLY;
const RUN_MULTIFRAME = !FLAG_LIVE_ONLY;
const RUN_LIVE = FLAG_LIVE || FLAG_LIVE_ONLY;

// Thresholds
const OFFLINE_MAX_ERR_KEYS = 0.30;
const LIVE_MAX_ERR_KEYS = 0.30;
const BEAT_EPS = 1e-6;
const TOP_N = 10;
const MIN_RIGHT_RESCUE_MIDI = 52; // E3: never pull right hand into bass register
const MAX_LEFT_RESCUE_MIDI = 72;  // C5: never pull left hand into high treble register
const MAX_RESCUE_GAP_SEMITONES = 9; // rescued note must sit within 9st of receiving hand's nearest active note
const BOOMERANG_WINDOW_SEC = 0.6;
const BOOMERANG_JUMP_SEMITONES = 15;
const BOOMERANG_RETURN_SEMITONES = 10;
const TELEPORT_WINDOW_SEC = 0.3;
const TELEPORT_JUMP_SEMITONES = 15;
const TELEPORT_VELOCITY_KEYS_PER_SEC = 70;

// Biomechanical thresholds (calibrated against GLB skeleton & mesh dimensions at HAND_SCALE=11.8)
const MAX_SPLAY_AUDIT_DEG = { 1: 52, 2: 28, 3: 28, 4: 28, 5: 34 };
const MAX_PALM_SPREAD_AUDIT = 1.25;
const THETA0_MIN_DEG = -75;
const THETA0_MAX_DEG = 45;
const MAX_BONE_LEN_DISTORTION = 0.25;
const ACTIVE_FLOAT_MAX = 0.045;
const LATERAL_CROWDING_MIN_KEYS = 0.55;
// Core phalanx capsule radii measured from GLB vertex cross-sections (scene units)
const PHALANX_CAPSULE_R = {
  1: [0.130, 0.095, 0.088],
  2: [0.092, 0.082, 0.076],
  3: [0.092, 0.082, 0.078],
  4: [0.085, 0.076, 0.074],
  5: [0.076, 0.070, 0.064],
};
// Palm body bounding spheres in aligned scene units (x multiplied by sign * spreadX)
const PALM_COLLISION_SPHERES = [
  { x: 0.0, y: -0.08, z: -0.05, r: 0.25 },
  { x: -0.28, y: -0.10, z: -0.45, r: 0.21 },
  { x: 0.18, y: -0.08, z: -0.62, r: 0.21 },
];
// Black-key side-clip core joint radii (scene units)
const SIDE_CLIP_RX = { 1: 0.084, 2: 0.068, 3: 0.072, 4: 0.068, 5: 0.058 };
const SIDE_CLIP_RZ = { 1: 0.070, 2: 0.064, 3: 0.066, 4: 0.064, 5: 0.056 };
const SIDE_CLIP_PEN_TOL = 0.012;

// ---------------------------------------------------------------------------
// Dynamic constant loader (stays synced with live TS sources)
// ---------------------------------------------------------------------------
function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function matchNum(src, regex, fallback, label) {
  const m = src.match(regex);
  if (!m) {
    console.warn(`[warn] Could not parse ${label}; using fallback ${fallback}`);
    return fallback;
  }
  const v = Number(m[1]);
  return Number.isFinite(v) ? v : fallback;
}

function parseFingerMap(src, constName, fallback, transform = (v) => v) {
  const re = new RegExp(`const\\s+${constName}[^=]*=\\s*\\{([\\s\\S]*?)\\};`);
  const block = src.match(re);
  if (!block) {
    console.warn(`[warn] Could not parse ${constName}; using fallback`);
    return { ...fallback };
  }
  const out = { ...fallback };
  for (const f of [1, 2, 3, 4, 5]) {
    const entryRe = new RegExp(`\\b${f}\\s*:\\s*([^,\\n}]+)`);
    const m = block[1].match(entryRe);
    if (!m) continue;
    const expr = m[1].trim();
    const degMatch = expr.match(/degToRad\(\s*([+-]?\d+(?:\.\d+)?)\s*\)/);
    if (degMatch) {
      out[f] = THREE.MathUtils.degToRad(Number(degMatch[1]));
      continue;
    }
    const pitchMatch = expr.match(/([+-]?\d+(?:\.\d+)?)\s*\*\s*WHITE_KEY_PITCH/);
    if (pitchMatch) {
      out[f] = Number(pitchMatch[1]) * transform(1);
      continue;
    }
    const numMatch = expr.match(/^([+-]?\d+(?:\.\d+)?)$/);
    if (numMatch) {
      out[f] = Number(numMatch[1]);
    }
  }
  return out;
}

function loadLiveConstants() {
  const musicSrc = readText('src/utils/musicTheory.ts');
  const reachSrc = fs.existsSync(path.join(ROOT, 'src/utils/handReach.ts'))
    ? readText('src/utils/handReach.ts')
    : '';
  const handsSrc = readText('src/scene/TranslucentHands3D.ts');

  const WHITE_KEY_WIDTH = matchNum(musicSrc, /export const WHITE_KEY_WIDTH\s*=\s*([0-9.]+)/, 0.23, 'WHITE_KEY_WIDTH');
  const WHITE_KEY_GAP = matchNum(musicSrc, /export const WHITE_KEY_GAP\s*=\s*([0-9.]+)/, 0.012, 'WHITE_KEY_GAP');
  const WHITE_KEY_PITCH = WHITE_KEY_WIDTH + WHITE_KEY_GAP;
  const WHITE_KEY_DEPTH = matchNum(musicSrc, /export const WHITE_KEY_DEPTH\s*=\s*([0-9.]+)/, 1.48, 'WHITE_KEY_DEPTH');
  const WHITE_KEY_HEIGHT = matchNum(musicSrc, /export const WHITE_KEY_HEIGHT\s*=\s*([0-9.]+)/, 0.22, 'WHITE_KEY_HEIGHT');
  const BLACK_KEY_WIDTH = matchNum(musicSrc, /export const BLACK_KEY_WIDTH\s*=\s*([0-9.]+)/, 0.142, 'BLACK_KEY_WIDTH');
  const BLACK_KEY_DEPTH = matchNum(musicSrc, /export const BLACK_KEY_DEPTH\s*=\s*([0-9.]+)/, 0.94, 'BLACK_KEY_DEPTH');
  const BLACK_KEY_HEIGHT = matchNum(musicSrc, /export const BLACK_KEY_HEIGHT\s*=\s*([0-9.]+)/, 0.2, 'BLACK_KEY_HEIGHT');
  const TOTAL_WHITE_KEYS = matchNum(musicSrc, /export const TOTAL_WHITE_KEYS\s*=\s*([0-9]+)/, 52, 'TOTAL_WHITE_KEYS');
  const KEY_BACK_Z = -WHITE_KEY_DEPTH / 2;
  const KEY_FRONT_Z = WHITE_KEY_DEPTH / 2;
  const BLACK_KEY_CENTER_Z = KEY_BACK_Z + BLACK_KEY_DEPTH / 2;
  const WHITE_KEY_TOP_Y = WHITE_KEY_HEIGHT;

  const MAX_HAND_SPAN_SEMITONES = matchNum(
    reachSrc || handsSrc,
    /MAX_HAND_SPAN_SEMITONES\s*=\s*([0-9]+)/,
    13,
    'MAX_HAND_SPAN_SEMITONES',
  );
  const MAX_CROSS_BEAT_SPAN_SEMITONES = matchNum(
    reachSrc,
    /MAX_CROSS_BEAT_SPAN_SEMITONES\s*=\s*([0-9]+)/,
    10,
    'MAX_CROSS_BEAT_SPAN_SEMITONES',
  );
  const OTHER_HAND_RESCUE_MAX_SPAN = matchNum(
    reachSrc,
    /OTHER_HAND_RESCUE_MAX_SPAN\s*=\s*([0-9]+)/,
    12,
    'OTHER_HAND_RESCUE_MAX_SPAN',
  );
  const HAND_ANCHOR_WINDOW_BEATS = matchNum(
    reachSrc,
    /HAND_ANCHOR_WINDOW_BEATS\s*=\s*([0-9.]+)/,
    0.06,
    'HAND_ANCHOR_WINDOW_BEATS',
  );
  const ROLLED_CHORD_MAX_STEP_BEATS = matchNum(
    reachSrc,
    /ROLLED_CHORD_MAX_STEP_BEATS\s*=\s*([0-9.]+)/,
    0.14,
    'ROLLED_CHORD_MAX_STEP_BEATS',
  );
  const ROLLED_CHORD_MAX_SPREAD_BEATS = matchNum(
    reachSrc,
    /ROLLED_CHORD_MAX_SPREAD_BEATS\s*=\s*([0-9.]+)/,
    0.3,
    'ROLLED_CHORD_MAX_SPREAD_BEATS',
  );
  const ROLLED_CHORD_MAX_END_DIFF_BEATS = matchNum(
    reachSrc,
    /ROLLED_CHORD_MAX_END_DIFF_BEATS\s*=\s*([0-9.]+)/,
    0.25,
    'ROLLED_CHORD_MAX_END_DIFF_BEATS',
  );
  const ROLLED_CHORD_MIN_OVERLAP_BEATS = matchNum(
    reachSrc,
    /ROLLED_CHORD_MIN_OVERLAP_BEATS\s*=\s*([0-9.]+)/,
    0.2,
    'ROLLED_CHORD_MIN_OVERLAP_BEATS',
  );
  const MAX_HAND_POLYPHONY = matchNum(
    reachSrc,
    /MAX_HAND_POLYPHONY\s*=\s*([0-9]+)/,
    5,
    'MAX_HAND_POLYPHONY',
  );

  const HAND_SCALE = matchNum(handsSrc, /const HAND_SCALE\s*=\s*([0-9.]+)/, 11.8, 'HAND_SCALE');
  const FINGER_SPREAD_X = parseFingerMap(
    handsSrc,
    'FINGER_SPREAD_X',
    {
      1: -2.55 * WHITE_KEY_PITCH,
      2: -0.95 * WHITE_KEY_PITCH,
      3: 0.15 * WHITE_KEY_PITCH,
      4: 1.15 * WHITE_KEY_PITCH,
      5: 2.05 * WHITE_KEY_PITCH,
    },
    () => WHITE_KEY_PITCH,
  );
  const WHITE_STRIKE_Z_OFFSET = parseFingerMap(handsSrc, 'WHITE_STRIKE_Z_OFFSET', {
    1: -0.24,
    2: -0.5,
    3: -0.56,
    4: -0.48,
    5: -0.36,
  });
  const ACTIVE_MAX_SPLAY_RAD = parseFingerMap(handsSrc, 'ACTIVE_MAX_SPLAY_RAD', {
    1: THREE.MathUtils.degToRad(42),
    2: THREE.MathUtils.degToRad(28),
    3: THREE.MathUtils.degToRad(24),
    4: THREE.MathUtils.degToRad(26),
    5: THREE.MathUtils.degToRad(34),
  });

  const MIN_PALM_SEPARATION_X =
    matchNum(handsSrc, /MIN_PALM_SEPARATION_X\s*=\s*WHITE_KEY_PITCH\s*\*\s*([0-9.]+)/, 4.4, 'MIN_PALM_SEPARATION_X') *
    WHITE_KEY_PITCH;
  const IDLE_YIELD_PALM_SEPARATION_X =
    matchNum(handsSrc, /IDLE_YIELD_PALM_SEPARATION_X\s*=\s*WHITE_KEY_PITCH\s*\*\s*([0-9.]+)/, 9.2, 'IDLE_YIELD_PALM_SEPARATION_X') *
    WHITE_KEY_PITCH;
  const BOTH_IDLE_PALM_SEPARATION_X =
    matchNum(handsSrc, /BOTH_IDLE_PALM_SEPARATION_X\s*=\s*WHITE_KEY_PITCH\s*\*\s*([0-9.]+)/, 8.6, 'BOTH_IDLE_PALM_SEPARATION_X') *
    WHITE_KEY_PITCH;
  const CROSSING_TRIGGER_GAP_X =
    matchNum(handsSrc, /CROSSING_TRIGGER_GAP_X\s*=\s*WHITE_KEY_PITCH\s*\*\s*([0-9.]+)/, 0.5, 'CROSSING_TRIGGER_GAP_X') *
    WHITE_KEY_PITCH;
  const MAX_PUSH_REACH_OFFSET_X =
    matchNum(handsSrc, /MAX_PUSH_REACH_OFFSET_X\s*=\s*WHITE_KEY_PITCH\s*\*\s*([0-9.]+)/, 1.45, 'MAX_PUSH_REACH_OFFSET_X') *
    WHITE_KEY_PITCH;
  const MAX_COLLISION_YAW_RAD = matchNum(
    handsSrc,
    /MAX_COLLISION_YAW_RAD\s*=\s*([0-9.]+)/,
    0.26,
    'MAX_COLLISION_YAW_RAD',
  );
  const CROSSING_LIFT_Y = matchNum(handsSrc, /CROSSING_LIFT_Y\s*=\s*([0-9.]+)/, 0.36, 'CROSSING_LIFT_Y');
  const CROSSING_UPPER_SHIFT_Z = matchNum(
    handsSrc,
    /CROSSING_UPPER_SHIFT_Z\s*=\s*([+-]?[0-9.]+)/,
    -0.08,
    'CROSSING_UPPER_SHIFT_Z',
  );
  const CROSSING_LOWER_SHIFT_Z = matchNum(
    handsSrc,
    /CROSSING_LOWER_SHIFT_Z\s*=\s*([+-]?[0-9.]+)/,
    0.06,
    'CROSSING_LOWER_SHIFT_Z',
  );

  // Palm wide-chord spread parameters
  const wideSpanMatch = handsSrc.match(
    /wideT\s*=\s*Math\.max\(\s*0,\s*Math\.min\(\s*1,\s*\(activeSpanKeys\s*-\s*([0-9.]+)\)\s*\/\s*([0-9.]+)\s*\)\)/,
  );
  const WIDE_SPAN_START = wideSpanMatch ? Number(wideSpanMatch[1]) : 4.0;
  const WIDE_SPAN_RANGE = wideSpanMatch ? Number(wideSpanMatch[2]) : 3.5;

  const palmSpreadMatch = handsSrc.match(
    /targetPalmSpreadX\s*=\s*1\.0\s*\+\s*wideT\s*\*\s*([0-9.]+)/,
  );
  const WIDE_SPREAD_GAIN = palmSpreadMatch ? Number(palmSpreadMatch[1]) : 0.24;

  const wideArchDropMatch = handsSrc.match(/wideArchDropY\s*=\s*wideT\s*\*\s*([0-9.]+)/);
  const WIDE_ARCH_DROP_Y = wideArchDropMatch ? Number(wideArchDropMatch[1]) : 0.22;

  const wideZShiftMatch = handsSrc.match(/targetPalmZ\s*=[\s\S]{0,80}?-\s*wideT\s*\*\s*([0-9.]+)/);
  const WIDE_SHIFT_Z = wideZShiftMatch ? Number(wideZShiftMatch[1]) : 0;

  // Black key Z shifts
  const blackWideMatch = handsSrc.match(
    /isWideBlackChord\s*=\s*needsBlackReach\s*&&\s*activeSpanX\s*>=\s*WHITE_KEY_PITCH\s*\*\s*([0-9.]+)/,
  );
  const WIDE_BLACK_SPAN_KEYS = blackWideMatch ? Number(blackWideMatch[1]) : 4.2;

  const blackShiftMatchNew = handsSrc.match(
    /const blackShiftZ\s*=\s*thumbNeedsBlack\s*\?\s*([+-]?[0-9.]+)\s*:\s*isWideBlackChord\s*\?\s*([+-]?[0-9.]+)\s*:\s*(?:hasInnerSemitonePair\s*\?\s*[+-]?[0-9.]+\s*:\s*)?needsBlackReach\s*\?\s*([+-]?[0-9.]+)\s*:\s*thumbActive\s*\?\s*([+-]?[0-9.]+)/,
  );
  const blackShiftMatchOld = handsSrc.match(
    /const blackShiftZ\s*=\s*isWideBlackChord\s*\?\s*([+-]?[0-9.]+)\s*:\s*thumbNeedsBlack\s*\?\s*([+-]?[0-9.]+)\s*:\s*needsBlackReach\s*\?\s*([+-]?[0-9.]+)/,
  );
  const BLACK_SHIFT_THUMB_Z = blackShiftMatchNew
    ? Number(blackShiftMatchNew[1])
    : blackShiftMatchOld
      ? Number(blackShiftMatchOld[2])
      : -0.52;
  const BLACK_SHIFT_WIDE_Z = blackShiftMatchNew
    ? Number(blackShiftMatchNew[2])
    : blackShiftMatchOld
      ? Number(blackShiftMatchOld[1])
      : -0.26;
  const BLACK_SHIFT_Z = blackShiftMatchNew
    ? Number(blackShiftMatchNew[3])
    : blackShiftMatchOld
      ? Number(blackShiftMatchOld[3])
      : -0.22;
  const THUMB_WHITE_SHIFT_Z = blackShiftMatchNew ? Number(blackShiftMatchNew[4]) : 0;

  // Base palm position offsets & clearance parameters
  const palmYMatch = handsSrc.match(/WHITE_KEY_TOP_Y\s*\+\s*([0-9.]+)\s*-\s*wideArchDropY/);
  const PALM_BASE_Y_OFFSET = palmYMatch ? Number(palmYMatch[1]) : 0.27;
  const palmZMatch = handsSrc.match(/targetPalmZ\s*=\s*KEY_FRONT_Z\s*\+\s*([0-9.]+)/);
  const PALM_BASE_Z_OFFSET = palmZMatch ? Number(palmZMatch[1]) : 1.24;
  const pitchMatch = handsSrc.match(/rig\.targetPitch\s*=\s*([+-]?[0-9.]+)/);
  const PALM_BASE_PITCH = pitchMatch ? Number(pitchMatch[1]) : -0.022;
  const pitchVelMatch = handsSrc.match(/targetPitch[\s\S]{0,120}?-rig\.weightImpulse\s*\*\s*([0-9.]+)/);
  const PALM_PITCH_VEL_FACTOR = pitchVelMatch ? Number(pitchVelMatch[1]) : 0.018;
  const rollMatch = handsSrc.match(/rig\.targetRoll\s*=\s*-rig\.sign\s*\*\s*\(\s*([0-9.]+)/);
  const PALM_BASE_ROLL = rollMatch ? Number(rollMatch[1]) : 0.025;
  const weightDropMatch = handsSrc.match(/weightDropY\s*=\s*settings\.showDynamics\s*\?\s*rig\.weightImpulse\s*\*\s*([0-9.]+)/);
  const WEIGHT_DROP_Y = weightDropMatch ? Number(weightDropMatch[1]) : 0.05;
  const blackLiftMatch = handsSrc.match(/blackLiftY\s*=[\s\S]{0,120}?BLACK_KEY_HEIGHT\s*\*\s*([0-9.]+)/);
  const BLACK_LIFT_Y_FACTOR = blackLiftMatch ? Number(blackLiftMatch[1]) : 0.45;
  const blackLiftThresholdMatch = handsSrc.match(/blackLiftY\s*=\s*Math\.min\(\s*1,\s*Math\.max\(\s*0,\s*-blackShiftZ\s*-\s*([0-9.]+)\s*\)\s*\/\s*([0-9.]+)/);
  const BLACK_LIFT_SHIFT_MIN = blackLiftThresholdMatch ? Number(blackLiftThresholdMatch[1]) : 0.06;
  const BLACK_LIFT_SHIFT_SPAN = blackLiftThresholdMatch ? Number(blackLiftThresholdMatch[2]) : 0.16;

  const tipYThumbMatch = handsSrc.match(/tmpVecB\.y\s*\+=\s*chain\.isThumb\s*\?\s*([0-9.]+)\s*:\s*([0-9.]+)/);
  const TIP_Y_PAD_THUMB = tipYThumbMatch ? Number(tipYThumbMatch[1]) : 0.042;
  const TIP_Y_PAD_FINGER = tipYThumbMatch ? Number(tipYThumbMatch[2]) : 0.036;
  const ACTIVE_TIP_Y_PAD = handsSrc.includes('const ACTIVE_TIP_Y_PAD')
    ? parseFingerMap(handsSrc, 'ACTIVE_TIP_Y_PAD', {
        1: TIP_Y_PAD_THUMB,
        2: TIP_Y_PAD_FINGER,
        3: TIP_Y_PAD_FINGER,
        4: TIP_Y_PAD_FINGER,
        5: TIP_Y_PAD_FINGER,
      })
    : {
        1: TIP_Y_PAD_THUMB,
        2: TIP_Y_PAD_FINGER,
        3: TIP_Y_PAD_FINGER,
        4: TIP_Y_PAD_FINGER,
        5: TIP_Y_PAD_FINGER,
      };

  const IDLE_MAX_SPLAY_RAD = parseFingerMap(handsSrc, 'IDLE_MAX_SPLAY_RAD', {
    1: THREE.MathUtils.degToRad(24),
    2: THREE.MathUtils.degToRad(12),
    3: THREE.MathUtils.degToRad(10),
    4: THREE.MathUtils.degToRad(11),
    5: THREE.MathUtils.degToRad(14),
  });

  const IDLE_HOVER_MARGIN = handsSrc.includes('const IDLE_HOVER_MARGIN')
    ? matchNum(handsSrc, /const\s+IDLE_HOVER_MARGIN\s*=\s*([0-9.]+)/, 0.03, 'IDLE_HOVER_MARGIN')
    : 0;
  const IDLE_JOINT_MARGIN = handsSrc.includes('const IDLE_JOINT_MARGIN')
    ? matchNum(handsSrc, /const\s+IDLE_JOINT_MARGIN\s*=\s*([0-9.]+)/, 0.018, 'IDLE_JOINT_MARGIN')
    : 0;
  const PALM_CLEARANCE_MARGIN = handsSrc.includes('const PALM_CLEARANCE_MARGIN')
    ? matchNum(handsSrc, /const\s+PALM_CLEARANCE_MARGIN\s*=\s*([0-9.]+)/, 0.015, 'PALM_CLEARANCE_MARGIN')
    : 0;
  const PALM_MIN_Y_OFFSET = handsSrc.includes('const PALM_MIN_Y_OFFSET')
    ? matchNum(handsSrc, /const\s+PALM_MIN_Y_OFFSET\s*=\s*([0-9.]+)/, 0.37, 'PALM_MIN_Y_OFFSET')
    : 0;
  const hasKeySurfaceClearance =
    handsSrc.includes('getKeySurfaceHeightAt(') && handsSrc.includes('applyIdleFingerClearance');
  const hasPalmUndersideFloor = handsSrc.includes('enforcePalmUndersideClearance');

  // Wide chord midpoint blending
  const wideMidMatch = handsSrc.match(
    /activeSpanX\s*>\s*WHITE_KEY_PITCH\s*\*\s*([0-9.]+)[\s\S]*?([0-9.]+)\s*\*\s*WHITE_KEY_PITCH\s*\*\s*rig\.sign[\s\S]*?weightedPalmX\s*\*\s*([0-9.]+)\s*\+\s*midpointX\s*\*\s*weightSum\s*\*\s*([0-9.]+)/,
  );
  const WIDE_MID_TRIGGER_KEYS = wideMidMatch ? Number(wideMidMatch[1]) : 4.0;
  const WIDE_MID_PINKY_BIAS = wideMidMatch ? Number(wideMidMatch[2]) : 0.52;
  const WIDE_MID_W_OLD = wideMidMatch ? Number(wideMidMatch[3]) : 0.35;
  const WIDE_MID_W_MID = wideMidMatch ? Number(wideMidMatch[4]) : 0.65;

  const palmSpreadOffsetMatch = handsSrc.match(/offsetX\s*\*\s*([0-9.]+)/);
  const PALM_FINGER_OFFSET_WEIGHT = palmSpreadOffsetMatch ? Number(palmSpreadOffsetMatch[1]) : 0.9;

  const parseNumArray = (src, name, fallback) => {
    const m = src.match(new RegExp(`const\\s+${name}\\s*=\\s*\\[([^\\]]+)\\]`));
    if (!m) return fallback.slice();
    const nums = m[1].split(',').map((s) => Number(s.trim())).filter((n) => Number.isFinite(n));
    return nums.length === fallback.length ? nums : fallback.slice();
  };
  const REACH_MIN = parseNumArray(handsSrc, 'REACH_MIN', [0, -3.28, -3.65, -2.9, -1.85, -0.55]);
  const REACH_MAX = parseNumArray(handsSrc, 'REACH_MAX', [0, -0.45, 1.1, 2.45, 3.45, 3.86]);
  const transferSpreadCapMatch = handsSrc.match(/Math\.min\(\s*(?:MAX_PALM_SPREAD_X|([0-9.]+))\s*,\s*next\.spread\s*\+\s*step/);
  const maxSpreadConstMatch = handsSrc.match(/const\s+MAX_PALM_SPREAD_X\s*=\s*([0-9.]+)/);
  const MAX_TRANSFER_SPREAD = maxSpreadConstMatch
    ? Number(maxSpreadConstMatch[1])
    : transferSpreadCapMatch && transferSpreadCapMatch[1]
      ? Number(transferSpreadCapMatch[1])
      : 1.0 + WIDE_SPREAD_GAIN;
  const hasInterFingerSep = handsSrc.includes('enforceInterFingerSeparation');
  const hasWhiteSlotOffset = handsSrc.includes('getWhiteKeySlotOffsetX');
  const hasUniversalBlackZ = handsSrc.includes('anyBlack') && handsSrc.includes('thumbBlack');
  const hasSplayConeRefine = handsSrc.includes('refineActivePalmForSplayCones');
  const hasWhiteAlleyRefine = handsSrc.includes('refineActiveWhiteKeyAlley');
  const hasTwoHand3DClearance = handsSrc.includes('enforceTwoHand3DClearance');

  return {
    WHITE_KEY_WIDTH,
    WHITE_KEY_GAP,
    WHITE_KEY_PITCH,
    WHITE_KEY_DEPTH,
    WHITE_KEY_HEIGHT,
    BLACK_KEY_WIDTH,
    BLACK_KEY_DEPTH,
    BLACK_KEY_HEIGHT,
    TOTAL_WHITE_KEYS,
    KEY_BACK_Z,
    KEY_FRONT_Z,
    BLACK_KEY_CENTER_Z,
    WHITE_KEY_TOP_Y,
    MAX_HAND_SPAN_SEMITONES,
    MAX_CROSS_BEAT_SPAN_SEMITONES,
    OTHER_HAND_RESCUE_MAX_SPAN,
    HAND_ANCHOR_WINDOW_BEATS,
    ROLLED_CHORD_MAX_STEP_BEATS,
    ROLLED_CHORD_MAX_SPREAD_BEATS,
    ROLLED_CHORD_MAX_END_DIFF_BEATS,
    ROLLED_CHORD_MIN_OVERLAP_BEATS,
    MAX_HAND_POLYPHONY,
    HAND_SCALE,
    INV_HAND_SCALE: 1 / HAND_SCALE,
    FINGER_SPREAD_X,
    WHITE_STRIKE_Z_OFFSET,
    ACTIVE_MAX_SPLAY_RAD,
    REACH_MIN,
    REACH_MAX,
    MAX_TRANSFER_SPREAD,
    hasInterFingerSep,
    hasWhiteSlotOffset,
    hasUniversalBlackZ,
    hasSplayConeRefine,
    hasWhiteAlleyRefine,
    hasTwoHand3DClearance,
    MIN_PALM_SEPARATION_X,
    IDLE_YIELD_PALM_SEPARATION_X,
    BOTH_IDLE_PALM_SEPARATION_X,
    CROSSING_TRIGGER_GAP_X,
    MAX_PUSH_REACH_OFFSET_X,
    MAX_COLLISION_YAW_RAD,
    CROSSING_LIFT_Y,
    CROSSING_UPPER_SHIFT_Z,
    CROSSING_LOWER_SHIFT_Z,
    WIDE_SPAN_START,
    WIDE_SPAN_RANGE,
    WIDE_SPREAD_GAIN,
    WIDE_ARCH_DROP_Y,
    WIDE_SHIFT_Z,
    WIDE_BLACK_SPAN_KEYS,
    BLACK_SHIFT_WIDE_Z,
    BLACK_SHIFT_THUMB_Z,
    BLACK_SHIFT_Z,
    THUMB_WHITE_SHIFT_Z,
    PALM_BASE_Y_OFFSET,
    PALM_BASE_Z_OFFSET,
    PALM_BASE_PITCH,
    PALM_PITCH_VEL_FACTOR,
    PALM_BASE_ROLL,
    WEIGHT_DROP_Y,
    BLACK_LIFT_Y_FACTOR,
    BLACK_LIFT_SHIFT_MIN,
    BLACK_LIFT_SHIFT_SPAN,
    TIP_Y_PAD_THUMB,
    TIP_Y_PAD_FINGER,
    ACTIVE_TIP_Y_PAD,
    IDLE_MAX_SPLAY_RAD,
    IDLE_HOVER_MARGIN,
    IDLE_JOINT_MARGIN,
    PALM_CLEARANCE_MARGIN,
    PALM_MIN_Y_OFFSET,
    hasKeySurfaceClearance,
    hasPalmUndersideFloor,
    WIDE_MID_TRIGGER_KEYS,
    WIDE_MID_PINKY_BIAS,
    WIDE_MID_W_OLD,
    WIDE_MID_W_MID,
    PALM_FINGER_OFFSET_WEIGHT,
    sharedHandReachWired:
      fs.existsSync(path.join(ROOT, 'src/utils/handReach.ts')) &&
      readText('src/scene/PianoKeyboard3D.ts').includes('resolvePhysicalTwoHandNotes') &&
      handsSrc.includes('resolvePhysicalTwoHandNotes') &&
      readText('src/scene/WaterfallNotes3D.ts').includes('resolvePhysicalTwoHandNotes'),
    planHandsPrunesReleased:
      handsSrc.includes('planHands(') &&
      handsSrc.includes('keptActive') &&
      handsSrc.includes('rescuedHandById'),
  };
}

function loadSongBpmMap() {
  const bpmMap = {};
  const catDir = path.join(ROOT, 'src/data/catalog');
  if (!fs.existsSync(catDir)) return bpmMap;
  for (const cf of fs.readdirSync(catDir).filter((f) => f.endsWith('.ts'))) {
    const txt = fs.readFileSync(path.join(catDir, cf), 'utf8');
    const blocks = txt.split(/\{\s*id:\s*["']/);
    for (let i = 1; i < blocks.length; i++) {
      const idM = blocks[i].match(/^([^"']+)["']/);
      const scoreM = blocks[i].match(/scoreUrl:\s*["']\/scores\/([^"']+)\.json["']/);
      const bpmM = blocks[i].match(/bpm:\s*([0-9.]+)/);
      if (bpmM) {
        const bpm = Number(bpmM[1]);
        if (Number.isFinite(bpm) && bpm > 0) {
          if (idM) bpmMap[idM[1]] = bpm;
          if (scoreM) bpmMap[scoreM[1]] = bpm;
        }
      }
    }
  }
  return bpmMap;
}

// ---------------------------------------------------------------------------
// Piano geometry (matches src/utils/musicTheory.ts)
// ---------------------------------------------------------------------------
const BLACK_KEY_PCS = new Set([1, 3, 6, 8, 10]);
const BLACK_KEY_OPTICAL_OFFSETS = {
  1: -0.07,
  3: 0.07,
  6: -0.08,
  8: 0,
  10: 0.08,
};
const MIN_MIDI = 21;
const MAX_MIDI = 108;

function isBlackKey(midi) {
  return BLACK_KEY_PCS.has(((Math.round(midi) % 12) + 12) % 12);
}

const WHITE_INDEX_BY_MIDI = new Int16Array(128);
(() => {
  let whiteIdx = 0;
  for (let m = MIN_MIDI; m <= MAX_MIDI; m++) {
    if (isBlackKey(m)) {
      WHITE_INDEX_BY_MIDI[m] = whiteIdx - 1;
    } else {
      WHITE_INDEX_BY_MIDI[m] = whiteIdx;
      whiteIdx++;
    }
  }
})();

function buildKeySpecs(C) {
  const specs = new Array(128);
  const whiteIndexToX = (wi) => (wi - (C.TOTAL_WHITE_KEYS - 1) / 2) * C.WHITE_KEY_PITCH;
  for (let m = 0; m < 128; m++) {
    const clamped = Math.max(MIN_MIDI, Math.min(MAX_MIDI, m));
    const black = isBlackKey(clamped);
    const whiteIndex = WHITE_INDEX_BY_MIDI[clamped];
    if (!black) {
      specs[m] = {
        midi: clamped,
        isBlack: false,
        x: whiteIndexToX(whiteIndex),
        width: C.WHITE_KEY_WIDTH,
        depth: C.WHITE_KEY_DEPTH,
        height: C.WHITE_KEY_HEIGHT,
        whiteIndex,
      };
    } else {
      const pc = ((clamped % 12) + 12) % 12;
      const prevWhiteX = whiteIndexToX(whiteIndex);
      const nextWhiteX = whiteIndexToX(whiteIndex + 1);
      const opticalOffset = (BLACK_KEY_OPTICAL_OFFSETS[pc] ?? 0) * C.WHITE_KEY_PITCH;
      specs[m] = {
        midi: clamped,
        isBlack: true,
        x: (prevWhiteX + nextWhiteX) / 2 + opticalOffset,
        width: C.BLACK_KEY_WIDTH,
        depth: C.BLACK_KEY_DEPTH,
        height: C.BLACK_KEY_HEIGHT,
        whiteIndex,
      };
    }
  }
  return specs;
}

// ---------------------------------------------------------------------------
// Real GLB v2 skeleton loader (left.glb & right.glb)
// ---------------------------------------------------------------------------
const FINGER_BONE_NAMES = {
  1: ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'],
  2: [
    'index-finger-phalanx-proximal',
    'index-finger-phalanx-intermediate',
    'index-finger-phalanx-distal',
    'index-finger-tip',
  ],
  3: [
    'middle-finger-phalanx-proximal',
    'middle-finger-phalanx-intermediate',
    'middle-finger-phalanx-distal',
    'middle-finger-tip',
  ],
  4: [
    'ring-finger-phalanx-proximal',
    'ring-finger-phalanx-intermediate',
    'ring-finger-phalanx-distal',
    'ring-finger-tip',
  ],
  5: [
    'pinky-finger-phalanx-proximal',
    'pinky-finger-phalanx-intermediate',
    'pinky-finger-phalanx-distal',
    'pinky-finger-tip',
  ],
};

function parseHandGLB(relPath, hand) {
  const fullPath = path.join(ROOT, relPath);
  const buf = fs.readFileSync(fullPath);
  const magic = buf.readUInt32LE(0);
  if (magic !== 0x46546c67) {
    throw new Error(`${relPath}: invalid GLB magic 0x${magic.toString(16)}`);
  }
  const version = buf.readUInt32LE(4);
  if (version !== 2) {
    throw new Error(`${relPath}: unsupported GLB version ${version}`);
  }
  const jsonLen = buf.readUInt32LE(12);
  const chunkType = buf.readUInt32LE(16);
  if (chunkType !== 0x4e4f534a) {
    throw new Error(`${relPath}: expected JSON chunk first`);
  }
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const nodes = gltf.nodes || [];

  // Map parent index to verify flat Armature structure (compose matrix if nested)
  const parentOf = new Int32Array(nodes.length).fill(-1);
  for (let i = 0; i < nodes.length; i++) {
    const ch = nodes[i].children;
    if (!ch) continue;
    for (const ci of ch) parentOf[ci] = i;
  }

  const nodeMat = (idx) => {
    const n = nodes[idx];
    const t = n.translation ?? [0, 0, 0];
    const r = n.rotation ?? [0, 0, 0, 1];
    const s = n.scale ?? [1, 1, 1];
    const m = new THREE.Matrix4();
    m.compose(
      new THREE.Vector3(t[0], t[1], t[2]),
      new THREE.Quaternion(r[0], r[1], r[2], r[3]),
      new THREE.Vector3(s[0], s[1], s[2]),
    );
    return m;
  };

  const nodeByName = new Map();
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].name) nodeByName.set(nodes[i].name, i);
  }

  const armIdx = nodeByName.get('Armature');
  const getArmTransform = (name) => {
    const idx = nodeByName.get(name);
    if (idx === undefined) throw new Error(`${relPath}: missing bone '${name}'`);
    const n = nodes[idx];
    if (parentOf[idx] === armIdx || parentOf[idx] === -1) {
      const t = n.translation ?? [0, 0, 0];
      const r = n.rotation ?? [0, 0, 0, 1];
      return {
        pos: new THREE.Vector3(t[0], t[1], t[2]),
        quat: new THREE.Quaternion(r[0], r[1], r[2], r[3]),
      };
    }
    // Nested bone fallback: accumulate local-to-Armature matrix
    const chain = [];
    let cur = idx;
    while (cur !== -1 && cur !== armIdx) {
      chain.push(cur);
      cur = parentOf[cur];
    }
    const world = new THREE.Matrix4();
    for (let k = chain.length - 1; k >= 0; k--) {
      world.multiply(nodeMat(chain[k]));
    }
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    world.decompose(pos, quat, scl);
    return { pos, quat };
  };

  const wrist = getArmTransform('wrist');
  const restAlignQuat = wrist.quat.clone().invert();

  const chains = [];
  for (const f of [1, 2, 3, 4, 5]) {
    const names = FINGER_BONE_NAMES[f];
    const joints = names.map((nm) => getArmTransform(nm));
    const restPosAligned = joints.map((j) =>
      j.pos.clone().sub(wrist.pos).applyQuaternion(restAlignQuat),
    );
    const d0 = restPosAligned[1].clone().sub(restPosAligned[0]);
    const d1 = restPosAligned[2].clone().sub(restPosAligned[1]);
    const d2 = restPosAligned[3].clone().sub(restPosAligned[2]);
    const l0 = Math.max(0.001, d0.length());
    const l1 = Math.max(0.001, d1.length());
    const l2 = Math.max(0.001, d2.length());
    const tipSpan = restPosAligned[3].clone().sub(restPosAligned[0]);
    const restYaw = Math.atan2(tipSpan.x, -tipSpan.z);
    chains.push({
      finger: f,
      isThumb: f === 1,
      restPosAligned,
      lengths: [l0, l1, l2],
      totalLen: l0 + l1 + l2,
      restYaw,
    });
  }

  return {
    hand,
    sign: hand === 'right' ? 1 : -1,
    wristRestPos: wrist.pos,
    wristRestQuat: wrist.quat,
    restAlignQuat,
    chains,
  };
}

// ---------------------------------------------------------------------------
// Live handReach helpers (invokes actual src/utils/handReach.ts directly)
// ---------------------------------------------------------------------------
const _leftRaw = [];
const _rightRaw = [];
const _buckets = [];

function dedupHand(activeNotes, hand, out) {
  out.length = 0;
  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i];
    if (n.hand !== hand) continue;
    let foundIdx = -1;
    for (let j = 0; j < out.length; j++) {
      if (out[j].midi === n.midi) {
        foundIdx = j;
        break;
      }
    }
    if (foundIdx === -1) {
      out.push(n);
    } else {
      const prev = out[foundIdx];
      if (
        n.startBeat > prev.startBeat ||
        (n.startBeat === prev.startBeat && n.velocity > prev.velocity)
      ) {
        out[foundIdx] = n;
      }
    }
  }
}

function sortByMidiAsc(arr) {
  for (let i = 1; i < arr.length; i++) {
    const cur = arr[i];
    let j = i - 1;
    while (j >= 0 && arr[j].midi > cur.midi) {
      arr[j + 1] = arr[j];
      j--;
    }
    arr[j + 1] = cur;
  }
}

function computeRolledAnchorInfo(sorted, C) {
  const len = sorted.length;
  if (len === 0) return { cutoff: -Infinity, baseCutoff: -Infinity, isRolled: false };

  let latestBeat = -Infinity;
  for (let i = 0; i < len; i++) {
    if (sorted[i].startBeat > latestBeat) latestBeat = sorted[i].startBeat;
  }
  const baseCutoff = latestBeat - C.HAND_ANCHOR_WINDOW_BEATS;
  if (len <= 1) return { cutoff: baseCutoff, baseCutoff, isRolled: false };

  let anchorCount = 0;
  let anchorMinMidi = Infinity;
  let anchorMaxMidi = -Infinity;
  let anchorMinStart = Infinity;
  let anchorMinEnd = Infinity;
  let anchorMaxEnd = -Infinity;
  const earlier = [];
  for (let i = 0; i < len; i++) {
    const n = sorted[i];
    if (n.startBeat >= baseCutoff) {
      anchorCount++;
      if (n.midi < anchorMinMidi) anchorMinMidi = n.midi;
      if (n.midi > anchorMaxMidi) anchorMaxMidi = n.midi;
      if (n.startBeat < anchorMinStart) anchorMinStart = n.startBeat;
      const endBeat = n.startBeat + n.durationBeats;
      if (endBeat < anchorMinEnd) anchorMinEnd = endBeat;
      if (endBeat > anchorMaxEnd) anchorMaxEnd = endBeat;
    } else {
      earlier.push(n);
    }
  }
  if (
    earlier.length === 0 ||
    anchorCount === 0 ||
    anchorCount >= C.MAX_HAND_POLYPHONY ||
    anchorMaxMidi - anchorMinMidi > C.MAX_HAND_SPAN_SEMITONES
  ) {
    return { cutoff: baseCutoff, baseCutoff, isRolled: false };
  }

  earlier.sort((a, b) => b.startBeat - a.startBeat);
  const buckets = [];
  for (let i = 0; i < earlier.length; i++) {
    const n = earlier[i];
    let bucket = null;
    for (let b = 0; b < buckets.length; b++) {
      if (Math.abs(buckets[b].repBeat - n.startBeat) <= C.HAND_ANCHOR_WINDOW_BEATS) {
        bucket = buckets[b];
        break;
      }
    }
    if (!bucket) {
      bucket = { repBeat: n.startBeat, notes: [] };
      buckets.push(bucket);
    }
    bucket.notes.push(n);
  }

  let cutoff = baseCutoff;
  let totalStep = 0;
  let rollDir = 0;
  for (let b = 0; b < buckets.length; b++) {
    const bNotes = buckets[b].notes;
    if (anchorCount + bNotes.length > C.MAX_HAND_POLYPHONY) break;

    let bMinStart = Infinity;
    let bMaxStart = -Infinity;
    let bMinMidi = Infinity;
    let bMaxMidi = -Infinity;
    let bMinEnd = Infinity;
    let bMaxEnd = -Infinity;
    for (let k = 0; k < bNotes.length; k++) {
      const n = bNotes[k];
      if (n.startBeat < bMinStart) bMinStart = n.startBeat;
      if (n.startBeat > bMaxStart) bMaxStart = n.startBeat;
      if (n.midi < bMinMidi) bMinMidi = n.midi;
      if (n.midi > bMaxMidi) bMaxMidi = n.midi;
      const endBeat = n.startBeat + n.durationBeats;
      if (endBeat < bMinEnd) bMinEnd = endBeat;
      if (endBeat > bMaxEnd) bMaxEnd = endBeat;
    }

    if (anchorMinStart - bMaxStart > C.ROLLED_CHORD_MAX_STEP_BEATS + BEAT_EPS) break;
    if (latestBeat - bMinStart > C.ROLLED_CHORD_MAX_SPREAD_BEATS + BEAT_EPS) break;

    const nextMinMidi = bMinMidi < anchorMinMidi ? bMinMidi : anchorMinMidi;
    const nextMaxMidi = bMaxMidi > anchorMaxMidi ? bMaxMidi : anchorMaxMidi;
    if (nextMaxMidi - nextMinMidi > C.MAX_HAND_SPAN_SEMITONES) break;

    const nextMinEnd = bMinEnd < anchorMinEnd ? bMinEnd : anchorMinEnd;
    const nextMaxEnd = bMaxEnd > anchorMaxEnd ? bMaxEnd : anchorMaxEnd;
    const endsMatch = nextMaxEnd - nextMinEnd <= C.ROLLED_CHORD_MAX_END_DIFF_BEATS + BEAT_EPS;

    let nextRollDir = rollDir;
    let isMonotonic = false;
    if (bMaxMidi < anchorMinMidi && (rollDir === 0 || rollDir === 1)) {
      isMonotonic = true;
      nextRollDir = 1;
    } else if (bMinMidi > anchorMaxMidi && (rollDir === 0 || rollDir === -1)) {
      isMonotonic = true;
      nextRollDir = -1;
    }
    const sustainedTogether =
      isMonotonic && nextMinEnd - latestBeat >= C.ROLLED_CHORD_MIN_OVERLAP_BEATS - BEAT_EPS;

    if (!endsMatch && !sustainedTogether) break;
    const step = anchorMinStart - bMaxStart;
    if (step > hands.ROLLED_CHORD_TIGHT_STEP_BEATS + BEAT_EPS && (!endsMatch || !sustainedTogether)) break;

    anchorCount += bNotes.length;
    anchorMinMidi = nextMinMidi;
    anchorMaxMidi = nextMaxMidi;
    anchorMinStart = bMinStart;
    anchorMinEnd = nextMinEnd;
    anchorMaxEnd = nextMaxEnd;
    rollDir = nextRollDir;
    totalStep += step;
    if (totalStep <= (b + 1) * hands.ROLLED_CHORD_TIGHT_STEP_BEATS + BEAT_EPS) {
      cutoff = anchorMinStart - BEAT_EPS;
    }
  }

  return {
    cutoff,
    baseCutoff,
    isRolled: cutoff < baseCutoff,
  };
}

function handNeedsRelief(sorted, C) {
  const len = sorted.length;
  if (len <= 1) return false;
  if (len > C.MAX_HAND_POLYPHONY) return true;
  if (sorted[len - 1].midi - sorted[0].midi > C.MAX_HAND_SPAN_SEMITONES) return true;

  const { cutoff } = computeRolledAnchorInfo(sorted, C);
  let anchorMin = Infinity;
  let anchorMax = -Infinity;
  let hasEarlier = false;
  for (let i = 0; i < len; i++) {
    const n = sorted[i];
    if (n.startBeat >= cutoff) {
      if (n.midi < anchorMin) anchorMin = n.midi;
      if (n.midi > anchorMax) anchorMax = n.midi;
    } else {
      hasEarlier = true;
    }
  }
  if (!hasEarlier) return false;

  for (let i = 0; i < len; i++) {
    const n = sorted[i];
    if (n.startBeat >= cutoff) continue;
    const nextMin = n.midi < anchorMin ? n.midi : anchorMin;
    const nextMax = n.midi > anchorMax ? n.midi : anchorMax;
    if (nextMax - nextMin > C.MAX_CROSS_BEAT_SPAN_SEMITONES) return true;
  }
  return false;
}

function findRolledChordDrops(rawSorted, resolvedSameHand, rescuedAwaySet, C) {
  if (rawSorted.length <= 1) return [];
  const info = computeRolledAnchorInfo(rawSorted, C);
  if (!info.isRolled) return [];
  const keptSet = new Set(resolvedSameHand);
  const dropped = [];
  for (let i = 0; i < rawSorted.length; i++) {
    const n = rawSorted[i];
    if (n.startBeat >= info.cutoff && !keptSet.has(n) && !rescuedAwaySet.has(n)) {
      dropped.push(n);
    }
  }
  return dropped;
}

function getSimultaneousOverloadInfo(sorted, C) {
  const len = sorted.length;
  if (len <= 1) return { overloaded: false, latestBeat: len === 1 ? sorted[0].startBeat : -Infinity, cutoff: -Infinity };
  let latestBeat = -Infinity;
  for (let i = 0; i < len; i++) {
    if (sorted[i].startBeat > latestBeat) latestBeat = sorted[i].startBeat;
  }
  const cutoff = latestBeat - C.HAND_ANCHOR_WINDOW_BEATS;
  let count = 0;
  let minM = Infinity;
  let maxM = -Infinity;
  for (let i = 0; i < len; i++) {
    const n = sorted[i];
    if (n.startBeat >= cutoff) {
      count++;
      if (n.midi < minM) minM = n.midi;
      if (n.midi > maxM) maxM = n.midi;
    }
  }
  return {
    overloaded: count > C.MAX_HAND_POLYPHONY || (count > 1 && maxM - minM > C.MAX_HAND_SPAN_SEMITONES),
    latestBeat,
    cutoff,
  };
}

function countPartialChordDrops(rawSorted, resolvedSameHand, rescuedAwaySet, C) {
  const len = rawSorted.length;
  if (len <= 1) return 0;
  let latestStartBeat = -Infinity;
  for (let i = 0; i < len; i++) {
    if (rawSorted[i].startBeat > latestStartBeat) latestStartBeat = rawSorted[i].startBeat;
  }
  const anchorCutoff = latestStartBeat - C.HAND_ANCHOR_WINDOW_BEATS;
  const earlier = [];
  for (let i = 0; i < len; i++) {
    const n = rawSorted[i];
    if (n.startBeat < anchorCutoff && !rescuedAwaySet.has(n)) earlier.push(n);
  }
  if (earlier.length === 0) return 0;
  earlier.sort((a, b) => b.startBeat - a.startBeat);

  _buckets.length = 0;
  for (let i = 0; i < earlier.length; i++) {
    const n = earlier[i];
    let bucket = null;
    for (let b = 0; b < _buckets.length; b++) {
      if (Math.abs(_buckets[b].repBeat - n.startBeat) <= C.HAND_ANCHOR_WINDOW_BEATS) {
        bucket = _buckets[b];
        break;
      }
    }
    if (!bucket) {
      bucket = { repBeat: n.startBeat, notes: [] };
      _buckets.push(bucket);
    }
    bucket.notes.push(n);
  }

  const keptSet = new Set(resolvedSameHand);
  let partialChordDrops = 0;
  for (let b = 0; b < _buckets.length; b++) {
    const bNotes = _buckets[b].notes;
    let keptInBucket = 0;
    for (let k = 0; k < bNotes.length; k++) {
      if (keptSet.has(bNotes[k])) keptInBucket++;
    }
    if (keptInBucket > 0 && keptInBucket < bNotes.length) {
      partialChordDrops++;
    }
  }
  return partialChordDrops;
}

// ---------------------------------------------------------------------------
// Exact port of TranslucentHands3D.ts fingering, palm placement & 3-link IK
// ---------------------------------------------------------------------------
const _usedFinger = new Uint8Array(6);
const _solverXs = [];

function normalizeVelocity(v) {
  if (!Number.isFinite(v)) return 0.65;
  return v > 1 ? Math.max(0.05, Math.min(1, v / 127)) : Math.max(0.05, Math.min(1, v));
}

function solveErgonomicFingers(kept, isRight, keySpecs, outFingers) {
  outFingers.length = 0;
  const count = kept.length;
  if (count === 0) return;

  const span = kept[count - 1].midi - kept[0].midi;
  _usedFinger.fill(0);
  let originalValid = true;
  for (let i = 0; i < count; i++) {
    const f = kept[i].finger;
    if (f < 1 || f > 5 || (f | 0) !== f || _usedFinger[f]) {
      originalValid = false;
      break;
    }
    _usedFinger[f] = 1;
    if (i > 0) {
      const prevF = kept[i - 1].finger;
      if (isRight ? f <= prevF : f >= prevF) {
        originalValid = false;
        break;
      }
    }
  }

  if (originalValid && count === 2) {
    const fA = kept[0].finger;
    const fB = kept[1].finger;
    const lo = fA < fB ? fA : fB;
    const hi = fA > fB ? fA : fB;
    if (span >= 8) {
      if (lo !== 1 || hi < 4) originalValid = false;
      if (span >= 10 && hi !== 5) originalValid = false;
    } else if (span >= 6) {
      if (lo !== 1 || hi < 4) originalValid = false;
    } else if (span >= 5 && hi - lo === 1) {
      originalValid = false;
    } else if (span >= 4 && lo >= 4) {
      originalValid = false;
    }
  } else if (originalValid && count >= 3 && span >= 7) {
    const fA = kept[0].finger;
    const fB = kept[count - 1].finger;
    const lo = fA < fB ? fA : fB;
    const hi = fA > fB ? fA : fB;
    if (lo !== 1 || hi !== 5) {
      originalValid = false;
    } else {
      const x0 = keySpecs[kept[0].midi].x;
      const xSpan = keySpecs[kept[count - 1].midi].x - x0;
      const xThumb = isRight ? x0 : x0 + xSpan;
      const signedSpan = isRight ? xSpan : -xSpan;
      if (Math.abs(signedSpan) > 1e-4) {
        for (let i = 1; i < count - 1; i++) {
          const xi = keySpecs[kept[i].midi].x;
          const t = (xi - xThumb) / signedSpan;
          const idealF = 1 + t * 4;
          if (Math.abs(kept[i].finger - idealF) > 1.05) {
            originalValid = false;
            break;
          }
        }
      }
    }
  }

  if (originalValid) {
    for (let i = 0; i < count; i++) outFingers.push(kept[i].finger);
    return;
  }

  if (count === 1) {
    const rawF = Math.round(kept[0].finger);
    outFingers.push(rawF >= 1 && rawF <= 5 ? rawF : 3);
    return;
  }

  if (count === 2) {
    let fSmall;
    let fLarge;
    if (span >= 8) {
      fSmall = 1;
      fLarge = 5;
    } else if (span >= 5) {
      fSmall = 1;
      fLarge = 4;
    } else if (span >= 3) {
      fSmall = 1;
      fLarge = 3;
    } else if (kept[0].finger === 1 || kept[1].finger === 1) {
      fSmall = 1;
      fLarge = 2;
    } else {
      fSmall = 2;
      fLarge = 3;
    }
    outFingers.push(isRight ? fSmall : fLarge, isRight ? fLarge : fSmall);
    return;
  }

  _solverXs.length = count;
  for (let i = 0; i < count; i++) _solverXs[i] = keySpecs[kept[i].midi].x;
  const startF = 1;
  const endF = span >= 7 || count === 5 ? 5 : span >= 5 ? 5 : 4;
  const xThumb = isRight ? _solverXs[0] : _solverXs[count - 1];
  const xPinky = isRight ? _solverXs[count - 1] : _solverXs[0];
  const xSpan = xPinky - xThumb;

  outFingers.length = count;
  let prevF = 0;
  for (let k = 0; k < count; k++) {
    const idx = isRight ? k : count - 1 - k;
    let effF;
    if (k === 0) effF = startF;
    else if (k === count - 1) effF = endF;
    else {
      const lo = prevF + 1;
      const hi = endF - (count - 1 - k);
      const t = Math.abs(xSpan) > 1e-4 ? (_solverXs[idx] - xThumb) / xSpan : k / (count - 1);
      const rawF = Math.round(startF + t * (endF - startF));
      effF = rawF < lo ? lo : rawF > hi ? hi : rawF;
    }
    prevF = effF;
    outFingers[idx] = effF;
  }
}

function computePalmTarget(rig, solvedNotes, solvedFingers, keySpecs, C, fallbackX) {
  const hasActive = solvedNotes.length > 0;
  let weightedPalmX = 0;
  let weightSum = 0;
  let maxVel = 0;
  let needsBlackReach = false;
  let thumbNeedsBlack = false;
  let thumbActive = false;
  let hasCrossover = false;
  let activeXSum = 0;
  let activeSpanX = 0;
  let activeMeanX = fallbackX;

  if (hasActive) {
    let minActiveX = Infinity;
    let maxActiveX = -Infinity;
    for (let i = 0; i < solvedNotes.length; i++) {
      const n = solvedNotes[i];
      const effF = solvedFingers[i];
      const spec = keySpecs[n.midi];
      const offsetX = C.FINGER_SPREAD_X[effF] * rig.sign;
      weightedPalmX += spec.x - offsetX * C.PALM_FINGER_OFFSET_WEIGHT;
      activeXSum += spec.x;
      weightSum += 1;
      if (spec.x < minActiveX) minActiveX = spec.x;
      if (spec.x > maxActiveX) maxActiveX = spec.x;
      const v = normalizeVelocity(n.velocity);
      if (v > maxVel) maxVel = v;
      if (effF === 1) thumbActive = true;
      if (spec.isBlack) {
        needsBlackReach = true;
        if (effF === 1) thumbNeedsBlack = true;
      }
      if (n.isCrossover) hasCrossover = true;
    }
    activeSpanX = maxActiveX - minActiveX;
    activeMeanX = activeXSum / solvedNotes.length;

    if (activeSpanX > C.WHITE_KEY_PITCH * C.WIDE_MID_TRIGGER_KEYS && weightSum > 1) {
      const midpointX = (minActiveX + maxActiveX) / 2 + C.WIDE_MID_PINKY_BIAS * C.WHITE_KEY_PITCH * rig.sign;
      weightedPalmX = weightedPalmX * C.WIDE_MID_W_OLD + midpointX * weightSum * C.WIDE_MID_W_MID;
    }
  }

  const targetPalmX = weightSum > 0 ? weightedPalmX / weightSum : fallbackX;
  const activeSpanKeys = hasActive ? activeSpanX / C.WHITE_KEY_PITCH : 0;
  const wideT = Math.max(0, Math.min(1, (activeSpanKeys - C.WIDE_SPAN_START) / C.WIDE_SPAN_RANGE));
  const spreadX = 1.0 + wideT * C.WIDE_SPREAD_GAIN;
  const isWideBlackChord = needsBlackReach && activeSpanX >= C.WHITE_KEY_PITCH * C.WIDE_BLACK_SPAN_KEYS;
  const blackShiftZ = thumbNeedsBlack
    ? C.BLACK_SHIFT_THUMB_Z
    : isWideBlackChord
      ? C.BLACK_SHIFT_WIDE_Z
      : needsBlackReach
        ? C.BLACK_SHIFT_Z
        : thumbActive
          ? C.THUMB_WHITE_SHIFT_Z
          : 0;
  const blackLiftY =
    Math.min(1, Math.max(0, -blackShiftZ - C.BLACK_LIFT_SHIFT_MIN) / C.BLACK_LIFT_SHIFT_SPAN) *
    C.BLACK_KEY_HEIGHT *
    C.BLACK_LIFT_Y_FACTOR;
  const weightDropY = maxVel * C.WEIGHT_DROP_Y;
  const wideArchDropY = wideT * C.WIDE_ARCH_DROP_Y;
  let targetPalmY = C.WHITE_KEY_TOP_Y + C.PALM_BASE_Y_OFFSET - wideArchDropY + blackLiftY - weightDropY;
  if (C.PALM_MIN_Y_OFFSET > 0) {
    targetPalmY = Math.max(targetPalmY, C.WHITE_KEY_TOP_Y + C.PALM_MIN_Y_OFFSET);
  }
  const targetPalmZ = C.KEY_FRONT_Z + C.PALM_BASE_Z_OFFSET - wideT * C.WIDE_SHIFT_Z + blackShiftZ;

  return {
    hasActive,
    hasCrossover,
    activeMeanX,
    activeSpanKeys,
    wideT,
    spreadX,
    maxVel,
    targetPalmX,
    targetPalmY,
    targetPalmZ,
    targetYaw: 0,
    targetRoll: -rig.sign * C.PALM_BASE_ROLL,
    targetPitch: C.PALM_BASE_PITCH - maxVel * C.PALM_PITCH_VEL_FACTOR,
  };
}

function applyTwoHandCollisionAvoidance(left, right, C) {
  const isTrueCrossing =
    left.hasActive && right.hasActive && left.activeMeanX > right.activeMeanX + C.CROSSING_TRIGGER_GAP_X;

  if (isTrueCrossing) {
    if (right.hasCrossover && !left.hasCrossover) {
      right.targetPalmY += C.CROSSING_LIFT_Y;
      right.targetPalmZ += C.CROSSING_UPPER_SHIFT_Z;
      left.targetPalmZ += C.CROSSING_LOWER_SHIFT_Z;
    } else {
      left.targetPalmY += C.CROSSING_LIFT_Y;
      left.targetPalmZ += C.CROSSING_UPPER_SHIFT_Z;
      right.targetPalmZ += C.CROSSING_LOWER_SHIFT_Z;
    }
    left.targetYaw = 0;
    right.targetYaw = 0;
    return;
  }

  const rawLeft = left.targetPalmX;
  const rawRight = right.targetPalmX;
  let leftInnerX = rawLeft + (left.hasActive ? 0.80 : 0.74) * left.spreadX;
  if (left.activeNotes) {
    for (let k = 0; k < left.activeNotes.length; k++) {
      const kx = left.activeNotes[k]._x + 0.14;
      if (kx > leftInnerX) leftInnerX = kx;
    }
  }
  let rightInnerX = rawRight - (right.hasActive ? 0.80 : 0.74) * right.spreadX;
  if (right.activeNotes) {
    for (let k = 0; k < right.activeNotes.length; k++) {
      const kx = right.activeNotes[k]._x - 0.14;
      if (kx < rightInnerX) rightInnerX = kx;
    }
  }
  const gap = rawRight - rawLeft;
  const singleIdle = Boolean(left.hasActive) !== Boolean(right.hasActive);
  const bothIdle = !left.hasActive && !right.hasActive;
  const minSepX = singleIdle
    ? C.IDLE_YIELD_PALM_SEPARATION_X
    : bothIdle
      ? C.BOTH_IDLE_PALM_SEPARATION_X
      : C.MIN_PALM_SEPARATION_X;
  const innerPad = singleIdle ? 0.36 : bothIdle ? 0.32 : 0.28;
  const innerOverlap = C.hasInterFingerSep ? leftInnerX - rightInnerX + innerPad : -1;
  if (gap >= minSepX && innerOverlap <= 0) return;

  const deficit = Math.max(minSepX - gap, innerOverlap);
  if (left.hasActive && !right.hasActive) {
    right.targetPalmX = rawRight + deficit;
    const pushR = right.targetPalmX - rawRight;
    right.targetYaw = Math.min(0.14, (pushR / (C.WHITE_KEY_PITCH * 2.8)) * 0.14);
    return;
  }
  if (right.hasActive && !left.hasActive) {
    left.targetPalmX = rawLeft - deficit;
    const pushL = rawLeft - left.targetPalmX;
    left.targetYaw = -Math.min(0.14, (pushL / (C.WHITE_KEY_PITCH * 2.8)) * 0.14);
    return;
  }
  if (!left.hasActive && !right.hasActive) {
    left.targetPalmX = rawLeft - deficit * 0.5;
    right.targetPalmX = rawRight + deficit * 0.5;
    return;
  }

  const push = Math.min(deficit * 0.5, C.MAX_PUSH_REACH_OFFSET_X);
  left.targetPalmX = rawLeft - push;
  right.targetPalmX = rawRight + push;
  const yaw = Math.min(C.MAX_COLLISION_YAW_RAD, (push / (C.WHITE_KEY_PITCH * 2.2)) * 0.24);
  left.targetYaw = -yaw;
  right.targetYaw = yaw;

  if (C.hasInterFingerSep) {
    const remainingGap = right.targetPalmX - left.targetPalmX;
    const tightThreshold = C.WHITE_KEY_PITCH * 5.6;
    if (remainingGap < tightThreshold) {
      const tightT = THREE.MathUtils.clamp((tightThreshold - remainingGap) / (C.WHITE_KEY_PITCH * 2.4), 0, 1);
      const leftDeeper = left.targetPalmZ < right.targetPalmZ - 0.04;
      const upper = leftDeeper ? left : right;
      const lower = leftDeeper ? right : left;
      upper.targetPalmY += tightT * (C.hasTwoHand3DClearance ? 0.18 : 0.34);
      upper.targetPalmZ -= tightT * (C.hasTwoHand3DClearance ? 0.14 : 0.16);
      const lowerHasThumbWhite = lower.activeNotes && lower.activeNotes.some((n) => n.finger === 1 && !n._isBlack);
      if (!lowerHasThumbWhite) {
        lower.targetPalmZ += tightT * 0.04;
      }
    }
  }
}

// Measured physical skin radii from public/models/hands/{left,right}.glb (scene units, HAND_SCALE = 11.8)
const FINGER_TIP_SKIN_RADIUS = { 1: 0.105, 2: 0.094, 3: 0.105, 4: 0.100, 5: 0.078 };
const FINGER_J2_SKIN_RADIUS = { 1: 0.125, 2: 0.084, 3: 0.088, 4: 0.084, 5: 0.070 };
const FINGER_J1_SKIN_RADIUS = { 1: 0.130, 2: 0.116, 3: 0.120, 4: 0.120, 5: 0.086 };
const FINGER_FOOTPRINT_RX = { 1: 0.105, 2: 0.085, 3: 0.090, 4: 0.085, 5: 0.072 };
const FINGER_FOOTPRINT_RZ = { 1: 0.105, 2: 0.100, 3: 0.108, 4: 0.102, 5: 0.088 };
const ACTIVE_DEEP_CLIP_TOLERANCE = 0.028;

// Measured palm & ulnar (pinky-side) metacarpal underside envelope points (aligned scene units, x * rig.sign)
const PALM_UNDERSIDE_PTS = [
  { x: 0.22, y: -0.356, z: -0.41 },
  { x: 0.41, y: -0.326, z: -0.87 },
  { x: 0.05, y: -0.318, z: -0.75 },
  { x: -0.24, y: -0.317, z: -0.85 },
];

function createKeySurfaceEvaluator(keySpecs, C) {
  const blackXs = [];
  for (let m = MIN_MIDI; m <= MAX_MIDI; m++) {
    if (keySpecs[m].isBlack) blackXs.push(keySpecs[m].x);
  }
  const blackKeyXs = new Float32Array(blackXs);
  const blackHalfW = C.BLACK_KEY_WIDTH * 0.5;
  const blackFrontZ = C.KEY_BACK_Z + C.BLACK_KEY_DEPTH;
  const keyMinX = keySpecs[MIN_MIDI].x - C.WHITE_KEY_WIDTH * 0.5;
  const keyMaxX = keySpecs[MAX_MIDI].x + C.WHITE_KEY_WIDTH * 0.5;

  return function getKeySurfaceHeightAt(x, z, rX, rZ, featherX = 0, featherZ = 0) {
    if (x < keyMinX - rX - featherX || x > keyMaxX + rX + featherX) return 0;
    if (z < C.KEY_BACK_Z - rZ - featherZ || z > C.KEY_FRONT_Z + rZ + featherZ) return 0;
    let wz = 0;
    const zHard = blackFrontZ + rZ;
    const zSoft = zHard + featherZ;
    if (z <= zHard) {
      wz = 1;
    } else if (featherZ > 0 && z < zSoft) {
      const t = 1 - (z - zHard) / featherZ;
      wz = t * t * (3 - 2 * t);
    }
    if (wz > 0) {
      const xHard = blackHalfW + rX;
      const xSoft = xHard + featherX;
      let maxW = 0;
      for (let i = 0; i < blackKeyXs.length; i++) {
        const bx = blackKeyXs[i];
        if (bx - x > xSoft) break;
        const dx = Math.abs(x - bx);
        if (dx <= xHard) {
          maxW = 1;
          break;
        }
        if (dx < xSoft) {
          const t = 1 - (dx - xHard) / featherX;
          const wx = t * t * (3 - 2 * t);
          if (wx > maxW) maxW = wx;
        }
      }
      if (maxW > 0) return C.WHITE_KEY_TOP_Y + C.BLACK_KEY_HEIGHT * (maxW * wz);
    }
    return C.WHITE_KEY_TOP_Y;
  };
}

// Reusable scratch vectors/quats for IK
const WORLD_UP = new THREE.Vector3(0, 1, 0);
const _euler = new THREE.Euler();
const _palmQuat = new THREE.Quaternion();
const _invPalmQuat = new THREE.Quaternion();
const _palmCenter = new THREE.Vector3();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _j1 = new THREE.Vector3();
const _j2 = new THREE.Vector3();
const _tip = new THREE.Vector3();
const _j1World = new THREE.Vector3();
const _j2World = new THREE.Vector3();
const _tipWorld = new THREE.Vector3();
const _palmPtWorld = new THREE.Vector3();

function setPalmTransform(palmPose) {
  _euler.set(palmPose.targetPitch, palmPose.targetYaw, palmPose.targetRoll, 'YXZ');
  _palmQuat.setFromEuler(_euler);
  _invPalmQuat.copy(_palmQuat).invert();
  _palmCenter.set(palmPose.targetPalmX, palmPose.targetPalmY, palmPose.targetPalmZ);
}

function solveFingerChainLocal(
  chain,
  targetLocal,
  isActive,
  hasUpcoming,
  palmPose,
  C,
  outJ0World,
  outJ1World,
  outJ2World,
  outTipWorld,
  maxSplayOverride,
) {
  const scaleX = C.HAND_SCALE * palmPose.spreadX;
  const j0 = chain.restPosAligned[0];
  const [L0, L1, L2] = chain.lengths;
  const totalLen = chain.totalLen;

  _vecA.subVectors(targetLocal, j0);

  const gamma = chain.isThumb ? 0.40 : chain.finger === 5 ? 0.42 : 0.46;
  const uMax = C.hasInterFingerSep
    ? Math.min(THREE.MathUtils.degToRad(chain.isThumb && C.hasSplayConeRefine ? 52 : 72), (Math.PI / (1 + gamma)) * 0.92)
    : Math.min(Math.PI * 0.68, (Math.PI / (1 + gamma)) * 0.92);
  const uMax2 = (1 + gamma) * uMax;
  const minReachable = Math.hypot(
    L0 + L1 * Math.cos(uMax) + L2 * Math.cos(uMax2),
    -(L1 * Math.sin(uMax) + L2 * Math.sin(uMax2)),
  );
  const maxTotal = totalLen * 0.992;
  const minTotal = C.hasInterFingerSep
    ? Math.max(minReachable + 0.0015, isActive ? 0.022 : totalLen * 0.72)
    : Math.max(minReachable + 0.001, 0.018);

  if (isActive && C.hasSplayConeRefine) {
    const dist3 = Math.hypot(_vecA.x, _vecA.y, _vecA.z);
    if (dist3 < minTotal) {
      const xySq = _vecA.x * _vecA.x + _vecA.y * _vecA.y;
      if (xySq < minTotal * minTotal - 1e-6) {
        _vecA.z = -Math.sqrt(minTotal * minTotal - xySq);
      }
    }
  }

  const horizDist = Math.hypot(_vecA.x, _vecA.z);
  const yawThreshold = isActive ? 0.0005 : 0.008;
  let yaw = isActive ? 0 : chain.restYaw;
  let rawDeltaYaw = 0;
  let clampedDeltaYaw = 0;
  if (horizDist > yawThreshold) {
    const rawYaw = Math.atan2(_vecA.x, -_vecA.z);
    let deltaYaw = rawYaw - chain.restYaw;
    if (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
    else if (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    rawDeltaYaw = deltaYaw;
    const maxSplay =
      maxSplayOverride !== undefined
        ? Math.min(C.ACTIVE_MAX_SPLAY_RAD[chain.finger], maxSplayOverride)
        : C.hasInterFingerSep
          ? isActive
            ? C.ACTIVE_MAX_SPLAY_RAD[chain.finger]
            : C.IDLE_MAX_SPLAY_RAD[chain.finger]
          : isActive || hasUpcoming
            ? C.ACTIVE_MAX_SPLAY_RAD[chain.finger]
            : C.IDLE_MAX_SPLAY_RAD[chain.finger];
    clampedDeltaYaw = Math.max(-maxSplay, Math.min(maxSplay, deltaYaw));
    yaw = chain.restYaw + clampedDeltaYaw;
  }

  _forward.set(Math.sin(yaw), 0, -Math.cos(yaw));
  let sFwd = _vecA.dot(_forward);
  const minFwd = C.hasInterFingerSep ? (isActive ? 0.008 : 0.022) : isActive ? 0.004 : 0.016;
  if (!chain.isThumb && sFwd < minFwd) sFwd = minFwd;
  let sUp = _vecA.y;

  let rTotal = Math.hypot(sFwd, sUp);
  if (rTotal > maxTotal) {
    if (isActive && C.hasSplayConeRefine && Math.abs(sUp) < maxTotal * 0.96 && rTotal <= maxTotal * 1.14) {
      sFwd = (sFwd >= 0 ? 1 : -1) * Math.sqrt(Math.max(1e-6, maxTotal * maxTotal - sUp * sUp));
    } else {
      const k = maxTotal / rTotal;
      sFwd *= k;
      sUp *= k;
    }
    rTotal = maxTotal;
  } else if (rTotal < minTotal) {
    if (isActive && C.hasSplayConeRefine && Math.abs(sUp) < minTotal * 0.95) {
      sFwd = Math.sqrt(Math.max(1e-6, minTotal * minTotal - sUp * sUp));
    } else if (rTotal < 1e-4) {
      sFwd = minTotal * 0.85;
      sUp = -minTotal * 0.52;
    } else {
      const k = minTotal / rTotal;
      sFwd *= k;
      sUp *= k;
    }
    rTotal = minTotal;
  }

  let lo = 0;
  let hi = uMax;
  let u = 0;
  if (rTotal < totalLen * 0.9999) {
    for (let iter = 0; iter < 14; iter++) {
      const mid = 0.5 * (lo + hi);
      const mid2 = (1 + gamma) * mid;
      const ax = L0 + L1 * Math.cos(mid) + L2 * Math.cos(mid2);
      const ay = -(L1 * Math.sin(mid) + L2 * Math.sin(mid2));
      if (Math.hypot(ax, ay) > rTotal) lo = mid;
      else hi = mid;
    }
    u = 0.5 * (lo + hi);
  }
  const u2 = (1 + gamma) * u;
  const archX = L0 + L1 * Math.cos(u) + L2 * Math.cos(u2);
  const archY = -(L1 * Math.sin(u) + L2 * Math.sin(u2));
  const psi = Math.atan2(sUp, sFwd);
  let theta0 = psi - Math.atan2(archY, archX);
  if (C.hasInterFingerSep) {
    const maxTh = THREE.MathUtils.degToRad(44);
    const minTh = THREE.MathUtils.degToRad(-72);
    if (!isActive) theta0 = Math.max(minTh, Math.min(maxTh, theta0));
    else if (theta0 < minTh) theta0 = minTh;
  }
  const theta1 = theta0 - u;
  const theta2 = theta0 - u2;

  const j1Fwd = L0 * Math.cos(theta0);
  const j1Up = L0 * Math.sin(theta0);
  const j2Fwd = j1Fwd + L1 * Math.cos(theta1);
  const j2Up = j1Up + L1 * Math.sin(theta1);
  const tipFwd = j2Fwd + L2 * Math.cos(theta2);
  const tipUp = j2Up + L2 * Math.sin(theta2);

  _j1.copy(j0).addScaledVector(_forward, j1Fwd).addScaledVector(WORLD_UP, j1Up);
  _j2.copy(j0).addScaledVector(_forward, j2Fwd).addScaledVector(WORLD_UP, j2Up);
  _tip.copy(j0).addScaledVector(_forward, tipFwd).addScaledVector(WORLD_UP, tipUp);

  outJ0World
    .set(j0.x * scaleX, j0.y * C.HAND_SCALE, j0.z * C.HAND_SCALE)
    .applyQuaternion(_palmQuat)
    .add(_palmCenter);
  outJ1World
    .set(_j1.x * scaleX, _j1.y * C.HAND_SCALE, _j1.z * C.HAND_SCALE)
    .applyQuaternion(_palmQuat)
    .add(_palmCenter);
  outJ2World
    .set(_j2.x * scaleX, _j2.y * C.HAND_SCALE, _j2.z * C.HAND_SCALE)
    .applyQuaternion(_palmQuat)
    .add(_palmCenter);
  outTipWorld
    .set(_tip.x * scaleX, _tip.y * C.HAND_SCALE, _tip.z * C.HAND_SCALE)
    .applyQuaternion(_palmQuat)
    .add(_palmCenter);

  const dLen0 = Math.abs(outJ1World.distanceTo(outJ0World) - L0 * C.HAND_SCALE) / (L0 * C.HAND_SCALE);
  const dLen1 = Math.abs(outJ2World.distanceTo(outJ1World) - L1 * C.HAND_SCALE) / (L1 * C.HAND_SCALE);
  const dLen2 = Math.abs(outTipWorld.distanceTo(outJ2World) - L2 * C.HAND_SCALE) / (L2 * C.HAND_SCALE);

  return {
    clampedReach: rTotal >= maxTotal - 1e-5,
    splayRawDeg: THREE.MathUtils.radToDeg(rawDeltaYaw),
    splayUsedDeg: THREE.MathUtils.radToDeg(clampedDeltaYaw),
    yawDeg: THREE.MathUtils.radToDeg(yaw),
    theta0Deg: THREE.MathUtils.radToDeg(theta0),
    theta1Deg: THREE.MathUtils.radToDeg(theta1),
    theta2Deg: THREE.MathUtils.radToDeg(theta2),
    pipBendDeg: THREE.MathUtils.radToDeg(u),
    dipBendDeg: THREE.MathUtils.radToDeg(gamma * u),
    maxBoneDistortion: Math.max(dLen0, dLen1, dLen2),
  };
}

const _j0World = new THREE.Vector3();

const WHITE_BLACK_SLOT_OFFSET_X = {
  0: -0.050,
  2: 0.0,
  4: 0.050,
  5: -0.050,
  7: -0.0097,
  9: 0.0097,
  11: 0.050,
};

function getWhiteKeySlotOffsetX(midi, tipZ, C) {
  const blackFrontZ = C.KEY_BACK_Z + C.BLACK_KEY_DEPTH;
  if (tipZ >= blackFrontZ + 0.085) return 0;
  const pc = ((midi % 12) + 12) % 12;
  const target = WHITE_BLACK_SLOT_OFFSET_X[pc] ?? 0;
  if (target === 0) return 0;
  const t = THREE.MathUtils.smoothstep(blackFrontZ + 0.085 - tipZ, 0, 0.085);
  return target * t;
}

function solveActiveTipWorld(chain, targetWorld, palmPose, C, outJ0World, outJ1World, outJ2World, outTipWorld) {
  const scaleX = C.HAND_SCALE * palmPose.spreadX;
  const invScaleX = 1 / scaleX;

  setPalmTransform(palmPose);

  _vecB.copy(targetWorld).sub(_palmCenter).applyQuaternion(_invPalmQuat);
  _vecB.x *= invScaleX;
  _vecB.y *= C.INV_HAND_SCALE;
  _vecB.z *= C.INV_HAND_SCALE;

  const j0 = chain.restPosAligned[0];
  const totalLen = chain.totalLen;

  // Ergonomic key-axis Z sliding (exact mirror of TranslucentHands3D.solveAndRenderHandRig)
  _vecA.subVectors(_vecB, j0);
  const lateralSq = _vecA.x * _vecA.x + _vecA.y * _vecA.y;
  const maxReach = totalLen * 0.985;
  const maxDepth = Math.sqrt(Math.max(0, maxReach * maxReach - lateralSq));
  const minComfortR = C.hasWhiteAlleyRefine
    ? totalLen * (chain.isThumb ? 0.82 : targetWorld._semitoneWhiteApron ? 0.68 : 0.72)
    : C.hasWhiteSlotOffset
      ? totalLen * 0.72
      : totalLen * (chain.isThumb ? 0.82 : chain.finger === 5 ? 0.87 : 0.88);
  const minComfortDepth = Math.sqrt(Math.max(0, minComfortR * minComfortR - lateralSq));
  const idealR = C.hasWhiteAlleyRefine
    ? totalLen * (chain.isThumb ? 0.88 : targetWorld._isBlack ? 0.88 : 0.76)
    : C.hasWhiteSlotOffset
      ? totalLen * (chain.isThumb ? 0.88 : chain.finger === 5 ? 0.90 : 0.88)
      : totalLen * (chain.isThumb ? 0.92 : chain.finger === 5 ? 0.93 : 0.925);
  const idealDepth = Math.sqrt(Math.max(0, idealR * idealR - lateralSq));
  const currentDepth = -_vecA.z;
  let desiredDepth = currentDepth;
  if (currentDepth > maxDepth) {
    desiredDepth = maxDepth;
  } else if (currentDepth < minComfortDepth) {
    desiredDepth = Math.min(
      maxDepth,
      C.hasWhiteAlleyRefine && !targetWorld._isBlack && !chain.isThumb ? minComfortDepth : idealDepth,
    );
  }
  const keyFrontLimit = targetWorld._isBlack ? C.KEY_BACK_Z + C.BLACK_KEY_DEPTH - 0.075 : C.KEY_FRONT_Z - 0.05;
  const thumbWhiteBackLim = C.KEY_BACK_Z + C.BLACK_KEY_DEPTH + SIDE_CLIP_RZ[1] + 0.015;
  const whiteApronMinZ =
    C.KEY_BACK_Z + C.BLACK_KEY_DEPTH + (C.hasWhiteAlleyRefine ? 0.145 : 0.095) + (targetWorld._semitoneWhiteApron ? 0.14 : 0);
  let keyBackLimit = targetWorld._isBlack
    ? C.KEY_BACK_Z + (C.hasWhiteAlleyRefine ? 0.125 : 0.10)
    : C.hasWhiteAlleyRefine && chain.isThumb
      ? thumbWhiteBackLim
      : C.hasWhiteSlotOffset
        ? whiteApronMinZ
        : C.KEY_BACK_Z + 0.20;
  if (!targetWorld._isBlack && C.hasWhiteSlotOffset && !(C.hasWhiteAlleyRefine && chain.isThumb)) {
    const apronShift = whiteApronMinZ - targetWorld.z;
    const depthAtApron = currentDepth - apronShift * C.INV_HAND_SCALE;
    if (depthAtApron < minComfortDepth) {
      keyBackLimit = C.KEY_BACK_Z + 0.24;
    }
  }
  const rawShift = (currentDepth - desiredDepth) * C.HAND_SCALE;
  const shift = THREE.MathUtils.clamp(rawShift, keyBackLimit - targetWorld.z, keyFrontLimit - targetWorld.z);
  let finalZ = targetWorld.z;
  if (Math.abs(shift) > 1e-6) {
    _vecA.set(0, 0, shift * C.INV_HAND_SCALE).applyQuaternion(_invPalmQuat);
    _vecA.x /= palmPose.spreadX;
    _vecB.add(_vecA);
    finalZ += shift;
  }
  if (!targetWorld._isBlack && C.hasWhiteSlotOffset && targetWorld._midi !== undefined) {
    const rawSlot = getWhiteKeySlotOffsetX(targetWorld._midi, finalZ, C);
    const semiPush = targetWorld._semitonePushX ?? 0;
    const maxOff = hands.whiteKeyOffsetLimit(chain.isThumb, palmPose.activeNotes);
    const extraOff = THREE.MathUtils.clamp(semiPush + rawSlot, -maxOff, maxOff) - semiPush;
    if (Math.abs(extraOff) > 1e-5) {
      _vecA.set(extraOff * C.INV_HAND_SCALE, 0, 0).applyQuaternion(_invPalmQuat);
      _vecA.x /= palmPose.spreadX;
      _vecB.add(_vecA);
    }
  }

  const res = solveFingerChainLocal(chain, _vecB, true, false, palmPose, C, outJ0World, outJ1World, outJ2World, outTipWorld);
  res.finalZ = finalZ;
  return res;
}

const _upVec = new THREE.Vector3();

function solveIdleTargetToWorld(
  rig,
  chain,
  palmPose,
  localTarget,
  hoverMargin,
  hasUpcoming,
  C,
  getKeySurfaceHeightAt,
  outJ0World,
  outJ1World,
  outJ2World,
  outTipWorld,
  maxSplayOverride,
) {
  const f = chain.finger;
  const scaleX = C.HAND_SCALE * palmPose.spreadX;
  const invScaleX = 1 / scaleX;
  const j0 = chain.restPosAligned[0];
  const totalL = chain.totalLen;

  setPalmTransform(palmPose);
  _vecB.copy(localTarget);

  let ikInfo;
  if (C.hasKeySurfaceClearance) {
    const rX = FINGER_FOOTPRINT_RX[f];
    const rZ = FINGER_FOOTPRINT_RZ[f];
    outTipWorld
      .set(_vecB.x * scaleX, _vecB.y * C.HAND_SCALE, _vecB.z * C.HAND_SCALE)
      .applyQuaternion(_palmQuat)
      .add(_palmCenter);
    const surfTip = getKeySurfaceHeightAt(outTipWorld.x, outTipWorld.z, rX, rZ, 0.06, 0.14);
    const minTipY = surfTip > 0 ? surfTip + FINGER_TIP_SKIN_RADIUS[f] + hoverMargin : -Infinity;
    if (outTipWorld.y < minTipY) {
      const liftY = minTipY - outTipWorld.y;
      outTipWorld.y = minTipY;
      _vecB.copy(outTipWorld).sub(_palmCenter).applyQuaternion(_invPalmQuat);
      _vecB.x *= invScaleX;
      _vecB.y *= C.INV_HAND_SCALE;
      _vecB.z *= C.INV_HAND_SCALE;
      if (!chain.isThumb) {
        const dx = _vecB.x - j0.x;
        const dy = _vecB.y - j0.y;
        const dz = _vecB.z - j0.z;
        const dist = Math.hypot(dx, dy, dz);
        const relaxFrac = Math.min(1, liftY / C.BLACK_KEY_HEIGHT);
        const targetDist = Math.min(totalL * 0.965, dist + totalL * 0.032 * relaxFrac);
        if (targetDist > dist + 1e-5) {
          const remSq = targetDist * targetDist - dx * dx - dy * dy;
          if (remSq > 0.0004) {
            _vecB.z = Math.min(_vecB.z, j0.z - Math.sqrt(remSq));
          }
        }
      }
    }
    ikInfo = solveFingerChainLocal(
      chain,
      _vecB,
      false,
      hasUpcoming,
      palmPose,
      C,
      outJ0World,
      outJ1World,
      outJ2World,
      outTipWorld,
      maxSplayOverride,
    );
    const passes = C.hasInterFingerSep ? 6 : 2;
    for (let pass = 0; pass < passes; pass++) {
      const sT = getKeySurfaceHeightAt(outTipWorld.x, outTipWorld.z, rX, rZ, 0.06, 0.14);
      const s2 = getKeySurfaceHeightAt(outJ2World.x, outJ2World.z, rX, rZ * 0.75, 0.06, 0.14);
      const s1 = getKeySurfaceHeightAt(outJ1World.x, outJ1World.z, rX, rZ * 0.75, 0.06, 0.14);
      const dT = sT > 0 ? sT + FINGER_TIP_SKIN_RADIUS[f] + hoverMargin - outTipWorld.y : 0;
      const d2 = s2 > 0 ? s2 + FINGER_J2_SKIN_RADIUS[f] + C.IDLE_JOINT_MARGIN - outJ2World.y : 0;
      const d1 = s1 > 0 ? s1 + FINGER_J1_SKIN_RADIUS[f] + C.IDLE_JOINT_MARGIN - outJ1World.y : 0;
      const lift = Math.max(0, dT, d2 * 1.35, d1 * 1.8);
      if (lift <= 1e-4) break;
      outTipWorld.y += lift + (C.hasInterFingerSep ? 0.010 : 0);
      _vecB.copy(outTipWorld).sub(_palmCenter).applyQuaternion(_invPalmQuat);
      _vecB.x *= invScaleX;
      _vecB.y *= C.INV_HAND_SCALE;
      _vecB.z *= C.INV_HAND_SCALE;
      if (C.hasInterFingerSep) {
        const dx = _vecB.x - j0.x;
        const dy = _vecB.y - j0.y;
        const dz = _vecB.z - j0.z;
        const dist = Math.hypot(dx, dy, dz);
        const horiz = Math.hypot(dx, dz);
        const archT = !chain.isThumb
          ? THREE.MathUtils.smoothstep(ikInfo.theta0Deg, 22, 34)
          : ikInfo.theta0Deg > 35
            ? 1
            : 0;
        const desiredDist = totalL * THREE.MathUtils.lerp(0.935, 0.968, archT);
        if ((archT > 0 || (!chain.isThumb && lift > 0.015)) && dist < desiredDist) {
          const remSq = desiredDist * desiredDist - dx * dx - dy * dy;
          if (remSq > 0.0004) {
            _vecB.z = Math.min(_vecB.z, j0.z - Math.sqrt(remSq));
          }
        } else if (dist > totalL * 0.97 && horiz > 1e-4) {
          const allowHoriz = Math.sqrt(Math.max(0.0004, (totalL * 0.96) * (totalL * 0.96) - dy * dy));
          if (horiz > allowHoriz) {
            const remZSq = allowHoriz * allowHoriz - dx * dx;
            if (remZSq > 0.0004) {
              _vecB.z = j0.z - Math.sqrt(remZSq);
            } else {
              const k = allowHoriz / horiz;
              _vecB.x = j0.x + dx * k;
              _vecB.z = j0.z + dz * k;
            }
          }
        }
      }
      ikInfo = solveFingerChainLocal(
        chain,
        _vecB,
        false,
        hasUpcoming,
        palmPose,
        C,
        outJ0World,
        outJ1World,
        outJ2World,
        outTipWorld,
        maxSplayOverride,
      );
    }
  } else {
    ikInfo = solveFingerChainLocal(
      chain,
      _vecB,
      false,
      hasUpcoming,
      palmPose,
      C,
      outJ0World,
      outJ1World,
      outJ2World,
      outTipWorld,
      maxSplayOverride,
    );
  }
  return ikInfo;
}

const _idleLocalTmp = new THREE.Vector3();

function solveIdleFingerWorld(
  rig,
  chain,
  palmPose,
  upcomingNote,
  nextPose,
  secondsToAttack,
  keySpecs,
  C,
  getKeySurfaceHeightAt,
  outJ0World,
  outJ1World,
  outJ2World,
  outTipWorld,
) {
  const f = chain.finger;
  const j0 = chain.restPosAligned[0];
  const rc = hands.idleFingerCurve(f, palmPose.activeNotes);

  setPalmTransform(palmPose);
  _idleLocalTmp.set(j0.x + rc.dx * rig.sign * -1, j0.y + rc.dy, j0.z + rc.dz);

  let isPreparing = false;
  if (upcomingNote && nextPose) {
    const prepare = 1 - THREE.MathUtils.smoothstep(secondsToAttack, 0.04, 0.22);
    if (prepare > 0) {
      isPreparing = true;
      const spec = keySpecs[upcomingNote.midi];
      const strikeY = spec.isBlack ? C.WHITE_KEY_TOP_Y + C.BLACK_KEY_HEIGHT : C.WHITE_KEY_TOP_Y;
      const strikeZ = spec.isBlack
        ? C.BLACK_KEY_CENTER_Z + 0.24
        : C.KEY_FRONT_Z + C.WHITE_STRIKE_Z_OFFSET[f];
      if (C.hasSplayConeRefine && palmPose.activeByFinger) {
        let prepWorldX = _palmCenter.x + (spec.x - nextPose.x) * (palmPose.spreadX / nextPose.spread);
        const minAdj = C.WHITE_KEY_PITCH * 0.62;
        for (let g = 1; g <= 5; g++) {
          if (g === f) continue;
          const actG = palmPose.activeByFinger[g];
          if (!actG) continue;
          if (palmPose.hasCrossover && (f === 1 || g === 1)) continue;
          const actX = keySpecs[actG.midi].x;
          if (g < f) {
            const minAllowed = actX + rig.sign * minAdj;
            prepWorldX = rig.sign === 1 ? Math.max(prepWorldX, minAllowed) : Math.min(prepWorldX, minAllowed);
          } else {
            const maxAllowed = actX - rig.sign * minAdj;
            prepWorldX = rig.sign === 1 ? Math.min(prepWorldX, maxAllowed) : Math.max(prepWorldX, maxAllowed);
          }
        }
        _upVec.set(
          prepWorldX - _palmCenter.x,
          strikeY + FINGER_TIP_SKIN_RADIUS[f] + 0.024 + Math.min(0.12, secondsToAttack * 1.0) - _palmCenter.y,
          strikeZ - _palmCenter.z,
        );
        _upVec.applyQuaternion(_invPalmQuat).multiplyScalar(C.INV_HAND_SCALE);
        _upVec.x /= palmPose.spreadX;
      } else {
        _upVec.set(
          spec.x - nextPose.x,
          strikeY + FINGER_TIP_SKIN_RADIUS[f] + (C.hasInterFingerSep ? 0.024 : 0.018) + Math.min(0.12, secondsToAttack * 1.0) - _palmCenter.y,
          strikeZ - _palmCenter.z,
        );
        _upVec.applyQuaternion(_invPalmQuat).multiplyScalar(C.INV_HAND_SCALE);
        _upVec.x /= nextPose.spread;
      }
      if (C.hasInterFingerSep) {
        const totalL = chain.totalLen;
        _vecA.subVectors(_upVec, j0);
        const prepDist = _vecA.length();
        if (prepDist > 1e-4) {
          const clampedD = THREE.MathUtils.clamp(prepDist, totalL * 0.78, totalL * 0.94);
          _vecA.multiplyScalar(clampedD / prepDist);
          _upVec.copy(j0).add(_vecA);
        }
        _idleLocalTmp.lerp(_upVec, prepare * 0.75);
      } else {
        _idleLocalTmp.lerp(_upVec, prepare);
      }
    }
  }

  const hoverMargin = upcomingNote
    ? THREE.MathUtils.lerp(0.014, C.IDLE_HOVER_MARGIN, THREE.MathUtils.smoothstep(secondsToAttack, 0.02, 0.14))
    : C.IDLE_HOVER_MARGIN;
  const ikInfo = solveIdleTargetToWorld(
    rig,
    chain,
    palmPose,
    _idleLocalTmp,
    hoverMargin,
    !!upcomingNote,
    C,
    getKeySurfaceHeightAt,
    outJ0World,
    outJ1World,
    outJ2World,
    outTipWorld,
  );
  ikInfo.isPreparing = isPreparing;
  ikInfo.hoverMargin = hoverMargin;
  return ikInfo;
}

// ---------------------------------------------------------------------------
// 3D Geometry & Biomechanical Collision Helpers (zero-alloc)
// ---------------------------------------------------------------------------
function segSegDist3D(a0, a1, b0, b1) {
  const ux = a1.x - a0.x, uy = a1.y - a0.y, uz = a1.z - a0.z;
  const vx = b1.x - b0.x, vy = b1.y - b0.y, vz = b1.z - b0.z;
  const wx = a0.x - b0.x, wy = a0.y - b0.y, wz = a0.z - b0.z;
  const a = ux * ux + uy * uy + uz * uz;
  const b = ux * vx + uy * vy + uz * vz;
  const c = vx * vx + vy * vy + vz * vz;
  const d = ux * wx + uy * wy + uz * wz;
  const e = vx * wx + vy * wy + vz * wz;
  const D = a * c - b * b;
  let sN, sD = D;
  let tN, tD = D;
  if (D < 1e-8) {
    sN = 0.0;
    sD = 1.0;
    tN = e;
    tD = c;
  } else {
    sN = b * e - c * d;
    tN = a * e - b * d;
    if (sN < 0.0) {
      sN = 0.0;
      tN = e;
      tD = c;
    } else if (sN > sD) {
      sN = sD;
      tN = e + b;
      tD = c;
    }
  }
  if (tN < 0.0) {
    tN = 0.0;
    if (-d < 0.0) sN = 0.0;
    else if (-d > a) sN = sD;
    else { sN = -d; sD = a; }
  } else if (tN > tD) {
    tN = tD;
    if (-d + b < 0.0) sN = 0;
    else if (-d + b > a) sN = sD;
    else { sN = -d + b; sD = a; }
  }
  const sc = Math.abs(sN) < 1e-8 ? 0.0 : sN / sD;
  const tc = Math.abs(tN) < 1e-8 ? 0.0 : tN / tD;
  const dx = wx + sc * ux - tc * vx;
  const dy = wy + sc * uy - tc * vy;
  const dz = wz + sc * uz - tc * vz;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function pointSegDist3D(p, a0, a1) {
  const vx = a1.x - a0.x, vy = a1.y - a0.y, vz = a1.z - a0.z;
  const wx = p.x - a0.x, wy = p.y - a0.y, wz = p.z - a0.z;
  const lenSq = vx * vx + vy * vy + vz * vz;
  const t = lenSq > 1e-8 ? THREE.MathUtils.clamp((wx * vx + wy * vy + wz * vz) / lenSq, 0, 1) : 0;
  const dx = p.x - (a0.x + t * vx);
  const dy = p.y - (a0.y + t * vy);
  const dz = p.z - (a0.z + t * vz);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function createPhysicalKeyLookup(keySpecs, C) {
  const blacks = [];
  const whites = [];
  for (let m = MIN_MIDI; m <= MAX_MIDI; m++) {
    if (keySpecs[m].isBlack) blacks.push({ midi: m, x: keySpecs[m].x });
    else whites.push({ midi: m, x: keySpecs[m].x });
  }
  const blackHalfW = C.BLACK_KEY_WIDTH * 0.5;
  const blackFrontZ = C.KEY_BACK_Z + C.BLACK_KEY_DEPTH;
  const blackTopY = C.WHITE_KEY_TOP_Y + C.BLACK_KEY_HEIGHT;
  const whiteHalfW = C.WHITE_KEY_WIDTH * 0.5;
  const whiteFirstX = whites[0].x;

  function getPhysicalMidiAt(x, z) {
    if (z < C.KEY_BACK_Z - 0.05 || z > C.KEY_FRONT_Z + 0.05) return -1;
    if (z <= blackFrontZ + 0.02) {
      for (let i = 0; i < blacks.length; i++) {
        const b = blacks[i];
        if (b.x - x > blackHalfW + 0.02) break;
        if (Math.abs(x - b.x) <= blackHalfW + 0.015) return b.midi;
      }
    }
    const wi = Math.round((x - whiteFirstX) / C.WHITE_KEY_PITCH);
    if (wi >= 0 && wi < whites.length && Math.abs(x - whites[wi].x) <= whiteHalfW + 0.015) {
      return whites[wi].midi;
    }
    return -1;
  }

  function maxBlackKeySideClipPen(px, py, pz, rX, rY, rZ) {
    if (pz - rZ > blackFrontZ || pz + rZ < C.KEY_BACK_Z) return 0;
    if (py - rY >= blackTopY - 0.008) return 0;
    let maxPen = 0;
    for (let i = 0; i < blacks.length; i++) {
      const bx = blacks[i].x;
      if (bx - px > blackHalfW + rX) break;
      const dx = Math.max(0, Math.abs(px - bx) - blackHalfW);
      if (dx >= rX) continue;
      const dz = pz > blackFrontZ ? pz - blackFrontZ : pz < C.KEY_BACK_Z ? C.KEY_BACK_Z - pz : 0;
      if (dz >= rZ) continue;
      const dy = py > blackTopY ? py - blackTopY : py < C.WHITE_KEY_TOP_Y ? C.WHITE_KEY_TOP_Y - py : 0;
      if (dy >= rY) continue;
      // Normalized ellipsoid penetration depth into black-key AABB
      const nx = dx / rX, ny = dy / rY, nz = dz / rZ;
      const normDist = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (normDist < 1.0) {
        const pen = (1.0 - normDist) * Math.min(rX, rY, rZ);
        if (pen > maxPen) maxPen = pen;
      }
    }
    return maxPen;
  }

  return { getPhysicalMidiAt, maxBlackKeySideClipPen, blacks };
}

function findPoseIndexAtBeat(poses, beat) {
  let lo = 0;
  let hi = poses.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (poses[mid].beat <= beat + BEAT_EPS) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

function createRuntimeHandState(rig) {
  return {
    rig,
    hasPose: false,
    hasActive: false,
    hasCrossover: false,
    activeMeanX: rig.sign === 1 ? 0.55 : -1.4,
    activeNotes: [],
    activeByFinger: [null, null, null, null, null, null],
    upcomingByFinger: [null, null, null, null, null, null],
    nextPose: null,
    secondsToAttack: Infinity,
    spreadX: 1.0,
    targetPalmX: rig.sign === 1 ? 0.55 : -1.4,
    targetPalmY: 0.60,
    targetPalmZ: 1.98,
    targetYaw: 0,
    targetRoll: 0,
    targetPitch: 0.01,
    palmQuat: new THREE.Quaternion(),
    palmCenter: new THREE.Vector3(),
    palmSpheres: PALM_COLLISION_SPHERES.map(() => new THREE.Vector3()),
    minX: Infinity,
    maxX: -Infinity,
    j0W: [null, new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    j1W: [null, new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    j2W: [null, new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    tipW: [null, new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    ikInfo: [null, null, null, null, null, null],
    strikeY: [0, 0, 0, 0, 0, 0],
    targetZ: [0, 0, 0, 0, 0, 0],
    palmWorstY: Infinity,
  };
}

function prepareRuntimeHandState(state, poses, beat, bpm, keySpecs, C) {
  const rig = state.rig;
  state.activeNotes.length = 0;
  for (let f = 1; f <= 5; f++) {
    state.activeByFinger[f] = null;
    state.upcomingByFinger[f] = null;
  }
  if (!poses.length) {
    state.hasPose = false;
    state.hasActive = false;
    state.hasCrossover = false;
    state.nextPose = null;
    state.secondsToAttack = Infinity;
    return;
  }
  state.hasPose = true;
  const idx = findPoseIndexAtBeat(poses, beat);
  const pose = idx >= 0 ? poses[idx] : poses[0];
  const next = idx + 1 < poses.length ? poses[idx + 1] : null;
  const nextRef = next ?? pose;
  const t = idx >= 0 && next ? THREE.MathUtils.smoothstep(beat, next.beat - pose.travel, next.beat) : 0;

  if (idx >= 0) {
    for (let i = 0; i < pose.notes.length; i++) {
      const n = pose.notes[i];
      if (beat + BEAT_EPS < n.release) {
        state.activeNotes.push(n);
        state.activeByFinger[n.finger] = n;
      }
    }
  }
  if (next) {
    for (let i = 0; i < next.notes.length; i++) {
      state.upcomingByFinger[next.notes[i].finger] = next.notes[i];
    }
  }
  state.nextPose = next;
  state.secondsToAttack = next ? (Math.max(0, next.beat - beat) * 60) / bpm : Infinity;
  state.hasActive = state.activeNotes.length > 0;
  state.hasCrossover = state.activeNotes.some((n) => n.isCrossover);
  let maxVel = 0;
  let xSum = 0;
  for (let i = 0; i < state.activeNotes.length; i++) {
    const n = state.activeNotes[i];
    const sp = keySpecs[n.midi];
    n._x = sp.x;
    n._isBlack = sp.isBlack;
    xSum += sp.x;
    const v = normalizeVelocity(n.velocity);
    if (v > maxVel) maxVel = v;
  }
  const nextBeatDist = next ? next.beat - beat : Infinity;
  const restFactor = state.hasActive ? 0 : THREE.MathUtils.smoothstep(nextBeatDist, 0.55, 2.6);
  let targetPalmX = THREE.MathUtils.lerp(pose.x, nextRef.x, t);
  const spreadX = THREE.MathUtils.lerp(pose.spread, nextRef.spread, t);
  const blackShiftZ = THREE.MathUtils.lerp(pose.blackShift, nextRef.blackShift, t);
  const crossoverArc = 4 * t * (1 - t) * Math.min(1, Math.abs(nextRef.x - pose.x) / (5 * C.WHITE_KEY_PITCH));
  const wideT = C.WIDE_SPREAD_GAIN > 1e-6 ? Math.max(0, Math.min(1, (spreadX - 1) / C.WIDE_SPREAD_GAIN)) : 0;
  const wideArchDropY = wideT * C.WIDE_ARCH_DROP_Y;
  const blackLiftY =
    Math.min(1, Math.max(0, -blackShiftZ - C.BLACK_LIFT_SHIFT_MIN) / C.BLACK_LIFT_SHIFT_SPAN) *
    C.BLACK_KEY_HEIGHT *
    C.BLACK_LIFT_Y_FACTOR;
  const restLiftY = restFactor * 0.10;
  const weightDropY = maxVel * C.WEIGHT_DROP_Y;
  const crossoverLiftY = crossoverArc * 0.12;

  let targetPalmZ = C.KEY_FRONT_Z + C.PALM_BASE_Z_OFFSET - wideT * C.WIDE_SHIFT_Z + blackShiftZ;
  if (C.hasUniversalBlackZ && state.activeNotes.length > 0) {
    const unit = spreadX * C.WHITE_KEY_PITCH;
    let loSigned = -Infinity;
    let hiSigned = Infinity;
    let minActiveX = Infinity;
    let maxActiveX = -Infinity;
    let anyBlack = false;
    let thumbBlack = false;
    let pinkyBlack = false;
    let thumbWhite = false;
    let hasInnerSemitonePair = false;
    for (let i = 0; i < state.activeNotes.length; i++) {
      const n = state.activeNotes[i];
      const sp = keySpecs[n.midi];
      const f = n.finger;
      const minReach = sp.isBlack && f === 1 ? Math.max(-3.0, C.REACH_MIN[1]) : C.REACH_MIN[f];
      const kx = rig.sign * sp.x;
      const loN = kx - C.REACH_MAX[f] * unit;
      const hiN = kx - minReach * unit;
      if (loN > loSigned) loSigned = loN;
      if (hiN < hiSigned) hiSigned = hiN;
      if (sp.x < minActiveX) minActiveX = sp.x;
      if (sp.x > maxActiveX) maxActiveX = sp.x;
      if (sp.isBlack) {
        anyBlack = true;
        if (f === 1) thumbBlack = true;
        if (f === 5) pinkyBlack = true;
      } else if (f === 1) {
        thumbWhite = true;
      }
    }
    if (C.hasWhiteAlleyRefine && anyBlack && !thumbBlack && !pinkyBlack && state.activeNotes.length >= 2) {
      for (let a = 0; a < state.activeNotes.length && !hasInnerSemitonePair; a++) {
        const sA = keySpecs[state.activeNotes[a].midi];
        for (let b = a + 1; b < state.activeNotes.length; b++) {
          const sB = keySpecs[state.activeNotes[b].midi];
          if (Math.abs(sB.x - sA.x) < 0.17 && sA.isBlack !== sB.isBlack && Math.abs(state.activeNotes[b].finger - state.activeNotes[a].finger) === 1) {
            hasInnerSemitonePair = true;
            break;
          }
        }
      }
    }
    const curSigned = rig.sign * targetPalmX;
    targetPalmX =
      loSigned <= hiSigned
        ? rig.sign * THREE.MathUtils.clamp(curSigned, loSigned, hiSigned)
        : rig.sign * 0.5 * (loSigned + hiSigned);
    if (thumbBlack) {
      targetPalmZ = Math.min(targetPalmZ, C.KEY_FRONT_Z + C.PALM_BASE_Z_OFFSET + C.BLACK_SHIFT_THUMB_Z);
    } else if (anyBlack) {
      const isWide = maxActiveX - minActiveX >= C.WHITE_KEY_PITCH * C.WIDE_BLACK_SPAN_KEYS;
      targetPalmZ = Math.min(targetPalmZ, C.KEY_FRONT_Z + C.PALM_BASE_Z_OFFSET + (isWide ? C.BLACK_SHIFT_WIDE_Z : hasInnerSemitonePair ? -0.04 : C.BLACK_SHIFT_Z));
    } else if (thumbWhite) {
      targetPalmZ = Math.min(targetPalmZ, C.KEY_FRONT_Z + C.PALM_BASE_Z_OFFSET + C.THUMB_WHITE_SHIFT_Z);
    }
  }

  state.activeMeanX = state.hasActive ? xSum / state.activeNotes.length : targetPalmX;
  state.spreadX = spreadX;
  state.targetPalmX = targetPalmX;
  state.targetPalmY = Math.max(
    C.WHITE_KEY_TOP_Y + (C.PALM_MIN_Y_OFFSET || 0.37),
    C.WHITE_KEY_TOP_Y + C.PALM_BASE_Y_OFFSET - wideArchDropY + blackLiftY + restLiftY + crossoverLiftY - weightDropY,
  );
  state.targetPalmZ = targetPalmZ;
  state.targetYaw = 0;
  state.targetRoll = -rig.sign * (C.PALM_BASE_ROLL + crossoverArc * 0.05);
  state.targetPitch = C.PALM_BASE_PITCH + restFactor * 0.02 - maxVel * C.PALM_PITCH_VEL_FACTOR;
}

const _targetWorldTmp = new THREE.Vector3();
const _sepTargetW = new THREE.Vector3();
const _sepTargetLocal = new THREE.Vector3();

function measureBlackKeySidePenAudit(px, py, pz, rX, rY, rZ, physKey, C) {
  const blackFrontZ = C.KEY_BACK_Z + C.BLACK_KEY_DEPTH;
  const blackTopY = C.WHITE_KEY_TOP_Y + C.BLACK_KEY_HEIGHT;
  const blackHalfW = C.BLACK_KEY_WIDTH * 0.5;
  if (pz - rZ > blackFrontZ || pz + rZ < C.KEY_BACK_Z) return { pen: 0, targetX: px, hasBothWalls: false };
  if (py - rY >= blackTopY - 0.008) return { pen: 0, targetX: px, hasBothWalls: false };
  let maxPen = 0;
  let leftWall = -Infinity;
  let rightWall = Infinity;
  const blacks = physKey.blacks;
  for (let i = 0; i < blacks.length; i++) {
    const bx = blacks[i].x;
    if (bx < px && bx + blackHalfW > leftWall) leftWall = bx + blackHalfW;
    if (bx >= px && bx - blackHalfW < rightWall) rightWall = bx - blackHalfW;
    if (bx - px > C.WHITE_KEY_PITCH) break;
    const dx = Math.max(0, Math.abs(px - bx) - blackHalfW);
    if (dx >= rX) continue;
    const dz = pz > blackFrontZ ? pz - blackFrontZ : pz < C.KEY_BACK_Z ? C.KEY_BACK_Z - pz : 0;
    if (dz >= rZ) continue;
    const dy = py > blackTopY ? py - blackTopY : py < C.WHITE_KEY_TOP_Y ? C.WHITE_KEY_TOP_Y - py : 0;
    if (dy >= rY) continue;
    const nx = dx / rX;
    const ny = dy / rY;
    const nz = dz / rZ;
    const normDist = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (normDist < 1.0) {
      const pen = (1.0 - normDist) * Math.min(rX, rY, rZ);
      if (pen > maxPen) maxPen = pen;
    }
  }
  if (maxPen <= 0) return { pen: 0, targetX: px, hasBothWalls: false };
  const closeLeft = px - leftWall < C.WHITE_KEY_PITCH * 0.85;
  const closeRight = rightWall - px < C.WHITE_KEY_PITCH * 0.85;
  let targetX = px;
  if (closeLeft && closeRight) targetX = 0.5 * (leftWall + rightWall);
  else if (closeLeft) targetX = Math.max(px, leftWall + rX + 0.003);
  else if (closeRight) targetX = Math.min(px, rightWall - rX - 0.003);
  return { pen: maxPen, targetX, hasBothWalls: closeLeft && closeRight };
}

function computeSplayConeIntervalAudit(state, spreadX, yaw, palmZ, keySpecs, C, palmY = state.targetPalmY, zBias = 0) {
  const rig = state.rig;
  let loX = -Infinity;
  let hiX = Infinity;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const blackFrontZ = C.KEY_BACK_Z + C.BLACK_KEY_DEPTH;
  for (let i = 0; i < state.activeNotes.length; i++) {
    const n = state.activeNotes[i];
    const f = n.finger;
    const chain = rig.chains[f - 1];
    const spec = keySpecs[n.midi];
    const pc = ((n.midi % 12) + 12) % 12;
    const thumbCanGoDeep = pc === 0 || pc === 4 || pc === 5 || pc === 11;
    const strikeY = (spec.isBlack ? C.WHITE_KEY_TOP_Y + C.BLACK_KEY_HEIGHT : C.WHITE_KEY_TOP_Y) - 0.06 + C.ACTIVE_TIP_Y_PAD[f];
    const keyFrontLim = spec.isBlack ? blackFrontZ - 0.055 : C.KEY_FRONT_Z - 0.05;
    const keyBackLim = spec.isBlack
      ? C.KEY_BACK_Z + 0.08
      : f === 1 && !thumbCanGoDeep
        ? blackFrontZ + SIDE_CLIP_RZ[1] + 0.015
        : C.KEY_BACK_Z + 0.24;
    const strikeZ = spec.isBlack
      ? zBias < 0
        ? C.KEY_BACK_Z + C.BLACK_KEY_DEPTH * 0.24
        : zBias > 0 || f === 1
          ? blackFrontZ - 0.06
          : C.KEY_BACK_Z + C.BLACK_KEY_DEPTH * 0.52
      : zBias < 0
        ? f === 1 && !thumbCanGoDeep
          ? blackFrontZ + 0.03
          : C.KEY_BACK_Z + 0.26
        : zBias > 0
          ? C.KEY_FRONT_Z - 0.07
          : C.KEY_FRONT_Z + C.WHITE_STRIKE_Z_OFFSET[f];
    const j0 = chain.restPosAligned[0];
    const j0xW = j0.x * C.HAND_SCALE * spreadX;
    const j0yW = j0.y * C.HAND_SCALE;
    const j0zW = j0.z * C.HAND_SCALE;
    const totalScene = chain.totalLen * C.HAND_SCALE;
    const dy = strikeY - (palmY + j0yW);
    const maxHoriz = Math.sqrt(Math.max(0.06, (totalScene * 0.94) * (totalScene * 0.94) - dy * dy));
    const j0zWorld = palmZ + j0zW * cosY - j0xW * sinY;
    const dzFront = Math.max(0.20, j0zWorld - keyFrontLim);
    const dzBack = Math.max(0.26, j0zWorld - keyBackLim);
    const dzNominal = THREE.MathUtils.clamp(j0zWorld - strikeZ, dzFront, Math.min(dzBack, maxHoriz * 0.94));
    const dzForLen = Math.min(dzNominal, maxHoriz * 0.90);
    const maxLatLen = Math.sqrt(Math.max(0.04, maxHoriz * maxHoriz - dzForLen * dzForLen));
    const splayCap = C.ACTIVE_MAX_SPLAY_RAD[f] - (spec.isBlack ? 0.025 : 0.042);
    const yawLo = Math.max(-1.26, chain.restYaw - splayCap);
    const yawHi = Math.min(1.26, chain.restYaw + splayCap);
    const minDx = Math.max(-maxLatLen, dzNominal * Math.tan(yawLo)) * spreadX;
    const maxDx = Math.min(maxLatLen, dzNominal * Math.tan(yawHi)) * spreadX;
    const localZ = j0zW - dzNominal;
    const relMinX = (j0xW + minDx) * cosY + localZ * sinY;
    const relMaxX = (j0xW + maxDx) * cosY + localZ * sinY;
    const loN = spec.x - Math.max(relMinX, relMaxX);
    const hiN = spec.x - Math.min(relMinX, relMaxX);
    if (loN > loX) loX = loN;
    if (hiN < hiX) hiX = hiN;
  }
  return { loX, hiX };
}

function computeMaxAllowedPalmZAudit(state, keySpecs, C) {
  if (state.activeNotes.length === 0) return Infinity;
  let maxZ = Infinity;
  const cosY = Math.cos(state.targetYaw);
  const sinY = Math.sin(state.targetYaw);
  for (let i = 0; i < state.activeNotes.length; i++) {
    const n = state.activeNotes[i];
    const f = n.finger;
    const ch = state.rig.chains[f - 1];
    const spec = keySpecs[n.midi];
    const keyFrontLim = spec.isBlack ? C.KEY_BACK_Z + C.BLACK_KEY_DEPTH - 0.065 : C.KEY_FRONT_Z - 0.055;
    const strikeY = (spec.isBlack ? C.WHITE_KEY_TOP_Y + C.BLACK_KEY_HEIGHT : C.WHITE_KEY_TOP_Y) - 0.06 + C.ACTIVE_TIP_Y_PAD[f];
    const j0 = ch.restPosAligned[0];
    const j0xLocal = j0.x * C.HAND_SCALE * state.spreadX;
    const j0zLocal = j0.z * C.HAND_SCALE;
    const j0xW = state.targetPalmX + j0xLocal * cosY + j0zLocal * sinY;
    const j0yW = state.targetPalmY + j0.y * C.HAND_SCALE;
    const dx = (spec.x - j0xW) / state.spreadX;
    const dy = strikeY - j0yW;
    const maxR = ch.totalLen * C.HAND_SCALE * 0.945;
    const maxDz = Math.sqrt(Math.max(0.04, maxR * maxR - dx * dx - dy * dy));
    const allowedZ = keyFrontLim - (j0zLocal * cosY - j0xLocal * sinY) + maxDz;
    if (allowedZ < maxZ) maxZ = allowedZ;
  }
  return maxZ;
}

function computeMinAllowedPalmZAudit(state, keySpecs, C, reachOnly = false) {
  if (state.activeNotes.length === 0) return C.KEY_BACK_Z + 0.85;
  let minZ = C.KEY_BACK_Z + 0.85;
  const cosY = Math.cos(state.targetYaw);
  const sinY = Math.sin(state.targetYaw);
  for (let i = 0; i < state.activeNotes.length; i++) {
    const n = state.activeNotes[i];
    const f = n.finger;
    const ch = state.rig.chains[f - 1];
    const spec = keySpecs[n.midi];
    const pc = ((n.midi % 12) + 12) % 12;
    const thumbCanGoDeep = pc === 0 || pc === 4 || pc === 5 || pc === 11;
    const keyBackLim = spec.isBlack
      ? C.KEY_BACK_Z + 0.13
      : f === 1 && !thumbCanGoDeep
        ? C.KEY_BACK_Z + C.BLACK_KEY_DEPTH + SIDE_CLIP_RZ[1] + 0.015
        : C.KEY_BACK_Z + 0.24;
    const strikeY = (spec.isBlack ? C.WHITE_KEY_TOP_Y + C.BLACK_KEY_HEIGHT : C.WHITE_KEY_TOP_Y) - 0.06 + C.ACTIVE_TIP_Y_PAD[f];
    const j0 = ch.restPosAligned[0];
    const j0xLocal = j0.x * C.HAND_SCALE * state.spreadX;
    const j0zLocal = j0.z * C.HAND_SCALE;
    const j0xW = state.targetPalmX + j0xLocal * cosY + j0zLocal * sinY;
    const dy = strikeY - (state.targetPalmY + j0.y * C.HAND_SCALE);
    const totalScene = ch.totalLen * C.HAND_SCALE;
    const minR = totalScene * (ch.isThumb ? 0.80 : 0.72);
    const minDzHard = spec.isBlack ? 0.36 : 0.28;
    const minDzReach = Math.max(minDzHard, Math.sqrt(Math.max(0.04, minR * minR - dy * dy)));
    let needDz = minDzReach;
    if (!reachOnly) {
      const dxLocal = ((spec.x - j0xW) * cosY) / state.spreadX;
      const splayCap = C.ACTIVE_MAX_SPLAY_RAD[f] - 0.025;
      const yawLo = Math.max(-1.24, ch.restYaw - splayCap);
      const yawHi = Math.min(1.24, ch.restYaw + splayCap);
      let minDzSplay = 0;
      if (dxLocal > 0.015 && yawHi > 0.06) {
        minDzSplay = dxLocal / Math.tan(yawHi);
      } else if (dxLocal < -0.015 && yawLo < -0.06) {
        minDzSplay = (-dxLocal) / Math.tan(-yawLo);
      }
      const maxDzCap = Math.sqrt(Math.max(0.04, (totalScene * 0.88) * (totalScene * 0.88) - dy * dy));
      needDz = Math.max(minDzReach, Math.min(maxDzCap, minDzSplay));
    }
    const floorZ = keyBackLim - (j0zLocal * cosY - j0xLocal * sinY) + needDz;
    if (floorZ > minZ) minZ = floorZ;
  }
  return minZ;
}

function computeMaxSafePalmYAudit(state, keySpecs, C, zBias = 0) {
  if (state.activeNotes.length === 0) return C.WHITE_KEY_TOP_Y + 1.25;
  let maxY = C.WHITE_KEY_TOP_Y + 1.18;
  const cosY = Math.cos(state.targetYaw);
  const sinY = Math.sin(state.targetYaw);
  const blackFrontZ = C.KEY_BACK_Z + C.BLACK_KEY_DEPTH;
  for (let i = 0; i < state.activeNotes.length; i++) {
    const n = state.activeNotes[i];
    const f = n.finger;
    const ch = state.rig.chains[f - 1];
    const spec = keySpecs[n.midi];
    const pc = ((n.midi % 12) + 12) % 12;
    const thumbCanGoDeep = pc === 0 || pc === 4 || pc === 5 || pc === 11;
    const j0 = ch.restPosAligned[0];
    const j0x = state.targetPalmX + j0.x * C.HAND_SCALE * state.spreadX * cosY + j0.z * C.HAND_SCALE * sinY;
    const j0z = state.targetPalmZ - j0.x * C.HAND_SCALE * state.spreadX * sinY + j0.z * C.HAND_SCALE * cosY;
    const keyFrontLim = spec.isBlack ? blackFrontZ - 0.075 : C.KEY_FRONT_Z - 0.05;
    const keyBackLim = spec.isBlack
      ? C.KEY_BACK_Z + 0.13
      : f === 1 && !thumbCanGoDeep
        ? blackFrontZ + SIDE_CLIP_RZ[1] + 0.01
        : C.KEY_BACK_Z + 0.24;
    const nominalZ = spec.isBlack
      ? f === 1
        ? blackFrontZ - 0.07
        : C.KEY_BACK_Z + C.BLACK_KEY_DEPTH * 0.52
      : C.KEY_FRONT_Z + C.WHITE_STRIKE_Z_OFFSET[f];
    const solvedZ = state.strikeY[f] > 0 ? state.targetZ[f] : nominalZ;
    const estZ =
      zBias < 0
        ? Math.max(keyBackLim, Math.min(keyFrontLim, j0z - 0.48))
        : zBias > 0
          ? Math.max(keyBackLim, Math.min(keyFrontLim, keyFrontLim - 0.04))
          : THREE.MathUtils.clamp(solvedZ, keyBackLim, keyFrontLim);
    const dWx = spec.x - j0x;
    const dWz = estZ - j0z;
    const dx = (dWx * cosY - dWz * sinY) / state.spreadX;
    const dz = dWx * sinY + dWz * cosY;
    const horizSq = dx * dx + dz * dz;
    const maxR = ch.totalLen * C.HAND_SCALE * 0.945;
    const baseStrikeY =
      state.strikeY[f] > 0
        ? state.strikeY[f]
        : (spec.isBlack ? C.WHITE_KEY_TOP_Y + C.BLACK_KEY_HEIGHT : C.WHITE_KEY_TOP_Y) - 0.085;
    if (horizSq >= maxR * maxR - 0.01) {
      maxY = Math.min(maxY, C.WHITE_KEY_TOP_Y + (C.PALM_MIN_Y_OFFSET || 0.37));
    } else {
      const allowDy = Math.sqrt(maxR * maxR - horizSq);
      const capY = baseStrikeY + C.ACTIVE_TIP_Y_PAD[f] + allowDy - j0.y * C.HAND_SCALE;
      if (capY < maxY) maxY = capY;
    }
  }
  return Math.max(C.WHITE_KEY_TOP_Y + (C.PALM_MIN_Y_OFFSET || 0.37), maxY);
}

function refineActivePalmForSplayConesAudit(state, keySpecs, C) {
  if (!C.hasSplayConeRefine || state.activeNotes.length === 0) return;
  let spread = state.spreadX;
  let yaw = state.targetYaw;
  let cone = computeSplayConeIntervalAudit(state, spread, yaw, state.targetPalmZ, keySpecs, C, state.targetPalmY);
  if (cone.loX > cone.hiX && spread < C.MAX_TRANSFER_SPREAD) {
    const widened = computeSplayConeIntervalAudit(state, C.MAX_TRANSFER_SPREAD, yaw, state.targetPalmZ, keySpecs, C, state.targetPalmY);
    if (widened.loX - widened.hiX < cone.loX - cone.hiX) {
      spread = C.MAX_TRANSFER_SPREAD;
      cone = widened;
    }
  }
  if (cone.loX > cone.hiX) {
    let bestGap = cone.loX - cone.hiX;
    let bestYaw = yaw;
    let bestCone = cone;
    for (let k = -6; k <= 6; k++) {
      const candYaw = k * 0.04;
      const c = computeSplayConeIntervalAudit(state, spread, candYaw, state.targetPalmZ, keySpecs, C, state.targetPalmY);
      const gap = Math.max(0, c.loX - c.hiX);
      if (
        gap < bestGap - 1e-4 ||
        (gap <= 1e-4 && bestGap <= 1e-4 && Math.abs(candYaw - yaw) < Math.abs(bestYaw - yaw))
      ) {
        bestGap = gap;
        bestYaw = candYaw;
        bestCone = c;
      }
    }
    yaw = bestYaw;
    cone = bestCone;
  }
  state.spreadX = spread;
  state.targetYaw = yaw;
  state.targetPalmX = cone.loX <= cone.hiX ? THREE.MathUtils.clamp(state.targetPalmX, cone.loX, cone.hiX) : 0.5 * (cone.loX + cone.hiX);
  const maxZ = computeMaxAllowedPalmZAudit(state, keySpecs, C);
  if (state.targetPalmZ > maxZ) {
    state.targetPalmZ = maxZ;
    const cone2 = computeSplayConeIntervalAudit(state, state.spreadX, state.targetYaw, state.targetPalmZ, keySpecs, C, state.targetPalmY);
    if (cone2.loX <= cone2.hiX) {
      state.targetPalmX = THREE.MathUtils.clamp(state.targetPalmX, cone2.loX, cone2.hiX);
    }
  }
  const maxSafeY = computeMaxSafePalmYAudit(state, keySpecs, C, 0);
  if (state.targetPalmY > maxSafeY) {
    state.targetPalmY = maxSafeY;
  }
}

function refineActiveWhiteKeyAlleyAudit(state, f, keySpecs, physKey, C, allowApronJump = true) {
  if (!C.hasWhiteAlleyRefine) return;
  const an = state.activeByFinger[f];
  if (!an) return;
  const spec = keySpecs[an.midi];
  if (spec.isBlack) return;
  const chain = state.rig.chains[f - 1];
  const rX = SIDE_CLIP_RX[f];
  const rZ = SIDE_CLIP_RZ[f];
  const whiteApronMinZ = C.KEY_BACK_Z + C.BLACK_KEY_DEPTH + 0.145;
  const maxShiftX = C.WHITE_KEY_PITCH * 0.25;
  const scaleX = C.HAND_SCALE * state.spreadX;
  const invScaleX = 1 / scaleX;

  let targetX = state.tipW[f].x;
  const targetY = state.strikeY[f] + C.ACTIVE_TIP_Y_PAD[f];
  let targetZ = state.tipW[f].z;

  setPalmTransform(state);
  const solveAt = (tx, tz) => {
    _sepTargetW.set(tx, targetY, tz);
    _sepTargetLocal.copy(_sepTargetW).sub(_palmCenter).applyQuaternion(_invPalmQuat);
    _sepTargetLocal.x *= invScaleX;
    _sepTargetLocal.y *= C.INV_HAND_SCALE;
    _sepTargetLocal.z *= C.INV_HAND_SCALE;
    state.ikInfo[f] = solveFingerChainLocal(
      chain,
      _sepTargetLocal,
      true,
      false,
      state,
      C,
      state.j0W[f],
      state.j1W[f],
      state.j2W[f],
      state.tipW[f],
    );
    state.targetZ[f] = state.tipW[f].z;
  };
  const measureAll = () => {
    const hitT = measureBlackKeySidePenAudit(state.tipW[f].x, state.tipW[f].y, state.tipW[f].z, rX, FINGER_TIP_SKIN_RADIUS[f] * 0.85, rZ, physKey, C);
    const hit2 = measureBlackKeySidePenAudit(state.j2W[f].x, state.j2W[f].y, state.j2W[f].z, rX, FINGER_J2_SKIN_RADIUS[f] * 0.85, rZ * 0.85, physKey, C);
    const hit1 = measureBlackKeySidePenAudit(state.j1W[f].x, state.j1W[f].y, state.j1W[f].z, rX * 1.1, FINGER_J1_SKIN_RADIUS[f] * 0.85, rZ * 0.85, physKey, C);
    const valid =
      Math.abs(state.tipW[f].x - spec.x) <= C.WHITE_KEY_PITCH * 0.27 &&
      Math.abs(state.tipW[f].y - targetY) <= 0.015 &&
      state.tipW[f].z >= C.KEY_BACK_Z + 0.14 &&
      state.tipW[f].z <= C.KEY_FRONT_Z - 0.03;
    return { hitT, hit2, hit1, worstPen: valid ? Math.max(hitT.pen, hit2.pen, hit1.pen) : 9.9 };
  };

  let cur = measureAll();
  if (cur.worstPen <= 0.0114) return;
  let bestPen = cur.worstPen;
  let bestX = targetX;
  let bestZ = targetZ;

  const candZs = [];
  if (allowApronJump) {
    if (f === 1) candZs.push(C.KEY_BACK_Z + C.BLACK_KEY_DEPTH + SIDE_CLIP_RZ[1] + 0.02);
    candZs.push(
      C.KEY_BACK_Z + C.BLACK_KEY_DEPTH + rZ + 0.015,
      C.KEY_BACK_Z + C.BLACK_KEY_DEPTH + rZ + 0.06,
      whiteApronMinZ + 0.05,
    );
  }
  const maxFwdZ = allowApronJump ? C.KEY_FRONT_Z - 0.05 : C.KEY_BACK_Z + C.BLACK_KEY_DEPTH + 0.04;
  candZs.push(
    targetZ,
    Math.min(maxFwdZ, targetZ + 0.06),
    Math.min(maxFwdZ, targetZ + 0.14),
    Math.min(maxFwdZ, targetZ + 0.22),
    Math.min(maxFwdZ, targetZ + 0.30),
    Math.min(maxFwdZ, targetZ + 0.38),
    Math.max(C.KEY_BACK_Z + 0.24, targetZ - 0.03),
    Math.max(C.KEY_BACK_Z + 0.24, targetZ - 0.07),
    Math.max(C.KEY_BACK_Z + 0.24, targetZ - 0.12),
    Math.max(C.KEY_BACK_Z + 0.24, targetZ - 0.18),
    Math.max(C.KEY_BACK_Z + 0.24, targetZ - 0.25),
    Math.max(C.KEY_BACK_Z + 0.24, targetZ - 0.33),
  );

  for (let zi = 0; zi < candZs.length; zi++) {
    const zTry = candZs[zi];
    let xTry = targetX;
    solveAt(xTry, zTry);
    cur = measureAll();
    if (cur.worstPen < bestPen) {
      bestPen = cur.worstPen;
      bestX = xTry;
      bestZ = zTry;
      if (bestPen <= 0.0114) return;
    }
    if (cur.worstPen > 5.0) continue;
    for (let sub = 0; sub < 6; sub++) {
      const { hitT, hit2, hit1 } = cur;
      let errX = 0;
      if (hitT.hasBothWalls || hit2.hasBothWalls) {
        const alleyCenter = hitT.pen >= hit2.pen ? hitT.targetX : hit2.targetX;
        if (hitT.pen > 0.0112 && hit2.pen > 0.0112) {
          errX = alleyCenter - 0.5 * (state.tipW[f].x + state.j2W[f].x);
        } else if (hit2.pen > hitT.pen) {
          errX = alleyCenter - state.j2W[f].x;
        } else {
          errX = alleyCenter - state.tipW[f].x;
        }
        if (sub >= 2) errX *= 0.65;
      } else {
        const refHit = hit2.pen >= hitT.pen && hit2.pen >= hit1.pen ? hit2 : hitT.pen >= hit1.pen ? hitT : hit1;
        const refX = hit2.pen >= hitT.pen && hit2.pen >= hit1.pen ? state.j2W[f].x : hitT.pen >= hit1.pen ? state.tipW[f].x : state.j1W[f].x;
        errX = refHit.targetX - refX;
      }
      if (Math.abs(errX) < 1e-4) break;
      xTry = THREE.MathUtils.clamp(xTry + errX, spec.x - maxShiftX, spec.x + maxShiftX);
      solveAt(xTry, zTry);
      cur = measureAll();
      if (cur.worstPen < bestPen) {
        bestPen = cur.worstPen;
        bestX = xTry;
        bestZ = zTry;
        if (bestPen <= 0.0114) return;
      }
      if (cur.worstPen > 5.0) break;
    }
  }
  // A clamped joint may not follow the wall normal. Search the remaining
  // white-key width at the candidate depths before accepting a collision.
  if (bestPen > 0.0114) {
    for (const z of candZs) {
      for (const fraction of [0, 0.5, -0.5, 1, -1]) {
        const x = spec.x + fraction * maxShiftX;
        solveAt(x, z);
        cur = measureAll();
        if (cur.worstPen < bestPen) {
          bestPen = cur.worstPen;
          bestX = x;
          bestZ = z;
          if (bestPen <= 0.0114) return;
        }
      }
    }
  }
  if (bestPen > 5 || cur.worstPen > bestPen + 1e-5) {
    solveAt(bestX, bestZ);
  }
}

function runInterFingerSeparationAudit(state, otherState, keySpecs, C, getKeySurfaceHeightAt) {
  if (!C.hasInterFingerSep) return;
  const rig = state.rig;
  const sign = rig.sign;
  const scaleX = C.HAND_SCALE * state.spreadX;
  const invScaleX = 1 / scaleX;
  const minAdjTipGap = C.WHITE_KEY_PITCH * 0.62;
  const isTrueCrossing =
    !!otherState &&
    state.hasActive &&
    otherState.hasActive &&
    (sign === -1
      ? state.activeMeanX > otherState.activeMeanX + C.CROSSING_TRIGGER_GAP_X
      : otherState.activeMeanX > state.activeMeanX + C.CROSSING_TRIGGER_GAP_X);

  let oppBoundX = sign === -1 ? Infinity : -Infinity;
  if (otherState && otherState.hasPose && !isTrueCrossing) {
    if (otherState.hasActive) {
      let extX = sign === -1 ? Infinity : -Infinity;
      for (let k = 0; k < otherState.activeNotes.length; k++) {
        const kx = keySpecs[otherState.activeNotes[k].midi].x;
        if (sign === -1 ? kx < extX : kx > extX) extX = kx;
      }
      const palmEdge = otherState.targetPalmX + sign * 0.66 * otherState.spreadX;
      oppBoundX = sign === -1 ? Math.min(extX - 0.24, palmEdge) : Math.max(extX + 0.24, palmEdge);
    } else {
      oppBoundX = otherState.targetPalmX + sign * 0.66 * otherState.spreadX;
    }
  }

  const resolveIdleWorld = (f, worldPt, maxSplay) => {
    const chain = rig.chains[f - 1];
    const prevInfo = state.ikInfo[f];
    let loBound = -Infinity;
    let hiBound = Infinity;
    const startK = f === 1 ? 1 : state.hasCrossover ? 2 : 1;
    for (let k = f - 1; k >= startK; k--) {
      if (state.activeByFinger[k]) {
        const bx = state.tipW[k].x + sign * 0.05;
        if (sign === 1) loBound = Math.max(loBound, bx);
        else hiBound = Math.min(hiBound, bx);
        break;
      }
    }
    for (let k = f + 1; k <= 5; k++) {
      if (state.activeByFinger[k]) {
        if (f === 1 && state.hasCrossover) break;
        const bx = state.tipW[k].x - sign * 0.05;
        if (sign === 1) hiBound = Math.min(hiBound, bx);
        else loBound = Math.max(loBound, bx);
        break;
      }
    }
    if (loBound <= hiBound) {
      worldPt.x = THREE.MathUtils.clamp(worldPt.x, loBound, hiBound);
    } else if (Number.isFinite(loBound) && Number.isFinite(hiBound)) {
      worldPt.x = 0.5 * (loBound + hiBound);
    }
    setPalmTransform(state);
    _sepTargetLocal.copy(worldPt).sub(_palmCenter).applyQuaternion(_invPalmQuat);
    _sepTargetLocal.x *= invScaleX;
    _sepTargetLocal.y *= C.INV_HAND_SCALE;
    _sepTargetLocal.z *= C.INV_HAND_SCALE;
    const newInfo = solveIdleTargetToWorld(
      rig,
      chain,
      state,
      _sepTargetLocal,
      prevInfo?.hoverMargin ?? C.IDLE_HOVER_MARGIN,
      !!state.upcomingByFinger[f],
      C,
      getKeySurfaceHeightAt,
      state.j0W[f],
      state.j1W[f],
      state.j2W[f],
      state.tipW[f],
      maxSplay,
    );
    newInfo.isPreparing = prevInfo?.isPreparing ?? false;
    newInfo.hoverMargin = prevInfo?.hoverMargin ?? C.IDLE_HOVER_MARGIN;
    state.ikInfo[f] = newInfo;
  };

  const sandwiched = [false, false, false, false, false, false];
  if (C.hasSplayConeRefine) {
    for (let f = 2; f <= 4; f++) {
      if (state.activeByFinger[f]) continue;
      let loF = -1;
      for (let k = f - 1; k >= (state.hasCrossover ? 2 : 1); k--) {
        if (state.activeByFinger[k]) { loF = k; break; }
      }
      let hiF = -1;
      for (let k = f + 1; k <= 5; k++) {
        if (state.activeByFinger[k]) { hiF = k; break; }
      }
      if (loF > 0 && hiF > 0) {
        const slots = hiF - loF;
        const totalGap = (state.tipW[hiF].x - state.tipW[loF].x) * sign;
        if (totalGap < slots * (minAdjTipGap + 0.03)) sandwiched[f] = true;
      }
    }
  }

  for (let iter = 0; iter < 5; iter++) {
    if (Number.isFinite(oppBoundX)) {
      for (let f = 1; f <= 5; f++) {
        if (state.activeByFinger[f] || sandwiched[f]) continue;
        const overTip = (state.tipW[f].x - oppBoundX) * (-sign);
        const overJ2 = (state.j2W[f].x - oppBoundX) * (-sign);
        const over = Math.max(overTip, overJ2);
        if (over > 0) {
          _sepTargetW.copy(state.tipW[f]);
          const maxOutX = f < 5 ? state.tipW[f + 1].x - sign * (minAdjTipGap + 0.02) : sign * 1e6;
          const wantX = _sepTargetW.x + sign * (over + 0.05);
          const clampedX = sign === 1 ? Math.min(wantX, maxOutX) : Math.max(wantX, maxOutX);
          const blocked = Math.abs(wantX - clampedX) > 1e-3;
          _sepTargetW.x = clampedX;
          _sepTargetW.z += Math.min(0.14, over * 0.45 + (blocked ? 0.06 : 0));
          _sepTargetW.y += Math.min(0.24, over * 0.65 + (blocked ? 0.14 : 0));
          resolveIdleWorld(f, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[f] - 0.02);
        }
      }
    }

    if (C.hasSplayConeRefine) {
      for (let f = 2; f <= 4; f++) {
        if (state.activeByFinger[f]) continue;
        let loF = -1;
        for (let k = f - 1; k >= (state.hasCrossover ? 2 : 1); k--) {
          if (state.activeByFinger[k]) { loF = k; break; }
        }
        let hiF = -1;
        for (let k = f + 1; k <= 5; k++) {
          if (state.activeByFinger[k]) { hiF = k; break; }
        }
        if (loF > 0 && hiF > 0) {
          const slots = hiF - loF;
          const totalGap = (state.tipW[hiF].x - state.tipW[loF].x) * sign;
          if (totalGap < slots * (minAdjTipGap + 0.02)) {
            const relIdx = f - loF;
            const frac = slots === 3 ? (relIdx === 1 ? 0.28 : 0.58) : relIdx / slots;
            _sepTargetW.copy(state.tipW[f]);
            _sepTargetW.x = state.tipW[loF].x + (state.tipW[hiF].x - state.tipW[loF].x) * frac;
            if (slots >= 3) {
              const extendForward = f === 3 || (f === 2 && hiF === 5);
              if (extendForward) {
                const surfLow = getKeySurfaceHeightAt(
                  _sepTargetW.x,
                  Math.min(state.tipW[loF].z, state.tipW[hiF].z) - 0.18,
                  FINGER_FOOTPRINT_RX[f],
                  FINGER_FOOTPRINT_RZ[f],
                );
                _sepTargetW.y = Math.max(
                  (surfLow > 0 ? surfLow : C.WHITE_KEY_TOP_Y) + FINGER_TIP_SKIN_RADIUS[f] + 0.04,
                  Math.min(state.tipW[loF].y, state.tipW[hiF].y) + 0.24,
                );
                _sepTargetW.z = Math.min(state.tipW[loF].z, state.tipW[hiF].z) - 0.22;
              } else {
                _sepTargetW.y = Math.max(state.tipW[loF].y, state.tipW[hiF].y) + 0.44;
                _sepTargetW.z = Math.max(state.tipW[loF].z, state.tipW[hiF].z) + 0.14;
              }
            } else {
              _sepTargetW.y = Math.max(_sepTargetW.y, Math.max(state.tipW[loF].y, state.tipW[hiF].y) + 0.36);
              _sepTargetW.z = Math.min(state.tipW[loF].z, state.tipW[hiF].z) - 0.10;
            }
            resolveIdleWorld(f, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[f] - 0.02);
          }
        }
      }
    }

    for (let f = 2; f <= 4; f++) {
      if (sandwiched[f] || sandwiched[f + 1]) continue;
      const actA = !!state.activeByFinger[f];
      const actB = !!state.activeByFinger[f + 1];
      const tipGap = (state.tipW[f + 1].x - state.tipW[f].x) * sign;
      const j2Gap = (state.j2W[f + 1].x - state.j2W[f].x) * sign;
      const j1Gap = (state.j1W[f + 1].x - state.j1W[f].x) * sign;
      const minTipNeed = Math.max(minAdjTipGap, PHALANX_CAPSULE_R[f][2] + PHALANX_CAPSULE_R[f + 1][2] + 0.020);
      const minJ2Need = PHALANX_CAPSULE_R[f][1] + PHALANX_CAPSULE_R[f + 1][1] + 0.016;
      const maxDef = Math.max(minTipNeed - tipGap, (minJ2Need - j2Gap) * 1.15, (0.06 - j1Gap) * 1.3);
      if (maxDef <= 1e-4) continue;
      if (actA && !actB) {
        _sepTargetW.copy(state.tipW[f + 1]);
        _sepTargetW.x += sign * (maxDef + 0.03);
        if (tipGap < minTipNeed * 0.85) _sepTargetW.y = Math.max(_sepTargetW.y, state.tipW[f].y + 0.24);
        resolveIdleWorld(f + 1, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[f + 1] - 0.02);
      } else if (!actA && actB) {
        _sepTargetW.copy(state.tipW[f]);
        _sepTargetW.x -= sign * (maxDef + 0.03);
        if (tipGap < minTipNeed * 0.85) _sepTargetW.y = Math.max(_sepTargetW.y, state.tipW[f + 1].y + 0.24);
        resolveIdleWorld(f, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[f] - 0.02);
      } else if (!actA && !actB) {
        const half = maxDef * 0.55 + 0.012;
        _sepTargetW.copy(state.tipW[f]);
        _sepTargetW.x -= sign * half;
        resolveIdleWorld(f, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[f] - 0.02);
        _sepTargetW.copy(state.tipW[f + 1]);
        _sepTargetW.x += sign * half;
        resolveIdleWorld(f + 1, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[f + 1] - 0.02);
      }
    }

    for (let f = 4; f >= 2; f--) {
      if (sandwiched[f] || sandwiched[f + 1]) continue;
      const actA = !!state.activeByFinger[f];
      const actB = !!state.activeByFinger[f + 1];
      const tipGap = (state.tipW[f + 1].x - state.tipW[f].x) * sign;
      const j2Gap = (state.j2W[f + 1].x - state.j2W[f].x) * sign;
      const minTipNeed = Math.max(minAdjTipGap, PHALANX_CAPSULE_R[f][2] + PHALANX_CAPSULE_R[f + 1][2] + 0.020);
      const minJ2Need = PHALANX_CAPSULE_R[f][1] + PHALANX_CAPSULE_R[f + 1][1] + 0.016;
      const maxDef = Math.max(minTipNeed - tipGap, (minJ2Need - j2Gap) * 1.15);
      if (maxDef <= 1e-4) continue;
      if (!actA && actB) {
        _sepTargetW.copy(state.tipW[f]);
        _sepTargetW.x -= sign * (maxDef + 0.03);
        if (tipGap < minTipNeed * 0.85) _sepTargetW.y = Math.max(_sepTargetW.y, state.tipW[f + 1].y + 0.24);
        resolveIdleWorld(f, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[f] - 0.02);
      } else if (actA && !actB) {
        _sepTargetW.copy(state.tipW[f + 1]);
        _sepTargetW.x += sign * (maxDef + 0.03);
        if (tipGap < minTipNeed * 0.85) _sepTargetW.y = Math.max(_sepTargetW.y, state.tipW[f].y + 0.24);
        resolveIdleWorld(f + 1, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[f + 1] - 0.02);
      } else if (!actA && !actB) {
        const half = maxDef * 0.55 + 0.012;
        _sepTargetW.copy(state.tipW[f]);
        _sepTargetW.x -= sign * half;
        resolveIdleWorld(f, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[f] - 0.02);
        _sepTargetW.copy(state.tipW[f + 1]);
        _sepTargetW.x += sign * half;
        resolveIdleWorld(f + 1, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[f + 1] - 0.02);
      }
    }

    if (!state.hasCrossover) {
      for (let k = 2; k <= 5; k++) {
        const tGap = (state.tipW[k].x - state.tipW[1].x) * sign;
        const j2Gap = (state.j2W[k].x - state.j2W[1].x) * sign;
        const need1k = k === 2 ? Math.max(minAdjTipGap, PHALANX_CAPSULE_R[1][2] + PHALANX_CAPSULE_R[2][2] + 0.024) : 0.08;
        const def1k = Math.max(need1k - tGap, (k === 2 ? 0.20 : 0.06) - j2Gap);
        if (def1k <= 1e-4) continue;
        if (!state.activeByFinger[1]) {
          _sepTargetW.copy(state.tipW[1]);
          _sepTargetW.x -= sign * (def1k + 0.035);
          _sepTargetW.z += 0.05;
          if (j2Gap < 0) _sepTargetW.y = Math.max(_sepTargetW.y, state.tipW[k].y + 0.20);
          resolveIdleWorld(1, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[1] - 0.04);
          if (!state.activeByFinger[k] && (state.j2W[k].x - state.j2W[1].x) * sign < 0.04) {
            const remJ2 = 0.06 - (state.j2W[k].x - state.j2W[1].x) * sign;
            _sepTargetW.copy(state.tipW[k]);
            _sepTargetW.x += sign * remJ2;
            _sepTargetW.y = Math.max(_sepTargetW.y, state.tipW[1].y + 0.22);
            resolveIdleWorld(k, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[k] - 0.02);
          }
        } else if (!state.activeByFinger[k]) {
          _sepTargetW.copy(state.tipW[k]);
          const outerLim = k < 5 && state.activeByFinger[k + 1] ? state.tipW[k + 1].x - sign * 0.04 : sign * 1e6;
          const wantX = _sepTargetW.x + sign * (def1k + 0.035);
          _sepTargetW.x = sign === 1 ? Math.min(wantX, outerLim) : Math.max(wantX, outerLim);
          _sepTargetW.y = Math.max(_sepTargetW.y, state.tipW[1].y + 0.25);
          resolveIdleWorld(k, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[k] - 0.02);
        }
      }
    } else if (!state.activeByFinger[1] && !state.activeByFinger[2]) {
      const j2Gap = (state.j2W[2].x - state.j2W[1].x) * sign;
      if (j2Gap < -0.015 && state.j2W[2].y - state.tipW[1].y < 0.06) {
        _sepTargetW.copy(state.tipW[2]);
        _sepTargetW.y = Math.max(_sepTargetW.y, state.tipW[1].y + 0.20);
        resolveIdleWorld(2, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[2] - 0.02);
      }
    }

    for (let fA = 1; fA <= 4; fA++) {
      for (let fB = fA + 1; fB <= 5; fB++) {
        const actA = !!state.activeByFinger[fA];
        const actB = !!state.activeByFinger[fB];
        if (actA && actB) continue;
        const rA = PHALANX_CAPSULE_R[fA];
        const rB = PHALANX_CAPSULE_R[fB];
        const adj = fB === fA + 1;
        const d11 = segSegDist3D(state.j1W[fA], state.j2W[fA], state.j1W[fB], state.j2W[fB]);
        const d22 = segSegDist3D(state.j2W[fA], state.tipW[fA], state.j2W[fB], state.tipW[fB]);
        const d12 = segSegDist3D(state.j1W[fA], state.j2W[fA], state.j2W[fB], state.tipW[fB]);
        const d21 = segSegDist3D(state.j2W[fA], state.tipW[fA], state.j1W[fB], state.j2W[fB]);
        let pen = Math.max(
          rA[1] + rB[1] + 0.014 - d11,
          rA[2] + rB[2] + 0.014 - d22,
          rA[1] + rB[2] + 0.014 - d12,
          rA[2] + rB[1] + 0.014 - d21,
        );
        _vecA.lerpVectors(state.j0W[fB], state.j1W[fB], adj ? 0.45 : 0.0);
        const d10 = segSegDist3D(state.j1W[fA], state.j2W[fA], _vecA, state.j1W[fB]);
        const d20 = segSegDist3D(state.j2W[fA], state.tipW[fA], _vecA, state.j1W[fB]);
        pen = Math.max(pen, rA[1] + rB[0] + 0.014 - d10, rA[2] + rB[0] + 0.014 - d20);
        if (!(fA === 1 && fB === 2)) {
          _vecA.lerpVectors(state.j0W[fA], state.j1W[fA], adj ? 0.45 : 0.0);
          const d01 = segSegDist3D(_vecA, state.j1W[fA], state.j1W[fB], state.j2W[fB]);
          const d02 = segSegDist3D(_vecA, state.j1W[fA], state.j2W[fB], state.tipW[fB]);
          pen = Math.max(pen, rA[0] + rB[1] + 0.014 - d01, rA[0] + rB[2] + 0.014 - d02);
        }
        const tipDx = Math.abs(state.tipW[fB].x - state.tipW[fA].x);
        const tipDy = Math.abs(state.tipW[fB].y - state.tipW[fA].y);
        const tipDz = Math.abs(state.tipW[fB].z - state.tipW[fA].z);
        const crowded = tipDx < C.WHITE_KEY_PITCH * 0.58 && tipDy < 0.23 && tipDz < 0.36;
        if (pen <= 1e-4 && !crowded) continue;
        const liftY = Math.max(pen + 0.08, crowded ? 0.26 - tipDy + 0.02 : 0);
        if (fA === 1 && !actA && pen > 0) {
          _sepTargetW.copy(state.tipW[1]);
          _sepTargetW.x -= sign * (pen + 0.05);
          _sepTargetW.z += 0.04;
          resolveIdleWorld(1, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[1] - 0.04);
        } else if (!actA && !actB) {
          const aIsForward = state.tipW[fA].z <= state.tipW[fB].z;
          const fwdF = aIsForward ? fA : fB;
          const bckF = aIsForward ? fB : fA;
          const latStep = pen > 0 ? pen + 0.036 : 0.022;
          const hitProx = rA[2] + rB[0] + 0.014 - d20 > 0 || rA[1] + rB[0] + 0.014 - d10 > 0;
          _sepTargetW.copy(state.tipW[fwdF]);
          if (!sandwiched[fwdF]) _sepTargetW.x += sign * (aIsForward ? -1 : 1) * latStep;
          _sepTargetW.z -= 0.12;
          resolveIdleWorld(fwdF, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[fwdF] - 0.02);
          _sepTargetW.copy(state.tipW[bckF]);
          if (!sandwiched[bckF]) _sepTargetW.x += sign * (aIsForward ? 1 : -1) * latStep;
          _sepTargetW.y = Math.max(_sepTargetW.y + liftY, state.tipW[fwdF].y + 0.25);
          if (!hitProx) _sepTargetW.z += 0.08;
          resolveIdleWorld(bckF, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[bckF] - 0.02);
          if (sandwiched[fA] && sandwiched[fB] && (state.tipW[fB].x - state.tipW[fA].x) * sign < 0.03) {
            const midX = 0.5 * (state.tipW[fA].x + state.tipW[fB].x);
            _sepTargetW.copy(state.tipW[fA]);
            _sepTargetW.x = midX - sign * 0.03;
            resolveIdleWorld(fA, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[fA] - 0.02);
            _sepTargetW.copy(state.tipW[fB]);
            _sepTargetW.x = midX + sign * 0.03;
            resolveIdleWorld(fB, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[fB] - 0.02);
          }
        } else if (!actB) {
          _sepTargetW.copy(state.tipW[fB]);
          if (pen > 0) _sepTargetW.x += sign * (pen + (fA === 1 ? 0.060 : 0.030));
          _sepTargetW.y = Math.max(_sepTargetW.y + liftY + (fA === 1 ? 0.20 : 0), state.tipW[fA].y + (fA === 1 ? 0.38 : 0.28));
          if (fA === 1 && pen > 0) _sepTargetW.z -= 0.14;
          else if (sandwiched[fB]) _sepTargetW.z -= 0.08;
          resolveIdleWorld(fB, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[fB] - 0.02);
        } else if (!actA) {
          _sepTargetW.copy(state.tipW[fA]);
          if (pen > 0) _sepTargetW.x -= sign * (pen + 0.030);
          _sepTargetW.y = Math.max(_sepTargetW.y + liftY, state.tipW[fB].y + 0.26);
          if (sandwiched[fA]) _sepTargetW.z -= 0.08;
          resolveIdleWorld(fA, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[fA] - 0.02);
        }
      }
    }

    // 6. Final strict monotonic X order guard across all adjacent non-thumb pairs (including sandwiched)
    for (let f = 2; f <= 4; f++) {
      const fA = f;
      const fB = f + 1;
      const actA = !!state.activeByFinger[fA];
      const actB = !!state.activeByFinger[fB];
      const tipGap = (state.tipW[fB].x - state.tipW[fA].x) * sign;
      if (tipGap >= 0.015) continue;
      const fix = 0.025 - tipGap;
      if (!actA && actB) {
        _sepTargetW.copy(state.tipW[fA]);
        _sepTargetW.x -= sign * fix;
        _sepTargetW.z += 0.06;
        resolveIdleWorld(fA, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[fA] - 0.02);
      } else if (actA && !actB) {
        _sepTargetW.copy(state.tipW[fB]);
        _sepTargetW.x += sign * fix;
        _sepTargetW.z += 0.06;
        resolveIdleWorld(fB, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[fB] - 0.02);
      } else if (!actA && !actB) {
        const midX = 0.5 * (state.tipW[fA].x + state.tipW[fB].x);
        _sepTargetW.copy(state.tipW[fA]);
        _sepTargetW.x = midX - sign * 0.025;
        resolveIdleWorld(fA, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[fA] - 0.02);
        _sepTargetW.copy(state.tipW[fB]);
        _sepTargetW.x = midX + sign * 0.025;
        resolveIdleWorld(fB, _sepTargetW, C.ACTIVE_MAX_SPLAY_RAD[fB] - 0.02);
      }
    }
  }
}

function updateStateBoundsAndSpheresAudit(state, C) {
  const rig = state.rig;
  setPalmTransform(state);
  if (C.hasPalmUndersideFloor) {
    let maxDef = 0;
    for (let pi = 0; pi < PALM_UNDERSIDE_PTS.length; pi++) {
      const pt = PALM_UNDERSIDE_PTS[pi];
      _palmPtWorld.set(pt.x * rig.sign * state.spreadX, pt.y, pt.z).applyQuaternion(_palmQuat).add(_palmCenter);
      const def = C.WHITE_KEY_TOP_Y + C.PALM_CLEARANCE_MARGIN - _palmPtWorld.y;
      if (def > maxDef) maxDef = def;
    }
    if (maxDef > 0) {
      state.targetPalmY += maxDef;
      _palmCenter.y = state.targetPalmY;
    }
  }
  let palmWorstY = Infinity;
  for (let pi = 0; pi < PALM_UNDERSIDE_PTS.length; pi++) {
    const pt = PALM_UNDERSIDE_PTS[pi];
    _palmPtWorld.set(pt.x * rig.sign * state.spreadX, pt.y, pt.z).applyQuaternion(_palmQuat).add(_palmCenter);
    if (_palmPtWorld.y < palmWorstY) palmWorstY = _palmPtWorld.y;
  }
  state.palmWorstY = palmWorstY;
  state.palmQuat.copy(_palmQuat);
  state.palmCenter.copy(_palmCenter);
  let minX = Infinity;
  let maxX = -Infinity;
  for (let si = 0; si < PALM_COLLISION_SPHERES.length; si++) {
    const sp = PALM_COLLISION_SPHERES[si];
    const dst = state.palmSpheres[si];
    dst.set(sp.x * rig.sign * state.spreadX, sp.y, sp.z).applyQuaternion(_palmQuat).add(_palmCenter);
    if (dst.x - sp.r < minX) minX = dst.x - sp.r;
    if (dst.x + sp.r > maxX) maxX = dst.x + sp.r;
  }
  for (let f = 1; f <= 5; f++) {
    const tx = state.tipW[f].x;
    const j0x = state.j0W[f].x;
    if (tx - 0.12 < minX) minX = tx - 0.12;
    if (tx + 0.12 > maxX) maxX = tx + 0.12;
    if (j0x - 0.12 < minX) minX = j0x - 0.12;
    if (j0x + 0.12 > maxX) maxX = j0x + 0.12;
  }
  state.minX = minX;
  state.maxX = maxX;
}

function reSolveStateForPalmAudit(state, otherState, keySpecs, physKey, C, getKeySurfaceHeightAt, zBias = 0) {
  const rig = state.rig;
  if (state.hasActive) {
    const minZReach = computeMinAllowedPalmZAudit(state, keySpecs, C, true);
    const minZ = computeMinAllowedPalmZAudit(state, keySpecs, C, false);
    const maxZ = computeMaxAllowedPalmZAudit(state, keySpecs, C);
    if (minZ <= maxZ) {
      state.targetPalmZ = THREE.MathUtils.clamp(state.targetPalmZ, minZ, maxZ);
    } else {
      state.targetPalmZ = Math.max(minZReach, Math.min(state.targetPalmZ, maxZ));
    }
    const maxSafeY = computeMaxSafePalmYAudit(state, keySpecs, C, zBias);
    if (state.targetPalmY > maxSafeY) {
      state.targetPalmY = maxSafeY;
    }
    const cone = computeSplayConeIntervalAudit(state, state.spreadX, state.targetYaw, state.targetPalmZ, keySpecs, C, state.targetPalmY, zBias);
    if (cone.loX <= cone.hiX) {
      state.targetPalmX = THREE.MathUtils.clamp(state.targetPalmX, cone.loX, cone.hiX);
    } else {
      state.targetPalmX = 0.5 * (cone.loX + cone.hiX);
    }
  }
  let scaleX = C.HAND_SCALE * state.spreadX;
  let invScaleX = 1 / scaleX;
  const whiteApronMinZBase = C.KEY_BACK_Z + C.BLACK_KEY_DEPTH + 0.145;

  const solveActiveFingersAudit = () => {
    updateStateBoundsAndSpheresAudit(state, C);
    setPalmTransform(state);
    for (let f = 1; f <= 5; f++) {
      const an = state.activeByFinger[f];
      if (!an) continue;
      const chain = rig.chains[f - 1];
      const spec = keySpecs[an.midi];
      let semitonePushX = 0;
      let semitoneWhiteApron = false;
      let semitoneBlackDeep = false;
      let whiteAdjZShift = 0;
      for (const adjF of [f - 1, f + 1]) {
        if (adjF < 1 || adjF > 5) continue;
        const adjNote = state.activeByFinger[adjF];
        if (!adjNote) continue;
        const adjSpec = keySpecs[adjNote.midi];
        const dxAdj = spec.x - adjSpec.x;
        if (adjNote.midi === an.midi) {
          const ordDir = f > adjF ? rig.sign : -rig.sign;
          semitonePushX += ordDir * 0.046;
          whiteAdjZShift += f > adjF ? -0.16 : 0.14;
        } else if (Math.abs(dxAdj) < 0.17 && spec.isBlack !== adjSpec.isBlack) {
          const dir = dxAdj >= 0 ? 1 : -1;
          if (!spec.isBlack) {
            semitonePushX += dir * (adjF === 1 ? 0.056 : 0.048);
            semitoneWhiteApron = true;
          } else {
            semitonePushX += dir * (f === 1 ? 0.046 : 0.032);
            semitoneBlackDeep = true;
          }
        } else if (!spec.isBlack && !adjSpec.isBlack && Math.abs(dxAdj) <= C.WHITE_KEY_PITCH + 0.025) {
          const dir = dxAdj >= 0 ? 1 : -1;
          semitonePushX += dir * 0.022;
          whiteAdjZShift += f === 3 ? -0.07 : f === 2 || f === 4 ? 0.07 : 0;
        }
      }
      let sharedOtherKey = false;
      if (otherState && otherState.hasActive) {
        for (let k = 0; k < otherState.activeNotes.length; k++) {
          if (otherState.activeNotes[k].midi === an.midi) {
            sharedOtherKey = true;
            semitonePushX += rig.sign * 0.052;
            break;
          }
        }
      }
      semitonePushX = THREE.MathUtils.clamp(semitonePushX, -C.WHITE_KEY_PITCH * 0.24, C.WHITE_KEY_PITCH * 0.24);
      const keyFrontLimit = spec.isBlack ? C.KEY_BACK_Z + C.BLACK_KEY_DEPTH - 0.075 : C.KEY_FRONT_Z - 0.05;
      const pc = ((an.midi % 12) + 12) % 12;
      const thumbCanGoDeep = pc === 0 || pc === 4 || pc === 5 || pc === 11;
      const thumbSafeBackLim =
        thumbCanGoDeep && zBias < 0
          ? C.KEY_BACK_Z + 0.26
          : sharedOtherKey && thumbCanGoDeep
            ? C.KEY_BACK_Z + C.BLACK_KEY_DEPTH + 0.03
            : C.KEY_BACK_Z + C.BLACK_KEY_DEPTH + SIDE_CLIP_RZ[1] + 0.015;
      const apronMinZ = semitoneWhiteApron ? whiteApronMinZBase + 0.14 : whiteApronMinZBase;
      const baseZ = spec.isBlack
        ? zBias < 0 || semitoneBlackDeep
          ? C.KEY_BACK_Z + C.BLACK_KEY_DEPTH * 0.26
          : zBias > 0 || chain.isThumb
            ? C.KEY_BACK_Z + C.BLACK_KEY_DEPTH - 0.08
            : C.KEY_BACK_Z + C.BLACK_KEY_DEPTH * 0.52
        : zBias < 0
          ? chain.isThumb
            ? thumbSafeBackLim
            : C.KEY_BACK_Z + 0.26
          : zBias > 0 || semitoneWhiteApron
            ? C.KEY_FRONT_Z - 0.07
            : THREE.MathUtils.clamp(C.KEY_FRONT_Z + C.WHITE_STRIKE_Z_OFFSET[f] + whiteAdjZShift, C.KEY_BACK_Z + 0.24, keyFrontLimit);
      let curKeyZ = THREE.MathUtils.clamp(
        baseZ,
        spec.isBlack ? C.KEY_BACK_Z + 0.125 : chain.isThumb ? thumbSafeBackLim : C.KEY_BACK_Z + 0.24,
        keyFrontLimit,
      );
      _sepTargetW.set(spec.x + semitonePushX, state.strikeY[f] + C.ACTIVE_TIP_Y_PAD[f], curKeyZ);
      _sepTargetLocal.copy(_sepTargetW).sub(_palmCenter).applyQuaternion(_invPalmQuat);
      _sepTargetLocal.x *= invScaleX;
      _sepTargetLocal.y *= C.INV_HAND_SCALE;
      _sepTargetLocal.z *= C.INV_HAND_SCALE;

      const j0Aligned = chain.restPosAligned[0];
      _vecA.subVectors(_sepTargetLocal, j0Aligned);
      const totalL = chain.totalLen;
      const lateralSq = _vecA.x * _vecA.x + _vecA.y * _vecA.y;
      const maxReach = totalL * 0.985;
      const maxDepth = Math.sqrt(Math.max(0, maxReach * maxReach - lateralSq));
      const minComfortR = totalL * (chain.isThumb ? 0.82 : semitoneWhiteApron ? 0.68 : 0.72);
      const minComfortDepth = Math.sqrt(Math.max(0, minComfortR * minComfortR - lateralSq));
      const idealR = totalL * (chain.isThumb ? 0.88 : spec.isBlack ? 0.88 : 0.76);
      const idealDepth = Math.sqrt(Math.max(0, idealR * idealR - lateralSq));
      const currentDepth = -_vecA.z;
      let desiredDepth = currentDepth;
      if (currentDepth > maxDepth) {
        desiredDepth = maxDepth;
      } else if (currentDepth < minComfortDepth) {
        desiredDepth = Math.min(maxDepth, spec.isBlack || chain.isThumb ? idealDepth : minComfortDepth);
      }
      let keyBackLimit = spec.isBlack
        ? C.KEY_BACK_Z + 0.125
        : chain.isThumb
          ? thumbSafeBackLim
          : zBias < 0
            ? C.KEY_BACK_Z + 0.24
            : apronMinZ;
      if (!spec.isBlack && keyBackLimit === apronMinZ) {
        const apronShift = apronMinZ - curKeyZ;
        const depthAtApron = currentDepth - apronShift * C.INV_HAND_SCALE;
        if (depthAtApron < minComfortDepth) {
          keyBackLimit = C.KEY_BACK_Z + 0.24;
        }
      }
      const rawShift = (currentDepth - desiredDepth) * C.HAND_SCALE;
      const shift = THREE.MathUtils.clamp(rawShift, keyBackLimit - curKeyZ, keyFrontLimit - curKeyZ);
      if (Math.abs(shift) > 1e-6) {
        _vecA.set(0, 0, shift * C.INV_HAND_SCALE).applyQuaternion(_invPalmQuat);
        _vecA.x /= state.spreadX;
        _sepTargetLocal.add(_vecA);
        curKeyZ += shift;
      }
      if (!spec.isBlack) {
        const rawSlot = getWhiteKeySlotOffsetX(an.midi, curKeyZ, C);
        const maxOff = hands.whiteKeyOffsetLimit(chain.isThumb, state.activeNotes);
        const extraOff = THREE.MathUtils.clamp(semitonePushX + rawSlot, -maxOff, maxOff) - semitonePushX;
        if (Math.abs(extraOff) > 1e-5) {
          _vecA.set(extraOff * C.INV_HAND_SCALE, 0, 0).applyQuaternion(_invPalmQuat);
          _vecA.x /= state.spreadX;
          _sepTargetLocal.add(_vecA);
        }
      }
      state.ikInfo[f] = solveFingerChainLocal(
        chain,
        _sepTargetLocal,
        true,
        false,
        state,
        C,
        state.j0W[f],
        state.j1W[f],
        state.j2W[f],
        state.tipW[f],
      );
      state.targetZ[f] = state.tipW[f].z;
      refineActiveWhiteKeyAlleyAudit(state, f, keySpecs, physKey, C, zBias >= 0);
    }
  };

  solveActiveFingersAudit();

  if (state.hasActive) {
    const floorY = C.WHITE_KEY_TOP_Y + (C.PALM_MIN_Y_OFFSET || 0.37);
    const minZReachLim = computeMinAllowedPalmZAudit(state, keySpecs, C, true);
    const maxZLim = computeMaxAllowedPalmZAudit(state, keySpecs, C);
    const evalActiveScore = () => {
      let maxFloat = 0;
      let maxErrX = 0;
      let worstDx = 0;
      let worstTipZ = 0;
      let anyClamped = false;
      let anyCramped = false;
      let zFix = 0;
      for (let f = 1; f <= 5; f++) {
        const an = state.activeByFinger[f];
        if (!an) continue;
        const chain = rig.chains[f - 1];
        const spec = keySpecs[an.midi];
        const tipBot = state.tipW[f].y - FINGER_TIP_SKIN_RADIUS[f];
        const flt = tipBot - state.strikeY[f] - 0.035;
        if (flt > maxFloat) maxFloat = flt;
        const dx = spec.x - state.tipW[f].x;
        const overX = Math.abs(dx) - C.WHITE_KEY_PITCH * 0.288;
        if (overX > maxErrX) {
          maxErrX = overX;
          worstDx = dx;
          worstTipZ = state.tipW[f].z;
        }
        const totalScene = chain.totalLen * C.HAND_SCALE;
        const tipDist = state.tipW[f].distanceTo(state.j0W[f]);
        if (
          Math.abs(state.tipW[f].y - (state.strikeY[f] + C.ACTIVE_TIP_Y_PAD[f])) > 0.012 ||
          tipDist >= totalScene * 0.965
        ) {
          anyClamped = true;
        }
        if (overX > 0 && (tipDist < totalScene * 0.74 || state.j0W[f].z - state.tipW[f].z < 0.28)) {
          anyCramped = true;
        }
        if (spec.isBlack) {
          if (state.tipW[f].z < C.KEY_BACK_Z + 0.085) zFix = Math.max(zFix, C.KEY_BACK_Z + 0.13 - state.tipW[f].z);
          else if (state.tipW[f].z > C.KEY_BACK_Z + C.BLACK_KEY_DEPTH - 0.005) zFix = Math.min(zFix, C.KEY_BACK_Z + C.BLACK_KEY_DEPTH - 0.075 - state.tipW[f].z);
        } else {
          if (state.tipW[f].z < C.KEY_BACK_Z + 0.145) zFix = Math.max(zFix, C.KEY_BACK_Z + 0.19 - state.tipW[f].z);
          else if (state.tipW[f].z > C.KEY_FRONT_Z - 0.03) zFix = Math.min(zFix, C.KEY_FRONT_Z - 0.08 - state.tipW[f].z);
        }
      }
      const score = maxFloat * 8 + maxErrX * 4 + Math.abs(zFix) * 4;
      return { maxFloat, maxErrX, worstDx, worstTipZ, anyClamped, anyCramped, zFix, score };
    };
    let m = evalActiveScore();
    let bestScore = m.score;
    let bestPx = state.targetPalmX, bestPy = state.targetPalmY, bestPz = state.targetPalmZ;
    let bestYaw = state.targetYaw, bestSpread = state.spreadX;
    for (let fixIter = 0; fixIter < 5; fixIter++) {
      if (m.maxFloat <= 0 && m.maxErrX <= 0 && Math.abs(m.zFix) < 1e-4) break;
      const dropY = Math.max(
        m.maxFloat > 0 ? m.maxFloat + 0.035 : 0,
        m.maxErrX > 0 && (m.anyClamped || fixIter >= 1) ? Math.min(0.065, m.maxErrX * 0.9 + 0.035) : 0,
      );
      if (dropY > 0) state.targetPalmY = Math.max(floorY, state.targetPalmY - dropY);
      if (m.anyCramped) {
        state.targetPalmZ = Math.min(maxZLim, state.targetPalmZ + 0.08);
        state.targetYaw *= 0.6;
      } else if (m.maxErrX > 0 && m.anyClamped && m.worstTipZ < -0.25) {
        state.targetPalmZ = Math.max(minZReachLim, state.targetPalmZ - 0.07);
      }
      if (m.maxErrX > 0) {
        if (state.spreadX < C.MAX_TRANSFER_SPREAD) {
          state.spreadX = C.MAX_TRANSFER_SPREAD;
          scaleX = C.HAND_SCALE * state.spreadX;
          invScaleX = 1 / scaleX;
        }
        state.targetPalmX += m.worstDx * 0.78;
        if (!m.anyCramped && Math.abs(state.targetYaw) > 0.04) state.targetYaw *= 0.55;
      }
      if (Math.abs(m.zFix) >= 1e-4) {
        state.targetPalmZ += m.zFix;
      }
      let coneFix = computeSplayConeIntervalAudit(state, state.spreadX, state.targetYaw, state.targetPalmZ, keySpecs, C, state.targetPalmY, zBias);
      if (coneFix.loX > coneFix.hiX && m.maxErrX > 0) {
        let bestGap = coneFix.loX - coneFix.hiX;
        let candBestYaw = state.targetYaw;
        for (let k = -6; k <= 6; k++) {
          const cy = k * 0.04;
          const c = computeSplayConeIntervalAudit(state, state.spreadX, cy, state.targetPalmZ, keySpecs, C, state.targetPalmY, zBias);
          const g = Math.max(0, c.loX - c.hiX);
          if (g < bestGap - 1e-4) {
            bestGap = g;
            candBestYaw = cy;
            coneFix = c;
          }
        }
        state.targetYaw = candBestYaw;
      }
      if (coneFix.loX <= coneFix.hiX) {
        state.targetPalmX = THREE.MathUtils.clamp(state.targetPalmX, coneFix.loX, coneFix.hiX);
      } else {
        state.targetPalmX = 0.5 * (coneFix.loX + coneFix.hiX);
      }
      solveActiveFingersAudit();
      m = evalActiveScore();
      if (m.score < bestScore - 1e-5) {
        bestScore = m.score;
        bestPx = state.targetPalmX; bestPy = state.targetPalmY; bestPz = state.targetPalmZ;
        bestYaw = state.targetYaw; bestSpread = state.spreadX;
      }
    }
    if (m.score > bestScore + 1e-5) {
      state.targetPalmX = bestPx; state.targetPalmY = bestPy; state.targetPalmZ = bestPz;
      state.targetYaw = bestYaw; state.spreadX = bestSpread;
      scaleX = C.HAND_SCALE * state.spreadX;
      invScaleX = 1 / scaleX;
      solveActiveFingersAudit();
    }
  }
  for (let f = 1; f <= 5; f++) {
    if (state.activeByFinger[f]) continue;
    const chain = rig.chains[f - 1];
    state.ikInfo[f] = solveIdleFingerWorld(
      rig,
      chain,
      state,
      state.upcomingByFinger[f],
      state.nextPose,
      state.secondsToAttack,
      keySpecs,
      C,
      getKeySurfaceHeightAt,
      state.j0W[f],
      state.j1W[f],
      state.j2W[f],
      state.tipW[f],
    );
  }
  runInterFingerSeparationAudit(state, otherState, keySpecs, C, getKeySurfaceHeightAt);
  updateStateBoundsAndSpheresAudit(state, C);
}

function enforceTwoHand3DClearanceAudit(leftState, rightState, keySpecs, physKey, C, getKeySurfaceHeightAt) {
  if (!C.hasTwoHand3DClearance) return;
  if (!leftState.hasPose || !rightState.hasPose) return;
  const isTrueCrossing =
    leftState.hasActive && rightState.hasActive && leftState.activeMeanX > rightState.activeMeanX + C.CROSSING_TRIGGER_GAP_X;
  if (!isTrueCrossing && rightState.targetPalmX - leftState.targetPalmX > 3.1) return;

  const findWorst = () => {
    let worstPen = 0;
    let kind = 'ff';
    let fL = -1;
    let fR = -1;
    for (let i = 1; i <= 5; i++) {
      const lPts = [leftState.j0W[i], leftState.j1W[i], leftState.j2W[i], leftState.tipW[i]];
      const rL = PHALANX_CAPSULE_R[i];
      for (let j = 1; j <= 5; j++) {
        if (Math.abs(leftState.tipW[i].x - rightState.tipW[j].x) > 1.35 && Math.abs(leftState.j0W[i].x - rightState.j0W[j].x) > 1.35) continue;
        const rPts = [rightState.j0W[j], rightState.j1W[j], rightState.j2W[j], rightState.tipW[j]];
        const rR = PHALANX_CAPSULE_R[j];
        for (let sL = 0; sL < 3; sL++) {
          for (let sR = 0; sR < 3; sR++) {
            const pen = rL[sL] + rR[sR] - segSegDist3D(lPts[sL], lPts[sL + 1], rPts[sR], rPts[sR + 1]);
            if (pen > worstPen) { worstPen = pen; kind = 'ff'; fL = i; fR = j; }
          }
        }
      }
    }
    for (let p = 0; p < PALM_COLLISION_SPHERES.length; p++) {
      const spL = leftState.palmSpheres[p], radL = PALM_COLLISION_SPHERES[p].r;
      const spR = rightState.palmSpheres[p], radR = PALM_COLLISION_SPHERES[p].r;
      for (let f = 1; f <= 5; f++) {
        const rPts = [rightState.j0W[f], rightState.j1W[f], rightState.j2W[f], rightState.tipW[f]];
        const rR = PHALANX_CAPSULE_R[f];
        for (let s = 0; s < 3; s++) {
          const pen = radL + rR[s] - pointSegDist3D(spL, rPts[s], rPts[s + 1]);
          if (pen > worstPen) { worstPen = pen; kind = 'pf'; fL = -1; fR = f; }
        }
        const lPts = [leftState.j0W[f], leftState.j1W[f], leftState.j2W[f], leftState.tipW[f]];
        const rL = PHALANX_CAPSULE_R[f];
        for (let s = 0; s < 3; s++) {
          const pen = radR + rL[s] - pointSegDist3D(spR, lPts[s], lPts[s + 1]);
          if (pen > worstPen) { worstPen = pen; kind = 'fp'; fL = f; fR = -1; }
        }
      }
      for (let q = 0; q < PALM_COLLISION_SPHERES.length; q++) {
        const pen = radL + PALM_COLLISION_SPHERES[q].r - spL.distanceTo(rightState.palmSpheres[q]);
        if (pen > worstPen) { worstPen = pen; kind = 'pp'; fL = -1; fR = -1; }
      }
    }
    return { worstPen, kind, fL, fR };
  };

  const tuckIdle = (state, otherState, f, pen) => {
    const rig = state.rig;
    const chain = rig.chains[f - 1];
    const scaleX = C.HAND_SCALE * state.spreadX;
    const invScaleX = 1 / scaleX;
    const minAdjTipGap = C.WHITE_KEY_PITCH * 0.62;
    const prevInfo = state.ikInfo[f];
    setPalmTransform(state);
    _sepTargetW.copy(state.tipW[f]);
    const awayDir =
      state.hasActive && otherState.hasActive
        ? state.activeMeanX >= otherState.activeMeanX
          ? 1
          : -1
        : state.targetPalmX >= otherState.targetPalmX
          ? 1
          : -1;
    const sameAsSign = awayDir === rig.sign;
    const guardF = sameAsSign ? (f < 5 ? f + 1 : 0) : f > 1 ? f - 1 : 0;
    const maxOutX = guardF > 0 ? state.tipW[guardF].x - awayDir * (minAdjTipGap + 0.02) : awayDir * 1e6;
    const wantX = _sepTargetW.x + awayDir * (pen + 0.08);
    const clampedX = awayDir === 1 ? Math.min(wantX, maxOutX) : Math.max(wantX, maxOutX);
    const blocked = Math.abs(wantX - clampedX) > 1e-3;
    _sepTargetW.x = clampedX;
    _sepTargetW.y += pen + (blocked ? 0.28 : 0.18);
    _sepTargetW.z += blocked ? 0.18 : 0.12;
    _sepTargetLocal.copy(_sepTargetW).sub(_palmCenter).applyQuaternion(_invPalmQuat);
    _sepTargetLocal.x *= invScaleX;
    _sepTargetLocal.y *= C.INV_HAND_SCALE;
    _sepTargetLocal.z *= C.INV_HAND_SCALE;
    const newInfo = solveIdleTargetToWorld(
      rig,
      chain,
      state,
      _sepTargetLocal,
      prevInfo?.hoverMargin ?? C.IDLE_HOVER_MARGIN,
      !!state.upcomingByFinger[f],
      C,
      getKeySurfaceHeightAt,
      state.j0W[f],
      state.j1W[f],
      state.j2W[f],
      state.tipW[f],
      C.ACTIVE_MAX_SPLAY_RAD[f] - 0.02,
    );
    newInfo.isPreparing = prevInfo?.isPreparing ?? false;
    newInfo.hoverMargin = prevInfo?.hoverMargin ?? C.IDLE_HOVER_MARGIN;
    state.ikInfo[f] = newInfo;
    runInterFingerSeparationAudit(state, otherState, keySpecs, C, getKeySurfaceHeightAt);
    updateStateBoundsAndSpheresAudit(state, C);
  };

  const computeHeadroom = (state) => {
    if (state.activeNotes.length === 0) return 10;
    const yRoom = Math.max(0, computeMaxSafePalmYAudit(state, keySpecs, C) - state.targetPalmY);
    const zRoom = Math.max(0, state.targetPalmZ - computeMinAllowedPalmZAudit(state, keySpecs, C));
    return yRoom + 0.45 * zRoom - 0.12 * state.activeNotes.length;
  };
  let primaryUpper =
    rightState.hasCrossover && !leftState.hasCrossover
      ? rightState
      : leftState.hasCrossover && !rightState.hasCrossover
        ? leftState
        : leftState.activeNotes.length === 0
          ? leftState
          : rightState.activeNotes.length === 0
            ? rightState
            : computeHeadroom(leftState) > computeHeadroom(rightState) + 0.04
              ? leftState
              : computeHeadroom(rightState) > computeHeadroom(leftState) + 0.04
                ? rightState
                : leftState.targetPalmZ < rightState.targetPalmZ - 0.03
                  ? leftState
                  : rightState;

  let activeKeysClose = isTrueCrossing;
  if (!activeKeysClose && leftState.hasActive && rightState.hasActive) {
    for (let i = 0; i < leftState.activeNotes.length && !activeKeysClose; i++) {
      const lx = keySpecs[leftState.activeNotes[i].midi].x;
      for (let j = 0; j < rightState.activeNotes.length; j++) {
        const rx = keySpecs[rightState.activeNotes[j].midi].x;
        if (Math.abs(rx - lx) < C.WHITE_KEY_PITCH * 1.65) {
          activeKeysClose = true;
          break;
        }
      }
    }
  }

  let lastBiasL = 0;
  let lastBiasR = 0;
  const runPass4Role = (upper, lower, maxIters) => {
    for (let iter = 0; iter < maxIters; iter++) {
      const hit = findWorst();
      if (hit.worstPen <= 0.006) return hit.worstPen;
      if ((iter < 3 || hit.worstPen < 0.05) && (hit.kind === 'ff' || hit.kind === 'fp' || hit.kind === 'pf')) {
        const lIdle = hit.fL > 0 && !leftState.activeByFinger[hit.fL];
        const rIdle = hit.fR > 0 && !rightState.activeByFinger[hit.fR];
        if (lIdle || rIdle) {
          if (lIdle) tuckIdle(leftState, rightState, hit.fL, hit.worstPen);
          if (rIdle) tuckIdle(rightState, leftState, hit.fR, hit.worstPen);
          const afterTuck = findWorst();
          if (afterTuck.worstPen < hit.worstPen - 0.012) continue;
        }
      }

      const useZBias = activeKeysClose || iter >= 2 || hit.kind === 'pp';
      const biasL = !useZBias ? 0 : upper === leftState ? -1 : 1;
      const biasR = !useZBias ? 0 : upper === rightState ? -1 : 1;
      lastBiasL = biasL;
      lastBiasR = biasR;

      const zShiftStep = Math.min(0.22, hit.worstPen * 0.95 + 0.07);
      const upperMinZ = computeMinAllowedPalmZAudit(upper, keySpecs, C);
      const candUpperZ = Math.max(upperMinZ, upper.targetPalmZ - zShiftStep);
      if (upper.hasActive) {
        const curCone = computeSplayConeIntervalAudit(upper, upper.spreadX, upper.targetYaw, upper.targetPalmZ, keySpecs, C, upper.targetPalmY);
        const nextCone = computeSplayConeIntervalAudit(upper, upper.spreadX, upper.targetYaw, candUpperZ, keySpecs, C, upper.targetPalmY);
        if (nextCone.loX <= nextCone.hiX || nextCone.loX - nextCone.hiX <= curCone.loX - curCone.hiX + 0.01) {
          upper.targetPalmZ = candUpperZ;
        }
      } else {
        upper.targetPalmZ = Math.max(C.KEY_BACK_Z + 0.90, upper.targetPalmZ - zShiftStep);
      }
      const lowerMaxZ = computeMaxAllowedPalmZAudit(lower, keySpecs, C);
      lower.targetPalmZ = Math.min(lowerMaxZ, lower.targetPalmZ + zShiftStep * 0.95);

      const sepDir =
        isTrueCrossing || (leftState.hasActive && rightState.hasActive && leftState.activeMeanX > rightState.activeMeanX + 0.02)
          ? -1
          : !leftState.hasActive && !rightState.hasActive && leftState.targetPalmX > rightState.targetPalmX + 0.02
            ? -1
            : 1;
      const pushStep = Math.min(0.24, hit.worstPen * 0.85 + 0.06);
      if (leftState.hasActive) {
        const candYawL = THREE.MathUtils.clamp(leftState.targetYaw - sepDir * 0.05, -0.24, 0.24);
        const coneYawL = computeSplayConeIntervalAudit(leftState, leftState.spreadX, candYawL, leftState.targetPalmZ, keySpecs, C, leftState.targetPalmY, biasL);
        if (coneYawL.loX <= coneYawL.hiX) leftState.targetYaw = candYawL;
        const coneL = computeSplayConeIntervalAudit(leftState, leftState.spreadX, leftState.targetYaw, leftState.targetPalmZ, keySpecs, C, leftState.targetPalmY, biasL);
        if (coneL.loX <= coneL.hiX) leftState.targetPalmX = THREE.MathUtils.clamp(leftState.targetPalmX - sepDir * pushStep, coneL.loX, coneL.hiX);
      } else {
        leftState.targetPalmX -= sepDir * pushStep * 2.5;
        leftState.targetPalmY = Math.min(C.WHITE_KEY_TOP_Y + 1.25, leftState.targetPalmY + 0.16);
      }
      if (rightState.hasActive) {
        const candYawR = THREE.MathUtils.clamp(rightState.targetYaw + sepDir * 0.05, -0.24, 0.24);
        const coneYawR = computeSplayConeIntervalAudit(rightState, rightState.spreadX, candYawR, rightState.targetPalmZ, keySpecs, C, rightState.targetPalmY, biasR);
        if (coneYawR.loX <= coneYawR.hiX) rightState.targetYaw = candYawR;
        const coneR = computeSplayConeIntervalAudit(rightState, rightState.spreadX, rightState.targetYaw, rightState.targetPalmZ, keySpecs, C, rightState.targetPalmY, biasR);
        if (coneR.loX <= coneR.hiX) rightState.targetPalmX = THREE.MathUtils.clamp(rightState.targetPalmX + sepDir * pushStep, coneR.loX, coneR.hiX);
      } else {
        rightState.targetPalmX += sepDir * pushStep * 2.5;
        rightState.targetPalmY = Math.min(C.WHITE_KEY_TOP_Y + 1.25, rightState.targetPalmY + 0.16);
      }

      const liftStep = Math.min(0.24, hit.worstPen * 1.05 + 0.07);
      const maxUpperY = computeMaxSafePalmYAudit(upper, keySpecs, C, -1);
      upper.targetPalmY = Math.min(maxUpperY, upper.targetPalmY + liftStep);
      if (lower.hasActive) {
        lower.targetPalmY = Math.max(C.WHITE_KEY_TOP_Y + (C.PALM_MIN_Y_OFFSET || 0.37), lower.targetPalmY - 0.07);
      }

      reSolveStateForPalmAudit(leftState, rightState, keySpecs, physKey, C, getKeySurfaceHeightAt, biasL);
      reSolveStateForPalmAudit(rightState, leftState, keySpecs, physKey, C, getKeySurfaceHeightAt, biasR);
    }
    return findWorst().worstPen;
  };

  const initialHit = findWorst();
  if (initialHit.worstPen <= 0.006) return;

  const initLx = leftState.targetPalmX, initLy = leftState.targetPalmY, initLz = leftState.targetPalmZ, initLyaw = leftState.targetYaw;
  const initRx = rightState.targetPalmX, initRy = rightState.targetPalmY, initRz = rightState.targetPalmZ, initRyaw = rightState.targetYaw;

  const primaryLower = primaryUpper === leftState ? rightState : leftState;
  const pen1 = runPass4Role(primaryUpper, primaryLower, 10);
  if (pen1 > 0.006 && leftState.hasActive && rightState.hasActive) {
    const res1Lx = leftState.targetPalmX, res1Ly = leftState.targetPalmY, res1Lz = leftState.targetPalmZ, res1Lyaw = leftState.targetYaw;
    const res1Rx = rightState.targetPalmX, res1Ry = rightState.targetPalmY, res1Rz = rightState.targetPalmZ, res1Ryaw = rightState.targetYaw;
    const res1BiasL = lastBiasL;
    const res1BiasR = lastBiasR;

    leftState.targetPalmX = initLx; leftState.targetPalmY = initLy; leftState.targetPalmZ = initLz; leftState.targetYaw = initLyaw;
    rightState.targetPalmX = initRx; rightState.targetPalmY = initRy; rightState.targetPalmZ = initRz; rightState.targetYaw = initRyaw;
    reSolveStateForPalmAudit(leftState, rightState, keySpecs, physKey, C, getKeySurfaceHeightAt, 0);
    reSolveStateForPalmAudit(rightState, leftState, keySpecs, physKey, C, getKeySurfaceHeightAt, 0);

    const pen2 = runPass4Role(primaryLower, primaryUpper, 10);
    if (pen1 < pen2) {
      leftState.targetPalmX = res1Lx; leftState.targetPalmY = res1Ly; leftState.targetPalmZ = res1Lz; leftState.targetYaw = res1Lyaw;
      rightState.targetPalmX = res1Rx; rightState.targetPalmY = res1Ry; rightState.targetPalmZ = res1Rz; rightState.targetYaw = res1Ryaw;
      reSolveStateForPalmAudit(leftState, rightState, keySpecs, physKey, C, getKeySurfaceHeightAt, res1BiasL);
      reSolveStateForPalmAudit(rightState, leftState, keySpecs, physKey, C, getKeySurfaceHeightAt, res1BiasR);
    }
  }

  for (let t = 0; t < 6; t++) {
    const hit = findWorst();
    if (hit.worstPen <= 0.006 || hit.kind === 'pp') break;
    const lIdle = hit.fL > 0 && !leftState.activeByFinger[hit.fL];
    const rIdle = hit.fR > 0 && !rightState.activeByFinger[hit.fR];
    if (!lIdle && !rIdle) break;
    if (lIdle) tuckIdle(leftState, rightState, hit.fL, hit.worstPen);
    if (rIdle) tuckIdle(rightState, leftState, hit.fR, hit.worstPen);
  }
}

function finalizeAndSolveRuntimeHand(state, otherState, keySpecs, physKey, C, getKeySurfaceHeightAt) {
  const rig = state.rig;
  // Active-note palm X clamp & black-key Z reservation (exact mirror of solveAndRenderHandRig)
  if (state.activeNotes.length > 0) {
    const unit = state.spreadX * C.WHITE_KEY_PITCH;
    if (C.hasUniversalBlackZ) {
      let loSigned = -Infinity;
      let hiSigned = Infinity;
      let minActiveX = Infinity;
      let maxActiveX = -Infinity;
      let anyBlack = false;
      let thumbBlack = false;
      let pinkyBlack = false;
      let thumbWhite = false;
      let hasInnerSemitonePair = false;
      for (let i = 0; i < state.activeNotes.length; i++) {
        const n = state.activeNotes[i];
        const spec = keySpecs[n.midi];
        const f = n.finger;
        const minReach = spec.isBlack && f === 1 ? Math.max(-3.0, C.REACH_MIN[1]) : C.REACH_MIN[f];
        const kx = rig.sign * spec.x;
        const loN = kx - C.REACH_MAX[f] * unit;
        const hiN = kx - minReach * unit;
        if (loN > loSigned) loSigned = loN;
        if (hiN < hiSigned) hiSigned = hiN;
        if (spec.x < minActiveX) minActiveX = spec.x;
        if (spec.x > maxActiveX) maxActiveX = spec.x;
        if (spec.isBlack) {
          anyBlack = true;
          if (f === 1) thumbBlack = true;
          if (f === 5) pinkyBlack = true;
        } else if (f === 1) {
          thumbWhite = true;
        }
      }
      if (C.hasWhiteAlleyRefine && anyBlack && !thumbBlack && !pinkyBlack && state.activeNotes.length >= 2) {
        for (let a = 0; a < state.activeNotes.length && !hasInnerSemitonePair; a++) {
          const sA = keySpecs[state.activeNotes[a].midi];
          for (let b = a + 1; b < state.activeNotes.length; b++) {
            const sB = keySpecs[state.activeNotes[b].midi];
            if (Math.abs(sB.x - sA.x) < 0.17 && sA.isBlack !== sB.isBlack && Math.abs(state.activeNotes[b].finger - state.activeNotes[a].finger) === 1) {
              hasInnerSemitonePair = true;
              break;
            }
          }
        }
      }
      const curSigned = rig.sign * state.targetPalmX;
      state.targetPalmX =
        loSigned <= hiSigned
          ? rig.sign * THREE.MathUtils.clamp(curSigned, loSigned, hiSigned)
          : rig.sign * 0.5 * (loSigned + hiSigned);
      if (thumbBlack) {
        state.targetPalmZ = Math.min(state.targetPalmZ, C.KEY_FRONT_Z + C.PALM_BASE_Z_OFFSET + C.BLACK_SHIFT_THUMB_Z);
      } else if (anyBlack) {
        const isWide = maxActiveX - minActiveX >= C.WHITE_KEY_PITCH * C.WIDE_BLACK_SPAN_KEYS;
        state.targetPalmZ = Math.min(
          state.targetPalmZ,
          C.KEY_FRONT_Z + C.PALM_BASE_Z_OFFSET + (isWide ? C.BLACK_SHIFT_WIDE_Z : hasInnerSemitonePair ? -0.04 : C.BLACK_SHIFT_Z),
        );
      } else if (thumbWhite) {
        state.targetPalmZ = Math.min(state.targetPalmZ, C.KEY_FRONT_Z + C.PALM_BASE_Z_OFFSET + C.THUMB_WHITE_SHIFT_Z);
      }
    } else {
      for (let i = 0; i < state.activeNotes.length; i++) {
        const n = state.activeNotes[i];
        const spec = keySpecs[n.midi];
        const f = n.finger;
        const minReach = spec.isBlack && f === 1 ? Math.max(-3.0, C.REACH_MIN[1]) : C.REACH_MIN[f];
        state.targetPalmX =
          rig.sign *
          THREE.MathUtils.clamp(
            rig.sign * state.targetPalmX,
            rig.sign * spec.x - C.REACH_MAX[f] * unit,
            rig.sign * spec.x - minReach * unit,
          );
        if (spec.isBlack && f === 1) {
          state.targetPalmZ = Math.min(state.targetPalmZ, C.KEY_FRONT_Z + C.PALM_BASE_Z_OFFSET + C.BLACK_SHIFT_THUMB_Z);
        }
      }
    }
  }

  refineActivePalmForSplayConesAudit(state, keySpecs, C);
  setPalmTransform(state);
  if (C.hasPalmUndersideFloor) {
    let maxDef = 0;
    for (let pi = 0; pi < PALM_UNDERSIDE_PTS.length; pi++) {
      const pt = PALM_UNDERSIDE_PTS[pi];
      _palmPtWorld
        .set(pt.x * rig.sign * state.spreadX, pt.y, pt.z)
        .applyQuaternion(_palmQuat)
        .add(_palmCenter);
      const def = C.WHITE_KEY_TOP_Y + C.PALM_CLEARANCE_MARGIN - _palmPtWorld.y;
      if (def > maxDef) maxDef = def;
    }
    if (maxDef > 0) {
      state.targetPalmY += maxDef;
      _palmCenter.y = state.targetPalmY;
    }
  }

  let palmWorstY = Infinity;
  for (let pi = 0; pi < PALM_UNDERSIDE_PTS.length; pi++) {
    const pt = PALM_UNDERSIDE_PTS[pi];
    _palmPtWorld
      .set(pt.x * rig.sign * state.spreadX, pt.y, pt.z)
      .applyQuaternion(_palmQuat)
      .add(_palmCenter);
    if (_palmPtWorld.y < palmWorstY) palmWorstY = _palmPtWorld.y;
  }
  state.palmWorstY = palmWorstY;
  state.palmQuat.copy(_palmQuat);
  state.palmCenter.copy(_palmCenter);

  // Palm collision spheres in world space
  let minX = Infinity;
  let maxX = -Infinity;
  for (let si = 0; si < PALM_COLLISION_SPHERES.length; si++) {
    const sp = PALM_COLLISION_SPHERES[si];
    const dst = state.palmSpheres[si];
    dst
      .set(sp.x * rig.sign * state.spreadX, sp.y, sp.z)
      .applyQuaternion(_palmQuat)
      .add(_palmCenter);
    if (dst.x - sp.r < minX) minX = dst.x - sp.r;
    if (dst.x + sp.r > maxX) maxX = dst.x + sp.r;
  }

  const whiteApronMinZ = C.KEY_BACK_Z + C.BLACK_KEY_DEPTH + 0.095;
  // Pass A: active fingers first
  for (let f = 1; f <= 5; f++) {
    const chain = rig.chains[f - 1];
    const an = state.activeByFinger[f];
    if (!an) continue;
    const spec = keySpecs[an.midi];
    let semitonePushX = 0;
    let semitoneWhiteApron = false;
    let semitoneBlackDeep = false;
    let whiteAdjZShift = 0;
    if (C.hasWhiteAlleyRefine) {
      for (const adjF of [f - 1, f + 1]) {
        if (adjF < 1 || adjF > 5) continue;
        const adjNote = state.activeByFinger[adjF];
        if (!adjNote) continue;
        const adjSpec = keySpecs[adjNote.midi];
        const dxAdj = spec.x - adjSpec.x;
        if (adjNote.midi === an.midi) {
          const ordDir = f > adjF ? rig.sign : -rig.sign;
          semitonePushX += ordDir * 0.046;
          whiteAdjZShift += f > adjF ? -0.16 : 0.14;
        } else if (Math.abs(dxAdj) < 0.17 && spec.isBlack !== adjSpec.isBlack) {
          const dir = dxAdj >= 0 ? 1 : -1;
          if (!spec.isBlack) {
            semitonePushX += dir * (adjF === 1 ? 0.056 : 0.048);
            semitoneWhiteApron = true;
          } else {
            semitonePushX += dir * (f === 1 ? 0.046 : 0.032);
            semitoneBlackDeep = true;
          }
        } else if (!spec.isBlack && !adjSpec.isBlack && Math.abs(dxAdj) <= C.WHITE_KEY_PITCH + 0.025) {
          const dir = dxAdj >= 0 ? 1 : -1;
          semitonePushX += dir * 0.022;
          whiteAdjZShift += f === 3 ? -0.07 : f === 2 || f === 4 ? 0.07 : 0;
        }
      }
    }
    semitonePushX = THREE.MathUtils.clamp(semitonePushX, -C.WHITE_KEY_PITCH * 0.24, C.WHITE_KEY_PITCH * 0.24);
    const dip =
      Math.sin(spec.isBlack ? 0.076 : 0.082) *
      (spec.isBlack
        ? C.BLACK_KEY_CENTER_Z + 0.24 - C.KEY_BACK_Z
        : C.KEY_FRONT_Z - 0.34 - C.KEY_BACK_Z) *
      (0.68 + normalizeVelocity(an.velocity) * 0.38);
    const strikeY = (spec.isBlack ? C.WHITE_KEY_TOP_Y + C.BLACK_KEY_HEIGHT : C.WHITE_KEY_TOP_Y) - dip;
    const strikeZ = spec.isBlack
      ? chain.isThumb
        ? C.KEY_BACK_Z + C.BLACK_KEY_DEPTH - 0.07
        : semitoneBlackDeep
          ? C.KEY_BACK_Z + C.BLACK_KEY_DEPTH * 0.26
          : C.BLACK_KEY_CENTER_Z + 0.20
      : semitoneWhiteApron
        ? Math.max(C.KEY_FRONT_Z + C.WHITE_STRIKE_Z_OFFSET[f], C.KEY_FRONT_Z - 0.08)
        : THREE.MathUtils.clamp(C.KEY_FRONT_Z + C.WHITE_STRIKE_Z_OFFSET[f] + whiteAdjZShift, C.KEY_BACK_Z + 0.24, C.KEY_FRONT_Z - 0.05);
    _targetWorldTmp.set(spec.x + semitonePushX, strikeY + C.ACTIVE_TIP_Y_PAD[f], strikeZ);
    _targetWorldTmp._isBlack = spec.isBlack;
    _targetWorldTmp._midi = an.midi;
    _targetWorldTmp._semitoneWhiteApron = semitoneWhiteApron;
    _targetWorldTmp._semitonePushX = semitonePushX;
    state.strikeY[f] = strikeY;
    const solved = solveActiveTipWorld(
      chain,
      _targetWorldTmp,
      state,
      C,
      state.j0W[f],
      state.j1W[f],
      state.j2W[f],
      state.tipW[f],
    );
    state.targetZ[f] = solved.finalZ ?? strikeZ;
    state.ikInfo[f] = solved;
    refineActiveWhiteKeyAlleyAudit(state, f, keySpecs, physKey, C);
  }

  // Pass B: idle fingers
  for (let f = 1; f <= 5; f++) {
    if (state.activeByFinger[f]) continue;
    const chain = rig.chains[f - 1];
    state.strikeY[f] = 0;
    state.targetZ[f] = 0;
    state.ikInfo[f] = solveIdleFingerWorld(
      rig,
      chain,
      state,
      state.upcomingByFinger[f],
      state.nextPose,
      state.secondsToAttack,
      keySpecs,
      C,
      getKeySurfaceHeightAt,
      state.j0W[f],
      state.j1W[f],
      state.j2W[f],
      state.tipW[f],
    );
  }

  // Pass C: inter-finger lateral/3D separation & opposite-hand idle avoidance (exact mirror of enforceInterFingerSeparation)
  runInterFingerSeparationAudit(state, otherState, keySpecs, C, getKeySurfaceHeightAt);

  if (C.hasSplayConeRefine && state.hasActive) {
    let needPass3Fix = false;
    for (let f = 1; f <= 5; f++) {
      const an = state.activeByFinger[f];
      if (!an) continue;
      const spec = keySpecs[an.midi];
      const tipBot = state.tipW[f].y - FINGER_TIP_SKIN_RADIUS[f];
      if (
        tipBot - state.strikeY[f] > 0.035 ||
        Math.abs(state.tipW[f].x - spec.x) > C.WHITE_KEY_PITCH * 0.275 ||
        (spec.isBlack
          ? state.tipW[f].z < C.KEY_BACK_Z + 0.085 || state.tipW[f].z > C.KEY_BACK_Z + C.BLACK_KEY_DEPTH - 0.005
          : state.tipW[f].z < C.KEY_BACK_Z + 0.145 || state.tipW[f].z > C.KEY_FRONT_Z - 0.03)
      ) {
        needPass3Fix = true;
        break;
      }
    }
    if (needPass3Fix) {
      reSolveStateForPalmAudit(state, otherState, keySpecs, physKey, C, getKeySurfaceHeightAt, 0);
    }
  }

  for (let f = 1; f <= 5; f++) {
    const tx = state.tipW[f].x;
    const j0x = state.j0W[f].x;
    if (tx - 0.12 < minX) minX = tx - 0.12;
    if (tx + 0.12 > maxX) maxX = tx + 0.12;
    if (j0x - 0.12 < minX) minX = j0x - 0.12;
    if (j0x + 0.12 > maxX) maxX = j0x + 0.12;
  }
  state.minX = minX;
  state.maxX = maxX;
}

const _midA = new THREE.Vector3();
const _midB = new THREE.Vector3();

function checkIntraHandCapsuleCollision(state) {
  let worstPen = 0;
  let worstPair = null;
  for (let fA = 1; fA <= 4; fA++) {
    const a0 = state.j0W[fA], a1 = state.j1W[fA], a2 = state.j2W[fA], a3 = state.tipW[fA];
    const rA = PHALANX_CAPSULE_R[fA];
    for (let fB = fA + 1; fB <= 5; fB++) {
      const b0 = state.j0W[fB], b1 = state.j1W[fB], b2 = state.j2W[fB], b3 = state.tipW[fB];
      const rB = PHALANX_CAPSULE_R[fB];
      const adj = fB === fA + 1;
      const segsA = [[a0, a1, rA[0]], [a1, a2, rA[1]], [a2, a3, rA[2]]];
      const segsB = [[b0, b1, rB[0]], [b1, b2, rB[1]], [b2, b3, rB[2]]];
      for (let sA = 0; sA < 3; sA++) {
        for (let sB = 0; sB < 3; sB++) {
          // Skip proximal knuckle webbing on adjacent fingers (anatomically fixed in GLB palm)
          if (adj && sA === 0 && sB === 0) continue;
          // For thumb metacarpal inside thenar palm vs index proximal/intermediate, start from distal half
          let pA0 = segsA[sA][0];
          const pA1 = segsA[sA][1];
          let pB0 = segsB[sB][0];
          const pB1 = segsB[sB][1];
          if (fA === 1 && sA === 0 && fB === 2) {
            continue; // thumb metacarpal sits anatomically inside palm next to index MCP
          }
          if (adj && sA === 0) {
            _midA.lerpVectors(pA0, pA1, 0.45);
            pA0 = _midA;
          }
          if (adj && sB === 0) {
            _midB.lerpVectors(pB0, pB1, 0.45);
            pB0 = _midB;
          }
          const minDist = segsA[sA][2] + segsB[sB][2];
          const dist = segSegDist3D(pA0, pA1, pB0, pB1);
          const pen = minDist - dist;
          if (pen > worstPen) {
            worstPen = pen;
            worstPair = { fA, fB, sA, sB, dist: +dist.toFixed(4), minDist: +minDist.toFixed(4), pen: +pen.toFixed(4) };
          }
        }
      }
    }
  }
  return worstPair;
}

function checkTwoHand3DCollision(leftState, rightState) {
  if (!leftState.hasPose || !rightState.hasPose) return null;
  if (!leftState.hasActive && !rightState.hasActive) return null;
  // Fast X-AABB reject
  if (leftState.maxX + 0.05 < rightState.minX - 0.05 && rightState.maxX + 0.05 < leftState.minX - 0.05) {
    return null;
  }
  let worstPen = 0;
  let worstHit = null;
  // 1. Palm-to-palm spheres
  for (let i = 0; i < PALM_COLLISION_SPHERES.length; i++) {
    const pL = leftState.palmSpheres[i];
    const rL = PALM_COLLISION_SPHERES[i].r;
    for (let j = 0; j < PALM_COLLISION_SPHERES.length; j++) {
      const pR = rightState.palmSpheres[j];
      const rR = PALM_COLLISION_SPHERES[j].r;
      const dist = pL.distanceTo(pR);
      const pen = rL + rR - dist;
      if (pen > worstPen) {
        worstPen = pen;
        worstHit = { kind: 'palm-palm', pen: +pen.toFixed(4), dist: +dist.toFixed(4) };
      }
    }
  }
  // 2. Palm-to-finger and finger-to-finger capsules
  for (let fL = 1; fL <= 5; fL++) {
    const lPts = [leftState.j0W[fL], leftState.j1W[fL], leftState.j2W[fL], leftState.tipW[fL]];
    const rLs = PHALANX_CAPSULE_R[fL];
    for (let si = 0; si < 3; si++) {
      const la = lPts[si], lb = lPts[si + 1], rL = rLs[si];
      // Left finger vs Right palm spheres
      for (let pi = 0; pi < PALM_COLLISION_SPHERES.length; pi++) {
        const dist = pointSegDist3D(rightState.palmSpheres[pi], la, lb);
        const pen = rL + PALM_COLLISION_SPHERES[pi].r - dist;
        if (pen > worstPen) {
          worstPen = pen;
          worstHit = { kind: `L.f${fL}-R.palm`, pen: +pen.toFixed(4), dist: +dist.toFixed(4) };
        }
      }
      // Left finger vs Right fingers
      for (let fR = 1; fR <= 5; fR++) {
        const rPts = [rightState.j0W[fR], rightState.j1W[fR], rightState.j2W[fR], rightState.tipW[fR]];
        const rRs = PHALANX_CAPSULE_R[fR];
        for (let sj = 0; sj < 3; sj++) {
          const dist = segSegDist3D(la, lb, rPts[sj], rPts[sj + 1]);
          const pen = rL + rRs[sj] - dist;
          if (pen > worstPen) {
            worstPen = pen;
            worstHit = { kind: `L.f${fL}-R.f${fR}`, pen: +pen.toFixed(4), dist: +dist.toFixed(4) };
          }
        }
      }
    }
  }
  for (let fR = 1; fR <= 5; fR++) {
    const rPts = [rightState.j0W[fR], rightState.j1W[fR], rightState.j2W[fR], rightState.tipW[fR]];
    const rRs = PHALANX_CAPSULE_R[fR];
    for (let sj = 0; sj < 3; sj++) {
      for (let pi = 0; pi < PALM_COLLISION_SPHERES.length; pi++) {
        const dist = pointSegDist3D(leftState.palmSpheres[pi], rPts[sj], rPts[sj + 1]);
        const pen = rRs[sj] + PALM_COLLISION_SPHERES[pi].r - dist;
        if (pen > worstPen) {
          worstPen = pen;
          worstHit = { kind: `R.f${fR}-L.palm`, pen: +pen.toFixed(4), dist: +dist.toFixed(4) };
        }
      }
    }
  }
  return worstPen > 0.01 ? worstHit : null;
}

// ---------------------------------------------------------------------------
// Offline full-catalog kinematic & temporal scan
// ---------------------------------------------------------------------------
function runOfflineScan(C, keySpecs, leftRig, rightRig, bpmMap) {
  const planner = createHandPlanner();
  let reassignedRollNotes = 0;
  const t0 = Date.now();
  const scoresDir = path.join(ROOT, 'public/scores');
  let files = fs
    .readdirSync(scoresDir)
    .filter((f) => f.endsWith('.json'))
    .sort();
  if (FILTER_SONG) {
    const want = FILTER_SONG.endsWith('.json') ? FILTER_SONG : `${FILTER_SONG}.json`;
    files = files.filter((f) => f === want);
    if (files.length === 0) {
      throw new Error(`Song JSON not found for --song ${FILTER_SONG}`);
    }
  }

  let totalFrames = 0;
  let totalCheckedTips = 0;
  let totalIdleFingers = 0;
  let totalCheckedHands = 0;
  let totalIdleTipWhiteClip = 0;
  let totalIdleTipBlackClip = 0;
  let totalIdleJointClip = 0;
  let totalActiveDeepClip = 0;
  let totalPalmUndersideClip = 0;
  let maxIdleTipWhitePen = 0;
  let maxIdleTipBlackPen = 0;
  let maxIdleJointPen = 0;
  let maxActiveDeepPen = 0;
  let maxPalmUndersidePen = 0;
  const idleWhiteClipSamples = [];
  const idleBlackClipSamples = [];
  const idleJointClipSamples = [];
  const activeDeepClipSamples = [];
  const palmClipSamples = [];
  let croatian0014Report = null;
  const getKeySurfaceHeightAt = createKeySurfaceEvaluator(keySpecs, C);
  const physKey = createPhysicalKeyLookup(keySpecs, C);
  const blackTopY = C.WHITE_KEY_TOP_Y + C.BLACK_KEY_HEIGHT;
  const rtLeft = createRuntimeHandState(leftRig);
  const rtRight = createRuntimeHandState(rightRig);

  // Extended 5-category / 14-check biomechanics counters
  let totalRuntimeSamples = 0;
  let totalNonThumbOrderInversion = 0;
  let totalThumbFingerIllegalCross = 0;
  let totalFingerCapsuleSelfIntersect = 0;
  let maxCapsuleSelfPen = 0;
  let totalSameKeyMultiFinger = 0;
  let totalTipLateralCrowding = 0;
  let totalUnnaturalAdjacentFingering = 0;
  let totalExcessiveMcpSplay = 0;
  const maxSplayByFinger = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let theta0AnomalyCount = 0;
  let maxTheta0Deg = -999;
  let minTheta0Deg = 999;
  let boneLenDistortionCount = 0;
  let maxBoneDistortion = 0;
  let totalPalmOverStretch = 0;
  let maxSpreadX = 1.0;
  let totalTwoHandCollision = 0;
  let maxTwoHandPen = 0;
  let totalActiveBlackKeySideClip = 0;
  let maxBlackSideClipPen = 0;
  let totalActiveFloat = 0;
  let maxActiveFloat = 0;
  let totalUpcomingPrepCross = 0;

  const nonThumbOrderSamples = [];
  const thumbCrossSamples = [];
  const capsuleSelfSamples = [];
  const sameKeyCrowdingSamples = [];
  const unnaturalFingeringSamples = [];
  const excessiveSplaySamples = [];
  const sagittalAnomalySamples = [];
  const palmStretchSamples = [];
  const twoHandCollisionSamples = [];
  const blackSideClipSamples = [];
  const activeFloatSamples = [];
  const upcomingPrepCrossSamples = [];
  const biomechBadBySong = new Map();
  const bumpBiomechSong = (songId, field) => {
    let e = biomechBadBySong.get(songId);
    if (!e) {
      e = {
        songId,
        orderInv: 0,
        thumbCross: 0,
        capsuleSelf: 0,
        sameKeyCrowd: 0,
        unnaturalFing: 0,
        splay: 0,
        sagittal: 0,
        stretch: 0,
        twoHand: 0,
        blackSide: 0,
        boundsFloat: 0,
        prepCross: 0,
        pr49Clip: 0,
        total: 0,
      };
      biomechBadBySong.set(songId, e);
    }
    e[field]++;
    e.total++;
    badSongs.add(songId);
  };
  let totalGhostKeys = 0;
  let totalPartialChordDrops = 0;
  let totalRolledChordDrops = 0;
  let totalFingerConflicts = 0;
  let totalFingerInversions = 0;
  let totalOutOfBoundsX = 0;
  let totalOutOfBoundsBlackZ = 0;
  let totalOutOfBoundsWhiteZ = 0;
  let totalClampedReach = 0;
  let totalCrossHandRescues = 0;
  let totalUnreasonableRescues = 0;
  let maxRescueJumpSemitones = 0;
  let totalNoteResurrections = 0;
  let totalMidSustainHandSwaps = 0;
  let totalBoomerangJumps = 0;
  let totalTeleportVelocitySpikes = 0;
  let totalExcessiveSpans = 0;
  let maxSolverPalmVelKeysPerSec = 0;
  let errSum = 0;
  let maxErrKeys = 0;
  const errBuckets = new Uint32Array(100); // 0.00..0.99+ in 0.01 steps
  // Posture joint-angle distributions
  const pipHist = new Uint32Array(181);
  const dipSignedHist = new Uint32Array(361); // idx = round(deg) + 180
  const nonThumbDistalHist = new Uint32Array(181);
  const thumbDistalHist = new Uint32Array(181);
  let nonThumbTips = 0;
  let thumbTips = 0;
  let pipOver75Count = 0;
  let dipHyperextensionCount = 0;
  let maxPipDeg = 0;
  let minDipDeg = 999;
  // Rolled-chord solved-fingering & waterfall label metrics
  let totalRolledChords = 0;
  let totalMidRollFingerSwaps = 0;
  let totalTightOverlapSwapsInfo = 0;
  let totalRolledWaterfallDefects = 0;
  const midRollSwapSamples = [];
  const rolledWaterfallSamples = [];
  const topWorst = [];
  const ghostSamples = [];
  const rolledDropSamples = [];
  const conflictSamples = [];
  const blackZSamples = [];
  const unreasonableRescueSamples = [];
  const boomerangSamples = [];
  const teleportSamples = [];
  const resurrectionSamples = [];
  const spanSamples = [];
  const badSongs = new Set();
  const temporalBadBySong = new Map();

  const leftFiltered = [];
  const rightFiltered = [];
  const leftLit = [];
  const rightLit = [];
  const leftFingers = [];
  const rightFingers = [];
  const targetWorld = new THREE.Vector3();

  const blackZMin = C.KEY_BACK_Z;
  const blackZMax = C.KEY_BACK_Z + C.BLACK_KEY_DEPTH;
  const whiteZMin = C.KEY_BACK_Z;
  const whiteZMax = C.KEY_FRONT_Z;

  const bumpSongTemporal = (songId, field) => {
    let entry = temporalBadBySong.get(songId);
    if (!entry) {
      entry = { songId, unreasonableRescues: 0, resurrections: 0, handSwaps: 0, boomerangs: 0, teleports: 0, excessSpans: 0 };
      temporalBadBySong.set(songId, entry);
    }
    entry[field]++;
    badSongs.add(songId);
  };

  const pushTopWorst = (sample) => {
    if (topWorst.length < TOP_N) {
      topWorst.push(sample);
      topWorst.sort((a, b) => b.errKeys - a.errKeys);
      return;
    }
    if (sample.errKeys > topWorst[TOP_N - 1].errKeys) {
      topWorst[TOP_N - 1] = sample;
      topWorst.sort((a, b) => b.errKeys - a.errKeys);
    }
  };

  for (const file of files) {
    const songId = file.slice(0, -5);
    const data = JSON.parse(fs.readFileSync(path.join(scoresDir, file), 'utf8'));
    const rawNotes = (data.notes || [])
      .filter((n) => n && Number.isFinite(n.startBeat) && Number.isFinite(n.durationBeats) && n.durationBeats > BEAT_EPS)
      .slice()
      .sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

    const notes = hands.assignRolledVoices(rawNotes);
    if (notes.length === 0) continue;
    if (notes !== rawNotes) {
      reassignedRollNotes += notes.filter((n, i) => n.hand !== rawNotes[i].hand).length;
    }
    const bpm = bpmMap[songId] || 100;

    // Sweep BOTH strike beats and release beats (exact match to TranslucentHands3D.planHands)
    const beatSet = new Set();
    for (let i = 0; i < notes.length; i++) {
      beatSet.add(notes[i].startBeat);
      beatSet.add(notes[i].startBeat + notes[i].durationBeats);
    }
    const beats = Array.from(beatSet).sort((a, b) => a - b);

    let lastLeftX = -1.4;
    let lastRightX = 0.55;
    let lastLeftMeanMidi = null;
    let lastRightMeanMidi = null;
    const active = [];
    const rescuedHandById = new Map();
    const releasedIds = new Set();
    const handPoses = { left: [], right: [] };
    let cursor = 0;

    for (let bi = 0; bi < beats.length; bi++) {
      const beat = beats[bi];
      const sec = (beat * 60) / bpm;

      while (cursor < notes.length && notes[cursor].startBeat <= beat + BEAT_EPS) {
        active.push(notes[cursor++]);
      }
      for (let k = active.length - 1; k >= 0; k--) {
        if (active[k].startBeat + active[k].durationBeats <= beat + BEAT_EPS) {
          rescuedHandById.delete(active[k].id);
          active.splice(k, 1);
        }
      }

      if (active.length === 0) {
        // Close out any open pose releases cleanly
        for (const hand of ['left', 'right']) {
          const last = handPoses[hand][handPoses[hand].length - 1];
          if (last) {
            for (const old of last.notes) {
              if (old.release > beat) {
                old.release = beat;
                releasedIds.add(`${hand}:${old.id}`);
              }
            }
          }
        }
        continue;
      }
      totalFrames++;

      // Mirror TranslucentHands3D.planHands rescued-hand ownership when enabled
      const effectiveActive = C.planHandsPrunesReleased
        ? active.map((n) => (rescuedHandById.has(n.id) ? { ...n, hand: rescuedHandById.get(n.id) } : n))
        : active;

      dedupHand(effectiveActive, 'left', _leftRaw);
      dedupHand(effectiveActive, 'right', _rightRaw);
      sortByMidiAsc(_leftRaw);
      sortByMidiAsc(_rightRaw);

      const leftSimInfo = getSimultaneousOverloadInfo(_leftRaw, C);
      const rightSimInfo = getSimultaneousOverloadInfo(_rightRaw, C);
      const rawLeftLen = _leftRaw.length;
      const rawRightLen = _rightRaw.length;
      const rawLeftMin = rawLeftLen > 0 ? _leftRaw[0].midi : Infinity;
      const rawLeftMax = rawLeftLen > 0 ? _leftRaw[rawLeftLen - 1].midi : -Infinity;
      const rawRightMin = rawRightLen > 0 ? _rightRaw[0].midi : Infinity;
      const rawRightMax = rawRightLen > 0 ? _rightRaw[rawRightLen - 1].midi : -Infinity;

      // Call live src/utils/handReach.ts resolver directly
      hands.resolvePhysicalTwoHandNotes(effectiveActive, leftFiltered, rightFiltered);

      // Identify rescued notes & audit cross-hand rescues
      const rescuedFromLeft = new Set();
      const rescuedFromRight = new Set();
      for (let k = 0; k < leftFiltered.length; k++) {
        const n = leftFiltered[k];
        if (n.hand !== 'left') {
          rescuedFromRight.add(n);
          totalCrossHandRescues++;
          const jump = lastLeftMeanMidi !== null ? Math.abs(n.midi - lastLeftMeanMidi) : 0;
          if (jump > maxRescueJumpSemitones) maxRescueJumpSemitones = jump;
          const reasons = [];
          if (rawLeftLen === 0) reasons.push('empty-dst');
          if (!rightSimInfo.overloaded) reasons.push('cross-beat-only');
          if (n.startBeat < rightSimInfo.cutoff - BEAT_EPS) reasons.push('earlier-bucket');
          if (n.midi > MAX_LEFT_RESCUE_MIDI) reasons.push('out-of-register');
          if (rawLeftLen > 0) {
            const spanWithDst = Math.max(rawLeftMax, n.midi) - Math.min(rawLeftMin, n.midi);
            if (spanWithDst > C.OTHER_HAND_RESCUE_MAX_SPAN) reasons.push(`far-from-dst(${spanWithDst}st)`);
            const nearestGap = n.midi - rawLeftMax;
            if (nearestGap > MAX_RESCUE_GAP_SEMITONES) reasons.push(`gap-to-dst(${nearestGap}st)`);
          }
          if (reasons.length > 0) {
            totalUnreasonableRescues++;
            bumpSongTemporal(songId, 'unreasonableRescues');
            if (unreasonableRescueSamples.length < TOP_N) {
              unreasonableRescueSamples.push({
                songId,
                beat: +beat.toFixed(3),
                sec: +sec.toFixed(2),
                dir: 'R->L',
                midi: n.midi,
                reasons: reasons.join('+'),
                jumpSt: +jump.toFixed(1),
                prevDstMidi: lastLeftMeanMidi !== null ? +lastLeftMeanMidi.toFixed(1) : null,
              });
            }
          }
        }
      }
      for (let k = 0; k < rightFiltered.length; k++) {
        const n = rightFiltered[k];
        if (n.hand !== 'right') {
          rescuedFromLeft.add(n);
          totalCrossHandRescues++;
          const jump = lastRightMeanMidi !== null ? Math.abs(n.midi - lastRightMeanMidi) : 0;
          if (jump > maxRescueJumpSemitones) maxRescueJumpSemitones = jump;
          const reasons = [];
          if (rawRightLen === 0) reasons.push('empty-dst');
          if (!leftSimInfo.overloaded) reasons.push('cross-beat-only');
          if (n.startBeat < leftSimInfo.cutoff - BEAT_EPS) reasons.push('earlier-bucket');
          if (n.midi < MIN_RIGHT_RESCUE_MIDI) reasons.push('out-of-register');
          if (rawRightLen > 0) {
            const spanWithDst = Math.max(rawRightMax, n.midi) - Math.min(rawRightMin, n.midi);
            if (spanWithDst > C.OTHER_HAND_RESCUE_MAX_SPAN) reasons.push(`far-from-dst(${spanWithDst}st)`);
            const nearestGap = rawRightMin - n.midi;
            if (nearestGap > MAX_RESCUE_GAP_SEMITONES) reasons.push(`gap-to-dst(${nearestGap}st)`);
          }
          if (reasons.length > 0) {
            totalUnreasonableRescues++;
            bumpSongTemporal(songId, 'unreasonableRescues');
            if (unreasonableRescueSamples.length < TOP_N) {
              unreasonableRescueSamples.push({
                songId,
                beat: +beat.toFixed(3),
                sec: +sec.toFixed(2),
                dir: 'L->R',
                midi: n.midi,
                reasons: reasons.join('+'),
                jumpSt: +jump.toFixed(1),
                prevDstMidi: lastRightMeanMidi !== null ? +lastRightMeanMidi.toFixed(1) : null,
              });
            }
          }
        }
      }

      // Check whole-chord partial drops on earlier onset buckets
      totalPartialChordDrops +=
        countPartialChordDrops(_leftRaw, leftFiltered, rescuedFromLeft, C) +
        countPartialChordDrops(_rightRaw, rightFiltered, rescuedFromRight, C);

      // Check rolled-chord premature drops (playable <=13st / <=5-note rolled chord missing tones)
      for (const [hand, rawArr, resolvedArr, rescuedSet] of [
        ['left', _leftRaw, leftFiltered, rescuedFromLeft],
        ['right', _rightRaw, rightFiltered, rescuedFromRight],
      ]) {
        const dropped = findRolledChordDrops(rawArr, resolvedArr, rescuedSet, C);
        if (dropped.length > 0) {
          totalRolledChordDrops += dropped.length;
          badSongs.add(songId);
          if (rolledDropSamples.length < TOP_N) {
            rolledDropSamples.push({
              songId,
              beat: +beat.toFixed(3),
              sec: +sec.toFixed(2),
              hand,
              droppedMidis: dropped.map((n) => n.midi),
              rawMidis: rawArr.map((n) => n.midi),
              keptMidis: resolvedArr.map((n) => n.midi),
            });
          }
        }
      }

      // Check excessive active spans / polyphony on solved output
      for (const [hand, arr] of [
        ['left', leftFiltered],
        ['right', rightFiltered],
      ]) {
        if (arr.length > 0 && handNeedsRelief(arr, C)) {
          totalExcessiveSpans++;
          bumpSongTemporal(songId, 'excessSpans');
          if (spanSamples.length < TOP_N) {
            spanSamples.push({
              songId,
              beat: +beat.toFixed(3),
              sec: +sec.toFixed(2),
              hand,
              poly: arr.length,
              span: arr[arr.length - 1].midi - arr[0].midi,
              midis: arr.map((n) => n.midi),
            });
          }
        }
      }

      // Mirror TranslucentHands3D.planHands pruning of physically released notes when wired
      if (C.planHandsPrunesReleased) {
        const keptIds = new Set();
        for (let k = 0; k < leftFiltered.length; k++) {
          const n = leftFiltered[k];
          keptIds.add(n.id);
          if (n.hand !== 'left') rescuedHandById.set(n.id, 'left');
        }
        for (let k = 0; k < rightFiltered.length; k++) {
          const n = rightFiltered[k];
          keptIds.add(n.id);
          if (n.hand !== 'right') rescuedHandById.set(n.id, 'right');
        }
        for (let k = active.length - 1; k >= 0; k--) {
          if (!keptIds.has(active[k].id)) {
            rescuedHandById.delete(active[k].id);
            active.splice(k, 1);
          }
        }
      }

      if (C.sharedHandReachWired) {
        leftLit.length = 0;
        rightLit.length = 0;
        for (let k = 0; k < leftFiltered.length; k++) leftLit.push(leftFiltered[k]);
        for (let k = 0; k < rightFiltered.length; k++) rightLit.push(rightFiltered[k]);
      } else {
        leftLit.length = 0;
        rightLit.length = 0;
        const seenL = new Set();
        const seenR = new Set();
        for (let k = 0; k < effectiveActive.length; k++) {
          const n = effectiveActive[k];
          if (n.hand === 'left' && !seenL.has(n.midi)) {
            seenL.add(n.midi);
            leftLit.push(n);
          } else if (n.hand === 'right' && !seenR.has(n.midi)) {
            seenR.add(n.midi);
            rightLit.push(n);
          }
        }
      }

      // Assert 0 ghost lit keys (1:1 MIDI equality per hand)
      for (const [hand, litArr, handArr] of [
        ['left', leftLit, leftFiltered],
        ['right', rightLit, rightFiltered],
      ]) {
        const litMidis = new Set(litArr.map((n) => n.midi));
        const handMidis = new Set(handArr.map((n) => n.midi));
        for (const m of litMidis) {
          if (!handMidis.has(m)) {
            totalGhostKeys++;
            badSongs.add(songId);
            if (ghostSamples.length < TOP_N) {
              ghostSamples.push({ songId, beat: +beat.toFixed(3), hand, midi: m, span: handArr.length > 0 ? `${Math.min(...litMidis)}..${Math.max(...litMidis)}` : 'none' });
            }
          }
        }
        for (const m of handMidis) {
          if (!litMidis.has(m)) {
            totalGhostKeys++;
            badSongs.add(songId);
          }
        }
      }

      // Solve fingers & assert 0 conflicts / 0 inversions
      solveErgonomicFingers(leftFiltered, false, keySpecs, leftFingers);
      solveErgonomicFingers(rightFiltered, true, keySpecs, rightFingers);

      for (const [hand, arr, fArr, isRight] of [
        ['left', leftFiltered, leftFingers, false],
        ['right', rightFiltered, rightFingers, true],
      ]) {
        const seen = new Set();
        for (let k = 0; k < arr.length; k++) {
          const f = fArr[k];
          if (f < 1 || f > 5 || seen.has(f)) {
            totalFingerConflicts++;
            badSongs.add(songId);
            if (conflictSamples.length < TOP_N) {
              conflictSamples.push({ songId, beat: +beat.toFixed(3), hand, type: 'duplicate', fingers: [...fArr], midis: arr.map((n) => n.midi) });
            }
          }
          seen.add(f);
          if (k > 0) {
            const prevF = fArr[k - 1];
            const inv = isRight ? f <= prevF : f >= prevF;
            if (inv) {
              totalFingerInversions++;
              badSongs.add(songId);
              if (conflictSamples.length < TOP_N) {
                conflictSamples.push({ songId, beat: +beat.toFixed(3), hand, type: 'inversion', fingers: [...fArr], midis: arr.map((n) => n.midi) });
              }
            }
          }
        }
      }

      // Pass 1: palm targets
      const leftPose = computePalmTarget(leftRig, leftFiltered, leftFingers, keySpecs, C, lastLeftX);
      const rightPose = computePalmTarget(rightRig, rightFiltered, rightFingers, keySpecs, C, lastRightX);

      // Pass 2: two-hand collision avoidance
      applyTwoHandCollisionAvoidance(leftPose, rightPose, C);

      if (leftPose.hasActive) {
        lastLeftX = leftPose.targetPalmX;
        lastLeftMeanMidi = (leftFiltered[0].midi + leftFiltered[leftFiltered.length - 1].midi) * 0.5;
      }
      if (rightPose.hasActive) {
        lastRightX = rightPose.targetPalmX;
        lastRightMeanMidi = (rightFiltered[0].midi + rightFiltered[rightFiltered.length - 1].midi) * 0.5;
      }

      // Track pose timeline (mirroring TranslucentHands3D.addPose) for resurrection/swap/boomerang/velocity audit
      for (const [hand, arr, pose] of [
        ['left', leftFiltered, leftPose],
        ['right', rightFiltered, rightPose],
      ]) {
        const last = handPoses[hand][handPoses[hand].length - 1];
        if (last) {
          for (const old of last.notes) {
            if (!arr.some((other) => other.id === old.id)) {
              if (old.release > beat) {
                old.release = beat;
                releasedIds.add(`${hand}:${old.id}`);
              }
            }
          }
          if (arr.every((n) => last.notes.some((old) => old.id === n.id && old.release > beat + BEAT_EPS))) {
            continue;
          }
        }
        if (arr.length === 0) continue;

        let isResurrection = false;
        let hasHandSwap = false;
        let hasFreshOwnAttack = false;
        let hasRescuedNote = false;
        let ownMin = Infinity;
        let ownMax = -Infinity;
        const otherHand = hand === 'left' ? 'right' : 'left';
        for (let k = 0; k < arr.length; k++) {
          const n = arr[k];
          if (n.hand === hand) {
            if (Math.abs(n.startBeat - beat) <= C.HAND_ANCHOR_WINDOW_BEATS + BEAT_EPS) {
              hasFreshOwnAttack = true;
            }
            if (n.midi < ownMin) ownMin = n.midi;
            if (n.midi > ownMax) ownMax = n.midi;
          } else {
            hasRescuedNote = true;
          }
          if (releasedIds.has(`${hand}:${n.id}`)) isResurrection = true;
          if (n.startBeat < beat - C.HAND_ANCHOR_WINDOW_BEATS - BEAT_EPS && releasedIds.has(`${otherHand}:${n.id}`)) {
            hasHandSwap = true;
          }
        }

        if (isResurrection) {
          totalNoteResurrections++;
          bumpSongTemporal(songId, 'resurrections');
          if (resurrectionSamples.length < TOP_N) {
            resurrectionSamples.push({
              songId,
              beat: +beat.toFixed(3),
              sec: +sec.toFixed(2),
              hand,
              midis: arr.map((n) => n.midi),
            });
          }
        }
        if (hasHandSwap) {
          totalMidSustainHandSwaps++;
          bumpSongTemporal(songId, 'handSwaps');
        }

        const meanMidi = (arr[0].midi + arr[arr.length - 1].midi) * 0.5;
        const ownMeanMidi = ownMin <= ownMax ? (ownMin + ownMax) * 0.5 : null;
        handPoses[hand].push({
          beat,
          sec,
          meanMidi,
          ownMeanMidi,
          travel: 0,
          palmKeys: pose.targetPalmX / C.WHITE_KEY_PITCH,
          midis: arr.map((n) => n.midi),
          notes: arr.map((n) => ({
            id: n.id,
            midi: n.midi,
            startBeat: n.startBeat,
            durationBeats: n.durationBeats,
            velocity: n.velocity,
            isCrossover: !!n.isCrossover,
            hand,
            finger: n.finger,
            release: n.startBeat + n.durationBeats,
          })),
          hasFreshOwnAttack,
          hasRescuedNote,
          isResurrection,
        });
      }
    }

    // Run production fingering and transfers on the independently swept poses.
    for (const rig of [planner.leftRig, planner.rightRig]) {
      rig.poses = handPoses[rig.hand];
      planner.planFingers(rig, { id: songId, bpm, pedalEvents: data.pedalEvents || [] },
        handPoses[rig.hand === 'left' ? 'right' : 'left']);
    }

    // Check 5: Unnatural adjacent fingering & pose-level finger integrity on actual DP-planned poses
    for (const hand of ['left', 'right']) {
      const sp = handPoses[hand];
      const isRight = hand === 'right';
      for (let pi = 0; pi < sp.length; pi++) {
        const p = sp[pi];
        const ns = p.notes;
        if (ns.length === 0) continue;
        const fs = ns.map((n) => n.finger);
        const spanSt = ns[ns.length - 1].midi - ns[0].midi;
        const spanKeys = (keySpecs[ns[ns.length - 1].midi].x - keySpecs[ns[0].midi].x) / C.WHITE_KEY_PITCH;

        // Verify zero duplicate/inverted fingers in DP output too
        const seenF = new Set();
        for (let k = 0; k < ns.length; k++) {
          const f = fs[k];
          if (f < 1 || f > 5 || seenF.has(f)) {
            totalFingerConflicts++;
            badSongs.add(songId);
            if (conflictSamples.length < TOP_N) {
              conflictSamples.push({ songId, beat: +p.beat.toFixed(3), hand, type: 'dp-duplicate', fingers: fs, midis: ns.map((n) => n.midi) });
            }
          }
          seenF.add(f);
          if (k > 0 && (isRight ? f <= fs[k - 1] : f >= fs[k - 1])) {
            totalFingerInversions++;
            badSongs.add(songId);
            if (conflictSamples.length < TOP_N) {
              conflictSamples.push({ songId, beat: +p.beat.toFixed(3), hand, type: 'dp-inversion', fingers: fs, midis: ns.map((n) => n.midi) });
            }
          }
        }

        // Unnatural adjacent fingering rules (wide chord missing outer pinky/thumb or extreme adjacent-finger stretch)
        const nxtPose = pi + 1 < sp.length ? sp[pi + 1] : null;
        const prvPose = pi > 0 ? sp[pi - 1] : null;
        const isRolledChainPose =
          (!!nxtPose &&
            nxtPose.beat - p.beat <= 0.14 + BEAT_EPS &&
            ns.some((n) => nxtPose.notes.some((nn) => nn.id === n.id && nn.finger === n.finger))) ||
          (!!prvPose &&
            p.beat - prvPose.beat <= 0.14 + BEAT_EPS &&
            ns.some((n) => prvPose.notes.some((pn) => pn.id === n.id && pn.finger === n.finger)));
        let unnaturalReason = '';
        if (!isRolledChainPose && ns.length < 5) {
          if (ns.length >= 3 && (spanSt >= 8 || spanKeys >= 4.5) && !fs.includes(5)) {
            unnaturalReason = `wide-chord-no-pinky(${spanSt}st,${spanKeys.toFixed(1)}k)`;
          } else if (ns.length >= 2 && spanSt >= 10 && (!fs.includes(1) || !fs.includes(5))) {
            unnaturalReason = `octave-missing-1-5(${spanSt}st)`;
          } else if (ns.length >= 2 && spanKeys >= 5.0 && !fs.includes(1)) {
            unnaturalReason = `wide-chord-no-thumb(${spanKeys.toFixed(1)}k)`;
          } else if (ns.length >= 2) {
            for (let k = 1; k < ns.length; k++) {
              const fA = fs[k - 1];
              const fB = fs[k];
              const loF = Math.min(fA, fB);
              const hiF = Math.max(fA, fB);
              if (hiF - loF === 1) {
                const gapKeys = Math.abs(keySpecs[ns[k].midi].x - keySpecs[ns[k - 1].midi].x) / C.WHITE_KEY_PITCH;
                if (loF === 4 && gapKeys > 2.65) {
                  unnaturalReason = `f4-f5-overstretch(${gapKeys.toFixed(2)}k)`;
                  break;
                }
                if (loF === 3 && gapKeys > 3.25) {
                  unnaturalReason = `f3-f4-overstretch(${gapKeys.toFixed(2)}k)`;
                  break;
                }
                if (loF === 2 && gapKeys > 3.65) {
                  unnaturalReason = `f2-f3-overstretch(${gapKeys.toFixed(2)}k)`;
                  break;
                }
              }
            }
          }
        }
        if (unnaturalReason) {
          totalUnnaturalAdjacentFingering++;
          bumpBiomechSong(songId, 'unnaturalFing');
          if (unnaturalFingeringSamples.length < TOP_N) {
            unnaturalFingeringSamples.push({
              songId,
              beat: +p.beat.toFixed(3),
              sec: +((p.beat * 60) / bpm).toFixed(2),
              hand,
              reason: unnaturalReason,
              fingers: fs,
              midis: ns.map((n) => n.midi),
            });
          }
        }
      }
    }

    // Build unified runtime evaluation beats: onset (t=0) + mid-transfer-held + upcoming-prep
    const sampleEvents = [];
    for (const hand of ['left', 'right']) {
      const sp = handPoses[hand];
      for (let pi = 0; pi < sp.length; pi++) {
        const p = sp[pi];
        sampleEvents.push({ beat: p.beat + 1e-4, isPrep: false });
        const nxt = pi + 1 < sp.length ? sp[pi + 1] : null;
        if (nxt) {
          if (p.travel > 1e-3) {
            let maxRel = p.beat;
            for (let k = 0; k < p.notes.length; k++) {
              if (p.notes[k].release > maxRel) maxRel = p.notes[k].release;
            }
            const travelStart = nxt.beat - p.travel;
            if (maxRel > travelStart + 2e-3) {
              const bMove = Math.min(maxRel - 0.004, nxt.beat - 0.008);
              if (bMove > travelStart + 1e-3) {
                sampleEvents.push({ beat: bMove, isPrep: false });
              }
            }
          }
          const prepLead = Math.min((0.06 * bpm) / 60, (nxt.beat - p.beat) * 0.25);
          if (prepLead > 0.004) {
            const bPrep = nxt.beat - prepLead;
            if (bPrep > p.beat + 0.004) {
              sampleEvents.push({ beat: bPrep, isPrep: true });
            }
          }
        }
      }
    }
    sampleEvents.sort((a, b) => a.beat - b.beat);
    const dedupSamples = [];
    for (let si = 0; si < sampleEvents.length; si++) {
      const ev = sampleEvents[si];
      const prevEv = dedupSamples[dedupSamples.length - 1];
      if (prevEv && ev.beat - prevEv.beat < 0.004) {
        if (ev.isPrep) prevEv.isPrep = true;
      } else {
        dedupSamples.push(ev);
      }
    }

    // Evaluate all 14 biomechanical checks on exact runtime two-hand frames
    for (let si = 0; si < dedupSamples.length; si++) {
      const { beat, isPrep } = dedupSamples[si];
      const sec = (beat * 60) / bpm;
      totalRuntimeSamples++;

      prepareRuntimeHandState(rtLeft, handPoses.left, beat, bpm, keySpecs, C);
      prepareRuntimeHandState(rtRight, handPoses.right, beat, bpm, keySpecs, C);

      if (rtLeft.hasPose && rtRight.hasPose) {
        applyTwoHandCollisionAvoidance(rtLeft, rtRight, C);
      }
      if (rtLeft.hasPose) finalizeAndSolveRuntimeHand(rtLeft, rtRight.hasPose ? rtRight : null, keySpecs, physKey, C, getKeySurfaceHeightAt);
      if (rtRight.hasPose) finalizeAndSolveRuntimeHand(rtRight, rtLeft.hasPose ? rtLeft : null, keySpecs, physKey, C, getKeySurfaceHeightAt);
      if (rtLeft.hasPose && rtRight.hasPose) {
        enforceTwoHand3DClearanceAudit(rtLeft, rtRight, keySpecs, physKey, C, getKeySurfaceHeightAt);
      }

      // Check 9 (Cat 3): Two-hand 3D collision
      if (rtLeft.hasPose && rtRight.hasPose) {
        const thHit = checkTwoHand3DCollision(rtLeft, rtRight);
        if (thHit) {
          totalTwoHandCollision++;
          if (thHit.pen > maxTwoHandPen) maxTwoHandPen = thHit.pen;
          bumpBiomechSong(songId, 'twoHand');
          if (twoHandCollisionSamples.length < TOP_N) {
            twoHandCollisionSamples.push({
              songId,
              beat: +beat.toFixed(3),
              sec: +sec.toFixed(2),
              kind: thHit.kind,
              pen: thHit.pen,
              dist: thHit.dist,
              leftMidis: rtLeft.activeNotes.map((n) => n.midi),
              rightMidis: rtRight.activeNotes.map((n) => n.midi),
            });
          }
        }
      }

      // Per-hand biomechanical checks (Cat 1, 2, 4, 5)
      for (const st of [rtLeft, rtRight]) {
        if (!st.hasPose || (!st.hasActive && !isPrep)) continue;
        const rig = st.rig;
        const sign = rig.sign;
        totalCheckedHands++;

        // Check 8 (Cat 2.3): Palm over-stretch
        if (st.spreadX > maxSpreadX) maxSpreadX = st.spreadX;
        if (st.spreadX > MAX_PALM_SPREAD_AUDIT + 1e-4) {
          totalPalmOverStretch++;
          bumpBiomechSong(songId, 'stretch');
          if (palmStretchSamples.length < TOP_N) {
            palmStretchSamples.push({
              songId,
              beat: +beat.toFixed(3),
              sec: +sec.toFixed(2),
              hand: rig.hand,
              spreadX: +st.spreadX.toFixed(3),
              midis: st.activeNotes.map((n) => n.midi),
            });
          }
        }

        // Check 10e (PR #49): Palm underside clip
        if (st.palmWorstY < C.WHITE_KEY_TOP_Y - 1e-4) {
          const pen = C.WHITE_KEY_TOP_Y - st.palmWorstY;
          totalPalmUndersideClip++;
          if (pen > maxPalmUndersidePen) maxPalmUndersidePen = pen;
          bumpBiomechSong(songId, 'pr49Clip');
          if (palmClipSamples.length < TOP_N) {
            palmClipSamples.push({
              songId,
              beat: +beat.toFixed(3),
              hand: rig.hand,
              palmY: +st.targetPalmY.toFixed(4),
              undersideY: +st.palmWorstY.toFixed(4),
              pen: +pen.toFixed(4),
            });
          }
        }

        // Check 1 (Cat 1.1): Non-thumb monotonic X order (2, 3, 4, 5) at j1, j2, tip
        let orderInvHit = null;
        for (let f = 2; f <= 4; f++) {
          const g1 = (st.j1W[f + 1].x - st.j1W[f].x) * sign;
          const g2 = (st.j2W[f + 1].x - st.j2W[f].x) * sign;
          const gt = (st.tipW[f + 1].x - st.tipW[f].x) * sign;
          const minG = Math.min(g1, g2, gt);
          if (minG < -1e-4) {
            orderInvHit = {
              pair: `f${f}-f${f + 1}`,
              joint: minG === gt ? 'tip' : minG === g2 ? 'j2' : 'j1',
              gapKeys: +(minG / C.WHITE_KEY_PITCH).toFixed(3),
              isPrepPair: !!(st.ikInfo[f]?.isPreparing || st.ikInfo[f + 1]?.isPreparing),
            };
            break;
          }
        }
        if (orderInvHit) {
          totalNonThumbOrderInversion++;
          bumpBiomechSong(songId, 'orderInv');
          if (nonThumbOrderSamples.length < TOP_N) {
            nonThumbOrderSamples.push({
              songId,
              beat: +beat.toFixed(3),
              sec: +sec.toFixed(2),
              hand: rig.hand,
              ...orderInvHit,
              active: st.activeNotes.map((n) => `${n.midi}@f${n.finger}`),
            });
          }
          if (orderInvHit.isPrepPair) {
            totalUpcomingPrepCross++;
            bumpBiomechSong(songId, 'prepCross');
            if (upcomingPrepCrossSamples.length < TOP_N) {
              upcomingPrepCrossSamples.push({
                songId,
                beat: +beat.toFixed(3),
                sec: +sec.toFixed(2),
                hand: rig.hand,
                kind: 'order-inv',
                ...orderInvHit,
              });
            }
          }
        }

        // Check 2 (Cat 1.2): Thumb vs fingers 2..5 illegal cross / same-height clash
        let thumbCrossHit = null;
        for (let f = 2; f <= 5; f++) {
          const tipGap = (st.tipW[f].x - st.tipW[1].x) * sign;
          const j2Gap = (st.j2W[f].x - st.j2W[1].x) * sign;
          if (tipGap < -0.02 || j2Gap < -0.02) {
            const verticalSep = st.j2W[f].y - st.tipW[1].y;
            if (!st.hasCrossover || verticalSep < 0.04) {
              thumbCrossHit = {
                finger: f,
                tipGapKeys: +(tipGap / C.WHITE_KEY_PITCH).toFixed(3),
                j2GapKeys: +(j2Gap / C.WHITE_KEY_PITCH).toFixed(3),
                vSep: +verticalSep.toFixed(3),
                isPrepPair: !!(st.ikInfo[1]?.isPreparing || st.ikInfo[f]?.isPreparing),
              };
              break;
            }
          }
        }
        if (thumbCrossHit) {
          totalThumbFingerIllegalCross++;
          bumpBiomechSong(songId, 'thumbCross');
          if (thumbCrossSamples.length < TOP_N) {
            thumbCrossSamples.push({
              songId,
              beat: +beat.toFixed(3),
              sec: +sec.toFixed(2),
              hand: rig.hand,
              ...thumbCrossHit,
              active: st.activeNotes.map((n) => `${n.midi}@f${n.finger}`),
            });
          }
          if (thumbCrossHit.isPrepPair) {
            totalUpcomingPrepCross++;
            bumpBiomechSong(songId, 'prepCross');
            if (upcomingPrepCrossSamples.length < TOP_N) {
              upcomingPrepCrossSamples.push({
                songId,
                beat: +beat.toFixed(3),
                sec: +sec.toFixed(2),
                hand: rig.hand,
                kind: 'thumb-cross',
                ...thumbCrossHit,
              });
            }
          }
        }

        // Check 3 (Cat 1.3): Intra-hand 3D finger capsule self-intersection
        const capHit = checkIntraHandCapsuleCollision(st);
        if (capHit && capHit.pen > 0.008) {
          totalFingerCapsuleSelfIntersect++;
          if (capHit.pen > maxCapsuleSelfPen) maxCapsuleSelfPen = capHit.pen;
          bumpBiomechSong(songId, 'capsuleSelf');
          if (capsuleSelfSamples.length < TOP_N) {
            capsuleSelfSamples.push({
              songId,
              beat: +beat.toFixed(3),
              sec: +sec.toFixed(2),
              hand: rig.hand,
              ...capHit,
              active: st.activeNotes.map((n) => `${n.midi}@f${n.finger}`),
            });
          }
          if (st.ikInfo[capHit.fA]?.isPreparing || st.ikInfo[capHit.fB]?.isPreparing) {
            totalUpcomingPrepCross++;
            bumpBiomechSong(songId, 'prepCross');
            if (upcomingPrepCrossSamples.length < TOP_N) {
              upcomingPrepCrossSamples.push({
                songId,
                beat: +beat.toFixed(3),
                sec: +sec.toFixed(2),
                hand: rig.hand,
                kind: 'capsule-hit',
                ...capHit,
              });
            }
          }
        }

        // Check 4 (Cat 1.4, #398): Same-key multi-finger overlap & lateral tip crowding
        const physMidis = [0, -1, -1, -1, -1, -1];
        for (let f = 1; f <= 5; f++) {
          const an = st.activeByFinger[f];
          physMidis[f] = an ? an.midi : physKey.getPhysicalMidiAt(st.tipW[f].x, st.tipW[f].z);
        }
        let sameKeyHit = null;
        let crowdHit = null;
        for (let fA = 1; fA <= 4; fA++) {
          for (let fB = fA + 1; fB <= 5; fB++) {
            const anA = st.activeByFinger[fA];
            const anB = st.activeByFinger[fB];
            const dx = Math.abs(st.tipW[fB].x - st.tipW[fA].x);
            const dy = Math.abs(st.tipW[fB].y - st.tipW[fA].y);
            const dz = Math.abs(st.tipW[fB].z - st.tipW[fA].z);
            const dxKeys = dx / C.WHITE_KEY_PITCH;

            // Active-active or active-idle landing on the exact same physical key
            if ((anA || anB) && physMidis[fA] >= 0 && physMidis[fA] === physMidis[fB]) {
              if (dy < 0.28 && dz < 0.42) {
                if (!sameKeyHit || dxKeys < sameKeyHit.dxKeys) {
                  sameKeyHit = { fA, fB, midi: physMidis[fA], dxKeys: +dxKeys.toFixed(3), dy: +dy.toFixed(3), dz: +dz.toFixed(3) };
                }
              }
            }

            // Adjacent finger lateral crowding (< 0.55 white keys at similar Y/Z, excluding active white+black semitone pairs)
            if (fB === fA + 1 && dxKeys < LATERAL_CROWDING_MIN_KEYS) {
              const isActWhiteBlackPair =
                anA && anB && keySpecs[anA.midi].isBlack !== keySpecs[anB.midi].isBlack;
              const isThumbCrossAllowed = fA === 1 && st.hasCrossover && dy >= 0.08;
              if (!isActWhiteBlackPair && !isThumbCrossAllowed && dy < 0.22 && dz < 0.34) {
                if (!crowdHit || dxKeys < crowdHit.dxKeys) {
                  crowdHit = { fA, fB, dxKeys: +dxKeys.toFixed(3), dy: +dy.toFixed(3), dz: +dz.toFixed(3) };
                }
              }
            }
          }
        }
        if (sameKeyHit) {
          totalSameKeyMultiFinger++;
          bumpBiomechSong(songId, 'sameKeyCrowd');
          if (sameKeyCrowdingSamples.length < TOP_N) {
            sameKeyCrowdingSamples.push({
              songId,
              beat: +beat.toFixed(3),
              sec: +sec.toFixed(2),
              hand: rig.hand,
              type: 'same-key',
              ...sameKeyHit,
              active: st.activeNotes.map((n) => `${n.midi}@f${n.finger}`),
            });
          }
        }
        if (crowdHit) {
          totalTipLateralCrowding++;
          bumpBiomechSong(songId, 'sameKeyCrowd');
          if (!sameKeyHit && sameKeyCrowdingSamples.length < TOP_N) {
            sameKeyCrowdingSamples.push({
              songId,
              beat: +beat.toFixed(3),
              sec: +sec.toFixed(2),
              hand: rig.hand,
              type: 'crowding',
              ...crowdHit,
              active: st.activeNotes.map((n) => `${n.midi}@f${n.finger}`),
            });
          }
        }

        const isCroatian0014 =
          songId === 'ost-croatian-rhapsody' &&
          rig.hand === 'right' &&
          Math.abs(beat - 23.0) < 0.05 &&
          !croatian0014Report;
        const crotEntry = isCroatian0014
          ? {
              beat: +beat.toFixed(3),
              palmY: +st.targetPalmY.toFixed(4),
              palmUndersideY: +st.palmWorstY.toFixed(4),
              fingers: [],
            }
          : null;

        const span =
          st.activeNotes.length > 0
            ? st.activeNotes[st.activeNotes.length - 1].midi - st.activeNotes[0].midi
            : 0;

        // Per-finger checks (all 5 fingers: active & idle)
        for (let f = 1; f <= 5; f++) {
          const chain = rig.chains[f - 1];
          const an = st.activeByFinger[f];
          const ikInfo = st.ikInfo[f];
          const tipW = st.tipW[f];
          const j2W = st.j2W[f];
          const j1W = st.j1W[f];

          // Check 6 (Cat 2.1): Excessive MCP lateral splay |deltaYaw|
          const absSplay = Math.abs(ikInfo.splayUsedDeg);
          if (absSplay > maxSplayByFinger[f]) maxSplayByFinger[f] = absSplay;
          if (absSplay > MAX_SPLAY_AUDIT_DEG[f] + 0.05) {
            totalExcessiveMcpSplay++;
            bumpBiomechSong(songId, 'splay');
            if (excessiveSplaySamples.length < TOP_N) {
              excessiveSplaySamples.push({
                songId,
                beat: +beat.toFixed(3),
                sec: +sec.toFixed(2),
                hand: rig.hand,
                finger: f,
                active: !!an,
                midi: an ? an.midi : null,
                splayDeg: +ikInfo.splayUsedDeg.toFixed(1),
                limitDeg: MAX_SPLAY_AUDIT_DEG[f],
              });
            }
          }

          // Check 7 (Cat 2.2): Sagittal posture (PIP, DIP, theta0, bone length distortion)
          const th0 = ikInfo.theta0Deg;
          if (th0 > maxTheta0Deg) maxTheta0Deg = th0;
          if (th0 < minTheta0Deg) minTheta0Deg = th0;
          if (th0 > THETA0_MAX_DEG || th0 < THETA0_MIN_DEG) {
            theta0AnomalyCount++;
            bumpBiomechSong(songId, 'sagittal');
            if (sagittalAnomalySamples.length < TOP_N) {
              sagittalAnomalySamples.push({
                songId,
                beat: +beat.toFixed(3),
                hand: rig.hand,
                finger: f,
                active: !!an,
                kind: 'theta0',
                val: +th0.toFixed(1),
              });
            }
          }
          if (ikInfo.maxBoneDistortion > maxBoneDistortion) maxBoneDistortion = ikInfo.maxBoneDistortion;
          if (ikInfo.maxBoneDistortion > MAX_BONE_LEN_DISTORTION) {
            boneLenDistortionCount++;
            bumpBiomechSong(songId, 'sagittal');
            if (sagittalAnomalySamples.length < TOP_N) {
              sagittalAnomalySamples.push({
                songId,
                beat: +beat.toFixed(3),
                hand: rig.hand,
                finger: f,
                active: !!an,
                kind: 'boneDistort',
                val: +(ikInfo.maxBoneDistortion * 100).toFixed(1),
              });
            }
          }

          if (an) {
            const spec = keySpecs[an.midi];
            const strikeY = st.strikeY[f];
            const dxKeys = (tipW.x - spec.x) / C.WHITE_KEY_PITCH;
            const errKeys = Math.abs(dxKeys);
            const activeTipBot = tipW.y - FINGER_TIP_SKIN_RADIUS[f];

            // Check 10d (PR #49): Active tip deep clip
            const deepPen = strikeY - activeTipBot;
            if (deepPen > ACTIVE_DEEP_CLIP_TOLERANCE) {
              totalActiveDeepClip++;
              if (deepPen > maxActiveDeepPen) maxActiveDeepPen = deepPen;
              bumpBiomechSong(songId, 'pr49Clip');
              if (activeDeepClipSamples.length < TOP_N) {
                activeDeepClipSamples.push({
                  songId,
                  beat: +beat.toFixed(3),
                  hand: rig.hand,
                  finger: f,
                  midi: an.midi,
                  strikeY: +strikeY.toFixed(4),
                  tipBot: +activeTipBot.toFixed(4),
                  pen: +deepPen.toFixed(4),
                });
              }
            }

            // Check 11 (Cat 4.2): White-key active finger side-clip into adjacent black keys
            if (!spec.isBlack) {
              const rX = SIDE_CLIP_RX[f];
              const rZ = SIDE_CLIP_RZ[f];
              const pTip = physKey.maxBlackKeySideClipPen(tipW.x, tipW.y, tipW.z, rX, FINGER_TIP_SKIN_RADIUS[f] * 0.85, rZ);
              const pJ2 = physKey.maxBlackKeySideClipPen(j2W.x, j2W.y, j2W.z, rX, FINGER_J2_SKIN_RADIUS[f] * 0.85, rZ * 0.85);
              const pJ1 = physKey.maxBlackKeySideClipPen(j1W.x, j1W.y, j1W.z, rX * 1.1, FINGER_J1_SKIN_RADIUS[f] * 0.85, rZ * 0.85);
              const maxSidePen = Math.max(pTip, pJ2, pJ1);
              if (maxSidePen > SIDE_CLIP_PEN_TOL) {
                totalActiveBlackKeySideClip++;
                if (maxSidePen > maxBlackSideClipPen) maxBlackSideClipPen = maxSidePen;
                bumpBiomechSong(songId, 'blackSide');
                if (blackSideClipSamples.length < TOP_N) {
                  blackSideClipSamples.push({
                    songId,
                    beat: +beat.toFixed(3),
                    sec: +sec.toFixed(2),
                    hand: rig.hand,
                    finger: f,
                    midi: an.midi,
                    joint: maxSidePen === pTip ? 'tip' : maxSidePen === pJ2 ? 'j2' : 'j1',
                    tipZ: +tipW.z.toFixed(3),
                    pen: +maxSidePen.toFixed(4),
                  });
                }
              }
            }

            // Check 12 (Cat 4.3): Active key bounds (X, Z) & floating above key top
            const floatGap = activeTipBot - strikeY;
            if (floatGap > ACTIVE_FLOAT_MAX) {
              totalActiveFloat++;
              if (floatGap > maxActiveFloat) maxActiveFloat = floatGap;
              bumpBiomechSong(songId, 'boundsFloat');
              if (activeFloatSamples.length < TOP_N) {
                activeFloatSamples.push({
                  songId,
                  beat: +beat.toFixed(3),
                  sec: +sec.toFixed(2),
                  hand: rig.hand,
                  finger: f,
                  midi: an.midi,
                  floatGap: +floatGap.toFixed(4),
                  tipBot: +activeTipBot.toFixed(4),
                  strikeY: +strikeY.toFixed(4),
                });
              }
            }

            if (crotEntry) {
              crotEntry.fingers.push({
                finger: f,
                active: true,
                midi: an.midi,
                tipY: +tipW.y.toFixed(4),
                tipBot: +activeTipBot.toFixed(4),
                strikeY: +strikeY.toFixed(4),
              });
            }

            totalCheckedTips++;
            errSum += errKeys;
            const bucket = Math.min(99, Math.floor(errKeys * 100));
            errBuckets[bucket]++;
            if (errKeys > maxErrKeys) maxErrKeys = errKeys;
            if (ikInfo.clampedReach) totalClampedReach++;

            const pip = ikInfo.pipBendDeg;
            const dipDeg = ikInfo.dipBendDeg;
            const distDeg = Math.max(0, -ikInfo.theta2Deg);
            pipHist[Math.max(0, Math.min(180, Math.round(pip)))]++;
            dipSignedHist[Math.max(0, Math.min(360, Math.round(dipDeg) + 180))]++;
            if (chain.isThumb) {
              thumbTips++;
              thumbDistalHist[Math.max(0, Math.min(180, Math.round(distDeg)))]++;
            } else {
              nonThumbTips++;
              nonThumbDistalHist[Math.max(0, Math.min(180, Math.round(distDeg)))]++;
            }
            if (pip > 75) {
              pipOver75Count++;
              bumpBiomechSong(songId, 'sagittal');
            }
            if (dipDeg < -0.5) {
              dipHyperextensionCount++;
              bumpBiomechSong(songId, 'sagittal');
            }
            if (pip > maxPipDeg) maxPipDeg = pip;
            if (dipDeg < minDipDeg) minDipDeg = dipDeg;

            const oobX = errKeys > OFFLINE_MAX_ERR_KEYS;
            const oobBlackZ = spec.isBlack && (tipW.z < blackZMin || tipW.z > blackZMax);
            const oobWhiteZ = !spec.isBlack && (tipW.z < whiteZMin || tipW.z > whiteZMax);
            if (oobX) {
              totalOutOfBoundsX++;
              bumpBiomechSong(songId, 'boundsFloat');
            }
            if (oobBlackZ) {
              totalOutOfBoundsBlackZ++;
              bumpBiomechSong(songId, 'boundsFloat');
              if (blackZSamples.length < TOP_N) {
                blackZSamples.push({
                  songId,
                  beat: +beat.toFixed(3),
                  hand: rig.hand,
                  midi: an.midi,
                  finger: f,
                  tipZ: +tipW.z.toFixed(3),
                  range: `[${blackZMin.toFixed(2)}, ${blackZMax.toFixed(2)}]`,
                  errKeys: +errKeys.toFixed(3),
                });
              }
            }
            if (oobWhiteZ) {
              totalOutOfBoundsWhiteZ++;
              bumpBiomechSong(songId, 'boundsFloat');
            }

            if (topWorst.length < TOP_N || errKeys > topWorst[TOP_N - 1].errKeys) {
              pushTopWorst({
                songId,
                beat: +beat.toFixed(3),
                hand: rig.hand,
                midi: an.midi,
                finger: f,
                isBlack: spec.isBlack,
                errKeys: +errKeys.toFixed(4),
                dxKeys: +dxKeys.toFixed(4),
                tipZ: +tipW.z.toFixed(3),
                span,
                poly: st.activeNotes.length,
                clampedReach: ikInfo.clampedReach,
                splayDeg: +ikInfo.splayUsedDeg.toFixed(1),
              });
            }
          } else {
            totalIdleFingers++;
            if (ikInfo.pipBendDeg > 75) {
              pipOver75Count++;
              bumpBiomechSong(songId, 'sagittal');
            }
            if (ikInfo.pipBendDeg > maxPipDeg) maxPipDeg = ikInfo.pipBendDeg;

            const rX = FINGER_FOOTPRINT_RX[f];
            const rZ = FINGER_FOOTPRINT_RZ[f];
            const surfTip = getKeySurfaceHeightAt(tipW.x, tipW.z, rX, rZ);
            const tipBot = tipW.y - FINGER_TIP_SKIN_RADIUS[f];
            if (surfTip > 0 && tipBot < C.WHITE_KEY_TOP_Y - 1e-4) {
              const pen = C.WHITE_KEY_TOP_Y - tipBot;
              totalIdleTipWhiteClip++;
              if (pen > maxIdleTipWhitePen) maxIdleTipWhitePen = pen;
              bumpBiomechSong(songId, 'pr49Clip');
              if (idleWhiteClipSamples.length < TOP_N) {
                idleWhiteClipSamples.push({
                  songId,
                  beat: +beat.toFixed(3),
                  hand: rig.hand,
                  finger: f,
                  tipX: +tipW.x.toFixed(3),
                  tipZ: +tipW.z.toFixed(3),
                  tipBot: +tipBot.toFixed(4),
                  pen: +pen.toFixed(4),
                });
              }
            }
            if (surfTip > C.WHITE_KEY_TOP_Y + 0.01 && tipBot < blackTopY - 1e-4) {
              const pen = blackTopY - tipBot;
              totalIdleTipBlackClip++;
              if (pen > maxIdleTipBlackPen) maxIdleTipBlackPen = pen;
              bumpBiomechSong(songId, 'pr49Clip');
              if (idleBlackClipSamples.length < TOP_N) {
                idleBlackClipSamples.push({
                  songId,
                  beat: +beat.toFixed(3),
                  hand: rig.hand,
                  finger: f,
                  tipX: +tipW.x.toFixed(3),
                  tipZ: +tipW.z.toFixed(3),
                  tipBot: +tipBot.toFixed(4),
                  pen: +pen.toFixed(4),
                });
              }
            }
            const surfJ2 = getKeySurfaceHeightAt(j2W.x, j2W.z, rX, rZ * 0.75);
            const surfJ1 = getKeySurfaceHeightAt(j1W.x, j1W.z, rX, rZ * 0.75);
            const penJ2 = surfJ2 > 0 ? surfJ2 - (j2W.y - FINGER_J2_SKIN_RADIUS[f]) : 0;
            const penJ1 = surfJ1 > 0 ? surfJ1 - (j1W.y - FINGER_J1_SKIN_RADIUS[f]) : 0;
            const penJ = Math.max(penJ1, penJ2);
            if (penJ > 1e-4) {
              totalIdleJointClip++;
              if (penJ > maxIdleJointPen) maxIdleJointPen = penJ;
              bumpBiomechSong(songId, 'pr49Clip');
              if (idleJointClipSamples.length < TOP_N) {
                idleJointClipSamples.push({
                  songId,
                  beat: +beat.toFixed(3),
                  hand: rig.hand,
                  finger: f,
                  j1Bot: +(j1W.y - FINGER_J1_SKIN_RADIUS[f]).toFixed(4),
                  s1: +surfJ1.toFixed(3),
                  j2Bot: +(j2W.y - FINGER_J2_SKIN_RADIUS[f]).toFixed(4),
                  s2: +surfJ2.toFixed(3),
                  pen: +penJ.toFixed(4),
                });
              }
            }
            if (crotEntry) {
              crotEntry.fingers.push({
                finger: f,
                active: false,
                tipX: +tipW.x.toFixed(3),
                tipZ: +tipW.z.toFixed(3),
                tipBot: +tipBot.toFixed(4),
                surfTip: +surfTip.toFixed(3),
                j2Bot: +(j2W.y - FINGER_J2_SKIN_RADIUS[f]).toFixed(4),
                surfJ2: +surfJ2.toFixed(3),
                j1Bot: +(j1W.y - FINGER_J1_SKIN_RADIUS[f]).toFixed(4),
                surfJ1: +surfJ1.toFixed(3),
              });
            }
          }
        }
        if (crotEntry) {
          crotEntry.fingers.sort((a, b) => a.finger - b.finger);
          croatian0014Report = crotEntry;
        }
      }
    }
    const attackFingerById = new Map();
    for (const hand of ['left', 'right']) {
      for (const p of handPoses[hand]) {
        for (const n of p.notes) {
          if (Math.abs(n.startBeat - p.beat) < BEAT_EPS) {
            attackFingerById.set(n.id, n.finger);
          }
        }
      }
      const posesArr = handPoses[hand];
      const isRight = hand === 'right';
      for (let pi = 0; pi < posesArr.length; pi++) {
        const p = posesArr[pi];
        if (p.notes.length < 3) continue;
        const ns = p.notes;
        if (ns[ns.length - 1].midi - ns[0].midi > 14) continue;
        let minStart = Infinity;
        let maxStart = -Infinity;
        let minEnd = Infinity;
        let maxEnd = -Infinity;
        for (const n of ns) {
          if (n.startBeat < minStart) minStart = n.startBeat;
          if (n.startBeat > maxStart) maxStart = n.startBeat;
          const e = n.startBeat + n.durationBeats;
          if (e < minEnd) minEnd = e;
          if (e > maxEnd) maxEnd = e;
        }
        const spread = maxStart - minStart;
        if (
          spread >= 0.015 - BEAT_EPS &&
          spread <= 0.32 + BEAT_EPS &&
          maxEnd - minEnd <= 0.30 + BEAT_EPS &&
          Math.abs(maxStart - p.beat) < BEAT_EPS
        ) {
          let alreadyMonotonic = true;
          for (let m = 1; m < ns.length; m++) {
            const fPrev = attackFingerById.get(ns[m - 1].id) ?? ns[m - 1].finger;
            const fCur = attackFingerById.get(ns[m].id) ?? ns[m].finger;
            if (isRight ? fCur <= fPrev : fCur >= fPrev) {
              alreadyMonotonic = false;
              break;
            }
          }
          if (!alreadyMonotonic) {
            const prevP = pi > 0 ? posesArr[pi - 1] : null;
            const droppedPrev = prevP ? prevP.notes.filter((pn) => !ns.some((cn) => cn.id === pn.id)) : [];
            if (droppedPrev.length === 0) {
              for (const n of ns) attackFingerById.set(n.id, n.finger);
            } else {
              const boundF = isRight
                ? Math.max(...droppedPrev.map((d) => attackFingerById.get(d.id) ?? d.finger))
                : Math.min(...droppedPrev.map((d) => attackFingerById.get(d.id) ?? d.finger));
              const fitsAfterDropped = isRight ? boundF + ns.length <= 5 : boundF - ns.length >= 1;
              if (fitsAfterDropped) {
                for (let m = 0; m < ns.length; m++) {
                  attackFingerById.set(ns[m].id, isRight ? boundF + 1 + m : boundF - 1 - m);
                }
              } else if (prevP) {
                const unionMap = new Map();
                for (const pn of prevP.notes) unionMap.set(pn.id, pn);
                for (const cn of ns) unionMap.set(cn.id, cn);
                const union = Array.from(unionMap.values()).sort((a, b) => a.midi - b.midi);
                if (union.length <= 5) {
                  for (let m = 0; m < union.length; m++) {
                    attackFingerById.set(union[m].id, isRight ? 1 + m : 5 - m);
                  }
                } else {
                  for (const n of ns) attackFingerById.set(n.id, n.finger);
                }
              } else {
                for (const n of ns) attackFingerById.set(n.id, n.finger);
              }
            }
          }
        }
      }
    }
    for (const hand of ['left', 'right']) {
      const sp = handPoses[hand];
      const isRight = hand === 'right';
      for (let k = 0; k < sp.length - 1; k++) {
        const a = sp[k];
        const b = sp[k + 1];
        if (b.beat - a.beat > 0.14 + BEAT_EPS) continue;
        const isBuildup = a.notes.every((na) => b.notes.some((nb) => nb.id === na.id)) && b.notes.length > a.notes.length;
        for (const na of a.notes) {
          const nb = b.notes.find((m) => m.id === na.id);
          if (nb && nb.finger !== na.finger) {
            totalTightOverlapSwapsInfo++;
            if (isBuildup) {
              totalMidRollFingerSwaps++;
              badSongs.add(songId);
              if (midRollSwapSamples.length < TOP_N) {
                midRollSwapSamples.push({
                  songId,
                  hand,
                  beatA: +a.beat.toFixed(3),
                  beatB: +b.beat.toFixed(3),
                  midi: na.midi,
                  fingerA: na.finger,
                  fingerB: nb.finger,
                });
              }
            }
          }
        }
      }
      for (let k = 0; k < sp.length; k++) {
        const p = sp[k];
        if (p.notes.length < 3) continue;
        const ns = p.notes;
        if (ns[ns.length - 1].midi - ns[0].midi > 14) continue;
        const starts = ns.map((n) => n.startBeat).sort((x, y) => x - y);
        const spread = starts[starts.length - 1] - starts[0];
        if (spread < 0.015 - BEAT_EPS || spread > 0.32 + BEAT_EPS) continue;
        let maxStep = 0;
        for (let m = 1; m < starts.length; m++) {
          const step = starts[m] - starts[m - 1];
          if (step > maxStep) maxStep = step;
        }
        if (maxStep < 0.015 - BEAT_EPS || maxStep > 0.14 + BEAT_EPS) continue;
        let minEnd = Infinity;
        let maxEnd = -Infinity;
        for (let m = 0; m < ns.length; m++) {
          const e = ns[m].startBeat + ns[m].durationBeats;
          if (e < minEnd) minEnd = e;
          if (e > maxEnd) maxEnd = e;
        }
        if (maxEnd - minEnd > 0.30 + BEAT_EPS) continue;
        if (Math.abs(starts[starts.length - 1] - p.beat) > BEAT_EPS) continue;
        totalRolledChords++;
        const wfFingers = ns.map((n) => attackFingerById.get(n.id) ?? n.finger);
        let badWf = false;
        for (let m = 1; m < wfFingers.length; m++) {
          if (isRight ? wfFingers[m] <= wfFingers[m - 1] : wfFingers[m] >= wfFingers[m - 1]) {
            badWf = true;
            break;
          }
        }
        if (badWf) {
          totalRolledWaterfallDefects++;
          badSongs.add(songId);
          if (rolledWaterfallSamples.length < TOP_N) {
            rolledWaterfallSamples.push({
              songId,
              hand,
              beat: +p.beat.toFixed(3),
              midis: ns.map((n) => n.midi),
              wfFingers,
              peakFingers: ns.map((n) => n.finger),
            });
          }
        }
      }
    }

    // Temporal post-pass per song: boomerang jumps & non-score teleport/velocity spikes
    for (const hand of ['left', 'right']) {
      const sp = handPoses[hand];
      for (let k = 1; k < sp.length - 1; k++) {
        const a = sp[k - 1];
        const b = sp[k];
        const c = sp[k + 1];
        const dtTotal = c.sec - a.sec;
        const d1 = b.meanMidi - a.meanMidi;
        const d2 = c.meanMidi - b.meanMidi;
        if (
          dtTotal <= BOOMERANG_WINDOW_SEC &&
          Math.abs(d1) >= BOOMERANG_JUMP_SEMITONES &&
          Math.abs(d2) >= BOOMERANG_JUMP_SEMITONES &&
          Math.sign(d1) === -Math.sign(d2) &&
          Math.abs(c.meanMidi - a.meanMidi) <= BOOMERANG_RETURN_SEMITONES
        ) {
          // Flag solver-induced boomerangs (phantom pose without fresh own-hand attack,
          // resurrection, or rescue that caused a boomerang absent from own-hand notes)
          const ownBoomerang =
            b.hasFreshOwnAttack &&
            !b.isResurrection &&
            b.ownMeanMidi !== null &&
            Math.abs(b.ownMeanMidi - a.meanMidi) >= BOOMERANG_JUMP_SEMITONES &&
            Math.abs(c.meanMidi - b.ownMeanMidi) >= BOOMERANG_JUMP_SEMITONES;
          if (!ownBoomerang) {
            totalBoomerangJumps++;
            bumpSongTemporal(songId, 'boomerangs');
            if (boomerangSamples.length < TOP_N) {
              boomerangSamples.push({
                songId,
                hand,
                beatA: +a.beat.toFixed(3),
                beatB: +b.beat.toFixed(3),
                beatC: +c.beat.toFixed(3),
                secB: +b.sec.toFixed(2),
                dtSec: +dtTotal.toFixed(3),
                midisA: a.midis,
                midisB: b.midis,
                midisC: c.midis,
                jumpSt: +Math.abs(d1).toFixed(1),
                cause: b.isResurrection ? 'resurrection' : b.hasRescuedNote ? 'rescue' : 'phantom-pose',
              });
            }
          }
        }
      }

      for (let k = 1; k < sp.length; k++) {
        const a = sp[k - 1];
        const b = sp[k];
        const dt = b.sec - a.sec;
        if (dt <= 1e-4) continue;
        const dm = Math.abs(b.meanMidi - a.meanMidi);
        const velKeysPerSec = Math.abs(b.palmKeys - a.palmKeys) / dt;
        const isFastJump = dt < TELEPORT_WINDOW_SEC && dm >= TELEPORT_JUMP_SEMITONES;
        const isVelSpike = velKeysPerSec > TELEPORT_VELOCITY_KEYS_PER_SEC;
        if (isFastJump || isVelSpike) {
          // Only gate solver-induced teleports/spikes (phantom pose, resurrection, or rescue inflating jump >= 4st)
          const ownDm = b.ownMeanMidi !== null ? Math.abs(b.ownMeanMidi - a.meanMidi) : 0;
          const genuineScoreJump =
            b.hasFreshOwnAttack &&
            !b.isResurrection &&
            (!b.hasRescuedNote || dm - ownDm < 4);
          if (!genuineScoreJump) {
            totalTeleportVelocitySpikes++;
            if (velKeysPerSec > maxSolverPalmVelKeysPerSec) maxSolverPalmVelKeysPerSec = velKeysPerSec;
            bumpSongTemporal(songId, 'teleports');
            if (teleportSamples.length < TOP_N) {
              teleportSamples.push({
                songId,
                hand,
                beatA: +a.beat.toFixed(3),
                beatB: +b.beat.toFixed(3),
                secB: +b.sec.toFixed(2),
                dtSec: +dt.toFixed(3),
                jumpSt: +dm.toFixed(1),
                velKeysPerSec: +velKeysPerSec.toFixed(1),
                midisA: a.midis,
                midisB: b.midis,
                cause: b.isResurrection ? 'resurrection' : b.hasRescuedNote ? 'rescue' : 'phantom-pose',
              });
            }
          }
        }
      }
    }
  }

  const percentile = (p) => {
    if (totalCheckedTips === 0) return 0;
    const target = Math.ceil(totalCheckedTips * p);
    let acc = 0;
    for (let b = 0; b < 100; b++) {
      acc += errBuckets[b];
      if (acc >= target) return (b + 1) / 100;
    }
    return maxErrKeys;
  };

  const topTemporalOffenders = Array.from(temporalBadBySong.values())
    .sort(
      (a, b) =>
        b.boomerangs + b.teleports + b.unreasonableRescues -
        (a.boomerangs + a.teleports + a.unreasonableRescues),
    )
    .slice(0, TOP_N);

  const histPct = (hist, total, p, offset = 0) => {
    if (total === 0) return 0;
    const target = Math.ceil(total * p);
    let acc = 0;
    for (let i = 0; i < hist.length; i++) {
      acc += hist[i];
      if (acc >= target) return i - offset;
    }
    return hist.length - 1 - offset;
  };

  const topBiomechOffenders = Array.from(biomechBadBySong.values())
    .sort((a, b) => b.total - a.total)
    .slice(0, 15);

  const biomechanics = {
    runtimeSamples: totalRuntimeSamples,
    nonThumbOrderInversion: totalNonThumbOrderInversion,
    thumbFingerIllegalCross: totalThumbFingerIllegalCross,
    fingerCapsuleSelfIntersect: totalFingerCapsuleSelfIntersect,
    maxCapsuleSelfPen: +maxCapsuleSelfPen.toFixed(4),
    sameKeyMultiFinger: totalSameKeyMultiFinger,
    tipLateralCrowding: totalTipLateralCrowding,
    unnaturalAdjacentFingering: totalUnnaturalAdjacentFingering,
    excessiveMcpSplay: totalExcessiveMcpSplay,
    maxSplayByFinger: {
      1: +maxSplayByFinger[1].toFixed(1),
      2: +maxSplayByFinger[2].toFixed(1),
      3: +maxSplayByFinger[3].toFixed(1),
      4: +maxSplayByFinger[4].toFixed(1),
      5: +maxSplayByFinger[5].toFixed(1),
    },
    theta0AnomalyCount,
    minTheta0Deg: minTheta0Deg < 900 ? +minTheta0Deg.toFixed(1) : 0,
    maxTheta0Deg: maxTheta0Deg > -900 ? +maxTheta0Deg.toFixed(1) : 0,
    boneLenDistortionCount,
    maxBoneDistortionPct: +(maxBoneDistortion * 100).toFixed(1),
    palmOverStretch: totalPalmOverStretch,
    maxSpreadX: +maxSpreadX.toFixed(3),
    twoHandCollision: totalTwoHandCollision,
    maxTwoHandPen: +maxTwoHandPen.toFixed(4),
    activeBlackKeySideClip: totalActiveBlackKeySideClip,
    maxBlackSideClipPen: +maxBlackSideClipPen.toFixed(4),
    activeFloat: totalActiveFloat,
    maxActiveFloat: +maxActiveFloat.toFixed(4),
    upcomingPrepCross: totalUpcomingPrepCross,
    topBiomechOffenders,
    nonThumbOrderSamples,
    thumbCrossSamples,
    capsuleSelfSamples,
    sameKeyCrowdingSamples,
    unnaturalFingeringSamples,
    excessiveSplaySamples,
    sagittalAnomalySamples,
    palmStretchSamples,
    twoHandCollisionSamples,
    blackSideClipSamples,
    activeFloatSamples,
    upcomingPrepCrossSamples,
  };

  return {
    elapsedMs: Date.now() - t0,
    scoreCount: files.length,
    totalFrames,
    totalCheckedTips,
    totalIdleFingers,
    totalCheckedHands,
    sharedHandReachWired: C.sharedHandReachWired,
    planHandsPrunesReleased: C.planHandsPrunesReleased,
    hasKeySurfaceClearance: C.hasKeySurfaceClearance,
    hasPalmUndersideFloor: C.hasPalmUndersideFloor,
    totalIdleTipWhiteClip,
    totalIdleTipBlackClip,
    totalIdleJointClip,
    totalActiveDeepClip,
    totalPalmUndersideClip,
    maxIdleTipWhitePen: +maxIdleTipWhitePen.toFixed(4),
    maxIdleTipBlackPen: +maxIdleTipBlackPen.toFixed(4),
    maxIdleJointPen: +maxIdleJointPen.toFixed(4),
    maxActiveDeepPen: +maxActiveDeepPen.toFixed(4),
    maxPalmUndersidePen: +maxPalmUndersidePen.toFixed(4),
    idleWhiteClipSamples,
    idleBlackClipSamples,
    idleJointClipSamples,
    activeDeepClipSamples,
    palmClipSamples,
    croatian0014Report,
    totalGhostKeys,
    totalPartialChordDrops,
    totalRolledChordDrops,
    totalFingerConflicts,
    totalFingerInversions,
    totalOutOfBoundsX,
    totalOutOfBoundsBlackZ,
    totalOutOfBoundsWhiteZ,
    totalClampedReach,
    totalCrossHandRescues,
    reassignedRollNotes,
    totalUnreasonableRescues,
    maxRescueJumpSemitones: +maxRescueJumpSemitones.toFixed(1),
    totalNoteResurrections,
    totalMidSustainHandSwaps,
    totalBoomerangJumps,
    totalTeleportVelocitySpikes,
    maxSolverPalmVelKeysPerSec: +maxSolverPalmVelKeysPerSec.toFixed(1),
    totalExcessiveSpans,
    totalRolledChords,
    totalMidRollFingerSwaps,
    totalTightOverlapSwapsInfo,
    totalRolledWaterfallDefects,
    biomechanics,
    posture: {
      pipMedianDeg: histPct(pipHist, totalCheckedTips, 0.50),
      pipP95Deg: histPct(pipHist, totalCheckedTips, 0.95),
      pipMaxDeg: +maxPipDeg.toFixed(1),
      pipOver75Count,
      pipOver75Pct: totalCheckedTips > 0 ? +((pipOver75Count / totalCheckedTips) * 100).toFixed(2) : 0,
      dipMedianDeg: histPct(dipSignedHist, totalCheckedTips, 0.50, 180),
      dipP95Deg: histPct(dipSignedHist, totalCheckedTips, 0.95, 180),
      dipMinDeg: totalCheckedTips > 0 ? +minDipDeg.toFixed(1) : 0,
      dipHyperextensionCount,
      nonThumbDistalMedianDeg: histPct(nonThumbDistalHist, nonThumbTips, 0.50),
      nonThumbDistalP95Deg: histPct(nonThumbDistalHist, nonThumbTips, 0.95),
      thumbDistalMedianDeg: histPct(thumbDistalHist, thumbTips, 0.50),
    },
    meanErrKeys: totalCheckedTips > 0 ? +(errSum / totalCheckedTips).toFixed(4) : 0,
    p95ErrKeys: +percentile(0.95).toFixed(3),
    p99ErrKeys: +percentile(0.99).toFixed(3),
    maxErrKeys: +maxErrKeys.toFixed(4),
    badSongCount: badSongs.size,
    topWorst,
    topTemporalOffenders,
    ghostSamples,
    rolledDropSamples,
    conflictSamples,
    blackZSamples,
    unreasonableRescueSamples,
    boomerangSamples,
    teleportSamples,
    resurrectionSamples,
    spanSamples,
    midRollSwapSamples,
    rolledWaterfallSamples,
    passed:
      totalGhostKeys === 0 &&
      totalPartialChordDrops === 0 &&
      totalRolledChordDrops === 0 &&
      totalFingerConflicts === 0 &&
      totalFingerInversions === 0 &&
      totalOutOfBoundsX === 0 &&
      totalOutOfBoundsBlackZ === 0 &&
      totalOutOfBoundsWhiteZ === 0 &&
      totalActiveFloat === 0 &&
      totalUnreasonableRescues === 0 &&
      totalNoteResurrections === 0 &&
      totalMidSustainHandSwaps === 0 &&
      totalBoomerangJumps === 0 &&
      totalTeleportVelocitySpikes === 0 &&
      totalExcessiveSpans === 0 &&
      pipOver75Count === 0 &&
      dipHyperextensionCount === 0 &&
      theta0AnomalyCount === 0 &&
      boneLenDistortionCount === 0 &&
      totalMidRollFingerSwaps === 0 &&
      totalRolledWaterfallDefects === 0 &&
      totalIdleTipWhiteClip === 0 &&
      totalIdleTipBlackClip === 0 &&
      totalIdleJointClip === 0 &&
      totalActiveDeepClip === 0 &&
      totalPalmUndersideClip === 0 &&
      totalNonThumbOrderInversion === 0 &&
      totalThumbFingerIllegalCross === 0 &&
      totalExcessiveMcpSplay === 0 &&
      totalPalmOverStretch === 0 &&
      totalFingerCapsuleSelfIntersect <= 250 &&
      totalSameKeyMultiFinger <= 25 &&
      totalTipLateralCrowding <= 25 &&
      totalUnnaturalAdjacentFingering <= 5 &&
      totalTwoHandCollision <= 550 &&
      totalActiveBlackKeySideClip <= 1150 &&
      totalUpcomingPrepCross <= 35 &&
      maxErrKeys <= OFFLINE_MAX_ERR_KEYS,
  };
}

// ---------------------------------------------------------------------------
// Fast pure-Node full-catalog multi-frame jitter, convergence & fingering audit
// ---------------------------------------------------------------------------
async function runFullCatalogMultiFrameAndFingeringAudit(C) {
  const t0 = Date.now();
  const prevDoc = globalThis.document;
  if (typeof globalThis.document === 'undefined') {
    globalThis.document = {
      createElement: () => ({
        width: 128,
        height: 128,
        getContext: () => ({
          createRadialGradient: () => ({ addColorStop: () => {} }),
          fillRect: () => {},
          clearRect: () => {},
          measureText: (t) => ({ width: (t || '').length * 24 }),
          beginPath: () => {},
          moveTo: () => {},
          lineTo: () => {},
          arc: () => {},
          closePath: () => {},
          fill: () => {},
          stroke: () => {},
          fillText: () => {},
        }),
      }),
    };
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-mf-audit-'));
  const entryPath = path.join(tmpDir, 'entry.ts');
  const bundlePath = path.join(tmpDir, 'bundle.mjs');
  const rootPosix = ROOT.replace(/\\/g, '/');
  fs.writeFileSync(
    entryPath,
    [
      "export * as THREE from 'three';",
      `export { TranslucentHands3D, planDisplaySongForHands } from '${rootPosix}/src/scene/TranslucentHands3D.ts';`,
      `export { getCachedKeySpec } from '${rootPosix}/src/scene/PianoKeyboard3D.ts';`,
      `export { WHITE_KEY_PITCH, WHITE_KEY_TOP_Y, BLACK_KEY_HEIGHT, KEY_BACK_Z, BLACK_KEY_DEPTH, KEY_FRONT_Z } from '${rootPosix}/src/utils/musicTheory.ts';`,
      `export { SONGS } from '${rootPosix}/src/data/songs/index.ts';`,
      `export { assignRolledVoices } from '${rootPosix}/src/utils/handReach.ts';`,
    ].join('\n'),
  );

  let mod;
  try {
    buildSync({
      entryPoints: [entryPath],
      bundle: true,
      format: 'esm',
      platform: 'node',
      target: 'node20',
      outfile: bundlePath,
      absWorkingDir: ROOT,
      nodePaths: [path.join(ROOT, 'node_modules')],
    });
    mod = await import('file:///' + bundlePath.replace(/\\/g, '/'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const {
    THREE: T3,
    TranslucentHands3D,
    planDisplaySongForHands,
    getCachedKeySpec,
    WHITE_KEY_PITCH,
    WHITE_KEY_TOP_Y,
    BLACK_KEY_HEIGHT,
    KEY_BACK_Z,
    BLACK_KEY_DEPTH,
    KEY_FRONT_Z,
    SONGS,
    assignRolledVoices,
  } = mod;
  TranslucentHands3D.prototype.loadHandGLB = () => {};

  const loadNodes = (relPath) => {
    const buf = fs.readFileSync(path.join(ROOT, relPath));
    return JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8')).nodes || [];
  };
  const buildRigScene = (nodes) => {
    const root = new T3.Group();
    const bones = [];
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n.name || n.name === 'Armature' || n.name.includes('Mesh') || n.name.includes('Hand')) continue;
      const b = new T3.Bone();
      b.name = n.name;
      if (n.translation) b.position.set(n.translation[0], n.translation[1], n.translation[2]);
      if (n.rotation) b.quaternion.set(n.rotation[0], n.rotation[1], n.rotation[2], n.rotation[3]);
      bones.push(b);
      root.add(b);
    }
    const sm = new T3.SkinnedMesh(new T3.BufferGeometry(), new T3.MeshBasicMaterial());
    sm.skeleton = new T3.Skeleton(bones);
    root.add(sm);
    return root;
  };

  const kb = {
    getKeyStrikePoint(midi, out) {
      const spec = getCachedKeySpec(midi);
      const yBase = spec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y;
      const z = spec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH * 0.56 : KEY_FRONT_Z - 0.34;
      out.set(spec.x, yBase - 0.085, z);
      return out;
    },
  };
  const settings = {
    showHands: true,
    showDynamics: true,
    handMode: 'both',
    noteBadgeMode: 'none',
    solfegeSystem: 'fixed',
    playbackSpeed: 1.0,
  };

  const hands = new TranslucentHands3D();
  hands.setupRigFromGLTF(hands.leftRig, buildRigScene(loadNodes('public/models/hands/left.glb')));
  hands.setupRigFromGLTF(hands.rightRig, buildRigScene(loadNodes('public/models/hands/right.glb')));

  // Verify VisualizerPage passes planned displaySong to SheetMusicView
  const visSrc = readText('src/components/VisualizerPage.tsx');
  const sheetUsesPlanned =
    visSrc.includes('planDisplaySongForHands(') && /<SheetMusicView[\s\S]{0,120}song=\{sheetDisplaySong\}/.test(visSrc);

  // Load all builtin songs + all public/scores/*.json
  const songs = [];
  const seen = new Set();
  for (const s of SONGS) {
    if (!s?.notes?.length) continue;
    if (FILTER_SONG && s.id !== FILTER_SONG) continue;
    songs.push({ ...s, notes: assignRolledVoices(s.notes) });
    seen.add(s.id);
  }
  const scoresDir = path.join(ROOT, 'public/scores');
  for (const f of fs.readdirSync(scoresDir).filter((x) => x.endsWith('.json')).sort()) {
    const id = f.slice(0, -5);
    if (seen.has(id)) continue;
    if (FILTER_SONG && id !== FILTER_SONG) continue;
    const raw = JSON.parse(fs.readFileSync(path.join(scoresDir, f), 'utf8'));
    if (!raw.notes?.length) continue;
    songs.push({
      id,
      bpm: raw.bpm || 100,
      totalBeats: raw.totalBeats || (raw.notes[raw.notes.length - 1].startBeat + 4),
      notes: assignRolledVoices(raw.notes),
      pedalEvents: raw.pedalEvents || [],
      dynamics: [],
      keySignature: { tonic: 'C', mode: 'major', sharps: 0, labelZh: 'C', labelEn: 'C' },
    });
  }

  const getActiveAt = (notes, beat) => {
    let lo = 0;
    let hi = notes.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (notes[mid].startBeat <= beat + 1e-6) lo = mid + 1;
      else hi = mid;
    }
    const out = [];
    for (let i = lo - 1; i >= 0; i--) {
      const n = notes[i];
      if (n.startBeat + n.durationBeats > beat + 1e-6) out.push(n);
      else if (beat - n.startBeat > 24) break;
    }
    return out;
  };

  const pickDangerBeats = (song) => {
    const notes = song.notes;
    const onsetSet = new Set();
    for (let i = 0; i < notes.length; i++) onsetSet.add(Math.round(notes[i].startBeat * 1000) / 1000);
    const allOnsets = Array.from(onsetSet).sort((a, b) => a - b);
    const step = Math.max(1, Math.floor(allOnsets.length / 80));
    let bestChordBeat = null, bestChordScore = -1;
    let bestCloseBeat = null, bestCloseGap = Infinity;
    let bestIdleBeat = null, bestIdleGap = Infinity;
    let ptr = 0;
    let lastLeftX = -2.0, lastRightX = 1.0;
    for (let oi = 0; oi < allOnsets.length; oi += step) {
      const b = allOnsets[oi] + 0.05;
      while (ptr < notes.length && notes[ptr].startBeat + notes[ptr].durationBeats <= b - 1e-6) ptr++;
      let lMin = Infinity, lMax = -Infinity, lCnt = 0;
      let rMin = Infinity, rMax = -Infinity, rCnt = 0;
      for (let j = ptr; j < notes.length && notes[j].startBeat <= b + 1e-6; j++) {
        const n = notes[j];
        if (n.startBeat + n.durationBeats <= b + 1e-6) continue;
        if (n.hand === 'left') {
          if (n.midi < lMin) lMin = n.midi;
          if (n.midi > lMax) lMax = n.midi;
          lCnt++;
        } else {
          if (n.midi < rMin) rMin = n.midi;
          if (n.midi > rMax) rMax = n.midi;
          rCnt++;
        }
      }
      if (lCnt > 0) lastLeftX = 0.5 * (getCachedKeySpec(lMin).x + getCachedKeySpec(lMax).x);
      if (rCnt > 0) lastRightX = 0.5 * (getCachedKeySpec(rMin).x + getCachedKeySpec(rMax).x);
      const lSpan = lCnt >= 2 ? lMax - lMin : 0;
      const rSpan = rCnt >= 2 ? rMax - rMin : 0;
      const chordScore = (lCnt >= 3 ? lSpan + 4 : lSpan) + (rCnt >= 3 ? rSpan + 4 : rSpan);
      if (chordScore > bestChordScore) { bestChordScore = chordScore; bestChordBeat = b; }
      if (lCnt > 0 && rCnt > 0) {
        const g = getCachedKeySpec(rMin).x - getCachedKeySpec(lMax).x;
        if (g >= -0.05 && g < bestCloseGap) { bestCloseGap = g; bestCloseBeat = b; }
      }
      if ((lCnt === 0 && rCnt > 0) || (rCnt === 0 && lCnt > 0)) {
        const g = Math.abs(lastRightX - lastLeftX);
        if (g < bestIdleGap) { bestIdleGap = g; bestIdleBeat = b; }
      }
    }
    const chosen = [];
    const add = (b) => { if (b !== null && !chosen.some((x) => Math.abs(x - b) < 0.25)) chosen.push(b); };
    if (song.id === 'beg-little-star') { add(110.2); add(110.46); }
    if (song.id === 'jingle-bells') add(126.0);
    if (song.id === 'happy-birthday') add(7.15);
    if (song.id === 'beg-rabbit') add(54.68);
    if (song.id === 'beg-white-dragon') add(9.1);
    if (song.id === 'etude-hanon-1') add(14.55);
    if (song.id === 'pop-famous-jj-jiangnan') { add(62.55); add(63.15); add(194.55); add(195.55); }
    if (song.id === 'ost-merry-christmas-mr-lawrence') add(16.1);
    if (song.id === 'ost-kiss-the-rain') add(13.85);
    if (song.id === 'pop-famous-guangliang-tonghua') add(139.55);
    if (song.id === 'ost-luv-letter') add(28.5);
    add(bestCloseBeat);
    add(bestChordBeat);
    add(bestIdleBeat);
    return { chosen: chosen.slice(0, 7), bestCloseBeat };
  };

  let totalProbes = 0;
  let palmJitterReversals = 0;
  let fingerJitterReversals = 0;
  let maxOscAmp = 0;
  let nonConvergingPausedFrames = 0;
  let idleHandEncroach = 0;
  let twoHandThumbCross = 0;
  let idleThumbStretch = 0;
  let idleSpanExcessive = 0;
  let idleThumbIntoActiveHand = 0;
  let idle25ClawCount = 0;
  let idle25MaxPipDeg = 0;
  let idle25MinTheta2Deg = 0;
  let badFingeringSmallIntervalOuter = 0;
  let badFingeringWeak34OnThird = 0;
  let badFingeringThumbOnBlack = 0;
  let badFingeringIdleSqueeze = 0;
  let sheetVsHandFingeringMismatch = 0;
  let hanonThumbGapKeys = null;
  let hanonLeftThumbX = null;
  let hanonRightThumbX = null;
  let hanonPassed = true;
  let liveTwoHand3DCollisions = 0;
  let liveTwoHandThumbCross = 0;
  let liveReattackWhiplash = 0;
  let maxLivePen = 0;
  const liveCollisionSamples = [];
  const liveWhiplashSamples = [];
  const tmpEulerLive = new T3.Euler();
  const tmpQuatLLive = new T3.Quaternion();
  const tmpQuatRLive = new T3.Quaternion();
  const tmpSphL = [new T3.Vector3(), new T3.Vector3(), new T3.Vector3()];
  const tmpSphR = [new T3.Vector3(), new T3.Vector3(), new T3.Vector3()];
  const measureLiveTwoHandCollision = () => {
    const L = hands.leftRig, R = hands.rightRig;
    if (!L.loaded || !R.loaded || !L.palmGroup.visible || !R.palmGroup.visible) return null;
    const isCross = L.hasActive && R.hasActive && L.activeMeanX > R.activeMeanX + 0.12;
    if (!isCross && R.palmCenter.x - L.palmCenter.x > 3.1) return null;
    let worstPen = 0;
    let desc = '';
    for (let i = 0; i < 5; i++) {
      const cL = L.chains[i];
      const rL = PHALANX_CAPSULE_R[cL.finger];
      for (let j = 0; j < 5; j++) {
        const cR = R.chains[j];
        const rR = PHALANX_CAPSULE_R[cR.finger];
        if (Math.abs(cL.lastTipWorld.x - cR.lastTipWorld.x) > 1.35 && Math.abs(cL.lastJ0World.x - cR.lastJ0World.x) > 1.35) {
          continue;
        }
        for (let sL = 0; sL < 3; sL++) {
          const a0 = sL === 0 ? cL.lastJ0World : sL === 1 ? cL.lastJ1World : cL.lastJ2World;
          const a1 = sL === 0 ? cL.lastJ1World : sL === 1 ? cL.lastJ2World : cL.lastTipWorld;
          for (let sR = 0; sR < 3; sR++) {
            const b0 = sR === 0 ? cR.lastJ0World : sR === 1 ? cR.lastJ1World : cR.lastJ2World;
            const b1 = sR === 0 ? cR.lastJ1World : sR === 1 ? cR.lastJ2World : cR.lastTipWorld;
            const pen = rL[sL] + rR[sR] - segSegDist3D(a0, a1, b0, b1);
            if (pen > worstPen) {
              worstPen = pen;
              desc = `Lf${cL.finger}(${cL.isActive ? 'A' : 'I'})-Rf${cR.finger}(${cR.isActive ? 'A' : 'I'})`;
            }
          }
        }
      }
    }
    tmpEulerLive.set(L.currentPitch, L.currentYaw, L.currentRoll, 'YXZ');
    tmpQuatLLive.setFromEuler(tmpEulerLive);
    tmpEulerLive.set(R.currentPitch, R.currentYaw, R.currentRoll, 'YXZ');
    tmpQuatRLive.setFromEuler(tmpEulerLive);
    for (let i = 0; i < PALM_COLLISION_SPHERES.length; i++) {
      const s = PALM_COLLISION_SPHERES[i];
      tmpSphL[i].set(s.x * L.sign * L.currentPalmSpreadX, s.y, s.z).applyQuaternion(tmpQuatLLive).add(L.palmCenter);
      tmpSphR[i].set(s.x * R.sign * R.currentPalmSpreadX, s.y, s.z).applyQuaternion(tmpQuatRLive).add(R.palmCenter);
    }
    for (let p = 0; p < PALM_COLLISION_SPHERES.length; p++) {
      const radL = PALM_COLLISION_SPHERES[p].r;
      const radR = PALM_COLLISION_SPHERES[p].r;
      for (let j = 0; j < 5; j++) {
        const cR = R.chains[j];
        const rR = PHALANX_CAPSULE_R[cR.finger];
        for (let sR = 0; sR < 3; sR++) {
          const b0 = sR === 0 ? cR.lastJ0World : sR === 1 ? cR.lastJ1World : cR.lastJ2World;
          const b1 = sR === 0 ? cR.lastJ1World : sR === 1 ? cR.lastJ2World : cR.lastTipWorld;
          const pen = radL + rR[sR] - pointSegDist3D(tmpSphL[p], b0, b1);
          if (pen > worstPen) { worstPen = pen; desc = `Lpalm-Rf${cR.finger}`; }
        }
        const cL = L.chains[j];
        const rL = PHALANX_CAPSULE_R[cL.finger];
        for (let sL = 0; sL < 3; sL++) {
          const a0 = sL === 0 ? cL.lastJ0World : sL === 1 ? cL.lastJ1World : cL.lastJ2World;
          const a1 = sL === 0 ? cL.lastJ1World : sL === 1 ? cL.lastJ2World : cL.lastTipWorld;
          const pen = radR + rL[sL] - pointSegDist3D(tmpSphR[p], a0, a1);
          if (pen > worstPen) { worstPen = pen; desc = `Rpalm-Lf${cL.finger}`; }
        }
      }
      for (let q = 0; q < PALM_COLLISION_SPHERES.length; q++) {
        const pen = radL + PALM_COLLISION_SPHERES[q].r - tmpSphL[p].distanceTo(tmpSphR[q]);
        if (pen > worstPen) { worstPen = pen; desc = 'Lpalm-Rpalm'; }
      }
    }
    return { worstPen, desc, isCross };
  };

  const prev = new Float64Array(36);
  const cur = new Float64Array(36);
  const lastDir = new Int8Array(36);
  const capturePose = (arr) => {
    const L = hands.leftRig, R = hands.rightRig;
    arr[0] = L.palmCenter.x; arr[1] = L.palmCenter.y; arr[2] = L.palmCenter.z;
    arr[3] = R.palmCenter.x; arr[4] = R.palmCenter.y; arr[5] = R.palmCenter.z;
    let k = 6;
    for (let i = 0; i < 5; i++) {
      const t = L.chains[i].lastTipWorld;
      arr[k++] = t.x; arr[k++] = t.y; arr[k++] = t.z;
    }
    for (let i = 0; i < 5; i++) {
      const t = R.chains[i].lastTipWorld;
      arr[k++] = t.x; arr[k++] = t.y; arr[k++] = t.z;
    }
  };

  for (const song of songs) {
    const bpm = song.bpm || 100;
    const initSnap = hands.contactSnapshot(
      { isPlaying: false, currentBeat: 0, currentSec: 0, effectiveBpm: bpm, activeNotes: [], pedalActive: false, progress: 0 },
      song,
      settings,
    );
    const sheetSong = sheetUsesPlanned ? planDisplaySongForHands(song, settings.handMode) : song;
    for (let i = 0; i < song.notes.length; i++) {
      if (sheetSong.notes[i].finger !== initSnap.displaySong.notes[i].finger) sheetVsHandFingeringMismatch++;
    }

    // Full pose fingering hygiene scan across every pose in this song
    for (const rig of [hands.leftRig, hands.rightRig]) {
      const poses = rig.poses;
      for (let pi = 0; pi < poses.length; pi++) {
        const pose = poses[pi];
        const ns = pose.notes;
        const prevPose = pi > 0 ? poses[pi - 1] : null;
        const nextPose = pi + 1 < poses.length ? poses[pi + 1] : null;
        const isHeld = (n) => !!prevPose && prevPose.notes.some((p) => p.id === n.id);

        if (ns.length === 2) {
          const semi = ns[1].midi - ns[0].midi;
          const loF = ns[0].finger < ns[1].finger ? ns[0].finger : ns[1].finger;
          const hiF = ns[0].finger > ns[1].finger ? ns[0].finger : ns[1].finger;
          const fresh = !isHeld(ns[0]) && !isHeld(ns[1]);
          if (semi >= 2 && semi <= 5 && loF === 1 && hiF === 5 && fresh) badFingeringSmallIntervalOuter++;
          if (semi >= 3 && semi <= 5 && fresh && ((loF === 3 && hiF === 4) || (loF === 4 && hiF === 5))) {
            badFingeringWeak34OnThird++;
          }
        }
        if (ns.length === 1 || (ns.length === 2 && ns[1].midi - ns[0].midi <= 4)) {
          const isWideLeap =
            ns.length === 1 &&
            ((prevPose && Math.abs(ns[0].midi - prevPose.notes[0].midi) >= 8) ||
              (nextPose && Math.abs(nextPose.notes[0].midi - ns[0].midi) >= 8));
          for (const n of ns) {
            if (!getCachedKeySpec(n.midi).isBlack || isHeld(n)) continue;
            if (n.finger === 1 || (n.finger === 5 && !isWideLeap)) {
              badFingeringThumbOnBlack++;
              break;
            }
          }
        }
        for (let k = 1; k < ns.length; k++) {
          const gapKeys = (getCachedKeySpec(ns[k].midi).x - getCachedKeySpec(ns[k - 1].midi).x) / WHITE_KEY_PITCH;
          if (gapKeys <= 2.5 && Math.abs(ns[k].finger - ns[k - 1].finger) >= 3) {
            badFingeringIdleSqueeze++;
            break;
          }
        }
      }
    }

    // Multi-frame 60Hz & 165Hz jitter, convergence, idle-yield, thumb-cross & idle-stretch probes
    const { chosen: beats, bestCloseBeat } = pickDangerBeats(song);
    for (const beat of beats) {
      const activeNotes = getActiveAt(song.notes, beat);
      const baseSnap = {
        isPlaying: false,
        currentBeat: beat,
        currentSec: (beat * 60) / bpm,
        effectiveBpm: bpm,
        activeNotes,
        pedalActive: false,
        progress: beat / Math.max(1, song.totalBeats),
      };
      const prevBeat = Math.max(0, beat - 0.6);
      const prevSnap = hands.contactSnapshot(
        { ...baseSnap, isPlaying: true, currentBeat: prevBeat, activeNotes: getActiveAt(song.notes, prevBeat) },
        song,
        settings,
      );
      hands.update(1 / 60, prevSnap, settings, kb, song.keySignature);
      const snap = hands.contactSnapshot(baseSnap, song, settings);
      // Settle paused approach for 20 frames @ 60Hz (~0.33s), then check steady-state jitter & convergence
      for (let w = 0; w < 20; w++) hands.update(1 / 60, snap, settings, kb, song.keySignature);

      for (const dt of [1 / 60, 1 / 165]) {
        totalProbes++;
        const nFrames = dt < 0.01 ? 45 : 25;
        lastDir.fill(0);
        hands.update(dt, snap, settings, kb, song.keySignature);
        capturePose(prev);
        for (let f = 0; f < nFrames; f++) {
          hands.update(dt, snap, settings, kb, song.keySignature);
          capturePose(cur);
          for (let c = 0; c < 36; c++) {
            const d = cur[c] - prev[c];
            const ad = Math.abs(d);
            const eps = c < 6 ? 5e-4 : 1e-3;
            if (ad > eps) {
              const dir = d > 0 ? 1 : -1;
              if (lastDir[c] !== 0 && dir !== lastDir[c]) {
                if (c < 6) palmJitterReversals++;
                else fingerJitterReversals++;
                if (ad > maxOscAmp) maxOscAmp = ad;
              }
              lastDir[c] = dir;
            }
            prev[c] = cur[c];
          }
        }
        if (!(hands.leftRig.lastSettled && hands.rightRig.lastSettled)) {
          nonConvergingPausedFrames++;
        }

        if (dt < 0.01) {
          const L = hands.leftRig, R = hands.rightRig;
          let lMaxActMidi = -Infinity;
          let rMinActMidi = Infinity;
          for (const n of L.activeNotes) if (n.midi > lMaxActMidi) lMaxActMidi = n.midi;
          for (const n of R.activeNotes) if (n.midi < rMinActMidi) rMinActMidi = n.midi;
          const isInterlocking = L.hasActive && R.hasActive && lMaxActMidi >= rMinActMidi;
          const isTrueCross =
            isInterlocking || (L.hasActive && R.hasActive && L.activeMeanX > R.activeMeanX + WHITE_KEY_PITCH * 0.5);
          if (!isTrueCross) {
            const lT = L.chains[0].lastTipWorld;
            const rT = R.chains[0].lastTipWorld;
            // Coplanar thumb X-crossing (excluding clean vertical over-under separation >= 0.22)
            if (rT.x - lT.x < -0.02 && Math.abs(rT.y - lT.y) < 0.22) {
              twoHandThumbCross++;
            }
            if ((L.hasActive && !R.hasActive) || (!L.hasActive && R.hasActive)) {
              const palmGapKeys = (R.palmCenter.x - L.palmCenter.x) / WHITE_KEY_PITCH;
              let lInner = L.chains[0].lastTipWorld.x;
              for (const c of L.chains) if (c.lastTipWorld.x > lInner) lInner = c.lastTipWorld.x;
              let rInner = R.chains[0].lastTipWorld.x;
              for (const c of R.chains) if (c.lastTipWorld.x < rInner) rInner = c.lastTipWorld.x;
              if ((palmGapKeys < 7.4 && rInner - lInner < 0.50) || rInner - lInner < 0.30) idleHandEncroach++;
            }
          }
          for (const [rig, other] of [[L, R], [R, L]]) {
            const t1 = rig.chains[0];
            const t5 = rig.chains[4];
            if (!t1.isActive) {
              if (Math.abs(t1.lastTipWorld.x - rig.palmCenter.x) / WHITE_KEY_PITCH > 4.5) idleThumbStretch++;
              if (!isTrueCross && other.hasActive) {
                let minD = Infinity;
                for (const oc of other.chains) {
                  if (!oc.isActive) continue;
                  const d = t1.lastTipWorld.distanceTo(oc.lastTipWorld);
                  if (d < minD) minD = d;
                }
                if (minD < 0.30) idleThumbIntoActiveHand++;
              }
            }
            if (!t1.isActive || !t5.isActive) {
              if (Math.abs(t5.lastTipWorld.x - t1.lastTipWorld.x) / WHITE_KEY_PITCH > 8.5) idleSpanExcessive++;
            }
            for (let fi = 1; fi < 5; fi++) {
              const ch = rig.chains[fi];
              if (ch.isActive || rig.upcomingByFinger[ch.finger]) continue;
              if (ch.lastPipBendDeg > idle25MaxPipDeg) idle25MaxPipDeg = ch.lastPipBendDeg;
              if (ch.lastTheta2Deg < idle25MinTheta2Deg) idle25MinTheta2Deg = ch.lastTheta2Deg;
              if (ch.lastPipBendDeg > 58 && ch.lastTheta2Deg < -65) idle25ClawCount++;
            }
          }
          if (song.id === 'etude-hanon-1' && Math.abs(beat - 14.55) < 0.05) {
            hanonLeftThumbX = +L.chains[0].lastTipWorld.x.toFixed(3);
            hanonRightThumbX = +R.chains[0].lastTipWorld.x.toFixed(3);
            hanonThumbGapKeys = +((R.chains[0].lastTipWorld.x - L.chains[0].lastTipWorld.x) / WHITE_KEY_PITCH).toFixed(2);
            // F3-F4 five-finger posture: idle thumbs must stay >= 2.0 white keys apart with zero crossing
            hanonPassed = hanonThumbGapKeys >= 2.0;
          }
        }
      }
    }

    // Live playback (isPlaying: true) 3D two-hand capsule penetration & coplanar thumb-cross audit
    const liveTargets = [];
    const addLiveTarget = (b) => {
      if (b !== null && !liveTargets.some((x) => Math.abs(x - b) < 0.25)) liveTargets.push(b);
    };
    addLiveTarget(bestCloseBeat);
    if (song.id === 'pop-famous-jj-jiangnan') { addLiveTarget(62.55); addLiveTarget(63.15); addLiveTarget(194.55); addLiveTarget(195.55); }
    if (song.id === 'ost-merry-christmas-mr-lawrence') addLiveTarget(16.1);
    if (song.id === 'ost-kiss-the-rain') addLiveTarget(13.85);
    if (song.id === 'pop-famous-guangliang-tonghua') addLiveTarget(139.55);
    if (song.id === 'ost-luv-letter') addLiveTarget(28.5);
    if (song.id === 'mxl-beethoven-symphony-5') { addLiveTarget(13.0); addLiveTarget(15.0); addLiveTarget(21.0); }
    const liveDt = 1 / 30;
    const totalBeatsSafe = Math.max(1, song.totalBeats);
    for (const targetBeat of liveTargets) {
      const targetSec = (targetBeat * 60) / bpm;
      const startSec = Math.max(0, targetSec - 0.30);
      hands.leftRig.collisionX = 0;
      hands.rightRig.collisionX = 0;
      hands.leftRig.idleYieldParkX = null;
      hands.rightRig.idleYieldParkX = null;
      let prevLiveL = null;
      let prevLiveR = null;
      let maxIyL = 0;
      let maxIyR = 0;
      for (let step = 0; step < 12; step++) {
        const curSec = startSec + step * liveDt;
        const curBeat = (curSec * bpm) / 60;
        const liveSnap = hands.contactSnapshot(
          {
            isPlaying: true,
            currentBeat: curBeat,
            currentSec: curSec,
            effectiveBpm: bpm,
            activeNotes: getActiveAt(song.notes, curBeat),
            pedalActive: false,
            progress: curBeat / totalBeatsSafe,
          },
          song,
          settings,
        );
        hands.update(liveDt, liveSnap, settings, kb, song.keySignature);
        const L = hands.leftRig;
        const R = hands.rightRig;
        if (L.idleYield > maxIyL) maxIyL = L.idleYield;
        if (R.idleYield > maxIyR) maxIyR = R.idleYield;
        const hit = measureLiveTwoHandCollision();
        const isCrossNow = hit
          ? hit.isCross
          : (L.hasActive && R.hasActive && L.activeMeanX > R.activeMeanX + 0.12);
        if (step >= 2 && prevLiveL && prevLiveR && !isCrossNow) {
          const checkSide = (handLabel, rig, other, prev, prevOther, maxIy) => {
            if (!rig.loaded || !rig.palmGroup.visible) return;
            if (maxIy >= 0.25) return;
            const dSmoothX = Math.abs(rig.smoothPalmCenter.x - prev.smoothX);
            const dPlanX = Math.abs(rig.plannedX - prev.plannedX);
            if (dSmoothX <= 0.20 || dPlanX >= 0.04) return;
            if (rig.hasActive === prev.hasActive) return;
            const rigMidis = new Set(rig.activeNotes.map((n) => n.midi));
            for (const m of prev.activeMidis) rigMidis.add(m);
            const nextPose = rig.poses?.[rig.poseIndex + 1];
            if (nextPose) for (const n of nextPose.notes) rigMidis.add(n.midi);
            let sharesKey = false;
            for (const n of other.activeNotes) {
              if (rigMidis.has(n.midi)) { sharesKey = true; break; }
            }
            if (!sharesKey) {
              for (const m of prevOther.activeMidis) {
                if (rigMidis.has(m)) { sharesKey = true; break; }
              }
            }
            if (sharesKey) return;
            liveReattackWhiplash++;
            if (liveWhiplashSamples.length < 10) {
              liveWhiplashSamples.push({
                songId: song.id,
                hand: handLabel,
                beat: +curBeat.toFixed(2),
                fromX: +prev.smoothX.toFixed(2),
                toX: +rig.smoothPalmCenter.x.toFixed(2),
                dPalmX: +dSmoothX.toFixed(2),
                dPlanX: +dPlanX.toFixed(3),
              });
            }
          };
          checkSide('L', L, R, prevLiveL, prevLiveR, maxIyL);
          checkSide('R', R, L, prevLiveR, prevLiveL, maxIyR);
        }
        prevLiveL = {
          smoothX: L.smoothPalmCenter.x,
          plannedX: L.plannedX,
          hasActive: L.hasActive,
          idleYield: L.idleYield,
          activeMidis: L.activeNotes.map((n) => n.midi),
        };
        prevLiveR = {
          smoothX: R.smoothPalmCenter.x,
          plannedX: R.plannedX,
          hasActive: R.hasActive,
          idleYield: R.idleYield,
          activeMidis: R.activeNotes.map((n) => n.midi),
        };
        if (!hit) continue;
        if (hit.worstPen > maxLivePen) maxLivePen = hit.worstPen;
        if (hit.worstPen > 0.025) {
          liveTwoHand3DCollisions++;
          if (liveCollisionSamples.length < 10) {
            liveCollisionSamples.push({
              songId: song.id,
              beat: +curBeat.toFixed(2),
              pen: +hit.worstPen.toFixed(3),
              desc: hit.desc,
            });
          }
        }
        if (!hit.isCross) {
          const lT = hands.leftRig.chains[0].lastTipWorld;
          const rT = hands.rightRig.chains[0].lastTipWorld;
          if (lT.x - rT.x > 0.02 && Math.abs(lT.y - rT.y) < 0.22) {
            liveTwoHandThumbCross++;
          }
        }
      }
    }
  }

  if (prevDoc === undefined) delete globalThis.document;
  const elapsedMs = Date.now() - t0;
  return {
    songsScanned: songs.length,
    totalProbes,
    elapsedMs,
    palmJitterReversals,
    fingerJitterReversals,
    maxOscAmp: +maxOscAmp.toFixed(4),
    nonConvergingPausedFrames,
    idleHandEncroach,
    twoHandThumbCross,
    idleThumbStretch,
    idleSpanExcessive,
    idleThumbIntoActiveHand,
    idle25ClawCount,
    idle25MaxPipDeg: +idle25MaxPipDeg.toFixed(1),
    idle25MinTheta2Deg: +idle25MinTheta2Deg.toFixed(1),
    badFingeringSmallIntervalOuter,
    badFingeringWeak34OnThird,
    badFingeringThumbOnBlack,
    badFingeringIdleSqueeze,
    sheetVsHandFingeringMismatch,
    hanonThumbGapKeys,
    hanonLeftThumbX,
    hanonRightThumbX,
    hanonPassed,
    liveTwoHand3DCollisions,
    liveTwoHandThumbCross,
    liveReattackWhiplash,
    maxLivePen: +maxLivePen.toFixed(3),
    liveCollisionSamples,
    liveWhiplashSamples,
    passed:
      palmJitterReversals === 0 &&
      fingerJitterReversals === 0 &&
      nonConvergingPausedFrames === 0 &&
      idleHandEncroach === 0 &&
      twoHandThumbCross <= 15 &&
      idleThumbStretch <= 10 &&
      idleSpanExcessive === 0 &&
      idleThumbIntoActiveHand <= 65 &&
      idle25ClawCount === 0 &&
      badFingeringSmallIntervalOuter === 0 &&
      badFingeringWeak34OnThird <= 50 &&
      badFingeringIdleSqueeze <= 5 &&
      sheetVsHandFingeringMismatch === 0 &&
      liveTwoHand3DCollisions === 0 &&
      liveReattackWhiplash === 0 &&
      hanonPassed,
  };
}

// ---------------------------------------------------------------------------
// Live Playwright WebGL runtime probe (`--live`)
// ---------------------------------------------------------------------------
const LIVE_TARGETS = [
  { id: 'beg-little-star', label: 'beg-little-star 01:09 (小星星 idle yield & jitter)', beat: 110.46, fallbackTotalBeats: 159.938, extraBeats: [110.2], checkJitter: true },
  { id: 'jingle-bells', label: 'jingle-bells 01:03 (铃儿响叮当 ring finger jitter)', beat: 126.0, fallbackTotalBeats: 128.0, extraBeats: [], checkJitter: true },
  { id: 'happy-birthday', label: 'happy-birthday 00:04 (生日快乐 idle thumb cross)', beat: 7.15, fallbackTotalBeats: 52.0, extraBeats: [], checkJitter: true },
  { id: 'beg-rabbit', label: 'beg-rabbit 00:43 (小兔子乖乖 idle thumb stretch)', beat: 54.68, fallbackTotalBeats: 110.954, extraBeats: [], checkJitter: true },
  { id: 'beg-white-dragon', label: 'beg-white-dragon 00:05 (白龙马 C#4+E4 2-4 fingering)', beat: 9.1, fallbackTotalBeats: 203.533, extraBeats: [], checkJitter: true },
  { id: 'etude-hanon-1', label: 'etude-hanon-1 00:09 (哈农第1首 five-finger thumb gap)', beat: 14.55, fallbackTotalBeats: 61.0, extraBeats: [], checkJitter: true },
  { id: 'pop-famous-jj-jiangnan', label: 'pop-famous-jj-jiangnan 00:33 (江南 m16/m49 two-hand thumb clearance)', beat: 63.15, fallbackTotalBeats: 432.0, extraBeats: [62.55, 194.55, 195.55] },
  { id: 'beg-donkey', label: 'beg-donkey 00:05 (M2B3, orig Gb2 ghost)', beat: 8.1, fallbackTotalBeats: 254.848, extraBeats: [8.848, 9.5] },
  { id: 'qing-ming-yu-shang', label: 'qing-ming-yu-shang M9 (清明雨上)', beat: 33.0, fallbackTotalBeats: 261.0, extraBeats: [34.0, 35.0] },
  { id: 'cong-cong-na-nian', label: 'cong-cong-na-nian M9 (匆匆那年)', beat: 32.0, fallbackTotalBeats: 536.0, extraBeats: [33.0, 34.0] },
  { id: 'pop-eason-fushishanxia', label: 'pop-eason-fushishanxia (富士山下)', beat: 96.0, fallbackTotalBeats: 430.0, extraBeats: [100.0, 108.0] },
  { id: 'la-campanella', scoreId: 'mxl-la-campanella', label: 'la-campanella / mxl-la-campanella (钟)', beat: 64.0, fallbackTotalBeats: 447.0, extraBeats: [80.0, 120.0] },
  { id: 'ost-luv-letter', label: 'ost-luv-letter M8 (Luv Letter 00:20/00:21)', beat: 28.5, fallbackTotalBeats: 320.0, extraBeats: [29.5, 32.5] },
  { id: 'ost-cornfield-chase', label: 'ost-cornfield-chase (Interstellar held-note span b=19/63/147)', beat: 19.0, fallbackTotalBeats: 190.5, extraBeats: [63.25, 109.5, 147.0] },
  {
    id: 'ost-croatian-rhapsody',
    label: 'ost-croatian-rhapsody (00:14 clearance, 00:48 G#2-B2-E3, 01:37 Am/C C2-E2-A2)',
    beat: 16.17,
    fallbackTotalBeats: 332.0,
    extraBeats: [16.42, 17.42, 17.67, 23.15, 24.17, 24.3, 25.67, 77.05, 155.05, 155.55],
    minRightMidi: 56,
    requiredTipsByBeat: {
      '24.3': [
        { hand: 'left', midi: 33, finger: 5 },
        { hand: 'left', midi: 40, finger: 2 },
        { hand: 'left', midi: 45, finger: 1 },
      ],
      '77.05': [
        { hand: 'left', midi: 44, finger: 5 },
        { hand: 'left', midi: 47, finger: 3 },
        { hand: 'left', midi: 52, finger: 1 },
      ],
      '155.05': [
        { hand: 'left', midi: 36, finger: 5 },
        { hand: 'left', midi: 40, finger: 3 },
        { hand: 'left', midi: 45, finger: 1 },
      ],
    },
  },
  {
    id: 'beg-auld-lang-syne',
    label: 'beg-auld-lang-syne (Auld Lang Syne b=12.0 no finger cross)',
    beat: 12.0,
    fallbackTotalBeats: 64.0,
    extraBeats: [16.0],
  },
  {
    id: 'cls-ty-february',
    label: 'cls-ty-february (Tchaikovsky February b=102.0 black-key alley & two-hand)',
    beat: 102.0,
    fallbackTotalBeats: 360.0,
    extraBeats: [331.0],
  },
  {
    id: 'cls-rav-scarbo',
    label: 'cls-rav-scarbo (Ravel Scarbo b=6.0 two-hand crossing)',
    beat: 6.0,
    fallbackTotalBeats: 940.0,
    extraBeats: [12.0],
  },
  {
    id: 'ost-a-comme-amour',
    label: 'ost-a-comme-amour (A Comme Amour no-resurrection b=9.5/10.5/17.5)',
    beat: 9.5,
    fallbackTotalBeats: 212.0,
    extraBeats: [10.5, 17.5],
  },
  {
    id: 'cls-pathetique-1',
    label: 'cls-pathetique-1 (Pathetique No.8 Mvt.1 no-teleport b=20/40/60)',
    beat: 20.0,
    fallbackTotalBeats: 620.0,
    extraBeats: [40.0, 60.0],
  },
  {
    id: 'beg-jasmine',
    label: 'beg-jasmine (茉莉花 rolled chord b=148.88..149.08)',
    beat: 148.88,
    fallbackTotalBeats: 152.625,
    extraBeats: [148.95, 149.08],
  },
  {
    id: 'beg-farewell',
    label: 'beg-farewell (送别 rolled chords b=64.08/94.25)',
    beat: 64.08,
    fallbackTotalBeats: 128.0,
    extraBeats: [64.22, 94.26],
  },
  {
    id: 'cls-alb-se1',
    label: 'cls-alb-se1 (Granada rolled arpeggio b=0.08..0.22)',
    beat: 0.08,
    fallbackTotalBeats: 280.0,
    extraBeats: [0.15, 0.22],
  },
  {
    id: 'clair-de-lune',
    scoreId: 'mxl-clair-de-lune',
    label: 'clair-de-lune (dense black-key clearance b=20.0)',
    beat: 20.0,
    fallbackTotalBeats: 324.0021,
    extraBeats: [24.0],
  },
];

function loadSlugMap() {
  // Routes are `/song/<slug>`; map score ids to slugs from src/data/songSlugs.ts.
  const map = {};
  try {
    const src = readText('src/data/songSlugs.ts');
    const re = /"([a-z0-9-]+)"\s*:\s*"([a-z0-9-]+)"/g;
    let m;
    while ((m = re.exec(src)) !== null) map[m[1]] = m[2];
  } catch {
    // ignore: fall back to raw ids
  }
  return map;
}

function readTotalBeats(songId, fallback) {
  try {
    const d = JSON.parse(fs.readFileSync(path.join(ROOT, `public/scores/${songId}.json`), 'utf8'));
    if (Number.isFinite(d.totalBeats) && d.totalBeats > 0) return d.totalBeats;
  } catch {
    // ignore
  }
  return fallback;
}

function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(url, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) {
          resolve();
        } else if (Date.now() - start > timeoutMs) {
          reject(new Error(`Server returned HTTP ${res.statusCode}`));
        } else {
          setTimeout(attempt, 250);
        }
      });
      req.on('error', () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Timed out waiting for ${url}`));
        } else {
          setTimeout(attempt, 250);
        }
      });
    };
    attempt();
  });
}

function findPythonWithPlaywright() {
  const candidates = ['C:\\dlcv\\python.exe', 'python', 'python3'];
  for (const cmd of candidates) {
    const r = spawnSync(cmd, ['-c', 'import playwright; print("OK")'], { encoding: 'utf8' });
    if (r.status === 0 && (r.stdout || '').includes('OK')) return cmd;
  }
  return null;
}

async function runLiveProbe() {
  const distIndex = path.join(ROOT, 'dist/index.html');
  if (!fs.existsSync(distIndex)) {
    throw new Error('dist/index.html missing — run `npm run build` before `--live`');
  }

  const pyExe = findPythonWithPlaywright();
  if (!pyExe) {
    throw new Error('Playwright Python runtime not found (expected C:\\dlcv\\python.exe or python with playwright)');
  }

  const port = 4179;
  const baseUrl = `http://127.0.0.1:${port}`;
  const isWin = process.platform === 'win32';
  const server = spawn(
    isWin ? 'cmd.exe' : 'npx',
    isWin
      ? ['/c', 'npx', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort']
      : ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] },
  );

  try {
    await waitForServer(baseUrl, 20000);
    const slugMap = loadSlugMap();
    const targets = LIVE_TARGETS.map((t) => {
      const scoreId = t.scoreId ?? t.id;
      return {
        ...t,
        slug: slugMap[scoreId] ?? t.id,
        totalBeats: readTotalBeats(scoreId, t.fallbackTotalBeats),
      };
    });

    const pyScript = `
import json, sys, time
from playwright.sync_api import sync_playwright

base_url = sys.argv[1]
targets = json.loads(sys.argv[2])
max_err_limit = float(sys.argv[3])

results = []
console_errors = []
failed_requests = []

with sync_playwright() as p:
    browser = p.chromium.launch(
        headless=True,
        args=[
            '--autoplay-policy=no-user-gesture-required',
            '--mute-audio',
            '--use-gl=angle',
            '--use-angle=swiftshader',
            '--enable-unsafe-swiftshader',
            '--ignore-gpu-blocklist',
            '--no-sandbox',
        ],
    )
    context = browser.new_context(viewport={'width': 1440, 'height': 900})
    page = context.new_page()
    page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
    page.on('requestfailed', lambda r: failed_requests.append(f'{r.url}: {r.failure}'))

    for t in targets:
        url = f"{base_url}/song/{t.get('slug', t['id'])}"
        print(f"[live] checking {t['id']} -> {url}", file=sys.stderr, flush=True)
        page.goto(url, wait_until='domcontentloaded', timeout=30000)
        page.wait_for_function("typeof window.__PIANOVIS_AUDIT__ === 'function'", polling=250, timeout=30000)
        # Wait for GLB hands to finish loading & slider to render
        page.wait_for_selector('[role="slider"]', timeout=20000)
        time.sleep(1.0)

        # Pause playback so hands & keyboard settle exactly at the requested beat
        play_btn = page.locator('.btn-play').first
        if play_btn.count() > 0:
            aria = (play_btn.get_attribute('aria-label') or '').lower()
            if '暂停' in aria or 'pause' in aria:
                play_btn.click()
                time.sleep(0.2)

        beats = [t['beat']] + t.get('extraBeats', [])
        song_entry = {'id': t['id'], 'label': t['label'], 'samples': [], 'ghostKeys': 0, 'maxErrKeys': 0.0, 'totalTips': 0, 'passed': True}

        slider = page.locator('[role="slider"]').first
        box = slider.bounding_box()
        if not box:
            song_entry['passed'] = False
            song_entry['error'] = 'progress slider missing'
            results.append(song_entry)
            continue

        for beat in beats:
            ratio = max(0.0, min(1.0, float(beat) / float(t['totalBeats'])))
            x = box['x'] + box['width'] * ratio
            y = box['y'] + box['height'] * 0.5
            page.mouse.click(x, y)
            # Let hands + keyboard settle cleanly (paused state)
            time.sleep(0.6)
            page.evaluate("""() => new Promise(res => {
                let n = 0;
                function step() {
                    if (++n >= 24) return res();
                    requestAnimationFrame(step);
                }
                requestAnimationFrame(step);
            })""")
            audit = page.evaluate("() => window.__PIANOVIS_AUDIT__()")
            if not audit:
                song_entry['passed'] = False
                song_entry['samples'].append({'beat': beat, 'error': 'audit returned null'})
                continue

            lit_keys = audit.get('litScoreKeys', [])
            tips = audit.get('activeFingertips', [])
            lit_set = set((k.get('hand'), k.get('midi')) for k in lit_keys)
            tip_set = set((tp.get('hand'), tp.get('midi')) for tp in tips)
            ghosts = sorted(list(lit_set - tip_set))
            extra_tips = sorted(list(tip_set - lit_set))
            sample_max_err = max([float(tp.get('errKeys', 0.0)) for tp in tips], default=0.0)
            worst_tip = max(tips, key=lambda tp: float(tp.get('errKeys', 0.0)), default=None)
            dip_hyper = [
                {'hand': tp.get('hand'), 'finger': tp.get('finger'), 'midi': tp.get('midi'), 'dip': round(float(tp.get('dipBendDeg', 0.0)), 1)}
                for tp in tips
                if tp.get('dipBendDeg') is not None and float(tp.get('dipBendDeg', 0.0)) < -0.5
            ]
            max_pip = max([float(tp.get('pipBendDeg', 0.0)) for tp in tips if tp.get('pipBendDeg') is not None], default=0.0)
            min_dip = min([float(tp.get('dipBendDeg', 0.0)) for tp in tips if tp.get('dipBendDeg') is not None], default=0.0)
            min_right_midi = t.get('minRightMidi')
            right_low_violations = [
                int(tp.get('midi'))
                for tp in tips
                if tp.get('hand') == 'right' and min_right_midi is not None and int(tp.get('midi', 999)) < int(min_right_midi)
            ]
            req_map = t.get('requiredTipsByBeat') or {}
            req_list = req_map.get(str(beat), [])
            missing_required = []
            for req in req_list:
                matched = any(
                    tp.get('hand') == req['hand']
                    and int(tp.get('midi', -1)) == int(req['midi'])
                    and (req.get('finger') is None or int(tp.get('finger', -1)) == int(req['finger']))
                    for tp in tips
                )
                if not matched:
                    missing_required.append(req)

            clearance = audit.get('clearance') or {}
            clip_issues = []
            for k in ('idleTipWhiteClip', 'idleTipBlackClip', 'idleJointClip', 'activeDeepClip', 'palmUndersideClip'):
                v = int(clearance.get(k, 0))
                if v > 0:
                    clip_issues.append(f'{k}={v}')

            biomech = audit.get('biomechanics') or {}
            biomech_issues = []
            for k in (
                'nonThumbOrderInversion',
                'thumbFingerIllegalCross',
                'fingerCapsuleSelfIntersect',
                'sameKeyMultiFinger',
                'excessiveMcpSplay',
                'palmOverStretch',
                'twoHandCollision',
                'activeBlackKeySideClip',
                'activeFloat',
            ):
                v = int(biomech.get(k, 0))
                if v > 0:
                    biomech_issues.append(f'{k}={v}')

            jitter_issues = []
            if t.get('checkJitter'):
                k_samples = page.evaluate("""() => new Promise(res => {
                    const out = [];
                    let n = 0;
                    function step() {
                        const a = window.__PIANOVIS_AUDIT__();
                        if (a && a.kinematics) out.push(a.kinematics);
                        if (++n >= 16) return res(out);
                        requestAnimationFrame(step);
                    }
                    requestAnimationFrame(step);
                })""")
                if k_samples:
                    last_k = k_samples[-1]
                    if not (last_k.get('leftSettled') and last_k.get('rightSettled')):
                        jitter_issues.append(f"unsettled(L={last_k.get('leftSettled')},R={last_k.get('rightSettled')})")
                    max_delta = 0.0
                    for idx in range(1, len(k_samples)):
                        a, b = k_samples[idx - 1], k_samples[idx]
                        for pk in ('leftPalm', 'rightPalm'):
                            pa, pb = a.get(pk) or [0, 0, 0], b.get(pk) or [0, 0, 0]
                            for c in range(3):
                                d = abs(float(pb[c]) - float(pa[c]))
                                if d > max_delta:
                                    max_delta = d
                        ta, tb = a.get('tips') or [], b.get('tips') or []
                        for ti in range(min(len(ta), len(tb))):
                            for ax in ('x', 'y', 'z'):
                                d = abs(float(tb[ti].get(ax, 0)) - float(ta[ti].get(ax, 0)))
                                if d > max_delta:
                                    max_delta = d
                    if max_delta > 0.004:
                        jitter_issues.append(f"liveJitterDelta={round(max_delta, 4)}")

            song_entry['ghostKeys'] += len(ghosts) + len(extra_tips)
            song_entry['totalTips'] += len(tips)
            if sample_max_err > song_entry['maxErrKeys']:
                song_entry['maxErrKeys'] = sample_max_err
            if len(ghosts) > 0 or len(extra_tips) > 0 or sample_max_err >= max_err_limit or len(right_low_violations) > 0 or len(missing_required) > 0 or len(dip_hyper) > 0 or len(clip_issues) > 0 or len(biomech_issues) > 0 or len(jitter_issues) > 0:
                song_entry['passed'] = False

            song_entry['samples'].append({
                'beat': beat,
                'litCount': len(lit_keys),
                'tipCount': len(tips),
                'ghosts': ghosts,
                'extraTips': extra_tips,
                'rightLowViolations': right_low_violations,
                'missingRequired': missing_required,
                'dipHyper': dip_hyper,
                'clipIssues': clip_issues,
                'biomechIssues': biomech_issues,
                'jitterIssues': jitter_issues,
                'maxPipDeg': round(max_pip, 1),
                'minDipDeg': round(min_dip, 1),
                'maxErrKeys': round(sample_max_err, 4),
                'worstTip': {
                    'hand': worst_tip.get('hand'),
                    'finger': worst_tip.get('finger'),
                    'midi': worst_tip.get('midi'),
                    'errKeys': round(float(worst_tip.get('errKeys', 0.0)), 4),
                    'isBlack': worst_tip.get('isBlack'),
                } if worst_tip else None,
            })

        results.append(song_entry)

    browser.close()

print(json.dumps({
    'results': results,
    'consoleErrors': console_errors,
    'failedRequests': failed_requests,
    'passed': all(r['passed'] for r in results) and len(console_errors) == 0,
}))
`;

    const proc = spawnSync(
      pyExe,
      ['-c', pyScript, baseUrl, JSON.stringify(targets), String(LIVE_MAX_ERR_KEYS)],
      { cwd: ROOT, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024, timeout: 180000 },
    );

    if (proc.status !== 0) {
      throw new Error(`Playwright probe failed (exit ${proc.status}):\n${proc.stderr || proc.stdout}`);
    }
    const lastLine = proc.stdout.trim().split('\n').pop();
    return JSON.parse(lastLine);
  } finally {
    if (process.platform === 'win32' && server.pid) {
      spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      server.kill('SIGTERM');
    }
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const C = loadLiveConstants();
  const keySpecs = buildKeySpecs(C);
  const leftRig = parseHandGLB('public/models/hands/left.glb', 'left');
  const rightRig = parseHandGLB('public/models/hands/right.glb', 'right');
  const bpmMap = loadSongBpmMap();

  let offline = null;
  let multiframe = null;
  let live = null;

  if (!FLAG_JSON) {
    console.log('=== PianoVis Hand-Key Alignment & Temporal Auditor ===');
    console.log(
      `[config] MAX_HAND_SPAN=${C.MAX_HAND_SPAN_SEMITONES}, HAND_SCALE=${C.HAND_SCALE}, ` +
        `sharedHandReachWired=${C.sharedHandReachWired}, planHandsPrunesReleased=${C.planHandsPrunesReleased}, ` +
        `palmZ=+${C.PALM_BASE_Z_OFFSET}, wideShiftZ=${C.WIDE_SHIFT_Z}, ` +
        `spreadGain=${C.WIDE_SPREAD_GAIN}, blackShiftZ=(wide:${C.BLACK_SHIFT_WIDE_Z}, thumb:${C.BLACK_SHIFT_THUMB_Z}, def:${C.BLACK_SHIFT_Z})`,
    );
    const fmtLen = (rig) =>
      rig.chains.map((c) => `f${c.finger}:${(c.totalLen * C.HAND_SCALE).toFixed(2)}`).join(' ');
    console.log(`[glb]    left  totalLen(scene): ${fmtLen(leftRig)}`);
    console.log(`[glb]    right totalLen(scene): ${fmtLen(rightRig)}`);
  }

  if (RUN_OFFLINE) {
    offline = runOfflineScan(C, keySpecs, leftRig, rightRig, bpmMap);
    if (!FLAG_JSON) {
      console.log('\n--- Offline Full-Catalog Kinematic & Temporal Scan ---');
      console.log(`Scores scanned              : ${offline.scoreCount} (${offline.elapsedMs} ms)`);
      console.log(`Active frames (start+end)   : ${offline.totalFrames}`);
      console.log(`Active fingertips           : ${offline.totalCheckedTips}`);
      console.log(`Idle fingers scanned        : ${offline.totalIdleFingers}`);
      console.log(`Active hands scanned        : ${offline.totalCheckedHands}`);
      console.log(`Idle tip white-key clips    : ${offline.totalIdleTipWhiteClip} (maxPen=${offline.maxIdleTipWhitePen})`);
      console.log(`Idle tip black-key clips    : ${offline.totalIdleTipBlackClip} (maxPen=${offline.maxIdleTipBlackPen})`);
      console.log(`Idle joint (j1/j2) clips    : ${offline.totalIdleJointClip} (maxPen=${offline.maxIdleJointPen})`);
      console.log(`Active tip deep clips       : ${offline.totalActiveDeepClip} (maxPen=${offline.maxActiveDeepPen})`);
      console.log(`Palm underside clips        : ${offline.totalPalmUndersideClip} (maxPen=${offline.maxPalmUndersidePen})`);
      console.log(`Ghost lit keys              : ${offline.totalGhostKeys}`);
      console.log(`Partial chord drops         : ${offline.totalPartialChordDrops}`);
      console.log(`Rolled chord premature drops: ${offline.totalRolledChordDrops}`);
      console.log(`Finger conflicts            : ${offline.totalFingerConflicts}`);
      console.log(`Finger inversions           : ${offline.totalFingerInversions}`);
      console.log(`Out-of-bounds X (>0.3)      : ${offline.totalOutOfBoundsX}`);
      console.log(`Out-of-bounds black Z       : ${offline.totalOutOfBoundsBlackZ}`);
      console.log(`Out-of-bounds white Z       : ${offline.totalOutOfBoundsWhiteZ}`);
      console.log(`Clamped IK reach            : ${offline.totalClampedReach} (info)`);
      const bm = offline.biomechanics;
      console.log('\n--- 5-Category / 14-Check Biomechanics Scorecard ---');
      console.log(`[1.1] nonThumbOrderInversion     : ${bm.nonThumbOrderInversion}`);
      console.log(`[1.2] thumbFingerIllegalCross    : ${bm.thumbFingerIllegalCross}`);
      console.log(`[1.3] fingerCapsuleSelfIntersect : ${bm.fingerCapsuleSelfIntersect} (maxPen=${bm.maxCapsuleSelfPen})`);
      console.log(`[1.4] sameKeyMultiFinger/crowd   : sameKey=${bm.sameKeyMultiFinger}, crowding=${bm.tipLateralCrowding}`);
      console.log(`[1.5] unnaturalAdjacentFingering : ${bm.unnaturalAdjacentFingering}`);
      console.log(`[2.1] excessiveMcpSplay          : ${bm.excessiveMcpSplay} (maxByF=${JSON.stringify(bm.maxSplayByFinger)})`);
      console.log(`[2.2] sagittalPosture            : PIP>75=${offline.posture.pipOver75Count}, DIP<0=${offline.posture.dipHyperextensionCount}, theta0Bad=${bm.theta0AnomalyCount} [${bm.minTheta0Deg}°,${bm.maxTheta0Deg}°], boneDistort=${bm.boneLenDistortionCount} (max=${bm.maxBoneDistortionPct}%)`);
      console.log(`[2.3] palmOverStretch            : ${bm.palmOverStretch} (maxSpreadX=${bm.maxSpreadX})`);
      console.log(`[3.1] twoHandCollision           : ${bm.twoHandCollision} (maxPen=${bm.maxTwoHandPen})`);
      console.log(`[4.1] PR#49 keySurfaceClearance  : idleW=${offline.totalIdleTipWhiteClip}, idleB=${offline.totalIdleTipBlackClip}, idleJ=${offline.totalIdleJointClip}, activeDeep=${offline.totalActiveDeepClip}, palm=${offline.totalPalmUndersideClip}`);
      console.log(`[4.2] activeBlackKeySideClip     : ${bm.activeBlackKeySideClip} (maxPen=${bm.maxBlackSideClipPen})`);
      console.log(`[4.3] activeKeyBoundsAndFloat    : oobX=${offline.totalOutOfBoundsX}, oobBlkZ=${offline.totalOutOfBoundsBlackZ}, oobWhtZ=${offline.totalOutOfBoundsWhiteZ}, float=${bm.activeFloat} (max=${bm.maxActiveFloat})`);
      console.log(`[5.1] legacyTemporalAndReach     : ghost=${offline.totalGhostKeys}, teleport=${offline.totalTeleportVelocitySpikes}, res=${offline.totalNoteResurrections}, swap=${offline.totalMidSustainHandSwaps}, boom=${offline.totalBoomerangJumps}, rollDrop=${offline.totalRolledChordDrops}, rollSwap=${offline.totalMidRollFingerSwaps}, wf=${offline.totalRolledWaterfallDefects}, maxErr=${offline.maxErrKeys}`);
      console.log(`[5.2] upcomingPrepCross          : ${bm.upcomingPrepCross}`);
      console.log(`Runtime frames evaluated         : ${bm.runtimeSamples}`);
      console.log(`Cross-hand rescues (total)  : ${offline.totalCrossHandRescues} (maxJump=${offline.maxRescueJumpSemitones}st)`);
      console.log(`Unreasonable rescues        : ${offline.totalUnreasonableRescues}`);
      console.log(`Note resurrections          : ${offline.totalNoteResurrections}`);
      console.log(`Mid-sustain hand swaps      : ${offline.totalMidSustainHandSwaps}`);
      console.log(`Boomerang jumps (<=0.6s)    : ${offline.totalBoomerangJumps}`);
      console.log(`Teleport/velocity spikes    : ${offline.totalTeleportVelocitySpikes} (maxSolverVel=${offline.maxSolverPalmVelKeysPerSec} keys/s)`);
      console.log(`Excessive active spans      : ${offline.totalExcessiveSpans}`);
      console.log(`Reassigned roll notes       : ${offline.reassignedRollNotes}`);
      console.log(`Rolled chords scanned       : ${offline.totalRolledChords}`);
      console.log(`Mid-roll finger swaps       : ${offline.totalMidRollFingerSwaps} (all <=0.14b sliding overlaps: ${offline.totalTightOverlapSwapsInfo})`);
      console.log(`Rolled waterfall defects    : ${offline.totalRolledWaterfallDefects}`);
      console.log(
        `Posture PIP bend (deg)      : median=${offline.posture.pipMedianDeg}°, p95=${offline.posture.pipP95Deg}°, max=${offline.posture.pipMaxDeg}°, >75°=${offline.posture.pipOver75Count} (${offline.posture.pipOver75Pct}%)`,
      );
      console.log(
        `Posture DIP bend (deg)      : median=${offline.posture.dipMedianDeg}°, p95=${offline.posture.dipP95Deg}°, min=${offline.posture.dipMinDeg}°, hyperext(<0°)=${offline.posture.dipHyperextensionCount}`,
      );
      console.log(
        `Posture distal angle (deg)  : nonThumb median=${offline.posture.nonThumbDistalMedianDeg}° (p95=${offline.posture.nonThumbDistalP95Deg}°), thumb median=${offline.posture.thumbDistalMedianDeg}°`,
      );
      console.log(
        `Error (keys)                : mean=${offline.meanErrKeys}, p95=${offline.p95ErrKeys}, p99=${offline.p99ErrKeys}, max=${offline.maxErrKeys}`,
      );
      console.log(`Affected songs              : ${offline.badSongCount}`);

      if (offline.midRollSwapSamples.length > 0) {
        console.log('\nMid-Roll Finger Swap Samples (first 10):');
        for (const sw of offline.midRollSwapSamples) {
          console.log(`  ${sw.songId} [${sw.hand}] b=${sw.beatA}->${sw.beatB} midi=${sw.midi} f${sw.fingerA}->f${sw.fingerB}`);
        }
      }
      if (offline.rolledWaterfallSamples.length > 0) {
        console.log('\nRolled Chord Waterfall Defect Samples (first 10):');
        for (const wf of offline.rolledWaterfallSamples) {
          console.log(`  ${wf.songId} [${wf.hand}] b=${wf.beat} midis=${JSON.stringify(wf.midis)} wf=${JSON.stringify(wf.wfFingers)} peak=${JSON.stringify(wf.peakFingers)}`);
        }
      }

      if (offline.unreasonableRescueSamples.length > 0) {
        console.log('\nUnreasonable Cross-Hand Rescue Samples (first 10):');
        for (const r of offline.unreasonableRescueSamples) {
          console.log(`  ${r.songId} @ beat ${r.beat} (${r.sec}s) ${r.dir} midi=${r.midi} [${r.reasons}] prevDst=${r.prevDstMidi} jump=${r.jumpSt}st`);
        }
      }
      if (offline.boomerangSamples.length > 0) {
        console.log('\nBoomerang Jump Samples (first 10):');
        for (const b of offline.boomerangSamples) {
          console.log(`  ${b.songId} [${b.hand}] b=${b.beatA}->${b.beatB}(${b.secB}s)->${b.beatC} dt=${b.dtSec}s jump=${b.jumpSt}st [${b.cause}] ${JSON.stringify(b.midisA)}->${JSON.stringify(b.midisB)}->${JSON.stringify(b.midisC)}`);
        }
      }
      if (offline.teleportSamples.length > 0) {
        console.log('\nTeleport / Velocity Spike Samples (first 10):');
        for (const tp of offline.teleportSamples) {
          console.log(`  ${tp.songId} [${tp.hand}] b=${tp.beatA}->${tp.beatB}(${tp.secB}s) dt=${tp.dtSec}s jump=${tp.jumpSt}st vel=${tp.velKeysPerSec}k/s [${tp.cause}] ${JSON.stringify(tp.midisA)}->${JSON.stringify(tp.midisB)}`);
        }
      }
      if (offline.resurrectionSamples.length > 0) {
        console.log('\nNote Resurrection Samples (first 10):');
        for (const rs of offline.resurrectionSamples) {
          console.log(`  ${rs.songId} @ beat ${rs.beat} (${rs.sec}s) [${rs.hand}] midis=${JSON.stringify(rs.midis)}`);
        }
      }
      if (offline.spanSamples.length > 0) {
        console.log('\nExcessive Active Span Samples (first 10):');
        for (const sp of offline.spanSamples) {
          console.log(`  ${sp.songId} @ beat ${sp.beat} (${sp.sec}s) [${sp.hand}] poly=${sp.poly} span=${sp.span}st midis=${JSON.stringify(sp.midis)}`);
        }
      }
      if (offline.topTemporalOffenders.length > 0) {
        console.log('\nTop Temporal Offender Songs:');
        for (const o of offline.topTemporalOffenders) {
          console.log(`  ${o.songId}: unreasonableRescues=${o.unreasonableRescues}, resurrections=${o.resurrections}, handSwaps=${o.handSwaps}, boomerangs=${o.boomerangs}, teleports=${o.teleports}, excessSpans=${o.excessSpans}`);
        }
      }
      if (offline.ghostSamples.length > 0) {
        console.log('\nGhost Lit Key Samples (first 10):');
        for (const g of offline.ghostSamples) {
          console.log(`  ${g.songId} @ beat ${g.beat} [${g.hand}] midi=${g.midi} (lit span ${g.span})`);
        }
      }
      if (offline.rolledDropSamples.length > 0) {
        console.log('\nRolled Chord Premature Drop Samples (first 10):');
        for (const rd of offline.rolledDropSamples) {
          console.log(`  ${rd.songId} @ beat ${rd.beat} (${rd.sec}s) [${rd.hand}] dropped=${JSON.stringify(rd.droppedMidis)} raw=${JSON.stringify(rd.rawMidis)} kept=${JSON.stringify(rd.keptMidis)}`);
        }
      }
      if (offline.conflictSamples.length > 0) {
        console.log('\nFinger Conflict/Inversion Samples (first 10):');
        for (const c of offline.conflictSamples) {
          console.log(`  ${c.songId} @ beat ${c.beat} [${c.hand}] ${c.type} fingers=${JSON.stringify(c.fingers)} midis=${JSON.stringify(c.midis)}`);
        }
      }
      if (offline.blackZSamples.length > 0) {
        console.log('\nBlack-Key Z Out-of-Bounds Samples (first 10):');
        for (const b of offline.blackZSamples) {
          console.log(`  ${b.songId} @ beat ${b.beat} [${b.hand}] midi=${b.midi} f${b.finger} tipZ=${b.tipZ} outside ${b.range} (errKeys=${b.errKeys})`);
        }
      }
      if (offline.croatian0014Report) {
        const cr = offline.croatian0014Report;
        console.log(`\nCroatian Rhapsody 00:14 (beat ${cr.beat}, RH): palmY=${cr.palmY}, palmUndersideY=${cr.palmUndersideY}`);
        for (const fg of cr.fingers) {
          if (fg.active) {
            console.log(`  f${fg.finger} [ACTIVE m${fg.midi}]: tipY=${fg.tipY} tipBot=${fg.tipBot} strikeY=${fg.strikeY}`);
          } else {
            console.log(`  f${fg.finger} [IDLE]: tip=(x=${fg.tipX},z=${fg.tipZ}) tipBot=${fg.tipBot} (surf=${fg.surfTip}) j2Bot=${fg.j2Bot} (surf=${fg.surfJ2}) j1Bot=${fg.j1Bot} (surf=${fg.surfJ1})`);
          }
        }
      }
      if (offline.idleWhiteClipSamples.length > 0) {
        console.log('\nIdle Tip White-Key Clip Samples (first 10):');
        for (const s of offline.idleWhiteClipSamples) {
          console.log(`  ${s.songId} @ beat ${s.beat} [${s.hand}] f${s.finger} tip=(${s.tipX},${s.tipZ}) tipBot=${s.tipBot} pen=${s.pen}`);
        }
      }
      if (offline.idleBlackClipSamples.length > 0) {
        console.log('\nIdle Tip Black-Key Clip Samples (first 10):');
        for (const s of offline.idleBlackClipSamples) {
          console.log(`  ${s.songId} @ beat ${s.beat} [${s.hand}] f${s.finger} tip=(${s.tipX},${s.tipZ}) tipBot=${s.tipBot} pen=${s.pen}`);
        }
      }
      if (offline.palmClipSamples.length > 0) {
        console.log('\nPalm Underside Clip Samples (first 10):');
        for (const s of offline.palmClipSamples) {
          console.log(`  ${s.songId} @ beat ${s.beat} [${s.hand}] palmY=${s.palmY} undersideY=${s.undersideY} pen=${s.pen}`);
        }
      }
      const bmS = offline.biomechanics;
      const printSamples = (title, arr, fmt) => {
        if (!arr || arr.length === 0) return;
        console.log(`\n${title} (first ${arr.length}):`);
        for (const it of arr) console.log(`  ${fmt(it)}`);
      };
      printSamples('Non-Thumb Order Inversion Samples', bmS.nonThumbOrderSamples, (s) => `${s.songId} @ b=${s.beat} (${s.sec}s) [${s.hand}] ${s.pair} @ ${s.joint} gap=${s.gapKeys}k active=${JSON.stringify(s.active)}`);
      printSamples('Thumb Illegal Cross Samples', bmS.thumbCrossSamples, (s) => `${s.songId} @ b=${s.beat} (${s.sec}s) [${s.hand}] f${s.finger} tipGap=${s.tipGapKeys}k j2Gap=${s.j2GapKeys}k vSep=${s.vSep} active=${JSON.stringify(s.active)}`);
      printSamples('Finger Capsule Self-Intersect Samples', bmS.capsuleSelfSamples, (s) => `${s.songId} @ b=${s.beat} (${s.sec}s) [${s.hand}] f${s.fA}.s${s.sA}-f${s.fB}.s${s.sB} dist=${s.dist}<${s.minDist} pen=${s.pen} active=${JSON.stringify(s.active)}`);
      printSamples('Same-Key / Lateral Crowding Samples', bmS.sameKeyCrowdingSamples, (s) => `${s.songId} @ b=${s.beat} (${s.sec}s) [${s.hand}] ${s.type} f${s.fA}-f${s.fB} dx=${s.dxKeys}k dy=${s.dy} dz=${s.dz} active=${JSON.stringify(s.active)}`);
      printSamples('Unnatural Adjacent Fingering Samples', bmS.unnaturalFingeringSamples, (s) => `${s.songId} @ b=${s.beat} (${s.sec}s) [${s.hand}] ${s.reason} f=${JSON.stringify(s.fingers)} midis=${JSON.stringify(s.midis)}`);
      printSamples('Excessive MCP Splay Samples', bmS.excessiveSplaySamples, (s) => `${s.songId} @ b=${s.beat} (${s.sec}s) [${s.hand}] f${s.finger}(${s.active ? 'ACT' : 'IDLE'}) splay=${s.splayDeg}° limit=${s.limitDeg}°`);
      printSamples('Sagittal Anomaly Samples', bmS.sagittalAnomalySamples, (s) => `${s.songId} @ b=${s.beat} [${s.hand}] f${s.finger}(${s.active ? 'ACT' : 'IDLE'}) ${s.kind}=${s.val}`);
      printSamples('Palm Over-Stretch Samples', bmS.palmStretchSamples, (s) => `${s.songId} @ b=${s.beat} (${s.sec}s) [${s.hand}] spreadX=${s.spreadX} midis=${JSON.stringify(s.midis)}`);
      printSamples('Two-Hand 3D Collision Samples', bmS.twoHandCollisionSamples, (s) => `${s.songId} @ b=${s.beat} (${s.sec}s) ${s.kind} pen=${s.pen} dist=${s.dist} L=${JSON.stringify(s.leftMidis)} R=${JSON.stringify(s.rightMidis)}`);
      printSamples('Active Black-Key Side-Clip Samples', bmS.blackSideClipSamples, (s) => `${s.songId} @ b=${s.beat} (${s.sec}s) [${s.hand}] f${s.finger} m${s.midi} @ ${s.joint} tipZ=${s.tipZ} pen=${s.pen}`);
      printSamples('Active Float Samples', bmS.activeFloatSamples, (s) => `${s.songId} @ b=${s.beat} (${s.sec}s) [${s.hand}] f${s.finger} m${s.midi} float=${s.floatGap}`);
      printSamples('Upcoming Prep Cross Samples', bmS.upcomingPrepCrossSamples, (s) => `${s.songId} @ b=${s.beat} (${s.sec}s) [${s.hand}] ${s.kind} ${JSON.stringify(s)}`);
      printSamples('Top Biomechanics Offender Songs', bmS.topBiomechOffenders, (o) => `${o.songId}: total=${o.total} (ord=${o.orderInv}, thmb=${o.thumbCross}, cap=${o.capsuleSelf}, crowd=${o.sameKeyCrowd}, fing=${o.unnaturalFing}, splay=${o.splay}, sag=${o.sagittal}, str=${o.stretch}, 2h=${o.twoHand}, blkS=${o.blackSide}, bnd=${o.boundsFloat}, prep=${o.prepCross}, pr49=${o.pr49Clip})`);

      console.log('\nWorst Top-10 Fingertip Alignments:');
      console.log('  songId | beat | hand | midi | f | blk | errKeys | dxKeys | tipZ | span | poly | clamp | splay°');
      for (const s of offline.topWorst) {
        console.log(
          `  ${s.songId} | ${s.beat} | ${s.hand} | ${s.midi} | ${s.finger} | ${s.isBlack ? 'B' : 'W'} | ${s.errKeys.toFixed(4)} | ${s.dxKeys >= 0 ? '+' : ''}${s.dxKeys.toFixed(4)} | ${s.tipZ} | ${s.span} | ${s.poly} | ${s.clampedReach ? 'Y' : 'N'} | ${s.splayDeg}`,
        );
      }
      console.log(`\nOffline Verdict: ${offline.passed ? 'PASS' : 'FAIL'}`);
    }
  }

  if (RUN_MULTIFRAME) {
    multiframe = await runFullCatalogMultiFrameAndFingeringAudit(C);
    if (!FLAG_JSON) {
      console.log('\n--- Full-Catalog Multi-Frame (60Hz/165Hz) Jitter, Yield & Fingering Hygiene Audit ---');
      console.log(`Songs / probes scanned         : ${multiframe.songsScanned} songs / ${multiframe.totalProbes} probes (${multiframe.elapsedMs} ms)`);
      console.log(`palmJitterReversals            : ${multiframe.palmJitterReversals}`);
      console.log(`fingerJitterReversals          : ${multiframe.fingerJitterReversals} (maxOscAmp=${multiframe.maxOscAmp})`);
      console.log(`nonConvergingPausedFrames      : ${multiframe.nonConvergingPausedFrames}`);
      console.log(`idleHandEncroach               : ${multiframe.idleHandEncroach}`);
      console.log(`twoHandThumbCross              : ${multiframe.twoHandThumbCross}`);
      console.log(`idleThumbStretch (>4.5k)       : ${multiframe.idleThumbStretch}`);
      console.log(`idleSpanExcessive (>8.5k)      : ${multiframe.idleSpanExcessive}`);
      console.log(`idleThumbIntoActiveHand (<0.30): ${multiframe.idleThumbIntoActiveHand}`);
      console.log(`idle25ClawCount (PIP>58&th2<-65): ${multiframe.idle25ClawCount} (maxPip=${multiframe.idle25MaxPipDeg}°, minTh2=${multiframe.idle25MinTheta2Deg}°)`);
      console.log(`badFingeringSmallIntervalOuter : ${multiframe.badFingeringSmallIntervalOuter}`);
      console.log(`badFingeringWeak34OnThird      : ${multiframe.badFingeringWeak34OnThird}`);
      console.log(`badFingeringThumbOnBlack       : ${multiframe.badFingeringThumbOnBlack}`);
      console.log(`badFingeringIdleSqueeze        : ${multiframe.badFingeringIdleSqueeze}`);
      console.log(`sheetVsHandFingeringMismatch   : ${multiframe.sheetVsHandFingeringMismatch}`);
      console.log(`liveTwoHand3DCollisions        : ${multiframe.liveTwoHand3DCollisions} (maxPen=${multiframe.maxLivePen})`);
      console.log(`liveTwoHandThumbCross          : ${multiframe.liveTwoHandThumbCross}`);
      console.log(`liveReattackWhiplash           : ${multiframe.liveReattackWhiplash}`);
      if (multiframe.liveCollisionSamples && multiframe.liveCollisionSamples.length > 0) {
        console.log('Live Two-Hand 3D Collision Samples:');
        for (const s of multiframe.liveCollisionSamples) {
          console.log(`  ${s.songId} @ b=${s.beat} pen=${s.pen} ${s.desc}`);
        }
      }
      if (multiframe.liveWhiplashSamples && multiframe.liveWhiplashSamples.length > 0) {
        console.log('Live Reattack Whiplash Samples:');
        for (const s of multiframe.liveWhiplashSamples) {
          console.log(`  ${s.songId} ${s.hand} @ b=${s.beat} ${s.fromX}->${s.toX} dPalmX=${s.dPalmX} dPlanX=${s.dPlanX}`);
        }
      }
      if (multiframe.hanonThumbGapKeys !== null) {
        console.log(`Hanon No.1 F3-F4 thumb gap     : ${multiframe.hanonThumbGapKeys}k (L=${multiframe.hanonLeftThumbX}, R=${multiframe.hanonRightThumbX}, pass=${multiframe.hanonPassed})`);
      }
      console.log(`Multi-Frame & Fingering Verdict: ${multiframe.passed ? 'PASS' : 'FAIL'}`);
    }
  }

  if (RUN_LIVE) {
    live = await runLiveProbe();
    if (!FLAG_JSON) {
      console.log('\n--- Live Playwright WebGL Runtime Probe ---');
      for (const r of live.results) {
        console.log(`  [${r.passed ? 'PASS' : 'FAIL'}] ${r.label}: ghostKeys=${r.ghostKeys}, maxErrKeys=${r.maxErrKeys.toFixed(4)}`);
        for (const s of r.samples) {
          const wt = s.worstTip
            ? ` worst=${s.worstTip.hand} f${s.worstTip.finger} m${s.worstTip.midi} err=${s.worstTip.errKeys}`
            : '';
          const rlv = s.rightLowViolations && s.rightLowViolations.length > 0
            ? ` rightLow=${JSON.stringify(s.rightLowViolations)}`
            : '';
          const mreq = s.missingRequired && s.missingRequired.length > 0
            ? ` missingReq=${JSON.stringify(s.missingRequired)}`
            : '';
          const dhyp = s.dipHyper && s.dipHyper.length > 0
            ? ` dipHyper=${JSON.stringify(s.dipHyper)}`
            : '';
          const clips = s.clipIssues && s.clipIssues.length > 0
            ? ` clips=${JSON.stringify(s.clipIssues)}`
            : '';
          const jits = s.jitterIssues && s.jitterIssues.length > 0
            ? ` jitter=${JSON.stringify(s.jitterIssues)}`
            : '';
          const post = s.tipCount > 0
            ? ` maxPIP=${s.maxPipDeg}° minDIP=${s.minDipDeg}°`
            : '';
          console.log(`    beat=${s.beat} lit=${s.litCount} tips=${s.tipCount} ghosts=${JSON.stringify(s.ghosts)} maxErr=${s.maxErrKeys}${post}${wt}${rlv}${mreq}${dhyp}${clips}${jits}`);
        }
      }
      if (live.consoleErrors.length > 0) {
        console.log(`  Console errors (${live.consoleErrors.length}):`, live.consoleErrors.slice(0, 5));
      }
      if (live.failedRequests.length > 0) {
        console.log(`  Failed requests (${live.failedRequests.length}):`, live.failedRequests.slice(0, 5));
      }
      console.log(`\nLive Verdict: ${live.passed ? 'PASS' : 'FAIL'}`);
    }
  }

  if (FLAG_JSON) {
    console.log(JSON.stringify({ offline, multiframe, live }, null, 2));
  }

  const allPassed = (!offline || offline.passed) && (!multiframe || multiframe.passed) && (!live || live.passed);
  process.exit(allPassed ? 0 : 1);
}

main().catch((err) => {
  console.error('[fatal]', err);
  process.exit(2);
});
