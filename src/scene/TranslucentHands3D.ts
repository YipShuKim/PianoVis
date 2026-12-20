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
import { detectChordSymbol } from '../utils/chordSymbol';
import { resolvePhysicalTwoHandNotes } from '../utils/handReach';
import {
  COLOR_LH,
  COLOR_LH_BRIGHT,
  COLOR_RH,
  COLOR_RH_BRIGHT,
  getCachedKeySpec,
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

/** Natural resting finger-landing Z offsets inward from KEY_FRONT_Z on white keys. */
const WHITE_STRIKE_Z_OFFSET: Readonly<Record<FingerNumber, number>> = {
  1: -0.14, // thumb rests near front lip on outer side-pad
  2: -0.54,
  3: -0.60, // longest finger lands slightly deeper for gentle convex arch
  4: -0.52,
  5: -0.32,
};

/** Natural pianist C-arch resting tip offsets relative to each knuckle (j0) in palm-aligned meters. */
const REST_CURVE_LOCAL: Readonly<
  Record<FingerNumber, { dx: number; dy: number; dz: number; phiDeg: number }>
> = {
  // Poised above the keyboard so idle fingers hover naturally without dipping into key surfaces
  1: { dx: 0.025, dy: -0.004, dz: -0.072, phiDeg: 12 },
  2: { dx: 0.002, dy: -0.014, dz: -0.070, phiDeg: 32 },
  3: { dx: 0.0, dy: -0.015, dz: -0.077, phiDeg: 34 },
  4: { dx: -0.001, dy: -0.012, dz: -0.072, phiDeg: 33 },
  5: { dx: -0.003, dy: -0.005, dz: -0.060, phiDeg: 28 },
};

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
  1: THREE.MathUtils.degToRad(24),
  2: THREE.MathUtils.degToRad(12),
  3: THREE.MathUtils.degToRad(10),
  4: THREE.MathUtils.degToRad(11),
  5: THREE.MathUtils.degToRad(14),
};

/** Expanded MCP splay limits while actively pressing a key so fingertips land squarely on target keys. */
const ACTIVE_MAX_SPLAY_RAD: Readonly<Record<FingerNumber, number>> = {
  1: THREE.MathUtils.degToRad(88),
  2: THREE.MathUtils.degToRad(88),
  3: THREE.MathUtils.degToRad(88),
  4: THREE.MathUtils.degToRad(88),
  5: THREE.MathUtils.degToRad(88),
};

/**
 * Two-hand collision avoidance constants measured directly from aligned GLB palm geometry:
 * - Wrist slice (z in [-0.2, 0.2]): width 0.642 (2.65 keys), inner 2x = 0.579 (2.39 keys)
 * - Mid-palm slice (z in [-0.55, -0.2]): width 0.979 (4.05 keys), inner 2x = 1.081 (4.47 keys)
 * - Full palm slice (z in [-0.7, 0.3]): width 1.066 (4.41 keys), inner 2x = 1.218 (5.03 keys)
 */
const MIN_PALM_SEPARATION_X = WHITE_KEY_PITCH * 4.4; // 1.065 scene units
const CROSSING_TRIGGER_GAP_X = WHITE_KEY_PITCH * 0.5; // 0.121 scene units
const MAX_PUSH_REACH_OFFSET_X = WHITE_KEY_PITCH * 0.65; // preserve outer-finger reach during collision avoidance
const MAX_COLLISION_YAW_RAD = 0.18; // ~10 degrees outward wrist yaw
const CROSSING_LIFT_Y = 0.36;
const CROSSING_UPPER_SHIFT_Z = -0.08;
const CROSSING_LOWER_SHIFT_Z = 0.06;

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
  /** Natural horizontal yaw angle of the finger in rest pose (rad). */
  restYaw: number;
  /** Current smoothed fingertip position in aligned palm-local meter space (rigid during palm glides). */
  currentTipLocal: THREE.Vector3;
  targetTipLocal: THREE.Vector3;
  /** Visual state */
  aura: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  badge: THREE.Sprite;
  badgeMat: THREE.SpriteMaterial;
  currentGlow: number;
  targetGlow: number;
  isActive: boolean;
  targetVelocity: number;
  /** Last solved active/idle joint telemetry for read-only audit (zero per-frame allocs). */
  lastActiveMidi: number | null;
  lastTipWorld: THREE.Vector3;
  lastJ1World: THREE.Vector3;
  lastJ2World: THREE.Vector3;
  lastStrikeY: number;
  lastKeyX: number;
  lastKeyZ: number;
  lastIsBlack: boolean;
  /** Last solved sagittal posture angles (degrees) for read-only posture audit. */
  lastTheta0Deg: number;
  lastTheta1Deg: number;
  lastTheta2Deg: number;
  lastPipBendDeg: number;
  lastDipBendDeg: number;
}

// Reachable lateral offsets from the wrist in white-key widths, mirrored for LH.
// Keep the thumb closer to the wrist on black keys, which require more depth.
const REACH_MIN = [0, -3.28, -3.65, -2.9, -1.85, -0.55];
const REACH_MAX = [0, -0.45, 1.1, 2.45, 3.45, 3.86];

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

interface Contact extends NoteEvent {
  /** End of physical contact, independent of the audio note-off. */
  release: number;
}

interface HandPose {
  beat: number;
  notes: Contact[];
  x: number;
  spread: number;
  blackShift: number;
  travel: number;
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
  /** Visual overlays created immediately even before GLB resolves */
  auras: THREE.Mesh[];
  auraMats: THREE.MeshBasicMaterial[];
  badges: THREE.Sprite[];
  badgeMats: THREE.SpriteMaterial[];
  badgeHoldTimers: number[];
  chordBadge: BadgeTextureEntry | null;
  chordCenterX: number;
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
  targetWeight: number;
  /** Kinematic state */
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
  currentOpacity: number;
  collisionX: number;
  plannedX: number;
  baseColor: number;
  brightColor: number;
  rimColorHex: number;
}

const WORLD_UP = new THREE.Vector3(0, 1, 0);

interface BadgeTextureEntry {
  tex: THREE.CanvasTexture;
  aspect: number;
}

export class TranslucentHands3D {
  public readonly group = new THREE.Group();
  private readonly loader = new GLTFLoader();
  private readonly leftRig: HandRig;
  private readonly rightRig: HandRig;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly badgeTextures = new Map<string, BadgeTextureEntry>();
  private readonly auraTexture: THREE.CanvasTexture;
  private readonly auraGeo: THREE.PlaneGeometry;
  private readonly sharedPrepassMat: THREE.MeshBasicMaterial;
  private readonly measureCanvas: HTMLCanvasElement;
  private measureCtx: CanvasRenderingContext2D | null;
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

  // Reusable zero-allocation scratch buffers for ergonomic hand-shape solver
  private readonly resolvedLeftNotes: NoteEvent[] = [];
  private readonly resolvedRightNotes: NoteEvent[] = [];
  private plannedSong?: SongDefinition;
  private displaySong?: SongDefinition;
  private plannedMode?: VisualizerSettings['handMode'];
  private readonly contacts: NoteEvent[] = [];

  constructor() {
    this.group.name = 'TranslucentHands3D';
    this.auraTexture = this.createAuraTexture();
    this.auraGeo = new THREE.PlaneGeometry(1, 1);
    // Shared depth-prepass material bound across both hands to prevent self-occlusion overlap.
    // `transparent: true` runs Pass 1 in the transparent queue AFTER opaque keys, key labels (2),
    // waterfall (3-4), and fingertip auras (5) so key labels behind the hands remain visible.
    this.sharedPrepassMat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: true,
      depthTest: true,
      transparent: true,
      opacity: 1,
      side: THREE.FrontSide,
    });
    this.measureCanvas = document.createElement('canvas');
    this.measureCtx = this.measureCanvas.getContext('2d');
    this.disposables.push(this.auraTexture, this.auraGeo, this.sharedPrepassMat);

    // Pre-warm common finger (1..5) and solfege (Do..Si) textures to avoid mid-frame canvas bursts
    const warmLabels = ['1', '2', '3', '4', '5', 'Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
    for (const hand of ['left', 'right'] as Hand[]) {
      for (const lbl of warmLabels) {
        this.getOrCreateBadgeTexture(hand, lbl);
      }
    }

    this.leftRig = this.createHandRig('left');
    this.rightRig = this.createHandRig('right');
    this.group.add(this.leftRig.root, this.rightRig.root);

    this.loadHandGLB(this.leftRig, '/models/hands/left.glb');
    this.loadHandGLB(this.rightRig, '/models/hands/right.glb');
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
        size / 2,
      );
      grad.addColorStop(0.0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(0.35, 'rgba(255,255,255,0.48)');
      grad.addColorStop(0.7, 'rgba(255,255,255,0.12)');
      grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private getOrCreateBadgeTexture(
    hand: Hand,
    label: string,
  ): BadgeTextureEntry {
    const key = `${hand}|${label}`;
    const existing = this.badgeTextures.get(key);
    if (existing) return existing;

    const h = 128;
    const mctx = this.measureCtx;
    const font = label.length <= 1
      ? '800 56px Inter, -apple-system, sans-serif'
      : label.length <= 2
        ? '800 48px Inter, -apple-system, sans-serif'
        : '800 42px Inter, -apple-system, sans-serif';
    let textW = 42;
    if (mctx) {
      mctx.font = font;
      textW = mctx.measureText(label).width;
    }

    const w = Math.max(h, Math.min(320, Math.ceil(textW + 66)));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, w, h);
      const isRight = hand === 'right';
      const fill = isRight ? 'rgba(245, 158, 11, 0.95)' : 'rgba(56, 189, 248, 0.95)';
      const border = isRight ? 'rgba(253, 230, 138, 0.98)' : 'rgba(186, 230, 253, 0.98)';
      const text = isRight ? '#1f1202' : '#061a26';

      const pad = 20;
      const pillW = w - pad * 2;
      const pillH = h - pad * 2;
      const r = pillH / 2;

      ctx.shadowColor = isRight ? '#f59e0b' : '#38bdf8';
      ctx.shadowBlur = 16;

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
      ctx.lineWidth = 5;
      ctx.strokeStyle = border;
      ctx.stroke();

      ctx.fillStyle = text;
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, w / 2, h / 2 + 2, w - 60);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    const entry: BadgeTextureEntry = { tex, aspect: w / h };
    this.badgeTextures.set(key, entry);
    this.disposables.push(tex);
    return entry;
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
      side: THREE.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    material.customProgramCacheKey = () => 'pianovis-crystal-fresnel-v3';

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
float pvFresnel = pow(1.0 - pvNdv, 1.75);
float pvWristFade = smoothstep(-0.032, 0.012, vPalmDist);
float pvInteriorAlpha = 0.42;
float pvRimAlpha = 0.96;
float pvGlassAlpha = mix(pvInteriorAlpha, pvRimAlpha, pvFresnel) * uOpacity * pvWristFade;
vec3 pvRimGlow = uRimColor * (1.28 + uRimBoost * 0.68);
outgoingLight = mix(outgoingLight * 0.88, pvRimGlow, pvFresnel * 0.88);
outgoingLight += uRimColor * (pvFresnel * pvFresnel * pvFresnel) * (0.38 + uRimBoost * 0.45);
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

    const auras: THREE.Mesh[] = [];
    const auraMats: THREE.MeshBasicMaterial[] = [];
    const badges: THREE.Sprite[] = [];
    const badgeMats: THREE.SpriteMaterial[] = [];

    for (const f of [1, 2, 3, 4, 5] as FingerNumber[]) {
      const auraMat = new THREE.MeshBasicMaterial({
        map: this.auraTexture,
        color: brightColor,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        // A flat quad has no overlapping front/back surfaces to sort.
        forceSinglePass: true,
      });
      const aura = new THREE.Mesh(this.auraGeo, auraMat);
      aura.rotation.x = -Math.PI / 2;
      aura.scale.setScalar(0.36);
      aura.renderOrder = 5; // Render below hand glass so aura glows warmly through fingertip
      aura.visible = false;
      root.add(aura);
      auras.push(aura);
      auraMats.push(auraMat);
      this.disposables.push(auraMat);

      const badgeEntry = this.getOrCreateBadgeTexture(hand, String(f));
      const badgeMat = new THREE.SpriteMaterial({
        map: badgeEntry.tex,
        transparent: true,
        opacity: 0,
        depthTest: false,
        depthWrite: false,
      });
      const badge = new THREE.Sprite(badgeMat);
      badge.scale.set(0.265, 0.265, 1);
      badge.renderOrder = 20;
      badge.visible = false;
      root.add(badge);
      badges.push(badge);
      badgeMats.push(badgeMat);
      this.disposables.push(badgeMat);
    }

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
      auras,
      auraMats,
      badges,
      badgeMats,
      badgeHoldTimers: [0, 0, 0, 0, 0],
      chordBadge: null,
      chordCenterX: 0,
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
      targetWeight: 0,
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
      currentOpacity: 0.78,
      collisionX: 0,
      plannedX: startX,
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

      chains.push({
        finger: f,
        isThumb: f === 1,
        bones,
        restPosArm,
        restQuatArm,
        restPosAligned,
        restDirAligned: [d0, d1, d2],
        lengths: [l0, l1, l2],
        restYaw,
        currentTipLocal: initTipLocal.clone(),
        targetTipLocal: initTipLocal.clone(),
        aura: rig.auras[f - 1],
        auraMat: rig.auraMats[f - 1],
        badge: rig.badges[f - 1],
        badgeMat: rig.badgeMats[f - 1],
        currentGlow: 0,
        targetGlow: 0,
        isActive: false,
        targetVelocity: 0.65,
        lastActiveMidi: null,
        lastTipWorld: new THREE.Vector3(),
        lastJ1World: new THREE.Vector3(),
        lastJ2World: new THREE.Vector3(),
        lastStrikeY: WHITE_KEY_TOP_Y,
        lastKeyX: 0,
        lastKeyZ: 0,
        lastIsBlack: false,
        lastTheta0Deg: 0,
        lastTheta1Deg: 0,
        lastTheta2Deg: 0,
        lastPipBendDeg: 0,
        lastDipBendDeg: 0,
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
  ): void {
    const j0 = chain.restPosAligned[0];
    const [L0, L1, L2] = chain.lengths;
    const totalLen = L0 + L1 + L2;

    // Displacement from knuckle (j0) to target in aligned palm-local meters
    this.tmpVecA.subVectors(targetAligned, j0);

    // Compute lateral MCP splay relative to finger's anatomical rest yaw (wrapped to [-PI, PI])
    const horizDist = Math.hypot(this.tmpVecA.x, this.tmpVecA.z);
    const yawThreshold = chain.isActive ? 0.0005 : 0.008;
    let yaw = chain.isActive ? 0 : chain.restYaw;
    if (horizDist > yawThreshold) {
      const rawYaw = Math.atan2(this.tmpVecA.x, -this.tmpVecA.z);
      let deltaYaw = rawYaw - chain.restYaw;
      if (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      else if (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      const maxSplay = chain.isActive || chain.currentGlow > 0.03 || !!rig.upcomingByFinger[chain.finger]
        ? ACTIVE_MAX_SPLAY_RAD[chain.finger]
        : IDLE_MAX_SPLAY_RAD[chain.finger];
      const clampedOffset = Math.max(-maxSplay, Math.min(maxSplay, deltaYaw));
      yaw = chain.restYaw + clampedOffset;
    }

    // Sagittal plane basis: forward along splay direction, up = palm dorsal +Y
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    this.tmpForward.set(sinY, 0, -cosY);
    this.tmpSide.set(cosY, 0, sinY);

    // Project target into sagittal plane (sFwd, sUp); prevent non-thumb fingers folding backward
    let sFwd = this.tmpVecA.dot(this.tmpForward);
    const minFwd = chain.isActive ? 0.004 : 0.016;
    if (!chain.isThumb && sFwd < minFwd) {
      sFwd = minFwd;
    }
    let sUp = this.tmpVecA.y;

    // Natural flexor tendon coupling ratio (DIP flexion = gamma * PIP flexion)
    const gamma = chain.isThumb ? 0.40 : chain.finger === 5 ? 0.42 : 0.46;
    const uMax = Math.min(Math.PI * 0.68, (Math.PI / (1 + gamma)) * 0.92);
    const uMax2 = (1 + gamma) * uMax;
    const minArchX = L0 + L1 * Math.cos(uMax) + L2 * Math.cos(uMax2);
    const minArchY = -(L1 * Math.sin(uMax) + L2 * Math.sin(uMax2));
    const minReachable = Math.hypot(minArchX, minArchY);

    // Clamp radial distance strictly to reachable coupled-arch domain
    const maxTotal = totalLen * 0.992;
    const minTotal = Math.max(minReachable + 0.001, 0.018);
    let rTotal = Math.hypot(sFwd, sUp);
    if (rTotal > maxTotal) {
      const k = maxTotal / rTotal;
      sFwd *= k;
      sUp *= k;
      rTotal = maxTotal;
    } else if (rTotal < minTotal) {
      if (rTotal < 1e-4) {
        sFwd = minTotal * 0.8;
        sUp = -minTotal * 0.6;
      } else {
        const k = minTotal / rTotal;
        sFwd *= k;
        sUp *= k;
      }
      rTotal = minTotal;
    }

    // Solve strictly monotone scalar R(u) = rTotal for PIP flexion u >= 0 via 14-step bisection
    let lo = 0;
    let hi = uMax;
    let u = 0;
    if (rTotal < totalLen * 0.9999) {
      for (let iter = 0; iter < 14; iter++) {
        const mid = 0.5 * (lo + hi);
        const mid2 = (1 + gamma) * mid;
        const ax = L0 + L1 * Math.cos(mid) + L2 * Math.cos(mid2);
        const ay = -(L1 * Math.sin(mid) + L2 * Math.sin(mid2));
        if (Math.hypot(ax, ay) > rTotal) lo = mid;
        else hi = mid;
      }
      u = 0.5 * (lo + hi);
    }

    const u2 = (1 + gamma) * u;
    const archX = L0 + L1 * Math.cos(u) + L2 * Math.cos(u2);
    const archY = -(L1 * Math.sin(u) + L2 * Math.sin(u2));

    // Rigid sagittal orientation placing exact coupled arch onto (sFwd, sUp):
    // theta0 >= theta1 >= theta2 is guaranteed unconditionally!
    const psi = Math.atan2(sUp, sFwd);
    const theta0 = psi - Math.atan2(archY, archX);
    const theta1 = theta0 - u;
    const theta2 = theta0 - u2;

    chain.lastTheta0Deg = THREE.MathUtils.radToDeg(theta0);
    chain.lastTheta1Deg = THREE.MathUtils.radToDeg(theta1);
    chain.lastTheta2Deg = THREE.MathUtils.radToDeg(theta2);
    chain.lastPipBendDeg = THREE.MathUtils.radToDeg(u);
    chain.lastDipBendDeg = THREE.MathUtils.radToDeg(gamma * u);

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

    // Compute exact unit segment directions in aligned meter space
    this.tmpDir0.subVectors(this.tmpJ1, j0).normalize();
    this.tmpDir1.subVectors(this.tmpJ2, this.tmpJ1).normalize();
    this.tmpDir2.subVectors(this.tmpTip, this.tmpJ2).normalize();

    // Shortest-arc delta rotations from each rest bone direction -> solved direction
    this.tmpDelta0.setFromUnitVectors(chain.restDirAligned[0], this.tmpDir0);
    this.tmpDelta1.setFromUnitVectors(chain.restDirAligned[1], this.tmpDir1);
    this.tmpDelta2.setFromUnitVectors(chain.restDirAligned[2], this.tmpDir2);

    // Write back into flat GLB bones (converted from aligned meter space -> Armature local space)
    // Note: b0 (MCP / thumb CMC) keeps its exact rest position so it stays anchored to the palm!
    this.applyBoneTransform(rig, chain, 0, j0, this.tmpDelta0);
    this.applyBoneTransform(rig, chain, 1, this.tmpJ1, this.tmpDelta1);
    this.applyBoneTransform(rig, chain, 2, this.tmpJ2, this.tmpDelta2);
    this.applyBoneTransform(rig, chain, 3, this.tmpTip, this.tmpDelta2);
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
      rig.auras[i].visible = false;
      rig.badges[i].visible = false;
      rig.badgeMats[i].opacity = 0;
      rig.badgeHoldTimers[i] = 0;
      rig.lastBadgeMidi[i] = -1;
      rig.lastBadgeFinger[i] = -1;
      rig.lastBadgeLabel[i] = '';
    }
    rig.overlaysCleared = true;
  }

  /**
   * Sweep the score once, resolving reach at both attacks and releases. Each hand
   * keeps its shape through partial releases. Never edit playback or score notes.
   */
  private planHands(song: SongDefinition, mode: VisualizerSettings['handMode']): void {
    this.plannedSong = song;
    this.plannedMode = mode;
    const notes = song.notes.filter(n => mode === 'both' || n.hand === mode);
    const beats = new Set<number>();
    for (const n of notes) {
      beats.add(n.startBeat);
      beats.add(n.startBeat + n.durationBeats);
    }
    const left = this.leftRig;
    const right = this.rightRig;
    left.collisionX = right.collisionX = 0;
    left.lastSettled = right.lastSettled = false;
    this.clearRigOverlays(left);
    this.clearRigOverlays(right);
    left.poses.length = right.poses.length = 0;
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
      resolvePhysicalTwoHandNotes(effectiveActive, this.resolvedLeftNotes, this.resolvedRightNotes);
      keptActive.clear();
      for (let i = 0; i < this.resolvedLeftNotes.length; i++) {
        const n = this.resolvedLeftNotes[i];
        keptActive.add(n.id);
        if (n.hand !== 'left') rescuedHandById.set(n.id, 'left');
      }
      for (let i = 0; i < this.resolvedRightNotes.length; i++) {
        const n = this.resolvedRightNotes[i];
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
      this.addPose(left, this.resolvedLeftNotes, beat);
      this.addPose(right, this.resolvedRightNotes, beat);
    }
    this.planFingers(left, song);
    this.planFingers(right, song);

    // The incoming waterfall labels must preview the same fingering as the
    // hand. Keep score timing and the audio engine's source objects immutable.
    // For rolled chords, prefer each note's finger at the peak rolled-chord pose
    // so the waterfall always shows strictly monotonic, conflict-free chord fingers.
    const attacks = new Map<string, FingerNumber>();
    for (const rig of [left, right]) {
      for (const pose of rig.poses) {
        for (const n of pose.notes) {
          if (Math.abs(n.startBeat - pose.beat) < 1e-6) attacks.set(n.id, n.finger);
        }
      }
      for (const pose of rig.poses) {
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
          for (const n of ns) attacks.set(n.id, n.finger);
        }
      }
    }
    this.displaySong = {
      ...song,
      notes: song.notes.map(n => {
        const finger = attacks.get(n.id);
        return finger && finger !== n.finger ? { ...n, finger } : n;
      }),
    };
  }

  private addPose(rig: HandRig, notes: NoteEvent[], beat: number): void {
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
  private planFingers(rig: HandRig, song: SongDefinition): void {
    type Choice = { fingers: FingerNumber[]; x: number; cost: number; parent?: Choice };
    let choices: Choice[] = [];
    let prev: HandPose | undefined;
    const poses = rig.poses;
    const ROLL_STEP_MAX = 0.14 + 1e-6;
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

    for (let pi = 0; pi < poses.length; pi++) {
      const pose = poses[pi];
      const notes = pose.notes;
      const xs = notes.map(n => getCachedKeySpec(n.midi).x);
      const activeSpanX = xs[xs.length - 1] - xs[0];
      const activeSpanKeys = activeSpanX / WHITE_KEY_PITCH;
      const spanSemitones = notes.length > 1 ? notes[notes.length - 1].midi - notes[0].midi : 0;
      const wideT = Math.max(0, Math.min(1, (activeSpanKeys - 4.0) / 3.5));
      const targetPalmSpreadX = 1.0 + wideT * 0.42;
      pose.spread = targetPalmSpreadX;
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
      for (const fingers of FINGERINGS[rig.hand][notes.length]) {
        let spanSoftPenalty = 0;
        const missingThumbWide = activeSpanKeys >= 5.5 && !fingers.includes(1);
        const missingOctaveAnchors = spanSemitones >= 10 && (!fingers.includes(1) || !fingers.includes(5));
        const missingWideAnchors = spanSemitones >= 8 && (!fingers.includes(1) || (!fingers.includes(4) && !fingers.includes(5)));
        if (!allowFlexibleBridge) {
          if (missingThumbWide || missingOctaveAnchors || missingWideAnchors) continue;
        } else if (isRollBuildup[pi] === 0) {
          // Non-buildup bridge (e.g. peak rolled chord or sweeping arpeggio): strongly prefer
          // anatomical outer anchors while still allowing a swap-free held-note bridge.
          if (missingOctaveAnchors) spanSoftPenalty += 60;
          else if (missingWideAnchors) spanSoftPenalty += 28;
          if (missingThumbWide) spanSoftPenalty += 24;
        }
        let weightedPalmX = 0;
        for (let j = 0; j < notes.length; j++) {
          const offsetX = FINGER_SPREAD_X[fingers[j]] * rig.sign;
          weightedPalmX += xs[j] - offsetX * 0.9;
        }
        const weightSum = notes.length;
        if (activeSpanX > WHITE_KEY_PITCH * 4.0 && weightSum > 1) {
          const midpointX = (xs[0] + xs[xs.length - 1]) / 2 + 0.52 * WHITE_KEY_PITCH * rig.sign;
          weightedPalmX = weightedPalmX * 0.35 + midpointX * weightSum * 0.65;
        }
        const x = weightedPalmX / weightSum;
        let shape = spanSoftPenalty;
        for (let j = 0; j < notes.length; j++) {
          const reach = (xs[j] - x - FINGER_SPREAD_X[fingers[j]] * rig.sign * pose.spread) / WHITE_KEY_PITCH;
          shape += reach * reach + (fingers[j] === notes[j].finger ? 0 : 0.65);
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
                return Math.sign(m.midi - n.midi) === Math.sign(fingers[j] - f) * rig.sign &&
                  gap <= (REACH_MAX[fingers[j]] - REACH_MIN[f]) * 1.42 &&
                  gap >= (REACH_MIN[fingers[j]] - REACH_MAX[f]) * 1.42;
              })) {
                legato = true;
                break;
              }
            }
            if (!legato) penalty += 18;
            for (let j = 0; j < notes.length; j++) {
              for (let k = 0; k < prev.notes.length; k++) {
                const sameKey = notes[j].midi === prev.notes[k].midi;
                const sameFinger = fingers[j] === old.fingers[k];
                if (sameKey && !sameFinger) {
                  if (notes[j].id === prev.notes[k].id) {
                    const tightWeight = isBuildupTransition
                      ? 50000
                      : isTightRollStep
                        ? (notes.length >= 3 && prev.notes.length >= 3 ? 8000 : 2400)
                        : 240;
                    penalty += tightWeight;
                  } else {
                    penalty += 6;
                  }
                }
                if (!sameKey && sameFinger) penalty += 5;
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
      const thumbActive = pose.notes.some(n => n.finger === 1);
      const activeSpanX = getCachedKeySpec(pose.notes[pose.notes.length - 1].midi).x -
        getCachedKeySpec(pose.notes[0].midi).x;
      const isWideBlackChord = needsBlackReach && activeSpanX >= WHITE_KEY_PITCH * 4.2;
      const blackShiftZ = thumbNeedsBlack
        ? -0.66
        : isWideBlackChord
          ? -0.36
          : needsBlackReach
            ? -0.30
            : thumbActive
              ? -0.06
              : 0;
      pose.blackShift = blackShiftZ;
      if (best.parent) best = best.parent;
    }

    this.planTransfers(poses, rig.sign, song);
  }

  private planTransfers(poses: HandPose[], sign: number, song: SongDefinition): void {
    const key = (n: NoteEvent) => getCachedKeySpec(n.midi).x * sign / WHITE_KEY_PITCH;
    let pedal = 0;
    for (let i = 0; i < poses.length - 1; i++) {
      const pose = poses[i];
      const next = poses[i + 1];
      // A pedalled repeated key can stay under the finger. Bridge only tiny
      // articulation gaps otherwise. Preserve the original audio note-offs.
      const end = Math.max(...pose.notes.map(n => n.release));
      const gap = next.beat - end;
      while (pedal < song.pedalEvents.length && song.pedalEvents[pedal].endBeat < next.beat) pedal++;
      if (gap > 1e-6 && gap <= 0.5 && song.pedalEvents[pedal]?.startBeat <= end) {
        for (const n of pose.notes) {
          if (n.release < end - 1e-6) continue;
          if (gap <= 0.055 || next.notes.some(m => m.midi === n.midi)) {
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
        // Use the smallest spread that keeps the old contact on the way in.
        const shared = next.notes.concat(held[0]);
        const preferred = x * 0.65 + pose.x * sign / WHITE_KEY_PITCH * 0.35;
        for (let step = 0; step <= 6; step++) {
          const scale = Math.min(1.42, next.spread + step * 0.07);
          const lo = Math.max(...shared.map(n => key(n) - REACH_MAX[n.finger] * scale));
          const hi = Math.min(...shared.map(n => key(n) - REACH_MIN[n.finger] * scale));
          if (lo <= hi) {
            next.spread = scale;
            next.x = THREE.MathUtils.clamp(preferred, lo, hi) * sign * WHITE_KEY_PITCH;
            break;
          }
          if (scale === 1.42) break;
        }
      }
      const dist = Math.abs(next.x - pose.x) / WHITE_KEY_PITCH;
      // Leave each attack a contact phase, even in dense arpeggios.
      const travelSeconds = 0.095 + Math.min(0.14, dist * 0.012);
      pose.travel = Math.min((next.beat - pose.beat) * 0.85, travelSeconds * song.bpm / 60);
      for (const n of pose.notes) {
        const dest = next.notes.find(m => m.finger === n.finger);
        if (dest?.midi === n.midi) continue;
        const reach = (key(n) - next.x * sign / WHITE_KEY_PITCH) / next.spread;
        const overflow = Math.max(REACH_MIN[n.finger] - reach, reach - REACH_MAX[n.finger]);
        const lift = Math.max(
          dest ? 0.60 : 0,
          overflow > 0.001 ? Math.min(0.85, 0.32 + overflow * 0.15) : 0,
        );
        if (lift > 0) {
          n.release = Math.min(n.release, next.beat - pose.travel * lift);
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
    for (const rig of [this.leftRig, this.rightRig]) {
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
      rig.motion = pose && next ? THREE.MathUtils.smoothstep(beat, next.beat - pose.travel, next.beat) : 0;
      if (!pose || (settings.handMode !== 'both' && rig.hand !== settings.handMode)) continue;
      if (articulate) {
        for (const n of pose.notes) {
          // Single-hand practice must not sustain any rescued note into a rest.
          const release = settings.handMode === 'both'
            ? n.release : Math.min(n.release, n.startBeat + n.durationBeats);
          if (beat < release) this.contacts.push(n);
        }
      } else {
        const active = rig.sign === 1 ? this.resolvedRightNotes : this.resolvedLeftNotes;
        for (const n of active) this.contacts.push(pose.notes.find(m => m.id === n.id) ?? n);
      }
    }
    return { ...snapshot, activeNotes: this.contacts, displaySong: this.displaySong ?? song };
  }

  private updateFingerBadge(
    rig: HandRig,
    idx: number,
    badge: THREE.Sprite,
    badgeMat: THREE.SpriteMaterial,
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
    // Reuse a single sprite in all three paths (mesh, loading, badges only).
    // Never carry the previous chord into a new fingering through the fade timer.
    if (rig.chordBadge) {
      rig.badgeHoldTimers[idx] = 0;
      badge.visible = idx === 0;
      if (idx === 0) {
        const entry = rig.chordBadge;
        badgeMat.map = entry.tex;
        badgeMat.opacity = 0.98;
        const height = 0.4;
        badge.scale.set(height * entry.aspect, height, 1);
        badge.position.set(rig.chordCenterX, WHITE_KEY_TOP_Y + 0.62, KEY_FRONT_Z - 0.55);
        rig.overlaysCleared = false;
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
        if (badgeMat.map !== entry.tex) {
          badgeMat.map = entry.tex;
        }
        const badgeH = 0.265;
        badge.scale.set(badgeH * entry.aspect, badgeH, 1);
        badge.position.set(posX, posY, posZ);
        badge.visible = true;
        if (isPlaying) {
          badgeMat.opacity += (0.98 - badgeMat.opacity) * (1 - Math.exp(-dt / 0.025));
        } else {
          badgeMat.opacity = 0.98;
        }
        rig.badgeHoldTimers[idx] = holdDuration;
        rig.overlaysCleared = false;
        return false;
      }
    }

    if (badgeMode !== 'none' && holdDuration > 0 && rig.badgeHoldTimers[idx] > 0) {
      rig.badgeHoldTimers[idx] = Math.max(0, rig.badgeHoldTimers[idx] - dt);
      const t = rig.badgeHoldTimers[idx] / holdDuration;
      badgeMat.opacity = Math.min(badgeMat.opacity, 0.98 * THREE.MathUtils.smoothstep(t, 0, 1));
      if (badgeMode === 'finger' && rig.loaded && rig.palmGroup.visible) {
        badge.position.set(posX, posY, posZ);
      }
      badge.visible = t > 0.03;
      rig.overlaysCleared = false;
      return true; // still animating fade-out
    }

    if (badge.visible || badgeMat.opacity !== 0 || rig.badgeHoldTimers[idx] !== 0) {
      badge.visible = false;
      badgeMat.opacity = 0;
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

    const inputsChanged =
      rig.lastBeat !== snapshot.currentBeat ||
      rig.lastIsPlaying !== snapshot.isPlaying ||
      rig.lastMuted !== isMutedByPractice ||
      rig.lastActiveSig !== activeSig ||
      rig.lastUpcomingSig !== upcomingSig ||
      rig.lastSettingsSig !== settingsSig ||
      rig.lastBadgeKeySig !== keySigStr;

    rig.inputsChanged = inputsChanged;

    // Use the pitches actually held after reach resolution, including sustained keys.
    if (rig.lastActiveSig !== activeSig || rig.lastBadgeMode !== badgeMode ||
        rig.lastBadgeKeySig !== keySigStr || rig.lastMuted !== isMutedByPractice) {
      rig.chordBadge = null;
      if (badgeMode !== 'finger' && badgeMode !== 'none' && activeNotes.length >= 3) {
        const symbol = detectChordSymbol(activeNotes.map((n) => n.midi), keySignature);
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
        if (rig.auras[idx].visible) rig.auras[idx].visible = false;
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
            rig.badges[idx],
            rig.badgeMats[idx],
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
    rig.targetRest = isMutedByPractice ? 1 : hasActive ? 0 : THREE.MathUtils.smoothstep(nextBeatDist, 0.55, 2.6);
    rig.hasCrossover = activeNotes.some(n => n.isCrossover);
    let maxVel = 0;
    let activeXSum = 0;
    for (const n of activeNotes) {
      activeXSum += getCachedKeySpec(n.midi).x;
      maxVel = Math.max(maxVel, settings.showDynamics ? normalizeVelocity(n.velocity) : 0.72);
    }
    rig.activeMeanX = hasActive ? activeXSum / activeNotes.length : rig.palmCenter.x;
    rig.targetWeight = maxVel;

    const t = rig.motion;
    if (pose && next) {
      rig.targetPalmX = THREE.MathUtils.lerp(pose.x, next.x, t);
      rig.targetPalmSpreadX = THREE.MathUtils.lerp(pose.spread, next.spread, t);
      rig.crossoverArc = 4 * t * (1 - t) * Math.min(1, Math.abs(next.x - pose.x) / (5 * WHITE_KEY_PITCH));
    }
    rig.plannedX = rig.targetPalmX;
    const blackShiftZ = pose && next ? THREE.MathUtils.lerp(pose.blackShift, next.blackShift, t) : 0;
    const wideT = (rig.targetPalmSpreadX - 1) / 0.42;
    const wideArchDropY = wideT * 0.04;
    const blackLiftY = Math.min(1, Math.max(0, -blackShiftZ - 0.04) / 0.18) * BLACK_KEY_HEIGHT * 0.55;
    const restLiftY = rig.restFactor * 0.10;
    const weightDropY = settings.showDynamics ? rig.weightImpulse * 0.028 : 0.014;
    const crossoverLiftY = rig.crossoverArc * 0.12;
    rig.targetPalmY = Math.max(
      WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET,
      WHITE_KEY_TOP_Y + 0.40 - wideArchDropY + blackLiftY + restLiftY + crossoverLiftY - weightDropY,
    );
    rig.targetPalmZ = KEY_FRONT_Z + 1.24 + blackShiftZ + rig.restFactor * 0.08;

    return true;
  }

  /**
   * Pass 2: prevent left and right palms/wrists from overlapping when close together,
   * and lift the crossing hand cleanly during true hand-crossing phrases.
   */
  private applyTwoHandCollisionAvoidance(left: HandRig, right: HandRig): void {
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
    const gap = rawRight - rawLeft;
    if (gap >= MIN_PALM_SEPARATION_X) return;

    const deficit = MIN_PALM_SEPARATION_X - gap;

    if (left.hasActive && !right.hasActive) {
      // Keep active left hand centered; gently nudge idle right hand outward
      right.targetPalmX = rawRight + deficit;
      const pushR = right.targetPalmX - rawRight;
      right.targetYaw = Math.min(0.18, (pushR / (WHITE_KEY_PITCH * 2.4)) * 0.16);
      return;
    }

    if (right.hasActive && !left.hasActive) {
      // Keep active right hand centered; gently nudge idle left hand outward
      left.targetPalmX = rawLeft - deficit;
      const pushL = rawLeft - left.targetPalmX;
      left.targetYaw = -Math.min(0.18, (pushL / (WHITE_KEY_PITCH * 2.4)) * 0.16);
      return;
    }

    // Limit the *offset*, not the distance to the key centroid. At the
    // separation threshold both corrections must tend continuously to zero.
    const push = Math.min(deficit * 0.5, MAX_PUSH_REACH_OFFSET_X);
    left.targetPalmX -= push;
    right.targetPalmX += push;

    const yaw = Math.min(MAX_COLLISION_YAW_RAD, push / (WHITE_KEY_PITCH * 2.2) * 0.24);
    left.targetYaw = -yaw;
    right.targetYaw = yaw;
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
      IDLE_FEATHER_X,
      IDLE_FEATHER_Z,
    );
    if (surfY <= 0) return;
    const minTipY = surfY + FINGER_TIP_SKIN_RADIUS[finger] + hoverMargin;
    if (this.tmpClearWorld.y < minTipY) {
      this.tmpClearWorld.y = minTipY;
      tipLocal
        .copy(this.tmpClearWorld)
        .sub(rig.palmCenter)
        .applyQuaternion(this.tmpInvPalmQuat);
      tipLocal.x *= invScaleX;
      tipLocal.y *= INV_HAND_SCALE;
      tipLocal.z *= INV_HAND_SCALE;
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
  ): void {
    const f = chain.finger;
    const rX = FINGER_FOOTPRINT_RX[f];
    const rZ = FINGER_FOOTPRINT_RZ[f];
    for (let pass = 0; pass < 2; pass++) {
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

      this.tmpTipWorld.y += lift;
      this.tmpSolvedTipLocal
        .copy(this.tmpTipWorld)
        .sub(rig.palmCenter)
        .applyQuaternion(this.tmpInvPalmQuat);
      this.tmpSolvedTipLocal.x *= invScaleX;
      this.tmpSolvedTipLocal.y *= INV_HAND_SCALE;
      this.tmpSolvedTipLocal.z *= INV_HAND_SCALE;
      this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, desiredPhi);
    }
  }

  /**
   * Pass 3: smooth damped palm kinematics, shader uniforms, 5-finger IK, auras, and badges.
   */
  private solveAndRenderHandRig(
    rig: HandRig,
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

    const restRate = 1 - Math.exp(-dt / (hasActive ? 0.08 : 0.22));
    rig.restFactor += (targetRest - rig.restFactor) * restRate;

    const weightRate = 1 - Math.exp(-dt / (hasActive ? 0.035 : 0.18));
    rig.weightImpulse += (targetWeight - rig.weightImpulse) * weightRate;

    // Subtle, steady anatomical pronation / roll & level wrist pitch (never tilting pinky side into keys)
    rig.targetRoll =
      -rig.sign * (0.008 + rig.crossoverArc * 0.05) +
      Math.max(-0.06, Math.min(0.06, (rig.targetPalmX - rig.palmCenter.x) * 0.04));
    rig.targetPitch =
      0.010 + rig.restFactor * 0.02 + (settings.showDynamics ? -rig.weightImpulse * 0.010 : 0);

    // X and spread already follow a beat-timed ease. Filtering them again
    // would leave the knuckles behind their keys at the instant of attack.
    const plannedX = rig.plannedX;
    rig.collisionX += (rig.targetPalmX - plannedX - rig.collisionX) * (1 - Math.exp(-dt / 0.05));
    rig.palmCenter.x = plannedX + rig.collisionX;
    // Reserve depth for black keys until the last actual finger lifts.
    for (const n of rig.activeNotes) {
      const spec = getCachedKeySpec(n.midi);
      const finger = n.finger;
      const minReach = spec.isBlack && finger === 1 ? -3.0 : REACH_MIN[finger];
      const unit = rig.targetPalmSpreadX * WHITE_KEY_PITCH;
      rig.palmCenter.x = rig.sign * THREE.MathUtils.clamp(
        rig.sign * rig.palmCenter.x,
        rig.sign * spec.x - REACH_MAX[finger] * unit,
        rig.sign * spec.x - minReach * unit,
      );
      if (spec.isBlack && finger === 1) {
        rig.targetPalmZ = Math.min(rig.targetPalmZ, KEY_FRONT_Z + 1.24 - 0.66);
      }
    }

    // Keep target palm height high enough that the ulnar/palm underside never dips below white keys
    this.tmpTargetEuler.set(rig.targetPitch, rig.targetYaw, rig.targetRoll, 'YXZ');
    this.tmpTargetQuat.setFromEuler(this.tmpTargetEuler);
    this.tmpTargetCenter.set(rig.palmCenter.x, rig.targetPalmY, rig.targetPalmZ);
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

    rig.palmCenter.y += (rig.targetPalmY - rig.palmCenter.y) * (1 - Math.exp(-dt / 0.045));
    rig.palmCenter.z += (rig.targetPalmZ - rig.palmCenter.z) * (1 - Math.exp(-dt / 0.045));
    rig.currentPalmSpreadX = rig.targetPalmSpreadX;
    rig.currentRoll += (rig.targetRoll - rig.currentRoll) * (1 - Math.exp(-dt / 0.12));
    rig.currentYaw += (rig.targetYaw - rig.currentYaw) * (1 - Math.exp(-dt / 0.095));
    rig.currentPitch += (rig.targetPitch - rig.currentPitch) * (1 - Math.exp(-dt / 0.12));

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
    rig.currentOpacity += (targetOpacity - rig.currentOpacity) * (1 - Math.exp(-dt / 0.14));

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

    // Track whether all damped channels converged while paused
    let converged =
      !snapshot.isPlaying &&
      rig.loaded &&
      Math.abs(rig.targetPalmX - plannedX - rig.collisionX) < 1e-3 &&
      Math.abs(rig.targetPalmY - rig.palmCenter.y) < 1e-3 &&
      Math.abs(rig.targetPalmZ - rig.palmCenter.z) < 1e-3 &&
      Math.abs(rig.targetPalmSpreadX - rig.currentPalmSpreadX) < 1e-3 &&
      Math.abs(rig.targetRoll - rig.currentRoll) < 1e-3 &&
      Math.abs(rig.targetYaw - rig.currentYaw) < 1e-3 &&
      Math.abs(rig.targetPitch - rig.currentPitch) < 1e-3 &&
      Math.abs(targetOpacity - rig.currentOpacity) < 1e-3 &&
      Math.abs(targetRest - rig.restFactor) < 1e-3 &&
      Math.abs(targetWeight - rig.weightImpulse) < 1e-3;

    // While GLB is still loading, render floating active note pills above pressed keys
    if (!showHandMesh || !rig.loaded) {
      for (let f = 1 as FingerNumber; f <= 5; f = (f + 1) as FingerNumber) {
        const idx = f - 1;
        if (rig.auras[idx].visible) rig.auras[idx].visible = false;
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
            rig.badges[idx],
            rig.badgeMats[idx],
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
    const secondsToAttack = upcoming
      ? Math.max(0, upcoming.beat - snapshot.currentBeat) * 60 / snapshot.effectiveBpm
      : Infinity;
    const tipRateIdle = 1 - Math.exp(-dt / 0.048);
    const glowRate = 1 - Math.exp(-dt / 0.06);

    for (let i = 0; i < rig.chains.length; i++) {
      const chain = rig.chains[i];
      const f = chain.finger;
      const activeNote = rig.activeByFinger[f];
      const upcomingNote = rig.upcomingByFinger[f];
      const restCurve = REST_CURVE_LOCAL[f];

      // Default relaxed C-arch dome hover target in aligned palm-local meters
      // (interpolating in palm-local space keeps resting fingers rigid during palm glides — no jelly lag)
      const j0Aligned = chain.restPosAligned[0];
      chain.targetTipLocal.set(
        j0Aligned.x + restCurve.dx * rig.sign * -1, // thumb dx moves inward toward -X (RH) / +X (LH)
        j0Aligned.y + restCurve.dy + rig.restFactor * 0.008,
        j0Aligned.z + restCurve.dz,
      );

      let desiredPhi = restCurve.phiDeg;

      if (activeNote) {
        keyboard.getKeyStrikePoint(activeNote.midi, this.tmpVecB);
        const spec = getCachedKeySpec(activeNote.midi);
        if (spec.isBlack) {
          // Thumb touches near the front lip of black keys; fingers 2..5 land comfortably on the black key surface
          this.tmpVecB.z = chain.isThumb
            ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.07
            : this.tmpVecB.z - 0.04;
        } else {
          // Natural ergonomic piano landing depths across fingers 1..5 on white keys
          this.tmpVecB.z = KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
        }
        // Fingertip pad elevation matched to real GLB distal thickness so pad contacts key cleanly without sinking in
        chain.lastStrikeY = this.tmpVecB.y;
        this.tmpVecB.y += ACTIVE_TIP_Y_PAD[f];
        chain.lastActiveMidi = activeNote.midi;
        chain.lastKeyX = spec.x;
        chain.lastKeyZ = this.tmpVecB.z;
        chain.lastIsBlack = spec.isBlack;
        // Convert world strike target into current palm-local aligned meters (accounting for spreadX)
        chain.targetTipLocal
          .copy(this.tmpVecB)
          .sub(rig.palmCenter)
          .applyQuaternion(this.tmpInvPalmQuat);
        chain.targetTipLocal.x *= invScaleX;
        chain.targetTipLocal.y *= INV_HAND_SCALE;
        chain.targetTipLocal.z *= INV_HAND_SCALE;
        // Slide the fingertip naturally along the key's Z axis within the physical key surface
        // so neither overextension nor cramped claw-folding occurs when the palm shifts for black keys.
        const delta = this.tmpVecA.subVectors(chain.targetTipLocal, j0Aligned);
        const [a, b, c] = chain.lengths;
        const totalL = a + b + c;
        const lateralSq = delta.x * delta.x + delta.y * delta.y;
        const maxReach = totalL * 0.985;
        const maxDepth = Math.sqrt(Math.max(0, maxReach * maxReach - lateralSq));
        const minComfortR = totalL * (chain.isThumb ? 0.82 : chain.finger === 5 ? 0.87 : 0.88);
        const minComfortDepth = Math.sqrt(Math.max(0, minComfortR * minComfortR - lateralSq));
        const idealR = totalL * (chain.isThumb ? 0.92 : chain.finger === 5 ? 0.93 : 0.925);
        const idealDepth = Math.sqrt(Math.max(0, idealR * idealR - lateralSq));
        const currentDepth = -delta.z;
        let desiredDepth = currentDepth;
        if (currentDepth > maxDepth) {
          desiredDepth = maxDepth;
        } else if (currentDepth < minComfortDepth) {
          desiredDepth = Math.min(maxDepth, idealDepth);
        }
        const keyFrontLimit = spec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.04 : KEY_FRONT_Z - 0.05;
        const keyBackLimit = spec.isBlack ? KEY_BACK_Z + 0.10 : KEY_BACK_Z + 0.20;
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
        if (upcomingNote && upcoming) {
          // Prepare the *landing shape* relative to the future wrist, even if
          // the key is still well outside the current hand's reach.
          const prepare = 1 - THREE.MathUtils.smoothstep(secondsToAttack, 0.04, 0.22);
          if (prepare > 0) {
            keyboard.getKeyStrikePoint(upcomingNote.midi, this.tmpVecB);
            const spec = getCachedKeySpec(upcomingNote.midi);
            if (!spec.isBlack) this.tmpVecB.z = KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
            this.tmpVecB.x -= upcoming.x;
            this.tmpVecB.y += FINGER_TIP_SKIN_RADIUS[f] + 0.018 + Math.min(0.12, secondsToAttack * 1.0) - rig.palmCenter.y;
            this.tmpVecB.z -= rig.palmCenter.z;
            this.tmpVecB.applyQuaternion(this.tmpInvPalmQuat).multiplyScalar(INV_HAND_SCALE);
            this.tmpVecB.x /= upcoming.spread;
            chain.targetTipLocal.lerp(this.tmpVecB, prepare);
            desiredPhi = THREE.MathUtils.lerp(desiredPhi, chain.isThumb ? 12 : spec.isBlack ? 34 : 44, prepare);
            chain.targetGlow = 0.14 * prepare;
          }
        }
      }

      // A pressed finger is constrained to the key. Idle fingers smoothly clear
      // white & black key surfaces and approach their landing shape continuously.
      const idleHoverMargin =
        !chain.isActive && upcomingNote
          ? THREE.MathUtils.lerp(0.014, IDLE_HOVER_MARGIN, THREE.MathUtils.smoothstep(secondsToAttack, 0.02, 0.14))
          : IDLE_HOVER_MARGIN;
      if (!chain.isActive) {
        this.liftIdleTipLocalAboveKeys(rig, f, chain.targetTipLocal, scaleX, invScaleX, idleHoverMargin);
      }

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
      } else {
        this.tmpSolvedTipLocal.copy(chain.currentTipLocal);
        this.liftIdleTipLocalAboveKeys(rig, f, this.tmpSolvedTipLocal, scaleX, invScaleX, idleHoverMargin);
        this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, desiredPhi);
        this.applyIdleFingerClearance(rig, chain, desiredPhi, scaleX, invScaleX, idleHoverMargin);
      }

      // Compute exact solved fingertip, DIP & PIP positions in world space (accounting for spreadX)
      this.tmpTipWorld
        .set(this.tmpTip.x * scaleX, this.tmpTip.y * HAND_SCALE, this.tmpTip.z * HAND_SCALE)
        .applyQuaternion(this.tmpPalmQuat)
        .add(rig.palmCenter);
      chain.lastTipWorld.copy(this.tmpTipWorld);
      this.tmpJ2World
        .set(this.tmpJ2.x * scaleX, this.tmpJ2.y * HAND_SCALE, this.tmpJ2.z * HAND_SCALE)
        .applyQuaternion(this.tmpPalmQuat)
        .add(rig.palmCenter);
      chain.lastJ2World.copy(this.tmpJ2World);
      this.tmpJ1World
        .set(this.tmpJ1.x * scaleX, this.tmpJ1.y * HAND_SCALE, this.tmpJ1.z * HAND_SCALE)
        .applyQuaternion(this.tmpPalmQuat)
        .add(rig.palmCenter);
      chain.lastJ1World.copy(this.tmpJ1World);

      // Soft key-surface pressure aura glow under active fingertips
      const auraVisible = chain.currentGlow > 0.02;
      chain.aura.visible = auraVisible;
      if (auraVisible) {
        const auraY = activeNote
          ? Math.max(WHITE_KEY_TOP_Y + 0.008, this.tmpTipWorld.y - 0.032)
          : Math.max(WHITE_KEY_TOP_Y + 0.008, this.tmpTipWorld.y - 0.05);
        chain.aura.position.set(this.tmpTipWorld.x, auraY, this.tmpTipWorld.z);
        const auraScale = 0.24 + chain.currentGlow * 0.4;
        chain.aura.scale.setScalar(auraScale);
        chain.auraMat.opacity = Math.min(0.86, chain.currentGlow * 0.72);
        rig.overlaysCleared = false;
      }

      // Crisp floating capsule badge above active fingertips (finger / solfege / note / jianpu)
      const idx = f - 1;
      const badgeNote = chain.isActive ? activeNote : null;
      if (
        this.updateFingerBadge(
          rig,
          idx,
          chain.badge,
          chain.badgeMat,
          badgeNote,
          f,
          badgeMode,
          snapshot.isPlaying,
          dt,
          this.tmpTipWorld.x,
          Math.max(this.tmpTipWorld.y + 0.34, this.tmpJ1World.y + 0.2),
          this.tmpTipWorld.z - 0.02,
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

  public update(
    dt: number,
    snapshot: PlaybackSnapshot,
    settings: VisualizerSettings,
    keyboard: PianoKeyboard3D,
    keySignature?: KeySignature,
  ): void {
    const needsGroup = settings.showHands || settings.noteBadgeMode !== 'none';
    this.group.visible = needsGroup;
    if (!needsGroup) return;

    const muteLeft = settings.handMode === 'right';
    const muteRight = settings.handMode === 'left';

    // Resolve two-hand physical reach once per frame (shared contract with keyboard & waterfall)
    resolvePhysicalTwoHandNotes(
      snapshot.activeNotes,
      this.resolvedLeftNotes,
      this.resolvedRightNotes,
    );

    // Pass 1: gather per-hand note targets & raw desired palm positions
    const runLeft = this.prepareHandRigTarget(
      this.leftRig,
      dt,
      snapshot,
      settings,
      keyboard,
      muteLeft,
      keySignature,
    );
    const runRight = this.prepareHandRigTarget(
      this.rightRig,
      dt,
      snapshot,
      settings,
      keyboard,
      muteRight,
      keySignature,
    );

    if (!runLeft && !runRight) return;

    // Skip Pass 2 & Pass 3 completely when paused and both hands have already converged
    if (
      !snapshot.isPlaying &&
      !this.leftRig.inputsChanged &&
      !this.rightRig.inputsChanged &&
      (!runLeft || this.leftRig.lastSettled) &&
      (!runRight || this.rightRig.lastSettled)
    ) {
      return;
    }

    // Pass 2: enforce two-hand collision avoidance or clean crossing clearance
    if (runLeft && runRight && !muteLeft && !muteRight) {
      this.applyTwoHandCollisionAvoidance(this.leftRig, this.rightRig);
    }

    // Pass 3: smooth kinematics, uniforms, 5-finger IK, auras, and badges
    if (runLeft) {
      this.solveAndRenderHandRig(
        this.leftRig,
        dt,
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
        dt,
        snapshot,
        settings,
        keyboard,
        muteRight,
        keySignature,
      );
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
    this.badgeTextures.clear();
    this.measureCanvas.width = 0;
    this.measureCanvas.height = 0;
    this.measureCtx = null;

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
    this.contacts.length = 0;
    this.resolvedLeftNotes.length = 0;
    this.resolvedRightNotes.length = 0;
    this.group.clear();
  }
}
