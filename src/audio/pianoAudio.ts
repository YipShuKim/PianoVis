import type { AudioEngineMode } from '../types/piano';
import { KEY_RANGE, midiToFreq } from '../utils/musicTheory';
import {
  registerDiagSnapshotProvider,
  reportClientEvent,
} from '../utils/clientErrorLogger';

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
const FETCH_CONCURRENCY = 6;
const FETCH_IDLE_PACE_MS = 16;
const FAST_CACHE_FETCH_MS = 25;
const FETCH_TIMEOUT_MS = 12000;

const DRY_MIX = 0.78;
const WET_MIX = 0.22;
const HALL_IR_SECONDS = 2.2;

const HIGH_LATENCY_REPORT_SEC = 0.2;
const HIGH_LATENCY_HEAL_SEC = 0.3;
const HIGH_LATENCY_RESET_SEC = 0.25;
const HIGH_LATENCY_HEAL_COOLDOWN_MS = 30_000;
const MAX_HIGH_LATENCY_HEALS = 2;

const LATENCY_SMOOTH_TAU_SEC = 0.6;
const LATENCY_OUTLIER_WINDOW_SEC = 0.02;
const LATENCY_MAX_STEP_SEC = 0.0004;
const LATENCY_MAX_CLAMP_SEC = 0.25;
const LATENCY_PROBE_INTERVAL_MS = 50;
const VOICE_CLEANUP_SWEEP_MS = 180;
const IDLE_SUSPEND_AFTER_STOP_MS = 2300;
const IDLE_SUSPEND_AFTER_TAIL_MS = 2600;
const PENDING_INTERACTIVE_MAX_AGE_MS = 650;

const DAMPER_RELEASE_SEC = 0.28;
const STEAL_RELEASE_SEC = 0.022;
const RESTRIKE_FADE_SEC = 0.045;
const STOP_ALL_RELEASE_SEC = 0.02;
const BACK_TAIL_RELEASE_SEC = 1.45;
const BACK_TAIL_TAU_DIVISOR = 5.5;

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
  detuneCents: number;
  kind: 'sample' | 'synth';
  startedAt: number;
  naturalEndAt: number;
  peakAmp: number;
  heldByPedalAt: number | null;
  scheduledReleaseAt: number | null;
  stopFadeAt?: number;
  outputGain: GainNode;
  panner: StereoPannerNode;
  filter: BiquadFilterNode | null;
  sources: AudioScheduledSourceNode[];
  nodesToDisconnect: AudioNode[];
  isReleasing: boolean;
  isDisposed: boolean;
  cleanupDeadlineMs: number;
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

/**
 * Smoothly ramps an AudioParam to exact zero without clicking or jumping on
 * WebKit (where `gainParam.value` can lag behind scheduled automation curves).
 */
export function fadeOutGainParam(
  gainParam: AudioParam,
  now: number,
  fadeSec: number,
  fallbackPeak = 1,
): void {
  const paramWithHold = gainParam as AudioParam & {
    cancelAndHoldAtTime?: (cancelTime: number) => AudioParam;
  };
  if (typeof paramWithHold.cancelAndHoldAtTime === 'function') {
    paramWithHold.cancelAndHoldAtTime(now);
  } else {
    gainParam.cancelScheduledValues(now);
    const currentValue = clamp(gainParam.value, 0, Math.max(0.0001, fallbackPeak));
    gainParam.setValueAtTime(currentValue, now);
  }
  gainParam.linearRampToValueAtTime(0, now + fadeSec);
}

// Safari can leave resume() pending forever. Invoke it before yielding the gesture.
export async function resumeWithTimeout(ctx: AudioContext): Promise<void> {
  let timer: number | undefined;
  try {
    await Promise.race([
      ctx.resume(),
      new Promise<void>((resolve) => {
        timer = window.setTimeout(resolve, 1500);
      }),
    ]);
  } catch {
    // Autoplay can be denied. The caller checks the actual state before playing.
  } finally {
    window.clearTimeout(timer);
  }
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

/** Converts a microtonal offset in cents to a frequency/playback-rate multiplier. */
export function centsToFreqRatio(detuneCents = 0): number {
  return detuneCents && Number.isFinite(detuneCents) ? Math.pow(2, detuneCents / 1200) : 1;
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
  private convolverNode: ConvolverNode | null = null;
  private wetGainNode: GainNode | null = null;
  private hallImpulseBuffer: AudioBuffer | null = null;
  private stopFadeGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;
  private busNodes: AudioNode[] = [];
  private hammerNoiseBuffer: AudioBuffer | null = null;
  private stopMuted = false;
  private busDirtySinceFlush = false;
  private reverbFlushed = true;
  private reverbFlushTimer: number | null = null;
  private convolverConnected = true;
  private idleSuspendTimer: ReturnType<typeof globalThis.setTimeout> | null = null;
  private tailHoldUntilMs = 0;
  private lastClockReadMs = 0;
  private readonly pendingInteractiveNotes = new Map<
    string,
    { midi: number; velocity: number; detuneCents: number; released: boolean; queuedAtMs: number }
  >();

  private readonly sampleBuffers = new Map<number, AudioBuffer>();
  private readonly loadedSampleMidis: number[] = [];
  private readonly nearestSampleMidi = new Int16Array(128).fill(-1);
  private readonly sampleMatchScratch: { midi: number; buffer: AudioBuffer } = {
    midi: 0,
    buffer: null as unknown as AudioBuffer,
  };
  private loadStarted = false;
  private loadAborted = false;
  private abortControllers = new Set<AbortController>();

  private engineMode: AudioEngineMode = 'synth';
  private volume = 0.85;
  private manualPedalDown = false;
  private scorePedalDown = false;
  private scorePedalTimeline: ScheduledPedalEvent[] = [];
  private disposed = false;

  private readonly activeVoices = new Map<string, ActiveVoice>();
  private readonly sustainedVoices = new Set<ActiveVoice>();
  private readonly allVoices = new Set<ActiveVoice>();
  private readonly pendingCleanupVoices = new Set<ActiveVoice>();
  private cleanupSweepTimer: number | null = null;
  private readonly statusListeners = new Set<StatusListener>();
  private readonly audioStateListeners = new Set<(state: AudioContextState) => void>();
  private readonly contextRecreatedListeners = new Set<(ctx: AudioContext) => void>();
  private handleCtxStateChange: (() => void) | null = null;
  private recoverPromise: Promise<boolean> | null = null;
  private recoveryGeneration = 0;
  private hiddenBeforeUnlock = false;
  private lastObservedAudioTime = -1;
  private lastObservedAdvanceMs = 0;

  private rawLatencySec = 0;
  private rawLatencySource: 'timestamp' | 'props' | 'none' = 'none';
  private smoothedLatencySec = 0;
  private smoothedLatencyInitialized = false;
  private lastSmoothPerfMs = 0;
  private lastSmoothSource: 'timestamp' | 'props' | 'none' = 'none';
  private lastLatencyProbeMs = 0;
  private lastLatencySampleMs = 0;
  private readonly latencyProbeResult: {
    latencySec: number;
    source: 'timestamp' | 'props' | 'none';
  } = { latencySec: 0, source: 'none' };
  private highLatencySinceMs = 0;
  private highLatencyPeakSec = 0;
  private lastHighLatencyReportMs = 0;
  private pendingLatencyHeal = false;
  private highLatencyHealCount = 0;
  private lastHighLatencyHealMs = 0;
  private recreateCount = 0;
  private readonly unregisterDiag: () => void;

  constructor() {
    this.unregisterDiag = registerDiagSnapshotProvider('audio', () =>
      this.getDiagSnapshot(),
    );
  }

  getDiagSnapshot(): Record<string, unknown> {
    const ctx = this.ctx;
    if (ctx) this.pruneScorePedalTimeline(ctx.currentTime);
    const rawMs = Math.round(this.rawLatencySec * 1000);
    return {
      state: ctx ? ctx.state : 'none',
      sampleRate: ctx ? ctx.sampleRate : 0,
      mode: this.engineMode,
      loadedSamples: this.sampleBuffers.size,
      activeVoices: this.activeVoices.size,
      allVoices: this.allVoices.size,
      sustainedVoices: this.sustainedVoices.size,
      rawLatencyMs: rawMs,
      smoothedLatencyMs: Number((this.smoothedLatencySec * 1000).toFixed(2)),
      latencySource: this.rawLatencySource,
      pendingLatencyHeal: this.pendingLatencyHeal,
      highLatencyHealCount: this.highLatencyHealCount,
      recreateCount: this.recreateCount,
      scorePedalDown: this.scorePedalDown,
      manualPedalDown: this.manualPedalDown,
      pedalDown: this.manualPedalDown || this.scorePedalDown,
      pedalTimelineLen: this.scorePedalTimeline.length,
      stopMuted: this.stopMuted,
      busDirty: this.busDirtySinceFlush,
    };
  }

  private observeHardwareClock(ctx: AudioContext): void {
    if (ctx.state !== 'running') {
      // Clear stall baseline and latency filter while suspended/interrupted/closed
      // so resuming after >1s never looks like a frozen hardware clock or jumps.
      this.lastObservedAudioTime = -1;
      this.lastObservedAdvanceMs = 0;
      this.resetSmoothedLatency();
      return;
    }
    this.hiddenBeforeUnlock = false;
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
    if (this.lastObservedAudioTime < 0) {
      this.observeHardwareClock(ctx);
      return false;
    }
    this.observeHardwareClock(ctx);
    return performance.now() - this.lastObservedAdvanceMs >= 1000;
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

  markBackgrounded(): void {
    if (this.ctx && this.ctx.state !== 'running' && this.lastObservedAudioTime < 0) {
      this.hiddenBeforeUnlock = true;
    }
  }

  /** Returns whether the underlying AudioContext is currently actively running. */
  isAudioRunning(): boolean {
    return this.ctx?.state === 'running' && !this.isClockConfirmedStuck(this.ctx);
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
      this.lastClockReadMs = performance.now();
      this.observeHardwareClock(this.ctx);
      return this.ctx.currentTime;
    }
    return performance.now() / 1000;
  }

  private measureRawOutputLatency(ctx: AudioContext): {
    latencySec: number;
    source: 'timestamp' | 'props' | 'none';
  } {
    const out = this.latencyProbeResult;
    if (!ctx || ctx.state === 'closed') {
      out.latencySec = 0;
      out.source = 'none';
      return out;
    }
    // Prefer the live hardware output timestamp when valid so backends where
    // outputLatency already includes baseLatency are not counted twice.
    if (ctx.state === 'running' && typeof ctx.getOutputTimestamp === 'function') {
      try {
        const ts = ctx.getOutputTimestamp();
        const contextTime = ts?.contextTime;
        const performanceTime = ts?.performanceTime;
        if (
          typeof contextTime === 'number' &&
          typeof performanceTime === 'number' &&
          Number.isFinite(contextTime) &&
          Number.isFinite(performanceTime) &&
          contextTime > 0 &&
          performanceTime > 0
        ) {
          const ageMs = performance.now() - performanceTime;
          if (ageMs >= 0 && ageMs <= 250) {
            const heardContextTime = contextTime + ageMs / 1000;
            const impliedLatency = ctx.currentTime - heardContextTime;
            if (Number.isFinite(impliedLatency) && impliedLatency >= 0 && impliedLatency <= 2.0) {
              out.latencySec = impliedLatency;
              out.source = 'timestamp';
              return out;
            }
          }
        }
      } catch {
        // Fall through to baseLatency + outputLatency estimate
      }
    }
    const raw =
      (Number.isFinite(ctx.outputLatency) ? ctx.outputLatency : 0) +
      (Number.isFinite(ctx.baseLatency) ? ctx.baseLatency : 0);
    if (raw > 0) {
      out.latencySec = raw;
      out.source = 'props';
      return out;
    }
    out.latencySec = 0;
    out.source = 'none';
    return out;
  }

  private recordLatencyTelemetry(
    latencySec: number,
    source: 'timestamp' | 'props' | 'none',
    nowMs: number,
  ): void {
    this.rawLatencySec = latencySec;
    this.rawLatencySource = source;
    this.lastLatencyProbeMs = nowMs;

    if (source === 'none') return;

    if (latencySec > HIGH_LATENCY_REPORT_SEC && nowMs - this.lastHighLatencyReportMs >= 5000) {
      this.lastHighLatencyReportMs = nowMs;
      reportClientEvent('audio_high_latency', {
        message: 'high_output_latency',
        meta: {
          latencyMs: Math.round(latencySec * 1000),
          source,
          state: this.ctx?.state ?? 'none',
        },
      });
    }

    if (latencySec > HIGH_LATENCY_HEAL_SEC) {
      if (this.highLatencySinceMs === 0) {
        this.highLatencySinceMs = nowMs;
      }
      if (latencySec > this.highLatencyPeakSec) {
        this.highLatencyPeakSec = latencySec;
      }
    } else if (latencySec <= HIGH_LATENCY_RESET_SEC) {
      this.highLatencySinceMs = 0;
      this.highLatencyPeakSec = 0;
      this.pendingLatencyHeal = false;
    }
  }

  private canHealHighLatency(nowMs: number): boolean {
    if (this.highLatencyHealCount >= MAX_HIGH_LATENCY_HEALS) return false;
    if (
      this.lastHighLatencyHealMs > 0 &&
      nowMs - this.lastHighLatencyHealMs < HIGH_LATENCY_HEAL_COOLDOWN_MS
    ) {
      return false;
    }
    return true;
  }

  /**
   * Safely rebuilds a severely degraded AudioContext (> 0.30s output latency)
   * at non-disruptive boundaries (idle, song switch, long background return, gesture).
   * Defers rebuild until the next user gesture when called without a gesture token
   * so iOS WebKit never drops autoplay unlock.
   */
  maybeHealHighLatency(
    reason: 'idle' | 'song-switch' | 'background-return' | 'gesture',
    opts?: { fromGesture?: boolean },
  ): boolean {
    if (this.disposed) return false;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return false;

    const nowMs = performance.now();
    const probe = this.measureRawOutputLatency(ctx);
    this.recordLatencyTelemetry(probe.latencySec, probe.source, nowMs);

    const severelyDegraded =
      probe.latencySec > HIGH_LATENCY_HEAL_SEC ||
      (this.pendingLatencyHeal && this.rawLatencySec > HIGH_LATENCY_HEAL_SEC);
    if (!severelyDegraded) return false;
    if (!this.canHealHighLatency(nowMs)) return false;

    if (!opts?.fromGesture) {
      this.pendingLatencyHeal = true;
      return false;
    }

    const prevLatencyMs = Math.round(
      Math.max(probe.latencySec, this.highLatencyPeakSec) * 1000,
    );
    const prevSource = probe.source !== 'none' ? probe.source : this.rawLatencySource;
    this.highLatencyHealCount++;
    this.lastHighLatencyHealMs = nowMs;
    this.pendingLatencyHeal = false;
    this.highLatencySinceMs = 0;
    this.highLatencyPeakSec = 0;

    const freshCtx = this.recreateContext();
    if (!freshCtx) return false;
    reportClientEvent('audio_stall_recreate', {
      message: `high_latency_${reason}`,
      meta: {
        prevLatencyMs,
        source: prevSource,
        healCount: this.highLatencyHealCount,
      },
    });
    void this.resumeContext(freshCtx);
    this.emitContextRecreated(freshCtx);
    return true;
  }

  private resetSmoothedLatency(): void {
    this.smoothedLatencySec = 0;
    this.smoothedLatencyInitialized = false;
    this.lastSmoothPerfMs = 0;
    this.lastSmoothSource = 'none';
    this.lastLatencySampleMs = 0;
  }

  /** Returns smoothed hardware output latency in seconds, clamped to [0, 0.25]. */
  getOutputLatencySec(): number {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') {
      this.resetSmoothedLatency();
      return 0;
    }
    const nowMs = performance.now();
    // Smooth filter tau is 600ms; sampling at 20Hz avoids per-frame IPC allocations at 120-165Hz
    if (
      this.smoothedLatencyInitialized &&
      nowMs - this.lastLatencySampleMs < LATENCY_PROBE_INTERVAL_MS
    ) {
      return clamp(this.smoothedLatencySec, 0, LATENCY_MAX_CLAMP_SEC);
    }
    this.lastLatencySampleMs = nowMs;

    const probe = this.measureRawOutputLatency(ctx);
    if (nowMs - this.lastLatencyProbeMs >= 500) {
      this.recordLatencyTelemetry(probe.latencySec, probe.source, nowMs);
    }

    const sampleSec = clamp(probe.latencySec, 0, LATENCY_MAX_CLAMP_SEC);
    if (probe.source !== 'none' && sampleSec > 0) {
      if (!this.smoothedLatencyInitialized) {
        this.smoothedLatencySec = sampleSec;
        this.smoothedLatencyInitialized = true;
        this.lastSmoothPerfMs = nowMs;
        this.lastSmoothSource = probe.source;
      } else if (probe.source !== this.lastSmoothSource) {
        // Hold current estimate on the first frame of a source switch so brief
        // timestamp dropouts do not pull the filtered latency value.
        this.lastSmoothSource = probe.source;
        this.lastSmoothPerfMs = nowMs;
      } else {
        const dtSec = clamp((nowMs - this.lastSmoothPerfMs) / 1000, 0, 0.1);
        this.lastSmoothPerfMs = nowMs;
        const boundedSample =
          this.smoothedLatencySec +
          clamp(
            sampleSec - this.smoothedLatencySec,
            -LATENCY_OUTLIER_WINDOW_SEC,
            LATENCY_OUTLIER_WINDOW_SEC,
          );
        const alpha = 1 - Math.exp(-dtSec / LATENCY_SMOOTH_TAU_SEC);
        const step = clamp(
          (boundedSample - this.smoothedLatencySec) * alpha,
          -LATENCY_MAX_STEP_SEC,
          LATENCY_MAX_STEP_SEC,
        );
        this.smoothedLatencySec = clamp(
          this.smoothedLatencySec + step,
          0,
          LATENCY_MAX_CLAMP_SEC,
        );
      }
    }

    return clamp(this.smoothedLatencySec, 0, LATENCY_MAX_CLAMP_SEC);
  }

  /** Load samples independently of the autoplay decision, reusing any home gesture. */
  async ensureStarted(): Promise<void> {
    const ready = this.recoverAfterBackground();
    if (this.ctx && this.ctx.state !== 'closed') this.startProgressiveSampleLoad();
    await ready;
  }

  /** Plays a 1-sample silent buffer to wake WebKit's hardware audio clock on iOS/iPadOS. */
  private kickWebKitClock(ctx: AudioContext): void {
    try {
      const buf = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.onended = () => {
        try {
          src.disconnect();
        } catch {
          // ignore
        }
      };
      src.start(0);
    } catch {
      // Safe to ignore on restricted audio states
    }
  }

  private resumeContext(ctx: AudioContext): Promise<void> {
    this.kickWebKitClock(ctx);
    return resumeWithTimeout(ctx);
  }

  /** A gesture must always reach WebKit synchronously, even during a pending resume. */
  recoverAfterBackground(opts?: { fromGesture?: boolean }): Promise<boolean> {
    if (this.disposed) return Promise.resolve(false);
    this.clearIdleSuspendTimer();
    const fromGesture = opts?.fromGesture === true;
    if (!fromGesture && this.recoverPromise) return this.recoverPromise;

    const generation = ++this.recoveryGeneration;
    this.recoverPromise = null;
    const previous = this.ctx;
    if (!fromGesture && previous?.state === 'closed') return Promise.resolve(false);
    const nowMs = performance.now();
    let rebuildReason: string | null = null;
    if (fromGesture && previous) {
      if (previous.state === 'closed') {
        rebuildReason = 'closed';
      } else if (this.isClockConfirmedStuck(previous)) {
        rebuildReason = 'clock_stuck';
      } else if (previous.state === 'running' && this.canHealHighLatency(nowMs)) {
        const probe = this.measureRawOutputLatency(previous);
        this.recordLatencyTelemetry(probe.latencySec, probe.source, nowMs);
        if (probe.latencySec > HIGH_LATENCY_HEAL_SEC) {
          rebuildReason = 'high_latency_gesture';
          this.highLatencyHealCount++;
          this.lastHighLatencyHealMs = nowMs;
          this.pendingLatencyHeal = false;
        }
      }
    }
    const needsRebuild = rebuildReason !== null;
    const prevLatencyMs = Math.round(this.rawLatencySec * 1000);
    const prevSource = this.rawLatencySource;
    const prevState = previous?.state ?? 'none';
    let ctx = needsRebuild ? this.recreateContext() : this.ensureContext();
    if (!ctx) return Promise.resolve(false);
    if (rebuildReason && ctx !== previous) {
      reportClientEvent('audio_stall_recreate', {
        message: rebuildReason,
        meta: {
          prevState,
          prevLatencyMs,
          source: prevSource,
          recreateCount: this.recreateCount,
        },
      });
    }

    const retryFresh = fromGesture && ctx === previous &&
      (this.hiddenBeforeUnlock || (ctx.state as string) === 'interrupted');
    let ready = Promise.resolve();
    if (fromGesture || ctx.state !== 'running') {
      ready = this.resumeContext(ctx);
      // Some WebKit contexts never recover after a pre-unlock background transition.
      // A new context can only be unlocked while this same gesture is still active.
      if (retryFresh && ctx.state !== 'running') {
        const failedState = ctx.state;
        ctx = this.recreateContext();
        if (!ctx) return Promise.resolve(false);
        reportClientEvent('audio_stall_recreate', {
          message: 'retry_after_interrupt',
          meta: {
            prevState: failedState,
            hiddenBeforeUnlock: this.hiddenBeforeUnlock,
            recreateCount: this.recreateCount,
          },
        });
        ready = this.resumeContext(ctx);
      }
    }
    if (previous && ctx !== previous) this.emitContextRecreated(ctx);
    if (ctx.state === 'running') {
      this.ensureConvolverConnected();
      this.flushPendingInteractiveNotes();
      if (this.allVoices.size === 0 && !this.manualPedalDown) {
        this.scheduleIdleSuspend(IDLE_SUSPEND_AFTER_STOP_MS);
      }
      return Promise.resolve(this.isAudioRunning());
    }

    const target = ctx;
    this.recoverPromise = ready.then(() => {
      if (generation !== this.recoveryGeneration || this.ctx !== target || this.disposed) {
        return false;
      }
      this.observeHardwareClock(target);
      this.emitAudioState(target.state);
      if (target.state === 'running') {
        this.ensureConvolverConnected();
        this.flushPendingInteractiveNotes();
        if (this.allVoices.size === 0 && !this.manualPedalDown) {
          this.scheduleIdleSuspend(IDLE_SUSPEND_AFTER_STOP_MS);
        }
      } else {
        reportClientEvent('audio_resume_fail', {
          message: `state_${target.state}`,
          meta: {
            fromGesture,
            hiddenBeforeUnlock: this.hiddenBeforeUnlock,
          },
        });
      }
      return target.state === 'running';
    }).finally(() => {
      if (generation === this.recoveryGeneration) this.recoverPromise = null;
    });
    return this.recoverPromise;
  }

  private recreateContext(): AudioContext | null {
    if (this.disposed) return null;
    this.recreateCount++;
    this.stopAll();
    for (const controller of this.abortControllers) {
      controller.abort();
    }
    this.abortControllers.clear();
    this.loadAborted = true;
    this.loadStarted = false;
    this.sampleBuffers.clear();
    this.loadedSampleMidis.length = 0;
    this.nearestSampleMidi.fill(-1);
    this.clearCleanupSweepTimer();
    this.pendingCleanupVoices.clear();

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
    this.clearReverbFlushTimer();
    this.clearIdleSuspendTimer();
    this.pendingInteractiveNotes.clear();
    this.convolverConnected = true;
    this.tailHoldUntilMs = 0;
    this.stopMuted = false;
    this.busDirtySinceFlush = false;
    this.reverbFlushed = true;
    this.busNodes = [];
    this.ctx = null;
    this.dryGain = null;
    this.wetSend = null;
    this.convolverNode = null;
    this.wetGainNode = null;
    this.hallImpulseBuffer = null;
    this.stopFadeGain = null;
    this.masterGain = null;
    this.masterLimiter = null;
    this.hammerNoiseBuffer = null;
    this.lastObservedAudioTime = -1;
    this.lastObservedAdvanceMs = 0;
    this.hiddenBeforeUnlock = false;
    this.rawLatencySec = 0;
    this.rawLatencySource = 'none';
    this.resetSmoothedLatency();
    this.lastLatencyProbeMs = 0;
    this.highLatencySinceMs = 0;
    this.highLatencyPeakSec = 0;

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

    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) return null;

    let ctx: AudioContext;
    try {
      ctx = new AudioCtx({ latencyHint: 'interactive' });
    } catch {
      try {
        ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    this.ctx = ctx;
    const onStateChange = () => {
      if (this.disposed || this.ctx !== ctx) return;
      this.observeHardwareClock(ctx);
      this.emitAudioState(ctx.state);
      if (ctx.state === 'running') {
        this.ensureConvolverConnected();
        this.flushPendingInteractiveNotes();
        if (this.allVoices.size === 0 && !this.manualPedalDown) {
          this.scheduleIdleSuspend(IDLE_SUSPEND_AFTER_STOP_MS);
        }
      } else {
        this.clearIdleSuspendTimer();
      }
    };
    this.handleCtxStateChange = onStateChange;
    ctx.addEventListener('statechange', onStateChange);

    // Master bus: dry (78%) + convolver hall wet (22%) -> compressor -> stopFadeGain -> master gain -> shared limiter -> output
    const dryGain = ctx.createGain();
    dryGain.gain.value = DRY_MIX;

    const wetSend = ctx.createGain();
    wetSend.gain.value = 1.0;

    const hallImpulse = createHallImpulseResponse(ctx);
    const convolver = ctx.createConvolver();
    convolver.normalize = false;
    convolver.buffer = hallImpulse;

    const wetGain = ctx.createGain();
    wetGain.gain.value = WET_MIX;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 3.2;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.18;

    const stopFadeGain = ctx.createGain();
    stopFadeGain.gain.value = 1.0;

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
    compressor.connect(stopFadeGain);
    stopFadeGain.connect(masterGain);
    masterGain.connect(masterLimiter);
    masterLimiter.connect(ctx.destination);

    this.dryGain = dryGain;
    this.wetSend = wetSend;
    this.convolverNode = convolver;
    this.convolverConnected = true;
    this.wetGainNode = wetGain;
    this.hallImpulseBuffer = hallImpulse;
    this.stopFadeGain = stopFadeGain;
    this.stopMuted = false;
    this.masterGain = masterGain;
    this.masterLimiter = masterLimiter;
    this.busNodes = [
      dryGain,
      wetSend,
      convolver,
      wetGain,
      compressor,
      stopFadeGain,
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

    const targetCtx = this.ctx;
    const queue = [...LOAD_PRIORITY_NOTES];
    let nextIndex = 0;

    const worker = async (): Promise<void> => {
      while (!this.loadAborted && !this.disposed && this.ctx === targetCtx) {
        const idx = nextIndex++;
        if (idx >= queue.length) return;
        const noteName = queue[idx];
        const fetchElapsedMs = await this.fetchAndDecodeSample(noteName);
        if (
          !this.loadAborted &&
          !this.disposed &&
          idx + workerCount < queue.length &&
          fetchElapsedMs >= FAST_CACHE_FETCH_MS
        ) {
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
      if (this.disposed || this.loadAborted || this.ctx !== targetCtx) return;
      if (this.sampleBuffers.size > 0) {
        this.setEngineMode('salamander');
      } else {
        this.setEngineMode('synth');
      }
    });
  }

  private async fetchAndDecodeSample(noteName: string): Promise<number> {
    if (this.disposed || this.loadAborted || !this.ctx || this.ctx.state === 'closed') {
      return 0;
    }

    const midi = sampleNameToMidi(noteName);
    if (this.sampleBuffers.has(midi)) return 0;

    const controller = new AbortController();
    this.abortControllers.add(controller);
    const timeoutId = globalThis.setTimeout(() => {
      controller.abort();
    }, FETCH_TIMEOUT_MS);

    const fetchStartMs =
      typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();
    let fetchElapsedMs = 0;

    try {
      const url = `${SALAMANDER_BASE_URL}${noteName}.mp3`;
      const response = await fetch(url, {
        cache: 'no-cache',
        credentials: 'same-origin',
        signal: controller.signal,
      });
      if (!response.ok) return 0;

      const arrayBuffer = await response.arrayBuffer();
      const fetchEndMs =
        typeof performance !== 'undefined' && typeof performance.now === 'function'
          ? performance.now()
          : Date.now();
      fetchElapsedMs = Math.max(0, fetchEndMs - fetchStartMs);

      const ctx = this.ctx;
      if (this.disposed || this.loadAborted || !ctx || ctx.state === 'closed') {
        return fetchElapsedMs;
      }

      const decoded = await ctx.decodeAudioData(arrayBuffer);
      if (this.disposed || this.loadAborted || this.ctx !== ctx) return fetchElapsedMs;

      this.sampleBuffers.set(midi, decoded);
      this.loadedSampleMidis.push(midi);
      this.loadedSampleMidis.sort((a, b) => a - b);
      this.rebuildNearestSampleTable();

      // Promote to 'salamander' as soon as core middle-register samples are ready
      if (this.engineMode === 'loading' && this.sampleBuffers.size >= CORE_READY_THRESHOLD) {
        this.engineMode = 'salamander';
      }
      this.emitStatus();
      return fetchElapsedMs;
    } catch {
      // Gracefully ignore CORS, offline, abort, or decode errors to stay silent.
      return 0;
    } finally {
      globalThis.clearTimeout(timeoutId);
      this.abortControllers.delete(controller);
    }
  }

  private rebuildNearestSampleTable(): void {
    const midis = this.loadedSampleMidis;
    if (midis.length === 0) {
      this.nearestSampleMidi.fill(-1);
      return;
    }
    for (let midi = 0; midi < 128; midi++) {
      let bestMidi = midis[0];
      let bestDist = Math.abs(midi - bestMidi);
      for (let i = 1; i < midis.length; i++) {
        const candidate = midis[i];
        const dist = Math.abs(midi - candidate);
        if (dist < bestDist || (dist === bestDist && candidate > bestMidi)) {
          bestDist = dist;
          bestMidi = candidate;
        }
      }
      this.nearestSampleMidi[midi] =
        bestDist <= MAX_SAMPLE_PITCH_SHIFT_SEMITONES ? bestMidi : -1;
    }
  }

  /** Finds nearest loaded Salamander sample within an acceptable pitch-shift window in O(1). */
  private findNearestSample(midi: number): { midi: number; buffer: AudioBuffer } | null {
    const bestMidi = midi >= 0 && midi < 128 ? this.nearestSampleMidi[midi] : -1;
    if (bestMidi < 0) return null;
    const buffer = this.sampleBuffers.get(bestMidi);
    if (!buffer) return null;
    this.sampleMatchScratch.midi = bestMidi;
    this.sampleMatchScratch.buffer = buffer;
    return this.sampleMatchScratch;
  }

  /** Triggers a piano note using Tier 1 Salamander sample or Tier 2 warm synth. */
  noteOn(
    midi: number,
    velocity = 0.72,
    id?: string,
    when?: number,
    detuneCents = 0,
  ): void {
    if (this.disposed || !Number.isFinite(midi)) return;

    this.clearIdleSuspendTimer();
    const ctx = this.ctx;
    if (!ctx || !this.dryGain || !this.wetSend) return;

    if (!this.loadStarted) {
      this.startProgressiveSampleLoad();
    }
    const clampedMidi = clamp(Math.round(midi), KEY_RANGE.MIN_MIDI, KEY_RANGE.MAX_MIDI);
    const vel = normalizeVelocity(velocity);
    const key = id ?? String(clampedMidi);
    const safeDetune = detuneCents && Number.isFinite(detuneCents) ? detuneCents : 0;

    // Queue interactive foreground key presses if AudioContext is idle-suspended so zero
    // notes are dropped while resuming; scheduled PlaybackEngine notes re-seed automatically.
    if (ctx.state !== 'running') {
      if (when === undefined && ctx.state !== 'closed') {
        this.pendingInteractiveNotes.set(key, {
          midi: clampedMidi,
          velocity: vel,
          detuneCents: safeDetune,
          released: false,
          queuedAtMs: performance.now(),
        });
        void this.recoverAfterBackground({ fromGesture: true });
      }
      return;
    }
    this.ensureConvolverConnected();
    this.observeHardwareClock(ctx);

    const now = ctx.currentTime;
    const startAt =
      when !== undefined && Number.isFinite(when) ? Math.max(now, when) : now;
    this.ensureBusReadyForNoteOn(now);

    // Score IDs pair attacks with key-ups, but repeated strikes share one string.
    // Include pedal holds already queued for a future lift in the lookahead window.
    for (const prior of this.allVoices) {
      if (prior.startedAt > startAt) continue;
      if (prior.key !== key && (prior.midi !== clampedMidi || prior.detuneCents !== safeDetune
        || prior.heldByPedalAt === null || prior.heldByPedalAt > startAt + 1e-6)) continue;
      if (prior.isReleasing && (prior.scheduledReleaseAt === null || prior.scheduledReleaseAt <= startAt)) continue;
      if (this.activeVoices.get(prior.key) === prior) this.activeVoices.delete(prior.key);
      this.sustainedVoices.delete(prior);
      this.fadeAndStopVoice(prior, RESTRIKE_FADE_SEC, startAt);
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
          safeDetune,
        )
      : this.spawnSynthVoice(ctx, key, clampedMidi, vel, startAt, safeDetune);

    this.activeVoices.set(key, voice);
    this.allVoices.add(voice);
    this.busDirtySinceFlush = true;
    this.reverbFlushed = false;
  }

  private spawnSampleVoice(
    ctx: AudioContext,
    key: string,
    midi: number,
    velocity: number,
    sampleMidi: number,
    buffer: AudioBuffer,
    startAt: number,
    detuneCents = 0,
  ): ActiveVoice {
    const pan = midiToPan(midi);
    const detuneRatio = detuneCents ? Math.pow(2, detuneCents / 1200) : 1;
    const pitchRatio = Math.pow(2, (midi - sampleMidi) / 12) * detuneRatio;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.setValueAtTime(pitchRatio, startAt);

    // Velocity-sensitive tone filter so pp stays velvety and ff gleams
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const noteFreq = midiToFreq(midi) * detuneRatio;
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
      detuneCents,
      kind: 'sample',
      startedAt: startAt,
      naturalEndAt: 0,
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
      cleanupDeadlineMs: 0,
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
    detuneCents = 0,
  ): ActiveVoice {
    const detuneRatio = detuneCents ? Math.pow(2, detuneCents / 1200) : 1;
    const baseFreq = midiToFreq(midi) * detuneRatio;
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
      detuneCents,
      kind: 'synth',
      startedAt: startAt,
      naturalEndAt: startAt + decaySec + 0.15,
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
      cleanupDeadlineMs: 0,
    };

    const primarySource = sources[0];
    if (primarySource) {
      primarySource.onended = () => {
        this.cleanupVoice(voice);
      };
    }

    return voice;
  }

  private pruneScorePedalTimeline(now: number): void {
    let writeIdx = 0;
    for (let i = 0; i < this.scorePedalTimeline.length; i++) {
      const ev = this.scorePedalTimeline[i];
      if (ev.time <= now + 1e-6) {
        this.scorePedalDown = ev.active;
      } else {
        this.scorePedalTimeline[writeIdx++] = ev;
      }
    }
    this.scorePedalTimeline.length = writeIdx;
  }

  private getScorePedalStateAt(targetTime: number): boolean {
    let state = this.scorePedalDown;
    for (let i = 0; i < this.scorePedalTimeline.length; i++) {
      const ev = this.scorePedalTimeline[i];
      if (ev.time <= targetTime + 1e-6) {
        state = ev.active;
      } else {
        break;
      }
    }
    return state;
  }

  private getEffectivePedalStateAt(targetTime: number): boolean {
    return this.manualPedalDown || this.getScorePedalStateAt(targetTime);
  }

  private findNextEffectivePedalUpAfter(targetTime: number): number | null {
    if (this.manualPedalDown) return null;
    for (let i = 0; i < this.scorePedalTimeline.length; i++) {
      const ev = this.scorePedalTimeline[i];
      if (ev.time > targetTime + 1e-6 && !ev.active) {
        return ev.time;
      }
    }
    return null;
  }

  /** Releases a note (or holds it in sustain if the damper pedal is down at `when`). */
  noteOff(midi: number, id?: string, when?: number): void {
    const key = id ?? String(clamp(Math.round(midi), KEY_RANGE.MIN_MIDI, KEY_RANGE.MAX_MIDI));
    const pending = this.pendingInteractiveNotes.get(key);
    if (pending) {
      pending.released = true;
    }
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
    this.pruneScorePedalTimeline(now);

    if (this.getEffectivePedalStateAt(offAt)) {
      voice.heldByPedalAt = offAt;
      const nextPedalUp = this.findNextEffectivePedalUpAfter(offAt);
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
    this.setScorePedal(active, when);
  }

  setScorePedal(active: boolean, when?: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') {
      this.scorePedalDown = active;
      this.scorePedalTimeline.length = 0;
      return;
    }

    const now = ctx.currentTime;
    this.pruneScorePedalTimeline(now);
    const pedalAt =
      when !== undefined && Number.isFinite(when) ? Math.max(now, when) : now;

    if (pedalAt <= now + 1e-4) {
      this.scorePedalDown = active;
      // Drop any scheduled event at the exact same immediate instant
      this.scorePedalTimeline = this.scorePedalTimeline.filter((ev) => ev.time > pedalAt + 1e-4);
    } else {
      let inserted = false;
      for (let i = 0; i < this.scorePedalTimeline.length; i++) {
        const ev = this.scorePedalTimeline[i];
        if (Math.abs(ev.time - pedalAt) <= 1e-4) {
          ev.active = active;
          inserted = true;
          break;
        }
        if (ev.time > pedalAt) {
          this.scorePedalTimeline.splice(i, 0, { time: pedalAt, active });
          inserted = true;
          break;
        }
      }
      if (!inserted) {
        this.scorePedalTimeline.push({ time: pedalAt, active });
      }
    }

    if (!active) this.releaseSustainedVoices(pedalAt);
  }

  setManualPedal(active: boolean): void {
    if (this.manualPedalDown === active) return;
    this.manualPedalDown = active;
    if (active) {
      this.clearIdleSuspendTimer();
    }
    if (!this.ctx || this.ctx.state === 'closed') return;
    const now = this.ctx.currentTime;
    this.pruneScorePedalTimeline(now);
    if (!active) {
      this.releaseSustainedVoices(now);
      if (this.allVoices.size === 0) {
        this.scheduleIdleSuspend(IDLE_SUSPEND_AFTER_STOP_MS);
      }
      return;
    }

    // A key release inside the lookahead window can still be caught by the pedal.
    for (const voice of this.allVoices) {
      const releaseAt = voice.scheduledReleaseAt;
      if (voice.isDisposed || !voice.isReleasing || releaseAt === null || releaseAt <= now + 1e-4) {
        continue;
      }
      const gain = voice.outputGain.gain;
      const current = gain.value;
      gain.cancelScheduledValues(now);
      if (voice.kind === 'sample') {
        gain.setValueAtTime(voice.peakAmp, now);
      } else if (voice.naturalEndAt > now) {
        const attackEnd = voice.startedAt + 0.0035;
        if (now < attackEnd) {
          gain.setValueAtTime(now <= voice.startedAt ? 0.0001 : current, Math.max(now, voice.startedAt));
          gain.linearRampToValueAtTime(voice.peakAmp, attackEnd);
        } else {
          gain.setValueAtTime(Math.max(0.0001, current), now);
        }
        gain.exponentialRampToValueAtTime(0.0006, voice.naturalEndAt);
      }
      this.pendingCleanupVoices.delete(voice);
      voice.cleanupDeadlineMs = 0;
      voice.isReleasing = false;
      voice.heldByPedalAt = releaseAt;
      voice.scheduledReleaseAt = null;
      this.sustainedVoices.add(voice);
    }
  }

  private releaseSustainedVoices(pedalAt: number): void {
    for (const voice of this.sustainedVoices) {
      const holdAt = voice.heldByPedalAt ?? pedalAt;
      const releaseAt = Math.max(pedalAt, holdAt);
      const dampAt = this.getEffectivePedalStateAt(releaseAt)
        ? this.findNextEffectivePedalUpAfter(releaseAt)
        : releaseAt;
      if (dampAt === null) continue;
      this.sustainedVoices.delete(voice);
      this.releaseVoiceAt(voice, dampAt, DAMPER_RELEASE_SEC);
    }
  }

  /** Sets master output volume clamped to [0, 1]. */
  setVolume(volume: number): void {
    this.volume = clamp(volume, 0, 1);
    if (this.masterGain && this.ctx && this.ctx.state !== 'closed') {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.015);
    }
  }

  private clearReverbFlushTimer(): void {
    if (this.reverbFlushTimer !== null) {
      globalThis.clearTimeout(this.reverbFlushTimer);
      this.reverbFlushTimer = null;
    }
  }

  private clearIdleSuspendTimer(): void {
    if (this.idleSuspendTimer !== null) {
      globalThis.clearTimeout(this.idleSuspendTimer);
      this.idleSuspendTimer = null;
    }
  }

  private disconnectConvolverForIdle(): void {
    if (!this.convolverConnected) return;
    const wetSend = this.wetSend;
    const convolver = this.convolverNode;
    if (wetSend && convolver) {
      try {
        wetSend.disconnect(convolver);
      } catch {
        // ignore
      }
    }
    if (convolver) {
      try {
        convolver.disconnect();
      } catch {
        // ignore
      }
    }
    this.convolverConnected = false;
  }

  private ensureConvolverConnected(): void {
    if (this.convolverConnected) return;
    const ctx = this.ctx;
    const wetSend = this.wetSend;
    const convolver = this.convolverNode;
    const wetGain = this.wetGainNode;
    if (!ctx || ctx.state === 'closed' || !wetSend || !convolver || !wetGain) return;
    try {
      wetSend.connect(convolver);
      convolver.connect(wetGain);
      this.convolverConnected = true;
    } catch {
      // ignore
    }
  }

  private flushPendingInteractiveNotes(): void {
    if (this.pendingInteractiveNotes.size === 0) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const batch = Array.from(this.pendingInteractiveNotes.entries());
    this.pendingInteractiveNotes.clear();
    const nowMs = performance.now();
    for (const [key, req] of batch) {
      if (nowMs - req.queuedAtMs > PENDING_INTERACTIVE_MAX_AGE_MS) continue;
      this.noteOn(req.midi, req.velocity, key, undefined, req.detuneCents);
      if (req.released) {
        this.noteOff(req.midi, key, ctx.currentTime + 0.08);
      }
    }
  }

  private scheduleIdleSuspend(delayMs = IDLE_SUSPEND_AFTER_STOP_MS): void {
    this.clearIdleSuspendTimer();
    const ctx = this.ctx;
    if (this.disposed || !ctx || ctx.state !== 'running') return;
    if (this.allVoices.size > 0 || this.manualPedalDown || this.pendingInteractiveNotes.size > 0) {
      return;
    }
    const nowMs = performance.now();
    const waitMs = Math.max(delayMs, Math.ceil(this.tailHoldUntilMs - nowMs));
    const timer = globalThis.setTimeout(() => {
      this.idleSuspendTimer = null;
      const curCtx = this.ctx;
      if (this.disposed || !curCtx || curCtx.state !== 'running') return;
      if (this.allVoices.size > 0 || this.manualPedalDown || this.pendingInteractiveNotes.size > 0) {
        return;
      }
      const tickNow = performance.now();
      if (tickNow - this.lastClockReadMs < 1500) {
        this.scheduleIdleSuspend(1600);
        return;
      }
      if (tickNow < this.tailHoldUntilMs) {
        this.scheduleIdleSuspend(Math.ceil(this.tailHoldUntilMs - tickNow + 50));
        return;
      }
      this.disconnectConvolverForIdle();
      if (typeof curCtx.suspend === 'function') {
        void curCtx.suspend().catch(() => {});
      }
    }, waitMs);
    (timer as unknown as { unref?: () => void })?.unref?.();
    this.idleSuspendTimer = timer;
  }

  /** Replaces the convolver with a fresh zero-state node reusing the cached hall IR. */
  private flushReverbConvolver(): void {
    this.clearReverbFlushTimer();
    const ctx = this.ctx;
    const wetSend = this.wetSend;
    const wetGain = this.wetGainNode;
    const hallBuffer = this.hallImpulseBuffer;
    if (!ctx || ctx.state === 'closed' || !wetSend || !wetGain || !hallBuffer) return;

    const oldConvolver = this.convolverNode;
    if (oldConvolver) {
      try {
        wetSend.disconnect(oldConvolver);
      } catch {
        // ignore
      }
      try {
        oldConvolver.disconnect();
      } catch {
        // ignore
      }
      const idx = this.busNodes.indexOf(oldConvolver);
      if (idx >= 0) this.busNodes.splice(idx, 1);
    }

    const nextConvolver = ctx.createConvolver();
    nextConvolver.normalize = false;
    nextConvolver.buffer = hallBuffer;
    wetSend.connect(nextConvolver);
    nextConvolver.connect(wetGain);
    this.convolverNode = nextConvolver;
    this.convolverConnected = true;
    this.busNodes.push(nextConvolver);
    this.busDirtySinceFlush = false;
    this.reverbFlushed = true;
  }

  /** Clears stale hall reverb state and reopens the bus smoothly for a new note. */
  private ensureBusReadyForNoteOn(now: number): void {
    this.ensureConvolverConnected();
    if (!this.stopMuted) return;
    this.stopMuted = false;
    if (!this.reverbFlushed) {
      this.flushReverbConvolver();
    }
    const stopFade = this.stopFadeGain;
    if (!stopFade || !this.ctx || this.ctx.state === 'closed') return;
    try {
      stopFade.gain.cancelScheduledValues(now);
      stopFade.gain.setValueAtTime(0, now);
      stopFade.gain.linearRampToValueAtTime(1.0, now + 0.004);
    } catch {
      // ignore
    }
  }

  /** Releases sounding notes with a natural decay and open hall reverb tail while cancelling future starts. */
  releaseAllWithTail(releaseSec = BACK_TAIL_RELEASE_SEC): void {
    this.activeVoices.clear();
    this.sustainedVoices.clear();
    this.scorePedalTimeline.length = 0;
    this.scorePedalDown = false;

    const ctx = this.ctx;
    const runningOrOpen = Boolean(ctx && ctx.state !== 'closed');
    const live = Array.from(this.allVoices);
    if (!runningOrOpen || !ctx) {
      for (const voice of live) {
        this.cleanupVoice(voice);
      }
      return;
    }

    const now = ctx.currentTime;
    const tailSec = clamp(releaseSec, DAMPER_RELEASE_SEC, 2.5);
    let hasSoundingTail = false;
    for (const voice of live) {
      if (voice.startedAt > now) {
        // Silence future starts even when the browser ignores an early stop.
        try {
          voice.outputGain.gain.cancelScheduledValues(now);
          voice.outputGain.gain.setValueAtTime(0, now);
        } catch {
          // ignore
        }
        this.cleanupVoice(voice);
        continue;
      }
      hasSoundingTail = true;
      if (voice.isReleasing && voice.scheduledReleaseAt === null && (voice.stopFadeAt ?? now) <= now) {
        continue;
      }
      try {
        this.releaseVoiceWithNaturalTail(voice, tailSec);
      } catch {
        this.cleanupVoice(voice);
      }
    }
    if (hasSoundingTail || this.busDirtySinceFlush) {
      // Preserve full natural decay + stereo hall reverb tail before idle suspend.
      const holdMs = (hasSoundingTail ? tailSec + HALL_IR_SECONDS : HALL_IR_SECONDS) * 1000 + 450;
      this.tailHoldUntilMs = Math.max(this.tailHoldUntilMs, performance.now() + holdMs);
    }
    if (this.allVoices.size === 0 && !this.manualPedalDown) {
      this.scheduleIdleSuspend(IDLE_SUSPEND_AFTER_STOP_MS);
    }
  }

  /** Immediately cancels future-scheduled voices and smoothly stops sounding voices and hall reverb. */
  stopAll(): void {
    this.activeVoices.clear();
    this.sustainedVoices.clear();
    this.pendingInteractiveNotes.clear();
    this.scorePedalTimeline.length = 0;
    this.scorePedalDown = false;
    this.tailHoldUntilMs = 0;

    const ctx = this.ctx;
    const runningOrOpen = Boolean(ctx && ctx.state !== 'closed');
    const now = runningOrOpen && ctx ? ctx.currentTime : 0;

    if (runningOrOpen && this.stopFadeGain) {
      this.stopMuted = true;
      try {
        fadeOutGainParam(this.stopFadeGain.gain, now, STOP_ALL_RELEASE_SEC, 1.0);
      } catch {
        // ignore
      }
      if (this.busDirtySinceFlush && !this.reverbFlushed) {
        this.clearReverbFlushTimer();
        this.reverbFlushTimer = globalThis.setTimeout(() => {
          this.reverbFlushTimer = null;
          if (this.stopMuted && this.busDirtySinceFlush && !this.reverbFlushed) {
            this.flushReverbConvolver();
          }
        }, Math.ceil((STOP_ALL_RELEASE_SEC + 0.008) * 1000));
      }
    }

    const live = Array.from(this.allVoices);
    for (const voice of live) {
      if (runningOrOpen && voice.startedAt > now) {
        // Silence future starts even when the browser ignores an early stop.
        try {
          voice.outputGain.gain.cancelScheduledValues(now);
          voice.outputGain.gain.setValueAtTime(0, now);
        } catch {
          // ignore
        }
        this.cleanupVoice(voice);
      } else {
        try {
          this.fadeAndStopVoice(voice, STOP_ALL_RELEASE_SEC);
        } catch {
          this.cleanupVoice(voice);
        }
      }
    }
    if (this.allVoices.size === 0 && !this.manualPedalDown) {
      this.scheduleIdleSuspend(IDLE_SUSPEND_AFTER_STOP_MS);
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
    this.unregisterDiag();

    for (const controller of this.abortControllers) {
      controller.abort();
    }
    this.abortControllers.clear();

    this.stopAll();
    this.clearReverbFlushTimer();
    this.clearIdleSuspendTimer();
    this.clearCleanupSweepTimer();
    this.pendingCleanupVoices.clear();
    this.pendingInteractiveNotes.clear();
    this.convolverConnected = true;
    this.tailHoldUntilMs = 0;
    this.stopMuted = false;
    this.statusListeners.clear();
    this.audioStateListeners.clear();
    this.contextRecreatedListeners.clear();
    this.sampleBuffers.clear();
    this.loadedSampleMidis.length = 0;
    this.nearestSampleMidi.fill(-1);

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
    this.convolverNode = null;
    this.wetGainNode = null;
    this.hallImpulseBuffer = null;
    this.stopFadeGain = null;
    this.masterGain = null;
    this.masterLimiter = null;
    this.hammerNoiseBuffer = null;
    this.resetSmoothedLatency();
  }

  private enforceVoiceCap(now: number): void {
    while (this.allVoices.size >= MAX_VOICES) {
      let victim: ActiveVoice | null = null;

      // Lookahead queues both key-ups and fades. A future fade is still sounding.
      let best = Infinity;
      for (const v of this.allVoices) {
        const fading = v.isReleasing && (v.scheduledReleaseAt ?? v.stopFadeAt ?? now) <= now;
        const sustained = v.heldByPedalAt !== null && v.heldByPedalAt <= now;
        const priority = fading ? 0 : sustained ? 1 : 2;
        if (priority < best || (priority === best && victim && v.startedAt < victim.startedAt)) {
          best = priority;
          victim = v;
        }
      }

      if (!victim) break;
      if (this.activeVoices.get(victim.key) === victim) this.activeVoices.delete(victim.key);
      this.sustainedVoices.delete(victim);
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
        this.fadeAndStopVoice(victim, STEAL_RELEASE_SEC);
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
      this.fadeAndStopVoice(voice, fadeSec);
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

    // Keep the source live until cleanup so manual sustain can cancel the fade.
    const waitMs = Math.max(30, Math.ceil((releaseEnd - now + 0.12) * 1000));
    this.scheduleVoiceCleanup(voice, performance.now() + waitMs);
  }

  private releaseVoiceWithNaturalTail(voice: ActiveVoice, tailSec: number): void {
    if (voice.isDisposed || !this.ctx || this.ctx.state === 'closed') {
      this.cleanupVoice(voice);
      return;
    }

    voice.isReleasing = true;
    voice.scheduledReleaseAt = null;
    voice.stopFadeAt = undefined;
    const now = this.ctx.currentTime;
    const gainParam = voice.outputGain.gain;

    try {
      const paramWithHold = gainParam as AudioParam & {
        cancelAndHoldAtTime?: (cancelTime: number) => AudioParam;
      };
      if (typeof paramWithHold.cancelAndHoldAtTime === 'function') {
        paramWithHold.cancelAndHoldAtTime(now);
      } else {
        gainParam.cancelScheduledValues(now);
        const currentValue = clamp(gainParam.value, 0, Math.max(0.0001, voice.peakAmp));
        gainParam.setValueAtTime(currentValue, now);
      }
      gainParam.setTargetAtTime(0, now, Math.max(0.05, tailSec / BACK_TAIL_TAU_DIVISOR));
    } catch {
      // Node may already be finalized; fall through to stop/cleanup.
    }

    const stopTime = now + tailSec + 0.03;
    for (const source of voice.sources) {
      try {
        source.stop(stopTime);
      } catch {
        // Already stopped or ended.
      }
    }

    this.scheduleVoiceCleanup(voice, performance.now() + Math.ceil((tailSec + 0.12) * 1000));
  }

  private fadeAndStopVoice(voice: ActiveVoice, fadeSec: number, when?: number): void {
    if (voice.isDisposed || !this.ctx || this.ctx.state === 'closed') {
      this.cleanupVoice(voice);
      return;
    }

    voice.isReleasing = true;
    voice.scheduledReleaseAt = null;
    const now = this.ctx.currentTime;
    const fadeAt = Math.max(now, when ?? now);
    voice.stopFadeAt = fadeAt;
    const gainParam = voice.outputGain.gain;

    try {
      fadeOutGainParam(gainParam, fadeAt, fadeSec, voice.peakAmp);
    } catch {
      // Node may already be finalized; fall through to stop/cleanup.
    }

    const stopTime = fadeAt + fadeSec + 0.01;
    for (const source of voice.sources) {
      try {
        source.stop(stopTime);
      } catch {
        // Already stopped or ended.
      }
    }

    this.scheduleVoiceCleanup(voice, performance.now() + Math.ceil((fadeAt - now + fadeSec + 0.08) * 1000));
  }

  private clearCleanupSweepTimer(): void {
    if (this.cleanupSweepTimer !== null) {
      globalThis.clearInterval(this.cleanupSweepTimer);
      this.cleanupSweepTimer = null;
    }
  }

  private scheduleVoiceCleanup(voice: ActiveVoice, deadlineMs: number): void {
    voice.cleanupDeadlineMs = deadlineMs;
    this.pendingCleanupVoices.add(voice);
    if (this.cleanupSweepTimer === null) {
      this.cleanupSweepTimer = globalThis.setInterval(() => {
        const nowMs = performance.now();
        for (const v of this.pendingCleanupVoices) {
          if (v.isDisposed) {
            this.pendingCleanupVoices.delete(v);
          } else if (nowMs >= v.cleanupDeadlineMs) {
            this.cleanupVoice(v);
          }
        }
        if (this.pendingCleanupVoices.size === 0) {
          this.clearCleanupSweepTimer();
        }
      }, VOICE_CLEANUP_SWEEP_MS);
    }
  }

  private cleanupVoice(voice: ActiveVoice): void {
    if (voice.isDisposed) return;
    voice.isDisposed = true;
    voice.cleanupDeadlineMs = 0;
    this.pendingCleanupVoices.delete(voice);
    if (this.pendingCleanupVoices.size === 0 && this.cleanupSweepTimer !== null) {
      this.clearCleanupSweepTimer();
    }

    this.allVoices.delete(voice);
    this.sustainedVoices.delete(voice);
    if (this.activeVoices.get(voice.key) === voice) {
      this.activeVoices.delete(voice.key);
    }

    for (const source of voice.sources) {
      try {
        source.stop();
      } catch {
        // Already stopped or ended.
      }
    }
    for (const node of voice.nodesToDisconnect) {
      try {
        node.disconnect();
      } catch {
        // Safe to ignore double disconnects
      }
    }
    if (this.allVoices.size === 0 && !this.manualPedalDown) {
      const delay =
        this.tailHoldUntilMs > performance.now()
          ? IDLE_SUSPEND_AFTER_TAIL_MS
          : IDLE_SUSPEND_AFTER_STOP_MS;
      this.scheduleIdleSuspend(delay);
    }
  }
}

export const pianoAudio = new PianoAudioEngine();
