import type { AudioEngineMode } from '../types/piano';
import { KEY_RANGE, midiToFreq } from '../utils/musicTheory';

const SALAMANDER_BASE_URL = `${import.meta.env.BASE_URL}audio/salamander/`;

/**
 * Complete Salamander Grand Piano multi-sample set (30 MP3s across A0..C8,
 * spaced every minor third).
 */
export const SALAMANDER_SAMPLE_NOTES = [
  'A0',
  'C1',
  'Ds1',
  'Fs1',
  'A1',
  'C2',
  'Ds2',
  'Fs2',
  'A2',
  'C3',
  'Ds3',
  'Fs3',
  'A3',
  'C4',
  'Ds4',
  'Fs4',
  'A4',
  'C5',
  'Ds5',
  'Fs5',
  'A5',
  'C6',
  'Ds6',
  'Fs6',
  'A6',
  'C7',
  'Ds7',
  'Fs7',
  'A7',
  'C8',
] as const;

/**
 * Progressive load order: core middle octaves (C3..C6) first so typical songs
 * upgrade to real concert grand samples within ~1-2 seconds, then adjacent
 * octaves, then keyboard extremes.
 */
const LOAD_PRIORITY_NOTES: readonly string[] = [
  // Core middle range (C4..C5 first, then C3..B3 & Ds5..C6)
  'C4',
  'Fs4',
  'Ds4',
  'A4',
  'C5',
  'Fs5',
  'Ds5',
  'A5',
  'C3',
  'Fs3',
  'Ds3',
  'A3',
  'C6',
  // Adjacent low/high registers
  'C2',
  'Fs2',
  'Ds2',
  'A2',
  'Ds6',
  'Fs6',
  'A6',
  'C7',
  // Outer extremes
  'A1',
  'Fs1',
  'Ds1',
  'C1',
  'A0',
  'Ds7',
  'Fs7',
  'A7',
  'C8',
];

const CORE_READY_THRESHOLD = 10;
const MAX_SAMPLE_PITCH_SHIFT_SEMITONES = 9;
const MAX_VOICES = 48;
const FETCH_CONCURRENCY = 2;
const FETCH_IDLE_PACE_MS = 80;
const FETCH_TIMEOUT_MS = 12000;

const DRY_MIX = 0.78;
const WET_MIX = 0.22;
const HALL_IR_SECONDS = 2.2;

const DAMPER_RELEASE_SEC = 0.28;
const STEAL_RELEASE_SEC = 0.022;
const STOP_ALL_RELEASE_SEC = 0.04;

const NOTE_NAME_TO_PC: Readonly<Record<string, number>> = {
  C: 0,
  Ds: 3,
  Fs: 6,
  A: 9,
};

const SYNTH_PARTIALS: readonly { harmonic: number; gain: number; decayMult: number }[] = [
  { harmonic: 1, gain: 1.0, decayMult: 1.0 },
  { harmonic: 2, gain: 0.42, decayMult: 0.78 },
  { harmonic: 3, gain: 0.21, decayMult: 0.58 },
  { harmonic: 4, gain: 0.11, decayMult: 0.42 },
  { harmonic: 6, gain: 0.045, decayMult: 0.28 },
];

type StatusListener = (
  mode: AudioEngineMode,
  loadedCount: number,
  totalCount: number,
) => void;

interface ActiveVoice {
  key: string;
  midi: number;
  kind: 'sample' | 'synth';
  startedAt: number;
  peakAmp: number;
  heldByPedalAt: number | null;
  scheduledReleaseAt: number | null;
  outputGain: GainNode;
  panner: StereoPannerNode;
  filter: BiquadFilterNode | null;
  sources: AudioScheduledSourceNode[];
  nodesToDisconnect: AudioNode[];
  isReleasing: boolean;
  isDisposed: boolean;
  cleanupTimer: number | null;
}

interface ScheduledPedalEvent {
  time: number;
  active: boolean;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function sampleNameToMidi(name: string): number {
  const match = /^([A-G]s?)(-?\d+)$/.exec(name);
  if (!match) {
    throw new Error(`Invalid Salamander sample name: ${name}`);
  }
  const pc = NOTE_NAME_TO_PC[match[1]];
  const octave = Number(match[2]);
  return (octave + 1) * 12 + pc;
}

/**
 * Normalizes velocity into [0.03, 1]. Accepts either normalized [0..1]
 * (standard in SongDefinition) or MIDI integer scale (1..127).
 */
function normalizeVelocity(velocity?: number): number {
  if (velocity === undefined || !Number.isFinite(velocity)) return 0.72;
  const scaled = velocity > 1 ? velocity / 127 : velocity;
  return clamp(scaled, 0.03, 1);
}

/** Maps piano key position (A0..C8) to subtle stereo concert panorama. */
function midiToPan(midi: number): number {
  const norm =
    (midi - KEY_RANGE.MIN_MIDI) / (KEY_RANGE.MAX_MIDI - KEY_RANGE.MIN_MIDI);
  return clamp(norm * 1.1 - 0.55, -0.55, 0.55);
}

/**
 * Natural grand piano decay time constant (seconds) scaled by pitch:
 * bass A0 rings ~5s, middle C4 ~2.6s, treble C8 decays briskly ~0.8s.
 */
function midiToDecaySeconds(midi: number): number {
  const norm = clamp(
    (midi - KEY_RANGE.MIN_MIDI) / (KEY_RANGE.MAX_MIDI - KEY_RANGE.MIN_MIDI),
    0,
    1,
  );
  return 5.1 * Math.pow(0.8 / 5.1, Math.pow(norm, 0.9));
}

/** Subtle string inharmonicity coefficient B (stiffer shorter strings in treble). */
function midiToInharmonicity(midi: number): number {
  const norm = clamp(
    (midi - KEY_RANGE.MIN_MIDI) / (KEY_RANGE.MAX_MIDI - KEY_RANGE.MIN_MIDI),
    0,
    1,
  );
  return 0.0001 + 0.0014 * Math.pow(norm, 2.1);
}

/**
 * Synthesizes a realistic stereo concert-hall impulse response (~2.2s)
 * with early reflections and progressive high-frequency air damping.
 */
function createHallImpulseResponse(ctx: AudioContext): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * HALL_IR_SECONDS);
  const buffer = ctx.createBuffer(2, length, sampleRate);

  const earlyTaps: readonly { timeMs: number; gain: number; pan: number }[] = [
    { timeMs: 11, gain: 0.42, pan: -0.45 },
    { timeMs: 17, gain: 0.36, pan: 0.5 },
    { timeMs: 24, gain: 0.31, pan: -0.25 },
    { timeMs: 33, gain: 0.27, pan: 0.32 },
    { timeMs: 46, gain: 0.22, pan: -0.6 },
    { timeMs: 58, gain: 0.19, pan: 0.58 },
    { timeMs: 73, gain: 0.16, pan: -0.15 },
  ];

  // Deterministic PRNG so the hall sound is consistent across sessions.
  let seed = 0x51a0f3c7;
  const nextRand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);

    // Seed early reflections
    for (const tap of earlyTaps) {
      const idx = Math.floor((tap.timeMs / 1000) * sampleRate);
      if (idx >= 0 && idx < length) {
        const chWeight = ch === 0 ? 1 - Math.max(0, tap.pan) * 0.5 : 1 + Math.min(0, tap.pan) * 0.5;
        data[idx] += tap.gain * chWeight;
      }
    }

    // Diffuse tail with exponential decay and progressive lowpass darkening
    let lpState = 0;
    const attackSamples = Math.floor(sampleRate * 0.014);
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const onset = i < attackSamples ? i / attackSamples : 1;
      const env = onset * Math.pow(1 - t, 2.75);
      // Darker filter coefficient over time simulates high-frequency air absorption
      const cutoffAlpha = 0.42 * (1 - t * 0.72) + 0.06;
      const white = nextRand();
      lpState += cutoffAlpha * (white - lpState);
      data[i] += lpState * env * 0.34;
    }

    // Energy-normalize per channel (unit RMS power) so DRY_MIX=0.78 / WET_MIX=0.22
    // delivers a true, balanced concert hall blend without booming or clipping.
    let energy = 0;
    for (let i = 0; i < length; i++) {
      energy += data[i] * data[i];
    }
    if (energy > 0) {
      const normScale = 0.85 / Math.sqrt(energy);
      for (let i = 0; i < length; i++) {
        data[i] *= normScale;
      }
    }
  }

  return buffer;
}

/** Creates a reusable short white-noise buffer for felt-hammer strike transients. */
function createHammerNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * 0.06);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 0x2f6e2b1d;
  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const rand = (seed / 0xffffffff) * 2 - 1;
    const env = Math.pow(1 - i / length, 2.0);
    data[i] = rand * env;
  }
  return buffer;
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

/**
 * Dual-tier concert grand piano Web Audio engine:
 * - Tier 1: Real Salamander Grand Piano MP3 multi-samples (progressively loaded,
 *   middle octaves prioritized) with smooth pitch-shift interpolation.
 * - Tier 2: Warm acoustic grand piano additive synthesizer fallback with
 *   inharmonic partials, unison detuning, felt-hammer transient, and dynamic filter.
 *
 * All voices feed a stereo concert hall acoustics graph (key panning, procedural
 * stereo convolution reverb, gentle mastering compressor, smoothed master gain).
 */
export class PianoAudioEngine {
  private ctx: AudioContext | null = null;
  private dryGain: GainNode | null = null;
  private wetSend: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;
  private busNodes: AudioNode[] = [];
  private hammerNoiseBuffer: AudioBuffer | null = null;

  private readonly sampleBuffers = new Map<number, AudioBuffer>();
  private readonly loadedSampleMidis: number[] = [];
  private loadStarted = false;
  private loadAborted = false;
  private abortControllers = new Set<AbortController>();

  private engineMode: AudioEngineMode = 'synth';
  private volume = 0.85;
  private pedalDown = false;
  private pedalTimeline: ScheduledPedalEvent[] = [];
  private disposed = false;

  private readonly activeVoices = new Map<string, ActiveVoice>();
  private readonly sustainedVoices = new Set<ActiveVoice>();
  private readonly allVoices = new Set<ActiveVoice>();
  private readonly statusListeners = new Set<StatusListener>();
  private readonly audioStateListeners = new Set<(state: AudioContextState) => void>();
  private readonly contextRecreatedListeners = new Set<(ctx: AudioContext) => void>();
  private handleCtxStateChange: (() => void) | null = null;
  private recoverPromise: Promise<boolean> | null = null;
  private keepAliveAudio: HTMLAudioElement | null = null;
  private lastObservedAudioTime = -1;
  private lastObservedAdvanceMs = 0;

  /**
   * 12.5ms valid 16-bit mono 8kHz silent PCM WAV data-URI used to lock the
   * iOS/iPadOS media playback route (bypasses mute switch & transient drops).
   */
  private static readonly SILENT_WAV_DATA_URI =
    'data:audio/wav;base64,UklGRuwAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YcgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==';

  private observeHardwareClock(ctx: AudioContext): void {
    if (ctx.state !== 'running') return;
    const nowMs = performance.now();
    const t = ctx.currentTime;
    if (this.lastObservedAudioTime < 0 || t > this.lastObservedAudioTime + 1e-4) {
      this.lastObservedAudioTime = t;
      this.lastObservedAdvanceMs = nowMs;
    } else if (t < this.lastObservedAudioTime - 0.1) {
      // Clock reset backwards; re-baseline
      this.lastObservedAudioTime = t;
      this.lastObservedAdvanceMs = nowMs;
    }
  }

  private isClockConfirmedStuck(ctx: AudioContext): boolean {
    if (ctx.state !== 'running') return false;
    if (this.lastObservedAudioTime < 0) return false;
    if (ctx.currentTime > this.lastObservedAudioTime + 1e-4) {
      this.observeHardwareClock(ctx);
      return false;
    }
    return performance.now() - this.lastObservedAdvanceMs >= 1000;
  }

  /**
   * Synchronously unlocks/keeps alive the iOS media audio route inside a user
   * gesture using a quiet looping silent PCM WAV (`volume = 0.01`, unmuted).
   */
  private ensureIosAudioRouteUnlocked(): void {
    if (this.disposed || typeof document === 'undefined') return;
    try {
      if (!this.keepAliveAudio) {
        const audio = document.createElement('audio');
        audio.setAttribute('playsinline', '');
        audio.setAttribute('webkit-playsinline', '');
        audio.loop = true;
        audio.preload = 'auto';
        audio.src = PianoAudioEngine.SILENT_WAV_DATA_URI;
        audio.muted = false;
        audio.volume = 0.01;
        this.keepAliveAudio = audio;
      }
      if (this.keepAliveAudio.paused) {
        void this.keepAliveAudio.play().catch(() => {});
      }
    } catch {
      // Safe to ignore on restricted environments
    }
  }

  /** Pauses the hidden iOS audio route keep-alive element when entering background. */
  pauseKeepAlive(): void {
    if (!this.keepAliveAudio) return;
    try {
      this.keepAliveAudio.pause();
    } catch {
      // ignore
    }
  }

  /** Exposes the shared post-fader master limiter input for vocal/aux buses. */
  getMasterLimiterInput(): AudioNode | null {
    if (!this.ctx || this.ctx.state === 'closed') return null;
    return this.masterLimiter;
  }

  /** Subscribes to full AudioContext recreation (e.g. after iOS CoreAudio freeze). */
  onContextRecreated(cb: (ctx: AudioContext) => void): () => void {
    this.contextRecreatedListeners.add(cb);
    return () => {
      this.contextRecreatedListeners.delete(cb);
    };
  }

  private emitContextRecreated(ctx: AudioContext): void {
    for (const listener of this.contextRecreatedListeners) {
      try {
        listener(ctx);
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  private configureAudioSession(): void {
    try {
      const nav = navigator as { audioSession?: { type: string } };
      if (nav?.audioSession && nav.audioSession.type !== 'playback') {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Unsupported outside Safari / iOS 17+
    }
  }

  /** Returns whether the underlying AudioContext is currently actively running. */
  isAudioRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  /** Subscribes to `AudioContext.state` transitions (`running` / `suspended` / `interrupted` / `closed`). */
  onAudioStateChange(cb: (state: AudioContextState) => void): () => void {
    this.audioStateListeners.add(cb);
    return () => {
      this.audioStateListeners.delete(cb);
    };
  }

  private emitAudioState(state: AudioContextState): void {
    for (const listener of this.audioStateListeners) {
      try {
        listener(state);
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  /** Exposes the active AudioContext (if initialized) for optional sharing. */
  getAudioContext(): AudioContext | null {
    return this.ctx;
  }

  /**
   * Returns the authoritative hardware audio clock time (`AudioContext.currentTime`)
   * when running, falling back to `performance.now() / 1000` when unavailable.
   */
  getClockTime(): number {
    if (this.ctx && this.ctx.state === 'running') {
      this.observeHardwareClock(this.ctx);
      return this.ctx.currentTime;
    }
    return performance.now() / 1000;
  }

  /** Returns estimated hardware output latency in seconds, clamped to [0, 0.25]. */
  getOutputLatencySec(): number {
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return 0;
    const raw =
      (Number.isFinite(ctx.outputLatency) ? ctx.outputLatency : 0) +
      (Number.isFinite(ctx.baseLatency) ? ctx.baseLatency : 0);
    return clamp(raw, 0, 0.25);
  }

  /**
   * Creates/resumes the AudioContext on user gesture, initializes the concert
   * hall acoustics graph, and kicks off non-blocking Salamander sample loading.
   */
  async ensureStarted(): Promise<void> {
    if (this.disposed) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    // Never block progressive MP3 loading behind `await ctx.resume()`, which stays
    // pending indefinitely on refreshed pages when browser autoplay is gated.
    if (!this.loadStarted && !this.disposed) {
      this.startProgressiveSampleLoad();
    }

    if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
      this.kickWebKitClock(ctx);
      try {
        await ctx.resume();
      } catch {
        // Autoplay policy may still block until next gesture; safe to ignore.
      }
      if (ctx.state === 'running') {
        this.kickWebKitClock(ctx);
      }
    }
  }

  /** Plays a 1-sample silent buffer to wake WebKit's hardware audio clock on iOS/iPadOS. */
  private kickWebKitClock(ctx: AudioContext): void {
    try {
      const buf = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Safe to ignore on restricted audio states
    }
  }

  /**
   * Recovers Web Audio after returning from iOS/iPadOS background/lockscreen.
   * NEVER recreates AudioContext asynchronously outside a user gesture (which
   * leaves iOS Safari permanently suspended). Only recreates synchronously
   * when `opts.fromGesture === true` and the running clock is confirmed stuck
   * for >= 1000ms.
   */
  recoverAfterBackground(opts?: { fromGesture?: boolean }): Promise<boolean> {
    if (this.disposed) return Promise.resolve(false);
    const fromGesture = opts?.fromGesture === true;

    this.configureAudioSession();
    if (fromGesture) {
      this.ensureIosAudioRouteUnlocked();
    }

    let ctx = this.ensureContext();
    if (!ctx) return Promise.resolve(false);

    // Only recreate SYNCHRONOUSLY inside a user gesture when confirmed frozen >= 1000ms.
    if (fromGesture && this.isClockConfirmedStuck(ctx)) {
      const freshCtx = this.recreateContext();
      if (!freshCtx) return Promise.resolve(false);
      ctx = freshCtx;
      this.kickWebKitClock(ctx);
      this.emitContextRecreated(ctx);
    }

    if (!this.loadStarted && !this.disposed) {
      this.startProgressiveSampleLoad();
    }

    if (ctx.state === 'running') {
      this.observeHardwareClock(ctx);
      this.emitAudioState('running');
      return Promise.resolve(true);
    }

    if (this.recoverPromise) return this.recoverPromise;

    const targetCtx = ctx;
    this.kickWebKitClock(targetCtx);
    const promise = (async (): Promise<boolean> => {
      if (
        targetCtx.state === 'suspended' ||
        (targetCtx.state as string) === 'interrupted'
      ) {
        try {
          await targetCtx.resume();
        } catch {
          // May still require a user gesture on iOS Safari.
        }
      }
      if (this.disposed || this.ctx !== targetCtx) {
        return this.isAudioRunning();
      }
      if (targetCtx.state === 'running') {
        this.observeHardwareClock(targetCtx);
      }
      this.emitAudioState(targetCtx.state);
      return targetCtx.state === 'running';
    })().finally(() => {
      if (this.recoverPromise === promise) {
        this.recoverPromise = null;
      }
    });
    this.recoverPromise = promise;
    return promise;
  }

  private recreateContext(): AudioContext | null {
    if (this.disposed) return null;
    this.stopAll();
    for (const controller of this.abortControllers) {
      controller.abort();
    }
    this.abortControllers.clear();
    this.loadAborted = true;
    this.loadStarted = false;
    this.sampleBuffers.clear();
    this.loadedSampleMidis.length = 0;

    if (this.ctx) {
      if (this.handleCtxStateChange) {
        try {
          this.ctx.removeEventListener('statechange', this.handleCtxStateChange);
        } catch {
          // ignore
        }
        this.handleCtxStateChange = null;
      }
      if (this.ctx.state !== 'closed') {
        void this.ctx.close().catch(() => {});
      }
    }

    for (const node of this.busNodes) {
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.busNodes = [];
    this.ctx = null;
    this.dryGain = null;
    this.wetSend = null;
    this.masterGain = null;
    this.masterLimiter = null;
    this.hammerNoiseBuffer = null;
    this.lastObservedAudioTime = -1;
    this.lastObservedAdvanceMs = 0;

    const freshCtx = this.ensureContext();
    if (freshCtx) {
      this.startProgressiveSampleLoad();
    }
    return freshCtx;
  }

  private ensureContext(): AudioContext | null {
    if (this.disposed) return null;
    if (this.ctx && this.ctx.state !== 'closed') {
      return this.ctx;
    }

    this.configureAudioSession();
    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) return null;

    let ctx: AudioContext;
    try {
      ctx = new AudioCtx({ latencyHint: 'interactive' });
    } catch {
      ctx = new AudioCtx();
    }
    this.ctx = ctx;
    const onStateChange = () => {
      if (this.disposed) return;
      this.emitAudioState(ctx.state);
    };
    this.handleCtxStateChange = onStateChange;
    ctx.addEventListener('statechange', onStateChange);
    this.emitAudioState(ctx.state);

    // Master bus: dry (78%) + convolver hall wet (22%) -> compressor -> master gain -> shared limiter -> output
    const dryGain = ctx.createGain();
    dryGain.gain.value = DRY_MIX;

    const wetSend = ctx.createGain();
    wetSend.gain.value = 1.0;

    const convolver = ctx.createConvolver();
    convolver.normalize = false;
    convolver.buffer = createHallImpulseResponse(ctx);

    const wetGain = ctx.createGain();
    wetGain.gain.value = WET_MIX;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 3.2;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.18;

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.volume;

    const masterLimiter = ctx.createDynamicsCompressor();
    masterLimiter.threshold.value = -2.0;
    masterLimiter.knee.value = 6;
    masterLimiter.ratio.value = 16;
    masterLimiter.attack.value = 0.002;
    masterLimiter.release.value = 0.08;

    dryGain.connect(compressor);
    wetSend.connect(convolver);
    convolver.connect(wetGain);
    wetGain.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(masterLimiter);
    masterLimiter.connect(ctx.destination);

    this.dryGain = dryGain;
    this.wetSend = wetSend;
    this.masterGain = masterGain;
    this.masterLimiter = masterLimiter;
    this.busNodes = [
      dryGain,
      wetSend,
      convolver,
      wetGain,
      compressor,
      masterGain,
      masterLimiter,
    ];
    this.hammerNoiseBuffer = createHammerNoiseBuffer(ctx);

    return ctx;
  }

  private setEngineMode(nextMode: AudioEngineMode): void {
    const modeChanged = this.engineMode !== nextMode;
    this.engineMode = nextMode;
    if (modeChanged) {
      this.emitStatus();
    }
  }

  private emitStatus(): void {
    const count = this.sampleBuffers.size;
    const total = SALAMANDER_SAMPLE_NOTES.length;
    for (const listener of this.statusListeners) {
      try {
        listener(this.engineMode, count, total);
      } catch {
        // Isolate listener errors
      }
    }
  }

  private startProgressiveSampleLoad(): void {
    if (this.loadStarted || this.disposed) return;
    this.loadStarted = true;
    this.loadAborted = false;
    this.setEngineMode('loading');

    const queue = [...LOAD_PRIORITY_NOTES];
    let nextIndex = 0;

    const worker = async (): Promise<void> => {
      while (!this.loadAborted && !this.disposed) {
        const idx = nextIndex++;
        if (idx >= queue.length) return;
        const noteName = queue[idx];
        await this.fetchAndDecodeSample(noteName);
        if (!this.loadAborted && !this.disposed && idx + workerCount < queue.length) {
          await new Promise<void>((resolve) => {
            globalThis.setTimeout(resolve, FETCH_IDLE_PACE_MS);
          });
        }
      }
    };

    const workers: Promise<void>[] = [];
    const workerCount = Math.min(FETCH_CONCURRENCY, queue.length);
    for (let i = 0; i < workerCount; i++) {
      workers.push(worker());
    }

    void Promise.allSettled(workers).then(() => {
      if (this.disposed || this.loadAborted) return;
      if (this.sampleBuffers.size > 0) {
        this.setEngineMode('salamander');
      } else {
        this.setEngineMode('synth');
      }
    });
  }

  private async fetchAndDecodeSample(noteName: string): Promise<void> {
    if (this.disposed || this.loadAborted || !this.ctx || this.ctx.state === 'closed') {
      return;
    }

    const midi = sampleNameToMidi(noteName);
    if (this.sampleBuffers.has(midi)) return;

    const controller = new AbortController();
    this.abortControllers.add(controller);
    const timeoutId = globalThis.setTimeout(() => {
      controller.abort();
    }, FETCH_TIMEOUT_MS);

    try {
      const url = `${SALAMANDER_BASE_URL}${noteName}.mp3`;
      const response = await fetch(url, {
        signal: controller.signal,
      });
      if (!response.ok) return;

      const arrayBuffer = await response.arrayBuffer();
      const ctx = this.ctx;
      if (this.disposed || this.loadAborted || !ctx || ctx.state === 'closed') {
        return;
      }

      const decoded = await ctx.decodeAudioData(arrayBuffer);
      if (this.disposed || this.loadAborted) return;

      this.sampleBuffers.set(midi, decoded);
      this.loadedSampleMidis.push(midi);
      this.loadedSampleMidis.sort((a, b) => a - b);

      // Promote to 'salamander' as soon as core middle-register samples are ready
      if (this.engineMode === 'loading' && this.sampleBuffers.size >= CORE_READY_THRESHOLD) {
        this.engineMode = 'salamander';
      }
      this.emitStatus();
    } catch {
      // Gracefully ignore CORS, offline, abort, or decode errors to stay silent.
    } finally {
      globalThis.clearTimeout(timeoutId);
      this.abortControllers.delete(controller);
    }
  }

  /** Finds nearest loaded Salamander sample within an acceptable pitch-shift window. */
  private findNearestSample(midi: number): { midi: number; buffer: AudioBuffer } | null {
    const midis = this.loadedSampleMidis;
    if (midis.length === 0) return null;

    let bestMidi = midis[0];
    let bestDist = Math.abs(midi - bestMidi);

    for (let i = 1; i < midis.length; i++) {
      const candidate = midis[i];
      const dist = Math.abs(midi - candidate);
      // Slight tie-break to higher sample pitched gently down for warmer sustain
      if (dist < bestDist || (dist === bestDist && candidate > bestMidi)) {
        bestDist = dist;
        bestMidi = candidate;
      }
    }

    if (bestDist > MAX_SAMPLE_PITCH_SHIFT_SEMITONES) return null;
    const buffer = this.sampleBuffers.get(bestMidi);
    return buffer ? { midi: bestMidi, buffer } : null;
  }

  /** Triggers a piano note using Tier 1 Salamander sample or Tier 2 warm synth. */
  noteOn(midi: number, velocity = 0.72, id?: string, when?: number): void {
    if (this.disposed || !Number.isFinite(midi)) return;

    const ctx = this.ensureContext();
    if (!ctx || !this.dryGain || !this.wetSend) return;

    if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
      void ctx.resume().catch(() => {});
    }
    if (!this.loadStarted) {
      this.startProgressiveSampleLoad();
    }
    // Avoid piling up dead voices on a suspended hardware clock; PlaybackEngine
    // will re-anchor and re-seed active notes once the context enters 'running'.
    if (ctx.state !== 'running') {
      return;
    }
    this.observeHardwareClock(ctx);

    const now = ctx.currentTime;
    const startAt =
      when !== undefined && Number.isFinite(when) ? Math.max(now, when) : now;
    const clampedMidi = clamp(Math.round(midi), KEY_RANGE.MIN_MIDI, KEY_RANGE.MAX_MIDI);
    const vel = normalizeVelocity(velocity);
    const key = id ?? String(clampedMidi);

    // Re-articulation: cleanly damp any existing voice sharing this key
    const existing = this.activeVoices.get(key);
    if (existing) {
      this.activeVoices.delete(key);
      this.sustainedVoices.delete(existing);
      const dampAt = Math.max(now, startAt - 0.012);
      this.releaseVoiceAt(existing, dampAt, STEAL_RELEASE_SEC);
    }

    // Enforce polyphony ceiling safely
    this.enforceVoiceCap(now);

    const sampleMatch = this.findNearestSample(clampedMidi);
    const voice = sampleMatch
      ? this.spawnSampleVoice(
          ctx,
          key,
          clampedMidi,
          vel,
          sampleMatch.midi,
          sampleMatch.buffer,
          startAt,
        )
      : this.spawnSynthVoice(ctx, key, clampedMidi, vel, startAt);

    this.activeVoices.set(key, voice);
    this.allVoices.add(voice);
  }

  private spawnSampleVoice(
    ctx: AudioContext,
    key: string,
    midi: number,
    velocity: number,
    sampleMidi: number,
    buffer: AudioBuffer,
    startAt: number,
  ): ActiveVoice {
    const pan = midiToPan(midi);
    const pitchRatio = Math.pow(2, (midi - sampleMidi) / 12);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.setValueAtTime(pitchRatio, startAt);

    // Velocity-sensitive tone filter so pp stays velvety and ff gleams
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const noteFreq = midiToFreq(midi);
    const brightCutoff = clamp(noteFreq * 2.2 + 950 + Math.pow(velocity, 1.3) * 10500, 700, 18000);
    filter.frequency.setValueAtTime(brightCutoff, startAt);
    filter.Q.setValueAtTime(0.65, startAt);

    // Subtle register trim so upper notes never pierce and bass remains warm
    const registerNorm =
      (midi - KEY_RANGE.MIN_MIDI) / (KEY_RANGE.MAX_MIDI - KEY_RANGE.MIN_MIDI);
    const registerTrim = 1.12 - registerNorm * 0.24;
    const amp = Math.pow(velocity, 1.32) * 0.88 * registerTrim;

    const outputGain = ctx.createGain();
    outputGain.gain.setValueAtTime(0.0001, startAt);
    outputGain.gain.linearRampToValueAtTime(amp, startAt + 0.003);

    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(pan, startAt);

    source.connect(filter);
    filter.connect(outputGain);
    outputGain.connect(panner);
    panner.connect(this.dryGain!);
    panner.connect(this.wetSend!);

    const voice: ActiveVoice = {
      key,
      midi,
      kind: 'sample',
      startedAt: startAt,
      peakAmp: amp,
      heldByPedalAt: null,
      scheduledReleaseAt: null,
      outputGain,
      panner,
      filter,
      sources: [source],
      nodesToDisconnect: [source, filter, outputGain, panner],
      isReleasing: false,
      isDisposed: false,
      cleanupTimer: null,
    };

    source.onended = () => {
      this.cleanupVoice(voice);
    };

    source.start(startAt);
    return voice;
  }

  private spawnSynthVoice(
    ctx: AudioContext,
    key: string,
    midi: number,
    velocity: number,
    startAt: number,
  ): ActiveVoice {
    const baseFreq = midiToFreq(midi);
    const pan = midiToPan(midi);
    const decaySec = midiToDecaySeconds(midi);
    const inharmB = midiToInharmonicity(midi);
    const nyquistLimit = ctx.sampleRate * 0.44;
    const registerNorm =
      (midi - KEY_RANGE.MIN_MIDI) / (KEY_RANGE.MAX_MIDI - KEY_RANGE.MIN_MIDI);

    const outputGain = ctx.createGain();
    const velGain = Math.pow(velocity, 1.38) * 0.34;
    const sustainLevel = clamp(velGain * (0.46 - registerNorm * 0.1), 0.002, velGain);
    const initialPluckEnd = startAt + 0.1 + (1 - registerNorm) * 0.13;

    // Click-free attack -> fast initial pluck drop -> warm singing sustain decay
    outputGain.gain.setValueAtTime(0.0001, startAt);
    outputGain.gain.linearRampToValueAtTime(velGain, startAt + 0.0035);
    outputGain.gain.exponentialRampToValueAtTime(Math.max(0.0008, sustainLevel), initialPluckEnd);
    outputGain.gain.exponentialRampToValueAtTime(0.0006, startAt + decaySec + 0.15);

    // Velocity-sensitive resonant lowpass filter
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const peakCutoff = clamp(
      baseFreq * (2.1 + velocity * 5.8) + 420 + velocity * 2600,
      480,
      Math.min(16500, nyquistLimit),
    );
    const sustainCutoff = clamp(
      baseFreq * (1.25 + velocity * 1.9) + 280,
      360,
      peakCutoff,
    );
    filter.frequency.setValueAtTime(peakCutoff, startAt);
    filter.frequency.exponentialRampToValueAtTime(
      sustainCutoff,
      startAt + 0.32 + (1 - registerNorm) * 0.78,
    );
    filter.Q.setValueAtTime(1.15 - registerNorm * 0.4, startAt);

    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(pan, startAt);

    filter.connect(outputGain);
    outputGain.connect(panner);
    panner.connect(this.dryGain!);
    panner.connect(this.wetSend!);

    const sources: AudioScheduledSourceNode[] = [];
    const nodesToDisconnect: AudioNode[] = [filter, outputGain, panner];
    const stopAt = startAt + decaySec + 0.35;

    // Harmonic partials with subtle inharmonic stretch & twin-string unison detune
    for (const partial of SYNTH_PARTIALS) {
      const stretch = Math.sqrt(1 + inharmB * partial.harmonic * partial.harmonic);
      const partialFreq = baseFreq * partial.harmonic * stretch;
      if (partialFreq >= nyquistLimit) continue;

      // Boost upper partials slightly in bass for full tone; soften in high treble
      const registerWeight =
        partial.harmonic === 1
          ? 1.0
          : clamp(
              partial.gain *
                (partial.harmonic >= 3 ? 1.18 - registerNorm * 0.65 : 1.08 - registerNorm * 0.32) *
                (0.55 + velocity * 0.6),
              0.015,
              1.0,
            );

      const partialGain = ctx.createGain();
      const partialDecay = Math.max(0.22, decaySec * partial.decayMult);
      partialGain.gain.setValueAtTime(registerWeight, startAt);
      partialGain.gain.exponentialRampToValueAtTime(0.0005, startAt + partialDecay);
      partialGain.connect(filter);
      nodesToDisconnect.push(partialGain);

      if (partial.harmonic === 1) {
        // Twin-string unison pair (±1.2 cents) for warm acoustic bloom
        const detunes = [-1.2, 1.2];
        for (const cents of detunes) {
          const osc = ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(partialFreq, startAt);
          osc.detune.setValueAtTime(cents, startAt);
          const pairGain = ctx.createGain();
          pairGain.gain.value = 0.56;
          osc.connect(pairGain);
          pairGain.connect(partialGain);
          osc.start(startAt);
          osc.stop(stopAt);
          sources.push(osc);
          nodesToDisconnect.push(osc, pairGain);
        }
      } else {
        const osc = ctx.createOscillator();
        osc.type = partial.harmonic === 2 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(partialFreq, startAt);
        // Very faint detuning on upper overtones prevents sterile static phasing
        osc.detune.setValueAtTime((partial.harmonic % 2 === 0 ? 1 : -1) * 0.9, startAt);
        osc.connect(partialGain);
        osc.start(startAt);
        osc.stop(stopAt);
        sources.push(osc);
        nodesToDisconnect.push(osc);
      }
    }

    // Soft felt-hammer strike transient (brief 8-18ms bandpass-filtered noise burst)
    if (this.hammerNoiseBuffer) {
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.hammerNoiseBuffer;

      const hammerFilter = ctx.createBiquadFilter();
      hammerFilter.type = 'bandpass';
      const hammerCenter = clamp(baseFreq * 2.6 + velocity * 950, 380, 5800);
      hammerFilter.frequency.setValueAtTime(hammerCenter, startAt);
      hammerFilter.Q.setValueAtTime(1.4, startAt);

      const hammerDuration = 0.008 + (1 - registerNorm) * 0.01;
      const hammerGain = ctx.createGain();
      const hammerPeak = Math.pow(velocity, 1.55) * 0.24;
      hammerGain.gain.setValueAtTime(0.0001, startAt);
      hammerGain.gain.linearRampToValueAtTime(hammerPeak, startAt + 0.002);
      hammerGain.gain.exponentialRampToValueAtTime(0.0001, startAt + hammerDuration);

      noiseSrc.connect(hammerFilter);
      hammerFilter.connect(hammerGain);
      hammerGain.connect(outputGain);

      noiseSrc.start(startAt);
      noiseSrc.stop(startAt + hammerDuration + 0.012);
      sources.push(noiseSrc);
      nodesToDisconnect.push(noiseSrc, hammerFilter, hammerGain);
    }

    const voice: ActiveVoice = {
      key,
      midi,
      kind: 'synth',
      startedAt: startAt,
      peakAmp: velGain,
      heldByPedalAt: null,
      scheduledReleaseAt: null,
      outputGain,
      panner,
      filter,
      sources,
      nodesToDisconnect,
      isReleasing: false,
      isDisposed: false,
      cleanupTimer: null,
    };

    const primarySource = sources[0];
    if (primarySource) {
      primarySource.onended = () => {
        this.cleanupVoice(voice);
      };
    }

    return voice;
  }

  private prunePedalTimeline(now: number): void {
    let writeIdx = 0;
    for (let i = 0; i < this.pedalTimeline.length; i++) {
      const ev = this.pedalTimeline[i];
      if (ev.time <= now + 1e-6) {
        this.pedalDown = ev.active;
      } else {
        this.pedalTimeline[writeIdx++] = ev;
      }
    }
    this.pedalTimeline.length = writeIdx;
  }

  private getPedalStateAt(targetTime: number): boolean {
    let state = this.pedalDown;
    for (let i = 0; i < this.pedalTimeline.length; i++) {
      const ev = this.pedalTimeline[i];
      if (ev.time <= targetTime + 1e-6) {
        state = ev.active;
      } else {
        break;
      }
    }
    return state;
  }

  private findNextPedalUpAfter(targetTime: number): number | null {
    for (let i = 0; i < this.pedalTimeline.length; i++) {
      const ev = this.pedalTimeline[i];
      if (ev.time > targetTime + 1e-6 && !ev.active) {
        return ev.time;
      }
    }
    return null;
  }

  /** Releases a note (or holds it in sustain if the damper pedal is down at `when`). */
  noteOff(midi: number, id?: string, when?: number): void {
    const key = id ?? String(clamp(Math.round(midi), KEY_RANGE.MIN_MIDI, KEY_RANGE.MAX_MIDI));
    const voice = this.activeVoices.get(key);
    if (!voice) return;

    this.activeVoices.delete(key);

    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') {
      this.cleanupVoice(voice);
      return;
    }

    const now = ctx.currentTime;
    const offAt =
      when !== undefined && Number.isFinite(when) ? Math.max(now, when) : now;
    this.prunePedalTimeline(now);

    if (this.getPedalStateAt(offAt)) {
      voice.heldByPedalAt = offAt;
      const nextPedalUp = this.findNextPedalUpAfter(offAt);
      if (nextPedalUp !== null) {
        this.releaseVoiceAt(voice, nextPedalUp, DAMPER_RELEASE_SEC);
      } else {
        this.sustainedVoices.add(voice);
      }
      return;
    }

    this.releaseVoiceAt(voice, offAt, DAMPER_RELEASE_SEC);
  }

  /** Engages or lifts the concert sustain (damper) pedal, optionally scheduled at `when`. */
  setPedal(active: boolean, when?: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') {
      this.pedalDown = active;
      this.pedalTimeline.length = 0;
      return;
    }

    const now = ctx.currentTime;
    this.prunePedalTimeline(now);
    const pedalAt =
      when !== undefined && Number.isFinite(when) ? Math.max(now, when) : now;

    if (pedalAt <= now + 1e-4) {
      this.pedalDown = active;
      // Drop any scheduled event at the exact same immediate instant
      this.pedalTimeline = this.pedalTimeline.filter((ev) => ev.time > pedalAt + 1e-4);
    } else {
      let inserted = false;
      for (let i = 0; i < this.pedalTimeline.length; i++) {
        const ev = this.pedalTimeline[i];
        if (Math.abs(ev.time - pedalAt) <= 1e-4) {
          ev.active = active;
          inserted = true;
          break;
        }
        if (ev.time > pedalAt) {
          this.pedalTimeline.splice(i, 0, { time: pedalAt, active });
          inserted = true;
          break;
        }
      }
      if (!inserted) {
        this.pedalTimeline.push({ time: pedalAt, active });
      }
    }

    if (!active && this.sustainedVoices.size > 0) {
      const toRelease: ActiveVoice[] = [];
      for (const voice of this.sustainedVoices) {
        if (voice.heldByPedalAt === null || voice.heldByPedalAt <= pedalAt + 1e-6) {
          toRelease.push(voice);
        }
      }
      for (const voice of toRelease) {
        this.sustainedVoices.delete(voice);
        this.releaseVoiceAt(voice, pedalAt, DAMPER_RELEASE_SEC);
      }
    }
  }

  /** Sets master output volume clamped to [0, 1]. */
  setVolume(volume: number): void {
    this.volume = clamp(volume, 0, 1);
    if (this.masterGain && this.ctx && this.ctx.state !== 'closed') {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.015);
    }
  }

  /** Immediately cancels future-scheduled voices and smoothly stops sounding voices. */
  stopAll(): void {
    this.activeVoices.clear();
    this.sustainedVoices.clear();
    this.pedalTimeline.length = 0;
    this.pedalDown = false;

    const ctx = this.ctx;
    const now = ctx && ctx.state !== 'closed' ? ctx.currentTime : 0;
    const live = Array.from(this.allVoices);
    for (const voice of live) {
      if (ctx && ctx.state !== 'closed' && voice.startedAt > now + 0.0005) {
        // Cancel future-scheduled voice before it ever plays (zero ghost notes).
        try {
          voice.outputGain.gain.cancelScheduledValues(now);
          voice.outputGain.gain.setValueAtTime(0.0001, now);
        } catch {
          // ignore
        }
        for (const source of voice.sources) {
          try {
            source.stop(now);
          } catch {
            // Already stopped or not yet started.
          }
        }
        this.cleanupVoice(voice);
      } else {
        try {
          this.releaseVoiceImmediate(voice, STOP_ALL_RELEASE_SEC);
        } catch {
          this.cleanupVoice(voice);
        }
      }
    }
  }

  getEngineMode(): AudioEngineMode {
    return this.engineMode;
  }

  getLoadedSampleCount(): number {
    return this.sampleBuffers.size;
  }

  onStatusChange(cb: StatusListener): () => void {
    this.statusListeners.add(cb);
    return () => {
      this.statusListeners.delete(cb);
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.loadAborted = true;

    for (const controller of this.abortControllers) {
      controller.abort();
    }
    this.abortControllers.clear();

    this.stopAll();
    this.pauseKeepAlive();
    this.keepAliveAudio = null;
    this.statusListeners.clear();
    this.audioStateListeners.clear();
    this.contextRecreatedListeners.clear();
    this.sampleBuffers.clear();
    this.loadedSampleMidis.length = 0;

    if (this.ctx && this.handleCtxStateChange) {
      try {
        this.ctx.removeEventListener('statechange', this.handleCtxStateChange);
      } catch {
        // ignore
      }
      this.handleCtxStateChange = null;
    }

    for (const node of this.busNodes) {
      try {
        node.disconnect();
      } catch {
        // Safe to ignore double disconnects
      }
    }
    this.busNodes = [];

    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }

    this.ctx = null;
    this.dryGain = null;
    this.wetSend = null;
    this.masterGain = null;
    this.masterLimiter = null;
    this.hammerNoiseBuffer = null;
  }

  private enforceVoiceCap(now: number): void {
    while (this.allVoices.size >= MAX_VOICES) {
      let victim: ActiveVoice | null = null;

      // 1. Prefer already-releasing voices
      for (const v of this.allVoices) {
        if (v.isReleasing) {
          victim = v;
          break;
        }
      }

      // 2. Next prefer oldest sustained voice
      if (!victim && this.sustainedVoices.size > 0) {
        const firstSustained = this.sustainedVoices.values().next().value;
        if (firstSustained) {
          victim = firstSustained;
          this.sustainedVoices.delete(victim);
        }
      }

      // 3. Finally steal the oldest active voice
      if (!victim) {
        let oldestStart = Infinity;
        for (const v of this.allVoices) {
          if (v.startedAt < oldestStart) {
            oldestStart = v.startedAt;
            victim = v;
          }
        }
        if (victim) {
          this.activeVoices.delete(victim.key);
        }
      }

      if (!victim) break;
      if (victim.startedAt > now + 0.001) {
        for (const source of victim.sources) {
          try {
            source.stop(now);
          } catch {
            // ignore
          }
        }
        this.cleanupVoice(victim);
      } else {
        this.releaseVoiceImmediate(victim, STEAL_RELEASE_SEC);
        // Force immediate removal from tracking so the loop always progresses
        this.allVoices.delete(victim);
      }
    }
  }

  private releaseVoiceAt(voice: ActiveVoice, releaseTime: number, fadeSec: number): void {
    if (voice.isDisposed || !this.ctx || this.ctx.state === 'closed') {
      this.cleanupVoice(voice);
      return;
    }

    const now = this.ctx.currentTime;
    if (releaseTime <= now + 0.003) {
      this.releaseVoiceImmediate(voice, fadeSec);
      return;
    }

    voice.isReleasing = true;
    voice.scheduledReleaseAt = releaseTime;
    const gainParam = voice.outputGain.gain;
    const effectiveRelease = Math.max(releaseTime, voice.startedAt + 0.005);
    const releaseEnd = effectiveRelease + fadeSec;

    try {
      if (voice.kind === 'sample') {
        gainParam.setValueAtTime(Math.max(0.0001, voice.peakAmp), effectiveRelease);
        gainParam.exponentialRampToValueAtTime(0.0001, releaseEnd);
      } else {
        gainParam.setTargetAtTime(0.0001, effectiveRelease, fadeSec / 4);
      }
    } catch {
      // Node may already be finalized; fall through to stop/cleanup.
    }

    const stopTime = releaseEnd + 0.04;
    for (const source of voice.sources) {
      try {
        source.stop(stopTime);
      } catch {
        // Already stopped or ended.
      }
    }

    if (voice.cleanupTimer !== null) {
      globalThis.clearTimeout(voice.cleanupTimer);
    }
    const waitMs = Math.max(30, Math.ceil((stopTime - now + 0.08) * 1000));
    voice.cleanupTimer = globalThis.setTimeout(() => {
      this.cleanupVoice(voice);
    }, waitMs);
  }

  private releaseVoiceImmediate(voice: ActiveVoice, fadeSec: number): void {
    if (voice.isDisposed || !this.ctx || this.ctx.state === 'closed') {
      this.cleanupVoice(voice);
      return;
    }

    voice.isReleasing = true;
    const now = this.ctx.currentTime;
    const gainParam = voice.outputGain.gain;

    try {
      gainParam.cancelScheduledValues(now);
      const currentValue = Math.max(0.0001, gainParam.value);
      gainParam.setValueAtTime(currentValue, now);
      gainParam.exponentialRampToValueAtTime(0.0001, now + fadeSec);
    } catch {
      // Node may already be finalized; fall through to stop/cleanup.
    }

    const stopTime = now + fadeSec + 0.025;
    for (const source of voice.sources) {
      try {
        source.stop(stopTime);
      } catch {
        // Already stopped or ended.
      }
    }

    if (voice.cleanupTimer !== null) {
      globalThis.clearTimeout(voice.cleanupTimer);
    }
    voice.cleanupTimer = globalThis.setTimeout(() => {
      this.cleanupVoice(voice);
    }, Math.ceil((fadeSec + 0.08) * 1000));
  }

  private cleanupVoice(voice: ActiveVoice): void {
    if (voice.isDisposed) return;
    voice.isDisposed = true;

    if (voice.cleanupTimer !== null) {
      globalThis.clearTimeout(voice.cleanupTimer);
      voice.cleanupTimer = null;
    }

    this.allVoices.delete(voice);
    this.sustainedVoices.delete(voice);
    if (this.activeVoices.get(voice.key) === voice) {
      this.activeVoices.delete(voice.key);
    }

    for (const node of voice.nodesToDisconnect) {
      try {
        node.disconnect();
      } catch {
        // Safe to ignore double disconnects
      }
    }
  }
}

export const pianoAudio = new PianoAudioEngine();
