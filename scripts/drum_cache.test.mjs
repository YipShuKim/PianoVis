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

const EXPECTED_DRUM_AUDIO_FILES = [
  'kick.mp3',
  'snare.mp3',
  'hihat-closed.mp3',
  'hihat-open.mp3',
  'hihat-pedal.mp3',
  'snare-mp.mp3',
  'snare-ghost.mp3',
  'kick-soft.mp3',
  'hihat-closed-soft.mp3',
  'ride.mp3',
  'crash-left.mp3',
  'tom-high.mp3',
  'tom-mid.mp3',
  'tom-floor.mp3',
  'crash-right.mp3',
  'ride-bell.mp3',
  'rimshot.mp3',
  'hihat-open-soft.mp3',
  'ride-soft.mp3',
  'crash-left-soft.mp3',
];

const hasDrumModelCache = fs.existsSync(path.join(SRC_DIR, 'utils/drumModelCache.ts'));
const hasDrumCatalogLoader = fs.existsSync(
  path.join(SRC_DIR, 'data/drums/drumCatalogLoader.ts'),
);

const missingModuleStubPlugin = {
  name: 'missing-drum-deps-stub',
  setup(build) {
    if (!hasDrumModelCache) {
      build.onResolve({ filter: /^\.\/drumModelCache$/ }, () => ({
        path: 'drumModelCache',
        namespace: 'stub',
      }));
    }
    if (!hasDrumCatalogLoader) {
      build.onResolve({ filter: /drums\/drumCatalogLoader$/ }, () => ({
        path: 'drumCatalogLoader',
        namespace: 'stub',
      }));
    }
    build.onLoad({ filter: /^drumModelCache$/, namespace: 'stub' }, () => ({
      contents: `
        export function invalidateDrumScoreCache() { return 0; }
        export async function preloadDrumModels() {}
      `,
      loader: 'js',
    }));
    build.onLoad({ filter: /^drumCatalogLoader$/, namespace: 'stub' }, () => ({
      contents: `
        export function getCachedDrumCatalogModule() { return null; }
        export async function loadDrumCatalogModule() { return { DRUM_SONG_CATALOG: [] }; }
      `,
      loader: 'js',
    }));
  },
};

const { outputFiles } = buildSync({
  stdin: {
    resolveDir: SRC_DIR,
    contents: `
      export {
        AUDIO_CACHE_NAME,
        DRUM_AUDIO_URLS,
        getCachedDrumPlayerModule,
        loadDrumPlayerModule,
        prefetchDrumAudio,
        preloadDrumAssets,
        scheduleIdleDrumPreload,
        resetPlayerModuleCacheForTest,
      } from './utils/modulePreload';
      export {
        DRUM_PREVIEW_PACK_URL,
        parseSongPreviewPack,
        loadDrumPreviewPack,
        resetDrumPreviewPackForTest,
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
    '../components/DrumVisualizerPage',
    './components/DrumVisualizerPage',
    '../data/guitar/guitarCatalog',
    './guitarCatalog',
    '../data/violin/violinCatalog',
    './violinCatalog',
    '../data/drums/drumCatalog',
    './drumCatalog',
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
      DRUM_PREVIEW_PATH,
      DRUM_PREVIEW_META_URL,
      isModelAssetPath,
      isAudioAssetPath,
      isScoreJsonPath,
      parseScorePathname,
      isCacheableResponse,
      handleModelAsset,
      handleAudioAsset,
      handleScoreJson,
      handleDrumPreviewPack,
      putScoreWithLru,
      readScoreLruMeta,
      readStoredModelsHash,
      readStoredAudioHash,
      readStoredDrumPreviewHash,
      writeStoredManifest,
      syncScoresManifest,
    };`,
    sandbox,
  );
  return { sw: sandbox.__swTest, caches, stores, postedMessages, listeners };
}

test('public/sw.js matches drum audio, score, hand model, and preview paths cleanly', () => {
  const { sw } = loadSwSandbox();

  assert.equal(sw.DRUM_PREVIEW_PATH, '/previews/drum-previews.v1.bin');
  assert.equal(sw.DRUM_PREVIEW_META_URL, '/__pianovis_drum_preview_meta__');

  // Shared hand models & full drummer model cover drums
  assert.equal(sw.isModelAssetPath('/models/hands/left.glb'), true);
  assert.equal(sw.isModelAssetPath('/models/hands/right.glb'), true);
  assert.equal(sw.isModelAssetPath('/models/drums/drummer.glb'), true);

  // Audio
  for (const url of mod.DRUM_AUDIO_URLS) {
    assert.equal(sw.isAudioAssetPath(url), true, `expected SW audio regex match for ${url}`);
  }
  assert.equal(sw.isAudioAssetPath('/audio/drums/ATTRIBUTION.md'), false);
  assert.equal(sw.isAudioAssetPath('/audio/drums/sub/kick.mp3'), false);

  // Scores
  assert.equal(sw.isScoreJsonPath('/drum-scores/canon-in-d-drums.json'), true);
  assert.equal(sw.isScoreJsonPath('/drum-scores/nested/bad.json'), false);
  assert.deepEqual(
    JSON.parse(JSON.stringify(sw.parseScorePathname('/drum-scores/canon-in-d-drums.json'))),
    {
      bucket: 'drumScores',
      prefix: '/drum-scores/',
      id: 'canon-in-d-drums',
    },
  );

  // Response MIME guard
  assert.equal(
    sw.isCacheableResponse(
      '/previews/drum-previews.v1.bin',
      new Response(new Uint8Array([1, 2, 3, 4]), {
        status: 200,
        headers: { 'content-type': 'application/octet-stream' },
      }),
    ),
    true,
  );
  assert.equal(
    sw.isCacheableResponse(
      '/previews/drum-previews.v1.bin',
      new Response('<!doctype html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      }),
    ),
    false,
  );
});

test('public/sw.js caches drum scores, audio, and preview pack with manifest diff invalidation and LRU', async () => {
  let scoreVer = 1;
  let drumPrevHash = 'dprev-h1';
  let packByteTag = 17;
  let audioHash = 'aud-h1';
  let modelsHash = 'mdl-h1';
  const fetched = [];

  const { sw, caches, postedMessages } = loadSwSandbox({
    fetch: async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      const pathname = new URL(url, 'https://piano.ypw.io').pathname;
      fetched.push(pathname);

      if (pathname === '/audio/drums/kick.mp3') {
        return new Response(new Uint8Array([0x49, 0x44, 0x33, 0x04]), {
          status: 200,
          headers: { 'content-type': 'audio/mpeg' },
        });
      }
      if (pathname === '/drum-scores/d-canon.json') {
        return new Response(JSON.stringify({ id: 'd-canon', ver: scoreVer }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (pathname === '/drum-scores/d-keep.json') {
        return new Response(JSON.stringify({ id: 'd-keep', ver: 1 }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (pathname === '/previews/drum-previews.v1.bin') {
        return new Response(new Uint8Array([0x50, 0x56, 0x53, packByteTag]), {
          status: 200,
          headers: { 'content-type': 'application/octet-stream' },
        });
      }
      if (pathname === '/scores-manifest.json') {
        return new Response(
          JSON.stringify({
            version: `v-${scoreVer}-${drumPrevHash}`,
            previewsHash: 'piano-p1',
            violinPreviewsHash: 'violin-p1',
            guitarPreviewsHash: 'guitar-p1',
            drumPreviewsHash: drumPrevHash,
            audioHash,
            modelsHash,
            scores: {},
            drumScores: {
              'd-canon': `dc-h${scoreVer}`,
              'd-keep': 'dk-h1',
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
    guitarPreviewsHash: 'guitar-p1',
    drumPreviewsHash: 'dprev-h1',
    audioHash: 'aud-h1',
    modelsHash: 'mdl-h1',
    scores: {},
    drumScores: {
      'd-canon': 'dc-h1',
      'd-keep': 'dk-h1',
      'd-removed': 'dr-h1',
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

  // Drum MP3 cached in pianovis-audio-v1 with 0 second fetch
  await sw.handleAudioAsset(
    new Request('https://piano.ypw.io/audio/drums/kick.mp3'),
    '/audio/drums/kick.mp3',
  );
  await sw.handleAudioAsset(
    new Request('https://piano.ypw.io/audio/drums/kick.mp3'),
    '/audio/drums/kick.mp3',
  );
  assert.equal(fetched.filter((p) => p === '/audio/drums/kick.mp3').length, 1);

  // Drum preview pack cached under DRUM_PREVIEW_PATH / DRUM_PREVIEW_META_URL
  const prevEv = makeEvent('https://piano.ypw.io/previews/drum-previews.v1.bin');
  await sw.handleDrumPreviewPack(prevEv);
  await prevEv.flush();
  const previewCache = await caches.open(sw.PREVIEW_CACHE);
  assert.equal(await sw.readStoredDrumPreviewHash(previewCache), 'dprev-h1');

  // Drum scores cached in pianovis-scores-v1 with LRU tracking
  for (const id of ['d-canon', 'd-keep']) {
    const ev = makeEvent(`https://piano.ypw.io/drum-scores/${id}.json`);
    await sw.handleScoreJson(ev, `/drum-scores/${id}.json`);
    await ev.flush();
  }
  await sw.putScoreWithLru(
    new Request('https://piano.ypw.io/drum-scores/d-removed.json'),
    new Response(JSON.stringify({ id: 'd-removed', ver: 1 }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
    'dr-h1',
  );
  assert.equal(fetched.filter((p) => p === '/drum-scores/d-canon.json').length, 1);
  const lruBefore = await sw.readScoreLruMeta(scoreCache);
  assert.ok(lruBefore.some((e) => e.url === '/drum-scores/d-canon.json' && e.hash === 'dc-h1'));

  // Bump d-canon, remove d-removed, bump drumPreviewsHash, keep d-keep untouched
  scoreVer = 2;
  drumPrevHash = 'dprev-h2';
  packByteTag = 33;
  audioHash = 'aud-h2';
  modelsHash = 'mdl-h2';

  const syncRes = await sw.syncScoresManifest({
    force: true,
    currentPageUrls: ['/drum-scores/d-canon.json'],
  });
  assert.equal(syncRes.ok, true);
  assert.equal(syncRes.previewsHashChanged, false);
  assert.equal(syncRes.violinPreviewsHashChanged, false);
  assert.equal(syncRes.guitarPreviewsHashChanged, false);
  assert.equal(syncRes.drumPreviewsHashChanged, true);
  assert.equal(syncRes.audioHashChanged, true);
  assert.equal(syncRes.modelsHashChanged, true);
  assert.deepEqual(
    new Set(syncRes.invalidatedUrls),
    new Set(['/drum-scores/d-canon.json', '/drum-scores/d-removed.json']),
  );

  // Removed score evicted, unchanged kept, updated score refetched
  assert.equal(await scoreCache.match('/drum-scores/d-removed.json'), undefined);
  assert.equal((await (await scoreCache.match('/drum-scores/d-keep.json')).json()).ver, 1);
  assert.equal((await (await scoreCache.match('/drum-scores/d-canon.json')).json()).ver, 2);

  // Drum preview pack refreshed in place
  assert.equal(await sw.readStoredDrumPreviewHash(previewCache), 'dprev-h2');
  const refreshedPrev = new Uint8Array(
    await (await previewCache.match('/previews/drum-previews.v1.bin')).arrayBuffer(),
  );
  assert.equal(refreshedPrev[3], 33);

  // Invalidated broadcast includes drum score URLs
  assert.equal(
    postedMessages.some(
      (m) =>
        m.type === 'PIANOVIS_SCORES_INVALIDATED' &&
        m.urls.includes('/drum-scores/d-canon.json') &&
        m.urls.includes('/drum-scores/d-removed.json'),
    ),
    true,
  );
});

test('drumCatalogLoader.ts (when present) has zero static catalog imports and vite.config.ts isolates drum chunks', () => {
  const loaderPath = path.join(ROOT_DIR, 'src/data/drums/drumCatalogLoader.ts');
  if (fs.existsSync(loaderPath)) {
    const loaderSrc = fs.readFileSync(loaderPath, 'utf8');
    assert.equal(
      /^\s*import\s+(?!type\b).*['"]\.\/(?:catalog\/|drumCatalog['"])/m.test(loaderSrc),
      false,
    );
    assert.equal(/^\s*import\s+(?!type\b).*catalog\//m.test(loaderSrc), false);
  }

  const viteSrc = fs.readFileSync(path.join(ROOT_DIR, 'vite.config.ts'), 'utf8');
  assert.match(viteSrc, /drumMetaEn\.ts[\s\S]{0,160}return\s+'drum-meta-en'/);
  assert.match(viteSrc, /src\/data\/drums\/catalog\/[\s\S]{0,160}return\s+'drum-catalog-data'/);
  assert.equal(
    /manualChunks[\s\S]*drumCatalog\.ts/.test(viteSrc),
    false,
    'drumCatalog.ts must NOT be placed in manualChunks',
  );
  assert.match(viteSrc, /emitFile\(\{\s*type:\s*'asset',\s*fileName:\s*DRUM_PREVIEW_ASSET/);

  // Generated binaries/manifests must never be written into public/
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'public/previews/drum-previews.v1.bin')), false);
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'public/scores-manifest.json')), false);
});

test('pack_song_previews drum helpers compile with zero warnings and round-trip via loadDrumPreviewPack', async () => {
  const {
    DRUM_PREVIEW_ASSET,
    DRUM_SCORES_DIR,
    normalizeDrumPreviewField,
    collectDrumPreviews,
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

  assert.equal(DRUM_PREVIEW_ASSET, 'previews/drum-previews.v1.bin');
  assert.equal(path.basename(DRUM_SCORES_DIR), 'drum-scores');

  // Synthetic temp directory round-trip
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-drum-pack-'));
  try {
    const sampleScore = {
      id: 'd-test-rock-beat',
      bpm: 120,
      totalBeats: 16,
      timeSignature: { numerator: 4, denominator: 4 },
      preview: Array.from({ length: 16 }, (_, i) => ({
        s: i / 16,
        d: 0.04,
        m: i % 4 === 0 ? 36 : i % 4 === 2 ? 38 : 42,
        h: i % 4 === 0 ? 0 : 1,
      })),
    };
    fs.writeFileSync(path.join(tmpDir, 'd-test-rock-beat.json'), JSON.stringify(sampleScore));

    const synth = collectDrumPreviews({ scoresDir: tmpDir });
    assert.equal(synth.missing.length, 0);
    assert.equal(synth.entries.length, 1);

    const pvspField = synth.entries[0];
    assert.equal(
      normalizeDrumPreviewField({ id: 'outer', preview: { ...pvspField, id: 'inner' } }, 'fallback').id,
      'inner',
    );
    assert.equal(
      normalizeDrumPreviewField({ id: 'outer', preview: { ...pvspField, id: '' } }, 'fallback').id,
      'outer',
    );
    assert.equal(
      normalizeDrumPreviewField({ preview: { ...pvspField, id: '' } }, 'fallback').id,
      'fallback',
    );
    assert.equal(normalizeDrumPreviewField(null, 'x'), null);

    const packed = packSongPreviews(synth.entries);
    const origFetch = globalThis.fetch;
    let fetches = 0;
    mod.resetDrumPreviewPackForTest();
    globalThis.fetch = async (url) => {
      assert.equal(url, '/previews/drum-previews.v1.bin');
      fetches += 1;
      return new Response(packed, {
        status: 200,
        headers: { 'content-type': 'application/octet-stream' },
      });
    };
    try {
      const [m1, m2] = await Promise.all([
        mod.loadDrumPreviewPack(),
        mod.loadDrumPreviewPack(),
      ]);
      assert.equal(fetches, 1, 'loadDrumPreviewPack must memoize in-memory');
      assert.equal(m1, m2);
      assert.equal(m1.size, 1);
      assert.equal(m1.get('d-test-rock-beat')?.length, 16);
    } finally {
      globalThis.fetch = origFetch;
      mod.resetDrumPreviewPackForTest();
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Real public/drum-scores directory check when populated
  if (fs.existsSync(DRUM_SCORES_DIR)) {
    const jsonFiles = fs.readdirSync(DRUM_SCORES_DIR).filter((f) => f.endsWith('.json'));
    if (jsonFiles.length > 0) {
      const real = collectDrumPreviews();
      assert.equal(
        real.missing.length,
        0,
        `missing previews in real drum scores: ${real.missing.slice(0, 5).join(', ')}`,
      );
      assert.equal(real.entries.length, jsonFiles.length);
      const realPack = packSongPreviews(real.entries);
      const decoded = mod.parseSongPreviewPack(
        realPack.buffer.slice(realPack.byteOffset, realPack.byteOffset + realPack.byteLength),
      );
      assert.equal(decoded.size, jsonFiles.length);
    }
  }
});

test('DRUM_AUDIO_URLS matches expected/disk audio files and prefetchDrumAudio respects saveData and concurrency', async () => {
  assert.deepEqual(
    [...mod.DRUM_AUDIO_URLS].sort(),
    EXPECTED_DRUM_AUDIO_FILES.map((f) => `/audio/drums/${f}`).sort(),
  );
  assert.equal(mod.DRUM_AUDIO_URLS.length, 20);

  const audioDir = path.join(ROOT_DIR, 'public/audio/drums');
  if (fs.existsSync(audioDir)) {
    const diskFiles = fs
      .readdirSync(audioDir)
      .filter((f) => f.endsWith('.mp3'))
      .map((f) => `/audio/drums/${f}`)
      .sort();
    if (diskFiles.length > 0) {
      assert.deepEqual(
        [...mod.DRUM_AUDIO_URLS].sort(),
        diskFiles,
        'DRUM_AUDIO_URLS must match public/audio/drums/*.mp3 exactly',
      );
    }
  }

  mod.resetPlayerModuleCacheForTest();
  const { caches } = createMemoryCacheStorage();
  const audioCache = await caches.open(mod.AUDIO_CACHE_NAME);
  await audioCache.put(
    '/audio/drums/kick.mp3',
    new Response(new Uint8Array([0x49, 0x44, 0x33]), {
      status: 200,
      headers: { 'content-type': 'audio/mpeg' },
    }),
  );

  const skippedAll = await mod.prefetchDrumAudio({
    saveData: true,
    cachesApi: caches,
    fetchFn: async () => {
      throw new Error('must not fetch drum audio on saveData=true');
    },
  });
  assert.equal(skippedAll.total, 20);
  assert.equal(skippedAll.skipped, 20);
  assert.equal(skippedAll.fetched, 0);

  let inFlight = 0;
  let maxInFlight = 0;
  const fetchedUrls = [];
  const summary = await mod.prefetchDrumAudio({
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
  assert.equal(summary.total, 20);
  assert.equal(summary.skipped, 1);
  assert.equal(summary.fetched, 19);
  assert.equal(summary.failed, 0);
  assert.equal(fetchedUrls.includes('/audio/drums/kick.mp3'), false);
  assert.ok(maxInFlight <= 4 && maxInFlight >= 2, `expected concurrency 2..4, got ${maxInFlight}`);

  mod.resetPlayerModuleCacheForTest();
});

test('loadDrumPlayerModule retries transient failures and scheduleIdleDrumPreload runs ONLY on /drums', async () => {
  mod.resetPlayerModuleCacheForTest();
  assert.equal(mod.getCachedDrumPlayerModule(), null);

  const fakeDrumModule = { DrumVisualizerPage: () => null };
  let attempts = 0;
  const loaded = await mod.loadDrumPlayerModule({
    retryDelayMs: 5,
    online: true,
    loader: async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError('Failed to fetch dynamically imported module: /assets/DrumVisualizerPage.js');
      }
      return fakeDrumModule;
    },
  });
  assert.equal(loaded, fakeDrumModule);
  assert.equal(attempts, 2);
  assert.equal(mod.getCachedDrumPlayerModule(), fakeDrumModule);

  // preloadDrumAssets respects saveData and warms player + models + catalog when false
  mod.resetPlayerModuleCacheForTest();
  let modelCalls = 0;
  let catalogCalls = 0;
  assert.equal(
    await mod.preloadDrumAssets({
      saveData: true,
      loader: async () => fakeDrumModule,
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
    await mod.preloadDrumAssets({
      saveData: false,
      preloadAudio: false,
      loader: async () => fakeDrumModule,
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
    // Must NOT schedule on /, /violin, or /guitar
    for (const p of ['/', '/violin', '/guitar']) {
      globalThis.window.location.pathname = p;
      mod.scheduleIdleDrumPreload({
        saveData: false,
        waitForServiceWorker: false,
        onLoad: async () => {
          idleRuns += 1;
        },
      });
    }
    assert.equal(idleQueue.length, 0);

    // Must schedule on /drums and support cancellation
    globalThis.window.location.pathname = '/drums';
    const cancel = mod.scheduleIdleDrumPreload({
      saveData: false,
      waitForServiceWorker: false,
      onLoad: async () => {
        idleRuns += 1;
      },
    });
    assert.equal(idleQueue.length, 1);
    cancel();
    assert.equal(idleQueue[0].cancelled, true);

    mod.scheduleIdleDrumPreload({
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

test('dist/index.html (when built) leaks zero drum, guitar, or violin chunks', () => {
  const indexHtmlPath = path.join(ROOT_DIR, 'dist/index.html');
  if (!fs.existsSync(indexHtmlPath)) return;
  const html = fs.readFileSync(indexHtmlPath, 'utf8');
  for (const forbidden of [
    'drumCatalog',
    'drum-catalog-data',
    'drum-meta-en',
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

test('public/sw.js and drumModelCache bypass stale model/audio caches on hash mismatch and use cache:no-cache', async () => {
  const fetchInitLog = [];
  const { sw, caches } = loadSwSandbox({
    fetch: async (input, init) => {
      const url = typeof input === 'string' ? input : input.url;
      const pathname = new URL(url, 'https://piano.ypw.io').pathname;
      fetchInitLog.push({ pathname, cache: init?.cache ?? 'default' });
      if (pathname === '/models/drums/drummer.glb') {
        return new Response(new Uint8Array([0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 2]), {
          status: 200,
          headers: { 'content-type': 'model/gltf-binary' },
        });
      }
      if (pathname === '/audio/drums/kick.mp3') {
        return new Response(new Uint8Array([0x49, 0x44, 0x33, 0x09]), {
          status: 200,
          headers: { 'content-type': 'audio/mpeg' },
        });
      }
      return new Response('not found', { status: 404 });
    },
  });

  // Seed stale model & audio caches with old hashes while manifest carries newer hashes
  const scoreCache = await caches.open(sw.SCORE_CACHE);
  await sw.writeStoredManifest(scoreCache, {
    version: 'v-fresh',
    modelsHash: 'mdl-new',
    audioHash: 'aud-new',
    scores: {},
  });
  const modelCache = await caches.open(sw.MODEL_CACHE);
  await modelCache.put(
    '/models/drums/drummer.glb',
    new Response(new Uint8Array([0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 1]), {
      status: 200,
      headers: { 'content-type': 'model/gltf-binary' },
    }),
  );
  await modelCache.put(
    '/__pianovis_model_meta__',
    new Response(JSON.stringify({ hash: 'mdl-old' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
  );
  const audioCache = await caches.open(sw.AUDIO_CACHE);
  await audioCache.put(
    '/audio/drums/kick.mp3',
    new Response(new Uint8Array([0x49, 0x44, 0x33, 0x01]), {
      status: 200,
      headers: { 'content-type': 'audio/mpeg' },
    }),
  );
  await audioCache.put(
    '/__pianovis_audio_meta__',
    new Response(JSON.stringify({ hash: 'aud-old' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
  );

  const freshModelRes = await sw.handleModelAsset(
    new Request('https://piano.ypw.io/models/drums/drummer.glb'),
    '/models/drums/drummer.glb',
  );
  assert.equal(new Uint8Array(await freshModelRes.arrayBuffer())[7], 2);
  assert.equal(await sw.readStoredModelsHash(await caches.open(sw.MODEL_CACHE)), 'mdl-new');

  const freshAudioRes = await sw.handleAudioAsset(
    new Request('https://piano.ypw.io/audio/drums/kick.mp3'),
    '/audio/drums/kick.mp3',
  );
  assert.equal(new Uint8Array(await freshAudioRes.arrayBuffer())[3], 9);
  assert.equal(await sw.readStoredAudioHash(await caches.open(sw.AUDIO_CACHE)), 'aud-new');

  assert.deepEqual(fetchInitLog, [
    { pathname: '/models/drums/drummer.glb', cache: 'no-cache' },
    { pathname: '/audio/drums/kick.mp3', cache: 'no-cache' },
  ]);

  // Client loader check with build-time __MODELS_HASH__ injected
  const built = buildSync({
    stdin: {
      resolveDir: SRC_DIR,
      contents: `
        export {
          DRUM_DRUMMER_MODEL_URL,
          DRUM_MODEL_CACHE_NAME,
          getCachedDrummerTemplate,
          clearDrumRuntimeCachesForTest,
        } from './utils/drumModelCache';
      `,
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    define: { __MODELS_HASH__: JSON.stringify('build-mdl-v2') },
  });
  const drumCacheMod = await import(
    `data:text/javascript;base64,${Buffer.from(built.outputFiles[0].contents).toString('base64')}`
  );
  drumCacheMod.clearDrumRuntimeCachesForTest();
  const clientStore = createMemoryCacheStorage();
  const clientModelCache = await clientStore.caches.open(drumCacheMod.DRUM_MODEL_CACHE_NAME);
  await clientModelCache.put(
    drumCacheMod.DRUM_DRUMMER_MODEL_URL,
    new Response(new Uint8Array([1, 2, 3, 4]), {
      status: 200,
      headers: { 'content-type': 'model/gltf-binary' },
    }),
  );
  await clientModelCache.put(
    '/__pianovis_model_meta__',
    new Response(JSON.stringify({ hash: 'build-mdl-v1' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
  );

  let seenCacheMode = null;
  let seenBytes = null;
  await drumCacheMod.getCachedDrummerTemplate({
    cachesApi: clientStore.caches,
    fetchFn: async (_url, init) => {
      seenCacheMode = init?.cache ?? 'default';
      return new Response(new Uint8Array([9, 8, 7, 6]), {
        status: 200,
        headers: { 'content-type': 'model/gltf-binary' },
      });
    },
    parseGlb: async (buf) => {
      seenBytes = new Uint8Array(buf);
      return { userData: {}, traverse() {} };
    },
  });
  assert.equal(seenCacheMode, 'no-cache');
  assert.deepEqual([...seenBytes], [9, 8, 7, 6]);
  const storedMeta = await (
    await (await clientStore.caches.open(drumCacheMod.DRUM_MODEL_CACHE_NAME)).match(
      '/__pianovis_model_meta__',
    )
  ).json();
  assert.equal(storedMeta.hash, 'build-mdl-v2');
  drumCacheMod.clearDrumRuntimeCachesForTest();
});

test('auto-update reload guards prevent first-install reloads, same-key loops, and cooldown storms', async () => {
  const createMemoryStorage = () => {
    const map = new Map();
    return {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k),
    };
  };

  // 1. SW broadcasts PIANOVIS_VERSION_UPDATED only on version transition (not initial install)
  let serverVersion = 'v-initial';
  const { sw, postedMessages } = loadSwSandbox({
    fetch: async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      const pathname = new URL(url, 'https://piano.ypw.io').pathname;
      if (pathname === '/scores-manifest.json') {
        return new Response(JSON.stringify({ version: serverVersion, scores: {} }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response('not found', { status: 404 });
    },
  });
  await sw.syncScoresManifest({ force: true });
  assert.equal(
    postedMessages.some((m) => m.type === 'PIANOVIS_VERSION_UPDATED'),
    false,
    'initial manifest fetch must not emit PIANOVIS_VERSION_UPDATED',
  );
  serverVersion = 'v-next';
  const transRes = await sw.syncScoresManifest({ force: true });
  assert.equal(transRes.versionChanged, true);
  assert.equal(
    postedMessages.some((m) => m.type === 'PIANOVIS_VERSION_UPDATED' && m.version === 'v-next'),
    true,
  );

  // 2. Build modulePreload with __MODELS_HASH__ injected to verify guard helpers + registerServiceWorker
  let bundleNonce = 0;
  const makeBundle = async (modelsHash) => {
    bundleNonce += 1;
    const built = buildSync({
      stdin: {
        resolveDir: SRC_DIR,
        contents: `
          export const __TEST_NONCE__ = ${bundleNonce};
          export {
            AUTO_UPDATE_RELOAD_COOLDOWN_MS,
            AUTO_UPDATE_RELOAD_STORAGE_KEY,
            shouldAutoReloadForUpdate,
            tryAutoReloadForUpdate,
            registerServiceWorker,
          } from './utils/modulePreload';
        `,
      },
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'node',
      define: { __MODELS_HASH__: JSON.stringify(modelsHash) },
      external: [
        '../components/VisualizerPage',
        './components/VisualizerPage',
        '../components/ViolinVisualizerPage',
        './components/ViolinVisualizerPage',
        '../components/GuitarVisualizerPage',
        './components/GuitarVisualizerPage',
        '../components/DrumVisualizerPage',
        './components/DrumVisualizerPage',
        '../data/guitar/guitarCatalog',
        './guitarCatalog',
        '../data/violin/violinCatalog',
        './violinCatalog',
        '../data/drums/drumCatalog',
        './drumCatalog',
      ],
    });
    return import(
      `data:text/javascript;base64,${Buffer.from(built.outputFiles[0].contents).toString('base64')}`
    );
  };

  const mp = await makeBundle('mdl-current');
  const storage = createMemoryStorage();
  let reloads = 0;
  const t0 = 1_000_000;

  assert.equal(mp.AUTO_UPDATE_RELOAD_COOLDOWN_MS, 15_000);
  assert.equal(mp.tryAutoReloadForUpdate('version:v-2', { storage, now: t0, reloadFn: () => { reloads += 1; } }), true);
  assert.equal(reloads, 1);

  // Same key blocked even after cooldown expires
  assert.equal(mp.tryAutoReloadForUpdate('version:v-2', { storage, now: t0 + 60_000, reloadFn: () => { reloads += 1; } }), false);
  assert.equal(reloads, 1);

  // Different key blocked inside 15s cooldown window
  assert.equal(mp.tryAutoReloadForUpdate('sw-controller', { storage, now: t0 + 5_000, reloadFn: () => { reloads += 1; } }), false);
  assert.equal(reloads, 1);

  // Different key allowed after 15s cooldown window
  assert.equal(mp.tryAutoReloadForUpdate('sw-controller', { storage, now: t0 + 15_001, reloadFn: () => { reloads += 1; } }), true);
  assert.equal(reloads, 2);

  // 3. registerServiceWorker: first-install (no controller) never reloads on controllerchange
  const origWindow = globalThis.window;
  const origDocument = globalThis.document;
  const origNavigator = globalThis.navigator;
  const runSwRegistrationScenario = async (initialController) => {
    const scenarioMod = await makeBundle('mdl-current');
    const listeners = new Map();
    const scenarioStorage = createMemoryStorage();
    let scenarioReloads = 0;
    globalThis.document = {
      readyState: 'complete',
      visibilityState: 'visible',
      addEventListener() {},
    };
    globalThis.window = {
      sessionStorage: scenarioStorage,
      location: { reload: () => { scenarioReloads += 1; }, pathname: '/' },
      addEventListener() {},
      setTimeout,
      clearTimeout,
    };
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        serviceWorker: {
          controller: initialController,
          ready: Promise.resolve(),
          addEventListener: (type, fn) => {
            if (!listeners.has(type)) listeners.set(type, []);
            listeners.get(type).push(fn);
          },
          removeEventListener() {},
          register: async () => ({ update: async () => {} }),
        },
      },
    });
    scenarioMod.registerServiceWorker({ prod: true });
    return {
      emit: (type, ev) => {
        for (const fn of listeners.get(type) ?? []) fn(ev);
      },
      getReloads: () => scenarioReloads,
    };
  };

  try {
    const makeMockController = () => ({
      postMessage(_msg, ports) {
        if (Array.isArray(ports) && ports[0]) {
          ports[0].postMessage?.({ ok: true });
          ports[0].close?.();
        }
      },
    });
    // First-ever SW install: no reload
    const firstInstall = await runSwRegistrationScenario(null);
    firstInstall.emit('controllerchange', {});
    firstInstall.emit('message', { data: { type: 'PIANOVIS_MODELS_INVALIDATED', hash: 'mdl-new' } });
    firstInstall.emit('message', { data: { type: 'PIANOVIS_VERSION_UPDATED', version: 'v-99' } });
    assert.equal(firstInstall.getReloads(), 0, 'first install must never auto-reload');

    // Upgrade with existing controller: controllerchange reloads once
    const upgradeCtrl = await runSwRegistrationScenario(makeMockController());
    upgradeCtrl.emit('controllerchange', {});
    upgradeCtrl.emit('controllerchange', {});
    assert.equal(upgradeCtrl.getReloads(), 1, 'controllerchange must reload once');

    // Models hash mismatch reloads once; matching hash does not reload
    const sameHash = await runSwRegistrationScenario(makeMockController());
    sameHash.emit('message', { data: { type: 'PIANOVIS_MODELS_INVALIDATED', hash: 'mdl-current' } });
    assert.equal(sameHash.getReloads(), 0, 'matching modelsHash must not reload');

    const diffHash = await runSwRegistrationScenario(makeMockController());
    diffHash.emit('message', { data: { type: 'PIANOVIS_MODELS_INVALIDATED', hash: 'mdl-new' } });
    diffHash.emit('message', { data: { type: 'PIANOVIS_MODELS_INVALIDATED', hash: 'mdl-new' } });
    assert.equal(diffHash.getReloads(), 1, 'mismatched modelsHash must reload once');
  } finally {
    globalThis.window = origWindow;
    globalThis.document = origDocument;
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: origNavigator });
  }
});

test('pianovis-models-v2 migration evicts legacy pianovis-models-v1 on SW activate and supports drummer forceReload self-heal', async () => {
  // 1. SW activate deletes poisoned legacy pianovis-models-v1 and keeps pianovis-models-v2
  const { sw, caches, listeners } = loadSwSandbox({
    fetch: async () => new Response(JSON.stringify({ version: 'v1', scores: {} }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
  });
  assert.equal(sw.MODEL_CACHE, 'pianovis-models-v2');
  assert.equal(sw.ACTIVE_CACHES.has('pianovis-models-v2'), true);
  assert.equal(sw.ACTIVE_CACHES.has('pianovis-models-v1'), false);

  const legacyBucket = await caches.open('pianovis-models-v1');
  await legacyBucket.put('/models/drums/drummer.glb', new Response(new Uint8Array([1, 2, 3, 4])));
  const v2Bucket = await caches.open('pianovis-models-v2');
  await v2Bucket.put('/models/drums/drummer.glb', new Response(new Uint8Array([5, 6, 7, 8])));

  const activateHandler = listeners.get('activate');
  const waits = [];
  activateHandler({ waitUntil: (p) => waits.push(p) });
  await Promise.all(waits);

  const remaining = await caches.keys();
  assert.equal(remaining.includes('pianovis-models-v1'), false, 'activate must delete legacy pianovis-models-v1');
  assert.equal(remaining.includes('pianovis-models-v2'), true, 'activate must preserve pianovis-models-v2');

  // 2. invalidateDrummerModelCache + forceReload bypasses CacheStorage & memory and fetches with cache:reload
  const built = buildSync({
    stdin: {
      resolveDir: SRC_DIR,
      contents: `
        export {
          DRUM_DRUMMER_MODEL_URL,
          DRUM_MODEL_CACHE_NAME,
          getCachedDrummerTemplate,
          invalidateDrummerModelCache,
          clearDrumRuntimeCachesForTest,
        } from './utils/drumModelCache';
      `,
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    define: { __MODELS_HASH__: JSON.stringify('same-hash-test') },
  });
  const dm = await import(
    `data:text/javascript;base64,${Buffer.from(built.outputFiles[0].contents).toString('base64')}`
  );
  assert.equal(dm.DRUM_MODEL_CACHE_NAME, 'pianovis-models-v2');
  dm.clearDrumRuntimeCachesForTest();

  const clientStore = createMemoryCacheStorage();
  const c = await clientStore.caches.open('pianovis-models-v2');
  await c.put(
    dm.DRUM_DRUMMER_MODEL_URL,
    new Response(new Uint8Array([1, 1, 1, 1]), {
      status: 200,
      headers: { 'content-type': 'model/gltf-binary' },
    }),
  );
  await c.put(
    '/__pianovis_model_meta__',
    new Response(JSON.stringify({ hash: 'same-hash-test' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
  );

  // First call hits cached stale bytes
  let parseByte = null;
  await dm.getCachedDrummerTemplate({
    cachesApi: clientStore.caches,
    fetchFn: async () => {
      throw new Error('initial cached read should not hit network');
    },
    parseGlb: async (buf) => {
      parseByte = new Uint8Array(buf)[0];
      return { userData: {}, traverse() {} };
    },
  });
  assert.equal(parseByte, 1);

  // Self-heal: invalidate + forceReload uses cache: 'reload' and replaces cached bytes
  await dm.invalidateDrummerModelCache(clientStore.caches);
  assert.equal(await c.match(dm.DRUM_DRUMMER_MODEL_URL), undefined);

  let seenCache = null;
  await dm.getCachedDrummerTemplate({
    cachesApi: clientStore.caches,
    forceReload: true,
    fetchFn: async (_url, init) => {
      seenCache = init?.cache ?? 'default';
      return new Response(new Uint8Array([9, 9, 9, 9]), {
        status: 200,
        headers: { 'content-type': 'model/gltf-binary' },
      });
    },
    parseGlb: async (buf) => {
      parseByte = new Uint8Array(buf)[0];
      return { userData: {}, traverse() {} };
    },
  });
  assert.equal(seenCache, 'reload');
  assert.equal(parseByte, 9);
  dm.clearDrumRuntimeCachesForTest();
});
