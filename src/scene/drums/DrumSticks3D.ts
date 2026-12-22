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
}

export interface StickEvent {
  startBeat: number;
  piece: DrumPieceId;
  stickZone: 'center' | 'edge' | 'bell' | 'rim';
  velocity: number;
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
  // Ready angle above impact pitch (~22 deg poised relaxed drum grip)
  const restLiftRad = 0.38;

  // Manual live drum hit overrides resting/playback stick briefly with snappy wrist rebound
  if (manualHit && manualHit.ageSec >= 0 && manualHit.ageSec < 0.28) {
    const tgt = getStrikeTarget(manualHit.piece, 'center', _targetResultA);
    const t = manualHit.ageSec;
    const hitPeak = 0.025;
    const amp = 0.48 + Math.max(0.1, Math.min(1.0, manualHit.velocity)) * 0.62;
    let liftRad: number;
    let wristRiseM: number;
    let glanceM = 0;
    let contact01: number;
    if (t < hitPeak) {
      const u = t / hitPeak;
      liftRad = restLiftRad * (1 - u * u);
      wristRiseM = 0.012 * (1 - u * u);
      contact01 = u;
    } else {
      const u = Math.min(1, (t - hitPeak) / 0.24);
      const bounce = Math.sin(u * Math.PI * 1.45) * Math.exp(-u * 3.8);
      liftRad = Math.max(0, restLiftRad * amp * (1 - Math.exp(-u * 6)) + Math.abs(bounce) * 0.16);
      wristRiseM = Math.max(0, 0.016 * Math.sin(u * Math.PI) * Math.exp(-u * 2.2));
      glanceM = Math.sin(u * Math.PI) * 0.048 * (isLeft ? -1 : 1);
      contact01 = Math.max(0, 1 - u * 4);
    }
    writeWristPivotStickPose(
      hand,
      tgt.position,
      tgt.normal,
      liftRad,
      wristRiseM,
      glanceM,
      manualHit.piece,
      contact01,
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
      activePiece,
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

  // Dynamic stroke elevation angle (rad) & subtle Moeller wrist wave (meters) by velocity:
  // ghost (v <= 0.4): +15..+22 deg | normal (0.4..0.8): +30..+45 deg | accent/crash (> 0.8): +55..+75 deg
  const vel = next && nextEtaSec < 0.38 ? next.velocity : prev?.velocity ?? 0.68;
  const clampedVel = Math.max(0.1, Math.min(1.0, vel));
  const targetIsCrash =
    (next && nextEtaSec < 0.38 && (next.piece === 'crash-left' || next.piece === 'crash-right')) ||
    (prev && prevAgeSec < 0.25 && (prev.piece === 'crash-left' || prev.piece === 'crash-right'));

  let peakLiftRad: number;
  let peakWristRiseM: number;
  if (clampedVel <= 0.42) {
    // Ghost note tap: subtle wrist rotation
    const t = clampedVel / 0.42;
    peakLiftRad = 0.24 + t * 0.14; // ~14°..22°
    peakWristRiseM = 0.005 + t * 0.004; // 0.5..0.9 cm
  } else if (clampedVel <= 0.80 && !targetIsCrash) {
    // Normal rock/pop groove: relaxed wrist-driven 26°..42° stroke
    const t = (clampedVel - 0.42) / 0.38;
    peakLiftRad = 0.45 + t * 0.28; // ~26°..42°
    peakWristRiseM = 0.008 + t * 0.010; // 0.8..1.8 cm
  } else {
    // Strong accent or crash cymbal: controlled whip 48°..60° with subtle Moeller rise
    const t = Math.max(0, Math.min(1, (clampedVel - 0.80) / 0.20));
    peakLiftRad = targetIsCrash ? 0.86 + t * 0.18 : 0.82 + t * 0.18; // ~47°..60°
    peakWristRiseM = targetIsCrash ? 0.028 + t * 0.014 : 0.022 + t * 0.014; // 2.2..4.2 cm
  }

  // Exact contact window (±12 ms around strike beat clamps tip cleanly onto surface)
  const impactHalfSec = 0.014;
  if (prev && prevAgeSec <= impactHalfSec) {
    writeWristPivotStickPose(hand, prevTarget.position, prevTarget.normal, 0, 0, 0, prev.piece, 1, out);
    return out;
  }
  if (next && nextEtaSec <= impactHalfSec) {
    writeWristPivotStickPose(hand, nextTarget.position, nextTarget.normal, 0, 0, 0, next.piece, 1, out);
    return out;
  }

  // Horizontal wrist anchor blend between previous piece and next piece
  const tipSurface = new THREE.Vector3();
  const surfaceNormal = new THREE.Vector3();
  let chosenPiece: DrumPieceId = prev?.piece ?? DEFAULT_HOME_PIECE[hand];
  let liftRad = restLiftRad;
  let wristRiseM = 0;
  let glanceM = 0;
  let contact01 = 0;

  if (prev && next) {
    const gapSec = Math.max(0.05, (next.startBeat - prev.startBeat) * secPerBeat);
    const u = Math.max(0, Math.min(1, prevAgeSec / gapSec));
    const s = u * u * (3 - 2 * u);
    tipSurface.lerpVectors(prevTarget.position, nextTarget.position, s);
    surfaceNormal.lerpVectors(prevTarget.normal, nextTarget.normal, s).normalize();
    chosenPiece = u > 0.5 ? next.piece : prev.piece;

    const travelDist = prevTarget.position.distanceTo(nextTarget.position);
    // Rebound quickly off head, hold gentle anticipation, then snap downward with wrist whip
    const reboundSec = Math.min(0.13, gapSec * 0.42);
    const downstrokeSec = Math.min(0.10, gapSec * 0.38);
    if (prevAgeSec < reboundSec) {
      const r = prevAgeSec / reboundSec;
      liftRad = Math.sin(r * Math.PI * 0.5) * Math.min(peakLiftRad, restLiftRad + 0.14);
      wristRiseM = Math.sin(r * Math.PI * 0.5) * (peakWristRiseM * 0.45);
      // Crash glancing follow-through sweep immediately after striking cymbal
      if (prev.piece === 'crash-left' || prev.piece === 'crash-right') {
        glanceM = Math.sin(r * Math.PI) * 0.052 * (prev.piece === 'crash-left' ? -1 : 1);
      }
    } else if (nextEtaSec < downstrokeSec) {
      const d = 1 - nextEtaSec / downstrokeSec;
      // Accelerating downstroke snap (cosine ease-in toward contact)
      liftRad = peakLiftRad * Math.cos(d * Math.PI * 0.5);
      wristRiseM = peakWristRiseM * (1 - d * d);
      contact01 = Math.max(0, (d - 0.68) / 0.32);
      if (next.piece === 'crash-left' || next.piece === 'crash-right') {
        glanceM = (1 - d) * -0.028 * (next.piece === 'crash-left' ? -1 : 1);
      }
    } else {
      const prepWave = Math.sin(u * Math.PI);
      liftRad = restLiftRad + prepWave * Math.max(0, peakLiftRad - restLiftRad);
      wristRiseM = prepWave * peakWristRiseM * 0.8;
      // Gentle rim-clearance arc only on wide cross-kit fills
      if (travelDist > 0.24) {
        wristRiseM += prepWave * Math.min(0.038, travelDist * 0.07);
        liftRad = Math.min(1.02, liftRad + prepWave * 0.12);
      }
    }
  } else if (next) {
    tipSurface.copy(nextTarget.position);
    surfaceNormal.copy(nextTarget.normal);
    chosenPiece = next.piece;
    const prepSec = 0.28;
    if (nextEtaSec < prepSec) {
      const u = 1 - nextEtaSec / prepSec;
      liftRad = restLiftRad + Math.sin(u * Math.PI) * Math.max(0, peakLiftRad - restLiftRad);
      wristRiseM = Math.sin(u * Math.PI) * peakWristRiseM * 0.85;
      if (nextEtaSec < 0.08) {
        const snap = nextEtaSec / 0.08;
        liftRad *= snap;
        wristRiseM *= snap;
      }
    } else {
      liftRad = restLiftRad * 0.78;
    }
  } else if (prev) {
    tipSurface.copy(prevTarget.position);
    surfaceNormal.copy(prevTarget.normal);
    chosenPiece = prev.piece;
    if (prevAgeSec < 0.32) {
      const u = prevAgeSec / 0.32;
      liftRad = restLiftRad * Math.sin(u * Math.PI * 0.5) * (1 + 0.18 * Math.sin(u * Math.PI));
      wristRiseM = Math.sin(u * Math.PI) * peakWristRiseM * 0.4;
      if (prev.piece === 'crash-left' || prev.piece === 'crash-right') {
        glanceM = Math.sin(u * Math.PI) * 0.055 * (prev.piece === 'crash-left' ? -1 : 1);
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
    chosenPiece,
    contact01,
    out,
  );
  return out;
}

/**
 * Realistic wrist-pivot rotational drumstick kinematics:
 * 1. Anchors a low, relaxed wrist fulcrum behind the strike point along a natural V-approach
 *    line (left/right butts point outside drummer's hips, ~65-80 deg convergence at snare center).
 * 2. Rotates the drumstick **around the wrist fulcrum** by `liftRad` (NOT translating the whole
 *    arm vertically!) plus a subtle Moeller wrist wave (`wristRiseM`, typically 0.8-2 cm).
 * 3. Adds lateral glancing sweep (`glanceM`) when striking crash cymbals.
 */
function writeWristPivotStickPose(
  hand: 'LH' | 'RH',
  surfacePos: THREE.Vector3,
  surfaceNormal: THREE.Vector3,
  liftRad: number,
  wristRiseM: number,
  glanceM: number,
  piece: DrumPieceId,
  contact01: number,
  out: StickPoseSnapshot,
): void {
  const isLeft = hand === 'LH';
  out.piece = piece;
  out.contact01 = contact01;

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

  // Fixed low-position wrist fulcrum computed at impact pitch, then modulated only by subtle Moeller rise + glancing sweep
  out.fulcrumPos.set(
    surfacePos.x - dirX * (STICK_TIP_LEN_M * cosI) + rightX * glanceM,
    surfacePos.y + STICK_TIP_LEN_M * sinI + wristRiseM,
    surfacePos.z - dirZ * (STICK_TIP_LEN_M * cosI) + rightZ * glanceM,
  );

  // Stick rotates upward around its fulcrum pivot by `liftRad`!
  // Positive `elevation` = tip higher than fulcrum; capped at ~52 deg for relaxed natural silhouette.
  const elevation = THREE.MathUtils.clamp(-impactPitch + liftRad, -0.50, 0.90);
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
    },
    right: {
      fulcrumPos: new THREE.Vector3(),
      fulcrumQuat: new THREE.Quaternion(),
      tipPos: new THREE.Vector3(),
      piece: 'hihat-closed',
      contact01: 0,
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

    for (let i = 0; i < plans.length; i++) {
      const p = plans[i];
      if (p.limb === 'RF' || p.limb === 'LF') continue;
      if (p.piece === 'kick' || p.piece === 'hihat-pedal') continue;
      const ev: StickEvent = {
        startBeat: p.startBeat,
        piece: p.piece,
        stickZone: p.stickZone ?? 'center',
        velocity: p.velocity ?? 0.72,
      };
      if (p.limb === 'LH') {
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
