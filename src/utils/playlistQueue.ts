import type { DifficultyGrade, SongCatalogEntry, SongCategory } from '../types/piano';
import type { ViolinSongCatalogEntry } from '../types/violin';
import type { GuitarSongCatalogEntry } from '../types/guitar';
import type { DrumSongCatalogEntry } from '../types/drums';
import type { ImportedMidiRecord } from './midiImport';
import type {
  CategoryFilter,
  DifficultyFilter,
  GroupByMode,
  InstrumentMode,
  KeyFilter,
  OrderingLang,
  SortByMode,
} from './catalogOrdering';
import { formatGradeLabel } from './difficulty';
import {
  isChineseLanguage,
  resolveAppLanguage,
  type AppLanguage,
} from '../i18n/config';

export type PlayOrderMode = 'list-loop' | 'single-loop' | 'shuffle';

export const DEFAULT_PLAY_ORDER_MODE: PlayOrderMode = 'list-loop';
export const PLAY_ORDER_MODE_STORAGE_KEY = 'pianovis.playOrderMode.v1';

export interface PlaylistItem {
  id: string;
  slug: string;
  instrument: InstrumentMode;
  titleZh: string;
  titleEn: string;
  composer: string;
  category: SongCategory;
  difficulty: DifficultyGrade;
  bpm: number;
  totalBeats: number;
  scoreUrl?: string;
  isImported?: boolean;
}

export interface PlaylistSourceInfo {
  kind?: 'favorites' | 'composer';
  instrument: InstrumentMode;
  category: CategoryFilter;
  artist: string;
  difficulty: DifficultyFilter;
  keyFilter: KeyFilter;
  sortBy: SortByMode;
  groupBy: GroupByMode;
  searchQuery: string;
  isCrossCategoryFallback?: boolean;
  isImportedList?: boolean;
}

export interface PlaylistState {
  baseItems: PlaylistItem[];
  orderedItems: PlaylistItem[];
  currentIndex: number;
  mode: PlayOrderMode;
  source: PlaylistSourceInfo;
}

export interface PlaylistStepResult {
  action: 'switch' | 'replay' | 'none';
  nextState: PlaylistState;
  targetItem: PlaylistItem | null;
}

export interface VisualizerPlaylistControls {
  state: PlaylistState;
  currentTrack: PlaylistItem | null;
  nextTrack: PlaylistItem | null;
  prevTrack: PlaylistItem | null;
  canStep: boolean;
  onPrev: () => void;
  onNext: () => void;
  onSongEnded: () => void;
  onSelectIndex: (index: number) => void;
  composerSongs?: readonly PlaylistItem[];
  onSelectComposerSong?: (item: PlaylistItem) => void;
  onCycleMode: () => void;
  onSetMode: (mode: PlayOrderMode) => void;
  onReshuffle: () => void;
}

type AnyCatalogEntry =
  | SongCatalogEntry
  | ViolinSongCatalogEntry
  | GuitarSongCatalogEntry
  | DrumSongCatalogEntry;

const VALID_MODES = new Set<PlayOrderMode>(['list-loop', 'single-loop', 'shuffle']);
const CJK_RE = /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/;

const INSTRUMENT_LABELS: Readonly<Record<AppLanguage, Readonly<Record<InstrumentMode, string>>>> = {
  'zh-Hans': { piano: '钢琴', violin: '小提琴', guitar: '吉他', drums: '架子鼓' },
  'zh-Hant': { piano: '鋼琴', violin: '小提琴', guitar: '吉他', drums: '架子鼓' },
  en: { piano: 'Piano', violin: 'Violin', guitar: 'Guitar', drums: 'Drums' },
  ja: { piano: 'ピアノ', violin: 'ヴァイオリン', guitar: 'ギター', drums: 'ドラム' },
  ko: { piano: '피아노', violin: '바이올린', guitar: '기타', drums: '드럼' },
  fr: { piano: 'Piano', violin: 'Violon', guitar: 'Guitare', drums: 'Batterie' },
  de: { piano: 'Klavier', violin: 'Violine', guitar: 'Gitarre', drums: 'Schlagzeug' },
  es: { piano: 'Piano', violin: 'Violín', guitar: 'Guitarra', drums: 'Batería' },
};

const CATEGORY_LABELS: Readonly<Record<AppLanguage, Readonly<Record<CategoryFilter, string>>>> = {
  'zh-Hans': { all: '全部曲库', beginner: '启蒙音乐', etude: '练习曲', classical: '古典音乐', modern: '现代钢琴', ost: '影视原声', pop: '流行音乐' },
  'zh-Hant': { all: '全部曲庫', beginner: '啟蒙音樂', etude: '練習曲', classical: '古典音樂', modern: '現代鋼琴', ost: '影視原聲', pop: '流行音樂' },
  en: { all: 'All Songs', beginner: 'Beginner', etude: 'Etudes', classical: 'Classical', modern: 'Modern', ost: 'Film & OST', pop: 'Pop' },
  ja: { all: 'すべての曲', beginner: '入門', etude: '練習曲', classical: 'クラシック', modern: '現代ピアノ', ost: '映画・OST', pop: 'ポップス' },
  ko: { all: '전체 곡', beginner: '입문', etude: '연습곡', classical: '클래식', modern: '현대 피아노', ost: '영화·OST', pop: '팝' },
  fr: { all: 'Tous les morceaux', beginner: 'Débutant', etude: 'Études', classical: 'Classique', modern: 'Moderne', ost: 'Bandes originales', pop: 'Pop' },
  de: { all: 'Alle Stücke', beginner: 'Anfänger', etude: 'Etüden', classical: 'Klassik', modern: 'Modern', ost: 'Film & OST', pop: 'Pop' },
  es: { all: 'Todas las piezas', beginner: 'Inicial', etude: 'Estudios', classical: 'Clásica', modern: 'Moderno', ost: 'Bandas sonoras', pop: 'Pop' },
};

const DIFFICULTY_TIER_LABELS: Readonly<Record<AppLanguage, Readonly<Record<string, string>>>> = {
  'zh-Hans': { beginner: '启蒙', intermediate: '初中级', advanced: '中高级', virtuoso: '演奏级' },
  'zh-Hant': { beginner: '啟蒙', intermediate: '初中級', advanced: '中高級', virtuoso: '演奏級' },
  en: { beginner: 'Beginner Tier', intermediate: 'Intermediate Tier', advanced: 'Advanced Tier', virtuoso: 'Virtuoso Tier' },
  ja: { beginner: '入門', intermediate: '初中級', advanced: '中上級', virtuoso: '演奏会級' },
  ko: { beginner: '입문', intermediate: '초중급', advanced: '중고급', virtuoso: '연주회급' },
  fr: { beginner: 'Débutant', intermediate: 'Intermédiaire', advanced: 'Avancé', virtuoso: 'Virtuose' },
  de: { beginner: 'Anfänger', intermediate: 'Mittelstufe', advanced: 'Fortgeschritten', virtuoso: 'Virtuos' },
  es: { beginner: 'Inicial', intermediate: 'Intermedio', advanced: 'Avanzado', virtuoso: 'Virtuoso' },
};

const KEY_FILTER_LABELS: Readonly<Record<AppLanguage, Readonly<Record<Exclude<KeyFilter, 'all'>, string>>>> = {
  'zh-Hans': { natural: 'C / a 调', sharp: '升号调', flat: '降号调' },
  'zh-Hant': { natural: 'C / a 調', sharp: '升記號調', flat: '降記號調' },
  en: { natural: 'C / A Minor', sharp: 'Sharp Keys', flat: 'Flat Keys' },
  ja: { natural: 'ハ長調 / イ短調', sharp: 'シャープ系', flat: 'フラット系' },
  ko: { natural: '다장조 / 가단조', sharp: '올림표 조', flat: '내림표 조' },
  fr: { natural: 'do / la mineur', sharp: 'Dièses', flat: 'Bémols' },
  de: { natural: 'C-Dur / a-Moll', sharp: 'Kreuztonarten', flat: 'Be-Tonarten' },
  es: { natural: 'do / la menor', sharp: 'Sostenidos', flat: 'Bemoles' },
};

const SORT_LABELS: Readonly<Record<AppLanguage, Readonly<Record<Exclude<SortByMode, 'popular'>, string>>>> = {
  'zh-Hans': { 'difficulty-asc': '难度从易到难', 'difficulty-desc': '难度从难到易', 'duration-asc': '时长从短到长', 'duration-desc': '时长从长到短', 'bpm-desc': '速度从快到慢', title: '曲名排序' },
  'zh-Hant': { 'difficulty-asc': '難度由易到難', 'difficulty-desc': '難度由難到易', 'duration-asc': '時長由短到長', 'duration-desc': '時長由長到短', 'bpm-desc': '速度由快到慢', title: '曲名排序' },
  en: { 'difficulty-asc': 'Difficulty Asc', 'difficulty-desc': 'Difficulty Desc', 'duration-asc': 'Duration Asc', 'duration-desc': 'Duration Desc', 'bpm-desc': 'Tempo Desc', title: 'Title A-Z' },
  ja: { 'difficulty-asc': '難易度 易→難', 'difficulty-desc': '難易度 難→易', 'duration-asc': '長さ 短→長', 'duration-desc': '長さ 長→短', 'bpm-desc': 'テンポ 速→遅', title: '曲名順' },
  ko: { 'difficulty-asc': '난이도 쉬움→어려움', 'difficulty-desc': '난이도 어려움→쉬움', 'duration-asc': '길이 짧음→긺', 'duration-desc': '길이 긺→짧음', 'bpm-desc': '템포 빠름→느림', title: '제목순' },
  fr: { 'difficulty-asc': 'Difficulté croissante', 'difficulty-desc': 'Difficulté décroissante', 'duration-asc': 'Durée croissante', 'duration-desc': 'Durée décroissante', 'bpm-desc': 'Tempo décroissant', title: 'Titre A-Z' },
  de: { 'difficulty-asc': 'Schwierigkeit aufsteigend', 'difficulty-desc': 'Schwierigkeit absteigend', 'duration-asc': 'Dauer aufsteigend', 'duration-desc': 'Dauer absteigend', 'bpm-desc': 'Tempo absteigend', title: 'Titel A-Z' },
  es: { 'difficulty-asc': 'Dificultad asc.', 'difficulty-desc': 'Dificultad desc.', 'duration-asc': 'Duración asc.', 'duration-desc': 'Duración desc.', 'bpm-desc': 'Tempo desc.', title: 'Título A-Z' },
};

const GROUP_LABELS: Readonly<Record<AppLanguage, Readonly<Record<Exclude<GroupByMode, 'none'>, string>>>> = {
  'zh-Hans': { category: '按类型分区', difficulty: '按难度分区', key: '按调号分区', artist: '按作者分区' },
  'zh-Hant': { category: '按類型分區', difficulty: '按難度分區', key: '按調號分區', artist: '按作者分區' },
  en: { category: 'Grouped by Category', difficulty: 'Grouped by Difficulty', key: 'Grouped by Key', artist: 'Grouped by Artist' },
  ja: { category: 'ジャンル別', difficulty: '難易度別', key: '調号別', artist: '作曲家別' },
  ko: { category: '분류별', difficulty: '난이도별', key: '조표별', artist: '작곡가별' },
  fr: { category: 'Par catégorie', difficulty: 'Par difficulté', key: 'Par tonalité', artist: 'Par artiste' },
  de: { category: 'Nach Kategorie', difficulty: 'Nach Schwierigkeit', key: 'Nach Tonart', artist: 'Nach Künstler' },
  es: { category: 'Por categoría', difficulty: 'Por dificultad', key: 'Por tonalidad', artist: 'Por artista' },
};

const SOURCE_EXTRA_LABELS: Readonly<
  Record<
    AppLanguage,
    { favorites: string; imported: string; fallback: string; search: (q: string) => string }
  >
> = {
  'zh-Hans': { favorites: '我喜爱的音乐', imported: '本地导入 MIDI', fallback: '全部曲库（跨分类搜索）', search: (q) => `搜索“${q}”` },
  'zh-Hant': { favorites: '我喜愛的音樂', imported: '本機匯入 MIDI', fallback: '全部曲庫（跨分類搜尋）', search: (q) => `搜尋「${q}」` },
  en: { favorites: 'My favorites', imported: 'Imported MIDI', fallback: 'All Songs (Search Fallback)', search: (q) => `Search "${q}"` },
  ja: { favorites: 'お気に入り', imported: 'インポート MIDI', fallback: 'すべての曲（横断検索）', search: (q) => `検索「${q}」` },
  ko: { favorites: '좋아하는 음악', imported: '가져온 MIDI', fallback: '전체 곡(통합 검색)', search: (q) => `검색 "${q}"` },
  fr: { favorites: 'Mes favoris', imported: 'MIDI importé', fallback: 'Tous les morceaux (recherche globale)', search: (q) => `Recherche « ${q} »` },
  de: { favorites: 'Meine Favoriten', imported: 'Importiertes MIDI', fallback: 'Alle Stücke (Suche)', search: (q) => `Suche „${q}“` },
  es: { favorites: 'Mis favoritos', imported: 'MIDI importado', fallback: 'Todas las piezas (búsqueda global)', search: (q) => `Buscar «${q}»` },
};

export function loadPlayOrderMode(): PlayOrderMode {
  if (typeof window === 'undefined') return DEFAULT_PLAY_ORDER_MODE;
  try {
    const raw = window.localStorage.getItem(PLAY_ORDER_MODE_STORAGE_KEY);
    if (raw && VALID_MODES.has(raw as PlayOrderMode)) {
      return raw as PlayOrderMode;
    }
  } catch {
    // Ignore storage access failures in private or restricted environments
  }
  return DEFAULT_PLAY_ORDER_MODE;
}

export function savePlayOrderMode(mode: PlayOrderMode): void {
  if (typeof window === 'undefined') return;
  if (!VALID_MODES.has(mode)) return;
  try {
    window.localStorage.setItem(PLAY_ORDER_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function cyclePlayOrderMode(mode: PlayOrderMode): PlayOrderMode {
  switch (mode) {
    case 'list-loop':
      return 'single-loop';
    case 'single-loop':
      return 'shuffle';
    case 'shuffle':
    default:
      return 'list-loop';
  }
}

export function catalogEntryToPlaylistItem(
  entry: AnyCatalogEntry,
  instrument: InstrumentMode,
): PlaylistItem {
  return {
    id: entry.id,
    slug: entry.slug || entry.id,
    instrument,
    titleZh: entry.titleZh,
    titleEn: entry.titleEn,
    composer: entry.composer,
    category: entry.category,
    difficulty: entry.difficulty,
    bpm: entry.bpm,
    totalBeats: entry.totalBeats,
    scoreUrl: entry.scoreUrl,
    isImported: false,
  };
}

export function importedRecordToPlaylistItem(record: ImportedMidiRecord): PlaylistItem {
  const entry = record.entry;
  return {
    id: record.id,
    slug: entry.slug || record.id,
    instrument: 'piano',
    titleZh: entry.titleZh,
    titleEn: entry.titleEn,
    composer: entry.composer,
    category: entry.category,
    difficulty: entry.difficulty,
    bpm: entry.bpm,
    totalBeats: entry.totalBeats,
    scoreUrl: entry.scoreUrl,
    isImported: true,
  };
}

/**
 * Fisher-Yates shuffle pinning `anchorId` (if present) at index 0.
 */
export function buildShuffledQueue(
  baseItems: readonly PlaylistItem[],
  anchorId: string | null | undefined,
  rng: () => number = Math.random,
): PlaylistItem[] {
  if (baseItems.length <= 1) {
    return baseItems.slice();
  }

  let anchorItem: PlaylistItem | null = null;
  const rest: PlaylistItem[] = [];
  for (let i = 0; i < baseItems.length; i++) {
    const item = baseItems[i];
    if (!anchorItem && anchorId != null && item.id === anchorId) {
      anchorItem = item;
    } else {
      rest.push(item);
    }
  }

  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = rest[i];
    rest[i] = rest[j];
    rest[j] = tmp;
  }

  return anchorItem ? [anchorItem, ...rest] : rest;
}

export function createPlaylistState(
  baseItems: readonly PlaylistItem[],
  currentId: string | null | undefined,
  mode: PlayOrderMode,
  source: PlaylistSourceInfo,
  rng: () => number = Math.random,
): PlaylistState {
  const baseCopy = baseItems.slice();
  if (baseCopy.length === 0) {
    return {
      baseItems: [],
      orderedItems: [],
      currentIndex: -1,
      mode,
      source,
    };
  }

  if (mode === 'shuffle') {
    const anchorId =
      currentId != null && baseCopy.some((item) => item.id === currentId)
        ? currentId
        : baseCopy[0].id;
    return {
      baseItems: baseCopy,
      orderedItems: buildShuffledQueue(baseCopy, anchorId, rng),
      currentIndex: 0,
      mode,
      source,
    };
  }

  const foundIndex = currentId != null ? baseCopy.findIndex((item) => item.id === currentId) : -1;
  return {
    baseItems: baseCopy,
    orderedItems: baseCopy.slice(),
    currentIndex: foundIndex >= 0 ? foundIndex : 0,
    mode,
    source,
  };
}

export function setPlaylistMode(
  state: PlaylistState,
  nextMode: PlayOrderMode,
  rng: () => number = Math.random,
): PlaylistState {
  if (state.baseItems.length === 0) {
    return {
      ...state,
      orderedItems: [],
      currentIndex: -1,
      mode: nextMode,
    };
  }

  const currentItem = getCurrentTrack(state);
  const currentId = currentItem?.id ?? state.baseItems[0].id;

  if (nextMode === 'shuffle') {
    if (state.mode === 'shuffle') {
      return state;
    }
    return {
      ...state,
      orderedItems: buildShuffledQueue(state.baseItems, currentId, rng),
      currentIndex: 0,
      mode: 'shuffle',
    };
  }

  const naturalOrder = state.baseItems.slice();
  const naturalIdx = naturalOrder.findIndex((item) => item.id === currentId);
  return {
    ...state,
    orderedItems: naturalOrder,
    currentIndex: naturalIdx >= 0 ? naturalIdx : 0,
    mode: nextMode,
  };
}

export function reshufflePlaylist(
  state: PlaylistState,
  rng: () => number = Math.random,
): PlaylistState {
  if (state.baseItems.length === 0) {
    return state;
  }
  const currentItem = getCurrentTrack(state);
  const anchorId = currentItem?.id ?? state.baseItems[0].id;
  return {
    ...state,
    orderedItems: buildShuffledQueue(state.baseItems, anchorId, rng),
    currentIndex: 0,
    mode: 'shuffle',
  };
}

export function getCurrentTrack(state: PlaylistState): PlaylistItem | null {
  if (state.currentIndex < 0 || state.currentIndex >= state.orderedItems.length) {
    return null;
  }
  return state.orderedItems[state.currentIndex] ?? null;
}

export function getNextTrackIndex(
  state: PlaylistState,
  opts?: { manual?: boolean },
): number {
  const len = state.orderedItems.length;
  if (len === 0) return -1;
  const safeIdx = state.currentIndex >= 0 && state.currentIndex < len ? state.currentIndex : 0;
  if (len === 1) return 0;
  if (state.mode === 'single-loop' && !opts?.manual) {
    return safeIdx;
  }
  return (safeIdx + 1) % len;
}

export function getNextTrack(
  state: PlaylistState,
  opts?: { manual?: boolean },
): PlaylistItem | null {
  const idx = getNextTrackIndex(state, opts);
  return idx >= 0 ? state.orderedItems[idx] ?? null : null;
}

export function getPrevTrack(state: PlaylistState): PlaylistItem | null {
  const len = state.orderedItems.length;
  if (len === 0) return null;
  if (len === 1) return state.orderedItems[0] ?? null;
  const safeIdx = state.currentIndex >= 0 && state.currentIndex < len ? state.currentIndex : 0;
  const prevIdx = (safeIdx - 1 + len) % len;
  return state.orderedItems[prevIdx] ?? null;
}

export function stepPlaylistNext(
  state: PlaylistState,
  opts?: { manual?: boolean },
): PlaylistStepResult {
  const len = state.orderedItems.length;
  if (len === 0) {
    return { action: 'none', nextState: state, targetItem: null };
  }
  if (len === 1) {
    const only = state.orderedItems[0];
    return {
      action: 'replay',
      nextState: state.currentIndex === 0 ? state : { ...state, currentIndex: 0 },
      targetItem: only,
    };
  }
  const safeIdx = state.currentIndex >= 0 && state.currentIndex < len ? state.currentIndex : 0;
  if (state.mode === 'single-loop' && !opts?.manual) {
    return {
      action: 'replay',
      nextState: state.currentIndex === safeIdx ? state : { ...state, currentIndex: safeIdx },
      targetItem: state.orderedItems[safeIdx],
    };
  }
  const nextIdx = (safeIdx + 1) % len;
  return {
    action: 'switch',
    nextState: { ...state, currentIndex: nextIdx },
    targetItem: state.orderedItems[nextIdx],
  };
}

export function stepPlaylistPrev(state: PlaylistState): PlaylistStepResult {
  const len = state.orderedItems.length;
  if (len === 0) {
    return { action: 'none', nextState: state, targetItem: null };
  }
  if (len === 1) {
    const only = state.orderedItems[0];
    return {
      action: 'replay',
      nextState: state.currentIndex === 0 ? state : { ...state, currentIndex: 0 },
      targetItem: only,
    };
  }
  const safeIdx = state.currentIndex >= 0 && state.currentIndex < len ? state.currentIndex : 0;
  const prevIdx = (safeIdx - 1 + len) % len;
  return {
    action: 'switch',
    nextState: { ...state, currentIndex: prevIdx },
    targetItem: state.orderedItems[prevIdx],
  };
}

export function jumpToPlaylistIndex(
  state: PlaylistState,
  index: number,
): PlaylistStepResult {
  const len = state.orderedItems.length;
  if (len === 0 || !Number.isInteger(index) || index < 0 || index >= len) {
    return { action: 'none', nextState: state, targetItem: null };
  }
  const targetItem = state.orderedItems[index];
  if (index === state.currentIndex) {
    return { action: 'replay', nextState: state, targetItem };
  }
  return {
    action: 'switch',
    nextState: { ...state, currentIndex: index },
    targetItem,
  };
}

export function formatPlaylistSourceLabel(
  source: PlaylistSourceInfo,
  lang: OrderingLang,
): string {
  const resolved = resolveAppLanguage(lang);
  const isZh = isChineseLanguage(resolved);
  const extra = SOURCE_EXTRA_LABELS[resolved];
  if (source.isImportedList) {
    return extra.imported;
  }

  const parts: string[] = [];
  if (source.instrument !== 'piano') {
    parts.push(INSTRUMENT_LABELS[resolved][source.instrument]);
  }

  if (source.kind === 'favorites') {
    parts.push(extra.favorites);
  } else if (source.kind === 'composer' && source.artist && source.artist !== 'all') {
    parts.push(source.artist);
  } else if (source.isCrossCategoryFallback) {
    parts.push(extra.fallback);
  } else {
    parts.push(CATEGORY_LABELS[resolved][source.category]);
  }

  if (source.kind !== 'composer' && source.artist && source.artist !== 'all') {
    if (isZh || !CJK_RE.test(source.artist)) {
      parts.push(source.artist);
    }
  }

  if (source.difficulty !== 'all') {
    if (typeof source.difficulty === 'number') {
      parts.push(formatGradeLabel(source.difficulty, resolved, 'short'));
    } else {
      parts.push(DIFFICULTY_TIER_LABELS[resolved][source.difficulty] ?? source.difficulty);
    }
  }

  if (source.keyFilter !== 'all') {
    parts.push(KEY_FILTER_LABELS[resolved][source.keyFilter]);
  }

  const trimmedQuery = source.searchQuery.trim();
  if (trimmedQuery && (isZh || !CJK_RE.test(trimmedQuery))) {
    parts.push(extra.search(trimmedQuery));
  }

  if (source.groupBy !== 'none') {
    parts.push(GROUP_LABELS[resolved][source.groupBy]);
  }

  if (source.sortBy !== 'popular') {
    parts.push(SORT_LABELS[resolved][source.sortBy]);
  }

  return parts.join(' · ');
}
