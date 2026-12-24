#!/usr/bin/env node
/**
 * Whole-site headless Chrome CDP live E2E & anti-spoofing gate for PianoVis (built dist/).
 *
 * Pure Node.js (built-in http + net + crypto + zlib + fetch) driving system Chrome or
 * Chromium via Chrome DevTools Protocol with SwiftShader WebGL.
 *
 * Covers:
 *  - Piano home catalog, first-screen bundle/preview isolation, search & clear
 *  - Sheet Music live playback & seek gate on /song/k-ge-zhi-wang
 *    (.sheet-playhead transform/rect advance, viewport scrollLeft, active note alignment,
 *     ControlBar waveform fill & thumb sync)
 *  - 3D Piano two-hand anti-spoofing double gate in Sheet Music mode
 *    (WebGL2 texSubImage2D Float32 boneTexture translation delta +
 *     window.__PIANOVIS_AUDIT__().gpuMatrices vs CPU kinematics +
 *     rendered PNG 3D hand pixel diff > 4% & highlight X centroid shift > 15px)
 *  - Four-instrument live playback motion gate (Piano, Violin, Guitar, Drums:
 *    3D canvas pixel diff > 1%, non-piano sight-read ribbon canvas diff > 0.8%,
 *    WebGL rendered frames >= 15, zero console/page/network errors)
 *  - Paused idle & hidden CSS animation diagnostics (plus --strict-idle hard gate)
 *  - Piano UI drawers, invalid/unknown route fallbacks, and iOS SQLite library manifest
 *
 * Usage:
 *   node scripts/audit_site_smoke.mjs [options]
 *
 * Options:
 *   --dist <dir>         Path to built dist directory (default: ./dist)
 *   --strict-idle        Enforce zero idle rAF/WebGL/hidden-animations/running-AudioContext
 *   --save-shots <dir>   Optional directory outside repo to save diagnostic PNG captures
 *   --help               Show this help message
 */

import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const DEFAULT_VIEWPORT_WIDTH = 1440;
const DEFAULT_VIEWPORT_HEIGHT = 900;
const SWIFTSHADER_VIEWPORT_WIDTH = 960;
const SWIFTSHADER_VIEWPORT_HEIGHT = 600;
const VALID_LANES = new Set(['piano', 'violin', 'guitar', 'drums', 'routes', 'loading']);
const WAIT_TIMEOUT_MS = 45_000;
const CHROME_LAUNCH_TIMEOUT_MS = 20_000;
const STAGE_3D_CANVAS_SELECTOR =
  '.stage-3d-pane canvas:not(.violin-sight-ribbon-canvas):not(.guitar-sight-ribbon-canvas):not(.drum-sight-ribbon-canvas)';

const FORBIDDEN_HOME_URL_SUBSTRINGS = [
  'violin-catalog-data',
  'guitar-catalog-data',
  'drum-catalog-data',
  'violin-previews',
  'guitar-previews',
  'drum-previews',
];

const MIME_TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'application/javascript; charset=utf-8'],
  ['.mjs', 'application/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.bin', 'application/octet-stream'],
  ['.sqlite', 'application/vnd.sqlite3'],
  ['.glb', 'model/gltf-binary'],
  ['.gltf', 'model/gltf+json'],
  ['.mp3', 'audio/mpeg'],
  ['.wav', 'audio/wav'],
  ['.ogg', 'audio/ogg'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.ico', 'image/x-icon'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
  ['.webmanifest', 'application/manifest+json'],
]);

/**
 * Page-init instrumentation injected before any app script runs via
 * CDP Page.addScriptToEvaluateOnNewDocument.
 * Intercepts WebGL2 Float32 boneTexture uploads, WebGL draw/frame counts,
 * rAF calls, AudioContext instances, and hidden running CSS animations.
 */
const PAGE_INIT_PROBE_SCRIPT = `(() => {
  if (window.__PIANOVIS_E2E_PROBE__) return;

  let rafCalls = 0;
  let webglFrames = 0;
  let drawCalls = 0;
  let counterStartMs = performance.now();
  let inRafTurn = false;
  let webglDrawnThisRaf = false;

  const texIds = new WeakMap();
  let nextTexId = 1;
  const boneTextures = new Map();
  let totalBoneUploads = 0;

  const audioCtxRefs = [];

  function registerAudioContext(ctx) {
    if (!ctx) return;
    try {
      if (typeof WeakRef === 'function') {
        audioCtxRefs.push(new WeakRef(ctx));
      } else {
        audioCtxRefs.push({ deref: () => ctx });
      }
    } catch {
      // Ignore
    }
  }

  function wrapAudioCtor(propName) {
    const Orig = window[propName];
    if (typeof Orig !== 'function' || Orig.__pianovisTracked) return;
    class TrackedAudioContext extends Orig {
      constructor(...args) {
        super(...args);
        registerAudioContext(this);
      }
    }
    TrackedAudioContext.__pianovisTracked = true;
    try {
      Object.defineProperty(window, propName, {
        configurable: true,
        writable: true,
        value: TrackedAudioContext,
      });
    } catch {
      window[propName] = TrackedAudioContext;
    }
  }
  wrapAudioCtor('AudioContext');
  wrapAudioCtor('webkitAudioContext');

  const origRaf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function patchedRaf(cb) {
    return origRaf(function wrappedRafCallback(ts) {
      rafCalls++;
      const prevInRaf = inRafTurn;
      const prevDrawn = webglDrawnThisRaf;
      inRafTurn = true;
      webglDrawnThisRaf = false;
      try {
        return cb(ts);
      } finally {
        inRafTurn = prevInRaf;
        webglDrawnThisRaf = prevDrawn;
      }
    });
  };

  function markWebglDraw() {
    drawCalls++;
    if (inRafTurn) {
      if (!webglDrawnThisRaf) {
        webglDrawnThisRaf = true;
        webglFrames++;
      }
    } else {
      webglFrames++;
    }
  }

  function hashFloat32(arr) {
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < arr.length; i++) {
      const q = Math.round(arr[i] * 10000) | 0;
      h1 = Math.imul(h1 ^ q, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ (q + i), 0x85ebca6b) >>> 0;
    }
    return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
  }

  function recordFloatTextureUpload(gl, width, height, type, pixels, srcOffset) {
    try {
      if (type !== 0x1406) return; // gl.FLOAT
      if (!(pixels instanceof Float32Array)) return;
      if (width < 4 || height < 4 || width > 64 || height > 64) return;
      const tex = gl.getParameter(0x8069); // gl.TEXTURE_BINDING_2D
      if (!tex) return;
      let id = texIds.get(tex);
      if (!id) {
        id = nextTexId++;
        texIds.set(tex, id);
      }
      const start = typeof srcOffset === 'number' && srcOffset > 0 ? srcOffset : 0;
      const maxFloats = Math.min(pixels.length - start, width * height * 4);
      if (maxFloats < 16) return;
      const copy = new Float32Array(maxFloats);
      copy.set(pixels.subarray(start, start + maxFloats));
      let entry = boneTextures.get(id);
      if (!entry) {
        entry = { id, width, height, uploadCount: 0, latest: copy };
        boneTextures.set(id, entry);
      }
      entry.width = width;
      entry.height = height;
      entry.uploadCount++;
      entry.latest = copy;
      totalBoneUploads++;
    } catch {
      // Never break WebGL calls
    }
  }

  function patchWebGLPrototype(proto) {
    if (!proto || proto.__pianovisPatched) return;
    proto.__pianovisPatched = true;

    for (const fnName of [
      'drawElements',
      'drawArrays',
      'drawElementsInstanced',
      'drawArraysInstanced',
    ]) {
      const orig = proto[fnName];
      if (typeof orig === 'function') {
        proto[fnName] = function patchedDraw() {
          markWebglDraw();
          return orig.apply(this, arguments);
        };
      }
    }

    const origTexImage2D = proto.texImage2D;
    if (typeof origTexImage2D === 'function') {
      proto.texImage2D = function patchedTexImage2D() {
        if (arguments.length >= 9) {
          recordFloatTextureUpload(
            this,
            arguments[3],
            arguments[4],
            arguments[7],
            arguments[8],
            arguments[9],
          );
        }
        return origTexImage2D.apply(this, arguments);
      };
    }

    const origTexSubImage2D = proto.texSubImage2D;
    if (typeof origTexSubImage2D === 'function') {
      proto.texSubImage2D = function patchedTexSubImage2D() {
        if (arguments.length >= 9) {
          recordFloatTextureUpload(
            this,
            arguments[4],
            arguments[5],
            arguments[7],
            arguments[8],
            arguments[9],
          );
        }
        return origTexSubImage2D.apply(this, arguments);
      };
    }
  }

  if (typeof WebGL2RenderingContext !== 'undefined') {
    patchWebGLPrototype(WebGL2RenderingContext.prototype);
  }
  if (typeof WebGLRenderingContext !== 'undefined') {
    patchWebGLPrototype(WebGLRenderingContext.prototype);
  }

  function describeEl(el) {
    if (!el || el.nodeType !== 1) return 'unknown';
    const tag = el.tagName.toLowerCase();
    const cls =
      typeof el.className === 'string' && el.className.trim()
        ? '.' + el.className.trim().split(/\\s+/).join('.')
        : '';
    return tag + cls;
  }

  function checkElementHiddenReason(el) {
    if (!el || el.nodeType !== 1 || !el.isConnected) return 'disconnected';
    let node = el;
    while (node && node.nodeType === 1) {
      const cs = window.getComputedStyle(node);
      if (cs.display === 'none') return 'display:none';
      if (cs.visibility === 'hidden') return 'visibility:hidden';
      if (parseFloat(cs.opacity) === 0) return 'opacity:0';
      if (
        (node.classList.contains('settings-drawer') || node.classList.contains('song-info-drawer')) &&
        !node.classList.contains('open')
      ) {
        return 'closed-drawer';
      }
      node = node.parentElement;
    }
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return 'zero-size';
    if (
      r.right <= 0 ||
      r.left >= window.innerWidth ||
      r.bottom <= 0 ||
      r.top >= window.innerHeight
    ) {
      return 'offscreen';
    }
    return null;
  }

  window.__PIANOVIS_E2E_PROBE__ = {
    resetCounters() {
      rafCalls = 0;
      webglFrames = 0;
      drawCalls = 0;
      counterStartMs = performance.now();
    },
    readCounters() {
      const elapsedMs = Math.max(1, performance.now() - counterStartMs);
      const sec = elapsedMs / 1000;
      return {
        elapsedMs: Math.round(elapsedMs),
        rafCalls,
        rafPerSec: Number((rafCalls / sec).toFixed(2)),
        webglFrames,
        webglFramesPerSec: Number((webglFrames / sec).toFixed(2)),
        drawCalls,
      };
    },
    snapshotBoneTextures() {
      const textures = [];
      for (const entry of boneTextures.values()) {
        const data = entry.latest;
        const matCount = Math.floor(data.length / 16);
        const translations = [];
        const activeFlags = [];
        for (let m = 0; m < matCount; m++) {
          const base = m * 16;
          const diagSum =
            Math.abs(data[base]) +
            Math.abs(data[base + 5]) +
            Math.abs(data[base + 10]) +
            Math.abs(data[base + 15]);
          activeFlags.push(diagSum > 0.1 ? 1 : 0);
          translations.push([
            Number(data[base + 12].toFixed(5)),
            Number(data[base + 13].toFixed(5)),
            Number(data[base + 14].toFixed(5)),
          ]);
        }
        textures.push({
          id: entry.id,
          width: entry.width,
          height: entry.height,
          uploadCount: entry.uploadCount,
          matrixCount: matCount,
          checksum: hashFloat32(data),
          activeFlags,
          translations,
        });
      }
      return {
        count: textures.length,
        totalUploads: totalBoneUploads,
        textures,
      };
    },
    getAudioContexts() {
      const out = [];
      for (let i = audioCtxRefs.length - 1; i >= 0; i--) {
        const ctx = audioCtxRefs[i].deref();
        if (!ctx) {
          audioCtxRefs.splice(i, 1);
          continue;
        }
        out.push({
          state: ctx.state,
          sampleRate: ctx.sampleRate,
          currentTime: Number((ctx.currentTime || 0).toFixed(3)),
        });
      }
      return out;
    },
    inspectHiddenAnimations() {
      const anims = typeof document.getAnimations === 'function' ? document.getAnimations() : [];
      const running = [];
      const hiddenRunning = [];
      for (const anim of anims) {
        if (anim.playState !== 'running') continue;
        const target = anim.effect && anim.effect.target;
        const timing = anim.effect && typeof anim.effect.getTiming === 'function'
          ? anim.effect.getTiming()
          : {};
        const iterations = timing.iterations === Infinity ? 'infinite' : timing.iterations;
        const animName = anim.animationName || anim.id || 'unnamed';
        const selector = describeEl(target);
        const item = { selector, animationName: animName, iterations };
        running.push(item);
        const hiddenReason = checkElementHiddenReason(target);
        if (hiddenReason) {
          hiddenRunning.push({ ...item, reason: hiddenReason });
        }
      }
      const loadingDots = Array.from(document.querySelectorAll('.audio-dot.loading')).map((el) => ({
        selector: describeEl(el),
        hiddenReason: checkElementHiddenReason(el),
        animationName: window.getComputedStyle(el).animationName,
      }));
      return {
        totalRunning: running.length,
        hiddenRunning,
        loadingDots,
      };
    },
  };
})();`;

function parseCliArgs(argv) {
  const opts = {
    distDir: path.join(ROOT, 'dist'),
    strictIdle: false,
    swiftshader: process.platform !== 'darwin' || process.env.PIANOVIS_SWIFTSHADER === '1',
    saveShotsDir: null,
    workers: null,
    lanes: null,
    width: null,
    height: null,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--dist') {
      const value = argv[++i];
      if (!value) throw new Error('Missing value for --dist');
      opts.distDir = path.resolve(value);
    } else if (arg.startsWith('--dist=')) {
      opts.distDir = path.resolve(arg.slice('--dist='.length));
    } else if (arg === '--workers') {
      const val = Number.parseInt(argv[++i] ?? '4', 10);
      if (Number.isFinite(val) && val >= 1) opts.workers = Math.min(4, val);
    } else if (arg.startsWith('--workers=')) {
      const val = Number.parseInt(arg.slice('--workers='.length), 10);
      if (Number.isFinite(val) && val >= 1) opts.workers = Math.min(4, val);
    } else if (arg === '--lanes') {
      const value = argv[++i];
      if (!value) throw new Error('Missing value for --lanes');
      opts.lanes = value.split(',').map((s) => s.trim()).filter(Boolean);
    } else if (arg.startsWith('--lanes=')) {
      opts.lanes = arg.slice('--lanes='.length).split(',').map((s) => s.trim()).filter(Boolean);
    } else if (arg === '--width') {
      const val = Number.parseInt(argv[++i] ?? '', 10);
      if (Number.isFinite(val) && val >= 320) opts.width = val;
    } else if (arg.startsWith('--width=')) {
      const val = Number.parseInt(arg.slice('--width='.length), 10);
      if (Number.isFinite(val) && val >= 320) opts.width = val;
    } else if (arg === '--height') {
      const val = Number.parseInt(argv[++i] ?? '', 10);
      if (Number.isFinite(val) && val >= 320) opts.height = val;
    } else if (arg.startsWith('--height=')) {
      const val = Number.parseInt(arg.slice('--height='.length), 10);
      if (Number.isFinite(val) && val >= 320) opts.height = val;
    } else if (arg === '--swiftshader') {
      opts.swiftshader = true;
    } else if (arg === '--strict-idle') {
      opts.strictIdle = true;
    } else if (arg === '--save-shots') {
      const value = argv[++i];
      if (!value) throw new Error('Missing value for --save-shots');
      opts.saveShotsDir = path.resolve(value);
    } else if (arg.startsWith('--save-shots=')) {
      opts.saveShotsDir = path.resolve(arg.slice('--save-shots='.length));
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  if (opts.lanes) {
    if (opts.lanes.length === 0) throw new Error('--lanes must specify at least one lane');
    for (const lane of opts.lanes) {
      if (!VALID_LANES.has(lane)) {
        throw new Error(`Unknown lane "${lane}" (valid: ${[...VALID_LANES].join(', ')})`);
      }
    }
  }
  if (opts.width === null) {
    opts.width = opts.swiftshader ? SWIFTSHADER_VIEWPORT_WIDTH : DEFAULT_VIEWPORT_WIDTH;
  }
  if (opts.height === null) {
    opts.height = opts.swiftshader ? SWIFTSHADER_VIEWPORT_HEIGHT : DEFAULT_VIEWPORT_HEIGHT;
  }
  if (opts.workers === null) {
    // Under hardware Metal (macOS), 4 isolated windows share 1 Chrome process effortlessly.
    // Under CPU SwiftShader (Linux CI), 2 worker processes avoid rasterizer thread oversubscription.
    opts.workers = opts.swiftshader ? 2 : 4;
  }
  return opts;
}

function assertOutsideRepo(targetDir) {
  const resolvedRoot = fs.realpathSync(ROOT);
  const resolvedTarget = path.resolve(targetDir);
  const rel = path.relative(resolvedRoot, resolvedTarget);
  if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) {
    throw new Error(
      `Refusing to write diagnostic screenshots inside git repository: ${resolvedTarget}. Use os.tmpdir().`,
    );
  }
}

function printHelp() {
  console.log(`Whole-site headless Chrome CDP live E2E & anti-spoofing gate for PianoVis

Usage:
  node scripts/audit_site_smoke.mjs [options]

Options:
  --dist <dir>         Path to built dist directory (default: ./dist)
  --workers <1-4>      Concurrent lanes (default: 4 on Metal, 2 on SwiftShader)
  --lanes <list>       Subset of lanes: piano,violin,guitar,drums,routes,loading
  --width <px>         Viewport width (default: 1440 on Metal, 960 on SwiftShader)
  --height <px>        Viewport height (default: 900 on Metal, 600 on SwiftShader)
  --swiftshader        Force SwiftShader software WebGL even on macOS
  --strict-idle        Enforce hard idle gate (rafPerSec=0, webglFramesPerSec=0,
                       hidden animations=0, AudioContext not running)
  --save-shots <dir>   Optional directory outside git repo to save PNG captures
  --help               Print this help message

Environment:
  CHROME_BIN           Optional explicit path to Chrome or Chromium executable`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/**
 * Pure-Node PNG decoder supporting standard 8-bit non-interlaced PNGs from CDP captureScreenshot.
 */
function decodePngRgba(pngBuf) {
  if (
    pngBuf.length < 33 ||
    pngBuf[0] !== 0x89 ||
    pngBuf[1] !== 0x50 ||
    pngBuf[2] !== 0x4e ||
    pngBuf[3] !== 0x47
  ) {
    throw new Error('Invalid PNG signature');
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idatChunks = [];

  while (offset + 8 <= pngBuf.length) {
    const length = pngBuf.readUInt32BE(offset);
    const type = pngBuf.toString('ascii', offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > pngBuf.length) break;

    if (type === 'IHDR') {
      width = pngBuf.readUInt32BE(dataStart);
      height = pngBuf.readUInt32BE(dataStart + 4);
      bitDepth = pngBuf[dataStart + 8];
      colorType = pngBuf[dataStart + 9];
      interlace = pngBuf[dataStart + 12];
    } else if (type === 'IDAT') {
      idatChunks.push(pngBuf.subarray(dataStart, dataEnd));
    } else if (type === 'IEND') {
      break;
    }
    offset = dataEnd + 4;
  }

  if (width <= 0 || height <= 0 || bitDepth !== 8 || interlace !== 0) {
    throw new Error(
      `Unsupported PNG format: ${width}x${height} bitDepth=${bitDepth} colorType=${colorType} interlace=${interlace}`,
    );
  }
  const bpp =
    colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : colorType === 0 ? 1 : 0;
  if (bpp === 0) {
    throw new Error(`Unsupported PNG colorType=${colorType}`);
  }

  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const stride = width * bpp;
  const recon = new Uint8Array(height * stride);
  const rgba = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y++) {
    const rowIn = y * (stride + 1);
    const filter = raw[rowIn];
    const rowOut = y * stride;
    const prevOut = (y - 1) * stride;

    for (let i = 0; i < stride; i++) {
      const x = raw[rowIn + 1 + i];
      const a = i >= bpp ? recon[rowOut + i - bpp] : 0;
      const b = y > 0 ? recon[prevOut + i] : 0;
      const c = y > 0 && i >= bpp ? recon[prevOut + i - bpp] : 0;
      let v = x;
      if (filter === 1) v = (x + a) & 0xff;
      else if (filter === 2) v = (x + b) & 0xff;
      else if (filter === 3) v = (x + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) v = (x + paethPredictor(a, b, c)) & 0xff;
      recon[rowOut + i] = v;
    }

    for (let px = 0; px < width; px++) {
      const dst = (y * width + px) * 4;
      const src = rowOut + px * bpp;
      if (bpp === 4) {
        rgba[dst] = recon[src];
        rgba[dst + 1] = recon[src + 1];
        rgba[dst + 2] = recon[src + 2];
        rgba[dst + 3] = recon[src + 3];
      } else if (bpp === 3) {
        rgba[dst] = recon[src];
        rgba[dst + 1] = recon[src + 1];
        rgba[dst + 2] = recon[src + 2];
        rgba[dst + 3] = 255;
      } else if (bpp === 2) {
        rgba[dst] = rgba[dst + 1] = rgba[dst + 2] = recon[src];
        rgba[dst + 3] = recon[src + 1];
      } else {
        rgba[dst] = rgba[dst + 1] = rgba[dst + 2] = recon[src];
        rgba[dst + 3] = 255;
      }
    }
  }

  return { width, height, rgba };
}

function computePixelDiffStats(imgA, imgB, roiNorm = null, channelThreshold = 14) {
  const w = Math.min(imgA.width, imgB.width);
  const h = Math.min(imgA.height, imgB.height);
  if (w <= 0 || h <= 0) {
    return { changedPixels: 0, totalPixels: 0, diffRatio: 0 };
  }
  const x0 = roiNorm ? Math.max(0, Math.floor(w * roiNorm.x0)) : 0;
  const x1 = roiNorm ? Math.min(w, Math.ceil(w * roiNorm.x1)) : w;
  const y0 = roiNorm ? Math.max(0, Math.floor(h * roiNorm.y0)) : 0;
  const y1 = roiNorm ? Math.min(h, Math.ceil(h * roiNorm.y1)) : h;

  let changed = 0;
  let total = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const iA = (y * imgA.width + x) * 4;
      const iB = (y * imgB.width + x) * 4;
      const dr = Math.abs(imgA.rgba[iA] - imgB.rgba[iB]);
      const dg = Math.abs(imgA.rgba[iA + 1] - imgB.rgba[iB + 1]);
      const db = Math.abs(imgA.rgba[iA + 2] - imgB.rgba[iB + 2]);
      total++;
      if (dr > channelThreshold || dg > channelThreshold || db > channelThreshold) {
        changed++;
      }
    }
  }
  return {
    changedPixels: changed,
    totalPixels: total,
    diffRatio: total > 0 ? changed / total : 0,
  };
}

/**
 * Computes the chromatic luminance-weighted X centroid of translucent 3D glass hand
 * pixels inside the specified normalized ROI of the Sheet Music 3D canvas.
 * Filters out dark floor/keyslip (low luminance) and neutral white/gray keys (low chroma).
 */
function computeHandHighlightCentroid(img, roiNorm) {
  const w = img.width;
  const h = img.height;
  const x0 = Math.max(0, Math.floor(w * roiNorm.x0));
  const x1 = Math.min(w, Math.ceil(w * roiNorm.x1));
  const y0 = Math.max(0, Math.floor(h * roiNorm.y0));
  const y1 = Math.min(h, Math.ceil(h * roiNorm.y1));

  let sumWX = 0;
  let sumWY = 0;
  let sumW = 0;
  let count = 0;

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const idx = (y * w + x) * 4;
      const r = img.rgba[idx];
      const g = img.rgba[idx + 1];
      const b = img.rgba[idx + 2];
      const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
      const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
      const chroma = maxC - minC;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum > 68 && chroma > 18) {
        const weight = (chroma - 16) * ((lum - 50) / 205);
        sumWX += x * weight;
        sumWY += y * weight;
        sumW += weight;
        count++;
      }
    }
  }

  return {
    centroidX: sumW > 0 ? sumWX / sumW : 0,
    centroidY: sumW > 0 ? sumWY / sumW : 0,
    totalWeight: sumW,
    highlightedPixels: count,
  };
}

function vec3Dist(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length < 3 || b.length < 3) return Infinity;
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/**
 * Computes GPU boneTexture translation deltas across all active (non-zero) bone matrices.
 * Uses the 20th-percentile (p20) delta per texture so flexing fingers inside a frozen palm
 * (where wrist + 5 metacarpal rigid palm bones stay at 0.0000 delta) CANNOT spoof palm motion.
 */
function computeBoneTextureMaxDelta(snapA, snapB) {
  if (!snapA?.textures?.length || !snapB?.textures?.length) {
    return {
      matchedTextures: 0,
      changedTextures: 0,
      maxTranslationDelta: 0,
      maxRigidPalmDelta: 0,
      minRigidPalmDelta: 0,
      perTextureRigidDeltas: [],
    };
  }
  const byIdA = new Map(snapA.textures.map((t) => [t.id, t]));
  let matchedTextures = 0;
  let changedTextures = 0;
  let maxTranslationDelta = 0;
  const perTextureRigidDeltas = [];

  for (const tB of snapB.textures) {
    const tA = byIdA.get(tB.id);
    if (!tA) continue;
    matchedTextures++;
    if (tA.checksum !== tB.checksum) changedTextures++;
    const n = Math.min(tA.translations.length, tB.translations.length);
    const activeDeltas = [];
    for (let i = 0; i < n; i++) {
      const isActive =
        (!tA.activeFlags || tA.activeFlags[i] === 1) &&
        (!tB.activeFlags || tB.activeFlags[i] === 1);
      if (!isActive) continue;
      const d = vec3Dist(tA.translations[i], tB.translations[i]);
      activeDeltas.push(d);
      if (d > maxTranslationDelta) maxTranslationDelta = d;
    }
    if (activeDeltas.length > 0) {
      activeDeltas.sort((a, b) => a - b);
      // 6 of 25 hand bones (wrist + 5 metacarpals) are rigid in palmGroup space.
      // Index floor(0.20 * N) = 5 is strictly 0.0 when palmGroup.matrixWorld is frozen.
      const p20Idx = Math.min(activeDeltas.length - 1, Math.floor(activeDeltas.length * 0.2));
      perTextureRigidDeltas.push(activeDeltas[p20Idx]);
    }
  }
  const maxRigidPalmDelta =
    perTextureRigidDeltas.length > 0 ? Math.max(...perTextureRigidDeltas) : 0;
  const minRigidPalmDelta =
    perTextureRigidDeltas.length > 0 ? Math.min(...perTextureRigidDeltas) : 0;
  return {
    matchedTextures,
    changedTextures,
    maxTranslationDelta,
    maxRigidPalmDelta,
    minRigidPalmDelta,
    perTextureRigidDeltas,
  };
}

function findChromeBinary() {
  const candidates = [];
  if (process.env.CHROME_BIN) candidates.push(process.env.CHROME_BIN);
  if (process.platform === 'darwin') {
    candidates.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
    candidates.push('/Applications/Chromium.app/Contents/MacOS/Chromium');
  } else if (process.platform === 'win32') {
    candidates.push('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe');
    candidates.push('C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe');
  }
  for (const cand of candidates) {
    if (cand && fs.existsSync(cand)) return cand;
  }
  const pathNames =
    process.platform === 'win32'
      ? ['chrome.exe', 'chromium.exe']
      : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'];
  for (const name of pathNames) {
    const res = spawnSync(process.platform === 'win32' ? 'where' : 'which', [name], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    if (res.status === 0 && res.stdout) {
      const found = res.stdout.trim().split(/\r?\n/)[0];
      if (found && fs.existsSync(found)) return found;
    }
  }
  throw new Error(
    'Unable to find Chrome/Chromium binary. Set CHROME_BIN or install Google Chrome / Chromium.',
  );
}

async function startDistServer(distDir) {
  const indexPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexPath)) {
    throw new Error(`Missing built dist/index.html at ${distDir}. Run npm run build first.`);
  }
  const resolvedDist = fs.realpathSync(distDir);
  const indexHtml = fs.readFileSync(path.join(resolvedDist, 'index.html'));
  const assetPrefixes = [
    '/assets/',
    '/scores/',
    '/models/',
    '/audio/',
    '/previews/',
    '/library/',
    '/violin-scores/',
    '/guitar-scores/',
    '/drum-scores/',
  ];

  let stallSalamander = false;
  const stalledQueue = [];

  const serveFile = (res, filePath) => {
    if (res.writableEnded || res.destroyed) return;
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES.get(ext) || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(filePath).pipe(res);
  };

  const releaseStalledResponses = () => {
    while (stalledQueue.length > 0) {
      const item = stalledQueue.shift();
      if (!item.closed && !item.res.writableEnded && !item.res.destroyed) {
        serveFile(item.res, item.filePath);
      }
    }
  };

  const server = http.createServer((req, res) => {
    const rawUrl = req.url || '/';
    let pathname = '/';
    try {
      pathname = decodeURIComponent(rawUrl.split('?')[0]);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }
    const safeRel = path.posix.normalize(pathname).replace(/^\/+/, '');
    const candidate = path.resolve(resolvedDist, safeRel);

    let filePath = null;
    if (
      (candidate === resolvedDist || candidate.startsWith(resolvedDist + path.sep)) &&
      fs.existsSync(candidate) &&
      fs.statSync(candidate).isFile()
    ) {
      filePath = candidate;
    }

    if (filePath) {
      const stallByHeader = req.headers['x-pianovis-stall-salamander'] === '1';
      if (
        (stallSalamander || stallByHeader) &&
        pathname.startsWith('/audio/salamander/') &&
        pathname.endsWith('.mp3')
      ) {
        const entry = { res, filePath, closed: false };
        req.on('close', () => {
          entry.closed = true;
        });
        stalledQueue.push(entry);
        return;
      }
      serveFile(res, filePath);
      return;
    }

    const isMissingAsset =
      assetPrefixes.some((prefix) => pathname.startsWith(prefix)) ||
      (path.posix.extname(pathname) !== '' && !pathname.endsWith('.html'));
    if (isMissingAsset) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache',
    });
    res.end(indexHtml);
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const addr = server.address();
  return {
    server,
    baseUrl: `http://127.0.0.1:${addr.port}`,
    setStallSalamander(enabled) {
      stallSalamander = Boolean(enabled);
    },
    releaseStalledResponses,
  };
}

function encodeWsFrame(opcode, payloadBuf) {
  const len = payloadBuf.length;
  let headerLen = 2;
  if (len >= 126 && len <= 65535) headerLen += 2;
  else if (len > 65535) headerLen += 8;

  const mask = crypto.randomBytes(4);
  const frame = Buffer.allocUnsafe(headerLen + 4 + len);
  frame[0] = 0x80 | (opcode & 0x0f);
  let offset = 2;
  if (len < 126) {
    frame[1] = 0x80 | len;
  } else if (len <= 65535) {
    frame[1] = 0x80 | 126;
    frame.writeUInt16BE(len, 2);
    offset = 4;
  } else {
    frame[1] = 0x80 | 127;
    frame.writeBigUInt64BE(BigInt(len), 2);
    offset = 10;
  }
  mask.copy(frame, offset);
  offset += 4;
  for (let i = 0; i < len; i++) {
    frame[offset + i] = payloadBuf[i] ^ mask[i & 3];
  }
  return frame;
}

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.socket = null;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.closed = false;
    this.recvBuf = Buffer.alloc(0);
    this.handshakeDone = false;
    this.fragChunks = [];
    this.fragOpcode = 0;
  }

  connect() {
    const parsed = new URL(this.wsUrl);
    const key = crypto.randomBytes(16).toString('base64');
    return new Promise((resolve, reject) => {
      let settled = false;
      const fail = (err) => {
        if (!settled) {
          settled = true;
          reject(err);
        }
      };

      const socket = net.createConnection({
        host: parsed.hostname,
        port: Number(parsed.port || 80),
      });
      socket.setNoDelay(true);
      this.socket = socket;

      socket.once('error', (err) => {
        fail(new Error(`CDP socket error: ${err.message}`));
      });

      socket.once('connect', () => {
        const reqLines = [
          `GET ${parsed.pathname}${parsed.search} HTTP/1.1`,
          `Host: ${parsed.host}`,
          'Upgrade: websocket',
          'Connection: Upgrade',
          `Sec-WebSocket-Key: ${key}`,
          'Sec-WebSocket-Version: 13',
          '',
          '',
        ];
        socket.write(reqLines.join('\r\n'));
      });

      socket.on('data', (chunk) => {
        this.recvBuf = this.recvBuf.length ? Buffer.concat([this.recvBuf, chunk]) : chunk;
        if (!this.handshakeDone) {
          const idx = this.recvBuf.indexOf('\r\n\r\n');
          if (idx === -1) return;
          const headerText = this.recvBuf.subarray(0, idx).toString('utf8');
          this.recvBuf = this.recvBuf.subarray(idx + 4);
          if (!/^HTTP\/1\.[01]\s+101\b/i.test(headerText)) {
            socket.destroy();
            fail(new Error(`CDP WebSocket upgrade failed: ${headerText.split('\r\n')[0]}`));
            return;
          }
          this.handshakeDone = true;
          if (!settled) {
            settled = true;
            resolve();
          }
        }
        this.drainFrames();
      });

      socket.on('close', () => {
        this.closed = true;
        for (const [, entry] of this.pending) {
          entry.reject(new Error(`CDP WebSocket closed while awaiting ${entry.method}`));
        }
        this.pending.clear();
        if (!settled) {
          settled = true;
          reject(new Error('CDP WebSocket closed during handshake'));
        }
      });
    });
  }

  drainFrames() {
    while (this.recvBuf.length >= 2) {
      const b0 = this.recvBuf[0];
      const b1 = this.recvBuf[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (this.recvBuf.length < offset + 2) return;
        payloadLen = this.recvBuf.readUInt16BE(offset);
        offset += 2;
      } else if (payloadLen === 127) {
        if (this.recvBuf.length < offset + 8) return;
        payloadLen = Number(this.recvBuf.readBigUInt64BE(offset));
        offset += 8;
      }

      const maskLen = masked ? 4 : 0;
      if (this.recvBuf.length < offset + maskLen + payloadLen) return;

      let payload = this.recvBuf.subarray(offset + maskLen, offset + maskLen + payloadLen);
      if (masked) {
        const mask = this.recvBuf.subarray(offset, offset + 4);
        const unmasked = Buffer.allocUnsafe(payloadLen);
        for (let i = 0; i < payloadLen; i++) {
          unmasked[i] = payload[i] ^ mask[i & 3];
        }
        payload = unmasked;
      }
      this.recvBuf = this.recvBuf.subarray(offset + maskLen + payloadLen);

      if (opcode === 0x8) {
        this.closed = true;
        this.socket?.end();
        return;
      }
      if (opcode === 0x9) {
        if (!this.closed && this.socket) {
          this.socket.write(encodeWsFrame(0xA, payload));
        }
        continue;
      }
      if (opcode === 0xA) {
        continue;
      }

      if (opcode !== 0x0) {
        this.fragOpcode = opcode;
        this.fragChunks = [Buffer.from(payload)];
      } else {
        this.fragChunks.push(Buffer.from(payload));
      }

      if (fin) {
        const full = this.fragChunks.length === 1 ? this.fragChunks[0] : Buffer.concat(this.fragChunks);
        this.fragChunks = [];
        if (this.fragOpcode === 0x1) {
          this.handleMessage(full.toString('utf8'));
        }
      }
    }
  }

  handleMessage(rawText) {
    const msg = JSON.parse(rawText);
    if (msg.id !== undefined) {
      const entry = this.pending.get(msg.id);
      if (entry) {
        this.pending.delete(msg.id);
        if (msg.error) {
          entry.reject(new Error(`CDP ${entry.method} error ${msg.error.code}: ${msg.error.message}`));
        } else {
          entry.resolve(msg.result);
        }
      }
    } else if (msg.method) {
      const set = this.listeners.get(msg.method);
      if (set) {
        for (const cb of set) {
          try {
            cb(msg.params);
          } catch {
            // Ignore listener errors
          }
        }
      }
    }
  }

  on(method, cb) {
    let set = this.listeners.get(method);
    if (!set) {
      set = new Set();
      this.listeners.set(method, set);
    }
    set.add(cb);
    return () => set.delete(cb);
  }

  send(method, params = {}) {
    if (this.closed || !this.socket) {
      return Promise.reject(new Error(`CDP socket closed before calling ${method}`));
    }
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { method, resolve, reject });
      const payload = Buffer.from(JSON.stringify({ id, method, params }), 'utf8');
      this.socket.write(encodeWsFrame(0x1, payload));
    });
  }

  async evaluate(expression, awaitPromise = true) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise,
    });
    if (res.exceptionDetails) {
      const text =
        res.exceptionDetails.exception?.description ||
        res.exceptionDetails.text ||
        'Unknown evaluation exception';
      throw new Error(`Page evaluation failed: ${text}`);
    }
    return res.result ? res.result.value : undefined;
  }

  async waitFor(fnExpression, timeoutMs = WAIT_TIMEOUT_MS, pollMs = 150) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      try {
        const value = await this.evaluate(
          `(() => { try { return (${fnExpression})(); } catch { return null; } })()`,
          false,
        );
        if (value) return value;
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        const transient =
          msg.includes('Cannot find context') ||
          msg.includes('Execution context was destroyed');
        if (!transient) throw err;
      }
      await sleep(pollMs);
    }
    throw new Error(`Timed out after ${timeoutMs}ms waiting for condition: ${fnExpression}`);
  }

  async close() {
    if (!this.closed && this.socket) {
      this.closed = true;
      try {
        this.socket.write(encodeWsFrame(0x8, Buffer.alloc(0)));
      } catch {
        // Ignore
      }
      this.socket.destroy();
    }
  }
}

function buildChromeGlArgs(useSwiftShader) {
  if (useSwiftShader) {
    return ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  }
  if (process.platform === 'darwin') {
    return ['--use-gl=angle', '--use-angle=metal'];
  }
  return ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
}

async function launchChromeBrowser(chromeBin, useSwiftShader, viewport = { width: DEFAULT_VIEWPORT_WIDTH, height: DEFAULT_VIEWPORT_HEIGHT }) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-site-check-'));
  const chromeArgs = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    `--window-size=${viewport.width},${viewport.height}`,
    '--autoplay-policy=no-user-gesture-required',
    '--mute-audio',
    ...buildChromeGlArgs(useSwiftShader),
    '--ignore-gpu-blocklist',
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank',
  ];

  const proc = spawn(chromeBin, chromeArgs, {
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: process.platform !== 'win32',
  });

  const killChromeTree = (signal) => {
    try {
      if (process.platform !== 'win32' && proc.pid) {
        process.kill(-proc.pid, signal);
      } else {
        proc.kill(signal);
      }
    } catch {
      // Process or group may have already exited
    }
  };

  let browserCdp = null;
  const openPageCdps = new Set();
  const createdContexts = [];

  const cleanup = async () => {
    for (const p of openPageCdps) {
      await p.close().catch(() => {});
    }
    openPageCdps.clear();
    if (browserCdp) {
      for (const ctxId of createdContexts) {
        await browserCdp.send('Target.disposeBrowserContext', { browserContextId: ctxId }).catch(() => {});
      }
      await browserCdp.close().catch(() => {});
    }
    if (proc.exitCode === null && !proc.killed) {
      killChromeTree('SIGTERM');
      const exited = await Promise.race([
        new Promise((resolve) => proc.once('exit', () => resolve(true))),
        sleep(1500).then(() => false),
      ]);
      if (!exited) {
        killChromeTree('SIGKILL');
      }
    } else {
      killChromeTree('SIGTERM');
    }
    proc.stdout?.destroy();
    proc.stderr?.destroy();
    proc.unref();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  };

  try {
    let stderrBuf = '';
    const wsBrowserUrl = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(
          new Error(
            `Chrome did not publish DevTools URL within ${CHROME_LAUNCH_TIMEOUT_MS}ms.\nstderr:\n${stderrBuf}`,
          ),
        );
      }, CHROME_LAUNCH_TIMEOUT_MS);

      proc.stderr.on('data', (chunk) => {
        stderrBuf += chunk.toString('utf8');
        const match = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s\r\n]+)/);
        if (match) {
          clearTimeout(timer);
          resolve(match[1]);
        }
      });
      proc.once('exit', (code) => {
        clearTimeout(timer);
        reject(new Error(`Chrome exited prematurely with code ${code}.\nstderr:\n${stderrBuf}`));
      });
    });

    const portMatch = wsBrowserUrl.match(/127\.0\.0\.1:(\d+)/);
    if (!portMatch) {
      throw new Error(`Unexpected DevTools WebSocket URL: ${wsBrowserUrl}`);
    }
    const devtoolsBase = `http://127.0.0.1:${portMatch[1]}`;

    browserCdp = new CdpClient(wsBrowserUrl);
    await browserCdp.connect();

    async function createIsolatedPage() {
      let browserContextId = undefined;
      try {
        const ctxRes = await browserCdp.send('Target.createBrowserContext', {
          disposeOnDetach: true,
        });
        if (ctxRes?.browserContextId) {
          browserContextId = ctxRes.browserContextId;
          createdContexts.push(browserContextId);
        }
      } catch {
        // Fallback to default browser context
      }

      const createParams = {
        url: 'about:blank',
        newWindow: true,
        width: viewport.width,
        height: viewport.height,
      };
      if (browserContextId) createParams.browserContextId = browserContextId;
      const { targetId } = await browserCdp.send('Target.createTarget', createParams);

      let pageTarget = null;
      for (let i = 0; i < 30; i++) {
        const listResp = await fetch(`${devtoolsBase}/json/list`);
        const targets = await listResp.json();
        pageTarget = targets.find((t) => t.id === targetId && t.webSocketDebuggerUrl);
        if (pageTarget) break;
        await sleep(40);
      }
      if (!pageTarget?.webSocketDebuggerUrl) {
        throw new Error(`Failed to acquire DevTools URL for target ${targetId}`);
      }

      const cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
      await cdp.connect();
      openPageCdps.add(cdp);
      await cdp.send('Page.enable');
      await cdp.send('Runtime.enable');
      await cdp.send('Network.enable');
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
        source: PAGE_INIT_PROBE_SCRIPT,
      });
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: viewport.width,
        height: viewport.height,
        deviceScaleFactor: 1,
        mobile: false,
      });

      return {
        cdp,
        closePage: async () => {
          openPageCdps.delete(cdp);
          await cdp.close().catch(() => {});
          await browserCdp.send('Target.closeTarget', { targetId }).catch(() => {});
        },
      };
    }

    return { createIsolatedPage, cleanup };
  } catch (err) {
    await cleanup();
    throw err;
  }
}

async function launchChromePage(chromeBin, useSwiftShader, viewport = { width: DEFAULT_VIEWPORT_WIDTH, height: DEFAULT_VIEWPORT_HEIGHT }) {
  const browser = await launchChromeBrowser(chromeBin, useSwiftShader, viewport);
  const page = await browser.createIsolatedPage();
  return {
    cdp: page.cdp,
    closePage: async () => {
      await page.closePage();
      await browser.cleanup();
    },
  };
}

async function clickCenter(cdp, x, y) {
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mouseMoved',
    x,
    y,
    button: 'none',
  });
  await sleep(30);
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x,
    y,
    button: 'left',
    clickCount: 1,
  });
  await sleep(20);
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x,
    y,
    button: 'left',
    clickCount: 1,
  });
}

async function clickElementCenter(cdp, selectorExpression) {
  const probeExpr = `new Promise((resolve) => {
    const pick = () => {
      const el = (${selectorExpression});
      if (!el) return null;
      const style = window.getComputedStyle(el);
      if (style.visibility === 'hidden' || style.display === 'none' || style.pointerEvents === 'none') {
        return null;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      return { el, rect };
    };

    const first = pick();
    if (!first) {
      resolve(null);
      return;
    }
    const inView =
      first.rect.left >= 0 &&
      first.rect.top >= 0 &&
      first.rect.right <= window.innerWidth &&
      first.rect.bottom <= window.innerHeight;
    if (!inView) {
      let fixedAncestor = false;
      let node = first.el;
      while (node && node.nodeType === 1) {
        if (window.getComputedStyle(node).position === 'fixed') {
          fixedAncestor = true;
          break;
        }
        node = node.parentElement;
      }
      if (fixedAncestor) {
        resolve(null);
        return;
      }
      first.el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    }

    requestAnimationFrame(() => {
      const snap1 = pick();
      if (!snap1) {
        resolve(null);
        return;
      }
      requestAnimationFrame(() => {
        const snap2 = pick();
        if (!snap2) {
          resolve(null);
          return;
        }
        const a = snap1.rect;
        const b = snap2.rect;
        if (
          Math.abs(a.left - b.left) > 0.5 ||
          Math.abs(a.top - b.top) > 0.5 ||
          Math.abs(a.width - b.width) > 0.5 ||
          Math.abs(a.height - b.height) > 0.5
        ) {
          resolve(null);
          return;
        }
        const x = b.left + b.width * 0.5;
        const y = b.top + b.height * 0.5;
        if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) {
          resolve(null);
          return;
        }
        const hit = document.elementFromPoint(x, y);
        if (!hit || !snap2.el.contains(hit)) {
          resolve(null);
          return;
        }
        resolve({
          x,
          y,
          rect: {
            left: Math.round(b.left * 10) / 10,
            top: Math.round(b.top * 10) / 10,
            width: Math.round(b.width * 10) / 10,
            height: Math.round(b.height * 10) / 10,
          },
          hitTag: hit.tagName,
        });
      });
    });
  })`;

  const deadline = Date.now() + WAIT_TIMEOUT_MS;
  let box = null;
  while (Date.now() < deadline) {
    try {
      box = await cdp.evaluate(probeExpr, true);
      if (box) break;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const transient =
        msg.includes('Cannot find context') ||
        msg.includes('Execution context was destroyed');
      if (!transient) throw err;
    }
    await sleep(120);
  }
  if (!box) {
    throw new Error(
      `Timed out after ${WAIT_TIMEOUT_MS}ms waiting for clickable element: ${selectorExpression}`,
    );
  }
  await clickCenter(cdp, box.x, box.y);
  return box;
}

async function readPlayButtonState(cdp) {
  return cdp.evaluate(
    `(() => {
      const btn = document.querySelector('.btn-play');
      if (!btn) return null;
      const aria = (btn.getAttribute('aria-label') || '').toLowerCase();
      const rect = btn.getBoundingClientRect();
      return {
        isPlaying: aria.includes('暂停') || aria.includes('pause'),
        x: rect.left + rect.width * 0.5,
        y: rect.top + rect.height * 0.5,
      };
    })()`,
    false,
  );
}

async function ensurePaused(cdp) {
  let stablePausedCount = 0;
  for (let attempt = 0; attempt < 10; attempt++) {
    const state = await readPlayButtonState(cdp);
    if (!state) return;
    if (state.isPlaying) {
      stablePausedCount = 0;
      await clickCenter(cdp, state.x, state.y);
      await sleep(120);
    } else {
      stablePausedCount++;
      if (stablePausedCount >= 2) return;
      await sleep(60);
    }
  }
}

async function ensurePlaying(cdp) {
  let stablePlayingCount = 0;
  for (let attempt = 0; attempt < 10; attempt++) {
    const state = await readPlayButtonState(cdp);
    if (!state) return false;
    if (!state.isPlaying) {
      stablePlayingCount = 0;
      await clickCenter(cdp, state.x, state.y);
      await sleep(120);
    } else {
      stablePlayingCount++;
      if (stablePlayingCount >= 2) return true;
      await sleep(60);
    }
  }
  const finalState = await readPlayButtonState(cdp);
  return Boolean(finalState?.isPlaying);
}

async function seekSliderRatio(cdp, ratio) {
  const sliderBox = await cdp.evaluate(
    `(() => {
      const el = document.querySelector('[role="slider"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, width: r.width, height: r.height };
    })()`,
    false,
  );
  if (!sliderBox || sliderBox.width <= 0) {
    throw new Error('Progress slider bounding box unavailable for seek');
  }
  const clamped = Math.max(0.005, Math.min(0.995, ratio));
  await clickCenter(cdp, sliderBox.x + sliderBox.width * clamped, sliderBox.y + sliderBox.height * 0.5);
  // Move cursor off the timeline slider so its hover tooltip hides cleanly
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mouseMoved',
    x: 10,
    y: 10,
    button: 'none',
  });
  return sliderBox;
}

async function waitFrames(cdp, count = 4) {
  await cdp.evaluate(
    `new Promise((resolve) => {
      let rem = ${Math.max(1, count)};
      function step() {
        if (--rem <= 0) resolve(true);
        else requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    })`,
    true,
  );
}

async function waitPianoHandsSettled(cdp, maxFrames = 60) {
  await cdp.evaluate(
    `new Promise((resolve) => {
      let n = 0;
      let post = 0;
      function step() {
        n++;
        const a = typeof window.__PIANOVIS_AUDIT__ === 'function' ? window.__PIANOVIS_AUDIT__() : null;
        const settled = Boolean(a && a.kinematics && a.kinematics.leftSettled && a.kinematics.rightSettled);
        if ((n >= 10 && settled) || n >= ${maxFrames}) {
          if (++post >= 4) {
            resolve(true);
            return;
          }
        }
        requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    })`,
    true,
  );
}

async function captureElementPng(cdp, selector, savePath = null, scale = 1) {
  const rect = await cdp.evaluate(
    `(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return null;
      return {
        x: Math.max(0, Math.floor(r.left)),
        y: Math.max(0, Math.floor(r.top)),
        width: Math.max(1, Math.min(window.innerWidth - Math.max(0, Math.floor(r.left)), Math.floor(r.width))),
        height: Math.max(1, Math.min(window.innerHeight - Math.max(0, Math.floor(r.top)), Math.floor(r.height))),
      };
    })()`,
    false,
  );
  if (!rect) {
    throw new Error(`Cannot capture screenshot: element not found or invisible (${selector})`);
  }
  const shot = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    clip: { ...rect, scale },
  });
  const buf = Buffer.from(shot.data, 'base64');
  if (savePath) {
    fs.mkdirSync(path.dirname(savePath), { recursive: true });
    fs.writeFileSync(savePath, buf);
  }
  return { rect, buf, img: decodePngRgba(buf) };
}

async function readSheetAndControlBarState(cdp) {
  return cdp.evaluate(
    `(() => {
      const playhead = document.querySelector('.sheet-playhead');
      const vp = document.querySelector('.sheet-scroll-viewport');
      const motionLayer = document.querySelector('.sheet-motion-layer');
      const slider = document.querySelector('[role="slider"]');
      const rail = document.querySelector('.timeline-rail');
      const fill = document.querySelector('.progress-waveform-played');
      const thumbCarrier = document.querySelector('.timeline-thumb-carrier');
      const thumb = document.querySelector('.timeline-thumb') || thumbCarrier;

      let transformX = null;
      if (playhead) {
        const inlineT = playhead.style.transform || '';
        const m = inlineT.match(/translate3d\\(\\s*([-\\d.]+)px/i) || inlineT.match(/translateX\\(\\s*([-\\d.]+)px/i);
        if (m) {
          transformX = parseFloat(m[1]);
        } else {
          const csT = window.getComputedStyle(playhead).transform || '';
          const m2 = csT.match(/matrix\\([^,]+,[^,]+,[^,]+,[^,]+,\\s*([-\\d.]+),/);
          if (m2) transformX = parseFloat(m2[1]);
        }
      }
      const playheadRect = playhead ? playhead.getBoundingClientRect() : null;
      const playheadCenterX = playheadRect ? playheadRect.left + playheadRect.width * 0.5 : null;

      const activeNotes = Array.from(document.querySelectorAll('.sheet-note-seg.is-active')).map((el) => {
        const r = el.getBoundingClientRect();
        return {
          left: r.left,
          right: r.right,
          centerX: r.left + r.width * 0.5,
          width: r.width,
        };
      }).filter((r) => r.width > 0);

      let minActiveDistPx = null;
      if (playheadCenterX !== null && activeNotes.length > 0) {
        let best = Infinity;
        for (const n of activeNotes) {
          const d = playheadCenterX >= n.left && playheadCenterX <= n.right
            ? 0
            : Math.min(Math.abs(playheadCenterX - n.left), Math.abs(playheadCenterX - n.right), Math.abs(playheadCenterX - n.centerX));
          if (d < best) best = d;
        }
        minActiveDistPx = Number(best.toFixed(1));
      }

      const valNow = slider ? parseFloat(slider.getAttribute('aria-valuenow') || 'NaN') : NaN;
      const valMax = slider ? parseFloat(slider.getAttribute('aria-valuemax') || 'NaN') : NaN;
      const sliderPct = Number.isFinite(valNow) && Number.isFinite(valMax) && valMax > 0
        ? (valNow / valMax) * 100
        : null;

      const railRect = rail ? rail.getBoundingClientRect() : null;
      let fillPct = null;
      if (fill) {
        const cp = fill.style.clipPath || window.getComputedStyle(fill).clipPath || '';
        const cm = cp.match(/inset\\([^)]*?\\s+([-\\d.]+)%/);
        if (cm) {
          fillPct = 100 - parseFloat(cm[1]);
        } else if (railRect && railRect.width > 0) {
          const fr = fill.getBoundingClientRect();
          fillPct = ((fr.right - railRect.left) / railRect.width) * 100;
        }
      }

      let thumbTransformPct = null;
      if (thumbCarrier) {
        const t = thumbCarrier.style.transform || '';
        const tm = t.match(/translate3d\\(\\s*([-\\d.]+)%/i) || t.match(/translateX\\(\\s*([-\\d.]+)%/i);
        if (tm) thumbTransformPct = parseFloat(tm[1]);
      }

      let thumbScreenPct = null;
      if (thumb && railRect && railRect.width > 0) {
        const tr = thumb.getBoundingClientRect();
        thumbScreenPct = ((tr.left + tr.width * 0.5 - railRect.left) / railRect.width) * 100;
      }

      let motionX = 0;
      if (motionLayer) {
        const mt = motionLayer.style.transform || '';
        const mm = mt.match(/translate3d\\(\\s*([-\\d.]+)px/i) || mt.match(/translateX\\(\\s*([-\\d.]+)px/i);
        if (mm) motionX = parseFloat(mm[1]);
      }

      return {
        transformX: transformX !== null ? Number(transformX.toFixed(2)) : null,
        playheadLeft: playheadRect ? Number(playheadRect.left.toFixed(2)) : null,
        motionX: Number.isFinite(motionX) ? Number(motionX.toFixed(2)) : 0,
        scrollLeft: vp ? Number(vp.scrollLeft.toFixed(2)) : null,
        activeCount: activeNotes.length,
        minActiveDistPx,
        sliderPct: sliderPct !== null ? Number(sliderPct.toFixed(2)) : null,
        fillPct: fillPct !== null ? Number(fillPct.toFixed(2)) : null,
        thumbTransformPct: thumbTransformPct !== null ? Number(thumbTransformPct.toFixed(2)) : null,
        thumbScreenPct: thumbScreenPct !== null ? Number(thumbScreenPct.toFixed(2)) : null,
      };
    })()`,
    false,
  );
}

async function samplePausedIdle(cdp, label, settleWaitMs = 2300, sampleMs = 850) {
  await ensurePaused(cdp);
  await sleep(settleWaitMs);
  await cdp.evaluate(`window.__PIANOVIS_E2E_PROBE__.resetCounters()`, false);
  await sleep(sampleMs);
  return cdp.evaluate(
    `(() => {
      const c = window.__PIANOVIS_E2E_PROBE__.readCounters();
      const anims = window.__PIANOVIS_E2E_PROBE__.inspectHiddenAnimations();
      const audioContexts = window.__PIANOVIS_E2E_PROBE__.getAudioContexts();
      return {
        label: ${JSON.stringify(label)},
        rafPerSec: c.rafPerSec,
        webglFramesPerSec: c.webglFramesPerSec,
        rafCalls: c.rafCalls,
        webglFrames: c.webglFrames,
        hiddenRunningAnimations: anims.hiddenRunning,
        totalRunningAnimations: anims.totalRunning,
        loadingDots: anims.loadingDots,
        audioContexts,
      };
    })()`,
    false,
  );
}

async function setReactInputValue(cdp, selector, value) {
  const ok = await cdp.evaluate(
    `(() => {
      const input = document.querySelector(${JSON.stringify(selector)});
      if (!input) return false;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(input, ${JSON.stringify(value)});
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`,
    false,
  );
  if (!ok) {
    throw new Error(`Input element not found: ${selector}`);
  }
}

async function waitForLivePlayer(cdp) {
  await cdp.waitFor(
    `() => {
      if (!/^\\/song\\/[^/]+/.test(window.location.pathname)) return null;
      const canvas = document.querySelector(${JSON.stringify(STAGE_3D_CANVAS_SELECTOR)});
      if (!canvas || canvas.width <= 0 || canvas.height <= 0) return null;
      const cRect = canvas.getBoundingClientRect();
      if (cRect.width < 200 || cRect.height < 150) return null;
      const playBtn = document.querySelector('.btn-play');
      const slider = document.querySelector('[role="slider"]');
      if (!playBtn || !slider) return null;
      const sRect = slider.getBoundingClientRect();
      if (sRect.width <= 0 || sRect.height <= 0) return null;
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (!gl) return null;
      return {
        pathname: window.location.pathname,
        canvasWidth: canvas.width,
        canvasHeight: canvas.height,
        webglVersion: gl.getParameter(gl.VERSION),
      };
    }`,
    WAIT_TIMEOUT_MS,
    150,
  );
  return cdp.evaluate(
    `(() => {
      const canvas = document.querySelector(${JSON.stringify(STAGE_3D_CANVAS_SELECTOR)});
      return {
        pathname: window.location.pathname,
        canvasWidth: canvas ? canvas.width : 0,
        canvasHeight: canvas ? canvas.height : 0,
      };
    })()`,
    false,
  );
}

async function verifyLivePlaybackMotion(
  cdp,
  {
    instrument,
    ribbonSelector = null,
    minPlayMs = 1300,
    maxPlayMs = 6500,
    minWebglFrames = 15,
    minStageDiff = 0.01,
    minRibbonDiff = 0.008,
    saveShotsDir = null,
    skipInitialAutoplayWait = false,
    captureScale = 0.5,
  },
) {
  if (!skipInitialAutoplayWait) await sleep(520);
  await seekSliderRatio(cdp, 0.05);
  await sleep(80);
  const playing = await ensurePlaying(cdp);
  if (!playing) {
    throw new Error(`${instrument}: failed to enter playing state`);
  }
  await waitFrames(cdp, 2);
  await cdp.evaluate(`window.__PIANOVIS_E2E_PROBE__.resetCounters()`, false);

  const shotA = await captureElementPng(
    cdp,
    STAGE_3D_CANVAS_SELECTOR,
    saveShotsDir ? path.join(saveShotsDir, `${instrument}_stage_a.png`) : null,
    captureScale,
  );
  const ribbonA = ribbonSelector
    ? await captureElementPng(
        cdp,
        ribbonSelector,
        saveShotsDir ? path.join(saveShotsDir, `${instrument}_ribbon_a.png`) : null,
        captureScale,
      )
    : null;

  const tStart = Date.now();
  await sleep(minPlayMs);
  let counters = await cdp.evaluate(`window.__PIANOVIS_E2E_PROBE__.readCounters()`, false);
  while (counters.webglFrames < minWebglFrames && Date.now() - tStart < maxPlayMs) {
    await sleep(180);
    counters = await cdp.evaluate(`window.__PIANOVIS_E2E_PROBE__.readCounters()`, false);
  }

  const shotB = await captureElementPng(
    cdp,
    STAGE_3D_CANVAS_SELECTOR,
    saveShotsDir ? path.join(saveShotsDir, `${instrument}_stage_b.png`) : null,
    captureScale,
  );
  const ribbonB = ribbonSelector
    ? await captureElementPng(
        cdp,
        ribbonSelector,
        saveShotsDir ? path.join(saveShotsDir, `${instrument}_ribbon_b.png`) : null,
        captureScale,
      )
    : null;

  const stageDiff = computePixelDiffStats(shotA.img, shotB.img, null, 12);
  const ribbonDiff =
    ribbonA && ribbonB ? computePixelDiffStats(ribbonA.img, ribbonB.img, null, 12) : null;

  const errs = [];
  if (counters.webglFrames < minWebglFrames) {
    errs.push(`webglFrames=${counters.webglFrames} < ${minWebglFrames}`);
  }
  if (stageDiff.diffRatio <= minStageDiff) {
    errs.push(
      `3D canvas pixelDiff=${(stageDiff.diffRatio * 100).toFixed(2)}% <= ${(minStageDiff * 100).toFixed(1)}%`,
    );
  }
  if (ribbonDiff && ribbonDiff.diffRatio <= minRibbonDiff) {
    errs.push(
      `ribbon canvas pixelDiff=${(ribbonDiff.diffRatio * 100).toFixed(2)}% <= ${(minRibbonDiff * 100).toFixed(1)}%`,
    );
  }
  if (errs.length > 0) {
    throw new Error(`${instrument} live playback motion failed: ${errs.join('; ')}`);
  }

  return {
    webglFrames: counters.webglFrames,
    stageDiffPct: Number((stageDiff.diffRatio * 100).toFixed(2)),
    ribbonDiffPct: ribbonDiff ? Number((ribbonDiff.diffRatio * 100).toFixed(2)) : null,
  };
}

async function runWholeSiteChecks(opts) {
  const { distDir, strictIdle, saveShotsDir, workers, swiftshader, width, height } = opts;
  const viewport = { width, height };
  const idleSettleMs = strictIdle ? 2300 : 400;
  const idleSampleMs = strictIdle ? 850 : 300;
  const selectedLanes = opts.lanes ? new Set(opts.lanes) : null;
  const wantLane = (name) => !selectedLanes || selectedLanes.has(name);
  if (saveShotsDir) {
    assertOutsideRepo(saveShotsDir);
    fs.mkdirSync(saveShotsDir, { recursive: true });
  }

  const chromeBin = findChromeBinary();
  const { server, baseUrl, setStallSalamander, releaseStalledResponses } =
    await startDistServer(distDir);
  let sharedBrowser = null;
  const results = [];
  const idleReports = [];

  try {
    // Under hardware GPU (macOS Metal), share ONE Chrome process with isolated visible windows
    // (zero extra startup overhead, 60 FPS across all windows).
    // Under CPU SwiftShader (Linux CI), spawn one Chrome process per worker so SwiftShader
    // GPU processes do not serialize on a single thread.
    if (!swiftshader) {
      sharedBrowser = await launchChromeBrowser(chromeBin, false, viewport);
    }

    async function withWorkerChrome(workerFn) {
      const { cdp, closePage } = sharedBrowser
        ? await sharedBrowser.createIsolatedPage()
        : await launchChromePage(chromeBin, true, viewport);
      const consoleErrors = [];
      const uncaughtErrors = [];
      const networkErrors = [];
      const requestedUrls = [];
      const requestUrlById = new Map();
      let allowExpectedHttp404 = null;

      const offConsole = cdp.on('Runtime.consoleAPICalled', (params) => {
        if (params.type === 'error') {
          const text = (params.args || [])
            .map((a) => a.value ?? a.description ?? JSON.stringify(a))
            .join(' ');
          consoleErrors.push(text);
        }
      });
      const offException = cdp.on('Runtime.exceptionThrown', (params) => {
        const desc =
          params.exceptionDetails?.exception?.description ||
          params.exceptionDetails?.text ||
          'Uncaught exception';
        uncaughtErrors.push(desc);
      });
      const offNetReq = cdp.on('Network.requestWillBeSent', (params) => {
        if (params.request?.url) {
          requestedUrls.push(params.request.url);
          if (params.requestId) requestUrlById.set(params.requestId, params.request.url);
        }
      });
      const offNetFail = cdp.on('Network.loadingFailed', (params) => {
        if (params.canceled) return;
        const reqUrl = params.requestId ? requestUrlById.get(params.requestId) : '';
        const suffix = reqUrl ? ` ${reqUrl}` : '';
        networkErrors.push(`loadingFailed: ${params.type || ''} ${params.errorText || ''}${suffix}`);
      });
      const offNetResp = cdp.on('Network.responseReceived', (params) => {
        const status = params.response?.status ?? 0;
        const url = params.response?.url ?? '';
        if (status < 400) return;
        if (url.endsWith('/favicon.ico')) return;
        if (status === 404 && allowExpectedHttp404 && allowExpectedHttp404(url)) return;
        networkErrors.push(`HTTP ${status}: ${url}`);
      });

      async function runStep(id, route, fn, options = {}) {
        const startMs = Date.now();
        const consoleStart = consoleErrors.length;
        const uncaughtStart = uncaughtErrors.length;
        const netStart = networkErrors.length;
        const reqStart = requestedUrls.length;
        allowExpectedHttp404 = options.allowExpectedHttp404 ?? null;

        const errors = [];
        let detail = '';
        try {
          detail = (await fn({ reqStart })) || '';
        } catch (err) {
          errors.push(err instanceof Error ? err.message : String(err));
        } finally {
          allowExpectedHttp404 = null;
        }

        const newConsole = consoleErrors.slice(consoleStart);
        const newUncaught = uncaughtErrors.slice(uncaughtStart);
        const newNet = networkErrors.slice(netStart);
        for (const msg of newConsole) errors.push(`console.error: ${msg}`);
        for (const msg of newUncaught) errors.push(`uncaught: ${msg}`);
        for (const msg of newNet) errors.push(`network: ${msg}`);

        const elapsedMs = Date.now() - startMs;
        const passed = errors.length === 0;
        results.push({ id, route, passed, elapsedMs, detail, errors });
        const statusLabel = passed ? 'PASS' : 'FAIL';
        const suffix = detail ? ` (${detail})` : '';
        console.log(`[${statusLabel}] ${id} ${route} - ${elapsedMs}ms${suffix}`);
        for (const err of errors) {
          console.error(`       ERROR: ${err}`);
        }
      }

      try {
        await workerFn({ cdp, runStep, requestedUrls });
      } finally {
        offConsole();
        offException();
        offNetReq();
        offNetFail();
        offNetResp();
        await closePage();
      }
    }

    async function runInstrumentLane(id, catalogPath, minCards, ribbonSelector, cdp, runStep) {
      await runStep(id, catalogPath, async () => {
        await cdp.send('Page.navigate', { url: `${baseUrl}${catalogPath}` });
        const cardCount = await cdp.waitFor(
          `() => {
            if (window.location.pathname.replace(/\\/+$/, '') !== ${JSON.stringify(catalogPath)}) return null;
            const count = document.querySelectorAll('.song-card').length;
            return count >= ${minCards} ? count : null;
          }`,
          WAIT_TIMEOUT_MS,
          120,
        );

        await sleep(60);
        await clickElementCenter(cdp, `document.querySelector('.song-card')`);
        const player = await waitForLivePlayer(cdp);
        if (ribbonSelector) {
          await cdp.waitFor(
            `() => {
              const c = document.querySelector(${JSON.stringify(ribbonSelector)});
              return c && c.width > 0 && c.height > 0 ? true : null;
            }`,
            WAIT_TIMEOUT_MS,
            120,
          );
        }

        const motion = await verifyLivePlaybackMotion(cdp, {
          instrument: id,
          ribbonSelector,
          minPlayMs: swiftshader ? 800 : 1300,
          minWebglFrames: swiftshader ? 5 : 15,
          saveShotsDir,
        });

        const idle = await samplePausedIdle(cdp, id, idleSettleMs, idleSampleMs);
        idleReports.push(idle);

        return (
          `cards=${cardCount}, song=${player.pathname}, canvas=${player.canvasWidth}x${player.canvasHeight}, ` +
          `frames=${motion.webglFrames}, stageDiff=${motion.stageDiffPct}%` +
          (motion.ribbonDiffPct !== null ? `, ribbonDiff=${motion.ribbonDiffPct}%` : '')
        );
      });
    }

    // 4 balanced concurrent lanes; each worker reuses its own dedicated Chrome/SwiftShader process
    const allLaneDefs = [
      // Lane 1: Piano Home + Sheet live playback + 3D Hands anti-spoof + Waterfall playback/idle + Panels
      {
        enabled: wantLane('piano'),
        run: async (ctx) => {
        const { cdp, runStep, requestedUrls } = ctx;
          // 1. Piano Home `/` + first-screen isolation + search filtering
          await runStep('piano-home', '/', async ({ reqStart }) => {
            await cdp.send('Page.navigate', { url: `${baseUrl}/` });
            const initial = await cdp.waitFor(
              `() => {
                if (window.location.pathname !== '/') return null;
                const cards = document.querySelectorAll('.song-card').length;
                if (cards < 10) return null;
                const canvases = Array.from(document.querySelectorAll('.song-preview-wrap canvas'));
                const painted = canvases.some((c) => c.width > 0 && c.height > 0);
                if (!painted) return null;
                return { cards, canvasCount: canvases.length };
              }`,
              WAIT_TIMEOUT_MS,
              100,
            );

            await sleep(160);
            const homeRequests = requestedUrls.slice(reqStart);
            const leaked = homeRequests.filter((url) =>
              FORBIDDEN_HOME_URL_SUBSTRINGS.some((token) => url.includes(token)),
            );
            if (leaked.length > 0) {
              throw new Error(
                `First-screen isolation violated on /: unexpected requests=${JSON.stringify(leaked)}`,
              );
            }

            const searchQuery = 'twinkle';
            await setReactInputValue(cdp, '.search-input', searchQuery);
            const filteredCount = await cdp.waitFor(
              `() => {
                const count = document.querySelectorAll('.song-card').length;
                return count >= 1 && count < ${initial.cards} ? count : null;
              }`,
              WAIT_TIMEOUT_MS,
              80,
            );

            const clickInfo = await clickElementCenter(cdp, `document.querySelector('.search-clear')`);
            try {
              await cdp.waitFor(
                `() => {
                  const input = document.querySelector('.search-input');
                  const count = document.querySelectorAll('.song-card').length;
                  return !!input && input.value === '' && count === ${initial.cards};
                }`,
                WAIT_TIMEOUT_MS,
                80,
              );
            } catch (err) {
              const msg = err instanceof Error ? err.message : String(err);
              throw new Error(`${msg} | clickInfo=${JSON.stringify(clickInfo)}`);
            }

            await sleep(80);
            const totalHomeRequests = requestedUrls.slice(reqStart);
            const leakedAfterSearch = totalHomeRequests.filter((url) =>
              FORBIDDEN_HOME_URL_SUBSTRINGS.some((token) => url.includes(token)),
            );
            if (leakedAfterSearch.length > 0) {
              throw new Error(
                `First-screen isolation violated after search on /: ${JSON.stringify(leakedAfterSearch)}`,
              );
            }

            return `cards=${initial.cards}, previewCanvases=${initial.canvasCount}, search("${searchQuery}")=${filteredCount}, requests=${totalHomeRequests.length}`;
          });

          // 2. Sheet Music live playback & seek gate on /song/k-ge-zhi-wang
          await runStep('piano-sheet-live-playback', '/song/k-ge-zhi-wang', async () => {
            await cdp.send('Page.navigate', { url: `${baseUrl}/song/k-ge-zhi-wang` });
            await waitForLivePlayer(cdp);
            await cdp.waitFor(
              `() => {
                const a = typeof window.__PIANOVIS_AUDIT__ === 'function' ? window.__PIANOVIS_AUDIT__() : null;
                return !!(a && a.kinematics && Array.isArray(a.kinematics.tips) && a.kinematics.tips.length >= 10);
              }`,
              WAIT_TIMEOUT_MS,
              120,
            );
            await sleep(520);

            // Switch to Sheet Music mode
            await clickElementCenter(cdp, `document.querySelectorAll('.mode-toggle button[role="tab"]')[1]`);
            await cdp.waitFor(
              `() => {
                const tabs = document.querySelectorAll('.mode-toggle button[role="tab"]');
                if (!tabs[1] || tabs[1].getAttribute('aria-selected') !== 'true') return null;
                const ph = document.querySelector('.sheet-playhead');
                const track = document.querySelector('.stage-sheet-pane .sheet-track');
                if (!ph || !track) return null;
                return track.querySelectorAll('.sheet-note-seg').length > 10 || track.querySelectorAll('.sheet-canvas-tile').length > 0 ? true : null;
              }`,
              WAIT_TIMEOUT_MS,
              100,
            );

            // Seek to 3% and start real live playback (~1.5s, extending only if <15 WebGL frames)
            await seekSliderRatio(cdp, 0.03);
            await sleep(80);
            const started = await ensurePlaying(cdp);
            if (!started) {
              throw new Error('Failed to start live playback in Sheet Music mode');
            }
            await waitFrames(cdp, 2);
            await cdp.evaluate(`window.__PIANOVIS_E2E_PROBE__.resetCounters()`, false);

            const samples = [];
            const playStartMs = Date.now();
            for (let i = 0; i < 5; i++) {
              const s = await readSheetAndControlBarState(cdp);
              samples.push(s);
              if (i < 4) await sleep(360);
            }
            const minSheetFrames = swiftshader ? 6 : 15;
            let playCounters = await cdp.evaluate(`window.__PIANOVIS_E2E_PROBE__.readCounters()`, false);
            while (playCounters.webglFrames < minSheetFrames && Date.now() - playStartMs < 7000) {
              await sleep(180);
              playCounters = await cdp.evaluate(`window.__PIANOVIS_E2E_PROBE__.readCounters()`, false);
            }

            const first = samples[0];
            const last = samples[samples.length - 1];
            const errs = [];

            if (first.transformX === null || last.transformX === null) {
              errs.push('sheet-playhead transformX unreadable');
            } else {
              const playDeltaTransform = last.transformX - first.transformX;
              if (playDeltaTransform <= 20) {
                errs.push(
                  `sheet-playhead frozen during live playback (transformX ${first.transformX} -> ${last.transformX}, delta=${playDeltaTransform.toFixed(1)}px)`,
                );
              }
              let regressions = 0;
              for (let i = 1; i < samples.length; i++) {
                if (samples[i].transformX + 0.5 < samples[i - 1].transformX) {
                  regressions++;
                }
              }
              if (regressions > 0) {
                errs.push(
                  `sheet-playhead transformX was non-monotonic during playback: ${samples.map((s) => s.transformX).join(' -> ')}`,
                );
              }
              const docPosFirst = (first.playheadLeft ?? 0) + (first.scrollLeft ?? 0) - (first.motionX ?? 0);
              const docPosLast = (last.playheadLeft ?? 0) + (last.scrollLeft ?? 0) - (last.motionX ?? 0);
              if (docPosLast - docPosFirst <= 20) {
                errs.push(
                  `sheet-playhead screen position did not advance (left+scroll-motion ${docPosFirst.toFixed(1)} -> ${docPosLast.toFixed(1)})`,
                );
              }
            }

            const activeSamples = samples.filter((s) => s.activeCount > 0);
            if (activeSamples.length === 0) {
              errs.push('no .sheet-note-seg.is-active elements observed during live playback');
            } else {
              const alignedCount = activeSamples.filter(
                (s) => s.minActiveDistPx !== null && s.minActiveDistPx <= 75,
              ).length;
              if (alignedCount === 0) {
                errs.push(
                  `playhead misaligned from active notes during playback (dists=${activeSamples.map((s) => s.minActiveDistPx).join(',')})`,
                );
              }
            }

            if (playCounters.webglFrames < minSheetFrames) {
              errs.push(`sheet playback webglFrames=${playCounters.webglFrames} < ${minSheetFrames}`);
            }

            if (last.sliderPct === null || last.fillPct === null || last.thumbScreenPct === null) {
              errs.push(`ControlBar progress elements unreadable: ${JSON.stringify(last)}`);
            } else {
              if (last.fillPct - (first.fillPct ?? 0) <= 0.1) {
                errs.push(
                  `ControlBar played waveform did not advance during playback (${first.fillPct}% -> ${last.fillPct}%)`,
                );
              }
              if (Math.abs(last.fillPct - last.sliderPct) >= 3) {
                errs.push(
                  `ControlBar fillPct (${last.fillPct}%) diverged from sliderPct (${last.sliderPct}%) >= 3%`,
                );
              }
              if (Math.abs(last.thumbScreenPct - last.sliderPct) >= 3) {
                errs.push(
                  `ControlBar thumbScreenPct (${last.thumbScreenPct}%) diverged from sliderPct (${last.sliderPct}%) >= 3%`,
                );
              }
            }

            // Seek jump to 18% and verify playhead, scrollLeft, active note alignment, and ControlBar
            const preSeek = last;
            await seekSliderRatio(cdp, 0.18);
            await sleep(220);
            await waitFrames(cdp, 5);
            let postSeek = await readSheetAndControlBarState(cdp);
            if (postSeek.activeCount <= 0) {
              const seekDeadline = Date.now() + 1200;
              while (postSeek.activeCount <= 0 && Date.now() < seekDeadline) {
                await sleep(100);
                postSeek = await readSheetAndControlBarState(cdp);
              }
            }

            if (preSeek.transformX !== null && postSeek.transformX !== null) {
              const totalTransformDelta = postSeek.transformX - first.transformX;
              const jumpDelta = postSeek.transformX - preSeek.transformX;
              if (totalTransformDelta <= 80 || jumpDelta <= 80) {
                errs.push(
                  `sheet-playhead did not advance > 80px on 3%->18% seek (first=${first.transformX}, preSeek=${preSeek.transformX}, postSeek=${postSeek.transformX})`,
                );
              }
            }
            if (
              first.scrollLeft !== null &&
              postSeek.scrollLeft !== null &&
              postSeek.scrollLeft <= first.scrollLeft + 40
            ) {
              errs.push(
                `sheet-scroll-viewport.scrollLeft did not follow seek (${first.scrollLeft} -> ${postSeek.scrollLeft})`,
              );
            }
            if (postSeek.activeCount <= 0) {
              errs.push('no .sheet-note-seg.is-active highlighted after seeking to 18%');
            } else if (postSeek.minActiveDistPx === null || postSeek.minActiveDistPx > 75) {
              errs.push(
                `sheet-playhead misaligned with active notes after seek to 18% (minActiveDistPx=${postSeek.minActiveDistPx})`,
              );
            }
            if (postSeek.fillPct !== null && postSeek.thumbScreenPct !== null && postSeek.sliderPct !== null) {
              if (Math.abs(postSeek.fillPct - postSeek.sliderPct) >= 3) {
                errs.push(
                  `ControlBar fillPct (${postSeek.fillPct}%) diverged from sliderPct (${postSeek.sliderPct}%) after seek`,
                );
              }
              if (Math.abs(postSeek.thumbScreenPct - postSeek.sliderPct) >= 3) {
                errs.push(
                  `ControlBar thumbScreenPct (${postSeek.thumbScreenPct}%) diverged from sliderPct (${postSeek.sliderPct}%) after seek`,
                );
              }
              if (postSeek.fillPct < 14 || postSeek.fillPct > 35) {
                errs.push(
                  `ControlBar fillPct (${postSeek.fillPct}%) outside expected post-18%-seek range [14%, 35%]`,
                );
              }
            }

            if (errs.length > 0) {
              throw new Error(errs.join(' | '));
            }

            return (
              `playheadX=${first.transformX}->${last.transformX}->${postSeek.transformX}px, ` +
              `scrollLeft=${first.scrollLeft}->${postSeek.scrollLeft}, ` +
              `activeNotes=${postSeek.activeCount}(dist=${postSeek.minActiveDistPx}px), ` +
              `barFill=${first.fillPct}%->${postSeek.fillPct}%, thumb=${postSeek.thumbScreenPct}%, ` +
              `frames=${playCounters.webglFrames}`
            );
          });

          // 3. 3D Piano two-hand anti-spoofing double gate (reuses already-loaded Sheet Music page!)
          await runStep('piano-hands-gpu-pixel-anti-spoof', '/song/k-ge-zhi-wang', async () => {
            const inSheet = await cdp.evaluate(
              `(() => {
                const tabs = document.querySelectorAll('.mode-toggle button[role="tab"]');
                return window.location.pathname === '/song/k-ge-zhi-wang' &&
                  Boolean(tabs[1] && tabs[1].getAttribute('aria-selected') === 'true');
              })()`,
              false,
            );
            if (!inSheet) {
              await cdp.send('Page.navigate', { url: `${baseUrl}/song/k-ge-zhi-wang` });
              await waitForLivePlayer(cdp);
              await sleep(520);
              await clickElementCenter(cdp, `document.querySelectorAll('.mode-toggle button[role="tab"]')[1]`);
              await sleep(150);
            }

            await ensurePaused(cdp);

            // Beat A = 18% (~beat 46.1: LH D2 [38] far left, RH D4 [62])
            await seekSliderRatio(cdp, 0.18);
            await ensurePaused(cdp);
            await sleep(80);
            await waitPianoHandsSettled(cdp, 48);

            const snapA = await cdp.evaluate(
              `(() => ({
                audit: typeof window.__PIANOVIS_AUDIT__ === 'function' ? window.__PIANOVIS_AUDIT__() : null,
                boneTex: window.__PIANOVIS_E2E_PROBE__.snapshotBoneTextures(),
              }))()`,
              false,
            );
            const shotA = await captureElementPng(
              cdp,
              STAGE_3D_CANVAS_SELECTOR,
              saveShotsDir ? path.join(saveShotsDir, 'piano_sheet_hands_18pct.png') : null,
            );

            // Beat B = 42% (~beat 107.5: LH B3 [59] +21st right, RH D5 [74] +12st right)
            await seekSliderRatio(cdp, 0.42);
            await ensurePaused(cdp);
            await sleep(80);
            await waitPianoHandsSettled(cdp, 48);

            const snapB = await cdp.evaluate(
              `(() => ({
                audit: typeof window.__PIANOVIS_AUDIT__ === 'function' ? window.__PIANOVIS_AUDIT__() : null,
                boneTex: window.__PIANOVIS_E2E_PROBE__.snapshotBoneTextures(),
              }))()`,
              false,
            );
            const shotB = await captureElementPng(
              cdp,
              STAGE_3D_CANVAS_SELECTOR,
              saveShotsDir ? path.join(saveShotsDir, 'piano_sheet_hands_42pct.png') : null,
            );

            const errs = [];
            const kinA = snapA?.audit?.kinematics;
            const kinB = snapB?.audit?.kinematics;
            if (!kinA || !kinB) {
              throw new Error('window.__PIANOVIS_AUDIT__().kinematics unavailable');
            }

            const dLeftX = kinB.leftPalm[0] - kinA.leftPalm[0];
            const dRightX = kinB.rightPalm[0] - kinA.rightPalm[0];
            const combinedPalmShiftX = (dLeftX + dRightX) * 0.5;
            if (Math.abs(dLeftX) < 1.0 || Math.abs(dRightX) < 0.5 || Math.sign(dLeftX) !== Math.sign(dRightX)) {
              errs.push(
                `unexpected test song CPU palm shift (dLeftX=${dLeftX.toFixed(3)}, dRightX=${dRightX.toFixed(3)})`,
              );
            }

            // Gate A: WebGL2 Float32 boneTexture uploads intercepted at GPU API boundary
            const boneDelta = computeBoneTextureMaxDelta(snapA.boneTex, snapB.boneTex);
            if (snapA.boneTex.count < 2 || snapB.boneTex.count < 2) {
              errs.push(
                `expected >= 2 Float32 GPU boneTextures, captured A=${snapA.boneTex.count} B=${snapB.boneTex.count}`,
              );
            } else if (
              boneDelta.maxRigidPalmDelta <= 0.3 ||
              boneDelta.minRigidPalmDelta <= 0.15 ||
              boneDelta.changedTextures < 2
            ) {
              errs.push(
                `WebGL2 GPU boneTexture rigid palm matrices FROZEN across register jump (rigidPalmDelta=[${boneDelta.perTextureRigidDeltas.map((v) => v.toFixed(4)).join(',')}], maxBoneDelta=${boneDelta.maxTranslationDelta.toFixed(4)}, changedTextures=${boneDelta.changedTextures}/${boneDelta.matchedTextures}, cpuLeftDx=${dLeftX.toFixed(3)}, cpuRightDx=${dRightX.toFixed(3)})`,
              );
            }

            // Gate B: window.__PIANOVIS_AUDIT__().gpuMatrices truth vs CPU kinematics
            const gpuA = snapA.audit.gpuMatrices;
            const gpuB = snapB.audit.gpuMatrices;
            let maxGpuPalmErr = 0;
            let maxGpuBoneMatErr = 0;
            if (!gpuA || !gpuB) {
              errs.push('window.__PIANOVIS_AUDIT__().gpuMatrices probe missing');
            } else {
              for (const [tag, g, k] of [
                ['18%', gpuA, kinA],
                ['42%', gpuB, kinB],
              ]) {
                for (const hand of ['left', 'right']) {
                  const gh = g[hand];
                  const cpuPalm = hand === 'left' ? k.leftPalm : k.rightPalm;
                  if (!gh || !gh.loaded) {
                    errs.push(`gpuMatrices.${hand} not loaded at ${tag}`);
                    continue;
                  }
                  const palmErr = vec3Dist(gh.palmMatrixWorldPos, cpuPalm);
                  maxGpuPalmErr = Math.max(maxGpuPalmErr, palmErr);
                  if (palmErr >= 1e-3) {
                    errs.push(
                      `gpuMatrices.${hand}.palmMatrixWorldPos vs CPU ${hand}Palm mismatch at ${tag}: err=${palmErr.toFixed(5)} (>=1e-3)`,
                    );
                  }
                  if (!gh.boneMatrixPalmPos) {
                    errs.push(`gpuMatrices.${hand}.boneMatrixPalmPos unavailable at ${tag}`);
                  } else {
                    const bmErr = vec3Dist(gh.boneMatrixPalmPos, cpuPalm);
                    maxGpuBoneMatErr = Math.max(maxGpuBoneMatErr, bmErr);
                    if (bmErr >= 1e-3) {
                      errs.push(
                        `gpuMatrices.${hand}.boneMatrixPalmPos vs CPU ${hand}Palm mismatch at ${tag}: err=${bmErr.toFixed(5)} (>=1e-3)`,
                      );
                    }
                  }
                }
              }
              if (gpuA.left.boneMatricesChecksum === gpuB.left.boneMatricesChecksum) {
                errs.push(`left boneMatricesChecksum unchanged (${gpuA.left.boneMatricesChecksum})`);
              }
              if (gpuA.right.boneMatricesChecksum === gpuB.right.boneMatricesChecksum) {
                errs.push(`right boneMatricesChecksum unchanged (${gpuA.right.boneMatricesChecksum})`);
              }
            }

            // Gate C: Rendered PNG pixel diff (> 4%) + hand highlight X centroid shift (> 15px, same direction)
            const handBodyRoi = { x0: 0.04, y0: 0.80, x1: 0.94, y1: 0.96 };
            const handDiff = computePixelDiffStats(shotA.img, shotB.img, handBodyRoi, 14);
            const centA = computeHandHighlightCentroid(shotA.img, handBodyRoi);
            const centB = computeHandHighlightCentroid(shotB.img, handBodyRoi);
            const centroidShiftX = centB.centroidX - centA.centroidX;

            if (handDiff.diffRatio <= 0.04) {
              errs.push(
                `3D hand ROI rendered pixels FROZEN (diffRatio=${(handDiff.diffRatio * 100).toFixed(2)}% <= 4.0%, changed=${handDiff.changedPixels}/${handDiff.totalPixels})`,
              );
            }
            if (centA.highlightedPixels < 50 || centB.highlightedPixels < 50) {
              errs.push(
                `insufficient highlighted 3D hand pixels detected in hand ROI (A=${centA.highlightedPixels}, B=${centB.highlightedPixels})`,
              );
            } else {
              const expectedDir = Math.sign(combinedPalmShiftX);
              if (
                Math.abs(centroidShiftX) <= 15 ||
                (expectedDir !== 0 && Math.sign(centroidShiftX) !== expectedDir)
              ) {
                errs.push(
                  `3D hand highlight X centroid shift invalid (shiftX=${centroidShiftX.toFixed(1)}px, A=${centA.centroidX.toFixed(1)}px, B=${centB.centroidX.toFixed(1)}px, expectedDir=${expectedDir > 0 ? '+right' : '-left'}, need >15px same direction)`,
                );
              }
            }

            if (errs.length > 0) {
              throw new Error(errs.join(' | '));
            }

            return (
              `rigidPalmBoneDelta=[${boneDelta.perTextureRigidDeltas.map((v) => v.toFixed(3)).join(',')}], ` +
              `gpuPalmErr=${maxGpuPalmErr.toFixed(5)}, boneMatErr=${maxGpuBoneMatErr.toFixed(5)}, ` +
              `handPixelDiff=${(handDiff.diffRatio * 100).toFixed(2)}%, ` +
              `centroidShiftX=${centroidShiftX >= 0 ? '+' : ''}${centroidShiftX.toFixed(1)}px`
            );
          });

          // 4a. Piano Waterfall live playback motion + paused idle probe (reuses same page!)
          await runStep('piano-waterfall-live', '/song/k-ge-zhi-wang', async () => {
            await clickElementCenter(cdp, `document.querySelectorAll('.mode-toggle button[role="tab"]')[0]`);
            await sleep(120);
            const motion = await verifyLivePlaybackMotion(cdp, {
              instrument: 'piano-waterfall',
              ribbonSelector: null,
              minPlayMs: swiftshader ? 800 : 1300,
              minWebglFrames: swiftshader ? 5 : 15,
              saveShotsDir,
              skipInitialAutoplayWait: true,
            });
            const idle = await samplePausedIdle(cdp, 'piano-paused', idleSettleMs, idleSampleMs);
            idleReports.push(idle);
            return `frames=${motion.webglFrames}, stageDiff=${motion.stageDiffPct}%`;
          });

          // 6. Piano player UI panels (reuses loaded piano player without cold nav!)
          await runStep('piano-panels', '/song/k-ge-zhi-wang', async () => {
            const player = await waitForLivePlayer(cdp);
            await ensurePaused(cdp);

            await clickElementCenter(cdp, `document.querySelector('.hud-right > .btn-icon:last-child')`);
            const settingsInfo = await cdp.waitFor(
              `() => {
                const drawer = document.querySelector('.settings-drawer:not(.song-info-drawer).open');
                if (!drawer) return null;
                const r = drawer.getBoundingClientRect();
                const bodyText = (drawer.querySelector('.drawer-body')?.innerText || '').trim();
                if (r.width <= 0 || r.height <= 0 || r.right > window.innerWidth + 1 || bodyText.length < 20) return null;
                return { width: Math.round(r.width), bodyLen: bodyText.length };
              }`,
              WAIT_TIMEOUT_MS,
              80,
            );
            await clickElementCenter(
              cdp,
              `document.querySelector('.settings-drawer:not(.song-info-drawer).open .drawer-header .btn-icon')`,
            );
            await cdp.waitFor(
              `() => !document.querySelector('.settings-drawer:not(.song-info-drawer).open')`,
              WAIT_TIMEOUT_MS,
              80,
            );

            await clickElementCenter(cdp, `document.querySelectorAll('.mode-toggle button[role="tab"]')[1]`);
            const sheetInfo = await cdp.waitFor(
              `() => {
                const tabs = document.querySelectorAll('.mode-toggle button[role="tab"]');
                if (!tabs[1] || tabs[1].getAttribute('aria-selected') !== 'true') return null;
                const pane = document.querySelector('.stage-sheet-pane');
                const card = pane?.querySelector('.sheet-card');
                if (!pane || !card) return null;
                const svg = pane.querySelector('svg');
                if (!svg) return null;
                const r = svg.getBoundingClientRect();
                const shapes = svg.querySelectorAll('path, line, circle, ellipse, rect, text').length;
                const textLen = (card.innerText || '').trim().length;
                if (r.width <= 0 || r.height <= 0 || shapes < 10 || textLen < 1) return null;
                return { shapes, textLen, width: Math.round(r.width), height: Math.round(r.height) };
              }`,
              WAIT_TIMEOUT_MS,
              100,
            );

            await clickElementCenter(cdp, `document.querySelector('.btn-hud-info')`);
            const infoDrawer = await cdp.waitFor(
              `() => {
                const drawer = document.querySelector('.song-info-drawer.open');
                if (!drawer) return null;
                const r = drawer.getBoundingClientRect();
                const prose = (drawer.querySelector('.info-prose')?.innerText || '').trim();
                if (r.width <= 0 || r.height <= 0 || r.right > window.innerWidth + 1 || prose.length < 10) return null;
                return { width: Math.round(r.width), proseLen: prose.length };
              }`,
              WAIT_TIMEOUT_MS,
              80,
            );
            await clickElementCenter(
              cdp,
              `document.querySelector('.song-info-drawer.open .drawer-header .btn-icon')`,
            );
            await cdp.waitFor(
              `() => !document.querySelector('.song-info-drawer.open')`,
              WAIT_TIMEOUT_MS,
              80,
            );

            return `canvas=${player.canvasWidth}x${player.canvasHeight}, settingsBody=${settingsInfo.bodyLen}ch, sheetShapes=${sheetInfo.shapes}, infoProse=${infoDrawer.proseLen}ch`;
          });
        },
      },

      // Lane 2: Violin catalog + live playback + idle
      {
        enabled: wantLane('violin'),
        run: async ({ cdp, runStep }) => {
          await runInstrumentLane('violin-flow', '/violin', 5, '.violin-sight-ribbon-canvas', cdp, runStep);
        },
      },

      // Lane 3: Guitar catalog + live playback + idle + invalid/unknown route + iOS library check
      {
        enabled: wantLane('guitar') || wantLane('routes'),
        run: async ({ cdp, runStep }) => {
          if (wantLane('guitar')) {
            await runInstrumentLane('guitar-flow', '/guitar', 5, '.guitar-sight-ribbon-canvas', cdp, runStep);
          }
          if (!wantLane('routes')) return;

          await runStep(
            'invalid-song',
            '/song/nonexistent-ci-probe-song',
            async () => {
              await cdp.send('Page.navigate', {
                url: `${baseUrl}/song/nonexistent-ci-probe-song`,
              });
              const state = await cdp.waitFor(
                `() => {
                  const alert = document.querySelector('.catalog-error-banner[role="alert"]');
                  const alertText = (alert?.innerText || '').trim();
                  const bodyLen = (document.body?.innerText || '').trim().length;
                  if (!alert || alertText.length < 5 || bodyLen < 50) return null;
                  return { alertText: alertText.replace(/\\s+/g, ' ').slice(0, 80), bodyLen };
                }`,
                WAIT_TIMEOUT_MS,
                100,
              );
              return `bodyLen=${state.bodyLen}, alert="${state.alertText}"`;
            },
            {
              allowExpectedHttp404: (url) => /nonexistent-ci-probe-song.*\.json(?:$|\?)/.test(url),
            },
          );

          await runStep('unknown-route', '/unknown-route-ci-probe', async () => {
            await cdp.send('Page.navigate', {
              url: `${baseUrl}/unknown-route-ci-probe`,
            });
            const state = await cdp.waitFor(
              `() => {
                const home = document.querySelector('.home-page');
                const cards = document.querySelectorAll('.song-card').length;
                const bodyLen = (document.body?.innerText || '').trim().length;
                if (!home || cards < 10 || bodyLen < 50) return null;
                return { cards, bodyLen };
              }`,
              WAIT_TIMEOUT_MS,
              100,
            );
            return `cards=${state.cards}, bodyLen=${state.bodyLen}`;
          });

          await runStep('ios-library-release', '/library/manifest.json', async () => {
            const manifestResp = await fetch(`${baseUrl}/library/manifest.json`);
            if (manifestResp.status !== 200) {
              throw new Error(`Expected HTTP 200 for /library/manifest.json, got ${manifestResp.status}`);
            }
            const manifestCt = (manifestResp.headers.get('content-type') || '').toLowerCase();
            if (!manifestCt.includes('application/json')) {
              throw new Error(`Expected JSON content-type for /library/manifest.json, got "${manifestCt}"`);
            }
            const manifest = await manifestResp.json();
            if (manifest?.format !== 'pianovis-library-manifest' || manifest?.schemaVersion !== 2) {
              throw new Error(`Unexpected library manifest header: ${JSON.stringify(manifest)}`);
            }
            if (manifest.edition !== 'full' || !(manifest.songCount > 0)) {
              throw new Error(`Unexpected library manifest edition/songCount: ${manifest.edition}/${manifest.songCount}`);
            }
            if (typeof manifest.sha256 !== 'string' || !/^[0-9a-f]{64}$/i.test(manifest.sha256)) {
              throw new Error(`Invalid library manifest sha256: ${manifest.sha256}`);
            }
            if (typeof manifest.url !== 'string' || manifest.url.trim().length === 0) {
              throw new Error('Library manifest url is empty');
            }
            if (manifest.packNameZh === '完整曲库') {
              throw new Error('Library manifest packNameZh must not be "完整曲库"');
            }

            const dbResp = await fetch(`${baseUrl}/library/pianovis-full.sqlite`);
            if (dbResp.status !== 200) {
              throw new Error(`Expected HTTP 200 for /library/pianovis-full.sqlite, got ${dbResp.status}`);
            }
            const dbCt = (dbResp.headers.get('content-type') || '').toLowerCase();
            if (dbCt.includes('text/html')) {
              throw new Error(`/library/pianovis-full.sqlite returned HTML content-type: "${dbCt}"`);
            }
            const dbBuf = Buffer.from(await dbResp.arrayBuffer());
            const sqliteMagic = Buffer.from('SQLite format 3\0', 'ascii');
            if (dbBuf.length < sqliteMagic.length || !dbBuf.subarray(0, 16).equals(sqliteMagic)) {
              const preview = dbBuf.subarray(0, 32).toString('utf8').replace(/\s+/g, ' ');
              throw new Error(`/library/pianovis-full.sqlite missing SQLite format 3 header (got: "${preview}")`);
            }
            if (dbBuf.length !== manifest.byteSize) {
              throw new Error(
                `/library/pianovis-full.sqlite byte length (${dbBuf.length}) !== manifest.byteSize (${manifest.byteSize})`,
              );
            }

            return `songs=${manifest.songCount}, pack="${manifest.packNameZh}", dbBytes=${dbBuf.length}, contentType=${dbCt}`;
          });
        },
      },

      // Lane 4: Drums catalog + live playback + idle
      {
        enabled: wantLane('drums'),
        run: async ({ cdp, runStep }) => {
          await runInstrumentLane('drums-flow', '/drums', 5, '.drum-sight-ribbon-canvas', cdp, runStep);
        },
      },

      // Lane 5: Isolated simulated sample-loading paused probe (dedicated fresh Chrome tab/context)
      {
        enabled: wantLane('loading'),
        run: async () => withWorkerChrome(async ({ cdp, runStep }) => {

          // Simulated Salamander loading paused probe (isolated via per-tab header + BrowserContext)
          await runStep('piano-paused-loading-probe', '/song/k-ge-zhi-wang', async () => {
            await cdp.send('Network.setExtraHTTPHeaders', {
              headers: { 'x-pianovis-stall-salamander': '1' },
            });
            await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
            await cdp.send('Network.setBypassServiceWorker', { bypass: true }).catch(() => {});
            try {
              await cdp.send('Page.navigate', { url: `${baseUrl}/song/k-ge-zhi-wang` });
              await waitForLivePlayer(cdp);
              await sleep(600);
              await clickElementCenter(cdp, `document.querySelector('.hud-right > .btn-icon:last-child')`);
              await cdp.waitFor(
                `() => !!document.querySelector('.settings-drawer:not(.song-info-drawer).open')`,
                WAIT_TIMEOUT_MS,
                80,
              );
              await clickElementCenter(
                cdp,
                `document.querySelector('.settings-drawer:not(.song-info-drawer).open .drawer-header .btn-icon')`,
              );
              await cdp.waitFor(
                `() => !document.querySelector('.settings-drawer:not(.song-info-drawer).open')`,
                WAIT_TIMEOUT_MS,
                80,
              );
              const loadingIdle = await samplePausedIdle(cdp, 'piano-paused-loading', idleSettleMs, idleSampleMs);
              idleReports.push(loadingIdle);
              return `hiddenAnims=${loadingIdle.hiddenRunningAnimations.length}, raf/s=${loadingIdle.rafPerSec}, webgl/s=${loadingIdle.webglFramesPerSec}`;
            } finally {
              await cdp.send('Network.setExtraHTTPHeaders', { headers: {} }).catch(() => {});
              releaseStalledResponses();
              await cdp.send('Network.setBypassServiceWorker', { bypass: false }).catch(() => {});
              await cdp.send('Network.setCacheDisabled', { cacheDisabled: false }).catch(() => {});
            }
          });
        }),
      },
    ];

    const lanes = allLaneDefs.filter((def) => def.enabled).map((def) => def.run);
    // Run up to `workers` concurrent Chrome workers (each worker reuses one Chrome across its lanes)
    const maxConcurrency = Math.max(1, Math.min(workers || 4, lanes.length));
    let nextLaneIdx = 0;
    await Promise.all(
      Array.from({ length: maxConcurrency }, async () => {
        await withWorkerChrome(async (ctx) => {
          while (true) {
            const idx = nextLaneIdx++;
            if (idx >= lanes.length) break;
            await lanes[idx](ctx);
          }
        });
      }),
    );

    // Aggregate Idle & Hidden Animation Audit across all 5 paused scenarios
    const auditStart = Date.now();
    const idleErrors = [];
    console.log('--- Idle & Hidden Animation Diagnostics (paused 2.3s) ---');
    const order = ['piano-paused', 'violin-flow', 'guitar-flow', 'drums-flow', 'piano-paused-loading'];
    idleReports.sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label));
    for (const rep of idleReports) {
      const runningAudio = rep.audioContexts.filter((c) => c.state === 'running');
      const audioDesc =
        rep.audioContexts.length > 0 ? rep.audioContexts.map((c) => c.state).join(',') : 'none';
      const hiddenDesc =
        rep.hiddenRunningAnimations.length > 0
          ? rep.hiddenRunningAnimations
              .map((a) => `${a.selector}[${a.animationName}/${a.reason}]`)
              .join(', ')
          : '0';
      console.log(
        `[IDLE-DIAG] ${rep.label}: raf/s=${rep.rafPerSec}, webgl/s=${rep.webglFramesPerSec}, hiddenAnims=${hiddenDesc}, audioCtx=[${audioDesc}]`,
      );
      if (strictIdle) {
        if (rep.rafPerSec > 0) {
          idleErrors.push(`${rep.label}: rafPerSec=${rep.rafPerSec} !== 0`);
        }
        if (rep.webglFramesPerSec > 0) {
          idleErrors.push(`${rep.label}: webglFramesPerSec=${rep.webglFramesPerSec} !== 0`);
        }
        if (rep.hiddenRunningAnimations.length > 0) {
          idleErrors.push(
            `${rep.label}: hiddenRunningAnimations=${rep.hiddenRunningAnimations.length} (${hiddenDesc})`,
          );
        }
        if (runningAudio.length > 0) {
          idleErrors.push(`${rep.label}: ${runningAudio.length} AudioContext(s) still running`);
        }
      }
    }
    const loadingRep = idleReports.find((r) => r.label === 'piano-paused-loading');
    const idlePassed = idleErrors.length === 0;
    const idleDetail = `strictIdle=${strictIdle}, scenarios=${idleReports.length}, loadingHiddenAnims=${loadingRep ? loadingRep.hiddenRunningAnimations.length : 0}`;
    results.push({
      id: 'idle-and-hidden-anim-audit',
      route: '/song/k-ge-zhi-wang',
      passed: idlePassed,
      elapsedMs: Date.now() - auditStart,
      detail: idleDetail,
      errors: idleErrors,
    });
    console.log(
      `[${idlePassed ? 'PASS' : 'FAIL'}] idle-and-hidden-anim-audit /song/k-ge-zhi-wang - ${Date.now() - auditStart}ms (${idleDetail})`,
    );
    for (const err of idleErrors) {
      console.error(`       ERROR: ${err}`);
    }
  } finally {
    setStallSalamander(false);
    releaseStalledResponses();
    if (sharedBrowser) await sharedBrowser.cleanup();
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }

  return results;
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  const totalStart = Date.now();
  const results = await runWholeSiteChecks(opts);
  const totalMs = Date.now() - totalStart;
  const failed = results.filter((r) => !r.passed);

  console.log('');
  console.log(
    `Whole-site check summary: ${results.length - failed.length}/${results.length} passed in ${totalMs}ms`,
  );
  if (failed.length > 0) {
    console.error(
      `Failed checks: ${failed.map((f) => `${f.id} (${f.route})`).join(', ')}`,
    );
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.stack || err.message : String(err));
  process.exitCode = 1;
});
