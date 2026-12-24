import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const rootDir = fileURLToPath(new URL('../', import.meta.url));

const { outputFiles } = buildSync({
  entryPoints: [fileURLToPath(new URL('../src/audio/violinAudio.ts', import.meta.url))],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});

const {
  ViolinAudioEngine,
  violinAudio,
  VIOLIN_MAX_VOICES,
  VIOLIN_SAMPLE_NOTES,
  VIOLIN_SPICCATO_NOTES,
  VIOLIN_PIZZICATO_NOTES,
  VIOLIN_SAMPLE_URLS,
} = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
);

const physicsBundle = buildSync({
  entryPoints: [fileURLToPath(new URL('../src/utils/violinBowPhysics.ts', import.meta.url))],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});

const {
  MAX_USABLE_BOW_FRACTION,
  computeViolinBowPhysics,
  sampleBowWeightProfile,
  buildBowGainCurve,
} = await import(
  `data:text/javascript;base64,${Buffer.from(physicsBundle.outputFiles[0].contents).toString('base64')}`
);

function createMockParam(initial = 0) {
  return {
    value: initial,
    events: [],
    setValueAtTime(value, time) {
      this.value = value;
      this.events.push(['set', value, time]);
    },
    linearRampToValueAtTime(value, time) {
      this.value = value;
      this.events.push(['linear', value, time]);
    },
    exponentialRampToValueAtTime(value, time) {
      this.value = value;
      this.events.push(['exp', value, time]);
    },
    setTargetAtTime(value, time, tau) {
      this.value = value;
      this.events.push(['target', value, time, tau]);
    },
    cancelScheduledValues(time) {
      this.events = this.events.filter((ev) => ev[2] < time);
    },
  };
}

class MockAudioContext {
  constructor() {
    this.currentTime = 2.0;
    this.sampleRate = 48000;
    this.state = 'suspended';
    this.baseLatency = 0.008;
    this.outputLatency = 0.014;
    this.destination = { kind: 'destination' };
    this.createdFilters = [];
    this.createdOscillators = [];
    this.createdGains = [];
    this.createdBufferSources = [];
    this.createdConvolvers = [];
    this.createdCompressors = [];
    this.createdPanners = [];
    this.periodicWaves = [];
    this.listeners = new Map();
    this.resumeCalls = 0;
  }

  addEventListener(type, cb) {
    const set = this.listeners.get(type) ?? new Set();
    set.add(cb);
    this.listeners.set(type, set);
  }

  removeEventListener(type, cb) {
    this.listeners.get(type)?.delete(cb);
  }

  async resume() {
    this.resumeCalls++;
    if (this.state !== 'interrupted' && this.state !== 'closed') {
      this.state = 'running';
    }
  }

  async suspend() {
    if (this.state === 'running') {
      this.state = 'suspended';
    }
  }

  async close() {
    this.state = 'closed';
  }

  createGain() {
    const g = {
      kind: 'gain',
      gain: createMockParam(1),
      connections: [],
      disconnected: false,
      connect(dest) {
        this.connections.push(dest);
        return dest;
      },
      disconnect() {
        this.disconnected = true;
      },
    };
    this.createdGains.push(g);
    return g;
  }

  createBiquadFilter() {
    const f = {
      kind: 'filter',
      type: 'lowpass',
      frequency: createMockParam(1000),
      Q: createMockParam(1),
      gain: createMockParam(0),
      connections: [],
      connect(dest) {
        this.connections.push(dest);
        return dest;
      },
      disconnect() {},
    };
    this.createdFilters.push(f);
    return f;
  }

  createOscillator() {
    const osc = {
      kind: 'oscillator',
      type: 'sine',
      periodicWave: null,
      frequency: createMockParam(440),
      detune: createMockParam(0),
      starts: [],
      stops: [],
      onended: null,
      setPeriodicWave(wave) {
        this.periodicWave = wave;
      },
      start(when = 0, offset = 0) {
        this.starts.push(offset ? [when, offset] : when);
      },
      stop(when = 0) {
        this.stops.push(when);
      },
      connect(dest) {
        return dest;
      },
      disconnect() {},
    };
    this.createdOscillators.push(osc);
    return osc;
  }

  createBuffer(channels, length, sampleRate) {
    const chData = Array.from({ length: channels }, () => new Float32Array(length));
    return {
      numberOfChannels: channels,
      length,
      sampleRate,
      duration: length / sampleRate,
      getChannelData(ch) {
        return chData[ch];
      },
    };
  }

  createBufferSource() {
    const src = {
      kind: 'bufferSource',
      buffer: null,
      loop: false,
      loopStart: 0,
      loopEnd: 0,
      playbackRate: createMockParam(1),
      detune: createMockParam(0),
      starts: [],
      stops: [],
      connections: [],
      onended: null,
      start(when = 0, offset = 0) {
        this.starts.push(offset ? [when, offset] : when);
      },
      stop(when = 0) {
        this.stops.push(when);
      },
      connect(dest) {
        this.connections.push(dest);
        return dest;
      },
      disconnect() {},
    };
    this.createdBufferSources.push(src);
    return src;
  }

  createConvolver() {
    const conv = {
      kind: 'convolver',
      normalize: true,
      buffer: null,
      connect(dest) {
        return dest;
      },
      disconnect() {},
    };
    this.createdConvolvers.push(conv);
    return conv;
  }

  createDynamicsCompressor() {
    const comp = {
      kind: 'compressor',
      threshold: createMockParam(-24),
      knee: createMockParam(30),
      ratio: createMockParam(12),
      attack: createMockParam(0.003),
      release: createMockParam(0.25),
      connect(dest) {
        return dest;
      },
      disconnect() {},
    };
    this.createdCompressors.push(comp);
    return comp;
  }

  createStereoPanner() {
    const panner = {
      kind: 'panner',
      pan: createMockParam(0),
      connections: [],
      connect(dest) {
        this.connections.push(dest);
        return dest;
      },
      disconnect() {},
    };
    this.createdPanners.push(panner);
    return panner;
  }

  createPeriodicWave(real, imag) {
    const wave = { real: Float32Array.from(real), imag: Float32Array.from(imag) };
    this.periodicWaves.push(wave);
    return wave;
  }
}

test('computeViolinBowPhysics couples long bow duration to slower bowSpeed, lower loudness/brightness, and frog-to-tip taper', () => {
  const brisk = computeViolinBowPhysics({
    durationSec: 0.45,
    velocity: 0.82,
    articulation: 'detache',
    bowDirection: 'down',
    stringIndex: 2,
  });

  const longSlow = computeViolinBowPhysics({
    durationSec: 3.5,
    velocity: 0.82,
    articulation: 'legato',
    bowDirection: 'down',
    stringIndex: 2,
  });

  assert.ok(brisk.strokeFraction >= 0.34 && brisk.strokeFraction <= 0.68);
  assert.ok(longSlow.strokeFraction > brisk.strokeFraction);
  assert.ok(longSlow.strokeFraction <= MAX_USABLE_BOW_FRACTION);

  // Long 3.5s bow must have strictly slower bow speed and quieter/warmer Helmholtz excitation
  assert.ok(longSlow.bowSpeed < brisk.bowSpeed * 0.4);
  assert.ok(
    longSlow.speedLoudnessFactor < brisk.speedLoudnessFactor &&
      longSlow.speedLoudnessFactor >= 0.48 &&
      longSlow.speedLoudnessFactor <= 0.75,
    `Expected realistic slow-bow loudness attenuation (~0.52..0.74), got ${longSlow.speedLoudnessFactor}`,
  );
  assert.ok(
    longSlow.speedBrightnessFactor < brisk.speedBrightnessFactor &&
      longSlow.speedBrightnessFactor >= 0.52 &&
      longSlow.speedBrightnessFactor <= 0.78,
    `Expected realistic slow-bow brightness softening (~0.55..0.76), got ${longSlow.speedBrightnessFactor}`,
  );

  // Down-bow (frog -> tip) tapers from heavier startWeight to lighter endWeight, stronger on long bows
  assert.ok(longSlow.startWeight > longSlow.endWeight);
  assert.ok(longSlow.taperRatio < brisk.taperRatio);
  assert.ok(sampleBowWeightProfile(0, longSlow) > sampleBowWeightProfile(1, longSlow));

  // Up-bow (tip -> frog) starts lighter at tip and swells toward middle/frog
  const upBow = computeViolinBowPhysics({
    durationSec: 2.2,
    velocity: 0.8,
    articulation: 'legato',
    bowDirection: 'up',
    stringIndex: 2,
  });
  assert.ok(upBow.endWeight > upBow.startWeight);
  assert.ok(upBow.midWeight > upBow.startWeight);
  assert.ok(upBow.taperRatio > 1.0);

  // Sul ponticello vs sul tasto bridge contact offset
  const softSlowTasto = computeViolinBowPhysics({
    durationSec: 3.0,
    velocity: 0.25,
    articulation: 'legato',
    bowDirection: 'down',
  });
  const loudFastPont = computeViolinBowPhysics({
    durationSec: 0.3,
    velocity: 0.95,
    articulation: 'marcato',
    bowDirection: 'down',
  });
  assert.ok(loudFastPont.contactZOffset > softSlowTasto.contactZOffset);
  assert.ok(softSlowTasto.contactZOffset < 0 && loudFastPont.contactZOffset > 0);

  // Physical gain curve reflects speed loudness & non-flat frog-to-tip taper
  const briskCurve = buildBowGainCurve(0.8, 0.45, brisk, 'detache', 32);
  const longCurve = buildBowGainCurve(0.8, 3.5, longSlow, 'legato', 32);
  const maxBrisk = Math.max(...briskCurve);
  const maxLong = Math.max(...longCurve);
  assert.ok(maxLong < maxBrisk * 0.75, 'Long 3.5s bow curve peak must be noticeably quieter than brisk bow');
  assert.ok(longCurve[10] > longCurve[29], 'Long down-bow curve must taper smoothly toward the tip');
});

test('all 15 self-hosted real solo violin MP3 samples exist, are valid MP3s, and stay compact (< 2.5 MB)', () => {
  assert.equal(VIOLIN_SAMPLE_NOTES.length, 15);
  assert.equal(VIOLIN_SAMPLE_URLS.length, 15);

  const violinAudioDir = join(rootDir, 'public', 'audio', 'violin');
  const attributionPath = join(violinAudioDir, 'ATTRIBUTION.md');
  assert.ok(existsSync(attributionPath), 'Missing public/audio/violin/ATTRIBUTION.md');
  const attributionText = readFileSync(attributionPath, 'utf8');
  assert.match(attributionText, /CC0 1\.0/);

  let totalBytes = 0;
  for (const note of VIOLIN_SAMPLE_NOTES) {
    const mp3Path = join(violinAudioDir, `${note}.mp3`);
    assert.ok(existsSync(mp3Path), `Missing violin sample ${mp3Path}`);
    const st = statSync(mp3Path);
    assert.ok(st.size > 20_000, `Violin sample ${note}.mp3 unexpectedly tiny (${st.size} B)`);
    totalBytes += st.size;

    const header = readFileSync(mp3Path).subarray(0, 4);
    const hasId3 = header[0] === 0x49 && header[1] === 0x44 && header[2] === 0x33;
    const hasMpegSync = header[0] === 0xff && (header[1] & 0xe0) === 0xe0;
    assert.ok(hasId3 || hasMpegSync, `Invalid MP3 header in ${note}.mp3`);
  }

  assert.ok(
    totalBytes > 400_000 && totalBytes < 2_500_000,
    `Expected total violin Arco sample pack < 2.5 MB, got ${(totalBytes / (1024 * 1024)).toFixed(2)} MB`,
  );

  // Also verify the 11 stereo spiccato & 12 stereo pizzicato CC0 recordings exist and are valid MP3s
  assert.equal(VIOLIN_SPICCATO_NOTES.length, 11);
  assert.equal(VIOLIN_PIZZICATO_NOTES.length, 12);
  let extraBytes = 0;
  for (const [prefix, list] of [
    ['spic', VIOLIN_SPICCATO_NOTES],
    ['pizz', VIOLIN_PIZZICATO_NOTES],
  ]) {
    for (const note of list) {
      const mp3Path = join(violinAudioDir, `${prefix}-${note}.mp3`);
      assert.ok(existsSync(mp3Path), `Missing violin ${prefix} sample ${mp3Path}`);
      const st = statSync(mp3Path);
      assert.ok(st.size > 8_000, `Violin ${prefix}-${note}.mp3 unexpectedly tiny (${st.size} B)`);
      extraBytes += st.size;
      const header = readFileSync(mp3Path).subarray(0, 4);
      const hasId3 = header[0] === 0x49 && header[1] === 0x44 && header[2] === 0x33;
      const hasMpegSync = header[0] === 0xff && (header[1] & 0xe0) === 0xe0;
      assert.ok(hasId3 || hasMpegSync, `Invalid MP3 header in ${prefix}-${note}.mp3`);
    }
  }
  assert.ok(
    extraBytes > 200_000 && extraBytes < 1_000_000,
    `Expected extra spic+pizz pack compact (< 1 MB), got ${(extraBytes / 1024).toFixed(1)} KB`,
  );
});

test('violinAudio singleton operates safely in headless Node without browser AudioContext', async () => {
  assert.ok(violinAudio instanceof ViolinAudioEngine);
  assert.equal(violinAudio.isRunning(), false);
  assert.equal(violinAudio.getOutputLatencySec(), 0);
  const t0 = violinAudio.getCurrentTime();
  assert.ok(Number.isFinite(t0) && t0 >= 0);

  await violinAudio.ensureReady();
  violinAudio.setMasterVolume(0.65);
  violinAudio.setReverbMix(0.35);
  assert.equal(violinAudio.getMasterVolume(), 0.65);
  assert.equal(violinAudio.getReverbMix(), 0.35);

  violinAudio.noteOn(69, 0.8, undefined, { articulation: 'legato', vibratoDepth: 0.5 });
  violinAudio.noteOff(69);
  violinAudio.cancelScheduled();
  violinAudio.stopAll();
});

test('ensureReady initializes dual-bus graph, stereo hall IR, limiter, and unlocks WebKit', async (t) => {
  const prevAudioCtx = globalThis.AudioContext;
  let lastCreatedCtx = null;
  globalThis.AudioContext = class extends MockAudioContext {
    constructor() {
      super();
      lastCreatedCtx = this;
    }
  };

  const engine = new ViolinAudioEngine();
  t.after(() => {
    engine.dispose();
    globalThis.AudioContext = prevAudioCtx;
  });

  assert.equal(engine.isRunning(), false);
  await engine.ensureReady();

  assert.ok(lastCreatedCtx, 'AudioContext should be instantiated on ensureReady');
  assert.equal(engine.isRunning(), true);
  assert.equal(engine.getCurrentTime(), 2.0);
  assert.ok(Math.abs(engine.getOutputLatencySec() - 0.022) < 1e-6);
  assert.equal(lastCreatedCtx.resumeCalls, 1);

  // Verify 1-sample silent kick buffer was played for iOS/Safari unlock
  assert.equal(lastCreatedCtx.createdBufferSources.length, 1);
  assert.equal(lastCreatedCtx.createdBufferSources[0].buffer.length, 1);

  // Verify stereo concert-hall impulse response buffer
  assert.equal(lastCreatedCtx.createdConvolvers.length, 1);
  const ir = lastCreatedCtx.createdConvolvers[0].buffer;
  assert.equal(ir.numberOfChannels, 2);
  let energyL = 0;
  let energyR = 0;
  const chL = ir.getChannelData(0);
  const chR = ir.getChannelData(1);
  for (let i = 0; i < ir.length; i++) {
    assert.ok(Number.isFinite(chL[i]) && Number.isFinite(chR[i]));
    energyL += chL[i] * chL[i];
    energyR += chR[i] * chR[i];
  }
  assert.ok(energyL > 0.1 && energyR > 0.1);
  assert.ok(lastCreatedCtx.createdCompressors.length >= 1);

  // Verify interrupted iOS context recovery rebuilds cleanly
  const firstCtx = lastCreatedCtx;
  firstCtx.state = 'interrupted';
  assert.equal(engine.isRunning(), false);
  await engine.ensureReady();
  assert.notEqual(lastCreatedCtx, firstCtx);
  assert.equal(engine.isRunning(), true);
});

test('real sample path bypasses synthetic formants, loops long notes, and scales loudness by bow speed', (t) => {
  const ctx = new MockAudioContext();
  ctx.state = 'running';
  const engine = new ViolinAudioEngine(ctx);
  t.after(() => engine.dispose());

  // Inject mock decoded buffers for A4 (69) and E5 (76)
  const mockBuf = ctx.createBuffer(1, 48000 * 5, 48000);
  engine.registerSampleBuffer('A4', mockBuf);
  engine.registerSampleBuffer('E5', mockBuf);
  assert.equal(engine.getLoadedSampleCount(), 2);

  // 1. Short brisk B4 (71 -> +2 semitones from A4=69): sample voice, loop=false, Q <= 0.70, routed to sampleBusInput
  const bufSrcBefore = ctx.createdBufferSources.length;
  const pannerBefore = ctx.createdPanners.length;
  const filterBefore = ctx.createdFilters.length;
  engine.noteOn(71, 0.85, 2.0, {
    articulation: 'detache',
    durationSec: 0.45,
    bowDirection: 'down',
    stringIndex: 2,
  });

  const shortVoice = [...engine.allVoices].at(-1);
  assert.equal(shortVoice.kind, 'sample');
  const shortSrc = ctx.createdBufferSources[bufSrcBefore];
  assert.ok(Math.abs(shortSrc.playbackRate.value - Math.pow(2, 2 / 12)) < 1e-6);
  assert.equal(shortSrc.loop, false);

  const shortFilter = ctx.createdFilters[filterBefore];
  assert.ok(shortFilter.Q.value <= 0.7, `Sample warmth filter Q must be <= 0.70 (got ${shortFilter.Q.value})`);
  const shortPanner = ctx.createdPanners[pannerBefore];
  assert.ok(
    shortPanner.connections.includes(engine.sampleBusInput),
    'Real violin sample must route directly into sampleBusInput, bypassing synthetic resonant formants',
  );
  assert.ok(!shortPanner.connections.includes(engine.synthBodyInput));
  engine.noteOff(71, 2.45);

  // 2. Long 4.2s sustained E5 (76): loop=true with clean steady-state loop points, and lower bow-speed peakAmp!
  const bufSrcBeforeLong = ctx.createdBufferSources.length;
  engine.noteOn(76, 0.85, 3.0, {
    articulation: 'legato',
    durationSec: 4.2,
    bowDirection: 'down',
    stringIndex: 3,
    vibratoDepth: 0,
  });
  const longVoice = [...engine.allVoices].at(-1);
  const longSrc = ctx.createdBufferSources[bufSrcBeforeLong];
  assert.equal(longVoice.kind, 'sample');
  assert.equal(longSrc.loop, true);
  assert.ok(longSrc.loopStart > 1.0 && longSrc.loopEnd > 3.5);
  assert.ok(
    longVoice.peakAmp < shortVoice.peakAmp * 0.78,
    `Long 4.2s slow bow must be physically quieter (${longVoice.peakAmp}) than brisk 0.45s bow (${shortVoice.peakAmp})`,
  );

  // 3. Pizzicato still uses plucked physical model cleanly even when bowed samples are loaded
  engine.noteOn(69, 0.8, 3.5, { articulation: 'pizzicato', durationSec: 0.3 });
  const pizzVoice = [...engine.allVoices].at(-1);
  assert.equal(pizzVoice.kind, 'synth');
});

test('synth fallback path, vibrato gating, volume, reverbMix, cancelScheduled, stopAll, and 24-voice polyphony work cleanly', (t) => {
  const ctx = new MockAudioContext();
  ctx.state = 'running';
  ctx.currentTime = 10.0;
  const engine = new ViolinAudioEngine(ctx);
  t.after(() => engine.dispose());

  engine.setMasterVolume(1.5);
  assert.equal(engine.getMasterVolume(), 1);
  engine.setMasterVolume(0.8);
  assert.equal(engine.getMasterVolume(), 0.8);
  engine.setReverbMix(0.35);
  assert.equal(engine.getReverbMix(), 0.35);

  // Vibrato gating on synth fallback
  const oscBeforeOpen = ctx.createdOscillators.length;
  engine.noteOn(69, 0.8, 10.0, { articulation: 'detache', vibratoDepth: 0 });
  assert.equal(ctx.createdOscillators.length - oscBeforeOpen, 2);
  engine.noteOff(69, 10.3);

  const oscBeforeVib = ctx.createdOscillators.length;
  engine.noteOn(74, 0.85, 10.5, { articulation: 'legato', vibratoDepth: 0.75, durationSec: 1.2 });
  assert.equal(ctx.createdOscillators.length - oscBeforeVib, 3);
  engine.noteOff(74, 11.7);

  engine.stopAll();

  // Lookahead repeated notes
  ctx.currentTime = 15.0;
  const oscStartIdx = ctx.createdOscillators.length;
  engine.noteOn(76, 0.8, 15.02, { articulation: 'detache', durationSec: 0.1 });
  engine.noteOff(76, 15.12);
  engine.noteOn(76, 0.8, 15.12, { articulation: 'detache', durationSec: 0.1 });
  engine.noteOff(76, 15.22);
  assert.ok(ctx.createdOscillators[oscStartIdx].stops.every((s) => s >= 15.12));
  engine.stopAll();

  // cancelScheduled keeps active manual note while removing future note
  ctx.currentTime = 20.0;
  engine.noteOn(62, 0.75, 20.0, { articulation: 'legato' });
  engine.noteOn(69, 0.75, 20.5, { articulation: 'detache' });
  engine.cancelScheduled();
  assert.equal(engine.allVoices.size, 1);

  // 24-voice polyphony cap
  assert.equal(VIOLIN_MAX_VOICES, 24);
  for (let i = 0; i < 34; i++) {
    ctx.currentTime = 30.0 + i * 0.01;
    engine.noteOn(55 + (i % 25), 0.7, ctx.currentTime, { articulation: 'legato' });
  }
  assert.ok(engine.allVoices.size <= 24);
  engine.stopAll();
});

test('polyphonic 3/4-note rolled chords dynamically scale bus headroom on real sample voices', (t) => {
  const ctx = new MockAudioContext();
  ctx.state = 'running';
  ctx.currentTime = 5.0;
  const engine = new ViolinAudioEngine(ctx);
  t.after(() => engine.dispose());

  const mockBuf = ctx.createBuffer(1, 48000 * 5, 48000);
  for (const n of ['G3', 'C4', 'E4', 'A4', 'E5', 'G5']) {
    engine.registerSampleBuffer(n, mockBuf);
  }

  engine.noteOn(62, 0.85, 5.0, { articulation: 'marcato', stringIndex: 1, durationSec: 1.0 });
  assert.equal(engine.polyHeadroomGain.gain.value, 1);
  engine.stopAll();

  ctx.currentTime = 6.0;
  const chordVoices = [
    { midi: 55, stringIndex: 0, rollSec: 0 },
    { midi: 62, stringIndex: 1, rollSec: 0.026 },
    { midi: 70, stringIndex: 2, rollSec: 0.054 },
    { midi: 79, stringIndex: 3, rollSec: 0.082 },
  ];
  for (const v of chordVoices) {
    engine.noteOn(v.midi, 0.85, 6.0 + v.rollSec, {
      articulation: 'marcato',
      stringIndex: v.stringIndex,
      durationSec: 1.2,
      chordSize: 4,
    });
  }

  assert.equal(engine.allVoices.size, 4);
  const quadHeadroom = engine.polyHeadroomGain.gain.value;
  assert.ok(quadHeadroom < 0.7 && quadHeadroom > 0.55);

  engine.noteOff(55, 7.2);
  engine.noteOff(62, 7.2);
  engine.noteOff(70, 7.2);
  assert.ok(engine.polyHeadroomGain.gain.value > quadHeadroom);
});

test('multi-articulation routing: real spiccato, pizzicato, slur continuation offset, and marcato bow-bite layer', (t) => {
  const ctx = new MockAudioContext();
  ctx.state = 'running';
  ctx.currentTime = 4.0;
  const engine = new ViolinAudioEngine(ctx);
  t.after(() => engine.dispose());

  const arcoBuf = ctx.createBuffer(2, 48000 * 5, 48000);
  const spicBuf = ctx.createBuffer(2, 48000 * 1, 48000);
  const pizzBuf = ctx.createBuffer(2, 48000 * 1.4, 48000);
  engine.registerSampleBuffer('A4', arcoBuf);
  engine.registerSpiccatoSampleBuffer('A4', spicBuf);
  engine.registerPizzicatoSampleBuffer('A4', pizzBuf);
  assert.equal(engine.getLoadedSpiccatoCount(), 1);
  assert.equal(engine.getLoadedPizzicatoCount(), 1);

  // 1. Spiccato / staccato routes to real spiccato buffer and rings naturally without 0.16s hard cut
  const srcIdxSpic = ctx.createdBufferSources.length;
  engine.noteOn(69, 0.8, 4.0, { articulation: 'spiccato', durationSec: 0.25 });
  const spicVoice = [...engine.allVoices].at(-1);
  assert.equal(spicVoice.kind, 'sample');
  assert.equal(spicVoice.naturalDecayOneShot, true);
  assert.equal(ctx.createdBufferSources[srcIdxSpic].buffer, spicBuf);
  const stopAfterTrigger = ctx.createdBufferSources[srcIdxSpic].stops[0];
  assert.ok(stopAfterTrigger >= 4.8, `Expected natural room tail >= 0.8s, got ${stopAfterTrigger - 4.0}s`);
  // noteOff must NOT truncate naturalDecayOneShot room decay
  engine.noteOff(69, 4.15);
  assert.equal(ctx.createdBufferSources[srcIdxSpic].stops.length, 1);
  engine.stopAll();

  // 2. Pizzicato routes to real pizzicato buffer when loaded
  const srcIdxPizz = ctx.createdBufferSources.length;
  engine.noteOn(69, 0.82, 5.0, { articulation: 'pizzicato', durationSec: 0.35 });
  const pizzVoice = [...engine.allVoices].at(-1);
  assert.equal(pizzVoice.kind, 'sample');
  assert.equal(pizzVoice.naturalDecayOneShot, true);
  assert.equal(ctx.createdBufferSources[srcIdxPizz].buffer, pizzBuf);
  engine.stopAll();

  // 3. Slur continuation enters mid-stroke (`slurOffsetSec > 0.15`) with smooth crossfade
  const srcIdxSlur = ctx.createdBufferSources.length;
  engine.noteOn(71, 0.78, 6.0, {
    articulation: 'legato',
    durationSec: 0.5,
    isSlurContinuation: true,
  });
  const slurStart = ctx.createdBufferSources[srcIdxSlur].starts[0];
  assert.ok(Array.isArray(slurStart) && slurStart[1] > 0.15 && slurStart[1] < 0.6, `Expected slurOffsetSec in (0.15, 0.6), got ${JSON.stringify(slurStart)}`);
  engine.stopAll();

  // 4. Marcato with loaded spiccato layers Arco body + subtle Spiccato bow-bite transient
  const srcIdxMarc = ctx.createdBufferSources.length;
  engine.noteOn(69, 0.9, 7.0, { articulation: 'marcato', durationSec: 0.8 });
  const spawned = ctx.createdBufferSources.slice(srcIdxMarc);
  assert.equal(spawned.length, 2, 'Expected Arco body + layered Spiccato bow-bite transient on marcato');
  assert.equal(spawned[0].buffer, arcoBuf);
  assert.equal(spawned[1].buffer, spicBuf);
  engine.stopAll();
});
