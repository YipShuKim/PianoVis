import * as THREE from 'three';
import type { DrumCameraPreset, DrumNotePlan } from '../../types/drums';
import {
  cloneSkinnedModelSharingResources,
  getCachedDrummerTemplate,
  invalidateDrummerModelCache,
} from '../../utils/drumModelCache';
import {
  HIHAT_OPEN_MAX_GAP,
  HIHAT_PEDAL_CLOSED_ANGLE,
  HIHAT_PEDAL_HINGE_POS,
  HIHAT_PEDAL_LENGTH,
  HIHAT_PEDAL_OPEN_ANGLE,
  HIHAT_PEDAL_YAW,
  KICK_BEATER_IMPACT_ANGLE,
  KICK_BEATER_REST_ANGLE,
  KICK_PEDAL_DOWN_ANGLE,
  KICK_PEDAL_HINGE_POS,
  KICK_PEDAL_LENGTH,
  KICK_PEDAL_REST_ANGLE,
  THRONE_POS_X,
  THRONE_POS_Z,
  THRONE_TOP_Y,
  type DrumKitHandles,
} from './DrumGeometry3D';
import { evaluatePedalKinematics, type DrumFeetState } from './DrumFeet3D';
import type { DrumStickKinematics } from './DrumSticks3D';

export { evaluatePedalKinematics, type DrumFeetState };

// Ready Player Me adult height is ~1.83 m; scale 0.94 -> ~1.72 m
const DRUMMER_MODEL_SCALE = 0.94;
const PEDALS_TRANSLUCENT_OPACITY = 0.36;
const _tmpScaleOne = new THREE.Vector3(1, 1, 1);

export const DRUMMER_CAMERA_FADE_CONFIG = {
  /** 相机距头心小于该值时整套头部组件完全不可见（帽子外半径 ~0.19 m + 近裁剪面 0.04 m + 余量） */
  headFadeStartM: 0.28,
  /** 相机距头心大于等于该值时头部 100% 实心显示 */
  headFadeEndM: 0.50,
  /** 头部淡隐时，领口/颈部距头心小于该值完全隐去，消除空心衣领 */
  collarFadeInnerM: 0.24,
  /** 领口过渡外半径，低于肘部/前臂（> 0.53 m），完整保留双臂双手 */
  collarFadeOuterM: 0.42,
  /** 全身任意部位距相机镜头小于该值完全裁除，防止穿进胸/腿内部 */
  nearCamFadeInnerM: 0.10,
  /** 近镜头防穿模平滑过渡外半径（小于踏板视角鞋距 0.35 m 与握槌特写距 0.25 m） */
  nearCamFadeOuterM: 0.20,
} as const;

export const DRUMMER_HEAD_MATERIAL_NAMES = new Set<string>([
  'Wolf3D_Eye',
  'Wolf3D_Skin',
  'Wolf3D_Teeth',
  'Wolf3D_Beard',
  'Wolf3D_Headwear',
]);

const DRUMMER_HEAD_MESH_NAMES = new Set<string>([
  'EyeLeft',
  'EyeRight',
  'Wolf3D_Head',
  'Wolf3D_Teeth',
  'Wolf3D_Beard',
  'Mesh',
]);

export function computeDrummerHeadFade(camToHeadDistM: number): number {
  if (!Number.isFinite(camToHeadDistM)) return 1;
  return THREE.MathUtils.smoothstep(
    camToHeadDistM,
    DRUMMER_CAMERA_FADE_CONFIG.headFadeStartM,
    DRUMMER_CAMERA_FADE_CONFIG.headFadeEndM,
  );
}

/**
 * Exact textbook American Matched Grip coordinates inside `RightHand`/`LeftHand` local space
 * (+Y -> fingertips, +Z -> palm side, -Z -> back of hand, side*+X -> thumb/index side).
 * Exported so `audit_drum_kinematics.mjs` verifies exact rigid-body grip fit directly against the GLB.
 */
export const MATCHED_GRIP_CONFIG = {
  /** Pinch fulcrum between thumb pad & index middle knuckle (scaled by hand side X). */
  fulcrumLocal: { x: 0.036, y: 0.105, z: 0.026 },
  /** Butt-side shaft exit along pinky heel groove of the palm. */
  palmExitLocal: { x: -0.022, y: 0.025, z: 0.034 },
  /** Verified local bone curl angles (rad) wrapping tightly around a 14.4 mm 5A stick. */
  thumb: { z: 0.25, y: -0.20, x: -0.14, x2: -0.10, x3: 0.05 },
  index: [0.60, 1.42, 1.20] as readonly [number, number, number],
  middle: [1.40, 0.94, 1.20] as readonly [number, number, number],
  ring: [1.48, 1.02, 0.80] as readonly [number, number, number],
  pinky: [1.48, 0.94, 0.70] as readonly [number, number, number],
} as const;

export function buildStickInHandMatrix(isLeft: boolean, modelScale = DRUMMER_MODEL_SCALE): THREE.Matrix4 {
  const s = isLeft ? -1 : 1;
  const pFulc = new THREE.Vector3(
    s * MATCHED_GRIP_CONFIG.fulcrumLocal.x,
    MATCHED_GRIP_CONFIG.fulcrumLocal.y,
    MATCHED_GRIP_CONFIG.fulcrumLocal.z,
  );
  const pExit = new THREE.Vector3(
    s * MATCHED_GRIP_CONFIG.palmExitLocal.x,
    MATCHED_GRIP_CONFIG.palmExitLocal.y,
    MATCHED_GRIP_CONFIG.palmExitLocal.z,
  );
  const stickFwdInHand = pFulc.clone().sub(pExit).normalize();
  // Stick local -Z points from fulcrum to tip, so +Z points back toward butt
  const stickZ = stickFwdInHand.clone().negate();
  // Back of hand (-Z local) faces UP (+Y stick space) with subtle inward thumb-up tilt
  const upHint = new THREE.Vector3(s * 0.28, 0.0, -0.96).normalize();
  const stickX = new THREE.Vector3().crossVectors(upHint, stickZ).normalize();
  const stickY = new THREE.Vector3().crossVectors(stickZ, stickX).normalize();
  const mat = new THREE.Matrix4().makeBasis(stickX, stickY, stickZ);
  mat.setPosition(pFulc.multiplyScalar(modelScale));
  return mat;
}
// Hips sit slightly above throne cushion so thighs slope downward ~5-10 deg naturally
const DRUMMER_HIP_OFFSET_Y = 0.105;

// Exact footwear & segment dimensions measured from readyplayer.me.glb at scale 0.94
const ANKLE_ABOVE_SOLE_M = (0.1264 + 0.0008) * DRUMMER_MODEL_SCALE; // 0.1196 m
const ANKLE_TO_BALL_M = (0.0808 + 0.0418) * DRUMMER_MODEL_SCALE; // 0.1152 m

interface BindAlignedJoint {
  node: THREE.Object3D;
  /** Transforms a desired world orthonormal basis (targetDir, targetHint) into the joint's world quaternion. */
  bindCorrection: THREE.Quaternion;
  /** Original bind-pose local quaternion (for subtle spine/shoulder/head offsets). */
  bindLocalQuat: THREE.Quaternion;
}

interface FingerJoint {
  node: THREE.Object3D;
  bindLocalQuat: THREE.Quaternion;
  curlRad: number;
  thumb?: boolean;
}

interface DrummerRig {
  hips: THREE.Object3D;
  spine: BindAlignedJoint;
  spine1: BindAlignedJoint;
  spine2: BindAlignedJoint;
  neck: BindAlignedJoint;
  head: BindAlignedJoint;
  headTop: THREE.Object3D | null;
  leftShoulder: BindAlignedJoint;
  rightShoulder: BindAlignedJoint;

  leftArm: BindAlignedJoint;
  leftForeArm: BindAlignedJoint;
  leftHand: BindAlignedJoint;
  rightArm: BindAlignedJoint;
  rightForeArm: BindAlignedJoint;
  rightHand: BindAlignedJoint;

  leftUpLeg: BindAlignedJoint;
  leftLeg: BindAlignedJoint;
  leftFoot: BindAlignedJoint;
  leftToeBase: BindAlignedJoint;
  rightUpLeg: BindAlignedJoint;
  rightLeg: BindAlignedJoint;
  rightFoot: BindAlignedJoint;
  rightToeBase: BindAlignedJoint;

  armLenUpper: number;
  armLenFore: number;
  legLenThigh: number;
  legLenShin: number;

  leftFingers: FingerJoint[];
  rightFingers: FingerJoint[];
}

export interface DrummerPostureMetrics {
  leftShoulderY: number;
  rightShoulderY: number;
  leftElbowY: number;
  rightElbowY: number;
  leftWristY: number;
  rightWristY: number;
  rightHeelLiftM: number;
  leftHeelLiftM: number;
}

const _e1 = new THREE.Vector3();
const _e2 = new THREE.Vector3();
const _e3 = new THREE.Vector3();
const _basisMat = new THREE.Matrix4();
const _qBasis = new THREE.Quaternion();
const _qWorld = new THREE.Quaternion();
const _qParentWorld = new THREE.Quaternion();
const _qDelta = new THREE.Quaternion();
const _tmpA = new THREE.Vector3();
const _tmpB = new THREE.Vector3();
const _tmpC = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _polePerp = new THREE.Vector3();
const _midTarget = new THREE.Vector3();
const _clampedTarget = new THREE.Vector3();
const _d1 = new THREE.Vector3();
const _d2 = new THREE.Vector3();
const _stickUp = new THREE.Vector3();
const _pedalFwd = new THREE.Vector3();
const _pedalNormal = new THREE.Vector3();
const _pedalQuat = new THREE.Quaternion();
const _shoeQuat = new THREE.Quaternion();
const _shoeFwd = new THREE.Vector3();
const _shoeNormal = new THREE.Vector3();
const _euler = new THREE.Euler();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _ancestorChain: THREE.Object3D[] = [];

function updateNodeWorldMatrixOnly(node: THREE.Object3D): void {
  node.updateMatrix();
  if (node.parent) {
    node.matrixWorld.multiplyMatrices(node.parent.matrixWorld, node.matrix);
  } else {
    node.matrixWorld.copy(node.matrix);
  }
}

function syncJointWorldChain(node: THREE.Object3D, stopAt: THREE.Object3D): void {
  _ancestorChain.length = 0;
  let cur: THREE.Object3D | null = node;
  while (cur && cur !== stopAt) {
    _ancestorChain.push(cur);
    cur = cur.parent;
  }
  if (cur === stopAt) {
    updateNodeWorldMatrixOnly(stopAt);
  }
  for (let i = _ancestorChain.length - 1; i >= 0; i--) {
    updateNodeWorldMatrixOnly(_ancestorChain[i]);
  }
}

function buildOrthonormalQuat(dir: THREE.Vector3, hint: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  _e1.copy(dir).normalize();
  _e2.copy(hint).addScaledVector(_e1, -hint.dot(_e1));
  if (_e2.lengthSq() < 1e-6) {
    _e2.set(0, 1, 0).addScaledVector(_e1, -_e1.y);
    if (_e2.lengthSq() < 1e-6) _e2.set(1, 0, 0);
  }
  _e2.normalize();
  _e3.crossVectors(_e1, _e2).normalize();
  _e2.crossVectors(_e3, _e1).normalize();
  _basisMat.makeBasis(_e1, _e2, _e3);
  return out.setFromRotationMatrix(_basisMat);
}

/**
 * Captures bind-pose orthonormal alignment correction `R_rest^-1 * bindWorldQuat`
 * so any A-pose or T-pose rig aligns deterministically without twisting or flipping.
 */
function captureBindJoint(
  node: THREE.Object3D,
  child: THREE.Object3D | null,
  bindHintWorld: THREE.Vector3,
  explicitBindDirWorld?: THREE.Vector3,
): BindAlignedJoint {
  const bindWorldQuat = new THREE.Quaternion();
  node.getWorldQuaternion(bindWorldQuat);

  const dir = new THREE.Vector3(0, 1, 0);
  if (explicitBindDirWorld) {
    dir.copy(explicitBindDirWorld).normalize();
  } else if (child) {
    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();
    node.getWorldPosition(pA);
    child.getWorldPosition(pB);
    if (pB.distanceToSquared(pA) > 1e-6) {
      dir.subVectors(pB, pA).normalize();
    }
  }

  const qRest = new THREE.Quaternion();
  buildOrthonormalQuat(dir, bindHintWorld, qRest);
  const bindCorrection = qRest.clone().invert().multiply(bindWorldQuat);

  return {
    node,
    bindCorrection,
    bindLocalQuat: node.quaternion.clone(),
  };
}

function applyAlignedDirection(
  joint: BindAlignedJoint,
  targetDirWorld: THREE.Vector3,
  targetHintWorld: THREE.Vector3,
  stopRoot?: THREE.Object3D,
): void {
  buildOrthonormalQuat(targetDirWorld, targetHintWorld, _qBasis);
  _qWorld.copy(_qBasis).multiply(joint.bindCorrection);
  if (joint.node.parent) {
    if (stopRoot) syncJointWorldChain(joint.node.parent, stopRoot);
    joint.node.parent.getWorldQuaternion(_qParentWorld);
    joint.node.quaternion.copy(_qParentWorld).invert().multiply(_qWorld);
  } else {
    joint.node.quaternion.copy(_qWorld);
  }
  updateNodeWorldMatrixOnly(joint.node);
}

function applyWorldDeltaFromBind(
  joint: BindAlignedJoint,
  eulerWorld: THREE.Euler,
): void {
  // Apply small natural anatomical rotation relative to the joint's rest local orientation
  _qDelta.setFromEuler(eulerWorld);
  joint.node.quaternion.copy(joint.bindLocalQuat).premultiply(_qDelta);
  updateNodeWorldMatrixOnly(joint.node);
}

function computeTwoBoneMidPos(
  rootPos: THREE.Vector3,
  targetPos: THREE.Vector3,
  len1: number,
  len2: number,
  poleHint: THREE.Vector3,
  outMid: THREE.Vector3,
  outClamped: THREE.Vector3,
): void {
  _tmpDir.subVectors(targetPos, rootPos);
  const rawDist = _tmpDir.length();
  const minDist = Math.abs(len1 - len2) + 0.015;
  const maxDist = len1 + len2 - 0.008;
  if (rawDist < 1e-5) {
    _tmpDir.set(0, -1, 0);
  } else {
    _tmpDir.divideScalar(rawDist);
  }
  const d = THREE.MathUtils.clamp(rawDist, minDist, maxDist);
  outClamped.copy(rootPos).addScaledVector(_tmpDir, d);

  const cosA = THREE.MathUtils.clamp((len1 * len1 + d * d - len2 * len2) / (2 * len1 * d), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  _polePerp.copy(poleHint).addScaledVector(_tmpDir, -poleHint.dot(_tmpDir));
  if (_polePerp.lengthSq() < 1e-6) {
    _polePerp.set(0, -1, 0).addScaledVector(_tmpDir, _tmpDir.y);
    if (_polePerp.lengthSq() < 1e-6) _polePerp.set(1, 0, 0);
  }
  _polePerp.normalize();

  outMid
    .copy(rootPos)
    .addScaledVector(_tmpDir, len1 * cosA)
    .addScaledVector(_polePerp, len1 * sinA);
}

/**
 * Full seated realistic 3D drummer powered by `readyplayer.me.glb` (MIT license, Three.js examples).
 * Uses bind-pose orthonormal basis alignment so every limb rotates cleanly from its true A-pose
 * bind orientation with low relaxed elbows, matched drumstick grip, Heel-Up kick foot technique,
 * and Heel-Down hi-hat foot control.
 */
export class DrumDrummer3D {
  public readonly group = new THREE.Group();

  private readonly modelRoot = new THREE.Group();
  private rig: DrummerRig | null = null;
  private topMat: THREE.MeshStandardMaterial | null = null;
  private readonly drummerMaterials: Array<{
    mat: THREE.Material;
    origTransparent: boolean;
    origOpacity: number;
    origDepthWrite: boolean;
  }> = [];
  private readonly stickInHandLeft = buildStickInHandMatrix(true);
  private readonly stickInHandRight = buildStickInHandMatrix(false);
  private readonly handInStickLeft = this.stickInHandLeft.clone().invert();
  private readonly handInStickRight = this.stickInHandRight.clone().invert();
  public readonly boundStickState = {
    left: { pos: new THREE.Vector3(), quat: new THREE.Quaternion() },
    right: { pos: new THREE.Vector3(), quat: new THREE.Quaternion() },
  };
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly camFadeUniforms = {
    uDrummerHeadCenter: { value: new THREE.Vector3(0, 1.29, 0.52) },
    uDrummerHeadFade: { value: 1.0 },
  };
  private lastCamToHeadDistM = 10;
  private readonly onLoaded?: () => void;
  private disposed = false;
  private loaded = false;
  private translucentForPedals = false;
  private readonly tmpStickMat = new THREE.Matrix4();
  private readonly tmpHandMat = new THREE.Matrix4();
  private readonly tmpHandPos = new THREE.Vector3();
  private readonly tmpHandQuat = new THREE.Quaternion();
  private readonly tmpHandScale = new THREE.Vector3();
  private readonly tmpParentQuat = new THREE.Quaternion();

  private kickBeats: number[] = [];
  private kickVels: number[] = [];
  private hihatEvents: Array<{ startBeat: number; openness: number; isPedalHit: boolean }> = [];
  private lastPlansRef: DrumNotePlan[] | null = null;
  private manualKickAgeSec: number | null = null;
  private manualHiHatAgeSec: number | null = null;
  private lastSolvedBeat = Number.NaN;
  private lastSolvedPlaying = false;
  private lastSolvedLoaded = false;
  private lastSolvedPlansRef: DrumNotePlan[] | null = null;
  private lastSolvedVisible = false;
  private lastSolvedManualActive = false;
  private lastSolvedSticksAnimating = false;
  private readonly lastSolvedLeftStickPos = new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN);
  private readonly lastSolvedLeftStickQuat = new THREE.Quaternion(
    Number.NaN,
    Number.NaN,
    Number.NaN,
    Number.NaN,
  );
  private readonly lastSolvedRightStickPos = new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN);
  private readonly lastSolvedRightStickQuat = new THREE.Quaternion(
    Number.NaN,
    Number.NaN,
    Number.NaN,
    Number.NaN,
  );

  public readonly state: DrumFeetState = {
    kickDepress01: 0,
    hihatOpenness01: 0,
    rightFootWorld: new THREE.Vector3(),
    leftFootWorld: new THREE.Vector3(),
    kickPedalSurfaceWorld: new THREE.Vector3(),
    hihatPedalSurfaceWorld: new THREE.Vector3(),
  };

  public readonly rightHandWorld = new THREE.Vector3();
  public readonly leftHandWorld = new THREE.Vector3();
  public readonly rightHandQuat = new THREE.Quaternion();
  public readonly leftHandQuat = new THREE.Quaternion();

  public readonly posture: DrummerPostureMetrics = {
    leftShoulderY: 0,
    rightShoulderY: 0,
    leftElbowY: 0,
    rightElbowY: 0,
    leftWristY: 0,
    rightWristY: 0,
    rightHeelLiftM: 0,
    leftHeelLiftM: 0,
  };

  private readonly hipWorldBase = new THREE.Vector3(
    THRONE_POS_X,
    THRONE_TOP_Y + DRUMMER_HIP_OFFSET_Y,
    THRONE_POS_Z,
  );

  constructor(onLoaded?: () => void) {
    this.onLoaded = onLoaded;
    this.group.name = 'DrumDrummer3D';
    // Rotate 180 deg around Y so model +Z front faces drum kit along -Z
    this.modelRoot.rotation.set(0, Math.PI, 0);
    this.modelRoot.scale.setScalar(DRUMMER_MODEL_SCALE);
    this.group.add(this.modelRoot);

    void this.loadModel();
  }

  private hasModernDrummerOutfit(root: THREE.Object3D): boolean {
    let found = false;
    root.traverse((node) => {
      if (found) return;
      if (node.name === 'Wolf3D_Outfit_Top' || node.name === 'Wolf3D_Outfit_Bottom') {
        found = true;
        return;
      }
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh && mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m && (m.name === 'Wolf3D_Outfit_Top' || m.name === 'Wolf3D_Outfit_Bottom')) {
            found = true;
            return;
          }
        }
      }
    });
    return found;
  }

  private async loadModel(): Promise<void> {
    try {
      let tpl = await getCachedDrummerTemplate();
      if (this.disposed) return;

      // Self-heal once if an older cached model (e.g. legacy Xbot) lacks expected outfit meshes/materials
      if (!this.hasModernDrummerOutfit(tpl)) {
        await invalidateDrummerModelCache();
        if (this.disposed) return;
        tpl = await getCachedDrummerTemplate({ forceReload: true });
        if (this.disposed) return;
      }

      const instance = cloneSkinnedModelSharingResources(tpl);
      const boneMap = new Map<string, THREE.Object3D>();
      const sharedSkeletons: THREE.Skeleton[] = [];

      const matricesMatch = (a: THREE.Matrix4[], b: THREE.Matrix4[]): boolean => {
        if (a.length !== b.length) return false;
        for (let i = 0; i < a.length; i++) {
          const ae = a[i].elements;
          const be = b[i].elements;
          for (let j = 0; j < 16; j++) {
            if (Math.abs(ae[j] - be[j]) > 1e-5) return false;
          }
        }
        return true;
      };

      const findOrRegisterSharedSkeleton = (sk: THREE.Skeleton): THREE.Skeleton => {
        for (const existing of sharedSkeletons) {
          if (existing.bones.length !== sk.bones.length) continue;
          let sameBones = true;
          for (let i = 0; i < existing.bones.length; i++) {
            if (existing.bones[i] !== sk.bones[i]) {
              sameBones = false;
              break;
            }
          }
          if (sameBones && matricesMatch(existing.boneInverses, sk.boneInverses)) {
            return existing;
          }
        }
        sharedSkeletons.push(sk);
        return sk;
      };

      instance.traverse((node) => {
        if (node.name) boneMap.set(node.name, node);
        const mesh = node as THREE.Mesh;
        if (mesh.isMesh) {
          const skinned = node as THREE.SkinnedMesh;
          if (skinned.isSkinnedMesh && skinned.skeleton) {
            const shared = findOrRegisterSharedSkeleton(skinned.skeleton);
            if (shared !== skinned.skeleton) {
              const oldSk = skinned.skeleton;
              skinned.bind(shared, skinned.bindMatrix);
              oldSk.dispose();
            }
          }
          const isSmallFacialDetail =
            mesh.name === 'EyeLeft' ||
            mesh.name === 'EyeRight' ||
            mesh.name === 'Wolf3D_Teeth' ||
            mesh.name === 'Wolf3D_Beard';
          mesh.castShadow = !isSmallFacialDetail;
          mesh.receiveShadow = false;
          mesh.frustumCulled = false;

          // Restyle outfit to modern studio musician attire while keeping original normal/roughness maps for realistic wrinkles
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            if (!m) continue;
            const isHead =
              DRUMMER_HEAD_MATERIAL_NAMES.has(m.name) || DRUMMER_HEAD_MESH_NAMES.has(mesh.name);
            if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
              const sm = m as THREE.MeshStandardMaterial;
              if (sm.name === 'Wolf3D_Skin' || sm.name === 'Wolf3D_Body') {
                sm.roughness = Math.max(sm.roughness, 0.58);
              } else if (sm.name === 'Wolf3D_Outfit_Top') {
                sm.map = null;
                sm.color.setHex(0x2c3545);
                sm.roughness = 0.80;
                sm.metalness = 0.04;
                sm.needsUpdate = true;
                this.topMat = sm;
              } else if (sm.name === 'Wolf3D_Outfit_Bottom') {
                sm.map = null;
                sm.color.setHex(0x1b2230);
                sm.roughness = 0.88;
                sm.metalness = 0.02;
                sm.needsUpdate = true;
              } else if (sm.name === 'Wolf3D_Outfit_Footwear') {
                sm.map = null;
                sm.color.setHex(0x1e232c);
                sm.roughness = 0.62;
                sm.metalness = 0.08;
                sm.needsUpdate = true;
              } else if (sm.name === 'Wolf3D_Headwear') {
                sm.map = null;
                sm.color.setHex(0x1f242c);
                sm.roughness = 0.86;
                sm.metalness = 0.04;
                sm.needsUpdate = true;
              }
            }
            if (!this.drummerMaterials.some((e) => e.mat === m)) {
              this.attachCameraFadeShader(m, isHead);
              if (m.userData?.pianovisClonedMaterial === true) {
                this.disposables.push(m);
              }
              this.drummerMaterials.push({
                mat: m,
                origTransparent: m.transparent,
                origOpacity: m.opacity,
                origDepthWrite: m.depthWrite,
              });
            }
          }
        }
      });

      const lookup = (name: string): THREE.Object3D | undefined =>
        boneMap.get(name) ?? boneMap.get(`mixamorig${name}`) ?? boneMap.get(`mixamorig:${name}`);
      const get = (name: string): THREE.Object3D => {
        const b = lookup(name);
        if (!b) throw new Error(`Missing drummer joint: ${name}`);
        return b;
      };

      // Attach to scene root BEFORE measuring bind-pose world matrices so rotation.y=PI & scale are baked in!
      this.modelRoot.add(instance);
      this.group.position.copy(this.hipWorldBase);
      const hips = get('Hips');
      const hipsBindPos = hips.position.clone();
      hips.position.set(0, 0, 0);
      this.group.updateMatrixWorld(true);

      // Measure real bind-pose world segment lengths
      const distBetween = (a: THREE.Object3D, b: THREE.Object3D): number => {
        const pA = new THREE.Vector3();
        const pB = new THREE.Vector3();
        a.getWorldPosition(pA);
        b.getWorldPosition(pB);
        return pA.distanceTo(pB);
      };

      const leftArmNode = get('LeftArm');
      const leftForeNode = get('LeftForeArm');
      const leftHandNode = get('LeftHand');
      const leftMid1Node = get('LeftHandMiddle1');
      const leftIdx1Node = get('LeftHandIndex1');
      const leftPnk1Node = get('LeftHandPinky1');

      const rightArmNode = get('RightArm');
      const rightForeNode = get('RightForeArm');
      const rightHandNode = get('RightHand');
      const rightMid1Node = get('RightHandMiddle1');
      const rightIdx1Node = get('RightHandIndex1');
      const rightPnk1Node = get('RightHandPinky1');

      const leftUpLegNode = get('LeftUpLeg');
      const leftLegNode = get('LeftLeg');
      const leftFootNode = get('LeftFoot');
      const leftToeNode = get('LeftToeBase');

      const rightUpLegNode = get('RightUpLeg');
      const rightLegNode = get('RightLeg');
      const rightFootNode = get('RightFoot');
      const rightToeNode = get('RightToeBase');

      // Compute exact bind-pose palm-normal hints (pointing OUT of back of hand)
      const computeHandBackHint = (
        hand: THREE.Object3D,
        idx: THREE.Object3D,
        pnk: THREE.Object3D,
        isLeft: boolean,
      ): THREE.Vector3 => {
        const pH = new THREE.Vector3();
        const pI = new THREE.Vector3();
        const pP = new THREE.Vector3();
        hand.getWorldPosition(pH);
        idx.getWorldPosition(pI);
        pnk.getWorldPosition(pP);
        const vI = pI.sub(pH).normalize();
        const vP = pP.sub(pH).normalize();
        const n = isLeft ? vI.cross(vP) : vP.cross(vI);
        return n.lengthSq() > 1e-6 ? n.normalize() : new THREE.Vector3(0, 1, 0);
      };

      const leftBackHint = computeHandBackHint(leftHandNode, leftIdx1Node, leftPnk1Node, true);
      const rightBackHint = computeHandBackHint(rightHandNode, rightIdx1Node, rightPnk1Node, false);

      // Compute exact foot sole horizontal forward vectors in world space (model rotated PI -> -Z forward!)
      const footBindFwd = new THREE.Vector3(0, 0, -1);
      const fwdUp = new THREE.Vector3(0, 1, 0);
      const legBindHint = new THREE.Vector3(0, 0, -1);
      const armBindHint = new THREE.Vector3(0, 0, -1);

      // Capture finger joints relative to bind pose
      const collectFingers = (side: 'Left' | 'Right'): FingerJoint[] => {
        const defs: Array<{ key: string; curlRad: number; thumb?: boolean }> = [
          { key: `${side}HandThumb1`, curlRad: 0.34, thumb: true },
          { key: `${side}HandThumb2`, curlRad: 0.42, thumb: true },
          { key: `${side}HandIndex1`, curlRad: 1.02 },
          { key: `${side}HandIndex2`, curlRad: 1.12 },
          { key: `${side}HandIndex3`, curlRad: 0.65 },
          { key: `${side}HandMiddle1`, curlRad: 1.16 },
          { key: `${side}HandMiddle2`, curlRad: 1.24 },
          { key: `${side}HandMiddle3`, curlRad: 0.72 },
          { key: `${side}HandRing1`, curlRad: 1.20 },
          { key: `${side}HandRing2`, curlRad: 1.26 },
          { key: `${side}HandRing3`, curlRad: 0.75 },
          { key: `${side}HandPinky1`, curlRad: 1.22 },
          { key: `${side}HandPinky2`, curlRad: 1.28 },
          { key: `${side}HandPinky3`, curlRad: 0.78 },
        ];
        const out: FingerJoint[] = [];
        for (const d of defs) {
          const node = lookup(d.key);
          if (node) {
            out.push({
              node,
              bindLocalQuat: node.quaternion.clone(),
              curlRad: d.curlRad,
              thumb: d.thumb,
            });
          }
        }
        return out;
      };

      const leftFingers = collectFingers('Left');
      const rightFingers = collectFingers('Right');

      // Curl fingers cleanly INTO the palm (opposite of back-of-hand normal) using bind-pose world delta!
      const curlHandTowardPalm = (
        handNode: THREE.Object3D,
        midNode: THREE.Object3D,
        backNormal: THREE.Vector3,
        fingers: FingerJoint[],
        isLeft: boolean,
      ): void => {
        const pH = new THREE.Vector3();
        const pM = new THREE.Vector3();
        handNode.getWorldPosition(pH);
        midNode.getWorldPosition(pM);
        const fingerDir = pM.sub(pH).normalize();
        // Curl axis: cross(fingerDir, -palmNormal) bends finger tip straight into palm
        const curlAxisWorld = new THREE.Vector3()
          .crossVectors(fingerDir, backNormal.clone().negate())
          .normalize();
        for (const f of fingers) {
          if (!f.node.parent) continue;
          const qW = new THREE.Quaternion();
          const qPW = new THREE.Quaternion();
          f.node.getWorldQuaternion(qW);
          f.node.parent.getWorldQuaternion(qPW);
          const qCurl = new THREE.Quaternion().setFromAxisAngle(
            curlAxisWorld,
            f.thumb ? (isLeft ? 0.36 : -0.36) : f.curlRad,
          );
          qW.premultiply(qCurl);
          f.node.quaternion.copy(qPW.invert().multiply(qW));
          f.node.updateMatrixWorld(true);
        }
      };

      this.rig = {
        hips,
        spine: captureBindJoint(get('Spine'), get('Spine1'), legBindHint),
        spine1: captureBindJoint(get('Spine1'), get('Spine2'), legBindHint),
        spine2: captureBindJoint(get('Spine2'), get('Neck'), legBindHint),
        neck: captureBindJoint(get('Neck'), get('Head'), legBindHint),
        head: captureBindJoint(get('Head'), lookup('HeadTop_End') ?? null, legBindHint),
        headTop: lookup('HeadTop_End') ?? null,
        leftShoulder: captureBindJoint(get('LeftShoulder'), leftArmNode, fwdUp),
        rightShoulder: captureBindJoint(get('RightShoulder'), rightArmNode, fwdUp),

        leftArm: captureBindJoint(leftArmNode, leftForeNode, armBindHint),
        leftForeArm: captureBindJoint(leftForeNode, leftHandNode, armBindHint),
        leftHand: captureBindJoint(leftHandNode, leftMid1Node, leftBackHint),

        rightArm: captureBindJoint(rightArmNode, rightForeNode, armBindHint),
        rightForeArm: captureBindJoint(rightForeNode, rightHandNode, armBindHint),
        rightHand: captureBindJoint(rightHandNode, rightMid1Node, rightBackHint),

        leftUpLeg: captureBindJoint(leftUpLegNode, leftLegNode, legBindHint),
        leftLeg: captureBindJoint(leftLegNode, leftFootNode, legBindHint),
        leftFoot: captureBindJoint(leftFootNode, leftToeNode, fwdUp, footBindFwd),
        leftToeBase: captureBindJoint(leftToeNode, lookup('LeftToe_End') ?? null, fwdUp, footBindFwd),

        rightUpLeg: captureBindJoint(rightUpLegNode, rightLegNode, legBindHint),
        rightLeg: captureBindJoint(rightLegNode, rightFootNode, legBindHint),
        rightFoot: captureBindJoint(rightFootNode, rightToeNode, fwdUp, footBindFwd),
        rightToeBase: captureBindJoint(rightToeNode, lookup('RightToe_End') ?? null, fwdUp, footBindFwd),

        armLenUpper: distBetween(leftArmNode, leftForeNode),
        armLenFore: distBetween(leftForeNode, leftHandNode),
        legLenThigh: distBetween(leftUpLegNode, leftLegNode),
        legLenShin: distBetween(leftLegNode, leftFootNode),

        leftFingers,
        rightFingers,
      };

      // Suppress unused warning on hipsBindPos (kept clear that hips are re-anchored on throne)
      void hipsBindPos;

      // Textbook American matched grip: on BOTH hands local +X curls fingertips straight into +Z palm side.
      const axisX = new THREE.Vector3(1, 0, 0);
      const axisY = new THREE.Vector3(0, 1, 0);
      const axisZ = new THREE.Vector3(0, 0, 1);
      const rotLocal = (node: THREE.Object3D | undefined, axis: THREE.Vector3, rad: number) => {
        if (!node) return;
        node.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis, rad));
      };
      const applyMatchedGripCurls = (side: 'Left' | 'Right'): void => {
        const s = side === 'Left' ? -1 : 1;
        const cfg = MATCHED_GRIP_CONFIG;
        // Thumb adducts inward along palm side pressing squarely against index middle knuckle over stick
        const t1 = lookup(`${side}HandThumb1`);
        const t2 = lookup(`${side}HandThumb2`);
        const t3 = lookup(`${side}HandThumb3`);
        rotLocal(t1, axisZ, s * cfg.thumb.z);
        rotLocal(t1, axisY, -s * cfg.thumb.y);
        rotLocal(t1, axisX, cfg.thumb.x);
        rotLocal(t2, axisX, cfg.thumb.x2);
        rotLocal(t3, axisX, cfg.thumb.x3);

        // Index, middle, ring, pinky wrap tightly around 14.4 mm drumstick shaft
        const fingerDefs: Array<[string, readonly [number, number, number]]> = [
          ['Index', cfg.index],
          ['Middle', cfg.middle],
          ['Ring', cfg.ring],
          ['Pinky', cfg.pinky],
        ];
        for (const [fn, angles] of fingerDefs) {
          rotLocal(lookup(`${side}Hand${fn}1`), axisX, angles[0]);
          rotLocal(lookup(`${side}Hand${fn}2`), axisX, angles[1]);
          rotLocal(lookup(`${side}Hand${fn}3`), axisX, angles[2]);
        }
      };

      void leftBackHint;
      void rightBackHint;
      void curlHandTowardPalm;

      applyMatchedGripCurls('Left');
      applyMatchedGripCurls('Right');
      this.group.updateMatrixWorld(true);

      // Convert ONLY the ankle/lower-leg region (bind y < 0.35 m; hands/neck/chest are all >= 0.80 m
      // with zero crossing triangles) of Wolf3D_Body into dark matte sock material so no skin sliver
      // ever peeks through the shoe collar from any angle or Heel-Up tilt — with zero extra geometry
      // poking out of the trouser cuffs.
      const sockMat = new THREE.MeshStandardMaterial({
        color: 0x131720,
        roughness: 0.92,
        metalness: 0.02,
      });
      this.attachCameraFadeShader(sockMat, false);
      this.disposables.push(sockMat);
      this.drummerMaterials.push({
        mat: sockMat,
        origTransparent: sockMat.transparent,
        origOpacity: sockMat.opacity,
        origDepthWrite: sockMat.depthWrite,
      });
      this.modelRoot.traverse((obj: THREE.Object3D) => {
        if (!(obj as THREE.SkinnedMesh).isSkinnedMesh) return;
        const sm = obj as THREE.SkinnedMesh;
        const origMat = Array.isArray(sm.material) ? sm.material[0] : sm.material;
        if (sm.name !== 'Wolf3D_Body' && origMat?.name !== 'Wolf3D_Body') return;
        const baseGeo = sm.geometry;
        const posAttr = baseGeo.getAttribute('position');
        const idxAttr = baseGeo.getIndex();
        if (!posAttr || !idxAttr) return;

        const skinIndices: number[] = [];
        const sockIndices: number[] = [];
        for (let i = 0; i < idxAttr.count; i += 3) {
          const a = idxAttr.getX(i);
          const b = idxAttr.getX(i + 1);
          const c = idxAttr.getX(i + 2);
          const maxY = Math.max(posAttr.getY(a), posAttr.getY(b), posAttr.getY(c));
          if (maxY < 0.35) {
            sockIndices.push(a, b, c);
          } else {
            skinIndices.push(a, b, c);
          }
        }
        if (sockIndices.length === 0) return;

        const splitGeo = baseGeo.clone();
        const combined = [...skinIndices, ...sockIndices];
        const IndexCtor = posAttr.count > 65535 ? Uint32Array : Uint16Array;
        splitGeo.setIndex(new THREE.BufferAttribute(new IndexCtor(combined), 1));
        splitGeo.clearGroups();
        splitGeo.addGroup(0, skinIndices.length, 0);
        splitGeo.addGroup(skinIndices.length, sockIndices.length, 1);
        sm.geometry = splitGeo;
        sm.material = [origMat, sockMat];
        this.disposables.push(splitGeo);
      });

      this.applyTranslucentMode();
      this.loaded = true;
      this.group.updateMatrixWorld(true);
      this.onLoaded?.();
    } catch (err) {
      if (typeof console !== 'undefined' && typeof window !== 'undefined') {
        console.error('[DrumDrummer3D] failed to load drummer model:', err);
      }
    }
  }

  private attachCameraFadeShader(mat: THREE.Material, isHead: boolean): void {
    mat.side = THREE.FrontSide;
    mat.customProgramCacheKey = () =>
      isHead ? 'pianovis-drummer-fade-head-v1' : 'pianovis-drummer-fade-body-v1';

    const { collarFadeInnerM, collarFadeOuterM, nearCamFadeInnerM, nearCamFadeOuterM } =
      DRUMMER_CAMERA_FADE_CONFIG;
    const nearInner = nearCamFadeInnerM.toFixed(2);
    const nearOuter = nearCamFadeOuterM.toFixed(2);
    const collarInner = collarFadeInnerM.toFixed(2);
    const collarOuter = collarFadeOuterM.toFixed(2);

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uDrummerHeadCenter = this.camFadeUniforms.uDrummerHeadCenter;
      shader.uniforms.uDrummerHeadFade = this.camFadeUniforms.uDrummerHeadFade;

      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vDrummerWorldPos;')
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
vDrummerWorldPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;`,
        );

      const fadeLogic = isHead
        ? `{
  float pvCamDist = length(vDrummerWorldPos - cameraPosition);
  float pvNearAlpha = smoothstep(${nearInner}, ${nearOuter}, pvCamDist);
  float pvVisAlpha = min(uDrummerHeadFade, pvNearAlpha);
  if (pvVisAlpha <= 0.001 || (pvVisAlpha < 0.999 && pvVisAlpha < pvDrummerBayer4x4(gl_FragCoord.xy))) {
    discard;
  }
}`
        : `{
  float pvCamDist = length(vDrummerWorldPos - cameraPosition);
  float pvNearAlpha = smoothstep(${nearInner}, ${nearOuter}, pvCamDist);
  float pvHeadDist = length(vDrummerWorldPos - uDrummerHeadCenter);
  float pvCollarZone = smoothstep(${collarInner}, ${collarOuter}, pvHeadDist);
  float pvCollarAlpha = mix(pvCollarZone, 1.0, uDrummerHeadFade);
  float pvVisAlpha = min(pvNearAlpha, pvCollarAlpha);
  if (pvVisAlpha <= 0.001 || (pvVisAlpha < 0.999 && pvVisAlpha < pvDrummerBayer4x4(gl_FragCoord.xy))) {
    discard;
  }
}`;

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vDrummerWorldPos;
uniform vec3 uDrummerHeadCenter;
uniform float uDrummerHeadFade;
float pvDrummerBayer2(vec2 a) {
  vec2 f = mod(floor(a), 2.0);
  return abs(f.x - f.y) * 2.0 + f.y;
}
float pvDrummerBayer4x4(vec2 fragCoord) {
  return (pvDrummerBayer2(fragCoord) * 4.0 + pvDrummerBayer2(fragCoord * 0.5) + 0.5) / 16.0;
}`,
        )
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${fadeLogic}`);
    };
    mat.needsUpdate = true;
  }

  public getCameraFadeState(): { camToHeadDistM: number; headFade: number } {
    return {
      camToHeadDistM: this.lastCamToHeadDistM,
      headFade: this.camFadeUniforms.uDrummerHeadFade.value,
    };
  }

  private applyTranslucentMode(): void {
    const translucent = this.translucentForPedals;
    for (const entry of this.drummerMaterials) {
      const m = entry.mat;
      const nextTrans = translucent ? true : entry.origTransparent;
      const nextOp = translucent ? PEDALS_TRANSLUCENT_OPACITY : entry.origOpacity;
      const nextDepth = translucent ? false : entry.origDepthWrite;
      if (m.transparent !== nextTrans || m.depthWrite !== nextDepth || m.opacity !== nextOp) {
        m.transparent = nextTrans;
        m.opacity = nextOp;
        m.depthWrite = nextDepth;
        m.needsUpdate = true;
      }
    }
  }

  public isLoaded(): boolean {
    return this.loaded;
  }

  public setPlans(plans: DrumNotePlan[]): void {
    if (plans === this.lastPlansRef) return;
    this.lastPlansRef = plans;
    this.kickBeats = [];
    this.kickVels = [];
    this.hihatEvents = [];

    const kicks: Array<{ b: number; v: number }> = [];
    for (let i = 0; i < plans.length; i++) {
      const p = plans[i];
      if (p.piece === 'kick') {
        kicks.push({ b: p.startBeat, v: p.velocity ?? 0.78 });
      } else if (
        p.piece === 'hihat-closed' ||
        p.piece === 'hihat-open' ||
        p.piece === 'hihat-pedal'
      ) {
        this.hihatEvents.push({
          startBeat: p.startBeat,
          openness:
            p.piece === 'hihat-open'
              ? Math.max(0.65, p.hihatOpenness ?? 0.9)
              : p.piece === 'hihat-closed'
                ? 0
                : p.hihatOpenness ?? 0,
          isPedalHit: p.piece === 'hihat-pedal',
        });
      }
    }
    kicks.sort((a, b) => a.b - b.b);
    for (const k of kicks) {
      this.kickBeats.push(k.b);
      this.kickVels.push(k.v);
    }
    this.hihatEvents.sort((a, b) => a.startBeat - b.startBeat);
  }

  public triggerManualKick(): void {
    this.manualKickAgeSec = 0;
  }

  public triggerManualHiHatPedal(): void {
    this.manualHiHatAgeSec = 0;
  }

  public setTheme(theme: 'dark' | 'light'): void {
    if (this.topMat) {
      this.topMat.color.setHex(theme === 'light' ? 0x344052 : 0x2c3545);
    }
  }

  public setCameraPreset(preset: DrumCameraPreset): void {
    const wantTranslucent = preset === 'pedals';
    if (this.translucentForPedals !== wantTranslucent) {
      this.translucentForPedals = wantTranslucent;
      this.applyTranslucentMode();
    }
  }

  private getCurrentKickVelocity(currentBeat: number): number {
    const len = this.kickBeats.length;
    if (len === 0) return 0.78;
    let lo = 0;
    let hi = len;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.kickBeats[mid] < currentBeat) lo = mid + 1;
      else hi = mid;
    }
    let bestVel = 0.78;
    let bestDist = Infinity;
    if (lo < len) {
      bestDist = Math.abs(this.kickBeats[lo] - currentBeat);
      bestVel = this.kickVels[lo];
    }
    if (lo > 0) {
      const dPrev = Math.abs(this.kickBeats[lo - 1] - currentBeat);
      if (dPrev < bestDist) {
        bestVel = this.kickVels[lo - 1];
      }
    }
    return bestVel;
  }

  public update(
    dt: number,
    currentBeat: number,
    effectiveBpm: number,
    isPlaying: boolean,
    visible: boolean,
    kit: DrumKitHandles,
    sticks: DrumStickKinematics,
    cameraWorldPos?: THREE.Vector3,
    sticksAnimating = false,
  ): boolean {
    this.group.visible = visible;

    let animating = false;
    if (this.manualKickAgeSec !== null) {
      this.manualKickAgeSec += dt;
      if (this.manualKickAgeSec >= 0.28) this.manualKickAgeSec = null;
      else animating = true;
    }
    if (this.manualHiHatAgeSec !== null) {
      this.manualHiHatAgeSec += dt;
      if (this.manualHiHatAgeSec >= 0.28) this.manualHiHatAgeSec = null;
      else animating = true;
    }

    const sticksPoseChanged =
      sticksAnimating ||
      this.lastSolvedSticksAnimating ||
      sticks.left.fulcrumPos.distanceToSquared(this.lastSolvedLeftStickPos) > 1e-10 ||
      sticks.right.fulcrumPos.distanceToSquared(this.lastSolvedRightStickPos) > 1e-10 ||
      1 - Math.abs(sticks.left.fulcrumQuat.dot(this.lastSolvedLeftStickQuat)) > 1e-10 ||
      1 - Math.abs(sticks.right.fulcrumQuat.dot(this.lastSolvedRightStickQuat)) > 1e-10;

    // Fast path when paused/idle and neither beat, sticks, nor rig state changed: only update camera proximity fade!
    const poseUnchanged =
      !isPlaying &&
      !animating &&
      !this.lastSolvedManualActive &&
      !sticksPoseChanged &&
      this.loaded === this.lastSolvedLoaded &&
      visible === this.lastSolvedVisible &&
      this.lastPlansRef === this.lastSolvedPlansRef &&
      !this.lastSolvedPlaying &&
      Math.abs(currentBeat - this.lastSolvedBeat) < 1e-6;

    if (poseUnchanged) {
      if (this.rig) {
        const camDist = cameraWorldPos
          ? cameraWorldPos.distanceTo(this.camFadeUniforms.uDrummerHeadCenter.value)
          : 10;
        this.lastCamToHeadDistM = camDist;
        this.camFadeUniforms.uDrummerHeadFade.value = computeDrummerHeadFade(camDist);
      }
      return false;
    }

    this.lastSolvedBeat = currentBeat;
    this.lastSolvedPlaying = isPlaying;
    this.lastSolvedLoaded = this.loaded;
    this.lastSolvedPlansRef = this.lastPlansRef;
    this.lastSolvedVisible = visible;
    this.lastSolvedManualActive = animating;
    this.lastSolvedSticksAnimating = sticksAnimating;
    this.lastSolvedLeftStickPos.copy(sticks.left.fulcrumPos);
    this.lastSolvedLeftStickQuat.copy(sticks.left.fulcrumQuat);
    this.lastSolvedRightStickPos.copy(sticks.right.fulcrumPos);
    this.lastSolvedRightStickQuat.copy(sticks.right.fulcrumQuat);

    // 1. Evaluate mechanical pedal kinematics & drive physical kit linkage
    const kin = evaluatePedalKinematics(
      currentBeat,
      effectiveBpm,
      isPlaying,
      this.kickBeats,
      this.hihatEvents,
      this.manualKickAgeSec,
      this.manualHiHatAgeSec,
    );
    this.state.kickDepress01 = kin.kickDepress01;
    this.state.hihatOpenness01 = kin.hihatOpenness01;

    const kickPedalAngle = THREE.MathUtils.lerp(
      KICK_PEDAL_REST_ANGLE,
      KICK_PEDAL_DOWN_ANGLE,
      kin.kickDepress01,
    );
    kit.kickPedalPivot.rotation.x = kickPedalAngle;
    const beaterAngle = THREE.MathUtils.lerp(
      KICK_BEATER_REST_ANGLE,
      KICK_BEATER_IMPACT_ANGLE,
      kin.kickDepress01,
    );
    kit.kickBeaterPivot.rotation.x = beaterAngle;
    kit.kickChainMesh.scale.y = 1.0 - kin.kickDepress01 * 0.14;

    const hihatPedalAngle = THREE.MathUtils.lerp(
      HIHAT_PEDAL_CLOSED_ANGLE,
      HIHAT_PEDAL_OPEN_ANGLE,
      kin.hihatOpenness01,
    );
    kit.hihatPedalPivot.rotation.x = hihatPedalAngle;
    kit.hihatTopGroup.position.y = kin.hihatOpenness01 * HIHAT_OPEN_MAX_GAP;
    kit.hihatPullRod.position.y =
      kit.hihatPullRod.userData.baseY + kin.hihatOpenness01 * HIHAT_OPEN_MAX_GAP * 0.65;
    kit.hihatChainMesh.scale.y = 1.0 - (1 - kin.hihatOpenness01) * 0.12;
    kit.root.updateMatrixWorld(true);

    // 2. Exact pedal footboard surface coordinates (52%/54% along footboard, 1 mm above rubber grip strip top = +0.013 m)
    const kickBallDist = KICK_PEDAL_LENGTH * 0.52;
    const kickNormalY = Math.cos(kickPedalAngle);
    const kickNormalZ = Math.sin(kickPedalAngle);
    this.state.kickPedalSurfaceWorld.set(
      KICK_PEDAL_HINGE_POS.x,
      KICK_PEDAL_HINGE_POS.y + Math.sin(kickPedalAngle) * kickBallDist + kickNormalY * 0.013,
      KICK_PEDAL_HINGE_POS.z - Math.cos(kickPedalAngle) * kickBallDist + kickNormalZ * 0.013,
    );
    this.state.rightFootWorld.copy(this.state.kickPedalSurfaceWorld);

    const hhBallDist = HIHAT_PEDAL_LENGTH * 0.54;
    const hhFwdX = -Math.sin(HIHAT_PEDAL_YAW);
    const hhFwdZ = -Math.cos(HIHAT_PEDAL_YAW);
    const hhNormalY = Math.cos(hihatPedalAngle);
    const hhNormalH = Math.sin(hihatPedalAngle);
    this.state.hihatPedalSurfaceWorld.set(
      HIHAT_PEDAL_HINGE_POS.x + hhFwdX * (Math.cos(hihatPedalAngle) * hhBallDist - hhNormalH * 0.013),
      HIHAT_PEDAL_HINGE_POS.y + Math.sin(hihatPedalAngle) * hhBallDist + hhNormalY * 0.013,
      HIHAT_PEDAL_HINGE_POS.z + hhFwdZ * (Math.cos(hihatPedalAngle) * hhBallDist - hhNormalH * 0.013),
    );
    this.state.leftFootWorld.copy(this.state.hihatPedalSurfaceWorld);

    // Always keep hand snapshots aligned with stick fulcrums even before GLB loads
    this.leftHandWorld.copy(sticks.left.fulcrumPos);
    this.rightHandWorld.copy(sticks.right.fulcrumPos);
    this.leftHandQuat.copy(sticks.left.fulcrumQuat);
    this.rightHandQuat.copy(sticks.right.fulcrumQuat);

    if (!this.rig) return animating;
    const r = this.rig;

    // 3. Natural seated drummer torso posture (zero sway when paused!)
    const swayPhase = isPlaying ? currentBeat * Math.PI : 0;
    const bobY = isPlaying ? Math.sin(swayPhase * 2) * 0.005 : 0;
    const swayX = isPlaying ? Math.sin(swayPhase * 0.5) * 0.010 : 0;
    // Rotate torso subtly toward floor tom / ride during fills and lean forward naturally on wide reaches
    const reachBiasX = (sticks.left.fulcrumPos.x + sticks.right.fulcrumPos.x) * 0.5;
    const torsoTwist = THREE.MathUtils.clamp(-reachBiasX * 0.55, -0.22, 0.22);
    const farReachZ = Math.min(sticks.left.fulcrumPos.z, sticks.right.fulcrumPos.z);
    const reachLeanExtra = THREE.MathUtils.clamp((-farReachZ - 0.12) * 0.45, 0, 0.18);
    const leanRad = (isPlaying ? 0.14 + Math.sin(swayPhase) * 0.018 : 0.12) + reachLeanExtra;

    this.group.position.set(this.hipWorldBase.x + swayX, this.hipWorldBase.y + bobY, this.hipWorldBase.z);
    r.hips.position.set(0, 0, 0);
    r.hips.quaternion.identity();
    syncJointWorldChain(r.hips, this.group);

    applyWorldDeltaFromBind(r.spine, _euler.set(leanRad * 0.42, torsoTwist * 0.35, 0, 'YXZ'));
    applyWorldDeltaFromBind(r.spine1, _euler.set(leanRad * 0.34, torsoTwist * 0.35, 0, 'YXZ'));
    applyWorldDeltaFromBind(r.spine2, _euler.set(leanRad * 0.24, torsoTwist * 0.30, 0, 'YXZ'));
    applyWorldDeltaFromBind(r.neck, _euler.set(-leanRad * 0.55, -torsoTwist * 0.45, 0, 'YXZ'));
    applyWorldDeltaFromBind(r.head, _euler.set(-leanRad * 0.15, -torsoTwist * 0.2, 0, 'YXZ'));

    // Slight forward shoulder relaxation keeps elbows low & close to ribs
    applyWorldDeltaFromBind(r.leftShoulder, _euler.set(0.04, -0.06, 0, 'YXZ'));
    applyWorldDeltaFromBind(r.rightShoulder, _euler.set(0.04, 0.06, 0, 'YXZ'));

    // 4. Solve legs:
    //    - Right foot (Kick): authentic Heel-Up (heel raised 2.4-2.8 cm) with toe joint counter-bent flat on pedal
    //    - Left foot (Hi-Hat): authentic Heel-Down technique (foot lies flat on footboard)
    const kickVel = this.getCurrentKickVelocity(currentBeat);
    const heelUpFactor = THREE.MathUtils.clamp((kickVel - 0.30) / 0.35, 0, 1);
    const rightHeelLiftM = heelUpFactor * (0.024 + kin.kickDepress01 * 0.004);
    this.posture.rightHeelLiftM = rightHeelLiftM;
    this.posture.leftHeelLiftM = 0;

    this.solveLeg(
      r.rightUpLeg,
      r.rightLeg,
      r.rightFoot,
      r.rightToeBase,
      r.legLenThigh,
      r.legLenShin,
      this.state.kickPedalSurfaceWorld,
      0,
      kickPedalAngle,
      rightHeelLiftM,
      false,
    );
    this.solveLeg(
      r.leftUpLeg,
      r.leftLeg,
      r.leftFoot,
      r.leftToeBase,
      r.legLenThigh,
      r.legLenShin,
      this.state.hihatPedalSurfaceWorld,
      HIHAT_PEDAL_YAW,
      hihatPedalAngle,
      0,
      true,
    );

    // 5. Solve arms: low relaxed elbows beside ribcage, wrist-pivot grip anchored to sticks
    this.solveArm(
      r.leftArm,
      r.leftForeArm,
      r.leftHand,
      r.armLenUpper,
      r.armLenFore,
      sticks.left.fulcrumPos,
      sticks.left.fulcrumQuat,
      true,
    );
    this.solveArm(
      r.rightArm,
      r.rightForeArm,
      r.rightHand,
      r.armLenUpper,
      r.armLenFore,
      sticks.right.fulcrumPos,
      sticks.right.fulcrumQuat,
      false,
    );

    // Record live posture metrics for verification
    r.leftArm.node.getWorldPosition(_tmpA);
    this.posture.leftShoulderY = _tmpA.y;
    r.rightArm.node.getWorldPosition(_tmpA);
    this.posture.rightShoulderY = _tmpA.y;
    r.leftForeArm.node.getWorldPosition(_tmpA);
    this.posture.leftElbowY = _tmpA.y;
    r.rightForeArm.node.getWorldPosition(_tmpA);
    this.posture.rightElbowY = _tmpA.y;
    r.leftHand.node.getWorldPosition(_tmpA);
    this.posture.leftWristY = _tmpA.y;
    r.rightHand.node.getWorldPosition(_tmpA);
    this.posture.rightWristY = _tmpA.y;

    this.group.updateMatrixWorld(true);

    // Update synchronized camera-proximity fade uniforms using solved head world center
    r.head.node.getWorldPosition(_tmpA);
    if (r.headTop) {
      r.headTop.getWorldPosition(_tmpB);
      _tmpA.lerp(_tmpB, 0.42);
    } else {
      _tmpA.y += 0.09;
    }
    this.camFadeUniforms.uDrummerHeadCenter.value.copy(_tmpA);
    const camDist = cameraWorldPos ? cameraWorldPos.distanceTo(_tmpA) : 10;
    this.lastCamToHeadDistM = camDist;
    this.camFadeUniforms.uDrummerHeadFade.value = computeDrummerHeadFade(camDist);

    // Derive exact rendered stick transforms from ACTUAL world-space hand nodes so even at
    // maximum arm extension (e.g. high Moeller crash lift) a stick can NEVER detach from the fist.
    const updateBoundStick = (
      handNode: THREE.Object3D,
      stickInHand: THREE.Matrix4,
      out: { pos: THREE.Vector3; quat: THREE.Quaternion },
    ) => {
      handNode.getWorldPosition(this.tmpHandPos);
      handNode.getWorldQuaternion(this.tmpHandQuat);
      this.tmpHandMat.compose(this.tmpHandPos, this.tmpHandQuat, _tmpScaleOne);
      this.tmpStickMat.multiplyMatrices(this.tmpHandMat, stickInHand);
      this.tmpStickMat.decompose(out.pos, out.quat, this.tmpHandScale);
    };
    updateBoundStick(r.leftHand.node, this.stickInHandLeft, this.boundStickState.left);
    updateBoundStick(r.rightHand.node, this.stickInHandRight, this.boundStickState.right);
    return animating;
  }

  private solveLeg(
    upLeg: BindAlignedJoint,
    knee: BindAlignedJoint,
    foot: BindAlignedJoint,
    toeBase: BindAlignedJoint,
    lenThigh: number,
    lenShin: number,
    ballSurfaceWorld: THREE.Vector3,
    pedalYaw: number,
    pedalPitch: number,
    heelLiftM: number,
    isLeft: boolean,
  ): void {
    // Footboard direction (-Z rotated by yaw & pitch)
    _euler.set(pedalPitch, pedalYaw, 0, 'YXZ');
    _pedalQuat.setFromEuler(_euler);
    _pedalFwd.set(0, 0, -1).applyQuaternion(_pedalQuat).normalize();
    _pedalNormal.set(0, 1, 0).applyQuaternion(_pedalQuat).normalize();

    // Heel-Up lifts the rear heel cleanly around the ball-of-foot pad; RightToeBase bends flat onto pedal
    const heelPitchDelta = heelLiftM > 0 ? Math.asin(THREE.MathUtils.clamp(heelLiftM / 0.145, 0, 0.24)) : 0;
    const shoePitch = pedalPitch - heelPitchDelta;
    _euler.set(shoePitch, pedalYaw, 0, 'YXZ');
    _shoeQuat.setFromEuler(_euler);
    _shoeFwd.set(0, 0, -1).applyQuaternion(_shoeQuat).normalize();
    _shoeNormal.set(0, 1, 0).applyQuaternion(_shoeQuat).normalize();

    // Place ankle so ball-of-foot sole stays strictly flush at ballSurfaceWorld (+0.013 m above pedal centerline, 1 mm above grip strip)
    _tmpA
      .copy(ballSurfaceWorld)
      .addScaledVector(_shoeNormal, ANKLE_ABOVE_SOLE_M)
      .addScaledVector(_shoeFwd, -ANKLE_TO_BALL_M);

    syncJointWorldChain(upLeg.node, this.group);
    upLeg.node.getWorldPosition(_tmpB);
    // Natural V-spread flanks the snare drum cleanly without touching thighs
    _tmpC.set(isLeft ? -0.46 : 0.36, 0.22, -0.88).normalize();
    computeTwoBoneMidPos(_tmpB, _tmpA, lenThigh, lenShin, _tmpC, _midTarget, _clampedTarget);

    _d1.subVectors(_midTarget, _tmpB).normalize();
    applyAlignedDirection(upLeg, _d1, _tmpC, this.group);

    syncJointWorldChain(knee.node, this.group);
    knee.node.getWorldPosition(_tmpB);
    _d2.subVectors(_tmpA, _tmpB).normalize();
    applyAlignedDirection(knee, _d2, _tmpC, this.group);

    // Rear shoe angles up cleanly for Heel-Up; toe box counter-rotates flat onto footboard (zero penetration!)
    applyAlignedDirection(foot, _shoeFwd, _shoeNormal, this.group);
    applyAlignedDirection(toeBase, _pedalFwd, _pedalNormal, this.group);
  }

  private solveArm(
    arm: BindAlignedJoint,
    foreArm: BindAlignedJoint,
    hand: BindAlignedJoint,
    lenUpper: number,
    lenFore: number,
    fulcrumPos: THREE.Vector3,
    fulcrumQuat: THREE.Quaternion,
    isLeft: boolean,
  ): void {
    // Exact rigid-body hand target: T_hand_world = T_stick_world * invert(T_stick_in_hand)
    this.tmpStickMat.compose(fulcrumPos, fulcrumQuat, _tmpScaleOne);
    this.tmpHandMat.multiplyMatrices(
      this.tmpStickMat,
      isLeft ? this.handInStickLeft : this.handInStickRight,
    );
    this.tmpHandMat.decompose(this.tmpHandPos, this.tmpHandQuat, this.tmpHandScale);

    syncJointWorldChain(arm.node, this.group);
    arm.node.getWorldPosition(_tmpB);
    // Low relaxed drummer elbow: hangs below shoulder beside ribcage with gentle flare
    const elbowPole = _d1.set(isLeft ? -0.32 : 0.34, -0.93, 0.14).normalize();
    computeTwoBoneMidPos(
      _tmpB,
      this.tmpHandPos,
      lenUpper,
      lenFore,
      elbowPole,
      _midTarget,
      _clampedTarget,
    );

    _d2.subVectors(_midTarget, _tmpB).normalize();
    applyAlignedDirection(arm, _d2, _worldUp, this.group);

    syncJointWorldChain(foreArm.node, this.group);
    foreArm.node.getWorldPosition(_tmpB);
    _d2.subVectors(this.tmpHandPos, _tmpB).normalize();
    _stickUp.set(0, 1, 0).applyQuaternion(fulcrumQuat).normalize();
    applyAlignedDirection(foreArm, _d2, _stickUp, this.group);

    // Assign exact hand world orientation so stick stays strictly locked in palm groove
    if (hand.node.parent) {
      syncJointWorldChain(hand.node.parent, this.group);
      hand.node.parent.getWorldQuaternion(this.tmpParentQuat);
      hand.node.quaternion.copy(this.tmpParentQuat.invert().multiply(this.tmpHandQuat));
    } else {
      hand.node.quaternion.copy(this.tmpHandQuat);
    }
    updateNodeWorldMatrixOnly(hand.node);
  }

  public dispose(): void {
    this.disposed = true;
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
    this.rig = null;
  }
}
