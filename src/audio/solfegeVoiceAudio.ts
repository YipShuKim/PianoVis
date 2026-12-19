import type { SolfegeSyllable } from '../utils/leadMelody';
import { midiToFreq } from '../utils/musicTheory';

const SOLFEGE_BASE_URL = `${import.meta.env.BASE_URL}audio/solfege/`;
const FETCH_CONCURRENCY = 3;
const FETCH_TIMEOUT_MS = 12_000;

const MIN_VOCAL_MIDI = 48; // C3
const MAX_VOCAL_MIDI = 67; // G4 (warm grounded chest/lower-mid register)
const TARGET_MEDIAN_MIDI = 56; // G#3
const LEGATO_FADE_SEC = 0.018;
const NOTE_RELEASE_SEC = 0.05;
const STOP_ALL_RELEASE_SEC = 0.026;
const VIBRATO_RATE_HZ = 5.2;
const VIBRATO_DELAY_SEC = 0.22;
const VIBRATO_DEPTH_RATIO = 0.0042;

const SYLLABLES: readonly SolfegeSyllable[] = [
  'do',
  're',
  'mi',
  'fa',
  'sol',
  'la',
  'si',
];

const SYLLABLE_SEMITONE_OFFSET: Readonly<Record<SolfegeSyllable, number>> = {
  do: 0,
  re: 2,
  mi: 4,
  fa: 5,
  sol: 7,
  la: 9,
  si: 11,
};

interface SampleJob {
  syllable: SolfegeSyllable;
  octave: 3 | 4 | 5;
  midi: number;
  url: string;
}

/** Priority order: octave 3 (warm core vocal range) -> octave 4 -> octave 5. */
const LOAD_JOBS: readonly SampleJob[] = ([3, 4, 5] as const).flatMap((octave) =>
  SYLLABLES.map((syllable) => ({
    syllable,
    octave,
    midi: (octave + 1) * 12 + SYLLABLE_SEMITONE_OFFSET[syllable],
    url: `${SOLFEGE_BASE_URL}${syllable}_${octave}.mp3`,
  })),
);

interface LoadedAnchor {
  midi: number;
  buffer: AudioBuffer;
  normGain: number;
}

/** Trim excessive unvoiced breath onsets on fricative/sibilant samples only. */
const SYLLABLE_ONSET_TRIM_SEC: Partial<Readonly<Record<SolfegeSyllable, number>>> = {
  fa: 0.055,
  sol: 0.055,
  si: 0.06,
};

interface FormantSpec {
  f: number;
  q: number;
  gain: number;
}

const VOWEL_FORMANTS: Record<'o' | 'e' | 'i' | 'a', readonly FormantSpec[]> = {
  o: [
    { f: 460, q: 5.2, gain: 1.0 },
    { f: 880, q: 6.0, gain: 0.5 },
    { f: 2450, q: 8.0, gain: 0.1 },
    { f: 3250, q: 9.0, gain: 0.05 },
  ],
  e: [
    { f: 530, q: 5.0, gain: 0.92 },
    { f: 1850, q: 6.2, gain: 0.42 },
    { f: 2550, q: 8.0, gain: 0.14 },
    { f: 3450, q: 9.0, gain: 0.06 },
  ],
  i: [
    { f: 320, q: 5.0, gain: 0.94 },
    { f: 2280, q: 6.4, gain: 0.34 },
    { f: 3050, q: 8.2, gain: 0.13 },
    { f: 3650, q: 9.0, gain: 0.05 },
  ],
  a: [
    { f: 740, q: 4.8, gain: 0.95 },
    { f: 1180, q: 5.8, gain: 0.56 },
    { f: 2600, q: 8.0, gain: 0.12 },
    { f: 3400, q: 9.0, gain: 0.05 },
  ],
};

function syllableToVowel(syllable: SolfegeSyllable): 'o' | 'e' | 'i' | 'a' {
  switch (syllable) {
    case 'do':
    case 'sol':
      return 'o';
    case 're':
      return 'e';
    case 'mi':
    case 'si':
      return 'i';
    case 'fa':
    case 'la':
      return 'a';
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

function createGlottalWave(ctx: AudioContext): PeriodicWave {
  const harmonics = 28;
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);
  for (let n = 1; n <= harmonics; n++) {
    const rolloff = 1 / Math.pow(n, 1.36);
    const tilt = Math.exp(-n * 0.05);
    imag[n] = rolloff * tilt;
    real[n] = (n % 2 === 0 ? -0.16 : 0.1) * rolloff * tilt;
  }
  return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
}

function createNoiseBuffer(ctx: AudioContext, durationSec = 0.25): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 0x51a7c3d9;
  let last = 0;
  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = (seed / 0xffffffff) * 2 - 1;
    last = (last + 0.35 * white) * 0.74;
    data[i] = last * 1.4;
  }
  return buffer;
}

interface ActiveVocalVoice {
  noteId: string | null;
  startedAt: number;
  endAt: number;
  outputGain: GainNode;
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
  released: boolean;
  cleaned: boolean;
}

/**
 * Hardware-clock-synchronized monophonic vocal solfege engine.
 * - Tier 1: Self-hosted real human solfege multi-samples (SolfeSinger, MIT License)
 *   across `C3..G4` (warm chest register with whole-octave song centering),
 *   routed through a 100% dry warm close-mic EQ + gentle compressor chain
 *   (zero ethereal reverb tail), 18ms legato crossfade, natural breath taper
 *   after 0.12s, and 50ms smooth release.
 * - Tier 2: Cleaned formant fallback synth used ONLY before MP3s finish decoding.
 */
class SolfegeVoiceAudioEngine {
  private ctx: AudioContext | null = null;
  private ownsContext = false;
  private warmthFilter: BiquadFilterNode | null = null;
  private masterGain: GainNode | null = null;
  private connectedDestination: AudioNode | null = null;
  private busNodes: AudioNode[] = [];
  private glottalWave: PeriodicWave | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private volume = 0.72;
  private songOctaveShift = 0;

  private readonly sampleAnchors = new Map<SolfegeSyllable, LoadedAnchor[]>();
  private readonly loadedJobUrls = new Set<string>();
  private loadStarted = false;
  private loadAborted = false;
  private abortControllers = new Set<AbortController>();
  private loadedCount = 0;

  private currentVoice: ActiveVocalVoice | null = null;
  private readonly allVoices = new Set<ActiveVocalVoice>();

  /** Returns number of real vocal MP3 samples currently decoded and ready. */
  getLoadedSampleCount(): number {
    return this.loadedCount;
  }

  /**
   * Computes a whole-octave shift centering the song's lead melody median
   * around `G#3` (MIDI 56) within the warm `C3..G4` (`48..67`) vocal register.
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
   * Attaches to the shared piano AudioContext and kicks off progressive loading
   * of all 21 real vocal solfege MP3s immediately (even while `suspended`).
   */
  ensureStarted(
    sharedContext?: AudioContext | null,
    sharedDestination?: AudioNode | null,
  ): void {
    if (sharedContext && sharedContext.state !== 'closed') {
      const nextDest = sharedDestination ?? sharedContext.destination;
      if (this.ctx !== sharedContext) {
        this.stopAll();
        this.abortSampleLoads();
        this.teardownMasterBus();
        this.releaseOwnedContext();
        this.sampleAnchors.clear();
        this.loadedJobUrls.clear();
        this.loadedCount = 0;
        this.loadStarted = false;
        this.ctx = sharedContext;
        this.ownsContext = false;
        this.buildAssets(sharedContext, nextDest);
      } else if (this.masterGain && this.connectedDestination !== nextDest) {
        try {
          this.masterGain.disconnect();
          this.masterGain.connect(nextDest);
          this.connectedDestination = nextDest;
        } catch {
          // ignore
        }
      }
      if (!this.loadStarted) {
        this.startProgressiveSampleLoad();
      }
      if (
        sharedContext.state === 'suspended' ||
        (sharedContext.state as string) === 'interrupted'
      ) {
        void sharedContext.resume().catch(() => {});
      }
      return;
    }

    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx = getAudioContextConstructor();
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      } catch {
        this.ctx = new AudioCtx();
      }
      this.ownsContext = true;
      this.sampleAnchors.clear();
      this.loadedJobUrls.clear();
      this.loadedCount = 0;
      this.loadStarted = false;
      this.buildAssets(this.ctx, this.ctx.destination);
    }

    if (!this.loadStarted) {
      this.startProgressiveSampleLoad();
    }

    if (
      this.ctx.state === 'suspended' ||
      (this.ctx.state as string) === 'interrupted'
    ) {
      void this.ctx.resume().catch(() => {});
    }
  }

  private buildAssets(ctx: AudioContext, destination: AudioNode): void {
    try {
      this.glottalWave = createGlottalWave(ctx);
      this.noiseBuffer = createNoiseBuffer(ctx, 0.25);

      // 100% dry de-breathed close-mic vocal chain -> optional shared master limiter
      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.setValueAtTime(125, ctx.currentTime);
      highpass.Q.setValueAtTime(0.7, ctx.currentTime);

      const chestEq = ctx.createBiquadFilter();
      chestEq.type = 'peaking';
      chestEq.frequency.setValueAtTime(280, ctx.currentTime);
      chestEq.gain.setValueAtTime(0.4, ctx.currentTime);
      chestEq.Q.setValueAtTime(0.8, ctx.currentTime);

      const presenceEq = ctx.createBiquadFilter();
      presenceEq.type = 'peaking';
      presenceEq.frequency.setValueAtTime(3200, ctx.currentTime);
      presenceEq.gain.setValueAtTime(-2.4, ctx.currentTime);
      presenceEq.Q.setValueAtTime(1.0, ctx.currentTime);

      const deEssShelf = ctx.createBiquadFilter();
      deEssShelf.type = 'highshelf';
      deEssShelf.frequency.setValueAtTime(3800, ctx.currentTime);
      deEssShelf.gain.setValueAtTime(-5.5, ctx.currentTime);

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(4400, ctx.currentTime);
      lowpass.Q.setValueAtTime(0.65, ctx.currentTime);

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-15, ctx.currentTime);
      compressor.knee.setValueAtTime(14, ctx.currentTime);
      compressor.ratio.setValueAtTime(3.0, ctx.currentTime);
      compressor.attack.setValueAtTime(0.006, ctx.currentTime);
      compressor.release.setValueAtTime(0.14, ctx.currentTime);

      const master = ctx.createGain();
      master.gain.setValueAtTime(this.volume * 0.65, ctx.currentTime);

      highpass.connect(chestEq);
      chestEq.connect(presenceEq);
      presenceEq.connect(deEssShelf);
      deEssShelf.connect(lowpass);
      lowpass.connect(compressor);
      compressor.connect(master);
      master.connect(destination);

      this.warmthFilter = highpass;
      this.masterGain = master;
      this.connectedDestination = destination;
      this.busNodes = [
        highpass,
        chestEq,
        presenceEq,
        deEssShelf,
        lowpass,
        compressor,
        master,
      ];
    } catch {
      this.glottalWave = null;
      this.noiseBuffer = null;
      this.warmthFilter = null;
      this.masterGain = null;
      this.connectedDestination = null;
      this.busNodes = [];
    }
  }

  private startProgressiveSampleLoad(): void {
    if (this.loadStarted || !this.ctx || this.ctx.state === 'closed') return;
    this.loadStarted = true;
    this.loadAborted = false;

    const targetCtx = this.ctx;
    let nextIdx = 0;

    const worker = async (): Promise<void> => {
      while (!this.loadAborted && this.ctx === targetCtx && targetCtx.state !== 'closed') {
        const idx = nextIdx++;
        if (idx >= LOAD_JOBS.length) break;
        const job = LOAD_JOBS[idx];
        await this.fetchAndDecodeSample(targetCtx, job);
      }
    };

    for (let i = 0; i < FETCH_CONCURRENCY; i++) {
      void worker();
    }
  }

  private async fetchAndDecodeSample(
    ctx: AudioContext,
    job: SampleJob,
  ): Promise<void> {
    if (this.loadedJobUrls.has(job.url)) return;
    this.loadedJobUrls.add(job.url);

    const controller = new AbortController();
    this.abortControllers.add(controller);
    const timeoutId = globalThis.setTimeout(() => {
      controller.abort();
    }, FETCH_TIMEOUT_MS);

    try {
      const response = await fetch(job.url, { signal: controller.signal });
      if (!response.ok) return;
      const arrayBuffer = await response.arrayBuffer();
      if (this.loadAborted || this.ctx !== ctx || ctx.state === 'closed') return;

      const decoded = await ctx.decodeAudioData(arrayBuffer);
      if (this.loadAborted || this.ctx !== ctx || (ctx.state as string) === 'closed') return;

      // Per-anchor decoded peak normalization to prevent loud/clipped syllables
      let peak = 0;
      const ch0 = decoded.getChannelData(0);
      for (let i = 0; i < ch0.length; i++) {
        const abs = Math.abs(ch0[i]);
        if (abs > peak) peak = abs;
      }
      const normGain = clamp(0.32 / Math.max(peak, 0.05), 0.55, 1.25);

      let list = this.sampleAnchors.get(job.syllable);
      if (!list) {
        list = [];
        this.sampleAnchors.set(job.syllable, list);
      }
      list.push({ midi: job.midi, buffer: decoded, normGain });
      list.sort((a, b) => a.midi - b.midi);
      this.loadedCount++;
    } catch {
      // Missing sample or aborted fetch gracefully falls back to another octave / synth.
      this.loadedJobUrls.delete(job.url);
    } finally {
      globalThis.clearTimeout(timeoutId);
      this.abortControllers.delete(controller);
    }
  }

  private findNearestAnchor(
    syllable: SolfegeSyllable,
    foldedMidi: number,
  ): LoadedAnchor | null {
    const list = this.sampleAnchors.get(syllable);
    if (!list || list.length === 0) return null;
    let best = list[0];
    let bestDist = Math.abs(best.midi - foldedMidi);
    for (let i = 1; i < list.length; i++) {
      const dist = Math.abs(list[i].midi - foldedMidi);
      if (dist < bestDist) {
        best = list[i];
        bestDist = dist;
      }
    }
    return best;
  }

  setVolume(volume: number): void {
    this.volume = clamp(volume, 0, 1);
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
   * Schedules a single sung solfege syllable strictly in monophonic legato mode.
   * Never stacks dead voices on a suspended/interrupted AudioContext.
   */
  singNote(
    midi: number,
    syllable: SolfegeSyllable,
    durationSec: number,
    velocity = 0.8,
    when?: number,
    noteId?: string,
  ): void {
    if (this.volume <= 0.005) return;
    const ctx = this.ctx;
    const bus = this.warmthFilter;
    if (!ctx || !bus || ctx.state === 'closed') return;

    if (!this.loadStarted) {
      this.startProgressiveSampleLoad();
    }

    if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
      void ctx.resume().catch(() => {});
    }
    // Strictly skip piling up dead voices on a suspended hardware clock.
    if (ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const startAt =
      when !== undefined && Number.isFinite(when) ? Math.max(now, when) : now;
    const durSec = clamp(durationSec, 0.08, 12);
    const velGain = clamp(velocity, 0.15, 1.0);
    const foldedMidi = foldMidiToVocalRange(midi, this.songOctaveShift);

    // Strictly monophonic: crossfade out the previous syllable right at `startAt`.
    if (this.currentVoice && !this.currentVoice.cleaned) {
      this.fadeOutVoiceAt(this.currentVoice, startAt, LEGATO_FADE_SEC);
      this.currentVoice = null;
    }

    const anchor = this.findNearestAnchor(syllable, foldedMidi);
    if (anchor) {
      this.spawnSampleVoice(
        ctx,
        bus,
        anchor,
        syllable,
        foldedMidi,
        durSec,
        velGain,
        startAt,
        noteId ?? null,
      );
      return;
    }

    // Tier 2 clean fallback synth only while real MP3s are still decoding.
    if (this.glottalWave) {
      this.spawnFallbackSynthVoice(
        ctx,
        bus,
        foldedMidi,
        syllable,
        durSec,
        velGain,
        startAt,
        noteId ?? null,
      );
    }
  }

  private spawnSampleVoice(
    ctx: AudioContext,
    bus: AudioNode,
    anchor: LoadedAnchor,
    syllable: SolfegeSyllable,
    foldedMidi: number,
    durSec: number,
    velGain: number,
    startAt: number,
    noteId: string | null,
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = anchor.buffer;
    const semitoneDiff = foldedMidi - anchor.midi;
    const rate = Math.pow(2, semitoneDiff / 12);
    src.playbackRate.setValueAtTime(rate, startAt);

    // Trim excessive breathy onset ONLY on fa / sol / si (safe guard against short buffers)
    const rawTrim = SYLLABLE_ONSET_TRIM_SEC[syllable] ?? 0;
    const offsetSec =
      rawTrim > 0 && rawTrim < anchor.buffer.duration - 0.12 ? rawTrim : 0;

    const outputGain = ctx.createGain();
    const peakGain = (0.45 + 0.35 * velGain) * anchor.normGain;
    const samplePlayableSec = Math.max(
      0.08,
      (anchor.buffer.duration - offsetSec) / rate,
    );
    const effectiveDur = Math.min(durSec, Math.max(0.08, samplePlayableSec - NOTE_RELEASE_SEC));
    const releaseStart = startAt + effectiveDur;
    const stopAt = releaseStart + NOTE_RELEASE_SEC + 0.03;

    // Smooth 10ms anti-click onset followed by a natural breath taper after 0.12s.
    outputGain.gain.setValueAtTime(0.0001, startAt);
    outputGain.gain.linearRampToValueAtTime(peakGain, startAt + 0.01);
    if (effectiveDur > 0.12) {
      outputGain.gain.setTargetAtTime(peakGain * 0.72, startAt + 0.12, 0.32);
    }
    outputGain.gain.setTargetAtTime(0.0001, releaseStart, NOTE_RELEASE_SEC / 3.5);

    src.connect(outputGain);
    outputGain.connect(bus);

    const voice: ActiveVocalVoice = {
      noteId,
      startedAt: startAt,
      endAt: stopAt,
      outputGain,
      sources: [src],
      nodes: [src, outputGain],
      released: false,
      cleaned: false,
    };
    this.currentVoice = voice;
    this.allVoices.add(voice);

    src.onended = () => {
      this.cleanupVoice(voice);
    };

    try {
      src.start(startAt, offsetSec);
      src.stop(stopAt);
    } catch {
      this.cleanupVoice(voice);
    }
  }

  private spawnFallbackSynthVoice(
    ctx: AudioContext,
    bus: AudioNode,
    foldedMidi: number,
    syllable: SolfegeSyllable,
    durSec: number,
    velGain: number,
    startAt: number,
    noteId: string | null,
  ): void {
    const wave = this.glottalWave;
    if (!wave) return;

    const freq = midiToFreq(foldedMidi);
    const sources: AudioScheduledSourceNode[] = [];
    const nodes: AudioNode[] = [];

    const outputGain = ctx.createGain();
    outputGain.gain.setValueAtTime(0.0001, startAt);
    outputGain.connect(bus);
    nodes.push(outputGain);

    // Pre-envelope consonant attack node so bursts ride cleanly inside outputGain
    const consonantAttack = this.scheduleFallbackConsonant(
      ctx,
      syllable,
      startAt,
      velGain,
      outputGain,
      nodes,
    );

    const osc = ctx.createOscillator();
    osc.setPeriodicWave(wave);
    osc.frequency.setValueAtTime(freq, startAt);
    sources.push(osc);
    nodes.push(osc);

    const vibOsc = ctx.createOscillator();
    vibOsc.type = 'sine';
    vibOsc.frequency.setValueAtTime(VIBRATO_RATE_HZ, startAt);
    const vibGain = ctx.createGain();
    vibGain.gain.setValueAtTime(0.0001, startAt);
    const vibStart = startAt + VIBRATO_DELAY_SEC;
    if (durSec > VIBRATO_DELAY_SEC + 0.08) {
      vibGain.gain.setValueAtTime(0.0001, vibStart);
      vibGain.gain.linearRampToValueAtTime(
        freq * VIBRATO_DEPTH_RATIO,
        Math.min(startAt + durSec, vibStart + 0.16),
      );
    }
    vibOsc.connect(vibGain);
    vibGain.connect(osc.frequency);
    sources.push(vibOsc);
    nodes.push(vibOsc, vibGain);

    const formantSum = ctx.createGain();
    formantSum.gain.setValueAtTime(0.46, startAt);
    formantSum.connect(outputGain);
    nodes.push(formantSum);

    const registerScale = foldedMidi > 72 ? 1 - (foldedMidi - 72) * 0.024 : 1;
    const vowel = syllableToVowel(syllable);
    const formants = VOWEL_FORMANTS[vowel];
    for (let i = 0; i < formants.length; i++) {
      const spec = formants[i];
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(spec.f, startAt);
      filter.Q.setValueAtTime(spec.q, startAt);

      const fg = ctx.createGain();
      fg.gain.setValueAtTime(spec.gain * (i >= 2 ? registerScale : 1), startAt);

      osc.connect(filter);
      filter.connect(fg);
      fg.connect(formantSum);
      nodes.push(filter, fg);
    }

    // Smooth continuous envelope (no hard setValueAtTime click before release)
    const peakGain = (0.34 + 0.66 * velGain) * (syllable === 'mi' || syllable === 'si' ? 0.92 : 1.0);
    const attackSec = consonantAttack.attackSec;
    const peakAt = Math.min(startAt + durSec, startAt + attackSec);
    const releaseStart = startAt + durSec;
    const stopAt = releaseStart + NOTE_RELEASE_SEC + 0.03;

    outputGain.gain.linearRampToValueAtTime(peakGain, peakAt);
    outputGain.gain.setTargetAtTime(0.0001, releaseStart, NOTE_RELEASE_SEC / 3.5);

    const allSources = consonantAttack.source
      ? [...sources, consonantAttack.source]
      : sources;

    const voice: ActiveVocalVoice = {
      noteId,
      startedAt: startAt,
      endAt: stopAt,
      outputGain,
      sources: allSources,
      nodes,
      released: false,
      cleaned: false,
    };
    this.currentVoice = voice;
    this.allVoices.add(voice);

    osc.onended = () => {
      this.cleanupVoice(voice);
    };

    for (let i = 0; i < sources.length; i++) {
      try {
        sources[i].start(startAt);
        sources[i].stop(stopAt);
      } catch {
        // ignore
      }
    }
  }

  private scheduleFallbackConsonant(
    ctx: AudioContext,
    syllable: SolfegeSyllable,
    startAt: number,
    velGain: number,
    target: AudioNode,
    nodes: AudioNode[],
  ): { attackSec: number; source: AudioScheduledSourceNode | null } {
    const noise = this.noiseBuffer;
    if (!noise || syllable === 'la' || syllable === 'mi') {
      return { attackSec: syllable === 'mi' ? 0.022 : 0.018, source: null };
    }

    let freq = 2100;
    let q = 2.4;
    let dur = 0.018;
    let gain = 0.14;
    if (syllable === 're') {
      freq = 1450;
      q = 3.0;
      dur = 0.02;
      gain = 0.11;
    } else if (syllable === 'fa') {
      freq = 3800;
      q = 2.0;
      dur = 0.024;
      gain = 0.12;
    } else if (syllable === 'sol' || syllable === 'si') {
      freq = syllable === 'si' ? 5800 : 5300;
      q = 2.6;
      dur = 0.028;
      gain = 0.1;
    }

    const src = ctx.createBufferSource();
    src.buffer = noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq, startAt);
    bp.Q.setValueAtTime(q, startAt);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, startAt);
    g.gain.linearRampToValueAtTime(gain * velGain, startAt + 0.004);
    g.gain.setTargetAtTime(0.0001, startAt + dur * 0.55, dur * 0.25);

    src.connect(bp);
    bp.connect(g);
    g.connect(target);
    nodes.push(src, bp, g);

    try {
      src.start(startAt);
      src.stop(startAt + dur + 0.02);
    } catch {
      return { attackSec: 0.02, source: null };
    }

    return { attackSec: dur + 0.004, source: src };
  }

  /** Smoothly stops the currently sounding lead vocal note if it matches `noteId`. */
  stopNote(noteId?: string, when?: number): void {
    const voice = this.currentVoice;
    if (!voice || voice.cleaned) return;
    if (noteId && voice.noteId !== noteId) return;
    const ctx = this.ctx;
    const stopAt =
      ctx && ctx.state !== 'closed'
        ? when !== undefined && Number.isFinite(when)
          ? Math.max(ctx.currentTime, when)
          : ctx.currentTime
        : 0;
    this.fadeOutVoiceAt(voice, stopAt, NOTE_RELEASE_SEC);
    this.currentVoice = null;
  }

  /** Immediately cancels future-scheduled vocal syllables and smoothly fades sounding voice. */
  stopAll(): void {
    this.currentVoice = null;
    const ctx = this.ctx;
    const now = ctx && ctx.state !== 'closed' ? ctx.currentTime : 0;
    const live = Array.from(this.allVoices);
    for (const voice of live) {
      if (ctx && ctx.state !== 'closed' && voice.startedAt > now + 0.0005) {
        try {
          voice.outputGain.gain.cancelScheduledValues(now);
          voice.outputGain.gain.setValueAtTime(0.0001, now);
        } catch {
          // ignore
        }
        for (const src of voice.sources) {
          try {
            src.stop(now);
          } catch {
            // ignore
          }
        }
        this.cleanupVoice(voice);
      } else {
        this.fadeOutVoiceAt(voice, now, STOP_ALL_RELEASE_SEC);
      }
    }
  }

  private fadeOutVoiceAt(voice: ActiveVocalVoice, at: number, fadeSec: number): void {
    if (voice.cleaned || voice.released) return;
    voice.released = true;
    const stopAt = at + fadeSec + 0.02;
    try {
      voice.outputGain.gain.cancelScheduledValues(at);
      voice.outputGain.gain.setTargetAtTime(0.0001, at, Math.max(0.004, fadeSec / 3.5));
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
  }

  private cleanupVoice(voice: ActiveVocalVoice): void {
    if (voice.cleaned) return;
    voice.cleaned = true;
    if (this.currentVoice === voice) {
      this.currentVoice = null;
    }
    this.allVoices.delete(voice);
    for (const node of voice.nodes) {
      try {
        node.disconnect();
      } catch {
        // ignore already disconnected nodes
      }
    }
  }

  private abortSampleLoads(): void {
    this.loadAborted = true;
    for (const controller of this.abortControllers) {
      controller.abort();
    }
    this.abortControllers.clear();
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
    this.warmthFilter = null;
    this.masterGain = null;
    this.connectedDestination = null;
    this.glottalWave = null;
    this.noiseBuffer = null;
  }

  private releaseOwnedContext(): void {
    if (this.ownsContext && this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ownsContext = false;
  }

  dispose(): void {
    this.stopAll();
    this.abortSampleLoads();
    this.teardownMasterBus();
    this.releaseOwnedContext();
    this.sampleAnchors.clear();
    this.loadedJobUrls.clear();
    this.loadedCount = 0;
    this.loadStarted = false;
    this.ctx = null;
  }
}

export const solfegeVoiceAudio = new SolfegeVoiceAudioEngine();
