import * as THREE from 'three';
import type {
  GuitarNotePlan,
  GuitarVisualizerSettings,
  ManualGuitarNote,
} from '../../types/guitar';
import {
  cloneSkinnedModelSharingResources,
  getCachedGuitarHandTemplate,
  isSharedGuitarResource,
} from '../../utils/guitarModelCache';
import { SOUNDBOARD_Y, SOUNDHOLE_Z, getFretCenterZ } from './GuitarGeometry3D';
import {
  GUITAR_FINGER_BONE_NAMES,
  GUITAR_HAND_SCALE,
  GUITAR_REST_CURVE_LH,
  GUITAR_REST_CURVE_RH,
  auditGuitarHandPose,
  buildGuitarReachLut,
  buildLeftHandGripBasis,
  computeLeftHandPose,
  computeRightHandPose,
  createEmptyPoseTarget,
  createSolvedFingerStates,
  getGuitarFingerGamma,
  getGuitarFingerUMax,
  solveGuitarHandFull,
  type GuitarFingerSpec,
  type GuitarHandAuditMetrics,
  type GuitarHandPoseTarget,
  type GuitarHandSide,
  type GuitarStrumEvent,
  type GuitarXrFinger,
  type SolvedGuitarFingerState,
} from './guitarHandSolver';

export { GUITAR_HAND_SCALE };

interface GlassUniforms {
  uOpacity: { value: number };
  uRimBoost: { value: number };
  uRimColor: { value: THREE.Color };
  uWristPos: { value: THREE.Vector3 };
  uWristFwd: { value: THREE.Vector3 };
}

interface FingerChain {
  finger: GuitarXrFinger;
  isThumb: boolean;
  bones: [THREE.Bone, THREE.Bone, THREE.Bone, THREE.Bone];
  restPosArm: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  restQuatArm: [THREE.Quaternion, THREE.Quaternion, THREE.Quaternion, THREE.Quaternion];
  restPosAligned: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  restDirAligned: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  spec: GuitarFingerSpec;
  currentTipAligned: THREE.Vector3;
  committedJ1Aligned: THREE.Vector3;
  committedJ2Aligned: THREE.Vector3;
  committedTipAligned: THREE.Vector3;
  bonesCommitted: boolean;
}

interface HandRig {
  side: GuitarHandSide;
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
  specs: GuitarFingerSpec[];
  poseTarget: GuitarHandPoseTarget;
  solvedStates: [
    SolvedGuitarFingerState,
    SolvedGuitarFingerState,
    SolvedGuitarFingerState,
    SolvedGuitarFingerState,
    SolvedGuitarFingerState,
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
}

export interface GuitarHandsAuditSnapshot {
  left: GuitarHandAuditMetrics & { loaded: boolean; palmPos: { x: number; y: number; z: number } };
  right: GuitarHandAuditMetrics & { loaded: boolean; palmPos: { x: number; y: number; z: number } };
}

/**
 * Renders translucent 3D guitar left & right hands using the self-hosted `/models/hands/*.glb`
 * meshes. All pose feasibility, strictly-convex 3-link IK, 3D neck/body/bridge surface clearance,
 * and inter-finger capsule separation are delegated to `guitarHandSolver.ts` and enforced on
 * every animation frame so neither active nor idle fingers ever clip through the guitar.
 */
export class GuitarHands3D {
  public readonly group = new THREE.Group();

  private readonly leftRig: HandRig;
  private readonly rightRig: HandRig;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly onLoaded?: () => void;
  private theme: 'dark' | 'light' = 'dark';
  private disposed = false;
  private lastBeat = Number.NaN;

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
  private readonly tmpBarreBlends: [number, number, number, number, number] = [0, 0, 0, 0, 0];

  constructor(onLoaded?: () => void) {
    this.onLoaded = onLoaded;
    this.group.name = 'GuitarHands3D';

    this.leftRig = this.createHandRig('left');
    this.rightRig = this.createHandRig('right');
    this.group.add(this.leftRig.palmGroup, this.rightRig.palmGroup);

    void this.loadHand(this.leftRig);
    void this.loadHand(this.rightRig);
  }

  private createHandRig(side: GuitarHandSide): HandRig {
    const isLeft = side === 'left';
    const palmGroup = new THREE.Group();
    palmGroup.name = `GuitarHand_${side}`;

    const baseColor = isLeft ? 0x0284c7 : 0x3b1106;
    const brightColor = isLeft ? 0x38bdf8 : 0x7c2d12;
    const rimColorHex = isLeft ? 0xbae6fd : 0xd97706;

    const initPos = isLeft
      ? new THREE.Vector3(0.41, -0.06, getFretCenterZ(2) + 0.14)
      : new THREE.Vector3(-0.68, SOUNDBOARD_Y + 0.415, SOUNDHOLE_Z + 0.40);
    let initQuat: THREE.Quaternion;
    if (isLeft) {
      const { quat } = buildLeftHandGripBasis(0, false, 0);
      initQuat = new THREE.Quaternion(quat.x, quat.y, quat.z, quat.w);
    } else {
      initQuat = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(-0.08, -1.24, -0.06, 'YXZ'),
      );
    }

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
      poseTarget: createEmptyPoseTarget(),
      solvedStates: createSolvedFingerStates(),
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
      baseOpacity: isLeft ? 0.80 : 0.92,
      initialized: false,
    };
  }

  private createCrystalGlassMaterial(
    rig: HandRig,
    wristPos: THREE.Vector3,
    wristFwd: THREE.Vector3,
  ): { material: THREE.MeshPhongMaterial; uniforms: GlassUniforms } {
    const isRight = rig.side === 'right';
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
      emissiveIntensity: isRight ? 0.24 : 0.22,
      specular: isRight ? 0xf59e0b : rig.rimColor,
      shininess: isRight ? 82 : 96,
      transparent: true,
      opacity: rig.baseOpacity,
      depthWrite: false,
      depthTest: true,
      side: THREE.FrontSide,
    });

    const wristFadeMin = isRight ? '0.002' : '-0.008';
    const wristFadeMax = isRight ? '0.038' : '0.032';
    const alphaBase = isRight ? '0.68' : '0.50';
    const alphaEdge = isRight ? '0.96' : '0.95';
    const rimGain = isRight ? '0.90' : '1.20';
    const rimBoostGain = isRight ? '0.32' : '0.56';
    const bodyShade = isRight ? '0.76' : '0.88';
    const rimMix = isRight ? '0.52' : '0.82';
    const peakGain = isRight ? '0.12' : '0.32';
    const peakBoostGain = isRight ? '0.18' : '0.36';

    material.customProgramCacheKey = () => `pianovis-guitar-hand-glass-v8-${rig.side}`;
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
          `float pvNdv = clamp(abs(dot(normal, geometryViewDir)), 0.0, 1.0);
float pvOm = 1.0 - pvNdv;
float pvSqrt = sqrt(pvOm);
float pvFresnel = pvOm * pvSqrt * sqrt(pvSqrt);
float pvWristFade = smoothstep(${wristFadeMin}, ${wristFadeMax}, vPalmDist);
float pvGlassAlpha = mix(${alphaBase}, ${alphaEdge}, pvFresnel) * uOpacity * pvWristFade;
vec3 pvRimGlow = uRimColor * (${rimGain} + uRimBoost * ${rimBoostGain});
outgoingLight = mix(outgoingLight * ${bodyShade}, pvRimGlow, pvFresnel * ${rimMix} * pvWristFade);
float pvF3 = pvFresnel * pvFresnel * pvFresnel;
outgoingLight += uRimColor * pvF3 * (${peakGain} + uRimBoost * ${peakBoostGain}) * pvWristFade;
diffuseColor.a = clamp(pvGlassAlpha, 0.0, 0.97);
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

    // Pass 2: Visible Crystal Fresnel Glass SkinnedMesh (created first to share wrist uniforms)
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

    // Pass 1: Depth-prepass SkinnedMesh twin discarding the faded wrist tail so
    // invisible forearm fragments never occlude the headstock or guitar body.
    const prepassMat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: true,
      depthTest: true,
      side: THREE.FrontSide,
    });
    prepassMat.customProgramCacheKey = () => `pianovis-guitar-hand-prepass-v8-${rig.side}`;
    prepassMat.onBeforeCompile = (shader) => {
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
      const prepassDiscard = rig.side === 'right' ? '0.020' : '0.016';
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying float vPalmDist;`,
        )
        .replace(
          'void main() {',
          `void main() {
if (vPalmDist < ${prepassDiscard}) discard;`,
        );
    };
    this.disposables.push(prepassMat);

    const prepassMesh = new THREE.SkinnedMesh(skinnedMesh.geometry, prepassMat);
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

    // Build flat-bone IK chains directly from GLB rest transforms
    const restTable = rig.side === 'left' ? GUITAR_REST_CURVE_LH : GUITAR_REST_CURVE_RH;
    const chains: FingerChain[] = [];
    const specs: GuitarFingerSpec[] = [];
    for (const f of [1, 2, 3, 4, 5] as GuitarXrFinger[]) {
      const names = GUITAR_FINGER_BONE_NAMES[f];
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

      const gamma = getGuitarFingerGamma(f, rig.side);
      const uMax = getGuitarFingerUMax(f, rig.side);
      const reachLut = buildGuitarReachLut([l0, l1, l2], gamma, uMax);

      const spec: GuitarFingerSpec = {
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
    state: SolvedGuitarFingerState,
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

  private stepRig(
    rig: HandRig,
    dt: number,
    isPlaying: boolean,
    snappyStrum = false,
    scrubSnap = false,
    isScrubbing = false,
  ): boolean {
    if (!rig.loaded) return false;

    const pt = rig.poseTarget;
    rig.targetPos.set(pt.palmPos.x, pt.palmPos.y, pt.palmPos.z);
    rig.targetQuat.set(pt.palmQuat.x, pt.palmQuat.y, pt.palmQuat.z, pt.palmQuat.w);
    rig.targetRimBoost = pt.rimBoost;

    const shiftZ = Math.abs(rig.targetPos.z - rig.currentPos.z);
    const isLeftShift = rig.side === 'left' && shiftZ > 0.16;
    const posTau = isPlaying
      ? snappyStrum
        ? 0.018
        : isLeftShift
          ? 0.052
          : 0.064
      : isScrubbing
        ? 0.016
        : 0.072;
    const rotTau = isPlaying
      ? snappyStrum
        ? 0.016
        : isLeftShift
          ? 0.062
          : 0.064
      : isScrubbing
        ? 0.016
        : 0.072;
    const tipTau = isPlaying
      ? snappyStrum
        ? 0.012
        : 0.028
      : isScrubbing
        ? 0.012
        : 0.052;
    const instant = !rig.initialized || scrubSnap;
    const posRate = instant ? 1.0 : 1 - Math.exp(-dt / posTau);
    const rotRate = instant ? 1.0 : 1 - Math.exp(-dt / rotTau);
    const tipRate = instant ? 1.0 : 1 - Math.exp(-dt / tipTau);

    let animating = false;

    if (rig.currentPos.distanceToSquared(rig.targetPos) > 1e-6) {
      rig.currentPos.lerp(rig.targetPos, posRate);
      animating = true;
    } else if (!rig.currentPos.equals(rig.targetPos)) {
      rig.currentPos.copy(rig.targetPos);
    }

    if (1 - Math.abs(rig.currentQuat.dot(rig.targetQuat)) > 1e-6) {
      rig.currentQuat.slerp(rig.targetQuat, rotRate);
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

    for (let i = 0; i < 5; i++) {
      const chain = rig.chains[i];
      const targetTip = pt.tipAligned[i];
      const st = rig.solvedStates[i];
      const dx = chain.currentTipAligned.x - targetTip.x;
      const dy = chain.currentTipAligned.y - targetTip.y;
      const dz = chain.currentTipAligned.z - targetTip.z;
      if (dx * dx + dy * dy + dz * dz > 1e-7) {
        chain.currentTipAligned.x += (targetTip.x - chain.currentTipAligned.x) * tipRate;
        chain.currentTipAligned.y += (targetTip.y - chain.currentTipAligned.y) * tipRate;
        chain.currentTipAligned.z += (targetTip.z - chain.currentTipAligned.z) * tipRate;
        animating = true;
      } else {
        chain.currentTipAligned.set(targetTip.x, targetTip.y, targetTip.z);
      }

      if (Math.abs(pt.barreBlend[i] - st.barreBlend) > 0.004) {
        st.barreBlend += (pt.barreBlend[i] - st.barreBlend) * rotRate;
        animating = true;
      } else {
        st.barreBlend = pt.barreBlend[i];
      }

      this.tmpTipTargets[i].x = chain.currentTipAligned.x;
      this.tmpTipTargets[i].y = chain.currentTipAligned.y;
      this.tmpTipTargets[i].z = chain.currentTipAligned.z;
      this.tmpBarreBlends[i] = st.barreBlend;
    }

    this.tmpPalmPos.x = rig.currentPos.x;
    this.tmpPalmPos.y = rig.currentPos.y;
    this.tmpPalmPos.z = rig.currentPos.z;
    this.tmpPalmQuat.x = rig.currentQuat.x;
    this.tmpPalmQuat.y = rig.currentQuat.y;
    this.tmpPalmQuat.z = rig.currentQuat.z;
    this.tmpPalmQuat.w = rig.currentQuat.w;

    // Run full 3D obstacle clearance + inter-finger separation on EVERY live animated frame
    solveGuitarHandFull(
      rig.side,
      rig.specs,
      this.tmpPalmPos,
      this.tmpPalmQuat,
      this.tmpTipTargets,
      pt.isActive,
      this.tmpBarreBlends,
      rig.solvedStates,
    );

    // Never feed transient clearance nudges back into `rig.currentPos` (prevents 60Hz sawtooth jitter)
    rig.renderedPos.set(this.tmpPalmPos.x, this.tmpPalmPos.y, this.tmpPalmPos.z);
    rig.palmGroup.position.copy(rig.renderedPos);
    rig.palmGroup.quaternion.copy(rig.currentQuat);

    for (let i = 0; i < 5; i++) {
      this.commitChainBones(rig, rig.chains[i], rig.solvedStates[i]);
    }

    rig.initialized = true;
    return animating;
  }

  public setTheme(theme: 'dark' | 'light'): void {
    this.theme = theme;
    const isLight = theme === 'light';
    this.leftRig.baseOpacity = isLight ? 0.84 : 0.80;
    this.rightRig.baseOpacity = isLight ? 0.93 : 0.92;

    const leftBody = isLight ? 0x0284c7 : 0x38bdf8;
    const leftBase = isLight ? 0x0369a1 : 0x0284c7;
    const leftRim = isLight ? 0x7dd3fc : 0xbae6fd;

    const rightBody = isLight ? 0x6b210c : 0x7c2d12;
    const rightBase = isLight ? 0x320d05 : 0x3b1106;
    const rightRim = isLight ? 0xb45309 : 0xd97706;
    const rightSpecular = isLight ? 0xd97706 : 0xf59e0b;

    if (this.leftRig.glassMat && this.leftRig.uniforms) {
      this.leftRig.glassMat.color.setHex(leftBody);
      this.leftRig.glassMat.emissive.setHex(leftBase);
      this.leftRig.glassMat.specular.setHex(leftRim);
      this.leftRig.glassMat.emissiveIntensity = isLight ? 0.24 : 0.22;
      this.leftRig.uniforms.uRimColor.value.setHex(leftRim);
      this.leftRig.uniforms.uOpacity.value = this.leftRig.baseOpacity;
    }
    if (this.rightRig.glassMat && this.rightRig.uniforms) {
      this.rightRig.glassMat.color.setHex(rightBody);
      this.rightRig.glassMat.emissive.setHex(rightBase);
      this.rightRig.glassMat.specular.setHex(rightSpecular);
      this.rightRig.glassMat.emissiveIntensity = isLight ? 0.20 : 0.24;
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
    strumTimeline?: readonly GuitarStrumEvent[],
  ): boolean {
    const visible = settings.showHands;
    this.group.visible = visible;
    if (!visible) return false;

    if (this.leftRig.loaded) {
      computeLeftHandPose(this.leftRig.specs, activePlans, manualNotes, this.leftRig.poseTarget);
    }
    if (this.rightRig.loaded) {
      computeRightHandPose(
        this.rightRig.specs,
        currentBeat,
        effectiveBpm,
        isPlaying,
        activePlans,
        manualNotes,
        this.rightRig.poseTarget,
        strumTimeline,
      );
    }

    const beatDelta = Number.isFinite(this.lastBeat) ? Math.abs(currentBeat - this.lastBeat) : 0;
    const isScrubbing = !isPlaying && beatDelta > 1e-4;
    const scrubSnap = !isPlaying && beatDelta > 0.75;
    this.lastBeat = currentBeat;

    const hasActiveStrum =
      activePlans.some(
        (p) =>
          p.strumDirection ||
          p.rightHandFinger === 'strum-down' ||
          p.rightHandFinger === 'strum-up',
      ) ||
      Boolean(
        strumTimeline &&
          strumTimeline.length > 0 &&
          strumTimeline.some(
            (ev) => ev.startBeat >= currentBeat - 2.4 && ev.startBeat <= currentBeat + 1.0,
          ),
      );
    const leftAnim = this.stepRig(this.leftRig, dt, isPlaying, false, scrubSnap, isScrubbing);
    const rightAnim = this.stepRig(
      this.rightRig,
      dt,
      isPlaying,
      hasActiveStrum,
      scrubSnap,
      isScrubbing,
    );
    return leftAnim || rightAnim;
  }

  /** Returns live world-space collision & alignment metrics for automated WebGL auditing. */
  public getAuditSnapshot(): GuitarHandsAuditSnapshot {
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
          maxGuitarPen: 0,
          maxPalmPen: 0,
          maxInterFingerPen: 0,
          minFingerY: 0,
          worstFinger: 0,
          worstSegment: 0,
          fingers: [],
        };
      }
      const metrics = auditGuitarHandPose(
        rig.specs,
        palmPos,
        palmQuat,
        rig.solvedStates,
        rig.poseTarget.targetWorld,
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
      rig.specs.length = 0;
    }
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }
}
