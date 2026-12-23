/**
 * Fast pure-Node (no browser) website core logic tests:
 *  - Cross-instrument URL slug format & global uniqueness across all 4 instruments
 *  - Music theory, solfege (no octave digits), movable-do, measure & dynamic math
 *  - Difficulty tier classification & bilingual labels
 *  - Play history sanitization, deduplication window, and corrupted localStorage resilience
 */
import assert from 'node:assert/strict';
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
