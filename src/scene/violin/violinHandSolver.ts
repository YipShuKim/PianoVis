import type {
  ManualViolinNote,
  ViolinNotePlan,
  ViolinStringIndex,
} from '../../types/violin';

export type ViolinXrFinger = 1 | 2 | 3 | 4 | 5;
export type ViolinHandSide = 'left' | 'right';

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface QuatLike {
  x: number;
  y: number;
  z: number;
  w: number;
}

/**
 * Exact measured coordinate constants matching `ViolinGeometry3D.ts` for normalized
 * `/models/violin/violin.glb` (6.0 world units total length, 1u ≈ 9.83 cm, centered at origin).
 * Scroll points toward -Z; chinrest/tailpiece toward +Z; strings G->D->A->E run -X -> +X; top faces +Y.
 */
export const VIOLIN_OPEN_MIDI: readonly [number, number, number, number] = [55, 62, 69, 76];
export const VIOLIN_TARGET_LENGTH = 6.0;
export const NUT_Z = -1.9604;
export const BRIDGE_Z = 1.344;
export const SCALE_LENGTH = BRIDGE_Z - NUT_Z; // 3.3044
export const FINGERBOARD_END_Z = 0.74;
export const BOW_CONTACT_Z = 1.05;

export const STRING_NUT_X: readonly [number, number, number, number] = [
  -0.0834, -0.0265, 0.0374, 0.0853,
];
export const STRING_NUT_Y: readonly [number, number, number, number] = [
  0.0509, 0.0599, 0.0601, 0.0507,
];
export const STRING_BRIDGE_X: readonly [number, number, number, number] = [
  -0.185, -0.0653, 0.0658, 0.1861,
];
export const STRING_BRIDGE_Y: readonly [number, number, number, number] = [
  0.4581, 0.4952, 0.4954, 0.4574,
];

const STRING_BOW_TILT_ANGLES: readonly [number, number, number, number] = [
  0.34, // G: frog (+X) high
  0.11, // D
  -0.11, // A
  -0.34, // E: frog (+X) low
];

const POSITION_BASE_SEMITONES: readonly number[] = [2, 4, 5, 7, 9, 10, 12];

/** Measured `bow.glb` frog & hair constants matching `ViolinBow3D.ts`. */
export const VIOLIN_BOW_GLB_SCALE = 0.092;
export const VIOLIN_BOW_FROG_HAIR_X = 31.4 * VIOLIN_BOW_GLB_SCALE; // +2.8888
export const VIOLIN_BOW_TIP_HAIR_X = -38.9 * VIOLIN_BOW_GLB_SCALE; // -3.5788
export const VIOLIN_BOW_HAIR_LENGTH = VIOLIN_BOW_FROG_HAIR_X - VIOLIN_BOW_TIP_HAIR_X; // 6.4676

/** Anatomical flat 25-bone WebXR generic-hand chains (`public/models/hands/{left,right}.glb`). */
export const VIOLIN_FINGER_BONE_NAMES: Readonly<
  Record<ViolinXrFinger, readonly [string, string, string, string]>
> = {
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

/**
 * Sleek adult violinist hand scale matched to `violin.glb` normalized length
 * (`6.0u ≈ 59 cm`, narrow 0.125–0.226u fingerboard half-width -> 6.4 gives proportional
 * fingertips & keeps the left palm strictly outside the E-string edge).
 * All skin radii & palm underside offsets are scaled strictly from Piano's GLB
 * vertex measurements (`src/scene/hands/handConstants.ts`, `HAND_SCALE = 11.8`)
 * by `6.4 / 11.8 = 0.54237288`.
 */
export const VIOLIN_HAND_SCALE = 6.4;
export const VIOLIN_INV_HAND_SCALE = 1 / VIOLIN_HAND_SCALE;
const SCALE_RATIO = VIOLIN_HAND_SCALE / 11.8;

export const VIOLIN_TIP_SKIN_R: Readonly<Record<ViolinXrFinger, number>> = {
  1: +(0.105 * SCALE_RATIO).toFixed(4), // 0.0765
  2: +(0.094 * SCALE_RATIO).toFixed(4), // 0.0685
  3: +(0.105 * SCALE_RATIO).toFixed(4), // 0.0765
  4: +(0.100 * SCALE_RATIO).toFixed(4), // 0.0729
  5: +(0.078 * SCALE_RATIO).toFixed(4), // 0.0568
};

export const VIOLIN_J2_SKIN_R: Readonly<Record<ViolinXrFinger, number>> = {
  1: +(0.125 * SCALE_RATIO).toFixed(4), // 0.0911
  2: +(0.084 * SCALE_RATIO).toFixed(4), // 0.0612
  3: +(0.088 * SCALE_RATIO).toFixed(4), // 0.0641
  4: +(0.084 * SCALE_RATIO).toFixed(4), // 0.0612
  5: +(0.070 * SCALE_RATIO).toFixed(4), // 0.0510
};

export const VIOLIN_J1_SKIN_R: Readonly<Record<ViolinXrFinger, number>> = {
  1: +(0.130 * SCALE_RATIO).toFixed(4), // 0.0947
  2: +(0.116 * SCALE_RATIO).toFixed(4), // 0.0845
  3: +(0.120 * SCALE_RATIO).toFixed(4), // 0.0875
  4: +(0.120 * SCALE_RATIO).toFixed(4), // 0.0875
  5: +(0.086 * SCALE_RATIO).toFixed(4), // 0.0627
};

export const VIOLIN_FOOTPRINT_RX: Readonly<Record<ViolinXrFinger, number>> = {
  1: +(0.105 * SCALE_RATIO).toFixed(4), // 0.0765
  2: +(0.085 * SCALE_RATIO).toFixed(4), // 0.0619
  3: +(0.090 * SCALE_RATIO).toFixed(4), // 0.0656
  4: +(0.085 * SCALE_RATIO).toFixed(4), // 0.0619
  5: +(0.072 * SCALE_RATIO).toFixed(4), // 0.0525
};

export const VIOLIN_FOOTPRINT_RZ: Readonly<Record<ViolinXrFinger, number>> = {
  1: +(0.105 * SCALE_RATIO).toFixed(4), // 0.0765
  2: +(0.100 * SCALE_RATIO).toFixed(4), // 0.0729
  3: +(0.108 * SCALE_RATIO).toFixed(4), // 0.0787
  4: +(0.102 * SCALE_RATIO).toFixed(4), // 0.0743
  5: +(0.088 * SCALE_RATIO).toFixed(4), // 0.0641
};

/** Core phalanx capsule radii (world units) scaled strictly by `8.6 / 11.8` from Piano GLB. */
export const VIOLIN_PHALANX_R: Readonly<Record<ViolinXrFinger, readonly [number, number, number]>> = {
  1: [+(0.130 * SCALE_RATIO).toFixed(4), +(0.095 * SCALE_RATIO).toFixed(4), +(0.088 * SCALE_RATIO).toFixed(4)],
  2: [+(0.092 * SCALE_RATIO).toFixed(4), +(0.082 * SCALE_RATIO).toFixed(4), +(0.076 * SCALE_RATIO).toFixed(4)],
  3: [+(0.092 * SCALE_RATIO).toFixed(4), +(0.082 * SCALE_RATIO).toFixed(4), +(0.078 * SCALE_RATIO).toFixed(4)],
  4: [+(0.085 * SCALE_RATIO).toFixed(4), +(0.076 * SCALE_RATIO).toFixed(4), +(0.074 * SCALE_RATIO).toFixed(4)],
  5: [+(0.076 * SCALE_RATIO).toFixed(4), +(0.070 * SCALE_RATIO).toFixed(4), +(0.064 * SCALE_RATIO).toFixed(4)],
};

/** Clean fingertip pad elevation above the string/fingerboard surface (scaled `8.6 / 11.8` from Piano). */
export const VIOLIN_ACTIVE_TIP_PAD_Y: Readonly<Record<ViolinXrFinger, number>> = {
  1: +(0.090 * SCALE_RATIO).toFixed(4), // 0.0656 (> phalanx[1][2] 0.0641)
  2: +(0.080 * SCALE_RATIO).toFixed(4), // 0.0583 (> phalanx[2][2] 0.0554)
  3: +(0.090 * SCALE_RATIO).toFixed(4), // 0.0656 (> phalanx[3][2] 0.0568)
  4: +(0.085 * SCALE_RATIO).toFixed(4), // 0.0619 (> phalanx[4][2] 0.0539)
  5: +(0.068 * SCALE_RATIO).toFixed(4), // 0.0496 (> phalanx[5][2] 0.0466)
};

/** Lowest palm, thenar & wrist underside points in palm-aligned world units (scaled `6.4 / 11.8` from Piano GLB). */
export const VIOLIN_PALM_UNDERSIDE_POINTS: ReadonlyArray<{
  readonly x: number;
  readonly y: number;
  readonly z: number;
}> = [
  { x: 0.0, y: +(-0.316 * SCALE_RATIO).toFixed(4), z: 0.0 },
  { x: +(0.22 * SCALE_RATIO).toFixed(4), y: +(-0.356 * SCALE_RATIO).toFixed(4), z: +(-0.41 * SCALE_RATIO).toFixed(4) },
  { x: +(0.41 * SCALE_RATIO).toFixed(4), y: +(-0.326 * SCALE_RATIO).toFixed(4), z: +(-0.87 * SCALE_RATIO).toFixed(4) },
  { x: +(0.05 * SCALE_RATIO).toFixed(4), y: +(-0.318 * SCALE_RATIO).toFixed(4), z: +(-0.75 * SCALE_RATIO).toFixed(4) },
  { x: +(-0.24 * SCALE_RATIO).toFixed(4), y: +(-0.317 * SCALE_RATIO).toFixed(4), z: +(-0.85 * SCALE_RATIO).toFixed(4) },
  // Outer thenar & radial wrist cuff guards (prevents any scroll/pegbox overlap in Pos I)
  { x: +(0.78 * SCALE_RATIO).toFixed(4), y: +(-0.24 * SCALE_RATIO).toFixed(4), z: +(-0.34 * SCALE_RATIO).toFixed(4) },
  { x: +(0.46 * SCALE_RATIO).toFixed(4), y: +(-0.24 * SCALE_RATIO).toFixed(4), z: +(0.18 * SCALE_RATIO).toFixed(4) },
  { x: +(-0.42 * SCALE_RATIO).toFixed(4), y: +(-0.24 * SCALE_RATIO).toFixed(4), z: +(0.18 * SCALE_RATIO).toFixed(4) },
];

/**
 * Dedicated left-hand palm/knuckle envelope sample points derived strictly from the visible
 * `left.glb` vertices at `VIOLIN_HAND_SCALE = 6.4` (excluding the invisible faded wrist cuff
 * `z > +0.06` that previously caused phantom upper-bout collisions in low positions).
 */
export const VIOLIN_LH_PALM_GUARD_POINTS: ReadonlyArray<{
  readonly x: number;
  readonly y: number;
  readonly z: number;
}> = [
  // Wrist / lower palm (visible base)
  { x: 0.0, y: -0.14, z: -0.02 },
  { x: 0.14, y: -0.13, z: -0.04 },
  { x: -0.14, y: -0.13, z: -0.04 },
  { x: 0.0, y: 0.08, z: -0.04 },
  // Mid-palm face (-Y_local)
  { x: 0.02, y: -0.26, z: -0.26 },
  { x: 0.08, y: -0.24, z: -0.44 },
  { x: -0.10, y: -0.24, z: -0.44 },
  // Dorsum crest (+Y_local)
  { x: 0.0, y: 0.10, z: -0.25 },
  { x: 0.10, y: 0.10, z: -0.45 },
  { x: -0.10, y: 0.09, z: -0.42 },
  // Radial / thumb-side ridge (+X_local)
  { x: 0.26, y: -0.06, z: -0.22 },
  { x: 0.22, y: -0.04, z: -0.44 },
  // Ulnar / pinky-side ridge (-X_local)
  { x: -0.22, y: -0.05, z: -0.22 },
  { x: -0.24, y: -0.05, z: -0.42 },
  // Exact `left.glb` knuckle line guards at VIOLIN_HAND_SCALE = 6.4 (index 14..18 = thumb..pinky j0)
  { x: 0.179, y: -0.123, z: -0.230 },
  { x: 0.151, y: -0.047, z: -0.589 },
  { x: 0.011, y: -0.016, z: -0.587 },
  { x: -0.112, y: -0.042, z: -0.542 },
  { x: -0.224, y: -0.088, z: -0.473 },
];

/** Backward-compatible alias for tests/scripts referencing `VIOLIN_LH_PALM_EXTRA_POINTS`. */
export const VIOLIN_LH_PALM_EXTRA_POINTS = VIOLIN_LH_PALM_GUARD_POINTS;

export const VIOLIN_IDLE_HOVER_MARGIN = 0.032;
export const VIOLIN_IDLE_JOINT_MARGIN = 0.018;
export const VIOLIN_PALM_CLEARANCE_MARGIN = 0.018;

export const VIOLIN_BODY_Z_MIN = -0.78;
export const VIOLIN_BODY_Z_MAX = 3.00;
export const VIOLIN_BODY_BOTTOM_Y = -0.420;
export const VIOLIN_BRIDGE_Z_MIN = 1.20;
export const VIOLIN_BRIDGE_Z_MAX = 1.48;
export const VIOLIN_BRIDGE_HALF_X = 0.265;
export const VIOLIN_BRIDGE_TOP_Y = 0.506;
export const VIOLIN_SCROLL_Z_MIN = -3.00;
export const VIOLIN_SCROLL_Z_MAX = NUT_Z - 0.02;

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export const VIOLIN_ACTIVE_MAX_SPLAY_RAD: Readonly<Record<ViolinXrFinger, number>> = {
  1: 42 * DEG_TO_RAD,
  2: 32 * DEG_TO_RAD,
  3: 24 * DEG_TO_RAD,
  4: 26 * DEG_TO_RAD,
  5: 34 * DEG_TO_RAD,
};

export const VIOLIN_IDLE_MAX_SPLAY_RAD: Readonly<Record<ViolinXrFinger, number>> = {
  1: 26 * DEG_TO_RAD,
  2: 14 * DEG_TO_RAD,
  3: 10 * DEG_TO_RAD,
  4: 12 * DEG_TO_RAD,
  5: 16 * DEG_TO_RAD,
};

/** Natural arched rest tip offsets relative to knuckle (j0) in palm-aligned meters. */
export const VIOLIN_REST_CURVE_LH: Readonly<
  Record<ViolinXrFinger, { readonly dx: number; readonly dy: number; readonly dz: number }>
> = {
  1: { dx: 0.016, dy: -0.022, dz: -0.052 },
  2: { dx: -0.008, dy: -0.036, dz: -0.048 },
  3: { dx: -0.012, dy: -0.040, dz: -0.052 },
  4: { dx: -0.016, dy: -0.038, dz: -0.048 },
  5: { dx: -0.018, dy: -0.032, dz: -0.042 },
};

export const VIOLIN_REST_CURVE_RH: Readonly<
  Record<ViolinXrFinger, { readonly dx: number; readonly dy: number; readonly dz: number }>
> = {
  1: { dx: -0.014, dy: -0.018, dz: -0.058 },
  2: { dx: -0.006, dy: -0.022, dz: -0.062 },
  3: { dx: 0.001, dy: -0.026, dz: -0.066 },
  4: { dx: 0.006, dy: -0.024, dz: -0.062 },
  5: { dx: 0.010, dy: -0.014, dz: -0.052 },
};

export const VIOLIN_THETA0_MIN_DEG = -80;
export const VIOLIN_THETA0_MAX_DEG = 56;

/** Piecewise-linear neck underside Y profile measured directly from normalized `violin.glb`. */
const NECK_MIN_Y_PROFILE: ReadonlyArray<readonly [number, number]> = [
  [-2.05, -0.291],
  [-1.95, -0.236],
  [-1.85, -0.082],
  [-1.65, -0.064],
  [-1.35, -0.034],
  [-1.00, -0.014],
  [-0.90, -0.036],
  [-0.85, -0.292],
  [-0.75, -0.306],
  [0.76, -0.415],
];

/** Piecewise-linear violin body half-width |X| contour measured directly from `violin.glb`. */
const BODY_HALF_WIDTH_PROFILE: ReadonlyArray<readonly [number, number]> = [
  [-0.78, 0.200],
  [-0.70, 0.390],
  [-0.60, 0.610],
  [-0.45, 0.770],
  [-0.30, 0.830],
  [-0.15, 0.865],
  [0.00, 0.870],
  [0.15, 0.850],
  [0.30, 0.815],
  [0.45, 0.835],
  [0.60, 0.850],
  [0.75, 0.590],
  [0.90, 0.568],
  [1.05, 0.580],
  [1.20, 0.625],
  [1.35, 0.968],
  [1.50, 0.975],
  [1.65, 0.945],
  [1.80, 1.005],
  [1.95, 1.052],
  [2.10, 1.060],
  [2.25, 1.058],
  [2.40, 1.030],
  [2.55, 0.965],
  [2.70, 0.858],
  [2.85, 0.665],
  [3.00, 0.425],
];

/** Piecewise-linear violin top-plate spruce arch height Y (outside fingerboard/bridge/tailpiece). */
const BODY_TOP_Y_PROFILE: ReadonlyArray<readonly [number, number]> = [
  [-0.78, 0.105],
  [-0.45, 0.132],
  [0.00, 0.154],
  [0.45, 0.160],
  [0.90, 0.180],
  [1.20, 0.182],
  [1.65, 0.168],
  [2.10, 0.150],
  [2.55, 0.135],
  [3.00, 0.128],
];

/** Scroll, pegbox & 4 tuning pegs half-width profile (`z in [-3.00, -1.94]`) measured from `violin.glb` (+peghead margin). */
const SCROLL_HALF_WIDTH_PROFILE: ReadonlyArray<readonly [number, number]> = [
  [-3.00, 0.140],
  [-2.85, 0.290],
  [-2.75, 0.500],
  [-2.55, 0.520],
  [-2.40, 0.520],
  [-2.25, 0.510],
  [-2.10, 0.500],
  [-1.94, 0.180],
];

const SCROLL_TOP_Y_PROFILE: ReadonlyArray<readonly [number, number]> = [
  [-3.00, 0.040],
  [-2.80, 0.080],
  [-2.55, 0.120],
  [-2.25, 0.140],
  [-2.10, 0.140],
  [-1.94, 0.110],
];

const TAILPIECE_TOP_Y_PROFILE: ReadonlyArray<readonly [number, number]> = [
  [1.48, 0.482],
  [1.65, 0.438],
  [1.85, 0.408],
  [2.10, 0.390],
  [2.35, 0.285],
  [2.65, 0.242],
  [2.95, 0.278],
];

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function sampleProfile(table: ReadonlyArray<readonly [number, number]>, z: number): number {
  if (z <= table[0][0]) return table[0][1];
  const last = table[table.length - 1];
  if (z >= last[0]) return last[1];
  for (let i = 1; i < table.length; i++) {
    const [z1, v1] = table[i];
    if (z <= z1) {
      const [z0, v0] = table[i - 1];
      const t = (z - z0) / Math.max(1e-6, z1 - z0);
      return v0 + (v1 - v0) * t;
    }
  }
  return last[1];
}

export function getViolinFingerboardHalfWidth(z: number): number {
  const u = clamp((z - NUT_Z) / (FINGERBOARD_END_Z - NUT_Z), 0, 1);
  return 0.125 + 0.105 * u;
}

/** Exact conservative top Y of the sloped ebony fingerboard measured from `violin.glb`. */
export function getViolinFingerboardTopY(z: number): number {
  const u = clamp((z - NUT_Z) / (FINGERBOARD_END_Z - NUT_Z), 0, 1);
  return 0.054 + 0.342 * u;
}

export function getViolinNeckMinY(z: number): number {
  return sampleProfile(NECK_MIN_Y_PROFILE, z);
}

export function getViolinBodyHalfWidth(z: number): number {
  if (z < VIOLIN_BODY_Z_MIN || z > VIOLIN_BODY_Z_MAX) return 0;
  return sampleProfile(BODY_HALF_WIDTH_PROFILE, z);
}

export function getViolinBodyTopY(z: number): number {
  return sampleProfile(BODY_TOP_Y_PROFILE, z);
}

export function getViolinScrollHalfWidth(z: number): number {
  if (z < VIOLIN_SCROLL_Z_MIN || z > VIOLIN_SCROLL_Z_MAX) return 0;
  return sampleProfile(SCROLL_HALF_WIDTH_PROFILE, z);
}

export function getViolinSemitoneZ(semitoneOffset: number): number {
  const n = Math.max(0, semitoneOffset);
  return NUT_Z + SCALE_LENGTH * (1 - Math.pow(2, -n / 12));
}

export function getViolinStringBowTiltAngle(stringIndexFloat: number): number {
  const c = clamp(stringIndexFloat, 0, 3);
  const lo = Math.floor(c);
  const hi = Math.min(3, lo + 1);
  const frac = c - lo;
  return STRING_BOW_TILT_ANGLES[lo] + (STRING_BOW_TILT_ANGLES[hi] - STRING_BOW_TILT_ANGLES[lo]) * frac;
}

export function getViolinStringPointVec(
  stringIndex: ViolinStringIndex,
  t: number,
  out: Vec3Like = { x: 0, y: 0, z: 0 },
): Vec3Like {
  const sIdx = clamp(Math.round(stringIndex), 0, 3);
  const u = clamp(t, 0, 1);
  out.x = STRING_NUT_X[sIdx] + (STRING_BRIDGE_X[sIdx] - STRING_NUT_X[sIdx]) * u;
  out.y = STRING_NUT_Y[sIdx] + (STRING_BRIDGE_Y[sIdx] - STRING_NUT_Y[sIdx]) * u;
  out.z = NUT_Z + SCALE_LENGTH * u;
  return out;
}

function getViolinStringCrownY(z: number): number {
  const u = clamp((z - NUT_Z) / SCALE_LENGTH, 0, 1);
  return 0.0601 + (0.4954 - 0.0601) * u;
}

/**
 * Highest solid top Y of normalized `violin.glb` under footprint `(x, z, rX, rZ)`.
 * Returns `-Infinity` if the footprint lies completely outside the violin silhouette.
 */
export function getViolinSurfaceHeightAt(x: number, z: number, rX = 0, rZ = 0): number {
  let maxY = -Infinity;
  const ax = Math.abs(x);

  // 1. Scroll & pegbox
  if (z + rZ >= VIOLIN_SCROLL_Z_MIN && z - rZ <= VIOLIN_SCROLL_Z_MAX) {
    const zNear = clamp(z, VIOLIN_SCROLL_Z_MIN, VIOLIN_SCROLL_Z_MAX);
    const sHalfW = Math.max(
      getViolinScrollHalfWidth(zNear),
      getViolinScrollHalfWidth(clamp(z + rZ, VIOLIN_SCROLL_Z_MIN, VIOLIN_SCROLL_Z_MAX)),
      getViolinScrollHalfWidth(clamp(z - rZ, VIOLIN_SCROLL_Z_MIN, VIOLIN_SCROLL_Z_MAX)),
    );
    if (sHalfW > 0 && ax - rX <= sHalfW + 0.01) {
      const topY = Math.max(
        sampleProfile(SCROLL_TOP_Y_PROFILE, zNear),
        sampleProfile(SCROLL_TOP_Y_PROFILE, clamp(z + rZ, VIOLIN_SCROLL_Z_MIN, VIOLIN_SCROLL_Z_MAX)),
      );
      if (topY > maxY) maxY = topY;
    }
  }

  // 2. Fingerboard & neck
  if (z + rZ >= NUT_Z - 0.06 && z - rZ <= FINGERBOARD_END_Z + 0.04) {
    const zHi = clamp(z + rZ, NUT_Z, FINGERBOARD_END_Z);
    const fbHalfW = getViolinFingerboardHalfWidth(zHi);
    if (ax - rX <= fbHalfW + 0.012) {
      const topY = Math.max(getViolinFingerboardTopY(zHi), getViolinStringCrownY(zHi));
      if (topY > maxY) maxY = topY;
    }
  }

  // 3. Sounding strings span between fingerboard end and bridge (z in [0.74..1.344])
  if (z + rZ >= FINGERBOARD_END_Z && z - rZ <= BRIDGE_Z + 0.04) {
    const zHi = clamp(z + rZ, FINGERBOARD_END_Z, BRIDGE_Z);
    if (ax - rX <= 0.21) {
      const topY = getViolinStringCrownY(zHi);
      if (topY > maxY) maxY = topY;
    }
  }

  // 4. Bridge
  if (
    z + rZ >= VIOLIN_BRIDGE_Z_MIN &&
    z - rZ <= VIOLIN_BRIDGE_Z_MAX &&
    ax - rX <= VIOLIN_BRIDGE_HALF_X
  ) {
    if (VIOLIN_BRIDGE_TOP_Y > maxY) maxY = VIOLIN_BRIDGE_TOP_Y;
  }

  // 5. Tailpiece
  if (z + rZ >= VIOLIN_BRIDGE_Z_MAX && z - rZ <= 2.95 && ax - rX <= 0.22) {
    const zLo = clamp(z - rZ, 1.48, 2.95);
    const topY = sampleProfile(TAILPIECE_TOP_Y_PROFILE, zLo);
    if (topY > maxY) maxY = topY;
  }

  // 6. Chinrest (left / -X side of lower bout)
  if (z + rZ >= 2.28 && z - rZ <= 2.98 && x - rX <= 0.06 && x + rX >= -0.72) {
    if (0.282 > maxY) maxY = 0.282;
  }

  // 7. Violin body spruce top plate (upper bout, C-bout, lower bout)
  if (z + rZ >= VIOLIN_BODY_Z_MIN && z - rZ <= VIOLIN_BODY_Z_MAX) {
    const zNear = clamp(z, VIOLIN_BODY_Z_MIN, VIOLIN_BODY_Z_MAX);
    const bodyHalfW = Math.max(
      getViolinBodyHalfWidth(zNear),
      getViolinBodyHalfWidth(clamp(z + rZ, VIOLIN_BODY_Z_MIN, VIOLIN_BODY_Z_MAX)),
      getViolinBodyHalfWidth(clamp(z - rZ, VIOLIN_BODY_Z_MIN, VIOLIN_BODY_Z_MAX)),
    );
    if (bodyHalfW > 0 && ax - rX <= bodyHalfW + 0.01) {
      const topY = Math.max(
        getViolinBodyTopY(zNear),
        getViolinBodyTopY(clamp(z + rZ, VIOLIN_BODY_Z_MIN, VIOLIN_BODY_Z_MAX)),
        getViolinBodyTopY(clamp(z - rZ, VIOLIN_BODY_Z_MIN, VIOLIN_BODY_Z_MAX)),
      );
      if (topY > maxY) maxY = topY;
    }
  }

  return maxY;
}

/**
 * Measures exact 3D penetration depth (> 0) of a sphere `(x, y, z, r)` into the violin's
 * scroll/pegs, neck/fingerboard, upper/C/lower body, bridge, tailpiece, and chinrest solids.
 */
export function measurePointPenetrationIntoViolin(x: number, y: number, z: number, r: number): number {
  let maxPen = 0;
  const ax = Math.abs(x);

  // 1. Fingerboard & neck solid
  if (z + r > NUT_Z - 0.06 && z - r < FINGERBOARD_END_Z + 0.02) {
    const zC = clamp(z, NUT_Z - 0.06, FINGERBOARD_END_Z + 0.02);
    const fbHalfW = getViolinFingerboardHalfWidth(clamp(zC, NUT_Z, FINGERBOARD_END_Z));
    const minY = getViolinNeckMinY(zC);
    const maxY = getViolinFingerboardTopY(clamp(zC, NUT_Z, FINGERBOARD_END_Z));
    const dx = Math.max(0, ax - fbHalfW);
    const dz = z < NUT_Z - 0.06 ? NUT_Z - 0.06 - z : z > FINGERBOARD_END_Z + 0.02 ? z - (FINGERBOARD_END_Z + 0.02) : 0;
    const dy = y > maxY ? y - maxY : y < minY ? minY - y : 0;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < r) {
      const pen = dist > 0 ? r - dist : r + Math.min(fbHalfW - ax, maxY - y, y - minY);
      if (pen > maxPen) maxPen = pen;
    }
  }

  // 2. Scroll & pegbox solid
  if (z + r > VIOLIN_SCROLL_Z_MIN && z - r < VIOLIN_SCROLL_Z_MAX) {
    const zC = clamp(z, VIOLIN_SCROLL_Z_MIN, VIOLIN_SCROLL_Z_MAX);
    const sHalfW = getViolinScrollHalfWidth(zC);
    if (sHalfW > 0) {
      const maxY = sampleProfile(SCROLL_TOP_Y_PROFILE, zC);
      const minY = -0.504;
      const dx = Math.max(0, ax - sHalfW);
      const dz = z < VIOLIN_SCROLL_Z_MIN ? VIOLIN_SCROLL_Z_MIN - z : z > VIOLIN_SCROLL_Z_MAX ? z - VIOLIN_SCROLL_Z_MAX : 0;
      const dy = y > maxY ? y - maxY : y < minY ? minY - y : 0;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < r) {
        const pen = dist > 0 ? r - dist : r + Math.min(sHalfW - ax, maxY - y, y - minY);
        if (pen > maxPen) maxPen = pen;
      }
    }
  }

  // 3. Violin body solid (upper bout, C-bout, lower bout)
  if (z + r > VIOLIN_BODY_Z_MIN && z - r < VIOLIN_BODY_Z_MAX) {
    const zC = clamp(z, VIOLIN_BODY_Z_MIN, VIOLIN_BODY_Z_MAX);
    const bodyHalfW = getViolinBodyHalfWidth(zC);
    if (bodyHalfW > 0) {
      const topY = getViolinBodyTopY(zC);
      const dx = Math.max(0, ax - bodyHalfW);
      const dz = z < VIOLIN_BODY_Z_MIN ? VIOLIN_BODY_Z_MIN - z : z > VIOLIN_BODY_Z_MAX ? z - VIOLIN_BODY_Z_MAX : 0;
      const dy = y > topY ? y - topY : y < VIOLIN_BODY_BOTTOM_Y ? VIOLIN_BODY_BOTTOM_Y - y : 0;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < r) {
        const pen = dist > 0 ? r - dist : r + Math.min(bodyHalfW - ax, topY - y, y - VIOLIN_BODY_BOTTOM_Y);
        if (pen > maxPen) maxPen = pen;
      }
    }
  }

  // 4. Bridge solid
  if (z + r > VIOLIN_BRIDGE_Z_MIN && z - r < VIOLIN_BRIDGE_Z_MAX && ax - r < VIOLIN_BRIDGE_HALF_X) {
    const dx = Math.max(0, ax - VIOLIN_BRIDGE_HALF_X);
    const dz =
      z < VIOLIN_BRIDGE_Z_MIN
        ? VIOLIN_BRIDGE_Z_MIN - z
        : z > VIOLIN_BRIDGE_Z_MAX
          ? z - VIOLIN_BRIDGE_Z_MAX
          : 0;
    const dy = y > VIOLIN_BRIDGE_TOP_Y ? y - VIOLIN_BRIDGE_TOP_Y : y < 0.14 ? 0.14 - y : 0;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < r) {
      const pen = dist > 0 ? r - dist : r + Math.min(VIOLIN_BRIDGE_HALF_X - ax, VIOLIN_BRIDGE_TOP_Y - y, y - 0.14);
      if (pen > maxPen) maxPen = pen;
    }
  }

  // 5. Tailpiece solid
  if (z + r > VIOLIN_BRIDGE_Z_MAX && z - r < 2.95 && ax - r < 0.215) {
    const zC = clamp(z, 1.48, 2.95);
    const topY = sampleProfile(TAILPIECE_TOP_Y_PROFILE, zC);
    const dx = Math.max(0, ax - 0.215);
    const dz = z < 1.48 ? 1.48 - z : z > 2.95 ? z - 2.95 : 0;
    const dy = y > topY ? y - topY : y < 0.14 ? 0.14 - y : 0;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < r) {
      const pen = dist > 0 ? r - dist : r + Math.min(0.215 - ax, topY - y, y - 0.14);
      if (pen > maxPen) maxPen = pen;
    }
  }

  // 6. Chinrest solid (-X side of lower bout)
  if (z + r > 2.28 && z - r < 2.98 && x - r < 0.06 && x + r > -0.70) {
    const dx = x < -0.70 ? -0.70 - x : x > 0.06 ? x - 0.06 : 0;
    const dz = z < 2.28 ? 2.28 - z : z > 2.98 ? z - 2.98 : 0;
    const dy = y > 0.280 ? y - 0.280 : y < 0.08 ? 0.08 - y : 0;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < r) {
      const pen = dist > 0 ? r - dist : r + Math.min(x - -0.70, 0.06 - x, 0.280 - y, y - 0.08);
      if (pen > maxPen) maxPen = pen;
    }
  }

  return maxPen;
}

/** Measures maximum 3D penetration along a capsule segment `(a -> b, radius r)`. */
export function measureSegmentPenetrationIntoViolin(
  a: Vec3Like,
  b: Vec3Like,
  r: number,
  samples = 7,
): number {
  let maxPen = 0;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const pen = measurePointPenetrationIntoViolin(
      a.x + (b.x - a.x) * t,
      a.y + (b.y - a.y) * t,
      a.z + (b.z - a.z) * t,
      r,
    );
    if (pen > maxPen) maxPen = pen;
  }
  return maxPen;
}

/**
 * Measured solid bounds of `bow.glb` (stick + silver winding + frog ebony + horsehair)
 * in `bowAssembly` local space (`hair at Y=0, frog at +X=2.81..3.46, tip at -X=-3.68`).
 */
export const BOW_STICK_X_MIN = -3.68;
export const BOW_STICK_X_MAX = 3.52;
export const BOW_STICK_Y_MIN = 0.058;
export const BOW_STICK_Y_MAX = 0.186;
export const BOW_STICK_HALF_Z = 0.064;
export const BOW_FROG_X_MIN = 2.78;
export const BOW_FROG_X_MAX = 3.24;
export const BOW_FROG_Y_MIN = -0.009;
export const BOW_FROG_Y_MAX = 0.122;
export const BOW_FROG_HALF_Z = 0.048;

const _bowInvQ: QuatLike = { x: 0, y: 0, z: 0, w: 1 };
const _bowLocalPt: Vec3Like = { x: 0, y: 0, z: 0 };
const _bowRelPt: Vec3Like = { x: 0, y: 0, z: 0 };

/**
 * Measures 3D penetration depth (> 0) of a sphere `(x, y, z, r)` in `instrumentRoot` space
 * into the bow stick, silver grip, and frog ebony solid of `bow.glb`.
 */
export function measurePointPenetrationIntoBow(
  x: number,
  y: number,
  z: number,
  r: number,
  bowFrame: ViolinBowFrogFrame,
): number {
  invertUnitQuat(bowFrame.assemblyQuat, _bowInvQ);
  _bowRelPt.x = x - bowFrame.assemblyPos.x;
  _bowRelPt.y = y - bowFrame.assemblyPos.y;
  _bowRelPt.z = z - bowFrame.assemblyPos.z;
  rotateVecByQuat(_bowRelPt, _bowInvQ, _bowLocalPt);

  const lx = _bowLocalPt.x;
  const ly = _bowLocalPt.y;
  const lz = _bowLocalPt.z;
  const az = Math.abs(lz);
  let maxPen = 0;

  // 1. Bow stick & silver winding/leather grip solid
  if (lx + r > BOW_STICK_X_MIN && lx - r < BOW_STICK_X_MAX) {
    const dx = lx < BOW_STICK_X_MIN ? BOW_STICK_X_MIN - lx : lx > BOW_STICK_X_MAX ? lx - BOW_STICK_X_MAX : 0;
    const dy = ly > BOW_STICK_Y_MAX ? ly - BOW_STICK_Y_MAX : ly < BOW_STICK_Y_MIN ? BOW_STICK_Y_MIN - ly : 0;
    const dz = Math.max(0, az - BOW_STICK_HALF_Z);
    const dist = Math.hypot(dx, dy, dz);
    if (dist < r) {
      const pen = dist > 0 ? r - dist : Math.min(BOW_STICK_Y_MAX - ly, ly - BOW_STICK_Y_MIN, BOW_STICK_HALF_Z - az, r);
      if (pen > maxPen) maxPen = pen;
    }
  }

  // 2. Bow frog ebony body solid
  if (lx + r > BOW_FROG_X_MIN && lx - r < BOW_FROG_X_MAX) {
    const dx = lx < BOW_FROG_X_MIN ? BOW_FROG_X_MIN - lx : lx > BOW_FROG_X_MAX ? lx - BOW_FROG_X_MAX : 0;
    const dy = ly > BOW_FROG_Y_MAX ? ly - BOW_FROG_Y_MAX : ly < BOW_FROG_Y_MIN ? BOW_FROG_Y_MIN - ly : 0;
    const dz = Math.max(0, az - BOW_FROG_HALF_Z);
    const dist = Math.hypot(dx, dy, dz);
    if (dist < r) {
      const pen = dist > 0 ? r - dist : Math.min(BOW_FROG_Y_MAX - ly, ly - BOW_FROG_Y_MIN, BOW_FROG_HALF_Z - az, r);
      if (pen > maxPen) maxPen = pen;
    }
  }

  return maxPen;
}

/** Measures maximum 3D penetration of a capsule segment `(a -> b, radius r)` into the bow stick/frog solid. */
export function measureSegmentPenetrationIntoBow(
  a: Vec3Like,
  b: Vec3Like,
  r: number,
  bowFrame: ViolinBowFrogFrame,
  samples = 7,
): number {
  let maxPen = 0;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const pen = measurePointPenetrationIntoBow(
      a.x + (b.x - a.x) * t,
      a.y + (b.y - a.y) * t,
      a.z + (b.z - a.z) * t,
      r,
      bowFrame,
    );
    if (pen > maxPen) maxPen = pen;
  }
  return maxPen;
}

/** Zero-allocation 3D segment-to-segment minimum distance (Ericson). */
export function segSegDist3D(a0: Vec3Like, a1: Vec3Like, b0: Vec3Like, b1: Vec3Like): number {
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

/**
 * Converts a right-handed orthonormal basis `(xAxis, yAxis, zAxis)` (columns = local X, Y, Z
 * axes in world space) directly to a unit quaternion (Shepperd's method, zero Euler ambiguity).
 */
export function basisToQuat(
  xAxis: Vec3Like,
  yAxis: Vec3Like,
  zAxis: Vec3Like,
  out: QuatLike = { x: 0, y: 0, z: 0, w: 1 },
): QuatLike {
  // Gram-Schmidt orthonormalization: normalize Z, X = norm(Y x Z), Y = norm(Z x X)
  const zLen = Math.hypot(zAxis.x, zAxis.y, zAxis.z) || 1;
  const zx = zAxis.x / zLen;
  const zy = zAxis.y / zLen;
  const zz = zAxis.z / zLen;

  let xx = yAxis.y * zz - yAxis.z * zy;
  let xy = yAxis.z * zx - yAxis.x * zz;
  let xz = yAxis.x * zy - yAxis.y * zx;
  let xLen = Math.hypot(xx, xy, xz);
  if (xLen < 1e-6) {
    // Fallback if yAxis is parallel to zAxis
    xx = xAxis.x;
    xy = xAxis.y;
    xz = xAxis.z;
    xLen = Math.hypot(xx, xy, xz) || 1;
  }
  xx /= xLen;
  xy /= xLen;
  xz /= xLen;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  // Rotation matrix columns: col0=(xx,xy,xz), col1=(yx,yy,yz), col2=(zx,zy,zz)
  const m00 = xx, m01 = yx, m02 = zx;
  const m10 = xy, m11 = yy, m12 = zy;
  const m20 = xz, m21 = yz, m22 = zz;
  const trace = m00 + m11 + m22;

  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1.0);
    out.w = 0.25 / s;
    out.x = (m21 - m12) * s;
    out.y = (m02 - m20) * s;
    out.z = (m10 - m01) * s;
  } else if (m00 > m11 && m00 > m22) {
    const s = 2.0 * Math.sqrt(1.0 + m00 - m11 - m22);
    out.w = (m21 - m12) / s;
    out.x = 0.25 * s;
    out.y = (m01 + m10) / s;
    out.z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = 2.0 * Math.sqrt(1.0 + m11 - m00 - m22);
    out.w = (m02 - m20) / s;
    out.x = (m01 + m10) / s;
    out.y = 0.25 * s;
    out.z = (m12 + m21) / s;
  } else {
    const s = 2.0 * Math.sqrt(1.0 + m22 - m00 - m11);
    out.w = (m10 - m01) / s;
    out.x = (m02 + m20) / s;
    out.y = (m12 + m21) / s;
    out.z = 0.25 * s;
  }
  const qLen = Math.hypot(out.x, out.y, out.z, out.w) || 1;
  out.x /= qLen;
  out.y /= qLen;
  out.z /= qLen;
  out.w /= qLen;
  return out;
}

/** Matches `THREE.Quaternion.setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'))`. */
export function eulerYXZToQuat(
  pitch: number,
  yaw: number,
  roll: number,
  out: QuatLike = { x: 0, y: 0, z: 0, w: 1 },
): QuatLike {
  const c1 = Math.cos(pitch * 0.5);
  const c2 = Math.cos(yaw * 0.5);
  const c3 = Math.cos(roll * 0.5);
  const s1 = Math.sin(pitch * 0.5);
  const s2 = Math.sin(yaw * 0.5);
  const s3 = Math.sin(roll * 0.5);
  out.x = s1 * c2 * c3 + c1 * s2 * s3;
  out.y = c1 * s2 * c3 - s1 * c2 * s3;
  out.z = c1 * c2 * s3 - s1 * s2 * c3;
  out.w = c1 * c2 * c3 + s1 * s2 * s3;
  return out;
}

/** Matches `THREE.Quaternion.setFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ'))`. */
export function eulerXYZToQuat(
  rx: number,
  ry: number,
  rz: number,
  out: QuatLike = { x: 0, y: 0, z: 0, w: 1 },
): QuatLike {
  const c1 = Math.cos(rx * 0.5);
  const c2 = Math.cos(ry * 0.5);
  const c3 = Math.cos(rz * 0.5);
  const s1 = Math.sin(rx * 0.5);
  const s2 = Math.sin(ry * 0.5);
  const s3 = Math.sin(rz * 0.5);
  out.x = s1 * c2 * c3 + c1 * s2 * s3;
  out.y = c1 * s2 * c3 - s1 * c2 * s3;
  out.z = c1 * c2 * s3 + s1 * s2 * c3;
  out.w = c1 * c2 * c3 - s1 * s2 * s3;
  return out;
}

export function mulQuat(
  a: QuatLike,
  b: QuatLike,
  out: QuatLike = { x: 0, y: 0, z: 0, w: 1 },
): QuatLike {
  const ax = a.x, ay = a.y, az = a.z, aw = a.w;
  const bx = b.x, by = b.y, bz = b.z, bw = b.w;
  out.x = ax * bw + aw * bx + ay * bz - az * by;
  out.y = ay * bw + aw * by + az * bx - ax * bz;
  out.z = az * bw + aw * bz + ax * by - ay * bx;
  out.w = aw * bw - ax * bx - ay * by - az * bz;
  return out;
}

export function invertUnitQuat(q: QuatLike, out: QuatLike = { x: 0, y: 0, z: 0, w: 1 }): QuatLike {
  out.x = -q.x;
  out.y = -q.y;
  out.z = -q.z;
  out.w = q.w;
  return out;
}

export function rotateVecByQuat(v: Vec3Like, q: QuatLike, out: Vec3Like = { x: 0, y: 0, z: 0 }): Vec3Like {
  const vx = v.x, vy = v.y, vz = v.z;
  const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
  const ix = qw * vx + qy * vz - qz * vy;
  const iy = qw * vy + qz * vx - qx * vz;
  const iz = qw * vz + qx * vy - qy * vx;
  const iw = -qx * vx - qy * vy - qz * vz;
  out.x = ix * qw + iw * -qx + iy * -qz - iz * -qy;
  out.y = iy * qw + iw * -qy + iz * -qx - ix * -qz;
  out.z = iz * qw + iw * -qz + ix * -qy - iy * -qx;
  return out;
}

// Reusable scratch vectors for zero-allocation math transforms
const _scratchA: Vec3Like = { x: 0, y: 0, z: 0 };
const _scratchB: Vec3Like = { x: 0, y: 0, z: 0 };
const _scratchQ: QuatLike = { x: 0, y: 0, z: 0, w: 1 };
const _scratchInvQ: QuatLike = { x: 0, y: 0, z: 0, w: 1 };

export function alignedToWorld(
  aligned: Vec3Like,
  palmPos: Vec3Like,
  palmQuat: QuatLike,
  out: Vec3Like = { x: 0, y: 0, z: 0 },
): Vec3Like {
  _scratchA.x = aligned.x * VIOLIN_HAND_SCALE;
  _scratchA.y = aligned.y * VIOLIN_HAND_SCALE;
  _scratchA.z = aligned.z * VIOLIN_HAND_SCALE;
  rotateVecByQuat(_scratchA, palmQuat, out);
  out.x += palmPos.x;
  out.y += palmPos.y;
  out.z += palmPos.z;
  return out;
}

export function worldToAligned(
  world: Vec3Like,
  palmPos: Vec3Like,
  invPalmQuat: QuatLike,
  out: Vec3Like = { x: 0, y: 0, z: 0 },
): Vec3Like {
  _scratchA.x = world.x - palmPos.x;
  _scratchA.y = world.y - palmPos.y;
  _scratchA.z = world.z - palmPos.z;
  rotateVecByQuat(_scratchA, invPalmQuat, out);
  out.x *= VIOLIN_INV_HAND_SCALE;
  out.y *= VIOLIN_INV_HAND_SCALE;
  out.z *= VIOLIN_INV_HAND_SCALE;
  return out;
}

export function buildViolinReachLut(
  lengths: readonly [number, number, number],
  gamma: number,
  uMax: number,
): Float32Array {
  const [l0, l1, l2] = lengths;
  const lut = new Float32Array(65);
  for (let k = 0; k <= 64; k++) {
    const uk = (uMax * k) / 64;
    const uk2 = (1 + gamma) * uk;
    const ax = l0 + l1 * Math.cos(uk) + l2 * Math.cos(uk2);
    const ay = -(l1 * Math.sin(uk) + l2 * Math.sin(uk2));
    lut[k] = Math.hypot(ax, ay);
  }
  return lut;
}

export function getViolinFingerGamma(finger: ViolinXrFinger, side: ViolinHandSide): number {
  if (finger === 1) return 0.42;
  if (side === 'left') return finger === 5 ? 0.56 : 0.60;
  return finger === 5 ? 0.50 : 0.56;
}

export function getViolinFingerUMax(finger: ViolinXrFinger, side: ViolinHandSide): number {
  const gamma = getViolinFingerGamma(finger, side);
  const targetDeg = finger === 1 ? 62 : side === 'left' ? 108 : 96;
  return Math.min(targetDeg * DEG_TO_RAD, (Math.PI / (1 + gamma)) * 0.96);
}

export interface ViolinFingerSpec {
  readonly finger: ViolinXrFinger;
  readonly isThumb: boolean;
  readonly j0Aligned: Vec3Like;
  readonly lengths: readonly [number, number, number];
  readonly gamma: number;
  readonly uMax: number;
  readonly minReachable: number;
  readonly reachLut: Float32Array;
  readonly restYaw: number;
}

export interface ViolinFingerIKResult {
  j1Aligned: Vec3Like;
  j2Aligned: Vec3Like;
  tipAligned: Vec3Like;
  theta0Deg: number;
  theta1Deg: number;
  theta2Deg: number;
  splayUsedDeg: number;
}

/**
 * Analytic strictly-convex 3-link finger IK in palm-aligned meter space.
 * Preserves vertical height when clamping near-reach targets so fingers never plunge through ebony.
 */
export function solveViolinFingerIK(
  spec: ViolinFingerSpec,
  targetAligned: Vec3Like,
  isActive: boolean,
  out: ViolinFingerIKResult = {
    j1Aligned: { x: 0, y: 0, z: 0 },
    j2Aligned: { x: 0, y: 0, z: 0 },
    tipAligned: { x: 0, y: 0, z: 0 },
    theta0Deg: 0,
    theta1Deg: 0,
    theta2Deg: 0,
    splayUsedDeg: 0,
  },
  allowWideThumbSplay = false,
): ViolinFingerIKResult {
  const j0 = spec.j0Aligned;
  const [L0, L1, L2] = spec.lengths;
  const totalLen = L0 + L1 + L2;

  const dx = targetAligned.x - j0.x;
  const dy = targetAligned.y - j0.y;
  const dz = targetAligned.z - j0.z;

  const gamma = spec.gamma;
  const uMax = spec.uMax;
  const maxTotal = totalLen * 0.996;
  const minTotal = Math.max(spec.minReachable + 0.001, isActive ? 0.018 : totalLen * 0.52);

  const horizDist = Math.hypot(dx, dz);
  let yaw = spec.restYaw;
  let deltaYaw = 0;
  if (horizDist > 0.001) {
    const rawYaw = Math.atan2(dx, -dz);
    deltaYaw = rawYaw - spec.restYaw;
    if (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
    else if (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    let maxSplay: number;
    if (isActive && !spec.isThumb) {
      // 3D-flexion-aware projected yaw bound: strong palmar flexion (-Y) shrinks horizontal
      // projection, widening atan2(dx, -dz) without exceeding realistic MCP abduction.
      const flexBoost = clamp(-dy / Math.max(0.008, horizDist), 0, 3.0) * 26 * DEG_TO_RAD;
      maxSplay = Math.min(82 * DEG_TO_RAD, VIOLIN_ACTIVE_MAX_SPLAY_RAD[spec.finger] + flexBoost);
    } else if (isActive) {
      maxSplay = allowWideThumbSplay ? 68 * DEG_TO_RAD : VIOLIN_ACTIVE_MAX_SPLAY_RAD[spec.finger];
    } else {
      maxSplay = 36 * DEG_TO_RAD;
    }
    deltaYaw = clamp(deltaYaw, -maxSplay, maxSplay);
    yaw = spec.restYaw + deltaYaw;
  }

  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  const fwdX = sinY;
  const fwdZ = -cosY;

  let sFwd = dx * fwdX + dz * fwdZ;
  const minFwd = isActive ? 0.003 : 0.010;
  if (!spec.isThumb && sFwd < minFwd) {
    sFwd = minFwd;
  }
  let sUp = dy;

  let rTotal = Math.hypot(sFwd, sUp);
  if (rTotal > maxTotal) {
    if (isActive && Math.abs(sUp) < maxTotal * 0.96 && rTotal <= maxTotal * 1.32) {
      sFwd = Math.sqrt(Math.max(1e-6, maxTotal * maxTotal - sUp * sUp));
    } else {
      const k = maxTotal / rTotal;
      sFwd *= k;
      sUp *= k;
    }
    rTotal = maxTotal;
  } else if (rTotal < minTotal) {
    if (Math.abs(sUp) < minTotal * 0.98) {
      sFwd = Math.sqrt(Math.max(1e-6, minTotal * minTotal - sUp * sUp));
    } else if (sUp < 0) {
      sUp = -minTotal * 0.96;
      sFwd = Math.sqrt(Math.max(1e-6, minTotal * minTotal - sUp * sUp));
    } else {
      sUp = minTotal * 0.96;
      sFwd = Math.sqrt(Math.max(1e-6, minTotal * minTotal - sUp * sUp));
    }
    rTotal = minTotal;
  }

  let u = 0;
  if (rTotal < totalLen * 0.9999) {
    const lut = spec.reachLut;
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

  const psi = Math.atan2(sUp, sFwd);
  let theta0 = psi - Math.atan2(archY, archX);
  const minTheta0 = VIOLIN_THETA0_MIN_DEG * DEG_TO_RAD;
  const maxTheta0 = (isActive ? 58 : VIOLIN_THETA0_MAX_DEG) * DEG_TO_RAD;
  theta0 = clamp(theta0, minTheta0, maxTheta0);
  const theta1 = theta0 - u;
  const theta2 = theta0 - u2;

  const j1Fwd = L0 * Math.cos(theta0);
  const j1Up = L0 * Math.sin(theta0);
  const j2Fwd = j1Fwd + L1 * Math.cos(theta1);
  const j2Up = j1Up + L1 * Math.sin(theta1);
  const tipFwd = j2Fwd + L2 * Math.cos(theta2);
  const tipUp = j2Up + L2 * Math.sin(theta2);

  out.j1Aligned.x = j0.x + fwdX * j1Fwd;
  out.j1Aligned.y = j0.y + j1Up;
  out.j1Aligned.z = j0.z + fwdZ * j1Fwd;

  out.j2Aligned.x = j0.x + fwdX * j2Fwd;
  out.j2Aligned.y = j0.y + j2Up;
  out.j2Aligned.z = j0.z + fwdZ * j2Fwd;

  out.tipAligned.x = j0.x + fwdX * tipFwd;
  out.tipAligned.y = j0.y + tipUp;
  out.tipAligned.z = j0.z + fwdZ * tipFwd;

  out.theta0Deg = theta0 * RAD_TO_DEG;
  out.theta1Deg = theta1 * RAD_TO_DEG;
  out.theta2Deg = theta2 * RAD_TO_DEG;
  out.splayUsedDeg = deltaYaw * RAD_TO_DEG;
  return out;
}

/**
 * Ensures palm/wrist reference points clear the violin and (for RH) the bow stick.
 * - For `side === 'left'`: in the neck zone (`z < VIOLIN_BODY_Z_MIN`) pushes OUTWARD (`+X`)
 *   and/or DOWNWARD (`-Y`), NEVER upward into the maple neck; in the upper-bout zone
 *   pushes outward (`+X`) and/or upward (`+Y`) around the upper bout rib.
 * - For `side === 'right'`: lifts cleanly (`+Y`) above violin body/bridge and bow stick.
 */
export function enforceViolinPalmUndersideClearance(
  palmPos: Vec3Like,
  palmQuat: QuatLike,
  margin = VIOLIN_PALM_CLEARANCE_MARGIN,
  bowFrame?: ViolinBowFrogFrame | null,
  side: ViolinHandSide = 'right',
): number {
  if (side === 'left') {
    let totalMoveX = 0;
    let totalMoveY = 0;
    let totalMoveZ = 0;
    const pts = VIOLIN_LH_PALM_GUARD_POINTS;
    for (let pass = 0; pass < 24; pass++) {
      let pushX = 0;
      let pushY = 0; // positive moves DOWNWARD (-Y); negative moves UPWARD (+Y)
      let pushZ = 0; // negative moves scrollward (-Z)
      let maxPen = 0;
      for (let i = 0; i < pts.length; i++) {
        const pt = pts[i];
        rotateVecByQuat(pt, palmQuat, _scratchB);
        const wx = palmPos.x + _scratchB.x;
        const wy = palmPos.y + _scratchB.y;
        const wz = palmPos.z + _scratchB.z;
        const guardR = i >= 14 ? VIOLIN_PHALANX_R[(i - 13) as ViolinXrFinger][0] + 0.004 : 0.024;
        const pen = measurePointPenetrationIntoViolin(wx, wy, wz, guardR);
        if (pen <= 0) continue;
        if (pen > maxPen) maxPen = pen;
        const req = pen + margin;
        if (wz < VIOLIN_BODY_Z_MIN) {
          // Neck / pegbox zone: NEVER push upward into the maple neck!
          // Push outward (+X) from the E-string side; only drop (-Y) when well below neck edge.
          const neckMinY = getViolinNeckMinY(clamp(wz, NUT_Z - 0.06, VIOLIN_BODY_Z_MIN));
          const fbHalfW = wz < VIOLIN_SCROLL_Z_MAX
            ? getViolinScrollHalfWidth(wz)
            : getViolinFingerboardHalfWidth(clamp(wz, NUT_Z, FINGERBOARD_END_Z));
          if (wy < neckMinY - 0.02 && wx < fbHalfW + 0.02) {
            pushY = Math.max(pushY, req * 0.65);
            pushX = Math.max(pushX, req * 0.75);
          } else {
            pushX = Math.max(pushX, req);
          }
        } else {
          // Upper-bout / body zone:
          // At the narrow curved front shoulder (`bodyW <= 0.56`) while the wrist still sits
          // below the top plate, ease gently outward (+X) around the rib instead of lifting
          // a low-position hand up into the sky; otherwise lift cleanly (+Y) above the spruce plate.
          const bodyTop = getViolinBodyTopY(clamp(wz, VIOLIN_BODY_Z_MIN, VIOLIN_BODY_Z_MAX));
          const bodyW = getViolinBodyHalfWidth(clamp(wz, VIOLIN_BODY_Z_MIN, VIOLIN_BODY_Z_MAX));
          const distSide = bodyW + guardR + margin - wx;
          const distTop = bodyTop + guardR + margin - wy;
          if (bodyW <= 0.56 && wy < bodyTop - 0.08 && distSide > 0 && distSide <= 0.25) {
            pushX = Math.max(pushX, Math.min(distSide, 0.14));
          } else {
            pushY = Math.min(pushY, -Math.min(Math.max(req, distTop), 0.14));
          }
        }
      }
      if (maxPen <= 0.0002) break;
      if (pushX <= 0.0004 && Math.abs(pushY) <= 0.0004 && Math.abs(pushZ) <= 0.0004) break;
      palmPos.x += pushX;
      palmPos.y -= pushY;
      palmPos.z += pushZ;
      totalMoveX += pushX;
      totalMoveY -= pushY;
      totalMoveZ += pushZ;
    }
    return Math.hypot(totalMoveX, totalMoveY, totalMoveZ);
  }

  let maxDeficit = 0;
  for (let i = 0; i < VIOLIN_PALM_UNDERSIDE_POINTS.length; i++) {
    const pt = VIOLIN_PALM_UNDERSIDE_POINTS[i];
    rotateVecByQuat(pt, palmQuat, _scratchB);
    _scratchB.x += palmPos.x;
    _scratchB.y += palmPos.y;
    _scratchB.z += palmPos.z;
    const surfY = getViolinSurfaceHeightAt(_scratchB.x, _scratchB.z, 0.065, 0.065);
    if (surfY > -Infinity) {
      const def = surfY + margin - _scratchB.y;
      if (def > maxDeficit) maxDeficit = def;
    }
    const solidPen = measurePointPenetrationIntoViolin(_scratchB.x, _scratchB.y, _scratchB.z, 0.020);
    if (solidPen > 0) {
      const def = solidPen + margin;
      if (def > maxDeficit) maxDeficit = def;
    }
    if (bowFrame) {
      const bowPen = measurePointPenetrationIntoBow(_scratchB.x, _scratchB.y, _scratchB.z, 0.024, bowFrame);
      if (bowPen > 0) {
        const def = bowPen + margin;
        if (def > maxDeficit) maxDeficit = def;
      }
    }
  }
  if (maxDeficit > 0) {
    palmPos.y += maxDeficit;
  }
  return maxDeficit;
}

/** Live bow assembly transform in `instrumentRoot` local space (exact match to `ViolinBow3D`). */
export interface ViolinBowFrogFrame {
  assemblyPos: Vec3Like;
  assemblyQuat: QuatLike;
  isBowing: boolean;
  isPizzicato: boolean;
  velocity: number;
}

export function createDefaultBowFrogFrame(): ViolinBowFrogFrame {
  return computeBowFrogFrameFromKinematics(1.5, 0.16, 0.12, BOW_CONTACT_Z, false, false, 0.5);
}

/** Computes exact `bowAssembly` transform in `instrumentRoot` space matching `ViolinBow3D.applyBowTransform`. */
export function computeBowFrogFrameFromKinematics(
  stringFloat: number,
  u: number,
  liftY: number,
  contactZ = BOW_CONTACT_Z,
  isBowing = false,
  isPizzicato = false,
  velocity = 0.72,
  out: ViolinBowFrogFrame = {
    assemblyPos: { x: 0, y: 0, z: 0 },
    assemblyQuat: { x: 0, y: 0, z: 0, w: 1 },
    isBowing: false,
    isPizzicato: false,
    velocity: 0.72,
  },
): ViolinBowFrogFrame {
  const sf = clamp(stringFloat, 0, 3);
  const lo = Math.floor(sf) as ViolinStringIndex;
  const hi = Math.min(3, lo + 1) as ViolinStringIndex;
  const frac = sf - lo;
  const t = clamp((contactZ - NUT_Z) / SCALE_LENGTH, 0, 1);

  const p0 = getViolinStringPointVec(lo, t, _scratchA);
  let cx = p0.x;
  let cy = p0.y;
  let cz = p0.z;
  if (frac > 0.001) {
    const p1 = getViolinStringPointVec(hi, t, _scratchB);
    cx += (p1.x - cx) * frac;
    cy += (p1.y - cy) * frac;
    cz += (p1.z - cz) * frac;
  }

  const tilt = getViolinStringBowTiltAngle(sf);
  eulerXYZToQuat(0.03, 0, tilt, out.assemblyQuat);

  const hairLocalX = VIOLIN_BOW_FROG_HAIR_X - clamp(u, 0, 1) * VIOLIN_BOW_HAIR_LENGTH;
  _scratchA.x = -hairLocalX;
  _scratchA.y = 0;
  _scratchA.z = 0;
  rotateVecByQuat(_scratchA, out.assemblyQuat, _scratchB);

  out.assemblyPos.x = cx + _scratchB.x;
  out.assemblyPos.y = cy + liftY + _scratchB.y;
  out.assemblyPos.z = cz + _scratchB.z;
  out.isBowing = isBowing;
  out.isPizzicato = isPizzicato;
  out.velocity = velocity;
  return out;
}

export interface ViolinHandPoseTarget {
  palmPos: Vec3Like;
  palmEuler: Vec3Like;
  palmQuat: QuatLike;
  rimBoost: number;
  tipAligned: [Vec3Like, Vec3Like, Vec3Like, Vec3Like, Vec3Like];
  isActive: [boolean, boolean, boolean, boolean, boolean];
  targetWorld: [Vec3Like | null, Vec3Like | null, Vec3Like | null, Vec3Like | null, Vec3Like | null];
}

export function createEmptyViolinPoseTarget(): ViolinHandPoseTarget {
  return {
    palmPos: { x: 0, y: 0, z: 0 },
    palmEuler: { x: 0, y: 0, z: 0 },
    palmQuat: { x: 0, y: 0, z: 0, w: 1 },
    rimBoost: 0,
    tipAligned: [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
    ],
    isActive: [false, false, false, false, false],
    targetWorld: [null, null, null, null, null],
  };
}

// Scratch buffers for `computeViolinLeftHandPose` (zero per-frame allocations)
const _lhTargetBuf: [Vec3Like, Vec3Like, Vec3Like, Vec3Like, Vec3Like] = [
  { x: 0, y: 0, z: 0 },
  { x: 0, y: 0, z: 0 },
  { x: 0, y: 0, z: 0 },
  { x: 0, y: 0, z: 0 },
  { x: 0, y: 0, z: 0 },
];
const _lhCountByFinger = [0, 0, 0, 0, 0];
const _lhSemiByFinger = [0, 0, 0, 0, 0];
const _lhStrByFinger = [-1, -1, -1, -1, -1];

const _lhAxisX: Vec3Like = { x: 0, y: 0, z: 0 };
const _lhAxisY: Vec3Like = { x: 0, y: 0, z: 0 };
const _lhAxisZ: Vec3Like = { x: 0, y: 0, z: 0 };

/**
 * Computes authentic under-neck cradle left-hand pose and fingertip targets across Positions 1–7.
 * Orthonormal basis (`basisToQuat`, zero Euler ambiguity):
 *   - `+Z_local` (forearm exit): points DOWNWARD (`-Y`) & BODYWARD (`+Z`), gently outward (`+X`).
 *   - `+Y_local` (dorsum / arch crest): faces OUTWARD (`+X`) & UPWARD (`+Y`) so the 3-link convex
 *     finger arch always bulges high above the ebony fingerboard.
 *   - `+X_local = Y × Z`: points scrollward (`-Z`).
 * Wrist sits underneath the maple neck; knuckles align beside the E-string edge; thumb cradles
 * the G-string neck flank (tucking below the neck heel in high positions).
 */
/**
 * Resolves the effective left-hand stopped note plans for the current beat so:
 *  - Repeated identical stopped notes separated by short staccato/articulation rests
 *    (or overlapping polyphonic voices) keep the finger planted calmly on the string
 *    instead of lifting and slamming back down every beat.
 *  - Brief rests/open strings prepare smoothly for an immediately upcoming stopped note
 *    or hold the preceding stopped frame instead of snapping back to idle Pos 1.
 *  - Never retains a stopped finger if an open string or lower semitone sounds on the
 *    same string during the gap or at currentBeat.
 */
export function resolveEffectiveViolinLeftHandPlans(
  currentBeat: number,
  effectiveBpm: number,
  activePlans: readonly ViolinNotePlan[],
  allPlans: readonly ViolinNotePlan[] | undefined,
  outBuffer: ViolinNotePlan[],
): ViolinNotePlan[] {
  outBuffer.length = 0;
  let activeFingerMask = 0;
  const activeStringMinSemi: [number, number, number, number] = [
    Infinity,
    Infinity,
    Infinity,
    Infinity,
  ];

  for (let i = 0; i < activePlans.length; i++) {
    const p = activePlans[i];
    const si = clamp(Math.round(p.stringIndex), 0, 3);
    const semi = Math.max(0, p.semitoneOffset);
    if (p.finger <= 0 || semi <= 0) {
      activeStringMinSemi[si] = 0;
    } else {
      const f = clamp(Math.round(p.finger), 1, 4);
      const bit = 1 << f;
      if ((activeFingerMask & bit) === 0) {
        outBuffer.push(p);
        activeFingerMask |= bit;
      }
      if (semi < activeStringMinSemi[si]) activeStringMinSemi[si] = semi;
    }
  }

  if (!allPlans || allPlans.length === 0) {
    return outBuffer;
  }

  const beatsPerSec = Math.max(30, effectiveBpm || 100) / 60;
  const holdWindowBeats = clamp(beatsPerSec * 1.15, 0.75, 2.5);
  const maxSpanBeats = holdWindowBeats * 1.35;
  const searchBackStart = currentBeat - holdWindowBeats - 4.0;

  // Binary search first plan whose startBeat >= searchBackStart
  let lo = 0;
  let hi = allPlans.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (allPlans[mid].startBeat < searchBackStart) lo = mid + 1;
    else hi = mid;
  }
  const backStartIdx = lo;

  // Locate first plan whose startBeat > currentBeat
  let fwdStartIdx = lo;
  hi = allPlans.length;
  while (fwdStartIdx < hi) {
    const mid = (fwdStartIdx + hi) >> 1;
    if (allPlans[mid].startBeat <= currentBeat) fwdStartIdx = mid + 1;
    else hi = mid;
  }

  // Rule A: Repeated-note & cross-gap finger retention per finger f in 1..4
  for (let f = 1; f <= 4; f++) {
    if ((activeFingerMask & (1 << f)) !== 0) continue;

    let prevPlan: ViolinNotePlan | null = null;
    let prevEnd = -Infinity;
    for (let i = fwdStartIdx - 1; i >= backStartIdx; i--) {
      const p = allPlans[i];
      if (p.finger !== f || p.semitoneOffset <= 0) continue;
      const pEnd = p.startBeat + p.durationBeats;
      if (pEnd >= currentBeat - 1e-4) continue;
      const gap = currentBeat - pEnd;
      if (gap > holdWindowBeats) continue;
      if (pEnd > prevEnd) {
        prevEnd = pEnd;
        prevPlan = p;
      }
      if (p.startBeat < currentBeat - holdWindowBeats - 2.0) break;
    }
    if (!prevPlan) continue;

    let nextPlan: ViolinNotePlan | null = null;
    let nextStart = Infinity;
    for (let i = fwdStartIdx; i < allPlans.length; i++) {
      const p = allPlans[i];
      if (p.startBeat - currentBeat > holdWindowBeats) break;
      if (p.finger !== f || p.semitoneOffset <= 0) continue;
      if (p.startBeat < nextStart) {
        nextStart = p.startBeat;
        nextPlan = p;
        break;
      }
    }
    if (!nextPlan) continue;

    if (
      prevPlan.stringIndex === nextPlan.stringIndex &&
      prevPlan.semitoneOffset === nextPlan.semitoneOffset &&
      nextStart - prevEnd <= maxSpanBeats
    ) {
      const si = clamp(Math.round(prevPlan.stringIndex), 0, 3);
      if (activeStringMinSemi[si] < prevPlan.semitoneOffset) continue;

      let interrupted = false;
      for (let i = fwdStartIdx - 1; i >= backStartIdx; i--) {
        const p = allPlans[i];
        const pEnd = p.startBeat + p.durationBeats;
        if (pEnd <= prevEnd + 1e-4) continue;
        if (p.startBeat > currentBeat + 1e-4) continue;
        if (p.stringIndex !== prevPlan.stringIndex) continue;
        const semi = Math.max(0, p.semitoneOffset);
        if (p.finger <= 0 || semi < prevPlan.semitoneOffset) {
          interrupted = true;
          break;
        }
      }
      if (!interrupted) {
        outBuffer.push(prevPlan);
        activeFingerMask |= 1 << f;
      }
    }
  }

  // Rule B: Short-rest / open-string early preparation & frame hold
  if (outBuffer.length === 0) {
    const prepareWindow = Math.min(0.45, beatsPerSec * 0.24);
    let nextStop: ViolinNotePlan | null = null;
    for (let i = fwdStartIdx; i < allPlans.length; i++) {
      const p = allPlans[i];
      if (p.startBeat - currentBeat > prepareWindow) break;
      if (p.finger <= 0 || p.semitoneOffset <= 0) continue;
      const si = clamp(Math.round(p.stringIndex), 0, 3);
      if (activeStringMinSemi[si] <= p.semitoneOffset) continue;
      // Don't prepare a note that was interrupted by a lower pitch or open string on the same string yet
      nextStop = p;
      break;
    }

    if (nextStop) {
      let blockedByLower = false;
      for (let i = fwdStartIdx - 1; i >= backStartIdx; i--) {
        const p = allPlans[i];
        const pEnd = p.startBeat + p.durationBeats;
        if (currentBeat - pEnd > 0.6) continue;
        if (p.stringIndex === nextStop.stringIndex && (p.finger <= 0 || p.semitoneOffset < nextStop.semitoneOffset)) {
          blockedByLower = true;
          break;
        }
      }
      if (!blockedByLower) {
        const anchorBeat = nextStop.startBeat;
        for (let i = fwdStartIdx; i < allPlans.length; i++) {
          const p = allPlans[i];
          if (p.startBeat - anchorBeat > 0.02) break;
          if (p.finger <= 0 || p.semitoneOffset <= 0) continue;
          const si = clamp(Math.round(p.stringIndex), 0, 3);
          if (activeStringMinSemi[si] <= p.semitoneOffset) continue;
          outBuffer.push(p);
        }
      }
    } else {
      const carryWindow = Math.min(0.85, beatsPerSec * 0.45);
      let prevStop: ViolinNotePlan | null = null;
      let prevStopEnd = -Infinity;
      for (let i = fwdStartIdx - 1; i >= backStartIdx; i--) {
        const p = allPlans[i];
        if (p.finger <= 0 || p.semitoneOffset <= 0) continue;
        const pEnd = p.startBeat + p.durationBeats;
        if (pEnd >= currentBeat) continue;
        if (currentBeat - pEnd > carryWindow) continue;
        const si = clamp(Math.round(p.stringIndex), 0, 3);
        if (activeStringMinSemi[si] <= p.semitoneOffset) continue;
        if (pEnd > prevStopEnd) {
          prevStopEnd = pEnd;
          prevStop = p;
        }
      }
      if (prevStop) {
        outBuffer.push(prevStop);
      }
    }
  }

  return outBuffer;
}

const VIOLIN_FINGER_WRIST_LAG = [0, 0.39, 0.26, 0.15, 0.04] as const;

const VIOLIN_ACTIVE_CURVE_LH: ReadonlyArray<{ readonly dx: number; readonly dy: number; readonly dz: number }> = [
  { dx: 0, dy: 0, dz: 0 },
  { dx: 0.0, dy: -0.045, dz: -0.032 },
  { dx: -0.004, dy: -0.048, dz: -0.036 },
  { dx: -0.008, dy: -0.046, dz: -0.032 },
  { dx: -0.010, dy: -0.038, dz: -0.028 },
];

const PALM_OPT_DIRS: ReadonlyArray<readonly [number, number, number]> = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
  [-0.7, 0.7, 0],
  [0.7, -0.7, 0],
  [0, 0.7, 0.7],
  [0, -0.7, -0.7],
  [-0.7, 0, 0.7],
  [0.7, 0, -0.7],
];

// Preallocated module-level scratch structs for zero-allocation palm optimization
const _optAl: Vec3Like = { x: 0, y: 0, z: 0 };
const _optP: Vec3Like = { x: 0, y: 0, z: 0 };
const _optJ0W: Vec3Like = { x: 0, y: 0, z: 0 };
const _optJ1W: Vec3Like = { x: 0, y: 0, z: 0 };
const _optJ2W: Vec3Like = { x: 0, y: 0, z: 0 };
const _optTipW: Vec3Like = { x: 0, y: 0, z: 0 };
const _optIdleW: Vec3Like = { x: 0, y: 0, z: 0 };
const _optThumbJ0W: Vec3Like = { x: 0, y: 0, z: 0 };
const _optIk: ViolinFingerIKResult = {
  j1Aligned: { x: 0, y: 0, z: 0 },
  j2Aligned: { x: 0, y: 0, z: 0 },
  tipAligned: { x: 0, y: 0, z: 0 },
  theta0Deg: 0,
  theta1Deg: 0,
  theta2Deg: 0,
  splayUsedDeg: 0,
};

export function computeViolinLeftHandPose(
  specs: readonly ViolinFingerSpec[],
  activePlans: readonly ViolinNotePlan[],
  manualNotes: readonly ManualViolinNote[],
  out: ViolinHandPoseTarget = createEmptyViolinPoseTarget(),
  fallbackPosition?: number,
): ViolinHandPoseTarget {
  for (let i = 0; i < 5; i++) {
    _lhCountByFinger[i] = 0;
    _lhSemiByFinger[i] = 0;
    _lhStrByFinger[i] = -1;
    out.targetWorld[i] = null;
  }

  let hasActive = false;
  let sumStrX = 0;
  let strCount = 0;
  let sumStopZ = 0;
  let sumEstWristZ = 0;
  let stopCount = 0;
  let minStopZ = Infinity;
  let maxStopZ = -Infinity;
  let maxSemi = 0;

  const registerStopped = (si: ViolinStringIndex, semi: number, xrFinger: ViolinXrFinger) => {
    const idx = xrFinger - 1;
    const clampedSemi = clamp(semi, 1, 24);
    const z = getViolinSemitoneZ(clampedSemi);
    const u = clamp((z - NUT_Z) / SCALE_LENGTH, 0, 1);
    const pt = getViolinStringPointVec(si, u, _scratchA);
    const surfY = Math.max(pt.y, getViolinFingerboardTopY(z));
    const targetY = surfY + VIOLIN_ACTIVE_TIP_PAD_Y[xrFinger];

    if (_lhCountByFinger[idx] === 0) {
      _lhTargetBuf[idx].x = pt.x;
      _lhTargetBuf[idx].y = targetY;
      _lhTargetBuf[idx].z = z;
      _lhCountByFinger[idx] = 1;
      _lhSemiByFinger[idx] = clampedSemi;
      _lhStrByFinger[idx] = si;
    } else {
      // Perfect-fifth double stop using one finger across adjacent strings: straddle cleanly!
      const n = _lhCountByFinger[idx];
      _lhTargetBuf[idx].x = (_lhTargetBuf[idx].x * n + pt.x) / (n + 1);
      _lhTargetBuf[idx].y = Math.max(_lhTargetBuf[idx].y, targetY);
      _lhTargetBuf[idx].z = (_lhTargetBuf[idx].z * n + z) / (n + 1);
      _lhCountByFinger[idx] = n + 1;
    }

    sumStrX += pt.x;
    strCount += 1;
    sumStopZ += z;
    sumEstWristZ += z + VIOLIN_FINGER_WRIST_LAG[xrFinger - 1];
    stopCount += 1;
    if (z < minStopZ) minStopZ = z;
    if (z > maxStopZ) maxStopZ = z;
    if (clampedSemi > maxSemi) maxSemi = clampedSemi;
    hasActive = true;
  };

  for (let i = 0; i < activePlans.length; i++) {
    const plan = activePlans[i];
    if (plan.finger <= 0 || plan.semitoneOffset <= 0) continue;
    const si = clamp(Math.round(plan.stringIndex), 0, 3) as ViolinStringIndex;
    const xrFinger = clamp(Math.round(plan.finger) + 1, 2, 5) as ViolinXrFinger;
    registerStopped(si, plan.semitoneOffset, xrFinger);
  }

  for (let i = 0; i < manualNotes.length; i++) {
    const mn = manualNotes[i];
    const si = clamp(Math.round(mn.stringIndex), 0, 3) as ViolinStringIndex;
    const semi = clamp(mn.midi - VIOLIN_OPEN_MIDI[si], 0, 24);
    if (semi <= 0) continue;
    const finger14 = semi <= 2 ? 1 : semi <= 4 ? 2 : semi <= 6 ? 3 : 4;
    const xrFinger = (finger14 + 1) as ViolinXrFinger;
    registerStopped(si, semi, xrFinger);
  }

  // Subtle Z stagger when multiple DIFFERENT active fingers land on the exact same semitone stop
  for (let i = 1; i < 5; i++) {
    if (_lhCountByFinger[i] === 0) continue;
    let sameCount = 0;
    let rank = 0;
    for (let j = 1; j < 5; j++) {
      if (_lhCountByFinger[j] === 0) continue;
      if (Math.abs(_lhSemiByFinger[j] - _lhSemiByFinger[i]) <= 0.15) {
        sameCount += 1;
        if (j < i) rank += 1;
      }
    }
    if (sameCount >= 2) {
      const stagger = (rank - (sameCount - 1) * 0.5) * 0.022;
      const newZ = clamp(_lhTargetBuf[i].z + stagger, NUT_Z + 0.04, FINGERBOARD_END_Z - 0.04);
      _lhTargetBuf[i].z = newZ;
      const f = (i + 1) as ViolinXrFinger;
      const surfY = Math.max(
        getViolinStringPointVec(_lhStrByFinger[i] as ViolinStringIndex, (newZ - NUT_Z) / SCALE_LENGTH, _scratchA).y,
        getViolinFingerboardTopY(newZ),
      );
      _lhTargetBuf[i].y = Math.max(_lhTargetBuf[i].y, surfY + VIOLIN_ACTIVE_TIP_PAD_Y[f]);
    }
  }

  // Estimate position zone for high-position upper-bout shoulder rotation (Pos 3–7)
  let estStopZ: number;
  let estWristZ: number;
  if (stopCount > 0) {
    estStopZ = sumStopZ / stopCount;
    estWristZ = sumEstWristZ / stopCount;
  } else {
    const primaryPlan = activePlans[0];
    const rawPos = primaryPlan?.position || fallbackPosition || 1;
    const posIdx = clamp(Math.round(rawPos) - 1, 0, 6);
    estStopZ = getViolinSemitoneZ(POSITION_BASE_SEMITONES[posIdx] + 2);
    estWristZ = estStopZ + 0.26;
  }
  const avgStrX = strCount > 0 ? sumStrX / strCount : 0.0;
  const strNorm = clamp(avgStrX / 0.12, -1, 1);

  const effWristZ = stopCount > 0 ? Math.max(estWristZ, maxStopZ - 0.12) : estWristZ;
  const rawHighShift = clamp((effWristZ - (VIOLIN_BODY_Z_MIN - 0.06)) / 0.12, 0, 1);
  const highShift = rawHighShift * rawHighShift * (3 - 2 * rawHighShift);

  const zSpan = stopCount >= 2 ? maxStopZ - minStopZ : 0;
  const rollOver = clamp((zSpan - 0.28) * 1.4 + Math.max(0, -strNorm) * 0.28, 0, 0.72);
  const effRoll = rollOver * (1 - highShift * 0.65);

  // Authentic violin left-hand orthonormal basis (zero Euler ambiguity)
  _lhAxisZ.x = 0.22 + strNorm * 0.04 + highShift * 0.06;
  _lhAxisZ.y = -0.85 + strNorm * 0.03 + highShift * 0.51;
  _lhAxisZ.z = 0.48 + strNorm * 0.02 + highShift * 0.42;

  _lhAxisY.x = Math.max(0.50, 0.84 - strNorm * 0.04 - highShift * 0.28 - effRoll * 0.22);
  _lhAxisY.y = 0.48 + strNorm * 0.04 + highShift * 0.35 + effRoll * 0.26;
  _lhAxisY.z = 0.08 + highShift * 0.04 + effRoll * 0.08;

  _lhAxisX.x = _lhAxisY.y * _lhAxisZ.z - _lhAxisY.z * _lhAxisZ.y;
  _lhAxisX.y = _lhAxisY.z * _lhAxisZ.x - _lhAxisY.x * _lhAxisZ.z;
  _lhAxisX.z = _lhAxisY.x * _lhAxisZ.y - _lhAxisY.y * _lhAxisZ.x;

  basisToQuat(_lhAxisX, _lhAxisY, _lhAxisZ, out.palmQuat);
  out.palmEuler.x = 0;
  out.palmEuler.y = 0;
  out.palmEuler.z = 0;

  const fbTopAtStop = getViolinFingerboardTopY(clamp(estStopZ, NUT_Z, FINGERBOARD_END_Z));

  // Unified active-tip-anchored base palm position across Positions 1–7
  let baseX = 0;
  let baseY = 0;
  let baseZ = 0;
  if (hasActive) {
    let sx = 0;
    let sy = 0;
    let sz = 0;
    let cnt = 0;
    for (let i = 1; i < 5; i++) {
      if (_lhCountByFinger[i] === 0) continue;
      const j0 = specs[i].j0Aligned;
      const ac = VIOLIN_ACTIVE_CURVE_LH[i];
      _scratchA.x = (j0.x + ac.dx) * VIOLIN_HAND_SCALE;
      _scratchA.y = (j0.y + ac.dy) * VIOLIN_HAND_SCALE;
      _scratchA.z = (j0.z + ac.dz) * VIOLIN_HAND_SCALE;
      rotateVecByQuat(_scratchA, out.palmQuat, _scratchB);
      sx += _lhTargetBuf[i].x - _scratchB.x;
      sy += _lhTargetBuf[i].y - _scratchB.y;
      sz += _lhTargetBuf[i].z - _scratchB.z;
      cnt += 1;
    }
    const invCnt = 1 / Math.max(1, cnt);
    baseX = sx * invCnt;
    baseY = sy * invCnt;
    baseZ = sz * invCnt;
  } else {
    const j0 = specs[2].j0Aligned;
    const ac = VIOLIN_ACTIVE_CURVE_LH[2];
    _scratchA.x = (j0.x + ac.dx) * VIOLIN_HAND_SCALE;
    _scratchA.y = (j0.y + ac.dy) * VIOLIN_HAND_SCALE;
    _scratchA.z = (j0.z + ac.dz) * VIOLIN_HAND_SCALE;
    rotateVecByQuat(_scratchA, out.palmQuat, _scratchB);
    baseX = -_scratchB.x;
    baseY = fbTopAtStop + 0.08 - _scratchB.y;
    baseZ = estStopZ - _scratchB.z;
  }

  const strictLowPos = hasActive && maxSemi <= 4 && effWristZ < VIOLIN_BODY_Z_MIN - 0.14;
  if (strictLowPos && baseY > fbTopAtStop - 0.04) {
    baseY = fbTopAtStop - 0.04;
  }
  if (strictLowPos && strNorm > 0.1) {
    baseX -= strNorm * 0.07;
  }
  baseZ = clamp(baseZ, NUT_Z + 0.12, FINGERBOARD_END_Z + 0.45);

  out.palmPos.x = baseX;
  out.palmPos.y = baseY;
  out.palmPos.z = baseZ;
  enforceViolinPalmUndersideClearance(out.palmPos, out.palmQuat, VIOLIN_PALM_CLEARANCE_MARGIN, null, 'left');

  invertUnitQuat(out.palmQuat, _scratchInvQ);

  // Deterministic zero-allocation projected coordinate descent refining palmPos so every active
  // fingertip lands tightly on its string pad while keeping palm, knuckles, thumb & arch clean.
  if (hasActive) {
    const thumbJ0 = specs[0].j0Aligned;
    _scratchA.x = thumbJ0.x * VIOLIN_HAND_SCALE;
    _scratchA.y = thumbJ0.y * VIOLIN_HAND_SCALE;
    _scratchA.z = thumbJ0.z * VIOLIN_HAND_SCALE;
    rotateVecByQuat(_scratchA, out.palmQuat, _optThumbJ0W);

    const evalPalm = (px: number, py: number, pz: number): number => {
      _optP.x = px;
      _optP.y = py;
      _optP.z = pz;
      let cost = 0;

      for (let g = 0; g < VIOLIN_LH_PALM_GUARD_POINTS.length; g++) {
        const gp = VIOLIN_LH_PALM_GUARD_POINTS[g];
        rotateVecByQuat(gp, out.palmQuat, _scratchB);
        const guardR =
          g >= 14 ? VIOLIN_PHALANX_R[(g - 13) as ViolinXrFinger][0] + 0.004 : 0.024;
        const pen = measurePointPenetrationIntoViolin(
          px + _scratchB.x,
          py + _scratchB.y,
          pz + _scratchB.z,
          guardR + 0.014,
        );
        if (pen > 0) {
          const d = pen + 0.010;
          cost += d * d * 14000;
        }
      }

      if (strictLowPos) {
        const fbP = getViolinFingerboardTopY(clamp(pz, NUT_Z, FINGERBOARD_END_Z));
        if (py > fbP - 0.03) {
          const dy = py - (fbP - 0.03);
          cost += dy * dy * 4000;
        }
        const thumbReachExcess = px + _optThumbJ0W.x - 0.44;
        if (thumbReachExcess > 0) {
          cost += thumbReachExcess * thumbReachExcess * 2500;
        }
      }

      for (let i = 1; i < 5; i++) {
        if (_lhCountByFinger[i] === 0) continue;
        const sp = specs[i];
        const tw = _lhTargetBuf[i];
        worldToAligned(tw, _optP, _scratchInvQ, _optAl);
        solveViolinFingerIK(sp, _optAl, true, _optIk, false);
        alignedToWorld(sp.j0Aligned, _optP, out.palmQuat, _optJ0W);
        alignedToWorld(_optIk.j1Aligned, _optP, out.palmQuat, _optJ1W);
        alignedToWorld(_optIk.j2Aligned, _optP, out.palmQuat, _optJ2W);
        alignedToWorld(_optIk.tipAligned, _optP, out.palmQuat, _optTipW);

        const ex = _optTipW.x - tw.x;
        const ey = _optTipW.y - tw.y;
        const ez = _optTipW.z - tw.z;
        cost += (ex * ex + ey * ey * 3.0 + ez * ez) * 900;

        const fbT = getViolinFingerboardTopY(clamp(tw.z, NUT_Z, FINGERBOARD_END_Z));
        const archDef = fbT + 0.092 - _optJ1W.y;
        if (archDef > 0) {
          cost += archDef * archDef * 4000;
        }

        const caps = VIOLIN_PHALANX_R[(i + 1) as ViolinXrFinger];
        const spen = Math.max(
          measureSegmentPenetrationIntoViolin(_optJ0W, _optJ1W, caps[0] + 0.010, 5),
          measureSegmentPenetrationIntoViolin(_optJ1W, _optJ2W, caps[1] + 0.004, 5),
          measureSegmentPenetrationIntoViolin(_optJ2W, _optTipW, caps[2] + 0.002, 5),
        );
        if (spen > 0.0005) {
          const d = spen + 0.012;
          cost += d * d * 10000;
        }
      }

      // Guard left thumb proximal segment against neck underside/edge across neck & heel transition
      if (pz <= VIOLIN_BODY_Z_MIN - 0.06) {
        const tz = clamp(pz - 0.34, NUT_Z + 0.06, VIOLIN_BODY_Z_MIN - 0.08);
        const tFbW = getViolinFingerboardHalfWidth(clamp(tz, NUT_Z, FINGERBOARD_END_Z));
        const tNeckY = getViolinNeckMinY(tz);
        const tR = VIOLIN_TIP_SKIN_R[1];
        if (pz > VIOLIN_BODY_Z_MIN - 0.14) {
          _optTipW.x = -tFbW * 0.55;
          _optTipW.y = tNeckY - tR - 0.014;
        } else {
          _optTipW.x = -tFbW - tR - 0.014;
          _optTipW.y = tNeckY + 0.015;
        }
        _optTipW.z = tz;
        worldToAligned(_optTipW, _optP, _scratchInvQ, _optAl);
        solveViolinFingerIK(specs[0], _optAl, true, _optIk, true);
        alignedToWorld(specs[0].j0Aligned, _optP, out.palmQuat, _optJ0W);
        alignedToWorld(_optIk.j1Aligned, _optP, out.palmQuat, _optJ1W);
        const tPen = measureSegmentPenetrationIntoViolin(_optJ0W, _optJ1W, VIOLIN_PHALANX_R[1][0] + 0.004, 5);
        if (tPen > 0.0005) {
          const d = tPen + 0.012;
          cost += d * d * 10000;
        }
      }

      const rdx = px - baseX;
      const rdy = py - baseY;
      const rdz = pz - baseZ;
      cost += (rdx * rdx + rdy * rdy + rdz * rdz) * 0.12;
      return cost;
    };

    let bestCost = evalPalm(out.palmPos.x, out.palmPos.y, out.palmPos.z);
    if (bestCost > 0.015) {
      let step = 0.12;
      for (let iter = 0; iter < 18; iter++) {
        let improved = false;
        for (let d = 0; d < PALM_OPT_DIRS.length; d++) {
          const dir = PALM_OPT_DIRS[d];
          const nx = out.palmPos.x + dir[0] * step;
          const ny = out.palmPos.y + dir[1] * step;
          const nz = clamp(out.palmPos.z + dir[2] * step, NUT_Z + 0.06, FINGERBOARD_END_Z + 0.50);
          const c = evalPalm(nx, ny, nz);
          if (c < bestCost - 1e-5) {
            bestCost = c;
            out.palmPos.x = nx;
            out.palmPos.y = ny;
            out.palmPos.z = nz;
            improved = true;
          }
        }
        if (!improved) step *= 0.55;
        if (step < 0.005 || bestCost <= 0.015) break;
      }
      enforceViolinPalmUndersideClearance(out.palmPos, out.palmQuat, VIOLIN_PALM_CLEARANCE_MARGIN, null, 'left');
    }
  }

  const palmZ = out.palmPos.z;
  out.rimBoost = hasActive ? 0.68 : 0.0;

  // Left thumb (f=1): rests on G-string neck flank (-X) in low positions,
  // tucks below neck heel around upper-bout transition, and tucks softly inside palm in Pos 4–7.
  const thumbZ = clamp(palmZ - 0.34, NUT_Z + 0.06, VIOLIN_BODY_Z_MIN - 0.08);
  const thumbFbW = getViolinFingerboardHalfWidth(clamp(thumbZ, NUT_Z, FINGERBOARD_END_Z));
  const thumbNeckMinY = getViolinNeckMinY(thumbZ);
  const thumbR = VIOLIN_TIP_SKIN_R[1];
  let thumbJ0WorldY: number;
  if (hasActive) {
    thumbJ0WorldY = out.palmPos.y + _optThumbJ0W.y;
  } else {
    const thumbJ0 = specs[0].j0Aligned;
    _scratchA.x = thumbJ0.x * VIOLIN_HAND_SCALE;
    _scratchA.y = thumbJ0.y * VIOLIN_HAND_SCALE;
    _scratchA.z = thumbJ0.z * VIOLIN_HAND_SCALE;
    rotateVecByQuat(_scratchA, out.palmQuat, _scratchB);
    thumbJ0WorldY = out.palmPos.y + _scratchB.y;
  }
  const thumbHeelTargetY = thumbNeckMinY - thumbR - 0.014;

  if (
    (highShift > 0.38 && palmZ > VIOLIN_BODY_Z_MIN - 0.14) ||
    (palmZ > VIOLIN_BODY_Z_MIN && thumbHeelTargetY > thumbJ0WorldY + 0.06)
  ) {
    const j0Thumb = specs[0].j0Aligned;
    out.tipAligned[0].x = j0Thumb.x + 0.025;
    out.tipAligned[0].y = j0Thumb.y - 0.036;
    out.tipAligned[0].z = j0Thumb.z - 0.010;
    out.targetWorld[0] = null;
    out.isActive[0] = false;
  } else if (palmZ > VIOLIN_BODY_Z_MIN - 0.06) {
    _lhTargetBuf[0].x = -thumbFbW * 0.55;
    _lhTargetBuf[0].y = thumbHeelTargetY;
    _lhTargetBuf[0].z = clamp(thumbZ, NUT_Z + 0.06, VIOLIN_BODY_Z_MIN - 0.08);
    out.isActive[0] = hasActive;
    out.targetWorld[0] = _lhTargetBuf[0];
    worldToAligned(_lhTargetBuf[0], out.palmPos, _scratchInvQ, out.tipAligned[0]);
  } else {
    _lhTargetBuf[0].x = -thumbFbW - thumbR - 0.014;
    _lhTargetBuf[0].y = thumbNeckMinY + 0.015;
    _lhTargetBuf[0].z = thumbZ;
    out.isActive[0] = hasActive;
    out.targetWorld[0] = _lhTargetBuf[0];
    worldToAligned(_lhTargetBuf[0], out.palmPos, _scratchInvQ, out.tipAligned[0]);
  }

  // Active stopped tips & world-space poised idle hover tips (keeping idle fingers naturally arched near the board)
  const hoverGap = hasActive ? 0.064 : 0.084;
  const fallbackPosIdx = clamp(Math.round(activePlans[0]?.position || fallbackPosition || 1) - 1, 0, 6);
  for (let i = 1; i < 5; i++) {
    const f = (i + 1) as ViolinXrFinger;
    if (_lhCountByFinger[i] > 0) {
      out.isActive[i] = true;
      out.targetWorld[i] = _lhTargetBuf[i];
      worldToAligned(_lhTargetBuf[i], out.palmPos, _scratchInvQ, out.tipAligned[i]);
    } else {
      out.isActive[i] = false;
      out.targetWorld[i] = null;
      let prevIdx = -1;
      let nextIdx = -1;
      for (let k = i - 1; k >= 1; k--) {
        if (_lhCountByFinger[k] > 0) {
          prevIdx = k;
          break;
        }
      }
      for (let k = i + 1; k < 5; k++) {
        if (_lhCountByFinger[k] > 0) {
          nextIdx = k;
          break;
        }
      }
      let idleSemi: number;
      if (prevIdx >= 1 && nextIdx >= 1) {
        idleSemi =
          _lhSemiByFinger[prevIdx] +
          (_lhSemiByFinger[nextIdx] - _lhSemiByFinger[prevIdx]) * ((i - prevIdx) / (nextIdx - prevIdx));
      } else if (prevIdx >= 1) {
        idleSemi = _lhSemiByFinger[prevIdx] + (i - prevIdx) * 1.45;
      } else if (nextIdx >= 1) {
        idleSemi = _lhSemiByFinger[nextIdx] - (nextIdx - i) * 1.45;
      } else {
        idleSemi = POSITION_BASE_SEMITONES[fallbackPosIdx] + (i - 1) * 1.5;
      }
      idleSemi = clamp(idleSemi, 0.8, 22);
      const iz = clamp(getViolinSemitoneZ(idleSemi), NUT_Z + 0.08, FINGERBOARD_END_Z - 0.06);
      const fbW = getViolinFingerboardHalfWidth(iz);
      const ix = clamp(avgStrX + 0.02, -fbW * 0.72, fbW * 0.72);
      const fbTop = getViolinFingerboardTopY(iz);
      _optIdleW.x = ix;
      _optIdleW.y = fbTop + VIOLIN_ACTIVE_TIP_PAD_Y[f] + hoverGap;
      _optIdleW.z = iz;
      worldToAligned(_optIdleW, out.palmPos, _scratchInvQ, out.tipAligned[i]);
    }
  }

  return out;
}

// Authentic Franco-Belgian right-hand bow hold in `bowAssembly` local space (matched to photo refs):
// Stick sits at y=[0.058..0.186], z=[-0.064..+0.064]; wrist/palm hover cleanly ABOVE & BEHIND (+Y, +Z),
// gently pronated toward the index finger; index/middle/ring drape snugly OVER the stick & front (-Z)
// face of the ebony frog, pinky perches rounded ON TOP (+Y) ahead of the screw, and bent thumb cradles
// the frog throat underside on the player side (+Z) — ZERO stick or violin penetration!
const BOW_RH_PALM_LOCAL: Vec3Like = { x: 3.04, y: 0.50, z: 0.72 };
const BOW_RH_TIP_LOCAL: readonly [Vec3Like, Vec3Like, Vec3Like, Vec3Like, Vec3Like] = [
  { x: 2.86, y: 0.068, z: 0.104 }, // f=1 thumb: bent cradling player-side (+Z) frog throat underside
  { x: 2.66, y: 0.145, z: -0.114 }, // f=2 index: draped OVER top of silver winding onto front (-Z) face
  { x: 2.91, y: 0.130, z: -0.118 }, // f=3 middle: opposite thumb, draped over stick onto front (-Z) frog face
  { x: 3.12, y: 0.136, z: -0.116 }, // f=4 ring: snugly draped over front (-Z) ebony frog face
  { x: 3.35, y: 0.236, z: -0.004 }, // f=5 pinky: rounded right ON TOP (+Y) of stick ahead of screw
];

const _rhTargetBuf: [Vec3Like, Vec3Like, Vec3Like, Vec3Like, Vec3Like] = [
  { x: 0, y: 0, z: 0 },
  { x: 0, y: 0, z: 0 },
  { x: 0, y: 0, z: 0 },
  { x: 0, y: 0, z: 0 },
  { x: 0, y: 0, z: 0 },
];

function bowLocalToRoot(localPt: Vec3Like, frame: ViolinBowFrogFrame, out: Vec3Like): Vec3Like {
  rotateVecByQuat(localPt, frame.assemblyQuat, out);
  out.x += frame.assemblyPos.x;
  out.y += frame.assemblyPos.y;
  out.z += frame.assemblyPos.z;
  return out;
}

/**
 * Computes the right bow-hand pose locked to the live `ViolinBow3D` frog transform.
 * Wrist hovers cleanly above & behind the stick (+Y, +Z), index/middle/ring drape over the top
 * onto the front (-Z) face, pinky perches rounded on top, thumb cradles the frog throat underside,
 * and every segment stays 100% clear of BOTH the violin body/bridge AND the bow stick interior.
 */
export function computeViolinRightHandPose(
  _specs: readonly ViolinFingerSpec[],
  bowFrogFrame: ViolinBowFrogFrame,
  out: ViolinHandPoseTarget = createEmptyViolinPoseTarget(),
): ViolinHandPoseTarget {
  // Subtle dynamic pronation & wrist weight modulation with bow velocity
  const drive = bowFrogFrame.isBowing ? clamp(bowFrogFrame.velocity, 0.25, 1.0) : 0;
  _scratchA.x = BOW_RH_PALM_LOCAL.x;
  _scratchA.y = BOW_RH_PALM_LOCAL.y - drive * 0.010 + (bowFrogFrame.isPizzicato ? 0.04 : 0);
  _scratchA.z = BOW_RH_PALM_LOCAL.z;
  bowLocalToRoot(_scratchA, bowFrogFrame, out.palmPos);

  // Authentic Franco-Belgian bow-hold pronation toward index finger on top of live bow tilt quaternion
  const localPitch = -0.30 - drive * 0.03;
  const localYaw = 0.22;
  const localRoll = 0.12 + drive * 0.02;
  out.palmEuler.x = localPitch;
  out.palmEuler.y = localYaw;
  out.palmEuler.z = localRoll;
  eulerYXZToQuat(localPitch, localYaw, localRoll, _scratchQ);
  mulQuat(bowFrogFrame.assemblyQuat, _scratchQ, out.palmQuat);

  // Guard right palm/wrist against BOTH violin body/bridge AND bow stick
  enforceViolinPalmUndersideClearance(
    out.palmPos,
    out.palmQuat,
    VIOLIN_PALM_CLEARANCE_MARGIN,
    bowFrogFrame,
    'right',
  );
  out.rimBoost = bowFrogFrame.isBowing ? 0.25 + drive * 0.55 : 0.0;

  invertUnitQuat(out.palmQuat, _scratchInvQ);

  for (let i = 0; i < 5; i++) {
    const f = (i + 1) as ViolinXrFinger;
    const localTip = BOW_RH_TIP_LOCAL[i];
    bowLocalToRoot(localTip, bowFrogFrame, _rhTargetBuf[i]);

    // Ensure target tip stays cleanly above violin body/bridge/tailpiece if frog sweeps directly over them
    const surfY = getViolinSurfaceHeightAt(
      _rhTargetBuf[i].x,
      _rhTargetBuf[i].z,
      VIOLIN_FOOTPRINT_RX[f],
      VIOLIN_FOOTPRINT_RZ[f],
    );
    if (surfY > -Infinity) {
      const minY = surfY + VIOLIN_TIP_SKIN_R[f] + 0.016;
      if (_rhTargetBuf[i].y < minY) {
        _rhTargetBuf[i].y = minY;
      }
    }

    out.isActive[i] = true;
    out.targetWorld[i] = _rhTargetBuf[i];
    worldToAligned(_rhTargetBuf[i], out.palmPos, _scratchInvQ, out.tipAligned[i]);
  }

  return out;
}

export interface SolvedViolinFingerState {
  j0World: Vec3Like;
  j1World: Vec3Like;
  j2World: Vec3Like;
  tipWorld: Vec3Like;
  ik: ViolinFingerIKResult;
  tipAligned: Vec3Like;
  isActive: boolean;
}

export function createSolvedViolinFingerStates(): [
  SolvedViolinFingerState,
  SolvedViolinFingerState,
  SolvedViolinFingerState,
  SolvedViolinFingerState,
  SolvedViolinFingerState,
] {
  const mk = (): SolvedViolinFingerState => ({
    j0World: { x: 0, y: 0, z: 0 },
    j1World: { x: 0, y: 0, z: 0 },
    j2World: { x: 0, y: 0, z: 0 },
    tipWorld: { x: 0, y: 0, z: 0 },
    ik: {
      j1Aligned: { x: 0, y: 0, z: 0 },
      j2Aligned: { x: 0, y: 0, z: 0 },
      tipAligned: { x: 0, y: 0, z: 0 },
      theta0Deg: 0,
      theta1Deg: 0,
      theta2Deg: 0,
      splayUsedDeg: 0,
    },
    tipAligned: { x: 0, y: 0, z: 0 },
    isActive: false,
  });
  return [mk(), mk(), mk(), mk(), mk()];
}

function updateWorldJoints(
  spec: ViolinFingerSpec,
  palmPos: Vec3Like,
  palmQuat: QuatLike,
  state: SolvedViolinFingerState,
): void {
  alignedToWorld(spec.j0Aligned, palmPos, palmQuat, state.j0World);
  alignedToWorld(state.ik.j1Aligned, palmPos, palmQuat, state.j1World);
  alignedToWorld(state.ik.j2Aligned, palmPos, palmQuat, state.j2World);
  alignedToWorld(state.ik.tipAligned, palmPos, palmQuat, state.tipWorld);
}

const _worldFix: Vec3Like = { x: 0, y: 0, z: 0 };

/**
 * 10-pass iterative 3D surface & solid-obstacle clearance guarding every phalanx segment
 * (`j0->j1`, `j1->j2`, `j2->tip`) against `violin.glb` (including pegbox/pegs) AND (for RH)
 * against the `bow.glb` stick/frog solid so the stick NEVER pierces through any finger!
 */
export function applyViolinFingerClearance(
  side: ViolinHandSide,
  spec: ViolinFingerSpec,
  palmPos: Vec3Like,
  palmQuat: QuatLike,
  invPalmQuat: QuatLike,
  state: SolvedViolinFingerState,
  bowFrame?: ViolinBowFrogFrame | null,
): void {
  const f = spec.finger;
  const rX = VIOLIN_FOOTPRINT_RX[f];
  const rZ = VIOLIN_FOOTPRINT_RZ[f];
  const isLeftThumb = side === 'left' && f === 1;
  const isRightHand = side === 'right';
  const tipPadActive = VIOLIN_ACTIVE_TIP_PAD_Y[f] - 0.002;
  const tipClearMin = state.isActive
    ? tipPadActive
    : VIOLIN_TIP_SKIN_R[f] + VIOLIN_IDLE_HOVER_MARGIN;
  const j2ClearMin = state.isActive
    ? VIOLIN_J2_SKIN_R[f] + 0.006
    : VIOLIN_J2_SKIN_R[f] + VIOLIN_IDLE_JOINT_MARGIN;
  const j1ClearMin = state.isActive
    ? VIOLIN_J1_SKIN_R[f] + 0.006
    : VIOLIN_J1_SKIN_R[f] + VIOLIN_IDLE_JOINT_MARGIN;
  const caps = VIOLIN_PHALANX_R[f];

  for (let pass = 0; pass < 20; pass++) {
    solveViolinFingerIK(spec, state.tipAligned, state.isActive, state.ik, isLeftThumb);
    updateWorldJoints(spec, palmPos, palmQuat, state);

    if (isLeftThumb) {
      const p0 = measureSegmentPenetrationIntoViolin(state.j0World, state.j1World, caps[0], 7);
      const p1 = measureSegmentPenetrationIntoViolin(state.j1World, state.j2World, caps[1], 7);
      const p2 = measureSegmentPenetrationIntoViolin(state.j2World, state.tipWorld, caps[2], 7);
      const pen = Math.max(p0, p1, p2);
      if (pen <= 0.0004) break;
      const midY = 0.5 * (state.j1World.y + state.j2World.y);
      const midZ = 0.5 * (state.j1World.z + state.j2World.z);
      const inUpperBout = palmPos.z > VIOLIN_BODY_Z_MIN - 0.14;
      const segAboveBody =
        state.tipWorld.z >= VIOLIN_BODY_Z_MIN ||
        state.j0World.z >= VIOLIN_BODY_Z_MIN ||
        midZ >= VIOLIN_BODY_Z_MIN ||
        (inUpperBout &&
          midY > getViolinBodyTopY(clamp(midZ, VIOLIN_BODY_Z_MIN, VIOLIN_BODY_Z_MAX)) - 0.14 &&
          palmPos.y > -0.10);
      const neckZone = state.j0World.z < VIOLIN_BODY_Z_MIN && state.tipWorld.z < VIOLIN_BODY_Z_MIN;
      if (!neckZone || segAboveBody) {
        const refZ = clamp(0.5 * (state.j1World.z + state.tipWorld.z), VIOLIN_BODY_Z_MIN, VIOLIN_BODY_Z_MAX);
        const bodyTop = getViolinBodyTopY(refZ);
        const targetY = Math.min(state.tipWorld.y + pen + 0.015, Math.max(bodyTop + caps[2] + 0.03, state.j0World.y + 0.02));
        _worldFix.x = state.tipWorld.x + pen * 0.85 + 0.025;
        _worldFix.y = targetY;
        _worldFix.z = state.tipWorld.z;
      } else {
        const tipZ = clamp(state.tipWorld.z, NUT_Z - 0.06, VIOLIN_BODY_Z_MIN);
        const neckMinY = getViolinNeckMinY(tipZ);
        const fbW = getViolinFingerboardHalfWidth(clamp(tipZ, NUT_Z, FINGERBOARD_END_Z));
        const onGFlank = state.tipWorld.x < -fbW * 0.4;
        const underNeck = state.tipWorld.y <= neckMinY + 0.02;
        if (inUpperBout && palmPos.y > -0.10) {
          _worldFix.x = state.tipWorld.x + pen * 0.65 + 0.012;
          _worldFix.y = state.tipWorld.y - (pen + 0.020);
          _worldFix.z = state.tipWorld.z + 0.012;
        } else if (p0 > 0.0005 && p0 >= p1 && p0 >= p2) {
          // Pull proximal thumb segment (j0->j1) down & outward away from the neck underside/edge
          _worldFix.x = state.tipWorld.x - (onGFlank ? pen * 0.9 + 0.010 : pen * 0.35);
          _worldFix.y = state.tipWorld.y - (pen + 0.024);
          _worldFix.z = state.tipWorld.z + (state.j1World.z < NUT_Z + 0.08 ? 0.022 : 0.008);
        } else {
          _worldFix.x = state.tipWorld.x - (onGFlank ? pen * 0.95 + 0.008 : pen * 0.45);
          _worldFix.y = state.tipWorld.y - (underNeck ? pen + 0.008 : pen * 0.90 + 0.010);
          _worldFix.z = state.tipWorld.z + (state.tipWorld.z < NUT_Z + 0.08 ? 0.020 : 0);
        }
      }
      worldToAligned(_worldFix, palmPos, invPalmQuat, state.tipAligned);
      continue;
    }

    const isActiveLH = side === 'left' && state.isActive;
    let lift = 0;
    let pushX = 0;
    if (isActiveLH) {
      // Narrow surface footprint avoids phantom slope lift while keeping full-radius capsule checks
      const sT = getViolinSurfaceHeightAt(state.tipWorld.x, state.tipWorld.z, rX * 0.35, rZ * 0.20);
      if (sT > -Infinity) {
        lift = Math.max(lift, sT + (tipPadActive - 0.002) - state.tipWorld.y);
      }
      const segPen = Math.max(
        measureSegmentPenetrationIntoViolin(state.j0World, state.j1World, caps[0], 6),
        measureSegmentPenetrationIntoViolin(state.j1World, state.j2World, caps[1], 6),
        measureSegmentPenetrationIntoViolin(state.j2World, state.tipWorld, caps[2], 6),
      );
      if (segPen > 0.0005) {
        lift = Math.max(lift, segPen + 0.003);
      }
    } else {
      const sT = getViolinSurfaceHeightAt(state.tipWorld.x, state.tipWorld.z, rX, rZ);
      const s2 = getViolinSurfaceHeightAt(state.j2World.x, state.j2World.z, rX, rZ * 0.8);
      const s1 = getViolinSurfaceHeightAt(state.j1World.x, state.j1World.z, rX, rZ * 0.8);

      if (sT > -Infinity) lift = Math.max(lift, sT + tipClearMin - state.tipWorld.y);
      if (s2 > -Infinity) lift = Math.max(lift, (s2 + j2ClearMin - state.j2World.y) * 1.25);
      if (s1 > -Infinity) lift = Math.max(lift, (s1 + j1ClearMin - state.j1World.y) * 1.5);

      const p0 = measureSegmentPenetrationIntoViolin(state.j0World, state.j1World, caps[0], 5);
      const p1 = measureSegmentPenetrationIntoViolin(state.j1World, state.j2World, caps[1], 5);
      const p2 = measureSegmentPenetrationIntoViolin(state.j2World, state.tipWorld, caps[2], 5);
      const segPen = Math.max(p0, p1, p2);
      if (segPen > 0.0005) {
        lift = Math.max(lift, segPen + 0.008);
        if (side === 'left' && p0 > 0.0005) {
          pushX = p0 * 0.9 + 0.012;
        }
      }
    }

    let bowPen = 0;
    if (isRightHand && bowFrame) {
      bowPen = Math.max(
        measureSegmentPenetrationIntoBow(state.j0World, state.j1World, caps[0], bowFrame, 6),
        measureSegmentPenetrationIntoBow(state.j1World, state.j2World, caps[1], bowFrame, 6),
        measureSegmentPenetrationIntoBow(state.j2World, state.tipWorld, caps[2], bowFrame, 6),
      );
    }

    if (lift <= 0.0004 && pushX <= 0.0004 && bowPen <= 0.0005) break;

    if (bowPen > 0.0005 && bowFrame) {
      const pushLocal: Vec3Like =
        f === 1
          ? { x: 0, y: bowPen * 0.35 + 0.004, z: bowPen + 0.016 }
          : f === 5
            ? { x: 0, y: bowPen + 0.008, z: 0 }
            : { x: 0, y: bowPen * 0.65 + 0.006, z: -(bowPen * 0.85 + 0.006) };
      rotateVecByQuat(pushLocal, bowFrame.assemblyQuat, _scratchA);
      _worldFix.x = state.tipWorld.x + _scratchA.x;
      _worldFix.y = state.tipWorld.y + Math.max(lift, 0) + _scratchA.y;
      _worldFix.z = state.tipWorld.z + _scratchA.z;
    } else {
      _worldFix.x = state.tipWorld.x + pushX;
      _worldFix.y = state.tipWorld.y + lift + 0.002;
      _worldFix.z = state.tipWorld.z;
    }
    worldToAligned(_worldFix, palmPos, invPalmQuat, state.tipAligned);
  }
}

/**
 * 3D capsule separation between adjacent fingers (f, f+1).
 * Only displaces idle fingers (leaving active stopped fingertips planted accurately on strings).
 */
export function enforceViolinInterFingerSeparation(
  side: ViolinHandSide,
  specs: readonly ViolinFingerSpec[],
  palmPos: Vec3Like,
  palmQuat: QuatLike,
  invPalmQuat: QuatLike,
  states: [
    SolvedViolinFingerState,
    SolvedViolinFingerState,
    SolvedViolinFingerState,
    SolvedViolinFingerState,
    SolvedViolinFingerState,
  ],
): void {
  const MAX_PEN = 0.008;
  for (let pass = 0; pass < 8; pass++) {
    let anyMoved = false;
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 5; j++) {
        if (i === 0 && j === 1) continue;
        const a = states[i];
        const b = states[j];
        if (a.isActive && b.isActive) continue;

        const rA = VIOLIN_PHALANX_R[specs[i].finger][2];
        const rB = VIOLIN_PHALANX_R[specs[j].finger][2];
        const dist = segSegDist3D(a.j2World, a.tipWorld, b.j2World, b.tipWorld);
        const minSep = rA + rB - MAX_PEN;
        if (dist >= minSep) continue;

        const push = minSep - dist + 0.012;
        const moveIdx = !b.isActive ? j : i;
        const stayIdx = moveIdx === i ? j : i;
        const mover = states[moveIdx];
        const anchor = states[stayIdx];

        const zSign = mover.tipWorld.z >= anchor.tipWorld.z ? 1 : -1;
        const xPush = moveIdx === 0 ? -push * 0.6 : push * 0.35;
        _worldFix.x = mover.tipWorld.x + xPush;
        _worldFix.y = mover.tipWorld.y + push * 0.95;
        _worldFix.z = mover.tipWorld.z + zSign * push * 0.65;
        worldToAligned(_worldFix, palmPos, invPalmQuat, mover.tipAligned);
        applyViolinFingerClearance(side, specs[moveIdx], palmPos, palmQuat, invPalmQuat, mover);
        anyMoved = true;
      }
    }
    if (!anyMoved) break;
  }
}

/** Solves all 5 fingers completely with 10-pass 3D violin & bow-stick clearance + inter-finger separation. */
export function solveViolinHandFull(
  side: ViolinHandSide,
  specs: readonly ViolinFingerSpec[],
  palmPos: Vec3Like,
  palmQuat: QuatLike,
  tipAlignedTargets: readonly Vec3Like[],
  isActiveFlags: readonly boolean[],
  states: [
    SolvedViolinFingerState,
    SolvedViolinFingerState,
    SolvedViolinFingerState,
    SolvedViolinFingerState,
    SolvedViolinFingerState,
  ],
  bowFrame?: ViolinBowFrogFrame | null,
  palmMargin = 0.002,
): void {
  const invPalmQuat = invertUnitQuat(palmQuat, _scratchInvQ);
  const rhBow = side === 'right' ? bowFrame : null;
  // Clear palm FIRST before finger IK so mid-transition frames never corrupt finger targets
  // (e.g. spiraling the left thumb upward while palmPos temporarily crosses the upper bout).
  enforceViolinPalmUndersideClearance(palmPos, palmQuat, palmMargin, rhBow, side);
  for (let i = 0; i < 5; i++) {
    const st = states[i];
    st.tipAligned.x = tipAlignedTargets[i].x;
    st.tipAligned.y = tipAlignedTargets[i].y;
    st.tipAligned.z = tipAlignedTargets[i].z;
    st.isActive = isActiveFlags[i];
    applyViolinFingerClearance(side, specs[i], palmPos, palmQuat, invPalmQuat, st, rhBow);
  }
  enforceViolinInterFingerSeparation(side, specs, palmPos, palmQuat, invPalmQuat, states);
}

export interface ViolinHandAuditMetrics {
  maxViolinPen: number;
  maxBowStickPen: number;
  maxPalmPen: number;
  maxInterFingerPen: number;
  minFingerY: number;
  worstFinger: number;
  worstSegment: number;
  fingers: Array<{
    finger: ViolinXrFinger;
    isActive: boolean;
    violinPen: number;
    bowStickPen: number;
    tipWorld: Vec3Like;
    j1World: Vec3Like;
    j2World: Vec3Like;
    j0World: Vec3Like;
    theta0Deg: number;
    splayUsedDeg: number;
    targetErrXZ: number | null;
    targetErrY: number | null;
    targetErr3D: number | null;
  }>;
}

/** Measures real-world 3D collision & alignment metrics for a solved violin hand pose. */
export function auditViolinHandPose(
  specs: readonly ViolinFingerSpec[],
  palmPos: Vec3Like,
  palmQuat: QuatLike,
  states: readonly SolvedViolinFingerState[],
  targetWorlds: ReadonlyArray<Vec3Like | null>,
  bowFrame?: ViolinBowFrogFrame | null,
): ViolinHandAuditMetrics {
  let maxViolinPen = 0;
  let maxBowStickPen = 0;
  let worstFinger = 0;
  let worstSegment = 0;
  let minFingerY = Infinity;
  let maxPalmPen = 0;
  let maxInterFingerPen = 0;

  const wp: Vec3Like = { x: 0, y: 0, z: 0 };
  const palmPts = bowFrame ? VIOLIN_PALM_UNDERSIDE_POINTS : VIOLIN_LH_PALM_GUARD_POINTS;
  for (let i = 0; i < palmPts.length; i++) {
    const pt = palmPts[i];
    rotateVecByQuat(pt, palmQuat, wp);
    wp.x += palmPos.x;
    wp.y += palmPos.y;
    wp.z += palmPos.z;
    const pen = measurePointPenetrationIntoViolin(wp.x, wp.y, wp.z, 0.015);
    if (pen > maxPalmPen) maxPalmPen = pen;
    if (bowFrame) {
      const bPen = measurePointPenetrationIntoBow(wp.x, wp.y, wp.z, 0.015, bowFrame);
      if (bPen > maxBowStickPen) maxBowStickPen = bPen;
      if (bPen > maxPalmPen) maxPalmPen = bPen;
    }
  }

  const fingers: ViolinHandAuditMetrics['fingers'] = [];
  for (let i = 0; i < 5; i++) {
    const f = specs[i].finger;
    const st = states[i];
    const caps = VIOLIN_PHALANX_R[f];
    const p0 = measureSegmentPenetrationIntoViolin(st.j0World, st.j1World, caps[0], 7);
    const p1 = measureSegmentPenetrationIntoViolin(st.j1World, st.j2World, caps[1], 7);
    const p2 = measureSegmentPenetrationIntoViolin(st.j2World, st.tipWorld, caps[2], 7);
    const fp = Math.max(p0, p1, p2);
    if (fp > maxViolinPen) {
      maxViolinPen = fp;
      worstFinger = f;
      worstSegment = p2 >= p1 && p2 >= p0 ? 2 : p1 >= p0 ? 1 : 0;
    }

    let bp = 0;
    if (bowFrame) {
      const b0 = measureSegmentPenetrationIntoBow(st.j0World, st.j1World, caps[0], bowFrame, 7);
      const b1 = measureSegmentPenetrationIntoBow(st.j1World, st.j2World, caps[1], bowFrame, 7);
      const b2 = measureSegmentPenetrationIntoBow(st.j2World, st.tipWorld, caps[2], bowFrame, 7);
      bp = Math.max(b0, b1, b2);
      if (bp > maxBowStickPen) {
        maxBowStickPen = bp;
      }
    }

    const lowY = Math.min(st.j1World.y, st.j2World.y, st.tipWorld.y);
    if (lowY < minFingerY) minFingerY = lowY;

    const tw = targetWorlds[i];
    const targetErrXZ = tw ? Math.hypot(st.tipWorld.x - tw.x, st.tipWorld.z - tw.z) : null;
    const targetErrY = tw ? st.tipWorld.y - tw.y : null;
    const targetErr3D = tw
      ? Math.hypot(st.tipWorld.x - tw.x, st.tipWorld.y - tw.y, st.tipWorld.z - tw.z)
      : null;
    fingers.push({
      finger: f,
      isActive: st.isActive,
      violinPen: fp,
      bowStickPen: bp,
      j0World: { ...st.j0World },
      j1World: { ...st.j1World },
      j2World: { ...st.j2World },
      tipWorld: { ...st.tipWorld },
      theta0Deg: st.ik.theta0Deg,
      splayUsedDeg: st.ik.splayUsedDeg,
      targetErrXZ,
      targetErrY,
      targetErr3D,
    });
  }

  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 5; j++) {
      if (i === 0 && j === 1) continue;
      if (states[i].isActive && states[j].isActive) continue;
      const d = segSegDist3D(states[i].j2World, states[i].tipWorld, states[j].j2World, states[j].tipWorld);
      const rSum = VIOLIN_PHALANX_R[specs[i].finger][2] + VIOLIN_PHALANX_R[specs[j].finger][2];
      const pen = rSum - d;
      if (pen > maxInterFingerPen) maxInterFingerPen = pen;
    }
  }

  return {
    maxViolinPen,
    maxBowStickPen,
    maxPalmPen,
    maxInterFingerPen,
    minFingerY,
    worstFinger,
    worstSegment,
    fingers,
  };
}
