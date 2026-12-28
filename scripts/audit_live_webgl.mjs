#!/usr/bin/env node
/**
 * Headless Chrome CDP Live WebGL E2E Audit Suite.
 *
 * Pure Node.js v21+ (built-in WebSocket + fetch + http + esbuild) driving
 * system Chrome/Chromium via Chrome DevTools Protocol with SwiftShader WebGL.
 *
 * Usage:
 *   node scripts/audit_live_webgl.mjs [options]
 *
 * Options:
 *   --dist <dir>               Path to built dist directory (default: ./dist)
 *   --baseline-ref <git-ref>   Capture baseline screenshots/metrics from <git-ref>
 *                              via a temporary git worktree under os.tmpdir()
 *   --baseline-dir <dir>       Reuse previously captured baseline outputs from <dir>
 *   --baseline-only            Only capture baseline from --baseline-ref (skip current dist)
 *   --out-dir <dir>            Output directory (must be outside the git repository;
 *                              defaults to <os.tmpdir()>/pianovis-live-webgl-e2e)
 *   --songs <comma-list>       Optional filter by catalog ID, score ID, or slug
 *   --build                    Run `npm run build` before testing current dist/
 *   --help                     Show help
 */

import { execFileSync, spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const IS_SWIFTSHADER = process.platform !== 'darwin' || process.env.PIANOVIS_SWIFTSHADER === '1';
const VIEWPORT_WIDTH = IS_SWIFTSHADER ? 960 : 1440;
const VIEWPORT_HEIGHT = IS_SWIFTSHADER ? 600 : 900;
const MAX_TIP_ERR_KEYS = 0.30;
const MAX_JITTER_DELTA = 0.008;
const MAX_GPU_PALM_ERR = 0.01;
const MAX_GPU_TIP_ERR = 0.025;
const EXPECTED_MAX_BACKING_PIXELS = 8_500_000;

const WEBGL_AUDIT_INIT_SCRIPT = `(() => {
  if (window.__PIANOVIS_WEBGL_AUDIT_PROBE__) return;

  let webglFrames = 0;
  let drawCalls = 0;
  let inRaf = false;
  let drawnThisRaf = false;
  const texIds = new WeakMap();
  let nextTexId = 1;
  const boneTextures = new Map();
  let totalBoneUploads = 0;

  const origRaf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function patchedRaf(cb) {
    return origRaf(function wrappedRaf(ts) {
      const prevIn = inRaf;
      const prevDrawn = drawnThisRaf;
      inRaf = true;
      drawnThisRaf = false;
      try {
        return cb(ts);
      } finally {
        inRaf = prevIn;
        drawnThisRaf = prevDrawn;
      }
    });
  };

  function markDraw() {
    drawCalls++;
    if (inRaf) {
      if (!drawnThisRaf) {
        drawnThisRaf = true;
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

  function recordFloatTex(gl, width, height, type, pixels, srcOffset) {
    try {
      if (type !== 0x1406) return;
      if (!(pixels instanceof Float32Array)) return;
      if (width < 4 || height < 4 || width > 64 || height > 64) return;
      const tex = gl.getParameter(0x8069);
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
      // Never disturb WebGL calls
    }
  }

  function patchProto(proto) {
    if (!proto || proto.__pianovisWebglAuditPatched) return;
    proto.__pianovisWebglAuditPatched = true;
    for (const fn of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const orig = proto[fn];
      if (typeof orig === 'function') {
        proto[fn] = function () {
          markDraw();
          return orig.apply(this, arguments);
        };
      }
    }
    const origTexImage2D = proto.texImage2D;
    if (typeof origTexImage2D === 'function') {
      proto.texImage2D = function () {
        if (arguments.length >= 9) {
          recordFloatTex(this, arguments[3], arguments[4], arguments[7], arguments[8], arguments[9]);
        }
        return origTexImage2D.apply(this, arguments);
      };
    }
    const origTexSubImage2D = proto.texSubImage2D;
    if (typeof origTexSubImage2D === 'function') {
      proto.texSubImage2D = function () {
        if (arguments.length >= 9) {
          recordFloatTex(this, arguments[4], arguments[5], arguments[7], arguments[8], arguments[9]);
        }
        return origTexSubImage2D.apply(this, arguments);
      };
    }
  }

  if (typeof WebGL2RenderingContext !== 'undefined') patchProto(WebGL2RenderingContext.prototype);
  if (typeof WebGLRenderingContext !== 'undefined') patchProto(WebGLRenderingContext.prototype);

  window.__PIANOVIS_WEBGL_AUDIT_PROBE__ = {
    resetFrames() {
      webglFrames = 0;
      drawCalls = 0;
    },
    readFrames() {
      return { webglFrames, drawCalls };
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
          checksum: hashFloat32(data),
          activeFlags,
          translations,
        });
      }
      return { count: textures.length, totalUploads: totalBoneUploads, textures };
    },
  };
})();`;

const MIME_TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'application/javascript; charset=utf-8'],
  ['.mjs', 'application/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.bin', 'application/octet-stream'],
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

const CURATED_30_SONGS = [
  { index: 1, category: 'Spotlight / OST', id: 'ost-merry-christmas-mr-lawrence', beats: [0.5, 4.5, 8.5], compare: true, focus: 'LH held dyads + RH nearby' },
  { index: 2, category: 'Spotlight / Pop', id: 'pop-famous-jj-jiangnan', beats: [10.0, 14.0, 63.15, 194.55], compare: true, focus: '5-10s idle LH + m16/m49 thumb gap' },
  { index: 3, category: 'Spotlight / OST', id: 'ost-film-let-it-go', beats: [16.0, 64.0, 128.0], compare: true, focus: 'dense black keys, thumb, two-hand collisions' },
  { index: 4, category: 'Spotlight / Classical', id: 'beethoven-symphony-5', beats: [12.5, 13.0, 13.5], compare: true, focus: 'm7 repeated Ab4 + LH held C4/Eb4' },
  { index: 5, category: 'Etude', id: 'etude-hanon-1', beats: [14.55, 24.0], compare: true, focus: '5-finger thumb gap & parallel motion' },
  { index: 6, category: 'Etude', id: 'etude-czerny-599-19', beats: [8.0, 24.0], compare: false, focus: 'finger crossings & scale runs' },
  { index: 7, category: 'Etude', id: 'etude-amb-anh116', beats: [8.0, 24.0], compare: false, focus: 'Baroque ornaments & two-voice independence' },
  { index: 8, category: 'Etude', id: 'etude-amb-anh113', beats: [12.0, 36.0], compare: false, focus: 'Bb black-key transition & thumb pass' },
  { index: 9, category: 'Etude / Classical', id: 'cls-chpn-op10-e04', beats: [16.0, 48.0], compare: false, focus: 'fast 16th runs & rapid arpeggios' },
  { index: 10, category: 'Classical', id: 'clair-de-lune', beats: [20.0, 24.0], compare: true, focus: 'dense black-key Db major chords & rolled arpeggios' },
  { index: 11, category: 'Classical', id: 'la-campanella', beats: [64.0, 80.0, 120.0], compare: false, focus: 'wide leaps & octave thumb/5th accuracy' },
  { index: 12, category: 'Classical', id: 'cls-pathetique-1', beats: [20.0, 40.0, 60.0], compare: false, focus: 'no-teleport grave chords & tremolos' },
  { index: 13, category: 'Classical', id: 'cls-alb-se1', beats: [0.08, 0.15, 0.22], compare: false, focus: 'rolled arpeggio ordering & waterfall sync' },
  { index: 14, category: 'Classical', id: 'cls-ty-february', beats: [102.0, 331.0], compare: false, focus: 'black-key alley & close two-hand interlock' },
  { index: 15, category: 'Classical', id: 'cls-rav-scarbo', beats: [6.0, 12.0], compare: true, focus: 'extreme two-hand crossing & dense textures' },
  { index: 16, category: 'Classical (TS)', id: 'fur-elise', beats: [4.0, 28.0], compare: false, focus: 'crossover, repeated E5, arpeggiated LH' },
  { index: 17, category: 'Classical (TS)', id: 'moonlight-sonata', beats: [8.0, 32.0], compare: false, focus: 'sustained octaves + triplet inner melody' },
  { index: 18, category: 'Classical (TS)', id: 'turkish-march', beats: [16.0, 48.0], compare: false, focus: 'rapid ornaments & broken octave accompaniment' },
  { index: 19, category: 'Classical (TS)', id: 'chopin-nocturne', beats: [8.0, 24.0], compare: false, focus: 'wide LH waltz leaps & expressive RH cantabile' },
  { index: 20, category: 'Beginner', id: 'beg-little-star', beats: [110.2, 110.46], compare: false, focus: 'idle yield & zero jitter' },
  { index: 21, category: 'Beginner (TS)', id: 'jingle-bells', beats: [126.0], compare: false, focus: 'end-of-piece tail & ring finger stability' },
  { index: 22, category: 'Beginner (TS)', id: 'happy-birthday', beats: [7.15], compare: false, focus: 'idle thumb clearance' },
  { index: 23, category: 'Beginner', id: 'beg-rabbit', beats: [54.68], compare: false, focus: 'idle thumb stretch prevention' },
  { index: 24, category: 'Beginner', id: 'beg-white-dragon', beats: [9.1], compare: false, focus: 'C#4+E4 2-4 fingering on black+white dyad' },
  { index: 25, category: 'Beginner', id: 'beg-jasmine', beats: [148.88, 149.08], compare: false, focus: 'rolled chord timing & tail settle' },
  { index: 26, category: 'Beginner', id: 'beg-farewell', beats: [64.08, 94.26], compare: false, focus: 'rolled chord & gentle dynamics' },
  { index: 27, category: 'OST', id: 'ost-croatian-rhapsody', beats: [16.17, 24.3, 77.05, 155.05], compare: true, focus: '00:14 clearance & 5-3-1 / 5-2-1 chords' },
  { index: 28, category: 'OST', id: 'ost-cornfield-chase', beats: [19.0, 63.25, 147.0], compare: false, focus: 'held-note wide spans & ostinato repeats' },
  { index: 29, category: 'OST', id: 'ost-luv-letter', beats: [28.5, 29.5, 32.5], compare: false, focus: 'overlapping sustained arpeggios' },
  { index: 30, category: 'Pop / Modern', id: 'pop-eason-fushishanxia', beats: [96.0, 108.0], compare: false, focus: 'dense pop accompaniment + vocal melody' },
  { index: 31, category: 'OST', id: 'ost-lalaland-someone-in-the-crowd', beats: [64.0, 200.0, 240.0], compare: false, focus: 'Eb major black-key octaves & dense 4-note chords' },
];

function parseCliArgs(argv) {
  const opts = {
    distDir: path.join(ROOT, 'dist'),
    baselineRef: null,
    baselineDir: null,
    baselineOnly: false,
    outDir: path.join(os.tmpdir(), 'pianovis-live-webgl-e2e'),
    songsFilter: null,
    workers: 1,
    swiftshader: process.platform !== 'darwin' || process.env.PIANOVIS_SWIFTSHADER === '1',
    screenshotsOnFail: false,
    build: false,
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
    } else if (arg === '--swiftshader') {
      opts.swiftshader = true;
    } else if (arg === '--baseline-ref') {
      opts.baselineRef = argv[++i] ?? null;
    } else if (arg.startsWith('--baseline-ref=')) {
      opts.baselineRef = arg.slice('--baseline-ref='.length);
    } else if (arg === '--baseline-dir') {
      opts.baselineDir = argv[++i] ?? null;
    } else if (arg.startsWith('--baseline-dir=')) {
      opts.baselineDir = arg.slice('--baseline-dir='.length);
    } else if (arg === '--baseline-only') {
      opts.baselineOnly = true;
    } else if (arg === '--out-dir') {
      opts.outDir = argv[++i] ?? opts.outDir;
    } else if (arg.startsWith('--out-dir=')) {
      opts.outDir = arg.slice('--out-dir='.length);
    } else if (arg === '--songs') {
      opts.songsFilter = argv[++i] ?? null;
    } else if (arg.startsWith('--songs=')) {
      opts.songsFilter = arg.slice('--songs='.length);
    } else if (arg === '--workers') {
      const val = Number.parseInt(argv[++i] ?? '1', 10);
      opts.workers = Number.isFinite(val) && val > 0 ? val : 1;
    } else if (arg.startsWith('--workers=')) {
      const val = Number.parseInt(arg.slice('--workers='.length), 10);
      opts.workers = Number.isFinite(val) && val > 0 ? val : 1;
    } else if (arg === '--screenshots-on-fail') {
      opts.screenshotsOnFail = true;
    } else if (arg === '--build') {
      opts.build = true;
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  return opts;
}

function printHelp() {
  console.log(`Headless Chrome CDP Live WebGL E2E Audit Suite

Usage:
  node scripts/audit_live_webgl.mjs [options]

Options:
  --dist <dir>           Path to built dist directory (default: ./dist)
  --baseline-ref <ref>   Build <ref> in temporary git worktree and capture baseline
  --baseline-dir <dir>   Reuse pre-captured baseline directory for comparisons
  --baseline-only        Capture baseline from --baseline-ref only (skip current)
  --out-dir <dir>        Output directory outside git repo (default: tmpdir)
  --songs <list>         Comma-separated catalog IDs, score IDs, or slugs
  --workers <n>          Number of parallel headless Chrome workers (default: 1)
  --swiftshader          Force SwiftShader software WebGL even on macOS
  --screenshots-on-fail  Capture PNG screenshots only when a sample fails
  --build                Run npm run build before verifying dist/
  --help                 Print this help message`);
}

function assertOutsideRepo(targetDir) {
  const resolvedRoot = fs.realpathSync(ROOT);
  const resolvedTarget = path.resolve(targetDir);
  const rel = path.relative(resolvedRoot, resolvedTarget);
  if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) {
    throw new Error(
      `Refusing to write live WebGL E2E artifacts inside git repository: ${resolvedTarget}. Pass --out-dir under os.tmpdir().`,
    );
  }
}

function loadCatalogMetadata(repoDir) {
  const catalogDir = path.join(repoDir, 'src', 'data', 'catalog');
  const catalogFiles = fs
    .readdirSync(catalogDir)
    .filter((file) => file.endsWith('.ts'))
    .sort();
  const imports = catalogFiles
    .map((file, idx) => `import * as cat${idx} from "./src/data/catalog/${file}";`)
    .join('\n');
  const spreads = catalogFiles
    .map((_, idx) => `...Object.values(cat${idx}).filter(Array.isArray).flat()`)
    .join(', ');
  const stdinContents = `
    import { SONG_SLUGS } from "./src/data/songSlugs.ts";
    ${imports}
    export { SONG_SLUGS };
    export const CATALOG_ENTRIES = [${spreads}];
  `;
  const out = esbuild.buildSync({
    stdin: {
      contents: stdinContents,
      resolveDir: repoDir,
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    logLevel: 'error',
  });
  const mod = { exports: {} };
  const fn = new Function('exports', 'require', 'module', out.outputFiles[0].text);
  fn(
    mod.exports,
    (id) => {
      throw new Error(`Unexpected runtime require in bundled catalog module: ${id}`);
    },
    mod,
  );
  return mod.exports;
}

function resolveCuratedSongs(repoDir, filterStr) {
  const { CATALOG_ENTRIES, SONG_SLUGS } = loadCatalogMetadata(repoDir);

  const catalogById = new Map(CATALOG_ENTRIES.map((entry) => [entry.id, entry]));

  const resolved = CURATED_30_SONGS.map((spec) => {
    const entry = catalogById.get(spec.id);
    if (!entry) {
      throw new Error(`Catalog entry missing for curated song: ${spec.id}`);
    }
    const slug = SONG_SLUGS[spec.id];
    if (!slug) {
      throw new Error(`Slug missing in src/data/songSlugs.ts for: ${spec.id}`);
    }
    let scoreId = spec.id;
    let scoreFile = null;
    let totalBeats = entry.totalBeats;

    if (entry.scoreUrl) {
      const relScore = entry.scoreUrl.replace(/^\//, '');
      const fullScore = path.join(repoDir, 'public', relScore);
      if (!fs.existsSync(fullScore)) {
        throw new Error(`Score JSON missing for ${spec.id}: ${fullScore}`);
      }
      scoreFile = fullScore;
      scoreId = path.basename(fullScore, '.json');
      try {
        const raw = JSON.parse(fs.readFileSync(fullScore, 'utf8'));
        if (typeof raw.totalBeats === 'number' && raw.totalBeats > 0) {
          totalBeats = raw.totalBeats;
        }
      } catch (err) {
        throw new Error(`Failed parsing score JSON ${fullScore}: ${err.message}`);
      }
    } else {
      throw new Error(`scoreUrl missing in catalog for ${spec.id}`);
    }

    if (!Number.isFinite(totalBeats) || totalBeats <= 0) {
      throw new Error(`Invalid totalBeats (${totalBeats}) for ${spec.id}`);
    }

    return {
      ...spec,
      slug,
      route: `/song/${slug}`,
      scoreId,
      scoreFile,
      totalBeats,
      bpm: entry.bpm,
      titleEn: entry.titleEn,
      titleZh: entry.titleZh,
    };
  });

  if (!filterStr) return resolved;
  const wanted = new Set(
    filterStr
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
  const filtered = resolved.filter(
    (song) => wanted.has(song.id) || wanted.has(song.scoreId) || wanted.has(song.slug),
  );
  if (filtered.length === 0) {
    throw new Error(`--songs filter matched 0 curated songs: ${filterStr}`);
  }
  return filtered;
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

function checkSceneManagerSourceInvariants(repoDir) {
  const sceneFile = path.join(repoDir, 'src', 'scene', 'PianoSceneManager.ts');
  if (!fs.existsSync(sceneFile)) {
    throw new Error(`Missing PianoSceneManager.ts at ${sceneFile}`);
  }
  const src = fs.readFileSync(sceneFile, 'utf8');
  const hasMaxPixels = /MAX_BACKING_PIXELS\s*=\s*8_500_000/.test(src);
  const hasAntialias =
    /antialias\s*:\s*true/.test(src) ||
    (/new\s+THREE\.WebGLRenderTarget\b/.test(src) && /samples\s*:/.test(src));
  if (!hasMaxPixels || !hasAntialias) {
    throw new Error(
      `4K WebGL invariant violated in ${sceneFile}: MAX_BACKING_PIXELS=8_500_000 (${hasMaxPixels}), MSAA (${hasAntialias})`,
    );
  }
}

async function startDistServer(distDir) {
  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error(`Missing built dist/index.html at ${distDir}. Pass --build or run npm run build.`);
  }
  const resolvedDist = fs.realpathSync(distDir);
  const indexHtml = fs.readFileSync(path.join(resolvedDist, 'index.html'));
  const assetPrefixes = [
    '/assets/',
    '/scores/',
    '/models/',
    '/audio/',
    '/previews/',
    '/violin-scores/',
    '/guitar-scores/',
  ];

  const server = http.createServer((req, res) => {
    const rawUrl = req.url || '/';
    const pathname = decodeURIComponent(rawUrl.split('?')[0]);
    const safeRel = path.posix.normalize(pathname).replace(/^\/+/, '');
    const candidate = path.resolve(resolvedDist, safeRel);

    let filePath = null;
    if (
      candidate.startsWith(resolvedDist) &&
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

  async waitFor(fnExpression, timeoutMs = 25000, pollMs = 150) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const value = await this.evaluate(`(() => { try { return (${fnExpression})(); } catch { return null; } })()`, false);
      if (value) return value;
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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function vec3Dist(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length < 3 || b.length < 3) return Infinity;
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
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
  const bpp =
    colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : colorType === 0 ? 1 : 0;
  if (width <= 0 || height <= 0 || bitDepth !== 8 || interlace !== 0 || bpp === 0) {
    throw new Error(`Unsupported PNG format: ${width}x${height} depth=${bitDepth} type=${colorType}`);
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
      } else {
        rgba[dst] = rgba[dst + 1] = rgba[dst + 2] = recon[src];
        rgba[dst + 3] = bpp === 2 ? recon[src + 1] : 255;
      }
    }
  }
  return { width, height, rgba };
}

function computePixelDiffRatio(imgA, imgB, channelThreshold = 12) {
  const w = Math.min(imgA.width, imgB.width);
  const h = Math.min(imgA.height, imgB.height);
  if (w <= 0 || h <= 0) return 0;
  let changed = 0;
  const total = w * h;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const iA = (y * imgA.width + x) * 4;
      const iB = (y * imgB.width + x) * 4;
      if (
        Math.abs(imgA.rgba[iA] - imgB.rgba[iB]) > channelThreshold ||
        Math.abs(imgA.rgba[iA + 1] - imgB.rgba[iB + 1]) > channelThreshold ||
        Math.abs(imgA.rgba[iA + 2] - imgB.rgba[iB + 2]) > channelThreshold
      ) {
        changed++;
      }
    }
  }
  return changed / total;
}

function computeBoneTextureMaxDelta(snapA, snapB) {
  if (!snapA?.textures?.length || !snapB?.textures?.length) {
    return {
      matchedTextures: 0,
      changedTextures: 0,
      maxTranslationDelta: 0,
      maxRigidPalmDelta: 0,
    };
  }
  const mapA = new Map(snapA.textures.map((t) => [t.id, t]));
  let matchedTextures = 0;
  let changedTextures = 0;
  let maxTranslationDelta = 0;
  let maxRigidPalmDelta = 0;
  for (const tB of snapB.textures) {
    const tA = mapA.get(tB.id);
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
      // 6 of 25 hand bones (wrist + 5 metacarpals) are rigid in palmGroup space;
      // p20 is strictly 0.0 when palmGroup.matrixWorld is frozen even if fingers flex locally.
      const p20Idx = Math.min(activeDeltas.length - 1, Math.floor(activeDeltas.length * 0.2));
      if (activeDeltas[p20Idx] > maxRigidPalmDelta) {
        maxRigidPalmDelta = activeDeltas[p20Idx];
      }
    }
  }
  return { matchedTextures, changedTextures, maxTranslationDelta, maxRigidPalmDelta };
}

function auditGpuMatrixConsistency(audit) {
  const defects = [];
  let maxGpuPalmErr = 0;
  let maxGpuTipErr = 0;
  const gpu = audit?.gpuMatrices;
  const kin = audit?.kinematics;
  if (!gpu) {
    defects.push('missingGpuMatricesProbe');
    return { defects, maxGpuPalmErr, maxGpuTipErr, checksums: null };
  }
  if (!kin) {
    defects.push('missingKinematics');
    return { defects, maxGpuPalmErr, maxGpuTipErr, checksums: null };
  }

  for (const hand of ['left', 'right']) {
    const gh = gpu[hand];
    const cpuPalm = hand === 'left' ? kin.leftPalm : kin.rightPalm;
    if (!gh || !gh.loaded || !gh.visible) continue;
    const palmErr = vec3Dist(gh.palmMatrixWorldPos, cpuPalm);
    maxGpuPalmErr = Math.max(maxGpuPalmErr, palmErr);
    if (palmErr > MAX_GPU_PALM_ERR) {
      defects.push(`gpuPalmMatrixWorld_${hand}=${palmErr.toFixed(4)}`);
    }
    if (gh.wristBoneWorldPos) {
      const wristErr = vec3Dist(gh.wristBoneWorldPos, cpuPalm);
      maxGpuPalmErr = Math.max(maxGpuPalmErr, wristErr);
      if (wristErr > MAX_GPU_PALM_ERR) {
        defects.push(`gpuWristBoneWorld_${hand}=${wristErr.toFixed(4)}`);
      }
    }
    if (gh.boneMatrixPalmPos) {
      const bmErr = vec3Dist(gh.boneMatrixPalmPos, cpuPalm);
      maxGpuPalmErr = Math.max(maxGpuPalmErr, bmErr);
      if (bmErr > MAX_GPU_PALM_ERR) {
        defects.push(`gpuBoneMatrixPalm_${hand}=${bmErr.toFixed(4)}`);
      }
    } else {
      defects.push(`gpuBoneMatrixPalmMissing_${hand}`);
    }
    if (Array.isArray(gh.tipWorldFromSkeleton) && Array.isArray(kin.tips)) {
      for (const tipEntry of gh.tipWorldFromSkeleton) {
        const cpuTip = kin.tips.find((t) => t.hand === hand && t.finger === tipEntry.finger);
        if (!cpuTip) continue;
        const cpuVec = [cpuTip.x, cpuTip.y, cpuTip.z];
        const refVec = tipEntry.boneMatrixWorld || tipEntry.boneWorld;
        const tipErr = vec3Dist(refVec, cpuVec);
        maxGpuTipErr = Math.max(maxGpuTipErr, tipErr);
        if (tipErr > MAX_GPU_TIP_ERR) {
          defects.push(`gpuTip_${hand}_f${tipEntry.finger}=${tipErr.toFixed(4)}`);
        }
      }
    }
  }

  return {
    defects,
    maxGpuPalmErr,
    maxGpuTipErr,
    checksums: {
      left: gpu.left?.boneMatricesChecksum ?? null,
      right: gpu.right?.boneMatricesChecksum ?? null,
    },
  };
}

async function launchChromeCdp(chromeBin, useSwiftShader = true) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-chrome-cdp-'));
  const glArgs =
    !useSwiftShader && process.platform === 'darwin'
      ? ['--use-gl=angle', '--use-angle=metal']
      : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const chromeArgs = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    `--window-size=${VIEWPORT_WIDTH},${VIEWPORT_HEIGHT}`,
    '--autoplay-policy=no-user-gesture-required',
    '--mute-audio',
    ...glArgs,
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
        reject(new Error(`Chrome did not publish DevTools URL within 15s.\nstderr:\n${stderrBuf}`));
      }, 15000);

      const onData = (chunk) => {
        stderrBuf += chunk.toString('utf8');
        const match = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s\r\n]+)/);
        if (match) {
          clearTimeout(timer);
          resolve(match[1]);
        }
      };
      proc.stderr.on('data', onData);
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
    for (let i = 0; i < 20; i++) {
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
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: WEBGL_AUDIT_INIT_SCRIPT,
    });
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
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x,
    y,
    button: 'left',
    clickCount: 1,
  });
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x,
    y,
    button: 'left',
    clickCount: 1,
  });
}

function formatBeatTag(beat) {
  return String(beat).replace(/[^0-9a-zA-Z.-]/g, '_');
}

async function readPlayButtonState(cdp) {
  return cdp.evaluate(`(() => {
    const btn = document.querySelector('.btn-play');
    if (!btn) return null;
    const aria = (btn.getAttribute('aria-label') || '').toLowerCase();
    const rect = btn.getBoundingClientRect();
    return {
      isPlaying: aria.includes('暂停') || aria.includes('pause'),
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5,
    };
  })()`, false);
}

async function ensurePaused(cdp, { quick = false } = {}) {
  let clickedPause = false;
  let stablePausedCount = 0;
  for (let attempt = 0; attempt < 10; attempt++) {
    const state = await readPlayButtonState(cdp);
    if (!state) return clickedPause;
    if (state.isPlaying) {
      clickedPause = true;
      stablePausedCount = 0;
      await clickCenter(cdp, state.x, state.y);
      await sleep(120);
    } else {
      stablePausedCount++;
      if (stablePausedCount >= 2) return clickedPause;
      await sleep(quick && !clickedPause ? 60 : 120);
    }
  }
  return clickedPause;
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

async function captureCanvasPng(cdp) {
  const rect = await cdp.evaluate(
    `(() => {
      const c = document.querySelector('.stage-3d-pane canvas') || document.querySelector('canvas');
      if (!c) return null;
      const r = c.getBoundingClientRect();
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
  if (!rect) return null;
  const shot = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    clip: { ...rect, scale: 0.5 },
  });
  return decodePngRgba(Buffer.from(shot.data, 'base64'));
}

async function runSuiteAgainstDist({
  label,
  repoDir,
  distDir,
  songs,
  screenshotsDir,
  saveAllScreenshots,
  screenshotsOnFail = false,
  workers = 1,
  swiftshader = true,
}) {
  checkSceneManagerSourceInvariants(repoDir);
  const chromeBin = findChromeBinary();
  const { server, baseUrl } = await startDistServer(distDir);

  fs.mkdirSync(screenshotsDir, { recursive: true });

  const workerCount = Math.max(1, Math.min(workers, songs.length || 1));
  const results = new Array(songs.length);
  const consoleErrors = [];
  const failedRequests = [];
  let webglVerification = null;
  let nextSongIdx = 0;

  async function runWorker() {
    const { cdp, cleanup: cleanupChrome } = await launchChromeCdp(chromeBin, swiftshader);
    const localConsoleErrors = [];
    const localFailedRequests = [];
    let activeSongId = '';

    const offConsole = cdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const text = (params.args || [])
          .map((a) => a.value ?? a.description ?? JSON.stringify(a))
          .join(' ');
        localConsoleErrors.push(`[${activeSongId}] console.error: ${text}`);
      }
    });
    const offException = cdp.on('Runtime.exceptionThrown', (params) => {
      const desc =
        params.exceptionDetails?.exception?.description ||
        params.exceptionDetails?.text ||
        'Uncaught exception';
      localConsoleErrors.push(`[${activeSongId}] exception: ${desc}`);
    });
    const offNetFail = cdp.on('Network.loadingFailed', (params) => {
      if (params.canceled) return;
      localFailedRequests.push(`[${activeSongId}] loadingFailed: ${params.type || ''} ${params.errorText || ''}`);
    });
    const offNetResp = cdp.on('Network.responseReceived', (params) => {
      const status = params.response?.status ?? 0;
      const url = params.response?.url ?? '';
      if (status >= 400 && !url.endsWith('/favicon.ico')) {
        localFailedRequests.push(`[${activeSongId}] HTTP ${status}: ${url}`);
      }
    });

    try {
      while (true) {
        const si = nextSongIdx++;
        if (si >= songs.length) break;
        const song = songs[si];
        activeSongId = song.id;
        const url = `${baseUrl}${song.route}`;
        console.log(`[${label}] (${si + 1}/${songs.length}) ${song.id} -> ${song.route}`);

        const songConsoleStart = localConsoleErrors.length;
        const songNetStart = localFailedRequests.length;
        const songEntry = {
          index: song.index,
          id: song.id,
          scoreId: song.scoreId,
          slug: song.slug,
          route: song.route,
          category: song.category,
          totalBeats: song.totalBeats,
          passed: true,
          rigsLoaded: false,
          samples: [],
          maxErrKeys: 0,
          maxGpuPalmErr: 0,
          maxGpuTipErr: 0,
          maxBoneTexDelta: 0,
          liveMotion: null,
          gpuMotionDefects: [],
          ghostKeys: 0,
          totalTips: 0,
          consoleErrorCount: 0,
          networkErrorCount: 0,
        };

        try {
          await cdp.send('Page.navigate', { url });

          await cdp.waitFor(
            `() => typeof window.__PIANOVIS_AUDIT__ === 'function' && !!document.querySelector('[role="slider"]')`,
            45000,
            150,
          );

          await cdp.waitFor(
            `() => {
              const a = window.__PIANOVIS_AUDIT__();
              return !!(a && a.kinematics && Array.isArray(a.kinematics.tips) && a.kinematics.tips.length >= 10);
            }`,
            45000,
            150,
          );
          songEntry.rigsLoaded = true;

          if (!webglVerification) {
            const probe = await cdp.evaluate(`(() => {
              const canvas = document.querySelector('canvas');
              if (!canvas) return { ok: false, reason: 'missing canvas' };
              const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
              const attrs = gl && gl.getContextAttributes ? gl.getContextAttributes() : null;
              const backingPixels = canvas.width * canvas.height;
              const isWebGL2 =
                typeof WebGL2RenderingContext !== 'undefined' &&
                gl instanceof WebGL2RenderingContext;
              const staticCanvas = document.querySelector('canvas.piano-static-layer');
              const hasStaticMsaa = Boolean(
                isWebGL2 && staticCanvas && gl.getParameter(gl.MAX_SAMPLES) >= 4,
              );
              const aaOk = Boolean(attrs && (attrs.antialias === true || hasStaticMsaa));
              return {
                ok: Boolean(
                  gl && aaOk && backingPixels > 0 && backingPixels <= ${EXPECTED_MAX_BACKING_PIXELS},
                ),
                width: canvas.width,
                height: canvas.height,
                backingPixels,
                maxBackingPixels: ${EXPECTED_MAX_BACKING_PIXELS},
                antialias: attrs ? (attrs.antialias || (hasStaticMsaa ? 'static-msaa4' : false)) : null,
              };
            })()`, false);
            if (!webglVerification) webglVerification = probe;
            if (!probe?.ok) {
              throw new Error(`WebGL 4K/antialias verification failed: ${JSON.stringify(probe)}`);
            }
          }

          // Wait past VisualizerPage's 500ms auto-play startup timer, then ensure paused
          await sleep(680);
          await ensurePaused(cdp);

          const sliderBox = await cdp.evaluate(`(() => {
            const el = document.querySelector('[role="slider"]');
            if (!el) return null;
            const r = el.getBoundingClientRect();
            return { x: r.left, y: r.top, width: r.width, height: r.height };
          })()`, false);
          if (!sliderBox || sliderBox.width <= 0) {
            throw new Error('Progress slider bounding box unavailable');
          }

          const motionCheckpoints = [];

          for (const beat of song.beats) {
            const ratio = Math.max(0, Math.min(1, beat / song.totalBeats));
            const clickX = sliderBox.x + sliderBox.width * ratio;
            const clickY = sliderBox.y + sliderBox.height * 0.5;

            let burst = null;
            for (let seekTry = 0; seekTry < 2; seekTry++) {
              await clickCenter(cdp, clickX, clickY);
              const pausedAfterSeek = await ensurePaused(cdp, { quick: seekTry === 0 });
              if (pausedAfterSeek) {
                // Re-seek cleanly once paused so exact beat is sampled without playback drift
                await clickCenter(cdp, clickX, clickY);
                await ensurePaused(cdp);
              }

              burst = await cdp.evaluate(`(() => new Promise((resolve) => {
                let warm = 0;
                const tSettleStart = performance.now();
                function settleStep() {
                  warm++;
                  const cur = window.__PIANOVIS_AUDIT__();
                  const settled = Boolean(cur && cur.kinematics && cur.kinematics.leftSettled && cur.kinematics.rightSettled);
                  if (warm < 4 || (!settled && warm < 180 && performance.now() - tSettleStart < 2500)) {
                    requestAnimationFrame(settleStep);
                    return;
                  }
                  const samples = [];
                  let count = 0;
                  function collectStep() {
                    const a = window.__PIANOVIS_AUDIT__();
                    if (a) samples.push(a);
                    if (++count >= 5) {
                      resolve(samples);
                      return;
                    }
                    requestAnimationFrame(collectStep);
                  }
                  requestAnimationFrame(collectStep);
                }
                requestAnimationFrame(settleStep);
              }))()`);

              const postBurstState = await readPlayButtonState(cdp);
              if (!postBurstState?.isPlaying) break;
              await ensurePaused(cdp);
            }

            const audit = burst && burst.length ? burst[burst.length - 1] : null;
            if (!audit) {
              throw new Error(`window.__PIANOVIS_AUDIT__() returned null at beat ${beat}`);
            }

            const litKeys = audit.litScoreKeys || [];
            const tips = audit.activeFingertips || [];
            const litSet = new Set(litKeys.map((k) => `${k.hand}:${k.midi}`));
            const tipSet = new Set(tips.map((t) => `${t.hand}:${t.midi}`));
            const ghosts = [...litSet].filter((k) => !tipSet.has(k));
            const extraTips = [...tipSet].filter((k) => !litSet.has(k));
            const sampleMaxErr = tips.reduce((m, t) => Math.max(m, Number(t.errKeys || 0)), 0);

            const clearance = audit.clearance || {};
            const clearanceDefects = [];
            for (const key of [
              'idleTipWhiteClip',
              'idleTipBlackClip',
              'idleJointClip',
              'activeDeepClip',
              'palmUndersideClip',
            ]) {
              const val = Number(clearance[key] || 0);
              if (val > 0) clearanceDefects.push(`${key}=${val}`);
            }

            const biomech = audit.biomechanics || {};
            const biomechDefects = [];
            for (const key of [
              'nonThumbOrderInversion',
              'thumbFingerIllegalCross',
              'fingerCapsuleSelfIntersect',
              'sameKeyMultiFinger',
              'excessiveMcpSplay',
              'palmOverStretch',
              'twoHandCollision',
              'activeBlackKeySideClip',
              'activeFloat',
            ]) {
              const val = Number(biomech[key] || 0);
              if (val > 0) biomechDefects.push(`${key}=${val}`);
            }

            const kinematics = audit.kinematics || {};
            const kinematicDefects = [];
            if (!kinematics.leftSettled || !kinematics.rightSettled) {
              kinematicDefects.push(
                `unsettled(L=${kinematics.leftSettled},R=${kinematics.rightSettled})`,
              );
            }

            let maxJitterDelta = 0;
            for (let i = 1; i < burst.length; i++) {
              const prevK = burst[i - 1].kinematics || {};
              const currK = burst[i].kinematics || {};
              for (const pk of ['leftPalm', 'rightPalm']) {
                const pa = prevK[pk] || [0, 0, 0];
                const pb = currK[pk] || [0, 0, 0];
                for (let c = 0; c < 3; c++) {
                  maxJitterDelta = Math.max(maxJitterDelta, Math.abs(Number(pb[c]) - Number(pa[c])));
                }
              }
              const ta = prevK.tips || [];
              const tb = currK.tips || [];
              for (let ti = 0; ti < Math.min(ta.length, tb.length); ti++) {
                for (const ax of ['x', 'y', 'z']) {
                  maxJitterDelta = Math.max(
                    maxJitterDelta,
                    Math.abs(Number(tb[ti][ax]) - Number(ta[ti][ax])),
                  );
                }
              }
            }
            if (maxJitterDelta > MAX_JITTER_DELTA) {
              kinematicDefects.push(`pausedJitter=${maxJitterDelta.toFixed(4)}`);
            }

            const gpuCheck = auditGpuMatrixConsistency(audit);
            const gpuMatrixDefects = gpuCheck.defects;
            const boneTexSnap = await cdp.evaluate(
              `window.__PIANOVIS_WEBGL_AUDIT_PROBE__.snapshotBoneTextures()`,
              false,
            );
            motionCheckpoints.push({
              tag: `beat:${beat}`,
              leftPalm: kinematics.leftPalm || [0, 0, 0],
              rightPalm: kinematics.rightPalm || [0, 0, 0],
              boneTex: boneTexSnap,
              checksums: gpuCheck.checksums,
            });

            const samplePassed =
              ghosts.length === 0 &&
              extraTips.length === 0 &&
              sampleMaxErr <= MAX_TIP_ERR_KEYS &&
              clearanceDefects.length === 0 &&
              biomechDefects.length === 0 &&
              kinematicDefects.length === 0 &&
              gpuMatrixDefects.length === 0;

            if (!samplePassed) {
              songEntry.passed = false;
            }
            songEntry.ghostKeys += ghosts.length + extraTips.length;
            songEntry.totalTips += tips.length;
            songEntry.maxErrKeys = Math.max(songEntry.maxErrKeys, sampleMaxErr);
            songEntry.maxGpuPalmErr = Math.max(songEntry.maxGpuPalmErr, gpuCheck.maxGpuPalmErr);
            songEntry.maxGpuTipErr = Math.max(songEntry.maxGpuTipErr, gpuCheck.maxGpuTipErr);

            let screenshotPath = null;
            if (!samplePassed || (!screenshotsOnFail && (song.compare || saveAllScreenshots))) {
              const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
              const fileName = `${song.id}_beat_${formatBeatTag(beat)}.png`;
              screenshotPath = path.join(screenshotsDir, fileName);
              fs.writeFileSync(screenshotPath, Buffer.from(shot.data, 'base64'));
            }

            songEntry.samples.push({
              beat,
              passed: samplePassed,
              litCount: litKeys.length,
              tipCount: tips.length,
              ghosts,
              extraTips,
              maxErrKeys: Number(sampleMaxErr.toFixed(4)),
              maxJitterDelta: Number(maxJitterDelta.toFixed(5)),
              maxGpuPalmErr: Number(gpuCheck.maxGpuPalmErr.toFixed(5)),
              maxGpuTipErr: Number(gpuCheck.maxGpuTipErr.toFixed(5)),
              boneMatricesChecksum: gpuCheck.checksums,
              clearanceDefects,
              biomechDefects,
              kinematicDefects,
              gpuMatrixDefects,
              screenshotPath,
            });
          }

          // Live playback motion + cross-register GPU boneTexture anti-spoof verification
          const playRatio = Math.min(0.12, Math.max(0.03, 4 / Math.max(1, song.totalBeats)));
          await clickCenter(
            cdp,
            sliderBox.x + sliderBox.width * playRatio,
            sliderBox.y + sliderBox.height * 0.5,
          );
          await sleep(60);
          const isNowPlaying = await ensurePlaying(cdp);
          if (!isNowPlaying) {
            songEntry.gpuMotionDefects.push('failedToStartLivePlayback');
          } else {
            await cdp.evaluate(`window.__PIANOVIS_WEBGL_AUDIT_PROBE__.resetFrames()`, false);
            const liveSnapA = await cdp.evaluate(
              `(() => ({
                audit: window.__PIANOVIS_AUDIT__(),
                boneTex: window.__PIANOVIS_WEBGL_AUDIT_PROBE__.snapshotBoneTextures(),
              }))()`,
              false,
            );
            const liveImgA = await captureCanvasPng(cdp);
            const tPlayStart = Date.now();
            await sleep(650);
            let frameStats = await cdp.evaluate(
              `window.__PIANOVIS_WEBGL_AUDIT_PROBE__.readFrames()`,
              false,
            );
            while (frameStats.webglFrames < 6 && Date.now() - tPlayStart < 2200) {
              await sleep(160);
              frameStats = await cdp.evaluate(
                `window.__PIANOVIS_WEBGL_AUDIT_PROBE__.readFrames()`,
                false,
              );
            }
            const liveSnapB = await cdp.evaluate(
              `(() => ({
                audit: window.__PIANOVIS_AUDIT__(),
                boneTex: window.__PIANOVIS_WEBGL_AUDIT_PROBE__.snapshotBoneTextures(),
              }))()`,
              false,
            );
            const liveImgB = await captureCanvasPng(cdp);
            await ensurePaused(cdp);

            const livePixelDiff =
              liveImgA && liveImgB ? computePixelDiffRatio(liveImgA, liveImgB, 12) : 0;
            if (liveSnapA?.audit?.kinematics) {
              motionCheckpoints.push({
                tag: 'live:start',
                leftPalm: liveSnapA.audit.kinematics.leftPalm,
                rightPalm: liveSnapA.audit.kinematics.rightPalm,
                boneTex: liveSnapA.boneTex,
                checksums: liveSnapA.audit.gpuMatrices
                  ? {
                      left: liveSnapA.audit.gpuMatrices.left?.boneMatricesChecksum ?? null,
                      right: liveSnapA.audit.gpuMatrices.right?.boneMatricesChecksum ?? null,
                    }
                  : null,
              });
            }
            if (liveSnapB?.audit?.kinematics) {
              motionCheckpoints.push({
                tag: 'live:end',
                leftPalm: liveSnapB.audit.kinematics.leftPalm,
                rightPalm: liveSnapB.audit.kinematics.rightPalm,
                boneTex: liveSnapB.boneTex,
                checksums: liveSnapB.audit.gpuMatrices
                  ? {
                      left: liveSnapB.audit.gpuMatrices.left?.boneMatricesChecksum ?? null,
                      right: liveSnapB.audit.gpuMatrices.right?.boneMatricesChecksum ?? null,
                    }
                  : null,
              });
            }

            if (frameStats.webglFrames < 6) {
              songEntry.gpuMotionDefects.push(`liveWebglFrames=${frameStats.webglFrames}<6`);
            }
            if (livePixelDiff <= 0.005) {
              songEntry.gpuMotionDefects.push(
                `liveCanvasFrozen(diff=${(livePixelDiff * 100).toFixed(2)}%<=0.5%)`,
              );
            }
            songEntry.liveMotion = {
              webglFrames: frameStats.webglFrames,
              canvasDiffPct: Number((livePixelDiff * 100).toFixed(2)),
            };
          }

          // Compute max CPU palm move across checkpoints; add one wide probe seek if needed
          const measureCheckpoints = () => {
            let maxCpuMove = 0;
            let bestPair = null;
            for (let i = 0; i < motionCheckpoints.length; i++) {
              for (let j = i + 1; j < motionCheckpoints.length; j++) {
                const a = motionCheckpoints[i];
                const b = motionCheckpoints[j];
                const move = Math.max(
                  vec3Dist(a.leftPalm, b.leftPalm),
                  vec3Dist(a.rightPalm, b.rightPalm),
                );
                if (move > maxCpuMove) {
                  maxCpuMove = move;
                  bestPair = [a, b];
                }
              }
            }
            return { maxCpuMove, bestPair };
          };

          let cpStats = measureCheckpoints();
          if (cpStats.maxCpuMove < 0.25) {
            await clickCenter(
              cdp,
              sliderBox.x + sliderBox.width * 0.42,
              sliderBox.y + sliderBox.height * 0.5,
            );
            await ensurePaused(cdp);
            await sleep(220);
            const extra = await cdp.evaluate(
              `(() => ({
                audit: window.__PIANOVIS_AUDIT__(),
                boneTex: window.__PIANOVIS_WEBGL_AUDIT_PROBE__.snapshotBoneTextures(),
              }))()`,
              false,
            );
            if (extra?.audit?.kinematics) {
              motionCheckpoints.push({
                tag: 'seek:42%',
                leftPalm: extra.audit.kinematics.leftPalm,
                rightPalm: extra.audit.kinematics.rightPalm,
                boneTex: extra.boneTex,
                checksums: extra.audit.gpuMatrices
                  ? {
                      left: extra.audit.gpuMatrices.left?.boneMatricesChecksum ?? null,
                      right: extra.audit.gpuMatrices.right?.boneMatricesChecksum ?? null,
                    }
                  : null,
              });
              cpStats = measureCheckpoints();
            }
          }

          if (cpStats.bestPair && cpStats.maxCpuMove > 0.25) {
            const [cpA, cpB] = cpStats.bestPair;
            const boneDelta = computeBoneTextureMaxDelta(cpA.boneTex, cpB.boneTex);
            songEntry.maxBoneTexDelta = Number(boneDelta.maxRigidPalmDelta.toFixed(4));
            if (cpA.boneTex.count < 2 || cpB.boneTex.count < 2) {
              songEntry.gpuMotionDefects.push(
                `gpuBoneTexturesMissing(A=${cpA.boneTex.count},B=${cpB.boneTex.count})`,
              );
            } else if (boneDelta.maxRigidPalmDelta <= 0.12 || boneDelta.changedTextures === 0) {
              songEntry.gpuMotionDefects.push(
                `gpuBoneTextureRigidPalmFrozen(rigidPalmDelta=${boneDelta.maxRigidPalmDelta.toFixed(4)},maxBoneDelta=${boneDelta.maxTranslationDelta.toFixed(4)},cpuPalmMove=${cpStats.maxCpuMove.toFixed(3)})`,
              );
            }
            if (
              cpA.checksums &&
              cpB.checksums &&
              cpA.checksums.left === cpB.checksums.left &&
              cpA.checksums.right === cpB.checksums.right
            ) {
              songEntry.gpuMotionDefects.push(
                `gpuBoneMatricesChecksumFrozen(cpuPalmMove=${cpStats.maxCpuMove.toFixed(3)})`,
              );
            }
          }

          if (songEntry.gpuMotionDefects.length > 0) {
            songEntry.passed = false;
          }
        } catch (err) {
          songEntry.passed = false;
          songEntry.error = err.message;
        }

        songEntry.consoleErrorCount = localConsoleErrors.length - songConsoleStart;
        songEntry.networkErrorCount = localFailedRequests.length - songNetStart;
        if (songEntry.consoleErrorCount > 0 || songEntry.networkErrorCount > 0) {
          songEntry.passed = false;
        }

        results[si] = songEntry;
        const statusTag = songEntry.passed ? 'PASS' : 'FAIL';
        const liveDesc = songEntry.liveMotion
          ? ` liveFrames=${songEntry.liveMotion.webglFrames} liveDiff=${songEntry.liveMotion.canvasDiffPct}%`
          : '';
        const gpuDefectsDesc =
          songEntry.gpuMotionDefects.length > 0
            ? ` gpuMotionDefects=[${songEntry.gpuMotionDefects.join(',')}]`
            : '';
        const sampleGpuDefects = songEntry.samples.flatMap((s) => s.gpuMatrixDefects || []);
        const sampleGpuDesc =
          sampleGpuDefects.length > 0
            ? ` gpuMatrixDefects=[${sampleGpuDefects.slice(0, 4).join(',')}]`
            : '';
        console.log(
          `[${label}]   ${statusTag} (${song.id}) maxErr=${songEntry.maxErrKeys.toFixed(3)}k gpuPalmErr=${songEntry.maxGpuPalmErr.toFixed(4)} boneTexDelta=${songEntry.maxBoneTexDelta.toFixed(3)}${liveDesc} ghosts=${songEntry.ghostKeys} consoleErr=${songEntry.consoleErrorCount} netErr=${songEntry.networkErrorCount}${gpuDefectsDesc}${sampleGpuDesc}`,
        );
      }
    } finally {
      offConsole();
      offException();
      offNetFail();
      offNetResp();
      await cleanupChrome();
      consoleErrors.push(...localConsoleErrors);
      failedRequests.push(...localFailedRequests);
    }
  }

  try {
    await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(() => resolve()));
  }

  const orderedResults = results.filter(Boolean);
  return {
    label,
    checkedSongs: orderedResults.length,
    passedSongs: orderedResults.filter((r) => r.passed).length,
    failedSongs: orderedResults.filter((r) => !r.passed).map((r) => r.id),
    passed:
      orderedResults.every((r) => r.passed) &&
      consoleErrors.length === 0 &&
      failedRequests.length === 0 &&
      Boolean(webglVerification?.ok),
    webglVerification,
    consoleErrors,
    failedRequests,
    results: orderedResults,
  };
}

async function generateRedGreenComparisons({
  baselineSummary,
  currentSummary,
  comparisonsDir,
}) {
  if (!baselineSummary || !currentSummary) return [];
  const baseById = new Map(baselineSummary.results.map((r) => [r.id, r]));
  const currById = new Map(currentSummary.results.map((r) => [r.id, r]));
  const pairs = [];

  for (const spec of CURATED_30_SONGS) {
    if (!spec.compare) continue;
    const baseSong = baseById.get(spec.id);
    const currSong = currById.get(spec.id);
    if (!baseSong || !currSong) continue;

    for (let bi = 0; bi < currSong.samples.length; bi++) {
      const currSample = currSong.samples[bi];
      const baseSample = baseSong.samples.find((s) => s.beat === currSample.beat);
      if (
        !baseSample?.screenshotPath ||
        !currSample?.screenshotPath ||
        !fs.existsSync(baseSample.screenshotPath) ||
        !fs.existsSync(currSample.screenshotPath)
      ) {
        continue;
      }
      pairs.push({
        id: spec.id,
        slug: currSong.slug,
        beat: currSample.beat,
        isFirstBeat: bi === 0,
        beforePath: baseSample.screenshotPath,
        afterPath: currSample.screenshotPath,
        beforeStats: `BEFORE (${baselineSummary.label}) · err=${baseSample.maxErrKeys}k · defects=${baseSample.clearanceDefects.length + baseSample.biomechDefects.length + baseSample.kinematicDefects.length}`,
        afterStats: `AFTER (${currentSummary.label}) · err=${currSample.maxErrKeys}k · defects=${currSample.clearanceDefects.length + currSample.biomechDefects.length + currSample.kinematicDefects.length}`,
      });
    }
  }

  if (pairs.length === 0) return [];

  fs.mkdirSync(comparisonsDir, { recursive: true });
  const chromeBin = findChromeBinary();
  const { cdp, cleanup } = await launchChromeCdp(chromeBin);
  const written = [];

  try {
    await cdp.send('Page.navigate', { url: 'about:blank' });
    for (const item of pairs) {
      const beforeB64 = fs.readFileSync(item.beforePath).toString('base64');
      const afterB64 = fs.readFileSync(item.afterPath).toString('base64');
      const payload = JSON.stringify({
        beforeSrc: `data:image/png;base64,${beforeB64}`,
        afterSrc: `data:image/png;base64,${afterB64}`,
        headerTitle: `${item.id} · /song/${item.slug} · Beat ${item.beat}`,
        beforeLabel: item.beforeStats,
        afterLabel: item.afterStats,
      });

      const dataUrl = await cdp.evaluate(`(async () => {
        const cfg = ${payload};
        const loadImg = (src) => new Promise((res, rej) => {
          const img = new Image();
          img.onload = () => res(img);
          img.onerror = () => rej(new Error('Failed to decode PNG for canvas composite'));
          img.src = src;
        });
        const [imgL, imgR] = await Promise.all([loadImg(cfg.beforeSrc), loadImg(cfg.afterSrc)]);
        const pad = 28;
        const headerH = 56;
        const labelH = 38;
        const border = 6;
        const panelW = imgL.width;
        const panelH = imgL.height;
        const totalW = pad * 3 + (panelW + border * 2) * 2;
        const totalH = headerH + labelH + (panelH + border * 2) + pad * 2;

        const canvas = document.createElement('canvas');
        canvas.width = totalW;
        canvas.height = totalH;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#0b0f17';
        ctx.fillRect(0, 0, totalW, totalH);

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
        ctx.fillText(cfg.headerTitle, pad, 38);

        const yLabel = headerH + 24;
        const yPanel = headerH + labelH;

        // Left: Before (Red Border)
        const xL = pad;
        ctx.fillStyle = '#f87171';
        ctx.font = 'bold 18px system-ui, -apple-system, sans-serif';
        ctx.fillText(cfg.beforeLabel, xL, yLabel);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(xL, yPanel, panelW + border * 2, panelH + border * 2);
        ctx.drawImage(imgL, xL + border, yPanel + border);

        // Right: After (Green Border)
        const xR = pad * 2 + panelW + border * 2;
        ctx.fillStyle = '#4ade80';
        ctx.font = 'bold 18px system-ui, -apple-system, sans-serif';
        ctx.fillText(cfg.afterLabel, xR, yLabel);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(xR, yPanel, panelW + border * 2, panelH + border * 2);
        ctx.drawImage(imgR, xR + border, yPanel + border);

        return canvas.toDataURL('image/png');
      })()`);

      const pngBuf = Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64');
      const outPath = path.join(comparisonsDir, `${item.id}_beat_${formatBeatTag(item.beat)}.png`);
      fs.writeFileSync(outPath, pngBuf);
      written.push(outPath);

      if (item.isFirstBeat) {
        const primaryPath = path.join(comparisonsDir, `${item.id}.png`);
        fs.writeFileSync(primaryPath, pngBuf);
      }
    }
  } finally {
    await cleanup();
  }

  return written;
}

async function captureBaselineFromRef({ ref, outDir, songsFilter }) {
  const wtDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-baseline-wt-'));
  const baselineDir = path.join(outDir, 'baseline');
  fs.mkdirSync(baselineDir, { recursive: true });

  console.log(`[baseline] Creating temporary worktree for '${ref}' at ${wtDir}`);
  try {
    execFileSync('git', ['worktree', 'add', '--detach', wtDir, ref], {
      cwd: ROOT,
      stdio: 'inherit',
    });

    const repoModules = path.join(ROOT, 'node_modules');
    const wtModules = path.join(wtDir, 'node_modules');
    if (!fs.existsSync(repoModules)) {
      throw new Error(`Missing node_modules at ${repoModules}`);
    }
    fs.symlinkSync(fs.realpathSync(repoModules), wtModules, 'dir');

    console.log(`[baseline] Building dist/ in temporary worktree '${ref}'...`);
    execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build'], {
      cwd: wtDir,
      stdio: 'inherit',
    });

    const baselineSongs = resolveCuratedSongs(wtDir, songsFilter);
    const summary = await runSuiteAgainstDist({
      label: `baseline:${ref}`,
      repoDir: wtDir,
      distDir: path.join(wtDir, 'dist'),
      songs: baselineSongs,
      screenshotsDir: baselineDir,
      saveAllScreenshots: true,
    });
    fs.writeFileSync(path.join(baselineDir, 'summary.json'), JSON.stringify(summary, null, 2));
    return summary;
  } finally {
    console.log(`[baseline] Cleaning up temporary worktree ${wtDir}`);
    try {
      execFileSync('git', ['worktree', 'remove', '--force', wtDir], {
        cwd: ROOT,
        stdio: 'ignore',
      });
    } catch {
      // Fallback cleanup below
    }
    fs.rmSync(wtDir, { recursive: true, force: true });
    try {
      execFileSync('git', ['worktree', 'prune'], { cwd: ROOT, stdio: 'ignore' });
    } catch {
      // Ignore
    }
  }
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  assertOutsideRepo(opts.outDir);
  fs.mkdirSync(opts.outDir, { recursive: true });

  let baselineSummary = null;
  if (opts.baselineRef) {
    baselineSummary = await captureBaselineFromRef({
      ref: opts.baselineRef,
      outDir: opts.outDir,
      songsFilter: opts.songsFilter,
    });
    console.log(
      `[baseline] Captured ${baselineSummary.checkedSongs} songs (${baselineSummary.passedSongs} passed) -> ${path.join(opts.outDir, 'baseline')}`,
    );
    if (opts.baselineOnly) {
      return;
    }
  } else if (opts.baselineDir) {
    const summaryPath = path.join(opts.baselineDir, 'summary.json');
    if (!fs.existsSync(summaryPath)) {
      throw new Error(`Missing baseline summary.json at ${summaryPath}`);
    }
    baselineSummary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  }

  if (opts.build) {
    console.log('[current] Running npm run build...');
    execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build'], {
      cwd: ROOT,
      stdio: 'inherit',
    });
  }

  const currentSongs = resolveCuratedSongs(ROOT, opts.songsFilter);
  const currentDir = path.join(opts.outDir, 'current');
  const currentSummary = await runSuiteAgainstDist({
    label: 'current',
    repoDir: ROOT,
    distDir: opts.distDir,
    songs: currentSongs,
    screenshotsDir: currentDir,
    saveAllScreenshots: true,
    screenshotsOnFail: opts.screenshotsOnFail,
    workers: opts.workers,
    swiftshader: opts.swiftshader,
  });

  const comparisonFiles = await generateRedGreenComparisons({
    baselineSummary,
    currentSummary,
    comparisonsDir: path.join(opts.outDir, 'comparisons'),
  });

  const finalReport = {
    generatedAt: new Date().toISOString(),
    outDir: opts.outDir,
    passed: currentSummary.passed,
    current: currentSummary,
    baseline: baselineSummary
      ? {
          label: baselineSummary.label,
          checkedSongs: baselineSummary.checkedSongs,
          passedSongs: baselineSummary.passedSongs,
          failedSongs: baselineSummary.failedSongs,
        }
      : null,
    comparisonImages: comparisonFiles,
  };

  const summaryOut = path.join(opts.outDir, 'summary.json');
  fs.writeFileSync(summaryOut, JSON.stringify(finalReport, null, 2));

  console.log('\n=== Headless Chrome CDP Live WebGL E2E Audit Summary ===');
  console.log(
    `Songs: ${currentSummary.passedSongs}/${currentSummary.checkedSongs} passed | ` +
      `Console errors: ${currentSummary.consoleErrors.length} | Network errors: ${currentSummary.failedRequests.length}`,
  );
  console.log(
    `WebGL: ${currentSummary.webglVerification?.width}x${currentSummary.webglVerification?.height} ` +
      `(antialias=${currentSummary.webglVerification?.antialias}, MAX_BACKING_PIXELS=${EXPECTED_MAX_BACKING_PIXELS})`,
  );
  console.log(`Report: ${summaryOut}`);
  if (comparisonFiles.length > 0) {
    console.log(`Red/Green comparisons (${comparisonFiles.length}): ${path.join(opts.outDir, 'comparisons')}`);
  }
  if (!currentSummary.passed) {
    console.error(`Failed songs: ${currentSummary.failedSongs.join(', ') || 'see console/network errors'}`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(`[audit_live_webgl] Fatal: ${err?.stack || err}`);
  process.exit(1);
});
