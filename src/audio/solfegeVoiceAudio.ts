import type { SolfegeSyllable } from '../utils/leadMelody';
import { midiToFreq } from '../utils/musicTheory';

const MIN_VOCAL_MIDI = 48; // C3
const MAX_VOCAL_MIDI = 84; // C6
const LEGATO_FADE_SEC = 0.018;
const NOTE_RELEASE_SEC = 0.048;
const STOP_ALL_RELEASE_SEC = 0.025;
const VIBRATO_RATE_HZ = 5.2;
const VIBRATO_DELAY_SEC = 0.22;
const VIBRATO_DEPTH_RATIO = 0.0046; // ~8 cents natural vocal shimmer

interface FormantSpec {
  f: number;
  q: number;
  gain: number;
}

const VOWEL_FORMANTS: Record<'o' | 'e' | 'i' | 'a', readonly FormantSpec[]> = {
  // Warm rounded /o/ for "do", "sol"
  o: [
    { f: 460, q: 5.2, gain: 1.0 },
    { f: 880, q: 6.0, gain: 0.52 },
    { f: 2450, q: 8.0, gain: 0.12 },
    { f: 3250, q: 9.0, gain: 0.06 },
  ],
  // Open bright /e/ for "re"
  e: [
    { f: 530, q: 5.0, gain: 0.92 },
    { f: 1850, q: 6.2, gain: 0.44 },
    { f: 2550, q: 8.0, gain: 0.16 },
    { f: 3450, q: 9.0, gain: 0.07 },
  ],
  // Clear forward /i/ for "mi", "si"
  i: [
    { f: 320, q: 5.0, gain: 0.96 },
    { f: 2280, q: 6.4, gain: 0.36 },
    { f: 3050, q: 8.2, gain: 0.15 },
    { f: 3650, q: 9.0, gain: 0.06 },
  ],
  // Full resonant /a/ for "fa", "la"
  a: [
    { f: 740, q: 4.8, gain: 0.95 },
    { f: 1180, q: 5.8, gain: 0.58 },
    { f: 2600, q: 8.0, gain: 0.14 },
    { f: 3400, q: 9.0, gain: 0.06 },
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

function foldMidiToVocalRange(midi: number): number {
  let m = Math.round(midi);
  while (m < MIN_VOCAL_MIDI) m += 12;
  while (m > MAX_VOCAL_MIDI) m -= 12;
  return m;
}

/**
 * Generates a warm Rosenberg-inspired glottal periodic waveform (rich yet smooth
 * upper harmonics, avoiding harsh sawtooth buzz).
 */
function createGlottalWave(ctx: AudioContext): PeriodicWave {
  const harmonics = 28;
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);
  for (let n = 1; n <= harmonics; n++) {
    // Rosenberg glottal slope roll-off with soft low-mid body
    const rolloff = 1 / Math.pow(n, 1.32);
    const tilt = Math.exp(-n * 0.045);
    imag[n] = rolloff * tilt;
    real[n] = (n % 2 === 0 ? -0.18 : 0.12) * rolloff * tilt;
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
    // Slight pinkish warmth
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
 * Hardware-clock-synchronized monophonic vocal solfege synthesizer.
 * Shares `pianoAudio.getAudioContext()` so every sung syllable (`do/re/mi/fa/sol/la/si`)
 * locks sample-accurately to the lead piano melody with zero drift or chord stacking.
 */
class SolfegeVoiceAudioEngine {
  private ctx: AudioContext | null = null;
  private ownsContext = false;
  private masterGain: GainNode | null = null;
  private glottalWave: PeriodicWave | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private volume = 0.72;

  private currentVoice: ActiveVocalVoice | null = null;
  private readonly allVoices = new Set<ActiveVocalVoice>();

  /**
   * Initializes or attaches to the shared piano AudioContext. Safe to call on
   * iPadOS Safari where contexts may transition into `'interrupted'`.
   */
  ensureStarted(sharedContext?: AudioContext | null): void {
    if (sharedContext && sharedContext.state !== 'closed') {
      if (this.ctx !== sharedContext) {
        this.stopAll();
        this.teardownMasterBus();
        this.releaseOwnedContext();
        this.ctx = sharedContext;
        this.ownsContext = false;
        this.buildAssets(sharedContext);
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
      this.buildAssets(this.ctx);
    }

    if (
      this.ctx.state === 'suspended' ||
      (this.ctx.state as string) === 'interrupted'
    ) {
      void this.ctx.resume().catch(() => {});
    }
  }

  private buildAssets(ctx: AudioContext): void {
    try {
      this.glottalWave = createGlottalWave(ctx);
      this.noiseBuffer = createNoiseBuffer(ctx, 0.25);
      const master = ctx.createGain();
      master.gain.setValueAtTime(this.volume * 0.42, ctx.currentTime);
      master.connect(ctx.destination);
      this.masterGain = master;
    } catch {
      this.glottalWave = null;
      this.noiseBuffer = null;
      this.masterGain = null;
    }
  }

  setVolume(volume: number): void {
    this.volume = clamp(volume, 0, 1);
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state === 'closed') return;
    try {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(this.volume * 0.42, now, 0.02);
    } catch {
      // ignore
    }
  }

  /**
   * Schedules a single sung solfege syllable strictly in monophonic legato mode.
   * Any previous active voice smoothly fades out over 18ms at `when`.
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
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ensureStarted();
    }
    const ctx = this.ctx;
    const master = this.masterGain;
    const wave = this.glottalWave;
    if (!ctx || !master || !wave || ctx.state === 'closed') return;

    if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
      void ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const startAt =
      when !== undefined && Number.isFinite(when) ? Math.max(now, when) : now;
    const durSec = clamp(durationSec, 0.08, 12);
    const velGain = clamp(velocity, 0.15, 1.0);
    const foldedMidi = foldMidiToVocalRange(midi);
    const freq = midiToFreq(foldedMidi);

    // Strictly monophonic: crossfade out the previous syllable right at `startAt`.
    if (this.currentVoice && !this.currentVoice.cleaned) {
      this.fadeOutVoiceAt(this.currentVoice, startAt, LEGATO_FADE_SEC);
      this.currentVoice = null;
    }

    const sources: AudioScheduledSourceNode[] = [];
    const nodes: AudioNode[] = [];

    const outputGain = ctx.createGain();
    outputGain.gain.setValueAtTime(0.0001, startAt);
    outputGain.connect(master);
    nodes.push(outputGain);

    // Primary Rosenberg glottal source
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(wave);
    // Tiny consonant-to-vowel pitch scoop on dental/liquid onsets for naturalness
    if (syllable === 'do' || syllable === 're' || syllable === 'la') {
      osc.frequency.setValueAtTime(freq * 0.975, startAt);
      osc.frequency.exponentialRampToValueAtTime(freq, startAt + 0.032);
    } else {
      osc.frequency.setValueAtTime(freq, startAt);
    }
    sources.push(osc);
    nodes.push(osc);

    // Subtle delayed vibrato (5.2 Hz, 0.22s delay)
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

    // Formant filterbank bus
    const formantSum = ctx.createGain();
    formantSum.gain.setValueAtTime(1.0, startAt);
    formantSum.connect(outputGain);
    nodes.push(formantSum);

    // Slight upper-register warmth scaling so C5–C6 never sounds shrill
    const registerScale = foldedMidi > 72 ? 1 - (foldedMidi - 72) * 0.026 : 1;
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

    // Gentle breathiness layer for airy realism
    if (this.noiseBuffer) {
      const breath = ctx.createBufferSource();
      breath.buffer = this.noiseBuffer;
      breath.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(vowel === 'i' ? 2400 : 1400, startAt);
      bp.Q.setValueAtTime(1.4, startAt);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.032, startAt);
      breath.connect(bp);
      bp.connect(bg);
      bg.connect(outputGain);
      sources.push(breath);
      nodes.push(breath, bp, bg);
    }

    // Consonant attack cue tailored per syllable
    const attackSec = this.scheduleConsonantOnset(
      ctx,
      syllable,
      startAt,
      velGain,
      outputGain,
      sources,
      nodes,
    );

    // Smooth syllable vowel amplitude envelope
    const peakGain = (0.34 + 0.66 * velGain) * (syllable === 'mi' || syllable === 'si' ? 0.92 : 1.0);
    const vowelEnd = startAt + durSec;
    const stopAt = vowelEnd + NOTE_RELEASE_SEC + 0.025;
    const peakAt = startAt + attackSec;

    outputGain.gain.linearRampToValueAtTime(
      peakGain,
      Math.min(vowelEnd, peakAt),
    );
    if (durSec > attackSec + 0.06) {
      outputGain.gain.setTargetAtTime(peakGain * 0.86, peakAt + 0.01, 0.14);
    }
    outputGain.gain.setValueAtTime(Math.max(0.0001, peakGain * 0.82), Math.max(peakAt, vowelEnd - 0.012));
    outputGain.gain.exponentialRampToValueAtTime(0.0001, vowelEnd + NOTE_RELEASE_SEC);

    const voice: ActiveVocalVoice = {
      noteId: noteId ?? null,
      startedAt: startAt,
      endAt: stopAt,
      outputGain,
      sources,
      nodes,
      released: false,
      cleaned: false,
    };
    this.currentVoice = voice;
    this.allVoices.add(voice);

    // Start and schedule stop ONLY for the continuous vocal sources not yet started.
    const continuousCount = this.noiseBuffer ? 3 : 2;
    for (let i = 0; i < continuousCount && i < sources.length; i++) {
      try {
        sources[i].start(startAt);
        sources[i].stop(stopAt);
      } catch {
        // ignore
      }
    }

    osc.onended = () => {
      this.cleanupVoice(voice);
    };
  }

  private scheduleConsonantOnset(
    ctx: AudioContext,
    syllable: SolfegeSyllable,
    startAt: number,
    velGain: number,
    target: AudioNode,
    sources: AudioScheduledSourceNode[],
    nodes: AudioNode[],
  ): number {
    const noise = this.noiseBuffer;

    if (syllable === 'do' && noise) {
      // Soft dental plosive (18ms)
      const dur = 0.018;
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2100, startAt);
      bp.Q.setValueAtTime(2.4, startAt);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, startAt);
      g.gain.linearRampToValueAtTime(0.22 * velGain, startAt + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(target);
      src.start(startAt);
      src.stop(startAt + dur + 0.008);
      sources.push(src);
      nodes.push(src, bp, g);
      return 0.024;
    }

    if (syllable === 're' && noise) {
      // Light liquid tap (22ms)
      const dur = 0.022;
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450, startAt);
      bp.Q.setValueAtTime(3.2, startAt);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, startAt);
      g.gain.linearRampToValueAtTime(0.14 * velGain, startAt + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(target);
      src.start(startAt);
      src.stop(startAt + dur + 0.008);
      sources.push(src);
      nodes.push(src, bp, g);
      return 0.028;
    }

    if (syllable === 'mi') {
      // Warm nasal /m/ hum swell (30ms)
      const dur = 0.032;
      const hum = ctx.createOscillator();
      hum.type = 'sine';
      hum.frequency.setValueAtTime(310, startAt);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, startAt);
      g.gain.linearRampToValueAtTime(0.18 * velGain, startAt + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
      hum.connect(g);
      g.connect(target);
      hum.start(startAt);
      hum.stop(startAt + dur + 0.008);
      sources.push(hum);
      nodes.push(hum, g);
      return 0.034;
    }

    if (syllable === 'fa' && noise) {
      // Soft labiodental fricative (28ms)
      const dur = 0.028;
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3800, startAt);
      bp.Q.setValueAtTime(2.0, startAt);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, startAt);
      g.gain.linearRampToValueAtTime(0.16 * velGain, startAt + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(target);
      src.start(startAt);
      src.stop(startAt + dur + 0.008);
      sources.push(src);
      nodes.push(src, bp, g);
      return 0.03;
    }

    if ((syllable === 'sol' || syllable === 'si') && noise) {
      // Crisp gentle sibilant (32ms)
      const dur = 0.032;
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(syllable === 'si' ? 5900 : 5400, startAt);
      bp.Q.setValueAtTime(2.8, startAt);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, startAt);
      g.gain.linearRampToValueAtTime(0.14 * velGain, startAt + 0.007);
      g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(target);
      src.start(startAt);
      src.stop(startAt + dur + 0.008);
      sources.push(src);
      nodes.push(src, bp, g);
      return 0.034;
    }

    // `la` lateral gentle onset (24ms)
    return 0.026;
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
    const stopAt = at + fadeSec + 0.015;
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

  private teardownMasterBus(): void {
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // ignore
      }
      this.masterGain = null;
    }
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
    this.teardownMasterBus();
    this.releaseOwnedContext();
    this.ctx = null;
  }
}

export const solfegeVoiceAudio = new SolfegeVoiceAudioEngine();
