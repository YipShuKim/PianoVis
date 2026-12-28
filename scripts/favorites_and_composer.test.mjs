import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';

const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
      export * from './src/utils/favoritesStore';
      export * from './src/utils/composerCatalog';
      export { DEFAULT_HOME_FILTERS } from './src/utils/catalogOrdering';
      export { formatPlaylistSourceLabel, createPlaylistState } from './src/utils/playlistQueue';
      export { advancePracticeLoop } from './src/engine/playbackEngine';
    `,
  },
  platform: 'node', bundle: true, write: false, format: 'esm',
});
const url = 'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64');
const api = await import(url);

test('收藏按乐器持久化、去重，切换后通知订阅方并支持退订', async (t) => {
  const key = 'pianovis.favorites.v1';
  const data = new Map([[key, '{"piano":["one","one",null," "]}']]);
  const events = new Map();
  globalThis.window = {
    localStorage: { getItem: (k) => data.get(k), setItem: (k, value) => data.set(k, value) },
    addEventListener: (k, fn) => events.set(k, fn),
    removeEventListener: (k) => events.delete(k),
  };
  t.after(() => { delete globalThis.window; });
  let count = 0;
  const unsubscribe = api.subscribeFavorites(() => count++);
  assert.deepEqual(api.getFavorites('piano'), ['one']);
  assert.equal(api.toggleFavorite('guitar', 'one'), true);
  assert.equal(api.toggleFavorite('piano', 'one'), false);
  assert.equal(api.isFavorite('guitar', 'one'), true);
  assert.equal(api.isFavorite('piano', 'one'), false);
  const reloaded = await import(url + '#reload');
  assert.deepEqual(reloaded.getFavorites('guitar'), ['one']);
  assert.equal(count, 2);
  data.set(key, '{"drums":["rock"]}');
  events.get('storage')({ key });
  assert.equal(api.isFavorite('drums', 'rock'), true);
  unsubscribe();
  api.toggleFavorite('violin', 'two');
  assert.equal(count, 3);
  assert.equal(events.size, 0);
});

const songs = [
  { id: '1', composer: '  巴赫 ', titleZh: '序曲', titleEn: 'Prelude', difficulty: 2 },
  { id: '2', composer: '巴赫', composerEn: 'J. S. Bach', titleZh: '赋格', titleEn: 'Fugue', difficulty: 5 },
  { id: '3', composer: 'j. s. BACH', titleZh: '咏叹调', titleEn: 'Air', difficulty: 1 },
  { id: '4', composer: '莫扎特', titleZh: '序曲', titleEn: 'Overture', difficulty: 3 },
];

test('中英文作者、大小写、同一字段内的双语名可归并，未知作者保持独立', () => {
  const aliases = api.buildComposerAliases(songs);
  assert.equal(api.canonicalComposerKey(songs[1]), 'j. s. bach');
  assert.deepEqual(api.getSongsByComposer(songs, '巴赫', aliases), songs.slice(0, 3));
  assert.deepEqual(api.getSongsByComposer(songs, songs[2]), songs.slice(0, 3));
  assert.deepEqual(api.buildComposerFacets(songs, 'en').map((x) => x.count), [3, 1]);
  const artists = ['林甲', '林甲 Lin Jia', 'Lin Jia', '林乙'].map((composer) => ({ composer }));
  assert.deepEqual(api.getSongsByComposer(artists, 'Lin Jia'), artists.slice(0, 3));
});

test('收藏中的搜索限定作者，并按选定顺序建立完整队列', () => {
  const source = { ...api.DEFAULT_HOME_FILTERS, instrument: 'piano', artist: '巴赫', kind: 'favorites', sortBy: 'difficulty-desc' };
  const filtered = api.filterFavorites(songs, source, 'zh-Hans');
  assert.deepEqual(filtered.map((item) => item.id), ['2', '1', '3']);
  assert.deepEqual(api.filterFavorites(songs, { ...source, searchQuery: '序曲' }, 'zh-Hans'), [songs[0]]);
  assert.deepEqual(api.filterFavorites(songs, { ...source, searchQuery: 'Overture' }, 'en'), []);
  const queue = api.createPlaylistState(filtered, '1', 'list-loop', source);
  assert.equal(queue.currentIndex, 1);
  assert.deepEqual(queue.orderedItems, filtered);
  assert.match(api.formatPlaylistSourceLabel(queue.source, 'zh-Hans'), /我喜爱的音乐.*巴赫/);
  assert.match(api.formatPlaylistSourceLabel(queue.source, 'en'), /My favorites/);
});

test('循环依次记录 A、B 和清除，重复点按与曲尾始终产生有效区间', () => {
  const a = api.advancePracticeLoop(null, 3, 16);
  assert.deepEqual(a, { a: 3, b: null });
  const ab = api.advancePracticeLoop(a, 7, 16);
  assert.deepEqual(ab, { a: 3, b: 7 });
  assert.equal(api.advancePracticeLoop(ab, 5, 16), null);
  assert.deepEqual(api.advancePracticeLoop(a, 3, 16), { a: 3, b: 11 });
  const nearEnd = api.advancePracticeLoop(null, 16, 16);
  assert.deepEqual(api.advancePracticeLoop(nearEnd, 16, 16), { a: 15.75, b: 16 });
});
