import type { FingerNumber, Hand, NoteEvent } from '../../types/piano';
import {
  BLACK_KEY_DEPTH,
  BLACK_KEY_HEIGHT,
  KEY_BACK_Z,
  KEY_FRONT_Z,
  WHITE_KEY_PITCH,
  WHITE_KEY_TOP_Y,
} from '../../utils/musicTheory';
import {
  ACTIVE_MAX_SPLAY_RAD,
  ACTIVE_TIP_Y_PAD,
  BLACK_KEY_FRONT_Z,
  BLACK_KEY_HALF_W,
  BLACK_KEY_XS,
  DEFAULT_HAND_FINGER_SPECS,
  FINGER_FOOTPRINT_RX,
  FINGER_FOOTPRINT_RZ,
  FINGER_J1_SKIN_RADIUS,
  FINGER_J2_SKIN_RADIUS,
  FINGER_TIP_SKIN_RADIUS,
  HAND_SCALE,
  IDLE_HOVER_MARGIN,
  IDLE_MAX_SPLAY_RAD,
  INV_HAND_SCALE,
  KEY_MAX_X,
  KEY_MIN_X,
  MAX_PALM_SPREAD_X,
  MIN_ADJ_TIP_GAP_X,
  PALM_BASE_PITCH,
  PALM_BASE_ROLL,
  PALM_BASE_Y_OFFSET,
  PALM_BASE_Z_OFFSET,
  PALM_COLLISION_SPHERES,
  PALM_MIN_Y_OFFSET,
  PALM_UNDERSIDE_POINTS,
  PHALANX_CAPSULE_R,
  REST_CURVE_LOCAL,
  SIDE_CLIP_RX,
  SIDE_CLIP_RZ,
  WHITE_APRON_MIN_Z,
  WHITE_BLACK_SLOT_OFFSET_X,
  WHITE_STRIKE_Z_OFFSET,
  getCachedKeySpecPure,
  idleFingerCurve,
} from './handConstants';
import type {
  AlleySidePenMeasurement,
  BlackKeySidePenResult,
  EulerYXZLike,
  FingerBoneSpec,
  FingerIKSolveResult,
  FingerKinematicsSpec,
  FingerWorldChain,
  HandCorridorBox,
  HandPose,
  IKDefectReport,
  IKVerificationResult,
  PalmZRangeResult,
  PlannedNote,
  QuatLike,
  SplayConeBounds,
  SplayConeSearchResult,
  TwoHandCollisionResult,
  Vec3Like,
} from './handTypes';

const RAD_TO_DEG = 180 / Math.PI;
const DEG_TO_RAD = Math.PI / 180;

export function clampNumber(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function lerpNumber(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstepNumber(x: number, min: number, max: number): number {
  if (x <= min) return 0;
  if (x >= max) return 1;
  const t = (x - min) / (max - min);
  return t * t * (3 - 2 * t);
}

export function degToRad(deg: number): number {
  return deg * DEG_TO_RAD;
}

export function radToDeg(rad: number): number {
  return rad * RAD_TO_DEG;
}

/** Matches `THREE.Quaternion.setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'))`. */
export function eulerYXZToQuat(pitch: number, yaw: number, roll: number, out?: QuatLike): QuatLike {
  const c1 = Math.cos(pitch * 0.5);
  const c2 = Math.cos(yaw * 0.5);
  const c3 = Math.cos(roll * 0.5);
  const s1 = Math.sin(pitch * 0.5);
  const s2 = Math.sin(yaw * 0.5);
  const s3 = Math.sin(roll * 0.5);
  const q = out ?? { x: 0, y: 0, z: 0, w: 1 };
  q.x = s1 * c2 * c3 + c1 * s2 * s3;
  q.y = c1 * s2 * c3 - s1 * c2 * s3;
  q.z = c1 * c2 * s3 - s1 * s2 * c3;
  q.w = c1 * c2 * c3 + s1 * s2 * s3;
  return q;
}

export function invertUnitQuat(q: QuatLike, out?: QuatLike): QuatLike {
  const res = out ?? { x: 0, y: 0, z: 0, w: 1 };
  res.x = -q.x;
  res.y = -q.y;
  res.z = -q.z;
  res.w = q.w;
  return res;
}

export function rotateVecByQuat(v: Vec3Like, q: QuatLike, out?: Vec3Like): Vec3Like {
  const vx = v.x;
  const vy = v.y;
  const vz = v.z;
  const qx = q.x;
  const qy = q.y;
  const qz = q.z;
  const qw = q.w;
  const ix = qw * vx + qy * vz - qz * vy;
  const iy = qw * vy + qz * vx - qx * vz;
  const iz = qw * vz + qx * vy - qy * vx;
  const iw = -qx * vx - qy * vy - qz * vz;
  const res = out ?? { x: 0, y: 0, z: 0 };
  res.x = ix * qw + iw * -qx + iy * -qz - iz * -qy;
  res.y = iy * qw + iw * -qy + iz * -qx - ix * -qz;
  res.z = iz * qw + iw * -qz + ix * -qy - iy * -qx;
  return res;
}

const _tmpLocalScaled: Vec3Like = { x: 0, y: 0, z: 0 };
const _tmpWorldRel: Vec3Like = { x: 0, y: 0, z: 0 };
const _tmpSidePenT: BlackKeySidePenResult = { pen: 0, targetX: 0, hasBothWalls: false };
const _tmpSidePen2: BlackKeySidePenResult = { pen: 0, targetX: 0, hasBothWalls: false };
const _tmpSidePen1: BlackKeySidePenResult = { pen: 0, targetX: 0, hasBothWalls: false };

function lowerBoundBlackKeyX(minX: number): number {
  let lo = 0;
  let hi = BLACK_KEY_XS.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (BLACK_KEY_XS[mid] < minX) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function localAlignedToWorld(
  local: Vec3Like,
  palmCenter: Vec3Like,
  palmQuat: QuatLike,
  spreadX: number,
  out?: Vec3Like,
): Vec3Like {
  const res = out ?? { x: 0, y: 0, z: 0 };
  _tmpLocalScaled.x = local.x * HAND_SCALE * spreadX;
  _tmpLocalScaled.y = local.y * HAND_SCALE;
  _tmpLocalScaled.z = local.z * HAND_SCALE;
  rotateVecByQuat(_tmpLocalScaled, palmQuat, res);
  res.x += palmCenter.x;
  res.y += palmCenter.y;
  res.z += palmCenter.z;
  return res;
}

export function worldToLocalAligned(
  world: Vec3Like,
  palmCenter: Vec3Like,
  invPalmQuat: QuatLike,
  invScaleX: number,
  out?: Vec3Like,
): Vec3Like {
  const res = out ?? { x: 0, y: 0, z: 0 };
  _tmpWorldRel.x = world.x - palmCenter.x;
  _tmpWorldRel.y = world.y - palmCenter.y;
  _tmpWorldRel.z = world.z - palmCenter.z;
  rotateVecByQuat(_tmpWorldRel, invPalmQuat, res);
  res.x *= invScaleX;
  res.y *= INV_HAND_SCALE;
  res.z *= INV_HAND_SCALE;
  return res;
}

/**
 * Zero-allocation lookup of the highest physical key surface under a horizontal footprint `(x, z, radiusX, radiusZ)`.
 * Optional outer feathering (`featherX`, `featherZ`) keeps full black-key height across the entire physical black-key
 * footprint while providing a smooth C1 ramp outside it so sideways glides across black keys never jitter.
 */
export function getKeySurfaceHeightAt(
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
    const startIdx = lowerBoundBlackKeyX(x - xSoft);
    for (let i = startIdx; i < BLACK_KEY_XS.length; i++) {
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

export function getWhiteKeySlotOffsetX(midi: number, tipZ: number): number {
  if (tipZ >= BLACK_KEY_FRONT_Z + 0.085) return 0;
  const pc = ((midi % 12) + 12) % 12;
  const target = WHITE_BLACK_SLOT_OFFSET_X[pc] ?? 0;
  if (target === 0) return 0;
  const t = smoothstepNumber(BLACK_KEY_FRONT_Z + 0.085 - tipZ, 0, 0.085);
  return target * t;
}

/** Measures ellipsoid penetration of a world joint into any neighboring black-key wall and returns safe alley correction. */
export function measureBlackKeySidePen(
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
  const startIdx = Math.max(0, lowerBoundBlackKeyX(px - WHITE_KEY_PITCH) - 1);
  if (startIdx > 0 && BLACK_KEY_XS[startIdx - 1] < px) {
    leftWall = BLACK_KEY_XS[startIdx - 1] + BLACK_KEY_HALF_W;
  }
  for (let i = startIdx; i < BLACK_KEY_XS.length; i++) {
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

export function checkBlackKeySideClip(
  tipWorld: Vec3Like,
  j2World: Vec3Like,
  j1World: Vec3Like,
  finger: FingerNumber,
): number {
  const rX = SIDE_CLIP_RX[finger];
  const rZ = SIDE_CLIP_RZ[finger];
  const hitT = measureBlackKeySidePen(tipWorld.x, tipWorld.y, tipWorld.z, rX, FINGER_TIP_SKIN_RADIUS[finger] * 0.85, rZ, _tmpSidePenT);
  const hit2 = measureBlackKeySidePen(j2World.x, j2World.y, j2World.z, rX, FINGER_J2_SKIN_RADIUS[finger] * 0.85, rZ * 0.85, _tmpSidePen2);
  const hit1 = measureBlackKeySidePen(j1World.x, j1World.y, j1World.z, rX * 1.1, FINGER_J1_SKIN_RADIUS[finger] * 0.85, rZ * 0.85, _tmpSidePen1);
  return Math.max(hitT.pen, hit2.pen, hit1.pen);
}

/** Zero-allocation 3D segment-to-segment minimum distance (Ericson). */
export function segSegDist3D(
  a0: Vec3Like,
  a1: Vec3Like,
  b0: Vec3Like,
  b1: Vec3Like,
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

export function pointSegDist3D(p: Vec3Like, a0: Vec3Like, a1: Vec3Like): number {
  const vx = a1.x - a0.x, vy = a1.y - a0.y, vz = a1.z - a0.z;
  const wx = p.x - a0.x, wy = p.y - a0.y, wz = p.z - a0.z;
  const lenSq = vx * vx + vy * vy + vz * vz;
  const t = lenSq > 1e-8 ? clampNumber((wx * vx + wy * vy + wz * vz) / lenSq, 0, 1) : 0;
  const dx = p.x - (a0.x + t * vx);
  const dy = p.y - (a0.y + t * vy);
  const dz = p.z - (a0.z + t * vz);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Exact, lossless AABB-guarded segment-to-segment penetration test:
 * returns `rSum - segSegDist3D(a0, a1, b0, b1)` only if strictly greater than `bestPen`,
 * otherwise returns `-Infinity` without computing exact closest points.
 */
export function segSegPenIfCloser(
  a0: Vec3Like,
  a1: Vec3Like,
  b0: Vec3Like,
  b1: Vec3Like,
  rSum: number,
  bestPen: number,
): number {
  const lim = rSum - bestPen;
  if (lim <= 0) return -Infinity;
  const aMinX = a0.x < a1.x ? a0.x : a1.x;
  const aMaxX = a0.x > a1.x ? a0.x : a1.x;
  const bMinX = b0.x < b1.x ? b0.x : b1.x;
  const bMaxX = b0.x > b1.x ? b0.x : b1.x;
  if (aMaxX + lim <= bMinX || bMaxX + lim <= aMinX) return -Infinity;
  const aMinZ = a0.z < a1.z ? a0.z : a1.z;
  const aMaxZ = a0.z > a1.z ? a0.z : a1.z;
  const bMinZ = b0.z < b1.z ? b0.z : b1.z;
  const bMaxZ = b0.z > b1.z ? b0.z : b1.z;
  if (aMaxZ + lim <= bMinZ || bMaxZ + lim <= aMinZ) return -Infinity;
  const aMinY = a0.y < a1.y ? a0.y : a1.y;
  const aMaxY = a0.y > a1.y ? a0.y : a1.y;
  const bMinY = b0.y < b1.y ? b0.y : b1.y;
  const bMaxY = b0.y > b1.y ? b0.y : b1.y;
  if (aMaxY + lim <= bMinY || bMaxY + lim <= aMinY) return -Infinity;
  return rSum - segSegDist3D(a0, a1, b0, b1);
}

/** Exact, lossless AABB-guarded point-to-segment penetration test. */
export function pointSegPenIfCloser(
  p: Vec3Like,
  a0: Vec3Like,
  a1: Vec3Like,
  rSum: number,
  bestPen: number,
): number {
  const lim = rSum - bestPen;
  if (lim <= 0) return -Infinity;
  const aMinX = a0.x < a1.x ? a0.x : a1.x;
  const aMaxX = a0.x > a1.x ? a0.x : a1.x;
  if (p.x + lim <= aMinX || aMaxX + lim <= p.x) return -Infinity;
  const aMinZ = a0.z < a1.z ? a0.z : a1.z;
  const aMaxZ = a0.z > a1.z ? a0.z : a1.z;
  if (p.z + lim <= aMinZ || aMaxZ + lim <= p.z) return -Infinity;
  const aMinY = a0.y < a1.y ? a0.y : a1.y;
  const aMaxY = a0.y > a1.y ? a0.y : a1.y;
  if (p.y + lim <= aMinY || aMaxY + lim <= p.y) return -Infinity;
  return rSum - pointSegDist3D(p, a0, a1);
}

export function buildReachLut(
  lengths: readonly [number, number, number],
  gamma: number,
  uMax: number,
): Float32Array {
  const [l0, l1, l2] = lengths;
  const reachLut = new Float32Array(65);
  for (let k = 0; k <= 64; k++) {
    const uk = (uMax * k) / 64;
    const uk2 = (1 + gamma) * uk;
    const ax = l0 + l1 * Math.cos(uk) + l2 * Math.cos(uk2);
    const ay = -(l1 * Math.sin(uk) + l2 * Math.sin(uk2));
    reachLut[k] = Math.hypot(ax, ay);
  }
  return reachLut;
}

/**
 * Analytic strictly-convex 3-joint piano-finger IK in aligned wrist-origin meter space.
 * Pure TypeScript equivalent of `HandRenderer3D.solveFingerChain`, shared by
 * `HandRenderer3D`, `TrajectoryPlanner`, and `FingeringEngine`.
 */
export function solveFingerIK3Joint(
  spec: Pick<FingerBoneSpec, 'finger' | 'isThumb' | 'j0Aligned' | 'lengths' | 'restYaw' | 'gamma' | 'uMax' | 'minReachable' | 'reachLut'>,
  targetAligned: Vec3Like,
  isActive: boolean,
  sign: 1 | -1,
  maxSplayOverride?: number,
  out?: FingerIKSolveResult,
): FingerIKSolveResult {
  const j0 = spec.j0Aligned;
  const [L0, L1, L2] = spec.lengths;
  const totalLen = L0 + L1 + L2;

  let dx = targetAligned.x - j0.x;
  const dy = targetAligned.y - j0.y;
  let dz = targetAligned.z - j0.z;

  const gamma = spec.gamma;
  const uMax = spec.uMax;
  const minReachable = spec.minReachable;
  const maxTotal = totalLen * 0.992;
  const minTotal = Math.max(minReachable + 0.0015, isActive ? 0.022 : totalLen * 0.72);

  if (isActive) {
    const dist3 = Math.hypot(dx, dy, dz);
    if (dist3 < minTotal) {
      const xySq = dx * dx + dy * dy;
      if (xySq < minTotal * minTotal - 1e-6) {
        dz = -Math.sqrt(minTotal * minTotal - xySq);
      }
    }
  }

  const horizDist = Math.hypot(dx, dz);
  const yawThreshold = isActive ? 0.0005 : 0.008;
  let yaw = isActive ? 0 : spec.restYaw;
  let clampedOffset = 0;
  if (horizDist > yawThreshold) {
    const rawYaw = Math.atan2(dx, -dz);
    let deltaYaw = rawYaw - spec.restYaw;
    if (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
    else if (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    const maxSplay =
      maxSplayOverride !== undefined
        ? Math.min(ACTIVE_MAX_SPLAY_RAD[spec.finger], maxSplayOverride)
        : isActive
          ? ACTIVE_MAX_SPLAY_RAD[spec.finger]
          : IDLE_MAX_SPLAY_RAD[spec.finger];
    clampedOffset = Math.max(-maxSplay, Math.min(maxSplay, deltaYaw));
    yaw = spec.restYaw + clampedOffset;
  }

  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  const fwdX = sinY;
  const fwdZ = -cosY;
  const sideX = cosY;
  const sideZ = sinY;

  let sFwd = dx * fwdX + dz * fwdZ;
  const minFwd = isActive ? 0.008 : 0.022;
  if (!spec.isThumb && sFwd < minFwd) {
    sFwd = minFwd;
  }
  let sUp = dy;

  let rTotal = Math.hypot(sFwd, sUp);
  if (rTotal > maxTotal) {
    if (isActive && Math.abs(sUp) < maxTotal * 0.96 && rTotal <= maxTotal * 1.14) {
      sFwd = (sFwd >= 0 ? 1 : -1) * Math.sqrt(Math.max(1e-6, maxTotal * maxTotal - sUp * sUp));
    } else {
      const k = maxTotal / rTotal;
      sFwd *= k;
      sUp *= k;
    }
    rTotal = maxTotal;
  } else if (rTotal < minTotal) {
    if ((isActive || sUp < 0) && Math.abs(sUp) < minTotal * 0.95) {
      sFwd = Math.sqrt(Math.max(1e-6, minTotal * minTotal - sUp * sUp));
    } else if (!isActive && sUp < 0) {
      sUp = -minTotal * 0.95;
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
  const maxTheta0 = degToRad(44);
  const minTheta0 = degToRad(-72);
  if (!isActive) {
    theta0 = Math.max(minTheta0, Math.min(maxTheta0, theta0));
  } else if (theta0 < minTheta0) {
    theta0 = minTheta0;
  }
  const theta1 = theta0 - u;
  const theta2 = theta0 - u2;

  const j1Fwd = L0 * Math.cos(theta0);
  const j1Up = L0 * Math.sin(theta0);
  const j2Fwd = j1Fwd + L1 * Math.cos(theta1);
  const j2Up = j1Up + L1 * Math.sin(theta1);
  const tipFwd = j2Fwd + L2 * Math.cos(theta2);
  const tipUp = j2Up + L2 * Math.sin(theta2);

  let j1x = j0.x + fwdX * j1Fwd;
  const j1y = j0.y + j1Up;
  let j1z = j0.z + fwdZ * j1Fwd;

  if (spec.isThumb && !isActive) {
    j1x -= sideX * sign * 0.002;
    j1z -= sideZ * sign * 0.002;
  }

  const res: FingerIKSolveResult = out ?? {
    j1Aligned: { x: 0, y: 0, z: 0 },
    j2Aligned: { x: 0, y: 0, z: 0 },
    tipAligned: { x: 0, y: 0, z: 0 },
    theta0Deg: 0,
    theta1Deg: 0,
    theta2Deg: 0,
    pipBendDeg: 0,
    dipBendDeg: 0,
    splayUsedDeg: 0,
    deltaYawDeg: 0,
  };

  res.j1Aligned.x = j1x;
  res.j1Aligned.y = j1y;
  res.j1Aligned.z = j1z;

  res.j2Aligned.x = j0.x + fwdX * j2Fwd;
  res.j2Aligned.y = j0.y + j2Up;
  res.j2Aligned.z = j0.z + fwdZ * j2Fwd;

  res.tipAligned.x = j0.x + fwdX * tipFwd;
  res.tipAligned.y = j0.y + tipUp;
  res.tipAligned.z = j0.z + fwdZ * tipFwd;

  res.theta0Deg = radToDeg(theta0);
  res.theta1Deg = radToDeg(theta1);
  res.theta2Deg = radToDeg(theta2);
  res.pipBendDeg = radToDeg(u);
  res.dipBendDeg = radToDeg(gamma * u);
  res.splayUsedDeg = radToDeg(clampedOffset);
  res.deltaYawDeg = res.splayUsedDeg;

  return res;
}

/**
 * Computes any vertical lift needed so the measured palm & ulnar (pinky-side) underside
 * stays cleanly above `WHITE_KEY_TOP_Y + margin`. Zero allocations when `scratch` is supplied.
 */
export function computePalmUndersideDeficit(
  sign: 1 | -1,
  palmQuat: QuatLike,
  palmCenter: Vec3Like,
  spreadX: number,
  margin: number,
): number {
  let maxDeficit = 0;
  const minY = WHITE_KEY_TOP_Y + margin;
  const ptLocal = { x: 0, y: 0, z: 0 };
  const ptWorld = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < PALM_UNDERSIDE_POINTS.length; i++) {
    const pt = PALM_UNDERSIDE_POINTS[i];
    ptLocal.x = pt.x * sign * spreadX;
    ptLocal.y = pt.y;
    ptLocal.z = pt.z;
    rotateVecByQuat(ptLocal, palmQuat, ptWorld);
    const wy = ptWorld.y + palmCenter.y;
    const def = minY - wy;
    if (def > maxDeficit) maxDeficit = def;
  }
  return maxDeficit;
}

/**
 * Pure-TS 3D two-hand capsule & palm-sphere overlap probe matching `HandRenderer3D.findWorstTwoHandCollision`.
 */
export function evaluateTwoHand3DClearance(
  leftChains: readonly FingerWorldChain[],
  rightChains: readonly FingerWorldChain[],
  leftPalm: Vec3Like,
  rightPalm: Vec3Like,
  leftEulerYXZ: { pitch: number; yaw: number; roll: number },
  rightEulerYXZ: { pitch: number; yaw: number; roll: number },
  leftSpreadX: number,
  rightSpreadX: number,
): TwoHandCollisionResult {
  const qL = eulerYXZToQuat(leftEulerYXZ.pitch, leftEulerYXZ.yaw, leftEulerYXZ.roll);
  const qR = eulerYXZToQuat(rightEulerYXZ.pitch, rightEulerYXZ.yaw, rightEulerYXZ.roll);

  const sphL: Vec3Like[] = [];
  const sphR: Vec3Like[] = [];
  for (let i = 0; i < PALM_COLLISION_SPHERES.length; i++) {
    const s = PALM_COLLISION_SPHERES[i];
    const wL = rotateVecByQuat({ x: s.x * -1 * leftSpreadX, y: s.y, z: s.z }, qL);
    wL.x += leftPalm.x;
    wL.y += leftPalm.y;
    wL.z += leftPalm.z;
    sphL.push(wL);

    const wR = rotateVecByQuat({ x: s.x * 1 * rightSpreadX, y: s.y, z: s.z }, qR);
    wR.x += rightPalm.x;
    wR.y += rightPalm.y;
    wR.z += rightPalm.z;
    sphR.push(wR);
  }

  let worstPen = 0;
  let kind: 'ff' | 'pf' | 'fp' | 'pp' = 'ff';
  let fL = -1;
  let fR = -1;

  for (let i = 0; i < leftChains.length; i++) {
    const cL = leftChains[i];
    const rL = PHALANX_CAPSULE_R[cL.finger];
    for (let j = 0; j < rightChains.length; j++) {
      const cR = rightChains[j];
      const rR = PHALANX_CAPSULE_R[cR.finger];
      if (Math.abs(cL.tipWorld.x - cR.tipWorld.x) > 1.35 && Math.abs(cL.j0World.x - cR.j0World.x) > 1.35) {
        continue;
      }
      for (let sL = 0; sL < 3; sL++) {
        const a0 = sL === 0 ? cL.j0World : sL === 1 ? cL.j1World : cL.j2World;
        const a1 = sL === 0 ? cL.j1World : sL === 1 ? cL.j2World : cL.tipWorld;
        for (let sR = 0; sR < 3; sR++) {
          const b0 = sR === 0 ? cR.j0World : sR === 1 ? cR.j1World : cR.j2World;
          const b1 = sR === 0 ? cR.j1World : sR === 1 ? cR.j2World : cR.tipWorld;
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
    const spL = sphL[p];
    const radL = PALM_COLLISION_SPHERES[p].r;
    const spR = sphR[p];
    const radR = PALM_COLLISION_SPHERES[p].r;
    for (let j = 0; j < rightChains.length; j++) {
      const cR = rightChains[j];
      const rR = PHALANX_CAPSULE_R[cR.finger];
      for (let sR = 0; sR < 3; sR++) {
        const b0 = sR === 0 ? cR.j0World : sR === 1 ? cR.j1World : cR.j2World;
        const b1 = sR === 0 ? cR.j1World : sR === 1 ? cR.j2World : cR.tipWorld;
        const pen = radL + rR[sR] - pointSegDist3D(spL, b0, b1);
        if (pen > worstPen) { worstPen = pen; kind = 'pf'; fL = -1; fR = j; }
      }
      const cL = leftChains[j];
      const rL = PHALANX_CAPSULE_R[cL.finger];
      for (let sL = 0; sL < 3; sL++) {
        const a0 = sL === 0 ? cL.j0World : sL === 1 ? cL.j1World : cL.j2World;
        const a1 = sL === 0 ? cL.j1World : sL === 1 ? cL.j2World : cL.tipWorld;
        const pen = radR + rL[sL] - pointSegDist3D(spR, a0, a1);
        if (pen > worstPen) { worstPen = pen; kind = 'fp'; fL = j; fR = -1; }
      }
    }
    for (let q = 0; q < PALM_COLLISION_SPHERES.length; q++) {
      const dx = spL.x - sphR[q].x;
      const dy = spL.y - sphR[q].y;
      const dz = spL.z - sphR[q].z;
      const pen = radL + PALM_COLLISION_SPHERES[q].r - Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (pen > worstPen) { worstPen = pen; kind = 'pp'; fL = -1; fR = -1; }
    }
  }

  return { worstPen, kind, fL, fR };
}

export function checkActiveTipAndBoundsClearance(
  hand: Hand,
  beat: number,
  chains: readonly FingerWorldChain[],
  activeNotes: readonly PlannedNote[],
): { defects: IKDefectReport[]; maxErrKeys: number } {
  const defects: IKDefectReport[] = [];
  let maxErrKeys = 0;
  const noteByFinger = new Map<FingerNumber, PlannedNote>();
  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i];
    if (noteByFinger.has(n.finger)) {
      defects.push({
        hand,
        beat,
        beatWindow: [beat - 2, beat + 2],
        conflictingNoteIds: [noteByFinger.get(n.finger)!.id, n.id],
        conflictingFingers: [n.finger],
        defectKind: 'sameKeyMultiFinger',
        severity: 1,
      });
    } else {
      noteByFinger.set(n.finger, n);
    }
  }

  for (let i = 0; i < chains.length; i++) {
    const ch = chains[i];
    if (!ch.isActive || ch.lastActiveMidi === null) continue;
    const f = ch.finger;
    const note = noteByFinger.get(f);
    const noteIds = note ? [note.id] : [];
    const errKeys = Math.abs(ch.tipWorld.x - ch.lastKeyX) / WHITE_KEY_PITCH;
    if (errKeys > maxErrKeys) maxErrKeys = errKeys;

    const tipBot = ch.tipWorld.y - FINGER_TIP_SKIN_RADIUS[f];
    if (tipBot - ch.lastStrikeY > 0.035) {
      defects.push({
        hand,
        beat,
        beatWindow: [beat - 2, beat + 2],
        conflictingNoteIds: noteIds,
        conflictingFingers: [f],
        defectKind: 'activeFloat',
        severity: tipBot - ch.lastStrikeY,
      });
    }

    if (!ch.lastIsBlack) {
      const sidePen = checkBlackKeySideClip(ch.tipWorld, ch.j2World, ch.j1World, f);
      if (sidePen > 0.012) {
        defects.push({
          hand,
          beat,
          beatWindow: [beat - 2, beat + 2],
          conflictingNoteIds: noteIds,
          conflictingFingers: [f],
          defectKind: 'activeBlackKeySideClip',
          severity: sidePen,
        });
      }
      if (ch.tipWorld.z < KEY_BACK_Z + 0.145 || ch.tipWorld.z > KEY_FRONT_Z - 0.03) {
        defects.push({
          hand,
          beat,
          beatWindow: [beat - 2, beat + 2],
          conflictingNoteIds: noteIds,
          conflictingFingers: [f],
          defectKind: 'outOfBoundsZ',
          severity: 1,
        });
      }
    } else if (ch.tipWorld.z < KEY_BACK_Z + 0.085 || ch.tipWorld.z > BLACK_KEY_FRONT_Z - 0.005) {
      defects.push({
        hand,
        beat,
        beatWindow: [beat - 2, beat + 2],
        conflictingNoteIds: noteIds,
        conflictingFingers: [f],
        defectKind: 'outOfBoundsZ',
        severity: 1,
      });
    }
  }

  return { defects, maxErrKeys };
}

export function checkIdleTipAndJointClearance(chains: readonly FingerWorldChain[]): {
  idleTipWhiteClip: number;
  idleTipBlackClip: number;
  idleJointClip: number;
} {
  let idleTipWhiteClip = 0;
  let idleTipBlackClip = 0;
  let idleJointClip = 0;
  const blackTopY = WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT;

  for (let i = 0; i < chains.length; i++) {
    const ch = chains[i];
    if (ch.isActive) continue;
    const f = ch.finger;
    const rX = FINGER_FOOTPRINT_RX[f];
    const rZ = FINGER_FOOTPRINT_RZ[f];
    const sT = getKeySurfaceHeightAt(ch.tipWorld.x, ch.tipWorld.z, rX, rZ);
    const tipBot = ch.tipWorld.y - FINGER_TIP_SKIN_RADIUS[f];
    if (sT > 0) {
      if (tipBot < WHITE_KEY_TOP_Y - 1e-4) idleTipWhiteClip++;
      if (sT > WHITE_KEY_TOP_Y + 0.01 && tipBot < blackTopY - 1e-4) idleTipBlackClip++;
    }
    const s2 = getKeySurfaceHeightAt(ch.j2World.x, ch.j2World.z, rX, rZ * 0.75);
    const s1 = getKeySurfaceHeightAt(ch.j1World.x, ch.j1World.z, rX, rZ * 0.75);
    if (
      (s2 > 0 && ch.j2World.y - FINGER_J2_SKIN_RADIUS[f] < s2 - 1e-4) ||
      (s1 > 0 && ch.j1World.y - FINGER_J1_SKIN_RADIUS[f] < s1 - 1e-4)
    ) {
      idleJointClip++;
    }
  }

  return { idleTipWhiteClip, idleTipBlackClip, idleJointClip };
}

export function checkSelfCapsuleCollisions(
  hand: Hand,
  beat: number,
  chains: readonly FingerWorldChain[],
  sign: 1 | -1,
  hasCrossover: boolean,
  activeNotes: readonly PlannedNote[],
): IKDefectReport[] {
  const defects: IKDefectReport[] = [];
  if (chains.length < 5) return defects;

  const idsFor = (fA: FingerNumber, fB: FingerNumber): string[] => {
    const out: string[] = [];
    for (let i = 0; i < activeNotes.length; i++) {
      const n = activeNotes[i];
      if (n.finger === fA || n.finger === fB) out.push(n.id);
    }
    return out;
  };

  for (let f = 2; f <= 4; f++) {
    const cA = chains[f - 1];
    const cB = chains[f];
    if (
      (cB.tipWorld.x - cA.tipWorld.x) * sign < -0.012 ||
      (cB.j2World.x - cA.j2World.x) * sign < -0.012 ||
      (cB.j1World.x - cA.j1World.x) * sign < -0.012
    ) {
      defects.push({
        hand,
        beat,
        beatWindow: [beat - 2, beat + 2],
        conflictingNoteIds: idsFor(cA.finger, cB.finger),
        conflictingFingers: [cA.finger, cB.finger],
        defectKind: 'nonThumbOrderInversion',
        severity: 1,
      });
    }
  }

  if (!hasCrossover) {
    const c1 = chains[0];
    for (let k = 1; k < 5; k++) {
      const ck = chains[k];
      const tGap = (ck.tipWorld.x - c1.tipWorld.x) * sign;
      const j2Gap = (ck.j2World.x - c1.j2World.x) * sign;
      const vSep = Math.abs(ck.tipWorld.y - c1.tipWorld.y);
      if ((tGap < -0.02 || j2Gap < -0.02) && vSep < 0.16) {
        defects.push({
          hand,
          beat,
          beatWindow: [beat - 2, beat + 2],
          conflictingNoteIds: idsFor(1, ck.finger),
          conflictingFingers: [1, ck.finger],
          defectKind: 'thumbFingerIllegalCross',
          severity: Math.max(-tGap, -j2Gap),
        });
      }
    }
  }

  for (let i = 0; i < 5; i++) {
    const cA = chains[i];
    for (let j = i + 1; j < 5; j++) {
      const cB = chains[j];
      const worstPen = maxFingerPairCapsulePen(cA, cB, j === i + 1);
      if (worstPen > 0.008) {
        defects.push({
          hand,
          beat,
          beatWindow: [beat - 2, beat + 2],
          conflictingNoteIds: idsFor(cA.finger, cB.finger),
          conflictingFingers: [cA.finger, cB.finger],
          defectKind: 'fingerCapsuleSelfIntersect',
          severity: worstPen,
        });
      }
      const tipDx = Math.abs(cB.tipWorld.x - cA.tipWorld.x);
      const tipDy = Math.abs(cB.tipWorld.y - cA.tipWorld.y);
      const tipDz = Math.abs(cB.tipWorld.z - cA.tipWorld.z);
      if (tipDx < WHITE_KEY_PITCH * 0.48 && tipDy < 0.28 && tipDz < 0.42) {
        defects.push({
          hand,
          beat,
          beatWindow: [beat - 2, beat + 2],
          conflictingNoteIds: idsFor(cA.finger, cB.finger),
          conflictingFingers: [cA.finger, cB.finger],
          defectKind: 'tipLateralCrowding',
          severity: WHITE_KEY_PITCH * 0.48 - tipDx,
        });
      }
    }
  }

  return defects;
}

/**
 * Pure-TS full two-hand pose IK verification used by `FingeringEngine` closed-loop feedback (M4)
 * and `TrajectoryPlanner` corridor verification (M3).
 */
export function verifyTwoHandPoseIK(
  beat: number,
  leftChains: readonly FingerWorldChain[],
  rightChains: readonly FingerWorldChain[],
  leftActive: readonly PlannedNote[],
  rightActive: readonly PlannedNote[],
  leftPalm: Vec3Like,
  rightPalm: Vec3Like,
  leftRot: { pitch: number; yaw: number; roll: number },
  rightRot: { pitch: number; yaw: number; roll: number },
  leftSpreadX: number,
  rightSpreadX: number,
): IKVerificationResult {
  const defects: IKDefectReport[] = [];
  let maxErrKeys = 0;

  if (leftChains.length === 5) {
    const lc = checkActiveTipAndBoundsClearance('left', beat, leftChains, leftActive);
    defects.push(...lc.defects);
    if (lc.maxErrKeys > maxErrKeys) maxErrKeys = lc.maxErrKeys;
    defects.push(
      ...checkSelfCapsuleCollisions(
        'left',
        beat,
        leftChains,
        -1,
        leftActive.some((n) => n.isCrossover),
        leftActive,
      ),
    );
  }

  if (rightChains.length === 5) {
    const rc = checkActiveTipAndBoundsClearance('right', beat, rightChains, rightActive);
    defects.push(...rc.defects);
    if (rc.maxErrKeys > maxErrKeys) maxErrKeys = rc.maxErrKeys;
    defects.push(
      ...checkSelfCapsuleCollisions(
        'right',
        beat,
        rightChains,
        1,
        rightActive.some((n) => n.isCrossover),
        rightActive,
      ),
    );
  }

  let worstTwoHandPen = 0;
  if (leftChains.length === 5 && rightChains.length === 5) {
    const hit = evaluateTwoHand3DClearance(
      leftChains,
      rightChains,
      leftPalm,
      rightPalm,
      leftRot,
      rightRot,
      leftSpreadX,
      rightSpreadX,
    );
    worstTwoHandPen = hit.worstPen;
    if (hit.worstPen > 0.015) {
      const fL = hit.fL >= 0 ? ((hit.fL + 1) as FingerNumber) : undefined;
      const fR = hit.fR >= 0 ? ((hit.fR + 1) as FingerNumber) : undefined;
      const conflictIds: string[] = [];
      for (const n of leftActive) if (fL === undefined || n.finger === fL) conflictIds.push(n.id);
      for (const n of rightActive) if (fR === undefined || n.finger === fR) conflictIds.push(n.id);
      defects.push({
        hand: leftActive.length <= rightActive.length ? 'left' : 'right',
        beat,
        beatWindow: [beat - 2, beat + 2],
        conflictingNoteIds: conflictIds,
        conflictingFingers: [fL, fR].filter((x): x is FingerNumber => x !== undefined),
        defectKind: 'twoHandCollision',
        severity: hit.worstPen,
      });
    }
  }

  return { defects, maxErrKeys, worstTwoHandPen };
}

export function getActivePadTargetY(midi: number, finger: FingerNumber): number {
  const spec = getCachedKeySpecPure(midi);
  const yBase = spec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y;
  return yBase - 0.085 + ACTIVE_TIP_Y_PAD[finger];
}

// ---------------------------------------------------------------------------
// Shared Pure-TS 3D Corridor, Splay-Cone, Alley & World-Chain Kernel
// ---------------------------------------------------------------------------

const SPLAY_TAN_LO: Record<Hand, Float64Array> = {
  left: new Float64Array(12),
  right: new Float64Array(12),
};
const SPLAY_TAN_HI: Record<Hand, Float64Array> = {
  left: new Float64Array(12),
  right: new Float64Array(12),
};
for (const h of ['left', 'right'] as const) {
  const specs = DEFAULT_HAND_FINGER_SPECS[h];
  for (let f = 1 as FingerNumber; f <= 5; f = (f + 1) as FingerNumber) {
    for (let blk = 0; blk <= 1; blk++) {
      const cap = ACTIVE_MAX_SPLAY_RAD[f] - (blk ? 0.025 : 0.042);
      SPLAY_TAN_LO[h][f * 2 + blk] = Math.tan(Math.max(-1.26, specs[f].restYaw - cap));
      SPLAY_TAN_HI[h][f * 2 + blk] = Math.tan(Math.min(1.26, specs[f].restYaw + cap));
    }
  }
}

const ALLEY_FRACS_4 = [0.5, -0.5, 1, -1] as const;
const ALLEY_FRACS_3 = [0, 0.5, -0.5] as const;
const ALLEY_DZ_PALM_CANDS = [0.16, 0.28, 0.38] as const;

const _kQuat: QuatLike = { x: 0, y: 0, z: 0, w: 1 };
const _kInvQuat: QuatLike = { x: 0, y: 0, z: 0, w: 1 };
const _kPalm: Vec3Like = { x: 0, y: 0, z: 0 };
const _kTargetWorld: Vec3Like = { x: 0, y: 0, z: 0 };
const _kTargetAligned: Vec3Like = { x: 0, y: 0, z: 0 };
const _kSolved: FingerIKSolveResult = {
  j1Aligned: { x: 0, y: 0, z: 0 },
  j2Aligned: { x: 0, y: 0, z: 0 },
  tipAligned: { x: 0, y: 0, z: 0 },
  theta0Deg: 0,
  theta1Deg: 0,
  theta2Deg: 0,
  pipBendDeg: 0,
  dipBendDeg: 0,
  splayUsedDeg: 0,
  deltaYawDeg: 0,
};
const _kSidePen: BlackKeySidePenResult = { pen: 0, targetX: 0, hasBothWalls: false };
const _kAlleyTmp: AlleySidePenMeasurement = { pen: 0, targetX: 0, refX: 0, hasBothWalls: false };
const _kConeTmp: SplayConeBounds = { loX: 0, hiX: 0 };
const _kActiveX = new Float64Array(5);
const _kActiveY = new Float64Array(5);
const _kActiveZ = new Float64Array(5);
const _kActiveKeyX = new Float64Array(5);
const _kActiveIsB = new Uint8Array(5);
const _kNoteByFinger: Array<PlannedNote | null> = [null, null, null, null, null, null];
const _kZCands = new Float64Array(11);
const _kSegTmpA: Vec3Like = { x: 0, y: 0, z: 0 };
const _kSegTmpB: Vec3Like = { x: 0, y: 0, z: 0 };

function isDeepThumbWhitePitchClass(midi: number): boolean {
  const pc = ((midi % 12) + 12) % 12;
  return pc === 0 || pc === 4 || pc === 5 || pc === 11;
}

function writeChainWorldFromSolved(
  spec: FingerBoneSpec,
  palmCenter: Vec3Like,
  palmQuat: QuatLike,
  spreadX: number,
  ch: FingerWorldChain,
): void {
  localAlignedToWorld(spec.j0Aligned, palmCenter, palmQuat, spreadX, ch.j0World);
  localAlignedToWorld(_kSolved.j1Aligned, palmCenter, palmQuat, spreadX, ch.j1World);
  localAlignedToWorld(_kSolved.j2Aligned, palmCenter, palmQuat, spreadX, ch.j2World);
  localAlignedToWorld(_kSolved.tipAligned, palmCenter, palmQuat, spreadX, ch.tipWorld);
}

/** Zero-allocation worst 3D capsule penetration between two finger chains of the same hand. */
export function maxFingerPairCapsulePen(
  cA: FingerWorldChain,
  cB: FingerWorldChain,
  adj: boolean,
): number {
  const rA = PHALANX_CAPSULE_R[cA.finger];
  const rB = PHALANX_CAPSULE_R[cB.finger];
  let worstPen = 0;
  for (let sA = 0; sA < 3; sA++) {
    for (let sB = 0; sB < 3; sB++) {
      if (adj && sA === 0 && sB === 0) continue;
      if ((cA.finger === 1 && cB.finger === 2 && sA === 0) || (cB.finger === 1 && cA.finger === 2 && sB === 0)) continue;
      let a0 = sA === 0 ? cA.j0World : sA === 1 ? cA.j1World : cA.j2World;
      const a1 = sA === 0 ? cA.j1World : sA === 1 ? cA.j2World : cA.tipWorld;
      let b0 = sB === 0 ? cB.j0World : sB === 1 ? cB.j1World : cB.j2World;
      const b1 = sB === 0 ? cB.j1World : sB === 1 ? cB.j2World : cB.tipWorld;
      if (adj && sA === 0) {
        _kSegTmpA.x = a0.x + (a1.x - a0.x) * 0.45;
        _kSegTmpA.y = a0.y + (a1.y - a0.y) * 0.45;
        _kSegTmpA.z = a0.z + (a1.z - a0.z) * 0.45;
        a0 = _kSegTmpA;
      }
      if (adj && sB === 0) {
        _kSegTmpB.x = b0.x + (b1.x - b0.x) * 0.45;
        _kSegTmpB.y = b0.y + (b1.y - b0.y) * 0.45;
        _kSegTmpB.z = b0.z + (b1.z - b0.z) * 0.45;
        b0 = _kSegTmpB;
      }
      const pen = rA[sA] + rB[sB] - segSegDist3D(a0, a1, b0, b1);
      if (pen > worstPen) worstPen = pen;
    }
  }
  return worstPen;
}

export function makeZeroChain(finger: FingerNumber): FingerWorldChain {
  return {
    finger,
    isActive: false,
    isThumb: finger === 1,
    j0World: { x: 0, y: 0, z: 0 },
    j1World: { x: 0, y: 0, z: 0 },
    j2World: { x: 0, y: 0, z: 0 },
    tipWorld: { x: 0, y: 0, z: 0 },
    lastActiveMidi: null,
    lastStrikeY: WHITE_KEY_TOP_Y,
    lastKeyX: 0,
    lastKeyZ: 0,
    lastIsBlack: false,
  };
}

export function makeZeroHandChains(): FingerWorldChain[] {
  return [1, 2, 3, 4, 5].map((f) => makeZeroChain(f as FingerNumber));
}

export function strikeZForFingerPure(
  finger: FingerNumber,
  isBlack: boolean,
  anyWhiteActive = false,
): number {
  if (!isBlack) return KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[finger];
  if (finger === 1) return KEY_BACK_Z + BLACK_KEY_DEPTH - 0.08;
  return anyWhiteActive
    ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.14
    : KEY_BACK_Z + BLACK_KEY_DEPTH * 0.56;
}

export function solveCorridorFingerAtWorld(
  specs: Readonly<Record<FingerNumber, FingerBoneSpec>>,
  outChains: FingerWorldChain[],
  palmCenter: Vec3Like,
  palmQuat: QuatLike,
  invPalmQuat: QuatLike,
  spreadX: number,
  invScaleX: number,
  sign: 1 | -1,
  fi: number,
  tx: number,
  ty: number,
  tz: number,
  isActive: boolean,
  maxSplay?: number,
): void {
  const f = (fi + 1) as FingerNumber;
  const spec = specs[f];
  _kTargetWorld.x = tx;
  _kTargetWorld.y = ty;
  _kTargetWorld.z = tz;
  worldToLocalAligned(_kTargetWorld, palmCenter, invPalmQuat, invScaleX, _kTargetAligned);
  solveFingerIK3Joint(spec, _kTargetAligned, isActive, sign, maxSplay, _kSolved);
  writeChainWorldFromSolved(spec, palmCenter, palmQuat, spreadX, outChains[fi]);
}

export function measureAlleySidePenInto(
  ch: FingerWorldChain,
  finger: FingerNumber,
  keyX: number,
  yStrike: number,
  rX: number,
  rZ: number,
  out: AlleySidePenMeasurement = _kAlleyTmp,
): AlleySidePenMeasurement {
  const valid =
    Math.abs(ch.tipWorld.x - keyX) <= WHITE_KEY_PITCH * 0.27 &&
    Math.abs(ch.tipWorld.y - yStrike) <= 0.015 &&
    ch.tipWorld.z >= KEY_BACK_Z + 0.145 &&
    ch.tipWorld.z <= KEY_FRONT_Z - 0.03;
  if (!valid) {
    out.pen = 9.9;
    out.targetX = keyX;
    out.refX = ch.tipWorld.x;
    out.hasBothWalls = false;
    return out;
  }
  measureBlackKeySidePen(ch.tipWorld.x, ch.tipWorld.y, ch.tipWorld.z, rX, FINGER_TIP_SKIN_RADIUS[finger] * 0.85, rZ, _kSidePen);
  const pT = _kSidePen.pen, tX = _kSidePen.targetX, bW = _kSidePen.hasBothWalls;
  measureBlackKeySidePen(ch.j2World.x, ch.j2World.y, ch.j2World.z, rX, FINGER_J2_SKIN_RADIUS[finger] * 0.85, rZ * 0.85, _kSidePen);
  const p2 = _kSidePen.pen, j2X = _kSidePen.targetX, bW2 = _kSidePen.hasBothWalls;
  measureBlackKeySidePen(ch.j1World.x, ch.j1World.y, ch.j1World.z, rX * 1.1, FINGER_J1_SKIN_RADIUS[finger] * 0.85, rZ * 0.85, _kSidePen);
  const p1 = _kSidePen.pen;
  out.pen = pT >= p2 && pT >= p1 ? pT : p2 >= p1 ? p2 : p1;
  out.targetX = p2 > pT && p2 >= p1 ? j2X : pT >= p1 ? tX : _kSidePen.targetX;
  out.refX = p2 > pT && p2 >= p1 ? ch.j2World.x : pT >= p1 ? ch.tipWorld.x : ch.j1World.x;
  out.hasBothWalls = bW || bW2;
  return out;
}

/**
 * Fast zero-allocation world-chain solver directly from a corridor box (used in TrajectoryPlanner
 * two-hand collision projection inside `buildPlan()`).
 */
export function populateCorridorWorldChains(
  hand: Hand,
  box: HandCorridorBox,
  outChains: FingerWorldChain[],
): void {
  const sign: 1 | -1 = hand === 'right' ? 1 : -1;
  const specs = DEFAULT_HAND_FINGER_SPECS[hand];
  _kPalm.x = box.preferredX;
  _kPalm.y = box.preferredY;
  _kPalm.z = box.preferredZ;
  const spreadX = box.preferredSpreadX;
  const invScaleX = 1 / (HAND_SCALE * spreadX);
  eulerYXZToQuat(box.preferredPitch, box.preferredYaw, box.preferredRoll, _kQuat);
  invertUnitQuat(_kQuat, _kInvQuat);

  for (let f = 1; f <= 5; f++) _kNoteByFinger[f] = null;
  for (let i = 0; i < box.activeNotes.length; i++) {
    const n = box.activeNotes[i];
    if (n.finger >= 1 && n.finger <= 5) _kNoteByFinger[n.finger] = n;
  }

  for (let fi = 0; fi < 5; fi++) {
    const f = (fi + 1) as FingerNumber;
    const ch = outChains[fi];
    const spec = specs[f];
    const note = _kNoteByFinger[f];
    if (note) {
      const kSpec = getCachedKeySpecPure(note.midi);
      const strikeY = (kSpec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) - 0.085 + ACTIVE_TIP_Y_PAD[f];
      const strikeZ = kSpec.isBlack
        ? f === 1 ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.07 : KEY_BACK_Z + BLACK_KEY_DEPTH * 0.52
        : KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
      ch.isActive = true;
      ch.lastActiveMidi = note.midi;
      ch.lastKeyX = kSpec.x;
      ch.lastKeyZ = strikeZ;
      ch.lastStrikeY = strikeY - ACTIVE_TIP_Y_PAD[f];
      ch.lastIsBlack = kSpec.isBlack;
      solveCorridorFingerAtWorld(specs, outChains, _kPalm, _kQuat, _kInvQuat, spreadX, invScaleX, sign, fi, kSpec.x, strikeY, strikeZ, true);
    } else {
      const rc = REST_CURVE_LOCAL[f];
      _kTargetAligned.x = spec.j0Aligned.x + rc.dx * -sign;
      _kTargetAligned.y = spec.j0Aligned.y + rc.dy;
      _kTargetAligned.z = spec.j0Aligned.z + rc.dz;
      ch.isActive = false;
      ch.lastActiveMidi = null;
      solveFingerIK3Joint(spec, _kTargetAligned, false, sign, undefined, _kSolved);
      writeChainWorldFromSolved(spec, _kPalm, _kQuat, spreadX, ch);
    }
  }
}

/**
 * Full pure-TS 3D analytical corridor/pose evaluator with reach-safe palm Z/Y adjustment,
 * white-key black-alley refinement, and idle/active 3D self-capsule clearance (used by
 * `FingeringEngine` closed-loop IK verification).
 */
export function solveWorldChainsFromCorridor(
  hand: Hand,
  box: HandCorridorBox | undefined,
  pose: HandPose | undefined,
  outChains: FingerWorldChain[],
  outPalm: Vec3Like,
  outRot: EulerYXZLike,
): { spreadX: number; activeNotes: readonly PlannedNote[] } {
  const sign: 1 | -1 = hand === 'right' ? 1 : -1;
  if (!box && !pose) {
    outPalm.x = hand === 'right' ? 12 : -12;
    outPalm.y = WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET;
    outPalm.z = KEY_FRONT_Z + PALM_BASE_Z_OFFSET;
    outRot.pitch = PALM_BASE_PITCH;
    outRot.yaw = 0;
    outRot.roll = -sign * PALM_BASE_ROLL;
    for (let fi = 0; fi < 5; fi++) outChains[fi].isActive = false;
    return { spreadX: 1, activeNotes: [] };
  }

  const activeNotes = box ? box.activeNotes : (pose?.notes ?? []);
  let palmY = box ? box.preferredY : Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET);
  let palmZ = box ? box.preferredZ : KEY_FRONT_Z + PALM_BASE_Z_OFFSET + (pose?.blackShift ?? 0);
  const spreadX = box ? box.preferredSpreadX : (pose?.spread ?? 1);
  const pitch = box ? box.preferredPitch : PALM_BASE_PITCH;
  const yaw = box ? box.preferredYaw : 0;
  const roll = box ? box.preferredRoll : -sign * PALM_BASE_ROLL;

  eulerYXZToQuat(pitch, yaw, roll, _kQuat);
  invertUnitQuat(_kQuat, _kInvQuat);
  const invScaleX = 1 / (HAND_SCALE * spreadX);
  for (let f = 1; f <= 5; f++) _kNoteByFinger[f] = null;
  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i];
    if (n.finger >= 1 && n.finger <= 5) _kNoteByFinger[n.finger] = n;
  }

  const specs = DEFAULT_HAND_FINGER_SPECS[hand];
  let anyWhiteActive = false;
  let anyBlackActive = false;
  for (let fi = 0; fi < 5; fi++) {
    const an = _kNoteByFinger[fi + 1];
    if (!an) continue;
    if (getCachedKeySpecPure(an.midi).isBlack) anyBlackActive = true;
    else anyWhiteActive = true;
  }

  outPalm.x = box ? box.preferredX : (pose?.x ?? (hand === 'right' ? 0.55 : -1.4));
  outPalm.y = palmY;
  outPalm.z = palmZ;
  let needFwdZ = 0;
  let needBackZ = 0;
  for (let fi = 0; fi < 5; fi++) {
    const f = (fi + 1) as FingerNumber;
    const an = _kNoteByFinger[f];
    if (!an) continue;
    const spec = specs[f];
    const kSpec = getCachedKeySpecPure(an.midi);
    const isB = kSpec.isBlack;
    const zStrike = strikeZForFingerPure(f, isB, anyWhiteActive);
    const xStrike = kSpec.x + (isB ? 0 : getWhiteKeySlotOffsetX(an.midi, zStrike));
    const yStrike = getActivePadTargetY(an.midi, f);
    _kActiveIsB[fi] = isB ? 1 : 0;
    _kActiveKeyX[fi] = kSpec.x;
    _kActiveX[fi] = xStrike;
    _kActiveY[fi] = yStrike;
    _kActiveZ[fi] = zStrike;
    localAlignedToWorld(spec.j0Aligned, outPalm, _kQuat, spreadX, outChains[fi].j0World);
    const j0W = outChains[fi].j0World;
    const totalScene = (spec.lengths[0] + spec.lengths[1] + spec.lengths[2]) * HAND_SCALE;
    const dy = yStrike - j0W.y;
    const dx = xStrike - j0W.x;
    const dz = zStrike - j0W.z;
    const maxHorizSq = Math.max(0.04, (totalScene * 0.99) ** 2 - dy * dy);
    if (dx * dx + dz * dz >= maxHorizSq) {
      const reqFwd = Math.max(0, j0W.z - zStrike - Math.sqrt(Math.max(1e-4, maxHorizSq * 0.98 - dx * dx)));
      if (reqFwd > needFwdZ) needFwdZ = reqFwd;
    }
    const minR = totalScene * (f === 1 ? 0.72 : 0.64);
    const minDzReach = Math.max(isB ? 0.30 : 0.24, Math.sqrt(Math.max(0.04, minR * minR - dy * dy)));
    const reqBack = Math.max(0, (isB ? KEY_BACK_Z + 0.13 : KEY_BACK_Z + 0.24) + minDzReach - j0W.z);
    if (reqBack > needBackZ) needBackZ = reqBack;
  }

  const palmZChanged = needFwdZ > 0 || needBackZ > needFwdZ;
  if (needFwdZ > 0) palmZ -= needFwdZ;
  if (needBackZ > needFwdZ) palmZ += needBackZ - needFwdZ;
  outPalm.z = palmZ;

  let maxSafeY = Infinity;
  for (let fi = 0; fi < 5; fi++) {
    const f = (fi + 1) as FingerNumber;
    if (!_kNoteByFinger[f]) continue;
    const spec = specs[f];
    if (palmZChanged) localAlignedToWorld(spec.j0Aligned, outPalm, _kQuat, spreadX, outChains[fi].j0World);
    const j0W = outChains[fi].j0World;
    const maxR = (spec.lengths[0] + spec.lengths[1] + spec.lengths[2]) * HAND_SCALE * 0.992;
    const horizSq = (_kActiveX[fi] - j0W.x) ** 2 + (_kActiveZ[fi] - j0W.z) ** 2;
    if (horizSq < maxR * maxR) {
      const capY = _kActiveY[fi] + Math.sqrt(maxR * maxR - horizSq) - spec.j0Aligned.y * HAND_SCALE;
      if (capY < maxSafeY) maxSafeY = capY;
    }
  }
  if (Number.isFinite(maxSafeY)) {
    palmY = Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, Math.min(palmY, maxSafeY));
    outPalm.y = palmY;
  }
  outRot.pitch = pitch;
  outRot.yaw = yaw;
  outRot.roll = roll;

  const solveF = (fi: number, tx: number, ty: number, tz: number, active: boolean, maxSplay?: number) =>
    solveCorridorFingerAtWorld(specs, outChains, outPalm, _kQuat, _kInvQuat, spreadX, invScaleX, sign, fi, tx, ty, tz, active, maxSplay);

  for (let fi = 0; fi < 5; fi++) {
    const f = (fi + 1) as FingerNumber;
    const ch = outChains[fi];
    const spec = specs[f];
    const an = _kNoteByFinger[f];
    if (an) {
      const isBlackKey = _kActiveIsB[fi] !== 0;
      const keyX = _kActiveKeyX[fi];
      const xStrike = _kActiveX[fi];
      const yStrike = _kActiveY[fi];
      const zStrike = _kActiveZ[fi];
      solveF(fi, xStrike, yStrike, zStrike, true);
      if (isBlackKey && anyWhiteActive && ch.tipWorld.z > BLACK_KEY_FRONT_Z - 0.01) {
        solveF(fi, xStrike, yStrike, BLACK_KEY_FRONT_Z - 0.035, true);
      }
      ch.isActive = true;
      ch.lastActiveMidi = an.midi;
      ch.lastKeyX = keyX;
      ch.lastKeyZ = ch.tipWorld.z;
      ch.lastStrikeY = yStrike - FINGER_TIP_SKIN_RADIUS[f];
      ch.lastIsBlack = isBlackKey;

      if (!isBlackKey) {
        const rX = SIDE_CLIP_RX[f], rZ = SIDE_CLIP_RZ[f];
        let cur = measureAlleySidePenInto(ch, f, keyX, yStrike, rX, rZ);
        if (cur.pen > 0.0114) {
          let bestPen = cur.pen, bestX = xStrike, bestZ = zStrike;
          const maxShift = WHITE_KEY_PITCH * 0.25, maxFwdZ = KEY_FRONT_Z - 0.05;
          const tryCandidate = (xTry: number, zTry: number): AlleySidePenMeasurement => {
            solveF(fi, xTry, yStrike, zTry, true);
            const m = measureAlleySidePenInto(ch, f, keyX, yStrike, rX, rZ);
            if (m.pen < bestPen) { bestPen = m.pen; bestX = xTry; bestZ = zTry; }
            return m;
          };
          _kZCands[0] = BLACK_KEY_FRONT_Z + rZ + 0.015;
          _kZCands[1] = BLACK_KEY_FRONT_Z + rZ + 0.06;
          _kZCands[2] = WHITE_APRON_MIN_Z + 0.05;
          _kZCands[3] = zStrike;
          _kZCands[4] = Math.min(maxFwdZ, zStrike + 0.08);
          _kZCands[5] = Math.min(maxFwdZ, zStrike + 0.16);
          _kZCands[6] = Math.min(maxFwdZ, zStrike + 0.26);
          _kZCands[7] = Math.min(maxFwdZ, zStrike + 0.36);
          _kZCands[8] = Math.max(KEY_BACK_Z + 0.24, zStrike - 0.05);
          _kZCands[9] = Math.max(KEY_BACK_Z + 0.24, zStrike - 0.14);
          _kZCands[10] = Math.max(KEY_BACK_Z + 0.24, zStrike - 0.24);
          for (let zi = 0; zi < 11 && bestPen > 0.0114; zi++) {
            const zTry = _kZCands[zi];
            let xTry = xStrike;
            cur = tryCandidate(xTry, zTry);
            if (bestPen <= 0.0114 || cur.pen > 5.0) continue;
            for (let sub = 0; sub < 5 && bestPen > 0.0114; sub++) {
              const errX = cur.targetX - cur.refX;
              if (Math.abs(errX) < 1e-4) break;
              xTry = clampNumber(xTry + errX, keyX - maxShift, keyX + maxShift);
              cur = tryCandidate(xTry, zTry);
              if (cur.pen > 5.0) break;
            }
          }
          if (bestPen > 0.0114) {
            for (let zi = 0, zLim = box ? 5 : 3; zi < zLim && bestPen > 0.0114; zi++) {
              for (let fi2 = 0; fi2 < ALLEY_FRACS_4.length && bestPen > 0.0114; fi2++) {
                tryCandidate(keyX + ALLEY_FRACS_4[fi2] * maxShift, _kZCands[zi]);
              }
            }
          }
          if (bestPen > 0.0114 && !anyBlackActive) {
            const savedPalmZ = outPalm.z, zApron = BLACK_KEY_FRONT_Z + rZ + 0.035;
            for (let dzi = 0; dzi < ALLEY_DZ_PALM_CANDS.length && bestPen > 0.0114; dzi++) {
              outPalm.z = Math.min(KEY_FRONT_Z + PALM_BASE_Z_OFFSET + 0.12, savedPalmZ + ALLEY_DZ_PALM_CANDS[dzi]);
              for (let fi2 = 0; fi2 < ALLEY_FRACS_3.length && bestPen > 0.0114; fi2++) {
                tryCandidate(keyX + ALLEY_FRACS_3[fi2] * maxShift, zApron);
              }
            }
            if (bestPen > 0.0114) outPalm.z = savedPalmZ;
          }
          solveF(fi, bestX, yStrike, bestZ, true);
          ch.lastKeyZ = ch.tipWorld.z;
        }
      }
    } else {
      const curve = idleFingerCurve(f, activeNotes);
      _kTargetAligned.x = spec.j0Aligned.x + curve.dx * -sign;
      _kTargetAligned.y = spec.j0Aligned.y + curve.dy;
      _kTargetAligned.z = spec.j0Aligned.z + curve.dz;
      solveFingerIK3Joint(spec, _kTargetAligned, false, sign, undefined, _kSolved);
      writeChainWorldFromSolved(spec, outPalm, _kQuat, spreadX, ch);
      ch.isActive = false;
      ch.lastActiveMidi = null;
    }
  }

  for (let fi = 0; fi < 5; fi++) {
    const ch = outChains[fi];
    if (ch.isActive) continue;
    const f = ch.finger;
    let loBound = -Infinity, hiBound = Infinity;
    for (let k = fi - 1; k >= 0; k--) {
      if (outChains[k].isActive) {
        const bx = outChains[k].tipWorld.x + sign * MIN_ADJ_TIP_GAP_X;
        if (sign === 1) { if (bx > loBound) loBound = bx; } else if (bx < hiBound) hiBound = bx;
        break;
      }
    }
    for (let k = fi + 1; k < 5; k++) {
      if (outChains[k].isActive) {
        const bx = outChains[k].tipWorld.x - sign * MIN_ADJ_TIP_GAP_X;
        if (sign === 1) { if (bx < hiBound) hiBound = bx; } else if (bx > loBound) loBound = bx;
        break;
      }
    }
    let clampedX = ch.tipWorld.x;
    if (loBound <= hiBound) clampedX = clampNumber(clampedX, loBound, hiBound);
    else if (Number.isFinite(loBound) && Number.isFinite(hiBound)) clampedX = 0.5 * (loBound + hiBound);
    let liftY = ch.tipWorld.y;
    if (f !== 1) {
      for (let k = 0; k < 5; k++) {
        if (k === fi || !outChains[k].isActive) continue;
        if (Math.abs(clampedX - outChains[k].tipWorld.x) < 0.28) {
          const minLift = Math.max(outChains[k].tipWorld.y, outChains[k].j2World.y) + 0.19;
          if (minLift > liftY) liftY = minLift;
        }
      }
    }
    if (f === 1 || Math.abs(clampedX - ch.tipWorld.x) > 1e-4 || Math.abs(liftY - ch.tipWorld.y) > 1e-4) {
      solveF(fi, clampedX, liftY, ch.tipWorld.z, false, f === 1 ? Math.min(ACTIVE_MAX_SPLAY_RAD[f], 0.5585) : ACTIVE_MAX_SPLAY_RAD[f]);
    }
    for (let raised = 0; raised < 6; raised++) {
      let maxPen = 0, worstK = -1;
      for (let k = 0; k < 5; k++) {
        if (k === fi || !outChains[k].isActive) continue;
        const pen = maxFingerPairCapsulePen(ch, outChains[k], Math.abs(k - fi) === 1);
        if (pen > maxPen) { maxPen = pen; worstK = k; }
      }
      if (maxPen <= 0.004) break;
      const outDir = worstK >= 0 && fi < worstK ? -sign : sign;
      solveF(fi, ch.tipWorld.x + outDir * 0.06, ch.tipWorld.y + maxPen + 0.08, ch.tipWorld.z - 0.04, false, ACTIVE_MAX_SPLAY_RAD[f]);
    }
    const sT = getKeySurfaceHeightAt(ch.tipWorld.x, ch.tipWorld.z, 0.08, 0.08);
    if (sT > 0) ch.tipWorld.y = Math.max(ch.tipWorld.y, sT + FINGER_TIP_SKIN_RADIUS[f] + IDLE_HOVER_MARGIN);
    const s2 = getKeySurfaceHeightAt(ch.j2World.x, ch.j2World.z, 0.07, 0.07);
    if (s2 > 0) ch.j2World.y = Math.max(ch.j2World.y, s2 + FINGER_J2_SKIN_RADIUS[f] + 0.018);
    const s1 = getKeySurfaceHeightAt(ch.j1World.x, ch.j1World.z, 0.07, 0.07);
    if (s1 > 0) ch.j1World.y = Math.max(ch.j1World.y, s1 + FINGER_J1_SKIN_RADIUS[f] + 0.018);
  }

  for (let fi = 1; fi < 5; fi++) {
    const prevC = outChains[fi - 1], curC = outChains[fi];
    if (prevC.isActive && curC.isActive) continue;
    const minGap = !prevC.isActive && !curC.isActive ? MIN_ADJ_TIP_GAP_X * 1.15 : MIN_ADJ_TIP_GAP_X;
    if ((curC.tipWorld.x - prevC.tipWorld.x) * sign >= minGap) continue;
    if (!curC.isActive) {
      solveF(fi, prevC.tipWorld.x + sign * minGap, Math.max(curC.tipWorld.y, prevC.tipWorld.y + (!prevC.isActive ? 0.06 : 0.14)), curC.tipWorld.z, false, ACTIVE_MAX_SPLAY_RAD[curC.finger]);
    } else if (!prevC.isActive) {
      solveF(fi - 1, curC.tipWorld.x - sign * minGap, Math.max(prevC.tipWorld.y, curC.tipWorld.y + 0.14), prevC.tipWorld.z, false, ACTIVE_MAX_SPLAY_RAD[prevC.finger]);
    }
  }

  return { spreadX, activeNotes };
}

/**
 * Pure-TS feasible palm X interval where every active finger stays inside its anatomical splay cone.
 * Shared by `TrajectoryPlanner` (precomputed tan LUT fast path) and `HandRenderer3D` (`zBias` & custom specs).
 */
export function computePureSplayConeInterval(
  hand: Hand,
  activeNotes: readonly Pick<NoteEvent, 'midi' | 'finger'>[],
  spreadX: number,
  yaw: number,
  palmZ: number,
  palmY: number,
  out: SplayConeBounds = { loX: 0, hiX: 0 },
  zBias = 0,
  thumbBackMargin = 0.015,
  fingerSpecs?: Readonly<Record<FingerNumber, FingerKinematicsSpec>>,
): SplayConeBounds {
  const specs = fingerSpecs ?? DEFAULT_HAND_FINGER_SPECS[hand];
  const useLut = fingerSpecs === undefined;
  let loX = -Infinity;
  let hiX = Infinity;
  const cosY = yaw === 0 ? 1 : Math.cos(yaw);
  const sinY = yaw === 0 ? 0 : Math.sin(yaw);
  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i];
    const f = n.finger;
    const fSpec = specs[f];
    if (!fSpec) continue;
    const kSpec = getCachedKeySpecPure(n.midi);
    const thumbCanGoDeep = isDeepThumbWhitePitchClass(n.midi);
    const strikeY =
      (kSpec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) - 0.06 + ACTIVE_TIP_Y_PAD[f];
    const keyFrontLim = kSpec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.055 : KEY_FRONT_Z - 0.05;
    const keyBackLim = kSpec.isBlack
      ? KEY_BACK_Z + 0.08
      : f === 1 && !thumbCanGoDeep
        ? BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + thumbBackMargin
        : KEY_BACK_Z + 0.24;
    const strikeZ = kSpec.isBlack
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
    const j0xW = fSpec.j0Aligned.x * HAND_SCALE * spreadX;
    const j0yW = fSpec.j0Aligned.y * HAND_SCALE;
    const j0zW = fSpec.j0Aligned.z * HAND_SCALE;
    const totalScene = (fSpec.lengths[0] + fSpec.lengths[1] + fSpec.lengths[2]) * HAND_SCALE;
    const dy = strikeY - (palmY + j0yW);
    const maxHoriz = Math.sqrt(Math.max(0.06, totalScene * 0.94 * (totalScene * 0.94) - dy * dy));
    const j0zWorld = palmZ + j0zW * cosY - j0xW * sinY;
    const dzFront = Math.max(0.20, j0zWorld - keyFrontLim);
    const dzBack = Math.max(0.26, j0zWorld - keyBackLim);
    const dzNominal = clampNumber(j0zWorld - strikeZ, dzFront, Math.min(dzBack, maxHoriz * 0.94));
    const dzForLen = Math.min(dzNominal, maxHoriz * 0.90);
    const maxLatLen = Math.sqrt(Math.max(0.04, maxHoriz * maxHoriz - dzForLen * dzForLen));
    let tanLo: number;
    let tanHi: number;
    if (useLut) {
      const idx = f * 2 + (kSpec.isBlack ? 1 : 0);
      tanLo = SPLAY_TAN_LO[hand][idx];
      tanHi = SPLAY_TAN_HI[hand][idx];
    } else {
      const cap = ACTIVE_MAX_SPLAY_RAD[f] - (kSpec.isBlack ? 0.025 : 0.042);
      tanLo = Math.tan(Math.max(-1.26, fSpec.restYaw - cap));
      tanHi = Math.tan(Math.min(1.26, fSpec.restYaw + cap));
    }
    const minDx = Math.max(-maxLatLen, dzNominal * tanLo) * spreadX;
    const maxDx = Math.min(maxLatLen, dzNominal * tanHi) * spreadX;
    const localZ = j0zW - dzNominal;
    const relMinX = (j0xW + minDx) * cosY + localZ * sinY;
    const relMaxX = (j0xW + maxDx) * cosY + localZ * sinY;
    const loN = kSpec.x - Math.max(relMinX, relMaxX);
    const hiN = kSpec.x - Math.min(relMinX, relMaxX);
    if (loN > loX) loX = loN;
    if (hiN < hiX) hiX = hiN;
  }
  out.loX = loX;
  out.hiX = hiX;
  return out;
}

/**
 * Searches minimal palm spread & wrist yaw yielding a non-empty splay-cone interval for `activeNotes`.
 */
export function searchActiveYawCone(
  hand: Hand,
  activeNotes: readonly Pick<NoteEvent, 'midi' | 'finger'>[],
  initSpreadX: number,
  preferredZ: number,
  preferredY: number,
  out: SplayConeSearchResult = { loX: 0, hiX: 0, spreadX: initSpreadX, yaw: 0 },
  zBias = 0,
  thumbBackMargin = 0.015,
): SplayConeSearchResult {
  let spreadX = initSpreadX;
  let prefYaw = 0;
  computePureSplayConeInterval(hand, activeNotes, spreadX, prefYaw, preferredZ, preferredY, _kConeTmp, zBias, thumbBackMargin);
  let coneLo = _kConeTmp.loX;
  let coneHi = _kConeTmp.hiX;
  if (coneLo > coneHi && spreadX < MAX_PALM_SPREAD_X) {
    computePureSplayConeInterval(hand, activeNotes, MAX_PALM_SPREAD_X, prefYaw, preferredZ, preferredY, _kConeTmp, zBias, thumbBackMargin);
    if (_kConeTmp.loX - _kConeTmp.hiX < coneLo - coneHi) {
      spreadX = MAX_PALM_SPREAD_X;
      coneLo = _kConeTmp.loX;
      coneHi = _kConeTmp.hiX;
    }
  }
  if (coneLo > coneHi && activeNotes.length >= 2) {
    let bestGap = coneLo - coneHi;
    let bestYaw = prefYaw;
    let bestLo = coneLo;
    let bestHi = coneHi;
    for (let k = -12; k <= 12; k++) {
      const candYaw = k * 0.02;
      computePureSplayConeInterval(hand, activeNotes, spreadX, candYaw, preferredZ, preferredY, _kConeTmp, zBias, thumbBackMargin);
      const gap = Math.max(0, _kConeTmp.loX - _kConeTmp.hiX);
      if (
        gap < bestGap - 1e-4 ||
        (gap <= 1e-4 && bestGap <= 1e-4 && Math.abs(candYaw) < Math.abs(bestYaw))
      ) {
        bestGap = gap;
        bestYaw = candYaw;
        bestLo = _kConeTmp.loX;
        bestHi = _kConeTmp.hiX;
      }
    }
    if (bestGap <= 1e-4 && Math.abs(bestYaw) > 1e-4) {
      let loY = 0;
      let hiY = bestYaw;
      for (let b = 0; b < 6; b++) {
        const midY = 0.5 * (loY + hiY);
        computePureSplayConeInterval(hand, activeNotes, spreadX, midY, preferredZ, preferredY, _kConeTmp, zBias, thumbBackMargin);
        if (_kConeTmp.loX <= _kConeTmp.hiX) {
          hiY = midY;
          bestYaw = midY;
          bestLo = _kConeTmp.loX;
          bestHi = _kConeTmp.hiX;
        } else {
          loY = midY;
        }
      }
    }
    prefYaw = bestYaw;
    coneLo = bestLo;
    coneHi = bestHi;
  }
  out.loX = coneLo;
  out.hiX = coneHi;
  out.spreadX = spreadX;
  out.yaw = prefYaw;
  return out;
}

/**
 * Computes maximum safe palm Y elevation so every active finger reaches its key pad without floating.
 * Shared by `TrajectoryPlanner` (`reachFactor = 0.965, defaultCapOffset = 1.15`) and `HandRenderer3D` (`0.98, 1.38`).
 */
export function computeSafeActiveYMax(
  hand: Hand,
  activeNotes: readonly Pick<NoteEvent, 'midi' | 'finger'>[],
  palmX: number,
  palmZ: number,
  spreadX: number,
  yaw = 0,
  zBias = 0,
  reachFactor = 0.965,
  defaultCapOffset = 1.15,
  fingerSpecs?: Readonly<Record<FingerNumber, FingerKinematicsSpec>>,
): number {
  const floorY = WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET;
  if (activeNotes.length === 0) return WHITE_KEY_TOP_Y + defaultCapOffset;
  const specs = fingerSpecs ?? DEFAULT_HAND_FINGER_SPECS[hand];
  let cap = WHITE_KEY_TOP_Y + defaultCapOffset;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i];
    const f = n.finger;
    const fSpec = specs[f];
    if (!fSpec) continue;
    const kSpec = getCachedKeySpecPure(n.midi);
    const thumbCanGoDeep = isDeepThumbWhitePitchClass(n.midi);
    const j0x = palmX + fSpec.j0Aligned.x * HAND_SCALE * spreadX * cosY + fSpec.j0Aligned.z * HAND_SCALE * sinY;
    const j0z = palmZ - fSpec.j0Aligned.x * HAND_SCALE * spreadX * sinY + fSpec.j0Aligned.z * HAND_SCALE * cosY;
    const keyFrontLim = kSpec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.075 : KEY_FRONT_Z - 0.05;
    const keyBackLim = kSpec.isBlack
      ? KEY_BACK_Z + 0.13
      : f === 1 && !thumbCanGoDeep
        ? BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.055
        : KEY_BACK_Z + 0.24;
    const nominalZ = kSpec.isBlack
      ? f === 1
        ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.07
        : KEY_BACK_Z + BLACK_KEY_DEPTH * 0.52
      : KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
    const estTipZ =
      zBias < 0
        ? Math.max(keyBackLim, Math.min(keyFrontLim, j0z - 0.48))
        : zBias > 0
          ? Math.max(keyBackLim, Math.min(keyFrontLim, keyFrontLim - 0.04))
          : clampNumber(nominalZ, keyBackLim, keyFrontLim);
    const dWx = kSpec.x - j0x;
    const dWz = estTipZ - j0z;
    const dx = (dWx * cosY - dWz * sinY) / spreadX;
    const dz = dWx * sinY + dWz * cosY;
    const horizSq = dx * dx + dz * dz;
    const totalScene = (fSpec.lengths[0] + fSpec.lengths[1] + fSpec.lengths[2]) * HAND_SCALE;
    const maxR = totalScene * reachFactor;
    const strikeY = (kSpec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) - 0.085 + ACTIVE_TIP_Y_PAD[f];
    const minCapFloor = floorY + (kSpec.isBlack ? 0.062 : 0);
    if (horizSq >= maxR * maxR - 0.01) {
      cap = Math.min(cap, minCapFloor);
    } else {
      const allowDy = Math.sqrt(maxR * maxR - horizSq);
      const capY = Math.max(minCapFloor, strikeY + allowDy - fSpec.j0Aligned.y * HAND_SCALE);
      if (capY < cap) cap = capY;
    }
  }
  return Math.max(floorY, cap);
}

/**
 * Pure-TS allowed palm Z interval `[minZ, maxZ]` matching `HandRenderer3D`'s min/max reach & splay Z bounds.
 */
export function computeAllowedPalmZRange(
  hand: Hand,
  activeNotes: readonly Pick<NoteEvent, 'midi' | 'finger'>[],
  palmX: number,
  palmY: number,
  palmZ: number,
  spreadX: number,
  yaw: number,
  reachOnly = false,
  out: PalmZRangeResult = { minZ: KEY_BACK_Z + 0.85, maxZ: Infinity },
  fingerSpecs?: Readonly<Record<FingerNumber, FingerKinematicsSpec>>,
): PalmZRangeResult {
  let minZ = KEY_BACK_Z + 0.85;
  let maxZ = Infinity;
  if (activeNotes.length === 0) {
    out.minZ = minZ;
    out.maxZ = maxZ;
    return out;
  }
  const specs = fingerSpecs ?? DEFAULT_HAND_FINGER_SPECS[hand];
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i];
    const f = n.finger;
    const fSpec = specs[f];
    if (!fSpec) continue;
    const kSpec = getCachedKeySpecPure(n.midi);
    const thumbCanGoDeep = isDeepThumbWhitePitchClass(n.midi);
    const keyFrontLim = kSpec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.065 : KEY_FRONT_Z - 0.055;
    const keyBackLim = kSpec.isBlack
      ? KEY_BACK_Z + 0.13
      : f === 1 && !thumbCanGoDeep
        ? BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.055
        : KEY_BACK_Z + 0.24;
    const strikeY = (kSpec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) - 0.06 + ACTIVE_TIP_Y_PAD[f];
    const j0xLocal = fSpec.j0Aligned.x * HAND_SCALE * spreadX;
    const j0zLocal = fSpec.j0Aligned.z * HAND_SCALE;
    const j0xW = palmX + j0xLocal * cosY + j0zLocal * sinY;
    const j0zRot = j0zLocal * cosY - j0xLocal * sinY;
    const j0zW = palmZ + j0zRot;
    const dy = strikeY - (palmY + fSpec.j0Aligned.y * HAND_SCALE);
    const totalScene = (fSpec.lengths[0] + fSpec.lengths[1] + fSpec.lengths[2]) * HAND_SCALE;

    // Max Z bound
    const dWx = kSpec.x - j0xW;
    const dWz = keyFrontLim - j0zW;
    const dxMax = (dWx * cosY - dWz * sinY) / spreadX;
    const maxR = totalScene * 0.98;
    const maxDz = Math.sqrt(Math.max(0.04, maxR * maxR - dxMax * dxMax - dy * dy));
    const allowedZ = keyFrontLim - j0zRot + maxDz;
    if (allowedZ < maxZ) maxZ = allowedZ;

    // Min Z bound
    const minR = totalScene * (fSpec.isThumb ? 0.80 : 0.72);
    const minDzHard = kSpec.isBlack ? 0.36 : 0.28;
    const minDzReach = Math.max(minDzHard, Math.sqrt(Math.max(0.04, minR * minR - dy * dy)));
    let needDz = minDzReach;
    if (!reachOnly) {
      const dxLocal = ((kSpec.x - j0xW) * cosY) / spreadX;
      const splayCap = ACTIVE_MAX_SPLAY_RAD[f] - 0.025;
      const yawLo = Math.max(-1.24, fSpec.restYaw - splayCap);
      const yawHi = Math.min(1.24, fSpec.restYaw + splayCap);
      let minDzSplay = 0;
      if (dxLocal > 0.015 && yawHi > 0.06) {
        minDzSplay = dxLocal / Math.tan(yawHi);
      } else if (dxLocal < -0.015 && yawLo < -0.06) {
        minDzSplay = -dxLocal / Math.tan(-yawLo);
      }
      const maxDzCap = Math.sqrt(Math.max(0.04, totalScene * 0.88 * (totalScene * 0.88) - dy * dy));
      needDz = Math.max(minDzReach, Math.min(maxDzCap, minDzSplay));
    }
    const floorZ = keyBackLim - j0zRot + needDz;
    if (floorZ > minZ) minZ = floorZ;
  }
  out.minZ = minZ;
  out.maxZ = maxZ;
  return out;
}
