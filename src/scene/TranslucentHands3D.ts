import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type {
  FingerNumber,
  Hand,
  KeySignature,
  NoteEvent,
  PlaybackSnapshot,
  SongDefinition,
  VisualizerSettings,
} from '../types/piano';
import {
  formatNoteBadgeText,
  getSongMidiBounds,
  BLACK_KEY_HEIGHT,
  BLACK_KEY_DEPTH,
  BLACK_KEY_WIDTH,
  KEY_BACK_Z,
  KEY_FRONT_Z,
  KEY_RANGE,
  WHITE_KEY_PITCH,
  WHITE_KEY_TOP_Y,
  WHITE_KEY_WIDTH,
} from '../utils/musicTheory';
import {
  buildChordSymbolLookup,
  detectChordSymbol,
  findTrueBassMidiAtBeat,
  type ChordSymbolLookup,
} from '../utils/chordSymbol';
import {
  resolvePhysicalTwoHandNotes,
  MAX_HAND_SPAN_SEMITONES,
  ROLLED_CHORD_MAX_STEP_BEATS,
  ROLLED_CHORD_MAX_SPREAD_BEATS,
  ROLLED_CHORD_MIN_OVERLAP_BEATS,
} from '../utils/handReach';
import {
  COLOR_LH,
  COLOR_LH_BRIGHT,
  COLOR_RH,
  COLOR_RH_BRIGHT,
  getCachedKeySpec,
  mapDynamicIntensity,
  normalizeVelocity,
  type PianoKeyboard3D,
} from './PianoKeyboard3D';

/** Real adult pianist scale relative to 88-key scene (WHITE_KEY_PITCH = 0.242 ≈ 2.36 cm). */
const HAND_SCALE = 11.8;
const INV_HAND_SCALE = 1 / HAND_SCALE;

/** Anatomical bone-name chains in the flat 25-bone WebXR generic-hand skeleton. */
const FINGER_BONE_NAMES: Readonly<Record<FingerNumber, readonly [string, string, string, string]>> = {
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

/** Knuckle-aligned asymmetric horizontal finger spacing calibrated from GLB (RH offsets; mirrored for LH). */
const FINGER_SPREAD_X: Readonly<Record<FingerNumber, number>> = {
  1: -2.55 * WHITE_KEY_PITCH,
  2: -0.95 * WHITE_KEY_PITCH,
  3: 0.15 * WHITE_KEY_PITCH,
  4: 1.15 * WHITE_KEY_PITCH,
  5: 2.05 * WHITE_KEY_PITCH,
};

/** Natural resting finger-landing Z offsets inward from KEY_FRONT_Z on white keys (front apron clear of black keys). */
const WHITE_STRIKE_Z_OFFSET: Readonly<Record<FingerNumber, number>> = {
  1: -0.14, // z = +0.60, thumb rests near front lip on outer side-pad
  2: -0.34, // z = +0.40, cleanly in front of black-key front edge (+0.20)
  3: -0.38, // z = +0.36, longest finger gently deeper while staying clear of black keys
  4: -0.34, // z = +0.40
  5: -0.24, // z = +0.50, shorter pinky closer to front lip
};

/** Natural pianist C-arch resting tip offsets relative to each knuckle (j0) in palm-aligned meters. */
const REST_CURVE_LOCAL: Readonly<
  Record<FingerNumber, { dx: number; dy: number; dz: number; phiDeg: number }>
> = {
  // Natural relaxed pianist arch ("holding an egg lightly"): idle thumb rests comfortably on the
  // white-key front apron beside index, while fingers 2-5 extend forward in a gentle, open C-arch
  // with soft fingertip pads hovering above the keys instead of hooking steeply downward.
  1: { dx: 0.018, dy: -0.006, dz: -0.077, phiDeg: 12 },
  2: { dx: -0.004, dy: -0.013, dz: -0.075, phiDeg: 19 },
  3: { dx: -0.008, dy: -0.014, dz: -0.080, phiDeg: 20 },
  4: { dx: -0.016, dy: -0.013, dz: -0.074, phiDeg: 19 },
  5: { dx: -0.016, dy: -0.009, dz: -0.060, phiDeg: 17 },
};

// Curl unused outer fingers towards a held white-key chord. Keep the extra
// clearance for black keys and crossings, and let attack preparation take over.
const TUCKED_THUMB = { dx: 0.014, dy: -0.010, dz: -0.077, phiDeg: 12 };
const TUCKED_PINKY = { dx: -0.009, dy: -0.013, dz: -0.060, phiDeg: 17 };

function isWhiteChord(active: readonly NoteEvent[]) {
  return active.length >= 3 && active.every(n => !getCachedKeySpec(n.midi).isBlack);
}

// Keep narrow fingertips nearer the key center when the whole chord can
// land on the apron. The wider thumb still needs its full side clearance.
export function whiteKeyOffsetLimit(isThumb: boolean, active: readonly NoteEvent[]) {
  return WHITE_KEY_PITCH * (!isThumb && isWhiteChord(active) ? 0.19 : 0.215);
}

export function idleFingerCurve(f: FingerNumber, active: readonly NoteEvent[]) {
  if ((f === 1 || f === 5) && isWhiteChord(active) && !active.some(n => n.isCrossover)) {
    return f === 1 ? TUCKED_THUMB : TUCKED_PINKY;
  }
  return REST_CURVE_LOCAL[f];
}

/**
 * Physical skin thickness offsets measured directly from `public/models/hands/{left,right}.glb`
 * vertices at `HAND_SCALE = 11.8` (scene units). Distal fingertip values include the mesh extent
 * past the `*-tip` bone (`j3`) along the distal phalanx.
 */
const FINGER_TIP_SKIN_RADIUS: Readonly<Record<FingerNumber, number>> = {
  1: 0.105,
  2: 0.094,
  3: 0.105,
  4: 0.100,
  5: 0.078,
};

const FINGER_J2_SKIN_RADIUS: Readonly<Record<FingerNumber, number>> = {
  1: 0.125,
  2: 0.084,
  3: 0.088,
  4: 0.084,
  5: 0.070,
};

const FINGER_J1_SKIN_RADIUS: Readonly<Record<FingerNumber, number>> = {
  1: 0.130,
  2: 0.116,
  3: 0.120,
  4: 0.120,
  5: 0.086,
};

/** Horizontal skin footprint half-widths (X/Z) in scene units for black-key clearance checks. */
const FINGER_FOOTPRINT_RX: Readonly<Record<FingerNumber, number>> = {
  1: 0.105,
  2: 0.085,
  3: 0.090,
  4: 0.085,
  5: 0.072,
};

const FINGER_FOOTPRINT_RZ: Readonly<Record<FingerNumber, number>> = {
  1: 0.105,
  2: 0.100,
  3: 0.108,
  4: 0.102,
  5: 0.088,
};

/** Active pressed-key fingertip pad elevation above the depressed key surface (clean pad contact). */
const ACTIVE_TIP_Y_PAD: Readonly<Record<FingerNumber, number>> = {
  1: 0.090,
  2: 0.080,
  3: 0.090,
  4: 0.085,
  5: 0.068,
};

/** Smooth world-space key-surface clearance margins (scene units). */
const IDLE_HOVER_MARGIN = 0.030;
const IDLE_JOINT_MARGIN = 0.018;
const IDLE_FEATHER_X = 0.06;
const IDLE_FEATHER_Z = 0.14;
const PALM_CLEARANCE_MARGIN = 0.015;
const PALM_MIN_Y_OFFSET = 0.37;
const ACTIVE_DEEP_CLIP_TOLERANCE = 0.028;

/** Lowest non-thumb metacarpal & ulnar (pinky-side) palm underside points measured from GLB (scene units). */
const PALM_UNDERSIDE_POINTS: ReadonlyArray<{ readonly x: number; readonly y: number; readonly z: number }> = [
  { x: 0.22, y: -0.356, z: -0.41 },
  { x: 0.41, y: -0.326, z: -0.87 },
  { x: 0.05, y: -0.318, z: -0.75 },
  { x: -0.24, y: -0.317, z: -0.85 },
];

const BLACK_KEY_HALF_W = BLACK_KEY_WIDTH * 0.5;
const BLACK_KEY_FRONT_Z = KEY_BACK_Z + BLACK_KEY_DEPTH;
const KEY_MIN_X = getCachedKeySpec(KEY_RANGE.MIN_MIDI).x - WHITE_KEY_WIDTH * 0.5;
const KEY_MAX_X = getCachedKeySpec(KEY_RANGE.MAX_MIDI).x + WHITE_KEY_WIDTH * 0.5;
const BLACK_KEY_XS: Float32Array = (() => {
  const xs: number[] = [];
  for (let m = KEY_RANGE.MIN_MIDI; m <= KEY_RANGE.MAX_MIDI; m++) {
    const spec = getCachedKeySpec(m);
    if (spec.isBlack) xs.push(spec.x);
  }
  return new Float32Array(xs);
})();

/**
 * Zero-allocation lookup of the highest physical key surface under a horizontal footprint `(x, z, radiusX, radiusZ)`.
 * Optional outer feathering (`featherX`, `featherZ`) keeps full black-key height across the entire physical black-key
 * footprint while providing a smooth C1 ramp outside it so sideways glides across black keys never jitter.
 */
function getKeySurfaceHeightAt(
  x: number,
  z: number,
  radiusX: number,
  radiusZ: number,
  featherX = 0,
  featherZ = 0,
): number {
  if (x < KEY_MIN_X - radiusX - featherX || x > KEY_MAX_X + radiusX + featherX) return 0;
  if (z < KEY_BACK_Z - radiusZ - featherZ || z > KEY_FRONT_Z + radiusZ + featherZ) return 0;

  let wz = 0;
  const zHard = BLACK_KEY_FRONT_Z + radiusZ;
  const zSoft = zHard + featherZ;
  if (z <= zHard) {
    wz = 1;
  } else if (featherZ > 0 && z < zSoft) {
    const t = 1 - (z - zHard) / featherZ;
    wz = t * t * (3 - 2 * t);
  }

  if (wz > 0) {
    const xHard = BLACK_KEY_HALF_W + radiusX;
    const xSoft = xHard + featherX;
    let maxW = 0;
    for (let i = 0; i < BLACK_KEY_XS.length; i++) {
      const bx = BLACK_KEY_XS[i];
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
    if (maxW > 0) {
      return WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT * (maxW * wz);
    }
  }

  return WHITE_KEY_TOP_Y;
}

/** Relaxed MCP abduction/splay limits when fingers are hovering/gliding (keeps hand solid, no jelly). */
const IDLE_MAX_SPLAY_RAD: Readonly<Record<FingerNumber, number>> = {
  1: THREE.MathUtils.degToRad(32),
  2: THREE.MathUtils.degToRad(14),
  3: THREE.MathUtils.degToRad(12),
  4: THREE.MathUtils.degToRad(14),
  5: THREE.MathUtils.degToRad(18),
};

/** Anatomical per-finger MCP splay limits while actively pressing a key or yielding around an active neighbor. */
const ACTIVE_MAX_SPLAY_RAD: Readonly<Record<FingerNumber, number>> = {
  1: THREE.MathUtils.degToRad(50),
  2: THREE.MathUtils.degToRad(27),
  3: THREE.MathUtils.degToRad(26),
  4: THREE.MathUtils.degToRad(27),
  5: THREE.MathUtils.degToRad(33),
};

/** Core phalanx capsule radii measured from GLB vertex cross-sections (scene units) for 3D self-clearance. */
const PHALANX_CAPSULE_R: Readonly<Record<FingerNumber, readonly [number, number, number]>> = {
  1: [0.130, 0.095, 0.088],
  2: [0.092, 0.082, 0.076],
  3: [0.092, 0.082, 0.078],
  4: [0.085, 0.076, 0.074],
  5: [0.076, 0.070, 0.064],
};

/** Palm body bounding spheres in aligned scene units (x multiplied by sign * spreadX) for two-hand 3D clearance. */
const PALM_COLLISION_SPHERES: ReadonlyArray<{ readonly x: number; readonly y: number; readonly z: number; readonly r: number }> = [
  { x: 0.0, y: -0.08, z: -0.05, r: 0.25 },
  { x: -0.28, y: -0.10, z: -0.45, r: 0.21 },
  { x: 0.18, y: -0.08, z: -0.62, r: 0.21 },
];

/** Horizontal slot-centering X offsets (scene units) when a white-key finger reaches between adjacent black keys. */
const WHITE_BLACK_SLOT_OFFSET_X: Readonly<Record<number, number>> = {
  0: -0.050,  // C: shift slightly left away from C# (clears even thumb rX=0.084)
  2: 0.0,     // D: centered between C# and D#
  4: 0.050,   // E: shift slightly right away from D#
  5: -0.050,  // F: shift slightly left away from F#
  7: -0.0097, // G: exact geometric midpoint between F# (-0.0694) and G# (+0.0500)
  9: 0.0097,  // A: exact geometric midpoint between G# (-0.0500) and A# (+0.0694)
  11: 0.050,  // B: shift slightly right away from A#
};

/** Side-clip core joint horizontal radii (scene units) for white-key black-alley refinement. */
const SIDE_CLIP_RX: Readonly<Record<FingerNumber, number>> = { 1: 0.084, 2: 0.068, 3: 0.072, 4: 0.068, 5: 0.058 };
const SIDE_CLIP_RZ: Readonly<Record<FingerNumber, number>> = { 1: 0.070, 2: 0.064, 3: 0.066, 4: 0.064, 5: 0.056 };

const WHITE_APRON_MIN_Z = BLACK_KEY_FRONT_Z + 0.145; // +0.345, keeps both tip & steep j2 cleanly clear of black keys
const MIN_ADJ_TIP_GAP_X = WHITE_KEY_PITCH * 0.62; // 0.150 scene units (> 0.55k crowding floor)
const MAX_PALM_SPREAD_X = 1.24;

function getWhiteKeySlotOffsetX(midi: number, tipZ: number): number {
  if (tipZ >= BLACK_KEY_FRONT_Z + 0.085) return 0;
  const pc = ((midi % 12) + 12) % 12;
  const target = WHITE_BLACK_SLOT_OFFSET_X[pc] ?? 0;
  if (target === 0) return 0;
  const t = THREE.MathUtils.smoothstep(BLACK_KEY_FRONT_Z + 0.085 - tipZ, 0, 0.085);
  return target * t;
}

interface BlackKeySidePenResult {
  pen: number;
  targetX: number;
  hasBothWalls: boolean;
}

/** Measures ellipsoid penetration of a world joint into any neighboring black-key wall and returns safe alley correction. */
function measureBlackKeySidePen(
  px: number,
  py: number,
  pz: number,
  rX: number,
  rY: number,
  rZ: number,
  out?: BlackKeySidePenResult,
): BlackKeySidePenResult {
  const res = out ?? { pen: 0, targetX: px, hasBothWalls: false };
  const blackTopY = WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT;
  if (pz - rZ > BLACK_KEY_FRONT_Z || pz + rZ < KEY_BACK_Z || py - rY >= blackTopY - 0.008) {
    res.pen = 0;
    res.targetX = px;
    res.hasBothWalls = false;
    return res;
  }
  let maxPen = 0;
  let leftWall = -Infinity;
  let rightWall = Infinity;
  for (let i = 0; i < BLACK_KEY_XS.length; i++) {
    const bx = BLACK_KEY_XS[i];
    if (bx < px && bx + BLACK_KEY_HALF_W > leftWall) leftWall = bx + BLACK_KEY_HALF_W;
    if (bx >= px && bx - BLACK_KEY_HALF_W < rightWall) rightWall = bx - BLACK_KEY_HALF_W;
    if (bx - px > WHITE_KEY_PITCH) break;
    const dx = Math.max(0, Math.abs(px - bx) - BLACK_KEY_HALF_W);
    if (dx >= rX) continue;
    const dz = pz > BLACK_KEY_FRONT_Z ? pz - BLACK_KEY_FRONT_Z : pz < KEY_BACK_Z ? KEY_BACK_Z - pz : 0;
    if (dz >= rZ) continue;
    const dy = py > blackTopY ? py - blackTopY : py < WHITE_KEY_TOP_Y ? WHITE_KEY_TOP_Y - py : 0;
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
  if (maxPen <= 0) {
    res.pen = 0;
    res.targetX = px;
    res.hasBothWalls = false;
    return res;
  }
  const closeLeft = px - leftWall < WHITE_KEY_PITCH * 0.85;
  const closeRight = rightWall - px < WHITE_KEY_PITCH * 0.85;
  let targetX = px;
  if (closeLeft && closeRight) {
    targetX = 0.5 * (leftWall + rightWall);
  } else if (closeLeft) {
    targetX = Math.max(px, leftWall + rX + 0.003);
  } else if (closeRight) {
    targetX = Math.min(px, rightWall - rX - 0.003);
  }
  res.pen = maxPen;
  res.targetX = targetX;
  res.hasBothWalls = closeLeft && closeRight;
  return res;
}

/** Zero-allocation 3D segment-to-segment minimum distance (Ericson). */
function segSegDist3D(
  a0: THREE.Vector3,
  a1: THREE.Vector3,
  b0: THREE.Vector3,
  b1: THREE.Vector3,
): number {
  const ux = a1.x - a0.x, uy = a1.y - a0.y, uz = a1.z - a0.z;
  const vx = b1.x - b0.x, vy = b1.y - b0.y, vz = b1.z - b0.z;
  const wx = a0.x - b0.x, wy = a0.y - b0.y, wz = a0.z - b0.z;
  const a = ux * ux + uy * uy + uz * uz;
  const b = ux * vx + uy * vy + uz * vz;
  const c = vx * vx + vy * vy + vz * vz;
  const d = ux * wx + uy * wy + uz * wz;
  const e = vx * wx + vy * wy + vz * wz;
  const D = a * c - b * b;
  let sN: number, sD = D;
  let tN: number, tD = D;
  if (D < 1e-8) {
    sN = 0.0; sD = 1.0; tN = e; tD = c;
  } else {
    sN = b * e - c * d;
    tN = a * e - b * d;
    if (sN < 0.0) { sN = 0.0; tN = e; tD = c; }
    else if (sN > sD) { sN = sD; tN = e + b; tD = c; }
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

function pointSegDist3D(p: THREE.Vector3, a0: THREE.Vector3, a1: THREE.Vector3): number {
  const vx = a1.x - a0.x, vy = a1.y - a0.y, vz = a1.z - a0.z;
  const wx = p.x - a0.x, wy = p.y - a0.y, wz = p.z - a0.z;
  const lenSq = vx * vx + vy * vy + vz * vz;
  const t = lenSq > 1e-8 ? THREE.MathUtils.clamp((wx * vx + wy * vy + wz * vz) / lenSq, 0, 1) : 0;
  const dx = p.x - (a0.x + t * vx);
  const dy = p.y - (a0.y + t * vy);
  const dz = p.z - (a0.z + t * vz);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Two-hand collision avoidance constants measured directly from aligned GLB palm + thumb geometry:
 * - Idle hands stay >= 7.4 white keys apart so opposing idle thumbs never overlap.
 * - Close active hands separate laterally within anatomical reach and stagger in Y/Z when adjacent or crossing.
 */
const MIN_PALM_SEPARATION_X = WHITE_KEY_PITCH * 7.6; // 1.839 scene units (active-active lateral buffer)
const IDLE_YIELD_PALM_SEPARATION_X = WHITE_KEY_PITCH * 7.8; // 1.888 scene units (idle hand yields only when close)
const BOTH_IDLE_PALM_SEPARATION_X = WHITE_KEY_PITCH * 7.6; // 1.839 scene units (both hands resting calmly)
const CROSSING_TRIGGER_GAP_X = WHITE_KEY_PITCH * 0.5; // 0.121 scene units
const MAX_PUSH_REACH_OFFSET_X = WHITE_KEY_PITCH * 0.85;
const MAX_COLLISION_YAW_RAD = 0.18;
const CROSSING_LIFT_Y = 0.44;
const CROSSING_UPPER_SHIFT_Z = -0.18;
const CROSSING_LOWER_SHIFT_Z = 0.08;

interface GlassUniforms {
  uOpacity: { value: number };
  uRimBoost: { value: number };
  uRimColor: { value: THREE.Color };
  uWristPos: { value: THREE.Vector3 };
  uWristFwd: { value: THREE.Vector3 };
}

interface FingerChain {
  finger: FingerNumber;
  isThumb: boolean;
  bones: [THREE.Bone, THREE.Bone, THREE.Bone, THREE.Bone];
  /** Rest positions in Armature-local space. */
  restPosArm: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  /** Rest quaternions in Armature-local space. */
  restQuatArm: [THREE.Quaternion, THREE.Quaternion, THREE.Quaternion, THREE.Quaternion];
  /** Rest positions in aligned wrist-origin meter space (`invWq * (p - wt)`). */
  restPosAligned: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  /** Rest bone unit directions between consecutive joints in aligned meter space. */
  restDirAligned: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  /** Exact anatomical rest segment lengths (meters) measured directly from GLB. */
  lengths: [number, number, number];
  /** Precomputed flexor coupling constants & 65-entry monotone reach LUT for fast O(1) IK solve. */
  gamma: number;
  uMax: number;
  minReachable: number;
  reachLut: Float32Array;
  /** Latest solved joint coordinates in aligned meter space (deferred bone commit). */
  solvedJ1Aligned: THREE.Vector3;
  solvedJ2Aligned: THREE.Vector3;
  solvedTipAligned: THREE.Vector3;
  /** Last committed bone joint coordinates to skip unchanged skeleton writes. */
  committedJ1Aligned: THREE.Vector3;
  committedJ2Aligned: THREE.Vector3;
  committedTipAligned: THREE.Vector3;
  bonesCommitted: boolean;
  bonesDirty: boolean;
  /** Snapshotted post-Pass-4 targets for decoupled high-refresh interpolation frames. */
  solvedTargetTipWorld: THREE.Vector3;
  solvedTargetTipLocal: THREE.Vector3;
  /** Natural horizontal yaw angle of the finger in rest pose (rad). */
  restYaw: number;
  /** Current smoothed fingertip position in aligned palm-local meter space (rigid during palm glides). */
  currentTipLocal: THREE.Vector3;
  targetTipLocal: THREE.Vector3;
  /** Post-clearance continuous physical display tip & velocity (aligned palm-local meters, zero overshoot). */
  displayTipLocal: THREE.Vector3;
  displayTipVelLocal: THREE.Vector3;
  displayTipInit: boolean;
  wasActiveLastFrame: boolean;
  isReattacking: boolean;
  lastSolvedPhi: number;
  lastSolvedMaxSplay: number | undefined;
  /** Visual state */
  currentGlow: number;
  targetGlow: number;
  isActive: boolean;
  targetVelocity: number;
  /** Last solved active/idle joint telemetry for read-only audit (zero per-frame allocs). */
  lastActiveMidi: number | null;
  lastJ0World: THREE.Vector3;
  lastTipWorld: THREE.Vector3;
  lastJ1World: THREE.Vector3;
  lastJ2World: THREE.Vector3;
  lastStrikeY: number;
  lastKeyX: number;
  lastKeyZ: number;
  lastIsBlack: boolean;
  /** Last solved sagittal posture & lateral splay angles (degrees) for read-only posture audit. */
  lastSplayUsedDeg: number;
  lastTheta0Deg: number;
  lastTheta1Deg: number;
  lastTheta2Deg: number;
  lastPipBendDeg: number;
  lastDipBendDeg: number;
  lastDeltaYawDeg: number;
}

// Anatomical non-crossing lateral reach windows from wrist in white-key widths (RH; mirrored for LH).
// Calibrated directly against GLB j0X and ACTIVE_MAX_SPLAY_RAD so planned chords stay within errKeys <= 0.30.
const REACH_MIN = [0, -3.55, -1.55, -0.65, 0.35, 1.35];
const REACH_MAX = [0, -0.85, 0.15, 1.05, 2.15, 3.15];

function getThumbMinReachForNotes(notes: readonly NoteEvent[]): number {
  let minX = Infinity;
  let maxX = -Infinity;
  let thumbX: number | null = null;
  let indexX: number | null = null;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const x = getCachedKeySpec(n.midi).x;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (n.finger === 1) thumbX = x;
    else if (n.finger === 2) indexX = x;
  }
  const spanKeys = notes.length >= 2 ? (maxX - minX) / WHITE_KEY_PITCH : 0;
  let thumbMin = THREE.MathUtils.lerp(-2.65, REACH_MIN[1], THREE.MathUtils.smoothstep(spanKeys, 3.5, 5.5));
  if (thumbX !== null && indexX !== null) {
    const d12Keys = Math.abs(indexX - thumbX) / WHITE_KEY_PITCH;
    if (d12Keys > 2.25) {
      thumbMin = Math.max(REACH_MIN[1], Math.min(thumbMin, -0.45 - d12Keys));
    }
  }
  return thumbMin;
}

function getMaxOutwardPushForNotes(
  rig: HandRig,
  notes: readonly NoteEvent[],
  rawX: number,
  spanNotes?: readonly NoteEvent[],
): number {
  if (notes.length === 0) return MAX_PUSH_REACH_OFFSET_X;
  const unit = rig.targetPalmSpreadX * WHITE_KEY_PITCH;
  const thumbMin = getThumbMinReachForNotes(spanNotes ?? notes);
  let maxPush = MAX_PUSH_REACH_OFFSET_X;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const f = n.finger;
    const spec = getCachedKeySpec(n.midi);
    const minReach =
      f === 1 ? (spec.isBlack ? Math.max(-2.65, thumbMin) : thumbMin) : REACH_MIN[f];
    const hiSigned = rig.sign * spec.x - minReach * unit;
    const allow = Math.max(0, hiSigned - rig.sign * rawX);
    if (allow < maxPush) maxPush = allow;
  }
  return maxPush;
}

function getActiveSpanNotes(
  rig: HandRig,
  isPlaying: boolean,
  currentBeat: number,
  effectiveBpm: number,
): readonly NoteEvent[] {
  if (!isPlaying || rig.activeNotes.length === 0) return rig.activeNotes;
  const upcoming = rig.poses?.[rig.poseIndex + 1];
  if (
    !upcoming ||
    upcoming === rig.poses[rig.poseIndex] ||
    upcoming.notes.length <= rig.activeNotes.length
  ) {
    return rig.activeNotes;
  }
  const secToAttack = ((upcoming.beat - currentBeat) * 60) / Math.max(1, effectiveBpm);
  if (secToAttack < 0 || secToAttack > 0.16) return rig.activeNotes;
  if (rig.activeNotes.some(an => upcoming.notes.some(un => un.id === an.id))) {
    return upcoming.notes;
  }
  return rig.activeNotes;
}

function getMaxOutwardPushForRig(
  rig: HandRig,
  rawX: number,
  isPlaying = false,
  currentBeat = 0,
  effectiveBpm = 120,
): number {
  if (!rig.hasActive || rig.activeNotes.length === 0) return MAX_PUSH_REACH_OFFSET_X;
  const spanNotes = getActiveSpanNotes(rig, isPlaying, currentBeat, effectiveBpm);
  return getMaxOutwardPushForNotes(rig, rig.activeNotes, rawX, spanNotes);
}

// Monotone subsets are the only conflict-free fingerings for sorted keys.
function fingeringsByCount(hand: Hand): FingerNumber[][][] {
  const groups: FingerNumber[][][] = Array.from({ length: 6 }, () => []);
  for (let mask = 1; mask < 32; mask++) {
    const fingers: FingerNumber[] = [];
    for (let f = 1; f <= 5; f++) {
      if (mask & (1 << (f - 1))) fingers.push(f as FingerNumber);
    }
    if (hand === 'left') fingers.reverse();
    groups[fingers.length].push(fingers);
  }
  return groups;
}

const FINGERINGS = { left: fingeringsByCount('left'), right: fingeringsByCount('right') };

// This score has phrase-level fingering for the bell leaps and chromatic runs.
// The catalog and the offline score files use different identifiers.
function hasConcertFingering(song: SongDefinition): boolean {
  return song.id === 'la-campanella' || song.id === 'mxl-la-campanella';
}

interface Contact extends NoteEvent {
  /** End of physical contact, independent of the audio note-off. */
  release: number;
  reassigned?: boolean;
}

interface HandPose {
  beat: number;
  notes: Contact[];
  x: number;
  spread: number;
  blackShift: number;
  travel: number;
  clearBy?: number;
}

// A close crossing can be a chord divided by voice instead of by reach.
// Plan on actual contacts (pedal tails have already been filtered out).
// Choose the split before attack and never transfer a key while it is held.
function separateInnerVoices(left: HandPose[], right: HandPose[]) {
  const contacts = new Map<string, Contact>();
  for (const poses of [left, right]) {
    for (const p of poses) for (const n of p.notes) contacts.set(n.id, n);
  }
  const notes = [...contacts.values()].sort((a, b) => a.startBeat - b.startBeat);
  const candidates = new Set<Contact>();
  let active: Contact[] = [];
  for (const n of notes) {
    active = active.filter(m => m.release > n.startBeat + 1e-6);
    for (const m of active) {
      if (n.hand === m.hand || n.isCrossover || m.isCrossover) continue;
      const overlap = n.hand === 'left' ? n.midi - m.midi : m.midi - n.midi;
      if (overlap > 0 && overlap <= MAX_HAND_SPAN_SEMITONES) {
        candidates.add(n);
        candidates.add(m);
      }
    }
    active.push(n);
  }
  if (!candidates.size) return;
  // Keep the thumb passage of rapid solo lines intact. Repeated leaps
  // and short staggered attacks have little time to change positions.
  for (const poses of [left, right]) {
    const single = poses.map(p => {
      const fresh = p.notes.filter(n => n.startBeat === p.beat);
      return fresh.length === 1 ? fresh[0] : undefined;
    });
    for (const [i, n] of single.entries()) {
      if (!n || n.durationBeats < 0.08 || n.durationBeats > 0.5) continue;
      const prev = single[i - 1];
      const leap = (m?: Contact) => m && Math.abs(m.startBeat - n.startBeat) <= 0.3 && Math.abs(m.midi - n.midi) >= 5;
      if (prev && n.startBeat - prev.startBeat <= 0.2 && (leap(prev) || leap(single[i + 1])))
        candidates.delete(contacts.get(n.id)!);
    }
  }

  type Split = { left: Contact[]; cost: number; moved: Contact[]; prev?: Split };
  let paths: Split[] = [{ left: [], cost: 0, moved: [] }];
  active = [];
  for (let i = 0; i < notes.length;) {
    const beat = notes[i].startBeat;
    active = active.filter(m => m.release > beat + 1e-6);
    while (i < notes.length && notes[i].startBeat <= beat + 1e-6) active.push(notes[i++]);
    if (!active.some(n => candidates.has(n))) continue;
    active.sort((a, b) => a.midi - b.midi);
    const original = active.filter(n => n.hand === 'left');
    const held = active.filter(n => candidates.has(n) && n.startBeat < beat - 1e-6);
    const next: Split[] = [];
    const consider = (left: Contact[], penalty: number) => {
      const moved = active.filter(n => left.includes(n) !== (n.hand === 'left'));
      if (moved.some(n => !candidates.has(n))) return;
      if (moved.length) {
        for (const group of [left, active.filter(n => !left.includes(n))]) {
          if (group.length > 5 || group.some((n, j) => j && n.midi === group[j-1].midi)) return;
          if (group.length < 2) continue;
          const span = group[group.length-1].midi - group[0].midi;
          if (span > MAX_HAND_SPAN_SEMITONES) return;
          penalty += 0.025 * span ** 2;
        }
      }
      const prev = paths.find(p => held.every(n => p.left.includes(n) === left.includes(n)));
      if (!prev) return;
      const fresh = moved.filter(n => n.startBeat >= beat - 1e-6);
      next.push({ left, cost: prev.cost + penalty + fresh.length * 4, moved: fresh, prev });
    };
    const edge = original.length ? original[original.length-1].midi : -Infinity;
    const gap = (active.find(n => n.hand === 'right')?.midi ?? Infinity) - edge;
    // A short passing octave can straddle a continuing chord without
    // taking over its held notes.
    const passingOctave = active.length >= 4 && active[0].hand === active[active.length-1].hand &&
      active[active.length-1].midi - active[0].midi === 12 &&
      active[0].durationBeats <= 0.14 && active[active.length-1].durationBeats <= 0.14;
    const innerGap = (original[0]?.midi ?? Infinity) -
      (active.filter(n => n.hand === 'right').pop()?.midi ?? -Infinity);
    const sustained = active.some(n => n.durationBeats >= 0.25);
    const crowded = gap < 0 && !passingOctave && sustained &&
      (innerGap <= 0 || active.length >= 4 || (innerGap <= 3 && held.length > 0));
    consider(original, crowded ? 60 : 0);
    for (let cut = 0; cut <= active.length; cut++) {
      const subset = active.slice(0, cut);
      if (cut === original.length && subset.every((n, j) => n === original[j])) continue;
      const merge = (!cut || cut === active.length) && original.length && original.length < active.length;
      consider(subset, merge ? 18 : 0);
    }
    paths = next.sort((a, b) => a.cost - b.cost);
  }
  const moved = new Set<Contact>();
  for (let p: Split | undefined = paths[0]; p; p = p.prev) {
    for (const n of p.moved) moved.add(n);
  }
  if (!moved.size) return;
  for (const poses of [left, right]) {
    const onsets = new Map(poses.map(p => [p.beat, p]));
    const hand = poses === left ? 'left' : 'right';
    const part = notes.filter(n => (n.hand === hand) !== moved.has(n));
    poses.length = 0;
    active = [];
    for (let i = 0; i < part.length;) {
      const beat = part[i].startBeat;
      active = active.filter(n => n.release > beat + 1e-6);
      while (i < part.length && part[i].startBeat <= beat + 1e-6) active.push(part[i++]);
      active.sort((a, b) => a.midi - b.midi);
      poses.push({ x: 0, spread: 1, blackShift: 0, travel: 0, ...onsets.get(beat), beat,
        notes: active.map(n => ({ ...n, hand, reassigned: moved.has(n) })) });
    }
  }
}

// Use new attacks, not held keys, to locate musical groups. A suggestion is
// scored once at onset. Held fingers and anatomical reach still take priority.
function attackIntervals(attacks: Contact[]) {
  const pitch = (i: number) => attacks[i]?.midi ?? NaN;
  const step = (i: number) => pitch(i+1) - pitch(i);
  return { pitch, step };
}

function phraseFingers(poses: HandPose[], attackIndex: number[], sign: number, bpm: number): Map<string, FingerNumber> {
  const hints = new Map<string, FingerNumber>();
  const attacks = poses.map((p, i) => p.notes[attackIndex[i]]);
  const { pitch, step } = attackIntervals(attacks);
  const rapid = (i: number) => i + 1 < poses.length && (poses[i + 1].beat - poses[i].beat) * 60 <= 0.18 * bpm;
  const fast = (i: number) => rapid(i) && poses[i + 1].beat - poses[i].beat <= 0.28;
  const suggest = (i: number, digits: FingerNumber[]) => {
    digits.forEach((f, j) => hints.set(attacks[i + j]!.id, f));
  };
  for (let i = 0; i < poses.length; i++) {
    const n = attacks[i];
    if (!n) continue;
    // Recurrent bass and treble anchors, including detached eighths.
    if (Math.abs(step(i)) >= 7 && step(i) === -step(i+1) &&
        poses[i].notes.length === 1 && poses[i+1].notes.length === 1 &&
        poses[i+2].beat - poses[i].beat <= 1.05) {
      const between = (p: number, a: number, b: number) => Number.isFinite(p) && (p - a) * (p - b) < 0;
      const anchorInFiveFinger = Math.abs(step(i)) < 9 &&
        (between(pitch(i - 1), pitch(i), pitch(i + 1)) || between(pitch(i + 3), pitch(i), pitch(i + 1)));
      const inner = Math.abs(step(i)) < 9 && !anchorInFiveFinger ? 2 : 1;
      suggest(i, step(i) * sign > 0 ? [inner,5,inner] : [5,inner,5]);
    }
    // Classic left-hand Alberti bass (low - high - mid - high): 5-1-3-1 or 5-1-2-1.
    if (sign < 0 && i + 3 < poses.length &&
        [0,1,2,3].every(k => poses[i+k].notes.length === 1 && attacks[i+k]) &&
        [0,1,2].every(k => poses[i+k+1].beat - poses[i+k].beat <= 0.55) &&
        pitch(i+1) === pitch(i+3) && pitch(i) < pitch(i+2) && pitch(i+2) < pitch(i+1) &&
        pitch(i+1) - pitch(i) >= 5 && pitch(i+1) - pitch(i) <= 12) {
      const upperGap = pitch(i+1) - pitch(i+2);
      suggest(i, [5, 1, upperGap <= 2 ? 2 : 3, 1]);
      i += 3;
      continue;
    }
    if (step(i) === 0 && rapid(i)) {
      let end = i + 1;
      while (step(end) === 0 && rapid(end)) end++;
      const count = end - i + 1;
      if (count >= 3) {
        // Start on 4 between separated groups. Only rotate onto 1 after
        // the inner voice has released, even when a group lasts four notes.
        const grouped = poses[i].notes.length > 1 ||
          (step(i - 1) === 0 && poses[i].beat - poses[i - 1].beat <= 0.55) ||
          (step(end) === 0 && poses[end + 1].beat - poses[end].beat <= 0.55);
        const rotation: FingerNumber[] = count % 3 === 0 && !grouped ? [3,2,1] : [4,3,2,1];
        let index = 0;
        for (let k = i; k <= end; k++) {
          if (rotation[index] === 1 && poses[k].notes.some(m => (n.midi - m.midi) * sign > 0)) index = 0;
          hints.set(attacks[k].id, rotation[index]);
          index = (index + 1) % rotation.length;
        }
        i = end;
        continue;
      }
    }
    if (!fast(i)) continue;
    // Interleaved chromatic descent: retain the outer voice under 5/4,
    // using 3 when the two voices converge and releasing 1 for the bass.
    if (sign === 1 && pitch(i) - pitch(i+2) === 1 && pitch(i+2) - pitch(i+4) === 1) {
      let end = i;
      while (fast(end) && step(end) <= -3 && step(end) >= -12 &&
          (end === i || (fast(end-1) && pitch(end-2) - pitch(end) === 1))) end += 2;
      if (end - i >= 6) {
        let outer: FingerNumber = 5;
        for (let k = i; k < end; k += 2) {
          const span = -step(k);
          if (pitch(k+1) === pitch(k-1) && span >= 7) outer = 5;
          suggest(k, [outer, span >= 8 || (span >= 6 && pitch(k+1) < pitch(k-1)) ? 1 : 2]);
          outer = outer === 5 ? 4 : outer === 4 && -step(k+2) <= 3 ? 3 : 5;
        }
        i = end - 1;
        continue;
      }
    }
    const direction = Math.sign(step(i));
    if (!direction || !fast(i+1)) continue;
    const outward = direction * sign > 0;
    const gap = (k: number) => direction * step(i+k);
    // A repeated boundary belongs to two different octave positions.
    if (gap(0) >= 3 && gap(1) >= 3 && Math.abs(gap(0) + gap(1) - 12) <= 1 &&
        (step(i-1) === 0 || step(i+2) === 0 || gap(0) + gap(1) === 12)) {
      const middle = (outward ? gap(0) : gap(1)) >= 6 ? 3 : 2;
      suggest(i, outward ? [1,middle,5] : [5,middle,1]);
      i++; // The peak can also begin the descending octave.
      continue;
    }
    if (i+3 >= poses.length || !fast(i+2)) continue;
    const span = gap(0) + gap(1) + gap(2);
    if (span >= 12 && span <= 24 && [0,1,2].every(k => gap(k) >= 3 && gap(k) <= 9)) {
      const marked = attacks.slice(i, i+4).map(a => a.finger).join('');
      const compatible = outward ? /^12[34]5$/.test(marked) : /^5[34]21$/.test(marked);
      if (compatible) suggest(i, Array.from(marked, f => Number(f) as FingerNumber));
      else suggest(i, outward ? [1,2,gap(2) <= 3 ? 4 : 3,5] : [5,gap(0) <= 3 ? 4 : 3,2,1]);
      i += 3;
      continue;
    }
    // Five-finger exercise returning through the same three middle keys.
    if (i+7 < poses.length && [0,1,2,3].every(k => gap(k) >= 1 && gap(k) <= 4) &&
        [1,2,3].every(k => pitch(i+4+k) === pitch(i+4-k)) &&
        [3,4,5,6].every(k => fast(i+k)) && direction * (pitch(i+4) - n.midi) <= 10) {
      suggest(i, outward ? [1,2,3,4,5,4,3,2] : [5,4,3,2,1,2,3,4]);
      if (i + 9 === poses.length && Math.abs(step(i+7)) <= 5) suggest(i+8, [step(i+7) * sign > 0 ? 5 : 1]);
      i += 7;
    }
  }
  if (sign === 1) markChromaticVoice(poses, fast, hints);
  markPositionChanges(poses, attacks, sign, fast, suggest, hints);
  return hints;
}

function markChromaticVoice(poses: HandPose[], fast: (i: number) => boolean, hints: Map<string, FingerNumber>) {
  // Follow the highest moving voice through staccato inner chords. In a
  // chromatic scale over two lower voices, reserve 1 and 2 for those voices,
  // play black keys with 3 and alternate 4/5 across adjacent white keys.
  const tops = poses.map(p => p.notes[p.notes.length - 1]);
  const connects = (i: number) => fast(i) && tops[i+1].startBeat === poses[i+1].beat &&
    Math.abs(tops[i+1].midi - tops[i].midi) === 1;
  for (let i = 0; i < poses.length; i++) {
    if (tops[i].startBeat !== poses[i].beat || !connects(i)) continue;
    let end = i, chords = poses[i].notes.length === 3 ? 1 : 0;
    while (connects(end)) {
      end++;
      if (poses[end].notes.length === 3) chords++;
    }
    if (end - i >= 6 && chords >= 2) {
      for (let k = i; k <= end; k++) {
        const top = tops[k];
        const black = getCachedKeySpec(top.midi).isBlack;
        const lowerWhite = top.midi > KEY_RANGE.MIN_MIDI && !getCachedKeySpec(top.midi - 1).isBlack;
        hints.set(top.id, black ? 3 : lowerWhite ? 5 : 4);
        if (poses[k].notes.length === 3) {
          hints.set(poses[k].notes[0].id, 1);
          hints.set(poses[k].notes[1].id, 2);
        }
      }
    }
    i = end;
  }
}

function markPositionChanges(
  poses: HandPose[], attacks: Contact[], sign: number, fast: (i: number) => boolean,
  suggest: (i: number, digits: FingerNumber[]) => void, hints: Map<string, FingerNumber>,
) {
  const { pitch, step } = attackIntervals(attacks);
  // Oriented intervals make the same broken-chord positions usable by
  // either hand. Work across position changes, including an incomplete pickup.
  const delta = (i: number) => sign * step(i);
  const rapidGroup = (i: number, count: number) => {
    for (let j = i; j < i+count-1; j++) if (!fast(j) || !attacks[j+1]) return false;
    return true;
  };
  for (let i = 0; i < poses.length; i++) {
    const n = attacks[i];
    const next = poses[i+1];
    const current = poses[i].notes;
    if (sign < 0 && next && next.beat - poses[i].beat <= 1 && current.length === 2 &&
        current[1].midi - current[0].midi === 12 && next.notes.length === 2 &&
        next.notes[0].midi - current[1].midi >= 5 && next.notes[1].midi - next.notes[0].midi === 5) {
      // Close from a bass octave to a fourth in the middle register.
      hints.set(next.notes[0].id, 3);
      hints.set(next.notes[1].id, 1);
    }
    if (!n) continue;
    // A detached bass leaves the hand free to close over the next chord.
    if (sign < 0 && next && next.beat - poses[i].beat <= 1 &&
        next.notes.length >= 2 && next.notes[0].midi - n.midi >= 7 &&
        next.notes.every(m => m.startBeat === next.beat)) {
      const compact = next.notes[next.notes.length - 1].midi - next.notes[0].midi <= 7;
      hints.set(n.id, !compact && n.finger === 3 ? 3 : 5);
      if (compact && next.notes.length === 3)
        next.notes.forEach((m, j) => hints.set(m.id, ([3,2,1] as const)[j]));
    }
    // A short upper-neighbour trill before a drop to the thumb.
    if (delta(i) === -1 && delta(i+1) === 1 && delta(i+2) === -1 &&
        delta(i+3) === 1 && delta(i+4) <= -5 && poses[i+5].beat - poses[i].beat <= 1.3) {
      suggest(i, [4,3,4,3,4,1]);
      i += 5;
      continue;
    }
    if (sign > 0 && delta(i) >= 2 && delta(i) <= 4 && delta(i+1) > 0 && delta(i+1) <= 5 &&
        fast(i) && fast(i+1) && poses[i+3]?.notes.length >= 2 && attacks[i+2].durationBeats > 0.4 &&
        poses[i+3].beat - poses[i+2].beat <= 0.5) {
      // Two short upbeats and an accented arrival below the next chord.
      suggest(i, [2,3,1]);
      i += 2;
      continue;
    }
    if (!rapidGroup(i, 4)) continue;
    const a = delta(i), b = delta(i+1), c = delta(i+2);
    // Reposition after the first three notes of a wide left-hand
    // arpeggio when a rising chromatic pair leads to the treble chord.
    if (a === -5 && b <= -3 && b >= -4 && c === -2 && delta(i+3) === -1 &&
        rapidGroup(i, 5) && poses[i+5]?.notes.length === 2) {
      suggest(i, [5,2,1,5,4]);
      i += 4;
      continue;
    }
    if (a > 0 && a <= 2 && a === -b && c >= 5 && delta(i+3) <= -5 &&
        delta(i+4) > 0 && delta(i+4) === -delta(i+5) && pitch(i+7) === pitch(i+3) &&
        rapidGroup(i, 8)) {
      suggest(i, [1,3,2,5]);
      i += 3;
      continue;
    }
    if (sign < 0 && rapidGroup(i, 6) && a <= -7 && b <= -3 && c <= -3 &&
        delta(i+3) === -c && delta(i+4) === -b) {
      suggest(i, [5,a < -12 ? 4 : 3,2,1,2,3]);
      i += 5;
      continue;
    }
    // A broken tenth resets to the thumb on the third note of the
    // previous group. Look for the shared key before changing inversions.
    if (a >= 6 && a <= 9 && a+b === 12 && c >= 3 && c <= 5 &&
        (!fast(i+3) || step(i+3) === -step(i+2))) {
      const octaveFinger = c <= 4 ? 4 : 3;
      suggest(i, [1,2,octaveFinger,5]);
      if (i >= 3 && rapidGroup(i-3, 4) && pitch(i-2) === pitch(i) &&
          delta(i-3) === b && delta(i-2) === c) suggest(i-3, [2,octaveFinger,5]);
      i += 3;
      continue;
    }
    if (i > 0 && a <= -3 && a >= -5 && a+b === -12 && c >= 3 && c <= 5 &&
        step(i-1) === -step(i+2) && fast(i-1)) {
      suggest(i, [c <= 4 ? 4 : 3,2,1,5]);
      if (rapidGroup(i+3, 3) && pitch(i+4) === pitch(i+2) && delta(i+4) === a)
        suggest(i+4, [c <= 4 ? 4 : 3,2]);
      i += 3;
      continue;
    }
    if (rapidGroup(i, 6) && pitch(i+1) === pitch(i+4) && pitch(i+2) === pitch(i+5) &&
        a <= -5 && b >= 2 && b <= 5 && a+b < 0 && c <= -6 && delta(i+3) > 0) {
      // Hold the soprano, freeing 4 on the return to lead into the next 5.
      suggest(i, [5,2,4,1,2,3]);
      i += 5;
      continue;
    }
    if (rapidGroup(i, 7) && a > 0 && a <= 2 && b > 0 && b <= 2 && c > 0 && c <= 2 &&
        pitch(i+4) === pitch(i+1) && pitch(i+5) === pitch(i+2) && pitch(i+6) === pitch(i+3)) {
      // Sequential four-note scales move one degree between thumb passages.
      suggest(i, [delta(i-1) < 0 ? 4 : 3,1,2,3]);
      i += 3;
      continue;
    }
    if (a === 1 && b === -1 && c === 2 && rapidGroup(i, 7) &&
        delta(i+3) === 1 && delta(i+4) === 1 && delta(i+5) === -1) {
      // Chromatic turns: pass under after a black neighbour, earlier
      // when the turn itself starts on a black key.
      suggest(i, getCachedKeySpec(n.midi).isBlack ? [3,1,2,3] :
        getCachedKeySpec(pitch(i+1)).isBlack ? [2,3,1,2] : [1,2,1,3]);
      i += 3;
      continue;
    }
    if (a === -1 && b <= -2 && b >= -4 && c <= -3 && c >= -4 &&
        rapidGroup(i, 6) && delta(i+3) === 1 && delta(i+4) === -1) {
      suggest(i, [4,3,2,1,4,3]);
      i += 5;
      continue;
    }
    if (a === 1 && b >= 2 && b <= 4 && c >= 3 && c <= 4 &&
        rapidGroup(i, 6) && delta(i+3) === -1 && delta(i+4) === 1) {
      // Outward runs with a semitone neighbour before each thumb crossing.
      suggest(i, [delta(i-1) === -1 ? 3 : 2,1,2,4]);
      i += 3;
    }
  }
}


interface HandRig {
  poses: HandPose[];
  poseIndex: number;
  motion: number;

  hand: Hand;
  sign: 1 | -1; // +1 right hand (thumb on -X), -1 left hand (thumb on +X)
  root: THREE.Group;
  palmGroup: THREE.Group;
  armature: THREE.Object3D | null;
  loaded: boolean;
  wristRestPos: THREE.Vector3;
  wristRestQuat: THREE.Quaternion;
  restAlignQuat: THREE.Quaternion;
  glassMat: THREE.MeshPhongMaterial | null;
  uniforms: GlassUniforms | null;
  chains: FingerChain[];
  /** Lightweight per-finger overlay state flushed into shared instanced pools */
  auraVisible: Uint8Array;
  auraX: Float32Array;
  auraY: Float32Array;
  auraZ: Float32Array;
  auraScale: Float32Array;
  auraOpacity: Float32Array;
  badgeVisible: Uint8Array;
  badgeOpacity: Float32Array;
  badgeX: Float32Array;
  badgeY: Float32Array;
  badgeZ: Float32Array;
  badgeW: Float32Array;
  badgeH: Float32Array;
  badgeEntry: Array<BadgeTextureEntry | null>;
  badgeHoldTimers: number[];
  chordBadge: BadgeTextureEntry | null;
  chordCenterX: number;
  lastChordBassKey: number;
  /** Overlay & dirty-state caches */
  overlaysCleared: boolean;
  lastBadgeMidi: number[];
  lastBadgeFinger: number[];
  lastBadgeLabel: string[];
  lastBadgeMode: string;
  lastKeySigObj: KeySignature | undefined;
  lastSolfegeSystem: 'fixed' | 'movable' | null;
  lastBadgeKeySig: string;
  lastSettled: boolean;
  lastBeat: number;
  prevDisplayBeat: number;
  prevDisplaySong: SongDefinition | undefined;
  displayPalmY: number;
  displayPalmVelY: number;
  displayPalmInit: boolean;
  lastActiveSig: number;
  lastUpcomingSig: number;
  lastSettingsSig: number;
  lastIsPlaying: boolean;
  lastMuted: boolean;
  /** Per-rig reusable note buffers (avoid overwriting between Pass 1 & Pass 3) */
  activeNotes: NoteEvent[];
  activeByFinger: Array<NoteEvent | null>;
  upcomingByFinger: Array<NoteEvent | null>;
  /** Pass 1 computed frame inputs for Pass 2 two-hand constraint */
  inputsChanged: boolean;
  hasActive: boolean;
  activeMeanX: number;
  hasCrossover: boolean;
  keySigStr: string;
  solfegeSystem: 'fixed' | 'movable';
  badgeMode: VisualizerSettings['noteBadgeMode'];
  targetRest: number;
  idleYield: number;
  nextBeatDist: number;
  idleYieldParkX: number | null;
  targetWeight: number;
  /** Kinematic state (feedforward smooth state vs constraint-projected render pose) */
  smoothPalmCenter: THREE.Vector3;
  smoothPalmSpreadX: number;
  smoothYaw: number;
  palmCenter: THREE.Vector3;
  targetPalmX: number;
  targetPalmY: number;
  targetPalmZ: number;
  currentPalmSpreadX: number;
  targetPalmSpreadX: number;
  currentRoll: number;
  targetRoll: number;
  currentYaw: number;
  targetYaw: number;
  currentPitch: number;
  targetPitch: number;
  crossoverArc: number;
  restFactor: number;
  weightImpulse: number;
  showDynamics: boolean;
  activeDyn: number;
  upcomingDyn: number;
  activeDynForMotion: number;
  prevActiveIds: string[];
  onsetDipAge: number;
  onsetDipTau: number;
  onsetDipAmpY: number;
  onsetDipAmpPitch: number;
  onsetPulseCarryY: number;
  onsetPulseCarryPitch: number;
  onsetPulseY: number;
  onsetPulsePitch: number;
  reattackPalmLiftY: number;
  currentOpacity: number;
  collisionX: number;
  plannedX: number;
  holdKey: string;
  holdDurationSec: number;
  /** Snapshotted post-Pass-4 palm state for decoupled high-refresh interpolation frames. */
  solvedTargetPalmPos: THREE.Vector3;
  solvedTargetPitch: number;
  solvedTargetYaw: number;
  solvedTargetRoll: number;
  solvedTargetSpreadX: number;
  lastSolvedPlannedX: number;
  solvedPalmOffsetX: number;
  solvedValid: boolean;
  baseColor: number;
  brightColor: number;
  rimColorHex: number;
}

const WORLD_UP = new THREE.Vector3(0, 1, 0);

const HAND_BADGE_ATLAS_SIZE = 2048;
const HAND_BADGE_ROW_H = 104;
const HAND_BADGE_MAX_W = 280;
const HAND_BADGE_PAD = 6;
const HAND_OVERLAY_POOL_SIZE = 10;

const CORE_HAND_BADGE_LABELS: readonly string[] = [
  '1', '2', '3', '4', '5',
  'Do', 'Do♯', 'Re♭', 'Re', 'Re♯', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol♭', 'Sol', 'Sol♯', 'La♭', 'La', 'La♯', 'Si♭', 'Si',
];

const HAND_AURA_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aAuraGeom;  // x, y, z, scale
  attribute vec3 aAuraColor; // premultiplied r, g, b

  varying vec2 vUv;
  varying vec3 vColor;

  void main() {
    vec3 worldPos = vec3(
      aAuraGeom.x + position.x * aAuraGeom.w,
      aAuraGeom.y + position.y,
      aAuraGeom.z + position.z * aAuraGeom.w
    );
    vUv = uv;
    vColor = aAuraColor;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
  }
`;

const HAND_AURA_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;

  varying vec2 vUv;
  varying vec3 vColor;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    gl_FragColor = vec4(vColor * tex.rgb, tex.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const HAND_BADGE_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aPosAlpha; // x, y, z, opacity
  attribute vec2 aSize;     // width, height
  attribute vec4 aUvRect;   // u0, v0, uW, vH

  varying vec2 vUv;
  varying float vAlpha;

  void main() {
    vec4 mvCenter = modelViewMatrix * vec4(aPosAlpha.xyz, 1.0);
    mvCenter.xy += position.xy * aSize;
    vUv = aUvRect.xy + uv * aUvRect.zw;
    vAlpha = aPosAlpha.w;
    gl_Position = projectionMatrix * mvCenter;
  }
`;

const HAND_BADGE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uAtlas;

  varying vec2 vUv;
  varying float vAlpha;

  void main() {
    vec4 tex = texture2D(uAtlas, vUv);
    float a = tex.a * vAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(tex.rgb, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

interface BadgeTextureEntry {
  u0: number;
  v0: number;
  uW: number;
  vH: number;
  aspect: number;
}

export class TranslucentHands3D {
  public readonly group = new THREE.Group();
  private readonly loader = new GLTFLoader();
  private readonly leftRig: HandRig;
  private readonly rightRig: HandRig;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly maxAnisotropy: number;
  private readonly badgeAtlasCanvas: HTMLCanvasElement;
  private badgeAtlasCtx: CanvasRenderingContext2D | null;
  private readonly badgeAtlasTex: THREE.CanvasTexture;
  private readonly badgeAtlasEntries = {
    left: new Map<string, BadgeTextureEntry>(),
    right: new Map<string, BadgeTextureEntry>(),
  };
  private badgeAtlasScale = 1.0;
  private badgeAtlasCursorX = 0;
  private badgeAtlasCursorY = 0;
  private warmedSong?: SongDefinition;
  private cachedRenderer?: THREE.WebGLRenderer;
  private readonly auraTexture: THREE.CanvasTexture;
  private readonly auraGeo: THREE.PlaneGeometry;
  private readonly auraInterleaved: THREE.InstancedInterleavedBuffer;
  private readonly auraInstanced: THREE.InstancedMesh;
  private readonly badgeInterleaved: THREE.InstancedInterleavedBuffer;
  private readonly badgeInstanced: THREE.InstancedMesh;
  private readonly sharedPrepassMat: THREE.MeshBasicMaterial;
  private readonly lhBrightColor = new THREE.Color(COLOR_LH_BRIGHT);
  private readonly rhBrightColor = new THREE.Color(COLOR_RH_BRIGHT);
  private prevAuraCount = 0;
  private prevBadgeCount = 0;
  private disposed = false;

  // Reusable scratch objects (zero per-frame heap allocations)
  private readonly tmpPalmQuat = new THREE.Quaternion();
  private readonly tmpInvPalmQuat = new THREE.Quaternion();
  private readonly tmpEuler = new THREE.Euler();
  private readonly tmpVecA = new THREE.Vector3();
  private readonly tmpVecB = new THREE.Vector3();
  private readonly tmpDir0 = new THREE.Vector3();
  private readonly tmpDir1 = new THREE.Vector3();
  private readonly tmpDir2 = new THREE.Vector3();
  private readonly tmpDelta0 = new THREE.Quaternion();
  private readonly tmpDelta1 = new THREE.Quaternion();
  private readonly tmpDelta2 = new THREE.Quaternion();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpJ1 = new THREE.Vector3();
  private readonly tmpJ2 = new THREE.Vector3();
  private readonly tmpTip = new THREE.Vector3();
  private readonly tmpTipWorld = new THREE.Vector3();
  private readonly tmpJ1World = new THREE.Vector3();
  private readonly tmpJ2World = new THREE.Vector3();
  private readonly tmpSolvedTipLocal = new THREE.Vector3();
  private readonly tmpClearWorld = new THREE.Vector3();
  private readonly tmpTargetEuler = new THREE.Euler();
  private readonly tmpTargetQuat = new THREE.Quaternion();
  private readonly tmpTargetCenter = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpSide = new THREE.Vector3();
  private readonly tmpIdleMargins: number[] = [0, 0, 0, 0, 0];
  private readonly tmpDesiredPhis: number[] = [0, 0, 0, 0, 0];
  private readonly tmpLeftIdleMargins: number[] = [0, 0, 0, 0, 0];
  private readonly tmpLeftDesiredPhis: number[] = [0, 0, 0, 0, 0];
  private readonly tmpRightIdleMargins: number[] = [0, 0, 0, 0, 0];
  private readonly tmpRightDesiredPhis: number[] = [0, 0, 0, 0, 0];
  private readonly tmpLeftPalmSpheres: [THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  private readonly tmpRightPalmSpheres: [THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  private readonly tmpQuatL = new THREE.Quaternion();
  private readonly tmpQuatR = new THREE.Quaternion();
  private tmpDampPos = 0;
  private tmpDampVel = 0;
  private readonly tmpSandwiched = new Uint8Array(5);
  private readonly tmpSidePenT: BlackKeySidePenResult = { pen: 0, targetX: 0, hasBothWalls: false };
  private readonly tmpSidePen2: BlackKeySidePenResult = { pen: 0, targetX: 0, hasBothWalls: false };
  private readonly tmpSidePen1: BlackKeySidePenResult = { pen: 0, targetX: 0, hasBothWalls: false };
  private readonly tmpChordMidis: number[] = [];
  private contactSnapshotOut?: PlaybackSnapshot & { displaySong: SongDefinition };
  private static readonly SOLVER_STEP_SEC = 1 / 60;
  private solverAccumSec = 0;
  private lastPass4UpperHand: Hand | null = null;

  // Reusable zero-allocation scratch buffers for ergonomic hand-shape solver
  private readonly resolvedLeftNotes: NoteEvent[] = [];
  private readonly resolvedRightNotes: NoteEvent[] = [];
  private plannedSong?: SongDefinition;
  private displaySong?: SongDefinition;
  private plannedMode?: VisualizerSettings['handMode'];
  private chordLookup?: ChordSymbolLookup;
  private readonly contacts: NoteEvent[] = [];

  constructor(maxAnisotropy = 16) {
    this.maxAnisotropy = Math.max(1, maxAnisotropy);
    this.group.name = 'TranslucentHands3D';
    this.auraTexture = this.createAuraTexture();
    this.auraGeo = new THREE.PlaneGeometry(1, 1);
    this.auraGeo.rotateX(-Math.PI / 2);

    // Single instanced pool for all 10 fingertip auras (0 draw calls when idle, 1 when active)
    this.auraInterleaved = new THREE.InstancedInterleavedBuffer(
      new Float32Array(HAND_OVERLAY_POOL_SIZE * 7),
      7,
    );
    this.auraInterleaved.setUsage(THREE.DynamicDrawUsage);
    this.auraGeo.setAttribute(
      'aAuraGeom',
      new THREE.InterleavedBufferAttribute(this.auraInterleaved, 4, 0),
    );
    this.auraGeo.setAttribute(
      'aAuraColor',
      new THREE.InterleavedBufferAttribute(this.auraInterleaved, 3, 4),
    );
    const auraMat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: this.auraTexture } },
      vertexShader: HAND_AURA_VERTEX_SHADER,
      fragmentShader: HAND_AURA_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.FrontSide,
    });
    this.auraInstanced = new THREE.InstancedMesh(this.auraGeo, auraMat, HAND_OVERLAY_POOL_SIZE);
    this.auraInstanced.name = 'HandFingertipAurasInstanced';
    this.auraInstanced.renderOrder = 5;
    this.auraInstanced.frustumCulled = false;
    this.auraInstanced.count = 0;
    this.auraInstanced.visible = false;
    this.auraInstanced.matrixAutoUpdate = false;
    this.auraInstanced.updateMatrix();
    this.group.add(this.auraInstanced);

    // Single pre-warmed 2048x2048 badge texture atlas + instanced pool (zero mid-playback canvas/tex uploads)
    this.badgeAtlasCanvas = document.createElement('canvas');
    this.badgeAtlasCanvas.width = HAND_BADGE_ATLAS_SIZE;
    this.badgeAtlasCanvas.height = HAND_BADGE_ATLAS_SIZE;
    this.badgeAtlasCtx = this.badgeAtlasCanvas.getContext('2d');
    this.badgeAtlasTex = new THREE.CanvasTexture(this.badgeAtlasCanvas);
    this.badgeAtlasTex.colorSpace = THREE.SRGBColorSpace;
    this.badgeAtlasTex.generateMipmaps = true;
    this.badgeAtlasTex.minFilter = THREE.LinearMipmapLinearFilter;
    this.badgeAtlasTex.magFilter = THREE.LinearFilter;
    this.badgeAtlasTex.anisotropy = this.maxAnisotropy;

    const badgeGeo = new THREE.PlaneGeometry(1, 1);
    this.badgeInterleaved = new THREE.InstancedInterleavedBuffer(
      new Float32Array(HAND_OVERLAY_POOL_SIZE * 10),
      10,
    );
    this.badgeInterleaved.setUsage(THREE.DynamicDrawUsage);
    badgeGeo.setAttribute(
      'aPosAlpha',
      new THREE.InterleavedBufferAttribute(this.badgeInterleaved, 4, 0),
    );
    badgeGeo.setAttribute(
      'aSize',
      new THREE.InterleavedBufferAttribute(this.badgeInterleaved, 2, 4),
    );
    badgeGeo.setAttribute(
      'aUvRect',
      new THREE.InterleavedBufferAttribute(this.badgeInterleaved, 4, 6),
    );
    const badgeMat = new THREE.ShaderMaterial({
      uniforms: { uAtlas: { value: this.badgeAtlasTex } },
      vertexShader: HAND_BADGE_VERTEX_SHADER,
      fragmentShader: HAND_BADGE_FRAGMENT_SHADER,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.badgeInstanced = new THREE.InstancedMesh(badgeGeo, badgeMat, HAND_OVERLAY_POOL_SIZE);
    this.badgeInstanced.name = 'HandBadgesInstanced';
    this.badgeInstanced.renderOrder = 20;
    this.badgeInstanced.frustumCulled = false;
    this.badgeInstanced.count = 0;
    this.badgeInstanced.visible = false;
    this.badgeInstanced.matrixAutoUpdate = false;
    this.badgeInstanced.updateMatrix();
    this.group.add(this.badgeInstanced);

    // Shared depth-prepass material bound across both hands to prevent self-occlusion overlap.
    // `transparent: true` runs Pass 1 in the transparent queue AFTER opaque keys, key labels (2),
    // waterfall (3-4), and fingertip auras (5) so key labels behind the hands remain visible.
    this.sharedPrepassMat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: true,
      depthTest: true,
      transparent: true,
      blending: THREE.NoBlending,
      opacity: 1,
      side: THREE.FrontSide,
      fog: false,
      toneMapped: false,
    });
    this.disposables.push(
      this.auraTexture,
      this.auraGeo,
      auraMat,
      this.auraInstanced,
      this.badgeAtlasTex,
      badgeGeo,
      badgeMat,
      this.badgeInstanced,
      this.sharedPrepassMat,
    );

    // Pre-warm core finger (1..5) and solfege labels immediately into the single atlas
    this.prewarmCoreBadges();

    this.leftRig = this.createHandRig('left');
    this.rightRig = this.createHandRig('right');
    this.group.add(this.leftRig.root, this.rightRig.root);

    this.loadHandGLB(this.leftRig, '/models/hands/left.glb');
    this.loadHandGLB(this.rightRig, '/models/hands/right.glb');
  }

  public initTextures(renderer: THREE.WebGLRenderer): void {
    this.cachedRenderer = renderer;
    renderer.initTexture(this.auraTexture);
    renderer.initTexture(this.badgeAtlasTex);
  }

  private createAuraTexture(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(
        size / 2,
        size / 2,
        2,
        size / 2,
        size / 2,
        size * 0.48,
      );
      grad.addColorStop(0.0, 'rgba(255,255,255,0.96)');
      grad.addColorStop(0.42, 'rgba(255,255,255,0.52)');
      grad.addColorStop(0.76, 'rgba(255,255,255,0.14)');
      grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private resetBadgeAtlas(scale = 1.0): void {
    if (!this.badgeAtlasEntries) return;
    if (this.badgeAtlasCtx) {
      this.badgeAtlasCtx.clearRect(0, 0, HAND_BADGE_ATLAS_SIZE, HAND_BADGE_ATLAS_SIZE);
    }
    this.badgeAtlasScale = scale;
    this.badgeAtlasCursorX = 0;
    this.badgeAtlasCursorY = 0;
    this.badgeAtlasEntries.left.clear();
    this.badgeAtlasEntries.right.clear();
  }

  private paintBadgeIntoAtlas(
    hand: Hand,
    label: string,
    scale: number,
    markUpload: boolean,
  ): BadgeTextureEntry | null {
    const map = this.badgeAtlasEntries[hand];
    const existing = map.get(label);
    if (existing) return existing;

    const ctx = this.badgeAtlasCtx;
    if (!ctx) return null;

    const h = HAND_BADGE_ROW_H;
    const font = label.length <= 1
      ? '800 48px Inter, -apple-system, sans-serif'
      : label.length <= 2
        ? '800 41px Inter, -apple-system, sans-serif'
        : '800 35px Inter, -apple-system, sans-serif';
    ctx.font = font;
    const textW = ctx.measureText(label).width;
    const w = Math.max(h, Math.min(HAND_BADGE_MAX_W, Math.ceil(textW + 50)));

    const tileW = Math.ceil(w * scale);
    const tileH = Math.ceil(h * scale);
    let px = this.badgeAtlasCursorX;
    let py = this.badgeAtlasCursorY;
    if (px + tileW + HAND_BADGE_PAD > HAND_BADGE_ATLAS_SIZE) {
      px = 0;
      py += tileH + HAND_BADGE_PAD;
    }
    if (py + tileH > HAND_BADGE_ATLAS_SIZE) {
      return null;
    }

    this.badgeAtlasCursorX = px + tileW + HAND_BADGE_PAD;
    this.badgeAtlasCursorY = py;

    if (typeof ctx.save === 'function') {
      const isRight = hand === 'right';
      const fill = isRight ? 'rgba(245, 158, 11, 0.95)' : 'rgba(56, 189, 248, 0.95)';
      const border = isRight ? 'rgba(253, 230, 138, 0.98)' : 'rgba(186, 230, 253, 0.98)';
      const text = isRight ? '#1f1202' : '#061a26';

      const pad = 12;
      const pillW = w - pad * 2;
      const pillH = h - pad * 2;
      const r = pillH / 2;

      ctx.save();
      ctx.translate(px, py);
      ctx.scale(scale, scale);
      ctx.shadowColor = isRight ? '#f59e0b' : '#38bdf8';
      ctx.shadowBlur = 10;

      ctx.beginPath();
      ctx.moveTo(pad + r, pad);
      ctx.lineTo(pad + pillW - r, pad);
      ctx.arc(pad + pillW - r, pad + r, r, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(pad + r, pad + pillH);
      ctx.arc(pad + r, pad + r, r, Math.PI / 2, -Math.PI / 2);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.lineWidth = 4;
      ctx.strokeStyle = border;
      ctx.stroke();

      ctx.fillStyle = text;
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, w / 2, h / 2 + 1.5, w - 44);
      ctx.restore();
    }

    const entry: BadgeTextureEntry = {
      u0: px / HAND_BADGE_ATLAS_SIZE,
      v0: 1.0 - (py + tileH) / HAND_BADGE_ATLAS_SIZE, // flipY = true
      uW: tileW / HAND_BADGE_ATLAS_SIZE,
      vH: tileH / HAND_BADGE_ATLAS_SIZE,
      aspect: w / h,
    };
    map.set(label, entry);
    if (markUpload) {
      this.badgeAtlasTex.needsUpdate = true;
    }
    return entry;
  }

  private prewarmCoreBadges(): void {
    this.resetBadgeAtlas(1.0);
    for (const hand of ['left', 'right'] as Hand[]) {
      for (let i = 0; i < CORE_HAND_BADGE_LABELS.length; i++) {
        this.paintBadgeIntoAtlas(hand, CORE_HAND_BADGE_LABELS[i], 1.0, false);
      }
    }
    this.badgeAtlasTex.needsUpdate = true;
  }

  /**
   * Pre-warms every finger, solfege, note name, jianpu, and chord label for `song`
   * into the single shared atlas and uploads it upfront so active playback has
   * zero canvas allocations and zero WebGL texture uploads.
   */
  public setSong(song: SongDefinition, renderer?: THREE.WebGLRenderer): void {
    if (renderer) this.cachedRenderer = renderer;
    if (!this.badgeAtlasCtx || !this.badgeAtlasEntries) return;
    if (this.warmedSong === song) {
      if (this.cachedRenderer && this.badgeAtlasTex.needsUpdate) {
        this.cachedRenderer.initTexture(this.badgeAtlasTex);
      }
      return;
    }
    this.warmedSong = song;

    const leftLabels = new Set<string>(CORE_HAND_BADGE_LABELS);
    const rightLabels = new Set<string>(CORE_HAND_BADGE_LABELS);
    const keySig = song.keySignature;

    const uniqueMidis = new Set<number>();
    const notes = song.notes;
    for (let i = 0; i < notes.length; i++) {
      uniqueMidis.add(notes[i].midi);
    }

    uniqueMidis.forEach((midi) => {
      const noteLbl = formatNoteBadgeText(midi, 1, 'note', keySig, 'fixed');
      const jFixed = formatNoteBadgeText(midi, 1, 'jianpu', keySig, 'fixed');
      const jMov = formatNoteBadgeText(midi, 1, 'jianpu', keySig, 'movable');
      const sFixed = formatNoteBadgeText(midi, 1, 'solfege', keySig, 'fixed');
      const sMov = formatNoteBadgeText(midi, 1, 'solfege', keySig, 'movable');
      for (const lbl of [noteLbl, jFixed, jMov, sFixed, sMov]) {
        if (!lbl) continue;
        leftLabels.add(lbl);
        rightLabels.add(lbl);
      }
    });

    const lookup =
      this.plannedSong === song && this.chordLookup
        ? this.chordLookup
        : keySig
          ? buildChordSymbolLookup(notes, keySig, song.pedalEvents)
          : undefined;
    if (lookup) {
      lookup.byNoteId.forEach((g) => {
        if (g.symbol) {
          leftLabels.add(g.symbol);
          rightLabels.add(g.symbol);
        }
      });
      lookup.singleHandByNoteId.forEach((g) => {
        if (g.symbol) {
          leftLabels.add(g.symbol);
          rightLabels.add(g.symbol);
        }
      });
      for (let i = 0; i < lookup.combined.length; i++) {
        const sym = lookup.combined[i].symbol;
        if (sym) {
          leftLabels.add(sym);
          rightLabels.add(sym);
        }
      }
    }

    // Also pre-warm fallback dynamic chords from simultaneous active slices so detectChordSymbol never misses
    const activeSlice: NoteEvent[] = [];
    const leftSlice: number[] = [];
    const rightSlice: number[] = [];
    const bothSlice: number[] = [];
    let noteIdx = 0;
    while (noteIdx < notes.length) {
      const beat = notes[noteIdx].startBeat;
      // Remove notes ended by this beat
      for (let k = activeSlice.length - 1; k >= 0; k--) {
        if (activeSlice[k].startBeat + activeSlice[k].durationBeats <= beat + 1e-5) {
          activeSlice.splice(k, 1);
        }
      }
      while (noteIdx < notes.length && notes[noteIdx].startBeat <= beat + 0.025) {
        activeSlice.push(notes[noteIdx]);
        noteIdx++;
      }
      if (activeSlice.length >= 3) {
        leftSlice.length = 0;
        rightSlice.length = 0;
        bothSlice.length = 0;
        let minAll = Infinity;
        for (let k = 0; k < activeSlice.length; k++) {
          const n = activeSlice[k];
          bothSlice.push(n.midi);
          if (n.midi < minAll) minAll = n.midi;
          if (n.hand === 'left') leftSlice.push(n.midi);
          else rightSlice.push(n.midi);
        }
        const pedalBass = findTrueBassMidiAtBeat(
          notes,
          song.pedalEvents,
          beat,
          Number.isFinite(minAll) ? [minAll] : undefined,
        );
        const bassCandidates = pedalBass !== undefined && pedalBass !== minAll
          ? [undefined, minAll, pedalBass]
          : [undefined, minAll];
        if (leftSlice.length >= 3) {
          for (let b = 0; b < bassCandidates.length; b++) {
            const sym = detectChordSymbol(leftSlice, keySig, bassCandidates[b]);
            if (sym) leftLabels.add(sym);
          }
        }
        if (rightSlice.length >= 3) {
          for (let b = 0; b < bassCandidates.length; b++) {
            const sym = detectChordSymbol(rightSlice, keySig, bassCandidates[b]);
            if (sym) rightLabels.add(sym);
          }
        }
        if (leftSlice.length >= 3 || rightSlice.length >= 3) {
          for (let b = 0; b < bassCandidates.length; b++) {
            const sym = detectChordSymbol(bothSlice, keySig, bassCandidates[b]);
            if (sym) {
              if (leftSlice.length >= 3) leftLabels.add(sym);
              if (rightSlice.length >= 3) rightLabels.add(sym);
            }
          }
        }
      }
    }

    const leftArr = Array.from(leftLabels);
    const rightArr = Array.from(rightLabels);

    for (const scale of [1.0, 0.85, 0.72, 0.58, 0.45]) {
      this.resetBadgeAtlas(scale);
      let overflow = false;
      for (let i = 0; i < leftArr.length; i++) {
        if (!this.paintBadgeIntoAtlas('left', leftArr[i], scale, false)) {
          overflow = true;
          break;
        }
      }
      if (!overflow) {
        for (let i = 0; i < rightArr.length; i++) {
          if (!this.paintBadgeIntoAtlas('right', rightArr[i], scale, false)) {
            overflow = true;
            break;
          }
        }
      }
      if (!overflow) break;
    }

    // Clear stale badge references on both rigs before uploading the repacked atlas
    for (const rig of [this.leftRig, this.rightRig]) {
      rig.chordBadge = null;
      rig.lastChordBassKey = -1;
      for (let i = 0; i < 5; i++) {
        rig.badgeEntry[i] = null;
        rig.lastBadgeMidi[i] = -1;
        rig.lastBadgeFinger[i] = -1;
        rig.lastBadgeLabel[i] = '';
      }
    }

    this.badgeAtlasTex.needsUpdate = true;
    if (this.cachedRenderer) {
      this.cachedRenderer.initTexture(this.badgeAtlasTex);
    }
  }

  private getOrCreateBadgeTexture(
    hand: Hand,
    label: string,
  ): BadgeTextureEntry | null {
    const existing = this.badgeAtlasEntries[hand].get(label);
    if (existing) return existing;
    return this.paintBadgeIntoAtlas(hand, label, this.badgeAtlasScale, true);
  }

  private createCrystalGlassMaterial(
    rig: HandRig,
    wristPosArm: THREE.Vector3,
    wristFwdArm: THREE.Vector3,
  ): { material: THREE.MeshPhongMaterial; uniforms: GlassUniforms } {
    const uniforms: GlassUniforms = {
      uOpacity: { value: 0.88 },
      uRimBoost: { value: 0.0 },
      uRimColor: { value: new THREE.Color(rig.rimColorHex) },
      uWristPos: { value: wristPosArm.clone() },
      uWristFwd: { value: wristFwdArm.clone() },
    };

    const material = new THREE.MeshPhongMaterial({
      color: rig.brightColor,
      emissive: rig.baseColor,
      emissiveIntensity: 0.22,
      specular: rig.rimColorHex,
      shininess: 96,
      transparent: true,
      opacity: 1.0,
      depthWrite: false,
      depthTest: true,
      fog: false,
      side: THREE.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    material.customProgramCacheKey = () => 'pianovis-crystal-fresnel-v4';

    material.onBeforeCompile = (shader) => {
      shader.uniforms.uOpacity = uniforms.uOpacity;
      shader.uniforms.uRimBoost = uniforms.uRimBoost;
      shader.uniforms.uRimColor = uniforms.uRimColor;
      shader.uniforms.uWristPos = uniforms.uWristPos;
      shader.uniforms.uWristFwd = uniforms.uWristFwd;

      // Pass bind-pose distance forward from wrist (Armature local space) for smooth cuff dissolve
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
uniform vec3 uWristPos;
uniform vec3 uWristFwd;
varying float vPalmDist;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
vPalmDist = dot(position - uWristPos, uWristFwd);`,
        );

      // View-space Fresnel crystal rim + clear legible translucent interior + wrist fade-out
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uOpacity;
uniform float uRimBoost;
uniform vec3 uRimColor;
varying float vPalmDist;`,
        )
        .replace(
          '#include <opaque_fragment>',
          `float pvNdv = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
float pvOm = 1.0 - pvNdv;
float pvSqrt = sqrt(pvOm);
float pvFresnel = pvOm * pvSqrt * sqrt(pvSqrt);
float pvWristFade = smoothstep(-0.032, 0.012, vPalmDist);
float pvGlassAlpha = mix(0.42, 0.96, pvFresnel) * uOpacity * pvWristFade;
vec3 pvRimGlow = uRimColor * (1.28 + uRimBoost * 0.68);
outgoingLight = mix(outgoingLight * 0.88, pvRimGlow, pvFresnel * 0.88);
float pvF3 = pvFresnel * pvFresnel * pvFresnel;
outgoingLight += uRimColor * pvF3 * (0.38 + uRimBoost * 0.45);
diffuseColor.a = clamp(pvGlassAlpha, 0.0, 0.97);
#include <opaque_fragment>`,
        );
    };

    return { material, uniforms };
  }

  private createHandRig(hand: Hand): HandRig {
    const isRight = hand === 'right';
    const sign: 1 | -1 = isRight ? 1 : -1;
    const baseColor = isRight ? COLOR_RH : COLOR_LH;
    const brightColor = isRight ? COLOR_RH_BRIGHT : COLOR_LH_BRIGHT;
    const rimColorHex = isRight ? 0xfde68a : 0xbae6fd;

    const root = new THREE.Group();
    root.name = `Hand_${hand}`;

    const palmGroup = new THREE.Group();
    palmGroup.name = `HandPalm_${hand}`;
    root.add(palmGroup);

    const startX = isRight ? 0.55 : -1.4;
    const palmCenter = new THREE.Vector3(startX, WHITE_KEY_TOP_Y + 0.62, KEY_FRONT_Z + 0.9);

    return {
      poses: [],
      poseIndex: -1,
      motion: 0,
      hand,
      sign,
      root,
      palmGroup,
      armature: null,
      loaded: false,
      wristRestPos: new THREE.Vector3(),
      wristRestQuat: new THREE.Quaternion(),
      restAlignQuat: new THREE.Quaternion(),
      glassMat: null,
      uniforms: null,
      chains: [],
      auraVisible: new Uint8Array(5),
      auraX: new Float32Array(5),
      auraY: new Float32Array(5),
      auraZ: new Float32Array(5),
      auraScale: new Float32Array(5),
      auraOpacity: new Float32Array(5),
      badgeVisible: new Uint8Array(5),
      badgeOpacity: new Float32Array(5),
      badgeX: new Float32Array(5),
      badgeY: new Float32Array(5),
      badgeZ: new Float32Array(5),
      badgeW: new Float32Array(5),
      badgeH: new Float32Array(5),
      badgeEntry: [null, null, null, null, null],
      badgeHoldTimers: [0, 0, 0, 0, 0],
      chordBadge: null,
      chordCenterX: 0,
      lastChordBassKey: -1,
      overlaysCleared: true,
      lastBadgeMidi: [-1, -1, -1, -1, -1],
      lastBadgeFinger: [-1, -1, -1, -1, -1],
      lastBadgeLabel: ['', '', '', '', ''],
      lastBadgeMode: '',
      lastKeySigObj: undefined,
      lastSolfegeSystem: null,
      lastBadgeKeySig: '',
      lastSettled: false,
      lastBeat: Number.NaN,
      prevDisplayBeat: Number.NaN,
      prevDisplaySong: undefined,
      displayPalmY: palmCenter.y,
      displayPalmVelY: 0,
      displayPalmInit: false,
      lastActiveSig: 0,
      lastUpcomingSig: 0,
      lastSettingsSig: 0,
      lastIsPlaying: false,
      lastMuted: false,
      activeNotes: [],
      activeByFinger: [null, null, null, null, null, null],
      upcomingByFinger: [null, null, null, null, null, null],
      inputsChanged: true,
      hasActive: false,
      activeMeanX: startX,
      hasCrossover: false,
      keySigStr: '',
      solfegeSystem: 'fixed',
      badgeMode: 'finger',
      targetRest: 0.8,
      idleYield: 1,
      nextBeatDist: Infinity,
      idleYieldParkX: null,
      targetWeight: 0,
      smoothPalmCenter: palmCenter.clone(),
      smoothPalmSpreadX: 1.0,
      smoothYaw: 0,
      palmCenter,
      targetPalmX: startX,
      targetPalmY: palmCenter.y,
      targetPalmZ: palmCenter.z,
      currentPalmSpreadX: 1.0,
      targetPalmSpreadX: 1.0,
      currentRoll: 0,
      targetRoll: 0,
      currentYaw: 0,
      targetYaw: 0,
      currentPitch: 0.04,
      targetPitch: 0.04,
      crossoverArc: 0,
      restFactor: 0.8,
      weightImpulse: 0,
      showDynamics: true,
      activeDyn: 0,
      upcomingDyn: 0,
      activeDynForMotion: 0,
      prevActiveIds: [],
      onsetDipAge: -1,
      onsetDipTau: 0.032,
      onsetDipAmpY: 0,
      onsetDipAmpPitch: 0,
      onsetPulseCarryY: 0,
      onsetPulseCarryPitch: 0,
      onsetPulseY: 0,
      onsetPulsePitch: 0,
      reattackPalmLiftY: 0,
      currentOpacity: 0.78,
      collisionX: 0,
      plannedX: startX,
      holdKey: '',
      holdDurationSec: 0,
      solvedTargetPalmPos: palmCenter.clone(),
      solvedTargetPitch: 0.04,
      solvedTargetYaw: 0,
      solvedTargetRoll: 0,
      solvedTargetSpreadX: 1.0,
      lastSolvedPlannedX: startX,
      solvedPalmOffsetX: 0,
      solvedValid: false,
      baseColor,
      brightColor,
      rimColorHex,
    };
  }

  private loadHandGLB(rig: HandRig, url: string): void {
    this.loader.load(
      url,
      (gltf) => {
        if (this.disposed) {
          this.disposeObject3D(gltf.scene);
          return;
        }
        this.setupRigFromGLTF(rig, gltf.scene);
      },
      undefined,
      (err) => {
        // Never crash the app if model loading fails
        console.warn(`[TranslucentHands3D] Failed to load ${url}:`, err);
      },
    );
  }

  private setupRigFromGLTF(rig: HandRig, sceneRoot: THREE.Object3D): void {
    let sourceMesh: THREE.SkinnedMesh | null = null;
    const boneByName = new Map<string, THREE.Bone>();

    sceneRoot.traverse((obj) => {
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh && !sourceMesh) {
        sourceMesh = obj as THREE.SkinnedMesh;
      }
      if ((obj as THREE.Bone).isBone) {
        boneByName.set(obj.name, obj as THREE.Bone);
      }
    });

    if (!sourceMesh) {
      console.warn(`[TranslucentHands3D] No SkinnedMesh found in ${rig.hand} hand GLB.`);
      this.disposeObject3D(sceneRoot);
      return;
    }

    const skinnedMesh: THREE.SkinnedMesh = sourceMesh;
    const wristBone = boneByName.get('wrist');
    if (!wristBone) {
      console.warn(`[TranslucentHands3D] Missing wrist bone in ${rig.hand} hand GLB.`);
      this.disposeObject3D(sceneRoot);
      return;
    }

    // Track original GLB geometries/materials/skeleton for disposal
    const trackedSkeleton = skinnedMesh.skeleton;
    this.disposables.push(skinnedMesh.geometry);
    if (trackedSkeleton) {
      this.disposables.push(trackedSkeleton);
    }
    const oldMats = Array.isArray(skinnedMesh.material)
      ? skinnedMesh.material
      : [skinnedMesh.material];
    oldMats.forEach((m) => this.disposables.push(m));

    // Also include every bone in skeleton map (fallback if GLTF loader wraps joints differently)
    for (const b of skinnedMesh.skeleton.bones) {
      boneByName.set(b.name, b);
    }

    // Record wrist canonical rest basis & align Armature so palm lies flat facing -Z, dorsal +Y
    rig.wristRestPos.copy(wristBone.position);
    rig.wristRestQuat.copy(wristBone.quaternion);
    rig.restAlignQuat.copy(wristBone.quaternion).invert();

    const armature = sceneRoot;
    armature.scale.setScalar(HAND_SCALE);
    armature.quaternion.copy(rig.restAlignQuat);
    armature.position
      .copy(rig.wristRestPos)
      .multiplyScalar(-HAND_SCALE)
      .applyQuaternion(rig.restAlignQuat);
    rig.armature = armature;
    rig.palmGroup.add(armature);

    // Wrist forward vector (-Z in aligned space) expressed in Armature local space for shader cuff fade
    const wristFwdArm = new THREE.Vector3(0, 0, -1).applyQuaternion(rig.wristRestQuat).normalize();

    // Two-pass self-occlusion-free Crystal Fresnel Glass material
    // Pass 1: Depth-prepass SkinnedMesh twin bound to the EXACT same skeleton (shared material)
    const prepassMesh = new THREE.SkinnedMesh(skinnedMesh.geometry, this.sharedPrepassMat);
    prepassMesh.name = `HandPrepass_${rig.hand}`;
    prepassMesh.position.copy(skinnedMesh.position);
    prepassMesh.quaternion.copy(skinnedMesh.quaternion);
    prepassMesh.scale.copy(skinnedMesh.scale);
    prepassMesh.bind(skinnedMesh.skeleton, skinnedMesh.bindMatrix);
    prepassMesh.castShadow = false;
    prepassMesh.receiveShadow = false;
    prepassMesh.frustumCulled = false;
    prepassMesh.renderOrder = 10;
    if (skinnedMesh.parent) {
      skinnedMesh.parent.add(prepassMesh);
    } else {
      armature.add(prepassMesh);
    }

    // Pass 2: Visible Crystal Fresnel Glass SkinnedMesh
    const { material: glassMat, uniforms } = this.createCrystalGlassMaterial(
      rig,
      rig.wristRestPos,
      wristFwdArm,
    );
    skinnedMesh.name = `HandGlass_${rig.hand}`;
    skinnedMesh.material = glassMat;
    skinnedMesh.castShadow = false;
    skinnedMesh.receiveShadow = false;
    skinnedMesh.frustumCulled = false;
    skinnedMesh.renderOrder = 11;

    rig.glassMat = glassMat;
    rig.uniforms = uniforms;
    this.disposables.push(glassMat);

    // Build exact flat-bone IK chains directly from GLB rest transforms
    const chains: FingerChain[] = [];
    for (const f of [1, 2, 3, 4, 5] as FingerNumber[]) {
      const names = FINGER_BONE_NAMES[f];
      const b0 = boneByName.get(names[0]);
      const b1 = boneByName.get(names[1]);
      const b2 = boneByName.get(names[2]);
      const b3 = boneByName.get(names[3]);
      if (!b0 || !b1 || !b2 || !b3) {
        console.warn(`[TranslucentHands3D] Missing bones for ${rig.hand} finger ${f}`);
        rig.palmGroup.remove(armature);
        rig.armature = null;
        rig.glassMat = null;
        rig.uniforms = null;
        this.disposeObject3D(sceneRoot);
        return;
      }

      const bones: [THREE.Bone, THREE.Bone, THREE.Bone, THREE.Bone] = [b0, b1, b2, b3];
      const restPosArm: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
        b0.position.clone(),
        b1.position.clone(),
        b2.position.clone(),
        b3.position.clone(),
      ];
      const restQuatArm: [
        THREE.Quaternion,
        THREE.Quaternion,
        THREE.Quaternion,
        THREE.Quaternion,
      ] = [
        b0.quaternion.clone(),
        b1.quaternion.clone(),
        b2.quaternion.clone(),
        b3.quaternion.clone(),
      ];

      const toAligned = (pArm: THREE.Vector3) =>
        pArm.clone().sub(rig.wristRestPos).applyQuaternion(rig.restAlignQuat);

      const restPosAligned: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
        toAligned(restPosArm[0]),
        toAligned(restPosArm[1]),
        toAligned(restPosArm[2]),
        toAligned(restPosArm[3]),
      ];

      const d0 = restPosAligned[1].clone().sub(restPosAligned[0]);
      const d1 = restPosAligned[2].clone().sub(restPosAligned[1]);
      const d2 = restPosAligned[3].clone().sub(restPosAligned[2]);
      const l0 = Math.max(0.001, d0.length());
      const l1 = Math.max(0.001, d1.length());
      const l2 = Math.max(0.001, d2.length());

      d0.divideScalar(l0);
      d1.divideScalar(l1);
      d2.divideScalar(l2);

      // Horizontal rest yaw angle around +Y (0 = pointing straight toward -Z)
      const tipSpan = restPosAligned[3].clone().sub(restPosAligned[0]);
      const restYaw = Math.atan2(tipSpan.x, -tipSpan.z);

      const restCurve = REST_CURVE_LOCAL[f];
      const initTipLocal = new THREE.Vector3(
        restPosAligned[0].x + restCurve.dx * rig.sign * -1,
        restPosAligned[0].y + restCurve.dy,
        restPosAligned[0].z + restCurve.dz,
      );

      // Precompute finger-specific tendon coupling constants & 65-entry monotone reach LUT
      const isThumb = f === 1;
      const gamma = isThumb ? 0.40 : f === 5 ? 0.42 : 0.46;
      const uMax = Math.min(THREE.MathUtils.degToRad(isThumb ? 52 : 72), (Math.PI / (1 + gamma)) * 0.92);
      const reachLut = new Float32Array(65);
      for (let k = 0; k <= 64; k++) {
        const uk = (uMax * k) / 64;
        const uk2 = (1 + gamma) * uk;
        const ax = l0 + l1 * Math.cos(uk) + l2 * Math.cos(uk2);
        const ay = -(l1 * Math.sin(uk) + l2 * Math.sin(uk2));
        reachLut[k] = Math.hypot(ax, ay);
      }
      const minReachable = reachLut[64];

      chains.push({
        finger: f,
        isThumb,
        bones,
        restPosArm,
        restQuatArm,
        restPosAligned,
        restDirAligned: [d0, d1, d2],
        lengths: [l0, l1, l2],
        gamma,
        uMax,
        minReachable,
        reachLut,
        solvedJ1Aligned: restPosAligned[1].clone(),
        solvedJ2Aligned: restPosAligned[2].clone(),
        solvedTipAligned: restPosAligned[3].clone(),
        committedJ1Aligned: new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN),
        committedJ2Aligned: new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN),
        committedTipAligned: new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN),
        bonesCommitted: false,
        bonesDirty: true,
        solvedTargetTipWorld: new THREE.Vector3(),
        solvedTargetTipLocal: initTipLocal.clone(),
        restYaw,
        currentTipLocal: initTipLocal.clone(),
        targetTipLocal: initTipLocal.clone(),
        displayTipLocal: initTipLocal.clone(),
        displayTipVelLocal: new THREE.Vector3(),
        displayTipInit: false,
        wasActiveLastFrame: false,
        isReattacking: false,
        lastSolvedPhi: restCurve.phiDeg,
        lastSolvedMaxSplay: undefined,
        currentGlow: 0,
        targetGlow: 0,
        isActive: false,
        targetVelocity: 0.65,
        lastActiveMidi: null,
        lastJ0World: new THREE.Vector3(),
        lastTipWorld: new THREE.Vector3(),
        lastJ1World: new THREE.Vector3(),
        lastJ2World: new THREE.Vector3(),
        lastStrikeY: WHITE_KEY_TOP_Y,
        lastKeyX: 0,
        lastKeyZ: 0,
        lastIsBlack: false,
        lastSplayUsedDeg: 0,
        lastTheta0Deg: 0,
        lastTheta1Deg: 0,
        lastTheta2Deg: 0,
        lastPipBendDeg: 0,
        lastDipBendDeg: 0,
        lastDeltaYawDeg: 0,
      });
    }

    rig.chains = chains;
    rig.loaded = true;
    rig.lastSettled = false;
  }

  /**
   * Analytic strictly-convex 3-link piano-finger IK in aligned wrist-origin meter space.
   * Uses anatomical flexor tendon coupling (`dipBend = gamma * pipBend`) to solve exact
   * bone lengths (`L0, L1, L2`) with zero stretching, zero twisting, and a mathematically
   * guaranteed convex monotonic arch (`theta0 >= theta1 >= theta2`, zero dorsal DIP buckling).
   */
  private solveFingerChain(
    rig: HandRig,
    chain: FingerChain,
    targetAligned: THREE.Vector3,
    _phiDeg: number,
    maxSplayOverride?: number,
    writeBones = false,
  ): void {
    chain.lastSolvedPhi = _phiDeg;
    chain.lastSolvedMaxSplay = maxSplayOverride;
    const j0 = chain.restPosAligned[0];
    const [L0, L1, L2] = chain.lengths;
    const totalLen = L0 + L1 + L2;

    // Displacement from knuckle (j0) to target in aligned palm-local meters
    this.tmpVecA.subVectors(targetAligned, j0);

    // Precomputed flexor tendon coupling constants (DIP flexion = gamma * PIP flexion)
    const gamma = chain.gamma;
    const uMax = chain.uMax;
    const minReachable = chain.minReachable;
    const maxTotal = totalLen * 0.992;
    const minTotal = Math.max(minReachable + 0.0015, chain.isActive ? 0.022 : totalLen * 0.72);

    // For active fingers that land closer than minTotal, deepen Z only (keeping X and Y exact!)
    // so the fingertip never drifts sideways off its key or into neighboring black keys.
    if (chain.isActive) {
      const dist3 = Math.hypot(this.tmpVecA.x, this.tmpVecA.y, this.tmpVecA.z);
      if (dist3 < minTotal) {
        const xySq = this.tmpVecA.x * this.tmpVecA.x + this.tmpVecA.y * this.tmpVecA.y;
        if (xySq < minTotal * minTotal - 1e-6) {
          this.tmpVecA.z = -Math.sqrt(minTotal * minTotal - xySq);
        }
      }
    }

    // Compute lateral MCP splay relative to finger's anatomical rest yaw (wrapped to [-PI, PI])
    const horizDist = Math.hypot(this.tmpVecA.x, this.tmpVecA.z);
    const yawThreshold = chain.isActive ? 0.0005 : 0.008;
    let yaw = chain.isActive ? 0 : chain.restYaw;
    let clampedOffset = 0;
    if (horizDist > yawThreshold) {
      const rawYaw = Math.atan2(this.tmpVecA.x, -this.tmpVecA.z);
      let deltaYaw = rawYaw - chain.restYaw;
      if (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      else if (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      const maxSplay =
        maxSplayOverride !== undefined
          ? Math.min(ACTIVE_MAX_SPLAY_RAD[chain.finger], maxSplayOverride)
          : chain.isActive
            ? ACTIVE_MAX_SPLAY_RAD[chain.finger]
            : IDLE_MAX_SPLAY_RAD[chain.finger];
      clampedOffset = Math.max(-maxSplay, Math.min(maxSplay, deltaYaw));
      yaw = chain.restYaw + clampedOffset;
    }
    chain.lastSplayUsedDeg = THREE.MathUtils.radToDeg(clampedOffset);

    // Sagittal plane basis: forward along splay direction, up = palm dorsal +Y
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    this.tmpForward.set(sinY, 0, -cosY);
    this.tmpSide.set(cosY, 0, sinY);

    // Project target into sagittal plane (sFwd, sUp); prevent non-thumb fingers folding backward
    let sFwd = this.tmpVecA.dot(this.tmpForward);
    const minFwd = chain.isActive ? 0.008 : 0.022;
    if (!chain.isThumb && sFwd < minFwd) {
      sFwd = minFwd;
    }
    let sUp = this.tmpVecA.y;

    // Clamp radial distance strictly to reachable coupled-arch domain while preserving exact active key contact height
    let rTotal = Math.hypot(sFwd, sUp);
    if (rTotal > maxTotal) {
      if (chain.isActive && Math.abs(sUp) < maxTotal * 0.96 && rTotal <= maxTotal * 1.14) {
        sFwd = (sFwd >= 0 ? 1 : -1) * Math.sqrt(Math.max(1e-6, maxTotal * maxTotal - sUp * sUp));
      } else {
        const k = maxTotal / rTotal;
        sFwd *= k;
        sUp *= k;
      }
      rTotal = maxTotal;
    } else if (rTotal < minTotal) {
      if (chain.isActive && Math.abs(sUp) < minTotal * 0.95) {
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

    // Solve strictly monotone scalar R(u) = rTotal via 65-entry LUT bracket + 2-step refinement (< 1e-6 rad error)
    let u = 0;
    if (rTotal < totalLen * 0.9999) {
      const lut = chain.reachLut;
      if (rTotal <= lut[64]) {
        u = uMax;
      } else {
        let loI = 0;
        let hiI = 64;
        while (hiI - loI > 1) {
          const midI = (loI + hiI) >>> 1;
          if (lut[midI] > rTotal) loI = midI;
          else hiI = midI;
        }
        let lo = (uMax * loI) / 64;
        let hi = (uMax * hiI) / 64;
        const rLo = lut[loI];
        const rHi = lut[hiI];
        const denom = rLo - rHi;
        let mid = denom > 1e-9 ? lo + ((rLo - rTotal) / denom) * (hi - lo) : 0.5 * (lo + hi);
        for (let iter = 0; iter < 2; iter++) {
          const mid2 = (1 + gamma) * mid;
          const ax = L0 + L1 * Math.cos(mid) + L2 * Math.cos(mid2);
          const ay = -(L1 * Math.sin(mid) + L2 * Math.sin(mid2));
          if (Math.hypot(ax, ay) > rTotal) lo = mid;
          else hi = mid;
          mid = 0.5 * (lo + hi);
        }
        u = mid;
      }
    }

    const u2 = (1 + gamma) * u;
    const archX = L0 + L1 * Math.cos(u) + L2 * Math.cos(u2);
    const archY = -(L1 * Math.sin(u) + L2 * Math.sin(u2));

    // Rigid sagittal orientation placing exact coupled arch onto (sFwd, sUp):
    // theta0 >= theta1 >= theta2 is guaranteed unconditionally!
    const psi = Math.atan2(sUp, sFwd);
    let theta0 = psi - Math.atan2(archY, archX);
    // For active fingers keep exact key contact (never rotate downward through key surfaces);
    // for idle fingers prevent dorsal hyper-extension while letting clearance pass re-lift cleanly if needed.
    const maxTheta0 = THREE.MathUtils.degToRad(44);
    const minTheta0 = THREE.MathUtils.degToRad(-72);
    if (!chain.isActive) {
      theta0 = Math.max(minTheta0, Math.min(maxTheta0, theta0));
    } else if (theta0 < minTheta0) {
      theta0 = minTheta0;
    }
    const theta1 = theta0 - u;
    const theta2 = theta0 - u2;

    chain.lastTheta0Deg = THREE.MathUtils.radToDeg(theta0);
    chain.lastTheta1Deg = THREE.MathUtils.radToDeg(theta1);
    chain.lastTheta2Deg = THREE.MathUtils.radToDeg(theta2);
    chain.lastPipBendDeg = THREE.MathUtils.radToDeg(u);
    chain.lastDipBendDeg = THREE.MathUtils.radToDeg(gamma * u);
    chain.lastDeltaYawDeg = THREE.MathUtils.radToDeg(clampedOffset);

    // Reconstruct exact joint positions in sagittal plane -> aligned meter space
    const j1Fwd = L0 * Math.cos(theta0);
    const j1Up = L0 * Math.sin(theta0);
    const j2Fwd = j1Fwd + L1 * Math.cos(theta1);
    const j2Up = j1Up + L1 * Math.sin(theta1);
    const tipFwd = j2Fwd + L2 * Math.cos(theta2);
    const tipUp = j2Up + L2 * Math.sin(theta2);

    this.tmpJ1
      .copy(j0)
      .addScaledVector(this.tmpForward, j1Fwd)
      .addScaledVector(WORLD_UP, j1Up);

    this.tmpJ2
      .copy(j0)
      .addScaledVector(this.tmpForward, j2Fwd)
      .addScaledVector(WORLD_UP, j2Up);

    this.tmpTip
      .copy(j0)
      .addScaledVector(this.tmpForward, tipFwd)
      .addScaledVector(WORLD_UP, tipUp);

    // Gentle outward anatomical roll offset on thumb metacarpal feel
    if (chain.isThumb && !chain.isActive) {
      this.tmpJ1.addScaledVector(this.tmpSide, -rig.sign * 0.002);
    }

    chain.solvedJ1Aligned.copy(this.tmpJ1);
    chain.solvedJ2Aligned.copy(this.tmpJ2);
    chain.solvedTipAligned.copy(this.tmpTip);
    chain.bonesDirty = true;

    if (writeBones) {
      this.commitChainBones(rig, chain);
    }
  }

  /** Commits final solved joint positions & orientations to GLB bones once per frame (skips unchanged chains). */
  private commitChainBones(rig: HandRig, chain: FingerChain): void {
    if (!chain.bonesDirty && chain.bonesCommitted) return;
    if (
      chain.bonesCommitted &&
      chain.solvedTipAligned.distanceToSquared(chain.committedTipAligned) < 1e-10 &&
      chain.solvedJ2Aligned.distanceToSquared(chain.committedJ2Aligned) < 1e-10 &&
      chain.solvedJ1Aligned.distanceToSquared(chain.committedJ1Aligned) < 1e-10
    ) {
      chain.bonesDirty = false;
      return;
    }

    const j0 = chain.restPosAligned[0];
    const j1 = chain.solvedJ1Aligned;
    const j2 = chain.solvedJ2Aligned;
    const tip = chain.solvedTipAligned;

    // Compute exact unit segment directions in aligned meter space
    this.tmpDir0.subVectors(j1, j0).normalize();
    this.tmpDir1.subVectors(j2, j1).normalize();
    this.tmpDir2.subVectors(tip, j2).normalize();

    // Shortest-arc delta rotations from each rest bone direction -> solved direction
    this.tmpDelta0.setFromUnitVectors(chain.restDirAligned[0], this.tmpDir0);
    this.tmpDelta1.setFromUnitVectors(chain.restDirAligned[1], this.tmpDir1);
    this.tmpDelta2.setFromUnitVectors(chain.restDirAligned[2], this.tmpDir2);

    // Write back into flat GLB bones (b0 stays anchored to the palm at rest position)
    this.applyBoneTransform(rig, chain, 0, j0, this.tmpDelta0);
    this.applyBoneTransform(rig, chain, 1, j1, this.tmpDelta1);
    this.applyBoneTransform(rig, chain, 2, j2, this.tmpDelta2);
    this.applyBoneTransform(rig, chain, 3, tip, this.tmpDelta2);

    chain.committedJ1Aligned.copy(j1);
    chain.committedJ2Aligned.copy(j2);
    chain.committedTipAligned.copy(tip);
    chain.bonesCommitted = true;
    chain.bonesDirty = false;
  }

  private commitRigBones(rig: HandRig): void {
    if (!rig.loaded || !rig.palmGroup.visible) return;
    for (let i = 0; i < rig.chains.length; i++) {
      this.commitChainBones(rig, rig.chains[i]);
    }
  }

  private applyBoneTransform(
    rig: HandRig,
    chain: FingerChain,
    idx: 0 | 1 | 2 | 3,
    posAligned: THREE.Vector3,
    deltaAligned: THREE.Quaternion,
  ): void {
    const bone = chain.bones[idx];
    if (idx !== 0) {
      bone.position
        .copy(posAligned)
        .applyQuaternion(rig.wristRestQuat)
        .add(rig.wristRestPos);
    }
    // q_armature = wristRestQuat * deltaAligned * inv(wristRestQuat) * restQuatArm
    this.tmpQuat
      .copy(rig.wristRestQuat)
      .multiply(deltaAligned)
      .multiply(rig.restAlignQuat)
      .multiply(chain.restQuatArm[idx]);
    bone.quaternion.copy(this.tmpQuat);
  }

  private clearRigOverlays(rig: HandRig): void {
    if (rig.overlaysCleared) return;
    for (let i = 0; i < 5; i++) {
      rig.auraVisible[i] = 0;
      rig.auraOpacity[i] = 0;
      rig.badgeVisible[i] = 0;
      rig.badgeOpacity[i] = 0;
      rig.badgeHoldTimers[i] = 0;
      rig.lastBadgeMidi[i] = -1;
      rig.lastBadgeFinger[i] = -1;
      rig.lastBadgeLabel[i] = '';
    }
    rig.overlaysCleared = true;
  }

  private flushHandOverlays(): void {
    const auraArr = this.auraInterleaved.array as Float32Array;
    const badgeArr = this.badgeInterleaved.array as Float32Array;
    let auraCount = 0;
    let badgeCount = 0;

    for (let r = 0; r < 2; r++) {
      const rig = r === 0 ? this.leftRig : this.rightRig;
      if (!rig.root.visible) continue;
      const col = r === 0 ? this.lhBrightColor : this.rhBrightColor;
      for (let i = 0; i < 5; i++) {
        if (rig.auraVisible[i] && rig.auraOpacity[i] > 0.015) {
          const aOp = rig.auraOpacity[i];
          const aOff = auraCount * 7;
          auraArr[aOff] = rig.auraX[i];
          auraArr[aOff + 1] = rig.auraY[i];
          auraArr[aOff + 2] = rig.auraZ[i];
          auraArr[aOff + 3] = rig.auraScale[i];
          auraArr[aOff + 4] = col.r * aOp;
          auraArr[aOff + 5] = col.g * aOp;
          auraArr[aOff + 6] = col.b * aOp;
          auraCount++;
        }
        if (rig.badgeVisible[i] && rig.badgeOpacity[i] > 0.015) {
          const entry = rig.badgeEntry[i];
          if (entry) {
            const bOff = badgeCount * 10;
            badgeArr[bOff] = rig.badgeX[i];
            badgeArr[bOff + 1] = rig.badgeY[i];
            badgeArr[bOff + 2] = rig.badgeZ[i];
            badgeArr[bOff + 3] = rig.badgeOpacity[i];
            badgeArr[bOff + 4] = rig.badgeW[i];
            badgeArr[bOff + 5] = rig.badgeH[i];
            badgeArr[bOff + 6] = entry.u0;
            badgeArr[bOff + 7] = entry.v0;
            badgeArr[bOff + 8] = entry.uW;
            badgeArr[bOff + 9] = entry.vH;
            badgeCount++;
          }
        }
      }
    }

    if (auraCount > 0 || this.prevAuraCount > 0) {
      this.auraInstanced.count = auraCount;
      this.auraInstanced.visible = auraCount > 0;
      if (auraCount > 0) {
        this.auraInterleaved.clearUpdateRanges();
        this.auraInterleaved.addUpdateRange(0, auraCount * 7);
        this.auraInterleaved.needsUpdate = true;
      }
      this.prevAuraCount = auraCount;
    }

    if (badgeCount > 0 || this.prevBadgeCount > 0) {
      this.badgeInstanced.count = badgeCount;
      this.badgeInstanced.visible = badgeCount > 0;
      if (badgeCount > 0) {
        this.badgeInterleaved.clearUpdateRanges();
        this.badgeInterleaved.addUpdateRange(0, badgeCount * 10);
        this.badgeInterleaved.needsUpdate = true;
      }
      this.prevBadgeCount = badgeCount;
    }
  }

  private static readonly planCache = new WeakMap<
    SongDefinition,
    Partial<Record<VisualizerSettings['handMode'], { leftPoses: HandPose[]; rightPoses: HandPose[]; displaySong: SongDefinition }>>
  >();

  /**
   * Pure, cached score-level fingering & pose planner shared by 3D hands, waterfall, and sheet music
   * so all three views display the exact same finger numbers.
   */
  public static computePlannedHands(
    song: SongDefinition,
    mode: VisualizerSettings['handMode'],
  ): { leftPoses: HandPose[]; rightPoses: HandPose[]; displaySong: SongDefinition } {
    let byMode = TranslucentHands3D.planCache.get(song);
    const cached = byMode?.[mode];
    if (cached) return cached;

    const notes = song.notes.filter(n => mode === 'both' || n.hand === mode);
    const beats = new Set<number>();
    for (const n of notes) {
      beats.add(n.startBeat);
      beats.add(n.startBeat + n.durationBeats);
    }
    const left: { hand: Hand; sign: 1 | -1; poses: HandPose[] } = { hand: 'left', sign: -1, poses: [] };
    const right: { hand: Hand; sign: 1 | -1; poses: HandPose[] } = { hand: 'right', sign: 1, poses: [] };
    const resolvedLeft: NoteEvent[] = [];
    const resolvedRight: NoteEvent[] = [];
    const active: NoteEvent[] = [];
    const keptActive = new Set<string>();
    const rescuedHandById = new Map<string, Hand>();
    const effectiveActive: NoteEvent[] = [];
    let cursor = 0;
    for (const beat of Array.from(beats).sort((a, b) => a - b)) {
      while (cursor < notes.length && notes[cursor].startBeat <= beat + 1e-6) {
        active.push(notes[cursor++]);
      }
      for (let i = active.length - 1; i >= 0; i--) {
        if (active[i].startBeat + active[i].durationBeats <= beat + 1e-6) {
          rescuedHandById.delete(active[i].id);
          active.splice(i, 1);
        }
      }
      effectiveActive.length = 0;
      for (let i = 0; i < active.length; i++) {
        const n = active[i];
        const overrideHand = rescuedHandById.get(n.id);
        effectiveActive.push(
          overrideHand && overrideHand !== n.hand ? { ...n, hand: overrideHand } : n,
        );
      }
      resolvePhysicalTwoHandNotes(effectiveActive, resolvedLeft, resolvedRight);
      keptActive.clear();
      for (let i = 0; i < resolvedLeft.length; i++) {
        const n = resolvedLeft[i];
        keptActive.add(n.id);
        if (n.hand !== 'left') rescuedHandById.set(n.id, 'left');
      }
      for (let i = 0; i < resolvedRight.length; i++) {
        const n = resolvedRight[i];
        keptActive.add(n.id);
        if (n.hand !== 'right') rescuedHandById.set(n.id, 'right');
      }
      // Once a sustained note is physically released (sustain pedal holds its audio),
      // prune it from `active` so it never resurrects on a later rest beat.
      for (let i = active.length - 1; i >= 0; i--) {
        if (!keptActive.has(active[i].id)) {
          rescuedHandById.delete(active[i].id);
          active.splice(i, 1);
        }
      }
      TranslucentHands3D.addPose(left, resolvedLeft, beat);
      TranslucentHands3D.addPose(right, resolvedRight, beat);
    }
    TranslucentHands3D.planFingers(left, song, right.poses);
    TranslucentHands3D.planFingers(right, song, left.poses);

    if (hasConcertFingering(song) && mode === 'both') {
      TranslucentHands3D.planHandOffs(left.poses, right.poses, -1);
      TranslucentHands3D.planHandOffs(right.poses, left.poses, 1);
    }

    // The incoming waterfall & sheet-music labels must preview the same fingering as the
    // 3D hands. Keep score timing and the audio engine's source objects immutable.
    // For rolled chords, prefer each note's finger at the peak rolled-chord pose
    // so all views show strictly monotonic, conflict-free chord fingers.
    const attacks = new Map<string, FingerNumber>();
    const assignedHands = new Map<string, Hand>();
    for (const rig of [left, right]) {
      for (const pose of rig.poses) {
        for (const n of pose.notes) {
          if (Math.abs(n.startBeat - pose.beat) < 1e-6) {
            attacks.set(n.id, n.finger);
            assignedHands.set(n.id, rig.hand);
          }
        }
      }
      for (let pi = 0; pi < rig.poses.length; pi++) {
        const pose = rig.poses[pi];
        if (pose.notes.length < 3) continue;
        const ns = pose.notes;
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
          spread >= 0.015 - 1e-6 &&
          spread <= 0.32 + 1e-6 &&
          maxEnd - minEnd <= 0.30 + 1e-6 &&
          Math.abs(maxStart - pose.beat) < 1e-6
        ) {
          const isRight = rig.hand === 'right';
          let alreadyMonotonic = true;
          for (let m = 1; m < ns.length; m++) {
            const fPrev = attacks.get(ns[m - 1].id) ?? ns[m - 1].finger;
            const fCur = attacks.get(ns[m].id) ?? ns[m].finger;
            if (isRight ? fCur <= fPrev : fCur >= fPrev) {
              alreadyMonotonic = false;
              break;
            }
          }
          if (!alreadyMonotonic) {
            const prevPose = pi > 0 ? rig.poses[pi - 1] : null;
            const droppedPrev = prevPose ? prevPose.notes.filter((pn) => !ns.some((cn) => cn.id === pn.id)) : [];
            if (droppedPrev.length === 0) {
              for (const n of ns) attacks.set(n.id, n.finger);
            } else {
              const boundF = isRight
                ? Math.max(...droppedPrev.map((d) => attacks.get(d.id) ?? d.finger))
                : Math.min(...droppedPrev.map((d) => attacks.get(d.id) ?? d.finger));
              const fitsAfterDropped = isRight ? boundF + ns.length <= 5 : boundF - ns.length >= 1;
              if (fitsAfterDropped) {
                for (let m = 0; m < ns.length; m++) {
                  const fAssign = (isRight ? boundF + 1 + m : boundF - 1 - m) as FingerNumber;
                  attacks.set(ns[m].id, fAssign);
                }
              } else if (prevPose) {
                const unionMap = new Map<string, NoteEvent>();
                for (const pn of prevPose.notes) unionMap.set(pn.id, pn);
                for (const cn of ns) unionMap.set(cn.id, cn);
                const union = Array.from(unionMap.values()).sort((a, b) => a.midi - b.midi);
                if (union.length <= 5) {
                  for (let m = 0; m < union.length; m++) {
                    const fAssign = (isRight ? 1 + m : 5 - m) as FingerNumber;
                    attacks.set(union[m].id, fAssign);
                  }
                } else {
                  for (const n of ns) attacks.set(n.id, n.finger);
                }
              } else {
                for (const n of ns) attacks.set(n.id, n.finger);
              }
            }
          }
        }
      }
    }
    const displaySong: SongDefinition = {
      ...song,
      notes: song.notes.map(n => {
        const finger = attacks.get(n.id);
        const hand = assignedHands.get(n.id) ?? n.hand;
        return finger && (finger !== n.finger || hand !== n.hand) ? { ...n, hand, finger } : n;
      }),
    };
    const result = { leftPoses: left.poses, rightPoses: right.poses, displaySong };
    if (!byMode) {
      byMode = {};
      TranslucentHands3D.planCache.set(song, byMode);
    }
    byMode[mode] = result;
    return result;
  }

  /**
   * Sweep the score once, resolving reach at both attacks and releases. Each hand
   * keeps its shape through partial releases. Never edit playback or score notes.
   */
  private planHands(song: SongDefinition, mode: VisualizerSettings['handMode']): void {
    const songChanged = this.plannedSong !== song;
    this.plannedSong = song;
    this.plannedMode = mode;
    if (songChanged) {
      this.lastPass4UpperHand = null;
      this.chordLookup = song.keySignature
        ? buildChordSymbolLookup(song.notes, song.keySignature, song.pedalEvents)
        : undefined;
      if (this.badgeAtlasCtx && this.warmedSong !== song) {
        this.setSong(song, this.cachedRenderer);
      }
    }
    const left = this.leftRig;
    const right = this.rightRig;
    left.collisionX = right.collisionX = 0;
    left.smoothYaw = right.smoothYaw = 0;
    left.lastSettled = right.lastSettled = false;
    this.clearRigOverlays(left);
    this.clearRigOverlays(right);
    const planned = TranslucentHands3D.computePlannedHands(song, mode);
    left.poses = planned.leftPoses;
    right.poses = planned.rightPoses;
    this.displaySong = planned.displaySong;
  }

  private static addPose(rig: { hand: Hand; sign: 1 | -1; poses: HandPose[] }, notes: NoteEvent[], beat: number): void {
    const last = rig.poses[rig.poses.length - 1];
    if (last) {
      for (const n of last.notes) {
        if (!notes.some(other => other.id === n.id)) {
          n.release = Math.min(n.release, beat);
        }
      }
      if (notes.every(n => last.notes.some(old =>
        old.id === n.id && old.release > beat + 1e-6))) return;
    }
    if (!notes.length) return;
    rig.poses.push({
      beat, notes: notes.map(n => ({ ...n, hand: rig.hand, release: n.startBeat + n.durationBeats })),
      x: 0, spread: 1, blackShift: 0, travel: 0,
    });
  }

  /**
   * Dynamic programming over at most ten ordered fingerings per attack.
   * Prefer the score and a relaxed shape, penalize moving a held key to a
   * different finger, and reserve free fingers for the following attack.
   */
  public planFingers(
    rig: { hand: Hand; sign: 1 | -1; poses: HandPose[] },
    song: SongDefinition,
    otherPoses?: HandPose[],
  ): void {
    TranslucentHands3D.planFingers(rig, song, otherPoses);
  }

  private static planFingers(
    rig: { hand: Hand; sign: 1 | -1; poses: HandPose[] },
    song: SongDefinition,
    otherPoses?: HandPose[],
  ): void {
    type Choice = { fingers: FingerNumber[]; x: number; cost: number; parent?: Choice };
    let choices: Choice[] = [];
    let prev: HandPose | undefined;
    const poses = rig.poses;
    const concertFingering = hasConcertFingering(song);
    if (!concertFingering && rig.hand === 'left' && otherPoses?.length && poses.length)
      separateInnerVoices(poses, otherPoses);
    // A short pedal overlap at the top of a grace leap is not a held
    // octave. Reserving the fifth finger there also steals the bass attack.
    if (concertFingering) {
      for (let i = 2; i < poses.length; i++) {
        const grace = poses[i - 2], prev = poses[i - 1], pose = poses[i];
        if (grace.notes.length !== 1 || prev.notes.length !== 1 || pose.notes.length !== 2 ||
            prev.beat - grace.beat > 0.061 || pose.beat - prev.beat < 0.2) continue;
        const held = prev.notes[0];
        if (Math.abs(held.midi - grace.notes[0].midi) < 12 ||
            pose.notes[1].midi - pose.notes[0].midi < 10 ||
            held.release - pose.beat > 0.061 ||
            !song.pedalEvents.some(p => p.startBeat <= prev.beat && p.endBeat >= pose.beat)) continue;
        const index = pose.notes.findIndex(n => n.id === held.id);
        if (index >= 0) {
          held.release = pose.beat;
          pose.notes.splice(index, 1);
        }
      }
    }
    const ROLL_STEP_MAX = ROLLED_CHORD_MAX_STEP_BEATS + 1e-6;
    // When the last attack will force a release, let the pedal take the
    // trailing key one step earlier. This leaves time for the wrist to travel.
    for (let i = 1; i + 1 < poses.length; i++) {
      const prevPose = poses[i - 1];
      const pose = poses[i];
      const next = poses[i + 1];
      if (pose.notes.length < 3 || pose.beat - prevPose.beat > ROLL_STEP_MAX ||
          next.beat - pose.beat > ROLL_STEP_MAX) continue;
      const ascending = next.notes[next.notes.length - 1].midi > pose.notes[pose.notes.length - 1].midi;
      const edge = ascending ? 0 : pose.notes.length - 1;
      const first = pose.notes[edge];
      const last = next.notes[ascending ? next.notes.length - 1 : 0];
      if (Math.abs(last.midi - first.midi) <= MAX_HAND_SPAN_SEMITONES ||
          next.beat - first.startBeat > ROLLED_CHORD_MAX_SPREAD_BEATS + 1e-6 ||
          first.startBeat + first.durationBeats - next.beat < ROLLED_CHORD_MIN_OVERLAP_BEATS ||
          !pose.notes.every(n => n === first || next.notes.some(m => m.id === n.id))) continue;
      const held = prevPose.notes.find(n => n.id === first.id);
      if (held && song.pedalEvents.some(p => p.startBeat <= prevPose.beat && p.endBeat >= next.beat)) {
        held.release = Math.min(held.release, pose.beat);
        pose.notes.splice(edge, 1);
      }
    }

    // Performance transcriptions often overlap successive sixteenths by
    // a few milliseconds. Release only that trailing contact at the next
    // attack, preserving held voices, rolled chords and audio durations.
    for (let i = 1; i < poses.length; i++) {
      const p = poses[i], prior = poses[i-1];
      if (p.notes.length !== 2 || p.beat - prior.beat < 0.12 || p.beat - prior.beat > 0.3) continue;
      const held = p.notes.findIndex(n => n.startBeat === prior.beat && n.durationBeats <= 0.33 &&
        n.release - p.beat <= 0.055 && (n.release - p.beat) * 60 <= song.bpm * 0.025);
      if (held < 0 || p.notes[1-held].startBeat !== p.beat || p.notes[1-held].durationBeats > 0.33) continue;
      const contact = prior.notes.find(n => n.id === p.notes[held].id);
      if (contact && !poses[i+1]?.notes.some(n => n.id === contact.id)) {
        contact.release = p.beat;
        p.notes.splice(held, 1);
      }
    }

    // Detect poses participating in short-interval rolled-chord build-ups or held-note bridges
    // so intermediate roll steps never hard-prune the final rolled chord's finger assignment.
    const isRollBuildup = new Uint8Array(poses.length);
    const isRollBridge = new Uint8Array(poses.length);
    for (let i = 0; i < poses.length - 1; i++) {
      const a = poses[i];
      const b = poses[i + 1];
      if (b.beat - a.beat <= ROLL_STEP_MAX) {
        let shared = 0;
        for (const na of a.notes) {
          if (b.notes.some(nb => nb.id === na.id)) shared++;
        }
        if (shared > 0) {
          isRollBridge[i] = 1;
          isRollBridge[i + 1] = 1;
          if (shared === a.notes.length && b.notes.length > a.notes.length) {
            isRollBuildup[i] = 1;
          }
        }
      }
    }

    // Separate simultaneous attacks from legato overlaps with the prior note.
    const attackIndex = poses.map(p => {
      const index = p.notes.findIndex(n => Math.abs(n.startBeat - p.beat) < 1e-6);
      return p.notes.some((n,j) => j !== index && Math.abs(n.startBeat - p.beat) < 1e-6) ? -1 : index;
    });
    const hints = phraseFingers(poses, attackIndex, rig.sign, song.bpm);
    // Reject corrupted auto-generated note.finger digits so deliberate (+10) only
    // trusts locally coherent editorial fingerings.
    const isStoredFingerLocallySane = (pi: number): boolean => {
      const ns = poses[pi].notes;
      for (let k = 0; k < ns.length; k++) {
        const f = ns[k].finger;
        if (!f || f < 1 || f > 5) return false;
      }
      if (ns.length >= 2) {
        for (let k = 1; k < ns.length; k++) {
          if (rig.sign * (ns[k].finger - ns[k - 1].finger) <= 0) return false;
        }
        if (ns.length === 2) {
          const span = ns[1].midi - ns[0].midi;
          const loF = ns[0].finger < ns[1].finger ? ns[0].finger : ns[1].finger;
          const hiF = ns[0].finger > ns[1].finger ? ns[0].finger : ns[1].finger;
          if (span >= 2 && span <= 5 && loF === 1 && hiF === 5) return false;
          if (span >= 3 && span <= 5 && ((loF === 3 && hiF === 4) || (loF === 4 && hiF === 5))) return false;
          if (span >= 5 && loF === 1 && hiF === 2) return false;
        }
        // Check single-note <-> chord transitions for inverted edge fingers (e.g. LH A3f3 -> C4f5+E4f3).
        const edgeIdx = rig.sign === 1 ? ns.length - 1 : 0;
        const innerIdx = rig.sign === 1 ? 0 : ns.length - 1;
        if (pi > 0 && attackIndex[pi - 1] >= 0 && poses[pi].beat - poses[pi - 1].beat <= 0.65) {
          const p = poses[pi - 1].notes[attackIndex[pi - 1]];
          const pF = p.finger;
          const edge = ns[edgeIdx];
          if (pF >= 2 && edge.finger >= 2 && p.midi !== edge.midi) {
            const dm = edge.midi - p.midi;
            const dir = Math.sign(dm) * rig.sign;
            if (Math.abs(dm) <= 4 && Math.sign(edge.finger - pF) === -dir) return false;
          }
          const inner = ns[innerIdx];
          if (pF >= 1 && inner.finger >= 1 && p.midi !== inner.midi) {
            const dm = inner.midi - p.midi;
            const dir = Math.sign(dm) * rig.sign;
            if (pF >= 2 && inner.finger >= 2 && Math.abs(dm) <= 4 && Math.sign(inner.finger - pF) === -dir) return false;
          }
        }
        return true;
      }
      const curIdx = attackIndex[pi];
      if (curIdx < 0) return true;
      const cur = ns[curIdx];
      const fCur = cur.finger;
      const curBlack = getCachedKeySpec(cur.midi).isBlack;
      if (curBlack && fCur === 1) {
        const prevSingle = pi > 0 && attackIndex[pi - 1] >= 0 ? poses[pi - 1].notes[attackIndex[pi - 1]] : undefined;
        const nextSingle = pi + 1 < poses.length && attackIndex[pi + 1] >= 0 ? poses[pi + 1].notes[attackIndex[pi + 1]] : undefined;
        const wideCtx = (prevSingle && Math.abs(cur.midi - prevSingle.midi) >= 7) ||
          (nextSingle && Math.abs(nextSingle.midi - cur.midi) >= 7);
        if (!wideCtx) return false;
      }
      // Also guard single-note -> chord transitions (e.g. LH A3f3 -> C4f5+E4f3).
      if (pi + 1 < poses.length && poses[pi + 1].notes.length >= 2 && poses[pi + 1].beat - poses[pi].beat <= 0.65) {
        const nxt = poses[pi + 1].notes;
        const inner = nxt[rig.sign === 1 ? 0 : nxt.length - 1];
        if (fCur >= 2 && inner.finger >= 2 && inner.midi !== cur.midi) {
          const dm = inner.midi - cur.midi;
          const dir = Math.sign(dm) * rig.sign;
          if (Math.abs(dm) <= 4 && Math.sign(inner.finger - fCur) === -dir) return false;
        }
      }
      const checkPair = (a: Contact, b: Contact, dt: number): boolean => {
        if (dt <= 0.02 || dt > 0.65 || a.midi === b.midi) return true;
        const fA = a.finger;
        const fB = b.finger;
        if (!fA || !fB || fA < 1 || fA > 5 || fB < 1 || fB > 5) return true;
        if (fA === fB) return false;
        const dm = b.midi - a.midi;
        const dir = Math.sign(dm) * rig.sign;
        const reversed = Math.sign(fB - fA) === -dir;
        if (!reversed) return true;
        if (Math.abs(dm) >= 5) return fA === 1 || fB === 1;
        if (fA >= 2 && fB >= 2) {
          const oneBlack = getCachedKeySpec(a.midi).isBlack !== getCachedKeySpec(b.midi).isBlack;
          if (Math.abs(dm) === 1 && oneBlack) return true;
          return false;
        }
        return true;
      };
      if (pi > 0 && attackIndex[pi - 1] >= 0) {
        if (!checkPair(poses[pi - 1].notes[attackIndex[pi - 1]], cur, poses[pi].beat - poses[pi - 1].beat)) return false;
      }
      if (pi + 1 < poses.length && attackIndex[pi + 1] >= 0) {
        const nxt = poses[pi + 1].notes[attackIndex[pi + 1]];
        const dtN = poses[pi + 1].beat - poses[pi].beat;
        if (dtN > 0.02 && dtN <= 0.65 && cur.midi !== nxt.midi && cur.finger && nxt.finger) {
          if (cur.finger === nxt.finger) return false;
          const dmN = nxt.midi - cur.midi;
          if (Math.abs(dmN) >= 5 && Math.sign(nxt.finger - cur.finger) === -Math.sign(dmN) * rig.sign &&
              cur.finger !== 1 && nxt.finger !== 1) return false;
        }
      }
      return true;
    };
    // A thumb passage is useful between positions, but costly inside
    // a broken octave. Score every link, even across overlapping groups.
    const octaveLink = new Uint8Array(poses.length);
    for (let i = 0; i < poses.length; i++) {
      if (attackIndex[i] < 0) continue;
      let span = 0;
      for (let k = i+1; k < poses.length && k <= i+3; k++) {
        if (attackIndex[k] < 0 || poses[k].beat - poses[k-1].beat > 0.3) break;
        const gap = poses[k].notes[attackIndex[k]].midi - poses[k-1].notes[attackIndex[k-1]].midi;
        if (gap * span < 0 || Math.abs(gap) < 3 || Math.abs(gap) > 9) break;
        span += gap;
        if (Math.abs(span) === 12) octaveLink.fill(1, i+1, k+1);
      }
    }
    let otherCursor = 0;
    for (let pi = 0; pi < poses.length; pi++) {
      const pose = poses[pi];
      const notes = pose.notes;
      const hint = notes.map(n => Math.abs(n.startBeat - pose.beat) < 1e-6 ? hints.get(n.id) : undefined);
      const phrase = hint.some(Boolean);
      const maxRelease = Math.max(...notes.map(n => n.release));
      let otherHandMaxMidi = -Infinity;
      let otherHandMinMidi = Infinity;
      let hasOtherHandNear = false;
      let crossedHold = false;
      let across = false;
      let insideFinger = 0;
      let adjacentToCrossing = false;
      if (otherPoses && otherPoses.length > 0) {
        while (otherCursor < otherPoses.length && otherPoses[otherCursor].beat + 4 < pose.beat &&
            otherPoses[otherCursor].notes.every(n => n.release < pose.beat)) {
          otherCursor++;
        }
        for (let oi = otherCursor; oi < otherPoses.length; oi++) {
          const op = otherPoses[oi];
          if (op.beat >= maxRelease - 1e-6 && op.beat > pose.beat + 1e-6) break;
          if (op.beat > pose.beat + 1e-6) {
            for (const on of op.notes) {
              otherHandMaxMidi = Math.max(otherHandMaxMidi, on.midi);
              otherHandMinMidi = Math.min(otherHandMinMidi, on.midi);
              hasOtherHandNear = true;
              if (notes.length === 1 && notes[0].durationBeats >= 1 && (on.midi - notes[0].midi) * rig.sign > 0)
                crossedHold = true;
            }
            continue;
          }
          // Both chord edges must still be sounding to constrain the
          // passing finger. Allow the neighbouring positions to open too.
          const low = op.notes[0], high = op.notes[op.notes.length-1];
          if (notes.length === 1 && low !== high && low.release > pose.beat && high.release > pose.beat) {
            const inside = (p?: HandPose) => p?.notes.length === 1 &&
              low.midi < p.notes[0].midi && p.notes[0].midi < high.midi;
            if (inside(poses[pi-1]) || inside(poses[pi+1])) adjacentToCrossing = true;
            if (inside(pose)) {
              const edgeGap = Math.min(notes[0].midi - low.midi, high.midi - notes[0].midi);
              insideFinger = op.notes.length < 4 && edgeGap < 5 ? 4 : 3;
            }
          }
          for (const on of op.notes) {
            if (on.release > pose.beat && notes.length === 1 && (on.midi - notes[0].midi) * rig.sign >= 2)
              across = true;
            if (phrase ? on.release > pose.beat : on.release >= pose.beat - 0.15) {
              if (on.midi > otherHandMaxMidi) otherHandMaxMidi = on.midi;
              if (on.midi < otherHandMinMidi) otherHandMinMidi = on.midi;
              hasOtherHandNear = true;
            }
          }
        }
      }
      const xs = notes.map(n => getCachedKeySpec(n.midi).x);
      const activeSpanX = xs[xs.length - 1] - xs[0];
      const activeSpanKeys = activeSpanX / WHITE_KEY_PITCH;
      const spanSemitones = notes.length > 1 ? notes[notes.length - 1].midi - notes[0].midi : 0;
      const wideT = Math.max(0, Math.min(1, (activeSpanKeys - 4.0) / 3.5));
      const targetPalmSpreadX = 1.0 + wideT * 0.22;
      pose.spread = insideFinger ? (getCachedKeySpec(notes[0].midi).isBlack ? 1.08 : 1.12) : targetPalmSpreadX;
      const next: Choice[] = [];
      const rest = prev ? pose.beat - Math.max(...prev.notes.map(n => n.release)) : Infinity;
      const connected = 1 - THREE.MathUtils.smoothstep(rest, 0.5, 1.5);
      const isTightRollStep = !!prev && pose.beat - prev.beat <= ROLL_STEP_MAX;
      const isBuildupTransition =
        isTightRollStep &&
        !!prev &&
        prev.notes.every(pn => notes.some(cn => cn.id === pn.id)) &&
        notes.length > prev.notes.length;
      const allowFlexibleBridge = isRollBridge[pi] === 1;
      // Score the completed hand shape once. Backtracking reserves the outer
      // fingers from the first attack without moving notes or changing holds.
      const rolledTriad = isBuildupTransition && !isRollBuildup[pi] && notes.length === 3 &&
        notes.every((n, k) =>
          pose.beat - n.startBeat <= ROLLED_CHORD_MAX_SPREAD_BEATS + 1e-6 &&
          n.release - pose.beat >= ROLLED_CHORD_MIN_OVERLAP_BEATS &&
          (!k || (n.midi - notes[k - 1].midi >= 3 && n.midi - notes[k - 1].midi <= 4)));
      const single = notes.length === 1 && prev?.notes.length === 1;
      const from = prev ? attackIndex[pi-1] : -1;
      const to = attackIndex[pi];
      const jump = from >= 0 && to >= 0 ? (notes[to].midi - prev!.notes[from].midi) * rig.sign : 0;
      const leap = (single && Math.abs(jump) >= 7) || (notes.length === 1 && poses[pi+1]?.notes.length === 1 &&
        Math.abs(poses[pi+1].notes[0].midi - notes[0].midi) >= 7);
      for (const fingers of FINGERINGS[rig.hand][notes.length]) {
        let spanSoftPenalty = crossedHold && fingers[0] === 1 ? 38 : 0;
        // In a compact black-key cluster, keep the thumb clear of
        // the index knuckle when three longer fingers will fit.
        if (notes.length >= 3 && spanSemitones <= 4 && notes.some((n,k) =>
            fingers[k] === 1 && getCachedKeySpec(n.midi).isBlack)) spanSoftPenalty += 550;
        // Crossing over a held chord needs a long finger to reach
        // past its edge, with extra clearance for black-key attacks.
        if ((across || insideFinger) && notes[0].startBeat === pose.beat && !concertFingering) {
          const finger = fingers[0];
          if (getCachedKeySpec(notes[0].midi).isBlack) {
            if (across && finger === 1 && jump !== 0) spanSoftPenalty += 470;
            if (insideFinger && jump === 0 && finger === 2) spanSoftPenalty += 70;
          } else if (insideFinger) {
            if (finger !== insideFinger) spanSoftPenalty += 265;
          } else if (finger < (notes[0].durationBeats <= 0.15 ? 4 : 3)) spanSoftPenalty += 65;
        }
        if (notes.length === 3 && spanSemitones >= 7 && spanSemitones <= 9 &&
            notes.every(n => n.durationBeats >= 1 && n.startBeat === pose.beat) && fingers[1] !== 3)
          spanSoftPenalty += 35;
        if (rolledTriad) {
          // A complete fifth outweighs the cost of repositioning from the previous phrase.
          spanSoftPenalty += 20 * (4 - Math.abs(fingers[2] - fingers[0]));
          if (fingers[1] !== 3) spanSoftPenalty += 6;
        }
        const missingThumbWide = notes.length >= 2 && activeSpanKeys >= 5.0 && !fingers.includes(1);
        const missingOctaveAnchors = notes.length >= 2 && spanSemitones >= 10 && (!fingers.includes(1) || !fingers.includes(5));
        const missingPinkyWide3 = notes.length >= 3 && (spanSemitones >= 8 || activeSpanKeys >= 4.5) && !fingers.includes(5);
        const missingWideAnchors = notes.length >= 2 && spanSemitones >= 8 && (!fingers.includes(1) || (!fingers.includes(4) && !fingers.includes(5)));
        let impossibleAdjacent = false;
        let crowdedSkipPenalty = 0;
        for (let k = 1; k < notes.length; k++) {
          const fA = fingers[k - 1];
          const fB = fingers[k];
          const loF = fA < fB ? fA : fB;
          const hiF = fA > fB ? fA : fB;
          const slots = hiF - loF;
          const gapKeys = (xs[k] - xs[k - 1]) / WHITE_KEY_PITCH;
          if (slots === 2 && notes.length === 3 && spanSemitones <= 3 && hiF === 5)
            crowdedSkipPenalty += 180;
          if (slots === 1) {
            if (
              (loF === 4 && gapKeys > 2.55) ||
              (loF === 3 && gapKeys > 3.15) ||
              (loF === 2 && gapKeys > 3.55) ||
              (loF === 1 && notes.length <= 3 && gapKeys > 3.65)
            ) {
              impossibleAdjacent = true;
            }
          } else if (slots >= 3) {
            // Avoid squeezing 2 or 3 idle fingers into a tight gap (e.g. f1+f4 / f2+f5 on <= 2.5 white keys)
            const minNeed = slots >= 4 ? 3.2 : 2.65;
            if (gapKeys < minNeed) {
              const short = minNeed - gapKeys;
              const extreme = gapKeys <= 2.52;
              crowdedSkipPenalty +=
                (extreme ? 2800 : allowFlexibleBridge ? 90 : 320) * short * short +
                (extreme ? 1200 : 0);
            }
          } else if (slots === 2 && gapKeys < 1.22) {
            // Avoid stuffing an idle finger into a semitone or single-key gap (e.g. f2+f4 on 1.0 key)
            if (isTightRollStep && loF === 1 && notes[k].midi - notes[k-1].midi === 1 &&
                notes.some(n => n.startBeat < pose.beat)) crowdedSkipPenalty += 120;
            const short = 1.22 - gapKeys;
            crowdedSkipPenalty += (allowFlexibleBridge ? 140 : 260) * short * short;
          }
        }
        // Guard against a transient inner note releasing to leave outer fingers squeezing idle fingers inside < 2.65 keys.
        if (
          notes.length === 3 &&
          notes[1].startBeat < pose.beat - 1e-6 &&
          notes[1].release < Math.min(notes[0].release, notes[2].release) - 1e-6
        ) {
          const outerSlots = Math.abs(fingers[2] - fingers[0]);
          if (outerSlots >= 3 && activeSpanKeys < 2.65) {
            const short = 2.65 - activeSpanKeys;
            const extreme = activeSpanKeys <= 2.52;
            crowdedSkipPenalty +=
              (extreme ? 2800 : allowFlexibleBridge ? 90 : 320) * short * short +
              (extreme ? 1200 : 0);
          }
        }
        // Standard piano fingering hygiene for 1-note and narrow 2-note intervals
        if (notes.length === 2) {
          const loF = fingers[0] < fingers[1] ? fingers[0] : fingers[1];
          const hiF = fingers[0] > fingers[1] ? fingers[0] : fingers[1];
          // Avoid converging middle joints at the black-key wall. Prefer
          // the short thumb or little finger for the staggered semitone.
          const whiteInside = !getCachedKeySpec(notes[rig.sign === 1 ? 0 : 1].midi).isBlack;
          if (spanSemitones === 1 && whiteInside && getCachedKeySpec(notes[rig.sign === 1 ? 1 : 0].midi).isBlack &&
              (loF === 2 || loF === 3)) spanSoftPenalty += 260;
          if (spanSemitones === 2 && whiteInside && isTightRollStep &&
              notes.every(n => n.durationBeats <= 0.08) && hiF === 3) spanSoftPenalty += 55;
          if (spanSemitones >= 2 && spanSemitones <= 5 && loF === 1 && hiF === 5) {
            // Small interval (2-5 semitones) should not use outer 1-5 when 1-3 / 1-4 / 2-5 fits naturally
            spanSoftPenalty += allowFlexibleBridge ? 60 : 180;
          }
          if (spanSemitones >= 3 && spanSemitones <= 5 && ((loF === 3 && hiF === 4) || (loF === 4 && hiF === 5))) {
            // Thirds/fourths prefer strong pairs (1-3, 2-4, 2-3) over cramped weak 3-4 or 4-5
            spanSoftPenalty += allowFlexibleBridge ? 36 : 115;
          }
          if (
            !concertFingering &&
            spanSemitones === 4 &&
            loF === 1 &&
            hiF === 2 &&
            Math.abs(notes[0].startBeat - notes[1].startBeat) <= 0.05 &&
            !getCachedKeySpec(notes[0].midi).isBlack &&
            !getCachedKeySpec(notes[1].midi).isBlack
          ) {
            // Simultaneous white-key major thirds (e.g. C-E, F-A, G-B) span 2 white keys; prefer natural 1-3 / 2-4 over stretched 1-2
            spanSoftPenalty += allowFlexibleBridge ? 8 : 22;
          }
          if (
            !concertFingering &&
            !phrase &&
            spanSemitones >= 5 &&
            loF === 1 &&
            hiF === 2 &&
            activeSpanKeys >= 2.35
          ) {
            // Fourths/tritones/fifths (>= 5 semitones, >= 2.35 white keys) as a 2-note dyad
            // should prefer natural 1-3 / 1-4 / 1-5 over stretched thumb-index 1-2.
            spanSoftPenalty += allowFlexibleBridge ? 14 : 34;
          }
        }
        if (notes.length === 1 || (notes.length === 2 && spanSemitones <= 5)) {
          for (let j = 0; j < notes.length; j++) {
            if (!getCachedKeySpec(notes[j].midi).isBlack) continue;
            if (fingers[j] === 1) {
              // Avoid thumb on black keys in single-note or narrow 2-note phrases (e.g. C#4+E4 -> 2-4)
              spanSoftPenalty += leap || hint[j] === 1 ? 2 : notes.length === 1 ? 14.5 : 26;
            } else if (fingers[j] === 5) {
              // Prefer 2/3/4 over pinky on black keys in narrow phrases unless justified by a wide leap
              spanSoftPenalty += leap || hint[j] === 5 ? 2 : notes.length === 1 ? 4 : 6;
            }
          }
        }
        // Cross-hand proximity penalty: avoid outer fingers on the inner side when the other hand
        // sits closely adjacent, so idle fingers and palm do not drive into the opposite hand.
        if (hasOtherHandNear) {
          const isRight = rig.hand === 'right';
          const innerNote = isRight ? notes[0] : notes[notes.length - 1];
          const innerFinger = isRight ? fingers[0] : fingers[notes.length - 1];
          const gapSemi = isRight
            ? innerNote.midi - otherHandMaxMidi
            : otherHandMinMidi - innerNote.midi;
          if (gapSemi < -1 && notes.length === 1 && innerFinger === 1 && getCachedKeySpec(innerNote.midi).isBlack)
            spanSoftPenalty += 18;
          if (gapSemi >= -1 && gapSemi <= 6) {
            if (gapSemi <= 2 && notes.length === 2 && spanSemitones <= 2 &&
                Math.abs(fingers[1] - fingers[0]) === 2 &&
                notes.every(n => n.startBeat === pose.beat && !getCachedKeySpec(n.midi).isBlack))
              spanSoftPenalty += 160;
            const heavyInnerLimit = innerFinger === 5 ? 6 : innerFinger === 4 ? 5 : innerFinger === 3 ? 3 : -99;
            if (!concertFingering && notes.length === 1 && gapSemi <= heavyInnerLimit &&
                (!leap || innerNote.durationBeats >= 1 || (gapSemi >= 5 && innerFinger === 5)))
              spanSoftPenalty += 420;
            const prox = Math.max(0, (10 - gapSemi) / 10);
            const innerIdle = innerFinger - 1;
            const isSingle = notes.length === 1;
            if (innerIdle >= 2 && gapSemi <= (innerIdle >= 3 ? 6 : isSingle ? 4 : 5)) {
              spanSoftPenalty += prox * prox * (innerIdle - 0.5) * (adjacentToCrossing ? 4 : 240);
            } else if (innerIdle === 1 && gapSemi <= (isSingle ? 3 : 5) && !getCachedKeySpec(innerNote.midi).isBlack) {
              spanSoftPenalty += prox * 26;
            }
          }
        }
        spanSoftPenalty += crowdedSkipPenalty;
        // A trill under a sustained fifth finger can alternate 1 and 2.
        // Retain the actual reach test below in place of the octave heuristic.
        const trill = concertFingering && rig.hand === 'right' && notes.length === 2 &&
          notes[0].durationBeats <= 0.125 && notes[1].startBeat < pose.beat &&
          fingers[0] === 2 && fingers[1] === 5 && spanSemitones < 10;
        // Avoid stretching the middle fingers over an octave during a
        // rolling hand-off. Allow the thumb and fifth finger to take over.
        if (isTightRollStep && missingOctaveAnchors &&
            ((notes.length === 2 && spanSemitones === 11) ||
             (spanSemitones >= 12 && Math.abs(fingers[0] - fingers[notes.length - 1]) <= 2)))
          spanSoftPenalty += 4200;
        if (notes.length < 5 && !trill) {
          if (!allowFlexibleBridge) {
            if (missingThumbWide || missingOctaveAnchors || missingPinkyWide3 || missingWideAnchors) {
              spanSoftPenalty += 1200;
            }
            if (impossibleAdjacent) spanSoftPenalty += 900;
          } else if (isRollBuildup[pi] === 0) {
            if (missingOctaveAnchors) spanSoftPenalty += 1200;
            else if (missingPinkyWide3) spanSoftPenalty += 950;
            else if (missingWideAnchors) spanSoftPenalty += 950;
            if (missingThumbWide) spanSoftPenalty += 950;
            if (impossibleAdjacent) spanSoftPenalty += 950;
          } else {
            if (missingThumbWide || missingWideAnchors || missingOctaveAnchors) spanSoftPenalty += 650;
            if (impossibleAdjacent) spanSoftPenalty += 750;
          }
        }
        let weightedPalmX = 0;
        for (let j = 0; j < notes.length; j++) {
          const offsetX = FINGER_SPREAD_X[fingers[j]] * rig.sign;
          weightedPalmX += xs[j] - offsetX * 0.9;
        }
        const weightSum = notes.length;
        if (activeSpanX > WHITE_KEY_PITCH * 4.0 && weightSum > 1) {
          const midpointX = (xs[0] + xs[xs.length - 1]) / 2 + 0.42 * WHITE_KEY_PITCH * rig.sign;
          weightedPalmX = weightedPalmX * 0.35 + midpointX * weightSum * 0.65;
        }
        let x = weightedPalmX / weightSum;
        // Clamp pose.x inside the feasible anatomical reach interval for all active notes in this chord
        const unit = pose.spread * WHITE_KEY_PITCH;
        let loSigned = -Infinity;
        let hiSigned = Infinity;
        for (let j = 0; j < notes.length; j++) {
          const f = fingers[j];
          const kx = rig.sign * xs[j];
          const loJ = kx - REACH_MAX[f] * unit;
          const hiJ = kx - REACH_MIN[f] * unit;
          if (loJ > loSigned) loSigned = loJ;
          if (hiJ < hiSigned) hiSigned = hiJ;
        }
        if (loSigned <= hiSigned) {
          x = rig.sign * THREE.MathUtils.clamp(rig.sign * x, loSigned, hiSigned);
        } else {
          x = rig.sign * 0.5 * (loSigned + hiSigned);
          const excessKeys = (loSigned - hiSigned) / WHITE_KEY_PITCH;
          spanSoftPenalty += excessKeys * excessKeys * 2400;
        }
        const storedSane = isStoredFingerLocallySane(pi);
        let shape = spanSoftPenalty;
        for (let j = 0; j < notes.length; j++) {
          const reach = (xs[j] - x - FINGER_SPREAD_X[fingers[j]] * rig.sign * pose.spread) / WHITE_KEY_PITCH;
          const marked = notes[j].finger;
          shape += reach * reach;
          if (hint[j] && fingers[j] !== hint[j]) shape += 64;
          if (marked && fingers[j] !== marked) {
            const supported = hint[j] === marked || (!phrase && leap && (marked === 1 || marked === 5));
            // Edited phrases outrank travel, below reach and octave constraints.
            const saneEditorial = storedSane && !phrase && !leap && !across && (to < 0 || jump !== 0) &&
              notes.length <= 3 && (notes.length === 1 || notes[j].durationBeats > 0.15 || spanSemitones >= 7);
            const deliberate = saneEditorial && song.bpm <= 120;
            shape += concertFingering ? 480 : supported ? 16 : deliberate ? 10 : saneEditorial ? 4.5 : 0.65;
          }
        }
        const option: Choice = { fingers, x, cost: prev ? Infinity : shape };
        if (prev) {
          for (const old of choices) {
            const dx = (x - old.x) / WHITE_KEY_PITCH;
            let penalty = dx * dx * 0.36;
            let legato = false;
            for (let k = 0; k < prev.notes.length; k++) {
              const n = prev.notes[k];
              if (n.release < pose.beat - Math.max(0, rest) - 1e-6) continue;
              const keyX = getCachedKeySpec(n.midi).x;
              const f = old.fingers[k];
              if (notes.every((m, j) => {
                const gap = (xs[j] - keyX) * rig.sign / WHITE_KEY_PITCH;
                // Passing the thumb under (or a long finger over) repositions
                // the hand between attacks. Never cross through a held key.
                if (single && n.release <= pose.beat + 1e-6 && Math.abs(jump) <= 5 &&
                    ((jump > 0 && fingers[j] === 1 && (f === 3 || f === 4)) ||
                     (jump < 0 && f === 1 && (fingers[j] === 3 || fingers[j] === 4)) ||
                     (jump < 0 && Math.abs(jump) <= 4 && f === 1 && fingers[j] === 2))) return true;
                return Math.sign(m.midi - n.midi) === Math.sign(fingers[j] - f) * rig.sign &&
                  gap <= (REACH_MAX[fingers[j]] - REACH_MIN[f]) * MAX_PALM_SPREAD_X &&
                  gap >= (REACH_MIN[fingers[j]] - REACH_MAX[f]) * MAX_PALM_SPREAD_X;
              })) {
                legato = true;
                break;
              }
            }
            if (!legato) penalty += 8;
            const dtPose = pose.beat - prev.beat;
            const isConnectedStep = dtPose <= 0.65 || (dtPose <= 1.05 && rest <= 0.15 && prev.notes.length === 1);
            if (octaveLink[pi] || (Math.abs(jump) >= 5 && dtPose <= 0.600001)) {
              const inner = jump > 0 ? old.fingers[from] : fingers[to];
              const outer = jump > 0 ? fingers[to] : old.fingers[from];
              if (inner > outer) {
                penalty += Math.abs(jump) >= 12 && outer >= 2 ? 460 : Math.abs(jump) >= 5 ? 380 : 85;
              } else if (inner === outer) {
                penalty += Math.abs(jump) >= 5 ? 380 : 85;
              }
              if (Math.abs(jump) >= 7) {
                penalty += 4 * (Math.max(0, inner - 2) + Math.max(0, 4 - outer));
                if (Math.abs(jump) >= 12) penalty += (inner - 1 + 5 - outer) * 6;
              }
            } else if (!concertFingering && from >= 0 && to >= 0 && isConnectedStep && Math.abs(jump) >= 1 && Math.abs(jump) <= 4) {
              // Penalize non-thumb crossing over non-thumb on connected steps (e.g. 5->4 going up).
              const fPrev = old.fingers[from];
              const fCur = fingers[to];
              const reversed = jump > 0 ? fCur < fPrev : fCur > fPrev;
              if (reversed && fPrev >= 2 && fCur >= 2 && hint[to] !== fCur) {
                const prevSpec = getCachedKeySpec(prev.notes[from].midi);
                const curSpec = getCachedKeySpec(notes[to].midi);
                const oneBlack = prevSpec.isBlack !== curSpec.isBlack;
                const classicChromaticCross = Math.abs(jump) === 1 && oneBlack &&
                  ((jump > 0 && !prevSpec.isBlack && curSpec.isBlack && fPrev >= 4 && fCur <= 4) ||
                   (jump < 0 && prevSpec.isBlack && !curSpec.isBlack && fPrev <= 4 && fCur >= 4));
                if (!classicChromaticCross) {
                  penalty += Math.abs(jump) >= 2 ? 115 : 85;
                }
              }
            }
            for (let j = 0; j < notes.length; j++) {
              for (let k = 0; k < prev.notes.length; k++) {
                const sameKey = notes[j].midi === prev.notes[k].midi;
                const sameFinger = fingers[j] === old.fingers[k];
                if (sameKey && !sameFinger) {
                  if (notes[j].id === prev.notes[k].id) {
                    // Keep the same finger through fast overlaps unless
                    // the next wide interval requires an immediate leap.
                    const tightWeight = isBuildupTransition
                      ? 50000
                      : isTightRollStep
                        ? (notes.length === 2 && spanSemitones >= 8 && pose.beat - prev.beat < 0.06 ? 4000 : 8000)
                        : 240;
                    penalty += tightWeight;
                  } else {
                    penalty += hint[j] ? 0 : 6;
                  }
                }
                if (!sameKey && sameFinger) {
                  const isEdgeFollow =
                    !concertFingering &&
                    notes.length === 1 &&
                    prev.notes.length >= 2 &&
                    to >= 0 &&
                    ((rig.sign === 1 && k === prev.notes.length - 1 && notes[j].midi < prev.notes[k].midi) ||
                      (rig.sign === -1 && k === 0 && notes[j].midi > prev.notes[k].midi)) &&
                    Math.abs(notes[j].midi - prev.notes[k].midi) <= 4;
                  if (!concertFingering && ((j === to && k === from) || isEdgeFollow) && !hint[j] && isConnectedStep) {
                    const dm = notes[j].midi - prev.notes[k].midi;
                    const blackSlide = Math.abs(dm) === 1 &&
                      getCachedKeySpec(prev.notes[k].midi).isBlack &&
                      !getCachedKeySpec(notes[j].midi).isBlack;
                    penalty += blackSlide ? 5 : Math.abs(dm) <= 4 ? 38 : 28;
                  } else {
                    penalty += 5;
                  }
                }
              }
            }
            const cost = old.cost + shape + penalty * connected;
            if (cost < option.cost) {
              option.cost = cost;
              option.parent = old;
            }
          }
        }
        next.push(option);
      }
      choices = next;
      prev = pose;
    }
    if (!choices.length) return;
    let best = choices.reduce((a, b) => a.cost <= b.cost ? a : b);
    for (let i = poses.length - 1; i >= 0; i--) {
      const pose = poses[i];
      pose.x = best.x;
      pose.notes.forEach((n, j) => { n.finger = best.fingers[j]; });
      const needsBlackReach = pose.notes.some(n => getCachedKeySpec(n.midi).isBlack);
      const thumbNeedsBlack = pose.notes.some(n => n.finger === 1 && getCachedKeySpec(n.midi).isBlack);
      const pinkyNeedsBlack = pose.notes.some(n => n.finger === 5 && getCachedKeySpec(n.midi).isBlack);
      const thumbActive = pose.notes.some(n => n.finger === 1);
      let hasInnerSemitonePair = false;
      if (needsBlackReach && !thumbNeedsBlack && !pinkyNeedsBlack && pose.notes.length >= 2) {
        for (let k = 1; k < pose.notes.length; k++) {
          const sA = getCachedKeySpec(pose.notes[k - 1].midi);
          const sB = getCachedKeySpec(pose.notes[k].midi);
          if (Math.abs(sB.x - sA.x) < 0.17 && sA.isBlack !== sB.isBlack && Math.abs(pose.notes[k].finger - pose.notes[k - 1].finger) === 1) {
            hasInnerSemitonePair = true;
            break;
          }
        }
      }
      const activeSpanX = getCachedKeySpec(pose.notes[pose.notes.length - 1].midi).x -
        getCachedKeySpec(pose.notes[0].midi).x;
      const isWideBlackChord = needsBlackReach && activeSpanX >= WHITE_KEY_PITCH * 4.2;
      const blackShiftZ = thumbNeedsBlack
        ? -0.50
        : isWideBlackChord
          ? -0.24
          : hasInnerSemitonePair
            ? -0.04
            : needsBlackReach
              ? -0.18
              : thumbActive
                ? 0
                : 0;
      pose.blackShift = blackShiftZ;
      if (best.parent) best = best.parent;
    }

    TranslucentHands3D.planTransfers(poses, rig.sign, song);
    if (otherPoses && !concertFingering) {
      TranslucentHands3D.clearInterleavedChords(poses, otherPoses, rig.sign);
      TranslucentHands3D.repositionHolds(poses, otherPoses, rig.sign, song.bpm);
    }
  }

  // A fifth finger locked to the last key of an octave leaves the entire
  // palm on the incoming hand's side. Substitute only after its neighbours
  // have released. This pose has no attack and keeps the original note-off.
  private static repositionHolds(poses: HandPose[], other: HandPose[], sign: number, bpm: number) {
    let cursor = 0;
    for (let i = 0; i < poses.length; i++) {
      const p = poses[i];
      if (p.notes.length < 2) continue;
      const held = p.notes.reduce((a, b) => a.release > b.release ? a : b);
      if (held.finger < 3 || held.isCrossover) continue;
      const free = Math.max(...p.notes.filter(n => n !== held).map(n => n.release));
      const next = poses[i+1];
      const end = Math.min(held.release, next?.beat ?? Infinity);
      if (end - free < bpm * 0.035 / 60 || free <= p.beat + 1e-6 ||
          next?.notes.some(n => n.id === held.id && next.beat < free + 0.15)) continue;
      while (cursor < other.length && other[cursor].beat < free) cursor++;
      let gap = Infinity;
      for (let j = Math.max(0, cursor-1); j < other.length && other[j].beat < end; j++) {
        for (const n of other[j].notes) {
          if (n.release > free && (held.midi - n.midi) * sign >= 0) gap = Math.min(gap, (held.midi - n.midi) * sign);
        }
      }
      if (gap > 6) continue;
      const spec = getCachedKeySpec(held.midi);
      const finger = spec.isBlack ? 2 : 1;
      const x = spec.x - sign * FINGER_SPREAD_X[finger];
      if (free - p.beat <= ROLLED_CHORD_MAX_STEP_BEATS && end - free < 0.5) continue;
      const travel = Math.min(p.travel, (end - free) * 0.5);
      // Keep the departing fingers on their keys as the wrist starts
      // moving. A short overlap leaves no time to lead with the wrist.
      p.travel = end - free >= 0.25 ? Math.min((free - p.beat) * 0.35, bpm * 0.07 / 60) : 0;
      poses.splice(++i, 0, { beat: free, notes: [{ ...held, finger }], x,
        spread: 1, blackShift: spec.isBlack ? -0.18 : 0, travel });
    }
  }

  private static clearInterleavedChords(poses: HandPose[], other: HandPose[], sign: number): void {
    let cursor = 0;
    for (const [i, p] of poses.entries()) {
      while (cursor < other.length && other[cursor].beat < p.beat) cursor++;
      if (p.notes.length === 1) {
        const n = p.notes[0], spec = getCachedKeySpec(n.midi);
        // Reach over the nearer knuckle when the little finger plays
        // a raised key inside the other hand's sustained chord.
        if (spec.isBlack && n.finger === 5) {
          for (let j = Math.max(0, cursor-1); j <= cursor && j < other.length; j++) {
            const q = other[j];
            const low = q.notes[0], high = q.notes[q.notes.length - 1];
            if (q.beat <= p.beat && low.release > p.beat && high.release > p.beat &&
                low.midi < n.midi && high.midi > n.midi) {
              p.x += sign * WHITE_KEY_PITCH * 0.36;
              p.blackShift = -0.3;
              break;
            }
          }
        }
        // Align the index knuckle over the white key to avoid grazing
        // a black key when the other hand forces a deeper contact.
        if (n.finger !== 2 || spec.isBlack) continue;
        for (let j = Math.max(0, cursor-1); j <= cursor && j < other.length; j++) {
          if (other[j].beat <= p.beat && other[j].notes.some(m => m.release > p.beat && Math.abs(m.midi - n.midi) <= 2))
            p.x = spec.x + sign * WHITE_KEY_PITCH * 0.28;
        }
        continue;
      }
      // A contact carried into another pose must not be lifted and
      // struck again without a new attack.
      if (poses[i+1]?.notes.some(m => p.notes.some(n => n.id === m.id))) continue;
      // Articulate short interlocking chords and give a moving octave
      // room to pass before the next attack. Audio note-offs are unchanged.
      const end = Math.max(...p.notes.map(n => n.release));
      for (let j = cursor; j < other.length && other[j].beat < end; j++) {
        const q = other[j];
        const low = q.notes[0].midi, high = q.notes[q.notes.length-1].midi;
        if (!p.notes.some(n => n.midi > low && n.midi < high)) continue;
        if (q.beat === p.beat && p.notes.every(n => n.durationBeats <= 0.15)) {
          for (const n of p.notes) n.release = Math.min(n.release, p.beat + n.durationBeats * 0.70);
        } else if (q.beat >= p.beat + 0.12 && end <= q.beat + 0.25 && high - low >= 10) {
          for (const n of p.notes) n.release = Math.min(n.release, q.beat - 0.02);
          break;
        }
      }
    }
  }

  // When one hand takes over the other's register, waiting for the written
  // release can block the incoming wrist until the very frame of its attack.
  // Give both wrists a shared travel window without changing the audio.
  private static planHandOffs(poses: HandPose[], other: HandPose[], sign: number): void {
    let cursor = 0;
    for (let i = 0; i + 1 < poses.length; i++) {
      const pose = poses[i];
      const next = poses[i + 1];
      if ((next.x - pose.x) * sign < 3 * WHITE_KEY_PITCH) continue;
      while (cursor < other.length && other[cursor].beat <= pose.beat) cursor++;
      for (let j = cursor; j < other.length && other[j].beat < next.beat; j++) {
        const arrival = other[j];
        const step = arrival.beat - pose.beat;
        if (step < 0.1 || (pose.x - arrival.x) * sign > 4 * WHITE_KEY_PITCH) continue;
        const end = Math.max(...pose.notes.map(n => n.release));
        if (Math.abs(end - arrival.beat) > 0.061) continue;
        pose.clearBy = arrival.beat;
        pose.travel = Math.min(step * 0.76, pose.travel);
        for (const n of pose.notes) {
          n.release = Math.min(n.release, arrival.beat - pose.travel);
        }
        break;
      }
    }
  }

  private static planTransfers(poses: HandPose[], sign: number, song: SongDefinition): void {
    const key = (n: NoteEvent) => getCachedKeySpec(n.midi).x * sign / WHITE_KEY_PITCH;
    const concertFingering = hasConcertFingering(song);
    if (concertFingering) {
      // Bias isolated leaps toward the next key within the current finger's
      // reach. Short grace attacks leave particularly little time for travel.
      for (let i = 0; i + 1 < poses.length; i++) {
        const pose = poses[i], next = poses[i + 1];
        if (pose.notes.length !== 1 || next.beat - pose.beat > 0.26) continue;
        const n = pose.notes[0], f = n.finger;
        if (Math.abs(n.midi - next.notes[0].midi) < 7) continue;
        const x = sign * pose.x / WHITE_KEY_PITCH;
        const dx = sign * next.x / WHITE_KEY_PITCH - x;
        const bias = THREE.MathUtils.clamp(dx * 0.32, -0.75, 0.75);
        const min = f === 1 && getCachedKeySpec(n.midi).isBlack ? -3 : REACH_MIN[f];
        pose.x = sign * WHITE_KEY_PITCH * THREE.MathUtils.clamp(x + bias, key(n) - REACH_MAX[f], key(n) - min);
      }
    }
    let pedal = 0;
    for (let i = 0; i < poses.length - 1; i++) {
      const pose = poses[i];
      const next = poses[i + 1];
      // Same-key reattack lift: release ~55 ms (capped at 35% of the note's step) before the
      // repeated attack so both the key rebounds and the finger visibly lifts and re-strikes.
      // Look ahead across poses (not only poses[i + 1]) so an intermediate note-off or rest
      // pose between the two attacks never hides the repeated strike.
      const reattackLiftById = new Set<string>();
      for (const n of pose.notes) {
        let nextSameBeat = Infinity;
        for (let k = i + 1; k < poses.length; k++) {
          const pk = poses[k];
          if (pk.beat > n.startBeat + n.durationBeats + 0.5) break;
          if (pk.beat <= n.startBeat + 1e-6) continue;
          if (pk.notes.some(m => m.midi === n.midi && m.id !== n.id && Math.abs(m.startBeat - pk.beat) < 1e-4)) {
            nextSameBeat = pk.beat;
            break;
          }
        }
        if (Number.isFinite(nextSameBeat)) {
          reattackLiftById.add(n.id);
          const stepBeats = Math.max(0.05, nextSameBeat - n.startBeat);
          const liftBeats = Math.min((0.075 * song.bpm) / 60, stepBeats * 0.38);
          n.release = Math.min(n.release, nextSameBeat - liftBeats);
        }
      }
      // Bridge only tiny non-repeated articulation gaps under sustain pedal.
      // Preserve the original audio note-offs.
      const end = Math.max(...pose.notes.map(n => n.release));
      const gap = next.beat - end;
      while (pedal < song.pedalEvents.length && song.pedalEvents[pedal].endBeat < next.beat) pedal++;
      if (gap > 1e-6 && gap <= 0.5 && song.pedalEvents[pedal]?.startBeat <= end) {
        for (const n of pose.notes) {
          if (reattackLiftById.has(n.id)) continue;
          if (n.release < end - 1e-6) continue;
          if (gap <= 0.055) {
            n.release = next.beat;
          }
        }
      }
      // At a legato boundary the incoming notes and the last releasing
      // finger share one wrist. Intersect the lateral reach of their knuckles.
      const x = next.x * sign / WHITE_KEY_PITCH;
      const held = pose.notes.filter(n => n.release >= next.beat - 1e-6 &&
        next.notes.every(m => Math.sign(m.midi - n.midi) === Math.sign(m.finger - n.finger) * sign));
      held.sort((a, b) => Math.abs(key(a) - x) - Math.abs(key(b) - x));
      if (held.length) {
        // Use the smallest anatomical spread (<= MAX_PALM_SPREAD_X) that keeps the old contact cleanly on the way in.
        const shared = next.notes.concat(held[0]);
        const preferred = x * 0.65 + pose.x * sign / WHITE_KEY_PITCH * 0.35;
        for (let step = 0; step <= 6; step++) {
          const scale = Math.min(MAX_PALM_SPREAD_X, next.spread + step * 0.04);
          const lo = Math.max(...shared.map(n => key(n) - REACH_MAX[n.finger] * scale));
          const hi = Math.min(...shared.map(n => key(n) - REACH_MIN[n.finger] * scale));
          if (lo <= hi) {
            next.spread = scale;
            next.x = THREE.MathUtils.clamp(preferred, lo, hi) * sign * WHITE_KEY_PITCH;
            break;
          }
          if (scale >= MAX_PALM_SPREAD_X - 1e-6) break;
        }
      }
      const dist = Math.abs(next.x - pose.x) / WHITE_KEY_PITCH;
      // Leave each attack a contact phase, even in dense arpeggios.
      const travelSeconds = 0.095 + Math.min(0.14, dist * 0.012);
      pose.travel = Math.min((next.beat - pose.beat) * 0.85, travelSeconds * song.bpm / 60);
      for (const n of pose.notes) {
        const dest = next.notes.find(m => m.finger === n.finger);
        if (dest?.midi === n.midi || (n.reassigned && next.notes.some(m => m.id === n.id))) continue;
        const reach = (key(n) - next.x * sign / WHITE_KEY_PITCH) / next.spread;
        const overflow = Math.max(REACH_MIN[n.finger] - reach, reach - REACH_MAX[n.finger]);
        const specN = getCachedKeySpec(n.midi);
        const blackBackout = specN.isBlack && next.blackShift - pose.blackShift > 0.14;
        const lift = Math.max(
          dest ? 0.65 : 0,
          overflow > 0.001 ? Math.min(0.92, 0.55 + overflow * 0.25) : 0,
          dist > 1.2 ? 0.72 : 0,
          blackBackout ? 0.80 : 0,
        );
        if (lift > 0) {
          // Keep very short grace notes visible for a frame at 60 Hz.
          const contact = concertFingering && next.beat - pose.beat <= 0.061
            ? Math.min((next.beat - pose.beat) / 2, song.bpm / 3600) : 0;
          n.release = Math.min(n.release, Math.max(pose.beat + contact, next.beat - pose.travel * lift));
        }
      }
    }
  }

  /** Share the same physical contact interval with the keyboard, waterfall and IK. */
  public contactSnapshot(
    snapshot: PlaybackSnapshot,
    song: SongDefinition,
    settings: VisualizerSettings,
  ): PlaybackSnapshot & { displaySong: SongDefinition } {
    if (this.plannedSong !== song || this.plannedMode !== settings.handMode) {
      this.planHands(song, settings.handMode);
    }
    const articulate = settings.showHands;
    this.contacts.length = 0;
    if (!articulate) {
      resolvePhysicalTwoHandNotes(snapshot.activeNotes, this.resolvedLeftNotes, this.resolvedRightNotes);
    }
    const beat = snapshot.currentBeat + 1e-6;
    for (let r = 0; r < 2; r++) {
      const rig = r === 0 ? this.leftRig : this.rightRig;
      const poses = rig.poses;
      let lo = 0;
      let hi = poses.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (poses[mid].beat <= beat) lo = mid + 1;
        else hi = mid;
      }
      rig.poseIndex = lo - 1;
      const pose = poses[rig.poseIndex];
      const next = poses[lo];
      const arrival = pose?.clearBy ?? next?.beat;
      rig.motion = pose && next ? THREE.MathUtils.smoothstep(beat, arrival - pose.travel, arrival) : 0;
      if (settings.handMode !== 'both' && rig.hand !== settings.handMode) continue;
      if (articulate) {
        if (!pose) continue;
        for (let i = 0; i < pose.notes.length; i++) {
          const n = pose.notes[i];
          // Single-hand practice must not sustain any rescued note into a rest.
          const release = settings.handMode === 'both'
            ? n.release : Math.min(n.release, n.startBeat + n.durationBeats);
          if (beat < release) this.contacts.push(n);
        }
      } else {
        const active = rig.sign === 1 ? this.resolvedRightNotes : this.resolvedLeftNotes;
        for (let i = 0; i < active.length; i++) {
          const n = active[i];
          let matched: NoteEvent = n;
          for (let j = 0; pose && j < pose.notes.length; j++) {
            if (pose.notes[j].id === n.id) {
              matched = pose.notes[j];
              break;
            }
          }
          this.contacts.push(matched);
        }
      }
    }
    let out = this.contactSnapshotOut;
    if (!out) {
      out = { ...snapshot, activeNotes: this.contacts, displaySong: this.displaySong ?? song };
      this.contactSnapshotOut = out;
      return out;
    }
    out.isPlaying = snapshot.isPlaying;
    out.currentBeat = snapshot.currentBeat;
    out.totalBeats = snapshot.totalBeats;
    out.currentTimeSec = snapshot.currentTimeSec;
    out.totalTimeSec = snapshot.totalTimeSec;
    out.currentMeasure = snapshot.currentMeasure;
    out.currentBeatInMeasure = snapshot.currentBeatInMeasure;
    out.activeNotes = this.contacts;
    out.upcomingNotes = snapshot.upcomingNotes;
    out.pedalActive = snapshot.pedalActive;
    out.currentDynamic = snapshot.currentDynamic;
    out.effectiveBpm = snapshot.effectiveBpm;
    out.displaySong = this.displaySong ?? song;
    return out;
  }

  private updateFingerBadge(
    rig: HandRig,
    idx: number,
    activeNote: NoteEvent | null,
    effectiveFinger: FingerNumber,
    badgeMode: VisualizerSettings['noteBadgeMode'],
    isPlaying: boolean,
    dt: number,
    posX: number,
    posY: number,
    posZ: number,
    keySignature: KeySignature | undefined,
    keySigStr: string,
  ): boolean {
    // Reuse a single slot in all three paths (mesh, loading, badges only).
    // Never carry the previous chord into a new fingering through the fade timer.
    if (rig.chordBadge) {
      rig.badgeHoldTimers[idx] = 0;
      rig.badgeVisible[idx] = idx === 0 ? 1 : 0;
      if (idx === 0) {
        const entry = rig.chordBadge;
        rig.badgeEntry[idx] = entry;
        rig.badgeOpacity[idx] = 0.98;
        const height = 0.36;
        rig.badgeW[idx] = height * entry.aspect;
        rig.badgeH[idx] = height;
        rig.badgeX[idx] = rig.chordCenterX;
        rig.badgeY[idx] = WHITE_KEY_TOP_Y + 0.62;
        rig.badgeZ[idx] = KEY_FRONT_Z - 0.55;
        rig.overlaysCleared = false;
      } else {
        rig.badgeOpacity[idx] = 0;
      }
      return false;
    }
    const holdDuration = isPlaying ? (badgeMode === 'finger' ? 0.16 : 0.11) : 0;
    if (!isPlaying) {
      rig.badgeHoldTimers[idx] = 0;
    }

    if (badgeMode !== 'none' && activeNote) {
      let label = rig.lastBadgeLabel[idx];
      if (
        rig.lastBadgeMidi[idx] !== activeNote.midi ||
        rig.lastBadgeFinger[idx] !== effectiveFinger ||
        rig.lastBadgeMode !== badgeMode ||
        rig.lastBadgeKeySig !== keySigStr
      ) {
        label = formatNoteBadgeText(
          activeNote.midi,
          effectiveFinger,
          badgeMode,
          keySignature,
          rig.solfegeSystem,
        );
        rig.lastBadgeMidi[idx] = activeNote.midi;
        rig.lastBadgeFinger[idx] = effectiveFinger;
        rig.lastBadgeLabel[idx] = label;
      }

      if (label) {
        const entry = this.getOrCreateBadgeTexture(rig.hand, label);
        if (entry) {
          rig.badgeEntry[idx] = entry;
          const badgeH = 0.24;
          rig.badgeW[idx] = badgeH * entry.aspect;
          rig.badgeH[idx] = badgeH;
          rig.badgeX[idx] = posX;
          rig.badgeY[idx] = posY;
          rig.badgeZ[idx] = posZ;
          rig.badgeVisible[idx] = 1;
          if (isPlaying) {
            rig.badgeOpacity[idx] += (0.98 - rig.badgeOpacity[idx]) * (1 - Math.exp(-dt / 0.025));
          } else {
            rig.badgeOpacity[idx] = 0.98;
          }
          rig.badgeHoldTimers[idx] = holdDuration;
          rig.overlaysCleared = false;
          return false;
        }
      }
    }

    if (badgeMode !== 'none' && holdDuration > 0 && rig.badgeHoldTimers[idx] > 0) {
      rig.badgeHoldTimers[idx] = Math.max(0, rig.badgeHoldTimers[idx] - dt);
      const t = rig.badgeHoldTimers[idx] / holdDuration;
      rig.badgeOpacity[idx] = Math.min(rig.badgeOpacity[idx], 0.98 * THREE.MathUtils.smoothstep(t, 0, 1));
      if (badgeMode === 'finger' && rig.loaded && rig.palmGroup.visible) {
        rig.badgeX[idx] = posX;
        rig.badgeY[idx] = posY;
        rig.badgeZ[idx] = posZ;
      }
      rig.badgeVisible[idx] = t > 0.04 ? 1 : 0;
      rig.overlaysCleared = false;
      return true; // still animating fade-out
    }

    if (rig.badgeVisible[idx] || rig.badgeOpacity[idx] !== 0 || rig.badgeHoldTimers[idx] !== 0) {
      rig.badgeVisible[idx] = 0;
      rig.badgeOpacity[idx] = 0;
      rig.badgeHoldTimers[idx] = 0;
      rig.lastBadgeMidi[idx] = -1;
      rig.lastBadgeFinger[idx] = -1;
      rig.lastBadgeLabel[idx] = '';
    }
    return false;
  }

  /**
   * Pass 1: gather per-hand notes, check input dirty flags, and compute raw desired palm pose.
   * Returns `false` if this rig is muted/faded out or in badge-only mode (handled immediately).
   */
  private prepareHandRigTarget(
    rig: HandRig,
    dt: number,
    snapshot: PlaybackSnapshot,
    settings: VisualizerSettings,
    keyboard: PianoKeyboard3D,
    isMutedByPractice: boolean,
    keySignature?: KeySignature,
  ): boolean {
    const solfegeSystem: 'fixed' | 'movable' = settings.solfegeSystem;
    let keySigStr = rig.keySigStr;
    if (
      rig.lastKeySigObj !== keySignature ||
      rig.lastSolfegeSystem !== solfegeSystem
    ) {
      keySigStr = keySignature
        ? `${keySignature.tonic}:${keySignature.mode}:${keySignature.sharps}:${solfegeSystem}`
        : solfegeSystem;
      rig.lastKeySigObj = keySignature;
      rig.lastSolfegeSystem = solfegeSystem;
    }
    const badgeMode = settings.noteBadgeMode;
    rig.keySigStr = keySigStr;
    rig.solfegeSystem = solfegeSystem;
    rig.badgeMode = badgeMode;
    rig.targetYaw = 0;

    const settingsSig =
      (settings.showHands ? 1 : 0) |
      (settings.showDynamics ? 2 : 0) |
      (badgeMode === 'none'
        ? 0
        : badgeMode === 'finger'
          ? 4
          : badgeMode === 'solfege'
            ? 8
            : badgeMode === 'note'
              ? 12
              : 16) |
      (solfegeSystem === 'movable' ? 32 : 0);

    // Fast path when hand is muted by practice mode and already faded out
    if (isMutedByPractice && rig.currentOpacity <= 0.015) {
      rig.currentOpacity = 0;
      if (rig.uniforms && rig.uniforms.uOpacity.value !== 0) {
        rig.uniforms.uOpacity.value = 0;
      }
      rig.palmGroup.visible = false;
      rig.root.visible = false;
      rig.hasActive = false;
      rig.hasCrossover = false;
      rig.inputsChanged = rig.lastMuted !== true || rig.lastSettingsSig !== settingsSig;
      rig.lastMuted = true;
      rig.lastSettingsSig = settingsSig;
      rig.lastSettled = true;
      this.clearRigOverlays(rig);
      return false;
    }

    // A seek is a discontinuity: a previous badge or glow must not travel
    // across the keyboard from an unrelated phrase.
    if (snapshot.currentBeat < rig.lastBeat || snapshot.currentBeat - rig.lastBeat > 0.5) {
      this.clearRigOverlays(rig);
      rig.collisionX = 0;
      rig.smoothYaw = 0;
      for (const chain of rig.chains) chain.currentGlow = 0;
    }
    const activeNotes = rig.activeNotes;
    activeNotes.length = 0;

    for (let i = 1; i <= 5; i++) {
      rig.activeByFinger[i] = null;
      rig.upcomingByFinger[i] = null;
    }

    let activeSig = 17;
    let upcomingSig = 31;

    if (!isMutedByPractice) {
      const src = rig.hand === 'left' ? this.resolvedLeftNotes : this.resolvedRightNotes;
      for (let i = 0; i < src.length; i++) {
        activeNotes.push(src[i]);
      }
      for (const n of activeNotes) {
        rig.activeByFinger[n.finger] = n;
        activeSig = ((activeSig * 31) + n.midi * 7 + n.finger * 3 + (n.isCrossover ? 1 : 0)) | 0;
      }
      if (settings.showHands) {
        const next = rig.poses[rig.poseIndex + 1];
        if (next) {
          for (const n of next.notes) {
            upcomingSig = ((upcomingSig * 31) + n.midi * 7 + n.finger * 3) | 0;
            rig.upcomingByFinger[n.finger] = n;
          }
        }
      }
    }

    let twoHandBassMidi: number | undefined;
    if (
      settings.handMode === 'both' &&
      badgeMode !== 'finger' &&
      badgeMode !== 'none' &&
      activeNotes.length >= 3
    ) {
      let activeLowest = Infinity;
      for (let i = 0; i < this.resolvedLeftNotes.length; i++) {
        if (this.resolvedLeftNotes[i].midi < activeLowest) activeLowest = this.resolvedLeftNotes[i].midi;
      }
      for (let i = 0; i < this.resolvedRightNotes.length; i++) {
        if (this.resolvedRightNotes[i].midi < activeLowest) activeLowest = this.resolvedRightNotes[i].midi;
      }
      twoHandBassMidi = this.plannedSong
        ? findTrueBassMidiAtBeat(
            this.plannedSong.notes,
            this.plannedSong.pedalEvents,
            snapshot.currentBeat,
            Number.isFinite(activeLowest) ? [activeLowest] : undefined,
          )
        : Number.isFinite(activeLowest)
          ? activeLowest
          : undefined;
    }
    const chordBassKey = twoHandBassMidi ?? -1;

    const inputsChanged =
      rig.lastBeat !== snapshot.currentBeat ||
      rig.lastIsPlaying !== snapshot.isPlaying ||
      rig.lastMuted !== isMutedByPractice ||
      rig.lastActiveSig !== activeSig ||
      rig.lastChordBassKey !== chordBassKey ||
      rig.lastUpcomingSig !== upcomingSig ||
      rig.lastSettingsSig !== settingsSig ||
      rig.lastBadgeKeySig !== keySigStr;

    rig.inputsChanged = inputsChanged;

    // Use the pitches actually held after reach resolution, including sustained keys and
    // two-hand / sustain-pedal true bass in both-hands mode.
    if (
      rig.lastActiveSig !== activeSig ||
      rig.lastChordBassKey !== chordBassKey ||
      rig.lastBadgeMode !== badgeMode ||
      rig.lastBadgeKeySig !== keySigStr ||
      rig.lastMuted !== isMutedByPractice
    ) {
      rig.lastChordBassKey = chordBassKey;
      rig.chordBadge = null;
      if (badgeMode !== 'finger' && badgeMode !== 'none' && activeNotes.length >= 3) {
        let activeHandMin = Infinity;
        for (let i = 0; i < activeNotes.length; i++) {
          if (activeNotes[i].midi < activeHandMin) activeHandMin = activeNotes[i].midi;
        }
        const lookupMap =
          settings.handMode === 'both'
            ? this.chordLookup?.byNoteId
            : this.chordLookup?.singleHandByNoteId;
        let symbol: string | null = null;
        if (lookupMap && (twoHandBassMidi === undefined || twoHandBassMidi >= activeHandMin)) {
          const anchorGroup = lookupMap.get(activeNotes[0].id);
          if (anchorGroup && activeNotes.every((n) => anchorGroup.memberIds.has(n.id))) {
            symbol = anchorGroup.symbol;
          }
        }
        if (!symbol) {
          this.tmpChordMidis.length = 0;
          for (let i = 0; i < activeNotes.length; i++) this.tmpChordMidis.push(activeNotes[i].midi);
          symbol = detectChordSymbol(
            this.tmpChordMidis,
            keySignature,
            twoHandBassMidi,
          );
        }
        if (!symbol && settings.handMode === 'both') {
          this.tmpChordMidis.length = 0;
          for (let i = 0; i < this.resolvedLeftNotes.length; i++) this.tmpChordMidis.push(this.resolvedLeftNotes[i].midi);
          for (let i = 0; i < this.resolvedRightNotes.length; i++) this.tmpChordMidis.push(this.resolvedRightNotes[i].midi);
          symbol = detectChordSymbol(this.tmpChordMidis, keySignature, twoHandBassMidi);
        }
        if (symbol) {
          rig.chordBadge = this.getOrCreateBadgeTexture(rig.hand, symbol);
          rig.chordCenterX = getSongMidiBounds(activeNotes).centerX;
        }
      }
    }

    // Badge-only fast path when hand meshes are toggled off
    if (!settings.showHands) {
      rig.hasActive = activeNotes.length > 0;
      rig.hasCrossover = false;
      if (!snapshot.isPlaying && rig.lastSettled && !inputsChanged) {
        return false;
      }
      if (rig.lastBadgeMode !== badgeMode || rig.lastBadgeKeySig !== keySigStr) {
        for (let i = 0; i < 5; i++) {
          rig.lastBadgeMidi[i] = -1;
          rig.lastBadgeFinger[i] = -1;
          rig.lastBadgeLabel[i] = '';
        }
        rig.lastBadgeMode = badgeMode;
        rig.lastBadgeKeySig = keySigStr;
      }
      rig.lastBeat = snapshot.currentBeat;
      rig.lastIsPlaying = snapshot.isPlaying;
      rig.lastMuted = isMutedByPractice;
      rig.lastActiveSig = activeSig;
      rig.lastUpcomingSig = upcomingSig;
      rig.lastSettingsSig = settingsSig;

      rig.palmGroup.visible = false;
      rig.root.visible = !isMutedByPractice && badgeMode !== 'none';
      if (!rig.root.visible) {
        this.clearRigOverlays(rig);
        rig.lastSettled = true;
        return false;
      }
      let anyAnimating = false;
      for (let f = 1 as FingerNumber; f <= 5; f = (f + 1) as FingerNumber) {
        const idx = f - 1;
        rig.auraVisible[idx] = 0;
        rig.auraOpacity[idx] = 0;
        const activeNote = rig.activeByFinger[f];
        let bx = 0;
        let by = 0;
        let bz = 0;
        if (activeNote) {
          keyboard.getKeyStrikePoint(activeNote.midi, this.tmpTipWorld);
          const spec = getCachedKeySpec(activeNote.midi);
          bx = this.tmpTipWorld.x;
          by = this.tmpTipWorld.y + 0.36;
          bz = (spec.isBlack ? this.tmpTipWorld.z : KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f]) - 0.02;
        }
        if (
          this.updateFingerBadge(
            rig,
            idx,
            activeNote,
            f,
            badgeMode,
            snapshot.isPlaying,
            dt,
            bx,
            by,
            bz,
            keySignature,
            keySigStr,
          )
        ) {
          anyAnimating = true;
        }
      }
      rig.lastSettled = !snapshot.isPlaying && !anyAnimating;
      return false;
    }

    if (rig.lastBadgeMode !== badgeMode || rig.lastBadgeKeySig !== keySigStr) {
      for (let i = 0; i < 5; i++) {
        rig.lastBadgeMidi[i] = -1;
        rig.lastBadgeFinger[i] = -1;
        rig.lastBadgeLabel[i] = '';
      }
      rig.lastBadgeMode = badgeMode;
      rig.lastBadgeKeySig = keySigStr;
    }

    const prevBeat = rig.lastBeat;
    const songChanged = rig.prevDisplaySong !== this.plannedSong;
    const beatJump =
      !Number.isFinite(prevBeat) ||
      Math.abs(snapshot.currentBeat - prevBeat) > 1.25 ||
      snapshot.currentBeat < prevBeat - 0.05;

    rig.lastBeat = snapshot.currentBeat;
    rig.lastIsPlaying = snapshot.isPlaying;
    rig.lastMuted = isMutedByPractice;
    rig.lastActiveSig = activeSig;
    rig.lastUpcomingSig = upcomingSig;
    rig.lastSettingsSig = settingsSig;

    const pose = rig.poses[rig.poseIndex] ?? rig.poses[0];
    const next = rig.poses[rig.poseIndex + 1] ?? pose;
    const hasActive = activeNotes.length > 0;
    rig.hasActive = hasActive;
    const nextBeatDist = rig.poses[rig.poseIndex + 1] ? next.beat - snapshot.currentBeat : Infinity;
    rig.nextBeatDist = nextBeatDist;
    rig.targetRest = isMutedByPractice ? 1 : hasActive ? 0 : THREE.MathUtils.smoothstep(nextBeatDist, 0.55, 2.6);
    let poseEndForYield = pose ? pose.beat : snapshot.currentBeat;
    if (pose) {
      for (let i = 0; i < pose.notes.length; i++) {
        if (pose.notes[i].release > poseEndForYield) poseEndForYield = pose.notes[i].release;
      }
    }
    const idleGapBeats = rig.poses[rig.poseIndex + 1]
      ? Math.max(0, next.beat - poseEndForYield)
      : Infinity;
    const idleGapSec = Number.isFinite(idleGapBeats)
      ? (idleGapBeats * 60) / Math.max(1, snapshot.effectiveBpm)
      : Infinity;
    rig.idleYield = isMutedByPractice
      ? 1
      : hasActive
        ? 0
        : !snapshot.isPlaying
          ? 1
          : THREE.MathUtils.smoothstep(nextBeatDist, 0.12, 0.45) *
            THREE.MathUtils.smoothstep(idleGapSec, 0.24, 0.42);
    if (
      hasActive ||
      !snapshot.isPlaying ||
      rig.idleYield <= 0.01 ||
      snapshot.currentBeat < rig.lastBeat ||
      snapshot.currentBeat - rig.lastBeat > 0.5
    ) {
      rig.idleYieldParkX = null;
    }
    rig.hasCrossover = activeNotes.some(n => n.isCrossover);
    let maxVel = 0;
    let maxOnsetVel = -1;
    let activeXSum = 0;
    for (const n of activeNotes) {
      activeXSum += getCachedKeySpec(n.midi).x;
      const nv = settings.showDynamics ? normalizeVelocity(n.velocity) : 0.72;
      maxVel = Math.max(maxVel, nv);
      if (!rig.prevActiveIds.includes(n.id) && nv > maxOnsetVel) {
        maxOnsetVel = nv;
      }
    }
    rig.prevActiveIds.length = 0;
    for (let i = 0; i < activeNotes.length; i++) {
      rig.prevActiveIds.push(activeNotes[i].id);
    }
    rig.activeMeanX = hasActive ? activeXSum / activeNotes.length : rig.smoothPalmCenter.x;
    rig.targetWeight = maxVel;
    rig.showDynamics = settings.showDynamics;
    rig.activeDyn = hasActive ? (settings.showDynamics ? mapDynamicIntensity(maxVel) : 0.72) : 0;

    let upcomingMaxVel = 0;
    if (next && next !== pose && next.notes.length > 0) {
      for (let i = 0; i < next.notes.length; i++) {
        const nv = normalizeVelocity(next.notes[i].velocity);
        if (nv > upcomingMaxVel) upcomingMaxVel = nv;
      }
    }
    rig.upcomingDyn =
      settings.showDynamics && upcomingMaxVel > 0
        ? mapDynamicIntensity(upcomingMaxVel)
        : 0;
    rig.activeDynForMotion = hasActive ? rig.activeDyn : rig.upcomingDyn;

    // Unidirectional onset-triggered wrist shock-absorption pulse (zero oscillation, zero re-trigger on holds)
    const resetDynamics = !snapshot.isPlaying || songChanged || beatJump || isMutedByPractice || !settings.showDynamics;
    if (resetDynamics) {
      rig.onsetDipAge = -1;
      rig.onsetDipTau = 0.032;
      rig.onsetDipAmpY = 0;
      rig.onsetDipAmpPitch = 0;
      rig.onsetPulseCarryY = 0;
      rig.onsetPulseCarryPitch = 0;
      rig.onsetPulseY = 0;
      rig.onsetPulsePitch = 0;
    } else {
      if (maxOnsetVel >= 0) {
        const dOnset = mapDynamicIntensity(maxOnsetVel);
        rig.onsetPulseCarryY = rig.onsetPulseY;
        rig.onsetPulseCarryPitch = rig.onsetPulsePitch;
        rig.onsetDipAge = 0;
        rig.onsetDipTau = THREE.MathUtils.lerp(0.055, 0.018, dOnset);
        rig.onsetDipAmpY = THREE.MathUtils.lerp(0.004, 0.052, dOnset);
        rig.onsetDipAmpPitch = THREE.MathUtils.lerp(0.005, 0.048, dOnset);
      }
      if (rig.onsetDipAge >= 0) {
        const stepDt = Math.max(0, dt);
        rig.onsetDipAge += stepDt;
        const decayCarry = Math.exp(-stepDt / (rig.onsetDipTau * 1.4));
        rig.onsetPulseCarryY *= decayCarry;
        rig.onsetPulseCarryPitch *= decayCarry;
        const u = rig.onsetDipAge / rig.onsetDipTau;
        if (u > 10 && rig.onsetPulseCarryY < 1e-4 && rig.onsetPulseCarryPitch < 1e-4) {
          rig.onsetDipAge = -1;
          rig.onsetPulseCarryY = 0;
          rig.onsetPulseCarryPitch = 0;
          rig.onsetPulseY = 0;
          rig.onsetPulsePitch = 0;
        } else {
          const env = u * Math.exp(1 - u);
          rig.onsetPulseY = Math.min(0.052, Math.max(rig.onsetPulseCarryY, rig.onsetDipAmpY * env));
          rig.onsetPulsePitch = Math.min(0.048, Math.max(rig.onsetPulseCarryPitch, rig.onsetDipAmpPitch * env));
        }
      }
    }

    let moveT = rig.motion;
    if (!hasActive && pose && next && next !== pose && snapshot.currentBeat < next.beat) {
      let poseEnd = pose.beat;
      for (let i = 0; i < pose.notes.length; i++) {
        if (pose.notes[i].release > poseEnd) poseEnd = pose.notes[i].release;
      }
      const idleGap = next.beat - poseEnd;
      if (snapshot.currentBeat > poseEnd && idleGap > pose.travel + 0.05) {
        const prepSpan = Math.min(idleGap, Math.max(pose.travel, 0.65 * (snapshot.effectiveBpm / 60)));
        const earlyT = THREE.MathUtils.smoothstep(snapshot.currentBeat, poseEnd, poseEnd + prepSpan);
        if (earlyT > moveT) moveT = earlyT;
      }
    }
    if (pose && next) {
      rig.targetPalmX = THREE.MathUtils.lerp(pose.x, next.x, moveT);
      rig.targetPalmSpreadX = THREE.MathUtils.lerp(pose.spread, next.spread, moveT);
      rig.crossoverArc = 4 * moveT * (1 - moveT) * Math.min(1, Math.abs(next.x - pose.x) / (5 * WHITE_KEY_PITCH));
    }
    rig.plannedX = rig.targetPalmX;
    const blackShiftZ = pose && next ? THREE.MathUtils.lerp(pose.blackShift, next.blackShift, moveT) : 0;
    const wideT = Math.max(0, Math.min(1, (rig.targetPalmSpreadX - 1) / 0.22));
    const wideArchDropY = wideT * 0.04;
    const blackLiftY = Math.min(1, Math.max(0, -blackShiftZ - 0.04) / 0.14) * BLACK_KEY_HEIGHT * 0.72;
    const restLiftY = rig.restFactor * 0.10;
    const archBiasY =
      settings.showDynamics && hasActive
        ? THREE.MathUtils.lerp(-0.014, 0.036, rig.activeDyn)
        : 0;
    const weightDropY = settings.showDynamics ? rig.onsetPulseY : 0.014;
    const crossoverLiftY = rig.crossoverArc * 0.12;
    let reattackPalmLiftY = 0;
    if (!hasActive && pose && next && next !== pose && snapshot.currentBeat < next.beat) {
      for (const pn of pose.notes) {
        if (pn.release >= next.beat - 1e-6 || snapshot.currentBeat < pn.release - 1e-6) continue;
        const match = next.notes.find(mn => mn.midi === pn.midi && mn.id !== pn.id);
        if (match) {
          const span = Math.max(1e-4, next.beat - pn.release);
          const phase = THREE.MathUtils.clamp((snapshot.currentBeat - pn.release) / span, 0, 1);
          const reattackPalmAmp = settings.showDynamics
            ? THREE.MathUtils.lerp(0.015, 0.075, mapDynamicIntensity(match.velocity))
            : 0.05;
          reattackPalmLiftY = Math.max(reattackPalmLiftY, reattackPalmAmp * Math.sin(Math.PI * phase));
        }
      }
    }
    rig.reattackPalmLiftY = reattackPalmLiftY;
    rig.targetPalmY = Math.max(
      WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET,
      WHITE_KEY_TOP_Y + 0.40 + archBiasY - wideArchDropY + blackLiftY + restLiftY + crossoverLiftY + reattackPalmLiftY - weightDropY,
    );
    rig.targetPalmZ = KEY_FRONT_Z + 1.20 - wideT * 0.10 + blackShiftZ;

    // Pre-clamp active palm X & reserve active black/white-thumb Z BEFORE Pass 2 two-hand avoidance
    if (activeNotes.length > 0) {
      const unit = rig.targetPalmSpreadX * WHITE_KEY_PITCH;
      let loSigned = -Infinity;
      let hiSigned = Infinity;
      let minActiveX = Infinity;
      let maxActiveX = -Infinity;
      let anyBlack = false;
      let thumbBlack = false;
      let thumbWhite = false;
      for (const n of activeNotes) {
        const spec = getCachedKeySpec(n.midi);
        const finger = n.finger;
        const thumbMin = finger === 1 ? getThumbMinReachForNotes(activeNotes) : REACH_MIN[finger];
        const minReach =
          finger === 1 ? (spec.isBlack ? Math.max(-2.65, thumbMin) : thumbMin) : REACH_MIN[finger];
        const kx = rig.sign * spec.x;
        const loN = kx - REACH_MAX[finger] * unit;
        const hiN = kx - minReach * unit;
        if (loN > loSigned) loSigned = loN;
        if (hiN < hiSigned) hiSigned = hiN;
        if (spec.x < minActiveX) minActiveX = spec.x;
        if (spec.x > maxActiveX) maxActiveX = spec.x;
        if (spec.isBlack) {
          anyBlack = true;
          if (finger === 1) thumbBlack = true;
        } else if (finger === 1) {
          thumbWhite = true;
        }
      }
      const curSigned = rig.sign * rig.targetPalmX;
      rig.targetPalmX =
        loSigned <= hiSigned
          ? rig.sign * THREE.MathUtils.clamp(curSigned, loSigned, hiSigned)
          : rig.sign * 0.5 * (loSigned + hiSigned);
      rig.plannedX = rig.targetPalmX;
      if (thumbBlack) {
        rig.targetPalmZ = Math.min(rig.targetPalmZ, KEY_FRONT_Z + 1.20 - 0.50);
      } else if (anyBlack) {
        const isWide = maxActiveX - minActiveX >= WHITE_KEY_PITCH * 4.2;
        rig.targetPalmZ = Math.min(rig.targetPalmZ, KEY_FRONT_Z + 1.20 - (isWide ? 0.24 : 0.18));
      } else if (thumbWhite) {
        rig.targetPalmZ = Math.min(rig.targetPalmZ, KEY_FRONT_Z + 1.20);
      }
    }

    return true;
  }

  /**
   * Pass 2: prevent left and right palms/wrists/thumbs from overlapping when close together,
   * stagger Y/Z during close side-by-side play, and lift the crossing hand cleanly during true crossings.
   */
  private applyTwoHandCollisionAvoidance(
    left: HandRig,
    right: HandRig,
    isPlaying = false,
    currentBeat = 0,
    effectiveBpm = 120,
  ): void {
    // True crossing based on actual active key X positions (never false-triggered by finger offsets)
    const isTrueCrossing =
      left.hasActive &&
      right.hasActive &&
      left.activeMeanX > right.activeMeanX + CROSSING_TRIGGER_GAP_X;

    if (isTrueCrossing) {
      if (right.hasCrossover && !left.hasCrossover) {
        right.targetPalmY += CROSSING_LIFT_Y;
        right.targetPalmZ += CROSSING_UPPER_SHIFT_Z;
        left.targetPalmZ += CROSSING_LOWER_SHIFT_Z;
      } else {
        left.targetPalmY += CROSSING_LIFT_Y;
        left.targetPalmZ += CROSSING_UPPER_SHIFT_Z;
        right.targetPalmZ += CROSSING_LOWER_SHIFT_Z;
      }
      left.targetYaw = 0;
      right.targetYaw = 0;
      return;
    }

    const rawLeft = left.targetPalmX;
    const rawRight = right.targetPalmX;
    let leftInnerX = rawLeft + (left.hasActive ? 0.80 : 0.74) * left.targetPalmSpreadX;
    for (const n of left.activeNotes) {
      const kx = getCachedKeySpec(n.midi).x + 0.14;
      if (kx > leftInnerX) leftInnerX = kx;
    }
    let rightInnerX = rawRight - (right.hasActive ? 0.80 : 0.74) * right.targetPalmSpreadX;
    for (const n of right.activeNotes) {
      const kx = getCachedKeySpec(n.midi).x - 0.14;
      if (kx < rightInnerX) rightInnerX = kx;
    }

    const gap = rawRight - rawLeft;
    const leftPhrasing = left.hasActive || (isPlaying && left.idleYield < 0.25);
    const rightPhrasing = right.hasActive || (isPlaying && right.idleYield < 0.25);
    const rightYields =
      (left.hasActive && !right.hasActive) ||
      (!right.hasActive && right.idleYield >= 0.25 && leftPhrasing);
    const leftYields =
      !rightYields &&
      ((right.hasActive && !left.hasActive) ||
        (!left.hasActive && left.idleYield >= 0.25 && rightPhrasing));
    const singleIdle = leftYields || rightYields;
    const bothIdle = !left.hasActive && !right.hasActive && !singleIdle;
    const yieldWeight = singleIdle
      ? (rightYields ? right.idleYield : left.idleYield)
      : bothIdle
        ? Math.min(left.idleYield, right.idleYield)
        : 0;
    const minSepX = singleIdle
      ? THREE.MathUtils.lerp(MIN_PALM_SEPARATION_X, IDLE_YIELD_PALM_SEPARATION_X, yieldWeight)
      : bothIdle
        ? THREE.MathUtils.lerp(MIN_PALM_SEPARATION_X, BOTH_IDLE_PALM_SEPARATION_X, yieldWeight)
        : MIN_PALM_SEPARATION_X;
    const innerPad = singleIdle
      ? THREE.MathUtils.lerp(0.34, 0.36, yieldWeight)
      : bothIdle
        ? THREE.MathUtils.lerp(0.28, 0.32, yieldWeight)
        : gap < WHITE_KEY_PITCH * 6.0
          ? 0.36
          : 0.28;
    const innerOverlap = leftInnerX - rightInnerX + innerPad;
    const deficit = Math.max(minSepX - gap, innerOverlap);

    const computeParkBlend = (rig: HandRig, rawX: number, parkX: number) => {
      const releaseBeats = Math.min(1.2, 0.45 + Math.abs(rawX - parkX) * 0.35);
      return THREE.MathUtils.smoothstep(rig.nextBeatDist, 0.12, releaseBeats);
    };

    if (rightYields) {
      const rightNext = right.poses?.[right.poseIndex + 1];
      if (left.hasActive) {
        const rightBriefGap =
          isPlaying &&
          (right.idleYield < 0.25 || (!!rightNext && rightNext.beat - currentBeat < 0.35));
        if (rightBriefGap && (left.holdDurationSec ?? 0) > 0.08) {
          left.targetPalmX = left.plannedX + (left.collisionX ?? 0);
          left.targetYaw = left.smoothYaw ?? 0;
        }
      }
      const rightUpcomingMaxPush =
        isPlaying && rightNext && rightNext.notes.length > 0 && right.idleYield < 0.999
          ? getMaxOutwardPushForNotes(right, rightNext.notes, rawRight)
          : deficit;
      const effDeficitR =
        deficit > 0
          ? THREE.MathUtils.lerp(
              Math.min(deficit, rightUpcomingMaxPush),
              deficit,
              isPlaying ? right.idleYield : 1,
            )
          : 0;
      const pushedR = effDeficitR > 0 ? rawRight + effDeficitR : rawRight;
      if (isPlaying && right.idleYield > 0.25) {
        if (effDeficitR > 0) {
          right.idleYieldParkX =
            right.idleYieldParkX === null ? pushedR : Math.max(right.idleYieldParkX, pushedR);
        } else if (right.idleYieldParkX !== null && rawRight > right.idleYieldParkX) {
          right.idleYieldParkX = rawRight;
        }
      }
      if (isPlaying && right.idleYieldParkX !== null) {
        const parkBlend = computeParkBlend(right, rawRight, right.idleYieldParkX);
        const parkedR = Math.max(pushedR, right.idleYieldParkX);
        right.targetPalmX = THREE.MathUtils.lerp(pushedR, parkedR, parkBlend);
      } else {
        right.targetPalmX = pushedR;
      }
      const pushR = Math.max(0, right.targetPalmX - rawRight);
      const idleYawR =
        pushR > 0.08 ? Math.min(0.10, ((pushR - 0.08) / (WHITE_KEY_PITCH * 2.8)) * 0.10) : 0;
      const activeYawR = Math.min(MAX_COLLISION_YAW_RAD, (pushR / (WHITE_KEY_PITCH * 2.2)) * 0.24);
      right.targetYaw = THREE.MathUtils.lerp(activeYawR, idleYawR, isPlaying ? right.idleYield : 1);
      return;
    }

    if (leftYields) {
      const leftNext = left.poses?.[left.poseIndex + 1];
      if (right.hasActive) {
        const leftBriefGap =
          isPlaying &&
          (left.idleYield < 0.25 || (!!leftNext && leftNext.beat - currentBeat < 0.35));
        if (leftBriefGap && (right.holdDurationSec ?? 0) > 0.08) {
          right.targetPalmX = right.plannedX + (right.collisionX ?? 0);
          right.targetYaw = right.smoothYaw ?? 0;
        }
      }
      const leftUpcomingMaxPush =
        isPlaying && leftNext && leftNext.notes.length > 0 && left.idleYield < 0.999
          ? getMaxOutwardPushForNotes(left, leftNext.notes, rawLeft)
          : deficit;
      const effDeficitL =
        deficit > 0
          ? THREE.MathUtils.lerp(
              Math.min(deficit, leftUpcomingMaxPush),
              deficit,
              isPlaying ? left.idleYield : 1,
            )
          : 0;
      const pushedL = effDeficitL > 0 ? rawLeft - effDeficitL : rawLeft;
      if (isPlaying && left.idleYield > 0.25) {
        if (effDeficitL > 0) {
          left.idleYieldParkX =
            left.idleYieldParkX === null ? pushedL : Math.min(left.idleYieldParkX, pushedL);
        } else if (left.idleYieldParkX !== null && rawLeft < left.idleYieldParkX) {
          left.idleYieldParkX = rawLeft;
        }
      }
      if (isPlaying && left.idleYieldParkX !== null) {
        const parkBlend = computeParkBlend(left, rawLeft, left.idleYieldParkX);
        const parkedL = Math.min(pushedL, left.idleYieldParkX);
        left.targetPalmX = THREE.MathUtils.lerp(pushedL, parkedL, parkBlend);
      } else {
        left.targetPalmX = pushedL;
      }
      const pushL = Math.max(0, rawLeft - left.targetPalmX);
      const idleYawL =
        pushL > 0.08 ? -Math.min(0.10, ((pushL - 0.08) / (WHITE_KEY_PITCH * 2.8)) * 0.10) : 0;
      const activeYawL = -Math.min(MAX_COLLISION_YAW_RAD, (pushL / (WHITE_KEY_PITCH * 2.2)) * 0.24);
      left.targetYaw = THREE.MathUtils.lerp(activeYawL, idleYawL, isPlaying ? left.idleYield : 1);
      return;
    }

    if (bothIdle) {
      let targetL = rawLeft;
      let targetR = rawRight;
      if (isPlaying && left.idleYieldParkX !== null) {
        const bL = computeParkBlend(left, rawLeft, left.idleYieldParkX);
        targetL = THREE.MathUtils.lerp(rawLeft, Math.min(rawLeft, left.idleYieldParkX), bL);
      }
      if (isPlaying && right.idleYieldParkX !== null) {
        const bR = computeParkBlend(right, rawRight, right.idleYieldParkX);
        targetR = THREE.MathUtils.lerp(rawRight, Math.max(rawRight, right.idleYieldParkX), bR);
      }
      const gap2 = targetR - targetL;
      const innerOverlap2 = leftInnerX + (targetL - rawLeft) - (rightInnerX + (targetR - rawRight)) + innerPad;
      const bothDeficit = Math.max(minSepX - gap2, innerOverlap2);
      if (bothDeficit > 0) {
        const half = bothDeficit * 0.5;
        const leftNext = left.poses?.[left.poseIndex + 1];
        const rightNext = right.poses?.[right.poseIndex + 1];
        const maxL =
          isPlaying && leftNext && leftNext.notes.length > 0 && left.idleYield < 0.999
            ? getMaxOutwardPushForNotes(left, leftNext.notes, targetL)
            : half;
        const maxR =
          isPlaying && rightNext && rightNext.notes.length > 0 && right.idleYield < 0.999
            ? getMaxOutwardPushForNotes(right, rightNext.notes, targetR)
            : half;
        targetL -= THREE.MathUtils.lerp(Math.min(half, maxL), half, isPlaying ? left.idleYield : 1);
        targetR += THREE.MathUtils.lerp(Math.min(half, maxR), half, isPlaying ? right.idleYield : 1);
      }
      left.targetPalmX = targetL;
      right.targetPalmX = targetR;
      const pushL = Math.max(0, rawLeft - targetL);
      const pushR = Math.max(0, targetR - rawRight);
      left.targetYaw =
        pushL > 0.08 ? -Math.min(0.10, ((pushL - 0.08) / (WHITE_KEY_PITCH * 2.8)) * 0.10) : 0;
      right.targetYaw =
        pushR > 0.08 ? Math.min(0.10, ((pushR - 0.08) / (WHITE_KEY_PITCH * 2.8)) * 0.10) : 0;
      return;
    }

    if (gap >= minSepX && innerOverlap <= 0) return;

    // Both hands active and close: when one hand holds a steady chord while the other moves,
    // let the moving hand absorb the push first so the planted chord never shakes back and forth.
    const leftHold = left.holdDurationSec ?? 0;
    const rightHold = right.holdDurationSec ?? 0;
    const leftPlanted = isPlaying && leftHold > 0.08 && rightHold <= 0.08;
    const rightPlanted = isPlaying && rightHold > 0.08 && leftHold <= 0.08;
    let pushL = 0;
    let pushR = 0;
    const maxPushL = getMaxOutwardPushForRig(left, rawLeft, isPlaying, currentBeat, effectiveBpm);
    const maxPushR = getMaxOutwardPushForRig(right, rawRight, isPlaying, currentBeat, effectiveBpm);
    if (leftPlanted) {
      pushR = Math.min(deficit, maxPushR);
      pushL = Math.min(Math.max(0, deficit - pushR), maxPushL);
    } else if (rightPlanted) {
      pushL = Math.min(deficit, maxPushL);
      pushR = Math.min(Math.max(0, deficit - pushL), maxPushR);
    } else {
      pushL = Math.min(deficit * 0.5, maxPushL);
      pushR = Math.min(deficit * 0.5, maxPushR);
      if (pushL + pushR < deficit) {
        const rem = deficit - pushL - pushR;
        if (pushL < maxPushL) pushL = Math.min(maxPushL, pushL + rem);
        else if (pushR < maxPushR) pushR = Math.min(maxPushR, pushR + rem);
      }
    }
    left.targetPalmX -= pushL;
    right.targetPalmX += pushR;

    left.targetYaw = -Math.min(MAX_COLLISION_YAW_RAD, (pushL / (WHITE_KEY_PITCH * 2.2)) * 0.24);
    right.targetYaw = Math.min(MAX_COLLISION_YAW_RAD, (pushR / (WHITE_KEY_PITCH * 2.2)) * 0.24);

    const remainingGap = right.targetPalmX - left.targetPalmX;
    if (remainingGap < minSepX) {
      // Start the depth change as soon as horizontal reach runs out.
      // Ease into the high hand's arch before the inner knuckles meet.
      const missingKeys = (minSepX - remainingGap) / WHITE_KEY_PITCH;
      const tightT = THREE.MathUtils.smoothstep(missingKeys, 0, 4.8);
      const arch = THREE.MathUtils.smoothstep(missingKeys, 1.8, 4.6);
      const leftDeeper = left.targetPalmZ < right.targetPalmZ - 0.04;
      const upper = leftPlanted ? right : rightPlanted ? left : leftDeeper ? left : right;
      const lower = upper === left ? right : left;
      upper.targetPalmY += tightT * 0.04 + arch * 0.21;
      upper.targetPalmZ -= tightT * 0.03 + arch * 0.12;
      const lowerHasThumbWhite = lower.activeNotes.some(n => n.finger === 1 && !getCachedKeySpec(n.midi).isBlack);
      if (!lowerHasThumbWhite && !leftPlanted && !rightPlanted) {
        lower.targetPalmZ += tightT * 0.04;
      }
    }
  }

  /**
   * Computes any vertical lift needed so the measured palm & ulnar (pinky-side) underside
   * stays cleanly above `WHITE_KEY_TOP_Y + margin`. Zero allocations.
   */
  private enforcePalmUndersideClearance(
    rig: HandRig,
    palmQuat: THREE.Quaternion,
    palmCenter: THREE.Vector3,
    spreadX: number,
    margin: number,
  ): number {
    let maxDeficit = 0;
    const minY = WHITE_KEY_TOP_Y + margin;
    for (let i = 0; i < PALM_UNDERSIDE_POINTS.length; i++) {
      const pt = PALM_UNDERSIDE_POINTS[i];
      this.tmpClearWorld
        .set(pt.x * rig.sign * spreadX, pt.y, pt.z)
        .applyQuaternion(palmQuat)
        .add(palmCenter);
      const def = minY - this.tmpClearWorld.y;
      if (def > maxDeficit) maxDeficit = def;
    }
    return maxDeficit;
  }

  /**
   * Lifts an idle fingertip local target in-place so its world-space footprint clears the highest
   * underlying white or black key surface smoothly without vertical popping. Zero allocations.
   */
  private liftIdleTipLocalAboveKeys(
    rig: HandRig,
    finger: FingerNumber,
    tipLocal: THREE.Vector3,
    scaleX: number,
    invScaleX: number,
    hoverMargin: number,
    featherScale = 1,
    isReattack = false,
  ): void {
    this.tmpClearWorld
      .set(tipLocal.x * scaleX, tipLocal.y * HAND_SCALE, tipLocal.z * HAND_SCALE)
      .applyQuaternion(this.tmpPalmQuat)
      .add(rig.palmCenter);
    const surfY = getKeySurfaceHeightAt(
      this.tmpClearWorld.x,
      this.tmpClearWorld.z,
      FINGER_FOOTPRINT_RX[finger],
      FINGER_FOOTPRINT_RZ[finger],
      isReattack ? 0 : IDLE_FEATHER_X * featherScale,
      isReattack ? 0 : IDLE_FEATHER_Z * featherScale,
    );
    if (surfY <= 0) return;
    const minTipY = surfY + FINGER_TIP_SKIN_RADIUS[finger] + (isReattack ? 0.006 : hoverMargin);
    if (this.tmpClearWorld.y < minTipY) {
      const liftY = minTipY - this.tmpClearWorld.y;
      this.tmpClearWorld.y = minTipY;
      tipLocal
        .copy(this.tmpClearWorld)
        .sub(rig.palmCenter)
        .applyQuaternion(this.tmpInvPalmQuat);
      tipLocal.x *= invScaleX;
      tipLocal.y *= INV_HAND_SCALE;
      tipLocal.z *= INV_HAND_SCALE;
      // When lifting an idle non-thumb finger above raised black keys, smoothly uncurl slightly
      // along -Z (keeping lateral X fixed) so the arch stays open instead of hooking steeper.
      const chain = rig.chains[finger - 1];
      if (chain && !chain.isThumb) {
        const j0 = chain.restPosAligned[0];
        const totalL = chain.lengths[0] + chain.lengths[1] + chain.lengths[2];
        const dx = tipLocal.x - j0.x;
        const dy = tipLocal.y - j0.y;
        const dz = tipLocal.z - j0.z;
        const dist = Math.hypot(dx, dy, dz);
        const relaxFrac = Math.min(1, liftY / BLACK_KEY_HEIGHT);
        const targetDist = Math.min(totalL * 0.965, dist + totalL * 0.032 * relaxFrac);
        if (targetDist > dist + 1e-5) {
          const remSq = targetDist * targetDist - dx * dx - dy * dy;
          if (remSq > 0.0004) {
            tipLocal.z = Math.min(tipLocal.z, j0.z - Math.sqrt(remSq));
          }
        }
      }
    }
  }

  /**
   * Post-IK world-space key-surface clearance for idle fingers (`j1`, `j2`, `tip`).
   * Re-solves the convex finger chain at most twice if any joint dips into white or black keys.
   */
  private applyIdleFingerClearance(
    rig: HandRig,
    chain: FingerChain,
    desiredPhi: number,
    scaleX: number,
    invScaleX: number,
    hoverMargin: number,
    maxSplayOverride?: number,
  ): void {
    const f = chain.finger;
    const rX = FINGER_FOOTPRINT_RX[f];
    const rZ = FINGER_FOOTPRINT_RZ[f];
    const j0 = chain.restPosAligned[0];
    const totalL = chain.lengths[0] + chain.lengths[1] + chain.lengths[2];
    for (let pass = 0; pass < 6; pass++) {
      this.tmpTipWorld
        .set(this.tmpTip.x * scaleX, this.tmpTip.y * HAND_SCALE, this.tmpTip.z * HAND_SCALE)
        .applyQuaternion(this.tmpPalmQuat)
        .add(rig.palmCenter);
      this.tmpJ2World
        .set(this.tmpJ2.x * scaleX, this.tmpJ2.y * HAND_SCALE, this.tmpJ2.z * HAND_SCALE)
        .applyQuaternion(this.tmpPalmQuat)
        .add(rig.palmCenter);
      this.tmpJ1World
        .set(this.tmpJ1.x * scaleX, this.tmpJ1.y * HAND_SCALE, this.tmpJ1.z * HAND_SCALE)
        .applyQuaternion(this.tmpPalmQuat)
        .add(rig.palmCenter);

      const sT = getKeySurfaceHeightAt(this.tmpTipWorld.x, this.tmpTipWorld.z, rX, rZ, IDLE_FEATHER_X, IDLE_FEATHER_Z);
      const s2 = getKeySurfaceHeightAt(this.tmpJ2World.x, this.tmpJ2World.z, rX, rZ * 0.75, IDLE_FEATHER_X, IDLE_FEATHER_Z);
      const s1 = getKeySurfaceHeightAt(this.tmpJ1World.x, this.tmpJ1World.z, rX, rZ * 0.75, IDLE_FEATHER_X, IDLE_FEATHER_Z);

      const dT = sT > 0 ? sT + FINGER_TIP_SKIN_RADIUS[f] + hoverMargin - this.tmpTipWorld.y : 0;
      const d2 = s2 > 0 ? s2 + FINGER_J2_SKIN_RADIUS[f] + IDLE_JOINT_MARGIN - this.tmpJ2World.y : 0;
      const d1 = s1 > 0 ? s1 + FINGER_J1_SKIN_RADIUS[f] + IDLE_JOINT_MARGIN - this.tmpJ1World.y : 0;
      const lift = Math.max(0, dT, d2 * 1.35, d1 * 1.8);
      if (lift <= 1e-4) break;

      const liftRamp = THREE.MathUtils.smoothstep(lift, 0, 0.015);
      this.tmpTipWorld.y += lift + 0.008 * liftRamp;
      this.tmpSolvedTipLocal
        .copy(this.tmpTipWorld)
        .sub(rig.palmCenter)
        .applyQuaternion(this.tmpInvPalmQuat);
      this.tmpSolvedTipLocal.x *= invScaleX;
      this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
      this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;

      // When lifting an idle finger above keys, smoothly straighten along -Z (keeping dx fixed so
      // idle fingers never drift sideways across neighbors) so MCP extension stays low and PIP arch relaxes.
      const dx = this.tmpSolvedTipLocal.x - j0.x;
      const dy = this.tmpSolvedTipLocal.y - j0.y;
      const dz = this.tmpSolvedTipLocal.z - j0.z;
      const dist = Math.hypot(dx, dy, dz);
      const horiz = Math.hypot(dx, dz);
      const archT = !chain.isThumb
        ? THREE.MathUtils.smoothstep(chain.lastTheta0Deg, 22, 34)
        : chain.lastTheta0Deg > 35
          ? 1
          : 0;
      const desiredDist = totalL * THREE.MathUtils.lerp(0.935, 0.968, archT);
      if ((archT > 0 || (!chain.isThumb && lift > 0.015)) && dist < desiredDist) {
        const remSq = desiredDist * desiredDist - dx * dx - dy * dy;
        if (remSq > 0.0004) {
          this.tmpSolvedTipLocal.z = Math.min(this.tmpSolvedTipLocal.z, j0.z - Math.sqrt(remSq));
        }
      } else if (dist > totalL * 0.97 && horiz > 1e-4) {
        const allowHoriz = Math.sqrt(Math.max(0.0004, (totalL * 0.96) * (totalL * 0.96) - dy * dy));
        if (horiz > allowHoriz) {
          const remZSq = allowHoriz * allowHoriz - dx * dx;
          if (remZSq > 0.0004) {
            this.tmpSolvedTipLocal.z = j0.z - Math.sqrt(remZSq);
          } else {
            const k = allowHoriz / horiz;
            this.tmpSolvedTipLocal.x = j0.x + dx * k;
            this.tmpSolvedTipLocal.z = j0.z + dz * k;
          }
        }
      }
      this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, desiredPhi, maxSplayOverride);
    }
  }

  /** Helper: update a FingerChain's cached world joint coordinates after `solveFingerChain`. */
  private cacheChainWorldJoints(rig: HandRig, chain: FingerChain, scaleX: number): void {
    const j0 = chain.restPosAligned[0];
    chain.lastJ0World
      .set(j0.x * scaleX, j0.y * HAND_SCALE, j0.z * HAND_SCALE)
      .applyQuaternion(this.tmpPalmQuat)
      .add(rig.palmCenter);
    chain.lastJ1World
      .set(this.tmpJ1.x * scaleX, this.tmpJ1.y * HAND_SCALE, this.tmpJ1.z * HAND_SCALE)
      .applyQuaternion(this.tmpPalmQuat)
      .add(rig.palmCenter);
    chain.lastJ2World
      .set(this.tmpJ2.x * scaleX, this.tmpJ2.y * HAND_SCALE, this.tmpJ2.z * HAND_SCALE)
      .applyQuaternion(this.tmpPalmQuat)
      .add(rig.palmCenter);
    chain.lastTipWorld
      .set(this.tmpTip.x * scaleX, this.tmpTip.y * HAND_SCALE, this.tmpTip.z * HAND_SCALE)
      .applyQuaternion(this.tmpPalmQuat)
      .add(rig.palmCenter);
  }

  /**
   * Computes the exact world-X palm interval `[loX, hiX]` for which every active finger stays inside
   * its anatomical MCP splay cone (`ACTIVE_MAX_SPLAY_RAD[f] - 0.015`) and achievable 3D reach.
   */
  private computeSplayConeInterval(
    rig: HandRig,
    spreadX: number,
    yaw: number,
    palmZ: number,
    palmY = rig.palmCenter.y,
    zBias = 0,
  ): { loX: number; hiX: number } {
    let loX = -Infinity;
    let hiX = Infinity;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    for (let i = 0; i < rig.activeNotes.length; i++) {
      const n = rig.activeNotes[i];
      const f = n.finger;
      const chain = rig.chains[f - 1];
      if (!chain) continue;
      const spec = getCachedKeySpec(n.midi);
      const pc = ((n.midi % 12) + 12) % 12;
      const thumbCanGoDeep = pc === 0 || pc === 4 || pc === 5 || pc === 11;
      const strikeY = (spec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) - 0.06 + ACTIVE_TIP_Y_PAD[f];
      const keyFrontLim = spec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.055 : KEY_FRONT_Z - 0.05;
      const keyBackLim = spec.isBlack
        ? KEY_BACK_Z + 0.08
        : f === 1 && !thumbCanGoDeep
          ? BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.015
          : KEY_BACK_Z + 0.24;
      const strikeZ = spec.isBlack
        ? zBias < 0
          ? KEY_BACK_Z + BLACK_KEY_DEPTH * 0.24
          : zBias > 0 || f === 1
            ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.06
            : KEY_BACK_Z + BLACK_KEY_DEPTH * 0.52
        : zBias < 0
          ? f === 1 && !thumbCanGoDeep
            ? BLACK_KEY_FRONT_Z + 0.03
            : KEY_BACK_Z + 0.26
          : zBias > 0
            ? KEY_FRONT_Z - 0.07
            : KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
      const j0 = chain.restPosAligned[0];
      const j0xW = j0.x * HAND_SCALE * spreadX;
      const j0yW = j0.y * HAND_SCALE;
      const j0zW = j0.z * HAND_SCALE;
      const totalScene = (chain.lengths[0] + chain.lengths[1] + chain.lengths[2]) * HAND_SCALE;
      const dy = strikeY - (palmY + j0yW);
      const maxHoriz = Math.sqrt(Math.max(0.06, (totalScene * 0.94) * (totalScene * 0.94) - dy * dy));
      const j0zWorld = palmZ + j0zW * cosY - j0xW * sinY;
      const dzFront = Math.max(0.20, j0zWorld - keyFrontLim);
      const dzBack = Math.max(0.26, j0zWorld - keyBackLim);
      const dzNominal = THREE.MathUtils.clamp(j0zWorld - strikeZ, dzFront, Math.min(dzBack, maxHoriz * 0.94));
      const dzForLen = Math.min(dzNominal, maxHoriz * 0.90);
      const maxLatLen = Math.sqrt(Math.max(0.04, maxHoriz * maxHoriz - dzForLen * dzForLen));
      const splayCap = ACTIVE_MAX_SPLAY_RAD[f] - (spec.isBlack ? 0.025 : 0.042);
      const yawLo = Math.max(-1.26, chain.restYaw - splayCap);
      const yawHi = Math.min(1.26, chain.restYaw + splayCap);
      const minDx = Math.max(-maxLatLen, dzNominal * Math.tan(yawLo)) * spreadX;
      const maxDx = Math.min(maxLatLen, dzNominal * Math.tan(yawHi)) * spreadX;
      // Exact Three.js +Y yaw transform: worldX = palmX + localX * cosY + localZ * sinY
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

  /**
   * Computes the maximum palm Z that still lets every active finger reach inside its physical key
   * front edge (`KEY_FRONT_Z - 0.05` / `BLACK_KEY_FRONT_Z - 0.04`) without bone-length clamping or floating.
   */
  private computeMaxAllowedPalmZ(rig: HandRig): number {
    if (!rig.loaded || rig.activeNotes.length === 0) return Infinity;
    let maxZ = Infinity;
    const cosY = Math.cos(rig.currentYaw);
    const sinY = Math.sin(rig.currentYaw);
    for (let i = 0; i < rig.activeNotes.length; i++) {
      const n = rig.activeNotes[i];
      const f = n.finger;
      const ch = rig.chains[f - 1];
      if (!ch) continue;
      const spec = getCachedKeySpec(n.midi);
      const keyFrontLim = spec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.065 : KEY_FRONT_Z - 0.055;
      const strikeY = (spec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) - 0.06 + ACTIVE_TIP_Y_PAD[f];
      const j0 = ch.restPosAligned[0];
      const j0xLocal = j0.x * HAND_SCALE * rig.currentPalmSpreadX;
      const j0zLocal = j0.z * HAND_SCALE;
      const j0xW = rig.palmCenter.x + j0xLocal * cosY + j0zLocal * sinY;
      const j0yW = rig.palmCenter.y + j0.y * HAND_SCALE;
      const dx = (spec.x - j0xW) / rig.currentPalmSpreadX;
      const dy = strikeY - j0yW;
      const maxR = (ch.lengths[0] + ch.lengths[1] + ch.lengths[2]) * HAND_SCALE * 0.945;
      const maxDz = Math.sqrt(Math.max(0.04, maxR * maxR - dx * dx - dy * dy));
      const allowedZ = keyFrontLim - (j0zLocal * cosY - j0xLocal * sinY) + maxDz;
      if (allowedZ < maxZ) maxZ = allowedZ;
    }
    return maxZ;
  }

  /**
   * Computes the minimum palm Z that keeps every active finger's knuckle in front of the key back limit
   * (prevents Pass 4 Z stagger from pushing black/white keys behind KEY_BACK_Z).
   */
  private computeMinAllowedPalmZ(rig: HandRig, reachOnly = false): number {
    if (!rig.loaded || rig.activeNotes.length === 0) return KEY_BACK_Z + 0.85;
    let minZ = KEY_BACK_Z + 0.85;
    const cosY = Math.cos(rig.currentYaw);
    const sinY = Math.sin(rig.currentYaw);
    for (let i = 0; i < rig.activeNotes.length; i++) {
      const n = rig.activeNotes[i];
      const f = n.finger;
      const ch = rig.chains[f - 1];
      if (!ch) continue;
      const spec = getCachedKeySpec(n.midi);
      const pc = ((n.midi % 12) + 12) % 12;
      const thumbCanGoDeep = pc === 0 || pc === 4 || pc === 5 || pc === 11;
      const keyBackLim = spec.isBlack
        ? KEY_BACK_Z + 0.13
        : f === 1 && !thumbCanGoDeep
          ? BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.015
          : KEY_BACK_Z + 0.24;
      const strikeY = (spec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) - 0.06 + ACTIVE_TIP_Y_PAD[f];
      const j0 = ch.restPosAligned[0];
      const j0xLocal = j0.x * HAND_SCALE * rig.currentPalmSpreadX;
      const j0zLocal = j0.z * HAND_SCALE;
      const j0xW = rig.palmCenter.x + j0xLocal * cosY + j0zLocal * sinY;
      const dy = strikeY - (rig.palmCenter.y + j0.y * HAND_SCALE);
      const totalScene = (ch.lengths[0] + ch.lengths[1] + ch.lengths[2]) * HAND_SCALE;
      const minR = totalScene * (ch.isThumb ? 0.80 : 0.72);
      const minDzHard = spec.isBlack ? 0.36 : 0.28;
      const minDzReach = Math.max(minDzHard, Math.sqrt(Math.max(0.04, minR * minR - dy * dy)));
      let needDz = minDzReach;
      if (!reachOnly) {
        // Keep knuckle far enough back from keyBackLim that active finger never hits MCP splay ceiling
        const dxLocal = ((spec.x - j0xW) * cosY) / rig.currentPalmSpreadX;
        const splayCap = ACTIVE_MAX_SPLAY_RAD[f] - 0.025;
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

  /**
   * Computes the maximum palm Y height that still lets every active finger reach its pressed key
   * cleanly without exceeding 95% of its bone length (prevents active float and reach clamping).
   */
  private computeMaxSafePalmY(
    rig: HandRig,
    zBias = 0,
    notesOverride?: readonly NoteEvent[],
  ): number {
    const notes = notesOverride ?? rig.activeNotes;
    if (!rig.loaded || notes.length === 0) return WHITE_KEY_TOP_Y + 1.25;
    let maxY = WHITE_KEY_TOP_Y + 1.18;
    const cosY = Math.cos(rig.currentYaw);
    const sinY = Math.sin(rig.currentYaw);
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      const f = n.finger;
      const ch = rig.chains[f - 1];
      if (!ch) continue;
      const spec = getCachedKeySpec(n.midi);
      const pc = ((n.midi % 12) + 12) % 12;
      const thumbCanGoDeep = pc === 0 || pc === 4 || pc === 5 || pc === 11;
      const j0 = ch.restPosAligned[0];
      const j0x = rig.palmCenter.x + (j0.x * HAND_SCALE * rig.currentPalmSpreadX) * cosY + (j0.z * HAND_SCALE) * sinY;
      const j0z = rig.palmCenter.z - (j0.x * HAND_SCALE * rig.currentPalmSpreadX) * sinY + (j0.z * HAND_SCALE) * cosY;
      const keyFrontLim = spec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.075 : KEY_FRONT_Z - 0.05;
      const keyBackLim = spec.isBlack
        ? KEY_BACK_Z + 0.13
        : f === 1 && !thumbCanGoDeep
          ? BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.01
          : KEY_BACK_Z + 0.24;
      const nominalZ = spec.isBlack
        ? f === 1
          ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.07
          : KEY_BACK_Z + BLACK_KEY_DEPTH * 0.52
        : KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
      const estZ =
        zBias < 0
          ? Math.max(keyBackLim, Math.min(keyFrontLim, j0z - 0.48))
          : zBias > 0
            ? Math.max(keyBackLim, Math.min(keyFrontLim, keyFrontLim - 0.04))
            : THREE.MathUtils.clamp(nominalZ, keyBackLim, keyFrontLim);
      const dWx = spec.x - j0x;
      const dWz = estZ - j0z;
      const dx = (dWx * cosY - dWz * sinY) / rig.currentPalmSpreadX;
      const dz = dWx * sinY + dWz * cosY;
      const horizSq = dx * dx + dz * dz;
      const maxR = (ch.lengths[0] + ch.lengths[1] + ch.lengths[2]) * HAND_SCALE * 0.945;
      const baseStrikeY = (spec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) - 0.085;
      if (horizSq >= maxR * maxR - 0.01) {
        maxY = Math.min(maxY, WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET);
      } else {
        const allowDy = Math.sqrt(maxR * maxR - horizSq);
        const capY = baseStrikeY + ACTIVE_TIP_Y_PAD[f] + allowDy - j0.y * HAND_SCALE;
        if (capY < maxY) maxY = capY;
      }
    }
    return Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, maxY);
  }

  /**
   * Positions palm X, Z, spreadX (<= MAX_PALM_SPREAD_X), and subtle wrist yaw (<= +/-14 deg) so every
   * active finger sits comfortably inside its anatomical splay cone and key-depth reach.
   */
  private refineActivePalmForSplayCones(rig: HandRig): void {
    if (!rig.loaded || rig.chains.length < 5 || rig.activeNotes.length === 0) return;
    let spread = rig.currentPalmSpreadX;
    let yaw = rig.currentYaw;
    let cone = this.computeSplayConeInterval(rig, spread, yaw, rig.palmCenter.z, rig.palmCenter.y);
    if (cone.loX > cone.hiX && spread < MAX_PALM_SPREAD_X) {
      const widened = this.computeSplayConeInterval(rig, MAX_PALM_SPREAD_X, yaw, rig.palmCenter.z, rig.palmCenter.y);
      if (widened.loX - widened.hiX < cone.loX - cone.hiX) {
        spread = MAX_PALM_SPREAD_X;
        cone = widened;
      }
    }
    if (cone.loX > cone.hiX) {
      let bestGap = cone.loX - cone.hiX;
      let bestYaw = yaw;
      let bestCone = cone;
      const yawStep = 0.02;
      for (let k = -12; k <= 12; k++) {
        const candYaw = k * yawStep;
        const c = this.computeSplayConeInterval(rig, spread, candYaw, rig.palmCenter.z, rig.palmCenter.y);
        const gap = Math.max(0, c.loX - c.hiX);
        if (gap < bestGap - 1e-4 || (gap <= 1e-4 && bestGap <= 1e-4 && Math.abs(candYaw - yaw) < Math.abs(bestYaw - yaw))) {
          bestGap = gap;
          bestYaw = candYaw;
          bestCone = c;
        }
      }
      // Continuously bisect toward input yaw so transitions across the feasibility boundary never snap
      if (bestGap <= 1e-4 && Math.abs(bestYaw - yaw) > 1e-4) {
        let loY = yaw;
        let hiY = bestYaw;
        for (let b = 0; b < 6; b++) {
          const midY = 0.5 * (loY + hiY);
          const cm = this.computeSplayConeInterval(rig, spread, midY, rig.palmCenter.z, rig.palmCenter.y);
          if (cm.loX <= cm.hiX) {
            hiY = midY;
            bestYaw = midY;
            bestCone = cm;
          } else {
            loY = midY;
          }
        }
      }
      yaw = bestYaw;
      cone = bestCone;
    }
    rig.currentPalmSpreadX = spread;
    rig.currentYaw = yaw;
    if (cone.loX <= cone.hiX) {
      rig.palmCenter.x = THREE.MathUtils.clamp(rig.palmCenter.x, cone.loX, cone.hiX);
    } else {
      rig.palmCenter.x = 0.5 * (cone.loX + cone.hiX);
    }
    // Pull palmZ forward if any active finger (especially stretched thumb) would exit keyFrontLimit or float
    const maxZ = this.computeMaxAllowedPalmZ(rig);
    if (rig.palmCenter.z > maxZ) {
      rig.palmCenter.z = maxZ;
      // Re-clamp palm X at the updated palmZ
      const cone2 = this.computeSplayConeInterval(rig, rig.currentPalmSpreadX, rig.currentYaw, rig.palmCenter.z, rig.palmCenter.y);
      if (cone2.loX <= cone2.hiX) {
        rig.palmCenter.x = THREE.MathUtils.clamp(rig.palmCenter.x, cone2.loX, cone2.hiX);
      }
    }
    // Never let Pass 2 vertical lift exceed the shortest active finger's physical downward reach (prevents active float)
    const maxSafeY = this.computeMaxSafePalmY(rig, 0);
    if (rig.palmCenter.y > maxSafeY) {
      rig.palmCenter.y = maxSafeY;
    }
  }

  /**
   * Refines an active white-key finger when its solved tip/j2/j1 grazes an adjacent black-key wall:
   * centers tip & j2 cleanly in the alley, avoids pushing into opposite walls, and adjusts depth so
   * j2 either clears BLACK_KEY_FRONT_Z or aligns vertically above tip (theta2 ~ -90 deg -> j2.x === tip.x).
   */
  private refineActiveWhiteKeyAlley(
    rig: HandRig,
    chain: FingerChain,
    scaleX: number,
    invScaleX: number,
    desiredPhi: number,
    allowApronJump = true,
  ): void {
    if (!chain.isActive || chain.lastIsBlack || chain.lastActiveMidi === null) return;
    const f = chain.finger;
    const rX = SIDE_CLIP_RX[f];
    const rZ = SIDE_CLIP_RZ[f];
    const specX = chain.lastKeyX;
    const maxShiftX = WHITE_KEY_PITCH * 0.25;

    let targetX = chain.lastTipWorld.x;
    const targetY = chain.lastStrikeY + ACTIVE_TIP_Y_PAD[f];
    let targetZ = chain.lastTipWorld.z;

    const solveAt = (tx: number, tz: number) => {
      this.tmpVecB.set(tx, targetY, tz);
      this.tmpSolvedTipLocal
        .copy(this.tmpVecB)
        .sub(rig.palmCenter)
        .applyQuaternion(this.tmpInvPalmQuat);
      this.tmpSolvedTipLocal.x *= invScaleX;
      this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
      this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
      this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, desiredPhi);
      this.cacheChainWorldJoints(rig, chain, scaleX);
      chain.lastKeyZ = chain.lastTipWorld.z;
    };

    const measureAll = () => {
      const hitT = measureBlackKeySidePen(chain.lastTipWorld.x, chain.lastTipWorld.y, chain.lastTipWorld.z, rX, FINGER_TIP_SKIN_RADIUS[f] * 0.85, rZ, this.tmpSidePenT);
      const hit2 = measureBlackKeySidePen(chain.lastJ2World.x, chain.lastJ2World.y, chain.lastJ2World.z, rX, FINGER_J2_SKIN_RADIUS[f] * 0.85, rZ * 0.85, this.tmpSidePen2);
      const hit1 = measureBlackKeySidePen(chain.lastJ1World.x, chain.lastJ1World.y, chain.lastJ1World.z, rX * 1.1, FINGER_J1_SKIN_RADIUS[f] * 0.85, rZ * 0.85, this.tmpSidePen1);
      const valid =
        Math.abs(chain.lastTipWorld.x - specX) <= WHITE_KEY_PITCH * 0.27 &&
        Math.abs(chain.lastTipWorld.y - targetY) <= 0.015 &&
        chain.lastTipWorld.z >= KEY_BACK_Z + 0.14 &&
        chain.lastTipWorld.z <= KEY_FRONT_Z - 0.03;
      return { hitT, hit2, hit1, worstPen: valid ? Math.max(hitT.pen, hit2.pen, hit1.pen) : 9.9 };
    };

    let cur = measureAll();
    if (cur.worstPen <= 0.0114) return;

    let bestPen = cur.worstPen;
    let bestX = targetX;
    let bestZ = targetZ;

    // Fine depth sweep preserving targetX (including semitonePushX); skips front apron jump when Pass 4 requires deep zBias
    const candZs: number[] = [];
    if (allowApronJump) {
      if (f === 1) candZs.push(BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.02);
      candZs.push(
        BLACK_KEY_FRONT_Z + rZ + 0.015,
        BLACK_KEY_FRONT_Z + rZ + 0.06,
        WHITE_APRON_MIN_Z + 0.05,
      );
    }
    const maxFwdZ = allowApronJump ? KEY_FRONT_Z - 0.05 : BLACK_KEY_FRONT_Z + 0.04;
    candZs.push(
      targetZ,
      Math.min(maxFwdZ, targetZ + 0.06),
      Math.min(maxFwdZ, targetZ + 0.14),
      Math.min(maxFwdZ, targetZ + 0.22),
      Math.min(maxFwdZ, targetZ + 0.30),
      Math.min(maxFwdZ, targetZ + 0.38),
      Math.max(KEY_BACK_Z + 0.24, targetZ - 0.03),
      Math.max(KEY_BACK_Z + 0.24, targetZ - 0.07),
      Math.max(KEY_BACK_Z + 0.24, targetZ - 0.12),
      Math.max(KEY_BACK_Z + 0.24, targetZ - 0.18),
      Math.max(KEY_BACK_Z + 0.24, targetZ - 0.25),
      Math.max(KEY_BACK_Z + 0.24, targetZ - 0.33),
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
            errX = alleyCenter - 0.5 * (chain.lastTipWorld.x + chain.lastJ2World.x);
          } else if (hit2.pen > hitT.pen) {
            errX = alleyCenter - chain.lastJ2World.x;
          } else {
            errX = alleyCenter - chain.lastTipWorld.x;
          }
          if (sub >= 2) errX *= 0.65;
        } else {
          const refHit = hit2.pen >= hitT.pen && hit2.pen >= hit1.pen ? hit2 : hitT.pen >= hit1.pen ? hitT : hit1;
          const refX = hit2.pen >= hitT.pen && hit2.pen >= hit1.pen ? chain.lastJ2World.x : hitT.pen >= hit1.pen ? chain.lastTipWorld.x : chain.lastJ1World.x;
          errX = refHit.targetX - refX;
        }
        if (Math.abs(errX) < 1e-4) break;
        xTry = THREE.MathUtils.clamp(xTry + errX, specX - maxShiftX, specX + maxShiftX);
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
          const x = specX + fraction * maxShiftX;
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

  /**
   * Inter-finger lateral order, anti-crowding, 3D capsule clearance & opposite-hand idle avoidance.
   * Active fingers stay fixed on their pressed keys; idle fingers yield smoothly laterally (within
   * anatomical MCP splay limits) and vertically when needed so fingers never cross or stack on one key.
   */
  private enforceInterFingerSeparation(
    rig: HandRig,
    otherRig: HandRig | null,
    scaleX: number,
    invScaleX: number,
    idleMargins: number[],
    desiredPhis: number[],
  ): void {
    const sign = rig.sign;
    const isTrueCrossing =
      !!otherRig &&
      rig.hasActive &&
      otherRig.hasActive &&
      (sign === -1
        ? rig.activeMeanX > otherRig.activeMeanX + CROSSING_TRIGGER_GAP_X
        : otherRig.activeMeanX > rig.activeMeanX + CROSSING_TRIGGER_GAP_X);

    // Opposite-hand X boundary that idle inner fingers must stay clear of (when not crossing vertically).
    // Uses strictly Stage A smooth palm state (no cross-frame lastTipWorld reads) so left/right never oscillate.
    let oppBoundX = sign === -1 ? Infinity : -Infinity;
    if (otherRig && !otherRig.lastMuted && !isTrueCrossing) {
      const palmEdge = otherRig.smoothPalmCenter.x + sign * 0.76 * otherRig.smoothPalmSpreadX;
      const midBound = 0.5 * (rig.smoothPalmCenter.x + otherRig.smoothPalmCenter.x) + sign * 0.12;
      const baseBound = sign === -1 ? Math.min(palmEdge, midBound) : Math.max(palmEdge, midBound);
      if (otherRig.hasActive) {
        let extX = sign === -1 ? Infinity : -Infinity;
        for (const n of otherRig.activeNotes) {
          const kx = getCachedKeySpec(n.midi).x;
          if (sign === -1 ? kx < extX : kx > extX) extX = kx;
        }
        oppBoundX = sign === -1 ? Math.min(extX - 0.44, baseBound) : Math.max(extX + 0.44, baseBound);
      } else {
        oppBoundX = baseBound;
      }
    }

    let iterChanged = false;
    const resolveIdleToWorld = (chain: FingerChain, worldTarget: THREE.Vector3, maxSplay: number) => {
      iterChanged = true;
      const idx = chain.finger - 1;
      let loBound = -Infinity;
      let hiBound = Infinity;
      const startK = chain.finger === 1 ? 0 : rig.hasCrossover ? 1 : 0;
      for (let k = idx - 1; k >= startK; k--) {
        if (rig.chains[k].isActive) {
          const bx = rig.chains[k].lastTipWorld.x + sign * 0.05;
          if (sign === 1) loBound = Math.max(loBound, bx);
          else hiBound = Math.min(hiBound, bx);
          break;
        }
      }
      for (let k = idx + 1; k < 5; k++) {
        if (rig.chains[k].isActive) {
          if (chain.finger === 1 && rig.hasCrossover) break;
          const thumbTight =
            chain.finger === 1 &&
            !chain.isActive &&
            Number.isFinite(oppBoundX) &&
            (rig.chains[k].lastTipWorld.x - oppBoundX) * sign < MIN_ADJ_TIP_GAP_X + 0.02;
          const bx = rig.chains[k].lastTipWorld.x - sign * (thumbTight ? 0.02 : 0.05);
          if (sign === 1) hiBound = Math.min(hiBound, bx);
          else loBound = Math.max(loBound, bx);
          break;
        }
      }
      if (loBound <= hiBound) {
        worldTarget.x = THREE.MathUtils.clamp(worldTarget.x, loBound, hiBound);
      } else if (Number.isFinite(loBound) && Number.isFinite(hiBound)) {
        worldTarget.x = 0.5 * (loBound + hiBound);
      }
      if (chain.isThumb && !chain.isActive) {
        const maxThumbSpan = WHITE_KEY_PITCH * 4.05;
        worldTarget.x = THREE.MathUtils.clamp(
          worldTarget.x,
          rig.palmCenter.x - maxThumbSpan,
          rig.palmCenter.x + maxThumbSpan,
        );
        maxSplay = Math.min(maxSplay, THREE.MathUtils.degToRad(32));
      }

      this.tmpSolvedTipLocal
        .copy(worldTarget)
        .sub(rig.palmCenter)
        .applyQuaternion(this.tmpInvPalmQuat);
      this.tmpSolvedTipLocal.x *= invScaleX;
      this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
      this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
      this.liftIdleTipLocalAboveKeys(rig, chain.finger, this.tmpSolvedTipLocal, scaleX, invScaleX, idleMargins[idx]);
      this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, desiredPhis[idx], maxSplay);
      this.applyIdleFingerClearance(rig, chain, desiredPhis[idx], scaleX, invScaleX, idleMargins[idx], maxSplay);
      this.cacheChainWorldJoints(rig, chain, scaleX);
    };

    // Pre-identify sandwiched idle fingers so later lateral sweeps never push them off their midpoint onto a neighbor's key
    const sandwiched = this.tmpSandwiched;
    sandwiched[0] = 0;
    sandwiched[1] = 0;
    sandwiched[2] = 0;
    sandwiched[3] = 0;
    sandwiched[4] = 0;
    for (let f = 2; f <= 4; f++) {
      const idx = f - 1;
      if (rig.chains[idx].isActive) continue;
      let loIdx = -1;
      for (let k = idx - 1; k >= (rig.hasCrossover ? 1 : 0); k--) {
        if (rig.chains[k].isActive) { loIdx = k; break; }
      }
      let hiIdx = -1;
      for (let k = idx + 1; k < 5; k++) {
        if (rig.chains[k].isActive) { hiIdx = k; break; }
      }
      if (loIdx >= 0 && hiIdx >= 0) {
        const slots = hiIdx - loIdx;
        const totalGap = (rig.chains[hiIdx].lastTipWorld.x - rig.chains[loIdx].lastTipWorld.x) * sign;
        if (totalGap < slots * (MIN_ADJ_TIP_GAP_X + 0.03)) {
          sandwiched[idx] = 1;
        }
      }
    }

    for (let iter = 0; iter < 5; iter++) {
      iterChanged = false;
      // 1. Opposite-hand idle finger avoidance FIRST (bounded so it never crowds any outer neighbor)
      if (Number.isFinite(oppBoundX)) {
        for (let i = 0; i < 5; i++) {
          const ch = rig.chains[i];
          if (ch.isActive || sandwiched[i]) continue;
          const overTip = (ch.lastTipWorld.x - oppBoundX) * (-sign);
          const overJ2 = (ch.lastJ2World.x - oppBoundX) * (-sign);
          const over = Math.max(overTip, overJ2);
          if (over > 0) {
            const ramp = THREE.MathUtils.smoothstep(over, 0, 0.04);
            this.tmpVecB.copy(ch.lastTipWorld);
            const outerNeighbor = i < 4 ? rig.chains[i + 1] : null;
            const oppAvail = outerNeighbor ? (outerNeighbor.lastTipWorld.x - oppBoundX) * sign : Infinity;
            const thumbSqueezed = ch.isThumb && outerNeighbor !== null && oppAvail < MIN_ADJ_TIP_GAP_X + 0.02;
            const adjMargin = thumbSqueezed
              ? Math.max(0.025, oppAvail)
              : MIN_ADJ_TIP_GAP_X + 0.02;
            const maxOutX = outerNeighbor
              ? outerNeighbor.lastTipWorld.x - sign * adjMargin
              : sign * 1e6;
            const wantX = this.tmpVecB.x + sign * (over + 0.04 * ramp);
            const clampedX = sign === 1 ? Math.min(wantX, maxOutX) : Math.max(wantX, maxOutX);
            const blocked = Math.abs(wantX - clampedX) > 1e-3;
            this.tmpVecB.x = clampedX;
            if (thumbSqueezed && outerNeighbor) {
              this.tmpVecB.z = Math.max(
                this.tmpVecB.z + Math.min(0.22, over * 0.55 + 0.10 * ramp),
                outerNeighbor.lastTipWorld.z + 0.44 * ramp,
              );
              this.tmpVecB.y += Math.min(0.18, over * 0.35 + (blocked ? 0.08 * ramp : 0));
            } else {
              this.tmpVecB.z += Math.min(0.14, over * 0.45 + (blocked ? 0.06 * ramp : 0));
              this.tmpVecB.y +=
                Math.min(0.24, over * 0.65 + (blocked ? 0.14 * ramp : 0)) +
                (iter === 0 && ch.isThumb && otherRig?.hasActive ? 0.08 * ramp : 0);
            }
            resolveIdleToWorld(ch, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[ch.finger] - 0.02);
          }
        }
      }

      // 2. Sandwiched idle finger rule: center strictly between two tight active neighbors & stagger height
      for (let f = 2; f <= 4; f++) {
        const cM = rig.chains[f - 1];
        if (cM.isActive) continue;
        let loIdx = -1;
        for (let k = f - 2; k >= (rig.hasCrossover ? 1 : 0); k--) {
          if (rig.chains[k].isActive) { loIdx = k; break; }
        }
        let hiIdx = -1;
        for (let k = f; k < 5; k++) {
          if (rig.chains[k].isActive) { hiIdx = k; break; }
        }
        if (loIdx >= 0 && hiIdx >= 0) {
          const cLo = rig.chains[loIdx];
          const cHi = rig.chains[hiIdx];
          const slots = hiIdx - loIdx;
          const totalGap = (cHi.lastTipWorld.x - cLo.lastTipWorld.x) * sign;
          if (totalGap < slots * (MIN_ADJ_TIP_GAP_X + 0.02)) {
            const relIdx = f - 1 - loIdx;
            const frac = slots === 3 ? (relIdx === 1 ? 0.28 : 0.58) : relIdx / slots;
            this.tmpVecB.copy(cM.lastTipWorld);
            this.tmpVecB.x = cLo.lastTipWorld.x + (cHi.lastTipWorld.x - cLo.lastTipWorld.x) * frac;
            if (slots >= 3) {
              // 2+ idle fingers sharing a tight gap: put longer finger (f3) forward & low, shorter (f2/f4) curled & high
              const extendForward = f === 3 || (f === 2 && hiIdx === 4);
              if (extendForward) {
                const surfLow = getKeySurfaceHeightAt(
                  this.tmpVecB.x,
                  Math.min(cLo.lastTipWorld.z, cHi.lastTipWorld.z) - 0.18,
                  FINGER_FOOTPRINT_RX[cM.finger],
                  FINGER_FOOTPRINT_RZ[cM.finger],
                );
                this.tmpVecB.y = Math.max(
                  (surfLow > 0 ? surfLow : WHITE_KEY_TOP_Y) + FINGER_TIP_SKIN_RADIUS[cM.finger] + 0.04,
                  Math.min(cLo.lastTipWorld.y, cHi.lastTipWorld.y) + 0.24,
                );
                this.tmpVecB.z = Math.min(cLo.lastTipWorld.z, cHi.lastTipWorld.z) - 0.22;
              } else {
                this.tmpVecB.y = Math.max(cLo.lastTipWorld.y, cHi.lastTipWorld.y) + 0.44;
                this.tmpVecB.z = Math.max(cLo.lastTipWorld.z, cHi.lastTipWorld.z) + 0.14;
              }
            } else {
              this.tmpVecB.y = Math.max(this.tmpVecB.y, Math.max(cLo.lastTipWorld.y, cHi.lastTipWorld.y) + 0.36);
              this.tmpVecB.z = Math.min(cLo.lastTipWorld.z, cHi.lastTipWorld.z) - 0.10;
            }
            resolveIdleToWorld(cM, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cM.finger] - 0.02);
          }
        }
      }

      // 3. Non-thumb monotonic X order (2 < 3 < 4 < 5 along sign) & anti-crowding (both sweeps)
      for (let f = 2; f <= 4; f++) {
        const cA = rig.chains[f - 1];
        const cB = rig.chains[f];
        if (sandwiched[f - 1] || sandwiched[f]) continue;
        const tipGap = (cB.lastTipWorld.x - cA.lastTipWorld.x) * sign;
        const j2Gap = (cB.lastJ2World.x - cA.lastJ2World.x) * sign;
        const j1Gap = (cB.lastJ1World.x - cA.lastJ1World.x) * sign;
        const minTipNeed = Math.max(MIN_ADJ_TIP_GAP_X, PHALANX_CAPSULE_R[cA.finger][2] + PHALANX_CAPSULE_R[cB.finger][2] + 0.020);
        const minJ2Need = PHALANX_CAPSULE_R[cA.finger][1] + PHALANX_CAPSULE_R[cB.finger][1] + 0.016;
        const maxDef = Math.max(minTipNeed - tipGap, (minJ2Need - j2Gap) * 1.15, (0.06 - j1Gap) * 1.3);
        if (maxDef <= 1e-4) continue;

        const defRamp = THREE.MathUtils.smoothstep(maxDef, 0, 0.03);
        const liftT = THREE.MathUtils.smoothstep(minTipNeed * 0.90 - tipGap, 0, minTipNeed * 0.20);
        if (cA.isActive && !cB.isActive) {
          this.tmpVecB.copy(cB.lastTipWorld);
          this.tmpVecB.x += sign * (maxDef + 0.025 * defRamp);
          if (liftT > 0) this.tmpVecB.y = Math.max(this.tmpVecB.y, cA.lastTipWorld.y + 0.24 * liftT);
          resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
        } else if (!cA.isActive && cB.isActive) {
          this.tmpVecB.copy(cA.lastTipWorld);
          this.tmpVecB.x -= sign * (maxDef + 0.025 * defRamp);
          if (liftT > 0) this.tmpVecB.y = Math.max(this.tmpVecB.y, cB.lastTipWorld.y + 0.24 * liftT);
          resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
        } else if (!cA.isActive && !cB.isActive) {
          const half = maxDef * 0.55 + 0.010 * defRamp;
          this.tmpVecB.copy(cA.lastTipWorld);
          this.tmpVecB.x -= sign * half;
          resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
          this.tmpVecB.copy(cB.lastTipWorld);
          this.tmpVecB.x += sign * half;
          resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
        }
      }

      for (let f = 4; f >= 2; f--) {
        const cA = rig.chains[f - 1];
        const cB = rig.chains[f];
        if (sandwiched[f - 1] || sandwiched[f]) continue;
        const tipGap = (cB.lastTipWorld.x - cA.lastTipWorld.x) * sign;
        const j2Gap = (cB.lastJ2World.x - cA.lastJ2World.x) * sign;
        const minTipNeed = Math.max(MIN_ADJ_TIP_GAP_X, PHALANX_CAPSULE_R[cA.finger][2] + PHALANX_CAPSULE_R[cB.finger][2] + 0.020);
        const minJ2Need = PHALANX_CAPSULE_R[cA.finger][1] + PHALANX_CAPSULE_R[cB.finger][1] + 0.016;
        const maxDef = Math.max(minTipNeed - tipGap, (minJ2Need - j2Gap) * 1.15);
        if (maxDef <= 1e-4) continue;
        const defRamp = THREE.MathUtils.smoothstep(maxDef, 0, 0.03);
        const liftT = THREE.MathUtils.smoothstep(minTipNeed * 0.90 - tipGap, 0, minTipNeed * 0.20);
        if (!cA.isActive && cB.isActive) {
          this.tmpVecB.copy(cA.lastTipWorld);
          this.tmpVecB.x -= sign * (maxDef + 0.025 * defRamp);
          if (liftT > 0) this.tmpVecB.y = Math.max(this.tmpVecB.y, cB.lastTipWorld.y + 0.24 * liftT);
          resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
        } else if (cA.isActive && !cB.isActive) {
          this.tmpVecB.copy(cB.lastTipWorld);
          this.tmpVecB.x += sign * (maxDef + 0.025 * defRamp);
          if (liftT > 0) this.tmpVecB.y = Math.max(this.tmpVecB.y, cA.lastTipWorld.y + 0.24 * liftT);
          resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
        } else if (!cA.isActive && !cB.isActive) {
          const half = maxDef * 0.55 + 0.010 * defRamp;
          this.tmpVecB.copy(cA.lastTipWorld);
          this.tmpVecB.x -= sign * half;
          resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
          this.tmpVecB.copy(cB.lastTipWorld);
          this.tmpVecB.x += sign * half;
          resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
        }
      }

      // 4. Thumb (1) vs fingers 2..5 non-crossing AFTER backward sweep so f2 is never pushed across f1
      const c1 = rig.chains[0];
      if (!rig.hasCrossover) {
        for (let k = 1; k < 5; k++) {
          const ck = rig.chains[k];
          const tGap = (ck.lastTipWorld.x - c1.lastTipWorld.x) * sign;
          const j2Gap = (ck.lastJ2World.x - c1.lastJ2World.x) * sign;
          const baseNeed1k = k === 1
            ? Math.max(MIN_ADJ_TIP_GAP_X, PHALANX_CAPSULE_R[1][2] + PHALANX_CAPSULE_R[2][2] + 0.024)
            : 0.08;
          const oppAvail1k = !c1.isActive && k === 1 && Number.isFinite(oppBoundX)
            ? (ck.lastTipWorld.x - oppBoundX) * sign
            : Infinity;
          const need1k = oppAvail1k < baseNeed1k ? Math.max(0.025, oppAvail1k) : baseNeed1k;
          const j2Need1k = k === 1 ? (oppAvail1k < 0.20 ? Math.max(0.025, oppAvail1k) : 0.20) : 0.06;
          const def1k = Math.max(need1k - tGap, j2Need1k - j2Gap);
          if (def1k <= 1e-4) continue;
          const ramp1k = THREE.MathUtils.smoothstep(def1k, 0, 0.03);
          if (!c1.isActive) {
            this.tmpVecB.copy(c1.lastTipWorld);
            this.tmpVecB.x -= sign * (def1k + 0.03 * ramp1k);
            this.tmpVecB.z += 0.05 * ramp1k;
            if (j2Gap < 0) {
              const j2Ramp = THREE.MathUtils.smoothstep(-j2Gap, 0, 0.03);
              this.tmpVecB.y = Math.max(this.tmpVecB.y, ck.lastTipWorld.y + 0.20 * j2Ramp);
            }
            resolveIdleToWorld(c1, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.04);
            // If both thumb and neighbor k are idle and j2 still overlaps after thumb clamped, nudge & lift k
            if (!ck.isActive && (ck.lastJ2World.x - c1.lastJ2World.x) * sign < 0.04) {
              const remJ2 = 0.06 - (ck.lastJ2World.x - c1.lastJ2World.x) * sign;
              this.tmpVecB.copy(ck.lastTipWorld);
              this.tmpVecB.x += sign * remJ2;
              this.tmpVecB.y = Math.max(this.tmpVecB.y, c1.lastTipWorld.y + 0.22);
              resolveIdleToWorld(ck, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[ck.finger] - 0.02);
            }
          } else if (!ck.isActive) {
            this.tmpVecB.copy(ck.lastTipWorld);
            const outerLim = k < 4 && rig.chains[k + 1].isActive
              ? rig.chains[k + 1].lastTipWorld.x - sign * 0.04
              : sign * 1e6;
            const wantX = this.tmpVecB.x + sign * (def1k + 0.03 * ramp1k);
            this.tmpVecB.x = sign === 1 ? Math.min(wantX, outerLim) : Math.max(wantX, outerLim);
            this.tmpVecB.y = Math.max(this.tmpVecB.y, c1.lastTipWorld.y + 0.25 * ramp1k);
            resolveIdleToWorld(ck, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[ck.finger] - 0.02);
          }
        }
      } else if (!c1.isActive && !rig.chains[1].isActive) {
        // During thumb-under crossover, lift idle index finger cleanly over thumb so j2 stays above thumb tip
        const c2 = rig.chains[1];
        const j2Gap = (c2.lastJ2World.x - c1.lastJ2World.x) * sign;
        if (j2Gap < -0.015 && c2.lastJ2World.y - c1.lastTipWorld.y < 0.06) {
          this.tmpVecB.copy(c2.lastTipWorld);
          this.tmpVecB.y = Math.max(this.tmpVecB.y, c1.lastTipWorld.y + 0.20);
          resolveIdleToWorld(c2, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[2] - 0.02);
        }
      }

      // 5. All-pairs 3D phalanx capsule separation (including s0 distal half vs s1/s2) & anti-crowding lift
      for (let i = 0; i < 5; i++) {
        for (let j = i + 1; j < 5; j++) {
          const cA = rig.chains[i];
          const cB = rig.chains[j];
          if (cA.isActive && cB.isActive) continue;
          const rA = PHALANX_CAPSULE_R[cA.finger];
          const rB = PHALANX_CAPSULE_R[cB.finger];
          const adj = j === i + 1;
          const d11 = segSegDist3D(cA.lastJ1World, cA.lastJ2World, cB.lastJ1World, cB.lastJ2World);
          const d22 = segSegDist3D(cA.lastJ2World, cA.lastTipWorld, cB.lastJ2World, cB.lastTipWorld);
          const d12 = segSegDist3D(cA.lastJ1World, cA.lastJ2World, cB.lastJ2World, cB.lastTipWorld);
          const d21 = segSegDist3D(cA.lastJ2World, cA.lastTipWorld, cB.lastJ1World, cB.lastJ2World);
          let pen = Math.max(
            rA[1] + rB[1] + 0.014 - d11,
            rA[2] + rB[2] + 0.014 - d22,
            rA[1] + rB[2] + 0.014 - d12,
            rA[2] + rB[1] + 0.014 - d21,
          );
          this.tmpVecA.lerpVectors(cB.lastJ0World, cB.lastJ1World, adj ? 0.45 : 0.0);
          const d10 = segSegDist3D(cA.lastJ1World, cA.lastJ2World, this.tmpVecA, cB.lastJ1World);
          const d20 = segSegDist3D(cA.lastJ2World, cA.lastTipWorld, this.tmpVecA, cB.lastJ1World);
          pen = Math.max(pen, rA[1] + rB[0] + 0.014 - d10, rA[2] + rB[0] + 0.014 - d20);
          if (!(cA.finger === 1 && cB.finger === 2)) {
            this.tmpVecA.lerpVectors(cA.lastJ0World, cA.lastJ1World, adj ? 0.45 : 0.0);
            const d01 = segSegDist3D(this.tmpVecA, cA.lastJ1World, cB.lastJ1World, cB.lastJ2World);
            const d02 = segSegDist3D(this.tmpVecA, cA.lastJ1World, cB.lastJ2World, cB.lastTipWorld);
            pen = Math.max(pen, rA[0] + rB[1] + 0.014 - d01, rA[0] + rB[2] + 0.014 - d02);
          }
          const tipDx = Math.abs(cB.lastTipWorld.x - cA.lastTipWorld.x);
          const tipDy = Math.abs(cB.lastTipWorld.y - cA.lastTipWorld.y);
          const tipDz = Math.abs(cB.lastTipWorld.z - cA.lastTipWorld.z);
          const crowdT =
            THREE.MathUtils.smoothstep(WHITE_KEY_PITCH * 0.60 - tipDx, 0, 0.04) *
            THREE.MathUtils.smoothstep(0.24 - tipDy, 0, 0.04) *
            THREE.MathUtils.smoothstep(0.38 - tipDz, 0, 0.05);
          if (pen <= 1e-4 && crowdT <= 1e-4) continue;

          const penRamp = THREE.MathUtils.smoothstep(pen, 0, 0.025);
          const sepT = Math.max(penRamp, crowdT);
          const liftY = Math.max(pen > 0 ? pen + 0.08 * penRamp : 0, crowdT * Math.max(0, 0.26 - tipDy + 0.02));
          if (cA.finger === 1 && !cA.isActive && pen > 0) {
            this.tmpVecB.copy(cA.lastTipWorld);
            const candX = this.tmpVecB.x - sign * (pen + 0.045 * penRamp);
            const crossesOpp = Number.isFinite(oppBoundX) && (candX - oppBoundX) * (-sign) > 0;
            if (crossesOpp) {
              this.tmpVecB.x = sign === -1 ? Math.min(this.tmpVecB.x, oppBoundX) : Math.max(this.tmpVecB.x, oppBoundX);
              this.tmpVecB.z += pen + 0.16 * penRamp;
              this.tmpVecB.y += pen + 0.14 * penRamp;
            } else {
              this.tmpVecB.x = candX;
              this.tmpVecB.z += 0.04 * penRamp;
            }
            resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.04);
          } else if (!cA.isActive && !cB.isActive) {
            // Preserve existing Z/Y separation polarity (push further apart laterally & vertically without tucking tip into neighbor's s0)
            const aIsForward = cA.lastTipWorld.z <= cB.lastTipWorld.z;
            const fwdCh = aIsForward ? cA : cB;
            const bckCh = aIsForward ? cB : cA;
            const fwdIdx = aIsForward ? i : j;
            const bckIdx = aIsForward ? j : i;
            const latStep = pen > 0 ? pen + 0.034 * penRamp : 0.022 * crowdT;
            const hitProx = rA[2] + rB[0] + 0.014 - d20 > 0 || rA[1] + rB[0] + 0.014 - d10 > 0;
            this.tmpVecB.copy(fwdCh.lastTipWorld);
            if (!sandwiched[fwdIdx]) this.tmpVecB.x += sign * (aIsForward ? -1 : 1) * latStep;
            this.tmpVecB.z -= 0.12 * sepT;
            resolveIdleToWorld(fwdCh, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[fwdCh.finger] - 0.02);
            this.tmpVecB.copy(bckCh.lastTipWorld);
            if (!sandwiched[bckIdx]) this.tmpVecB.x += sign * (aIsForward ? 1 : -1) * latStep;
            this.tmpVecB.y = Math.max(this.tmpVecB.y + liftY, fwdCh.lastTipWorld.y + 0.25 * sepT);
            if (!hitProx) this.tmpVecB.z += 0.08 * sepT;
            resolveIdleToWorld(bckCh, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[bckCh.finger] - 0.02);
            // Enforce monotonic X order between two sandwiched idle fingers
            if (sandwiched[i] && sandwiched[j] && (cB.lastTipWorld.x - cA.lastTipWorld.x) * sign < 0.03) {
              const midX = 0.5 * (cA.lastTipWorld.x + cB.lastTipWorld.x);
              this.tmpVecB.copy(cA.lastTipWorld);
              this.tmpVecB.x = midX - sign * 0.03;
              resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
              this.tmpVecB.copy(cB.lastTipWorld);
              this.tmpVecB.x = midX + sign * 0.03;
              resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
            }
          } else if (!cB.isActive) {
            this.tmpVecB.copy(cB.lastTipWorld);
            if (pen > 0) this.tmpVecB.x += sign * (pen + (cA.finger === 1 ? 0.055 : 0.028) * penRamp);
            this.tmpVecB.y = Math.max(this.tmpVecB.y + liftY + (cA.finger === 1 ? 0.18 * penRamp : 0), cA.lastTipWorld.y + (cA.finger === 1 ? 0.36 : 0.27) * sepT);
            if (cA.finger === 1 && pen > 0) this.tmpVecB.z -= 0.14 * penRamp;
            else if (sandwiched[j]) this.tmpVecB.z -= 0.08 * sepT;
            resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
          } else if (!cA.isActive) {
            this.tmpVecB.copy(cA.lastTipWorld);
            if (pen > 0) this.tmpVecB.x -= sign * (pen + 0.028 * penRamp);
            this.tmpVecB.y = Math.max(this.tmpVecB.y + liftY, cB.lastTipWorld.y + 0.25 * sepT);
            if (sandwiched[i]) this.tmpVecB.z -= 0.08 * sepT;
            resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
          }
        }
      }

      // 6. Final strict monotonic X order guard across all adjacent non-thumb pairs (including sandwiched)
      for (let f = 2; f <= 4; f++) {
        const cA = rig.chains[f - 1];
        const cB = rig.chains[f];
        const tipGap = (cB.lastTipWorld.x - cA.lastTipWorld.x) * sign;
        if (tipGap >= 0.015) continue;
        const fix = 0.025 - tipGap;
        if (!cA.isActive && cB.isActive) {
          this.tmpVecB.copy(cA.lastTipWorld);
          this.tmpVecB.x -= sign * fix;
          this.tmpVecB.z += 0.06;
          resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
        } else if (cA.isActive && !cB.isActive) {
          this.tmpVecB.copy(cB.lastTipWorld);
          this.tmpVecB.x += sign * fix;
          this.tmpVecB.z += 0.06;
          resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
        } else if (!cA.isActive && !cB.isActive) {
          const midX = 0.5 * (cA.lastTipWorld.x + cB.lastTipWorld.x);
          this.tmpVecB.copy(cA.lastTipWorld);
          this.tmpVecB.x = midX - sign * 0.025;
          resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
          this.tmpVecB.copy(cB.lastTipWorld);
          this.tmpVecB.x = midX + sign * 0.025;
          resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
        }
      }
      if (!iterChanged) break;
    }
  }

  /**
   * Pass 3: smooth damped palm kinematics, shader uniforms, 5-finger IK, auras, and badges.
   */
  private solveAndRenderHandRig(
    rig: HandRig,
    otherRig: HandRig | null,
    dt: number,
    snapshot: PlaybackSnapshot,
    settings: VisualizerSettings,
    keyboard: PianoKeyboard3D,
    isMutedByPractice: boolean,
    keySignature?: KeySignature,
  ): void {
    // Keep the hand lit during a transfer. The key and fingertip still lift.
    const upcoming = rig.poses[rig.poseIndex + 1];
    const hasActive = rig.hasActive || (!!upcoming && upcoming.beat - snapshot.currentBeat < 0.5);
    const targetRest = rig.targetRest;
    const targetWeight = !rig.hasActive && hasActive ? rig.weightImpulse : rig.targetWeight;
    const badgeMode = rig.badgeMode;
    const keySigStr = rig.keySigStr;

    const isPaused = !snapshot.isPlaying;
    const restRate = 1 - Math.exp(-dt / (isPaused ? 0.045 : hasActive ? 0.08 : 0.22));
    rig.restFactor += (targetRest - rig.restFactor) * restRate;

    const weightRate = 1 - Math.exp(-dt / (isPaused ? 0.035 : hasActive ? 0.035 : 0.18));
    rig.weightImpulse += (targetWeight - rig.weightImpulse) * weightRate;

    const secondsToAttack = upcoming
      ? Math.max(0, upcoming.beat - snapshot.currentBeat) * 60 / snapshot.effectiveBpm
      : Infinity;

    // Fade dynamic pitch, pre-strike lift, and arch Z smoothly to 0 near the opposite hand or crossings
    let nearHandDamper = 1;
    if (otherRig && otherRig.loaded && !otherRig.lastMuted && otherRig.palmGroup.visible) {
      const isCrossing =
        rig.hasActive &&
        otherRig.hasActive &&
        (rig.sign === -1
          ? rig.activeMeanX > otherRig.activeMeanX + CROSSING_TRIGGER_GAP_X
          : otherRig.activeMeanX > rig.activeMeanX + CROSSING_TRIGGER_GAP_X);
      if (isCrossing || rig.hasCrossover || otherRig.hasCrossover) {
        nearHandDamper = 0;
      } else {
        const gapX = (rig.targetPalmX - otherRig.targetPalmX) * rig.sign;
        nearHandDamper = THREE.MathUtils.smoothstep(
          gapX,
          MIN_PALM_SEPARATION_X,
          MIN_PALM_SEPARATION_X + WHITE_KEY_PITCH * 4.0,
        );
      }
    }

    let preLiftY = 0;
    let preLiftPitch = 0;
    if (
      !isPaused &&
      !rig.hasActive &&
      rig.idleYieldParkX === null &&
      upcoming &&
      upcoming !== rig.poses[rig.poseIndex] &&
      secondsToAttack > 0 &&
      secondsToAttack <= 0.28
    ) {
      const preEnv = Math.sin(Math.PI * (secondsToAttack / 0.28));
      const preAmpY = settings.showDynamics
        ? THREE.MathUtils.lerp(0.008, 0.090, rig.upcomingDyn)
        : 0.025;
      preLiftY = preAmpY * preEnv * nearHandDamper;
      if (settings.showDynamics) {
        preLiftPitch = THREE.MathUtils.lerp(0.0, 0.034, rig.upcomingDyn) * preEnv * nearHandDamper;
      }
    }
    const extraPreLiftY = Math.max(0, preLiftY - rig.reattackPalmLiftY);
    if (extraPreLiftY > 0) {
      rig.targetPalmY += extraPreLiftY;
    }

    // Subtle, steady anatomical pronation / roll & dynamic wrist pitch (computed strictly from Stage A smooth state)
    rig.targetRoll =
      -rig.sign * (0.008 + rig.crossoverArc * 0.05) +
      Math.max(-0.06, Math.min(0.06, (rig.targetPalmX - rig.smoothPalmCenter.x) * 0.04));
    const dynPitch = settings.showDynamics
      ? (rig.onsetPulsePitch - preLiftPitch) * nearHandDamper
      : -0.007;
    rig.targetPitch = 0.010 + rig.restFactor * 0.02 + dynPitch;

    // Stage A (feedforward smooth state): strictly monotonic exponential damping with zero post-solve feedback.
    // While playing a steady held chord, expand avoidance fast to prevent clipping but relax slowly to stop jitter.
    const plannedX = rig.plannedX;
    const isPlantedHold = !isPaused && rig.hasActive && (rig.holdDurationSec ?? 0) > 0.08;
    const isIdleParked =
      !isPaused && !rig.hasActive && rig.idleYield > 0.25 && rig.idleYieldParkX !== null;
    if (isIdleParked) {
      const movingAway = rig.sign * (rig.targetPalmX - rig.smoothPalmCenter.x) > 0;
      const idleTau = movingAway ? 0.07 : 0.11;
      rig.smoothPalmCenter.x +=
        (rig.targetPalmX - rig.smoothPalmCenter.x) * (1 - Math.exp(-dt / idleTau));
      rig.collisionX = rig.smoothPalmCenter.x - plannedX;
    } else {
      const targetColX = rig.targetPalmX - plannedX;
      const colTau = isPaused ? 0.04 : (isPlantedHold && Math.abs(targetColX) < Math.abs(rig.collisionX) ? 0.38 : 0.05);
      rig.collisionX += (targetColX - rig.collisionX) * (1 - Math.exp(-dt / colTau));
      rig.smoothPalmCenter.x = plannedX + rig.collisionX;
    }

    // Compute Stage A target Z adjustments & underside floor before damping smoothPalmCenter.y/z
    let clampedActiveX = rig.smoothPalmCenter.x;
    if (rig.activeNotes.length > 0) {
      const unit = rig.targetPalmSpreadX * WHITE_KEY_PITCH;
      let loSigned = -Infinity;
      let hiSigned = Infinity;
      let minActiveX = Infinity;
      let maxActiveX = -Infinity;
      let anyBlack = false;
      let thumbBlack = false;
      let pinkyBlack = false;
      let thumbWhite = false;
      let hasInnerSemitonePair = false;
      const activeThumbMin = getThumbMinReachForNotes(
        getActiveSpanNotes(rig, !isPaused, snapshot.currentBeat, snapshot.effectiveBpm),
      );
      for (const n of rig.activeNotes) {
        const spec = getCachedKeySpec(n.midi);
        const finger = n.finger;
        const thumbMin = finger === 1 ? activeThumbMin : REACH_MIN[finger];
        const minReach =
          finger === 1 ? (spec.isBlack ? Math.max(-2.65, thumbMin) : thumbMin) : REACH_MIN[finger];
        const kx = rig.sign * spec.x;
        const loN = kx - REACH_MAX[finger] * unit;
        const hiN = kx - minReach * unit;
        if (loN > loSigned) loSigned = loN;
        if (hiN < hiSigned) hiSigned = hiN;
        if (spec.x < minActiveX) minActiveX = spec.x;
        if (spec.x > maxActiveX) maxActiveX = spec.x;
        if (spec.isBlack) {
          anyBlack = true;
          if (finger === 1) thumbBlack = true;
          if (finger === 5) pinkyBlack = true;
        } else if (finger === 1) {
          thumbWhite = true;
        }
      }
      if (anyBlack && !thumbBlack && !pinkyBlack && rig.activeNotes.length >= 2) {
        for (let a = 0; a < rig.activeNotes.length && !hasInnerSemitonePair; a++) {
          const sA = getCachedKeySpec(rig.activeNotes[a].midi);
          for (let b = a + 1; b < rig.activeNotes.length; b++) {
            const sB = getCachedKeySpec(rig.activeNotes[b].midi);
            if (Math.abs(sB.x - sA.x) < 0.17 && sA.isBlack !== sB.isBlack && Math.abs(rig.activeNotes[b].finger - rig.activeNotes[a].finger) === 1) {
              hasInnerSemitonePair = true;
              break;
            }
          }
        }
      }
      const curSigned = rig.sign * rig.smoothPalmCenter.x;
      if (loSigned <= hiSigned) {
        clampedActiveX = rig.sign * THREE.MathUtils.clamp(curSigned, loSigned, hiSigned);
      } else {
        clampedActiveX = rig.sign * 0.5 * (loSigned + hiSigned);
      }
      if (!isPaused) {
        rig.smoothPalmCenter.x = clampedActiveX;
        rig.collisionX = clampedActiveX - plannedX;
      }
      if (thumbBlack) {
        rig.targetPalmZ = Math.min(rig.targetPalmZ, KEY_FRONT_Z + 1.20 - 0.50);
      } else if (anyBlack) {
        const isWide = maxActiveX - minActiveX >= WHITE_KEY_PITCH * 4.2;
        const shiftZ = isWide ? 0.24 : hasInnerSemitonePair ? 0.04 : 0.18;
        rig.targetPalmZ = Math.min(rig.targetPalmZ, KEY_FRONT_Z + 1.20 - shiftZ);
      } else if (thumbWhite) {
        rig.targetPalmZ = Math.min(rig.targetPalmZ, KEY_FRONT_Z + 1.20);
      }
      if (settings.showDynamics && !anyBlack) {
        const rawArchZ = THREE.MathUtils.lerp(0.040, -0.045, rig.activeDyn) * nearHandDamper;
        // Skip negative arch Z when thumb-white or tight inner-semitone guards are active
        const safeArchZ = (thumbWhite || hasInnerSemitonePair) ? Math.max(0, rawArchZ) : rawArchZ;
        if (Math.abs(safeArchZ) > 1e-4) {
          rig.targetPalmZ = THREE.MathUtils.clamp(
            rig.targetPalmZ + safeArchZ,
            KEY_BACK_Z + 0.90,
            KEY_FRONT_Z + 1.24,
          );
        }
      }
    }

    // Clamp active target height against reach ceiling using strictly Stage A inputs
    // (never read previous-frame Pass 4 currentYaw/currentPalmSpreadX/palmCenter, which creates feedback cycles)
    if (rig.loaded) {
      const curPose = rig.poses[rig.poseIndex];
      const isSameKeyReattackPose =
        !!curPose &&
        !!upcoming &&
        upcoming !== curPose &&
        upcoming.notes.length > 0 &&
        (rig.reattackPalmLiftY > 0 ||
          upcoming.notes.every(un => curPose.notes.some(pn => pn.midi === un.midi)));
      const upImminent =
        !isPaused &&
        !!upcoming &&
        upcoming !== curPose &&
        upcoming.notes.length > 0 &&
        secondsToAttack <= 0.24 &&
        (!rig.hasActive || isSameKeyReattackPose);
      if (rig.hasActive || upImminent) {
        const prevPx = rig.palmCenter.x;
        const prevPz = rig.palmCenter.z;
        const prevYaw = rig.currentYaw;
        const prevSpread = rig.currentPalmSpreadX;
        rig.palmCenter.x = clampedActiveX;
        rig.palmCenter.z = rig.targetPalmZ;
        rig.currentYaw = rig.smoothYaw;
        rig.currentPalmSpreadX = rig.targetPalmSpreadX;
        if (rig.hasActive) {
          const maxSafeY = this.computeMaxSafePalmY(rig, 0);
          if (rig.targetPalmY > maxSafeY) {
            rig.targetPalmY = maxSafeY;
          }
        }
        if (upImminent && upcoming) {
          const upCapT = 1 - THREE.MathUtils.smoothstep(secondsToAttack, 0.14, 0.24);
          if (upCapT > 0) {
            const upMaxSafeY =
              this.computeMaxSafePalmY(rig, 0, upcoming.notes) +
              Math.max(rig.reattackPalmLiftY, preLiftY);
            const blendedCapY = THREE.MathUtils.lerp(rig.targetPalmY, upMaxSafeY, upCapT);
            if (rig.targetPalmY > blendedCapY) {
              rig.targetPalmY = blendedCapY;
            }
          }
        }
        rig.palmCenter.x = prevPx;
        rig.palmCenter.z = prevPz;
        rig.currentYaw = prevYaw;
        rig.currentPalmSpreadX = prevSpread;
      }
    }
    rig.targetPalmY = Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, rig.targetPalmY);

    // Keep target palm height high enough that the ulnar/palm underside never dips below white keys
    this.tmpTargetEuler.set(rig.targetPitch, rig.targetYaw, rig.targetRoll, 'YXZ');
    this.tmpTargetQuat.setFromEuler(this.tmpTargetEuler);
    this.tmpTargetCenter.set(clampedActiveX, rig.targetPalmY, rig.targetPalmZ);
    const targetPalmLift = this.enforcePalmUndersideClearance(
      rig,
      this.tmpTargetQuat,
      this.tmpTargetCenter,
      rig.targetPalmSpreadX,
      PALM_CLEARANCE_MARGIN,
    );
    if (targetPalmLift > 0) {
      rig.targetPalmY += targetPalmLift;
    }

    const posRate = 1 - Math.exp(-dt / (isPaused ? 0.04 : 0.045));
    const rotRate = 1 - Math.exp(-dt / (isPaused ? 0.045 : 0.12));
    const pitchTau = isPaused
      ? 0.045
      : settings.showDynamics && rig.onsetPulsePitch > 0.004
        ? 0.040
        : 0.085;
    const pitchRate = 1 - Math.exp(-dt / pitchTau);
    const yawTau = isPaused ? 0.045 : (isPlantedHold && Math.abs(rig.targetYaw) < Math.abs(rig.smoothYaw) ? 0.38 : 0.095);
    const yawRate = 1 - Math.exp(-dt / yawTau);
    rig.smoothPalmCenter.y += (rig.targetPalmY - rig.smoothPalmCenter.y) * posRate;
    rig.smoothPalmCenter.z += (rig.targetPalmZ - rig.smoothPalmCenter.z) * posRate;
    rig.smoothPalmSpreadX = rig.targetPalmSpreadX;
    rig.currentRoll += (rig.targetRoll - rig.currentRoll) * rotRate;
    rig.smoothYaw += (rig.targetYaw - rig.smoothYaw) * yawRate;
    rig.currentPitch += (rig.targetPitch - rig.currentPitch) * pitchRate;

    // Stage B (stateless deterministic projection): project smooth state onto rendered pose without feeding back
    rig.palmCenter.set(clampedActiveX, rig.smoothPalmCenter.y, rig.smoothPalmCenter.z);
    rig.currentPalmSpreadX = rig.smoothPalmSpreadX;
    rig.currentYaw = rig.smoothYaw;

    // Position active palm X/spread/yaw inside exact anatomical MCP splay cones so errKeys stays <= 0.25
    this.refineActivePalmForSplayCones(rig);

    const spreadX = rig.currentPalmSpreadX;
    const scaleX = HAND_SCALE * spreadX;
    const invScaleX = 1 / scaleX;

    this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
    this.tmpPalmQuat.setFromEuler(this.tmpEuler);
    const livePalmLift = this.enforcePalmUndersideClearance(
      rig,
      this.tmpPalmQuat,
      rig.palmCenter,
      spreadX,
      PALM_CLEARANCE_MARGIN * 0.65,
    );
    if (livePalmLift > 0) {
      rig.palmCenter.y += livePalmLift;
    }
    this.tmpInvPalmQuat.copy(this.tmpPalmQuat).invert();
    rig.palmGroup.position.copy(rig.palmCenter);
    rig.palmGroup.quaternion.copy(this.tmpPalmQuat);
    rig.palmGroup.scale.set(spreadX, 1, 1);

    // Crystal Fresnel shader dynamic uniforms (raised opacity so hands stay unmistakably clear)
    const targetOpacity = isMutedByPractice
      ? 0.0
      : hasActive
        ? 0.95 + (settings.showDynamics ? rig.weightImpulse * 0.05 : 0.02)
        : 0.84 - rig.restFactor * 0.22;
    rig.currentOpacity += (targetOpacity - rig.currentOpacity) * (1 - Math.exp(-dt / (isPaused ? 0.045 : 0.14)));

    if (rig.uniforms && rig.glassMat) {
      const nextOpacity = Math.max(0, Math.min(1.0, rig.currentOpacity));
      if (Math.abs(rig.uniforms.uOpacity.value - nextOpacity) > 1e-4) {
        rig.uniforms.uOpacity.value = nextOpacity;
      }
      const nextRimBoost = settings.showDynamics
        ? rig.weightImpulse
        : hasActive
          ? 0.45
          : 0.0;
      if (Math.abs(rig.uniforms.uRimBoost.value - nextRimBoost) > 1e-4) {
        rig.uniforms.uRimBoost.value = nextRimBoost;
      }
      const nextEmissive = hasActive
        ? 0.22 + (settings.showDynamics ? rig.weightImpulse * 0.16 : 0.08)
        : 0.16 - rig.restFactor * 0.04;
      if (Math.abs(rig.glassMat.emissiveIntensity - nextEmissive) > 1e-4) {
        rig.glassMat.emissiveIntensity = nextEmissive;
      }
    }

    const showHandMesh = settings.showHands && rig.currentOpacity > 0.015;
    rig.palmGroup.visible = showHandMesh;
    rig.root.visible = !isMutedByPractice && (showHandMesh || badgeMode !== 'none');

    if (!rig.root.visible) {
      this.clearRigOverlays(rig);
      rig.lastSettled = !snapshot.isPlaying && Math.abs(targetOpacity - rig.currentOpacity) < 1e-3;
      return;
    }

    // Track whether all Stage A damped channels converged while paused (guarantees clean sleep)
    let converged =
      !snapshot.isPlaying &&
      rig.loaded &&
      Math.abs(rig.targetPalmX - plannedX - rig.collisionX) < 1e-3 &&
      Math.abs(rig.targetPalmY - rig.smoothPalmCenter.y) < 1e-3 &&
      Math.abs(rig.targetPalmZ - rig.smoothPalmCenter.z) < 1e-3 &&
      Math.abs(rig.targetPalmSpreadX - rig.smoothPalmSpreadX) < 1e-3 &&
      Math.abs(rig.targetRoll - rig.currentRoll) < 1e-3 &&
      Math.abs(rig.targetYaw - rig.smoothYaw) < 1e-3 &&
      Math.abs(rig.targetPitch - rig.currentPitch) < 1e-3 &&
      Math.abs(targetOpacity - rig.currentOpacity) < 1e-3 &&
      Math.abs(targetRest - rig.restFactor) < 1e-3 &&
      Math.abs(targetWeight - rig.weightImpulse) < 1e-3;

    // While GLB is still loading, render floating active note pills above pressed keys
    if (!showHandMesh || !rig.loaded) {
      for (let f = 1 as FingerNumber; f <= 5; f = (f + 1) as FingerNumber) {
        const idx = f - 1;
        rig.auraVisible[idx] = 0;
        rig.auraOpacity[idx] = 0;
        const activeNote = rig.activeByFinger[f];
        let bx = 0;
        let by = 0;
        let bz = 0;
        if (activeNote) {
          keyboard.getKeyStrikePoint(activeNote.midi, this.tmpTipWorld);
          const spec = getCachedKeySpec(activeNote.midi);
          bx = this.tmpTipWorld.x;
          by = this.tmpTipWorld.y + 0.36;
          bz = (spec.isBlack ? this.tmpTipWorld.z : KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f]) - 0.02;
        }
        if (
          this.updateFingerBadge(
            rig,
            idx,
            activeNote,
            f,
            badgeMode,
            snapshot.isPlaying,
            dt,
            bx,
            by,
            bz,
            keySignature,
            keySigStr,
          )
        ) {
          converged = false;
        }
      }
      rig.lastSettled = false;
      return;
    }

    // Solve all 5 anatomical finger chains on the flat 25-bone GLB skeleton
    const tipRateIdle = 1 - Math.exp(-dt / (isPaused ? 0.04 : 0.048));
    const glowRate = 1 - Math.exp(-dt / (isPaused ? 0.04 : 0.06));

    // Pass A: compute targets & solve ACTIVE fingers first so idle neighbors yield cleanly around pressed keys
    for (let i = 0; i < rig.chains.length; i++) {
      const chain = rig.chains[i];
      const f = chain.finger;
      const activeNote = rig.activeByFinger[f];
      const upcomingNote = rig.upcomingByFinger[f];
      const restCurve = idleFingerCurve(f, rig.activeNotes);
      const j0Aligned = chain.restPosAligned[0];

      chain.targetTipLocal.set(
        j0Aligned.x + restCurve.dx * rig.sign * -1,
        j0Aligned.y + restCurve.dy + rig.restFactor * 0.008,
        j0Aligned.z + restCurve.dz,
      );

      let desiredPhi = restCurve.phiDeg;
      if (f <= 2 && !activeNote && rig.hasActive && otherRig?.hasActive && !otherRig.lastMuted) {
        const gap = (rig.targetPalmX - otherRig.targetPalmX) * rig.sign;
        const tight = THREE.MathUtils.smoothstep(MIN_PALM_SEPARATION_X - gap, 0, WHITE_KEY_PITCH * 3.6);
        // Retract the thumb first. Fade the curl before the next strike.
        const tuck = tight * (f === 1 ? 0.6 : 0.25) *
          (upcomingNote ? THREE.MathUtils.smoothstep(secondsToAttack, 0, 0.12) : 1);
        chain.targetTipLocal.x += rig.sign * tuck * 0.008;
        chain.targetTipLocal.y += tuck * 0.006;
        chain.targetTipLocal.z += tuck * 0.009;
        desiredPhi += tuck * 8;
      }
      const prepIdleCeiling =
        !activeNote && upcomingNote && settings.showDynamics && secondsToAttack <= 0.28
          ? THREE.MathUtils.lerp(0.025, IDLE_HOVER_MARGIN, mapDynamicIntensity(upcomingNote.velocity))
          : IDLE_HOVER_MARGIN;
      const idleHoverMargin =
        !activeNote && upcomingNote
          ? THREE.MathUtils.lerp(0.005, prepIdleCeiling, THREE.MathUtils.smoothstep(secondsToAttack, 0.0, 0.12))
          : IDLE_HOVER_MARGIN;
      this.tmpIdleMargins[i] = idleHoverMargin;
      chain.isReattacking = false;

      if (activeNote) {
        keyboard.getKeyStrikePoint(activeNote.midi, this.tmpVecB);
        const spec = getCachedKeySpec(activeNote.midi);
        // Check for tight semitone or adjacent white-white / duplicate-MIDI neighbor to prevent phalanx grazing
        let semitonePushX = 0;
        let semitoneWhiteApron = false;
        let semitoneBlackDeep = false;
        let whiteAdjZShift = 0;
        for (let adjDir = -1; adjDir <= 1; adjDir += 2) {
          const adjF = f + adjDir;
          if (adjF < 1 || adjF > 5) continue;
          const adjNote = rig.activeByFinger[adjF];
          if (!adjNote) continue;
          const adjSpec = getCachedKeySpec(adjNote.midi);
          const dxAdj = spec.x - adjSpec.x;
          if (adjNote.midi === activeNote.midi) {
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
          } else if (!spec.isBlack && !adjSpec.isBlack && Math.abs(dxAdj) <= WHITE_KEY_PITCH + 0.025) {
            const dir = dxAdj >= 0 ? 1 : -1;
            semitonePushX += dir * 0.022;
            whiteAdjZShift += f === 3 ? -0.07 : f === 2 || f === 4 ? 0.07 : 0;
          }
        }
        if (spec.isBlack) {
          this.tmpVecB.z = chain.isThumb
            ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.07
            : semitoneBlackDeep
              ? KEY_BACK_Z + BLACK_KEY_DEPTH * 0.26
              : this.tmpVecB.z - 0.04;
        } else {
          this.tmpVecB.z = semitoneWhiteApron
            ? Math.max(KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f], KEY_FRONT_Z - 0.08)
            : THREE.MathUtils.clamp(KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f] + whiteAdjZShift, KEY_BACK_Z + 0.24, KEY_FRONT_Z - 0.05);
        }
        semitonePushX = THREE.MathUtils.clamp(semitonePushX, -WHITE_KEY_PITCH * 0.24, WHITE_KEY_PITCH * 0.24);
        this.tmpVecB.x += semitonePushX;
        chain.lastStrikeY = this.tmpVecB.y;
        this.tmpVecB.y += ACTIVE_TIP_Y_PAD[f];
        chain.lastActiveMidi = activeNote.midi;
        chain.lastKeyX = spec.x;
        chain.lastKeyZ = this.tmpVecB.z;
        chain.lastIsBlack = spec.isBlack;

        chain.targetTipLocal
          .copy(this.tmpVecB)
          .sub(rig.palmCenter)
          .applyQuaternion(this.tmpInvPalmQuat);
        chain.targetTipLocal.x *= invScaleX;
        chain.targetTipLocal.y *= INV_HAND_SCALE;
        chain.targetTipLocal.z *= INV_HAND_SCALE;

        // Slide along key Z within the physical key surface; keep white keys in front apron unless palm shifts deep
        const delta = this.tmpVecA.subVectors(chain.targetTipLocal, j0Aligned);
        const [a, b, c] = chain.lengths;
        const totalL = a + b + c;
        const lateralSq = delta.x * delta.x + delta.y * delta.y;
        const maxReach = totalL * 0.985;
        const maxDepth = Math.sqrt(Math.max(0, maxReach * maxReach - lateralSq));
        const minComfortR = totalL * (chain.isThumb ? 0.82 : semitoneWhiteApron ? 0.68 : 0.72);
        const minComfortDepth = Math.sqrt(Math.max(0, minComfortR * minComfortR - lateralSq));
        const idealR = totalL * (chain.isThumb ? 0.88 : spec.isBlack ? 0.88 : 0.76);
        const idealDepth = Math.sqrt(Math.max(0, idealR * idealR - lateralSq));
        const currentDepth = -delta.z;
        let desiredDepth = currentDepth;
        if (currentDepth > maxDepth) {
          desiredDepth = maxDepth;
        } else if (currentDepth < minComfortDepth) {
          // On white keys stop right at minComfortDepth instead of diving unnecessarily between black keys
          desiredDepth = Math.min(maxDepth, spec.isBlack || chain.isThumb ? idealDepth : minComfortDepth);
        }
        const keyFrontLimit = spec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.075 : KEY_FRONT_Z - 0.05;
        const thumbWhiteBackLim = BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.015;
        const apronMinZ = semitoneWhiteApron ? WHITE_APRON_MIN_Z + 0.14 : WHITE_APRON_MIN_Z;
        let keyBackLimit = spec.isBlack ? KEY_BACK_Z + 0.125 : chain.isThumb ? thumbWhiteBackLim : apronMinZ;
        if (!spec.isBlack && !chain.isThumb) {
          const apronShift = apronMinZ - chain.lastKeyZ;
          const depthAtApron = currentDepth - apronShift * INV_HAND_SCALE;
          if (depthAtApron < minComfortDepth) {
            keyBackLimit = KEY_BACK_Z + 0.24;
          }
        }
        const rawShift = (currentDepth - desiredDepth) * HAND_SCALE;
        const shift = THREE.MathUtils.clamp(
          rawShift,
          keyBackLimit - chain.lastKeyZ,
          keyFrontLimit - chain.lastKeyZ,
        );
        if (Math.abs(shift) > 1e-6) {
          this.tmpVecA.set(0, 0, shift * INV_HAND_SCALE).applyQuaternion(this.tmpInvPalmQuat);
          this.tmpVecA.x /= spreadX;
          chain.targetTipLocal.add(this.tmpVecA);
          chain.lastKeyZ += shift;
        }
        // When a white-key finger lands between adjacent black keys, apply bounded slot-centering X offset
        if (!spec.isBlack) {
          const rawSlot = getWhiteKeySlotOffsetX(activeNote.midi, chain.lastKeyZ);
          const maxOff = whiteKeyOffsetLimit(chain.isThumb, rig.activeNotes);
          const totalOff = THREE.MathUtils.clamp(semitonePushX + rawSlot, -maxOff, maxOff);
          const extraOff = totalOff - semitonePushX;
          if (Math.abs(extraOff) > 1e-5) {
            this.tmpVecA.set(extraOff * INV_HAND_SCALE, 0, 0).applyQuaternion(this.tmpInvPalmQuat);
            this.tmpVecA.x /= spreadX;
            chain.targetTipLocal.add(this.tmpVecA);
          }
        }
        chain.isActive = true;
        chain.targetVelocity = settings.showDynamics
          ? normalizeVelocity(activeNote.velocity)
          : 0.72;
        chain.targetGlow = 0.55 + chain.targetVelocity * 0.65;
        desiredPhi = chain.isThumb ? 12 : spec.isBlack ? 32 : 38;
      } else {
        chain.lastActiveMidi = null;
        chain.isActive = false;
        chain.targetGlow = 0;
        const currPose = rig.poses[rig.poseIndex];
        const prevReattack =
          upcomingNote && upcoming && currPose
            ? currPose.notes.find(
                n => n.midi === upcomingNote.midi && n.id !== upcomingNote.id && n.release < upcoming.beat - 1e-6,
              )
            : undefined;
        if (prevReattack && upcomingNote && upcoming && snapshot.currentBeat >= prevReattack.release - 1e-6) {
          chain.isReattacking = true;
          const span = Math.max(1e-4, upcoming.beat - prevReattack.release);
          const phase = THREE.MathUtils.clamp((snapshot.currentBeat - prevReattack.release) / span, 0, 1);
          const arc = Math.sin(Math.PI * phase);
          keyboard.getKeyStrikePoint(upcomingNote.midi, this.tmpVecB);
          const spec = getCachedKeySpec(upcomingNote.midi);
          if (!spec.isBlack) this.tmpVecB.z = KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
          const reattackFingerAmp = settings.showDynamics
            ? THREE.MathUtils.lerp(0.06, 0.22, mapDynamicIntensity(upcomingNote.velocity))
            : 0.15;
          this.tmpVecB.y += ACTIVE_TIP_Y_PAD[f] + reattackFingerAmp * arc;
          chain.targetTipLocal
            .copy(this.tmpVecB)
            .sub(rig.palmCenter)
            .applyQuaternion(this.tmpInvPalmQuat);
          chain.targetTipLocal.x *= invScaleX;
          chain.targetTipLocal.y *= INV_HAND_SCALE;
          chain.targetTipLocal.z *= INV_HAND_SCALE;
          desiredPhi = chain.isThumb ? 12 : spec.isBlack ? 32 : 38;
          chain.targetGlow = 0.22 * (1 - arc * 0.5);
        } else if (upcomingNote && upcoming) {
          const prepare = 1 - THREE.MathUtils.smoothstep(secondsToAttack, 0.015, 0.24);
          if (prepare > 0) {
            keyboard.getKeyStrikePoint(upcomingNote.midi, this.tmpVecB);
            const spec = getCachedKeySpec(upcomingNote.midi);
            if (!spec.isBlack) this.tmpVecB.z = KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
            // Prevent upcoming-note preparation from horizontally crossing any currently active neighbor,
            // over-stretching an idle thumb away from palm, or intruding into the opposite hand
            let prepWorldX = rig.palmCenter.x + (spec.x - upcoming.x) * (spreadX / upcoming.spread);
            if (f === 1) {
              const maxThumbOff = WHITE_KEY_PITCH * 3.5;
              prepWorldX = THREE.MathUtils.clamp(prepWorldX, rig.palmCenter.x - maxThumbOff, rig.palmCenter.x + maxThumbOff);
            }
            if (otherRig && !otherRig.lastMuted) {
              const oppCrossing =
                rig.hasActive &&
                otherRig.hasActive &&
                (rig.sign === -1
                  ? rig.activeMeanX > otherRig.activeMeanX + CROSSING_TRIGGER_GAP_X
                  : otherRig.activeMeanX > rig.activeMeanX + CROSSING_TRIGGER_GAP_X);
              if (!oppCrossing) {
                let oppLim = rig.sign === -1 ? Infinity : -Infinity;
                if (otherRig.hasActive) {
                  for (const on of otherRig.activeNotes) {
                    const kx = getCachedKeySpec(on.midi).x;
                    oppLim = rig.sign === -1 ? Math.min(oppLim, kx - 0.42) : Math.max(oppLim, kx + 0.42);
                  }
                }
                const oppEdge = otherRig.smoothPalmCenter.x + rig.sign * 0.72 * otherRig.smoothPalmSpreadX;
                oppLim = rig.sign === -1 ? Math.min(oppLim, oppEdge) : Math.max(oppLim, oppEdge);
                prepWorldX = rig.sign === -1 ? Math.min(prepWorldX, oppLim) : Math.max(prepWorldX, oppLim);
              }
            }
            for (let g = 1; g <= 5; g++) {
              if (g === f) continue;
              const actG = rig.activeByFinger[g];
              if (!actG) continue;
              if (rig.hasCrossover && (f === 1 || g === 1)) continue;
              const actX = getCachedKeySpec(actG.midi).x;
              if (g < f) {
                const minAllowed = actX + rig.sign * MIN_ADJ_TIP_GAP_X;
                prepWorldX = rig.sign === 1 ? Math.max(prepWorldX, minAllowed) : Math.min(prepWorldX, minAllowed);
              } else {
                const maxAllowed = actX - rig.sign * MIN_ADJ_TIP_GAP_X;
                prepWorldX = rig.sign === 1 ? Math.min(prepWorldX, maxAllowed) : Math.max(prepWorldX, maxAllowed);
              }
            }
            this.tmpVecB.x = prepWorldX - rig.palmCenter.x;
            const hoverCap = settings.showDynamics
              ? THREE.MathUtils.lerp(0.032, 0.165, mapDynamicIntensity(upcomingNote.velocity))
              : 0.110;
            const prepHoverY = settings.showDynamics
              ? hoverCap * Math.min(1, secondsToAttack / 0.075)
              : Math.min(0.11, secondsToAttack * 0.85);
            this.tmpVecB.y += FINGER_TIP_SKIN_RADIUS[f] + 0.006 + prepHoverY - rig.palmCenter.y;
            this.tmpVecB.z -= rig.palmCenter.z;
            this.tmpVecB.applyQuaternion(this.tmpInvPalmQuat).multiplyScalar(INV_HAND_SCALE);
            this.tmpVecB.x /= spreadX;
            // Clamp preparing target inside comfortable anatomical reach so PIP stays <= 65 deg
            const totalL = chain.lengths[0] + chain.lengths[1] + chain.lengths[2];
            this.tmpVecA.subVectors(this.tmpVecB, j0Aligned);
            const prepDist = this.tmpVecA.length();
            if (prepDist > 1e-4) {
              const clampedD = THREE.MathUtils.clamp(prepDist, totalL * 0.78, totalL * 0.94);
              this.tmpVecA.multiplyScalar(clampedD / prepDist);
              this.tmpVecB.copy(j0Aligned).add(this.tmpVecA);
            }
            chain.targetTipLocal.lerp(this.tmpVecB, prepare * 0.92);
            desiredPhi = THREE.MathUtils.lerp(desiredPhi, chain.isThumb ? 12 : spec.isBlack ? 34 : 44, prepare);
            chain.targetGlow = 0.14 * prepare;
          }
        }
        const prepFeatherScale =
          upcomingNote && !getCachedKeySpec(upcomingNote.midi).isBlack
            ? THREE.MathUtils.smoothstep(secondsToAttack, 0.015, 0.14)
            : 1;
        this.liftIdleTipLocalAboveKeys(rig, f, chain.targetTipLocal, scaleX, invScaleX, idleHoverMargin, prepFeatherScale, chain.isReattacking);
      }

      this.tmpDesiredPhis[i] = desiredPhi;
      const remaining = upcomingNote ? secondsToAttack : Infinity;
      const rate = Math.max(tipRateIdle, dt / Math.max(dt, remaining + dt * 0.5));
      chain.currentTipLocal.lerp(chain.targetTipLocal, chain.isActive ? 1 : rate);
      chain.currentGlow += (chain.targetGlow - chain.currentGlow) * glowRate;

      if (
        converged &&
        (chain.currentTipLocal.distanceToSquared(chain.targetTipLocal) > 1e-8 ||
          Math.abs(chain.targetGlow - chain.currentGlow) > 1e-3)
      ) {
        converged = false;
      }

      if (chain.isActive) {
        this.solveFingerChain(rig, chain, chain.currentTipLocal, desiredPhi);
        this.cacheChainWorldJoints(rig, chain, scaleX);
        this.refineActiveWhiteKeyAlley(rig, chain, scaleX, invScaleX, desiredPhi);
      }
    }

    // Persist per-hand idle margins & desired phis for Pass 4 post-solve two-hand 3D clearance
    const savedMargins = rig.hand === 'left' ? this.tmpLeftIdleMargins : this.tmpRightIdleMargins;
    const savedPhis = rig.hand === 'left' ? this.tmpLeftDesiredPhis : this.tmpRightDesiredPhis;
    for (let i = 0; i < 5; i++) {
      savedMargins[i] = this.tmpIdleMargins[i];
      savedPhis[i] = this.tmpDesiredPhis[i];
    }

    // Pass B: solve IDLE fingers with key-surface clearance, then enforce inter-finger & opposite-hand separation
    for (let i = 0; i < rig.chains.length; i++) {
      const chain = rig.chains[i];
      if (chain.isActive) continue;
      this.tmpSolvedTipLocal.copy(chain.currentTipLocal);
      if (chain.isThumb) {
        this.tmpClearWorld
          .set(this.tmpSolvedTipLocal.x * scaleX, this.tmpSolvedTipLocal.y * HAND_SCALE, this.tmpSolvedTipLocal.z * HAND_SCALE)
          .applyQuaternion(this.tmpPalmQuat)
          .add(rig.palmCenter);
        const maxOff = WHITE_KEY_PITCH * 4.2;
        const clampedX = THREE.MathUtils.clamp(this.tmpClearWorld.x, rig.palmCenter.x - maxOff, rig.palmCenter.x + maxOff);
        if (Math.abs(clampedX - this.tmpClearWorld.x) > 1e-5) {
          this.tmpClearWorld.x = clampedX;
          this.tmpSolvedTipLocal.copy(this.tmpClearWorld).sub(rig.palmCenter).applyQuaternion(this.tmpInvPalmQuat);
          this.tmpSolvedTipLocal.x *= invScaleX;
          this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
          this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
        }
      }
      const upN = rig.upcomingByFinger[chain.finger];
      const prepFeather =
        upN && !getCachedKeySpec(upN.midi).isBlack
          ? THREE.MathUtils.smoothstep(secondsToAttack, 0.015, 0.14)
          : 1;
      this.liftIdleTipLocalAboveKeys(rig, chain.finger, this.tmpSolvedTipLocal, scaleX, invScaleX, this.tmpIdleMargins[i], prepFeather, chain.isReattacking);
      this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, this.tmpDesiredPhis[i]);
      this.applyIdleFingerClearance(rig, chain, this.tmpDesiredPhis[i], scaleX, invScaleX, this.tmpIdleMargins[i]);
      this.cacheChainWorldJoints(rig, chain, scaleX);
    }

    this.enforceInterFingerSeparation(rig, otherRig, scaleX, invScaleX, this.tmpIdleMargins, this.tmpDesiredPhis);

    // If any active finger exceeded key X bounds, Z bounds, or floated in Pass 3, run the exact palm-recovery re-solve
    if (rig.hasActive && otherRig) {
      let needPass3Fix = false;
      for (let i = 0; i < 5; i++) {
        const ch = rig.chains[i];
        if (!ch.isActive || ch.lastActiveMidi === null) continue;
        const spec = getCachedKeySpec(ch.lastActiveMidi);
        const tipBot = ch.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[ch.finger];
        if (
          tipBot - ch.lastStrikeY > 0.035 ||
          Math.abs(ch.lastTipWorld.x - spec.x) > WHITE_KEY_PITCH * 0.275 ||
          (spec.isBlack
            ? ch.lastTipWorld.z < KEY_BACK_Z + 0.085 || ch.lastTipWorld.z > KEY_BACK_Z + BLACK_KEY_DEPTH - 0.005
            : ch.lastTipWorld.z < KEY_BACK_Z + 0.145 || ch.lastTipWorld.z > KEY_FRONT_Z - 0.03)
        ) {
          needPass3Fix = true;
          break;
        }
      }
      if (needPass3Fix) {
        this.reSolveRigForPalm(rig, otherRig, 0);
      }
    }

    // Pass C: update fingertip auras & floating badges from final solved world joint coordinates
    for (let i = 0; i < rig.chains.length; i++) {
      const chain = rig.chains[i];
      const f = chain.finger;
      const idx = f - 1;
      const activeNote = rig.activeByFinger[f];

      const auraVisible = chain.currentGlow > 0.025;
      rig.auraVisible[idx] = auraVisible ? 1 : 0;
      if (auraVisible) {
        const auraY = activeNote
          ? Math.max(WHITE_KEY_TOP_Y + 0.008, chain.lastTipWorld.y - 0.032)
          : Math.max(WHITE_KEY_TOP_Y + 0.008, chain.lastTipWorld.y - 0.05);
        rig.auraX[idx] = chain.lastTipWorld.x;
        rig.auraY[idx] = auraY;
        rig.auraZ[idx] = chain.lastTipWorld.z;
        rig.auraScale[idx] = 0.20 + chain.currentGlow * 0.30;
        rig.auraOpacity[idx] = Math.min(0.86, chain.currentGlow * 0.72);
        rig.overlaysCleared = false;
      } else {
        rig.auraOpacity[idx] = 0;
      }

      const badgeNote = chain.isActive ? activeNote : null;
      if (
        this.updateFingerBadge(
          rig,
          idx,
          badgeNote,
          f,
          badgeMode,
          snapshot.isPlaying,
          dt,
          chain.lastTipWorld.x,
          Math.max(chain.lastTipWorld.y + 0.34, chain.lastJ1World.y + 0.2),
          chain.lastTipWorld.z - 0.02,
          keySignature,
          keySigStr,
        )
      ) {
        converged = false;
      }
    }

    rig.lastSettled = converged;
  }

  private disposeObject3D(obj: THREE.Object3D): void {
    const skeletons = new Set<THREE.Skeleton>();
    obj.traverse((child) => {
      const skinned = child as THREE.SkinnedMesh;
      if (skinned.isSkinnedMesh && skinned.skeleton) {
        skeletons.add(skinned.skeleton);
      }
      const mesh = child as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m.dispose());
      }
    });
    skeletons.forEach((s) => s.dispose());
  }

  private computeSettingsSig(settings: VisualizerSettings): number {
    const badgeMode = settings.noteBadgeMode;
    return (
      (settings.showHands ? 1 : 0) |
      (settings.showDynamics ? 2 : 0) |
      (badgeMode === 'none'
        ? 0
        : badgeMode === 'finger'
          ? 4
          : badgeMode === 'solfege'
            ? 8
            : badgeMode === 'note'
              ? 12
              : 16) |
      (settings.solfegeSystem === 'movable' ? 32 : 0)
    );
  }

  /** Fast O(5) dirty check for high-refresh interpolation frames (zero allocations). */
  private hasRigQuickInputChanged(
    rig: HandRig,
    snapshot: PlaybackSnapshot,
    settingsSig: number,
    isMuted: boolean,
    keySignature?: KeySignature,
    solfegeSystem?: 'fixed' | 'movable',
  ): boolean {
    if (!rig.loaded || !rig.solvedValid || !rig.palmGroup.visible) return true;
    if (rig.prevDisplaySong !== this.plannedSong) return true;
    if (rig.lastIsPlaying !== snapshot.isPlaying) return true;
    if (rig.lastMuted !== isMuted) return true;
    if (rig.lastSettingsSig !== settingsSig) return true;
    if (rig.lastKeySigObj !== keySignature || rig.lastSolfegeSystem !== solfegeSystem) return true;
    if (snapshot.currentBeat < rig.lastBeat || snapshot.currentBeat - rig.lastBeat > 0.5) return true;

    let activeSig = 17;
    if (!isMuted) {
      const src = rig.hand === 'left' ? this.resolvedLeftNotes : this.resolvedRightNotes;
      for (let i = 0; i < src.length; i++) {
        const n = src[i];
        activeSig = ((activeSig * 31) + n.midi * 7 + n.finger * 3 + (n.isCrossover ? 1 : 0)) | 0;
      }
    }
    if (activeSig !== rig.lastActiveSig) return true;

    let upcomingSig = 31;
    if (!isMuted) {
      const next = rig.poses[rig.poseIndex + 1];
      if (next) {
        for (let i = 0; i < next.notes.length; i++) {
          const n = next.notes[i];
          upcomingSig = ((upcomingSig * 31) + n.midi * 7 + n.finger * 3) | 0;
        }
      }
    }
    return upcomingSig !== rig.lastUpcomingSig;
  }

  /** Snapshots exact post-Pass-4 constraint targets so intermediate 165Hz frames interpolate cleanly. */
  private snapshotSolvedTargets(rig: HandRig): void {
    if (!rig.loaded || !rig.palmGroup.visible) {
      rig.solvedValid = false;
      return;
    }
    rig.solvedTargetPalmPos.copy(rig.palmCenter);
    rig.solvedTargetPitch = rig.currentPitch;
    rig.solvedTargetYaw = rig.currentYaw;
    rig.solvedTargetRoll = rig.currentRoll;
    rig.solvedTargetSpreadX = rig.currentPalmSpreadX;
    rig.lastSolvedPlannedX = rig.plannedX;
    rig.solvedPalmOffsetX = rig.palmCenter.x - rig.plannedX;
    for (let i = 0; i < rig.chains.length; i++) {
      const ch = rig.chains[i];
      ch.solvedTargetTipWorld.copy(ch.lastTipWorld);
      ch.solvedTargetTipLocal.copy(ch.solvedTipAligned);
    }
    rig.solvedValid = true;
  }

  /**
   * Ultra-lightweight 165Hz intermediate render step between event-driven / 60Hz constraint solves:
   * advances smooth palm glide, critically-damped fingertip motion, glows/badges, and commits only changed bones.
   */
  private stepHighFreqHandRender(
    rig: HandRig,
    dt: number,
    snapshot: PlaybackSnapshot,
    keySignature?: KeySignature,
  ): void {
    rig.lastBeat = snapshot.currentBeat;

    // Preserve smooth 165Hz analytical palm glide during idle transfers while carrying forward Pass 2/3/4 offsets
    if (!rig.hasActive) {
      const pose = rig.poses[rig.poseIndex] ?? rig.poses[0];
      const next = rig.poses[rig.poseIndex + 1] ?? pose;
      if (pose && next && next !== pose) {
        let moveT = rig.motion;
        if (snapshot.currentBeat < next.beat) {
          let poseEnd = pose.beat;
          for (let i = 0; i < pose.notes.length; i++) {
            if (pose.notes[i].release > poseEnd) poseEnd = pose.notes[i].release;
          }
          const idleGap = next.beat - poseEnd;
          if (snapshot.currentBeat > poseEnd && idleGap > pose.travel + 0.05) {
            const prepSpan = Math.min(idleGap, Math.max(pose.travel, 0.65 * (snapshot.effectiveBpm / 60)));
            const earlyT = THREE.MathUtils.smoothstep(snapshot.currentBeat, poseEnd, poseEnd + prepSpan);
            if (earlyT > moveT) moveT = earlyT;
          }
        }
        const nextPlannedX = THREE.MathUtils.lerp(pose.x, next.x, moveT);
        rig.plannedX = nextPlannedX;
        rig.palmCenter.x = nextPlannedX + rig.solvedPalmOffsetX;
        rig.palmGroup.position.x = rig.palmCenter.x;
      }
    }

    this.applyContinuousFingerMotion(rig, dt, snapshot, true);

    // Smooth glow, auras, and badge fade timers at display refresh rate
    const glowRate = 1 - Math.exp(-dt / 0.06);
    const badgeMode = rig.badgeMode;
    const keySigStr = rig.keySigStr;
    for (let i = 0; i < rig.chains.length; i++) {
      const ch = rig.chains[i];
      const f = ch.finger;
      const idx = f - 1;
      const activeNote = rig.activeByFinger[f];
      ch.currentGlow += (ch.targetGlow - ch.currentGlow) * glowRate;
      const auraVisible = ch.currentGlow > 0.025;
      rig.auraVisible[idx] = auraVisible ? 1 : 0;
      if (auraVisible) {
        const auraY = activeNote
          ? Math.max(WHITE_KEY_TOP_Y + 0.008, ch.lastTipWorld.y - 0.032)
          : Math.max(WHITE_KEY_TOP_Y + 0.008, ch.lastTipWorld.y - 0.05);
        rig.auraX[idx] = ch.lastTipWorld.x;
        rig.auraY[idx] = auraY;
        rig.auraZ[idx] = ch.lastTipWorld.z;
        rig.auraScale[idx] = 0.20 + ch.currentGlow * 0.30;
        rig.auraOpacity[idx] = Math.min(0.86, ch.currentGlow * 0.72);
        rig.overlaysCleared = false;
      } else {
        rig.auraOpacity[idx] = 0;
      }
      if (badgeMode !== 'none') {
        this.updateFingerBadge(
          rig,
          idx,
          ch.isActive ? activeNote : null,
          f,
          badgeMode,
          snapshot.isPlaying,
          dt,
          ch.lastTipWorld.x,
          Math.max(ch.lastTipWorld.y + 0.34, ch.lastJ1World.y + 0.2),
          ch.lastTipWorld.z - 0.02,
          keySignature,
          keySigStr,
        );
      }
    }

    this.commitRigBones(rig);
  }

  public update(
    dt: number,
    snapshot: PlaybackSnapshot,
    settings: VisualizerSettings,
    keyboard: PianoKeyboard3D,
    keySignature?: KeySignature,
    preResolved?: { left: NoteEvent[]; right: NoteEvent[] },
  ): void {
    const needsGroup = settings.showHands || settings.noteBadgeMode !== 'none';
    this.group.visible = needsGroup;
    if (!needsGroup) return;

    const muteLeft = settings.handMode === 'right';
    const muteRight = settings.handMode === 'left';

    // Reuse pre-resolved two-hand notes when provided by PianoSceneManager (avoids duplicate work)
    if (preResolved) {
      this.resolvedLeftNotes.length = 0;
      for (let i = 0; i < preResolved.left.length; i++) this.resolvedLeftNotes.push(preResolved.left[i]);
      this.resolvedRightNotes.length = 0;
      for (let i = 0; i < preResolved.right.length; i++) this.resolvedRightNotes.push(preResolved.right[i]);
    } else {
      resolvePhysicalTwoHandNotes(
        snapshot.activeNotes,
        this.resolvedLeftNotes,
        this.resolvedRightNotes,
      );
    }

    // Decoupled high-refresh fast path: between note triggers/releases during steady playback,
    // run heavy multi-pass constraint solving at 60Hz (and immediately on any note onset/release/seek/pause),
    // while keeping continuous fingertip/palm springs and bone updates butter-smooth at full 165Hz.
    if (snapshot.isPlaying && settings.showHands) {
      this.solverAccumSec += dt;
      if (this.solverAccumSec < TranslucentHands3D.SOLVER_STEP_SEC) {
        const settingsSig = this.computeSettingsSig(settings);
        const leftDirty =
          !muteLeft &&
          this.hasRigQuickInputChanged(this.leftRig, snapshot, settingsSig, muteLeft, keySignature, settings.solfegeSystem);
        const rightDirty =
          !muteRight &&
          this.hasRigQuickInputChanged(this.rightRig, snapshot, settingsSig, muteRight, keySignature, settings.solfegeSystem);
        const leftMutedReady = !muteLeft || (this.leftRig.lastMuted && this.leftRig.currentOpacity <= 0.015);
        const rightMutedReady = !muteRight || (this.rightRig.lastMuted && this.rightRig.currentOpacity <= 0.015);
        if (!leftDirty && !rightDirty && leftMutedReady && rightMutedReady) {
          if (!muteLeft && this.leftRig.loaded && this.leftRig.palmGroup.visible) {
            this.stepHighFreqHandRender(this.leftRig, dt, snapshot, keySignature);
          }
          if (!muteRight && this.rightRig.loaded && this.rightRig.palmGroup.visible) {
            this.stepHighFreqHandRender(this.rightRig, dt, snapshot, keySignature);
          }
          if (!muteLeft && !muteRight && this.resolvePostPass5TwoHandOverlap(this.leftRig, this.rightRig, snapshot.isPlaying)) {
            this.commitRigBones(this.leftRig);
            this.commitRigBones(this.rightRig);
          }
          this.flushHandOverlays();
          return;
        }
      }
    }

    const solveDt = snapshot.isPlaying
      ? Math.min(0.05, this.solverAccumSec > 0 ? this.solverAccumSec : dt)
      : dt;
    this.solverAccumSec = 0;

    // Pass 1: gather per-hand note targets & raw desired palm positions
    const runLeft = this.prepareHandRigTarget(
      this.leftRig,
      solveDt,
      snapshot,
      settings,
      keyboard,
      muteLeft,
      keySignature,
    );
    const runRight = this.prepareHandRigTarget(
      this.rightRig,
      solveDt,
      snapshot,
      settings,
      keyboard,
      muteRight,
      keySignature,
    );

    if (!runLeft && !runRight) {
      this.flushHandOverlays();
      return;
    }

    // Skip Pass 2 & Pass 3 completely when paused and both hands have already converged
    if (
      !snapshot.isPlaying &&
      !this.leftRig.inputsChanged &&
      !this.rightRig.inputsChanged &&
      (!runLeft || this.leftRig.lastSettled) &&
      (!runRight || this.rightRig.lastSettled)
    ) {
      this.flushHandOverlays();
      return;
    }

    // Track steady planted chords during playback so moving hands yield before shaking a held chord.
    for (const rig of [this.leftRig, this.rightRig]) {
      if (snapshot.isPlaying && rig.hasActive && rig.activeNotes.length > 0) {
        let key = '';
        for (let i = 0; i < rig.activeNotes.length; i++) {
          if (i) key += ',';
          key += rig.activeNotes[i].id;
        }
        if (key === rig.holdKey) {
          rig.holdDurationSec += solveDt;
        } else {
          rig.holdKey = key;
          rig.holdDurationSec = 0;
        }
      } else {
        rig.holdKey = '';
        rig.holdDurationSec = 0;
      }
    }

    // Pass 2: enforce two-hand collision avoidance or clean crossing clearance
    if (runLeft && runRight && !muteLeft && !muteRight) {
      this.applyTwoHandCollisionAvoidance(
        this.leftRig,
        this.rightRig,
        snapshot.isPlaying,
        snapshot.currentBeat,
        snapshot.effectiveBpm,
      );
    }

    // Pass 3: smooth kinematics, uniforms, 5-finger IK, auras, and badges
    if (runLeft) {
      this.solveAndRenderHandRig(
        this.leftRig,
        runRight && !muteRight ? this.rightRig : null,
        solveDt,
        snapshot,
        settings,
        keyboard,
        muteLeft,
        keySignature,
      );
    }
    if (runRight) {
      this.solveAndRenderHandRig(
        this.rightRig,
        runLeft && !muteLeft ? this.leftRig : null,
        solveDt,
        snapshot,
        settings,
        keyboard,
        muteRight,
        keySignature,
      );
    }

    // Pass 4: exact post-solve 3D two-hand capsule & palm clearance (zero-alloc early-out when separated)
    if (
      runLeft &&
      runRight &&
      !muteLeft &&
      !muteRight &&
      this.leftRig.loaded &&
      this.rightRig.loaded &&
      this.leftRig.palmGroup.visible &&
      this.rightRig.palmGroup.visible
    ) {
      this.enforceTwoHand3DClearance(this.leftRig, this.rightRig, snapshot.isPlaying);
    }

    // Snapshot post-Pass-4 targets before Pass 5 display smoothing so intermediate 165Hz frames track exact targets
    if (runLeft && !muteLeft) this.snapshotSolvedTargets(this.leftRig);
    if (runRight && !muteRight) this.snapshotSolvedTargets(this.rightRig);

    // Pass 5: continuous critically-damped physical fingertip motion during playback (zero teleport, zero overshoot)
    const runPass5L = runLeft && !muteLeft && this.leftRig.loaded && this.leftRig.palmGroup.visible;
    const runPass5R = runRight && !muteRight && this.rightRig.loaded && this.rightRig.palmGroup.visible;
    if (runPass5L) this.applyContinuousFingerMotion(this.leftRig, dt, snapshot, false);
    if (runPass5R) this.applyContinuousFingerMotion(this.rightRig, dt, snapshot, false);
    if (runPass5L && runPass5R) {
      this.resolvePostPass5TwoHandOverlap(this.leftRig, this.rightRig, snapshot.isPlaying);
    }
    if (runPass5L) this.commitRigBones(this.leftRig);
    if (runPass5R) this.commitRigBones(this.rightRig);

    this.flushHandOverlays();
  }

  /**
   * Closed-form critically-damped scalar spring with physical velocity ceiling and zero overshoot.
   * Writes result into `this.tmpDampPos` / `this.tmpDampVel` (zero allocations).
   */
  private stepCriticallyDampedAxis(
    cur: number,
    target: number,
    vel: number,
    smoothTime: number,
    maxSpeed: number,
    dt: number,
  ): void {
    const safeTau = Math.max(1e-4, smoothTime);
    const omega = 2 / safeTau;
    const x = omega * dt;
    const exp = Math.exp(-x);
    let delta = cur - target;
    const maxChange = maxSpeed * safeTau;
    if (delta > maxChange) delta = maxChange;
    else if (delta < -maxChange) delta = -maxChange;
    const clampedTarget = cur - delta;
    const temp = (vel + omega * delta) * dt;
    let nextVel = (vel - omega * temp) * exp;
    let nextPos = clampedTarget + (delta + temp) * exp;
    // Zero-overshoot guard
    if ((target - cur > 0) === (nextPos > target)) {
      nextPos = target;
      nextVel = 0;
    }
    // Physical per-frame speed ceiling so extreme target jumps accelerate smoothly without teleporting
    const maxStep = maxSpeed * dt;
    const step = nextPos - cur;
    if (step > maxStep) {
      nextPos = cur + maxStep;
      nextVel = maxSpeed;
    } else if (step < -maxStep) {
      nextPos = cur - maxStep;
      nextVel = -maxSpeed;
    }
    this.tmpDampPos = nextPos;
    this.tmpDampVel = nextVel;
  }

  /**
   * Pass 5: smoothly integrates rendered fingertips toward their post-clearance solved targets during
   * live playback using critically-damped physical acceleration/deceleration (eliminates single-frame
   * downstroke/release/reattack teleports while snapping to exact audited poses on pause or seek).
   */
  private applyContinuousFingerMotion(
    rig: HandRig,
    dt: number,
    snapshot: PlaybackSnapshot,
    isInterpFrame = false,
  ): void {
    const spreadX = rig.currentPalmSpreadX;
    const scaleX = HAND_SCALE * spreadX;
    const invScaleX = 1 / scaleX;
    this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
    this.tmpPalmQuat.setFromEuler(this.tmpEuler);
    this.tmpInvPalmQuat.copy(this.tmpPalmQuat).invert();

    const concertFingering = this.plannedSong && hasConcertFingering(this.plannedSong);
    const songChanged = rig.prevDisplaySong !== this.plannedSong;
    const beatJump =
      !Number.isFinite(rig.prevDisplayBeat) ||
      Math.abs(snapshot.currentBeat - rig.prevDisplayBeat) > 1.25 ||
      snapshot.currentBeat < rig.prevDisplayBeat - 0.05;
    const snapImmediate = !snapshot.isPlaying || songChanged || beatJump;

    rig.prevDisplaySong = this.plannedSong;
    rig.prevDisplayBeat = snapshot.currentBeat;

    // Smooth palmCenter.y during playback so Pass 3/4 vertical clamps never teleport the hand
    const targetPalmY = isInterpFrame ? rig.solvedTargetPalmPos.y : rig.palmCenter.y;
    const prevPalmY = rig.displayPalmInit ? rig.displayPalmY : targetPalmY;
    if (snapImmediate || !rig.displayPalmInit) {
      rig.displayPalmY = targetPalmY;
      rig.displayPalmVelY = 0;
      rig.displayPalmInit = true;
    } else {
      const palmMovingDown = targetPalmY < rig.displayPalmY - 1e-4;
      const palmTau = rig.showDynamics
        ? palmMovingDown
          ? THREE.MathUtils.lerp(0.042, 0.016, rig.activeDynForMotion)
          : THREE.MathUtils.lerp(0.046, 0.028, rig.activeDynForMotion)
        : palmMovingDown
          ? 0.026
          : 0.036;
      const palmMaxSpeed = rig.showDynamics
        ? palmMovingDown
          ? THREE.MathUtils.lerp(2.0, 4.4, rig.activeDynForMotion)
          : 2.8
        : palmMovingDown
          ? 3.2
          : 2.8;
      this.stepCriticallyDampedAxis(
        rig.displayPalmY,
        targetPalmY,
        rig.displayPalmVelY,
        palmTau,
        palmMaxSpeed,
        dt,
      );
      rig.displayPalmY = Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, this.tmpDampPos);
      rig.displayPalmVelY = this.tmpDampVel;
      // Bound vertical lag when the hands pass over or close to one another.
      const otherHandRig = rig.hand === 'left' ? this.rightRig : this.leftRig;
      const handsNear =
        otherHandRig.loaded &&
        !otherHandRig.lastMuted &&
        otherHandRig.palmGroup.visible &&
        ((rig.hasActive &&
          otherHandRig.hasActive &&
          (rig.hand === 'left'
            ? rig.activeMeanX > otherHandRig.activeMeanX + CROSSING_TRIGGER_GAP_X
            : otherHandRig.activeMeanX > rig.activeMeanX + CROSSING_TRIGGER_GAP_X)) ||
          (rig.hand === 'left'
            ? otherHandRig.palmCenter.x - rig.palmCenter.x < 3.1
            : rig.palmCenter.x - otherHandRig.palmCenter.x < 3.1));
      if (handsNear || (concertFingering && rig.hasActive)) {
        const maxLagY = handsNear ? 0.10 : 0.18;
        rig.displayPalmY = THREE.MathUtils.clamp(rig.displayPalmY, targetPalmY - maxLagY, targetPalmY + maxLagY);
      }
      rig.palmCenter.y = rig.displayPalmY;
      rig.palmGroup.position.y = rig.displayPalmY;
    }
    const palmDeltaY = rig.displayPalmY - prevPalmY;

    for (let i = 0; i < rig.chains.length; i++) {
      const ch = rig.chains[i];
      // Convert exact post-Pass-4 fingertip target into aligned palm-local meter space:
      // active fingers track world key target (zero slide); idle fingers on interp frames track palm-local target (zero jelly)
      if (isInterpFrame && !ch.isActive) {
        this.tmpSolvedTipLocal.copy(ch.solvedTargetTipLocal);
      } else {
        this.tmpSolvedTipLocal
          .copy(isInterpFrame ? ch.solvedTargetTipWorld : ch.lastTipWorld)
          .sub(rig.palmCenter)
          .applyQuaternion(this.tmpInvPalmQuat);
        this.tmpSolvedTipLocal.x *= invScaleX;
        this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
        this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
      }

      if (snapImmediate || !ch.displayTipInit) {
        ch.displayTipLocal.copy(this.tmpSolvedTipLocal);
        ch.displayTipVelLocal.set(0, 0, 0);
        ch.displayTipInit = true;
        ch.wasActiveLastFrame = ch.isActive;
        continue;
      }

      // Compensate local Y for palm Y shift so vertical spring regulates true world-space fingertip speed
      // while keeping X/Z strictly palm-local (zero horizontal rubber/jelly lag during palm glides).
      ch.displayTipLocal.y -= palmDeltaY * INV_HAND_SCALE;

      const movingDown = this.tmpSolvedTipLocal.y < ch.displayTipLocal.y - 1e-4;
      let tauX: number;
      let tauY: number;
      let tauZ: number;
      let maxSpeedYWorld: number;
      let maxSpeedXZWorld: number;

      if (ch.isActive) {
        if (movingDown) {
          // Velocity-scaled downstroke synchronized with keybed depression (gentle sink for pp, crisp drop for ff)
          if (rig.showDynamics) {
            const d = mapDynamicIntensity(ch.targetVelocity);
            tauX = THREE.MathUtils.lerp(0.024, 0.010, d);
            tauY = THREE.MathUtils.lerp(0.036, 0.009, d);
            tauZ = THREE.MathUtils.lerp(0.028, 0.012, d);
            maxSpeedYWorld = THREE.MathUtils.lerp(2.2, 7.4, d);
            maxSpeedXZWorld = 10.0;
          } else {
            tauX = 0.014;
            tauY = 0.018;
            tauZ = 0.016;
            maxSpeedYWorld = 5.2;
            maxSpeedXZWorld = 10.0;
          }
        } else {
          // Steady active hold tracking live keybed
          tauX = 0.016;
          tauY = 0.018;
          tauZ = 0.018;
          maxSpeedYWorld = 3.8;
          maxSpeedXZWorld = 10.0;
        }
      } else if (ch.isReattacking) {
        // Continuous same-key reattack bounce arc
        tauX = 0.018;
        tauY = 0.020;
        tauZ = 0.020;
        maxSpeedYWorld = 4.2;
        maxSpeedXZWorld = 8.0;
      } else if (!movingDown) {
        // Release & upward lift: lift Y cleanly first before retracting Z over black keys
        tauX = 0.040;
        tauY = 0.036;
        tauZ = 0.050;
        maxSpeedYWorld = 3.6;
        maxSpeedXZWorld = 7.5;
      } else {
        // Idle preparatory descent & horizontal glide
        tauX = 0.034;
        tauY = 0.032;
        tauZ = 0.038;
        maxSpeedYWorld = 3.6;
        maxSpeedXZWorld = 7.5;
      }

      this.stepCriticallyDampedAxis(
        ch.displayTipLocal.x,
        this.tmpSolvedTipLocal.x,
        ch.displayTipVelLocal.x,
        tauX,
        maxSpeedXZWorld * invScaleX,
        dt,
      );
      ch.displayTipLocal.x = this.tmpDampPos;
      ch.displayTipVelLocal.x = this.tmpDampVel;

      this.stepCriticallyDampedAxis(
        ch.displayTipLocal.y,
        this.tmpSolvedTipLocal.y,
        ch.displayTipVelLocal.y,
        tauY,
        maxSpeedYWorld * INV_HAND_SCALE,
        dt,
      );
      ch.displayTipLocal.y = this.tmpDampPos;
      ch.displayTipVelLocal.y = this.tmpDampVel;

      this.stepCriticallyDampedAxis(
        ch.displayTipLocal.z,
        this.tmpSolvedTipLocal.z,
        ch.displayTipVelLocal.z,
        tauZ,
        maxSpeedXZWorld * INV_HAND_SCALE,
        dt,
      );
      ch.displayTipLocal.z = this.tmpDampPos;
      ch.displayTipVelLocal.z = this.tmpDampVel;

      if (concertFingering) {
        // Limit fingertip lag during leaps, keeping pressed fingers closest to the solved contact.
        const remaining = ch.displayTipLocal.distanceTo(this.tmpSolvedTipLocal) * scaleX;
        const margin = ch.isActive ? 0.001 : 0.012;
        if (remaining > margin) {
          ch.displayTipLocal.lerp(this.tmpSolvedTipLocal, 1 - margin / remaining);
          ch.displayTipVelLocal.multiplyScalar(margin / remaining);
        }
      }
      ch.wasActiveLastFrame = ch.isActive;

      // Re-solve chain ONLY when smoothed display tip actually differs from the currently solved local tip
      if (ch.displayTipLocal.distanceToSquared(ch.solvedTipAligned) > 4e-9) {
        this.solveFingerChain(rig, ch, ch.displayTipLocal, ch.lastSolvedPhi, ch.lastSolvedMaxSplay);
        this.cacheChainWorldJoints(rig, ch, scaleX);
        if (concertFingering && ch.isActive && !ch.lastIsBlack) {
          this.refineActiveWhiteKeyAlley(rig, ch, scaleX, invScaleX, ch.lastSolvedPhi);
        }
      } else if (Math.abs(palmDeltaY) > 1e-5 || isInterpFrame) {
        // Palm translated while local finger pose stayed converged: refresh cached world joints without re-solving IK
        this.tmpJ1.copy(ch.solvedJ1Aligned);
        this.tmpJ2.copy(ch.solvedJ2Aligned);
        this.tmpTip.copy(ch.solvedTipAligned);
        this.cacheChainWorldJoints(rig, ch, scaleX);
      }
    }
  }

  /**
   * Shared zero-allocation 3D two-hand capsule & palm-sphere overlap probe used by
   * Pass 4 (`enforceTwoHand3DClearance`) and post-Pass-5 convergence.
   */
  private findWorstTwoHandCollision(
    left: HandRig,
    right: HandRig,
  ): { worstPen: number; kind: 'ff' | 'pf' | 'fp' | 'pp'; fL: number; fR: number } {
    const fillPalmSpheres = (rig: HandRig, out: [THREE.Vector3, THREE.Vector3, THREE.Vector3], qOut: THREE.Quaternion) => {
      this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
      qOut.setFromEuler(this.tmpEuler);
      for (let i = 0; i < PALM_COLLISION_SPHERES.length; i++) {
        const s = PALM_COLLISION_SPHERES[i];
        out[i]
          .set(s.x * rig.sign * rig.currentPalmSpreadX, s.y, s.z)
          .applyQuaternion(qOut)
          .add(rig.palmCenter);
      }
    };

    fillPalmSpheres(left, this.tmpLeftPalmSpheres, this.tmpQuatL);
    fillPalmSpheres(right, this.tmpRightPalmSpheres, this.tmpQuatR);
    let worstPen = 0;
    let kind: 'ff' | 'pf' | 'fp' | 'pp' = 'ff';
    let fL = -1;
    let fR = -1;

    for (let i = 0; i < 5; i++) {
      const cL = left.chains[i];
      const rL = PHALANX_CAPSULE_R[cL.finger];
      for (let j = 0; j < 5; j++) {
        const cR = right.chains[j];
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
              kind = 'ff';
              fL = i;
              fR = j;
            }
          }
        }
      }
    }

    for (let p = 0; p < PALM_COLLISION_SPHERES.length; p++) {
      const spL = this.tmpLeftPalmSpheres[p];
      const radL = PALM_COLLISION_SPHERES[p].r;
      const spR = this.tmpRightPalmSpheres[p];
      const radR = PALM_COLLISION_SPHERES[p].r;
      for (let j = 0; j < 5; j++) {
        const cR = right.chains[j];
        const rR = PHALANX_CAPSULE_R[cR.finger];
        for (let sR = 0; sR < 3; sR++) {
          const b0 = sR === 0 ? cR.lastJ0World : sR === 1 ? cR.lastJ1World : cR.lastJ2World;
          const b1 = sR === 0 ? cR.lastJ1World : sR === 1 ? cR.lastJ2World : cR.lastTipWorld;
          const pen = radL + rR[sR] - pointSegDist3D(spL, b0, b1);
          if (pen > worstPen) { worstPen = pen; kind = 'pf'; fL = -1; fR = j; }
        }
        const cL = left.chains[j];
        const rL = PHALANX_CAPSULE_R[cL.finger];
        for (let sL = 0; sL < 3; sL++) {
          const a0 = sL === 0 ? cL.lastJ0World : sL === 1 ? cL.lastJ1World : cL.lastJ2World;
          const a1 = sL === 0 ? cL.lastJ1World : sL === 1 ? cL.lastJ2World : cL.lastTipWorld;
          const pen = radR + rL[sL] - pointSegDist3D(spR, a0, a1);
          if (pen > worstPen) { worstPen = pen; kind = 'fp'; fL = j; fR = -1; }
        }
      }
      for (let q = 0; q < PALM_COLLISION_SPHERES.length; q++) {
        const pen = radL + PALM_COLLISION_SPHERES[q].r - spL.distanceTo(this.tmpRightPalmSpheres[q]);
        if (pen > worstPen) { worstPen = pen; kind = 'pp'; fL = -1; fR = -1; }
      }
    }
    return { worstPen, kind, fL, fR };
  }

  /**
   * Post-Pass-5 non-penetration convergence: if critically-damped display smoothing lags into a
   * 3D two-hand overlap after Pass 4 already solved a clear pose, advance only the colliding
   * idle finger(s) or palm height along the path toward their post-Pass-4 targets until clear.
   */
  private resolvePostPass5TwoHandOverlap(left: HandRig, right: HandRig, isPlaying: boolean): boolean {
    if (!isPlaying || !left.loaded || !right.loaded || !left.palmGroup.visible || !right.palmGroup.visible) {
      return false;
    }
    const isTrueCrossing =
      left.hasActive && right.hasActive && left.activeMeanX > right.activeMeanX + CROSSING_TRIGGER_GAP_X;
    if (!isTrueCrossing && right.palmCenter.x - left.palmCenter.x > 3.1) return false;

    const advanceChain = (rig: HandRig, idx: number, alpha: number) => {
      const ch = rig.chains[idx];
      const scaleX = HAND_SCALE * rig.currentPalmSpreadX;
      const invScaleX = 1 / scaleX;
      this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
      this.tmpPalmQuat.setFromEuler(this.tmpEuler);
      this.tmpInvPalmQuat.copy(this.tmpPalmQuat).invert();
      if (!ch.isActive) {
        this.tmpSolvedTipLocal.copy(ch.solvedTargetTipLocal);
      } else {
        this.tmpSolvedTipLocal
          .copy(ch.solvedTargetTipWorld)
          .sub(rig.palmCenter)
          .applyQuaternion(this.tmpInvPalmQuat);
        this.tmpSolvedTipLocal.x *= invScaleX;
        this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
        this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
      }
      ch.displayTipLocal.lerp(this.tmpSolvedTipLocal, alpha);
      ch.displayTipVelLocal.multiplyScalar(1 - alpha);
      this.solveFingerChain(rig, ch, ch.displayTipLocal, ch.lastSolvedPhi, ch.lastSolvedMaxSplay);
      this.cacheChainWorldJoints(rig, ch, scaleX);
    };

    const advancePalmY = (rig: HandRig, alpha: number) => {
      const prevY = rig.displayPalmY;
      const targetY = rig.solvedTargetPalmPos.y;
      if (Math.abs(targetY - prevY) < 1e-4) return false;
      rig.displayPalmY = THREE.MathUtils.lerp(prevY, targetY, alpha);
      rig.displayPalmVelY *= 1 - alpha;
      rig.palmCenter.y = rig.displayPalmY;
      rig.palmGroup.position.y = rig.displayPalmY;
      const dy = rig.displayPalmY - prevY;
      const scaleX = HAND_SCALE * rig.currentPalmSpreadX;
      const invScaleX = 1 / scaleX;
      this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
      this.tmpPalmQuat.setFromEuler(this.tmpEuler);
      this.tmpInvPalmQuat.copy(this.tmpPalmQuat).invert();
      for (let i = 0; i < 5; i++) {
        const ch = rig.chains[i];
        if (ch.isActive) {
          this.tmpSolvedTipLocal
            .copy(ch.solvedTargetTipWorld)
            .sub(rig.palmCenter)
            .applyQuaternion(this.tmpInvPalmQuat);
          this.tmpSolvedTipLocal.x *= invScaleX;
          this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
          this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
          ch.displayTipLocal.lerp(this.tmpSolvedTipLocal, alpha);
        } else {
          ch.displayTipLocal.y -= dy * INV_HAND_SCALE;
          ch.displayTipLocal.lerp(ch.solvedTargetTipLocal, alpha);
        }
        ch.displayTipVelLocal.multiplyScalar(1 - alpha);
        this.solveFingerChain(rig, ch, ch.displayTipLocal, ch.lastSolvedPhi, ch.lastSolvedMaxSplay);
        this.cacheChainWorldJoints(rig, ch, scaleX);
      }
      return true;
    };

    const leftHold = left.holdDurationSec ?? 0;
    const rightHold = right.holdDurationSec ?? 0;
    const leftPlanted = left.hasActive && leftHold > 0.08 && leftHold > rightHold + 0.06;
    const rightPlanted = right.hasActive && rightHold > 0.08 && rightHold > leftHold + 0.06;

    let modified = false;
    for (let iter = 0; iter < 6; iter++) {
      const hit = this.findWorstTwoHandCollision(left, right);
      if (hit.worstPen <= 0.012) break;
      const alpha = Math.min(1, 0.45 + iter * 0.22);
      const lIdle = hit.fL >= 0 && !left.chains[hit.fL].isActive;
      const rIdle = hit.fR >= 0 && !right.chains[hit.fR].isActive;
      let stepped = false;
      if (lIdle || rIdle) {
        if (leftPlanted && rIdle) {
          advanceChain(right, hit.fR, alpha);
          stepped = true;
          if (lIdle && this.findWorstTwoHandCollision(left, right).worstPen > 0.012) {
            advanceChain(left, hit.fL, alpha);
          }
        } else if (rightPlanted && lIdle) {
          advanceChain(left, hit.fL, alpha);
          stepped = true;
          if (rIdle && this.findWorstTwoHandCollision(left, right).worstPen > 0.012) {
            advanceChain(right, hit.fR, alpha);
          }
        } else {
          if (lIdle) { advanceChain(left, hit.fL, alpha); stepped = true; }
          if (rIdle) { advanceChain(right, hit.fR, alpha); stepped = true; }
        }
      }
      if (!stepped || this.findWorstTwoHandCollision(left, right).worstPen > 0.012) {
        const movedL = !leftPlanted ? advancePalmY(left, alpha) : false;
        const movedR = !rightPlanted ? advancePalmY(right, alpha) : false;
        if (!movedL && !movedR) {
          if (leftPlanted) advancePalmY(left, alpha);
          if (rightPlanted) advancePalmY(right, alpha);
        }
        if (hit.fL >= 0 && left.chains[hit.fL].isActive) advanceChain(left, hit.fL, alpha);
        if (hit.fR >= 0 && right.chains[hit.fR].isActive) advanceChain(right, hit.fR, alpha);
        stepped = true;
      }
      if (stepped) modified = true;
    }
    return modified;
  }

  /**
   * Re-solves all 5 finger chains of a single rig in-place after its palm pose has been adjusted
   * during Pass 4 two-hand 3D clearance, preserving exact pressed-key contact, splay cones & key bounds.
   */
  private reSolveRigForPalm(rig: HandRig, otherRig: HandRig, zBias = 0): void {
    let spreadX = rig.currentPalmSpreadX;
    let scaleX = HAND_SCALE * spreadX;
    let invScaleX = 1 / scaleX;
    const margins = rig.hand === 'left' ? this.tmpLeftIdleMargins : this.tmpRightIdleMargins;
    const phis = rig.hand === 'left' ? this.tmpLeftDesiredPhis : this.tmpRightDesiredPhis;

    if (rig.hasActive) {
      const minZReach = this.computeMinAllowedPalmZ(rig, true);
      const minZ = this.computeMinAllowedPalmZ(rig, false);
      const maxZ = this.computeMaxAllowedPalmZ(rig);
      if (minZ <= maxZ) {
        rig.palmCenter.z = THREE.MathUtils.clamp(rig.palmCenter.z, minZ, maxZ);
      } else {
        rig.palmCenter.z = Math.max(minZReach, Math.min(rig.palmCenter.z, maxZ));
      }
      const maxSafeY = this.computeMaxSafePalmY(rig, zBias);
      if (rig.palmCenter.y > maxSafeY) {
        rig.palmCenter.y = maxSafeY;
      }
      const cone = this.computeSplayConeInterval(rig, spreadX, rig.currentYaw, rig.palmCenter.z, rig.palmCenter.y, zBias);
      if (cone.loX <= cone.hiX) {
        rig.palmCenter.x = THREE.MathUtils.clamp(rig.palmCenter.x, cone.loX, cone.hiX);
      } else {
        rig.palmCenter.x = 0.5 * (cone.loX + cone.hiX);
      }
    }

    const syncPalmPose = () => {
      this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
      this.tmpPalmQuat.setFromEuler(this.tmpEuler);
      const lift = this.enforcePalmUndersideClearance(rig, this.tmpPalmQuat, rig.palmCenter, spreadX, PALM_CLEARANCE_MARGIN * 0.65);
      if (lift > 0) rig.palmCenter.y += lift;
      this.tmpInvPalmQuat.copy(this.tmpPalmQuat).invert();
      rig.palmGroup.position.copy(rig.palmCenter);
      rig.palmGroup.quaternion.copy(this.tmpPalmQuat);
      rig.palmGroup.scale.set(spreadX, 1, 1);
    };

    const solveActiveFingers = () => {
      for (let i = 0; i < 5; i++) {
        const ch = rig.chains[i];
        if (!ch.isActive || ch.lastActiveMidi === null) continue;
        const f = ch.finger;
        const spec = getCachedKeySpec(ch.lastActiveMidi);
        let semitonePushX = 0;
        let semitoneWhiteApron = false;
        let semitoneBlackDeep = false;
        let whiteAdjZShift = 0;
        for (let adjDir = -1; adjDir <= 1; adjDir += 2) {
          const adjF = f + adjDir;
          if (adjF < 1 || adjF > 5) continue;
          const adjNote = rig.activeByFinger[adjF];
          if (!adjNote) continue;
          const adjSpec = getCachedKeySpec(adjNote.midi);
          const dxAdj = spec.x - adjSpec.x;
          if (adjNote.midi === ch.lastActiveMidi) {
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
          } else if (!spec.isBlack && !adjSpec.isBlack && Math.abs(dxAdj) <= WHITE_KEY_PITCH + 0.025) {
            const dir = dxAdj >= 0 ? 1 : -1;
            semitonePushX += dir * 0.022;
            whiteAdjZShift += f === 3 ? -0.07 : f === 2 || f === 4 ? 0.07 : 0;
          }
        }
        // Opposite-hand shared key lateral edge offset so opposing thumbs/fingers never occupy the same point
        let sharedOtherKey = false;
        if (otherRig.hasActive) {
          for (let k = 0; k < otherRig.activeNotes.length; k++) {
            if (otherRig.activeNotes[k].midi === ch.lastActiveMidi) {
              sharedOtherKey = true;
              semitonePushX += rig.sign * 0.052;
              break;
            }
          }
        }
        semitonePushX = THREE.MathUtils.clamp(semitonePushX, -WHITE_KEY_PITCH * 0.24, WHITE_KEY_PITCH * 0.24);
        const keyFrontLimit = spec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.075 : KEY_FRONT_Z - 0.05;
        const pc = ((ch.lastActiveMidi % 12) + 12) % 12;
        const thumbCanGoDeep = pc === 0 || pc === 4 || pc === 5 || pc === 11;
        const thumbSafeBackLim =
          thumbCanGoDeep && zBias < 0
            ? KEY_BACK_Z + 0.26
            : sharedOtherKey && thumbCanGoDeep
              ? BLACK_KEY_FRONT_Z + 0.03
              : BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.015;
        const apronMinZ = semitoneWhiteApron ? WHITE_APRON_MIN_Z + 0.14 : WHITE_APRON_MIN_Z;
        const baseZ = spec.isBlack
          ? zBias < 0 || semitoneBlackDeep
            ? KEY_BACK_Z + BLACK_KEY_DEPTH * 0.26
            : zBias > 0 || ch.isThumb
              ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.08
              : KEY_BACK_Z + BLACK_KEY_DEPTH * 0.52
          : zBias < 0
            ? ch.isThumb
              ? thumbSafeBackLim
              : KEY_BACK_Z + 0.26
            : zBias > 0 || semitoneWhiteApron
              ? KEY_FRONT_Z - 0.07
              : THREE.MathUtils.clamp(KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f] + whiteAdjZShift, KEY_BACK_Z + 0.24, keyFrontLimit);
        ch.lastKeyZ = THREE.MathUtils.clamp(
          baseZ,
          spec.isBlack ? KEY_BACK_Z + 0.125 : ch.isThumb ? thumbSafeBackLim : KEY_BACK_Z + 0.24,
          keyFrontLimit,
        );
        this.tmpVecB.set(spec.x + semitonePushX, ch.lastStrikeY + ACTIVE_TIP_Y_PAD[f], ch.lastKeyZ);
        this.tmpSolvedTipLocal.copy(this.tmpVecB).sub(rig.palmCenter).applyQuaternion(this.tmpInvPalmQuat);
        this.tmpSolvedTipLocal.x *= invScaleX;
        this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
        this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;

        // Slide cleanly along the key axis inside physical key bounds for the updated palm position
        const j0Aligned = ch.restPosAligned[0];
        const delta = this.tmpVecA.subVectors(this.tmpSolvedTipLocal, j0Aligned);
        const totalL = ch.lengths[0] + ch.lengths[1] + ch.lengths[2];
        const lateralSq = delta.x * delta.x + delta.y * delta.y;
        const maxReach = totalL * 0.985;
        const maxDepth = Math.sqrt(Math.max(0, maxReach * maxReach - lateralSq));
        const minComfortR = totalL * (ch.isThumb ? 0.82 : semitoneWhiteApron ? 0.68 : 0.72);
        const minComfortDepth = Math.sqrt(Math.max(0, minComfortR * minComfortR - lateralSq));
        const idealR = totalL * (ch.isThumb ? 0.88 : spec.isBlack ? 0.88 : 0.76);
        const idealDepth = Math.sqrt(Math.max(0, idealR * idealR - lateralSq));
        const currentDepth = -delta.z;
        let desiredDepth = currentDepth;
        if (currentDepth > maxDepth) {
          desiredDepth = maxDepth;
        } else if (currentDepth < minComfortDepth) {
          desiredDepth = Math.min(maxDepth, spec.isBlack || ch.isThumb ? idealDepth : minComfortDepth);
        }
        let keyBackLimit = spec.isBlack
          ? KEY_BACK_Z + 0.125
          : ch.isThumb
            ? thumbSafeBackLim
            : zBias < 0
              ? KEY_BACK_Z + 0.24
              : apronMinZ;
        if (!spec.isBlack && keyBackLimit === apronMinZ) {
          const apronShift = apronMinZ - ch.lastKeyZ;
          const depthAtApron = currentDepth - apronShift * INV_HAND_SCALE;
          if (depthAtApron < minComfortDepth) {
            keyBackLimit = KEY_BACK_Z + 0.24;
          }
        }
        const rawShift = (currentDepth - desiredDepth) * HAND_SCALE;
        const shift = THREE.MathUtils.clamp(rawShift, keyBackLimit - ch.lastKeyZ, keyFrontLimit - ch.lastKeyZ);
        if (Math.abs(shift) > 1e-6) {
          this.tmpVecA.set(0, 0, shift * INV_HAND_SCALE).applyQuaternion(this.tmpInvPalmQuat);
          this.tmpVecA.x /= spreadX;
          this.tmpSolvedTipLocal.add(this.tmpVecA);
          ch.lastKeyZ += shift;
        }
        if (!spec.isBlack) {
          const rawSlot = getWhiteKeySlotOffsetX(ch.lastActiveMidi, ch.lastKeyZ);
          const maxOff = whiteKeyOffsetLimit(ch.isThumb, rig.activeNotes);
          const extraOff = THREE.MathUtils.clamp(semitonePushX + rawSlot, -maxOff, maxOff) - semitonePushX;
          if (Math.abs(extraOff) > 1e-5) {
            this.tmpVecA.set(extraOff * INV_HAND_SCALE, 0, 0).applyQuaternion(this.tmpInvPalmQuat);
            this.tmpVecA.x /= spreadX;
            this.tmpSolvedTipLocal.add(this.tmpVecA);
          }
        }
        this.solveFingerChain(rig, ch, this.tmpSolvedTipLocal, phis[i]);
        this.cacheChainWorldJoints(rig, ch, scaleX);
        ch.lastKeyZ = ch.lastTipWorld.z;
        this.refineActiveWhiteKeyAlley(rig, ch, scaleX, invScaleX, phis[i], zBias >= 0);
      }
    };

    syncPalmPose();
    solveActiveFingers();

    // Guarantee zero active key-surface float, black/white key Z bounds, and fingertip X bounds after palm adjustment
    if (rig.hasActive) {
      const floorY = WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET;
      const minZReachLim = this.computeMinAllowedPalmZ(rig, true);
      const maxZLim = this.computeMaxAllowedPalmZ(rig);
      const evalActiveScore = () => {
        let maxFloat = 0;
        let maxErrX = 0;
        let worstDx = 0;
        let worstTipZ = 0;
        let anyClamped = false;
        let anyCramped = false;
        let zFix = 0;
        for (let i = 0; i < 5; i++) {
          const ch = rig.chains[i];
          if (!ch.isActive || ch.lastActiveMidi === null) continue;
          const spec = getCachedKeySpec(ch.lastActiveMidi);
          const tipBot = ch.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[ch.finger];
          const flt = tipBot - ch.lastStrikeY - 0.035;
          if (flt > maxFloat) maxFloat = flt;
          const dx = spec.x - ch.lastTipWorld.x;
          const overX = Math.abs(dx) - WHITE_KEY_PITCH * 0.288;
          if (overX > maxErrX) {
            maxErrX = overX;
            worstDx = dx;
            worstTipZ = ch.lastTipWorld.z;
          }
          const totalScene = (ch.lengths[0] + ch.lengths[1] + ch.lengths[2]) * HAND_SCALE;
          const tipDist = ch.lastTipWorld.distanceTo(ch.lastJ0World);
          if (
            Math.abs(ch.lastTipWorld.y - (ch.lastStrikeY + ACTIVE_TIP_Y_PAD[ch.finger])) > 0.012 ||
            tipDist >= totalScene * 0.965
          ) {
            anyClamped = true;
          }
          if (overX > 0 && (tipDist < totalScene * 0.74 || ch.lastJ0World.z - ch.lastTipWorld.z < 0.28)) {
            anyCramped = true;
          }
          if (spec.isBlack) {
            if (ch.lastTipWorld.z < KEY_BACK_Z + 0.085) zFix = Math.max(zFix, KEY_BACK_Z + 0.13 - ch.lastTipWorld.z);
            else if (ch.lastTipWorld.z > KEY_BACK_Z + BLACK_KEY_DEPTH - 0.005) zFix = Math.min(zFix, KEY_BACK_Z + BLACK_KEY_DEPTH - 0.075 - ch.lastTipWorld.z);
          } else {
            if (ch.lastTipWorld.z < KEY_BACK_Z + 0.145) zFix = Math.max(zFix, KEY_BACK_Z + 0.19 - ch.lastTipWorld.z);
            else if (ch.lastTipWorld.z > KEY_FRONT_Z - 0.03) zFix = Math.min(zFix, KEY_FRONT_Z - 0.08 - ch.lastTipWorld.z);
          }
        }
        const score = maxFloat * 8 + maxErrX * 4 + Math.abs(zFix) * 4;
        return { maxFloat, maxErrX, worstDx, worstTipZ, anyClamped, anyCramped, zFix, score };
      };
      let m = evalActiveScore();
      let bestScore = m.score;
      let bestPx = rig.palmCenter.x, bestPy = rig.palmCenter.y, bestPz = rig.palmCenter.z;
      let bestYaw = rig.currentYaw, bestSpread = spreadX;
      for (let fixIter = 0; fixIter < 5; fixIter++) {
        if (m.maxFloat <= 0 && m.maxErrX <= 0 && Math.abs(m.zFix) < 1e-4) break;
        const dropY = Math.max(
          m.maxFloat > 0 ? m.maxFloat + 0.035 : 0,
          m.maxErrX > 0 && (m.anyClamped || fixIter >= 1) ? Math.min(0.065, m.maxErrX * 0.9 + 0.035) : 0,
        );
        if (dropY > 0) rig.palmCenter.y = Math.max(floorY, rig.palmCenter.y - dropY);
        if (m.anyCramped) {
          rig.palmCenter.z = Math.min(maxZLim, rig.palmCenter.z + 0.08);
          rig.currentYaw *= 0.6;
        } else if (m.maxErrX > 0 && m.anyClamped && m.worstTipZ < -0.25) {
          rig.palmCenter.z = Math.max(minZReachLim, rig.palmCenter.z - 0.07);
        }
        if (m.maxErrX > 0) {
          if (spreadX < MAX_PALM_SPREAD_X) {
            rig.currentPalmSpreadX = MAX_PALM_SPREAD_X;
            spreadX = MAX_PALM_SPREAD_X;
            scaleX = HAND_SCALE * spreadX;
            invScaleX = 1 / scaleX;
          }
          rig.palmCenter.x += m.worstDx * 0.78;
          if (!m.anyCramped && Math.abs(rig.currentYaw) > 0.04) rig.currentYaw *= 0.55;
        }
        if (Math.abs(m.zFix) >= 1e-4) {
          rig.palmCenter.z += m.zFix;
        }
        let coneFix = this.computeSplayConeInterval(rig, spreadX, rig.currentYaw, rig.palmCenter.z, rig.palmCenter.y, zBias);
        if (coneFix.loX > coneFix.hiX && m.maxErrX > 0) {
          let bestGap = coneFix.loX - coneFix.hiX;
          let candBestYaw = rig.currentYaw;
          for (let k = -6; k <= 6; k++) {
            const cy = k * 0.04;
            const c = this.computeSplayConeInterval(rig, spreadX, cy, rig.palmCenter.z, rig.palmCenter.y, zBias);
            const g = Math.max(0, c.loX - c.hiX);
            if (g < bestGap - 1e-4) {
              bestGap = g;
              candBestYaw = cy;
              coneFix = c;
            }
          }
          rig.currentYaw = candBestYaw;
        }
        if (coneFix.loX <= coneFix.hiX) {
          rig.palmCenter.x = THREE.MathUtils.clamp(rig.palmCenter.x, coneFix.loX, coneFix.hiX);
        } else {
          rig.palmCenter.x = 0.5 * (coneFix.loX + coneFix.hiX);
        }
        syncPalmPose();
        solveActiveFingers();
        m = evalActiveScore();
        if (m.score < bestScore - 1e-5) {
          bestScore = m.score;
          bestPx = rig.palmCenter.x; bestPy = rig.palmCenter.y; bestPz = rig.palmCenter.z;
          bestYaw = rig.currentYaw; bestSpread = spreadX;
        }
      }
      if (m.score > bestScore + 1e-5) {
        rig.palmCenter.set(bestPx, bestPy, bestPz);
        rig.currentYaw = bestYaw;
        rig.currentPalmSpreadX = bestSpread;
        spreadX = bestSpread;
        scaleX = HAND_SCALE * spreadX;
        invScaleX = 1 / scaleX;
        syncPalmPose();
        solveActiveFingers();
      }
    }
    for (let i = 0; i < 5; i++) {
      const ch = rig.chains[i];
      if (ch.isActive) continue;
      this.tmpSolvedTipLocal.copy(ch.currentTipLocal);
      if (ch.isThumb) {
        this.tmpClearWorld
          .set(this.tmpSolvedTipLocal.x * scaleX, this.tmpSolvedTipLocal.y * HAND_SCALE, this.tmpSolvedTipLocal.z * HAND_SCALE)
          .applyQuaternion(this.tmpPalmQuat)
          .add(rig.palmCenter);
        const maxOff = WHITE_KEY_PITCH * 4.1;
        const clampedX = THREE.MathUtils.clamp(this.tmpClearWorld.x, rig.palmCenter.x - maxOff, rig.palmCenter.x + maxOff);
        if (Math.abs(clampedX - this.tmpClearWorld.x) > 1e-5) {
          this.tmpClearWorld.x = clampedX;
          this.tmpSolvedTipLocal.copy(this.tmpClearWorld).sub(rig.palmCenter).applyQuaternion(this.tmpInvPalmQuat);
          this.tmpSolvedTipLocal.x *= invScaleX;
          this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
          this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
        }
      }
      this.liftIdleTipLocalAboveKeys(rig, ch.finger, this.tmpSolvedTipLocal, scaleX, invScaleX, margins[i]);
      this.solveFingerChain(rig, ch, this.tmpSolvedTipLocal, phis[i]);
      this.applyIdleFingerClearance(rig, ch, phis[i], scaleX, invScaleX, margins[i]);
      this.cacheChainWorldJoints(rig, ch, scaleX);
    }
    this.enforceInterFingerSeparation(rig, otherRig, scaleX, invScaleX, margins, phis);
    for (let i = 0; i < 5; i++) {
      const ch = rig.chains[i];
      const idx = ch.finger - 1;
      if (rig.auraVisible[idx]) {
        const auraY = ch.isActive
          ? Math.max(WHITE_KEY_TOP_Y + 0.008, ch.lastTipWorld.y - 0.032)
          : Math.max(WHITE_KEY_TOP_Y + 0.008, ch.lastTipWorld.y - 0.05);
        rig.auraX[idx] = ch.lastTipWorld.x;
        rig.auraY[idx] = auraY;
        rig.auraZ[idx] = ch.lastTipWorld.z;
      }
      if (rig.badgeVisible[idx] && ch.isActive && !rig.chordBadge) {
        rig.badgeX[idx] = ch.lastTipWorld.x;
        rig.badgeY[idx] = Math.max(ch.lastTipWorld.y + 0.34, ch.lastJ1World.y + 0.2);
        rig.badgeZ[idx] = ch.lastTipWorld.z - 0.02;
      }
    }
  }

  /**
   * Pass 4: post-solve exact 3D capsule & palm-sphere separation between left and right hands.
   * Idle fingers yield cleanly first; active-active tight pairs use bounded Z/Y stagger and
   * splay-cone-safe palm offsets so fingers stay glued to their keys with zero 3D overlap.
   */
  private enforceTwoHand3DClearance(left: HandRig, right: HandRig, isPlaying = false): void {
    const isTrueCrossing =
      left.hasActive && right.hasActive && left.activeMeanX > right.activeMeanX + CROSSING_TRIGGER_GAP_X;
    if (!isTrueCrossing && right.palmCenter.x - left.palmCenter.x > 3.1) {
      this.lastPass4UpperHand = null;
      return;
    }
    const leftHold = left.holdDurationSec ?? 0;
    const rightHold = right.holdDurationSec ?? 0;
    const leftPlanted = isPlaying && left.hasActive && leftHold > 0.08 && leftHold > rightHold + 0.06;
    const rightPlanted = isPlaying && right.hasActive && rightHold > 0.08 && rightHold > leftHold + 0.06;

    const findWorstCollision = () => this.findWorstTwoHandCollision(left, right);

    const tuckIdleFinger = (rig: HandRig, otherRig: HandRig, idx: number, pen: number) => {
      const ch = rig.chains[idx];
      const spreadX = rig.currentPalmSpreadX;
      const scaleX = HAND_SCALE * spreadX;
      const invScaleX = 1 / scaleX;
      const margins = rig.hand === 'left' ? this.tmpLeftIdleMargins : this.tmpRightIdleMargins;
      const phis = rig.hand === 'left' ? this.tmpLeftDesiredPhis : this.tmpRightDesiredPhis;
      this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
      this.tmpPalmQuat.setFromEuler(this.tmpEuler);
      this.tmpInvPalmQuat.copy(this.tmpPalmQuat).invert();
      this.tmpVecB.copy(ch.lastTipWorld);
      const awayDir =
        rig.hasActive && otherRig.hasActive
          ? rig.activeMeanX >= otherRig.activeMeanX
            ? 1
            : -1
          : rig.palmCenter.x >= otherRig.palmCenter.x
            ? 1
            : -1;
      const sameAsSign = awayDir === rig.sign;
      const guardNeighbor = sameAsSign
        ? idx < 4
          ? rig.chains[idx + 1]
          : null
        : idx > 0
          ? rig.chains[idx - 1]
          : null;
      const thumbTuckBehind = ch.isThumb && sameAsSign && guardNeighbor !== null;
      const guardMargin = thumbTuckBehind ? 0.025 : MIN_ADJ_TIP_GAP_X + 0.02;
      const maxOutX = guardNeighbor
        ? guardNeighbor.lastTipWorld.x - awayDir * guardMargin
        : awayDir * 1e6;
      const wantX = this.tmpVecB.x + awayDir * (pen + 0.08 * THREE.MathUtils.smoothstep(pen, 0.004, 0.025));
      const clampedX = awayDir === 1 ? Math.min(wantX, maxOutX) : Math.max(wantX, maxOutX);
      const finalX = ch.isThumb
        ? THREE.MathUtils.clamp(clampedX, rig.palmCenter.x - WHITE_KEY_PITCH * 4.15, rig.palmCenter.x + WHITE_KEY_PITCH * 4.15)
        : clampedX;
      const blocked = Math.abs(wantX - finalX) > 1e-3;
      const penRamp = THREE.MathUtils.smoothstep(pen, 0.004, 0.025);
      this.tmpVecB.x = finalX;
      this.tmpVecB.y += pen + (blocked ? 0.26 : 0.14) * penRamp;
      if (thumbTuckBehind && guardNeighbor) {
        this.tmpVecB.z = Math.max(
          this.tmpVecB.z + (blocked ? 0.22 : 0.16) * penRamp,
          guardNeighbor.lastTipWorld.z + 0.44 * penRamp,
        );
      } else {
        this.tmpVecB.z += (blocked ? 0.18 : 0.12) * penRamp;
      }
      this.tmpSolvedTipLocal.copy(this.tmpVecB).sub(rig.palmCenter).applyQuaternion(this.tmpInvPalmQuat);
      this.tmpSolvedTipLocal.x *= invScaleX;
      this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
      this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
      this.liftIdleTipLocalAboveKeys(rig, ch.finger, this.tmpSolvedTipLocal, scaleX, invScaleX, margins[idx]);
      const tuckMaxSplay = ch.isThumb ? IDLE_MAX_SPLAY_RAD[1] : ACTIVE_MAX_SPLAY_RAD[ch.finger] - 0.02;
      // Stage B projection only: never write back into Stage A ch.currentTipLocal (prevents Pass 3/4 oscillation)
      this.solveFingerChain(rig, ch, this.tmpSolvedTipLocal, phis[idx], tuckMaxSplay);
      this.applyIdleFingerClearance(rig, ch, phis[idx], scaleX, invScaleX, margins[idx], tuckMaxSplay);
      this.cacheChainWorldJoints(rig, ch, scaleX);
      this.enforceInterFingerSeparation(rig, otherRig, scaleX, invScaleX, margins, phis);
    };

    const computeHeadroom = (rig: HandRig) => {
      if (rig.activeNotes.length === 0) return 10;
      const yRoom = Math.max(0, this.computeMaxSafePalmY(rig) - rig.palmCenter.y);
      const zRoom = Math.max(0, rig.palmCenter.z - this.computeMinAllowedPalmZ(rig));
      return yRoom + 0.45 * zRoom - 0.12 * rig.activeNotes.length;
    };

    let primaryUpper: HandRig =
      right.hasCrossover && !left.hasCrossover
        ? right
        : left.hasCrossover && !right.hasCrossover
          ? left
          : left.activeNotes.length === 0
            ? left
            : right.activeNotes.length === 0
              ? right
              : leftPlanted
                ? right
                : rightPlanted
                  ? left
                  : (() => {
                      const hL = computeHeadroom(left) + (this.lastPass4UpperHand === 'left' ? 0.10 : 0);
                      const hR = computeHeadroom(right) + (this.lastPass4UpperHand === 'right' ? 0.10 : 0);
                      if (hL > hR + 0.04) return left;
                      if (hR > hL + 0.04) return right;
                      if (this.lastPass4UpperHand === 'left') return left;
                      if (this.lastPass4UpperHand === 'right') return right;
                      return left.palmCenter.z < right.palmCenter.z - 0.03 ? left : right;
                    })();

    // Check whether active keys of the two hands are actually close/interlocking (otherwise keep white keys on front apron)
    let activeKeysClose = isTrueCrossing;
    if (!activeKeysClose && left.hasActive && right.hasActive) {
      for (let i = 0; i < left.activeNotes.length && !activeKeysClose; i++) {
        const lx = getCachedKeySpec(left.activeNotes[i].midi).x;
        for (let j = 0; j < right.activeNotes.length; j++) {
          const rx = getCachedKeySpec(right.activeNotes[j].midi).x;
          if (Math.abs(rx - lx) < WHITE_KEY_PITCH * 1.65) {
            activeKeysClose = true;
            break;
          }
        }
      }
    }

    let lastBiasL = 0;
    let lastBiasR = 0;
    const runPass4Role = (upper: HandRig, lower: HandRig, maxIters: number): number => {
      for (let iter = 0; iter < maxIters; iter++) {
        const hit = findWorstCollision();
        if (hit.worstPen <= 0.006) return hit.worstPen;

        // Try idle-finger tuck first; when one hand holds a steady chord, tuck the moving hand's idle finger first.
        if ((iter < 3 || hit.worstPen < 0.05) && (hit.kind === 'ff' || hit.kind === 'fp' || hit.kind === 'pf')) {
          const lIdle = hit.fL >= 0 && !left.chains[hit.fL].isActive;
          const rIdle = hit.fR >= 0 && !right.chains[hit.fR].isActive;
          if (lIdle || rIdle) {
            if (leftPlanted && rIdle) {
              tuckIdleFinger(right, left, hit.fR, hit.worstPen);
              const afterMovingTuck = findWorstCollision();
              if (afterMovingTuck.worstPen < hit.worstPen - 0.012 || afterMovingTuck.worstPen <= 0.006) continue;
              if (lIdle) tuckIdleFinger(left, right, hit.fL, afterMovingTuck.worstPen);
            } else if (rightPlanted && lIdle) {
              tuckIdleFinger(left, right, hit.fL, hit.worstPen);
              const afterMovingTuck = findWorstCollision();
              if (afterMovingTuck.worstPen < hit.worstPen - 0.012 || afterMovingTuck.worstPen <= 0.006) continue;
              if (rIdle) tuckIdleFinger(right, left, hit.fR, afterMovingTuck.worstPen);
            } else {
              if (lIdle) tuckIdleFinger(left, right, hit.fL, hit.worstPen);
              if (rIdle) tuckIdleFinger(right, left, hit.fR, hit.worstPen);
            }
            const afterTuck = findWorstCollision();
            if (afterTuck.worstPen < hit.worstPen - 0.012) continue;
          }
        }

        const useZBias = activeKeysClose || iter >= 2 || hit.kind === 'pp';
        const biasL = !useZBias ? 0 : upper === left ? -1 : 1;
        const biasR = !useZBias ? 0 : upper === right ? -1 : 1;
        lastBiasL = biasL;
        lastBiasR = biasR;

        // Advance Z first (upper deeper within splay-safe floor, lower toward front lip) to unlock vertical headroom
        const stepRamp = THREE.MathUtils.smoothstep(hit.worstPen, 0.006, 0.025);
        const zShiftStep = Math.min(0.22, hit.worstPen * 0.95 + 0.07 * stepRamp);
        const upperMinZ = this.computeMinAllowedPalmZ(upper);
        const candUpperZ = Math.max(upperMinZ, upper.palmCenter.z - zShiftStep);
        if (upper.hasActive) {
          const curCone = this.computeSplayConeInterval(upper, upper.currentPalmSpreadX, upper.currentYaw, upper.palmCenter.z, upper.palmCenter.y);
          const nextCone = this.computeSplayConeInterval(upper, upper.currentPalmSpreadX, upper.currentYaw, candUpperZ, upper.palmCenter.y);
          if (nextCone.loX <= nextCone.hiX || (nextCone.loX - nextCone.hiX) <= (curCone.loX - curCone.hiX) + 0.01) {
            upper.palmCenter.z = candUpperZ;
          }
        } else {
          upper.palmCenter.z = Math.max(KEY_BACK_Z + 0.90, upper.palmCenter.z - zShiftStep);
        }

        const lowerMaxZ = this.computeMaxAllowedPalmZ(lower);
        if (!((leftPlanted && lower === left) || (rightPlanted && lower === right))) {
          lower.palmCenter.z = Math.min(lowerMaxZ, lower.palmCenter.z + zShiftStep * 0.95);
        }

        // Separate hands outward along their actual played-key X ordering (handles both normal & crossed hands!)
        const sepDir =
          isTrueCrossing || (left.hasActive && right.hasActive && left.activeMeanX > right.activeMeanX + 0.02)
            ? -1
            : !left.hasActive && !right.hasActive && left.palmCenter.x > right.palmCenter.x + 0.02
              ? -1
              : 1;
        const pushStep = Math.min(0.24, hit.worstPen * 0.85 + 0.06 * stepRamp);
        const allowMoveLeft = !leftPlanted || iter >= 6;
        const allowMoveRight = !rightPlanted || iter >= 6;
        if (left.hasActive && allowMoveLeft) {
          const candYawL = THREE.MathUtils.clamp(left.currentYaw - sepDir * 0.05 * stepRamp, -0.24, 0.24);
          const coneYawL = this.computeSplayConeInterval(left, left.currentPalmSpreadX, candYawL, left.palmCenter.z, left.palmCenter.y, biasL);
          if (coneYawL.loX <= coneYawL.hiX) left.currentYaw = candYawL;
          const coneL = this.computeSplayConeInterval(left, left.currentPalmSpreadX, left.currentYaw, left.palmCenter.z, left.palmCenter.y, biasL);
          if (coneL.loX <= coneL.hiX) {
            left.palmCenter.x = THREE.MathUtils.clamp(left.palmCenter.x - sepDir * pushStep, coneL.loX, coneL.hiX);
          }
        } else if (!left.hasActive) {
          left.palmCenter.x -= sepDir * pushStep * 2.5;
          left.palmCenter.y = Math.min(WHITE_KEY_TOP_Y + 1.25, left.palmCenter.y + 0.16 * stepRamp);
        }
        if (right.hasActive && allowMoveRight) {
          const candYawR = THREE.MathUtils.clamp(right.currentYaw + sepDir * 0.05 * stepRamp, -0.24, 0.24);
          const coneYawR = this.computeSplayConeInterval(right, right.currentPalmSpreadX, candYawR, right.palmCenter.z, right.palmCenter.y, biasR);
          if (coneYawR.loX <= coneYawR.hiX) right.currentYaw = candYawR;
          const coneR = this.computeSplayConeInterval(right, right.currentPalmSpreadX, right.currentYaw, right.palmCenter.z, right.palmCenter.y, biasR);
          if (coneR.loX <= coneR.hiX) {
            right.palmCenter.x = THREE.MathUtils.clamp(right.palmCenter.x + sepDir * pushStep, coneR.loX, coneR.hiX);
          }
        } else if (!right.hasActive) {
          right.palmCenter.x += sepDir * pushStep * 2.5;
          right.palmCenter.y = Math.min(WHITE_KEY_TOP_Y + 1.25, right.palmCenter.y + 0.16 * stepRamp);
        }

        // Lift upper palm AFTER shifting Z so computeMaxSafePalmY unlocks full vertical clearance without float
        const liftStep = Math.min(0.24, hit.worstPen * 1.05 + 0.07 * stepRamp);
        const maxUpperY = this.computeMaxSafePalmY(upper, -1);
        upper.palmCenter.y = Math.min(maxUpperY, upper.palmCenter.y + liftStep);
        if (lower.hasActive && !((leftPlanted && lower === left) || (rightPlanted && lower === right))) {
          lower.palmCenter.y = Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, lower.palmCenter.y - 0.07 * stepRamp);
        }
        if (leftPlanted && iter >= 6) {
          left.palmCenter.z = Math.min(lowerMaxZ, left.palmCenter.z + zShiftStep * 0.45);
        } else if (rightPlanted && iter >= 6) {
          right.palmCenter.z = Math.min(lowerMaxZ, right.palmCenter.z + zShiftStep * 0.45);
        }
        this.reSolveRigForPalm(left, right, biasL);
        this.reSolveRigForPalm(right, left, biasR);
      }
      return findWorstCollision().worstPen;
    };

    const initialHit = findWorstCollision();
    if (initialHit.worstPen <= 0.006) return;

    const initLx = left.palmCenter.x, initLy = left.palmCenter.y, initLz = left.palmCenter.z, initLyaw = left.currentYaw;
    const initRx = right.palmCenter.x, initRy = right.palmCenter.y, initRz = right.palmCenter.z, initRyaw = right.currentYaw;

    const primaryLower = primaryUpper === left ? right : left;
    let chosenUpper: HandRig = primaryUpper;
    const pen1 = runPass4Role(primaryUpper, primaryLower, 10);
    if (pen1 > 0.006 && left.hasActive && right.hasActive) {
      // Primary over-under saturated: cleanly try the opposite over-under from the initial poses and keep the better one
      const res1Lx = left.palmCenter.x, res1Ly = left.palmCenter.y, res1Lz = left.palmCenter.z, res1Lyaw = left.currentYaw;
      const res1Rx = right.palmCenter.x, res1Ry = right.palmCenter.y, res1Rz = right.palmCenter.z, res1Ryaw = right.currentYaw;
      const res1BiasL = lastBiasL;
      const res1BiasR = lastBiasR;

      left.palmCenter.set(initLx, initLy, initLz);
      left.currentYaw = initLyaw;
      right.palmCenter.set(initRx, initRy, initRz);
      right.currentYaw = initRyaw;
      this.reSolveRigForPalm(left, right, 0);
      this.reSolveRigForPalm(right, left, 0);

      const pen2 = runPass4Role(primaryLower, primaryUpper, 10);
      if (pen2 < pen1 - 0.005) {
        chosenUpper = primaryLower;
      } else {
        left.palmCenter.set(res1Lx, res1Ly, res1Lz);
        left.currentYaw = res1Lyaw;
        right.palmCenter.set(res1Rx, res1Ry, res1Rz);
        right.currentYaw = res1Ryaw;
        this.reSolveRigForPalm(left, right, res1BiasL);
        this.reSolveRigForPalm(right, left, res1BiasR);
      }
    }

    this.lastPass4UpperHand = chosenUpper.hand;
    // Final idle-finger tuck pass if any idle finger still grazes the opposite palm or fingers
    for (let t = 0; t < 6; t++) {
      const hit = findWorstCollision();
      if (hit.worstPen <= 0.006 || hit.kind === 'pp') break;
      const lIdle = hit.fL >= 0 && !left.chains[hit.fL].isActive;
      const rIdle = hit.fR >= 0 && !right.chains[hit.fR].isActive;
      if (!lIdle && !rIdle) break;
      if (lIdle) tuckIdleFinger(left, right, hit.fL, hit.worstPen);
      if (rIdle) tuckIdleFinger(right, left, hit.fR, hit.worstPen);
    }
  }

  /** Zero-overhead read-only probe invoked only by `window.__PIANOVIS_AUDIT__()`. */
  public getAuditFingertips(): Array<{
    hand: Hand;
    finger: number;
    midi: number;
    tipX: number;
    tipY: number;
    tipZ: number;
    keyX: number;
    keyZ: number;
    isBlack: boolean;
    errKeys: number;
    theta0Deg: number;
    theta1Deg: number;
    theta2Deg: number;
    pipBendDeg: number;
    dipBendDeg: number;
  }> {
    const out: Array<{
      hand: Hand;
      finger: number;
      midi: number;
      tipX: number;
      tipY: number;
      tipZ: number;
      keyX: number;
      keyZ: number;
      isBlack: boolean;
      errKeys: number;
      theta0Deg: number;
      theta1Deg: number;
      theta2Deg: number;
      pipBendDeg: number;
      dipBendDeg: number;
    }> = [];
    const rigs = [this.leftRig, this.rightRig];
    for (let r = 0; r < rigs.length; r++) {
      const rig = rigs[r];
      if (!rig.loaded || rig.lastMuted) continue;
      for (let i = 0; i < rig.chains.length; i++) {
        const chain = rig.chains[i];
        if (!chain.isActive || chain.lastActiveMidi === null) continue;
        const tipX = chain.lastTipWorld.x;
        out.push({
          hand: rig.hand,
          finger: chain.finger,
          midi: chain.lastActiveMidi,
          tipX,
          tipY: chain.lastTipWorld.y,
          tipZ: chain.lastTipWorld.z,
          keyX: chain.lastKeyX,
          keyZ: chain.lastKeyZ,
          isBlack: chain.lastIsBlack,
          errKeys: Math.abs(tipX - chain.lastKeyX) / WHITE_KEY_PITCH,
          theta0Deg: chain.lastTheta0Deg,
          theta1Deg: chain.lastTheta1Deg,
          theta2Deg: chain.lastTheta2Deg,
          pipBendDeg: chain.lastPipBendDeg,
          dipBendDeg: chain.lastDipBendDeg,
        });
      }
    }
    return out;
  }

  /** Zero-overhead read-only key-surface clearance probe for `window.__PIANOVIS_AUDIT__()`. */
  public getAuditClearance(): {
    idleTipWhiteClip: number;
    idleTipBlackClip: number;
    idleJointClip: number;
    activeDeepClip: number;
    palmUndersideClip: number;
    minIdleTipClearance: number;
    minPalmUndersideY: number;
  } {
    let idleTipWhiteClip = 0;
    let idleTipBlackClip = 0;
    let idleJointClip = 0;
    let activeDeepClip = 0;
    let palmUndersideClip = 0;
    let minIdleTipClearance = Infinity;
    let minPalmUndersideY = Infinity;
    const blackTopY = WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT;
    const rigs = [this.leftRig, this.rightRig];

    for (let r = 0; r < rigs.length; r++) {
      const rig = rigs[r];
      if (!rig.loaded || rig.lastMuted || !rig.palmGroup.visible) continue;

      let handPalmMinY = Infinity;
      for (let pi = 0; pi < PALM_UNDERSIDE_POINTS.length; pi++) {
        const pt = PALM_UNDERSIDE_POINTS[pi];
        this.tmpClearWorld
          .set(pt.x * rig.sign * rig.currentPalmSpreadX, pt.y, pt.z)
          .applyQuaternion(rig.palmGroup.quaternion)
          .add(rig.palmCenter);
        if (this.tmpClearWorld.y < handPalmMinY) handPalmMinY = this.tmpClearWorld.y;
      }
      if (handPalmMinY < minPalmUndersideY) minPalmUndersideY = handPalmMinY;
      if (handPalmMinY < WHITE_KEY_TOP_Y - 1e-4) palmUndersideClip++;

      for (let i = 0; i < rig.chains.length; i++) {
        const chain = rig.chains[i];
        const f = chain.finger;
        if (chain.isActive && chain.lastActiveMidi !== null) {
          const tipBot = chain.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[f];
          if (chain.lastStrikeY - tipBot > ACTIVE_DEEP_CLIP_TOLERANCE) {
            activeDeepClip++;
          }
        } else {
          const rX = FINGER_FOOTPRINT_RX[f];
          const rZ = FINGER_FOOTPRINT_RZ[f];
          const sT = getKeySurfaceHeightAt(chain.lastTipWorld.x, chain.lastTipWorld.z, rX, rZ);
          const tipBot = chain.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[f];
          if (sT > 0) {
            const clr = tipBot - sT;
            if (clr < minIdleTipClearance) minIdleTipClearance = clr;
            if (tipBot < WHITE_KEY_TOP_Y - 1e-4) idleTipWhiteClip++;
            if (sT > WHITE_KEY_TOP_Y + 0.01 && tipBot < blackTopY - 1e-4) idleTipBlackClip++;
          }
          const s2 = getKeySurfaceHeightAt(chain.lastJ2World.x, chain.lastJ2World.z, rX, rZ * 0.75);
          const s1 = getKeySurfaceHeightAt(chain.lastJ1World.x, chain.lastJ1World.z, rX, rZ * 0.75);
          if (
            (s2 > 0 && chain.lastJ2World.y - FINGER_J2_SKIN_RADIUS[f] < s2 - 1e-4) ||
            (s1 > 0 && chain.lastJ1World.y - FINGER_J1_SKIN_RADIUS[f] < s1 - 1e-4)
          ) {
            idleJointClip++;
          }
        }
      }
    }

    return {
      idleTipWhiteClip,
      idleTipBlackClip,
      idleJointClip,
      activeDeepClip,
      palmUndersideClip,
      minIdleTipClearance: Number.isFinite(minIdleTipClearance) ? +minIdleTipClearance.toFixed(4) : 0,
      minPalmUndersideY: Number.isFinite(minPalmUndersideY) ? +minPalmUndersideY.toFixed(4) : 0,
    };
  }

  /** Zero-overhead read-only biomechanics probe invoked only by `window.__PIANOVIS_AUDIT__()`. */
  public getAuditBiomechanics(): {
    nonThumbOrderInversion: number;
    thumbFingerIllegalCross: number;
    fingerCapsuleSelfIntersect: number;
    sameKeyMultiFinger: number;
    excessiveMcpSplay: number;
    palmOverStretch: number;
    twoHandCollision: number;
    activeBlackKeySideClip: number;
    activeFloat: number;
    maxSpreadX: number;
  } {
    let nonThumbOrderInversion = 0;
    let thumbFingerIllegalCross = 0;
    let fingerCapsuleSelfIntersect = 0;
    let sameKeyMultiFinger = 0;
    let excessiveMcpSplay = 0;
    let palmOverStretch = 0;
    let twoHandCollision = 0;
    let activeBlackKeySideClip = 0;
    let activeFloat = 0;
    let maxSpreadX = 1.0;

    const splayLimitDeg: Record<number, number> = { 1: 52, 2: 28, 3: 28, 4: 28, 5: 34 };
    const rigs = [this.leftRig, this.rightRig];
    const getSeg = (ch: FingerChain, s: number): [THREE.Vector3, THREE.Vector3] =>
      s === 0 ? [ch.lastJ0World, ch.lastJ1World] : s === 1 ? [ch.lastJ1World, ch.lastJ2World] : [ch.lastJ2World, ch.lastTipWorld];

    for (let r = 0; r < rigs.length; r++) {
      const rig = rigs[r];
      if (!rig.loaded || rig.lastMuted || !rig.palmGroup.visible || rig.chains.length < 5) continue;
      if (rig.currentPalmSpreadX > maxSpreadX) maxSpreadX = rig.currentPalmSpreadX;
      if (rig.currentPalmSpreadX > 1.25 + 1e-4) palmOverStretch++;

      const sign = rig.sign;
      for (let i = 0; i < 5; i++) {
        const ch = rig.chains[i];
        const f = ch.finger;
        if (Math.abs(ch.lastDeltaYawDeg) > splayLimitDeg[f] + 0.5) excessiveMcpSplay++;
        if (ch.isActive && ch.lastActiveMidi !== null) {
          const tipBot = ch.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[f];
          if (tipBot - ch.lastStrikeY > 0.035) activeFloat++;
          if (!ch.lastIsBlack) {
            const rX = SIDE_CLIP_RX[f];
            const rZ = SIDE_CLIP_RZ[f];
            const hitT = measureBlackKeySidePen(ch.lastTipWorld.x, ch.lastTipWorld.y, ch.lastTipWorld.z, rX, FINGER_TIP_SKIN_RADIUS[f] * 0.85, rZ);
            const hit2 = measureBlackKeySidePen(ch.lastJ2World.x, ch.lastJ2World.y, ch.lastJ2World.z, rX, FINGER_J2_SKIN_RADIUS[f] * 0.85, rZ * 0.85);
            const hit1 = measureBlackKeySidePen(ch.lastJ1World.x, ch.lastJ1World.y, ch.lastJ1World.z, rX * 1.1, FINGER_J1_SKIN_RADIUS[f] * 0.85, rZ * 0.85);
            if (Math.max(hitT.pen, hit2.pen, hit1.pen) > 0.012) activeBlackKeySideClip++;
          }
        }
      }

      for (let f = 2; f <= 4; f++) {
        const cA = rig.chains[f - 1];
        const cB = rig.chains[f];
        if (
          (cB.lastTipWorld.x - cA.lastTipWorld.x) * sign < -0.012 ||
          (cB.lastJ2World.x - cA.lastJ2World.x) * sign < -0.012 ||
          (cB.lastJ1World.x - cA.lastJ1World.x) * sign < -0.012
        ) {
          nonThumbOrderInversion++;
        }
      }

      if (!rig.hasCrossover) {
        const c1 = rig.chains[0];
        for (let k = 1; k < 5; k++) {
          const ck = rig.chains[k];
          const tGap = (ck.lastTipWorld.x - c1.lastTipWorld.x) * sign;
          const j2Gap = (ck.lastJ2World.x - c1.lastJ2World.x) * sign;
          const vSep = Math.abs(ck.lastTipWorld.y - c1.lastTipWorld.y);
          if ((tGap < -0.02 || j2Gap < -0.02) && vSep < 0.16) {
            thumbFingerIllegalCross++;
          }
        }
      }

      for (let i = 0; i < 5; i++) {
        const cA = rig.chains[i];
        const rA = PHALANX_CAPSULE_R[cA.finger];
        for (let j = i + 1; j < 5; j++) {
          const cB = rig.chains[j];
          const rB = PHALANX_CAPSULE_R[cB.finger];
          const adj = j === i + 1;
          let worstPen = 0;
          for (let sA = 0; sA < 3; sA++) {
            for (let sB = 0; sB < 3; sB++) {
              if (adj && sA === 0 && sB === 0) continue;
              if (cA.finger === 1 && cB.finger === 2 && sA === 0) continue;
              let [a0, a1] = getSeg(cA, sA);
              let [b0, b1] = getSeg(cB, sB);
              if (adj && sA === 0) {
                this.tmpVecA.lerpVectors(a0, a1, 0.45);
                a0 = this.tmpVecA;
              }
              if (adj && sB === 0) {
                this.tmpVecB.lerpVectors(b0, b1, 0.45);
                b0 = this.tmpVecB;
              }
              const pen = rA[sA] + rB[sB] - segSegDist3D(a0, a1, b0, b1);
              if (pen > worstPen) worstPen = pen;
            }
          }
          if (worstPen > 0.008) fingerCapsuleSelfIntersect++;
          const tipDx = Math.abs(cB.lastTipWorld.x - cA.lastTipWorld.x);
          const tipDy = Math.abs(cB.lastTipWorld.y - cA.lastTipWorld.y);
          const tipDz = Math.abs(cB.lastTipWorld.z - cA.lastTipWorld.z);
          if (tipDx < WHITE_KEY_PITCH * 0.48 && tipDy < 0.28 && tipDz < 0.42) {
            sameKeyMultiFinger++;
          }
        }
      }
    }

    if (
      this.leftRig.loaded &&
      this.rightRig.loaded &&
      !this.leftRig.lastMuted &&
      !this.rightRig.lastMuted &&
      this.leftRig.palmGroup.visible &&
      this.rightRig.palmGroup.visible &&
      this.leftRig.chains.length === 5 &&
      this.rightRig.chains.length === 5
    ) {
      let hitTwoHand = false;
      for (let i = 0; i < 5 && !hitTwoHand; i++) {
        const cL = this.leftRig.chains[i];
        const rL = PHALANX_CAPSULE_R[cL.finger];
        for (let j = 0; j < 5 && !hitTwoHand; j++) {
          const cR = this.rightRig.chains[j];
          const rR = PHALANX_CAPSULE_R[cR.finger];
          if (Math.abs(cL.lastTipWorld.x - cR.lastTipWorld.x) > 1.35 && Math.abs(cL.lastJ0World.x - cR.lastJ0World.x) > 1.35) continue;
          for (let sL = 0; sL < 3 && !hitTwoHand; sL++) {
            const [a0, a1] = getSeg(cL, sL);
            for (let sR = 0; sR < 3; sR++) {
              const [b0, b1] = getSeg(cR, sR);
              if (rL[sL] + rR[sR] - segSegDist3D(a0, a1, b0, b1) > 0.015) {
                hitTwoHand = true;
                break;
              }
            }
          }
        }
      }
      if (hitTwoHand) twoHandCollision++;
    }

    return {
      nonThumbOrderInversion,
      thumbFingerIllegalCross,
      fingerCapsuleSelfIntersect,
      sameKeyMultiFinger,
      excessiveMcpSplay,
      palmOverStretch,
      twoHandCollision,
      activeBlackKeySideClip,
      activeFloat,
      maxSpreadX: +maxSpreadX.toFixed(3),
    };
  }

  /** Zero-overhead read-only multi-frame kinematics & convergence probe for `window.__PIANOVIS_AUDIT__()`. */
  public getAuditKinematics(): {
    leftSettled: boolean;
    rightSettled: boolean;
    leftActive: boolean;
    rightActive: boolean;
    leftPalm: [number, number, number];
    rightPalm: [number, number, number];
    tips: Array<{
      hand: Hand;
      finger: number;
      active: boolean;
      x: number;
      y: number;
      z: number;
    }>;
  } {
    const tips: Array<{ hand: Hand; finger: number; active: boolean; x: number; y: number; z: number }> = [];
    for (const rig of [this.leftRig, this.rightRig]) {
      if (!rig.loaded || rig.lastMuted) continue;
      for (let i = 0; i < rig.chains.length; i++) {
        const ch = rig.chains[i];
        tips.push({
          hand: rig.hand,
          finger: ch.finger,
          active: ch.isActive,
          x: ch.lastTipWorld.x,
          y: ch.lastTipWorld.y,
          z: ch.lastTipWorld.z,
        });
      }
    }
    return {
      leftSettled: this.leftRig.lastSettled,
      rightSettled: this.rightRig.lastSettled,
      leftActive: this.leftRig.hasActive,
      rightActive: this.rightRig.hasActive,
      leftPalm: [this.leftRig.palmCenter.x, this.leftRig.palmCenter.y, this.leftRig.palmCenter.z],
      rightPalm: [this.rightRig.palmCenter.x, this.rightRig.palmCenter.y, this.rightRig.palmCenter.z],
      tips,
    };
  }

  public dispose(): void {
    this.disposed = true;
    for (const d of this.disposables) {
      d.dispose();
      const image = (d as { image?: unknown }).image;
      if (
        image &&
        typeof HTMLCanvasElement !== 'undefined' &&
        image instanceof HTMLCanvasElement
      ) {
        image.width = 0;
        image.height = 0;
      }
    }
    this.disposables.length = 0;
    this.badgeAtlasEntries.left.clear();
    this.badgeAtlasEntries.right.clear();
    this.badgeAtlasCanvas.width = 0;
    this.badgeAtlasCanvas.height = 0;
    this.badgeAtlasCtx = null;
    this.warmedSong = undefined;
    this.cachedRenderer = undefined;

    for (const rig of [this.leftRig, this.rightRig]) {
      rig.poses = [];
      rig.chordBadge = null;
      rig.chains.length = 0;
      rig.armature = null;
      rig.glassMat = null;
      rig.uniforms = null;
      rig.activeNotes.length = 0;
      rig.palmGroup.clear();
      rig.root.clear();
    }
    this.plannedSong = undefined;
    this.displaySong = undefined;
    this.chordLookup = undefined;
    this.contacts.length = 0;
    this.resolvedLeftNotes.length = 0;
    this.resolvedRightNotes.length = 0;
    this.group.clear();
  }
}

/**
 * Returns the fingering-planned `SongDefinition` shared across 3D hands, waterfall, and sheet music
 * so all three views always display identical finger numbers without mutating audio score notes.
 */
export function planDisplaySongForHands(
  song: SongDefinition,
  mode: VisualizerSettings['handMode'],
): SongDefinition {
  return TranslucentHands3D.computePlannedHands(song, mode).displaySong;
}
