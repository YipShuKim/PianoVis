#!/usr/bin/env node
/**
 * Whole-site headless Chrome CDP checker for PianoVis (built dist/).
 *
 * Pure Node.js (built-in http + net + crypto + fetch) driving system Chrome or
 * Chromium via Chrome DevTools Protocol with SwiftShader WebGL.
 *
 * Usage:
 *   node scripts/audit_site_smoke.mjs [options]
 *
 * Options:
 *   --dist <dir>   Path to built dist directory (default: ./dist)
 *   --help         Show this help message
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

const VIEWPORT_WIDTH = 1440;
const VIEWPORT_HEIGHT = 900;
const WAIT_TIMEOUT_MS = 45_000;
const CHROME_LAUNCH_TIMEOUT_MS = 20_000;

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

function parseCliArgs(argv) {
  const opts = {
    distDir: path.join(ROOT, 'dist'),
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
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  return opts;
}

function printHelp() {
  console.log(`Whole-site headless Chrome CDP checker for PianoVis

Usage:
  node scripts/audit_site_smoke.mjs [options]

Options:
  --dist <dir>   Path to built dist directory (default: ./dist)
  --help         Print this help message

Environment:
  CHROME_BIN     Optional explicit path to Chrome or Chromium executable`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES.get(ext) || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      fs.createReadStream(filePath).pipe(res);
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

async function launchChromeCdp(chromeBin) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-site-check-'));
  const chromeArgs = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    `--window-size=${VIEWPORT_WIDTH},${VIEWPORT_HEIGHT}`,
    '--autoplay-policy=no-user-gesture-required',
    '--mute-audio',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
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

  let cdp = null;
  const cleanup = async () => {
    if (cdp) await cdp.close().catch(() => {});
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
      // Clean up any helper child process that may still hold stdio pipes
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

    let pageTarget = null;
    for (let i = 0; i < 30; i++) {
      const listResp = await fetch(`${devtoolsBase}/json/list`);
      const targets = await listResp.json();
      pageTarget = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (pageTarget) break;
      await sleep(100);
    }
    if (!pageTarget) {
      const newResp = await fetch(`${devtoolsBase}/json/new?about:blank`, { method: 'PUT' });
      pageTarget = await newResp.json();
    }
    if (!pageTarget?.webSocketDebuggerUrl) {
      throw new Error('Failed to acquire Chrome page target WebSocket URL');
    }

    cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: VIEWPORT_WIDTH,
      height: VIEWPORT_HEIGHT,
      deviceScaleFactor: 1,
      mobile: false,
    });

    return { cdp, cleanup };
  } catch (err) {
    await cleanup();
    throw err;
  }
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
      await sleep(220);
    } else {
      stablePausedCount++;
      if (stablePausedCount >= 2) return;
      await sleep(150);
    }
  }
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
      const canvas = document.querySelector('.stage-3d-pane canvas');
      if (!canvas || canvas.width <= 0 || canvas.height <= 0) return null;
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
      const canvas = document.querySelector('.stage-3d-pane canvas');
      return {
        pathname: window.location.pathname,
        canvasWidth: canvas ? canvas.width : 0,
        canvasHeight: canvas ? canvas.height : 0,
      };
    })()`,
    false,
  );
}

async function runWholeSiteChecks(distDir) {
  const chromeBin = findChromeBinary();
  const { server, baseUrl } = await startDistServer(distDir);
  let cdp = null;
  let cleanupChrome = async () => {};
  let offConsole = () => {};
  let offException = () => {};
  let offNetReq = () => {};
  let offNetFail = () => {};
  let offNetResp = () => {};

  const consoleErrors = [];
  const uncaughtErrors = [];
  const networkErrors = [];
  const requestedUrls = [];
  const requestUrlById = new Map();
  let allowExpectedHttp404 = null;
  const results = [];

  try {
    const launched = await launchChromeCdp(chromeBin);
    cdp = launched.cdp;
    cleanupChrome = launched.cleanup;

    offConsole = cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const text = (params.args || [])
          .map((a) => a.value ?? a.description ?? JSON.stringify(a))
          .join(' ');
        consoleErrors.push(text);
      }
    });
    offException = cdp.on('Runtime.exceptionThrown', (params) => {
      const desc =
        params.exceptionDetails?.exception?.description ||
        params.exceptionDetails?.text ||
        'Uncaught exception';
      uncaughtErrors.push(desc);
    });
    offNetReq = cdp.on('Network.requestWillBeSent', (params) => {
      if (params.request?.url) {
        requestedUrls.push(params.request.url);
        if (params.requestId) requestUrlById.set(params.requestId, params.request.url);
      }
    });
    offNetFail = cdp.on('Network.loadingFailed', (params) => {
      if (params.canceled) return;
      const reqUrl = params.requestId ? requestUrlById.get(params.requestId) : '';
      const suffix = reqUrl ? ` ${reqUrl}` : '';
      networkErrors.push(`loadingFailed: ${params.type || ''} ${params.errorText || ''}${suffix}`);
    });
    offNetResp = cdp.on('Network.responseReceived', (params) => {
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

  async function checkInstrumentRoute(id, catalogPath, minCards) {
    await runStep(id, catalogPath, async () => {
      await cdp.send('Page.navigate', { url: `${baseUrl}${catalogPath}` });
      const cardCount = await cdp.waitFor(
        `() => {
          if (window.location.pathname.replace(/\\/+$/, '') !== ${JSON.stringify(catalogPath)}) return null;
          const count = document.querySelectorAll('.song-card').length;
          return count >= ${minCards} ? count : null;
        }`,
        WAIT_TIMEOUT_MS,
        150,
      );

      await sleep(200);
      await clickElementCenter(cdp, `document.querySelector('.song-card')`);
      const player = await waitForLivePlayer(cdp);
      await sleep(600);
      return `cards=${cardCount}, song=${player.pathname}, canvas=${player.canvasWidth}x${player.canvasHeight}`;
    });
  }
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
        150,
      );

      await sleep(500);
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
        100,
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
          100,
        );
      } catch (err) {
        const diag = await cdp.evaluate(
          `(() => {
            const input = document.querySelector('.search-input');
            const clearBtn = document.querySelector('.search-clear');
            const clearRect = clearBtn ? clearBtn.getBoundingClientRect() : null;
            const hp = document.querySelector('.home-page');
            const hit = clearRect
              ? document.elementFromPoint(clearRect.left + clearRect.width * 0.5, clearRect.top + clearRect.height * 0.5)
              : null;
            return {
              searchValue: input ? input.value : null,
              cardCount: document.querySelectorAll('.song-card').length,
              hasSearchClear: Boolean(clearBtn),
              clearRect: clearRect
                ? {
                    left: Math.round(clearRect.left * 10) / 10,
                    top: Math.round(clearRect.top * 10) / 10,
                    width: Math.round(clearRect.width * 10) / 10,
                    height: Math.round(clearRect.height * 10) / 10,
                  }
                : null,
              hitTag: hit ? hit.tagName : null,
              hpClientW: hp ? hp.clientWidth : null,
              hpOffsetW: hp ? hp.offsetWidth : null,
            };
          })()`,
          false,
        ).catch(() => null);
        const msg = err instanceof Error ? err.message : String(err);
        throw new Error(
          `${msg} | clearDiag=${JSON.stringify({ ...diag, clickInfo })}`,
        );
      }

      await sleep(200);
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

    // 2-4. Violin, Guitar, Drums catalog + 1 song player each
    await checkInstrumentRoute('violin-flow', '/violin', 5);
    await checkInstrumentRoute('guitar-flow', '/guitar', 5);
    await checkInstrumentRoute('drums-flow', '/drums', 5);

    // 5. Piano player UI panels on /song/twinkle-twinkle-little-star
    await runStep('piano-panels', '/song/twinkle-twinkle-little-star', async () => {
      await cdp.send('Page.navigate', { url: `${baseUrl}/song/twinkle-twinkle-little-star` });
      const player = await waitForLivePlayer(cdp);
      await sleep(650);
      await ensurePaused(cdp);

      // Open and close Settings drawer
      await clickElementCenter(cdp, `document.querySelector('.hud-right .btn-icon:last-child')`);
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
        100,
      );
      await sleep(250);
      await clickElementCenter(
        cdp,
        `document.querySelector('.settings-drawer:not(.song-info-drawer).open .drawer-header .btn-icon')`,
      );
      await cdp.waitFor(
        `() => !document.querySelector('.settings-drawer:not(.song-info-drawer).open')`,
        WAIT_TIMEOUT_MS,
        100,
      );

      // Toggle Sheet Music mode and verify rendered SVG/text content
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
        120,
      );

      // Open and close Song Info drawer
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
        100,
      );
      await sleep(250);
      await clickElementCenter(
        cdp,
        `document.querySelector('.song-info-drawer.open .drawer-header .btn-icon')`,
      );
      await cdp.waitFor(
        `() => !document.querySelector('.song-info-drawer.open')`,
        WAIT_TIMEOUT_MS,
        100,
      );

      await sleep(200);
      return `canvas=${player.canvasWidth}x${player.canvasHeight}, settingsBody=${settingsInfo.bodyLen}ch, sheetShapes=${sheetInfo.shapes}, infoProse=${infoDrawer.proseLen}ch`;
    });

    // 6a. Nonexistent song route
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
          150,
        );
        await sleep(300);
        return `bodyLen=${state.bodyLen}, alert="${state.alertText}"`;
      },
      {
        allowExpectedHttp404: (url) => /nonexistent-ci-probe-song.*\.json(?:$|\?)/.test(url),
      },
    );

    // 6b. Unknown route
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
        150,
      );
      await sleep(300);
      return `cards=${state.cards}, bodyLen=${state.bodyLen}`;
    });

    // 7. iOS library manifest & SQLite distribution endpoints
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
  } finally {
    offConsole();
    offException();
    offNetReq();
    offNetFail();
    offNetResp();
    await cleanupChrome();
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
  const results = await runWholeSiteChecks(opts.distDir);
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
