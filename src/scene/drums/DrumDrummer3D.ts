import * as THREE from 'three';
import type { DrumCameraPreset, DrumNotePlan } from '../../types/drums';
import {
  cloneSkinnedModelSharingResources,
  getCachedDrummerTemplate,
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

const DRUMMER_MODEL_SCALE = 0.97; // ~1.72 m adult drummer
// Seat hip center so glutes/thighs rest squarely on the throne cushion top (0.52 m)
const DRUMMER_HIP_OFFSET_Y = 0.115;
// Mixamo foot-to-sole vertical offset at scale 0.97 (measured from Xbot.glb)
const ANKLE_ABOVE_SOLE_M = 0.084 * DRUMMER_MODEL_SCALE;
// Distance from ankle joint to ball of foot (ToeBase) along foot forward axis
const ANKLE_TO_BALL_M = 0.107 * DRUMMER_MODEL_SCALE;
// Distance from wrist joint to thumb-index matched-grip pinch point
const WRIST_TO_FULCRUM_M = 0.104 * DRUMMER_MODEL_SCALE;

// Measured rest-pose segment lengths (meters at DRUMMER_MODEL_SCALE)
const ARM_LEN_UPPER = 0.2784 * DRUMMER_MODEL_SCALE;
const ARM_LEN_FORE = 0.2833 * DRUMMER_MODEL_SCALE;
const LEG_LEN_THIGH = 0.4437 * DRUMMER_MODEL_SCALE;
const LEG_LEN_SHIN = 0.4453 * DRUMMER_MODEL_SCALE;

const _basisX = new THREE.Vector3();
const _basisY = new THREE.Vector3();
const _basisZ = new THREE.Vector3();
const _basisMat = new THREE.Matrix4();
const _parentWorldQuat = new THREE.Quaternion();
const _desiredWorldQuat = new THREE.Quaternion();
const _tmpA = new THREE.Vector3();
const _tmpB = new THREE.Vector3();
const _tmpC = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _polePerp = new THREE.Vector3();
const _midTarget = new THREE.Vector3();
const _d1 = new THREE.Vector3();
const _d2 = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _stickFwd = new THREE.Vector3();
const _stickUp = new THREE.Vector3();
const _stickRight = new THREE.Vector3();
const _pedalFwd = new THREE.Vector3();
const _pedalNormal = new THREE.Vector3();
const _pedalPos = new THREE.Vector3();
const _pedalQuat = new THREE.Quaternion();
const _euler = new THREE.Euler();

function setWorldRotationFromBasis(
  node: THREE.Object3D,
  eX: THREE.Vector3,
  eY: THREE.Vector3,
  eZ: THREE.Vector3,
): void {
  _basisMat.makeBasis(eX, eY, eZ);
  _desiredWorldQuat.setFromRotationMatrix(_basisMat);
  if (node.parent) {
    node.parent.getWorldQuaternion(_parentWorldQuat);
    node.quaternion.copy(_parentWorldQuat).invert().multiply(_desiredWorldQuat);
  } else {
    node.quaternion.copy(_desiredWorldQuat);
  }
  node.updateMatrixWorld(true);
}

/**
 * Pure analytical two-bone IK solver returning the world-space mid-joint (elbow or knee)
 * position and the exact clamped target.
 */
function computeTwoBoneMidPos(
  rootPos: THREE.Vector3,
  targetPos: THREE.Vector3,
  len1: number,
  len2: number,
  poleHint: THREE.Vector3,
  outMid: THREE.Vector3,
  outClampedTarget: THREE.Vector3,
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
  outClampedTarget.copy(rootPos).addScaledVector(_tmpDir, d);

  const cosA = THREE.MathUtils.clamp((len1 * len1 + d * d - len2 * len2) / (2 * len1 * d), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  // Project pole vector perpendicular to root->target ray
  _polePerp.copy(poleHint).addScaledVector(_tmpDir, -poleHint.dot(_tmpDir));
  if (_polePerp.lengthSq() < 1e-6) {
    _polePerp.set(0, 1, 0).addScaledVector(_tmpDir, -_tmpDir.y);
    if (_polePerp.lengthSq() < 1e-6) {
      _polePerp.set(1, 0, 0);
    }
  }
  _polePerp.normalize();

  outMid
    .copy(rootPos)
    .addScaledVector(_tmpDir, len1 * cosA)
    .addScaledVector(_polePerp, len1 * sinA);
}

/**
 * Orthonormal arm orientation: Mixamo Left arm uses +X along the segment; Right uses -X.
 * Both have +Y pointing upward (back of hand) and +Z forward (thumb side).
 */
function orientArmBone(
  bone: THREE.Object3D,
  dir: THREE.Vector3,
  upHint: THREE.Vector3,
  isLeft: boolean,
): void {
  if (isLeft) _basisX.copy(dir);
  else _basisX.copy(dir).negate();
  _basisX.normalize();

  _basisY.copy(upHint).addScaledVector(_basisX, -upHint.dot(_basisX));
  if (_basisY.lengthSq() < 1e-6) {
    _basisY.set(0, 1, 0).addScaledVector(_basisX, -_basisX.y);
  }
  _basisY.normalize();

  _basisZ.crossVectors(_basisX, _basisY).normalize();
  _basisY.crossVectors(_basisZ, _basisX).normalize();
  setWorldRotationFromBasis(bone, _basisX, _basisY, _basisZ);
}

/**
 * Orthonormal leg orientation: Mixamo legs point -Y downward along segment, +Z forward (toes/knee).
 */
function orientLegBone(
  bone: THREE.Object3D,
  dir: THREE.Vector3,
  fwdHint: THREE.Vector3,
): void {
  _basisY.copy(dir).negate().normalize();
  _basisZ.copy(fwdHint).addScaledVector(_basisY, -fwdHint.dot(_basisY));
  if (_basisZ.lengthSq() < 1e-6) {
    _basisZ.set(0, 0, -1).addScaledVector(_basisY, _basisY.z);
  }
  _basisZ.normalize();

  _basisX.crossVectors(_basisY, _basisZ).normalize();
  _basisZ.crossVectors(_basisX, _basisY).normalize();
  setWorldRotationFromBasis(bone, _basisX, _basisY, _basisZ);
}

interface DrummerBones {
  hips: THREE.Object3D;
  spine: THREE.Object3D;
  spine1: THREE.Object3D;
  spine2: THREE.Object3D;
  neck: THREE.Object3D;
  head: THREE.Object3D;
  leftShoulder: THREE.Object3D;
  leftArm: THREE.Object3D;
  leftForeArm: THREE.Object3D;
  leftHand: THREE.Object3D;
  rightShoulder: THREE.Object3D;
  rightArm: THREE.Object3D;
  rightForeArm: THREE.Object3D;
  rightHand: THREE.Object3D;
  leftUpLeg: THREE.Object3D;
  leftLeg: THREE.Object3D;
  leftFoot: THREE.Object3D;
  leftToeBase: THREE.Object3D;
  rightUpLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  rightFoot: THREE.Object3D;
  rightToeBase: THREE.Object3D;
  leftFingers: Array<{ node: THREE.Object3D; curlRad: number; thumb?: boolean }>;
  rightFingers: Array<{ node: THREE.Object3D; curlRad: number; thumb?: boolean }>;
}

/**
 * Full seated 3D adult drummer driven by Mixamo humanoid rig (`/models/drums/drummer.glb`).
 * Performs analytical two-bone IK for both arms (matched drumstick grip with curled fingers)
 * and both legs (feet planted squarely on the kick and hi-hat pedal footboards), with subtle
 * groove sway while playing and zero motion when paused.
 */
export class DrumDrummer3D {
  public readonly group = new THREE.Group();

  private readonly modelRoot = new THREE.Group();
  private bones: DrummerBones | null = null;
  private suitMat: THREE.MeshStandardMaterial | null = null;
  private jointsMat: THREE.MeshStandardMaterial | null = null;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly onLoaded?: () => void;
  private theme: 'dark' | 'light' = 'dark';
  private disposed = false;
  private loaded = false;
  private hideHeadForPov = false;

  private kickBeats: number[] = [];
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

  private readonly hipWorldBase = new THREE.Vector3(
    THRONE_POS_X,
    THRONE_TOP_Y + DRUMMER_HIP_OFFSET_Y,
    THRONE_POS_Z,
  );

  constructor(onLoaded?: () => void) {
    this.onLoaded = onLoaded;
    this.group.name = 'DrumDrummer3D';
    // Rotate 180 deg around Y so Mixamo +Z front faces the drum kit along -Z
    this.modelRoot.rotation.set(0, Math.PI, 0);
    this.modelRoot.scale.setScalar(DRUMMER_MODEL_SCALE);
    this.group.add(this.modelRoot);

    void this.loadModel();
  }

  private async loadModel(): Promise<void> {
    try {
      const tpl = await getCachedDrummerTemplate();
      if (this.disposed) return;

      const instance = cloneSkinnedModelSharingResources(tpl);
      const boneMap = new Map<string, THREE.Object3D>();
      instance.traverse((node) => {
        if (node.name) boneMap.set(node.name, node);
        const mesh = node as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;

          const matName = Array.isArray(mesh.material)
            ? mesh.material.map((m) => m.name).join(',')
            : mesh.material?.name ?? '';
          const isJoints = mesh.name.includes('Joints') || matName.includes('Joints');
          if (isJoints) {
            const jMat = new THREE.MeshStandardMaterial({
              color: this.theme === 'light' ? 0x4b5565 : 0x434c5c,
              metalness: 0.62,
              roughness: 0.42,
            });
            mesh.material = jMat;
            this.jointsMat = jMat;
            this.disposables.push(jMat);
          } else {
            const sMat = new THREE.MeshStandardMaterial({
              color: this.theme === 'light' ? 0x2e3542 : 0x252b36,
              metalness: 0.16,
              roughness: 0.68,
            });
            mesh.material = sMat;
            this.suitMat = sMat;
            this.disposables.push(sMat);
          }
        }
      });

      const lookupBone = (name: string): THREE.Object3D | undefined =>
        boneMap.get(`mixamorig${name}`) ?? boneMap.get(`mixamorig:${name}`);

      const get = (name: string): THREE.Object3D => {
        const b = lookupBone(name);
        if (!b) throw new Error(`Missing drummer joint: mixamorig${name}`);
        return b;
      };

      const collectFingers = (side: 'Left' | 'Right') => {
        const defs: Array<{ key: string; curlRad: number; thumb?: boolean }> = [
          { key: `${side}HandThumb1`, curlRad: 0.36, thumb: true },
          { key: `${side}HandThumb2`, curlRad: 0.42, thumb: true },
          { key: `${side}HandIndex1`, curlRad: 1.05 },
          { key: `${side}HandIndex2`, curlRad: 1.15 },
          { key: `${side}HandIndex3`, curlRad: 0.70 },
          { key: `${side}HandMiddle1`, curlRad: 1.18 },
          { key: `${side}HandMiddle2`, curlRad: 1.25 },
          { key: `${side}HandMiddle3`, curlRad: 0.75 },
          { key: `${side}HandRing1`, curlRad: 1.22 },
          { key: `${side}HandRing2`, curlRad: 1.28 },
          { key: `${side}HandRing3`, curlRad: 0.78 },
          { key: `${side}HandPinky1`, curlRad: 1.24 },
          { key: `${side}HandPinky2`, curlRad: 1.30 },
          { key: `${side}HandPinky3`, curlRad: 0.80 },
        ];
        const out: Array<{ node: THREE.Object3D; curlRad: number; thumb?: boolean }> = [];
        for (const d of defs) {
          const node = lookupBone(d.key);
          if (node) out.push({ node, curlRad: d.curlRad, thumb: d.thumb });
        }
        return out;
      };

      this.bones = {
        hips: get('Hips'),
        spine: get('Spine'),
        spine1: get('Spine1'),
        spine2: get('Spine2'),
        neck: get('Neck'),
        head: get('Head'),
        leftShoulder: get('LeftShoulder'),
        leftArm: get('LeftArm'),
        leftForeArm: get('LeftForeArm'),
        leftHand: get('LeftHand'),
        rightShoulder: get('RightShoulder'),
        rightArm: get('RightArm'),
        rightForeArm: get('RightForeArm'),
        rightHand: get('RightHand'),
        leftUpLeg: get('LeftUpLeg'),
        leftLeg: get('LeftLeg'),
        leftFoot: get('LeftFoot'),
        leftToeBase: get('LeftToeBase'),
        rightUpLeg: get('RightUpLeg'),
        rightLeg: get('RightLeg'),
        rightFoot: get('RightFoot'),
        rightToeBase: get('RightToeBase'),
        leftFingers: collectFingers('Left'),
        rightFingers: collectFingers('Right'),
      };

      // Apply matched-grip finger curls once (constant natural closed stick grip)
      if (this.bones) {
        this.applyFingerCurls(this.bones.leftFingers, true);
        this.applyFingerCurls(this.bones.rightFingers, false);
      }

      this.modelRoot.add(instance);
      this.loaded = true;
      this.group.updateMatrixWorld(true);
      this.onLoaded?.();
    } catch (err) {
      if (typeof console !== 'undefined' && typeof window !== 'undefined') {
        console.error('[DrumDrummer3D] failed to load drummer model:', err);
      }
    }
  }

  private applyFingerCurls(
    fingers: Array<{ node: THREE.Object3D; curlRad: number; thumb?: boolean }>,
    isLeft: boolean,
  ): void {
    const sign = isLeft ? -1 : 1;
    for (const f of fingers) {
      if (f.thumb) {
        // Thumb wraps inward toward index finger to lock the fulcrum pinch
        _euler.set(0.28, isLeft ? -0.35 : 0.35, sign * f.curlRad * 0.65, 'XYZ');
      } else {
        // Fingers curl smoothly downward into palm (-Y) around local +Z
        _euler.set(0, 0, sign * f.curlRad, 'XYZ');
      }
      f.node.quaternion.setFromEuler(_euler);
    }
  }

  public isLoaded(): boolean {
    return this.loaded;
  }

  public setPlans(plans: DrumNotePlan[]): void {
    if (plans === this.lastPlansRef) return;
    this.lastPlansRef = plans;
    this.kickBeats = [];
    this.hihatEvents = [];

    for (let i = 0; i < plans.length; i++) {
      const p = plans[i];
      if (p.piece === 'kick') {
        this.kickBeats.push(p.startBeat);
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
    this.kickBeats.sort((a, b) => a - b);
    this.hihatEvents.sort((a, b) => a.startBeat - b.startBeat);
  }

  public triggerManualKick(): void {
    this.manualKickAgeSec = 0;
  }

  public triggerManualHiHatPedal(): void {
    this.manualHiHatAgeSec = 0;
  }

  public setTheme(theme: 'dark' | 'light'): void {
    this.theme = theme;
    if (this.suitMat) {
      this.suitMat.color.setHex(theme === 'light' ? 0x2e3542 : 0x252b36);
      this.suitMat.roughness = theme === 'light' ? 0.64 : 0.68;
    }
    if (this.jointsMat) {
      this.jointsMat.color.setHex(theme === 'light' ? 0x4b5565 : 0x434c5c);
    }
  }

  public setCameraPreset(preset: DrumCameraPreset): void {
    this.hideHeadForPov = preset === 'first-person';
    if (this.bones) {
      const s = this.hideHeadForPov ? 0.0001 : 1.0;
      this.bones.head.scale.setScalar(s);
    }
  }

  public update(
    dt: number,
    currentBeat: number,
    effectiveBpm: number,
    isPlaying: boolean,
    visible: boolean,
    kit: DrumKitHandles,
    sticks: DrumStickKinematics,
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

    // 2. Compute exact pedal footboard surface coordinates & orientations
    const kickBallDist = KICK_PEDAL_LENGTH * 0.68;
    const kickBallY = KICK_PEDAL_HINGE_POS.y + Math.sin(kickPedalAngle) * kickBallDist;
    const kickBallZ = KICK_PEDAL_HINGE_POS.z - Math.cos(kickPedalAngle) * kickBallDist;
    this.state.kickPedalSurfaceWorld.set(KICK_PEDAL_HINGE_POS.x, kickBallY + 0.008, kickBallZ);
    this.state.rightFootWorld.copy(this.state.kickPedalSurfaceWorld);

    const hhBallDist = HIHAT_PEDAL_LENGTH * 0.68;
    const hhBallY = HIHAT_PEDAL_HINGE_POS.y + Math.sin(hihatPedalAngle) * hhBallDist;
    const hhFwdX = -Math.sin(HIHAT_PEDAL_YAW);
    const hhFwdZ = -Math.cos(HIHAT_PEDAL_YAW);
    const hhBallX = HIHAT_PEDAL_HINGE_POS.x + hhFwdX * Math.cos(hihatPedalAngle) * hhBallDist;
    const hhBallZ = HIHAT_PEDAL_HINGE_POS.z + hhFwdZ * Math.cos(hihatPedalAngle) * hhBallDist;
    this.state.hihatPedalSurfaceWorld.set(hhBallX, hhBallY + 0.008, hhBallZ);
    this.state.leftFootWorld.copy(this.state.hihatPedalSurfaceWorld);

    // Always keep hand snapshots aligned with stick fulcrums even before GLB finishes loading
    this.leftHandWorld.copy(sticks.left.fulcrumPos);
    this.rightHandWorld.copy(sticks.right.fulcrumPos);
    this.leftHandQuat.copy(sticks.left.fulcrumQuat);
    this.rightHandQuat.copy(sticks.right.fulcrumQuat);

    if (!this.bones) return animating;
    const b = this.bones;

    // 3. Position pelvis steadily on drum throne; subtle musical sway only when playing
    const swayPhase = isPlaying ? currentBeat * Math.PI : 0;
    const bobY = isPlaying ? Math.sin(swayPhase * 2) * 0.006 : 0;
    const swayX = isPlaying ? Math.sin(swayPhase * 0.5) * 0.012 : 0;
    const reachBiasX = (sticks.left.fulcrumPos.x + sticks.right.fulcrumPos.x) * 0.5;
    const torsoTwist = THREE.MathUtils.clamp(-reachBiasX * 0.42, -0.18, 0.18);
    // Notice forward lean rotates around local +X positive in Mixamo space (upright posture keeps shoulders naturally above hi-hat)
    const leanRad = isPlaying ? 0.13 + Math.sin(swayPhase) * 0.02 : 0.12;

    this.group.position.set(this.hipWorldBase.x + swayX, this.hipWorldBase.y + bobY, this.hipWorldBase.z);
    b.hips.position.set(0, 0, 0);
    b.hips.quaternion.identity();

    // Distribute natural athletic forward lean & subtle twist across spine segments
    _euler.set(leanRad * 0.42, torsoTwist * 0.35, swayX * 0.6, 'YXZ');
    b.spine.quaternion.setFromEuler(_euler);
    _euler.set(leanRad * 0.34, torsoTwist * 0.35, 0, 'YXZ');
    b.spine1.quaternion.setFromEuler(_euler);
    _euler.set(leanRad * 0.24, torsoTwist * 0.30, 0, 'YXZ');
    b.spine2.quaternion.setFromEuler(_euler);

    // Keep head counter-pitched to look naturally over snare & toms toward the kit
    _euler.set(-leanRad * 0.68, -torsoTwist * 0.55, 0, 'YXZ');
    b.neck.quaternion.setFromEuler(_euler);
    b.head.scale.setScalar(this.hideHeadForPov ? 0.0001 : 1.0);
    b.head.quaternion.identity();

    // Slight forward shoulder protraction for comfortable cross-hat reach
    _euler.set(0, -0.10, 0, 'YXZ');
    b.leftShoulder.quaternion.setFromEuler(_euler);
    _euler.set(0, 0.10, 0, 'YXZ');
    b.rightShoulder.quaternion.setFromEuler(_euler);

    this.group.updateMatrixWorld(true);

    // 4. Solve right & left legs via analytical 2-bone IK + pedal-aligned foot soles
    this.solveLeg(
      b.rightUpLeg,
      b.rightLeg,
      b.rightFoot,
      this.state.kickPedalSurfaceWorld,
      0, // kick pedal yaw = 0 (faces straight -Z)
      kickPedalAngle,
      false,
    );
    this.solveLeg(
      b.leftUpLeg,
      b.leftLeg,
      b.leftFoot,
      this.state.hihatPedalSurfaceWorld,
      HIHAT_PEDAL_YAW,
      hihatPedalAngle,
      true,
    );

    // 5. Solve left & right arms via analytical 2-bone IK + matched-grip hands locked to sticks
    this.solveArm(
      b.leftArm,
      b.leftForeArm,
      b.leftHand,
      sticks.left.fulcrumPos,
      sticks.left.fulcrumQuat,
      true,
    );
    this.solveArm(
      b.rightArm,
      b.rightForeArm,
      b.rightHand,
      sticks.right.fulcrumPos,
      sticks.right.fulcrumQuat,
      false,
    );

    this.group.updateMatrixWorld(true);
    return animating;
  }

  private solveLeg(
    upLeg: THREE.Object3D,
    knee: THREE.Object3D,
    foot: THREE.Object3D,
    ballSurfaceWorld: THREE.Vector3,
    pedalYaw: number,
    pedalPitch: number,
    isLeft: boolean,
  ): void {
    // Foot forward axis points along pedal (-Z rotated by pedalYaw, pitched UP by pedalPitch)
    _euler.set(pedalPitch, pedalYaw, 0, 'YXZ');
    _pedalQuat.setFromEuler(_euler);
    _pedalFwd.set(0, 0, -1).applyQuaternion(_pedalQuat).normalize();
    _pedalNormal.set(0, 1, 0).applyQuaternion(_pedalQuat).normalize();

    // Place ankle so the sole sits flush on the pedal pad right under the ball of foot
    _tmpA
      .copy(ballSurfaceWorld)
      .addScaledVector(_pedalNormal, ANKLE_ABOVE_SOLE_M)
      .addScaledVector(_pedalFwd, -ANKLE_TO_BALL_M);

    upLeg.getWorldPosition(_tmpB);
    // Natural outward knee spread flanks the snare drum cleanly without clipping
    _tmpC.set(isLeft ? -0.42 : 0.34, 0.25, -0.90).normalize();
    computeTwoBoneMidPos(_tmpB, _tmpA, LEG_LEN_THIGH, LEG_LEN_SHIN, _tmpC, _midTarget, _pedalPos);

    _d1.subVectors(_midTarget, _tmpB).normalize();
    orientLegBone(upLeg, _d1, _tmpC);

    knee.getWorldPosition(_tmpB);
    _d2.subVectors(_tmpA, _tmpB).normalize();
    orientLegBone(knee, _d2, _tmpC);

    // Lock foot orientation flat on the footboard plane (local +Z = pedalFwd, +Y = pedalNormal)
    _basisZ.copy(_pedalFwd);
    _basisY.copy(_pedalNormal);
    _basisX.crossVectors(_basisY, _basisZ).normalize();
    _basisZ.crossVectors(_basisX, _basisY).normalize();
    setWorldRotationFromBasis(foot, _basisX, _basisY, _basisZ);
  }

  private solveArm(
    arm: THREE.Object3D,
    foreArm: THREE.Object3D,
    hand: THREE.Object3D,
    fulcrumPos: THREE.Vector3,
    fulcrumQuat: THREE.Quaternion,
    isLeft: boolean,
  ): void {
    // Stick local basis (-Z points to tip, +Y up out of stick, +X right)
    _stickFwd.set(0, 0, -1).applyQuaternion(fulcrumQuat).normalize();
    _stickUp.set(0, 1, 0).applyQuaternion(fulcrumQuat).normalize();
    _stickRight.set(1, 0, 0).applyQuaternion(fulcrumQuat).normalize();

    // Hand points along stick direction angled slightly inward for natural matched grip
    const inwardSign = isLeft ? 1 : -1;
    _tmpC
      .copy(_stickFwd)
      .multiplyScalar(0.84)
      .addScaledVector(_stickRight, inwardSign * 0.54)
      .normalize();

    // Wrist target pulled back behind fulcrum along hand axis so curled fingers lock around stick pivot
    _tmpA
      .copy(fulcrumPos)
      .addScaledVector(_tmpC, -WRIST_TO_FULCRUM_M)
      .addScaledVector(_stickUp, 0.004);

    arm.getWorldPosition(_tmpB);
    // Natural relaxed drummer elbow hang: tucked down beside torso with gentle outward flare
    const elbowPole = _d1.set(isLeft ? -0.38 : 0.42, -0.92, 0.14).normalize();
    computeTwoBoneMidPos(_tmpB, _tmpA, ARM_LEN_UPPER, ARM_LEN_FORE, elbowPole, _midTarget, _pedalPos);

    _d2.subVectors(_midTarget, _tmpB).normalize();
    orientArmBone(arm, _d2, _upVec, isLeft);

    foreArm.getWorldPosition(_tmpB);
    _d2.subVectors(_tmpA, _tmpB).normalize();
    orientArmBone(foreArm, _d2, _stickUp, isLeft);

    // Orient hand to wrap comfortably around the stick fulcrum (palms angled down/inward)
    if (isLeft) _basisX.copy(_tmpC);
    else _basisX.copy(_tmpC).negate();
    _basisX.normalize();

    _basisY
      .copy(_stickUp)
      .addScaledVector(_stickRight, -inwardSign * 0.28)
      .normalize();
    _basisY.addScaledVector(_basisX, -_basisY.dot(_basisX)).normalize();
    _basisZ.crossVectors(_basisX, _basisY).normalize();
    _basisY.crossVectors(_basisZ, _basisX).normalize();
    setWorldRotationFromBasis(hand, _basisX, _basisY, _basisZ);
  }

  public dispose(): void {
    this.disposed = true;
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
    this.bones = null;
  }
}
