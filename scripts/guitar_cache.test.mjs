import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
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
        AUDIO_CACHE_NAME,
        GUITAR_AUDIO_URLS,
        getCachedGuitarPlayerModule,
        loadGuitarPlayerModule,
        prefetchGuitarAudio,
        preloadGuitarAssets,
        scheduleIdleGuitarPreload,
        resetPlayerModuleCacheForTest,
      } from './utils/modulePreload';
      export {
        GUITAR_PREVIEW_PACK_URL,
        parseSongPreviewPack,
        loadGuitarPreviewPack,
        resetGuitarPreviewPackForTest,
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
    '../components/GuitarVisualizerPage',
    './components/GuitarVisualizerPage',
    '../data/guitar/guitarCatalog',
    './guitarCatalog',
    '../data/violin/violinCatalog',
    './violinCatalog',
  ],
});

const mod = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
);

function createMemoryCacheStorage() {
  const stores = new Map();
  function openStore(name) {
    if (!stores.has(name)) stores.set(name, new Map());
    const bucket = stores.get(name);
    return {
      async match(req) {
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
      GUITAR_PREVIEW_PATH,
      GUITAR_PREVIEW_META_URL,
      isModelAssetPath,
      isAudioAssetPath,
      isScoreJsonPath,
      parseScorePathname,
      isCacheableResponse,
      handleModelAsset,
      handleAudioAsset,
      handleScoreJson,
      handleGuitarPreviewPack,
      putScoreWithLru,
      readScoreLruMeta,
      readStoredModelsHash,
      readStoredAudioHash,
      readStoredGuitarPreviewHash,
      writeStoredManifest,
      syncScoresManifest,
    };`,
    sandbox,
  );
  return { sw: sandbox.__swTest, caches, stores, postedMessages, listeners };
}

test('public/sw.js matches guitar model, audio, score, and preview paths cleanly', () => {
  const { sw } = loadSwSandbox();

  assert.equal(sw.GUITAR_PREVIEW_PATH, '/previews/guitar-previews.v1.bin');
  assert.equal(sw.GUITAR_PREVIEW_META_URL, '/__pianovis_guitar_preview_meta__');

  // Models
  assert.equal(sw.isModelAssetPath('/models/guitar/guitar.glb'), true);
  assert.equal(sw.isModelAssetPath('/models/violin/violin.glb'), true);
  assert.equal(sw.isModelAssetPath('/models/hands/left.glb'), true);
  assert.equal(sw.isModelAssetPath('/models/guitar/sub/guitar.glb'), false);
  assert.equal(sw.isModelAssetPath('/models/guitar/ATTRIBUTION.md'), false);
  assert.equal(sw.isModelAssetPath('/models/cello/cello.glb'), false);

  // Audio
  for (const url of mod.GUITAR_AUDIO_URLS) {
    assert.equal(sw.isAudioAssetPath(url), true, `expected SW audio regex match for ${url}`);
  }
  assert.equal(sw.isAudioAssetPath('/audio/guitar/ATTRIBUTION.md'), false);
  assert.equal(sw.isAudioAssetPath('/audio/guitar/sub/E2.mp3'), false);

  // Scores
  assert.equal(sw.isScoreJsonPath('/guitar-scores/tarrega-lagrima-guitar.json'), true);
  assert.equal(sw.isScoreJsonPath('/guitar-scores/nested/bad.json'), false);
  assert.deepEqual(
    JSON.parse(JSON.stringify(sw.parseScorePathname('/guitar-scores/tarrega-lagrima-guitar.json'))),
    {
      bucket: 'guitarScores',
      prefix: '/guitar-scores/',
      id: 'tarrega-lagrima-guitar',
    },
  );

  // Response MIME guard
  assert.equal(
    sw.isCacheableResponse(
      '/previews/guitar-previews.v1.bin',
      new Response(new Uint8Array([1, 2, 3, 4]), {
        status: 200,
        headers: { 'content-type': 'application/octet-stream' },
      }),
    ),
    true,
  );
  assert.equal(
    sw.isCacheableResponse(
      '/previews/guitar-previews.v1.bin',
      new Response('<!doctype html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      }),
    ),
    false,
  );
});

test('public/sw.js caches guitar scores, models, audio, and preview pack with manifest diff invalidation and LRU', async () => {
  let scoreVer = 1;
  let guitarPrevHash = 'gprev-h1';
  let packByteTag = 11;
  let audioHash = 'aud-h1';
  let modelsHash = 'mdl-h1';
  const fetched = [];

  const { sw, caches, postedMessages } = loadSwSandbox({
    fetch: async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      const pathname = new URL(url, 'https://piano.ypw.io').pathname;
      fetched.push(pathname);

      if (pathname === '/models/guitar/guitar.glb') {
        return new Response(new Uint8Array([0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0]), {
          status: 200,
          headers: { 'content-type': 'model/gltf-binary' },
        });
      }
      if (pathname === '/audio/guitar/E4.mp3') {
        return new Response(new Uint8Array([0x49, 0x44, 0x33, 0x04]), {
          status: 200,
          headers: { 'content-type': 'audio/mpeg' },
        });
      }
      if (pathname === '/guitar-scores/g-lagrima.json') {
        return new Response(JSON.stringify({ id: 'g-lagrima', ver: scoreVer }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (pathname === '/guitar-scores/g-keep.json') {
        return new Response(JSON.stringify({ id: 'g-keep', ver: 1 }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (pathname === '/previews/guitar-previews.v1.bin') {
        return new Response(new Uint8Array([0x50, 0x56, 0x53, packByteTag]), {
          status: 200,
          headers: { 'content-type': 'application/octet-stream' },
        });
      }
      if (pathname === '/scores-manifest.json') {
        return new Response(
          JSON.stringify({
            version: `v-${scoreVer}-${guitarPrevHash}`,
            previewsHash: 'piano-p1',
            violinPreviewsHash: 'violin-p1',
            guitarPreviewsHash: guitarPrevHash,
            audioHash,
            modelsHash,
            scores: {},
            guitarScores: {
              'g-lagrima': `gl-h${scoreVer}`,
              'g-keep': 'gk-h1',
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response('not found', { status: 404 });
    },
  });

  const scoreCache = await caches.open(sw.SCORE_CACHE);
  await sw.writeStoredManifest(scoreCache, {
    version: 'v-init',
    previewsHash: 'piano-p1',
    violinPreviewsHash: 'violin-p1',
    guitarPreviewsHash: 'gprev-h1',
    audioHash: 'aud-h1',
    modelsHash: 'mdl-h1',
    scores: {},
    guitarScores: {
      'g-lagrima': 'gl-h1',
      'g-keep': 'gk-h1',
      'g-removed': 'gr-h1',
    },
  });

  const makeEvent = (url) => {
    const waits = [];
    return {
      request: new Request(url),
      waitUntil: (p) => waits.push(p),
      flush: () => Promise.all(waits),
    };
  };

  // Guitar GLB cached in pianovis-models-v2 with 0 second fetch
  await sw.handleModelAsset(
    new Request('https://piano.ypw.io/models/guitar/guitar.glb'),
    '/models/guitar/guitar.glb',
  );
  await sw.handleModelAsset(
    new Request('https://piano.ypw.io/models/guitar/guitar.glb'),
    '/models/guitar/guitar.glb',
  );
  assert.equal(fetched.filter((p) => p === '/models/guitar/guitar.glb').length, 1);

  // Guitar MP3 cached in pianovis-audio-v1 with 0 second fetch
  await sw.handleAudioAsset(
    new Request('https://piano.ypw.io/audio/guitar/E4.mp3'),
    '/audio/guitar/E4.mp3',
  );
  await sw.handleAudioAsset(
    new Request('https://piano.ypw.io/audio/guitar/E4.mp3'),
    '/audio/guitar/E4.mp3',
  );
  assert.equal(fetched.filter((p) => p === '/audio/guitar/E4.mp3').length, 1);

  // Guitar preview pack cached under GUITAR_PREVIEW_PATH / GUITAR_PREVIEW_META_URL
  const prevEv = makeEvent('https://piano.ypw.io/previews/guitar-previews.v1.bin');
  await sw.handleGuitarPreviewPack(prevEv);
  await prevEv.flush();
  const previewCache = await caches.open(sw.PREVIEW_CACHE);
  assert.equal(await sw.readStoredGuitarPreviewHash(previewCache), 'gprev-h1');

  // Guitar scores cached in pianovis-scores-v1 with LRU tracking
  for (const id of ['g-lagrima', 'g-keep']) {
    const ev = makeEvent(`https://piano.ypw.io/guitar-scores/${id}.json`);
    await sw.handleScoreJson(ev, `/guitar-scores/${id}.json`);
    await ev.flush();
  }
  await sw.putScoreWithLru(
    new Request('https://piano.ypw.io/guitar-scores/g-removed.json'),
    new Response(JSON.stringify({ id: 'g-removed', ver: 1 }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
    'gr-h1',
  );
  assert.equal(
    fetched.filter((p) => p === '/guitar-scores/g-lagrima.json').length,
    1,
  );
  const lruBefore = await sw.readScoreLruMeta(scoreCache);
  assert.ok(lruBefore.some((e) => e.url === '/guitar-scores/g-lagrima.json' && e.hash === 'gl-h1'));

  // Bump g-lagrima, remove g-removed, bump guitarPreviewsHash, keep g-keep untouched
  scoreVer = 2;
  guitarPrevHash = 'gprev-h2';
  packByteTag = 22;
  audioHash = 'aud-h2';
  modelsHash = 'mdl-h2';

  const syncRes = await sw.syncScoresManifest({
    force: true,
    currentPageUrls: ['/guitar-scores/g-lagrima.json'],
  });
  assert.equal(syncRes.ok, true);
  assert.equal(syncRes.previewsHashChanged, false);
  assert.equal(syncRes.violinPreviewsHashChanged, false);
  assert.equal(syncRes.guitarPreviewsHashChanged, true);
  assert.equal(syncRes.audioHashChanged, true);
  assert.equal(syncRes.modelsHashChanged, true);
  assert.deepEqual(
    new Set(syncRes.invalidatedUrls),
    new Set(['/guitar-scores/g-lagrima.json', '/guitar-scores/g-removed.json']),
  );

  // Removed score evicted, unchanged kept, updated score refetched
  assert.equal(await scoreCache.match('/guitar-scores/g-removed.json'), undefined);
  assert.equal((await (await scoreCache.match('/guitar-scores/g-keep.json')).json()).ver, 1);
  assert.equal((await (await scoreCache.match('/guitar-scores/g-lagrima.json')).json()).ver, 2);

  // Guitar preview pack refreshed in place
  assert.equal(await sw.readStoredGuitarPreviewHash(previewCache), 'gprev-h2');
  const refreshedPrev = new Uint8Array(
    await (await previewCache.match('/previews/guitar-previews.v1.bin')).arrayBuffer(),
  );
  assert.equal(refreshedPrev[3], 22);

  // Invalidated broadcast includes guitar score URLs
  assert.equal(
    postedMessages.some(
      (m) =>
        m.type === 'PIANOVIS_SCORES_INVALIDATED' &&
        m.urls.includes('/guitar-scores/g-lagrima.json') &&
        m.urls.includes('/guitar-scores/g-removed.json'),
    ),
    true,
  );
});

test('guitarCatalogLoader.ts has zero static imports of catalog/ and vite.config.ts isolates guitar chunks', () => {
  const loaderPath = path.join(ROOT_DIR, 'src/data/guitar/guitarCatalogLoader.ts');
  assert.ok(fs.existsSync(loaderPath), 'guitarCatalogLoader.ts must exist');
  const loaderSrc = fs.readFileSync(loaderPath, 'utf8');
  assert.equal(/^\s*import\s+(?!type\b).*['"]\.\/(?:catalog\/|guitarCatalog['"])/m.test(loaderSrc), false);
  assert.equal(/^\s*import\s+(?!type\b).*catalog\//m.test(loaderSrc), false);

  const viteSrc = fs.readFileSync(path.join(ROOT_DIR, 'vite.config.ts'), 'utf8');
  assert.match(viteSrc, /guitarMetaEn\.ts[\s\S]{0,160}return\s+'guitar-meta-en'/);
  assert.match(viteSrc, /src\/data\/guitar\/catalog\/[\s\S]{0,160}return\s+'guitar-catalog-data'/);
  assert.equal(/manualChunks[\s\S]*guitarCatalog\.ts/.test(viteSrc), false, 'guitarCatalog.ts must NOT be placed in manualChunks');
  assert.match(viteSrc, /emitFile\(\{\s*type:\s*'asset',\s*fileName:\s*GUITAR_PREVIEW_ASSET/);

  // Generated binaries/manifests must never be written into public/
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'public/previews/guitar-previews.v1.bin')), false);
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'public/scores-manifest.json')), false);
});

test('pack_song_previews guitar helpers compile with zero warnings and round-trip via loadGuitarPreviewPack', async () => {
  const {
    GUITAR_PREVIEW_ASSET,
    GUITAR_SCORES_DIR,
    normalizeGuitarPreviewField,
    collectGuitarPreviews,
    packSongPreviews,
  } = await import('./pack_song_previews.mjs');

  const packBuild = buildSync({
    entryPoints: [path.join(ROOT_DIR, 'scripts/pack_song_previews.mjs')],
    bundle: false,
    write: false,
    format: 'esm',
    platform: 'node',
    logLevel: 'silent',
  });
  assert.equal(packBuild.warnings.length, 0, 'pack_song_previews.mjs must have zero esbuild warnings');

  const viteBuild = buildSync({
    entryPoints: [path.join(ROOT_DIR, 'vite.config.ts')],
    bundle: false,
    write: false,
    format: 'esm',
    platform: 'node',
    logLevel: 'silent',
  });
  assert.equal(viteBuild.warnings.length, 0, 'vite.config.ts must have zero esbuild warnings');

  assert.equal(GUITAR_PREVIEW_ASSET, 'previews/guitar-previews.v1.bin');
  assert.equal(path.basename(GUITAR_SCORES_DIR), 'guitar-scores');

  // Synthetic temp directory round-trip
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-guitar-pack-'));
  try {
    const sampleScore = {
      id: 'g-test-lagrima',
      bpm: 72,
      totalBeats: 32,
      timeSignature: { numerator: 3, denominator: 4 },
      preview: Array.from({ length: 16 }, (_, i) => ({
        s: i / 16,
        d: 0.04,
        m: 52 + (i % 12),
        h: 1,
      })),
    };
    fs.writeFileSync(path.join(tmpDir, 'g-test-lagrima.json'), JSON.stringify(sampleScore));

    const synth = collectGuitarPreviews({ scoresDir: tmpDir });
    assert.equal(synth.missing.length, 0);
    assert.equal(synth.entries.length, 1);

    // ID precedence on PVSP object
    const pvspField = synth.entries[0];
    assert.equal(
      normalizeGuitarPreviewField({ id: 'outer', preview: { ...pvspField, id: 'inner' } }, 'fallback').id,
      'inner',
    );
    assert.equal(
      normalizeGuitarPreviewField({ id: 'outer', preview: { ...pvspField, id: '' } }, 'fallback').id,
      'outer',
    );
    assert.equal(
      normalizeGuitarPreviewField({ preview: { ...pvspField, id: '' } }, 'fallback').id,
      'fallback',
    );
    assert.equal(normalizeGuitarPreviewField(null, 'x'), null);

    const packed = packSongPreviews(synth.entries);
    const origFetch = globalThis.fetch;
    let fetches = 0;
    mod.resetGuitarPreviewPackForTest();
    globalThis.fetch = async (url) => {
      assert.equal(url, '/previews/guitar-previews.v1.bin');
      fetches += 1;
      return new Response(packed, {
        status: 200,
        headers: { 'content-type': 'application/octet-stream' },
      });
    };
    try {
      const [m1, m2] = await Promise.all([
        mod.loadGuitarPreviewPack(),
        mod.loadGuitarPreviewPack(),
      ]);
      assert.equal(fetches, 1, 'loadGuitarPreviewPack must memoize in-memory');
      assert.equal(m1, m2);
      assert.equal(m1.size, 1);
      assert.equal(m1.get('g-test-lagrima')?.length, 16);
    } finally {
      globalThis.fetch = origFetch;
      mod.resetGuitarPreviewPackForTest();
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Real public/guitar-scores directory check when populated
  if (fs.existsSync(GUITAR_SCORES_DIR)) {
    const jsonFiles = fs.readdirSync(GUITAR_SCORES_DIR).filter((f) => f.endsWith('.json'));
    if (jsonFiles.length > 0) {
      const real = collectGuitarPreviews();
      assert.equal(real.missing.length, 0, `missing previews in real guitar scores: ${real.missing.slice(0, 5).join(', ')}`);
      assert.equal(real.entries.length, jsonFiles.length);
      const realPack = packSongPreviews(real.entries);
      const decoded = mod.parseSongPreviewPack(
        realPack.buffer.slice(realPack.byteOffset, realPack.byteOffset + realPack.byteLength),
      );
      assert.equal(decoded.size, jsonFiles.length);
    }
  }
});

test('GUITAR_AUDIO_URLS matches public/audio/guitar/*.mp3 exactly and prefetchGuitarAudio respects saveData and concurrency', async () => {
  const audioDir = path.join(ROOT_DIR, 'public/audio/guitar');
  const diskFiles = fs
    .readdirSync(audioDir)
    .filter((f) => f.endsWith('.mp3'))
    .map((f) => `/audio/guitar/${f}`)
    .sort();
  assert.deepEqual(
    [...mod.GUITAR_AUDIO_URLS].sort(),
    diskFiles,
    'GUITAR_AUDIO_URLS must match public/audio/guitar/*.mp3 exactly',
  );
  assert.equal(mod.GUITAR_AUDIO_URLS.length, 18);

  mod.resetPlayerModuleCacheForTest();
  const { caches } = createMemoryCacheStorage();
  const audioCache = await caches.open(mod.AUDIO_CACHE_NAME);
  await audioCache.put(
    '/audio/guitar/E4.mp3',
    new Response(new Uint8Array([0x49, 0x44, 0x33]), {
      status: 200,
      headers: { 'content-type': 'audio/mpeg' },
    }),
  );

  const skippedAll = await mod.prefetchGuitarAudio({
    saveData: true,
    cachesApi: caches,
    fetchFn: async () => {
      throw new Error('must not fetch guitar audio on saveData=true');
    },
  });
  assert.equal(skippedAll.total, 18);
  assert.equal(skippedAll.skipped, 18);
  assert.equal(skippedAll.fetched, 0);

  let inFlight = 0;
  let maxInFlight = 0;
  const fetchedUrls = [];
  const summary = await mod.prefetchGuitarAudio({
    saveData: false,
    cachesApi: caches,
    concurrency: 4,
    fetchFn: async (url) => {
      fetchedUrls.push(url);
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight -= 1;
      return new Response(new Uint8Array([0x49, 0x44, 0x33, 0x04]), {
        status: 200,
        headers: { 'content-type': 'audio/mpeg' },
      });
    },
  });
  assert.equal(summary.total, 18);
  assert.equal(summary.skipped, 1);
  assert.equal(summary.fetched, 17);
  assert.equal(summary.failed, 0);
  assert.equal(fetchedUrls.includes('/audio/guitar/E4.mp3'), false);
  assert.ok(maxInFlight <= 4 && maxInFlight >= 2, `expected concurrency 2..4, got ${maxInFlight}`);

  mod.resetPlayerModuleCacheForTest();
});

test('loadGuitarPlayerModule retries transient failures and scheduleIdleGuitarPreload runs ONLY on /guitar', async () => {
  mod.resetPlayerModuleCacheForTest();
  assert.equal(mod.getCachedGuitarPlayerModule(), null);

  const fakeGuitarModule = { GuitarVisualizerPage: () => null };
  let attempts = 0;
  const loaded = await mod.loadGuitarPlayerModule({
    retryDelayMs: 5,
    online: true,
    loader: async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError('Failed to fetch dynamically imported module: /assets/GuitarVisualizerPage.js');
      }
      return fakeGuitarModule;
    },
  });
  assert.equal(loaded, fakeGuitarModule);
  assert.equal(attempts, 2);
  assert.equal(mod.getCachedGuitarPlayerModule(), fakeGuitarModule);

  // preloadGuitarAssets respects saveData and warms player + models + catalog when false
  mod.resetPlayerModuleCacheForTest();
  let modelCalls = 0;
  let catalogCalls = 0;
  assert.equal(
    await mod.preloadGuitarAssets({
      saveData: true,
      loader: async () => fakeGuitarModule,
      preloadModels: async () => {
        modelCalls += 1;
      },
      preloadCatalog: async () => {
        catalogCalls += 1;
      },
    }),
    false,
  );
  assert.equal(modelCalls, 0);
  assert.equal(catalogCalls, 0);

  assert.equal(
    await mod.preloadGuitarAssets({
      saveData: false,
      preloadAudio: false,
      loader: async () => fakeGuitarModule,
      preloadModels: async () => {
        modelCalls += 1;
      },
      preloadCatalog: async () => {
        catalogCalls += 1;
      },
    }),
    true,
  );
  assert.equal(modelCalls, 1);
  assert.equal(catalogCalls, 1);

  const origWindow = globalThis.window;
  const origDocument = globalThis.document;
  try {
    const idleQueue = [];
    globalThis.document = { readyState: 'complete' };
    globalThis.window = {
      location: { pathname: '/' },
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
    // Must NOT schedule on / or /violin
    mod.scheduleIdleGuitarPreload({
      saveData: false,
      waitForServiceWorker: false,
      onLoad: async () => {
        idleRuns += 1;
      },
    });
    assert.equal(idleQueue.length, 0);

    globalThis.window.location.pathname = '/violin';
    mod.scheduleIdleGuitarPreload({
      saveData: false,
      waitForServiceWorker: false,
      onLoad: async () => {
        idleRuns += 1;
      },
    });
    assert.equal(idleQueue.length, 0);

    // Must schedule on /guitar and support cancellation
    globalThis.window.location.pathname = '/guitar';
    const cancel = mod.scheduleIdleGuitarPreload({
      saveData: false,
      waitForServiceWorker: false,
      onLoad: async () => {
        idleRuns += 1;
      },
    });
    assert.equal(idleQueue.length, 1);
    cancel();
    assert.equal(idleQueue[0].cancelled, true);

    mod.scheduleIdleGuitarPreload({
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

test('dist/index.html (when built) leaks zero guitar or violin chunks', () => {
  const indexHtmlPath = path.join(ROOT_DIR, 'dist/index.html');
  if (!fs.existsSync(indexHtmlPath)) return;
  const html = fs.readFileSync(indexHtmlPath, 'utf8');
  for (const forbidden of [
    'guitarCatalog',
    'guitar-catalog-data',
    'guitar-meta-en',
    'violinCatalog',
    'violin-catalog-data',
    'violin-meta-en',
  ]) {
    assert.equal(
      html.includes(forbidden),
      false,
      `dist/index.html must not reference lazy chunk "${forbidden}"`,
    );
  }
});

test('guitarModelCache sends cache:no-cache and clears stale MODEL_CACHE on hash mismatch', async () => {
  const built = buildSync({
    stdin: {
      resolveDir: SRC_DIR,
      contents: `
        export {
          GUITAR_MODEL_URL,
          MODEL_CACHE_NAME,
          getCachedGuitarModelTemplate,
          clearGuitarRuntimeCachesForTest,
        } from './utils/guitarModelCache';
      `,
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    define: { __MODELS_HASH__: JSON.stringify('guitar-mdl-v2') },
  });
  const guitarCacheMod = await import(
    `data:text/javascript;base64,${Buffer.from(built.outputFiles[0].contents).toString('base64')}`
  );
  guitarCacheMod.clearGuitarRuntimeCachesForTest();
  const { caches } = createMemoryCacheStorage();
  const modelCache = await caches.open(guitarCacheMod.MODEL_CACHE_NAME);
  await modelCache.put(
    guitarCacheMod.GUITAR_MODEL_URL,
    new Response(new Uint8Array([1, 2, 3, 4]), {
      status: 200,
      headers: { 'content-type': 'model/gltf-binary' },
    }),
  );
  await modelCache.put(
    '/__pianovis_model_meta__',
    new Response(JSON.stringify({ hash: 'guitar-mdl-v1' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
  );

  let seenCacheMode = null;
  let seenFirstByte = null;
  await guitarCacheMod.getCachedGuitarModelTemplate({
    cachesApi: caches,
    fetchFn: async (_url, init) => {
      seenCacheMode = init?.cache ?? 'default';
      return new Response(new Uint8Array([77, 2, 3, 4]), {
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
  assert.equal(seenFirstByte, 77);
  const meta = await (
    await (await caches.open(guitarCacheMod.MODEL_CACHE_NAME)).match('/__pianovis_model_meta__')
  ).json();
  assert.equal(meta.hash, 'guitar-mdl-v2');
  guitarCacheMod.clearGuitarRuntimeCachesForTest();
});
