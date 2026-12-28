import {
  DEFAULT_SETTINGS,
  type DynamicMarking,
  type HandPracticeMode,
  type NoteEvent,
  type PedalEvent,
  type PlaybackSnapshot,
  type SongDefinition,
  type VisualizerSettings,
} from '../types/piano';
import { separatePedalChanges } from '../utils/scorePedal';
import {
  beatToMeasureInfo,
  getBeatsPerMeasure,
  velocityToDynamic,
} from '../utils/musicTheory';
import {
  extractLeadMelody,
  type LeadMelodyNote,
} from '../utils/leadMelody';
import { shouldRenderFrame } from '../utils/framePacer';
import {
  baseSecToBeat,
  beatToBaseSec,
  bpmAtBeat,
  createTempoMap,
  type TempoMap,
} from '../utils/tempoMap';

export type PracticeLoop = { a: number; b: number | null } | null;

export function advancePracticeLoop(loop: PracticeLoop, beat: number, totalBeats: number): PracticeLoop {
  if (!(totalBeats > 0) || !Number.isFinite(beat)) return null;
  if (!loop) return { a: Math.max(0, Math.min(beat, totalBeats - 0.25)), b: null };
  if (loop.b !== null) return null;
  const b = beat > loop.a + 0.25 ? beat : loop.a + 8;
  return { a: loop.a, b: Math.min(b, totalBeats) };
}

const EMPTY_NOTES: NoteEvent[] = [];
/** Hardware audio-clock lookahead window in seconds (immune to UI stalls). */
const LOOKAHEAD_SEC = 0.18;
/**
 * Maximum lookahead window when a background tab throttles scheduling timers
 * or falls back to main-thread setInterval. Remains at LOOKAHEAD_SEC while a
 * healthy Web Worker ticks on time so voice pools stay unpressured.
 */
const MAX_HIDDEN_LOOKAHEAD_SEC = 1.15;
/** Scheduler interval in seconds above which a hidden tab is treated as throttled. */
const HIDDEN_THROTTLE_DETECT_SEC = 0.12;
/** Scheduler timer interval driven from an off-main-thread Web Worker. */
const SCHEDULER_INTERVAL_MS = 25;
/** Tiny lead when starting/seeking so the first event lands cleanly in the future. */
const START_PREROLL_SEC = 0.018;
/** Soft phase-locked correction time constant for the visual clock (seconds). */
const VISUAL_CLOCK_PLL_TAU_SEC = 0.42;
/** Error threshold above which the visual clock hard-syncs to heard audio time. */
const VISUAL_CLOCK_HARD_SYNC_SEC = 0.12;
/** Maximum performance.now() step per visual tick (seconds). */
const VISUAL_CLOCK_MAX_DT_SEC = 0.05;
const BEAT_EPS = 1e-6;

export interface AudioClockSource {
  getCurrentTime: () => number;
  getOutputLatencySec?: () => number;
  isRunning?: () => boolean;
}

type SnapshotListener = (snapshot: PlaybackSnapshot) => void;
type NoteListener = (note: NoteEvent, when?: number) => void;
type PedalListener = (active: boolean, when?: number) => void;
type MetronomeListener = (
  isAccent: boolean,
  beatNumber: number,
  when?: number,
) => void;
type CancelScheduledListener = () => void;
type LeadNoteListener = (lead: LeadMelodyNote, when?: number) => void;
type EndedListener = () => void;

interface PedalTransition {
  beat: number;
  active: boolean;
}

function matchesHandMode(note: NoteEvent, handMode: HandPracticeMode): boolean {
  if (handMode === 'both') return true;
  return note.hand === handMode;
}

function buildPedalTransitions(pedalEvents: PedalEvent[]): PedalTransition[] {
  const transitions: PedalTransition[] = [];
  for (const { startBeat, endBeat } of pedalEvents) {
    transitions.push({ beat: startBeat, active: true });
    transitions.push({ beat: endBeat, active: false });
  }
  return transitions;
}

function createSchedulerWorker(): { worker: Worker; url: string } | null {
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return null;
  }
  let url: string | null = null;
  try {
    const source = `
let timerId = null;
self.onmessage = function (e) {
  const data = e.data;
  if (!data) return;
  if (data.cmd === 'start') {
    if (timerId !== null) clearInterval(timerId);
    const interval = typeof data.interval === 'number' && data.interval >= 5 ? data.interval : 25;
    timerId = setInterval(function () { self.postMessage('tick'); }, interval);
  } else if (data.cmd === 'stop') {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  }
};
`;
    const blob = new Blob([source], { type: 'application/javascript' });
    url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    return { worker, url };
  } catch {
    if (url) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore
      }
    }
    return null;
  }
}

/**
 * Dual-clock playback engine ("A Tale of Two Clocks"):
 * - Audio scheduling runs on a high-precision Web Worker timer (25ms) looking
 *   ahead 180ms on the authoritative hardware `AudioContext.currentTime` clock.
 * - Visual state updates run independently in `requestAnimationFrame`, deriving
 *   the playhead position from the same hardware clock minus output latency.
 *   UI renders, drawer toggles, or dropped frames cannot delay or drift audio.
 */
export class PlaybackEngine {
  private song: SongDefinition | null = null;
  private maxNoteDuration = 0;
  private maxPedalDuration = 0;
  private pedalTransitions: PedalTransition[] = [];
  private leadMelodyNotes: LeadMelodyNote[] = [];
  private leadMelodyIdSet = new Set<string>();
  private settings: VisualizerSettings = { ...DEFAULT_SETTINGS };

  private isPlaying = false;
  private currentBeat = 0;
  private practiceLoop: PracticeLoop = null;
  private pedalActive = false;

  // Authoritative master clock anchor (zero delta accumulation / zero drift)
  private tempoMap: TempoMap = createTempoMap(120);
  private clockSource: AudioClockSource | null = null;
  private activeClockKind: 'audio' | 'perf' = 'perf';
  private anchorClockTime = 0;
  private anchorSongSec = 0;
  private lastRawAudioTime = -1;
  private lastRawAdvancePerfMs = 0;
  // Phase-locked smooth visual clock (decoupled from 10ms audio clock steps)
  private visualClockSec = 0;
  private lastVisualPerfMs = -1;

  // Lookahead audio scheduler state
  private scheduleEpoch = 0;
  private scheduledBeat = 0;
  private nextNoteOnIdx = 0;
  private nextLeadOnIdx = 0;
  private nextPedalTransIdx = 0;
  private scheduledNoteMap = new Map<string, NoteEvent>();
  private scheduledLeadNote: LeadMelodyNote | null = null;
  private lastScheduledMetronomeIdx: number | null = null;
  private lastScheduledPedalState = false;
  private lastSchedulePerfMs = -1;
  private hiddenLookaheadSec = LOOKAHEAD_SEC;

  // Timers
  private rafId: number | null = null;
  private schedulerWorker: Worker | null = null;
  private schedulerWorkerUrl: string | null = null;
  private fallbackTimerId: number | null = null;

  private snapshotListeners = new Set<SnapshotListener>();
  private noteOnListeners = new Set<NoteListener>();
  private noteOffListeners = new Set<NoteListener>();
  private pedalListeners = new Set<PedalListener>();
  private metronomeListeners = new Set<MetronomeListener>();
  private cancelScheduledListeners = new Set<CancelScheduledListener>();
  private leadNoteOnListeners = new Set<LeadNoteListener>();
  private leadNoteOffListeners = new Set<LeadNoteListener>();
  private endedListeners = new Set<EndedListener>();

  private disposed = false;

  // Pre-allocated scratch buffers & incremental cursors for zero-alloc steady playback
  private readonly activeNotesScratch: NoteEvent[] = [];
  private lastActiveNotes: NoteEvent[] = EMPTY_NOTES;
  private readonly releaseScratch: NoteEvent[] = [];
  private activeCursorIdx = 0;
  private activeCursorBeat = Number.NaN;
  private pedalCursorIdx = 0;
  private pedalCursorBeat = Number.NaN;
  private dynamicCursorIdx = 0;
  private dynamicCursorBeat = Number.NaN;
  private readonly clockReadResult: { clockTime: number; kind: 'audio' | 'perf' } = {
    clockTime: 0,
    kind: 'perf',
  };
  private readonly clockContResult: { clockTime: number; useAudio: boolean } = {
    clockTime: 0,
    useAudio: false,
  };

  private resetQueryCursors(): void {
    this.activeCursorIdx = 0;
    this.activeCursorBeat = Number.NaN;
    this.pedalCursorIdx = 0;
    this.pedalCursorBeat = Number.NaN;
    this.dynamicCursorIdx = 0;
    this.dynamicCursorBeat = Number.NaN;
    this.activeNotesScratch.length = 0;
    this.lastActiveNotes = EMPTY_NOTES;
  }

  /**
   * Binds an external hardware clock (typically Web Audio `AudioContext.currentTime`
   * + `outputLatency`). Falls back seamlessly to `performance.now() / 1000` when
   * no clock is bound or while the AudioContext is suspended.
   */
  setClockSource(source: AudioClockSource | null): void {
    this.clockSource = source;
    this.resetClockTracker();
  }

  /**
   * Resets frozen-clock tracking and smoothly re-anchors to the current clock
   * after background resume or AudioContext recreation (zero playhead jump).
   */
  resetClockTracker(): void {
    this.lastRawAudioTime = -1;
    this.lastRawAdvancePerfMs = 0;
    if (this.isPlaying) {
      this.currentBeat = this.computeVisualBeat();
      this.reanchorClock(this.currentBeat, false);
    }
    this.resetVisualClock();
  }

  private resetVisualClock(): void {
    this.visualClockSec = 0;
    this.lastVisualPerfMs = -1;
  }

  private resetLookaheadState(): void {
    this.lastSchedulePerfMs = -1;
    this.hiddenLookaheadSec = LOOKAHEAD_SEC;
  }

  private computeLookaheadSec(perfNowMs: number): number {
    const isHidden = typeof document !== 'undefined' && document.hidden === true;
    if (!isHidden) {
      this.hiddenLookaheadSec = LOOKAHEAD_SEC;
      this.lastSchedulePerfMs = perfNowMs;
      return LOOKAHEAD_SEC;
    }
    if (this.fallbackTimerId !== null) {
      this.hiddenLookaheadSec = MAX_HIDDEN_LOOKAHEAD_SEC;
      this.lastSchedulePerfMs = perfNowMs;
      return this.hiddenLookaheadSec;
    }
    if (this.lastSchedulePerfMs >= 0) {
      const dtSec = (perfNowMs - this.lastSchedulePerfMs) / 1000;
      if (dtSec > HIDDEN_THROTTLE_DETECT_SEC) {
        const adapted = Math.min(MAX_HIDDEN_LOOKAHEAD_SEC, dtSec * 1.2 + 0.08);
        if (adapted > this.hiddenLookaheadSec) {
          this.hiddenLookaheadSec = adapted;
        }
      }
    }
    this.lastSchedulePerfMs = perfNowMs;
    return this.hiddenLookaheadSec;
  }

  /** Registers a listener invoked on pause/stop/seek/tempo-change to cancel future voices. */
  onCancelScheduled(cb: CancelScheduledListener): () => void {
    this.cancelScheduledListeners.add(cb);
    return () => {
      this.cancelScheduledListeners.delete(cb);
    };
  }

  loadSong(song: SongDefinition): void {
    this.practiceLoop = null;
    this.stopInternal(false);
    const notes = song.notes
      .slice()
      .sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
    const pedalEvents = separatePedalChanges(song.pedalEvents);
    const dynamics = song.dynamics.slice().sort((a, b) => a.beat - b.beat);
    const tempoChanges = song.tempoChanges
      ? song.tempoChanges.slice().sort((a, b) => a.beat - b.beat)
      : undefined;
    const fermatas = song.fermatas
      ? song.fermatas.slice().sort((a, b) => a.beat - b.beat)
      : undefined;

    let maxNoteDur = 0;
    for (let i = 0; i < notes.length; i++) {
      if (notes[i].durationBeats > maxNoteDur) {
        maxNoteDur = notes[i].durationBeats;
      }
    }
    let maxPedalDur = 0;
    for (let i = 0; i < pedalEvents.length; i++) {
      const dur = pedalEvents[i].endBeat - pedalEvents[i].startBeat;
      if (dur > maxPedalDur) {
        maxPedalDur = dur;
      }
    }

    this.maxNoteDuration = maxNoteDur;
    this.maxPedalDuration = maxPedalDur;
    this.pedalTransitions = buildPedalTransitions(pedalEvents);
    const orderedSong: SongDefinition = {
      ...song,
      notes,
      pedalEvents,
      dynamics,
      ...(tempoChanges ? { tempoChanges } : {}),
      ...(fermatas ? { fermatas } : {}),
    };
    this.song = orderedSong;
    this.tempoMap = createTempoMap(song.bpm, orderedSong.tempoChanges);
    this.leadMelodyNotes = extractLeadMelody(orderedSong);
    this.leadMelodyIdSet = new Set(this.leadMelodyNotes.map((n) => n.id));
    this.currentBeat = 0;
    this.anchorSongSec = 0;
    this.resetVisualClock();
    this.resetLookaheadState();
    this.resetQueryCursors();
    this.pedalActive = false;
    this.resetScheduleCursors(0);
    this.emitSnapshot();
  }

  play(): void {
    if (this.disposed || !this.song || this.isPlaying) return;

    const loop = this.practiceLoop;
    if (loop && loop.b !== null && (this.currentBeat < loop.a || this.currentBeat >= loop.b)) {
      this.currentBeat = loop.a;
    } else if (this.currentBeat >= this.song.totalBeats - BEAT_EPS) {
      this.currentBeat = 0;
    }

    this.isPlaying = true;
    this.scheduleEpoch++;
    this.lastRawAudioTime = -1;
    this.lastRawAdvancePerfMs = 0;
    this.resetLookaheadState();
    this.emitCancelScheduled();

    this.reanchorClock(this.currentBeat, true);
    this.resetScheduleCursors(this.currentBeat);

    // Immediately schedule the initial lookahead window (including notes at playhead).
    this.seedActiveNotesAtBeat(this.currentBeat, true);
    this.syncPedalStateAtBeat(this.currentBeat, true);
    this.scheduleAhead();
    this.startSchedulerTimer();

    this.pedalActive = this.computePedalActiveAtBeat(this.currentBeat);
    this.emitSnapshot();
    this.cancelRaf();
    this.rafId = requestAnimationFrame(this.tick);
  }

  pause(): void {
    if (!this.isPlaying) return;
    this.currentBeat = this.computeVisualBeat();
    this.isPlaying = false;
    this.resetVisualClock();
    this.resetLookaheadState();
    this.scheduleEpoch++;
    this.stopSchedulerTimer();
    this.cancelRaf();
    this.releaseAllScheduledNotes();
    this.emitCancelScheduled();
    this.setPedalActive(false);
    this.emitSnapshot();
  }

  stop(): void {
    this.stopInternal(true);
  }

  private stopInternal(emit: boolean): void {
    this.isPlaying = false;
    this.scheduleEpoch++;
    this.stopSchedulerTimer();
    this.cancelRaf();
    this.currentBeat = 0;
    this.anchorSongSec = 0;
    this.resetVisualClock();
    this.resetLookaheadState();
    this.resetQueryCursors();
    this.resetScheduleCursors(0);
    this.releaseAllScheduledNotes();
    this.emitCancelScheduled();
    this.setPedalActive(false);
    if (emit) {
      this.emitSnapshot();
    }
  }

  seekTimeSec(seconds: number): void {
    if (!this.song) return;
    const safeSec = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
    this.seekBeat(this.scaledSecToBeat(safeSec));
  }

  /**
   * Resumes visual rAF updates and snaps the display playhead when returning
   * from a background tab where requestAnimationFrame was throttled/paused.
   */
  resumeVisualLoop(): void {
    if (this.disposed || !this.song) return;
    this.resetLookaheadState();
    if (this.isPlaying) {
      // Keep the existing audio anchor intact when AudioContext ran continuously
      // in the background; re-anchoring to latency-compensated visual beat shifts
      // subsequent notes later by outputLatency on every tab return.
      this.lastRawAudioTime = -1;
      this.lastRawAdvancePerfMs = 0;
      this.resetVisualClock();
      this.currentBeat = this.computeVisualBeat();
      this.pedalActive = this.computePedalActiveAtBeat(this.currentBeat);
      this.emitSnapshot();
      if (this.rafId === null) {
        this.rafId = requestAnimationFrame(this.tick);
      }
    } else {
      this.resetClockTracker();
      this.emitSnapshot();
    }
  }

  togglePracticeLoop(): PracticeLoop {
    if (!this.song) return null;
    const next = advancePracticeLoop(this.practiceLoop, this.currentBeat, this.song.totalBeats);
    this.practiceLoop = next;
    if (next && next.b !== null) this.seekBeat(next.a);
    return next;
  }

  seekBeat(beat: number): void {
    if (!this.song) return;
    const loop = this.practiceLoop;
    const clamped = loop && loop.b !== null && (beat < loop.a || beat >= loop.b)
      ? loop.a : Math.max(0, Math.min(this.song.totalBeats, beat));
    this.movePlayhead(clamped);
  }

  private movePlayhead(clamped: number, loopStartTime?: number): void {
    this.currentBeat = clamped;
    this.scheduleEpoch++;
    this.resetLookaheadState();
    this.resetQueryCursors();
    this.releaseAllScheduledNotes();
    this.emitCancelScheduled();
    this.resetScheduleCursors(clamped);

    if (this.isPlaying) {
      this.reanchorClock(clamped, loopStartTime === undefined);
      if (loopStartTime !== undefined) this.anchorClockTime = loopStartTime;
      this.seedActiveNotesAtBeat(clamped, true);
      this.syncPedalStateAtBeat(clamped, true);
      if (loopStartTime === undefined) this.scheduleAhead();
    } else {
      this.anchorSongSec = this.beatToScaledSec(clamped);
      this.resetVisualClock();
    }

    this.pedalActive = this.computePedalActiveAtBeat(clamped);
    this.emitSnapshot();
  }

  setSettings(settings: VisualizerSettings): void {
    const prevTempo = this.settings.tempoScale;
    const prevHand = this.settings.handMode;
    const prevMetronome = this.settings.metronomeEnabled;

    const tempoChanged = prevTempo !== settings.tempoScale;
    const handChanged = prevHand !== settings.handMode;
    const metronomeChanged = prevMetronome !== settings.metronomeEnabled;

    if (this.isPlaying && (tempoChanged || handChanged || metronomeChanged)) {
      // Lock exact beat under OLD tempo before applying new settings.
      this.currentBeat = this.computeVisualBeat();
    }

    this.settings = { ...settings };
    if (handChanged) {
      this.resetQueryCursors();
    }

    if (this.isPlaying && (tempoChanged || handChanged || metronomeChanged)) {
      this.scheduleEpoch++;
      if (tempoChanged || handChanged) {
        this.releaseAllScheduledNotes();
        this.emitCancelScheduled();
        this.reanchorClock(this.currentBeat, false);
        this.resetScheduleCursors(this.currentBeat);
        this.seedActiveNotesAtBeat(this.currentBeat, true);
        this.syncPedalStateAtBeat(this.currentBeat, true);
      } else if (metronomeChanged) {
        // Re-align metronome index without disturbing currently sounding piano notes
        this.lastScheduledMetronomeIdx = settings.metronomeEnabled
          ? this.computeMetronomeGridIndex(this.currentBeat) - 1
          : null;
      }
      this.scheduleAhead();
      this.emitSnapshot();
    } else if (tempoChanged || handChanged || metronomeChanged) {
      this.emitSnapshot();
    }
  }

  subscribe(listener: SnapshotListener): () => void {
    this.snapshotListeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.snapshotListeners.delete(listener);
    };
  }

  onNoteOn(cb: NoteListener): () => void {
    this.noteOnListeners.add(cb);
    return () => {
      this.noteOnListeners.delete(cb);
    };
  }

  onNoteOff(cb: NoteListener): () => void {
    this.noteOffListeners.add(cb);
    return () => {
      this.noteOffListeners.delete(cb);
    };
  }

  onPedalChange(cb: PedalListener): () => void {
    this.pedalListeners.add(cb);
    return () => {
      this.pedalListeners.delete(cb);
    };
  }

  onMetronomeBeat(cb: MetronomeListener): () => void {
    this.metronomeListeners.add(cb);
    return () => {
      this.metronomeListeners.delete(cb);
    };
  }

  /** Returns precomputed strict monophonic lead melody notes for this song. */
  getLeadMelody(): readonly LeadMelodyNote[] {
    return this.leadMelodyNotes;
  }

  /** Checks in O(1) whether a given note ID belongs to the extracted lead melody. */
  isLeadNote(noteId: string): boolean {
    return this.leadMelodyIdSet.has(noteId);
  }

  onLeadNoteOn(cb: LeadNoteListener): () => void {
    this.leadNoteOnListeners.add(cb);
    return () => {
      this.leadNoteOnListeners.delete(cb);
    };
  }

  onLeadNoteOff(cb: LeadNoteListener): () => void {
    this.leadNoteOffListeners.add(cb);
    return () => {
      this.leadNoteOffListeners.delete(cb);
    };
  }

  /** Registers a listener fired once after natural song completion. */
  onEnded(cb: EndedListener): () => void {
    this.endedListeners.add(cb);
    return () => {
      this.endedListeners.delete(cb);
    };
  }

  getSnapshot(): PlaybackSnapshot {
    return this.buildSnapshot();
  }

  dispose(): void {
    this.disposed = true;
    this.stopInternal(false);
    this.destroySchedulerWorker();
    this.song = null;
    this.pedalTransitions = [];
    this.leadMelodyNotes = [];
    this.leadMelodyIdSet.clear();
    this.scheduledNoteMap.clear();
    this.scheduledLeadNote = null;
    this.resetQueryCursors();
    this.releaseScratch.length = 0;
    this.clockSource = null;
    this.snapshotListeners.clear();
    this.noteOnListeners.clear();
    this.noteOffListeners.clear();
    this.pedalListeners.clear();
    this.metronomeListeners.clear();
    this.cancelScheduledListeners.clear();
    this.leadNoteOnListeners.clear();
    this.leadNoteOffListeners.clear();
    this.endedListeners.clear();
  }

  private getTempoScale(): number {
    return Math.max(0.1, this.settings.tempoScale || 1);
  }

  private beatToScaledSec(beat: number): number {
    return beatToBaseSec(this.tempoMap, beat) / this.getTempoScale();
  }

  private scaledSecToBeat(sec: number): number {
    return baseSecToBeat(this.tempoMap, Math.max(0, sec) * this.getTempoScale());
  }

  private readClock(): { clockTime: number; kind: 'audio' | 'perf' } {
    const perfNowMs = performance.now();
    const perfSec = perfNowMs / 1000;
    const out = this.clockReadResult;
    if (this.clockSource) {
      const running = this.clockSource.isRunning
        ? this.clockSource.isRunning()
        : true;
      if (running) {
        const rawAudio = this.clockSource.getCurrentTime();
        if (!this.isPlaying || this.lastRawAudioTime < 0) {
          this.lastRawAudioTime = rawAudio;
          this.lastRawAdvancePerfMs = perfNowMs;
          out.clockTime = rawAudio;
          out.kind = 'audio';
          return out;
        }
        if (rawAudio > this.lastRawAudioTime + 1e-4) {
          this.lastRawAudioTime = rawAudio;
          this.lastRawAdvancePerfMs = perfNowMs;
          out.clockTime = rawAudio;
          out.kind = 'audio';
          return out;
        }
        // Detect frozen iOS/iPadOS WebKit hardware clock without thrashing mid-song
        // on transient GC/rotation frame drops (600ms at start vs 1500ms mid-song).
        const stallThresholdMs = rawAudio < 0.05 ? 600 : 1500;
        if (perfNowMs - this.lastRawAdvancePerfMs >= stallThresholdMs) {
          out.clockTime = perfSec;
          out.kind = 'perf';
          return out;
        }
        out.clockTime = rawAudio;
        out.kind = 'audio';
        return out;
      }
    }
    out.clockTime = perfSec;
    out.kind = 'perf';
    return out;
  }

  private reanchorClock(beat: number, applyPreroll: boolean): void {
    const { clockTime, kind } = this.readClock();
    this.activeClockKind = kind;
    this.anchorSongSec = this.beatToScaledSec(beat);
    this.anchorClockTime =
      applyPreroll && kind === 'audio'
        ? clockTime + START_PREROLL_SEC
        : clockTime;
    this.resetVisualClock();
  }

  private ensureClockContinuity(): { clockTime: number; useAudio: boolean } {
    const { clockTime, kind } = this.readClock();
    const out = this.clockContResult;
    if (kind !== this.activeClockKind) {
      // Seamless handoff between performance.now fallback and hardware AudioContext.
      const prevBeat = this.currentBeat;
      this.activeClockKind = kind;
      this.anchorSongSec = this.beatToScaledSec(prevBeat);
      this.anchorClockTime =
        kind === 'audio' ? clockTime + START_PREROLL_SEC : clockTime;
      this.resetVisualClock();
      if (this.isPlaying && this.song) {
        this.releaseAllScheduledNotes();
        this.emitCancelScheduled();
        this.resetScheduleCursors(prevBeat);
        const nowUseAudio = kind === 'audio';
        const handoffWhen = this.beatToWhen(prevBeat, nowUseAudio);
        const notes = this.song.notes;
        const minStart = prevBeat - this.maxNoteDuration - BEAT_EPS;
        const startIdx = this.lowerBoundStartBeat(notes, minStart);
        for (let i = startIdx; i < this.nextNoteOnIdx; i++) {
          const note = notes[i];
          if (note.startBeat >= prevBeat - BEAT_EPS) break;
          if (
            note.startBeat + note.durationBeats > prevBeat + BEAT_EPS &&
            matchesHandMode(note, this.settings.handMode) &&
            !this.scheduledNoteMap.has(note.id)
          ) {
            this.scheduledNoteMap.set(note.id, note);
            this.emitNoteOn(note, handoffWhen);
          }
        }
        const pState = this.computePedalActiveAtBeat(prevBeat);
        this.lastScheduledPedalState = pState;
        this.emitPedalChange(pState, handoffWhen);
      }
      out.clockTime = clockTime;
      out.useAudio = kind === 'audio';
      return out;
    }
    if (clockTime < this.anchorClockTime - 0.5) {
      // Unexpected backwards clock jump — re-anchor safely.
      this.anchorSongSec = this.beatToScaledSec(this.currentBeat);
      this.anchorClockTime = clockTime;
      this.resetVisualClock();
    }
    out.clockTime = clockTime;
    out.useAudio = kind === 'audio';
    return out;
  }

  private computeVisualBeat(rafNowMs?: number): number {
    if (!this.song) return 0;
    if (!this.isPlaying) return this.currentBeat;
    const { clockTime, useAudio } = this.ensureClockContinuity();
    const latencySec = useAudio
      ? Math.max(0, Math.min(0.25, this.clockSource?.getOutputLatencySec?.() ?? 0))
      : 0;
    const targetHeardTime = useAudio ? clockTime - latencySec : clockTime;
    const rawPerfNow = performance.now();
    const perfNowMs =
      typeof rafNowMs === 'number' &&
      Number.isFinite(rafNowMs) &&
      Math.abs(rafNowMs - rawPerfNow) < 100
        ? rafNowMs
        : rawPerfNow;

    if (this.lastVisualPerfMs < 0) {
      this.visualClockSec = targetHeardTime;
      this.lastVisualPerfMs = perfNowMs;
    } else {
      const dtPerf = Math.max(
        0,
        Math.min(VISUAL_CLOCK_MAX_DT_SEC, (perfNowMs - this.lastVisualPerfMs) / 1000),
      );
      this.lastVisualPerfMs = perfNowMs;
      this.visualClockSec += dtPerf;

      const err = targetHeardTime - this.visualClockSec;
      if (Math.abs(err) > VISUAL_CLOCK_HARD_SYNC_SEC) {
        this.visualClockSec = targetHeardTime;
      } else {
        const alpha = 1 - Math.exp(-dtPerf / VISUAL_CLOCK_PLL_TAU_SEC);
        this.visualClockSec += err * alpha;
      }
    }

    const elapsedSec = Math.max(0, this.visualClockSec - this.anchorClockTime);
    const computedBeat = Math.min(
      this.song.totalBeats,
      this.scaledSecToBeat(this.anchorSongSec + elapsedSec),
    );
    return Math.max(this.currentBeat, computedBeat);
  }

  private beatToWhen(beat: number, useAudio: boolean): number | undefined {
    if (!useAudio) return undefined;
    return this.anchorClockTime + (this.beatToScaledSec(beat) - this.anchorSongSec);
  }

  private resetScheduleCursors(beat: number): void {
    this.scheduledBeat = beat;
    if (!this.song) {
      this.nextNoteOnIdx = 0;
      this.nextLeadOnIdx = 0;
      this.nextPedalTransIdx = 0;
      this.lastScheduledMetronomeIdx = null;
      this.lastScheduledPedalState = false;
      return;
    }
    this.nextNoteOnIdx = this.lowerBoundStartBeat(
      this.song.notes,
      beat - BEAT_EPS,
    );
    this.nextLeadOnIdx = this.lowerBoundStartBeat(
      this.leadMelodyNotes,
      beat - BEAT_EPS,
    );
    let pIdx = 0;
    while (
      pIdx < this.pedalTransitions.length &&
      this.pedalTransitions[pIdx].beat <= beat + BEAT_EPS
    ) {
      pIdx++;
    }
    this.nextPedalTransIdx = pIdx;
    this.lastScheduledPedalState = this.computePedalActiveAtBeat(beat);
    this.lastScheduledMetronomeIdx = null;
  }

  private seedActiveNotesAtBeat(beat: number, triggerAudio: boolean): void {
    if (!this.song || !triggerAudio) return;
    const notes = this.song.notes;
    const minStart = beat - this.maxNoteDuration - BEAT_EPS;
    const startIdx = this.lowerBoundStartBeat(notes, minStart);
    const { useAudio } = this.ensureClockContinuity();
    const when = this.beatToWhen(beat, useAudio);

    for (let i = startIdx; i < this.nextNoteOnIdx; i++) {
      const note = notes[i];
      if (note.startBeat >= beat - BEAT_EPS) break;
      const endBeat = note.startBeat + note.durationBeats;
      if (
        endBeat > beat + BEAT_EPS &&
        matchesHandMode(note, this.settings.handMode) &&
        !this.scheduledNoteMap.has(note.id)
      ) {
        this.scheduledNoteMap.set(note.id, note);
        this.emitNoteOn(note, when);
      }
    }
  }

  private syncPedalStateAtBeat(beat: number, forceEmit: boolean): void {
    const state = this.computePedalActiveAtBeat(beat);
    if (forceEmit || state !== this.lastScheduledPedalState) {
      this.lastScheduledPedalState = state;
      const { useAudio } = this.ensureClockContinuity();
      this.emitPedalChange(state, this.beatToWhen(beat, useAudio));
    }
  }

  private scheduleAhead = (): void => {
    if (this.disposed || !this.isPlaying || !this.song) return;
    const { clockTime, useAudio } = this.ensureClockContinuity();
    const loop = this.practiceLoop;
    if (loop && loop.b !== null) {
      const end = this.beatToScaledSec(loop.b);
      const elapsed = clockTime - this.anchorClockTime + this.anchorSongSec - end;
      const length = end - this.beatToScaledSec(loop.a);
      // 用实际越过 B 点的时间补偿调度间隔，避免每一轮都慢几毫秒。
      if (elapsed >= 0 && length > 0) this.movePlayhead(loop.a, clockTime - elapsed % length);
    }
    const epoch = this.scheduleEpoch;
    const lookaheadSec = this.computeLookaheadSec(performance.now());
    const horizonClock = clockTime + lookaheadSec;
    // B 点不属于本轮，音符、踏板和节拍器都不能提前排到下一段。
    const horizonBeat = Math.min(
      loop && loop.b !== null ? loop.b - 2 * BEAT_EPS : this.song.totalBeats,
      this.scaledSecToBeat(
        this.anchorSongSec + Math.max(0, horizonClock - this.anchorClockTime),
      ),
    );

    if (horizonBeat < this.scheduledBeat - BEAT_EPS) {
      return;
    }

    // 1. Schedule pedal transitions in (scheduledBeat, horizonBeat]
    while (this.nextPedalTransIdx < this.pedalTransitions.length) {
      const tr = this.pedalTransitions[this.nextPedalTransIdx];
      if (tr.beat > horizonBeat + BEAT_EPS) break;
      this.nextPedalTransIdx++;
      if (tr.active !== this.lastScheduledPedalState) {
        this.lastScheduledPedalState = tr.active;
        this.emitPedalChange(tr.active, this.beatToWhen(tr.beat, useAudio));
      }
      if (this.scheduleEpoch !== epoch) return;
    }

    // 2. Schedule noteOff for previously started notes ending within horizon
    if (this.scheduledNoteMap.size > 0) {
      const toRelease = this.releaseScratch;
      toRelease.length = 0;
      for (const note of this.scheduledNoteMap.values()) {
        const endBeat = note.startBeat + note.durationBeats;
        if (endBeat <= horizonBeat + BEAT_EPS) {
          toRelease.push(note);
        }
      }
      if (toRelease.length > 1) {
        toRelease.sort(
          (a, b) => a.startBeat + a.durationBeats - (b.startBeat + b.durationBeats),
        );
      }
      for (let i = 0; i < toRelease.length; i++) {
        const note = toRelease[i];
        this.scheduledNoteMap.delete(note.id);
        this.emitNoteOff(
          note,
          this.beatToWhen(note.startBeat + note.durationBeats, useAudio),
        );
        if (this.scheduleEpoch !== epoch) {
          toRelease.length = 0;
          return;
        }
      }
      toRelease.length = 0;
    }

    // 3. Schedule noteOn (and noteOff if short note finishes inside horizon)
    const notes = this.song.notes;
    while (this.nextNoteOnIdx < notes.length) {
      const note = notes[this.nextNoteOnIdx];
      if (note.startBeat > horizonBeat + BEAT_EPS) break;
      this.nextNoteOnIdx++;
      if (note.startBeat < this.scheduledBeat - BEAT_EPS) continue;
      if (!matchesHandMode(note, this.settings.handMode)) continue;

      const onWhen = this.beatToWhen(note.startBeat, useAudio);
      this.emitNoteOn(note, onWhen);
      if (this.scheduleEpoch !== epoch) return;

      const endBeat = note.startBeat + note.durationBeats;
      if (endBeat <= horizonBeat + BEAT_EPS) {
        this.emitNoteOff(note, this.beatToWhen(endBeat, useAudio));
      } else {
        this.scheduledNoteMap.set(note.id, note);
      }
      if (this.scheduleEpoch !== epoch) return;
    }

    // 3b. Schedule strict monophonic lead melody solfege cues on the same hardware clock
    if (this.leadNoteOnListeners.size > 0 || this.leadNoteOffListeners.size > 0) {
      if (this.scheduledLeadNote) {
        const endBeat =
          this.scheduledLeadNote.startBeat + this.scheduledLeadNote.durationBeats;
        if (endBeat <= horizonBeat + BEAT_EPS) {
          const prevLead = this.scheduledLeadNote;
          this.scheduledLeadNote = null;
          this.emitLeadNoteOff(prevLead, this.beatToWhen(endBeat, useAudio));
          if (this.scheduleEpoch !== epoch) return;
        }
      }

      const leads = this.leadMelodyNotes;
      while (this.nextLeadOnIdx < leads.length) {
        const lead = leads[this.nextLeadOnIdx];
        if (lead.startBeat > horizonBeat + BEAT_EPS) break;
        this.nextLeadOnIdx++;
        if (lead.startBeat < this.scheduledBeat - BEAT_EPS) continue;
        if (
          this.settings.handMode !== 'both' &&
          lead.hand !== this.settings.handMode
        ) {
          continue;
        }

        const onWhen = this.beatToWhen(lead.startBeat, useAudio);
        this.emitLeadNoteOn(lead, onWhen);
        if (this.scheduleEpoch !== epoch) return;

        const endBeat = lead.startBeat + lead.durationBeats;
        if (endBeat <= horizonBeat + BEAT_EPS) {
          this.emitLeadNoteOff(lead, this.beatToWhen(endBeat, useAudio));
        } else {
          this.scheduledLeadNote = lead;
        }
        if (this.scheduleEpoch !== epoch) return;
      }
    }

    // 4. Schedule metronome ticks sample-accurately on the same audio clock
    if (this.settings.metronomeEnabled) {
      const step = this.getMetronomeStepBeats();
      let idx =
        this.lastScheduledMetronomeIdx !== null
          ? this.lastScheduledMetronomeIdx + 1
          : Math.ceil((this.scheduledBeat - 1e-4) / step);
      while (idx * step <= horizonBeat + BEAT_EPS) {
        const gridBeat = idx * step;
        if (gridBeat <= this.song.totalBeats + BEAT_EPS) {
          const info = beatToMeasureInfo(
            gridBeat,
            this.song.timeSignature,
            this.song.pickupBeats ?? 0,
          );
          const beatsPerMeasure = getBeatsPerMeasure(this.song.timeSignature);
          const isAccent = !info.isPickup && info.beatInMeasure < 1e-4;
          const beatInBarIndex = info.isPickup
            ? Math.floor((gridBeat + BEAT_EPS) / step)
            : Math.floor((info.beatInMeasure + BEAT_EPS) / step) %
              Math.max(1, Math.round(beatsPerMeasure / step));
          this.emitMetronomeBeat(
            isAccent,
            beatInBarIndex + 1,
            this.beatToWhen(gridBeat, useAudio),
          );
          if (this.scheduleEpoch !== epoch) return;
        }
        this.lastScheduledMetronomeIdx = idx;
        idx++;
      }
    }

    this.scheduledBeat = horizonBeat;

    // Detect end-of-track directly on the off-main-thread scheduler clock so
    // background tabs (where rAF is paused) still complete and auto-advance.
    // While visible in the foreground, never overwrite `this.currentBeat` from
    // the raw 25ms audio clock (which leads latency-compensated `computeVisualBeat()`
    // and would freeze intermediate rAF frames into 40Hz stepping).
    const nowBeat = Math.min(
      this.song.totalBeats,
      this.scaledSecToBeat(
        this.anchorSongSec + Math.max(0, clockTime - this.anchorClockTime),
      ),
    );
    const isBackgroundHidden =
      typeof document !== 'undefined' && document.hidden === true;
    if (isBackgroundHidden && nowBeat > this.currentBeat) {
      this.currentBeat = nowBeat;
    }
    if (loop?.b == null && nowBeat >= this.song.totalBeats - BEAT_EPS) {
      this.finishTrackPlayback();
    }
  };

  private finishTrackPlayback(): void {
    if (!this.song) return;
    this.currentBeat = this.song.totalBeats;
    this.isPlaying = false;
    this.resetVisualClock();
    this.resetLookaheadState();
    this.scheduleEpoch++;
    this.stopSchedulerTimer();
    this.cancelRaf();
    this.releaseAllScheduledNotes();
    this.setPedalActive(false);
    this.emitSnapshot();
    this.emitEnded();
  }

  /** Visual-only rAF loop deriving beat strictly from the master hardware clock. */
  private tick = (now = performance.now()): void => {
    if (this.disposed || !this.isPlaying || !this.song) return;

    if (!shouldRenderFrame(now)) {
      this.rafId = requestAnimationFrame(this.tick);
      return;
    }

    const nextBeat = this.computeVisualBeat(now);

    const loop = this.practiceLoop;
    if (loop && loop.b !== null && nextBeat >= loop.b - BEAT_EPS) {
      this.scheduleAhead();
      this.rafId = requestAnimationFrame(this.tick);
      return;
    }
    this.currentBeat = nextBeat;
    if (nextBeat >= this.song.totalBeats - BEAT_EPS) {
      this.finishTrackPlayback();
      return;
    }

    // Visual pedal status follows the display playhead, not the 180ms lookahead.
    this.pedalActive = this.computePedalActiveAtBeat(nextBeat);
    this.emitSnapshot();

    this.rafId = requestAnimationFrame(this.tick);
  };

  private startSchedulerTimer(): void {
    this.stopSchedulerTimer();
    if (!this.schedulerWorker) {
      const created = createSchedulerWorker();
      if (created) {
        this.schedulerWorker = created.worker;
        this.schedulerWorkerUrl = created.url;
        this.schedulerWorker.onmessage = () => {
          this.scheduleAhead();
        };
      }
    }
    if (this.schedulerWorker) {
      this.schedulerWorker.postMessage({
        cmd: 'start',
        interval: SCHEDULER_INTERVAL_MS,
      });
    } else if (typeof window !== 'undefined') {
      this.fallbackTimerId = window.setInterval(
        this.scheduleAhead,
        SCHEDULER_INTERVAL_MS,
      );
      if (
        this.isPlaying &&
        typeof document !== 'undefined' &&
        document.hidden === true
      ) {
        this.scheduleAhead();
      }
    }
  }

  private stopSchedulerTimer(): void {
    if (this.schedulerWorker) {
      this.schedulerWorker.postMessage({ cmd: 'stop' });
    }
    if (this.fallbackTimerId !== null) {
      window.clearInterval(this.fallbackTimerId);
      this.fallbackTimerId = null;
    }
  }

  private destroySchedulerWorker(): void {
    this.stopSchedulerTimer();
    if (this.schedulerWorker) {
      this.schedulerWorker.onmessage = null;
      this.schedulerWorker.onerror = null;
      this.schedulerWorker.terminate();
      this.schedulerWorker = null;
    }
    if (this.schedulerWorkerUrl) {
      try {
        URL.revokeObjectURL(this.schedulerWorkerUrl);
      } catch {
        // ignore
      }
      this.schedulerWorkerUrl = null;
    }
  }

  private buildSnapshot(): PlaybackSnapshot {
    const song = this.song;
    if (!song) {
      return {
        isPlaying: false,
        currentBeat: 0,
        totalBeats: 0,
        currentTimeSec: 0,
        totalTimeSec: 0,
        currentMeasure: 1,
        currentBeatInMeasure: 0,
        activeNotes: EMPTY_NOTES,
        upcomingNotes: EMPTY_NOTES,
        pedalActive: false,
        currentDynamic: 'mf',
        effectiveBpm: 0,
      };
    }

    const tempoScale = this.getTempoScale();
    const localBpm = bpmAtBeat(this.tempoMap, this.currentBeat);
    const effectiveBpm = this.tempoMap.isConstant
      ? song.bpm * tempoScale
      : Math.round(localBpm * tempoScale * 10) / 10;

    // Inline measure computation (matches beatToMeasureInfo without object allocation)
    const beatsPerMeasure = getBeatsPerMeasure(song.timeSignature);
    const pickup = song.pickupBeats && song.pickupBeats > 0 ? song.pickupBeats : 0;
    const eps = 1e-9;
    let currentMeasure: number;
    let currentBeatInMeasure: number;
    if (pickup > 0 && this.currentBeat + eps < pickup) {
      currentMeasure = 0;
      currentBeatInMeasure = Math.max(0, this.currentBeat);
    } else {
      const shifted = Math.max(0, this.currentBeat - pickup) + eps;
      currentMeasure = Math.floor(shifted / beatsPerMeasure) + 1;
      currentBeatInMeasure = Math.max(0, (shifted % beatsPerMeasure) - eps);
    }

    const activeNotes = this.collectActiveNotes(this.currentBeat);
    const currentDynamic = this.computeCurrentDynamic(this.currentBeat, activeNotes);

    return {
      isPlaying: this.isPlaying,
      currentBeat: this.currentBeat,
      totalBeats: song.totalBeats,
      currentTimeSec: this.beatToScaledSec(this.currentBeat),
      totalTimeSec: this.beatToScaledSec(song.totalBeats),
      currentMeasure,
      currentBeatInMeasure,
      activeNotes,
      upcomingNotes: EMPTY_NOTES,
      pedalActive: this.pedalActive,
      currentDynamic,
      effectiveBpm,
    };
  }

  private lowerBoundStartBeat(
    items: ReadonlyArray<{ startBeat: number }>,
    targetBeat: number,
  ): number {
    let lo = 0;
    let hi = items.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (items[mid].startBeat < targetBeat) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    return lo;
  }

  private collectActiveNotes(beat: number): NoteEvent[] {
    if (!this.song) return EMPTY_NOTES;
    const notes = this.song.notes;
    const n = notes.length;
    if (n === 0) return EMPTY_NOTES;

    const minStart = beat - this.maxNoteDuration - BEAT_EPS;
    let startIdx: number;
    if (
      beat >= this.activeCursorBeat &&
      beat - this.activeCursorBeat < 4
    ) {
      startIdx = this.activeCursorIdx;
      while (startIdx < n && notes[startIdx].startBeat < minStart) {
        startIdx++;
      }
    } else {
      startIdx = this.lowerBoundStartBeat(notes, minStart);
    }
    this.activeCursorIdx = startIdx;
    this.activeCursorBeat = beat;

    const handMode = this.settings.handMode;
    const scratch = this.activeNotesScratch;
    scratch.length = 0;
    for (let i = startIdx; i < n; i++) {
      const note = notes[i];
      if (note.startBeat > beat + BEAT_EPS) break;
      const endBeat = note.startBeat + note.durationBeats;
      if (
        beat + BEAT_EPS >= note.startBeat &&
        beat < endBeat - BEAT_EPS &&
        (handMode === 'both' || note.hand === handMode)
      ) {
        scratch.push(note);
      }
    }

    if (scratch.length === 0) {
      this.lastActiveNotes = EMPTY_NOTES;
      return EMPTY_NOTES;
    }

    const prev = this.lastActiveNotes;
    if (prev.length === scratch.length) {
      let same = true;
      for (let i = 0; i < scratch.length; i++) {
        if (prev[i] !== scratch[i]) {
          same = false;
          break;
        }
      }
      if (same) return prev;
    }

    const next = scratch.slice();
    this.lastActiveNotes = next;
    return next;
  }

  private computePedalActiveAtBeat(beat: number): boolean {
    if (!this.song) return false;
    const pedalEvents = this.song.pedalEvents;
    const n = pedalEvents.length;
    if (n === 0) return false;

    const pMinStart = beat - this.maxPedalDuration - BEAT_EPS;
    let pStartIdx: number;
    if (
      beat >= this.pedalCursorBeat &&
      beat - this.pedalCursorBeat < 4
    ) {
      pStartIdx = this.pedalCursorIdx;
      while (pStartIdx < n && pedalEvents[pStartIdx].startBeat < pMinStart) {
        pStartIdx++;
      }
    } else {
      pStartIdx = this.lowerBoundStartBeat(pedalEvents, pMinStart);
    }
    this.pedalCursorIdx = pStartIdx;
    this.pedalCursorBeat = beat;

    for (let i = pStartIdx; i < n; i++) {
      const ev = pedalEvents[i];
      if (ev.startBeat > beat + BEAT_EPS) break;
      if (beat < ev.endBeat - BEAT_EPS) {
        return true;
      }
    }
    return false;
  }

  private releaseAllScheduledNotes(): void {
    if (this.scheduledLeadNote) {
      const prevLead = this.scheduledLeadNote;
      this.scheduledLeadNote = null;
      this.emitLeadNoteOff(prevLead, undefined);
    }
    if (this.scheduledNoteMap.size === 0) return;
    const toRelease = Array.from(this.scheduledNoteMap.values());
    this.scheduledNoteMap.clear();
    for (let i = 0; i < toRelease.length; i++) {
      this.emitNoteOff(toRelease[i], undefined);
    }
  }

  private setPedalActive(active: boolean): void {
    if (this.pedalActive === active && this.lastScheduledPedalState === active) return;
    this.pedalActive = active;
    this.lastScheduledPedalState = active;
    this.emitPedalChange(active, undefined);
  }

  private getMetronomeStepBeats(): number {
    if (!this.song) return 1;
    // In quarter-note beats: 4/4 & 3/4 -> 1.0, 3/8 -> 0.5
    return 4 / this.song.timeSignature.denominator;
  }

  private computeMetronomeGridIndex(beat: number): number {
    const step = this.getMetronomeStepBeats();
    return Math.floor((beat + BEAT_EPS) / step);
  }

  private computeCurrentDynamic(
    beat: number,
    activeNotes: NoteEvent[],
  ): DynamicMarking {
    if (this.song && this.song.dynamics.length > 0) {
      const dynamics = this.song.dynamics;
      const target = beat + BEAT_EPS;
      let idx: number;
      if (
        beat >= this.dynamicCursorBeat &&
        beat - this.dynamicCursorBeat < 4
      ) {
        idx = this.dynamicCursorIdx;
        while (idx < dynamics.length && dynamics[idx].beat <= target) {
          idx++;
        }
      } else {
        let lo = 0;
        let hi = dynamics.length;
        while (lo < hi) {
          const mid = (lo + hi) >>> 1;
          if (dynamics[mid].beat <= target) {
            lo = mid + 1;
          } else {
            hi = mid;
          }
        }
        idx = lo;
      }
      this.dynamicCursorIdx = idx;
      this.dynamicCursorBeat = beat;
      if (idx > 0) {
        return dynamics[idx - 1].marking;
      }
    }

    if (activeNotes.length > 0) {
      let maxVel = 0;
      for (let i = 0; i < activeNotes.length; i++) {
        if (activeNotes[i].velocity > maxVel) maxVel = activeNotes[i].velocity;
      }
      const midiVel = maxVel <= 1 ? maxVel * 127 : maxVel;
      return velocityToDynamic(midiVel);
    }

    return 'mf';
  }

  private emitSnapshot(): void {
    if (this.snapshotListeners.size === 0) return;
    const snapshot = this.buildSnapshot();
    for (const listener of this.snapshotListeners) {
      listener(snapshot);
    }
  }

  private emitNoteOn(note: NoteEvent, when?: number): void {
    for (const cb of this.noteOnListeners) {
      cb(note, when);
    }
  }

  private emitNoteOff(note: NoteEvent, when?: number): void {
    for (const cb of this.noteOffListeners) {
      cb(note, when);
    }
  }

  private emitPedalChange(active: boolean, when?: number): void {
    for (const cb of this.pedalListeners) {
      cb(active, when);
    }
  }

  private emitMetronomeBeat(
    isAccent: boolean,
    beatNumber: number,
    when?: number,
  ): void {
    for (const cb of this.metronomeListeners) {
      cb(isAccent, beatNumber, when);
    }
  }

  private emitCancelScheduled(): void {
    for (const cb of this.cancelScheduledListeners) {
      cb();
    }
  }

  private emitLeadNoteOn(lead: LeadMelodyNote, when?: number): void {
    for (const cb of this.leadNoteOnListeners) {
      cb(lead, when);
    }
  }

  private emitLeadNoteOff(lead: LeadMelodyNote, when?: number): void {
    for (const cb of this.leadNoteOffListeners) {
      cb(lead, when);
    }
  }

  private emitEnded(): void {
    for (const cb of this.endedListeners) {
      cb();
    }
  }

  private cancelRaf(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
