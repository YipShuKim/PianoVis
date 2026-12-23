import type {
  DifficultyGrade,
  DifficultyTier,
  SongCatalogEntry,
  SongCategory,
} from '../types/piano';
import type { ViolinSongCatalogEntry } from '../types/violin';
import type { GuitarSongCatalogEntry } from '../types/guitar';
import type { DrumSongCatalogEntry } from '../types/drums';
import { resolveSongDetails } from '../data/songCatalog';
import { getSongSlug } from '../data/songSlugs';
import { extractDisplayArtist, getSongPopularity } from '../data/songPopularity';
import { computeClickBoost, type PlayCountsMap } from './playHistory';
import {
  ALL_DIFFICULTY_GRADES,
  formatGradeLabel,
  getGradeDescription,
  matchesDifficultyTier,
} from './difficulty';

export type CategoryFilter = 'all' | SongCategory;
export type GroupByMode = 'none' | 'category' | 'difficulty' | 'key' | 'artist';
export type DifficultyFilter = 'all' | DifficultyTier | DifficultyGrade;
export type KeyFilter = 'all' | 'natural' | 'sharp' | 'flat';
export type SortByMode =
  | 'popular'
  | 'difficulty-asc'
  | 'difficulty-desc'
  | 'duration-asc'
  | 'duration-desc'
  | 'bpm-desc'
  | 'title';

export interface HomeFilterState {
  category: CategoryFilter;
  groupBy: GroupByMode;
  difficulty: DifficultyFilter;
  keyFilter: KeyFilter;
  sortBy: SortByMode;
  artist: string;
  page: number;
  searchQuery: string;
}

export const DEFAULT_HOME_FILTERS: HomeFilterState = {
  category: 'all',
  groupBy: 'none',
  difficulty: 'all',
  keyFilter: 'all',
  sortBy: 'popular',
  artist: 'all',
  page: 1,
  searchQuery: '',
};

export type InstrumentMode = 'piano' | 'violin' | 'guitar' | 'drums';
export type OrderingLang = 'zh' | 'en';

export interface CatalogDerivedMeta {
  artist: string;
  popularity: number;
  estSeconds: number;
  aliasLine: string;
  haystack: string;
}

export interface SongSection {
  key: string;
  title: string;
  subtitle?: string;
  items: SongCatalogEntry[];
}

export interface PianoOrderingResult {
  filteredSongs: SongCatalogEntry[];
  isCrossCategoryFallback: boolean;
  sections: SongSection[];
  orderedSongs: SongCatalogEntry[];
}

export type AltCatalogEntry =
  | ViolinSongCatalogEntry
  | GuitarSongCatalogEntry
  | DrumSongCatalogEntry;

const CATEGORY_ORDER: readonly SongCategory[] = [
  'beginner',
  'etude',
  'classical',
  'modern',
  'ost',
  'pop',
];

const CATEGORY_TITLES: Readonly<Record<OrderingLang, Readonly<Record<SongCategory, string>>>> = {
  zh: {
    beginner: '启蒙音乐',
    etude: '练习曲',
    classical: '古典音乐',
    modern: '现代钢琴',
    ost: '影视原声',
    pop: '流行音乐',
  },
  en: {
    beginner: 'Beginner',
    etude: 'Etudes',
    classical: 'Classical',
    modern: 'Modern Piano',
    ost: 'Film & OST',
    pop: 'Pop',
  },
};

const CATEGORY_SUBTITLES: Readonly<Record<OrderingLang, Readonly<Record<SongCategory, string>>>> = {
  zh: {
    beginner: '旋律简单好听，适合入门认键与双手配合',
    etude: '拜厄、车尔尼、布格缪勒、哈农与克莱门蒂经典练习',
    classical: '巴洛克、古典、浪漫与印象派经典钢琴曲',
    modern: '当代独奏钢琴、新世纪与轻音乐精选',
    ost: '电影、剧集、动漫与游戏原声精选',
    pop: '精选华语与欧美流行钢琴曲',
  },
  en: {
    beginner: 'Simple melodies for learning keys and basic coordination',
    etude: 'Classic Beyer, Czerny, Burgmüller, Hanon & Clementi exercises',
    classical: 'Baroque, Classical, Romantic & Impressionist piano pieces',
    modern: 'Contemporary solo piano, new age & instrumental favorites',
    ost: 'Film, TV, anime & game soundtracks',
    pop: 'Curated Mandarin & international pop piano songs',
  },
};

const DIGIT_TO_ZH: Readonly<Record<string, string>> = {
  '0': '零',
  '1': '一',
  '2': '二',
  '3': '三',
  '4': '四',
  '5': '五',
  '6': '六',
  '7': '七',
  '8': '八',
  '9': '九',
};

const ZH_TO_DIGIT: Readonly<Record<string, string>> = {
  零: '0',
  一: '1',
  二: '2',
  两: '2',
  三: '3',
  四: '4',
  五: '5',
  六: '6',
  七: '7',
  八: '8',
  九: '9',
};

const titleCollatorZh = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' });
const titleCollatorEn = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

export function isArtistBarCategory(category: CategoryFilter): boolean {
  return (
    category === 'pop' ||
    category === 'etude' ||
    category === 'modern' ||
    category === 'ost' ||
    category === 'classical'
  );
}

export function getKeyGroup(sharps: number): 'natural' | 'sharp' | 'flat' {
  if (sharps === 0) return 'natural';
  return sharps > 0 ? 'sharp' : 'flat';
}

export function getEstimatedSeconds(entry: { totalBeats: number; bpm: number }): number {
  return (entry.totalBeats / Math.max(1, entry.bpm)) * 60;
}

export function normalizeSearchText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s·.,，。()（）\-—_/:：'"!！?？]/g, '')
    .trim();
}

export function buildSearchVariants(raw: string): string[] {
  const base = normalizeSearchText(raw);
  if (!base) return [];
  const toDigits = base.replace(/[零一二两三四五六七八九]/g, (ch) => ZH_TO_DIGIT[ch] ?? ch);
  const toZh = base.replace(/[0-9]/g, (ch) => DIGIT_TO_ZH[ch] ?? ch);
  return [...new Set([base, toDigits, toZh])];
}

function buildCleanAliasLine(
  entry: SongCatalogEntry,
  details: ReturnType<typeof resolveSongDetails>,
): string {
  const titleZhNorm = entry.titleZh.trim().toLowerCase();
  const titleEnNorm = entry.titleEn.trim().toLowerCase();
  const opusTrim = details.names.catalogOpus?.trim() ?? '';
  const opusNorm = opusTrim.toLowerCase();

  const parts: string[] = [];

  const originalTrim = details.names.original?.trim() ?? '';
  const originalNorm = originalTrim.toLowerCase();
  if (originalTrim && originalNorm !== titleZhNorm && originalNorm !== titleEnNorm) {
    parts.push(originalTrim);
  } else if (details.names.popular && details.names.popular.length > 0) {
    const genuineAlias = details.names.popular.find((raw) => {
      const trimmed = raw.trim();
      const norm = trimmed.toLowerCase();
      if (!trimmed || norm === titleZhNorm || norm === titleEnNorm) return false;
      if (opusNorm && norm === opusNorm) return false;
      return true;
    });
    if (genuineAlias) {
      parts.push(`又名 ${genuineAlias.trim()}`);
    }
  }

  if (opusTrim && !parts.some((p) => p.toLowerCase().includes(opusNorm))) {
    parts.push(opusTrim);
  }

  return parts.slice(0, 2).join(' · ');
}

export function buildPianoCatalogMetaMap(
  entries: readonly SongCatalogEntry[],
  options?: { formatComposerEn?: (composer: string) => string },
): Map<string, CatalogDerivedMeta> {
  const formatComposerEn = options?.formatComposerEn;
  const map = new Map<string, CatalogDerivedMeta>();
  for (const entry of entries) {
    const details = resolveSongDetails(entry);
    const artist = extractDisplayArtist(entry.composer);
    const popularity = getSongPopularity(entry);
    const estSeconds = getEstimatedSeconds(entry);
    const aliasLine = buildCleanAliasLine(entry, details);
    const haystack = normalizeSearchText(
      [
        entry.titleZh,
        entry.titleEn,
        getSongSlug(entry.id),
        entry.composer,
        artist,
        formatComposerEn ? formatComposerEn(entry.composer) : '',
        entry.keySignature.labelZh,
        entry.keySignature.labelEn,
        entry.keySignature.tonic,
        entry.difficultyLabel,
        `grade${entry.difficulty}`,
        CATEGORY_TITLES.zh[entry.category],
        CATEGORY_TITLES.en[entry.category],
        ...entry.techniqueFocus,
        ...(details.names.popular ?? []),
        details.names.officialZh ?? '',
        details.names.officialEn ?? '',
        details.names.original ?? '',
        details.names.catalogOpus ?? '',
        details.eraOrStyle ?? '',
      ].join(' '),
    );
    map.set(entry.id, { artist, popularity, estSeconds, aliasLine, haystack });
  }
  return map;
}

function createPianoComparator(
  metaMap: Map<string, CatalogDerivedMeta>,
  sortBy: SortByMode,
  playCounts: PlayCountsMap | undefined,
  lang: OrderingLang,
): (a: SongCatalogEntry, b: SongCatalogEntry) => number {
  const titleCollator = lang === 'en' ? titleCollatorEn : titleCollatorZh;
  const getTitle = (s: SongCatalogEntry) => (lang === 'en' ? s.titleEn || s.titleZh : s.titleZh);

  return (a, b) => {
    const ma = metaMap.get(a.id);
    const mb = metaMap.get(b.id);
    const basePopA = ma?.popularity ?? getSongPopularity(a);
    const basePopB = mb?.popularity ?? getSongPopularity(b);
    const popDiff = basePopB - basePopA;

    let primary: number;
    switch (sortBy) {
      case 'difficulty-asc':
        primary = a.difficulty - b.difficulty;
        break;
      case 'difficulty-desc':
        primary = b.difficulty - a.difficulty;
        break;
      case 'duration-asc':
        primary = (ma?.estSeconds ?? getEstimatedSeconds(a)) - (mb?.estSeconds ?? getEstimatedSeconds(b));
        break;
      case 'duration-desc':
        primary = (mb?.estSeconds ?? getEstimatedSeconds(b)) - (ma?.estSeconds ?? getEstimatedSeconds(a));
        break;
      case 'bpm-desc':
        primary = b.bpm - a.bpm;
        break;
      case 'title':
        return titleCollator.compare(getTitle(a), getTitle(b)) || popDiff;
      case 'popular':
      default: {
        const recA = playCounts?.[a.id];
        const recB = playCounts?.[b.id];
        const countA = recA?.count ?? 0;
        const countB = recB?.count ?? 0;
        const lastA = recA?.lastPlayedAt ?? 0;
        const lastB = recB?.lastPlayedAt ?? 0;
        const effPopDiff =
          basePopB + computeClickBoost(countB) - (basePopA + computeClickBoost(countA));
        return (
          effPopDiff ||
          countB - countA ||
          lastB - lastA ||
          a.difficulty - b.difficulty ||
          titleCollator.compare(getTitle(a), getTitle(b))
        );
      }
    }
    return primary || popDiff || titleCollator.compare(getTitle(a), getTitle(b));
  };
}

/**
 * Filters, groups, and sorts the full piano catalog without pagination slicing.
 * `orderedSongs` always contains the complete flattened playback order.
 */
export function orderPianoCatalogEntries(
  entries: readonly SongCatalogEntry[],
  filters: HomeFilterState,
  playCounts: PlayCountsMap | undefined,
  lang: OrderingLang,
  metaMap?: Map<string, CatalogDerivedMeta>,
): PianoOrderingResult {
  const resolvedMeta = metaMap ?? buildPianoCatalogMetaMap(entries);
  const {
    category: categoryFilter,
    groupBy,
    difficulty: difficultyFilter,
    keyFilter,
    sortBy,
    artist: artistFilter,
    searchQuery,
  } = filters;
  const showArtistBar = isArtistBarCategory(categoryFilter);

  const queryVariants = buildSearchVariants(searchQuery);
  const hasQuery = queryVariants.length > 0;
  const matchesQuery = (entry: SongCatalogEntry) => {
    if (!hasQuery) return true;
    const haystack = resolvedMeta.get(entry.id)?.haystack ?? '';
    return queryVariants.some((v) => haystack.includes(v));
  };

  const strict = entries.filter((entry) => {
    if (categoryFilter !== 'all' && entry.category !== categoryFilter) {
      return false;
    }
    if (showArtistBar && artistFilter !== 'all') {
      const artist = resolvedMeta.get(entry.id)?.artist ?? extractDisplayArtist(entry.composer);
      if (artist !== artistFilter) return false;
    }
    if (difficultyFilter !== 'all') {
      if (typeof difficultyFilter === 'number') {
        if (entry.difficulty !== difficultyFilter) return false;
      } else if (!matchesDifficultyTier(entry.difficulty, difficultyFilter)) {
        return false;
      }
    }
    if (keyFilter !== 'all' && getKeyGroup(entry.keySignature.sharps) !== keyFilter) {
      return false;
    }
    return matchesQuery(entry);
  });

  const hasOtherFilter =
    categoryFilter !== 'all' ||
    (showArtistBar && artistFilter !== 'all') ||
    difficultyFilter !== 'all' ||
    keyFilter !== 'all';

  let filteredSongs = strict;
  let isCrossCategoryFallback = false;
  if (hasQuery && strict.length === 0 && hasOtherFilter) {
    const globalHits = entries.filter(matchesQuery);
    if (globalHits.length > 0) {
      filteredSongs = globalHits;
      isCrossCategoryFallback = true;
    }
  }

  const compareSongs = createPianoComparator(resolvedMeta, sortBy, playCounts, lang);

  if (groupBy === 'none') {
    const orderedSongs = filteredSongs.slice().sort(compareSongs);
    return {
      filteredSongs,
      isCrossCategoryFallback,
      sections: [],
      orderedSongs,
    };
  }

  let sections: SongSection[];
  if (groupBy === 'category') {
    sections = CATEGORY_ORDER.map((cat) => ({
      key: `cat-${cat}`,
      title: CATEGORY_TITLES[lang][cat],
      subtitle: CATEGORY_SUBTITLES[lang][cat],
      items: filteredSongs.filter((s) => s.category === cat).sort(compareSongs),
    })).filter((sec) => sec.items.length > 0);
  } else if (groupBy === 'difficulty') {
    sections = ALL_DIFFICULTY_GRADES.map((grade) => ({
      key: `diff-${grade}`,
      title: formatGradeLabel(grade, lang, 'full'),
      subtitle: getGradeDescription(grade, lang),
      items: filteredSongs.filter((s) => s.difficulty === grade).sort(compareSongs),
    })).filter((sec) => sec.items.length > 0);
  } else if (groupBy === 'artist') {
    const groups = new Map<string, SongCatalogEntry[]>();
    for (const s of filteredSongs) {
      const artist = resolvedMeta.get(s.id)?.artist ?? extractDisplayArtist(s.composer);
      const list = groups.get(artist);
      if (list) list.push(s);
      else groups.set(artist, [s]);
    }
    const collator = lang === 'en' ? titleCollatorEn : titleCollatorZh;
    sections = [...groups.entries()]
      .map(([artist, items]) => {
        const sortedItems = items.sort(compareSongs);
        const maxPop = Math.max(
          ...sortedItems.map((it) => resolvedMeta.get(it.id)?.popularity ?? 0),
        );
        return {
          key: `artist-${artist}`,
          title: artist,
          subtitle: sortedItems[0]?.composer !== artist ? sortedItems[0]?.composer : undefined,
          items: sortedItems,
          maxPop,
        };
      })
      .sort(
        (a, b) =>
          b.items.length - a.items.length ||
          b.maxPop - a.maxPop ||
          collator.compare(a.title, b.title),
      )
      .map(({ key, title, subtitle, items }) => ({ key, title, subtitle, items }));
  } else {
    const keyGroups: { key: 'natural' | 'sharp' | 'flat'; title: string; subtitle: string }[] =
      lang === 'en'
        ? [
            {
              key: 'natural',
              title: 'Natural (C Major / A Minor)',
              subtitle: 'White-key home tonality for easy reading',
            },
            { key: 'sharp', title: 'Sharp Keys (♯)', subtitle: 'Bright sharp tonalities' },
            { key: 'flat', title: 'Flat Keys (♭)', subtitle: 'Warm flat tonalities' },
          ]
        : [
            {
              key: 'natural',
              title: '无升降号 (C 大调 / a 小调)',
              subtitle: '纯白键主调，容易上手读谱',
            },
            { key: 'sharp', title: '升号调 (♯)', subtitle: '明亮清澈的升号调' },
            { key: 'flat', title: '降号调 (♭)', subtitle: '柔和抒情的降号调' },
          ];
    sections = keyGroups
      .map((g) => ({
        key: `key-${g.key}`,
        title: g.title,
        subtitle: g.subtitle,
        items: filteredSongs
          .filter((s) => getKeyGroup(s.keySignature.sharps) === g.key)
          .sort(compareSongs),
      }))
      .filter((sec) => sec.items.length > 0);
  }

  const orderedSongs: SongCatalogEntry[] = [];
  for (const sec of sections) {
    for (const item of sec.items) {
      orderedSongs.push(item);
    }
  }

  return {
    filteredSongs,
    isCrossCategoryFallback,
    sections,
    orderedSongs,
  };
}

/**
 * Filters and sorts violin, guitar, or drum catalogs with the same rules as `HomePage`.
 */
export function orderAltCatalogEntries<T extends AltCatalogEntry>(
  entries: readonly T[],
  filters: HomeFilterState,
  playCounts: PlayCountsMap | undefined,
  lang: OrderingLang,
): T[] {
  const {
    category: categoryFilter,
    difficulty: difficultyFilter,
    keyFilter,
    sortBy,
    artist: artistFilter,
    searchQuery,
  } = filters;
  const showArtistBar = isArtistBarCategory(categoryFilter);
  const variants = buildSearchVariants(searchQuery);

  const filtered = entries.filter((entry) => {
    if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
    if (showArtistBar && artistFilter !== 'all') {
      if (extractDisplayArtist(entry.composer) !== artistFilter) return false;
    }
    if (difficultyFilter !== 'all') {
      if (typeof difficultyFilter === 'number') {
        if (entry.difficulty !== difficultyFilter) return false;
      } else if (!matchesDifficultyTier(entry.difficulty, difficultyFilter)) {
        return false;
      }
    }
    if (keyFilter !== 'all') {
      if (getKeyGroup(entry.keySignature.sharps) !== keyFilter) return false;
    }
    if (variants.length > 0) {
      const grooveStyle = (entry as Partial<DrumSongCatalogEntry>).grooveStyle ?? '';
      const hay = normalizeSearchText(
        `${entry.titleZh} ${entry.titleEn} ${entry.composer} ${entry.description} ${entry.techniqueFocus.join(' ')} ${entry.keySignature.labelZh} ${entry.keySignature.labelEn} ${grooveStyle}`,
      );
      if (!variants.some((v) => hay.includes(v))) return false;
    }
    return true;
  });

  const collator = lang === 'en' ? titleCollatorEn : titleCollatorZh;
  return filtered.slice().sort((a, b) => {
    if (sortBy === 'difficulty-asc') return a.difficulty - b.difficulty;
    if (sortBy === 'difficulty-desc') return b.difficulty - a.difficulty;
    if (sortBy === 'duration-asc') {
      return a.totalBeats / Math.max(1, a.bpm) - b.totalBeats / Math.max(1, b.bpm);
    }
    if (sortBy === 'duration-desc') {
      return b.totalBeats / Math.max(1, b.bpm) - a.totalBeats / Math.max(1, a.bpm);
    }
    if (sortBy === 'bpm-desc') return b.bpm - a.bpm;
    if (sortBy === 'title') {
      return collator.compare(
        lang === 'en' ? a.titleEn : a.titleZh,
        lang === 'en' ? b.titleEn : b.titleZh,
      );
    }
    const recA = playCounts?.[a.id];
    const recB = playCounts?.[b.id];
    const countA = recA?.count ?? 0;
    const countB = recB?.count ?? 0;
    const lastA = recA?.lastPlayedAt ?? 0;
    const lastB = recB?.lastPlayedAt ?? 0;
    const effPopDiff =
      (b.popularityScore ?? 50) +
      computeClickBoost(countB) -
      ((a.popularityScore ?? 50) + computeClickBoost(countA));
    return (
      effPopDiff ||
      countB - countA ||
      lastB - lastA ||
      a.difficulty - b.difficulty ||
      collator.compare(
        lang === 'en' ? a.titleEn || a.titleZh : a.titleZh,
        lang === 'en' ? b.titleEn || b.titleZh : b.titleZh,
      )
    );
  });
}
