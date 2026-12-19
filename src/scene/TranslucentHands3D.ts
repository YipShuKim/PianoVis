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
  BLACK_KEY_HEIGHT,
  KEY_FRONT_Z,
  WHITE_KEY_PITCH,
  WHITE_KEY_TOP_Y,
  formatNoteBadgeText,
  getKeyGeometrySpec,
} from '../utils/musicTheory';
import {
  COLOR_LH,
  COLOR_LH_BRIGHT,
  COLOR_RH,
  COLOR_RH_BRIGHT,
  normalizeVelocity,
  type PianoKeyboard3D,
} from './PianoKeyboard3D';

/** Real adult pianist scale relative to 88-key scene (WHITE_KEY_PITCH = 0.242 ≈ 2.36 cm). */
const HAND_SCALE = 10.6;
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

/** Knuckle-aligned natural horizontal finger spacing (RH offsets; mirrored for LH). */
const FINGER_SPREAD_X: Readonly<Record<FingerNumber, number>> = {
  1: -1.95 * WHITE_KEY_PITCH,
  2: -1.0 * WHITE_KEY_PITCH,
  3: 0.0,
  4: 0.95 * WHITE_KEY_PITCH,
  5: 1.85 * WHITE_KEY_PITCH,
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
  1: { dx: 0.022, dy: -0.022, dz: -0.056, phiDeg: 18 },
  2: { dx: 0.001, dy: -0.036, dz: -0.044, phiDeg: 58 },
  3: { dx: 0.0, dy: -0.039, dz: -0.048, phiDeg: 62 },
  4: { dx: -0.001, dy: -0.036, dz: -0.045, phiDeg: 60 },
  5: { dx: -0.003, dy: -0.029, dz: -0.037, phiDeg: 56 },
};

const MAX_SPLAY_RAD: Readonly<Record<FingerNumber, number>> = {
  1: THREE.MathUtils.degToRad(28),
  2: THREE.MathUtils.degToRad(16),
  3: THREE.MathUtils.degToRad(16),
  4: THREE.MathUtils.degToRad(16),
  5: THREE.MathUtils.degToRad(16),
};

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
  /** Current smoothed fingertip world position (used by IK, aura, badge). */
  currentTipWorld: THREE.Vector3;
  targetTipWorld: THREE.Vector3;
  /** Visual state */
  aura: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  badge: THREE.Sprite;
  badgeMat: THREE.SpriteMaterial;
  currentGlow: number;
  targetGlow: number;
  isActive: boolean;
  targetVelocity: number;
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
  /** Overlay & dirty-state caches */
  overlaysCleared: boolean;
  lastBadgeMidi: number[];
  lastBadgeLabel: string[];
  lastBadgeMode: string;
  lastKeySigObj: KeySignature | undefined;
  lastBadgeKeySig: string;
  lastSettled: boolean;
  lastBeat: number;
  lastActiveSig: number;
  lastUpcomingSig: number;
  lastSettingsSig: number;
  lastIsPlaying: boolean;
  lastMuted: boolean;
  /** Kinematic state */
  palmCenter: THREE.Vector3;
  targetPalmX: number;
  targetPalmY: number;
  targetPalmZ: number;
  currentRoll: number;
  targetRoll: number;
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
  private readonly tmpVecC = new THREE.Vector3();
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

  private readonly activeByFinger: Array<NoteEvent | null> = [
    null,
    null,
    null,
    null,
    null,
    null,
  ];
  private readonly upcomingByFinger: Array<NoteEvent | null> = [
    null,
    null,
    null,
    null,
    null,
    null,
  ];
  private readonly activeList: NoteEvent[] = [];
  private readonly upcomingList: NoteEvent[] = [];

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
      ctx.fillText(label, w / 2, h / 2 + 2);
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
      overlaysCleared: true,
      lastBadgeMidi: [-1, -1, -1, -1, -1],
      lastBadgeLabel: ['', '', '', '', ''],
      lastBadgeMode: '',
      lastKeySigObj: undefined,
      lastBadgeKeySig: '',
      lastSettled: false,
      lastBeat: Number.NaN,
      lastActiveSig: 0,
      lastUpcomingSig: 0,
      lastSettingsSig: 0,
      lastIsPlaying: false,
      lastMuted: false,
      palmCenter,
      targetPalmX: startX,
      targetPalmY: palmCenter.y,
      targetPalmZ: palmCenter.z,
      currentRoll: 0,
      targetRoll: 0,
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

      const initTipWorld = restPosAligned[3]
        .clone()
        .multiplyScalar(HAND_SCALE)
        .add(rig.palmCenter);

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
        currentTipWorld: initTipWorld.clone(),
        targetTipWorld: initTipWorld.clone(),
        aura: rig.auras[f - 1],
        auraMat: rig.auraMats[f - 1],
        badge: rig.badges[f - 1],
        badgeMat: rig.badgeMats[f - 1],
        currentGlow: 0,
        targetGlow: 0,
        isActive: false,
        targetVelocity: 0.65,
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

    // Compute lateral MCP splay relative to finger's anatomical rest yaw
    const horizDist = Math.hypot(this.tmpVecA.x, this.tmpVecA.z);
    let yaw = chain.restYaw;
    if (horizDist > 0.008) {
      const rawYaw = Math.atan2(this.tmpVecA.x, -this.tmpVecA.z);
      const maxSplay = MAX_SPLAY_RAD[chain.finger];
      const clampedOffset = Math.max(
        -maxSplay,
        Math.min(maxSplay, rawYaw - chain.restYaw),
      );
      yaw = chain.restYaw + clampedOffset;
    }

    // Sagittal plane basis: forward along splay direction, up = palm dorsal +Y
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    this.tmpForward.set(sinY, 0, -cosY);
    this.tmpSide.set(cosY, 0, sinY);

    // Project target into sagittal plane (sFwd, sUp)
    let sFwd = this.tmpVecA.dot(this.tmpForward);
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
    const phiMin = chain.isThumb ? 6 : 26;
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
      rig.lastBadgeLabel[i] = '';
    }
    rig.overlaysCleared = true;
  }

  private updateFingerBadge(
    rig: HandRig,
    idx: number,
    badge: THREE.Sprite,
    badgeMat: THREE.SpriteMaterial,
    activeNote: NoteEvent | null,
    badgeMode: VisualizerSettings['noteBadgeMode'],
    isPlaying: boolean,
    dt: number,
    posX: number,
    posY: number,
    posZ: number,
    keySignature: KeySignature | undefined,
    keySigStr: string,
  ): boolean {
    const holdDuration = isPlaying ? 0.16 : 0;
    if (!isPlaying) {
      rig.badgeHoldTimers[idx] = 0;
    }

    if (badgeMode !== 'none' && activeNote) {
      let label = rig.lastBadgeLabel[idx];
      if (
        rig.lastBadgeMidi[idx] !== activeNote.midi ||
        rig.lastBadgeMode !== badgeMode ||
        rig.lastBadgeKeySig !== keySigStr
      ) {
        label = formatNoteBadgeText(
          activeNote.midi,
          activeNote.finger,
          badgeMode,
          keySignature,
        );
        rig.lastBadgeMidi[idx] = activeNote.midi;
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
      rig.lastBadgeLabel[idx] = '';
    }
    return false;
  }

  private updateHandRig(
    rig: HandRig,
    dt: number,
    snapshot: PlaybackSnapshot,
    settings: VisualizerSettings,
    keyboard: PianoKeyboard3D,
    isMutedByPractice: boolean,
    keySignature?: KeySignature,
  ): void {
    let keySigStr = rig.lastBadgeKeySig;
    if (rig.lastKeySigObj !== keySignature) {
      keySigStr = keySignature
        ? `${keySignature.tonic}:${keySignature.mode}:${keySignature.sharps}`
        : '';
      rig.lastKeySigObj = keySignature;
    }
    const badgeMode = settings.noteBadgeMode;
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
              : 16);

    // Fast path when hand is muted by practice mode and already faded out
    if (isMutedByPractice && rig.currentOpacity <= 0.015) {
      rig.currentOpacity = 0;
      if (rig.uniforms && rig.uniforms.uOpacity.value !== 0) {
        rig.uniforms.uOpacity.value = 0;
      }
      rig.palmGroup.visible = false;
      rig.root.visible = false;
      this.clearRigOverlays(rig);
      rig.lastMuted = true;
      rig.lastSettled = true;
      return;
    }

    const activeNotes = this.activeList;
    const upcomingNotes = this.upcomingList;
    activeNotes.length = 0;
    upcomingNotes.length = 0;

    for (let i = 1; i <= 5; i++) {
      this.activeByFinger[i] = null;
      this.upcomingByFinger[i] = null;
    }

    let activeSig = 17;
    let upcomingSig = 31;

    if (!isMutedByPractice) {
      for (let i = 0; i < snapshot.activeNotes.length; i++) {
        const n = snapshot.activeNotes[i];
        if (n.hand === rig.hand) {
          activeNotes.push(n);
          activeSig = ((activeSig * 31) + n.midi * 7 + n.finger * 3 + (n.isCrossover ? 1 : 0)) | 0;
          const existing = this.activeByFinger[n.finger];
          if (!existing || n.velocity > existing.velocity) {
            this.activeByFinger[n.finger] = n;
          }
        }
      }
      if (settings.showHands) {
        const maxUpcomingBeat = snapshot.currentBeat + 3.2;
        for (let i = 0; i < snapshot.upcomingNotes.length; i++) {
          const n = snapshot.upcomingNotes[i];
          if (n.hand === rig.hand && n.startBeat <= maxUpcomingBeat) {
            upcomingNotes.push(n);
            upcomingSig = ((upcomingSig * 31) + n.midi * 7 + n.finger * 3) | 0;
            if (!this.upcomingByFinger[n.finger]) {
              this.upcomingByFinger[n.finger] = n;
            }
          }
        }
      }
    }

    // Skip full kinematics/IK when paused and all damped states have already converged
    if (
      !snapshot.isPlaying &&
      rig.lastSettled &&
      rig.lastBeat === snapshot.currentBeat &&
      rig.lastIsPlaying === snapshot.isPlaying &&
      rig.lastMuted === isMutedByPractice &&
      rig.lastActiveSig === activeSig &&
      rig.lastUpcomingSig === upcomingSig &&
      rig.lastSettingsSig === settingsSig &&
      rig.lastBadgeKeySig === keySigStr
    ) {
      return;
    }

    if (rig.lastBadgeMode !== badgeMode || rig.lastBadgeKeySig !== keySigStr) {
      for (let i = 0; i < 5; i++) {
        rig.lastBadgeMidi[i] = -1;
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

    // Fast path when hand meshes are toggled off: skip all palm kinematics, uniforms, and IK
    if (!settings.showHands) {
      rig.palmGroup.visible = false;
      rig.root.visible = !isMutedByPractice && badgeMode !== 'none';
      if (!rig.root.visible) {
        this.clearRigOverlays(rig);
        rig.lastSettled = true;
        return;
      }
      let anyAnimating = false;
      for (let f = 1 as FingerNumber; f <= 5; f = (f + 1) as FingerNumber) {
        const idx = f - 1;
        if (rig.auras[idx].visible) rig.auras[idx].visible = false;
        const activeNote = this.activeByFinger[f];
        let bx = 0;
        let by = 0;
        let bz = 0;
        if (activeNote) {
          keyboard.getKeyStrikePoint(activeNote.midi, this.tmpTipWorld);
          const spec = getKeyGeometrySpec(activeNote.midi);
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
      return;
    }

    const hasActive = activeNotes.length > 0;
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
    const restRate = 1 - Math.exp(-dt / (hasActive ? 0.08 : 0.22));
    rig.restFactor += (targetRest - rig.restFactor) * restRate;

    // Active-first palm centering with knuckle offsets
    let weightedPalmX = 0;
    let weightSum = 0;
    let maxVel = 0;
    let needsBlackReach = false;
    let thumbNeedsBlack = false;
    let crossoverDetected = false;

    if (hasActive) {
      let minActiveX = Infinity;
      let maxActiveX = -Infinity;
      for (let i = 0; i < activeNotes.length; i++) {
        const n = activeNotes[i];
        const spec = getKeyGeometrySpec(n.midi);
        const offsetX = FINGER_SPREAD_X[n.finger] * rig.sign;
        weightedPalmX += spec.x - offsetX * 0.9;
        weightSum += 1;
        if (spec.x < minActiveX) minActiveX = spec.x;
        if (spec.x > maxActiveX) maxActiveX = spec.x;
        const v = settings.showDynamics ? normalizeVelocity(n.velocity) : 0.72;
        if (v > maxVel) maxVel = v;
        if (spec.isBlack) {
          needsBlackReach = true;
          if (n.finger === 1) thumbNeedsBlack = true;
        }
        if (n.isCrossover) crossoverDetected = true;
      }

      // Balance wide chords cleanly around midpoint so edge fingers stay inside anatomical limits
      if (maxActiveX - minActiveX > WHITE_KEY_PITCH * 4.2 && weightSum > 1) {
        const midpointX = (minActiveX + maxActiveX) / 2;
        weightedPalmX = weightedPalmX * 0.35 + midpointX * weightSum * 0.65;
      }
    }

    // Smooth lookahead anticipation only when hand is not holding active notes
    if (upcomingNotes.length > 0) {
      const firstBeat = upcomingNotes[0].startBeat;
      const lookWeightBase = hasActive ? 0.0 : 1.0;
      for (let i = 0; i < upcomingNotes.length; i++) {
        const n = upcomingNotes[i];
        const dtBeat = n.startBeat - snapshot.currentBeat;
        if (dtBeat > 2.2 && i > 0) break;
        const spec = getKeyGeometrySpec(n.midi);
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

    if (weightSum > 0) {
      const rawTargetX = weightedPalmX / weightSum;
      const jumpDist = Math.abs(rawTargetX - rig.lastPalmTargetX);
      if (jumpDist > WHITE_KEY_PITCH * 2.4 || crossoverDetected) {
        rig.crossoverArc = Math.min(1.0, rig.crossoverArc + (crossoverDetected ? 0.9 : 0.75));
      }
      rig.lastPalmTargetX = rawTargetX;
      rig.targetPalmX = rawTargetX;
    }

    rig.crossoverArc *= Math.exp(-dt / 0.22);

    // Velocity / weight impulse drives subtle wrist dip & crystal rim glow
    const targetWeight = hasActive ? maxVel : 0;
    const weightRate = 1 - Math.exp(-dt / (hasActive ? 0.035 : 0.18));
    rig.weightImpulse += (targetWeight - rig.weightImpulse) * weightRate;

    const restLiftY = rig.restFactor * 0.36;
    const blackLiftY = needsBlackReach ? BLACK_KEY_HEIGHT * 0.5 : 0;
    const weightDropY = settings.showDynamics ? rig.weightImpulse * 0.08 : 0.035;
    const crossoverLiftY = rig.crossoverArc * 0.2;

    rig.targetPalmY =
      WHITE_KEY_TOP_Y + 0.52 + blackLiftY + restLiftY + crossoverLiftY - weightDropY;

    // Wrist Z positions knuckles right over the front lip of white keys so all 5 fingers hit 60–81% reach
    const blackShiftZ = thumbNeedsBlack ? -0.4 : needsBlackReach ? -0.18 : 0;
    rig.targetPalmZ =
      KEY_FRONT_Z + 0.78 + blackShiftZ + rig.restFactor * 0.14;

    // Gentle anatomical pronation / roll & pitch
    rig.targetRoll =
      -rig.sign * (0.035 + rig.crossoverArc * 0.14) +
      Math.max(-0.14, Math.min(0.14, (rig.targetPalmX - rig.palmCenter.x) * 0.14));
    rig.targetPitch =
      0.02 + rig.restFactor * 0.12 + (settings.showDynamics ? rig.weightImpulse * 0.05 : 0);

    // Smooth palm glide
    const palmDistX = Math.abs(rig.targetPalmX - rig.palmCenter.x);
    const tauX = hasActive ? (palmDistX > WHITE_KEY_PITCH * 2.0 ? 0.032 : 0.052) : 0.11;
    rig.palmCenter.x += (rig.targetPalmX - rig.palmCenter.x) * (1 - Math.exp(-dt / tauX));
    rig.palmCenter.y += (rig.targetPalmY - rig.palmCenter.y) * (1 - Math.exp(-dt / 0.085));
    rig.palmCenter.z += (rig.targetPalmZ - rig.palmCenter.z) * (1 - Math.exp(-dt / 0.1));
    rig.currentRoll += (rig.targetRoll - rig.currentRoll) * (1 - Math.exp(-dt / 0.12));
    rig.currentPitch += (rig.targetPitch - rig.currentPitch) * (1 - Math.exp(-dt / 0.12));

    this.tmpEuler.set(rig.currentPitch, 0, rig.currentRoll, 'YXZ');
    this.tmpPalmQuat.setFromEuler(this.tmpEuler);
    this.tmpInvPalmQuat.copy(this.tmpPalmQuat).invert();
    rig.palmGroup.position.copy(rig.palmCenter);
    rig.palmGroup.quaternion.copy(this.tmpPalmQuat);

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
      Math.abs(rig.targetRoll - rig.currentRoll) < 1e-3 &&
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
        const activeNote = this.activeByFinger[f];
        let bx = 0;
        let by = 0;
        let bz = 0;
        if (activeNote) {
          keyboard.getKeyStrikePoint(activeNote.midi, this.tmpTipWorld);
          const spec = getKeyGeometrySpec(activeNote.midi);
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
    const tipRateIdle = 1 - Math.exp(-dt / 0.085);
    const glowRate = 1 - Math.exp(-dt / 0.06);

    for (let i = 0; i < rig.chains.length; i++) {
      const chain = rig.chains[i];
      const f = chain.finger;
      const activeNote = this.activeByFinger[f];
      const upcomingNote = this.upcomingByFinger[f];
      const restCurve = REST_CURVE_LOCAL[f];

      // Default relaxed C-arch dome hover target in aligned wrist-origin meters
      const j0Aligned = chain.restPosAligned[0];
      this.tmpVecC.set(
        j0Aligned.x + restCurve.dx * rig.sign * -1, // thumb dx moves inward toward -X (RH) / +X (LH)
        j0Aligned.y + restCurve.dy + rig.restFactor * 0.008,
        j0Aligned.z + restCurve.dz,
      );
      // Convert rest target to world space so lerp works smoothly across palm glides
      chain.targetTipWorld
        .copy(this.tmpVecC)
        .multiplyScalar(HAND_SCALE)
        .applyQuaternion(this.tmpPalmQuat)
        .add(rig.palmCenter);

      let desiredPhi = restCurve.phiDeg;

      if (activeNote) {
        keyboard.getKeyStrikePoint(activeNote.midi, chain.targetTipWorld);
        const spec = getKeyGeometrySpec(activeNote.midi);
        if (!spec.isBlack) {
          // Natural ergonomic piano landing depths across fingers 1..5 on white keys
          chain.targetTipWorld.z = KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
        }
        // Subtle fingertip pad offset above key surface so mesh kisses key cleanly without clipping
        chain.targetTipWorld.y += chain.isThumb ? 0.042 : 0.036;
        chain.isActive = true;
        chain.targetVelocity = settings.showDynamics
          ? normalizeVelocity(activeNote.velocity)
          : 0.72;
        chain.targetGlow = 0.55 + chain.targetVelocity * 0.65;
        desiredPhi = chain.isThumb ? 14 : spec.isBlack ? 42 : 64;
      } else if (
        upcomingNote &&
        upcomingNote.startBeat - snapshot.currentBeat < 0.6
      ) {
        const beatsAway = Math.max(0, upcomingNote.startBeat - snapshot.currentBeat);
        keyboard.getKeyStrikePoint(upcomingNote.midi, this.tmpVecB);
        const spec = getKeyGeometrySpec(upcomingNote.midi);
        if (!spec.isBlack) {
          this.tmpVecB.z = KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
        }
        // Compute knuckle world position for reach check
        this.tmpVecA
          .copy(j0Aligned)
          .multiplyScalar(HAND_SCALE)
          .applyQuaternion(this.tmpPalmQuat)
          .add(rig.palmCenter);
        if (Math.abs(this.tmpVecB.x - this.tmpVecA.x) <= WHITE_KEY_PITCH * 2.9) {
          chain.targetTipWorld.copy(this.tmpVecB);
          chain.targetTipWorld.y += 0.11 + beatsAway * 0.18;
          chain.isActive = false;
          chain.targetGlow = 0.14 * (1 - beatsAway / 0.6);
          desiredPhi = chain.isThumb ? 16 : spec.isBlack ? 40 : 58;
        } else {
          chain.isActive = false;
          chain.targetGlow = 0;
        }
      } else {
        chain.isActive = false;
        chain.targetGlow = 0;
      }

      // Smooth fingertip motion in world space
      chain.currentTipWorld.lerp(chain.targetTipWorld, chain.isActive ? tipRateActive : tipRateIdle);
      chain.currentGlow += (chain.targetGlow - chain.currentGlow) * glowRate;

      if (
        converged &&
        (chain.currentTipWorld.distanceToSquared(chain.targetTipWorld) > 1e-6 ||
          Math.abs(chain.targetGlow - chain.currentGlow) > 1e-3)
      ) {
        converged = false;
      }

      // Transform target fingertip into aligned wrist-origin meters for exact bone IK
      this.tmpVecB
        .copy(chain.currentTipWorld)
        .sub(rig.palmCenter)
        .applyQuaternion(this.tmpInvPalmQuat)
        .multiplyScalar(INV_HAND_SCALE);

      this.solveFingerChain(rig, chain, this.tmpVecB, desiredPhi);

      // Compute exact solved fingertip & PIP positions in world space for crisp aura & badge alignment
      this.tmpTipWorld
        .copy(this.tmpTip)
        .multiplyScalar(HAND_SCALE)
        .applyQuaternion(this.tmpPalmQuat)
        .add(rig.palmCenter);
      this.tmpJ1World
        .copy(this.tmpJ1)
        .multiplyScalar(HAND_SCALE)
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

    this.updateHandRig(this.leftRig, dt, snapshot, settings, keyboard, muteLeft, keySignature);
    this.updateHandRig(this.rightRig, dt, snapshot, settings, keyboard, muteRight, keySignature);
  }

  public dispose(): void {
    this.disposed = true;
    this.disposables.forEach((d) => d.dispose());
    this.disposables.length = 0;
    this.badgeTextures.clear();
  }
}
