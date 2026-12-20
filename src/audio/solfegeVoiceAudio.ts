import { fadeOutGainParam, resumeWithTimeout } from './pianoAudio';
import type { TimeSignature } from '../types/piano';
import type { SolfegeSyllable } from '../utils/leadMelody';
import { getBeatsPerMeasure } from '../utils/musicTheory';
import {
  registerDiagSnapshotProvider,
  reportClientEvent,
} from '../utils/clientErrorLogger';

const SOLFEGE_BASE_URL = `${import.meta.env.BASE_URL}audio/solfege/`;
const BANK_FILE = 'voice-bank.json';
const PROCESSOR_FILE = 'singer-processor.js';
const PROCESSOR_NAME = 'pianovis-solfege-singer';
const FETCH_TIMEOUT_MS = 12_000;
const SCRIPT_BUFFER_SIZE = 1024;
const STOP_ALL_RELEASE_SEC = 0.02;

// Derived from public/audio/solfege/voice-bank.json & singer-processor.js:
// - warm comfort register [D3..D5] avoids head-register darkening edges and low clamping;
// - clean singable register [C3..F5] covers lowest `do` (48) through clean `fa` (77).
const COMFORT_MIN_MIDI = 50; // D3
const COMFORT_MAX_MIDI = 74; // D5
const HARD_MIN_MIDI = 48; // C3
const HARD_MAX_MIDI = 77; // F5
const TARGET_CENTER_MIDI = 62; // D4 (midpoint of warm register & anchor core)
const PHRASE_MIN_GAP_BEATS = 0.75;
const LONG_NOTE_BEATS = 1.5;
const MAX_PHRASE_SPAN = 28;
const MIN_SPLIT_LEAP = 8;
const SHIFT_CANDIDATES: readonly number[] = [
  -60, -48, -36, -24, -12, 0, 12, 24, 36, 48, 60,
];

export interface VocalShiftNote {
  id?: string;
  midi: number;
  startBeat?: number;
  durationBeats?: number;
}

export interface PhraseOctavePlan {
  shifts: Int16Array;
  baseShift: number;
  phraseCount: number;
  switchCount: number;
}

interface PhraseSpan {
  start: number;
  end: number;
}

type SingerEngineMode = 'none' | 'worklet' | 'script';

type SingerMessage =
  | { type: 'bank'; bank: unknown }
  | {
      type: 'note';
      time: number;
      midi: number;
      syl: SolfegeSyllable;
      dur: number;
      vel: number;
      id: string | null;
    }
  | { type: 'off'; time: number; id: string | null }
  | { type: 'stopAll' };

/** DSP core exported by `public/audio/solfege/singer-processor.js` (ScriptProcessor fallback). */
interface SingerCoreLike {
  setBank(bank: unknown): number;
  post(msg: SingerMessage): void;
  render(out: Float32Array, t0: number, n: number, offset?: number): void;
}

interface SingerModule {
  SingerCore: new (sampleRate: number) => SingerCoreLike;
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function phraseMidiRange(
  notes: ReadonlyArray<VocalShiftNote>,
  start: number,
  end: number,
): { lo: number; hi: number; span: number } {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = start; i <= end; i++) {
    const m = Math.round(notes[i].midi);
    if (m < lo) lo = m;
    if (m > hi) hi = m;
  }
  return { lo, hi, span: hi - lo };
}

function splitOverWidePhrase(
  notes: ReadonlyArray<VocalShiftNote>,
  bars: Int32Array,
  start: number,
  end: number,
  out: PhraseSpan[],
): void {
  const { span } = phraseMidiRange(notes, start, end);
  if (span <= MAX_PHRASE_SPAN || start >= end) {
    out.push({ start, end });
    return;
  }

  const findBestCut = (requireBarBoundary: boolean): number => {
    let bestIdx = -1;
    let bestScore = -Infinity;
    for (let j = start + 1; j <= end; j++) {
      const prev = notes[j - 1];
      const cur = notes[j];
      const isBarBoundary = bars[j] > bars[j - 1];
      if (requireBarBoundary && !isBarBoundary) continue;
      const leap = Math.abs(Math.round(cur.midi) - Math.round(prev.midi));
      if (leap < MIN_SPLIT_LEAP) continue;
      const leftSpan = phraseMidiRange(notes, start, j - 1).span;
      const rightSpan = phraseMidiRange(notes, j, end).span;
      const spanDrop = span - Math.max(leftSpan, rightSpan);
      if (spanDrop <= 0) continue;
      const prevEnd = (prev.startBeat ?? 0) + (prev.durationBeats ?? 0);
      const gap = Math.max(0, (cur.startBeat ?? 0) - prevEnd);
      const balance = Math.min(j - start, end + 1 - j) / (end + 1 - start);
      const score =
        spanDrop * 2.0 +
        leap * 1.2 +
        gap * 10.0 +
        (balance >= 0.08 ? 8 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = j;
      }
    }
    return bestIdx;
  };

  // Prefer bar-boundary leaps >= 8 semitones; never split stepwise intervals (<= 5).
  let bestIdx = findBestCut(true);
  if (bestIdx === -1) bestIdx = findBestCut(false);
  if (bestIdx === -1) {
    out.push({ start, end });
    return;
  }

  splitOverWidePhrase(notes, bars, start, bestIdx - 1, out);
  splitOverWidePhrase(notes, bars, bestIdx, end, out);
}

function buildPhrases(
  notes: ReadonlyArray<VocalShiftNote>,
  bars: Int32Array,
): PhraseSpan[] {
  const rawPhrases: PhraseSpan[] = [];
  let start = 0;
  for (let i = 1; i < notes.length; i++) {
    const prev = notes[i - 1];
    const cur = notes[i];
    const prevDur = prev.durationBeats ?? 0;
    const gap = (cur.startBeat ?? 0) - ((prev.startBeat ?? 0) + prevDur);
    const isNewBar = bars[i] > bars[i - 1];
    if (
      isNewBar &&
      (gap >= PHRASE_MIN_GAP_BEATS || prevDur >= LONG_NOTE_BEATS)
    ) {
      rawPhrases.push({ start, end: i - 1 });
      start = i;
    }
  }
  rawPhrases.push({ start, end: notes.length - 1 });

  const phrases: PhraseSpan[] = [];
  for (const p of rawPhrases) {
    splitOverWidePhrase(notes, bars, p.start, p.end, phrases);
  }
  return phrases;
}

function phraseUnaryCost(
  notes: ReadonlyArray<VocalShiftNote>,
  phrase: PhraseSpan,
  shift: number,
): number {
  let cost = 0;
  for (let i = phrase.start; i <= phrase.end; i++) {
    const note = notes[i];
    const v = Math.round(note.midi) + shift;
    const w = 0.5 + 0.5 * clamp(note.durationBeats ?? 0.5, 0.25, 2.0);
    let c = 0.008 * (v - TARGET_CENTER_MIDI) * (v - TARGET_CENTER_MIDI);
    if (v < COMFORT_MIN_MIDI) {
      const d = COMFORT_MIN_MIDI - v;
      c += 1.5 * d + 0.4 * d * d;
    } else if (v > COMFORT_MAX_MIDI) {
      const d = v - COMFORT_MAX_MIDI;
      c += 1.5 * d + 0.4 * d * d;
    }
    if (v < HARD_MIN_MIDI) {
      const d = HARD_MIN_MIDI - v;
      c += 26 * d + 6 * d * d;
    } else if (v > HARD_MAX_MIDI) {
      const d = v - HARD_MAX_MIDI;
      c += 22 * d + 5 * d * d;
    }
    cost += c * w;
  }
  return cost;
}

function phraseTransitionCost(
  notes: ReadonlyArray<VocalShiftNote>,
  bars: Int32Array,
  prevPhrase: PhraseSpan,
  curPhrase: PhraseSpan,
  prevShift: number,
  curShift: number,
): number {
  if (prevShift === curShift) return 0;
  const a = notes[prevPhrase.end];
  const b = notes[curPhrase.start];
  const aDur = a.durationBeats ?? 0;
  const rawD = Math.round(b.midi) - Math.round(a.midi);
  const newD = rawD + (curShift - prevShift);
  const gap = Math.max(0, (b.startBeat ?? 0) - ((a.startBeat ?? 0) + aDur));
  const deltaOct = Math.abs(curShift - prevShift) / 12;
  const sameBar = bars[prevPhrase.end] === bars[curPhrase.start];

  const isLongBreath = gap >= 1.5 || aDur >= 2.0;
  const isTight = gap < PHRASE_MIN_GAP_BEATS && aDur < LONG_NOTE_BEATS;
  const base = isLongBreath ? 32 : isTight ? 80 : 50;
  let cost = base * deltaOct;

  // Never flip a stepwise interval within the same bar or a tight continuous phrase.
  if ((sameBar || isTight) && Math.abs(rawD) <= 5) {
    return cost + 10_000;
  }
  if (
    !isLongBreath &&
    Math.abs(rawD) <= 5 &&
    (Math.abs(newD) >= 7 ||
      (rawD !== 0 && newD !== 0 && Math.sign(rawD) !== Math.sign(newD)))
  ) {
    cost += 120;
  }
  const absDelta = Math.abs(newD) - Math.abs(rawD);
  if (absDelta > 0) {
    cost += (isLongBreath ? 0.4 : 1.5) * absDelta;
  } else if (Math.abs(rawD) >= 10) {
    cost -= Math.min(12, -absDelta * 0.8);
  }
  return Math.max(1, cost);
}

/**
 * Plans one unified whole-octave shift (`k * 12`) per musical phrase via dynamic
 * programming so notes inside the same bar or continuous phrase never jump
 * octaves independently.
 */
export function planPhraseOctaveShifts(
  leadMelody: ReadonlyArray<VocalShiftNote>,
  timeSignature?: TimeSignature,
): PhraseOctavePlan {
  const n = leadMelody.length;
  const shifts = new Int16Array(n);
  if (n === 0) {
    return { shifts, baseShift: 0, phraseCount: 0, switchCount: 0 };
  }

  const midis = leadMelody.map((note) => note.midi).sort((a, b) => a - b);
  const medianMidi = midis[Math.floor(midis.length / 2)];
  const baseShift = Math.round((TARGET_CENTER_MIDI - medianMidi) / 12) * 12;

  const hasTiming = leadMelody.every((note) =>
    Number.isFinite(note.startBeat),
  );
  if (!hasTiming) {
    shifts.fill(baseShift);
    return { shifts, baseShift, phraseCount: 1, switchCount: 0 };
  }

  const beatsPerBar = timeSignature ? getBeatsPerMeasure(timeSignature) : 4;
  const bars = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    bars[i] = Math.floor(((leadMelody[i].startBeat ?? 0) + 1e-4) / beatsPerBar);
  }

  const phrases = buildPhrases(leadMelody, bars);
  const phraseCount = phrases.length;
  const kCount = SHIFT_CANDIDATES.length;
  const dp: Float64Array[] = Array.from(
    { length: phraseCount },
    () => new Float64Array(kCount),
  );
  const back: Int8Array[] = Array.from(
    { length: phraseCount },
    () => new Int8Array(kCount),
  );

  for (let k = 0; k < kCount; k++) {
    dp[0][k] = phraseUnaryCost(leadMelody, phrases[0], SHIFT_CANDIDATES[k]);
  }
  for (let p = 1; p < phraseCount; p++) {
    for (let k = 0; k < kCount; k++) {
      const sCur = SHIFT_CANDIDATES[k];
      const unary = phraseUnaryCost(leadMelody, phrases[p], sCur);
      let best = Infinity;
      let bestPrev = 0;
      for (let pk = 0; pk < kCount; pk++) {
        const val =
          dp[p - 1][pk] +
          phraseTransitionCost(
            leadMelody,
            bars,
            phrases[p - 1],
            phrases[p],
            SHIFT_CANDIDATES[pk],
            sCur,
          );
        if (val < best) {
          best = val;
          bestPrev = pk;
        }
      }
      dp[p][k] = best + unary;
      back[p][k] = bestPrev;
    }
  }

  const chosenK = new Int8Array(phraseCount);
  let lastK = 0;
  for (let k = 1; k < kCount; k++) {
    if (dp[phraseCount - 1][k] < dp[phraseCount - 1][lastK]) lastK = k;
  }
  chosenK[phraseCount - 1] = lastK;
  for (let p = phraseCount - 1; p >= 1; p--) {
    chosenK[p - 1] = back[p][chosenK[p]];
  }

  let switchCount = 0;
  for (let p = 0; p < phraseCount; p++) {
    const s = SHIFT_CANDIDATES[chosenK[p]];
    if (p > 0 && s !== SHIFT_CANDIDATES[chosenK[p - 1]]) switchCount++;
    for (let i = phrases[p].start; i <= phrases[p].end; i++) {
      shifts[i] = s;
    }
  }

  return { shifts, baseShift, phraseCount, switchCount };
}

/** Number of analysed anchors in a parsed `voice-bank.json`. */
function countAnchors(bank: unknown): number {
  const syllables = (bank as { syllables?: Record<string, unknown[]> } | null)?.syllables;
  if (!syllables) return 0;
  return Object.values(syllables).reduce(
    (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
    0,
  );
}

/** Absolute asset URL (works for relative `BASE_URL` in both worklet and dynamic import). */
function assetUrl(file: string): string {
  const base = typeof document !== 'undefined' ? document.baseURI : globalThis.location?.href;
  return new URL(`${SOLFEGE_BASE_URL}${file}`, base).href;
}

/**
 * Hardware-clock-synchronized monophonic vocal solfege engine.
 *
 * One continuous harmonic voice runs inside an AudioWorklet (ScriptProcessor
 * fallback) and is driven by timestamped note messages:
 * - every pitch is synthesized from real-singer spectral envelopes analysed
 *   offline from the SolfeSinger recordings (MIT License), so formants stay
 *   natural at any pitch instead of being resampled by up to six semitones;
 * - rapid or tightly connected notes glide (20-45 ms) and morph vowels inside
 *   one continuous vowel body with a gentle consonant micro-articulation;
 * - consonants are placed before the beat so the vowel lands on time;
 * - sustained notes get a delayed ~5.1 Hz vibrato and a natural breath taper.
 */
class SolfegeVoiceAudioEngine {
  private ctx: AudioContext | null = null;
  private ownsContext = false;
  private busInput: AudioNode | null = null;
  private masterGain: GainNode | null = null;
  private connectedDestination: AudioNode | null = null;
  private busNodes: AudioNode[] = [];
  private volume = 0.72;
  private mutedByStop = false;
  private songOctaveShift = 0;
  private noteOctaveShifts = new Map<string, number>();

  private singerNode: AudioNode | null = null;
  private postToSinger: ((msg: SingerMessage) => void) | null = null;
  private mode: SingerEngineMode = 'none';
  private loadStarted = false;
  private loadToken = 0;
  private abortController: AbortController | null = null;
  private anchorCount = 0;
  private readonly unregisterDiag: () => void;

  constructor() {
    this.unregisterDiag = registerDiagSnapshotProvider('solfege', () =>
      this.getDiagSnapshot(),
    );
  }

  getDiagSnapshot(): Record<string, unknown> {
    return {
      mode: this.mode,
      anchorCount: this.anchorCount,
      hasContext: Boolean(this.ctx),
      contextState: this.ctx ? this.ctx.state : 'none',
      ownsContext: this.ownsContext,
      loadStarted: this.loadStarted,
    };
  }

  /** Returns the number of analysed real-singer anchors loaded into the live voice. */
  getLoadedSampleCount(): number {
    return this.anchorCount;
  }

  /** Active rendering host: AudioWorklet, ScriptProcessor fallback, or not ready. */
  getEngineMode(): SingerEngineMode {
    return this.mode;
  }

  /**
   * Computes phrase-level whole-octave shifts so each bar and continuous phrase
   * shares one steady register centered in the warm `D3..D5` (`50..74`) band
   * and clean `C3..F5` (`48..77`) vocal range.
   */
  setSongOctaveShift(
    leadMelody: ReadonlyArray<VocalShiftNote>,
    timeSignature?: TimeSignature,
  ): void {
    this.noteOctaveShifts.clear();
    if (!leadMelody || leadMelody.length === 0) {
      this.songOctaveShift = 0;
      return;
    }
    const plan = planPhraseOctaveShifts(leadMelody, timeSignature);
    this.songOctaveShift = plan.baseShift;
    for (let i = 0; i < leadMelody.length; i++) {
      const id = leadMelody[i].id;
      if (id !== undefined) {
        this.noteOctaveShifts.set(id, plan.shifts[i]);
      }
    }
  }

  /**
   * Attaches to the shared piano AudioContext and starts loading the voice bank
   * and singer processor immediately (even while `suspended`).
   */
  ensureStarted(
    sharedContext?: AudioContext | null,
    sharedDestination?: AudioNode | null,
  ): void {
    if (sharedContext && sharedContext.state !== 'closed') {
      const nextDest = sharedDestination ?? sharedContext.destination;
      if (this.ctx !== sharedContext) {
        this.teardownSinger();
        this.teardownMasterBus();
        this.releaseOwnedContext();
        this.ctx = sharedContext;
        this.ownsContext = false;
        this.buildBus(sharedContext, nextDest);
      } else if (this.masterGain && this.connectedDestination !== nextDest) {
        try {
          this.masterGain.disconnect();
          this.masterGain.connect(nextDest);
          this.connectedDestination = nextDest;
        } catch {
          // ignore
        }
      }
      if (!this.loadStarted) this.startLoad();
      // The piano owns recovery of the shared clock.
      return;
    }

    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx = getAudioContextConstructor();
      if (!AudioCtx) return;
      this.teardownSinger();
      this.teardownMasterBus();
      try {
        this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      } catch {
        this.ctx = new AudioCtx();
      }
      this.ownsContext = true;
      this.buildBus(this.ctx, this.ctx.destination);
    }

    if (!this.loadStarted) this.startLoad();

    if (this.ownsContext && this.ctx.state !== 'running') {
      void resumeWithTimeout(this.ctx);
    }
  }

  private buildBus(ctx: AudioContext, destination: AudioNode): void {
    try {
      const now = ctx.currentTime;
      // The harmonic voice is already clean: only rumble removal + gentle leveling.
      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.setValueAtTime(85, now);
      highpass.Q.setValueAtTime(0.7, now);

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, now);
      compressor.knee.setValueAtTime(14, now);
      compressor.ratio.setValueAtTime(2.5, now);
      compressor.attack.setValueAtTime(0.008, now);
      compressor.release.setValueAtTime(0.16, now);

      const master = ctx.createGain();
      master.gain.setValueAtTime(this.volume * 0.65, now);

      highpass.connect(compressor);
      compressor.connect(master);
      master.connect(destination);

      this.busInput = highpass;
      this.masterGain = master;
      this.connectedDestination = destination;
      this.mutedByStop = false;
      this.busNodes = [highpass, compressor, master];
    } catch {
      this.busInput = null;
      this.masterGain = null;
      this.connectedDestination = null;
      this.busNodes = [];
    }
  }

  private startLoad(): void {
    const ctx = this.ctx;
    if (this.loadStarted || !ctx || ctx.state === 'closed' || !this.busInput) return;
    this.loadStarted = true;
    const token = ++this.loadToken;
    void this.loadSinger(ctx, token).catch((err) => {
      if (this.loadToken === token) {
        // Allow a later ensureStarted() to retry (e.g. after a network hiccup).
        this.loadStarted = false;
        const isAbort =
          (err instanceof DOMException && err.name === 'AbortError') ||
          (err instanceof Error && err.name === 'AbortError');
        if (!isAbort) {
          reportClientEvent('solfege_load_fail', {
            message: err instanceof Error ? err.message : String(err ?? 'load_error'),
          });
        }
      }
    });
  }

  private isStale(ctx: AudioContext, token: number): boolean {
    return this.loadToken !== token || this.ctx !== ctx || ctx.state === 'closed';
  }

  private async loadSinger(ctx: AudioContext, token: number): Promise<void> {
    const controller = new AbortController();
    this.abortController = controller;
    const timeoutId = globalThis.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    let bank: unknown;
    try {
      const response = await fetch(assetUrl(BANK_FILE), { signal: controller.signal });
      if (!response.ok) throw new Error(`voice bank HTTP ${response.status}`);
      bank = await response.json();
    } finally {
      globalThis.clearTimeout(timeoutId);
      if (this.abortController === controller) this.abortController = null;
    }
    if (this.isStale(ctx, token)) return;

    if (await this.tryStartWorklet(ctx, token, bank)) return;
    if (this.isStale(ctx, token)) return;
    await this.startScriptFallback(ctx, token, bank);
  }

  private async tryStartWorklet(
    ctx: AudioContext,
    token: number,
    bank: unknown,
  ): Promise<boolean> {
    if (!ctx.audioWorklet || typeof AudioWorkletNode === 'undefined') {
      reportClientEvent('solfege_worklet_fallback', {
        message: 'audioworklet_unavailable',
      });
      return false;
    }
    let node: AudioWorkletNode | null = null;
    try {
      await ctx.audioWorklet.addModule(assetUrl(PROCESSOR_FILE));
      if (this.isStale(ctx, token) || !this.busInput) return true;
      node = new AudioWorkletNode(ctx, PROCESSOR_NAME, {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [1],
      });
      const workletNode = node;
      // Port messages are delivered in order, so notes posted after the bank are
      // always rendered with it; no need to wait for the processor's reply (some
      // engines only deliver it once a suspended context starts running).
      workletNode.port.onmessage = (e: MessageEvent) => {
        const data = e.data as { type?: string; anchors?: number } | null;
        if (data && data.type === 'ready' && this.singerNode === workletNode) {
          this.anchorCount = Number(data.anchors) || this.anchorCount;
        }
      };
      workletNode.port.postMessage({ type: 'bank', bank });
      workletNode.connect(this.busInput);
      this.singerNode = workletNode;
      this.postToSinger = (msg) => workletNode.port.postMessage(msg);
      this.mode = 'worklet';
      this.anchorCount = countAnchors(bank);
      return true;
    } catch (err) {
      if (node) {
        try {
          node.port.onmessage = null;
          node.port.close();
          node.disconnect();
        } catch {
          // ignore
        }
      }
      reportClientEvent('solfege_worklet_fallback', {
        message: err instanceof Error ? err.message : String(err ?? 'worklet_error'),
      });
      return false;
    }
  }

  private async startScriptFallback(
    ctx: AudioContext,
    token: number,
    bank: unknown,
  ): Promise<void> {
    if (typeof ctx.createScriptProcessor !== 'function') throw new Error('no audio host');
    const mod = (await import(/* @vite-ignore */ assetUrl(PROCESSOR_FILE))) as SingerModule;
    if (this.isStale(ctx, token) || !this.busInput) return;
    const core = new mod.SingerCore(ctx.sampleRate);
    const anchors = core.setBank(bank);
    const node = ctx.createScriptProcessor(SCRIPT_BUFFER_SIZE, 1, 1);
    node.onaudioprocess = (e: AudioProcessingEvent) => {
      const out = e.outputBuffer.getChannelData(0);
      const t0 = Number.isFinite(e.playbackTime)
        ? e.playbackTime
        : ctx.currentTime + SCRIPT_BUFFER_SIZE / ctx.sampleRate;
      core.render(out, t0, out.length, 0);
    };
    node.connect(this.busInput);
    this.singerNode = node;
    this.postToSinger = (msg) => core.post(msg);
    this.mode = 'script';
    this.anchorCount = anchors;
  }

  setVolume(volume: number): void {
    this.volume = clamp(volume, 0, 1);
    if (this.mutedByStop) return;
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state === 'closed') return;
    try {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(this.volume * 0.65, now, 0.02);
    } catch {
      // ignore
    }
  }

  /**
   * Schedules a single sung solfege syllable on the continuous monophonic voice.
   * Notes that start within 60 ms of the previous note's end are sung legato
   * (pitch glide + vowel morph + soft consonant) instead of being re-attacked.
   */
  singNote(
    midi: number,
    syllable: SolfegeSyllable,
    durationSec: number,
    velocity = 0.8,
    when?: number,
    noteId?: string,
    detuneCents?: number,
  ): void {
    if (this.volume <= 0.005) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return;
    if (!this.loadStarted) this.startLoad();
    const post = this.postToSinger;
    if (!post || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    if (this.mutedByStop && this.masterGain) {
      this.mutedByStop = false;
      try {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(0, now);
        this.masterGain.gain.linearRampToValueAtTime(this.volume * 0.65, now + 0.004);
      } catch {
        // ignore
      }
    }
    const startAt = when !== undefined && Number.isFinite(when) ? Math.max(now, when) : now;
    const noteShift =
      noteId !== undefined ? this.noteOctaveShifts.get(noteId) : undefined;
    const shiftedMidi = Math.round(midi) + (noteShift ?? this.songOctaveShift);
    const tunedMidi =
      detuneCents && Number.isFinite(detuneCents) ? shiftedMidi + detuneCents / 100 : shiftedMidi;
    post({
      type: 'note',
      time: startAt,
      midi: tunedMidi,
      syl: syllable,
      dur: clamp(durationSec, 0.06, 12),
      vel: clamp(velocity, 0.15, 1),
      id: noteId ?? null,
    });
  }

  /** Releases the sounding syllable if it matches `noteId` (ignored when a legato successor follows). */
  stopNote(noteId?: string, when?: number): void {
    const ctx = this.ctx;
    const post = this.postToSinger;
    if (!ctx || !post || ctx.state === 'closed') return;
    const now = ctx.currentTime;
    const at = when !== undefined && Number.isFinite(when) ? Math.max(now, when) : now;
    post({ type: 'off', time: at, id: noteId ?? null });
  }

  /** Cancels all future-scheduled syllables and quickly fades the sounding voice. */
  stopAll(): void {
    this.postToSinger?.({ type: 'stopAll' });
    const ctx = this.ctx;
    const master = this.masterGain;
    if (ctx && master && ctx.state !== 'closed') {
      this.mutedByStop = true;
      try {
        fadeOutGainParam(master.gain, ctx.currentTime, STOP_ALL_RELEASE_SEC, this.volume * 0.65);
      } catch {
        // ignore
      }
    }
  }

  private teardownSinger(): void {
    this.loadToken++;
    this.abortController?.abort();
    this.abortController = null;
    const node = this.singerNode;
    if (node) {
      try {
        if (typeof ScriptProcessorNode !== 'undefined' && node instanceof ScriptProcessorNode) {
          node.onaudioprocess = null;
        }
        if (typeof AudioWorkletNode !== 'undefined' && node instanceof AudioWorkletNode) {
          node.port.onmessage = null;
          node.port.postMessage({ type: 'stopAll' });
          node.port.close();
        }
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.singerNode = null;
    this.postToSinger = null;
    this.mode = 'none';
    this.anchorCount = 0;
    this.loadStarted = false;
  }

  private teardownMasterBus(): void {
    for (const node of this.busNodes) {
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.busNodes = [];
    this.busInput = null;
    this.masterGain = null;
    this.connectedDestination = null;
    this.mutedByStop = false;
  }

  private releaseOwnedContext(): void {
    if (this.ownsContext && this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ownsContext = false;
  }

  dispose(): void {
    this.unregisterDiag();
    this.noteOctaveShifts.clear();
    this.stopAll();
    this.teardownSinger();
    this.teardownMasterBus();
    this.releaseOwnedContext();
    this.ctx = null;
  }
}

export const solfegeVoiceAudio = new SolfegeVoiceAudioEngine();
