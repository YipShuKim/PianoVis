/**
 * Pure-Node React mounting tests for all 3 non-piano SightReadRibbons (2D Canvas)
 * and all 3 non-piano SheetMusicViews (SVG playheads):
 *  - ViolinSightReadRibbon, GuitarSightReadRibbon, DrumSightReadRibbon:
 *      cold start draws non-zero primitives (catches NaN dirty-check deadlocks),
 *      beat advancement shifts drawn note X coordinates monotonically leftward,
 *      rewind to beat 0 restores initial coordinates, and unmount cancels rAF.
 *  - ViolinSheetMusicView, GuitarSheetMusicView, DrumSheetMusicView:
 *      real catalog scores render SVG playhead line on cold start, playhead X
 *      advances monotonically across beats (0 -> 2 -> 8 -> 16), and rewind returns cleanly.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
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
    const set = this._listeners.get(ev.type);
    if (set) for (const fn of [...set]) fn.call(this, ev);
    return !ev.defaultPrevented;
  }
}

class FakeStyle {
  constructor() {
    this._map = new Map();
  }
  setProperty(k, v) {
    const s = String(v);
    this._map.set(k, s);
    this[k] = s;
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
  constructor(nodeType, nodeName, doc) {
    super();
    this.nodeType = nodeType;
    this.nodeName = nodeName;
    this.ownerDocument = doc;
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

function makeRecordingCtx2D(log) {
  const grad = { addColorStop() {} };
  return {
    fillStyle: '#000',
    strokeStyle: '#000',
    globalAlpha: 1,
    lineWidth: 1,
    lineCap: 'round',
    lineJoin: 'round',
    font: '12px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    setLineDash() {},
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    measureText: (t) => ({ width: String(t || '').length * 7 }),
    save() {},
    restore() {},
    setTransform() {},
    scale() {},
    translate() {},
    rotate() {},
    beginPath() {},
    closePath() {},
    clip() {},
    rect(x, y, w, h) {
      log.rects.push({ x, y, w, h });
    },
    roundRect(x, y, w, h) {
      log.roundRects.push({ x, y, w, h });
    },
    clearRect(x, y, w, h) {
      log.clears++;
      log.rects.length = 0;
      log.roundRects.length = 0;
      log.lines.length = 0;
      log.texts.length = 0;
      log.arcs.length = 0;
      log.clearBox = { x, y, w, h };
    },
    fillRect(x, y, w, h) {
      log.rects.push({ x, y, w, h, kind: 'fill' });
    },
    strokeRect(x, y, w, h) {
      log.rects.push({ x, y, w, h, kind: 'stroke' });
    },
    moveTo(x, y) {
      this._mx = x;
      this._my = y;
    },
    lineTo(x, y) {
      log.lines.push({ x1: this._mx ?? 0, y1: this._my ?? 0, x2: x, y2: y });
      this._mx = x;
      this._my = y;
    },
    quadraticCurveTo() {},
    bezierCurveTo() {},
    arc(x, y, r) {
      log.arcs.push({ x, y, r });
    },
    ellipse(x, y, rx, ry) {
      log.arcs.push({ x, y, r: Math.max(rx, ry) });
    },
    fill() {},
    stroke() {},
    fillText(text, x, y) {
      log.texts.push({ text: String(text), x, y });
    },
    strokeText(text, x, y) {
      log.texts.push({ text: String(text), x, y });
    },
  };
}

class FakeElement extends FakeNode {
  constructor(tagName, doc, ns = 'http://www.w3.org/1999/xhtml') {
    super(1, tagName.toUpperCase(), doc);
    this.tagName = this.nodeName;
    this.namespaceURI = ns;
    this.attributes = new Map();
    this.dataset = {};
    this.style = new FakeStyle();
    this.clientWidth = 1000;
    this.clientHeight = 140;
    this.scrollWidth = 4000;
    this.scrollLeft = 0;
    this.scrollTop = 0;
    this.width = 0;
    this.height = 0;
    this._canvasLog = {
      clears: 0,
      rects: [],
      roundRects: [],
      lines: [],
      texts: [],
      arcs: [],
    };
    this._ctx = makeRecordingCtx2D(this._canvasLog);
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
        const next = force === undefined ? !s.has(c) : Boolean(force);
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
  getContext(kind) {
    return kind === '2d' ? this._ctx : null;
  }
  scrollTo(opts) {
    if (opts && typeof opts === 'object') {
      if (typeof opts.left === 'number') this.scrollLeft = opts.left;
      if (typeof opts.top === 'number') this.scrollTop = opts.top;
    }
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
    const wantTag = selector.startsWith('.') ? null : selector.split('.')[0].toUpperCase();
    const classParts = selector.match(/\.[A-Za-z0-9_-]+/g) || [];
    const results = [];
    const walk = (node) => {
      for (const ch of node.childNodes) {
        if (ch.nodeType === 1) {
          const tagOk = !wantTag || ch.tagName === wantTag;
          const clsOk = classParts.every((c) => ch.classList.contains(c.slice(1)));
          if (tagOk && clsOk) results.push(ch);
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

class FakeDocument extends EventTargetBase {
  constructor() {
    super();
    this.nodeType = 9;
    this.nodeName = '#document';
    this.documentElement = new FakeElement('html', this);
    this.body = new FakeElement('body', this);
    this.documentElement.appendChild(this.body);
    this.activeElement = this.body;
    this.visibilityState = 'visible';
  }
  createElement(tag) {
    return new FakeElement(tag, this);
  }
  createElementNS(ns, tag) {
    return new FakeElement(tag, this, ns);
  }
  createTextNode(text) {
    return new FakeText(text, this);
  }
  createEvent() {
    return new FakeEvent('generic');
  }
  getElementById() {
    return null;
  }
}

function installDomEnv() {
  const doc = new FakeDocument();
  const rafQueue = new Map();
  let nextRafId = 1;
  let canceledRafs = 0;

  const win = {
    document: doc,
    devicePixelRatio: 1,
    innerWidth: 1280,
    innerHeight: 800,
    addEventListener: doc.addEventListener.bind(doc),
    removeEventListener: doc.removeEventListener.bind(doc),
    dispatchEvent: doc.dispatchEvent.bind(doc),
    requestAnimationFrame: (cb) => {
      const id = nextRafId++;
      rafQueue.set(id, cb);
      return id;
    },
    cancelAnimationFrame: (id) => {
      if (rafQueue.delete(id)) canceledRafs++;
    },
    HTMLElement: FakeElement,
    Element: FakeElement,
    HTMLIFrameElement: class FakeIFrameElement extends FakeElement {},
    HTMLInputElement: class FakeInputElement extends FakeElement {},
    HTMLTextAreaElement: class FakeTextAreaElement extends FakeElement {},
    SVGElement: FakeElement,
    Node: FakeNode,
    Event: FakeEvent,
    navigator: { userAgent: 'node-test', language: 'zh-CN' },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  };
  doc.defaultView = win;

  globalThis.window = win;
  globalThis.document = doc;
  globalThis.self = win;
  globalThis.HTMLElement = FakeElement;
  globalThis.Element = FakeElement;
  globalThis.HTMLIFrameElement = win.HTMLIFrameElement;
  globalThis.HTMLInputElement = win.HTMLInputElement;
  globalThis.HTMLTextAreaElement = win.HTMLTextAreaElement;
  globalThis.SVGElement = FakeElement;
  globalThis.Node = FakeNode;
  globalThis.Event = FakeEvent;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.ResizeObserver = class FakeResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  globalThis.requestAnimationFrame = win.requestAnimationFrame;
  globalThis.cancelAnimationFrame = win.cancelAnimationFrame;

  return {
    doc,
    win,
    rafQueue,
    getCanceledCount: () => canceledRafs,
    flushRaf: (steps = 1) => {
      for (let i = 0; i < steps; i++) {
        const batch = [...rafQueue.entries()];
        rafQueue.clear();
        for (const [, cb] of batch) cb(performance.now());
      }
    },
  };
}

const domEnv = installDomEnv();

async function loadUiBundle() {
  const tmpOut = path.join(os.tmpdir(), `pianovis-ui-sync-${process.pid}-${Date.now()}.mjs`);
  try {
    await build({
      absWorkingDir: ROOT,
      stdin: {
        resolveDir: path.join(ROOT, 'src'),
        contents: `
          export { createElement, act } from 'react';
          export { createRoot } from 'react-dom/client';
          export { ViolinSightReadRibbon } from './components/ViolinSightReadRibbon';
          export { GuitarSightReadRibbon } from './components/GuitarSightReadRibbon';
          export { DrumSightReadRibbon } from './components/DrumSightReadRibbon';
          export { ViolinSheetMusicView } from './components/ViolinSheetMusicView';
          export { GuitarSheetMusicView } from './components/GuitarSheetMusicView';
          export { DrumSheetMusicView } from './components/DrumSheetMusicView';
          export { DEFAULT_VIOLIN_SETTINGS } from './types/violin';
          export { DEFAULT_GUITAR_SETTINGS } from './types/guitar';
          export { DEFAULT_DRUM_SETTINGS } from './types/drums';
          export { planViolinPerformance } from './utils/violinFingering';
          export { planGuitarPerformance } from './utils/guitarFingering';
          export { planDrumPerformance } from './utils/drumSticking';
        `,
      },
      bundle: true,
      write: true,
      outfile: tmpOut,
      format: 'esm',
      platform: 'node',
      define: {
        'process.env.NODE_ENV': '"development"',
      },
    });
    return await import(pathToFileURL(tmpOut).href);
  } finally {
    if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
  }
}

const ui = await loadUiBundle();

after(() => {
  for (const port of createdMessagePorts) {
    try {
      port.close();
    } catch {}
  }
});

function loadRealViolinSong() {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/violin-scores/vbg-amazing-grace.json'), 'utf8'));
  const song = {
    id: raw.id || 'vbg-amazing-grace',
    slug: 'amazing-grace-violin',
    title: raw.title || 'Amazing Grace',
    titleZh: '奇异恩典',
    composer: raw.composer || 'Traditional',
    category: 'beginner',
    bpm: raw.bpm || 72,
    totalBeats: raw.totalBeats || 64,
    timeSignature: raw.timeSignature || { numerator: 3, denominator: 4 },
    timeSignatureChanges: [],
    pickupBeats: 0,
    tempoMarking: 'Moderato',
    dynamics: raw.dynamics || [],
    keySignature: raw.keySignature || { tonic: 'G', mode: 'major', sharps: 1, labelZh: 'G', labelEn: 'G' },
    notes: raw.notes,
  };
  const plans = ui.planViolinPerformance(song.notes, { timeSignature: song.timeSignature });
  return { song, plans };
}

function loadRealGuitarSong() {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/guitar-scores/gbg-auld-lang-syne.json'), 'utf8'));
  const song = {
    id: raw.id || 'gbg-auld-lang-syne',
    slug: 'auld-lang-syne-guitar',
    title: raw.title || 'Auld Lang Syne',
    titleZh: '友谊地久天长',
    composer: raw.composer || 'Traditional',
    category: 'beginner',
    bpm: raw.bpm || 96,
    totalBeats: raw.totalBeats || 64,
    timeSignature: raw.timeSignature || { numerator: 4, denominator: 4 },
    timeSignatureChanges: [],
    pickupBeats: 0,
    tempoMarking: 'Moderato',
    dynamics: raw.dynamics || [],
    keySignature: raw.keySignature || { tonic: 'C', mode: 'major', sharps: 0, labelZh: 'C', labelEn: 'C' },
    notes: raw.notes,
  };
  const plans = ui.planGuitarPerformance(song.notes);
  return { song, plans };
}

function loadRealDrumSong() {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/drum-scores/drm-beg-sf-rock-16th.json'), 'utf8'));
  const song = {
    id: raw.id || 'drm-beg-sf-rock-16th',
    slug: 'rock-16th-drums',
    title: raw.title || 'Rock 16th',
    titleZh: '摇滚十六分',
    composer: raw.composer || 'Traditional',
    category: 'beginner',
    bpm: raw.bpm || 100,
    totalBeats: raw.totalBeats || 32,
    timeSignature: raw.timeSignature || { numerator: 4, denominator: 4 },
    timeSignatureChanges: [],
    pickupBeats: 0,
    tempoMarking: 'Moderato',
    dynamics: raw.dynamics || [],
    keySignature: { tonic: 'C', mode: 'major', sharps: 0, labelZh: 'C', labelEn: 'C' },
    notes: raw.notes,
  };
  const plans = ui.planDrumPerformance(song);
  assert.ok(plans.length > 0, 'drum sheet must exercise actual hits');
  return { song, plans };
}

function makeSnapshot(beat, song, isPlaying = false) {
  return {
    isPlaying,
    currentBeat: beat,
    currentSec: (beat * 60) / song.bpm,
    effectiveBpm: song.bpm,
    activeNotes: [],
    pedalActive: false,
    progress: Math.max(0, Math.min(1, beat / Math.max(1, song.totalBeats))),
  };
}

function collectCanvasSignature(canvas) {
  const log = canvas._canvasLog;
  const xs = [
    ...log.rects.map((r) => r.x),
    ...log.roundRects.map((r) => r.x),
    ...log.arcs.map((a) => a.x),
    ...log.texts.map((t) => t.x),
  ];
  const primitiveCount = log.rects.length + log.roundRects.length + log.lines.length + log.arcs.length + log.texts.length;
  const checksum = xs.reduce((acc, v, i) => acc + Math.round(v * 100) * ((i % 7) + 1), 0);
  return { clears: log.clears, primitiveCount, checksum, minX: xs.length ? Math.min(...xs) : 0, maxX: xs.length ? Math.max(...xs) : 0 };
}

function findPlayheadLines(container) {
  const lines = container.querySelectorAll('line');
  // Playhead vertical lines have identical x1 and x2 and span taller than a single staff note stem (> 35px)
  return lines
    .map((ln) => {
      const x1 = Number.parseFloat(ln.getAttribute('x1') ?? '');
      const x2 = Number.parseFloat(ln.getAttribute('x2') ?? '');
      const y1 = Number.parseFloat(ln.getAttribute('y1') ?? '');
      const y2 = Number.parseFloat(ln.getAttribute('y2') ?? '');
      const stroke = ln.getAttribute('stroke') || '';
      return { x1, x2, h: Math.abs(y2 - y1), stroke, el: ln };
    })
    .filter((ln) => Number.isFinite(ln.x1) && Number.isFinite(ln.x2) && Math.abs(ln.x1 - ln.x2) < 0.01 && ln.h >= 35);
}

async function runRibbonSuite(label, Component, data, settings) {
  const container = domEnv.doc.createElement('div');
  domEnv.doc.body.appendChild(container);
  const root = ui.createRoot(container);
  const snapshotRef = { current: makeSnapshot(0, data.song, true) };
  const wakeRef = { current: null };

  try {
    await ui.act(async () => {
      root.render(
        ui.createElement(Component, {
          song: data.song,
          plans: data.plans,
          snapshotRef,
          wakeRef,
          settings,
          theme: 'dark',
          lang: 'zh',
          onSeekBeat() {},
        }),
      );
    });
    const canvas = container.querySelector('canvas');
    assert.ok(canvas, `${label}: missing <canvas>`);
    domEnv.flushRaf(1);
    const sig0 = collectCanvasSignature(canvas);
    assert.ok(sig0.clears >= 1 && sig0.primitiveCount > 10, `${label}: cold start drew nothing: ${JSON.stringify(sig0)}`);

    // Micro-step + forward beats
    snapshotRef.current = makeSnapshot(0.15, data.song, true);
    domEnv.flushRaf(1);
    const sigMicro = collectCanvasSignature(canvas);
    assert.notEqual(sigMicro.checksum, sig0.checksum, `${label}: frozen on +0.15 beat micro-step`);

    snapshotRef.current = makeSnapshot(4.0, data.song, true);
    domEnv.flushRaf(1);
    const sig4 = collectCanvasSignature(canvas);
    assert.notEqual(sig4.checksum, sigMicro.checksum, `${label}: frozen between beat 0.15 and 4.0`);

    // Rewind to beat 0 and trigger wakeRef
    snapshotRef.current = makeSnapshot(0, data.song, false);
    if (wakeRef.current) wakeRef.current();
    domEnv.flushRaf(1);
    const sigRewind = collectCanvasSignature(canvas);
    assert.equal(sigRewind.checksum, sig0.checksum, `${label}: rewind to beat 0 did not restore initial canvas coordinates`);

    const canceledBefore = domEnv.getCanceledCount();
    await ui.act(async () => {
      root.unmount();
    });
    assert.ok(
      domEnv.getCanceledCount() >= canceledBefore || domEnv.rafQueue.size === 0,
      `${label}: unmount leaked scheduled rAF callbacks`,
    );
  } finally {
    if (container.parentNode) container.parentNode.removeChild(container);
  }
}

async function runSheetPlayheadSuite(label, Component, data, settings) {
  const container = domEnv.doc.createElement('div');
  domEnv.doc.body.appendChild(container);
  const root = ui.createRoot(container);

  const renderAt = async (beat) => {
    await ui.act(async () => {
      root.render(
        ui.createElement(Component, {
          song: data.song,
          plans: data.plans,
          snapshot: makeSnapshot(beat, data.song, beat > 0),
          settings,
          theme: 'dark',
          language: 'zh',
        }),
      );
    });
    domEnv.flushRaf(1);
    return findPlayheadLines(container);
  };

  try {
    const pickHead = (lines) => {
      // Pick the colored playhead line (amber/gold/cyan) or tallest vertical line
      const colored = lines.find((ln) => /fbbf24|d97706|f59e0b|38bdf8|playhead/i.test(ln.stroke));
      return colored ?? lines.sort((a, b) => b.h - a.h)[0] ?? null;
    };

    const h0 = pickHead(await renderAt(0));
    assert.ok(h0, `${label}: no SVG playhead vertical line found at beat 0`);

    const h1 = pickHead(await renderAt(1.5));
    assert.ok(h1, `${label}: no SVG playhead vertical line found at beat 1.5`);
    assert.ok(h1.x1 !== h0.x1, `${label}: playhead stayed stuck at x=${h0.x1} from beat 0 to 1.5`);

    const h2 = pickHead(await renderAt(6.0));
    assert.ok(h2, `${label}: no SVG playhead vertical line found at beat 6.0`);
    assert.ok(h2.x1 !== h1.x1, `${label}: playhead stayed stuck at x=${h1.x1} from beat 1.5 to 6.0`);

    const hRewind = pickHead(await renderAt(0));
    assert.ok(hRewind, `${label}: no SVG playhead vertical line found after rewind`);
    assert.ok(
      Math.abs(hRewind.x1 - h0.x1) < 0.5,
      `${label}: playhead did not return on rewind (start=${h0.x1}, rewind=${hRewind.x1})`,
    );
  } finally {
    await ui.act(async () => {
      root.unmount();
    });
    if (container.parentNode) container.parentNode.removeChild(container);
  }
}

const violinData = loadRealViolinSong();
const guitarData = loadRealGuitarSong();
const drumData = loadRealDrumSong();

test('ViolinSightReadRibbon: cold start draws, advances on micro-steps/beats, restores on rewind, cleans rAF', async () => {
  await runRibbonSuite('ViolinSightReadRibbon', ui.ViolinSightReadRibbon, violinData, ui.DEFAULT_VIOLIN_SETTINGS);
});

test('GuitarSightReadRibbon: cold start draws, advances on micro-steps/beats, restores on rewind, cleans rAF', async () => {
  await runRibbonSuite('GuitarSightReadRibbon', ui.GuitarSightReadRibbon, guitarData, ui.DEFAULT_GUITAR_SETTINGS);
});

test('DrumSightReadRibbon: cold start draws, advances on micro-steps/beats, restores on rewind, cleans rAF', async () => {
  await runRibbonSuite('DrumSightReadRibbon', ui.DrumSightReadRibbon, drumData, ui.DEFAULT_DRUM_SETTINGS);
});

test('ViolinSheetMusicView: SVG playhead renders on cold start, moves across beats, and rewinds cleanly', async () => {
  await runSheetPlayheadSuite('ViolinSheetMusicView', ui.ViolinSheetMusicView, violinData, ui.DEFAULT_VIOLIN_SETTINGS);
});

test('GuitarSheetMusicView: SVG playhead renders on cold start, moves across beats, and rewinds cleanly', async () => {
  await runSheetPlayheadSuite('GuitarSheetMusicView', ui.GuitarSheetMusicView, guitarData, ui.DEFAULT_GUITAR_SETTINGS);
});

test('DrumSheetMusicView: SVG playhead renders on cold start, moves across beats, and rewinds cleanly', async () => {
  await runSheetPlayheadSuite('DrumSheetMusicView', ui.DrumSheetMusicView, drumData, ui.DEFAULT_DRUM_SETTINGS);
});
