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
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import * as THREE from 'three';
import { buildSync } from 'esbuild';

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
const workersArgIdx = args.indexOf('--workers');
const WORKERS_OVERRIDE =
  workersArgIdx >= 0 ? Math.max(1, Number.parseInt(args[workersArgIdx + 1] || '1', 10) || 1) : null;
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
  const constSrc = readText('src/scene/hands/handConstants.ts');
  const ikSrc = readText('src/scene/hands/handIK.ts');
  const assignmentSrc = readText('src/scene/hands/handAssignment.ts');
  const rendererSrc = readText('src/scene/hands/HandRenderer3D.ts');
  const plannerSrc = readText('src/scene/hands/TrajectoryPlanner.ts');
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
  const ROLLED_CHORD_TIGHT_STEP_BEATS = matchNum(
    reachSrc,
    /ROLLED_CHORD_TIGHT_STEP_BEATS\s*=\s*([0-9.]+)/,
    0.12,
    'ROLLED_CHORD_TIGHT_STEP_BEATS',
  );
  const MAX_HAND_POLYPHONY = matchNum(
    reachSrc,
    /MAX_HAND_POLYPHONY\s*=\s*([0-9]+)/,
    5,
    'MAX_HAND_POLYPHONY',
  );

  const HAND_SCALE = matchNum(constSrc, /export const HAND_SCALE\s*=\s*([0-9.]+)/, 11.8, 'HAND_SCALE');
  const FINGER_SPREAD_X = parseFingerMap(
    constSrc,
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
  const WHITE_STRIKE_Z_OFFSET = parseFingerMap(constSrc, 'WHITE_STRIKE_Z_OFFSET', {
    1: -0.14,
    2: -0.34,
    3: -0.38,
    4: -0.34,
    5: -0.24,
  });
  const ACTIVE_MAX_SPLAY_RAD = parseFingerMap(constSrc, 'ACTIVE_MAX_SPLAY_RAD', {
    1: THREE.MathUtils.degToRad(50),
    2: THREE.MathUtils.degToRad(27),
    3: THREE.MathUtils.degToRad(26),
    4: THREE.MathUtils.degToRad(27),
    5: THREE.MathUtils.degToRad(33),
  });

  const MIN_PALM_SEPARATION_X =
    matchNum(constSrc, /MIN_PALM_SEPARATION_X\s*=\s*WHITE_KEY_PITCH\s*\*\s*([0-9.]+)/, 7.6, 'MIN_PALM_SEPARATION_X') *
    WHITE_KEY_PITCH;
  const IDLE_YIELD_PALM_SEPARATION_X =
    matchNum(constSrc, /IDLE_YIELD_PALM_SEPARATION_X\s*=\s*WHITE_KEY_PITCH\s*\*\s*([0-9.]+)/, 7.8, 'IDLE_YIELD_PALM_SEPARATION_X') *
    WHITE_KEY_PITCH;
  const BOTH_IDLE_PALM_SEPARATION_X =
    matchNum(constSrc, /BOTH_IDLE_PALM_SEPARATION_X\s*=\s*WHITE_KEY_PITCH\s*\*\s*([0-9.]+)/, 7.6, 'BOTH_IDLE_PALM_SEPARATION_X') *
    WHITE_KEY_PITCH;
  const CROSSING_TRIGGER_GAP_X =
    matchNum(constSrc, /CROSSING_TRIGGER_GAP_X\s*=\s*WHITE_KEY_PITCH\s*\*\s*([0-9.]+)/, 0.5, 'CROSSING_TRIGGER_GAP_X') *
    WHITE_KEY_PITCH;
  const MAX_PUSH_REACH_OFFSET_X =
    matchNum(constSrc, /MAX_PUSH_REACH_OFFSET_X\s*=\s*WHITE_KEY_PITCH\s*\*\s*([0-9.]+)/, 0.85, 'MAX_PUSH_REACH_OFFSET_X') *
    WHITE_KEY_PITCH;
  const MAX_COLLISION_YAW_RAD = matchNum(
    constSrc,
    /MAX_COLLISION_YAW_RAD\s*=\s*([0-9.]+)/,
    0.18,
    'MAX_COLLISION_YAW_RAD',
  );
  const CROSSING_LIFT_Y = matchNum(constSrc, /CROSSING_LIFT_Y\s*=\s*([0-9.]+)/, 0.44, 'CROSSING_LIFT_Y');
  const CROSSING_UPPER_SHIFT_Z = matchNum(
    constSrc,
    /CROSSING_UPPER_SHIFT_Z\s*=\s*([+-]?[0-9.]+)/,
    -0.18,
    'CROSSING_UPPER_SHIFT_Z',
  );
  const CROSSING_LOWER_SHIFT_Z = matchNum(
    constSrc,
    /CROSSING_LOWER_SHIFT_Z\s*=\s*([+-]?[0-9.]+)/,
    0.08,
    'CROSSING_LOWER_SHIFT_Z',
  );

  const WIDE_SPAN_START = matchNum(constSrc, /export const WIDE_SPAN_START\s*=\s*([0-9.]+)/, 4.0, 'WIDE_SPAN_START');
  const WIDE_SPAN_RANGE = matchNum(constSrc, /export const WIDE_SPAN_RANGE\s*=\s*([0-9.]+)/, 3.5, 'WIDE_SPAN_RANGE');
  const WIDE_SPREAD_GAIN = matchNum(constSrc, /export const WIDE_SPREAD_GAIN\s*=\s*([0-9.]+)/, 0.22, 'WIDE_SPREAD_GAIN');
  const WIDE_ARCH_DROP_Y = matchNum(constSrc, /export const WIDE_ARCH_DROP_Y\s*=\s*([0-9.]+)/, 0.04, 'WIDE_ARCH_DROP_Y');
  const WIDE_SHIFT_Z = matchNum(constSrc, /export const WIDE_SHIFT_Z\s*=\s*([0-9.]+)/, 0.10, 'WIDE_SHIFT_Z');
  const WIDE_BLACK_SPAN_KEYS = matchNum(constSrc, /export const WIDE_BLACK_SPAN_KEYS\s*=\s*([0-9.]+)/, 4.2, 'WIDE_BLACK_SPAN_KEYS');
  const BLACK_SHIFT_THUMB_Z = matchNum(constSrc, /export const BLACK_SHIFT_THUMB_Z\s*=\s*([+-]?[0-9.]+)/, -0.50, 'BLACK_SHIFT_THUMB_Z');
  const BLACK_SHIFT_WIDE_Z = matchNum(constSrc, /export const BLACK_SHIFT_WIDE_Z\s*=\s*([+-]?[0-9.]+)/, -0.24, 'BLACK_SHIFT_WIDE_Z');
  const BLACK_SHIFT_Z = matchNum(constSrc, /export const BLACK_SHIFT_Z\s*=\s*([+-]?[0-9.]+)/, -0.18, 'BLACK_SHIFT_Z');
  const THUMB_WHITE_SHIFT_Z = matchNum(constSrc, /export const THUMB_WHITE_SHIFT_Z\s*=\s*([+-]?[0-9.]+)/, 0, 'THUMB_WHITE_SHIFT_Z');

  const PALM_BASE_Y_OFFSET = matchNum(constSrc, /export const PALM_BASE_Y_OFFSET\s*=\s*([0-9.]+)/, 0.40, 'PALM_BASE_Y_OFFSET');
  const PALM_BASE_Z_OFFSET = matchNum(constSrc, /export const PALM_BASE_Z_OFFSET\s*=\s*([0-9.]+)/, 1.20, 'PALM_BASE_Z_OFFSET');
  const PALM_BASE_PITCH = matchNum(constSrc, /export const PALM_BASE_PITCH\s*=\s*([+-]?[0-9.]+)/, 0.010, 'PALM_BASE_PITCH');
  const PALM_PITCH_VEL_FACTOR = matchNum(constSrc, /export const PALM_PITCH_VEL_FACTOR\s*=\s*([0-9.]+)/, 0.018, 'PALM_PITCH_VEL_FACTOR');
  const PALM_BASE_ROLL = matchNum(constSrc, /export const PALM_BASE_ROLL\s*=\s*([0-9.]+)/, 0.008, 'PALM_BASE_ROLL');
  const WEIGHT_DROP_Y = matchNum(constSrc, /export const WEIGHT_DROP_Y\s*=\s*([0-9.]+)/, 0.052, 'WEIGHT_DROP_Y');
  const BLACK_LIFT_Y_FACTOR = matchNum(constSrc, /export const BLACK_LIFT_Y_FACTOR\s*=\s*([0-9.]+)/, 0.72, 'BLACK_LIFT_Y_FACTOR');
  const BLACK_LIFT_SHIFT_MIN = matchNum(constSrc, /export const BLACK_LIFT_SHIFT_MIN\s*=\s*([0-9.]+)/, 0.04, 'BLACK_LIFT_SHIFT_MIN');
  const BLACK_LIFT_SHIFT_SPAN = matchNum(constSrc, /export const BLACK_LIFT_SHIFT_SPAN\s*=\s*([0-9.]+)/, 0.14, 'BLACK_LIFT_SHIFT_SPAN');

  const ACTIVE_TIP_Y_PAD = parseFingerMap(constSrc, 'ACTIVE_TIP_Y_PAD', {
    1: 0.090,
    2: 0.080,
    3: 0.090,
    4: 0.085,
    5: 0.068,
  });
  const TIP_Y_PAD_THUMB = ACTIVE_TIP_Y_PAD[1];
  const TIP_Y_PAD_FINGER = ACTIVE_TIP_Y_PAD[2];

  const IDLE_MAX_SPLAY_RAD = parseFingerMap(constSrc, 'IDLE_MAX_SPLAY_RAD', {
    1: THREE.MathUtils.degToRad(32),
    2: THREE.MathUtils.degToRad(14),
    3: THREE.MathUtils.degToRad(12),
    4: THREE.MathUtils.degToRad(14),
    5: THREE.MathUtils.degToRad(18),
  });

  const IDLE_HOVER_MARGIN = matchNum(constSrc, /export const IDLE_HOVER_MARGIN\s*=\s*([0-9.]+)/, 0.030, 'IDLE_HOVER_MARGIN');
  const IDLE_JOINT_MARGIN = matchNum(constSrc, /export const IDLE_JOINT_MARGIN\s*=\s*([0-9.]+)/, 0.018, 'IDLE_JOINT_MARGIN');
  const PALM_CLEARANCE_MARGIN = matchNum(constSrc, /export const PALM_CLEARANCE_MARGIN\s*=\s*([0-9.]+)/, 0.015, 'PALM_CLEARANCE_MARGIN');
  const PALM_MIN_Y_OFFSET = matchNum(constSrc, /export const PALM_MIN_Y_OFFSET\s*=\s*([0-9.]+)/, 0.37, 'PALM_MIN_Y_OFFSET');

  const hasKeySurfaceClearance =
    ikSrc.includes('getKeySurfaceHeightAt(') && rendererSrc.includes('applyIdleFingerClearance');
  const hasPalmUndersideFloor = rendererSrc.includes('enforcePalmUndersideClearance');

  const WIDE_MID_TRIGGER_KEYS = matchNum(constSrc, /export const WIDE_MID_TRIGGER_KEYS\s*=\s*([0-9.]+)/, 4.0, 'WIDE_MID_TRIGGER_KEYS');
  const WIDE_MID_PINKY_BIAS = matchNum(constSrc, /export const WIDE_MID_PINKY_BIAS\s*=\s*([0-9.]+)/, 0.42, 'WIDE_MID_PINKY_BIAS');
  const WIDE_MID_W_OLD = matchNum(constSrc, /export const WIDE_MID_W_OLD\s*=\s*([0-9.]+)/, 0.35, 'WIDE_MID_W_OLD');
  const WIDE_MID_W_MID = matchNum(constSrc, /export const WIDE_MID_W_MID\s*=\s*([0-9.]+)/, 0.65, 'WIDE_MID_W_MID');
  const PALM_FINGER_OFFSET_WEIGHT = matchNum(constSrc, /export const PALM_FINGER_OFFSET_WEIGHT\s*=\s*([0-9.]+)/, 0.9, 'PALM_FINGER_OFFSET_WEIGHT');

  const parseNumArray = (src, name, fallback) => {
    const m = src.match(new RegExp(`const\\s+${name}(?:\\s*:[^=]+)?\\s*=\\s*\\[([^\\]]+)\\]`));
    if (!m) return fallback.slice();
    const nums = m[1].split(',').map((s) => Number(s.trim())).filter((n) => Number.isFinite(n));
    return nums.length === fallback.length ? nums : fallback.slice();
  };
  const REACH_MIN = parseNumArray(constSrc, 'REACH_MIN', [0, -3.55, -1.55, -0.65, 0.35, 1.35]);
  const REACH_MAX = parseNumArray(constSrc, 'REACH_MAX', [0, -0.85, 0.15, 1.05, 2.15, 3.15]);
  const MAX_TRANSFER_SPREAD = matchNum(constSrc, /export const MAX_PALM_SPREAD_X\s*=\s*([0-9.]+)/, 1.24, 'MAX_PALM_SPREAD_X');

  const hasInterFingerSep = rendererSrc.includes('enforceInterFingerSeparation');
  const hasWhiteSlotOffset = ikSrc.includes('getWhiteKeySlotOffsetX') && rendererSrc.includes('getWhiteKeySlotOffsetX');
  const hasUniversalBlackZ =
    (rendererSrc.includes('anyBlack') || plannerSrc.includes('anyBlack')) &&
    (rendererSrc.includes('thumbBlack') || plannerSrc.includes('thumbBlack'));
  const hasSplayConeRefine = rendererSrc.includes('refineActivePalmForSplayCones');
  const hasWhiteAlleyRefine = rendererSrc.includes('refineActiveWhiteKeyAlley');
  const hasTwoHand3DClearance = rendererSrc.includes('enforceTwoHand3DClearance');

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
    ROLLED_CHORD_TIGHT_STEP_BEATS,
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
      (rendererSrc.includes('resolvePhysicalTwoHandNotes') || assignmentSrc.includes('resolvePhysicalTwoHandNotes')) &&
      readText('src/scene/WaterfallNotes3D.ts').includes('resolvePhysicalTwoHandNotes'),
    planHandsPrunesReleased:
      rendererSrc.includes('planHands(') &&
      assignmentSrc.includes('keptActive') &&
      assignmentSrc.includes('rescuedHandById'),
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
    if (step > C.ROLLED_CHORD_TIGHT_STEP_BEATS + BEAT_EPS && (!endsMatch || !sustainedTogether)) break;

    anchorCount += bNotes.length;
    anchorMinMidi = nextMinMidi;
    anchorMaxMidi = nextMaxMidi;
    anchorMinStart = bMinStart;
    anchorMinEnd = nextMinEnd;
    anchorMaxEnd = nextMaxEnd;
    rollDir = nextRollDir;
    totalStep += step;
    if (totalStep <= (b + 1) * C.ROLLED_CHORD_TIGHT_STEP_BEATS + BEAT_EPS) {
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

function findRolledChordDrops(rawSorted, resolvedSameHand, rescuedAwaySet, C, computeCutoffFn = null) {
  if (rawSorted.length <= 1) return [];
  let cutoff;
  let isRolled;
  if (computeCutoffFn) {
    let latestBeat = -Infinity;
    for (let i = 0; i < rawSorted.length; i++) {
      if (rawSorted[i].startBeat > latestBeat) latestBeat = rawSorted[i].startBeat;
    }
    const baseCutoff = latestBeat - C.HAND_ANCHOR_WINDOW_BEATS;
    cutoff = computeCutoffFn(rawSorted);
    isRolled = cutoff < baseCutoff;
  } else {
    const info = computeRolledAnchorInfo(rawSorted, C);
    cutoff = info.cutoff;
    isRolled = info.isRolled;
  }
  if (!isRolled) return [];
  const keptSet = new Set(resolvedSameHand);
  const dropped = [];
  for (let i = 0; i < rawSorted.length; i++) {
    const n = rawSorted[i];
    if (n.startBeat >= cutoff && !keptSet.has(n) && !rescuedAwaySet.has(n)) {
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
// Bundled TypeScript Pipeline & Multi-Core Offline Kinematic/Temporal Scan
// ---------------------------------------------------------------------------
const FINGER_TIP_SKIN_RADIUS = { 1: 0.105, 2: 0.094, 3: 0.105, 4: 0.100, 5: 0.078 };
const FINGER_J2_SKIN_RADIUS = { 1: 0.125, 2: 0.084, 3: 0.088, 4: 0.084, 5: 0.070 };
const FINGER_J1_SKIN_RADIUS = { 1: 0.130, 2: 0.116, 3: 0.120, 4: 0.120, 5: 0.086 };
const FINGER_FOOTPRINT_RX = { 1: 0.105, 2: 0.085, 3: 0.090, 4: 0.085, 5: 0.072 };
const FINGER_FOOTPRINT_RZ = { 1: 0.105, 2: 0.100, 3: 0.108, 4: 0.102, 5: 0.088 };
const ACTIVE_DEEP_CLIP_TOLERANCE = 0.028;
const PALM_UNDERSIDE_PTS = [
  { x: 0.22, y: -0.356, z: -0.41 },
  { x: 0.41, y: -0.326, z: -0.87 },
  { x: 0.05, y: -0.318, z: -0.75 },
  { x: -0.24, y: -0.317, z: -0.85 },
];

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

function loadGlbNodes(relPath) {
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
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  return (gltf.nodes || []).map((n) => ({
    name: n.name || "",
    translation: n.translation ? [n.translation[0], n.translation[1], n.translation[2]] : null,
    rotation: n.rotation ? [n.rotation[0], n.rotation[1], n.rotation[2], n.rotation[3]] : null,
  }));
}

function buildAuditBundle() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pianovis-audit-"));
  const entryPath = path.join(tmpDir, "entry.ts");
  const bundlePath = path.join(tmpDir, "bundle.mjs");
  const rootPosix = ROOT.replace(/\\/g, "/");
  fs.writeFileSync(
    entryPath,
    [
      "export * as THREE from 'three';",
      `export { TranslucentHands3D, planDisplaySongForHands } from '${rootPosix}/src/scene/TranslucentHands3D.ts';`,
      `export { reservesThumbForHeldChord } from '${rootPosix}/src/scene/hands/FingeringEngine.ts';`,
      `export { TrajectoryPlanner } from '${rootPosix}/src/scene/hands/TrajectoryPlanner.ts';`,
      `export { getCachedKeySpec } from '${rootPosix}/src/scene/PianoKeyboard3D.ts';`,
      `export { WHITE_KEY_PITCH, WHITE_KEY_TOP_Y, BLACK_KEY_HEIGHT, KEY_BACK_Z, BLACK_KEY_DEPTH, KEY_FRONT_Z } from '${rootPosix}/src/utils/musicTheory.ts';`,
      `export { assignRolledVoices, resolvePhysicalTwoHandNotes, computeUnifiedAnchorCutoff, handNeedsRelief } from '${rootPosix}/src/utils/handReach.ts';`,
      `export { getKeySurfaceHeightAt } from '${rootPosix}/src/scene/hands/handIK.ts';`,
    ].join("\n"),
  );
  buildSync({
    entryPoints: [entryPath],
    bundle: true,
    format: "esm",
    platform: "node",
    target: "node20",
    outfile: bundlePath,
    absWorkingDir: ROOT,
    nodePaths: [path.join(ROOT, "node_modules")],
  });
  return { tmpDir, bundlePath };
}

function createOfflineEvaluator(C, mod, leftNodes, rightNodes, bpmMap) {
  const {
    THREE: T3,
    TranslucentHands3D,
    TrajectoryPlanner,
    getCachedKeySpec,
    WHITE_KEY_PITCH,
    WHITE_KEY_TOP_Y,
    BLACK_KEY_HEIGHT,
    KEY_BACK_Z,
    BLACK_KEY_DEPTH,
    KEY_FRONT_Z,
    assignRolledVoices,
    resolvePhysicalTwoHandNotes,
    computeUnifiedAnchorCutoff,
    handNeedsRelief: handNeedsReliefLive,
    getKeySurfaceHeightAt,
  } = mod;

  const prevDoc = globalThis.document;
  let injectedDoc = false;
  if (typeof globalThis.document === "undefined") {
    globalThis.document = {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => null,
      }),
    };
    injectedDoc = true;
  }

  TranslucentHands3D.prototype.loadHandGLB = () => {};

  const buildRigScene = (nodes) => {
    const root = new T3.Group();
    const bones = [];
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n.name || n.name === "Armature" || n.name.includes("Mesh") || n.name.includes("Hand")) continue;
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
    mode: "waterfall",
    showHands: true,
    showDynamics: true,
    handMode: "both",
    noteBadgeMode: "none",
    solfegeSystem: "fixed",
    playbackSpeed: 1.0,
    cameraPreset: "classic",
    keyLabelMode: "none",
    audioEngine: "synth",
    vocalSolfegeMode: "off",
  };

  const hands = new TranslucentHands3D();
  hands.setupRigFromGLTF(hands.leftRig, buildRigScene(leftNodes));
  hands.setupRigFromGLTF(hands.rightRig, buildRigScene(rightNodes));
  const trajectoryPlanner = new TrajectoryPlanner();

  const resetRigState = (rig) => {
    const startX = rig.hand === "right" ? 0.55 : -1.4;
    const startY = WHITE_KEY_TOP_Y + 0.62;
    const startZ = KEY_FRONT_Z + 0.9;
    rig.poseIndex = -1;
    rig.motion = 0;
    rig.lastSettled = false;
    rig.lastBeat = Number.NaN;
    rig.prevDisplayBeat = Number.NaN;
    rig.prevDisplaySong = undefined;
    rig.displayPalmY = startY;
    rig.displayPalmVelY = 0;
    rig.displayPalmInit = false;
    rig.lastActiveSig = 0;
    rig.lastUpcomingSig = 0;
    rig.lastSettingsSig = 0;
    rig.lastIsPlaying = false;
    rig.lastMuted = false;
    rig.inputsChanged = true;
    rig.hasActive = false;
    rig.activeMeanX = startX;
    rig.hasCrossover = false;
    rig.targetRest = 0.8;
    rig.idleYield = 1;
    rig.nextBeatDist = Infinity;
    rig.idleYieldParkX = null;
    rig.targetWeight = 0;
    rig.smoothPalmCenter.set(startX, startY, startZ);
    rig.smoothPalmSpreadX = 1.0;
    rig.smoothYaw = 0;
    rig.palmCenter.set(startX, startY, startZ);
    rig.targetPalmX = startX;
    rig.targetPalmY = startY;
    rig.targetPalmZ = startZ;
    rig.currentPalmSpreadX = 1.0;
    rig.targetPalmSpreadX = 1.0;
    rig.currentRoll = 0;
    rig.targetRoll = 0;
    rig.currentYaw = 0;
    rig.targetYaw = 0;
    rig.currentPitch = 0.04;
    rig.targetPitch = 0.04;
    rig.crossoverArc = 0;
    rig.restFactor = 0.8;
    rig.weightImpulse = 0;
    rig.prevActiveIds.length = 0;
    rig.onsetDipAge = -1;
    rig.onsetDipTau = 0.032;
    rig.onsetDipAmpY = 0;
    rig.onsetDipAmpPitch = 0;
    rig.onsetPulseCarryY = 0;
    rig.onsetPulseCarryPitch = 0;
    rig.onsetPulseY = 0;
    rig.onsetPulsePitch = 0;
    rig.reattackPalmLiftY = 0;
    rig.currentOpacity = 0.78;
    rig.collisionX = 0;
    rig.plannedX = startX;
    rig.holdKey = "";
    rig.holdDurationSec = 0;
    rig.solvedValid = false;
    for (let i = 0; i < rig.chains.length; i++) {
      const ch = rig.chains[i];
      ch.displayTipInit = false;
      ch.displayTipVelLocal.set(0, 0, 0);
      ch.wasActiveLastFrame = false;
      ch.isReattacking = false;
      ch.currentGlow = 0;
      ch.targetGlow = 0;
      ch.isActive = false;
      ch.lastActiveMidi = null;
    }
  };

  const scoresDir = path.join(ROOT, "public/scores");
  const keySpecs = buildKeySpecs(C);
  const physKey = createPhysicalKeyLookup(keySpecs, C);
  const blackTopY = C.WHITE_KEY_TOP_Y + C.BLACK_KEY_HEIGHT;
  const blackZMin = C.KEY_BACK_Z;
  const blackZMax = C.KEY_BACK_Z + C.BLACK_KEY_DEPTH;
  const whiteZMin = C.KEY_BACK_Z;
  const whiteZMax = C.KEY_FRONT_Z;

  let scoreCount = 0;
  let reassignedRollNotes = 0;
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
  const badSongs = new Set();
  const temporalBadBySong = new Map();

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

  const bumpSongTemporal = (songId, field) => {
    let entry = temporalBadBySong.get(songId);
    if (!entry) {
      entry = { songId, unreasonableRescues: 0, resurrections: 0, handSwaps: 0, boomerangs: 0, teleports: 0, excessSpans: 0 };
      temporalBadBySong.set(songId, entry);
    }
    entry[field]++;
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
  const errBuckets = new Uint32Array(100);
  const pipHist = new Uint32Array(181);
  const dipSignedHist = new Uint32Array(361);
  const nonThumbDistalHist = new Uint32Array(181);
  const thumbDistalHist = new Uint32Array(181);
  let nonThumbTips = 0;
  let thumbTips = 0;
  let pipOver75Count = 0;
  let dipHyperextensionCount = 0;
  let maxPipDeg = 0;
  let minDipDeg = 999;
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

  const leftFiltered = [];
  const rightFiltered = [];
  const leftLit = [];
  const rightLit = [];
  const palmPtTmp = new T3.Vector3();
  const midA = new T3.Vector3();
  const midB = new T3.Vector3();
  const spheresL = PALM_COLLISION_SPHERES.map(() => new T3.Vector3());
  const spheresR = PALM_COLLISION_SPHERES.map(() => new T3.Vector3());

  const updatePalmWorldData = (rig, spheres) => {
    let minX = Infinity;
    let maxX = -Infinity;
    for (let si = 0; si < PALM_COLLISION_SPHERES.length; si++) {
      const sp = PALM_COLLISION_SPHERES[si];
      const dst = spheres[si];
      dst.set(sp.x * rig.sign * rig.currentPalmSpreadX, sp.y, sp.z).applyQuaternion(rig.palmGroup.quaternion).add(rig.palmCenter);
      if (dst.x - sp.r < minX) minX = dst.x - sp.r;
      if (dst.x + sp.r > maxX) maxX = dst.x + sp.r;
    }
    for (let i = 0; i < 5; i++) {
      const ch = rig.chains[i];
      if (ch.lastTipWorld.x - 0.12 < minX) minX = ch.lastTipWorld.x - 0.12;
      if (ch.lastTipWorld.x + 0.12 > maxX) maxX = ch.lastTipWorld.x + 0.12;
      if (ch.lastJ0World.x - 0.12 < minX) minX = ch.lastJ0World.x - 0.12;
      if (ch.lastJ0World.x + 0.12 > maxX) maxX = ch.lastJ0World.x + 0.12;
    }
    let palmWorstY = Infinity;
    for (let pi = 0; pi < PALM_UNDERSIDE_PTS.length; pi++) {
      const pt = PALM_UNDERSIDE_PTS[pi];
      palmPtTmp.set(pt.x * rig.sign * rig.currentPalmSpreadX, pt.y, pt.z).applyQuaternion(rig.palmGroup.quaternion).add(rig.palmCenter);
      if (palmPtTmp.y < palmWorstY) palmWorstY = palmPtTmp.y;
    }
    return { minX, maxX, palmWorstY };
  };

  const checkTwoHand3DCollisionLive = (L, R, boundsL, boundsR) => {
    if (!L.loaded || !R.loaded || !L.palmGroup.visible || !R.palmGroup.visible) return null;
    if (!L.hasActive && !R.hasActive) return null;
    if (boundsL.maxX + 0.05 < boundsR.minX - 0.05 && boundsR.maxX + 0.05 < boundsL.minX - 0.05) return null;
    let worstPen = 0;
    let worstHit = null;
    for (let i = 0; i < PALM_COLLISION_SPHERES.length; i++) {
      const pL = spheresL[i];
      const rL = PALM_COLLISION_SPHERES[i].r;
      for (let j = 0; j < PALM_COLLISION_SPHERES.length; j++) {
        const pR = spheresR[j];
        const rR = PALM_COLLISION_SPHERES[j].r;
        const dist = pL.distanceTo(pR);
        const pen = rL + rR - dist;
        if (pen > worstPen) {
          worstPen = pen;
          worstHit = { kind: "palm-palm", pen: +pen.toFixed(4), dist: +dist.toFixed(4) };
        }
      }
    }
    for (let i = 0; i < 5; i++) {
      const cL = L.chains[i];
      const lPts = [cL.lastJ0World, cL.lastJ1World, cL.lastJ2World, cL.lastTipWorld];
      const rLs = PHALANX_CAPSULE_R[cL.finger];
      for (let si = 0; si < 3; si++) {
        const la = lPts[si], lb = lPts[si + 1], rL = rLs[si];
        for (let pi = 0; pi < PALM_COLLISION_SPHERES.length; pi++) {
          const dist = pointSegDist3D(spheresR[pi], la, lb);
          const pen = rL + PALM_COLLISION_SPHERES[pi].r - dist;
          if (pen > worstPen) {
            worstPen = pen;
            worstHit = { kind: `L.f${cL.finger}-R.palm`, pen: +pen.toFixed(4), dist: +dist.toFixed(4) };
          }
        }
        for (let j = 0; j < 5; j++) {
          const cR = R.chains[j];
          const rPts = [cR.lastJ0World, cR.lastJ1World, cR.lastJ2World, cR.lastTipWorld];
          const rRs = PHALANX_CAPSULE_R[cR.finger];
          for (let sj = 0; sj < 3; sj++) {
            const dist = segSegDist3D(la, lb, rPts[sj], rPts[sj + 1]);
            const pen = rL + rRs[sj] - dist;
            if (pen > worstPen) {
              worstPen = pen;
              worstHit = { kind: `L.f${cL.finger}-R.f${cR.finger}`, pen: +pen.toFixed(4), dist: +dist.toFixed(4) };
            }
          }
        }
      }
    }
    for (let j = 0; j < 5; j++) {
      const cR = R.chains[j];
      const rPts = [cR.lastJ0World, cR.lastJ1World, cR.lastJ2World, cR.lastTipWorld];
      const rRs = PHALANX_CAPSULE_R[cR.finger];
      for (let sj = 0; sj < 3; sj++) {
        for (let pi = 0; pi < PALM_COLLISION_SPHERES.length; pi++) {
          const dist = pointSegDist3D(spheresL[pi], rPts[sj], rPts[sj + 1]);
          const pen = rRs[sj] + PALM_COLLISION_SPHERES[pi].r - dist;
          if (pen > worstPen) {
            worstPen = pen;
            worstHit = { kind: `R.f${cR.finger}-L.palm`, pen: +pen.toFixed(4), dist: +dist.toFixed(4) };
          }
        }
      }
    }
    return worstPen > 0.015 ? worstHit : null;
  };

  const checkIntraHandCapsuleCollisionLive = (rig) => {
    let worstPen = 0;
    let worstPair = null;
    for (let i = 0; i < 4; i++) {
      const cA = rig.chains[i];
      const fA = cA.finger;
      const rA = PHALANX_CAPSULE_R[fA];
      const segsA = [
        [cA.lastJ0World, cA.lastJ1World, rA[0]],
        [cA.lastJ1World, cA.lastJ2World, rA[1]],
        [cA.lastJ2World, cA.lastTipWorld, rA[2]],
      ];
      for (let j = i + 1; j < 5; j++) {
        const cB = rig.chains[j];
        const fB = cB.finger;
        const rB = PHALANX_CAPSULE_R[fB];
        const adj = fB === fA + 1;
        const segsB = [
          [cB.lastJ0World, cB.lastJ1World, rB[0]],
          [cB.lastJ1World, cB.lastJ2World, rB[1]],
          [cB.lastJ2World, cB.lastTipWorld, rB[2]],
        ];
        for (let sA = 0; sA < 3; sA++) {
          for (let sB = 0; sB < 3; sB++) {
            if (adj && sA === 0 && sB === 0) continue;
            if (fA === 1 && sA === 0 && fB === 2) continue;
            let pA0 = segsA[sA][0];
            const pA1 = segsA[sA][1];
            let pB0 = segsB[sB][0];
            const pB1 = segsB[sB][1];
            if (adj && sA === 0) {
              midA.lerpVectors(pA0, pA1, 0.45);
              pA0 = midA;
            }
            if (adj && sB === 0) {
              midB.lerpVectors(pB0, pB1, 0.45);
              pB0 = midB;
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
  };

  function evaluateSong(file) {
    const songId = file.slice(0, -5);
    const data = JSON.parse(fs.readFileSync(path.join(scoresDir, file), "utf8"));
    const rawNotes = (data.notes || [])
      .filter((n) => n && Number.isFinite(n.startBeat) && Number.isFinite(n.durationBeats) && n.durationBeats > BEAT_EPS)
      .map((n, idx) => (n.id ? n : { ...n, id: `${songId}-${idx}` }))
      .sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

    const notes = assignRolledVoices(rawNotes);
    if (notes.length === 0) return;
    scoreCount++;
    if (notes !== rawNotes) {
      reassignedRollNotes += notes.filter((n, i) => n.hand !== rawNotes[i].hand).length;
    }
    const bpm = bpmMap[songId] || data.bpm || 100;
    const lastEnd = notes[notes.length - 1].startBeat + notes[notes.length - 1].durationBeats;
    const totalBeats = Number.isFinite(data.totalBeats) && data.totalBeats > 0 ? data.totalBeats : lastEnd + 4;

    const origHandById = new Map();
    for (let i = 0; i < notes.length; i++) origHandById.set(notes[i].id, notes[i].hand);

    // -----------------------------------------------------------------------
    // Check A: Layer 1 two-hand reach, rescue, chord drop & span sweep
    // -----------------------------------------------------------------------
    const beatSet = new Set();
    for (let i = 0; i < notes.length; i++) {
      beatSet.add(notes[i].startBeat);
      beatSet.add(notes[i].startBeat + notes[i].durationBeats);
    }
    const beats = Array.from(beatSet).sort((a, b) => a - b);

    let lastLeftMeanMidi = null;
    let lastRightMeanMidi = null;
    const active = [];
    const rescuedHandById = new Map();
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
      if (active.length === 0) continue;
      totalFrames++;

      const effectiveActive = C.planHandsPrunesReleased
        ? active.map((n) => (rescuedHandById.has(n.id) ? { ...n, hand: rescuedHandById.get(n.id) } : n))
        : active;

      dedupHand(effectiveActive, "left", _leftRaw);
      dedupHand(effectiveActive, "right", _rightRaw);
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

      resolvePhysicalTwoHandNotes(effectiveActive, leftFiltered, rightFiltered);

      const rescuedFromLeft = new Set();
      const rescuedFromRight = new Set();
      for (let k = 0; k < leftFiltered.length; k++) {
        const n = leftFiltered[k];
        if (n.hand !== "left") {
          rescuedFromRight.add(n);
          totalCrossHandRescues++;
          const jump = lastLeftMeanMidi !== null ? Math.abs(n.midi - lastLeftMeanMidi) : 0;
          if (jump > maxRescueJumpSemitones) maxRescueJumpSemitones = jump;
          const reasons = [];
          if (rawLeftLen === 0) reasons.push("empty-dst");
          if (!rightSimInfo.overloaded) reasons.push("cross-beat-only");
          if (n.startBeat < rightSimInfo.cutoff - BEAT_EPS) reasons.push("earlier-bucket");
          if (n.midi > MAX_LEFT_RESCUE_MIDI) reasons.push("out-of-register");
          if (rawLeftLen > 0) {
            const spanWithDst = Math.max(rawLeftMax, n.midi) - Math.min(rawLeftMin, n.midi);
            if (spanWithDst > C.OTHER_HAND_RESCUE_MAX_SPAN) reasons.push(`far-from-dst(${spanWithDst}st)`);
            const nearestGap = n.midi - rawLeftMax;
            if (nearestGap > MAX_RESCUE_GAP_SEMITONES) reasons.push(`gap-to-dst(${nearestGap}st)`);
          }
          if (reasons.length > 0) {
            totalUnreasonableRescues++;
            bumpSongTemporal(songId, "unreasonableRescues");
            if (unreasonableRescueSamples.length < TOP_N) {
              unreasonableRescueSamples.push({
                songId,
                beat: +beat.toFixed(3),
                sec: +sec.toFixed(2),
                dir: "R->L",
                midi: n.midi,
                reasons: reasons.join("+"),
                jumpSt: +jump.toFixed(1),
                prevDstMidi: lastLeftMeanMidi !== null ? +lastLeftMeanMidi.toFixed(1) : null,
              });
            }
          }
        }
      }
      for (let k = 0; k < rightFiltered.length; k++) {
        const n = rightFiltered[k];
        if (n.hand !== "right") {
          rescuedFromLeft.add(n);
          totalCrossHandRescues++;
          const jump = lastRightMeanMidi !== null ? Math.abs(n.midi - lastRightMeanMidi) : 0;
          if (jump > maxRescueJumpSemitones) maxRescueJumpSemitones = jump;
          const reasons = [];
          if (rawRightLen === 0) reasons.push("empty-dst");
          if (!leftSimInfo.overloaded) reasons.push("cross-beat-only");
          if (n.startBeat < leftSimInfo.cutoff - BEAT_EPS) reasons.push("earlier-bucket");
          if (n.midi < MIN_RIGHT_RESCUE_MIDI) reasons.push("out-of-register");
          if (rawRightLen > 0) {
            const spanWithDst = Math.max(rawRightMax, n.midi) - Math.min(rawRightMin, n.midi);
            if (spanWithDst > C.OTHER_HAND_RESCUE_MAX_SPAN) reasons.push(`far-from-dst(${spanWithDst}st)`);
            const nearestGap = rawRightMin - n.midi;
            if (nearestGap > MAX_RESCUE_GAP_SEMITONES) reasons.push(`gap-to-dst(${nearestGap}st)`);
          }
          if (reasons.length > 0) {
            totalUnreasonableRescues++;
            bumpSongTemporal(songId, "unreasonableRescues");
            if (unreasonableRescueSamples.length < TOP_N) {
              unreasonableRescueSamples.push({
                songId,
                beat: +beat.toFixed(3),
                sec: +sec.toFixed(2),
                dir: "L->R",
                midi: n.midi,
                reasons: reasons.join("+"),
                jumpSt: +jump.toFixed(1),
                prevDstMidi: lastRightMeanMidi !== null ? +lastRightMeanMidi.toFixed(1) : null,
              });
            }
          }
        }
      }

      totalPartialChordDrops +=
        countPartialChordDrops(_leftRaw, leftFiltered, rescuedFromLeft, C) +
        countPartialChordDrops(_rightRaw, rightFiltered, rescuedFromRight, C);

      for (const [hand, rawArr, resolvedArr, rescuedSet] of [
        ["left", _leftRaw, leftFiltered, rescuedFromLeft],
        ["right", _rightRaw, rightFiltered, rescuedFromRight],
      ]) {
        const dropped = findRolledChordDrops(rawArr, resolvedArr, rescuedSet, C, computeUnifiedAnchorCutoff);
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

      for (const [hand, arr] of [
        ["left", leftFiltered],
        ["right", rightFiltered],
      ]) {
        if (arr.length > 0 && handNeedsReliefLive(arr)) {
          totalExcessiveSpans++;
          bumpSongTemporal(songId, "excessSpans");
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

      if (C.planHandsPrunesReleased) {
        const keptIds = new Set();
        for (let k = 0; k < leftFiltered.length; k++) {
          const n = leftFiltered[k];
          keptIds.add(n.id);
          if (n.hand !== "left") rescuedHandById.set(n.id, "left");
        }
        for (let k = 0; k < rightFiltered.length; k++) {
          const n = rightFiltered[k];
          keptIds.add(n.id);
          if (n.hand !== "right") rescuedHandById.set(n.id, "right");
        }
        for (let k = active.length - 1; k >= 0; k--) {
          if (!keptIds.has(active[k].id)) {
            rescuedHandById.delete(active[k].id);
            active.splice(k, 1);
          }
        }
      }

      leftLit.length = 0;
      rightLit.length = 0;
      for (let k = 0; k < leftFiltered.length; k++) leftLit.push(leftFiltered[k]);
      for (let k = 0; k < rightFiltered.length; k++) rightLit.push(rightFiltered[k]);
      for (const [hand, litArr, handArr] of [
        ["left", leftLit, leftFiltered],
        ["right", rightLit, rightFiltered],
      ]) {
        const litMidis = new Set(litArr.map((n) => n.midi));
        const handMidis = new Set(handArr.map((n) => n.midi));
        for (const m of litMidis) {
          if (!handMidis.has(m)) {
            totalGhostKeys++;
            badSongs.add(songId);
            if (ghostSamples.length < TOP_N) {
              ghostSamples.push({ songId, beat: +beat.toFixed(3), hand, midi: m, span: "assign" });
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

      if (leftFiltered.length > 0) {
        lastLeftMeanMidi = (leftFiltered[0].midi + leftFiltered[leftFiltered.length - 1].midi) * 0.5;
      }
      if (rightFiltered.length > 0) {
        lastRightMeanMidi = (rightFiltered[0].midi + rightFiltered[rightFiltered.length - 1].midi) * 0.5;
      }
    }

    // -----------------------------------------------------------------------
    // Check B: Execute bundled TS pipeline (TranslucentHands3D + FingeringEngine + TrajectoryPlanner)
    // -----------------------------------------------------------------------
    const song = {
      id: songId,
      bpm,
      totalBeats,
      notes,
      pedalEvents: data.pedalEvents || [],
      dynamics: data.dynamics || [],
      keySignature: undefined,
    };
    const planned = TranslucentHands3D.computePlannedHands(song, "both");
    const handPoses = {
      left: planned.leftPoses,
      right: planned.rightPoses,
    };
    const trajectoryPlan = planned.trajectoryPlan ?? trajectoryPlanner.buildPlan(
      planned.leftPoses,
      planned.rightPoses,
      bpm,
      totalBeats,
      song.dynamics,
    );

    // Chronological pose-timeline resurrection & mid-sustain hand-swap check
    const releasedIds = new Set();
    const prevPoseIds = { left: new Set(), right: new Set() };
    const prevPoseNotes = { left: [], right: [] };
    const poseTimeline = { left: [], right: [] };
    let li = 0;
    let ri = 0;
    while (li < handPoses.left.length || ri < handPoses.right.length) {
      let hand;
      let p;
      if (ri >= handPoses.right.length || (li < handPoses.left.length && handPoses.left[li].beat <= handPoses.right[ri].beat)) {
        hand = "left";
        p = handPoses.left[li++];
      } else {
        hand = "right";
        p = handPoses.right[ri++];
      }
      const otherHand = hand === "left" ? "right" : "left";
      for (const h of ["left", "right"]) {
        for (let k = 0; k < prevPoseNotes[h].length; k++) {
          const old = prevPoseNotes[h][k];
          if (old.release <= p.beat + BEAT_EPS || (h === hand && !p.notes.some((n) => n.id === old.id))) {
            releasedIds.add(`${h}:${old.id}`);
          }
        }
      }
      let isResurrection = false;
      let hasHandSwap = false;
      let hasFreshOwnAttack = false;
      let hasRescuedNote = false;
      let minM = Infinity;
      let maxM = -Infinity;
      let ownMin = Infinity;
      let ownMax = -Infinity;
      for (let k = 0; k < p.notes.length; k++) {
        const n = p.notes[k];
        if (n.midi < minM) minM = n.midi;
        if (n.midi > maxM) maxM = n.midi;
        const origHand = origHandById.get(n.id) ?? hand;
        if (origHand === hand) {
          if (Math.abs(n.startBeat - p.beat) <= C.HAND_ANCHOR_WINDOW_BEATS + BEAT_EPS) {
            hasFreshOwnAttack = true;
          }
          if (n.midi < ownMin) ownMin = n.midi;
          if (n.midi > ownMax) ownMax = n.midi;
        } else {
          hasRescuedNote = true;
        }
        if (!prevPoseIds[hand].has(n.id) && releasedIds.has(`${hand}:${n.id}`)) {
          isResurrection = true;
        }
        if (n.startBeat < p.beat - C.HAND_ANCHOR_WINDOW_BEATS - BEAT_EPS && releasedIds.has(`${otherHand}:${n.id}`)) {
          hasHandSwap = true;
        }
      }
      if (isResurrection) {
        totalNoteResurrections++;
        bumpSongTemporal(songId, "resurrections");
        if (resurrectionSamples.length < TOP_N) {
          resurrectionSamples.push({
            songId,
            beat: +p.beat.toFixed(3),
            sec: +((p.beat * 60) / bpm).toFixed(2),
            hand,
            midis: p.notes.map((n) => n.midi),
          });
        }
      }
      if (hasHandSwap) {
        totalMidSustainHandSwaps++;
        bumpSongTemporal(songId, "handSwaps");
      }
      prevPoseIds[hand].clear();
      for (let k = 0; k < p.notes.length; k++) prevPoseIds[hand].add(p.notes[k].id);
      prevPoseNotes[hand] = p.notes;

      const traj = trajectoryPlanner.sample(trajectoryPlan, hand, p.beat, true, 0);
      poseTimeline[hand].push({
        beat: p.beat,
        sec: (p.beat * 60) / bpm,
        meanMidi: minM <= maxM ? (minM + maxM) * 0.5 : 60,
        ownMeanMidi: ownMin <= ownMax ? (ownMin + ownMax) * 0.5 : null,
        palmKeys: traj.x / C.WHITE_KEY_PITCH,
        midis: p.notes.map((n) => n.midi),
        hasFreshOwnAttack,
        hasRescuedNote,
        isResurrection,
      });
    }

    for (const hand of ["left", "right"]) {
      const sp = poseTimeline[hand];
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
          const ownBoomerang =
            b.hasFreshOwnAttack &&
            !b.isResurrection &&
            b.ownMeanMidi !== null &&
            Math.abs(b.ownMeanMidi - a.meanMidi) >= BOOMERANG_JUMP_SEMITONES &&
            Math.abs(c.meanMidi - b.ownMeanMidi) >= BOOMERANG_JUMP_SEMITONES;
          if (!ownBoomerang) {
            totalBoomerangJumps++;
            bumpSongTemporal(songId, "boomerangs");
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
                cause: b.isResurrection ? "resurrection" : b.hasRescuedNote ? "rescue" : "phantom-pose",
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
          const ownDm = b.ownMeanMidi !== null ? Math.abs(b.ownMeanMidi - a.meanMidi) : 0;
          const genuineScoreJump =
            b.hasFreshOwnAttack &&
            !b.isResurrection &&
            (!b.hasRescuedNote || dm - ownDm < 4);
          if (!genuineScoreJump) {
            totalTeleportVelocitySpikes++;
            if (velKeysPerSec > maxSolverPalmVelKeysPerSec) maxSolverPalmVelKeysPerSec = velKeysPerSec;
            bumpSongTemporal(songId, "teleports");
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
                cause: b.isResurrection ? "resurrection" : b.hasRescuedNote ? "rescue" : "phantom-pose",
              });
            }
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // Check C: Pose-level finger integrity, unnatural adjacent fingering & rolled waterfall
    // -----------------------------------------------------------------------
    for (const hand of ["left", "right"]) {
      const sp = handPoses[hand];
      const isRight = hand === "right";
      for (let pi = 0; pi < sp.length; pi++) {
        const p = sp[pi];
        const ns = p.notes;
        if (ns.length === 0) continue;
        const fs = ns.map((n) => n.finger);
        const spanSt = ns[ns.length - 1].midi - ns[0].midi;
        const spanKeys = (keySpecs[ns[ns.length - 1].midi].x - keySpecs[ns[0].midi].x) / C.WHITE_KEY_PITCH;

        const seenF = new Set();
        for (let k = 0; k < ns.length; k++) {
          const f = fs[k];
          if (f < 1 || f > 5 || seenF.has(f)) {
            totalFingerConflicts++;
            badSongs.add(songId);
            if (conflictSamples.length < TOP_N) {
              conflictSamples.push({ songId, beat: +p.beat.toFixed(3), hand, type: "dp-duplicate", fingers: fs, midis: ns.map((n) => n.midi) });
            }
          }
          seenF.add(f);
          if (k > 0 && (isRight ? f <= fs[k - 1] : f >= fs[k - 1])) {
            totalFingerInversions++;
            badSongs.add(songId);
            if (conflictSamples.length < TOP_N) {
              conflictSamples.push({ songId, beat: +p.beat.toFixed(3), hand, type: "dp-inversion", fingers: fs, midis: ns.map((n) => n.midi) });
            }
          }
        }

        const nxtPose = pi + 1 < sp.length ? sp[pi + 1] : null;
        const prvPose = pi > 0 ? sp[pi - 1] : null;
        const isRolledChainPose =
          (!!nxtPose &&
            nxtPose.beat - p.beat <= 0.14 + BEAT_EPS &&
            ns.some((n) => nxtPose.notes.some((nn) => nn.id === n.id && nn.finger === n.finger))) ||
          (!!prvPose &&
            p.beat - prvPose.beat <= 0.14 + BEAT_EPS &&
            ns.some((n) => prvPose.notes.some((pn) => pn.id === n.id && pn.finger === n.finger)));
        let unnaturalReason = "";
        if (!isRolledChainPose && ns.length < 5) {
          const needsThumb = !fs.includes(1) && (spanSt >= 10 || spanKeys >= 5.0) &&
            !mod.reservesThumbForHeldChord(sp, pi);
          if (ns.length >= 3 && (spanSt >= 8 || spanKeys >= 4.5) && !fs.includes(5)) {
            unnaturalReason = `wide-chord-no-pinky(${spanSt}st,${spanKeys.toFixed(1)}k)`;
          } else if (ns.length >= 2 && spanSt >= 10 && (needsThumb || !fs.includes(5))) {
            unnaturalReason = `octave-missing-1-5(${spanSt}st)`;
          } else if (ns.length >= 2 && spanKeys >= 5.0 && needsThumb) {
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
          bumpBiomechSong(songId, "unnaturalFing");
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

    const attackFingerById = new Map();
    for (const hand of ["left", "right"]) {
      for (const p of handPoses[hand]) {
        for (const n of p.notes) {
          if (Math.abs(n.startBeat - p.beat) < BEAT_EPS) {
            attackFingerById.set(n.id, n.finger);
          }
        }
      }
      const posesArr = handPoses[hand];
      const isRight = hand === "right";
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
    for (const hand of ["left", "right"]) {
      const sp = handPoses[hand];
      const isRight = hand === "right";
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

    // -----------------------------------------------------------------------
    // Check D: Direct execution of bundled TS HandRenderer3D on unified runtime sample events
    // -----------------------------------------------------------------------
    const sampleEvents = [];
    for (const hand of ["left", "right"]) {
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

    resetRigState(hands.leftRig);
    resetRigState(hands.rightRig);

    const activePool = [];
    let noteCursor = 0;
    let prevSampleBeat = 0;
    const totalSec = (totalBeats * 60) / bpm;

    for (let si = 0; si < dedupSamples.length; si++) {
      const { beat, isPrep } = dedupSamples[si];
      const sec = (beat * 60) / bpm;
      const dt = si === 0 ? 1 / 60 : Math.max(1 / 60, ((beat - prevSampleBeat) * 60) / bpm);
      prevSampleBeat = beat;
      totalRuntimeSamples++;

      while (noteCursor < notes.length && notes[noteCursor].startBeat <= beat + BEAT_EPS) {
        activePool.push(notes[noteCursor++]);
      }
      for (let k = activePool.length - 1; k >= 0; k--) {
        if (activePool[k].startBeat + activePool[k].durationBeats <= beat + BEAT_EPS) {
          activePool.splice(k, 1);
        }
      }

      const snap = hands.contactSnapshot(
        {
          isPlaying: true,
          currentBeat: beat,
          totalBeats,
          currentTimeSec: sec,
          totalTimeSec: totalSec,
          currentMeasure: Math.max(1, Math.floor(beat / 4) + 1),
          currentBeatInMeasure: Math.max(0, ((beat % 4) + 4) % 4),
          activeNotes: activePool,
          upcomingNotes: [],
          pedalActive: false,
          effectiveBpm: bpm,
          progress: beat / Math.max(1, totalBeats),
        },
        song,
        settings,
      );
      hands.update(dt, snap, settings, kb, undefined);

      const rtLeft = hands.leftRig;
      const rtRight = hands.rightRig;

      // Live HandRenderer3D ghost-key parity check (contacts vs active fingertips)
      const tips = hands.getAuditFingertips();
      for (const rig of [rtLeft, rtRight]) {
        const expMidis = new Set(rig.activeNotes.map((n) => n.midi));
        const actMidis = new Set();
        for (let ti = 0; ti < tips.length; ti++) {
          if (tips[ti].hand === rig.hand) actMidis.add(tips[ti].midi);
        }
        for (const m of expMidis) {
          if (!actMidis.has(m)) {
            totalGhostKeys++;
            badSongs.add(songId);
            if (ghostSamples.length < TOP_N) {
              ghostSamples.push({ songId, beat: +beat.toFixed(3), hand: rig.hand, midi: m, span: "live-renderer" });
            }
          }
        }
        for (const m of actMidis) {
          if (!expMidis.has(m)) {
            totalGhostKeys++;
            badSongs.add(songId);
          }
        }
      }

      const boundsL = updatePalmWorldData(rtLeft, spheresL);
      const boundsR = updatePalmWorldData(rtRight, spheresR);

      // Check 9 (Cat 3): Two-hand 3D collision
      if (rtLeft.poses.length > 0 && rtRight.poses.length > 0) {
        const thHit = checkTwoHand3DCollisionLive(rtLeft, rtRight, boundsL, boundsR);
        if (thHit) {
          totalTwoHandCollision++;
          if (thHit.pen > maxTwoHandPen) maxTwoHandPen = thHit.pen;
          bumpBiomechSong(songId, "twoHand");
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

      for (const [rig, bounds] of [[rtLeft, boundsL], [rtRight, boundsR]]) {
        if (!rig.loaded || !rig.palmGroup.visible || rig.poses.length === 0 || (!rig.hasActive && !isPrep)) continue;
        const sign = rig.sign;
        totalCheckedHands++;

        const nextP = rig.poses[rig.poseIndex + 1];
        const secToAtk = nextP ? ((nextP.beat - beat) * 60) / Math.max(20, bpm) : Infinity;
        const isPrepFinger = (f) => !rig.activeByFinger[f] && !!rig.upcomingByFinger[f] && secToAtk <= 0.24;

        // Check 8 (Cat 2.3): Palm over-stretch
        if (rig.currentPalmSpreadX > maxSpreadX) maxSpreadX = rig.currentPalmSpreadX;
        if (rig.currentPalmSpreadX > MAX_PALM_SPREAD_AUDIT + 1e-4) {
          totalPalmOverStretch++;
          bumpBiomechSong(songId, "stretch");
          if (palmStretchSamples.length < TOP_N) {
            palmStretchSamples.push({
              songId,
              beat: +beat.toFixed(3),
              sec: +sec.toFixed(2),
              hand: rig.hand,
              spreadX: +rig.currentPalmSpreadX.toFixed(3),
              midis: rig.activeNotes.map((n) => n.midi),
            });
          }
        }

        // Check 10e (PR #49): Palm underside clip
        if (bounds.palmWorstY < C.WHITE_KEY_TOP_Y - 1e-4) {
          const pen = C.WHITE_KEY_TOP_Y - bounds.palmWorstY;
          totalPalmUndersideClip++;
          if (pen > maxPalmUndersidePen) maxPalmUndersidePen = pen;
          bumpBiomechSong(songId, "pr49Clip");
          if (palmClipSamples.length < TOP_N) {
            palmClipSamples.push({
              songId,
              beat: +beat.toFixed(3),
              hand: rig.hand,
              palmY: +rig.palmCenter.y.toFixed(4),
              undersideY: +bounds.palmWorstY.toFixed(4),
              pen: +pen.toFixed(4),
            });
          }
        }

        // Check 1 (Cat 1.1): Non-thumb monotonic X order (2, 3, 4, 5) at j1, j2, tip
        let orderInvHit = null;
        for (let f = 2; f <= 4; f++) {
          const cA = rig.chains[f - 1];
          const cB = rig.chains[f];
          const g1 = (cB.lastJ1World.x - cA.lastJ1World.x) * sign;
          const g2 = (cB.lastJ2World.x - cA.lastJ2World.x) * sign;
          const gt = (cB.lastTipWorld.x - cA.lastTipWorld.x) * sign;
          const minG = Math.min(g1, g2, gt);
          if (minG < -1e-4) {
            orderInvHit = {
              pair: `f${f}-f${f + 1}`,
              joint: minG === gt ? "tip" : minG === g2 ? "j2" : "j1",
              gapKeys: +(minG / C.WHITE_KEY_PITCH).toFixed(3),
              isPrepPair: isPrepFinger(f) || isPrepFinger(f + 1),
            };
            break;
          }
        }
        if (orderInvHit) {
          totalNonThumbOrderInversion++;
          bumpBiomechSong(songId, "orderInv");
          if (nonThumbOrderSamples.length < TOP_N) {
            nonThumbOrderSamples.push({
              songId,
              beat: +beat.toFixed(3),
              sec: +sec.toFixed(2),
              hand: rig.hand,
              ...orderInvHit,
              active: rig.activeNotes.map((n) => `${n.midi}@f${n.finger}`),
            });
          }
          if (orderInvHit.isPrepPair) {
            totalUpcomingPrepCross++;
            bumpBiomechSong(songId, "prepCross");
            if (upcomingPrepCrossSamples.length < TOP_N) {
              upcomingPrepCrossSamples.push({
                songId,
                beat: +beat.toFixed(3),
                sec: +sec.toFixed(2),
                hand: rig.hand,
                kind: "order-inv",
                ...orderInvHit,
              });
            }
          }
        }

        // Check 2 (Cat 1.2): Thumb vs fingers 2..5 illegal cross / same-height clash
        let thumbCrossHit = null;
        const c1 = rig.chains[0];
        for (let f = 2; f <= 5; f++) {
          const cf = rig.chains[f - 1];
          const tipGap = (cf.lastTipWorld.x - c1.lastTipWorld.x) * sign;
          const j2Gap = (cf.lastJ2World.x - c1.lastJ2World.x) * sign;
          if (tipGap < -0.02 || j2Gap < -0.02) {
            const verticalSep = cf.lastJ2World.y - c1.lastTipWorld.y;
            if (!rig.hasCrossover || verticalSep < 0.04) {
              thumbCrossHit = {
                finger: f,
                tipGapKeys: +(tipGap / C.WHITE_KEY_PITCH).toFixed(3),
                j2GapKeys: +(j2Gap / C.WHITE_KEY_PITCH).toFixed(3),
                vSep: +verticalSep.toFixed(3),
                isPrepPair: isPrepFinger(1) || isPrepFinger(f),
              };
              break;
            }
          }
        }
        if (thumbCrossHit) {
          totalThumbFingerIllegalCross++;
          bumpBiomechSong(songId, "thumbCross");
          if (thumbCrossSamples.length < TOP_N) {
            thumbCrossSamples.push({
              songId,
              beat: +beat.toFixed(3),
              sec: +sec.toFixed(2),
              hand: rig.hand,
              ...thumbCrossHit,
              active: rig.activeNotes.map((n) => `${n.midi}@f${n.finger}`),
            });
          }
          if (thumbCrossHit.isPrepPair) {
            totalUpcomingPrepCross++;
            bumpBiomechSong(songId, "prepCross");
            if (upcomingPrepCrossSamples.length < TOP_N) {
              upcomingPrepCrossSamples.push({
                songId,
                beat: +beat.toFixed(3),
                sec: +sec.toFixed(2),
                hand: rig.hand,
                kind: "thumb-cross",
                ...thumbCrossHit,
              });
            }
          }
        }

        // Check 3 (Cat 1.3): Intra-hand 3D finger capsule self-intersection
        const capHit = checkIntraHandCapsuleCollisionLive(rig);
        if (capHit && capHit.pen > 0.008) {
          totalFingerCapsuleSelfIntersect++;
          if (capHit.pen > maxCapsuleSelfPen) maxCapsuleSelfPen = capHit.pen;
          bumpBiomechSong(songId, "capsuleSelf");
          if (capsuleSelfSamples.length < TOP_N) {
            capsuleSelfSamples.push({
              songId,
              beat: +beat.toFixed(3),
              sec: +sec.toFixed(2),
              hand: rig.hand,
              ...capHit,
              active: rig.activeNotes.map((n) => `${n.midi}@f${n.finger}`),
            });
          }
          if (isPrepFinger(capHit.fA) || isPrepFinger(capHit.fB)) {
            totalUpcomingPrepCross++;
            bumpBiomechSong(songId, "prepCross");
            if (upcomingPrepCrossSamples.length < TOP_N) {
              upcomingPrepCrossSamples.push({
                songId,
                beat: +beat.toFixed(3),
                sec: +sec.toFixed(2),
                hand: rig.hand,
                kind: "capsule-hit",
                ...capHit,
              });
            }
          }
        }

        // Check 4 (Cat 1.4, #398): Same-key multi-finger overlap & lateral tip crowding
        const physMidis = [0, -1, -1, -1, -1, -1];
        for (let f = 1; f <= 5; f++) {
          const an = rig.activeByFinger[f];
          const ch = rig.chains[f - 1];
          physMidis[f] = an ? an.midi : physKey.getPhysicalMidiAt(ch.lastTipWorld.x, ch.lastTipWorld.z);
        }
        let sameKeyHit = null;
        let crowdHit = null;
        for (let fA = 1; fA <= 4; fA++) {
          const chA = rig.chains[fA - 1];
          for (let fB = fA + 1; fB <= 5; fB++) {
            const chB = rig.chains[fB - 1];
            const anA = rig.activeByFinger[fA];
            const anB = rig.activeByFinger[fB];
            const dx = Math.abs(chB.lastTipWorld.x - chA.lastTipWorld.x);
            const dy = Math.abs(chB.lastTipWorld.y - chA.lastTipWorld.y);
            const dz = Math.abs(chB.lastTipWorld.z - chA.lastTipWorld.z);
            const dxKeys = dx / C.WHITE_KEY_PITCH;

            if ((anA || anB) && physMidis[fA] >= 0 && physMidis[fA] === physMidis[fB]) {
              if (dy < 0.28 && dz < 0.42) {
                if (!sameKeyHit || dxKeys < sameKeyHit.dxKeys) {
                  sameKeyHit = { fA, fB, midi: physMidis[fA], dxKeys: +dxKeys.toFixed(3), dy: +dy.toFixed(3), dz: +dz.toFixed(3) };
                }
              }
            }

            if (fB === fA + 1 && dxKeys < LATERAL_CROWDING_MIN_KEYS) {
              const isActWhiteBlackPair =
                anA && anB && keySpecs[anA.midi].isBlack !== keySpecs[anB.midi].isBlack;
              const isThumbCrossAllowed = fA === 1 && rig.hasCrossover && dy >= 0.08;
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
          bumpBiomechSong(songId, "sameKeyCrowd");
          if (sameKeyCrowdingSamples.length < TOP_N) {
            sameKeyCrowdingSamples.push({
              songId,
              beat: +beat.toFixed(3),
              sec: +sec.toFixed(2),
              hand: rig.hand,
              type: "same-key",
              ...sameKeyHit,
              active: rig.activeNotes.map((n) => `${n.midi}@f${n.finger}`),
            });
          }
        }
        if (crowdHit) {
          totalTipLateralCrowding++;
          bumpBiomechSong(songId, "sameKeyCrowd");
          if (!sameKeyHit && sameKeyCrowdingSamples.length < TOP_N) {
            sameKeyCrowdingSamples.push({
              songId,
              beat: +beat.toFixed(3),
              sec: +sec.toFixed(2),
              hand: rig.hand,
              type: "crowding",
              ...crowdHit,
              active: rig.activeNotes.map((n) => `${n.midi}@f${n.finger}`),
            });
          }
        }

        const isCroatian0014 =
          songId === "ost-croatian-rhapsody" &&
          rig.hand === "right" &&
          Math.abs(beat - 23.0) < 0.05 &&
          !croatian0014Report;
        const crotEntry = isCroatian0014
          ? {
              beat: +beat.toFixed(3),
              palmY: +rig.palmCenter.y.toFixed(4),
              palmUndersideY: +bounds.palmWorstY.toFixed(4),
              fingers: [],
            }
          : null;

        const span =
          rig.activeNotes.length > 0
            ? rig.activeNotes[rig.activeNotes.length - 1].midi - rig.activeNotes[0].midi
            : 0;

        for (let f = 1; f <= 5; f++) {
          const chain = rig.chains[f - 1];
          const an = rig.activeByFinger[f];
          const tipW = chain.lastTipWorld;
          const j2W = chain.lastJ2World;
          const j1W = chain.lastJ1World;
          const j0W = chain.lastJ0World;

          // Check 6 (Cat 2.1): Excessive MCP lateral splay
          const absSplay = Math.abs(chain.lastSplayUsedDeg);
          if (absSplay > maxSplayByFinger[f]) maxSplayByFinger[f] = absSplay;
          if (absSplay > MAX_SPLAY_AUDIT_DEG[f] + 0.05) {
            totalExcessiveMcpSplay++;
            bumpBiomechSong(songId, "splay");
            if (excessiveSplaySamples.length < TOP_N) {
              excessiveSplaySamples.push({
                songId,
                beat: +beat.toFixed(3),
                sec: +sec.toFixed(2),
                hand: rig.hand,
                finger: f,
                active: !!an,
                midi: an ? an.midi : null,
                splayDeg: +chain.lastSplayUsedDeg.toFixed(1),
                limitDeg: MAX_SPLAY_AUDIT_DEG[f],
              });
            }
          }

          // Check 7 (Cat 2.2): Sagittal posture & bone length distortion
          const th0 = chain.lastTheta0Deg;
          if (th0 > maxTheta0Deg) maxTheta0Deg = th0;
          if (th0 < minTheta0Deg) minTheta0Deg = th0;
          if (th0 > THETA0_MAX_DEG || th0 < THETA0_MIN_DEG) {
            theta0AnomalyCount++;
            bumpBiomechSong(songId, "sagittal");
            if (sagittalAnomalySamples.length < TOP_N) {
              sagittalAnomalySamples.push({
                songId,
                beat: +beat.toFixed(3),
                hand: rig.hand,
                finger: f,
                active: !!an,
                kind: "theta0",
                val: +th0.toFixed(1),
              });
            }
          }
          const [l0, l1, l2] = chain.lengths;
          const dLen0 = Math.abs(j1W.distanceTo(j0W) - l0 * C.HAND_SCALE) / (l0 * C.HAND_SCALE);
          const dLen1 = Math.abs(j2W.distanceTo(j1W) - l1 * C.HAND_SCALE) / (l1 * C.HAND_SCALE);
          const dLen2 = Math.abs(tipW.distanceTo(j2W) - l2 * C.HAND_SCALE) / (l2 * C.HAND_SCALE);
          const boneDistort = Math.max(dLen0, dLen1, dLen2);
          if (boneDistort > maxBoneDistortion) maxBoneDistortion = boneDistort;
          if (boneDistort > MAX_BONE_LEN_DISTORTION) {
            boneLenDistortionCount++;
            bumpBiomechSong(songId, "sagittal");
            if (sagittalAnomalySamples.length < TOP_N) {
              sagittalAnomalySamples.push({
                songId,
                beat: +beat.toFixed(3),
                hand: rig.hand,
                finger: f,
                active: !!an,
                kind: "boneDistort",
                val: +(boneDistort * 100).toFixed(1),
              });
            }
          }

          if (an) {
            const spec = keySpecs[an.midi];
            const strikeY = chain.lastStrikeY;
            const dxKeys = (tipW.x - spec.x) / C.WHITE_KEY_PITCH;
            const errKeys = Math.abs(dxKeys);
            const activeTipBot = tipW.y - FINGER_TIP_SKIN_RADIUS[f];

            // Check 10d (PR #49): Active tip deep clip
            const deepPen = strikeY - activeTipBot;
            if (deepPen > ACTIVE_DEEP_CLIP_TOLERANCE) {
              totalActiveDeepClip++;
              if (deepPen > maxActiveDeepPen) maxActiveDeepPen = deepPen;
              bumpBiomechSong(songId, "pr49Clip");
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
                bumpBiomechSong(songId, "blackSide");
                if (blackSideClipSamples.length < TOP_N) {
                  blackSideClipSamples.push({
                    songId,
                    beat: +beat.toFixed(3),
                    sec: +sec.toFixed(2),
                    hand: rig.hand,
                    finger: f,
                    midi: an.midi,
                    joint: maxSidePen === pTip ? "tip" : maxSidePen === pJ2 ? "j2" : "j1",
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
              bumpBiomechSong(songId, "boundsFloat");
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

            const totalScene = (l0 + l1 + l2) * C.HAND_SCALE;
            const isClamped = tipW.distanceTo(j0W) >= totalScene * 0.991;
            if (isClamped) totalClampedReach++;

            const pip = chain.lastPipBendDeg;
            const dipDeg = chain.lastDipBendDeg;
            const distDeg = Math.max(0, -chain.lastTheta2Deg);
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
              bumpBiomechSong(songId, "sagittal");
            }
            if (dipDeg < -0.5) {
              dipHyperextensionCount++;
              bumpBiomechSong(songId, "sagittal");
            }
            if (pip > maxPipDeg) maxPipDeg = pip;
            if (dipDeg < minDipDeg) minDipDeg = dipDeg;

            const oobX = errKeys > OFFLINE_MAX_ERR_KEYS;
            const oobBlackZ = spec.isBlack && (tipW.z < blackZMin || tipW.z > blackZMax);
            const oobWhiteZ = !spec.isBlack && (tipW.z < whiteZMin || tipW.z > whiteZMax);
            if (oobX) {
              totalOutOfBoundsX++;
              bumpBiomechSong(songId, "boundsFloat");
            }
            if (oobBlackZ) {
              totalOutOfBoundsBlackZ++;
              bumpBiomechSong(songId, "boundsFloat");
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
              bumpBiomechSong(songId, "boundsFloat");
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
                poly: rig.activeNotes.length,
                clampedReach: isClamped,
                splayDeg: +chain.lastSplayUsedDeg.toFixed(1),
              });
            }
          } else {
            totalIdleFingers++;
            if (chain.lastPipBendDeg > 75) {
              pipOver75Count++;
              bumpBiomechSong(songId, "sagittal");
            }
            if (chain.lastPipBendDeg > maxPipDeg) maxPipDeg = chain.lastPipBendDeg;

            const rX = FINGER_FOOTPRINT_RX[f];
            const rZ = FINGER_FOOTPRINT_RZ[f];
            const surfTip = getKeySurfaceHeightAt(tipW.x, tipW.z, rX, rZ);
            const tipBot = tipW.y - FINGER_TIP_SKIN_RADIUS[f];
            if (surfTip > 0 && tipBot < C.WHITE_KEY_TOP_Y - 1e-4) {
              const pen = C.WHITE_KEY_TOP_Y - tipBot;
              totalIdleTipWhiteClip++;
              if (pen > maxIdleTipWhitePen) maxIdleTipWhitePen = pen;
              bumpBiomechSong(songId, "pr49Clip");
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
              bumpBiomechSong(songId, "pr49Clip");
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
              bumpBiomechSong(songId, "pr49Clip");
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
  }

  function getResult() {
    if (injectedDoc && prevDoc === undefined) delete globalThis.document;
    return {
      scoreCount,
      reassignedRollNotes,
      totalFrames,
      totalCheckedTips,
      totalIdleFingers,
      totalCheckedHands,
      totalIdleTipWhiteClip,
      totalIdleTipBlackClip,
      totalIdleJointClip,
      totalActiveDeepClip,
      totalPalmUndersideClip,
      maxIdleTipWhitePen,
      maxIdleTipBlackPen,
      maxIdleJointPen,
      maxActiveDeepPen,
      maxPalmUndersidePen,
      idleWhiteClipSamples,
      idleBlackClipSamples,
      idleJointClipSamples,
      activeDeepClipSamples,
      palmClipSamples,
      croatian0014Report,
      totalRuntimeSamples,
      totalNonThumbOrderInversion,
      totalThumbFingerIllegalCross,
      totalFingerCapsuleSelfIntersect,
      maxCapsuleSelfPen,
      totalSameKeyMultiFinger,
      totalTipLateralCrowding,
      totalUnnaturalAdjacentFingering,
      totalExcessiveMcpSplay,
      maxSplayByFinger,
      theta0AnomalyCount,
      maxTheta0Deg,
      minTheta0Deg,
      boneLenDistortionCount,
      maxBoneDistortion,
      totalPalmOverStretch,
      maxSpreadX,
      totalTwoHandCollision,
      maxTwoHandPen,
      totalActiveBlackKeySideClip,
      maxBlackSideClipPen,
      totalActiveFloat,
      maxActiveFloat,
      totalUpcomingPrepCross,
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
      biomechBadEntries: Array.from(biomechBadBySong.values()),
      temporalBadEntries: Array.from(temporalBadBySong.values()),
      badSongs: Array.from(badSongs),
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
      totalUnreasonableRescues,
      maxRescueJumpSemitones,
      totalNoteResurrections,
      totalMidSustainHandSwaps,
      totalBoomerangJumps,
      totalTeleportVelocitySpikes,
      totalExcessiveSpans,
      maxSolverPalmVelKeysPerSec,
      errSum,
      maxErrKeys,
      errBuckets: Array.from(errBuckets),
      pipHist: Array.from(pipHist),
      dipSignedHist: Array.from(dipSignedHist),
      nonThumbDistalHist: Array.from(nonThumbDistalHist),
      thumbDistalHist: Array.from(thumbDistalHist),
      nonThumbTips,
      thumbTips,
      pipOver75Count,
      dipHyperextensionCount,
      maxPipDeg,
      minDipDeg,
      totalRolledChords,
      totalMidRollFingerSwaps,
      totalTightOverlapSwapsInfo,
      totalRolledWaterfallDefects,
      midRollSwapSamples,
      rolledWaterfallSamples,
      topWorst,
      ghostSamples,
      rolledDropSamples,
      conflictSamples,
      blackZSamples,
      unreasonableRescueSamples,
      boomerangSamples,
      teleportSamples,
      resurrectionSamples,
      spanSamples,
    };
  }

  return { evaluateSong, getResult };
}

function mergeOfflineResults(partials, C, elapsedMs) {
  let scoreCount = 0;
  let reassignedRollNotes = 0;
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
  const temporalBadBySong = new Map();
  const badSongs = new Set();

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
  const errBuckets = new Uint32Array(100);
  const pipHist = new Uint32Array(181);
  const dipSignedHist = new Uint32Array(361);
  const nonThumbDistalHist = new Uint32Array(181);
  const thumbDistalHist = new Uint32Array(181);
  let nonThumbTips = 0;
  let thumbTips = 0;
  let pipOver75Count = 0;
  let dipHyperextensionCount = 0;
  let maxPipDeg = 0;
  let minDipDeg = 999;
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

  const appendCap = (dst, src) => {
    for (let i = 0; i < src.length && dst.length < TOP_N; i++) dst.push(src[i]);
  };

  for (const p of partials) {
    scoreCount += p.scoreCount;
    reassignedRollNotes += p.reassignedRollNotes;
    totalFrames += p.totalFrames;
    totalCheckedTips += p.totalCheckedTips;
    totalIdleFingers += p.totalIdleFingers;
    totalCheckedHands += p.totalCheckedHands;
    totalIdleTipWhiteClip += p.totalIdleTipWhiteClip;
    totalIdleTipBlackClip += p.totalIdleTipBlackClip;
    totalIdleJointClip += p.totalIdleJointClip;
    totalActiveDeepClip += p.totalActiveDeepClip;
    totalPalmUndersideClip += p.totalPalmUndersideClip;
    if (p.maxIdleTipWhitePen > maxIdleTipWhitePen) maxIdleTipWhitePen = p.maxIdleTipWhitePen;
    if (p.maxIdleTipBlackPen > maxIdleTipBlackPen) maxIdleTipBlackPen = p.maxIdleTipBlackPen;
    if (p.maxIdleJointPen > maxIdleJointPen) maxIdleJointPen = p.maxIdleJointPen;
    if (p.maxActiveDeepPen > maxActiveDeepPen) maxActiveDeepPen = p.maxActiveDeepPen;
    if (p.maxPalmUndersidePen > maxPalmUndersidePen) maxPalmUndersidePen = p.maxPalmUndersidePen;
    appendCap(idleWhiteClipSamples, p.idleWhiteClipSamples);
    appendCap(idleBlackClipSamples, p.idleBlackClipSamples);
    appendCap(idleJointClipSamples, p.idleJointClipSamples);
    appendCap(activeDeepClipSamples, p.activeDeepClipSamples);
    appendCap(palmClipSamples, p.palmClipSamples);
    if (!croatian0014Report && p.croatian0014Report) croatian0014Report = p.croatian0014Report;

    totalRuntimeSamples += p.totalRuntimeSamples;
    totalNonThumbOrderInversion += p.totalNonThumbOrderInversion;
    totalThumbFingerIllegalCross += p.totalThumbFingerIllegalCross;
    totalFingerCapsuleSelfIntersect += p.totalFingerCapsuleSelfIntersect;
    if (p.maxCapsuleSelfPen > maxCapsuleSelfPen) maxCapsuleSelfPen = p.maxCapsuleSelfPen;
    totalSameKeyMultiFinger += p.totalSameKeyMultiFinger;
    totalTipLateralCrowding += p.totalTipLateralCrowding;
    totalUnnaturalAdjacentFingering += p.totalUnnaturalAdjacentFingering;
    totalExcessiveMcpSplay += p.totalExcessiveMcpSplay;
    for (const f of [1, 2, 3, 4, 5]) {
      if (p.maxSplayByFinger[f] > maxSplayByFinger[f]) maxSplayByFinger[f] = p.maxSplayByFinger[f];
    }
    theta0AnomalyCount += p.theta0AnomalyCount;
    if (p.maxTheta0Deg > maxTheta0Deg) maxTheta0Deg = p.maxTheta0Deg;
    if (p.minTheta0Deg < minTheta0Deg) minTheta0Deg = p.minTheta0Deg;
    boneLenDistortionCount += p.boneLenDistortionCount;
    if (p.maxBoneDistortion > maxBoneDistortion) maxBoneDistortion = p.maxBoneDistortion;
    totalPalmOverStretch += p.totalPalmOverStretch;
    if (p.maxSpreadX > maxSpreadX) maxSpreadX = p.maxSpreadX;
    totalTwoHandCollision += p.totalTwoHandCollision;
    if (p.maxTwoHandPen > maxTwoHandPen) maxTwoHandPen = p.maxTwoHandPen;
    totalActiveBlackKeySideClip += p.totalActiveBlackKeySideClip;
    if (p.maxBlackSideClipPen > maxBlackSideClipPen) maxBlackSideClipPen = p.maxBlackSideClipPen;
    totalActiveFloat += p.totalActiveFloat;
    if (p.maxActiveFloat > maxActiveFloat) maxActiveFloat = p.maxActiveFloat;
    totalUpcomingPrepCross += p.totalUpcomingPrepCross;

    appendCap(nonThumbOrderSamples, p.nonThumbOrderSamples);
    appendCap(thumbCrossSamples, p.thumbCrossSamples);
    appendCap(capsuleSelfSamples, p.capsuleSelfSamples);
    appendCap(sameKeyCrowdingSamples, p.sameKeyCrowdingSamples);
    appendCap(unnaturalFingeringSamples, p.unnaturalFingeringSamples);
    appendCap(excessiveSplaySamples, p.excessiveSplaySamples);
    appendCap(sagittalAnomalySamples, p.sagittalAnomalySamples);
    appendCap(palmStretchSamples, p.palmStretchSamples);
    appendCap(twoHandCollisionSamples, p.twoHandCollisionSamples);
    appendCap(blackSideClipSamples, p.blackSideClipSamples);
    appendCap(activeFloatSamples, p.activeFloatSamples);
    appendCap(upcomingPrepCrossSamples, p.upcomingPrepCrossSamples);

    for (const s of p.badSongs) badSongs.add(s);
    for (const e of p.biomechBadEntries) biomechBadBySong.set(e.songId, e);
    for (const e of p.temporalBadEntries) temporalBadBySong.set(e.songId, e);

    totalGhostKeys += p.totalGhostKeys;
    totalPartialChordDrops += p.totalPartialChordDrops;
    totalRolledChordDrops += p.totalRolledChordDrops;
    totalFingerConflicts += p.totalFingerConflicts;
    totalFingerInversions += p.totalFingerInversions;
    totalOutOfBoundsX += p.totalOutOfBoundsX;
    totalOutOfBoundsBlackZ += p.totalOutOfBoundsBlackZ;
    totalOutOfBoundsWhiteZ += p.totalOutOfBoundsWhiteZ;
    totalClampedReach += p.totalClampedReach;
    totalCrossHandRescues += p.totalCrossHandRescues;
    totalUnreasonableRescues += p.totalUnreasonableRescues;
    if (p.maxRescueJumpSemitones > maxRescueJumpSemitones) maxRescueJumpSemitones = p.maxRescueJumpSemitones;
    totalNoteResurrections += p.totalNoteResurrections;
    totalMidSustainHandSwaps += p.totalMidSustainHandSwaps;
    totalBoomerangJumps += p.totalBoomerangJumps;
    totalTeleportVelocitySpikes += p.totalTeleportVelocitySpikes;
    totalExcessiveSpans += p.totalExcessiveSpans;
    if (p.maxSolverPalmVelKeysPerSec > maxSolverPalmVelKeysPerSec) maxSolverPalmVelKeysPerSec = p.maxSolverPalmVelKeysPerSec;
    errSum += p.errSum;
    if (p.maxErrKeys > maxErrKeys) maxErrKeys = p.maxErrKeys;
    for (let i = 0; i < 100; i++) errBuckets[i] += p.errBuckets[i];
    for (let i = 0; i < 181; i++) {
      pipHist[i] += p.pipHist[i];
      nonThumbDistalHist[i] += p.nonThumbDistalHist[i];
      thumbDistalHist[i] += p.thumbDistalHist[i];
    }
    for (let i = 0; i < 361; i++) dipSignedHist[i] += p.dipSignedHist[i];
    nonThumbTips += p.nonThumbTips;
    thumbTips += p.thumbTips;
    pipOver75Count += p.pipOver75Count;
    dipHyperextensionCount += p.dipHyperextensionCount;
    if (p.maxPipDeg > maxPipDeg) maxPipDeg = p.maxPipDeg;
    if (p.minDipDeg < minDipDeg) minDipDeg = p.minDipDeg;
    totalRolledChords += p.totalRolledChords;
    totalMidRollFingerSwaps += p.totalMidRollFingerSwaps;
    totalTightOverlapSwapsInfo += p.totalTightOverlapSwapsInfo;
    totalRolledWaterfallDefects += p.totalRolledWaterfallDefects;
    appendCap(midRollSwapSamples, p.midRollSwapSamples);
    appendCap(rolledWaterfallSamples, p.rolledWaterfallSamples);
    for (const s of p.topWorst) topWorst.push(s);
    appendCap(ghostSamples, p.ghostSamples);
    appendCap(rolledDropSamples, p.rolledDropSamples);
    appendCap(conflictSamples, p.conflictSamples);
    appendCap(blackZSamples, p.blackZSamples);
    appendCap(unreasonableRescueSamples, p.unreasonableRescueSamples);
    appendCap(boomerangSamples, p.boomerangSamples);
    appendCap(teleportSamples, p.teleportSamples);
    appendCap(resurrectionSamples, p.resurrectionSamples);
    appendCap(spanSamples, p.spanSamples);
  }
  topWorst.sort((a, b) => b.errKeys - a.errKeys);
  if (topWorst.length > TOP_N) topWorst.length = TOP_N;

  const percentile = (pct) => {
    if (totalCheckedTips === 0) return 0;
    const target = Math.ceil(totalCheckedTips * pct);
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

  const histPct = (hist, total, pct, offset = 0) => {
    if (total === 0) return 0;
    const target = Math.ceil(total * pct);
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
    elapsedMs,
    scoreCount,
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
      totalFingerCapsuleSelfIntersect === 0 &&
      totalSameKeyMultiFinger === 0 &&
      totalTipLateralCrowding === 0 &&
      totalUnnaturalAdjacentFingering === 0 &&
      totalTwoHandCollision === 0 &&
      totalActiveBlackKeySideClip === 0 &&
      totalUpcomingPrepCross === 0 &&
      maxErrKeys <= OFFLINE_MAX_ERR_KEYS,
  };
}

async function runOfflineWorker() {
  const { bundlePath, C, leftNodes, rightNodes, bpmMap } = workerData;
  const mod = await import("file:///" + bundlePath.replace(/\\/g, "/"));
  const ev = createOfflineEvaluator(C, mod, leftNodes, rightNodes, bpmMap);
  parentPort.on("message", (msg) => {
    if (msg.type === "task") {
      try {
        ev.evaluateSong(msg.file);
        parentPort.postMessage({ type: "ready" });
      } catch (err) {
        parentPort.postMessage({ type: "error", error: String(err?.stack || err) });
      }
    } else if (msg.type === "stop") {
      parentPort.postMessage({ type: "done", result: ev.getResult() });
    }
  });
  parentPort.postMessage({ type: "ready" });
}

async function runOfflineScan(C, bundlePath, leftNodes, rightNodes, bpmMap, preloadedMod = null) {
  const t0 = Date.now();
  const scoresDir = path.join(ROOT, "public/scores");
  let files = fs
    .readdirSync(scoresDir)
    .filter((f) => f.endsWith(".json"))
    .sort();
  if (FILTER_SONG) {
    const want = FILTER_SONG.endsWith(".json") ? FILTER_SONG : `${FILTER_SONG}.json`;
    files = files.filter((f) => f === want);
    if (files.length === 0) {
      throw new Error(`Song JSON not found for --song ${FILTER_SONG}`);
    }
  }

  if (files.length <= 4) {
    const mod = preloadedMod ?? (await import("file:///" + bundlePath.replace(/\\/g, "/")));
    const ev = createOfflineEvaluator(C, mod, leftNodes, rightNodes, bpmMap);
    for (const file of files) ev.evaluateSong(file);
    return mergeOfflineResults([ev.getResult()], C, Date.now() - t0);
  }

  const numWorkers = Math.max(1, Math.min(os.cpus().length - 1, WORKERS_OVERRIDE ?? 10, files.length));
  let nextIdx = 0;
  const partials = [];

  await new Promise((resolve, reject) => {
    let finished = 0;
    let failed = false;
    const workers = [];
    for (let wi = 0; wi < numWorkers; wi++) {
      const w = new Worker(__filename, {
        workerData: { kind: "offline-audit", bundlePath, C, leftNodes, rightNodes, bpmMap },
      });
      let workerDone = false;
      workers.push(w);
      w.on("message", (msg) => {
        if (failed) return;
        if (msg.type === "ready") {
          if (nextIdx < files.length) {
            w.postMessage({ type: "task", file: files[nextIdx++] });
          } else {
            w.postMessage({ type: "stop" });
          }
        } else if (msg.type === "done") {
          workerDone = true;
          partials.push(msg.result);
          w.terminate().catch(() => {});
          if (++finished === numWorkers) resolve();
        } else if (msg.type === "error") {
          failed = true;
          for (const wk of workers) wk.terminate().catch(() => {});
          reject(new Error(msg.error));
        }
      });
      w.on("error", (err) => {
        if (failed) return;
        failed = true;
        for (const wk of workers) wk.terminate().catch(() => {});
        reject(err);
      });
      w.on("exit", (code) => {
        if (!failed && !workerDone && code !== 0 && finished < numWorkers) {
          failed = true;
          for (const wk of workers) wk.terminate().catch(() => {});
          reject(new Error(`Offline worker exited with code ${code}`));
        }
      });
    }
  });

  return mergeOfflineResults(partials, C, Date.now() - t0);
}
// ---------------------------------------------------------------------------
// Fast pure-Node full-catalog multi-frame jitter, convergence & fingering audit
// ---------------------------------------------------------------------------
async function runFullCatalogMultiFrameAndFingeringAudit(C, preloadedMod = null, fileList = null) {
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

  let mod = preloadedMod;
  if (!mod) {
    const { tmpDir, bundlePath } = buildAuditBundle();
    try {
      mod = await import('file:///' + bundlePath.replace(/\\/g, '/'));
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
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

  // Stream all public/scores/*.json one-by-one so WeakMap caches GC promptly
  const scoresDir = path.join(ROOT, 'public/scores');
  function* iterSongs() {
    const names = Array.isArray(fileList)
      ? fileList
      : fs.readdirSync(scoresDir).filter((x) => x.endsWith('.json')).sort();
    for (const f of names) {
      const id = f.slice(0, -5);
      if (FILTER_SONG && id !== FILTER_SONG) continue;
      const raw = JSON.parse(fs.readFileSync(path.join(scoresDir, f), 'utf8'));
      if (!raw.notes?.length) continue;
      yield {
        id,
        bpm: raw.bpm || 100,
        totalBeats: raw.totalBeats || (raw.notes[raw.notes.length - 1].startBeat + 4),
        notes: assignRolledVoices(raw.notes),
        pedalEvents: raw.pedalEvents || [],
        dynamics: [],
        keySignature: { tonic: 'C', mode: 'major', sharps: 0, labelZh: 'C', labelEn: 'C' },
      };
    }
  }
  let songsScanned = 0;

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
  let idle25StiffCount = 0;
  let idle25MinPipDeg = 180;
  let idle25MaxReachRatio = 0;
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

  for (const song of iterSongs()) {
    songsScanned++;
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
    const isUrtextLockedSong =
      /^etude-hanon-\d+$/.test(song.id) || song.id === 'la-campanella' || song.id === 'mxl-la-campanella';
    for (const rig of [hands.leftRig, hands.rightRig]) {
      const poses = rig.poses;
      for (let pi = 0; pi < poses.length; pi++) {
        const pose = poses[pi];
        const ns = pose.notes;
        const prevPose = pi > 0 ? poses[pi - 1] : null;
        const nextPose = pi + 1 < poses.length ? poses[pi + 1] : null;
        const prev2Pose = pi > 1 ? poses[pi - 2] : null;
        const next2Pose = pi + 2 < poses.length ? poses[pi + 2] : null;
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
        if (!isUrtextLockedSong && (ns.length === 1 || (ns.length === 2 && ns[1].midi - ns[0].midi <= 4))) {
          const allBlackCtx =
            ns.every((x) => getCachedKeySpec(x.midi).isBlack) &&
            (!prevPose || prevPose.notes.every((x) => getCachedKeySpec(x.midi).isBlack)) &&
            (!nextPose || nextPose.notes.every((x) => getCachedKeySpec(x.midi).isBlack));
          if (!allBlackCtx) {
            const isRight = rig === hands.rightRig;
            const hasWhiteInPose = ns.some((x) => !getCachedKeySpec(x.midi).isBlack);
            const hasWhiteNeighbor =
              hasWhiteInPose ||
              (!!prevPose && prevPose.notes.some((x) => !getCachedKeySpec(x.midi).isBlack)) ||
              (!!nextPose && nextPose.notes.some((x) => !getCachedKeySpec(x.midi).isBlack));
            for (const n of ns) {
              if (!getCachedKeySpec(n.midi).isBlack || isHeld(n)) continue;
              if (n.finger !== 1 && n.finger !== 5) continue;
              if (ns.length === 2 && ns.some((m) => m !== n && isHeld(m))) continue;
              const prevWideAnchor =
                !!prevPose &&
                prevPose.notes.length >= 2 &&
                prevPose.notes[prevPose.notes.length - 1].midi - prevPose.notes[0].midi >= 5 &&
                prevPose.notes.some((q) => q.midi === n.midi && q.finger === n.finger);
              let nextWideAnchor =
                !!nextPose &&
                nextPose.notes.length >= 2 &&
                nextPose.notes[nextPose.notes.length - 1].midi - nextPose.notes[0].midi >= 5 &&
                nextPose.notes.some((q) => q.id === n.id || (q.midi === n.midi && q.finger === n.finger));
              // Also honor multi-step continuous holds (polyphonic pedal-point / rolled chord build-up)
              if (!nextWideAnchor) {
                for (let step = 1; step <= 4 && pi + step < poses.length; step++) {
                  const futPose = poses[pi + step];
                  const stillHeld = futPose.notes.some((q) => q.id === n.id && q.finger === n.finger);
                  if (!stillHeld) break;
                  if (
                    futPose.notes.length >= 2 &&
                    futPose.notes[futPose.notes.length - 1].midi - futPose.notes[0].midi >= 5
                  ) {
                    nextWideAnchor = true;
                    break;
                  }
                }
              }
              if (prevWideAnchor || nextWideAnchor) continue;

              if (ns.length === 2) {
                const companion = ns[0] === n ? ns[1] : ns[0];
                // A marked third can keep the thumb on the inside black
                // key when the opposite hand moves to within one tone.
                if (n.finger === 1 && companion.finger === 3 && !getCachedKeySpec(companion.midi).isBlack &&
                    Math.abs(n.midi - companion.midi) >= 3 &&
                    ns.every(m => m.durationBeats >= 1 && song.notes.some(src => src.id === m.id && src.finger === m.finger))) {
                  const other = isRight ? hands.leftRig : hands.rightRig;
                  if (other.poses.some(q => q.beat > pose.beat && q.beat < Math.min(n.release, companion.release) &&
                      q.notes.some(m => m.startBeat === q.beat && (n.midi - m.midi) * (isRight ? 1 : -1) > 0 &&
                        Math.abs(n.midi - m.midi) <= 2))) continue;
                }
                const isWeak34Locked = (adjPose) => {
                  if (!adjPose || adjPose.notes.length !== 2) return false;
                  const [a, b] = adjPose.notes;
                  const adjSpan = b.midi - a.midi;
                  if (adjSpan < 3 || adjSpan > 5) return false;
                  const comp =
                    a.midi === companion.midi && a.finger === companion.finger
                      ? a
                      : b.midi === companion.midi && b.finger === companion.finger
                        ? b
                        : null;
                  if (!comp) return false;
                  const far = comp === a ? b : a;
                  return n.finger === 1 && companion.finger === 2 && (far.finger === 3 || far.finger === 4);
                };
                if (isWeak34Locked(prevPose) || isWeak34Locked(nextPose)) continue;
              }

              const prevMinDist = prevPose
                ? Math.min(...prevPose.notes.map((p) => Math.abs(n.midi - p.midi)))
                : 0;
              const nextMinDist = nextPose
                ? Math.min(...nextPose.notes.map((q) => Math.abs(q.midi - n.midi)))
                : 0;
              const prevMaxDist = prevPose
                ? Math.max(...prevPose.notes.map((p) => Math.abs(n.midi - p.midi)))
                : 0;
              const nextMaxDist = nextPose
                ? Math.max(...nextPose.notes.map((q) => Math.abs(q.midi - n.midi)))
                : 0;
              const hasWideOppositeLeap = (pose, minDist) =>
                !!pose &&
                (minDist >= 12 ||
                  (minDist >= 8 &&
                    pose.notes.some((q) => {
                      const d = Math.abs(q.midi - n.midi);
                      if (d < 8) return false;
                      return n.finger === 1
                        ? q.finger >= 4 && (isRight ? q.midi >= n.midi + 8 : q.midi <= n.midi - 8)
                        : q.finger <= 2 && (isRight ? q.midi <= n.midi - 8 : q.midi >= n.midi + 8);
                    })) ||
                  (minDist >= 5 &&
                    pose.notes.some((q) =>
                      n.finger === 1
                        ? isRight
                          ? q.midi >= n.midi + 10
                          : q.midi <= n.midi - 10
                        : isRight
                          ? q.midi <= n.midi - 10
                          : q.midi >= n.midi + 10,
                    )));
              if (hasWideOppositeLeap(prevPose, prevMinDist) || hasWideOppositeLeap(nextPose, nextMinDist)) {
                continue;
              }

              const prevMax = prevPose ? Math.max(...prevPose.notes.map((p) => p.midi)) : -Infinity;
              const nextMax = nextPose ? Math.max(...nextPose.notes.map((q) => q.midi)) : -Infinity;
              const prevMin = prevPose ? Math.min(...prevPose.notes.map((p) => p.midi)) : Infinity;
              const nextMin = nextPose ? Math.min(...nextPose.notes.map((q) => q.midi)) : Infinity;
              const dirSign = isRight ? 1 : -1;

              // Broken-octave / wide 3-note arpeggio anchor (e.g. 1-2-5 / 5-2-1 spanning >= 9 semitones across 3 single-note poses)
              const matchWide3NoteArpeggio = (pA, pB, pC) => {
                if (!pA || !pB || !pC) return false;
                if (pA.notes.length !== 1 || pB.notes.length !== 1 || pC.notes.length !== 1) return false;
                if (pB.beat - pA.beat > 0.65 + BEAT_EPS || pC.beat - pB.beat > 0.65 + BEAT_EPS) return false;
                const a = pA.notes[0];
                const b = pB.notes[0];
                const c = pC.notes[0];
                if (Math.abs(c.midi - a.midi) < 9) return false;
                const asc =
                  (b.midi - a.midi) * dirSign > 0 &&
                  (c.midi - b.midi) * dirSign > 0 &&
                  a.finger === 1 &&
                  b.finger >= 2 &&
                  b.finger <= 3 &&
                  c.finger >= 4;
                const desc =
                  (b.midi - a.midi) * dirSign < 0 &&
                  (c.midi - b.midi) * dirSign < 0 &&
                  a.finger >= 4 &&
                  b.finger >= 2 &&
                  b.finger <= 3 &&
                  c.finger === 1;
                return asc || desc;
              };
              // 4-note broken-octave / wide arpeggio anchor (e.g. 1-2-3-5 / 1-2-4-5 / 1-2-3-4 spanning >= 11 semitones)
              const matchWide4NoteArpeggio = (pA, pB, pC, pD) => {
                if (!pA || !pB || !pC || !pD) return false;
                if (
                  pA.notes.length !== 1 ||
                  pB.notes.length !== 1 ||
                  pC.notes.length !== 1 ||
                  pD.notes.length !== 1
                ) {
                  return false;
                }
                if (
                  pB.beat - pA.beat > 0.65 + BEAT_EPS ||
                  pC.beat - pB.beat > 0.65 + BEAT_EPS ||
                  pD.beat - pC.beat > 0.65 + BEAT_EPS
                ) {
                  return false;
                }
                const a = pA.notes[0];
                const b = pB.notes[0];
                const c = pC.notes[0];
                const d = pD.notes[0];
                if (Math.abs(d.midi - a.midi) < 11) return false;
                const asc =
                  (b.midi - a.midi) * dirSign > 0 &&
                  (c.midi - b.midi) * dirSign > 0 &&
                  (d.midi - c.midi) * dirSign > 0 &&
                  a.finger === 1 &&
                  b.finger >= 2 &&
                  c.finger > b.finger &&
                  d.finger > c.finger &&
                  d.finger >= 4;
                const desc =
                  (b.midi - a.midi) * dirSign < 0 &&
                  (c.midi - b.midi) * dirSign < 0 &&
                  (d.midi - c.midi) * dirSign < 0 &&
                  a.finger >= 4 &&
                  b.finger < a.finger &&
                  c.finger < b.finger &&
                  c.finger >= 2 &&
                  d.finger === 1;
                return asc || desc;
              };
              const prev3Pose = pi > 2 ? poses[pi - 3] : null;
              const next3Pose = pi + 3 < poses.length ? poses[pi + 3] : null;
              // Overlapping rolled-octave arpeggio (single-note f1/f5 chained by shared held notes across <=0.18b steps spanning >=10st)
              const isOverlappingRolledOctave = (() => {
                if (ns.length !== 1) return false;
                const matchesOppositeEdge = (q) =>
                  n.finger === 1
                    ? q.finger >= 4 && (q.midi - n.midi) * dirSign >= 10
                    : q.finger === 1 && (n.midi - q.midi) * dirSign >= 10;
                for (let step = 1; step <= 4 && pi + step < poses.length; step++) {
                  const prevStepPose = poses[pi + step - 1];
                  const curStepPose = poses[pi + step];
                  if (curStepPose.beat - prevStepPose.beat > 0.18 + BEAT_EPS) break;
                  const sharesNote = curStepPose.notes.some((q) =>
                    prevStepPose.notes.some((p) => p.id === q.id),
                  );
                  if (!sharesNote) break;
                  if (curStepPose.notes.some(matchesOppositeEdge)) return true;
                }
                for (let step = 1; step <= 4 && pi - step >= 0; step++) {
                  const nextStepPose = poses[pi - step + 1];
                  const curStepPose = poses[pi - step];
                  if (nextStepPose.beat - curStepPose.beat > 0.18 + BEAT_EPS) break;
                  const sharesNote = curStepPose.notes.some((q) =>
                    nextStepPose.notes.some((p) => p.id === q.id),
                  );
                  if (!sharesNote) break;
                  if (curStepPose.notes.some(matchesOppositeEdge)) return true;
                }
                return false;
              })();
              if (
                ns.length === 1 &&
                (matchWide3NoteArpeggio(pose, nextPose, next2Pose) ||
                  matchWide3NoteArpeggio(prev2Pose, prevPose, pose) ||
                  matchWide4NoteArpeggio(pose, nextPose, next2Pose, next3Pose) ||
                  matchWide4NoteArpeggio(prev3Pose, prev2Pose, prevPose, pose) ||
                  isOverlappingRolledOctave)
              ) {
                continue;
              }

              if (n.finger === 1) {
                const hasTritoneOuterBase = (adjPose) =>
                  !!adjPose &&
                  adjPose.notes.some((q) => Math.abs(q.midi - n.midi) >= 6 && q.finger >= 4);
                const isConnectedPair =
                  !!prevPose &&
                  !!nextPose &&
                  pose.beat - prevPose.beat <= 0.65 + BEAT_EPS &&
                  nextPose.beat - pose.beat <= 0.65 + BEAT_EPS;
                const isBrokenChordOuterApex =
                  ns.length === 1 &&
                  isConnectedPair &&
                  (isRight ? n.midi < prevMin && n.midi < nextMin : n.midi > prevMax && n.midi > nextMax) &&
                  (prevMaxDist >= 7 ||
                    nextMaxDist >= 7 ||
                    (prevMinDist >= 6 && nextMinDist >= 6) ||
                    hasTritoneOuterBase(prevPose) ||
                    hasTritoneOuterBase(nextPose));
                const isWideArpeggioThumbPass =
                  ns.length === 1 &&
                  isConnectedPair &&
                  prevPose.notes.length === 1 &&
                  nextPose.notes.length === 1 &&
                  Math.abs(nextPose.notes[0].midi - prevPose.notes[0].midi) >= 9 &&
                  ((prevPose.notes[0].midi < n.midi &&
                    n.midi < nextPose.notes[0].midi &&
                    (isRight
                      ? prevPose.notes[0].finger >= 3 && nextPose.notes[0].finger >= 2
                      : prevPose.notes[0].finger >= 2 && nextPose.notes[0].finger >= 3)) ||
                    (prevPose.notes[0].midi > n.midi &&
                      n.midi > nextPose.notes[0].midi &&
                      (isRight
                        ? prevPose.notes[0].finger >= 2 && nextPose.notes[0].finger >= 3
                        : prevPose.notes[0].finger >= 3 && nextPose.notes[0].finger >= 2)));
                // Monotone chromatic/scale thumb-under continuation (f3/f4 -> f1(black) -> f2/f3/f4)
                const isChromaticScaleThumbPass =
                  ns.length === 1 &&
                  !!prevPose &&
                  !!nextPose &&
                  prevPose.notes.length === 1 &&
                  nextPose.notes.length === 1 &&
                  pose.beat - prevPose.beat <= 0.55 + BEAT_EPS &&
                  nextPose.beat - pose.beat <= 0.55 + BEAT_EPS &&
                  prevPose.notes[0].finger >= 3 &&
                  nextPose.notes[0].finger >= 2 &&
                  nextPose.notes[0].finger <= 4 &&
                  (n.midi - prevPose.notes[0].midi) * dirSign >= 1 &&
                  (n.midi - prevPose.notes[0].midi) * dirSign <= 4 &&
                  (nextPose.notes[0].midi - n.midi) * dirSign >= 1 &&
                  (nextPose.notes[0].midi - n.midi) * dirSign <= 4;
                // Monotone 2->3->1 / 3->4->1 thumb-under arrival immediately preceding a wide chord (span >= 8st)
                const isThumbUnderIntoWideChord =
                  ns.length === 1 &&
                  !!prev2Pose &&
                  !!prevPose &&
                  !!nextPose &&
                  prev2Pose.notes.length === 1 &&
                  prevPose.notes.length === 1 &&
                  nextPose.notes.length >= 2 &&
                  prevPose.beat - prev2Pose.beat <= 0.55 + BEAT_EPS &&
                  pose.beat - prevPose.beat <= 0.55 + BEAT_EPS &&
                  nextPose.beat - pose.beat <= 0.75 + BEAT_EPS &&
                  prevPose.notes[0].finger >= 3 &&
                  prev2Pose.notes[0].finger < prevPose.notes[0].finger &&
                  (prevPose.notes[0].midi - prev2Pose.notes[0].midi) * dirSign >= 1 &&
                  (prevPose.notes[0].midi - prev2Pose.notes[0].midi) * dirSign <= 5 &&
                  (n.midi - prevPose.notes[0].midi) * dirSign >= 1 &&
                  (n.midi - prevPose.notes[0].midi) * dirSign <= 2 &&
                  nextPose.notes[nextPose.notes.length - 1].midi - nextPose.notes[0].midi >= 8;
                if (
                  isBrokenChordOuterApex ||
                  isWideArpeggioThumbPass ||
                  isChromaticScaleThumbPass ||
                  isThumbUnderIntoWideChord
                ) {
                  continue;
                }
                const whiteNeighborCtx =
                  hasWhiteInPose ||
                  (!!prevPose && prevPose.notes.some((x) => !getCachedKeySpec(x.midi).isBlack)) ||
                  (!!nextPose && nextPose.notes.some((x) => !getCachedKeySpec(x.midi).isBlack));
                if (!whiteNeighborCtx) continue;
                badFingeringThumbOnBlack++;
                break;
              }

              const isOuterPeak =
                ns.length === 1 &&
                (isRight
                  ? n.midi >= prevMax &&
                    n.midi >= nextMax &&
                    (n.midi > prevMax ||
                      n.midi > nextMax ||
                      (!!prevPose && prevMin < n.midi) ||
                      (!!nextPose && nextMin < n.midi))
                  : n.midi <= prevMin &&
                    n.midi <= nextMin &&
                    (n.midi < prevMin ||
                      n.midi < nextMin ||
                      (!!prevPose && prevMax > n.midi) ||
                      (!!nextPose && nextMax > n.midi)));
              if (!isOuterPeak && hasWhiteNeighbor) {
                badFingeringThumbOnBlack++;
                break;
              }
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
              const totalL = ch.lengths[0] + ch.lengths[1] + ch.lengths[2];
              const reachRatio = totalL > 1e-6 ? ch.currentTipLocal.distanceTo(ch.restPosAligned[0]) / totalL : 0;
              if (ch.lastPipBendDeg < idle25MinPipDeg) idle25MinPipDeg = ch.lastPipBendDeg;
              if (reachRatio > idle25MaxReachRatio) idle25MaxReachRatio = reachRatio;
              // Detect ramrod-straight "chopstick" idle non-thumb fingers (PIP < 24° and reach > 0.92 * totalL)
              if (ch.lastPipBendDeg < 24 && reachRatio > 0.92) idle25StiffCount++;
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
    songsScanned,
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
    idle25StiffCount,
    idle25MinPipDeg: idle25MinPipDeg === 180 ? 0 : +idle25MinPipDeg.toFixed(1),
    idle25MaxReachRatio: +idle25MaxReachRatio.toFixed(3),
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
      twoHandThumbCross === 0 &&
      idleThumbStretch === 0 &&
      idleSpanExcessive === 0 &&
      idleThumbIntoActiveHand === 0 &&
      idle25ClawCount === 0 &&
      idle25StiffCount === 0 &&
      badFingeringSmallIntervalOuter === 0 &&
      badFingeringWeak34OnThird === 0 &&
      badFingeringThumbOnBlack === 0 &&
      badFingeringIdleSqueeze === 0 &&
      sheetVsHandFingeringMismatch === 0 &&
      liveTwoHand3DCollisions === 0 &&
      liveTwoHandThumbCross === 0 &&
      liveReattackWhiplash === 0 &&
      hanonPassed,
  };
}

function mergeMultiframeResults(partials, elapsedMs) {
  let songsScanned = 0;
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
  let idle25StiffCount = 0;
  let idle25MinPipDeg = 180;
  let idle25MaxReachRatio = 0;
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

  for (const p of partials) {
    songsScanned += p.songsScanned;
    totalProbes += p.totalProbes;
    palmJitterReversals += p.palmJitterReversals;
    fingerJitterReversals += p.fingerJitterReversals;
    if (p.maxOscAmp > maxOscAmp) maxOscAmp = p.maxOscAmp;
    nonConvergingPausedFrames += p.nonConvergingPausedFrames;
    idleHandEncroach += p.idleHandEncroach;
    twoHandThumbCross += p.twoHandThumbCross;
    idleThumbStretch += p.idleThumbStretch;
    idleSpanExcessive += p.idleSpanExcessive;
    idleThumbIntoActiveHand += p.idleThumbIntoActiveHand;
    idle25ClawCount += p.idle25ClawCount;
    if (p.idle25MaxPipDeg > idle25MaxPipDeg) idle25MaxPipDeg = p.idle25MaxPipDeg;
    if (p.idle25MinTheta2Deg < idle25MinTheta2Deg) idle25MinTheta2Deg = p.idle25MinTheta2Deg;
    idle25StiffCount += p.idle25StiffCount;
    if (p.idle25MinPipDeg > 0 && p.idle25MinPipDeg < idle25MinPipDeg) {
      idle25MinPipDeg = p.idle25MinPipDeg;
    }
    if (p.idle25MaxReachRatio > idle25MaxReachRatio) idle25MaxReachRatio = p.idle25MaxReachRatio;
    badFingeringSmallIntervalOuter += p.badFingeringSmallIntervalOuter;
    badFingeringWeak34OnThird += p.badFingeringWeak34OnThird;
    badFingeringThumbOnBlack += p.badFingeringThumbOnBlack;
    badFingeringIdleSqueeze += p.badFingeringIdleSqueeze;
    sheetVsHandFingeringMismatch += p.sheetVsHandFingeringMismatch;
    if (p.hanonThumbGapKeys !== null) {
      hanonThumbGapKeys = p.hanonThumbGapKeys;
      hanonLeftThumbX = p.hanonLeftThumbX;
      hanonRightThumbX = p.hanonRightThumbX;
      hanonPassed = hanonPassed && p.hanonPassed;
    }
    liveTwoHand3DCollisions += p.liveTwoHand3DCollisions;
    liveTwoHandThumbCross += p.liveTwoHandThumbCross;
    liveReattackWhiplash += p.liveReattackWhiplash;
    if (p.maxLivePen > maxLivePen) maxLivePen = p.maxLivePen;
    for (const s of p.liveCollisionSamples || []) {
      if (liveCollisionSamples.length < 12) liveCollisionSamples.push(s);
    }
    for (const s of p.liveWhiplashSamples || []) {
      if (liveWhiplashSamples.length < 12) liveWhiplashSamples.push(s);
    }
  }

  return {
    songsScanned,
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
    idle25StiffCount,
    idle25MinPipDeg: idle25MinPipDeg === 180 ? 0 : +idle25MinPipDeg.toFixed(1),
    idle25MaxReachRatio: +idle25MaxReachRatio.toFixed(3),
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
      twoHandThumbCross === 0 &&
      idleThumbStretch === 0 &&
      idleSpanExcessive === 0 &&
      idleThumbIntoActiveHand === 0 &&
      idle25ClawCount === 0 &&
      idle25StiffCount === 0 &&
      badFingeringSmallIntervalOuter === 0 &&
      badFingeringWeak34OnThird === 0 &&
      badFingeringThumbOnBlack === 0 &&
      badFingeringIdleSqueeze === 0 &&
      sheetVsHandFingeringMismatch === 0 &&
      liveTwoHand3DCollisions === 0 &&
      liveTwoHandThumbCross === 0 &&
      liveReattackWhiplash === 0 &&
      hanonPassed,
  };
}

async function runMultiframeWorker() {
  const { bundlePath, C, files } = workerData;
  const mod = await import('file:///' + bundlePath.replace(/\\/g, '/'));
  const result = await runFullCatalogMultiFrameAndFingeringAudit(C, mod, files);
  parentPort.postMessage({ type: 'done', result });
}

async function runFullCatalogMultiFrameParallel(C, bundlePath, preloadedMod = null) {
  const t0 = Date.now();
  const scoresDir = path.join(ROOT, 'public/scores');
  const allFiles = fs
    .readdirSync(scoresDir)
    .filter((x) => x.endsWith('.json'))
    .sort();
  const avail =
    typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length;
  const numWorkers = WORKERS_OVERRIDE ?? Math.max(1, Math.min(avail || 2, 4));
  if (FILTER_SONG || numWorkers <= 1 || allFiles.length <= 16) {
    return runFullCatalogMultiFrameAndFingeringAudit(C, preloadedMod);
  }

  // Round-robin distribution balances large classical/etude scores evenly across shards
  const buckets = Array.from({ length: numWorkers }, () => []);
  for (let i = 0; i < allFiles.length; i++) {
    buckets[i % numWorkers].push(allFiles[i]);
  }

  const partials = await Promise.all(
    buckets.map(
      (files) =>
        new Promise((resolve, reject) => {
          const w = new Worker(__filename, {
            workerData: { kind: 'multiframe-audit', bundlePath, C, files },
          });
          let settled = false;
          w.on('message', (msg) => {
            if (msg?.type === 'done' && !settled) {
              settled = true;
              w.terminate().catch(() => {});
              resolve(msg.result);
            }
          });
          w.on('error', (err) => {
            if (!settled) {
              settled = true;
              reject(err);
            }
          });
          w.on('exit', (code) => {
            if (!settled && code !== 0) {
              settled = true;
              reject(new Error(`Multiframe worker exited with code ${code}`));
            }
          });
        }),
    ),
  );

  return mergeMultiframeResults(partials, Date.now() - t0);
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

  let sharedBundle = null;
  let sharedMod = null;
  try {
    if (RUN_OFFLINE || RUN_MULTIFRAME) {
      sharedBundle = buildAuditBundle();
      if (RUN_MULTIFRAME) {
        sharedMod = await import('file:///' + sharedBundle.bundlePath.replace(/\\/g, '/'));
      }
    }

    if (RUN_OFFLINE) {
      const leftNodes = loadGlbNodes('public/models/hands/left.glb');
      const rightNodes = loadGlbNodes('public/models/hands/right.glb');
      offline = await runOfflineScan(C, sharedBundle.bundlePath, leftNodes, rightNodes, bpmMap, sharedMod);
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
    multiframe = await runFullCatalogMultiFrameParallel(C, sharedBundle.bundlePath, sharedMod);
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
      console.log(`idle25StiffCount (PIP<24&r>0.92): ${multiframe.idle25StiffCount} (minPip=${multiframe.idle25MinPipDeg}°, maxReach=${multiframe.idle25MaxReachRatio}L)`);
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
  } finally {
    if (sharedBundle) {
      fs.rmSync(sharedBundle.tmpDir, { recursive: true, force: true });
    }
  }

  if (FLAG_JSON) {
    console.log(JSON.stringify({ offline, multiframe, live }, null, 2));
  }

  const allPassed = (!offline || offline.passed) && (!multiframe || multiframe.passed) && (!live || live.passed);
  process.exitCode = allPassed ? 0 : 1;
}

if (isMainThread) {
  main().catch((err) => {
    console.error('[fatal]', err);
    process.exit(2);
  });
} else if (workerData?.kind === 'offline-audit') {
  runOfflineWorker().catch((err) => {
    console.error('[worker fatal]', err);
    process.exit(2);
  });
} else if (workerData?.kind === 'multiframe-audit') {
  runMultiframeWorker().catch((err) => {
    console.error('[multiframe worker fatal]', err);
    process.exit(2);
  });
}
