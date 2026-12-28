import * as THREE from 'three';
import type {
  FingerNumber, Hand, KeySignature, NoteEvent,
  PlaybackSnapshot, SongDefinition, VisualizerSettings,
} from '../../types/piano';
import {
  BLACK_KEY_DEPTH, BLACK_KEY_HEIGHT, KEY_BACK_Z, KEY_FRONT_Z,
  WHITE_KEY_PITCH, WHITE_KEY_TOP_Y, getSongMidiBounds,
} from '../../utils/musicTheory';
import {
  buildChordSymbolLookup, detectChordSymbol, findTrueBassMidiAtBeat,
  type ChordSymbolLookup,
} from '../../utils/chordSymbol';
import { resolvePhysicalTwoHandNotes } from '../../utils/handReach';
import {
  getCachedKeySpec, mapDynamicIntensity, normalizeVelocity,
  type PianoKeyboard3D,
} from '../PianoKeyboard3D';
import {
  REATTACK_MAX_GAP_SEC, TrajectoryPlanner, getMaxOutwardPushForNotes, getMaxOutwardPushForRig,
} from './TrajectoryPlanner';
import {
  ACTIVE_DEEP_CLIP_TOLERANCE, ACTIVE_MAX_SPLAY_RAD, ACTIVE_TIP_Y_PAD,
  BLACK_KEY_FRONT_Z, BOTH_IDLE_PALM_SEPARATION_X, CROSSING_LIFT_Y,
  CROSSING_LOWER_SHIFT_Z, CROSSING_TRIGGER_GAP_X, CROSSING_UPPER_SHIFT_Z,
  FINGER_FOOTPRINT_RX, FINGER_FOOTPRINT_RZ, FINGER_J1_SKIN_RADIUS,
  FINGER_J2_SKIN_RADIUS, FINGER_TIP_SKIN_RADIUS, HAND_SCALE,
  IDLE_FEATHER_X, IDLE_FEATHER_Z, IDLE_HOVER_MARGIN, IDLE_JOINT_MARGIN,
  IDLE_YIELD_PALM_SEPARATION_X, INV_HAND_SCALE, MAX_COLLISION_YAW_RAD,
  MAX_PALM_SPREAD_X, MIN_ADJ_TIP_GAP_X, MIN_PALM_SEPARATION_X,
  PALM_CLEARANCE_MARGIN, PALM_COLLISION_SPHERES, PALM_MIN_Y_OFFSET,
  PALM_UNDERSIDE_POINTS, PHALANX_CAPSULE_R, SIDE_CLIP_RX, SIDE_CLIP_RZ,
  WHITE_APRON_MIN_Z, WHITE_STRIKE_Z_OFFSET, idleFingerCurve, isClearCrossedRest, whiteKeyOffsetLimit,
} from './handConstants';
import {
  checkBlackKeySideClip, computeAllowedPalmZRange, computePalmUndersideDeficit,
  computePureSplayConeInterval, computeSafeActiveYMax, getKeySurfaceHeightAt,
  getWhiteKeySlotOffsetX, measureBlackKeySidePen, pointSegDist3D,
  segSegDist3D, solveFingerIK3Joint,
} from './handIK';
import type {
  BlackKeySidePenResult, Contact, FingerChain, FingerIKSolveResult, FingerKinematicsSpec,
  HandPose, HandRig, PalmZRangeResult, PlannedHandsResult, SplayConeBounds,
  TrajectoryState, TwoHandTrajectoryPlan, Vec3Like,
} from './handTypes';
import { HandVisualOverlays } from './HandVisualOverlays';

export type ComputePlannedHandsFn = (
  song: SongDefinition,
  mode: VisualizerSettings['handMode'],
) => PlannedHandsResult;

interface PalmPairSnapshot {
  lx: number; ly: number; lz: number; lYaw: number; lSpr: number;
  rx: number; ry: number; rz: number; rYaw: number; rSpr: number;
}

interface ActiveDefectStatus {
  maxFloat: number; maxErrX: number; worstDx: number; worstTipZ: number;
  anyClamped: boolean; anyCramped: boolean; zFix: number; oobZ: number;
  maxBlkClip: number; worstBlkDx: number; thumbBlackClip: boolean;
  thumbBlackOob: boolean; score: number;
}

const REAR_WRIST_SPHERES: ReadonlyArray<{ x: number; y: number; z: number; r: number }> = [
  { x: 0.0, y: -0.02, z: 0.36, r: 0.26 },
  { x: -0.24, y: -0.03, z: 0.28, r: 0.23 },
  { x: 0.24, y: -0.03, z: 0.28, r: 0.23 },
];

const SPLAY_LIMIT_DEG: Readonly<Record<number, number>> = { 1: 52, 2: 28, 3: 28, 4: 28, 5: 34 };

function contactRelease(n: Contact, mode: VisualizerSettings['handMode']): number {
  return mode === 'both' ? n.release : Math.min(n.release, n.startBeat + n.durationBeats);
}

function isDeepThumbWhitePitchClass(midi: number): boolean {
  const pc = ((midi % 12) + 12) % 12;
  return pc === 0 || pc === 4 || pc === 5 || pc === 11;
}

// Every point on a phalanx lies between its endpoints along X. Include all
// four joints so a bent finger cannot hide a collision between its tips.
function fingersSeparatedX(a: FingerChain, b: FingerChain, pad: number): boolean {
  const ra = PHALANX_CAPSULE_R[a.finger], rb = PHALANX_CAPSULE_R[b.finger];
  const gap = Math.max(ra[0], ra[1], ra[2]) + Math.max(rb[0], rb[1], rb[2]) + pad;
  const a0 = a.lastJ0World.x, a1 = a.lastJ1World.x, a2 = a.lastJ2World.x, a3 = a.lastTipWorld.x;
  const b0 = b.lastJ0World.x, b1 = b.lastJ1World.x, b2 = b.lastJ2World.x, b3 = b.lastTipWorld.x;
  return Math.min(a0, a1, a2, a3) - Math.max(b0, b1, b2, b3) > gap ||
    Math.min(b0, b1, b2, b3) - Math.max(a0, a1, a2, a3) > gap;
}

function clearanceHeight(p: THREE.Vector3, rx: number, rz: number, fx: number, fz: number): number {
  const height = getKeySurfaceHeightAt(p.x, p.z, rx, rz);
  return fx > 0 ? Math.max(getKeySurfaceHeightAt(p.x, p.z, rx, rz, fx, fz), height) : height;
}

export class HandRenderer3D {
  public readonly group = new THREE.Group();
  private readonly overlays: HandVisualOverlays;
  public leftRig: HandRig;
  public rightRig: HandRig;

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
  private readonly tmpJ1 = new THREE.Vector3();
  private readonly tmpJ2 = new THREE.Vector3();
  private readonly tmpTip = new THREE.Vector3();
  private readonly tmpTipWorld = new THREE.Vector3();
  private readonly tmpJ1World = new THREE.Vector3();
  private readonly tmpJ2World = new THREE.Vector3();
  private readonly tmpSolvedTipLocal = new THREE.Vector3();
  private readonly tmpClearWorld = new THREE.Vector3();
  private readonly tmpDeficits = { sT: 0, dT: 0, d2: 0, d1: 0 };
  private readonly tmpLeftIdleMargins: number[] = [0, 0, 0, 0, 0];
  private readonly tmpLeftDesiredPhis: number[] = [0, 0, 0, 0, 0];
  private readonly tmpRightIdleMargins: number[] = [0, 0, 0, 0, 0];
  private readonly tmpRightDesiredPhis: number[] = [0, 0, 0, 0, 0];
  private readonly tmpIdleMargins: number[] = [0, 0, 0, 0, 0];
  private readonly tmpDesiredPhis: number[] = [0, 0, 0, 0, 0];
  private readonly tmpLeftPalmSpheres: [THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(),
  ];
  private readonly tmpRightPalmSpheres: [THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(),
  ];
  private readonly tmpQuatL = new THREE.Quaternion();
  private readonly tmpQuatR = new THREE.Quaternion();
  private readonly tmpSandwiched = new Uint8Array(5);
  private readonly tmpSidePenT: BlackKeySidePenResult = { pen: 0, targetX: 0, hasBothWalls: false };
  private readonly tmpSidePen2: BlackKeySidePenResult = { pen: 0, targetX: 0, hasBothWalls: false };
  private readonly tmpSidePen1: BlackKeySidePenResult = { pen: 0, targetX: 0, hasBothWalls: false };
  private readonly tmpZRange: PalmZRangeResult = { minZ: 0, maxZ: Infinity };
  private readonly tmpIKResult: FingerIKSolveResult = {
    j1Aligned: { x: 0, y: 0, z: 0 },
    j2Aligned: { x: 0, y: 0, z: 0 },
    tipAligned: { x: 0, y: 0, z: 0 },
    theta0Deg: 0, theta1Deg: 0, theta2Deg: 0,
    pipBendDeg: 0, dipBendDeg: 0, splayUsedDeg: 0, deltaYawDeg: 0,
  };
  private readonly tmpChordMidis: number[] = [];
  private leftRigSpecs?: Readonly<Record<FingerNumber, FingerKinematicsSpec>>;
  private rightRigSpecs?: Readonly<Record<FingerNumber, FingerKinematicsSpec>>;
  private contactSnapshotOut?: PlaybackSnapshot & { displaySong: SongDefinition };
  private readonly trajectoryPlanner = new TrajectoryPlanner();
  private trajectoryPlan?: TwoHandTrajectoryPlan;
  private leftTrajState?: TrajectoryState;
  private rightTrajState?: TrajectoryState;
  private leftOnsetBeat = Number.NaN;
  private rightOnsetBeat = Number.NaN;
  private leftBeatJump = false;
  private rightBeatJump = false;
  private heldClearance?: { left: string; right: string; palms: PalmPairSnapshot };
  private leftSongChanged = false;
  private rightSongChanged = false;

  public readonly resolvedLeftNotes: NoteEvent[] = [];
  public readonly resolvedRightNotes: NoteEvent[] = [];
  private plannedSong?: SongDefinition;
  private displaySong?: SongDefinition;
  private contactSong?: SongDefinition;
  private plannedMode?: VisualizerSettings['handMode'];
  private chordLookup?: ChordSymbolLookup;
  public readonly contacts: NoteEvent[] = [];
  private readonly computePlanFn?: ComputePlannedHandsFn;

  constructor(maxAnisotropy = 16, autoLoadGLB = true, computePlanFn?: ComputePlannedHandsFn) {
    this.computePlanFn = computePlanFn;
    this.group.name = 'TranslucentHands3D';
    this.overlays = new HandVisualOverlays(this.group, maxAnisotropy);
    this.leftRig = this.overlays.createHandRig('left');
    this.rightRig = this.overlays.createHandRig('right');
    this.group.add(this.leftRig.root, this.rightRig.root);

    if (autoLoadGLB) {
      this.loadHandGLB(this.leftRig, '/models/hands/left.glb');
      this.loadHandGLB(this.rightRig, '/models/hands/right.glb');
    }
  }

  public initTextures(renderer: THREE.WebGLRenderer): void { this.overlays.initTextures(renderer); }

  public setSong(song: SongDefinition, renderer?: THREE.WebGLRenderer): void {
    this.overlays.setSong(song, this.leftRig, this.rightRig, this.plannedSong === song ? this.chordLookup : undefined, renderer);
  }

  public loadHandGLB(rig: HandRig, url: string): void { this.overlays.loadHandGLB(rig, url); }

  public setupRigFromGLTF(rig: HandRig, sceneRoot: THREE.Object3D): void {
    this.overlays.setupRigFromGLTF(rig, sceneRoot);
    if (rig.hand === 'left') this.leftRigSpecs = undefined; else this.rightRigSpecs = undefined;
  }

  private getRigSpecs(rig: HandRig): Readonly<Record<FingerNumber, FingerKinematicsSpec>> | undefined {
    if (rig.chains.length < 5) return undefined;
    const cached = rig.hand === 'left' ? this.leftRigSpecs : this.rightRigSpecs;
    if (cached && cached[1].j0Aligned === rig.chains[0].restPosAligned[0]) return cached;
    const built = {} as Record<FingerNumber, FingerKinematicsSpec>;
    for (let i = 0; i < 5; i++) {
      const ch = rig.chains[i];
      built[ch.finger] = { isThumb: ch.isThumb, j0Aligned: ch.restPosAligned[0], lengths: ch.lengths, restYaw: ch.restYaw };
    }
    if (rig.hand === 'left') this.leftRigSpecs = built; else this.rightRigSpecs = built;
    return built;
  }

  private syncPalmTransform(rig: HandRig, applyUndersideLift = false): { spreadX: number; scaleX: number; invScaleX: number } {
    const spreadX = rig.currentPalmSpreadX;
    this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
    this.tmpPalmQuat.setFromEuler(this.tmpEuler);
    if (applyUndersideLift) {
      const lift = this.enforcePalmUndersideClearance(rig, this.tmpPalmQuat, rig.palmCenter, spreadX, PALM_CLEARANCE_MARGIN * 0.65);
      if (lift > 0) rig.palmCenter.y += lift;
    }
    this.tmpInvPalmQuat.copy(this.tmpPalmQuat).invert();
    rig.palmGroup.position.copy(rig.palmCenter);
    rig.palmGroup.quaternion.copy(this.tmpPalmQuat);
    rig.palmGroup.scale.set(spreadX, 1, 1);
    const scaleX = HAND_SCALE * spreadX;
    return { spreadX, scaleX, invScaleX: 1 / scaleX };
  }

  private localToWorld(rig: HandRig, local: Vec3Like, scaleX: number, out: THREE.Vector3): THREE.Vector3 {
    return out.set(local.x * scaleX, local.y * HAND_SCALE, local.z * HAND_SCALE).applyQuaternion(this.tmpPalmQuat).add(rig.palmCenter);
  }

  private worldToLocal(rig: HandRig, world: Vec3Like, invScaleX: number, out: THREE.Vector3): THREE.Vector3 {
    out.set(world.x - rig.palmCenter.x, world.y - rig.palmCenter.y, world.z - rig.palmCenter.z).applyQuaternion(this.tmpInvPalmQuat);
    out.x *= invScaleX; out.y *= INV_HAND_SCALE; out.z *= INV_HAND_SCALE;
    return out;
  }

  private solveIdleChainAtWorld(
    rig: HandRig, chain: FingerChain, worldTarget: Vec3Like, scaleX: number, invScaleX: number,
    margin: number, phi: number, maxSplay?: number, featherScale = 1, allowStraightRescue = false,
  ): void {
    this.worldToLocal(rig, worldTarget, invScaleX, this.tmpSolvedTipLocal);
    this.liftIdleTipLocalAboveKeys(rig, chain.finger, this.tmpSolvedTipLocal, scaleX, invScaleX, margin, featherScale, false, allowStraightRescue);
    this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, phi, maxSplay);
    this.applyIdleFingerClearance(rig, chain, phi, scaleX, invScaleX, margin, maxSplay, featherScale, allowStraightRescue);
    this.cacheChainWorldJoints(rig, chain, scaleX);
  }

  private capturePalmPair(left: HandRig, right: HandRig): PalmPairSnapshot {
    return {
      lx: left.palmCenter.x, ly: left.palmCenter.y, lz: left.palmCenter.z, lYaw: left.currentYaw, lSpr: left.currentPalmSpreadX,
      rx: right.palmCenter.x, ry: right.palmCenter.y, rz: right.palmCenter.z, rYaw: right.currentYaw, rSpr: right.currentPalmSpreadX,
    };
  }

  private restorePalmPair(left: HandRig, right: HandRig, s: PalmPairSnapshot): void {
    left.palmCenter.set(s.lx, s.ly, s.lz);
    left.currentYaw = s.lYaw;
    left.currentPalmSpreadX = s.lSpr;
    right.palmCenter.set(s.rx, s.ry, s.rz);
    right.currentYaw = s.rYaw;
    right.currentPalmSpreadX = s.rSpr;
  }

  private solveFingerChain(
    rig: HandRig,
    chain: FingerChain,
    targetAligned: THREE.Vector3,
    _phiDeg: number,
    maxSplayOverride?: number,
    writeBones = false,
  ): void {
    chain.lastSolvedPhi = _phiDeg;
    chain.lastSolvedMaxSplay = maxSplayOverride;
    const res = solveFingerIK3Joint(
      {
        finger: chain.finger,
        isThumb: chain.isThumb,
        j0Aligned: chain.restPosAligned[0],
        lengths: chain.lengths,
        restYaw: chain.restYaw,
        gamma: chain.gamma,
        uMax: chain.uMax,
        minReachable: chain.minReachable,
        reachLut: chain.reachLut,
      },
      targetAligned,
      chain.isActive,
      rig.sign,
      maxSplayOverride,
      this.tmpIKResult,
    );

    chain.lastSplayUsedDeg = res.splayUsedDeg;
    chain.lastTheta0Deg = res.theta0Deg;
    chain.lastTheta1Deg = res.theta1Deg;
    chain.lastTheta2Deg = res.theta2Deg;
    chain.lastPipBendDeg = res.pipBendDeg;
    chain.lastDipBendDeg = res.dipBendDeg;
    chain.lastDeltaYawDeg = res.deltaYawDeg;

    this.tmpJ1.set(res.j1Aligned.x, res.j1Aligned.y, res.j1Aligned.z);
    this.tmpJ2.set(res.j2Aligned.x, res.j2Aligned.y, res.j2Aligned.z);
    this.tmpTip.set(res.tipAligned.x, res.tipAligned.y, res.tipAligned.z);
    chain.solvedJ1Aligned.copy(this.tmpJ1);
    chain.solvedJ2Aligned.copy(this.tmpJ2);
    chain.solvedTipAligned.copy(this.tmpTip);
    chain.bonesDirty = true;

    if (writeBones) this.commitChainBones(rig, chain);
  }

  private commitChainBones(rig: HandRig, chain: FingerChain): void {
    if (!chain.bonesDirty && chain.bonesCommitted) return;
    if (
      chain.bonesCommitted &&
      chain.solvedTipAligned.distanceToSquared(chain.committedTipAligned) < 1e-10 &&
      chain.solvedJ2Aligned.distanceToSquared(chain.committedJ2Aligned) < 1e-10 &&
      chain.solvedJ1Aligned.distanceToSquared(chain.committedJ1Aligned) < 1e-10
    ) {
      chain.bonesDirty = false;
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
    chain.bonesDirty = false;
  }

  private commitRigBones(rig: HandRig): void {
    if (!rig.loaded || !rig.palmGroup.visible) return;
    for (let i = 0; i < rig.chains.length; i++) this.commitChainBones(rig, rig.chains[i]);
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
    bone.quaternion
      .copy(rig.wristRestQuat)
      .multiply(deltaAligned)
      .multiply(rig.restAlignQuat)
      .multiply(chain.restQuatArm[idx]);
  }

  public planHands(song: SongDefinition, mode: VisualizerSettings['handMode']): void {
    const songChanged = this.plannedSong !== song;
    this.plannedSong = song;
    this.plannedMode = mode;
    if (songChanged) {
      this.chordLookup = song.keySignature
        ? buildChordSymbolLookup(song.notes, song.keySignature, song.pedalEvents)
        : undefined;
      if (this.overlays.hasBadgeAtlas() && !this.overlays.isSongWarmed(song)) {
        this.setSong(song);
      }
    }
    for (const rig of [this.leftRig, this.rightRig]) {
      rig.collisionX = 0;
      rig.smoothYaw = 0;
      rig.lastSettled = false;
      this.overlays.clearRigOverlays(rig);
    }
    if (!this.computePlanFn) {
      throw new Error('[HandRenderer3D] Missing computePlanFn');
    }
    const planned = this.computePlanFn(song, mode);
    this.leftRig.poses = planned.leftPoses;
    this.rightRig.poses = planned.rightPoses;
    this.displaySong = planned.displaySong;
    // Only the falling bars follow the fingers. Sheet music and playback keep
    // the written durations, including the part carried by the damper pedal.
    const ends = new Map<string, number>();
    for (const poses of [planned.leftPoses, planned.rightPoses]) {
      for (const pose of poses) for (const n of pose.notes) ends.set(n.id, contactRelease(n, mode));
    }
    this.contactSong = {
      ...planned.displaySong,
      notes: planned.displaySong.notes.map(n => {
        const end = ends.get(n.id);
        return end != null && end > n.startBeat && end !== n.startBeat + n.durationBeats
          ? { ...n, durationBeats: end - n.startBeat } : n;
      }),
    };
    this.trajectoryPlan =
      planned.trajectoryPlan ??
      this.trajectoryPlanner.buildPlan(
        planned.leftPoses,
        planned.rightPoses,
        song.bpm,
        song.totalBeats,
        song.dynamics ?? [],
      );
    this.leftTrajState = undefined;
    this.rightTrajState = undefined;
    this.leftOnsetBeat = Number.NaN;
    this.rightOnsetBeat = Number.NaN;
  }

  public contactSnapshot(
    snapshot: PlaybackSnapshot,
    song: SongDefinition,
    settings: VisualizerSettings,
  ): PlaybackSnapshot & { displaySong: SongDefinition } {
    if (this.plannedSong !== song || this.plannedMode !== settings.handMode) {
      this.planHands(song, settings.handMode);
    }
    const articulate = settings.showHands;
    this.contacts.length = 0;
    if (!articulate) {
      resolvePhysicalTwoHandNotes(snapshot.activeNotes, this.resolvedLeftNotes, this.resolvedRightNotes);
    }
    const beat = snapshot.currentBeat + 1e-6;
    for (let r = 0; r < 2; r++) {
      const rig = r === 0 ? this.leftRig : this.rightRig;
      const poses = rig.poses;
      let lo = 0;
      let hi = poses.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (poses[mid].beat <= beat) lo = mid + 1;
        else hi = mid;
      }
      rig.poseIndex = lo - 1;
      const pose = poses[rig.poseIndex];
      const next = poses[lo];
      const arrival = pose?.clearBy ?? next?.beat;
      rig.motion = pose && next ? THREE.MathUtils.smoothstep(beat, arrival - pose.travel, arrival) : 0;
      if (settings.handMode !== 'both' && rig.hand !== settings.handMode) continue;
      if (articulate) {
        if (!pose) continue;
        for (let i = 0; i < pose.notes.length; i++) {
          const n = pose.notes[i];
          if (beat < contactRelease(n, settings.handMode)) this.contacts.push(n);
        }
      } else {
        const active = rig.sign === 1 ? this.resolvedRightNotes : this.resolvedLeftNotes;
        for (let i = 0; i < active.length; i++) {
          const n = active[i];
          let matched: NoteEvent = n;
          for (let j = 0; pose && j < pose.notes.length; j++) {
            if (pose.notes[j].id === n.id) {
              matched = pose.notes[j];
              break;
            }
          }
          this.contacts.push(matched);
        }
      }
    }
    const displaySong = (articulate ? this.contactSong : this.displaySong) ?? song;
    let out = this.contactSnapshotOut;
    if (!out) {
      out = { ...snapshot, activeNotes: this.contacts, displaySong };
      this.contactSnapshotOut = out;
      return out;
    }
    out.isPlaying = snapshot.isPlaying;
    out.currentBeat = snapshot.currentBeat;
    out.totalBeats = snapshot.totalBeats;
    out.currentTimeSec = snapshot.currentTimeSec;
    out.totalTimeSec = snapshot.totalTimeSec;
    out.currentMeasure = snapshot.currentMeasure;
    out.currentBeatInMeasure = snapshot.currentBeatInMeasure;
    out.activeNotes = this.contacts;
    out.upcomingNotes = snapshot.upcomingNotes;
    out.pedalActive = snapshot.pedalActive;
    out.currentDynamic = snapshot.currentDynamic;
    out.effectiveBpm = snapshot.effectiveBpm;
    out.displaySong = displaySong;
    return out;
  }

  private computeSettingsSig(settings: VisualizerSettings): number {
    const m = settings.noteBadgeMode;
    const mBits = m === 'none' ? 0 : m === 'finger' ? 4 : m === 'solfege' ? 8 : m === 'note' ? 12 : 16;
    return (settings.showHands ? 1 : 0) | (settings.showDynamics ? 2 : 0) | mBits | (settings.solfegeSystem === 'movable' ? 32 : 0);
  }

  private enforcePalmUndersideClearance(
    rig: HandRig,
    palmQuat: THREE.Quaternion,
    palmCenter: THREE.Vector3,
    spreadX: number,
    margin: number,
  ): number {
    return computePalmUndersideDeficit(rig.sign, palmQuat, palmCenter, spreadX, margin);
  }

  private cacheChainWorldJoints(rig: HandRig, chain: FingerChain, scaleX: number): void {
    this.localToWorld(rig, chain.restPosAligned[0], scaleX, chain.lastJ0World);
    this.localToWorld(rig, this.tmpJ1, scaleX, chain.lastJ1World);
    this.localToWorld(rig, this.tmpJ2, scaleX, chain.lastJ2World);
    this.localToWorld(rig, this.tmpTip, scaleX, chain.lastTipWorld);
  }

  private computeSplayConeInterval(
    rig: HandRig,
    spreadX: number,
    yaw: number,
    palmZ: number,
    palmY = rig.palmCenter.y,
    zBias = 0,
    notesOverride?: readonly NoteEvent[],
  ): SplayConeBounds {
    return computePureSplayConeInterval(
      rig.hand,
      notesOverride ?? rig.activeNotes,
      spreadX,
      yaw,
      palmZ,
      palmY,
      { loX: -Infinity, hiX: Infinity },
      zBias,
      0.055,
      this.getRigSpecs(rig),
    );
  }

  private computePalmZRange(
    rig: HandRig,
    reachOnly = false,
    notesOverride?: readonly NoteEvent[],
  ): PalmZRangeResult {
    const notes = notesOverride ?? rig.activeNotes;
    if (!rig.loaded || notes.length === 0) {
      this.tmpZRange.minZ = KEY_BACK_Z + 0.85;
      this.tmpZRange.maxZ = Infinity;
      return this.tmpZRange;
    }
    return computeAllowedPalmZRange(
      rig.hand,
      notes,
      rig.palmCenter.x,
      rig.palmCenter.y,
      rig.palmCenter.z,
      rig.currentPalmSpreadX,
      rig.currentYaw,
      reachOnly,
      this.tmpZRange,
      this.getRigSpecs(rig),
    );
  }

  private computeMaxSafePalmY(
    rig: HandRig,
    zBias = 0,
    notesOverride?: readonly NoteEvent[],
  ): number {
    const notes = notesOverride ?? rig.activeNotes;
    if (!rig.loaded || notes.length === 0) return WHITE_KEY_TOP_Y + 1.40;
    return computeSafeActiveYMax(
      rig.hand,
      notes,
      rig.palmCenter.x,
      rig.palmCenter.z,
      rig.currentPalmSpreadX,
      rig.currentYaw,
      zBias,
      0.98,
      1.38,
      this.getRigSpecs(rig),
    );
  }

  private searchActiveSplayCone(
    rig: HandRig, desiredX: number, baseYaw: number, baseSpread: number,
    palmZ: number, palmY: number, notes: readonly NoteEvent[], zBias = 0, allowSmoothAnticipation = true,
  ): { spread: number; yaw: number; cone: SplayConeBounds } {
    let spread = baseSpread;
    let yaw = baseYaw;
    let cone = this.computeSplayConeInterval(rig, spread, yaw, palmZ, palmY, zBias, notes);
    if (cone.loX > cone.hiX && spread < MAX_PALM_SPREAD_X) {
      const widened = this.computeSplayConeInterval(rig, MAX_PALM_SPREAD_X, yaw, palmZ, palmY, zBias, notes);
      if (widened.loX - widened.hiX < cone.loX - cone.hiX) { spread = MAX_PALM_SPREAD_X; cone = widened; }
    }
    if (cone.loX > cone.hiX) {
      const scoreYaw = (c: SplayConeBounds, cy: number) => {
        const g = Math.max(0, c.loX - c.hiX);
        const cx = g <= 1e-4 ? THREE.MathUtils.clamp(desiredX, c.loX, c.hiX) : 0.5 * (c.loX + c.hiX);
        return g * 12 + Math.abs(cx - desiredX) * 0.45 + Math.abs(cy - baseYaw) * 0.35;
      };
      let bestGap = cone.loX - cone.hiX, bestScore = scoreYaw(cone, yaw), bestYaw = yaw, bestCone = cone;
      for (let k = -12; k <= 12; k++) {
        const cy = k * 0.02;
        const c = this.computeSplayConeInterval(rig, spread, cy, palmZ, palmY, zBias, notes);
        const sc = scoreYaw(c, cy);
        if (sc < bestScore - 1e-4) { bestGap = Math.max(0, c.loX - c.hiX); bestScore = sc; bestYaw = cy; bestCone = c; }
      }
      if (bestGap <= 1e-4 && Math.abs(bestYaw - baseYaw) > 1e-4) {
        const bestDist = Math.abs(THREE.MathUtils.clamp(desiredX, bestCone.loX, bestCone.hiX) - desiredX) + 0.015;
        let loY = baseYaw, hiY = bestYaw;
        for (let b = 0; b < 6; b++) {
          const midY = 0.5 * (loY + hiY);
          const cm = this.computeSplayConeInterval(rig, spread, midY, palmZ, palmY, zBias, notes);
          if (cm.loX <= cm.hiX && Math.abs(THREE.MathUtils.clamp(desiredX, cm.loX, cm.hiX) - desiredX) <= bestDist) {
            hiY = bestYaw = midY; bestCone = cm;
          } else { loY = midY; }
        }
      }
      yaw = bestYaw; cone = bestCone;
    } else if (allowSmoothAnticipation) {
      const clamped0 = THREE.MathUtils.clamp(desiredX, cone.loX, cone.hiX);
      const distOut0 = Math.abs(desiredX - clamped0);
      if (distOut0 > 1e-4) {
        const wantSpr = Math.min(MAX_PALM_SPREAD_X, spread + distOut0 * 0.42);
        const wantYaw = THREE.MathUtils.clamp(yaw + (desiredX > clamped0 ? 1 : -1) * Math.min(0.24, distOut0 * 0.48), -0.24, 0.24);
        let trySpr = wantSpr, tryYaw = wantYaw;
        let tryCone = this.computeSplayConeInterval(rig, trySpr, tryYaw, palmZ, palmY, zBias, notes);
        if (tryCone.loX > tryCone.hiX) {
          let loT = 0, hiT = 1;
          trySpr = spread; tryYaw = yaw; tryCone = cone;
          for (let b = 0; b < 5; b++) {
            const midT = 0.5 * (loT + hiT);
            const ms = spread + (wantSpr - spread) * midT, my = yaw + (wantYaw - yaw) * midT;
            const mc = this.computeSplayConeInterval(rig, ms, my, palmZ, palmY, zBias, notes);
            if (mc.loX <= mc.hiX) { loT = midT; trySpr = ms; tryYaw = my; tryCone = mc; } else { hiT = midT; }
          }
        }
        if (tryCone.loX <= tryCone.hiX && Math.abs(desiredX - THREE.MathUtils.clamp(desiredX, tryCone.loX, tryCone.hiX)) < distOut0 - 1e-4) {
          spread = trySpr; yaw = tryYaw; cone = tryCone;
        }
      }
    }
    return { spread, yaw, cone };
  }

  private isHandsTrueCrossing(a: HandRig, b: HandRig | null): boolean {
    if (!b || !a.hasActive || !b.hasActive) return false;
    return a.sign === 1
      ? b.activeMeanX > a.activeMeanX + CROSSING_TRIGGER_GAP_X
      : a.activeMeanX > b.activeMeanX + CROSSING_TRIGGER_GAP_X;
  }

  private nonThumbOrderGap(rig: HandRig, f: number): number {
    const cA = rig.chains[f - 1], cB = rig.chains[f], s = rig.sign;
    return Math.min(
      (cB.lastTipWorld.x - cA.lastTipWorld.x) * s,
      (cB.lastJ2World.x - cA.lastJ2World.x) * s,
      (cB.lastJ1World.x - cA.lastJ1World.x) * s,
    );
  }

  private thumbIllegalCross(rig: HandRig, ck: FingerChain, tol = -0.015, crossoverY = 0.055): boolean {
    const c1 = rig.chains[0], s = rig.sign;
    return (
      ((ck.lastTipWorld.x - c1.lastTipWorld.x) * s < tol || (ck.lastJ2World.x - c1.lastJ2World.x) * s < tol) &&
      (!rig.hasCrossover || ck.lastJ2World.y - c1.lastTipWorld.y < crossoverY)
    );
  }

  private maxChainSelfPen(rig: HandRig, idx: number, pad = 0): number {
    const ch = rig.chains[idx];
    let worst = 0;
    for (let k = 0; k < 5; k++) {
      if (k !== idx) {
        const p = this.evalIntraPairPen(ch, rig.chains[k], Math.abs(k - idx) === 1, pad);
        if (p > worst) worst = p;
      }
    }
    return worst;
  }

  private maxTwoHandPairPen(cA: FingerChain, cB: FingerChain): number {
    if (Math.abs(cA.lastTipWorld.x - cB.lastTipWorld.x) > 1.35 && Math.abs(cA.lastJ0World.x - cB.lastJ0World.x) > 1.35) return 0;
    // A folded thumb pad extends beyond its capsule. A lone index can
    // pivot away from a planted thumb, but a chord locks the palm.
    let padding = 0;
    if (cA.isThumb && cB.isThumb && (!cA.isActive || !cB.isActive)) {
      const l = this.leftRig.activeByFinger, r = this.rightRig.activeByFinger;
      const canTuck = (l[2] && r[2]) ||
        (l[1] && r[2] && this.rightRig.activeNotes.length === 1) ||
        (r[1] && l[2] && this.leftRig.activeNotes.length === 1);
      padding = canTuck ? 0.02 : this.leftRig.hasActive && this.rightRig.hasActive ? 0.10 : 0.08;
    } else if (!cA.isActive && !cB.isActive && cA.finger + cB.finger === 3) padding = 0.10;
    if (fingersSeparatedX(cA, cB, padding)) return 0;
    const rA = PHALANX_CAPSULE_R[cA.finger], rB = PHALANX_CAPSULE_R[cB.finger];
    let worst = 0;
    for (let sA = 0; sA < 3; sA++) {
      const a0 = sA === 0 ? cA.lastJ0World : sA === 1 ? cA.lastJ1World : cA.lastJ2World;
      const a1 = sA === 0 ? cA.lastJ1World : sA === 1 ? cA.lastJ2World : cA.lastTipWorld;
      for (let sB = 0; sB < 3; sB++) {
        const b0 = sB === 0 ? cB.lastJ0World : sB === 1 ? cB.lastJ1World : cB.lastJ2World;
        const b1 = sB === 0 ? cB.lastJ1World : sB === 1 ? cB.lastJ2World : cB.lastTipWorld;
        const pen = rA[sA] + rB[sB] + padding - segSegDist3D(a0, a1, b0, b1);
        if (pen > worst) worst = pen;
      }
    }
    return worst;
  }

  /** Single canonical intra-hand 3D capsule pair penetration probe. */
  private evalIntraPairPen(cA: FingerChain, cB: FingerChain, adj: boolean, pad = 0, includeS00 = false): number {
    if (fingersSeparatedX(cA, cB, pad)) return 0;
    const lo = cA.finger < cB.finger ? cA : cB, hi = cA.finger < cB.finger ? cB : cA;
    const rA = PHALANX_CAPSULE_R[lo.finger], rB = PHALANX_CAPSULE_R[hi.finger];
    let pen = Math.max(
      rA[1] + rB[1] + pad - segSegDist3D(lo.lastJ1World, lo.lastJ2World, hi.lastJ1World, hi.lastJ2World),
      rA[2] + rB[2] + pad - segSegDist3D(lo.lastJ2World, lo.lastTipWorld, hi.lastJ2World, hi.lastTipWorld),
      rA[1] + rB[2] + pad - segSegDist3D(lo.lastJ1World, lo.lastJ2World, hi.lastJ2World, hi.lastTipWorld),
      rA[2] + rB[1] + pad - segSegDist3D(lo.lastJ2World, lo.lastTipWorld, hi.lastJ1World, hi.lastJ2World),
    );
    this.tmpVecA.lerpVectors(hi.lastJ0World, hi.lastJ1World, adj ? 0.45 : 0);
    pen = Math.max(
      pen,
      rA[1] + rB[0] + pad - segSegDist3D(lo.lastJ1World, lo.lastJ2World, this.tmpVecA, hi.lastJ1World),
      rA[2] + rB[0] + pad - segSegDist3D(lo.lastJ2World, lo.lastTipWorld, this.tmpVecA, hi.lastJ1World),
    );
    if (!(lo.finger === 1 && hi.finger === 2)) {
      this.tmpVecA.lerpVectors(lo.lastJ0World, lo.lastJ1World, adj ? 0.45 : 0);
      pen = Math.max(
        pen,
        rA[0] + rB[1] + pad - segSegDist3D(this.tmpVecA, lo.lastJ1World, hi.lastJ1World, hi.lastJ2World),
        rA[0] + rB[2] + pad - segSegDist3D(this.tmpVecA, lo.lastJ1World, hi.lastJ2World, hi.lastTipWorld),
      );
      if (includeS00 && !adj) {
        pen = Math.max(pen, rA[0] + rB[0] + pad - segSegDist3D(lo.lastJ0World, lo.lastJ1World, hi.lastJ0World, hi.lastJ1World));
      }
    }
    return pen;
  }

  private evalOpp3DPenForChain(ch: FingerChain, otherRig: HandRig | null): number {
    if (!otherRig || otherRig.lastMuted || !otherRig.loaded || otherRig.chains.length < 5) return 0;
    const rC = PHALANX_CAPSULE_R[ch.finger];
    let worst = 0;
    for (let q = 0; q < 5; q++) worst = Math.max(worst, this.maxTwoHandPairPen(ch, otherRig.chains[q]));
    this.tmpEuler.set(otherRig.currentPitch, otherRig.currentYaw, otherRig.currentRoll, 'YXZ');
    this.tmpQuatR.setFromEuler(this.tmpEuler);
    for (const s of PALM_COLLISION_SPHERES) {
      this.tmpVecA.set(s.x * otherRig.sign * otherRig.currentPalmSpreadX, s.y, s.z).applyQuaternion(this.tmpQuatR).add(otherRig.palmCenter);
      worst = Math.max(
        worst,
        s.r + rC[0] - pointSegDist3D(this.tmpVecA, ch.lastJ0World, ch.lastJ1World),
        s.r + rC[1] - pointSegDist3D(this.tmpVecA, ch.lastJ1World, ch.lastJ2World),
        s.r + rC[2] - pointSegDist3D(this.tmpVecA, ch.lastJ2World, ch.lastTipWorld),
      );
    }
    return worst;
  }

  private evalChainSelfDefect(rig: HandRig, idx: number, includeOrderAndCrowd = true): number {
    const ch = rig.chains[idx];
    let worst = 0;
    for (let k = 0; k < 5; k++) {
      if (k === idx) continue;
      const o = rig.chains[k];
      const adj = Math.abs(k - idx) === 1;
      worst = Math.max(worst, this.evalIntraPairPen(ch, o, adj));
      if (!includeOrderAndCrowd) continue;
      if (idx >= 1 && k >= 1 && adj) {
        const gap = this.nonThumbOrderGap(rig, Math.min(idx, k) + 1);
        if (gap < 0.008) worst = Math.max(worst, 0.05 + Math.max(0, 0.008 - gap));
      }
      if ((idx === 0 || k === 0) && this.thumbIllegalCross(rig, idx === 0 ? o : ch, -0.012, 0.05)) {
        worst = Math.max(worst, 0.08);
      }
      const dx = Math.abs(ch.lastTipWorld.x - o.lastTipWorld.x);
      if (Math.abs(ch.lastTipWorld.y - o.lastTipWorld.y) < 0.285 && Math.abs(ch.lastTipWorld.z - o.lastTipWorld.z) < 0.425 && dx < WHITE_KEY_PITCH * 0.57) {
        worst = Math.max(worst, 0.04 + (WHITE_KEY_PITCH * 0.57 - dx));
      }
    }
    return Math.max(0, worst);
  }

  private prepareHandRigTarget(
    rig: HandRig, dt: number, snapshot: PlaybackSnapshot, settings: VisualizerSettings,
    keyboard: PianoKeyboard3D, isMutedByPractice: boolean, keySignature?: KeySignature,
  ): boolean {
    const solfegeSystem = settings.solfegeSystem;
    if (rig.lastKeySigObj !== keySignature || rig.lastSolfegeSystem !== solfegeSystem) {
      rig.keySigStr = keySignature ? `${keySignature.tonic}:${keySignature.mode}:${keySignature.sharps}:${solfegeSystem}` : solfegeSystem;
      rig.lastKeySigObj = keySignature;
      rig.lastSolfegeSystem = solfegeSystem;
    }
    const keySigStr = rig.keySigStr;
    const badgeMode = settings.noteBadgeMode;
    rig.solfegeSystem = solfegeSystem;
    rig.badgeMode = badgeMode;
    rig.targetYaw = 0;

    const settingsSig = this.computeSettingsSig(settings);
    if (isMutedByPractice && rig.currentOpacity <= 0.015) {
      rig.currentOpacity = 0;
      if (rig.uniforms && rig.uniforms.uOpacity.value !== 0) rig.uniforms.uOpacity.value = 0;
      rig.palmGroup.visible = rig.root.visible = rig.hasActive = rig.hasCrossover = false;
      rig.inputsChanged = rig.lastMuted !== true || rig.lastSettingsSig !== settingsSig;
      rig.lastMuted = rig.lastSettled = true;
      rig.lastSettingsSig = settingsSig;
      this.overlays.clearRigOverlays(rig);
      return false;
    }

    if (snapshot.currentBeat < rig.lastBeat || snapshot.currentBeat - rig.lastBeat > 0.5) {
      this.overlays.clearRigOverlays(rig);
      rig.collisionX = rig.smoothYaw = 0;
      for (const ch of rig.chains) ch.currentGlow = 0;
    }

    const activeNotes = rig.activeNotes;
    activeNotes.length = 0;
    rig.activeByFinger.fill(null);
    rig.upcomingByFinger.fill(null);

    let activeSig = 17, upcomingSig = 31;
    if (!isMutedByPractice) {
      for (const n of rig.hand === 'left' ? this.resolvedLeftNotes : this.resolvedRightNotes) {
        activeNotes.push(n);
        rig.activeByFinger[n.finger] = n;
        activeSig = (activeSig * 31 + n.midi * 7 + n.finger * 3 + (n.isCrossover ? 1 : 0)) | 0;
      }
      if (settings.showHands) {
        const nextP = rig.poses[rig.poseIndex + 1];
        if (nextP) for (const n of nextP.notes) { upcomingSig = (upcomingSig * 31 + n.midi * 7 + n.finger * 3) | 0; rig.upcomingByFinger[n.finger] = n; }
      }
    }

    let twoHandBassMidi: number | undefined;
    if (settings.handMode === 'both' && badgeMode !== 'finger' && badgeMode !== 'none' && activeNotes.length >= 3) {
      let lowest = Infinity;
      for (const n of this.resolvedLeftNotes) if (n.midi < lowest) lowest = n.midi;
      for (const n of this.resolvedRightNotes) if (n.midi < lowest) lowest = n.midi;
      twoHandBassMidi = this.plannedSong
        ? findTrueBassMidiAtBeat(this.plannedSong.notes, this.plannedSong.pedalEvents, snapshot.currentBeat, Number.isFinite(lowest) ? [lowest] : undefined)
        : Number.isFinite(lowest) ? lowest : undefined;
    }
    const chordBassKey = twoHandBassMidi ?? -1;

    const inputsChanged =
      rig.lastBeat !== snapshot.currentBeat || rig.lastIsPlaying !== snapshot.isPlaying ||
      rig.lastMuted !== isMutedByPractice || rig.lastActiveSig !== activeSig ||
      rig.lastChordBassKey !== chordBassKey || rig.lastUpcomingSig !== upcomingSig ||
      rig.lastSettingsSig !== settingsSig || rig.lastBadgeKeySig !== keySigStr;
    rig.inputsChanged = inputsChanged;

    if (
      rig.lastActiveSig !== activeSig || rig.lastChordBassKey !== chordBassKey ||
      rig.lastBadgeMode !== badgeMode || rig.lastBadgeKeySig !== keySigStr || rig.lastMuted !== isMutedByPractice
    ) {
      rig.lastChordBassKey = chordBassKey;
      rig.chordBadge = null;
      if (badgeMode !== 'finger' && badgeMode !== 'none' && activeNotes.length >= 3) {
        let handMin = Infinity;
        for (const n of activeNotes) if (n.midi < handMin) handMin = n.midi;
        const lookupMap = settings.handMode === 'both' ? this.chordLookup?.byNoteId : this.chordLookup?.singleHandByNoteId;
        let symbol: string | null = null;
        if (lookupMap && (twoHandBassMidi === undefined || twoHandBassMidi >= handMin)) {
          const g = lookupMap.get(activeNotes[0].id);
          if (g && activeNotes.every((n) => g.memberIds.has(n.id))) symbol = g.symbol;
        }
        if (!symbol) {
          this.tmpChordMidis.length = 0;
          for (const n of activeNotes) this.tmpChordMidis.push(n.midi);
          symbol = detectChordSymbol(this.tmpChordMidis, keySignature, twoHandBassMidi);
        }
        if (!symbol && settings.handMode === 'both') {
          this.tmpChordMidis.length = 0;
          for (const n of this.resolvedLeftNotes) this.tmpChordMidis.push(n.midi);
          for (const n of this.resolvedRightNotes) this.tmpChordMidis.push(n.midi);
          symbol = detectChordSymbol(this.tmpChordMidis, keySignature, twoHandBassMidi);
        }
        if (symbol) {
          rig.chordBadge = this.overlays.getOrCreateBadgeTexture(rig.hand, symbol);
          rig.chordCenterX = getSongMidiBounds(activeNotes).centerX;
        }
      }
    }

    const syncCache = () => {
      if (rig.lastBadgeMode !== badgeMode || rig.lastBadgeKeySig !== keySigStr) {
        rig.lastBadgeMidi.fill(-1); rig.lastBadgeFinger.fill(-1); rig.lastBadgeLabel.fill('');
        rig.lastBadgeMode = badgeMode; rig.lastBadgeKeySig = keySigStr;
      }
      rig.lastBeat = snapshot.currentBeat; rig.lastIsPlaying = snapshot.isPlaying;
      rig.lastMuted = isMutedByPractice; rig.lastActiveSig = activeSig;
      rig.lastUpcomingSig = upcomingSig; rig.lastSettingsSig = settingsSig;
    };

    if (!settings.showHands) {
      rig.hasActive = activeNotes.length > 0; rig.hasCrossover = false;
      if (!snapshot.isPlaying && rig.lastSettled && !inputsChanged) return false;
      syncCache();
      rig.palmGroup.visible = false;
      rig.root.visible = !isMutedByPractice && badgeMode !== 'none';
      if (!rig.root.visible) { this.overlays.clearRigOverlays(rig); rig.lastSettled = true; return false; }
      rig.lastSettled = !snapshot.isPlaying && !this.overlays.updateHiddenHandBadges(rig, dt, snapshot, keyboard, badgeMode, keySignature, keySigStr);
      return false;
    }

    const prevBeat = rig.lastBeat;
    const songChanged = rig.prevDisplaySong !== this.plannedSong;
    const beatJump = !Number.isFinite(prevBeat) || Math.abs(snapshot.currentBeat - prevBeat) > 1.25 || snapshot.currentBeat < prevBeat - 0.05;
    if (rig.hand === 'left') { this.leftBeatJump = beatJump; this.leftSongChanged = songChanged; }
    else { this.rightBeatJump = beatJump; this.rightSongChanged = songChanged; }
    rig.prevDisplaySong = this.plannedSong;
    rig.prevDisplayBeat = snapshot.currentBeat;
    syncCache();

    const next = rig.poses[rig.poseIndex + 1];
    const hasActive = activeNotes.length > 0;
    rig.hasActive = hasActive;
    rig.nextBeatDist = next ? next.beat - snapshot.currentBeat : Infinity;
    rig.idleYieldParkX = null;
    rig.hasCrossover = activeNotes.some((n) => n.isCrossover);

    let maxVel = 0, maxOnsetVel = -1, onsetStartBeat = snapshot.currentBeat, activeXSum = 0;
    for (const n of activeNotes) {
      activeXSum += getCachedKeySpec(n.midi).x;
      const nv = settings.showDynamics ? normalizeVelocity(n.velocity) : 0.72;
      if (nv > maxVel) maxVel = nv;
      if (!rig.prevActiveIds.includes(n.id) && nv > maxOnsetVel) { maxOnsetVel = nv; onsetStartBeat = n.startBeat; }
    }
    rig.prevActiveIds.length = 0;
    for (const n of activeNotes) rig.prevActiveIds.push(n.id);

    const prevTraj = rig.hand === 'left' ? this.leftTrajState : this.rightTrajState;
    const traj = this.trajectoryPlan
      ? this.trajectoryPlanner.sample(
          this.trajectoryPlan, rig.hand, snapshot.currentBeat, snapshot.isPlaying, dt,
          songChanged || isMutedByPractice || (snapshot.isPlaying && beatJump) ? undefined : prevTraj,
          settings.showDynamics,
        )
      : undefined;
    if (rig.hand === 'left') this.leftTrajState = traj; else this.rightTrajState = traj;

    rig.activeMeanX = hasActive ? activeXSum / activeNotes.length : traj?.x ?? rig.smoothPalmCenter.x;
    rig.targetWeight = maxVel;
    rig.showDynamics = settings.showDynamics;

    if (!snapshot.isPlaying || songChanged || beatJump || isMutedByPractice || !settings.showDynamics) {
      rig.onsetDipAge = -1; rig.onsetDipTau = 0.032;
      rig.onsetDipAmpY = rig.onsetDipAmpPitch = rig.onsetPulseCarryY = rig.onsetPulseCarryPitch = rig.onsetPulseY = rig.onsetPulsePitch = 0;
      if (rig.hand === 'left') this.leftOnsetBeat = Number.NaN; else this.rightOnsetBeat = Number.NaN;
    } else {
      if (maxOnsetVel >= 0) {
        const dOnset = mapDynamicIntensity(maxOnsetVel);
        rig.onsetPulseCarryY = rig.onsetPulseY; rig.onsetPulseCarryPitch = rig.onsetPulsePitch;
        rig.onsetDipAge = 0; rig.onsetDipTau = THREE.MathUtils.lerp(0.024, 0.015, dOnset);
        rig.onsetDipAmpY = THREE.MathUtils.lerp(0.004, 0.052, dOnset);
        rig.onsetDipAmpPitch = THREE.MathUtils.lerp(0.005, 0.048, dOnset);
        if (rig.hand === 'left') this.leftOnsetBeat = onsetStartBeat; else this.rightOnsetBeat = onsetStartBeat;
      }
      const tracked = rig.hand === 'left' ? this.leftOnsetBeat : this.rightOnsetBeat;
      if (Number.isFinite(tracked) && rig.onsetDipTau > 0) {
        const ageSec = Math.max(0, (snapshot.currentBeat - tracked) * (60 / Math.max(20, snapshot.effectiveBpm || 120)));
        rig.onsetDipAge = ageSec;
        const u = ageSec / rig.onsetDipTau;
        if (u > 10) {
          rig.onsetDipAge = -1; rig.onsetPulseY = rig.onsetPulsePitch = 0;
          if (rig.hand === 'left') this.leftOnsetBeat = Number.NaN; else this.rightOnsetBeat = Number.NaN;
        } else {
          const env = u * Math.exp(1 - u);
          rig.onsetPulseY = Math.min(0.052, rig.onsetDipAmpY * env);
          rig.onsetPulsePitch = Math.min(0.048, rig.onsetDipAmpPitch * env);
        }
      }
    }

    rig.targetRest = rig.restFactor = isMutedByPractice ? 1 : hasActive ? 0 : THREE.MathUtils.smoothstep(rig.nextBeatDist, 0.55, 2.6);
    rig.idleYield = isMutedByPractice || traj?.regime === 'IDLE_PARK' ? 1 : 0;

    if (traj) {
      rig.plannedX = rig.targetPalmX = traj.x; rig.targetPalmY = traj.y; rig.targetPalmZ = traj.z;
      rig.targetPalmSpreadX = rig.currentPalmSpreadX = rig.smoothPalmSpreadX = traj.spreadX;
      rig.targetYaw = rig.currentYaw = rig.smoothYaw = traj.yaw;
      rig.targetPitch = rig.currentPitch = traj.pitch;
      rig.targetRoll = rig.currentRoll = traj.roll;
      rig.weightImpulse = Number.isFinite(traj.weightImpulse) ? traj.weightImpulse : 0;
      rig.reattackPalmLiftY = rig.collisionX = 0;
      rig.palmCenter.set(traj.x, traj.y, traj.z);
      rig.smoothPalmCenter.copy(rig.palmCenter);
      rig.displayPalmY = traj.y;
      rig.displayPalmInit = true;
    }
    return true;
  }

  public applyTwoHandCollisionAvoidance(
    left: HandRig, right: HandRig, isPlaying = false, currentBeat = 0, effectiveBpm = 120,
  ): void {
    if (this.isHandsTrueCrossing(left, right)) {
      const upper = right.hasCrossover && !left.hasCrossover ? right : left;
      const lower = upper === right ? left : right;
      upper.targetPalmY += CROSSING_LIFT_Y;
      upper.targetPalmZ += CROSSING_UPPER_SHIFT_Z;
      lower.targetPalmZ += CROSSING_LOWER_SHIFT_Z;
      left.targetYaw = right.targetYaw = 0;
      return;
    }

    const rawL = left.targetPalmX, rawR = right.targetPalmX;
    let lInner = rawL + (left.hasActive ? 0.80 : 0.74) * left.targetPalmSpreadX;
    for (const n of left.activeNotes) lInner = Math.max(lInner, getCachedKeySpec(n.midi).x + 0.14);
    let rInner = rawR - (right.hasActive ? 0.80 : 0.74) * right.targetPalmSpreadX;
    for (const n of right.activeNotes) rInner = Math.min(rInner, getCachedKeySpec(n.midi).x - 0.14);

    const gap = rawR - rawL;
    const lPhr = left.hasActive || (isPlaying && left.idleYield < 0.25);
    const rPhr = right.hasActive || (isPlaying && right.idleYield < 0.25);
    const rightYields = (left.hasActive && !right.hasActive) || (!right.hasActive && right.idleYield >= 0.25 && lPhr);
    const leftYields = !rightYields && ((right.hasActive && !left.hasActive) || (!left.hasActive && left.idleYield >= 0.25 && rPhr));
    const singleIdle = leftYields || rightYields;
    const bothIdle = !left.hasActive && !right.hasActive && !singleIdle;
    const yw = singleIdle ? (rightYields ? right.idleYield : left.idleYield) : bothIdle ? Math.min(left.idleYield, right.idleYield) : 0;
    const minSepX = singleIdle
      ? THREE.MathUtils.lerp(MIN_PALM_SEPARATION_X, IDLE_YIELD_PALM_SEPARATION_X, yw)
      : bothIdle ? THREE.MathUtils.lerp(MIN_PALM_SEPARATION_X, BOTH_IDLE_PALM_SEPARATION_X, yw) : MIN_PALM_SEPARATION_X;
    const innerPad = singleIdle ? (!isPlaying ? 0.44 : THREE.MathUtils.lerp(0.34, 0.36, yw))
      : bothIdle ? THREE.MathUtils.lerp(0.28, 0.32, yw) : gap < WHITE_KEY_PITCH * 6.0 ? 0.36 : 0.28;
    const innerOverlap = lInner - rInner + innerPad;
    const deficit = Math.max(minSepX - gap, innerOverlap);

    const parkBlend = (rig: HandRig, rawX: number, parkX: number) =>
      THREE.MathUtils.smoothstep(rig.nextBeatDist, 0.12, Math.min(1.2, 0.45 + Math.abs(rawX - parkX) * 0.35));
    const idleYaw = (push: number, dir: 1 | -1) =>
      push > 0.08 ? dir * Math.min(0.10, ((push - 0.08) / (WHITE_KEY_PITCH * 2.8)) * 0.10) : 0;
    const maxNextPush = (rig: HandRig, baseX: number, def: number) => {
      const nxt = rig.poses?.[rig.poseIndex + 1];
      return isPlaying && nxt && nxt.notes.length > 0 && rig.idleYield < 0.999 ? getMaxOutwardPushForNotes(rig, nxt.notes, baseX) : def;
    };

    if (singleIdle) {
      const yRig = rightYields ? right : left, aRig = rightYields ? left : right;
      const dir: 1 | -1 = rightYields ? 1 : -1;
      const rawX = rightYields ? rawR : rawL;
      const nextPose = yRig.poses?.[yRig.poseIndex + 1];
      if (aRig.hasActive && isPlaying && (yRig.idleYield < 0.25 || (!!nextPose && nextPose.beat - currentBeat < 0.35)) && (aRig.holdDurationSec ?? 0) > 0.08) {
        aRig.targetPalmX = aRig.plannedX + (aRig.collisionX ?? 0);
        aRig.targetYaw = aRig.smoothYaw ?? 0;
      }
      const effDef = deficit > 0 ? THREE.MathUtils.lerp(Math.min(deficit, maxNextPush(yRig, rawX, deficit)), deficit, isPlaying ? yRig.idleYield : 1) : 0;
      const pushed = effDef > 0 ? rawX + dir * effDef : rawX;
      if (isPlaying && yRig.idleYield > 0.25) {
        if (effDef > 0) yRig.idleYieldParkX = yRig.idleYieldParkX === null ? pushed : dir === 1 ? Math.max(yRig.idleYieldParkX, pushed) : Math.min(yRig.idleYieldParkX, pushed);
        else if (yRig.idleYieldParkX !== null && (rawX - yRig.idleYieldParkX) * dir > 0) yRig.idleYieldParkX = rawX;
      }
      yRig.targetPalmX = isPlaying && yRig.idleYieldParkX !== null
        ? THREE.MathUtils.lerp(pushed, dir === 1 ? Math.max(pushed, yRig.idleYieldParkX) : Math.min(pushed, yRig.idleYieldParkX), parkBlend(yRig, rawX, yRig.idleYieldParkX))
        : pushed;
      const push = Math.max(0, (yRig.targetPalmX - rawX) * dir);
      const actYaw = dir * Math.min(MAX_COLLISION_YAW_RAD, (push / (WHITE_KEY_PITCH * 2.2)) * 0.24);
      yRig.targetYaw = THREE.MathUtils.lerp(actYaw, idleYaw(push, dir), isPlaying ? yRig.idleYield : 1);
      return;
    }

    if (bothIdle) {
      let tL = isPlaying && left.idleYieldParkX !== null ? THREE.MathUtils.lerp(rawL, Math.min(rawL, left.idleYieldParkX), parkBlend(left, rawL, left.idleYieldParkX)) : rawL;
      let tR = isPlaying && right.idleYieldParkX !== null ? THREE.MathUtils.lerp(rawR, Math.max(rawR, right.idleYieldParkX), parkBlend(right, rawR, right.idleYieldParkX)) : rawR;
      const bothDef = Math.max(minSepX - (tR - tL), lInner + (tL - rawL) - (rInner + (tR - rawR)) + innerPad);
      if (bothDef > 0) {
        const half = bothDef * 0.5;
        tL -= THREE.MathUtils.lerp(Math.min(half, maxNextPush(left, tL, half)), half, isPlaying ? left.idleYield : 1);
        tR += THREE.MathUtils.lerp(Math.min(half, maxNextPush(right, tR, half)), half, isPlaying ? right.idleYield : 1);
      }
      left.targetPalmX = tL; right.targetPalmX = tR;
      left.targetYaw = idleYaw(Math.max(0, rawL - tL), -1);
      right.targetYaw = idleYaw(Math.max(0, tR - rawR), 1);
      return;
    }

    if (gap >= minSepX && innerOverlap <= 0) return;

    const lHold = left.holdDurationSec ?? 0, rHold = right.holdDurationSec ?? 0;
    const lPlanted = isPlaying && lHold > 0.08 && rHold <= 0.08;
    const rPlanted = isPlaying && rHold > 0.08 && lHold <= 0.08;
    const maxL = getMaxOutwardPushForRig(left, rawL, isPlaying, currentBeat, effectiveBpm);
    const maxR = getMaxOutwardPushForRig(right, rawR, isPlaying, currentBeat, effectiveBpm);
    let pushL = 0, pushR = 0;
    if (lPlanted) { pushR = Math.min(deficit, maxR); pushL = Math.min(Math.max(0, deficit - pushR), maxL); }
    else if (rPlanted) { pushL = Math.min(deficit, maxL); pushR = Math.min(Math.max(0, deficit - pushL), maxR); }
    else {
      pushL = Math.min(deficit * 0.5, maxL); pushR = Math.min(deficit * 0.5, maxR);
      const rem = deficit - pushL - pushR;
      if (rem > 0) { if (pushL < maxL) pushL = Math.min(maxL, pushL + rem); else if (pushR < maxR) pushR = Math.min(maxR, pushR + rem); }
    }
    left.targetPalmX -= pushL; right.targetPalmX += pushR;
    left.targetYaw = -Math.min(MAX_COLLISION_YAW_RAD, (pushL / (WHITE_KEY_PITCH * 2.2)) * 0.24);
    right.targetYaw = Math.min(MAX_COLLISION_YAW_RAD, (pushR / (WHITE_KEY_PITCH * 2.2)) * 0.24);

    const remGap = right.targetPalmX - left.targetPalmX;
    if (remGap < minSepX) {
      const zStag = 1 - THREE.MathUtils.smoothstep(Math.abs(right.targetPalmZ - left.targetPalmZ), 0.24, 0.56);
      const missK = (minSepX - remGap) / WHITE_KEY_PITCH;
      const tightT = THREE.MathUtils.smoothstep(missK, 0, 4.8) * zStag;
      const arch = THREE.MathUtils.smoothstep(missK, 1.8, 4.6) * zStag;
      if (tightT > 1e-4 || arch > 1e-4) {
        const upper = lPlanted ? right : rPlanted ? left : left.targetPalmZ < right.targetPalmZ - 0.04 ? left : right;
        const lower = upper === left ? right : left;
        upper.targetPalmY += tightT * 0.04 + arch * 0.21;
        upper.targetPalmZ -= tightT * 0.03 + arch * 0.12;
        if (!lower.activeNotes.some((n) => n.finger === 1 && !getCachedKeySpec(n.midi).isBlack) && !lPlanted && !rPlanted) lower.targetPalmZ += tightT * 0.04;
      }
    }
  }

  private liftTipToSurface(
    rig: HandRig, finger: FingerNumber, tipLocal: THREE.Vector3, scaleX: number, invScaleX: number,
    fX: number, fZ: number, extraMargin: number,
  ): void {
    this.localToWorld(rig, tipLocal, scaleX, this.tmpClearWorld);
    const sY = getKeySurfaceHeightAt(this.tmpClearWorld.x, this.tmpClearWorld.z, FINGER_FOOTPRINT_RX[finger], FINGER_FOOTPRINT_RZ[finger], fX, fZ);
    if (sY > 0 && this.tmpClearWorld.y < sY + FINGER_TIP_SKIN_RADIUS[finger] + extraMargin) {
      this.tmpClearWorld.y = sY + FINGER_TIP_SKIN_RADIUS[finger] + extraMargin;
      this.worldToLocal(rig, this.tmpClearWorld, invScaleX, tipLocal);
    }
  }

  private liftIdleTipLocalAboveKeys(
    rig: HandRig, finger: FingerNumber, tipLocal: THREE.Vector3, scaleX: number, invScaleX: number,
    hoverMargin: number, featherScale = 1, isReattack = false, allowStraightRescue = false,
  ): void {
    const fX = isReattack ? 0 : IDLE_FEATHER_X * featherScale;
    const fZ = isReattack ? 0 : IDLE_FEATHER_Z * featherScale;
    const extraMargin = isReattack ? 0.006 : hoverMargin;
    this.liftTipToSurface(rig, finger, tipLocal, scaleX, invScaleX, fX, fZ, extraMargin);

    const chain = rig.chains[finger - 1];
    if (!chain || chain.isThumb || isReattack || allowStraightRescue) return;
    const j0 = chain.restPosAligned[0];
    const totalL = chain.lengths[0] + chain.lengths[1] + chain.lengths[2];
    this.localToWorld(rig, j0, scaleX, this.tmpClearWorld);
    const availDz = Math.max(0.01, (this.tmpClearWorld.z - (KEY_BACK_Z + 0.04)) * INV_HAND_SCALE);
    const dx = tipLocal.x - j0.x, dz = tipLocal.z - j0.z;
    let dy = tipLocal.y - j0.y, zAdjusted = false;
    const minFloor = chain.minReachable * 1.006;
    const baseMin = totalL * (dy > 0.014 ? 0.870 : 0.848);
    const rawBackMax = Math.max(minFloor, Math.hypot(dx, dy, availDz));
    if (rawBackMax < baseMin) {
      const deepT = THREE.MathUtils.smoothstep(0.835 - rawBackMax / totalL, 0, 0.080);
      const minY = j0.y + THREE.MathUtils.lerp(-0.008, 0.0065, deepT);
      if (deepT > 0 && tipLocal.y < minY) { tipLocal.y = minY; dy = tipLocal.y - j0.y; zAdjusted = true; }
    }
    const backMax = zAdjusted ? Math.max(minFloor, Math.hypot(dx, dy, availDz)) : rawBackMax;
    const minArch = Math.min(baseMin, backMax), maxArch = Math.min(totalL * 0.885, backMax);
    const dist = Math.hypot(dx, dy, dz);
    if (dist < minArch || dist > maxArch) {
      const targetD = dist < minArch ? minArch : Math.min(totalL * 0.878, maxArch);
      const remSq = targetD * targetD - dx * dx - dy * dy;
      if (remSq > 0.00048) {
        const wantZ = j0.z - Math.sqrt(remSq);
        tipLocal.z = dist < minArch ? Math.min(tipLocal.z, wantZ) : Math.max(tipLocal.z, wantZ);
        zAdjusted = true;
      }
    }
    if (zAdjusted) this.liftTipToSurface(rig, finger, tipLocal, scaleX, invScaleX, fX, fZ, extraMargin);
  }

  private queryDeficits(
    f: FingerNumber, tW: THREE.Vector3, j2W: THREE.Vector3, j1W: THREE.Vector3,
    tipM: number, jM: number, fX: number, fZ: number,
  ) {
    const rX = FINGER_FOOTPRINT_RX[f], rZ = FINGER_FOOTPRINT_RZ[f];
    const sT = clearanceHeight(tW, rX, rZ, fX, fZ);
    const s2 = clearanceHeight(j2W, rX, rZ * 0.75, fX, fZ);
    const s1 = clearanceHeight(j1W, rX, rZ * 0.75, fX, fZ);
    const out = this.tmpDeficits;
    out.sT = sT;
    out.dT = sT > 0 ? sT + FINGER_TIP_SKIN_RADIUS[f] + tipM - tW.y : 0;
    out.d2 = s2 > 0 ? s2 + FINGER_J2_SKIN_RADIUS[f] + jM - j2W.y : 0;
    out.d1 = s1 > 0 ? s1 + FINGER_J1_SKIN_RADIUS[f] + jM - j1W.y : 0;
    return out;
  }

  private applyIdleFingerClearance(
    rig: HandRig, chain: FingerChain, desiredPhi: number, scaleX: number, invScaleX: number,
    hoverMargin: number, maxSplayOverride?: number, featherScale = 1, allowStraightRescue = false,
  ): void {
    const f = chain.finger;
    const j0 = chain.restPosAligned[0];
    const totalL = chain.lengths[0] + chain.lengths[1] + chain.lengths[2];
    this.localToWorld(rig, j0, scaleX, this.tmpClearWorld);
    const availDzLocal = Math.max(0.01, (this.tmpClearWorld.z - (KEY_BACK_Z + 0.04)) * INV_HAND_SCALE);

    const relaxOverCurled = (reachFactor: number, phiTry: number, splayTry?: number): boolean => {
      const dxR = this.tmpSolvedTipLocal.x - j0.x, dyR = this.tmpSolvedTipLocal.y - j0.y;
      const remZSqR = (totalL * reachFactor) ** 2 - dxR * dxR - dyR * dyR;
      if (remZSqR <= 0.0004) return false;
      const wantDzR = Math.sqrt(remZSqR);
      if (wantDzR > availDzLocal) {
        this.tmpSolvedTipLocal.y = Math.max(this.tmpSolvedTipLocal.y, j0.y + 0.0065);
        if (phiTry === desiredPhi) this.tmpSolvedTipLocal.z = Math.min(this.tmpSolvedTipLocal.z, j0.z - Math.max(chain.minReachable * 0.96, availDzLocal));
      } else {
        this.tmpSolvedTipLocal.z = Math.min(this.tmpSolvedTipLocal.z, j0.z - wantDzR);
      }
      this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, phiTry, splayTry);
      return true;
    };

    const clampHorizReach = (maxDist: number, dx: number, dy: number, dz: number, horiz: number) => {
      const allowH = Math.sqrt(Math.max(0.0004, maxDist * maxDist - dy * dy));
      if (horiz <= allowH) return;
      const remZSq = allowH * allowH - dx * dx;
      if (remZSq > 0.0004) this.tmpSolvedTipLocal.z = j0.z - Math.sqrt(remZSq);
      else { const k = allowH / horiz; this.tmpSolvedTipLocal.x = j0.x + dx * k; this.tmpSolvedTipLocal.z = j0.z + dz * k; }
    };

    if (!chain.isActive && !chain.isThumb && chain.lastPipBendDeg > 56 && chain.lastTheta2Deg < -61) {
      this.tmpSolvedTipLocal.copy(chain.solvedTipAligned);
      relaxOverCurled(0.872, desiredPhi, maxSplayOverride);
    }

    const fX = IDLE_FEATHER_X * featherScale, fZ = IDLE_FEATHER_Z * featherScale;
    for (let pass = 0; pass < 6; pass++) {
      this.localToWorld(rig, this.tmpTip, scaleX, this.tmpTipWorld);
      this.localToWorld(rig, this.tmpJ2, scaleX, this.tmpJ2World);
      this.localToWorld(rig, this.tmpJ1, scaleX, this.tmpJ1World);
      const { sT, dT, d2, d1 } = this.queryDeficits(f, this.tmpTipWorld, this.tmpJ2World, this.tmpJ1World, hoverMargin, IDLE_JOINT_MARGIN, fX, fZ);
      const lift = Math.max(0, dT, d2 * 1.35, d1 * 1.8);
      if (lift <= 1e-4) break;

      this.tmpTipWorld.y += lift + 0.008 * THREE.MathUtils.smoothstep(lift, 0, 0.015);
      const needBlackLift = sT > WHITE_KEY_TOP_Y + 0.05 && dT > 0.003;
      const useSplay = needBlackLift || (pass >= 2 && lift > 0.004) ? Math.max(maxSplayOverride ?? 0, ACTIVE_MAX_SPLAY_RAD[f]) : maxSplayOverride;
      if (needBlackLift && pass >= 2) this.tmpTipWorld.x = THREE.MathUtils.lerp(this.tmpTipWorld.x, rig.palmCenter.x + j0.x * scaleX, 0.14);
      if (chain.isThumb && needBlackLift && pass >= 1) {
        const dyW = this.tmpTipWorld.y - (rig.palmCenter.y + j0.y * HAND_SCALE);
        const dxW = this.tmpTipWorld.x - (rig.palmCenter.x + j0.x * scaleX);
        const minZSpan = dyW < 0 ? Math.sqrt(Math.max(0.09, (chain.minReachable * HAND_SCALE * 1.02) ** 2 - dyW * dyW - dxW * dxW)) : 0.25;
        const frontZ = Math.min(rig.palmCenter.z + j0.z * HAND_SCALE - minZSpan, KEY_FRONT_Z - 0.08, Math.max(this.tmpTipWorld.z + 0.14, KEY_BACK_Z + BLACK_KEY_DEPTH + 0.12));
        if (frontZ > this.tmpTipWorld.z) this.tmpTipWorld.z = THREE.MathUtils.lerp(this.tmpTipWorld.z, frontZ, pass >= 2 ? 0.85 : 0.45);
      }
      this.worldToLocal(rig, this.tmpTipWorld, invScaleX, this.tmpSolvedTipLocal);

      const dx = this.tmpSolvedTipLocal.x - j0.x, dy = this.tmpSolvedTipLocal.y - j0.y, dz = this.tmpSolvedTipLocal.z - j0.z;
      const dist = Math.hypot(dx, dy, dz), horiz = Math.hypot(dx, dz);
      if (!chain.isThumb && !allowStraightRescue) {
        const archT = THREE.MathUtils.smoothstep(chain.lastTheta0Deg, 32, 41);
        const backMax = Math.max(chain.minReachable * 1.006, Math.hypot(dx, dy, availDzLocal));
        const minArch = Math.min(totalL * THREE.MathUtils.lerp(0.852, 0.880, archT), backMax);
        const maxArch = Math.min(totalL * 0.888, backMax);
        if ((archT > 0 || lift > 0.015) && dist < minArch) {
          const remSq = minArch * minArch - dx * dx - dy * dy;
          if (remSq > 0.00048) this.tmpSolvedTipLocal.z = Math.min(this.tmpSolvedTipLocal.z, j0.z - Math.sqrt(remSq));
        } else if (dist > maxArch && horiz > 1e-4) {
          clampHorizReach(Math.min(totalL * 0.882, backMax), dx, dy, dz, horiz);
        }
      } else if (dist > totalL * 0.97 && horiz > 1e-4) {
        clampHorizReach(totalL * 0.96, dx, dy, dz, horiz);
      }
      this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, desiredPhi, useSplay);
    }

    this.cacheChainWorldJoints(rig, chain, scaleX);
    if (chain.isActive) return;

    for (let sp = 0; sp < 5; sp++) {
      const { sT, dT, d2, d1 } = this.queryDeficits(f, chain.lastTipWorld, chain.lastJ2World, chain.lastJ1World, 0.006, 0.006, 0, 0);
      const needLift = Math.max(0, dT, d2 * 1.45, d1 * 2.0);
      if (needLift <= 1e-4) break;
      this.tmpTipWorld.copy(chain.lastTipWorld);
      this.tmpTipWorld.y += needLift + 0.012 + sp * 0.008;
      if (sp >= 2 && (d2 > 0 || d1 > 0 || (sT > WHITE_KEY_TOP_Y + 0.05 && dT > 0))) {
        this.tmpTipWorld.x = THREE.MathUtils.lerp(this.tmpTipWorld.x, chain.lastJ0World.x, 0.22);
      }
      this.worldToLocal(rig, this.tmpTipWorld, invScaleX, this.tmpSolvedTipLocal);
      if (sp >= 2 && (d1 > 0 || d2 > 0)) this.tmpSolvedTipLocal.y = Math.max(this.tmpSolvedTipLocal.y, j0.y + 0.014 + (sp - 2) * 0.016);
      const dx = this.tmpSolvedTipLocal.x - j0.x, dz = this.tmpSolvedTipLocal.z - j0.z;
      let dy = this.tmpSolvedTipLocal.y - j0.y;
      const dist = Math.hypot(dx, dy, dz);
      const keepCurved = !chain.isThumb && !allowStraightRescue && sp < 3;
      const targetReach = totalL * (keepCurved ? 0.875 : 0.92);
      if (dist < Math.max(chain.minReachable + 0.004, totalL * (keepCurved ? 0.84 : 0.78)) || dist > totalL * (keepCurved ? 0.892 : 0.955)) {
        if (Math.abs(dy) > targetReach * 0.85) { dy = Math.sign(dy) * targetReach * 0.85; this.tmpSolvedTipLocal.y = j0.y + dy; }
        const remZSq = targetReach * targetReach - dx * dx - dy * dy;
        if (remZSq > 0.0004) this.tmpSolvedTipLocal.z = j0.z - Math.sqrt(remZSq);
        else if (dist > 1e-4) { const s = targetReach / dist; this.tmpSolvedTipLocal.set(j0.x + dx * s, j0.y + Math.max(dy, dy * s), j0.z + dz * s); }
      }
      const phiTry = sp >= 3 ? Math.min(desiredPhi, 6) : sp >= 2 ? Math.min(desiredPhi, 14) : sp >= 1 ? Math.min(desiredPhi, 24) : desiredPhi;
      this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, phiTry, ACTIVE_MAX_SPLAY_RAD[f]);
      this.cacheChainWorldJoints(rig, chain, scaleX);
    }

    if (!chain.isThumb && chain.lastPipBendDeg > 57.5 && chain.lastTheta2Deg < -63.5) {
      const svX = chain.solvedTipAligned.x, svY = chain.solvedTipAligned.y, svZ = chain.solvedTipAligned.z;
      this.tmpSolvedTipLocal.set(svX, svY, svZ);
      if (relaxOverCurled(0.875, Math.min(desiredPhi, 26), maxSplayOverride ?? ACTIVE_MAX_SPLAY_RAD[f])) {
        this.cacheChainWorldJoints(rig, chain, scaleX);
        const { dT, d2, d1 } = this.queryDeficits(f, chain.lastTipWorld, chain.lastJ2World, chain.lastJ1World, 0.002, 0.002, 0, 0);
        if (dT > 0 || d2 > 0 || d1 > 0) {
          this.tmpSolvedTipLocal.set(svX, svY, svZ);
          this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, desiredPhi, maxSplayOverride ?? ACTIVE_MAX_SPLAY_RAD[f]);
          this.cacheChainWorldJoints(rig, chain, scaleX);
        }
      }
    }
  }

  private refineActivePalmForSplayCones(rig: HandRig, notesOverride?: readonly NoteEvent[]): void {
    if (!rig.loaded || rig.chains.length < 5) return;
    let notes: readonly NoteEvent[] = notesOverride ?? rig.activeNotes;
    const traj = rig.hand === 'left' ? this.leftTrajState : this.rightTrajState;
    if (notes.length === 0 && rig.lastIsPlaying && traj?.regime === 'SAME_KEY_REATTACK' && rig.poses.length > 0) {
      const up = rig.poses[rig.poseIndex + 1], cur = rig.poses[rig.poseIndex];
      const shares = !!up && !!cur && up.notes.some((un) => cur.notes.some((cn) => cn.midi === un.midi));
      const rp = up && up.notes.length > 0 && up.beat - rig.lastBeat <= 2.0 && (!cur || cur.notes.length === 0 || shares) ? up : cur?.notes.length ? cur : null;
      if (rp) notes = rp.notes;
    }
    if (notes.length === 0) return;

    const hasNonDeepThumbWhite = notes.some((n) => n.finger === 1 && !getCachedKeySpec(n.midi).isBlack && !isDeepThumbWhitePitchClass(n.midi));
    const clampZ = () => {
      const r = this.computePalmZRange(rig, true, notes);
      if (hasNonDeepThumbWhite && r.minZ <= r.maxZ && rig.palmCenter.z < r.minZ) { rig.palmCenter.z = r.minZ; return true; }
      if (rig.palmCenter.z > r.maxZ) { rig.palmCenter.z = r.maxZ; return true; }
      return false;
    };
    clampZ();

    const desiredX = rig.palmCenter.x;
    const searched = this.searchActiveSplayCone(rig, desiredX, rig.currentYaw, rig.currentPalmSpreadX, rig.palmCenter.z, rig.palmCenter.y, notes, 0, traj?.regime !== 'SAME_KEY_REATTACK');
    rig.currentPalmSpreadX = searched.spread; rig.currentYaw = searched.yaw;
    const cone = searched.cone;
    rig.palmCenter.x = cone.loX <= cone.hiX ? THREE.MathUtils.clamp(desiredX, cone.loX, cone.hiX) : 0.5 * (cone.loX + cone.hiX);

    const hasF1 = notes.some((n) => n.finger === 1);
    const actF2 = notes.find((n) => n.finger === 2);
    if (!hasF1 && actF2) {
      const f2X = getCachedKeySpec(actF2.midi).x, maxD = WHITE_KEY_PITCH * 3.85;
      const over0 = (f2X - rig.palmCenter.x) * -rig.sign - maxD;
      if (over0 > 0) {
        const wantX = f2X + rig.sign * maxD;
        let bestX = rig.palmCenter.x, bestYaw = rig.currentYaw, bestSpr = rig.currentPalmSpreadX, bestOver = over0;
        const evalCand = (c: SplayConeBounds, cy: number, spr: number) => {
          if (c.loX > c.hiX) return;
          const cx = THREE.MathUtils.clamp(wantX, c.loX, c.hiX);
          const ov = Math.max(0, (f2X - cx) * -rig.sign - maxD);
          if (ov < bestOver - 1e-4 || (ov <= 1e-4 && bestOver <= 1e-4 && Math.abs(cx - rig.palmCenter.x) + Math.abs(cy - rig.currentYaw) * 0.25 < Math.abs(bestX - rig.palmCenter.x) + Math.abs(bestYaw - rig.currentYaw) * 0.25)) {
            bestOver = ov; bestX = cx; bestYaw = cy; bestSpr = spr;
          }
        };
        evalCand(cone, rig.currentYaw, rig.currentPalmSpreadX);
        if (bestOver > 1e-4) {
          for (let k = -12; k <= 12; k++) evalCand(this.computeSplayConeInterval(rig, MAX_PALM_SPREAD_X, k * 0.02, rig.palmCenter.z, rig.palmCenter.y, 0, notes), k * 0.02, MAX_PALM_SPREAD_X);
        }
        rig.palmCenter.x = bestX; rig.currentYaw = bestYaw; rig.currentPalmSpreadX = bestSpr;
      }
    }

    if (clampZ()) {
      const c2 = this.computeSplayConeInterval(rig, rig.currentPalmSpreadX, rig.currentYaw, rig.palmCenter.z, rig.palmCenter.y, 0, notes);
      rig.palmCenter.x = c2.loX <= c2.hiX ? THREE.MathUtils.clamp(rig.palmCenter.x, c2.loX, c2.hiX) : 0.5 * (c2.loX + c2.hiX);
    }
    const maxSafeY = this.computeMaxSafePalmY(rig, 0, notes);
    if (rig.palmCenter.y > maxSafeY) rig.palmCenter.y = maxSafeY;
  }

  private refineActiveWhiteKeyAlley(
    rig: HandRig, chain: FingerChain, scaleX: number, invScaleX: number, desiredPhi: number, allowApronJump = true,
  ): void {
    if (!chain.isActive || chain.lastIsBlack || chain.lastActiveMidi === null) return;
    const f = chain.finger, rX = SIDE_CLIP_RX[f], rZ = SIDE_CLIP_RZ[f], specX = chain.lastKeyX;
    const maxShiftX = WHITE_KEY_PITCH * 0.25;
    const targetX = chain.lastTipWorld.x, targetY = chain.lastStrikeY + ACTIVE_TIP_Y_PAD[f], targetZ = chain.lastTipWorld.z;

    const solveAt = (tx: number, tz: number) => {
      this.tmpVecB.set(tx, targetY, tz);
      this.worldToLocal(rig, this.tmpVecB, invScaleX, this.tmpSolvedTipLocal);
      this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, desiredPhi);
      this.cacheChainWorldJoints(rig, chain, scaleX);
      chain.lastKeyZ = chain.lastTipWorld.z;
    };

    const measureAll = (extraYTol = 0) => {
      const hitT = measureBlackKeySidePen(chain.lastTipWorld.x, chain.lastTipWorld.y, chain.lastTipWorld.z, rX, FINGER_TIP_SKIN_RADIUS[f] * 0.85, rZ, this.tmpSidePenT);
      const hit2 = measureBlackKeySidePen(chain.lastJ2World.x, chain.lastJ2World.y, chain.lastJ2World.z, rX, FINGER_J2_SKIN_RADIUS[f] * 0.85, rZ * 0.85, this.tmpSidePen2);
      const hit1 = measureBlackKeySidePen(chain.lastJ1World.x, chain.lastJ1World.y, chain.lastJ1World.z, rX * 1.1, FINGER_J1_SKIN_RADIUS[f] * 0.85, rZ * 0.85, this.tmpSidePen1);
      const yTol = Math.max(extraYTol, f === 1 && chain.lastTipWorld.z >= BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] ? 0.032 : 0.015);
      const valid = Math.abs(chain.lastTipWorld.x - specX) <= WHITE_KEY_PITCH * 0.27 && Math.abs(chain.lastTipWorld.y - targetY) <= yTol &&
        chain.lastTipWorld.z >= KEY_BACK_Z + 0.14 && chain.lastTipWorld.z <= KEY_FRONT_Z - 0.03;
      return { hitT, hit2, hit1, worstPen: valid ? Math.max(hitT.pen, hit2.pen, hit1.pen) : 9.9 };
    };

    let cur = measureAll();
    if (cur.worstPen <= 0.0114) return;
    let bestPen = cur.worstPen, bestX = targetX, bestZ = targetZ;

    const candZs: number[] = [];
    if (allowApronJump) {
      if (f === 1) candZs.push(BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.055, BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.14, BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.20);
      candZs.push(BLACK_KEY_FRONT_Z + rZ + 0.015, BLACK_KEY_FRONT_Z + rZ + 0.06, WHITE_APRON_MIN_Z + 0.05);
    }
    const maxFwdZ = allowApronJump ? KEY_FRONT_Z - 0.05 : BLACK_KEY_FRONT_Z + 0.04;
    for (const dz of [0, 0.06, 0.14, 0.22, 0.30, 0.38]) candZs.push(Math.min(maxFwdZ, targetZ + dz));
    for (const dz of [-0.03, -0.07, -0.12, -0.18, -0.25, -0.33]) candZs.push(Math.max(KEY_BACK_Z + 0.24, targetZ + dz));

    for (const zTry of candZs) {
      let xTry = targetX;
      solveAt(xTry, zTry);
      cur = measureAll();
      if (cur.worstPen < bestPen) { bestPen = cur.worstPen; bestX = xTry; bestZ = zTry; if (bestPen <= 0.0114) return; }
      if (cur.worstPen > 5.0) continue;
      for (let sub = 0; sub < 6; sub++) {
        const { hitT, hit2, hit1 } = cur;
        let errX = 0;
        if (hitT.hasBothWalls || hit2.hasBothWalls) {
          const alleyC = hitT.pen >= hit2.pen ? hitT.targetX : hit2.targetX;
          errX = hitT.pen > 0.0112 && hit2.pen > 0.0112 ? alleyC - 0.5 * (chain.lastTipWorld.x + chain.lastJ2World.x)
            : hit2.pen > hitT.pen ? alleyC - chain.lastJ2World.x : alleyC - chain.lastTipWorld.x;
          if (sub >= 2) errX *= 0.65;
        } else {
          const use2 = hit2.pen >= hitT.pen && hit2.pen >= hit1.pen;
          const useT = !use2 && hitT.pen >= hit1.pen;
          errX = (use2 ? hit2 : useT ? hitT : hit1).targetX - (use2 ? chain.lastJ2World.x : useT ? chain.lastTipWorld.x : chain.lastJ1World.x);
        }
        if (Math.abs(errX) < 1e-4) break;
        xTry = THREE.MathUtils.clamp(xTry + errX, specX - maxShiftX, specX + maxShiftX);
        solveAt(xTry, zTry);
        cur = measureAll();
        if (cur.worstPen < bestPen) { bestPen = cur.worstPen; bestX = xTry; bestZ = zTry; if (bestPen <= 0.0114) return; }
        if (cur.worstPen > 5.0) break;
      }
    }

    const sweepGrid = (zs: readonly number[], fracs: readonly number[], yTol: number) => {
      for (const z of zs) for (const fr of fracs) {
        const x = specX + fr * maxShiftX;
        solveAt(x, z); cur = measureAll(yTol);
        if (cur.worstPen < bestPen) { bestPen = cur.worstPen; bestX = x; bestZ = z; if (bestPen <= 0.0114) return true; }
      }
      return false;
    };
    if (bestPen > 0.0114 && sweepGrid(candZs, [0, 0.5, -0.5, 1, -1], 0)) return;
    if (bestPen > 0.0114 && allowApronJump && sweepGrid([
      BLACK_KEY_FRONT_Z + rZ + 0.015, BLACK_KEY_FRONT_Z + rZ + 0.045, BLACK_KEY_FRONT_Z + rZ + 0.075,
      BLACK_KEY_FRONT_Z + rZ + 0.11, WHITE_APRON_MIN_Z, WHITE_APRON_MIN_Z + 0.05,
      BLACK_KEY_FRONT_Z + rZ + 0.16, BLACK_KEY_FRONT_Z + rZ + 0.22,
    ], [0, 0.5, -0.5], 0.030)) return;
    if (bestPen > 5 || cur.worstPen > bestPen + 1e-5) solveAt(bestX, bestZ);
  }

  private resolveActiveActiveCapsuleHits(rig: HandRig, scaleX: number, invScaleX: number, desiredPhis: number[]): void {
    if (rig.activeNotes.length < 2) return;
    const evalAllActivePen = () => {
      let worst = 0, wI = -1, wJ = -1;
      for (let i = 0; i < 5; i++) if (rig.chains[i].isActive) {
        for (let j = i + 1; j < 5; j++) if (rig.chains[j].isActive) {
          const p = this.evalIntraPairPen(rig.chains[i], rig.chains[j], j === i + 1);
          if (p > worst) { worst = p; wI = i; wJ = j; }
        }
      }
      return { worst, wI, wJ };
    };
    if (evalAllActivePen().worst <= 0.0068) return;

    const isActiveValid = (ch: FingerChain, spec: { x: number; isBlack: boolean }, errLim: number) =>
      ch.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[ch.finger] - ch.lastStrikeY <= 0.032 &&
      Math.abs(ch.lastTipWorld.x - spec.x) <= WHITE_KEY_PITCH * errLim &&
      (spec.isBlack
        ? ch.lastTipWorld.z >= KEY_BACK_Z + 0.095 && ch.lastTipWorld.z <= KEY_BACK_Z + BLACK_KEY_DEPTH - 0.010
        : ch.lastTipWorld.z >= KEY_BACK_Z + 0.155 && ch.lastTipWorld.z <= KEY_FRONT_Z - 0.034 &&
          checkBlackKeySideClip(ch.lastTipWorld, ch.lastJ2World, ch.lastJ1World, ch.finger) <= 0.0114);

    const solveActiveAt = (ch: FingerChain, tx: number, tz: number, phiTry: number) => {
      if (ch.lastActiveMidi === null) return false;
      const spec = getCachedKeySpec(ch.lastActiveMidi);
      this.tmpVecB.set(tx, ch.lastStrikeY + ACTIVE_TIP_Y_PAD[ch.finger], tz);
      this.worldToLocal(rig, this.tmpVecB, invScaleX, this.tmpSolvedTipLocal);
      this.solveFingerChain(rig, ch, this.tmpSolvedTipLocal, phiTry);
      this.cacheChainWorldJoints(rig, ch, scaleX);
      ch.lastKeyZ = ch.lastTipWorld.z;
      return isActiveValid(ch, spec, 0.275);
    };

    const whiteMidZ = 0.5 * (KEY_FRONT_Z - 0.05 + WHITE_APRON_MIN_Z + 0.06), maxShift = WHITE_KEY_PITCH * 0.272;
    const buildCands = (spec: { x: number; isBlack: boolean }, pushSign: number, svX: number, svZ: number, svPhi: number): Array<[number, number, number]> => {
      const xs = spec.x + pushSign * maxShift;
      return spec.isBlack
        ? [[xs, KEY_BACK_Z + 0.105, 14], [xs, KEY_BACK_Z + 0.18, 18], [xs, KEY_BACK_Z + 0.28, 24], [xs, KEY_BACK_Z + BLACK_KEY_DEPTH - 0.04, 38], [xs, svZ, svPhi], [svX, svZ, svPhi]]
        : [[xs, KEY_FRONT_Z - 0.045, 56], [xs, whiteMidZ, 48], [xs, WHITE_APRON_MIN_Z + 0.18, 44], [xs, WHITE_APRON_MIN_Z + 0.06, 42], [xs, svZ, 20], [svX, svZ, svPhi]];
    };

    for (let i = 0; i < 5; i++) {
      const cA = rig.chains[i];
      if (!cA.isActive || cA.lastActiveMidi === null) continue;
      for (let j = i + 1; j < 5; j++) {
        const cB = rig.chains[j];
        if (!cB.isActive || cB.lastActiveMidi === null || this.evalIntraPairPen(cA, cB, j === i + 1) <= 0.0068) continue;
        const specA = getCachedKeySpec(cA.lastActiveMidi), specB = getCachedKeySpec(cB.lastActiveMidi);
        const dir = Math.abs(specB.x - specA.x) > 1e-4 ? Math.sign(specB.x - specA.x) : rig.sign;
        let bestPen = evalAllActivePen().worst;
        let bestA: [number, number, number] = [cA.lastTipWorld.x, cA.lastTipWorld.z, desiredPhis[i]];
        let bestB: [number, number, number] = [cB.lastTipWorld.x, cB.lastTipWorld.z, desiredPhis[j]];
        const candA = buildCands(specA, -dir, bestA[0], bestA[1], bestA[2]);
        const candB = buildCands(specB, dir, bestB[0], bestB[1], bestB[2]);
        pairSearch: for (const a of candA) {
          if (!solveActiveAt(cA, a[0], a[1], a[2])) continue;
          for (const b of candB) {
            if (!solveActiveAt(cB, b[0], b[1], b[2])) continue;
            const tp = evalAllActivePen().worst;
            if (tp < bestPen - 1e-4) { bestPen = tp; bestA = a; bestB = b; if (bestPen <= 0.006) break pairSearch; }
          }
        }
        solveActiveAt(cA, bestA[0], bestA[1], bestA[2]);
        solveActiveAt(cB, bestB[0], bestB[1], bestB[2]);
      }
    }

    const rem = evalAllActivePen();
    if (rem.worst <= 0.0068) return;
    const { wI: worstI, wJ: worstJ } = rem;
    const svPx = rig.palmCenter.x, svPy = rig.palmCenter.y, svPz = rig.palmCenter.z, svYaw = rig.currentYaw, svSpr = rig.currentPalmSpreadX;
    const svTips: Array<[number, number, number]> = rig.chains.map((ch, k) => [ch.lastTipWorld.x, ch.lastTipWorld.z, desiredPhis[k]]);
    const floorY = WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET;
    const { minZ, maxZ } = this.computePalmZRange(rig, true);
    let bestPen = rem.worst, bestCfg = { spr: svSpr, px: svPx, py: svPy, pz: svPz, yaw: svYaw, push: 0 };

    const tryPalmConfig = (spr: number, px: number, py: number, pz: number, yaw: number, pairPush: number, skipChecks = false): number => {
      rig.currentPalmSpreadX = spr; rig.palmCenter.set(px, py, pz); rig.currentYaw = yaw;
      this.tmpEuler.set(rig.currentPitch, yaw, rig.currentRoll, 'YXZ');
      this.tmpPalmQuat.setFromEuler(this.tmpEuler);
      if (!skipChecks && this.enforcePalmUndersideClearance(rig, this.tmpPalmQuat, rig.palmCenter, spr, PALM_CLEARANCE_MARGIN * 0.65) > 0.004) return Infinity;
      const { scaleX: sX, invScaleX: iX } = this.syncPalmTransform(rig, false);
      for (let k = 0; k < 5; k++) {
        const ch = rig.chains[k];
        if (!ch.isActive || ch.lastActiveMidi === null) continue;
        const sp = getCachedKeySpec(ch.lastActiveMidi);
        let tx = svTips[k][0], tz = svTips[k][1];
        if (pairPush > 0) {
          if (k === worstI || k === worstJ) {
            const oIdx = k === worstI ? worstJ : worstI, oCh = rig.chains[oIdx];
            if (oCh?.isActive && oCh.lastActiveMidi !== null) {
              const oSp = getCachedKeySpec(oCh.lastActiveMidi);
              const dirAway = Math.abs(sp.x - oSp.x) > 1e-4 ? Math.sign(sp.x - oSp.x) : k > oIdx ? rig.sign : -rig.sign;
              tx = sp.x + dirAway * maxShift;
              if (sp.isBlack !== oSp.isBlack) {
                tz = !sp.isBlack
                  ? pairPush === 1 ? WHITE_APRON_MIN_Z + 0.08 : pairPush === 2 ? WHITE_APRON_MIN_Z + 0.20 : pairPush === 4 ? WHITE_APRON_MIN_Z + 0.12 : KEY_FRONT_Z - 0.06
                  : pairPush === 1 ? THREE.MathUtils.clamp(svTips[k][1] - 0.08, KEY_BACK_Z + 0.11, KEY_BACK_Z + BLACK_KEY_DEPTH - 0.012) : pairPush === 4 ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.18 : THREE.MathUtils.clamp(svTips[k][1], KEY_BACK_Z + 0.11, KEY_BACK_Z + BLACK_KEY_DEPTH - 0.012);
              }
            }
          } else if (pairPush === 4) tx = sp.x;
        }
        this.tmpVecB.set(tx, ch.lastStrikeY + ACTIVE_TIP_Y_PAD[ch.finger], tz);
        this.worldToLocal(rig, this.tmpVecB, iX, this.tmpSolvedTipLocal);
        this.solveFingerChain(rig, ch, this.tmpSolvedTipLocal, svTips[k][2]);
        this.cacheChainWorldJoints(rig, ch, sX);
        ch.lastKeyZ = ch.lastTipWorld.z;
        if (!skipChecks && !isActiveValid(ch, sp, 0.278)) return Infinity;
      }
      return evalAllActivePen().worst;
    };

    const sprCands = svSpr < MAX_PALM_SPREAD_X - 0.005 ? [MAX_PALM_SPREAD_X, svSpr] : [svSpr];
    const xCands = [0, -0.08, 0.08, -0.16, 0.16, -0.24, 0.24].map((d) => svPx + d);
    const yCands = [svPy, Math.max(floorY, svPy - 0.06), Math.max(floorY, svPy - 0.12), svPy + 0.07, svPy + 0.13];
    const zCands = [0, 0.10, 0.20, 0.23, -0.09, -0.18].map((d) => THREE.MathUtils.clamp(svPz + d, minZ, maxZ));
    const yawCands = [svYaw, THREE.MathUtils.clamp(svYaw + 0.09, -0.24, 0.24), THREE.MathUtils.clamp(svYaw - 0.09, -0.24, 0.24), THREE.MathUtils.clamp(svYaw + 0.18, -0.24, 0.24), THREE.MathUtils.clamp(svYaw - 0.18, -0.24, 0.24), 0];

    outer: for (const spr of sprCands) for (const push of [1, 2, 4, 3, 0]) for (const px of xCands) for (const py of yCands) for (const pz of zCands) for (const yaw of yawCands) {
      const p = tryPalmConfig(spr, px, py, pz, yaw, push, false);
      if (p < bestPen - 1e-4) { bestPen = p; bestCfg = { spr, px, py, pz, yaw, push }; if (bestPen <= 0.006) break outer; }
    }
    tryPalmConfig(bestCfg.spr, bestCfg.px, bestCfg.py, bestCfg.pz, bestCfg.yaw, bestCfg.push, true);
  }

  private enforceInterFingerSeparation(
    rig: HandRig, otherRig: HandRig | null, scaleX: number, invScaleX: number,
    idleMargins: number[], desiredPhis: number[],
    skipThumbOrder = false, skipOverheadThumb = false, thumbTuckedForOpp = false,
  ): void {
    if (!rig.loaded || rig.chains.length < 5) return;
    const otherHasChains = !!(otherRig && !otherRig.lastMuted && otherRig.loaded && otherRig.chains.length >= 5);
    const sign = rig.sign;
    const isTrueCrossing = this.isHandsTrueCrossing(rig, otherRig);

    let oppBoundX = sign === -1 ? Infinity : -Infinity;
    if (otherRig && !otherRig.lastMuted && !isTrueCrossing) {
      const palmEdge = otherRig.smoothPalmCenter.x + sign * 0.76 * otherRig.smoothPalmSpreadX;
      const midBound = 0.5 * (rig.smoothPalmCenter.x + otherRig.smoothPalmCenter.x) + sign * 0.12;
      let baseBound = sign === -1 ? Math.min(palmEdge, midBound) : Math.max(palmEdge, midBound);
      if (!otherRig.hasActive && rig.hasActive) {
        let rigExtX = sign === -1 ? -Infinity : Infinity;
        for (const n of rig.activeNotes) {
          const kx = getCachedKeySpec(n.midi).x;
          if (sign === -1 ? kx > rigExtX : kx < rigExtX) rigExtX = kx;
        }
        const safeSelfSide = rigExtX - sign * 0.24;
        baseBound = sign === -1 ? Math.max(baseBound, safeSelfSide) : Math.min(baseBound, safeSelfSide);
      }
      if (otherRig.hasActive) {
        let extX = sign === -1 ? Infinity : -Infinity;
        for (const n of otherRig.activeNotes) {
          const kx = getCachedKeySpec(n.midi).x;
          if (sign === -1 ? kx < extX : kx > extX) extX = kx;
        }
        oppBoundX = sign === -1 ? Math.min(extX - 0.34, baseBound) : Math.max(extX + 0.34, baseBound);
      } else {
        oppBoundX = baseBound;
      }
    }

    let iterChanged = false;
    const resolveIdleToWorld = (chain: FingerChain, worldTarget: THREE.Vector3, maxSplay: number, allowWideThumb = false) => {
      iterChanged = true;
      const idx = chain.finger - 1;
      let loBound = -Infinity, hiBound = Infinity;
      const startK = chain.finger === 1 ? 0 : rig.hasCrossover ? 1 : 0;
      for (let k = idx - 1; k >= startK; k--) {
        if (rig.chains[k].isActive) {
          const bx = rig.chains[k].lastTipWorld.x + sign * 0.05;
          if (sign === 1) loBound = Math.max(loBound, bx); else hiBound = Math.min(hiBound, bx);
          break;
        }
      }
      for (let k = idx + 1; k < 5; k++) {
        if (rig.chains[k].isActive) {
          if (chain.finger === 1 && (rig.hasCrossover || skipThumbOrder)) break;
          const tight = chain.finger === 1 && !chain.isActive && Number.isFinite(oppBoundX) && (rig.chains[k].lastTipWorld.x - oppBoundX) * sign < MIN_ADJ_TIP_GAP_X + 0.02;
          const bx = rig.chains[k].lastTipWorld.x - sign * (tight ? 0.02 : 0.05);
          if (sign === 1) hiBound = Math.min(hiBound, bx); else loBound = Math.max(loBound, bx);
          break;
        }
      }
      if (loBound <= hiBound) worldTarget.x = THREE.MathUtils.clamp(worldTarget.x, loBound, hiBound);
      else if (Number.isFinite(loBound) && Number.isFinite(hiBound)) worldTarget.x = 0.5 * (loBound + hiBound);
      if (chain.isThumb && !chain.isActive) {
        const span = WHITE_KEY_PITCH * 4.35, f5x = rig.chains[4].lastTipWorld.x;
        worldTarget.x = THREE.MathUtils.clamp(THREE.MathUtils.clamp(worldTarget.x, rig.palmCenter.x - span, rig.palmCenter.x + span), f5x - WHITE_KEY_PITCH * 8.40, f5x + WHITE_KEY_PITCH * 8.40);
        if (!allowWideThumb) maxSplay = Math.min(maxSplay, THREE.MathUtils.degToRad(32));
      } else if (chain.finger === 5 && !chain.isActive) {
        const f1x = rig.chains[0].lastTipWorld.x;
        worldTarget.x = THREE.MathUtils.clamp(worldTarget.x, f1x - WHITE_KEY_PITCH * 8.40, f1x + WHITE_KEY_PITCH * 8.40);
      }
      this.solveIdleChainAtWorld(rig, chain, worldTarget, scaleX, invScaleX, idleMargins[idx], desiredPhis[idx], maxSplay);
    };

    const pushIdleFingerOut = (ck: FingerChain, k: number, shiftOut: number, minY?: number) => {
      const outerLim = k < 4 && rig.chains[k + 1].isActive ? rig.chains[k + 1].lastTipWorld.x - sign * 0.04 : sign * 1e6;
      this.tmpVecB.copy(ck.lastTipWorld);
      const wantOut = this.tmpVecB.x + sign * Math.max(0, shiftOut);
      this.tmpVecB.x = sign === 1 ? Math.min(wantOut, outerLim) : Math.max(wantOut, outerLim);
      if (minY !== undefined) this.tmpVecB.y = Math.max(this.tmpVecB.y, minY);
      resolveIdleToWorld(ck, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[ck.finger] - 0.02);
    };

    const sandwiched = this.tmpSandwiched;
    sandwiched.fill(0);
    const findActiveBounds = (idx: number): [number, number] => {
      let lo = -1, hi = -1;
      for (let k = idx - 1; k >= (rig.hasCrossover ? 1 : 0); k--) if (rig.chains[k].isActive) { lo = k; break; }
      for (let k = idx + 1; k < 5; k++) if (rig.chains[k].isActive) { hi = k; break; }
      return [lo, hi];
    };
    for (let f = 2; f <= 4; f++) {
      if (rig.chains[f - 1].isActive) continue;
      const [lo, hi] = findActiveBounds(f - 1);
      if (lo >= 0 && hi >= 0 && (rig.chains[hi].lastTipWorld.x - rig.chains[lo].lastTipWorld.x) * sign < (hi - lo) * (MIN_ADJ_TIP_GAP_X + 0.03)) {
        sandwiched[f - 1] = 1;
      }
    }

    const separateAdjNonThumb = (f: number, checkJ1: boolean) => {
      const cA = rig.chains[f - 1], cB = rig.chains[f];
      if (sandwiched[f - 1] || sandwiched[f]) return;
      const tipGap = (cB.lastTipWorld.x - cA.lastTipWorld.x) * sign;
      const j2Gap = (cB.lastJ2World.x - cA.lastJ2World.x) * sign;
      const j1Gap = checkJ1 ? (cB.lastJ1World.x - cA.lastJ1World.x) * sign : 1;
      const minTipNeed = Math.max(MIN_ADJ_TIP_GAP_X, PHALANX_CAPSULE_R[cA.finger][2] + PHALANX_CAPSULE_R[cB.finger][2] + 0.020);
      const minJ2Need = PHALANX_CAPSULE_R[cA.finger][1] + PHALANX_CAPSULE_R[cB.finger][1] + 0.016;
      const maxDef = Math.max(minTipNeed - tipGap, (minJ2Need - j2Gap) * 1.15, checkJ1 ? (0.06 - j1Gap) * 1.3 : 0);
      if (maxDef <= 1e-4) return;
      const defRamp = THREE.MathUtils.smoothstep(maxDef, 0, 0.03);
      const liftT = THREE.MathUtils.smoothstep(minTipNeed * 0.90 - tipGap, 0, minTipNeed * 0.20);
      if (cA.isActive !== cB.isActive) {
        const idleC = cA.isActive ? cB : cA, actC = cA.isActive ? cA : cB;
        this.tmpVecB.copy(idleC.lastTipWorld);
        this.tmpVecB.x += (idleC === cB ? sign : -sign) * (maxDef + 0.025 * defRamp);
        if (liftT > 0) this.tmpVecB.y = Math.max(this.tmpVecB.y, actC.lastTipWorld.y + 0.24 * liftT);
        resolveIdleToWorld(idleC, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[idleC.finger] - 0.02);
      } else if (!cA.isActive) {
        const half = maxDef * 0.55 + 0.010 * defRamp;
        this.tmpVecB.copy(cA.lastTipWorld); this.tmpVecB.x -= sign * half;
        resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
        this.tmpVecB.copy(cB.lastTipWorld); this.tmpVecB.x += sign * half;
        resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
      }
    };

    const safeThumbYAt = (tx: number, tz: number) => {
      const sT = getKeySurfaceHeightAt(tx, tz, FINGER_FOOTPRINT_RX[1], FINGER_FOOTPRINT_RZ[1], IDLE_FEATHER_X, IDLE_FEATHER_Z);
      return Math.max(WHITE_KEY_TOP_Y + 0.145, (sT > 0 ? sT : WHITE_KEY_TOP_Y) + FINGER_TIP_SKIN_RADIUS[1] + IDLE_HOVER_MARGIN);
    };

    for (let iter = 0; iter < 5; iter++) {
      iterChanged = false;

      // A. Opposite-hand lateral corridor
      if (Number.isFinite(oppBoundX)) {
        for (let i = 0; i < 5; i++) {
          const ch = rig.chains[i];
          if (ch.isActive || sandwiched[i] || ((skipThumbOrder || (thumbTuckedForOpp && ch.lastTipWorld.y >= WHITE_KEY_TOP_Y + 0.30)) && ch.isThumb)) continue;
          const over = Math.max((ch.lastTipWorld.x - oppBoundX) * -sign, (ch.lastJ2World.x - oppBoundX) * -sign);
          if (over <= 0) continue;

          const ramp = THREE.MathUtils.smoothstep(over, 0, 0.04);
          this.tmpVecB.copy(ch.lastTipWorld);
          const outer = i < 4 ? rig.chains[i + 1] : null;
          const alreadyInward = outer !== null && (outer.lastTipWorld.x - this.tmpVecB.x) * sign < -0.02;
          const oppAvail = outer ? (outer.lastTipWorld.x - oppBoundX) * sign : Infinity;
          const thumbSqueezed = ch.isThumb && outer !== null && oppAvail < MIN_ADJ_TIP_GAP_X + 0.02;

          if (thumbSqueezed && outer?.isActive && rig.hasActive && otherRig?.hasActive && otherHasChains) {
            const thumbClearOfOpp = () => {
              if (this.evalOpp3DPenForChain(ch, otherRig) > 0.002) return false;
              let minD = Infinity;
              for (const oc of otherRig!.chains) if (oc.isActive) minD = Math.min(minD, ch.lastTipWorld.distanceTo(oc.lastTipWorld));
              return minD >= 0.34 && (ch.lastTipWorld.x - otherRig!.chains[0].lastTipWorld.x) * sign >= 0.015;
            };
            if (thumbClearOfOpp()) continue;
            const safeX = outer.lastTipWorld.x - sign * (WHITE_KEY_PITCH * 0.69);
            if ((safeX - ch.lastTipWorld.x) * sign > 0.004) {
              const svX = ch.lastTipWorld.x, svY = ch.lastTipWorld.y, svZ = ch.lastTipWorld.z;
              this.tmpVecB.set(safeX, Math.max(WHITE_KEY_TOP_Y + 0.175, Math.min(svY, ch.lastJ0World.y)), svZ);
              resolveIdleToWorld(ch, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
              if (thumbClearOfOpp()) continue;
              this.tmpVecB.set(svX, svY, svZ);
              resolveIdleToWorld(ch, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
            }
          }

          const adjMargin = thumbSqueezed ? (outer.isActive ? Math.max(0.06, Math.min(MIN_ADJ_TIP_GAP_X, oppAvail * 0.65)) : Math.max(0.025, oppAvail)) : MIN_ADJ_TIP_GAP_X + 0.02;
          const maxOutX = outer && !alreadyInward ? outer.lastTipWorld.x - sign * adjMargin : sign * 1e6;
          const wantX = this.tmpVecB.x + sign * (over + 0.04 * ramp);
          const clampedX = sign === 1 ? Math.min(wantX, maxOutX) : Math.max(wantX, maxOutX);
          const blocked = Math.abs(wantX - clampedX) > 1e-3;
          this.tmpVecB.x = clampedX;

          if (ch.isThumb && outer?.isActive && (outer.lastTipWorld.x - this.tmpVecB.x) * sign < -0.01) {
            this.tmpVecB.z = Math.min(KEY_FRONT_Z - 0.02, Math.max(this.tmpVecB.z + Math.min(0.24, over * 0.55 + 0.12 * ramp), outer.lastJ1World.z + 0.46 * ramp));
            this.tmpVecB.y = Math.max(this.tmpVecB.y, outer.lastTipWorld.y + 0.30, outer.lastJ1World.y + 0.24, outer.lastJ0World.y + 0.25);
          } else if (alreadyInward && outer) {
            this.tmpVecB.z = Math.max(this.tmpVecB.z + Math.min(0.22, over * 0.55 + 0.10 * ramp), outer.lastJ1World.z + 0.36 * ramp);
            if (Math.abs(outer.lastTipWorld.y - this.tmpVecB.y) < 0.30) this.tmpVecB.y = Math.max(this.tmpVecB.y, outer.lastTipWorld.y + 0.30);
          } else if (thumbSqueezed && outer) {
            if (outer.isActive) {
              this.tmpVecB.z = Math.min(ch.lastJ0World.z - 0.34, Math.max(this.tmpVecB.z + Math.min(0.24, over * 0.55 + 0.12 * ramp), KEY_FRONT_Z + 0.06, outer.lastJ0World.z + 0.12));
              this.tmpVecB.y = Math.max(WHITE_KEY_TOP_Y + 0.165, Math.min(this.tmpVecB.y, outer.lastJ0World.y - 0.16, ch.lastJ0World.y + 0.01));
            } else {
              this.tmpVecB.z = Math.max(this.tmpVecB.z + Math.min(0.22, over * 0.55 + 0.10 * ramp), outer.lastTipWorld.z + 0.44 * ramp);
              this.tmpVecB.y += Math.min(0.18, over * 0.35 + (blocked ? 0.08 * ramp : 0));
            }
          } else {
            this.tmpVecB.z += Math.min(0.14, over * 0.45 + (blocked ? 0.06 * ramp : 0));
            if (ch.isThumb && outer?.isActive) {
              this.tmpVecB.y = Math.min(this.tmpVecB.y, Math.max(WHITE_KEY_TOP_Y + 0.165, Math.min(outer.lastJ0World.y - 0.17, outer.lastJ1World.y - 0.24)));
            } else {
              this.tmpVecB.y += Math.min(0.24, over * 0.65 + (blocked ? 0.14 * ramp : 0)) + (iter === 0 && ch.isThumb && otherRig?.hasActive ? 0.08 * ramp : 0);
            }
          }
          resolveIdleToWorld(ch, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[ch.finger] - 0.02, ch.isThumb && !!outer?.isActive);
        }
      }

      // B. Sandwiched idle f2..f4 placement between tight active neighbors
      for (let f = 2; f <= 4; f++) {
        const cM = rig.chains[f - 1];
        if (cM.isActive || !sandwiched[f - 1]) continue;
        const [loIdx, hiIdx] = findActiveBounds(f - 1);
        if (loIdx < 0 || hiIdx < 0) continue;
        const cLo = rig.chains[loIdx], cHi = rig.chains[hiIdx], slots = hiIdx - loIdx;
        if ((cHi.lastTipWorld.x - cLo.lastTipWorld.x) * sign >= slots * (MIN_ADJ_TIP_GAP_X + 0.02)) continue;
        const frac = slots === 3 ? (f - 1 - loIdx === 1 ? 0.28 : 0.58) : (f - 1 - loIdx) / slots;
        this.tmpVecB.copy(cM.lastTipWorld);
        this.tmpVecB.x = cLo.lastTipWorld.x + (cHi.lastTipWorld.x - cLo.lastTipWorld.x) * frac;
        if (slots >= 3) {
          if (f === 3 || (f === 2 && hiIdx === 4)) {
            const surfLow = getKeySurfaceHeightAt(this.tmpVecB.x, Math.min(cLo.lastTipWorld.z, cHi.lastTipWorld.z) - 0.18, FINGER_FOOTPRINT_RX[cM.finger], FINGER_FOOTPRINT_RZ[cM.finger]);
            this.tmpVecB.y = Math.max((surfLow > 0 ? surfLow : WHITE_KEY_TOP_Y) + FINGER_TIP_SKIN_RADIUS[cM.finger] + 0.04, Math.min(cLo.lastTipWorld.y, cHi.lastTipWorld.y) + 0.24);
            this.tmpVecB.z = Math.min(cLo.lastTipWorld.z, cHi.lastTipWorld.z) - 0.22;
          } else {
            this.tmpVecB.y = Math.max(cLo.lastTipWorld.y, cHi.lastTipWorld.y) + 0.44;
            this.tmpVecB.z = Math.max(cLo.lastTipWorld.z, cHi.lastTipWorld.z) + 0.14;
          }
        } else {
          const totalScene = (cM.lengths[0] + cM.lengths[1] + cM.lengths[2]) * HAND_SCALE;
          this.tmpVecB.y = Math.max(this.tmpVecB.y, Math.max(cLo.lastTipWorld.y, cHi.lastTipWorld.y) + 0.36);
          const dyS = this.tmpVecB.y - cM.lastJ0World.y, dxS = this.tmpVecB.x - cM.lastJ0World.x;
          this.tmpVecB.z = Math.max(KEY_BACK_Z + 0.04, cM.lastJ0World.z - Math.sqrt(Math.max(0.04, (totalScene * 0.865) ** 2 - dyS * dyS - dxS * dxS)));
        }
        resolveIdleToWorld(cM, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cM.finger] - 0.02);
      }

      // C. Forward & backward adjacent non-thumb (f2..f5) spacing sweep
      for (let f = 2; f <= 4; f++) separateAdjNonThumb(f, true);
      for (let f = 4; f >= 2; f--) separateAdjNonThumb(f, false);

      // D. Thumb vs f2..f5 lateral order
      const c1 = rig.chains[0];
      if (!rig.hasCrossover) {
        for (let k = 1; k < 5; k++) {
          const ck = rig.chains[k];
          const tGap = (ck.lastTipWorld.x - c1.lastTipWorld.x) * sign, j2Gap = (ck.lastJ2World.x - c1.lastJ2World.x) * sign;
          if (thumbTuckedForOpp && !c1.isActive) {
            if (tGap < -0.012 || j2Gap < -0.012) {
              if (!ck.isActive) pushIdleFingerOut(ck, k, Math.max(0.04, 0.03 - Math.min(tGap, j2Gap)), Math.abs(c1.lastTipWorld.y - ck.lastTipWorld.y) < 0.22 ? c1.lastTipWorld.y + 0.26 : undefined);
              if ((ck.lastTipWorld.x - c1.lastTipWorld.x) * sign < -0.012 || (ck.lastJ2World.x - c1.lastJ2World.x) * sign < -0.012) {
                this.tmpVecB.copy(c1.lastTipWorld);
                this.tmpVecB.x = Math.min(this.tmpVecB.x * sign, Math.min(ck.lastTipWorld.x * sign, ck.lastJ2World.x * sign) - 0.025) * sign;
                this.tmpVecB.y = Math.max(this.tmpVecB.y, ck.lastTipWorld.y + 0.26);
                resolveIdleToWorld(c1, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
              }
            }
            continue;
          }
          const baseNeed = k === 1 ? Math.max(MIN_ADJ_TIP_GAP_X, PHALANX_CAPSULE_R[1][2] + PHALANX_CAPSULE_R[2][2] + 0.024) : 0.08;
          const oppAvail = !c1.isActive && k === 1 && Number.isFinite(oppBoundX) ? (ck.lastTipWorld.x - oppBoundX) * sign : Infinity;
          const def1k = Math.max((oppAvail < baseNeed ? Math.max(0.025, oppAvail) : baseNeed) - tGap, (k === 1 ? (oppAvail < 0.20 ? Math.max(0.025, oppAvail) : 0.20) : 0.06) - j2Gap);
          if (def1k <= 1e-4) continue;
          const ramp1k = THREE.MathUtils.smoothstep(def1k, 0, 0.03);
          if (!c1.isActive) {
            if (oppAvail < 0.04) {
              if (!ck.isActive && (tGap < 0.04 || j2Gap < 0.04)) {
                pushIdleFingerOut(ck, k, Math.max(0.06 - tGap, 0.06 - j2Gap), Math.abs(ck.lastTipWorld.y - c1.lastTipWorld.y) < 0.22 ? c1.lastTipWorld.y + 0.26 : undefined);
              } else if (ck.isActive && (tGap < 0.04 || j2Gap < 0.04)) {
                this.tmpVecB.copy(c1.lastTipWorld);
                this.tmpVecB.x -= sign * Math.min(0.08, Math.max(0, 0.06 - Math.min(tGap, j2Gap)));
                const safeLim = oppBoundX - sign * 0.02;
                this.tmpVecB.x = sign === 1 ? Math.max(this.tmpVecB.x, safeLim) : Math.min(this.tmpVecB.x, safeLim);
                this.tmpVecB.z = Math.min(KEY_FRONT_Z - 0.02, Math.max(this.tmpVecB.z + 0.16, ck.lastJ1World.z + 0.48));
                this.tmpVecB.y = (ck.lastTipWorld.x - this.tmpVecB.x) * sign < -0.01
                  ? Math.max(this.tmpVecB.y, ck.lastTipWorld.y + 0.28, ck.lastJ1World.y + 0.24, ck.lastJ0World.y + 0.25)
                  : Math.min(this.tmpVecB.y, Math.max(WHITE_KEY_TOP_Y + 0.165, Math.min(ck.lastJ0World.y - 0.17, ck.lastJ1World.y - 0.24)));
                resolveIdleToWorld(c1, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
              }
              continue;
            }
            this.tmpVecB.copy(c1.lastTipWorld);
            this.tmpVecB.x -= sign * (def1k + 0.03 * ramp1k);
            if (k === 1 && Number.isFinite(oppBoundX)) {
              const lim = oppBoundX + sign * 0.01;
              this.tmpVecB.x = sign === 1 ? Math.max(this.tmpVecB.x, lim) : Math.min(this.tmpVecB.x, lim);
            }
            this.tmpVecB.z += 0.05 * ramp1k;
            if (j2Gap < 0) this.tmpVecB.y = Math.max(this.tmpVecB.y, ck.lastTipWorld.y + 0.20 * THREE.MathUtils.smoothstep(-j2Gap, 0, 0.03));
            resolveIdleToWorld(c1, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, ck.isActive || tGap < 0.04 || j2Gap < 0.04);
            const remT = (ck.lastTipWorld.x - c1.lastTipWorld.x) * sign, remJ2 = (ck.lastJ2World.x - c1.lastJ2World.x) * sign;
            if (!ck.isActive && (remT < 0.02 || remJ2 < 0.02)) {
              pushIdleFingerOut(ck, k, Math.max(0.05 - remT, 0.05 - remJ2), Math.abs(ck.lastTipWorld.y - c1.lastTipWorld.y) < 0.22 ? c1.lastTipWorld.y + 0.22 : undefined);
            }
          } else if (!ck.isActive) {
            pushIdleFingerOut(ck, k, def1k + 0.03 * ramp1k, c1.lastTipWorld.y + 0.25 * ramp1k);
          }
        }
      } else if (!c1.isActive && !rig.chains[1].isActive && (rig.chains[1].lastJ2World.x - c1.lastJ2World.x) * sign < -0.015 && rig.chains[1].lastJ2World.y - c1.lastTipWorld.y < 0.06) {
        this.tmpVecB.copy(rig.chains[1].lastTipWorld);
        this.tmpVecB.y = Math.max(this.tmpVecB.y, c1.lastTipWorld.y + 0.20);
        resolveIdleToWorld(rig.chains[1], this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[2] - 0.02);
      }

      // E. Pairwise 3D capsule & crowding separation
      for (let i = 0; i < 5; i++) {
        for (let j = i + 1; j < 5; j++) {
          const cA = rig.chains[i], cB = rig.chains[j];
          if (cA.isActive && cB.isActive) continue;
          const adj = j === i + 1;
          const pen = this.evalIntraPairPen(cA, cB, adj, 0.014);
          const tipDx = Math.abs(cB.lastTipWorld.x - cA.lastTipWorld.x);
          const tipDy = Math.abs(cB.lastTipWorld.y - cA.lastTipWorld.y);
          const tipDz = Math.abs(cB.lastTipWorld.z - cA.lastTipWorld.z);
          const mixed = cA.isActive !== cB.isActive;
          const crowdT =
            THREE.MathUtils.smoothstep(WHITE_KEY_PITCH * (mixed ? 0.68 : 0.60) - tipDx, 0, 0.04) *
            THREE.MathUtils.smoothstep((mixed ? 0.30 : 0.29) - tipDy, 0, 0.04) *
            THREE.MathUtils.smoothstep(0.45 - tipDz, 0, 0.05);
          if (pen <= 1e-4 && crowdT <= 1e-4) continue;

          const penRamp = THREE.MathUtils.smoothstep(pen, 0, 0.025);
          const sepT = Math.max(penRamp, crowdT);
          const liftY = Math.max(pen > 0 ? pen + 0.08 * penRamp : 0, crowdT * Math.max(0, (mixed ? 0.315 : 0.30) - tipDy + 0.02));

          if (cA.finger === 1 && !cA.isActive && pen > 0) {
            if (skipOverheadThumb && !cB.isActive) {
              this.tmpVecB.set(cB.lastTipWorld.x + sign * (pen + 0.05 * penRamp), Math.max(cB.lastTipWorld.y + liftY, cA.lastTipWorld.y + 0.28), Math.min(cB.lastTipWorld.z, cA.lastTipWorld.z - 0.14));
              resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
              continue;
            }
            const candX = cA.lastTipWorld.x - sign * (pen + 0.055 * penRamp);
            const crossesOpp = thumbTuckedForOpp || skipOverheadThumb || (Number.isFinite(oppBoundX) && (candX - oppBoundX) * -sign > 0);
            this.tmpVecB.copy(cA.lastTipWorld);
            if (crossesOpp) {
              if (Number.isFinite(oppBoundX) && !thumbTuckedForOpp && !skipOverheadThumb) this.tmpVecB.x = sign === -1 ? Math.min(this.tmpVecB.x, oppBoundX) : Math.max(this.tmpVecB.x, oppBoundX);
              this.tmpVecB.z = Math.min(KEY_FRONT_Z - 0.02, this.tmpVecB.z + pen + 0.22 * penRamp);
            } else {
              this.tmpVecB.x = candX;
              this.tmpVecB.z += (pen + 0.10) * penRamp;
            }
            if (!(crossesOpp && thumbTuckedForOpp && cA.lastTipWorld.y >= WHITE_KEY_TOP_Y + 0.30)) {
              this.tmpVecB.y = Math.min(this.tmpVecB.y, Math.max(safeThumbYAt(this.tmpVecB.x, this.tmpVecB.z), Math.min(cB.lastJ0World.y - 0.17, cB.lastJ1World.y - 0.24)));
            }
            resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
            if (!cB.isActive && this.evalIntraPairPen(cA, cB, adj, 0.014) > 0.002) {
              this.tmpVecB.set(cB.lastTipWorld.x + sign * (pen + 0.075), Math.max(cB.lastTipWorld.y + pen + 0.16, cA.lastTipWorld.y + 0.28), Math.min(cB.lastTipWorld.z, cA.lastTipWorld.z - 0.16));
              resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
            }
          } else if (!cA.isActive && !cB.isActive) {
            const aFwd = cA.lastTipWorld.z <= cB.lastTipWorld.z;
            const fwdCh = aFwd ? cA : cB, bckCh = aFwd ? cB : cA;
            const fwdIdx = aFwd ? i : j, bckIdx = aFwd ? j : i;
            const latStep = pen > 0 ? pen + 0.034 * penRamp : 0.022 * crowdT;
            this.tmpVecB.copy(fwdCh.lastTipWorld);
            if (!sandwiched[fwdIdx]) this.tmpVecB.x += sign * (aFwd ? -1 : 1) * latStep;
            this.tmpVecB.z -= 0.12 * sepT;
            resolveIdleToWorld(fwdCh, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[fwdCh.finger] - 0.02);
            this.tmpVecB.copy(bckCh.lastTipWorld);
            if (!sandwiched[bckIdx]) this.tmpVecB.x += sign * (aFwd ? 1 : -1) * latStep;
            this.tmpVecB.y = Math.max(this.tmpVecB.y + liftY, fwdCh.lastTipWorld.y + 0.25 * sepT);
            this.tmpVecB.z += 0.06 * sepT;
            resolveIdleToWorld(bckCh, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[bckCh.finger] - 0.02);
            if (sandwiched[i] && sandwiched[j] && (cB.lastTipWorld.x - cA.lastTipWorld.x) * sign < 0.03) {
              const midX = 0.5 * (cA.lastTipWorld.x + cB.lastTipWorld.x);
              this.tmpVecB.copy(cA.lastTipWorld); this.tmpVecB.x = midX - sign * 0.03;
              resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
              this.tmpVecB.copy(cB.lastTipWorld); this.tmpVecB.x = midX + sign * 0.03;
              resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
            }
          } else if (!cB.isActive) {
            this.tmpVecB.copy(cB.lastTipWorld);
            if (pen > 0) this.tmpVecB.x += sign * (pen + (cA.finger === 1 ? 0.055 : 0.028) * penRamp);
            this.tmpVecB.y = Math.max(this.tmpVecB.y + liftY + (cA.finger === 1 ? 0.18 * penRamp : 0), cA.lastTipWorld.y + (cA.finger === 1 ? 0.36 : 0.27) * sepT);
            if (cA.finger === 1 && pen > 0) this.tmpVecB.z -= 0.14 * penRamp;
            else if (sandwiched[j]) this.tmpVecB.z -= 0.08 * sepT;
            resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
          } else if (!cA.isActive) {
            this.tmpVecB.copy(cA.lastTipWorld);
            if (cA.finger === 1) {
              // Keep idle thumb naturally low & forward in Z when crowding active f2..f5
              this.tmpVecB.y = (skipThumbOrder || thumbTuckedForOpp) && cA.lastTipWorld.y < WHITE_KEY_TOP_Y + 0.30
                ? Math.min(this.tmpVecB.y, WHITE_KEY_TOP_Y + 0.175)
                : Math.max(WHITE_KEY_TOP_Y + 0.165, Math.min(this.tmpVecB.y, cA.lastJ0World.y));
              this.tmpVecB.z = Math.min(KEY_FRONT_Z + 0.04, Math.max(this.tmpVecB.z + 0.10 * sepT, cB.lastTipWorld.z + 0.455 * crowdT));
              resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
            } else {
              if (pen > 0) this.tmpVecB.x -= sign * (pen + 0.028 * penRamp);
              this.tmpVecB.y = Math.max(this.tmpVecB.y + liftY, cB.lastTipWorld.y + 0.25 * sepT);
              if (sandwiched[i]) this.tmpVecB.z -= 0.08 * sepT;
              resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
            }
          }
        }
      }

      // F. Non-thumb tip/j2/j1 monotonicity
      for (let f = 2; f <= 4; f++) {
        const cA = rig.chains[f - 1], cB = rig.chains[f];
        const minGap = this.nonThumbOrderGap(rig, f);
        if (minGap >= 0.018) continue;
        const fix = 0.032 - minGap;
        const jLow = (cB.lastJ2World.x - cA.lastJ2World.x) * sign < 0.018 || (cB.lastJ1World.x - cA.lastJ1World.x) * sign < 0.018;
        if (cA.isActive !== cB.isActive) {
          const idleC = cA.isActive ? cB : cA, actC = cA.isActive ? cA : cB;
          this.tmpVecB.copy(idleC.lastTipWorld);
          this.tmpVecB.x += (idleC === cB ? sign : -sign) * fix;
          if (jLow) this.tmpVecB.y = Math.max(this.tmpVecB.y, actC.lastJ2World.y + 0.24);
          this.tmpVecB.z += 0.06;
          resolveIdleToWorld(idleC, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[idleC.finger] - 0.02);
        } else if (!cA.isActive) {
          const midX = 0.5 * (cA.lastTipWorld.x + cB.lastTipWorld.x);
          this.tmpVecB.copy(cA.lastTipWorld); this.tmpVecB.x = midX - sign * 0.03;
          resolveIdleToWorld(cA, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cA.finger] - 0.02);
          this.tmpVecB.copy(cB.lastTipWorld); this.tmpVecB.x = midX + sign * 0.03;
          resolveIdleToWorld(cB, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[cB.finger] - 0.02);
        }
      }
      if (!iterChanged) break;
    }

    // Non-thumb same-key lift above overlapping active finger + Final Pass 1 (thumb-crossing f2..f5 unblock)
    for (let i = 1; i < 5; i++) {
      const ch = rig.chains[i];
      if (ch.isActive) continue;
      for (let j = 0; j < 5; j++) {
        const cAct = rig.chains[j];
        if (i === j || !cAct.isActive) continue;
        if (Math.abs(cAct.lastTipWorld.x - ch.lastTipWorld.x) < WHITE_KEY_PITCH * 0.68 && Math.abs(cAct.lastTipWorld.y - ch.lastTipWorld.y) < 0.30 && Math.abs(cAct.lastTipWorld.z - ch.lastTipWorld.z) < 0.44) {
          this.tmpVecB.set(ch.lastTipWorld.x, Math.max(ch.lastTipWorld.y, WHITE_KEY_TOP_Y + 0.36, cAct.lastTipWorld.y + 0.31), ch.lastTipWorld.z);
          resolveIdleToWorld(ch, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[ch.finger] - 0.02);
          break;
        }
      }
      if (!rig.hasCrossover) {
        const tGap = (ch.lastTipWorld.x - rig.chains[0].lastTipWorld.x) * sign;
        const j2Gap = (ch.lastJ2World.x - rig.chains[0].lastJ2World.x) * sign;
        if (tGap < -0.012 || j2Gap < -0.012) pushIdleFingerOut(ch, i, Math.max(0.03, 0.025 - Math.min(tGap, j2Gap)));
      }
    }

    // Final invariant pass 2: unified idle thumb optimization
    if (!rig.chains[0].isActive) {
      this.optimizeIdleThumbUnified(rig, otherRig, otherHasChains, isTrueCrossing, skipOverheadThumb, resolveIdleToWorld);
    }

    // Final pass 3: residual idle non-thumb (f2..f5) capsule self-intersection
    for (let i = 1; i < 5; i++) {
      for (let j = i + 1; j < 5; j++) {
        const cA = rig.chains[i], cB = rig.chains[j];
        if ((cA.isActive && cB.isActive) || this.evalIntraPairPen(cA, cB, j === i + 1) <= 0.0068) continue;
        const solveIdleMember = (target: FingerChain, anchor: FingerChain, dirOut: number) => {
          const tIdx = target.finger - 1;
          const extR = (target.lengths[0] + target.lengths[1] + target.lengths[2]) * HAND_SCALE * 0.88;
          const svX = target.lastTipWorld.x, svY = target.lastTipWorld.y, svZ = target.lastTipWorld.z;
          const evalSc = () => {
            const ordInv = (tIdx > 1 ? Math.max(0, -this.nonThumbOrderGap(rig, tIdx)) : 0) + (tIdx < 4 ? Math.max(0, -this.nonThumbOrderGap(rig, tIdx + 1)) : 0);
            const opp3d = otherHasChains ? this.evalOpp3DPenForChain(target, otherRig) : 0;
            return Math.max(0, this.maxChainSelfPen(rig, tIdx) - 0.0055) * 200 + ordInv * 180 + Math.max(0, opp3d - 0.0055) * 200;
          };
          let bestS = evalSc(), bX = svX, bY = svY, bZ = svZ;
          for (const [cx, cy, cz] of [
            [svX + dirOut * 0.14, Math.max(svY + 0.24, anchor.lastTipWorld.y + 0.30, target.lastJ0World.y + 0.28), target.lastJ0World.z - extR * 0.82],
            [svX + dirOut * 0.24, Math.max(svY + 0.18, anchor.lastTipWorld.y + 0.26), target.lastJ0World.z - extR * 0.86],
            [svX + dirOut * 0.14, Math.max(svY, WHITE_KEY_TOP_Y + 0.44), target.lastJ0World.z - extR * 0.86],
            [svX + dirOut * 0.08, Math.max(anchor.lastTipWorld.y + 0.36, target.lastJ0World.y + 0.38), target.lastJ0World.z - extR * 0.74],
            [svX + dirOut * 0.18, WHITE_KEY_TOP_Y + 0.20, Math.min(KEY_FRONT_Z - 0.02, target.lastJ0World.z - extR * 0.88)],
          ] as const) {
            this.tmpVecB.set(cx, cy, cz);
            resolveIdleToWorld(target, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[target.finger] - 0.02);
            const sc = evalSc();
            if (sc < bestS - 1e-4) { bestS = sc; bX = target.lastTipWorld.x; bY = target.lastTipWorld.y; bZ = target.lastTipWorld.z; if (bestS <= 0.05) break; }
          }
          this.tmpVecB.set(bX, bY, bZ);
          resolveIdleToWorld(target, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[target.finger] - 0.02);
          return bestS;
        };
        const first = !cB.isActive ? cB : cA;
        if (solveIdleMember(first, first === cB ? cA : cB, first === cB ? sign : -sign) > 0.05 && !cA.isActive && !cB.isActive) solveIdleMember(cA, cB, -sign);
      }
    }

    // Final passes 4 & 5: strict non-thumb order (>= 0.004) + marginal adjacent crowding
    for (let f = 2; f <= 4; f++) {
      const cA = rig.chains[f - 1], cB = rig.chains[f];
      if (cA.isActive && cB.isActive) continue;
      for (let step = 0; step < 3; step++) {
        const minGap = this.nonThumbOrderGap(rig, f);
        if (minGap >= 0.004) break;
        const target = !cB.isActive ? cB : cA;
        this.tmpVecB.copy(target.lastTipWorld);
        this.tmpVecB.x += (target === cB ? sign : -sign) * (0.045 - minGap) * 1.65;
        if (step >= 1) this.tmpVecB.y = Math.max(this.tmpVecB.y, target.lastJ0World.y + 0.24);
        resolveIdleToWorld(target, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[target.finger]);
      }
      const dx = Math.abs(cB.lastTipWorld.x - cA.lastTipWorld.x);
      if (Math.abs(cB.lastTipWorld.y - cA.lastTipWorld.y) >= 0.225 || Math.abs(cB.lastTipWorld.z - cA.lastTipWorld.z) >= 0.345 || dx >= WHITE_KEY_PITCH * 0.575) continue;
      const need = WHITE_KEY_PITCH * 0.59 - dx;
      const tryNudge = (ch: FingerChain, dxShift: number, dyLift: number) => {
        const tIdx = ch.finger - 1;
        const svX = ch.lastTipWorld.x, svY = ch.lastTipWorld.y, svZ = ch.lastTipWorld.z;
        const preOpp = otherHasChains ? this.evalOpp3DPenForChain(ch, otherRig) : 0;
        const preSelf = this.maxChainSelfPen(rig, tIdx);
        let tz = svZ;
        if (dyLift > 0.05) {
          const rL = (ch.lengths[0] + ch.lengths[1] + ch.lengths[2]) * HAND_SCALE * 0.88;
          const dyJ = THREE.MathUtils.clamp(svY + dyLift - ch.lastJ0World.y, -rL * 0.55, rL * 0.68);
          tz = Math.min(KEY_FRONT_Z - 0.02, ch.lastJ0World.z - Math.sqrt(Math.max(0.04, rL * rL - dyJ * dyJ - (svX + dxShift - ch.lastJ0World.x) ** 2)));
        }
        this.tmpVecB.set(svX + dxShift, svY + dyLift, tz);
        if (ch.finger === 5) this.tmpVecB.x = THREE.MathUtils.clamp(this.tmpVecB.x, rig.chains[0].lastTipWorld.x - WHITE_KEY_PITCH * 8.40, rig.chains[0].lastTipWorld.x + WHITE_KEY_PITCH * 8.40);
        if (Number.isFinite(oppBoundX) && (this.tmpVecB.x - oppBoundX) * -sign > 0) this.tmpVecB.x = oppBoundX;
        resolveIdleToWorld(ch, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[ch.finger] - 0.02);
        const ordBad =
          (tIdx > 1 && this.nonThumbOrderGap(rig, tIdx) < 0.002) ||
          (tIdx < 4 && this.nonThumbOrderGap(rig, tIdx + 1) < 0.002) ||
          (!rig.hasCrossover && tIdx === 1 && this.thumbIllegalCross(rig, ch, -0.010));
        const ok = !ordBad && this.maxChainSelfPen(rig, tIdx) <= Math.max(0.006, preSelf + 0.001) && (otherHasChains ? this.evalOpp3DPenForChain(ch, otherRig) : 0) <= Math.max(0.006, preOpp + 0.001);
        if (!ok) { this.tmpVecB.set(svX, svY, svZ); resolveIdleToWorld(ch, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[ch.finger] - 0.02); }
        return ok;
      };
      if (!cA.isActive && !cB.isActive) {
        tryNudge(cA, -sign * need * 0.55, 0); tryNudge(cB, sign * need * 0.55, 0);
        const remDx = Math.abs(cB.lastTipWorld.x - cA.lastTipWorld.x);
        if (remDx < WHITE_KEY_PITCH * 0.57) tryNudge(cB, sign * (WHITE_KEY_PITCH * 0.59 - remDx), 0.25);
      } else {
        const idleC = !cB.isActive ? cB : cA, actC = idleC === cB ? cA : cB, dir = idleC === cB ? sign : -sign;
        if (!tryNudge(idleC, dir * need, 0) || Math.abs(cB.lastTipWorld.x - cA.lastTipWorld.x) < WHITE_KEY_PITCH * 0.57) {
          tryNudge(idleC, dir * need * 0.5, Math.max(0, actC.lastTipWorld.y + 0.25 - idleC.lastTipWorld.y));
        }
      }
    }
  }

  /** Jointly optimizes idle thumb placement across self-capsule, 2H clearance, thumb ordering, and posture. */
  private optimizeIdleThumbUnified(
    rig: HandRig, otherRig: HandRig | null, otherHasChains: boolean,
    isTrueCrossing: boolean, skipOverheadThumb: boolean,
    resolveIdleToWorld: (chain: FingerChain, worldTarget: THREE.Vector3, maxSplay: number, allowWideThumb?: boolean) => void,
  ): void {
    const sign = rig.sign, c1 = rig.chains[0], c2 = rig.chains[1];
    const otherActive = otherHasChains && otherRig!.hasActive;
    const otherThumb = otherHasChains ? otherRig!.chains[0] : null;
    let isInterlocking = false;
    if (otherActive && rig.hasActive) {
      let lMax = -Infinity, rMin = Infinity;
      for (const n of rig.hand === 'left' ? rig.activeNotes : otherRig!.activeNotes) if (n.midi > lMax) lMax = n.midi;
      for (const n of rig.hand === 'right' ? rig.activeNotes : otherRig!.activeNotes) if (n.midi < rMin) rMin = n.midi;
      isInterlocking = lMax >= rMin;
    }

    const evalThumb = (refX: number, refY: number, refZ: number) => {
      let penSelf = 0, illegalCross = false, sameKey = false, crowding = false;
      for (let k = 1; k < 5; k++) {
        const ck = rig.chains[k];
        penSelf = Math.max(penSelf, this.evalIntraPairPen(c1, ck, k === 1));
        if (this.thumbIllegalCross(rig, ck, -0.012, 0.055)) illegalCross = true;
        const dx = Math.abs(ck.lastTipWorld.x - c1.lastTipWorld.x);
        const dy = Math.abs(ck.lastTipWorld.y - c1.lastTipWorld.y);
        const dz = Math.abs(ck.lastTipWorld.z - c1.lastTipWorld.z);
        if (dy < 0.29 && dz < 0.43) {
          if (dx < WHITE_KEY_PITCH * 0.50) sameKey = true;
          else if (ck.isActive && ck.lastActiveMidi !== null) {
            const ks = getCachedKeySpec(ck.lastActiveMidi);
            if (Math.abs(c1.lastTipWorld.x - ks.x) < WHITE_KEY_PITCH * (ks.isBlack ? 0.34 : 0.52)) sameKey = true;
          }
        }
        if (k === 1 && dx < WHITE_KEY_PITCH * 0.57 && dy < 0.23 && dz < 0.35 && !(rig.hasCrossover && dy >= 0.09)) crowding = true;
      }
      const opp3d = otherHasChains ? this.evalOpp3DPenForChain(c1, otherRig) : 0;
      let minActD = Infinity;
      if (otherActive && !isTrueCrossing && !isInterlocking && !skipOverheadThumb) {
        for (const oc of otherRig!.chains) if (oc.isActive) minActD = Math.min(minActD, c1.lastTipWorld.distanceTo(oc.lastTipWorld));
      }
      const oppThumbOver = otherThumb && !isTrueCrossing ? (c1.lastTipWorld.x - otherThumb.lastTipWorld.x) * -sign : 0;
      const oppThumbCop = otherThumb && !isTrueCrossing ? Math.abs(c1.lastTipWorld.y - otherThumb.lastTipWorld.y) < 0.24 : false;
      const stretchOver = Math.max(0, Math.abs(c1.lastTipWorld.x - rig.palmCenter.x) / WHITE_KEY_PITCH - 4.46);
      const spanOver = Math.max(0, Math.abs(rig.chains[4].lastTipWorld.x - c1.lastTipWorld.x) / WHITE_KEY_PITCH - 8.44);
      const proxDef = Math.max(0, 0.325 - minActD);
      const copDef = oppThumbCop && oppThumbOver > -0.01 ? oppThumbOver + 0.01 : 0;
      const nonCopDef = !oppThumbCop && !isInterlocking && oppThumbOver > -0.01 ? oppThumbOver + 0.01 : 0;
      const score =
        (penSelf > 0.0055 ? 45 + (penSelf - 0.0055) * 1200 : 0) + (illegalCross ? 220 : 0) +
        (opp3d > 0.0055 ? 55 + (opp3d - 0.0055) * 1200 : 0) + (proxDef > 0 ? 40 + proxDef * 320 : 0) +
        (copDef > 0 ? 50 + copDef * 420 : 0) + (sameKey ? 44 : 0) + (crowding ? 36 : 0) +
        nonCopDef * 4 + (stretchOver + spanOver) * 90 +
        Math.max(0, c1.lastTheta0Deg - 30) * 0.14 + Math.max(0, c1.lastTipWorld.y - (c1.lastJ0World.y + 0.18)) * 1.8 +
        Math.hypot(c1.lastTipWorld.x - refX, c1.lastTipWorld.y - refY, c1.lastTipWorld.z - refZ) * 0.04;
      const clean = penSelf <= 0.0055 && !illegalCross && !sameKey && !crowding && opp3d <= 0.0055 && proxDef <= 0 && copDef <= 0 && nonCopDef <= 0 && stretchOver <= 0 && spanOver <= 0;
      return { score, clean, penSelf, illegalCross, sameKey, crowding, opp3d, minActD, oppThumbOver, oppThumbCop };
    };

    const initX = c1.lastTipWorld.x, initY = c1.lastTipWorld.y, initZ = c1.lastTipWorld.z;
    let initEv = evalThumb(initX, initY, initZ);
    const needsFix =
      initEv.penSelf > 0.006 || initEv.illegalCross || initEv.sameKey || initEv.crowding || initEv.opp3d > 0.006 || initEv.minActD < 0.325 ||
      (otherThumb !== null && !isTrueCrossing && ((initEv.oppThumbCop && initEv.oppThumbOver > 0.006) || (!isInterlocking && initEv.oppThumbOver > 0.006))) ||
      Math.abs(initX - rig.palmCenter.x) / WHITE_KEY_PITCH > 4.40 || Math.abs(rig.chains[4].lastTipWorld.x - initX) / WHITE_KEY_PITCH > 8.44;
    if (!needsFix) return;

    if (!c2.isActive && (initEv.penSelf > 0.006 || initEv.illegalCross)) {
      const svX = c2.lastTipWorld.x, svY = c2.lastTipWorld.y, svZ = c2.lastTipWorld.z;
      const c3Lim = rig.chains[2].isActive ? rig.chains[2].lastTipWorld.x - sign * 0.045 : sign * 1e6;
      const totalL2 = (c2.lengths[0] + c2.lengths[1] + c2.lengths[2]) * HAND_SCALE;
      const wantC2X = initEv.illegalCross
        ? sign === 1 ? Math.min(Math.max(svX + 0.14, c1.lastTipWorld.x + 0.06, c1.lastJ2World.x + 0.06), c3Lim) : Math.max(Math.min(svX - 0.14, c1.lastTipWorld.x - 0.06, c1.lastJ2World.x - 0.06), c3Lim)
        : sign === 1 ? Math.min(svX + 0.14, c3Lim) : Math.max(svX - 0.14, c3Lim);
      this.tmpVecB.set(wantC2X, Math.max(svY + 0.18, c1.lastTipWorld.y + 0.28, c2.lastJ0World.y + 0.24), Math.min(svZ, c2.lastJ0World.z - totalL2 * 0.88));
      resolveIdleToWorld(c2, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[2] - 0.02);
      const afterC2 = evalThumb(initX, initY, initZ);
      const c2Bad =
        (otherHasChains && this.evalOpp3DPenForChain(c2, otherRig) > 0.006) ||
        this.evalIntraPairPen(c2, rig.chains[2], true) > 0.006 ||
        this.nonThumbOrderGap(rig, 2) < 0.004 ||
        (initEv.illegalCross ? afterC2.score >= initEv.score - 1 : afterC2.penSelf >= initEv.penSelf - 0.002);
      if (c2Bad) {
        this.tmpVecB.set(svX, svY, svZ); resolveIdleToWorld(c2, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[2] - 0.02);
      } else initEv = afterC2;
    }

    const totalL = (c1.lengths[0] + c1.lengths[1] + c1.lengths[2]) * HAND_SCALE;
    const straightR = totalL * 0.991, highR = totalL * 0.95, lowR = Math.max(c1.minReachable * HAND_SCALE * 1.04, totalL * 0.88);
    let bestX = c1.lastTipWorld.x, bestY = c1.lastTipWorld.y, bestZ = c1.lastTipWorld.z, bestScore = initEv.score;
    const f2EdgeX = sign === 1 ? Math.min(c2.lastTipWorld.x, c2.lastJ2World.x, c2.lastJ0World.x) : Math.max(c2.lastTipWorld.x, c2.lastJ2World.x, c2.lastJ0World.x);
    const oppHardX = otherThumb && !isTrueCrossing && !isInterlocking ? otherThumb.lastTipWorld.x + sign * 0.035 : NaN;
    const f5x = rig.chains[4].lastTipWorld.x;
    const candXs: number[] = [];
    const addX = (x: number) => {
      if (!Number.isFinite(x)) return;
      const cx = THREE.MathUtils.clamp(THREE.MathUtils.clamp(x, rig.palmCenter.x - WHITE_KEY_PITCH * 4.45, rig.palmCenter.x + WHITE_KEY_PITCH * 4.45), f5x - WHITE_KEY_PITCH * 8.42, f5x + WHITE_KEY_PITCH * 8.42);
      if (candXs.every((v) => Math.abs(v - cx) >= 0.022)) candXs.push(cx);
    };
    for (const off of [0.22, 0.36, 0.50, 0.64, 0.78, 0.14, 0.08, 0.04, 0.01]) addX(f2EdgeX - sign * off);
    addX(c1.lastJ0World.x - sign * 0.08); addX(c1.lastJ0World.x);
    if (Number.isFinite(oppHardX)) {
      addX(oppHardX);
      addX(sign === 1 ? Math.min(f2EdgeX - 0.02, Math.max(f2EdgeX - 0.22, oppHardX)) : Math.max(f2EdgeX + 0.02, Math.min(f2EdgeX + 0.22, oppHardX)));
    }
    if (otherActive && !isTrueCrossing && !isInterlocking) {
      let nearX = NaN, minD = Infinity;
      for (const oc of otherRig!.chains) if (oc.isActive) { const d = c1.lastTipWorld.distanceTo(oc.lastTipWorld); if (d < minD) { minD = d; nearX = oc.lastTipWorld.x; } }
      if (Number.isFinite(nearX)) {
        const safeX = nearX + sign * 0.34;
        addX(!rig.hasCrossover ? (sign === 1 ? Math.min(safeX, f2EdgeX - 0.03) : Math.max(safeX, f2EdgeX + 0.03)) : safeX);
      }
    }

    const blkY = WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT + 0.14, midY = WHITE_KEY_TOP_Y + 0.31;
    const poses: ReadonlyArray<readonly [number, number, boolean]> = [
      [WHITE_KEY_TOP_Y + 0.175, lowR, true], [WHITE_KEY_TOP_Y + 0.165, lowR, false], [WHITE_KEY_TOP_Y + 0.165, highR, false],
      [midY, lowR, true], [midY, highR, false], [blkY, lowR, false],
      [WHITE_KEY_TOP_Y + 0.165, straightR, false], [blkY, straightR, false],
      [Math.max(c2.lastJ0World.y + 0.22, c1.lastJ0World.y + 0.26), highR, false],
      [Math.max(c2.lastJ0World.y + 0.34, c2.lastJ1World.y + 0.28, c1.lastJ0World.y + 0.44), highR, false],
      [c1.lastJ0World.y + straightR * 0.695, straightR, false],
      [WHITE_KEY_TOP_Y + 0.13, straightR, false],
      [WHITE_KEY_TOP_Y + FINGER_TIP_SKIN_RADIUS[1] + IDLE_HOVER_MARGIN, lowR, false],
    ];
    outerThumb: for (const [py, pr, pocket] of poses) {
      for (const cx of candXs) {
        let cy = py, cz: number;
        if (pocket) {
          cz = Math.min(c1.lastJ0World.z - 0.26, Math.min(KEY_FRONT_Z + 0.15, Math.max(KEY_FRONT_Z + 0.06, c2.lastJ0World.z + 0.16, c2.lastTipWorld.z + 0.445)));
        } else {
          const dy = THREE.MathUtils.clamp(cy - c1.lastJ0World.y, -pr * 0.55, pr * 0.705);
          cy = c1.lastJ0World.y + dy;
          const dx = cx - c1.lastJ0World.x;
          const rz = Math.sqrt(Math.max(0.0025, pr * pr - dy * dy - dx * dx));
          const maxReachZ = Math.sqrt(Math.max(0.0025, straightR * straightR - dy * dy - dx * dx));
          cz = Math.max(c1.lastJ0World.z - maxReachZ, Math.min(KEY_FRONT_Z + 0.04, c1.lastJ0World.z - rz));
        }
        this.tmpVecB.set(cx, cy, cz);
        resolveIdleToWorld(c1, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
        const ev = evalThumb(initX, initY, initZ);
        if (ev.score < bestScore - 1e-4) {
          bestScore = ev.score; bestX = c1.lastTipWorld.x; bestY = c1.lastTipWorld.y; bestZ = c1.lastTipWorld.z;
          if (ev.clean) break outerThumb;
        }
      }
    }
    this.tmpVecB.set(bestX, bestY, bestZ);
    resolveIdleToWorld(c1, this.tmpVecB, ACTIVE_MAX_SPLAY_RAD[1] - 0.02, true);
  }

  /** Unified active-finger key IK & white-key alley solver shared by `solveHandRigBase` and `reSolveRigForPalm`. */
  private solveActiveFingerForPalm(
    rig: HandRig, otherRig: HandRig | null, chain: FingerChain, midi: number,
    spreadX: number, scaleX: number, invScaleX: number, desiredPhi: number, zBias: number, keyboard: PianoKeyboard3D | null,
  ): void {
    const f = chain.finger, spec = getCachedKeySpec(midi);
    let pushX = 0, whiteApron = false, blackDeep = false, whiteAdjZ = 0;
    for (const adjDir of [-1, 1] as const) {
      const adjF = f + adjDir;
      const adjN = adjF >= 1 && adjF <= 5 ? rig.activeByFinger[adjF] : null;
      if (!adjN) continue;
      const adjSpec = getCachedKeySpec(adjN.midi), dx = spec.x - adjSpec.x;
      if (adjN.midi === midi) { pushX += (f > adjF ? rig.sign : -rig.sign) * 0.046; whiteAdjZ += f > adjF ? -0.16 : 0.14; }
      else if (Math.abs(dx) < 0.17 && spec.isBlack !== adjSpec.isBlack) {
        const dir = dx >= 0 ? 1 : -1;
        if (!spec.isBlack) { pushX += dir * (adjF === 1 ? 0.056 : 0.048); whiteApron = true; }
        else { pushX += dir * (f === 1 ? 0.046 : 0.032); blackDeep = true; }
      } else if (!spec.isBlack && !adjSpec.isBlack && Math.abs(dx) <= WHITE_KEY_PITCH + 0.025) {
        pushX += (dx >= 0 ? 1 : -1) * 0.022;
        whiteAdjZ += f === 3 ? -0.07 : f === 2 || f === 4 ? 0.07 : 0;
      }
    }
    const sharedOther = !keyboard && !!otherRig?.hasActive && otherRig.activeNotes.some((n) => n.midi === midi);
    if (sharedOther) pushX += rig.sign * 0.052;
    pushX = THREE.MathUtils.clamp(pushX, -WHITE_KEY_PITCH * 0.24, WHITE_KEY_PITCH * 0.24);

    const frontLim = spec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.075 : KEY_FRONT_Z - 0.05;
    const thumbDeep = isDeepThumbWhitePitchClass(midi);
    const thumbBackLim = !keyboard && thumbDeep && zBias < 0 ? KEY_BACK_Z + 0.26 : sharedOther && thumbDeep ? BLACK_KEY_FRONT_Z + 0.03 : BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.055;
    const apronMinZ = whiteApron ? WHITE_APRON_MIN_Z + 0.14 : WHITE_APRON_MIN_Z;

    if (keyboard) {
      keyboard.getKeyStrikePoint(midi, this.tmpVecB);
      this.tmpVecB.z = spec.isBlack
        ? chain.isThumb ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.07 : blackDeep ? KEY_BACK_Z + BLACK_KEY_DEPTH * 0.26 : this.tmpVecB.z - 0.04
        : whiteApron ? Math.max(KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f], KEY_FRONT_Z - 0.08) : THREE.MathUtils.clamp(KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f] + whiteAdjZ, KEY_BACK_Z + 0.24, KEY_FRONT_Z - 0.05);
      this.tmpVecB.x += pushX;
      chain.lastStrikeY = this.tmpVecB.y;
      this.tmpVecB.y += ACTIVE_TIP_Y_PAD[f];
      chain.lastActiveMidi = midi; chain.lastKeyX = spec.x; chain.lastKeyZ = this.tmpVecB.z; chain.lastIsBlack = spec.isBlack;
    } else {
      const baseZ = spec.isBlack
        ? zBias < 0 || blackDeep ? KEY_BACK_Z + BLACK_KEY_DEPTH * 0.26 : zBias > 0 || chain.isThumb ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.08 : KEY_BACK_Z + BLACK_KEY_DEPTH * 0.52
        : zBias < 0 ? (chain.isThumb ? thumbBackLim : KEY_BACK_Z + 0.26) : zBias > 0 || whiteApron ? KEY_FRONT_Z - 0.07 : THREE.MathUtils.clamp(KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f] + whiteAdjZ, KEY_BACK_Z + 0.24, frontLim);
      chain.lastKeyZ = THREE.MathUtils.clamp(baseZ, spec.isBlack ? KEY_BACK_Z + 0.125 : chain.isThumb ? thumbBackLim : KEY_BACK_Z + 0.24, frontLim);
      this.tmpVecB.set(spec.x + pushX, chain.lastStrikeY + ACTIVE_TIP_Y_PAD[f], chain.lastKeyZ);
    }

    const outLocal = keyboard ? chain.targetTipLocal : this.tmpSolvedTipLocal;
    this.worldToLocal(rig, this.tmpVecB, invScaleX, outLocal);
    const delta = this.tmpVecA.subVectors(outLocal, chain.restPosAligned[0]);
    const totalL = chain.lengths[0] + chain.lengths[1] + chain.lengths[2];
    const latSq = delta.x * delta.x + delta.y * delta.y;
    const maxD = Math.sqrt(Math.max(0, (totalL * 0.985) ** 2 - latSq));
    const minComf = Math.sqrt(Math.max(0, (totalL * (chain.isThumb ? 0.82 : whiteApron ? 0.68 : 0.72)) ** 2 - latSq));
    const idealD = Math.sqrt(Math.max(0, (totalL * (chain.isThumb || spec.isBlack ? 0.88 : 0.76)) ** 2 - latSq));
    const curD = -delta.z;
    const desD = curD > maxD ? maxD : curD < minComf ? Math.min(maxD, spec.isBlack || chain.isThumb ? idealD : minComf) : curD;

    let backLim = spec.isBlack ? KEY_BACK_Z + 0.125 : chain.isThumb ? thumbBackLim : !keyboard && zBias < 0 ? KEY_BACK_Z + 0.24 : apronMinZ;
    if (!spec.isBlack && backLim === apronMinZ && curD - (apronMinZ - chain.lastKeyZ) * INV_HAND_SCALE < minComf) backLim = KEY_BACK_Z + 0.24;
    const shift = THREE.MathUtils.clamp((curD - desD) * HAND_SCALE, backLim - chain.lastKeyZ, frontLim - chain.lastKeyZ);
    if (Math.abs(shift) > 1e-6) {
      this.tmpVecA.set(0, 0, shift * INV_HAND_SCALE).applyQuaternion(this.tmpInvPalmQuat);
      this.tmpVecA.x /= spreadX; outLocal.add(this.tmpVecA); chain.lastKeyZ += shift;
    }
    if (!spec.isBlack) {
      const maxOff = whiteKeyOffsetLimit(chain.isThumb, rig.activeNotes);
      const extra = THREE.MathUtils.clamp(pushX + getWhiteKeySlotOffsetX(midi, chain.lastKeyZ), -maxOff, maxOff) - pushX;
      if (Math.abs(extra) > 1e-5) {
        this.tmpVecA.set(extra * INV_HAND_SCALE, 0, 0).applyQuaternion(this.tmpInvPalmQuat);
        this.tmpVecA.x /= spreadX; outLocal.add(this.tmpVecA);
      }
    }
    if (keyboard) { chain.isActive = true; chain.currentTipLocal.copy(outLocal); }
    this.solveFingerChain(rig, chain, outLocal, desiredPhi);
    this.cacheChainWorldJoints(rig, chain, scaleX);
    if (!keyboard) chain.lastKeyZ = chain.lastTipWorld.z;
    this.refineActiveWhiteKeyAlley(rig, chain, scaleX, invScaleX, desiredPhi, keyboard ? true : zBias >= 0);
    if (!keyboard && zBias < 0 && !spec.isBlack && checkBlackKeySideClip(chain.lastTipWorld, chain.lastJ2World, chain.lastJ1World, f) > 0.0115) {
      this.refineActiveWhiteKeyAlley(rig, chain, scaleX, invScaleX, desiredPhi, true);
    }
  }

  /** Unified idle-finger clearance & IK solve loop shared by `solveHandRigBase` and `reSolveRigForPalm`. */
  private solveIdleFingersForPalm(
    rig: HandRig, scaleX: number, invScaleX: number, margins: number[], phis: number[], secondsToAttack: number, maxThumbKeys: number,
  ): void {
    const maxOff = WHITE_KEY_PITCH * maxThumbKeys;
    for (let i = 0; i < rig.chains.length; i++) {
      const chain = rig.chains[i];
      if (chain.isActive) continue;
      this.tmpSolvedTipLocal.copy(chain.currentTipLocal);
      if (chain.isThumb) {
        this.localToWorld(rig, this.tmpSolvedTipLocal, scaleX, this.tmpClearWorld);
        const cx = THREE.MathUtils.clamp(this.tmpClearWorld.x, rig.palmCenter.x - maxOff, rig.palmCenter.x + maxOff);
        if (Math.abs(cx - this.tmpClearWorld.x) > 1e-5) { this.tmpClearWorld.x = cx; this.worldToLocal(rig, this.tmpClearWorld, invScaleX, this.tmpSolvedTipLocal); }
      }
      const upN = Number.isFinite(secondsToAttack) ? rig.upcomingByFinger[chain.finger] : null;
      const prepFeather = upN && !getCachedKeySpec(upN.midi).isBlack ? THREE.MathUtils.smoothstep(secondsToAttack, 0.015, 0.14) : 1;
      this.liftIdleTipLocalAboveKeys(rig, chain.finger, this.tmpSolvedTipLocal, scaleX, invScaleX, margins[i], prepFeather, chain.isReattacking);
      this.solveFingerChain(rig, chain, this.tmpSolvedTipLocal, phis[i]);
      this.applyIdleFingerClearance(rig, chain, phis[i], scaleX, invScaleX, margins[i], undefined, prepFeather);
      this.cacheChainWorldJoints(rig, chain, scaleX);
    }
  }

  private evalActiveChainStatus(rig: HandRig, errLimKeys = 0.288): ActiveDefectStatus {
    let maxFloat = 0, maxErrX = 0, worstDx = 0, worstTipZ = 0, anyClamped = false, anyCramped = false;
    let zFrontPull = 0, zBackPush = 0, zFwdRoom = Infinity, zBackRoom = Infinity;
    let oobZ = 0, maxBlkClip = 0, worstBlkDx = 0, thumbBlackClip = false, thumbBlackOob = false;

    for (const ch of rig.chains) {
      if (!ch.isActive || ch.lastActiveMidi === null) continue;
      const f = ch.finger, spec = getCachedKeySpec(ch.lastActiveMidi);
      maxFloat = Math.max(maxFloat, ch.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[f] - ch.lastStrikeY - 0.035);
      const dx = spec.x - ch.lastTipWorld.x, overX = Math.abs(dx) - WHITE_KEY_PITCH * errLimKeys;
      if (overX > maxErrX) { maxErrX = overX; worstDx = dx; worstTipZ = ch.lastTipWorld.z; }
      const totalScene = (ch.lengths[0] + ch.lengths[1] + ch.lengths[2]) * HAND_SCALE;
      const tipDist = ch.lastTipWorld.distanceTo(ch.lastJ0World);
      if (Math.abs(ch.lastTipWorld.y - (ch.lastStrikeY + ACTIVE_TIP_Y_PAD[f])) > 0.012 || tipDist >= totalScene * 0.965) anyClamped = true;
      if (overX > 0 && (tipDist < totalScene * 0.74 || ch.lastJ0World.z - ch.lastTipWorld.z < 0.28)) anyCramped = true;
      const backLim = spec.isBlack ? KEY_BACK_Z + 0.085 : KEY_BACK_Z + 0.145;
      const frontLim = spec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.008 : KEY_FRONT_Z - 0.032;
      zFwdRoom = Math.min(zFwdRoom, frontLim - ch.lastTipWorld.z);
      zBackRoom = Math.min(zBackRoom, ch.lastTipWorld.z - backLim);
      let blkPen = 0;
      if (!spec.isBlack) {
        const rX = SIDE_CLIP_RX[f], rZ = SIDE_CLIP_RZ[f];
        const hitT = measureBlackKeySidePen(ch.lastTipWorld.x, ch.lastTipWorld.y, ch.lastTipWorld.z, rX, FINGER_TIP_SKIN_RADIUS[f] * 0.85, rZ, this.tmpSidePenT);
        const hit2 = measureBlackKeySidePen(ch.lastJ2World.x, ch.lastJ2World.y, ch.lastJ2World.z, rX, FINGER_J2_SKIN_RADIUS[f] * 0.85, rZ * 0.85, this.tmpSidePen2);
        const hit1 = measureBlackKeySidePen(ch.lastJ1World.x, ch.lastJ1World.y, ch.lastJ1World.z, rX * 1.1, FINGER_J1_SKIN_RADIUS[f] * 0.85, rZ * 0.85, this.tmpSidePen1);
        blkPen = Math.max(hitT.pen, hit2.pen, hit1.pen);
        if (blkPen > maxBlkClip) {
          maxBlkClip = blkPen;
          const use2 = hit2.pen >= hitT.pen && hit2.pen >= hit1.pen, useT = !use2 && hitT.pen >= hit1.pen;
          worstBlkDx = (use2 ? hit2 : useT ? hitT : hit1).targetX - (use2 ? ch.lastJ2World.x : useT ? ch.lastTipWorld.x : ch.lastJ1World.x);
        }
      }
      if (ch.lastTipWorld.z < backLim) {
        zBackPush = Math.max(zBackPush, (spec.isBlack ? KEY_BACK_Z + 0.13 : KEY_BACK_Z + 0.19) - ch.lastTipWorld.z);
        oobZ += backLim - ch.lastTipWorld.z;
      } else if (ch.lastTipWorld.z > (spec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.005 : KEY_FRONT_Z - 0.03)) {
        zFrontPull = Math.min(zFrontPull, (spec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.075 : KEY_FRONT_Z - 0.08) - ch.lastTipWorld.z);
        oobZ += ch.lastTipWorld.z - (spec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.005 : KEY_FRONT_Z - 0.03);
        if (spec.isBlack && ch.isThumb) thumbBlackOob = true;
      } else if (!spec.isBlack && blkPen > 0.0115) {
        zBackPush = Math.max(zBackPush, 0.085);
        if (ch.isThumb) thumbBlackClip = true;
      }
    }
    const zFix = zFrontPull < -1e-4 ? Math.max(-Math.max(0, zBackRoom), zFrontPull) : zBackPush > 1e-4 && zFwdRoom > 0.005 ? Math.min(zFwdRoom, zBackPush) : 0;
    const score = maxFloat * 10 + maxErrX * 14 + oobZ * 24 + Math.max(0, maxBlkClip - 0.0114) * 18 + Math.abs(zFix) * 4;
    return { maxFloat, maxErrX, worstDx, worstTipZ, anyClamped, anyCramped, zFix, oobZ, maxBlkClip, worstBlkDx, thumbBlackClip, thumbBlackOob, score };
  }

  private solveHandRigBase(
    rig: HandRig, otherRig: HandRig | null, dt: number, snapshot: PlaybackSnapshot,
    settings: VisualizerSettings, keyboard: PianoKeyboard3D, isMutedByPractice: boolean, keySignature?: KeySignature,
  ): boolean {
    const upcoming = rig.poses[rig.poseIndex + 1];
    const hasActive = rig.hasActive;
    const traj = rig.hand === 'left' ? this.leftTrajState : this.rightTrajState;
    const songChanged = rig.hand === 'left' ? this.leftSongChanged : this.rightSongChanged;
    const beatJump = rig.hand === 'left' ? this.leftBeatJump : this.rightBeatJump;
    const isPaused = !snapshot.isPlaying, PAUSE_TAU = 0.012, PAUSE_SNAP = 1e-4;
    const secondsToAttack = upcoming ? Math.max(0, upcoming.beat - snapshot.currentBeat) * 60 / Math.max(20, snapshot.effectiveBpm) : Infinity;
    const maxReattackGap = REATTACK_MAX_GAP_SEC * (this.trajectoryPlan?.bpm ?? snapshot.effectiveBpm) / 60;

    this.refineActivePalmForSplayCones(rig);
    let { spreadX, scaleX, invScaleX } = this.syncPalmTransform(rig, true);

    const rawW = Number.isFinite(rig.weightImpulse) ? rig.weightImpulse : 0;
    const rawOp = isMutedByPractice ? 0 : hasActive || (!!upcoming && upcoming.beat - snapshot.currentBeat < 0.5) ? 0.95 + (settings.showDynamics ? rawW * 0.05 : 0.02) : 0.84 - rig.restFactor * 0.22;
    const targetOp = Number.isFinite(rawOp) ? rawOp : 0.85;
    if (!Number.isFinite(rig.currentOpacity)) rig.currentOpacity = targetOp;

    let opSettled = true;
    if (isPaused) {
      const nextOp = rig.currentOpacity + (targetOp - rig.currentOpacity) * (1 - Math.exp(-Math.max(0, dt) / PAUSE_TAU));
      if (Math.abs(targetOp - nextOp) < PAUSE_SNAP) rig.currentOpacity = targetOp;
      else { rig.currentOpacity = nextOp; opSettled = false; }
    } else {
      rig.currentOpacity += (targetOp - rig.currentOpacity) * (1 - Math.exp(-Math.max(0, dt) / 0.14));
    }

    if (rig.uniforms && rig.glassMat) {
      const op = THREE.MathUtils.clamp(rig.currentOpacity, 0, 1);
      if (Math.abs(rig.uniforms.uOpacity.value - op) > 1e-4) rig.uniforms.uOpacity.value = op;
      const rim = settings.showDynamics ? rig.weightImpulse : hasActive ? 0.45 : 0;
      if (Math.abs(rig.uniforms.uRimBoost.value - rim) > 1e-4) rig.uniforms.uRimBoost.value = rim;
      const em = hasActive ? 0.22 + (settings.showDynamics ? rig.weightImpulse * 0.16 : 0.08) : 0.16 - rig.restFactor * 0.04;
      if (Math.abs(rig.glassMat.emissiveIntensity - em) > 1e-4) rig.glassMat.emissiveIntensity = em;
    }

    const showMesh = settings.showHands && rig.currentOpacity > 0.015;
    rig.palmGroup.visible = showMesh;
    rig.root.visible = !isMutedByPractice && (showMesh || rig.badgeMode !== 'none');
    if (!rig.root.visible) { this.overlays.clearRigOverlays(rig); rig.lastSettled = isPaused && opSettled && (traj?.settled ?? true); return false; }

    let converged = isPaused && rig.loaded && opSettled && (traj?.settled ?? true);
    if (!showMesh || !rig.loaded) {
      if (this.overlays.updateHiddenHandBadges(rig, dt, snapshot, keyboard, rig.badgeMode, keySignature, rig.keySigStr)) converged = false;
      rig.lastSettled = rig.loaded ? converged : false;
      return false;
    }

    const tipRateP = 1 - Math.exp(-Math.max(0, dt) / PAUSE_TAU);
    const glowRate = 1 - Math.exp(-Math.max(0, dt) / (isPaused ? PAUSE_TAU : 0.06));
    const snapTips = songChanged || (snapshot.isPlaying && beatJump);

    for (let i = 0; i < rig.chains.length; i++) {
      const chain = rig.chains[i], f = chain.finger;
      const activeNote = rig.activeByFinger[f], upcomingNote = rig.upcomingByFinger[f];
      const restCurve = idleFingerCurve(f, rig.activeNotes), j0 = chain.restPosAligned[0];
      let desiredPhi = restCurve.phiDeg;
      const prepCeil = !activeNote && upcomingNote && settings.showDynamics && secondsToAttack <= 0.28 ? THREE.MathUtils.lerp(0.025, IDLE_HOVER_MARGIN, mapDynamicIntensity(upcomingNote.velocity)) : IDLE_HOVER_MARGIN;
      const idleMargin = !activeNote && upcomingNote ? THREE.MathUtils.lerp(getCachedKeySpec(upcomingNote.midi).isBlack ? 0.018 : 0.012, prepCeil, THREE.MathUtils.smoothstep(secondsToAttack, 0, 0.12)) : IDLE_HOVER_MARGIN;
      this.tmpIdleMargins[i] = idleMargin;
      chain.isReattacking = false;

      if (activeNote) {
        chain.targetVelocity = settings.showDynamics ? normalizeVelocity(activeNote.velocity) : 0.72;
        chain.targetGlow = 0.55 + chain.targetVelocity * 0.65;
        desiredPhi = chain.isThumb ? 12 : getCachedKeySpec(activeNote.midi).isBlack ? 32 : 38;
        this.tmpDesiredPhis[i] = desiredPhi;
        this.solveActiveFingerForPalm(rig, otherRig, chain, activeNote.midi, spreadX, scaleX, invScaleX, desiredPhi, 0, keyboard);
      } else {
        chain.lastActiveMidi = null; chain.isActive = false; chain.targetGlow = 0;
        chain.targetTipLocal.set(j0.x + restCurve.dx * -rig.sign, j0.y + restCurve.dy + rig.restFactor * 0.008, j0.z + restCurve.dz);

        if (!chain.isThumb) {
          const totalL = chain.lengths[0] + chain.lengths[1] + chain.lengths[2];
          const upFade = upcomingNote ? THREE.MathUtils.smoothstep(secondsToAttack, 0.02, 0.18) : 1;
          let ratio = f === 5 ? 0.868 : 0.860;
          if (rig.hasActive && upFade > 0) {
            let minW = 99, minB = 99;
            for (let g = 1; g <= 5; g++) {
              const aG = rig.activeByFinger[g];
              if (!aG) continue;
              const d = Math.abs(g - f);
              if (getCachedKeySpec(aG.midi).isBlack) minB = Math.min(minB, d); else minW = Math.min(minW, d);
            }
            if (minW <= 3 && minB > 1) {
              const w = (minW === 1 ? 1 : minW === 2 ? 0.82 : 0.48) * upFade;
              ratio -= 0.014 * w; chain.targetTipLocal.y -= 0.002 * w; desiredPhi += 4 * w;
            } else if (f >= 2 && f <= 4 && rig.activeByFinger[f - 1] && rig.activeByFinger[f + 1]) {
              ratio -= 0.010 * upFade; desiredPhi += 3 * upFade;
            }
          }
          const remZSq = (totalL * ratio) ** 2 - (chain.targetTipLocal.x - j0.x) ** 2 - (chain.targetTipLocal.y - j0.y) ** 2;
          if (remZSq > 0.00048) chain.targetTipLocal.z = j0.z - Math.sqrt(remZSq);
        }

        if (f <= 2 && rig.hasActive && otherRig?.hasActive && !otherRig.lastMuted) {
          const upFade = upcomingNote ? THREE.MathUtils.smoothstep(secondsToAttack, 0, 0.12) : 1;
          if (f === 1 && !this.isHandsTrueCrossing(rig, otherRig) && upFade > 0) {
            let oppInnerX = rig.sign === 1 ? -Infinity : Infinity;
            for (const on of otherRig.activeNotes) {
              const kx = getCachedKeySpec(on.midi).x;
              if (rig.sign === 1 ? kx > oppInnerX : kx < oppInnerX) oppInnerX = kx;
            }
            if (Number.isFinite(oppInnerX)) {
              this.localToWorld(rig, chain.targetTipLocal, scaleX, this.tmpClearWorld);
              const prox = THREE.MathUtils.smoothstep(WHITE_KEY_PITCH * 1.65 - (this.tmpClearWorld.x - oppInnerX) * rig.sign, 0, WHITE_KEY_PITCH * 1.15) * upFade;
              if (prox > 0) {
                let rx = this.tmpClearWorld.x + rig.sign * prox * (WHITE_KEY_PITCH * 0.78);
                const actF2 = rig.activeByFinger[2];
                if (actF2 && !rig.hasCrossover) {
                  const lim = getCachedKeySpec(actF2.midi).x - rig.sign * (WHITE_KEY_PITCH * 0.69);
                  rx = rig.sign === 1 ? Math.min(rx, lim) : Math.max(rx, lim);
                }
                const dW = rx - this.tmpClearWorld.x;
                if (dW * rig.sign > 0) chain.targetTipLocal.x += dW * invScaleX;
                chain.targetTipLocal.y += prox * 0.002; chain.targetTipLocal.z += prox * 0.012; desiredPhi += prox * 8;
              }
            }
          } else {
            const tuck = THREE.MathUtils.smoothstep(MIN_PALM_SEPARATION_X - (rig.targetPalmX - otherRig.targetPalmX) * rig.sign, 0, WHITE_KEY_PITCH * 3.6) * (f === 1 ? 0.6 : 0.25) * upFade;
            chain.targetTipLocal.x += rig.sign * tuck * 0.008; chain.targetTipLocal.y += tuck * 0.006; chain.targetTipLocal.z += tuck * 0.009; desiredPhi += tuck * 8;
          }
        }

        const currPose = rig.poses[rig.poseIndex];
        const prevRe = upcomingNote && upcoming && currPose?.notes.find((n) =>
          n.midi === upcomingNote.midi && n.id !== upcomingNote.id && n.release < upcoming.beat - 1e-6 &&
          upcoming.beat - n.release <= maxReattackGap);
        if (prevRe && upcomingNote && upcoming && snapshot.currentBeat >= prevRe.release - 1e-6) {
          chain.isReattacking = true;
          const phase = THREE.MathUtils.clamp((snapshot.currentBeat - prevRe.release) / Math.max(1e-4, upcoming.beat - prevRe.release), 0, 1);
          const sinPi = Math.sin(Math.PI * phase);
          const lift = traj && traj.reattackLiftY > 0 ? traj.reattackLiftY : (settings.showDynamics ? THREE.MathUtils.lerp(0.08, 0.22, mapDynamicIntensity(upcomingNote.velocity)) : 0.15) * sinPi * sinPi;
          keyboard.getKeyStrikePoint(upcomingNote.midi, this.tmpVecB);
          const sp = getCachedKeySpec(upcomingNote.midi);
          if (!sp.isBlack) this.tmpVecB.z = KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
          this.tmpVecB.y += ACTIVE_TIP_Y_PAD[f] + lift;
          this.worldToLocal(rig, this.tmpVecB, invScaleX, chain.targetTipLocal);
          desiredPhi = chain.isThumb ? 12 : sp.isBlack ? 32 : 38;
          chain.targetGlow = 0.22 * (1 - sinPi * 0.5);
        } else if (upcomingNote && upcoming) {
          const prepare = 1 - THREE.MathUtils.smoothstep(secondsToAttack, 0.015, 0.24);
          if (prepare > 0) {
            keyboard.getKeyStrikePoint(upcomingNote.midi, this.tmpVecB);
            const sp = getCachedKeySpec(upcomingNote.midi);
            if (!sp.isBlack) this.tmpVecB.z = KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
            let pX = rig.palmCenter.x + (sp.x - upcoming.x) * (spreadX / upcoming.spread);
            if (f === 1) pX = THREE.MathUtils.clamp(pX, rig.palmCenter.x - WHITE_KEY_PITCH * 3.5, rig.palmCenter.x + WHITE_KEY_PITCH * 3.5);
            if (otherRig && !otherRig.lastMuted && !this.isHandsTrueCrossing(rig, otherRig)) {
              let oppLim = otherRig.smoothPalmCenter.x + rig.sign * 0.72 * otherRig.smoothPalmSpreadX;
              if (otherRig.hasActive) {
                for (const on of otherRig.activeNotes) {
                  const kx = getCachedKeySpec(on.midi).x;
                  oppLim = rig.sign === -1 ? Math.min(oppLim, kx - 0.42) : Math.max(oppLim, kx + 0.42);
                }
              }
              pX = rig.sign === -1 ? Math.min(pX, oppLim) : Math.max(pX, oppLim);
            }
            for (let g = 1; g <= 5; g++) {
              const gN = g === f ? null : rig.activeByFinger[g] ?? (secondsToAttack <= 0.25 ? rig.upcomingByFinger[g] : null);
              if (!gN || (rig.hasCrossover && (f === 1 || g === 1))) continue;
              const ax = getCachedKeySpec(gN.midi).x;
              pX = g < f
                ? (rig.sign === 1 ? Math.max(pX, ax + rig.sign * MIN_ADJ_TIP_GAP_X) : Math.min(pX, ax + rig.sign * MIN_ADJ_TIP_GAP_X))
                : (rig.sign === 1 ? Math.min(pX, ax - rig.sign * MIN_ADJ_TIP_GAP_X) : Math.max(pX, ax - rig.sign * MIN_ADJ_TIP_GAP_X));
            }
            const dInt = settings.showDynamics ? mapDynamicIntensity(upcomingNote.velocity) : 0.5;
            const pHov = settings.showDynamics ? THREE.MathUtils.lerp(0.025, 0.34, dInt) * Math.min(1, secondsToAttack / THREE.MathUtils.lerp(0.09, 0.024, dInt)) : Math.min(0.11, secondsToAttack * 0.85);
            const dLift = settings.showDynamics && dInt > 0.6 ? (dInt - 0.5) * 0.42 * Math.min(1, secondsToAttack / 0.022) : 0;
            this.tmpVecB.set(pX, this.tmpVecB.y + FINGER_TIP_SKIN_RADIUS[f] + 0.006 + pHov + dLift, this.tmpVecB.z);
            this.worldToLocal(rig, this.tmpVecB, invScaleX, this.tmpVecB);
            const totalL = chain.lengths[0] + chain.lengths[1] + chain.lengths[2];
            this.tmpVecA.subVectors(this.tmpVecB, j0);
            const dLen = this.tmpVecA.length();
            if (dLen > 1e-4) this.tmpVecB.copy(j0).addScaledVector(this.tmpVecA, THREE.MathUtils.clamp(dLen, totalL * 0.78, totalL * (chain.isThumb ? 0.94 : sp.isBlack ? 0.895 : 0.880)) / dLen);
            chain.targetTipLocal.lerp(this.tmpVecB, prepare * 0.92);
            desiredPhi = THREE.MathUtils.lerp(desiredPhi, chain.isThumb ? 12 : sp.isBlack ? 34 : 44, prepare);
            chain.targetGlow = 0.14 * prepare;
          }
        }
        const prepFeather = upcomingNote && !getCachedKeySpec(upcomingNote.midi).isBlack ? THREE.MathUtils.smoothstep(secondsToAttack, 0.015, 0.14) : 1;
        this.liftIdleTipLocalAboveKeys(rig, f, chain.targetTipLocal, scaleX, invScaleX, idleMargin, prepFeather, chain.isReattacking);
        this.tmpDesiredPhis[i] = desiredPhi;

        if (chain.isReattacking || snapTips) {
          chain.currentTipLocal.copy(chain.targetTipLocal);
        } else if (isPaused) {
          chain.currentTipLocal.lerp(chain.targetTipLocal, tipRateP);
          if (chain.currentTipLocal.distanceTo(chain.targetTipLocal) < PAUSE_SNAP) chain.currentTipLocal.copy(chain.targetTipLocal);
          else converged = false;
        } else {
          let relNote: NoteEvent | null = null, bestRel = -Infinity;
          for (let off = 0; off <= 1; off++) {
            const p = rig.poses[rig.poseIndex - off];
            if (!p) continue;
            for (const pn of p.notes) if (pn.finger === f && pn.release <= snapshot.currentBeat + 1e-6 && pn.release > bestRel) { bestRel = pn.release; relNote = pn; }
          }
          const secRel = relNote ? Math.max(0, (snapshot.currentBeat - bestRel) * (60 / Math.max(20, snapshot.effectiveBpm || 120))) : Infinity;
          if (relNote && secRel < 0.080) {
            keyboard.getKeyStrikePoint(relNote.midi, this.tmpVecB);
            const rSp = getCachedKeySpec(relNote.midi);
            if (!rSp.isBlack) this.tmpVecB.z = KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
            this.tmpVecB.y = (rSp.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) + FINGER_TIP_SKIN_RADIUS[f] + idleMargin;
            this.worldToLocal(rig, this.tmpVecB, invScaleX, this.tmpVecA);
            chain.currentTipLocal.lerpVectors(this.tmpVecA, chain.targetTipLocal, THREE.MathUtils.smoothstep(secRel, 0, 0.080));
          } else chain.currentTipLocal.copy(chain.targetTipLocal);
        }
      }

      if (isPaused) {
        const ng = chain.currentGlow + (chain.targetGlow - chain.currentGlow) * glowRate;
        if (Math.abs(chain.targetGlow - ng) < PAUSE_SNAP) chain.currentGlow = chain.targetGlow;
        else { chain.currentGlow = ng; converged = false; }
      } else chain.currentGlow += (chain.targetGlow - chain.currentGlow) * glowRate;
    }

    const savedMargins = rig.hand === 'left' ? this.tmpLeftIdleMargins : this.tmpRightIdleMargins;
    const savedPhis = rig.hand === 'left' ? this.tmpLeftDesiredPhis : this.tmpRightDesiredPhis;
    for (let i = 0; i < 5; i++) { savedMargins[i] = this.tmpIdleMargins[i]; savedPhis[i] = this.tmpDesiredPhis[i]; }

    this.resolveActiveActiveCapsuleHits(rig, scaleX, invScaleX, savedPhis);
    spreadX = rig.currentPalmSpreadX; scaleX = HAND_SCALE * spreadX; invScaleX = 1 / scaleX;
    this.solveIdleFingersForPalm(rig, scaleX, invScaleX, savedMargins, savedPhis, secondsToAttack, 4.05);
    rig.lastSettled = converged;
    return true;
  }

  private reSolveRigForPalm(rig: HandRig, otherRig: HandRig, zBias = 0, lockPalmX = false): void {
    const margins = rig.hand === 'left' ? this.tmpLeftIdleMargins : this.tmpRightIdleMargins;
    const phis = rig.hand === 'left' ? this.tmpLeftDesiredPhis : this.tmpRightDesiredPhis;

    if (rig.hasActive) {
      const reachR = this.computePalmZRange(rig, true);
      const minZReach = reachR.minZ, maxZ = reachR.maxZ;
      const fullR = this.computePalmZRange(rig, false);
      rig.palmCenter.z = fullR.minZ <= maxZ ? THREE.MathUtils.clamp(rig.palmCenter.z, fullR.minZ, maxZ) : Math.max(minZReach, Math.min(rig.palmCenter.z, maxZ));
      const maxSafeY = this.computeMaxSafePalmY(rig, zBias);
      if (rig.palmCenter.y > maxSafeY) rig.palmCenter.y = maxSafeY;
      if (!lockPalmX) {
        const cone = this.computeSplayConeInterval(rig, rig.currentPalmSpreadX, rig.currentYaw, rig.palmCenter.z, rig.palmCenter.y, zBias);
        rig.palmCenter.x = cone.loX <= cone.hiX ? THREE.MathUtils.clamp(rig.palmCenter.x, cone.loX, cone.hiX) : 0.5 * (cone.loX + cone.hiX);
      }
    }

    let { spreadX, scaleX, invScaleX } = this.syncPalmTransform(rig, true);
    const solveAllActive = () => {
      for (let i = 0; i < 5; i++) {
        const ch = rig.chains[i];
        if (ch.isActive && ch.lastActiveMidi !== null) this.solveActiveFingerForPalm(rig, otherRig, ch, ch.lastActiveMidi, spreadX, scaleX, invScaleX, phis[i], zBias, null);
      }
    };
    solveAllActive();

    if (rig.hasActive) {
      const floorY = WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET;
      const { minZ: minZLim, maxZ: maxZLim } = this.computePalmZRange(rig, true);
      let m = this.evalActiveChainStatus(rig, 0.288);
      let bestScore = m.score, bestPx = rig.palmCenter.x, bestPy = rig.palmCenter.y, bestPz = rig.palmCenter.z, bestYaw = rig.currentYaw, bestSpr = spreadX;
      const applyAndEval = () => { ({ spreadX, scaleX, invScaleX } = this.syncPalmTransform(rig, true)); solveAllActive(); return this.evalActiveChainStatus(rig, 0.288); };

      for (let fix = 0; fix < 6; fix++) {
        if (m.maxFloat <= 0 && m.maxErrX <= 0 && m.oobZ <= 0 && m.maxBlkClip <= 0.0114 && Math.abs(m.zFix) < 1e-4) break;
        const dropY = Math.max(m.maxFloat > 0 ? m.maxFloat + 0.035 : 0, m.maxErrX > 0 && (m.anyClamped || fix >= 1) ? Math.min(0.065, m.maxErrX * 0.9 + 0.035) : 0, m.thumbBlackOob ? 0.055 : 0);
        if (dropY > 0) rig.palmCenter.y = Math.max(floorY, rig.palmCenter.y - dropY);
        if (m.thumbBlackOob) { rig.palmCenter.z = Math.max(minZLim, rig.palmCenter.z - 0.085); if (Math.abs(rig.currentYaw) > 0.03) rig.currentYaw *= 0.42; }
        else if (m.thumbBlackClip && rig.currentYaw * rig.sign < -0.02) rig.currentYaw *= 0.42;
        else if (m.maxBlkClip > 0.0115 && m.maxErrX <= 0 && m.oobZ <= 0) {
          if (Math.abs(rig.currentYaw) > 0.04 && fix === 0) rig.currentYaw *= 0.45;
          else if (Math.abs(m.worstBlkDx) > 1e-3) {
            if (spreadX < MAX_PALM_SPREAD_X) rig.currentPalmSpreadX = spreadX = MAX_PALM_SPREAD_X;
            if (!lockPalmX) rig.palmCenter.x += THREE.MathUtils.clamp(m.worstBlkDx * 0.85, -0.14, 0.14);
            else rig.currentYaw = THREE.MathUtils.clamp(rig.currentYaw - Math.sign(m.worstBlkDx) * 0.045, -0.22, 0.22);
          }
        }
        if (m.anyCramped) { rig.palmCenter.z = Math.min(maxZLim, rig.palmCenter.z + 0.08); rig.currentYaw *= 0.6; }
        else if (m.maxErrX > 0 && m.anyClamped && (m.worstTipZ < -0.25 || lockPalmX)) rig.palmCenter.z = Math.max(minZLim, rig.palmCenter.z - (lockPalmX ? 0.085 : 0.07));
        if (m.maxErrX > 0) {
          if (spreadX < MAX_PALM_SPREAD_X) rig.currentPalmSpreadX = spreadX = MAX_PALM_SPREAD_X;
          if (!lockPalmX) { rig.palmCenter.x += m.worstDx * 0.78; if (!m.anyCramped && Math.abs(rig.currentYaw) > 0.04) rig.currentYaw *= 0.55; }
        }
        if (Math.abs(m.zFix) >= 1e-4) rig.palmCenter.z = THREE.MathUtils.clamp(rig.palmCenter.z + m.zFix, m.zFix < 0 ? KEY_BACK_Z + 0.85 : minZLim, maxZLim);
        if (!lockPalmX) {
          let cf = this.computeSplayConeInterval(rig, spreadX, rig.currentYaw, rig.palmCenter.z, rig.palmCenter.y, zBias);
          if (cf.loX > cf.hiX && (m.maxErrX > 0 || m.maxBlkClip > 0.0115)) {
            let bestGap = cf.loX - cf.hiX;
            for (let k = -6; k <= 6; k++) {
              const c = this.computeSplayConeInterval(rig, spreadX, k * 0.04, rig.palmCenter.z, rig.palmCenter.y, zBias);
              const g = Math.max(0, c.loX - c.hiX);
              if (g < bestGap - 1e-4) { bestGap = g; rig.currentYaw = k * 0.04; cf = c; }
            }
          }
          rig.palmCenter.x = cf.loX <= cf.hiX ? THREE.MathUtils.clamp(rig.palmCenter.x, cf.loX, cf.hiX) : 0.5 * (cf.loX + cf.hiX);
        }
        m = applyAndEval();
        if (m.score < bestScore - 1e-5) { bestScore = m.score; bestPx = rig.palmCenter.x; bestPy = rig.palmCenter.y; bestPz = rig.palmCenter.z; bestYaw = rig.currentYaw; bestSpr = spreadX; }
      }

      if ((m.maxBlkClip > 0.0115 || m.maxErrX > WHITE_KEY_PITCH * 0.005) && !lockPalmX) {
        const baseX = bestPx, baseY = bestPy, baseZ = bestPz, baseYaw = bestYaw;
        const refDx = m.maxBlkClip > 0.0115 ? m.worstBlkDx : m.worstDx;
        sweep: for (const dy of baseY > floorY + 0.10 ? [0, -0.14, -0.26] : [0])
          for (const dz of [0, 0.10, 0.22, 0.34, -0.08])
            for (const dyaw of [0, 0.08, -0.08, 0.16, -0.16])
              for (const dx of [0, refDx, refDx * 1.5, 0.09, -0.09]) {
                rig.palmCenter.set(baseX + dx, Math.max(floorY, baseY + dy), THREE.MathUtils.clamp(baseZ + dz, minZLim, maxZLim));
                rig.currentYaw = THREE.MathUtils.clamp(baseYaw + dyaw, -0.22, 0.22);
                rig.currentPalmSpreadX = MAX_PALM_SPREAD_X;
                const mc = applyAndEval();
                if (mc.score < bestScore - 1e-5) {
                  bestScore = mc.score; bestPx = rig.palmCenter.x; bestPy = rig.palmCenter.y; bestPz = rig.palmCenter.z; bestYaw = rig.currentYaw; bestSpr = spreadX; m = mc;
                  if (mc.maxBlkClip <= 0.0114 && mc.maxErrX <= 0 && mc.oobZ <= 0 && mc.maxFloat <= 0) break sweep;
                }
              }
      }
      if (m.score > bestScore + 1e-5) { rig.palmCenter.set(bestPx, bestPy, bestPz); rig.currentYaw = bestYaw; rig.currentPalmSpreadX = bestSpr; m = applyAndEval(); }
      if (zBias !== 0 && !lockPalmX && (m.maxErrX > WHITE_KEY_PITCH * 0.010 || m.maxBlkClip > 0.0115)) {
        const svX = rig.palmCenter.x, svY = rig.palmCenter.y, svZ = rig.palmCenter.z, svYaw = rig.currentYaw, svSpr = rig.currentPalmSpreadX;
        const svErrX = m.maxErrX, svBlk = m.maxBlkClip;
        this.reSolveRigForPalm(rig, otherRig, 0, false);
        const post = this.evalActiveChainStatus(rig, 0.288);
        if (post.maxErrX >= svErrX - 1e-4 && post.maxBlkClip >= svBlk - 1e-4) {
          rig.palmCenter.set(svX, svY, svZ); rig.currentYaw = svYaw; rig.currentPalmSpreadX = svSpr;
          this.reSolveRigForPalm(rig, otherRig, zBias, true);
        }
        return;
      }
      this.resolveActiveActiveCapsuleHits(rig, scaleX, invScaleX, phis);
      spreadX = rig.currentPalmSpreadX; scaleX = HAND_SCALE * spreadX; invScaleX = 1 / scaleX;
    }

    this.solveIdleFingersForPalm(rig, scaleX, invScaleX, margins, phis, Infinity, 4.10);
    this.enforceInterFingerSeparation(rig, otherRig, scaleX, invScaleX, margins, phis);

    for (const ch of rig.chains) {
      const idx = ch.finger - 1;
      if (rig.auraVisible[idx]) {
        rig.auraX[idx] = ch.lastTipWorld.x;
        rig.auraY[idx] = Math.max(WHITE_KEY_TOP_Y + 0.008, ch.lastTipWorld.y - (ch.isActive ? 0.032 : 0.05));
        rig.auraZ[idx] = ch.lastTipWorld.z;
      }
      if (rig.badgeVisible[idx] && ch.isActive && !rig.chordBadge) {
        rig.badgeX[idx] = ch.lastTipWorld.x;
        rig.badgeY[idx] = Math.max(ch.lastTipWorld.y + 0.34, ch.lastJ1World.y + 0.2);
        rig.badgeZ[idx] = ch.lastTipWorld.z - 0.02;
      }
    }
  }

  private finalizeHandRig(
    rig: HandRig, otherRig: HandRig | null, dt: number, snapshot: PlaybackSnapshot, keySignature?: KeySignature,
  ): void {
    const { scaleX, invScaleX } = this.syncPalmTransform(rig, false);
    const margins = rig.hand === 'left' ? this.tmpLeftIdleMargins : this.tmpRightIdleMargins;
    const phis = rig.hand === 'left' ? this.tmpLeftDesiredPhis : this.tmpRightDesiredPhis;
    let converged = rig.lastSettled;

    this.enforceInterFingerSeparation(rig, otherRig, scaleX, invScaleX, margins, phis);

    if (rig.hasActive) {
      const hasDef = (lim: number) => {
        const s = this.evalActiveChainStatus(rig, lim);
        return s.maxFloat > 0 || s.maxErrX > 0 || s.oobZ > 0 || s.maxBlkClip > 0.0115;
      };
      if (hasDef(0.285)) {
        this.reSolveRigForPalm(rig, otherRig ?? rig, 0, true);
        if (hasDef(0.288)) this.reSolveRigForPalm(rig, otherRig ?? rig, 0, false);
      }
    }

    for (const ch of rig.chains) {
      const f = ch.finger, idx = f - 1, actN = rig.activeByFinger[f];
      const vis = ch.currentGlow > 0.025;
      rig.auraVisible[idx] = vis ? 1 : 0;
      if (vis) {
        rig.auraX[idx] = ch.lastTipWorld.x;
        rig.auraY[idx] = Math.max(WHITE_KEY_TOP_Y + 0.008, ch.lastTipWorld.y - (actN ? 0.032 : 0.05));
        rig.auraZ[idx] = ch.lastTipWorld.z;
        rig.auraScale[idx] = 0.20 + ch.currentGlow * 0.30;
        rig.auraOpacity[idx] = Math.min(0.86, ch.currentGlow * 0.72);
        rig.overlaysCleared = false;
      } else rig.auraOpacity[idx] = 0;

      if (this.overlays.updateFingerBadge(rig, idx, ch.isActive ? actN : null, f, rig.badgeMode, snapshot.isPlaying, dt, ch.lastTipWorld.x, Math.max(ch.lastTipWorld.y + 0.34, ch.lastJ1World.y + 0.2), ch.lastTipWorld.z - 0.02, keySignature, rig.keySigStr)) {
        converged = false;
      }
    }
    rig.lastSettled = converged;
  }

  // Leave room for the moving hand before the finger capsules touch. Base
  // the motion on score time so seeking and different frame rates agree.
  private makeRoomBetweenHands(beat: number, secPerBeat: number): void {
    const l = this.leftRig, r = this.rightRig;
    const gap = r.palmCenter.x - l.palmCenter.x;
    const clearance = 1.40 + 0.30 * (l.currentPalmSpreadX + r.currentPalmSpreadX - 2);
    if (gap <= 0 || gap >= clearance) return;
    const lastRelease = (rig: HandRig) => {
      const pose = rig.poses[rig.poseIndex];
      let release = -Infinity;
      if (pose) for (const n of pose.notes) release = Math.max(release, n.release);
      return release;
    };
    const move = (rig: HandRig, dx: number, release?: number) => {
      if (!dx || (rig === l ? this.leftTrajState : this.rightTrajState)?.regime === 'SAME_KEY_REATTACK') return;
      // A fast crossing or a raised hand already clears the other hand.
      // An extra horizontal detour there would create a sudden reversal.
      if (release !== undefined) {
        const pose = rig.poses[rig.poseIndex], next = rig.poses[rig.poseIndex + 1];
        if (pose && next) {
          const speed = Math.abs(next.x - pose.x) / (WHITE_KEY_PITCH * Math.max(0.22, (next.beat - release) * secPerBeat));
          dx *= 1 - THREE.MathUtils.smoothstep(speed, 9, 18);
        }
        dx *= 1 - THREE.MathUtils.smoothstep(rig.palmCenter.y, 0.86, 1.15);
      }
      rig.palmCenter.x += rig.sign * dx;
      rig.smoothPalmCenter.x = rig.targetPalmX = rig.palmCenter.x;
    };
    if (l.hasActive && r.hasActive) {
      // Only a single contact has room to pivot. The reach solver below
      // clamps its palm to the available range with the finger planted.
      if (l.activeByFinger[1] || r.activeByFinger[1] || l.activeMeanX >= r.activeMeanX) return;
      if ((l.activeNotes.length === 1) !== (r.activeNotes.length === 1)) {
        move(l.activeNotes.length === 1 ? l : r, Math.min(0.10, clearance - gap));
      } else if (l.activeNotes.length === 1 && r.activeNotes.length === 1 && l.activeByFinger[2] && r.activeByFinger[2]) {
        const distance = Math.min(0.12, (clearance - gap) * 0.5);
        move(l, distance);
        move(r, distance);
      }
      return;
    }
    const freeTime = (rig: HandRig, release: number, motion?: TrajectoryState) => {
      if (rig.hasActive || motion?.regime === 'SAME_KEY_REATTACK' || motion?.regime === 'END_TAIL') return 0;
      return THREE.MathUtils.clamp(Math.min(beat - release, rig.nextBeatDist) * secPerBeat, 0, 0.25);
    };
    const lEnd = lastRelease(l), rEnd = lastRelease(r);
    const left = freeTime(l, lEnd, this.leftTrajState), right = freeTime(r, rEnd, this.rightTrajState);
    const offset = THREE.MathUtils.smoothstep(gap, 0, 1.4 * WHITE_KEY_PITCH) * (clearance - gap) / Math.max(0.085, left + right);
    move(l, left * offset, lEnd);
    move(r, right * offset, rEnd);
  }

  public update(
    dt: number, snapshot: PlaybackSnapshot, settings: VisualizerSettings,
    keyboard: PianoKeyboard3D, keySignature?: KeySignature,
    preResolved?: { left: NoteEvent[]; right: NoteEvent[] },
  ): void {
    const needsGroup = settings.showHands || settings.noteBadgeMode !== 'none';
    this.group.visible = needsGroup;
    if (!needsGroup) return;

    const muteLeft = settings.handMode === 'right', muteRight = settings.handMode === 'left';
    if (preResolved) {
      this.resolvedLeftNotes.length = 0;
      for (const n of preResolved.left) this.resolvedLeftNotes.push(n);
      this.resolvedRightNotes.length = 0;
      for (const n of preResolved.right) this.resolvedRightNotes.push(n);
    } else {
      resolvePhysicalTwoHandNotes(snapshot.activeNotes, this.resolvedLeftNotes, this.resolvedRightNotes);
    }

    if (!this.trajectoryPlan) {
      this.trajectoryPlan = this.trajectoryPlanner.buildPlan(this.leftRig.poses, this.rightRig.poses, snapshot.effectiveBpm || 120, snapshot.totalBeats || 1, []);
    }

    const stepDt = Math.max(0, dt);
    const beatStep = snapshot.currentBeat - (this.leftTrajState?.beat ?? this.rightTrajState?.beat ?? -Infinity);
    const runLeft = this.prepareHandRigTarget(this.leftRig, stepDt, snapshot, settings, keyboard, muteLeft, keySignature);
    const runRight = this.prepareHandRigTarget(this.rightRig, stepDt, snapshot, settings, keyboard, muteRight, keySignature);
    if (!runLeft && !runRight) { this.overlays.flushHandOverlays(this.leftRig, this.rightRig); return; }

    if (!snapshot.isPlaying && !this.leftRig.inputsChanged && !this.rightRig.inputsChanged && (!runLeft || this.leftRig.lastSettled) && (!runRight || this.rightRig.lastSettled)) {
      for (const rig of [this.leftRig, this.rightRig]) {
        if (!rig.solvedValid) continue;
        rig.palmCenter.copy(rig.solvedTargetPalmPos); rig.smoothPalmCenter.copy(rig.solvedTargetPalmPos);
        rig.currentPitch = rig.solvedTargetPitch; rig.currentYaw = rig.smoothYaw = rig.solvedTargetYaw;
        rig.currentRoll = rig.solvedTargetRoll; rig.currentPalmSpreadX = rig.smoothPalmSpreadX = rig.solvedTargetSpreadX;
      }
      this.overlays.flushHandOverlays(this.leftRig, this.rightRig);
      return;
    }

    const secPerBeatHold = 60 / Math.max(20, snapshot.effectiveBpm || 120);
    for (const rig of [this.leftRig, this.rightRig]) {
      if (snapshot.isPlaying && rig.hasActive && rig.activeNotes.length > 0) {
        let latestStart = -Infinity, key = '';
        for (let i = 0; i < rig.activeNotes.length; i++) {
          if (i) key += ',';
          key += rig.activeNotes[i].id;
          if (rig.activeNotes[i].startBeat > latestStart) latestStart = rig.activeNotes[i].startBeat;
        }
        rig.holdKey = key;
        rig.holdDurationSec = Number.isFinite(latestStart) ? Math.max(0, (snapshot.currentBeat - latestStart) * secPerBeatHold) : 0;
      } else { rig.holdKey = ''; rig.holdDurationSec = 0; }
    }

    if (snapshot.isPlaying && runLeft && runRight && !muteLeft && !muteRight) {
      this.makeRoomBetweenHands(snapshot.currentBeat, secPerBeatHold);
    } else if (runLeft && runRight && !muteLeft && !muteRight) {
      this.applyTwoHandCollisionAvoidance(this.leftRig, this.rightRig, false, snapshot.currentBeat, snapshot.effectiveBpm);
      for (const rig of [this.leftRig, this.rightRig]) {
        rig.palmCenter.set(rig.targetPalmX, rig.targetPalmY, rig.targetPalmZ);
        rig.smoothPalmCenter.copy(rig.palmCenter);
        rig.currentYaw = rig.smoothYaw = rig.targetYaw;
      }
    }

    const leftNeedFin = runLeft ? this.solveHandRigBase(this.leftRig, runRight && !muteRight ? this.rightRig : null, stepDt, snapshot, settings, keyboard, muteLeft, keySignature) : false;
    const rightNeedFin = runRight ? this.solveHandRigBase(this.rightRig, runLeft && !muteLeft ? this.leftRig : null, stepDt, snapshot, settings, keyboard, muteRight, keySignature) : false;
    if (leftNeedFin) this.finalizeHandRig(this.leftRig, runRight && !muteRight ? this.rightRig : null, stepDt, snapshot, keySignature);
    if (rightNeedFin) this.finalizeHandRig(this.rightRig, runLeft && !muteLeft ? this.leftRig : null, stepDt, snapshot, keySignature);

    let pass4Ran = false;
    const leftVis = runLeft && !muteLeft && this.leftRig.loaded && this.leftRig.palmGroup.visible;
    const rightVis = runRight && !muteRight && this.rightRig.loaded && this.rightRig.palmGroup.visible;
    const bothVis = leftVis && rightVis;

    // Keep a solved interlocking grip stable until either hand changes contacts.
    if (this.heldClearance) {
      const { left, right, palms } = this.heldClearance;
      if (bothVis && !this.leftSongChanged && !this.rightSongChanged && !this.leftBeatJump && !this.rightBeatJump &&
          this.leftRig.holdKey === left && this.rightRig.holdKey === right) {
        this.restorePalmPair(this.leftRig, this.rightRig, palms);
        this.reSolveRigForPalm(this.leftRig, this.rightRig, 0, true);
        this.reSolveRigForPalm(this.rightRig, this.leftRig, 0, true);
        pass4Ran = this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen <= 0.006 &&
          this.evalActiveChainStatus(this.leftRig).score === 0 && this.evalActiveChainStatus(this.rightRig).score === 0;
      }
      if (!pass4Ran) this.heldClearance = undefined;
    }
    if (bothVis && !pass4Ran) {
      if (this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen > 0.006) { this.enforceTwoHand3DClearance(this.leftRig, this.rightRig, snapshot.isPlaying, stepDt); pass4Ran = true; }
      this.enforceTwoHandThumbAndIdleSeparation(this.leftRig, this.rightRig, snapshot.isPlaying);
      if (this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen > 0.006) { this.enforceTwoHand3DClearance(this.leftRig, this.rightRig, snapshot.isPlaying, stepDt); pass4Ran = true; }
    }

    // Post-Pass-4 END_TAIL 3D rate guard & stateless analytical splay-cone release glide
    if (this.trajectoryPlan && snapshot.isPlaying && stepDt > 0) {
      const leftTail = !this.leftRig.hasActive && this.leftTrajState?.regime === 'END_TAIL';
      const rightTail = !this.rightRig.hasActive && this.rightTrajState?.regime === 'END_TAIL';
      const sides: Array<[HandRig, HandRig, boolean, boolean, boolean, TrajectoryState | undefined, boolean]> = [
        [this.leftRig, this.rightRig, leftVis, this.leftSongChanged, this.leftBeatJump, this.leftTrajState, leftTail],
        [this.rightRig, this.leftRig, rightVis, this.rightSongChanged, this.rightBeatJump, this.rightTrajState, rightTail],
      ];

      if (leftTail || rightTail) {
        const bothTail = leftTail && rightTail;
        const maxStep = (bothTail && Math.abs(this.leftRig.palmCenter.x - this.rightRig.palmCenter.x) < 2.2 ? 9.5 : 11.5) * WHITE_KEY_PITCH * stepDt;
        const maxTotal = 14.0 * WHITE_KEY_PITCH * stepDt;
        let anyClamped = false;
        for (const [rig, other, vis, sChg, bJmp, , inTail] of sides) {
          if (!inTail || !vis || sChg || bJmp || !rig.solvedValid) continue;
          const dx = rig.palmCenter.x - rig.solvedTargetPalmPos.x, dy = rig.palmCenter.y - rig.solvedTargetPalmPos.y, dz = rig.palmCenter.z - rig.solvedTargetPalmPos.z;
          const d3 = Math.hypot(dx, dy, dz);
          if (d3 <= maxStep || d3 <= 1e-6) continue;
          const svX = rig.palmCenter.x, svY = rig.palmCenter.y, svZ = rig.palmCenter.z;
          const prePen = bothVis ? this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen : 0;
          const s = maxStep / d3;
          rig.palmCenter.set(rig.solvedTargetPalmPos.x + dx * s, rig.solvedTargetPalmPos.y + dy * s, rig.solvedTargetPalmPos.z + dz * s);
          this.reSolveRigForPalm(rig, other, 0, true);
          if (!bothTail && bothVis && this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen > Math.max(0.006, prePen + 0.001)) {
            rig.palmCenter.set(svX, svY, svZ); this.reSolveRigForPalm(rig, other, 0, true);
          } else anyClamped = true;
        }
        if (anyClamped && bothVis && this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen > 0.006) {
          if (bothTail) {
            const up = this.leftRig.palmCenter.y >= this.rightRig.palmCenter.y ? this.leftRig : this.rightRig;
            const lo = up === this.leftRig ? this.rightRig : this.leftRig;
            const clampEnd = (r: HandRig) => {
              if (!r.solvedValid) return;
              const ddx = r.palmCenter.x - r.solvedTargetPalmPos.x, ddy = r.palmCenter.y - r.solvedTargetPalmPos.y, ddz = r.palmCenter.z - r.solvedTargetPalmPos.z;
              if (Math.hypot(ddx, ddy, ddz) <= maxTotal) return;
              const cy = THREE.MathUtils.clamp(ddy, -maxTotal * 0.96, maxTotal * 0.96);
              const hRem = Math.sqrt(Math.max(0, maxTotal * maxTotal - cy * cy)), hNow = Math.hypot(ddx, ddz);
              r.palmCenter.y = r.solvedTargetPalmPos.y + cy;
              if (hNow > 1e-6) { const hs = Math.min(1, hRem / hNow); r.palmCenter.x = r.solvedTargetPalmPos.x + ddx * hs; r.palmCenter.z = r.solvedTargetPalmPos.z + ddz * hs; }
            };
            for (let it = 0; it < 6; it++) {
              const h = this.findWorstTwoHandCollision(this.leftRig, this.rightRig);
              if (h.worstPen <= 0.005) break;
              up.palmCenter.y = Math.min(WHITE_KEY_TOP_Y + 1.75, up.palmCenter.y + Math.min(0.08, h.worstPen + 0.025));
              clampEnd(up); this.reSolveRigForPalm(up, lo, 0, true);
              const h2 = this.findWorstTwoHandCollision(this.leftRig, this.rightRig);
              if (h2.worstPen > 0.005) {
                lo.palmCenter.y = Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, lo.palmCenter.y - Math.min(0.05, h2.worstPen + 0.02));
                lo.palmCenter.z = Math.min(KEY_FRONT_Z + 0.55, lo.palmCenter.z + Math.min(0.04, h2.worstPen + 0.015));
                clampEnd(lo); this.reSolveRigForPalm(lo, up, 0, true);
              }
            }
          }
          this.enforceTwoHandThumbAndIdleSeparation(this.leftRig, this.rightRig, true);
        }
      }

      if (!pass4Ran && !(leftTail && rightTail)) {
        const secPerBeat = 60 / Math.max(30, snapshot.effectiveBpm || 120);
        for (const [rig, other, vis, sChg, bJmp, traj, inTail] of sides) {
          if (inTail || !vis || sChg || bJmp || traj?.regime === 'END_TAIL' || (!rig.hasActive && traj?.regime === 'SAME_KEY_REATTACK')) continue;
          const maxWin = rig.hasActive ? 0.12 : 0.24;
          if ((rig.hasActive && (rig.holdDurationSec ?? 0) >= maxWin) || !rig.poses.length) continue;

          const poses = rig.poses;
          const loIdx = Math.max(0, rig.poseIndex - 4), hiIdx = Math.min(poses.length - 1, rig.poseIndex + 2);
          let bestRel = -Infinity;
          for (let pi = loIdx; pi <= hiIdx; pi++) {
            if (poses[pi].beat > snapshot.currentBeat + 1e-6) continue;
            for (const pn of poses[pi].notes) if (pn.release <= snapshot.currentBeat + 1e-6 && pn.release > bestRel) bestRel = pn.release;
          }
          if (!Number.isFinite(bestRel)) continue;
          const secRel = Math.max(0, (snapshot.currentBeat - bestRel) * secPerBeat);
          if (secRel >= maxWin) continue;

          const relBeat = bestRel - 1e-4;
          let snapIdx = -1;
          for (let pi = hiIdx; pi >= loIdx; pi--) if (poses[pi].beat <= relBeat + 1e-6) { snapIdx = pi; break; }
          if (snapIdx < 0) continue;
          const relNotes = poses[snapIdx].notes.filter((pn) => pn.release >= relBeat - 1e-6);
          if (relNotes.length === 0) continue;
          if (traj?.regime === 'SAME_KEY_REATTACK' && rig.hasActive && rig.activeNotes.length === relNotes.length && rig.activeNotes.every((a) => relNotes.some((r) => r.midi === a.midi && r.finger === a.finger))) continue;

          const relTraj = this.trajectoryPlanner.sample(this.trajectoryPlan, rig.hand, relBeat, true, 1 / 60, undefined, rig.showDynamics);
          const relS = this.searchActiveSplayCone(rig, relTraj.x, relTraj.yaw, THREE.MathUtils.clamp(relTraj.spreadX, 1, MAX_PALM_SPREAD_X), relTraj.z, relTraj.y, relNotes, 0, true);
          if (relS.cone.loX > relS.cone.hiX) continue;
          const prevOffX = THREE.MathUtils.clamp(relTraj.x, relS.cone.loX, relS.cone.hiX) - relTraj.x;
          const curOffX = rig.palmCenter.x - rig.plannedX;
          if (Math.abs(prevOffX) <= 0.008 || Math.abs(prevOffX) > 1.15) continue;
          if (traj?.regime === 'SAME_KEY_REATTACK' && Math.abs(prevOffX - curOffX) <= WHITE_KEY_PITCH * 1.45) continue;
          if (prevOffX * curOffX > 0 && Math.abs(curOffX) >= Math.abs(prevOffX) - 0.004) continue;

          const decayW = Math.exp(-secRel / 0.048) * (1 - THREE.MathUtils.smoothstep(secRel, maxWin * 0.55, maxWin));
          if (decayW <= 1e-4) continue;
          let candX = rig.plannedX + curOffX + (prevOffX - curOffX) * decayW, candYaw = rig.currentYaw, candSpr = rig.currentPalmSpreadX;
          if (rig.hasActive) {
            let cone = this.computeSplayConeInterval(rig, candSpr, candYaw, rig.palmCenter.z, rig.palmCenter.y);
            if (cone.loX > cone.hiX) continue;
            const cClamped = THREE.MathUtils.clamp(candX, cone.loX, cone.hiX), over = Math.abs(candX - cClamped);
            if (over > 0.01) {
              const trySpr = Math.min(MAX_PALM_SPREAD_X, candSpr + over * 0.45 * decayW);
              const tryYaw = THREE.MathUtils.clamp(candYaw + (candX > cClamped ? 1 : -1) * Math.min(0.22, over * 0.50) * decayW, -0.24, 0.24);
              const tc = this.computeSplayConeInterval(rig, trySpr, tryYaw, rig.palmCenter.z, rig.palmCenter.y);
              if (tc.loX <= tc.hiX && Math.abs(candX - THREE.MathUtils.clamp(candX, tc.loX, tc.hiX)) < over - 1e-4) { candSpr = trySpr; candYaw = tryYaw; cone = tc; }
            }
            candX = THREE.MathUtils.clamp(candX, cone.loX, cone.hiX);
            if (!rig.activeByFinger[1] && rig.activeByFinger[2] && !rig.hasCrossover) {
              const f2X = getCachedKeySpec(rig.activeByFinger[2]!.midi).x;
              if ((f2X - candX) * -rig.sign > WHITE_KEY_PITCH * 3.85) candX = f2X + rig.sign * WHITE_KEY_PITCH * 3.85;
            }
          }
          if (Math.abs(candX - rig.palmCenter.x) <= 1e-4) continue;

          const svX = rig.palmCenter.x, svY = rig.palmCenter.y, svZ = rig.palmCenter.z, svYaw = rig.currentYaw, svSpr = rig.currentPalmSpreadX;
          const prePen = bothVis ? this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen : 0;
          const preScore = rig.hasActive ? this.evalActiveChainStatus(rig, 0.285).score : 0;
          rig.palmCenter.x = candX; rig.currentYaw = candYaw; rig.currentPalmSpreadX = candSpr;
          this.reSolveRigForPalm(rig, other, 0, true);
          if ((bothVis && this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen > Math.max(0.006, prePen + 0.001)) || (rig.hasActive && this.evalActiveChainStatus(rig, 0.285).score > preScore + 1e-5)) {
            rig.palmCenter.set(svX, svY, svZ); rig.currentYaw = svYaw; rig.currentPalmSpreadX = svSpr;
            this.reSolveRigForPalm(rig, other, 0, true);
          }
        }
      }
      // A grip change can snap the solved wrist beyond its planned arc.
      // Keep the nearer solution only when every contact is still playable.
      const stride = WHITE_KEY_PITCH * 60 * stepDt;
      // A collision solution already moved the fingers as well as the wrist.
      // Re-solving just one palm would lose that separation.
      const continuous = !pass4Ran && beatStep > 0 && beatStep * secPerBeatHold < stepDt * 2 + 0.01;
      for (const [rig, other, vis, changed, jumped, traj, inTail] of sides) {
        if (!continuous || !vis || inTail || changed || jumped || !rig.solvedValid || traj?.regime === 'SAME_KEY_REATTACK') continue;
        const from = rig.solvedTargetPalmPos.x, dx = rig.palmCenter.x - from;
        if (Math.abs(dx) <= stride) continue;
        const pose = rig.poses[rig.poseIndex], next = rig.poses[rig.poseIndex + 1];
        if (pose && next && Math.abs(next.x - pose.x) > 48 * WHITE_KEY_PITCH * (next.beat - pose.beat) * secPerBeatHold) continue;
        const x = from + Math.sign(dx) * stride;
        if (rig.hasActive && Math.abs(x - rig.plannedX) > 2.5 * WHITE_KEY_PITCH) continue;
        const before = this.capturePalmPair(rig, other);
        rig.palmCenter.x = x;
        if (!rig.hasActive) rig.palmCenter.y = Math.max(rig.palmCenter.y, rig.solvedTargetPalmPos.y - stride * 0.25);
        this.reSolveRigForPalm(rig, other, 0, true);
        if ((bothVis && this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen > 0.006) ||
            (rig.hasActive && (this.evalActiveChainStatus(rig).score !== 0 ||
              rig.chains.some(c => !c.isThumb && this.thumbIllegalCross(rig, c, -0.018, 0.05))))) {
          this.restorePalmPair(rig, other, before);
          this.reSolveRigForPalm(rig, other, 0, true);
        }
      }
    }

    // Post-Pass-4 residual intra-hand self-defect cleanup
    if (leftVis || rightVis) {
      const rigHasSelfDefect = (rig: HandRig): boolean => {
        const c1 = rig.chains[0];
        for (let k = 1; k < 5; k++) {
          const ck = rig.chains[k];
          if (this.thumbIllegalCross(rig, ck, -0.018, 0.05)) return true;
          if (!c1.isActive) {
            const dx = Math.abs(ck.lastTipWorld.x - c1.lastTipWorld.x), dy = Math.abs(ck.lastTipWorld.y - c1.lastTipWorld.y), dz = Math.abs(ck.lastTipWorld.z - c1.lastTipWorld.z);
            if (dy < 0.285 && dz < 0.425) {
              if (dx < WHITE_KEY_PITCH * 0.49) return true;
              if (ck.isActive && ck.lastActiveMidi !== null) {
                const ks = getCachedKeySpec(ck.lastActiveMidi);
                if (Math.abs(c1.lastTipWorld.x - ks.x) < WHITE_KEY_PITCH * (ks.isBlack ? 0.34 : 0.52)) return true;
              }
            }
            if (k === 1 && dx < WHITE_KEY_PITCH * 0.56 && dy < 0.225 && dz < 0.345 && !(rig.hasCrossover && dy >= 0.09)) return true;
          }
        }
        for (let f = 2; f <= 4; f++) {
          const a = rig.chains[f - 1], b = rig.chains[f];
          if (a.isActive && b.isActive) continue;
          if (this.nonThumbOrderGap(rig, f) < -0.008 ||
              (Math.abs(a.lastTipWorld.x - b.lastTipWorld.x) < WHITE_KEY_PITCH * 0.56 &&
               Math.abs(a.lastTipWorld.y - b.lastTipWorld.y) < 0.225 &&
               Math.abs(a.lastTipWorld.z - b.lastTipWorld.z) < 0.345)) return true;
        }
        for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
          if (!(rig.chains[i].isActive && rig.chains[j].isActive) && this.evalIntraPairPen(rig.chains[i], rig.chains[j], j === i + 1) > 0.0065) return true;
        }
        return false;
      };

      const cleanPairs: Array<[HandRig, HandRig, boolean, boolean, number[], number[]]> = [
        [this.leftRig, this.rightRig, leftVis, rightVis, this.tmpLeftIdleMargins, this.tmpLeftDesiredPhis],
        [this.rightRig, this.leftRig, rightVis, leftVis, this.tmpRightIdleMargins, this.tmpRightDesiredPhis],
      ];
      for (let pass = 0; pass < 2; pass++) {
        let anyCleaned = false;
        for (const [rig, other, vis, otherVis, margins, phis] of cleanPairs) {
          if (!vis || !rigHasSelfDefect(rig)) continue;
          anyCleaned = true;
          const pre2h = bothVis ? this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen : 0;
          const { scaleX, invScaleX } = this.syncPalmTransform(rig, false);
          const oppOvr = otherVis && other.palmCenter.y > rig.palmCenter.y + 0.22 && Math.abs(other.palmCenter.x - rig.palmCenter.x) < 1.6;
          this.enforceInterFingerSeparation(rig, otherVis ? other : null, scaleX, invScaleX, margins, phis, false, oppOvr, false);
          let post2h = bothVis ? this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen : 0;
          if (bothVis && post2h > Math.max(0.006, pre2h + 0.001)) {
            this.enforceTwoHand3DClearance(this.leftRig, this.rightRig, snapshot.isPlaying, stepDt);
            post2h = this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen;
          }
          if (bothVis && rigHasSelfDefect(rig)) {
            const sv = this.capturePalmPair(this.leftRig, this.rightRig);
            const runSepNoOpp = () => { const { scaleX: sX, invScaleX: iX } = this.syncPalmTransform(rig, false); this.enforceInterFingerSeparation(rig, null, sX, iX, margins, phis, false, false, false); };
            if (!rig.hasActive && other.hasActive) {
              const away = rig.palmCenter.x < other.palmCenter.x ? -1 : 1;
              for (let nIt = 0; nIt < 6; nIt++) {
                runSepNoOpp();
                const nh = this.findWorstTwoHandCollision(this.leftRig, this.rightRig);
                if (nh.worstPen <= 0.005 && !rigHasSelfDefect(rig)) break;
                rig.palmCenter.x += away * Math.min(0.16, Math.max(0.06, nh.worstPen + 0.06));
                rig.palmCenter.y = Math.min(WHITE_KEY_TOP_Y + 1.45, rig.palmCenter.y + Math.min(0.12, Math.max(0.04, nh.worstPen + 0.04)));
                rig.palmCenter.z = Math.min(KEY_FRONT_Z + 0.55, rig.palmCenter.z + 0.05);
                this.reSolveRigForPalm(rig, other, 0, true);
              }
              runSepNoOpp();
            } else {
              runSepNoOpp();
              const oTraj = other.hand === 'left' ? this.leftTrajState : this.rightTrajState;
              if (!other.hasActive && oTraj?.regime !== 'SUSTAIN_LOCK' && oTraj?.regime !== 'SAME_KEY_REATTACK') {
                const away = other.palmCenter.x < rig.palmCenter.x ? -1 : 1;
                for (let nIt = 0; nIt < 5; nIt++) {
                  const nh = this.findWorstTwoHandCollision(this.leftRig, this.rightRig);
                  if (nh.worstPen <= 0.005) break;
                  other.palmCenter.x += away * Math.min(0.14, nh.worstPen + 0.06);
                  other.palmCenter.y = Math.min(WHITE_KEY_TOP_Y + 1.45, other.palmCenter.y + Math.min(0.14, nh.worstPen + 0.05));
                  this.reSolveRigForPalm(other, rig, 0, true);
                }
              } else if (this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen > 0.006) {
                this.enforceTwoHand3DClearance(this.leftRig, this.rightRig, snapshot.isPlaying, stepDt);
              }
            }
            if (this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen > Math.max(0.006, post2h + 0.001)) {
              this.restorePalmPair(this.leftRig, this.rightRig, sv);
              this.reSolveRigForPalm(this.leftRig, this.rightRig, 0, true);
              this.reSolveRigForPalm(this.rightRig, this.leftRig, 0, true);
              if (this.findWorstTwoHandCollision(this.leftRig, this.rightRig).worstPen > Math.max(0.006, post2h + 0.001)) {
                this.enforceTwoHand3DClearance(this.leftRig, this.rightRig, snapshot.isPlaying, stepDt);
              }
            }
          }
        }
        if (!anyCleaned) break;
      }

      // With both hands planted, tucking an idle finger can undo the opposite hand's
      // clearance. Try a small wrist shift and check both grips together before committing.
      const left = this.leftRig, right = this.rightRig;
      if (bothVis && left.hasActive && right.hasActive && Math.abs(left.palmCenter.x - right.palmCenter.x) < 3.1) {
        const collision = this.findWorstTwoHandCollision(left, right).worstPen;
        if (collision > 0.008 || rigHasSelfDefect(left) || rigHasSelfDefect(right)) {
          const origin = this.capturePalmPair(left, right);
          const solve = (rig: HandRig, other: HandRig, dx: number, dz: number) => {
            this.restorePalmPair(left, right, origin);
            rig.palmCenter.x += dx;
            rig.palmCenter.z += dz;
            this.reSolveRigForPalm(other, rig, 0, true);
            this.reSolveRigForPalm(rig, other, 0, true);
            return !rigHasSelfDefect(left) && !rigHasSelfDefect(right) &&
              this.evalActiveChainStatus(left).score === 0 && this.evalActiveChainStatus(right).score === 0 &&
              this.findWorstTwoHandCollision(left, right).worstPen <= 0.006;
          };
          let resolved = false;
          search: for (const step of [0.06, 0.14, 0.28, 0.4]) {
            for (const [rig, other] of cleanPairs) {
              const dx = rig.sign * step;
              if (solve(rig, other, dx, 0) || solve(rig, other, dx, step) ||
                  solve(rig, other, dx, -step) || solve(rig, other, -dx, -step)) {
                resolved = true;
                break search;
              }
            }
          }
          if (!resolved) solve(left, right, 0, 0);
          else if (left.holdKey && right.holdKey) {
            this.heldClearance = { left: left.holdKey, right: right.holdKey, palms: this.capturePalmPair(left, right) };
          }
        }
      }
    }

    if (runLeft && !muteLeft) this.snapshotSolvedTargets(this.leftRig);
    if (runRight && !muteRight) this.snapshotSolvedTargets(this.rightRig);
    if (leftVis) this.commitRigBones(this.leftRig);
    if (rightVis) this.commitRigBones(this.rightRig);
    this.overlays.flushHandOverlays(this.leftRig, this.rightRig);
  }

  public findWorstTwoHandCollision(left: HandRig, right: HandRig): { worstPen: number; kind: 'ff' | 'pf' | 'fp' | 'pp'; fL: number; fR: number } {
    if (!left?.chains || !right?.chains || left.chains.length < 5 || right.chains.length < 5) return { worstPen: 0, kind: 'ff', fL: -1, fR: -1 };
    const fillSpheres = (rig: HandRig, out: [THREE.Vector3, THREE.Vector3, THREE.Vector3], qOut: THREE.Quaternion) => {
      this.tmpEuler.set(rig.currentPitch, rig.currentYaw, rig.currentRoll, 'YXZ');
      qOut.setFromEuler(this.tmpEuler);
      for (let i = 0; i < PALM_COLLISION_SPHERES.length; i++) {
        const s = PALM_COLLISION_SPHERES[i];
        out[i].set(s.x * rig.sign * rig.currentPalmSpreadX, s.y, s.z).applyQuaternion(qOut).add(rig.palmCenter);
      }
    };
    fillSpheres(left, this.tmpLeftPalmSpheres, this.tmpQuatL);
    fillSpheres(right, this.tmpRightPalmSpheres, this.tmpQuatR);

    let worstPen = 0, kind: 'ff' | 'pf' | 'fp' | 'pp' = 'ff', fL = -1, fR = -1;
    const testSphere = (center: THREE.Vector3, rad: number, chains: FingerChain[], hitKind: 'pf' | 'fp') => {
      for (let j = 0; j < 5; j++) {
        const ch = chains[j], r = PHALANX_CAPSULE_R[ch.finger];
        const pen = Math.max(
          rad + r[0] - pointSegDist3D(center, ch.lastJ0World, ch.lastJ1World),
          rad + r[1] - pointSegDist3D(center, ch.lastJ1World, ch.lastJ2World),
          rad + r[2] - pointSegDist3D(center, ch.lastJ2World, ch.lastTipWorld),
        );
        if (pen > worstPen) { worstPen = pen; kind = hitKind; fL = hitKind === 'fp' ? j : -1; fR = hitKind === 'pf' ? j : -1; }
      }
    };

    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      const pen = this.maxTwoHandPairPen(left.chains[i], right.chains[j]);
      if (pen > worstPen) { worstPen = pen; kind = 'ff'; fL = i; fR = j; }
    }
    for (let p = 0; p < PALM_COLLISION_SPHERES.length; p++) {
      const rad = PALM_COLLISION_SPHERES[p].r;
      testSphere(this.tmpLeftPalmSpheres[p], rad, right.chains, 'pf');
      testSphere(this.tmpRightPalmSpheres[p], rad, left.chains, 'fp');
      for (let q = 0; q < PALM_COLLISION_SPHERES.length; q++) {
        const pen = rad + PALM_COLLISION_SPHERES[q].r - this.tmpLeftPalmSpheres[p].distanceTo(this.tmpRightPalmSpheres[q]);
        if (pen > worstPen) { worstPen = pen; kind = 'pp'; fL = fR = -1; }
      }
    }
    if (Math.abs(left.palmCenter.z - right.palmCenter.z) > 0.35) {
      const leadL = left.palmCenter.z < right.palmCenter.z - 0.35;
      const lead = leadL ? left : right, trail = leadL ? right : left, q = leadL ? this.tmpQuatL : this.tmpQuatR;
      for (const ws of REAR_WRIST_SPHERES) {
        this.tmpVecA.set(ws.x * lead.sign * lead.currentPalmSpreadX, ws.y, ws.z).applyQuaternion(q).add(lead.palmCenter);
        testSphere(this.tmpVecA, ws.r, trail.chains, leadL ? 'pf' : 'fp');
      }
    }
    return { worstPen, kind, fL, fR };
  }

  private snapshotSolvedTargets(rig: HandRig): void {
    if (!rig.loaded || !rig.palmGroup.visible) { rig.solvedValid = false; return; }
    rig.solvedTargetPalmPos.copy(rig.palmCenter);
    rig.solvedTargetPitch = rig.currentPitch; rig.solvedTargetYaw = rig.currentYaw;
    rig.solvedTargetRoll = rig.currentRoll; rig.solvedTargetSpreadX = rig.currentPalmSpreadX;
    rig.lastSolvedPlannedX = rig.plannedX; rig.solvedPalmOffsetX = rig.palmCenter.x - rig.plannedX;
    for (const ch of rig.chains) { ch.solvedTargetTipWorld.copy(ch.lastTipWorld); ch.solvedTargetTipLocal.copy(ch.solvedTipAligned); }
    rig.solvedValid = true;
  }

  private enforceTwoHand3DClearance(left: HandRig, right: HandRig, isPlaying = false, _dt = 1 / 60): void {
    const isTrueCrossing = this.isHandsTrueCrossing(left, right);
    if (!isTrueCrossing && right.palmCenter.x - left.palmCenter.x > 3.1) return;

    const lHold = left.holdDurationSec ?? 0, rHold = right.holdDurationSec ?? 0;
    const lRe = this.leftTrajState?.regime === 'SAME_KEY_REATTACK', rRe = this.rightTrajState?.regime === 'SAME_KEY_REATTACK';
    const lHard = this.leftTrajState?.regime === 'SUSTAIN_LOCK' || lRe;
    const rHard = this.rightTrajState?.regime === 'SUSTAIN_LOCK' || rRe;
    const lPlanted = (isPlaying && left.hasActive && lHold > 0.08 && lHold > rHold + 0.06) || (lHard && !rHard);
    const rPlanted = (isPlaying && right.hasActive && rHold > 0.08 && rHold > lHold + 0.06) || (rHard && !lHard);
    const inEndTail = !left.hasActive && !right.hasActive && (this.leftTrajState?.regime === 'END_TAIL' || this.rightTrajState?.regime === 'END_TAIL');
    const findHit = () => this.findWorstTwoHandCollision(left, right);
    const getSepDir = (includeSingle: boolean): 1 | -1 =>
      isTrueCrossing || (left.hasActive && right.hasActive && left.activeMeanX > right.activeMeanX + 0.02) ||
      (includeSingle && left.hasActive !== right.hasActive && left.palmCenter.x > right.palmCenter.x + 0.05) ||
      (!left.hasActive && !right.hasActive && left.palmCenter.x > right.palmCenter.x + 0.02) ? -1 : 1;
    const palmMoved = (r: HandRig, ox: number, oy: number, oz: number, oYaw: number, oSpr: number) =>
      Math.abs(r.palmCenter.x - ox) > 1e-5 || Math.abs(r.palmCenter.y - oy) > 1e-5 || Math.abs(r.palmCenter.z - oz) > 1e-5 || Math.abs(r.currentYaw - oYaw) > 1e-5 || Math.abs(r.currentPalmSpreadX - oSpr) > 1e-5;
    const reSolveMovedPair = (pre: PalmPairSnapshot, bL: number, bR: number) => {
      if (palmMoved(left, pre.lx, pre.ly, pre.lz, pre.lYaw, pre.lSpr) || bL !== 0 || !lHard) this.reSolveRigForPalm(left, right, bL);
      if (palmMoved(right, pre.rx, pre.ry, pre.rz, pre.rYaw, pre.rSpr) || bR !== 0 || !rHard) this.reSolveRigForPalm(right, left, bR);
    };

    const tuckIdleFinger = (rig: HandRig, other: HandRig, idx: number, pen: number) => {
      const ch = rig.chains[idx];
      const { scaleX, invScaleX } = this.syncPalmTransform(rig, false);
      const margins = rig.hand === 'left' ? this.tmpLeftIdleMargins : this.tmpRightIdleMargins;
      const phis = rig.hand === 'left' ? this.tmpLeftDesiredPhis : this.tmpRightDesiredPhis;
      const awayDir = (rig.hasActive && other.hasActive ? rig.activeMeanX >= other.activeMeanX : rig.palmCenter.x >= other.palmCenter.x) ? 1 : -1;
      const sameSign = awayDir === rig.sign;
      const guard = sameSign ? (idx < 4 ? rig.chains[idx + 1] : null) : idx > 0 ? rig.chains[idx - 1] : null;
      const thumbBehind = ch.isThumb && sameSign && guard !== null;
      const oppOvr = other.palmCenter.y > rig.palmCenter.y + 0.22;
      const rigUpper = rig.palmCenter.y > other.palmCenter.y + 0.18;

      if ((thumbBehind || (oppOvr && pen > 0.015)) && guard && !guard.isActive) {
        const gIdx = guard.finger - 1, gOuter = gIdx + 1 < 5 ? rig.chains[gIdx + 1] : null;
        const gMax = gOuter ? gOuter.lastTipWorld.x - awayDir * (MIN_ADJ_TIP_GAP_X + 0.02) : awayDir * 1e6;
        const gWant = guard.lastTipWorld.x + awayDir * (pen + 0.14);
        this.tmpVecB.set(awayDir === 1 ? Math.min(gWant, gMax) : Math.max(gWant, gMax), guard.lastTipWorld.y, guard.lastTipWorld.z);
        this.solveIdleChainAtWorld(rig, guard, this.tmpVecB, scaleX, invScaleX, margins[gIdx], phis[gIdx], ACTIVE_MAX_SPLAY_RAD[guard.finger] - 0.02);
      }

      this.tmpVecB.copy(ch.lastTipWorld);
      const pRamp = THREE.MathUtils.smoothstep(pen, 0.004, 0.025);
      const maxOutX = guard ? guard.lastTipWorld.x - awayDir * (thumbBehind ? 0.025 : MIN_ADJ_TIP_GAP_X + 0.02) : awayDir * 1e6;
      const wantX = this.tmpVecB.x + awayDir * (pen + 0.08 * pRamp);
      const clampOut = awayDir === 1 ? Math.min(wantX, maxOutX) : Math.max(wantX, maxOutX);
      const finalX = ch.isThumb ? THREE.MathUtils.clamp(clampOut, rig.palmCenter.x - WHITE_KEY_PITCH * 4.15, rig.palmCenter.x + WHITE_KEY_PITCH * 4.15) : clampOut;
      const blocked = Math.abs(wantX - finalX) > 1e-3;

      if (blocked && oppOvr && !ch.isThumb) {
        const altDir = -awayDir, altGuard = altDir === rig.sign ? (idx < 4 ? rig.chains[idx + 1] : null) : idx > 0 ? rig.chains[idx - 1] : null;
        const candAlt = this.tmpVecB.x + altDir * (pen + 0.14 * pRamp);
        this.tmpVecB.x = (!altGuard || !altGuard.isActive) && !other.activeNotes.some((n) => Math.abs(getCachedKeySpec(n.midi).x - candAlt) < WHITE_KEY_PITCH * 1.4) ? candAlt : finalX;
      } else this.tmpVecB.x = finalX;

      this.tmpVecB.y = oppOvr
        ? Math.max(WHITE_KEY_TOP_Y + 0.16, !ch.isThumb ? Math.min(this.tmpVecB.y - (blocked ? 0.24 : 0.14) * pRamp, other.palmCenter.y - 0.36) : this.tmpVecB.y - (blocked ? 0.18 : 0.10) * pRamp)
        : this.tmpVecB.y + pen + (blocked ? 0.26 : 0.14) * pRamp;

      const guardSafeLowY = (g: FingerChain) => g.lastIsBlack ? Math.max(WHITE_KEY_TOP_Y + 0.38, g.lastTipWorld.y + 0.28, g.lastJ1World.y + 0.24, g.lastJ0World.y + 0.25) : Math.max(WHITE_KEY_TOP_Y + 0.165, g.lastTipWorld.y + 0.185);
      const innerOppBlocked = thumbBehind && guard ? other.chains.some((oc) => oc.isActive && Math.abs(oc.lastTipWorld.x - guard.lastTipWorld.x) < WHITE_KEY_PITCH * 1.45) : false;

      if (thumbBehind && guard) {
        if (guard.isActive) {
          if (oppOvr && !guard.lastIsBlack && guard.lastJ2World.y < WHITE_KEY_TOP_Y + 0.22) {
            this.tmpVecB.set(
              THREE.MathUtils.lerp(this.tmpVecB.x, guard.lastTipWorld.x - rig.sign * WHITE_KEY_PITCH * 0.50, pRamp),
              THREE.MathUtils.lerp(this.tmpVecB.y, WHITE_KEY_TOP_Y + 0.155, pRamp),
              THREE.MathUtils.lerp(this.tmpVecB.z, Math.max(this.tmpVecB.z + 0.20 * pRamp, KEY_FRONT_Z + 0.02, guard.lastTipWorld.z + 0.44), pRamp),
            );
          } else if (oppOvr && innerOppBlocked) {
            const safeY = guardSafeLowY(guard);
            this.tmpVecB.set(
              THREE.MathUtils.lerp(this.tmpVecB.x, !rig.hasCrossover ? guard.lastTipWorld.x - rig.sign * 0.03 : guard.lastTipWorld.x + awayDir * 0.08, pRamp),
              Math.max(safeY, THREE.MathUtils.lerp(this.tmpVecB.y, safeY, pRamp)),
              THREE.MathUtils.lerp(this.tmpVecB.z, Math.max(this.tmpVecB.z + (blocked ? 0.34 : 0.24) * pRamp, KEY_FRONT_Z - 0.05), pRamp),
            );
          } else {
            const cInX = awayDir === 1 ? Math.min(this.tmpVecB.x, guard.lastTipWorld.x - rig.sign * 0.065) : Math.max(this.tmpVecB.x, guard.lastTipWorld.x - rig.sign * 0.065);
            const wantZ = oppOvr ? Math.max(this.tmpVecB.z + (blocked ? 0.34 : 0.24) * pRamp, guard.lastTipWorld.z + 0.46) : Math.min(KEY_FRONT_Z - 0.04, Math.max(this.tmpVecB.z + (blocked ? 0.34 : 0.24) * pRamp, guard.lastJ1World.z + 0.42));
            const wantY = Math.max(WHITE_KEY_TOP_Y + (oppOvr ? 0.36 : 0.34), guard.lastTipWorld.y + (oppOvr ? 0.31 : 0.25), guard.lastJ1World.y + 0.24, guard.lastJ0World.y + 0.25, oppOvr ? 0 : this.tmpVecB.y);
            this.tmpVecB.set(THREE.MathUtils.lerp(this.tmpVecB.x, cInX, pRamp), Math.max(guard.lastTipWorld.y + (oppOvr ? 0.18 : 0.24), THREE.MathUtils.lerp(this.tmpVecB.y, wantY, pRamp)), THREE.MathUtils.lerp(this.tmpVecB.z, wantZ, pRamp));
          }
        } else if (oppOvr) {
          const lowY = WHITE_KEY_TOP_Y + 0.145;
          this.tmpVecB.set(
            THREE.MathUtils.lerp(this.tmpVecB.x, rig.hasCrossover && guard.lastJ2World.y - lowY >= 0.05 ? guard.lastTipWorld.x + awayDir * 0.14 : finalX, pRamp),
            THREE.MathUtils.lerp(this.tmpVecB.y, lowY, pRamp),
            THREE.MathUtils.lerp(this.tmpVecB.z, Math.max(this.tmpVecB.z + 0.44, KEY_FRONT_Z - 0.06), pRamp),
          );
        } else if (rigUpper) {
          this.tmpVecB.z = THREE.MathUtils.lerp(this.tmpVecB.z, Math.max(this.tmpVecB.z + (blocked ? 0.24 : 0.16) * pRamp, guard.lastTipWorld.z + 0.22 * pRamp), pRamp);
          this.tmpVecB.y = THREE.MathUtils.lerp(this.tmpVecB.y, Math.max(this.tmpVecB.y + pen + 0.12 * pRamp, guard.lastJ0World.y - 0.02), pRamp);
        } else {
          this.tmpVecB.z = THREE.MathUtils.lerp(this.tmpVecB.z, Math.min(KEY_FRONT_Z - 0.04, Math.max(this.tmpVecB.z + (blocked ? 0.34 : 0.24) * pRamp, KEY_BACK_Z + BLACK_KEY_DEPTH + 0.10)), pRamp);
          this.tmpVecB.y = THREE.MathUtils.lerp(this.tmpVecB.y, Math.max(this.tmpVecB.y, WHITE_KEY_TOP_Y + 0.20), pRamp);
        }
      } else if (oppOvr) {
        this.tmpVecB.z = THREE.MathUtils.lerp(this.tmpVecB.z, Math.min(Math.max(this.tmpVecB.z + (blocked ? 0.52 : 0.45) * pRamp, KEY_FRONT_Z - 0.28), ch.lastJ0World.z - 0.28), pRamp);
      } else this.tmpVecB.z += (blocked ? 0.18 : 0.12) * pRamp;

      const clampUpperThumb = () => {
        if (rigUpper) { this.tmpVecB.y = Math.max(this.tmpVecB.y, other.palmCenter.y + 0.22, ch.lastJ0World.y + 0.14); this.tmpVecB.z = Math.min(this.tmpVecB.z, ch.lastJ0World.z - 0.72); }
        if (ch.isThumb && guard?.isActive && guard.lastIsBlack && this.tmpVecB.y >= guard.lastJ0World.y + 0.14) {
          const minR = (ch.lengths[0] + ch.lengths[1] + ch.lengths[2]) * 0.75 * HAND_SCALE;
          this.tmpVecB.z = Math.min(this.tmpVecB.z, ch.lastJ0World.z - Math.sqrt(Math.max(0.16, minR * minR - (this.tmpVecB.y - ch.lastJ0World.y) ** 2 - (this.tmpVecB.x - ch.lastJ0World.x) ** 2)));
        }
      };

      const tuckMaxSplay = ch.isThumb ? ACTIVE_MAX_SPLAY_RAD[1] : ACTIVE_MAX_SPLAY_RAD[ch.finger] - 0.02;
      const tuckPhi = oppOvr && !ch.isThumb ? Math.max(phis[idx], 1.15) : phis[idx];
      clampUpperThumb();
      this.solveIdleChainAtWorld(rig, ch, this.tmpVecB, scaleX, invScaleX, margins[idx], tuckPhi, tuckMaxSplay);

      if (thumbBehind && guard) {
        const s0Pen = this.evalIntraPairPen(ch, guard, true, 0.014);
        if (s0Pen > 0.002) {
          const s0R = THREE.MathUtils.smoothstep(s0Pen, 0.002, 0.020);
          if (guard.isActive) {
            if (oppOvr && innerOppBlocked) {
              const sy = guardSafeLowY(guard);
              this.tmpVecB.set(THREE.MathUtils.lerp(ch.lastTipWorld.x, guard.lastTipWorld.x + awayDir * 0.10, s0R), Math.max(sy, THREE.MathUtils.lerp(ch.lastTipWorld.y, sy, s0R)), THREE.MathUtils.lerp(ch.lastTipWorld.z, Math.max(ch.lastTipWorld.z + s0Pen + 0.24, KEY_FRONT_Z - 0.05), s0R));
            } else if (!oppOvr && guard.lastIsBlack && guard.lastJ0World.y >= WHITE_KEY_TOP_Y + 0.34) {
              const lowY = Math.max(WHITE_KEY_TOP_Y + 0.155, Math.min(guard.lastJ1World.y - 0.17, guard.lastJ0World.y - 0.19));
              const minT = (ch.lengths[0] + ch.lengths[1] + ch.lengths[2]) * 0.76 * HAND_SCALE;
              const wx = THREE.MathUtils.lerp(ch.lastTipWorld.x, guard.lastTipWorld.x - rig.sign * WHITE_KEY_PITCH * 0.90, s0R);
              this.tmpVecB.set(wx, lowY, Math.min(KEY_FRONT_Z + 0.04, ch.lastJ0World.z - Math.sqrt(Math.max(0.16, minT * minT - (lowY - ch.lastJ0World.y) ** 2 - (wx - ch.lastJ0World.x) ** 2))));
            } else {
              this.tmpVecB.set(THREE.MathUtils.lerp(ch.lastTipWorld.x, guard.lastTipWorld.x - rig.sign * 0.075, s0R), THREE.MathUtils.lerp(ch.lastTipWorld.y, Math.max(WHITE_KEY_TOP_Y + 0.37, guard.lastTipWorld.y + 0.315, guard.lastJ1World.y + 0.24, guard.lastJ0World.y + 0.25), s0R), THREE.MathUtils.lerp(ch.lastTipWorld.z, Math.max(ch.lastTipWorld.z + s0Pen + 0.24, KEY_FRONT_Z - 0.06), s0R));
            }
          } else if (rigUpper) {
            this.tmpVecB.set(THREE.MathUtils.lerp(ch.lastTipWorld.x, guard.lastTipWorld.x + rig.sign * 0.12, s0R), THREE.MathUtils.lerp(ch.lastTipWorld.y, Math.max(WHITE_KEY_TOP_Y + 0.24, rig.palmCenter.y - 0.08, guard.lastJ0World.y - 0.02), s0R), THREE.MathUtils.lerp(ch.lastTipWorld.z, Math.max(ch.lastTipWorld.z + s0Pen + 0.18, guard.lastTipWorld.z + 0.20), s0R));
          } else {
            this.tmpVecB.set(THREE.MathUtils.lerp(ch.lastTipWorld.x, guard.lastTipWorld.x + rig.sign * 0.14, s0R), Math.max(ch.lastTipWorld.y, WHITE_KEY_TOP_Y + 0.20), THREE.MathUtils.lerp(ch.lastTipWorld.z, Math.min(KEY_FRONT_Z - 0.04, Math.max(ch.lastTipWorld.z + s0Pen + 0.22, KEY_FRONT_Z - 0.08)), s0R));
          }
          clampUpperThumb();
          this.solveIdleChainAtWorld(rig, ch, this.tmpVecB, scaleX, invScaleX, margins[idx], tuckPhi, tuckMaxSplay);
        }
        if (!guard.isActive && !oppOvr) {
          const gIdx = guard.finger - 1;
          this.tmpVecB.set(Math.max(guard.lastTipWorld.x * rig.sign, (ch.lastTipWorld.x + rig.sign * 0.08) * rig.sign) * rig.sign, Math.max(guard.lastTipWorld.y, ch.lastTipWorld.y + 0.25), Math.min(guard.lastTipWorld.z, ch.lastTipWorld.z - 0.16));
          this.solveIdleChainAtWorld(rig, guard, this.tmpVecB, scaleX, invScaleX, margins[gIdx], phis[gIdx], ACTIVE_MAX_SPLAY_RAD[guard.finger] - 0.02);
          if (Math.abs(guard.lastTipWorld.y - ch.lastTipWorld.y) < 0.175) {
            this.tmpVecB.set(ch.lastTipWorld.x, Math.min(ch.lastTipWorld.y, guard.lastTipWorld.y - 0.185), ch.lastTipWorld.z);
            this.solveIdleChainAtWorld(rig, ch, this.tmpVecB, scaleX, invScaleX, margins[idx], tuckPhi, tuckMaxSplay);
          }
        }
      }

      this.enforceInterFingerSeparation(rig, other, scaleX, invScaleX, margins, phis, rig.hasCrossover && oppOvr, oppOvr, thumbBehind);
      const afterH = findHit();
      if (ch.isActive || afterH.worstPen <= 0.008 || !((rig.hand === 'left' && afterH.fL === idx) || (rig.hand === 'right' && afterH.fR === idx))) return;

      let bestScore = afterH.worstPen + Math.max(0, this.evalChainSelfDefect(rig, idx, true) - 0.006) * 2.5;
      let bestX = ch.lastTipWorld.x, bestY = ch.lastTipWorld.y, bestZ = ch.lastTipWorld.z;
      const totalL = (ch.lengths[0] + ch.lengths[1] + ch.lengths[2]) * HAND_SCALE, extR = totalL * 0.93;
      const prevCh = idx > 0 ? rig.chains[idx - 1] : null, nextCh = idx < 4 ? rig.chains[idx + 1] : null;
      let loX = -Infinity, hiX = Infinity;
      if (prevCh && (prevCh.isActive || idx >= 2 || (!rig.hasCrossover && idx === 1))) {
        const bx = prevCh.lastTipWorld.x + rig.sign * (idx >= 2 ? WHITE_KEY_PITCH * 0.58 : 0.04);
        if (rig.sign === 1) loX = Math.max(loX, bx); else hiX = Math.min(hiX, bx);
      }
      if (nextCh && (nextCh.isActive || idx >= 1 || (!rig.hasCrossover && idx === 0))) {
        const bx = nextCh.lastTipWorld.x - rig.sign * (idx >= 1 ? WHITE_KEY_PITCH * 0.58 : 0.04);
        if (rig.sign === 1) hiX = Math.min(hiX, bx); else loX = Math.max(loX, bx);
      }
      const clX = (x: number) => (loX <= hiX ? THREE.MathUtils.clamp(x, loX, hiX) : 0.5 * (loX + hiX));
      const lowFlatY = WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT + 0.11, blkY18 = WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT + 0.18;
      const j0 = ch.lastJ0World, t0 = ch.lastTipWorld, frontC = KEY_FRONT_Z - 0.02, frontT = KEY_FRONT_Z + 0.08;

      const lowCands: Array<[number, number, number]> = [
        [clX(j0.x + awayDir * 0.18), lowFlatY, j0.z - totalL * 0.98], [clX(j0.x + awayDir * 0.32), lowFlatY, j0.z - totalL * 0.96],
        [clX(j0.x), lowFlatY, j0.z - totalL * 0.985], [clX(j0.x - awayDir * 0.22), lowFlatY, j0.z - totalL * 0.97],
        [clX(j0.x + awayDir * 0.22), WHITE_KEY_TOP_Y + 0.17, Math.min(frontC, j0.z - totalL * 0.94)],
        [clX(t0.x + awayDir * 0.18), blkY18, j0.z - totalL * 0.94], [clX(t0.x), blkY18, j0.z - totalL * 0.94], [clX(t0.x - awayDir * 0.18), blkY18, j0.z - totalL * 0.94],
        [clX(t0.x + awayDir * 0.28), WHITE_KEY_TOP_Y + 0.18, Math.min(frontC, j0.z - extR * 0.84)], [clX(t0.x - awayDir * 0.34), WHITE_KEY_TOP_Y + 0.22, Math.min(frontC, j0.z - extR * 0.88)],
      ];
      const highCands: Array<[number, number, number]> = [
        [clX(j0.x + awayDir * 0.14), j0.y + totalL * 0.69, j0.z - totalL * 0.71], [clX(t0.x), j0.y + totalL * 0.69, j0.z - totalL * 0.71],
        [clX(j0.x), j0.y + 0.52, j0.z - extR * 0.65], [clX(t0.x + awayDir * 0.28), j0.y + 0.46, j0.z - extR * 0.72],
        [clX(t0.x - awayDir * 0.28), j0.y + 0.46, j0.z - extR * 0.72], [clX(t0.x + awayDir * 0.46), j0.y + 0.36, j0.z - extR * 0.78],
        [clX(t0.x - awayDir * 0.46), j0.y + 0.36, j0.z - extR * 0.78], [clX(j0.x - awayDir * 0.36), j0.y + 0.24, j0.z - extR * 0.88],
      ];
      const cands: Array<[number, number, number]> = ch.isThumb ? [
        [clX(j0.x + awayDir * 0.24), WHITE_KEY_TOP_Y + 0.165, Math.min(frontT, j0.z - totalL * 0.84)],
        [clX(j0.x + awayDir * 0.40), WHITE_KEY_TOP_Y + 0.165, Math.min(frontT, j0.z - totalL * 0.80)],
        [clX(j0.x + awayDir * 0.16), WHITE_KEY_TOP_Y + 0.165, Math.min(frontT, j0.z - totalL * 0.90)],
        [clX(j0.x + awayDir * 0.20), j0.y + totalL * 0.69, j0.z - totalL * 0.71], [clX(j0.x + awayDir * 0.34), j0.y + totalL * 0.69, j0.z - totalL * 0.71],
        [clX(j0.x - awayDir * 0.16), WHITE_KEY_TOP_Y + 0.165, Math.min(frontT, j0.z - totalL * 0.88)],
        [clX(t0.x + awayDir * 0.28), lowFlatY, j0.z - totalL * 0.96], [clX(t0.x), j0.y + totalL * 0.69, j0.z - totalL * 0.71], [clX(j0.x + awayDir * 0.36), j0.y + 0.36, j0.z - extR * 0.78],
      ] : rig.palmCenter.y > other.palmCenter.y + 0.14 ? highCands : oppOvr ? lowCands : [...lowCands, ...highCands];

      for (const [cx, cy, cz] of cands) {
        this.tmpVecB.set(cx, cy, cz);
        this.solveIdleChainAtWorld(rig, ch, this.tmpVecB, scaleX, invScaleX, margins[idx], phis[idx], tuckMaxSplay, 1, true);
        const hc = findHit(), sp = this.evalChainSelfDefect(rig, idx, true), sc = hc.worstPen + Math.max(0, sp - 0.006) * 2.5;
        if (sc < bestScore - 0.002) { bestScore = sc; bestX = ch.lastTipWorld.x; bestY = ch.lastTipWorld.y; bestZ = ch.lastTipWorld.z; if (hc.worstPen <= 0.005 && sp <= 0.006) break; }
      }
      this.tmpVecB.set(bestX, bestY, bestZ);
      this.solveIdleChainAtWorld(rig, ch, this.tmpVecB, scaleX, invScaleX, margins[idx], phis[idx], tuckMaxSplay, 1, true);

      const penPre = findHit().worstPen, selfPre = this.evalChainSelfDefect(rig, idx, true);
      const saved = rig.chains.map((c) => ({
        s1: c.solvedJ1Aligned.clone(), s2: c.solvedJ2Aligned.clone(), sT: c.solvedTipAligned.clone(),
        w1: c.lastJ1World.clone(), w2: c.lastJ2World.clone(), wT: c.lastTipWorld.clone(),
        ang: [c.lastSplayUsedDeg, c.lastTheta0Deg, c.lastTheta1Deg, c.lastTheta2Deg, c.lastPipBendDeg, c.lastDipBendDeg, c.lastDeltaYawDeg] as const,
      }));
      this.enforceInterFingerSeparation(rig, other, scaleX, invScaleX, margins, phis, false, oppOvr, thumbBehind);
      if (findHit().worstPen > Math.max(0.006, penPre + 0.003) && selfPre <= 0.0065) {
        for (let ci = 0; ci < 5; ci++) {
          const c = rig.chains[ci];
          if (c.isActive) continue;
          const sv = saved[ci];
          c.solvedJ1Aligned.copy(sv.s1); c.solvedJ2Aligned.copy(sv.s2); c.solvedTipAligned.copy(sv.sT);
          c.lastJ1World.copy(sv.w1); c.lastJ2World.copy(sv.w2); c.lastTipWorld.copy(sv.wT);
          [c.lastSplayUsedDeg, c.lastTheta0Deg, c.lastTheta1Deg, c.lastTheta2Deg, c.lastPipBendDeg, c.lastDipBendDeg, c.lastDeltaYawDeg] = sv.ang;
          c.bonesDirty = true;
        }
      }
    };

    const tuckCollidingIdle = (maxP: number, thr = 0.005) => {
      for (let pt = 0; pt < maxP; pt++) {
        const ph = findHit();
        if (ph.worstPen <= thr || ph.kind === 'pp') break;
        const li = ph.fL >= 0 && !left.chains[ph.fL].isActive, ri = ph.fR >= 0 && !right.chains[ph.fR].isActive;
        if (!li && !ri) break;
        if (li) tuckIdleFinger(left, right, ph.fL, ph.worstPen);
        if (ri) tuckIdleFinger(right, left, ph.fR, ph.worstPen);
      }
    };

    const nudgePalmX = (rig: HandRig, dir: 1 | -1, stepX: number, allowYaw: boolean, yawStep: number, yawLim: number, widen: boolean, zBias: number) => {
      const spr = widen ? MAX_PALM_SPREAD_X : rig.currentPalmSpreadX;
      if (allowYaw) {
        const cy = THREE.MathUtils.clamp(rig.currentYaw + dir * yawStep, -yawLim, yawLim);
        const cY = this.computeSplayConeInterval(rig, spr, cy, rig.palmCenter.z, rig.palmCenter.y, zBias);
        if (cY.loX <= cY.hiX) rig.currentYaw = cy;
      }
      const cone = this.computeSplayConeInterval(rig, spr, rig.currentYaw, rig.palmCenter.z, rig.palmCenter.y, zBias);
      if (cone.loX > cone.hiX) return;
      if (widen) rig.currentPalmSpreadX = spr;
      let nextX = THREE.MathUtils.clamp(rig.palmCenter.x + dir * stepX, cone.loX, cone.hiX);
      if (!rig.activeByFinger[1] && rig.activeByFinger[2] && !rig.hasCrossover) {
        const f2X = getCachedKeySpec(rig.activeByFinger[2]!.midi).x;
        nextX = rig.sign === -1 ? Math.max(nextX, f2X - WHITE_KEY_PITCH * 4.10) : Math.min(nextX, f2X + WHITE_KEY_PITCH * 4.10);
      }
      rig.palmCenter.x = nextX;
    };

    const headroom = (r: HandRig) => r.activeNotes.length === 0 ? 10 : Math.max(0, this.computeMaxSafePalmY(r) - r.palmCenter.y) + 0.45 * Math.max(0, r.palmCenter.z - this.computePalmZRange(r, false).minZ) - 0.12 * r.activeNotes.length;
    const primaryUpper: HandRig =
      rHard && !lHard ? left : lHard && !rHard ? right : right.hasCrossover && !left.hasCrossover ? right : left.hasCrossover && !right.hasCrossover ? left
      : !left.activeNotes.length && !lRe && right.activeNotes.length ? left : !right.activeNotes.length && !rRe && left.activeNotes.length ? right
      : this.trajectoryPlan && Math.abs(left.palmCenter.y - right.palmCenter.y) > 0.14 ? (left.palmCenter.y > right.palmCenter.y ? left : right)
      : !left.activeNotes.length && !lRe ? left : !right.activeNotes.length && !rRe ? right : lPlanted ? right : rPlanted ? left
      : (() => { const hL = headroom(left), hR = headroom(right); return hL > hR + 0.04 ? left : hR > hL + 0.04 ? right : left.palmCenter.z < right.palmCenter.z - 0.03 ? left : right; })();

    let activeKeysClose = isTrueCrossing;
    if (!activeKeysClose && left.hasActive && right.hasActive) {
      outerC: for (const ln of left.activeNotes) for (const rn of right.activeNotes) {
        if (Math.abs(getCachedKeySpec(rn.midi).x - getCachedKeySpec(ln.midi).x) < WHITE_KEY_PITCH * 1.65) { activeKeysClose = true; break outerC; }
      }
    }

    let lastBiasL = 0, lastBiasR = 0;
    const runPass4Role = (upper: HandRig, lower: HandRig, maxIters: number, allowFrozen = false): number => {
      for (let it = 0; it < maxIters; it++) {
        const hit = findHit();
        if (hit.worstPen <= 0.006) return hit.worstPen;

        if ((it < 3 || hit.worstPen < 0.05) && hit.kind !== 'pp') {
          const li = hit.fL >= 0 && !left.chains[hit.fL].isActive, ri = hit.fR >= 0 && !right.chains[hit.fR].isActive;
          if (li || ri) {
            if ((lPlanted || lHard) && ri) {
              tuckIdleFinger(right, left, hit.fR, hit.worstPen);
              const af = findHit();
              if (af.worstPen < hit.worstPen - 0.012 || af.worstPen <= 0.006) continue;
              if (li) tuckIdleFinger(left, right, hit.fL, af.worstPen);
            } else if ((rPlanted || rHard) && li) {
              tuckIdleFinger(left, right, hit.fL, hit.worstPen);
              const af = findHit();
              if (af.worstPen < hit.worstPen - 0.012 || af.worstPen <= 0.006) continue;
              if (ri) tuckIdleFinger(right, left, hit.fR, af.worstPen);
            } else {
              if (li) tuckIdleFinger(left, right, hit.fL, hit.worstPen);
              if (ri) tuckIdleFinger(right, left, hit.fR, hit.worstPen);
            }
            if (findHit().worstPen < hit.worstPen - 0.012) continue;
          }
        }

        const useBias = activeKeysClose || it >= 2 || hit.kind === 'pp';
        const uPlanted = upper === left ? lPlanted : rPlanted, loPlanted = lower === left ? lPlanted : rPlanted;
        const uHard = upper === left ? lHard : rHard, loHard = lower === left ? lHard : rHard;
        const uLock = uHard && !loHard ? (!allowFrozen || it < 7) : (!allowFrozen && uPlanted);
        const loLock = loHard && !uHard ? (!allowFrozen || it < 7) : (!allowFrozen && loPlanted);
        const keepBehind = !uLock && loPlanted && upper.palmCenter.z > lower.palmCenter.z + 0.12;
        const biasL = !useBias ? 0 : upper === left ? (keepBehind ? 1 : -1) : (keepBehind ? -1 : 1), biasR = -biasL;
        lastBiasL = biasL; lastBiasR = biasR;

        const stepR = THREE.MathUtils.smoothstep(hit.worstPen, 0.006, 0.025);
        const zStep = Math.min(0.22, hit.worstPen * 0.95 + 0.07 * stepR);
        const uRange = this.computePalmZRange(upper, allowFrozen || hit.kind === 'pp' || !uLock);
        const candUZ = keepBehind ? Math.min(uRange.maxZ, upper.palmCenter.z + zStep * 0.65) : Math.max(uRange.minZ, upper.palmCenter.z - zStep);
        if (!uLock) {
          if (upper.hasActive) {
            if (keepBehind || allowFrozen || hit.kind === 'pp' || it >= 2) upper.palmCenter.z = candUZ;
            else {
              const c0 = this.computeSplayConeInterval(upper, upper.currentPalmSpreadX, upper.currentYaw, upper.palmCenter.z, upper.palmCenter.y, -1);
              const c1 = this.computeSplayConeInterval(upper, upper.currentPalmSpreadX, upper.currentYaw, candUZ, upper.palmCenter.y, -1);
              if (c1.loX <= c1.hiX || c1.loX - c1.hiX <= c0.loX - c0.hiX + 0.01) upper.palmCenter.z = candUZ;
            }
          } else upper.palmCenter.z = keepBehind ? Math.min(KEY_FRONT_Z + 0.55, upper.palmCenter.z + zStep * 0.65) : Math.max(KEY_BACK_Z + 0.90, upper.palmCenter.z - zStep);
        }
        const loMaxZ = this.computePalmZRange(lower, false).maxZ;
        if (!loLock && !keepBehind && (allowFrozen || !loPlanted)) lower.palmCenter.z = Math.min(lower.hasActive ? loMaxZ : KEY_FRONT_Z + 0.55, lower.palmCenter.z + zStep * 0.95);

        const sepDir = getSepDir(false), pushStep = Math.min(0.24, hit.worstPen * 0.85 + 0.06 * stepR);
        const lSoft = lHard && !rHard && (!allowFrozen || it < 7), rSoft = rHard && !lHard && (!allowFrozen || it < 7);
        const tailPush = inEndTail ? Math.min(0.012, pushStep) : pushStep * 0.65, tailLift = inEndTail ? 0.016 * stepR : 0.16 * stepR;
        const pre = this.capturePalmPair(left, right);
        for (const [rig, dir, soft, hard, planted, bias] of [
          [left, -sepDir as 1 | -1, lSoft, lHard, lPlanted, biasL],
          [right, sepDir as 1 | -1, rSoft, rHard, rPlanted, biasR],
        ] as [HandRig, 1 | -1, boolean, boolean, boolean, number][]) {
          const allowMove = !soft && ((allowFrozen && (hard ? it >= 7 : it >= 1)) || (!hard && (!planted || it >= 6)));
          if (rig.hasActive && allowMove) nudgePalmX(rig, dir, pushStep, true, allowFrozen ? 0.07 : 0.05 * stepR, 0.24, allowFrozen || (!hard && it >= 2), bias);
          else if (!rig.hasActive && !soft && (!hard || (allowFrozen && it >= 7))) { rig.palmCenter.x += dir * tailPush; rig.palmCenter.y = Math.min(WHITE_KEY_TOP_Y + 1.55, rig.palmCenter.y + tailLift); }
        }

        const liftStep = Math.min(0.24, hit.worstPen * 1.05 + 0.07 * stepR);
        const maxYNeg = this.computeMaxSafePalmY(upper, -1), maxYZero = this.computeMaxSafePalmY(upper, 0);
        const prefZero = hit.kind !== 'pp' && maxYZero > maxYNeg + 0.04;
        if (!uLock) upper.palmCenter.y = Math.min(!upper.hasActive ? WHITE_KEY_TOP_Y + 1.60 : prefZero ? maxYZero : maxYNeg, upper.palmCenter.y + liftStep);
        if (lower.hasActive && !loLock && (allowFrozen || !loPlanted)) lower.palmCenter.y = Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, lower.palmCenter.y - (allowFrozen ? Math.max(0.09, hit.worstPen * 1.5 + 0.06) : 0.07 * stepR));
        if (lPlanted && !lHard && !lSoft && it >= 6) left.palmCenter.z = Math.min(loMaxZ, left.palmCenter.z + zStep * 0.45);
        else if (rPlanted && !rHard && !rSoft && it >= 6) right.palmCenter.z = Math.min(loMaxZ, right.palmCenter.z + zStep * 0.45);

        const eBL = lSoft || (lHard && !allowFrozen) ? 0 : prefZero && upper === left ? 0 : biasL;
        const eBR = rSoft || (rHard && !allowFrozen) ? 0 : prefZero && upper === right ? 0 : biasR;
        reSolveMovedPair(pre, eBL, eBR);
        if (findHit().worstPen > 0.006) tuckCollidingIdle(3, 0.005);
      }
      return findHit().worstPen;
    };

    if (findHit().worstPen <= 0.006) return;
    tuckCollidingIdle(5, 0.005);
    const postTuck = findHit();
    if (postTuck.worstPen <= 0.006) return;
    const altUpper = primaryUpper === left ? right : left;

    if (postTuck.worstPen > 0.007) {
      const initSnap = this.capturePalmPair(left, right);
      const upper = primaryUpper, lower = altUpper, sepDir = getSepDir(true);
      let bestPen = postTuck.worstPen, bestSnap = this.capturePalmPair(left, right), bestBL = 0, bestBR = 0;

      for (let it = 0; it < 8; it++) {
        const h = findHit();
        if (h.worstPen <= 0.005) break;
        const preG = this.capturePalmPair(left, right);
        const sameFF = !isTrueCrossing && activeKeysClose && h.kind === 'ff';
        const fU = upper === left ? h.fL : h.fR, fLo = lower === left ? h.fL : h.fR;
        const uInFront = sameFF && fU >= 0 && fLo >= 0 && upper.chains[fU].lastTipWorld.z > lower.chains[fLo].lastTipWorld.z + 0.12;
        const lift = Math.min(0.14, h.worstPen + 0.03);
        const uWThumb = !isTrueCrossing && upper.activeNotes.some((n) => n.finger === 1 && !getCachedKeySpec(n.midi).isBlack && !isDeepThumbWhitePitchClass(n.midi));
        const loHardG = lower === left ? lHard : rHard, uHardG = upper === left ? lHard : rHard;
        const loPlG = lower === left ? lPlanted : rPlanted, uPlG = upper === left ? lPlanted : rPlanted;
        const uFrz = uPlG || (uHardG && !loHardG && !loPlG), loFrz = loPlG || (loHardG && !uHardG && !uPlG);
        const keepBehindG = !uFrz && loPlG && upper.palmCenter.z > lower.palmCenter.z + 0.12;

        if (!uFrz) {
          upper.palmCenter.y = Math.min(!upper.hasActive ? Math.max(WHITE_KEY_TOP_Y + 1.55, lower.palmCenter.y + 0.72) : this.computeMaxSafePalmY(upper, uWThumb ? 0 : -1), upper.palmCenter.y + lift);
          upper.palmCenter.z = uInFront || (!upper.hasActive && upper.palmCenter.z > lower.palmCenter.z + 0.08) || keepBehindG
            ? Math.min(upper.hasActive ? this.computePalmZRange(upper, false).maxZ : Math.max(upper.palmCenter.z, KEY_FRONT_Z + 0.55), upper.palmCenter.z + lift * 0.45)
            : Math.max(this.computePalmZRange(upper, !uWThumb).minZ, upper.palmCenter.z - lift * 0.6);
        }
        if (!keepBehindG && (!loFrz || (!loHardG && h.worstPen > 0.025))) {
          lower.palmCenter.z = Math.min(lower.hasActive ? this.computePalmZRange(lower, false).maxZ : Math.max(lower.palmCenter.z, KEY_FRONT_Z + 0.55), lower.palmCenter.z + lift * 0.65);
          if (lower.hasActive && !loHardG) lower.palmCenter.y = Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, lower.palmCenter.y - lift * 0.45);
        }

        const xStep = sameFF ? Math.min(0.11, h.worstPen * 0.9 + 0.035) : h.kind === 'pp' ? Math.min(0.14, h.worstPen * 1.1 + 0.04) : Math.min(0.09, h.worstPen * 0.75 + 0.025);
        const allowPlYield = sameFF && h.worstPen > 0.014;
        for (const [rig, dir, pl, hard, canW] of [
          [left, -sepDir as 1 | -1, lPlanted, lHard, h.fL !== 0 && h.kind !== 'pf'],
          [right, sepDir as 1 | -1, rPlanted, rHard, h.fR !== 0 && h.kind !== 'fp'],
        ] as [HandRig, 1 | -1, boolean, boolean, boolean][]) {
          const allowEm = !hard && h.worstPen > (sameFF ? 0.014 : 0.025);
          if (rig.hasActive && (!pl || allowPlYield) && (!hard || allowEm)) nudgePalmX(rig, dir, pl ? xStep * 0.75 : xStep, sameFF || h.worstPen > 0.02, sameFF ? 0.03 : 0.06, sameFF ? 0.10 : 0.22, allowEm && canW, 0);
          else if (!rig.hasActive && !hard && (rig.nextBeatDist >= 0.35 || h.worstPen > 0.008)) rig.palmCenter.x += dir * xStep * (rig.nextBeatDist < 0.35 ? 0.65 : 1.4);
        }

        const uBias = uInFront || keepBehindG ? 1 : -1, useGB = sameFF || h.kind === 'pp' || keepBehindG;
        const zBL = useGB && !lHard ? (upper === left ? uBias : -uBias) : 0;
        const zBR = useGB && !rHard ? (upper === right ? uBias : -uBias) : 0;
        reSolveMovedPair(preG, zBL, zBR);
        tuckCollidingIdle(5, 0.005);
        const af = findHit();
        if (af.worstPen < bestPen - 1e-4) { bestPen = af.worstPen; bestSnap = this.capturePalmPair(left, right); bestBL = zBL; bestBR = zBR; }
        else if (it >= 4 && af.worstPen >= bestPen + 0.01) break;
      }

      if (findHit().worstPen > bestPen + 1e-4) {
        this.restorePalmPair(left, right, bestSnap);
        this.reSolveRigForPalm(left, right, bestBL); this.reSolveRigForPalm(right, left, bestBR);
        tuckCollidingIdle(5, 0.005);
      }

      const afterGentle = findHit();
      if (afterGentle.worstPen > 0.006 && inEndTail) {
        for (let et = 0; et < 6; et++) {
          const he = findHit();
          if (he.worstPen <= 0.005) break;
          upper.palmCenter.y = Math.min(WHITE_KEY_TOP_Y + 1.75, upper.palmCenter.y + Math.min(0.12, he.worstPen + 0.035));
          this.reSolveRigForPalm(upper, lower, 0, true); tuckCollidingIdle(1, 0.005);
        }
      } else if (afterGentle.worstPen > 0.006) {
        const gSnap = this.capturePalmPair(left, right);
        let bestPP = Infinity, bestPSnap = gSnap, pBL = bestBL, pBR = bestBR, curBest = false;
        const attempts: Array<[HandRig, HandRig, boolean, boolean]> = [
          [primaryUpper, altUpper, false, false],
          ...(left.hasActive || right.hasActive ? ([[altUpper, primaryUpper, false, true], [primaryUpper, altUpper, true, true], [altUpper, primaryUpper, true, true]] as Array<[HandRig, HandRig, boolean, boolean]>) : []),
        ];
        for (const [u, lo, frz, rst] of attempts) {
          if (bestPP <= 0.006) break;
          curBest = false;
          if (rst) { this.restorePalmPair(left, right, initSnap); this.reSolveRigForPalm(left, right, 0); this.reSolveRigForPalm(right, left, 0); }
          const pen = runPass4Role(u, lo, 14, frz);
          if (pen < bestPP - (bestPP === Infinity ? 0 : 0.002)) { bestPP = pen; bestPSnap = this.capturePalmPair(left, right); pBL = lastBiasL; pBR = lastBiasR; curBest = true; }
        }
        if (bestPP < afterGentle.worstPen - 1e-4) {
          if (!curBest) { this.restorePalmPair(left, right, bestPSnap); this.reSolveRigForPalm(left, right, pBL); this.reSolveRigForPalm(right, left, pBR); }
        } else {
          this.restorePalmPair(left, right, gSnap); this.reSolveRigForPalm(left, right, bestBL); this.reSolveRigForPalm(right, left, bestBR);
        }
      }
    } else if (postTuck.worstPen > 0.006) runPass4Role(primaryUpper, altUpper, 10);

    tuckCollidingIdle(6, 0.006);
  }

  private enforceTwoHandThumbAndIdleSeparation(left: HandRig, right: HandRig, isPlaying: boolean): void {
    if (left.chains.length < 5 || right.chains.length < 5 || this.isHandsTrueCrossing(left, right)) return;
    let lMaxM = -Infinity, rMinM = Infinity;
    for (const n of left.activeNotes) if (n.midi > lMaxM) lMaxM = n.midi;
    for (const n of right.activeNotes) if (n.midi < rMinM) rMinM = n.midi;
    const isInterlocking = left.hasActive && right.hasActive && lMaxM >= rMinM;

    if (isPlaying && (!left.hasActive || !right.hasActive) && isClearCrossedRest(left.palmCenter.x - right.palmCenter.x, left.currentPalmSpreadX, right.currentPalmSpreadX)) return;
    if (!isPlaying && !isInterlocking && left.hasActive !== right.hasActive) {
      for (let pass = 0; pass < 2; pass++) {
        let lIn = left.chains[0].lastTipWorld.x, rIn = right.chains[0].lastTipWorld.x;
        for (let i = 1; i < 5; i++) { lIn = Math.max(lIn, left.chains[i].lastTipWorld.x); rIn = Math.min(rIn, right.chains[i].lastTipWorld.x); }
        const gap = rIn - lIn, palmKeys = (right.palmCenter.x - left.palmCenter.x) / WHITE_KEY_PITCH;
        if (!((palmKeys < 7.45 && gap < 0.52) || gap < 0.34)) break;
        const needX = Math.max(gap < 0.52 ? Math.max(0, 7.55 * WHITE_KEY_PITCH - (right.palmCenter.x - left.palmCenter.x)) : 0, Math.max(0, 0.38 - gap));
        const idleRig = !right.hasActive ? right : left;
        idleRig.palmCenter.x += idleRig.sign * needX;
        idleRig.smoothPalmCenter.x = idleRig.palmCenter.x;
        this.reSolveRigForPalm(idleRig, idleRig === right ? left : right, 0);
      }
    }

    const shiftIdleThumb = (rig: HandRig, other: HandRig, wantX: number, wantY: number, lowFirst = false) => {
      const c1 = rig.chains[0], c2 = rig.chains[1];
      if (c1.isActive) return;
      const { scaleX, invScaleX } = this.syncPalmTransform(rig, false);
      const margins = rig.hand === 'left' ? this.tmpLeftIdleMargins : this.tmpRightIdleMargins;
      const phis = rig.hand === 'left' ? this.tmpLeftDesiredPhis : this.tmpRightDesiredPhis;
      const totalL = (c1.lengths[0] + c1.lengths[1] + c1.lengths[2]) * HAND_SCALE;
      const highR = totalL * 0.945, lowR = Math.max(c1.minReachable * HAND_SCALE * 1.04, totalL * 0.88);
      const maxX = !rig.hasCrossover ? (rig.sign === 1 ? Math.min(c2.lastTipWorld.x, c2.lastJ2World.x) - 0.03 : Math.max(c2.lastTipWorld.x, c2.lastJ2World.x) + 0.03) : rig.sign * 1e6;
      const clX = THREE.MathUtils.clamp(rig.sign === 1 ? Math.min(wantX, maxX) : Math.max(wantX, maxX), rig.palmCenter.x - WHITE_KEY_PITCH * 4, rig.palmCenter.x + WHITE_KEY_PITCH * 4);
      const svX = c1.lastTipWorld.x, svY = c1.lastTipWorld.y, svZ = c1.lastTipWorld.z;
      const initPen = this.findWorstTwoHandCollision(left, right).worstPen;

      const tryPose = (cx: number, cy: number, r = highR, pocket = false) => {
        if (pocket) this.tmpVecB.set(cx, cy, Math.min(c1.lastJ0World.z - 0.26, Math.min(KEY_FRONT_Z + 0.15, Math.max(KEY_FRONT_Z + 0.06, c2.lastJ0World.z + 0.16, c2.lastTipWorld.z + 0.445))));
        else {
          const dy = THREE.MathUtils.clamp(cy - c1.lastJ0World.y, -r * 0.5, r * 0.68);
          this.tmpVecB.set(cx, c1.lastJ0World.y + dy, Math.min(KEY_FRONT_Z + 0.04, c1.lastJ0World.z - Math.sqrt(Math.max(0.09, r * r - dy * dy - (cx - c1.lastJ0World.x) ** 2))));
        }
        this.solveIdleChainAtWorld(rig, c1, this.tmpVecB, scaleX, invScaleX, margins[0], phis[0], ACTIVE_MAX_SPLAY_RAD[1] - 0.02);
        this.enforceInterFingerSeparation(rig, other, scaleX, invScaleX, margins, phis);
      };

      if (lowFirst) {
        const lowY = Math.max(WHITE_KEY_TOP_Y + 0.175, Math.min(svY, c1.lastJ0World.y + 0.06));
        const clean = () => {
          let minD = Infinity;
          for (const oc of other.chains) if (oc.isActive) minD = Math.min(minD, c1.lastTipWorld.distanceTo(oc.lastTipWorld));
          const lC = left.chains[0].lastTipWorld, rC = right.chains[0].lastTipWorld;
          const crossed = (Math.abs(lC.y - rC.y) < 0.235 && lC.x - rC.x > 0.010) || (!isInterlocking && lC.x - rC.x > -0.008);
          return !crossed && minD >= 0.325 && this.findWorstTwoHandCollision(left, right).worstPen <= Math.max(0.008, initPen + 0.002);
        };
        tryPose(clX, lowY, lowR, true); if (clean()) return;
        tryPose(clX, lowY, lowR, false); if (clean()) return;
      }
      tryPose(clX, wantY);
      if (this.findWorstTwoHandCollision(left, right).worstPen > Math.max(0.010, initPen + 0.004)) {
        tryPose(svX, Math.max(wantY, c1.lastJ0World.y + 0.42));
        if (this.findWorstTwoHandCollision(left, right).worstPen > Math.max(0.010, initPen + 0.004)) {
          this.tmpVecB.set(svX, svY, svZ);
          this.worldToLocal(rig, this.tmpVecB, invScaleX, this.tmpSolvedTipLocal);
          this.solveFingerChain(rig, c1, this.tmpSolvedTipLocal, phis[0], ACTIVE_MAX_SPLAY_RAD[1] - 0.02);
          this.applyIdleFingerClearance(rig, c1, phis[0], scaleX, invScaleX, margins[0], ACTIVE_MAX_SPLAY_RAD[1] - 0.02);
          this.cacheChainWorldJoints(rig, c1, scaleX);
        }
      }
    };

    const thumbsCrossed = () => {
      const lT = left.chains[0].lastTipWorld, rT = right.chains[0].lastTipWorld;
      const cop = Math.abs(lT.y - rT.y) < 0.235;
      return { lT, rT, cop, hit: (cop && lT.x - rT.x > 0.010) || (!isInterlocking && lT.x - rT.x > -0.008) };
    };
    const tc0 = thumbsCrossed();
    if (tc0.hit) {
      const lIdle = !left.chains[0].isActive, rIdle = !right.chains[0].isActive;
      if (rIdle && (!lIdle || right.palmCenter.y >= left.palmCenter.y)) shiftIdleThumb(right, left, tc0.lT.x + 0.05, tc0.cop ? Math.max(tc0.rT.y, tc0.lT.y + 0.27, right.chains[1].lastJ0World.y + 0.28) : tc0.rT.y, true);
      else if (lIdle) shiftIdleThumb(left, right, tc0.rT.x - 0.05, tc0.cop ? Math.max(tc0.lT.y, tc0.rT.y + 0.27, left.chains[1].lastJ0World.y + 0.28) : tc0.lT.y, true);
      const tc1 = thumbsCrossed();
      if (tc1.hit) {
        if (lIdle) shiftIdleThumb(left, right, Math.min(tc1.lT.x - 0.12, tc1.rT.x - 0.04), Math.max(tc1.lT.y, tc1.rT.y + 0.27), true);
        if (rIdle) shiftIdleThumb(right, left, Math.max(tc1.rT.x + 0.12, tc1.lT.x + 0.04), Math.max(tc1.rT.y, tc1.lT.y + 0.27), true);
      }
    }

    if (!isInterlocking) {
      for (const [rig, other] of [[left, right], [right, left]] as [HandRig, HandRig][]) {
        const t1 = rig.chains[0];
        if (t1.isActive || !other.hasActive) continue;
        let near: FingerChain | null = null, minD = Infinity;
        for (const oc of other.chains) if (oc.isActive) { const d = t1.lastTipWorld.distanceTo(oc.lastTipWorld); if (d < minD) { minD = d; near = oc; } }
        if (near && minD < 0.325) shiftIdleThumb(rig, other, near.lastTipWorld.x + rig.sign * 0.35, Math.max(t1.lastTipWorld.y, near.lastTipWorld.y + 0.35, rig.chains[1].lastJ0World.y + 0.28), true);
      }
    }
  }

  public getAuditFingertips() {
    const out: Array<{ hand: Hand; finger: number; midi: number; tipX: number; tipY: number; tipZ: number; keyX: number; keyZ: number; isBlack: boolean; errKeys: number; theta0Deg: number; theta1Deg: number; theta2Deg: number; pipBendDeg: number; dipBendDeg: number }> = [];
    for (const rig of [this.leftRig, this.rightRig]) {
      if (!rig.loaded || rig.lastMuted) continue;
      for (const ch of rig.chains) {
        if (!ch.isActive || ch.lastActiveMidi === null) continue;
        out.push({
          hand: rig.hand, finger: ch.finger, midi: ch.lastActiveMidi,
          tipX: ch.lastTipWorld.x, tipY: ch.lastTipWorld.y, tipZ: ch.lastTipWorld.z,
          keyX: ch.lastKeyX, keyZ: ch.lastKeyZ, isBlack: ch.lastIsBlack,
          errKeys: Math.abs(ch.lastTipWorld.x - ch.lastKeyX) / WHITE_KEY_PITCH,
          theta0Deg: ch.lastTheta0Deg, theta1Deg: ch.lastTheta1Deg, theta2Deg: ch.lastTheta2Deg,
          pipBendDeg: ch.lastPipBendDeg, dipBendDeg: ch.lastDipBendDeg,
        });
      }
    }
    return out;
  }

  public getAuditClearance() {
    let idleTipWhiteClip = 0, idleTipBlackClip = 0, idleJointClip = 0, activeDeepClip = 0, palmUndersideClip = 0;
    let minIdleTipClearance = Infinity, minPalmUndersideY = Infinity;
    const blackTopY = WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT;
    for (const rig of [this.leftRig, this.rightRig]) {
      if (!rig.loaded || rig.lastMuted || !rig.palmGroup.visible) continue;
      let palmMinY = Infinity;
      for (const pt of PALM_UNDERSIDE_POINTS) {
        this.tmpClearWorld.set(pt.x * rig.sign * rig.currentPalmSpreadX, pt.y, pt.z).applyQuaternion(rig.palmGroup.quaternion).add(rig.palmCenter);
        if (this.tmpClearWorld.y < palmMinY) palmMinY = this.tmpClearWorld.y;
      }
      minPalmUndersideY = Math.min(minPalmUndersideY, palmMinY);
      if (palmMinY < WHITE_KEY_TOP_Y - 1e-4) palmUndersideClip++;
      for (const ch of rig.chains) {
        const f = ch.finger;
        if (ch.isActive && ch.lastActiveMidi !== null) {
          if (ch.lastStrikeY - (ch.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[f]) > ACTIVE_DEEP_CLIP_TOLERANCE) activeDeepClip++;
        } else {
          const rX = FINGER_FOOTPRINT_RX[f], rZ = FINGER_FOOTPRINT_RZ[f];
          const sT = getKeySurfaceHeightAt(ch.lastTipWorld.x, ch.lastTipWorld.z, rX, rZ), tipBot = ch.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[f];
          if (sT > 0) {
            minIdleTipClearance = Math.min(minIdleTipClearance, tipBot - sT);
            if (tipBot < WHITE_KEY_TOP_Y - 1e-4) idleTipWhiteClip++;
            if (sT > WHITE_KEY_TOP_Y + 0.01 && tipBot < blackTopY - 1e-4) idleTipBlackClip++;
          }
          const s2 = getKeySurfaceHeightAt(ch.lastJ2World.x, ch.lastJ2World.z, rX, rZ * 0.75);
          const s1 = getKeySurfaceHeightAt(ch.lastJ1World.x, ch.lastJ1World.z, rX, rZ * 0.75);
          if ((s2 > 0 && ch.lastJ2World.y - FINGER_J2_SKIN_RADIUS[f] < s2 - 1e-4) || (s1 > 0 && ch.lastJ1World.y - FINGER_J1_SKIN_RADIUS[f] < s1 - 1e-4)) idleJointClip++;
        }
      }
    }
    return {
      idleTipWhiteClip, idleTipBlackClip, idleJointClip, activeDeepClip, palmUndersideClip,
      minIdleTipClearance: Number.isFinite(minIdleTipClearance) ? +minIdleTipClearance.toFixed(4) : 0,
      minPalmUndersideY: Number.isFinite(minPalmUndersideY) ? +minPalmUndersideY.toFixed(4) : 0,
    };
  }

  public getAuditBiomechanics() {
    let nonThumbOrderInversion = 0, thumbFingerIllegalCross = 0, fingerCapsuleSelfIntersect = 0;
    let sameKeyMultiFinger = 0, excessiveMcpSplay = 0, palmOverStretch = 0;
    let twoHandCollision = 0, activeBlackKeySideClip = 0, activeFloat = 0, maxSpreadX = 1.0;

    for (const rig of [this.leftRig, this.rightRig]) {
      if (!rig.loaded || rig.lastMuted || !rig.palmGroup.visible || rig.chains.length < 5) continue;
      maxSpreadX = Math.max(maxSpreadX, rig.currentPalmSpreadX);
      if (rig.currentPalmSpreadX > 1.25 + 1e-4) palmOverStretch++;
      for (const ch of rig.chains) {
        const f = ch.finger;
        if (Math.abs(ch.lastDeltaYawDeg) > SPLAY_LIMIT_DEG[f] + 0.5) excessiveMcpSplay++;
        if (ch.isActive && ch.lastActiveMidi !== null) {
          if (ch.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[f] - ch.lastStrikeY > 0.035) activeFloat++;
          if (!ch.lastIsBlack && checkBlackKeySideClip(ch.lastTipWorld, ch.lastJ2World, ch.lastJ1World, f) > 0.012) activeBlackKeySideClip++;
        }
      }
      for (let f = 2; f <= 4; f++) if (this.nonThumbOrderGap(rig, f) < -0.012) nonThumbOrderInversion++;
      if (!rig.hasCrossover) {
        const c1 = rig.chains[0];
        for (let k = 1; k < 5; k++) {
          const ck = rig.chains[k];
          if (((ck.lastTipWorld.x - c1.lastTipWorld.x) * rig.sign < -0.02 || (ck.lastJ2World.x - c1.lastJ2World.x) * rig.sign < -0.02) && Math.abs(ck.lastTipWorld.y - c1.lastTipWorld.y) < 0.16) thumbFingerIllegalCross++;
        }
      }
      for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
        const cA = rig.chains[i], cB = rig.chains[j];
        if (this.evalIntraPairPen(cA, cB, j === i + 1, 0, true) > 0.008) fingerCapsuleSelfIntersect++;
        if (Math.abs(cB.lastTipWorld.x - cA.lastTipWorld.x) < WHITE_KEY_PITCH * 0.48 && Math.abs(cB.lastTipWorld.y - cA.lastTipWorld.y) < 0.28 && Math.abs(cB.lastTipWorld.z - cA.lastTipWorld.z) < 0.42) sameKeyMultiFinger++;
      }
    }

    if (this.leftRig.loaded && this.rightRig.loaded && !this.leftRig.lastMuted && !this.rightRig.lastMuted && this.leftRig.palmGroup.visible && this.rightRig.palmGroup.visible && this.leftRig.chains.length === 5 && this.rightRig.chains.length === 5) {
      outer2H: for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
        if (this.maxTwoHandPairPen(this.leftRig.chains[i], this.rightRig.chains[j]) > 0.015) { twoHandCollision++; break outer2H; }
      }
    }
    return {
      nonThumbOrderInversion, thumbFingerIllegalCross, fingerCapsuleSelfIntersect, sameKeyMultiFinger,
      excessiveMcpSplay, palmOverStretch, twoHandCollision, activeBlackKeySideClip, activeFloat,
      maxSpreadX: +maxSpreadX.toFixed(3),
    };
  }

  public getAuditKinematics() {
    const tips: Array<{ hand: Hand; finger: number; active: boolean; x: number; y: number; z: number }> = [];
    for (const rig of [this.leftRig, this.rightRig]) {
      if (!rig.loaded || rig.lastMuted) continue;
      for (const ch of rig.chains) tips.push({ hand: rig.hand, finger: ch.finger, active: ch.isActive, x: ch.lastTipWorld.x, y: ch.lastTipWorld.y, z: ch.lastTipWorld.z });
    }
    return {
      leftSettled: this.leftRig.lastSettled, rightSettled: this.rightRig.lastSettled,
      leftActive: this.leftRig.hasActive, rightActive: this.rightRig.hasActive,
      leftPalm: [this.leftRig.palmCenter.x, this.leftRig.palmCenter.y, this.leftRig.palmCenter.z] as [number, number, number],
      rightPalm: [this.rightRig.palmCenter.x, this.rightRig.palmCenter.y, this.rightRig.palmCenter.z] as [number, number, number],
      tips,
    };
  }

  /**
   * Read-only GPU matrix truth probe (never calls updateMatrixWorld or skeleton.update).
   * Exposes the exact palmGroup.matrixWorld, bone.matrixWorld, and skeleton.boneMatrices
   * buffers consumed by WebGLRenderer so E2E audits cannot be fooled by CPU shadow fields.
   */
  public getAuditGpuMatrices() {
    const reconstructBoneWorldPos = (
      skel: THREE.Skeleton,
      boneIdx: number,
    ): [number, number, number] | null => {
      const bm = skel.boneMatrices;
      const inv = skel.boneInverses[boneIdx];
      if (!bm || !inv || boneIdx < 0 || (boneIdx + 1) * 16 > bm.length) return null;
      const base = boneIdx * 16;
      let nonZero = false;
      for (let k = 0; k < 16; k++) {
        if (bm[base + k] !== 0) {
          nonZero = true;
          break;
        }
      }
      if (!nonZero) return null;
      const matBone = new THREE.Matrix4().fromArray(bm, base);
      const matBind = inv.clone().invert();
      matBone.multiply(matBind);
      const e = matBone.elements;
      return [e[12], e[13], e[14]];
    };

    const readHand = (rig: HandRig) => {
      const m = rig.palmGroup.matrixWorld.elements;
      const palmMatrixWorld = Array.from(m);
      const palmMatrixWorldPos: [number, number, number] = [m[12], m[13], m[14]];

      let skinnedMesh: THREE.SkinnedMesh | null = null;
      if (rig.armature) {
        rig.armature.traverse((obj) => {
          const sm = obj as THREE.SkinnedMesh;
          if (sm.isSkinnedMesh && sm.skeleton) {
            if (!skinnedMesh || obj.name.startsWith('HandGlass_')) {
              skinnedMesh = sm;
            }
          }
        });
      }

      const skeleton = skinnedMesh ? (skinnedMesh as THREE.SkinnedMesh).skeleton : null;
      let wristBoneWorldPos: [number, number, number] | null = null;
      let boneMatrixPalmPos: [number, number, number] | null = null;
      let boneMatricesChecksum: string | null = null;
      const tipWorldFromSkeleton: Array<{
        finger: number;
        boneWorld: [number, number, number];
        boneMatrixWorld: [number, number, number] | null;
      }> = [];

      if (skeleton) {
        const wristIdx = skeleton.bones.findIndex((b) => b.name === 'wrist');
        if (wristIdx >= 0) {
          const we = skeleton.bones[wristIdx].matrixWorld.elements;
          wristBoneWorldPos = [we[12], we[13], we[14]];
          boneMatrixPalmPos = reconstructBoneWorldPos(skeleton, wristIdx);
        }

        if (skeleton.boneMatrices && skeleton.boneMatrices.length > 0) {
          let h1 = 0x811c9dc5;
          let h2 = 0x9e3779b9;
          const count = Math.min(skeleton.bones.length * 16, skeleton.boneMatrices.length);
          for (let i = 0; i < count; i++) {
            const q = Math.round(skeleton.boneMatrices[i] * 10000) | 0;
            h1 = Math.imul(h1 ^ q, 0x01000193) >>> 0;
            h2 = Math.imul(h2 ^ (q + i), 0x85ebca6b) >>> 0;
          }
          boneMatricesChecksum = `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
        }

        for (const ch of rig.chains) {
          const tipBone = ch.bones[3];
          const te = tipBone.matrixWorld.elements;
          const tipIdx = skeleton.bones.indexOf(tipBone);
          tipWorldFromSkeleton.push({
            finger: ch.finger,
            boneWorld: [te[12], te[13], te[14]],
            boneMatrixWorld: tipIdx >= 0 ? reconstructBoneWorldPos(skeleton, tipIdx) : null,
          });
        }
      }

      return {
        loaded: rig.loaded,
        visible: rig.palmGroup.visible && !rig.lastMuted,
        palmMatrixWorld,
        palmMatrixWorldPos,
        wristBoneWorldPos,
        boneMatrixPalmPos,
        boneMatricesChecksum,
        boneTextureAllocated: Boolean(skeleton?.boneTexture),
        boneCount: skeleton ? skeleton.bones.length : 0,
        tipWorldFromSkeleton,
      };
    };

    return {
      left: readHand(this.leftRig),
      right: readHand(this.rightRig),
    };
  }

  public dispose(): void {
    this.overlays.dispose();
    for (const rig of [this.leftRig, this.rightRig]) {
      rig.poses = []; rig.chordBadge = null; rig.armature = null; rig.glassMat = null; rig.uniforms = null;
      rig.chains?.splice(0); rig.activeNotes?.splice(0);
      rig.palmGroup?.clear(); rig.root?.clear();
    }
    this.leftRigSpecs = this.rightRigSpecs = this.plannedSong = this.displaySong = this.contactSong = this.chordLookup = this.trajectoryPlan = this.leftTrajState = this.rightTrajState = undefined;
    this.contacts.length = this.resolvedLeftNotes.length = this.resolvedRightNotes.length = 0;
    this.group.clear();
  }
}

export type { HandPose };
