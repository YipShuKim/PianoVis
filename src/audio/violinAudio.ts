import type { AudioClockSource } from '../engine/playbackEngine';
import {
  DEFAULT_VIOLIN_SETTINGS,
  type BowDirection,
  type ViolinArticulation,
  type ViolinStringIndex,
} from '../types/violin';
import { midiToFreq } from '../utils/musicTheory';
import {
  buildBowGainCurve,
  computeViolinBowPhysics,
  VIOLIN_PIZZICATO_NOTES,
  VIOLIN_SAMPLE_NOTES,
  VIOLIN_SPICCATO_NOTES,
  type ViolinBowPhysics,
  type ViolinPizzicatoNoteName,
  type ViolinSampleNoteName,
  type ViolinSpiccatoNoteName,
} from '../utils/violinBowPhysics';
import {
  VIOLIN_MAX_MIDI,
  VIOLIN_MIN_MIDI,
  VIOLIN_OPEN_STRINGS,
} from '../utils/violinFingering';

export {
  VIOLIN_SAMPLE_NOTES,
  VIOLIN_SPICCATO_NOTES,
  VIOLIN_PIZZICATO_NOTES,
  type ViolinSampleNoteName,
  type ViolinSpiccatoNoteName,
  type ViolinPizzicatoNoteName,
};

export const VIOLIN_MAX_VOICES = 24;
const MAX_VOICES = VIOLIN_MAX_VOICES;
const HALL_IR_SECONDS = 2.1;
const BOW_NOISE_SECONDS = 1.2;
const STEAL_RELEASE_SEC = 0.018;
const STOP_ALL_RELEASE_SEC = 0.022;
const LATENCY_MAX_CLAMP_SEC = 0.25;
const LATENCY_PROBE_INTERVAL_MS = 50;
const LATENCY_SMOOTH_TAU_SEC = 0.6;
const VOICE_CLEANUP_SWEEP_MS = 160;
const IDLE_SUSPEND_AFTER_STOP_MS = 2300;
const IDLE_SUSPEND_AFTER_TAIL_MS = 2600;
const PENDING_INTERACTIVE_MAX_AGE_MS = 650;
const MAX_SUSTAIN_SAFETY_SEC = 14.0;
const CHORD_CONCURRENCY_WINDOW_SEC = 0.115;
const SAMPLE_FETCH_CONCURRENCY = 6;
const CORE_SAMPLE_READY_COUNT = 8;
const MAX_SAMPLE_PITCH_SHIFT_SEMITONES = 5;
import {
  AUDIO_META_URL,
  getExpectedAudioHash,
  isCacheHashFresh,
  writeStoredCacheHash,
} from '../utils/assetCacheMeta';

const ENV_BASE_URL =
  typeof import.meta !== 'undefined' &&
  (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL
    ? (import.meta as unknown as { env: { BASE_URL: string } }).env.BASE_URL
    : '/';

const VIOLIN_SAMPLE_BASE_URL = `${ENV_BASE_URL}audio/violin/`;

/**
 * Progressive middle-out load order so core violin strings (G3..E5) are ready first,
 * followed immediately by upper positions (G5..C7).
 */
const SAMPLE_LOAD_PRIORITY: readonly ViolinSampleNoteName[] = [
  'A4',
  'E5',
  'C5',
  'G4',
  'E4',
  'C4',
  'A3',
  'G3',
  'G5',
  'A5',
  'C6',
  'E6',
  'G6',
  'A6',
  'C7',
];

export const VIOLIN_SAMPLE_URLS: readonly string[] = SAMPLE_LOAD_PRIORITY.map(
  (note) => `${VIOLIN_SAMPLE_BASE_URL}${note}.mp3`,
);

interface SampleSpec {
  midi: number;
  loopStart: number;
  loopEnd: number;
  slurOffsetSec: number;
}

/**
 * Exact MIDI pitches, verified stereo zero-crossing steady-state vibrato loop windows,
 * and slur-continuation entry offsets (seconds) measured from the 15 CC0 VSCO-2-CE
 * stereo solo violin recordings under `/audio/violin/*.mp3`.
 */
const VIOLIN_SAMPLE_SPECS: Readonly<Record<ViolinSampleNoteName, SampleSpec>> = {
  G3: { midi: 55, loopStart: 1.2027, loopEnd: 4.2705, slurOffsetSec: 0.3368 },
  A3: { midi: 57, loopStart: 1.2258, loopEnd: 4.0867, slurOffsetSec: 0.3578 },
  C4: { midi: 60, loopStart: 1.2252, loopEnd: 4.2754, slurOffsetSec: 0.3329 },
  E4: { midi: 64, loopStart: 1.2194, loopEnd: 4.0153, slurOffsetSec: 0.3376 },
  G4: { midi: 67, loopStart: 1.2355, loopEnd: 4.1354, slurOffsetSec: 0.3397 },
  A4: { midi: 69, loopStart: 1.2173, loopEnd: 3.9909, slurOffsetSec: 0.3309 },
  C5: { midi: 72, loopStart: 1.2224, loopEnd: 3.9771, slurOffsetSec: 0.3469 },
  E5: { midi: 76, loopStart: 1.2329, loopEnd: 4.0395, slurOffsetSec: 0.3417 },
  G5: { midi: 79, loopStart: 1.2085, loopEnd: 3.9313, slurOffsetSec: 0.3429 },
  A5: { midi: 81, loopStart: 1.2212, loopEnd: 3.9514, slurOffsetSec: 0.358 },
  C6: { midi: 84, loopStart: 1.2149, loopEnd: 4.0918, slurOffsetSec: 0.3296 },
  E6: { midi: 88, loopStart: 1.2232, loopEnd: 3.97, slurOffsetSec: 0.3425 },
  G6: { midi: 91, loopStart: 1.2225, loopEnd: 3.8243, slurOffsetSec: 0.3303 },
  A6: { midi: 93, loopStart: 1.2253, loopEnd: 4.2149, slurOffsetSec: 0.3457 },
  C7: { midi: 96, loopStart: 1.2269, loopEnd: 4.2302, slurOffsetSec: 0.3412 },
};

const VIOLIN_SPICCATO_MIDI: Readonly<Record<ViolinSpiccatoNoteName, number>> = {
  G3: 55,
  A3: 57,
  C4: 60,
  E4: 64,
  G4: 67,
  A4: 69,
  C5: 72,
  E5: 76,
  G5: 79,
  A5: 81,
  C6: 84,
};

const VIOLIN_PIZZICATO_MIDI: Readonly<Record<ViolinPizzicatoNoteName, number>> = {
  G3: 55,
  A3: 57,
  C4: 60,
  E4: 64,
  G4: 67,
  A4: 69,
  C5: 72,
  E5: 76,
  G5: 79,
  A5: 81,
  E6: 88,
  A6: 93,
};

const MAX_SPICCATO_TARGET_MIDI = 89;

const MIDI_TO_SAMPLE_SPEC = new Map<number, SampleSpec>(
  Object.values(VIOLIN_SAMPLE_SPECS).map((spec) => [spec.midi, spec]),
);

/**
 * Gentle, non-brassy wooden body contour used ONLY by the procedural synth fallback
 * (real recorded violin samples bypass this chain completely via `sampleBusInput`
 * because the studio recordings already contain authentic spruce/maple body acoustics).
 */
const SYNTH_FALLBACK_BODY_FORMANTS: readonly {
  freq: number;
  Q: number;
  gainDb: number;
}[] = [
  { freq: 280, Q: 2.6, gainDb: 3.8 },
  { freq: 475, Q: 2.8, gainDb: 3.2 },
  { freq: 550, Q: 2.8, gainDb: 3.0 },
  { freq: 1450, Q: 1.8, gainDb: -4.2 },
  { freq: 2450, Q: 1.35, gainDb: 1.8 },
  { freq: 4100, Q: 1.7, gainDb: 1.1 },
];

const STRING_PAN_BY_INDEX: readonly number[] = [-0.18, -0.06, 0.06, 0.18];
const STRING_BRIGHTNESS_BY_INDEX: readonly number[] = [4.2, 4.9, 5.7, 6.4];

export interface ViolinNoteOnOptions {
  articulation?: ViolinArticulation;
  vibratoDepth?: number;
  durationSec?: number;
  bowDirection?: BowDirection;
  stringIndex?: ViolinStringIndex;
  chordSize?: number;
  isSlurContinuation?: boolean;
}

interface ActiveViolinVoice {
  id: number;
  midi: number;
  kind: 'sample' | 'synth';
  articulation: ViolinArticulation;
  startedAt: number;
  peakAmp: number;
  scheduledReleaseAt: number | null;
  releaseEndAudioTime: number | null;
  autoReleaseOnly: boolean;
  naturalDecayOneShot?: boolean;
  outputGain: GainNode;
  sources: AudioScheduledSourceNode[];
  nodesToDisconnect: AudioNode[];
  isReleasing: boolean;
  isDisposed: boolean;
  cleanupDeadlineMs: number;
}

function nowPerfMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function normalizeVelocity(velocity?: number): number {
  if (velocity === undefined || !Number.isFinite(velocity)) return 0.74;
  const scaled = velocity > 1 ? velocity / 127 : velocity;
  return clamp(scaled, 0.04, 1);
}

function inferDefaultStringIndex(midi: number): ViolinStringIndex {
  if (midi < VIOLIN_OPEN_STRINGS[1]) return 0;
  if (midi < VIOLIN_OPEN_STRINGS[2]) return 1;
  if (midi < VIOLIN_OPEN_STRINGS[3]) return 2;
  return 3;
}

function getAudioContextConstructor(): typeof AudioContext | null {
  const g = globalThis as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

function setAudioParamValue(
  param: AudioParam | undefined | null,
  value: number,
  atTime?: number,
): void {
  if (!param) return;
  if (atTime !== undefined && typeof param.setValueAtTime === 'function') {
    param.setValueAtTime(value, atTime);
  } else {
    param.value = value;
  }
}

/**
 * Schedules a `Float32Array` envelope from `buildBowGainCurve` using piecewise
 * linear AudioParam ramps so early `noteOff` / `cancelScheduledValues` never
 * triggers Safari/WebKit's `setValueCurveAtTime` overlap exception.
 */
function scheduleGainCurvePoints(
  gainParam: AudioParam,
  curve: Float32Array,
  startAt: number,
  durationSec: number,
): void {
  const len = curve.length;
  if (len === 0) return;
  setAudioParamValue(gainParam, curve[0], startAt);
  if (len === 1 || typeof gainParam.linearRampToValueAtTime !== 'function') {
    return;
  }
  const safeDur = Math.max(0.03, durationSec);
  for (let i = 1; i < len; i++) {
    const t = startAt + (i / (len - 1)) * safeDur;
    gainParam.linearRampToValueAtTime(curve[i], t);
  }
}

function fadeOutParam(
  gainParam: AudioParam,
  now: number,
  fadeSec: number,
  fallbackPeak = 1,
): void {
  const withHold = gainParam as AudioParam & {
    cancelAndHoldAtTime?: (cancelTime: number) => AudioParam;
  };
  if (typeof withHold.cancelAndHoldAtTime === 'function') {
    withHold.cancelAndHoldAtTime(now);
  } else {
    if (typeof gainParam.cancelScheduledValues === 'function') {
      gainParam.cancelScheduledValues(now);
    }
    const current = clamp(gainParam.value, 0, Math.max(0.0001, fallbackPeak));
    setAudioParamValue(gainParam, current, now);
  }
  if (typeof gainParam.linearRampToValueAtTime === 'function') {
    gainParam.linearRampToValueAtTime(0, now + fadeSec);
  } else {
    gainParam.value = 0;
  }
}

async function resumeContextBounded(ctx: AudioContext): Promise<void> {
  if (typeof ctx.resume !== 'function') return;
  let timer: ReturnType<typeof globalThis.setTimeout> | undefined;
  try {
    await Promise.race([
      ctx.resume(),
      new Promise<void>((resolve) => {
        timer = globalThis.setTimeout(resolve, 1500);
        (timer as unknown as { unref?: () => void })?.unref?.();
      }),
    ]);
  } catch {
    // Autoplay may be blocked until the next user gesture; caller checks isRunning().
  } finally {
    if (timer !== undefined) {
      globalThis.clearTimeout(timer);
    }
  }
}

/**
 * Builds a silky, non-brassy bowed-string PeriodicWave (`1/n^1.32` harmonic rolloff
 * with bow-width corner rounding) for the procedural synth fallback.
 */
function createSilkyBowedWave(ctx: AudioContext): PeriodicWave | null {
  if (typeof ctx.createPeriodicWave !== 'function') return null;
  const harmonics = 36;
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);
  const bowContactBeta = 0.095;

  for (let n = 1; n <= harmonics; n++) {
    const x = n * Math.PI * bowContactBeta;
    const bowCornerRounding = x < 1e-5 ? 1 : Math.sin(x) / x;
    const silkyRolloff = Math.exp(-0.032 * (n - 1)) / Math.pow(n, 1.32);
    imag[n] = silkyRolloff * bowCornerRounding;
    real[n] = ((n % 2 === 0 ? 0.05 : -0.025) / (n * n)) * Math.exp(-0.03 * (n - 1));
  }

  try {
    return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  } catch {
    return null;
  }
}

/** Builds a mellow plucked-string PeriodicWave (1/n^1.72 rolloff) for pizzicato. */
function createPluckedWave(ctx: AudioContext): PeriodicWave | null {
  if (typeof ctx.createPeriodicWave !== 'function') return null;
  const harmonics = 24;
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);
  for (let n = 1; n <= harmonics; n++) {
    const pluckComb = Math.sin(n * Math.PI * 0.22);
    imag[n] = (pluckComb / Math.pow(n, 1.72)) * Math.exp(-0.032 * (n - 1));
  }
  try {
    return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  } catch {
    return null;
  }
}

/** Generates a warm-filtered rosin bow-friction noise loop in memory for synth fallback. */
function createRosinNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
  if (typeof ctx.createBuffer !== 'function') return null;
  const sampleRate = ctx.sampleRate || 48000;
  const length = Math.max(256, Math.floor(sampleRate * BOW_NOISE_SECONDS));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  let seed = 0x4b91e3a5;
  let lp = 0;
  let dc = 0;
  const crossfadeSamples = Math.min(2048, Math.floor(length * 0.08));

  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = (seed / 0xffffffff) * 2 - 1;
    lp += 0.22 * (white - lp);
    dc += 0.008 * (lp - dc);
    data[i] = (lp - dc) * 0.8;
  }

  for (let i = 0; i < crossfadeSamples; i++) {
    const a = i / crossfadeSamples;
    const tailIdx = length - crossfadeSamples + i;
    data[i] = data[i] * a + data[tailIdx] * (1 - a);
  }

  return buffer;
}

/**
 * Synthesizes a procedural stereo concert-hall impulse response in memory
 * with warm wooden early reflections and air-absorbed stereo diffuse tail.
 */
function createViolinHallImpulseResponse(ctx: AudioContext): AudioBuffer | null {
  if (typeof ctx.createBuffer !== 'function') return null;
  const sampleRate = ctx.sampleRate || 48000;
  const length = Math.max(512, Math.floor(sampleRate * HALL_IR_SECONDS));
  const buffer = ctx.createBuffer(2, length, sampleRate);

  const earlyTaps: readonly { timeMs: number; gain: number; pan: number }[] = [
    { timeMs: 9, gain: 0.42, pan: -0.38 },
    { timeMs: 15, gain: 0.36, pan: 0.42 },
    { timeMs: 22, gain: 0.31, pan: -0.22 },
    { timeMs: 31, gain: 0.26, pan: 0.34 },
    { timeMs: 43, gain: 0.21, pan: -0.52 },
    { timeMs: 57, gain: 0.17, pan: 0.48 },
    { timeMs: 74, gain: 0.14, pan: -0.16 },
  ];

  let seed = 0x67c4a913;
  const nextRand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);

    for (const tap of earlyTaps) {
      const idx = Math.floor((tap.timeMs / 1000) * sampleRate);
      if (idx >= 0 && idx < length) {
        const chWeight =
          ch === 0 ? 1 - Math.max(0, tap.pan) * 0.5 : 1 + Math.min(0, tap.pan) * 0.5;
        data[idx] += tap.gain * chWeight;
      }
    }

    let lpState = 0;
    const preDelaySamples = Math.floor(sampleRate * 0.012);
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const onset = i < preDelaySamples ? i / Math.max(1, preDelaySamples) : 1;
      const env = onset * Math.pow(1 - t, 2.9);
      const cutoffAlpha = 0.36 * (1 - t * 0.75) + 0.05;
      const white = nextRand();
      lpState += cutoffAlpha * (white - lpState);
      data[i] += lpState * env * 0.32;
    }

    let energy = 0;
    for (let i = 0; i < length; i++) {
      energy += data[i] * data[i];
    }
    if (energy > 0) {
      const normScale = 0.88 / Math.sqrt(energy);
      for (let i = 0; i < length; i++) {
        data[i] *= normScale;
      }
    }
  }

  return buffer;
}

function computeDryGainForMix(mix: number): number {
  return 1 - clamp(mix, 0, 1) * 0.38;
}

function computeWetGainForMix(mix: number): number {
  return clamp(mix, 0, 1) * 0.84;
}

function getReleaseTimeForArticulation(articulation: ViolinArticulation): number {
  switch (articulation) {
    case 'legato':
      return 0.145;
    case 'detache':
      return 0.105;
    case 'staccato':
      return 0.085;
    case 'spiccato':
      return 0.095;
    case 'pizzicato':
      return 0.14;
    case 'marcato':
      return 0.115;
    case 'tremolo':
      return 0.085;
  }
}

/**
 * Dual-tier self-hosted acoustic violin Web Audio engine coupled to Helmholtz bow physics:
 * - Tier 1 (Primary): 15 real recorded solo violin multi-samples (`/audio/violin/G3..C7.mp3`,
 *   max pitch shift <= +-2 semitones) routed directly through a zero-resonance Butterworth
 *   bow-speed warmth filter (`Q <= 0.62`, bypassing synthetic formants completely!) and
 *   physical frog<->tip bow-weight & bow-speed amplitude curves (`computeViolinBowPhysics`).
 * - Tier 2 (Instant fallback & pizzicato): Silky non-brassy bowed/plucked physical model
 *   governed by the exact same `computeViolinBowPhysics` & `buildBowGainCurve` dynamics.
 */
export class ViolinAudioEngine implements AudioClockSource {
  private ctx: AudioContext | null = null;
  private sampleBusInput: GainNode | null = null;
  private synthBodyInput: AudioNode | null = null;
  private polyHeadroomGain: GainNode | null = null;
  private dryGainNode: GainNode | null = null;
  private wetGainNode: GainNode | null = null;
  private stopFadeGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;
  private busNodes: AudioNode[] = [];

  private hallImpulseBuffer: AudioBuffer | null = null;
  private rosinNoiseBuffer: AudioBuffer | null = null;
  private bowedPeriodicWave: PeriodicWave | null = null;
  private pluckedPeriodicWave: PeriodicWave | null = null;

  private readonly sampleBuffers = new Map<number, AudioBuffer>();
  private readonly loadedSampleMidis: number[] = [];
  private readonly nearestSampleMidi = new Int16Array(128).fill(-1);
  private readonly spicBuffers = new Map<number, AudioBuffer>();
  private readonly loadedSpicMidis: number[] = [];
  private readonly nearestSpicMidi = new Int16Array(128).fill(-1);
  private readonly pizzBuffers = new Map<number, AudioBuffer>();
  private readonly loadedPizzMidis: number[] = [];
  private readonly nearestPizzMidi = new Int16Array(128).fill(-1);
  private sampleLoadPromise: Promise<boolean> | null = null;
  private extraLoadPromise: Promise<void> | null = null;
  private coreSamplesReadyPromise: Promise<boolean> | null = null;
  private resolveCoreSamplesReady: ((ok: boolean) => void) | null = null;
  private readonly sampleAbortControllers = new Set<AbortController>();

  private masterVolume = DEFAULT_VIOLIN_SETTINGS.volume;
  private reverbMix = DEFAULT_VIOLIN_SETTINGS.reverbMix;
  private stopMuted = false;
  private disposed = false;
  private nextVoiceId = 1;

  private readonly voicesByMidi = new Map<number, ActiveViolinVoice[]>();
  private readonly allVoices = new Set<ActiveViolinVoice>();
  private readonly pendingCleanupVoices = new Set<ActiveViolinVoice>();
  private cleanupSweepTimer: ReturnType<typeof globalThis.setInterval> | null = null;
  private idleSuspendTimer: ReturnType<typeof globalThis.setTimeout> | null = null;
  private lastClockReadMs = 0;
  private readonly pendingInteractiveNotes = new Map<
    number,
    { velocity: number; options?: ViolinNoteOnOptions; released: boolean; queuedAtMs: number }
  >();

  private readonly audioStateListeners = new Set<(state: AudioContextState) => void>();
  private handleCtxStateChange: (() => void) | null = null;
  private visibilityListenerBound = false;
  private handleVisibilityChange: (() => void) | null = null;
  private wasRunningBeforeHide = false;

  private lastObservedAudioTime = -1;
  private lastObservedAdvanceMs = 0;
  private smoothedLatencySec = 0;
  private smoothedLatencyInitialized = false;
  private lastLatencySampleMs = 0;
  private lastSmoothPerfMs = 0;

  constructor(injectedContext?: AudioContext) {
    if (injectedContext) {
      this.attachContext(injectedContext);
    }
  }

  /** Authoritative hardware clock (`AudioContext.currentTime`) when running, or monotonic fallback. */
  getCurrentTime(): number {
    if (this.ctx && this.ctx.state === 'running') {
      this.lastClockReadMs = nowPerfMs();
      this.observeHardwareClock(this.ctx);
      return this.ctx.currentTime;
    }
    return nowPerfMs() / 1000;
  }

  getClockTime(): number {
    return this.getCurrentTime();
  }

  /** Smoothed hardware output latency in seconds, clamped to `[0, 0.25]`. */
  getOutputLatencySec(): number {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') {
      this.resetSmoothedLatency();
      return 0;
    }

    const nowMs = nowPerfMs();
    if (
      this.smoothedLatencyInitialized &&
      nowMs - this.lastLatencySampleMs < LATENCY_PROBE_INTERVAL_MS
    ) {
      return clamp(this.smoothedLatencySec, 0, LATENCY_MAX_CLAMP_SEC);
    }
    this.lastLatencySampleMs = nowMs;

    const rawSec = this.measureRawOutputLatency(ctx);
    const sampleSec = clamp(rawSec, 0, LATENCY_MAX_CLAMP_SEC);

    if (sampleSec > 0) {
      if (!this.smoothedLatencyInitialized) {
        this.smoothedLatencySec = sampleSec;
        this.smoothedLatencyInitialized = true;
        this.lastSmoothPerfMs = nowMs;
      } else {
        const dtSec = clamp((nowMs - this.lastSmoothPerfMs) / 1000, 0, 0.1);
        this.lastSmoothPerfMs = nowMs;
        const alpha = 1 - Math.exp(-dtSec / LATENCY_SMOOTH_TAU_SEC);
        this.smoothedLatencySec = clamp(
          this.smoothedLatencySec + (sampleSec - this.smoothedLatencySec) * alpha,
          0,
          LATENCY_MAX_CLAMP_SEC,
        );
      }
    }

    return clamp(this.smoothedLatencySec, 0, LATENCY_MAX_CLAMP_SEC);
  }

  /** Returns true when the Web Audio hardware clock is actively running and advancing. */
  isRunning(): boolean {
    return Boolean(
      this.ctx && this.ctx.state === 'running' && !this.isClockConfirmedStuck(this.ctx),
    );
  }

  isAudioRunning(): boolean {
    return this.isRunning();
  }

  getAudioContext(): AudioContext | null {
    return this.ctx;
  }

  getMasterLimiterInput(): AudioNode | null {
    if (!this.ctx || this.ctx.state === 'closed') return null;
    return this.masterLimiter ?? this.masterGain ?? this.ctx.destination;
  }

  onAudioStateChange(cb: (state: AudioContextState) => void): () => void {
    this.audioStateListeners.add(cb);
    return () => {
      this.audioStateListeners.delete(cb);
    };
  }

  getMasterVolume(): number {
    return this.masterVolume;
  }

  getReverbMix(): number {
    return this.reverbMix;
  }

  /** Returns the number of currently decoded real violin sample buffers (0..15). */
  getLoadedSampleCount(): number {
    return this.sampleBuffers.size;
  }

  /** Returns the number of currently decoded real spiccato sample buffers (0..11). */
  getLoadedSpiccatoCount(): number {
    return this.spicBuffers.size;
  }

  /** Returns the number of currently decoded real pizzicato sample buffers (0..12). */
  getLoadedPizzicatoCount(): number {
    return this.pizzBuffers.size;
  }

  /** Injects a pre-built AudioBuffer for a sample note/MIDI (used by headless unit tests). */
  registerSampleBuffer(noteOrMidi: ViolinSampleNoteName | number, buffer: AudioBuffer): void {
    const midi =
      typeof noteOrMidi === 'number'
        ? Math.round(noteOrMidi)
        : VIOLIN_SAMPLE_SPECS[noteOrMidi].midi;
    if (!this.sampleBuffers.has(midi)) {
      this.loadedSampleMidis.push(midi);
      this.loadedSampleMidis.sort((a, b) => a - b);
    }
    this.sampleBuffers.set(midi, buffer);
    this.rebuildNearestTable(this.loadedSampleMidis, this.nearestSampleMidi);
    if (this.sampleBuffers.size >= CORE_SAMPLE_READY_COUNT && this.resolveCoreSamplesReady) {
      const resolve = this.resolveCoreSamplesReady;
      this.resolveCoreSamplesReady = null;
      resolve(true);
    }
  }

  /** Injects a pre-built AudioBuffer for a spiccato sample note/MIDI (used by unit tests). */
  registerSpiccatoSampleBuffer(
    noteOrMidi: ViolinSpiccatoNoteName | number,
    buffer: AudioBuffer,
  ): void {
    const midi =
      typeof noteOrMidi === 'number'
        ? Math.round(noteOrMidi)
        : VIOLIN_SPICCATO_MIDI[noteOrMidi];
    if (!this.spicBuffers.has(midi)) {
      this.loadedSpicMidis.push(midi);
      this.loadedSpicMidis.sort((a, b) => a - b);
    }
    this.spicBuffers.set(midi, buffer);
    this.rebuildNearestTable(this.loadedSpicMidis, this.nearestSpicMidi);
  }

  /** Injects a pre-built AudioBuffer for a pizzicato sample note/MIDI (used by unit tests). */
  registerPizzicatoSampleBuffer(
    noteOrMidi: ViolinPizzicatoNoteName | number,
    buffer: AudioBuffer,
  ): void {
    const midi =
      typeof noteOrMidi === 'number'
        ? Math.round(noteOrMidi)
        : VIOLIN_PIZZICATO_MIDI[noteOrMidi];
    if (!this.pizzBuffers.has(midi)) {
      this.loadedPizzMidis.push(midi);
      this.loadedPizzMidis.sort((a, b) => a - b);
    }
    this.pizzBuffers.set(midi, buffer);
    this.rebuildNearestTable(this.loadedPizzMidis, this.nearestPizzMidi);
  }

  /**
   * Progressively loads and decodes all 15 self-hosted solo violin MP3 samples
   * (`/audio/violin/*.mp3`), consulting CacheStorage (`pianovis-audio-v1`) when available.
   */
  loadSamples(): Promise<boolean> {
    if (this.disposed) return Promise.resolve(false);
    if (this.sampleBuffers.size >= SAMPLE_LOAD_PRIORITY.length) {
      return Promise.resolve(true);
    }
    if (this.sampleLoadPromise) {
      return this.sampleLoadPromise;
    }

    const ctx = this.ctx ?? this.ensureContext();
    if (
      !ctx ||
      ctx.state === 'closed' ||
      typeof globalThis.fetch !== 'function' ||
      typeof ctx.decodeAudioData !== 'function'
    ) {
      return Promise.resolve(this.sampleBuffers.size > 0);
    }

    if (!this.coreSamplesReadyPromise) {
      this.coreSamplesReadyPromise = new Promise<boolean>((resolve) => {
        this.resolveCoreSamplesReady = resolve;
      });
    }

    const targetCtx = ctx;
    let cursor = 0;

    const worker = async (): Promise<void> => {
      while (!this.disposed && this.ctx === targetCtx) {
        const idx = cursor++;
        if (idx >= SAMPLE_LOAD_PRIORITY.length) return;
        const noteName = SAMPLE_LOAD_PRIORITY[idx];
        await this.fetchAndDecodeViolinSample(targetCtx, noteName);
      }
    };

    const workers: Promise<void>[] = [];
    const count = Math.min(SAMPLE_FETCH_CONCURRENCY, SAMPLE_LOAD_PRIORITY.length);
    for (let i = 0; i < count; i++) {
      workers.push(worker());
    }

    this.sampleLoadPromise = Promise.allSettled(workers)
      .then(() => {
        const hasSamples = this.sampleBuffers.size > 0;
        if (this.resolveCoreSamplesReady) {
          const resolve = this.resolveCoreSamplesReady;
          this.resolveCoreSamplesReady = null;
          resolve(hasSamples);
        }
        return hasSamples;
      })
      .finally(() => {
        if (this.sampleBuffers.size < SAMPLE_LOAD_PRIORITY.length) {
          this.sampleLoadPromise = null;
        }
      });

    // Queue non-blocking background fetch for real stereo spiccato & pizzicato sets
    this.loadExtraArticulationSamples(targetCtx);

    return this.sampleLoadPromise;
  }

  private loadExtraArticulationSamples(targetCtx: AudioContext): void {
    if (this.disposed || this.ctx !== targetCtx || targetCtx.state === 'closed') return;
    if (
      this.spicBuffers.size >= VIOLIN_SPICCATO_NOTES.length &&
      this.pizzBuffers.size >= VIOLIN_PIZZICATO_NOTES.length
    ) {
      return;
    }
    if (this.extraLoadPromise) return;

    const tasks: Array<{
      kind: 'spic' | 'pizz';
      note: string;
      midi: number;
      file: string;
    }> = [
      ...VIOLIN_SPICCATO_NOTES.map((note) => ({
        kind: 'spic' as const,
        note,
        midi: VIOLIN_SPICCATO_MIDI[note],
        file: `spic-${note}.mp3`,
      })),
      ...VIOLIN_PIZZICATO_NOTES.map((note) => ({
        kind: 'pizz' as const,
        note,
        midi: VIOLIN_PIZZICATO_MIDI[note],
        file: `pizz-${note}.mp3`,
      })),
    ];

    let cursor = 0;
    const worker = async (): Promise<void> => {
      while (!this.disposed && this.ctx === targetCtx) {
        const idx = cursor++;
        if (idx >= tasks.length) return;
        const item = tasks[idx];
        const existingMap = item.kind === 'spic' ? this.spicBuffers : this.pizzBuffers;
        if (existingMap.has(item.midi)) continue;
        const decoded = await this.fetchAndDecodeAudioFile(targetCtx, item.file);
        if (!decoded || this.disposed || this.ctx !== targetCtx) continue;
        if (item.kind === 'spic') {
          this.registerSpiccatoSampleBuffer(item.midi, decoded);
        } else {
          this.registerPizzicatoSampleBuffer(item.midi, decoded);
        }
      }
    };

    const workers: Promise<void>[] = [];
    for (let i = 0; i < Math.min(4, tasks.length); i++) {
      workers.push(worker());
    }
    this.extraLoadPromise = Promise.allSettled(workers)
      .then(() => {})
      .finally(() => {
        this.extraLoadPromise = null;
      });
  }

  /**
   * Waits up to `timeoutMs` for core recorded violin samples to finish decoding so
   * initial playback begins directly with real acoustic violin recordings.
   */
  async awaitSamplesReady(timeoutMs = 1500): Promise<boolean> {
    if (this.disposed) return false;
    if (this.sampleBuffers.size >= CORE_SAMPLE_READY_COUNT) return true;

    const allDone = this.loadSamples();
    const coreReady = this.coreSamplesReadyPromise ?? allDone;
    if (timeoutMs <= 0) {
      return this.sampleBuffers.size > 0;
    }

    let timer: ReturnType<typeof globalThis.setTimeout> | undefined;
    try {
      return await Promise.race([
        coreReady,
        new Promise<boolean>((resolve) => {
          timer = globalThis.setTimeout(
            () => resolve(this.sampleBuffers.size > 0),
            timeoutMs,
          );
          (timer as unknown as { unref?: () => void })?.unref?.();
        }),
      ]);
    } finally {
      if (timer !== undefined) {
        globalThis.clearTimeout(timer);
      }
    }
  }

  private async fetchAndDecodeViolinSample(
    targetCtx: AudioContext,
    noteName: ViolinSampleNoteName,
  ): Promise<void> {
    const spec = VIOLIN_SAMPLE_SPECS[noteName];
    if (this.sampleBuffers.has(spec.midi)) return;

    const decoded = await this.fetchAndDecodeAudioFile(targetCtx, `${noteName}.mp3`);
    if (!decoded || this.disposed || this.ctx !== targetCtx) return;
    this.registerSampleBuffer(noteName, decoded);
  }

  private async fetchAndDecodeAudioFile(
    targetCtx: AudioContext,
    fileName: string,
  ): Promise<AudioBuffer | null> {
    const url = `${VIOLIN_SAMPLE_BASE_URL}${fileName}`;
    const controller = new AbortController();
    this.sampleAbortControllers.add(controller);
    const timeoutId = globalThis.setTimeout(() => controller.abort(), 10_000);
    (timeoutId as unknown as { unref?: () => void })?.unref?.();

    try {
      let response: Response | undefined;
      let audioCache: Cache | null = null;
      const expectedAudioHash = getExpectedAudioHash();
      if (typeof globalThis.caches !== 'undefined') {
        try {
          audioCache = await globalThis.caches.open('pianovis-audio-v1');
          const fresh = await isCacheHashFresh(audioCache, AUDIO_META_URL, expectedAudioHash);
          if (fresh) {
            response = (await audioCache.match(url)) ?? undefined;
          }
        } catch {
          audioCache = null;
        }
      }

      if (!response) {
        response = await globalThis.fetch(url, {
          cache: 'no-cache',
          credentials: 'same-origin',
          signal: controller.signal,
        });
        if (response?.ok && audioCache && expectedAudioHash) {
          await audioCache.put(url, response.clone()).catch(() => {});
          await writeStoredCacheHash(audioCache, AUDIO_META_URL, expectedAudioHash);
        }
      }
      if (!response || !response.ok) return null;

      const arrayBuf = await response.arrayBuffer();
      if (this.disposed || this.ctx !== targetCtx || targetCtx.state === 'closed') {
        return null;
      }

      const decoded = await targetCtx.decodeAudioData(arrayBuf);
      if (this.disposed || this.ctx !== targetCtx) return null;
      return decoded;
    } catch {
      // Gracefully fall back to procedural bowed-string synth in headless/offline environments
      return null;
    } finally {
      globalThis.clearTimeout(timeoutId);
      this.sampleAbortControllers.delete(controller);
    }
  }

  private rebuildNearestTable(midis: readonly number[], table: Int16Array): void {
    if (midis.length === 0) {
      table.fill(-1);
      return;
    }
    for (let m = 0; m < 128; m++) {
      let bestMidi = midis[0];
      let bestDist = Math.abs(m - bestMidi);
      for (let i = 1; i < midis.length; i++) {
        const cand = midis[i];
        const dist = Math.abs(m - cand);
        // On equal distance (e.g. D4 between C4 and E4), prefer pitching down slightly
        // from the higher string recording for warmer wooden body tone over pitching up.
        if (dist < bestDist || (dist === bestDist && cand > bestMidi)) {
          bestDist = dist;
          bestMidi = cand;
        }
      }
      table[m] = bestDist <= MAX_SAMPLE_PITCH_SHIFT_SEMITONES ? bestMidi : -1;
    }
  }

  private findNearestSample(
    midi: number,
  ): { sampleMidi: number; buffer: AudioBuffer; spec: SampleSpec } | null {
    if (midi < 0 || midi >= 128) return null;
    const sampleMidi = this.nearestSampleMidi[midi];
    if (sampleMidi < 0) return null;
    const buffer = this.sampleBuffers.get(sampleMidi);
    const spec = MIDI_TO_SAMPLE_SPEC.get(sampleMidi);
    if (!buffer || !spec) return null;
    return { sampleMidi, buffer, spec };
  }

  private findNearestSpiccatoSample(
    midi: number,
  ): { sampleMidi: number; buffer: AudioBuffer } | null {
    if (midi < 0 || midi > MAX_SPICCATO_TARGET_MIDI) return null;
    const sampleMidi = this.nearestSpicMidi[midi];
    if (sampleMidi < 0) return null;
    const buffer = this.spicBuffers.get(sampleMidi);
    if (!buffer) return null;
    return { sampleMidi, buffer };
  }

  private findNearestPizzicatoSample(
    midi: number,
  ): { sampleMidi: number; buffer: AudioBuffer } | null {
    if (midi < 0 || midi >= 128) return null;
    const sampleMidi = this.nearestPizzMidi[midi];
    if (sampleMidi < 0) return null;
    const buffer = this.pizzBuffers.get(sampleMidi);
    if (!buffer) return null;
    return { sampleMidi, buffer };
  }

  /**
   * Unlocks and resumes the Web Audio graph (Safari / iOS / iPadOS gesture unlock &
   * interrupted-context recovery) and warms the 15 real solo violin MP3 samples.
   * Strictly foreground-only — zero MediaSession or background `<audio>` tags.
   */
  async ensureReady(): Promise<void> {
    if (this.disposed) return;
    this.clearIdleSuspendTimer();
    if (typeof document !== 'undefined' && document.hidden) {
      return;
    }

    this.bindForegroundLifecycle();

    let ctx = this.ctx;
    const needsRebuild =
      ctx !== null && (ctx.state === 'closed' || this.isClockConfirmedStuck(ctx));

    if (!ctx || needsRebuild) {
      if (needsRebuild) {
        this.teardownContextOnly();
      }
      ctx = this.ensureContext();
    }
    if (!ctx) return;

    // Kick off non-blocking sample loading immediately so decoding overlaps context resume
    const sampleWarmup = this.awaitSamplesReady(420);

    const stateStr = ctx.state as string;
    if (stateStr !== 'running') {
      this.kickWebKitClock(ctx);
      await resumeContextBounded(ctx);

      if (
        !this.disposed &&
        this.ctx === ctx &&
        (ctx.state as string) !== 'running' &&
        stateStr === 'interrupted'
      ) {
        this.teardownContextOnly();
        const fresh = this.ensureContext();
        if (fresh) {
          void this.loadSamples();
          this.kickWebKitClock(fresh);
          await resumeContextBounded(fresh);
        }
      }
    }

    await sampleWarmup;

    if (this.ctx) {
      this.observeHardwareClock(this.ctx);
      if (this.ctx.state === 'running') {
        this.flushPendingInteractiveNotes();
        if (this.allVoices.size === 0) {
          this.scheduleIdleSuspend(IDLE_SUSPEND_AFTER_STOP_MS);
        }
      }
    }
  }

  /** Triggers or schedules a violin note shaped by Helmholtz bow-speed & bow-weight physics. */
  noteOn(
    midi: number,
    velocity = 0.76,
    when?: number,
    options?: ViolinNoteOnOptions,
  ): void {
    if (this.disposed || !Number.isFinite(midi)) return;

    this.clearIdleSuspendTimer();
    const ctx = this.ctx ?? this.ensureContext();
    if (!ctx || !this.sampleBusInput || !this.synthBodyInput || ctx.state === 'closed') {
      return;
    }
    if (this.sampleBuffers.size < SAMPLE_LOAD_PRIORITY.length && !this.sampleLoadPromise) {
      void this.loadSamples();
    }
    const clampedMidi = clamp(Math.round(midi), VIOLIN_MIN_MIDI - 12, VIOLIN_MAX_MIDI + 12);
    if (ctx.state !== 'running') {
      if (when !== undefined) {
        return;
      }
      this.kickWebKitClock(ctx);
      const resumeP = resumeContextBounded(ctx);
      if ((ctx.state as string) !== 'running') {
        this.pendingInteractiveNotes.set(clampedMidi, {
          velocity,
          options,
          released: false,
          queuedAtMs: nowPerfMs(),
        });
        void resumeP.then(() => {
          if (!this.disposed && this.ctx === ctx && ctx.state === 'running') {
            this.flushPendingInteractiveNotes();
          }
        });
        return;
      }
    }
    this.observeHardwareClock(ctx);

    const now = ctx.currentTime;
    const startAt =
      when !== undefined && Number.isFinite(when) ? Math.max(now, when) : now;
    this.ensureBusOpen(now);

    const vel = normalizeVelocity(velocity);
    const articulation: ViolinArticulation = options?.articulation ?? 'detache';
    const bowDirection: BowDirection = options?.bowDirection ?? 'down';
    const stringIndex: ViolinStringIndex =
      options?.stringIndex ?? inferDefaultStringIndex(clampedMidi);
    const rawVibrato =
      options?.vibratoDepth !== undefined && Number.isFinite(options.vibratoDepth)
        ? clamp(options.vibratoDepth, 0, 1)
        : VIOLIN_OPEN_STRINGS.includes(clampedMidi as 55 | 62 | 69 | 76)
          ? 0
          : 0.35;
    const durationSec =
      options?.durationSec !== undefined &&
      Number.isFinite(options.durationSec) &&
      options.durationSec > 0
        ? options.durationSec
        : undefined;

    const effectiveDurForPhysics = durationSec ?? 0.65;
    const physics = computeViolinBowPhysics({
      durationSec: effectiveDurForPhysics,
      velocity: vel,
      articulation,
      bowDirection,
      stringIndex,
    });

    // Re-articulate any still-held unscheduled voice on the exact same MIDI pitch
    // without cutting off an earlier lookahead note already scheduled to release before `startAt`.
    const bucket = this.voicesByMidi.get(clampedMidi);
    if (bucket && bucket.length > 0) {
      for (let i = bucket.length - 1; i >= 0; i--) {
        const prev = bucket[i];
        if (prev.isDisposed) {
          bucket.splice(i, 1);
          continue;
        }
        const alreadyEndingInTime =
          prev.isReleasing &&
          prev.scheduledReleaseAt !== null &&
          prev.scheduledReleaseAt <= startAt + 0.025;
        if (!alreadyEndingInTime && prev.startedAt <= startAt + 1e-4) {
          bucket.splice(i, 1);
          const dampAt = Math.max(now, startAt - 0.006);
          this.releaseVoiceAt(prev, dampAt, STEAL_RELEASE_SEC);
        }
      }
    }

    this.sweepCompletedReleases(now);
    this.enforceVoiceCap(now);

    const concurrentCount = this.countOverlappingVoicesAt(startAt);
    const effectiveChordDensity = clamp(
      Math.max(options?.chordSize ?? 1, concurrentCount + 1),
      1,
      6,
    );
    this.schedulePolyphonicHeadroom(effectiveChordDensity, startAt);

    const sampleMatch =
      articulation !== 'pizzicato' ? this.findNearestSample(clampedMidi) : null;
    const spicMatch = this.findNearestSpiccatoSample(clampedMidi);
    const pizzMatch =
      articulation === 'pizzicato' ? this.findNearestPizzicatoSample(clampedMidi) : null;
    const isSlurContinuation = Boolean(options?.isSlurContinuation);

    let voice: ActiveViolinVoice;
    if (articulation === 'pizzicato' && pizzMatch) {
      voice = this.spawnOneShotSampleVoice(
        ctx,
        clampedMidi,
        vel,
        startAt,
        articulation,
        stringIndex,
        physics,
        effectiveChordDensity,
        pizzMatch.sampleMidi,
        pizzMatch.buffer,
        'pizz',
      );
    } else if (
      (articulation === 'spiccato' || articulation === 'staccato') &&
      spicMatch
    ) {
      voice = this.spawnOneShotSampleVoice(
        ctx,
        clampedMidi,
        vel,
        startAt,
        articulation,
        stringIndex,
        physics,
        effectiveChordDensity,
        spicMatch.sampleMidi,
        spicMatch.buffer,
        'spic',
      );
    } else if (sampleMatch) {
      voice = this.spawnSampleVoice(
        ctx,
        clampedMidi,
        vel,
        startAt,
        articulation,
        bowDirection,
        stringIndex,
        rawVibrato,
        durationSec,
        physics,
        effectiveChordDensity,
        sampleMatch.sampleMidi,
        sampleMatch.buffer,
        sampleMatch.spec,
        isSlurContinuation,
        spicMatch,
      );
    } else {
      voice = this.spawnSynthVoice(
        ctx,
        clampedMidi,
        vel,
        startAt,
        articulation,
        bowDirection,
        stringIndex,
        rawVibrato,
        durationSec,
        physics,
        effectiveChordDensity,
      );
    }

    let list = this.voicesByMidi.get(clampedMidi);
    if (!list) {
      list = [];
      this.voicesByMidi.set(clampedMidi, list);
    }
    list.push(voice);
    this.allVoices.add(voice);
  }

  /** Releases or schedules the bow release of an active violin note matching `midi`. */
  noteOff(midi: number, when?: number): void {
    if (this.disposed || !Number.isFinite(midi)) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return;

    const clampedMidi = clamp(Math.round(midi), VIOLIN_MIN_MIDI - 12, VIOLIN_MAX_MIDI + 12);
    const pending = this.pendingInteractiveNotes.get(clampedMidi);
    if (pending) {
      pending.released = true;
    }
    const bucket = this.voicesByMidi.get(clampedMidi);
    if (!bucket || bucket.length === 0) return;

    const now = ctx.currentTime;
    const releaseAt =
      when !== undefined && Number.isFinite(when) ? Math.max(now, when) : now;

    let targetIdx = -1;
    for (let i = 0; i < bucket.length; i++) {
      const v = bucket[i];
      if (!v.isDisposed && (!v.isReleasing || v.autoReleaseOnly)) {
        targetIdx = i;
        break;
      }
    }
    if (targetIdx < 0) return;

    const [voice] = bucket.splice(targetIdx, 1);
    if (bucket.length === 0) {
      this.voicesByMidi.delete(clampedMidi);
    }

    voice.autoReleaseOnly = false;
    // Allow natural studio room decay on real one-shot spiccato/pizzicato recordings
    // (they are still safely stopped on same-pitch re-articulation, stopAll, or cleanup deadline).
    if (voice.naturalDecayOneShot) {
      return;
    }
    const fadeSec = getReleaseTimeForArticulation(voice.articulation);
    this.releaseVoiceAt(voice, releaseAt, fadeSec);
    const remainingAfterRelease = Math.max(
      1,
      this.countOverlappingVoicesAt(releaseAt + fadeSec),
    );
    this.schedulePolyphonicHeadroom(remainingAfterRelease, releaseAt + fadeSec * 0.5);
  }

  /**
   * Cancels all future-scheduled voices (`startedAt > now`) and immediately fades
   * out any lookahead-scheduled releases on pause/seek/tempo change.
   */
  cancelScheduled(): void {
    const ctx = this.ctx;
    const isOpen = Boolean(ctx && ctx.state !== 'closed');
    const now = isOpen && ctx ? ctx.currentTime : 0;

    const snapshot = Array.from(this.allVoices);
    for (const voice of snapshot) {
      if (voice.isDisposed) continue;
      if (isOpen && voice.startedAt > now + 0.0005) {
        try {
          if (typeof voice.outputGain.gain.cancelScheduledValues === 'function') {
            voice.outputGain.gain.cancelScheduledValues(now);
          }
          setAudioParamValue(voice.outputGain.gain, 0, now);
        } catch {
          // ignore
        }
        this.cleanupVoice(voice);
      } else if (
        isOpen &&
        !voice.autoReleaseOnly &&
        voice.scheduledReleaseAt !== null &&
        voice.scheduledReleaseAt > now + 0.02
      ) {
        this.releaseVoiceImmediate(voice, STOP_ALL_RELEASE_SEC);
      }
    }
  }

  /** Smoothly stops all active and scheduled voices without clicks. */
  stopAll(): void {
    this.voicesByMidi.clear();
    this.pendingInteractiveNotes.clear();

    const ctx = this.ctx;
    const isOpen = Boolean(ctx && ctx.state !== 'closed');
    const now = isOpen && ctx ? ctx.currentTime : 0;

    if (isOpen && this.stopFadeGain) {
      this.stopMuted = true;
      try {
        fadeOutParam(this.stopFadeGain.gain, now, STOP_ALL_RELEASE_SEC, 1.0);
      } catch {
        // ignore
      }
    }

    const live = Array.from(this.allVoices);
    for (const voice of live) {
      if (voice.isDisposed) continue;
      if (isOpen && voice.startedAt > now + 0.0005) {
        try {
          if (typeof voice.outputGain.gain.cancelScheduledValues === 'function') {
            voice.outputGain.gain.cancelScheduledValues(now);
          }
          setAudioParamValue(voice.outputGain.gain, 0, now);
        } catch {
          // ignore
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
    if (this.allVoices.size === 0) {
      this.scheduleIdleSuspend(IDLE_SUSPEND_AFTER_STOP_MS);
    }
  }

  /** Sets master output volume clamped to `[0, 1]`. */
  setMasterVolume(vol: number): void {
    this.masterVolume = clamp(vol, 0, 1);
    if (this.masterGain && this.ctx && this.ctx.state !== 'closed') {
      const param = this.masterGain.gain;
      if (typeof param.setTargetAtTime === 'function') {
        param.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.015);
      }
      param.value = this.masterVolume;
    }
  }

  /** Sets stereo concert-hall convolution reverb mix clamped to `[0, 1]`. */
  setReverbMix(mix: number): void {
    this.reverbMix = clamp(mix, 0, 1);
    if (!this.ctx || this.ctx.state === 'closed') return;
    const now = this.ctx.currentTime;
    const dry = computeDryGainForMix(this.reverbMix);
    const wet = computeWetGainForMix(this.reverbMix);

    if (this.dryGainNode) {
      if (typeof this.dryGainNode.gain.setTargetAtTime === 'function') {
        this.dryGainNode.gain.setTargetAtTime(dry, now, 0.02);
      }
      this.dryGainNode.gain.value = dry;
    }
    if (this.wetGainNode) {
      if (typeof this.wetGainNode.gain.setTargetAtTime === 'function') {
        this.wetGainNode.gain.setTargetAtTime(wet, now, 0.02);
      }
      this.wetGainNode.gain.value = wet;
    }
  }

  /** Disposes all voices, sample fetches, timers, listeners, and the underlying AudioContext. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const controller of this.sampleAbortControllers) {
      controller.abort();
    }
    this.sampleAbortControllers.clear();
    if (this.resolveCoreSamplesReady) {
      const resolve = this.resolveCoreSamplesReady;
      this.resolveCoreSamplesReady = null;
      resolve(false);
    }
    this.unbindForegroundLifecycle();
    this.stopAll();
    this.clearIdleSuspendTimer();
    this.clearCleanupSweepTimer();
    this.pendingCleanupVoices.clear();
    this.pendingInteractiveNotes.clear();
    this.audioStateListeners.clear();
    this.sampleBuffers.clear();
    this.loadedSampleMidis.length = 0;
    this.nearestSampleMidi.fill(-1);
    this.spicBuffers.clear();
    this.loadedSpicMidis.length = 0;
    this.nearestSpicMidi.fill(-1);
    this.pizzBuffers.clear();
    this.loadedPizzMidis.length = 0;
    this.nearestPizzMidi.fill(-1);
    this.extraLoadPromise = null;
    this.teardownContextOnly();
  }

  private bindForegroundLifecycle(): void {
    if (this.visibilityListenerBound || typeof document === 'undefined') return;
    this.visibilityListenerBound = true;
    const onVis = () => {
      if (this.disposed || !this.ctx) return;
      if (document.hidden) {
        this.wasRunningBeforeHide = this.ctx.state === 'running';
        this.stopAll();
        if (this.ctx.state === 'running' && typeof this.ctx.suspend === 'function') {
          void this.ctx.suspend().catch(() => {});
        }
      } else if (this.wasRunningBeforeHide && this.ctx.state !== 'closed') {
        this.wasRunningBeforeHide = false;
        void resumeContextBounded(this.ctx);
      }
    };
    this.handleVisibilityChange = onVis;
    document.addEventListener('visibilitychange', onVis);
  }

  private unbindForegroundLifecycle(): void {
    if (this.handleVisibilityChange && typeof document !== 'undefined') {
      try {
        document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      } catch {
        // ignore
      }
    }
    this.handleVisibilityChange = null;
    this.visibilityListenerBound = false;
  }

  private teardownContextOnly(): void {
    this.clearIdleSuspendTimer();
    this.clearCleanupSweepTimer();
    this.pendingInteractiveNotes.clear();
    for (const controller of this.sampleAbortControllers) {
      controller.abort();
    }
    this.sampleAbortControllers.clear();
    this.sampleLoadPromise = null;
    this.extraLoadPromise = null;
    this.coreSamplesReadyPromise = null;
    if (this.resolveCoreSamplesReady) {
      const resolve = this.resolveCoreSamplesReady;
      this.resolveCoreSamplesReady = null;
      resolve(false);
    }
    this.sampleBuffers.clear();
    this.loadedSampleMidis.length = 0;
    this.nearestSampleMidi.fill(-1);
    this.spicBuffers.clear();
    this.loadedSpicMidis.length = 0;
    this.nearestSpicMidi.fill(-1);
    this.pizzBuffers.clear();
    this.loadedPizzMidis.length = 0;
    this.nearestPizzMidi.fill(-1);

    for (const v of Array.from(this.allVoices)) {
      this.cleanupVoice(v);
    }
    this.voicesByMidi.clear();
    this.pendingCleanupVoices.clear();

    if (this.ctx && this.handleCtxStateChange) {
      try {
        this.ctx.removeEventListener?.('statechange', this.handleCtxStateChange);
      } catch {
        // ignore
      }
      this.handleCtxStateChange = null;
    }

    for (const node of this.busNodes) {
      try {
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.busNodes = [];

    if (this.ctx && this.ctx.state !== 'closed' && typeof this.ctx.close === 'function') {
      void this.ctx.close().catch(() => {});
    }

    this.ctx = null;
    this.sampleBusInput = null;
    this.synthBodyInput = null;
    this.polyHeadroomGain = null;
    this.dryGainNode = null;
    this.wetGainNode = null;
    this.stopFadeGain = null;
    this.masterGain = null;
    this.masterLimiter = null;
    this.hallImpulseBuffer = null;
    this.rosinNoiseBuffer = null;
    this.bowedPeriodicWave = null;
    this.pluckedPeriodicWave = null;
    this.stopMuted = false;
    this.lastObservedAudioTime = -1;
    this.lastObservedAdvanceMs = 0;
    this.resetSmoothedLatency();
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

    this.attachContext(ctx);
    return ctx;
  }

  private attachContext(ctx: AudioContext): void {
    this.ctx = ctx;

    if (typeof ctx.addEventListener === 'function') {
      const onState = () => {
        if (this.disposed || this.ctx !== ctx) return;
        this.observeHardwareClock(ctx);
        for (const listener of this.audioStateListeners) {
          try {
            listener(ctx.state);
          } catch {
            // isolate subscriber error
          }
        }
      };
      this.handleCtxStateChange = onState;
      ctx.addEventListener('statechange', onState);
    }

    const busNodes: AudioNode[] = [];

    // 1. Shared polyphonic headroom stage (both real-sample bus and synth-fallback bus merge here)
    const polyHeadroomGain = ctx.createGain();
    setAudioParamValue(polyHeadroomGain.gain, 1.0);

    // 1a. Clean `sampleBusInput` for real recorded studio violin MP3s — bypasses synthetic
    // resonant peaking filters completely so real spruce/maple recordings never turn nasal/brassy!
    const sampleBusInput = ctx.createGain();
    setAudioParamValue(sampleBusInput.gain, 1.0);
    sampleBusInput.connect(polyHeadroomGain);
    busNodes.push(polyHeadroomGain, sampleBusInput);

    // 1b. Gentle wooden body shaping chain used ONLY by procedural synth fallback / pizzicato
    const synthBodyEntry = ctx.createGain();
    setAudioParamValue(synthBodyEntry.gain, 1.0);

    const bodyHighpass = ctx.createBiquadFilter();
    bodyHighpass.type = 'highpass';
    setAudioParamValue(bodyHighpass.frequency, 180);
    setAudioParamValue(bodyHighpass.Q, 0.65);
    synthBodyEntry.connect(bodyHighpass);
    busNodes.push(synthBodyEntry, bodyHighpass);

    let chainTail: AudioNode = bodyHighpass;
    for (const formant of SYNTH_FALLBACK_BODY_FORMANTS) {
      const eq = ctx.createBiquadFilter();
      eq.type = 'peaking';
      setAudioParamValue(eq.frequency, formant.freq);
      setAudioParamValue(eq.Q, formant.Q);
      setAudioParamValue(eq.gain, formant.gainDb);
      chainTail.connect(eq);
      chainTail = eq;
      busNodes.push(eq);
    }

    const bridgeLowpass = ctx.createBiquadFilter();
    bridgeLowpass.type = 'lowpass';
    setAudioParamValue(bridgeLowpass.frequency, 5800);
    setAudioParamValue(bridgeLowpass.Q, 0.58);
    chainTail.connect(bridgeLowpass);
    busNodes.push(bridgeLowpass);

    const directSynthBlend = ctx.createGain();
    setAudioParamValue(directSynthBlend.gain, 0.22);
    const woodSynthBlend = ctx.createGain();
    setAudioParamValue(woodSynthBlend.gain, 0.78);
    synthBodyEntry.connect(directSynthBlend);
    bridgeLowpass.connect(woodSynthBlend);
    directSynthBlend.connect(polyHeadroomGain);
    woodSynthBlend.connect(polyHeadroomGain);
    busNodes.push(directSynthBlend, woodSynthBlend);

    // 2. Dry + Procedural Stereo Concert-Hall Convolution Reverb split
    const dryGain = ctx.createGain();
    setAudioParamValue(dryGain.gain, computeDryGainForMix(this.reverbMix));
    const wetSend = ctx.createGain();
    setAudioParamValue(wetSend.gain, 1.0);
    const wetGain = ctx.createGain();
    setAudioParamValue(wetGain.gain, computeWetGainForMix(this.reverbMix));
    busNodes.push(dryGain, wetSend, wetGain);

    polyHeadroomGain.connect(dryGain);
    polyHeadroomGain.connect(wetSend);

    this.hallImpulseBuffer = createViolinHallImpulseResponse(ctx);
    if (this.hallImpulseBuffer && typeof ctx.createConvolver === 'function') {
      const convolver = ctx.createConvolver();
      convolver.normalize = false;
      convolver.buffer = this.hallImpulseBuffer;
      wetSend.connect(convolver);
      convolver.connect(wetGain);
      busNodes.push(convolver);
    } else {
      wetSend.connect(wetGain);
    }

    // 3. Transparent dynamics glue -> anti-click stop fade -> master volume -> soft limiter
    let dynamicsHead: AudioNode;
    let limiterNode: DynamicsCompressorNode | null = null;

    if (typeof ctx.createDynamicsCompressor === 'function') {
      const glueComp = ctx.createDynamicsCompressor();
      setAudioParamValue(glueComp.threshold, -14);
      setAudioParamValue(glueComp.knee, 18);
      setAudioParamValue(glueComp.ratio, 2.6);
      setAudioParamValue(glueComp.attack, 0.01);
      setAudioParamValue(glueComp.release, 0.16);
      busNodes.push(glueComp);
      dynamicsHead = glueComp;

      limiterNode = ctx.createDynamicsCompressor();
      setAudioParamValue(limiterNode.threshold, -1.8);
      setAudioParamValue(limiterNode.knee, 5);
      setAudioParamValue(limiterNode.ratio, 16);
      setAudioParamValue(limiterNode.attack, 0.002);
      setAudioParamValue(limiterNode.release, 0.08);
      busNodes.push(limiterNode);
    } else {
      const sumFallback = ctx.createGain();
      setAudioParamValue(sumFallback.gain, 0.85);
      busNodes.push(sumFallback);
      dynamicsHead = sumFallback;
    }

    const stopFadeGain = ctx.createGain();
    setAudioParamValue(stopFadeGain.gain, 1.0);
    const masterGain = ctx.createGain();
    setAudioParamValue(masterGain.gain, this.masterVolume);
    busNodes.push(stopFadeGain, masterGain);

    dryGain.connect(dynamicsHead);
    wetGain.connect(dynamicsHead);
    dynamicsHead.connect(stopFadeGain);
    stopFadeGain.connect(masterGain);

    if (limiterNode) {
      masterGain.connect(limiterNode);
      limiterNode.connect(ctx.destination);
    } else {
      masterGain.connect(ctx.destination);
    }

    this.sampleBusInput = sampleBusInput;
    this.synthBodyInput = synthBodyEntry;
    this.polyHeadroomGain = polyHeadroomGain;
    this.dryGainNode = dryGain;
    this.wetGainNode = wetGain;
    this.stopFadeGain = stopFadeGain;
    this.masterGain = masterGain;
    this.masterLimiter = limiterNode;
    this.busNodes = busNodes;
    this.stopMuted = false;

    this.rosinNoiseBuffer = createRosinNoiseBuffer(ctx);
    this.bowedPeriodicWave = createSilkyBowedWave(ctx);
    this.pluckedPeriodicWave = createPluckedWave(ctx);
  }

  private ensureBusOpen(now: number): void {
    if (!this.stopMuted) return;
    this.stopMuted = false;
    const stopFade = this.stopFadeGain;
    if (!stopFade || !this.ctx || this.ctx.state === 'closed') return;
    try {
      if (typeof stopFade.gain.cancelScheduledValues === 'function') {
        stopFade.gain.cancelScheduledValues(now);
      }
      setAudioParamValue(stopFade.gain, 0, now);
      if (typeof stopFade.gain.linearRampToValueAtTime === 'function') {
        stopFade.gain.linearRampToValueAtTime(1.0, now + 0.004);
      } else {
        stopFade.gain.value = 1.0;
      }
    } catch {
      // ignore
    }
  }

  private countOverlappingVoicesAt(atTime: number): number {
    let count = 0;
    for (const v of this.allVoices) {
      if (v.isDisposed) continue;
      if (v.startedAt > atTime + CHORD_CONCURRENCY_WINDOW_SEC) continue;
      const stillSounding =
        !v.isReleasing ||
        v.autoReleaseOnly ||
        (v.scheduledReleaseAt !== null && v.scheduledReleaseAt > atTime + 0.03);
      if (stillSounding) {
        count++;
      }
    }
    return count;
  }

  private schedulePolyphonicHeadroom(activeDensity: number, atTime: number): void {
    const headroomNode = this.polyHeadroomGain;
    const ctx = this.ctx;
    if (!headroomNode || !ctx || ctx.state === 'closed') return;
    const clampedDensity = clamp(activeDensity, 1, 6);
    const targetGain = 1 / Math.pow(clampedDensity, 0.34);
    const when = Math.max(ctx.currentTime, atTime);
    if (typeof headroomNode.gain.setTargetAtTime === 'function') {
      headroomNode.gain.setTargetAtTime(targetGain, when, 0.018);
    } else {
      headroomNode.gain.value = targetGain;
    }
  }

  private spawnOneShotSampleVoice(
    ctx: AudioContext,
    midi: number,
    velocity: number,
    startAt: number,
    articulation: ViolinArticulation,
    stringIndex: ViolinStringIndex,
    physics: ViolinBowPhysics,
    chordDensity: number,
    sampleMidi: number,
    buffer: AudioBuffer,
    kindTag: 'spic' | 'pizz',
  ): ActiveViolinVoice {
    const sources: AudioScheduledSourceNode[] = [];
    const nodes: AudioNode[] = [];
    const registerNorm = clamp(
      (midi - VIOLIN_MIN_MIDI) / (VIOLIN_MAX_MIDI - VIOLIN_MIN_MIDI),
      0,
      1,
    );
    const pitchRatio = Math.pow(2, (midi - sampleMidi) / 12);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    setAudioParamValue(source.playbackRate, pitchRatio, startAt);

    // Zero-resonance Butterworth warmth lowpass (Q = 0.55 <= 0.70)
    const warmthFilter = ctx.createBiquadFilter();
    warmthFilter.type = 'lowpass';
    const chordWarmth = chordDensity > 1 ? Math.max(0.84, 1 - 0.04 * (chordDensity - 1)) : 1.0;
    const cutoff = clamp(
      (kindTag === 'pizz' ? 4800 + 8200 * velocity : 4600 + 9800 * velocity) * chordWarmth,
      3600,
      15200,
    );
    setAudioParamValue(warmthFilter.frequency, cutoff, startAt);
    setAudioParamValue(warmthFilter.Q, 0.55, startAt);

    const presenceShelf = ctx.createBiquadFilter();
    presenceShelf.type = 'highshelf';
    setAudioParamValue(presenceShelf.frequency, 3600, startAt);
    setAudioParamValue(presenceShelf.Q, 0.7, startAt);
    const shelfGain = clamp((velocity - 0.58) * 5.0 + (kindTag === 'spic' ? 0.6 : -0.4), -3.5, 2.6);
    setAudioParamValue(presenceShelf.gain, shelfGain, startAt);

    source.connect(warmthFilter);
    warmthFilter.connect(presenceShelf);
    sources.push(source);
    nodes.push(source, warmthFilter, presenceShelf);

    const registerTrim = 1.05 - registerNorm * 0.14;
    const chordVoiceTrim = chordDensity > 1 ? 1 / Math.pow(chordDensity, 0.14) : 1.0;
    const peakAmp =
      Math.pow(velocity, 1.08) *
      (kindTag === 'pizz' ? 0.96 : 0.94) *
      registerTrim *
      chordVoiceTrim;

    const outputGain = ctx.createGain();
    setAudioParamValue(outputGain.gain, 0.0001, startAt);
    outputGain.gain.linearRampToValueAtTime?.(peakAmp, startAt + 0.003);
    presenceShelf.connect(outputGain);
    nodes.push(outputGain);

    const targetBus = this.sampleBusInput ?? ctx.destination;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      const pan = clamp(
        (STRING_PAN_BY_INDEX[stringIndex] ?? 0) + (registerNorm - 0.5) * 0.1,
        -0.35,
        0.35,
      );
      setAudioParamValue(panner.pan, pan, startAt);
      outputGain.connect(panner);
      panner.connect(targetBus);
      nodes.push(panner);
    } else {
      outputGain.connect(targetBus);
    }

    source.start(startAt);

    const naturalDur = Math.min(
      Math.max(0.28, (buffer.duration || 0.9) / Math.max(0.5, pitchRatio)),
      kindTag === 'pizz' ? 1.5 : 0.95,
    );
    const stopTime = startAt + naturalDur;
    if (naturalDur < (buffer.duration || 1.2) / Math.max(0.5, pitchRatio) - 0.05) {
      outputGain.gain.setTargetAtTime?.(0.0001, Math.max(startAt + 0.04, stopTime - 0.12), 0.04);
    }
    try {
      source.stop(stopTime);
    } catch {
      // ignore
    }

    const voice: ActiveViolinVoice = {
      id: this.nextVoiceId++,
      midi,
      kind: 'sample',
      articulation,
      startedAt: startAt,
      peakAmp: peakAmp * physics.speedLoudnessFactor,
      scheduledReleaseAt: stopTime,
      releaseEndAudioTime: stopTime,
      autoReleaseOnly: true,
      naturalDecayOneShot: true,
      outputGain,
      sources,
      nodesToDisconnect: nodes,
      isReleasing: true,
      isDisposed: false,
      cleanupDeadlineMs: 0,
    };

    source.onended = () => {
      this.cleanupVoice(voice);
    };
    const waitMs = Math.max(60, Math.ceil((stopTime - ctx.currentTime + 0.1) * 1000));
    this.scheduleVoiceCleanup(voice, nowPerfMs() + waitMs);
    return voice;
  }

  /**
   * Tier 1: Real recorded stereo solo violin sample playback coupled to `ViolinBowPhysics`
   * (Helmholtz bow-speed loudness & brightness + frog<->tip arm-weight taper +
   * crisp zero-lag attack / steady-bow slur entry + subtle spiccato bite transient).
   */
  private spawnSampleVoice(
    ctx: AudioContext,
    midi: number,
    velocity: number,
    startAt: number,
    articulation: ViolinArticulation,
    bowDirection: BowDirection,
    stringIndex: ViolinStringIndex,
    vibratoDepth: number,
    durationSec: number | undefined,
    physics: ViolinBowPhysics,
    chordDensity: number,
    sampleMidi: number,
    buffer: AudioBuffer,
    spec: SampleSpec,
    isSlurContinuation = false,
    spicMatch: { sampleMidi: number; buffer: AudioBuffer } | null = null,
  ): ActiveViolinVoice {
    const sources: AudioScheduledSourceNode[] = [];
    const nodes: AudioNode[] = [];

    const registerNorm = clamp(
      (midi - VIOLIN_MIN_MIDI) / (VIOLIN_MAX_MIDI - VIOLIN_MIN_MIDI),
      0,
      1,
    );
    const pitchRatio = Math.pow(2, (midi - sampleMidi) / 12);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    setAudioParamValue(source.playbackRate, pitchRatio, startAt);

    // Slurred legato continuation enters mid-stroke (`slurOffsetSec`) where bow tone is steady
    const startOffsetSec =
      isSlurContinuation && (buffer.duration || 5.0) > spec.slurOffsetSec + 0.5
        ? spec.slurOffsetSec
        : 0;

    // Enable verified zero-crossing interior loop ONLY when a sustained note exceeds
    // the sample's steady body duration from `startOffsetSec`.
    const effectiveHoldSec = durationSec ?? 3.2;
    const sampleSecondsConsumed = startOffsetSec + effectiveHoldSec * pitchRatio;
    if (
      articulation !== 'spiccato' &&
      articulation !== 'staccato' &&
      sampleSecondsConsumed > Math.max(2.2, spec.loopEnd - 0.35)
    ) {
      source.loop = true;
      source.loopStart = spec.loopStart;
      source.loopEnd = spec.loopEnd;
    }

    // Subtle open-string vs stopped-finger vibrato polish: the real recordings carry natural
    // human vibrato; on long high-intensity cantabile notes we add a whisper of extra shimmer,
    // while open strings stay steady.
    if (
      vibratoDepth > 0.55 &&
      articulation === 'legato' &&
      (durationSec === undefined || durationSec >= 0.75) &&
      source.detune
    ) {
      const extraVibOsc = ctx.createOscillator();
      extraVibOsc.type = 'sine';
      setAudioParamValue(extraVibOsc.frequency, 5.5 + registerNorm * 0.4, startAt);
      const extraVibGain = ctx.createGain();
      setAudioParamValue(extraVibGain.gain, 0, startAt);
      setAudioParamValue(extraVibGain.gain, 0, startAt + 0.18);
      extraVibGain.gain.linearRampToValueAtTime?.(
        (vibratoDepth - 0.45) * 8.0,
        startAt + 0.45,
      );
      extraVibOsc.connect(extraVibGain);
      extraVibGain.connect(source.detune);
      sources.push(extraVibOsc);
      nodes.push(extraVibOsc, extraVibGain);
    }

    // Zero-resonance Butterworth lowpass warmth filter (Q = 0.55 <= 0.70, NO horn peak!)
    // paired with a gentle highshelf presence contour for clear solo violin projection.
    const warmthFilter = ctx.createBiquadFilter();
    warmthFilter.type = 'lowpass';
    const chordWarmth = chordDensity > 1 ? Math.max(0.82, 1 - 0.045 * (chordDensity - 1)) : 1.0;
    const ponticelloSheen = 1 + physics.contactZOffset * 1.25;
    const initialCutoff = clamp(
      (4200 + 10800 * Math.pow(velocity, 0.78) * physics.speedBrightnessFactor) *
        ponticelloSheen *
        chordWarmth,
      3600,
      15500,
    );
    setAudioParamValue(warmthFilter.frequency, initialCutoff, startAt);
    setAudioParamValue(warmthFilter.Q, 0.55, startAt);

    const presenceShelf = ctx.createBiquadFilter();
    presenceShelf.type = 'highshelf';
    setAudioParamValue(presenceShelf.frequency, 3600, startAt);
    setAudioParamValue(presenceShelf.Q, 0.7, startAt);
    const shelfGainDb = clamp(
      (velocity - 0.58) * 5.2 +
        physics.contactZOffset * 14 +
        (articulation === 'marcato' ? 1.4 : 0),
      -3.8,
      2.6,
    );
    setAudioParamValue(presenceShelf.gain, shelfGainDb, startAt);

    // On long down-bows (frog -> tip), gently warm the overtone spectrum toward the lighter tip;
    // on up-bows (tip -> frog), bloom slightly brighter toward the middle/frog.
    const envDur = clamp(durationSec ?? 1.4, 0.08, 8.0);
    if (envDur >= 0.35) {
      const endCutoff = clamp(
        initialCutoff * (bowDirection === 'down' ? clamp(physics.taperRatio + 0.16, 0.76, 0.96) : 1.08),
        3200,
        15800,
      );
      warmthFilter.frequency.linearRampToValueAtTime?.(endCutoff, startAt + envDur);
    }

    source.connect(warmthFilter);
    warmthFilter.connect(presenceShelf);
    sources.push(source);
    nodes.push(source, warmthFilter, presenceShelf);

    // Optional fast bow-scrub amplitude modulation for `tremolo`
    const modStageGain = ctx.createGain();
    setAudioParamValue(modStageGain.gain, 1.0, startAt);
    presenceShelf.connect(modStageGain);
    nodes.push(modStageGain);

    if (articulation === 'tremolo') {
      const tremOsc = ctx.createOscillator();
      tremOsc.type = 'sine';
      setAudioParamValue(tremOsc.frequency, 13.5, startAt);
      const tremGain = ctx.createGain();
      setAudioParamValue(tremGain.gain, 0.34, startAt);
      setAudioParamValue(modStageGain.gain, 0.8, startAt);
      tremOsc.connect(tremGain);
      tremGain.connect(modStageGain.gain);
      sources.push(tremOsc);
      nodes.push(tremOsc, tremGain);
    }

    // Physical bow-speed & frog<->tip arm-weight gain curve (`isSampleBacked = true` avoids double-attack!)
    const registerTrim = 1.06 - registerNorm * 0.16;
    const chordVoiceTrim = chordDensity > 1 ? 1 / Math.pow(chordDensity, 0.14) : 1.0;
    const rawPeakAmp = Math.pow(velocity, 1.12) * 0.94 * registerTrim * chordVoiceTrim;
    const gainCurve = buildBowGainCurve(rawPeakAmp, envDur, physics, articulation, 18, true);
    const effectivePeakAmp = rawPeakAmp * physics.speedLoudnessFactor;

    const outputGain = ctx.createGain();
    if (isSlurContinuation) {
      // Smooth 26ms bow-connection crossfade when entering mid-stroke on a slurred note
      const slurTarget = Math.max(0.0001, gainCurve[Math.min(3, gainCurve.length - 1)] ?? effectivePeakAmp);
      setAudioParamValue(outputGain.gain, 0.0001, startAt);
      outputGain.gain.linearRampToValueAtTime?.(slurTarget, startAt + 0.026);
      if (envDur > 0.05) {
        const tailVal = Math.max(0.0001, gainCurve[gainCurve.length - 1] ?? slurTarget);
        outputGain.gain.linearRampToValueAtTime?.(tailVal, startAt + envDur);
      }
    } else {
      scheduleGainCurvePoints(outputGain.gain, gainCurve, startAt, envDur);
    }
    modStageGain.connect(outputGain);
    nodes.push(outputGain);

    // Subtle real spiccato rosin-bite transient on `marcato` and brisk `detache`
    const wantTransientLayer =
      !isSlurContinuation &&
      spicMatch !== null &&
      (articulation === 'marcato' ||
        (articulation === 'detache' && durationSec !== undefined && durationSec <= 0.36));
    if (wantTransientLayer && spicMatch) {
      const transSrc = ctx.createBufferSource();
      transSrc.buffer = spicMatch.buffer;
      setAudioParamValue(
        transSrc.playbackRate,
        Math.pow(2, (midi - spicMatch.sampleMidi) / 12),
        startAt,
      );
      const transGain = ctx.createGain();
      const biteScale = articulation === 'marcato' ? 0.28 : 0.16;
      const bitePeak = Math.max(0.0001, effectivePeakAmp * biteScale);
      setAudioParamValue(transGain.gain, bitePeak, startAt);
      transGain.gain.linearRampToValueAtTime?.(0.0001, startAt + 0.085);
      transSrc.connect(transGain);
      transGain.connect(outputGain);
      sources.push(transSrc);
      nodes.push(transSrc, transGain);
    }

    // Stereo string panorama -> clean `sampleBusInput` (bypasses synthetic formants!)
    const targetBus = this.sampleBusInput ?? ctx.destination;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      const pan = clamp(
        (STRING_PAN_BY_INDEX[stringIndex] ?? 0) + (registerNorm - 0.5) * 0.1,
        -0.35,
        0.35,
      );
      setAudioParamValue(panner.pan, pan, startAt);
      outputGain.connect(panner);
      panner.connect(targetBus);
      nodes.push(panner);
    } else {
      outputGain.connect(targetBus);
    }

    for (let i = 0; i < sources.length; i++) {
      const src = sources[i];
      if (src === source && startOffsetSec > 0) {
        source.start(startAt, startOffsetSec);
      } else {
        src.start(startAt);
      }
    }

    const naturalSelfDecaySec =
      articulation === 'spiccato'
        ? 0.16
        : articulation === 'staccato' && durationSec !== undefined
          ? Math.min(durationSec * 0.78, 0.21)
          : null;

    const voice: ActiveViolinVoice = {
      id: this.nextVoiceId++,
      midi,
      kind: 'sample',
      articulation,
      startedAt: startAt,
      peakAmp: effectivePeakAmp,
      scheduledReleaseAt: null,
      releaseEndAudioTime: null,
      autoReleaseOnly: false,
      outputGain,
      sources,
      nodesToDisconnect: nodes,
      isReleasing: false,
      isDisposed: false,
      cleanupDeadlineMs: 0,
    };

    source.onended = () => {
      this.cleanupVoice(voice);
    };

    if (naturalSelfDecaySec !== null) {
      const stopTime = startAt + naturalSelfDecaySec;
      for (const src of sources) {
        try {
          src.stop(stopTime);
        } catch {
          // ignore
        }
      }
      voice.isReleasing = true;
      voice.autoReleaseOnly = true;
      voice.scheduledReleaseAt = stopTime;
      voice.releaseEndAudioTime = stopTime;
      const waitMs = Math.max(40, Math.ceil((stopTime - ctx.currentTime + 0.08) * 1000));
      this.scheduleVoiceCleanup(voice, nowPerfMs() + waitMs);
    } else {
      const maxHoldSec =
        durationSec !== undefined
          ? Math.max(durationSec + 0.65, 0.35)
          : MAX_SUSTAIN_SAFETY_SEC;
      const safetyEnd = startAt + maxHoldSec;
      voice.autoReleaseOnly = true;
      voice.scheduledReleaseAt = safetyEnd;
      const waitMs = Math.max(120, Math.ceil((safetyEnd - ctx.currentTime + 0.15) * 1000));
      this.scheduleVoiceCleanup(voice, nowPerfMs() + waitMs);
    }

    return voice;
  }

  /**
   * Tier 2: Silky, non-brassy procedural bowed/plucked fallback (used for `pizzicato`
   * and while MP3 buffers are still decoding on a cold connection), driven by the
   * exact same `ViolinBowPhysics` & `buildBowGainCurve` contour.
   */
  private spawnSynthVoice(
    ctx: AudioContext,
    midi: number,
    velocity: number,
    startAt: number,
    articulation: ViolinArticulation,
    bowDirection: BowDirection,
    stringIndex: ViolinStringIndex,
    vibratoDepth: number,
    durationSec: number | undefined,
    physics: ViolinBowPhysics,
    chordDensity: number,
  ): ActiveViolinVoice {
    const freq = midiToFreq(midi);
    const sources: AudioScheduledSourceNode[] = [];
    const nodes: AudioNode[] = [];

    const registerNorm = clamp(
      (midi - VIOLIN_MIN_MIDI) / (VIOLIN_MAX_MIDI - VIOLIN_MIN_MIDI),
      0,
      1,
    );
    const registerTrim = 1.06 - registerNorm * 0.24;
    const chordVoiceTrim = chordDensity > 1 ? 1 / Math.pow(chordDensity, 0.14) : 1.0;
    const rawPeakAmp = Math.pow(velocity, 1.18) * 0.32 * registerTrim * chordVoiceTrim;
    const effectivePeakAmp =
      articulation === 'pizzicato' ? rawPeakAmp : rawPeakAmp * physics.speedLoudnessFactor;

    const mainOsc = ctx.createOscillator();
    const isPizz = articulation === 'pizzicato';
    if (isPizz && this.pluckedPeriodicWave && typeof mainOsc.setPeriodicWave === 'function') {
      mainOsc.setPeriodicWave(this.pluckedPeriodicWave);
    } else if (!isPizz && this.bowedPeriodicWave && typeof mainOsc.setPeriodicWave === 'function') {
      mainOsc.setPeriodicWave(this.bowedPeriodicWave);
    } else {
      mainOsc.type = 'triangle';
    }
    setAudioParamValue(mainOsc.frequency, freq, startAt);

    const driftCents = isPizz ? 2.5 : bowDirection === 'down' ? 4.0 : -3.0;
    if (mainOsc.detune) {
      setAudioParamValue(mainOsc.detune, driftCents, startAt);
      mainOsc.detune.linearRampToValueAtTime?.(0, startAt + 0.024);
    }

    const bodyOsc = ctx.createOscillator();
    bodyOsc.type = 'triangle';
    setAudioParamValue(bodyOsc.frequency, freq, startAt);
    if (bodyOsc.detune) {
      setAudioParamValue(bodyOsc.detune, bowDirection === 'down' ? 2.6 : -2.6, startAt);
    }

    const mainOscGain = ctx.createGain();
    setAudioParamValue(mainOscGain.gain, 0.76, startAt);
    const bodyOscGain = ctx.createGain();
    setAudioParamValue(bodyOscGain.gain, isPizz ? 0.36 : 0.28, startAt);

    mainOsc.connect(mainOscGain);
    bodyOsc.connect(bodyOscGain);
    sources.push(mainOsc, bodyOsc);
    nodes.push(mainOsc, bodyOsc, mainOscGain, bodyOscGain);

    // Gentle lowpass (Q = 0.58 <= 0.65, zero upward brassy filter-sweep!)
    const voiceFilter = ctx.createBiquadFilter();
    voiceFilter.type = 'lowpass';
    const stringBright = STRING_BRIGHTNESS_BY_INDEX[stringIndex] ?? 5.2;
    const chordWarmth = chordDensity > 1 ? Math.max(0.78, 1 - 0.055 * (chordDensity - 1)) : 1.0;
    const targetCutoff = clamp(
      freq * stringBright * (0.48 + 0.62 * velocity) * physics.speedBrightnessFactor * chordWarmth,
      560,
      5600,
    );
    if (isPizz) {
      const pluckPeakCutoff = clamp(freq * 6.5 * (0.55 + 0.55 * velocity), 850, 5200);
      setAudioParamValue(voiceFilter.frequency, pluckPeakCutoff, startAt);
      voiceFilter.frequency.exponentialRampToValueAtTime?.(
        clamp(freq * 1.75, 360, 2300),
        startAt + 0.16,
      );
      setAudioParamValue(voiceFilter.Q, 0.62, startAt);
    } else {
      setAudioParamValue(voiceFilter.frequency, targetCutoff, startAt);
      setAudioParamValue(voiceFilter.Q, 0.58, startAt);
      const envDurForTone = clamp(durationSec ?? 1.2, 0.08, 8.0);
      if (envDurForTone >= 0.35 && bowDirection === 'down') {
        voiceFilter.frequency.linearRampToValueAtTime?.(
          clamp(targetCutoff * clamp(physics.taperRatio + 0.14, 0.7, 0.94), 520, 5400),
          startAt + envDurForTone,
        );
      }
    }

    mainOscGain.connect(voiceFilter);
    bodyOscGain.connect(voiceFilter);
    nodes.push(voiceFilter);

    if (!isPizz && this.rosinNoiseBuffer && typeof ctx.createBufferSource === 'function') {
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.rosinNoiseBuffer;
      noiseSrc.loop = true;

      const rosinBandpass = ctx.createBiquadFilter();
      rosinBandpass.type = 'bandpass';
      setAudioParamValue(rosinBandpass.frequency, clamp(freq * 2.2, 850, 2900), startAt);
      setAudioParamValue(rosinBandpass.Q, 1.5, startAt);

      const noiseGain = ctx.createGain();
      const polyRosinScale =
        (chordDensity > 1 ? 1 / Math.sqrt(chordDensity) : 1.0) * physics.speedLoudnessFactor;
      const chiffPeak = 0.011 * velocity * polyRosinScale;
      const airSustain = 0.0016 * velocity * polyRosinScale;

      setAudioParamValue(noiseGain.gain, 0.0001, startAt);
      noiseGain.gain.linearRampToValueAtTime?.(Math.max(0.0001, chiffPeak), startAt + 0.008);
      noiseGain.gain.exponentialRampToValueAtTime?.(
        Math.max(0.0001, airSustain),
        startAt + 0.04,
      );

      noiseSrc.connect(rosinBandpass);
      rosinBandpass.connect(noiseGain);
      noiseGain.connect(voiceFilter);
      sources.push(noiseSrc);
      nodes.push(noiseSrc, rosinBandpass, noiseGain);
    }

    const modStageGain = ctx.createGain();
    setAudioParamValue(modStageGain.gain, 1.0, startAt);
    voiceFilter.connect(modStageGain);
    nodes.push(modStageGain);

    const allowVibrato =
      !isPizz &&
      articulation !== 'staccato' &&
      articulation !== 'spiccato' &&
      vibratoDepth > 0.01 &&
      (durationSec === undefined || durationSec >= 0.2);

    if (allowVibrato) {
      const vibOsc = ctx.createOscillator();
      vibOsc.type = 'sine';
      setAudioParamValue(vibOsc.frequency, 5.35 + registerNorm * 0.5 + velocity * 0.2, startAt);

      const vibDelaySec = 0.105;
      const vibBloomSec = 0.21;
      const vibPitchGain = ctx.createGain();
      setAudioParamValue(vibPitchGain.gain, 0, startAt);
      setAudioParamValue(vibPitchGain.gain, 0, startAt + vibDelaySec);
      vibPitchGain.gain.linearRampToValueAtTime?.(
        vibratoDepth * 19.5,
        startAt + vibDelaySec + vibBloomSec,
      );

      const vibAmpGain = ctx.createGain();
      setAudioParamValue(vibAmpGain.gain, 0, startAt);
      setAudioParamValue(vibAmpGain.gain, 0, startAt + vibDelaySec);
      vibAmpGain.gain.linearRampToValueAtTime?.(
        vibratoDepth * 0.042,
        startAt + vibDelaySec + vibBloomSec,
      );

      vibOsc.connect(vibPitchGain);
      if (mainOsc.detune) vibPitchGain.connect(mainOsc.detune);
      if (bodyOsc.detune) vibPitchGain.connect(bodyOsc.detune);

      vibOsc.connect(vibAmpGain);
      vibAmpGain.connect(modStageGain.gain);

      sources.push(vibOsc);
      nodes.push(vibOsc, vibPitchGain, vibAmpGain);
    }

    if (articulation === 'tremolo') {
      const tremOsc = ctx.createOscillator();
      tremOsc.type = 'sine';
      setAudioParamValue(tremOsc.frequency, 13.5, startAt);

      const tremGain = ctx.createGain();
      setAudioParamValue(tremGain.gain, 0.35, startAt);
      setAudioParamValue(modStageGain.gain, 0.78, startAt);

      tremOsc.connect(tremGain);
      tremGain.connect(modStageGain.gain);
      sources.push(tremOsc);
      nodes.push(tremOsc, tremGain);
    }

    const envDur = isPizz
      ? 0.52 - stringIndex * 0.065
      : clamp(durationSec ?? 1.2, 0.08, 8.0);
    const gainCurve = buildBowGainCurve(rawPeakAmp, envDur, physics, articulation, 18);

    const outputGain = ctx.createGain();
    scheduleGainCurvePoints(outputGain.gain, gainCurve, startAt, envDur);
    modStageGain.connect(outputGain);
    nodes.push(outputGain);

    const targetBus = this.synthBodyInput ?? ctx.destination;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      const pan = clamp(
        (STRING_PAN_BY_INDEX[stringIndex] ?? 0) + (registerNorm - 0.5) * 0.1,
        -0.35,
        0.35,
      );
      setAudioParamValue(panner.pan, pan, startAt);
      outputGain.connect(panner);
      panner.connect(targetBus);
      nodes.push(panner);
    } else {
      outputGain.connect(targetBus);
    }

    for (const src of sources) {
      src.start(startAt);
    }

    const naturalSelfDecaySec = isPizz
      ? envDur + 0.04
      : articulation === 'spiccato'
        ? 0.155
        : null;

    const voice: ActiveViolinVoice = {
      id: this.nextVoiceId++,
      midi,
      kind: 'synth',
      articulation,
      startedAt: startAt,
      peakAmp: effectivePeakAmp,
      scheduledReleaseAt: null,
      releaseEndAudioTime: null,
      autoReleaseOnly: false,
      outputGain,
      sources,
      nodesToDisconnect: nodes,
      isReleasing: false,
      isDisposed: false,
      cleanupDeadlineMs: 0,
    };

    mainOsc.onended = () => {
      this.cleanupVoice(voice);
    };

    if (naturalSelfDecaySec !== null) {
      const stopTime = startAt + naturalSelfDecaySec;
      for (const src of sources) {
        try {
          src.stop(stopTime);
        } catch {
          // ignore
        }
      }
      voice.isReleasing = true;
      voice.autoReleaseOnly = true;
      voice.scheduledReleaseAt = stopTime;
      voice.releaseEndAudioTime = stopTime;
      const waitMs = Math.max(40, Math.ceil((stopTime - ctx.currentTime + 0.08) * 1000));
      this.scheduleVoiceCleanup(voice, nowPerfMs() + waitMs);
    } else {
      const maxHoldSec =
        durationSec !== undefined
          ? Math.max(durationSec + 0.65, 0.35)
          : MAX_SUSTAIN_SAFETY_SEC;
      const safetyEnd = startAt + maxHoldSec;
      voice.autoReleaseOnly = true;
      voice.scheduledReleaseAt = safetyEnd;
      const waitMs = Math.max(120, Math.ceil((safetyEnd - ctx.currentTime + 0.15) * 1000));
      this.scheduleVoiceCleanup(voice, nowPerfMs() + waitMs);
    }

    return voice;
  }

  private enforceVoiceCap(now: number): void {
    while (this.allVoices.size >= MAX_VOICES) {
      let victim: ActiveViolinVoice | null = null;

      for (const v of this.allVoices) {
        if (v.isReleasing && !v.autoReleaseOnly) {
          victim = v;
          break;
        }
      }

      if (!victim) {
        let oldestStart = Number.POSITIVE_INFINITY;
        for (const v of this.allVoices) {
          if (v.startedAt < oldestStart) {
            oldestStart = v.startedAt;
            victim = v;
          }
        }
      }

      if (!victim) break;
      this.removeVoiceFromMidiBucket(victim);

      if (victim.startedAt > now + 0.001) {
        this.cleanupVoice(victim);
      } else {
        this.releaseVoiceImmediate(victim, STEAL_RELEASE_SEC);
        this.allVoices.delete(victim);
      }
    }
  }

  private removeVoiceFromMidiBucket(voice: ActiveViolinVoice): void {
    const bucket = this.voicesByMidi.get(voice.midi);
    if (!bucket) return;
    const idx = bucket.indexOf(voice);
    if (idx >= 0) {
      bucket.splice(idx, 1);
      if (bucket.length === 0) {
        this.voicesByMidi.delete(voice.midi);
      }
    }
  }

  private releaseVoiceAt(voice: ActiveViolinVoice, releaseTime: number, fadeSec: number): void {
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
    voice.autoReleaseOnly = false;
    voice.scheduledReleaseAt = releaseTime;

    const effectiveRelease = Math.max(releaseTime, voice.startedAt + 0.036);
    const stopAt = effectiveRelease + fadeSec + 0.02;
    voice.releaseEndAudioTime = stopAt;
    const gainParam = voice.outputGain.gain;

    try {
      const withHold = gainParam as AudioParam & {
        cancelAndHoldAtTime?: (cancelTime: number) => AudioParam;
      };
      if (typeof withHold.cancelAndHoldAtTime === 'function') {
        withHold.cancelAndHoldAtTime(effectiveRelease);
      } else if (typeof gainParam.cancelScheduledValues === 'function') {
        gainParam.cancelScheduledValues(effectiveRelease);
      }
      if (typeof gainParam.setTargetAtTime === 'function') {
        gainParam.setTargetAtTime(0.0001, effectiveRelease, fadeSec / 3.5);
      } else if (typeof gainParam.linearRampToValueAtTime === 'function') {
        gainParam.linearRampToValueAtTime(0.0001, effectiveRelease + fadeSec);
      }
    } catch {
      // ignore
    }

    for (const src of voice.sources) {
      try {
        src.stop(stopAt);
      } catch {
        // ignore
      }
    }

    const waitMs = Math.max(40, Math.ceil((stopAt - now + 0.08) * 1000));
    this.scheduleVoiceCleanup(voice, nowPerfMs() + waitMs);
  }

  private releaseVoiceImmediate(voice: ActiveViolinVoice, fadeSec: number): void {
    if (voice.isDisposed || !this.ctx || this.ctx.state === 'closed') {
      this.cleanupVoice(voice);
      return;
    }

    voice.isReleasing = true;
    voice.autoReleaseOnly = false;
    voice.scheduledReleaseAt = null;
    this.removeVoiceFromMidiBucket(voice);

    const now = this.ctx.currentTime;
    try {
      fadeOutParam(voice.outputGain.gain, now, fadeSec, voice.peakAmp);
    } catch {
      // ignore
    }

    const stopAt = now + fadeSec + 0.01;
    voice.releaseEndAudioTime = stopAt;
    for (const src of voice.sources) {
      try {
        src.stop(stopAt);
      } catch {
        // ignore
      }
    }

    this.scheduleVoiceCleanup(voice, nowPerfMs() + Math.ceil((fadeSec + 0.07) * 1000));
  }

  private sweepCompletedReleases(nowAudioTime: number): void {
    for (const v of Array.from(this.allVoices)) {
      if (
        !v.isDisposed &&
        v.isReleasing &&
        v.releaseEndAudioTime !== null &&
        v.releaseEndAudioTime <= nowAudioTime
      ) {
        this.cleanupVoice(v);
      }
    }
  }

  private scheduleVoiceCleanup(voice: ActiveViolinVoice, deadlineMs: number): void {
    voice.cleanupDeadlineMs = deadlineMs;
    this.pendingCleanupVoices.add(voice);
    if (this.cleanupSweepTimer === null) {
      const timer = globalThis.setInterval(() => {
        const nowMs = nowPerfMs();
        for (const v of Array.from(this.pendingCleanupVoices)) {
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
      (timer as unknown as { unref?: () => void })?.unref?.();
      this.cleanupSweepTimer = timer;
    }
  }

  private clearCleanupSweepTimer(): void {
    if (this.cleanupSweepTimer !== null) {
      globalThis.clearInterval(this.cleanupSweepTimer);
      this.cleanupSweepTimer = null;
    }
  }

  private clearIdleSuspendTimer(): void {
    if (this.idleSuspendTimer !== null) {
      globalThis.clearTimeout(this.idleSuspendTimer);
      this.idleSuspendTimer = null;
    }
  }

  private scheduleIdleSuspend(delayMs = IDLE_SUSPEND_AFTER_STOP_MS): void {
    this.clearIdleSuspendTimer();
    const ctx = this.ctx;
    if (this.disposed || !ctx || ctx.state !== 'running') return;
    if (this.allVoices.size > 0 || this.pendingInteractiveNotes.size > 0) return;
    if (typeof ctx.suspend !== 'function') return;
    const timer = globalThis.setTimeout(() => {
      this.idleSuspendTimer = null;
      const curCtx = this.ctx;
      if (this.disposed || !curCtx || curCtx.state !== 'running') return;
      if (this.allVoices.size > 0 || this.pendingInteractiveNotes.size > 0) return;
      if (nowPerfMs() - this.lastClockReadMs < 1500) {
        this.scheduleIdleSuspend(1600);
        return;
      }
      if (typeof curCtx.suspend === 'function') {
        void curCtx.suspend().catch(() => {});
      }
    }, delayMs);
    (timer as unknown as { unref?: () => void })?.unref?.();
    this.idleSuspendTimer = timer;
  }

  private flushPendingInteractiveNotes(): void {
    if (this.pendingInteractiveNotes.size === 0) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const batch = Array.from(this.pendingInteractiveNotes.entries());
    this.pendingInteractiveNotes.clear();
    const nowMs = nowPerfMs();
    for (const [midi, req] of batch) {
      if (nowMs - req.queuedAtMs > PENDING_INTERACTIVE_MAX_AGE_MS) continue;
      this.noteOn(midi, req.velocity, undefined, req.options);
      if (req.released) {
        this.noteOff(midi, ctx.currentTime + 0.08);
      }
    }
  }

  private cleanupVoice(voice: ActiveViolinVoice): void {
    if (voice.isDisposed) return;
    voice.isDisposed = true;
    voice.cleanupDeadlineMs = 0;

    this.pendingCleanupVoices.delete(voice);
    if (this.pendingCleanupVoices.size === 0 && this.cleanupSweepTimer !== null) {
      this.clearCleanupSweepTimer();
    }

    this.allVoices.delete(voice);
    this.removeVoiceFromMidiBucket(voice);

    for (const src of voice.sources) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    for (const node of voice.nodesToDisconnect) {
      try {
        node.disconnect();
      } catch {
        // already disconnected
      }
    }
    if (this.allVoices.size === 0) {
      this.scheduleIdleSuspend(IDLE_SUSPEND_AFTER_TAIL_MS);
    }
  }

  private kickWebKitClock(ctx: AudioContext): void {
    try {
      if (
        typeof ctx.createBuffer !== 'function' ||
        typeof ctx.createBufferSource !== 'function'
      ) {
        return;
      }
      const buf = ctx.createBuffer(1, 1, ctx.sampleRate || 48000);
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
      // Safe to ignore in restricted states
    }
  }

  private observeHardwareClock(ctx: AudioContext): void {
    if (ctx.state !== 'running') {
      this.lastObservedAudioTime = -1;
      this.lastObservedAdvanceMs = 0;
      this.resetSmoothedLatency();
      return;
    }
    const nowMs = nowPerfMs();
    const t = ctx.currentTime;
    if (this.lastObservedAudioTime < 0 || t > this.lastObservedAudioTime + 1e-4) {
      this.lastObservedAudioTime = t;
      this.lastObservedAdvanceMs = nowMs;
    } else if (t < this.lastObservedAudioTime - 0.1) {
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
    return nowPerfMs() - this.lastObservedAdvanceMs >= 1000;
  }

  private resetSmoothedLatency(): void {
    this.smoothedLatencySec = 0;
    this.smoothedLatencyInitialized = false;
    this.lastLatencySampleMs = 0;
    this.lastSmoothPerfMs = 0;
  }

  private measureRawOutputLatency(ctx: AudioContext): number {
    if (!ctx || ctx.state === 'closed') return 0;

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
          const ageMs = nowPerfMs() - performanceTime;
          if (ageMs >= 0 && ageMs <= 250) {
            const heardContextTime = contextTime + ageMs / 1000;
            const implied = ctx.currentTime - heardContextTime;
            if (Number.isFinite(implied) && implied >= 0 && implied <= 2.0) {
              return implied;
            }
          }
        }
      } catch {
        // Fall back to latency properties
      }
    }

    const base = Number.isFinite(ctx.baseLatency) ? ctx.baseLatency : 0;
    const output = Number.isFinite(ctx.outputLatency) ? ctx.outputLatency : 0;
    return Math.max(0, base + output);
  }
}

export const violinAudio = new ViolinAudioEngine();
