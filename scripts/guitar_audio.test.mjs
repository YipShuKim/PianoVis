import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const rootDir = fileURLToPath(new URL('../', import.meta.url));

const { outputFiles } = buildSync({
  entryPoints: [fileURLToPath(new URL('../src/audio/guitarAudio.ts', import.meta.url))],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});

const {
  GuitarAudioEngine,
  guitarAudio,
  GUITAR_MAX_VOICES,
  GUITAR_SAMPLE_NOTES,
  GUITAR_SAMPLE_URLS,
} = await import(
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
      connect(dest) {
        this.connections.push(dest);
        return dest;
      },
      disconnect() {},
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
      type: 'triangle',
      frequency: createMockParam(440),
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
      playbackRate: createMockParam(1),
      starts: [],
      startOffsets: [],
      stops: [],
      connections: [],
      onended: null,
      start(when = 0, offset = 0) {
        this.starts.push(when);
        this.startOffsets.push(offset);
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
}

test('all 18 self-hosted solo classical guitar MP3 samples exist, are valid, and stay <= 2.2 MB', () => {
  assert.equal(GUITAR_SAMPLE_NOTES.length, 18);
  assert.equal(GUITAR_SAMPLE_URLS.length, 18);

  const guitarAudioDir = join(rootDir, 'public', 'audio', 'guitar');
  const attributionPath = join(guitarAudioDir, 'ATTRIBUTION.md');
  assert.ok(existsSync(attributionPath), 'Missing public/audio/guitar/ATTRIBUTION.md');
  const attributionText = readFileSync(attributionPath, 'utf8');
  assert.match(attributionText, /CC BY 3\.0/);
  assert.match(attributionText, /nbrosowsky\/tonejs-instruments/);

  let totalBytes = 0;
  for (const note of GUITAR_SAMPLE_NOTES) {
    assert.ok(
      attributionText.includes(`${note}.mp3`),
      `ATTRIBUTION.md missing reference to ${note}.mp3`,
    );
    const mp3Path = join(guitarAudioDir, `${note}.mp3`);
    assert.ok(existsSync(mp3Path), `Missing guitar sample ${mp3Path}`);
    const st = statSync(mp3Path);
    assert.ok(st.size > 20_000, `Guitar sample ${note}.mp3 unexpectedly tiny (${st.size} B)`);
    totalBytes += st.size;

    const header = readFileSync(mp3Path).subarray(0, 4);
    const hasId3 = header[0] === 0x49 && header[1] === 0x44 && header[2] === 0x33;
    const hasMpegSync = header[0] === 0xff && (header[1] & 0xe0) === 0xe0;
    assert.ok(hasId3 || hasMpegSync, `Invalid MP3 header in ${note}.mp3`);
  }

  assert.ok(
    totalBytes > 400_000 && totalBytes <= 2_200_000,
    `Expected total guitar sample pack <= 2.2 MB, got ${(totalBytes / (1024 * 1024)).toFixed(3)} MB`,
  );

  // Verify zero MediaSession references in guitarAudio.ts (foreground-only audio)
  const srcText = readFileSync(join(rootDir, 'src', 'audio', 'guitarAudio.ts'), 'utf8');
  assert.ok(!srcText.includes('mediaSession'), 'guitarAudio.ts must remain strictly foreground-only');
});

test('guitarAudio singleton exposes AudioClockSource + convenience methods safely in Node', async () => {
  assert.ok(guitarAudio instanceof GuitarAudioEngine);
  for (const method of [
    'getCurrentTime',
    'getClockTime',
    'getAudioTimeSec',
    'getOutputLatencySec',
    'isRunning',
    'isAudioRunning',
    'getAudioContext',
    'getSharedAudioContext',
    'getMasterLimiterInput',
    'getSharedDestination',
    'ensureReady',
    'recoverAfterBackground',
    'preloadSamples',
    'loadSamples',
    'awaitSamplesReady',
    'noteOn',
    'noteOff',
    'cancelScheduled',
    'stopAll',
    'setMasterVolume',
    'setReverbMix',
    'dispose',
  ]) {
    assert.equal(typeof guitarAudio[method], 'function', `Missing method ${method}`);
  }

  assert.equal(guitarAudio.isRunning(), false);
  assert.equal(guitarAudio.getOutputLatencySec(), 0);
  const t0 = guitarAudio.getAudioTimeSec();
  assert.ok(Number.isFinite(t0) && t0 >= 0);

  await guitarAudio.ensureReady();
  assert.equal(await guitarAudio.recoverAfterBackground({ fromGesture: true }), false);
  guitarAudio.setMasterVolume(0.72);
  guitarAudio.setReverbMix(0.32);
  assert.equal(guitarAudio.getMasterVolume(), 0.72);
  assert.equal(guitarAudio.getReverbMix(), 0.32);

  guitarAudio.noteOn(64, 0.8, undefined, { stringIndex: 5, fret: 0 });
  guitarAudio.noteOff(64);
  guitarAudio.cancelScheduled();
  guitarAudio.stopAll();
});

test('ensureReady builds dual-bus graph, stereo hall IR, soft limiter, and recovers interrupted context', async (t) => {
  const prevAudioCtx = globalThis.AudioContext;
  let lastCreatedCtx = null;
  globalThis.AudioContext = class extends MockAudioContext {
    constructor() {
      super();
      lastCreatedCtx = this;
    }
  };

  const engine = new GuitarAudioEngine();
  t.after(() => {
    engine.dispose();
    globalThis.AudioContext = prevAudioCtx;
  });

  await engine.ensureReady();
  assert.ok(lastCreatedCtx);
  assert.equal(engine.isRunning(), true);
  assert.equal(engine.getAudioTimeSec(), 2.0);
  assert.ok(Math.abs(engine.getOutputLatencySec() - 0.022) < 1e-6);
  assert.equal(lastCreatedCtx.resumeCalls, 1);

  // Verify 1-sample silent kick buffer for WebKit unlock
  assert.equal(lastCreatedCtx.createdBufferSources.length, 1);
  assert.equal(lastCreatedCtx.createdBufferSources[0].buffer.length, 1);

  // Verify stereo recital-hall IR and limiter
  assert.equal(lastCreatedCtx.createdConvolvers.length, 1);
  const ir = lastCreatedCtx.createdConvolvers[0].buffer;
  assert.equal(ir.numberOfChannels, 2);
  assert.ok(lastCreatedCtx.createdCompressors.length >= 1);

  // Verify shared getters return live context and limiter node
  assert.equal(engine.getSharedAudioContext(), lastCreatedCtx);
  assert.ok(engine.getSharedDestination());

  // Verify interrupted iOS context recovery rebuilds cleanly
  const firstCtx = lastCreatedCtx;
  firstCtx.state = 'interrupted';
  assert.equal(engine.isRunning(), false);
  await engine.recoverAfterBackground({ fromGesture: true });
  assert.notEqual(lastCreatedCtx, firstCtx);
  assert.equal(engine.isRunning(), true);
});

test('real samples bypass synthetic body formants, keep pitch shift <= 1 st on 40..83, and detect LAME padding', (t) => {
  const ctx = new MockAudioContext();
  ctx.state = 'running';
  const engine = new GuitarAudioEngine(ctx);
  t.after(() => engine.dispose());

  // Build mock buffer with 25 ms leading encoder silence + crisp transient
  const paddedBuf = ctx.createBuffer(1, 48000 * 3, 48000);
  const data = paddedBuf.getChannelData(0);
  for (let i = Math.floor(48000 * 0.025); i < data.length; i++) {
    data[i] = 0.4 * Math.exp(-(i - 48000 * 0.025) / (48000 * 1.2));
  }
  for (const note of GUITAR_SAMPLE_NOTES) {
    engine.registerSampleBuffer(note, paddedBuf);
  }
  assert.equal(engine.getLoadedSampleCount(), 18);

  // Verify max pitch shift across standard 19-fret guitar range (40..83) is <= 1 semitone
  for (let midi = 40; midi <= 83; midi++) {
    const match = engine.findNearestSample(midi);
    assert.ok(match, `Missing sample mapping for MIDI ${midi}`);
    assert.ok(
      Math.abs(midi - match.sampleMidi) <= 1,
      `Expected <= 1 semitone shift for MIDI ${midi}, got ${midi - match.sampleMidi}`,
    );
  }

  // Trigger a note and verify clean sampleBusInput routing + flat Butterworth low-pass + padding offset
  const srcBefore = ctx.createdBufferSources.length;
  const filterBefore = ctx.createdFilters.length;
  const pannerBefore = ctx.createdPanners.length;
  engine.noteOn(64, 0.85, 2.0, { stringIndex: 5, fret: 0, technique: 'rest-stroke' });

  const voice = [...engine.allVoices].at(-1);
  assert.equal(voice.kind, 'sample');

  const src = ctx.createdBufferSources[srcBefore];
  assert.equal(src.playbackRate.value, 1);
  assert.ok(
    src.startOffsets[0] >= 0.019 && src.startOffsets[0] <= 0.024,
    `Expected automatic ~21.5 ms LAME padding skip, got ${src.startOffsets[0]}`,
  );

  const filter = ctx.createdFilters[filterBefore];
  assert.equal(filter.type, 'lowpass');
  assert.ok(filter.Q.value <= 0.65, `Sample low-pass Q must be <= 0.65, got ${filter.Q.value}`);

  const panner = ctx.createdPanners[pannerBefore];
  assert.ok(
    panner.connections.includes(engine.sampleBusInput),
    'Real guitar samples must connect directly to sampleBusInput bypassing synthetic formants',
  );
  assert.ok(!panner.connections.includes(engine.synthBodyInput));
});

test('same-string re-pluck crossfades in 20 ms while other 5 strings keep ringing freely', (t) => {
  const ctx = new MockAudioContext();
  ctx.state = 'running';
  ctx.currentTime = 4.0;
  const engine = new GuitarAudioEngine(ctx);
  t.after(() => engine.dispose());

  const buf = ctx.createBuffer(1, 48000 * 4, 48000);
  for (const n of ['E2', 'A2', 'D3', 'G3', 'B3', 'E4']) {
    engine.registerSampleBuffer(n, buf);
  }

  // Strum all 6 open strings — all 6 must ring simultaneously
  const chord = [
    [40, 0],
    [45, 1],
    [50, 2],
    [55, 3],
    [59, 4],
    [64, 5],
  ];
  for (const [midi, stringIndex] of chord) {
    engine.noteOn(midi, 0.8, 4.0, {
      stringIndex,
      fret: 0,
      technique: 'arpeggio',
      durationSec: 2.5,
      chordSize: 6,
    });
  }
  assert.equal(engine.allVoices.size, 6);
  const firstLowE = [...engine.allVoices].find((v) => v.stringIndex === 0);

  // Re-pluck ONLY string 0 (low E6 -> F2 fret 1) at t=4.25
  ctx.currentTime = 4.25;
  engine.noteOn(41, 0.82, 4.25, {
    stringIndex: 0,
    fret: 1,
    technique: 'free-stroke',
    durationSec: 1.5,
  });

  // First voice on string 0 must be crossfade-damped over ~20 ms; strings 1..5 remain untouched
  assert.equal(firstLowE.isReleasing, true);
  assert.ok(
    firstLowE.releaseEndAudioTime !== null &&
      firstLowE.releaseEndAudioTime >= 4.25 &&
      firstLowE.releaseEndAudioTime - 4.25 <= 0.035,
    `Same-string re-pluck should crossfade over ~20 ms (got releaseEnd=${firstLowE.releaseEndAudioTime})`,
  );
  for (const v of engine.allVoices) {
    if (v.stringIndex !== 0) {
      assert.equal(v.isReleasing, false, `String ${v.stringIndex} should keep ringing freely`);
    }
  }

  // Slow let-ring noteOff on string 1 still allows subsequent re-pluck on string 1 to crossfade-damp
  ctx.currentTime = 4.5;
  const openA = [...engine.allVoices].find((v) => v.stringIndex === 1);
  engine.noteOff(45, 4.5, 1);
  assert.equal(openA.isReleasing, true);
  const oldReleaseEnd = openA.releaseEndAudioTime;
  assert.ok(oldReleaseEnd - 4.5 > 0.3, 'Arpeggio bass should let-ring naturally on noteOff');

  ctx.currentTime = 4.55;
  engine.noteOn(47, 0.8, 4.55, { stringIndex: 1, fret: 2, technique: 'free-stroke' });
  assert.ok(
    openA.releaseEndAudioTime < oldReleaseEnd,
    'Re-plucking a let-ring string must damp the ringing tail cleanly',
  );
});

test('chordRollOffsetMs schedules on hardware clock without double-applying, and Karplus fallback + cap work', (t) => {
  const ctx = new MockAudioContext();
  ctx.state = 'running';
  ctx.currentTime = 8.0;
  const engine = new GuitarAudioEngine(ctx);
  t.after(() => engine.dispose());

  // 1. Without loaded samples, Karplus-Strong fallback generates finite non-zero waveforms
  const ksBefore = ctx.createdBufferSources.length;
  engine.noteOn(52, 0.8, 8.0, {
    stringIndex: 2,
    fret: 2,
    chordRollOffsetMs: 22,
    durationSec: 0.9,
  });
  const ksVoice = [...engine.allVoices].at(-1);
  assert.equal(ksVoice.kind, 'synth');
  const ksSrc = ctx.createdBufferSources[ksBefore];
  assert.ok(Math.abs(ksSrc.starts[0] - 8.022) < 1e-6, `Expected 22 ms roll delay, got ${ksSrc.starts[0]}`);
  const ksData = ksSrc.buffer.getChannelData(0);
  let energy = 0;
  for (let i = 0; i < ksData.length; i++) {
    assert.ok(Number.isFinite(ksData[i]));
    energy += ksData[i] * ksData[i];
  }
  assert.ok(energy > 1.0, 'Karplus-Strong fallback buffer should carry audible plucked energy');

  // 2. When caller passes rollOffsetApplied: true, chordRollOffsetMs is NOT added again
  const ksBefore2 = ctx.createdBufferSources.length;
  engine.noteOn(55, 0.8, 8.04, {
    stringIndex: 3,
    fret: 0,
    chordRollOffsetMs: 40,
    rollOffsetApplied: true,
  });
  assert.ok(Math.abs(ctx.createdBufferSources[ksBefore2].starts[0] - 8.04) < 1e-6);

  // 3. Staccato / dampOnRelease noteOff damps far faster than arpeggio open-bass let-ring
  const dampVoice = [...engine.allVoices].at(-1);
  engine.noteOff(55, 8.1);
  const openNaturalFade = dampVoice.releaseEndAudioTime - 8.1;
  assert.ok(openNaturalFade > 0.5, `Open G3 should let-ring naturally (got ${openNaturalFade})`);

  engine.noteOn(57, 0.8, 8.12, {
    stringIndex: 3,
    fret: 2,
    technique: 'tremolo',
    durationSec: 0.14,
    dampOnRelease: true,
  });
  const mutedVoice = [...engine.allVoices].at(-1);
  engine.noteOff(57, 8.2);
  const dampedFade = mutedVoice.releaseEndAudioTime - 8.2;

  engine.noteOn(40, 0.8, 8.22, { stringIndex: 0, fret: 0, technique: 'arpeggio' });
  const ringVoice = [...engine.allVoices].at(-1);
  engine.noteOff(40, 8.3);
  const ringFade = ringVoice.releaseEndAudioTime - 8.3;
  assert.ok(ringFade > dampedFade * 4, `Expected let-ring (${ringFade}) >> damped (${dampedFade})`);

  // 4. cancelScheduled removes future voices while keeping active ones; stopAll clears all
  ctx.currentTime = 12.0;
  engine.stopAll();
  // Advance past the 22 ms anti-click stop fade so stopped voices sweep cleanly
  ctx.currentTime = 12.1;
  engine.noteOn(50, 0.75, 12.1, { stringIndex: 2, fret: 0 });
  engine.noteOn(59, 0.75, 12.7, { stringIndex: 4, fret: 0 });
  engine.cancelScheduled();
  assert.equal(engine.allVoices.size, 1);

  // 5. 28-voice polyphony cap
  assert.equal(GUITAR_MAX_VOICES, 28);
  for (let i = 0; i < 36; i++) {
    ctx.currentTime = 20.0 + i * 0.01;
    engine.noteOn(40 + (i % 24), 0.7, ctx.currentTime, { stringIndex: i % 6, fret: i % 5 });
  }
  assert.ok(engine.allVoices.size <= 28);
  engine.stopAll();
});
