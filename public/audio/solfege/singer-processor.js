/*
 * PianoVis harmonic solfege singer (AudioWorklet module + shared DSP core).
 *
 * A single continuous monophonic voice rendered by additive synthesis:
 * - harmonic amplitudes are read every 32 samples from real-singer spectral
 *   envelopes (SolfeSinger analysis in voice-bank.json), interpolated across the
 *   recorded registers, so every pitch keeps its natural formants (no resampling,
 *   no chipmunk/electronic shift), with chest-to-head tilt and F1 tuning on high
 *   notes;
 * - one phase accumulator drives all harmonics (z_k = z_1^k), so pitch glides,
 *   vibrato and vowel morphs stay perfectly phase-coherent (no crossfade combing);
 * - consonants replay analysed onset trajectories (voicing, pitch scoop, spectral
 *   shape, fricative noise bands) time-compressed for short notes and softened to
 *   a gentle micro-articulation inside a continuous vowel for legato passages;
 * - minimum-phase harmonic phases derived from the envelope, delayed ~5.1 Hz
 *   vibrato on sustained notes, subtle drift, breath taper and natural release.
 *
 * The same file is used as an AudioWorklet module, as an ES module for the
 * ScriptProcessor fallback, and by offline Node verification renders.
 */

const CTRL = 32;
const MAX_H = 96;
const HARM_MAX_HZ = 6000;
const HARM_TAPER_HZ = 4800;
const OUTPUT_SCALE = 0.09;
const LEGATO_GAP_SEC = 0.06;
const LEAD_MAX_SEC = 0.08;
const FULL_CONS_MAX_SEC = 0.07;
const RAPID_NOTE_SEC = 0.22;
const SUSTAIN_NOTE_SEC = 0.35;
const VIB_DELAY_SEC = 0.24;
const VIB_RAMP_SEC = 0.32;
const AIR_DB = -46;
const NOISE_BANDS = 8;
const SHAPE_BANDS = 16;
const PHASE_FFT = 1024;
const LN10_20 = Math.LN10 / 20;
const TWO_PI = Math.PI * 2;

const SYLLABLE_ORDER = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return x * x * (3 - 2 * x);
}

function dbToLin(db) {
  return Math.exp(db * LN10_20);
}

function mtof(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

/** In-place iterative radix-2 complex FFT. */
function fft(re, im, inverse) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i];
      re[i] = re[j];
      re[j] = t;
      t = im[i];
      im[i] = im[j];
      im[j] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < half; k++) {
        const ar = re[i + k + half];
        const ai = im[i + k + half];
        const tr = ar * cr - ai * ci;
        const ti = ar * ci + ai * cr;
        re[i + k + half] = re[i + k] - tr;
        im[i + k + half] = im[i + k] - ti;
        re[i + k] += tr;
        im[i + k] += ti;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nr;
      }
    }
  }
  if (inverse) {
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
  }
}

function makeRng(seed) {
  let s = seed >>> 0 || 0x9e3779b9;
  return function rng() {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

export class SingerCore {
  constructor(sampleRate) {
    this.sr = sampleRate;
    this.dt = CTRL / sampleRate;
    this.bank = null;
    this.queue = [];
    this.rng = makeRng(0x51a7c3d9);
    this.ctrlRemain = 0;
    this.time = 0;
    this.idle = true;

    // Harmonic oscillator state.
    this.phase = 0;
    this.inc = 0;
    this.dInc = 0;
    this.amp = new Float64Array(MAX_H + 1);
    this.dAmp = new Float64Array(MAX_H + 1);
    this.pc = new Float64Array(MAX_H + 1);
    this.ps = new Float64Array(MAX_H + 1);
    this.phFrom = new Float64Array(MAX_H + 1);
    this.phTo = new Float64Array(MAX_H + 1);
    this.kLoop = 0;
    for (let k = 0; k <= MAX_H; k++) this.pc[k] = 1;

    // Noise (fricatives + faint air) filter bank.
    this.noiseState = new Float64Array(NOISE_BANDS * 2);
    this.noiseCoef = new Float64Array(NOISE_BANDS * 5);
    this.noiseNorm = new Float64Array(NOISE_BANDS);
    this.noiseGain = new Float64Array(NOISE_BANDS);
    this.dNoiseGain = new Float64Array(NOISE_BANDS);
    this.noiseActive = false;
    this.noiseSeed = 0x2545f491;

    // Scratch.
    this.shapeDb = new Float64Array(SHAPE_BANDS);
    this.noiseDb = new Float64Array(NOISE_BANDS);
    this.fftRe = new Float64Array(PHASE_FFT);
    this.fftIm = new Float64Array(PHASE_FFT);
    this.regCur = { a: null, b: null, w: 0, low: 0 };
    this.regPrev = { a: null, b: null, w: 0, low: 0 };

    this.voice = this.makeVoice();
    this.driftPhase = [this.rng() * TWO_PI, this.rng() * TWO_PI, this.rng() * TWO_PI];
  }

  makeVoice() {
    return {
      on: false,
      id: null,
      syl: null,
      prevSyl: null,
      morphStart: 0,
      morphDur: 0,
      glideFrom: 60,
      glideTo: 60,
      glideStart: 0,
      glideDur: 0,
      noteT: 0,
      noteEnd: 0,
      noteDur: 0,
      vel: 0.8,
      levelState: 0,
      levelTarget: 0,
      levelTau: 0.004,
      gainState: 0,
      gainTau: 0.0025,
      released: false,
      relT0: 0,
      relTau: 0.03,
      onset: null,
      vibPhase: 0,
      vibDepth: 0,
      vibMax: 0,
      vibRate: 5.15,
      vibStart: 0,
      phaseMorphStart: 0,
      phaseMorphDur: 0,
      phaseMorphing: false,
    };
  }

  /** Loads the analysed voice bank (parsed voice-bank.json object). */
  setBank(json) {
    const step = json.envStepHz;
    const edges = json.shapeEdgesHz;
    const syl = {};
    let anchors = 0;
    for (const name of SYLLABLE_ORDER) {
      const list = (json.syllables[name] || []).map((a) => {
        const env = Float32Array.from(a.env);
        let low = -200;
        for (let i = Math.floor(200 / step); i <= Math.ceil(1100 / step); i++) {
          if (env[i] > low) low = env[i];
        }
        const o = a.onset;
        const nF = o.g.length;
        const d = new Float32Array(nF * SHAPE_BANDS);
        const n = new Float32Array(nF * NOISE_BANDS);
        for (let f = 0; f < nF; f++) {
          for (let b = 0; b < SHAPE_BANDS; b++) d[f * SHAPE_BANDS + b] = o.d[f][b];
          for (let b = 0; b < NOISE_BANDS; b++) n[f * NOISE_BANDS + b] = o.n[f][b];
        }
        anchors++;
        return {
          midi: a.midi,
          env,
          low,
          onset: {
            nF,
            vot: Math.min(o.vot, nF - 1),
            g: Float32Array.from(o.g),
            c: Float32Array.from(o.c),
            d,
            n,
          },
        };
      });
      list.sort((x, y) => x.midi - y.midi);
      syl[name] = list;
    }
    const noiseEdges = json.noiseEdgesHz;
    this.bank = {
      step,
      bins: json.envBins,
      maxHz: (json.envBins - 1) * step,
      frameSec: json.frameSec,
      shapeLog0: Math.log2(edges[0]),
      shapeStep: (Math.log2(edges[edges.length - 1]) - Math.log2(edges[0])) / SHAPE_BANDS,
      syl,
      anchors,
    };
    this.initNoiseBank(noiseEdges);
    return anchors;
  }

  initNoiseBank(edges) {
    const sr = this.sr;
    for (let b = 0; b < NOISE_BANDS; b++) {
      const lo = edges[b];
      const hi = Math.min(edges[b + 1], sr * 0.45);
      const fc = Math.sqrt(lo * Math.max(hi, lo * 1.2));
      const q = clamp(fc / Math.max(hi - lo, 50), 0.5, 8);
      const w0 = (TWO_PI * Math.min(fc, sr * 0.45)) / sr;
      const alpha = Math.sin(w0) / (2 * q);
      const a0 = 1 + alpha;
      const o = b * 5;
      this.noiseCoef[o] = alpha / a0;
      this.noiseCoef[o + 1] = 0;
      this.noiseCoef[o + 2] = -alpha / a0;
      this.noiseCoef[o + 3] = (-2 * Math.cos(w0)) / a0;
      this.noiseCoef[o + 4] = (1 - alpha) / a0;
      // Calibrate RMS gain on white noise.
      let z1 = 0;
      let z2 = 0;
      let acc = 0;
      const rng = makeRng(1234 + b);
      const count = 16384;
      for (let i = 0; i < count; i++) {
        const x = rng() * 2 - 1;
        const y = this.noiseCoef[o] * x + z1;
        z1 = this.noiseCoef[o + 1] * x - this.noiseCoef[o + 3] * y + z2;
        z2 = this.noiseCoef[o + 2] * x - this.noiseCoef[o + 4] * y;
        if (i > 1024) acc += y * y;
      }
      const rms = Math.sqrt(acc / (count - 1025));
      this.noiseNorm[b] = rms > 1e-9 ? 1 / rms : 0;
    }
  }

  // ---------------------------------------------------------------- events

  post(msg) {
    if (!msg || typeof msg !== 'object') return;
    switch (msg.type) {
      case 'bank':
        this.setBank(msg.bank);
        break;
      case 'note': {
        if (!Number.isFinite(msg.midi) || !Number.isFinite(msg.time) || !Number.isFinite(msg.dur)) return;
        if (!this.bank || !this.bank.syl[msg.syl] || this.bank.syl[msg.syl].length === 0) return;
        this.insert({
          kind: 'note',
          trig: msg.time - LEAD_MAX_SEC,
          T: msg.time,
          midi: msg.midi,
          syl: msg.syl,
          dur: clamp(msg.dur, 0.06, 12),
          vel: clamp(msg.vel, 0.15, 1),
          id: msg.id == null ? null : String(msg.id),
          mode: null,
        });
        break;
      }
      case 'off':
        if (!Number.isFinite(msg.time)) return;
        this.insert({ kind: 'off', trig: msg.time, T: msg.time, id: msg.id == null ? null : String(msg.id) });
        break;
      case 'stopAll':
        this.queue.length = 0;
        this.voice.onset = null;
        this.release(this.time, 0.005);
        break;
      default:
        break;
    }
  }

  insert(ev) {
    const q = this.queue;
    let i = q.length;
    while (i > 0 && q[i - 1].trig > ev.trig) i--;
    q.splice(i, 0, ev);
  }

  hasNoteStartingBy(t) {
    const q = this.queue;
    for (let i = 0; i < q.length; i++) {
      if (q[i].kind === 'note' && q[i].T <= t) return true;
    }
    return false;
  }

  /** True when an earlier queued (not yet started) note will still be sounding near `ev.T`. */
  hasQueuedPredecessor(ev) {
    const q = this.queue;
    for (let i = 0; i < q.length; i++) {
      const p = q[i];
      if (p !== ev && p.kind === 'note' && p.T < ev.T && p.T + p.dur >= ev.T - LEGATO_GAP_SEC) return true;
    }
    return false;
  }

  processDue(now) {
    const q = this.queue;
    while (q.length > 0 && q[0].trig <= now + 1e-9) {
      const ev = q.shift();
      if (ev.kind === 'note') this.handleNote(ev, now);
      else this.handleOff(ev, now);
    }
  }

  handleOff(ev, now) {
    const v = this.voice;
    if (!v.on || v.released) return;
    if (ev.id !== null && v.id !== ev.id) return;
    if (this.hasNoteStartingBy(ev.T + LEGATO_GAP_SEC)) return;
    this.release(now, v.noteDur < 0.3 ? 0.022 : 0.034);
  }

  release(now, tau) {
    const v = this.voice;
    if (!v.on) return;
    if (v.released && v.relTau <= tau) return;
    if (!v.released) v.relT0 = now;
    v.released = true;
    v.relTau = tau;
    v.levelTarget = 0;
    v.levelTau = tau;
  }

  nearestAnchor(syl, midi) {
    const list = this.bank.syl[syl];
    let best = list[0];
    for (let i = 1; i < list.length; i++) {
      if (Math.abs(list[i].midi - midi) < Math.abs(best.midi - midi)) best = list[i];
    }
    return best;
  }

  handleNote(ev, now) {
    const v = this.voice;
    const frameSec = this.bank.frameSec;
    const rapid = ev.dur < RAPID_NOTE_SEC;
    if (ev.mode === null) {
      const sounding =
        (v.on && !v.released && v.noteEnd >= ev.T - LEGATO_GAP_SEC) || this.hasQueuedPredecessor(ev);
      const anchor = this.nearestAnchor(ev.syl, ev.midi);
      if (sounding) {
        ev.mode = 'legato';
        ev.cons = rapid ? 0.024 : 0.036;
      } else {
        ev.mode = 'onset';
        const votSec = anchor.onset.vot * frameSec;
        const scale = rapid ? 0.42 : ev.dur < 0.5 ? 0.55 : 0.68;
        ev.cons = Math.min(votSec * scale, rapid ? 0.045 : FULL_CONS_MAX_SEC);
      }
      const start = ev.T - ev.cons;
      if (start > now + 1e-9) {
        ev.trig = start;
        this.insert(ev);
        return;
      }
    }
    let cons = ev.cons;
    let T = ev.T;
    if (T - now < cons) {
      cons = Math.max(0.012, T - now);
      T = now + cons;
    }
    const audible = v.on && v.levelState > 0.03;
    if (ev.mode === 'legato' && audible && !v.released) {
      this.startTransition(ev, now, T, cons, rapid ? 0.26 : 0.42, rapid);
    } else if (audible) {
      // Quick re-attack while the previous syllable is still fading.
      this.startTransition(ev, now, T, Math.max(cons, 0.03), 0.72, rapid);
    } else {
      this.startOnset(ev, now, T, cons, rapid);
    }
  }

  planOnset(ev, start, T, cons, depth, rapid, legato) {
    const anchor = this.nearestAnchor(ev.syl, ev.midi);
    const attackScale = legato ? 0.55 : rapid ? 0.6 : ev.dur > 0.5 ? 1.0 : 0.8;
    let noiseDb = legato ? (rapid ? -21 : -16) : rapid ? -9 : -6;
    if (depth > 0.6 && legato) noiseDb = -10;
    return {
      src: anchor.onset,
      start,
      T,
      cons: Math.max(cons, 1e-4),
      attackScale,
      depth,
      noiseDb,
      legato,
      done: false,
    };
  }

  setupNoteCommon(ev, T) {
    const v = this.voice;
    v.id = ev.id;
    v.noteT = T;
    v.noteDur = ev.dur;
    v.noteEnd = ev.T + ev.dur;
    v.vel = ev.vel;
    v.levelTarget = 0.55 + 0.45 * ev.vel;
    v.released = false;
    v.on = true;
    v.vibRate = 5.0 + 0.3 * this.rng();
    v.vibStart = T + VIB_DELAY_SEC;
    const high = clamp((ev.midi - 64) / 10, 0, 1);
    v.vibMax = ev.dur >= SUSTAIN_NOTE_SEC ? (ev.dur >= 0.6 ? 24 : 17) * (1 - 0.2 * high) : 0;
  }

  startOnset(ev, now, T, cons, rapid) {
    const v = this.voice;
    if (!v.on || v.levelState < 1e-4) {
      v.levelState = 0;
      v.gainState = 0;
      v.vibDepth = 0;
      for (let k = 0; k <= MAX_H; k++) this.amp[k] = 0;
    }
    this.setupNoteCommon(ev, T);
    v.syl = ev.syl;
    v.prevSyl = ev.syl;
    v.morphStart = now;
    v.morphDur = 0;
    v.glideFrom = ev.midi;
    v.glideTo = ev.midi;
    v.glideStart = now;
    v.glideDur = 0;
    v.levelTau = 0.004;
    v.gainTau = 0.0025;
    v.onset = this.planOnset(ev, now, T, cons, 1, rapid, false);
    this.computeTargetPhases(ev.syl, ev.midi);
    if (v.on && v.levelState >= 1e-4) {
      // Faint tail of the previous syllable is still sounding: keep phase continuity.
      for (let k = 0; k <= MAX_H; k++) this.phFrom[k] = Math.atan2(this.ps[k], this.pc[k]);
      v.phaseMorphStart = now;
      v.phaseMorphDur = 0.02;
      v.phaseMorphing = true;
    } else {
      for (let k = 0; k <= MAX_H; k++) {
        this.phFrom[k] = this.phTo[k];
        this.pc[k] = Math.cos(this.phTo[k]);
        this.ps[k] = Math.sin(this.phTo[k]);
      }
      v.phaseMorphing = false;
      this.inc = (TWO_PI * mtof(ev.midi)) / this.sr;
    }
  }

  startTransition(ev, now, T, cons, depth, rapid) {
    const v = this.voice;
    const fromPitch = this.glidePitch(now);
    const interval = Math.abs(ev.midi - fromPitch);
    let glideDur = clamp(0.022 + 0.0025 * interval, 0.022, 0.05);
    if (rapid) glideDur *= 0.85;
    this.setupNoteCommon(ev, T);
    v.prevSyl = v.syl || ev.syl;
    v.syl = ev.syl;
    v.morphStart = now;
    v.morphDur = Math.max(cons + 0.025, 0.035);
    v.glideFrom = fromPitch;
    v.glideTo = ev.midi;
    v.glideStart = Math.max(now, T - glideDur * 0.5);
    v.glideDur = glideDur;
    v.levelTau = depth > 0.6 ? 0.015 : 0.006;
    // Softer gain smoothing keeps legato micro-articulations from ticking.
    v.gainTau = depth > 0.6 ? 0.005 : 0.008;
    v.onset = this.planOnset(ev, now, T, cons, depth, rapid, true);
    // Phase morph from the current harmonic phases to the new vowel's phases.
    for (let k = 0; k <= MAX_H; k++) this.phFrom[k] = Math.atan2(this.ps[k], this.pc[k]);
    this.computeTargetPhases(ev.syl, ev.midi);
    v.phaseMorphStart = now;
    v.phaseMorphDur = v.morphDur;
    v.phaseMorphing = true;
  }

  // ---------------------------------------------------------- envelopes

  glidePitch(t) {
    const v = this.voice;
    if (v.glideDur <= 0 || t >= v.glideStart + v.glideDur) return v.glideTo;
    if (t <= v.glideStart) return v.glideFrom;
    const x = (t - v.glideStart) / v.glideDur;
    return v.glideFrom + (v.glideTo - v.glideFrom) * (0.5 - 0.5 * Math.cos(Math.PI * x));
  }

  register(syl, pitch, out) {
    const list = this.bank.syl[syl];
    if (pitch <= list[0].midi) {
      out.a = list[0];
      out.b = list[0];
      out.w = 0;
    } else if (pitch >= list[list.length - 1].midi) {
      out.a = list[list.length - 1];
      out.b = out.a;
      out.w = 0;
    } else {
      let i = 0;
      while (i < list.length - 2 && pitch > list[i + 1].midi) i++;
      out.a = list[i];
      out.b = list[i + 1];
      out.w = (pitch - list[i].midi) / (list[i + 1].midi - list[i].midi);
    }
    out.low = out.a.low + (out.b.low - out.a.low) * out.w;
  }

  envLookup(env, f) {
    const bank = this.bank;
    if (f >= bank.maxHz) {
      return env[bank.bins - 1] - 12 * Math.log2(f / bank.maxHz);
    }
    const x = f / bank.step;
    const i = x | 0;
    const fr = x - i;
    return env[i] + (env[i + 1] - env[i]) * fr;
  }

  regEnv(reg, f) {
    const ea = this.envLookup(reg.a.env, f);
    if (reg.w === 0) return ea;
    return ea + (this.envLookup(reg.b.env, f) - ea) * reg.w;
  }

  /** Chest-to-head adaptation: gently darkens upper partials on high notes. */
  tiltDb(f, pitch) {
    const hi = smoothstep((pitch - 61) / 13);
    if (hi <= 0 || f <= 2000) return 0;
    return -hi * 7.5 * Math.log2(f / 2000);
  }

  computeTargetPhases(syl, pitch) {
    const reg = this.regCur;
    this.register(syl, pitch, reg);
    const n = PHASE_FFT;
    const re = this.fftRe;
    const im = this.fftIm;
    const half = n >> 1;
    for (let b = 0; b <= half; b++) {
      const f = (b * this.sr) / n;
      let db = this.regEnv(reg, Math.max(f, 20)) + this.tiltDb(f, pitch);
      if (db < -90) db = -90;
      re[b] = db * LN10_20;
      im[b] = 0;
      if (b > 0 && b < half) {
        re[n - b] = re[b];
        im[n - b] = 0;
      }
    }
    fft(re, im, true);
    for (let i = 0; i < n; i++) {
      im[i] = 0;
      if (i > 0 && i < half) re[i] *= 2;
      else if (i > half) re[i] = 0;
    }
    fft(re, im, false);
    const f0 = mtof(pitch);
    for (let k = 1; k <= MAX_H; k++) {
      const pos = Math.min((k * f0 * n) / this.sr, half - 1);
      const i = pos | 0;
      const fr = pos - i;
      this.phTo[k] = im[i] + (im[i + 1] - im[i]) * fr;
    }
  }

  onsetFrame(t) {
    const o = this.voice.onset;
    if (!o || o.done) return null;
    const src = o.src;
    const frameSec = this.bank.frameSec;
    let pos;
    if (t < o.T) {
      pos = (src.vot * (t - o.start)) / o.cons;
      if (pos < 0) pos = 0;
    } else {
      pos = src.vot + (t - o.T) / (frameSec * o.attackScale);
    }
    if (pos >= src.nF - 1) {
      o.done = true;
      return null;
    }
    return pos;
  }

  // ---------------------------------------------------------- control tick

  control(t) {
    const v = this.voice;
    const te = t + this.dt;
    let kOld = this.kLoop;
    while (kOld > 0 && this.amp[kOld] === 0) kOld--;
    if (!v.on) {
      let anyAmp = false;
      for (let k = 1; k <= kOld; k++) {
        if (this.amp[k] !== 0) anyAmp = true;
        this.dAmp[k] = -this.amp[k] / CTRL;
      }
      let anyNoise = false;
      for (let b = 0; b < NOISE_BANDS; b++) {
        if (Math.abs(this.noiseGain[b]) > 1e-9) anyNoise = true;
        else this.noiseGain[b] = 0;
        this.dNoiseGain[b] = -this.noiseGain[b] / CTRL;
      }
      this.dInc = 0;
      this.kLoop = kOld;
      this.noiseActive = anyNoise;
      this.idle = !anyAmp && !anyNoise;
      return;
    }
    this.idle = false;

    // Level envelope (one-pole toward target; release uses its own tau).
    const levelAlpha = 1 - Math.exp(-this.dt / Math.max(v.levelTau, 1e-4));
    let target = v.levelTarget;
    if (!v.released && te > v.noteT + 0.3) {
      // Natural breath taper on long notes (about -2.5 dB over two seconds).
      target *= dbToLin(-2.5 * Math.min(1, (te - v.noteT - 0.3) / 2));
    }
    v.levelState += (target - v.levelState) * levelAlpha;

    // Implicit end of note (unless a legato successor is queued).
    if (!v.released && te >= v.noteEnd && !this.hasNoteStartingBy(v.noteEnd + LEGATO_GAP_SEC)) {
      this.release(te, v.noteDur < 0.3 ? 0.022 : 0.034);
    }
    if (v.released && v.levelState < 2e-4 && te - v.relT0 > 0.02) {
      v.on = false;
      v.levelState = 0;
      v.onset = null;
      this.control(t);
      return;
    }

    // Onset trajectory.
    const pos = this.onsetFrame(te);
    let gDb = 0;
    let cents = 0;
    let shapeOn = false;
    const shape = this.shapeDb;
    const noiseDb = this.noiseDb;
    const o = v.onset;
    if (pos !== null) {
      const src = o.src;
      const i = pos | 0;
      const fr = pos - i;
      const fadeIn = src.nF - 1 - src.vot > 0 ? 1 - smoothstep((pos - src.vot) / (src.nF - 1 - src.vot) * 1.25 - 0.25) : 1;
      // Legato: ease into the micro-articulation instead of dipping abruptly.
      const legWin = o.legato && pos < src.vot ? smoothstep(pos / Math.max(src.vot * 0.45, 1e-3)) : 1;
      const w = (pos < src.vot ? 1 : fadeIn) * legWin;
      const depth = o.depth;
      const g = src.g[i] + (src.g[i + 1] - src.g[i]) * fr;
      gDb = g * w * depth;
      if (!o.legato && pos >= src.vot) {
        cents = 0.5 * w * (src.c[i] + (src.c[i + 1] - src.c[i]) * fr);
      }
      const di = i * SHAPE_BANDS;
      for (let b = 0; b < SHAPE_BANDS; b++) {
        shape[b] = (src.d[di + b] + (src.d[di + SHAPE_BANDS + b] - src.d[di + b]) * fr) * w * depth;
      }
      shapeOn = true;
      const ni = i * NOISE_BANDS;
      const noiseW = pos < src.vot ? legWin : w;
      for (let b = 0; b < NOISE_BANDS; b++) {
        const nd = src.n[ni + b] + (src.n[ni + NOISE_BANDS + b] - src.n[ni + b]) * fr;
        noiseDb[b] = nd + o.noiseDb + (b === NOISE_BANDS - 1 ? -6 : 0) + 20 * Math.log10(Math.max(noiseW, 1e-3));
      }
    } else {
      for (let b = 0; b < NOISE_BANDS; b++) noiseDb[b] = -120;
    }

    // Pitch: glide + scoop + vibrato + drift + release fall.
    const pitchBase = this.glidePitch(te);
    const vibTarget = te < v.vibStart ? 0 : v.vibMax * smoothstep((te - v.vibStart) / VIB_RAMP_SEC);
    v.vibDepth += (vibTarget - v.vibDepth) * (1 - Math.exp(-this.dt / 0.05));
    v.vibPhase += TWO_PI * v.vibRate * this.dt;
    if (v.vibPhase > TWO_PI) v.vibPhase -= TWO_PI;
    const dp = this.driftPhase;
    dp[0] += TWO_PI * 0.73 * this.dt;
    dp[1] += TWO_PI * 1.37 * this.dt;
    dp[2] += TWO_PI * 3.1 * this.dt;
    const drift = 2.0 * Math.sin(dp[0]) + 1.4 * Math.sin(dp[1]) + 0.6 * Math.sin(dp[2]);
    const fall = v.released ? -18 * (1 - Math.exp(-(te - v.relT0) / 0.06)) : 0;
    const pitch = pitchBase + (cents + drift + v.vibDepth * Math.sin(v.vibPhase) + fall) / 100;
    const f0 = mtof(pitch);
    const f0Base = mtof(pitchBase);

    // Vowel morph.
    const m = v.morphDur > 0 ? smoothstep((te - v.morphStart) / v.morphDur) : 1;
    const regC = this.regCur;
    const regP = this.regPrev;
    this.register(v.syl, pitchBase, regC);
    const morphing = m < 1 && v.prevSyl !== v.syl;
    if (morphing) this.register(v.prevSyl, pitchBase, regP);
    const lowPeak = morphing ? regP.low + (regC.low - regP.low) * m : regC.low;
    const f1Tune = clamp((f0Base - 250) / 120, 0, 1);

    if (v.phaseMorphing) {
      const pm = v.phaseMorphDur > 0 ? smoothstep((te - v.phaseMorphStart) / v.phaseMorphDur) : 1;
      for (let k = 1; k <= MAX_H; k++) {
        let d = this.phTo[k] - this.phFrom[k];
        d -= TWO_PI * Math.round(d / TWO_PI);
        const ph = this.phFrom[k] + d * pm;
        this.pc[k] = Math.cos(ph);
        this.ps[k] = Math.sin(ph);
      }
      if (pm >= 1) v.phaseMorphing = false;
    }

    // Harmonic amplitudes.
    const nyq = Math.min(HARM_MAX_HZ, this.sr * 0.45);
    const kNew = Math.min(MAX_H, Math.floor(nyq / f0));
    const kBase = Math.min(MAX_H, Math.floor(nyq / f0Base));
    let normPow = 0;
    for (let k = 1; k <= kBase; k++) {
      const f = k * f0Base;
      let e = this.regEnv(regC, f);
      if (morphing) {
        const ep = this.regEnv(regP, f);
        e = ep + (e - ep) * m;
      }
      e += this.tiltDb(f, pitchBase);
      if (k === 1 && f1Tune > 0) e = Math.max(e, e + (lowPeak - 3 - e) * f1Tune);
      const a = dbToLin(e) * this.taper(f);
      normPow += 0.5 * a * a;
    }
    const norm = normPow > 1e-12 ? 1 / Math.sqrt(normPow) : 0;
    const shimmer = 1 + 0.012 * Math.sin(dp[1] * 2.3 + 0.7);
    const gainTarget = v.levelState * dbToLin(gDb) * norm * OUTPUT_SCALE * shimmer;
    v.gainState += (gainTarget - v.gainState) * (1 - Math.exp(-this.dt / v.gainTau));
    const gain = v.gainState;
    const loop = Math.max(kOld, kNew);
    const log2Shape0 = this.bank.shapeLog0;
    const shapeStep = this.bank.shapeStep;
    for (let k = 1; k <= loop; k++) {
      let targetAmp = 0;
      if (k <= kNew) {
        const f = k * f0;
        let e = this.regEnv(regC, f);
        if (morphing) {
          const ep = this.regEnv(regP, f);
          e = ep + (e - ep) * m;
        }
        e += this.tiltDb(f, pitchBase);
        if (k === 1 && f1Tune > 0) e = Math.max(e, e + (lowPeak - 3 - e) * f1Tune);
        if (shapeOn) {
          let sp = (Math.log2(f) - log2Shape0) / shapeStep - 0.5;
          if (sp < 0) sp = 0;
          if (sp > SHAPE_BANDS - 1) sp = SHAPE_BANDS - 1;
          const si = Math.min(sp | 0, SHAPE_BANDS - 2);
          const sf = sp - si;
          e += shape[si] + (shape[si + 1] - shape[si]) * sf;
        }
        targetAmp = dbToLin(e) * this.taper(f) * gain;
      }
      this.dAmp[k] = (targetAmp - this.amp[k]) / CTRL;
    }
    for (let k = loop + 1; k <= kOld; k++) this.dAmp[k] = -this.amp[k] / CTRL;
    this.kLoop = Math.max(loop, kOld);

    // Noise band gains (fricatives + faint air).
    const noiseBase = v.levelState * OUTPUT_SCALE;
    let any = false;
    for (let b = 0; b < NOISE_BANDS; b++) {
      let lin = dbToLin(noiseDb[b]);
      if (b >= 3 && b <= 6) lin += dbToLin(AIR_DB) * Math.min(1, gain / Math.max(norm * OUTPUT_SCALE, 1e-9));
      const tgt = lin * noiseBase * this.noiseNorm[b];
      this.dNoiseGain[b] = (tgt - this.noiseGain[b]) / CTRL;
      if (tgt > 1e-6 || this.noiseGain[b] > 1e-6) any = true;
    }
    this.noiseActive = any;

    const incTarget = (TWO_PI * f0) / this.sr;
    this.dInc = (incTarget - this.inc) / CTRL;
  }

  taper(f) {
    if (f <= HARM_TAPER_HZ) return 1;
    const x = (f - HARM_TAPER_HZ) / (HARM_MAX_HZ - HARM_TAPER_HZ);
    return x >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * x);
  }

  // ---------------------------------------------------------- rendering

  /** Fills `out[offset..offset+n)` with samples starting at context time `t0`. */
  render(out, t0, n, offset) {
    const base = offset || 0;
    let i = 0;
    while (i < n) {
      if (this.ctrlRemain <= 0) {
        const t = t0 + i / this.sr;
        this.time = t;
        this.processDue(t);
        this.control(t);
        this.ctrlRemain = CTRL;
      }
      const len = Math.min(n - i, this.ctrlRemain);
      if (this.idle) {
        for (let j = 0; j < len; j++) out[base + i + j] = 0;
      } else {
        this.synth(out, base + i, len);
      }
      i += len;
      this.ctrlRemain -= len;
    }
  }

  synth(out, start, len) {
    const K = this.kLoop;
    const amp = this.amp;
    const dAmp = this.dAmp;
    const pc = this.pc;
    const ps = this.ps;
    let phase = this.phase;
    let inc = this.inc;
    const dInc = this.dInc;
    const noiseOn = this.noiseActive;
    const ng = this.noiseGain;
    const dng = this.dNoiseGain;
    const nc = this.noiseCoef;
    const ns = this.noiseState;
    let seed = this.noiseSeed;
    for (let j = 0; j < len; j++) {
      inc += dInc;
      phase += inc;
      if (phase > TWO_PI) phase -= TWO_PI;
      const c1 = Math.cos(phase);
      const s1 = Math.sin(phase);
      let re = c1;
      let im = s1;
      let acc = 0;
      for (let k = 1; k <= K; k++) {
        acc += amp[k] * (pc[k] * re - ps[k] * im);
        amp[k] += dAmp[k];
        const t = re * c1 - im * s1;
        im = re * s1 + im * c1;
        re = t;
      }
      if (noiseOn) {
        seed ^= seed << 13;
        seed >>>= 0;
        seed ^= seed >>> 17;
        seed ^= seed << 5;
        seed >>>= 0;
        const x = (seed / 4294967296) * 2 - 1;
        for (let b = 0; b < NOISE_BANDS; b++) {
          const o = b * 5;
          const so = b * 2;
          const y = nc[o] * x + ns[so];
          ns[so] = nc[o + 1] * x - nc[o + 3] * y + ns[so + 1];
          ns[so + 1] = nc[o + 2] * x - nc[o + 4] * y;
          acc += y * ng[b];
          ng[b] += dng[b];
        }
      }
      out[start + j] = acc;
    }
    this.phase = phase;
    this.inc = inc;
    this.noiseSeed = seed;
    for (let k = 1; k <= K; k++) {
      if (Math.abs(amp[k]) < 1e-12) amp[k] = 0;
    }
  }
}

if (typeof registerProcessor === 'function' && typeof AudioWorkletProcessor !== 'undefined') {
  registerProcessor(
    'pianovis-solfege-singer',
    class PianoVisSolfegeSinger extends AudioWorkletProcessor {
      constructor() {
        super();
        this.core = new SingerCore(sampleRate);
        this.port.onmessage = (e) => {
          const msg = e.data;
          if (msg && msg.type === 'bank') {
            const anchors = this.core.setBank(msg.bank);
            this.port.postMessage({ type: 'ready', anchors });
          } else {
            this.core.post(msg);
          }
        };
      }

      process(_inputs, outputs) {
        const out = outputs[0] && outputs[0][0];
        if (out) this.core.render(out, currentTime, out.length, 0);
        return true;
      }
    },
  );
}
