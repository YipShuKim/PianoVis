/**
 * L2: Production DOM synchronization tests for playback indicators:
 *  - SheetMusicView playhead synchronization (cold start / no NaN swallow, +0.02 beat
 *    micro-steps, forward seek, rewind to 0, mode-switch remount, container resize re-render)
 *  - ControlBar progress waveform fill & thumb carrier alignment (< 0.5% error across seeks,
 *    micro-steps, clamping, and rewind to 0 — compatible with both clipPath and counter-translate)
 *  - FpsMonitorBadge mount race (3D stage emitting active:true before badge mounts must not
 *    stall in power-saving idle state; pausing sleeps with 0 rAF; resuming wakes cleanly)
 *
 * Mounts the real React components from `src/components/*.tsx` via `react-dom/client` on a
 * deterministic Node DOM shim so regressions inside component code (such as `65ea1ab`'s
 * `lastPlayheadPx = Number.NaN` deadlock or `renderActive = false` mount race) fail red
 * immediately even without relying on helper-only unit tests.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

// Keep scheduler timers/MessagePorts from pinning the Node test process open after tests finish
const createdMessagePorts = [];
if (typeof globalThis.MessageChannel === 'function') {
  const NativeMessageChannel = globalThis.MessageChannel;
  globalThis.MessageChannel = class TrackedMessageChannel extends NativeMessageChannel {
    constructor() {
      super();
      createdMessagePorts.push(this.port1, this.port2);
    }
  };
}

// ---------------------------------------------------------------------------
// Deterministic minimal DOM + rAF + ResizeObserver harness for react-dom/client
// ---------------------------------------------------------------------------
class FakeEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.detail = init.detail;
    this.key = init.key ?? '';
    this.target = init.target ?? null;
    this.bubbles = Boolean(init.bubbles);
    this.cancelable = Boolean(init.cancelable);
    this.deltaX = init.deltaX ?? 0;
    this.deltaY = init.deltaY ?? 0;
    this.deltaMode = init.deltaMode ?? 0;
    this.ctrlKey = Boolean(init.ctrlKey);
    this.metaKey = Boolean(init.metaKey);
    this.defaultPrevented = false;
    this._stopped = false;
  }
  initEvent(type, bubbles = false, cancelable = false) {
    this.type = type;
    this.bubbles = Boolean(bubbles);
    this.cancelable = Boolean(cancelable);
  }
  preventDefault() {
    this.defaultPrevented = true;
  }
  stopPropagation() {
    this._stopped = true;
  }
}

class EventTargetBase {
  constructor() {
    this._listeners = new Map();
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
    let cur = this;
    while (cur) {
      const set = cur._listeners?.get(ev.type);
      if (set) {
        for (const fn of [...set]) fn.call(cur, ev);
      }
      if (!ev.bubbles || ev._stopped) break;
      cur = cur.parentNode ?? null;
    }
    return !ev.defaultPrevented;
  }
}

class FakeStyle {
  constructor() {
    this._map = new Map();
  }
  setProperty(k, v) {
    const str = String(v);
    this._map.set(k, str);
    this[k] = str;
  }
  removeProperty(k) {
    this._map.delete(k);
    delete this[k];
  }
  getPropertyValue(k) {
    return this._map.get(k) ?? '';
  }
}

class FakeNode extends EventTargetBase {
  constructor(nodeType, nodeName, ownerDocument) {
    super();
    this.nodeType = nodeType;
    this.nodeName = nodeName;
    this.ownerDocument = ownerDocument;
    this.parentNode = null;
    this.childNodes = [];
  }
  get firstChild() {
    return this.childNodes[0] ?? null;
  }
  get lastChild() {
    return this.childNodes[this.childNodes.length - 1] ?? null;
  }
  get nextSibling() {
    if (!this.parentNode) return null;
    const i = this.parentNode.childNodes.indexOf(this);
    return i >= 0 ? (this.parentNode.childNodes[i + 1] ?? null) : null;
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
    const idx = this.childNodes.indexOf(ref);
    if (idx < 0) return this.appendChild(child);
    child.parentNode = this;
    this.childNodes.splice(idx, 0, child);
    return child;
  }
  removeChild(child) {
    const idx = this.childNodes.indexOf(child);
    if (idx >= 0) {
      this.childNodes.splice(idx, 1);
      child.parentNode = null;
    }
    return child;
  }
}

class FakeText extends FakeNode {
  constructor(text, doc) {
    super(3, '#text', doc);
    this._val = String(text);
  }
  get nodeValue() {
    return this._val;
  }
  set nodeValue(v) {
    this._val = String(v);
  }
  get textContent() {
    return this._val;
  }
  set textContent(v) {
    this._val = String(v);
  }
}

class FakeElement extends FakeNode {
  constructor(tagName, doc, ns = 'http://www.w3.org/1999/xhtml') {
    super(1, tagName.toUpperCase(), doc);
    this.tagName = this.nodeName;
    this.namespaceURI = ns;
    this.attributes = new Map();
    this.dataset = {};
    this.style = new FakeStyle();
    this.clientWidth = 1280;
    this.clientHeight = 280;
    this.scrollWidth = 9600;
    this.scrollLeft = 0;
    this.classList = {
      add: (...cls) => {
        const s = new Set((this.className || '').split(/\s+/).filter(Boolean));
        for (const c of cls) s.add(c);
        this.className = [...s].join(' ');
      },
      remove: (...cls) => {
        const s = new Set((this.className || '').split(/\s+/).filter(Boolean));
        for (const c of cls) s.delete(c);
        this.className = [...s].join(' ');
      },
      toggle: (c, force) => {
        const s = new Set((this.className || '').split(/\s+/).filter(Boolean));
        const has = s.has(c);
        const next = force === undefined ? !has : Boolean(force);
        if (next) s.add(c);
        else s.delete(c);
        this.className = [...s].join(' ');
        return next;
      },
      contains: (c) => (this.className || '').split(/\s+/).includes(c),
    };
  }
  get className() {
    return this.attributes.get('class') ?? '';
  }
  set className(v) {
    this.attributes.set('class', String(v));
  }
  get title() {
    return this.attributes.get('title') ?? '';
  }
  set title(v) {
    this.attributes.set('title', String(v));
  }
  setAttribute(k, v) {
    this.attributes.set(k, String(v));
  }
  setAttributeNS(_ns, k, v) {
    this.attributes.set(k, String(v));
  }
  getAttribute(k) {
    return this.attributes.has(k) ? this.attributes.get(k) : null;
  }
  removeAttribute(k) {
    this.attributes.delete(k);
  }
  get textContent() {
    return this.childNodes.map((c) => c.textContent ?? '').join('');
  }
  set textContent(v) {
    this.childNodes = [new FakeText(v, this.ownerDocument)];
  }
  getBoundingClientRect() {
    return {
      left: 0,
      top: 0,
      width: this.clientWidth,
      height: this.clientHeight,
      right: this.clientWidth,
      bottom: this.clientHeight,
    };
  }
  querySelectorAll(selector) {
    const parts = selector.trim().split(/\s+/);
    const matchesSimple = (el, sel) => {
      const attrMatch = sel.match(/\[([^\]=]+)="([^"]*)"\]/);
      if (attrMatch) {
        if (el.getAttribute(attrMatch[1]) !== attrMatch[2]) return false;
        const rest = sel.replace(attrMatch[0], '');
        return rest ? matchesSimple(el, rest) : true;
      }
      const tokens = sel.match(/([.#]?[^.#]+)/g) || [];
      for (const tok of tokens) {
        if (tok.startsWith('.')) {
          if (!el.classList.contains(tok.slice(1))) return false;
        } else if (tok.startsWith('#')) {
          if (el.getAttribute('id') !== tok.slice(1)) return false;
        } else if (el.tagName !== tok.toUpperCase()) {
          return false;
        }
      }
      return true;
    };
    const matchesChain = (el) => {
      if (!matchesSimple(el, parts[parts.length - 1])) return false;
      let cur = el.parentNode;
      for (let i = parts.length - 2; i >= 0; i--) {
        let found = false;
        while (cur && cur.nodeType === 1) {
          if (matchesSimple(cur, parts[i])) {
            found = true;
            cur = cur.parentNode;
            break;
          }
          cur = cur.parentNode;
        }
        if (!found) return false;
      }
      return true;
    };
    const out = [];
    const walk = (n) => {
      for (const c of n.childNodes) {
        if (c.nodeType === 1) {
          if (matchesChain(c)) out.push(c);
          walk(c);
        }
      }
    };
    walk(this);
    return out;
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  contains(node) {
    let cur = node ?? null;
    while (cur) {
      if (cur === this) return true;
      cur = cur.parentNode ?? null;
    }
    return false;
  }
  getContext(kind) {
    if (this.tagName !== 'CANVAS' || kind !== '2d') return null;
    if (!this._ctx2d) {
      const ctx = {
        _drawOps: 0,
        _texts: [],
        font: '',
        textBaseline: 'alphabetic',
        textAlign: 'left',
        strokeStyle: '',
        fillStyle: '',
        lineWidth: 1,
        setTransform() {},
        clearRect() {
          ctx._drawOps++;
          ctx._texts.length = 0;
        },
        beginPath() {},
        moveTo() {},
        lineTo() {},
        closePath() {},
        stroke() {
          ctx._drawOps++;
        },
        fill() {
          ctx._drawOps++;
        },
        arc() {},
        fillText(text) {
          ctx._drawOps++;
          ctx._texts.push(String(text));
        },
        measureText(text) {
          return { width: String(text).length * 6 };
        },
        setLineDash() {},
        createLinearGradient() {
          return { addColorStop() {} };
        },
        roundRect() {},
        fillRect() {
          ctx._drawOps++;
        },
        save() {},
        restore() {},
      };
      this._ctx2d = ctx;
    }
    return this._ctx2d;
  }
  focus() {}
}

class FakeDocument extends FakeNode {
  constructor() {
    super(9, '#document', null);
    this.ownerDocument = this;
    this.hidden = false;
    this.documentElement = new FakeElement('html', this);
    this.body = new FakeElement('body', this);
    this.documentElement.appendChild(this.body);
    this.defaultView = null;
  }
  createElement(tag) {
    return new FakeElement(tag, this);
  }
  createElementNS(ns, tag) {
    return new FakeElement(ns === 'http://www.w3.org/2000/svg' ? tag : tag, this, ns);
  }
  createTextNode(text) {
    return new FakeText(text, this);
  }
  createEvent() {
    return new FakeEvent('');
  }
}

// Shared controllable clock, rAF queue, and ResizeObserver registry
let fakeNowMs = 1000;
const rafQueue = new Map();
let nextRafId = 1;
const resizeObservers = new Set();

class FakeResizeObserver {
  constructor(cb) {
    this.cb = cb;
    this.targets = new Set();
  }
  observe(el) {
    this.targets.add(el);
    resizeObservers.add(this);
  }
  unobserve(el) {
    this.targets.delete(el);
  }
  disconnect() {
    this.targets.clear();
    resizeObservers.delete(this);
  }
  trigger(el, width, height) {
    if (!this.targets.has(el)) return;
    el.clientWidth = width;
    el.clientHeight = height;
    this.cb([
      {
        target: el,
        contentRect: { width, height, x: 0, y: 0, top: 0, left: 0, right: width, bottom: height },
      },
    ]);
  }
}

function flushNextRaf(stepMs = 16.6667) {
  fakeNowMs += stepMs;
  const entries = [...rafQueue.entries()];
  rafQueue.clear();
  for (const [, cb] of entries) {
    cb(fakeNowMs);
  }
  return entries.length;
}

function triggerResizeOnElement(el, width, height) {
  for (const ro of [...resizeObservers]) {
    if (ro.targets.has(el)) {
      ro.trigger(el, width, height);
    }
  }
}

const doc = new FakeDocument();
const win = Object.assign(new EventTargetBase(), {
  document: doc,
  navigator: { userAgent: 'node-test' },
  HTMLElement: FakeElement,
  HTMLIFrameElement: class {},
  Element: FakeElement,
  Node: FakeNode,
  Event: FakeEvent,
  CustomEvent: FakeEvent,
  requestAnimationFrame: (cb) => {
    const id = nextRafId++;
    rafQueue.set(id, cb);
    return id;
  },
  cancelAnimationFrame: (id) => {
    rafQueue.delete(id);
  },
  setTimeout: (fn, ms) => {
    const t = setTimeout(fn, ms);
    t.unref?.();
    return t;
  },
  clearTimeout,
  ResizeObserver: FakeResizeObserver,
  localStorage: { getItem: () => null, setItem: () => {} },
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
});
doc.defaultView = win;

globalThis.window = win;
globalThis.document = doc;
Object.defineProperty(globalThis, 'navigator', { value: win.navigator, configurable: true });
globalThis.HTMLElement = FakeElement;
globalThis.HTMLIFrameElement = win.HTMLIFrameElement;
globalThis.Element = FakeElement;
globalThis.Node = FakeNode;
globalThis.Event = FakeEvent;
globalThis.CustomEvent = FakeEvent;
globalThis.ResizeObserver = FakeResizeObserver;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.performance = {
  ...globalThis.performance,
  now: () => fakeNowMs,
};

// Bundle real production components (and playbackDomSync when present on the branch)
async function loadUiModules() {
  const hasHelperFile = fs.existsSync(path.join(ROOT, 'src/utils/playbackDomSync.ts'));
  const tmpOut = path.join(
    os.tmpdir(),
    `pianovis-l2-dom-${process.pid}-${Date.now()}.mjs`,
  );
  try {
    await build({
      absWorkingDir: ROOT,
      stdin: {
        resolveDir: path.join(ROOT, 'src'),
        contents: `
          export { default as React, act } from 'react';
          export { createRoot } from 'react-dom/client';
          export { SheetMusicView } from './components/SheetMusicView';
          export { ControlBar } from './components/ControlBar';
          export { FpsMonitorBadge } from './components/FpsMonitorBadge';
          export * as fpsStats from './utils/fpsStats';
          export { AppPreferencesProvider } from './i18n';
          export { formatTime } from './utils/musicTheory';
          ${hasHelperFile ? "export * as playbackDomSync from './utils/playbackDomSync';" : 'export const playbackDomSync = null;'}
        `,
      },
      bundle: true,
      write: true,
      outfile: tmpOut,
      format: 'esm',
      platform: 'node',
      banner: {
        js: `import { createRequire } from "node:module"; const require = createRequire(${JSON.stringify(path.join(ROOT, 'package.json'))});`,
      },
    });
    return await import(pathToFileURL(tmpOut).href);
  } finally {
    if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
  }
}

const ui = await loadUiModules();
const { React, act, createRoot } = ui;

function parseTranslate3dX(transformStr, unit = 'px') {
  assert.ok(
    typeof transformStr === 'string' && transformStr.length > 0,
    `Expected non-empty transform string, got ${JSON.stringify(transformStr)}`,
  );
  const re = new RegExp(`translate3d\\(\\s*([+-]?[0-9]+(?:\\.[0-9]+)?)${unit}\\s*,`);
  const m = transformStr.match(re);
  assert.ok(m, `Could not parse translate3d X (${unit}) from "${transformStr}"`);
  const val = Number(m[1]);
  assert.ok(Number.isFinite(val), `Parsed non-finite translate3d X from "${transformStr}"`);
  return val;
}

function parseControlBarPlayedPct(fillEl, fillInnerEl) {
  const clip = fillEl.style.clipPath || '';
  const clipMatch = clip.match(/inset\(\s*0(?:px|%)?\s+([+-]?[0-9]+(?:\.[0-9]+)?)%\s+0(?:px|%)?\s+0(?:px|%)?\s*\)/);
  if (clipMatch) {
    return 100 - Number(clipMatch[1]);
  }
  const transform = fillEl.style.transform || '';
  const shiftPct = parseTranslate3dX(transform, '%');
  assert.ok(shiftPct <= 0.01, `Expected non-positive outer counter-translate, got ${shiftPct}%`);
  const offsetPct = -shiftPct;
  if (fillInnerEl) {
    const innerShift = parseTranslate3dX(fillInnerEl.style.transform || '', '%');
    assert.ok(
      Math.abs(innerShift - offsetPct) < 0.05,
      `Outer fill (${shiftPct}%) and inner counter-translate (${innerShift}%) out of sync`,
    );
  }
  return 100 - offsetPct;
}

function loadKGeZhiWangSong() {
  const raw = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'public/scores/pop-eason-k-song-king.json'), 'utf8'),
  );
  return {
    id: 'pop-eason-k-song-king',
    title: 'K-Song-King',
    artist: 'Eason Chan',
    bpm: raw.bpm ?? 72,
    tempoMarking: raw.tempoMarking ?? 'Moderato',
    timeSignature: raw.timeSignature ?? { numerator: 4, denominator: 4 },
    keySignature: raw.keySignature ?? {
      tonic: 'G',
      mode: 'major',
      sharps: 1,
      labelZh: 'G',
      labelEn: 'G',
    },
    totalBeats: raw.totalBeats,
    notes: raw.notes,
    pedalEvents: raw.pedalEvents ?? [],
    dynamics: raw.dynamics ?? [],
    tempoChanges: raw.tempoChanges ?? [],
    fermatas: raw.fermatas ?? [],
  };
}

function makePlaybackSnapshot(song, beat, isPlaying) {
  const secPerBeat = 60 / song.bpm;
  return {
    isPlaying,
    currentBeat: beat,
    totalBeats: song.totalBeats,
    currentTimeSec: beat * secPerBeat,
    totalTimeSec: song.totalBeats * secPerBeat,
    currentMeasure: Math.floor(beat / 4) + 1,
    currentBeatInMeasure: beat % 4,
    activeNotes: [],
    upcomingNotes: [],
    pedalActive: false,
    currentDynamic: 'mf',
    effectiveBpm: song.bpm,
  };
}

const DEFAULT_PIANO_SETTINGS = {
  mode: 'sheet',
  tempoScale: 1,
  showHands: true,
  handMode: 'both',
  noteBadgeMode: 'finger',
  solfegeSystem: 'fixed',
  showPedal: true,
  showDynamics: true,
  cameraPreset: 'classic',
  fallSpeed: 1,
  volume: 0.85,
  reverbMix: 0.25,
};

// ---------------------------------------------------------------------------
// 1. Pure playbackDomSync unit tests (runs when helper module is present)
// ---------------------------------------------------------------------------
if (ui.playbackDomSync) {
  test('L2 playbackDomSync pure helpers: NaN-safe cold start, micro-steps, seek, clamp, and FpsMonitor state transitions', () => {
    const pds = ui.playbackDomSync;
    const beatToX = (b) => 120 + b * 48;

    // Sheet playhead cold start (state starts at NaN) must NEVER swallow first update
    const playheadEl = { style: { transform: 'translate3d(0px, 0, 0)' } };
    const syncState = pds.createSheetPlayheadSyncState();
    assert.ok(Number.isNaN(syncState.lastAppliedPx));

    const px0 = pds.computeSheetPlayheadPx(0, 256, beatToX, 1.25);
    assert.equal(pds.syncSheetPlayheadDom(playheadEl, px0, syncState), true);
    assert.equal(playheadEl.style.transform, `translate3d(${px0}px, 0, 0)`);

    // Micro-step +0.02 beat must update DOM immediately
    const pxMicro = pds.computeSheetPlayheadPx(0.02, 256, beatToX, 1.25);
    assert.equal(pds.syncSheetPlayheadDom(playheadEl, pxMicro, syncState), true);
    assert.equal(playheadEl.style.transform, `translate3d(${pxMicro}px, 0, 0)`);
    assert.ok(pxMicro > px0);

    // Forward seek & rewind to 0 & out-of-range clamp
    const pxJump = pds.computeSheetPlayheadPx(64, 256, beatToX, 1.25);
    pds.syncSheetPlayheadDom(playheadEl, pxJump, syncState);
    assert.equal(parseTranslate3dX(playheadEl.style.transform, 'px'), pxJump);

    const pxZero = pds.computeSheetPlayheadPx(-10, 256, beatToX, 1.25);
    assert.equal(pxZero, px0);
    pds.syncSheetPlayheadDom(playheadEl, pxZero, syncState);
    assert.equal(parseTranslate3dX(playheadEl.style.transform, 'px'), px0);

    // ControlBar progress sync alignment (< 0.02%)
    const cbState = pds.createControlBarProgressSyncState();
    const attrs = new Map();
    const cbEls = {
      fillEl: { style: { clipPath: '' } },
      thumbCarrierEl: { style: { transform: '' } },
      currentTimeEl: { textContent: '' },
      trackEl: { setAttribute: (k, v) => attrs.set(k, v) },
    };
    for (const beat of [0, 0.05, 32, 128.4, 256, 0]) {
      const expectedPct = (Math.max(0, Math.min(256, beat)) / 256) * 100;
      pds.syncControlBarProgressDom(cbEls, cbState, beat, beat * 0.5, 256, ui.formatTime);
      const fillPct = parseControlBarPlayedPct(cbEls.fillEl, null);
      const thumbPct = parseTranslate3dX(cbEls.thumbCarrierEl.style.transform, '%');
      assert.ok(Math.abs(fillPct - expectedPct) < 0.02);
      assert.ok(Math.abs(thumbPct - expectedPct) < 0.02);
      assert.ok(Math.abs(fillPct - thumbPct) < 0.02);
    }

    // Coalesce playback writes within one physical pixel, even when a time label changes.
    const live = { ...cbEls, trackPixels: 1000 };
    const sync = (els, beat, time) =>
      pds.syncControlBarProgressDom(els, cbState, beat, time, 100, ui.formatTime);
    assert.equal(sync(live, 50, 25).updatedBar, true);
    assert.equal(sync(live, 50.02, 26).updatedBar, false);
    assert.equal(cbEls.currentTimeEl.textContent, ui.formatTime(26));
    assert.equal(attrs.get('aria-valuenow'), '50');
    assert.equal(sync(cbEls, 50.02, 26).pct, 50.02);
    assert.equal(sync(live, 50.06, 26).pct, 50.1);

    // FpsMonitorBadge activity state machine
    const actState = pds.createFpsMonitorActivityState(false);
    assert.equal(pds.shouldRunFpsMonitorLoop(actState), true);
    assert.equal(pds.applyFpsRenderActivityEvent(actState, false), 'idle');
    assert.equal(pds.shouldRunFpsMonitorLoop(actState), false);
    assert.equal(pds.applyFpsVisibilityChange(actState, false), 'noop');
    assert.equal(pds.applyFpsRenderActivityEvent(actState, true), 'start');
    assert.equal(pds.applyFpsVisibilityChange(actState, true), 'stop');
    assert.equal(pds.applyFpsVisibilityChange(actState, false), 'start');
  });
}

// ---------------------------------------------------------------------------
// 2. Real mounted SheetMusicView playhead synchronization
// ---------------------------------------------------------------------------
test('L2 SheetMusicView (real mounted component): cold start (no NaN swallow), +0.02 beat micro-steps, forward seek, rewind to 0, mode remount, and resize re-render sync', async () => {
  rafQueue.clear();
  resizeObservers.clear();

  const song = loadKGeZhiWangSong();
  const initialSnap = makePlaybackSnapshot(song, 0, true);
  const snapshotRef = { current: makePlaybackSnapshot(song, 4.0, true) };
  const wakeRef = { current: null };

  const container = doc.createElement('div');
  doc.body.appendChild(container);
  const root = createRoot(container);

  const renderSheet = (snapProp, key = 'sheet-1') =>
    React.createElement(
      ui.AppPreferencesProvider,
      null,
      React.createElement(ui.SheetMusicView, {
        key,
        song,
        snapshot: snapProp,
        snapshotRef,
        wakeRef,
        settings: DEFAULT_PIANO_SETTINGS,
        onSeekBeat: () => {},
      }),
    );

  try {
    // 2a. Cold start: prop snapshot is beat 0, live snapshotRef is beat 4.0.
    // First rAF MUST move .sheet-playhead away from beat-0 initialPlayheadX (catches NaN > 0.05 deadlock!).
    await act(async () => {
      root.render(renderSheet(initialSnap));
    });

    const playheadEl = container.querySelector('.sheet-playhead');
    const viewportEl = container.querySelector('.sheet-scroll-viewport');
    assert.ok(playheadEl, 'SheetMusicView did not render .sheet-playhead');
    assert.ok(viewportEl, 'SheetMusicView did not render .sheet-scroll-viewport');

    const beat0X = parseTranslate3dX(playheadEl.style.transform, 'px');
    assert.ok(rafQueue.size >= 1, 'SheetMusicView did not schedule initial rAF');

    await act(async () => {
      flushNextRaf(16.67);
    });
    const beat4X = parseTranslate3dX(playheadEl.style.transform, 'px');
    assert.ok(
      beat4X > beat0X + 40,
      `Cold-start first rAF failed to move .sheet-playhead (beat0X=${beat0X}, beat4X=${beat4X}) — possible NaN guard deadlock!`,
    );

    // 2b. Micro-step advance (+0.02 beat per frame across 12 frames) & sub-pixel compositor scroll
    const trackEl = container.querySelector('.sheet-track');
    const motionLayerEl = container.querySelector('.sheet-motion-layer');
    assert.ok(trackEl, 'SheetMusicView missing .sheet-track');
    assert.ok(motionLayerEl, 'SheetMusicView missing .sheet-motion-layer');
    let sawSubPixelTransform = false;
    // Start beyond the scroll threshold even when stacked fingerings reduce the sheet scale.
    const scrollBeat = 8;
    snapshotRef.current = makePlaybackSnapshot(song, scrollBeat, true);
    await act(async () => { flushNextRaf(16.67); });
    let prevX = parseTranslate3dX(playheadEl.style.transform, 'px');
    assert.ok(prevX > beat4X && viewportEl.scrollLeft > 0, 'Expected playback to enter smooth scrolling');
    for (let i = 1; i <= 12; i++) {
      snapshotRef.current = makePlaybackSnapshot(song, scrollBeat + i * 0.02, true);
      await act(async () => {
        flushNextRaf(16.67);
      });
      const curX = parseTranslate3dX(playheadEl.style.transform, 'px');
      assert.ok(
        curX > prevX + 0.05,
        `Micro-step #${i} (+0.02 beat) failed to advance playhead: prevX=${prevX}, curX=${curX}`,
      );
      assert.ok(
        !trackEl.style.transform,
        `Expected .sheet-track to remain untransformed (got "${trackEl.style.transform}")`,
      );
      if (motionLayerEl.style.transform && motionLayerEl.style.transform.includes('translate3d(-')) {
        sawSubPixelTransform = true;
      }
      prevX = curX;
    }
    assert.ok(
      sawSubPixelTransform,
      `Expected sub-pixel .sheet-motion-layer translate3d during smooth scroll (last="${motionLayerEl.style.transform}", scrollLeft=${viewportEl.scrollLeft})`,
    );

    // At double tempo the cursor travels across the page, even after a seek.
    const atFastBeat = async (beat) => {
      snapshotRef.current = { ...makePlaybackSnapshot(song, beat, true), effectiveBpm: 200 };
      await act(async () => { flushNextRaf(16.67); });
      return [viewportEl.scrollLeft, motionLayerEl.style.transform, parseTranslate3dX(playheadEl.style.transform)];
    };
    const [left, offset, cursor] = await atFastBeat(24);
    const [nextLeft, nextOffset, nextCursor] = await atFastBeat(24.5);
    assert.ok(left > 0 && nextCursor > cursor);
    assert.equal(nextLeft, left);
    assert.equal(nextOffset, offset);
    assert.deepEqual(await atFastBeat(24), [left, offset, cursor]);

    // 2c. Forward jump (seek from beat 24 to beat 48)
    snapshotRef.current = makePlaybackSnapshot(song, 48.0, true);
    await act(async () => {
      wakeRef.current?.();
      for (let i = 0; i < 6; i++) flushNextRaf(16.67);
    });
    const beat48X = parseTranslate3dX(playheadEl.style.transform, 'px');
    assert.ok(
      beat48X > prevX + 500,
      `Forward seek to beat 48 failed to advance playhead (prevX=${prevX}, beat48X=${beat48X})`,
    );
    assert.ok(
      viewportEl.scrollLeft > 100,
      `Forward seek to beat 48 did not auto-scroll viewport (scrollLeft=${viewportEl.scrollLeft})`,
    );

    // 2d. Rewind to beat 0 (paused)
    snapshotRef.current = makePlaybackSnapshot(song, 0, false);
    await act(async () => {
      wakeRef.current?.();
      flushNextRaf(16.67);
    });
    const rewoundX = parseTranslate3dX(playheadEl.style.transform, 'px');
    assert.ok(
      Math.abs(rewoundX - beat0X) < 0.5,
      `Rewind to beat 0 failed: expected ${beat0X}, got ${rewoundX}`,
    );

    // 2e. Mode switch remount (unmount -> remount fresh at mid-song beat 24 -> advance to 28)
    await act(async () => {
      root.render(React.createElement(ui.AppPreferencesProvider, null, null));
    });
    assert.equal(container.querySelector('.sheet-playhead'), null, 'Playhead should unmount on mode switch');

    const remountPropSnap = makePlaybackSnapshot(song, 24.0, true);
    snapshotRef.current = makePlaybackSnapshot(song, 24.0, true);
    await act(async () => {
      root.render(renderSheet(remountPropSnap, 'sheet-2'));
    });

    const playheadEl2 = container.querySelector('.sheet-playhead');
    const viewportEl2 = container.querySelector('.sheet-scroll-viewport');
    assert.ok(playheadEl2 && viewportEl2, 'Remounted SheetMusicView missing playhead or viewport');
    await act(async () => {
      flushNextRaf(16.67);
    });
    const remountBeat24X = parseTranslate3dX(playheadEl2.style.transform, 'px');

    snapshotRef.current = makePlaybackSnapshot(song, 28.0, true);
    await act(async () => {
      flushNextRaf(16.67);
    });
    const remountBeat28X = parseTranslate3dX(playheadEl2.style.transform, 'px');
    assert.ok(
      remountBeat28X > remountBeat24X + 60,
      `After mode-switch remount, playhead stalled (24->28: ${remountBeat24X} -> ${remountBeat28X})`,
    );

    // 2f. Container resize re-render (stale prop snapshot beat=24 vs live snapshotRef beat=36)
    // ResizeObserver shrinks viewportHeight (280 -> 180) -> React re-renders with a smaller sheetScale
    // and writes stale prop initialPlayheadX (beat=24), then next rAF MUST immediately resync playhead
    // to live beat=36 at the new sheetScale!
    snapshotRef.current = makePlaybackSnapshot(song, 36.0, false);
    await act(async () => {
      flushNextRaf(16.67);
    });
    const beat36BeforeResizeX = parseTranslate3dX(playheadEl2.style.transform, 'px');
    assert.ok(beat36BeforeResizeX > remountBeat28X + 100);

    await act(async () => {
      triggerResizeOnElement(viewportEl2, 1280, 180);
    });
    // Record what React wrote during re-render (stale prop beat=24 at smaller scale) vs after rAF sync
    await act(async () => {
      flushNextRaf(16.67);
    });
    const beat36AfterShrinkX = parseTranslate3dX(playheadEl2.style.transform, 'px');
    const shrinkRatio = beat36AfterShrinkX / beat36BeforeResizeX;
    // Beat 36 / Beat 24 x-ratio is ~1.45x; at 180px height sheetScale shrinks significantly (~0.6-0.75x)
    assert.ok(
      shrinkRatio > 0.5 && shrinkRatio < 0.85,
      `Container resize shrink did not scale live playhead cleanly (before=${beat36BeforeResizeX}, after=${beat36AfterShrinkX}, ratio=${shrinkRatio.toFixed(3)})`,
    );

    // Resize back to 280px height — even though target scaledPx matches pre-resize value, React overwrote
    // style.transform to stale prop beat=24 during re-render, so next rAF MUST restore beat36BeforeResizeX!
    await act(async () => {
      triggerResizeOnElement(viewportEl2, 1280, 280);
    });
    await act(async () => {
      flushNextRaf(16.67);
    });
    const beat36RestoredX = parseTranslate3dX(playheadEl2.style.transform, 'px');
    assert.ok(
      Math.abs(beat36RestoredX - beat36BeforeResizeX) < 0.5,
      `Resize round-trip left playhead stale (expected ${beat36BeforeResizeX}, got ${beat36RestoredX})`,
    );
  } finally {
    await act(async () => {
      root.unmount();
    });
    container.parentNode?.removeChild(container);
  }
});

// ---------------------------------------------------------------------------
// 3. Real mounted ControlBar progress bar fill & thumb carrier consistency
// ---------------------------------------------------------------------------
test('L2 ControlBar (real mounted component): progress fill, thumb carrier, time readout, and ARIA stay aligned (< 0.5%)', async () => {
  const song = loadKGeZhiWangSong();
  const snapshot = makePlaybackSnapshot(song, 0, false);
  const snapshotRef = { current: snapshot };
  const progressUpdaterRef = { current: null };

  const container = doc.createElement('div');
  doc.body.appendChild(container);
  const root = createRoot(container);

  try {
    await act(async () => {
      root.render(
        React.createElement(
          ui.AppPreferencesProvider,
          null,
          React.createElement(ui.ControlBar, {
            song,
            snapshot,
            snapshotRef,
            progressUpdaterRef,
            settings: DEFAULT_PIANO_SETTINGS,
            onTogglePlay: () => {},
            onRestart: () => {},
            onSeekBeat: () => {},
            onUpdateSettings: () => {},
          }),
        ),
      );
    });

    assert.equal(typeof progressUpdaterRef.current, 'function', 'ControlBar did not register progressUpdaterRef');

    const fillEl = container.querySelector('.progress-waveform-played');
    const fillInnerEl = container.querySelector('.progress-waveform-played-inner');
    const thumbCarrierEl = container.querySelector('.timeline-thumb-carrier');
    const timeEl = container.querySelector('.time-readout.current');
    const trackEl = container.querySelector('.timeline-track');
    assert.ok(fillEl && thumbCarrierEl && timeEl && trackEl, 'ControlBar missing progress DOM nodes');

    const secPerBeat = 60 / song.bpm;
    const probeBeats = [0, 0.5, 1.25, 12.8, 48.0, 128.0, 211.75, song.totalBeats, song.totalBeats + 15, -5, 0];

    for (const beat of probeBeats) {
      const clampedBeat = Math.max(0, Math.min(song.totalBeats, beat));
      const timeSec = Math.max(0, clampedBeat * secPerBeat);
      progressUpdaterRef.current(beat, timeSec, song.totalBeats);

      const expectedPct = (clampedBeat / song.totalBeats) * 100;
      const fillPct = parseControlBarPlayedPct(fillEl, fillInnerEl);
      const thumbPct = parseTranslate3dX(thumbCarrierEl.style.transform, '%');

      assert.ok(
        Math.abs(fillPct - expectedPct) < 0.5,
        `ControlBar fillPct (${fillPct.toFixed(2)}%) drifted from expected (${expectedPct.toFixed(2)}%) at beat ${beat}`,
      );
      assert.ok(
        Math.abs(thumbPct - expectedPct) < 0.5,
        `ControlBar thumbPct (${thumbPct.toFixed(2)}%) drifted from expected (${expectedPct.toFixed(2)}%) at beat ${beat}`,
      );
      assert.ok(
        Math.abs(fillPct - thumbPct) < 0.5,
        `ControlBar fillPct (${fillPct.toFixed(2)}%) disagreed with thumbPct (${thumbPct.toFixed(2)}%) at beat ${beat}`,
      );
      assert.equal(
        timeEl.textContent,
        ui.formatTime(timeSec),
        `ControlBar time readout mismatch at beat ${beat}`,
      );
    }

    // Verify ARIA valuenow updated cleanly after a non-zero seek
    progressUpdaterRef.current(64, 64 * secPerBeat, song.totalBeats);
    assert.equal(trackEl.getAttribute('aria-valuenow'), '64');
  } finally {
    await act(async () => {
      root.unmount();
    });
    container.parentNode?.removeChild(container);
  }
});

// ---------------------------------------------------------------------------
// 4. Real mounted FpsMonitorBadge mount race & pause hibernation
// ---------------------------------------------------------------------------
test('L2 FpsMonitorBadge (real mounted component): survives pre-mount active:true race, sleeps cleanly on pause, and resumes on play', async () => {
  rafQueue.clear();
  doc.hidden = false;
  fakeNowMs = 10_000;

  // Simulate 3D stage emitting active:true BEFORE FpsMonitorBadge has mounted
  win.dispatchEvent(new CustomEvent('pianovis:render-activity', { detail: { active: true } }));

  const container = doc.createElement('div');
  doc.body.appendChild(container);
  const root = createRoot(container);

  try {
    await act(async () => {
      root.render(
        React.createElement(
          ui.AppPreferencesProvider,
          null,
          React.createElement(ui.FpsMonitorBadge),
        ),
      );
    });

    const badgeEl = container.querySelector('.fps-badge');
    const valueEl = container.querySelector('.fps-value');
    assert.ok(badgeEl && valueEl, 'FpsMonitorBadge missing DOM elements');

    // Mount race assertion: MUST NOT be stuck in power-saving idle state with 0 rAF!
    assert.ok(
      rafQueue.size === 1,
      `FpsMonitorBadge stalled on mount after pre-mount active:true (queued rAF=${rafQueue.size}, title="${badgeEl.title}")`,
    );
    assert.ok(
      !badgeEl.title.includes('静止节能') && !badgeEl.title.includes('power-saving'),
      `FpsMonitorBadge stuck in power-saving tooltip after pre-mount active:true: "${badgeEl.title}"`,
    );

    // Advance 35 frames at 60Hz (~583ms > 333ms/500ms emit interval) -> live FPS must update
    for (let i = 0; i < 35; i++) {
      const ran = flushNextRaf(16.6667);
      assert.equal(ran, 1, `FpsMonitorBadge stopped scheduling rAF at frame ${i}`);
    }
    assert.equal(valueEl.textContent, '60 FPS');
    assert.ok(
      badgeEl.title.includes('平均帧耗时') || badgeEl.title.includes('Avg frame'),
      `Expected live frame timing tooltip, got "${badgeEl.title}"`,
    );

    // Pause -> 3D stage emits active:false -> MUST cancel rAF and enter power-saving idle state
    win.dispatchEvent(new CustomEvent('pianovis:render-activity', { detail: { active: false } }));
    assert.equal(rafQueue.size, 0, 'FpsMonitorBadge failed to cancel rAF when paused');
    assert.ok(
      badgeEl.title.includes('静止节能') || badgeEl.title.includes('power-saving'),
      `Expected power-saving idle tooltip on pause, got "${badgeEl.title}"`,
    );

    // Tab visibility changes while paused MUST keep badge asleep (0 rAF)
    doc.hidden = true;
    doc.dispatchEvent(new Event('visibilitychange'));
    doc.hidden = false;
    doc.dispatchEvent(new Event('visibilitychange'));
    assert.equal(rafQueue.size, 0, 'FpsMonitorBadge woke up during visibilitychange while paused');

    // Resume -> active:true -> MUST wake rAF loop and measure new frame rate (e.g. 30 FPS)
    win.dispatchEvent(new CustomEvent('pianovis:render-activity', { detail: { active: true } }));
    assert.equal(rafQueue.size, 1, 'FpsMonitorBadge failed to resume rAF on active:true');
    for (let i = 0; i < 20; i++) {
      flushNextRaf(33.3333);
    }
    assert.equal(valueEl.textContent, '30 FPS');
    assert.ok(badgeEl.className.includes('fps-warn'), `Expected fps-warn at 30 FPS, got "${badgeEl.className}"`);
  } finally {
    await act(async () => {
      root.unmount();
    });
    assert.equal(rafQueue.size, 0, 'FpsMonitorBadge leaked rAF callback after unmount');
    container.parentNode?.removeChild(container);
  }
});

// ---------------------------------------------------------------------------
// 5. fpsStats 1% Low math & FpsMonitorBadge click popover behavior
// ---------------------------------------------------------------------------
test('fpsStats: computes accurate 1% Low FPS and chart ceiling presets', () => {
  const { fpsStats } = ui;
  assert.ok(fpsStats, 'fpsStats module missing from test bundle');

  const steady60 = new Float64Array(100).fill(16.6667);
  assert.equal(fpsStats.computeOnePercentLowFps(steady60, steady60.length), 60);

  const steady165 = new Float64Array(200).fill(1000 / 165);
  assert.equal(fpsStats.computeOnePercentLowFps(steady165, steady165.length), 165);

  const withOneHitch = new Float64Array(100).fill(1000 / 165);
  withOneHitch[42] = 100;
  assert.equal(fpsStats.computeOnePercentLowFps(withOneHitch, withOneHitch.length), 10);

  const withTwoSlow = new Float64Array(200).fill(1000 / 120);
  withTwoSlow[10] = 50;
  withTwoSlow[150] = 50;
  assert.equal(fpsStats.computeOnePercentLowFps(withTwoSlow, withTwoSlow.length), 20);

  assert.equal(fpsStats.chooseChartCeilingFps(60), 80);
  assert.equal(fpsStats.chooseChartCeilingFps(120), 140);
  assert.equal(fpsStats.chooseChartCeilingFps(165), 200);
  assert.equal(fpsStats.chooseChartCeilingFps(240), 260);

  // Browser native refresh-rate estimator (8th percentile snaps to standard Hz)
  const rawTooFew = new Float64Array(5).fill(16.6667);
  assert.equal(fpsStats.estimateBrowserRefreshHz(rawTooFew, rawTooFew.length), 0);

  const raw60 = new Float64Array(30).fill(16.6667);
  assert.equal(fpsStats.estimateBrowserRefreshHz(raw60, raw60.length), 60);

  const raw120 = new Float64Array(30).fill(8.3333);
  assert.equal(fpsStats.estimateBrowserRefreshHz(raw120, raw120.length), 120);

  const raw165Drops = new Float64Array(100);
  for (let i = 0; i < 100; i++) {
    raw165Drops[i] = i < 80 ? 1000 / 165 : 1000 / 82.5;
  }
  assert.equal(fpsStats.estimateBrowserRefreshHz(raw165Drops, raw165Drops.length), 165);

  // Ignore background-throttled / occlusion rAF gaps (>= 500ms) while preserving real hitches
  const tel = fpsStats.createFpsTelemetryState();
  assert.equal(fpsStats.recordFrameDt(tel, 1006), false);
  assert.equal(fpsStats.recordFrameDt(tel, 500), false);
  assert.equal(tel.longCount, 0);
  assert.equal(fpsStats.recordFrameDt(tel, 100), true);
  assert.equal(fpsStats.recordFrameDt(tel, 250), true);
  assert.equal(tel.longCount, 2);
  assert.equal(tel.maxFrameMs, 250);
});

test('L2 FpsMonitorBadge: resets stale telemetry and skips wake-up frames on background return', async () => {
  rafQueue.clear();
  doc.hidden = false;
  fakeNowMs = 40_000;

  win.dispatchEvent(new CustomEvent('pianovis:render-activity', { detail: { active: true } }));

  const container = doc.createElement('div');
  doc.body.appendChild(container);
  const root = createRoot(container);

  try {
    await act(async () => {
      root.render(
        React.createElement(
          ui.AppPreferencesProvider,
          null,
          React.createElement(ui.FpsMonitorBadge),
        ),
      );
    });

    const badgeEl = container.querySelector('.fps-badge');
    const valueEl = container.querySelector('.fps-value');
    assert.ok(badgeEl && valueEl, 'FpsMonitorBadge missing DOM elements');

    // Pollute telemetry with a severe hitch (< 300ms occlusion threshold) before switching away
    for (let i = 0; i < 30; i++) flushNextRaf(16.6667);
    flushNextRaf(250);

    await act(async () => {
      badgeEl.dispatchEvent(new FakeEvent('click', { bubbles: true, cancelable: true }));
    });
    assert.equal(container.querySelector('[data-testid="fps-stat-low1pct"]')?.textContent, '4');

    // Background tab -> return visible with slow wake-up frames crossing 250ms, then steady 60Hz
    doc.hidden = true;
    doc.dispatchEvent(new Event('visibilitychange'));
    assert.equal(rafQueue.size, 0, 'FpsMonitorBadge must pause rAF while hidden');

    doc.hidden = false;
    doc.dispatchEvent(new Event('visibilitychange'));
    assert.equal(rafQueue.size, 1, 'FpsMonitorBadge must resume rAF on visible');

    flushNextRaf(120);
    flushNextRaf(80);
    flushNextRaf(60);
    for (let i = 0; i < 35; i++) flushNextRaf(16.6667);

    assert.equal(valueEl.textContent, '60 FPS');
    assert.equal(
      container.querySelector('[data-testid="fps-stat-low1pct"]')?.textContent,
      '60',
      'Wake-up delay frames and pre-background hitch must not pollute post-return 1% Low',
    );

    // Alt-Tab blur -> focus (>= 250ms away) also resets stale telemetry and skips wake-up window
    flushNextRaf(250);
    assert.notEqual(container.querySelector('[data-testid="fps-stat-low1pct"]')?.textContent, '60');
    win.dispatchEvent(new Event('blur'));
    fakeNowMs += 500;
    win.dispatchEvent(new Event('focus'));
    flushNextRaf(120);
    flushNextRaf(150);
    for (let i = 0; i < 35; i++) flushNextRaf(16.6667);
    assert.equal(valueEl.textContent, '60 FPS');
    assert.equal(
      container.querySelector('[data-testid="fps-stat-low1pct"]')?.textContent,
      '60',
      'Post-focus wake-up window must clear stale hitch from before Alt-Tab',
    );
  } finally {
    await act(async () => {
      root.unmount();
    });
    container.parentNode?.removeChild(container);
  }
});

test('L2 FpsMonitorBadge popover: toggles FPS curve + 1% Low, stays asleep while paused, closes on Escape and outside click', async () => {
  rafQueue.clear();
  doc.hidden = false;
  fakeNowMs = 20_000;

  win.dispatchEvent(new CustomEvent('pianovis:render-activity', { detail: { active: true } }));

  const container = doc.createElement('div');
  doc.body.appendChild(container);
  const root = createRoot(container);

  try {
    await act(async () => {
      root.render(
        React.createElement(
          ui.AppPreferencesProvider,
          null,
          React.createElement(ui.FpsMonitorBadge),
        ),
      );
    });

    const badgeEl = container.querySelector('.fps-badge');
    assert.ok(badgeEl, 'FpsMonitorBadge trigger missing');
    assert.equal(container.querySelector('.fps-popover'), null, 'Popover must be unmounted when closed');
    assert.equal(badgeEl.getAttribute('aria-expanded'), 'false');

    // Feed 49 steady 60Hz frames + 1 hitch frame of 100ms -> 1% Low must equal 10 FPS
    for (let i = 0; i < 49; i++) {
      flushNextRaf(16.6667);
    }
    flushNextRaf(100);

    // Click badge to open popover
    await act(async () => {
      badgeEl.dispatchEvent(new FakeEvent('click', { bubbles: true, cancelable: true }));
    });

    const popoverEl = container.querySelector('.fps-popover');
    assert.ok(popoverEl, 'Expected .fps-popover to mount after click');
    assert.equal(badgeEl.getAttribute('aria-expanded'), 'true');
    assert.ok(badgeEl.classList.contains('is-open'), 'Expected trigger to carry is-open class');

    const low1El = container.querySelector('[data-testid="fps-stat-low1pct"]');
    assert.ok(low1El, 'Missing 1% Low stat element');
    assert.equal(low1El.textContent, '10', `Expected 1% Low FPS = 10 from 100ms hitch, got "${low1El.textContent}"`);

    const canvasEl = container.querySelector('canvas');
    assert.ok(canvasEl, 'Missing FPS chart canvas');
    const ctx = canvasEl.getContext('2d');
    assert.ok(ctx && ctx._drawOps > 0, `Expected canvas draw calls > 0, got ${ctx?._drawOps}`);
    assert.ok(
      ctx._texts.includes('60 Hz'),
      `Expected browser refresh-rate line label "60 Hz" on canvas, got ${JSON.stringify(ctx._texts)}`,
    );
    assert.ok(
      ctx._texts.includes('1% Low 10'),
      `Expected "1% Low 10" label on canvas, got ${JSON.stringify(ctx._texts)}`,
    );

    // Pausing while popover is open MUST keep rAF stopped at 0 and preserve last 1% Low
    win.dispatchEvent(new CustomEvent('pianovis:render-activity', { detail: { active: false } }));
    assert.equal(rafQueue.size, 0, 'FpsMonitorBadge failed to sleep when paused with popover open');
    const statusEl = container.querySelector('[data-testid="fps-popover-status"]');
    assert.ok(
      statusEl && (statusEl.textContent.includes('静止节能') || statusEl.textContent.includes('Power-saving')),
      `Expected idle status label when paused, got "${statusEl?.textContent}"`,
    );
    assert.equal(low1El.textContent, '10', 'Paused state must preserve last measured 1% Low');

    // Escape closes and unmounts popover
    await act(async () => {
      doc.dispatchEvent(new FakeEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    assert.equal(container.querySelector('.fps-popover'), null, 'Popover must close on Escape');
    assert.equal(badgeEl.getAttribute('aria-expanded'), 'false');

    // Re-open and close on outside pointerdown
    await act(async () => {
      badgeEl.dispatchEvent(new FakeEvent('click', { bubbles: true, cancelable: true }));
    });
    assert.ok(container.querySelector('.fps-popover'), 'Popover should reopen on click');

    await act(async () => {
      doc.dispatchEvent(new FakeEvent('pointerdown', { target: doc.body, bubbles: true }));
    });
    assert.equal(container.querySelector('.fps-popover'), null, 'Popover must close on outside pointerdown');
  } finally {
    await act(async () => {
      root.unmount();
    });
    assert.equal(rafQueue.size, 0, 'FpsMonitorBadge leaked rAF callback after unmount');
    container.parentNode?.removeChild(container);
  }
});

// ---------------------------------------------------------------------------
// 5. Real mounted SheetMusicView mouse-wheel scrolling & Tarantella engraving
// ---------------------------------------------------------------------------
function loadSpiderAtMidnightSong() {
  const raw = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'public/scores/mod-spider-at-midnight.json'), 'utf8'),
  );
  return {
    id: 'mod-spider-at-midnight',
    titleZh: '午夜蜘蛛（塔兰泰拉舞曲）',
    titleEn: 'Tarantella (Spider at Midnight)',
    composer: 'Glenda Austin',
    bpm: 144,
    tempoMarking: 'Animato',
    timeSignature: { numerator: 6, denominator: 8 },
    keySignature: {
      tonic: 'A',
      mode: 'minor',
      sharps: 0,
      labelZh: 'a 小调',
      labelEn: 'A Minor',
    },
    pickupBeats: 0,
    totalBeats: raw.totalBeats,
    notes: raw.notes,
    pedalEvents: raw.pedalEvents ?? [],
    dynamics: raw.dynamics ?? [],
    tempoChanges: raw.tempoChanges ?? [],
    fermatas: raw.fermatas ?? [],
  };
}

test('L2 SheetMusicView wheel scrolling: vertical deltaY scrolls horizontally without snap-back while paused or playing and keeps idle rAF at 0', async () => {
  rafQueue.clear();
  resizeObservers.clear();

  const song = loadKGeZhiWangSong();
  const snapshotRef = { current: makePlaybackSnapshot(song, 0, false) };
  const wakeRef = { current: null };

  const container = doc.createElement('div');
  doc.body.appendChild(container);
  const root = createRoot(container);

  const renderSheet = (snapProp) =>
    React.createElement(
      ui.AppPreferencesProvider,
      null,
      React.createElement(ui.SheetMusicView, {
        song,
        snapshot: snapProp,
        snapshotRef,
        wakeRef,
        settings: DEFAULT_PIANO_SETTINGS,
        onSeekBeat: () => {},
      }),
    );

  try {
    await act(async () => {
      root.render(renderSheet(makePlaybackSnapshot(song, 0, false)));
    });
    const vp = container.querySelector('.sheet-scroll-viewport');
    assert.ok(vp, 'SheetMusicView missing .sheet-scroll-viewport');
    vp.clientWidth = 1280;
    vp.scrollWidth = 9600;

    // Drain initial mount frame so paused view starts completely idle
    await act(async () => {
      while (rafQueue.size > 0) flushNextRaf(16.67);
    });
    assert.equal(rafQueue.size, 0, 'Expected 0 queued rAF when paused and settled');
    assert.equal(vp.scrollLeft, 0);

    // Vertical wheel scroll while paused must preventDefault, move scrollLeft, and NOT schedule idle rAF
    const wheelPaused = new FakeEvent('wheel', {
      bubbles: true,
      cancelable: true,
      deltaX: 0,
      deltaY: 240,
      deltaMode: 0,
    });
    await act(async () => {
      vp.dispatchEvent(wheelPaused);
    });
    assert.equal(wheelPaused.defaultPrevented, true, 'Vertical wheel on staff viewport must call preventDefault()');
    assert.equal(vp.scrollLeft, 240, `Expected vp.scrollLeft=240 after wheel, got ${vp.scrollLeft}`);
    assert.equal(rafQueue.size, 0, 'Paused wheel scrolling must not leave an active rAF loop');

    // Even if wakeRef triggers a redraw while paused, scroll position MUST stay at 240 (no snap-back)
    await act(async () => {
      wakeRef.current?.();
      while (rafQueue.size > 0) flushNextRaf(16.67);
    });
    assert.equal(vp.scrollLeft, 240, `Paused viewport snapped back after wake (scrollLeft=${vp.scrollLeft})`);

    // Seeking currentBeat while paused clears manual browse mode and re-centers to the seeked beat
    const seekSnap = makePlaybackSnapshot(song, 64, false);
    snapshotRef.current = seekSnap;
    await act(async () => {
      root.render(renderSheet(seekSnap));
    });
    await act(async () => {
      while (rafQueue.size > 0) flushNextRaf(16.67);
    });
    assert.ok(vp.scrollLeft > 500, `Expected seek while paused to re-center viewport, got scrollLeft=${vp.scrollLeft}`);

    // While playing, vertical wheel scroll yields auto-follow instead of snapping back on next frame
    const playSnap = makePlaybackSnapshot(song, 64, true);
    snapshotRef.current = playSnap;
    await act(async () => {
      root.render(renderSheet(playSnap));
    });
    await act(async () => {
      flushNextRaf(16.67);
    });
    const beforePlayWheel = vp.scrollLeft;
    const origDateNow = Date.now;
    const baseWallNow = origDateNow();
    Date.now = () => baseWallNow;
    try {
      const wheelPlaying = new FakeEvent('wheel', {
        bubbles: true,
        cancelable: true,
        deltaX: 0,
        deltaY: 420,
        deltaMode: 0,
      });
      await act(async () => {
        vp.dispatchEvent(wheelPlaying);
      });
      assert.equal(wheelPlaying.defaultPrevented, true);
      assert.equal(vp.scrollLeft, beforePlayWheel + 420);

      // Next frame (+100ms, well within 2s cooldown) must hold the scrolled position
      Date.now = () => baseWallNow + 100;
      await act(async () => {
        flushNextRaf(16.67);
      });
      assert.equal(
        vp.scrollLeft,
        beforePlayWheel + 420,
        `Playing viewport fought manual wheel during cooldown (${vp.scrollLeft} vs ${beforePlayWheel + 420})`,
      );
    } finally {
      Date.now = origDateNow;
    }
  } finally {
    await act(async () => {
      root.unmount();
    });
    container.parentNode?.removeChild(container);
  }
});

test('L2 SheetMusicView Tarantella (Spider at Midnight): verified pitches, E#4 badge, suppressed redundant sharp, 6/8 tie & beam grouping', async () => {
  rafQueue.clear();
  resizeObservers.clear();

  const song = loadSpiderAtMidnightSong();
  const snapshotRef = { current: makePlaybackSnapshot(song, 0, false) };
  const wakeRef = { current: null };
  const settings = { ...DEFAULT_PIANO_SETTINGS, noteBadgeMode: 'note' };

  const container = doc.createElement('div');
  doc.body.appendChild(container);
  const root = createRoot(container);

  const renderAt = (beat) => {
    const snap = makePlaybackSnapshot(song, beat, false);
    snapshotRef.current = snap;
    return React.createElement(
      ui.AppPreferencesProvider,
      null,
      React.createElement(ui.SheetMusicView, {
        song,
        snapshot: snap,
        snapshotRef,
        wakeRef,
        settings,
        onSeekBeat: () => {},
      }),
    );
  };

  try {
    await act(async () => {
      root.render(renderAt(0));
      while (rafQueue.size > 0) flushNextRaf(16.67);
    });

    const getChordByNoteId = (noteId) =>
      container.querySelectorAll('.sheet-chord-group').find((g) =>
        (g.getAttribute('data-note-ids') || '').split(' ').includes(noteId),
      );
    const getBadgeText = (noteId) =>
      getChordByNoteId(noteId)?.querySelector('.sheet-chord-badge')?.textContent ?? '';
    const getAccText = (noteId) => {
      const acc = container
        .querySelectorAll('.sheet-note-seg')
        .find((s) => s.getAttribute('data-note-id') === noteId)
        ?.querySelector('.sheet-note-accidental');
      if (!acc) return '';
      assert.ok((acc.getAttribute('d') ?? '').trim().endsWith('Z'), `accidental on ${noteId} must render a closed Bravura path`);
      return acc.getAttribute('data-accidental') ?? '';
    };

    // Bar 5 RH (n24, n25, n27, n28) = D5, D5, A5, A5; Bar 6 RH (n30) = D5 tied; Bar 6 LH (n31) = F3
    assert.equal(getBadgeText('n24'), 'D5');
    assert.equal(getBadgeText('n25'), 'D5');
    assert.equal(getBadgeText('n27'), 'A5');
    assert.equal(getBadgeText('n28'), 'A5');
    assert.equal(getBadgeText('n30'), 'D5');
    assert.equal(getBadgeText('n31'), 'F3');
    // Bar 6 RH n30 (2.5 beats in 6/8) must split into 2 tied segments (n30__0 -> n30__1);
    // deduplicate by notehead X because chords straddling a 640px tile boundary render in adjacent tiles.
    const n30SegXs = new Set(
      container
        .querySelectorAll('.sheet-note-seg')
        .filter((s) => s.getAttribute('data-note-id') === 'n30')
        .map((s) => s.querySelector('.sheet-note-head')?.getAttribute('data-cx')),
    );
    assert.equal(n30SegXs.size, 2, `Expected Bar 6 D5 (n30) to split into 2 tied segments, got ${n30SegXs.size}`);

    // Bar 7 RH (n33..35, n37..39) = C5, B4, A4, C5, B4, A4; Bar 8 RH (n41) = B4
    assert.deepEqual(
      ['n33', 'n34', 'n35', 'n37', 'n38', 'n39'].map(getBadgeText),
      ['C5', 'B4', 'A4', 'C5', 'B4', 'A4'],
    );
    assert.equal(getBadgeText('n41'), 'B4');

    // Bar 5 LH (n23, n26) and Bar 5 RH (n25, n28) must NOT be beamed (flags rendered instead)
    for (const id of ['n23', 'n26', 'n25', 'n28']) {
      const chord = getChordByNoteId(id);
      const flag = chord?.querySelector('.sheet-chord-flag');
      assert.ok(flag, `Expected standalone flag on ${id} in Bar 5`);
      const stem = chord.querySelector('.sheet-chord-stem');
      assert.ok(Math.abs(Number(stem.getAttribute('y1')) - Number(stem.getAttribute('y2'))) >= 35);
      assert.match(flag.getAttribute('d'), /Z$/, 'flag must use a filled, tapered outline');
    }
    // Bar 7 RH (n33..35 & n37..39) must be beamed in 2 groups of 3 (no standalone flags)
    for (const id of ['n33', 'n34', 'n35', 'n37', 'n38', 'n39']) {
      const chord = getChordByNoteId(id);
      assert.equal(chord?.querySelector('.sheet-chord-flag'), null, `Expected ${id} in Bar 7 to be beamed`);
    }

    // Check Bar 7 SVG beams count: Bar 7 beat 18..21 occupies x=24+18*116..24+21*116 = 2112..2460
    const beamPaths = container
      .querySelectorAll('.sheet-beam-primary')
      .filter((el) => el.getAttribute('data-hand') === 'right');
    const bar7RhBeams = beamPaths.filter((el) => {
      const d = (el.getAttribute('d') ?? '').trim();
      assert.ok(d.endsWith('Z'), `beam path must be a closed polygon: ${d}`);
      const m = d.match(/^M\s+([-\d.]+)\s+([-\d.]+)/);
      if (!m) return false;
      const x1 = Number(m[1]);
      const y1 = Number(m[2]);
      return x1 >= 2090 && x1 <= 2480 && y1 < 130;
    });
    assert.equal(bar7RhBeams.length, 2, `Expected 2 separate 3-note RH beams in Bar 7, got ${bar7RhBeams.length}`);

    // Scroll to Bar 31 (beat 90) so Bar 31 is inside the virtualized SVG window
    const vp = container.querySelector('.sheet-scroll-viewport');
    vp.clientWidth = 1280;
    vp.scrollWidth = 24000;
    await act(async () => {
      root.render(renderAt(90));
      while (rafQueue.size > 0) flushNextRaf(16.67);
    });
    assert.equal(getBadgeText('n150'), 'F♯4');
    assert.equal(getBadgeText('n151'), 'E♯4');
    assert.equal(getBadgeText('n152'), 'F♯4');
    assert.equal(getBadgeText('n153'), 'B4');
    assert.equal(getAccText('n150'), '♯', 'Bar 31 first F#4 must display sharp');
    assert.equal(getAccText('n151'), '♯', 'Bar 31 E#4 must display sharp');
    assert.equal(getAccText('n152'), '', 'Bar 31 second F#4 must suppress redundant sharp');

    // Bar 29-30 beat 4 RH (n141=F4, n147=G4) & Bar 31 LH (n148=B3, n149=D#4) -> B + rit.
    assert.equal(getBadgeText('n141'), 'F4');
    assert.equal(getBadgeText('n147'), 'G4');
    const bar31LhBadges = getChordByNoteId('n148')
      .querySelectorAll('.sheet-chord-badge tspan')
      .map((el) => el.textContent?.trim());
    assert.deepEqual(bar31LhBadges, ['D♯4', 'B3']);
    const chordTexts = container.querySelectorAll('.sheet-chord-symbol text').map((el) => el.textContent?.trim());
    assert.ok(chordTexts.includes('B'), `Expected Bar 31 chord symbol B, got: ${chordTexts.join(', ')}`);
    assert.equal(chordTexts.includes('Em/G'), false, `Unexpected Em/G in Bar 29: ${chordTexts.join(', ')}`);
    assert.equal(chordTexts.includes('F/A'), false, `Unexpected F/A in Bar 30: ${chordTexts.join(', ')}`);
    const bar31TempoTexts = container
      .querySelectorAll('.sheet-tempo-mark')
      .map((el) => el.textContent?.trim());
    assert.ok(bar31TempoTexts.includes('rit.'), `Expected rit. at Bar 31, got: ${bar31TempoTexts.join(', ')}`);

    // Bar 32 beat 1 LH (n154=D4), beat 4 upright fermatas (both hands above their staves), Bar 33 a tempo
    assert.equal(getBadgeText('n154'), 'D4');
    const bar32Fermatas = container
      .querySelectorAll('.sheet-fermata-mark')
      .filter((el) => Number(el.getAttribute('data-beat')) === 94.5);
    assert.equal(bar32Fermatas.length, 2, 'Expected two upright fermatas at Bar 32 beat 4');
    for (const fg of bar32Fermatas) {
      const pathD = (fg.getAttribute('d') ?? '').trim();
      assert.equal(fg.getAttribute('data-orientation'), 'above', 'Expected upright fermata orientation');
      assert.ok(pathD.endsWith('Z'), `Expected closed Bravura fermata outline, got: ${pathD}`);
    }
    assert.ok(bar31TempoTexts.includes('a tempo'), `Expected a tempo at Bar 33, got: ${bar31TempoTexts.join(', ')}`);

    // Scroll to Bar 17 (beat 49.5) and verify phrase-release RH dotted quarter still shows dot
    await act(async () => {
      root.render(renderAt(49.5));
      while (rafQueue.size > 0) flushNextRaf(16.67);
    });
    const n87Chord = getChordByNoteId('n87');
    assert.ok(n87Chord?.querySelector('.sheet-note-dot'), 'Bar 17 RH n87 (1.32 beats) must keep dotted-quarter engraving');
  } finally {
    await act(async () => {
      root.unmount();
    });
    container.parentNode?.removeChild(container);
  }
});

test('L2 ControlBar note-badge segmented buttons link directly to top LyricsSolfegeBar visibility', async () => {
  const song = loadKGeZhiWangSong();
  const snapshot = makePlaybackSnapshot(song, 0, false);
  const snapshotRef = { current: snapshot };
  const patches = [];

  const container = doc.createElement('div');
  doc.body.appendChild(container);
  const root = createRoot(container);

  try {
    await act(async () => {
      root.render(
        React.createElement(
          ui.AppPreferencesProvider,
          null,
          React.createElement(ui.ControlBar, {
            song,
            snapshot,
            snapshotRef,
            settings: { ...DEFAULT_PIANO_SETTINGS, noteBadgeMode: 'finger', showLyricsBar: false },
            onTogglePlay: () => {},
            onRestart: () => {},
            onSeekBeat: () => {},
            onUpdateSettings: (patch) => patches.push(patch),
          }),
        ),
      );
    });

    const buttons = container.querySelectorAll('.note-badge-segmented button');
    assert.equal(buttons.length, 5, 'expected 5 note-badge segmented buttons');

    // Click each of the 4 left buttons (finger / solfege / note / jianpu) -> showLyricsBar: true
    for (let i = 0; i < 4; i++) {
      await act(async () => {
        buttons[i].dispatchEvent(new FakeEvent('click', { bubbles: true, cancelable: true }));
      });
    }
    // Click rightmost Off button (关) -> showLyricsBar: false
    await act(async () => {
      buttons[4].dispatchEvent(new FakeEvent('click', { bubbles: true, cancelable: true }));
    });

    assert.equal(patches.length, 5);
    assert.deepEqual(
      patches.map((p) => [p.noteBadgeMode, p.showFingering, p.showLyricsBar]),
      [
        ['finger', true, true],
        ['solfege', true, true],
        ['note', true, true],
        ['jianpu', true, true],
        ['none', false, false],
      ],
    );
  } finally {
    await act(async () => {
      root.unmount();
    });
    container.parentNode?.removeChild(container);
  }
});

after(() => {
  for (const port of createdMessagePorts) {
    try {
      port.close?.();
    } catch {
      // ignore
    }
  }
  createdMessagePorts.length = 0;
});
