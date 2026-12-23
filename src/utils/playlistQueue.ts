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

const INSTRUMENT_LABELS: Readonly<Record<OrderingLang, Readonly<Record<InstrumentMode, string>>>> = {
  zh: {
    piano: '钢琴',
    violin: '小提琴',
    guitar: '吉他',
    drums: '架子鼓',
  },
  en: {
    piano: 'Piano',
    violin: 'Violin',
    guitar: 'Guitar',
    drums: 'Drums',
  },
};

const CATEGORY_LABELS: Readonly<Record<OrderingLang, Readonly<Record<CategoryFilter, string>>>> = {
  zh: {
    all: '全部曲库',
    beginner: '启蒙音乐',
    etude: '练习曲',
    classical: '古典音乐',
    modern: '现代钢琴',
    ost: '影视原声',
    pop: '流行音乐',
  },
  en: {
    all: 'All Songs',
    beginner: 'Beginner',
    etude: 'Etudes',
    classical: 'Classical',
    modern: 'Modern',
    ost: 'Film & OST',
    pop: 'Pop',
  },
};

const DIFFICULTY_TIER_LABELS: Readonly<Record<OrderingLang, Readonly<Record<string, string>>>> = {
  zh: {
    beginner: '启蒙',
    intermediate: '初中级',
    advanced: '中高级',
    virtuoso: '演奏级',
  },
  en: {
    beginner: 'Beginner Tier',
    intermediate: 'Intermediate Tier',
    advanced: 'Advanced Tier',
    virtuoso: 'Virtuoso Tier',
  },
};

const KEY_FILTER_LABELS: Readonly<Record<OrderingLang, Readonly<Record<Exclude<KeyFilter, 'all'>, string>>>> = {
  zh: {
    natural: 'C / a 调',
    sharp: '升号调',
    flat: '降号调',
  },
  en: {
    natural: 'C / A Minor',
    sharp: 'Sharp Keys',
    flat: 'Flat Keys',
  },
};

const SORT_LABELS: Readonly<Record<OrderingLang, Readonly<Record<Exclude<SortByMode, 'popular'>, string>>>> = {
  zh: {
    'difficulty-asc': '难度从易到难',
    'difficulty-desc': '难度从难到易',
    'duration-asc': '时长从短到长',
    'duration-desc': '时长从长到短',
    'bpm-desc': '速度从快到慢',
    title: '曲名排序',
  },
  en: {
    'difficulty-asc': 'Difficulty Asc',
    'difficulty-desc': 'Difficulty Desc',
    'duration-asc': 'Duration Asc',
    'duration-desc': 'Duration Desc',
    'bpm-desc': 'Tempo Desc',
    title: 'Title A-Z',
  },
};

const GROUP_LABELS: Readonly<Record<OrderingLang, Readonly<Record<Exclude<GroupByMode, 'none'>, string>>>> = {
  zh: {
    category: '按类型分区',
    difficulty: '按难度分区',
    key: '按调号分区',
    artist: '按作者分区',
  },
  en: {
    category: 'Grouped by Category',
    difficulty: 'Grouped by Difficulty',
    key: 'Grouped by Key',
    artist: 'Grouped by Artist',
  },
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
  if (source.isImportedList) {
    return lang === 'en' ? 'Imported MIDI' : '本地导入 MIDI';
  }

  const parts: string[] = [];
  if (source.instrument !== 'piano') {
    parts.push(INSTRUMENT_LABELS[lang][source.instrument]);
  }

  if (source.isCrossCategoryFallback) {
    parts.push(lang === 'en' ? 'All Songs (Search Fallback)' : '全部曲库（跨分类搜索）');
  } else {
    parts.push(CATEGORY_LABELS[lang][source.category]);
  }

  if (source.artist && source.artist !== 'all') {
    if (lang === 'zh' || !CJK_RE.test(source.artist)) {
      parts.push(source.artist);
    }
  }

  if (source.difficulty !== 'all') {
    if (typeof source.difficulty === 'number') {
      parts.push(formatGradeLabel(source.difficulty, lang, 'short'));
    } else {
      parts.push(DIFFICULTY_TIER_LABELS[lang][source.difficulty] ?? source.difficulty);
    }
  }

  if (source.keyFilter !== 'all') {
    parts.push(KEY_FILTER_LABELS[lang][source.keyFilter]);
  }

  const trimmedQuery = source.searchQuery.trim();
  if (trimmedQuery && (lang === 'zh' || !CJK_RE.test(trimmedQuery))) {
    parts.push(lang === 'en' ? `Search "${trimmedQuery}"` : `搜索“${trimmedQuery}”`);
  }

  if (source.groupBy !== 'none') {
    parts.push(GROUP_LABELS[lang][source.groupBy]);
  }

  if (source.sortBy !== 'popular') {
    parts.push(SORT_LABELS[lang][source.sortBy]);
  }

  return parts.join(' · ');
}
