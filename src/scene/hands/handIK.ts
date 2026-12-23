import type { FingerNumber, Hand } from '../../types/piano';
import {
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
  FINGER_FOOTPRINT_RX,
  FINGER_FOOTPRINT_RZ,
  FINGER_J1_SKIN_RADIUS,
  FINGER_J2_SKIN_RADIUS,
  FINGER_TIP_SKIN_RADIUS,
  HAND_SCALE,
  IDLE_MAX_SPLAY_RAD,
  INV_HAND_SCALE,
  KEY_MAX_X,
  KEY_MIN_X,
  PALM_COLLISION_SPHERES,
  PALM_UNDERSIDE_POINTS,
  PHALANX_CAPSULE_R,
  SIDE_CLIP_RX,
  SIDE_CLIP_RZ,
  WHITE_BLACK_SLOT_OFFSET_X,
  getCachedKeySpecPure,
} from './handConstants';
import type {
  BlackKeySidePenResult,
  FingerBoneSpec,
  FingerIKSolveResult,
  FingerWorldChain,
  IKDefectReport,
  IKVerificationResult,
  PlannedNote,
  QuatLike,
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

export function localAlignedToWorld(
  local: Vec3Like,
  palmCenter: Vec3Like,
  palmQuat: QuatLike,
  spreadX: number,
  out?: Vec3Like,
): Vec3Like {
  const res = out ?? { x: 0, y: 0, z: 0 };
  const scaled: Vec3Like = {
    x: local.x * HAND_SCALE * spreadX,
    y: local.y * HAND_SCALE,
    z: local.z * HAND_SCALE,
  };
  rotateVecByQuat(scaled, palmQuat, res);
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
  const rel: Vec3Like = {
    x: world.x - palmCenter.x,
    y: world.y - palmCenter.y,
    z: world.z - palmCenter.z,
  };
  rotateVecByQuat(rel, invPalmQuat, res);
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

export function checkBlackKeySideClip(
  tipWorld: Vec3Like,
  j2World: Vec3Like,
  j1World: Vec3Like,
  finger: FingerNumber,
): number {
  const rX = SIDE_CLIP_RX[finger];
  const rZ = SIDE_CLIP_RZ[finger];
  const hitT = measureBlackKeySidePen(tipWorld.x, tipWorld.y, tipWorld.z, rX, FINGER_TIP_SKIN_RADIUS[finger] * 0.85, rZ);
  const hit2 = measureBlackKeySidePen(j2World.x, j2World.y, j2World.z, rX, FINGER_J2_SKIN_RADIUS[finger] * 0.85, rZ * 0.85);
  const hit1 = measureBlackKeySidePen(j1World.x, j1World.y, j1World.z, rX * 1.1, FINGER_J1_SKIN_RADIUS[finger] * 0.85, rZ * 0.85);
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

  const getSeg = (ch: FingerWorldChain, s: number): [Vec3Like, Vec3Like] =>
    s === 0 ? [ch.j0World, ch.j1World] : s === 1 ? [ch.j1World, ch.j2World] : [ch.j2World, ch.tipWorld];

  for (let i = 0; i < 5; i++) {
    const cA = chains[i];
    const rA = PHALANX_CAPSULE_R[cA.finger];
    for (let j = i + 1; j < 5; j++) {
      const cB = chains[j];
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
            a0 = {
              x: a0.x + (a1.x - a0.x) * 0.45,
              y: a0.y + (a1.y - a0.y) * 0.45,
              z: a0.z + (a1.z - a0.z) * 0.45,
            };
          }
          if (adj && sB === 0) {
            b0 = {
              x: b0.x + (b1.x - b0.x) * 0.45,
              y: b0.y + (b1.y - b0.y) * 0.45,
              z: b0.z + (b1.z - b0.z) * 0.45,
            };
          }
          const pen = rA[sA] + rB[sB] - segSegDist3D(a0, a1, b0, b1);
          if (pen > worstPen) worstPen = pen;
        }
      }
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
