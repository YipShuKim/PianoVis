import * as THREE from 'three';
import type {
  ManualViolinNote,
  ViolinNotePlan,
  ViolinVisualizerSettings,
} from '../../types/violin';
import {
  cloneSkinnedViolinModelSharingResources,
  getCachedViolinHandTemplate,
  isSharedViolinResource,
} from '../../utils/violinModelCache';
import {
  VIOLIN_FINGER_BONE_NAMES,
  VIOLIN_HAND_SCALE,
  VIOLIN_REST_CURVE_LH,
  VIOLIN_REST_CURVE_RH,
  auditViolinHandPose,
  buildViolinReachLut,
  computeViolinLeftHandPose,
  computeViolinRightHandPose,
  createDefaultBowFrogFrame,
  createEmptyViolinPoseTarget,
  createSolvedViolinFingerStates,
  getViolinFingerGamma,
  getViolinFingerUMax,
  getViolinFingerboardTopY,
  getViolinSemitoneZ,
  resolveEffectiveViolinLeftHandPlans,
  solveViolinHandFull,
  type SolvedViolinFingerState,
  type ViolinBowFrogFrame,
  type ViolinFingerSpec,
  type ViolinHandAuditMetrics,
  type ViolinHandPoseTarget,
  type ViolinHandSide,
  type ViolinXrFinger,
} from './violinHandSolver';

export { VIOLIN_HAND_SCALE };

interface GlassUniforms {
  uOpacity: { value: number };
  uRimBoost: { value: number };
  uRimColor: { value: THREE.Color };
  uWristPos: { value: THREE.Vector3 };
  uWristFwd: { value: THREE.Vector3 };
}

interface FingerChain {
  finger: ViolinXrFinger;
  isThumb: boolean;
  bones: [THREE.Bone, THREE.Bone, THREE.Bone, THREE.Bone];
  restPosArm: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  restQuatArm: [THREE.Quaternion, THREE.Quaternion, THREE.Quaternion, THREE.Quaternion];
  restPosAligned: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  restDirAligned: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  spec: ViolinFingerSpec;
  currentTipAligned: THREE.Vector3;
  committedJ1Aligned: THREE.Vector3;
  committedJ2Aligned: THREE.Vector3;
  committedTipAligned: THREE.Vector3;
  bonesCommitted: boolean;
}

interface HandRig {
  side: ViolinHandSide;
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
  specs: ViolinFingerSpec[];
  poseTarget: ViolinHandPoseTarget;
  solvedStates: [
    SolvedViolinFingerState,
    SolvedViolinFingerState,
    SolvedViolinFingerState,
    SolvedViolinFingerState,
    SolvedViolinFingerState,
  ];
  currentPos: THREE.Vector3;
  renderedPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  currentQuat: THREE.Quaternion;
  targetQuat: THREE.Quaternion;
  currentRimBoost: number;
  targetRimBoost: number;
  baseColor: number;
  brightColor: number;
  rimColor: number;
  baseOpacity: number;
  initialized: boolean;
  lastSolvedPos: THREE.Vector3;
  lastSolvedQuat: THREE.Quaternion;
  lastSolvedActiveMask: number;
  lastSolvedBowKey: string;
}

export interface ViolinHandsAuditSnapshot {
  left: ViolinHandAuditMetrics & { loaded: boolean; palmPos: { x: number; y: number; z: number } };
  right: ViolinHandAuditMetrics & { loaded: boolean; palmPos: { x: number; y: number; z: number } };
}

/**
 * Renders translucent 3D violin left stopping hand & right bow-hold hand using the self-hosted
 * `/models/hands/{left,right}.glb` meshes. Every animation frame delegates pose feasibility,
 * strictly-convex 3-link IK, 10-pass 3D violin solid clearance, and inter-finger capsule
 * separation to `violinHandSolver.ts`.
 */
export class ViolinHands3D {
  public readonly group = new THREE.Group();

  private readonly leftRig: HandRig;
  private readonly rightRig: HandRig;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly sharedPrepassMat: THREE.MeshBasicMaterial;
  private readonly onLoaded?: () => void;
  private readonly effectiveLeftPlansBuffer: ViolinNotePlan[] = [];
  private lastHandPosition = 1;
  private readonly fallbackBowFrame: ViolinBowFrogFrame = createDefaultBowFrogFrame();
  private lastBowFrame: ViolinBowFrogFrame = this.fallbackBowFrame;
  private theme: 'dark' | 'light' = 'dark';
  private disposed = false;

  // Reusable scratch objects (zero per-frame heap allocations)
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
  private readonly tmpPalmPos = { x: 0, y: 0, z: 0 };
  private readonly tmpPalmQuat = { x: 0, y: 0, z: 0, w: 1 };
  private readonly tmpTipTargets: [
    { x: number; y: number; z: number },
    { x: number; y: number; z: number },
    { x: number; y: number; z: number },
    { x: number; y: number; z: number },
    { x: number; y: number; z: number },
  ] = [
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: 0 },
  ];

  constructor(onLoaded?: () => void) {
    this.onLoaded = onLoaded;
    this.group.name = 'ViolinHands3D';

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

  private createHandRig(side: ViolinHandSide): HandRig {
    const isLeft = side === 'left';
    const palmGroup = new THREE.Group();
    palmGroup.name = `ViolinHand_${side}`;

    const baseColor = isLeft ? 0x0284c7 : 0x7c2d12;
    const brightColor = isLeft ? 0x38bdf8 : 0x9a3412;
    const rimColorHex = isLeft ? 0x7dd3fc : 0xfbbf24;

    const initZ = getViolinSemitoneZ(4) + 0.14;
    const initPos = isLeft
      ? new THREE.Vector3(0.92, getViolinFingerboardTopY(initZ) + 0.27, initZ)
      : new THREE.Vector3(1.26, 0.88, 1.78);
    const initEuler = isLeft
      ? new THREE.Euler(0.03, 1.54, -0.125, 'YXZ')
      : new THREE.Euler(-0.28, 0.16, -0.14, 'YXZ');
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
      specs: [],
      poseTarget: createEmptyViolinPoseTarget(),
      solvedStates: createSolvedViolinFingerStates(),
      currentPos: initPos.clone(),
      renderedPos: initPos.clone(),
      targetPos: initPos.clone(),
      currentQuat: initQuat.clone(),
      targetQuat: initQuat.clone(),
      currentRimBoost: 0,
      targetRimBoost: 0,
      baseColor,
      brightColor,
      rimColor: rimColorHex,
      baseOpacity: isLeft ? 0.80 : 0.86,
      initialized: false,
      lastSolvedPos: new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN),
      lastSolvedQuat: new THREE.Quaternion(Number.NaN, Number.NaN, Number.NaN, Number.NaN),
      lastSolvedActiveMask: -1,
      lastSolvedBowKey: '',
    };
  }

  private createCrystalGlassMaterial(
    rig: HandRig,
    wristPos: THREE.Vector3,
    wristFwd: THREE.Vector3,
  ): { material: THREE.MeshPhongMaterial; uniforms: GlassUniforms } {
    const uniforms: GlassUniforms = {
      uOpacity: { value: rig.baseOpacity },
      uRimBoost: { value: 0 },
      uRimColor: { value: new THREE.Color(rig.rimColor) },
      uWristPos: { value: wristPos.clone() },
      uWristFwd: { value: wristFwd.clone() },
    };

    const material = new THREE.MeshPhongMaterial({
      color: rig.brightColor,
      emissive: rig.baseColor,
      emissiveIntensity: 0.24,
      specular: 0xffffff,
      shininess: 92,
      transparent: true,
      opacity: rig.baseOpacity,
      depthWrite: false,
      depthTest: true,
      side: THREE.FrontSide,
    });

    material.customProgramCacheKey = () => `pianovis-violin-hand-glass-v1-${rig.side}`;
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
float pvWristFade = smoothstep(-0.010, 0.032, vPalmDist);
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
      const template = await getCachedViolinHandTemplate(rig.side);
      if (this.disposed) return;
      const cloned = cloneSkinnedViolinModelSharingResources(template);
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

    rig.skeleton = skinnedMesh.skeleton;
    const oldMats = Array.isArray(skinnedMesh.material)
      ? skinnedMesh.material
      : [skinnedMesh.material];
    for (const m of oldMats) {
      if (m && !isSharedViolinResource(m)) {
        this.disposables.push(m);
      }
    }

    rig.wristRestPos.copy(wristBone.position);
    rig.wristRestQuat.copy(wristBone.quaternion);
    rig.restAlignQuat.copy(wristBone.quaternion).invert();

    const armature = sceneRoot;
    armature.scale.setScalar(VIOLIN_HAND_SCALE);
    armature.quaternion.copy(rig.restAlignQuat);
    armature.position
      .copy(rig.wristRestPos)
      .multiplyScalar(-VIOLIN_HAND_SCALE)
      .applyQuaternion(rig.restAlignQuat);
    rig.armature = armature;
    rig.palmGroup.add(armature);

    const wristFwdArm = new THREE.Vector3(0, 0, -1).applyQuaternion(rig.wristRestQuat).normalize();

    // Pass 1: Depth-prepass SkinnedMesh twin bound to the exact same skeleton (zero self-occlusion)
    const prepassMesh = new THREE.SkinnedMesh(skinnedMesh.geometry, this.sharedPrepassMat);
    prepassMesh.name = `ViolinHandPrepass_${rig.side}`;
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
    skinnedMesh.name = `ViolinHandGlass_${rig.side}`;
    skinnedMesh.material = glassMat;
    skinnedMesh.castShadow = false;
    skinnedMesh.receiveShadow = false;
    skinnedMesh.frustumCulled = false;
    skinnedMesh.renderOrder = 11;

    rig.glassMat = glassMat;
    rig.uniforms = uniforms;
    this.disposables.push(glassMat);

    // Build flat-bone IK chains directly from GLB rest transforms
    const restTable = rig.side === 'left' ? VIOLIN_REST_CURVE_LH : VIOLIN_REST_CURVE_RH;
    const chains: FingerChain[] = [];
    const specs: ViolinFingerSpec[] = [];
    for (const f of [1, 2, 3, 4, 5] as ViolinXrFinger[]) {
      const names = VIOLIN_FINGER_BONE_NAMES[f];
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

      const gamma = getViolinFingerGamma(f, rig.side);
      const uMax = getViolinFingerUMax(f, rig.side);
      const reachLut = buildViolinReachLut([l0, l1, l2], gamma, uMax);

      const spec: ViolinFingerSpec = {
        finger: f,
        isThumb: f === 1,
        j0Aligned: { x: restPosAligned[0].x, y: restPosAligned[0].y, z: restPosAligned[0].z },
        lengths: [l0, l1, l2],
        gamma,
        uMax,
        minReachable: reachLut[64],
        reachLut,
        restYaw,
      };
      specs.push(spec);

      const restCurve = restTable[f];
      const initTip = new THREE.Vector3(
        restPosAligned[0].x + restCurve.dx,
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
        spec,
        currentTipAligned: initTip.clone(),
        committedJ1Aligned: new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN),
        committedJ2Aligned: new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN),
        committedTipAligned: new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN),
        bonesCommitted: false,
      });
    }

    rig.chains = chains;
    rig.specs = specs;
    rig.loaded = true;
    rig.initialized = false;
  }

  private commitChainBones(
    rig: HandRig,
    chain: FingerChain,
    state: SolvedViolinFingerState,
  ): void {
    const j1 = this.tmpJ1.set(state.ik.j1Aligned.x, state.ik.j1Aligned.y, state.ik.j1Aligned.z);
    const j2 = this.tmpJ2.set(state.ik.j2Aligned.x, state.ik.j2Aligned.y, state.ik.j2Aligned.z);
    const tip = this.tmpTip.set(state.ik.tipAligned.x, state.ik.tipAligned.y, state.ik.tipAligned.z);

    if (
      chain.bonesCommitted &&
      tip.distanceToSquared(chain.committedTipAligned) < 1e-10 &&
      j2.distanceToSquared(chain.committedJ2Aligned) < 1e-10 &&
      j1.distanceToSquared(chain.committedJ1Aligned) < 1e-10
    ) {
      return;
    }

    const j0 = chain.restPosAligned[0];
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

  private stepRig(rig: HandRig, dt: number, isPlaying: boolean): boolean {
    if (!rig.loaded) return false;

    const pt = rig.poseTarget;
    rig.targetPos.set(pt.palmPos.x, pt.palmPos.y, pt.palmPos.z);
    rig.targetQuat.set(pt.palmQuat.x, pt.palmQuat.y, pt.palmQuat.z, pt.palmQuat.w);
    rig.targetRimBoost = pt.rimBoost;

    // Right bow hand stays in tight lockstep with the live bow frog; left hand shifts smoothly
    const isRight = rig.side === 'right';
    const posTau = isRight ? (isPlaying ? 0.008 : 0.08) : isPlaying ? 0.055 : 0.11;
    const tipTau = isRight ? (isPlaying ? 0.012 : 0.08) : isPlaying ? 0.025 : 0.09;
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

    if (rig.uniforms) {
      rig.uniforms.uRimBoost.value = rig.currentRimBoost;
      rig.uniforms.uOpacity.value = rig.baseOpacity;
    }

    let tipSnapped = false;
    for (let i = 0; i < 5; i++) {
      const chain = rig.chains[i];
      const targetTip = pt.tipAligned[i];
      const dx = chain.currentTipAligned.x - targetTip.x;
      const dy = chain.currentTipAligned.y - targetTip.y;
      const dz = chain.currentTipAligned.z - targetTip.z;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq > 1e-7) {
        chain.currentTipAligned.x += (targetTip.x - chain.currentTipAligned.x) * tipRate;
        chain.currentTipAligned.y += (targetTip.y - chain.currentTipAligned.y) * tipRate;
        chain.currentTipAligned.z += (targetTip.z - chain.currentTipAligned.z) * tipRate;
        animating = true;
      } else if (dSq > 0) {
        chain.currentTipAligned.set(targetTip.x, targetTip.y, targetTip.z);
        tipSnapped = true;
      }

      this.tmpTipTargets[i].x = chain.currentTipAligned.x;
      this.tmpTipTargets[i].y = chain.currentTipAligned.y;
      this.tmpTipTargets[i].z = chain.currentTipAligned.z;
    }

    this.tmpPalmPos.x = rig.currentPos.x;
    this.tmpPalmPos.y = rig.currentPos.y;
    this.tmpPalmPos.z = rig.currentPos.z;
    this.tmpPalmQuat.x = rig.currentQuat.x;
    this.tmpPalmQuat.y = rig.currentQuat.y;
    this.tmpPalmQuat.z = rig.currentQuat.z;
    this.tmpPalmQuat.w = rig.currentQuat.w;

    const activeMask =
      (pt.isActive[0] ? 1 : 0) |
      (pt.isActive[1] ? 2 : 0) |
      (pt.isActive[2] ? 4 : 0) |
      (pt.isActive[3] ? 8 : 0) |
      (pt.isActive[4] ? 16 : 0);
    const bowKey = isRight
      ? `${this.lastBowFrame.assemblyPos.x.toFixed(4)},${this.lastBowFrame.assemblyPos.y.toFixed(4)},${this.lastBowFrame.assemblyPos.z.toFixed(4)},${this.lastBowFrame.assemblyQuat.x.toFixed(4)},${this.lastBowFrame.assemblyQuat.y.toFixed(4)},${this.lastBowFrame.assemblyQuat.z.toFixed(4)},${this.lastBowFrame.assemblyQuat.w.toFixed(4)}`
      : '';

    const needsSolve =
      !rig.initialized ||
      animating ||
      tipSnapped ||
      activeMask !== rig.lastSolvedActiveMask ||
      bowKey !== rig.lastSolvedBowKey ||
      rig.currentPos.distanceToSquared(rig.lastSolvedPos) > 1e-10 ||
      1 - Math.abs(rig.currentQuat.dot(rig.lastSolvedQuat)) > 1e-10;

    if (needsSolve) {
      // Full 10-pass 3D violin & bow-stick obstacle clearance + inter-finger capsule separation
      solveViolinHandFull(
        rig.side,
        rig.specs,
        this.tmpPalmPos,
        this.tmpPalmQuat,
        this.tmpTipTargets,
        pt.isActive,
        rig.solvedStates,
        isRight ? this.lastBowFrame : null,
      );

      // Never feed transient clearance nudges back into `rig.currentPos` — keeps smoothing
      // strictly monotonic and eliminates any 60Hz sawtooth palm oscillation forever.
      rig.renderedPos.set(this.tmpPalmPos.x, this.tmpPalmPos.y, this.tmpPalmPos.z);
      rig.palmGroup.position.copy(rig.renderedPos);
      rig.palmGroup.quaternion.copy(rig.currentQuat);

      for (let i = 0; i < 5; i++) {
        this.commitChainBones(rig, rig.chains[i], rig.solvedStates[i]);
      }

      rig.lastSolvedPos.copy(rig.currentPos);
      rig.lastSolvedQuat.copy(rig.currentQuat);
      rig.lastSolvedActiveMask = activeMask;
      rig.lastSolvedBowKey = bowKey;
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
    isPlaying: boolean,
    activePlans: ViolinNotePlan[],
    manualNotes: ManualViolinNote[],
    settings: ViolinVisualizerSettings,
    bowFrogFrame?: ViolinBowFrogFrame | null,
    currentBeat?: number,
    effectiveBpm?: number,
    allPlans?: readonly ViolinNotePlan[],
  ): boolean {
    const visible = settings.showHands;
    this.group.visible = visible;
    if (!visible) return false;

    this.lastBowFrame = bowFrogFrame ?? this.fallbackBowFrame;
    if (this.leftRig.loaded) {
      const effectivePlans =
        currentBeat !== undefined && allPlans
          ? resolveEffectiveViolinLeftHandPlans(
              currentBeat,
              effectiveBpm ?? 100,
              activePlans,
              allPlans,
              this.effectiveLeftPlansBuffer,
            )
          : activePlans;

      for (let i = 0; i < effectivePlans.length; i++) {
        const p = effectivePlans[i];
        if (p.position >= 1) {
          this.lastHandPosition = p.position;
          break;
        }
      }
      if (effectivePlans.length === 0) {
        for (let i = 0; i < activePlans.length; i++) {
          const p = activePlans[i];
          if (p.position >= 1) {
            this.lastHandPosition = p.position;
            break;
          }
        }
      }

      computeViolinLeftHandPose(
        this.leftRig.specs,
        effectivePlans,
        manualNotes,
        this.leftRig.poseTarget,
        this.lastHandPosition,
      );
    }
    if (this.rightRig.loaded) {
      computeViolinRightHandPose(
        this.rightRig.specs,
        this.lastBowFrame,
        this.rightRig.poseTarget,
      );
    }

    const leftAnim = this.stepRig(this.leftRig, dt, isPlaying);
    const rightAnim = this.stepRig(this.rightRig, dt, isPlaying);
    return leftAnim || rightAnim;
  }

  /** Returns live world-space collision & alignment metrics for automated WebGL auditing. */
  public getAuditSnapshot(): ViolinHandsAuditSnapshot {
    const snap = (rig: HandRig) => {
      const palmPos = { x: rig.renderedPos.x, y: rig.renderedPos.y, z: rig.renderedPos.z };
      const palmQuat = {
        x: rig.currentQuat.x,
        y: rig.currentQuat.y,
        z: rig.currentQuat.z,
        w: rig.currentQuat.w,
      };
      if (!rig.loaded) {
        return {
          loaded: false,
          palmPos,
          maxViolinPen: 0,
          maxBowStickPen: 0,
          maxPalmPen: 0,
          maxInterFingerPen: 0,
          minFingerY: 0,
          worstFinger: 0,
          worstSegment: 0,
          fingers: [],
        };
      }
      const metrics = auditViolinHandPose(
        rig.specs,
        palmPos,
        palmQuat,
        rig.solvedStates,
        rig.poseTarget.targetWorld,
        rig.side === 'right' ? this.lastBowFrame : null,
      );
      return { loaded: true, palmPos, ...metrics };
    };
    return {
      left: snap(this.leftRig),
      right: snap(this.rightRig),
    };
  }

  private disposeObjectTree(root: THREE.Object3D): void {
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      if (node.geometry && !isSharedViolinResource(node.geometry)) {
        node.geometry.dispose();
      }
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const mat of mats) {
        if (!mat || isSharedViolinResource(mat)) continue;
        for (const val of Object.values(mat)) {
          if (val instanceof THREE.Texture && !isSharedViolinResource(val)) {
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
      rig.specs.length = 0;
    }
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }
}
