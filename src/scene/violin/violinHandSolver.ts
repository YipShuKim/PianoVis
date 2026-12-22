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
  1: { dx: 0.018, dy: -0.012, dz: -0.056 },
  2: { dx: 0.004, dy: -0.014, dz: -0.060 },
  3: { dx: -0.002, dy: -0.016, dz: -0.064 },
  4: { dx: -0.008, dy: -0.014, dz: -0.059 },
  5: { dx: -0.012, dy: -0.011, dz: -0.050 },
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

export const VIOLIN_THETA0_MIN_DEG = -78;
export const VIOLIN_THETA0_MAX_DEG = 46;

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
      const pen = dist > 0 ? r - dist : Math.min(fbHalfW - ax, maxY - y, y - minY, r);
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
        const pen = dist > 0 ? r - dist : Math.min(sHalfW - ax, maxY - y, y - minY, r);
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
        const pen = dist > 0 ? r - dist : Math.min(bodyHalfW - ax, topY - y, y - VIOLIN_BODY_BOTTOM_Y, r);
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
      const pen = dist > 0 ? r - dist : Math.min(VIOLIN_BRIDGE_HALF_X - ax, VIOLIN_BRIDGE_TOP_Y - y, y - 0.14, r);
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
      const pen = dist > 0 ? r - dist : Math.min(0.215 - ax, topY - y, y - 0.14, r);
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
      const pen = dist > 0 ? r - dist : Math.min(x - -0.70, 0.06 - x, 0.280 - y, y - 0.08, r);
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
  if (side === 'left') return finger === 5 ? 0.48 : 0.52;
  return finger === 5 ? 0.44 : 0.48;
}

export function getViolinFingerUMax(finger: ViolinXrFinger, side: ViolinHandSide): number {
  const gamma = getViolinFingerGamma(finger, side);
  const targetDeg = finger === 1 ? 58 : side === 'left' ? 86 : 80;
  return Math.min(targetDeg * DEG_TO_RAD, (Math.PI / (1 + gamma)) * 0.94);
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
): ViolinFingerIKResult {
  const j0 = spec.j0Aligned;
  const [L0, L1, L2] = spec.lengths;
  const totalLen = L0 + L1 + L2;

  const dx = targetAligned.x - j0.x;
  const dy = targetAligned.y - j0.y;
  const dz = targetAligned.z - j0.z;

  const gamma = spec.gamma;
  const uMax = spec.uMax;
  const maxTotal = totalLen * 0.992;
  const minTotal = Math.max(spec.minReachable + 0.0015, isActive ? 0.022 : totalLen * 0.62);

  const horizDist = Math.hypot(dx, dz);
  let yaw = spec.restYaw;
  let deltaYaw = 0;
  if (horizDist > 0.001) {
    const rawYaw = Math.atan2(dx, -dz);
    deltaYaw = rawYaw - spec.restYaw;
    if (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
    else if (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    const maxSplay = isActive
      ? VIOLIN_ACTIVE_MAX_SPLAY_RAD[spec.finger]
      : VIOLIN_IDLE_MAX_SPLAY_RAD[spec.finger];
    deltaYaw = clamp(deltaYaw, -maxSplay, maxSplay);
    yaw = spec.restYaw + deltaYaw;
  }

  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  const fwdX = sinY;
  const fwdZ = -cosY;

  let sFwd = dx * fwdX + dz * fwdZ;
  const minFwd = isActive ? 0.008 : 0.018;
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

/** Ensures every underside palm/wrist reference point clears both the violin and (for RH) the bow stick. */
export function enforceViolinPalmUndersideClearance(
  palmPos: Vec3Like,
  palmQuat: QuatLike,
  margin = VIOLIN_PALM_CLEARANCE_MARGIN,
  bowFrame?: ViolinBowFrogFrame | null,
): number {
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

/**
 * Computes physically feasible left-hand palm pose and fingertip targets across positions 1–7.
 * Wrist/palm enters from the E-string (`+X`) side with `yaw = +PI/2` (index toward `-Z` nut,
 * pinky toward `+Z` bridge) and `roll = -0.125` matching the 7.2° upward fingerboard slope.
 * Fingertips arch high and press perpendicularly with their pads onto exact `(stringX, stopZ)`.
 */
export function computeViolinLeftHandPose(
  specs: readonly ViolinFingerSpec[],
  activePlans: readonly ViolinNotePlan[],
  manualNotes: readonly ManualViolinNote[],
  out: ViolinHandPoseTarget = createEmptyViolinPoseTarget(),
): ViolinHandPoseTarget {
  for (let i = 0; i < 5; i++) {
    _lhCountByFinger[i] = 0;
    _lhSemiByFinger[i] = 0;
    _lhStrByFinger[i] = -1;
    out.targetWorld[i] = null;
  }

  let hasActive = false;
  let minStrX = Infinity;
  let maxStrX = -Infinity;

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

    if (pt.x < minStrX) minStrX = pt.x;
    if (pt.x > maxStrX) maxStrX = pt.x;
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

  // Authentic violinist left-hand orientation:
  // yaw = +1.54 rad (~88°): perpendicular across the neck with wrist shifted cleanly outside the
  // E-string edge (+X) and slightly bodyward (+Z) so the palm & thumb stay 100% clear of the
  // pegbox/tuning pegs AND never overlap the fingerboard or string badges!
  // roll = -0.125 follows the exact +7.2° upward fingerboard slope from nut to bridge.
  const palmPitch = 0.03;
  const palmYaw = 1.54;
  const palmRoll = -0.125;
  out.palmEuler.x = palmPitch;
  out.palmEuler.y = palmYaw;
  out.palmEuler.z = palmRoll;
  eulerYXZToQuat(palmPitch, palmYaw, palmRoll, out.palmQuat);

  // Align `palmZ` directly from exact rotated knuckle-to-target Z offsets while keeping the
  // radial palm & wrist strictly forward of the nut & tuning pegs (`palmZ >= NUT_Z + 0.56`).
  let palmZ: number;
  if (hasActive) {
    let sumAlignedZ = 0;
    let activeCount = 0;
    for (let i = 1; i < 5; i++) {
      if (_lhCountByFinger[i] === 0) continue;
      _scratchA.x = specs[i].j0Aligned.x * VIOLIN_HAND_SCALE;
      _scratchA.y = specs[i].j0Aligned.y * VIOLIN_HAND_SCALE;
      _scratchA.z = specs[i].j0Aligned.z * VIOLIN_HAND_SCALE;
      rotateVecByQuat(_scratchA, out.palmQuat, _scratchB);
      sumAlignedZ += _lhTargetBuf[i].z - _scratchB.z;
      activeCount += 1;
    }
    palmZ = clamp(sumAlignedZ / Math.max(1, activeCount), NUT_Z + 0.56, FINGERBOARD_END_Z + 0.08);
  } else {
    const primaryPlan = activePlans[0];
    const posIdx = primaryPlan ? clamp(Math.round(primaryPlan.position || 1) - 1, 0, 6) : 0;
    const baseSemi = POSITION_BASE_SEMITONES[posIdx];
    palmZ = clamp(getViolinSemitoneZ(baseSemi + 2) + 0.14, NUT_Z + 0.58, FINGERBOARD_END_Z);
  }

  const fbTopAtPalm = getViolinFingerboardTopY(palmZ);
  const fbHalfW = getViolinFingerboardHalfWidth(palmZ);
  const basePalmY = fbTopAtPalm + (hasActive ? 0.25 : 0.29);

  // Solve `palmX` strictly outside the E-string edge so ALL knuckles `j0` (`j0.z ≈ -0.092 * 6.4 = -0.589`)
  // stay `>= fbHalfW + 0.09` outside the fingerboard — zero palm covering strings or finger badges!
  const knuckleSpanX = 0.092 * VIOLIN_HAND_SCALE; // 0.589
  const minPalmX = fbHalfW + knuckleSpanX + 0.095; // keeps j0 strictly > fbHalfW + 0.095!
  const maxPalmX = fbHalfW + knuckleSpanX + 0.34;
  let xMin = minPalmX;
  let xMax = maxPalmX;

  if (hasActive && Number.isFinite(minStrX)) {
    let fMin = -Infinity;
    let fMax = Infinity;
    for (let i = 1; i < 5; i++) {
      if (_lhCountByFinger[i] === 0) continue;
      const tw = _lhTargetBuf[i];
      const spec = specs[i];
      const totalL = (spec.lengths[0] + spec.lengths[1] + spec.lengths[2]) * VIOLIN_HAND_SCALE;
      _scratchA.x = spec.j0Aligned.x * VIOLIN_HAND_SCALE;
      _scratchA.y = spec.j0Aligned.y * VIOLIN_HAND_SCALE;
      _scratchA.z = spec.j0Aligned.z * VIOLIN_HAND_SCALE;
      rotateVecByQuat(_scratchA, out.palmQuat, _scratchB);

      const dy = Math.abs(basePalmY + _scratchB.y - tw.y);
      const dz = Math.abs(palmZ + _scratchB.z - tw.z);
      const maxReach = totalL * 0.96;
      const minReach = spec.minReachable * VIOLIN_HAND_SCALE * 0.95;
      const maxHorizX = Math.sqrt(Math.max(0.03, maxReach * maxReach - dy * dy - dz * dz * 0.65));
      const minHorizX =
        minReach * minReach > dy * dy + dz * dz
          ? Math.sqrt(minReach * minReach - dy * dy - dz * dz)
          : 0.05;
      const lo = tw.x + minHorizX - _scratchB.x;
      const hi = tw.x + maxHorizX - _scratchB.x;
      if (lo > fMin) fMin = lo;
      if (hi < fMax) fMax = hi;
    }
    if (fMin <= fMax) {
      xMin = Math.max(minPalmX, fMin);
      xMax = Math.max(xMin, fMax);
    } else if (Number.isFinite(fMin) && Number.isFinite(fMax)) {
      const mid = 0.5 * (fMin + fMax);
      xMin = Math.max(minPalmX, mid);
      xMax = xMin;
    }
  }

  let palmX = hasActive
    ? clamp(0.5 * (xMin + xMax), minPalmX, maxPalmX)
    : fbHalfW + knuckleSpanX + 0.16;

  if (hasActive && maxStrX - minStrX > 0.12) {
    const center = 0.5 * (minStrX + maxStrX);
    palmX = clamp(Math.max(palmX, center + knuckleSpanX + 0.24), minPalmX, maxPalmX);
  }

  out.palmPos.x = palmX;
  out.palmPos.y = basePalmY;
  out.palmPos.z = palmZ;
  enforceViolinPalmUndersideClearance(out.palmPos, out.palmQuat, VIOLIN_PALM_CLEARANCE_MARGIN);
  out.rimBoost = hasActive ? 0.68 : 0.0;

  invertUnitQuat(out.palmQuat, _scratchInvQ);

  // Left thumb (f=1): cradles the +X side/bevel of the neck well clear of the nut & pegs in Pos I-III,
  // and glides smoothly over the upper-bout shoulder in Pos IV-VII with ZERO penetration!
  const thumbZ = clamp(palmZ - 0.14, NUT_Z + 0.24, FINGERBOARD_END_Z - 0.08);
  const thumbFbW = getViolinFingerboardHalfWidth(thumbZ);
  const thumbBodyW = getViolinBodyHalfWidth(thumbZ);
  const thumbClearX = thumbFbW + VIOLIN_TIP_SKIN_R[1] + 0.048;
  const thumbMinY =
    thumbBodyW > thumbFbW + 0.08
      ? getViolinBodyTopY(thumbZ) + VIOLIN_TIP_SKIN_R[1] + 0.022
      : getViolinFingerboardTopY(thumbZ) - 0.015;
  _lhTargetBuf[0].x = Math.max(thumbClearX, out.palmPos.x - 0.44);
  _lhTargetBuf[0].y = thumbMinY;
  _lhTargetBuf[0].z = thumbZ;
  out.isActive[0] = hasActive;
  out.targetWorld[0] = _lhTargetBuf[0];
  worldToAligned(_lhTargetBuf[0], out.palmPos, _scratchInvQ, out.tipAligned[0]);

  for (let i = 1; i < 5; i++) {
    const f = (i + 1) as ViolinXrFinger;
    if (_lhCountByFinger[i] > 0) {
      out.isActive[i] = true;
      out.targetWorld[i] = _lhTargetBuf[i];
      worldToAligned(_lhTargetBuf[i], out.palmPos, _scratchInvQ, out.tipAligned[i]);
    } else {
      out.isActive[i] = false;
      out.targetWorld[i] = null;
      const rc = VIOLIN_REST_CURVE_LH[f];
      const j0 = specs[i].j0Aligned;
      out.tipAligned[i].x = j0.x + rc.dx;
      out.tipAligned[i].y = j0.y + rc.dy + (hasActive ? 0.010 : 0.006);
      out.tipAligned[i].z = j0.z + rc.dz;
    }
  }

  return out;
}

// Authentic over-the-stick violin bow hold in `bowAssembly` local space:
// Stick sits at y=[0.058..0.186], z=[-0.064..+0.064]; wrist/palm hover cleanly ABOVE & BEHIND (+Y, +Z),
// index/middle/ring drape OVER the top of the stick onto its front (-Z) face, pinky perches ON TOP (+Y)
// near the screw, and thumb touches the underside/player-side (+Z) throat — ZERO stick piercing!
const BOW_RH_PALM_LOCAL: Vec3Like = { x: 3.06, y: 0.48, z: 0.68 };
const BOW_RH_TIP_LOCAL: readonly [Vec3Like, Vec3Like, Vec3Like, Vec3Like, Vec3Like] = [
  { x: 2.84, y: 0.088, z: 0.118 }, // f=1 thumb: player-side (+Z) frog throat underside (zero stick/frog pen)
  { x: 2.70, y: 0.155, z: -0.112 }, // f=2 index: draped OVER top of stick onto front (-Z) face
  { x: 2.94, y: 0.135, z: -0.116 }, // f=3 middle: draped OVER stick onto front (-Z) frog face
  { x: 3.14, y: 0.142, z: -0.114 }, // f=4 ring: draped OVER stick onto front (-Z) frog eye
  { x: 3.36, y: 0.236, z: -0.008 }, // f=5 pinky: rounded right ON TOP (+Y) of stick near adjusting screw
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

  // Authentic bow-hold pronation composed on top of live bow string-plane tilt quaternion
  const localPitch = -0.26 - drive * 0.03;
  const localYaw = 0.16;
  const localRoll = -0.04 - drive * 0.02;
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

  for (let pass = 0; pass < 10; pass++) {
    solveViolinFingerIK(spec, state.tipAligned, state.isActive, state.ik);
    updateWorldJoints(spec, palmPos, palmQuat, state);

    if (isLeftThumb) {
      const p0 = measureSegmentPenetrationIntoViolin(state.j0World, state.j1World, caps[0], 7);
      const p1 = measureSegmentPenetrationIntoViolin(state.j1World, state.j2World, caps[1], 7);
      const p2 = measureSegmentPenetrationIntoViolin(state.j2World, state.tipWorld, caps[2], 7);
      const pen = Math.max(p0, p1, p2);
      if (pen <= 0.0004) break;
      _worldFix.x = state.tipWorld.x + pen + (pass < 4 ? 0.016 : 0.014);
      _worldFix.y = state.tipWorld.y + (pass < 4 ? pen * 0.55 + 0.012 : pen + 0.026);
      _worldFix.z = state.tipWorld.z + (state.tipWorld.z < NUT_Z + 0.10 ? 0.025 : 0);
      worldToAligned(_worldFix, palmPos, invPalmQuat, state.tipAligned);
      continue;
    }

    const sT = getViolinSurfaceHeightAt(state.tipWorld.x, state.tipWorld.z, rX, rZ);
    const s2 = getViolinSurfaceHeightAt(state.j2World.x, state.j2World.z, rX, rZ * 0.8);
    const s1 = getViolinSurfaceHeightAt(state.j1World.x, state.j1World.z, rX, rZ * 0.8);

    let lift = 0;
    if (sT > -Infinity) lift = Math.max(lift, sT + tipClearMin - state.tipWorld.y);
    if (s2 > -Infinity) lift = Math.max(lift, (s2 + j2ClearMin - state.j2World.y) * 1.25);
    if (s1 > -Infinity) lift = Math.max(lift, (s1 + j1ClearMin - state.j1World.y) * 1.5);

    const segPen = Math.max(
      measureSegmentPenetrationIntoViolin(state.j0World, state.j1World, caps[0], 5),
      measureSegmentPenetrationIntoViolin(state.j1World, state.j2World, caps[1], 5),
      measureSegmentPenetrationIntoViolin(state.j2World, state.tipWorld, caps[2], 5),
    );
    if (segPen > 0.0005) {
      lift = Math.max(lift, segPen + 0.008);
    }

    let bowPen = 0;
    if (isRightHand && bowFrame) {
      bowPen = Math.max(
        measureSegmentPenetrationIntoBow(state.j0World, state.j1World, caps[0], bowFrame, 6),
        measureSegmentPenetrationIntoBow(state.j1World, state.j2World, caps[1], bowFrame, 6),
        measureSegmentPenetrationIntoBow(state.j2World, state.tipWorld, caps[2], bowFrame, 6),
      );
    }

    if (lift <= 0.0004 && bowPen <= 0.0005) break;

    if (bowPen > 0.0005 && bowFrame) {
      // Push cleanly away from the bow stick in bow-local coordinates:
      // thumb pushes toward +Z (player side), index/middle/ring push forward (-Z) & slightly up (+Y) over stick,
      // pinky lifts straight up (+Y) onto the top surface of the stick!
      const pushLocal: Vec3Like =
        f === 1
          ? { x: 0, y: bowPen * 0.25, z: bowPen + 0.008 }
          : f === 5
            ? { x: 0, y: bowPen + 0.008, z: 0 }
            : { x: 0, y: bowPen * 0.65 + 0.006, z: -(bowPen * 0.85 + 0.006) };
      rotateVecByQuat(pushLocal, bowFrame.assemblyQuat, _scratchA);
      _worldFix.x = state.tipWorld.x + _scratchA.x;
      _worldFix.y = state.tipWorld.y + Math.max(lift, 0) + _scratchA.y;
      _worldFix.z = state.tipWorld.z + _scratchA.z;
    } else {
      _worldFix.x = state.tipWorld.x;
      _worldFix.y = state.tipWorld.y + lift + 0.004;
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
  const MAX_PEN = 0.006;
  for (let pass = 0; pass < 5; pass++) {
    let anyMoved = false;
    for (let i = 0; i < 4; i++) {
      const a = states[i];
      const b = states[i + 1];
      if (a.isActive && b.isActive) continue;
      if (side === 'left' && i === 0) continue;

      const rA = VIOLIN_PHALANX_R[specs[i].finger][2];
      const rB = VIOLIN_PHALANX_R[specs[i + 1].finger][2];
      const dist = segSegDist3D(a.j2World, a.tipWorld, b.j2World, b.tipWorld);
      const minSep = rA + rB - MAX_PEN;
      if (dist >= minSep) continue;

      const push = minSep - dist + 0.008;
      const moveIdx = !b.isActive ? i + 1 : i;
      const stayIdx = moveIdx === i ? i + 1 : i;
      const mover = states[moveIdx];
      const anchor = states[stayIdx];

      const zSign = mover.tipWorld.z >= anchor.tipWorld.z ? 1 : -1;
      _worldFix.x = mover.tipWorld.x;
      _worldFix.y = mover.tipWorld.y + push * 0.85;
      _worldFix.z = mover.tipWorld.z + zSign * push * 0.55;
      worldToAligned(_worldFix, palmPos, invPalmQuat, mover.tipAligned);
      applyViolinFingerClearance(side, specs[moveIdx], palmPos, palmQuat, invPalmQuat, mover);
      anyMoved = true;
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
): void {
  const invPalmQuat = invertUnitQuat(palmQuat, _scratchInvQ);
  const rhBow = side === 'right' ? bowFrame : null;
  for (let i = 0; i < 5; i++) {
    const st = states[i];
    st.tipAligned.x = tipAlignedTargets[i].x;
    st.tipAligned.y = tipAlignedTargets[i].y;
    st.tipAligned.z = tipAlignedTargets[i].z;
    st.isActive = isActiveFlags[i];
    applyViolinFingerClearance(side, specs[i], palmPos, palmQuat, invPalmQuat, st, rhBow);
  }
  enforceViolinInterFingerSeparation(side, specs, palmPos, palmQuat, invPalmQuat, states);

  // Final palm-underside safety guard against violin & bow stick
  const lift = enforceViolinPalmUndersideClearance(
    palmPos,
    palmQuat,
    VIOLIN_PALM_CLEARANCE_MARGIN,
    rhBow,
  );
  if (lift > 0.0005) {
    for (let i = 0; i < 5; i++) {
      applyViolinFingerClearance(side, specs[i], palmPos, palmQuat, invPalmQuat, states[i], rhBow);
    }
  }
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
  for (let i = 0; i < VIOLIN_PALM_UNDERSIDE_POINTS.length; i++) {
    const pt = VIOLIN_PALM_UNDERSIDE_POINTS[i];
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
