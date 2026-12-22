import type { AudioClockSource } from '../engine/playbackEngine';
import {
  DEFAULT_VIOLIN_SETTINGS,
  type BowDirection,
  type ViolinArticulation,
  type ViolinStringIndex,
} from '../types/violin';
import { midiToFreq } from '../utils/musicTheory';
import { VIOLIN_MAX_MIDI, VIOLIN_MIN_MIDI, VIOLIN_OPEN_STRINGS } from '../utils/violinFingering';

export const VIOLIN_MAX_VOICES = 24;
const MAX_VOICES = VIOLIN_MAX_VOICES;
const HALL_IR_SECONDS = 2.05;
const BOW_NOISE_SECONDS = 1.25;
const STEAL_RELEASE_SEC = 0.018;
const STOP_ALL_RELEASE_SEC = 0.02;
const LATENCY_MAX_CLAMP_SEC = 0.25;
const LATENCY_PROBE_INTERVAL_MS = 50;
const LATENCY_SMOOTH_TAU_SEC = 0.6;
const VOICE_CLEANUP_SWEEP_MS = 160;
const MAX_SUSTAIN_SAFETY_SEC = 14.0;
const CHORD_CONCURRENCY_WINDOW_SEC = 0.115;

/**
 * Stradivarius body formant resonance bank tuned for both lyrical solo tone
 * and warm, non-harsh polyphonic 2/3/4-note double stops & Baroque chords:
 * - A0 (~280 Hz): Helmholtz f-hole air cavity chest foundation
 * - B1- (~465 Hz) & B1+ (~545 Hz): lower and upper main spruce/maple corpus modes
 * - Corpus fullness (~965 Hz) & deeper anti-nasal scoop (~1480 Hz) removing stacked saw honk
 * - Smooth Cremonese "Bridge Hill" (~2460 Hz): projecting warmth without narrow chord ringing
 * - Silky brilliance sheen (~4150 Hz)
 */
const STRAD_BODY_FORMANTS: readonly {
  freq: number;
  Q: number;
  gainDb: number;
}[] = [
  { freq: 280, Q: 3.85, gainDb: 5.4 },
  { freq: 465, Q: 4.15, gainDb: 4.5 },
  { freq: 545, Q: 4.3, gainDb: 4.9 },
  { freq: 965, Q: 2.4, gainDb: 2.6 },
  { freq: 1480, Q: 2.1, gainDb: -3.4 },
  { freq: 2460, Q: 1.65, gainDb: 4.8 },
  { freq: 4150, Q: 2.2, gainDb: 1.9 },
];

const STRING_PAN_BY_INDEX: readonly number[] = [-0.18, -0.06, 0.06, 0.18];
const STRING_BRIGHTNESS_BY_INDEX: readonly number[] = [4.8, 5.6, 6.5, 7.4];

export interface ViolinNoteOnOptions {
  articulation?: ViolinArticulation;
  vibratoDepth?: number;
  durationSec?: number;
  bowDirection?: BowDirection;
  stringIndex?: ViolinStringIndex;
  chordSize?: number;
}

interface ActiveViolinVoice {
  id: number;
  midi: number;
  articulation: ViolinArticulation;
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

function setAudioParamValue(param: AudioParam | undefined | null, value: number, atTime?: number): void {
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
 * Builds a Helmholtz slip-stick bowed-string PeriodicWave with finite bow-hair
 * width corner rounding so upper harmonics sing warmly rather than buzzing harshly.
 */
function createHelmholtzBowedWave(ctx: AudioContext): PeriodicWave | null {
  if (typeof ctx.createPeriodicWave !== 'function') return null;
  const harmonics = 48;
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);
  const bowContactBeta = 0.088; // Bow contact fraction (~1/11.4 from bridge)

  for (let n = 1; n <= harmonics; n++) {
    const x = n * Math.PI * bowContactBeta;
    const bowCornerRounding = x < 1e-5 ? 1 : Math.sin(x) / x;
    const highDamping = Math.exp(-0.016 * (n - 1));
    imag[n] = (1 / n) * bowCornerRounding * highDamping;
    real[n] = ((n % 2 === 0 ? 0.085 : -0.045) / (n * n)) * highDamping;
  }

  try {
    return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  } catch {
    return null;
  }
}

/** Builds a mellow plucked-string PeriodicWave (1/n^1.7 rolloff) for pizzicato. */
function createPluckedWave(ctx: AudioContext): PeriodicWave | null {
  if (typeof ctx.createPeriodicWave !== 'function') return null;
  const harmonics = 24;
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);
  for (let n = 1; n <= harmonics; n++) {
    const pluckComb = Math.sin(n * Math.PI * 0.22);
    imag[n] = (pluckComb / Math.pow(n, 1.68)) * Math.exp(-0.03 * (n - 1));
  }
  try {
    return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  } catch {
    return null;
  }
}

/**
 * Generates a seamless warm-filtered rosin bow-friction noise loop in memory
 * (deterministic seed, zero harsh high-frequency hiss).
 */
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
    // Gentle pink/brown slope so rosin texture sounds organic, never sibilant
    lp += 0.26 * (white - lp);
    dc += 0.008 * (lp - dc);
    data[i] = (lp - dc) * 0.85;
  }

  // Crossfade loop seam to prevent periodic clicks on sustained notes
  for (let i = 0; i < crossfadeSamples; i++) {
    const a = i / crossfadeSamples;
    const headIdx = i;
    const tailIdx = length - crossfadeSamples + i;
    const blended = data[headIdx] * a + data[tailIdx] * (1 - a);
    data[headIdx] = blended;
  }

  return buffer;
}

/**
 * Synthesizes a procedural stereo concert-hall impulse response in memory
 * with woody early reflections and air-absorbed stereo diffuse tail.
 */
function createViolinHallImpulseResponse(ctx: AudioContext): AudioBuffer | null {
  if (typeof ctx.createBuffer !== 'function') return null;
  const sampleRate = ctx.sampleRate || 48000;
  const length = Math.max(512, Math.floor(sampleRate * HALL_IR_SECONDS));
  const buffer = ctx.createBuffer(2, length, sampleRate);

  const earlyTaps: readonly { timeMs: number; gain: number; pan: number }[] = [
    { timeMs: 9, gain: 0.44, pan: -0.38 },
    { timeMs: 15, gain: 0.38, pan: 0.42 },
    { timeMs: 22, gain: 0.32, pan: -0.22 },
    { timeMs: 31, gain: 0.27, pan: 0.34 },
    { timeMs: 43, gain: 0.22, pan: -0.52 },
    { timeMs: 57, gain: 0.18, pan: 0.48 },
    { timeMs: 74, gain: 0.15, pan: -0.16 },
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
      const env = onset * Math.pow(1 - t, 2.85);
      const cutoffAlpha = 0.38 * (1 - t * 0.74) + 0.055;
      const white = nextRand();
      lpState += cutoffAlpha * (white - lpState);
      data[i] += lpState * env * 0.32;
    }

    let energy = 0;
    for (let i = 0; i < length; i++) {
      energy += data[i] * data[i];
    }
    if (energy > 0) {
      const normScale = 0.84 / Math.sqrt(energy);
      for (let i = 0; i < length; i++) {
        data[i] *= normScale;
      }
    }
  }

  return buffer;
}

function computeDryGainForMix(mix: number): number {
  return 1 - clamp(mix, 0, 1) * 0.4;
}

function computeWetGainForMix(mix: number): number {
  return clamp(mix, 0, 1) * 0.86;
}

function getReleaseTimeForArticulation(articulation: ViolinArticulation): number {
  switch (articulation) {
    case 'legato':
      return 0.095;
    case 'detache':
      return 0.072;
    case 'staccato':
      return 0.036;
    case 'spiccato':
      return 0.042;
    case 'pizzicato':
      return 0.055;
    case 'marcato':
      return 0.078;
    case 'tremolo':
      return 0.065;
  }
}

/**
 * Self-hosted procedural Web Audio Stradivarius violin synthesizer:
 * - Helmholtz bowed-string excitation + warm sympathetic sub/detuned layer
 * - 7-band Stradivarius spruce/maple body formant resonance bank + bridge rolloff
 * - Subtle rosin bow-hair attack transient & faint continuous air bed
 * - Delayed expressive vibrato LFO (pitch + formant amplitude shimmer)
 * - 7 violin articulations (`legato`, `detache`, `staccato`, `spiccato`, `pizzicato`, `marcato`, `tremolo`)
 * - Procedural stereo concert-hall convolution reverb & soft mastering limiter
 * - Foreground-only lifecycle (zero MediaSession / zero background media card)
 */
export class ViolinAudioEngine implements AudioClockSource {
  private ctx: AudioContext | null = null;
  private polyHeadroomGain: GainNode | null = null;
  private bodyInputNode: AudioNode | null = null;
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

  private masterVolume = DEFAULT_VIOLIN_SETTINGS.volume;
  private reverbMix = DEFAULT_VIOLIN_SETTINGS.reverbMix;
  private stopMuted = false;
  private disposed = false;
  private nextVoiceId = 1;

  private readonly voicesByMidi = new Map<number, ActiveViolinVoice[]>();
  private readonly allVoices = new Set<ActiveViolinVoice>();
  private readonly pendingCleanupVoices = new Set<ActiveViolinVoice>();
  private cleanupSweepTimer: ReturnType<typeof globalThis.setInterval> | null = null;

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
      this.observeHardwareClock(this.ctx);
      return this.ctx.currentTime;
    }
    return nowPerfMs() / 1000;
  }

  /** Alias matching PianoAudioEngine clock helper. */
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

  /** Alias matching PianoAudioEngine running check. */
  isAudioRunning(): boolean {
    return this.isRunning();
  }

  /** Exposes active AudioContext (if initialized) for optional metronome sharing. */
  getAudioContext(): AudioContext | null {
    return this.ctx;
  }

  /** Exposes post-fader master limiter input for optional shared auxiliary clicks. */
  getMasterLimiterInput(): AudioNode | null {
    if (!this.ctx || this.ctx.state === 'closed') return null;
    return this.masterLimiter ?? this.masterGain ?? this.ctx.destination;
  }

  /** Subscribes to `AudioContext.state` changes. */
  onAudioStateChange(cb: (state: AudioContextState) => void): () => void {
    this.audioStateListeners.add(cb);
    return () => {
      this.audioStateListeners.delete(cb);
    };
  }

  /** Returns current master volume in `[0, 1]`. */
  getMasterVolume(): number {
    return this.masterVolume;
  }

  /** Returns current hall reverb wet mix in `[0, 1]`. */
  getReverbMix(): number {
    return this.reverbMix;
  }

  /**
   * Unlocks and resumes the Web Audio graph (including Safari / iOS / iPadOS WebKit
   * gesture unlock and interrupted-context recovery). Strictly foreground-only —
   * never registers MediaSession metadata or background `<audio>` elements.
   */
  async ensureReady(): Promise<void> {
    if (this.disposed) return;
    if (typeof document !== 'undefined' && document.hidden) {
      return;
    }

    this.bindForegroundLifecycle();

    let ctx = this.ctx;
    const needsRebuild =
      ctx !== null &&
      (ctx.state === 'closed' || this.isClockConfirmedStuck(ctx));

    if (!ctx || needsRebuild) {
      if (needsRebuild) {
        this.teardownContextOnly();
      }
      ctx = this.ensureContext();
    }
    if (!ctx) return;

    const stateStr = ctx.state as string;
    if (stateStr !== 'running') {
      this.kickWebKitClock(ctx);
      await resumeContextBounded(ctx);

      // Safari/iOS can leave an 'interrupted' context permanently frozen; rebuild once in-gesture.
      if (
        !this.disposed &&
        this.ctx === ctx &&
        (ctx.state as string) !== 'running' &&
        stateStr === 'interrupted'
      ) {
        this.teardownContextOnly();
        const fresh = this.ensureContext();
        if (fresh) {
          this.kickWebKitClock(fresh);
          await resumeContextBounded(fresh);
        }
      }
    }

    if (this.ctx) {
      this.observeHardwareClock(this.ctx);
    }
  }

  /** Triggers or schedules a bowed (or pizzicato) violin note. */
  noteOn(
    midi: number,
    velocity = 0.76,
    when?: number,
    options?: ViolinNoteOnOptions,
  ): void {
    if (this.disposed || !Number.isFinite(midi)) return;

    const ctx = this.ctx ?? this.ensureContext();
    if (!ctx || !this.bodyInputNode || ctx.state === 'closed') {
      return;
    }
    if (ctx.state !== 'running') {
      if (when !== undefined) {
        return;
      }
      this.kickWebKitClock(ctx);
      void resumeContextBounded(ctx);
    }
    this.observeHardwareClock(ctx);

    const now = ctx.currentTime;
    const startAt =
      when !== undefined && Number.isFinite(when) ? Math.max(now, when) : now;
    this.ensureBusOpen(now);

    const clampedMidi = clamp(Math.round(midi), VIOLIN_MIN_MIDI - 12, VIOLIN_MAX_MIDI + 12);
    const vel = normalizeVelocity(velocity);
    const articulation: ViolinArticulation = options?.articulation ?? 'detache';
    const bowDirection: BowDirection = options?.bowDirection ?? 'down';
    const stringIndex: ViolinStringIndex =
      options?.stringIndex ?? inferDefaultStringIndex(clampedMidi);
    const rawVibrato =
      options?.vibratoDepth !== undefined && Number.isFinite(options.vibratoDepth)
        ? clamp(options.vibratoDepth, 0, 1)
        : stringIndex >= 0 && VIOLIN_OPEN_STRINGS.includes(clampedMidi as 55 | 62 | 69 | 76)
          ? 0
          : 0.35;
    const durationSec =
      options?.durationSec !== undefined &&
      Number.isFinite(options.durationSec) &&
      options.durationSec > 0
        ? options.durationSec
        : undefined;

    // Cleanly re-articulate any still-held unscheduled voice on the exact same MIDI pitch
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

    const voice = this.spawnViolinVoice(
      ctx,
      clampedMidi,
      vel,
      startAt,
      articulation,
      bowDirection,
      stringIndex,
      rawVibrato,
      durationSec,
      effectiveChordDensity,
    );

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
    const bucket = this.voicesByMidi.get(clampedMidi);
    if (!bucket || bucket.length === 0) return;

    const now = ctx.currentTime;
    const releaseAt =
      when !== undefined && Number.isFinite(when) ? Math.max(now, when) : now;

    // Match the earliest active (or auto-safety-only) voice for this MIDI pitch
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
    const fadeSec = getReleaseTimeForArticulation(voice.articulation);
    this.releaseVoiceAt(voice, releaseAt, fadeSec);
    const remainingAfterRelease = Math.max(1, this.countOverlappingVoicesAt(releaseAt + fadeSec));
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

  /** Disposes all voices, timers, listeners, and the underlying AudioContext. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unbindForegroundLifecycle();
    this.stopAll();
    this.clearCleanupSweepTimer();
    this.pendingCleanupVoices.clear();
    this.audioStateListeners.clear();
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
    this.clearCleanupSweepTimer();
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
    this.polyHeadroomGain = null;
    this.bodyInputNode = null;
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

    // 1. Stradivarius body formant resonance chain (highpass -> 7 acoustic corpus modes -> bridge silk lowpass)
    const bodyHighpass = ctx.createBiquadFilter();
    bodyHighpass.type = 'highpass';
    setAudioParamValue(bodyHighpass.frequency, 175);
    setAudioParamValue(bodyHighpass.Q, 0.72);
    busNodes.push(bodyHighpass);

    let chainTail: AudioNode = bodyHighpass;

    for (const formant of STRAD_BODY_FORMANTS) {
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
    setAudioParamValue(bridgeLowpass.frequency, 7200);
    setAudioParamValue(bridgeLowpass.Q, 0.62);
    chainTail.connect(bridgeLowpass);
    chainTail = bridgeLowpass;
    busNodes.push(bridgeLowpass);

    // Dynamic polyphonic chord headroom stage feeding parallel direct string (16%) + Strad wood body (86%)
    const polyHeadroomGain = ctx.createGain();
    setAudioParamValue(polyHeadroomGain.gain, 1.0);
    const bodyEntryGain = ctx.createGain();
    setAudioParamValue(bodyEntryGain.gain, 1.0);
    const directStringBlend = ctx.createGain();
    setAudioParamValue(directStringBlend.gain, 0.16);
    const resonantBodyBlend = ctx.createGain();
    setAudioParamValue(resonantBodyBlend.gain, 0.86);
    const postBodySum = ctx.createGain();
    setAudioParamValue(postBodySum.gain, 1.0);

    polyHeadroomGain.connect(bodyEntryGain);
    bodyEntryGain.connect(bodyHighpass);
    chainTail.connect(resonantBodyBlend);
    resonantBodyBlend.connect(postBodySum);
    bodyEntryGain.connect(directStringBlend);
    directStringBlend.connect(postBodySum);
    busNodes.push(polyHeadroomGain, bodyEntryGain, directStringBlend, resonantBodyBlend, postBodySum);

    // 2. Dry + Procedural Stereo Concert-Hall Convolution Reverb split
    const dryGain = ctx.createGain();
    setAudioParamValue(dryGain.gain, computeDryGainForMix(this.reverbMix));
    const wetSend = ctx.createGain();
    setAudioParamValue(wetSend.gain, 1.0);
    const wetGain = ctx.createGain();
    setAudioParamValue(wetGain.gain, computeWetGainForMix(this.reverbMix));
    busNodes.push(dryGain, wetSend, wetGain);

    postBodySum.connect(dryGain);
    postBodySum.connect(wetSend);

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

    // 3. Glue dynamics compressor -> anti-click stop fade -> master volume -> brickwall soft limiter
    let dynamicsHead: AudioNode;
    let limiterNode: DynamicsCompressorNode | null = null;

    if (typeof ctx.createDynamicsCompressor === 'function') {
      const glueComp = ctx.createDynamicsCompressor();
      setAudioParamValue(glueComp.threshold, -15);
      setAudioParamValue(glueComp.knee, 16);
      setAudioParamValue(glueComp.ratio, 3.0);
      setAudioParamValue(glueComp.attack, 0.008);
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

    this.polyHeadroomGain = polyHeadroomGain;
    this.bodyInputNode = polyHeadroomGain;
    this.dryGainNode = dryGain;
    this.wetGainNode = wetGain;
    this.stopFadeGain = stopFadeGain;
    this.masterGain = masterGain;
    this.masterLimiter = limiterNode;
    this.busNodes = busNodes;
    this.stopMuted = false;

    this.rosinNoiseBuffer = createRosinNoiseBuffer(ctx);
    this.bowedPeriodicWave = createHelmholtzBowedWave(ctx);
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

  /**
   * Smoothly scales shared body-bus input headroom as polyphony increases from solo (1.0)
   * to double/triple/quadruple stops (`1 / N^0.34`), preserving warm acoustic fullness
   * while preventing stacked formant peaks or rolled chords from clipping.
   */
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

  private spawnViolinVoice(
    ctx: AudioContext,
    midi: number,
    velocity: number,
    startAt: number,
    articulation: ViolinArticulation,
    bowDirection: BowDirection,
    stringIndex: ViolinStringIndex,
    vibratoDepth: number,
    durationSec?: number,
    chordDensity = 1,
  ): ActiveViolinVoice {
    const freq = midiToFreq(midi);
    const sources: AudioScheduledSourceNode[] = [];
    const nodes: AudioNode[] = [];

    const registerNorm = clamp(
      (midi - VIOLIN_MIN_MIDI) / (VIOLIN_MAX_MIDI - VIOLIN_MIN_MIDI),
      0,
      1,
    );
    // Tame extreme E-string upper register slightly and soften per-voice crest gently on multi-stops
    const registerTrim = 1.08 - registerNorm * 0.24;
    const chordVoiceTrim = chordDensity > 1 ? 1 / Math.pow(chordDensity, 0.14) : 1.0;
    const peakAmp = Math.pow(velocity, 1.18) * 0.35 * registerTrim * chordVoiceTrim;

    // 1. Primary bowed/plucked string oscillator + soft bow-attack pitch drift
    const mainOsc = ctx.createOscillator();
    const isPizz = articulation === 'pizzicato';
    if (isPizz && this.pluckedPeriodicWave && typeof mainOsc.setPeriodicWave === 'function') {
      mainOsc.setPeriodicWave(this.pluckedPeriodicWave);
    } else if (!isPizz && this.bowedPeriodicWave && typeof mainOsc.setPeriodicWave === 'function') {
      mainOsc.setPeriodicWave(this.bowedPeriodicWave);
    } else {
      mainOsc.type = isPizz ? 'triangle' : 'sawtooth';
    }
    setAudioParamValue(mainOsc.frequency, freq, startAt);

    // Subtle bow pressure pitch settle (+6.5 cents on down-bow, -4.5 cents on up-bow -> 0 cents)
    const driftCents = isPizz ? 3.5 : bowDirection === 'down' ? 6.5 : -4.5;
    const driftSettleSec = isPizz ? 0.022 : articulation === 'legato' ? 0.036 : 0.02;
    if (mainOsc.detune) {
      setAudioParamValue(mainOsc.detune, driftCents, startAt);
      mainOsc.detune.linearRampToValueAtTime?.(0, startAt + driftSettleSec);
    }

    // 2. Secondary sympathetic / bow-hair width oscillator for rich organic acoustic chorus
    const bodyOsc = ctx.createOscillator();
    if (!isPizz && this.bowedPeriodicWave && typeof bodyOsc.setPeriodicWave === 'function') {
      bodyOsc.setPeriodicWave(this.bowedPeriodicWave);
    } else {
      bodyOsc.type = 'triangle';
    }
    setAudioParamValue(bodyOsc.frequency, freq, startAt);
    const chorusDetune = bowDirection === 'down' ? 3.1 : -3.1;
    if (bodyOsc.detune) {
      setAudioParamValue(bodyOsc.detune, chorusDetune, startAt);
    }

    const mainOscGain = ctx.createGain();
    setAudioParamValue(mainOscGain.gain, 0.82, startAt);
    const bodyOscGain = ctx.createGain();
    setAudioParamValue(bodyOscGain.gain, isPizz ? 0.35 : 0.24, startAt);

    mainOsc.connect(mainOscGain);
    bodyOsc.connect(bodyOscGain);
    sources.push(mainOsc, bodyOsc);
    nodes.push(mainOsc, bodyOsc, mainOscGain, bodyOscGain);

    // 3. Per-voice dynamic bow-pressure filter shaped by string gauge & velocity
    const voiceFilter = ctx.createBiquadFilter();
    voiceFilter.type = 'lowpass';
    const stringBright = STRING_BRIGHTNESS_BY_INDEX[stringIndex] ?? 6.0;
    const chordWarmthFactor = chordDensity > 1 ? Math.max(0.78, 1 - 0.055 * (chordDensity - 1)) : 1.0;
    const targetCutoff = clamp(
      freq * stringBright * (0.52 + 0.72 * velocity) * chordWarmthFactor,
      620,
      7100,
    );
    if (isPizz) {
      const pluckPeakCutoff = clamp(freq * 7.2 * (0.6 + 0.6 * velocity), 900, 6200);
      setAudioParamValue(voiceFilter.frequency, pluckPeakCutoff, startAt);
      voiceFilter.frequency.exponentialRampToValueAtTime?.(
        clamp(freq * 1.85, 380, 2600),
        startAt + 0.16,
      );
      setAudioParamValue(voiceFilter.Q, 0.9, startAt);
    } else {
      const attackCutoff = clamp(targetCutoff * 0.72, 480, 6400);
      setAudioParamValue(voiceFilter.frequency, attackCutoff, startAt);
      voiceFilter.frequency.linearRampToValueAtTime?.(
        targetCutoff,
        startAt + (articulation === 'legato' ? 0.065 : 0.024),
      );
      setAudioParamValue(voiceFilter.Q, 0.78, startAt);
    }

    mainOscGain.connect(voiceFilter);
    bodyOscGain.connect(voiceFilter);
    nodes.push(voiceFilter);

    // 4. Subtle rosin bow-friction transient + whisper-quiet continuous bow air bed
    if (!isPizz && this.rosinNoiseBuffer && typeof ctx.createBufferSource === 'function') {
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.rosinNoiseBuffer;
      noiseSrc.loop = true;

      const rosinBandpass = ctx.createBiquadFilter();
      rosinBandpass.type = 'bandpass';
      setAudioParamValue(
        rosinBandpass.frequency,
        clamp(freq * 2.35, 880, 3300),
        startAt,
      );
      setAudioParamValue(rosinBandpass.Q, 1.85, startAt);

      const noiseGain = ctx.createGain();
      const biteMult =
        articulation === 'marcato'
          ? 1.65
          : articulation === 'spiccato' || articulation === 'staccato'
            ? 1.4
            : articulation === 'legato'
              ? 0.65
              : 1.0;
      const polyRosinScale = chordDensity > 1 ? 1 / Math.sqrt(chordDensity) : 1.0;
      const chiffPeak = 0.015 * velocity * biteMult * polyRosinScale;
      const airSustain =
        (articulation === 'spiccato' || articulation === 'staccato'
          ? 0.0004 * velocity
          : 0.0022 * velocity) * polyRosinScale;

      setAudioParamValue(noiseGain.gain, 0.0001, startAt);
      noiseGain.gain.linearRampToValueAtTime?.(chiffPeak, startAt + 0.007);
      noiseGain.gain.exponentialRampToValueAtTime?.(
        Math.max(0.0001, airSustain),
        startAt + 0.038,
      );

      noiseSrc.connect(rosinBandpass);
      rosinBandpass.connect(noiseGain);
      noiseGain.connect(voiceFilter);
      sources.push(noiseSrc);
      nodes.push(noiseSrc, rosinBandpass, noiseGain);
    }

    // 5. Shimmer / tremolo modulation sub-stage before final articulation envelope
    const modStageGain = ctx.createGain();
    setAudioParamValue(modStageGain.gain, 1.0, startAt);
    voiceFilter.connect(modStageGain);
    nodes.push(modStageGain);

    // Delayed expressive vibrato LFO (pitch + subtle formant amplitude shimmer)
    const allowVibrato =
      !isPizz &&
      articulation !== 'staccato' &&
      articulation !== 'spiccato' &&
      vibratoDepth > 0.01 &&
      (durationSec === undefined || durationSec >= 0.2);

    if (allowVibrato) {
      const vibOsc = ctx.createOscillator();
      vibOsc.type = 'sine';
      const vibRateHz = 5.35 + registerNorm * 0.55 + velocity * 0.25;
      setAudioParamValue(vibOsc.frequency, vibRateHz, startAt);

      const vibDelaySec = 0.105;
      const vibBloomSec = 0.21;
      const pitchDepthCents = vibratoDepth * 21.0;
      const ampShimmerDepth = vibratoDepth * 0.048;

      const vibPitchGain = ctx.createGain();
      setAudioParamValue(vibPitchGain.gain, 0, startAt);
      setAudioParamValue(vibPitchGain.gain, 0, startAt + vibDelaySec);
      vibPitchGain.gain.linearRampToValueAtTime?.(
        pitchDepthCents,
        startAt + vibDelaySec + vibBloomSec,
      );

      const vibAmpGain = ctx.createGain();
      setAudioParamValue(vibAmpGain.gain, 0, startAt);
      setAudioParamValue(vibAmpGain.gain, 0, startAt + vibDelaySec);
      vibAmpGain.gain.linearRampToValueAtTime?.(
        ampShimmerDepth,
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

    // Fast scrubbed bow modulation for `tremolo` articulation
    if (articulation === 'tremolo') {
      const tremOsc = ctx.createOscillator();
      tremOsc.type = 'sine';
      setAudioParamValue(tremOsc.frequency, 13.5, startAt);

      const tremGain = ctx.createGain();
      setAudioParamValue(tremGain.gain, 0.36, startAt);
      setAudioParamValue(modStageGain.gain, 0.78, startAt);

      tremOsc.connect(tremGain);
      tremGain.connect(modStageGain.gain);
      sources.push(tremOsc);
      nodes.push(tremOsc, tremGain);
    }

    // 6. Articulation envelope on voice outputGain
    const outputGain = ctx.createGain();
    const env = outputGain.gain;
    setAudioParamValue(env, 0.0001, startAt);

    let naturalSelfDecaySec: number | null = null;

    switch (articulation) {
      case 'legato': {
        env.linearRampToValueAtTime?.(peakAmp * 0.96, startAt + 0.056);
        break;
      }
      case 'detache': {
        env.linearRampToValueAtTime?.(peakAmp, startAt + 0.022);
        env.linearRampToValueAtTime?.(peakAmp * 0.88, startAt + 0.075);
        break;
      }
      case 'marcato': {
        env.linearRampToValueAtTime?.(peakAmp * 1.22, startAt + 0.01);
        env.exponentialRampToValueAtTime?.(Math.max(0.0002, peakAmp * 0.8), startAt + 0.09);
        break;
      }
      case 'staccato': {
        const biteDur = durationSec ? Math.min(durationSec * 0.62, 0.145) : 0.115;
        env.linearRampToValueAtTime?.(peakAmp * 1.08, startAt + 0.008);
        env.exponentialRampToValueAtTime?.(
          Math.max(0.0001, peakAmp * 0.16),
          startAt + Math.max(0.035, biteDur),
        );
        break;
      }
      case 'spiccato': {
        const bounceDecay = 0.125;
        env.linearRampToValueAtTime?.(peakAmp * 1.06, startAt + 0.006);
        env.exponentialRampToValueAtTime?.(0.0001, startAt + bounceDecay);
        naturalSelfDecaySec = bounceDecay + 0.03;
        break;
      }
      case 'pizzicato': {
        const stringRing = 0.52 - stringIndex * 0.065;
        env.linearRampToValueAtTime?.(peakAmp * 1.18, startAt + 0.0035);
        env.exponentialRampToValueAtTime?.(0.0001, startAt + stringRing);
        naturalSelfDecaySec = stringRing + 0.04;
        break;
      }
      case 'tremolo': {
        env.linearRampToValueAtTime?.(peakAmp * 0.94, startAt + 0.014);
        break;
      }
    }

    modStageGain.connect(outputGain);
    nodes.push(outputGain);

    // 7. Subtle concert string stereo pan -> shared Stradivarius body formant bus
    const targetBus = this.bodyInputNode ?? ctx.destination;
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

    const voice: ActiveViolinVoice = {
      id: this.nextVoiceId++,
      midi,
      articulation,
      startedAt: startAt,
      peakAmp,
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
      // Safety ceiling so an orphan note without a matching noteOff never leaks forever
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

      // 1. Prefer voices already releasing
      for (const v of this.allVoices) {
        if (v.isReleasing && !v.autoReleaseOnly) {
          victim = v;
          break;
        }
      }

      // 2. Otherwise steal the oldest active voice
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

    // Ensure rolled 3/4-note chord voices whose attack was offset by ~28–82ms still speak cleanly
    const effectiveRelease = Math.max(releaseTime, voice.startedAt + 0.036);
    const stopAt = effectiveRelease + fadeSec + 0.02;
    voice.releaseEndAudioTime = stopAt;
    const gainParam = voice.outputGain.gain;

    try {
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
  }

  private kickWebKitClock(ctx: AudioContext): void {
    try {
      if (typeof ctx.createBuffer !== 'function' || typeof ctx.createBufferSource !== 'function') {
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
