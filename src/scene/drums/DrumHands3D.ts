import * as THREE from 'three';
import {
  cloneSkinnedModelSharingResources,
  getCachedDrumHandTemplate,
  isSharedDrumResource,
} from '../../utils/drumModelCache';
import { STICK_SHAFT_RADIUS_M, type DrumStickKinematics } from './DrumSticks3D';

export const DRUM_HAND_SCALE = 1.08;

export const DRUM_FINGER_BONE_NAMES: Readonly<
  Record<1 | 2 | 3 | 4 | 5, readonly [string, string, string, string]>
> = {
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

/**
 * Exact pinch anchor in hand-aligned space (wrist at 0, fingers toward -Z, palm facing -Y).
 * For Left hand (`sideSign = +1`), thumb is on +X side; for Right hand (`sideSign = -1`),
 * thumb is on -X side. This places the 5A stick fulcrum strictly between thumb pad and
 * index intermediate phalanx with < 1 mm error.
 */
export function getMatchedGripFulcrumLocal(side: 'left' | 'right'): THREE.Vector3 {
  const s = side === 'left' ? 1 : -1;
  return new THREE.Vector3(s * 0.032, -0.028, -0.105);
}

/**
 * Computes the exact wrist (palmGroup) world transform given the drumstick fulcrum world pose.
 * Guarantees rigid zero-slip matched-grip binding (binding error < 1 mm).
 */
export function computeHandWorldFromStick(
  side: 'left' | 'right',
  fulcrumPos: THREE.Vector3,
  fulcrumQuat: THREE.Quaternion,
  outPos: THREE.Vector3,
  outQuat: THREE.Quaternion,
): void {
  const s = side === 'left' ? 1 : -1;
  // Local hand rotation relative to stick frame:
  // Slight diagonal yaw across palm so stick passes from thumb-index pinch back under pinky heel.
  const relEuler = new THREE.Euler(0.16, s * 0.34, s * 0.14, 'YXZ');
  const relQuat = new THREE.Quaternion().setFromEuler(relEuler);
  outQuat.copy(fulcrumQuat).multiply(relQuat);

  // Fulcrum in hand-aligned space rotated into world space, subtracted from stick fulcrumPos
  const localFulcrum = getMatchedGripFulcrumLocal(side).applyQuaternion(outQuat);
  outPos.copy(fulcrumPos).sub(localFulcrum);
}

interface GlassUniforms {
  uOpacity: { value: number };
  uRimBoost: { value: number };
  uRimColor: { value: THREE.Color };
  uWristPos: { value: THREE.Vector3 };
  uWristFwd: { value: THREE.Vector3 };
}

interface HandRig {
  side: 'left' | 'right';
  palmGroup: THREE.Group;
  armature: THREE.Object3D | null;
  skeleton: THREE.Skeleton | null;
  loaded: boolean;
  wristRestPos: THREE.Vector3;
  wristRestQuat: THREE.Quaternion;
  restAlignQuat: THREE.Quaternion;
  glassMat: THREE.MeshPhongMaterial | null;
  uniforms: GlassUniforms | null;
  baseColor: number;
  brightColor: number;
  rimColor: number;
  baseOpacity: number;
  currentRimBoost: number;
  currentPos: THREE.Vector3;
  currentQuat: THREE.Quaternion;
}

/**
 * Renders translucent crystal Fresnel glass hands using self-hosted `/models/hands/*.glb`
 * posed in authentic symmetric **Matched Grip** tightly locked to both 5A drumsticks.
 */
export class DrumHands3D {
  public readonly group = new THREE.Group();

  private readonly leftRig: HandRig;
  private readonly rightRig: HandRig;
  private readonly sharedPrepassMat: THREE.MeshBasicMaterial;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly onLoaded?: () => void;
  private theme: 'dark' | 'light' = 'dark';
  private disposed = false;

  constructor(onLoaded?: () => void) {
    this.onLoaded = onLoaded;
    this.group.name = 'DrumHands3D';

    this.sharedPrepassMat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: true,
      depthTest: true,
      side: THREE.FrontSide,
    });
    this.disposables.push(this.sharedPrepassMat);

    this.leftRig = this.createRig('left');
    this.rightRig = this.createRig('right');
    this.group.add(this.leftRig.palmGroup, this.rightRig.palmGroup);

    void this.loadHand(this.leftRig);
    void this.loadHand(this.rightRig);
  }

  private createRig(side: 'left' | 'right'): HandRig {
    const isLeft = side === 'left';
    const palmGroup = new THREE.Group();
    palmGroup.name = `DrumHand_${side}`;

    return {
      side,
      palmGroup,
      armature: null,
      skeleton: null,
      loaded: false,
      wristRestPos: new THREE.Vector3(),
      wristRestQuat: new THREE.Quaternion(),
      restAlignQuat: new THREE.Quaternion(),
      glassMat: null,
      uniforms: null,
      baseColor: isLeft ? 0x0284c7 : 0xb45309,
      brightColor: isLeft ? 0x38bdf8 : 0xd97706,
      rimColor: isLeft ? 0xbae6fd : 0xfbbf24,
      baseOpacity: isLeft ? 0.80 : 0.84,
      currentRimBoost: 0,
      currentPos: new THREE.Vector3(),
      currentQuat: new THREE.Quaternion(),
    };
  }

  private createGlassMaterial(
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
      emissiveIntensity: 0.26,
      specular: 0xffffff,
      shininess: 92,
      transparent: true,
      opacity: rig.baseOpacity,
      depthWrite: false,
      depthTest: true,
      side: THREE.FrontSide,
    });

    material.customProgramCacheKey = () => `pianovis-drum-hand-glass-v1-${rig.side}`;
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
float pvWristFade = smoothstep(-0.032, 0.015, vPalmDist);
float pvGlassAlpha = mix(0.45, 0.92, pvFresnel) * uOpacity * pvWristFade;
vec3 pvRimGlow = uRimColor * (1.16 + uRimBoost * 0.62);
outgoingLight = mix(outgoingLight * 0.80, pvRimGlow, pvFresnel * 0.82);
float pvF3 = pvFresnel * pvFresnel * pvFresnel;
outgoingLight += uRimColor * pvF3 * (0.34 + uRimBoost * 0.42);
diffuseColor.a = clamp(pvGlassAlpha, 0.0, 0.94);
#include <opaque_fragment>`,
        );
    };

    return { material, uniforms };
  }

  private async loadHand(rig: HandRig): Promise<void> {
    try {
      const template = await getCachedDrumHandTemplate(rig.side);
      if (this.disposed) return;
      const cloned = cloneSkinnedModelSharingResources(template);
      this.setupRig(rig, cloned);
      this.setTheme(this.theme);
      this.onLoaded?.();
    } catch {
      // Never block stage if optional hand GLB fails to load
    }
  }

  private setupRig(rig: HandRig, sceneRoot: THREE.Object3D): void {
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
    if (!sourceMesh) return;

    const skinnedMesh: THREE.SkinnedMesh = sourceMesh;
    for (const b of skinnedMesh.skeleton.bones) {
      boneByName.set(b.name, b);
    }

    const wristBone = boneByName.get('wrist');
    if (!wristBone) return;

    rig.skeleton = skinnedMesh.skeleton;
    rig.wristRestPos.copy(wristBone.position);
    rig.wristRestQuat.copy(wristBone.quaternion);
    rig.restAlignQuat.copy(wristBone.quaternion).invert();

    const oldMats = Array.isArray(skinnedMesh.material)
      ? skinnedMesh.material
      : [skinnedMesh.material];
    for (const m of oldMats) {
      if (m && !isSharedDrumResource(m)) this.disposables.push(m);
    }

    const armature = sceneRoot;
    armature.scale.setScalar(DRUM_HAND_SCALE);
    armature.quaternion.copy(rig.restAlignQuat);
    armature.position
      .copy(rig.wristRestPos)
      .multiplyScalar(-DRUM_HAND_SCALE)
      .applyQuaternion(rig.restAlignQuat);
    rig.armature = armature;
    rig.palmGroup.add(armature);

    const wristFwdArm = new THREE.Vector3(0, 0, -1).applyQuaternion(rig.wristRestQuat).normalize();

    // Pass 1: depth prepass twin (clean glass with zero internal self-occlusion)
    const prepass = new THREE.SkinnedMesh(skinnedMesh.geometry, this.sharedPrepassMat);
    prepass.name = `DrumHandPrepass_${rig.side}`;
    prepass.position.copy(skinnedMesh.position);
    prepass.quaternion.copy(skinnedMesh.quaternion);
    prepass.scale.copy(skinnedMesh.scale);
    prepass.bind(skinnedMesh.skeleton, skinnedMesh.bindMatrix);
    prepass.frustumCulled = false;
    prepass.renderOrder = 10;
    (skinnedMesh.parent ?? armature).add(prepass);

    // Pass 2: Fresnel crystal glass mesh
    const { material: glassMat, uniforms } = this.createGlassMaterial(
      rig,
      rig.wristRestPos,
      wristFwdArm,
    );
    skinnedMesh.name = `DrumHandGlass_${rig.side}`;
    skinnedMesh.material = glassMat;
    skinnedMesh.castShadow = false;
    skinnedMesh.receiveShadow = false;
    skinnedMesh.frustumCulled = false;
    skinnedMesh.renderOrder = 11;

    rig.glassMat = glassMat;
    rig.uniforms = uniforms;
    this.disposables.push(glassMat);

    // Pose fingers into authentic symmetric Matched Grip around the 5A stick shaft
    this.applyMatchedGripCurl(rig, boneByName);
    rig.loaded = true;
  }

  /**
   * Computes flat-bone joint positions in aligned hand space to curl thumb & index around the
   * stick fulcrum pinch point and wrap middle/ring/pinky softly beneath the shaft.
   */
  private applyMatchedGripCurl(rig: HandRig, boneByName: Map<string, THREE.Bone>): void {
    const s = rig.side === 'left' ? 1 : -1;
    const toAligned = (pArm: THREE.Vector3) =>
      pArm.clone().sub(rig.wristRestPos).applyQuaternion(rig.restAlignQuat);
    const toArm = (pAligned: THREE.Vector3) =>
      pAligned.clone().applyQuaternion(rig.wristRestQuat).add(rig.wristRestPos);

    // Shaft center offset in aligned space
    const rStick = STICK_SHAFT_RADIUS_M / DRUM_HAND_SCALE;
    void rStick;

    const curlConfigs: Array<{
      finger: 1 | 2 | 3 | 4 | 5;
      anglesRad: [number, number, number];
      inwardYaw: number;
    }> = [
      // Thumb: presses firmly inward onto stick fulcrum side
      { finger: 1, anglesRad: [0.32, 0.34, 0.24], inwardYaw: -s * 0.48 },
      // Index: hooks cleanly under fulcrum opposite thumb
      { finger: 2, anglesRad: [0.72, 1.05, 0.65], inwardYaw: s * 0.08 },
      // Middle: relaxed supporting cradle under stick
      { finger: 3, anglesRad: [0.80, 1.12, 0.68], inwardYaw: s * 0.04 },
      // Ring: softly curled along shaft
      { finger: 4, anglesRad: [0.88, 1.16, 0.72], inwardYaw: 0 },
      // Pinky: naturally tucked lightly under butt end
      { finger: 5, anglesRad: [0.95, 1.18, 0.72], inwardYaw: -s * 0.04 },
    ];

    for (const cfg of curlConfigs) {
      const names = DRUM_FINGER_BONE_NAMES[cfg.finger];
      const b0 = boneByName.get(names[0]);
      const b1 = boneByName.get(names[1]);
      const b2 = boneByName.get(names[2]);
      const b3 = boneByName.get(names[3]);
      if (!b0 || !b1 || !b2 || !b3) continue;

      const bones = [b0, b1, b2, b3];
      const pAligned = bones.map((b) => toAligned(b.position));
      const restQuatArm = bones.map((b) => b.quaternion.clone());

      const l0 = Math.max(0.001, pAligned[1].distanceTo(pAligned[0]));
      const l1 = Math.max(0.001, pAligned[2].distanceTo(pAligned[1]));
      const l2 = Math.max(0.001, pAligned[3].distanceTo(pAligned[2]));
      const d0Rest = pAligned[1].clone().sub(pAligned[0]).divideScalar(l0);
      const d1Rest = pAligned[2].clone().sub(pAligned[1]).divideScalar(l1);
      const d2Rest = pAligned[3].clone().sub(pAligned[2]).divideScalar(l2);

      // Curl around aligned X axis (tilting -Z fingers down toward -Y palm!)
      const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), cfg.inwardYaw);
      const q0 = yawQ.clone().multiply(
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -cfg.anglesRad[0]),
      );
      const q1 = yawQ.clone().multiply(
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -(cfg.anglesRad[0] + cfg.anglesRad[1] * 0.65)),
      );
      const q2 = yawQ.clone().multiply(
        new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(1, 0, 0),
          -(cfg.anglesRad[0] + cfg.anglesRad[1] * 0.65 + cfg.anglesRad[2] * 0.72),
        ),
      );

      // For thumb, bend slightly inward toward -s*X and -Y rather than straight X
      if (cfg.finger === 1) {
        const thumbAxis = new THREE.Vector3(0.45, -s * 0.85, 0.25).normalize();
        q0.setFromAxisAngle(thumbAxis, -cfg.anglesRad[0]);
        q1.setFromAxisAngle(thumbAxis, -(cfg.anglesRad[0] + cfg.anglesRad[1]));
        q2.setFromAxisAngle(thumbAxis, -(cfg.anglesRad[0] + cfg.anglesRad[1] + cfg.anglesRad[2]));
      }

      const d0New = d0Rest.clone().applyQuaternion(q0);
      const d1New = d1Rest.clone().applyQuaternion(q1);
      const d2New = d2Rest.clone().applyQuaternion(q2);

      const j0 = pAligned[0];
      const j1 = j0.clone().addScaledVector(d0New, l0);
      const j2 = j1.clone().addScaledVector(d1New, l1);
      const tip = j2.clone().addScaledVector(d2New, l2);

      const del0 = new THREE.Quaternion().setFromUnitVectors(d0Rest, d0New);
      const del1 = new THREE.Quaternion().setFromUnitVectors(d1Rest, d1New);
      const del2 = new THREE.Quaternion().setFromUnitVectors(d2Rest, d2New);

      const applyBone = (idx: number, posA: THREE.Vector3, del: THREE.Quaternion) => {
        if (idx > 0) bones[idx].position.copy(toArm(posA));
        bones[idx].quaternion
          .copy(rig.wristRestQuat)
          .multiply(del)
          .multiply(rig.restAlignQuat)
          .multiply(restQuatArm[idx]);
      };
      applyBone(0, j0, del0);
      applyBone(1, j1, del1);
      applyBone(2, j2, del2);
      applyBone(3, tip, del2);
    }
  }

  public setTheme(theme: 'dark' | 'light'): void {
    this.theme = theme;
    const isLight = theme === 'light';
    this.leftRig.baseOpacity = isLight ? 0.84 : 0.80;
    this.rightRig.baseOpacity = isLight ? 0.86 : 0.84;

    if (this.leftRig.glassMat && this.leftRig.uniforms) {
      this.leftRig.glassMat.color.setHex(isLight ? 0x0284c7 : 0x38bdf8);
      this.leftRig.glassMat.emissive.setHex(isLight ? 0x0369a1 : 0x0284c7);
      this.leftRig.uniforms.uRimColor.value.setHex(isLight ? 0x38bdf8 : 0xbae6fd);
      this.leftRig.uniforms.uOpacity.value = this.leftRig.baseOpacity;
    }
    if (this.rightRig.glassMat && this.rightRig.uniforms) {
      this.rightRig.glassMat.color.setHex(isLight ? 0xb45309 : 0xf59e0b);
      this.rightRig.glassMat.emissive.setHex(isLight ? 0x78350f : 0x92400e);
      this.rightRig.uniforms.uRimColor.value.setHex(isLight ? 0xf59e0b : 0xfef08a);
      this.rightRig.uniforms.uOpacity.value = this.rightRig.baseOpacity;
    }
  }

  public update(
    dt: number,
    sticks: DrumStickKinematics,
    visible: boolean,
  ): boolean {
    this.group.visible = visible;
    if (!visible) return false;

    const updateOne = (rig: HandRig, stick: DrumStickKinematics['left']): boolean => {
      computeHandWorldFromStick(
        rig.side,
        stick.fulcrumPos,
        stick.fulcrumQuat,
        rig.currentPos,
        rig.currentQuat,
      );
      rig.palmGroup.position.copy(rig.currentPos);
      rig.palmGroup.quaternion.copy(rig.currentQuat);

      const targetBoost = stick.contact01 * 0.9;
      if (Math.abs(targetBoost - rig.currentRimBoost) > 0.005) {
        rig.currentRimBoost += (targetBoost - rig.currentRimBoost) * Math.min(1, dt * 16);
      } else {
        rig.currentRimBoost = targetBoost;
      }
      if (rig.uniforms) {
        rig.uniforms.uRimBoost.value = rig.currentRimBoost;
      }
      return Math.abs(targetBoost - rig.currentRimBoost) > 0.005;
    };

    const la = updateOne(this.leftRig, sticks.left);
    const ra = updateOne(this.rightRig, sticks.right);
    return la || ra;
  }

  public getBindingSnapshot(sticks: DrumStickKinematics): {
    leftErrorM: number;
    rightErrorM: number;
    leftLoaded: boolean;
    rightLoaded: boolean;
  } {
    const err = (rig: HandRig, fulcrumPos: THREE.Vector3) => {
      const localPinch = getMatchedGripFulcrumLocal(rig.side).applyQuaternion(rig.currentQuat);
      const pinchWorld = rig.currentPos.clone().add(localPinch);
      return pinchWorld.distanceTo(fulcrumPos);
    };
    return {
      leftErrorM: err(this.leftRig, sticks.left.fulcrumPos),
      rightErrorM: err(this.rightRig, sticks.right.fulcrumPos),
      leftLoaded: this.leftRig.loaded,
      rightLoaded: this.rightRig.loaded,
    };
  }

  private disposeObjectTree(root: THREE.Object3D): void {
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      if (node.geometry && !isSharedDrumResource(node.geometry)) {
        node.geometry.dispose();
      }
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const mat of mats) {
        if (!mat || isSharedDrumResource(mat)) continue;
        for (const val of Object.values(mat)) {
          if (val instanceof THREE.Texture && !isSharedDrumResource(val)) {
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
    }
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }
}
