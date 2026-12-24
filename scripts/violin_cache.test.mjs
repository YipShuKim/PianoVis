import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { buildSync } from 'esbuild';
import { fileURLToPath } from 'node:url';

const SRC_DIR = fileURLToPath(new URL('../src/', import.meta.url));
const ROOT_DIR = fileURLToPath(new URL('../', import.meta.url));

// Provide minimal browser image-decoding globals so Three.js GLTFLoader can parse
// embedded PBR textures inside the real 4 MB violin.glb in headless Node tests.
if (typeof globalThis.self === 'undefined') {
  globalThis.self = globalThis;
}
if (typeof globalThis.createImageBitmap === 'undefined') {
  globalThis.createImageBitmap = async () => ({
    width: 4,
    height: 4,
    close() {},
  });
}

const { outputFiles } = buildSync({
  stdin: {
    resolveDir: SRC_DIR,
    contents: `
      export {
        VIOLIN_MODEL_URL,
        BOW_MODEL_URL,
        VIOLIN_MODEL_URLS,
        MODEL_CACHE_NAME,
        VIOLIN_SCORE_CACHE_NAME,
        getCachedViolinModelTemplate,
        getCachedBowModelTemplate,
        cloneModelSharingResources,
        isSharedViolinResource,
        preloadViolinModels,
        areViolinModelsCached,
        loadViolinScoreJsonCached,
        invalidateViolinScoreCache,
        clearViolinRuntimeCachesForTest,
      } from './utils/violinModelCache';
      export {
        AUDIO_CACHE_NAME,
        VIOLIN_AUDIO_URLS,
        getCachedViolinPlayerModule,
        loadViolinPlayerModule,
        prefetchViolinAudio,
        preloadViolinAssets,
        scheduleIdleViolinPreload,
        scheduleIdlePlayerPreload,
        resetPlayerModuleCacheForTest,
        isPlayerModuleReloadingError,
      } from './utils/modulePreload';
      export {
        VIOLIN_PREVIEW_PACK_URL,
        parseSongPreviewPack,
        loadSongPreviewPack,
        loadViolinPreviewPack,
        resetViolinPreviewPackForTest,
      } from './utils/songPreviewPack';
    `,
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  external: [
    '../components/VisualizerPage',
    './components/VisualizerPage',
    '../components/ViolinVisualizerPage',
    './components/ViolinVisualizerPage',
  ],
});

const mod = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
);

const REAL_VIOLIN_GLB = fs.readFileSync(path.join(ROOT_DIR, 'public/models/violin/violin.glb'));
const REAL_BOW_GLB = fs.readFileSync(path.join(ROOT_DIR, 'public/models/violin/bow.glb'));

function createMemoryCacheStorage() {
  const stores = new Map();
  let matchCount = 0;
  function openStore(name) {
    if (!stores.has(name)) stores.set(name, new Map());
    const bucket = stores.get(name);
    return {
      async match(req) {
        matchCount += 1;
        const key =
          typeof req === 'string'
            ? new URL(req, 'https://piano.ypw.io').pathname
            : new URL(req.url).pathname;
        const val = bucket.get(key);
        return val ? val.clone() : undefined;
      },
      async put(req, res) {
        const key =
          typeof req === 'string'
            ? new URL(req, 'https://piano.ypw.io').pathname
            : new URL(req.url).pathname;
        bucket.set(key, res.clone());
      },
      async delete(req) {
        const key =
          typeof req === 'string'
            ? new URL(req, 'https://piano.ypw.io').pathname
            : new URL(req.url).pathname;
        return bucket.delete(key);
      },
      async keys() {
        return [...bucket.keys()].map((k) => new Request(`https://piano.ypw.io${k}`));
      },
    };
  }
  return {
    stores,
    getMatchCount: () => matchCount,
    caches: {
      open: async (name) => openStore(name),
      keys: async () => [...stores.keys()],
      delete: async (name) => stores.delete(name),
    },
  };
}

function loadSwSandbox(options = {}) {
  const swSource = fs.readFileSync(path.join(ROOT_DIR, 'public/sw.js'), 'utf8');
  assert.ok(swSource.includes('__PIANOVIS_SW_VERSION__'), 'sw.js must keep version placeholder');
  const { stores, caches } = options.cacheStorage ?? createMemoryCacheStorage();
  const postedMessages = [];
  const listeners = new Map();

  const sandbox = {
    URL,
    Request,
    Response,
    Headers,
    AbortController,
    Uint8Array,
    ArrayBuffer,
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
      skipWaiting: () => Promise.resolve(),
      addEventListener(type, fn) {
        listeners.set(type, fn);
      },
      clients: {
        claim: () => Promise.resolve(),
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
      ACTIVE_CACHES,
      STATIC_CACHE,
      PREVIEW_CACHE,
      AUDIO_CACHE,
      SCORE_CACHE,
      MODEL_CACHE,
      PREVIEW_PATH,
      VIOLIN_PREVIEW_PATH,
      MAX_MODEL_ASSET_BYTES,
      MAX_MODEL_TOTAL_BYTES,
      isHashedStaticAsset,
      isModelAssetPath,
      isScoreJsonPath,
      isAudioAssetPath,
      isCacheableResponse,
      handleModelAsset,
      handleAudioAsset,
      handleScoreJson,
      handleViolinPreviewPack,
      readStoredModelsHash,
      readStoredAudioHash,
      readStoredViolinPreviewHash,
      writeStoredManifest,
      syncScoresManifest,
    };`,
    sandbox,
  );
  return { sw: sandbox.__swTest, caches, stores, postedMessages, listeners };
}

test('public/sw.js caches 4 MB /models/violin/violin.glb into persistent pianovis-models-v2 with zero second fetch and survives SW activate bumps', async () => {
  assert.ok(
    REAL_VIOLIN_GLB.byteLength >= 4_000_000,
    `expected real violin.glb >= 4 MB, got ${REAL_VIOLIN_GLB.byteLength} bytes`,
  );

  const fetched = [];
  const { sw, caches, listeners } = loadSwSandbox({
    fetch: async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      const pathname = new URL(url, 'https://piano.ypw.io').pathname;
      fetched.push(pathname);
      if (pathname === '/models/violin/violin.glb') {
        return new Response(REAL_VIOLIN_GLB, {
          status: 200,
          headers: { 'content-type': 'model/gltf-binary' },
        });
      }
      if (pathname === '/models/violin/bow.glb') {
        return new Response(REAL_BOW_GLB, {
          status: 200,
          headers: { 'content-type': 'model/gltf-binary' },
        });
      }
      if (pathname === '/models/hands/left.glb') {
        return new Response(new Uint8Array([0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0]), {
          status: 200,
          headers: { 'content-type': 'model/gltf-binary' },
        });
      }
      if (pathname === '/scores-manifest.json') {
        return new Response(
          JSON.stringify({
            version: 'v1',
            modelsHash: 'mdl-hash-1',
            scores: {},
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response('not found', { status: 404 });
    },
  });

  assert.equal(sw.MODEL_CACHE, 'pianovis-models-v2');
  assert.equal(sw.MAX_MODEL_ASSET_BYTES, 15_000_000);
  assert.equal(sw.MAX_MODEL_TOTAL_BYTES, 30_000_000);
  assert.equal(sw.ACTIVE_CACHES.has('pianovis-models-v2'), true);

  assert.equal(sw.isModelAssetPath('/models/violin/violin.glb'), true);
  assert.equal(sw.isModelAssetPath('/models/violin/bow.glb'), true);
  assert.equal(sw.isModelAssetPath('/models/hands/left.glb'), true);
  assert.equal(sw.isModelAssetPath('/models/hands/right.glb'), true);
  assert.equal(sw.isHashedStaticAsset('/models/hands/left.glb'), false);
  assert.equal(sw.isHashedStaticAsset('/assets/index-abc.js'), true);

  // Seed manifest with modelsHash
  const scoreCache = await caches.open(sw.SCORE_CACHE);
  await sw.writeStoredManifest(scoreCache, {
    version: 'v1',
    modelsHash: 'mdl-hash-1',
    scores: {},
  });

  // 1st request to 4 MB violin.glb -> network fetch + persisted in pianovis-models-v2
  const violinReq = new Request('https://piano.ypw.io/models/violin/violin.glb');
  const res1 = await sw.handleModelAsset(violinReq, '/models/violin/violin.glb');
  assert.equal(res1.status, 200);
  const bytes1 = new Uint8Array(await res1.arrayBuffer());
  assert.equal(bytes1.byteLength, REAL_VIOLIN_GLB.byteLength);
  assert.equal(fetched.filter((p) => p === '/models/violin/violin.glb').length, 1);

  // 2nd request to 4 MB violin.glb -> served from pianovis-models-v2 with ZERO network fetch
  const res2 = await sw.handleModelAsset(violinReq, '/models/violin/violin.glb');
  assert.equal(res2.status, 200);
  const bytes2 = new Uint8Array(await res2.arrayBuffer());
  assert.equal(bytes2.byteLength, REAL_VIOLIN_GLB.byteLength);
  assert.equal(
    fetched.filter((p) => p === '/models/violin/violin.glb').length,
    1,
    'second request must incur ZERO network fetches',
  );

  // Verify bow.glb and hand GLBs also route into pianovis-models-v2
  await sw.handleModelAsset(
    new Request('https://piano.ypw.io/models/violin/bow.glb'),
    '/models/violin/bow.glb',
  );
  await sw.handleModelAsset(
    new Request('https://piano.ypw.io/models/hands/left.glb'),
    '/models/hands/left.glb',
  );
  const modelCache = await caches.open('pianovis-models-v2');
  assert.ok(await modelCache.match('/models/violin/violin.glb'));
  assert.ok(await modelCache.match('/models/violin/bow.glb'));
  assert.ok(await modelCache.match('/models/hands/left.glb'));
  assert.equal(await sw.readStoredModelsHash(modelCache), 'mdl-hash-1');

  // Simulate SW upgrade activate event: stale static cache is deleted, pianovis-models-v2 survives!
  const oldStatic = await caches.open('pianovis-static-v1-oldhash');
  await oldStatic.put('/assets/old.js', new Response('1'));
  const activateHandler = listeners.get('activate');
  assert.equal(typeof activateHandler, 'function');
  const activateWaits = [];
  activateHandler({ waitUntil: (p) => activateWaits.push(p) });
  await Promise.all(activateWaits);

  const remainingBuckets = await caches.keys();
  assert.equal(remainingBuckets.includes('pianovis-static-v1-oldhash'), false);
  assert.equal(remainingBuckets.includes('pianovis-models-v2'), true);
  assert.ok(await (await caches.open('pianovis-models-v2')).match('/models/violin/violin.glb'));
});

test('public/sw.js caches /violin-scores/*.json in SCORE_CACHE and invalidates MODEL_CACHE when modelsHash changes', async () => {
  let currentModelsHash = 'models-v1';
  let currentChaconneVersion = 1;
  const fetched = [];

  const { sw, caches, postedMessages } = loadSwSandbox({
    fetch: async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      const pathname = new URL(url, 'https://piano.ypw.io').pathname;
      fetched.push(pathname);

      if (pathname === '/violin-scores/vcl-bach-chaconne.json') {
        return new Response(
          JSON.stringify({
            notes: [{ id: 'n1', midi: 62, startBeat: 0, durationBeats: 1, velocity: 88 }],
            version: currentChaconneVersion,
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (pathname === '/models/violin/violin.glb') {
        return new Response(REAL_VIOLIN_GLB, {
          status: 200,
          headers: { 'content-type': 'model/gltf-binary' },
        });
      }
      if (pathname === '/scores-manifest.json') {
        return new Response(
          JSON.stringify({
            version: `m-${currentModelsHash}-${currentChaconneVersion}`,
            modelsHash: currentModelsHash,
            scores: {},
            violinScores: {
              'vcl-bach-chaconne': `chaconne-h${currentChaconneVersion}`,
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response('not found', { status: 404 });
    },
  });

  assert.equal(sw.isScoreJsonPath('/violin-scores/vcl-bach-chaconne.json'), true);
  assert.equal(sw.isScoreJsonPath('/scores/canon-in-d.json'), true);
  assert.equal(sw.isScoreJsonPath('/violin-scores/nested/bad.json'), false);

  const scoreCache = await caches.open(sw.SCORE_CACHE);
  await sw.writeStoredManifest(scoreCache, {
    version: 'm-models-v1-1',
    modelsHash: 'models-v1',
    scores: {},
    violinScores: {
      'vcl-bach-chaconne': 'chaconne-h1',
    },
  });

  const makeScoreEvent = (url) => {
    const waits = [];
    return {
      request: new Request(url),
      waitUntil: (p) => waits.push(p),
      flush: () => Promise.all(waits),
    };
  };

  // 1. Violin score JSON caches cleanly on 1st request and serves from SCORE_CACHE with 0 fetches on 2nd
  const ev1 = makeScoreEvent('https://piano.ypw.io/violin-scores/vcl-bach-chaconne.json');
  const sRes1 = await sw.handleScoreJson(ev1, '/violin-scores/vcl-bach-chaconne.json');
  await ev1.flush();
  assert.equal((await sRes1.json()).version, 1);

  const ev2 = makeScoreEvent('https://piano.ypw.io/violin-scores/vcl-bach-chaconne.json');
  const sRes2 = await sw.handleScoreJson(ev2, '/violin-scores/vcl-bach-chaconne.json');
  await ev2.flush();
  assert.equal((await sRes2.json()).version, 1);
  assert.equal(
    fetched.filter((p) => p === '/violin-scores/vcl-bach-chaconne.json').length,
    1,
    'cached violin score must not re-fetch',
  );

  // 2. Populate MODEL_CACHE with 4 MB violin.glb under models-v1
  await sw.handleModelAsset(
    new Request('https://piano.ypw.io/models/violin/violin.glb'),
    '/models/violin/violin.glb',
  );
  const modelCacheBefore = await caches.open(sw.MODEL_CACHE);
  assert.ok(await modelCacheBefore.match('/models/violin/violin.glb'));

  // 3. Bump modelsHash & violin score hash in manifest -> sync clears MODEL_CACHE & invalidates violin score
  currentModelsHash = 'models-v2';
  currentChaconneVersion = 2;
  const syncRes = await sw.syncScoresManifest({
    force: true,
    currentPageUrls: ['/violin-scores/vcl-bach-chaconne.json'],
  });

  assert.equal(syncRes.ok, true);
  assert.equal(syncRes.modelsHashChanged, true);
  assert.deepEqual([...syncRes.invalidatedUrls], ['/violin-scores/vcl-bach-chaconne.json']);

  const modelCacheAfter = await caches.open(sw.MODEL_CACHE);
  assert.equal(
    await modelCacheAfter.match('/models/violin/violin.glb'),
    undefined,
    'updated modelsHash must purge stale GLB from pianovis-models-v2',
  );
  assert.equal(await sw.readStoredModelsHash(modelCacheAfter), 'models-v2');
  assert.equal(
    postedMessages.some((m) => m.type === 'PIANOVIS_MODELS_INVALIDATED' && m.hash === 'models-v2'),
    true,
  );
  assert.equal(
    postedMessages.some(
      (m) =>
        m.type === 'PIANOVIS_SCORES_INVALIDATED' &&
        m.urls.includes('/violin-scores/vcl-bach-chaconne.json'),
    ),
    true,
  );

  // Verify vite.config.ts defines computeModelsHash and emits modelsHash into ScoresManifestPayload
  const viteConfigSrc = fs.readFileSync(path.join(ROOT_DIR, 'vite.config.ts'), 'utf8');
  assert.match(viteConfigSrc, /function computeModelsHash\b/);
  assert.match(viteConfigSrc, /\bmodelsHash\b/);
});

test('violinModelCache deduplicates concurrent GLB loads, persists to CacheStorage, and clones independent materials sharing GPU geometry & textures', async () => {
  mod.clearViolinRuntimeCachesForTest();
  assert.equal(mod.VIOLIN_MODEL_URL, '/models/violin/violin.glb');
  assert.equal(mod.BOW_MODEL_URL, '/models/violin/bow.glb');
  assert.equal(mod.MODEL_CACHE_NAME, 'pianovis-models-v2');
  assert.equal(mod.VIOLIN_SCORE_CACHE_NAME, 'pianovis-violin-scores-v1');
  assert.equal(mod.areViolinModelsCached(), false);

  const { caches } = createMemoryCacheStorage();
  const fetchCounts = { violin: 0, bow: 0 };

  const mockFetch = async (input) => {
    const url = typeof input === 'string' ? input : input.url;
    const pathname = new URL(url, 'https://piano.ypw.io').pathname;
    await new Promise((r) => setTimeout(r, 15));
    if (pathname === '/models/violin/violin.glb') {
      fetchCounts.violin += 1;
      return new Response(REAL_VIOLIN_GLB, {
        status: 200,
        headers: { 'content-type': 'model/gltf-binary' },
      });
    }
    if (pathname === '/models/violin/bow.glb') {
      fetchCounts.bow += 1;
      return new Response(REAL_BOW_GLB, {
        status: 200,
        headers: { 'content-type': 'model/gltf-binary' },
      });
    }
    return new Response('not found', { status: 404 });
  };

  // Fire 4 concurrent requests for each model: must deduplicate to 1 fetch + 1 GLTFLoader parse each
  const [v1, v2, v3, v4, b1, b2, b3, b4] = await Promise.all([
    mod.getCachedViolinModelTemplate({ fetchFn: mockFetch, cachesApi: caches }),
    mod.getCachedViolinModelTemplate({ fetchFn: mockFetch, cachesApi: caches }),
    mod.getCachedViolinModelTemplate({ fetchFn: mockFetch, cachesApi: caches }),
    mod.getCachedViolinModelTemplate({ fetchFn: mockFetch, cachesApi: caches }),
    mod.getCachedBowModelTemplate({ fetchFn: mockFetch, cachesApi: caches }),
    mod.getCachedBowModelTemplate({ fetchFn: mockFetch, cachesApi: caches }),
    mod.getCachedBowModelTemplate({ fetchFn: mockFetch, cachesApi: caches }),
    mod.getCachedBowModelTemplate({ fetchFn: mockFetch, cachesApi: caches }),
  ]);

  assert.equal(fetchCounts.violin, 1, 'concurrent violin.glb loads must fetch once');
  assert.equal(fetchCounts.bow, 1, 'concurrent bow.glb loads must fetch once');
  assert.equal(v1, v2);
  assert.equal(v2, v3);
  assert.equal(v3, v4);
  assert.equal(b1, b2);
  assert.equal(b2, b3);
  assert.equal(b3, b4);
  assert.equal(mod.areViolinModelsCached(), true);

  // Clone instances and verify geometry + texture sharing vs per-instance material isolation
  const cloneA = mod.cloneModelSharingResources(v1);
  const cloneB = mod.cloneModelSharingResources(v1);
  assert.notEqual(cloneA, v1);
  assert.notEqual(cloneB, v1);
  assert.notEqual(cloneA, cloneB);

  const collectMeshes = (root) => {
    const list = [];
    root.traverse((n) => {
      if (n.isMesh) list.push(n);
    });
    return list;
  };

  const tplMeshes = collectMeshes(v1);
  const meshesA = collectMeshes(cloneA);
  const meshesB = collectMeshes(cloneB);
  assert.ok(tplMeshes.length >= 1, 'expected at least 1 mesh in violin.glb');
  assert.equal(meshesA.length, tplMeshes.length);
  assert.equal(meshesB.length, tplMeshes.length);

  for (let i = 0; i < tplMeshes.length; i += 1) {
    assert.equal(
      meshesA[i].geometry,
      tplMeshes[i].geometry,
      'cloned mesh must share GPU BufferGeometry with template',
    );
    assert.equal(meshesB[i].geometry, tplMeshes[i].geometry);
    assert.equal(mod.isSharedViolinResource(meshesA[i].geometry), true);

    assert.notEqual(
      meshesA[i].material,
      tplMeshes[i].material,
      'cloned mesh must own a distinct Material instance',
    );
    assert.notEqual(meshesA[i].material, meshesB[i].material);

    if (tplMeshes[i].material.map) {
      assert.equal(
        meshesA[i].material.map,
        tplMeshes[i].material.map,
        'cloned material must share GPU Texture map reference with template',
      );
      assert.equal(mod.isSharedViolinResource(meshesA[i].material.map), true);
    }
  }

  // Mutate & dispose cloneA's material/transform: template and cloneB stay completely unharmed
  const origHex = tplMeshes[0].material.color.getHex();
  const origEnvIntensity = tplMeshes[0].material.envMapIntensity;
  cloneA.scale.setScalar(3.5);
  meshesA[0].material.color.setHex(0x123456);
  meshesA[0].material.envMapIntensity = 9.9;
  meshesA[0].material.dispose();

  assert.equal(v1.scale.x, 1);
  assert.equal(tplMeshes[0].material.color.getHex(), origHex);
  assert.equal(tplMeshes[0].material.envMapIntensity, origEnvIntensity);
  assert.equal(meshesB[0].material.color.getHex(), origHex);

  // Clear in-memory singleton templates (simulating page reload) while keeping CacheStorage:
  // reloading templates must hit pianovis-models-v2 with ZERO additional network fetches!
  mod.clearViolinRuntimeCachesForTest();
  assert.equal(mod.areViolinModelsCached(), false);

  const [vFromCache, bFromCache] = await Promise.all([
    mod.getCachedViolinModelTemplate({
      cachesApi: caches,
      fetchFn: async () => {
        throw new Error('network fetch must not be called when pianovis-models-v2 is populated');
      },
    }),
    mod.getCachedBowModelTemplate({
      cachesApi: caches,
      fetchFn: async () => {
        throw new Error('network fetch must not be called when pianovis-models-v2 is populated');
      },
    }),
  ]);
  assert.ok(vFromCache.isGroup);
  assert.ok(bFromCache.isGroup);
  assert.equal(fetchCounts.violin, 1);
  assert.equal(fetchCounts.bow, 1);

  mod.clearViolinRuntimeCachesForTest();
});

test('preloadViolinModels respects saveData, handles missing CacheStorage/SSR safely, and loadViolinScoreJsonCached uses memory LRU + CacheStorage', async () => {
  mod.clearViolinRuntimeCachesForTest();

  // 1. saveData=true skips all fetches
  let saveDataFetches = 0;
  await mod.preloadViolinModels({
    saveData: true,
    fetchFn: async () => {
      saveDataFetches += 1;
      return new Response(REAL_BOW_GLB);
    },
  });
  assert.equal(saveDataFetches, 0);
  assert.equal(mod.areViolinModelsCached(), false);

  // 2. Missing CacheStorage + SSR relative-URL failure resolves cleanly without throwing
  await mod.preloadViolinModels({
    saveData: false,
    cachesApi: null,
    fetchFn: async () => {
      throw new TypeError('Failed to parse URL from /models/violin/violin.glb');
    },
  });
  assert.equal(mod.areViolinModelsCached(), false);

  // 3. loadViolinScoreJsonCached: fetch -> in-memory LRU -> CacheStorage persistence across resets
  const { caches, getMatchCount } = createMemoryCacheStorage();
  let scoreNetworkFetches = 0;
  const mockScoreFetch = async (url) => {
    scoreNetworkFetches += 1;
    return new Response(
      JSON.stringify({
        url,
        notes: [
          { id: 'c1', midi: 55, startBeat: 0, durationBeats: 2, velocity: 90 },
          { id: 'c2', midi: 62, startBeat: 0, durationBeats: 2, velocity: 90 },
          { id: 'c3', midi: 71, startBeat: 0, durationBeats: 2, velocity: 92 },
        ],
        totalBeats: 8,
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };

  const scoreUrl = '/violin-scores/vcl-bach-g-minor-adagio.json';
  const loaded1 = await mod.loadViolinScoreJsonCached(scoreUrl, undefined, {
    fetchFn: mockScoreFetch,
    cachesApi: caches,
  });
  assert.equal(loaded1.notes.length, 3);
  assert.equal(scoreNetworkFetches, 1);

  // Immediate repeat hits in-memory LRU with 0 fetches AND 0 CacheStorage lookups
  const matchesBeforeMemHit = getMatchCount();
  const loaded2 = await mod.loadViolinScoreJsonCached(scoreUrl, undefined, {
    fetchFn: mockScoreFetch,
    cachesApi: caches,
  });
  assert.equal(loaded2.notes.length, 3);
  assert.equal(scoreNetworkFetches, 1);
  assert.equal(getMatchCount(), matchesBeforeMemHit, 'in-memory LRU hit should skip CacheStorage');

  // Clear in-memory LRU -> serves from pianovis-violin-scores-v1 CacheStorage with 0 network fetches
  mod.clearViolinRuntimeCachesForTest();
  const loaded3 = await mod.loadViolinScoreJsonCached(scoreUrl, undefined, {
    cachesApi: caches,
    fetchFn: async () => {
      throw new Error('must serve from pianovis-violin-scores-v1 without hitting network');
    },
  });
  assert.equal(loaded3.notes.length, 3);
  assert.equal(scoreNetworkFetches, 1);

  // Pre-aborted AbortSignal rejects immediately with AbortError
  const abortedCtrl = new AbortController();
  abortedCtrl.abort();
  await assert.rejects(
    () => mod.loadViolinScoreJsonCached('/violin-scores/aborted.json', abortedCtrl.signal),
    (err) => err && err.name === 'AbortError',
  );

  mod.clearViolinRuntimeCachesForTest();
});

test('loadViolinPlayerModule and scheduleIdleViolinPreload cache ViolinVisualizerPage and respect saveData', async () => {
  mod.resetPlayerModuleCacheForTest();
  assert.equal(mod.getCachedViolinPlayerModule(), null);

  const fakeViolinModule = { ViolinVisualizerPage: () => null };
  let attempts = 0;
  const loaded = await mod.loadViolinPlayerModule({
    retryDelayMs: 5,
    online: true,
    loader: async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError('Failed to fetch dynamically imported module: /assets/ViolinVisualizerPage.js');
      }
      return fakeViolinModule;
    },
  });

  assert.equal(loaded, fakeViolinModule);
  assert.equal(attempts, 2);
  assert.equal(mod.getCachedViolinPlayerModule(), fakeViolinModule);

  // preloadViolinAssets skips on saveData=true and warms both chunk + models on saveData=false
  mod.resetPlayerModuleCacheForTest();
  let modelWarmCalls = 0;
  const skipped = await mod.preloadViolinAssets({
    saveData: true,
    loader: async () => fakeViolinModule,
    preloadModels: async () => {
      modelWarmCalls += 1;
    },
  });
  assert.equal(skipped, false);
  assert.equal(modelWarmCalls, 0);

  const warmed = await mod.preloadViolinAssets({
    saveData: false,
    loader: async () => fakeViolinModule,
    preloadModels: async () => {
      modelWarmCalls += 1;
    },
  });
  assert.equal(warmed, true);
  assert.equal(modelWarmCalls, 1);
  assert.equal(mod.getCachedViolinPlayerModule(), fakeViolinModule);

  // scheduleIdleViolinPreload fires during idle callback on browser window and supports cancellation
  const origWindow = globalThis.window;
  const origDocument = globalThis.document;
  try {
    const idleQueue = [];
    globalThis.document = { readyState: 'complete' };
    globalThis.window = {
      setTimeout,
      clearTimeout,
      requestIdleCallback(cb) {
        const id = idleQueue.length + 1;
        idleQueue.push({ id, cb, cancelled: false });
        return id;
      },
      cancelIdleCallback(id) {
        const item = idleQueue.find((q) => q.id === id);
        if (item) item.cancelled = true;
      },
    };

    let idleRuns = 0;
    const cancel = mod.scheduleIdleViolinPreload({
      saveData: false,
      waitForServiceWorker: false,
      onLoad: async () => {
        idleRuns += 1;
      },
    });
    assert.equal(idleQueue.length, 1);
    cancel();
    assert.equal(idleQueue[0].cancelled, true);

    mod.scheduleIdleViolinPreload({
      saveData: false,
      waitForServiceWorker: false,
      onLoad: async () => {
        idleRuns += 1;
      },
    });
    assert.equal(idleQueue.length, 2);
    idleQueue[1].cb();
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(idleRuns, 1);
  } finally {
    globalThis.window = origWindow;
    globalThis.document = origDocument;
  }

  mod.resetPlayerModuleCacheForTest();
});

test('public/sw.js caches /audio/violin/*.mp3 in persistent pianovis-audio-v1 with zero second fetch', async () => {
  const fetched = [];
  let currentAudioHash = 'violin-audio-h1';
  const { sw, caches } = loadSwSandbox({
    fetch: async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      const pathname = new URL(url, 'https://piano.ypw.io').pathname;
      fetched.push(pathname);
      if (/^\/audio\/violin\/[^/]+\.mp3$/.test(pathname)) {
        return new Response(new Uint8Array([0x49, 0x44, 0x33, 0x04, 0x00, 0x00]), {
          status: 200,
          headers: { 'content-type': 'audio/mpeg' },
        });
      }
      if (pathname === '/scores-manifest.json') {
        return new Response(
          JSON.stringify({
            version: `v-${currentAudioHash}`,
            audioHash: currentAudioHash,
            scores: {},
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response('not found', { status: 404 });
    },
  });

  assert.equal(sw.AUDIO_CACHE, 'pianovis-audio-v1');
  assert.equal(mod.VIOLIN_AUDIO_URLS.length, 15);
  for (const url of mod.VIOLIN_AUDIO_URLS) {
    assert.equal(sw.isAudioAssetPath(url), true, `expected SW to match violin sample ${url}`);
  }
  assert.equal(sw.isAudioAssetPath('/audio/violin/spic-A4.mp3'), true);
  assert.equal(sw.isAudioAssetPath('/audio/violin/pizz-A4.mp3'), true);
  assert.equal(sw.isAudioAssetPath('/audio/violin/ATTRIBUTION.md'), false);

  const scoreCache = await caches.open(sw.SCORE_CACHE);
  await sw.writeStoredManifest(scoreCache, {
    version: 'v1',
    audioHash: currentAudioHash,
    scores: {},
  });

  // 1st request to /audio/violin/A4.mp3 fetches from network and stores into pianovis-audio-v1
  const reqA4 = new Request('https://piano.ypw.io/audio/violin/A4.mp3');
  const res1 = await sw.handleAudioAsset(reqA4, '/audio/violin/A4.mp3');
  assert.equal(res1.status, 200);
  assert.equal(fetched.filter((p) => p === '/audio/violin/A4.mp3').length, 1);

  // 2nd request serves directly from pianovis-audio-v1 with ZERO network fetches
  const res2 = await sw.handleAudioAsset(reqA4, '/audio/violin/A4.mp3');
  assert.equal(res2.status, 200);
  assert.equal(
    fetched.filter((p) => p === '/audio/violin/A4.mp3').length,
    1,
    'cached violin MP3 sample must not trigger a second network fetch',
  );

  const audioCache = await caches.open('pianovis-audio-v1');
  assert.ok(await audioCache.match('/audio/violin/A4.mp3'));
  assert.equal(await sw.readStoredAudioHash(audioCache), 'violin-audio-h1');

  // Manifest audioHash update purges stale violin MP3s from pianovis-audio-v1
  currentAudioHash = 'violin-audio-h2';
  const syncRes = await sw.syncScoresManifest({ force: true });
  assert.equal(syncRes.ok, true);
  assert.equal(syncRes.audioHashChanged, true);
  const audioCacheAfter = await caches.open('pianovis-audio-v1');
  assert.equal(await audioCacheAfter.match('/audio/violin/A4.mp3'), undefined);
});

test('prefetchViolinAudio warms all 15 violin MP3s into pianovis-audio-v1 with concurrency <= 4, skips cached entries, and respects saveData', async () => {
  mod.resetPlayerModuleCacheForTest();
  assert.equal(mod.AUDIO_CACHE_NAME, 'pianovis-audio-v1');
  assert.equal(mod.VIOLIN_AUDIO_URLS.length, 15);

  const { caches } = createMemoryCacheStorage();
  const audioCache = await caches.open(mod.AUDIO_CACHE_NAME);
  await audioCache.put(
    '/audio/violin/A4.mp3',
    new Response(new Uint8Array([0x49, 0x44, 0x33]), {
      status: 200,
      headers: { 'content-type': 'audio/mpeg' },
    }),
  );

  // 1. saveData=true skips all network fetches
  const saveDataSummary = await mod.prefetchViolinAudio({
    saveData: true,
    cachesApi: caches,
    fetchFn: async () => {
      throw new Error('must not fetch violin audio when saveData=true');
    },
  });
  assert.equal(saveDataSummary.total, 15);
  assert.equal(saveDataSummary.fetched, 0);
  assert.equal(saveDataSummary.skipped, 15);

  // 2. Prefetches remaining 14 violin MP3s with concurrency <= 4 and skips pre-cached A4.mp3
  let inFlight = 0;
  let maxInFlight = 0;
  const fetchedUrls = [];
  const summary = await mod.prefetchViolinAudio({
    saveData: false,
    cachesApi: caches,
    concurrency: 4,
    fetchFn: async (url) => {
      fetchedUrls.push(url);
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 6));
      inFlight -= 1;
      return new Response(new Uint8Array([0x49, 0x44, 0x33, 0x04]), {
        status: 200,
        headers: { 'content-type': 'audio/mpeg' },
      });
    },
  });

  assert.equal(summary.total, 15);
  assert.equal(summary.skipped, 1);
  assert.equal(summary.fetched, 14);
  assert.equal(summary.failed, 0);
  assert.equal(fetchedUrls.includes('/audio/violin/A4.mp3'), false);
  assert.ok(
    maxInFlight <= 4 && maxInFlight >= 2,
    `expected bounded concurrency <= 4, got ${maxInFlight}`,
  );

  // 3. Re-running skips all 15 with ZERO network fetches
  let repeatFetches = 0;
  const summary2 = await mod.prefetchViolinAudio({
    saveData: false,
    cachesApi: caches,
    fetchFn: async () => {
      repeatFetches += 1;
      return new Response(new Uint8Array([1]), {
        status: 200,
        headers: { 'content-type': 'audio/mpeg' },
      });
    },
  });
  assert.equal(repeatFetches, 0);
  assert.equal(summary2.skipped, 15);
  assert.equal(summary2.fetched, 0);

  mod.resetPlayerModuleCacheForTest();
});

test('collectViolinPreviews packs all 340 violin scores into PVSP v1 binary and round-trips through loadViolinPreviewPack & SW PREVIEW_CACHE', async () => {
  const {
    VIOLIN_PREVIEW_ASSET,
    collectViolinPreviews,
    normalizeViolinPreviewField,
    packSongPreviews,
  } = await import('./pack_song_previews.mjs');

  // Verify zero esbuild warnings (e.g. no duplicate object literal keys) when bundling pack_song_previews.mjs & vite.config.ts
  const packBuild = buildSync({
    entryPoints: [path.join(ROOT_DIR, 'scripts/pack_song_previews.mjs')],
    bundle: false,
    write: false,
    format: 'esm',
    platform: 'node',
    logLevel: 'silent',
  });
  assert.equal(packBuild.warnings.length, 0, 'pack_song_previews.mjs must compile with zero esbuild warnings');

  const viteBuild = buildSync({
    entryPoints: [path.join(ROOT_DIR, 'vite.config.ts')],
    bundle: false,
    write: false,
    format: 'esm',
    platform: 'node',
    logLevel: 'silent',
  });
  assert.equal(viteBuild.warnings.length, 0, 'vite.config.ts must compile with zero esbuild warnings');

  assert.equal(VIOLIN_PREVIEW_ASSET, 'previews/violin-previews.v1.bin');
  const { entries, missing } = collectViolinPreviews();
  assert.equal(missing.length, 0, 'all violin scores must provide a valid preview');
  assert.equal(entries.length, 340, `expected 340 violin previews, got ${entries.length}`);

  // Verify normalizeViolinPreviewField id precedence on PVSP object & array forms
  const pvspSample = entries[0];
  assert.equal(
    normalizeViolinPreviewField(
      { id: 'outer-id', preview: { ...pvspSample, id: 'explicit-inner-id' } },
      'fallback-id',
    ).id,
    'explicit-inner-id',
  );
  assert.equal(
    normalizeViolinPreviewField(
      { id: 'outer-id', preview: { ...pvspSample, id: '' } },
      'fallback-id',
    ).id,
    'outer-id',
  );
  assert.equal(
    normalizeViolinPreviewField(
      { preview: { ...pvspSample, id: '' } },
      'fallback-id',
    ).id,
    'fallback-id',
  );

  const packed = packSongPreviews(entries);
  assert.ok(packed.byteLength > 10_000 && packed.byteLength < 150_000, `unexpected pack size: ${packed.byteLength}`);

  const arrayBuffer = packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength);
  const decodedExcerpts = mod.parseSongPreviewPack(arrayBuffer);
  assert.equal(decodedExcerpts.size, 340);

  // Verify loadViolinPreviewPack memoization & PreviewNote[] decoding
  mod.resetViolinPreviewPackForTest();
  const origFetch = globalThis.fetch;
  let packFetchCalls = 0;
  globalThis.fetch = async (input) => {
    const url = typeof input === 'string' ? input : input.url;
    assert.equal(url, '/previews/violin-previews.v1.bin');
    packFetchCalls += 1;
    return new Response(packed, {
      status: 200,
      headers: { 'content-type': 'application/octet-stream' },
    });
  };
  try {
    const [map1, map2] = await Promise.all([
      mod.loadViolinPreviewPack(),
      mod.loadViolinPreviewPack(),
    ]);
    assert.equal(packFetchCalls, 1, 'loadViolinPreviewPack must memoize in-memory');
    assert.equal(map1, map2);
    assert.equal(map1.size, 340);

    for (const [id, notes] of map1) {
      assert.ok(id.length > 0);
      assert.ok(Array.isArray(notes) && notes.length >= 16, `expected >= 16 notes for ${id}`);
      for (const n of notes) {
        assert.ok(n.s >= 0 && n.s <= 1);
        assert.ok(n.d > 0 && n.d <= 1);
        assert.ok(n.m >= 50 && n.m <= 105);
        assert.ok(n.h === 0 || n.h === 1);
      }
    }
  } finally {
    globalThis.fetch = origFetch;
    mod.resetViolinPreviewPackForTest();
  }

  // Verify Service Worker caches /previews/violin-previews.v1.bin in pianovis-previews-v1 and refreshes on violinPreviewsHash bump
  let serverViolinPackHash = 'vprev-h1';
  let serverPackByteTag = 1;
  const swFetches = [];
  const { sw, caches } = loadSwSandbox({
    fetch: async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      const pathname = new URL(url, 'https://piano.ypw.io').pathname;
      swFetches.push(pathname);
      if (pathname === '/previews/violin-previews.v1.bin') {
        const tagged = new Uint8Array(packed.byteLength);
        tagged.set(packed);
        tagged[packed.byteLength - 1] = serverPackByteTag;
        return new Response(tagged, {
          status: 200,
          headers: { 'content-type': 'application/octet-stream' },
        });
      }
      if (pathname === '/scores-manifest.json') {
        return new Response(
          JSON.stringify({
            version: `v-${serverViolinPackHash}`,
            previewsHash: 'piano-p1',
            violinPreviewsHash: serverViolinPackHash,
            scores: {},
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response('not found', { status: 404 });
    },
  });

  assert.equal(sw.VIOLIN_PREVIEW_PATH, '/previews/violin-previews.v1.bin');
  const scoreCache = await caches.open(sw.SCORE_CACHE);
  await sw.writeStoredManifest(scoreCache, {
    version: 'v-vprev-h1',
    previewsHash: 'piano-p1',
    violinPreviewsHash: 'vprev-h1',
    scores: {},
  });

  const makePreviewEvent = () => {
    const waits = [];
    return {
      request: new Request('https://piano.ypw.io/previews/violin-previews.v1.bin'),
      waitUntil: (p) => waits.push(p),
      flush: () => Promise.all(waits),
    };
  };

  const pev1 = makePreviewEvent();
  const pres1 = await sw.handleViolinPreviewPack(pev1);
  await pev1.flush();
  assert.equal((await pres1.arrayBuffer()).byteLength, packed.byteLength);

  const previewCache = await caches.open(sw.PREVIEW_CACHE);
  assert.ok(await previewCache.match('/previews/violin-previews.v1.bin'));
  assert.equal(await sw.readStoredViolinPreviewHash(previewCache), 'vprev-h1');

  // Bump violinPreviewsHash -> manifest sync proactively refreshes violin-previews.v1.bin in PREVIEW_CACHE
  serverViolinPackHash = 'vprev-h2';
  serverPackByteTag = 2;
  const syncRes = await sw.syncScoresManifest({ force: true });
  assert.equal(syncRes.ok, true);
  assert.equal(syncRes.violinPreviewsHashChanged, true);
  assert.equal(await sw.readStoredViolinPreviewHash(previewCache), 'vprev-h2');
  const refreshedBytes = new Uint8Array(
    await (await previewCache.match('/previews/violin-previews.v1.bin')).arrayBuffer(),
  );
  assert.equal(refreshedBytes[refreshedBytes.length - 1], 2);
});

test('violinModelCache sends cache:no-cache and clears stale MODEL_CACHE on hash mismatch', async () => {
  const built = buildSync({
    stdin: {
      resolveDir: SRC_DIR,
      contents: `
        export {
          VIOLIN_MODEL_URL,
          MODEL_CACHE_NAME,
          getCachedViolinModelTemplate,
          clearViolinRuntimeCachesForTest,
        } from './utils/violinModelCache';
      `,
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    define: { __MODELS_HASH__: JSON.stringify('violin-mdl-v2') },
  });
  const violinCacheMod = await import(
    `data:text/javascript;base64,${Buffer.from(built.outputFiles[0].contents).toString('base64')}`
  );
  violinCacheMod.clearViolinRuntimeCachesForTest();
  const { caches } = createMemoryCacheStorage();
  const modelCache = await caches.open(violinCacheMod.MODEL_CACHE_NAME);
  await modelCache.put(
    violinCacheMod.VIOLIN_MODEL_URL,
    new Response(new Uint8Array([1, 2, 3, 4]), {
      status: 200,
      headers: { 'content-type': 'model/gltf-binary' },
    }),
  );
  await modelCache.put(
    '/__pianovis_model_meta__',
    new Response(JSON.stringify({ hash: 'violin-mdl-v1' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
  );

  let seenCacheMode = null;
  let seenFirstByte = null;
  await violinCacheMod.getCachedViolinModelTemplate({
    cachesApi: caches,
    fetchFn: async (_url, init) => {
      seenCacheMode = init?.cache ?? 'default';
      return new Response(new Uint8Array([42, 2, 3, 4]), {
        status: 200,
        headers: { 'content-type': 'model/gltf-binary' },
      });
    },
    parseGlb: async (buf) => {
      seenFirstByte = new Uint8Array(buf)[0];
      return { userData: {}, traverse() {} };
    },
  });
  assert.equal(seenCacheMode, 'no-cache');
  assert.equal(seenFirstByte, 42);
  const meta = await (
    await (await caches.open(violinCacheMod.MODEL_CACHE_NAME)).match('/__pianovis_model_meta__')
  ).json();
  assert.equal(meta.hash, 'violin-mdl-v2');
  violinCacheMod.clearViolinRuntimeCachesForTest();
});
