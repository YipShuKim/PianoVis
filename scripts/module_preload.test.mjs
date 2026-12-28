import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const SRC_DIR = fileURLToPath(new URL('../src/', import.meta.url));
const ROOT_DIR = fileURLToPath(new URL('../', import.meta.url));

const { outputFiles } = await build({
  stdin: {
    resolveDir: SRC_DIR,
    contents: `
      export {
        HAND_MODEL_URLS,
        RELOAD_COOLDOWN_MS,
        PlayerModuleReloadingError,
        isPlayerModuleReloadingError,
        isDynamicImportError,
        isNetworkLoadError,
        isSaveDataEnabled,
        formatPlayerLoadError,
        getReloadGuardKey,
        trySelfHealReload,
        getCachedPlayerModule,
        resetPlayerModuleCacheForTest,
        preloadHandModels,
        preloadPlayerAssets,
        loadPlayerModule,
        scheduleIdlePlayerPreload,
        installModulePreloadErrorHandler,
        prefetchPageScores,
        fetchScoreJsonCached,
        prefetchSingleScore,
        prefetchSalamanderAudio,
        onScoresInvalidated,
        SCORE_CACHE_NAME,
        AUDIO_CACHE_NAME,
        SALAMANDER_AUDIO_URLS,
        SCORE_LRU_META_URL,
        SCORES_MANIFEST_URL,
        PAGE_SCORE_PREFETCH_CONCURRENCY,
        MAX_SCORE_CACHE_ENTRIES,
        MAX_SCORE_CACHE_BYTES,
      } from './utils/modulePreload';
      export {
        SONG_CATALOG,
        loadSongBySlug,
        invalidateLoadedScoreCache,
      } from './data/songCatalog';
    `,
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  plugins: [{
    name: 'test-piano-module',
    setup(builder) {
      builder.onResolve({ filter: /\/components\/VisualizerPage$/ }, () => ({
        path: 'data:text/javascript,export const VisualizerPage = () => null',
        external: true,
      }));
    },
  }],
});

const mod = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
);

test('idle piano import overlaps worker startup and a click reuses it before media warmup', async () => {
  const windowBefore = globalThis.window;
  const navBefore = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const fetchBefore = globalThis.fetch;
  const worker = new EventTarget();
  worker.ready = new Promise(() => {});
  let idle;
  let requests = 0;
  mod.resetPlayerModuleCacheForTest();
  try {
    globalThis.window = { setTimeout, clearTimeout, requestIdleCallback(cb) { idle = cb; return 1; } };
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { serviceWorker: worker } });
    globalThis.fetch = async () => { requests++; return new Response(''); };
    mod.scheduleIdlePlayerPreload({ saveData: true });
    assert.equal(idle, undefined);
    const cancel = mod.scheduleIdlePlayerPreload({ waitForServiceWorker: true });
    idle();
    const player = await mod.loadPlayerModule({ loader: async () => { throw new Error('duplicate import'); } });
    assert.equal(typeof player.VisualizerPage, 'function');
    assert.equal(requests, 0);
    cancel();
    worker.dispatchEvent(new Event('controllerchange'));
    await new Promise((done) => setImmediate(done));
    assert.equal(requests, 0, 'leaving the library cancels pending media downloads');
  } finally {
    if (windowBefore === undefined) delete globalThis.window;
    else globalThis.window = windowBefore;
    if (navBefore) Object.defineProperty(globalThis, 'navigator', navBefore);
    else delete globalThis.navigator;
    globalThis.fetch = fetchBefore;
    mod.resetPlayerModuleCacheForTest();
  }
});

function createMemoryStorage() {
  const map = new Map();
  return {
    map,
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

test('isDynamicImportError recognizes Safari, Chrome, Firefox, and Vite preload errors', () => {
  const positiveSamples = [
    new TypeError('Importing a module script failed.'),
    new TypeError('Failed to fetch dynamically imported module: https://piano.ypw.io/assets/VisualizerPage-abc.js'),
    new TypeError('error loading dynamically imported module: https://piano.ypw.io/assets/VisualizerPage-abc.js'),
    new Error('Unable to preload CSS for /assets/VisualizerPage-abc.css'),
    new Error('Expected a JavaScript module script but the server responded with a MIME type of "text/html".'),
    { payload: new TypeError('Importing a module script failed.') },
  ];
  for (const sample of positiveSamples) {
    assert.equal(mod.isDynamicImportError(sample), true, `expected match for ${JSON.stringify(sample)}`);
  }

  const negativeSamples = [
    new Error('乐谱未找到：unknown'),
    new Error('AudioContext was not allowed to start'),
    null,
    undefined,
  ];
  for (const sample of negativeSamples) {
    assert.equal(mod.isDynamicImportError(sample), false);
  }
});

test('trySelfHealReload enforces 15s per-path cooldown and skips offline or broken storage', () => {
  const storage = createMemoryStorage();
  let reloads = 0;
  const reload = () => {
    reloads += 1;
  };

  // First attempt reloads and records timestamp
  assert.equal(
    mod.trySelfHealReload({
      pathname: '/song/qing-hua-ci',
      now: 10_000,
      storage,
      reload,
      online: true,
    }),
    true,
  );
  assert.equal(reloads, 1);

  // Within 15s cooldown on same path: blocked (prevents infinite reload loops)
  assert.equal(
    mod.trySelfHealReload({
      pathname: '/song/qing-hua-ci/',
      now: 10_000 + mod.RELOAD_COOLDOWN_MS - 1,
      storage,
      reload,
      online: true,
    }),
    false,
  );
  assert.equal(reloads, 1);

  // Different song path is tracked independently
  assert.equal(
    mod.trySelfHealReload({
      pathname: '/song/river-flows-in-you',
      now: 12_000,
      storage,
      reload,
      online: true,
    }),
    true,
  );
  assert.equal(reloads, 2);

  // After cooldown expires on original path: allowed again
  assert.equal(
    mod.trySelfHealReload({
      pathname: '/song/qing-hua-ci',
      now: 10_000 + mod.RELOAD_COOLDOWN_MS,
      storage,
      reload,
      online: true,
    }),
    true,
  );
  assert.equal(reloads, 3);

  // Offline never triggers reload
  assert.equal(
    mod.trySelfHealReload({
      pathname: '/song/offline-song',
      now: 50_000,
      storage,
      reload,
      online: false,
    }),
    false,
  );
  assert.equal(reloads, 3);

  // Broken storage (private mode throwing QuotaExceededError) must not reload
  const throwingStorage = {
    getItem() {
      return null;
    },
    setItem() {
      throw new Error('QuotaExceededError');
    },
  };
  assert.equal(
    mod.trySelfHealReload({
      pathname: '/song/private-mode',
      now: 60_000,
      storage: throwingStorage,
      reload,
      online: true,
    }),
    false,
  );
  assert.equal(reloads, 3);
});

test('loadPlayerModule caches resolved module, retries once on transient failure, and self-heals on persistent stale hash', async () => {
  mod.resetPlayerModuleCacheForTest();
  const fakeModule = { VisualizerPage: () => null };

  // 1. Transient failure succeeds on automatic 1-time retry
  let calls = 0;
  const loaded = await mod.loadPlayerModule({
    retryDelayMs: 5,
    online: true,
    loader: async () => {
      calls += 1;
      if (calls === 1) {
        throw new TypeError('Importing a module script failed.');
      }
      return fakeModule;
    },
  });
  assert.equal(loaded, fakeModule);
  assert.equal(calls, 2);
  assert.equal(mod.getCachedPlayerModule(), fakeModule);

  // Subsequent call hits in-memory cache immediately with 0 loader invocations
  const cached = await mod.loadPlayerModule({
    loader: async () => {
      calls += 1;
      return fakeModule;
    },
  });
  assert.equal(cached, fakeModule);
  assert.equal(calls, 2);

  // 2. Persistent stale-hash failure triggers 1 self-healing reload, then stops within cooldown
  mod.resetPlayerModuleCacheForTest();
  const storage = createMemoryStorage();
  let reloadCount = 0;
  let staleCalls = 0;

  await assert.rejects(
    () =>
      mod.loadPlayerModule({
        retryDelayMs: 5,
        online: true,
        selfHealOptions: {
          pathname: '/song/canon-in-d',
          now: 100_000,
          storage,
          reload: () => {
            reloadCount += 1;
          },
        },
        loader: async () => {
          staleCalls += 1;
          throw new TypeError('Importing a module script failed.');
        },
      }),
    (err) => mod.isPlayerModuleReloadingError(err),
  );
  assert.equal(staleCalls, 2);
  assert.equal(reloadCount, 1);

  // Calling again inside cooldown must NOT reload a second time and must surface the error for friendly UI display
  await assert.rejects(
    () =>
      mod.loadPlayerModule({
        retryDelayMs: 5,
        online: true,
        selfHealOptions: {
          pathname: '/song/canon-in-d',
          now: 105_000,
          storage,
          reload: () => {
            reloadCount += 1;
          },
        },
        loader: async () => {
          staleCalls += 1;
          throw new TypeError('Importing a module script failed.');
        },
      }),
    (err) => !mod.isPlayerModuleReloadingError(err) && mod.isDynamicImportError(err),
  );
  assert.equal(reloadCount, 1);

  // 3. Offline failure skips reload and surfaces error cleanly
  mod.resetPlayerModuleCacheForTest();
  await assert.rejects(
    () =>
      mod.loadPlayerModule({
        retryDelayMs: 5,
        online: false,
        selfHealOptions: {
          pathname: '/song/offline-case',
          now: 200_000,
          storage,
          reload: () => {
            reloadCount += 1;
          },
        },
        loader: async () => {
          throw new TypeError('Importing a module script failed.');
        },
      }),
    (err) => !mod.isPlayerModuleReloadingError(err),
  );
  assert.equal(reloadCount, 1);
});

test('formatPlayerLoadError never exposes raw module import error strings in zh or en', () => {
  const safariErr = new TypeError('Importing a module script failed.');
  const chromeErr = new TypeError('Failed to fetch dynamically imported module: /assets/VisualizerPage-123.js');

  for (const lang of ['zh', 'en']) {
    for (const offline of [true, false]) {
      const msg1 = mod.formatPlayerLoadError(safariErr, { lang, offline });
      const msg2 = mod.formatPlayerLoadError(chromeErr, { lang, offline });
      for (const msg of [msg1, msg2]) {
        assert.ok(msg.length > 10);
        assert.ok(!/importing a module script failed/i.test(msg), `raw Safari error leaked: ${msg}`);
        assert.ok(!/dynamically imported module/i.test(msg), `raw Chrome error leaked: ${msg}`);
      }
    }
  }
});

test('isSaveDataEnabled respects navigator.connection.saveData and preloadHandModels rejects HTML fallback', async () => {
  assert.equal(mod.isSaveDataEnabled({ connection: { saveData: true } }), true);
  assert.equal(mod.isSaveDataEnabled({ connection: { saveData: false } }), false);
  assert.equal(mod.isSaveDataEnabled({}), false);

  mod.resetPlayerModuleCacheForTest();
  const htmlFallbackOk = await mod.preloadHandModels(async () => ({
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }),
    arrayBuffer: async () => new ArrayBuffer(16),
  }));
  assert.equal(htmlFallbackOk, false);

  const validGlbOk = await mod.preloadHandModels(async () => ({
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'model/gltf-binary' }),
    arrayBuffer: async () => new ArrayBuffer(16),
  }));
  assert.equal(validGlbOk, true);
});

function createMemoryCacheStorage() {
  const stores = new Map();
  function openStore(name) {
    if (!stores.has(name)) stores.set(name, new Map());
    const bucket = stores.get(name);
    return {
      async match(req) {
        const key = typeof req === 'string' ? new URL(req, 'https://piano.ypw.io').pathname : new URL(req.url).pathname;
        const val = bucket.get(key);
        return val ? val.clone() : undefined;
      },
      async put(req, res) {
        const key = typeof req === 'string' ? new URL(req, 'https://piano.ypw.io').pathname : new URL(req.url).pathname;
        bucket.set(key, res.clone());
      },
      async delete(req) {
        const key = typeof req === 'string' ? new URL(req, 'https://piano.ypw.io').pathname : new URL(req.url).pathname;
        return bucket.delete(key);
      },
      async keys() {
        return [...bucket.keys()].map((k) => new Request(`https://piano.ypw.io${k}`));
      },
    };
  }
  return {
    stores,
    caches: {
      open: async (name) => openStore(name),
      keys: async () => [...stores.keys()],
      delete: async (name) => stores.delete(name),
    },
  };
}

function loadSwSandbox(options = {}) {
  const swSource = fs.readFileSync(`${ROOT_DIR}/public/sw.js`, 'utf8');
  assert.ok(swSource.includes('__PIANOVIS_SW_VERSION__'), 'sw.js must keep version placeholder');
  const { stores, caches } = options.cacheStorage ?? createMemoryCacheStorage();
  const postedMessages = [];

  const sandbox = {
    URL,
    Request,
    Response,
    Headers,
    AbortController,
    setTimeout,
    clearTimeout,
    Date,
    Promise,
    Set,
    Map,
    Array,
    Object,
    JSON,
    Number,
    Boolean,
    String,
    caches,
    fetch: options.fetch,
    self: {
      location: { origin: 'https://piano.ypw.io' },
      clients: {
        matchAll: async () => [
          {
            postMessage(msg) {
              postedMessages.push(msg);
            },
          },
        ],
      },
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(
    `${swSource}\nglobalThis.__swTest = {
      isCacheableResponse,
      extractShellAssetUrls,
      putStaticBounded,
      putScoreWithLru,
      readScoreLruMeta,
      readStoredManifest,
      writeStoredManifest,
      readStoredPreviewHash,
      readStoredAudioHash,
      clearAudioCache,
      applyManifestDiff,
      syncScoresManifest,
      handleScoreJson,
      handlePreviewPack,
      handleAudioAsset,
      STATIC_CACHE,
      PREVIEW_CACHE,
      AUDIO_CACHE,
      SCORE_CACHE,
      PREVIEW_PATH,
      MANIFEST_PATH,
      SCORE_TIMEOUT_MS,
      MAX_STATIC_ASSET_BYTES,
      MAX_STATIC_TOTAL_BYTES,
      MAX_SCORE_ENTRIES,
      MAX_SCORE_BYTES,
      isHashedStaticAsset,
      isScoreJsonPath,
      isAudioAssetPath,
    };`,
    sandbox,
  );
  return { sw: sandbox.__swTest, caches, stores, postedMessages };
}

test('public/sw.js validates MIME strictly, uses stable pianovis-scores-v1 bucket, and enforces 300-song / 45MB LRU', async () => {
  const { sw, caches } = loadSwSandbox();

  // Stable persistent cache bucket & expanded budget
  assert.equal(sw.SCORE_CACHE, 'pianovis-scores-v1');
  assert.equal(sw.MAX_SCORE_ENTRIES, 300);
  assert.equal(sw.MAX_SCORE_BYTES, 45_000_000);
  assert.equal(sw.SCORE_TIMEOUT_MS, 2500);

  // 1. Strict MIME checks: never cache text/html SPA fallback for .js/.css/.json/.glb/.bin
  const htmlResp = new Response('<!doctype html>', {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
  assert.equal(sw.isCacheableResponse('/assets/VisualizerPage-abc.js', htmlResp), false);
  assert.equal(sw.isCacheableResponse('/assets/index-abc.css', htmlResp), false);
  assert.equal(sw.isCacheableResponse('/scores/canon.json', htmlResp), false);
  assert.equal(sw.isCacheableResponse('/models/hands/left.glb', htmlResp), false);
  assert.equal(sw.isCacheableResponse('/previews/song-previews.v1.bin', htmlResp), false);
  assert.equal(sw.isCacheableResponse('/index.html', htmlResp), true);

  // Non-200 never cached
  const notFoundJs = new Response('not found', {
    status: 404,
    headers: { 'content-type': 'application/javascript' },
  });
  assert.equal(sw.isCacheableResponse('/assets/VisualizerPage-old.js', notFoundJs), false);

  // Valid MIME + 200 accepted
  assert.equal(
    sw.isCacheableResponse(
      '/assets/VisualizerPage-new.js',
      new Response('export default 1;', { status: 200, headers: { 'content-type': 'text/javascript; charset=utf-8' } }),
    ),
    true,
  );
  assert.equal(
    sw.isCacheableResponse(
      '/scores/canon.json',
      new Response('{"notes":[]}', { status: 200, headers: { 'content-type': 'application/json' } }),
    ),
    true,
  );
  assert.equal(
    sw.isCacheableResponse(
      '/models/hands/left.glb',
      new Response(new Uint8Array(4), { status: 200, headers: { 'content-type': 'model/gltf-binary' } }),
    ),
    true,
  );

  // 2. Score LRU count cap (<= 300 entries)
  for (let i = 1; i <= 305; i += 1) {
    const req = new Request(`https://piano.ypw.io/scores/song-${i}.json`);
    const res = new Response('{"notes":[]}'.padEnd(200, ' '), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
    await sw.putScoreWithLru(req, res, `h${i}`);
  }
  const scoreCache = await caches.open(sw.SCORE_CACHE);
  const metaAfterCount = await sw.readScoreLruMeta(scoreCache);
  assert.equal(metaAfterCount.length, 300);
  assert.equal(await scoreCache.match('/scores/song-1.json'), undefined, 'oldest song-1 should be evicted');
  assert.equal(await scoreCache.match('/scores/song-5.json'), undefined, 'oldest song-5 should be evicted');
  assert.ok(await scoreCache.match('/scores/song-6.json'), 'song-6 should remain');
  assert.ok(await scoreCache.match('/scores/song-305.json'), 'newest song-305 should remain');

  // 3. Score LRU byte cap (<= 45 MB total)
  const byteSandbox = loadSwSandbox();
  const byteCache = await byteSandbox.caches.open(byteSandbox.sw.SCORE_CACHE);
  const chunk = 'x'.repeat(10_000_000); // 10 MB each -> 4 fit in 45 MB
  for (let i = 1; i <= 6; i += 1) {
    const req = new Request(`https://piano.ypw.io/scores/large-${i}.json`);
    const res = new Response(chunk, {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
    await byteSandbox.sw.putScoreWithLru(req, res, `lb${i}`);
  }
  const metaAfterBytes = await byteSandbox.sw.readScoreLruMeta(byteCache);
  const totalBytes = metaAfterBytes.reduce((sum, item) => sum + item.bytes, 0);
  assert.ok(totalBytes <= byteSandbox.sw.MAX_SCORE_BYTES, `expected totalBytes <= 45MB, got ${totalBytes}`);
  assert.equal(metaAfterBytes.length, 4);
  assert.equal(await byteCache.match('/scores/large-1.json'), undefined);
  assert.equal(await byteCache.match('/scores/large-2.json'), undefined);
  assert.ok(await byteCache.match('/scores/large-6.json'));

  // 4. Static cache stores catalog-data & songMetaEn bundles and rejects truly oversized files (> 3 MB)
  assert.equal(sw.MAX_STATIC_ASSET_BYTES, 3_000_000);
  assert.equal(sw.MAX_STATIC_TOTAL_BYTES, 8_000_000);

  const shellUrls = sw.extractShellAssetUrls(
    '<script type="module" src="/assets/index-111.js"></script>' +
    '<link rel="modulepreload" href="/assets/catalog-data-abc.js">' +
    '<link rel="modulepreload" href="/assets/songMetaEn-xyz.js">' +
    '<link rel="stylesheet" href="/assets/index-222.css">',
  );
  assert.ok(shellUrls.includes('/assets/catalog-data-abc.js'), 'catalog-data should be warmed with app shell');
  assert.ok(!shellUrls.includes('/assets/songMetaEn-xyz.js'), 'songMetaEn should stay lazy until EN mode');

  const staticCache = await caches.open(sw.STATIC_CACHE);
  const oversizedRes = new Response('a'.repeat(3_500_000), {
    status: 200,
    headers: { 'content-type': 'text/javascript' },
  });
  const storedOversized = await sw.putStaticBounded(
    staticCache,
    new Request('https://piano.ypw.io/assets/too-huge.js'),
    oversizedRes,
  );
  assert.equal(storedOversized, false);
  assert.equal(await staticCache.match('/assets/too-huge.js'), undefined);

  const catalogChunkRes = new Response('c'.repeat(1_500_000), {
    status: 200,
    headers: { 'content-type': 'text/javascript' },
  });
  assert.equal(
    await sw.putStaticBounded(
      staticCache,
      new Request('https://piano.ypw.io/assets/catalog-data-abc.js'),
      catalogChunkRes,
    ),
    true,
  );
  assert.ok(await staticCache.match('/assets/catalog-data-abc.js'));

  const enMetaChunkRes = new Response('e'.repeat(1_200_000), {
    status: 200,
    headers: { 'content-type': 'text/javascript' },
  });
  assert.equal(
    await sw.putStaticBounded(
      staticCache,
      new Request('https://piano.ypw.io/assets/songMetaEn-xyz.js'),
      enMetaChunkRes,
    ),
    true,
  );
  assert.ok(await staticCache.match('/assets/songMetaEn-xyz.js'));

  const playerChunkRes = new Response('b'.repeat(350_000), {
    status: 200,
    headers: { 'content-type': 'text/javascript' },
  });
  const storedPlayer = await sw.putStaticBounded(
    staticCache,
    new Request('https://piano.ypw.io/assets/VisualizerPage-abc.js'),
    playerChunkRes,
  );
  assert.equal(storedPlayer, true);
  assert.ok(await staticCache.match('/assets/VisualizerPage-abc.js'));
});

test('public/sw.js manifest sync invalidates only changed/removed scores, notifies clients, refreshes current page and previews', async () => {
  const fetchedCalls = [];
  const { sw, caches, postedMessages } = loadSwSandbox({
    fetch: async (input, init) => {
      const url = typeof input === 'string' ? input : input.url;
      const pathname = new URL(url, 'https://piano.ypw.io').pathname;
      fetchedCalls.push({ pathname, cache: init?.cache });
      if (pathname === '/scores/song-a.json') {
        return new Response('{"notes":[{"midi":72}],"v":2}', {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (pathname === '/previews/song-previews.v1.bin') {
        return new Response(new Uint8Array([1, 2, 3, 4]), {
          status: 200,
          headers: { 'content-type': 'application/octet-stream' },
        });
      }
      if (pathname === '/scores-manifest.json') {
        return new Response(
          JSON.stringify({
            version: 'v2',
            previewsHash: 'prev2222',
            scores: {
              'song-a': 'hashA222',
              'song-b': 'hashB111',
            },
          }),
          {
            status: 200,
            headers: { 'content-type': 'application/json' },
          },
        );
      }
      return new Response('not found', { status: 404 });
    },
  });

  const scoreCache = await caches.open(sw.SCORE_CACHE);
  await sw.writeStoredManifest(scoreCache, {
    version: 'v1',
    previewsHash: 'prev1111',
    scores: {
      'song-a': 'hashA111',
      'song-b': 'hashB111',
      'song-removed': 'hashR111',
    },
  });

  for (const [id, hash] of [
    ['song-a', 'hashA111'],
    ['song-b', 'hashB111'],
    ['song-removed', 'hashR111'],
  ]) {
    await sw.putScoreWithLru(
      new Request(`https://piano.ypw.io/scores/${id}.json`),
      new Response(`{"id":"${id}","v":1}`, {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
      hash,
    );
  }

  const syncResult = await sw.syncScoresManifest({
    force: true,
    currentPageUrls: ['/scores/song-a.json', '/scores/song-b.json'],
  });

  assert.equal(syncResult.ok, true);
  assert.deepEqual(new Set(syncResult.invalidatedUrls), new Set(['/scores/song-a.json', '/scores/song-removed.json']));
  assert.equal(syncResult.previewsHashChanged, true);

  // Unchanged song-b stays untouched (no refetch)
  const songB = await (await scoreCache.match('/scores/song-b.json')).json();
  assert.equal(songB.v, 1);
  assert.equal(fetchedCalls.some((c) => c.pathname === '/scores/song-b.json'), false);

  // Removed song is deleted
  assert.equal(await scoreCache.match('/scores/song-removed.json'), undefined);

  // Updated current-page song-a is immediately re-fetched with cache: 'no-cache' and new hash recorded
  const songA = await (await scoreCache.match('/scores/song-a.json')).json();
  assert.equal(songA.v, 2);
  const songAFetch = fetchedCalls.find((c) => c.pathname === '/scores/song-a.json');
  assert.equal(songAFetch?.cache, 'no-cache');
  const lruAfter = await sw.readScoreLruMeta(scoreCache);
  assert.equal(lruAfter.find((e) => e.url === '/scores/song-a.json')?.hash, 'hashA222');

  // Manifest fetch used cache: 'no-cache'
  assert.equal(fetchedCalls.find((c) => c.pathname === '/scores-manifest.json')?.cache, 'no-cache');

  // Preview pack refreshed immediately when previewsHash changed
  const previewCache = await caches.open(sw.PREVIEW_CACHE);
  assert.equal(await sw.readStoredPreviewHash(previewCache), 'prev2222');
  const previewBytes = new Uint8Array(await (await previewCache.match(sw.PREVIEW_PATH)).arrayBuffer());
  assert.deepEqual([...previewBytes], [1, 2, 3, 4]);

  // Clients notified with PIANOVIS_SCORES_INVALIDATED and PIANOVIS_VERSION_UPDATED
  const scoreMsg = postedMessages.find((m) => m.type === 'PIANOVIS_SCORES_INVALIDATED');
  assert.ok(scoreMsg, 'expected PIANOVIS_SCORES_INVALIDATED broadcast');
  assert.deepEqual(new Set(scoreMsg.urls), new Set(['/scores/song-a.json', '/scores/song-removed.json']));
  const versionMsg = postedMessages.find((m) => m.type === 'PIANOVIS_VERSION_UPDATED');
  assert.ok(versionMsg, 'expected PIANOVIS_VERSION_UPDATED broadcast on manifest version change');
  assert.equal(postedMessages.length, 2);
});

test('public/sw.js handleScoreJson uses cache-first with manifest freshness and falls back to cache offline', async () => {
  let online = true;
  let serverVersion = 1;
  const fetchCalls = [];
  const { sw, caches } = loadSwSandbox({
    fetch: async (input, init) => {
      const url = typeof input === 'string' ? input : input.url;
      const pathname = new URL(url, 'https://piano.ypw.io').pathname;
      fetchCalls.push({ pathname, cache: init?.cache, credentials: init?.credentials });
      if (!online) throw new TypeError('Failed to fetch');
      if (pathname === '/scores-manifest.json') {
        return new Response(
          JSON.stringify({
            version: `v${serverVersion}`,
            scores: { demo: `hash-${serverVersion}` },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ v: serverVersion }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    },
  });

  const makeEvent = (url) => {
    const waitPromises = [];
    return {
      request: new Request(url),
      waitUntil: (p) => waitPromises.push(p),
      flush: () => Promise.all(waitPromises),
    };
  };

  // Seed manifest v1
  const scoreCache = await caches.open(sw.SCORE_CACHE);
  await sw.writeStoredManifest(scoreCache, {
    version: 'v1',
    scores: { demo: 'hash-1' },
  });

  // Initial miss fetches from network (no-cache) and populates cache with hash-1
  const ev1 = makeEvent('https://piano.ypw.io/scores/demo.json');
  const res1 = await sw.handleScoreJson(ev1, '/scores/demo.json');
  await ev1.flush();
  assert.deepEqual(await res1.json(), { v: 1 });
  assert.deepEqual(fetchCalls[0], { pathname: '/scores/demo.json', cache: 'no-cache', credentials: 'same-origin' });

  // Subsequent request while online hits cache with ZERO additional network fetches
  serverVersion = 2;
  const ev2 = makeEvent('https://piano.ypw.io/scores/demo.json');
  const res2 = await sw.handleScoreJson(ev2, '/scores/demo.json');
  await ev2.flush();
  assert.deepEqual(await res2.json(), { v: 1 });
  assert.equal(fetchCalls.filter((c) => c.pathname === '/scores/demo.json').length, 1);

  // Manifest sync reports new hash -> stale entry invalidated and fresh v2 fetched
  await sw.syncScoresManifest({ force: true, currentPageUrls: ['/scores/demo.json'] });
  const scoreFetchesAfterSync = fetchCalls.filter((c) => c.pathname === '/scores/demo.json').length;
  const ev3 = makeEvent('https://piano.ypw.io/scores/demo.json');
  const res3 = await sw.handleScoreJson(ev3, '/scores/demo.json');
  await ev3.flush();
  assert.deepEqual(await res3.json(), { v: 2 });
  assert.equal(fetchCalls.filter((c) => c.pathname === '/scores/demo.json').length, scoreFetchesAfterSync);

  // Offline -> falls back seamlessly to cached v2
  online = false;
  const ev4 = makeEvent('https://piano.ypw.io/scores/demo.json');
  const res4 = await sw.handleScoreJson(ev4, '/scores/demo.json');
  await ev4.flush();
  assert.deepEqual(await res4.json(), { v: 2 });
});

test('prefetchPageScores skips matching cached hashes, limits concurrency to 4, respects saveData, and aborts stale page queue', async () => {
  const { caches } = createMemoryCacheStorage();
  const scoreCache = await caches.open(mod.SCORE_CACHE_NAME);

  // Pre-seed song-1 with matching hash and song-2 with stale hash
  await scoreCache.put(
    '/scores/song-1.json',
    new Response('{"v":1}', { status: 200, headers: { 'content-type': 'application/json' } }),
  );
  await scoreCache.put(
    '/scores/song-2.json',
    new Response('{"v":1}', { status: 200, headers: { 'content-type': 'application/json' } }),
  );
  await scoreCache.put(
    mod.SCORE_LRU_META_URL,
    new Response(
      JSON.stringify([
        { url: '/scores/song-1.json', bytes: 7, ts: 1, hash: 'h1' },
        { url: '/scores/song-2.json', bytes: 7, ts: 2, hash: 'h2-old' },
      ]),
      { status: 200, headers: { 'content-type': 'application/json' } },
    ),
  );

  const manifest = {
    version: 'm1',
    previewsHash: 'p1',
    scores: {
      'song-1': 'h1',
      'song-2': 'h2-new',
      'song-3': 'h3',
      'song-4': 'h4',
      'song-5': 'h5',
      'song-6': 'h6',
      'song-7': 'h7',
      'song-8': 'h8',
    },
  };

  // 1. saveData=true skips all fetches
  let saveDataFetches = 0;
  await new Promise((resolve) => {
    const cancel = mod.prefetchPageScores(['/scores/song-3.json'], {
      saveData: true,
      scheduleIdle: false,
      waitForServiceWorker: false,
      cachesApi: caches,
      manifest,
      fetchFn: async () => {
        saveDataFetches += 1;
        return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
      },
    });
    assert.equal(typeof cancel, 'function');
    setTimeout(resolve, 20);
  });
  assert.equal(saveDataFetches, 0);

  // 2. Skips song-1 (matching hash), fetches song-2 (stale hash) + song-3..8 with concurrency <= 4
  let inFlight = 0;
  let maxInFlight = 0;
  const requested = [];
  const summary = await new Promise((resolve) => {
    mod.prefetchPageScores(
      [
        '/scores/song-1.json',
        '/scores/song-1.json', // duplicate should be deduped
        '/scores/song-2.json',
        '/scores/song-3.json',
        '/scores/song-4.json',
        '/scores/song-5.json',
        '/scores/song-6.json',
        '/scores/song-7.json',
        '/scores/song-8.json',
      ],
      {
        saveData: false,
        scheduleIdle: false,
        waitForServiceWorker: false,
        cachesApi: caches,
        manifest,
        concurrency: 4,
        onComplete: resolve,
        fetchFn: async (url) => {
          requested.push(url);
          inFlight += 1;
          maxInFlight = Math.max(maxInFlight, inFlight);
          await new Promise((r) => setTimeout(r, 15));
          inFlight -= 1;
          return new Response(JSON.stringify({ url, fresh: true }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        },
      },
    );
  });

  assert.equal(summary.total, 8);
  assert.equal(summary.skipped, 1);
  assert.equal(summary.fetched, 7);
  assert.equal(summary.aborted, false);
  assert.equal(requested.includes('/scores/song-1.json'), false, 'matching cached song must skip network');
  assert.equal(requested.includes('/scores/song-2.json'), true, 'stale hash song must refetch');
  assert.ok(maxInFlight <= 4 && maxInFlight >= 2, `expected bounded concurrency <= 4, got ${maxInFlight}`);

  // 3. Re-running same page now skips all 8 with ZERO network requests
  let secondRunFetches = 0;
  const summary2 = await new Promise((resolve) => {
    mod.prefetchPageScores(
      [
        '/scores/song-1.json',
        '/scores/song-2.json',
        '/scores/song-3.json',
        '/scores/song-4.json',
        '/scores/song-5.json',
        '/scores/song-6.json',
        '/scores/song-7.json',
        '/scores/song-8.json',
      ],
      {
        saveData: false,
        scheduleIdle: false,
        waitForServiceWorker: false,
        cachesApi: caches,
        manifest,
        onComplete: resolve,
        fetchFn: async () => {
          secondRunFetches += 1;
          return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
        },
      },
    );
  });
  assert.equal(secondRunFetches, 0);
  assert.equal(summary2.skipped, 8);
  assert.equal(summary2.fetched, 0);

  // 4. Calling cleanup cancels pending queue via AbortController
  const page2Requested = [];
  let abortedFlag = false;
  const page2Done = new Promise((resolve) => {
    const cancel = mod.prefetchPageScores(
      ['/scores/p2-1.json', '/scores/p2-2.json', '/scores/p2-3.json', '/scores/p2-4.json', '/scores/p2-5.json', '/scores/p2-6.json'],
      {
        saveData: false,
        scheduleIdle: false,
        waitForServiceWorker: false,
        cachesApi: caches,
        manifest: { scores: {} },
        concurrency: 2,
        onComplete: resolve,
        fetchFn: async (url, init) => {
          page2Requested.push(url);
          await new Promise((resolveDelay, rejectDelay) => {
            const t = setTimeout(resolveDelay, 50);
            init?.signal?.addEventListener('abort', () => {
              abortedFlag = true;
              clearTimeout(t);
              rejectDelay(new DOMException('Aborted', 'AbortError'));
            }, { once: true });
          });
          return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
        },
      },
    );
    setTimeout(cancel, 10);
  });
  const page2Summary = await page2Done;
  assert.equal(page2Summary.aborted, true);
  assert.equal(abortedFlag, true);
  assert.ok(page2Requested.length < 6, `expected aborted queue to skip remaining URLs, fetched ${page2Requested.length}`);
});

test('invalidateLoadedScoreCache evicts targeted songs from LOADED_SONG_CACHE and forces fresh fetch', async () => {
  const sampleEntry = mod.SONG_CATALOG.find((entry) => Boolean(entry.scoreUrl && entry.slug));
  assert.ok(sampleEntry, 'expected at least one external score entry');

  const originalFetch = globalThis.fetch;
  let fetchCount = 0;
  globalThis.fetch = async (url, init) => {
    fetchCount += 1;
    assert.equal(init?.cache, 'no-cache');
    return new Response(
      JSON.stringify({
        notes: [
          {
            id: `n-${fetchCount}`,
            midi: 60 + fetchCount,
            startBeat: 0,
            durationBeats: 1,
            velocity: 80,
            hand: 'right',
            finger: 1,
          },
        ],
        pedalEvents: [],
        dynamics: [],
        totalBeats: 4,
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };

  try {
    mod.invalidateLoadedScoreCache();
    const first = await mod.loadSongBySlug(sampleEntry.slug);
    assert.equal(fetchCount, 1);
    assert.equal(first.notes[0].midi, 61);

    // Subsequent call uses in-memory cache (no new fetch)
    const cached = await mod.loadSongBySlug(sampleEntry.slug);
    assert.equal(fetchCount, 1);
    assert.equal(cached.notes[0].midi, 61);

    // Invalidate a different song: target remains cached
    const removedOther = mod.invalidateLoadedScoreCache(['/scores/non-existent-song.json']);
    assert.equal(removedOther, 0);
    await mod.loadSongBySlug(sampleEntry.slug);
    assert.equal(fetchCount, 1);

    // Invalidate target URL: evicted from memory, next load fetches fresh v2
    const removed = mod.invalidateLoadedScoreCache([sampleEntry.scoreUrl]);
    assert.equal(removed, 1);
    const refreshed = await mod.loadSongBySlug(sampleEntry.slug);
    assert.equal(fetchCount, 2);
    assert.equal(refreshed.notes[0].midi, 62);
  } finally {
    globalThis.fetch = originalFetch;
    mod.invalidateLoadedScoreCache();
  }
});

test('public/sw.js caches /audio/ in persistent pianovis-audio-v1 and clears it immediately when audioHash changes', async () => {
  const fetched = [];
  const { sw, caches, postedMessages } = loadSwSandbox({
    fetch: async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      const pathname = new URL(url, 'https://piano.ypw.io').pathname;
      fetched.push(pathname);
      if (pathname === '/audio/salamander/C4.mp3') {
        return new Response(new Uint8Array([0x49, 0x44, 0x33, 0x03]), {
          status: 200,
          headers: { 'content-type': 'audio/mpeg' },
        });
      }
      if (pathname === '/audio/solfege/singer-processor.js') {
        return new Response('registerProcessor("s", class {});', {
          status: 200,
          headers: { 'content-type': 'application/javascript' },
        });
      }
      if (pathname === '/audio/solfege/voice-bank.json') {
        return new Response('{"voices":{}}', {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (pathname === '/scores-manifest.json') {
        return new Response(
          JSON.stringify({
            version: 'v2',
            previewsHash: 'prev1111',
            audioHash: 'audio222',
            scores: {},
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response('not found', { status: 404 });
    },
  });

  assert.equal(sw.AUDIO_CACHE, 'pianovis-audio-v1');
  assert.equal(sw.isAudioAssetPath('/audio/salamander/C4.mp3'), true);
  assert.equal(sw.isAudioAssetPath('/audio/solfege/singer-processor.js'), true);
  assert.equal(sw.isAudioAssetPath('/audio/solfege/voice-bank.json'), true);
  assert.equal(sw.isAudioAssetPath('/api/audio'), false);

  // Strict MIME validation rejects text/html fallback for MP3
  assert.equal(
    sw.isCacheableResponse(
      '/audio/salamander/C4.mp3',
      new Response('<!doctype html>', { status: 200, headers: { 'content-type': 'text/html' } }),
    ),
    false,
  );
  assert.equal(
    sw.isCacheableResponse(
      '/audio/salamander/C4.mp3',
      new Response(new Uint8Array([1, 2]), { status: 200, headers: { 'content-type': 'audio/mpeg' } }),
    ),
    true,
  );

  // Seed manifest with audio111
  const scoreCache = await caches.open(sw.SCORE_CACHE);
  await sw.writeStoredManifest(scoreCache, {
    version: 'v1',
    previewsHash: 'prev1111',
    audioHash: 'audio111',
    scores: {},
  });

  // First call fetches and caches; second call returns from cache with zero network fetches
  const mp3Req = new Request('https://piano.ypw.io/audio/salamander/C4.mp3');
  const firstRes = await sw.handleAudioAsset(mp3Req, '/audio/salamander/C4.mp3');
  assert.equal(firstRes.status, 200);
  const secondRes = await sw.handleAudioAsset(mp3Req, '/audio/salamander/C4.mp3');
  assert.equal(secondRes.status, 200);
  assert.equal(fetched.filter((p) => p === '/audio/salamander/C4.mp3').length, 1);

  // Solfege processor & voice bank also cached
  await sw.handleAudioAsset(
    new Request('https://piano.ypw.io/audio/solfege/singer-processor.js'),
    '/audio/solfege/singer-processor.js',
  );
  await sw.handleAudioAsset(
    new Request('https://piano.ypw.io/audio/solfege/voice-bank.json'),
    '/audio/solfege/voice-bank.json',
  );
  const audioCacheBefore = await caches.open(sw.AUDIO_CACHE);
  assert.ok(await audioCacheBefore.match('/audio/salamander/C4.mp3'));
  assert.ok(await audioCacheBefore.match('/audio/solfege/singer-processor.js'));
  assert.ok(await audioCacheBefore.match('/audio/solfege/voice-bank.json'));

  // Manifest sync with updated audioHash clears pianovis-audio-v1 and notifies clients
  const syncRes = await sw.syncScoresManifest({ force: true });
  assert.equal(syncRes.ok, true);
  assert.equal(syncRes.audioHashChanged, true);
  const audioCacheAfter = await caches.open(sw.AUDIO_CACHE);
  assert.equal(await audioCacheAfter.match('/audio/salamander/C4.mp3'), undefined);
  assert.equal(await sw.readStoredAudioHash(audioCacheAfter), 'audio222');
  assert.equal(postedMessages.some((m) => m.type === 'PIANOVIS_AUDIO_INVALIDATED' && m.hash === 'audio222'), true);
});

test('prefetchSalamanderAudio caches all 30 MP3s with concurrency <= 4, skips cached entries, and respects saveData', async () => {
  assert.equal(mod.AUDIO_CACHE_NAME, 'pianovis-audio-v1');
  assert.equal(mod.SALAMANDER_AUDIO_URLS.length, 30);

  const { caches } = createMemoryCacheStorage();
  const audioCache = await caches.open(mod.AUDIO_CACHE_NAME);
  await audioCache.put(
    '/audio/salamander/C4.mp3',
    new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'content-type': 'audio/mpeg' } }),
  );

  // saveData skips all fetches
  const saveDataSummary = await mod.prefetchSalamanderAudio({
    saveData: true,
    cachesApi: caches,
    fetchFn: async () => {
      throw new Error('should not fetch when saveData=true');
    },
  });
  assert.equal(saveDataSummary.fetched, 0);

  // Prefetch remaining 29 MP3s with concurrency <= 4
  let inFlight = 0;
  let maxInFlight = 0;
  const fetchedUrls = [];
  const summary = await mod.prefetchSalamanderAudio({
    saveData: false,
    cachesApi: caches,
    concurrency: 4,
    fetchFn: async (url) => {
      fetchedUrls.push(url);
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight -= 1;
      return new Response(new Uint8Array([0x49, 0x44, 0x33]), {
        status: 200,
        headers: { 'content-type': 'audio/mpeg' },
      });
    },
  });
  assert.equal(summary.total, 30);
  assert.equal(summary.skipped, 1);
  assert.equal(summary.fetched, 29);
  assert.equal(summary.failed, 0);
  assert.equal(fetchedUrls.includes('/audio/salamander/C4.mp3'), false);
  assert.ok(maxInFlight <= 4 && maxInFlight >= 2, `expected concurrency <= 4, got ${maxInFlight}`);

  // Re-run skips all 30 with ZERO network fetches
  let secondFetches = 0;
  const summary2 = await mod.prefetchSalamanderAudio({
    saveData: false,
    cachesApi: caches,
    fetchFn: async () => {
      secondFetches += 1;
      return new Response(new Uint8Array([1]), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
    },
  });
  assert.equal(secondFetches, 0);
  assert.equal(summary2.skipped, 30);
});

test('prefetchPageScores -> loadSongBySlug serves from CacheStorage with zero second fetch (no SW)', async () => {
  mod.resetPlayerModuleCacheForTest();
  mod.invalidateLoadedScoreCache();

  const sampleEntry = mod.SONG_CATALOG.find((entry) => Boolean(entry.scoreUrl && entry.slug));
  assert.ok(sampleEntry, 'expected at least one external score entry');

  const { caches } = createMemoryCacheStorage();
  const originalCaches = globalThis.caches;
  const originalFetch = globalThis.fetch;
  let scoreFetchCount = 0;
  let manifestFetchCount = 0;

  globalThis.caches = caches;
  globalThis.fetch = async (input) => {
    const url = typeof input === 'string' ? input : input.url;
    const pathname = new URL(url, 'https://piano.ypw.io').pathname;
    if (pathname === mod.SCORES_MANIFEST_URL) {
      manifestFetchCount += 1;
      return new Response(
        JSON.stringify({
          version: 'm1',
          scores: { [sampleEntry.id]: 'hash-1' },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }
    if (pathname === sampleEntry.scoreUrl) {
      scoreFetchCount += 1;
      return new Response(
        JSON.stringify({
          notes: [{ id: 'n1', midi: 64, startBeat: 0, durationBeats: 1, velocity: 0.7, hand: 'right', finger: 1 }],
          pedalEvents: [],
          dynamics: [],
          totalBeats: 4,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }
    return new Response('not found', { status: 404 });
  };

  try {
    const summary = await new Promise((resolve) => {
      mod.prefetchPageScores([sampleEntry.scoreUrl], {
        saveData: false,
        scheduleIdle: false,
        waitForServiceWorker: false,
        onComplete: resolve,
      });
    });
    assert.equal(summary.fetched, 1);
    assert.equal(scoreFetchCount, 1);
    assert.equal(manifestFetchCount, 1);

    // Click song after prefetch: must hit CacheStorage with ZERO additional network fetches
    const loaded = await mod.loadSongBySlug(sampleEntry.slug);
    assert.equal(loaded.notes[0].midi, 64);
    assert.equal(scoreFetchCount, 1, 'loadSongBySlug must NOT re-fetch a prefetched score');
  } finally {
    globalThis.caches = originalCaches;
    globalThis.fetch = originalFetch;
    mod.invalidateLoadedScoreCache();
    mod.resetPlayerModuleCacheForTest();
  }
});

test('fetchScoreJsonCached deduplicates in-flight prefetch and reuses memoized manifest on rapid switches', async () => {
  mod.resetPlayerModuleCacheForTest();
  const { caches } = createMemoryCacheStorage();

  let scoreFetches = 0;
  let manifestFetches = 0;
  const mockFetch = async (input) => {
    const url = typeof input === 'string' ? input : input.url;
    const pathname = new URL(url, 'https://piano.ypw.io').pathname;
    if (pathname === mod.SCORES_MANIFEST_URL) {
      manifestFetches += 1;
      return new Response(
        JSON.stringify({ version: 'm1', scores: { 'inflight-song': 'h1', 'other-song': 'h2' } }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }
    scoreFetches += 1;
    await new Promise((r) => setTimeout(r, 25));
    return new Response(JSON.stringify({ ok: true, id: pathname }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };

  let prefetchDone;
  const prefetchPromise = new Promise((resolve) => {
    prefetchDone = resolve;
  });
  mod.prefetchPageScores(['/scores/inflight-song.json'], {
    saveData: false,
    scheduleIdle: false,
    waitForServiceWorker: false,
    cachesApi: caches,
    fetchFn: mockFetch,
    onComplete: prefetchDone,
  });

  // Give prefetch a tick to start the request
  await new Promise((r) => setTimeout(r, 5));

  // Foreground click joins the exact same in-flight fetch (1 total fetch, not 2)
  const foregroundRes = await mod.fetchScoreJsonCached('/scores/inflight-song.json', {
    cachesApi: caches,
    fetchFn: mockFetch,
  });
  assert.equal(foregroundRes.ok, true);
  assert.deepEqual(await foregroundRes.json(), { ok: true, id: '/scores/inflight-song.json' });
  await prefetchPromise;

  assert.equal(scoreFetches, 1, 'foreground load must share in-flight prefetch request');
  assert.equal(manifestFetches, 1);

  // Rapid search/page switch within throttle window reuses memoized manifest (still 1 manifest fetch)
  await new Promise((resolve) => {
    mod.prefetchPageScores(['/scores/other-song.json'], {
      saveData: false,
      scheduleIdle: false,
      waitForServiceWorker: false,
      cachesApi: caches,
      fetchFn: mockFetch,
      onComplete: resolve,
    });
  });
  assert.equal(manifestFetches, 1, 'rapid search/page switch must reuse memoized manifest');
  mod.resetPlayerModuleCacheForTest();
});
