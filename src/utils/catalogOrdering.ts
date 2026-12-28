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
import { computePlayBoost, type PlayCountsMap } from './playHistory';
import {
  ALL_DIFFICULTY_GRADES,
  formatGradeLabel,
  getGradeDescription,
  matchesDifficultyTier,
} from './difficulty';
import {
  isChineseLanguage,
  resolveAppLanguage,
  type AppLanguage,
  type LanguageLike,
} from '../i18n/config';
import { formatKeySignatureShort } from './musicTheory';
import type { LocalizedCatalogBundle } from '../data/localizedCatalogLoader';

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
  favorites?: { artist: string; searchQuery: string; sortBy: SortByMode };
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
export type OrderingLang = LanguageLike;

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

const CATEGORY_TITLES: Readonly<Record<AppLanguage, Readonly<Record<SongCategory, string>>>> = {
  'zh-Hans': {
    beginner: '启蒙音乐',
    etude: '练习曲',
    classical: '古典音乐',
    modern: '现代钢琴',
    ost: '影视原声',
    pop: '流行音乐',
  },
  'zh-Hant': {
    beginner: '啟蒙音樂',
    etude: '練習曲',
    classical: '古典音樂',
    modern: '現代鋼琴',
    ost: '影視原聲',
    pop: '流行音樂',
  },
  en: {
    beginner: 'Beginner',
    etude: 'Etudes',
    classical: 'Classical',
    modern: 'Modern Piano',
    ost: 'Film & OST',
    pop: 'Pop',
  },
  ja: {
    beginner: '入門',
    etude: '練習曲',
    classical: 'クラシック',
    modern: '現代ピアノ',
    ost: '映画・OST',
    pop: 'ポップス',
  },
  ko: {
    beginner: '입문',
    etude: '연습곡',
    classical: '클래식',
    modern: '현대 피아노',
    ost: '영화·OST',
    pop: '팝',
  },
  fr: {
    beginner: 'Débutant',
    etude: 'Études',
    classical: 'Classique',
    modern: 'Piano moderne',
    ost: 'Bandes originales',
    pop: 'Pop',
  },
  de: {
    beginner: 'Anfänger',
    etude: 'Etüden',
    classical: 'Klassik',
    modern: 'Modernes Klavier',
    ost: 'Filmmusik & OST',
    pop: 'Pop',
  },
  es: {
    beginner: 'Inicial',
    etude: 'Estudios',
    classical: 'Clásica',
    modern: 'Piano moderno',
    ost: 'Bandas sonoras',
    pop: 'Pop',
  },
};

const CATEGORY_SUBTITLES: Readonly<Record<AppLanguage, Readonly<Record<SongCategory, string>>>> = {
  'zh-Hans': {
    beginner: '旋律简单好听，适合入门认键与双手配合',
    etude: '拜厄、车尔尼、布格缪勒、哈农与克莱门蒂经典练习',
    classical: '巴洛克、古典、浪漫与印象派经典钢琴曲',
    modern: '当代独奏钢琴、新世纪与轻音乐精选',
    ost: '电影、剧集、动漫与游戏原声精选',
    pop: '精选华语与欧美流行钢琴曲',
  },
  'zh-Hant': {
    beginner: '旋律簡單好聽，適合入門認鍵與雙手配合',
    etude: '拜厄、徹爾尼、布格繆勒、哈農與克萊門蒂經典練習',
    classical: '巴洛克、古典、浪漫與印象派經典鋼琴曲',
    modern: '當代獨奏鋼琴、新世紀與輕音樂精選',
    ost: '電影、劇集、動漫與遊戲原聲精選',
    pop: '精選華語與歐美流行鋼琴曲',
  },
  en: {
    beginner: 'Simple melodies for learning keys and basic coordination',
    etude: 'Classic Beyer, Czerny, Burgmüller, Hanon & Clementi exercises',
    classical: 'Baroque, Classical, Romantic & Impressionist piano pieces',
    modern: 'Contemporary solo piano, new age & instrumental favorites',
    ost: 'Film, TV, anime & game soundtracks',
    pop: 'Curated pop piano favorites from around the world',
  },
  ja: {
    beginner: '鍵盤の配置と両手の連携を学ぶやさしい旋律',
    etude: 'バイエル、ツェルニー、ブルグミュラー、ハノン、クレメンティの名練習曲',
    classical: 'バロック、古典派、ロマン派、印象派の名曲',
    modern: '現代ソロピアノ、ニューエイジ、イージーリスニング特集',
    ost: '映画・ドラマ・アニメ・ゲームのサウンドトラック',
    pop: '世界各地の定番ポップス・ピアノ編曲',
  },
  ko: {
    beginner: '건반 익히기와 양손 협응에 알맞은 쉬운 멜로디',
    etude: '바이엘, 체르니, 부르크뮐러, 하농, 클레멘티의 고전 연습곡',
    classical: '바로크, 고전, 낭만, 인상주의 피아노 명곡',
    modern: '현대 솔로 피아노, 뉴에이지, 연주곡 모음',
    ost: '영화·드라마·애니메이션·게임 사운드트랙',
    pop: '세계 각지의 인기 팝 피아노 편곡',
  },
  fr: {
    beginner: 'Mélodies simples pour apprendre le clavier et la coordination',
    etude: 'Exercices classiques de Beyer, Czerny, Burgmüller, Hanon et Clementi',
    classical: 'Pièces baroques, classiques, romantiques et impressionnistes',
    modern: 'Piano solo contemporain, new age et musique instrumentale',
    ost: 'Bandes originales de films, séries, animés et jeux',
    pop: 'Sélection de morceaux pop arrangés pour piano',
  },
  de: {
    beginner: 'Einfache Melodien zum Kennenlernen der Tasten und Koordination',
    etude: 'Klassische Etüden von Beyer, Czerny, Burgmüller, Hanon und Clementi',
    classical: 'Klavierwerke des Barock, der Klassik, Romantik und des Impressionismus',
    modern: 'Zeitgenössisches Soloklavier, New Age und Instrumentalstücke',
    ost: 'Soundtracks aus Film, Serie, Anime und Spielen',
    pop: 'Ausgewählte Pop-Arrangements für Klavier',
  },
  es: {
    beginner: 'Melodías sencillas para aprender las teclas y la coordinación',
    etude: 'Estudios clásicos de Beyer, Czerny, Burgmüller, Hanon y Clementi',
    classical: 'Piezas barrocas, clásicas, románticas e impresionistas',
    modern: 'Piano solista contemporáneo, new age y música instrumental',
    ost: 'Bandas sonoras de cine, series, anime y videojuegos',
    pop: 'Selección de éxitos pop arreglados para piano',
  },
};

const KEY_GROUP_LABELS: Readonly<
  Record<
    AppLanguage,
    readonly { key: 'natural' | 'sharp' | 'flat'; title: string; subtitle: string }[]
  >
> = {
  'zh-Hans': [
    { key: 'natural', title: '无升降号 (C 大调 / a 小调)', subtitle: '纯白键主调，容易上手读谱' },
    { key: 'sharp', title: '升号调 (♯)', subtitle: '明亮清澈的升号调' },
    { key: 'flat', title: '降号调 (♭)', subtitle: '柔和抒情的降号调' },
  ],
  'zh-Hant': [
    { key: 'natural', title: '無升降記號 (C 大調 / a 小調)', subtitle: '純白鍵主調，容易上手讀譜' },
    { key: 'sharp', title: '升記號調 (♯)', subtitle: '明亮清澈的升記號調' },
    { key: 'flat', title: '降記號調 (♭)', subtitle: '柔和抒情的降記號調' },
  ],
  en: [
    { key: 'natural', title: 'Natural (C Major / A Minor)', subtitle: 'White-key home tonality for easy reading' },
    { key: 'sharp', title: 'Sharp Keys (♯)', subtitle: 'Bright sharp tonalities' },
    { key: 'flat', title: 'Flat Keys (♭)', subtitle: 'Warm flat tonalities' },
  ],
  ja: [
    { key: 'natural', title: '調号なし（ハ長調 / イ短調）', subtitle: '白鍵中心で譜読みしやすい調性' },
    { key: 'sharp', title: 'シャープ系 (♯)', subtitle: '明るく澄んだシャープの調' },
    { key: 'flat', title: 'フラット系 (♭)', subtitle: '柔らかく抒情的なフラットの調' },
  ],
  ko: [
    { key: 'natural', title: '조표 없음 (다장조 / 가단조)', subtitle: '흰 건반 중심의 읽기 쉬운 조성' },
    { key: 'sharp', title: '올림표 조 (♯)', subtitle: '맑고 밝은 올림표 조성' },
    { key: 'flat', title: '내림표 조 (♭)', subtitle: '따뜻하고 서정적인 내림표 조성' },
  ],
  fr: [
    { key: 'natural', title: 'Sans altérations (do majeur / la mineur)', subtitle: 'Tonalité naturelle sur touches blanches' },
    { key: 'sharp', title: 'Tonalités avec dièses (♯)', subtitle: 'Tonalités lumineuses à dièses' },
    { key: 'flat', title: 'Tonalités avec bémols (♭)', subtitle: 'Tonalités chaleureuses à bémols' },
  ],
  de: [
    { key: 'natural', title: 'Ohne Vorzeichen (C-Dur / a-Moll)', subtitle: 'Natürliche Tonart auf weißen Tasten' },
    { key: 'sharp', title: 'Kreuztonarten (♯)', subtitle: 'Strahlende Kreuztonarten' },
    { key: 'flat', title: 'Be-Tonarten (♭)', subtitle: 'Warme Be-Tonarten' },
  ],
  es: [
    { key: 'natural', title: 'Sin alteraciones (do mayor / la menor)', subtitle: 'Tonalidad natural en teclas blancas' },
    { key: 'sharp', title: 'Tonalidades con sostenidos (♯)', subtitle: 'Tonalidades luminosas con sostenidos' },
    { key: 'flat', title: 'Tonalidades con bemoles (♭)', subtitle: 'Tonalidades cálidas con bemoles' },
  ],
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

export const COLLATORS_BY_LANG: Readonly<Record<AppLanguage, Intl.Collator>> = {
  'zh-Hans': new Intl.Collator('zh-Hans', { numeric: true, sensitivity: 'base' }),
  'zh-Hant': new Intl.Collator('zh-Hant', { numeric: true, sensitivity: 'base' }),
  en: new Intl.Collator('en', { numeric: true, sensitivity: 'base' }),
  ja: new Intl.Collator('ja', { numeric: true, sensitivity: 'base' }),
  ko: new Intl.Collator('ko', { numeric: true, sensitivity: 'base' }),
  fr: new Intl.Collator('fr', { numeric: true, sensitivity: 'base' }),
  de: new Intl.Collator('de', { numeric: true, sensitivity: 'base' }),
  es: new Intl.Collator('es', { numeric: true, sensitivity: 'base' }),
};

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
        CATEGORY_TITLES['zh-Hans'][entry.category],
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
  localizedCatalog?: LocalizedCatalogBundle | null,
): (a: SongCatalogEntry, b: SongCatalogEntry) => number {
  const resolvedLang = resolveAppLanguage(lang);
  const titleCollator = COLLATORS_BY_LANG[resolvedLang];
  const isZh = isChineseLanguage(resolvedLang);
  const getTitle = (s: SongCatalogEntry) =>
    localizedCatalog?.[s.id]?.t || (isZh ? s.titleZh : s.titleEn || s.titleZh);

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
        const secsA = recA?.playedSeconds ?? 0;
        const secsB = recB?.playedSeconds ?? 0;
        const lastA = recA?.lastPlayedAt ?? 0;
        const lastB = recB?.lastPlayedAt ?? 0;
        const effPopDiff =
          basePopB + computePlayBoost(recB) - (basePopA + computePlayBoost(recA));
        return (
          effPopDiff ||
          countB - countA ||
          secsB - secsA ||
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
  localizedCatalog?: LocalizedCatalogBundle | null,
): PianoOrderingResult {
  const resolvedMeta = metaMap ?? buildPianoCatalogMetaMap(entries);
  const resolvedLang = resolveAppLanguage(lang);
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
    const baseHaystack = resolvedMeta.get(entry.id)?.haystack ?? '';
    if (queryVariants.some((v) => baseHaystack.includes(v))) return true;
    const loc = localizedCatalog?.[entry.id];
    const localizedKey = formatKeySignatureShort(entry.keySignature, resolvedLang);
    const extraHaystack = normalizeSearchText(
      [
        localizedKey,
        loc?.t ?? '',
        loc?.c ?? '',
        loc?.o ?? '',
        loc?.d ?? '',
        ...(loc?.f ?? []),
        loc?.g ?? '',
      ].join(' '),
    );
    return queryVariants.some((v) => extraHaystack.includes(v));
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

  const compareSongs = createPianoComparator(
    resolvedMeta,
    sortBy,
    playCounts,
    lang,
    localizedCatalog,
  );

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
      title: CATEGORY_TITLES[resolvedLang][cat],
      subtitle: CATEGORY_SUBTITLES[resolvedLang][cat],
      items: filteredSongs.filter((s) => s.category === cat).sort(compareSongs),
    })).filter((sec) => sec.items.length > 0);
  } else if (groupBy === 'difficulty') {
    sections = ALL_DIFFICULTY_GRADES.map((grade) => ({
      key: `diff-${grade}`,
      title: formatGradeLabel(grade, resolvedLang, 'full'),
      subtitle: getGradeDescription(grade, resolvedLang),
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
    const collator = COLLATORS_BY_LANG[resolvedLang];
    sections = [...groups.entries()]
      .map(([artist, items]) => {
        const sortedItems = items.sort(compareSongs);
        const maxPop = Math.max(
          ...sortedItems.map((it) => resolvedMeta.get(it.id)?.popularity ?? 0),
        );
        const locTitle =
          sortedItems.map((it) => localizedCatalog?.[it.id]?.c).find(Boolean) ??
          artist;
        const firstComposer = sortedItems[0]?.composer;
        return {
          key: `artist-${artist}`,
          title: locTitle,
          subtitle:
            !localizedCatalog && firstComposer !== artist
              ? firstComposer
              : undefined,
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
    const keyGroups = KEY_GROUP_LABELS[resolvedLang];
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
  localizedCatalog?: LocalizedCatalogBundle | null,
): T[] {
  const resolvedLang = resolveAppLanguage(lang);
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
      const loc = localizedCatalog?.[entry.id];
      const localizedKey = formatKeySignatureShort(entry.keySignature, resolvedLang);
      const hay = normalizeSearchText(
        [
          entry.titleZh,
          entry.titleEn,
          entry.composer,
          entry.description,
          entry.techniqueFocus.join(' '),
          entry.keySignature.labelZh,
          entry.keySignature.labelEn,
          localizedKey,
          grooveStyle,
          loc?.t ?? '',
          loc?.c ?? '',
          loc?.o ?? '',
          loc?.d ?? '',
          ...(loc?.f ?? []),
          loc?.g ?? '',
        ].join(' '),
      );
      if (!variants.some((v) => hay.includes(v))) return false;
    }
    return true;
  });

  return sortCatalogSongs(filtered, sortBy, playCounts, resolvedLang, localizedCatalog);
}

export function sortCatalogSongs<T extends {
  id: string; titleZh: string; titleEn: string; bpm: number; totalBeats: number;
  difficulty: number; popularityScore?: number;
}>(
  filtered: readonly T[],
  sortBy: SortByMode,
  playCounts: PlayCountsMap | undefined,
  resolvedLang: AppLanguage,
  localizedCatalog?: LocalizedCatalogBundle | null,
): T[] {
  const collator = COLLATORS_BY_LANG[resolvedLang];
  const isZh = isChineseLanguage(resolvedLang);
  const getTitle = (s: T) =>
    localizedCatalog?.[s.id]?.t || (isZh ? s.titleZh : s.titleEn || s.titleZh);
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
      return collator.compare(getTitle(a), getTitle(b));
    }
    const recA = playCounts?.[a.id];
    const recB = playCounts?.[b.id];
    const countA = recA?.count ?? 0;
    const countB = recB?.count ?? 0;
    const secsA = recA?.playedSeconds ?? 0;
    const secsB = recB?.playedSeconds ?? 0;
    const lastA = recA?.lastPlayedAt ?? 0;
    const lastB = recB?.lastPlayedAt ?? 0;
    const effPopDiff =
      (b.popularityScore ?? 50) +
      computePlayBoost(recB) -
      ((a.popularityScore ?? 50) + computePlayBoost(recA));
    return (
      effPopDiff ||
      countB - countA ||
      secsB - secsA ||
      lastB - lastA ||
      a.difficulty - b.difficulty ||
      collator.compare(getTitle(a), getTitle(b))
    );
  });
}
