/**
 * Fast pure-Node tests covering previously untested core & edge modules:
 *  - Solfege vocal phrase octave planning + real SingerCore DSP with voice-bank.json
 *  - MetronomeAudioEngine lifecycle, accent scaling, clamping, and leak-free stopAll
 *  - LyricsSolfegeBar React mount: phrase balancing, no octave digits, fixed/movable, beat sync
 *  - importedSongsStore (memory & mock IndexedDB) and assetCacheMeta hash freshness
 *  - sheetEngraving core geometric invariants (key sig, accidentals, ledgers, clusters, beams)
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Track MessagePorts so react-dom scheduler never keeps the Node event loop alive
const createdMessagePorts = [];
if (typeof globalThis.MessageChannel === 'function') {
  const NativeMC = globalThis.MessageChannel;
  globalThis.MessageChannel = class TrackedMC extends NativeMC {
    constructor() {
      super();
      createdMessagePorts.push(this.port1, this.port2);
    }
  };
}

after(() => {
  for (const port of createdMessagePorts) {
    try {
      port.close();
      port.unref?.();
    } catch {
      // Ignore closed ports
    }
  }
});

const bundlePromise = (async () => {
  const result = await build({
    absWorkingDir: ROOT,
    stdin: {
      resolveDir: path.join(ROOT, 'src'),
      contents: `
        export * as React from 'react';
        export { createRoot } from 'react-dom/client';
        export { act } from 'react';
        export { planPhraseOctaveShifts, solfegeVoiceAudio } from './audio/solfegeVoiceAudio';
        export { metronomeAudio } from './audio/metronomeAudio';
        export { LyricsSolfegeBar } from './components/LyricsSolfegeBar';
        export * as importedSongsStore from './utils/importedSongsStore';
        export * as assetCacheMeta from './utils/assetCacheMeta';
        export * as sheetEngraving from './utils/sheetEngraving';
        export { formatNoteBadgeText } from './utils/musicTheory';
        export { extractLeadMelody } from './utils/leadMelody';
        export { DEFAULT_SETTINGS } from './types/piano';
      `,
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    define: {
      'import.meta.env.BASE_URL': '"/"',
      'process.env.NODE_ENV': '"test"',
    },
  });
  const code = Buffer.from(result.outputFiles[0].contents).toString('base64');
  return import(`data:text/javascript;base64,${code}`);
})();

// ---------------------------------------------------------------------------
// 1. Solfege vocal phrase octave planning & real SingerCore DSP
// ---------------------------------------------------------------------------
test('planPhraseOctaveShifts keeps notes inside natural register, avoids mid-bar flips, and splits wide spans', async () => {
  const { planPhraseOctaveShifts, solfegeVoiceAudio } = await bundlePromise;

  assert.deepEqual(planPhraseOctaveShifts([]), {
    shifts: new Int16Array(0),
    baseShift: 0,
    phraseCount: 0,
    switchCount: 0,
  });

  const single = planPhraseOctaveShifts([{ midi: 92, startBeat: 0, durationBeats: 1 }]);
  assert.equal(single.shifts.length, 1);
  assert.ok(92 + single.shifts[0] >= 48 && 92 + single.shifts[0] <= 77);

  // Very low melody [30..37] shifted up into singable range [48..77]
  const lowMelody = [30, 32, 34, 35, 37].map((midi, i) => ({
    midi,
    startBeat: i,
    durationBeats: 0.9,
  }));
  const lowPlan = planPhraseOctaveShifts(lowMelody, { numerator: 4, denominator: 4 });
  for (let i = 0; i < lowMelody.length; i++) {
    const shifted = lowMelody[i].midi + lowPlan.shifts[i];
    assert.ok(shifted >= 48 && shifted <= 77, `low shifted midi out of range: ${shifted}`);
  }
  assert.equal(new Set(lowPlan.shifts).size, 1, 'same stepwise phrase must share one octave shift');

  // Very high melody [88..98] shifted down into singable range [48..77]
  const highMelody = [88, 90, 92, 95, 98].map((midi, i) => ({
    midi,
    startBeat: i,
    durationBeats: 0.9,
  }));
  const highPlan = planPhraseOctaveShifts(highMelody, { numerator: 4, denominator: 4 });
  for (let i = 0; i < highMelody.length; i++) {
    const shifted = highMelody[i].midi + highPlan.shifts[i];
    assert.ok(shifted >= 48 && shifted <= 77, `high shifted midi out of range: ${shifted}`);
  }

  // Same-bar stepwise run must NOT flip octave mid-bar
  const sameBar = [60, 62, 64, 65].map((midi, i) => ({
    midi,
    startBeat: i * 0.5,
    durationBeats: 0.45,
  }));
  const barPlan = planPhraseOctaveShifts(sameBar, { numerator: 4, denominator: 4 });
  assert.equal(new Set(barPlan.shifts).size, 1);

  // Wide span (>28 semitones) split cleanly across bar boundary leap
  const wide = [
    { midi: 36, startBeat: 0, durationBeats: 1 },
    { midi: 38, startBeat: 1, durationBeats: 1 },
    { midi: 40, startBeat: 2, durationBeats: 1 },
    { midi: 43, startBeat: 3, durationBeats: 1 },
    { midi: 84, startBeat: 4, durationBeats: 1 },
    { midi: 86, startBeat: 5, durationBeats: 1 },
    { midi: 88, startBeat: 6, durationBeats: 1 },
    { midi: 91, startBeat: 7, durationBeats: 1 },
  ];
  const widePlan = planPhraseOctaveShifts(wide, { numerator: 4, denominator: 4 });
  assert.ok(widePlan.phraseCount >= 2, 'wide span should split into multiple phrases');
  assert.ok(widePlan.switchCount >= 1);
  for (let i = 0; i < wide.length; i++) {
    const shifted = wide[i].midi + widePlan.shifts[i];
    assert.ok(shifted >= 48 && shifted <= 77, `wide shifted midi out of range: ${shifted}`);
  }

  // Safe volume clamping and idle stopAll
  solfegeVoiceAudio.setVolume(Number.NaN);
  solfegeVoiceAudio.setVolume(-1);
  solfegeVoiceAudio.setVolume(5);
  assert.doesNotThrow(() => solfegeVoiceAudio.stopAll());
});

test('SingerCore renders all 7 solfege syllables, high F5, and rapid notes cleanly without NaN or clipping', async () => {
  const singerUrl = pathToFileURL(path.join(ROOT, 'public/audio/solfege/singer-processor.js')).href;
  const { SingerCore } = await import(singerUrl);
  const bank = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/audio/solfege/voice-bank.json'), 'utf8'));

  const sr = 24000;
  const core = new SingerCore(sr);
  assert.ok(core.setBank(bank) > 0, 'voice-bank.json must load at least 1 anchor');

  const events = [
    { t: 0.0, midi: 60, syl: 'do', dur: 0.25, vel: 90, id: 's1' },
    { t: 0.25, midi: 62, syl: 're', dur: 0.25, vel: 90, id: 's2' },
    { t: 0.5, midi: 64, syl: 'mi', dur: 0.25, vel: 90, id: 's3' },
    { t: 0.75, midi: 65, syl: 'fa', dur: 0.25, vel: 90, id: 's4' },
    { t: 1.0, midi: 67, syl: 'sol', dur: 0.25, vel: 90, id: 's5' },
    { t: 1.25, midi: 69, syl: 'la', dur: 0.25, vel: 90, id: 's6' },
    { t: 1.5, midi: 71, syl: 'si', dur: 0.25, vel: 90, id: 's7' },
    // High register F5 (MIDI 77)
    { t: 1.75, midi: 77, syl: 'fa', dur: 0.35, vel: 95, id: 's8' },
    // Rapid articulated notes (0.12s apart)
    { t: 2.15, midi: 64, syl: 'mi', dur: 0.11, vel: 85, id: 'r1' },
    { t: 2.27, midi: 65, syl: 'fa', dur: 0.11, vel: 85, id: 'r2' },
    { t: 2.39, midi: 67, syl: 'sol', dur: 0.11, vel: 85, id: 'r3' },
  ];
  for (const e of events) {
    core.post({ type: 'note', time: e.t, midi: e.midi, syl: e.syl, dur: e.dur, vel: e.vel, id: e.id });
  }

  const block = 512;
  const activeBlocks = Math.ceil((2.5 * sr) / block);
  const out = new Float32Array(block);
  let sumSq = 0;
  let totalSamples = 0;
  let peak = 0;

  for (let b = 0; b < activeBlocks; b++) {
    out.fill(0);
    core.render(out, (b * block) / sr, block, 0);
    for (let i = 0; i < block; i++) {
      const s = out[i];
      assert.equal(Number.isFinite(s), true, `non-finite sample at block ${b}[${i}]`);
      const a = Math.abs(s);
      if (a > peak) peak = a;
      sumSq += s * s;
      totalSamples++;
    }
  }

  const rms = Math.sqrt(sumSq / totalSamples);
  assert.ok(rms > 0.005, `expected audible RMS > 0.005, got ${rms}`);
  assert.ok(peak < 0.95, `expected peak < 0.95 (no clipping), got ${peak}`);

  // stopAll must decay smoothly to near silence
  core.post({ type: 'stopAll' });
  let tailPeak = 0;
  for (let b = 0; b < 12; b++) {
    out.fill(0);
    core.render(out, ((activeBlocks + b) * block) / sr, block, 0);
    for (let i = 0; i < block; i++) {
      assert.equal(Number.isFinite(out[i]), true);
      if (b >= 8 && Math.abs(out[i]) > tailPeak) tailPeak = Math.abs(out[i]);
    }
  }
  assert.ok(tailPeak < 0.01, `expected tail silence after stopAll, got ${tailPeak}`);
});

// ---------------------------------------------------------------------------
// 2. MetronomeAudioEngine lifecycle & AudioParam safety
// ---------------------------------------------------------------------------
function makeMockAudioContext(state = 'running') {
  const stats = {
    closed: false,
    oscillators: [],
    gains: [],
    nodesCreated: 0,
    disconnected: 0,
    nonFiniteCalls: [],
  };

  function makeParam(initial = 0) {
    const calls = [];
    const check = (val, fnName) => {
      if (!Number.isFinite(val)) stats.nonFiniteCalls.push(`${fnName}(${val})`);
    };
    return {
      value: initial,
      calls,
      setValueAtTime(v, t) {
        check(v, 'setValueAtTime.v');
        check(t, 'setValueAtTime.t');
        calls.push({ fn: 'set', v, t });
      },
      linearRampToValueAtTime(v, t) {
        check(v, 'linearRamp.v');
        check(t, 'linearRamp.t');
        calls.push({ fn: 'lin', v, t });
      },
      exponentialRampToValueAtTime(v, t) {
        check(v, 'expRamp.v');
        check(t, 'expRamp.t');
        calls.push({ fn: 'exp', v, t });
      },
    };
  }

  function makeNodeBase() {
    stats.nodesCreated++;
    const node = {
      connected: true,
      connect() {
        return node;
      },
      disconnect() {
        if (node.connected) {
          node.connected = false;
          stats.disconnected++;
        }
      },
    };
    return node;
  }

  const ctx = {
    state,
    sampleRate: 44100,
    currentTime: 5.0,
    destination: { kind: 'destination' },
    createBuffer(channels, length, sampleRate) {
      const data = new Float32Array(length);
      return { channels, length, sampleRate, getChannelData: () => data };
    },
    createGain() {
      const n = makeNodeBase();
      n.gain = makeParam(1);
      stats.gains.push(n);
      return n;
    },
    createOscillator() {
      const n = makeNodeBase();
      n.type = 'sine';
      n.frequency = makeParam(440);
      n.startedAt = null;
      n.stoppedAt = null;
      n.start = (t) => {
        if (!Number.isFinite(t)) stats.nonFiniteCalls.push(`osc.start(${t})`);
        n.startedAt = t;
      };
      n.stop = (t) => {
        if (!Number.isFinite(t)) stats.nonFiniteCalls.push(`osc.stop(${t})`);
        n.stoppedAt = t;
      };
      stats.oscillators.push(n);
      return n;
    },
    createBiquadFilter() {
      const n = makeNodeBase();
      n.type = 'bandpass';
      n.frequency = makeParam(1000);
      n.Q = makeParam(1);
      return n;
    },
    createBufferSource() {
      const n = makeNodeBase();
      n.buffer = null;
      n.start = (t) => {
        if (!Number.isFinite(t)) stats.nonFiniteCalls.push(`src.start(${t})`);
      };
      n.stop = (t) => {
        if (!Number.isFinite(t)) stats.nonFiniteCalls.push(`src.stop(${t})`);
      };
      return n;
    },
    async resume() {
      ctx.state = 'running';
    },
    async close() {
      stats.closed = true;
      ctx.state = 'closed';
    },
  };

  return { ctx, stats };
}

test('MetronomeAudioEngine handles shared vs owned AudioContext, accent scaling, clamping, and cleanup', async () => {
  const { metronomeAudio } = await bundlePromise;
  const prevWindow = globalThis.window;

  try {
    // Shared context must NOT be closed on dispose()
    const shared = makeMockAudioContext('running');
    metronomeAudio.ensureStarted(shared.ctx, shared.ctx.destination);

    // Accent beat (higher frequency & gain than non-accent)
    metronomeAudio.playBeat(true, 0.8, 1.0); // past `when` clamped to currentTime (5.0)
    const accentFreq = shared.stats.oscillators[0].frequency.calls[0].v;
    const accentStart = shared.stats.oscillators[0].startedAt;
    const accentPeakGain = shared.stats.gains[1].gain.calls[1].v;
    assert.equal(accentStart, 5.0, 'when < currentTime must clamp to currentTime');

    metronomeAudio.playBeat(false, 0.8, 5.5);
    const weakFreq = shared.stats.oscillators[2].frequency.calls[0].v;
    const weakPeakGain = shared.stats.gains[5].gain.calls[1].v;
    assert.ok(accentFreq > weakFreq);
    assert.ok(accentPeakGain > weakPeakGain);

    // Volume 0 / NaN produce zero additional oscillators
    const oscBeforeMute = shared.stats.oscillators.length;
    metronomeAudio.playBeat(true, 0, 6.0);
    metronomeAudio.playBeat(true, Number.NaN, 6.0);
    assert.equal(shared.stats.oscillators.length, oscBeforeMute);

    // Suspended context skips safely
    shared.ctx.state = 'suspended';
    metronomeAudio.playBeat(true, 0.8, 6.0);
    assert.equal(shared.stats.oscillators.length, oscBeforeMute);
    shared.ctx.state = 'running';

    metronomeAudio.stopAll();
    assert.equal(shared.stats.disconnected, shared.stats.nodesCreated, 'stopAll must disconnect all created nodes');
    assert.deepEqual(shared.stats.nonFiniteCalls, []);

    metronomeAudio.dispose();
    assert.equal(shared.stats.closed, false, 'shared AudioContext must stay open after dispose()');

    // Owned context MUST be closed on dispose()
    const owned = makeMockAudioContext('running');
    globalThis.window = {
      AudioContext: class {
        constructor() {
          return owned.ctx;
        }
      },
    };
    metronomeAudio.ensureStarted();
    metronomeAudio.playBeat(true, 0.5);
    assert.ok(owned.stats.oscillators.length >= 2);
    metronomeAudio.dispose();
    assert.equal(owned.stats.closed, true, 'owned AudioContext must close on dispose()');
    assert.deepEqual(owned.stats.nonFiniteCalls, []);
  } finally {
    metronomeAudio.dispose();
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
});

// ---------------------------------------------------------------------------
// 3. LyricsSolfegeBar React mount (minimal Node DOM)
// ---------------------------------------------------------------------------
class FakeEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.bubbles = Boolean(init.bubbles);
    this.cancelable = Boolean(init.cancelable);
    this.defaultPrevented = false;
  }
  initEvent(type, bubbles = false, cancelable = false) {
    this.type = type;
    this.bubbles = Boolean(bubbles);
    this.cancelable = Boolean(cancelable);
  }
  preventDefault() {
    this.defaultPrevented = true;
  }
  stopPropagation() {}
}

class FakeClassList {
  constructor(el) {
    this._el = el;
    this._set = new Set();
  }
  _syncFrom(str) {
    this._set = new Set(String(str || '').split(/\s+/).filter(Boolean));
  }
  _flush() {
    this._el._attrs.set('class', [...this._set].join(' '));
  }
  add(...names) {
    for (const n of names) if (n) this._set.add(n);
    this._flush();
  }
  remove(...names) {
    for (const n of names) this._set.delete(n);
    this._flush();
  }
  contains(n) {
    return this._set.has(n);
  }
  toggle(n, force) {
    const next = force !== undefined ? Boolean(force) : !this._set.has(n);
    if (next) this._set.add(n);
    else this._set.delete(n);
    this._flush();
    return next;
  }
}

function createMiniDom() {
  class MiniNode {
    constructor(nodeType, nodeName, ownerDocument) {
      this.nodeType = nodeType;
      this.nodeName = nodeName;
      this.ownerDocument = ownerDocument;
      this.parentNode = null;
      this.childNodes = [];
      this._listeners = new Map();
    }
    get firstChild() {
      return this.childNodes[0] ?? null;
    }
    get nextSibling() {
      if (!this.parentNode) return null;
      const i = this.parentNode.childNodes.indexOf(this);
      return i >= 0 ? (this.parentNode.childNodes[i + 1] ?? null) : null;
    }
    get children() {
      return this.childNodes.filter((c) => c.nodeType === 1);
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      this._listeners.get(type)?.delete(fn);
    }
    dispatchEvent(ev) {
      if (!ev.target) ev.target = this;
      ev.currentTarget = this;
      const set = this._listeners.get(ev.type);
      if (set) for (const fn of [...set]) fn.call(this, ev);
      if (ev.bubbles && this.parentNode) this.parentNode.dispatchEvent(ev);
      return !ev.defaultPrevented;
    }
    appendChild(child) {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.childNodes.push(child);
      return child;
    }
    insertBefore(child, ref) {
      if (!ref) return this.appendChild(child);
      if (child.parentNode) child.parentNode.removeChild(child);
      const i = this.childNodes.indexOf(ref);
      if (i < 0) return this.appendChild(child);
      child.parentNode = this;
      this.childNodes.splice(i, 0, child);
      return child;
    }
    removeChild(child) {
      const i = this.childNodes.indexOf(child);
      if (i >= 0) {
        this.childNodes.splice(i, 1);
        child.parentNode = null;
      }
      return child;
    }
    get textContent() {
      if (this.nodeType === 3) return this.nodeValue;
      return this.childNodes.map((c) => c.textContent).join('');
    }
    set textContent(v) {
      if (this.nodeType === 3) {
        this.nodeValue = String(v ?? '');
      } else {
        this.childNodes = [];
        if (v !== '' && v != null) this.appendChild(this.ownerDocument.createTextNode(String(v)));
      }
    }
  }

  class MiniElement extends MiniNode {
    constructor(tagName, ownerDocument, ns = 'http://www.w3.org/1999/xhtml') {
      super(1, tagName.toUpperCase(), ownerDocument);
      this.tagName = this.nodeName;
      this.localName = tagName;
      this.namespaceURI = ns;
      this._attrs = new Map();
      this.style = { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' };
      this.classList = new FakeClassList(this);
      this.scrollWidth = 0;
    }
    get className() {
      return this._attrs.get('class') ?? '';
    }
    set className(v) {
      const s = String(v ?? '');
      this._attrs.set('class', s);
      this.classList._syncFrom(s);
    }
    setAttribute(k, v) {
      const s = String(v);
      this._attrs.set(k, s);
      if (k === 'class') this.classList._syncFrom(s);
    }
    setAttributeNS(_ns, k, v) {
      this.setAttribute(k, v);
    }
    getAttribute(k) {
      return this._attrs.has(k) ? this._attrs.get(k) : null;
    }
    removeAttribute(k) {
      this._attrs.delete(k);
      if (k === 'class') this.classList._syncFrom('');
    }
    scrollIntoView() {}
    querySelectorAll(selector) {
      const results = [];
      const walk = (node) => {
        for (const ch of node.childNodes) {
          if (ch.nodeType === 1) {
            if (matchesSimpleSelector(ch, selector)) results.push(ch);
            walk(ch);
          }
        }
      };
      walk(this);
      return results;
    }
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] ?? null;
    }
  }

  function matchesSimpleSelector(el, sel) {
    if (sel.startsWith('.')) return el.classList.contains(sel.slice(1));
    return el.tagName === sel.toUpperCase();
  }

  const doc = {
    nodeType: 9,
    documentElement: null,
    body: null,
    createElement(tag) {
      return new MiniElement(tag, doc);
    },
    createElementNS(ns, tag) {
      return new MiniElement(tag, doc, ns);
    },
    createTextNode(text) {
      const n = new MiniNode(3, '#text', doc);
      n.nodeValue = String(text);
      return n;
    },
    createComment(text) {
      const n = new MiniNode(8, '#comment', doc);
      n.nodeValue = String(text);
      return n;
    },
    createEvent() {
      return new FakeEvent('click');
    },
    addEventListener() {},
    removeEventListener() {},
  };
  doc.documentElement = new MiniElement('html', doc);
  doc.body = new MiniElement('body', doc);
  doc.documentElement.appendChild(doc.body);
  return { doc, MiniElement, MiniNode };
}

test('LyricsSolfegeBar balances phrases, omits octave digits, toggles fixed/movable, and updates chip highlights', async () => {
  const { React, createRoot, act, LyricsSolfegeBar, extractLeadMelody } = await bundlePromise;
  const { doc, MiniElement, MiniNode } = createMiniDom();

  const saved = {
    window: globalThis.window,
    document: globalThis.document,
    Element: globalThis.Element,
    Node: globalThis.Node,
    HTMLElement: globalThis.HTMLElement,
    SVGElement: globalThis.SVGElement,
    HTMLIFrameElement: globalThis.HTMLIFrameElement,
    HTMLInputElement: globalThis.HTMLInputElement,
    HTMLTextAreaElement: globalThis.HTMLTextAreaElement,
    IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT,
  };
  const savedNavigatorDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

  class DummyEl extends MiniElement {}
  globalThis.window = {
    document: doc,
    location: { search: '', pathname: '/', hostname: 'localhost', protocol: 'http:' },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    Element: MiniElement,
    Node: MiniNode,
    HTMLElement: MiniElement,
    SVGElement: DummyEl,
    HTMLIFrameElement: DummyEl,
    HTMLInputElement: DummyEl,
    HTMLTextAreaElement: DummyEl,
    addEventListener() {},
    removeEventListener() {},
  };
  doc.defaultView = globalThis.window;
  doc.activeElement = null;
  globalThis.document = doc;
  Object.defineProperty(globalThis, 'navigator', {
    value: { language: 'zh-CN', userAgent: 'node' },
    configurable: true,
    writable: true,
  });
  globalThis.Element = MiniElement;
  globalThis.Node = MiniNode;
  globalThis.HTMLElement = MiniElement;
  globalThis.SVGElement = DummyEl;
  globalThis.HTMLIFrameElement = DummyEl;
  globalThis.HTMLInputElement = DummyEl;
  globalThis.HTMLTextAreaElement = DummyEl;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;

  // 20-note continuous melody in G major (G4 = 67 => fixed "Sol", movable "Do")
  const notes = Array.from({ length: 20 }, (_, i) => ({
    id: `n${i}`,
    midi: [67, 69, 71, 72, 74, 71, 69, 67][i % 8],
    startBeat: i * 0.5,
    durationBeats: 0.45,
    hand: 'right',
    finger: 3,
    velocity: 84,
  }));
  const song = {
    id: 'solfege-bar-test',
    titleZh: '唱名测试曲',
    titleEn: 'Solfege Test',
    composer: 'Test',
    category: 'beginner',
    difficulty: 1,
    bpm: 100,
    tempoMarking: 'Moderato',
    timeSignature: { numerator: 4, denominator: 4 },
    timeSignatureChanges: [],
    keySignature: { tonic: 'G', mode: 'major', sharps: 1, labelZh: 'G大调', labelEn: 'G major' },
    pickupBeats: 0,
    totalBeats: 12,
    description: 'Test',
    techniqueFocus: [],
    accentColor: '#ffffff',
    notes,
    pedalEvents: [],
    dynamics: [],
  };
  const leadMelody = extractLeadMelody(song);
  assert.equal(leadMelody.length, 20);

  const container = doc.createElement('div');
  doc.body.appendChild(container);
  const root = createRoot(container);
  const beatUpdaterRef = { current: null };
  let hideCalls = 0;

  try {
    await act(async () => {
      root.render(
        React.createElement(LyricsSolfegeBar, {
          song,
          leadMelody,
          solfegeSystem: 'fixed',
          onChangeSolfegeSystem: () => {},
          onHideBar: () => {
            hideCalls++;
          },
          beatUpdaterRef,
        }),
      );
    });

    assert.equal(typeof beatUpdaterRef.current, 'function');
    const fixedChips = container.querySelectorAll('.solfege-chip');
    assert.ok(fixedChips.length >= 3 && fixedChips.length <= 8, `expected 3..8 chips per balanced phrase, got ${fixedChips.length}`);
    for (const chip of fixedChips) {
      assert.equal(/\d/.test(chip.textContent), false, `chip must not contain octave digit: "${chip.textContent}"`);
    }
    assert.equal(fixedChips[0].textContent, 'Sol');

    // No "next line" row
    assert.equal(container.querySelectorAll('.solfege-next-line').length, 0);

    // Cold start & forward beat progression
    await act(async () => {
      beatUpdaterRef.current(0.05, 0);
    });
    assert.equal(container.querySelectorAll('.solfege-chip')[0].classList.contains('is-current'), true);

    await act(async () => {
      beatUpdaterRef.current(1.05, 0); // note index 2
    });
    const chipsAfterStep = container.querySelectorAll('.solfege-chip');
    assert.equal(chipsAfterStep[0].classList.contains('is-past'), true);
    assert.equal(chipsAfterStep[2].classList.contains('is-current'), true);

    // Advance into a later phrase (beat 6.05 => note index 12)
    await act(async () => {
      beatUpdaterRef.current(6.05, 0);
    });
    const nextPhraseChips = container.querySelectorAll('.solfege-chip');
    assert.ok(nextPhraseChips.length >= 3 && nextPhraseChips.length <= 8);
    assert.ok(nextPhraseChips.some((c) => c.classList.contains('is-current')));

    // Rewind back to beat 0
    await act(async () => {
      beatUpdaterRef.current(0.0, 0);
    });
    const rewoundChips = container.querySelectorAll('.solfege-chip');
    assert.equal(rewoundChips[0].textContent, 'Sol');
    assert.equal(rewoundChips[0].classList.contains('is-current'), true);

    // Switch to movable-do (G4 in G major => Do)
    await act(async () => {
      root.render(
        React.createElement(LyricsSolfegeBar, {
          song,
          leadMelody,
          solfegeSystem: 'movable',
          onChangeSolfegeSystem: () => {},
          onHideBar: () => {
            hideCalls++;
          },
          beatUpdaterRef,
        }),
      );
    });
    const movableChips = container.querySelectorAll('.solfege-chip');
    assert.equal(movableChips[0].textContent, 'Do');
    for (const chip of movableChips) {
      assert.equal(/\d/.test(chip.textContent), false);
    }

    // Hide button triggers callback
    const hideBtn = container.querySelector('.solfege-hide-btn');
    assert.ok(hideBtn, 'hide button should exist');
    await act(async () => {
      hideBtn.dispatchEvent(new FakeEvent('click', { bubbles: true, cancelable: true }));
    });
    assert.equal(hideCalls, 1);
  } finally {
    try {
      await act(async () => {
        root.unmount();
      });
    } catch {
      // Preserve primary test failure when React root is already in a broken state
    }
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete globalThis[k];
      else globalThis[k] = v;
    }
    if (savedNavigatorDesc) {
      Object.defineProperty(globalThis, 'navigator', savedNavigatorDesc);
    } else {
      delete globalThis.navigator;
    }
  }
});

// ---------------------------------------------------------------------------
// 4. importedSongsStore & assetCacheMeta
// ---------------------------------------------------------------------------
test('importedSongsStore works in memory mode and mock IndexedDB mode with error safety', async () => {
  const { importedSongsStore } = await bundlePromise;
  const prevIdb = globalThis.indexedDB;

  try {
    // A. No indexedDB => memory mode
    delete globalThis.indexedDB;
    await importedSongsStore.saveImportedSong({ id: 'mem-1', importedAt: 100 });
    await importedSongsStore.saveImportedSong({ id: 'mem-2', importedAt: 300 });
    const memLoaded = await importedSongsStore.loadImportedSongs();
    assert.deepEqual(
      memLoaded.map((r) => r.id),
      ['mem-2', 'mem-1'],
    );
    await importedSongsStore.deleteImportedSong('mem-2');
    const memAfterDel = await importedSongsStore.loadImportedSongs();
    assert.deepEqual(
      memAfterDel.map((r) => r.id),
      ['mem-1'],
    );
    await importedSongsStore.deleteImportedSong('mem-1');

    // B. Mock IndexedDB with onupgradeneeded, put, getAll, delete
    const storeMap = new Map();
    let upgradeCalled = false;
    const makeAsyncReq = (run) => {
      const req = { result: undefined, onsuccess: null, onerror: null, onupgradeneeded: null };
      queueMicrotask(() => run(req));
      return req;
    };
    const mockDb = {
      objectStoreNames: {
        contains: () => upgradeCalled,
      },
      createObjectStore() {
        upgradeCalled = true;
      },
      transaction() {
        const tx = {
          oncomplete: null,
          onerror: null,
          objectStore() {
            return {
              put(rec) {
                storeMap.set(rec.id, rec);
                queueMicrotask(() => tx.oncomplete?.());
              },
              delete(id) {
                storeMap.delete(id);
                queueMicrotask(() => tx.oncomplete?.());
              },
              getAll() {
                return makeAsyncReq((req) => {
                  req.result = Array.from(storeMap.values());
                  req.onsuccess?.();
                });
              },
            };
          },
        };
        return tx;
      },
    };
    globalThis.indexedDB = {
      open() {
        return makeAsyncReq((req) => {
          req.result = mockDb;
          req.onupgradeneeded?.();
          req.onsuccess?.();
        });
      },
    };

    await importedSongsStore.saveImportedSong({ id: 'idb-a', importedAt: 10 });
    await importedSongsStore.saveImportedSong({ id: 'idb-b', importedAt: 50 });
    assert.equal(upgradeCalled, true);
    assert.deepEqual(
      (await importedSongsStore.loadImportedSongs()).map((r) => r.id),
      ['idb-b', 'idb-a'],
    );
    await importedSongsStore.deleteImportedSong('idb-b');
    assert.deepEqual(
      (await importedSongsStore.loadImportedSongs()).map((r) => r.id),
      ['idb-a'],
    );

    // C. IndexedDB open error degrades safely to memory records
    globalThis.indexedDB = {
      open() {
        return makeAsyncReq((req) => {
          req.onerror?.();
        });
      },
    };
    const degraded = await importedSongsStore.loadImportedSongs();
    assert.deepEqual(
      degraded.map((r) => r.id),
      ['idb-a'],
    );
    await importedSongsStore.deleteImportedSong('idb-a');
  } finally {
    if (prevIdb === undefined) delete globalThis.indexedDB;
    else globalThis.indexedDB = prevIdb;
  }
});

test('assetCacheMeta validates stored hashes and survives corrupted JSON or put errors', async () => {
  const { assetCacheMeta } = await bundlePromise;
  const bucket = new Map();
  const mockCache = {
    async match(key) {
      const res = bucket.get(key);
      return res ? res.clone() : undefined;
    },
    async put(key, res) {
      bucket.set(key, res);
    },
  };

  assert.equal(await assetCacheMeta.isCacheHashFresh(mockCache, assetCacheMeta.MODEL_META_URL, ''), true);
  assert.equal(await assetCacheMeta.isCacheHashFresh(mockCache, assetCacheMeta.MODEL_META_URL, 'abc12345'), false);

  await assetCacheMeta.writeStoredCacheHash(mockCache, assetCacheMeta.MODEL_META_URL, 'abc12345');
  assert.equal(await assetCacheMeta.readStoredCacheHash(mockCache, assetCacheMeta.MODEL_META_URL), 'abc12345');
  assert.equal(await assetCacheMeta.isCacheHashFresh(mockCache, assetCacheMeta.MODEL_META_URL, 'abc12345'), true);
  assert.equal(await assetCacheMeta.isCacheHashFresh(mockCache, assetCacheMeta.MODEL_META_URL, 'deadbeef'), false);

  // Corrupted JSON treated as missing/stale
  bucket.set(assetCacheMeta.AUDIO_META_URL, new Response('{not-json', { status: 200 }));
  assert.equal(await assetCacheMeta.readStoredCacheHash(mockCache, assetCacheMeta.AUDIO_META_URL), null);
  assert.equal(await assetCacheMeta.isCacheHashFresh(mockCache, assetCacheMeta.AUDIO_META_URL, 'abc12345'), false);

  // put() error swallowed safely
  const throwingCache = {
    async match() {
      return undefined;
    },
    async put() {
      throw new Error('quota exceeded');
    },
  };
  await assetCacheMeta.writeStoredCacheHash(throwingCache, assetCacheMeta.MODEL_META_URL, 'abc12345');
});

// ---------------------------------------------------------------------------
// 5. sheetEngraving core geometric invariants
// ---------------------------------------------------------------------------
test('sheetEngraving preserves key signatures, measure accidental memory, ledgers, cluster offsets, and beams', async () => {
  const { sheetEngraving: se } = await bundlePromise;

  // Key signature map across -7..+7
  for (let sharps = -7; sharps <= 7; sharps++) {
    const map = se.getKeySignatureMap(sharps);
    assert.equal(map.size, Math.abs(sharps));
    for (const sym of map.values()) {
      assert.equal(sym, sharps > 0 ? '♯' : '♭');
    }
  }

  // Measure accidental memory: remember sharp, suppress repeat, emit natural on cancel, null on tie continuation
  const cMajor = { tonic: 'C', mode: 'major', sharps: 0, labelZh: 'C', labelEn: 'C' };
  const mem = new Map();
  assert.equal(se.resolveMeasureAccidental({ midi: 61, diatonicStep: 0, rawSymbol: '♯', isContinuation: false, keySignature: cMajor, measureMemory: mem }), '♯');
  assert.equal(se.resolveMeasureAccidental({ midi: 61, diatonicStep: 0, rawSymbol: '♯', isContinuation: false, keySignature: cMajor, measureMemory: mem }), null);
  assert.equal(se.resolveMeasureAccidental({ midi: 61, diatonicStep: 0, rawSymbol: '♯', isContinuation: true, keySignature: cMajor, measureMemory: mem }), null);
  assert.equal(se.resolveMeasureAccidental({ midi: 60, diatonicStep: 0, rawSymbol: null, isContinuation: false, keySignature: cMajor, measureMemory: mem }), '♮');

  // Key-restoring cancellation (G major F#4 -> F4 natural -> F#4 restores sharp)
  const gMajor = { tonic: 'G', mode: 'major', sharps: 1, labelZh: 'G', labelEn: 'G' };
  const gMem = new Map();
  assert.equal(se.resolveMeasureAccidental({ midi: 65, diatonicStep: 3, rawSymbol: '♮', isContinuation: false, keySignature: gMajor, measureMemory: gMem }), '♮');
  assert.equal(se.resolveMeasureAccidental({ midi: 66, diatonicStep: 3, rawSymbol: null, isContinuation: false, keySignature: gMajor, measureMemory: gMem }), '♯');

  // Key-restoring cancellation (F major B4 natural -> Bb4 restores flat)
  const fMajor = { tonic: 'F', mode: 'major', sharps: -1, labelZh: 'F', labelEn: 'F' };
  const fMem = new Map();
  assert.equal(se.resolveMeasureAccidental({ midi: 71, diatonicStep: 6, rawSymbol: '♮', isContinuation: false, keySignature: fMajor, measureMemory: fMem }), '♮');
  assert.equal(se.resolveMeasureAccidental({ midi: 70, diatonicStep: 6, rawSymbol: null, isContinuation: false, keySignature: fMajor, measureMemory: fMem }), '♭');

  // Explicit natural on an unaltered key degree does NOT emit duplicate natural when reverting to default null
  const cMem2 = new Map();
  assert.equal(se.resolveMeasureAccidental({ midi: 60, diatonicStep: 0, rawSymbol: '♮', isContinuation: false, keySignature: cMajor, measureMemory: cMem2 }), '♮');
  assert.equal(se.resolveMeasureAccidental({ midi: 60, diatonicStep: 0, rawSymbol: null, isContinuation: false, keySignature: cMajor, measureMemory: cMem2 }), null);

  // Ledger lines: treble middle C4 (step 0) has 1 ledger line; A5 (step 12) has 1 ledger line; E4 (step 2) has 0
  assert.equal(se.computeLedgerLines(0, 'treble').length, 1);
  assert.equal(se.computeLedgerLines(12, 'treble').length, 1);
  assert.equal(se.computeLedgerLines(2, 'treble').length, 0);
  assert.equal(se.computeLedgerLines(0, 'bass').length, 1);

  // Second-interval notehead displacement avoids overlaps
  const upOffsets = se.computeChordNoteheadOffsets([0, 1, 3], -1);
  assert.deepEqual(upOffsets, [0, 9.6, 0]);
  const downOffsets = se.computeChordNoteheadOffsets([0, 1, 3], 1);
  assert.deepEqual(downOffsets, [-9.6, 0, 0]);

  // 4-note dense accidental cluster packs into non-overlapping columns
  const items = [
    { baseY: 50, headOffsetX: 0, hasAccidental: true },
    { baseY: 45, headOffsetX: 9.6, hasAccidental: true },
    { baseY: 40, headOffsetX: 0, hasAccidental: true },
    { baseY: 35, headOffsetX: 9.6, hasAccidental: true },
  ];
  const packed = se.packChordAccidentals2D(items);
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const xi = items[i].headOffsetX + packed.accidentalOffsets[i];
      const xj = items[j].headOffsetX + packed.accidentalOffsets[j];
      const dy = Math.abs(items[i].baseY - items[j].baseY);
      const dx = Math.abs(xi - xj);
      assert.ok(dx >= 8.5 || dy >= 15, `overlapping accidentals (${i}, ${j}): dx=${dx}, dy=${dy}`);
    }
  }

  // Beam geometry stays finite with bounded slope and non-negative stem length
  for (const noteYs of [
    [40, 35, 30, 25], // ascending
    [25, 30, 35, 40], // descending
    [35, 35, 35, 35], // flat
  ]) {
    const geom = se.computeBeamGroupGeometry(
      noteYs.map((y, idx) => ({ x: 100 + idx * 24, stemDir: -1, flags: idx % 2 === 0 ? 1 : 2, noteYs: [y] })),
    );
    const slope = Math.abs((geom.primary.y2 - geom.primary.y1) / (geom.primary.x2 - geom.primary.x1));
    assert.ok(Number.isFinite(slope) && slope <= 0.18, `beam slope out of bound: ${slope}`);
    for (let i = 0; i < geom.stemBaseYs.length; i++) {
      assert.ok(Number.isFinite(geom.stemTipYs[i]));
      assert.ok(Math.abs(geom.stemBaseYs[i] - geom.stemTipYs[i]) >= 18);
    }
  }
});

test('formatNoteBadgeText respects explicit enharmonic accidental spelling for note labels', async () => {
  const { formatNoteBadgeText } = await bundlePromise;
  const aMinor = { tonic: 'A', mode: 'minor', sharps: 0, labelZh: 'a 小调', labelEn: 'A Minor' };
  assert.equal(formatNoteBadgeText(65, 1, 'note', aMinor, 'fixed', 'sharp'), 'E♯4');
  assert.equal(formatNoteBadgeText(77, 2, 'note', aMinor, 'fixed', 'sharp'), 'E♯5');
  assert.equal(formatNoteBadgeText(65, 1, 'note', aMinor, 'fixed'), 'F4');
  assert.equal(formatNoteBadgeText(77, 2, 'note', aMinor, 'fixed'), 'F5');
});
