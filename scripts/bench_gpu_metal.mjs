#!/usr/bin/env node
/**
 * Real-hardware GPU & Chrome CDP Trace Benchmark for PianoVis (L4).
 *
 * Uses single-query whole-frame EXT_disjoint_timer_query_webgl2 (avoiding
 * per-draw-call RenderPass splitting on Apple Metal TBDR GPUs), Chrome CDP
 * Tracing (SwapBuffers, Paint, RasterTask, BeginImplFrame), and OS process
 * CPU sampling across all four instruments in playing, paused, and simulated
 * sample-loading paused states.
 *
 * Usage:
 *   node scripts/bench_gpu_metal.mjs [options]
 *
 * Options:
 *   --dist <dir>             Path to built dist directory (default: ./dist)
 *   --res <1440p|4k|8.5mp>   Viewport/DPR preset (default: 4k)
 *   --instruments <list>     Comma-separated subset of piano,violin,guitar,drums
 *   --duration <ms>          Measurement window per scenario in ms (default: 1800)
 *   --quick                  Fast profile (~15-20s total, shorter sampling & settle windows)
 *   --json <path>            Write full structured benchmark JSON to <path>
 *   --allow-software         Allow SwiftShader/software GL instead of requiring hardware GPU
 *   --help                   Show this help message
 */

import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const WAIT_TIMEOUT_MS = 45_000;
const CHROME_LAUNCH_TIMEOUT_MS = 20_000;
const STAGE_3D_CANVAS_SELECTOR =
  '.stage-3d-pane canvas:not(.violin-sight-ribbon-canvas):not(.guitar-sight-ribbon-canvas):not(.drum-sight-ribbon-canvas)';

const RES_PRESETS = {
  '1440p': { label: '1440x900@2x', width: 1440, height: 900, dpr: 2 },
  '4k': { label: '4K (1920x1080@2x)', width: 1920, height: 1080, dpr: 2 },
  '8.5mp': { label: '8.5MP (2560x1440@2x)', width: 2560, height: 1440, dpr: 2 },
};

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
 * Single-query whole-frame EXT_disjoint_timer_query_webgl2 + rAF/Draws/Tris/Idle probe.
 * Wraps the entire WebGL render work of each rAF turn in ONE TIME_ELAPSED_EXT query so
 * tile-based GPUs (Apple Metal TBDR) are never forced to split RenderPasses.
 */
const GPU_BENCH_INIT_SCRIPT = `(() => {
  if (window.__PIANOVIS_GPU_BENCH__) return;

  let trackedGl = null;
  let trackedCanvas = null;
  let timerExt = null;
  let gpuRenderer = 'unknown';
  let gpuVendor = 'unknown';
  let antialias = null;

  let rafCalls = 0;
  let webglFrames = 0;
  let startMs = performance.now();

  let inRaf = false;
  let activeQuery = null;
  let frameDraws = 0;
  let frameTris = 0;

  const pendingQueries = [];
  const gpuMsSamples = [];
  const jsRafMsSamples = [];
  const drawsSamples = [];
  const trisSamples = [];
  const audioCtxRefs = [];

  function registerAudioContext(ctx) {
    if (!ctx) return;
    try {
      audioCtxRefs.push(typeof WeakRef === 'function' ? new WeakRef(ctx) : { deref: () => ctx });
    } catch {
      // Ignore
    }
  }

  function wrapAudioCtor(name) {
    const Orig = window[name];
    if (typeof Orig !== 'function' || Orig.__pianovisBenchTracked) return;
    class BenchAudioContext extends Orig {
      constructor(...args) {
        super(...args);
        registerAudioContext(this);
      }
    }
    BenchAudioContext.__pianovisBenchTracked = true;
    try {
      Object.defineProperty(window, name, {
        configurable: true,
        writable: true,
        value: BenchAudioContext,
      });
    } catch {
      window[name] = BenchAudioContext;
    }
  }
  wrapAudioCtor('AudioContext');
  wrapAudioCtor('webkitAudioContext');

  function calcTriangles(mode, count, instanceCount) {
    const inst = typeof instanceCount === 'number' && instanceCount > 0 ? instanceCount : 1;
    if (mode === 4) return Math.floor(count / 3) * inst; // TRIANGLES
    if (mode === 5 || mode === 6) return Math.max(0, count - 2) * inst; // TRIANGLE_STRIP / FAN
    return 0;
  }

  function harvestQueries() {
    if (!trackedGl || !timerExt || pendingQueries.length === 0) return;
    try {
      if (trackedGl.isContextLost()) {
        pendingQueries.length = 0;
        return;
      }
      const disjoint = trackedGl.getParameter(timerExt.GPU_DISJOINT_EXT);
      if (disjoint) {
        for (const q of pendingQueries) {
          try {
            trackedGl.deleteQuery(q);
          } catch {
            // Ignore
          }
        }
        pendingQueries.length = 0;
        return;
      }
      while (pendingQueries.length > 0) {
        const q = pendingQueries[0];
        const available = trackedGl.getQueryParameter(q, trackedGl.QUERY_RESULT_AVAILABLE);
        if (!available) break;
        pendingQueries.shift();
        const ns = trackedGl.getQueryParameter(q, trackedGl.QUERY_RESULT);
        if (typeof ns === 'number' && Number.isFinite(ns) && ns >= 0) {
          gpuMsSamples.push(ns / 1e6);
        }
        trackedGl.deleteQuery(q);
      }
    } catch {
      // Ignore transient query errors
    }
  }

  function ensureFrameQueryStarted(gl) {
    if (!inRaf || gl !== trackedGl) return;
    if (!activeQuery && timerExt) {
      try {
        if (!gl.isContextLost()) {
          const q = gl.createQuery();
          if (q) {
            gl.beginQuery(timerExt.TIME_ELAPSED_EXT, q);
            activeQuery = q;
          }
        }
      } catch {
        activeQuery = null;
      }
    }
  }

  function attachGl(canvas, gl) {
    if (!gl) return;
    const isWebGL2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    if (!isWebGL2) return;
    // Prefer the main 3D stage canvas (never small thumbnails)
    const rect = canvas && typeof canvas.getBoundingClientRect === 'function' ? canvas.getBoundingClientRect() : null;
    if (trackedGl && rect && rect.height < 120) return;
    trackedGl = gl;
    trackedCanvas = canvas;
    try {
      timerExt = gl.getExtension('EXT_disjoint_timer_query_webgl2');
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        gpuRenderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || 'unknown');
        gpuVendor = String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) || 'unknown');
      } else {
        gpuRenderer = String(gl.getParameter(gl.RENDERER) || 'unknown');
        gpuVendor = String(gl.getParameter(gl.VENDOR) || 'unknown');
      }
      const attrs = gl.getContextAttributes ? gl.getContextAttributes() : null;
      antialias = attrs ? Boolean(attrs.antialias) : null;
    } catch {
      // Ignore
    }
  }

  const origGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function patchedGetContext(type) {
    const ctx = origGetContext.apply(this, arguments);
    if (ctx && (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl')) {
      attachGl(this, ctx);
    }
    return ctx;
  };

  if (typeof WebGL2RenderingContext !== 'undefined') {
    const proto = WebGL2RenderingContext.prototype;
    if (!proto.__pianovisBenchPatched) {
      proto.__pianovisBenchPatched = true;
      const origClear = proto.clear;
      proto.clear = function () {
        if (this === trackedGl) ensureFrameQueryStarted(this);
        return origClear.apply(this, arguments);
      };
      const origDrawElements = proto.drawElements;
      proto.drawElements = function (mode, count) {
        if (this === trackedGl) {
          ensureFrameQueryStarted(this);
          frameDraws++;
          frameTris += calcTriangles(mode, count, 1);
        }
        return origDrawElements.apply(this, arguments);
      };
      const origDrawArrays = proto.drawArrays;
      proto.drawArrays = function (mode, first, count) {
        if (this === trackedGl) {
          ensureFrameQueryStarted(this);
          frameDraws++;
          frameTris += calcTriangles(mode, count, 1);
        }
        return origDrawArrays.apply(this, arguments);
      };
      const origDrawElementsInst = proto.drawElementsInstanced;
      proto.drawElementsInstanced = function (mode, count, type, offset, instanceCount) {
        if (this === trackedGl) {
          ensureFrameQueryStarted(this);
          frameDraws++;
          frameTris += calcTriangles(mode, count, instanceCount);
        }
        return origDrawElementsInst.apply(this, arguments);
      };
      const origDrawArraysInst = proto.drawArraysInstanced;
      proto.drawArraysInstanced = function (mode, first, count, instanceCount) {
        if (this === trackedGl) {
          ensureFrameQueryStarted(this);
          frameDraws++;
          frameTris += calcTriangles(mode, count, instanceCount);
        }
        return origDrawArraysInst.apply(this, arguments);
      };
    }
  }

  const origRaf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function patchedRaf(cb) {
    return origRaf(function wrappedRaf(ts) {
      rafCalls++;
      harvestQueries();
      const prevInRaf = inRaf;
      inRaf = true;
      activeQuery = null;
      frameDraws = 0;
      frameTris = 0;
      const t0 = performance.now();
      try {
        return cb(ts);
      } finally {
        const jsMs = performance.now() - t0;
        if (activeQuery && trackedGl && timerExt) {
          try {
            if (!trackedGl.isContextLost()) {
              trackedGl.endQuery(timerExt.TIME_ELAPSED_EXT);
              pendingQueries.push(activeQuery);
            }
          } catch {
            // Ignore
          }
          activeQuery = null;
        }
        if (frameDraws > 0) {
          webglFrames++;
          jsRafMsSamples.push(jsMs);
          drawsSamples.push(frameDraws);
          trisSamples.push(frameTris);
        }
        inRaf = prevInRaf;
      }
    });
  };

  function checkHiddenReason(el) {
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

  window.__PIANOVIS_GPU_BENCH__ = {
    reset() {
      harvestQueries();
      if (trackedGl) {
        while (pendingQueries.length > 0) {
          const q = pendingQueries.shift();
          try {
            trackedGl.deleteQuery(q);
          } catch {
            // Ignore
          }
        }
      }
      rafCalls = 0;
      webglFrames = 0;
      gpuMsSamples.length = 0;
      jsRafMsSamples.length = 0;
      drawsSamples.length = 0;
      trisSamples.length = 0;
      startMs = performance.now();
    },
    harvest() {
      if (trackedGl && !trackedGl.isContextLost()) {
        try {
          trackedGl.flush();
        } catch {
          // Ignore
        }
      }
      harvestQueries();
      return pendingQueries.length;
    },
    read() {
      harvestQueries();
      const elapsedMs = Math.max(1, performance.now() - startMs);
      const sec = elapsedMs / 1000;
      const cw = trackedCanvas ? trackedCanvas.width : 0;
      const ch = trackedCanvas ? trackedCanvas.height : 0;

      const audioContexts = [];
      for (let i = audioCtxRefs.length - 1; i >= 0; i--) {
        const ctx = audioCtxRefs[i].deref();
        if (!ctx) {
          audioCtxRefs.splice(i, 1);
          continue;
        }
        audioContexts.push(ctx.state);
      }

      const hiddenAnimations = [];
      const anims = typeof document.getAnimations === 'function' ? document.getAnimations() : [];
      for (const anim of anims) {
        if (anim.playState !== 'running') continue;
        const target = anim.effect && anim.effect.target;
        const reason = checkHiddenReason(target);
        if (reason) {
          const tag = target && target.tagName ? target.tagName.toLowerCase() : 'el';
          const cls =
            target && typeof target.className === 'string' && target.className.trim()
              ? '.' + target.className.trim().split(/\\s+/).join('.')
              : '';
          hiddenAnimations.push(tag + cls + '[' + (anim.animationName || 'anim') + '/' + reason + ']');
        }
      }

      return {
        elapsedMs: Math.round(elapsedMs),
        rafCalls,
        rafPerSec: Number((rafCalls / sec).toFixed(2)),
        webglFrames,
        webglFramesPerSec: Number((webglFrames / sec).toFixed(2)),
        gpuMsSamples: gpuMsSamples.slice(),
        jsRafMsSamples: jsRafMsSamples.slice(),
        drawsSamples: drawsSamples.slice(),
        trisSamples: trisSamples.slice(),
        pendingQueries: pendingQueries.length,
        gpuRenderer,
        gpuVendor,
        hasTimerQuery: Boolean(timerExt),
        canvasWidth: cw,
        canvasHeight: ch,
        backingMP: Number(((cw * ch) / 1e6).toFixed(2)),
        antialias,
        audioContexts,
        hiddenAnimations,
      };
    },
  };
})();`;

function parseCliArgs(argv) {
  const opts = {
    distDir: path.join(ROOT, 'dist'),
    res: '4k',
    instruments: ['piano', 'violin', 'guitar', 'drums'],
    durationMs: null,
    quick: false,
    jsonOut: null,
    allowSoftware: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--dist') {
      opts.distDir = path.resolve(argv[++i] ?? opts.distDir);
    } else if (arg.startsWith('--dist=')) {
      opts.distDir = path.resolve(arg.slice('--dist='.length));
    } else if (arg === '--res') {
      opts.res = (argv[++i] ?? '4k').toLowerCase();
    } else if (arg.startsWith('--res=')) {
      opts.res = arg.slice('--res='.length).toLowerCase();
    } else if (arg === '--instruments') {
      opts.instruments = (argv[++i] ?? '')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
    } else if (arg.startsWith('--instruments=')) {
      opts.instruments = arg
        .slice('--instruments='.length)
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
    } else if (arg === '--duration') {
      const v = Number.parseInt(argv[++i] ?? '1800', 10);
      if (Number.isFinite(v) && v >= 300) opts.durationMs = v;
    } else if (arg.startsWith('--duration=')) {
      const v = Number.parseInt(arg.slice('--duration='.length), 10);
      if (Number.isFinite(v) && v >= 300) opts.durationMs = v;
    } else if (arg === '--quick') {
      opts.quick = true;
    } else if (arg === '--json') {
      opts.jsonOut = path.resolve(argv[++i] ?? '');
    } else if (arg.startsWith('--json=')) {
      opts.jsonOut = path.resolve(arg.slice('--json='.length));
    } else if (arg === '--allow-software') {
      opts.allowSoftware = true;
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  if (opts.durationMs === null) {
    opts.durationMs = opts.quick ? 550 : 1800;
  }
  if (!RES_PRESETS[opts.res]) {
    throw new Error(`Invalid --res "${opts.res}". Use one of: ${Object.keys(RES_PRESETS).join(', ')}`);
  }
  return opts;
}

function printHelp() {
  console.log(`Real-hardware GPU & CDP Trace Benchmark for PianoVis (L4)

Usage:
  node scripts/bench_gpu_metal.mjs [options]

Options:
  --dist <dir>             Path to built dist directory (default: ./dist)
  --res <1440p|4k|8.5mp>   Viewport/DPR preset (default: 4k)
  --instruments <list>     Comma-separated subset of piano,violin,guitar,drums
  --duration <ms>          Sampling window per scenario in ms (default: 1800, or 700 with --quick)
  --quick                  Fast profile (~15-20s total, shorter sampling & settle windows)
  --json <path>            Write full benchmark report JSON to <path>
  --allow-software         Allow SwiftShader/software GL renderer
  --help                   Print this help message`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function summarizeNumbers(arr) {
  if (!arr || arr.length === 0) {
    return { count: 0, avg: 0, p50: 0, p95: 0, max: 0 };
  }
  const sorted = arr.slice().sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * (sorted.length - 1)))];
  return {
    count: sorted.length,
    avg: Number((sum / sorted.length).toFixed(3)),
    p50: Number(pct(0.5).toFixed(3)),
    p95: Number(pct(0.95).toFixed(3)),
    max: Number(sorted[sorted.length - 1].toFixed(3)),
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
  throw new Error('Unable to find Chrome/Chromium binary. Set CHROME_BIN or install Google Chrome.');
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
      if (
        stallSalamander &&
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
    setStallSalamander(v) {
      stallSalamander = Boolean(v);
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
      socket.once('error', (err) => fail(new Error(`CDP socket error: ${err.message}`)));
      socket.once('connect', () => {
        socket.write(
          [
            `GET ${parsed.pathname}${parsed.search} HTTP/1.1`,
            `Host: ${parsed.host}`,
            'Upgrade: websocket',
            'Connection: Upgrade',
            `Sec-WebSocket-Key: ${key}`,
            'Sec-WebSocket-Version: 13',
            '',
            '',
          ].join('\r\n'),
        );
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
        for (let i = 0; i < payloadLen; i++) unmasked[i] = payload[i] ^ mask[i & 3];
        payload = unmasked;
      }
      this.recvBuf = this.recvBuf.subarray(offset + maskLen + payloadLen);

      if (opcode === 0x8) {
        this.closed = true;
        this.socket?.end();
        return;
      }
      if (opcode === 0x9) {
        if (!this.closed && this.socket) this.socket.write(encodeWsFrame(0xA, payload));
        continue;
      }
      if (opcode === 0xA) continue;

      if (opcode !== 0x0) {
        this.fragOpcode = opcode;
        this.fragChunks = [Buffer.from(payload)];
      } else {
        this.fragChunks.push(Buffer.from(payload));
      }
      if (fin) {
        const full = this.fragChunks.length === 1 ? this.fragChunks[0] : Buffer.concat(this.fragChunks);
        this.fragChunks = [];
        if (this.fragOpcode === 0x1) this.handleMessage(full.toString('utf8'));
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
            // Ignore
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
        if (!msg.includes('Cannot find context') && !msg.includes('Execution context was destroyed')) {
          throw err;
        }
      }
      await sleep(pollMs);
    }
    throw new Error(`Timed out after ${timeoutMs}ms waiting for: ${fnExpression}`);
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

async function launchHardwareChromeCdp(chromeBin, preset, allowSoftware) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-gpu-bench-'));
  const chromeArgs = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    `--window-size=${preset.width},${preset.height}`,
    '--autoplay-policy=no-user-gesture-required',
    '--mute-audio',
    '--ignore-gpu-blocklist',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--no-default-browser-check',
  ];
  if (process.platform === 'darwin') {
    chromeArgs.push('--use-gl=angle', '--use-angle=metal');
  } else if (allowSoftware) {
    chromeArgs.push('--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader');
  }
  chromeArgs.push('about:blank');

  const proc = spawn(chromeBin, chromeArgs, {
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: process.platform !== 'win32',
  });

  const killChromeTree = (signal) => {
    try {
      if (process.platform !== 'win32' && proc.pid) process.kill(-proc.pid, signal);
      else proc.kill(signal);
    } catch {
      // Ignore
    }
  };

  let cdp = null;
  const cleanup = async () => {
    if (cdp) await cdp.close().catch(() => {});
    if (proc.exitCode === null && !proc.killed) {
      killChromeTree('SIGTERM');
      const exited = await Promise.race([
        new Promise((resolve) => proc.once('exit', () => resolve(true))),
        sleep(1500).then(() => false),
      ]);
      if (!exited) killChromeTree('SIGKILL');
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
        reject(new Error(`Chrome did not publish DevTools URL within ${CHROME_LAUNCH_TIMEOUT_MS}ms.\n${stderrBuf}`));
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
        reject(new Error(`Chrome exited prematurely with code ${code}.\n${stderrBuf}`));
      });
    });

    const portMatch = wsBrowserUrl.match(/127\.0\.0\.1:(\d+)/);
    const devtoolsBase = `http://127.0.0.1:${portMatch[1]}`;

    const verResp = await fetch(`${devtoolsBase}/json/version`);
    const versionInfo = await verResp.json();

    let pageTarget = null;
    for (let i = 0; i < 30; i++) {
      const targets = await (await fetch(`${devtoolsBase}/json/list`)).json();
      pageTarget = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (pageTarget) break;
      await sleep(100);
    }
    if (!pageTarget) {
      pageTarget = await (await fetch(`${devtoolsBase}/json/new?about:blank`, { method: 'PUT' })).json();
    }

    cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: GPU_BENCH_INIT_SCRIPT,
    });
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: preset.width,
      height: preset.height,
      deviceScaleFactor: preset.dpr,
      mobile: false,
    });

    return { cdp, userDataDir, browserVersion: versionInfo.Browser || 'Chrome', cleanup };
  } catch (err) {
    await cleanup();
    throw err;
  }
}

function sampleChromeProcessCpu(userDataDir) {
  if (process.platform === 'win32') {
    return { gpuCpuPct: 0, rendererCpuPct: 0, browserCpuPct: 0 };
  }
  const res = spawnSync('ps', ['-ax', '-o', 'pid=,ppid=,%cpu=,args='], {
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  });
  if (res.status !== 0 || !res.stdout) {
    return { gpuCpuPct: 0, rendererCpuPct: 0, browserCpuPct: 0 };
  }
  let gpuCpuPct = 0;
  let rendererCpuPct = 0;
  let browserCpuPct = 0;
  for (const line of res.stdout.split(/\r?\n/)) {
    if (!line.includes(userDataDir)) continue;
    const m = line.trim().match(/^(\d+)\s+(\d+)\s+([\d.]+)\s+(.*)$/);
    if (!m) continue;
    const cpu = Number.parseFloat(m[3]) || 0;
    const args = m[4];
    if (args.includes('--type=gpu-process')) {
      gpuCpuPct += cpu;
    } else if (args.includes('--type=renderer')) {
      rendererCpuPct += cpu;
    } else if (!args.includes('--type=')) {
      browserCpuPct += cpu;
    }
  }
  return { gpuCpuPct, rendererCpuPct, browserCpuPct };
}

async function clickCenter(cdp, x, y) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
  await sleep(25);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await sleep(20);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}

async function clickSelector(cdp, selectorExpr) {
  const probe = `new Promise((resolve) => {
    const el = (${selectorExpr});
    if (!el) { resolve(null); return; }
    const r1 = el.getBoundingClientRect();
    if (r1.width <= 0 || r1.height <= 0 || r1.right > window.innerWidth + 1 || r1.left < -1) {
      resolve(null);
      return;
    }
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el2 = (${selectorExpr});
        if (!el2) { resolve(null); return; }
        const r2 = el2.getBoundingClientRect();
        if (
          Math.abs(r2.left - r1.left) > 0.5 ||
          Math.abs(r2.top - r1.top) > 0.5 ||
          r2.right > window.innerWidth + 1 ||
          r2.left < -1
        ) {
          resolve(null);
          return;
        }
        resolve({ x: r2.left + r2.width * 0.5, y: r2.top + r2.height * 0.5 });
      });
    });
  })`;
  const deadline = Date.now() + WAIT_TIMEOUT_MS;
  let box = null;
  while (Date.now() < deadline) {
    box = await cdp.evaluate(probe, true).catch(() => null);
    if (box) break;
    await sleep(100);
  }
  if (!box) {
    throw new Error(`Timed out waiting for stable clickable element: ${selectorExpr}`);
  }
  await clickCenter(cdp, box.x, box.y);
}

async function readPlayButtonState(cdp) {
  return cdp.evaluate(
    `(() => {
      const btn = document.querySelector('.btn-play');
      if (!btn) return null;
      const aria = (btn.getAttribute('aria-label') || '').toLowerCase();
      const r = btn.getBoundingClientRect();
      return {
        isPlaying: aria.includes('暂停') || aria.includes('pause'),
        x: r.left + r.width * 0.5,
        y: r.top + r.height * 0.5,
      };
    })()`,
    false,
  );
}

async function ensurePlayState(cdp, wantPlaying) {
  let stable = 0;
  for (let i = 0; i < 10; i++) {
    const st = await readPlayButtonState(cdp);
    if (!st) return false;
    if (st.isPlaying !== wantPlaying) {
      stable = 0;
      await clickCenter(cdp, st.x, st.y);
      await sleep(120);
    } else {
      if (++stable >= 2) return true;
      await sleep(60);
    }
  }
  const finalSt = await readPlayButtonState(cdp);
  return Boolean(finalSt && finalSt.isPlaying === wantPlaying);
}

async function waitForPlayerReady(cdp) {
  await cdp.waitFor(
    `() => {
      if (!/^\\/song\\/[^/]+/.test(window.location.pathname)) return null;
      const canvas = document.querySelector(${JSON.stringify(STAGE_3D_CANVAS_SELECTOR)});
      if (!canvas || canvas.width <= 0 || canvas.height <= 0) return null;
      const r = canvas.getBoundingClientRect();
      if (r.width < 200 || r.height < 150) return null;
      if (!document.querySelector('.btn-play') || !document.querySelector('[role="slider"]')) return null;
      return true;
    }`,
    WAIT_TIMEOUT_MS,
    150,
  );
}

async function seekRatio(cdp, ratio) {
  const box = await cdp.evaluate(
    `(() => {
      const el = document.querySelector('[role="slider"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    })()`,
    false,
  );
  if (!box || box.w <= 0) return;
  await clickCenter(cdp, box.x + box.w * ratio, box.y + box.h * 0.5);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 10, y: 10, button: 'none' });
}

async function measureWindow(cdp, userDataDir, scenarioName, durationMs) {
  const traceStats = {
    swapBuffers: 0,
    drawAndSwap: 0,
    paintCount: 0,
    paintMs: 0,
    rasterCount: 0,
    rasterMs: 0,
    beginImplFrame: 0,
    audioFunctionCalls: 0,
  };

  let resolveTraceDone = () => {};
  const traceDonePromise = new Promise((resolve) => {
    resolveTraceDone = resolve;
  });

  const offData = cdp.on('Tracing.dataCollected', (params) => {
    const events = params?.value || [];
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const name = ev.name || '';
      const ph = ev.ph || '';
      if (ph !== 'X' && ph !== 'B' && ph !== 'i' && ph !== 'I') continue;
      if (name === 'SkiaOutputSurfaceImplOnGpu::SwapBuffers' || name === 'SwapBuffers') {
        traceStats.swapBuffers++;
      } else if (name === 'Display::DrawAndSwap' || name === 'DrawAndSwap') {
        traceStats.drawAndSwap++;
      } else if (name === 'Paint') {
        traceStats.paintCount++;
        if (typeof ev.dur === 'number') traceStats.paintMs += ev.dur / 1000;
      } else if (name === 'RasterTask') {
        traceStats.rasterCount++;
        if (typeof ev.dur === 'number') traceStats.rasterMs += ev.dur / 1000;
      } else if (name === 'Scheduler::BeginImplFrame' || name === 'BeginImplFrame') {
        traceStats.beginImplFrame++;
      } else if (name === 'FunctionCall') {
        traceStats.audioFunctionCalls++;
      }
    }
  });
  const offComplete = cdp.on('Tracing.tracingComplete', () => {
    resolveTraceDone();
  });

  await cdp.evaluate(`window.__PIANOVIS_GPU_BENCH__.reset()`, false);
  await cdp.send('Tracing.start', {
    traceConfig: {
      includedCategories: ['gpu', 'viz', 'cc', 'blink', 'devtools.timeline'],
    },
  });

  const tStart = Date.now();
  await sleep(Math.round(durationMs * 0.45));
  const cpu1 = sampleChromeProcessCpu(userDataDir);
  await sleep(Math.max(100, durationMs - (Date.now() - tStart)));
  const cpu2 = sampleChromeProcessCpu(userDataDir);

  await cdp.send('Tracing.end');
  await Promise.race([traceDonePromise, sleep(5000)]);
  offData();
  offComplete();

  // Give Metal a couple frames to flush final disjoint timer queries
  for (let i = 0; i < 4; i++) {
    const rem = await cdp.evaluate(`window.__PIANOVIS_GPU_BENCH__.harvest()`, false);
    if (rem === 0) break;
    await sleep(30);
  }

  const raw = await cdp.evaluate(`window.__PIANOVIS_GPU_BENCH__.read()`, false);
  const sec = Math.max(0.1, raw.elapsedMs / 1000);
  const swapCount = traceStats.swapBuffers > 0 ? traceStats.swapBuffers : traceStats.drawAndSwap;

  return {
    scenario: scenarioName,
    canvas: `${raw.canvasWidth}x${raw.canvasHeight}`,
    backingMP: raw.backingMP,
    antialias: raw.antialias,
    gpuRenderer: raw.gpuRenderer,
    hasTimerQuery: raw.hasTimerQuery,
    elapsedMs: raw.elapsedMs,
    gpuMs: summarizeNumbers(raw.gpuMsSamples),
    jsRafMs: summarizeNumbers(raw.jsRafMsSamples),
    drawsPerFrame: summarizeNumbers(raw.drawsSamples).avg,
    trisPerFrame: Math.round(summarizeNumbers(raw.trisSamples).avg),
    webglFramesPerSec: raw.webglFramesPerSec,
    rafPerSec: raw.rafPerSec,
    swapBuffersPerSec: Number((swapCount / sec).toFixed(1)),
    trace: {
      swapBuffers: traceStats.swapBuffers,
      drawAndSwap: traceStats.drawAndSwap,
      paintCount: traceStats.paintCount,
      paintMs: Number(traceStats.paintMs.toFixed(2)),
      rasterCount: traceStats.rasterCount,
      rasterMs: Number(traceStats.rasterMs.toFixed(2)),
      beginImplFrame: traceStats.beginImplFrame,
      audioFunctionCalls: traceStats.audioFunctionCalls,
    },
    cpu: {
      gpuPct: Number(((cpu1.gpuCpuPct + cpu2.gpuCpuPct) * 0.5).toFixed(1)),
      rendererPct: Number(((cpu1.rendererCpuPct + cpu2.rendererCpuPct) * 0.5).toFixed(1)),
      browserPct: Number(((cpu1.browserCpuPct + cpu2.browserCpuPct) * 0.5).toFixed(1)),
    },
    hiddenAnimations: raw.hiddenAnimations,
    audioContexts: raw.audioContexts,
  };
}

function formatTable(rows) {
  const headers = [
    'Scenario',
    'Canvas (MP)',
    'GPU avg/p50/p95 ms',
    'JS rAF',
    'Draws/f',
    'Tris/f',
    'WGL/s',
    'rAF/s',
    'Swap/s',
    'Paint/Rast',
    'GPU/Rend CPU%',
    'Hidden',
    'AudioCtx',
  ];
  const data = rows.map((r) => [
    r.scenario,
    `${r.canvas} (${r.backingMP})`,
    r.gpuMs.count > 0
      ? `${r.gpuMs.avg.toFixed(3)}/${r.gpuMs.p50.toFixed(3)}/${r.gpuMs.p95.toFixed(3)}`
      : r.webglFramesPerSec === 0
        ? '0 (idle)'
        : 'n/a',
    r.jsRafMs.count > 0 ? `${r.jsRafMs.avg.toFixed(2)}ms` : '0',
    r.drawsPerFrame > 0 ? r.drawsPerFrame.toFixed(1) : '0',
    r.trisPerFrame > 0 ? String(r.trisPerFrame) : '0',
    r.webglFramesPerSec.toFixed(1),
    r.rafPerSec.toFixed(1),
    r.swapBuffersPerSec.toFixed(1),
    `${r.trace.paintCount}/${r.trace.rasterCount}`,
    `${r.cpu.gpuPct.toFixed(1)}% / ${r.cpu.rendererPct.toFixed(1)}%`,
    String(r.hiddenAnimations.length),
    r.audioContexts.length > 0 ? r.audioContexts.join(',') : 'none',
  ]);
  const widths = headers.map((h, col) =>
    Math.max(h.length, ...data.map((row) => row[col].length)),
  );
  const sep = '| ' + widths.map((w) => '-'.repeat(w)).join(' | ') + ' |';
  const fmt = (row) => '| ' + row.map((cell, i) => cell.padEnd(widths[i])).join(' | ') + ' |';
  return [fmt(headers), sep, ...data.map(fmt)].join('\n');
}

async function runBench(opts) {
  const preset = RES_PRESETS[opts.res];
  const chromeBin = findChromeBinary();
  const { server, baseUrl, setStallSalamander, releaseStalledResponses } =
    await startDistServer(opts.distDir);

  const launched = await launchHardwareChromeCdp(chromeBin, preset, opts.allowSoftware);
  const { cdp, userDataDir, browserVersion, cleanup } = launched;
  const results = [];

  try {
    const want = new Set(opts.instruments);
    const navWarmupMs = opts.quick ? 280 : 850;
    const playWarmupMs = opts.quick ? 150 : 480;
    const pausedSettleMs = opts.quick ? 1200 : 3200;
    let verifiedHardware = false;

    const assertHardwareOnce = (row) => {
      if (verifiedHardware) return;
      verifiedHardware = true;
      const isSw = /swiftshader|llvmpipe|software/i.test(row.gpuRenderer);
      console.log(
        `[bench] Browser: ${browserVersion} | Preset: ${preset.label}${opts.quick ? ' (quick)' : ''} | GPU: ${row.gpuRenderer} | TimerQuery: ${row.hasTimerQuery}`,
      );
      if (isSw && !opts.allowSoftware) {
        throw new Error(
          `Detected software WebGL renderer (${row.gpuRenderer}). L4 GPU benchmark requires real hardware GPU (pass --allow-software to override).`,
        );
      }
    };

    // 1. Piano (waterfall playing, optional sheet playing, paused, paused-loading)
    if (want.has('piano')) {
      await cdp.send('Page.navigate', { url: `${baseUrl}/song/k-ge-zhi-wang` });
      await waitForPlayerReady(cdp);
      await sleep(navWarmupMs);
      await seekRatio(cdp, 0.12);
      await ensurePlayState(cdp, true);
      await sleep(playWarmupMs);
      const rPlay = await measureWindow(cdp, userDataDir, 'piano:playing', opts.durationMs);
      assertHardwareOnce(rPlay);
      results.push(rPlay);

      if (!opts.quick) {
        await clickSelector(cdp, `document.querySelectorAll('.mode-toggle button[role="tab"]')[1]`);
        await sleep(playWarmupMs);
        await ensurePlayState(cdp, true);
        await sleep(300);
        const rSheet = await measureWindow(cdp, userDataDir, 'piano-sheet:playing', opts.durationMs);
        results.push(rSheet);

        await clickSelector(cdp, `document.querySelectorAll('.mode-toggle button[role="tab"]')[0]`);
        await sleep(180);
      }

      await ensurePlayState(cdp, false);
      await sleep(pausedSettleMs);
      const rPaused = await measureWindow(cdp, userDataDir, 'piano:paused', opts.durationMs);
      results.push(rPaused);

      // Simulated Salamander sample-loading paused state (.audio-dot.loading in closed SettingsDrawer)
      setStallSalamander(true);
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
      await cdp.send('Network.setBypassServiceWorker', { bypass: true }).catch(() => {});
      try {
        await cdp.send('Page.reload', { ignoreCache: true });
        await waitForPlayerReady(cdp);
        await sleep(Math.max(520, navWarmupMs));
        await clickSelector(cdp, `document.querySelector('.hud-right > .btn-icon:last-child')`);
        await cdp.waitFor(
          `() => !!document.querySelector('.settings-drawer:not(.song-info-drawer).open')`,
          WAIT_TIMEOUT_MS,
          60,
        );
        await clickSelector(
          cdp,
          `document.querySelector('.settings-drawer:not(.song-info-drawer).open .drawer-header .btn-icon')`,
        );
        await cdp.waitFor(
          `() => !document.querySelector('.settings-drawer:not(.song-info-drawer).open')`,
          WAIT_TIMEOUT_MS,
          60,
        );
        await ensurePlayState(cdp, false);
        await sleep(pausedSettleMs);
        const rLoadPaused = await measureWindow(
          cdp,
          userDataDir,
          'piano:paused-loading',
          opts.durationMs,
        );
        results.push(rLoadPaused);
      } finally {
        setStallSalamander(false);
        releaseStalledResponses();
        await cdp.send('Network.setBypassServiceWorker', { bypass: false }).catch(() => {});
        await cdp.send('Network.setCacheDisabled', { cacheDisabled: false }).catch(() => {});
      }
    }

    // 2-4. Violin, Guitar, Drums (direct canonical song routes to skip catalog overhead)
    for (const inst of [
      { key: 'violin', route: '/song/pachelbel-canon-violin' },
      { key: 'guitar', route: '/song/romance-anonimo-guitar' },
      { key: 'drums', route: '/song/haikuo-tiankong-drums' },
    ]) {
      if (!want.has(inst.key)) continue;
      await cdp.send('Page.navigate', { url: `${baseUrl}${inst.route}` });
      await waitForPlayerReady(cdp);
      await sleep(navWarmupMs);
      await seekRatio(cdp, 0.08);
      await ensurePlayState(cdp, true);
      await sleep(playWarmupMs);
      const rPlay = await measureWindow(cdp, userDataDir, `${inst.key}:playing`, opts.durationMs);
      assertHardwareOnce(rPlay);
      results.push(rPlay);

      if (!opts.quick || inst.key === 'violin') {
        await ensurePlayState(cdp, false);
        await sleep(pausedSettleMs);
        const rPaused = await measureWindow(cdp, userDataDir, `${inst.key}:paused`, opts.durationMs);
        results.push(rPaused);
      }
    }

    console.log('');
    console.log(formatTable(results));
    console.log('');

    const report = {
      generatedAt: new Date().toISOString(),
      browserVersion,
      platform: process.platform,
      arch: process.arch,
      resolutionPreset: opts.res,
      preset,
      durationMs: opts.durationMs,
      gpuRenderer: results[0]?.gpuRenderer ?? 'unknown',
      hasTimerQuery: results[0]?.hasTimerQuery ?? false,
      scenarios: results,
    };

    if (opts.jsonOut) {
      fs.mkdirSync(path.dirname(opts.jsonOut), { recursive: true });
      fs.writeFileSync(opts.jsonOut, JSON.stringify(report, null, 2));
      console.log(`[bench] JSON report written to ${opts.jsonOut}`);
    }
  } finally {
    setStallSalamander(false);
    releaseStalledResponses();
    await cleanup();
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }
  await runBench(opts);
}

main().catch((err) => {
  console.error(`[bench_gpu_metal] Fatal: ${err?.stack || err}`);
  process.exitCode = 1;
});
