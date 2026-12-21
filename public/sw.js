/* PianoVis lightweight Service Worker (strictly bounded < 5 MB cache budget) */
const SW_VERSION = '__PIANOVIS_SW_VERSION__';

const CACHE_PREFIX = 'pianovis-';
const STATIC_CACHE = `${CACHE_PREFIX}static-${SW_VERSION}`;
const PREVIEW_CACHE = `${CACHE_PREFIX}previews-${SW_VERSION}`;
const SCORE_CACHE = `${CACHE_PREFIX}scores-${SW_VERSION}`;
const ACTIVE_CACHES = new Set([STATIC_CACHE, PREVIEW_CACHE, SCORE_CACHE]);

const PREVIEW_PATH = '/previews/song-previews.v1.bin';
const SCORE_LRU_META_URL = '/__pianovis_score_lru_meta__';

const NAV_TIMEOUT_MS = 3500;
const SCORE_TIMEOUT_MS = 4000;
const MAX_STATIC_ENTRIES = 32;
const MAX_STATIC_ASSET_BYTES = 900_000;
const MAX_STATIC_TOTAL_BYTES = 2_000_000;
const MAX_SCORE_ENTRIES = 25;
const MAX_SCORE_BYTES = 1_500_000;

let scoreLruQueue = Promise.resolve();

function isHashedStaticAsset(pathname) {
  return (
    /^\/assets\/[^/]+\.(?:js|css)$/.test(pathname) ||
    /^\/models\/hands\/[^/]+\.glb$/.test(pathname)
  );
}

function isScoreJsonPath(pathname) {
  return /^\/scores\/[^/]+\.json$/.test(pathname);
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
    if (!/^\/assets\/(?:catalog-data|songMetaEn)-/.test(assetUrl)) {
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

function runSerializedScoreLru(task) {
  scoreLruQueue = scoreLruQueue.then(task, task);
  return scoreLruQueue;
}

async function putScoreWithLru(request, response) {
  return runSerializedScoreLru(async () => {
    const buf = await response.clone().arrayBuffer();
    const bytes = buf.byteLength;
    if (bytes <= 0 || bytes > MAX_SCORE_BYTES) {
      return;
    }

    const cache = await caches.open(SCORE_CACHE);
    const keyUrl = new URL(request.url).pathname;
    const now = Date.now();
    const entries = (await readScoreLruMeta(cache)).filter((item) => item.url !== keyUrl);

    await cache.put(keyUrl, response);
    entries.push({ url: keyUrl, bytes, ts: now });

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
    const keyUrl = new URL(request.url).pathname;
    const entries = await readScoreLruMeta(cache);
    const idx = entries.findIndex((item) => item.url === keyUrl);
    if (idx === -1) return;
    const [entry] = entries.splice(idx, 1);
    entry.ts = Date.now();
    entries.push(entry);
    await writeScoreLruMeta(cache, entries);
  });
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

async function handlePreviewPack(event) {
  const cache = await caches.open(PREVIEW_CACHE);
  const cached = await cache.match(PREVIEW_PATH);

  const networkPromise = fetch(event.request)
    .then(async (response) => {
      if (isCacheableResponse(PREVIEW_PATH, response)) {
        await cache.put(PREVIEW_PATH, response.clone());
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    event.waitUntil(networkPromise);
    return cached;
  }

  const networkResponse = await networkPromise;
  if (networkResponse) return networkResponse;
  return Response.error();
}

async function handleScoreJson(event, pathname) {
  const cache = await caches.open(SCORE_CACHE);
  try {
    const response = await fetchWithTimeout(
      event.request,
      { credentials: 'same-origin' },
      SCORE_TIMEOUT_MS,
    );
    if (isCacheableResponse(pathname, response)) {
      event.waitUntil(putScoreWithLru(event.request, response.clone()));
      return response;
    }
    const cached = await cache.match(pathname);
    if (cached) {
      event.waitUntil(touchScoreLru(event.request));
      return cached;
    }
    return response;
  } catch {
    const cached = await cache.match(pathname);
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
        .then(() => self.clients.claim()),
    );
  });

  self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    const { pathname } = url;
    if (
      pathname === '/sw.js' ||
      pathname.startsWith('/api/') ||
      pathname.startsWith('/audio/')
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

    if (pathname === PREVIEW_PATH) {
      event.respondWith(handlePreviewPack(event));
      return;
    }

    if (isScoreJsonPath(pathname)) {
      event.respondWith(handleScoreJson(event, pathname));
    }
  });
}
