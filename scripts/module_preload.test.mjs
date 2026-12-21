import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { buildSync } from 'esbuild';
import { fileURLToPath } from 'node:url';

const SRC_DIR = fileURLToPath(new URL('../src/', import.meta.url));
const ROOT_DIR = fileURLToPath(new URL('../', import.meta.url));

const { outputFiles } = buildSync({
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
      } from './utils/modulePreload';
    `,
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  external: ['../components/VisualizerPage', './components/VisualizerPage'],
});

const mod = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
);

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

test('public/sw.js validates MIME strictly, rejects HTML fallback for JS/JSON, and enforces 25-song / 1.5MB score LRU', async () => {
  const swSource = fs.readFileSync(`${ROOT_DIR}/public/sw.js`, 'utf8');
  assert.ok(swSource.includes('__PIANOVIS_SW_VERSION__'), 'sw.js must keep version placeholder');

  // Create lightweight in-memory CacheStorage to exercise sw.js helpers directly
  const stores = new Map();
  function openStore(name) {
    if (!stores.has(name)) stores.set(name, new Map());
    const bucket = stores.get(name);
    return {
      async match(req) {
        const key = typeof req === 'string' ? req : new URL(req.url).pathname;
        const val = bucket.get(key);
        return val ? val.clone() : undefined;
      },
      async put(req, res) {
        const key = typeof req === 'string' ? req : new URL(req.url).pathname;
        bucket.set(key, res.clone());
      },
      async delete(req) {
        const key = typeof req === 'string' ? req : new URL(req.url).pathname;
        return bucket.delete(key);
      },
      async keys() {
        return [...bucket.keys()].map((k) => new Request(`https://piano.ypw.io${k}`));
      },
    };
  }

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
    Array,
    JSON,
    Number,
    caches: {
      open: async (name) => openStore(name),
      keys: async () => [...stores.keys()],
      delete: async (name) => stores.delete(name),
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(
    `${swSource}\nglobalThis.__swTest = { isCacheableResponse, putStaticBounded, putScoreWithLru, readScoreLruMeta, STATIC_CACHE, SCORE_CACHE, MAX_STATIC_ASSET_BYTES, MAX_STATIC_TOTAL_BYTES, MAX_SCORE_ENTRIES, MAX_SCORE_BYTES, isHashedStaticAsset, isScoreJsonPath };`,
    sandbox,
  );
  const sw = sandbox.__swTest;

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

  // 2. Score LRU count cap (<= 25 entries)
  assert.equal(sw.MAX_SCORE_ENTRIES, 25);
  assert.equal(sw.MAX_SCORE_BYTES, 1_500_000);
  for (let i = 1; i <= 30; i += 1) {
    const req = new Request(`https://piano.ypw.io/scores/song-${i}.json`);
    const res = new Response('{"notes":[]}'.padEnd(1000, ' '), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
    await sw.putScoreWithLru(req, res);
  }
  const scoreCache = await sandbox.caches.open(sw.SCORE_CACHE);
  const metaAfterCount = await sw.readScoreLruMeta(scoreCache);
  assert.equal(metaAfterCount.length, 25);
  assert.equal(await scoreCache.match('/scores/song-1.json'), undefined, 'oldest song-1 should be evicted');
  assert.equal(await scoreCache.match('/scores/song-5.json'), undefined, 'oldest song-5 should be evicted');
  assert.ok(await scoreCache.match('/scores/song-6.json'), 'song-6 should remain');
  assert.ok(await scoreCache.match('/scores/song-30.json'), 'newest song-30 should remain');

  // 3. Score LRU byte cap (<= 1.5 MB total)
  for (let i = 1; i <= 10; i += 1) {
    const req = new Request(`https://piano.ypw.io/scores/large-${i}.json`);
    const payload = 'x'.repeat(250_000); // 250 KB each -> 6 fit in 1.5 MB
    const res = new Response(payload, {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
    await sw.putScoreWithLru(req, res);
  }
  const metaAfterBytes = await sw.readScoreLruMeta(scoreCache);
  const totalBytes = metaAfterBytes.reduce((sum, item) => sum + item.bytes, 0);
  assert.ok(totalBytes <= sw.MAX_SCORE_BYTES, `expected totalBytes <= 1.5MB, got ${totalBytes}`);
  assert.ok(metaAfterBytes.length <= 6, `expected <= 6 large scores, got ${metaAfterBytes.length}`);
  assert.equal(await scoreCache.match('/scores/large-1.json'), undefined);
  assert.ok(await scoreCache.match('/scores/large-10.json'));

  // 4. Static cache rejects oversized bundles (> 900 KB like catalog-data) so total SW budget stays < 5 MB
  const staticCache = await sandbox.caches.open(sw.STATIC_CACHE);
  const oversizedRes = new Response('a'.repeat(1_100_000), {
    status: 200,
    headers: { 'content-type': 'text/javascript' },
  });
  const storedOversized = await sw.putStaticBounded(
    staticCache,
    new Request('https://piano.ypw.io/assets/catalog-data-huge.js'),
    oversizedRes,
  );
  assert.equal(storedOversized, false);
  assert.equal(await staticCache.match('/assets/catalog-data-huge.js'), undefined);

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
