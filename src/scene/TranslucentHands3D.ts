import type * as THREE from 'three';
import type {
  KeySignature,
  NoteEvent,
  PlaybackSnapshot,
  SongDefinition,
  VisualizerSettings,
} from '../types/piano';
import type { PianoKeyboard3D } from './PianoKeyboard3D';
import { FingeringEngine } from './hands/FingeringEngine';
import { HandRenderer3D } from './hands/HandRenderer3D';
import { TrajectoryPlanner } from './hands/TrajectoryPlanner';
import { idleFingerCurve, whiteKeyOffsetLimit } from './hands/handConstants';
import type { HandPose, HandRig, PlannedHandsResult } from './hands/handTypes';

export { idleFingerCurve, whiteKeyOffsetLimit };

const sharedFingeringEngine = new FingeringEngine();
const sharedTrajectoryPlanner = new TrajectoryPlanner();

export class TranslucentHands3D {
  private static readonly planCache = new WeakMap<
    SongDefinition,
    Partial<Record<VisualizerSettings['handMode'], PlannedHandsResult>>
  >();

  private _renderer?: HandRenderer3D;
  private readonly _maxAnisotropy: number;

  constructor(maxAnisotropy = 16) {
    this._maxAnisotropy = Math.max(1, maxAnisotropy);
    this._renderer = new HandRenderer3D(
      this._maxAnisotropy,
      false,
      TranslucentHands3D.computePlannedHands,
    );
    this.loadHandGLB(this.leftRig, '/models/hands/left.glb');
    this.loadHandGLB(this.rightRig, '/models/hands/right.glb');
  }

  private ensureRenderer(): HandRenderer3D {
    if (!this._renderer) {
      this._renderer = new HandRenderer3D(
        this._maxAnisotropy ?? 16,
        false,
        TranslucentHands3D.computePlannedHands,
      );
    }
    return this._renderer;
  }

  public get group(): THREE.Group {
    return this.ensureRenderer().group;
  }

  public get leftRig(): HandRig {
    return this.ensureRenderer().leftRig;
  }

  public set leftRig(rig: HandRig) {
    this.ensureRenderer().leftRig = rig;
  }

  public get rightRig(): HandRig {
    return this.ensureRenderer().rightRig;
  }

  public set rightRig(rig: HandRig) {
    this.ensureRenderer().rightRig = rig;
  }

  public get resolvedLeftNotes(): NoteEvent[] {
    return this.ensureRenderer().resolvedLeftNotes;
  }

  public set resolvedLeftNotes(notes: NoteEvent[]) {
    const arr = this.ensureRenderer().resolvedLeftNotes;
    arr.length = 0;
    for (let i = 0; i < notes.length; i++) arr.push(notes[i]);
  }

  public get resolvedRightNotes(): NoteEvent[] {
    return this.ensureRenderer().resolvedRightNotes;
  }

  public set resolvedRightNotes(notes: NoteEvent[]) {
    const arr = this.ensureRenderer().resolvedRightNotes;
    arr.length = 0;
    for (let i = 0; i < notes.length; i++) arr.push(notes[i]);
  }

  public get contacts(): NoteEvent[] {
    return this.ensureRenderer().contacts;
  }

  public set contacts(notes: NoteEvent[]) {
    const arr = this.ensureRenderer().contacts;
    arr.length = 0;
    for (let i = 0; i < notes.length; i++) arr.push(notes[i]);
  }

  public static computePlannedHands(
    song: SongDefinition,
    mode: VisualizerSettings['handMode'],
  ): { leftPoses: HandPose[]; rightPoses: HandPose[]; displaySong: SongDefinition } {
    let byMode = TranslucentHands3D.planCache.get(song);
    const cached = byMode?.[mode];
    if (cached) return cached;

    const solved = sharedFingeringEngine.solveForSong(song, mode);
    const trajectoryPlan = sharedTrajectoryPlanner.buildPlan(
      solved.leftPoses,
      solved.rightPoses,
      song.bpm,
      song.totalBeats,
      song.dynamics ?? [],
    );
    const result: PlannedHandsResult = {
      leftPoses: solved.leftPoses,
      rightPoses: solved.rightPoses,
      displaySong: solved.displaySong,
      trajectoryPlan,
    };

    if (!byMode) {
      byMode = {};
      TranslucentHands3D.planCache.set(song, byMode);
    }
    byMode[mode] = result;
    return result;
  }

  public initTextures(renderer: THREE.WebGLRenderer): void {
    this.ensureRenderer().initTextures(renderer);
  }

  public setSong(song: SongDefinition, renderer?: THREE.WebGLRenderer): void {
    this.ensureRenderer().setSong(song, renderer);
  }

  public loadHandGLB(rig: HandRig, url: string): void {
    this.ensureRenderer().loadHandGLB(rig, url);
  }

  public setupRigFromGLTF(rig: HandRig, sceneRoot: THREE.Object3D): void {
    this.ensureRenderer().setupRigFromGLTF(rig, sceneRoot);
  }

  public planFingers(
    rig: { hand: HandRig['hand']; sign: 1 | -1; poses: HandPose[] },
    song: SongDefinition,
    otherPoses?: HandPose[],
  ): void {
    sharedFingeringEngine.solveHand({
      hand: rig.hand,
      notes: [],
      bpm: song.bpm,
      song,
      poses: rig.poses,
      otherPoses,
    });
  }

  public contactSnapshot(
    snapshot: PlaybackSnapshot,
    song: SongDefinition,
    settings: VisualizerSettings,
  ): PlaybackSnapshot & { displaySong: SongDefinition } {
    return this.ensureRenderer().contactSnapshot(snapshot, song, settings);
  }

  public applyTwoHandCollisionAvoidance(
    left: HandRig,
    right: HandRig,
    isPlaying = false,
    currentBeat = 0,
    effectiveBpm = 120,
  ): void {
    this.ensureRenderer().applyTwoHandCollisionAvoidance(
      left,
      right,
      isPlaying,
      currentBeat,
      effectiveBpm,
    );
  }

  public findWorstTwoHandCollision(
    left: HandRig,
    right: HandRig,
  ): { worstPen: number; kind: 'ff' | 'pf' | 'fp' | 'pp'; fL: number; fR: number } {
    return this.ensureRenderer().findWorstTwoHandCollision(left, right);
  }

  public update(
    dt: number,
    snapshot: PlaybackSnapshot,
    settings: VisualizerSettings,
    keyboard: PianoKeyboard3D,
    keySignature?: KeySignature,
    preResolved?: { left: NoteEvent[]; right: NoteEvent[] },
  ): void {
    this.ensureRenderer().update(dt, snapshot, settings, keyboard, keySignature, preResolved);
  }

  public getAuditFingertips() {
    return this.ensureRenderer().getAuditFingertips();
  }

  public getAuditClearance() {
    return this.ensureRenderer().getAuditClearance();
  }

  public getAuditBiomechanics() {
    return this.ensureRenderer().getAuditBiomechanics();
  }

  public getAuditKinematics() {
    return this.ensureRenderer().getAuditKinematics();
  }

  public getAuditGpuMatrices() {
    return this.ensureRenderer().getAuditGpuMatrices();
  }

  public dispose(): void {
    if (this._renderer) {
      this._renderer.dispose();
    }
  }
}

/**
 * Returns the fingering-planned `SongDefinition` shared across 3D hands, waterfall, and sheet music
 * so all three views always display identical finger numbers without mutating audio score notes.
 */
export function planDisplaySongForHands(
  song: SongDefinition,
  mode: VisualizerSettings['handMode'],
): SongDefinition {
  return TranslucentHands3D.computePlannedHands(song, mode).displaySong;
}
