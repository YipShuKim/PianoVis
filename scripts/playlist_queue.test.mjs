/**
 * Pure-Node tests for catalog ordering, playlist queue state machine,
 * play-order persistence, bilingual source labels, and PlaybackEngine.onEnded.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const CJK_RE = /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/;

function makeSeededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

async function bundleAndImport(contents) {
  const result = await build({
    absWorkingDir: ROOT,
    stdin: {
      resolveDir: ROOT + 'src/',
      contents,
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
  });
  const code = Buffer.from(result.outputFiles[0].contents).toString('base64');
  return import(`data:text/javascript;base64,${code}`);
}

const existingPromise = bundleAndImport(`
  export * as songCatalog from './data/songCatalog';
  export * as violinCatalog from './data/violin/violinCatalog';
  export * as guitarCatalog from './data/guitar/guitarCatalog';
  export * as drumCatalog from './data/drums/drumCatalog';
  export * as songPopularity from './data/songPopularity';
  export * as playHistory from './utils/playHistory';
`);

const enginePromise = bundleAndImport(`
  export { PlaybackEngine } from './engine/playbackEngine';
`);

let catalogOrderingPromise = null;
function loadCatalogOrdering() {
  if (!catalogOrderingPromise) {
    catalogOrderingPromise = bundleAndImport(`
      export * from './utils/catalogOrdering';
    `);
  }
  return catalogOrderingPromise;
}

let playlistQueuePromise = null;
function loadPlaylistQueue() {
  if (!playlistQueuePromise) {
    playlistQueuePromise = bundleAndImport(`
      export * from './utils/playlistQueue';
    `);
  }
  return playlistQueuePromise;
}

function makeMockItems(count, prefix = 'track') {
  return Array.from({ length: count }, (_, idx) => ({
    id: `${prefix}-${idx}`,
    slug: `${prefix}-${idx}`,
    instrument: 'piano',
    titleZh: `曲目 ${idx + 1}`,
    titleEn: `Track ${idx + 1}`,
    composer: idx % 2 === 0 ? 'Chopin' : 'Beethoven',
    category: 'classical',
    difficulty: ((idx % 10) + 1),
    bpm: 100 + idx,
    totalBeats: 16 + idx * 4,
    scoreUrl: `/scores/${prefix}-${idx}.json`,
    isImported: false,
  }));
}

function makeBaseSource(overrides = {}) {
  return {
    instrument: 'piano',
    category: 'all',
    artist: 'all',
    difficulty: 'all',
    keyFilter: 'all',
    sortBy: 'popular',
    groupBy: 'none',
    searchQuery: '',
    ...overrides,
  };
}

function withMockWindow(storageMap, fn) {
  const prevWindow = globalThis.window;
  const mockLocalStorage = {
    getItem: (key) => (storageMap.has(key) ? storageMap.get(key) : null),
    setItem: (key, value) => {
      storageMap.set(key, String(value));
    },
    removeItem: (key) => {
      storageMap.delete(key);
    },
  };
  globalThis.window = { localStorage: mockLocalStorage };
  try {
    return fn(mockLocalStorage);
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
}

test('1. play order mode defaults, localStorage persistence, corruption/SSR fallback, and cycling', async () => {
  const pq = await loadPlaylistQueue();
  assert.equal(pq.DEFAULT_PLAY_ORDER_MODE, 'list-loop');
  assert.equal(pq.PLAY_ORDER_MODE_STORAGE_KEY, 'pianovis.playOrderMode.v1');

  // Cycle order: list-loop -> single-loop -> shuffle -> list-loop
  assert.equal(pq.cyclePlayOrderMode('list-loop'), 'single-loop');
  assert.equal(pq.cyclePlayOrderMode('single-loop'), 'shuffle');
  assert.equal(pq.cyclePlayOrderMode('shuffle'), 'list-loop');

  // Missing window (SSR / Node) falls back gracefully
  const prevWindow = globalThis.window;
  try {
    delete globalThis.window;
    assert.equal(pq.loadPlayOrderMode(), 'list-loop');
    assert.doesNotThrow(() => pq.savePlayOrderMode('shuffle'));
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }

  // Corrupted / unknown storage value falls back to default
  const store = new Map([[pq.PLAY_ORDER_MODE_STORAGE_KEY, 'invalid-mode']]);
  withMockWindow(store, () => {
    assert.equal(pq.loadPlayOrderMode(), 'list-loop');

    pq.savePlayOrderMode('single-loop');
    assert.equal(store.get(pq.PLAY_ORDER_MODE_STORAGE_KEY), 'single-loop');
    assert.equal(pq.loadPlayOrderMode(), 'single-loop');

    pq.savePlayOrderMode('shuffle');
    assert.equal(store.get(pq.PLAY_ORDER_MODE_STORAGE_KEY), 'shuffle');
    assert.equal(pq.loadPlayOrderMode(), 'shuffle');

    pq.savePlayOrderMode('list-loop');
    assert.equal(store.get(pq.PLAY_ORDER_MODE_STORAGE_KEY), 'list-loop');
    assert.equal(pq.loadPlayOrderMode(), 'list-loop');

    store.set(pq.PLAY_ORDER_MODE_STORAGE_KEY, '');
    assert.equal(pq.loadPlayOrderMode(), 'list-loop');

    store.set(pq.PLAY_ORDER_MODE_STORAGE_KEY, '{"mode":"shuffle"}');
    assert.equal(pq.loadPlayOrderMode(), 'list-loop');
  });
});

test('2. orderPianoCatalogEntries covers global popular + click boost, filters, all 7 sorts, all 4 groupings, and search fallback', async () => {
  const existing = await existingPromise;
  const co = await loadCatalogOrdering();
  const catalog = existing.songCatalog.SONG_CATALOG;
  const { getSongPopularity } = existing.songPopularity;
  const { computeClickBoost } = existing.playHistory;

  assert.deepEqual(co.DEFAULT_HOME_FILTERS, {
    category: 'all',
    groupBy: 'none',
    difficulty: 'all',
    keyFilter: 'all',
    sortBy: 'popular',
    artist: 'all',
    page: 1,
    searchQuery: '',
  });

  const metaMap = co.buildPianoCatalogMetaMap(catalog);
  assert.ok(metaMap && metaMap.size === catalog.length);

  // Global 'all' + 'popular' returns full catalog (not truncated to page 1 / 100)
  const globalRes = co.orderPianoCatalogEntries(catalog, co.DEFAULT_HOME_FILTERS, {}, 'zh', metaMap);
  assert.equal(globalRes.isCrossCategoryFallback, false);
  assert.equal(globalRes.filteredSongs.length, catalog.length);
  assert.equal(globalRes.orderedSongs.length, catalog.length);
  assert.ok(globalRes.orderedSongs.length > 100);
  const top100Cats = new Set(globalRes.orderedSongs.slice(0, 100).map((s) => s.category));
  assert.ok(top100Cats.size >= 5, `Expected >= 5 categories in top 100, got ${[...top100Cats].join(', ')}`);

  // Local click boost lifts a lower-popularity song to #1 globally
  const boostedSong = catalog.find((s) => s.category === 'etude' && getSongPopularity(s) < 70);
  assert.ok(boostedSong, 'Expected an etude with popularity < 70');
  const playCounts = { [boostedSong.id]: { count: 20, lastPlayedAt: Date.now() } };
  const boostedRes = co.orderPianoCatalogEntries(
    catalog,
    co.DEFAULT_HOME_FILTERS,
    playCounts,
    'zh',
    metaMap,
  );
  assert.equal(boostedRes.orderedSongs[0].id, boostedSong.id);
  assert.ok(
    getSongPopularity(boostedSong) + computeClickBoost(20) >
      getSongPopularity(boostedRes.orderedSongs[1]),
  );

  // Category filter
  const classicalRes = co.orderPianoCatalogEntries(
    catalog,
    { ...co.DEFAULT_HOME_FILTERS, category: 'classical' },
    {},
    'zh',
    metaMap,
  );
  assert.ok(classicalRes.orderedSongs.length > 0);
  assert.ok(classicalRes.orderedSongs.every((s) => s.category === 'classical'));

  // Artist / composer filter
  const sampleComposer = classicalRes.orderedSongs[0].composer;
  const sampleArtist = metaMap.get(classicalRes.orderedSongs[0].id).artist;
  const artistRes = co.orderPianoCatalogEntries(
    catalog,
    { ...co.DEFAULT_HOME_FILTERS, category: 'classical', artist: sampleArtist },
    {},
    'zh',
    metaMap,
  );
  assert.ok(artistRes.orderedSongs.length > 0, `Expected matches for artist "${sampleArtist}" (${sampleComposer})`);
  assert.ok(artistRes.orderedSongs.every((s) => s.category === 'classical'));
  assert.ok(artistRes.orderedSongs.every((s) => metaMap.get(s.id).artist === sampleArtist));

  // All 7 sort modes
  const estSec = (s) => s.totalBeats / Math.max(1, s.bpm);
  const diffAsc = co.orderPianoCatalogEntries(
    catalog,
    { ...co.DEFAULT_HOME_FILTERS, sortBy: 'difficulty-asc' },
    {},
    'zh',
    metaMap,
  ).orderedSongs;
  assert.ok(diffAsc[0].difficulty <= diffAsc[diffAsc.length - 1].difficulty);
  for (let i = 1; i < diffAsc.length; i++) {
    assert.ok(diffAsc[i - 1].difficulty <= diffAsc[i].difficulty);
  }

  const diffDesc = co.orderPianoCatalogEntries(
    catalog,
    { ...co.DEFAULT_HOME_FILTERS, sortBy: 'difficulty-desc' },
    {},
    'zh',
    metaMap,
  ).orderedSongs;
  for (let i = 1; i < diffDesc.length; i++) {
    assert.ok(diffDesc[i - 1].difficulty >= diffDesc[i].difficulty);
  }

  const durAsc = co.orderPianoCatalogEntries(
    catalog,
    { ...co.DEFAULT_HOME_FILTERS, sortBy: 'duration-asc' },
    {},
    'zh',
    metaMap,
  ).orderedSongs;
  for (let i = 1; i < durAsc.length; i++) {
    assert.ok(estSec(durAsc[i - 1]) <= estSec(durAsc[i]) + 1e-9);
  }

  const durDesc = co.orderPianoCatalogEntries(
    catalog,
    { ...co.DEFAULT_HOME_FILTERS, sortBy: 'duration-desc' },
    {},
    'zh',
    metaMap,
  ).orderedSongs;
  for (let i = 1; i < durDesc.length; i++) {
    assert.ok(estSec(durDesc[i - 1]) >= estSec(durDesc[i]) - 1e-9);
  }

  const bpmDesc = co.orderPianoCatalogEntries(
    catalog,
    { ...co.DEFAULT_HOME_FILTERS, sortBy: 'bpm-desc' },
    {},
    'zh',
    metaMap,
  ).orderedSongs;
  for (let i = 1; i < bpmDesc.length; i++) {
    assert.ok(bpmDesc[i - 1].bpm >= bpmDesc[i].bpm);
  }

  const zhCollator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' });
  const titleZh = co.orderPianoCatalogEntries(
    catalog,
    { ...co.DEFAULT_HOME_FILTERS, category: 'beginner', sortBy: 'title' },
    {},
    'zh',
    metaMap,
  ).orderedSongs;
  for (let i = 1; i < titleZh.length; i++) {
    assert.ok(zhCollator.compare(titleZh[i - 1].titleZh, titleZh[i].titleZh) <= 0);
  }

  const enCollator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
  const titleEn = co.orderPianoCatalogEntries(
    catalog,
    { ...co.DEFAULT_HOME_FILTERS, category: 'beginner', sortBy: 'title' },
    {},
    'en',
    metaMap,
  ).orderedSongs;
  for (let i = 1; i < titleEn.length; i++) {
    assert.ok(
      enCollator.compare(
        titleEn[i - 1].titleEn || titleEn[i - 1].titleZh,
        titleEn[i].titleEn || titleEn[i].titleZh,
      ) <= 0,
    );
  }

  // All 4 grouped modes flatten cleanly into orderedSongs
  for (const groupBy of ['category', 'difficulty', 'key', 'artist']) {
    const grouped = co.orderPianoCatalogEntries(
      catalog,
      { ...co.DEFAULT_HOME_FILTERS, groupBy },
      {},
      'zh',
      metaMap,
    );
    assert.ok(grouped.sections.length >= 2, `Expected >= 2 sections for groupBy="${groupBy}"`);
    const flattenedIds = grouped.sections.flatMap((sec) => sec.items.map((item) => item.id));
    assert.deepEqual(
      grouped.orderedSongs.map((item) => item.id),
      flattenedIds,
      `orderedSongs must match flattened sections for groupBy="${groupBy}"`,
    );
    assert.equal(grouped.orderedSongs.length, grouped.filteredSongs.length);
  }

  // Keyword search + cross-category fallback
  const targetPop = catalog.find(
    (s) => s.category === 'pop' && s.titleEn && s.titleEn.length >= 6,
  );
  assert.ok(targetPop, 'Expected a pop song with English title');
  const strictSearch = co.orderPianoCatalogEntries(
    catalog,
    { ...co.DEFAULT_HOME_FILTERS, category: 'pop', searchQuery: targetPop.titleZh },
    {},
    'zh',
    metaMap,
  );
  assert.equal(strictSearch.isCrossCategoryFallback, false);
  assert.ok(strictSearch.orderedSongs.some((s) => s.id === targetPop.id));

  // Querying a pop-only song while category is 'beginner' triggers cross-category fallback
  const normalizeBasic = (raw) =>
    raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[\s·.,，。()（）\-—_/:：'"!！?？]/g, '')
      .trim();
  const beginnerHaystacks = catalog
    .filter((s) => s.category === 'beginner')
    .map((s) => metaMap.get(s.id).haystack);
  const fallbackTarget = catalog.find((s) => {
    if (s.category !== 'pop' || s.titleZh.length < 4) return false;
    const norm = normalizeBasic(s.titleZh);
    return norm.length >= 4 && !beginnerHaystacks.some((h) => h.includes(norm));
  });
  assert.ok(fallbackTarget, 'Expected a unique pop song for cross-category fallback');
  const fallbackRes = co.orderPianoCatalogEntries(
    catalog,
    { ...co.DEFAULT_HOME_FILTERS, category: 'beginner', searchQuery: fallbackTarget.titleZh },
    {},
    'zh',
    metaMap,
  );
  assert.equal(fallbackRes.isCrossCategoryFallback, true);
  assert.ok(fallbackRes.orderedSongs.some((s) => s.id === fallbackTarget.id));
});

test('3. orderAltCatalogEntries filters/sorts real violin/guitar/drum catalogs with zero static catalog imports in core modules', async () => {
  const existing = await existingPromise;
  const co = await loadCatalogOrdering();

  // Zero static imports of violin/guitar/drum catalog modules
  const forbiddenImportRe = /(violinCatalog|guitarCatalog|drumCatalog|data\/violin|data\/guitar|data\/drums)/;
  for (const relPath of ['src/utils/catalogOrdering.ts', 'src/utils/playlistQueue.ts']) {
    const src = fs.readFileSync(new URL(`../${relPath}`, import.meta.url), 'utf8');
    const staticImportLines = src
      .split('\n')
      .filter((line) => /^\s*(import|export)\s+/.test(line) && !/^\s*(import|export)\s+type\s+/.test(line));
    for (const line of staticImportLines) {
      assert.equal(
        forbiddenImportRe.test(line),
        false,
        `${relPath} must not statically import alt catalog modules: ${line.trim()}`,
      );
    }
  }

  const suites = [
    { name: 'violin', entries: existing.violinCatalog.VIOLIN_CATALOG },
    { name: 'guitar', entries: existing.guitarCatalog.GUITAR_CATALOG },
    { name: 'drums', entries: existing.drumCatalog.DRUM_SONG_CATALOG },
  ];

  for (const { name, entries } of suites) {
    assert.ok(entries.length >= 20, `${name} catalog too small`);

    // Category filter
    const sampleCat = entries[0].category;
    const byCat = co.orderAltCatalogEntries(
      entries,
      { ...co.DEFAULT_HOME_FILTERS, category: sampleCat },
      {},
      'zh',
    );
    assert.ok(byCat.length > 0);
    assert.ok(byCat.every((e) => e.category === sampleCat));

    // Artist filter (within a showArtistBar category when available)
    const artistEligible = entries.find((e) =>
      ['pop', 'etude', 'modern', 'ost', 'classical'].includes(e.category),
    );
    if (artistEligible) {
      const artistName = existing.songPopularity.extractDisplayArtist(artistEligible.composer);
      const byArtist = co.orderAltCatalogEntries(
        entries,
        { ...co.DEFAULT_HOME_FILTERS, category: artistEligible.category, artist: artistName },
        {},
        'zh',
      );
      assert.ok(byArtist.length > 0, `${name} artist filter returned empty for "${artistName}"`);
      assert.ok(byArtist.every((e) => e.category === artistEligible.category));
      assert.ok(
        byArtist.every(
          (e) => existing.songPopularity.extractDisplayArtist(e.composer) === artistName,
        ),
      );
    }

    // Difficulty filter (numeric grade)
    const targetGrade = entries[0].difficulty;
    const byDiff = co.orderAltCatalogEntries(
      entries,
      { ...co.DEFAULT_HOME_FILTERS, difficulty: targetGrade },
      {},
      'zh',
    );
    assert.ok(byDiff.length > 0);
    assert.ok(byDiff.every((e) => e.difficulty === targetGrade));

    // Key filter
    const targetKey = entries.find((e) => e.keySignature.sharps > 0)
      ? 'sharp'
      : entries.find((e) => e.keySignature.sharps < 0)
        ? 'flat'
        : 'natural';
    const byKey = co.orderAltCatalogEntries(
      entries,
      { ...co.DEFAULT_HOME_FILTERS, keyFilter: targetKey },
      {},
      'zh',
    );
    assert.ok(byKey.length > 0);
    for (const e of byKey) {
      if (targetKey === 'sharp') assert.ok(e.keySignature.sharps > 0);
      else if (targetKey === 'flat') assert.ok(e.keySignature.sharps < 0);
      else assert.equal(e.keySignature.sharps, 0);
    }

    // Keyword search
    const searchToken = entries[0].titleEn.split(/\s+/).find((w) => w.length >= 4) || entries[0].titleZh;
    const bySearch = co.orderAltCatalogEntries(
      entries,
      { ...co.DEFAULT_HOME_FILTERS, searchQuery: searchToken },
      {},
      'en',
    );
    assert.ok(bySearch.some((e) => e.id === entries[0].id), `${name} search failed for "${searchToken}"`);

    // Sort by difficulty-asc & bpm-desc
    const diffAsc = co.orderAltCatalogEntries(
      entries,
      { ...co.DEFAULT_HOME_FILTERS, sortBy: 'difficulty-asc' },
      {},
      'zh',
    );
    for (let i = 1; i < diffAsc.length; i++) {
      assert.ok(diffAsc[i - 1].difficulty <= diffAsc[i].difficulty);
    }
    const bpmDesc = co.orderAltCatalogEntries(
      entries,
      { ...co.DEFAULT_HOME_FILTERS, sortBy: 'bpm-desc' },
      {},
      'zh',
    );
    for (let i = 1; i < bpmDesc.length; i++) {
      assert.ok(bpmDesc[i - 1].bpm >= bpmDesc[i].bpm);
    }

    // Popular click boost promotes last song to #1
    const lastSong = entries[entries.length - 1];
    const boosted = co.orderAltCatalogEntries(
      entries,
      { ...co.DEFAULT_HOME_FILTERS, sortBy: 'popular' },
      { [lastSong.id]: { count: 50, lastPlayedAt: Date.now() } },
      'zh',
    );
    assert.equal(boosted[0].id, lastSong.id, `${name} click boost did not promote ${lastSong.id}`);
  }
});

test('4. list-loop mode: sequential next, wrap end->0, wrap prev 0->last', async () => {
  const pq = await loadPlaylistQueue();
  const items = makeMockItems(4);
  const state0 = pq.createPlaylistState(items, items[0].id, 'list-loop', makeBaseSource());

  assert.equal(state0.currentIndex, 0);
  assert.equal(pq.getCurrentTrack(state0)?.id, 'track-0');
  assert.equal(pq.getNextTrackIndex(state0), 1);
  assert.equal(pq.getNextTrack(state0)?.id, 'track-1');
  assert.equal(pq.getPrevTrack(state0)?.id, 'track-3');

  // Prev from 0 wraps to last
  const prevWrap = pq.stepPlaylistPrev(state0);
  assert.equal(prevWrap.action, 'switch');
  assert.equal(prevWrap.targetItem?.id, 'track-3');
  assert.equal(prevWrap.nextState.currentIndex, 3);

  // Next from last wraps to 0
  const nextWrap = pq.stepPlaylistNext(prevWrap.nextState);
  assert.equal(nextWrap.action, 'switch');
  assert.equal(nextWrap.targetItem?.id, 'track-0');
  assert.equal(nextWrap.nextState.currentIndex, 0);

  // Walk sequentially through full cycle
  let cursor = state0;
  for (let i = 1; i <= 4; i++) {
    const step = pq.stepPlaylistNext(cursor);
    assert.equal(step.action, 'switch');
    assert.equal(step.targetItem?.id, items[i % 4].id);
    cursor = step.nextState;
  }
  assert.equal(cursor.currentIndex, 0);
});

test('5. single-loop mode: natural end replays same track, manual next/prev switches and wraps', async () => {
  const pq = await loadPlaylistQueue();
  const items = makeMockItems(3);
  const state = pq.createPlaylistState(items, items[0].id, 'single-loop', makeBaseSource());

  // Natural end (manual omitted or false) replays same track
  assert.equal(pq.getNextTrackIndex(state), 0);
  assert.equal(pq.getNextTrack(state)?.id, 'track-0');
  const autoEnd = pq.stepPlaylistNext(state);
  assert.equal(autoEnd.action, 'replay');
  assert.equal(autoEnd.targetItem?.id, 'track-0');
  assert.equal(autoEnd.nextState.currentIndex, 0);

  const explicitAuto = pq.stepPlaylistNext(state, { manual: false });
  assert.equal(explicitAuto.action, 'replay');
  assert.equal(explicitAuto.targetItem?.id, 'track-0');

  // Manual next switches to next track and wraps at end
  assert.equal(pq.getNextTrackIndex(state, { manual: true }), 1);
  assert.equal(pq.getNextTrack(state, { manual: true })?.id, 'track-1');
  const m1 = pq.stepPlaylistNext(state, { manual: true });
  assert.equal(m1.action, 'switch');
  assert.equal(m1.targetItem?.id, 'track-1');

  const m2 = pq.stepPlaylistNext(m1.nextState, { manual: true });
  assert.equal(m2.targetItem?.id, 'track-2');
  const m3 = pq.stepPlaylistNext(m2.nextState, { manual: true });
  assert.equal(m3.action, 'switch');
  assert.equal(m3.targetItem?.id, 'track-0');
  assert.equal(m3.nextState.currentIndex, 0);

  // Manual prev wraps 0 -> last
  const prev = pq.stepPlaylistPrev(state);
  assert.equal(prev.action, 'switch');
  assert.equal(prev.targetItem?.id, 'track-2');
  assert.equal(prev.nextState.currentIndex, 2);
});

test('6. shuffle mode: anchor pinned at 0, deterministic permutation, linear walk with wrap, reshuffle keeps anchor', async () => {
  const pq = await loadPlaylistQueue();
  const items = makeMockItems(12);
  const anchorId = items[5].id;

  const shuffledA = pq.buildShuffledQueue(items, anchorId, makeSeededRng(42));
  const shuffledB = pq.buildShuffledQueue(items, anchorId, makeSeededRng(42));
  assert.deepEqual(
    shuffledA.map((x) => x.id),
    shuffledB.map((x) => x.id),
    'Seeded shuffle must be deterministic',
  );
  assert.equal(shuffledA[0].id, anchorId, 'Anchor must be pinned at index 0');
  assert.equal(shuffledA.length, items.length);
  assert.deepEqual(
    new Set(shuffledA.map((x) => x.id)),
    new Set(items.map((x) => x.id)),
    'Shuffle must be an exact permutation with no duplicates or missing items',
  );

  // Linear traversal through the SAME shuffled order
  const state = pq.createPlaylistState(
    items,
    anchorId,
    'shuffle',
    makeBaseSource(),
    makeSeededRng(42),
  );
  assert.equal(state.currentIndex, 0);
  assert.equal(pq.getCurrentTrack(state)?.id, anchorId);
  assert.equal(pq.getNextTrack(state)?.id, state.orderedItems[1].id);

  const firstStep = pq.stepPlaylistNext(state);
  assert.equal(firstStep.action, 'switch');
  assert.equal(firstStep.targetItem?.id, state.orderedItems[1].id);
  assert.equal(pq.getNextTrack(state)?.id, firstStep.targetItem?.id);

  let cursor = state;
  const visitedOrder = [pq.getCurrentTrack(cursor)?.id];
  for (let i = 1; i < items.length; i++) {
    const step = pq.stepPlaylistNext(cursor);
    assert.equal(step.action, 'switch');
    assert.equal(step.targetItem?.id, state.orderedItems[i].id);
    cursor = step.nextState;
    visitedOrder.push(step.targetItem?.id);
  }
  assert.deepEqual(visitedOrder, state.orderedItems.map((x) => x.id));

  // Wrap around from last back to index 0
  const wrapNext = pq.stepPlaylistNext(cursor);
  assert.equal(wrapNext.action, 'switch');
  assert.equal(wrapNext.nextState.currentIndex, 0);
  assert.equal(wrapNext.targetItem?.id, state.orderedItems[0].id);

  // Prev from 0 wraps to last in shuffled order
  const wrapPrev = pq.stepPlaylistPrev(wrapNext.nextState);
  assert.equal(wrapPrev.action, 'switch');
  assert.equal(wrapPrev.nextState.currentIndex, items.length - 1);
  assert.equal(wrapPrev.targetItem?.id, state.orderedItems[items.length - 1].id);

  // Reshuffle mid-queue keeps current track pinned at index 0 and reorders remaining items
  const midState = pq.jumpToPlaylistIndex(state, 4).nextState;
  const currentId = pq.getCurrentTrack(midState)?.id;
  const reshuffled = pq.reshufflePlaylist(midState, makeSeededRng(999));
  assert.equal(reshuffled.currentIndex, 0);
  assert.equal(reshuffled.orderedItems[0].id, currentId);
  assert.deepEqual(
    new Set(reshuffled.orderedItems.map((x) => x.id)),
    new Set(items.map((x) => x.id)),
  );
  assert.notDeepEqual(
    reshuffled.orderedItems.slice(1).map((x) => x.id),
    midState.orderedItems.filter((x) => x.id !== currentId).map((x) => x.id),
  );
});

test('7. mid-song mode switching preserves current track and jumpToPlaylistIndex handles switch/replay/bounds', async () => {
  const pq = await loadPlaylistQueue();
  const items = makeMockItems(10);
  const startId = items[6].id;

  const listState = pq.createPlaylistState(items, startId, 'list-loop', makeBaseSource());
  assert.equal(listState.currentIndex, 6);
  assert.equal(pq.getCurrentTrack(listState)?.id, startId);

  // list-loop -> shuffle keeps current track pinned at index 0
  const shuffleState = pq.setPlaylistMode(listState, 'shuffle', makeSeededRng(123));
  assert.equal(shuffleState.mode, 'shuffle');
  assert.equal(shuffleState.currentIndex, 0);
  assert.equal(pq.getCurrentTrack(shuffleState)?.id, startId);

  // shuffle -> single-loop restores baseItems and locates current track at natural index 6
  const singleState = pq.setPlaylistMode(shuffleState, 'single-loop');
  assert.equal(singleState.mode, 'single-loop');
  assert.deepEqual(
    singleState.orderedItems.map((x) => x.id),
    items.map((x) => x.id),
  );
  assert.equal(singleState.currentIndex, 6);
  assert.equal(pq.getCurrentTrack(singleState)?.id, startId);

  // single-loop -> list-loop preserves track and natural index
  const backToList = pq.setPlaylistMode(singleState, 'list-loop');
  assert.equal(backToList.mode, 'list-loop');
  assert.equal(backToList.currentIndex, 6);
  assert.equal(pq.getCurrentTrack(backToList)?.id, startId);

  // jumpToPlaylistIndex: valid different index -> switch
  const jumpOk = pq.jumpToPlaylistIndex(backToList, 2);
  assert.equal(jumpOk.action, 'switch');
  assert.equal(jumpOk.targetItem?.id, items[2].id);
  assert.equal(jumpOk.nextState.currentIndex, 2);

  // jumpToPlaylistIndex: current index -> replay
  const jumpSame = pq.jumpToPlaylistIndex(jumpOk.nextState, 2);
  assert.equal(jumpSame.action, 'replay');
  assert.equal(jumpSame.targetItem?.id, items[2].id);
  assert.equal(jumpSame.nextState.currentIndex, 2);

  // jumpToPlaylistIndex: out of bounds -> none
  for (const badIdx of [-1, items.length, 999, 1.5, Number.NaN]) {
    const jumpBad = pq.jumpToPlaylistIndex(jumpOk.nextState, badIdx);
    assert.equal(jumpBad.action, 'none');
    assert.equal(jumpBad.targetItem, null);
    assert.equal(jumpBad.nextState.currentIndex, 2);
  }
});

test('8. edge cases: 1-song, empty, direct URL fallback, imported MIDI conversion, and bilingual source labels', async () => {
  const existing = await existingPromise;
  const co = await loadCatalogOrdering();
  const pq = await loadPlaylistQueue();

  // 1-song list: next / prev / ended all return replay
  const one = makeMockItems(1);
  for (const mode of ['list-loop', 'single-loop', 'shuffle']) {
    const s = pq.createPlaylistState(one, one[0].id, mode, makeBaseSource());
    assert.equal(pq.stepPlaylistNext(s).action, 'replay');
    assert.equal(pq.stepPlaylistNext(s, { manual: true }).action, 'replay');
    assert.equal(pq.stepPlaylistPrev(s).action, 'replay');
    assert.equal(pq.getCurrentTrack(s)?.id, one[0].id);
  }

  // Empty list: null tracks and action 'none'
  const empty = pq.createPlaylistState([], null, 'list-loop', makeBaseSource());
  assert.equal(pq.getCurrentTrack(empty), null);
  assert.equal(pq.getNextTrack(empty), null);
  assert.equal(pq.getPrevTrack(empty), null);
  assert.equal(pq.getNextTrackIndex(empty), -1);
  assert.equal(pq.stepPlaylistNext(empty).action, 'none');
  assert.equal(pq.stepPlaylistNext(empty, { manual: true }).action, 'none');
  assert.equal(pq.stepPlaylistPrev(empty).action, 'none');
  assert.equal(pq.jumpToPlaylistIndex(empty, 0).action, 'none');

  // Direct URL fallback queue built from default filters
  const pianoEntries = existing.songCatalog.SONG_CATALOG.slice(0, 20);
  const directItems = pianoEntries.map((entry) => pq.catalogEntryToPlaylistItem(entry, 'piano'));
  assert.equal(directItems[0].id, pianoEntries[0].id);
  assert.equal(directItems[0].instrument, 'piano');
  assert.equal(directItems[0].bpm, pianoEntries[0].bpm);
  assert.equal(directItems[0].totalBeats, pianoEntries[0].totalBeats);
  assert.equal(directItems[0].isImported, false);
  const directState = pq.createPlaylistState(
    directItems,
    pianoEntries[7].id,
    'list-loop',
    makeBaseSource(co.DEFAULT_HOME_FILTERS),
  );
  assert.equal(directState.currentIndex, 7);
  assert.equal(pq.getCurrentTrack(directState)?.id, pianoEntries[7].id);

  // Imported MIDI record conversion
  const mockImported = {
    id: 'imp-test-1',
    fileName: 'custom-waltz.mid',
    importedAt: 1700000000000,
    entry: {
      ...pianoEntries[0],
      id: 'imp-test-1',
      slug: undefined,
      titleZh: '自定义圆舞曲',
      titleEn: 'Custom Waltz',
      composer: 'Local MIDI',
      scoreUrl: undefined,
    },
    notes: [],
    pedalEvents: [],
    dynamics: [],
  };
  const importedItem = pq.importedRecordToPlaylistItem(mockImported);
  assert.equal(importedItem.id, 'imp-test-1');
  assert.equal(importedItem.instrument, 'piano');
  assert.equal(importedItem.titleZh, '自定义圆舞曲');
  assert.equal(importedItem.titleEn, 'Custom Waltz');
  assert.equal(importedItem.isImported, true);

  // Bilingual formatPlaylistSourceLabel — assert zero CJK characters in 'en' mode
  const labelSources = [
    makeBaseSource(),
    makeBaseSource({ category: 'classical', artist: 'Chopin', difficulty: 6, keyFilter: 'flat' }),
    makeBaseSource({ category: 'pop', sortBy: 'duration-asc', groupBy: 'artist' }),
    makeBaseSource({ searchQuery: 'moonlight', isCrossCategoryFallback: true }),
    makeBaseSource({ isImportedList: true }),
    makeBaseSource({ instrument: 'violin', category: 'etude' }),
    makeBaseSource({ instrument: 'guitar', category: 'classical' }),
    makeBaseSource({ instrument: 'drums', category: 'modern' }),
  ];

  for (const src of labelSources) {
    const zh = pq.formatPlaylistSourceLabel(src, 'zh');
    const en = pq.formatPlaylistSourceLabel(src, 'en');
    assert.ok(typeof zh === 'string' && zh.trim().length > 0, `Empty zh label for ${JSON.stringify(src)}`);
    assert.ok(typeof en === 'string' && en.trim().length > 0, `Empty en label for ${JSON.stringify(src)}`);
    assert.equal(
      CJK_RE.test(en),
      false,
      `English source label contains CJK chars: "${en}" for ${JSON.stringify(src)}`,
    );
  }
});

test('9. PlaybackEngine.onEnded fires once after natural completion (isPlaying === false), respects unsubscribe, ignores pause/seekBeat/dispose', async () => {
  const { PlaybackEngine } = await enginePromise;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancelRaf = globalThis.cancelAnimationFrame;
  const prevPerf = globalThis.performance;
  const prevWindow = globalThis.window;

  let nowMs = 0;
  let rafSeq = 1;
  const rafQueue = new Map();

  globalThis.performance = {
    ...(prevPerf ?? {}),
    now: () => nowMs,
  };
  globalThis.requestAnimationFrame = (cb) => {
    const id = rafSeq++;
    rafQueue.set(id, cb);
    return id;
  };
  globalThis.cancelAnimationFrame = (id) => {
    rafQueue.delete(id);
  };
  globalThis.window = {
    setInterval: () => 1,
    clearInterval: () => {},
  };

  const flushRafAt = (targetMs) => {
    nowMs = targetMs;
    const pending = [...rafQueue.entries()];
    rafQueue.clear();
    for (const [, cb] of pending) {
      cb(targetMs);
    }
  };

  const shortSong = {
    id: 'test-1beat',
    titleZh: '一拍测试',
    titleEn: 'One Beat Test',
    composer: 'Test',
    category: 'beginner',
    difficulty: 1,
    difficultyLabel: '1级',
    bpm: 60, // 1 beat = 1000 ms
    tempoMarking: 'Andante',
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { tonic: 'C', mode: 'major', sharps: 0, labelZh: 'C 大调', labelEn: 'C Major' },
    totalBeats: 1,
    description: 'Short song for onEnded test',
    techniqueFocus: [],
    accentColor: '#d4af37',
    notes: [
      { id: 'n1', midi: 60, startBeat: 0, durationBeats: 1, velocity: 0.8, hand: 'right', finger: 1 },
    ],
    pedalEvents: [],
    dynamics: [],
  };

  try {
    // A. Natural song completion fires onEnded exactly once AFTER snapshot with isPlaying === false
    const engine = new PlaybackEngine();
    assert.equal(typeof engine.onEnded, 'function', 'PlaybackEngine.onEnded must be a function');
    engine.loadSong(shortSong);

    const events = [];
    let endedCount = 0;
    let lastSnapshot = null;
    engine.subscribe((snap) => {
      lastSnapshot = snap;
      events.push(`snap:${snap.isPlaying}:${snap.currentBeat.toFixed(2)}`);
    });
    engine.onEnded(() => {
      endedCount++;
      assert.equal(lastSnapshot?.isPlaying, false, 'onEnded must fire AFTER snapshot emitted isPlaying === false');
      events.push('ended');
    });

    engine.play();
    // Advance in <= 50ms steps past 1000ms (since VISUAL_CLOCK_MAX_DT_SEC = 0.05)
    for (let t = 40; t <= 1200; t += 40) {
      flushRafAt(t);
    }
    assert.equal(endedCount, 1, `Expected onEnded to fire exactly once, got ${endedCount}`);
    assert.equal(events[events.length - 1], 'ended');

    // Extra ticks must not fire onEnded again
    flushRafAt(1500);
    assert.equal(endedCount, 1);

    // B. Unsubscribe prevents firing
    let unsubCount = 0;
    const unsub = engine.onEnded(() => {
      unsubCount++;
    });
    unsub();
    engine.seekBeat(0);
    engine.play();
    for (let t = 1540; t <= 2700; t += 40) {
      flushRafAt(t);
    }
    assert.equal(unsubCount, 0, 'Unsubscribed onEnded listener must not fire');
    assert.equal(endedCount, 2, 'Active listener should fire on second natural completion');

    // C. pause(), seekBeat(), and dispose() never fire onEnded
    let nonNaturalCount = 0;
    engine.onEnded(() => {
      nonNaturalCount++;
    });
    engine.seekBeat(0);
    engine.play();
    flushRafAt(2800);
    engine.pause();
    engine.seekBeat(1);
    engine.seekBeat(0);
    engine.dispose();
    assert.equal(nonNaturalCount, 0, 'pause(), seekBeat(), and dispose() must not fire onEnded');
  } finally {
    if (prevRaf === undefined) delete globalThis.requestAnimationFrame;
    else globalThis.requestAnimationFrame = prevRaf;
    if (prevCancelRaf === undefined) delete globalThis.cancelAnimationFrame;
    else globalThis.cancelAnimationFrame = prevCancelRaf;
    if (prevPerf === undefined) delete globalThis.performance;
    else globalThis.performance = prevPerf;
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
});
