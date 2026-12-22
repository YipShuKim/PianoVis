import * as THREE from 'three';
import type {
  GuitarNotePlan,
  GuitarStringIndex,
  GuitarVisualizerSettings,
  ManualGuitarNote,
} from '../../types/guitar';
import { computeGuitarPluckPhysics } from '../../utils/guitarPluckPhysics';
import {
  cloneSkinnedModelSharingResources,
  getCachedGuitarHandTemplate,
  isSharedGuitarResource,
} from '../../utils/guitarModelCache';
import {
  BRIDGE_Z,
  FRET_TOP_Y,
  GUITAR_OPEN_MIDI,
  NUT_Z,
  SCALE_LENGTH,
  SOUNDBOARD_Y,
  SOUNDHOLE_Z,
  clamp,
  getFretCenterZ,
  getFretboardHalfWidth,
  getStringPoint,
} from './GuitarGeometry3D';

/**
 * Adult guitarist hand scale matched to `guitar.glb` normalized length (6.0 units ≈ 1.00 m).
 * `5.6` yields ~0.99 world-unit wrist-to-middle-tip length and sleek string-to-finger proportion.
 */
export const GUITAR_HAND_SCALE = 5.6;
const INV_HAND_SCALE = 1 / GUITAR_HAND_SCALE;

type WebXrFinger = 1 | 2 | 3 | 4 | 5;
type HandSide = 'left' | 'right';

const FINGER_BONE_NAMES: Readonly<Record<WebXrFinger, readonly [string, string, string, string]>> = {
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

/** Max lateral MCP splay per finger (radians) matching comfortable classical guitar spread. */
const ACTIVE_MAX_SPLAY_RAD: Readonly<Record<WebXrFinger, number>> = {
  1: THREE.MathUtils.degToRad(34),
  2: THREE.MathUtils.degToRad(26),
  3: THREE.MathUtils.degToRad(18),
  4: THREE.MathUtils.degToRad(20),
  5: THREE.MathUtils.degToRad(26),
};

const IDLE_MAX_SPLAY_RAD: Readonly<Record<WebXrFinger, number>> = {
  1: THREE.MathUtils.degToRad(24),
  2: THREE.MathUtils.degToRad(12),
  3: THREE.MathUtils.degToRad(8),
  4: THREE.MathUtils.degToRad(10),
  5: THREE.MathUtils.degToRad(14),
};

/** Relaxed arched fingertip offsets relative to each knuckle (j0) in palm-aligned meters. */
const REST_CURVE_LH: Readonly<Record<WebXrFinger, { dx: number; dy: number; dz: number }>> = {
  1: { dx: 0.022, dy: -0.028, dz: -0.056 },
  2: { dx: 0.002, dy: -0.020, dz: -0.068 },
  3: { dx: -0.004, dy: -0.022, dz: -0.072 },
  4: { dx: -0.010, dy: -0.020, dz: -0.066 },
  5: { dx: -0.012, dy: -0.016, dz: -0.054 },
};

const REST_CURVE_RH: Readonly<Record<WebXrFinger, { dx: number; dy: number; dz: number }>> = {
  1: { dx: -0.024, dy: -0.022, dz: -0.058 },
  2: { dx: -0.004, dy: -0.024, dz: -0.066 },
  3: { dx: 0.003, dy: -0.026, dz: -0.070 },
  4: { dx: 0.009, dy: -0.024, dz: -0.064 },
  5: { dx: 0.014, dy: -0.018, dz: -0.052 },
};

/** Slight skin-pad vertical offset (world units) so fingertip pads kiss the string surface. */
const FINGER_PAD_LIFT_Y = 0.020;

const WORLD_UP = new THREE.Vector3(0, 1, 0);

interface GlassUniforms {
  uOpacity: { value: number };
  uRimBoost: { value: number };
  uRimColor: { value: THREE.Color };
  uWristPos: { value: THREE.Vector3 };
  uWristFwd: { value: THREE.Vector3 };
}

interface FingerChain {
  finger: WebXrFinger;
  isThumb: boolean;
  bones: [THREE.Bone, THREE.Bone, THREE.Bone, THREE.Bone];
  restPosArm: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  restQuatArm: [THREE.Quaternion, THREE.Quaternion, THREE.Quaternion, THREE.Quaternion];
  restPosAligned: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  restDirAligned: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  lengths: [number, number, number];
  gamma: number;
  uMax: number;
  minReachable: number;
  reachLut: Float32Array;
  restYaw: number;
  currentTipAligned: THREE.Vector3;
  targetTipAligned: THREE.Vector3;
  solvedJ1Aligned: THREE.Vector3;
  solvedJ2Aligned: THREE.Vector3;
  solvedTipAligned: THREE.Vector3;
  committedJ1Aligned: THREE.Vector3;
  committedJ2Aligned: THREE.Vector3;
  committedTipAligned: THREE.Vector3;
  bonesCommitted: boolean;
  isActive: boolean;
  barreBlend: number;
  targetBarreBlend: number;
}

interface HandRig {
  side: HandSide;
  palmGroup: THREE.Group;
  armature: THREE.Object3D | null;
  loaded: boolean;
  skeleton: THREE.Skeleton | null;
  wristRestPos: THREE.Vector3;
  wristRestQuat: THREE.Quaternion;
  restAlignQuat: THREE.Quaternion;
  glassMat: THREE.MeshPhongMaterial | null;
  uniforms: GlassUniforms | null;
  chains: FingerChain[];
  currentPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  currentQuat: THREE.Quaternion;
  targetQuat: THREE.Quaternion;
  currentRimBoost: number;
  targetRimBoost: number;
  baseColor: number;
  brightColor: number;
  rimColorHex: number;
  baseOpacity: number;
  initialized: boolean;
  smoothedPosZ: number;
}

/**
 * Translucent Crystal Fresnel articulated 3D guitar hands (`left.glb` & `right.glb`).
 * - Left hand approaches from beneath the treble rim (`+X`, `-Y`), thumb resting behind the
 *   mahogany neck, fingers `1..4` arching cleanly onto fretted targets, and index flattening
 *   across barred strings when `barreFret > 0`.
 * - Right hand hovers over the soundhole/bridge from the bass bout (`-X`, `+Z`) with classical
 *   ~25° wrist angle, `p` reaching bass strings neckward, `i/m/a` executing crisp pluck strokes,
 *   and smooth wrist sweeps across `E6 <-> e1` on strummed chords.
 * - Uses two-pass depth-prepass SkinnedMesh twin + Fresnel glass shader so strings, fret wires,
 *   and stop rings remain crisp and legible through both hands.
 */
export class GuitarHands3D {
  public readonly group = new THREE.Group();

  private readonly leftRig: HandRig;
  private readonly rightRig: HandRig;
  private readonly sharedPrepassMat: THREE.MeshBasicMaterial;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private disposed = false;
  private theme: 'dark' | 'light' = 'dark';
  private onLoaded?: () => void;

  // Scratch math objects (zero per-frame allocations)
  private readonly tmpVecA = new THREE.Vector3();
  private readonly tmpVecB = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpSide = new THREE.Vector3();
  private readonly tmpJ1 = new THREE.Vector3();
  private readonly tmpJ2 = new THREE.Vector3();
  private readonly tmpTip = new THREE.Vector3();
  private readonly tmpDir0 = new THREE.Vector3();
  private readonly tmpDir1 = new THREE.Vector3();
  private readonly tmpDir2 = new THREE.Vector3();
  private readonly tmpDelta0 = new THREE.Quaternion();
  private readonly tmpDelta1 = new THREE.Quaternion();
  private readonly tmpDelta2 = new THREE.Quaternion();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpInvPalmQuat = new THREE.Quaternion();
  private readonly tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly tmpWorldPt = new THREE.Vector3();

  constructor(onLoaded?: () => void) {
    this.group.name = 'GuitarHands3D';
    this.onLoaded = onLoaded;

    this.sharedPrepassMat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: true,
      depthTest: true,
      side: THREE.FrontSide,
    });
    this.disposables.push(this.sharedPrepassMat);

    this.leftRig = this.createHandRig('left');
    this.rightRig = this.createHandRig('right');
    this.group.add(this.leftRig.palmGroup, this.rightRig.palmGroup);

    void this.loadHand(this.leftRig);
    void this.loadHand(this.rightRig);
  }

  private createHandRig(side: HandSide): HandRig {
    const isLeft = side === 'left';
    const palmGroup = new THREE.Group();
    palmGroup.name = `GuitarHand_${side}`;

    const baseColor = isLeft ? 0x0284c7 : 0x7c2d12;
    const brightColor = isLeft ? 0x38bdf8 : 0x9a3412;
    const rimColorHex = isLeft ? 0x7dd3fc : 0xfbbf24;

    const initPos = isLeft
      ? new THREE.Vector3(0.84, FRET_TOP_Y + 0.08, getFretCenterZ(2))
      : new THREE.Vector3(-0.70, SOUNDBOARD_Y + 0.44, SOUNDHOLE_Z + 0.34);
    const initEuler = isLeft
      ? new THREE.Euler(-0.08, Math.PI * 0.5, 0.24, 'YXZ')
      : new THREE.Euler(-0.14, -1.36, -0.05, 'YXZ');
    const initQuat = new THREE.Quaternion().setFromEuler(initEuler);

    palmGroup.position.copy(initPos);
    palmGroup.quaternion.copy(initQuat);

    return {
      side,
      palmGroup,
      armature: null,
      loaded: false,
      skeleton: null,
      wristRestPos: new THREE.Vector3(),
      wristRestQuat: new THREE.Quaternion(),
      restAlignQuat: new THREE.Quaternion(),
      glassMat: null,
      uniforms: null,
      chains: [],
      currentPos: initPos.clone(),
      targetPos: initPos.clone(),
      currentQuat: initQuat.clone(),
      targetQuat: initQuat.clone(),
      currentRimBoost: 0,
      targetRimBoost: 0,
      baseColor,
      brightColor,
      rimColorHex,
      baseOpacity: 0.72,
      initialized: false,
      smoothedPosZ: initPos.z,
    };
  }

  private createCrystalGlassMaterial(
    rig: HandRig,
    wristPosArm: THREE.Vector3,
    wristFwdArm: THREE.Vector3,
  ): { material: THREE.MeshPhongMaterial; uniforms: GlassUniforms } {
    const uniforms: GlassUniforms = {
      uOpacity: { value: rig.baseOpacity },
      uRimBoost: { value: 0.0 },
      uRimColor: { value: new THREE.Color(rig.rimColorHex) },
      uWristPos: { value: wristPosArm.clone() },
      uWristFwd: { value: wristFwdArm.clone() },
    };

    const material = new THREE.MeshPhongMaterial({
      color: rig.brightColor,
      emissive: rig.baseColor,
      emissiveIntensity: 0.24,
      specular: rig.rimColorHex,
      shininess: 92,
      transparent: true,
      opacity: 1.0,
      depthWrite: false,
      depthTest: true,
      fog: false,
      side: THREE.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    material.customProgramCacheKey = () => 'pianovis-guitar-crystal-fresnel-v1';

    material.onBeforeCompile = (shader) => {
      shader.uniforms.uOpacity = uniforms.uOpacity;
      shader.uniforms.uRimBoost = uniforms.uRimBoost;
      shader.uniforms.uRimColor = uniforms.uRimColor;
      shader.uniforms.uWristPos = uniforms.uWristPos;
      shader.uniforms.uWristFwd = uniforms.uWristFwd;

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
float pvOm = 1.0 - pvNdv;
float pvSqrt = sqrt(pvOm);
float pvFresnel = pvOm * pvSqrt * sqrt(pvSqrt);
float pvWristFade = smoothstep(-0.030, 0.014, vPalmDist);
float pvGlassAlpha = mix(0.46, 0.92, pvFresnel) * uOpacity * pvWristFade;
vec3 pvRimGlow = uRimColor * (1.18 + uRimBoost * 0.58);
outgoingLight = mix(outgoingLight * 0.82, pvRimGlow, pvFresnel * 0.82);
float pvF3 = pvFresnel * pvFresnel * pvFresnel;
outgoingLight += uRimColor * pvF3 * (0.34 + uRimBoost * 0.38);
diffuseColor.a = clamp(pvGlassAlpha, 0.0, 0.94);
#include <opaque_fragment>`,
        );
    };

    return { material, uniforms };
  }

  private async loadHand(rig: HandRig): Promise<void> {
    try {
      const template = await getCachedGuitarHandTemplate(rig.side);
      if (this.disposed) return;
      const cloned = cloneSkinnedModelSharingResources(template);
      this.setupRigFromScene(rig, cloned);
      this.setTheme(this.theme);
      this.onLoaded?.();
    } catch {
      // Never block stage rendering if optional hand GLB fails to fetch
    }
  }

  private setupRigFromScene(rig: HandRig, sceneRoot: THREE.Object3D): void {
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
      this.disposeObjectTree(sceneRoot);
      return;
    }

    const skinnedMesh: THREE.SkinnedMesh = sourceMesh;
    for (const b of skinnedMesh.skeleton.bones) {
      boneByName.set(b.name, b);
    }

    const wristBone = boneByName.get('wrist');
    if (!wristBone) {
      this.disposeObjectTree(sceneRoot);
      return;
    }

    // Track per-instance cloned skeleton & materials (never dispose shared template geometry/textures)
    rig.skeleton = skinnedMesh.skeleton;
    const oldMats = Array.isArray(skinnedMesh.material)
      ? skinnedMesh.material
      : [skinnedMesh.material];
    for (const m of oldMats) {
      if (m && !isSharedGuitarResource(m)) {
        this.disposables.push(m);
      }
    }

    rig.wristRestPos.copy(wristBone.position);
    rig.wristRestQuat.copy(wristBone.quaternion);
    rig.restAlignQuat.copy(wristBone.quaternion).invert();

    const armature = sceneRoot;
    armature.scale.setScalar(GUITAR_HAND_SCALE);
    armature.quaternion.copy(rig.restAlignQuat);
    armature.position
      .copy(rig.wristRestPos)
      .multiplyScalar(-GUITAR_HAND_SCALE)
      .applyQuaternion(rig.restAlignQuat);
    rig.armature = armature;
    rig.palmGroup.add(armature);

    const wristFwdArm = new THREE.Vector3(0, 0, -1).applyQuaternion(rig.wristRestQuat).normalize();

    // Pass 1: Depth-prepass SkinnedMesh twin bound to the exact same skeleton (zero self-occlusion)
    const prepassMesh = new THREE.SkinnedMesh(skinnedMesh.geometry, this.sharedPrepassMat);
    prepassMesh.name = `GuitarHandPrepass_${rig.side}`;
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
    skinnedMesh.name = `GuitarHandGlass_${rig.side}`;
    skinnedMesh.material = glassMat;
    skinnedMesh.castShadow = false;
    skinnedMesh.receiveShadow = false;
    skinnedMesh.frustumCulled = false;
    skinnedMesh.renderOrder = 11;

    rig.glassMat = glassMat;
    rig.uniforms = uniforms;
    this.disposables.push(glassMat);

    // Build flat-bone IK chains directly from GLB rest transforms
    const restTable = rig.side === 'left' ? REST_CURVE_LH : REST_CURVE_RH;
    const chains: FingerChain[] = [];
    for (const f of [1, 2, 3, 4, 5] as WebXrFinger[]) {
      const names = FINGER_BONE_NAMES[f];
      const b0 = boneByName.get(names[0]);
      const b1 = boneByName.get(names[1]);
      const b2 = boneByName.get(names[2]);
      const b3 = boneByName.get(names[3]);
      if (!b0 || !b1 || !b2 || !b3) {
        rig.palmGroup.remove(armature);
        rig.armature = null;
        rig.glassMat = null;
        rig.uniforms = null;
        this.disposeObjectTree(sceneRoot);
        return;
      }

      const bones: [THREE.Bone, THREE.Bone, THREE.Bone, THREE.Bone] = [b0, b1, b2, b3];
      const restPosArm: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
        b0.position.clone(),
        b1.position.clone(),
        b2.position.clone(),
        b3.position.clone(),
      ];
      const restQuatArm: [THREE.Quaternion, THREE.Quaternion, THREE.Quaternion, THREE.Quaternion] = [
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

      const tipSpan = restPosAligned[3].clone().sub(restPosAligned[0]);
      const restYaw = Math.atan2(tipSpan.x, -tipSpan.z);

      const restCurve = restTable[f];
      const initTip = new THREE.Vector3(
        restPosAligned[0].x + restCurve.dx,
        restPosAligned[0].y + restCurve.dy,
        restPosAligned[0].z + restCurve.dz,
      );

      const isThumb = f === 1;
      const gamma = isThumb ? 0.40 : f === 5 ? 0.42 : 0.46;
      const uMax = Math.min(
        THREE.MathUtils.degToRad(isThumb ? 52 : 74),
        (Math.PI / (1 + gamma)) * 0.92,
      );
      const reachLut = new Float32Array(65);
      for (let k = 0; k <= 64; k++) {
        const uk = (uMax * k) / 64;
        const uk2 = (1 + gamma) * uk;
        const ax = l0 + l1 * Math.cos(uk) + l2 * Math.cos(uk2);
        const ay = -(l1 * Math.sin(uk) + l2 * Math.sin(uk2));
        reachLut[k] = Math.hypot(ax, ay);
      }

      chains.push({
        finger: f,
        isThumb,
        bones,
        restPosArm,
        restQuatArm,
        restPosAligned,
        restDirAligned: [d0, d1, d2],
        lengths: [l0, l1, l2],
        gamma,
        uMax,
        minReachable: reachLut[64],
        reachLut,
        restYaw,
        currentTipAligned: initTip.clone(),
        targetTipAligned: initTip.clone(),
        solvedJ1Aligned: restPosAligned[1].clone(),
        solvedJ2Aligned: restPosAligned[2].clone(),
        solvedTipAligned: restPosAligned[3].clone(),
        committedJ1Aligned: new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN),
        committedJ2Aligned: new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN),
        committedTipAligned: new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN),
        bonesCommitted: false,
        isActive: false,
        barreBlend: 0,
        targetBarreBlend: 0,
      });
    }

    rig.chains = chains;
    rig.loaded = true;
    rig.initialized = false;
  }

  /**
   * Analytic strictly-convex 3-link finger IK in palm-aligned meter space.
   * When `barreBlend > 0` on the left index finger, blends smoothly toward a flat straight
   * barre posture across the fretboard strings.
   */
  private solveFingerChain(rig: HandRig, chain: FingerChain, targetAligned: THREE.Vector3): void {
    const j0 = chain.restPosAligned[0];
    const [L0, L1, L2] = chain.lengths;
    const totalLen = L0 + L1 + L2;

    this.tmpVecA.subVectors(targetAligned, j0);

    const gamma = chain.gamma;
    const uMax = chain.uMax;
    const maxTotal = totalLen * 0.992;
    const minTotal = Math.max(chain.minReachable + 0.0015, chain.isActive ? 0.022 : totalLen * 0.68);

    const horizDist = Math.hypot(this.tmpVecA.x, this.tmpVecA.z);
    let yaw = chain.restYaw;
    if (horizDist > 0.001) {
      const rawYaw = Math.atan2(this.tmpVecA.x, -this.tmpVecA.z);
      let deltaYaw = rawYaw - chain.restYaw;
      if (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      else if (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      const maxSplay = chain.isActive
        ? ACTIVE_MAX_SPLAY_RAD[chain.finger]
        : IDLE_MAX_SPLAY_RAD[chain.finger];
      const clampedOffset = clamp(deltaYaw, -maxSplay, maxSplay);
      yaw = chain.restYaw + clampedOffset;
    }

    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    this.tmpForward.set(sinY, 0, -cosY);
    this.tmpSide.set(cosY, 0, sinY);

    let sFwd = this.tmpVecA.dot(this.tmpForward);
    const minFwd = chain.isActive ? 0.008 : 0.020;
    if (!chain.isThumb && sFwd < minFwd) {
      sFwd = minFwd;
    }
    let sUp = this.tmpVecA.y;

    let rTotal = Math.hypot(sFwd, sUp);
    if (rTotal > maxTotal) {
      if (chain.isActive && Math.abs(sUp) < maxTotal * 0.96 && rTotal <= maxTotal * 1.18) {
        sFwd = Math.sqrt(Math.max(1e-6, maxTotal * maxTotal - sUp * sUp));
      } else {
        const k = maxTotal / rTotal;
        sFwd *= k;
        sUp *= k;
      }
      rTotal = maxTotal;
    } else if (rTotal < minTotal) {
      if (chain.isActive && Math.abs(sUp) < minTotal * 0.95) {
        sFwd = Math.sqrt(Math.max(1e-6, minTotal * minTotal - sUp * sUp));
      } else if (rTotal < 1e-4) {
        sFwd = minTotal * 0.85;
        sUp = -minTotal * 0.50;
      } else {
        const k = minTotal / rTotal;
        sFwd *= k;
        sUp *= k;
      }
      rTotal = minTotal;
    }

    let u = 0;
    if (rTotal < totalLen * 0.9999) {
      const lut = chain.reachLut;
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

    // Flatten left index smoothly during barre chords (minimal joint bend across all barred strings)
    const b = chain.barreBlend;
    if (b > 0.001) {
      const flatU = THREE.MathUtils.degToRad(4.0);
      u = u * (1 - b) + flatU * b;
    }

    const u2 = (1 + gamma) * u;
    const archX = L0 + L1 * Math.cos(u) + L2 * Math.cos(u2);
    const archY = -(L1 * Math.sin(u) + L2 * Math.sin(u2));

    const psi = Math.atan2(sUp, sFwd);
    let theta0 = psi - Math.atan2(archY, archX);
    const maxTheta0 = THREE.MathUtils.degToRad(40);
    const minTheta0 = THREE.MathUtils.degToRad(-74);
    if (!chain.isActive && b < 0.05) {
      theta0 = clamp(theta0, minTheta0, maxTheta0);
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

    this.tmpJ1.copy(j0).addScaledVector(this.tmpForward, j1Fwd).addScaledVector(WORLD_UP, j1Up);
    this.tmpJ2.copy(j0).addScaledVector(this.tmpForward, j2Fwd).addScaledVector(WORLD_UP, j2Up);
    this.tmpTip.copy(j0).addScaledVector(this.tmpForward, tipFwd).addScaledVector(WORLD_UP, tipUp);

    chain.solvedJ1Aligned.copy(this.tmpJ1);
    chain.solvedJ2Aligned.copy(this.tmpJ2);
    chain.solvedTipAligned.copy(this.tmpTip);

    this.commitChainBones(rig, chain);
  }

  private commitChainBones(rig: HandRig, chain: FingerChain): void {
    if (
      chain.bonesCommitted &&
      chain.solvedTipAligned.distanceToSquared(chain.committedTipAligned) < 1e-10 &&
      chain.solvedJ2Aligned.distanceToSquared(chain.committedJ2Aligned) < 1e-10 &&
      chain.solvedJ1Aligned.distanceToSquared(chain.committedJ1Aligned) < 1e-10
    ) {
      return;
    }

    const j0 = chain.restPosAligned[0];
    const j1 = chain.solvedJ1Aligned;
    const j2 = chain.solvedJ2Aligned;
    const tip = chain.solvedTipAligned;

    this.tmpDir0.subVectors(j1, j0).normalize();
    this.tmpDir1.subVectors(j2, j1).normalize();
    this.tmpDir2.subVectors(tip, j2).normalize();

    this.tmpDelta0.setFromUnitVectors(chain.restDirAligned[0], this.tmpDir0);
    this.tmpDelta1.setFromUnitVectors(chain.restDirAligned[1], this.tmpDir1);
    this.tmpDelta2.setFromUnitVectors(chain.restDirAligned[2], this.tmpDir2);

    this.applyBoneTransform(rig, chain, 0, j0, this.tmpDelta0);
    this.applyBoneTransform(rig, chain, 1, j1, this.tmpDelta1);
    this.applyBoneTransform(rig, chain, 2, j2, this.tmpDelta2);
    this.applyBoneTransform(rig, chain, 3, tip, this.tmpDelta2);

    chain.committedJ1Aligned.copy(j1);
    chain.committedJ2Aligned.copy(j2);
    chain.committedTipAligned.copy(tip);
    chain.bonesCommitted = true;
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
      bone.position.copy(posAligned).applyQuaternion(rig.wristRestQuat).add(rig.wristRestPos);
    }
    this.tmpQuat
      .copy(rig.wristRestQuat)
      .multiply(deltaAligned)
      .multiply(rig.restAlignQuat)
      .multiply(chain.restQuatArm[idx]);
    bone.quaternion.copy(this.tmpQuat);
  }

  private worldPointToAligned(
    palmPos: THREE.Vector3,
    palmQuat: THREE.Quaternion,
    worldPt: THREE.Vector3,
    out: THREE.Vector3,
  ): THREE.Vector3 {
    this.tmpInvPalmQuat.copy(palmQuat).invert();
    return out.subVectors(worldPt, palmPos).applyQuaternion(this.tmpInvPalmQuat).multiplyScalar(INV_HAND_SCALE);
  }

  private updateLeftHandTargets(
    activePlans: GuitarNotePlan[],
    manualNotes: ManualGuitarNote[],
  ): void {
    const rig = this.leftRig;
    if (!rig.loaded) return;

    let barreFret = 0;
    let barreMinStr = 5;
    let barreMaxStr = 0;
    let sumZ = 0;
    let sumX = 0;
    let countFretted = 0;

    // Track per-finger fretted target (guitar finger 1..4 -> WebXR finger 2..5)
    const fingerTargetWorld: Array<THREE.Vector3 | null> = [null, null, null, null, null, null];
    let hasActive = false;

    for (const plan of activePlans) {
      if (plan.barreFret && plan.barreFret > 0) {
        barreFret = Math.max(barreFret, Math.round(plan.barreFret));
        barreMinStr = Math.min(barreMinStr, plan.stringIndex);
        barreMaxStr = Math.max(barreMaxStr, plan.stringIndex);
      }
      if (plan.fret <= 0 || plan.finger <= 0) continue;

      const si = clamp(Math.round(plan.stringIndex), 0, 5) as GuitarStringIndex;
      const z = getFretCenterZ(plan.fret);
      const u = clamp((z - NUT_Z) / SCALE_LENGTH, 0, 1);
      const pt = getStringPoint(si, u, new THREE.Vector3());
      pt.y = Math.max(pt.y + FINGER_PAD_LIFT_Y, FRET_TOP_Y + FINGER_PAD_LIFT_Y);

      const xrFinger = clamp(Math.round(plan.finger) + 1, 2, 5) as WebXrFinger;
      if (!fingerTargetWorld[xrFinger]) {
        fingerTargetWorld[xrFinger] = pt;
      }
      sumZ += z;
      sumX += pt.x;
      countFretted += 1;
      hasActive = true;
    }

    for (const mn of manualNotes) {
      const si = clamp(Math.round(mn.stringIndex), 0, 5) as GuitarStringIndex;
      const fret = mn.fret ?? clamp(mn.midi - GUITAR_OPEN_MIDI[si], 0, 24);
      if (fret <= 0) continue;
      const z = getFretCenterZ(fret);
      const u = clamp((z - NUT_Z) / SCALE_LENGTH, 0, 1);
      const pt = getStringPoint(si, u, new THREE.Vector3());
      pt.y = Math.max(pt.y + FINGER_PAD_LIFT_Y, FRET_TOP_Y + FINGER_PAD_LIFT_Y);
      const xrFinger = clamp(((fret - 1) % 4) + 2, 2, 5) as WebXrFinger;
      if (!fingerTargetWorld[xrFinger]) {
        fingerTargetWorld[xrFinger] = pt;
      }
      sumZ += z;
      sumX += pt.x;
      countFretted += 1;
      hasActive = true;
    }

    const isBarre = barreFret > 0 && barreMaxStr > barreMinStr;
    const primaryPlan = activePlans.find((p) => p.fret > 0) ?? activePlans[0];
    const fallbackPos = primaryPlan ? clamp(Math.round(primaryPlan.position || 1), 1, 15) : 1;
    const baseFretZ = isBarre
      ? getFretCenterZ(barreFret)
      : countFretted > 0
        ? sumZ / countFretted
        : getFretCenterZ(Math.min(18, fallbackPos + 1));

    // Gently shift palm slightly forward (+Z) so index lines up behind nutward frets and pinky behind bodyward
    const palmZ = isBarre ? baseFretZ + 0.12 : baseFretZ + 0.04;
    const meanStrX = countFretted > 0 ? sumX / countFretted : 0.0;
    const fbHalfW = getFretboardHalfWidth(palmZ);

    // Wrist hovers cleanly under/beyond the treble rim (+X), keeping E6 and e1 comfortably reachable
    const palmX = isBarre
      ? fbHalfW + 0.54
      : clamp(meanStrX + 0.72, fbHalfW + 0.44, fbHalfW + 0.66);
    const palmY = isBarre
      ? FRET_TOP_Y + 0.015
      : countFretted > 0
        ? FRET_TOP_Y + 0.055
        : FRET_TOP_Y + 0.13;

    rig.targetPos.set(palmX, palmY, palmZ);
    // +90° yaw aligns -Z (fingers) -> -X (treble rim toward bass E6), +X (index/thumb) -> -Z (nut)
    this.tmpEuler.set(isBarre ? -0.02 : -0.06, Math.PI * 0.5, isBarre ? 0.09 : 0.22, 'YXZ');
    rig.targetQuat.setFromEuler(this.tmpEuler);
    rig.targetRimBoost = hasActive ? 0.65 : 0.0;

    // Assign finger targets in aligned meter space using the TARGET palm pose for stable settling
    for (const chain of rig.chains) {
      const f = chain.finger;
      if (f === 1) {
        // Left thumb rests behind the center of the mahogany neck opposite middle finger
        chain.isActive = hasActive;
        chain.targetBarreBlend = 0;
        this.tmpWorldPt.set(0.02, FRET_TOP_Y - 0.22, palmZ - 0.05);
        this.worldPointToAligned(rig.targetPos, rig.targetQuat, this.tmpWorldPt, chain.targetTipAligned);
        // Clamp thumb gently inside comfortable rear-neck reach relative to palm
        const j0 = chain.restPosAligned[0];
        this.tmpVecB.subVectors(chain.targetTipAligned, j0);
        const maxThumb = (chain.lengths[0] + chain.lengths[1] + chain.lengths[2]) * 0.94;
        if (this.tmpVecB.length() > maxThumb) {
          this.tmpVecB.setLength(maxThumb);
          chain.targetTipAligned.copy(j0).add(this.tmpVecB);
        }
        continue;
      }

      if (f === 2 && isBarre) {
        // Flatten index straight across barred strings along fretCenterZ(barreFret)
        chain.isActive = true;
        chain.targetBarreBlend = 1.0;
        const z = getFretCenterZ(barreFret);
        const u = clamp((z - NUT_Z) / SCALE_LENGTH, 0, 1);
        const bassPt = getStringPoint(barreMinStr as GuitarStringIndex, u, this.tmpWorldPt);
        this.tmpWorldPt.set(bassPt.x - 0.02, FRET_TOP_Y + FINGER_PAD_LIFT_Y + 0.008, z);
        this.worldPointToAligned(rig.targetPos, rig.targetQuat, this.tmpWorldPt, chain.targetTipAligned);
        continue;
      }

      chain.targetBarreBlend = 0;
      const targetW = fingerTargetWorld[f];
      if (targetW) {
        chain.isActive = true;
        this.worldPointToAligned(rig.targetPos, rig.targetQuat, targetW, chain.targetTipAligned);
      } else {
        chain.isActive = false;
        const rc = REST_CURVE_LH[f];
        chain.targetTipAligned.set(
          chain.restPosAligned[0].x + rc.dx,
          chain.restPosAligned[0].y + rc.dy + (hasActive ? 0.006 : 0.002),
          chain.restPosAligned[0].z + rc.dz,
        );
      }
    }
  }

  private updateRightHandTargets(
    currentBeat: number,
    effectiveBpm: number,
    isPlaying: boolean,
    activePlans: GuitarNotePlan[],
    manualNotes: ManualGuitarNote[],
  ): void {
    const rig = this.rightRig;
    if (!rig.loaded) return;

    const safeBpm = Math.max(24, effectiveBpm || 100);
    const msPerBeat = 60000 / safeBpm;

    let strumDir: 'down' | 'up' | null = null;
    let strumAgeSec = 99;
    let pluckNormSum = 0;
    let pluckNormCount = 0;
    let activeStrokeEnergy = 0;

    // Track pluck impulse per right-hand finger: 1=p, 2=i, 3=m, 4=a
    const fingerImpulse: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0];
    const fingerTargetWorld: Array<THREE.Vector3 | null> = [null, null, null, null, null, null];

    if (isPlaying) {
      for (const plan of activePlans) {
        const si = clamp(Math.round(plan.stringIndex), 0, 5) as GuitarStringIndex;
        const physics = computeGuitarPluckPhysics(plan, safeBpm, 1.0);
        const elapsedMs = Math.max(0, (currentBeat - plan.startBeat) * msPerBeat);
        const rollMs = plan.chordRollOffsetMs ?? 0;
        const ageSec = Math.max(0, (elapsedMs - rollMs) / 1000);

        pluckNormSum += physics.pluckPositionNorm;
        pluckNormCount += 1;

        if (
          plan.strumDirection ||
          plan.rightHandFinger === 'strum-down' ||
          plan.rightHandFinger === 'strum-up'
        ) {
          const dir =
            plan.strumDirection ?? (plan.rightHandFinger === 'strum-up' ? 'up' : 'down');
          if (elapsedMs >= -4 && elapsedMs <= 260 && elapsedMs / 1000 < strumAgeSec) {
            strumDir = dir;
            strumAgeSec = elapsedMs / 1000;
            activeStrokeEnergy = Math.max(activeStrokeEnergy, physics.initialAmplitude);
          }
          continue;
        }

        const rhFinger: WebXrFinger =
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

        if (ageSec >= 0 && ageSec <= 0.16 && elapsedMs >= rollMs - 6) {
          const impulse = Math.sin(clamp(ageSec / 0.14, 0, 1) * Math.PI);
          if (impulse >= fingerImpulse[rhFinger]) {
            fingerImpulse[rhFinger] = impulse;
            const pluckZ =
              SOUNDHOLE_Z + (BRIDGE_Z - 0.28 - SOUNDHOLE_Z) * physics.pluckPositionNorm;
            const u = clamp((pluckZ - NUT_Z) / SCALE_LENGTH, 0, 1);
            const pt = getStringPoint(si, u, new THREE.Vector3());
            pt.y += 0.018 - impulse * 0.022;
            fingerTargetWorld[rhFinger] = pt;
            activeStrokeEnergy = Math.max(activeStrokeEnergy, impulse * physics.initialAmplitude);
          }
        }
      }
    }

    for (const mn of manualNotes) {
      const si = clamp(Math.round(mn.stringIndex), 0, 5) as GuitarStringIndex;
      const rhFinger: WebXrFinger = si <= 2 ? 1 : ((clamp(si - 1, 2, 4) as WebXrFinger));
      const pluckZ = SOUNDHOLE_Z + 0.16;
      const u = clamp((pluckZ - NUT_Z) / SCALE_LENGTH, 0, 1);
      const pt = getStringPoint(si, u, new THREE.Vector3());
      pt.y += 0.010;
      fingerTargetWorld[rhFinger] = pt;
      fingerImpulse[rhFinger] = 0.85;
      activeStrokeEnergy = Math.max(activeStrokeEnergy, 0.85);
    }

    const avgPluckNorm = pluckNormCount > 0 ? pluckNormSum / pluckNormCount : 0.32;
    const baseZ = SOUNDHOLE_Z + (BRIDGE_Z - 0.28 - SOUNDHOLE_Z) * clamp(avgPluckNorm, 0.08, 0.85);

    let strumOffsetX = 0;
    let strumRoll = 0;
    let strumPitch = 0;
    if (strumDir && strumAgeSec <= 0.22) {
      const p = clamp(strumAgeSec / 0.22, 0, 1);
      const wave = Math.sin(p * Math.PI);
      const sweep = strumDir === 'down' ? -0.10 + p * 0.26 : 0.16 - p * 0.26;
      strumOffsetX = sweep;
      strumRoll = strumDir === 'down' ? -wave * 0.14 : wave * 0.14;
      strumPitch = wave * 0.08;
    }

    // Hover cleanly over the soundhole rosette with fingertips aligned on the pluck ring
    rig.targetPos.set(-0.70 + strumOffsetX, SOUNDBOARD_Y + 0.44 - activeStrokeEnergy * 0.022, baseZ + 0.16);
    this.tmpEuler.set(-0.14 + strumPitch, -1.36, -0.05 + strumRoll, 'YXZ');
    rig.targetQuat.setFromEuler(this.tmpEuler);
    rig.targetRimBoost = activeStrokeEnergy * 0.72;

    for (const chain of rig.chains) {
      const f = chain.finger;
      chain.targetBarreBlend = 0;
      const targetW = fingerTargetWorld[f];
      if (targetW && fingerImpulse[f] > 0.05) {
        chain.isActive = true;
        this.worldPointToAligned(rig.targetPos, rig.targetQuat, targetW, chain.targetTipAligned);
      } else if (strumDir && f >= 2 && f <= 4) {
        // Gentle strum sweep fan across strings
        chain.isActive = true;
        const rc = REST_CURVE_RH[f];
        chain.targetTipAligned.set(
          chain.restPosAligned[0].x + rc.dx,
          chain.restPosAligned[0].y + rc.dy - 0.018,
          chain.restPosAligned[0].z + rc.dz - 0.006,
        );
      } else {
        chain.isActive = false;
        const rc = REST_CURVE_RH[f];
        chain.targetTipAligned.set(
          chain.restPosAligned[0].x + rc.dx,
          chain.restPosAligned[0].y + rc.dy,
          chain.restPosAligned[0].z + rc.dz,
        );
      }
    }
  }

  private stepRig(rig: HandRig, dt: number, isPlaying: boolean): boolean {
    if (!rig.loaded) return false;

    const posTau = isPlaying ? 0.065 : 0.12;
    const tipTau = isPlaying ? 0.028 : 0.10;
    const posRate = rig.initialized ? 1 - Math.exp(-dt / posTau) : 1.0;
    const tipRate = rig.initialized ? 1 - Math.exp(-dt / tipTau) : 1.0;

    let animating = false;

    if (rig.currentPos.distanceToSquared(rig.targetPos) > 1e-6) {
      rig.currentPos.lerp(rig.targetPos, posRate);
      animating = true;
    } else if (!rig.currentPos.equals(rig.targetPos)) {
      rig.currentPos.copy(rig.targetPos);
    }

    if (1 - Math.abs(rig.currentQuat.dot(rig.targetQuat)) > 1e-6) {
      rig.currentQuat.slerp(rig.targetQuat, posRate);
      animating = true;
    } else if (!rig.currentQuat.equals(rig.targetQuat)) {
      rig.currentQuat.copy(rig.targetQuat);
    }

    if (Math.abs(rig.targetRimBoost - rig.currentRimBoost) > 0.003) {
      rig.currentRimBoost += (rig.targetRimBoost - rig.currentRimBoost) * (1 - Math.exp(-dt / 0.07));
      animating = true;
    } else {
      rig.currentRimBoost = rig.targetRimBoost;
    }

    rig.palmGroup.position.copy(rig.currentPos);
    rig.palmGroup.quaternion.copy(rig.currentQuat);

    if (rig.uniforms) {
      rig.uniforms.uRimBoost.value = rig.currentRimBoost;
      rig.uniforms.uOpacity.value = rig.baseOpacity;
    }

    for (const chain of rig.chains) {
      if (chain.currentTipAligned.distanceToSquared(chain.targetTipAligned) > 1e-7) {
        chain.currentTipAligned.lerp(chain.targetTipAligned, tipRate);
        animating = true;
      } else {
        chain.currentTipAligned.copy(chain.targetTipAligned);
      }

      if (Math.abs(chain.targetBarreBlend - chain.barreBlend) > 0.004) {
        chain.barreBlend += (chain.targetBarreBlend - chain.barreBlend) * posRate;
        animating = true;
      } else {
        chain.barreBlend = chain.targetBarreBlend;
      }

      this.solveFingerChain(rig, chain, chain.currentTipAligned);
    }

    rig.initialized = true;
    return animating;
  }

  public setTheme(theme: 'dark' | 'light'): void {
    this.theme = theme;
    const isLight = theme === 'light';
    this.leftRig.baseOpacity = isLight ? 0.84 : 0.80;
    this.rightRig.baseOpacity = isLight ? 0.88 : 0.86;

    const leftBody = isLight ? 0x0284c7 : 0x38bdf8;
    const leftBase = isLight ? 0x0369a1 : 0x0284c7;
    const leftRim = isLight ? 0x38bdf8 : 0xbae6fd;

    // Rich deep copper-amber glass pops crisply against the bright cream spruce soundboard
    // while glowing gold along edges against the dark studio backdrop.
    const rightBody = isLight ? 0x9a3412 : 0xb45309;
    const rightBase = isLight ? 0x7c2d12 : 0x92400e;
    const rightRim = isLight ? 0xd97706 : 0xfbbf24;

    if (this.leftRig.glassMat && this.leftRig.uniforms) {
      this.leftRig.glassMat.color.setHex(leftBody);
      this.leftRig.glassMat.emissive.setHex(leftBase);
      this.leftRig.glassMat.emissiveIntensity = isLight ? 0.28 : 0.24;
      this.leftRig.uniforms.uRimColor.value.setHex(leftRim);
      this.leftRig.uniforms.uOpacity.value = this.leftRig.baseOpacity;
    }
    if (this.rightRig.glassMat && this.rightRig.uniforms) {
      this.rightRig.glassMat.color.setHex(rightBody);
      this.rightRig.glassMat.emissive.setHex(rightBase);
      this.rightRig.glassMat.emissiveIntensity = isLight ? 0.26 : 0.30;
      this.rightRig.uniforms.uRimColor.value.setHex(rightRim);
      this.rightRig.uniforms.uOpacity.value = this.rightRig.baseOpacity;
    }
  }

  public update(
    dt: number,
    currentBeat: number,
    effectiveBpm: number,
    isPlaying: boolean,
    activePlans: GuitarNotePlan[],
    manualNotes: ManualGuitarNote[],
    settings: GuitarVisualizerSettings,
  ): boolean {
    const visible = settings.showHands;
    this.group.visible = visible;
    if (!visible) return false;

    this.updateLeftHandTargets(activePlans, manualNotes);
    this.updateRightHandTargets(currentBeat, effectiveBpm, isPlaying, activePlans, manualNotes);

    const leftAnim = this.stepRig(this.leftRig, dt, isPlaying);
    const rightAnim = this.stepRig(this.rightRig, dt, isPlaying);
    return leftAnim || rightAnim;
  }

  private disposeObjectTree(root: THREE.Object3D): void {
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      if (node.geometry && !isSharedGuitarResource(node.geometry)) {
        node.geometry.dispose();
      }
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const mat of mats) {
        if (!mat || isSharedGuitarResource(mat)) continue;
        for (const val of Object.values(mat)) {
          if (val instanceof THREE.Texture && !isSharedGuitarResource(val)) {
            val.dispose();
          }
        }
        mat.dispose();
      }
    });
  }

  public dispose(): void {
    this.disposed = true;
    for (const rig of [this.leftRig, this.rightRig]) {
      if (rig.skeleton) {
        rig.skeleton.dispose();
        rig.skeleton = null;
      }
      if (rig.armature) {
        this.disposeObjectTree(rig.armature);
        rig.palmGroup.remove(rig.armature);
        rig.armature = null;
      }
      rig.glassMat = null;
      rig.uniforms = null;
      rig.chains.length = 0;
    }
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }
}
