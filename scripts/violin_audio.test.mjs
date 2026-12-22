import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const { outputFiles } = buildSync({
  entryPoints: [fileURLToPath(new URL('../src/audio/violinAudio.ts', import.meta.url))],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});

const { ViolinAudioEngine, violinAudio, VIOLIN_MAX_VOICES } = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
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
      connect(dest) {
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
      start(when = 0) {
        this.starts.push(when);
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
      playbackRate: createMockParam(1),
      starts: [],
      stops: [],
      onended: null,
      start(when = 0) {
        this.starts.push(when);
      },
      stop(when = 0) {
        this.stops.push(when);
      },
      connect(dest) {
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
      connect(dest) {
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

  // Calls without Web Audio must be safe no-ops
  violinAudio.noteOn(69, 0.8, undefined, { articulation: 'legato', vibratoDepth: 0.5 });
  violinAudio.noteOff(69);
  violinAudio.cancelScheduled();
  violinAudio.stopAll();
});

test('ensureReady builds Stradivarius body formants, stereo hall IR, limiter, and unlocks WebKit', async (t) => {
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

  // Verify Stradivarius body formant peaking filters (~280 Hz, ~465-545 Hz, ~980 Hz, ~2480 Hz, ~4200 Hz)
  const peakingFreqs = lastCreatedCtx.createdFilters
    .filter((f) => f.type === 'peaking')
    .map((f) => f.frequency.value);
  assert.ok(peakingFreqs.some((hz) => hz >= 260 && hz <= 300), 'Missing A0 Helmholtz ~280 Hz formant');
  assert.ok(peakingFreqs.some((hz) => hz >= 450 && hz <= 560), 'Missing B1 main wood formant');
  assert.ok(peakingFreqs.some((hz) => hz >= 2350 && hz <= 2650), 'Missing Bridge Hill ~2500 Hz formant');
  assert.ok(peakingFreqs.some((hz) => hz >= 4000 && hz <= 4400), 'Missing ~4200 Hz brilliance formant');

  // Verify procedural stereo concert-hall impulse response buffer (2 channels, finite non-zero energy)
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
  assert.ok(energyL > 0.1 && energyR > 0.1, 'Stereo hall IR channels must have balanced energy');

  // Verify DynamicsCompressor / soft limiter on master bus
  assert.ok(lastCreatedCtx.createdCompressors.length >= 1);

  // Verify interrupted iOS context recovery rebuilds cleanly
  const firstCtx = lastCreatedCtx;
  firstCtx.state = 'interrupted';
  assert.equal(engine.isRunning(), false);
  await engine.ensureReady();
  assert.notEqual(lastCreatedCtx, firstCtx, 'Interrupted context should be rebuilt');
  assert.equal(engine.isRunning(), true);
});

test('noteOn, noteOff, articulations, vibrato gating, volume, and reverbMix work accurately', (t) => {
  const ctx = new MockAudioContext();
  ctx.state = 'running';
  const engine = new ViolinAudioEngine(ctx);
  t.after(() => engine.dispose());

  // Volume and reverb mix clamping
  engine.setMasterVolume(1.5);
  assert.equal(engine.getMasterVolume(), 1);
  engine.setMasterVolume(-0.2);
  assert.equal(engine.getMasterVolume(), 0);
  engine.setMasterVolume(0.8);
  assert.equal(engine.getMasterVolume(), 0.8);

  engine.setReverbMix(0);
  assert.equal(engine.getReverbMix(), 0);
  engine.setReverbMix(0.4);
  assert.equal(engine.getReverbMix(), 0.4);

  // Open string with vibratoDepth=0 should NOT spawn a vibrato LFO oscillator (only main + sympathetic = 2 oscs)
  const oscBeforeOpen = ctx.createdOscillators.length;
  engine.noteOn(69, 0.8, 2.0, {
    articulation: 'detache',
    vibratoDepth: 0,
    bowDirection: 'down',
    stringIndex: 2,
  });
  assert.equal(ctx.createdOscillators.length - oscBeforeOpen, 2);
  engine.noteOff(69, 2.4);

  // Sustained stopped note with vibratoDepth=0.75 SHOULD spawn delayed vibrato LFO (main + sympathetic + vib = 3 oscs)
  const oscBeforeVib = ctx.createdOscillators.length;
  engine.noteOn(74, 0.85, 2.5, {
    articulation: 'legato',
    vibratoDepth: 0.75,
    durationSec: 1.2,
    bowDirection: 'up',
    stringIndex: 2,
  });
  assert.equal(ctx.createdOscillators.length - oscBeforeVib, 3);
  engine.noteOff(74, 3.7);

  // Exercise remaining articulations (staccato, spiccato, pizzicato, marcato, tremolo)
  const oscBeforeTrem = ctx.createdOscillators.length;
  engine.noteOn(76, 0.8, 4.0, { articulation: 'tremolo', vibratoDepth: 0 });
  assert.equal(
    ctx.createdOscillators.length - oscBeforeTrem,
    3,
    'Tremolo should attach fast bow amplitude LFO',
  );

  for (const [idx, art] of ['staccato', 'spiccato', 'pizzicato', 'marcato'].entries()) {
    engine.noteOn(62 + idx, 0.78, 4.2 + idx * 0.2, {
      articulation: art,
      vibratoDepth: 0.5,
      durationSec: 0.25,
      bowDirection: idx % 2 === 0 ? 'down' : 'up',
      stringIndex: 1,
    });
    engine.noteOff(62 + idx, 4.35 + idx * 0.2);
  }
});

test('lookahead repeated notes, cancelScheduled, stopAll, and polyphony voice cap behave cleanly', (t) => {
  const ctx = new MockAudioContext();
  ctx.state = 'running';
  ctx.currentTime = 10.0;
  const engine = new ViolinAudioEngine(ctx);
  t.after(() => engine.dispose());

  // 1. Two repeated E5 notes inside lookahead window: first note must NOT be damped early at t=10.0
  const oscStartIdx = ctx.createdOscillators.length;
  engine.noteOn(76, 0.8, 10.02, { articulation: 'detache', durationSec: 0.1 });
  engine.noteOff(76, 10.12);
  engine.noteOn(76, 0.8, 10.12, { articulation: 'detache', durationSec: 0.1 });
  engine.noteOff(76, 10.22);

  const firstNoteOsc = ctx.createdOscillators[oscStartIdx];
  assert.ok(
    firstNoteOsc.stops.every((stopTime) => stopTime >= 10.12),
    `First lookahead note was stopped too early: ${JSON.stringify(firstNoteOsc.stops)}`,
  );

  engine.stopAll();
  assert.equal(engine.allVoices.size <= 4, true);

  // 2. cancelScheduled removes future voices while keeping an actively held manual voice
  ctx.currentTime = 20.0;
  engine.noteOn(62, 0.75, 20.0, { articulation: 'legato' }); // active manual note (no noteOff yet)
  engine.noteOn(69, 0.75, 20.5, { articulation: 'detache' }); // future scheduled note
  assert.equal(engine.allVoices.size, 2);

  engine.cancelScheduled();
  assert.equal(engine.allVoices.size, 1, 'Future voice should be cancelled and disposed immediately');
  assert.equal([...engine.allVoices][0].midi, 62);

  // 3. Polyphony cap & voice stealing bounds total active voices to <= VIOLIN_MAX_VOICES (24)
  assert.equal(VIOLIN_MAX_VOICES, 24);
  for (let i = 0; i < 34; i++) {
    ctx.currentTime = 30.0 + i * 0.01;
    engine.noteOn(55 + (i % 25), 0.7, ctx.currentTime, { articulation: 'legato' });
  }
  assert.ok(
    engine.allVoices.size <= 24,
    `Polyphony cap exceeded: ${engine.allVoices.size} voices active`,
  );

  engine.stopAll();
  assert.equal(engine.voicesByMidi.size, 0);

  // 4. First-click interactive noteOn (when === undefined) on a suspended context triggers resume & voice
  const suspendedCtx = new MockAudioContext();
  const coldEngine = new ViolinAudioEngine(suspendedCtx);
  t.after(() => coldEngine.dispose());
  coldEngine.noteOn(69, 0.8);
  assert.equal(suspendedCtx.resumeCalls, 1);
  assert.equal(coldEngine.allVoices.size, 1);
});

test('polyphonic 3/4-note rolled chords dynamically scale bus headroom and prevent clipping', (t) => {
  const ctx = new MockAudioContext();
  ctx.state = 'running';
  ctx.currentTime = 5.0;
  const engine = new ViolinAudioEngine(ctx);
  t.after(() => engine.dispose());

  // Solo voice -> full 1.0 polyHeadroomGain
  engine.noteOn(62, 0.85, 5.0, { articulation: 'marcato', stringIndex: 1, durationSec: 1.0 });
  const soloHeadroom = engine.polyHeadroomGain.gain.value;
  const soloVoicePeak = [...engine.allVoices][0].peakAmp;
  assert.equal(soloHeadroom, 1);
  engine.stopAll();

  // Rolled 4-voice Bach D-minor chord across G/D/A/E at [0, 26, 54, 82] ms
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
    });
  }

  assert.equal(engine.allVoices.size, 4);
  const quadHeadroom = engine.polyHeadroomGain.gain.value;
  assert.ok(
    quadHeadroom < 0.7 && quadHeadroom > 0.55,
    `Expected warm 4-voice headroom attenuation (~0.62), got ${quadHeadroom}`,
  );

  // Summed linear crest entering the Stradivarius body bus stays below 1.0 (zero harsh digital clipping)
  const voices = [...engine.allVoices];
  assert.ok(voices[3].peakAmp < soloVoicePeak, '4th stacked chord voice should apply gentle crest trim');
  const summedPreBodyCrest =
    voices.reduce((sum, v) => sum + v.peakAmp, 0) * quadHeadroom;
  assert.ok(
    summedPreBodyCrest < 0.95,
    `Expected clean polyphonic chord headroom (< 0.95), got ${summedPreBodyCrest}`,
  );

  // Releasing 3 voices restores headroom smoothly toward solo level
  engine.noteOff(55, 7.2);
  engine.noteOff(62, 7.2);
  engine.noteOff(70, 7.2);
  assert.ok(
    engine.polyHeadroomGain.gain.value > quadHeadroom,
    'Headroom should recover smoothly when chord releases back to a solo voice',
  );
});
