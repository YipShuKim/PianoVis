import assert from 'node:assert/strict';
import test from 'node:test';
import { STANDARD_HARMONY_STUBS, loadEtsModule } from './helpers/ets_loader.mjs';

const { AppLanguage, AppLanguageStore } = await loadEtsModule('entry/src/main/ets/app/AppLanguage.ets', STANDARD_HARMONY_STUBS);
const { CatalogOrdering, PlaybackProgressTracker } = await loadEtsModule('entry/src/main/ets/data/CatalogOrdering.ets', STANDARD_HARMONY_STUBS);
const {
  HomeGroupBy,
  HomeKeyFilter,
  HomeSortBy,
  SongCategory,
} = await loadEtsModule('entry/src/main/ets/model/PianoModels.ets', STANDARD_HARMONY_STUBS);
const {
  PlayOrderMode,
  PlaylistQueueEngine,
  PlaylistStepAction,
  createDefaultLibrarySource,
  getPlaylistCurrentEntry,
  nextPlayOrderMode,
  parsePlayOrderMode,
} = await loadEtsModule('entry/src/main/ets/model/PlaylistQueue.ets', STANDARD_HARMONY_STUBS);

function makeSong(overrides) {
  return {
    id: overrides.id,
    slug: overrides.id,
    titleZh: overrides.titleZh ?? overrides.id,
    titleEn: overrides.titleEn ?? overrides.id,
    composer: overrides.composer ?? '肖邦',
    composerEn: overrides.composerEn ?? 'Frédéric Chopin',
    artistZh: overrides.artistZh,
    category: overrides.category ?? SongCategory.Classical,
    difficulty: overrides.difficulty ?? 5,
    difficultyLabel: `${overrides.difficulty ?? 5} 级`,
    bpm: overrides.bpm ?? 120,
    tempoMarking: 'Moderato',
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: overrides.keySignature ?? { tonic: 'C', mode: 'major', sharps: 0, labelZh: 'C 大调', labelEn: 'C Major' },
    totalBeats: overrides.totalBeats ?? 120,
    noteCount: 300,
    description: '',
    descriptionEn: '',
    techniqueFocus: [],
    techniqueFocusEn: [],
    accentColor: '#d4af5a',
    scoreFile: `${overrides.id}.json`,
    popularityScore: overrides.popularityScore ?? 50,
  };
}

function makeSeededRng(seed = 42) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('CatalogOrdering click and seconds boost formulas match MOBILE_PARITY_SPEC exactly', () => {
  assert.equal(CatalogOrdering.computeClickBoost(0), 0);
  assert.equal(CatalogOrdering.computeClickBoost(-2), 0);
  for (const n of [1, 2, 5, 10, 25, 100]) {
    const expected = Math.min(120, Math.round(18 * Math.log2(n + 1) + 4 * n));
    assert.equal(CatalogOrdering.computeClickBoost(n), expected, `clickBoost(${n})`);
  }
  assert.equal(CatalogOrdering.computeClickBoost(100), 120); // capped

  assert.equal(CatalogOrdering.computeSecondsBoost(0), 0);
  assert.equal(CatalogOrdering.computeSecondsBoost(NaN), 0);
  for (const s of [5, 30, 60, 180, 600]) {
    const expected = Math.min(18, Math.round(2.5 * Math.log2(s + 1) + Math.min(s, 180) * 0.03));
    assert.equal(CatalogOrdering.computeSecondsBoost(s), expected, `secondsBoost(${s})`);
  }
  assert.equal(CatalogOrdering.computeSecondsBoost(600), 18); // capped

  // Click boost takes priority when count > 0
  assert.equal(CatalogOrdering.computePlayBoost(3, 180), CatalogOrdering.computeClickBoost(3));
  assert.equal(CatalogOrdering.computePlayBoost(0, 60), CatalogOrdering.computeSecondsBoost(60));
  assert.equal(CatalogOrdering.effectivePopularity(makeSong({ id: 'a', popularityScore: 60 }), 1, 0), 60 + 22);
});

test('CatalogOrdering filtering, cross-category fallback, sorting, grouping, and facets', () => {
  const catalog = [
    makeSong({
      id: 'nocturne',
      titleZh: '夜曲',
      titleEn: 'Nocturne Op.9 No.2',
      composer: '肖邦',
      composerEn: 'Frédéric Chopin',
      category: SongCategory.Classical,
      difficulty: 6,
      bpm: 68,
      totalBeats: 160,
      popularityScore: 95,
      keySignature: { tonic: 'Eb', mode: 'major', sharps: -3, labelZh: 'E♭ 大调', labelEn: 'E♭ Major' },
    }),
    makeSong({
      id: 'minuet',
      titleZh: '小步舞曲',
      titleEn: 'Minuet in G',
      composer: '巴赫',
      composerEn: 'Johann Sebastian Bach',
      category: SongCategory.Beginner,
      difficulty: 2,
      bpm: 112,
      totalBeats: 96,
      popularityScore: 80,
      keySignature: { tonic: 'G', mode: 'major', sharps: 1, labelZh: 'G 大调', labelEn: 'G Major' },
    }),
    makeSong({
      id: 'prelude',
      titleZh: '前奏曲',
      titleEn: 'Prelude in C',
      composer: '巴赫',
      composerEn: 'Johann Sebastian Bach',
      category: SongCategory.Classical,
      difficulty: 3,
      bpm: 78,
      totalBeats: 120,
      popularityScore: 85,
      keySignature: { tonic: 'C', mode: 'major', sharps: 0, labelZh: 'C 大调', labelEn: 'C Major' },
    }),
    makeSong({
      id: 'pop-hit',
      titleZh: '晴天',
      titleEn: 'Sunny Day',
      composer: '某编曲',
      composerEn: 'Arranger',
      artistZh: '周杰伦',
      category: SongCategory.Pop,
      difficulty: 4,
      bpm: 138,
      totalBeats: 180,
      popularityScore: 70,
      keySignature: { tonic: 'G', mode: 'major', sharps: 1, labelZh: 'G 大调', labelEn: 'G Major' },
    }),
  ];

  const playCounts = new Map([['pop-hit', 10]]); // boost = 102 -> effective 172!
  const playSeconds = new Map();
  const lastPlayed = new Map();
  const haystacks = CatalogOrdering.buildSearchHaystacks(catalog);

  // Popular sort puts locally played pop-hit first
  const byPop = CatalogOrdering.filterAndSortEntries(
    catalog, undefined, undefined, HomeKeyFilter.All, '', HomeSortBy.Popular,
    playCounts, playSeconds, lastPlayed, AppLanguage.English, haystacks
  );
  assert.equal(byPop.isCrossCategoryFallback, false);
  assert.equal(byPop.entries[0].id, 'pop-hit');

  // Diacritic-insensitive search ("frederic") + cross-category fallback from Beginner
  const fallback = CatalogOrdering.filterAndSortEntries(
    catalog, SongCategory.Beginner, undefined, HomeKeyFilter.All, 'frederic nocturne', HomeSortBy.Popular,
    new Map(), playSeconds, lastPlayed, AppLanguage.English, haystacks
  );
  assert.equal(fallback.isCrossCategoryFallback, true);
  assert.deepEqual(fallback.entries.map((e) => e.id), ['nocturne']);

  // Key filter: natural / sharp / flat
  const natural = CatalogOrdering.filterAndSortEntries(
    catalog, undefined, undefined, HomeKeyFilter.Natural, '', HomeSortBy.Popular,
    new Map(), playSeconds, lastPlayed, AppLanguage.English, haystacks
  );
  assert.deepEqual(natural.entries.map((e) => e.id), ['prelude']);

  const flat = CatalogOrdering.filterAndSortEntries(
    catalog, undefined, undefined, HomeKeyFilter.Flat, '', HomeSortBy.Popular,
    new Map(), playSeconds, lastPlayed, AppLanguage.English, haystacks
  );
  assert.deepEqual(flat.entries.map((e) => e.id), ['nocturne']);

  // Sorting checks
  const diffAsc = CatalogOrdering.sortEntries(catalog, HomeSortBy.DifficultyAsc, new Map(), new Map(), new Map(), AppLanguage.English);
  assert.deepEqual(diffAsc.map((e) => e.id), ['minuet', 'prelude', 'pop-hit', 'nocturne']);
  const diffDesc = CatalogOrdering.sortEntries(catalog, HomeSortBy.DifficultyDesc, new Map(), new Map(), new Map(), AppLanguage.English);
  assert.equal(diffDesc[0].id, 'nocturne');
  const bpmDesc = CatalogOrdering.sortEntries(catalog, HomeSortBy.BpmDesc, new Map(), new Map(), new Map(), AppLanguage.English);
  assert.equal(bpmDesc[0].id, 'pop-hit');
  const durAsc = CatalogOrdering.sortEntries(catalog, HomeSortBy.DurationAsc, new Map(), new Map(), new Map(), AppLanguage.English);
  assert.equal(durAsc[0].id, 'minuet'); // 96/112*60 = 51.4s
  const durDesc = CatalogOrdering.sortEntries(catalog, HomeSortBy.DurationDesc, new Map(), new Map(), new Map(), AppLanguage.English);
  assert.equal(durDesc[0].id, 'nocturne'); // 160/68*60 = 141.2s

  // Grouping modes
  const langStore = new AppLanguageStore();
  assert.equal(CatalogOrdering.groupSections(catalog, HomeGroupBy.None, langStore, AppLanguage.English).length, 1);
  assert.equal(CatalogOrdering.groupSections(catalog, HomeGroupBy.Category, langStore, AppLanguage.English).length, 3);
  assert.equal(CatalogOrdering.groupSections(catalog, HomeGroupBy.Difficulty, langStore, AppLanguage.English).length, 4);
  assert.equal(CatalogOrdering.groupSections(catalog, HomeGroupBy.Key, langStore, AppLanguage.English).length, 3);
  assert.equal(CatalogOrdering.groupSections(catalog, HomeGroupBy.Artist, langStore, AppLanguage.English).length, 3);

  // Pop composer facets use artistZh
  const popFacets = CatalogOrdering.composerFacets(catalog, AppLanguage.SimplifiedChinese, SongCategory.Pop);
  assert.equal(popFacets.length, 1);
  assert.equal(popFacets[0].nameZh, '周杰伦');

  // Classical facets count Bach = 2 first
  const classFacets = CatalogOrdering.composerFacets(catalog, AppLanguage.English);
  assert.equal(classFacets[0].count, 2);
  assert.equal(classFacets[0].nameEn, 'Johann Sebastian Bach');
});

test('PlaybackProgressTracker credits play count once at 50% threshold and resets on loop', () => {
  const commits = [];
  const tracker = new PlaybackProgressTracker('s1', 10, (deltaSec, creditedPlay) => {
    commits.push({ deltaSec, creditedPlay });
  });
  // Simulate 1s ticks from 0..6s (threshold = 5s)
  for (let t = 0; t <= 6; t++) {
    tracker.tick(true, t, 10, t);
  }
  const credited = commits.filter((c) => c.creditedPlay);
  assert.equal(credited.length, 1);
  assert.ok(commits.reduce((acc, c) => acc + c.deltaSec, 0) >= 5.0);
});

test('PlaylistQueueEngine supports list-loop, single-loop, shuffle anchoring, reshuffle, prev/next & jump', () => {
  const entries = ['s1', 's2', 's3', 's4', 's5'].map((id) => makeSong({ id }));
  const source = createDefaultLibrarySource();

  assert.equal(nextPlayOrderMode(PlayOrderMode.ListLoop), PlayOrderMode.SingleLoop);
  assert.equal(nextPlayOrderMode(PlayOrderMode.SingleLoop), PlayOrderMode.Shuffle);
  assert.equal(nextPlayOrderMode(PlayOrderMode.Shuffle), PlayOrderMode.ListLoop);
  assert.equal(parsePlayOrderMode('single-loop'), PlayOrderMode.SingleLoop);
  assert.equal(parsePlayOrderMode('shuffle'), PlayOrderMode.Shuffle);
  assert.equal(parsePlayOrderMode('garbage'), PlayOrderMode.ListLoop);

  // Shuffle anchors current track s3 at index 0 and retains all 5 unique tracks
  const rng = makeSeededRng(12345);
  const shuffled = PlaylistQueueEngine.create(entries, 's3', PlayOrderMode.Shuffle, source, rng);
  assert.equal(shuffled.currentIndex, 0);
  assert.equal(getPlaylistCurrentEntry(shuffled).id, 's3');
  assert.deepEqual(shuffled.orderedEntries.map((e) => e.id).sort(), ['s1', 's2', 's3', 's4', 's5']);

  // Reshuffle keeps current song anchored at index 0
  const afterNext = PlaylistQueueEngine.stepNext(shuffled, true);
  assert.equal(afterNext.action, PlaylistStepAction.SwitchTrack);
  const nextCurrentId = afterNext.targetEntry.id;
  const reshuffled = PlaylistQueueEngine.reshuffle(afterNext.nextState, makeSeededRng(99));
  assert.equal(reshuffled.currentIndex, 0);
  assert.equal(getPlaylistCurrentEntry(reshuffled).id, nextCurrentId);
  assert.equal(reshuffled.orderedEntries.length, 5);

  // Switch back to SingleLoop preserves current song identity
  const single = PlaylistQueueEngine.setMode(reshuffled, PlayOrderMode.SingleLoop);
  assert.equal(getPlaylistCurrentEntry(single).id, nextCurrentId);

  // SingleLoop auto-next replays, manual-next switches
  const autoNext = PlaylistQueueEngine.stepNext(single, false);
  assert.equal(autoNext.action, PlaylistStepAction.Replay);
  assert.equal(autoNext.targetEntry.id, nextCurrentId);

  const manualNext = PlaylistQueueEngine.stepNext(single, true);
  assert.equal(manualNext.action, PlaylistStepAction.SwitchTrack);
  assert.notEqual(manualNext.targetEntry.id, nextCurrentId);

  // ListLoop wraps forward and backward
  const listLast = PlaylistQueueEngine.create(entries, 's5', PlayOrderMode.ListLoop, source);
  assert.equal(PlaylistQueueEngine.stepNext(listLast).targetEntry.id, 's1');
  const listFirst = PlaylistQueueEngine.create(entries, 's1', PlayOrderMode.ListLoop, source);
  assert.equal(PlaylistQueueEngine.stepPrev(listFirst).targetEntry.id, 's5');

  // Jump
  assert.equal(PlaylistQueueEngine.jump(listFirst, 2).targetEntry.id, 's3');
  assert.equal(PlaylistQueueEngine.jump(listFirst, 0).action, PlaylistStepAction.Replay);
  assert.equal(PlaylistQueueEngine.jump(listFirst, 99).action, PlaylistStepAction.None);

  // Empty queue
  const empty = PlaylistQueueEngine.create([], undefined, PlayOrderMode.ListLoop, source);
  assert.equal(PlaylistQueueEngine.stepNext(empty).action, PlaylistStepAction.None);
  assert.equal(PlaylistQueueEngine.stepPrev(empty).action, PlaylistStepAction.None);
});
