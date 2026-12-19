import {
  DEFAULT_SETTINGS,
  type DynamicMarking,
  type HandPracticeMode,
  type NoteEvent,
  type PlaybackSnapshot,
  type SongDefinition,
  type VisualizerSettings,
} from '../types/piano';
import {
  beatToMeasureInfo,
  getBeatsPerMeasure,
  velocityToDynamic,
} from '../utils/musicTheory';

const LOOKAHEAD_BEATS = 12;
const MAX_FRAME_DELTA_SEC = 0.1;
const BEAT_EPS = 1e-6;

type SnapshotListener = (snapshot: PlaybackSnapshot) => void;
type NoteListener = (note: NoteEvent) => void;
type PedalListener = (active: boolean) => void;
type MetronomeListener = (isAccent: boolean, beatNumber: number) => void;

function matchesHandMode(note: NoteEvent, handMode: HandPracticeMode): boolean {
  if (handMode === 'both') return true;
  return note.hand === handMode;
}

export class PlaybackEngine {
  private song: SongDefinition | null = null;
  private maxNoteDuration = 0;
  private maxPedalDuration = 0;
  private settings: VisualizerSettings = { ...DEFAULT_SETTINGS };
  private isPlaying = false;
  private currentBeat = 0;
  private pedalActive = false;
  private activeNoteMap = new Map<string, NoteEvent>();
  private tempActiveIds = new Set<string>();

  private rafId: number | null = null;
  private lastTimestampMs: number | null = null;
  private lastMetronomeIndex: number | null = null;

  private snapshotListeners = new Set<SnapshotListener>();
  private noteOnListeners = new Set<NoteListener>();
  private noteOffListeners = new Set<NoteListener>();
  private pedalListeners = new Set<PedalListener>();
  private metronomeListeners = new Set<MetronomeListener>();

  private disposed = false;

  loadSong(song: SongDefinition): void {
    this.stopInternal(false);
    const notes = song.notes
      .slice()
      .sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
    const pedalEvents = song.pedalEvents
      .slice()
      .sort((a, b) => a.startBeat - b.startBeat);
    const dynamics = song.dynamics.slice().sort((a, b) => a.beat - b.beat);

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
    this.song = {
      ...song,
      notes,
      pedalEvents,
      dynamics,
    };
    this.currentBeat = 0;
    this.lastMetronomeIndex = null;
    this.emitSnapshot();
  }

  play(): void {
    if (this.disposed || !this.song || this.isPlaying) return;

    if (this.currentBeat >= this.song.totalBeats - BEAT_EPS) {
      this.currentBeat = 0;
      this.lastMetronomeIndex = null;
    }

    this.isPlaying = true;
    this.lastTimestampMs = performance.now();

    // Immediately trigger notes, pedal, and metronome sitting at the playhead.
    this.syncNotesAndPedal(true);
    this.checkMetronomeTick(this.currentBeat, this.currentBeat, true);
    this.emitSnapshot();

    this.rafId = requestAnimationFrame(this.tick);
  }

  pause(): void {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    this.cancelRaf();
    this.lastTimestampMs = null;
    this.releaseAllActiveNotes();
    this.setPedalActive(false);
    this.emitSnapshot();
  }

  stop(): void {
    this.stopInternal(true);
  }

  private stopInternal(emit: boolean): void {
    this.isPlaying = false;
    this.cancelRaf();
    this.lastTimestampMs = null;
    this.currentBeat = 0;
    this.lastMetronomeIndex = null;
    this.releaseAllActiveNotes();
    this.setPedalActive(false);
    if (emit) {
      this.emitSnapshot();
    }
  }

  seekBeat(beat: number): void {
    if (!this.song) return;
    const clamped = Math.max(0, Math.min(this.song.totalBeats, beat));
    const wasPlaying = this.isPlaying;
    this.currentBeat = clamped;
    this.lastMetronomeIndex = this.computeMetronomeGridIndex(clamped);

    // Reconcile active notes cleanly against the new playhead.
    const activeNotes = this.syncNotesAndPedal(wasPlaying);
    this.emitSnapshot(activeNotes);
  }

  setSettings(settings: VisualizerSettings): void {
    const prevTempo = this.settings.tempoScale;
    const prevHand = this.settings.handMode;
    const prevMetronome = this.settings.metronomeEnabled;

    this.settings = { ...settings };

    if (prevHand !== this.settings.handMode) {
      // Immediately release any currently sounding notes of the muted hand.
      for (const [id, note] of this.activeNoteMap) {
        if (!matchesHandMode(note, this.settings.handMode)) {
          this.activeNoteMap.delete(id);
          this.emitNoteOff(note);
        }
      }
      if (this.isPlaying) {
        this.syncNotesAndPedal(true);
      }
    }

    if (
      prevTempo !== this.settings.tempoScale ||
      prevHand !== this.settings.handMode ||
      prevMetronome !== this.settings.metronomeEnabled
    ) {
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

  getSnapshot(): PlaybackSnapshot {
    return this.buildSnapshot();
  }

  private buildSnapshot(precomputedActiveNotes?: NoteEvent[]): PlaybackSnapshot {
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
        activeNotes: [],
        upcomingNotes: [],
        pedalActive: false,
        currentDynamic: 'mf',
        effectiveBpm: 0,
      };
    }

    const tempoScale = Math.max(0.1, this.settings.tempoScale || 1);
    const effectiveBpm = song.bpm * tempoScale;
    const secondsPerBeat = 60 / effectiveBpm;
    const measureInfo = beatToMeasureInfo(
      this.currentBeat,
      song.timeSignature,
      song.pickupBeats ?? 0,
    );

    const activeNotes =
      precomputedActiveNotes ?? this.collectActiveNotes(this.currentBeat);
    const upcomingNotes = this.collectUpcomingNotes(this.currentBeat);
    const currentDynamic = this.computeCurrentDynamic(this.currentBeat, activeNotes);

    return {
      isPlaying: this.isPlaying,
      currentBeat: this.currentBeat,
      totalBeats: song.totalBeats,
      currentTimeSec: this.currentBeat * secondsPerBeat,
      totalTimeSec: song.totalBeats * secondsPerBeat,
      currentMeasure: measureInfo.measure,
      currentBeatInMeasure: measureInfo.beatInMeasure,
      activeNotes,
      upcomingNotes,
      pedalActive: this.pedalActive,
      currentDynamic,
      effectiveBpm,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.stopInternal(false);
    this.snapshotListeners.clear();
    this.noteOnListeners.clear();
    this.noteOffListeners.clear();
    this.pedalListeners.clear();
    this.metronomeListeners.clear();
  }

  private tick = (timestampMs: number): void => {
    if (this.disposed || !this.isPlaying || !this.song) return;

    const prevTimestamp = this.lastTimestampMs ?? timestampMs;
    this.lastTimestampMs = timestampMs;
    const rawDeltaSec = Math.max(0, (timestampMs - prevTimestamp) / 1000);
    const deltaSec = Math.min(MAX_FRAME_DELTA_SEC, rawDeltaSec);

    const tempoScale = Math.max(0.1, this.settings.tempoScale || 1);
    const beatsPerSec = (this.song.bpm * tempoScale) / 60;
    const prevBeat = this.currentBeat;
    const nextBeat = Math.min(
      this.song.totalBeats,
      prevBeat + deltaSec * beatsPerSec,
    );

    this.currentBeat = nextBeat;

    if (nextBeat >= this.song.totalBeats - BEAT_EPS) {
      this.currentBeat = this.song.totalBeats;
      this.isPlaying = false;
      this.cancelRaf();
      this.lastTimestampMs = null;
      this.releaseAllActiveNotes();
      this.setPedalActive(false);
      this.emitSnapshot();
      return;
    }

    const activeNotes = this.syncNotesAndPedal(true);
    this.checkMetronomeTick(prevBeat, nextBeat, false);
    this.emitSnapshot(activeNotes);

    this.rafId = requestAnimationFrame(this.tick);
  };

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
    if (!this.song) return [];
    const notes = this.song.notes;
    const minStart = beat - this.maxNoteDuration - BEAT_EPS;
    const startIdx = this.lowerBoundStartBeat(notes, minStart);
    const active: NoteEvent[] = [];
    for (let i = startIdx; i < notes.length; i++) {
      const note = notes[i];
      if (note.startBeat > beat + BEAT_EPS) break;
      const endBeat = note.startBeat + note.durationBeats;
      if (
        beat + BEAT_EPS >= note.startBeat &&
        beat < endBeat - BEAT_EPS &&
        matchesHandMode(note, this.settings.handMode)
      ) {
        active.push(note);
      }
    }
    return active;
  }

  private collectUpcomingNotes(beat: number): NoteEvent[] {
    if (!this.song) return [];
    const notes = this.song.notes;
    const horizon = beat + LOOKAHEAD_BEATS;
    const startIdx = this.lowerBoundStartBeat(notes, beat - BEAT_EPS);
    const upcoming: NoteEvent[] = [];
    for (let i = startIdx; i < notes.length; i++) {
      const note = notes[i];
      if (note.startBeat > horizon + BEAT_EPS) break;
      if (matchesHandMode(note, this.settings.handMode)) {
        upcoming.push(note);
      }
    }
    return upcoming;
  }

  private syncNotesAndPedal(triggerAudio: boolean): NoteEvent[] {
    if (!this.song) return [];

    const shouldBeActive = this.collectActiveNotes(this.currentBeat);
    if (this.activeNoteMap.size > 0 || shouldBeActive.length > 0) {
      const nextIds = this.tempActiveIds;
      nextIds.clear();
      for (let i = 0; i < shouldBeActive.length; i++) {
        nextIds.add(shouldBeActive[i].id);
      }

      // Fire noteOff for notes no longer active.
      if (this.activeNoteMap.size > 0) {
        for (const [id, note] of this.activeNoteMap) {
          if (!nextIds.has(id)) {
            this.activeNoteMap.delete(id);
            this.emitNoteOff(note);
          }
        }
      }

      // Track / trigger newly active notes.
      if (triggerAudio) {
        for (let i = 0; i < shouldBeActive.length; i++) {
          const note = shouldBeActive[i];
          if (!this.activeNoteMap.has(note.id)) {
            this.activeNoteMap.set(note.id, note);
            this.emitNoteOn(note);
          }
        }
      }
      nextIds.clear();
    }

    const pedalEvents = this.song.pedalEvents;
    const pMinStart = this.currentBeat - this.maxPedalDuration - BEAT_EPS;
    const pStartIdx = this.lowerBoundStartBeat(pedalEvents, pMinStart);
    let nextPedal = false;
    for (let i = pStartIdx; i < pedalEvents.length; i++) {
      const ev = pedalEvents[i];
      if (ev.startBeat > this.currentBeat + BEAT_EPS) break;
      if (this.currentBeat < ev.endBeat - BEAT_EPS) {
        nextPedal = true;
        break;
      }
    }
    this.setPedalActive(nextPedal);
    return shouldBeActive;
  }

  private releaseAllActiveNotes(): void {
    if (this.activeNoteMap.size === 0) return;
    const toRelease = Array.from(this.activeNoteMap.values());
    this.activeNoteMap.clear();
    for (const note of toRelease) {
      this.emitNoteOff(note);
    }
  }

  private setPedalActive(active: boolean): void {
    if (this.pedalActive === active) return;
    this.pedalActive = active;
    for (const cb of this.pedalListeners) {
      cb(active);
    }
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

  private checkMetronomeTick(
    prevBeat: number,
    nextBeat: number,
    includeStartBoundary: boolean,
  ): void {
    if (!this.song || !this.settings.metronomeEnabled) return;

    const step = this.getMetronomeStepBeats();
    const nextIdx = this.computeMetronomeGridIndex(nextBeat);
    const shouldFireOnStart =
      includeStartBoundary && Math.abs(nextBeat / step - Math.round(nextBeat / step)) < 1e-4;

    if (
      (shouldFireOnStart && this.lastMetronomeIndex !== nextIdx) ||
      (this.lastMetronomeIndex !== null && nextIdx > this.lastMetronomeIndex) ||
      (this.lastMetronomeIndex === null && nextBeat > prevBeat)
    ) {
      this.lastMetronomeIndex = nextIdx;
      const gridBeat = nextIdx * step;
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

      for (const cb of this.metronomeListeners) {
        cb(isAccent, beatInBarIndex + 1);
      }
    } else if (this.lastMetronomeIndex === null) {
      this.lastMetronomeIndex = nextIdx;
    }
  }

  private computeCurrentDynamic(
    beat: number,
    activeNotes: NoteEvent[],
  ): DynamicMarking {
    if (this.song && this.song.dynamics.length > 0) {
      const dynamics = this.song.dynamics;
      const target = beat + BEAT_EPS;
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
      if (lo > 0) {
        return dynamics[lo - 1].marking;
      }
    }

    if (activeNotes.length > 0) {
      let maxVel = 0;
      for (const n of activeNotes) {
        if (n.velocity > maxVel) maxVel = n.velocity;
      }
      const midiVel = maxVel <= 1 ? maxVel * 127 : maxVel;
      return velocityToDynamic(midiVel);
    }

    return 'mf';
  }

  private emitSnapshot(precomputedActiveNotes?: NoteEvent[]): void {
    if (this.snapshotListeners.size === 0) return;
    const snapshot = this.buildSnapshot(precomputedActiveNotes);
    for (const listener of this.snapshotListeners) {
      listener(snapshot);
    }
  }

  private emitNoteOn(note: NoteEvent): void {
    for (const cb of this.noteOnListeners) {
      cb(note);
    }
  }

  private emitNoteOff(note: NoteEvent): void {
    for (const cb of this.noteOffListeners) {
      cb(note);
    }
  }

  private cancelRaf(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
