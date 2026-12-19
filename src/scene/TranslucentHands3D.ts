import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type {
  FingerNumber,
  Hand,
  KeySignature,
  NoteEvent,
  PlaybackSnapshot,
  VisualizerSettings,
} from '../types/piano';
import {
  formatNoteBadgeText,
  getSongMidiBounds,
  BLACK_KEY_HEIGHT,
  KEY_FRONT_Z,
  WHITE_KEY_PITCH,
  WHITE_KEY_TOP_Y,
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
  1: -0.24, // thumb rests closer to front lip
  2: -0.5,
  3: -0.56, // longest finger lands slightly deeper
  4: -0.48,
  5: -0.36,
};

/** Natural pianist C-arch resting tip offsets relative to each knuckle (j0) in palm-aligned meters. */
const REST_CURVE_LOCAL: Readonly<
  Record<FingerNumber, { dx: number; dy: number; dz: number; phiDeg: number }>
> = {
  // Thumb rests softly slightly forward & outward, hovering on its side pad
  1: { dx: 0.022, dy: -0.020, dz: -0.058, phiDeg: 12 },
  2: { dx: 0.001, dy: -0.028, dz: -0.052, phiDeg: 30 },
  3: { dx: 0.0, dy: -0.030, dz: -0.056, phiDeg: 33 },
  4: { dx: -0.001, dy: -0.028, dz: -0.053, phiDeg: 32 },
  5: { dx: -0.003, dy: -0.024, dz: -0.044, phiDeg: 28 },
};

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
const MAX_PUSH_REACH_OFFSET_X = WHITE_KEY_PITCH * 1.45; // 0.351 scene units (prevents pulling fingers off keys)
const MAX_COLLISION_YAW_RAD = 0.26; // ~15 deg gentle outward wrist V-angle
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
  /** Last solved active fingertip telemetry for read-only alignment audit (zero per-frame allocs). */
  lastActiveMidi: number | null;
  lastTipWorld: THREE.Vector3;
  lastKeyX: number;
  lastKeyZ: number;
  lastIsBlack: boolean;
}

interface HandRig {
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
  solvedActiveNotes: NoteEvent[];
  solvedFingers: FingerNumber[];
  upcomingNotes: NoteEvent[];
  activeByFinger: Array<NoteEvent | null>;
  effectiveFinger: number[];
  upcomingByFinger: Array<NoteEvent | null>;
  /** Pass 1 computed frame inputs for Pass 2 two-hand constraint */
  inputsChanged: boolean;
  hasActive: boolean;
  activeMeanX: number;
  activeSpanKeys: number;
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
  lastPalmTargetX: number;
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
  private readonly measureCtx: CanvasRenderingContext2D | null;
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
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpSide = new THREE.Vector3();

  // Reusable zero-allocation scratch buffers for ergonomic hand-shape solver
  private readonly resolvedLeftNotes: NoteEvent[] = [];
  private readonly resolvedRightNotes: NoteEvent[] = [];
  private readonly solverXs: number[] = [];
  private readonly solverUsedFinger = new Uint8Array(6);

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
    this.measureCtx = document.createElement('canvas').getContext('2d');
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
      solvedActiveNotes: [],
      solvedFingers: [],
      upcomingNotes: [],
      activeByFinger: [null, null, null, null, null, null],
      effectiveFinger: [0, 1, 2, 3, 4, 5],
      upcomingByFinger: [null, null, null, null, null, null],
      inputsChanged: true,
      hasActive: false,
      activeMeanX: startX,
      activeSpanKeys: 0,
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
      lastPalmTargetX: startX,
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
      return;
    }

    const skinnedMesh: THREE.SkinnedMesh = sourceMesh;
    const wristBone = boneByName.get('wrist');
    if (!wristBone) {
      console.warn(`[TranslucentHands3D] Missing wrist bone in ${rig.hand} hand GLB.`);
      return;
    }

    // Track original GLB geometries/materials for disposal
    this.disposables.push(skinnedMesh.geometry);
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
        lastKeyX: 0,
        lastKeyZ: 0,
        lastIsBlack: false,
      });
    }

    rig.chains = chains;
    rig.loaded = true;
    rig.lastSettled = false;
  }

  /**
   * Analytic 3-link curved piano-finger IK in aligned wrist-origin meter space.
   * Preserves exact GLB bone lengths (`L0, L1, L2`) with zero stretching, zero twisting,
   * and anatomical lateral splay limits.
   */
  private solveFingerChain(
    rig: HandRig,
    chain: FingerChain,
    targetAligned: THREE.Vector3,
    phiDeg: number,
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
      const maxSplay = chain.isActive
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
    const minFwd = chain.isActive ? 0.002 : 0.012;
    if (!chain.isThumb && sFwd < minFwd) {
      sFwd = minFwd;
    }
    let sUp = this.tmpVecA.y;

    // Clamp radial distance to prevent stretching or singularity collapse
    const maxTotal = totalLen * 0.988;
    const minTotal = Math.max(0.015, Math.abs(L0 - L1) + L2 * 0.25);
    let rTotal = Math.hypot(sFwd, sUp);
    if (rTotal > maxTotal) {
      const k = maxTotal / rTotal;
      sFwd *= k;
      sUp *= k;
      rTotal = maxTotal;
    } else if (rTotal < minTotal) {
      if (rTotal < 1e-4) {
        sFwd = minTotal * 0.6;
        sUp = -minTotal * 0.8;
      } else {
        const k = minTotal / rTotal;
        sFwd *= k;
        sUp *= k;
      }
      rTotal = minTotal;
    }

    // Smoothly blend distal phalanx pitch (phi) flatter when stretched far, steeper when arched close
    const stretchT = Math.max(0, Math.min(1, (rTotal / totalLen - 0.56) / 0.36));
    const phiMin = chain.isThumb ? 5 : 16;
    const phiRad = THREE.MathUtils.degToRad(
      THREE.MathUtils.lerp(phiDeg, phiMin, stretchT),
    );

    // Back-project from fingertip along distal link (L2) to locate the 2-bone target (DIP = j2)
    let p2Fwd = sFwd - L2 * Math.cos(phiRad);
    let p2Up = sUp + L2 * Math.sin(phiRad);

    // Ensure 2-bone target is strictly reachable by (L0, L1)
    const max2 = (L0 + L1) * 0.992;
    const min2 = Math.abs(L0 - L1) + 0.003;
    let d2 = Math.hypot(p2Fwd, p2Up);

    if (d2 > max2) {
      // Gently flatten distal angle toward target direction if arch angle pushed DIP out of reach
      const dirAngle = Math.atan2(-sUp, sFwd);
      const blendPhi = THREE.MathUtils.lerp(phiRad, dirAngle, 0.72);
      p2Fwd = sFwd - L2 * Math.cos(blendPhi);
      p2Up = sUp + L2 * Math.sin(blendPhi);
      d2 = Math.hypot(p2Fwd, p2Up);
      if (d2 > max2) {
        const k = max2 / d2;
        p2Fwd *= k;
        p2Up *= k;
        d2 = max2;
      }
    } else if (d2 < min2) {
      const k = min2 / Math.max(1e-4, d2);
      p2Fwd *= k;
      p2Up *= k;
      d2 = min2;
    }

    // Law of cosines in sagittal plane, choosing dorsal-UP (convex pianist arch) elbow/PIP solution
    const baseAngle = Math.atan2(p2Up, p2Fwd);
    const cosAlpha = THREE.MathUtils.clamp(
      (L0 * L0 + d2 * d2 - L1 * L1) / (2 * L0 * d2),
      -1,
      1,
    );
    const alpha = Math.acos(cosAlpha);
    const theta0 = baseAngle + alpha; // +alpha lifts PIP joint dorsally UP (+Y)!

    // Reconstruct exact joint positions in sagittal plane -> aligned meter space
    const j1Fwd = L0 * Math.cos(theta0);
    const j1Up = L0 * Math.sin(theta0);

    // Place j1, j2, tip exactly along L0, L1, L2
    this.tmpJ1
      .copy(j0)
      .addScaledVector(this.tmpForward, j1Fwd)
      .addScaledVector(WORLD_UP, j1Up);

    this.tmpJ2
      .copy(j0)
      .addScaledVector(this.tmpForward, p2Fwd)
      .addScaledVector(WORLD_UP, p2Up);

    // Guarantee exact L2 segment length from j2 to tip
    this.tmpVecB
      .copy(j0)
      .addScaledVector(this.tmpForward, sFwd)
      .addScaledVector(WORLD_UP, sUp)
      .sub(this.tmpJ2);
    const len2 = this.tmpVecB.length();
    if (len2 > 1e-5) {
      this.tmpVecB.multiplyScalar(L2 / len2);
    } else {
      this.tmpVecB
        .copy(this.tmpForward)
        .multiplyScalar(L2 * Math.cos(phiRad))
        .addScaledVector(WORLD_UP, -L2 * Math.sin(phiRad));
    }
    this.tmpTip.copy(this.tmpJ2).add(this.tmpVecB);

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
   * Zero-allocation ergonomic hand-shape solver:
   * 1–2. Uses pre-resolved `rig.activeNotes` from shared `resolvePhysicalTwoHandNotes`
   *      (dynamic cross-hand rescue + whole-chord consistent release, sorted ascending by midi).
   * 3. Ensures strictly monotonic, duplicate-free fingering (RH ascending 1..5, LH descending 5..1).
   */
  private solveErgonomicActiveNotes(rig: HandRig): void {
    const kept = rig.activeNotes;
    const solved = rig.solvedActiveNotes;
    const solvedFingers = rig.solvedFingers;
    solved.length = 0;
    solvedFingers.length = 0;

    for (let f = 1; f <= 5; f++) {
      rig.activeByFinger[f] = null;
      rig.effectiveFinger[f] = f;
    }

    const count = kept.length;
    if (count === 0) return;

    const isRight = rig.sign === 1;
    const span = kept[count - 1].midi - kept[0].midi;

    // Check whether existing score fingering is valid (unique, strictly monotonic, ergonomic)
    const used = this.solverUsedFinger;
    used[1] = 0;
    used[2] = 0;
    used[3] = 0;
    used[4] = 0;
    used[5] = 0;

    let originalValid = true;
    for (let i = 0; i < count; i++) {
      const f = kept[i].finger;
      if (f < 1 || f > 5 || (f | 0) !== f || used[f]) {
        originalValid = false;
        break;
      }
      used[f] = 1;
      if (i > 0) {
        const prevF = kept[i - 1].finger;
        if (isRight ? f <= prevF : f >= prevF) {
          originalValid = false;
          break;
        }
      }
    }

    // Ergonomic check: reject squeezed inner/adjacent fingers on wide intervals/chords
    if (originalValid && count === 2) {
      const fA = kept[0].finger;
      const fB = kept[1].finger;
      const lo = fA < fB ? fA : fB;
      const hi = fA > fB ? fA : fB;
      if (span >= 8) {
        if (lo !== 1 || hi < 4) originalValid = false;
        if (span >= 10 && hi !== 5) originalValid = false;
      } else if (span >= 6) {
        if (lo !== 1 || hi < 4) originalValid = false;
      } else if (span >= 5 && hi - lo === 1) {
        originalValid = false;
      } else if (span >= 4 && lo >= 4) {
        originalValid = false;
      }
    } else if (originalValid && count >= 3 && span >= 7) {
      const fA = kept[0].finger;
      const fB = kept[count - 1].finger;
      const lo = fA < fB ? fA : fB;
      const hi = fA > fB ? fA : fB;
      if (lo !== 1 || hi !== 5) {
        originalValid = false;
      } else {
        // Also reject squeezed inner fingers far off their proportional X slot (e.g. [1,4,5] on [73,74,85])
        const x0 = getCachedKeySpec(kept[0].midi).x;
        const xSpan = getCachedKeySpec(kept[count - 1].midi).x - x0;
        const xThumb = isRight ? x0 : x0 + xSpan;
        const signedSpan = isRight ? xSpan : -xSpan;
        if (Math.abs(signedSpan) > 1e-4) {
          for (let i = 1; i < count - 1; i++) {
            const xi = getCachedKeySpec(kept[i].midi).x;
            const t = (xi - xThumb) / signedSpan;
            const idealF = 1 + t * 4;
            if (Math.abs(kept[i].finger - idealF) > 1.05) {
              originalValid = false;
              break;
            }
          }
        }
      }
    }

    if (originalValid) {
      for (let i = 0; i < count; i++) {
        const n = kept[i];
        const effF = n.finger;
        solved.push(n);
        solvedFingers.push(effF);
        rig.activeByFinger[effF] = n;
        rig.effectiveFinger[effF] = effF;
      }
      return;
    }

    // 4. Reassign strictly monotonic, collision-free fingers
    if (count === 1) {
      const n = kept[0];
      const rawF = Math.round(n.finger);
      const effF = (rawF >= 1 && rawF <= 5 ? rawF : 3) as FingerNumber;
      solved.push(n);
      solvedFingers.push(effF);
      rig.activeByFinger[effF] = n;
      rig.effectiveFinger[effF] = effF;
      return;
    }

    if (count === 2) {
      const n0 = kept[0];
      const n1 = kept[1];
      let fSmall: FingerNumber;
      let fLarge: FingerNumber;
      if (span >= 8) {
        fSmall = 1;
        fLarge = 5;
      } else if (span >= 5) {
        fSmall = 1;
        fLarge = 4;
      } else if (span >= 3) {
        fSmall = 1;
        fLarge = 3;
      } else if (n0.finger === 1 || n1.finger === 1) {
        fSmall = 1;
        fLarge = 2;
      } else {
        fSmall = 2;
        fLarge = 3;
      }
      const eff0: FingerNumber = isRight ? fSmall : fLarge;
      const eff1: FingerNumber = isRight ? fLarge : fSmall;
      solved.push(n0, n1);
      solvedFingers.push(eff0, eff1);
      rig.activeByFinger[eff0] = n0;
      rig.activeByFinger[eff1] = n1;
      rig.effectiveFinger[eff0] = eff0;
      rig.effectiveFinger[eff1] = eff1;
      return;
    }

    // 3..5 notes: anchor thumb & pinky on wide spans, distribute inner fingers proportionally by key X
    const xs = this.solverXs;
    xs.length = count;
    for (let i = 0; i < count; i++) {
      xs[i] = getCachedKeySpec(kept[i].midi).x;
    }

    const startF = 1;
    const endF =
      span >= 7 || count === 5
        ? 5
        : span >= 5
          ? 5
          : 4;

    const xThumb = isRight ? xs[0] : xs[count - 1];
    const xPinky = isRight ? xs[count - 1] : xs[0];
    const xSpan = xPinky - xThumb;

    // Assign in hand order (k = 0 -> thumb side, k = count-1 -> pinky side)
    let prevF = 0;
    for (let k = 0; k < count; k++) {
      const idx = isRight ? k : count - 1 - k;
      let effF: number;
      if (k === 0) {
        effF = startF;
      } else if (k === count - 1) {
        effF = endF;
      } else {
        const lo = prevF + 1;
        const hi = endF - (count - 1 - k);
        const t =
          Math.abs(xSpan) > 1e-4 ? (xs[idx] - xThumb) / xSpan : k / (count - 1);
        const rawF = Math.round(startF + t * (endF - startF));
        effF = rawF < lo ? lo : rawF > hi ? hi : rawF;
      }
      prevF = effF;
      const n = kept[idx];
      const fNum = effF as FingerNumber;
      solved.push(n);
      solvedFingers.push(fNum);
      rig.activeByFinger[fNum] = n;
      rig.effectiveFinger[fNum] = fNum;
    }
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
    const holdDuration = isPlaying ? 0.16 : 0;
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
        badgeMat.opacity = 0.98;
        rig.badgeHoldTimers[idx] = holdDuration;
        rig.overlaysCleared = false;
        return false;
      }
    }

    if (badgeMode !== 'none' && holdDuration > 0 && rig.badgeHoldTimers[idx] > 0) {
      rig.badgeHoldTimers[idx] = Math.max(0, rig.badgeHoldTimers[idx] - dt);
      const t = rig.badgeHoldTimers[idx] / holdDuration;
      badgeMat.opacity = 0.98 * t;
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

    const activeNotes = rig.activeNotes;
    const upcomingNotes = rig.upcomingNotes;
    activeNotes.length = 0;
    upcomingNotes.length = 0;

    for (let i = 1; i <= 5; i++) {
      rig.activeByFinger[i] = null;
      rig.effectiveFinger[i] = i;
      rig.upcomingByFinger[i] = null;
    }

    let activeSig = 17;
    let upcomingSig = 31;

    if (!isMutedByPractice) {
      const src = rig.hand === 'left' ? this.resolvedLeftNotes : this.resolvedRightNotes;
      for (let i = 0; i < src.length; i++) {
        activeNotes.push(src[i]);
      }
      // Run ergonomic finger assignment on pre-resolved notes (matches keyboard & waterfall 1:1)
      this.solveErgonomicActiveNotes(rig);
      for (let i = 0; i < rig.solvedActiveNotes.length; i++) {
        const n = rig.solvedActiveNotes[i];
        const effF = rig.solvedFingers[i];
        activeSig = ((activeSig * 31) + n.midi * 7 + effF * 3 + (n.isCrossover ? 1 : 0)) | 0;
      }
      if (settings.showHands) {
        const maxUpcomingBeat = snapshot.currentBeat + 3.2;
        for (let i = 0; i < snapshot.upcomingNotes.length; i++) {
          const n = snapshot.upcomingNotes[i];
          if (n.hand === rig.hand && n.startBeat <= maxUpcomingBeat) {
            upcomingNotes.push(n);
            upcomingSig = ((upcomingSig * 31) + n.midi * 7 + n.finger * 3) | 0;
            if (!rig.upcomingByFinger[n.finger]) {
              rig.upcomingByFinger[n.finger] = n;
            }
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
            rig.effectiveFinger[f] as FingerNumber,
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

    const solvedNotes = rig.solvedActiveNotes;
    const solvedFingers = rig.solvedFingers;
    const hasActive = solvedNotes.length > 0;
    rig.hasActive = hasActive;
    let nextBeatDist = Infinity;
    if (upcomingNotes.length > 0) {
      nextBeatDist = Math.max(0, upcomingNotes[0].startBeat - snapshot.currentBeat);
    }

    // Rest state: smooth lift & slightly softer opacity when waiting > 1.5 beats
    const targetRest = isMutedByPractice
      ? 1.0
      : hasActive
        ? 0.0
        : nextBeatDist > 1.5
          ? Math.min(1.0, (nextBeatDist - 1.2) / 1.4)
          : nextBeatDist * 0.28;
    rig.targetRest = targetRest;

    // Active-first palm centering strictly from reachable solved (note, effFinger) pairs
    let weightedPalmX = 0;
    let weightSum = 0;
    let maxVel = 0;
    let needsBlackReach = false;
    let thumbNeedsBlack = false;
    let crossoverDetected = false;
    let activeXSum = 0;
    let activeSpanX = 0;

    if (hasActive) {
      let minActiveX = Infinity;
      let maxActiveX = -Infinity;
      for (let i = 0; i < solvedNotes.length; i++) {
        const n = solvedNotes[i];
        const effF = solvedFingers[i];
        const spec = getCachedKeySpec(n.midi);
        const offsetX = FINGER_SPREAD_X[effF] * rig.sign;
        weightedPalmX += spec.x - offsetX * 0.9;
        activeXSum += spec.x;
        weightSum += 1;
        if (spec.x < minActiveX) minActiveX = spec.x;
        if (spec.x > maxActiveX) maxActiveX = spec.x;
        const v = settings.showDynamics ? normalizeVelocity(n.velocity) : 0.72;
        if (v > maxVel) maxVel = v;
        if (spec.isBlack) {
          needsBlackReach = true;
          if (effF === 1) thumbNeedsBlack = true;
        }
        if (n.isCrossover) crossoverDetected = true;
      }
      activeSpanX = maxActiveX - minActiveX;
      rig.activeMeanX = activeXSum / solvedNotes.length;

      // Balance wide chords with slight pinky-side bias matching asymmetric GLB palm geometry
      if (activeSpanX > WHITE_KEY_PITCH * 4.0 && weightSum > 1) {
        const midpointX = (minActiveX + maxActiveX) / 2 + 0.52 * WHITE_KEY_PITCH * rig.sign;
        weightedPalmX = weightedPalmX * 0.35 + midpointX * weightSum * 0.65;
      }
    } else {
      rig.activeMeanX = rig.targetPalmX;
    }

    // Smooth lookahead anticipation only when hand is not holding active notes
    if (upcomingNotes.length > 0) {
      const firstBeat = upcomingNotes[0].startBeat;
      const lookWeightBase = hasActive ? 0.0 : 1.0;
      for (let i = 0; i < upcomingNotes.length; i++) {
        const n = upcomingNotes[i];
        const dtBeat = n.startBeat - snapshot.currentBeat;
        if (dtBeat > 2.2 && i > 0) break;
        const spec = getCachedKeySpec(n.midi);
        const offsetX = FINGER_SPREAD_X[n.finger] * rig.sign;
        if (lookWeightBase > 0) {
          const proximity = Math.max(
            0.15,
            1 - Math.max(0, dtBeat - (firstBeat - snapshot.currentBeat)) / 2.2,
          );
          const w = lookWeightBase * proximity * (n.startBeat === firstBeat ? 1.0 : 0.45);
          weightedPalmX += (spec.x - offsetX * 0.9) * w;
          weightSum += w;
        }
        if (!hasActive && dtBeat < 0.7 && spec.isBlack) {
          needsBlackReach = true;
          if (n.finger === 1) thumbNeedsBlack = true;
        }
        if (dtBeat < 0.75 && n.isCrossover) crossoverDetected = true;
      }
    }

    rig.hasCrossover = crossoverDetected;

    if (weightSum > 0) {
      const rawTargetX = weightedPalmX / weightSum;
      const jumpDist = Math.abs(rawTargetX - rig.lastPalmTargetX);
      if (jumpDist > WHITE_KEY_PITCH * 2.4 || crossoverDetected) {
        rig.crossoverArc = Math.min(1.0, rig.crossoverArc + (crossoverDetected ? 0.9 : 0.75));
      }
      rig.lastPalmTargetX = rawTargetX;
      rig.targetPalmX = rawTargetX;
    }

    const activeSpanKeys = hasActive ? activeSpanX / WHITE_KEY_PITCH : 0;
    const wideT = Math.max(0, Math.min(1, (activeSpanKeys - 4.0) / 3.5));
    rig.activeSpanKeys = activeSpanKeys;
    rig.targetPalmSpreadX = 1.0 + wideT * 0.42;

    rig.targetWeight = hasActive ? maxVel : 0;

    // Store raw vertical/depth targets; lower natural palm arch for soft finger-pad touch
    const restLiftY = rig.restFactor * 0.28;
    const blackLiftY = needsBlackReach ? BLACK_KEY_HEIGHT * 0.5 : 0;
    const weightDropY = settings.showDynamics ? rig.weightImpulse * 0.08 : 0.035;
    const crossoverLiftY = rig.crossoverArc * 0.2;
    const wideArchDropY = wideT * 0.14;

    rig.targetPalmY =
      WHITE_KEY_TOP_Y + 0.40 - wideArchDropY + blackLiftY + restLiftY + crossoverLiftY - weightDropY;

    const isWideBlackChord = needsBlackReach && activeSpanX >= WHITE_KEY_PITCH * 4.2;
    const blackShiftZ = isWideBlackChord
      ? -0.42
      : thumbNeedsBlack
        ? -0.42
        : needsBlackReach
          ? -0.20
          : 0;
    // Keep MCP knuckles naturally behind the strike line while preserving full black-key thumb reach
    rig.targetPalmZ =
      KEY_FRONT_Z + 0.94 + blackShiftZ + rig.restFactor * 0.12;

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

    // Both active (or both idle): separate symmetrically around the true anchor midpoint
    // (using actual active key midpoint if finger offsets inverted raw palms)
    const mid =
      left.hasActive && right.hasActive && rawRight < rawLeft
        ? (left.activeMeanX + right.activeMeanX) * 0.5
        : (rawLeft + rawRight) * 0.5;

    let desiredLeft = mid - MIN_PALM_SEPARATION_X * 0.5;
    let desiredRight = mid + MIN_PALM_SEPARATION_X * 0.5;

    // Keep pushed palms within comfortable IK reach of their active keys
    if (left.hasActive && right.hasActive) {
      const minAllowedLeft = left.activeMeanX - MAX_PUSH_REACH_OFFSET_X;
      const maxAllowedRight = right.activeMeanX + MAX_PUSH_REACH_OFFSET_X;
      if (desiredLeft < minAllowedLeft) {
        const overflow = minAllowedLeft - desiredLeft;
        desiredLeft = minAllowedLeft;
        desiredRight = Math.min(maxAllowedRight, desiredRight + overflow);
      } else if (desiredRight > maxAllowedRight) {
        const overflow = desiredRight - maxAllowedRight;
        desiredRight = maxAllowedRight;
        desiredLeft = Math.max(minAllowedLeft, desiredLeft - overflow);
      }
    }

    const pushL = Math.max(0, rawLeft - desiredLeft);
    const pushR = Math.max(0, desiredRight - rawRight);

    left.targetPalmX = desiredLeft;
    right.targetPalmX = desiredRight;

    // Gentle outward wrist V-yaw (fingers tilt subtly back toward their center keys while wrists separate)
    left.targetYaw = -Math.min(
      MAX_COLLISION_YAW_RAD,
      (pushL / (WHITE_KEY_PITCH * 2.2)) * 0.24,
    );
    right.targetYaw = Math.min(
      MAX_COLLISION_YAW_RAD,
      (pushR / (WHITE_KEY_PITCH * 2.2)) * 0.24,
    );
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
    const hasActive = rig.hasActive;
    const targetRest = rig.targetRest;
    const targetWeight = rig.targetWeight;
    const badgeMode = rig.badgeMode;
    const keySigStr = rig.keySigStr;

    const restRate = 1 - Math.exp(-dt / (hasActive ? 0.08 : 0.22));
    rig.restFactor += (targetRest - rig.restFactor) * restRate;

    rig.crossoverArc *= Math.exp(-dt / 0.22);

    const weightRate = 1 - Math.exp(-dt / (hasActive ? 0.035 : 0.18));
    rig.weightImpulse += (targetWeight - rig.weightImpulse) * weightRate;

    // Subtle, steady anatomical pronation / roll & pitch (calm during fast horizontal shifts)
    rig.targetRoll =
      -rig.sign * (0.025 + rig.crossoverArc * 0.07) +
      Math.max(-0.08, Math.min(0.08, (rig.targetPalmX - rig.palmCenter.x) * 0.05));
    rig.targetPitch =
      0.02 + rig.restFactor * 0.12 + (settings.showDynamics ? rig.weightImpulse * 0.05 : 0);

    // Smooth palm glide (including outward wrist yaw from collision avoidance & wide-chord spread)
    const palmDistX = Math.abs(rig.targetPalmX - rig.palmCenter.x);
    const tauX = hasActive ? (palmDistX > WHITE_KEY_PITCH * 2.0 ? 0.032 : 0.052) : 0.11;
    rig.palmCenter.x += (rig.targetPalmX - rig.palmCenter.x) * (1 - Math.exp(-dt / tauX));
    rig.palmCenter.y += (rig.targetPalmY - rig.palmCenter.y) * (1 - Math.exp(-dt / 0.085));
    rig.palmCenter.z += (rig.targetPalmZ - rig.palmCenter.z) * (1 - Math.exp(-dt / 0.1));
    rig.currentPalmSpreadX +=
      (rig.targetPalmSpreadX - rig.currentPalmSpreadX) * (1 - Math.exp(-dt / 0.04));
    rig.currentRoll += (rig.targetRoll - rig.currentRoll) * (1 - Math.exp(-dt / 0.12));
    rig.currentYaw += (rig.targetYaw - rig.currentYaw) * (1 - Math.exp(-dt / 0.095));
    rig.currentPitch += (rig.targetPitch - rig.currentPitch) * (1 - Math.exp(-dt / 0.12));

    const spreadX = rig.currentPalmSpreadX;
    const scaleX = HAND_SCALE * spreadX;
    const invScaleX = 1 / scaleX;

    this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
    this.tmpPalmQuat.setFromEuler(this.tmpEuler);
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
      Math.abs(rig.targetPalmX - rig.palmCenter.x) < 1e-3 &&
      Math.abs(rig.targetPalmY - rig.palmCenter.y) < 1e-3 &&
      Math.abs(rig.targetPalmZ - rig.palmCenter.z) < 1e-3 &&
      Math.abs(rig.targetPalmSpreadX - rig.currentPalmSpreadX) < 1e-3 &&
      Math.abs(rig.targetRoll - rig.currentRoll) < 1e-3 &&
      Math.abs(rig.targetYaw - rig.currentYaw) < 1e-3 &&
      Math.abs(rig.targetPitch - rig.currentPitch) < 1e-3 &&
      Math.abs(targetOpacity - rig.currentOpacity) < 1e-3 &&
      Math.abs(targetRest - rig.restFactor) < 1e-3 &&
      Math.abs(targetWeight - rig.weightImpulse) < 1e-3 &&
      rig.crossoverArc < 1e-3;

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
            rig.effectiveFinger[f] as FingerNumber,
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
    const tipRateActive = 1 - Math.exp(-dt / 0.026);
    const tipRateIdle = 1 - Math.exp(-dt / 0.065);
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
        if (!spec.isBlack) {
          // Natural ergonomic piano landing depths across fingers 1..5 on white keys
          this.tmpVecB.z = KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
        }
        // Subtle fingertip pad offset above key surface so mesh kisses key cleanly without clipping
        this.tmpVecB.y += chain.isThumb ? 0.042 : 0.036;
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
        chain.isActive = true;
        chain.targetVelocity = settings.showDynamics
          ? normalizeVelocity(activeNote.velocity)
          : 0.72;
        chain.targetGlow = 0.55 + chain.targetVelocity * 0.65;
        desiredPhi = chain.isThumb ? 12 : spec.isBlack ? 34 : 44;
      } else if (
        upcomingNote &&
        upcomingNote.startBeat - snapshot.currentBeat < 0.6
      ) {
        const beatsAway = Math.max(0, upcomingNote.startBeat - snapshot.currentBeat);
        keyboard.getKeyStrikePoint(upcomingNote.midi, this.tmpVecB);
        const spec = getCachedKeySpec(upcomingNote.midi);
        if (!spec.isBlack) {
          this.tmpVecB.z = KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
        }
        // Compute knuckle world position for reach check (accounting for spreadX)
        this.tmpVecA
          .set(j0Aligned.x * scaleX, j0Aligned.y * HAND_SCALE, j0Aligned.z * HAND_SCALE)
          .applyQuaternion(this.tmpPalmQuat)
          .add(rig.palmCenter);
        if (Math.abs(this.tmpVecB.x - this.tmpVecA.x) <= WHITE_KEY_PITCH * 2.9) {
          chain.lastActiveMidi = null;
          this.tmpVecB.y += 0.11 + beatsAway * 0.18;
          chain.targetTipLocal
            .copy(this.tmpVecB)
            .sub(rig.palmCenter)
            .applyQuaternion(this.tmpInvPalmQuat);
          chain.targetTipLocal.x *= invScaleX;
          chain.targetTipLocal.y *= INV_HAND_SCALE;
          chain.targetTipLocal.z *= INV_HAND_SCALE;
          chain.isActive = false;
          chain.targetGlow = 0.14 * (1 - beatsAway / 0.6);
          desiredPhi = chain.isThumb ? 12 : spec.isBlack ? 32 : 42;
        } else {
          chain.lastActiveMidi = null;
          chain.isActive = false;
          chain.targetGlow = 0;
        }
      } else {
        chain.lastActiveMidi = null;
        chain.isActive = false;
        chain.targetGlow = 0;
      }

      // Smooth fingertip motion in palm-local aligned meters (zero trailing lag on fast horizontal shifts)
      chain.currentTipLocal.lerp(chain.targetTipLocal, chain.isActive ? tipRateActive : tipRateIdle);
      chain.currentGlow += (chain.targetGlow - chain.currentGlow) * glowRate;

      if (
        converged &&
        (chain.currentTipLocal.distanceToSquared(chain.targetTipLocal) > 1e-8 ||
          Math.abs(chain.targetGlow - chain.currentGlow) > 1e-3)
      ) {
        converged = false;
      }

      this.solveFingerChain(rig, chain, chain.currentTipLocal, desiredPhi);

      // Compute exact solved fingertip & PIP positions in world space (accounting for spreadX)
      this.tmpTipWorld
        .set(this.tmpTip.x * scaleX, this.tmpTip.y * HAND_SCALE, this.tmpTip.z * HAND_SCALE)
        .applyQuaternion(this.tmpPalmQuat)
        .add(rig.palmCenter);
      chain.lastTipWorld.copy(this.tmpTipWorld);
      this.tmpJ1World
        .set(this.tmpJ1.x * scaleX, this.tmpJ1.y * HAND_SCALE, this.tmpJ1.z * HAND_SCALE)
        .applyQuaternion(this.tmpPalmQuat)
        .add(rig.palmCenter);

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
          rig.effectiveFinger[f] as FingerNumber,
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
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m.dispose());
      }
    });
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
        });
      }
    }
    return out;
  }

  public dispose(): void {
    this.disposed = true;
    this.disposables.forEach((d) => d.dispose());
    this.disposables.length = 0;
    this.badgeTextures.clear();
  }
}
