/**
 * Fast pure-Node (no browser) website core logic tests:
 *  - Cross-instrument URL slug format & global uniqueness across all 4 instruments
 *  - Music theory, solfege (no octave digits), movable-do, measure & dynamic math
 *  - Difficulty tier classification & bilingual labels
 *  - Play history sanitization, deduplication window, and corrupted localStorage resilience
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

async function loadCoreModules() {
  const result = await build({
    absWorkingDir: ROOT,
    stdin: {
      resolveDir: ROOT + 'src/',
      contents: `
        export * as songSlugs from './data/songSlugs';
        export * as songCatalog from './data/songCatalog';
        export * as violinCatalog from './data/violin/violinCatalog';
        export * as guitarCatalog from './data/guitar/guitarCatalog';
        export * as drumCatalog from './data/drums/drumCatalog';
        export * as musicTheory from './utils/musicTheory';
        export * as difficulty from './utils/difficulty';
        export * as playHistory from './utils/playHistory';
        export * as songPopularity from './data/songPopularity';
      `,
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
  });
  const code = Buffer.from(result.outputFiles[0].contents).toString('base64');
  return import(`data:text/javascript;base64,${code}`);
}

const core = await loadCoreModules();

test('all 4 instrument catalogs have valid URL-safe slugs with zero cross-instrument collisions', () => {
  const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const globalSlugs = new Map();

  const catalogs = [
    {
      name: 'piano',
      entries: core.songCatalog.SONG_CATALOG,
      lookup: core.songCatalog.getCatalogEntryBySlug,
    },
    {
      name: 'violin',
      entries: core.violinCatalog.VIOLIN_CATALOG,
      lookup: core.violinCatalog.getViolinCatalogEntryBySlug,
    },
    {
      name: 'guitar',
      entries: core.guitarCatalog.GUITAR_CATALOG,
      lookup: core.guitarCatalog.getGuitarCatalogEntryBySlug,
    },
    {
      name: 'drums',
      entries: core.drumCatalog.DRUM_SONG_CATALOG,
      lookup: core.drumCatalog.getDrumCatalogEntryBySlug,
    },
  ];

  let totalSongs = 0;
  for (const cat of catalogs) {
    assert.ok(cat.entries.length >= 50, `${cat.name} catalog unexpectedly small: ${cat.entries.length}`);
    for (const entry of cat.entries) {
      totalSongs++;
      assert.ok(entry.id && typeof entry.id === 'string', `${cat.name} missing id`);
      assert.ok(entry.slug && SLUG_RE.test(entry.slug), `${cat.name} invalid slug "${entry.slug}" for ${entry.id}`);
      const prev = globalSlugs.get(entry.slug);
      assert.equal(
        prev,
        undefined,
        `Cross-instrument slug collision "${entry.slug}": ${prev} vs ${cat.name}:${entry.id}`,
      );
      globalSlugs.set(entry.slug, `${cat.name}:${entry.id}`);

      const resolved = cat.lookup(entry.slug);
      assert.equal(resolved?.id, entry.id, `${cat.name} lookup failed for slug "${entry.slug}"`);
    }
  }

  assert.ok(totalSongs >= 2000, `Expected >= 2000 total songs across 4 instruments, got ${totalSongs}`);
  assert.equal(core.songSlugs.getSongSlug('beg-little-star'), 'twinkle-twinkle-little-star');
});

test('musicTheory note names, solfege (no octave digits), movable-do, measure & dynamic math', () => {
  const mt = core.musicTheory;
  assert.equal(mt.midiToNoteName(21), 'A0');
  assert.equal(mt.midiToNoteName(60), 'C4');
  assert.equal(mt.midiToNoteName(61, false), 'C#4');
  assert.equal(mt.midiToNoteName(61, true), 'Db4');
  assert.equal(mt.midiToNoteName(108), 'C8');
  assert.ok(Math.abs(mt.midiToFreq(69) - 440) < 1e-6);

  // Solfege display must never contain octave digits across full 88-key range
  for (let midi = 21; midi <= 108; midi++) {
    const fixed = mt.midiToSolfegeDisplay(midi, false);
    const flat = mt.midiToSolfegeDisplay(midi, true);
    assert.ok(fixed.length > 0 && !/\d/.test(fixed), `Solfege "${fixed}" contains digit for midi ${midi}`);
    assert.ok(flat.length > 0 && !/\d/.test(flat), `Flat solfege "${flat}" contains digit for midi ${midi}`);
  }

  // Movable-do root pitch class for major & relative minor keys
  assert.equal(mt.getMovableDoRootPc({ tonic: 'C', mode: 'major', sharps: 0, labelZh: 'C', labelEn: 'C' }), 0);
  assert.equal(mt.getMovableDoRootPc({ tonic: 'G', mode: 'major', sharps: 1, labelZh: 'G', labelEn: 'G' }), 7);
  assert.equal(mt.getMovableDoRootPc({ tonic: 'A', mode: 'minor', sharps: 0, labelZh: 'Am', labelEn: 'Am' }), 0);

  // Measure & beat calculation (1-based measure, 0-based beat offset, pickup support)
  const m1 = mt.beatToMeasureInfo(0, { numerator: 4, denominator: 4 });
  assert.equal(m1.measure, 1);
  assert.equal(m1.beatInMeasure, 0);
  assert.equal(m1.isPickup, false);
  const m2 = mt.beatToMeasureInfo(5.5, { numerator: 4, denominator: 4 });
  assert.equal(m2.measure, 2);
  assert.ok(Math.abs(m2.beatInMeasure - 1.5) < 1e-6);
  const pickup = mt.beatToMeasureInfo(0.5, { numerator: 4, denominator: 4 }, 1);
  assert.equal(pickup.measure, 0);
  assert.equal(pickup.isPickup, true);

  // Velocity (MIDI 0..127) to dynamic markings stays monotonic from pp to ff
  assert.equal(mt.velocityToDynamic(15), 'pp');
  assert.equal(mt.velocityToDynamic(80), 'mf');
  assert.equal(mt.velocityToDynamic(120), 'ff');
  assert.ok(mt.dynamicToLabel('mf', 'zh').length > 0);
  assert.ok(mt.dynamicToLabel('mf', 'en').length > 0);
});

test('difficulty grade clamping, tier grouping, and bilingual labels', () => {
  const d = core.difficulty;
  assert.equal(d.clampDifficultyGrade(0), 1);
  assert.equal(d.clampDifficultyGrade(15), 10);
  assert.equal(d.clampDifficultyGrade(5.4), 5);
  assert.equal(d.getDifficultyTier(1), 'beginner');
  assert.equal(d.getDifficultyTier(5), 'intermediate');
  assert.equal(d.getDifficultyTier(8), 'advanced');
  assert.equal(d.getDifficultyTier(10), 'virtuoso');
  assert.equal(d.matchesDifficultyTier(2, 'beginner'), true);
  assert.equal(d.matchesDifficultyTier(9, 'beginner'), false);
  assert.ok(d.formatGradeLabel(5, 'zh').includes('5'));
  assert.ok(d.formatGradeLabel(5, 'en').includes('5'));
});

test('playHistory handles missing/corrupted storage and deduplicates rapid repeat plays', () => {
  const ph = core.playHistory;
  const prevWindow = globalThis.window;

  try {
    // No window (SSR / Node) -> fails soft to empty map
    delete globalThis.window;
    assert.deepEqual(ph.getPlayCounts(), {});

    // Corrupted JSON -> fails soft without throwing
    const store = new Map([['pianovis.playCounts.v1', '{broken-json']]);
    globalThis.window = {
      localStorage: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
      },
    };
    assert.deepEqual(ph.getPlayCounts(), {});

    // Sanitizes invalid entries while keeping valid entries
    store.set(
      'pianovis.playCounts.v1',
      JSON.stringify({
        'beg-little-star': { count: 3, lastPlayedAt: 1000 },
        badZero: { count: 0, lastPlayedAt: 1000 },
        badFloat: { count: 1.5, lastPlayedAt: 1000 },
        badNegTs: { count: 2, lastPlayedAt: -1 },
      }),
    );
    const cleaned = ph.getPlayCounts();
    assert.deepEqual(Object.keys(cleaned), ['beg-little-star']);
    assert.equal(cleaned['beg-little-star'].count, 3);

    // Record play + immediate repeat within 3s dedup window must not double-count
    const afterFirst = ph.recordSongPlay('la-campanella');
    assert.equal(afterFirst['la-campanella'].count, 1);
    const afterImmediateDup = ph.recordSongPlay('la-campanella');
    assert.equal(afterImmediateDup['la-campanella'].count, 1);
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
});

test('default home popularity ranking spans all categories and applies user click counts globally and per category', () => {
  const catalog = core.songCatalog.SONG_CATALOG;
  const { getSongPopularity } = core.songPopularity;
  const { computeClickBoost } = core.playHistory;

  const rank = (entries, playCounts = {}) =>
    entries.slice().sort((a, b) => {
      const recA = playCounts[a.id];
      const recB = playCounts[b.id];
      const countA = recA?.count ?? 0;
      const countB = recB?.count ?? 0;
      const lastA = recA?.lastPlayedAt ?? 0;
      const lastB = recB?.lastPlayedAt ?? 0;
      const effDiff =
        getSongPopularity(b) + computeClickBoost(countB) -
        (getSongPopularity(a) + computeClickBoost(countA));
      return effDiff || countB - countA || lastB - lastA || a.difficulty - b.difficulty;
    });

  // Page 1 (top 100) across ALL songs must include >= 5 distinct categories, never just beginner
  const top100 = rank(catalog).slice(0, 100);
  const top100Categories = new Set(top100.map((s) => s.category));
  assert.ok(
    top100Categories.size >= 5,
    `Expected top 100 global songs to cover >= 5 categories, got ${[...top100Categories].join(', ')}`,
  );
  assert.ok(top100Categories.has('classical'));
  assert.ok(top100Categories.has('pop'));
  assert.ok(top100Categories.has('beginner'));

  // User click count elevates a lower-ranked etude/classical song to #1 in global "all" view
  const clickedEtude = catalog.find((s) => s.category === 'etude' && getSongPopularity(s) < 70);
  assert.ok(clickedEtude, 'Expected an etude song with popularity < 70');
  const playCounts = { [clickedEtude.id]: { count: 15, lastPlayedAt: Date.now() } };
  const globalBoosted = rank(catalog, playCounts);
  assert.equal(globalBoosted[0].id, clickedEtude.id);

  // Restricting to a specific category keeps only that category while honoring user clicks
  const classicalOnly = rank(
    catalog.filter((s) => s.category === 'classical'),
    playCounts,
  );
  assert.ok(classicalOnly.length > 0);
  assert.ok(classicalOnly.every((s) => s.category === 'classical'));
  const etudeOnly = rank(
    catalog.filter((s) => s.category === 'etude'),
    playCounts,
  );
  assert.equal(etudeOnly[0].id, clickedEtude.id);

  // Default HomePage filter is unpartitioned ('none'), defined in catalogOrdering.ts and re-exported from HomePage.tsx
  const orderingSrc = fs.readFileSync(new URL('../src/utils/catalogOrdering.ts', import.meta.url), 'utf8');
  const homeSrc = fs.readFileSync(new URL('../src/components/HomePage.tsx', import.meta.url), 'utf8');
  const appSrc = fs.readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.match(orderingSrc, /export type GroupByMode = 'none' \| 'category'/);
  assert.match(orderingSrc, /DEFAULT_HOME_FILTERS[\s\S]*?groupBy:\s*'none'/);
  assert.match(homeSrc, /from '\.\.\/utils\/catalogOrdering'/);
  assert.match(homeSrc, /export\s*\{[\s\S]*?\bDEFAULT_HOME_FILTERS\b[\s\S]*?\btype GroupByMode\b[\s\S]*?\}/);
  assert.match(appSrc, /VALID_GROUPS = new Set<GroupByMode>\(\['none', 'category'/);
  assert.match(appSrc, /if \(filters\.groupBy !== 'none'\) params\.set\('group', filters\.groupBy\)/);
});

test('playHistory 50% threshold tracker ranks <50% by seconds and >=50% by count', () => {
  const ph = core.playHistory;
  assert.equal(ph.computeSecondsBoost(0), 0);
  assert.ok(ph.computeSecondsBoost(10) > 0);
  assert.ok(ph.computeSecondsBoost(300) <= 18);
  assert.ok(ph.computeClickBoost(1) === 22);
  assert.ok(ph.computeSecondsBoost(9999) < ph.computeClickBoost(1));
  assert.equal(ph.computePlayBoost({ count: 0, playedSeconds: 30, lastPlayedAt: 1 }), ph.computeSecondsBoost(30));
  assert.equal(ph.computePlayBoost({ count: 1, playedSeconds: 30, lastPlayedAt: 1 }), ph.computeClickBoost(1));

  // Tracker test on a 20-second song (50% threshold = 10s)
  const commits = [];
  const tracker = ph.createPlaybackProgressTracker('demo-song', 20, (delta, inc) => {
    commits.push({ delta, inc });
  });
  // Play 6 seconds (<50%): flushes seconds only, zero count increments
  for (let t = 0; t <= 6; t += 1) tracker.tick(true, t, 20, t);
  tracker.tick(false, 6, 20, 6);
  assert.equal(commits.some((c) => c.inc), false);
  const secsBefore = commits.reduce((s, c) => s + c.delta, 0);
  assert.ok(secsBefore >= 5.5 && secsBefore <= 6.5, `Expected ~6s, got ${secsBefore}`);

  // Resume and play 5 more seconds (total 11s >= 10s threshold) -> credits count=1 once
  for (let t = 10; t <= 15; t += 1) tracker.tick(true, 6 + (t - 10), 20, t);
  assert.equal(commits.filter((c) => c.inc).length, 1);
  // Playing further in the same cycle must NOT double-credit
  for (let t = 16; t <= 19; t += 1) tracker.tick(true, 11 + (t - 15), 20, t);
  assert.equal(commits.filter((c) => c.inc).length, 1);

  // Finish cycle / replay another 11s -> credits count=2
  tracker.finishCycle(19);
  for (let t = 30; t <= 41; t += 1) tracker.tick(true, t - 30, 20, t);
  assert.equal(commits.filter((c) => c.inc).length, 2);

  // Paused seek-to-start (e.g. handleRestart: pause() + seekBeat(0)) resets cycle -> credits count=3
  tracker.tick(false, 11, 20, 41);
  tracker.tick(false, 0, 20, 42);
  for (let t = 50; t <= 61; t += 1) tracker.tick(true, t - 50, 20, t);
  assert.equal(commits.filter((c) => c.inc).length, 3);

  // Verify ordering: <50% song ranked by playedSeconds; >=50% song strictly ahead
  const baseA = { id: 'a', popularityScore: 50, difficulty: 1, titleZh: 'A', titleEn: 'A' };
  const baseB = { id: 'b', popularityScore: 50, difficulty: 1, titleZh: 'B', titleEn: 'B' };
  const baseC = { id: 'c', popularityScore: 50, difficulty: 1, titleZh: 'C', titleEn: 'C' };
  const map = {
    a: { count: 0, playedSeconds: 12, lastPlayedAt: 100 },
    b: { count: 0, playedSeconds: 45, lastPlayedAt: 90 },
    c: { count: 1, playedSeconds: 11, lastPlayedAt: 50 },
  };
  const ordered = [baseA, baseB, baseC].sort((x, y) => {
    const rx = map[x.id];
    const ry = map[y.id];
    return (
      (y.popularityScore + ph.computePlayBoost(ry)) -
        (x.popularityScore + ph.computePlayBoost(rx)) ||
      (ry.count - rx.count) ||
      ((ry.playedSeconds ?? 0) - (rx.playedSeconds ?? 0))
    );
  });
  assert.deepEqual(ordered.map((x) => x.id), ['c', 'b', 'a']);
});

test('formatDocumentTitle formats localized song titles and falls back to appTitle', async () => {
  const res = await build({
    entryPoints: [ROOT + 'src/utils/documentTitle.ts'],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
  });
  const code = Buffer.from(res.outputFiles[0].contents).toString('base64');
  const { formatDocumentTitle, SITE_BRAND_TITLE } = await import(`data:text/javascript;base64,${code}`);
  const sampleSong = {
    id: 'mod-spider-at-midnight',
    titleZh: '午夜蜘蛛（塔兰泰拉舞曲）',
    titleEn: 'Tarantella (Spider at Midnight)',
  };

  assert.equal(SITE_BRAND_TITLE, 'PianoVis');
  assert.equal(
    formatDocumentTitle('zh-Hans', null),
    'PianoVis — 3D 钢琴可视化演奏与指法练习',
  );
  assert.equal(
    formatDocumentTitle('en', undefined),
    'PianoVis — 3D Piano Visualizer & Fingering Practice',
  );
  assert.equal(
    formatDocumentTitle('zh-Hans', sampleSong),
    '午夜蜘蛛（塔兰泰拉舞曲） — PianoVis',
  );
  assert.equal(
    formatDocumentTitle('en', sampleSong),
    'Tarantella (Spider at Midnight) — PianoVis',
  );
  assert.equal(
    formatDocumentTitle('ja', sampleSong, {
      'mod-spider-at-midnight': { t: '真夜中のクモ（タランテラ）' },
    }),
    '真夜中のクモ（タランテラ） — PianoVis',
  );
  assert.equal(
    formatDocumentTitle('zh-Hans', { id: 'empty', titleZh: '   ', titleEn: '' }),
    'PianoVis — 3D 钢琴可视化演奏与指法练习',
  );
});

test('all 4 web 3D scene managers disable shadows, RoomEnvironment, and FogExp2 (iOS-aligned bright style)', () => {
  const managers = [
    'src/scene/PianoSceneManager.ts',
    'src/scene/violin/ViolinSceneManager.ts',
    'src/scene/guitar/GuitarSceneManager.ts',
    'src/scene/drums/DrumSceneManager.ts',
  ];

  for (const rel of managers) {
    const src = fs.readFileSync(ROOT + rel, 'utf8');
    assert.ok(src.includes('this.renderer.shadowMap.enabled = false;'), `${rel} must disable shadowMap`);
    assert.ok(!src.includes('shadowMap.enabled = true'), `${rel} must not enable shadowMap`);
    assert.ok(!src.includes('castShadow = true'), `${rel} must not cast shadows`);
    assert.ok(!src.includes('RoomEnvironment'), `${rel} must not import or use RoomEnvironment`);
    assert.ok(!src.includes('PMREMGenerator'), `${rel} must not allocate PMREMGenerator`);
    assert.ok(!src.includes('FogExp2'), `${rel} must not use FogExp2`);
    assert.ok(src.includes('this.scene.fog = null;'), `${rel} must explicitly leave scene.fog null`);
  }

  const keyboardSrc = fs.readFileSync(ROOT + 'src/scene/PianoKeyboard3D.ts', 'utf8');
  assert.ok(!keyboardSrc.includes('uFogColor'), 'PianoKeyboard3D shaders must not retain fog color uniform');
  assert.ok(!keyboardSrc.includes('uFogDensity'), 'PianoKeyboard3D shaders must not retain fog density uniform');
});
