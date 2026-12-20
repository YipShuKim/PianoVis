import { fadeOutGainParam, resumeWithTimeout } from './pianoAudio';
import type { SolfegeSyllable } from '../utils/leadMelody';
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

const MIN_VOCAL_MIDI = 48; // C3
const MAX_VOCAL_MIDI = 74; // D5
const TARGET_MEDIAN_MIDI = 56; // G#3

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

function foldMidiToVocalRange(midi: number, songOctaveShift = 0): number {
  let m = Math.round(midi) + songOctaveShift;
  while (m < MIN_VOCAL_MIDI) m += 12;
  while (m > MAX_VOCAL_MIDI) m -= 12;
  return m;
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
   * Computes a whole-octave shift centering the song's lead melody median
   * around `G#3` (MIDI 56) within the warm `C3..D5` (`48..74`) vocal register.
   */
  setSongOctaveShift(leadMelody: ReadonlyArray<{ midi: number }>): void {
    if (!leadMelody || leadMelody.length === 0) {
      this.songOctaveShift = 0;
      return;
    }
    const midis = leadMelody.map((n) => n.midi).sort((a, b) => a - b);
    const medianMidi = midis[Math.floor(midis.length / 2)];
    this.songOctaveShift = Math.round((TARGET_MEDIAN_MIDI - medianMidi) / 12) * 12;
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
    const foldedMidi = foldMidiToVocalRange(midi, this.songOctaveShift);
    const tunedMidi =
      detuneCents && Number.isFinite(detuneCents) ? foldedMidi + detuneCents / 100 : foldedMidi;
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
    this.stopAll();
    this.teardownSinger();
    this.teardownMasterBus();
    this.releaseOwnedContext();
    this.ctx = null;
  }
}

export const solfegeVoiceAudio = new SolfegeVoiceAudioEngine();
