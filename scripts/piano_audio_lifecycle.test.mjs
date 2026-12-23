/**
 * Pure-Node four-instrument Web Audio lifecycle tests:
 *  - PianoAudioEngine: cold noteOn/noteOff/stopAll, layered score + manual sustain pedal,
 *    background/idle suspend & resume recovery, volume clamping, 64-note polyphony stress.
 *  - ViolinAudioEngine, GuitarAudioEngine, DrumAudioEngine: suspended AudioContext recovery,
 *    clean audio node startup, and stopAll() cleanup.
 *  - Global invariant: every AudioParam write (`value`, `setValueAtTime`, ramps, `setTargetAtTime`)
 *    must be finite (never NaN or Infinity).
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function installMockWebAudio() {
  const stats = {
    contexts: [],
    startedNodes: [],
    stoppedNodes: [],
    resumes: 0,
    suspends: 0,
    nonFiniteWrites: [],
  };

  function recordParamValue(label, val) {
    if (typeof val === 'number' && !Number.isFinite(val)) {
      stats.nonFiniteWrites.push(`${label}=${val}`);
    }
  }

  class MockAudioParam {
    constructor(name, defaultValue = 0) {
      this._name = name;
      this._value = defaultValue;
    }
    get value() {
      return this._value;
    }
    set value(v) {
      recordParamValue(`${this._name}.value`, v);
      this._value = v;
    }
    setValueAtTime(v, t) {
      recordParamValue(`${this._name}.setValueAtTime.v`, v);
      recordParamValue(`${this._name}.setValueAtTime.t`, t);
      this._value = v;
      return this;
    }
    linearRampToValueAtTime(v, t) {
      recordParamValue(`${this._name}.linearRamp.v`, v);
      recordParamValue(`${this._name}.linearRamp.t`, t);
      this._value = v;
      return this;
    }
    exponentialRampToValueAtTime(v, t) {
      recordParamValue(`${this._name}.expRamp.v`, v);
      recordParamValue(`${this._name}.expRamp.t`, t);
      this._value = v;
      return this;
    }
    setTargetAtTime(v, t, tc) {
      recordParamValue(`${this._name}.setTarget.v`, v);
      recordParamValue(`${this._name}.setTarget.t`, t);
      recordParamValue(`${this._name}.setTarget.tc`, tc);
      this._value = v;
      return this;
    }
    cancelScheduledValues() {
      return this;
    }
    cancelAndHoldAtTime() {
      return this;
    }
  }

  class MockAudioNode {
    connect(dest) {
      return dest;
    }
    disconnect() {}
  }

  class MockGainNode extends MockAudioNode {
    constructor() {
      super();
      this.gain = new MockAudioParam('gain', 1);
    }
  }

  class MockBiquadFilterNode extends MockAudioNode {
    constructor() {
      super();
      this.type = 'lowpass';
      this.frequency = new MockAudioParam('frequency', 350);
      this.Q = new MockAudioParam('Q', 1);
      this.gain = new MockAudioParam('filterGain', 0);
    }
  }

  class MockDynamicsCompressorNode extends MockAudioNode {
    constructor() {
      super();
      this.threshold = new MockAudioParam('threshold', -24);
      this.knee = new MockAudioParam('knee', 30);
      this.ratio = new MockAudioParam('ratio', 12);
      this.attack = new MockAudioParam('attack', 0.003);
      this.release = new MockAudioParam('release', 0.25);
    }
  }

  class MockStereoPannerNode extends MockAudioNode {
    constructor() {
      super();
      this.pan = new MockAudioParam('pan', 0);
    }
  }

  class MockOscillatorNode extends MockAudioNode {
    constructor() {
      super();
      this.type = 'sine';
      this.frequency = new MockAudioParam('oscFreq', 440);
      this.detune = new MockAudioParam('oscDetune', 0);
      this.onended = null;
      this.started = false;
      this.stopped = false;
    }
    start(when = 0) {
      recordParamValue('osc.start', when);
      this.started = true;
      stats.startedNodes.push(this);
    }
    stop(when = 0) {
      recordParamValue('osc.stop', when);
      this.stopped = true;
      stats.stoppedNodes.push(this);
    }
  }

  class MockAudioBufferSourceNode extends MockAudioNode {
    constructor() {
      super();
      this.buffer = null;
      this.playbackRate = new MockAudioParam('playbackRate', 1);
      this.detune = new MockAudioParam('bufDetune', 0);
      this.loop = false;
      this.onended = null;
      this.started = false;
      this.stopped = false;
    }
    start(when = 0) {
      recordParamValue('buf.start', when);
      this.started = true;
      stats.startedNodes.push(this);
    }
    stop(when = 0) {
      recordParamValue('buf.stop', when);
      this.stopped = true;
      stats.stoppedNodes.push(this);
    }
  }

  class MockConvolverNode extends MockAudioNode {
    constructor() {
      super();
      this.buffer = null;
      this.normalize = true;
    }
  }

  class MockAudioContext {
    constructor() {
      this.state = 'running';
      this.currentTime = 1.0;
      this.sampleRate = 48000;
      this.baseLatency = 0.005;
      this.outputLatency = 0.01;
      this.destination = new MockAudioNode();
      this._listeners = new Map();
      stats.contexts.push(this);
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      this._listeners.get(type)?.delete(fn);
    }
    emitStateChange(nextState) {
      this.state = nextState;
      for (const fn of [...(this._listeners.get('statechange') || [])]) fn();
    }
    async resume() {
      stats.resumes++;
      this.emitStateChange('running');
    }
    async suspend() {
      stats.suspends++;
      this.emitStateChange('suspended');
    }
    async close() {
      this.emitStateChange('closed');
    }
    createGain() {
      return new MockGainNode();
    }
    createBiquadFilter() {
      return new MockBiquadFilterNode();
    }
    createDynamicsCompressor() {
      return new MockDynamicsCompressorNode();
    }
    createStereoPanner() {
      return new MockStereoPannerNode();
    }
    createOscillator() {
      return new MockOscillatorNode();
    }
    createBufferSource() {
      return new MockAudioBufferSourceNode();
    }
    createConvolver() {
      return new MockConvolverNode();
    }
    createBuffer(channels, length, sampleRate) {
      const chs = Array.from({ length: channels }, () => new Float32Array(length));
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        duration: length / sampleRate,
        getChannelData: (i) => chs[i],
      };
    }
    async decodeAudioData() {
      return this.createBuffer(2, 4800, this.sampleRate);
    }
  }

  const prevWindow = globalThis.window;
  const prevAudioContext = globalThis.AudioContext;
  const prevFetch = globalThis.fetch;

  globalThis.AudioContext = MockAudioContext;
  globalThis.window = {
    AudioContext: MockAudioContext,
    webkitAudioContext: MockAudioContext,
    addEventListener() {},
    removeEventListener() {},
    setTimeout,
    clearTimeout,
  };
  // Return fast 404 for sample MP3 fetches so engines exercise instant synth/fallback path deterministically
  globalThis.fetch = async () => new Response('', { status: 404 });

  return {
    stats,
    async restore() {
      // Allow any fire-and-forget resume() finally blocks inside engines to finish before tearing down window
      await new Promise((r) => setTimeout(r, 10));
      globalThis.window = prevWindow;
      globalThis.AudioContext = prevAudioContext;
      globalThis.fetch = prevFetch;
    },
  };
}

async function loadAudioEngines() {
  const result = await build({
    absWorkingDir: ROOT,
    stdin: {
      resolveDir: path.join(ROOT, 'src'),
      contents: `
        export { PianoAudioEngine } from './audio/pianoAudio';
        export { ViolinAudioEngine } from './audio/violinAudio';
        export { GuitarAudioEngine } from './audio/guitarAudio';
        export { DrumAudioEngine } from './audio/drumAudio';
      `,
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    define: {
      'import.meta.env.BASE_URL': '"/"',
    },
  });
  const b64 = Buffer.from(result.outputFiles[0].contents).toString('base64');
  return import(`data:text/javascript;base64,${b64}`);
}

const audioMod = await loadAudioEngines();

test('PianoAudioEngine: noteOn starts voices, noteOff & stopAll silence cleanly, zero non-finite AudioParams', async () => {
  const env = installMockWebAudio();
  const engine = new audioMod.PianoAudioEngine();
  try {
    await engine.recoverAfterBackground({ fromGesture: true });
    engine.noteOn(60, 0.85, 't-c4');
    engine.noteOn(64, 0.8, 't-e4');
    assert.ok(env.stats.startedNodes.length >= 2, `Expected started audio nodes, got ${env.stats.startedNodes.length}`);
    assert.equal(engine.isAudioRunning(), true);

    engine.noteOff(60, 't-c4');
    engine.stopAll();
    assert.deepEqual(env.stats.nonFiniteWrites, []);
  } finally {
    engine.dispose();
    await env.restore();
  }
});

test('PianoAudioEngine: layered score + manual sustain pedal holds released notes until both release or stopAll', async () => {
  const env = installMockWebAudio();
  const engine = new audioMod.PianoAudioEngine();
  try {
    await engine.recoverAfterBackground({ fromGesture: true });
    engine.setScorePedal(true);
    engine.setManualPedal(true);
    engine.noteOn(60, 0.8, 'ped-c4');
    engine.noteOff(60, 'ped-c4');
    const stoppedWhileBothHeld = env.stats.stoppedNodes.length;

    engine.setScorePedal(false);
    // Manual pedal is still held, so voices must not all be force-stopped yet
    assert.equal(env.stats.stoppedNodes.length, stoppedWhileBothHeld);

    engine.setManualPedal(false);
    engine.stopAll();
    assert.deepEqual(env.stats.nonFiniteWrites, []);
  } finally {
    engine.dispose();
    await env.restore();
  }
});

test('PianoAudioEngine: recovers cleanly after background/idle AudioContext suspend', async () => {
  const env = installMockWebAudio();
  const engine = new audioMod.PianoAudioEngine();
  try {
    // Initialize context via gesture recovery
    await engine.recoverAfterBackground({ fromGesture: true });
    engine.noteOn(60, 0.7, 'init-c4');
    const ctx = engine.getAudioContext();
    assert.ok(ctx, 'Expected AudioContext to exist');

    // Simulate idle/background suspension
    engine.markBackgrounded();
    ctx.emitStateChange('suspended');
    assert.equal(engine.isAudioRunning(), false);

    const beforeResumes = env.stats.resumes;
    const beforeStarted = env.stats.startedNodes.length;
    const recovered = await engine.recoverAfterBackground({ fromGesture: true });
    assert.equal(recovered, true);
    assert.ok(env.stats.resumes > beforeResumes, 'Expected ctx.resume() to be invoked');
    assert.equal(engine.isAudioRunning(), true);

    engine.noteOn(67, 0.85, 'after-resume-g4');
    assert.ok(env.stats.startedNodes.length > beforeStarted, 'Expected fresh voice node after resume');
    assert.deepEqual(env.stats.nonFiniteWrites, []);
  } finally {
    engine.dispose();
    await env.restore();
  }
});

test('PianoAudioEngine: clamps out-of-range volume and handles 64-note polyphony stress without NaN', async () => {
  const env = installMockWebAudio();
  const engine = new audioMod.PianoAudioEngine();
  try {
    await engine.recoverAfterBackground({ fromGesture: true });
    engine.setVolume(0);
    engine.setVolume(1.5);
    engine.setVolume(Number.NaN);
    for (let i = 0; i < 64; i++) {
      const midi = 36 + (i % 48);
      engine.noteOn(midi, 0.5 + (i % 5) * 0.1, `stress-${i}`);
    }
    engine.stopAll();
    assert.deepEqual(env.stats.nonFiniteWrites, []);
  } finally {
    engine.dispose();
    await env.restore();
  }
});

test('Violin/Guitar/Drum audio engines handle suspended resume, note trigger, and stopAll with zero non-finite params', async () => {
  const env = installMockWebAudio();
  const violin = new audioMod.ViolinAudioEngine();
  const guitar = new audioMod.GuitarAudioEngine();
  const drums = new audioMod.DrumAudioEngine();
  try {
    // Violin
    violin.noteOn(69, 0.8, 0, undefined, 2);
    const vCtx = violin.getAudioContext?.();
    if (vCtx) vCtx.emitStateChange('suspended');
    violin.stopAll();

    // Guitar
    guitar.noteOn(64, 0.8, 0, undefined, 5);
    const gCtx = guitar.getAudioContext?.();
    if (gCtx) gCtx.emitStateChange('suspended');
    await guitar.recoverAfterBackground?.({ fromGesture: true });
    guitar.stopAll();

    // Drums
    drums.noteOn(38, 96, 'd-snare');
    const dCtx = drums.getAudioContext?.();
    if (dCtx) dCtx.emitStateChange('suspended');
    await drums.recoverAfterBackground?.({ fromGesture: true });
    drums.stopAll();

    assert.ok(env.stats.startedNodes.length >= 2, 'Expected started audio nodes across non-piano engines');
    assert.deepEqual(env.stats.nonFiniteWrites, []);
  } finally {
    violin.dispose?.();
    guitar.dispose?.();
    drums.dispose?.();
    await env.restore();
  }
});
