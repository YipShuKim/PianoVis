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
  const restLift = 0.085; // relaxed ready height above drumhead (8.5 cm)
  const isLeft = hand === 'LH';

  // Manual live drum hit overrides resting/playback stick briefly with snappy rebound
  if (manualHit && manualHit.ageSec >= 0 && manualHit.ageSec < 0.28) {
    const tgt = getStrikeTarget(manualHit.piece, 'center', _targetResultA);
    const t = manualHit.ageSec;
    const hitPeak = 0.025;
    let lift: number;
    let contact01: number;
    if (t < hitPeak) {
      const u = t / hitPeak;
      lift = restLift * (1 - u * u);
      contact01 = u;
    } else {
      const u = Math.min(1, (t - hitPeak) / 0.24);
      // Elastic damped rebound
      const bounce = Math.sin(u * Math.PI * 1.45) * Math.exp(-u * 3.8);
      lift = restLift * (1 - Math.exp(-u * 6)) + Math.abs(bounce) * 0.05;
      contact01 = Math.max(0, 1 - u * 4);
    }
    writeStickPoseFromTip(hand, tgt.position, tgt.normal, lift, manualHit.piece, contact01, out);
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
    writeStickPoseFromTip(hand, tgt.position, tgt.normal, restLift * 0.78, activePiece, 0, out);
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

  // Dynamic stroke height proportional to hit velocity
  const vel = next && nextEtaSec < 0.35 ? next.velocity : prev?.velocity ?? 0.72;
  const ampScale = 0.55 + Math.max(0.1, Math.min(1.0, vel)) * 0.85;
  const peakLift = 0.145 * ampScale;

  // Exact contact window (±12 ms around strike beat clamps tip cleanly onto surface)
  const impactHalfSec = 0.014;
  if (prev && prevAgeSec <= impactHalfSec) {
    writeStickPoseFromTip(hand, prevTarget.position, prevTarget.normal, 0, prev.piece, 1, out);
    return out;
  }
  if (next && nextEtaSec <= impactHalfSec) {
    writeStickPoseFromTip(hand, nextTarget.position, nextTarget.normal, 0, next.piece, 1, out);
    return out;
  }

  // Horizontal transit blend between previous piece and next piece with parabolic arc lift
  const tipPos = new THREE.Vector3();
  const surfaceNormal = new THREE.Vector3();
  let chosenPiece: DrumPieceId = prev?.piece ?? DEFAULT_HOME_PIECE[hand];
  let lift = restLift;
  let contact01 = 0;

  if (prev && next) {
    const gapSec = Math.max(0.05, (next.startBeat - prev.startBeat) * secPerBeat);
    const u = Math.max(0, Math.min(1, prevAgeSec / gapSec));
    // Smoothstep S-curve for horizontal glide so arm accelerates & settles naturally
    const s = u * u * (3 - 2 * u);
    tipPos.lerpVectors(prevTarget.position, nextTarget.position, s);
    surfaceNormal.lerpVectors(prevTarget.normal, nextTarget.normal, s).normalize();
    chosenPiece = u > 0.5 ? next.piece : prev.piece;

    const travelDist = prevTarget.position.distanceTo(nextTarget.position);
    const arcClearance = Math.min(0.14, travelDist * 0.24);

    // Quick rebound after prev strike -> raised anticipation before next strike
    const reboundSec = Math.min(0.14, gapSec * 0.45);
    const downstrokeSec = Math.min(0.11, gapSec * 0.42);
    if (prevAgeSec < reboundSec) {
      const r = prevAgeSec / reboundSec;
      lift = Math.sin(r * Math.PI * 0.5) * Math.min(peakLift, restLift + 0.04);
    } else if (nextEtaSec < downstrokeSec) {
      const d = 1 - nextEtaSec / downstrokeSec;
      lift = peakLift * Math.cos(d * Math.PI * 0.5);
      contact01 = Math.max(0, (d - 0.65) / 0.35);
    } else {
      lift = restLift + Math.sin(u * Math.PI) * arcClearance;
    }
    // Guarantee drum rim clearance during cross-kit jumps
    if (travelDist > 0.22) {
      lift += Math.sin(u * Math.PI) * arcClearance * 0.65;
    }
  } else if (next) {
    // Lead-in anticipation before first hit
    tipPos.copy(nextTarget.position);
    surfaceNormal.copy(nextTarget.normal);
    chosenPiece = next.piece;
    const prepSec = 0.28;
    if (nextEtaSec < prepSec) {
      const u = 1 - nextEtaSec / prepSec;
      lift = restLift + Math.sin(u * Math.PI) * (peakLift - restLift) * 0.85;
      if (nextEtaSec < 0.08) {
        lift *= nextEtaSec / 0.08;
      }
    } else {
      lift = restLift;
    }
  } else if (prev) {
    // Natural rebound & settle after final hit
    tipPos.copy(prevTarget.position);
    surfaceNormal.copy(prevTarget.normal);
    chosenPiece = prev.piece;
    if (prevAgeSec < 0.32) {
      const u = prevAgeSec / 0.32;
      lift = restLift * Math.sin(u * Math.PI * 0.5) * (1 + 0.25 * Math.sin(u * Math.PI));
    } else {
      lift = restLift;
    }
  } else {
    tipPos.copy(prevTarget.position);
    surfaceNormal.copy(prevTarget.normal);
    lift = restLift;
  }

  // Slight outward bias keeps idle sticks nicely separated
  if (!prev && !next && isLeft) {
    lift = restLift * 0.88;
  }

  writeStickPoseFromTip(hand, tipPos, surfaceNormal, lift, chosenPiece, contact01, out);
  return out;
}

/**
 * Given a target surface point & lift height, computes the stick fulcrum pivot and orientation
 * using realistic right/left drummer wrist geometry (sticks converge smoothly from drummer's torso).
 */
function writeStickPoseFromTip(
  hand: 'LH' | 'RH',
  surfacePos: THREE.Vector3,
  surfaceNormal: THREE.Vector3,
  liftMeters: number,
  piece: DrumPieceId,
  contact01: number,
  out: StickPoseSnapshot,
): void {
  const isLeft = hand === 'LH';
  out.piece = piece;
  out.contact01 = contact01;

  // Tip position floats along surface normal by liftMeters (strictly 0 at impact!)
  out.tipPos.copy(surfacePos).addScaledVector(surfaceNormal, liftMeters);

  // Anchor shoulder/elbow approach vector behind drum kit toward drummer's torso
  const shoulderSideX = isLeft ? -0.26 : 0.28;
  const toTipX = out.tipPos.x - shoulderSideX;
  const toTipZ = out.tipPos.z - 0.68;
  const horizLen = Math.hypot(toTipX, toTipZ) || 1;
  const dirX = toTipX / horizLen;
  const dirZ = toTipZ / horizLen;

  // Natural stick pitch angle relative to horizontal: steeper during anticipation lift,
  // shallow (~14-20 deg) at impact so tip beads cleanly off drumhead/cymbal.
  const basePitch = piece === 'ride-bell' ? 0.22 : piece.includes('hihat') ? 0.26 : 0.30;
  const pitchLiftOffset = liftMeters * 2.15; // raising the tip lifts wrist angle naturally
  const stickPitch = Math.max(0.08, Math.min(0.82, basePitch - pitchLiftOffset * 0.15 + liftMeters * 1.1));
  const cosP = Math.cos(stickPitch);
  const sinP = Math.sin(stickPitch);

  // Stick forward vector points FROM fulcrum TO tip (-Z in stick local space)
  _vecForward.set(dirX * cosP, -sinP, dirZ * cosP).normalize();

  // Fulcrum sits strictly STICK_TIP_LEN_M back along -_vecForward from tipPos!
  out.fulcrumPos.copy(out.tipPos).addScaledVector(_vecForward, -STICK_TIP_LEN_M);

  // Orthonormal basis where local -Z = _vecForward (tip), local +Y = top of stick/hand back
  _vecRight.crossVectors(_vecForward, _worldUp).normalize();
  if (_vecRight.lengthSq() < 1e-6) {
    _vecRight.set(1, 0, 0);
  }
  _vecUp.crossVectors(_vecRight, _vecForward).normalize();

  // Subtle inwardMatched-Grip roll (~18 deg): palms face mostly down & slightly inward
  const rollAngle = isLeft ? -0.32 : 0.32;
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
