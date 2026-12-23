import type { AudioClockSource } from '../engine/playbackEngine';
import {
  DEFAULT_DRUM_SETTINGS,
  type DrumArticulation,
  type DrumLimb,
  type DrumPieceId,
} from '../types/drums';
import {
  computeDrumStrikeDynamics,
  normalizeDrumVelocity,
} from '../utils/drumPhysics';
import { midiToDrumPiece } from '../utils/drumSticking';

export const DRUM_MAX_VOICES = 36;
const HALL_IR_SECONDS = 1.35;
const HIHAT_CHOKE_SEC = 0.025;
const STEAL_RELEASE_SEC = 0.014;
const STOP_ALL_RELEASE_SEC = 0.02;
const LATENCY_MAX_CLAMP_SEC = 0.25;
const LATENCY_PROBE_INTERVAL_MS = 50;
const LATENCY_SMOOTH_TAU_SEC = 0.6;
const VOICE_CLEANUP_SWEEP_MS = 180;
const IDLE_SUSPEND_AFTER_STOP_MS = 2300;
const IDLE_SUSPEND_AFTER_TAIL_MS = 2600;
const PENDING_INTERACTIVE_MAX_AGE_MS = 650;
const SAMPLE_FETCH_CONCURRENCY = 6;
const CORE_SAMPLE_READY_COUNT = 6;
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

const DRUM_SAMPLE_BASE_URL = `${ENV_BASE_URL}audio/drums/`;

/**
 * Self-hosted acoustic Salamander Drumkit MP3 sample filenames covering all
 * 13 canonical GM percussion pieces, with real multi-velocity layers on kick,
 * snare (including authentic ghost note), closed/open hi-hat, left crash, and ride.
 */
export const DRUM_SAMPLE_FILES = {
  kick: ['kick.mp3', 'kick-soft.mp3'],
  snare: ['snare.mp3', 'snare-mp.mp3', 'snare-ghost.mp3'],
  rimshot: ['rimshot.mp3'],
  'hihat-closed': ['hihat-closed.mp3', 'hihat-closed-soft.mp3'],
  'hihat-open': ['hihat-open.mp3', 'hihat-open-soft.mp3'],
  'hihat-pedal': ['hihat-pedal.mp3'],
  'tom-high': ['tom-high.mp3'],
  'tom-mid': ['tom-mid.mp3'],
  'tom-floor': ['tom-floor.mp3'],
  'crash-left': ['crash-left.mp3', 'crash-left-soft.mp3'],
  'crash-right': ['crash-right.mp3'],
  ride: ['ride.mp3', 'ride-soft.mp3'],
  'ride-bell': ['ride-bell.mp3'],
} as const satisfies Readonly<Record<DrumPieceId, readonly string[]>>;

const SAMPLE_LOAD_PRIORITY: readonly string[] = [
  'kick.mp3',
  'snare.mp3',
  'hihat-closed.mp3',
  'hihat-open.mp3',
  'hihat-pedal.mp3',
  'snare-mp.mp3',
  'snare-ghost.mp3',
  'kick-soft.mp3',
  'hihat-closed-soft.mp3',
  'ride.mp3',
  'crash-left.mp3',
  'tom-high.mp3',
  'tom-mid.mp3',
  'tom-floor.mp3',
  'crash-right.mp3',
  'ride-bell.mp3',
  'rimshot.mp3',
  'hihat-open-soft.mp3',
  'ride-soft.mp3',
  'crash-left-soft.mp3',
];

export const DRUM_SAMPLE_URLS: readonly string[] = SAMPLE_LOAD_PRIORITY.map(
  (file) => `${DRUM_SAMPLE_BASE_URL}${file}`,
);

/**
 * Mix balance trim per drum piece (linear gain) so all 13 pieces sit cohesively
 * like a studio-mixed acoustic kit without altering raw MP3 dynamic range.
 */
const PIECE_GAIN_TRIM: Readonly<Record<DrumPieceId, number>> = {
  kick: 0.96,
  snare: 0.98,
  rimshot: 0.92,
  'hihat-closed': 0.72,
  'hihat-open': 0.68,
  'hihat-pedal': 0.74,
  'tom-high': 0.68,
  'tom-mid': 0.66,
  'tom-floor': 0.78,
  'crash-left': 0.72,
  'crash-right': 0.70,
  ride: 0.88,
  'ride-bell': 0.76,
};

/**
 * Drummer-perspective stereo pan (`-1` left .. `+1` right), kept natural and
 * compact so mono phones and wide headphones both image cleanly.
 */
const PIECE_PAN: Readonly<Record<DrumPieceId, number>> = {
  kick: 0.0,
  snare: -0.06,
  rimshot: -0.08,
  'hihat-closed': -0.44,
  'hihat-open': -0.44,
  'hihat-pedal': -0.46,
  'tom-high': -0.14,
  'tom-mid': 0.14,
  'tom-floor': 0.40,
  'crash-left': -0.58,
  'crash-right': 0.56,
  ride: 0.46,
  'ride-bell': 0.46,
};

/** Reverb send level per piece (tight dry kick, airy room cymbals/snare). */
const PIECE_REVERB_SEND: Readonly<Record<DrumPieceId, number>> = {
  kick: 0.14,
  snare: 0.42,
  rimshot: 0.34,
  'hihat-closed': 0.22,
  'hihat-open': 0.36,
  'hihat-pedal': 0.20,
  'tom-high': 0.36,
  'tom-mid': 0.38,
  'tom-floor': 0.40,
  'crash-left': 0.48,
  'crash-right': 0.48,
  ride: 0.38,
  'ride-bell': 0.36,
};

/** Deterministic micro-variation tables for anti-machine-gun round-robin feel. */
const RR_PITCH_CENTS: readonly number[] = [0, 9, -7, 13, -11, 5, -14, 11];
const RR_GAIN_SCALE: readonly number[] = [1.0, 0.96, 1.03, 0.94, 1.02, 0.98, 0.95, 1.01];

export interface DrumNoteOnOptions {
  piece?: DrumPieceId;
  limb?: DrumLimb;
  articulation?: DrumArticulation;
  hihatOpenness?: number;
  durationSec?: number;
}

interface ActiveDrumVoice {
  id: string;
  midi: number;
  piece: DrumPieceId;
  kind: 'sample' | 'synth';
  startedAt: number;
  outputGain: GainNode;
  sources: AudioScheduledSourceNode[];
  nodesToDisconnect: AudioNode[];
  isChoking: boolean;
  isDisposed: boolean;
  cleanupDeadlineMs: number;
}

interface DecodedSampleEntry {
  buffer: AudioBuffer;
  onsetOffsetSec: number;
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

function getAudioContextConstructor(): typeof AudioContext | null {
  const g = globalThis as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

function setParamValue(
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

function fadeOutGain(
  gainParam: AudioParam,
  startAt: number,
  fadeSec: number,
): void {
  const dur = Math.max(0.004, fadeSec);
  try {
    if (typeof gainParam.cancelScheduledValues === 'function') {
      gainParam.cancelScheduledValues(startAt);
    }
    const current = Math.max(0.0001, gainParam.value || 0.0001);
    if (typeof gainParam.setValueAtTime === 'function') {
      gainParam.setValueAtTime(current, startAt);
    }
    if (typeof gainParam.exponentialRampToValueAtTime === 'function') {
      gainParam.exponentialRampToValueAtTime(0.0001, startAt + dur);
    } else if (typeof gainParam.linearRampToValueAtTime === 'function') {
      gainParam.linearRampToValueAtTime(0, startAt + dur);
    }
  } catch {
    gainParam.value = 0;
  }
}

/**
 * Measure leading MP3 decoder frame padding so real recorded transients start
 * sharply on the playback clock across Safari, Chrome, and Firefox.
 */
function detectSampleOnsetOffsetSec(buffer: AudioBuffer): number {
  const sampleRate = buffer.sampleRate || 44100;
  const maxScan = Math.min(buffer.length, Math.floor(sampleRate * 0.055));
  if (maxScan <= 0 || buffer.numberOfChannels <= 0) return 0;

  let peak = 0;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const ch = buffer.getChannelData(c);
    for (let i = 0; i < Math.min(buffer.length, Math.floor(sampleRate * 0.12)); i++) {
      const a = Math.abs(ch[i]);
      if (a > peak) peak = a;
    }
  }
  if (peak < 0.005) return 0;
  const threshold = peak * 0.04;
  const preSamples = Math.floor(sampleRate * 0.0012);
  for (let i = 0; i < maxScan; i++) {
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      if (Math.abs(buffer.getChannelData(c)[i]) >= threshold) {
        return Math.max(0, (i - preSamples) / sampleRate);
      }
    }
  }
  return 0;
}

/**
 * Create a lightweight deterministic stereo impulse response for the subtle
 * studio hall convolution send.
 */
function createDrumHallImpulse(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate || 44100;
  const length = Math.max(1, Math.floor(sr * HALL_IR_SECONDS));
  const buffer = ctx.createBuffer(2, length, sr);
  let seed = 0x51a39c2b;
  const nextRand = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const white = nextRand() * 2 - 1;
      // Gentle high-frequency air damping so cymbals stay silky rather than brittle.
      const damp = 0.25 + 0.55 * (1 - t);
      lp = lp + damp * (white - lp);
      const preDelayFade = Math.min(1, i / Math.floor(sr * 0.009));
      const decay = Math.pow(1 - t, 3.1) * Math.exp(-t * 2.4);
      data[i] = lp * preDelayFade * decay * 0.42;
    }
  }
  return buffer;
}

function createNoiseBuffer(ctx: AudioContext, durationSec = 1.2): AudioBuffer {
  const sr = ctx.sampleRate || 44100;
  const length = Math.max(1, Math.floor(sr * durationSec));
  const buffer = ctx.createBuffer(1, length, sr);
  const data = buffer.getChannelData(0);
  let seed = 0x9e3779b9;
  for (let i = 0; i < length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = (seed / 0xffffffff) * 2 - 1;
  }
  return buffer;
}

/**
 * Self-hosted acoustic drum kit Web Audio engine.
 *
 * Design invariants:
 * - Real recorded MP3 samples route straight into `sampleBusInput` with NO
 *   formant/body EQ filters stacked on top so studio mic tone stays untouched.
 * - `hihat-closed` and `hihat-pedal` trigger an immediate 25 ms choke fade on
 *   any ringing `hihat-open` voices.
 * - Multi-velocity sample selection plus deterministic round-robin pitch/gain
 *   micro-variation prevents machine-gun repetition during rolls and grooves.
 * - Graceful multi-layer synthesized fallback plays cleanly before samples
 *   finish decoding or when offline.
 */
export class DrumAudioEngine implements AudioClockSource {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sampleBusInput: GainNode | null = null;
  private synthBusInput: GainNode | null = null;
  private reverbSendGain: GainNode | null = null;
  private reverbReturnGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private volume = DEFAULT_DRUM_SETTINGS.volume;
  private reverbMix = DEFAULT_DRUM_SETTINGS.reverbMix;

  private readonly sampleMap = new Map<string, DecodedSampleEntry>();
  private readonly pendingFetches = new Map<string, Promise<DecodedSampleEntry | null>>();
  private loadQueueStarted = false;
  private samplesReadyPromise: Promise<boolean> | null = null;
  private coreSamplesReadyResolve: ((ready: boolean) => void) | null = null;

  private readonly activeVoices: ActiveDrumVoice[] = [];
  private readonly roundRobinByPiece = new Map<DrumPieceId, number>();
  private sweepTimerId: ReturnType<typeof setInterval> | null = null;
  private idleSuspendTimer: ReturnType<typeof setTimeout> | null = null;
  private lastClockReadMs = 0;
  private disposed = false;
  private readonly pendingInteractiveHits: Array<{
    midi: number;
    velocity: number;
    id: string;
    options?: DrumNoteOnOptions;
    queuedAtMs: number;
  }> = [];
  private lastLatencyProbeMs = 0;
  private smoothedLatencySec = 0;
  private fallbackStartMs = nowPerfMs();

  private initGraph(): AudioContext | null {
    if (this.ctx) return this.ctx;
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

    const masterGain = ctx.createGain();
    setParamValue(masterGain.gain, this.volume * 0.92);

    // Gentle safety limiter so dense rock choruses (crash + snare + kick) stay clean.
    let outputNode: AudioNode = masterGain;
    if (typeof ctx.createDynamicsCompressor === 'function') {
      const comp = ctx.createDynamicsCompressor();
      setParamValue(comp.threshold, -3.5);
      setParamValue(comp.knee, 8);
      setParamValue(comp.ratio, 4.5);
      setParamValue(comp.attack, 0.002);
      setParamValue(comp.release, 0.09);
      masterGain.connect(comp);
      comp.connect(ctx.destination);
      this.limiter = comp;
      outputNode = comp;
    } else {
      masterGain.connect(ctx.destination);
    }
    void outputNode;

    // Direct formant-free bus for real Salamander Drumkit recordings.
    const sampleBusInput = ctx.createGain();
    setParamValue(sampleBusInput.gain, 1.0);
    sampleBusInput.connect(masterGain);

    // Separate bus for synthesized fallback before samples finish loading.
    const synthBusInput = ctx.createGain();
    setParamValue(synthBusInput.gain, 0.88);
    synthBusInput.connect(masterGain);

    // Subtle hall convolution reverb send.
    const reverbSendGain = ctx.createGain();
    setParamValue(reverbSendGain.gain, 1.0);
    const reverbReturnGain = ctx.createGain();
    setParamValue(reverbReturnGain.gain, this.reverbMix * 0.58);
    if (typeof ctx.createConvolver === 'function') {
      const conv = ctx.createConvolver();
      conv.buffer = createDrumHallImpulse(ctx);
      reverbSendGain.connect(conv);
      conv.connect(reverbReturnGain);
      reverbReturnGain.connect(masterGain);
    }

    this.masterGain = masterGain;
    this.sampleBusInput = sampleBusInput;
    this.synthBusInput = synthBusInput;
    this.reverbSendGain = reverbSendGain;
    this.reverbReturnGain = reverbReturnGain;
    this.noiseBuffer = createNoiseBuffer(ctx, 1.1);

    return ctx;
  }

  private startCleanupSweep(): void {
    if (this.sweepTimerId !== null || typeof setInterval !== 'function') return;
    const id = setInterval(() => {
      this.sweepFinishedVoices();
    }, VOICE_CLEANUP_SWEEP_MS);
    const maybeTimer = id as unknown as { unref?: () => void };
    if (typeof maybeTimer.unref === 'function') {
      maybeTimer.unref();
    }
    this.sweepTimerId = id;
  }

  private stopCleanupSweep(): void {
    if (this.sweepTimerId !== null) {
      clearInterval(this.sweepTimerId);
      this.sweepTimerId = null;
    }
  }

  private clearIdleSuspendTimer(): void {
    if (this.idleSuspendTimer !== null) {
      clearTimeout(this.idleSuspendTimer);
      this.idleSuspendTimer = null;
    }
  }

  private scheduleIdleSuspend(delayMs = IDLE_SUSPEND_AFTER_STOP_MS): void {
    this.clearIdleSuspendTimer();
    const ctx = this.ctx;
    if (this.disposed || !ctx || ctx.state !== 'running') return;
    if (this.activeVoices.length > 0 || this.pendingInteractiveHits.length > 0) return;
    if (typeof ctx.suspend !== 'function') return;
    const id = setTimeout(() => {
      this.idleSuspendTimer = null;
      const curCtx = this.ctx;
      if (this.disposed || !curCtx || curCtx.state !== 'running') return;
      if (this.activeVoices.length > 0 || this.pendingInteractiveHits.length > 0) return;
      if (nowPerfMs() - this.lastClockReadMs < 1500) {
        this.scheduleIdleSuspend(1600);
        return;
      }
      if (typeof curCtx.suspend === 'function') {
        void curCtx.suspend().catch(() => {});
      }
    }, delayMs);
    (id as unknown as { unref?: () => void })?.unref?.();
    this.idleSuspendTimer = id;
  }

  private flushPendingInteractiveHits(): void {
    if (this.pendingInteractiveHits.length === 0) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const batch = this.pendingInteractiveHits.splice(0, this.pendingInteractiveHits.length);
    const nowMs = nowPerfMs();
    for (const req of batch) {
      if (nowMs - req.queuedAtMs > PENDING_INTERACTIVE_MAX_AGE_MS) continue;
      this.noteOn(req.midi, req.velocity, req.id, undefined, req.options);
    }
  }

  private sweepFinishedVoices(): void {
    const nowMs = nowPerfMs();
    for (let i = this.activeVoices.length - 1; i >= 0; i--) {
      const voice = this.activeVoices[i];
      if (voice.isDisposed || nowMs >= voice.cleanupDeadlineMs) {
        this.disposeVoice(voice);
        this.activeVoices.splice(i, 1);
      }
    }
    if (this.activeVoices.length === 0) {
      this.stopCleanupSweep();
      this.scheduleIdleSuspend(IDLE_SUSPEND_AFTER_TAIL_MS);
    }
  }

  private disposeVoice(voice: ActiveDrumVoice): void {
    if (voice.isDisposed) return;
    voice.isDisposed = true;
    for (const src of voice.sources) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
      try {
        src.disconnect();
      } catch {
        // already disconnected
      }
    }
    for (const node of voice.nodesToDisconnect) {
      try {
        node.disconnect();
      } catch {
        // already disconnected
      }
    }
    try {
      voice.outputGain.disconnect();
    } catch {
      // already disconnected
    }
  }

  private chokeVoicesMatching(
    predicate: (voice: ActiveDrumVoice) => boolean,
    atTime: number,
    fadeSec: number,
  ): void {
    const nowMs = nowPerfMs();
    for (const voice of this.activeVoices) {
      if (voice.isDisposed || voice.isChoking) continue;
      if (!predicate(voice)) continue;
      voice.isChoking = true;
      fadeOutGain(voice.outputGain.gain, atTime, fadeSec);
      const stopAt = atTime + fadeSec + 0.008;
      for (const src of voice.sources) {
        try {
          src.stop(stopAt);
        } catch {
          // ignore
        }
      }
      voice.cleanupDeadlineMs = Math.min(
        voice.cleanupDeadlineMs,
        nowMs + (fadeSec + 0.08) * 1000,
      );
    }
  }

  private enforceVoiceLimit(atTime: number): void {
    while (this.activeVoices.length >= DRUM_MAX_VOICES) {
      const oldest = this.activeVoices.shift();
      if (!oldest) break;
      fadeOutGain(oldest.outputGain.gain, atTime, STEAL_RELEASE_SEC);
      for (const src of oldest.sources) {
        try {
          src.stop(atTime + STEAL_RELEASE_SEC + 0.005);
        } catch {
          // ignore
        }
      }
      oldest.cleanupDeadlineMs = Math.min(
        oldest.cleanupDeadlineMs,
        nowPerfMs() + (STEAL_RELEASE_SEC + 0.05) * 1000,
      );
    }
  }

  private async fetchAndDecodeSample(fileName: string): Promise<DecodedSampleEntry | null> {
    if (this.sampleMap.has(fileName)) {
      return this.sampleMap.get(fileName) ?? null;
    }
    const existing = this.pendingFetches.get(fileName);
    if (existing) return existing;

    const promise = (async (): Promise<DecodedSampleEntry | null> => {
      const ctx = this.ctx;
      if (!ctx || typeof fetch !== 'function') return null;
      const url = `${DRUM_SAMPLE_BASE_URL}${fileName}`;
      try {
        let response: Response | undefined;
        let cache: Cache | null = null;
        const expectedAudioHash = getExpectedAudioHash();
        if (typeof caches !== 'undefined' && typeof caches.open === 'function') {
          try {
            cache = await caches.open('pianovis-audio-v1');
            const fresh = await isCacheHashFresh(cache, AUDIO_META_URL, expectedAudioHash);
            if (fresh) {
              response = (await cache.match(url)) ?? undefined;
            }
          } catch {
            cache = null;
          }
        }
        if (!response) {
          response = await fetch(url, { cache: 'no-cache', credentials: 'same-origin' });
          if (!response.ok) return null;
          if (cache && expectedAudioHash) {
            await cache.put(url, response.clone()).catch(() => {});
            await writeStoredCacheHash(cache, AUDIO_META_URL, expectedAudioHash);
          }
          if (cache) {
            try {
              const ct = response.headers.get('content-type') || '';
              if (!ct.includes('text/html')) {
                await cache.put(url, response.clone());
              }
            } catch {
              // ignore quota errors
            }
          }
        }
        const arrayBuffer = await response.arrayBuffer();
        const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
        const entry: DecodedSampleEntry = {
          buffer: audioBuffer,
          onsetOffsetSec: detectSampleOnsetOffsetSec(audioBuffer),
        };
        this.sampleMap.set(fileName, entry);
        if (
          this.coreSamplesReadyResolve &&
          this.sampleMap.size >= CORE_SAMPLE_READY_COUNT
        ) {
          const resolve = this.coreSamplesReadyResolve;
          this.coreSamplesReadyResolve = null;
          resolve(true);
        }
        return entry;
      } catch {
        return null;
      } finally {
        this.pendingFetches.delete(fileName);
      }
    })();

    this.pendingFetches.set(fileName, promise);
    return promise;
  }

  private startSampleLoading(): void {
    if (this.loadQueueStarted) return;
    this.loadQueueStarted = true;
    this.samplesReadyPromise = new Promise<boolean>((resolve) => {
      this.coreSamplesReadyResolve = resolve;
    });

    const queue = [...SAMPLE_LOAD_PRIORITY];
    const runWorker = async (): Promise<void> => {
      while (queue.length > 0) {
        const next = queue.shift();
        if (!next) break;
        await this.fetchAndDecodeSample(next);
      }
      if (this.coreSamplesReadyResolve) {
        const resolve = this.coreSamplesReadyResolve;
        this.coreSamplesReadyResolve = null;
        resolve(this.sampleMap.size > 0);
      }
    };

    const workers = Math.min(SAMPLE_FETCH_CONCURRENCY, queue.length);
    for (let i = 0; i < workers; i++) {
      void runWorker();
    }
  }

  private selectSampleForHit(
    piece: DrumPieceId,
    normVelocity: number,
    articulation: DrumArticulation,
  ): DecodedSampleEntry | null {
    const candidates: readonly string[] = DRUM_SAMPLE_FILES[piece];
    if (candidates.length === 0) return null;

    let preferredOrder: readonly string[];
    if (piece === 'snare') {
      if (articulation === 'ghost' || normVelocity <= 0.4) {
        preferredOrder = ['snare-ghost.mp3', 'snare-mp.mp3', 'snare.mp3'];
      } else if (normVelocity <= 0.72) {
        preferredOrder = ['snare-mp.mp3', 'snare.mp3', 'snare-ghost.mp3'];
      } else {
        preferredOrder = ['snare.mp3', 'snare-mp.mp3', 'snare-ghost.mp3'];
      }
    } else if (candidates.length >= 2) {
      preferredOrder =
        normVelocity <= 0.56 ? [candidates[1], candidates[0]] : candidates;
    } else {
      preferredOrder = candidates;
    }

    for (const file of preferredOrder) {
      const entry = this.sampleMap.get(file);
      if (entry) return entry;
    }
    return null;
  }

  private nextRoundRobin(piece: DrumPieceId): number {
    const idx = this.roundRobinByPiece.get(piece) ?? 0;
    this.roundRobinByPiece.set(piece, (idx + 1) % RR_PITCH_CENTS.length);
    return idx;
  }

  private connectPannedVoice(
    ctx: AudioContext,
    outputGain: GainNode,
    piece: DrumPieceId,
    destinationBus: AudioNode,
    nodesToDisconnect: AudioNode[],
  ): void {
    let tail: AudioNode = outputGain;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      setParamValue(panner.pan, PIECE_PAN[piece] ?? 0);
      outputGain.connect(panner);
      tail = panner;
      nodesToDisconnect.push(panner);
    }
    tail.connect(destinationBus);

    if (this.reverbSendGain && this.reverbMix > 0.001) {
      const sendLevel = PIECE_REVERB_SEND[piece] ?? 0.28;
      if (sendLevel > 0.01) {
        const send = ctx.createGain();
        setParamValue(send.gain, sendLevel);
        tail.connect(send);
        send.connect(this.reverbSendGain);
        nodesToDisconnect.push(send);
      }
    }
  }

  private triggerSampleVoice(
    ctx: AudioContext,
    entry: DecodedSampleEntry,
    piece: DrumPieceId,
    normVelocity: number,
    articulation: DrumArticulation,
    id: string,
    midi: number,
    startTime: number,
  ): void {
    const rrIdx = this.nextRoundRobin(piece);
    const pitchCents =
      (RR_PITCH_CENTS[rrIdx] ?? 0) +
      (articulation === 'ghost' ? -10 : articulation === 'accent' ? 6 : 0);
    const rrGain = RR_GAIN_SCALE[rrIdx] ?? 1.0;

    // Velocity curve stays musical and expressive across ghost notes and accents.
    const velCurve = Math.pow(normVelocity, 1.32);
    const artGain =
      articulation === 'ghost'
        ? 0.62
        : articulation === 'accent'
          ? 1.12
          : 1.0;
    const peakGain = clamp(
      velCurve * (PIECE_GAIN_TRIM[piece] ?? 0.85) * rrGain * artGain,
      0.02,
      1.35,
    );

    const src = ctx.createBufferSource();
    src.buffer = entry.buffer;
    src.playbackRate.value = Math.pow(2, pitchCents / 1200);

    const outputGain = ctx.createGain();
    setParamValue(outputGain.gain, peakGain, startTime);

    const nodesToDisconnect: AudioNode[] = [];
    src.connect(outputGain);

    // Direct bus with ZERO formant/EQ filters on recorded acoustic samples.
    this.connectPannedVoice(
      ctx,
      outputGain,
      piece,
      this.sampleBusInput ?? ctx.destination,
      nodesToDisconnect,
    );

    const offset = clamp(entry.onsetOffsetSec, 0, Math.max(0, entry.buffer.duration - 0.02));
    src.start(startTime, offset);

    const durationSec = Math.max(0.25, entry.buffer.duration - offset);
    this.activeVoices.push({
      id,
      midi,
      piece,
      kind: 'sample',
      startedAt: startTime,
      outputGain,
      sources: [src],
      nodesToDisconnect,
      isChoking: false,
      isDisposed: false,
      cleanupDeadlineMs: nowPerfMs() + (durationSec + 0.25) * 1000,
    });
    this.startCleanupSweep();
  }

  private triggerSynthFallbackVoice(
    ctx: AudioContext,
    piece: DrumPieceId,
    normVelocity: number,
    id: string,
    midi: number,
    startTime: number,
  ): void {
    const vel = Math.pow(normVelocity, 1.25);
    const outputGain = ctx.createGain();
    setParamValue(outputGain.gain, vel * (PIECE_GAIN_TRIM[piece] ?? 0.8) * 0.82, startTime);

    const sources: AudioScheduledSourceNode[] = [];
    const nodesToDisconnect: AudioNode[] = [];
    const noiseBuf = this.noiseBuffer ?? createNoiseBuffer(ctx, 1.0);
    this.noiseBuffer = noiseBuf;

    let maxDur = 0.5;

    if (piece === 'kick') {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, startTime);
      osc.frequency.exponentialRampToValueAtTime(48, startTime + 0.095);
      env.gain.setValueAtTime(0.95, startTime);
      env.gain.exponentialRampToValueAtTime(0.001, startTime + 0.34);
      osc.connect(env);
      env.connect(outputGain);
      osc.start(startTime);
      osc.stop(startTime + 0.36);
      sources.push(osc);
      nodesToDisconnect.push(env);
      maxDur = 0.38;
    } else if (piece === 'snare' || piece === 'rimshot') {
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = piece === 'rimshot' ? 2800 : 1950;
      bp.Q.value = piece === 'rimshot' ? 2.4 : 0.8;
      const nEnv = ctx.createGain();
      nEnv.gain.setValueAtTime(piece === 'rimshot' ? 0.5 : 0.85, startTime);
      nEnv.gain.exponentialRampToValueAtTime(0.001, startTime + (piece === 'rimshot' ? 0.1 : 0.24));
      noise.connect(bp);
      bp.connect(nEnv);
      nEnv.connect(outputGain);
      noise.start(startTime);
      noise.stop(startTime + 0.26);
      sources.push(noise);
      nodesToDisconnect.push(bp, nEnv);

      const body = ctx.createOscillator();
      const bEnv = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(piece === 'rimshot' ? 440 : 210, startTime);
      body.frequency.exponentialRampToValueAtTime(piece === 'rimshot' ? 310 : 138, startTime + 0.06);
      bEnv.gain.setValueAtTime(0.6, startTime);
      bEnv.gain.exponentialRampToValueAtTime(0.001, startTime + 0.14);
      body.connect(bEnv);
      bEnv.connect(outputGain);
      body.start(startTime);
      body.stop(startTime + 0.16);
      sources.push(body);
      nodesToDisconnect.push(bEnv);
      maxDur = 0.28;
    } else if (piece === 'tom-high' || piece === 'tom-mid' || piece === 'tom-floor') {
      const fStart = piece === 'tom-high' ? 195 : piece === 'tom-mid' ? 148 : 98;
      const fEnd = piece === 'tom-high' ? 132 : piece === 'tom-mid' ? 102 : 64;
      const dur = piece === 'tom-floor' ? 0.6 : 0.44;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(fStart, startTime);
      osc.frequency.exponentialRampToValueAtTime(fEnd, startTime + 0.18);
      env.gain.setValueAtTime(0.9, startTime);
      env.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
      osc.connect(env);
      env.connect(outputGain);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.02);
      sources.push(osc);
      nodesToDisconnect.push(env);
      maxDur = dur + 0.05;
    } else {
      // Cymbals and hi-hats: crisp filtered metallic noise burst.
      const isOpen =
        piece === 'hihat-open' || piece === 'crash-left' || piece === 'crash-right';
      const isRide = piece === 'ride' || piece === 'ride-bell';
      const dur =
        piece === 'crash-left' || piece === 'crash-right'
          ? 1.45
          : piece === 'hihat-open'
            ? 0.9
            : isRide
              ? 0.95
              : piece === 'hihat-pedal'
                ? 0.14
                : 0.09;

      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value =
        piece === 'ride-bell' ? 4200 : isOpen ? 5600 : isRide ? 6400 : 7200;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.65, startTime);
      env.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
      noise.connect(hp);
      hp.connect(env);
      env.connect(outputGain);
      noise.start(startTime);
      noise.stop(startTime + Math.min(noiseBuf.duration, dur + 0.02));
      sources.push(noise);
      nodesToDisconnect.push(hp, env);

      if (piece === 'ride-bell') {
        const bell = ctx.createOscillator();
        const bEnv = ctx.createGain();
        bell.type = 'triangle';
        bell.frequency.value = 1720;
        bEnv.gain.setValueAtTime(0.32, startTime);
        bEnv.gain.exponentialRampToValueAtTime(0.001, startTime + 0.65);
        bell.connect(bEnv);
        bEnv.connect(outputGain);
        bell.start(startTime);
        bell.stop(startTime + 0.68);
        sources.push(bell);
        nodesToDisconnect.push(bEnv);
      }
      maxDur = dur + 0.05;
    }

    this.connectPannedVoice(
      ctx,
      outputGain,
      piece,
      this.synthBusInput ?? ctx.destination,
      nodesToDisconnect,
    );

    this.activeVoices.push({
      id,
      midi,
      piece,
      kind: 'synth',
      startedAt: startTime,
      outputGain,
      sources,
      nodesToDisconnect,
      isChoking: false,
      isDisposed: false,
      cleanupDeadlineMs: nowPerfMs() + (maxDur + 0.15) * 1000,
    });
    this.startCleanupSweep();
  }

  getAudioContext(): AudioContext | null {
    return this.ctx;
  }

  getMasterDestination(): AudioNode | null {
    return this.limiter ?? this.masterGain ?? this.ctx?.destination ?? null;
  }

  getCurrentTime(): number {
    if (this.ctx) {
      if (this.ctx.state === 'running') {
        this.lastClockReadMs = nowPerfMs();
      }
      return this.ctx.currentTime;
    }
    return (nowPerfMs() - this.fallbackStartMs) / 1000;
  }

  getOutputLatencySec(): number {
    if (!this.ctx) return 0;
    const nowMs = nowPerfMs();
    if (nowMs - this.lastLatencyProbeMs >= LATENCY_PROBE_INTERVAL_MS) {
      this.lastLatencyProbeMs = nowMs;
      const base =
        typeof this.ctx.baseLatency === 'number' && Number.isFinite(this.ctx.baseLatency)
          ? this.ctx.baseLatency
          : 0;
      const out =
        typeof (this.ctx as AudioContext & { outputLatency?: number }).outputLatency ===
          'number' &&
        Number.isFinite((this.ctx as AudioContext & { outputLatency?: number }).outputLatency)
          ? ((this.ctx as AudioContext & { outputLatency?: number }).outputLatency as number)
          : 0;
      const measured = clamp(base + out, 0, LATENCY_MAX_CLAMP_SEC);
      const dt = 0.05;
      const alpha = 1 - Math.exp(-dt / LATENCY_SMOOTH_TAU_SEC);
      this.smoothedLatencySec =
        this.smoothedLatencySec <= 0
          ? measured
          : this.smoothedLatencySec + (measured - this.smoothedLatencySec) * alpha;
    }
    return this.smoothedLatencySec;
  }

  isRunning(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  getLoadedSampleCount(): number {
    return this.sampleMap.size;
  }

  async ensureReady(): Promise<void> {
    if (this.disposed) return;
    this.clearIdleSuspendTimer();
    const ctx = this.initGraph();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Autoplay policy may defer resume until a user gesture.
      }
    }
    this.startSampleLoading();
    if (ctx.state === 'running') {
      this.flushPendingInteractiveHits();
      if (this.activeVoices.length === 0) {
        this.scheduleIdleSuspend(IDLE_SUSPEND_AFTER_STOP_MS);
      }
    }
  }

  async awaitSamplesReady(timeoutMs = 1200): Promise<boolean> {
    this.initGraph();
    this.startSampleLoading();
    if (this.sampleMap.size >= CORE_SAMPLE_READY_COUNT) return true;
    if (!this.samplesReadyPromise) return false;
    return await Promise.race([
      this.samplesReadyPromise,
      new Promise<boolean>((resolve) =>
        setTimeout(() => resolve(this.sampleMap.size > 0), Math.max(0, timeoutMs)),
      ),
    ]);
  }

  async recoverAfterBackground(_opts?: { fromGesture?: boolean }): Promise<boolean> {
    if (this.disposed) return false;
    this.clearIdleSuspendTimer();
    const ctx = this.initGraph();
    if (!ctx) return false;
    try {
      if (ctx.state !== 'running') {
        await ctx.resume();
      }
      this.startSampleLoading();
      if (ctx.state === 'running') {
        this.flushPendingInteractiveHits();
        if (this.activeVoices.length === 0) {
          this.scheduleIdleSuspend(IDLE_SUSPEND_AFTER_STOP_MS);
        }
      }
      return ctx.state === 'running';
    } catch {
      return false;
    }
  }

  setVolume(v: number): void {
    this.volume = clamp(v, 0, 1);
    if (this.masterGain && this.ctx) {
      setParamValue(this.masterGain.gain, this.volume * 0.92, this.ctx.currentTime);
    }
  }

  setReverbMix(v: number): void {
    this.reverbMix = clamp(v, 0, 1);
    if (this.reverbReturnGain && this.ctx) {
      setParamValue(this.reverbReturnGain.gain, this.reverbMix * 0.58, this.ctx.currentTime);
    }
  }

  noteOn(
    midi: number,
    velocity = 96,
    id = `drum-${midi}-${Math.round(nowPerfMs())}`,
    when?: number,
    options?: DrumNoteOnOptions,
  ): void {
    if (this.disposed) return;
    this.clearIdleSuspendTimer();
    const ctx = this.initGraph();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      const resumeP = ctx.resume();
      if ((ctx.state as string) !== 'running') {
        if (when === undefined) {
          this.pendingInteractiveHits.push({
            midi,
            velocity,
            id,
            options,
            queuedAtMs: nowPerfMs(),
          });
          void Promise.resolve(resumeP)
            .then(() => {
              if (!this.disposed && this.ctx === ctx && ctx.state === 'running') {
                this.flushPendingInteractiveHits();
              }
            })
            .catch(() => {});
        }
        return;
      }
    }
    this.startSampleLoading();

    const piece = options?.piece ?? midiToDrumPiece(midi);
    const normVelocity = normalizeDrumVelocity(velocity);
    const articulation: DrumArticulation =
      options?.articulation ??
      (piece === 'rimshot'
        ? 'cross-stick'
        : piece === 'ride-bell'
          ? 'bell'
          : piece === 'hihat-open'
            ? 'open'
            : normVelocity <= 0.36 && piece === 'snare'
              ? 'ghost'
              : normVelocity >= 0.88
                ? 'accent'
                : 'normal');

    const startTime =
      typeof when === 'number' && Number.isFinite(when)
        ? Math.max(ctx.currentTime, when)
        : ctx.currentTime;

    // Hi-hat choke group: closed or pedal hi-hat cleanly chokes open hi-hat in 25 ms.
    if (piece === 'hihat-closed' || piece === 'hihat-pedal') {
      this.chokeVoicesMatching(
        (v) => v.piece === 'hihat-open',
        startTime,
        HIHAT_CHOKE_SEC,
      );
    }

    // Subtle kick self-damp so rapid double-kicks stay punchy and mud-free.
    if (piece === 'kick') {
      this.chokeVoicesMatching(
        (v) => v.piece === 'kick' && startTime - v.startedAt > 0.04,
        startTime,
        0.045,
      );
    }

    // Keep physical dynamics helper exercised and aligned with audio articulation.
    void computeDrumStrikeDynamics(piece, velocity, articulation);

    this.enforceVoiceLimit(startTime);

    const entry = this.selectSampleForHit(piece, normVelocity, articulation);
    if (entry) {
      this.triggerSampleVoice(
        ctx,
        entry,
        piece,
        normVelocity,
        articulation,
        id,
        midi,
        startTime,
      );
    } else {
      this.triggerSynthFallbackVoice(
        ctx,
        piece,
        normVelocity,
        id,
        midi,
        startTime,
      );
    }
  }

  noteOff(midi: number, id?: string, when?: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const releaseAt =
      typeof when === 'number' && Number.isFinite(when)
        ? Math.max(ctx.currentTime, when)
        : ctx.currentTime;
    const piece = midiToDrumPiece(midi);
    // Natural acoustic drums ring freely after stick rebound; only choke open hats
    // if an explicit noteOff asks to mute a specific voice ID.
    if (piece !== 'hihat-open') return;
    if (!id) return;
    this.chokeVoicesMatching((v) => v.id === id, releaseAt, HIHAT_CHOKE_SEC);
  }

  stopAll(): void {
    this.pendingInteractiveHits.length = 0;
    const now = this.ctx?.currentTime ?? 0;
    for (const voice of this.activeVoices) {
      if (voice.isDisposed) continue;
      fadeOutGain(voice.outputGain.gain, now, STOP_ALL_RELEASE_SEC);
      for (const src of voice.sources) {
        try {
          src.stop(now + STOP_ALL_RELEASE_SEC + 0.005);
        } catch {
          // ignore
        }
      }
      voice.cleanupDeadlineMs = nowPerfMs() + 50;
    }
    this.sweepFinishedVoices();
    if (this.activeVoices.length === 0) {
      this.scheduleIdleSuspend(IDLE_SUSPEND_AFTER_STOP_MS);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearIdleSuspendTimer();
    this.stopCleanupSweep();
    this.pendingInteractiveHits.length = 0;
    for (const voice of this.activeVoices) {
      this.disposeVoice(voice);
    }
    this.activeVoices.length = 0;
    if (this.ctx && this.ctx.state !== 'closed' && typeof this.ctx.close === 'function') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}

export const drumAudio = new DrumAudioEngine();
