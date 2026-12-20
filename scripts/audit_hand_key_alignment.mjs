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
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import * as THREE from 'three';
import { transformSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

// ---------------------------------------------------------------------------
// CLI flags
// ---------------------------------------------------------------------------
const args = process.argv.slice(2);
const FLAG_LIVE = args.includes('--live');
const FLAG_LIVE_ONLY = args.includes('--live-only');
const FLAG_JSON = args.includes('--json');
const songArgIdx = args.indexOf('--song');
const FILTER_SONG = songArgIdx >= 0 ? args[songArgIdx + 1] : null;
const RUN_OFFLINE = !FLAG_LIVE_ONLY;
const RUN_LIVE = FLAG_LIVE || FLAG_LIVE_ONLY;

// Thresholds
const OFFLINE_MAX_ERR_KEYS = 0.40;
const LIVE_MAX_ERR_KEYS = 0.35;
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
    0.12,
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

  const blackShiftMatch = handsSrc.match(
    /const blackShiftZ\s*=\s*isWideBlackChord\s*\?\s*([+-]?[0-9.]+)\s*:\s*thumbNeedsBlack\s*\?\s*([+-]?[0-9.]+)\s*:\s*needsBlackReach\s*\?\s*([+-]?[0-9.]+)/,
  );
  const BLACK_SHIFT_WIDE_Z = blackShiftMatch ? Number(blackShiftMatch[1]) : -0.14;
  const BLACK_SHIFT_THUMB_Z = blackShiftMatch ? Number(blackShiftMatch[2]) : -0.24;
  const BLACK_SHIFT_Z = blackShiftMatch ? Number(blackShiftMatch[3]) : -0.18;

  // Base palm position offsets
  const palmYMatch = handsSrc.match(/WHITE_KEY_TOP_Y\s*\+\s*([0-9.]+)\s*-\s*wideArchDropY/);
  const PALM_BASE_Y_OFFSET = palmYMatch ? Number(palmYMatch[1]) : 0.48;
  const palmZMatch = handsSrc.match(/targetPalmZ\s*=\s*KEY_FRONT_Z\s*\+\s*([0-9.]+)/);
  const PALM_BASE_Z_OFFSET = palmZMatch ? Number(palmZMatch[1]) : 1.04;

  const tipYThumbMatch = handsSrc.match(/tmpVecB\.y\s*\+=\s*chain\.isThumb\s*\?\s*([0-9.]+)\s*:\s*([0-9.]+)/);
  const TIP_Y_PAD_THUMB = tipYThumbMatch ? Number(tipYThumbMatch[1]) : 0.042;
  const TIP_Y_PAD_FINGER = tipYThumbMatch ? Number(tipYThumbMatch[2]) : 0.036;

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
    MIN_PALM_SEPARATION_X,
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
    PALM_BASE_Y_OFFSET,
    PALM_BASE_Z_OFFSET,
    TIP_Y_PAD_THUMB,
    TIP_Y_PAD_FINGER,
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

async function loadLiveHandReachModule() {
  const tsPath = path.join(ROOT, 'src/utils/handReach.ts');
  const tsSource = fs.readFileSync(tsPath, 'utf8');
  const { code } = transformSync(tsSource, {
    loader: 'ts',
    format: 'esm',
    target: 'es2022',
    sourcefile: tsPath,
  });
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
  return import(dataUrl);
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

  let extended = false;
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

    anchorCount += bNotes.length;
    anchorMinMidi = nextMinMidi;
    anchorMaxMidi = nextMaxMidi;
    anchorMinStart = bMinStart;
    anchorMinEnd = nextMinEnd;
    anchorMaxEnd = nextMaxEnd;
    rollDir = nextRollDir;
    extended = true;
  }

  return {
    cutoff: extended ? anchorMinStart - BEAT_EPS : baseCutoff,
    baseCutoff,
    isRolled: extended,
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
  const blackLiftY = needsBlackReach ? C.BLACK_KEY_HEIGHT * 0.5 : 0;
  const weightDropY = maxVel * 0.08;
  const wideArchDropY = wideT * C.WIDE_ARCH_DROP_Y;
  const targetPalmY = C.WHITE_KEY_TOP_Y + C.PALM_BASE_Y_OFFSET - wideArchDropY + blackLiftY - weightDropY;

  const isWideBlackChord = needsBlackReach && activeSpanX >= C.WHITE_KEY_PITCH * C.WIDE_BLACK_SPAN_KEYS;
  const blackShiftZ = isWideBlackChord
    ? C.BLACK_SHIFT_WIDE_Z
    : thumbNeedsBlack
      ? C.BLACK_SHIFT_THUMB_Z
      : needsBlackReach
        ? C.BLACK_SHIFT_Z
        : 0;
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
    targetRoll: -rig.sign * 0.025,
    targetPitch: 0.02 + maxVel * 0.05,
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
  const gap = rawRight - rawLeft;
  if (gap >= C.MIN_PALM_SEPARATION_X) return;

  const deficit = C.MIN_PALM_SEPARATION_X - gap;
  if (left.hasActive && !right.hasActive) {
    right.targetPalmX = rawRight + deficit;
    const pushR = right.targetPalmX - rawRight;
    right.targetYaw = Math.min(0.18, (pushR / (C.WHITE_KEY_PITCH * 2.4)) * 0.16);
    return;
  }
  if (right.hasActive && !left.hasActive) {
    left.targetPalmX = rawLeft - deficit;
    const pushL = rawLeft - left.targetPalmX;
    left.targetYaw = -Math.min(0.18, (pushL / (C.WHITE_KEY_PITCH * 2.4)) * 0.16);
    return;
  }

  const mid =
    left.hasActive && right.hasActive && rawRight < rawLeft
      ? (left.activeMeanX + right.activeMeanX) * 0.5
      : (rawLeft + rawRight) * 0.5;

  let desiredLeft = mid - C.MIN_PALM_SEPARATION_X * 0.5;
  let desiredRight = mid + C.MIN_PALM_SEPARATION_X * 0.5;

  if (left.hasActive && right.hasActive) {
    const minAllowedLeft = left.activeMeanX - C.MAX_PUSH_REACH_OFFSET_X;
    const maxAllowedRight = right.activeMeanX + C.MAX_PUSH_REACH_OFFSET_X;
    if (desiredLeft < minAllowedLeft) {
      const overflow = minAllowedLeft - desiredLeft;
      desiredLeft = minAllowedLeft;
      desiredRight = Math.min(maxAllowedRight, desiredRight + overflow);
    } else if (desiredRight > maxAllowedRight) {
      const overflow = desiredRight - maxAllowedRight;
      desiredRight = maxAllowedRight;
      desiredLeft = Math.max(minAllowedLeft, desiredLeft - overflow);
    }
  }

  const pushL = Math.max(0, rawLeft - desiredLeft);
  const pushR = Math.max(0, desiredRight - rawRight);
  left.targetPalmX = desiredLeft;
  right.targetPalmX = desiredRight;
  left.targetYaw = -Math.min(C.MAX_COLLISION_YAW_RAD, (pushL / (C.WHITE_KEY_PITCH * 2.2)) * 0.24);
  right.targetYaw = Math.min(C.MAX_COLLISION_YAW_RAD, (pushR / (C.WHITE_KEY_PITCH * 2.2)) * 0.24);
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
const _j2 = new THREE.Vector3();
const _tip = new THREE.Vector3();
const _tipWorld = new THREE.Vector3();

function solveActiveTipWorld(chain, targetWorld, palmPose, C, outTipWorld) {
  const scaleX = C.HAND_SCALE * palmPose.spreadX;
  const invScaleX = 1 / scaleX;

  _euler.set(palmPose.targetPitch, palmPose.targetYaw, palmPose.targetRoll, 'YXZ');
  _palmQuat.setFromEuler(_euler);
  _invPalmQuat.copy(_palmQuat).invert();
  _palmCenter.set(palmPose.targetPalmX, palmPose.targetPalmY, palmPose.targetPalmZ);

  _vecB.copy(targetWorld).sub(_palmCenter).applyQuaternion(_invPalmQuat);
  _vecB.x *= invScaleX;
  _vecB.y *= C.INV_HAND_SCALE;
  _vecB.z *= C.INV_HAND_SCALE;

  const j0 = chain.restPosAligned[0];
  const [L0, L1, L2] = chain.lengths;
  const totalLen = chain.totalLen;

  _vecA.subVectors(_vecB, j0);
  const horizDist = Math.hypot(_vecA.x, _vecA.z);
  const yawThreshold = 0.0005;
  let yaw = 0;
  if (horizDist > yawThreshold) {
    const rawYaw = Math.atan2(_vecA.x, -_vecA.z);
    let deltaYaw = rawYaw - chain.restYaw;
    if (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
    else if (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    const maxSplay = C.ACTIVE_MAX_SPLAY_RAD[chain.finger];
    const clampedOffset = Math.max(-maxSplay, Math.min(maxSplay, deltaYaw));
    yaw = chain.restYaw + clampedOffset;
  }

  _forward.set(Math.sin(yaw), 0, -Math.cos(yaw));
  let sFwd = _vecA.dot(_forward);
  if (!chain.isThumb && sFwd < 0.002) sFwd = 0.002;
  let sUp = _vecA.y;

  const maxTotal = totalLen * 0.988;
  const minTotal = Math.max(0.015, Math.abs(L0 - L1) + L2 * 0.25);
  let rTotal = Math.hypot(sFwd, sUp);
  if (rTotal > maxTotal) {
    const k = maxTotal / rTotal;
    sFwd *= k;
    sUp *= k;
    rTotal = maxTotal;
  } else if (rTotal < minTotal) {
    if (rTotal < 1e-4) {
      sFwd = minTotal * 0.6;
      sUp = -minTotal * 0.8;
    } else {
      const k = minTotal / rTotal;
      sFwd *= k;
      sUp *= k;
    }
    rTotal = minTotal;
  }

  const phiDeg = chain.isThumb ? 12 : targetWorld._isBlack ? 34 : 44;
  const stretchT = Math.max(0, Math.min(1, (rTotal / totalLen - 0.56) / 0.36));
  const phiMin = chain.isThumb ? 5 : 16;
  const phiRad = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(phiDeg, phiMin, stretchT));

  let p2Fwd = sFwd - L2 * Math.cos(phiRad);
  let p2Up = sUp + L2 * Math.sin(phiRad);
  const max2 = (L0 + L1) * 0.992;
  const min2 = Math.abs(L0 - L1) + 0.003;
  let d2 = Math.hypot(p2Fwd, p2Up);
  if (d2 > max2) {
    const dirAngle = Math.atan2(-sUp, sFwd);
    const blendPhi = THREE.MathUtils.lerp(phiRad, dirAngle, 0.72);
    p2Fwd = sFwd - L2 * Math.cos(blendPhi);
    p2Up = sUp + L2 * Math.sin(blendPhi);
    d2 = Math.hypot(p2Fwd, p2Up);
    if (d2 > max2) {
      const k = max2 / d2;
      p2Fwd *= k;
      p2Up *= k;
    }
  } else if (d2 < min2) {
    const k = min2 / Math.max(1e-4, d2);
    p2Fwd *= k;
    p2Up *= k;
  }

  _j2.copy(j0).addScaledVector(_forward, p2Fwd).addScaledVector(WORLD_UP, p2Up);
  _vecB.copy(j0).addScaledVector(_forward, sFwd).addScaledVector(WORLD_UP, sUp).sub(_j2);
  const len2 = _vecB.length();
  if (len2 > 1e-5) {
    _vecB.multiplyScalar(L2 / len2);
  } else {
    _vecB
      .copy(_forward)
      .multiplyScalar(L2 * Math.cos(phiRad))
      .addScaledVector(WORLD_UP, -L2 * Math.sin(phiRad));
  }
  _tip.copy(_j2).add(_vecB);

  outTipWorld
    .set(_tip.x * scaleX, _tip.y * C.HAND_SCALE, _tip.z * C.HAND_SCALE)
    .applyQuaternion(_palmQuat)
    .add(_palmCenter);

  return {
    clampedReach: rTotal >= maxTotal - 1e-5,
    splayRawDeg: THREE.MathUtils.radToDeg(
      horizDist > 0.008 ? Math.atan2(_vecA.x, -_vecA.z) - chain.restYaw : 0,
    ),
    splayUsedDeg: THREE.MathUtils.radToDeg(yaw - chain.restYaw),
  };
}

// ---------------------------------------------------------------------------
// Offline full-catalog kinematic & temporal scan
// ---------------------------------------------------------------------------
function runOfflineScan(C, keySpecs, leftRig, rightRig, resolveLiveTwoHand, bpmMap) {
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
    const notes = (data.notes || [])
      .filter((n) => n && Number.isFinite(n.startBeat) && Number.isFinite(n.durationBeats) && n.durationBeats > BEAT_EPS)
      .slice()
      .sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

    if (notes.length === 0) continue;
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
      resolveLiveTwoHand(effectiveActive, leftFiltered, rightFiltered);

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
          palmKeys: pose.targetPalmX / C.WHITE_KEY_PITCH,
          midis: arr.map((n) => n.midi),
          notes: arr.map((n) => ({ id: n.id, midi: n.midi, release: n.startBeat + n.durationBeats })),
          hasFreshOwnAttack,
          hasRescuedNote,
          isResurrection,
        });
      }

      // Pass 3: solve exact GLB 3-link IK for every active fingertip
      for (const [rig, pose, arr, fArr] of [
        [leftRig, leftPose, leftFiltered, leftFingers],
        [rightRig, rightPose, rightFiltered, rightFingers],
      ]) {
        const span = arr.length > 0 ? arr[arr.length - 1].midi - arr[0].midi : 0;
        for (let k = 0; k < arr.length; k++) {
          const n = arr[k];
          const effF = fArr[k];
          const chain = rig.chains[effF - 1];
          const spec = keySpecs[n.midi];
          const dip = Math.sin(spec.isBlack ? 0.076 : 0.082) *
            (spec.isBlack
              ? C.BLACK_KEY_CENTER_Z + 0.24 - C.KEY_BACK_Z
              : C.KEY_FRONT_Z - 0.34 - C.KEY_BACK_Z) *
            (0.68 + normalizeVelocity(n.velocity) * 0.38);
          const strikeY = (spec.isBlack ? C.WHITE_KEY_TOP_Y + C.BLACK_KEY_HEIGHT : C.WHITE_KEY_TOP_Y) - dip;
          const strikeZ = spec.isBlack
            ? C.BLACK_KEY_CENTER_Z + 0.24
            : C.KEY_FRONT_Z + C.WHITE_STRIKE_Z_OFFSET[effF];
          targetWorld.set(spec.x, strikeY + (chain.isThumb ? C.TIP_Y_PAD_THUMB : C.TIP_Y_PAD_FINGER), strikeZ);
          targetWorld._isBlack = spec.isBlack;

          const ikInfo = solveActiveTipWorld(chain, targetWorld, pose, C, _tipWorld);
          const dxKeys = (_tipWorld.x - spec.x) / C.WHITE_KEY_PITCH;
          const errKeys = Math.abs(dxKeys);

          totalCheckedTips++;
          errSum += errKeys;
          const bucket = Math.min(99, Math.floor(errKeys * 100));
          errBuckets[bucket]++;
          if (errKeys > maxErrKeys) maxErrKeys = errKeys;
          if (ikInfo.clampedReach) totalClampedReach++;

          const oobX = errKeys > OFFLINE_MAX_ERR_KEYS;
          const oobBlackZ = spec.isBlack && (_tipWorld.z < blackZMin || _tipWorld.z > blackZMax);
          const oobWhiteZ = !spec.isBlack && (_tipWorld.z < whiteZMin || _tipWorld.z > whiteZMax);

          if (oobX) {
            totalOutOfBoundsX++;
            badSongs.add(songId);
          }
          if (oobBlackZ) {
            totalOutOfBoundsBlackZ++;
            badSongs.add(songId);
            if (blackZSamples.length < TOP_N) {
              blackZSamples.push({
                songId,
                beat: +beat.toFixed(3),
                hand: rig.hand,
                midi: n.midi,
                finger: effF,
                tipZ: +_tipWorld.z.toFixed(3),
                range: `[${blackZMin.toFixed(2)}, ${blackZMax.toFixed(2)}]`,
                errKeys: +errKeys.toFixed(3),
              });
            }
          }
          if (oobWhiteZ) {
            totalOutOfBoundsWhiteZ++;
          }

          if (topWorst.length < TOP_N || errKeys > topWorst[TOP_N - 1].errKeys) {
            pushTopWorst({
              songId,
              beat: +beat.toFixed(3),
              hand: rig.hand,
              midi: n.midi,
              finger: effF,
              isBlack: spec.isBlack,
              errKeys: +errKeys.toFixed(4),
              dxKeys: +dxKeys.toFixed(4),
              tipZ: +_tipWorld.z.toFixed(3),
              span,
              poly: arr.length,
              clampedReach: ikInfo.clampedReach,
              splayDeg: +ikInfo.splayUsedDeg.toFixed(1),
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

  return {
    elapsedMs: Date.now() - t0,
    scoreCount: files.length,
    totalFrames,
    totalCheckedTips,
    sharedHandReachWired: C.sharedHandReachWired,
    planHandsPrunesReleased: C.planHandsPrunesReleased,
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
    maxRescueJumpSemitones: +maxRescueJumpSemitones.toFixed(1),
    totalNoteResurrections,
    totalMidSustainHandSwaps,
    totalBoomerangJumps,
    totalTeleportVelocitySpikes,
    maxSolverPalmVelKeysPerSec: +maxSolverPalmVelKeysPerSec.toFixed(1),
    totalExcessiveSpans,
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
    passed:
      totalGhostKeys === 0 &&
      totalPartialChordDrops === 0 &&
      totalRolledChordDrops === 0 &&
      totalFingerConflicts === 0 &&
      totalFingerInversions === 0 &&
      totalOutOfBoundsX === 0 &&
      totalOutOfBoundsBlackZ === 0 &&
      totalUnreasonableRescues === 0 &&
      totalNoteResurrections === 0 &&
      totalMidSustainHandSwaps === 0 &&
      totalBoomerangJumps === 0 &&
      totalTeleportVelocitySpikes === 0 &&
      totalExcessiveSpans === 0,
  };
}

// ---------------------------------------------------------------------------
// Live Playwright WebGL runtime probe (`--live`)
// ---------------------------------------------------------------------------
const LIVE_TARGETS = [
  { id: 'beg-donkey', label: 'beg-donkey 00:05 (M2B3, orig Gb2 ghost)', beat: 8.1, fallbackTotalBeats: 254.848, extraBeats: [8.848, 9.5] },
  { id: 'pop-582', label: 'pop-582 M9 (清明雨上)', beat: 33.0, fallbackTotalBeats: 261.0, extraBeats: [34.0, 35.0] },
  { id: 'pop-215', label: 'pop-215 M9 (匆匆那年)', beat: 32.0, fallbackTotalBeats: 536.0, extraBeats: [33.0, 34.0] },
  { id: 'pop-eason-fushishanxia', label: 'pop-eason-fushishanxia (富士山下)', beat: 96.0, fallbackTotalBeats: 432.0, extraBeats: [100.0, 108.0] },
  { id: 'la-campanella', scoreId: 'mxl-la-campanella', label: 'la-campanella / mxl-la-campanella (钟)', beat: 64.0, fallbackTotalBeats: 447.0, extraBeats: [80.0, 120.0] },
  { id: 'ost-luv-letter', label: 'ost-luv-letter M8 (Luv Letter 00:20/00:21)', beat: 28.5, fallbackTotalBeats: 320.0, extraBeats: [29.5, 32.5] },
  { id: 'ost-cornfield-chase', label: 'ost-cornfield-chase (Interstellar held-note span b=19/63/147)', beat: 19.0, fallbackTotalBeats: 190.5, extraBeats: [63.25, 109.5, 147.0] },
  {
    id: 'ost-croatian-rhapsody',
    label: 'ost-croatian-rhapsody (Croatian Rhapsody RH no-teleport & LH rolled 5-2-1 b=16/24)',
    beat: 16.17,
    fallbackTotalBeats: 328.0,
    extraBeats: [16.42, 17.42, 17.67, 24.17, 24.3, 25.67],
    minRightMidi: 56,
    requiredTipsByBeat: {
      '24.3': [
        { hand: 'left', midi: 33, finger: 5 },
        { hand: 'left', midi: 40, finger: 2 },
        { hand: 'left', midi: 45, finger: 1 },
      ],
    },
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

            song_entry['ghostKeys'] += len(ghosts) + len(extra_tips)
            song_entry['totalTips'] += len(tips)
            if sample_max_err > song_entry['maxErrKeys']:
                song_entry['maxErrKeys'] = sample_max_err
            if len(ghosts) > 0 or len(extra_tips) > 0 or sample_max_err >= max_err_limit or len(right_low_violations) > 0 or len(missing_required) > 0:
                song_entry['passed'] = False

            song_entry['samples'].append({
                'beat': beat,
                'litCount': len(lit_keys),
                'tipCount': len(tips),
                'ghosts': ghosts,
                'extraTips': extra_tips,
                'rightLowViolations': right_low_violations,
                'missingRequired': missing_required,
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
  const handReachMod = await loadLiveHandReachModule();
  const bpmMap = loadSongBpmMap();

  let offline = null;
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
    offline = runOfflineScan(C, keySpecs, leftRig, rightRig, handReachMod.resolvePhysicalTwoHandNotes, bpmMap);
    if (!FLAG_JSON) {
      console.log('\n--- Offline Full-Catalog Kinematic & Temporal Scan ---');
      console.log(`Scores scanned              : ${offline.scoreCount} (${offline.elapsedMs} ms)`);
      console.log(`Active frames (start+end)   : ${offline.totalFrames}`);
      console.log(`Active fingertips           : ${offline.totalCheckedTips}`);
      console.log(`Ghost lit keys              : ${offline.totalGhostKeys}`);
      console.log(`Partial chord drops         : ${offline.totalPartialChordDrops}`);
      console.log(`Rolled chord premature drops: ${offline.totalRolledChordDrops}`);
      console.log(`Finger conflicts            : ${offline.totalFingerConflicts}`);
      console.log(`Finger inversions           : ${offline.totalFingerInversions}`);
      console.log(`Out-of-bounds X (>0.4)      : ${offline.totalOutOfBoundsX}`);
      console.log(`Out-of-bounds black Z       : ${offline.totalOutOfBoundsBlackZ}`);
      console.log(`Out-of-bounds white Z       : ${offline.totalOutOfBoundsWhiteZ} (info)`);
      console.log(`Clamped IK reach            : ${offline.totalClampedReach} (info)`);
      console.log(`Cross-hand rescues (total)  : ${offline.totalCrossHandRescues} (maxJump=${offline.maxRescueJumpSemitones}st)`);
      console.log(`Unreasonable rescues        : ${offline.totalUnreasonableRescues}`);
      console.log(`Note resurrections          : ${offline.totalNoteResurrections}`);
      console.log(`Mid-sustain hand swaps      : ${offline.totalMidSustainHandSwaps}`);
      console.log(`Boomerang jumps (<=0.6s)    : ${offline.totalBoomerangJumps}`);
      console.log(`Teleport/velocity spikes    : ${offline.totalTeleportVelocitySpikes} (maxSolverVel=${offline.maxSolverPalmVelKeysPerSec} keys/s)`);
      console.log(`Excessive active spans      : ${offline.totalExcessiveSpans}`);
      console.log(
        `Error (keys)                : mean=${offline.meanErrKeys}, p95=${offline.p95ErrKeys}, p99=${offline.p99ErrKeys}, max=${offline.maxErrKeys}`,
      );
      console.log(`Affected songs              : ${offline.badSongCount}`);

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
          console.log(`    beat=${s.beat} lit=${s.litCount} tips=${s.tipCount} ghosts=${JSON.stringify(s.ghosts)} maxErr=${s.maxErrKeys}${wt}${rlv}${mreq}`);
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
    console.log(JSON.stringify({ offline, live }, null, 2));
  }

  const allPassed = (!offline || offline.passed) && (!live || live.passed);
  process.exit(allPassed ? 0 : 1);
}

main().catch((err) => {
  console.error('[fatal]', err);
  process.exit(2);
});
