import * as THREE from 'three';
import type { DrumNotePlan, DrumPieceId } from '../../types/drums';
import { getStrikeTarget } from './DrumGeometry3D';

/**
 * Standard 5A American Hickory drumstick dimensions (1 unit = 1 meter):
 * - Total length: 40.6 cm (0.406 m)
 * - Fulcrum pivot (grip point) at origin: ~13.5 cm from butt end (+Z), ~27.1 cm to tip (-Z).
 */
export const STICK_LENGTH_M = 0.406;
export const STICK_BUTT_LEN_M = 0.135;
export const STICK_TIP_LEN_M = STICK_LENGTH_M - STICK_BUTT_LEN_M; // 0.271 m
export const STICK_SHAFT_RADIUS_M = 0.0072; // 14.4 mm diameter 5A shaft

/**
 * Normalizes either raw MIDI velocity (1..127) or pre-normalized velocity (0..1) into [0.04, 1.0].
 * Prevents real drum scores (which store raw MIDI integers 9..122) from clamping to 1.0.
 */
export function normalizeDrumVelocity(velocity: number): number {
  if (!Number.isFinite(velocity)) return 0.72;
  const scaled = velocity > 1 ? velocity / 127 : velocity;
  return Math.max(0.04, Math.min(1.0, scaled));
}

export interface StickPoseSnapshot {
  /** World fulcrum pivot position (exact anchor for hand matched-grip pinch). */
  fulcrumPos: THREE.Vector3;
  /** World orientation of stick (-Z points from fulcrum to tip, +Y is top of stick/hand). */
  fulcrumQuat: THREE.Quaternion;
  /** World tip position (center of teardrop bead). */
  tipPos: THREE.Vector3;
  /** Active target piece being approached/struck. */
  piece: DrumPieceId;
  /** 0 = lifted/rest, 1 = striking surface right now. */
  contact01: number;
  /** 0..1 coiled anticipation tension near top of stroke. */
  windup01?: number;
  /** 0..1 explosive downward whip snap intensity. */
  whipSnap01?: number;
  /** 0..1 elastic impact recoil intensity right after strike. */
  recoil01?: number;
  /** 0..1 effective stroke power tier for full-body coupling. */
  power01?: number;
  /** -1..1 lateral glancing cymbal sweep strength. */
  glance01?: number;
}

export interface StickEvent {
  startBeat: number;
  piece: DrumPieceId;
  stickZone: 'center' | 'edge' | 'bell' | 'rim';
  velocity: number;
  /** Optional role-aware effective power (0..1) computed from song dynamic range. */
  effectivePower?: number;
}

export interface DrumStickKinematics {
  left: StickPoseSnapshot;
  right: StickPoseSnapshot;
}

const DEFAULT_HOME_PIECE: Record<'LH' | 'RH', DrumPieceId> = {
  LH: 'snare',
  RH: 'hihat-closed',
};

const _targetResultA = { position: new THREE.Vector3(), normal: new THREE.Vector3() };
const _targetResultB = { position: new THREE.Vector3(), normal: new THREE.Vector3() };
const _vecForward = new THREE.Vector3();
const _vecRight = new THREE.Vector3();
const _vecUp = new THREE.Vector3();
const _matBasis = new THREE.Matrix4();
const _worldUp = new THREE.Vector3(0, 1, 0);

/**
 * Pure kinematic solver for one drumstick's fulcrum pose at a given beat.
 * Guarantees that at impact (`t === startBeat`), the teardrop tip center lands
 * flush on the exact strike surface target (error < 1 mm) with natural anticipation,
 * wrist-driven snap, rebound arc, and collision-free parabolic transit across drums.
 */
export function computeSingleStickPose(
  hand: 'LH' | 'RH',
  currentBeat: number,
  effectiveBpm: number,
  isPlaying: boolean,
  events: readonly StickEvent[],
  manualHit: { piece: DrumPieceId; ageSec: number; velocity: number } | null,
  out: StickPoseSnapshot,
): StickPoseSnapshot {
  const secPerBeat = 60 / Math.max(20, effectiveBpm || 120);
  const isLeft = hand === 'LH';
  // Relaxed poised drumstick angle above impact pitch (~12 deg)
  const restLiftRad = 0.21;

  // Manual live drum hit overrides resting/playback stick briefly with snappy whip rebound
  if (manualHit && manualHit.ageSec >= 0 && manualHit.ageSec < 0.28) {
    const tgt = getStrikeTarget(manualHit.piece, 'center', _targetResultA);
    const t = manualHit.ageSec;
    const hitPeak = 0.024;
    const vel = normalizeDrumVelocity(manualHit.velocity);
    const amp = 0.62 + vel * 0.85;
    const isCrash = manualHit.piece === 'crash-left' || manualHit.piece === 'crash-right';
    const crashSign = manualHit.piece === 'crash-left' ? -1 : 1;
    let liftRad: number;
    let wristRiseM: number;
    let glanceM = 0;
    let contact01: number;
    let whipSnap01 = 0;
    let recoil01 = 0;
    if (t < hitPeak) {
      const u = t / hitPeak;
      liftRad = restLiftRad * 1.45 * (1 - u * u);
      wristRiseM = 0.026 * (1 - u * u);
      contact01 = u;
      whipSnap01 = vel * Math.sin(u * Math.PI * 0.5);
    } else {
      const u = Math.min(1, (t - hitPeak) / 0.24);
      const bounce = Math.sin(u * Math.PI * 1.45) * Math.exp(-u * 3.4);
      liftRad = Math.max(0, restLiftRad * amp * (1 - Math.exp(-u * 7.5)) + Math.abs(bounce) * 0.22);
      wristRiseM = Math.max(0, (0.024 + vel * 0.032) * Math.sin(u * Math.PI) * Math.exp(-u * 2.1));
      glanceM = isCrash
        ? Math.sin(u * Math.PI) * 0.115 * crashSign
        : Math.sin(u * Math.PI) * 0.032 * (isLeft ? -1 : 1);
      contact01 = Math.max(0, 1 - u * 4.5);
      recoil01 = Math.max(0, (1 - u) * vel);
    }
    writeWristPivotStickPose(
      hand,
      tgt.position,
      tgt.normal,
      liftRad,
      wristRiseM,
      glanceM,
      0,
      manualHit.piece,
      contact01,
      0,
      whipSnap01,
      recoil01,
      vel,
      isCrash ? glanceM / 0.12 : 0,
      out,
    );
    return out;
  }

  // When paused/stopped: hold poised zero-vibration ready pose over home or last active piece
  if (!isPlaying) {
    let activePiece = DEFAULT_HOME_PIECE[hand];
    let activeZone: 'center' | 'edge' | 'bell' | 'rim' = 'center';
    for (let i = events.length - 1; i >= 0; i--) {
      if (events[i].startBeat <= currentBeat + 0.001) {
        activePiece = events[i].piece;
        activeZone = events[i].stickZone;
        break;
      }
    }
    const tgt = getStrikeTarget(activePiece, activeZone, _targetResultA);
    writeWristPivotStickPose(
      hand,
      tgt.position,
      tgt.normal,
      restLiftRad * (isLeft ? 0.72 : 0.80),
      0,
      0,
      0,
      activePiece,
      0,
      0,
      0,
      0,
      0,
      0,
      out,
    );
    return out;
  }

  // Find surrounding previous and next events for this hand
  let prev: StickEvent | null = null;
  let next: StickEvent | null = null;
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (ev.startBeat <= currentBeat) {
      prev = ev;
    } else {
      next = ev;
      break;
    }
  }

  const prevAgeSec = prev ? (currentBeat - prev.startBeat) * secPerBeat : Infinity;
  const nextEtaSec = next ? (next.startBeat - currentBeat) * secPerBeat : Infinity;

  const prevTarget = prev
    ? getStrikeTarget(prev.piece, prev.stickZone, _targetResultA)
    : getStrikeTarget(DEFAULT_HOME_PIECE[hand], 'center', _targetResultA);
  const nextTarget = next
    ? getStrikeTarget(next.piece, next.stickZone, _targetResultB)
    : prevTarget;

  const prevPower = prev ? (prev.effectivePower ?? normalizeDrumVelocity(prev.velocity)) : 0.68;
  const nextPower = next ? (next.effectivePower ?? normalizeDrumVelocity(next.velocity)) : prevPower;
  const targetIsCrash =
    Boolean(next && nextEtaSec < 0.55 && (next.piece === 'crash-left' || next.piece === 'crash-right')) ||
    Boolean(prev && prevAgeSec < 0.34 && (prev.piece === 'crash-left' || prev.piece === 'crash-right'));
  const rawPower = next && nextEtaSec < 0.55 ? nextPower : prevPower;
  const clampedPower = Math.max(0.04, Math.min(1.0, rawPower));

  // Four-tier expressive dynamic contrast driven by arm/forearm elevation + whip lag:
  // - Ghost (<= 0.42): low 1.5..2.6 cm bounce, ~8°..14° stick lift
  // - Groove (0.42..0.78): crisp 4.5..8.2 cm forearm travel, ~14°..24° lift
  // - Heavy backbeat / accent / tom (> 0.78): athletic 12.0..17.2 cm lift, high coiled stick whip
  // - Crash cymbal: elevated 8.5..12.0 cm reach with coiled shoulder pullback + wide sideways slash
  let peakLiftRad: number;
  let peakWristRiseM: number;
  let peakCoilRetractM = 0;
  if (clampedPower <= 0.42) {
    const t = clampedPower / 0.42;
    peakLiftRad = 0.14 + t * 0.10;
    peakWristRiseM = 0.015 + t * 0.011;
    peakCoilRetractM = 0;
  } else if (clampedPower <= 0.78 && !targetIsCrash) {
    const t = (clampedPower - 0.42) / 0.36;
    peakLiftRad = 0.25 + t * 0.17;
    peakWristRiseM = 0.045 + t * 0.037;
    peakCoilRetractM = t * 0.012;
  } else if (targetIsCrash) {
    const t = Math.max(0, Math.min(1, (clampedPower - 0.65) / 0.35));
    peakLiftRad = 0.54 + t * 0.24;
    peakWristRiseM = 0.085 + t * 0.035;
    peakCoilRetractM = 0.025 + t * 0.020;
  } else {
    const t = Math.max(0, Math.min(1, (clampedPower - 0.78) / 0.22));
    peakLiftRad = 0.72 + t * 0.20;
    peakWristRiseM = 0.120 + t * 0.052;
    peakCoilRetractM = 0.012 + t * 0.018;
  }

  // Exact contact window (±14 ms around strike beat clamps tip cleanly onto surface)
  const impactHalfSec = 0.014;
  if (prev && prevAgeSec <= impactHalfSec) {
    writeWristPivotStickPose(
      hand,
      prevTarget.position,
      prevTarget.normal,
      0,
      0,
      0,
      0,
      prev.piece,
      1,
      0,
      prevPower * 0.90,
      prevPower * 0.35,
      prevPower,
      0,
      out,
    );
    return out;
  }
  if (next && nextEtaSec <= impactHalfSec) {
    writeWristPivotStickPose(
      hand,
      nextTarget.position,
      nextTarget.normal,
      0,
      0,
      0,
      0,
      next.piece,
      1,
      0,
      nextPower * 0.90,
      nextPower * 0.35,
      nextPower,
      0,
      out,
    );
    return out;
  }

  // Horizontal wrist anchor blend between previous piece and next piece
  const tipSurface = new THREE.Vector3();
  const surfaceNormal = new THREE.Vector3();
  let chosenPiece: DrumPieceId = prev?.piece ?? DEFAULT_HOME_PIECE[hand];
  let liftRad = restLiftRad;
  let wristRiseM = 0;
  let glanceM = 0;
  let coilRetractM = 0;
  let contact01 = 0;
  let windup01 = 0;
  let whipSnap01 = 0;
  let recoil01 = 0;

  if (prev && next) {
    const gapSec = Math.max(0.05, (next.startBeat - prev.startBeat) * secPerBeat);
    const u = Math.max(0, Math.min(1, prevAgeSec / gapSec));
    const s = u * u * (3 - 2 * u);
    tipSurface.lerpVectors(prevTarget.position, nextTarget.position, s);
    surfaceNormal.lerpVectors(prevTarget.normal, nextTarget.normal, s).normalize();
    chosenPiece = u > 0.5 ? next.piece : prev.piece;

    const travelDist = prevTarget.position.distanceTo(nextTarget.position);
    const isHeavy = clampedPower > 0.78 || targetIsCrash;
    // Asymmetric stroke timing: quick rebound + long coiled preparation + explosive final whip drop
    const reboundSec = Math.min(isHeavy ? 0.095 : 0.105, gapSec * 0.24);
    const downstrokeSec = Math.min(isHeavy ? 0.095 : 0.115, gapSec * (isHeavy ? 0.27 : 0.30));

    if (prevAgeSec < reboundSec) {
      // Elastic rebound: launches smoothly from 0 at impactHalfSec so there is zero jump
      const r = Math.max(0, Math.min(1, (prevAgeSec - impactHalfSec) / Math.max(0.01, reboundSec - impactHalfSec)));
      const tipSpring = 1 - Math.pow(1 - r, 2.5);
      const wristFollow = Math.pow(tipSpring, 1.25);
      liftRad = tipSpring * Math.min(peakLiftRad * 0.72, Math.max(restLiftRad + 0.08, peakLiftRad * 0.52));
      wristRiseM = wristFollow * Math.min(0.068, Math.max(0.024, peakWristRiseM * 0.52));
      recoil01 = (1 - r * 0.7) * prevPower;
      // Wide glancing blow sweep across crash cymbals right after impact
      if (prev.piece === 'crash-left' || prev.piece === 'crash-right') {
        const crashSign = prev.piece === 'crash-left' ? -1 : 1;
        glanceM = Math.sin(r * Math.PI) * 0.122 * crashSign;
      }
    } else if (nextEtaSec < downstrokeSec) {
      // Explosive downstroke whip: lands smoothly at 0 at impactHalfSec (zero final-frame jump)
      const d = Math.max(
        0,
        Math.min(1, 1 - (nextEtaSec - impactHalfSec) / Math.max(0.01, downstrokeSec - impactHalfSec)),
      );
      const forearmRemaining = Math.pow(1 - d, 2.35);
      const tipLagRemaining = Math.pow(1 - d, 0.56);
      wristRiseM = peakWristRiseM * forearmRemaining;
      liftRad = Math.min(0.94, peakLiftRad * tipLagRemaining);
      coilRetractM = peakCoilRetractM * forearmRemaining;
      contact01 = Math.max(0, (d - 0.72) / 0.28);
      windup01 = Math.max(0, 1 - d * 1.45) * clampedPower;
      whipSnap01 = Math.sin(Math.pow(d, 0.85) * Math.PI) * clampedPower;
      if (next.piece === 'crash-left' || next.piece === 'crash-right') {
        const crashSign = next.piece === 'crash-left' ? -1 : 1;
        glanceM = (1 - d) * -0.036 * crashSign;
      }
    } else {
      // Coiled preparation & brief tension hold near the top of the stroke
      const prepSpan = Math.max(0.02, gapSec - reboundSec - downstrokeSec);
      const p = Math.max(0, Math.min(1, (prevAgeSec - reboundSec) / prepSpan));
      const baseReboundRiseM = Math.min(0.068, Math.max(0.024, peakWristRiseM * 0.52));
      const baseReboundLift = Math.min(peakLiftRad * 0.72, Math.max(restLiftRad + 0.08, peakLiftRad * 0.52));
      // Forearm reaches full coiled height by ~72% of prep and holds tension into the whip drop
      const forearmLiftT = p < 0.72 ? 1 - Math.pow(1 - p / 0.72, 1.8) : 1.0;
      wristRiseM = THREE.MathUtils.lerp(baseReboundRiseM, peakWristRiseM, forearmLiftT);
      // Stick tip lags slightly downward in early upstroke before unfolding up into apex coil
      const lagDip = Math.sin(Math.min(1, p / 0.55) * Math.PI) * (isHeavy ? 0.14 : 0.06);
      const tipUnfoldT = p < 0.82 ? Math.pow(p / 0.82, 1.55) : 1.0;
      liftRad = Math.max(0.06, THREE.MathUtils.lerp(baseReboundLift, peakLiftRad, tipUnfoldT) - lagDip);
      coilRetractM = peakCoilRetractM * Math.pow(p, 1.25);
      windup01 = Math.pow(p, 0.8) * clampedPower;
      if (travelDist > 0.24) {
        wristRiseM += Math.sin(p * Math.PI) * Math.min(0.042, travelDist * 0.075);
      }
      if (next.piece === 'crash-left' || next.piece === 'crash-right') {
        const crashSign = next.piece === 'crash-left' ? -1 : 1;
        glanceM = -0.036 * Math.pow(p, 1.2) * crashSign;
      }
    }
  } else if (next) {
    tipSurface.copy(nextTarget.position);
    surfaceNormal.copy(nextTarget.normal);
    chosenPiece = next.piece;
    const prepSec = 0.36;
    const downSec = Math.min(0.095, prepSec * 0.28);
    if (nextEtaSec < downSec) {
      const d = Math.max(
        0,
        Math.min(1, 1 - (nextEtaSec - impactHalfSec) / Math.max(0.01, downSec - impactHalfSec)),
      );
      wristRiseM = peakWristRiseM * Math.pow(1 - d, 2.35);
      liftRad = Math.min(0.94, peakLiftRad * Math.pow(1 - d, 0.56));
      coilRetractM = peakCoilRetractM * Math.pow(1 - d, 2.35);
      contact01 = Math.max(0, (d - 0.72) / 0.28);
      whipSnap01 = Math.sin(Math.pow(d, 0.85) * Math.PI) * clampedPower;
    } else if (nextEtaSec < prepSec) {
      const p = 1 - (nextEtaSec - downSec) / (prepSec - downSec);
      const ease = 1 - Math.pow(1 - p, 1.8);
      liftRad = THREE.MathUtils.lerp(restLiftRad * 0.78, peakLiftRad, Math.pow(ease, 1.25));
      wristRiseM = peakWristRiseM * ease;
      coilRetractM = peakCoilRetractM * ease;
      windup01 = ease * clampedPower;
    } else {
      liftRad = restLiftRad * 0.78;
    }
  } else if (prev) {
    tipSurface.copy(prevTarget.position);
    surfaceNormal.copy(prevTarget.normal);
    chosenPiece = prev.piece;
    if (prevAgeSec < 0.32) {
      const u = Math.max(0, Math.min(1, (prevAgeSec - impactHalfSec) / (0.32 - impactHalfSec)));
      liftRad = restLiftRad * (1 - Math.pow(1 - Math.min(1, u * 1.4), 2.4)) * (1 + 0.35 * Math.sin(u * Math.PI));
      wristRiseM = Math.sin(u * Math.PI) * peakWristRiseM * 0.45;
      recoil01 = (1 - u) * prevPower * 0.8;
      if (prev.piece === 'crash-left' || prev.piece === 'crash-right') {
        const crashSign = prev.piece === 'crash-left' ? -1 : 1;
        glanceM = Math.sin(u * Math.PI) * 0.128 * crashSign;
      }
    } else {
      liftRad = restLiftRad * 0.78;
    }
  } else {
    tipSurface.copy(prevTarget.position);
    surfaceNormal.copy(prevTarget.normal);
    liftRad = restLiftRad * (isLeft ? 0.72 : 0.80);
  }

  writeWristPivotStickPose(
    hand,
    tipSurface,
    surfaceNormal,
    liftRad,
    wristRiseM,
    glanceM,
    coilRetractM,
    chosenPiece,
    contact01,
    windup01,
    whipSnap01,
    recoil01,
    clampedPower,
    THREE.MathUtils.clamp(glanceM / 0.12, -1, 1),
    out,
  );
  return out;
}

/**
 * Realistic coupled forearm-and-wrist drumstick kinematics:
 * 1. Anchors the wrist fulcrum behind the strike point along a natural V-approach line
 *    (left/right butts point outside drummer's hips, ~65-80 deg convergence at snare center).
 * 2. Translates the fulcrum upward with the forearm (`wristRiseM`) and subtly pulls back
 *    during heavy wind-up (`coilRetractM`), while rotating the stick by `liftRad`.
 * 3. Adds decisive lateral glancing sweep (`glanceM`) across crash cymbals.
 */
function writeWristPivotStickPose(
  hand: 'LH' | 'RH',
  surfacePos: THREE.Vector3,
  surfaceNormal: THREE.Vector3,
  liftRad: number,
  wristRiseM: number,
  glanceM: number,
  coilRetractM: number,
  piece: DrumPieceId,
  contact01: number,
  windup01: number,
  whipSnap01: number,
  recoil01: number,
  power01: number,
  glance01: number,
  out: StickPoseSnapshot,
): void {
  const isLeft = hand === 'LH';
  out.piece = piece;
  out.contact01 = contact01;
  out.windup01 = windup01;
  out.whipSnap01 = whipSnap01;
  out.recoil01 = recoil01;
  out.power01 = power01;
  out.glance01 = glance01;

  // Hip-width outer anchor points create an authentic ~65-80 deg overhead V-angle over the snare,
  // ensuring stick butts point back toward the drummer's outer hips (never into the chest).
  const approachAnchorX = isLeft ? -0.34 : 0.34;
  const approachAnchorZ = 0.56;
  const toTipX = surfacePos.x - approachAnchorX;
  const toTipZ = surfacePos.z - approachAnchorZ;
  const horizLen = Math.hypot(toTipX, toTipZ) || 1;
  const dirX = toTipX / horizLen;
  const dirZ = toTipZ / horizLen;

  // Horizontal right vector perpendicular to approach direction (used for glancing cymbal sweep)
  const rightX = -dirZ;
  const rightZ = dirX;

  // Shallow realistic impact pitch (radians downward from horizontal at impact)
  // Keeping hi-hat pitch low (~10 deg) elevates the right forearm slightly to stay 10+ cm clear of LH!
  const impactPitch =
    piece === 'ride-bell'
      ? 0.16
      : piece.includes('hihat')
        ? 0.19
        : piece === 'crash-left' || piece === 'crash-right'
          ? 0.14
          : 0.24;

  const cosI = Math.cos(impactPitch);
  const sinI = Math.sin(impactPitch);

  // Fulcrum rises with the forearm during wind-up, retracts slightly on heavy coil, and sweeps sideways on crashes
  out.fulcrumPos.set(
    surfacePos.x - dirX * (STICK_TIP_LEN_M * cosI + coilRetractM) + rightX * glanceM,
    surfacePos.y + STICK_TIP_LEN_M * sinI + wristRiseM,
    surfacePos.z - dirZ * (STICK_TIP_LEN_M * cosI + coilRetractM) + rightZ * glanceM,
  );

  // High accents raise forearm + elbow together so stick elevation reaches ~39-44 deg comfortably
  const clampedLift = THREE.MathUtils.clamp(liftRad, -0.18, 0.96);
  const elevation = THREE.MathUtils.clamp(-impactPitch + clampedLift, -0.42, 0.78);
  const cosE = Math.cos(elevation);
  const sinE = Math.sin(elevation);

  // Stick forward unit vector (from fulcrum to tip, local -Z)
  _vecForward.set(dirX * cosE, sinE, dirZ * cosE).normalize();

  // Exact world tip position strictly follows fulcrum + forward * STICK_TIP_LEN_M (zero error at contact!)
  out.tipPos.copy(out.fulcrumPos).addScaledVector(_vecForward, STICK_TIP_LEN_M);
  // Suppress unused-var lint warning on surfaceNormal while preserving signature
  void surfaceNormal;

  // Orthonormal basis where local -Z = _vecForward (tip), local +Y = top of stick/hand back
  _vecRight.crossVectors(_vecForward, _worldUp).normalize();
  if (_vecRight.lengthSq() < 1e-6) {
    _vecRight.set(1, 0, 0);
  }
  _vecUp.crossVectors(_vecRight, _vecForward).normalize();

  // Subtle inward matched-grip roll (~15 deg): palms face mostly down & slightly inward
  const rollAngle = isLeft ? -0.26 : 0.26;
  const cosR = Math.cos(rollAngle);
  const sinR = Math.sin(rollAngle);
  const rX = _vecRight.x * cosR + _vecUp.x * sinR;
  const rY = _vecRight.y * cosR + _vecUp.y * sinR;
  const rZ = _vecRight.z * cosR + _vecUp.z * sinR;
  const uX = _vecUp.x * cosR - _vecRight.x * sinR;
  const uY = _vecUp.y * cosR - _vecRight.y * sinR;
  const uZ = _vecUp.z * cosR - _vecRight.z * sinR;

  _matBasis.makeBasis(
    new THREE.Vector3(rX, rY, rZ),
    new THREE.Vector3(uX, uY, uZ),
    _vecForward.clone().negate(),
  );
  out.fulcrumQuat.setFromRotationMatrix(_matBasis);
}

function createHickoryWoodTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#c8a06e');
  grad.addColorStop(0.5, '#e2be8d');
  grad.addColorStop(1, '#ba9160');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle straight American hickory grain lines
  for (let i = 0; i < 42; i++) {
    const x = (i / 42) * w;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(98, 62, 26, 0.16)' : 'rgba(255, 236, 200, 0.12)';
    ctx.lineWidth = 1.2 + (i % 2) * 0.6;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 2, h * 0.33, x - 2, h * 0.66, x + 1, h);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function create5ADrumstickMesh(
  woodMat: THREE.Material,
  ringColorHex: number,
): { group: THREE.Group; disposables: Array<{ dispose: () => void }> } {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // LatheGeometry around +Y, then rotated so +Y maps to -Z (tip forward from fulcrum origin)
  // Profile Y runs from -STICK_BUTT_LEN_M (rounded butt) to +STICK_TIP_LEN_M (teardrop bead tip)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -STICK_BUTT_LEN_M),
    new THREE.Vector2(0.0052, -STICK_BUTT_LEN_M + 0.003),
    new THREE.Vector2(0.0072, -STICK_BUTT_LEN_M + 0.011), // rounded butt end
    new THREE.Vector2(0.0072, 0.115), // cylindrical 5A grip shaft
    new THREE.Vector2(0.0068, 0.155), // taper start
    new THREE.Vector2(0.0053, 0.215), // tapered shoulder
    new THREE.Vector2(0.0038, 0.250), // thin neck
    new THREE.Vector2(0.0058, 0.257), // teardrop bead base
    new THREE.Vector2(0.0062, 0.264), // widest part of teardrop tip
    new THREE.Vector2(0.0040, 0.2695),
    new THREE.Vector2(0.0, STICK_TIP_LEN_M), // exact tip contact point (0, 0, -STICK_TIP_LEN_M)
  ];
  const latheGeo = new THREE.LatheGeometry(pts, 20);
  latheGeo.rotateX(-Math.PI / 2); // map +Y -> -Z (tip) and -Y -> +Z (butt)
  const stickMesh = new THREE.Mesh(latheGeo, woodMat);
  stickMesh.castShadow = true;
  stickMesh.receiveShadow = true;
  group.add(stickMesh);
  disposables.push(latheGeo);

  // Subtle metallic/colored grip band near fulcrum for crisp L/R readability
  const bandGeo = new THREE.CylinderGeometry(0.0077, 0.0077, 0.020, 20);
  bandGeo.rotateX(-Math.PI / 2);
  const bandMat = new THREE.MeshStandardMaterial({
    color: ringColorHex,
    emissive: ringColorHex,
    emissiveIntensity: 0.28,
    roughness: 0.35,
    metalness: 0.2,
  });
  const bandMesh = new THREE.Mesh(bandGeo, bandMat);
  bandMesh.position.z = 0.036; // just behind fulcrum pinch
  group.add(bandMesh);
  disposables.push(bandGeo, bandMat);

  return { group, disposables };
}

/**
 * Renders both 5A American Hickory drumsticks driven by `computeSingleStickPose`.
 * Exposes exact world-space fulcrum positions & quaternions so `DrumHands3D` binds
 * its matched-grip hands to each stick pivot with zero drift.
 */
export class DrumSticks3D {
  public readonly group = new THREE.Group();

  private readonly leftStickGroup: THREE.Group;
  private readonly rightStickGroup: THREE.Group;
  private readonly leftEvents: StickEvent[] = [];
  private readonly rightEvents: StickEvent[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];

  public readonly state: DrumStickKinematics = {
    left: {
      fulcrumPos: new THREE.Vector3(),
      fulcrumQuat: new THREE.Quaternion(),
      tipPos: new THREE.Vector3(),
      piece: 'snare',
      contact01: 0,
      windup01: 0,
      whipSnap01: 0,
      recoil01: 0,
      power01: 0,
      glance01: 0,
    },
    right: {
      fulcrumPos: new THREE.Vector3(),
      fulcrumQuat: new THREE.Quaternion(),
      tipPos: new THREE.Vector3(),
      piece: 'hihat-closed',
      contact01: 0,
      windup01: 0,
      whipSnap01: 0,
      recoil01: 0,
      power01: 0,
      glance01: 0,
    },
  };

  private manualLeft: { piece: DrumPieceId; ageSec: number; velocity: number } | null = null;
  private manualRight: { piece: DrumPieceId; ageSec: number; velocity: number } | null = null;
  private lastPlansRef: DrumNotePlan[] | null = null;

  constructor() {
    this.group.name = 'DrumSticks3D';

    const hickoryTex = createHickoryWoodTexture();
    const woodMat = new THREE.MeshStandardMaterial({
      map: hickoryTex,
      roughness: 0.44,
      metalness: 0.04,
      envMapIntensity: 0.65,
    });
    this.disposables.push(hickoryTex, woodMat);

    // Warm cyan ring for Left Hand, amber-gold ring for Right Hand (matches hand glass rims)
    const leftBuilt = create5ADrumstickMesh(woodMat, 0x38bdf8);
    const rightBuilt = create5ADrumstickMesh(woodMat, 0xf59e0b);
    this.leftStickGroup = leftBuilt.group;
    this.leftStickGroup.name = 'DrumStick_LH';
    this.rightStickGroup = rightBuilt.group;
    this.rightStickGroup.name = 'DrumStick_RH';
    this.disposables.push(...leftBuilt.disposables, ...rightBuilt.disposables);

    this.group.add(this.leftStickGroup, this.rightStickGroup);

    // Initialize resting ready pose
    computeSingleStickPose('LH', 0, 120, false, [], null, this.state.left);
    computeSingleStickPose('RH', 0, 120, false, [], null, this.state.right);
    this.applyToMeshes();
  }

  public setPlans(plans: DrumNotePlan[]): void {
    if (plans === this.lastPlansRef) return;
    this.lastPlansRef = plans;
    this.leftEvents.length = 0;
    this.rightEvents.length = 0;

    // Normalize raw MIDI or 0..1 velocities and inspect song dynamic spread
    const handPlans: DrumNotePlan[] = [];
    const normVels: number[] = [];
    for (let i = 0; i < plans.length; i++) {
      const p = plans[i];
      if (p.limb === 'RF' || p.limb === 'LF') continue;
      if (p.piece === 'kick' || p.piece === 'hihat-pedal') continue;
      handPlans.push(p);
      normVels.push(normalizeDrumVelocity(p.velocity ?? 0.72));
    }

    const sortedVels = normVels.slice().sort((a, b) => a - b);
    const p10 = sortedVels.length > 0 ? sortedVels[Math.floor(sortedVels.length * 0.1)] : 0;
    const p90 = sortedVels.length > 0 ? sortedVels[Math.floor(sortedVels.length * 0.9)] : 1;
    // Some real transcriptions (e.g. uniform-velocity rock/metal tabs) encode every hit with the same number
    const isFlatVelocity = sortedVels.length >= 4 && (p90 - p10) < 0.08;

    const prevBeatByHand: { LH: number; RH: number } = { LH: -999, RH: -999 };
    const orderedHand = handPlans.slice().sort((a, b) => a.startBeat - b.startBeat);

    for (let i = 0; i < orderedHand.length; i++) {
      const p = orderedHand[i];
      const hand: 'LH' | 'RH' = p.limb === 'LH' ? 'LH' : 'RH';
      const normVel = normalizeDrumVelocity(p.velocity ?? 0.72);
      const base = isFlatVelocity ? 0.74 : normVel;
      const gapBeats = p.startBeat - prevBeatByHand[hand];
      prevBeatByHand[hand] = p.startBeat;

      let effectivePower = base;
      if (p.piece === 'crash-left' || p.piece === 'crash-right') {
        effectivePower = Math.max(0.90, Math.min(1.0, base + 0.16));
      } else if (p.piece === 'hihat-closed' || p.piece === 'ride') {
        const beatDist = Math.abs(p.startBeat - Math.round(p.startBeat));
        const onBeat = beatDist < 0.12;
        effectivePower = onBeat
          ? Math.min(0.72, Math.max(0.56, base * 0.92))
          : Math.min(0.54, Math.max(0.40, base * 0.74));
      } else if (p.piece === 'hihat-open' || p.piece === 'ride-bell') {
        effectivePower = Math.min(0.86, Math.max(0.68, base * 1.05));
      } else if (p.piece === 'snare' || p.piece === 'rimshot') {
        if (p.isGhost || (!isFlatVelocity && normVel <= 0.40)) {
          effectivePower = Math.max(0.20, Math.min(0.34, normVel * 0.85));
        } else if (p.isAccent || (!isFlatVelocity && normVel >= 0.72) || gapBeats >= 0.5) {
          effectivePower = Math.max(0.84, Math.min(0.98, 0.84 + (base - 0.55) * 0.28));
        } else {
          effectivePower = Math.max(0.48, Math.min(0.86, base));
        }
      } else if (p.piece === 'tom-high' || p.piece === 'tom-mid' || p.piece === 'tom-floor') {
        effectivePower = Math.max(0.76, Math.min(0.94, base + 0.10));
      }

      const ev: StickEvent = {
        startBeat: p.startBeat,
        piece: p.piece,
        stickZone: p.stickZone ?? 'center',
        velocity: p.velocity ?? 0.72,
        effectivePower,
      };
      if (hand === 'LH') {
        this.leftEvents.push(ev);
      } else {
        this.rightEvents.push(ev);
      }
    }

    this.leftEvents.sort((a, b) => a.startBeat - b.startBeat);
    this.rightEvents.sort((a, b) => a.startBeat - b.startBeat);
  }

  public triggerManualHit(hand: 'LH' | 'RH', piece: DrumPieceId, velocity: number): void {
    if (hand === 'LH') {
      this.manualLeft = { piece, ageSec: 0, velocity };
    } else {
      this.manualRight = { piece, ageSec: 0, velocity };
    }
  }

  public update(
    dt: number,
    currentBeat: number,
    effectiveBpm: number,
    isPlaying: boolean,
    visible: boolean,
  ): boolean {
    this.group.visible = visible;

    let animating = false;
    if (this.manualLeft) {
      this.manualLeft.ageSec += dt;
      if (this.manualLeft.ageSec >= 0.28) this.manualLeft = null;
      else animating = true;
    }
    if (this.manualRight) {
      this.manualRight.ageSec += dt;
      if (this.manualRight.ageSec >= 0.28) this.manualRight = null;
      else animating = true;
    }

    computeSingleStickPose(
      'LH',
      currentBeat,
      effectiveBpm,
      isPlaying,
      this.leftEvents,
      this.manualLeft,
      this.state.left,
    );
    computeSingleStickPose(
      'RH',
      currentBeat,
      effectiveBpm,
      isPlaying,
      this.rightEvents,
      this.manualRight,
      this.state.right,
    );

    this.applyToMeshes();
    return animating || isPlaying;
  }

  /**
   * Locks rendered drumstick meshes strictly to the drummer's actual rendered hand transforms
   * so sticks remain seated inside the palm/thumb-index pinch even on maximum crash reach.
   */
  public syncRenderedToBoundHands(
    leftPos: THREE.Vector3,
    leftQuat: THREE.Quaternion,
    rightPos: THREE.Vector3,
    rightQuat: THREE.Quaternion,
  ): void {
    this.leftStickGroup.position.copy(leftPos);
    this.leftStickGroup.quaternion.copy(leftQuat);
    this.rightStickGroup.position.copy(rightPos);
    this.rightStickGroup.quaternion.copy(rightQuat);
  }

  private applyToMeshes(): void {
    this.leftStickGroup.position.copy(this.state.left.fulcrumPos);
    this.leftStickGroup.quaternion.copy(this.state.left.fulcrumQuat);
    this.rightStickGroup.position.copy(this.state.right.fulcrumPos);
    this.rightStickGroup.quaternion.copy(this.state.right.fulcrumQuat);
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }
}
