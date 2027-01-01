import { MidiFileParser } from '../data/MidiFileParser';
import { MusicTheory } from '../model/MusicTheory';
import {
  createEmptyPlaybackSnapshot,
  createPracticeLoopOff,
  DynamicMarking,
  Hand,
  HandPracticeMode,
  noteEndBeat,
  NoteEvent,
  PedalEvent,
  PianoScore,
  PlaybackSnapshot,
  PracticeLoop,
  PracticeLoopState,
  SongDefinition,
  VisualizerSettings,
  wrapBeatInPracticeLoop
} from '../model/PianoModels';
import { LeadMelodyExtractor, leadNoteEndBeat, LeadMelodyNote } from './LeadMelodyExtractor';

export interface AudioClockBridge {
  getCurrentBeat(): number;
  isPlaying(): boolean;
  isScorePedalActive(): boolean;
  hasReachedEnd(): boolean;
  getBeatsPerSecond(): number;
}

export interface PlaybackListener {
  onSnapshot?: (snapshot: PlaybackSnapshot) => void;
  onEnded?: () => void;
  onProgressTick?: (songId: string, isPlaying: boolean, currentTimeSec: number, totalTimeSec: number) => void;
}

const BEAT_EPS: number = 1e-6;
const TICK_INTERVAL_MS: number = 16;
const BACKGROUND_CHECK_INTERVAL_MS: number = 500;
const SNAPSHOT_THROTTLE_MS: number = 100;

function monotonicNowMs(): number {
  return Date.now();
}

export class PlaybackEngine {
  private song?: SongDefinition = undefined;
  private settings: VisualizerSettings = VisualizerSettings.defaultSettings();
  private audioClock?: AudioClockBridge = undefined;
  private listeners: PlaybackListener[] = [];

  private isPlayingFlag: boolean = false;
  private isBackgroundMode: boolean = false;
  private currentBeatValue: number = 0;
  private anchorMs: number = 0;
  private anchorBeat: number = 0;
  private lastSnapshotMs: number = 0;
  private lastProgressTickMs: number = 0;

  private maxNoteDuration: number = 0;
  private scorePedalActive: boolean = false;
  private manualPedalActive: boolean = false;
  private manualSostenutoActive: boolean = false;
  private manualUnaCordaActive: boolean = false;

  private practiceLoopValue: PracticeLoop = createPracticeLoopOff();
  private leadNotes: LeadMelodyNote[] = [];
  private activeLead?: LeadMelodyNote = undefined;
  private activeNotesBuffer: NoteEvent[] = [];
  private snapshotValue: PlaybackSnapshot = createEmptyPlaybackSnapshot();

  private tickTimerId?: number = undefined;
  private endLeadInSec: number = 0;

  addListener(listener: PlaybackListener): void {
    if (this.listeners.indexOf(listener) < 0) {
      this.listeners.push(listener);
    }
  }

  removeListener(listener: PlaybackListener): void {
    const idx = this.listeners.indexOf(listener);
    if (idx >= 0) {
      this.listeners.splice(idx, 1);
    }
  }

  setAudioClockBridge(bridge?: AudioClockBridge): void {
    this.audioClock = bridge;
  }

  get currentSong(): SongDefinition | undefined {
    return this.song;
  }

  get snapshot(): PlaybackSnapshot {
    return this.snapshotValue;
  }

  get isPlaying(): boolean {
    return this.isPlayingFlag;
  }

  get currentBeat(): number {
    return this.currentBeatValue;
  }

  get practiceLoop(): PracticeLoop {
    return this.practiceLoopValue;
  }

  get leadMelodyNotes(): ReadonlyArray<LeadMelodyNote> {
    return this.leadNotes;
  }

  get activeLeadNote(): LeadMelodyNote | undefined {
    return this.activeLead;
  }

  get effectivePedalActive(): boolean {
    return (this.settings.showPedal && this.scorePedalActive) || this.manualPedalActive;
  }

  get sostenutoActive(): boolean {
    return this.manualSostenutoActive;
  }

  get unaCordaActive(): boolean {
    return this.manualUnaCordaActive;
  }

  get effectiveBpm(): number {
    const baseBpm = Math.max(20.0, this.song?.meta.bpm ?? 120.0);
    const scale = Math.max(0.25, Math.min(2.0, this.settings.tempoScale));
    return baseBpm * scale;
  }

  get beatsPerSecond(): number {
    return this.effectiveBpm / 60.0;
  }

  get activeNotes(): ReadonlyArray<NoteEvent> {
    return this.activeNotesBuffer;
  }

  getActiveVelocity(midi: number): number {
    let maxVel = 0;
    for (let i = 0; i < this.activeNotesBuffer.length; i++) {
      const n = this.activeNotesBuffer[i];
      if (n.midi === midi && n.velocity > maxVel) {
        maxVel = n.velocity;
      }
    }
    return maxVel;
  }

  loadSong(song: SongDefinition): void {
    this.stopTimer();

    const sortedNotes = song.score.notes.slice().sort((a, b) => {
      if (a.startBeat !== b.startBeat) {
        return a.startBeat - b.startBeat;
      }
      return a.midi - b.midi;
    });
    const sortedPedals = MidiFileParser.separatePedalChanges(song.score.pedalEvents);
    const sortedDynamics = song.score.dynamics.slice().sort((a, b) => a.beat - b.beat);

    let maxDur = 0;
    for (let i = 0; i < sortedNotes.length; i++) {
      if (sortedNotes[i].durationBeats > maxDur) {
        maxDur = sortedNotes[i].durationBeats;
      }
    }

    const normalizedScore: PianoScore = {
      notes: sortedNotes,
      pedalEvents: sortedPedals,
      dynamics: sortedDynamics,
      totalBeats: song.score.totalBeats,
      pickupBeats: song.score.pickupBeats ?? song.meta.pickupBeats,
      timeSignatureChanges: song.score.timeSignatureChanges ?? song.meta.timeSignatureChanges,
      tempoEvents: song.score.tempoEvents,
      keySignatureChanges: song.score.keySignatureChanges
    };

    this.song = { meta: song.meta, score: normalizedScore };
    this.maxNoteDuration = maxDur;
    this.leadNotes = LeadMelodyExtractor.extractFromSong(this.song);
    this.activeLead = undefined;
    this.practiceLoopValue = createPracticeLoopOff();
    this.isPlayingFlag = false;
    this.currentBeatValue = 0;
    this.anchorBeat = 0;
    this.anchorMs = monotonicNowMs();
    this.scorePedalActive = false;

    this.updateFrameState(0);
    this.publishSnapshot(true);
  }

  applySettings(next: VisualizerSettings): void {
    const tempoChanged = Math.abs(this.settings.tempoScale - next.tempoScale) > 1e-6;
    if (this.isPlayingFlag && tempoChanged) {
      this.syncClockFromNow(monotonicNowMs());
    }
    this.settings = next.clone();
    if (this.isPlayingFlag && tempoChanged) {
      this.reanchorClock(this.currentBeatValue);
    }
    this.updateFrameState(this.currentBeatValue);
    this.publishSnapshot(true);
  }

  setBackgroundMode(inBackground: boolean): void {
    if (this.isBackgroundMode === inBackground) {
      return;
    }
    this.isBackgroundMode = inBackground;
    if (inBackground) {
      this.stopTimer();
      if (this.isPlayingFlag) {
        this.startBackgroundCompletionTimer();
      }
    } else if (this.isPlayingFlag) {
      this.syncClockFromNow(monotonicNowMs());
      this.startTimer();
      this.publishSnapshot(true);
    }
  }

  setLeadInSeconds(leadInSec: number): void {
    this.endLeadInSec = Math.max(0, leadInSec);
  }

  play(): void {
    if (this.song === undefined || this.isPlayingFlag) {
      return;
    }
    if (this.currentBeatValue >= this.song.score.totalBeats - BEAT_EPS) {
      this.currentBeatValue = this.practiceLoopValue.state === PracticeLoopState.Active
        ? this.practiceLoopValue.startBeat
        : 0;
    }
    this.isPlayingFlag = true;
    this.reanchorClock(this.currentBeatValue);
    this.scorePedalActive = this.computeScorePedalActive(this.currentBeatValue);
    this.updateFrameState(this.currentBeatValue);
    this.publishSnapshot(true);
    this.emitProgressTick(monotonicNowMs(), true);
    if (!this.isBackgroundMode) {
      this.startTimer();
    } else {
      this.startBackgroundCompletionTimer();
    }
  }

  pause(): void {
    if (!this.isPlayingFlag) {
      return;
    }
    const now = monotonicNowMs();
    this.syncClockFromNow(now);
    this.isPlayingFlag = false;
    this.stopTimer();
    this.scorePedalActive = false;
    this.updateFrameState(this.currentBeatValue);
    this.publishSnapshot(true);
    this.emitProgressTick(now, true);
  }

  togglePlay(): void {
    if (this.isPlayingFlag) {
      this.pause();
    } else {
      this.play();
    }
  }

  stop(): void {
    this.practiceLoopValue = createPracticeLoopOff();
    this.isPlayingFlag = false;
    this.stopTimer();
    this.currentBeatValue = 0;
    this.anchorBeat = 0;
    this.scorePedalActive = false;
    this.updateFrameState(0);
    this.publishSnapshot(true);
    this.emitProgressTick(monotonicNowMs(), true);
  }

  restart(): void {
    const wasPlaying = this.isPlayingFlag;
    this.seekToBeat(0);
    if (!wasPlaying) {
      this.play();
    }
  }

  seekToTimeSeconds(seconds: number): void {
    const clampedSec = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
    this.seekToBeat(clampedSec * this.beatsPerSecond);
  }

  seekToBeat(beat: number): void {
    if (this.song === undefined) {
      return;
    }
    let clamped: number;
    if (this.practiceLoopValue.state === PracticeLoopState.Active
      && (beat < this.practiceLoopValue.startBeat || beat >= this.practiceLoopValue.endBeat - BEAT_EPS)) {
      clamped = this.practiceLoopValue.startBeat;
    } else {
      clamped = Math.max(0, Math.min(this.song.score.totalBeats, beat));
    }
    this.currentBeatValue = clamped;
    this.reanchorClock(clamped);
    this.scorePedalActive = this.computeScorePedalActive(clamped);
    this.updateFrameState(clamped);
    const now = monotonicNowMs();
    this.publishSnapshot(true);
    this.emitProgressTick(now, true);
  }

  togglePracticeLoop(): void {
    if (this.song === undefined || this.song.score.totalBeats <= BEAT_EPS) {
      return;
    }
    const total = this.song.score.totalBeats;
    const now = monotonicNowMs();
    if (this.isPlayingFlag) {
      this.syncClockFromNow(now);
    }
    const beat = this.currentBeatValue;

    if (this.practiceLoopValue.state === PracticeLoopState.Off) {
      this.practiceLoopValue = {
        state: PracticeLoopState.Start,
        startBeat: Math.min(beat, Math.max(0, total - 0.25)),
        endBeat: 0
      };
    } else if (this.practiceLoopValue.state === PracticeLoopState.Start) {
      const a = this.practiceLoopValue.startBeat;
      const b = beat > a + 0.25 ? beat : Math.min(a + 8.0, total);
      this.practiceLoopValue = {
        state: PracticeLoopState.Active,
        startBeat: a,
        endBeat: b
      };
      this.currentBeatValue = a;
      this.reanchorClock(a);
    } else {
      this.practiceLoopValue = createPracticeLoopOff();
    }

    this.scorePedalActive = this.computeScorePedalActive(this.currentBeatValue);
    this.updateFrameState(this.currentBeatValue);
    this.publishSnapshot(true);
  }

  setManualPedal(active: boolean): void {
    if (this.manualPedalActive === active) {
      return;
    }
    this.manualPedalActive = active;
    this.publishSnapshot(true);
  }

  setManualSostenuto(active: boolean): void {
    if (this.manualSostenutoActive === active) {
      return;
    }
    this.manualSostenutoActive = active;
    this.publishSnapshot(true);
  }

  setManualUnaCorda(active: boolean): void {
    if (this.manualUnaCordaActive === active) {
      return;
    }
    this.manualUnaCordaActive = active;
    this.publishSnapshot(true);
  }

  getLeadInDelayMs(): number {
    return Math.round(this.endLeadInSec * 1000);
  }

  stepExternalClock(nowMs: number): void {
    if (!this.isPlayingFlag || this.song === undefined) {
      return;
    }
    const reachedEnd = this.syncClockFromNow(nowMs);
    if (reachedEnd) {
      this.finishPlayback(nowMs);
      return;
    }
    this.updateFrameState(this.currentBeatValue);
    this.emitProgressTick(nowMs, false);
    if (nowMs - this.lastSnapshotMs >= SNAPSHOT_THROTTLE_MS) {
      this.publishSnapshot(false);
    }
  }

  private reanchorClock(beat: number): void {
    this.anchorBeat = beat;
    this.anchorMs = monotonicNowMs();
  }

  private syncClockFromNow(nowMs: number): boolean {
    if (this.song === undefined) {
      return false;
    }
    const total = this.song.score.totalBeats;

    if (this.audioClock !== undefined && this.audioClock.isPlaying()) {
      if (this.audioClock.hasReachedEnd() && this.practiceLoopValue.state !== PracticeLoopState.Active) {
        this.currentBeatValue = total;
        this.scorePedalActive = false;
        return true;
      }
      const rawBeat = this.audioClock.getCurrentBeat();
      const wrapped = wrapBeatInPracticeLoop(this.practiceLoopValue, rawBeat);
      this.currentBeatValue = Math.max(0, Math.min(total, wrapped));
      this.scorePedalActive = wrapped < rawBeat
        ? this.computeScorePedalActive(wrapped)
        : this.audioClock.isScorePedalActive();
      this.anchorBeat = this.currentBeatValue;
      this.anchorMs = nowMs;
      return this.practiceLoopValue.state !== PracticeLoopState.Active && this.currentBeatValue >= total - BEAT_EPS;
    }

    const elapsedSec = Math.max(0, (nowMs - this.anchorMs) / 1000.0);
    const computed = this.anchorBeat + elapsedSec * this.beatsPerSecond;
    const wrapped = wrapBeatInPracticeLoop(this.practiceLoopValue, computed);
    this.currentBeatValue = Math.max(0, Math.min(total, wrapped));
    this.scorePedalActive = this.computeScorePedalActive(this.currentBeatValue);
    return this.practiceLoopValue.state !== PracticeLoopState.Active && this.currentBeatValue >= total - BEAT_EPS;
  }

  private finishPlayback(nowMs: number): void {
    if (!this.isPlayingFlag || this.song === undefined) {
      return;
    }
    this.currentBeatValue = this.song.score.totalBeats;
    this.isPlayingFlag = false;
    this.stopTimer();
    this.scorePedalActive = false;
    this.updateFrameState(this.currentBeatValue);
    this.publishSnapshot(true);
    this.emitProgressTick(nowMs, true);
    for (let i = 0; i < this.listeners.length; i++) {
      const listener = this.listeners[i];
      if (listener.onEnded !== undefined) {
        listener.onEnded();
      }
    }
  }

  private startTimer(): void {
    this.stopTimer();
    this.tickTimerId = setInterval(() => {
      this.stepExternalClock(monotonicNowMs());
    }, TICK_INTERVAL_MS);
  }

  private startBackgroundCompletionTimer(): void {
    this.stopTimer();
    this.tickTimerId = setInterval(() => {
      if (!this.isPlayingFlag || this.song === undefined) {
        this.stopTimer();
        return;
      }
      const nowMs = monotonicNowMs();
      const reachedEnd = this.syncClockFromNow(nowMs);
      if (reachedEnd) {
        this.finishPlayback(nowMs);
      }
    }, BACKGROUND_CHECK_INTERVAL_MS);
  }

  private stopTimer(): void {
    if (this.tickTimerId !== undefined) {
      clearInterval(this.tickTimerId);
      this.tickTimerId = undefined;
    }
  }

  private matchesHandMode(hand: Hand): boolean {
    if (this.settings.handMode === HandPracticeMode.Both) {
      return true;
    }
    return this.settings.handMode === HandPracticeMode.Right ? hand === Hand.Right : hand === Hand.Left;
  }

  private updateFrameState(beat: number): void {
    this.activeNotesBuffer = [];
    if (this.song === undefined) {
      this.activeLead = undefined;
      return;
    }
    const notes = this.song.score.notes;
    if (notes.length > 0) {
      const minStart = beat - this.maxNoteDuration - BEAT_EPS;
      const startIdx = this.lowerBoundNotes(notes, minStart);
      for (let i = startIdx; i < notes.length; i++) {
        const note = notes[i];
        if (note.startBeat > beat + BEAT_EPS) {
          break;
        }
        if (noteEndBeat(note) > beat + BEAT_EPS && this.matchesHandMode(note.hand)) {
          this.activeNotesBuffer.push(note);
        }
      }
    }
    this.activeLead = this.queryActiveLeadNote(beat);
  }

  private queryActiveLeadNote(beat: number): LeadMelodyNote | undefined {
    if (this.leadNotes.length === 0) {
      return undefined;
    }
    let low = 0;
    let high = this.leadNotes.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (this.leadNotes[mid].startBeat <= beat + BEAT_EPS) {
        low = mid + 1;
      } else {
        high = mid;
      }
    }
    const idx = low - 1;
    if (idx < 0) {
      return undefined;
    }
    const cand = this.leadNotes[idx];
    if (leadNoteEndBeat(cand) > beat + BEAT_EPS && this.matchesHandMode(cand.hand)) {
      return cand;
    }
    return undefined;
  }

  private queryCurrentDynamic(beat: number): DynamicMarking {
    if (this.song === undefined) {
      return DynamicMarking.MF;
    }
    const dynamics = this.song.score.dynamics;
    if (dynamics.length > 0) {
      let low = 0;
      let high = dynamics.length;
      while (low < high) {
        const mid = (low + high) >> 1;
        if (dynamics[mid].beat <= beat + BEAT_EPS) {
          low = mid + 1;
        } else {
          high = mid;
        }
      }
      if (low > 0) {
        return dynamics[low - 1].marking;
      }
    }
    let maxVel = 0;
    for (let i = 0; i < this.activeNotesBuffer.length; i++) {
      if (this.activeNotesBuffer[i].velocity > maxVel) {
        maxVel = this.activeNotesBuffer[i].velocity;
      }
    }
    if (maxVel > 0) {
      return MusicTheory.velocityToDynamic(maxVel);
    }
    return DynamicMarking.MF;
  }

  private computeScorePedalActive(beat: number): boolean {
    if (this.song === undefined) {
      return false;
    }
    const pedals: ReadonlyArray<PedalEvent> = this.song.score.pedalEvents;
    for (let i = 0; i < pedals.length; i++) {
      const p = pedals[i];
      if (p.startBeat > beat + BEAT_EPS) {
        break;
      }
      if (p.endBeat > beat + BEAT_EPS) {
        return true;
      }
    }
    return false;
  }

  private lowerBoundNotes(notes: ReadonlyArray<NoteEvent>, beat: number): number {
    let low = 0;
    let high = notes.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (notes[mid].startBeat < beat) {
        low = mid + 1;
      } else {
        high = mid;
      }
    }
    return low;
  }

  private emitProgressTick(nowMs: number, force: boolean): void {
    if (this.song === undefined) {
      return;
    }
    if (!force && nowMs - this.lastProgressTickMs < 1000) {
      return;
    }
    this.lastProgressTickMs = nowMs;
    const bps = Math.max(0.01, this.beatsPerSecond);
    const curSec = this.currentBeatValue / bps;
    const totalSec = this.song.score.totalBeats / bps;
    for (let i = 0; i < this.listeners.length; i++) {
      const listener = this.listeners[i];
      if (listener.onProgressTick !== undefined) {
        listener.onProgressTick(this.song.meta.id, this.isPlayingFlag, curSec, totalSec);
      }
    }
  }

  private publishSnapshot(force: boolean): void {
    const now = monotonicNowMs();
    if (!force && now - this.lastSnapshotMs < SNAPSHOT_THROTTLE_MS) {
      return;
    }
    this.lastSnapshotMs = now;

    if (this.song === undefined) {
      this.snapshotValue = createEmptyPlaybackSnapshot();
    } else {
      const bps = Math.max(0.01, this.beatsPerSecond);
      const measureInfo = MusicTheory.beatToMeasureInfo(
        this.currentBeatValue,
        this.song.meta.timeSignature,
        this.song.score.pickupBeats ?? this.song.meta.pickupBeats ?? 0,
        this.song.score.timeSignatureChanges ?? this.song.meta.timeSignatureChanges
      );
      this.snapshotValue = {
        isPlaying: this.isPlayingFlag,
        currentBeat: this.currentBeatValue,
        totalBeats: this.song.score.totalBeats,
        currentTimeSec: this.currentBeatValue / bps,
        totalTimeSec: this.song.score.totalBeats / bps,
        // [2] Share the active meter with the HUD at the same beat as the measure number.
        currentTimeSignature: measureInfo.timeSignature,
        currentMeasure: measureInfo.measure,
        currentBeatInMeasure: measureInfo.beatInMeasure,
        activeNotes: this.activeNotesBuffer.slice(),
        upcomingNotes: [],
        pedalActive: this.effectivePedalActive,
        currentDynamic: this.queryCurrentDynamic(this.currentBeatValue),
        effectiveBpm: this.effectiveBpm
      };
    }

    for (let i = 0; i < this.listeners.length; i++) {
      const listener = this.listeners[i];
      if (listener.onSnapshot !== undefined) {
        listener.onSnapshot(this.snapshotValue);
      }
    }
  }
}
