/* PianoVis Service Worker: persistent page score cache + manifest-driven freshness */
const SW_VERSION = '__PIANOVIS_SW_VERSION__';

const CACHE_PREFIX = 'pianovis-';
const STATIC_CACHE = `${CACHE_PREFIX}static-${SW_VERSION}`;
const PREVIEW_CACHE = `${CACHE_PREFIX}previews-v1`;
const AUDIO_CACHE = `${CACHE_PREFIX}audio-v1`;
const SCORE_CACHE = `${CACHE_PREFIX}scores-v1`;
const MODEL_CACHE = `${CACHE_PREFIX}models-v2`;
const I18N_CACHE = `${CACHE_PREFIX}i18n-${SW_VERSION}`;
const ACTIVE_CACHES = new Set([
  STATIC_CACHE,
  PREVIEW_CACHE,
  AUDIO_CACHE,
  SCORE_CACHE,
  MODEL_CACHE,
  I18N_CACHE,
]);

const PREVIEW_PATH = '/previews/song-previews.v1.bin';
const PREVIEW_META_URL = '/__pianovis_preview_meta__';
const VIOLIN_PREVIEW_PATH = '/previews/violin-previews.v1.bin';
const VIOLIN_PREVIEW_META_URL = '/__pianovis_violin_preview_meta__';
const GUITAR_PREVIEW_PATH = '/previews/guitar-previews.v1.bin';
const GUITAR_PREVIEW_META_URL = '/__pianovis_guitar_preview_meta__';
const DRUM_PREVIEW_PATH = '/previews/drum-previews.v1.bin';
const DRUM_PREVIEW_META_URL = '/__pianovis_drum_preview_meta__';
const AUDIO_META_URL = '/__pianovis_audio_meta__';
const MODEL_META_URL = '/__pianovis_model_meta__';
const MANIFEST_PATH = '/scores-manifest.json';
const MANIFEST_META_URL = '/__pianovis_scores_manifest_meta__';
const SCORE_LRU_META_URL = '/__pianovis_score_lru_meta__';

const NAV_TIMEOUT_MS = 3500;
const SCORE_TIMEOUT_MS = 2500;
const MANIFEST_TIMEOUT_MS = 4000;
const MANIFEST_SYNC_THROTTLE_MS = 10_000;

const MAX_STATIC_ENTRIES = 32;
const MAX_STATIC_ASSET_BYTES = 3_000_000;
const MAX_STATIC_TOTAL_BYTES = 8_000_000;
const MAX_MODEL_ASSET_BYTES = 15_000_000;
const MAX_MODEL_TOTAL_BYTES = 30_000_000;
let forceModelNetworkReload = false;
const MAX_SCORE_ENTRIES = 300;
const MAX_SCORE_BYTES = 45_000_000;

let scoreLruQueue = Promise.resolve();
let latestManifest = null;
let manifestSyncPromise = null;
let lastManifestSyncAt = 0;
let lastPageScoreUrls = [];

function getBaseOrigin() {
  if (typeof self !== 'undefined' && self.location && self.location.origin) {
    return self.location.origin;
  }
  return 'https://piano.ypw.io';
}

function isHashedStaticAsset(pathname) {
  return /^\/assets\/[^/]+\.(?:js|css)$/.test(pathname);
}

function isModelAssetPath(pathname) {
  return /^\/models\/(?:violin|guitar|drums|hands)\/[^/]+\.glb$/.test(pathname);
}

function isScoreJsonPath(pathname) {
  return /^\/(?:scores|violin-scores|guitar-scores|drum-scores)\/[^/]+\.json$/.test(pathname);
}

function isLocalizedCatalogJsonPath(pathname) {
  return /^\/i18n\/catalog\/[a-zA-Z-]+\/[a-z-]+\.json$/.test(pathname);
}

function isAudioAssetPath(pathname) {
  return /^\/audio\/(?:salamander\/[^/]+\.mp3|violin\/[^/]+\.mp3|guitar\/[^/]+\.mp3|drums\/[^/]+\.mp3|solfege\/[^/]+)$/.test(pathname);
}

function parseScorePathname(pathname) {
  const match = /^\/(scores|violin-scores|guitar-scores|drum-scores)\/([^/]+)\.json$/.exec(pathname);
  if (!match) return null;
  let id = match[2];
  try {
    id = decodeURIComponent(id);
  } catch {
    // Keep raw segment
  }
  const bucket =
    match[1] === 'violin-scores'
      ? 'violinScores'
      : match[1] === 'guitar-scores'
        ? 'guitarScores'
        : match[1] === 'drum-scores'
          ? 'drumScores'
          : 'scores';
  return {
    bucket,
    prefix: `/${match[1]}/`,
    id,
  };
}

function scoreIdFromPathname(pathname) {
  const parsed = parseScorePathname(pathname);
  return parsed ? parsed.id : null;
}

function normalizeScorePathname(rawUrl) {
  try {
    return new URL(rawUrl, getBaseOrigin()).pathname;
  } catch {
    return String(rawUrl || '').split(/[?#]/, 1)[0];
  }
}

function isNavigationPath(request, pathname) {
  return request.mode === 'navigate' || pathname === '/' || pathname === '/index.html';
}

function isCacheableResponse(pathname, response) {
  if (!response || response.status !== 200) {
    return false;
  }
  if (response.type && response.type !== 'basic' && response.type !== 'default') {
    return false;
  }
  const ct = (response.headers.get('content-type') || '').toLowerCase();

  if (pathname.endsWith('.js') || pathname.endsWith('.mjs')) {
    return (ct.includes('javascript') || ct.includes('ecmascript')) && !ct.includes('text/html');
  }
  if (pathname.endsWith('.css')) {
    return ct.includes('text/css') && !ct.includes('text/html');
  }
  if (pathname.endsWith('.json')) {
    return ct.includes('json') && !ct.includes('text/html');
  }
  if (pathname.endsWith('.glb')) {
    return (
      !ct.includes('text/html') &&
      (ct.includes('model/gltf-binary') || ct.includes('octet-stream'))
    );
  }
  if (pathname.endsWith('.bin')) {
    return !ct.includes('text/html') && ct.includes('octet-stream');
  }
  if (/\.(?:mp3|wav|ogg|m4a|flac)$/i.test(pathname)) {
    return !ct.includes('text/html') && (ct.includes('audio/') || ct.includes('octet-stream'));
  }
  return ct.includes('text/html');
}

async function fetchWithTimeout(input, init, timeoutMs) {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timerId);
  }
}

function isCacheableStaticSize(bytes) {
  return bytes > 0 && bytes <= MAX_STATIC_ASSET_BYTES;
}

async function putStaticBounded(cache, key, response) {
  const buf = await response.clone().arrayBuffer();
  const bytes = buf.byteLength;
  if (!isCacheableStaticSize(bytes)) {
    return false;
  }

  let existingBytes = 0;
  const keys = await cache.keys();
  const sizes = [];
  for (const req of keys) {
    const res = await cache.match(req);
    const len = res ? (await res.arrayBuffer()).byteLength : 0;
    existingBytes += len;
    sizes.push({ req, len, pathname: new URL(req.url).pathname });
  }

  let projected = existingBytes + bytes;
  let count = sizes.length + 1;
  for (const item of sizes) {
    if (count <= MAX_STATIC_ENTRIES && projected <= MAX_STATIC_TOTAL_BYTES) break;
    if (item.pathname === '/') continue;
    await cache.delete(item.req);
    projected -= item.len;
    count -= 1;
  }

  if (projected > MAX_STATIC_TOTAL_BYTES) {
    return false;
  }
  await cache.put(key, response);
  return true;
}

function extractShellAssetUrls(htmlText) {
  const urls = new Set();
  const attrRegex = /\b(?:src|href)=["'](\/assets\/[^"']+\.(?:js|css))["']/g;
  let match = attrRegex.exec(htmlText);
  while (match) {
    const assetUrl = match[1];
    if (!/^\/assets\/songMetaEn-/.test(assetUrl)) {
      urls.add(assetUrl);
    }
    match = attrRegex.exec(htmlText);
  }
  return [...urls];
}

async function warmAppShell() {
  const cache = await caches.open(STATIC_CACHE);
  const res = await fetch('/', { cache: 'no-cache', credentials: 'same-origin' });
  if (!isCacheableResponse('/index.html', res)) return;

  const htmlText = await res.clone().text();
  await cache.put('/', res);

  const assetUrls = extractShellAssetUrls(htmlText);
  await Promise.allSettled(
    assetUrls.map(async (assetUrl) => {
      const existing = await cache.match(assetUrl);
      if (existing) return;
      const assetRes = await fetch(assetUrl, { credentials: 'same-origin' });
      if (isCacheableResponse(assetUrl, assetRes)) {
        await putStaticBounded(cache, assetUrl, assetRes);
      }
    }),
  );
}

async function readScoreLruMeta(cache) {
  try {
    const metaRes = await cache.match(SCORE_LRU_META_URL);
    if (!metaRes) return [];
    const parsed = await metaRes.json();
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item.url === 'string' &&
        typeof item.bytes === 'number' &&
        Number.isFinite(item.bytes) &&
        item.bytes >= 0,
    );
  } catch {
    return [];
  }
}

async function writeScoreLruMeta(cache, entries) {
  const body = JSON.stringify(entries);
  await cache.put(
    SCORE_LRU_META_URL,
    new Response(body, {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
}

function isValidManifest(parsed) {
  return Boolean(
    parsed &&
      typeof parsed === 'object' &&
      parsed.scores &&
      typeof parsed.scores === 'object' &&
      !Array.isArray(parsed.scores),
  );
}

async function readStoredManifest(cache) {
  if (latestManifest && isValidManifest(latestManifest)) {
    return latestManifest;
  }
  try {
    const target = cache || (await caches.open(SCORE_CACHE));
    const res = await target.match(MANIFEST_META_URL);
    if (!res) return null;
    const parsed = await res.json();
    if (!isValidManifest(parsed)) return null;
    latestManifest = parsed;
    return parsed;
  } catch {
    return null;
  }
}

async function writeStoredManifest(cache, manifest) {
  latestManifest = manifest;
  await cache.put(
    MANIFEST_META_URL,
    new Response(JSON.stringify(manifest), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
}

async function readStoredPreviewHash(cache, metaUrl = PREVIEW_META_URL) {
  try {
    const res = await cache.match(metaUrl);
    if (!res) return null;
    const parsed = await res.json();
    return parsed && typeof parsed.hash === 'string' ? parsed.hash : null;
  } catch {
    return null;
  }
}

async function writeStoredPreviewHash(cache, hash, metaUrl = PREVIEW_META_URL) {
  if (!hash) return;
  await cache.put(
    metaUrl,
    new Response(JSON.stringify({ hash, ts: Date.now() }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
}

async function readStoredViolinPreviewHash(cache) {
  return readStoredPreviewHash(cache, VIOLIN_PREVIEW_META_URL);
}

async function writeStoredViolinPreviewHash(cache, hash) {
  return writeStoredPreviewHash(cache, hash, VIOLIN_PREVIEW_META_URL);
}

async function readStoredGuitarPreviewHash(cache) {
  return readStoredPreviewHash(cache, GUITAR_PREVIEW_META_URL);
}

async function writeStoredGuitarPreviewHash(cache, hash) {
  return writeStoredPreviewHash(cache, hash, GUITAR_PREVIEW_META_URL);
}

async function readStoredDrumPreviewHash(cache) {
  return readStoredPreviewHash(cache, DRUM_PREVIEW_META_URL);
}

async function writeStoredDrumPreviewHash(cache, hash) {
  return writeStoredPreviewHash(cache, hash, DRUM_PREVIEW_META_URL);
}

async function readStoredAudioHash(cache) {
  try {
    const target = cache || (await caches.open(AUDIO_CACHE));
    const res = await target.match(AUDIO_META_URL);
    if (!res) return null;
    const parsed = await res.json();
    return parsed && typeof parsed.hash === 'string' ? parsed.hash : null;
  } catch {
    return null;
  }
}

async function writeStoredAudioHash(cache, hash) {
  if (!hash) return;
  await cache.put(
    AUDIO_META_URL,
    new Response(JSON.stringify({ hash, ts: Date.now() }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
}

async function clearAudioCache(nextAudioHash) {
  await caches.delete(AUDIO_CACHE);
  if (nextAudioHash) {
    const audioCache = await caches.open(AUDIO_CACHE);
    await writeStoredAudioHash(audioCache, nextAudioHash);
  }
}

async function readStoredModelsHash(cache) {
  try {
    const target = cache || (await caches.open(MODEL_CACHE));
    const res = await target.match(MODEL_META_URL);
    if (!res) return null;
    const parsed = await res.json();
    return parsed && typeof parsed.hash === 'string' ? parsed.hash : null;
  } catch {
    return null;
  }
}

async function writeStoredModelsHash(cache, hash) {
  if (!hash) return;
  await cache.put(
    MODEL_META_URL,
    new Response(JSON.stringify({ hash, ts: Date.now() }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
}

async function clearModelCache(nextModelsHash) {
  await caches.delete(MODEL_CACHE);
  if (nextModelsHash) {
    const modelCache = await caches.open(MODEL_CACHE);
    await writeStoredModelsHash(modelCache, nextModelsHash);
  }
}

function isCacheableModelSize(bytes) {
  return bytes > 0 && bytes <= MAX_MODEL_ASSET_BYTES;
}

async function putModelBounded(cache, pathname, response) {
  const buf = await response.clone().arrayBuffer();
  const bytes = buf.byteLength;
  if (!isCacheableModelSize(bytes)) {
    return false;
  }

  let existingBytes = 0;
  const keys = await cache.keys();
  const sizes = [];
  for (const req of keys) {
    const reqPathname = new URL(req.url).pathname;
    if (reqPathname === MODEL_META_URL || reqPathname === pathname) continue;
    const res = await cache.match(req);
    const len = res ? (await res.arrayBuffer()).byteLength : 0;
    existingBytes += len;
    sizes.push({ req, len, pathname: reqPathname });
  }

  let projected = existingBytes + bytes;
  for (const item of sizes) {
    if (projected <= MAX_MODEL_TOTAL_BYTES) break;
    await cache.delete(item.req);
    projected -= item.len;
  }

  if (projected > MAX_MODEL_TOTAL_BYTES) {
    return false;
  }
  await cache.put(pathname, response);
  return true;
}

function runSerializedScoreLru(task) {
  scoreLruQueue = scoreLruQueue.then(task, task);
  return scoreLruQueue;
}

function getManifestHashForPathname(pathname, manifest) {
  const activeManifest = manifest !== undefined ? manifest : latestManifest;
  if (!activeManifest) return undefined;
  const parsed = parseScorePathname(pathname);
  if (!parsed) return undefined;
  if (parsed.bucket === 'violinScores') {
    const vMap =
      activeManifest.violinScores && typeof activeManifest.violinScores === 'object'
        ? activeManifest.violinScores
        : null;
    const hash = vMap && typeof vMap[parsed.id] === 'string'
      ? vMap[parsed.id]
      : activeManifest.scores && typeof activeManifest.scores[parsed.id] === 'string'
        ? activeManifest.scores[parsed.id]
        : undefined;
    return typeof hash === 'string' && hash ? hash : undefined;
  }
  if (parsed.bucket === 'guitarScores') {
    const gMap =
      activeManifest.guitarScores && typeof activeManifest.guitarScores === 'object'
        ? activeManifest.guitarScores
        : null;
    const hash = gMap && typeof gMap[parsed.id] === 'string'
      ? gMap[parsed.id]
      : activeManifest.scores && typeof activeManifest.scores[parsed.id] === 'string'
        ? activeManifest.scores[parsed.id]
        : undefined;
    return typeof hash === 'string' && hash ? hash : undefined;
  }
  if (parsed.bucket === 'drumScores') {
    const dMap =
      activeManifest.drumScores && typeof activeManifest.drumScores === 'object'
        ? activeManifest.drumScores
        : null;
    const hash = dMap && typeof dMap[parsed.id] === 'string'
      ? dMap[parsed.id]
      : activeManifest.scores && typeof activeManifest.scores[parsed.id] === 'string'
        ? activeManifest.scores[parsed.id]
        : undefined;
    return typeof hash === 'string' && hash ? hash : undefined;
  }
  if (!activeManifest.scores) return undefined;
  const hash = activeManifest.scores[parsed.id];
  return typeof hash === 'string' && hash ? hash : undefined;
}

async function putScoreWithLru(request, response, hash) {
  return runSerializedScoreLru(async () => {
    const buf = await response.clone().arrayBuffer();
    const bytes = buf.byteLength;
    if (bytes <= 0 || bytes > MAX_SCORE_BYTES) {
      return;
    }

    const cache = await caches.open(SCORE_CACHE);
    const keyUrl =
      typeof request === 'string'
        ? normalizeScorePathname(request)
        : new URL(request.url).pathname;
    const now = Date.now();
    const entries = (await readScoreLruMeta(cache)).filter((item) => item.url !== keyUrl);

    await cache.put(keyUrl, response);
    const record = { url: keyUrl, bytes, ts: now };
    const resolvedHash =
      typeof hash === 'string' && hash
        ? hash
        : getManifestHashForPathname(keyUrl);
    if (resolvedHash) {
      record.hash = resolvedHash;
    }
    entries.push(record);

    let totalBytes = entries.reduce((sum, item) => sum + item.bytes, 0);
    while (entries.length > MAX_SCORE_ENTRIES || totalBytes > MAX_SCORE_BYTES) {
      const oldest = entries.shift();
      if (!oldest) break;
      totalBytes -= oldest.bytes;
      await cache.delete(oldest.url);
    }

    await writeScoreLruMeta(cache, entries);
  });
}

async function touchScoreLru(request) {
  return runSerializedScoreLru(async () => {
    const cache = await caches.open(SCORE_CACHE);
    const keyUrl =
      typeof request === 'string'
        ? normalizeScorePathname(request)
        : new URL(request.url).pathname;
    const entries = await readScoreLruMeta(cache);
    const idx = entries.findIndex((item) => item.url === keyUrl);
    if (idx === -1) return;
    const [entry] = entries.splice(idx, 1);
    entry.ts = Date.now();
    entries.push(entry);
    await writeScoreLruMeta(cache, entries);
  });
}

function diffInvalidatedScoreUrls(prevManifest, nextManifest, lruEntries, cachedPathnames) {
  const invalidated = new Set();
  const prevScores = prevManifest && prevManifest.scores ? prevManifest.scores : {};
  const nextScores = nextManifest && nextManifest.scores ? nextManifest.scores : {};
  const hasPrevViolin = Boolean(
    prevManifest &&
      prevManifest.violinScores &&
      typeof prevManifest.violinScores === 'object' &&
      !Array.isArray(prevManifest.violinScores),
  );
  const hasNextViolin = Boolean(
    nextManifest &&
      nextManifest.violinScores &&
      typeof nextManifest.violinScores === 'object' &&
      !Array.isArray(nextManifest.violinScores),
  );
  const prevViolinScores = hasPrevViolin ? prevManifest.violinScores : {};
  const nextViolinScores = hasNextViolin ? nextManifest.violinScores : {};
  const hasPrevGuitar = Boolean(
    prevManifest &&
      prevManifest.guitarScores &&
      typeof prevManifest.guitarScores === 'object' &&
      !Array.isArray(prevManifest.guitarScores),
  );
  const hasNextGuitar = Boolean(
    nextManifest &&
      nextManifest.guitarScores &&
      typeof nextManifest.guitarScores === 'object' &&
      !Array.isArray(nextManifest.guitarScores),
  );
  const prevGuitarScores = hasPrevGuitar ? prevManifest.guitarScores : {};
  const nextGuitarScores = hasNextGuitar ? nextManifest.guitarScores : {};
  const hasPrevDrum = Boolean(
    prevManifest &&
      prevManifest.drumScores &&
      typeof prevManifest.drumScores === 'object' &&
      !Array.isArray(prevManifest.drumScores),
  );
  const hasNextDrum = Boolean(
    nextManifest &&
      nextManifest.drumScores &&
      typeof nextManifest.drumScores === 'object' &&
      !Array.isArray(nextManifest.drumScores),
  );
  const prevDrumScores = hasPrevDrum ? prevManifest.drumScores : {};
  const nextDrumScores = hasNextDrum ? nextManifest.drumScores : {};

  // 1. Compare previous manifest hashes against incoming manifest hashes.
  for (const id of Object.keys(prevScores)) {
    const nextHash = nextScores[id];
    if (typeof nextHash !== 'string' || nextHash !== prevScores[id]) {
      invalidated.add(`/scores/${id}.json`);
    }
  }
  for (const id of Object.keys(prevViolinScores)) {
    const nextHash = nextViolinScores[id];
    if (typeof nextHash !== 'string' || nextHash !== prevViolinScores[id]) {
      invalidated.add(`/violin-scores/${id}.json`);
    }
  }
  for (const id of Object.keys(prevGuitarScores)) {
    const nextHash = nextGuitarScores[id];
    if (typeof nextHash !== 'string' || nextHash !== prevGuitarScores[id]) {
      invalidated.add(`/guitar-scores/${id}.json`);
    }
  }
  for (const id of Object.keys(prevDrumScores)) {
    const nextHash = nextDrumScores[id];
    if (typeof nextHash !== 'string' || nextHash !== prevDrumScores[id]) {
      invalidated.add(`/drum-scores/${id}.json`);
    }
  }

  // 2. Inspect actual cached score entries (covers entries written before a manifest existed or with drifted hash).
  if (Array.isArray(lruEntries)) {
    for (const item of lruEntries) {
      const parsed = parseScorePathname(item.url);
      if (!parsed) continue;
      if (parsed.bucket === 'violinScores') {
        const nextHash = hasNextViolin ? nextViolinScores[parsed.id] : nextScores[parsed.id];
        if (hasNextViolin && typeof nextHash !== 'string') {
          invalidated.add(item.url);
        } else if (typeof nextHash === 'string' && item.hash && item.hash !== nextHash) {
          invalidated.add(item.url);
        }
        continue;
      }
      if (parsed.bucket === 'guitarScores') {
        const nextHash = hasNextGuitar ? nextGuitarScores[parsed.id] : nextScores[parsed.id];
        if (hasNextGuitar && typeof nextHash !== 'string') {
          invalidated.add(item.url);
        } else if (typeof nextHash === 'string' && item.hash && item.hash !== nextHash) {
          invalidated.add(item.url);
        }
        continue;
      }
      if (parsed.bucket === 'drumScores') {
        const nextHash = hasNextDrum ? nextDrumScores[parsed.id] : nextScores[parsed.id];
        if (hasNextDrum && typeof nextHash !== 'string') {
          invalidated.add(item.url);
        } else if (typeof nextHash === 'string' && item.hash && item.hash !== nextHash) {
          invalidated.add(item.url);
        }
        continue;
      }
      const nextHash = nextScores[parsed.id];
      if (typeof nextHash !== 'string') {
        invalidated.add(item.url);
      } else if (item.hash && item.hash !== nextHash) {
        invalidated.add(item.url);
      }
    }
  }

  if (Array.isArray(cachedPathnames)) {
    for (const pathname of cachedPathnames) {
      if (!isScoreJsonPath(pathname)) continue;
      const parsed = parseScorePathname(pathname);
      if (!parsed) continue;
      if (parsed.bucket === 'violinScores') {
        if (hasNextViolin && typeof nextViolinScores[parsed.id] !== 'string') {
          invalidated.add(pathname);
        }
        continue;
      }
      if (parsed.bucket === 'guitarScores') {
        if (hasNextGuitar && typeof nextGuitarScores[parsed.id] !== 'string') {
          invalidated.add(pathname);
        }
        continue;
      }
      if (parsed.bucket === 'drumScores') {
        if (hasNextDrum && typeof nextDrumScores[parsed.id] !== 'string') {
          invalidated.add(pathname);
        }
        continue;
      }
      const nextHash = nextScores[parsed.id];
      if (typeof nextHash !== 'string') {
        invalidated.add(pathname);
      }
    }
  }

  return [...invalidated];
}

async function applyManifestDiff(nextManifest, options) {
  const opts = options || {};
  const currentPageSet = new Set(
    Array.isArray(opts.currentPageUrls)
      ? opts.currentPageUrls.map((u) => normalizeScorePathname(u))
      : [],
  );

  let invalidatedUrls = [];
  let prevVersion = null;
  let prevPreviewsHash = null;
  let prevViolinPreviewsHash = null;
  let prevGuitarPreviewsHash = null;
  let prevDrumPreviewsHash = null;
  let prevAudioHash = null;
  let prevModelsHash = null;

  await runSerializedScoreLru(async () => {
    const cache = await caches.open(SCORE_CACHE);
    const prevManifest = await readStoredManifest(cache);
    prevVersion = prevManifest && typeof prevManifest.version === 'string' && prevManifest.version
      ? prevManifest.version
      : null;
    prevPreviewsHash = prevManifest && typeof prevManifest.previewsHash === 'string'
      ? prevManifest.previewsHash
      : null;
    prevViolinPreviewsHash = prevManifest && typeof prevManifest.violinPreviewsHash === 'string'
      ? prevManifest.violinPreviewsHash
      : null;
    prevGuitarPreviewsHash = prevManifest && typeof prevManifest.guitarPreviewsHash === 'string'
      ? prevManifest.guitarPreviewsHash
      : null;
    prevDrumPreviewsHash = prevManifest && typeof prevManifest.drumPreviewsHash === 'string'
      ? prevManifest.drumPreviewsHash
      : null;
    prevAudioHash = prevManifest && typeof prevManifest.audioHash === 'string'
      ? prevManifest.audioHash
      : null;
    prevModelsHash = prevManifest && typeof prevManifest.modelsHash === 'string'
      ? prevManifest.modelsHash
      : null;

    const lruEntries = await readScoreLruMeta(cache);
    const cacheKeys = await cache.keys();
    const cachedPathnames = cacheKeys.map((req) => new URL(req.url).pathname);

    invalidatedUrls = diffInvalidatedScoreUrls(
      prevManifest,
      nextManifest,
      lruEntries,
      cachedPathnames,
    );

    if (invalidatedUrls.length > 0) {
      const invalidatedSet = new Set(invalidatedUrls);
      const remainingEntries = lruEntries.filter((item) => !invalidatedSet.has(item.url));
      await Promise.all(invalidatedUrls.map((url) => cache.delete(url)));
      if (remainingEntries.length !== lruEntries.length) {
        await writeScoreLruMeta(cache, remainingEntries);
      }
    }

    await writeStoredManifest(cache, nextManifest);
  });

  // Notify all clients so in-memory song caches drop invalidated scores immediately.
  if (
    invalidatedUrls.length > 0 &&
    typeof self !== 'undefined' &&
    self.clients &&
    typeof self.clients.matchAll === 'function'
  ) {
    try {
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of clients) {
        client.postMessage({
          type: 'PIANOVIS_SCORES_INVALIDATED',
          urls: invalidatedUrls,
        });
      }
    } catch {
      // Ignore client broadcast errors
    }
  }

  // Refresh preview pack immediately if previewsHash changed.
  const nextPreviewsHash =
    typeof nextManifest.previewsHash === 'string' ? nextManifest.previewsHash : null;
  if (nextPreviewsHash && prevPreviewsHash && nextPreviewsHash !== prevPreviewsHash) {
    try {
      await refreshPreviewPackFromNetwork(nextPreviewsHash);
    } catch {
      // Ignore transient refresh failure; handlePreviewPack will retry on next request
    }
  }

  // Refresh violin preview pack immediately if violinPreviewsHash changed.
  const nextViolinPreviewsHash =
    typeof nextManifest.violinPreviewsHash === 'string' ? nextManifest.violinPreviewsHash : null;
  if (
    nextViolinPreviewsHash &&
    prevViolinPreviewsHash &&
    nextViolinPreviewsHash !== prevViolinPreviewsHash
  ) {
    try {
      await refreshViolinPreviewPackFromNetwork(nextViolinPreviewsHash);
    } catch {
      // Ignore transient refresh failure; handleViolinPreviewPack will retry on next request
    }
  }

  // Refresh guitar preview pack immediately if guitarPreviewsHash changed.
  const nextGuitarPreviewsHash =
    typeof nextManifest.guitarPreviewsHash === 'string' ? nextManifest.guitarPreviewsHash : null;
  if (
    nextGuitarPreviewsHash &&
    prevGuitarPreviewsHash &&
    nextGuitarPreviewsHash !== prevGuitarPreviewsHash
  ) {
    try {
      await refreshGuitarPreviewPackFromNetwork(nextGuitarPreviewsHash);
    } catch {
      // Ignore transient refresh failure; handleGuitarPreviewPack will retry on next request
    }
  }

  // Refresh drum preview pack immediately if drumPreviewsHash changed.
  const nextDrumPreviewsHash =
    typeof nextManifest.drumPreviewsHash === 'string' ? nextManifest.drumPreviewsHash : null;
  if (
    nextDrumPreviewsHash &&
    prevDrumPreviewsHash &&
    nextDrumPreviewsHash !== prevDrumPreviewsHash
  ) {
    try {
      await refreshDrumPreviewPackFromNetwork(nextDrumPreviewsHash);
    } catch {
      // Ignore transient refresh failure; handleDrumPreviewPack will retry on next request
    }
  }

  // Clear persistent audio cache immediately if audioHash changed.
  const nextAudioHash =
    typeof nextManifest.audioHash === 'string' ? nextManifest.audioHash : null;
  let audioHashChanged = false;
  if (nextAudioHash) {
    const audioCache = await caches.open(AUDIO_CACHE);
    const storedAudioHash = prevAudioHash || (await readStoredAudioHash(audioCache));
    if (storedAudioHash && storedAudioHash !== nextAudioHash) {
      await clearAudioCache(nextAudioHash);
      audioHashChanged = true;
      if (
        typeof self !== 'undefined' &&
        self.clients &&
        typeof self.clients.matchAll === 'function'
      ) {
        try {
          const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
          for (const client of clients) {
            client.postMessage({
              type: 'PIANOVIS_AUDIO_INVALIDATED',
              hash: nextAudioHash,
            });
          }
        } catch {
          // Ignore client broadcast errors
        }
      }
    } else if (!storedAudioHash) {
      await writeStoredAudioHash(audioCache, nextAudioHash);
    }
  }

  // Clear persistent 3D GLB model cache immediately if modelsHash changed.
  const nextModelsHash =
    typeof nextManifest.modelsHash === 'string' ? nextManifest.modelsHash : null;
  let modelsHashChanged = false;
  if (nextModelsHash) {
    const modelCache = await caches.open(MODEL_CACHE);
    const storedModelsHash = prevModelsHash || (await readStoredModelsHash(modelCache));
    if (storedModelsHash && storedModelsHash !== nextModelsHash) {
      await clearModelCache(nextModelsHash);
      modelsHashChanged = true;
      forceModelNetworkReload = true;
      if (
        typeof self !== 'undefined' &&
        self.clients &&
        typeof self.clients.matchAll === 'function'
      ) {
        try {
          const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
          for (const client of clients) {
            client.postMessage({
              type: 'PIANOVIS_MODELS_INVALIDATED',
              hash: nextModelsHash,
            });
          }
        } catch {
          // Ignore client broadcast errors
        }
      }
    } else if (!storedModelsHash) {
      await writeStoredModelsHash(modelCache, nextModelsHash);
    }
  }

  // Re-fetch affected scores that are currently visible on the active page.
  const refetchUrls = invalidatedUrls.filter((url) => {
    if (!currentPageSet.has(url)) return false;
    return Boolean(getManifestHashForPathname(url, nextManifest));
  });

  if (refetchUrls.length > 0 && typeof fetch === 'function') {
    await Promise.allSettled(
      refetchUrls.map(async (url) => {
        try {
          const res = await fetchWithTimeout(
            url,
            { cache: 'no-cache', credentials: 'same-origin' },
            SCORE_TIMEOUT_MS,
          );
          if (isCacheableResponse(url, res)) {
            const nextHash = getManifestHashForPathname(url, nextManifest);
            await putScoreWithLru(url, res, nextHash);
          }
        } catch {
          // Will be fetched lazily on next user action or prefetch pass
        }
      }),
    );
  }

  // Notify clients when the manifest version transitions so stale tabs reload cleanly.
  const nextVersion =
    typeof nextManifest.version === 'string' && nextManifest.version
      ? nextManifest.version
      : null;
  const versionChanged = Boolean(prevVersion && nextVersion && prevVersion !== nextVersion);
  if (
    versionChanged &&
    typeof self !== 'undefined' &&
    self.clients &&
    typeof self.clients.matchAll === 'function'
  ) {
    try {
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of clients) {
        client.postMessage({
          type: 'PIANOVIS_VERSION_UPDATED',
          version: nextVersion,
        });
      }
    } catch {
      // Ignore client broadcast errors
    }
  }

  return {
    invalidatedUrls,
    refetchedUrls: refetchUrls,
    versionChanged,
    previewsHashChanged: Boolean(nextPreviewsHash && prevPreviewsHash && nextPreviewsHash !== prevPreviewsHash),
    violinPreviewsHashChanged: Boolean(
      nextViolinPreviewsHash &&
        prevViolinPreviewsHash &&
        nextViolinPreviewsHash !== prevViolinPreviewsHash,
    ),
    guitarPreviewsHashChanged: Boolean(
      nextGuitarPreviewsHash &&
        prevGuitarPreviewsHash &&
        nextGuitarPreviewsHash !== prevGuitarPreviewsHash,
    ),
    drumPreviewsHashChanged: Boolean(
      nextDrumPreviewsHash &&
        prevDrumPreviewsHash &&
        nextDrumPreviewsHash !== prevDrumPreviewsHash,
    ),
    audioHashChanged,
    modelsHashChanged,
  };
}

async function syncScoresManifest(options) {
  const opts = options || {};
  if (Array.isArray(opts.currentPageUrls) && opts.currentPageUrls.length > 0) {
    lastPageScoreUrls = opts.currentPageUrls.map((u) => normalizeScorePathname(u));
  }
  const now = Date.now();
  if (!opts.force && now - lastManifestSyncAt < MANIFEST_SYNC_THROTTLE_MS && latestManifest) {
    return { skipped: true, invalidatedUrls: [] };
  }
  if (manifestSyncPromise) {
    return manifestSyncPromise;
  }

  manifestSyncPromise = (async () => {
    try {
      const response = await fetchWithTimeout(
        MANIFEST_PATH,
        { cache: 'no-cache', credentials: 'same-origin' },
        MANIFEST_TIMEOUT_MS,
      );
      if (!isCacheableResponse(MANIFEST_PATH, response)) {
        return { ok: false, invalidatedUrls: [] };
      }
      const parsed = await response.json();
      if (!isValidManifest(parsed)) {
        return { ok: false, invalidatedUrls: [] };
      }
      lastManifestSyncAt = Date.now();
      const result = await applyManifestDiff(parsed, {
        currentPageUrls:
          Array.isArray(opts.currentPageUrls) && opts.currentPageUrls.length > 0
            ? opts.currentPageUrls
            : lastPageScoreUrls,
      });
      return { ok: true, ...result };
    } catch {
      return { ok: false, invalidatedUrls: [] };
    } finally {
      manifestSyncPromise = null;
    }
  })();

  return manifestSyncPromise;
}

async function refreshPreviewPackFromNetwork(knownHash) {
  const cache = await caches.open(PREVIEW_CACHE);
  const response = await fetch(PREVIEW_PATH, {
    cache: 'no-cache',
    credentials: 'same-origin',
  });
  if (isCacheableResponse(PREVIEW_PATH, response)) {
    await cache.put(PREVIEW_PATH, response.clone());
    const manifest = await readStoredManifest();
    const resolvedHash =
      knownHash || (manifest && typeof manifest.previewsHash === 'string' ? manifest.previewsHash : null);
    if (resolvedHash) {
      await writeStoredPreviewHash(cache, resolvedHash);
    }
  }
  return response;
}

async function refreshViolinPreviewPackFromNetwork(knownHash) {
  const cache = await caches.open(PREVIEW_CACHE);
  const response = await fetch(VIOLIN_PREVIEW_PATH, {
    cache: 'no-cache',
    credentials: 'same-origin',
  });
  if (isCacheableResponse(VIOLIN_PREVIEW_PATH, response)) {
    await cache.put(VIOLIN_PREVIEW_PATH, response.clone());
    const manifest = await readStoredManifest();
    const resolvedHash =
      knownHash ||
      (manifest && typeof manifest.violinPreviewsHash === 'string'
        ? manifest.violinPreviewsHash
        : null);
    if (resolvedHash) {
      await writeStoredViolinPreviewHash(cache, resolvedHash);
    }
  }
  return response;
}

async function refreshGuitarPreviewPackFromNetwork(knownHash) {
  const cache = await caches.open(PREVIEW_CACHE);
  const response = await fetch(GUITAR_PREVIEW_PATH, {
    cache: 'no-cache',
    credentials: 'same-origin',
  });
  if (isCacheableResponse(GUITAR_PREVIEW_PATH, response)) {
    await cache.put(GUITAR_PREVIEW_PATH, response.clone());
    const manifest = await readStoredManifest();
    const resolvedHash =
      knownHash ||
      (manifest && typeof manifest.guitarPreviewsHash === 'string'
        ? manifest.guitarPreviewsHash
        : null);
    if (resolvedHash) {
      await writeStoredGuitarPreviewHash(cache, resolvedHash);
    }
  }
  return response;
}

async function refreshDrumPreviewPackFromNetwork(knownHash) {
  const cache = await caches.open(PREVIEW_CACHE);
  const response = await fetch(DRUM_PREVIEW_PATH, {
    cache: 'no-cache',
    credentials: 'same-origin',
  });
  if (isCacheableResponse(DRUM_PREVIEW_PATH, response)) {
    await cache.put(DRUM_PREVIEW_PATH, response.clone());
    const manifest = await readStoredManifest();
    const resolvedHash =
      knownHash ||
      (manifest && typeof manifest.drumPreviewsHash === 'string'
        ? manifest.drumPreviewsHash
        : null);
    if (resolvedHash) {
      await writeStoredDrumPreviewHash(cache, resolvedHash);
    }
  }
  return response;
}

async function handleNavigation(request) {
  const cache = await caches.open(STATIC_CACHE);
  try {
    const response = await fetchWithTimeout(
      request.url,
      { cache: 'no-cache', credentials: 'same-origin' },
      NAV_TIMEOUT_MS,
    );
    if (isCacheableResponse('/index.html', response)) {
      await cache.put('/', response.clone());
      return response;
    }
    const cachedShell = await cache.match('/');
    return cachedShell || response;
  } catch {
    const cachedShell = await cache.match('/');
    if (cachedShell) return cachedShell;
    throw new Error('Offline and no cached shell available');
  }
}

async function handleCacheFirstStatic(request, pathname) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (isCacheableResponse(pathname, response)) {
    await putStaticBounded(cache, request, response.clone());
  }
  return response;
}

async function handleModelAsset(request, pathname) {
  let cache = await caches.open(MODEL_CACHE);
  const [cached, storedHash, manifest] = await Promise.all([
    cache.match(pathname),
    readStoredModelsHash(cache),
    readStoredManifest(),
  ]);
  const manifestHash =
    manifest && typeof manifest.modelsHash === 'string' && manifest.modelsHash
      ? manifest.modelsHash
      : null;
  const hashMismatch = Boolean(manifestHash && storedHash && storedHash !== manifestHash);

  if (hashMismatch) {
    await clearModelCache(manifestHash);
    forceModelNetworkReload = true;
    cache = await caches.open(MODEL_CACHE);
  } else if (cached && !forceModelNetworkReload) {
    return cached;
  }

  const response = await fetch(request, {
    cache: 'no-cache',
    credentials: 'same-origin',
  });
  if (isCacheableResponse(pathname, response)) {
    const stored = await putModelBounded(cache, pathname, response.clone());
    if (stored) {
      forceModelNetworkReload = false;
      const hashToStore = manifestHash || storedHash;
      if (hashToStore) {
        await writeStoredModelsHash(cache, hashToStore);
      }
    }
  }
  return response;
}

async function handleAudioAsset(request, pathname) {
  let cache = await caches.open(AUDIO_CACHE);
  const [cached, storedHash, manifest] = await Promise.all([
    cache.match(pathname),
    readStoredAudioHash(cache),
    readStoredManifest(),
  ]);
  const manifestHash =
    manifest && typeof manifest.audioHash === 'string' && manifest.audioHash
      ? manifest.audioHash
      : null;
  const hashMismatch = Boolean(manifestHash && storedHash && storedHash !== manifestHash);

  if (hashMismatch) {
    await clearAudioCache(manifestHash);
    cache = await caches.open(AUDIO_CACHE);
  } else if (cached) {
    return cached;
  }

  const response = await fetch(request, {
    cache: 'no-cache',
    credentials: 'same-origin',
  });
  if (isCacheableResponse(pathname, response)) {
    await cache.put(pathname, response.clone());
    const hashToStore = manifestHash || storedHash;
    if (hashToStore) {
      await writeStoredAudioHash(cache, hashToStore);
    }
  }
  return response;
}

async function handlePreviewPack(event) {
  const cache = await caches.open(PREVIEW_CACHE);
  const [cached, storedHash, manifest] = await Promise.all([
    cache.match(PREVIEW_PATH),
    readStoredPreviewHash(cache),
    readStoredManifest(),
  ]);
  const manifestHash =
    manifest && typeof manifest.previewsHash === 'string' ? manifest.previewsHash : null;
  const hashMismatch = Boolean(cached && manifestHash && storedHash && storedHash !== manifestHash);

  const networkPromise = refreshPreviewPackFromNetwork(manifestHash).catch(() => null);

  if (cached && !hashMismatch) {
    event.waitUntil(networkPromise);
    return cached;
  }

  const networkResponse = await networkPromise;
  if (networkResponse) return networkResponse;
  if (cached) return cached;
  return Response.error();
}

async function handleViolinPreviewPack(event) {
  const cache = await caches.open(PREVIEW_CACHE);
  const [cached, storedHash, manifest] = await Promise.all([
    cache.match(VIOLIN_PREVIEW_PATH),
    readStoredViolinPreviewHash(cache),
    readStoredManifest(),
  ]);
  const manifestHash =
    manifest && typeof manifest.violinPreviewsHash === 'string'
      ? manifest.violinPreviewsHash
      : null;
  const hashMismatch = Boolean(cached && manifestHash && storedHash && storedHash !== manifestHash);

  const networkPromise = refreshViolinPreviewPackFromNetwork(manifestHash).catch(() => null);

  if (cached && !hashMismatch) {
    event.waitUntil(networkPromise);
    return cached;
  }

  const networkResponse = await networkPromise;
  if (networkResponse) return networkResponse;
  if (cached) return cached;
  return Response.error();
}

async function handleGuitarPreviewPack(event) {
  const cache = await caches.open(PREVIEW_CACHE);
  const [cached, storedHash, manifest] = await Promise.all([
    cache.match(GUITAR_PREVIEW_PATH),
    readStoredGuitarPreviewHash(cache),
    readStoredManifest(),
  ]);
  const manifestHash =
    manifest && typeof manifest.guitarPreviewsHash === 'string'
      ? manifest.guitarPreviewsHash
      : null;
  const hashMismatch = Boolean(cached && manifestHash && storedHash && storedHash !== manifestHash);

  const networkPromise = refreshGuitarPreviewPackFromNetwork(manifestHash).catch(() => null);

  if (cached && !hashMismatch) {
    event.waitUntil(networkPromise);
    return cached;
  }

  const networkResponse = await networkPromise;
  if (networkResponse) return networkResponse;
  if (cached) return cached;
  return Response.error();
}

async function handleDrumPreviewPack(event) {
  const cache = await caches.open(PREVIEW_CACHE);
  const [cached, storedHash, manifest] = await Promise.all([
    cache.match(DRUM_PREVIEW_PATH),
    readStoredDrumPreviewHash(cache),
    readStoredManifest(),
  ]);
  const manifestHash =
    manifest && typeof manifest.drumPreviewsHash === 'string'
      ? manifest.drumPreviewsHash
      : null;
  const hashMismatch = Boolean(cached && manifestHash && storedHash && storedHash !== manifestHash);

  const networkPromise = refreshDrumPreviewPackFromNetwork(manifestHash).catch(() => null);

  if (cached && !hashMismatch) {
    event.waitUntil(networkPromise);
    return cached;
  }

  const networkResponse = await networkPromise;
  if (networkResponse) return networkResponse;
  if (cached) return cached;
  return Response.error();
}

async function handleLocalizedCatalogJson(request, pathname) {
  const cache = await caches.open(I18N_CACHE);
  const cached = await cache.match(pathname);
  if (cached) {
    return cached;
  }
  try {
    const response = await fetchWithTimeout(
      request,
      { cache: 'no-cache', credentials: 'same-origin' },
      MANIFEST_TIMEOUT_MS,
    );
    if (isCacheableResponse(pathname, response)) {
      await cache.put(pathname, response.clone());
    }
    return response;
  } catch {
    return Response.error();
  }
}

async function handleScoreJson(event, pathname) {
  const cache = await caches.open(SCORE_CACHE);
  const cached = await cache.match(pathname);
  const manifest = await readStoredManifest(cache);
  const expectedHash = getManifestHashForPathname(pathname, manifest);

  let isStale = false;
  if (cached && expectedHash) {
    const lruEntries = await readScoreLruMeta(cache);
    const meta = lruEntries.find((item) => item.url === pathname);
    if (meta && meta.hash && meta.hash !== expectedHash) {
      isStale = true;
    }
  }

  // Cache-first for scores: manifest sync handles hash-based invalidation proactively.
  if (cached && !isStale) {
    event.waitUntil(touchScoreLru(event.request));
    return cached;
  }

  try {
    const response = await fetchWithTimeout(
      event.request,
      { cache: 'no-cache', credentials: 'same-origin' },
      SCORE_TIMEOUT_MS,
    );
    if (response.status === 304 && cached) {
      event.waitUntil(touchScoreLru(event.request));
      return cached;
    }
    if (isCacheableResponse(pathname, response)) {
      event.waitUntil(putScoreWithLru(event.request, response.clone(), expectedHash));
      return response;
    }
    if (cached) {
      event.waitUntil(touchScoreLru(event.request));
      return cached;
    }
    return response;
  } catch {
    if (cached) {
      event.waitUntil(touchScoreLru(event.request));
      return cached;
    }
    return Response.error();
  }
}

if (typeof self !== 'undefined' && typeof self.addEventListener === 'function') {
  self.addEventListener('install', (event) => {
    event.waitUntil(
      warmAppShell()
        .catch(() => undefined)
        .finally(() => self.skipWaiting()),
    );
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil(
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((key) => key.startsWith(CACHE_PREFIX) && !ACTIVE_CACHES.has(key))
              .map((key) => caches.delete(key)),
          ),
        )
        .then(() => self.clients.claim())
        .then(() => syncScoresManifest({ force: true }).catch(() => undefined)),
    );
  });

  self.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;

    if (data.type === 'PIANOVIS_SYNC_MANIFEST') {
      const syncPromise = syncScoresManifest({
        force: Boolean(data.force),
        currentPageUrls: Array.isArray(data.currentPageUrls) ? data.currentPageUrls : undefined,
      }).then((result) => {
        if (event.ports && event.ports[0]) {
          event.ports[0].postMessage(result);
        }
      });
      event.waitUntil(syncPromise);
    }
  });

  self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    const { pathname } = url;
    if (
      pathname === '/sw.js' ||
      pathname === MANIFEST_PATH ||
      pathname === '/data.pianodb' ||
      pathname.startsWith('/library/') ||
      pathname.startsWith('/api/') ||
      pathname === '/privacy-policy.html' ||
      pathname === '/support.html' ||
      /\.(?:pianodb|sqlite|db)$/i.test(pathname)
    ) {
      return;
    }

    if (isNavigationPath(request, pathname)) {
      event.respondWith(handleNavigation(request));
      return;
    }

    if (isHashedStaticAsset(pathname)) {
      event.respondWith(handleCacheFirstStatic(request, pathname));
      return;
    }

    if (isModelAssetPath(pathname)) {
      event.respondWith(handleModelAsset(request, pathname));
      return;
    }

    if (isAudioAssetPath(pathname)) {
      event.respondWith(handleAudioAsset(request, pathname));
      return;
    }

    if (pathname === PREVIEW_PATH) {
      event.respondWith(handlePreviewPack(event));
      return;
    }

    if (pathname === VIOLIN_PREVIEW_PATH) {
      event.respondWith(handleViolinPreviewPack(event));
      return;
    }

    if (pathname === GUITAR_PREVIEW_PATH) {
      event.respondWith(handleGuitarPreviewPack(event));
      return;
    }

    if (pathname === DRUM_PREVIEW_PATH) {
      event.respondWith(handleDrumPreviewPack(event));
      return;
    }

    if (isLocalizedCatalogJsonPath(pathname)) {
      event.respondWith(handleLocalizedCatalogJson(request, pathname));
      return;
    }

    if (isScoreJsonPath(pathname)) {
      event.respondWith(handleScoreJson(event, pathname));
    }
  });
}
