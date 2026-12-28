import type {
  GuitarNotePlan,
  GuitarStringIndex,
  ManualGuitarNote,
} from '../../types/guitar';
import { computeGuitarPluckPhysics } from '../../utils/guitarPluckPhysics';
import {
  BRIDGE_Z,
  FRETBOARD_END_Z,
  FRET_TOP_Y,
  GUITAR_OPEN_MIDI,
  NUT_Z,
  SCALE_LENGTH,
  SOUNDBOARD_Y,
  SOUNDHOLE_RADIUS,
  SOUNDHOLE_Z,
  STRING_BRIDGE_X,
  STRING_BRIDGE_Y,
  STRING_BRIDGE_Z,
  STRING_NUT_X,
  STRING_NUT_Y,
  STRING_NUT_Z,
  clamp,
  getFretCenterZ,
  getFretZ,
  getFretboardHalfWidth,
} from './GuitarGeometry3D';

export type GuitarXrFinger = 1 | 2 | 3 | 4 | 5;
export type GuitarHandSide = 'left' | 'right';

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

export const GUITAR_FINGER_BONE_NAMES: Readonly<
  Record<GuitarXrFinger, readonly [string, string, string, string]>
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
 * Adult guitarist hand scale matched to `guitar.glb` normalized length (6.0u ≈ 1.00 m).
 * All skin radii & palm underside offsets below are scaled strictly from Piano's GLB
 * vertex measurements (`src/scene/hands/handConstants.ts`, `HAND_SCALE = 11.8`)
 * by `5.6 / 11.8 = 0.4746`.
 */
export const GUITAR_HAND_SCALE = 5.6;
export const GUITAR_INV_HAND_SCALE = 1 / GUITAR_HAND_SCALE;

export const GUITAR_TIP_SKIN_R: Readonly<Record<GuitarXrFinger, number>> = {
  1: 0.050,
  2: 0.045,
  3: 0.050,
  4: 0.048,
  5: 0.037,
};

export const GUITAR_J2_SKIN_R: Readonly<Record<GuitarXrFinger, number>> = {
  1: 0.059,
  2: 0.040,
  3: 0.042,
  4: 0.040,
  5: 0.033,
};

export const GUITAR_J1_SKIN_R: Readonly<Record<GuitarXrFinger, number>> = {
  1: 0.062,
  2: 0.055,
  3: 0.057,
  4: 0.057,
  5: 0.041,
};

export const GUITAR_FOOTPRINT_RX: Readonly<Record<GuitarXrFinger, number>> = {
  1: 0.050,
  2: 0.040,
  3: 0.043,
  4: 0.040,
  5: 0.034,
};

export const GUITAR_FOOTPRINT_RZ: Readonly<Record<GuitarXrFinger, number>> = {
  1: 0.050,
  2: 0.047,
  3: 0.051,
  4: 0.048,
  5: 0.042,
};

/** Core phalanx capsule radii (world units) for 3D inter-finger clearance & auditing. */
export const GUITAR_PHALANX_R: Readonly<Record<GuitarXrFinger, readonly [number, number, number]>> = {
  1: [0.062, 0.045, 0.042],
  2: [0.044, 0.039, 0.036],
  3: [0.044, 0.039, 0.037],
  4: [0.040, 0.036, 0.035],
  5: [0.036, 0.033, 0.030],
};

/**
 * Clean fingertip pad elevation above the fret wire / string surface (world units).
 * Scaled from Piano's `ACTIVE_TIP_Y_PAD` so skin pads kiss strings without sinking into wood.
 */
export const GUITAR_ACTIVE_TIP_PAD_Y: Readonly<Record<GuitarXrFinger, number>> = {
  1: 0.043,
  2: 0.038,
  3: 0.043,
  4: 0.041,
  5: 0.033,
};

/** Lowest & multi-side palm/wrist envelope points in palm-aligned world units (measured from left.glb at 5.6x). */
export const GUITAR_PALM_UNDERSIDE_POINTS: ReadonlyArray<{
  readonly x: number;
  readonly y: number;
  readonly z: number;
}> = [
  { x: 0.0, y: -0.150, z: 0.0 },
  { x: 0.104, y: -0.169, z: -0.195 },
  { x: 0.195, y: -0.155, z: -0.413 },
  { x: 0.024, y: -0.151, z: -0.356 },
  { x: -0.114, y: -0.150, z: -0.403 },
  { x: 0.140, y: -0.100, z: -0.080 },
  { x: -0.140, y: -0.110, z: -0.080 },
  { x: 0.180, y: -0.060, z: -0.260 },
  { x: -0.170, y: -0.060, z: -0.280 },
  { x: 0.0, y: 0.050, z: -0.280 },
];

export const GUITAR_IDLE_HOVER_MARGIN = 0.024;
export const GUITAR_IDLE_JOINT_MARGIN = 0.014;
export const GUITAR_PALM_CLEARANCE_MARGIN = 0.015;
export const GUITAR_BRIDGE_Z_MIN = 1.74;
export const GUITAR_BRIDGE_Z_MAX = 2.08;
export const GUITAR_BRIDGE_HALF_X = 0.42;
export const GUITAR_BRIDGE_TOP_Y = 0.332;
export const GUITAR_BODY_Z_MIN = 0.05;
export const GUITAR_BODY_Z_MAX = 3.00;
export const GUITAR_BODY_BOTTOM_Y = -0.332;

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export const GUITAR_ACTIVE_MAX_SPLAY_RAD: Readonly<Record<GuitarXrFinger, number>> = {
  1: 38 * DEG_TO_RAD,
  2: 28 * DEG_TO_RAD,
  3: 22 * DEG_TO_RAD,
  4: 24 * DEG_TO_RAD,
  5: 30 * DEG_TO_RAD,
};

export const GUITAR_IDLE_MAX_SPLAY_RAD: Readonly<Record<GuitarXrFinger, number>> = {
  1: 24 * DEG_TO_RAD,
  2: 14 * DEG_TO_RAD,
  3: 10 * DEG_TO_RAD,
  4: 12 * DEG_TO_RAD,
  5: 16 * DEG_TO_RAD,
};

/** Natural high-arch rest tip offsets relative to knuckle (j0) in palm-aligned meters. */
export const GUITAR_REST_CURVE_LH: Readonly<
  Record<GuitarXrFinger, { readonly dx: number; readonly dy: number; readonly dz: number }>
> = {
  1: { dx: 0.018, dy: -0.016, dz: -0.050 },
  2: { dx: 0.002, dy: -0.052, dz: -0.030 },
  3: { dx: -0.003, dy: -0.054, dz: -0.032 },
  4: { dx: -0.006, dy: -0.052, dz: -0.029 },
  5: { dx: -0.005, dy: -0.046, dz: -0.022 },
};

export const GUITAR_REST_CURVE_RH: Readonly<
  Record<GuitarXrFinger, { readonly dx: number; readonly dy: number; readonly dz: number }>
> = {
  1: { dx: -0.038, dy: -0.032, dz: -0.064 },
  2: { dx: -0.002, dy: -0.049, dz: -0.054 },
  3: { dx: 0.001, dy: -0.051, dz: -0.056 },
  4: { dx: 0.004, dy: -0.048, dz: -0.050 },
  5: { dx: 0.006, dy: -0.041, dz: -0.041 },
};

const GUITAR_STRUM_CURVE_DOWN_RH: Readonly<
  Record<GuitarXrFinger, { readonly dx: number; readonly dy: number; readonly dz: number }>
> = {
  // Thumb & index loosely gathered in natural acoustic strumming posture;
  // index nail back leads gently downward while ring/pinky trail with relaxed curl.
  1: { dx: -0.018, dy: -0.032, dz: -0.062 },
  2: { dx: -0.002, dy: -0.053, dz: -0.055 },
  3: { dx: 0.001, dy: -0.051, dz: -0.056 },
  4: { dx: 0.004, dy: -0.044, dz: -0.047 },
  5: { dx: 0.006, dy: -0.038, dz: -0.038 },
};

const GUITAR_STRUM_CURVE_UP_RH: Readonly<
  Record<GuitarXrFinger, { readonly dx: number; readonly dy: number; readonly dz: number }>
> = {
  // Upstroke rotates thumb & index pad softly forward to brush upward across treble->bass;
  // idle ring/pinky stay relaxed and loosely curled.
  1: { dx: -0.020, dy: -0.036, dz: -0.064 },
  2: { dx: -0.002, dy: -0.049, dz: -0.056 },
  3: { dx: 0.001, dy: -0.046, dz: -0.055 },
  4: { dx: 0.004, dy: -0.039, dz: -0.046 },
  5: { dx: 0.006, dy: -0.036, dz: -0.038 },
};

export const GUITAR_THETA0_MIN_DEG = -80;
export const GUITAR_THETA0_MAX_DEG = 56;
export const GUITAR_BARRE_FLAT_U_RAD = 3.0 * DEG_TO_RAD;

/** Piecewise-linear neck underside Y profile measured directly from `guitar.glb`. */
const NECK_MIN_Y_PROFILE: ReadonlyArray<readonly [number, number]> = [
  [-2.05, 0.124],
  [-0.45, 0.124],
  [-0.35, 0.116],
  [-0.20, 0.096],
  [-0.05, -0.079],
  [0.10, -0.292],
  [0.72, -0.312],
];

/** Piecewise-linear body half-width |X| contour measured directly from `guitar.glb`. */
const BODY_HALF_WIDTH_PROFILE: ReadonlyArray<readonly [number, number]> = [
  [0.05, 0.170],
  [0.10, 0.440],
  [0.25, 0.695],
  [0.40, 0.795],
  [0.55, 0.810],
  [0.70, 0.808],
  [0.85, 0.775],
  [1.00, 0.715],
  [1.15, 0.725],
  [1.30, 0.825],
  [1.45, 0.935],
  [1.60, 1.000],
  [1.75, 1.085],
  [1.90, 1.128],
  [2.05, 1.149],
  [3.00, 1.149],
];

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

export function getGuitarNeckMinY(z: number): number {
  return sampleProfile(NECK_MIN_Y_PROFILE, z);
}

export function getGuitarBodyHalfWidth(z: number): number {
  if (z < GUITAR_BODY_Z_MIN || z > GUITAR_BODY_Z_MAX) return 0;
  return sampleProfile(BODY_HALF_WIDTH_PROFILE, z);
}

function getStringSurfaceY(z: number): number {
  const u = clamp((z - NUT_Z) / SCALE_LENGTH, 0, 1);
  return 0.2951 + (0.3290 - 0.2951) * u;
}

function getStringRibbonHalfWidth(z: number): number {
  const u = clamp((z - NUT_Z) / SCALE_LENGTH, 0, 1);
  return 0.115 + (0.178 - 0.115) * u;
}

export function getGuitarStringPointVec(
  stringIndex: GuitarStringIndex,
  t: number,
  out: Vec3Like = { x: 0, y: 0, z: 0 },
): Vec3Like {
  const sIdx = clamp(Math.round(stringIndex), 0, 5);
  const u = clamp(t, 0, 1);
  out.x = STRING_NUT_X[sIdx] + (STRING_BRIDGE_X[sIdx] - STRING_NUT_X[sIdx]) * u;
  out.y = STRING_NUT_Y[sIdx] + (STRING_BRIDGE_Y[sIdx] - STRING_NUT_Y[sIdx]) * u;
  out.z = STRING_NUT_Z[sIdx] + (STRING_BRIDGE_Z[sIdx] - STRING_NUT_Z[sIdx]) * u;
  return out;
}

/**
 * Highest solid top Y of the normalized `guitar.glb` silhouette under footprint `(x, z, rX, rZ)`.
 * Returns `-Infinity` if the footprint lies completely outside the guitar body/neck.
 */
export function getGuitarSurfaceHeightAt(x: number, z: number, rX = 0, rZ = 0): number {
  let maxY = -Infinity;
  const ax = Math.abs(x);

  // Bridge & saddle
  if (
    z + rZ >= GUITAR_BRIDGE_Z_MIN &&
    z - rZ <= GUITAR_BRIDGE_Z_MAX &&
    ax - rX <= GUITAR_BRIDGE_HALF_X
  ) {
    maxY = GUITAR_BRIDGE_TOP_Y;
  }

  // Fretboard & neck
  if (z + rZ >= NUT_Z - 0.12 && z - rZ <= FRETBOARD_END_Z + 0.03) {
    const zClamped = clamp(z, NUT_Z, FRETBOARD_END_Z);
    const fbHalfW = getFretboardHalfWidth(zClamped);
    if (ax - rX <= fbHalfW + 0.015) {
      const strHalfW = getStringRibbonHalfWidth(zClamped);
      const topY = ax - rX <= strHalfW ? Math.max(FRET_TOP_Y, getStringSurfaceY(zClamped)) : FRET_TOP_Y;
      if (topY > maxY) maxY = topY;
    }
  }

  // Full 6-string plane across soundhole & body so right-hand fingers stay strictly ABOVE the strings
  if (z + rZ >= NUT_Z && z - rZ <= BRIDGE_Z) {
    const zStr = clamp(z, NUT_Z, BRIDGE_Z);
    const strHalfW = getStringRibbonHalfWidth(zStr);
    if (ax - rX <= strHalfW + 0.025) {
      const strY = getStringSurfaceY(zStr);
      if (strY > maxY) maxY = strY;
    }
  }

  // Body spruce soundboard (treat soundhole top plane as no-dip floor so fingers stay over strings)
  if (z + rZ >= GUITAR_BODY_Z_MIN && z - rZ <= GUITAR_BODY_Z_MAX) {
    const zNear = clamp(z, GUITAR_BODY_Z_MIN, GUITAR_BODY_Z_MAX);
    const bodyHalfW = Math.max(
      getGuitarBodyHalfWidth(zNear),
      getGuitarBodyHalfWidth(clamp(z + rZ, GUITAR_BODY_Z_MIN, GUITAR_BODY_Z_MAX)),
      getGuitarBodyHalfWidth(clamp(z - rZ, GUITAR_BODY_Z_MIN, GUITAR_BODY_Z_MAX)),
    );
    if (bodyHalfW > 0 && ax - rX <= bodyHalfW + 0.01) {
      if (SOUNDBOARD_Y > maxY) maxY = SOUNDBOARD_Y;
    }
  }

  return maxY;
}

/**
 * Measures exact 3D penetration depth (> 0) of a sphere `(x, y, z, r)` into the guitar's
 * neck, body (including soundhole cavity intrusion below the top plane), and bridge solids.
 */
export function measurePointPenetrationIntoGuitar(x: number, y: number, z: number, r: number): number {
  let maxPen = 0;
  const ax = Math.abs(x);

  // 1. Neck & fretboard solid
  if (z + r > NUT_Z - 0.12 && z - r < FRETBOARD_END_Z + 0.01) {
    const zC = clamp(z, NUT_Z - 0.12, FRETBOARD_END_Z);
    const fbHalfW = getFretboardHalfWidth(clamp(zC, NUT_Z, FRETBOARD_END_Z));
    const minY = getGuitarNeckMinY(zC);
    const maxY = FRET_TOP_Y;
    const dx = Math.max(0, ax - fbHalfW);
    const dz = z < NUT_Z - 0.12 ? NUT_Z - 0.12 - z : z > FRETBOARD_END_Z ? z - FRETBOARD_END_Z : 0;
    const dy = y > maxY ? y - maxY : y < minY ? minY - y : 0;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < r) {
      const pen = dist > 0 ? r - dist : Math.min(fbHalfW - ax, maxY - y, y - minY, r);
      if (pen > maxPen) maxPen = pen;
    }
  }

  // 2. Body solid (and soundhole cavity below SOUNDBOARD_Y - 0.01)
  if (z + r > GUITAR_BODY_Z_MIN && z - r < GUITAR_BODY_Z_MAX) {
    const zC = clamp(z, GUITAR_BODY_Z_MIN, GUITAR_BODY_Z_MAX);
    const bodyHalfW = getGuitarBodyHalfWidth(zC);
    if (bodyHalfW > 0) {
      const dx = Math.max(0, ax - bodyHalfW);
      const dz = z < GUITAR_BODY_Z_MIN ? GUITAR_BODY_Z_MIN - z : z > GUITAR_BODY_Z_MAX ? z - GUITAR_BODY_Z_MAX : 0;
      const dy =
        y > SOUNDBOARD_Y
          ? y - SOUNDBOARD_Y
          : y < GUITAR_BODY_BOTTOM_Y
            ? GUITAR_BODY_BOTTOM_Y - y
            : 0;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < r) {
        const holeDist = Math.hypot(x, z - SOUNDHOLE_Z);
        const insideHoleTop = holeDist < SOUNDHOLE_RADIUS - 0.02;
        if (!insideHoleTop || y < SOUNDBOARD_Y - 0.01) {
          const pen = dist > 0 ? r - dist : Math.min(bodyHalfW - ax, SOUNDBOARD_Y - y, y - GUITAR_BODY_BOTTOM_Y, r);
          if (pen > maxPen) maxPen = pen;
        }
      }
    }
  }

  // 3. Bridge & saddle solid
  if (z + r > GUITAR_BRIDGE_Z_MIN && z - r < GUITAR_BRIDGE_Z_MAX && ax - r < GUITAR_BRIDGE_HALF_X) {
    const dx = Math.max(0, ax - GUITAR_BRIDGE_HALF_X);
    const dz =
      z < GUITAR_BRIDGE_Z_MIN
        ? GUITAR_BRIDGE_Z_MIN - z
        : z > GUITAR_BRIDGE_Z_MAX
          ? z - GUITAR_BRIDGE_Z_MAX
          : 0;
    const dy =
      y > GUITAR_BRIDGE_TOP_Y
        ? y - GUITAR_BRIDGE_TOP_Y
        : y < SOUNDBOARD_Y
          ? SOUNDBOARD_Y - y
          : 0;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < r) {
      const pen = dist > 0 ? r - dist : Math.min(GUITAR_BRIDGE_HALF_X - ax, GUITAR_BRIDGE_TOP_Y - y, y - SOUNDBOARD_Y, r);
      if (pen > maxPen) maxPen = pen;
    }
  }

  // 4. Body string-plane & soundhole barrier (right-hand fingers must stay ABOVE the 6 strings,
  // never sinking between strings into the soundhole cavity).
  if (z + r > FRETBOARD_END_Z + 0.02 && z - r < BRIDGE_Z) {
    const zC = clamp(z, FRETBOARD_END_Z + 0.02, BRIDGE_Z);
    const strHalfW = getStringRibbonHalfWidth(zC) + 0.012;
    const strTopY = getStringSurfaceY(zC) - 0.004;
    const dx = Math.max(0, ax - strHalfW);
    const dz = z < FRETBOARD_END_Z + 0.02 ? FRETBOARD_END_Z + 0.02 - z : z > BRIDGE_Z ? z - BRIDGE_Z : 0;
    const dy = y > strTopY ? y - strTopY : y < SOUNDBOARD_Y ? SOUNDBOARD_Y - y : 0;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < r) {
      const pen = dist > 0 ? r - dist : Math.min(strHalfW - ax, strTopY - y, y - SOUNDBOARD_Y, r);
      if (pen > maxPen) maxPen = pen;
    }
  }

  return maxPen;
}

/** Measures maximum 3D penetration along a capsule segment `(a -> b, radius r)`. */
export function measureSegmentPenetrationIntoGuitar(
  a: Vec3Like,
  b: Vec3Like,
  r: number,
  samples = 7,
): number {
  let maxPen = 0;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const pen = measurePointPenetrationIntoGuitar(
      a.x + (b.x - a.x) * t,
      a.y + (b.y - a.y) * t,
      a.z + (b.z - a.z) * t,
      r,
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

/** Converts a right-handed orthonormal basis (columns xAxis, yAxis, zAxis) to a unit quaternion. */
export function basisToQuat(
  xAxis: Vec3Like,
  yAxis: Vec3Like,
  zAxis: Vec3Like,
  out: QuatLike = { x: 0, y: 0, z: 0, w: 1 },
): QuatLike {
  const m00 = xAxis.x, m01 = yAxis.x, m02 = zAxis.x;
  const m10 = xAxis.y, m11 = yAxis.y, m12 = zAxis.y;
  const m20 = xAxis.z, m21 = yAxis.z, m22 = zAxis.z;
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
  const len = Math.hypot(out.x, out.y, out.z, out.w) || 1;
  out.x /= len;
  out.y /= len;
  out.z /= len;
  out.w /= len;
  return out;
}

function normalizeVec3(v: Vec3Like, out: Vec3Like = { x: 0, y: 0, z: 0 }): Vec3Like {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  out.x = v.x / len;
  out.y = v.y / len;
  out.z = v.z / len;
  return out;
}

function crossVec3(a: Vec3Like, b: Vec3Like, out: Vec3Like = { x: 0, y: 0, z: 0 }): Vec3Like {
  const ax = a.x, ay = a.y, az = a.z;
  const bx = b.x, by = b.y, bz = b.z;
  out.x = ay * bz - az * by;
  out.y = az * bx - ax * bz;
  out.z = ax * by - ay * bx;
  return out;
}

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Computes the orthonormal under-neck left-hand grip basis (columns X=headstock, Y=dorsum, Z=forearm exit). */
export function buildLeftHandGripBasis(
  crossNorm: number,
  isBarre: boolean,
  heelBlend: number,
): { xAxis: Vec3Like; yAxis: Vec3Like; zAxis: Vec3Like; quat: QuatLike } {
  // Under-neck grip smoothly tilts from 48° classical arch to horizontal upper-bout over frets 9..13;
  // barre chords tilt slightly flatter toward the fretboard so index lies evenly across all 6 strings.
  const barreTilt = isBarre ? 0.28 : 0.0;
  const hb = clamp(Math.max(heelBlend, barreTilt), 0, 1);
  const zRaw: Vec3Like = {
    x: (0.48 - crossNorm * 0.04) * (1 - hb) + 0.90 * hb,
    y: (-0.75 - crossNorm * 0.03) * (1 - hb) + (-0.10) * hb,
    z: 0.28 * (1 - hb) + 0.30 * hb,
  };
  const yRaw: Vec3Like = {
    x: (0.72 + crossNorm * 0.04) * (1 - hb) + 0.12 * hb,
    y: (0.64 - crossNorm * 0.04) * (1 - hb) + 0.99 * hb,
    z: 0.06 * (1 - hb) + 0.02 * hb,
  };
  const zAxis = normalizeVec3(zRaw);
  const yDotZ = yRaw.x * zAxis.x + yRaw.y * zAxis.y + yRaw.z * zAxis.z;
  const yAxis = normalizeVec3({
    x: yRaw.x - zAxis.x * yDotZ,
    y: yRaw.y - zAxis.y * yDotZ,
    z: yRaw.z - zAxis.z * yDotZ,
  });
  const xAxis = normalizeVec3(crossVec3(yAxis, zAxis));
  const quat = basisToQuat(xAxis, yAxis, zAxis);
  return { xAxis, yAxis, zAxis, quat };
}

/** Matches `THREE.Quaternion.setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'))`. */
export function eulerYXZToQuat(pitch: number, yaw: number, roll: number, out: QuatLike = { x: 0, y: 0, z: 0, w: 1 }): QuatLike {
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

export function alignedToWorld(
  aligned: Vec3Like,
  palmPos: Vec3Like,
  palmQuat: QuatLike,
  out: Vec3Like = { x: 0, y: 0, z: 0 },
): Vec3Like {
  const scaled = {
    x: aligned.x * GUITAR_HAND_SCALE,
    y: aligned.y * GUITAR_HAND_SCALE,
    z: aligned.z * GUITAR_HAND_SCALE,
  };
  rotateVecByQuat(scaled, palmQuat, out);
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
  const rel = {
    x: world.x - palmPos.x,
    y: world.y - palmPos.y,
    z: world.z - palmPos.z,
  };
  rotateVecByQuat(rel, invPalmQuat, out);
  out.x *= GUITAR_INV_HAND_SCALE;
  out.y *= GUITAR_INV_HAND_SCALE;
  out.z *= GUITAR_INV_HAND_SCALE;
  return out;
}

export function buildGuitarReachLut(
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

export function getGuitarFingerGamma(finger: GuitarXrFinger, side: GuitarHandSide): number {
  if (finger === 1) return 0.42;
  if (side === 'left') return finger === 5 ? 0.58 : 0.62;
  return finger === 5 ? 0.44 : 0.48;
}

export function getGuitarFingerUMax(finger: GuitarXrFinger, side: GuitarHandSide): number {
  const gamma = getGuitarFingerGamma(finger, side);
  const targetDeg = finger === 1 ? 58 : side === 'left' ? 106 : 82;
  return Math.min(targetDeg * DEG_TO_RAD, (Math.PI / (1 + gamma)) * 0.94);
}

export interface GuitarFingerSpec {
  readonly finger: GuitarXrFinger;
  readonly isThumb: boolean;
  readonly j0Aligned: Vec3Like;
  readonly lengths: readonly [number, number, number];
  readonly gamma: number;
  readonly uMax: number;
  readonly minReachable: number;
  readonly reachLut: Float32Array;
  readonly restYaw: number;
}

export interface GuitarFingerIKResult {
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
 * Never scales negative `sUp` downward when `rTotal < minTotal` (preventing
 * close-string active fingers from plunging straight through the fretboard).
 */
export function solveGuitarFingerIK(
  spec: GuitarFingerSpec,
  targetAligned: Vec3Like,
  isActive: boolean,
  barreBlend: number,
  out: GuitarFingerIKResult = {
    j1Aligned: { x: 0, y: 0, z: 0 },
    j2Aligned: { x: 0, y: 0, z: 0 },
    tipAligned: { x: 0, y: 0, z: 0 },
    theta0Deg: 0,
    theta1Deg: 0,
    theta2Deg: 0,
    splayUsedDeg: 0,
  },
): GuitarFingerIKResult {
  const j0 = spec.j0Aligned;
  const [L0, L1, L2] = spec.lengths;
  const totalLen = L0 + L1 + L2;

  const dx = targetAligned.x - j0.x;
  const dy = targetAligned.y - j0.y;
  const dz = targetAligned.z - j0.z;

  const gamma = spec.gamma;
  const uMax = spec.uMax;
  const maxTotal = totalLen * 0.992;
  const minTotal = Math.max(spec.minReachable + 0.0015, isActive ? 0.022 : totalLen * 0.64);

  const horizDist = Math.hypot(dx, dz);
  let yaw = spec.restYaw;
  let deltaYaw = 0;
  if (horizDist > 0.001) {
    const rawYaw = Math.atan2(dx, -dz);
    deltaYaw = rawYaw - spec.restYaw;
    if (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
    else if (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    const maxSplay = isActive
      ? GUITAR_ACTIVE_MAX_SPLAY_RAD[spec.finger]
      : GUITAR_IDLE_MAX_SPLAY_RAD[spec.finger];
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
    if (isActive && Math.abs(sUp) < maxTotal * 0.96 && rTotal <= maxTotal * 1.30) {
      sFwd = Math.sqrt(Math.max(1e-6, maxTotal * maxTotal - sUp * sUp));
    } else {
      const k = maxTotal / rTotal;
      sFwd *= k;
      sUp *= k;
    }
    rTotal = maxTotal;
  } else if (rTotal < minTotal) {
    // Preserve vertical height `sUp` (NEVER push negative `sUp` deeper into wood!)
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

  if (barreBlend > 0.001) {
    u = u * (1 - barreBlend) + GUITAR_BARRE_FLAT_U_RAD * barreBlend;
  }

  const u2 = (1 + gamma) * u;
  const archX = L0 + L1 * Math.cos(u) + L2 * Math.cos(u2);
  const archY = -(L1 * Math.sin(u) + L2 * Math.sin(u2));

  const psi = Math.atan2(sUp, sFwd);
  let theta0 = psi - Math.atan2(archY, archX);
  const minTheta0 = GUITAR_THETA0_MIN_DEG * DEG_TO_RAD;
  const maxTheta0 = GUITAR_THETA0_MAX_DEG * DEG_TO_RAD;
  if (!isActive && barreBlend < 0.05) {
    theta0 = clamp(theta0, minTheta0, maxTheta0);
  } else {
    theta0 = clamp(theta0, minTheta0, 58 * DEG_TO_RAD);
  }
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

/** Ensures every palm/wrist envelope point clears the guitar neck & body solids cleanly. */
export function enforceGuitarPalmUndersideClearance(
  palmPos: Vec3Like,
  palmQuat: QuatLike,
  margin = GUITAR_PALM_CLEARANCE_MARGIN,
  side: GuitarHandSide = 'right',
): number {
  let maxMove = 0;
  const worldPt: Vec3Like = { x: 0, y: 0, z: 0 };
  const probeR = 0.012;
  const need = probeR + margin;

  if (side === 'left') {
    for (let pass = 0; pass < 4; pass++) {
      let pushX = 0;
      let pushY = 0;
      let hitAny = false;
      for (let i = 0; i < GUITAR_PALM_UNDERSIDE_POINTS.length; i++) {
        const pt = GUITAR_PALM_UNDERSIDE_POINTS[i];
        rotateVecByQuat(pt, palmQuat, worldPt);
        worldPt.x += palmPos.x;
        worldPt.y += palmPos.y;
        worldPt.z += palmPos.z;

        const pen = measurePointPenetrationIntoGuitar(worldPt.x, worldPt.y, worldPt.z, need);
        if (pen <= 0.0002) continue;
        hitAny = true;

        const bodyW = getGuitarBodyHalfWidth(worldPt.z);
        const fbW = getFretboardHalfWidth(clamp(worldPt.z, NUT_Z, FRETBOARD_END_Z));
        if (bodyW > 0.20) {
          // Over the solid spruce upper bout (frets 14+): lift above soundboard or clear side edge
          const liftUp = SOUNDBOARD_Y + need - worldPt.y;
          const outX = bodyW + need - worldPt.x;
          if (liftUp > 0 && liftUp <= outX + 0.08) {
            pushY = Math.max(pushY, liftUp);
          } else {
            pushX = Math.max(pushX, Math.max(pen + 0.004, outX));
          }
        } else {
          // Under-neck regime (frets 1–13): NEVER push +Y up through the neck wood!
          // Push outward (+X past treble bevel) and/or downward (-Y below neckMinY).
          const neckMinY = getGuitarNeckMinY(clamp(worldPt.z, NUT_Z - 0.12, FRETBOARD_END_Z));
          const dropDown = worldPt.y - (neckMinY - need);
          const outX = fbW + need - worldPt.x;
          if (worldPt.x >= fbW * 0.45 && outX > 0 && outX <= 0.18) {
            pushX = Math.max(pushX, outX);
          } else if (dropDown > 0 && dropDown <= 0.22) {
            pushY = Math.min(pushY, -dropDown);
          } else {
            pushX = Math.max(pushX, pen + 0.006);
          }
        }
      }
      if (!hitAny) break;
      palmPos.x += pushX;
      palmPos.y += pushY;
      maxMove = Math.max(maxMove, Math.hypot(pushX, pushY));
    }
    return maxMove;
  }

  for (let i = 0; i < GUITAR_PALM_UNDERSIDE_POINTS.length; i++) {
    const pt = GUITAR_PALM_UNDERSIDE_POINTS[i];
    rotateVecByQuat(pt, palmQuat, worldPt);
    worldPt.x += palmPos.x;
    worldPt.y += palmPos.y;
    worldPt.z += palmPos.z;
    const surfY = getGuitarSurfaceHeightAt(worldPt.x, worldPt.z, 0.055, 0.055);
    if (surfY > -Infinity) {
      const def = surfY + margin - worldPt.y;
      if (def > maxMove) maxMove = def;
    }
  }
  if (maxMove > 0) {
    palmPos.y += maxMove;
  }
  return maxMove;
}

export interface GuitarHandPoseTarget {
  palmPos: Vec3Like;
  palmEuler: Vec3Like;
  palmQuat: QuatLike;
  rimBoost: number;
  tipAligned: [Vec3Like, Vec3Like, Vec3Like, Vec3Like, Vec3Like];
  isActive: [boolean, boolean, boolean, boolean, boolean];
  barreBlend: [number, number, number, number, number];
  targetWorld: [Vec3Like | null, Vec3Like | null, Vec3Like | null, Vec3Like | null, Vec3Like | null];
}

export function createEmptyPoseTarget(): GuitarHandPoseTarget {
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
    barreBlend: [0, 0, 0, 0, 0],
    targetWorld: [null, null, null, null, null],
  };
}

const IDEAL_LH_TIP_OFFSETS: Readonly<
  Record<2 | 3 | 4 | 5, { readonly dx: number; readonly dy: number; readonly dz: number }>
> = {
  2: { dx: 0.002, dy: -0.046, dz: -0.046 },
  3: { dx: -0.002, dy: -0.048, dz: -0.048 },
  4: { dx: -0.004, dy: -0.045, dz: -0.044 },
  5: { dx: -0.004, dy: -0.038, dz: -0.036 },
};
const LH_REFINE_STATES = createSolvedFingerStates();

/**
 * Computes physically feasible left-hand palm pose and fingertip targets across frets 1–20.
 * Uses a unified heelBlend for both orientation and height, closed-form palm placement from active
 * targets, and multi-pass residual refinement so fingertips reliably press the strings across all frets.
 */
export function computeLeftHandPose(
  specs: readonly GuitarFingerSpec[],
  activePlans: readonly GuitarNotePlan[],
  manualNotes: readonly ManualGuitarNote[],
  out: GuitarHandPoseTarget = createEmptyPoseTarget(),
): GuitarHandPoseTarget {
  let barreFret = 0;
  let barreMinStr = 5;
  let barreMaxStr = 0;
  let sumZ = 0;
  let countFretted = 0;
  let minStrX = Infinity;
  let maxStrX = -Infinity;
  let hasActive = false;

  const fretByFinger: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  const strByFinger: [number, number, number, number, number] = [-1, -1, -1, -1, -1];
  const targetWorld: [Vec3Like | null, Vec3Like | null, Vec3Like | null, Vec3Like | null, Vec3Like | null] = [
    null, null, null, null, null,
  ];

  const registerFretted = (si: GuitarStringIndex, fret: number, xrFinger: GuitarXrFinger) => {
    const idx = xrFinger - 1;
    if (targetWorld[idx]) return;
    const z = getFretCenterZ(fret);
    const u = clamp((z - NUT_Z) / SCALE_LENGTH, 0, 1);
    const pt = getGuitarStringPointVec(si, u, { x: 0, y: 0, z: 0 });
    pt.y = Math.max(pt.y, FRET_TOP_Y) + GUITAR_ACTIVE_TIP_PAD_Y[xrFinger];
    targetWorld[idx] = pt;
    fretByFinger[idx] = fret;
    strByFinger[idx] = si;
    sumZ += z;
    countFretted += 1;
    if (pt.x < minStrX) minStrX = pt.x;
    if (pt.x > maxStrX) maxStrX = pt.x;
    hasActive = true;
  };

  for (const plan of activePlans) {
    if (plan.barreFret && plan.barreFret > 0) {
      barreFret = Math.max(barreFret, Math.round(plan.barreFret));
      barreMinStr = Math.min(barreMinStr, plan.stringIndex);
      barreMaxStr = Math.max(barreMaxStr, plan.stringIndex);
    }
    if (plan.fret <= 0 || plan.finger <= 0) continue;
    const si = clamp(Math.round(plan.stringIndex), 0, 5) as GuitarStringIndex;
    const xrFinger = clamp(Math.round(plan.finger) + 1, 2, 5) as GuitarXrFinger;
    registerFretted(si, Math.round(plan.fret), xrFinger);
  }

  for (const mn of manualNotes) {
    const si = clamp(Math.round(mn.stringIndex), 0, 5) as GuitarStringIndex;
    const fret = mn.fret ?? clamp(mn.midi - GUITAR_OPEN_MIDI[si], 0, 24);
    if (fret <= 0) continue;
    const xrFinger = clamp(((fret - 1) % 4) + 2, 2, 5) as GuitarXrFinger;
    registerFretted(si, Math.round(fret), xrFinger);
  }

  // Subtle within-fret Z stagger when multiple active fingers share the exact same fret
  for (let i = 1; i < 5; i++) {
    if (!targetWorld[i] || fretByFinger[i] <= 0) continue;
    const sameFret: number[] = [];
    for (let j = 1; j < 5; j++) {
      if (targetWorld[j] && fretByFinger[j] === fretByFinger[i]) sameFret.push(j);
    }
    if (sameFret.length >= 2) {
      sameFret.sort((a, b) => strByFinger[a] - strByFinger[b]);
      const slot = sameFret.indexOf(i);
      if (slot >= 0) {
        const f = fretByFinger[i];
        const zPrev = getFretZ(f - 1);
        const zCurr = getFretZ(f);
        const center = (slot - (sameFret.length - 1) * 0.5) * 0.022;
        const tw = targetWorld[i]!;
        tw.z = clamp(tw.z + center, zPrev + 0.022, zCurr - 0.016);
      }
    }
  }

  const isBarre = barreFret > 0 && barreMaxStr > barreMinStr;
  const primaryPlan = activePlans.find((p) => p.fret > 0) ?? activePlans[0];
  const fallbackPos = primaryPlan ? clamp(Math.round(primaryPlan.position || 1), 1, 20) : 1;
  const baseFretZ = isBarre
    ? getFretCenterZ(barreFret)
    : countFretted > 0
      ? sumZ / countFretted
      : getFretCenterZ(Math.min(18, fallbackPos + 1));

  // If barre is active, ensure index finger targets the bass-most barred string
  let barreTargetWorld: Vec3Like | null = null;
  if (isBarre) {
    const z = getFretCenterZ(barreFret);
    const u = clamp((z - NUT_Z) / SCALE_LENGTH, 0, 1);
    const bassPt = getGuitarStringPointVec(barreMinStr as GuitarStringIndex, u, { x: 0, y: 0, z: 0 });
    barreTargetWorld = {
      x: bassPt.x - 0.012,
      y: Math.max(bassPt.y, FRET_TOP_Y) + GUITAR_ACTIVE_TIP_PAD_Y[2] + 0.004,
      z,
    };
    if (barreTargetWorld.x < minStrX) minStrX = barreTargetWorld.x;
    if (barreTargetWorld.x > maxStrX) maxStrX = barreTargetWorld.x;
    targetWorld[1] = barreTargetWorld;
    hasActive = true;
  }

  // Compute authentic under-neck classical/acoustic grip orientation
  let sumStrX = 0;
  let countStrX = 0;
  for (let i = 1; i < 5; i++) {
    const tw = targetWorld[i];
    if (tw) {
      sumStrX += tw.x;
      countStrX += 1;
    }
  }
  const avgStrX = countStrX > 0 ? sumStrX / countStrX : 0;
  const crossNorm = clamp(avgStrX / 0.14, -1, 1);

  // Unified heelBlend based on baseFretZ so orientation & palm height never diverge:
  // keep frets 1–10 strictly under-neck (`heelBlend === 0`), smoothly levelling over frets 11–13.
  const heelBlend = smoothstep01(getFretZ(10), getFretZ(13), baseFretZ);
  const { quat: gripQuat } = buildLeftHandGripBasis(crossNorm, isBarre, heelBlend);
  out.palmQuat.x = gripQuat.x;
  out.palmQuat.y = gripQuat.y;
  out.palmQuat.z = gripQuat.z;
  out.palmQuat.w = gripQuat.w;
  out.palmEuler.x = 0;
  out.palmEuler.y = 0;
  out.palmEuler.z = 0;

  if (hasActive) {
    // Closed-form optimal palm placement from active fingertip targets
    let sx = 0;
    let sy = 0;
    let sz = 0;
    let sc = 0;
    const tipLocTmp: Vec3Like = { x: 0, y: 0, z: 0 };
    for (let i = 1; i < 5; i++) {
      const tw = targetWorld[i];
      if (!tw) continue;
      const f = (i + 1) as 2 | 3 | 4 | 5;
      const off =
        isBarre && i === 1
          ? { dx: 0.002, dy: -0.012, dz: -0.074 }
          : IDEAL_LH_TIP_OFFSETS[f];
      const spec = specs[i];
      tipLocTmp.x = (spec.j0Aligned.x + off.dx) * GUITAR_HAND_SCALE;
      tipLocTmp.y = (spec.j0Aligned.y + off.dy) * GUITAR_HAND_SCALE;
      tipLocTmp.z = (spec.j0Aligned.z + off.dz) * GUITAR_HAND_SCALE;
      rotateVecByQuat(tipLocTmp, gripQuat, tipLocTmp);
      const w = isBarre && i === 1 ? 1.5 : 1.0;
      sx += (tw.x - tipLocTmp.x) * w;
      sy += (tw.y - tipLocTmp.y) * w;
      sz += (tw.z - tipLocTmp.z) * w;
      sc += w;
    }
    out.palmPos.x = sx / sc;
    out.palmPos.y = sy / sc;
    out.palmPos.z = sz / sc;
  } else {
    const fallbackZ = clamp(baseFretZ + 0.24, NUT_Z + 0.08, FRETBOARD_END_Z + 0.25);
    const fbW = getFretboardHalfWidth(clamp(fallbackZ, NUT_Z, FRETBOARD_END_Z));
    out.palmPos.x = fbW + 0.34;
    out.palmPos.y = -0.08 * (1 - heelBlend) + (SOUNDBOARD_Y + 0.32) * heelBlend;
    out.palmPos.z = fallbackZ;
  }

  const fbHalfW = getFretboardHalfWidth(clamp(out.palmPos.z, NUT_Z, FRETBOARD_END_Z));
  if (heelBlend < 0.25) {
    out.palmPos.x = Math.max(fbHalfW + 0.22, out.palmPos.x);
    const wideOrBarre = (Number.isFinite(minStrX) && maxStrX - minStrX > 0.16) || isBarre;
    const minUnderY = wideOrBarre ? -0.05 : -0.07;
    out.palmPos.y = clamp(out.palmPos.y, minUnderY, 0.10);
  } else if (heelBlend > 0.75) {
    out.palmPos.y = Math.max(SOUNDBOARD_Y + 0.16, out.palmPos.y);
  }
  enforceGuitarPalmUndersideClearance(out.palmPos, out.palmQuat, GUITAR_PALM_CLEARANCE_MARGIN, 'left');

  out.rimBoost = hasActive ? 0.65 : 0.0;

  const invQ = invertUnitQuat(out.palmQuat);

  // Assign left thumb (f=1) firmly against the BACK (underside) center of the maple neck opposite fingers 1–2
  const thumbZ = clamp(baseFretZ - 0.02, NUT_Z + 0.04, FRETBOARD_END_Z);
  const thumbNeckMinY = getGuitarNeckMinY(thumbZ);
  const thumbBodyW = getGuitarBodyHalfWidth(thumbZ);
  const computeThumbWorld = (): Vec3Like => {
    const thumbOnUpperBout =
      heelBlend > 0.35 ||
      thumbBodyW > 0.15 ||
      getGuitarBodyHalfWidth(baseFretZ) > 0.15 ||
      out.palmPos.y > 0.16;
    return thumbOnUpperBout
      ? {
          x: Math.max(getFretboardHalfWidth(thumbZ) + GUITAR_TIP_SKIN_R[1] + 0.06, out.palmPos.x - 0.12),
          y: Math.max(SOUNDBOARD_Y + GUITAR_TIP_SKIN_R[1] + 0.03, out.palmPos.y - 0.06),
          z: thumbZ,
        }
      : {
          x: 0.02 + crossNorm * 0.018,
          y: thumbNeckMinY - GUITAR_TIP_SKIN_R[1] - 0.008,
          z: thumbZ,
        };
  };

  let thumbWorld = computeThumbWorld();
  out.isActive[0] = hasActive;
  out.barreBlend[0] = 0;
  out.targetWorld[0] = thumbWorld;

  const refreshTipAligned = () => {
    worldToAligned(thumbWorld, out.palmPos, invQ, out.tipAligned[0]);
    for (let i = 1; i < 5; i++) {
      const f = (i + 1) as GuitarXrFinger;
      out.barreBlend[i] = i === 1 && isBarre ? 1.0 : 0.0;
      const tw = targetWorld[i];
      if (tw) {
        out.isActive[i] = true;
        out.targetWorld[i] = tw;
        worldToAligned(tw, out.palmPos, invQ, out.tipAligned[i]);
      } else {
        out.isActive[i] = false;
        out.targetWorld[i] = null;
        const rc = GUITAR_REST_CURVE_LH[f];
        const j0 = specs[i].j0Aligned;
        out.tipAligned[i].x = j0.x + rc.dx;
        out.tipAligned[i].y = j0.y + rc.dy + (hasActive ? 0.002 : 0.000);
        out.tipAligned[i].z = j0.z + rc.dz;
      }
    }
  };
  refreshTipAligned();

  // 8-pass residual contact refinement: closes reach/clearance gaps on wide chords, barres & bass/treble extremes
  if (hasActive) {
    for (let pass = 0; pass < 8; pass++) {
      solveGuitarHandFull(
        'left',
        specs,
        out.palmPos,
        out.palmQuat,
        out.tipAligned,
        out.isActive,
        out.barreBlend,
        LH_REFINE_STATES,
      );
      let rx = 0;
      let ry = 0;
      let rz = 0;
      let rc = 0;
      let maxErr = 0;
      let bassLift = 0;
      for (let i = 1; i < 5; i++) {
        const tw = targetWorld[i];
        if (!tw) continue;
        const ex = tw.x - LH_REFINE_STATES[i].tipWorld.x;
        const ey = tw.y - LH_REFINE_STATES[i].tipWorld.y;
        const ez = tw.z - LH_REFINE_STATES[i].tipWorld.z;
        const err = Math.hypot(ex, ey, ez);
        if (err > maxErr) maxErr = err;
        if (err > 0.009) {
          const weight = ey < -0.02 ? 1.25 : 1.0;
          rx += ex * weight;
          if (ey < -0.02 && tw.x < 0.02) {
            bassLift = Math.max(bassLift, Math.min(0.05, -ey * 0.42));
          } else {
            ry += ey * weight;
          }
          rz += ez * weight;
          rc += weight;
        }
      }
      if (maxErr <= 0.012 || rc === 0) break;
      out.palmPos.x += (rx / rc) * 0.62;
      out.palmPos.y += (ry / rc) * 0.48 + bassLift;
      out.palmPos.z += (rz / rc) * 0.62;
      if (heelBlend < 0.25) {
        out.palmPos.y = Math.min(0.10, out.palmPos.y);
      }
      enforceGuitarPalmUndersideClearance(out.palmPos, out.palmQuat, GUITAR_PALM_CLEARANCE_MARGIN, 'left');
      thumbWorld = computeThumbWorld();
      out.targetWorld[0] = thumbWorld;
      refreshTipAligned();
    }
  }

  return out;
}

export interface GuitarStrumEvent {
  readonly startBeat: number;
  readonly endBeat: number;
  readonly direction: 'down' | 'up';
  readonly minString: GuitarStringIndex;
  readonly maxString: GuitarStringIndex;
  readonly stringCount: number;
  readonly velocity: number;
  readonly rollMs: number;
  readonly pluckPositionNorm: number;
}

export type GuitarStrumPhase =
  | 'none'
  | 'prep'
  | 'stroke'
  | 'follow'
  | 'pendulum'
  | 'ghost-return'
  | 'release';

export interface GuitarStrumTrajectorySample {
  readonly active: boolean;
  readonly blend: number;
  readonly direction: 'down' | 'up';
  readonly phase: GuitarStrumPhase;
  /** Sweep coordinate across chord span: 0 = bass-most string (-X), 1 = treble-most string (+X). */
  readonly sweep: number;
  /** Normalized instantaneous sweep velocity in `[-1..1]` (+ = downstroke bass->treble, - = upstroke). */
  readonly sweepVel: number;
  /** Extra vertical clearance above string plane during prep, ghost-return, or release. */
  readonly liftY: number;
  readonly minString: number;
  readonly maxString: number;
  readonly pluckPositionNorm: number;
  readonly energy: number;
}

function isStrumNotePlan(plan: GuitarNotePlan): boolean {
  return Boolean(
    plan.strumDirection ||
      plan.rightHandFinger === 'strum-down' ||
      plan.rightHandFinger === 'strum-up',
  );
}

/**
 * Builds a sorted, compact timeline of chord strum events from a full song plan array
 * so right-hand lookahead planning runs in O(log N) per frame with zero allocations.
 */
export function buildGuitarStrumTimeline(
  plans: readonly GuitarNotePlan[],
  bpm = 100,
): GuitarStrumEvent[] {
  const safeBpm = Math.max(24, bpm || 100);
  const events: GuitarStrumEvent[] = [];

  for (let i = 0; i < plans.length; i++) {
    const p = plans[i];
    if (!isStrumNotePlan(p)) continue;

    const dir: 'down' | 'up' =
      p.strumDirection ?? (p.rightHandFinger === 'strum-up' ? 'up' : 'down');
    const si = clamp(Math.round(p.stringIndex), 0, 5) as GuitarStringIndex;
    const physics = computeGuitarPluckPhysics(p, safeBpm, 1.0);
    const roll = p.chordRollOffsetMs ?? 0;
    const endBeat = p.startBeat + Math.max(0.05, p.durationBeats);

    const last = events[events.length - 1];
    if (last && Math.abs(p.startBeat - last.startBeat) <= 0.04) {
      const nextCount = last.stringCount + 1;
      events[events.length - 1] = {
        startBeat: Math.min(last.startBeat, p.startBeat),
        endBeat: Math.max(last.endBeat, endBeat),
        direction: last.direction,
        minString: Math.min(last.minString, si) as GuitarStringIndex,
        maxString: Math.max(last.maxString, si) as GuitarStringIndex,
        stringCount: nextCount,
        velocity: Math.max(last.velocity, physics.initialAmplitude),
        rollMs: Math.max(last.rollMs, roll),
        pluckPositionNorm:
          (last.pluckPositionNorm * last.stringCount + physics.pluckPositionNorm) / nextCount,
      };
    } else {
      events.push({
        startBeat: p.startBeat,
        endBeat,
        direction: dir,
        minString: si,
        maxString: si,
        stringCount: 1,
        velocity: physics.initialAmplitude,
        rollMs: roll,
        pluckPositionNorm: physics.pluckPositionNorm,
      });
    }
  }

  events.sort((a, b) => a.startBeat - b.startBeat);
  return events;
}

const NO_STRUM_SAMPLE: GuitarStrumTrajectorySample = {
  active: false,
  blend: 0,
  direction: 'down',
  phase: 'none',
  sweep: 0.5,
  sweepVel: 0,
  liftY: 0,
  minString: 0,
  maxString: 5,
  pluckPositionNorm: 0.32,
  energy: 0,
};

function findPrevStrumIndex(
  timeline: readonly GuitarStrumEvent[],
  currentBeat: number,
): number {
  let lo = 0;
  let hi = timeline.length - 1;
  let ans = -1;
  const target = currentBeat + 0.005;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (timeline[mid].startBeat <= target) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}

function cubicInOut(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function cubicInOutDeriv(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 12 * x * x : 12 * (1 - x) * (1 - x);
}

function computeStrokeDurSec(ev: GuitarStrumEvent, gapToNextSec: number): number {
  const base = clamp(0.106 + (ev.rollMs / 1000) * 0.45 - (ev.velocity - 0.7) * 0.014, 0.092, 0.128);
  if (Number.isFinite(gapToNextSec) && gapToNextSec > 0.04) {
    return clamp(Math.min(base, gapToNextSec * 0.62), 0.068, 0.128);
  }
  return base;
}

/**
 * Evaluates a deterministic continuous pendulum strumming trajectory with lookahead
 * anticipation, silent ghost-return resets for repeated down/up strokes, and smooth
 * chord-span interpolation so both live playback and paused scrubbing match 1-to-1.
 */
export function sampleGuitarStrumTrajectory(
  timeline: readonly GuitarStrumEvent[],
  currentBeat: number,
  effectiveBpm: number,
  blockAnticipation = false,
): GuitarStrumTrajectorySample {
  if (timeline.length === 0) return NO_STRUM_SAMPLE;
  const safeBpm = Math.max(24, effectiveBpm || 100);
  const secPerBeat = 60 / safeBpm;

  const prevIdx = findPrevStrumIndex(timeline, currentBeat);
  const prev = prevIdx >= 0 ? timeline[prevIdx] : null;
  const next = prevIdx + 1 < timeline.length ? timeline[prevIdx + 1] : null;

  const maxConnectBeats = 2.6;
  const maxConnectSec = 2.1;

  // Case 1: No previous strum yet, or previous strum is far in the past -> lookahead anticipation
  if (!prev) {
    if (!next || blockAnticipation) return NO_STRUM_SAMPLE;
    const leadSec = (next.startBeat - currentBeat) * secPerBeat;
    const prepWindowSec = clamp(0.32 + Math.max(0, next.stringCount - 4) * 0.03, 0.30, 0.42);
    if (leadSec < 0 || leadSec > prepWindowSec) return NO_STRUM_SAMPLE;
    const u = 1 - leadSec / prepWindowSec; // 0 = far, 1 = arrival at onset
    const blend = smoothstep01(0, 1, u);
    const isNextDown = next.direction === 'down';
    // Gentle anticipation coil: rise slightly above start edge before dropping into stroke
    const coilOffset = Math.sin(u * Math.PI) * 0.05;
    const sweep = isNextDown ? -coilOffset : 1 + coilOffset;
    return {
      active: true,
      blend,
      direction: next.direction,
      phase: 'prep',
      sweep,
      sweepVel: 0,
      liftY: 0.040 + (1 - blend) * 0.018 + Math.sin(u * Math.PI) * 0.012,
      minString: next.minString,
      maxString: next.maxString,
      pluckPositionNorm: next.pluckPositionNorm,
      energy: next.velocity * 0.25 * blend,
    };
  }

  const prevAgeSec = Math.max(0, (currentBeat - prev.startBeat) * secPerBeat);
  const gapToNextBeats = next ? next.startBeat - prev.startBeat : Infinity;
  const gapToNextSec = next ? gapToNextBeats * secPerBeat : Infinity;
  const connectedToNext = Boolean(
    next && gapToNextBeats <= maxConnectBeats && gapToNextSec <= maxConnectSec,
  );
  const strokeDur = computeStrokeDurSec(prev, connectedToNext ? gapToNextSec : Infinity);
  const dirSign = prev.direction === 'down' ? 1 : -1;

  // Case 2: Active stroke crossing across target chord strings [prev.minString .. prev.maxString]
  if (prevAgeSec <= strokeDur) {
    const t = clamp(prevAgeSec / strokeDur, 0, 1);
    const sNorm = cubicInOut(t) * 0.92;
    const dNorm = (cubicInOutDeriv(t) / 3.0) * 0.92;
    const sweep = dirSign > 0 ? sNorm : 1 - sNorm;
    return {
      active: true,
      blend: 1,
      direction: prev.direction,
      phase: 'stroke',
      sweep,
      sweepVel: dirSign * clamp(dNorm, 0, 1),
      liftY: 0,
      minString: prev.minString,
      maxString: prev.maxString,
      pluckPositionNorm: prev.pluckPositionNorm,
      energy: prev.velocity * (0.65 + 0.35 * Math.sin(t * Math.PI)),
    };
  }

  // Case 3: Connected to an upcoming strum -> continuous pendulum OR silent ghost-return reset
  if (connectedToNext && next) {
    const remSec = Math.max(0, gapToNextSec - strokeDur);
    const u = remSec > 1e-4 ? clamp((prevAgeSec - strokeDur) / remSec, 0, 1) : 1;
    const sm = smoothstep01(0, 1, u);
    const minStr = prev.minString + (next.minString - prev.minString) * sm;
    const maxStr = prev.maxString + (next.maxString - prev.maxString) * sm;
    const pluckPos =
      prev.pluckPositionNorm + (next.pluckPositionNorm - prev.pluckPositionNorm) * sm;

    if (next.direction !== prev.direction) {
      // Opposite direction (↓ -> ↑ or ↑ -> ↓): smooth pendulum turnaround right outside strings
      const baseEnd = dirSign > 0 ? 0.92 : 0.08;
      const overshoot = dirSign > 0 ? 1.05 : -0.05;
      const nextStart = next.direction === 'down' ? 0.0 : 1.0;
      let sweep: number;
      let sweepVel = 0;
      if (u < 0.36) {
        const k = u / 0.36;
        const ease = 1 - Math.pow(1 - k, 2);
        sweep = baseEnd + (overshoot - baseEnd) * ease;
        sweepVel = dirSign * (1 - k) * 0.42;
      } else {
        const k = (u - 0.36) / 0.64;
        const ease = smoothstep01(0, 1, k);
        sweep = overshoot + (nextStart - overshoot) * ease;
        sweepVel = (next.direction === 'down' ? 1 : -1) * Math.sin(k * Math.PI) * -0.18;
      }
      const turnLift = Math.sin(u * Math.PI) * clamp(0.024 + remSec * 0.04, 0.020, 0.044);
      const breathPhase = u > 0.55 ? next.direction : prev.direction;
      return {
        active: true,
        blend: 1,
        direction: breathPhase,
        phase: 'pendulum',
        sweep,
        sweepVel,
        liftY: turnLift,
        minString: minStr,
        maxString: maxStr,
        pluckPositionNorm: pluckPos,
        energy: prev.velocity * (1 - u) * 0.45 + next.velocity * u * 0.28,
      };
    }

    // Same direction (↓ -> ↓ or ↑ -> ↑): silent lifted ghost-return sweep back across strings
    const followEnd = dirSign > 0 ? 1.02 : -0.02;
    const nextStart = next.direction === 'down' ? 0.0 : 1.0;
    const splitFollow = clamp(0.10 / Math.max(0.16, remSec), 0.14, 0.28);
    let sweep: number;
    let sweepVel: number;
    let liftY: number;
    let phase: GuitarStrumPhase;

    if (u < splitFollow) {
      const k = u / splitFollow;
      const ease = 1 - Math.pow(1 - k, 2);
      const baseEnd = dirSign > 0 ? 0.92 : 0.08;
      sweep = baseEnd + (followEnd - baseEnd) * ease;
      sweepVel = dirSign * (1 - k) * 0.35;
      liftY = ease * 0.044;
      phase = 'follow';
    } else {
      const k = (u - splitFollow) / Math.max(1e-4, 1 - splitFollow);
      const returnEase = cubicInOut(k);
      sweep = followEnd + (nextStart - followEnd) * returnEase;
      sweepVel = -dirSign * (cubicInOutDeriv(k) / 3.0) * 0.52;
      // Lift clearly away from strings across the entire silent return sweep, settling back at arrival
      liftY = 0.052 * (1 - Math.pow(k, 2.2)) + Math.sin(k * Math.PI) * 0.062;
      phase = k > 0.80 ? 'prep' : 'ghost-return';
    }

    return {
      active: true,
      blend: 1,
      direction: prev.direction,
      phase,
      sweep,
      sweepVel,
      liftY,
      minString: minStr,
      maxString: maxStr,
      pluckPositionNorm: pluckPos,
      energy: prev.velocity * Math.max(0, 1 - u * 1.4) * 0.42 + next.velocity * u * 0.22,
    };
  }

  // Case 4: Last strum or long pause after strum -> follow-through then gentle relax to rest
  const followDur = 0.13;
  const releaseDur = 0.26;
  const baseEnd = dirSign > 0 ? 0.92 : 0.08;
  const overshoot = dirSign > 0 ? 1.02 : -0.02;

  if (prevAgeSec <= strokeDur + followDur) {
    const k = clamp((prevAgeSec - strokeDur) / followDur, 0, 1);
    const ease = 1 - Math.pow(1 - k, 2);
    return {
      active: true,
      blend: 1,
      direction: prev.direction,
      phase: 'follow',
      sweep: baseEnd + (overshoot - baseEnd) * ease,
      sweepVel: dirSign * (1 - k) * 0.30,
      liftY: Math.sin(k * Math.PI * 0.5) * 0.018,
      minString: prev.minString,
      maxString: prev.maxString,
      pluckPositionNorm: prev.pluckPositionNorm,
      energy: prev.velocity * (0.55 - k * 0.30),
    };
  }

  const relAge = prevAgeSec - (strokeDur + followDur);
  if (relAge <= releaseDur) {
    const k = clamp(relAge / releaseDur, 0, 1);
    const sm = smoothstep01(0, 1, k);
    return {
      active: true,
      blend: 1 - sm,
      direction: prev.direction,
      phase: 'release',
      sweep: overshoot + (0.5 - overshoot) * sm,
      sweepVel: 0,
      liftY: Math.sin(k * Math.PI) * 0.018,
      minString: prev.minString,
      maxString: prev.maxString,
      pluckPositionNorm: prev.pluckPositionNorm,
      energy: prev.velocity * 0.25 * (1 - sm),
    };
  }

  // Beyond release window: check if approaching an isolated far-future strum
  if (next && !blockAnticipation) {
    const leadSec = (next.startBeat - currentBeat) * secPerBeat;
    const prepWindowSec = clamp(0.32 + Math.max(0, next.stringCount - 4) * 0.03, 0.30, 0.42);
    if (leadSec >= 0 && leadSec <= prepWindowSec) {
      const u = 1 - leadSec / prepWindowSec;
      const blend = smoothstep01(0, 1, u);
      const isNextDown = next.direction === 'down';
      const coilOffset = Math.sin(u * Math.PI) * 0.05;
      return {
        active: true,
        blend,
        direction: next.direction,
        phase: 'prep',
        sweep: isNextDown ? -coilOffset : 1 + coilOffset,
        sweepVel: 0,
        liftY: 0.040 + (1 - blend) * 0.018 + Math.sin(u * Math.PI) * 0.012,
        minString: next.minString,
        maxString: next.maxString,
        pluckPositionNorm: next.pluckPositionNorm,
        energy: next.velocity * 0.25 * blend,
      };
    }
  }

  return NO_STRUM_SAMPLE;
}

/**
 * Computes right-hand palm pose & pluck/strum fingertip targets cleanly over the soundhole rosette.
 * When `strumTimeline` is supplied, drives continuous lookahead pendulum strumming with elbow-pivot
 * arcs, forearm pronation/supination, wrist lag & follow-through, and silent ghost-return resets.
 */
export function computeRightHandPose(
  specs: readonly GuitarFingerSpec[],
  currentBeat: number,
  effectiveBpm: number,
  isPlaying: boolean,
  activePlans: readonly GuitarNotePlan[],
  manualNotes: readonly ManualGuitarNote[],
  out: GuitarHandPoseTarget = createEmptyPoseTarget(),
  strumTimeline?: readonly GuitarStrumEvent[],
): GuitarHandPoseTarget {
  const safeBpm = Math.max(24, effectiveBpm || 100);
  const msPerBeat = 60000 / safeBpm;

  let pluckNormSum = 0;
  let pluckNormCount = 0;
  let activeStrokeEnergy = 0;
  let hasActiveFingerstyle = false;

  const fingerImpulse = [0, 0, 0, 0, 0];
  const targetWorld: [Vec3Like | null, Vec3Like | null, Vec3Like | null, Vec3Like | null, Vec3Like | null] = [
    null, null, null, null, null,
  ];

  // Always evaluate as a deterministic 1-to-1 function of (currentBeat, effectiveBpm)
  // so paused timeline scrubbing produces identical poses to live playback.
  void isPlaying;
  for (const plan of activePlans) {
    const si = clamp(Math.round(plan.stringIndex), 0, 5) as GuitarStringIndex;
    const physics = computeGuitarPluckPhysics(plan, safeBpm, 1.0);
    const elapsedMs = Math.max(0, (currentBeat - plan.startBeat) * msPerBeat);
    const rollMs = plan.chordRollOffsetMs ?? 0;
    const ageSec = Math.max(0, (elapsedMs - rollMs) / 1000);

    pluckNormSum += physics.pluckPositionNorm;
    pluckNormCount += 1;

    if (isStrumNotePlan(plan)) {
      continue;
    }

    const rhFinger: GuitarXrFinger =
      plan.rightHandFinger === 'p'
        ? 1
        : plan.rightHandFinger === 'i'
          ? 2
          : plan.rightHandFinger === 'm'
            ? 3
            : plan.rightHandFinger === 'a'
              ? 4
              : si <= 2
                ? 1
                : 2;
    const idx = rhFinger - 1;
    if (ageSec >= 0 && ageSec <= 0.16 && elapsedMs >= rollMs - 6) {
      hasActiveFingerstyle = true;
      const impulse = Math.sin(clamp(ageSec / 0.14, 0, 1) * Math.PI);
      if (impulse >= fingerImpulse[idx]) {
        fingerImpulse[idx] = impulse;
        const pluckZ = SOUNDHOLE_Z + (BRIDGE_Z - 0.28 - SOUNDHOLE_Z) * physics.pluckPositionNorm;
        const u = clamp((pluckZ - NUT_Z) / SCALE_LENGTH, 0, 1);
        const pt = getGuitarStringPointVec(si, u, { x: 0, y: 0, z: 0 });
        pt.y = getStringSurfaceY(pluckZ) + GUITAR_PHALANX_R[rhFinger][2] + 0.001;
        targetWorld[idx] = pt;
        activeStrokeEnergy = Math.max(activeStrokeEnergy, impulse * physics.initialAmplitude);
      }
    } else if (ageSec > 0.16 && fingerImpulse[idx] < 0.08) {
      // Sustained ringing note: keep the responsible right-hand finger poised right on that string
      fingerImpulse[idx] = 0.08;
      const pluckZ = SOUNDHOLE_Z + (BRIDGE_Z - 0.28 - SOUNDHOLE_Z) * physics.pluckPositionNorm;
      const u = clamp((pluckZ - NUT_Z) / SCALE_LENGTH, 0, 1);
      const pt = getGuitarStringPointVec(si, u, { x: 0, y: 0, z: 0 });
      pt.y = getStringSurfaceY(pluckZ) + GUITAR_PHALANX_R[rhFinger][2] + 0.004;
      targetWorld[idx] = pt;
    }
  }

  for (const mn of manualNotes) {
    const si = clamp(Math.round(mn.stringIndex), 0, 5) as GuitarStringIndex;
    const rhFinger: GuitarXrFinger = si <= 2 ? 1 : (clamp(si - 1, 2, 4) as GuitarXrFinger);
    const idx = rhFinger - 1;
    const pluckZ = SOUNDHOLE_Z + 0.16;
    const u = clamp((pluckZ - NUT_Z) / SCALE_LENGTH, 0, 1);
    const pt = getGuitarStringPointVec(si, u, { x: 0, y: 0, z: 0 });
    pt.y = getStringSurfaceY(pluckZ) + GUITAR_PHALANX_R[rhFinger][2] + 0.001;
    targetWorld[idx] = pt;
    fingerImpulse[idx] = 0.85;
    activeStrokeEnergy = Math.max(activeStrokeEnergy, 0.85);
    hasActiveFingerstyle = true;
  }

  const avgPluckNorm = pluckNormCount > 0 ? pluckNormSum / pluckNormCount : 0.32;
  const baseZ = SOUNDHOLE_Z + (BRIDGE_Z - 0.28 - SOUNDHOLE_Z) * clamp(avgPluckNorm, 0.08, 0.85);

  // Sample continuous lookahead strum timeline, or synthesize a 1-event timeline from activePlans
  let strumSample: GuitarStrumTrajectorySample = NO_STRUM_SAMPLE;
  if (strumTimeline && strumTimeline.length > 0) {
    strumSample = sampleGuitarStrumTrajectory(
      strumTimeline,
      currentBeat,
      safeBpm,
      hasActiveFingerstyle || manualNotes.length > 0,
    );
  } else if (manualNotes.length === 0) {
    let hasStrumInActive = false;
    for (let i = 0; i < activePlans.length; i++) {
      if (isStrumNotePlan(activePlans[i])) {
        hasStrumInActive = true;
        break;
      }
    }
    if (hasStrumInActive) {
      const localTimeline = buildGuitarStrumTimeline(activePlans, safeBpm);
      strumSample = sampleGuitarStrumTrajectory(localTimeline, currentBeat, safeBpm, hasActiveFingerstyle);
    }
  }

  if (strumSample.active && strumSample.blend > 0.001 && manualNotes.length === 0) {
    // Biomechanical right-hand strumming:
    // - Elbow-anchored pendulum arc over the soundhole rosette (subtle curved Z & Y sweep)
    // - Pronounced forearm pronation/supination coupled with wrist lag & follow-through
    // - Smoothly interpolated chord string span so 4-string upper chords never air-strum E6/A5
    // - Natural thumb/index soft-pinch posture with relaxed inertial trailing ring/pinky
    const isDown = strumSample.direction === 'down';
    const settleBlend = strumSample.blend;
    const rawSweep = strumSample.sweep;
    const sweepClamped = clamp(rawSweep, 0, 1);
    const sweepVel = strumSample.sweepVel;
    const liftY = strumSample.liftY;
    const arc = Math.sin(sweepClamped * Math.PI);

    const contactZ = SOUNDHOLE_Z + 0.04 + clamp((strumSample.pluckPositionNorm - 0.35) * 0.08, -0.04, 0.05);
    const uStrum = clamp((contactZ - NUT_Z) / SCALE_LENGTH, 0, 1);

    // Smooth string-span lookup for fractional interpolated min/max string indices
    const sampleStrX = (sFloat: number): number => {
      const sf = clamp(sFloat, 0, 5);
      const lo = Math.floor(sf) as GuitarStringIndex;
      const hi = Math.min(5, lo + 1) as GuitarStringIndex;
      const frac = sf - lo;
      const x0 = getGuitarStringPointVec(lo, uStrum, { x: 0, y: 0, z: 0 }).x;
      if (hi === lo) return x0;
      const x1 = getGuitarStringPointVec(hi, uStrum, { x: 0, y: 0, z: 0 }).x;
      return x0 + (x1 - x0) * frac;
    };
    const minStrX = sampleStrX(strumSample.minString);
    const maxStrX = sampleStrX(strumSample.maxString);
    const spanMinX = clamp(minStrX - 0.055, -0.22, 0.24);
    const spanMaxX = clamp(maxStrX + 0.055, -0.22, 0.24);
    const contactX = spanMinX + (spanMaxX - spanMinX) * rawSweep;

    // Elbow/forearm pivot arc: curves slightly toward the bridge (+Z) at stroke extremes
    // and drops cleanly toward the strings at mid-span over the soundhole rosette.
    const swingAngle = (clamp(rawSweep, -0.1, 1.1) - 0.5) * 0.44;
    const arcZCurve = (1 - Math.cos(swingAngle * 2.0)) * 0.14;
    const strumPalmX = -0.68 + (contactX + 0.02) * 0.88 - Math.sin(swingAngle) * 0.032;
    const strumPalmY = SOUNDBOARD_Y + 0.428 + (1 - arc) * 0.034 + liftY;
    const strumPalmZ = 1.38 + (contactX + 0.21) * 0.18 + arcZCurve;

    // Forearm pronation/supination (euler.z decreases on downstrum, increases on upstrum)
    // plus soft wrist lag driven by instantaneous sweepVel so the wrist whips into follow-through.
    const strumExBase = isDown
      ? -0.058 - arc * 0.038 + sweepVel * 0.014
      : -0.072 + arc * 0.034 + sweepVel * 0.014;
    const strumEx = strumExBase + liftY * 0.42;
    const strumEy = clamp(-1.19 - sweepClamped * 0.18 + sweepVel * 0.038, -1.40, -1.14);
    const strumEz = clamp(0.04 - rawSweep * 0.34 - sweepVel * 0.052, -0.40, 0.055);

    const restPalmX = -0.68;
    const restPalmY = SOUNDBOARD_Y + 0.415;
    const restPalmZ = clamp(baseZ + 0.20, 1.24, 1.60);
    const restEx = -0.08;
    const restEy = -1.24;
    const restEz = -0.06;

    out.palmPos.x = restPalmX + (strumPalmX - restPalmX) * settleBlend;
    out.palmPos.y = restPalmY + (strumPalmY - restPalmY) * settleBlend;
    out.palmPos.z = restPalmZ + (strumPalmZ - restPalmZ) * settleBlend;
    out.palmEuler.x = restEx + (strumEx - restEx) * settleBlend;
    out.palmEuler.y = restEy + (strumEy - restEy) * settleBlend;
    out.palmEuler.z = restEz + (strumEz - restEz) * settleBlend;
    eulerYXZToQuat(out.palmEuler.x, out.palmEuler.y, out.palmEuler.z, out.palmQuat);
    enforceGuitarPalmUndersideClearance(out.palmPos, out.palmQuat, GUITAR_PALM_CLEARANCE_MARGIN, 'right');
    out.rimBoost = Math.max(activeStrokeEnergy * 0.72, strumSample.energy * 0.85) * settleBlend;

    // Blend softly between down/up shapes and apply subtle inertial flex trail along sweepVel
    const dirBlend = isDown ? 1.0 : 0.0;
    const inertiaFlexY = sweepVel * 0.004;
    const inertiaTrailX = -sweepVel * 0.003;
    for (let i = 0; i < 5; i++) {
      const f = (i + 1) as GuitarXrFinger;
      out.barreBlend[i] = 0;
      out.isActive[i] = i <= 2;
      out.targetWorld[i] = null;
      const rc = GUITAR_REST_CURVE_RH[f];
      const dc = GUITAR_STRUM_CURVE_DOWN_RH[f];
      const uc = GUITAR_STRUM_CURVE_UP_RH[f];
      const sx = uc.dx + (dc.dx - uc.dx) * dirBlend + (i >= 3 ? inertiaTrailX * 1.4 : inertiaTrailX * 0.5);
      const sy = uc.dy + (dc.dy - uc.dy) * dirBlend + (i >= 1 && i <= 2 ? inertiaFlexY : inertiaFlexY * 0.6);
      const sz = uc.dz + (dc.dz - uc.dz) * dirBlend;
      const j0 = specs[i].j0Aligned;
      out.tipAligned[i].x = j0.x + rc.dx + (sx - rc.dx) * settleBlend;
      out.tipAligned[i].y = j0.y + rc.dy + (sy - rc.dy) * settleBlend;
      out.tipAligned[i].z = j0.z + rc.dz + (sz - rc.dz) * settleBlend;
    }
    return out;
  }

  // Natural bridge-side diagonal fingerstyle right-hand posture hovering cleanly ABOVE the 6-string plane:
  // wrist enters from the bass side of the bridge, shifting laterally toward the active plucking X centroid
  // so thumb `p` and treble fingers `i/m/a` reach G3/B2/e1 cleanly with zero air gap.
  let pluckXSum = 0;
  let pluckXCount = 0;
  let thumbOnTreble = false;
  for (let i = 0; i < 5; i++) {
    const tw = targetWorld[i];
    if (tw && fingerImpulse[i] > 0.05) {
      pluckXSum += tw.x;
      pluckXCount += 1;
      if (i === 0 && tw.x > -0.02) thumbOnTreble = true;
    }
  }
  const avgPluckX = pluckXCount > 0 ? pluckXSum / pluckXCount : -0.04;
  const maxRhShift = thumbOnTreble ? 0.34 : 0.22;
  out.palmPos.x = -0.68 + clamp((avgPluckX + 0.04) * (thumbOnTreble ? 1.15 : 0.65), -0.06, maxRhShift);
  out.palmPos.y = SOUNDBOARD_Y + 0.415 - activeStrokeEnergy * 0.006;
  out.palmPos.z = clamp(baseZ + 0.20, 1.24, 1.60);
  out.palmEuler.x = -0.08;
  out.palmEuler.y = -1.24;
  out.palmEuler.z = -0.06;
  eulerYXZToQuat(out.palmEuler.x, out.palmEuler.y, out.palmEuler.z, out.palmQuat);
  enforceGuitarPalmUndersideClearance(out.palmPos, out.palmQuat, GUITAR_PALM_CLEARANCE_MARGIN, 'right');
  out.rimBoost = activeStrokeEnergy * 0.72;

  const invQ = invertUnitQuat(out.palmQuat);
  for (let i = 0; i < 5; i++) {
    const f = (i + 1) as GuitarXrFinger;
    out.barreBlend[i] = 0;
    const tw = targetWorld[i];
    if (tw && fingerImpulse[i] > 0.05) {
      out.isActive[i] = true;
      out.targetWorld[i] = tw;
      worldToAligned(tw, out.palmPos, invQ, out.tipAligned[i]);
    } else {
      out.isActive[i] = false;
      out.targetWorld[i] = null;
      const rc = GUITAR_REST_CURVE_RH[f];
      const j0 = specs[i].j0Aligned;
      out.tipAligned[i].x = j0.x + rc.dx;
      out.tipAligned[i].y = j0.y + rc.dy;
      out.tipAligned[i].z = j0.z + rc.dz;
    }
  }

  return out;
}

export interface SolvedGuitarFingerState {
  j0World: Vec3Like;
  j1World: Vec3Like;
  j2World: Vec3Like;
  tipWorld: Vec3Like;
  ik: GuitarFingerIKResult;
  tipAligned: Vec3Like;
  isActive: boolean;
  barreBlend: number;
}

export function createSolvedFingerStates(): [
  SolvedGuitarFingerState,
  SolvedGuitarFingerState,
  SolvedGuitarFingerState,
  SolvedGuitarFingerState,
  SolvedGuitarFingerState,
] {
  const mk = (): SolvedGuitarFingerState => ({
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
    barreBlend: 0,
  });
  return [mk(), mk(), mk(), mk(), mk()];
}

function updateWorldJoints(
  spec: GuitarFingerSpec,
  palmPos: Vec3Like,
  palmQuat: QuatLike,
  state: SolvedGuitarFingerState,
): void {
  alignedToWorld(spec.j0Aligned, palmPos, palmQuat, state.j0World);
  alignedToWorld(state.ik.j1Aligned, palmPos, palmQuat, state.j1World);
  alignedToWorld(state.ik.j2Aligned, palmPos, palmQuat, state.j2World);
  alignedToWorld(state.ik.tipAligned, palmPos, palmQuat, state.tipWorld);
}

/**
 * 6-pass iterative 3D surface & solid-obstacle clearance matching Piano's
 * `applyIdleFingerClearance`, extended to guard active fingers (`j1/j2/tip`),
 * idle fingers (`1..5`), and left thumb bevel clearance against the real GLB solids.
 */
export function applyGuitarFingerClearance(
  side: GuitarHandSide,
  spec: GuitarFingerSpec,
  palmPos: Vec3Like,
  palmQuat: QuatLike,
  invPalmQuat: QuatLike,
  state: SolvedGuitarFingerState,
): void {
  const f = spec.finger;
  const rX = GUITAR_FOOTPRINT_RX[f];
  const rZ = GUITAR_FOOTPRINT_RZ[f];
  const isLeftThumb = side === 'left' && f === 1;
  const tipPadActive = GUITAR_ACTIVE_TIP_PAD_Y[f] - 0.003;
  const tipClearMin = state.isActive
    ? side === 'right'
      ? GUITAR_PHALANX_R[f][2] + 0.001
      : tipPadActive
    : side === 'right'
      ? GUITAR_PHALANX_R[f][2] + 0.006
      : GUITAR_TIP_SKIN_R[f] + GUITAR_IDLE_HOVER_MARGIN;
  const j2ClearMin = state.isActive
    ? GUITAR_J2_SKIN_R[f] + 0.006
    : GUITAR_J2_SKIN_R[f] + GUITAR_IDLE_JOINT_MARGIN;
  const j1ClearMin = state.isActive
    ? GUITAR_J1_SKIN_R[f] + 0.006
    : GUITAR_J1_SKIN_R[f] + GUITAR_IDLE_JOINT_MARGIN;

  const caps = GUITAR_PHALANX_R[f];

  const maxPasses = isLeftThumb ? 14 : 10;
  for (let pass = 0; pass < maxPasses; pass++) {
    solveGuitarFingerIK(spec, state.tipAligned, state.isActive, state.barreBlend, state.ik);
    updateWorldJoints(spec, palmPos, palmQuat, state);

    if (isLeftThumb) {
      // Directional 3D clearance for LH thumb:
      // Under-neck regime (knuckle below neck back): push -Y (below neckMinY) and/or +X, NEVER +Y through neck wood!
      // Upper-bout / heel transition regime (knuckle above neck back or beside body): push +X outward and +Y above soundboard.
      const p0 = measureSegmentPenetrationIntoGuitar(state.j0World, state.j1World, caps[0], 7);
      const p1 = measureSegmentPenetrationIntoGuitar(state.j1World, state.j2World, caps[1], 7);
      const p2 = measureSegmentPenetrationIntoGuitar(state.j2World, state.tipWorld, caps[2], 7);
      const pen = Math.max(p0, p1, p2);
      if (pen <= 0.0004) break;
      const bodyW = getGuitarBodyHalfWidth(state.tipWorld.z);
      const knuckleAboveNeckBack = palmPos.y > 0.16;
      const worldFix: Vec3Like = { ...state.tipWorld };
      if (bodyW > 0.15 || knuckleAboveNeckBack) {
        worldFix.x += pen + 0.014;
        worldFix.y += pen * 0.65 + 0.012;
      } else {
        // Under-neck: push cleanly downward (-Y) below maple neck back until zero pen
        worldFix.y -= pen + 0.006;
        if (pass >= 6) {
          worldFix.x += pen * 0.5 + 0.008;
        }
      }
      worldToAligned(worldFix, palmPos, invPalmQuat, state.tipAligned);
      continue;
    }

    const sT = getGuitarSurfaceHeightAt(state.tipWorld.x, state.tipWorld.z, rX, rZ);
    const s2 = getGuitarSurfaceHeightAt(state.j2World.x, state.j2World.z, rX, rZ * 0.8);
    const s1 = getGuitarSurfaceHeightAt(state.j1World.x, state.j1World.z, rX, rZ * 0.8);

    let lift = 0;
    if (sT > -Infinity) lift = Math.max(lift, sT + tipClearMin - state.tipWorld.y);
    if (s2 > -Infinity) lift = Math.max(lift, (s2 + j2ClearMin - state.j2World.y) * 1.25);
    if (s1 > -Infinity) lift = Math.max(lift, (s1 + j1ClearMin - state.j1World.y) * 1.5);

    // Also guard mid-segment points against neck bevel / body / bridge solids
    const segPen = Math.max(
      measureSegmentPenetrationIntoGuitar(state.j0World, state.j1World, caps[0], 4),
      measureSegmentPenetrationIntoGuitar(state.j1World, state.j2World, caps[1], 4),
      measureSegmentPenetrationIntoGuitar(state.j2World, state.tipWorld, caps[2], 4),
    );
    if (segPen > 0.0005) {
      lift = Math.max(lift, segPen + 0.006);
    }

    if (lift <= 0.0004) break;
    const isUnderNeckLeft = side === 'left' && getGuitarBodyHalfWidth(state.tipWorld.z) <= 0.20;
    const worldFix: Vec3Like = {
      x: isUnderNeckLeft && segPen > 0.0005 ? state.tipWorld.x + segPen * 0.45 : state.tipWorld.x,
      y: state.tipWorld.y + lift + 0.003,
      z: state.tipWorld.z,
    };
    worldToAligned(worldFix, palmPos, invPalmQuat, state.tipAligned);
  }
}

/**
 * 3D capsule separation between adjacent fingers (f, f+1).
 * Only displaces idle fingers (upward `+Y` / outward away from active fingers),
 * leaving active fretted/plucking fingertips planted accurately on their targets.
 */
export function enforceGuitarInterFingerSeparation(
  side: GuitarHandSide,
  specs: readonly GuitarFingerSpec[],
  palmPos: Vec3Like,
  palmQuat: QuatLike,
  invPalmQuat: QuatLike,
  states: [
    SolvedGuitarFingerState,
    SolvedGuitarFingerState,
    SolvedGuitarFingerState,
    SolvedGuitarFingerState,
    SolvedGuitarFingerState,
  ],
): void {
  const MAX_PEN = 0.004;
  for (let pass = 0; pass < 7; pass++) {
    let anyMoved = false;
    for (let i = 0; i < 4; i++) {
      const a = states[i];
      const b = states[i + 1];
      if (a.isActive && b.isActive) continue;
      // Skip LH thumb vs index when both are comfortably on opposite sides of neck rim
      if (side === 'left' && i === 0) continue;

      const rA = GUITAR_PHALANX_R[specs[i].finger][2];
      const rB = GUITAR_PHALANX_R[specs[i + 1].finger][2];
      const dist = segSegDist3D(a.j2World, a.tipWorld, b.j2World, b.tipWorld);
      const minSep = rA + rB - MAX_PEN;
      if (dist >= minSep) continue;

      const push = minSep - dist + 0.006;
      const moveIdx = !b.isActive ? i + 1 : i;
      const stayIdx = moveIdx === i ? i + 1 : i;
      const mover = states[moveIdx];
      const anchor = states[stayIdx];

      const zSign = mover.tipWorld.z >= anchor.tipWorld.z ? 1 : -1;
      const worldFix: Vec3Like = {
        x: mover.tipWorld.x,
        y: mover.tipWorld.y + push * 0.85,
        z: mover.tipWorld.z + zSign * push * 0.55,
      };
      worldToAligned(worldFix, palmPos, invPalmQuat, mover.tipAligned);
      applyGuitarFingerClearance(side, specs[moveIdx], palmPos, palmQuat, invPalmQuat, mover);
      anyMoved = true;
    }
    if (!anyMoved) break;
  }
}

/** Solves all 5 fingers completely with surface clearance + inter-finger separation. */
export function solveGuitarHandFull(
  side: GuitarHandSide,
  specs: readonly GuitarFingerSpec[],
  palmPos: Vec3Like,
  palmQuat: QuatLike,
  tipAlignedTargets: readonly Vec3Like[],
  isActiveFlags: readonly boolean[],
  barreBlends: readonly number[],
  states: [
    SolvedGuitarFingerState,
    SolvedGuitarFingerState,
    SolvedGuitarFingerState,
    SolvedGuitarFingerState,
    SolvedGuitarFingerState,
  ],
): void {
  const invPalmQuat = invertUnitQuat(palmQuat);
  for (let i = 0; i < 5; i++) {
    const st = states[i];
    st.tipAligned.x = tipAlignedTargets[i].x;
    st.tipAligned.y = tipAlignedTargets[i].y;
    st.tipAligned.z = tipAlignedTargets[i].z;
    st.isActive = isActiveFlags[i];
    st.barreBlend = barreBlends[i];
    applyGuitarFingerClearance(side, specs[i], palmPos, palmQuat, invPalmQuat, st);
  }
  enforceGuitarInterFingerSeparation(side, specs, palmPos, palmQuat, invPalmQuat, states);
  // Final palm-envelope safety guard (directional: -Y/+X for LH under neck, +Y for RH / upper bout)
  const lift = enforceGuitarPalmUndersideClearance(palmPos, palmQuat, GUITAR_PALM_CLEARANCE_MARGIN, side);
  if (lift > 0.0005) {
    for (let i = 0; i < 5; i++) {
      applyGuitarFingerClearance(side, specs[i], palmPos, palmQuat, invPalmQuat, states[i]);
    }
  }
  // Guard LH proximal knuckles (seg0: j0->j1) from grazing the treble neck corner near the heel
  // and keep active fretting fingers arched cleanly above the fretboard.
  if (side === 'left') {
    const minArchY = FRET_TOP_Y + 0.056;
    for (let pass = 0; pass < 6; pass++) {
      let worstSeg0Pen = 0;
      let archDeficit = 0;
      for (let i = 1; i < 5; i++) {
        const p0 = measureSegmentPenetrationIntoGuitar(
          states[i].j0World,
          states[i].j1World,
          GUITAR_PHALANX_R[specs[i].finger][0],
          14,
        );
        if (p0 > worstSeg0Pen) worstSeg0Pen = p0;
        if (palmPos.y < FRET_TOP_Y && states[i].isActive && states[i].j1World.y < minArchY) {
          archDeficit = Math.max(archDeficit, minArchY - states[i].j1World.y);
        }
      }
      if (worstSeg0Pen <= 0.0006 && archDeficit <= 0) break;

      const prevTips: Vec3Like[] = states.map((s) => ({ ...s.tipWorld }));
      if (worstSeg0Pen > 0.0006) {
        palmPos.x += worstSeg0Pen + 0.006;
        if (getGuitarBodyHalfWidth(palmPos.z) > 0.20) {
          palmPos.y += worstSeg0Pen + 0.006;
        }
      }
      if (archDeficit > 0) {
        const underNeck = palmPos.y < 0.12 && getGuitarBodyHalfWidth(palmPos.z) <= 0.15;
        const maxArchY = underNeck ? 0.10 : FRET_TOP_Y - 0.02;
        palmPos.y = Math.min(maxArchY, palmPos.y + archDeficit * 0.85 + 0.004);
      }
      enforceGuitarPalmUndersideClearance(palmPos, palmQuat, GUITAR_PALM_CLEARANCE_MARGIN, 'left');
      for (let i = 0; i < 5; i++) {
        if (i === 0 || states[i].isActive) {
          worldToAligned(prevTips[i], palmPos, invPalmQuat, states[i].tipAligned);
        }
        applyGuitarFingerClearance(side, specs[i], palmPos, palmQuat, invPalmQuat, states[i]);
      }
      enforceGuitarInterFingerSeparation(side, specs, palmPos, palmQuat, invPalmQuat, states);
    }
  }
}

export interface GuitarHandAuditMetrics {
  maxGuitarPen: number;
  maxPalmPen: number;
  maxInterFingerPen: number;
  minFingerY: number;
  worstFinger: number;
  worstSegment: number;
  fingers: Array<{
    finger: GuitarXrFinger;
    isActive: boolean;
    barreBlend: number;
    guitarPen: number;
    tipWorld: Vec3Like;
    j1World: Vec3Like;
    j2World: Vec3Like;
    j0World: Vec3Like;
    theta0Deg: number;
    splayUsedDeg: number;
    targetErrXZ: number | null;
  }>;
}

/** Measures real-world 3D collision & alignment metrics for a solved hand pose. */
export function auditGuitarHandPose(
  specs: readonly GuitarFingerSpec[],
  palmPos: Vec3Like,
  palmQuat: QuatLike,
  states: readonly SolvedGuitarFingerState[],
  targetWorlds: ReadonlyArray<Vec3Like | null>,
): GuitarHandAuditMetrics {
  let maxGuitarPen = 0;
  let worstFinger = 0;
  let worstSegment = 0;
  let minFingerY = Infinity;
  let maxPalmPen = 0;
  let maxInterFingerPen = 0;

  const wp: Vec3Like = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < GUITAR_PALM_UNDERSIDE_POINTS.length; i++) {
    const pt = GUITAR_PALM_UNDERSIDE_POINTS[i];
    rotateVecByQuat(pt, palmQuat, wp);
    wp.x += palmPos.x;
    wp.y += palmPos.y;
    wp.z += palmPos.z;
    const pen = measurePointPenetrationIntoGuitar(wp.x, wp.y, wp.z, 0.012);
    if (pen > maxPalmPen) maxPalmPen = pen;
  }

  const fingers: GuitarHandAuditMetrics['fingers'] = [];
  for (let i = 0; i < 5; i++) {
    const f = specs[i].finger;
    const st = states[i];
    const caps = GUITAR_PHALANX_R[f];
    const p0 = measureSegmentPenetrationIntoGuitar(st.j0World, st.j1World, caps[0], 7);
    const p1 = measureSegmentPenetrationIntoGuitar(st.j1World, st.j2World, caps[1], 7);
    const p2 = measureSegmentPenetrationIntoGuitar(st.j2World, st.tipWorld, caps[2], 7);
    const fp = Math.max(p0, p1, p2);
    if (fp > maxGuitarPen) {
      maxGuitarPen = fp;
      worstFinger = f;
      worstSegment = p2 >= p1 && p2 >= p0 ? 2 : p1 >= p0 ? 1 : 0;
    }
    const lowY = Math.min(st.j1World.y, st.j2World.y, st.tipWorld.y);
    if (lowY < minFingerY) minFingerY = lowY;

    const tw = targetWorlds[i];
    const targetErrXZ = tw ? Math.hypot(st.tipWorld.x - tw.x, st.tipWorld.z - tw.z) : null;
    fingers.push({
      finger: f,
      isActive: st.isActive,
      barreBlend: st.barreBlend,
      guitarPen: fp,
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
      // Ignore active barre pair or intentionally stacked active chord fingers
      if (states[i].isActive && states[j].isActive) continue;
      const d = segSegDist3D(states[i].j2World, states[i].tipWorld, states[j].j2World, states[j].tipWorld);
      const rSum = GUITAR_PHALANX_R[specs[i].finger][2] + GUITAR_PHALANX_R[specs[j].finger][2];
      const pen = rSum - d;
      if (pen > maxInterFingerPen) maxInterFingerPen = pen;
    }
  }

  return {
    maxGuitarPen,
    maxPalmPen,
    maxInterFingerPen,
    minFingerY,
    worstFinger,
    worstSegment,
    fingers,
  };
}
