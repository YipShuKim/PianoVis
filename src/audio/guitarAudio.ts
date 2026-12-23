import type { AudioClockSource } from '../engine/playbackEngine';
import {
  DEFAULT_GUITAR_SETTINGS,
  type GuitarFinger,
  type GuitarNotePlan,
  type GuitarStringIndex,
  type GuitarTechnique,
  type RightHandFinger,
} from '../types/guitar';
import {
  computeGuitarPluckPhysics,
  samplePluckEnvelope,
  type GuitarPluckPhysics,
} from '../utils/guitarPluckPhysics';
import { midiToFreq } from '../utils/musicTheory';

export const GUITAR_MIN_MIDI = 40;
export const GUITAR_MAX_MIDI = 88;
export const GUITAR_OPEN_STRINGS: readonly number[] = [40, 45, 50, 55, 59, 64];

/**
 * 18 real solo classical nylon-string guitar recordings spanning E2 (40) to As5 (82)
 * at 2–3 semitone intervals. Every standard 19-fret pitch (40..83) shifts by at most
 * ±1 semitone (84 shifts +2; extended frets 85..88 shift +3..+6 from As5).
 */
export const GUITAR_SAMPLE_NOTES = [
  'E2',
  'Fs2',
  'A2',
  'B2',
  'D3',
  'E3',
  'G3',
  'A3',
  'B3',
  'Cs4',
  'E4',
  'Fs4',
  'A4',
  'B4',
  'Cs5',
  'E5',
  'G5',
  'As5',
] as const;

export type GuitarSampleNoteName = (typeof GUITAR_SAMPLE_NOTES)[number];

export const GUITAR_MAX_VOICES = 28;
const MAX_VOICES = GUITAR_MAX_VOICES;
const HALL_IR_SECONDS = 1.65;
const SAME_STRING_CROSSFADE_SEC = 0.02;
const STEAL_RELEASE_SEC = 0.018;
const STOP_ALL_RELEASE_SEC = 0.022;
const BACK_TAIL_RELEASE_SEC = 1.45;
const LATENCY_MAX_CLAMP_SEC = 0.25;
const LATENCY_PROBE_INTERVAL_MS = 50;
const LATENCY_SMOOTH_TAU_SEC = 0.6;
const VOICE_CLEANUP_SWEEP_MS = 160;
const IDLE_SUSPEND_AFTER_STOP_MS = 2300;
const IDLE_SUSPEND_AFTER_TAIL_MS = 2600;
const PENDING_INTERACTIVE_MAX_AGE_MS = 650;
const MAX_SUSTAIN_SAFETY_SEC = 10.0;
const CHORD_CONCURRENCY_WINDOW_SEC = 0.14;
const SAMPLE_FETCH_CONCURRENCY = 6;
const CORE_SAMPLE_READY_COUNT = 8;
const MAX_SAMPLE_PITCH_SHIFT_SEMITONES = 6;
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

const GUITAR_SAMPLE_BASE_URL = `${ENV_BASE_URL}audio/guitar/`;

/**
 * Progressive middle-out load order so core open strings and mid-register notes
 * decode first, followed immediately by deep bass and upper-position trebles.
 */
const SAMPLE_LOAD_PRIORITY: readonly GuitarSampleNoteName[] = [
  'E4',
  'B3',
  'G3',
  'D3',
  'A2',
  'E2',
  'A3',
  'Fs4',
  'A4',
  'B4',
  'Cs4',
  'E3',
  'B2',
  'Fs2',
  'Cs5',
  'E5',
  'G5',
  'As5',
];

export const GUITAR_SAMPLE_URLS: readonly string[] = SAMPLE_LOAD_PRIORITY.map(
  (note) => `${GUITAR_SAMPLE_BASE_URL}${note}.mp3`,
);

interface GuitarSampleSpec {
  midi: number;
}

const GUITAR_SAMPLE_SPECS: Readonly<Record<GuitarSampleNoteName, GuitarSampleSpec>> = {
  E2: { midi: 40 },
  Fs2: { midi: 42 },
  A2: { midi: 45 },
  B2: { midi: 47 },
  D3: { midi: 50 },
  E3: { midi: 52 },
  G3: { midi: 55 },
  A3: { midi: 57 },
  B3: { midi: 59 },
  Cs4: { midi: 61 },
  E4: { midi: 64 },
  Fs4: { midi: 66 },
  A4: { midi: 69 },
  B4: { midi: 71 },
  Cs5: { midi: 73 },
  E5: { midi: 76 },
  G5: { midi: 79 },
  As5: { midi: 82 },
};

/**
 * Subtle classical guitar spruce/air body contour applied ONLY to the Karplus-Strong
 * fallback synth before MP3 samples finish decoding. Real recorded samples bypass this
 * chain completely via `sampleBusInput` so authentic guitar wood resonance is never doubled.
 */
const SYNTH_FALLBACK_BODY_FORMANTS: readonly {
  freq: number;
  Q: number;
  gainDb: number;
}[] = [
  { freq: 98, Q: 2.2, gainDb: 3.2 },
  { freq: 196, Q: 2.5, gainDb: 2.8 },
  { freq: 390, Q: 1.9, gainDb: 1.6 },
  { freq: 1650, Q: 1.6, gainDb: -2.4 },
];

/** Gentle classical stereo image from wound bass (left) to plain trebles (right). */
const STRING_PAN_BY_INDEX: readonly number[] = [-0.2, -0.12, -0.04, 0.04, 0.12, 0.2];

const STRING_NAMES: readonly ('E6' | 'A5' | 'D4' | 'G3' | 'B2' | 'e1')[] = [
  'E6',
  'A5',
  'D4',
  'G3',
  'B2',
  'e1',
];

const STRING_NUMBERS: readonly (6 | 5 | 4 | 3 | 2 | 1)[] = [6, 5, 4, 3, 2, 1];

export interface GuitarNoteOnOptions {
  stringIndex?: GuitarStringIndex;
  fret?: number;
  finger?: GuitarFinger;
  rightHandFinger?: RightHandFinger;
  technique?: GuitarTechnique;
  durationSec?: number;
  durationBeats?: number;
  bpm?: number;
  tempoScale?: number;
  chordSize?: number;
  /** Roll/strum offset in ms applied on the hardware clock unless `rollOffsetApplied` is true. */
  chordRollOffsetMs?: number;
  /** Set true if caller already added `chordRollOffsetMs` to the `when` argument. */
  rollOffsetApplied?: boolean;
  strumDirection?: 'down' | 'up';
  vibratoDepth?: number;
  /** Optional full note plan for direct physics coupling. */
  plan?: GuitarNotePlan;
  /** Force clean damping on `noteOff` (e.g. staccato, muted note, or manual key release). */
  dampOnRelease?: boolean;
}

interface ActiveGuitarVoice {
  id: number;
  midi: number;
  stringIndex: GuitarStringIndex;
  kind: 'sample' | 'synth';
  technique: GuitarTechnique;
  physics: GuitarPluckPhysics;
  dampOnRelease: boolean;
  startedAt: number;
  peakAmp: number;
  scheduledReleaseAt: number | null;
  releaseEndAudioTime: number | null;
  autoReleaseOnly: boolean;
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
  if (velocity === undefined || !Number.isFinite(velocity)) return 0.76;
  const scaled = velocity > 1 ? velocity / 127 : velocity;
  return clamp(scaled, 0.04, 1);
}

function inferDefaultStringIndex(midi: number): GuitarStringIndex {
  if (midi < GUITAR_OPEN_STRINGS[1]) return 0;
  if (midi < GUITAR_OPEN_STRINGS[2]) return 1;
  if (midi < GUITAR_OPEN_STRINGS[3]) return 2;
  if (midi < GUITAR_OPEN_STRINGS[4]) return 3;
  if (midi < GUITAR_OPEN_STRINGS[5]) return 4;
  return 5;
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

/**
 * Schedules a piecewise-linear gain envelope without `setValueCurveAtTime` so
 * Safari/WebKit never throws on early `noteOff` or same-string re-pluck crossfades.
 */
function scheduleLinearPoints(
  gainParam: AudioParam,
  points: readonly { offsetSec: number; value: number }[],
  startAt: number,
): void {
  if (points.length === 0) return;
  setAudioParamValue(gainParam, points[0].value, startAt + points[0].offsetSec);
  if (points.length === 1 || typeof gainParam.linearRampToValueAtTime !== 'function') {
    return;
  }
  for (let i = 1; i < points.length; i++) {
    gainParam.linearRampToValueAtTime(points[i].value, startAt + points[i].offsetSec);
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
    // Autoplay may remain suspended until the next user gesture.
  } finally {
    if (timer !== undefined) {
      globalThis.clearTimeout(timer);
    }
  }
}

/**
 * Scans the opening 45 ms of a decoded MP3 buffer so any LAME encoder padding
 * is skipped automatically across all browsers while preserving ~3.5 ms of natural
 * pluck transient before the attack peak.
 */
function measureAttackOffsetSec(buffer: AudioBuffer): number {
  if (!buffer || typeof buffer.getChannelData !== 'function' || buffer.numberOfChannels <= 0) {
    return 0;
  }
  const sr = buffer.sampleRate || 44100;
  const ch = buffer.getChannelData(0);
  const scanLen = Math.min(ch.length, Math.floor(sr * 0.045));
  if (scanLen < 64) return 0;

  let peak = 0;
  const peakScanLen = Math.min(ch.length, Math.floor(sr * 0.12));
  for (let i = 0; i < peakScanLen; i++) {
    const a = Math.abs(ch[i]);
    if (a > peak) peak = a;
  }
  if (peak < 1e-4) return 0;

  const threshold = Math.max(0.004, peak * 0.025);
  let onsetIdx = 0;
  for (let i = 0; i < scanLen; i++) {
    if (Math.abs(ch[i]) >= threshold) {
      onsetIdx = i;
      break;
    }
  }
  const preOnsetSamples = Math.floor(sr * 0.0035);
  const trimSamples = onsetIdx - preOnsetSamples;
  if (trimSamples <= Math.floor(sr * 0.0015)) return 0;
  return clamp(trimSamples / sr, 0, 0.032);
}

/**
 * Synthesizes an intimate wooden recital-room / warm concert-hall stereo impulse
 * response suited to solo nylon-string classical guitar (clear attack, lush air tail).
 */
function createGuitarHallImpulseResponse(ctx: AudioContext): AudioBuffer | null {
  if (typeof ctx.createBuffer !== 'function') return null;
  const sampleRate = ctx.sampleRate || 48000;
  const length = Math.max(512, Math.floor(sampleRate * HALL_IR_SECONDS));
  const buffer = ctx.createBuffer(2, length, sampleRate);

  const earlyTaps: readonly { timeMs: number; gain: number; pan: number }[] = [
    { timeMs: 7, gain: 0.44, pan: -0.34 },
    { timeMs: 13, gain: 0.37, pan: 0.38 },
    { timeMs: 19, gain: 0.31, pan: -0.2 },
    { timeMs: 28, gain: 0.25, pan: 0.3 },
    { timeMs: 39, gain: 0.19, pan: -0.46 },
    { timeMs: 52, gain: 0.15, pan: 0.44 },
    { timeMs: 68, gain: 0.11, pan: -0.14 },
  ];

  let seed = 0x51a7c38f;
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
    const preDelaySamples = Math.floor(sampleRate * 0.01);
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const onset = i < preDelaySamples ? i / Math.max(1, preDelaySamples) : 1;
      const env = onset * Math.pow(1 - t, 3.15);
      const cutoffAlpha = 0.34 * (1 - t * 0.78) + 0.045;
      const white = nextRand();
      lpState += cutoffAlpha * (white - lpState);
      data[i] += lpState * env * 0.28;
    }

    let energy = 0;
    for (let i = 0; i < length; i++) {
      energy += data[i] * data[i];
    }
    if (energy > 0) {
      const normScale = 0.82 / Math.sqrt(energy);
      for (let i = 0; i < length; i++) {
        data[i] *= normScale;
      }
    }
  }

  return buffer;
}

/**
 * Generates a warm Karplus-Strong plucked-string AudioBuffer used ONLY as a subtle
 * fallback while real solo guitar MP3 samples are still decoding on a cold connection.
 */
function createKarplusStrongBuffer(
  ctx: AudioContext,
  freqHz: number,
  durationSec: number,
  physics: GuitarPluckPhysics,
  seedInit: number,
): AudioBuffer | null {
  if (typeof ctx.createBuffer !== 'function') return null;
  const sr = ctx.sampleRate || 48000;
  const safeFreq = clamp(freqHz, 65, 2200);
  const length = Math.max(512, Math.floor(sr * clamp(durationSec, 0.35, 3.6)));
  const buffer = ctx.createBuffer(1, length, sr);
  const out = buffer.getChannelData(0);

  const periodFloat = sr / safeFreq;
  const delayLen = Math.max(4, Math.round(periodFloat));
  const ring = new Float32Array(delayLen);

  // Initial pluck burst shaped by pluck position comb filter (sul tasto vs sul ponticello)
  const combOffset = Math.max(1, Math.min(delayLen - 1, Math.round(delayLen * clamp(physics.pluckPositionNorm * 0.45, 0.06, 0.45))));
  let seed = (seedInit >>> 0) || 0x2f81a4cd;
  const rawNoise = new Float32Array(delayLen);
  for (let i = 0; i < delayLen; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    rawNoise[i] = (seed / 0xffffffff) * 2 - 1;
  }
  let mean = 0;
  for (let i = 0; i < delayLen; i++) {
    const combed = rawNoise[i] - 0.88 * rawNoise[(i + combOffset) % delayLen];
    ring[i] = combed;
    mean += combed;
  }
  mean /= delayLen;
  for (let i = 0; i < delayLen; i++) {
    ring[i] -= mean;
  }

  // Compute damping coefficient so fundamental matches `physics.decayTimeSec`
  const decayPerPeriod = Math.exp(-1 / Math.max(1, safeFreq * Math.max(0.25, physics.decayTimeSec)));
  const damping = clamp(decayPerPeriod, 0.96, 0.9992);
  const brightBlend = clamp((physics.brightnessHz - 1050) / 8150, 0.15, 0.65);

  let idx = 0;
  let prev = ring[delayLen - 1];
  const fadeOutSamples = Math.min(length, Math.floor(sr * 0.08));
  for (let i = 0; i < length; i++) {
    const cur = ring[idx];
    // Mildly asymmetric averaging softens harsh steel buzz toward nylon warmth
    const filtered = damping * ((0.5 + brightBlend * 0.15) * cur + (0.5 - brightBlend * 0.15) * prev);
    prev = cur;
    ring[idx] = filtered;
    let sample = cur * 0.52;
    if (i >= length - fadeOutSamples) {
      sample *= (length - 1 - i) / Math.max(1, fadeOutSamples);
    }
    out[i] = sample;
    idx = (idx + 1) % delayLen;
  }

  return buffer;
}

function computeDryGainForMix(mix: number): number {
  return 1 - clamp(mix, 0, 1) * 0.34;
}

function computeWetGainForMix(mix: number): number {
  return clamp(mix, 0, 1) * 0.78;
}

function buildPlanForPhysics(
  midi: number,
  velocity: number,
  stringIndex: GuitarStringIndex,
  options?: GuitarNoteOnOptions,
): { plan: GuitarNotePlan; bpm: number; tempoScale: number; durationSec: number } {
  const bpm = clamp(options?.bpm ?? 100, 24, 320);
  const tempoScale = clamp(options?.tempoScale ?? 1, 0.25, 2.0);
  const effectiveBpm = Math.max(18, bpm * tempoScale);
  const durationBeats =
    options?.durationBeats !== undefined && Number.isFinite(options.durationBeats) && options.durationBeats > 0
      ? options.durationBeats
      : options?.durationSec !== undefined && Number.isFinite(options.durationSec) && options.durationSec > 0
        ? (options.durationSec * effectiveBpm) / 60
        : 1.0;
  const durationSec =
    options?.durationSec !== undefined && Number.isFinite(options.durationSec) && options.durationSec > 0
      ? options.durationSec
      : (durationBeats * 60) / effectiveBpm;

  if (options?.plan) {
    return {
      plan: options.plan,
      bpm,
      tempoScale,
      durationSec,
    };
  }

  const openMidi = GUITAR_OPEN_STRINGS[stringIndex];
  const inferredFret = clamp(Math.round(midi - openMidi), 0, 24);
  const fret = options?.fret !== undefined ? clamp(Math.round(options.fret), 0, 24) : inferredFret;
  const technique: GuitarTechnique = options?.technique ?? 'free-stroke';
  const rightHandFinger: RightHandFinger =
    options?.rightHandFinger ??
    (technique === 'strum'
      ? options?.strumDirection === 'up'
        ? 'strum-up'
        : 'strum-down'
      : stringIndex <= 2
        ? 'p'
        : stringIndex === 3
          ? 'i'
          : stringIndex === 4
            ? 'm'
            : 'a');

  return {
    plan: {
      noteId: `live-${midi}-${stringIndex}`,
      midi,
      startBeat: 0,
      durationBeats,
      velocity,
      stringIndex,
      stringName: STRING_NAMES[stringIndex],
      stringNumber: STRING_NUMBERS[stringIndex],
      fret,
      finger: options?.finger ?? (fret === 0 ? 0 : 1),
      rightHandFinger,
      position: fret <= 1 ? 1 : clamp(fret, 1, 20),
      technique,
      chordSize: options?.chordSize,
      chordRollOffsetMs: options?.chordRollOffsetMs,
      strumDirection: options?.strumDirection,
      vibratoDepth: options?.vibratoDepth,
    },
    bpm,
    tempoScale,
    durationSec,
  };
}

/**
 * Dual-tier self-hosted acoustic classical guitar Web Audio engine coupled to
 * `computeGuitarPluckPhysics` and `samplePluckEnvelope`:
 * - Tier 1 (Primary): 18 real recorded solo nylon-string guitar multi-samples
 *   (`/audio/guitar/E2..As5.mp3`, max shift <= ±1 semitone across 40..83) routed
 *   directly through a flat Butterworth velocity-brightness low-pass (`Q <= 0.65`)
 *   into `sampleBusInput`, completely bypassing synthetic resonant body formants.
 * - Tier 2 (Cold fallback only): Karplus-Strong waveguide plucked-string buffer
 *   used only before real MP3 samples finish decoding.
 */
export class GuitarAudioEngine implements AudioClockSource {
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

  private readonly sampleBuffers = new Map<number, AudioBuffer>();
  private readonly sampleAttackOffsets = new Map<number, number>();
  private readonly loadedSampleMidis: number[] = [];
  private readonly nearestSampleMidi = new Int16Array(128).fill(-1);
  private sampleLoadPromise: Promise<boolean> | null = null;
  private coreSamplesReadyPromise: Promise<boolean> | null = null;
  private resolveCoreSamplesReady: ((ok: boolean) => void) | null = null;
  private readonly sampleAbortControllers = new Set<AbortController>();

  private masterVolume = DEFAULT_GUITAR_SETTINGS.volume;
  private reverbMix = DEFAULT_GUITAR_SETTINGS.reverbMix;
  private stopMuted = false;
  private disposed = false;
  private nextVoiceId = 1;

  private readonly voicesByMidi = new Map<number, ActiveGuitarVoice[]>();
  private readonly voicesByString = new Map<GuitarStringIndex, ActiveGuitarVoice[]>();
  private readonly allVoices = new Set<ActiveGuitarVoice>();
  private readonly pendingCleanupVoices = new Set<ActiveGuitarVoice>();
  private cleanupSweepTimer: ReturnType<typeof globalThis.setInterval> | null = null;
  private idleSuspendTimer: ReturnType<typeof globalThis.setTimeout> | null = null;
  private lastClockReadMs = 0;
  private readonly pendingInteractiveNotes = new Map<
    string,
    { midi: number; velocity: number; options?: GuitarNoteOnOptions; released: boolean; queuedAtMs: number }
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

  getAudioTimeSec(): number {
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

  getSharedAudioContext(): AudioContext | null {
    return this.getAudioContext();
  }

  getMasterLimiterInput(): AudioNode | null {
    if (!this.ctx || this.ctx.state === 'closed') return null;
    return this.masterLimiter ?? this.masterGain ?? this.ctx.destination;
  }

  getSharedDestination(): AudioNode | null {
    return this.getMasterLimiterInput();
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

  /** Returns the number of currently decoded real guitar sample buffers (0..18). */
  getLoadedSampleCount(): number {
    return this.sampleBuffers.size;
  }

  /** Injects a pre-built AudioBuffer for a sample note/MIDI (used by headless unit tests). */
  registerSampleBuffer(noteOrMidi: GuitarSampleNoteName | number, buffer: AudioBuffer): void {
    const midi =
      typeof noteOrMidi === 'number'
        ? Math.round(noteOrMidi)
        : GUITAR_SAMPLE_SPECS[noteOrMidi].midi;
    if (!this.sampleBuffers.has(midi)) {
      this.loadedSampleMidis.push(midi);
      this.loadedSampleMidis.sort((a, b) => a - b);
    }
    this.sampleBuffers.set(midi, buffer);
    this.sampleAttackOffsets.set(midi, measureAttackOffsetSec(buffer));
    this.rebuildNearestSampleTable();
    if (this.sampleBuffers.size >= CORE_SAMPLE_READY_COUNT && this.resolveCoreSamplesReady) {
      const resolve = this.resolveCoreSamplesReady;
      this.resolveCoreSamplesReady = null;
      resolve(true);
    }
  }

  /** Preloads and decodes all 18 self-hosted solo classical guitar MP3 samples. */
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
        await this.fetchAndDecodeGuitarSample(targetCtx, noteName);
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

    return this.sampleLoadPromise;
  }

  preloadSamples(): Promise<boolean> {
    return this.loadSamples();
  }

  /**
   * Waits up to `timeoutMs` for core recorded guitar samples to finish decoding so
   * playback begins directly with authentic solo classical guitar recordings.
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

  private async fetchAndDecodeGuitarSample(
    targetCtx: AudioContext,
    noteName: GuitarSampleNoteName,
  ): Promise<void> {
    const spec = GUITAR_SAMPLE_SPECS[noteName];
    if (this.sampleBuffers.has(spec.midi)) return;

    const url = `${GUITAR_SAMPLE_BASE_URL}${noteName}.mp3`;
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
      if (!response || !response.ok) return;

      const arrayBuf = await response.arrayBuffer();
      if (this.disposed || this.ctx !== targetCtx || targetCtx.state === 'closed') {
        return;
      }

      const decoded = await targetCtx.decodeAudioData(arrayBuf);
      if (this.disposed || this.ctx !== targetCtx) return;

      this.registerSampleBuffer(noteName, decoded);
    } catch {
      // Gracefully fall back to Karplus-Strong pluck synth in headless/offline mode
    } finally {
      globalThis.clearTimeout(timeoutId);
      this.sampleAbortControllers.delete(controller);
    }
  }

  private rebuildNearestSampleTable(): void {
    const midis = this.loadedSampleMidis;
    if (midis.length === 0) {
      this.nearestSampleMidi.fill(-1);
      return;
    }
    for (let m = 0; m < 128; m++) {
      let bestMidi = midis[0];
      let bestDist = Math.abs(m - bestMidi);
      for (let i = 1; i < midis.length; i++) {
        const cand = midis[i];
        const dist = Math.abs(m - cand);
        // On equal distance, prefer pitching down slightly from the higher sample for fuller nylon body.
        if (dist < bestDist || (dist === bestDist && cand > bestMidi)) {
          bestDist = dist;
          bestMidi = cand;
        }
      }
      this.nearestSampleMidi[m] =
        bestDist <= MAX_SAMPLE_PITCH_SHIFT_SEMITONES ? bestMidi : -1;
    }
  }

  private findNearestSample(
    midi: number,
  ): { sampleMidi: number; buffer: AudioBuffer; attackOffsetSec: number } | null {
    if (midi < 0 || midi >= 128) return null;
    const sampleMidi = this.nearestSampleMidi[midi];
    if (sampleMidi < 0) return null;
    const buffer = this.sampleBuffers.get(sampleMidi);
    if (!buffer) return null;
    return {
      sampleMidi,
      buffer,
      attackOffsetSec: this.sampleAttackOffsets.get(sampleMidi) ?? 0,
    };
  }

  /**
   * Unlocks and resumes the Web Audio graph (desktop + iOS/iPadOS gesture unlock &
   * interrupted-context recovery) and warms the 18 real guitar MP3 samples.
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

  /** Recovers the foreground AudioContext after tab switch, lock screen, or iOS interruption. */
  async recoverAfterBackground(_opts?: { fromGesture?: boolean }): Promise<boolean> {
    if (this.disposed) return false;
    await this.ensureReady();
    return this.isRunning();
  }

  /**
   * Triggers or schedules a guitar pluck on the hardware clock.
   * Automatically crossfade-damps any prior still-ringing voice on the same `stringIndex`
   * (`20 ms`) while allowing all other 5 strings to continue ringing freely.
   */
  noteOn(
    midi: number,
    velocity = 0.78,
    when?: number,
    options?: GuitarNoteOnOptions,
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
    const clampedMidi = clamp(Math.round(midi), GUITAR_MIN_MIDI - 12, GUITAR_MAX_MIDI + 12);
    const stringIndex: GuitarStringIndex =
      options?.plan?.stringIndex ??
      options?.stringIndex ??
      inferDefaultStringIndex(clampedMidi);
    if (ctx.state !== 'running') {
      if (when !== undefined) {
        return;
      }
      this.kickWebKitClock(ctx);
      const resumeP = resumeContextBounded(ctx);
      if ((ctx.state as string) !== 'running') {
        const pKey = `${clampedMidi}:${stringIndex}`;
        this.pendingInteractiveNotes.set(pKey, {
          midi: clampedMidi,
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
    const vel = normalizeVelocity(velocity);

    const { plan, bpm, tempoScale, durationSec } = buildPlanForPhysics(
      clampedMidi,
      vel,
      stringIndex,
      options,
    );
    const physics = computeGuitarPluckPhysics(plan, bpm, tempoScale);

    // Apply hardware-clock chord roll / strum delay unless caller already shifted `when`.
    const explicitRollMs =
      options?.rollOffsetApplied === true
        ? 0
        : options?.chordRollOffsetMs !== undefined
          ? options.chordRollOffsetMs
          : options?.plan !== undefined
            ? 0
            : physics.chordRollOffsetMs;
    const rollDelaySec = clamp(explicitRollMs, 0, 80) / 1000;
    const baseStartAt =
      when !== undefined && Number.isFinite(when) ? Math.max(now, when) : now;
    const startAt = baseStartAt + rollDelaySec;

    this.ensureBusOpen(now);

    // Same-string monophonic re-pluck crossfade (20 ms): damp any ringing voice on the
    // EXACT same physical string while leaving the other 5 strings completely free to ring!
    const stringBucket = this.voicesByString.get(stringIndex);
    if (stringBucket && stringBucket.length > 0) {
      for (let i = stringBucket.length - 1; i >= 0; i--) {
        const prev = stringBucket[i];
        if (prev.isDisposed) {
          stringBucket.splice(i, 1);
          continue;
        }
        const alreadyEndingInTime =
          prev.isReleasing &&
          ((prev.releaseEndAudioTime !== null && prev.releaseEndAudioTime <= startAt + 0.03) ||
            (prev.releaseEndAudioTime === null &&
              prev.scheduledReleaseAt !== null &&
              prev.scheduledReleaseAt <= startAt + 0.025));
        if (!alreadyEndingInTime && prev.startedAt <= startAt + 1e-4) {
          stringBucket.splice(i, 1);
          this.removeVoiceFromMidiBucket(prev);
          const dampAt = Math.max(now, startAt - 0.008);
          this.releaseVoiceAt(prev, dampAt, SAME_STRING_CROSSFADE_SEC);
        }
      }
      if (stringBucket.length === 0) {
        this.voicesByString.delete(stringIndex);
      }
    }

    this.sweepCompletedReleases(now);
    this.enforceVoiceCap(now);

    const concurrentCount = this.countOverlappingVoicesAt(startAt);
    const effectiveChordDensity = clamp(
      Math.max(plan.chordSize ?? options?.chordSize ?? 1, concurrentCount + 1),
      1,
      6,
    );
    this.schedulePolyphonicHeadroom(effectiveChordDensity, startAt);

    const sampleMatch = this.findNearestSample(clampedMidi);
    const dampOnRelease = Boolean(options?.dampOnRelease);

    const voice = sampleMatch
      ? this.spawnSampleVoice(
          ctx,
          clampedMidi,
          vel,
          startAt,
          stringIndex,
          plan.technique,
          durationSec,
          physics,
          effectiveChordDensity,
          sampleMatch.sampleMidi,
          sampleMatch.buffer,
          sampleMatch.attackOffsetSec,
          dampOnRelease,
        )
      : this.spawnKarplusFallbackVoice(
          ctx,
          clampedMidi,
          vel,
          startAt,
          stringIndex,
          plan.technique,
          durationSec,
          physics,
          effectiveChordDensity,
          dampOnRelease,
        );

    let midiList = this.voicesByMidi.get(clampedMidi);
    if (!midiList) {
      midiList = [];
      this.voicesByMidi.set(clampedMidi, midiList);
    }
    midiList.push(voice);

    let strList = this.voicesByString.get(stringIndex);
    if (!strList) {
      strList = [];
      this.voicesByString.set(stringIndex, strList);
    }
    strList.push(voice);

    this.allVoices.add(voice);
  }

  /**
   * Releases or lets-ring an active guitar note matching `midi` (and optional `stringIndex`).
   * Staccato/muted/tremolo notes damp cleanly; melodic arpeggios, strums, and open bass
   * strings decay naturally per `physics.dampingOnRelease`.
   */
  noteOff(midi: number, when?: number, stringIndex?: GuitarStringIndex): void {
    if (this.disposed || !Number.isFinite(midi)) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return;

    const clampedMidi = clamp(Math.round(midi), GUITAR_MIN_MIDI - 12, GUITAR_MAX_MIDI + 12);
    if (this.pendingInteractiveNotes.size > 0) {
      for (const req of this.pendingInteractiveNotes.values()) {
        if (
          req.midi === clampedMidi &&
          (stringIndex === undefined ||
            (req.options?.plan?.stringIndex ?? req.options?.stringIndex ?? inferDefaultStringIndex(req.midi)) ===
              stringIndex)
        ) {
          req.released = true;
        }
      }
    }
    const bucket = this.voicesByMidi.get(clampedMidi);
    if (!bucket || bucket.length === 0) return;

    const now = ctx.currentTime;
    const releaseAt =
      when !== undefined && Number.isFinite(when) ? Math.max(now, when) : now;

    let targetIdx = -1;
    for (let i = 0; i < bucket.length; i++) {
      const v = bucket[i];
      if (
        !v.isDisposed &&
        (!v.isReleasing || v.autoReleaseOnly) &&
        (stringIndex === undefined || v.stringIndex === stringIndex)
      ) {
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
    const fadeSec = this.computeNoteOffFadeSec(voice);

    // For natural let-ring arpeggios/strums/open bass without forced damping, allow
    // the string to ring gracefully rather than choking abruptly at the written beat end.
    const shouldLetRing =
      !voice.dampOnRelease &&
      (voice.technique === 'arpeggio' ||
        voice.technique === 'strum' ||
        voice.technique === 'harmonic' ||
        voice.physics.dampingOnRelease < 0.48);

    if (shouldLetRing) {
      // Keep slow let-ring tail tracked by stringIndex so a subsequent pluck on the
      // same string smoothly crossfade-damps it in 20 ms instead of layering two notes.
      this.releaseVoiceAt(voice, releaseAt, fadeSec, true);
    } else {
      this.removeVoiceFromStringBucket(voice);
      this.releaseVoiceAt(voice, releaseAt, fadeSec, false);
    }

    const remainingAfterRelease = Math.max(
      1,
      this.countOverlappingVoicesAt(releaseAt + Math.min(fadeSec, 0.2)),
    );
    this.schedulePolyphonicHeadroom(remainingAfterRelease, releaseAt + Math.min(fadeSec * 0.5, 0.1));
  }

  private computeNoteOffFadeSec(voice: ActiveGuitarVoice): number {
    if (voice.dampOnRelease) {
      return clamp(voice.physics.releaseTauSec * 1.9, 0.045, 0.16);
    }
    if (
      voice.technique === 'arpeggio' ||
      voice.technique === 'strum' ||
      voice.technique === 'harmonic'
    ) {
      return clamp(voice.physics.decayTimeSec * 0.42, 0.36, 1.35);
    }
    if (voice.physics.dampingOnRelease < 0.48) {
      return clamp(voice.physics.decayTimeSec * 0.32, 0.28, 1.05);
    }
    return clamp(voice.physics.releaseTauSec * 3.0, 0.055, 0.28);
  }

  /**
   * Cancels all future-scheduled voices (`startedAt > now`) and immediately fades
   * out any lookahead-scheduled releases on pause/seek/tempo change.
   */
  cancelScheduled(): void {
    const ctx = this.ctx;
    const isOpen = Boolean(ctx && ctx.state !== 'closed');
    const now = isOpen && ctx ? ctx.currentTime : 0;
    if (isOpen) {
      this.sweepCompletedReleases(now);
    }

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

  /** Releases sounding guitar notes with a natural decay and open hall reverb tail while cancelling future starts. */
  releaseAllWithTail(releaseSec = BACK_TAIL_RELEASE_SEC): void {
    this.voicesByMidi.clear();
    this.voicesByString.clear();

    const ctx = this.ctx;
    const isOpen = Boolean(ctx && ctx.state !== 'closed');
    const live = Array.from(this.allVoices);
    if (!isOpen || !ctx) {
      for (const voice of live) {
        this.cleanupVoice(voice);
      }
      return;
    }

    const now = ctx.currentTime;
    const tailSec = clamp(releaseSec, 0.28, 2.5);
    for (const voice of live) {
      if (voice.isDisposed) continue;
      if (voice.startedAt > now + 0.0005) {
        try {
          if (typeof voice.outputGain.gain.cancelScheduledValues === 'function') {
            voice.outputGain.gain.cancelScheduledValues(now);
          }
          setAudioParamValue(voice.outputGain.gain, 0, now);
        } catch {
          // ignore
        }
        this.cleanupVoice(voice);
        continue;
      }
      if (voice.isReleasing && voice.releaseEndAudioTime !== null && voice.releaseEndAudioTime <= now + tailSec + 0.2) {
        continue;
      }
      try {
        this.releaseVoiceWithNaturalTail(voice, tailSec);
      } catch {
        this.cleanupVoice(voice);
      }
    }
  }

  /** Smoothly stops all active and scheduled voices without clicks. */
  stopAll(): void {
    this.voicesByMidi.clear();
    this.voicesByString.clear();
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

  /** Sets stereo recital-hall convolution reverb mix clamped to `[0, 1]`. */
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
    this.sampleAttackOffsets.clear();
    this.loadedSampleMidis.length = 0;
    this.nearestSampleMidi.fill(-1);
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
    this.coreSamplesReadyPromise = null;
    if (this.resolveCoreSamplesReady) {
      const resolve = this.resolveCoreSamplesReady;
      this.resolveCoreSamplesReady = null;
      resolve(false);
    }
    this.sampleBuffers.clear();
    this.sampleAttackOffsets.clear();
    this.loadedSampleMidis.length = 0;
    this.nearestSampleMidi.fill(-1);

    for (const v of Array.from(this.allVoices)) {
      this.cleanupVoice(v);
    }
    this.voicesByMidi.clear();
    this.voicesByString.clear();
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

    // 1. Shared polyphonic headroom stage (real-sample bus and Karplus fallback bus merge here)
    const polyHeadroomGain = ctx.createGain();
    setAudioParamValue(polyHeadroomGain.gain, 1.0);

    // 1a. Clean `sampleBusInput` for real recorded nylon guitar MP3s — completely bypasses
    // synthetic resonant body peaking filters so real spruce/rosewood acoustics remain pure!
    const sampleBusInput = ctx.createGain();
    setAudioParamValue(sampleBusInput.gain, 1.0);
    sampleBusInput.connect(polyHeadroomGain);
    busNodes.push(polyHeadroomGain, sampleBusInput);

    // 1b. Wooden body contour chain used ONLY by Karplus-Strong fallback before MP3 decode
    const synthBodyEntry = ctx.createGain();
    setAudioParamValue(synthBodyEntry.gain, 1.0);

    const bodyHighpass = ctx.createBiquadFilter();
    bodyHighpass.type = 'highpass';
    setAudioParamValue(bodyHighpass.frequency, 74);
    setAudioParamValue(bodyHighpass.Q, 0.6);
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

    const synthLowpass = ctx.createBiquadFilter();
    synthLowpass.type = 'lowpass';
    setAudioParamValue(synthLowpass.frequency, 4800);
    setAudioParamValue(synthLowpass.Q, 0.56);
    chainTail.connect(synthLowpass);
    busNodes.push(synthLowpass);

    const directSynthBlend = ctx.createGain();
    setAudioParamValue(directSynthBlend.gain, 0.25);
    const woodSynthBlend = ctx.createGain();
    setAudioParamValue(woodSynthBlend.gain, 0.75);
    synthBodyEntry.connect(directSynthBlend);
    synthLowpass.connect(woodSynthBlend);
    directSynthBlend.connect(polyHeadroomGain);
    woodSynthBlend.connect(polyHeadroomGain);
    busNodes.push(directSynthBlend, woodSynthBlend);

    // 2. Dry + procedural stereo recital-hall convolution reverb split
    const dryGain = ctx.createGain();
    setAudioParamValue(dryGain.gain, computeDryGainForMix(this.reverbMix));
    const wetSend = ctx.createGain();
    setAudioParamValue(wetSend.gain, 1.0);
    const wetGain = ctx.createGain();
    setAudioParamValue(wetGain.gain, computeWetGainForMix(this.reverbMix));
    busNodes.push(dryGain, wetSend, wetGain);

    polyHeadroomGain.connect(dryGain);
    polyHeadroomGain.connect(wetSend);

    this.hallImpulseBuffer = createGuitarHallImpulseResponse(ctx);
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

    // 3. Gentle dynamics glue -> anti-click stop fade -> master volume -> soft limiter
    let dynamicsHead: AudioNode;
    let limiterNode: DynamicsCompressorNode | null = null;

    if (typeof ctx.createDynamicsCompressor === 'function') {
      const glueComp = ctx.createDynamicsCompressor();
      setAudioParamValue(glueComp.threshold, -15);
      setAudioParamValue(glueComp.knee, 18);
      setAudioParamValue(glueComp.ratio, 2.2);
      setAudioParamValue(glueComp.attack, 0.012);
      setAudioParamValue(glueComp.release, 0.16);
      busNodes.push(glueComp);
      dynamicsHead = glueComp;

      limiterNode = ctx.createDynamicsCompressor();
      setAudioParamValue(limiterNode.threshold, -1.6);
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
    const targetGain = 1 / Math.pow(clampedDensity, 0.3);
    const when = Math.max(ctx.currentTime, atTime);
    if (typeof headroomNode.gain.setTargetAtTime === 'function') {
      headroomNode.gain.setTargetAtTime(targetGain, when, 0.018);
    } else {
      headroomNode.gain.value = targetGain;
    }
  }

  /**
   * Tier 1: Real recorded solo classical guitar sample playback routed through
   * a flat Butterworth low-pass (`Q = 0.56 <= 0.65`) directly into `sampleBusInput`.
   */
  private spawnSampleVoice(
    ctx: AudioContext,
    midi: number,
    velocity: number,
    startAt: number,
    stringIndex: GuitarStringIndex,
    technique: GuitarTechnique,
    durationSec: number,
    physics: GuitarPluckPhysics,
    chordDensity: number,
    sampleMidi: number,
    buffer: AudioBuffer,
    attackOffsetSec: number,
    dampOnRelease: boolean,
  ): ActiveGuitarVoice {
    const sources: AudioScheduledSourceNode[] = [];
    const nodes: AudioNode[] = [];

    const pitchRatio = Math.pow(2, (midi - sampleMidi) / 12);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = false;
    setAudioParamValue(source.playbackRate, pitchRatio, startAt);

    // Flat Butterworth velocity & pluck-position brightness low-pass (Q = 0.56 <= 0.65).
    const warmthFilter = ctx.createBiquadFilter();
    warmthFilter.type = 'lowpass';
    const chordWarmth = chordDensity > 1 ? Math.max(0.84, 1 - 0.035 * (chordDensity - 1)) : 1.0;
    const initialCutoff = clamp(physics.brightnessHz * 1.45 * chordWarmth, 1300, 12500);
    setAudioParamValue(warmthFilter.frequency, initialCutoff, startAt);
    setAudioParamValue(warmthFilter.Q, 0.56, startAt);

    // Subtle natural overtone darkening as the plucked string loses high-frequency energy
    const samplePlayableDur = Math.max(
      0.15,
      ((buffer.duration || 3.0) - attackOffsetSec) / Math.max(0.5, pitchRatio),
    );
    const toneDecayDur = Math.min(samplePlayableDur, clamp(physics.decayTimeSec * 0.72, 0.5, 3.8));
    if (toneDecayDur >= 0.3) {
      warmthFilter.frequency.linearRampToValueAtTime?.(
        clamp(initialCutoff * 0.62, 1100, 8200),
        startAt + toneDecayDur,
      );
    }

    source.connect(warmthFilter);
    sources.push(source);
    nodes.push(source, warmthFilter);

    // Preserve the recording's natural exponential string decay without double-decaying;
    // scale peak amplitude smoothly by `computeGuitarPluckPhysics` and `samplePluckEnvelope` onset.
    const chordVoiceTrim = chordDensity > 1 ? 1 / Math.pow(chordDensity, 0.12) : 1.0;
    const peakAmp = clamp(physics.initialAmplitude * 1.05 * chordVoiceTrim, 0.08, 1.15);
    const attackDur = Math.max(0.0012, physics.attackSec * 0.45);
    const tailTrimAt = Math.min(samplePlayableDur, Math.max(durationSec + 1.4, physics.decayTimeSec * 1.15));
    const tailEnvFactor = clamp(
      samplePluckEnvelope(Math.min(0.18, tailTrimAt * 0.3), durationSec, physics, false, 0),
      0.55,
      1.0,
    );

    const outputGain = ctx.createGain();
    scheduleLinearPoints(
      outputGain.gain,
      [
        { offsetSec: 0, value: peakAmp * 0.85 },
        { offsetSec: attackDur, value: peakAmp },
        { offsetSec: Math.min(0.35, samplePlayableDur * 0.45), value: peakAmp * Math.max(0.86, tailEnvFactor) },
        { offsetSec: tailTrimAt, value: Math.max(0.0005, peakAmp * 0.02) },
      ],
      startAt,
    );
    warmthFilter.connect(outputGain);
    nodes.push(outputGain);

    // Stereo string image -> clean `sampleBusInput` (zero synthetic body peaking filters!)
    const targetBus = this.sampleBusInput ?? ctx.destination;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      const pan = clamp(STRING_PAN_BY_INDEX[stringIndex] ?? 0, -0.3, 0.3);
      setAudioParamValue(panner.pan, pan, startAt);
      outputGain.connect(panner);
      panner.connect(targetBus);
      nodes.push(panner);
    } else {
      outputGain.connect(targetBus);
    }

    const startOffset =
      buffer.duration > attackOffsetSec + 0.04 ? attackOffsetSec : 0;
    source.start(startAt, startOffset);

    const voice: ActiveGuitarVoice = {
      id: this.nextVoiceId++,
      midi,
      stringIndex,
      kind: 'sample',
      technique,
      physics,
      dampOnRelease,
      startedAt: startAt,
      peakAmp,
      scheduledReleaseAt: null,
      releaseEndAudioTime: null,
      autoReleaseOnly: true,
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

    const naturalEndSec = Math.min(samplePlayableDur + 0.12, MAX_SUSTAIN_SAFETY_SEC);
    voice.scheduledReleaseAt = startAt + naturalEndSec;
    const waitMs = Math.max(120, Math.ceil((startAt + naturalEndSec - ctx.currentTime + 0.15) * 1000));
    this.scheduleVoiceCleanup(voice, nowPerfMs() + waitMs);

    void velocity;
    return voice;
  }

  /**
   * Tier 2: Karplus-Strong waveguide fallback synth used ONLY when a real MP3
   * sample has not decoded yet (e.g., cold offline startup or unit test without mocks).
   */
  private spawnKarplusFallbackVoice(
    ctx: AudioContext,
    midi: number,
    velocity: number,
    startAt: number,
    stringIndex: GuitarStringIndex,
    technique: GuitarTechnique,
    durationSec: number,
    physics: GuitarPluckPhysics,
    chordDensity: number,
    dampOnRelease: boolean,
  ): ActiveGuitarVoice {
    const sources: AudioScheduledSourceNode[] = [];
    const nodes: AudioNode[] = [];
    const freq = midiToFreq(midi);

    const ksDuration = clamp(Math.max(durationSec + 0.9, physics.decayTimeSec * 0.72), 0.45, 3.4);
    const ksBuffer = createKarplusStrongBuffer(
      ctx,
      freq,
      ksDuration,
      physics,
      0x13579bdf ^ (midi * 2654435761) ^ (this.nextVoiceId * 40503),
    );

    const chordVoiceTrim = chordDensity > 1 ? 1 / Math.pow(chordDensity, 0.14) : 1.0;
    const peakAmp = clamp(physics.initialAmplitude * 0.78 * chordVoiceTrim, 0.08, 0.95);
    const outputGain = ctx.createGain();
    const envPoints = [];
    const sampleSteps = 10;
    for (let i = 0; i < sampleSteps; i++) {
      const t = (i / (sampleSteps - 1)) * ksDuration;
      envPoints.push({
        offsetSec: t,
        value: peakAmp * samplePluckEnvelope(t, durationSec, physics, false, 0),
      });
    }
    scheduleLinearPoints(outputGain.gain, envPoints, startAt);

    if (ksBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = ksBuffer;
      src.loop = false;
      src.connect(outputGain);
      sources.push(src);
      nodes.push(src, outputGain);
    } else {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      setAudioParamValue(osc.frequency, freq, startAt);
      osc.connect(outputGain);
      sources.push(osc);
      nodes.push(osc, outputGain);
    }

    const targetBus = this.synthBodyInput ?? ctx.destination;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      setAudioParamValue(panner.pan, clamp(STRING_PAN_BY_INDEX[stringIndex] ?? 0, -0.3, 0.3), startAt);
      outputGain.connect(panner);
      panner.connect(targetBus);
      nodes.push(panner);
    } else {
      outputGain.connect(targetBus);
    }

    for (const src of sources) {
      src.start(startAt);
    }

    const voice: ActiveGuitarVoice = {
      id: this.nextVoiceId++,
      midi,
      stringIndex,
      kind: 'synth',
      technique,
      physics,
      dampOnRelease,
      startedAt: startAt,
      peakAmp,
      scheduledReleaseAt: startAt + ksDuration,
      releaseEndAudioTime: null,
      autoReleaseOnly: true,
      outputGain,
      sources,
      nodesToDisconnect: nodes,
      isReleasing: false,
      isDisposed: false,
      cleanupDeadlineMs: 0,
    };

    const primarySrc = sources[0];
    if (primarySrc) {
      primarySrc.onended = () => {
        this.cleanupVoice(voice);
      };
    }

    const waitMs = Math.max(120, Math.ceil((startAt + ksDuration - ctx.currentTime + 0.15) * 1000));
    this.scheduleVoiceCleanup(voice, nowPerfMs() + waitMs);
    void velocity;
    return voice;
  }

  private enforceVoiceCap(now: number): void {
    while (this.allVoices.size >= MAX_VOICES) {
      let victim: ActiveGuitarVoice | null = null;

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
      this.removeVoiceFromStringBucket(victim);

      if (victim.startedAt > now + 0.001) {
        this.cleanupVoice(victim);
      } else {
        this.releaseVoiceImmediate(victim, STEAL_RELEASE_SEC);
        this.allVoices.delete(victim);
      }
    }
  }

  private removeVoiceFromMidiBucket(voice: ActiveGuitarVoice): void {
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

  private removeVoiceFromStringBucket(voice: ActiveGuitarVoice): void {
    const bucket = this.voicesByString.get(voice.stringIndex);
    if (!bucket) return;
    const idx = bucket.indexOf(voice);
    if (idx >= 0) {
      bucket.splice(idx, 1);
      if (bucket.length === 0) {
        this.voicesByString.delete(voice.stringIndex);
      }
    }
  }

  private releaseVoiceAt(
    voice: ActiveGuitarVoice,
    releaseTime: number,
    fadeSec: number,
    keepInStringBucket = false,
  ): void {
    if (voice.isDisposed || !this.ctx || this.ctx.state === 'closed') {
      this.cleanupVoice(voice);
      return;
    }

    const now = this.ctx.currentTime;
    if (releaseTime <= now + 0.003) {
      this.releaseVoiceImmediate(voice, fadeSec, keepInStringBucket);
      return;
    }

    voice.isReleasing = true;
    voice.autoReleaseOnly = false;
    voice.scheduledReleaseAt = releaseTime;

    const effectiveRelease = Math.max(releaseTime, voice.startedAt + 0.012);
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

  private releaseVoiceImmediate(
    voice: ActiveGuitarVoice,
    fadeSec: number,
    keepInStringBucket = false,
  ): void {
    if (voice.isDisposed || !this.ctx || this.ctx.state === 'closed') {
      this.cleanupVoice(voice);
      return;
    }

    voice.isReleasing = true;
    voice.autoReleaseOnly = false;
    voice.scheduledReleaseAt = null;
    this.removeVoiceFromMidiBucket(voice);
    if (!keepInStringBucket) {
      this.removeVoiceFromStringBucket(voice);
    }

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

  private releaseVoiceWithNaturalTail(voice: ActiveGuitarVoice, tailSec: number): void {
    if (voice.isDisposed || !this.ctx || this.ctx.state === 'closed') {
      this.cleanupVoice(voice);
      return;
    }

    voice.isReleasing = true;
    voice.autoReleaseOnly = false;
    voice.scheduledReleaseAt = null;
    this.removeVoiceFromMidiBucket(voice);
    this.removeVoiceFromStringBucket(voice);

    const now = this.ctx.currentTime;
    const gainParam = voice.outputGain.gain;
    try {
      const withHold = gainParam as AudioParam & {
        cancelAndHoldAtTime?: (cancelTime: number) => AudioParam;
      };
      if (typeof withHold.cancelAndHoldAtTime === 'function') {
        withHold.cancelAndHoldAtTime(now);
      } else {
        if (typeof gainParam.cancelScheduledValues === 'function') {
          gainParam.cancelScheduledValues(now);
        }
        const current = clamp(gainParam.value, 0, Math.max(0.0001, voice.peakAmp));
        setAudioParamValue(gainParam, current, now);
      }
      if (typeof gainParam.setTargetAtTime === 'function') {
        gainParam.setTargetAtTime(0, now, Math.max(0.08, tailSec / 5.5));
      } else if (typeof gainParam.linearRampToValueAtTime === 'function') {
        gainParam.linearRampToValueAtTime(0, now + tailSec);
      } else {
        gainParam.value = 0;
      }
    } catch {
      // ignore
    }

    const stopAt = now + tailSec + 0.05;
    voice.releaseEndAudioTime = stopAt;
    for (const src of voice.sources) {
      try {
        src.stop(stopAt);
      } catch {
        // ignore
      }
    }

    this.scheduleVoiceCleanup(voice, nowPerfMs() + Math.ceil((tailSec + 0.14) * 1000));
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

  private scheduleVoiceCleanup(voice: ActiveGuitarVoice, deadlineMs: number): void {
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
    const batch = Array.from(this.pendingInteractiveNotes.values());
    this.pendingInteractiveNotes.clear();
    const nowMs = nowPerfMs();
    for (const req of batch) {
      if (nowMs - req.queuedAtMs > PENDING_INTERACTIVE_MAX_AGE_MS) continue;
      this.noteOn(req.midi, req.velocity, undefined, req.options);
      if (req.released) {
        this.noteOff(
          req.midi,
          ctx.currentTime + 0.08,
          req.options?.plan?.stringIndex ?? req.options?.stringIndex,
        );
      }
    }
  }

  private cleanupVoice(voice: ActiveGuitarVoice): void {
    if (voice.isDisposed) return;
    voice.isDisposed = true;
    voice.cleanupDeadlineMs = 0;

    this.pendingCleanupVoices.delete(voice);
    if (this.pendingCleanupVoices.size === 0 && this.cleanupSweepTimer !== null) {
      this.clearCleanupSweepTimer();
    }

    this.allVoices.delete(voice);
    this.removeVoiceFromMidiBucket(voice);
    this.removeVoiceFromStringBucket(voice);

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

export const guitarAudio = new GuitarAudioEngine();
