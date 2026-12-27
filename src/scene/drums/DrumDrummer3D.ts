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
import { normalizeDrumVelocity, type DrumStickKinematics } from './DrumSticks3D';
import { convertStandardToBrightPhong } from '../shared/brightPhongMaterial';

export { evaluatePedalKinematics, type DrumFeetState };

// Ready Player Me adult height is ~1.83 m; scale 0.94 -> ~1.72 m
export const DRUMMER_MODEL_SCALE = 0.94;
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
export const DRUMMER_HIP_OFFSET_Y = 0.105;

// Exact footwear & segment dimensions measured from readyplayer.me.glb at scale 0.94
const ANKLE_ABOVE_SOLE_M = (0.1264 + 0.0008) * DRUMMER_MODEL_SCALE; // 0.1196 m
const ANKLE_TO_BALL_M = (0.0808 + 0.0418) * DRUMMER_MODEL_SCALE; // 0.1152 m

export interface BindAlignedJoint {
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

export interface DrummerRig {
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

export interface DrummerPostureSolveMetrics {
  leanRad: number;
  torsoTwistRad: number;
  leftShoulderProtractRad: number;
  rightShoulderProtractRad: number;
  leftShoulderElevRad: number;
  rightShoulderElevRad: number;
  leftRawReachM: number;
  rightRawReachM: number;
  leftMaxReachM: number;
  rightMaxReachM: number;
  leftReachClamped: boolean;
  rightReachClamped: boolean;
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
const _euler = new THREE.Euler();
const _worldUp = new THREE.Vector3(0, 1, 0);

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
): void {
  buildOrthonormalQuat(targetDirWorld, targetHintWorld, _qBasis);
  _qWorld.copy(_qBasis).multiply(joint.bindCorrection);
  if (joint.node.parent) {
    joint.node.parent.getWorldQuaternion(_qParentWorld);
    joint.node.quaternion.copy(_qParentWorld).invert().multiply(_qWorld);
  } else {
    joint.node.quaternion.copy(_qWorld);
  }
  joint.node.updateMatrixWorld(true);
}

function applyWorldDeltaFromBind(
  joint: BindAlignedJoint,
  eulerWorld: THREE.Euler,
): void {
  // Apply small natural anatomical rotation relative to the joint's rest local orientation
  _qDelta.setFromEuler(eulerWorld);
  joint.node.quaternion.copy(joint.bindLocalQuat).premultiply(_qDelta);
  joint.node.updateMatrixWorld(true);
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

export function computeDrummerTorsoAndShoulderPose(params: {
  hipBase: THREE.Vector3;
  leftHandTargetPos: THREE.Vector3;
  rightHandTargetPos: THREE.Vector3;
  leftArmLift01: number;
  rightArmLift01: number;
  armTotalLen: number;
  currentBeat: number;
  isPlaying: boolean;
}): {
  swayX: number;
  bobY: number;
  leanRad: number;
  torsoTwist: number;
  headNod: number;
  leftProt: number;
  leftElev: number;
  rightProt: number;
  rightElev: number;
} {
  const {
    hipBase,
    leftHandTargetPos,
    rightHandTargetPos,
    leftArmLift01,
    rightArmLift01,
    armTotalLen,
    currentBeat,
    isPlaying,
  } = params;

  const swayPhase = isPlaying ? currentBeat * Math.PI : 0;
  const bobY = isPlaying ? Math.sin(swayPhase * 2) * 0.002 : 0;
  const swayX = isPlaying ? Math.sin(swayPhase * 0.5) * 0.005 : 0;

  // Approximate neutral seated shoulder centers (at scale 0.94 on drummer.glb)
  const shY = hipBase.y + 0.455;
  const shZ = hipBase.z + 0.004;
  const leftDist = Math.hypot(
    leftHandTargetPos.x - (hipBase.x - 0.156),
    leftHandTargetPos.y - shY,
    leftHandTargetPos.z - shZ,
  );
  const rightDist = Math.hypot(
    rightHandTargetPos.x - (hipBase.x + 0.156),
    rightHandTargetPos.y - shY,
    rightHandTargetPos.z - shZ,
  );

  // Reach demand activates smoothly well before full extension so elbows stay naturally bent
  const comfortStart = armTotalLen * 0.72;
  const comfortFull = armTotalLen * 1.06;
  const lReach = THREE.MathUtils.clamp((leftDist - comfortStart) / (comfortFull - comfortStart), 0, 1);
  const rReach = THREE.MathUtils.clamp((rightDist - comfortStart) / (comfortFull - comfortStart), 0, 1);

  // Also capture forward target Z extension for overhead cymbals (even when hand is near shoulder height)
  const lFwdExtra = THREE.MathUtils.clamp((shZ - leftHandTargetPos.z - 0.34) / 0.24, 0, 1);
  const rFwdExtra = THREE.MathUtils.clamp((shZ - rightHandTargetPos.z - 0.34) / 0.24, 0, 1);

  const lDemand = Math.max(lReach, lFwdExtra);
  const rDemand = Math.max(rReach, rFwdExtra);
  const maxDemand = Math.max(lDemand, rDemand);

  // Natural forward lean toward kit (0.14 rad relaxed base up to ~0.34 rad on far cymbal reaches)
  const leanBase = isPlaying ? 0.14 + Math.sin(swayPhase) * 0.012 : 0.12;
  const leanRad = leanBase + maxDemand * 0.19;

  // In this GLB rig (model rotated PI around Y):
  //   +Y spine twist moves RIGHT arm forward (-Z) and LEFT arm back (+Z).
  //   -Y spine twist moves LEFT arm forward (-Z) and RIGHT arm back (+Z).
  // So positive (rDemand - lDemand) twists the torso to bring the reaching shoulder forward!
  const crossAssistR = THREE.MathUtils.clamp((0.06 - rightHandTargetPos.x) * 0.35, 0, 0.10);
  const crossAssistL = THREE.MathUtils.clamp((leftHandTargetPos.x + 0.06) * 0.35, 0, 0.10);
  const torsoTwist = THREE.MathUtils.clamp(
    (rDemand - lDemand) * 0.21 + (crossAssistR - crossAssistL),
    -0.22,
    0.22,
  );

  // Clavicle/shoulder protraction & subtle elevation coupled to BOTH reach demand and dynamic lift
  const lLift = isPlaying ? leftArmLift01 : 0;
  const rLift = isPlaying ? rightArmLift01 : 0;
  const lEng = lLift * lLift;
  const rEng = rLift * rLift;
  const lHeightElev = THREE.MathUtils.clamp((leftHandTargetPos.y - (shY - 0.14)) / 0.28, 0, 1);
  const rHeightElev = THREE.MathUtils.clamp((rightHandTargetPos.y - (shY - 0.14)) / 0.28, 0, 1);

  const leftProt = 0.05 + lDemand * 0.25 + lEng * 0.04;
  const rightProt = 0.05 + rDemand * 0.25 + rEng * 0.04;
  const leftElev = lDemand * 0.12 + lHeightElev * 0.06 + lEng * 0.05;
  const rightElev = rDemand * 0.12 + rHeightElev * 0.06 + rEng * 0.05;

  const headNod = isPlaying ? Math.sin(swayPhase * 2 - 0.4) * 0.022 : 0;
  return {
    swayX,
    bobY,
    leanRad,
    torsoTwist,
    headNod,
    leftProt,
    leftElev,
    rightProt,
    rightElev,
  };
}

export function buildDrummerRigFromRoot(
  root: THREE.Object3D,
  hipGroup: THREE.Group,
  hipWorldBase: THREE.Vector3,
): DrummerRig {
  const boneMap = new Map<string, THREE.Object3D>();
  root.traverse((node) => {
    if (node.name) boneMap.set(node.name, node);
  });
  const lookup = (name: string): THREE.Object3D | undefined =>
    boneMap.get(name) ?? boneMap.get(`mixamorig${name}`) ?? boneMap.get(`mixamorig:${name}`);
  const get = (name: string): THREE.Object3D => {
    const b = lookup(name);
    if (!b) throw new Error(`Missing drummer joint: ${name}`);
    return b;
  };

  hipGroup.position.copy(hipWorldBase);
  const hips = get('Hips');
  hips.position.set(0, 0, 0);
  hipGroup.updateMatrixWorld(true);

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

  const footBindFwd = new THREE.Vector3(0, 0, -1);
  const fwdUp = new THREE.Vector3(0, 1, 0);
  const legBindHint = new THREE.Vector3(0, 0, -1);
  const armBindHint = new THREE.Vector3(0, 0, -1);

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

  return {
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

    leftFingers: collectFingers('Left'),
    rightFingers: collectFingers('Right'),
  };
}

const _solveStickMat = new THREE.Matrix4();
const _solveHandMat = new THREE.Matrix4();
const _solveHandPosL = new THREE.Vector3();
const _solveHandQuatL = new THREE.Quaternion();
const _solveHandPosR = new THREE.Vector3();
const _solveHandQuatR = new THREE.Quaternion();
const _solveHandScale = new THREE.Vector3();
const _solveParentQuat = new THREE.Quaternion();

/**
 * Shared full-body seated drummer posture + two-bone leg/arm IK solver.
 * Used identically by runtime `DrumDrummer3D.update()` and `scripts/audit_drum_kinematics.mjs`.
 */
export function solveDrummerPoseAndIK(params: {
  hipGroup: THREE.Group;
  rig: DrummerRig;
  hipWorldBase: THREE.Vector3;
  sticks: DrumStickKinematics;
  stickInHandLeft: THREE.Matrix4;
  stickInHandRight: THREE.Matrix4;
  handInStickLeft: THREE.Matrix4;
  handInStickRight: THREE.Matrix4;
  kickBallWorld: THREE.Vector3;
  kickPedalPitch: number;
  rightHeelLiftM: number;
  hihatBallWorld: THREE.Vector3;
  hihatPedalPitch: number;
  hihatPedalYaw: number;
  currentBeat: number;
  isPlaying: boolean;
  outBoundLeft: { pos: THREE.Vector3; quat: THREE.Quaternion };
  outBoundRight: { pos: THREE.Vector3; quat: THREE.Quaternion };
}): DrummerPostureSolveMetrics {
  const {
    hipGroup,
    rig: r,
    hipWorldBase,
    sticks,
    stickInHandLeft,
    stickInHandRight,
    handInStickLeft,
    handInStickRight,
    kickBallWorld,
    kickPedalPitch,
    rightHeelLiftM,
    hihatBallWorld,
    hihatPedalPitch,
    hihatPedalYaw,
    currentBeat,
    isPlaying,
    outBoundLeft,
    outBoundRight,
  } = params;

  // 1. Pre-compute exact target hand world transforms (T_hand = T_stick * inv(T_stick_in_hand))
  _solveStickMat.compose(sticks.left.fulcrumPos, sticks.left.fulcrumQuat, _tmpScaleOne);
  _solveHandMat.multiplyMatrices(_solveStickMat, handInStickLeft);
  _solveHandMat.decompose(_solveHandPosL, _solveHandQuatL, _solveHandScale);

  _solveStickMat.compose(sticks.right.fulcrumPos, sticks.right.fulcrumQuat, _tmpScaleOne);
  _solveHandMat.multiplyMatrices(_solveStickMat, handInStickRight);
  _solveHandMat.decompose(_solveHandPosR, _solveHandQuatR, _solveHandScale);

  // 2. Smoothly allocate forward lean, torso twist, and clavicle/shoulder protraction
  const p = computeDrummerTorsoAndShoulderPose({
    hipBase: hipWorldBase,
    leftHandTargetPos: _solveHandPosL,
    rightHandTargetPos: _solveHandPosR,
    leftArmLift01: sticks.left.armLift01 ?? 0,
    rightArmLift01: sticks.right.armLift01 ?? 0,
    armTotalLen: r.armLenUpper + r.armLenFore,
    currentBeat,
    isPlaying,
  });

  hipGroup.position.set(hipWorldBase.x + p.swayX, hipWorldBase.y + p.bobY, hipWorldBase.z);
  r.hips.position.set(0, 0, 0);
  r.hips.quaternion.identity();

  applyWorldDeltaFromBind(r.spine, _euler.set(p.leanRad * 0.42, p.torsoTwist * 0.35, 0, 'YXZ'));
  applyWorldDeltaFromBind(r.spine1, _euler.set(p.leanRad * 0.34, p.torsoTwist * 0.35, 0, 'YXZ'));
  applyWorldDeltaFromBind(r.spine2, _euler.set(p.leanRad * 0.24, p.torsoTwist * 0.30, 0, 'YXZ'));
  applyWorldDeltaFromBind(r.neck, _euler.set(-p.leanRad * 0.56 + p.headNod * 0.45, -p.torsoTwist * 0.45, 0, 'YXZ'));
  applyWorldDeltaFromBind(r.head, _euler.set(-p.leanRad * 0.20 + p.headNod * 0.55, -p.torsoTwist * 0.20, 0, 'YXZ'));
  hipGroup.updateMatrixWorld(true);

  applyWorldDeltaFromBind(
    r.leftShoulder,
    _euler.set(0.03, -p.leftProt, p.leftElev, 'YXZ'),
  );
  applyWorldDeltaFromBind(
    r.rightShoulder,
    _euler.set(0.03, p.rightProt, -p.rightElev, 'YXZ'),
  );
  hipGroup.updateMatrixWorld(true);

  // 3. Solve legs (flanking snare cleanly with zero thigh-to-shell collision)
  const solveSingleLeg = (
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
  ): void => {
    _euler.set(pedalPitch, pedalYaw, 0, 'YXZ');
    _pedalQuat.setFromEuler(_euler);
    _pedalFwd.set(0, 0, -1).applyQuaternion(_pedalQuat).normalize();
    _pedalNormal.set(0, 1, 0).applyQuaternion(_pedalQuat).normalize();

    const heelPitchDelta =
      heelLiftM > 0 ? Math.asin(THREE.MathUtils.clamp(heelLiftM / 0.145, 0, 0.24)) : 0;
    const shoePitch = pedalPitch - heelPitchDelta;
    _euler.set(shoePitch, pedalYaw, 0, 'YXZ');
    const shoeQuat = new THREE.Quaternion().setFromEuler(_euler);
    const shoeFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(shoeQuat).normalize();
    const shoeNormal = new THREE.Vector3(0, 1, 0).applyQuaternion(shoeQuat).normalize();

    _tmpA
      .copy(ballSurfaceWorld)
      .addScaledVector(shoeNormal, ANKLE_ABOVE_SOLE_M)
      .addScaledVector(shoeFwd, -ANKLE_TO_BALL_M);

    upLeg.node.getWorldPosition(_tmpB);
    // Slightly wider natural V-spread flanks 14" snare shell & hoop cleanly
    _tmpC.set(isLeft ? -0.50 : 0.42, 0.20, -0.86).normalize();
    computeTwoBoneMidPos(_tmpB, _tmpA, lenThigh, lenShin, _tmpC, _midTarget, _clampedTarget);

    _d1.subVectors(_midTarget, _tmpB).normalize();
    applyAlignedDirection(upLeg, _d1, _tmpC);

    knee.node.getWorldPosition(_tmpB);
    _d2.subVectors(_tmpA, _tmpB).normalize();
    applyAlignedDirection(knee, _d2, _tmpC);

    applyAlignedDirection(foot, shoeFwd, shoeNormal);
    applyAlignedDirection(toeBase, _pedalFwd, _pedalNormal);
  };

  solveSingleLeg(
    r.rightUpLeg,
    r.rightLeg,
    r.rightFoot,
    r.rightToeBase,
    r.legLenThigh,
    r.legLenShin,
    kickBallWorld,
    0,
    kickPedalPitch,
    rightHeelLiftM,
    false,
  );
  solveSingleLeg(
    r.leftUpLeg,
    r.leftLeg,
    r.leftFoot,
    r.leftToeBase,
    r.legLenThigh,
    r.legLenShin,
    hihatBallWorld,
    hihatPedalYaw,
    hihatPedalPitch,
    0,
    true,
  );

  // 4. Solve arms using pre-computed exact hand targets + dynamic elbow sweep
  const solveSingleArm = (
    arm: BindAlignedJoint,
    foreArm: BindAlignedJoint,
    hand: BindAlignedJoint,
    targetHandPos: THREE.Vector3,
    targetHandQuat: THREE.Quaternion,
    fulcrumQuat: THREE.Quaternion,
    isLeft: boolean,
    liftEngage: number,
  ): { rawDist: number; maxDist: number; clamped: boolean } => {
    arm.node.getWorldPosition(_tmpB);
    const rawDist = _tmpB.distanceTo(targetHandPos);
    const maxDist = r.armLenUpper + r.armLenFore - 0.008;
    const extFrac = THREE.MathUtils.clamp((rawDist / maxDist - 0.72) / 0.28, 0, 1);

    const sideSign = isLeft ? -1 : 1;
    // Keep elbows comfortably outside the ribcage (never tucked into the chest on floor tom or behind back on snare)
    const baseOut = isLeft ? 0.52 : 0.56;
    const poleX = sideSign * (baseOut + liftEngage * 0.20 + extFrac * 0.10);
    const poleY = THREE.MathUtils.clamp(-0.84 + liftEngage * 0.30 + extFrac * 0.14, -0.88, -0.45);
    const poleZ = THREE.MathUtils.lerp(-0.04, -0.10, extFrac);
    const elbowPole = _d1.set(poleX, poleY, poleZ).normalize();

    computeTwoBoneMidPos(
      _tmpB,
      targetHandPos,
      r.armLenUpper,
      r.armLenFore,
      elbowPole,
      _midTarget,
      _clampedTarget,
    );

    _d2.subVectors(_midTarget, _tmpB).normalize();
    applyAlignedDirection(arm, _d2, _worldUp);

    foreArm.node.getWorldPosition(_tmpB);
    _d2.subVectors(_clampedTarget, _tmpB).normalize();
    _stickUp.set(0, 1, 0).applyQuaternion(fulcrumQuat).normalize();
    applyAlignedDirection(foreArm, _d2, _stickUp);

    if (hand.node.parent) {
      hand.node.parent.updateMatrixWorld(true);
      hand.node.parent.getWorldQuaternion(_solveParentQuat);
      hand.node.quaternion.copy(_solveParentQuat).invert().multiply(targetHandQuat);
    } else {
      hand.node.quaternion.copy(targetHandQuat);
    }
    hand.node.updateMatrixWorld(true);

    return { rawDist, maxDist, clamped: rawDist > maxDist };
  };

  const lLift = isPlaying ? (sticks.left.armLift01 ?? 0) : 0;
  const rLift = isPlaying ? (sticks.right.armLift01 ?? 0) : 0;
  const lIk = solveSingleArm(
    r.leftArm,
    r.leftForeArm,
    r.leftHand,
    _solveHandPosL,
    _solveHandQuatL,
    sticks.left.fulcrumQuat,
    true,
    lLift * lLift,
  );
  const rIk = solveSingleArm(
    r.rightArm,
    r.rightForeArm,
    r.rightHand,
    _solveHandPosR,
    _solveHandQuatR,
    sticks.right.fulcrumQuat,
    false,
    rLift * rLift,
  );

  hipGroup.updateMatrixWorld(true);

  const writeBoundStick = (
    handNode: THREE.Object3D,
    stickInHand: THREE.Matrix4,
    out: { pos: THREE.Vector3; quat: THREE.Quaternion },
  ) => {
    handNode.getWorldPosition(_solveHandPosL);
    handNode.getWorldQuaternion(_solveHandQuatL);
    _solveHandMat.compose(_solveHandPosL, _solveHandQuatL, _tmpScaleOne);
    _solveStickMat.multiplyMatrices(_solveHandMat, stickInHand);
    _solveStickMat.decompose(out.pos, out.quat, _solveHandScale);
  };
  writeBoundStick(r.leftHand.node, stickInHandLeft, outBoundLeft);
  writeBoundStick(r.rightHand.node, stickInHandRight, outBoundRight);

  return {
    leanRad: p.leanRad,
    torsoTwistRad: p.torsoTwist,
    leftShoulderProtractRad: p.leftProt,
    rightShoulderProtractRad: p.rightProt,
    leftShoulderElevRad: p.leftElev,
    rightShoulderElevRad: p.rightElev,
    leftRawReachM: lIk.rawDist,
    rightRawReachM: rIk.rawDist,
    leftMaxReachM: lIk.maxDist,
    rightMaxReachM: rIk.maxDist,
    leftReachClamped: lIk.clamped,
    rightReachClamped: rIk.clamped,
  };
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
  private topMat: THREE.MeshPhongMaterial | null = null;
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

  private kickBeats: number[] = [];
  private kickVels: number[] = [];
  private hihatEvents: Array<{ startBeat: number; openness: number; isPedalHit: boolean }> = [];
  private lastPlansRef: DrumNotePlan[] | null = null;
  private manualKickAgeSec: number | null = null;
  private manualHiHatAgeSec: number | null = null;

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

      // Share a single THREE.Skeleton across all equivalent SkinnedMeshes so boneTexture
      // uploads via texSubImage2D run 1x/frame instead of 10x/frame.
      const uniqueSkeletons: THREE.Skeleton[] = [];
      const skeletonsEquivalent = (a: THREE.Skeleton, b: THREE.Skeleton): boolean => {
        if (a.bones.length !== b.bones.length || a.boneInverses.length !== b.boneInverses.length) {
          return false;
        }
        for (let i = 0; i < a.bones.length; i++) {
          if (a.bones[i] !== b.bones[i]) return false;
          const ea = a.boneInverses[i].elements;
          const eb = b.boneInverses[i].elements;
          for (let k = 0; k < 16; k++) {
            if (Math.abs(ea[k] - eb[k]) > 1e-5) return false;
          }
        }
        return true;
      };

      instance.traverse((node) => {
        if (node.name) boneMap.set(node.name, node);
        const skinned = node as THREE.SkinnedMesh;
        if (skinned.isSkinnedMesh && skinned.skeleton) {
          const curSkel = skinned.skeleton;
          let matched: THREE.Skeleton | null = null;
          for (let i = 0; i < uniqueSkeletons.length; i++) {
            if (skeletonsEquivalent(uniqueSkeletons[i], curSkel)) {
              matched = uniqueSkeletons[i];
              break;
            }
          }
          if (matched && matched !== curSkel) {
            skinned.bind(matched, skinned.bindMatrix);
            curSkel.dispose();
          } else if (!matched) {
            uniqueSkeletons.push(curSkel);
            this.disposables.push(curSkel);
          }
        }
        const mesh = node as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.castShadow = false;
          mesh.receiveShadow = false;
          mesh.frustumCulled = false;

          // Restyle outfit to modern studio musician attire and convert PBR materials to bright shadowless Phong
          const isArray = Array.isArray(mesh.material);
          const mats: THREE.Material[] = isArray ? (mesh.material as THREE.Material[]) : [mesh.material as THREE.Material];
          const replaced = mats.map((m: THREE.Material) => {
            if (!m) return m;
            const isHead =
              DRUMMER_HEAD_MATERIAL_NAMES.has(m.name) || DRUMMER_HEAD_MESH_NAMES.has(mesh.name);
            let nextMat: THREE.Material = m;
            if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
              const sm = m as THREE.MeshStandardMaterial;
              if (sm.name === 'Wolf3D_Skin' || sm.name === 'Wolf3D_Body') {
                sm.roughness = Math.max(sm.roughness, 0.58);
              } else if (sm.name === 'Wolf3D_Outfit_Top') {
                sm.map = null;
                sm.color.setHex(0x2c3545);
                sm.roughness = 0.80;
                sm.metalness = 0.04;
              } else if (sm.name === 'Wolf3D_Outfit_Bottom') {
                sm.map = null;
                sm.color.setHex(0x1b2230);
                sm.roughness = 0.88;
                sm.metalness = 0.02;
              } else if (sm.name === 'Wolf3D_Outfit_Footwear') {
                sm.map = null;
                sm.color.setHex(0x1e232c);
                sm.roughness = 0.62;
                sm.metalness = 0.08;
              } else if (sm.name === 'Wolf3D_Headwear') {
                sm.map = null;
                sm.color.setHex(0x1f242c);
                sm.roughness = 0.86;
                sm.metalness = 0.04;
              }
              const isOutfitCloth = sm.name === 'Wolf3D_Outfit_Top' || sm.name === 'Wolf3D_Outfit_Bottom' || sm.name === 'Wolf3D_Headwear';
              const phong = convertStandardToBrightPhong(sm, {
                emissiveIntensity: sm.name === 'Wolf3D_Outfit_Top' ? 0.34 : isOutfitCloth ? 0.24 : 0.12,
                shininess: isOutfitCloth ? 8 : undefined,
              });
              if (isOutfitCloth) {
                phong.specular.setHex(0x0a0d12);
              }
              if (sm.name === 'Wolf3D_Outfit_Top') {
                this.topMat = phong;
              }
              if (sm.userData?.pianovisClonedMaterial === true) {
                sm.dispose();
              }
              nextMat = phong;
            }
            if (!this.drummerMaterials.some((e) => e.mat === nextMat)) {
              this.attachCameraFadeShader(nextMat, isHead);
              if (nextMat.userData?.pianovisClonedMaterial === true) {
                this.disposables.push(nextMat);
              }
              this.drummerMaterials.push({
                mat: nextMat,
                origTransparent: nextMat.transparent,
                origOpacity: nextMat.opacity,
                origDepthWrite: nextMat.depthWrite,
              });
            }
            return nextMat;
          });
          mesh.material = isArray ? replaced : replaced[0];
        }
      });

      const lookup = (name: string): THREE.Object3D | undefined =>
        boneMap.get(name) ?? boneMap.get(`mixamorig${name}`) ?? boneMap.get(`mixamorig:${name}`);

      // Attach to scene root BEFORE measuring bind-pose world matrices so rotation.y=PI & scale are baked in!
      this.modelRoot.add(instance);
      this.rig = buildDrummerRigFromRoot(instance, this.group, this.hipWorldBase);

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

      applyMatchedGripCurls('Left');
      applyMatchedGripCurls('Right');
      this.group.updateMatrixWorld(true);

      // Convert ONLY the ankle/lower-leg region (bind y < 0.35 m; hands/neck/chest are all >= 0.80 m
      // with zero crossing triangles) of Wolf3D_Body into dark matte sock material so no skin sliver
      // ever peeks through the shoe collar from any angle or Heel-Up tilt — with zero extra geometry
      // poking out of the trouser cuffs.
      const sockMat = new THREE.MeshLambertMaterial({
        color: 0x181d28,
        emissive: 0x0e121a,
        emissiveIntensity: 0.2,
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
        kicks.push({ b: p.startBeat, v: normalizeDrumVelocity(p.velocity ?? 0.78) });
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
    if (this.kickVels.length === 0) return 0.78;
    let bestVel = 0.78;
    let bestDist = Infinity;
    for (let i = 0; i < this.kickBeats.length; i++) {
      const d = Math.abs(this.kickBeats[i] - currentBeat);
      if (d < bestDist) {
        bestDist = d;
        bestVel = this.kickVels[i];
      }
      if (this.kickBeats[i] > currentBeat + 2) break;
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

    // 3. Solve full-body seated drummer posture (lean, twist, clavicle protraction, legs, arms, bound sticks)
    const kickVel = this.getCurrentKickVelocity(currentBeat);
    const heelUpFactor = THREE.MathUtils.clamp((kickVel - 0.30) / 0.35, 0, 1);
    const rightHeelLiftM = heelUpFactor * (0.024 + kin.kickDepress01 * 0.004);
    this.posture.rightHeelLiftM = rightHeelLiftM;
    this.posture.leftHeelLiftM = 0;

    solveDrummerPoseAndIK({
      hipGroup: this.group,
      rig: r,
      hipWorldBase: this.hipWorldBase,
      sticks,
      stickInHandLeft: this.stickInHandLeft,
      stickInHandRight: this.stickInHandRight,
      handInStickLeft: this.handInStickLeft,
      handInStickRight: this.handInStickRight,
      kickBallWorld: this.state.kickPedalSurfaceWorld,
      kickPedalPitch: kickPedalAngle,
      rightHeelLiftM,
      hihatBallWorld: this.state.hihatPedalSurfaceWorld,
      hihatPedalPitch: hihatPedalAngle,
      hihatPedalYaw: HIHAT_PEDAL_YAW,
      currentBeat,
      isPlaying,
      outBoundLeft: this.boundStickState.left,
      outBoundRight: this.boundStickState.right,
    });

    // Keep hand world snapshots aligned with the actual solved bound stick pivots for accurate audit metrics
    this.leftHandWorld.copy(this.boundStickState.left.pos);
    this.rightHandWorld.copy(this.boundStickState.right.pos);
    this.leftHandQuat.copy(this.boundStickState.left.quat);
    this.rightHandQuat.copy(this.boundStickState.right.quat);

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
    return animating;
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
