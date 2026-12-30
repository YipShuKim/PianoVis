import type * as THREE from 'three';
import type {
  DynamicEvent,
  FingerNumber,
  Hand,
  KeySignature,
  NoteEvent,
  SongDefinition,
  VisualizerSettings,
} from '../../types/piano';

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface QuatLike {
  x: number;
  y: number;
  z: number;
  w: number;
}

export type Vec3Tuple = [number, number, number];

export interface Contact extends NoteEvent {
  /** End of physical contact, independent of the audio note-off. */
  release: number;
  reassigned?: boolean;
}

export type PlannedNote = Contact;

export interface HandPose {
  beat: number;
  notes: Contact[];
  x: number;
  spread: number;
  blackShift: number;
  travel: number;
  clearBy?: number;
  /** The entire grip has deliberately handed its written tails to the pedal. */
  pedalRelaxed?: boolean;
}

export type PoseSegment = HandPose;

export interface RolledChordGroup {
  hand: Hand;
  startBeat: number;
  endBeat: number;
  noteIds: string[];
  ascending: boolean;
}

export interface HandAssignmentResult {
  leftNotes: PlannedNote[];
  rightNotes: PlannedNote[];
  displayNotes: NoteEvent[];
  reassignedById: Map<string, Hand>;
  rolledGroups: RolledChordGroup[];
}

export interface FingeringProblem {
  hand: Hand;
  notes: PlannedNote[];
  bpm: number;
  oppositeNotes?: readonly PlannedNote[];
  forbiddenAssignments?: ReadonlyMap<string, ReadonlySet<FingerNumber>>;
  penaltyOverrides?: ReadonlyMap<string, ReadonlyMap<FingerNumber, number>>;
  song?: SongDefinition;
  poses?: PoseSegment[];
  otherPoses?: PoseSegment[];
}

export interface FingeringSolution {
  notes: PlannedNote[];
  poses: PoseSegment[];
  unnaturalFlags: number;
}

export type IKDefectKind =
  | 'activeBlackKeySideClip'
  | 'fingerCapsuleSelfIntersect'
  | 'twoHandCollision'
  | 'thumbFingerIllegalCross'
  | 'nonThumbOrderInversion'
  | 'tipLateralCrowding'
  | 'sameKeyMultiFinger'
  | 'upcomingPrepCross'
  | 'activeFloat'
  | 'outOfBoundsZ';

export interface IKDefectReport {
  hand: Hand;
  beat: number;
  beatWindow: [number, number];
  conflictingNoteIds: string[];
  conflictingFingers: FingerNumber[];
  defectKind: IKDefectKind;
  severity: number;
  detail?: string;
}

export interface ClosedLoopIKFeedback {
  iteration: number;
  defects: IKDefectReport[];
  forbiddenAssignments: Map<string, Set<FingerNumber>>;
  penaltyOverrides: Map<string, Map<FingerNumber, number>>;
}

export type TrajectoryRegime =
  | 'SUSTAIN_LOCK'
  | 'SAME_KEY_REATTACK'
  | 'IDLE_PARK'
  | 'ACTIVE_TRANSITION'
  | 'END_TAIL';

export type AxisBounds = [number, number];

export interface HandCorridorBox {
  x: AxisBounds;
  y: AxisBounds;
  z: AxisBounds;
  spreadX: AxisBounds;
  yaw: AxisBounds;
  pitch: AxisBounds;
  roll: AxisBounds;
  plannedX: number;
  preferredX: number;
  preferredY: number;
  preferredZ: number;
  preferredSpreadX: number;
  preferredYaw: number;
  preferredPitch: number;
  preferredRoll: number;
  activeNotes: readonly PlannedNote[];
  regime: TrajectoryRegime;
  holdLock: boolean;
}

export interface FeasibleCorridorKnot {
  beat: number;
  timeSec: number;
  left: HandCorridorBox;
  right: HandCorridorBox;
}

/** `[x, y, z, spreadX, yaw, pitch, roll, expressGain]` */
export type SplineChannel8 = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export interface TrajectorySegment {
  startBeat: number;
  endBeat: number;
  startSec: number;
  endSec: number;
  regime: TrajectoryRegime;
  p0: SplineChannel8;
  p1: SplineChannel8;
  v0: SplineChannel8;
  v1: SplineChannel8;
  a0: SplineChannel8;
  a1: SplineChannel8;
}

export interface SingleHandTrajectory {
  hand: Hand;
  segments: TrajectorySegment[];
  knots: FeasibleCorridorKnot[];
}

export interface TwoHandTrajectoryPlan {
  bpm: number;
  totalBeats: number;
  leftPoses: PoseSegment[];
  rightPoses: PoseSegment[];
  left: SingleHandTrajectory;
  right: SingleHandTrajectory;
  dynamics: readonly DynamicEvent[];
}

export interface TrajectoryState {
  hand: Hand;
  beat: number;
  regime: TrajectoryRegime;
  x: number;
  y: number;
  z: number;
  spreadX: number;
  yaw: number;
  pitch: number;
  roll: number;
  expressGain: number;
  reattackLiftY: number;
  weightImpulse: number;
  settled: boolean;
  activeNotes: readonly PlannedNote[];
  upcomingNotes: readonly PlannedNote[];
}

export interface FingerBoneSpec {
  finger: FingerNumber;
  isThumb: boolean;
  j0Aligned: Vec3Like;
  lengths: [number, number, number];
  restYaw: number;
  gamma: number;
  uMax: number;
  minReachable: number;
  reachLut: Float32Array;
}

export interface FingerIKSolveResult {
  j1Aligned: Vec3Like;
  j2Aligned: Vec3Like;
  tipAligned: Vec3Like;
  theta0Deg: number;
  theta1Deg: number;
  theta2Deg: number;
  pipBendDeg: number;
  dipBendDeg: number;
  splayUsedDeg: number;
  deltaYawDeg: number;
}

export interface FingerWorldChain {
  finger: FingerNumber;
  isActive: boolean;
  isThumb: boolean;
  j0World: Vec3Like;
  j1World: Vec3Like;
  j2World: Vec3Like;
  tipWorld: Vec3Like;
  lastActiveMidi: number | null;
  lastStrikeY: number;
  lastKeyX: number;
  lastKeyZ: number;
  lastIsBlack: boolean;
  deltaYawDeg?: number;
}

export interface BlackKeySidePenResult {
  pen: number;
  targetX: number;
  hasBothWalls: boolean;
}

export interface TwoHandCollisionResult {
  worstPen: number;
  kind: 'ff' | 'pf' | 'fp' | 'pp';
  fL: number;
  fR: number;
}

export interface IKVerificationResult {
  defects: IKDefectReport[];
  maxErrKeys: number;
  worstTwoHandPen: number;
}

export interface HandKeyStrikeProvider {
  getKeyStrikePoint(midi: number, out: Vec3Like): Vec3Like;
}

export interface GlassUniforms {
  uOpacity: { value: number };
  uRimBoost: { value: number };
  uRimColor: { value: THREE.Color };
  uWristPos: { value: THREE.Vector3 };
  uWristFwd: { value: THREE.Vector3 };
}

export interface BadgeTextureEntry {
  u0: number;
  v0: number;
  uW: number;
  vH: number;
  aspect: number;
}

export interface FingerChain {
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
  /** Precomputed flexor coupling constants & 65-entry monotone reach LUT for fast O(1) IK solve. */
  gamma: number;
  uMax: number;
  minReachable: number;
  reachLut: Float32Array;
  /** Latest solved joint coordinates in aligned meter space (deferred bone commit). */
  solvedJ1Aligned: THREE.Vector3;
  solvedJ2Aligned: THREE.Vector3;
  solvedTipAligned: THREE.Vector3;
  /** Last committed bone joint coordinates to skip unchanged skeleton writes. */
  committedJ1Aligned: THREE.Vector3;
  committedJ2Aligned: THREE.Vector3;
  committedTipAligned: THREE.Vector3;
  bonesCommitted: boolean;
  bonesDirty: boolean;
  /** Snapshotted post-Pass-4 targets for decoupled high-refresh interpolation frames. */
  solvedTargetTipWorld: THREE.Vector3;
  solvedTargetTipLocal: THREE.Vector3;
  /** Natural horizontal yaw angle of the finger in rest pose (rad). */
  restYaw: number;
  /** Current smoothed fingertip position in aligned palm-local meter space (rigid during palm glides). */
  currentTipLocal: THREE.Vector3;
  targetTipLocal: THREE.Vector3;
  /** Post-clearance continuous physical display tip & velocity (aligned palm-local meters, zero overshoot). */
  displayTipLocal: THREE.Vector3;
  displayTipVelLocal: THREE.Vector3;
  displayTipInit: boolean;
  wasActiveLastFrame: boolean;
  isReattacking: boolean;
  lastSolvedPhi: number;
  lastSolvedMaxSplay: number | undefined;
  /** Visual state */
  currentGlow: number;
  targetGlow: number;
  isActive: boolean;
  targetVelocity: number;
  /** Last solved active/idle joint telemetry for read-only audit (zero per-frame allocs). */
  lastActiveMidi: number | null;
  lastJ0World: THREE.Vector3;
  lastTipWorld: THREE.Vector3;
  lastJ1World: THREE.Vector3;
  lastJ2World: THREE.Vector3;
  lastStrikeY: number;
  lastKeyX: number;
  lastKeyZ: number;
  lastIsBlack: boolean;
  /** Last solved sagittal posture & lateral splay angles (degrees) for read-only posture audit. */
  lastSplayUsedDeg: number;
  lastTheta0Deg: number;
  lastTheta1Deg: number;
  lastTheta2Deg: number;
  lastPipBendDeg: number;
  lastDipBendDeg: number;
  lastDeltaYawDeg: number;
}

export interface HandRig {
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
  /** Lightweight per-finger overlay state flushed into shared instanced pools */
  auraVisible: Uint8Array;
  auraX: Float32Array;
  auraY: Float32Array;
  auraZ: Float32Array;
  auraScale: Float32Array;
  auraOpacity: Float32Array;
  badgeVisible: Uint8Array;
  badgeOpacity: Float32Array;
  badgeX: Float32Array;
  badgeY: Float32Array;
  badgeZ: Float32Array;
  badgeW: Float32Array;
  badgeH: Float32Array;
  badgeEntry: Array<BadgeTextureEntry | null>;
  badgeHoldTimers: number[];
  chordBadge: BadgeTextureEntry | null;
  chordCenterX: number;
  lastChordBassKey: number;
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
  prevDisplayBeat: number;
  prevDisplaySong: SongDefinition | undefined;
  displayPalmY: number;
  displayPalmVelY: number;
  displayPalmInit: boolean;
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
  idleYield: number;
  nextBeatDist: number;
  idleYieldParkX: number | null;
  targetWeight: number;
  /** Kinematic state (feedforward smooth state vs constraint-projected render pose) */
  smoothPalmCenter: THREE.Vector3;
  smoothPalmSpreadX: number;
  smoothYaw: number;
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
  showDynamics: boolean;
  activeDyn: number;
  upcomingDyn: number;
  activeDynForMotion: number;
  prevActiveIds: string[];
  onsetDipAge: number;
  onsetDipTau: number;
  onsetDipAmpY: number;
  onsetDipAmpPitch: number;
  onsetPulseCarryY: number;
  onsetPulseCarryPitch: number;
  onsetPulseY: number;
  onsetPulsePitch: number;
  reattackPalmLiftY: number;
  currentOpacity: number;
  collisionX: number;
  plannedX: number;
  holdKey: string;
  holdDurationSec: number;
  /** Snapshotted post-Pass-4 palm state for decoupled high-refresh interpolation frames. */
  solvedTargetPalmPos: THREE.Vector3;
  solvedTargetPitch: number;
  solvedTargetYaw: number;
  solvedTargetRoll: number;
  solvedTargetSpreadX: number;
  lastSolvedPlannedX: number;
  solvedPalmOffsetX: number;
  solvedValid: boolean;
  baseColor: number;
  brightColor: number;
  rimColorHex: number;
}

export interface SplayConeBounds {
  loX: number;
  hiX: number;
}

export interface SplayConeSearchResult {
  loX: number;
  hiX: number;
  spreadX: number;
  yaw: number;
}

export interface AlleySidePenMeasurement {
  pen: number;
  targetX: number;
  refX: number;
  hasBothWalls: boolean;
}

export interface EulerYXZLike {
  pitch: number;
  yaw: number;
  roll: number;
}

export interface FingerKinematicsSpec {
  readonly isThumb: boolean;
  readonly j0Aligned: Vec3Like;
  readonly lengths: readonly [number, number, number];
  readonly restYaw: number;
}

export interface PalmZRangeResult {
  minZ: number;
  maxZ: number;
}

export interface PlannedHandsResult {
  leftPoses: HandPose[];
  rightPoses: HandPose[];
  displaySong: SongDefinition;
  trajectoryPlan?: TwoHandTrajectoryPlan;
}
