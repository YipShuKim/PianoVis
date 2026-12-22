import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const rootDir = fileURLToPath(new URL('../', import.meta.url));

const { outputFiles } = buildSync({
  entryPoints: [fileURLToPath(new URL('../src/audio/drumAudio.ts', import.meta.url))],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});

const {
  DrumAudioEngine,
  drumAudio,
  DRUM_SAMPLE_FILES,
  DRUM_SAMPLE_URLS,
  DRUM_MAX_VOICES,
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
    cancelScheduledValues(time) {
      this.events = this.events.filter((ev) => ev[2] < time);
    },
  };
}

class MockNode {
  constructor(type) {
    this.type = type;
    this.connections = [];
  }
  connect(dest) {
    this.connections.push(dest);
    return dest;
  }
  disconnect() {
    this.connections = [];
  }
}

class MockAudioContext {
  constructor() {
    this.currentTime = 1.0;
    this.sampleRate = 44100;
    this.state = 'suspended';
    this.baseLatency = 0.006;
    this.outputLatency = 0.012;
    this.destination = new MockNode('destination');
    this.biquadNodesCreated = [];
    this.bufferSourcesStarted = [];
    this.gainsCreated = [];
  }
  async resume() {
    this.state = 'running';
  }
  createGain() {
    const node = new MockNode('gain');
    node.gain = createMockParam(1);
    this.gainsCreated.push(node);
    return node;
  }
  createStereoPanner() {
    const node = new MockNode('panner');
    node.pan = createMockParam(0);
    return node;
  }
  createDynamicsCompressor() {
    const node = new MockNode('compressor');
    node.threshold = createMockParam(-3);
    node.knee = createMockParam(8);
    node.ratio = createMockParam(4);
    node.attack = createMockParam(0.002);
    node.release = createMockParam(0.09);
    return node;
  }
  createConvolver() {
    const node = new MockNode('convolver');
    node.buffer = null;
    return node;
  }
  createBiquadFilter() {
    const node = new MockNode('biquad');
    node.frequency = createMockParam(1000);
    node.Q = createMockParam(1);
    this.biquadNodesCreated.push(node);
    return node;
  }
  createOscillator() {
    const node = new MockNode('oscillator');
    node.frequency = createMockParam(440);
    node.start = () => {};
    node.stop = () => {};
    return node;
  }
  createBuffer(channels, length, sampleRate) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return {
      numberOfChannels: channels,
      length,
      sampleRate,
      duration: length / sampleRate,
      getChannelData: (c) => data[c],
    };
  }
  createBufferSource() {
    const node = new MockNode('bufferSource');
    node.buffer = null;
    node.playbackRate = createMockParam(1);
    node.stoppedAt = null;
    node.startedArgs = null;
    node.start = (...args) => {
      node.startedArgs = args;
      this.bufferSourcesStarted.push(node);
    };
    node.stop = (when = this.currentTime) => {
      node.stoppedAt = when;
    };
    return node;
  }
  async decodeAudioData() {
    const buf = this.createBuffer(2, 4410, 44100);
    const ch0 = buf.getChannelData(0);
    const ch1 = buf.getChannelData(1);
    // Simulate ~10ms LAME encoder padding before onset transient.
    for (let i = 441; i < buf.length; i++) {
      ch0[i] = 0.5 * Math.sin(i * 0.1);
      ch1[i] = 0.5 * Math.sin(i * 0.1);
    }
    return buf;
  }
}

test('all 20 self-hosted acoustic drum MP3 files exist on disk and attribution is present', () => {
  const drumsDir = join(rootDir, 'public', 'audio', 'drums');
  const expectedFiles = Object.values(DRUM_SAMPLE_FILES).flat();
  assert.equal(expectedFiles.length, 20);
  assert.equal(DRUM_SAMPLE_URLS.length, 20);

  let totalBytes = 0;
  for (const file of expectedFiles) {
    const fullPath = join(drumsDir, file);
    assert.ok(existsSync(fullPath), `Missing sample file: ${file}`);
    const size = statSync(fullPath).size;
    assert.ok(size > 4000, `Sample file unexpectedly tiny: ${file} (${size} bytes)`);
    totalBytes += size;
  }
  assert.ok(totalBytes < 1_500_000, `Total drum samples exceed lean budget: ${totalBytes}`);

  const attrPath = join(drumsDir, 'ATTRIBUTION.md');
  assert.ok(existsSync(attrPath), 'Missing ATTRIBUTION.md');
  const attr = readFileSync(attrPath, 'utf8');
  assert.match(attr, /Salamander Drumkit/i);
  assert.match(attr, /CC BY-SA 3\.0/);
  assert.equal(Object.keys(DRUM_SAMPLE_FILES).length, 13);
});

test('DrumAudioEngine exposes full clock/audio API and routes recorded samples without formant filters', async () => {
  const prevAudioContext = globalThis.AudioContext;
  const prevFetch = globalThis.fetch;
  const prevCaches = globalThis.caches;
  const openedCaches = [];

  globalThis.AudioContext = MockAudioContext;
  globalThis.caches = {
    async open(name) {
      openedCaches.push(name);
      const map = new Map();
      return {
        match: async (k) => map.get(k),
        put: async (k, v) => map.set(k, v),
      };
    },
  };
  globalThis.fetch = async () =>
    new Response(new Uint8Array(64).buffer, {
      status: 200,
      headers: { 'content-type': 'audio/mpeg' },
    });

  try {
    const engine = new DrumAudioEngine();
    assert.ok(drumAudio instanceof DrumAudioEngine);
    assert.ok(DRUM_MAX_VOICES >= 24);

    await engine.ensureReady();
    const ready = await engine.awaitSamplesReady(1500);
    assert.equal(ready, true);
    assert.ok(engine.getLoadedSampleCount() >= 6);
    assert.ok(openedCaches.includes('pianovis-audio-v1'));
    assert.equal(engine.isRunning(), true);
    assert.ok(engine.getAudioContext() !== null);
    assert.ok(engine.getMasterDestination() !== null);
    assert.ok(engine.getCurrentTime() >= 1.0);
    assert.ok(engine.getOutputLatencySec() >= 0);

    const ctx = engine.getAudioContext();
    const biquadsBefore = ctx.biquadNodesCreated.length;

    // Trigger recorded open hi-hat, then choke with closed hi-hat.
    engine.noteOn(46, 100, 'hh-open-1', 1.1);
    const openSrc = ctx.bufferSourcesStarted.at(-1);
    assert.ok(openSrc, 'Expected BufferSource for recorded hihat-open');
    // Leading encoder silence (~10ms) should be trimmed off playback start offset.
    assert.ok(openSrc.startedArgs[1] > 0.005, `Expected onset trim offset, got ${openSrc.startedArgs[1]}`);

    engine.noteOn(42, 95, 'hh-closed-1', 1.25);
    assert.ok(
      openSrc.stoppedAt !== null && openSrc.stoppedAt <= 1.29,
      `Expected hihat-open to choke quickly after hihat-closed, stoppedAt=${openSrc.stoppedAt}`,
    );

    // Trigger snare ghost + normal + accent to verify round-robin & zero biquad filters.
    engine.noteOn(38, 30, 'sn-ghost', 1.3);
    engine.noteOn(38, 82, 'sn-mp', 1.4);
    engine.noteOn(38, 120, 'sn-ff', 1.5);
    engine.noteOn(38, 120, 'sn-ff-2', 1.6);

    const sn1 = ctx.bufferSourcesStarted.at(-2);
    const sn2 = ctx.bufferSourcesStarted.at(-1);
    assert.notEqual(
      sn1.playbackRate.value,
      sn2.playbackRate.value,
      'Expected subtle round-robin pitch variation on consecutive hits',
    );

    assert.equal(
      ctx.biquadNodesCreated.length,
      biquadsBefore,
      'Real recorded drum samples must NEVER pass through BiquadFilterNode formant filters',
    );

    engine.setVolume(0.6);
    engine.setReverbMix(0.35);
    engine.stopAll();
    const recovered = await engine.recoverAfterBackground({ fromGesture: true });
    assert.equal(recovered, true);
  } finally {
    globalThis.AudioContext = prevAudioContext;
    globalThis.fetch = prevFetch;
    globalThis.caches = prevCaches;
  }
});

test('DrumAudioEngine falls back cleanly to synthesis before samples decode', async () => {
  const prevAudioContext = globalThis.AudioContext;
  const prevFetch = globalThis.fetch;
  globalThis.AudioContext = MockAudioContext;
  globalThis.fetch = async () => new Response(null, { status: 404 });

  try {
    const engine = new DrumAudioEngine();
    await engine.ensureReady();
    for (const midi of [36, 38, 37, 42, 44, 46, 48, 45, 43, 49, 57, 51, 53]) {
      engine.noteOn(midi, 96, `fb-${midi}`, 1.1);
    }
    const ctx = engine.getAudioContext();
    assert.ok(ctx.biquadNodesCreated.length > 0, 'Synth fallback should synthesize percussion tones');
    engine.noteOff(46, 'fb-46', 1.2);
    engine.stopAll();
  } finally {
    globalThis.AudioContext = prevAudioContext;
    globalThis.fetch = prevFetch;
  }
});
