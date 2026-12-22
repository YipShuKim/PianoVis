import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Hand,
  Loader2,
  Moon,
  Music,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import {
  DifficultyGrade,
  DifficultyTier,
  SongCatalogEntry,
  SongCategory,
} from '../types/piano';
import type { ViolinCategory, ViolinSongCatalogEntry } from '../types/violin';
import { VIOLIN_CATALOG } from '../data/violin/violinCatalog';
import {
  ALL_DIFFICULTY_GRADES,
  DIFFICULTY_TIERS,
  formatGradeLabel,
  getDifficultyTier,
  getGradeDescription,
  matchesDifficultyTier,
} from '../utils/difficulty';
import { SONG_CATALOG, resolveSongDetails } from '../data/songCatalog';
import { getSongSlug } from '../data/songSlugs';
import { extractDisplayArtist, getSongPopularity } from '../data/songPopularity';
import { computeClickBoost, PlayCountsMap } from '../utils/playHistory';
import type { SongEnglishMeta } from '../data/songMetaEnTypes';
import {
  formatComposerForLang,
  useEnglishSongMeta,
} from '../data/songMetaEnLoader';
import {
  AppLanguage,
  CATEGORY_BADGES_BY_LANG,
  CATEGORY_LABELS_BY_LANG,
  VIOLIN_CATEGORY_BADGES_BY_LANG,
  VIOLIN_CATEGORY_LABELS_BY_LANG,
  getUiText,
  useAppPreferences,
} from '../i18n';
import {
  MUSIC_TERM_LABELS,
  formatKeySignatureBilingual,
  formatTempoMarkingBilingual,
  formatTime,
} from '../utils/musicTheory';
import { SongCoverPreview } from './SongCoverPreview';
import { prefetchPageScores, prefetchSingleScore } from '../utils/modulePreload';
import { APP_VERSION, getVersionTagUrl } from '../utils/appVersion';

export type CategoryFilter = 'all' | SongCategory;
export type GroupByMode = 'category' | 'difficulty' | 'key' | 'artist';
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
  groupBy: 'category',
  difficulty: 'all',
  keyFilter: 'all',
  sortBy: 'popular',
  artist: 'all',
  page: 1,
  searchQuery: '',
};

const PAGE_SIZE = 100;

export type InstrumentMode = 'piano' | 'violin';

export interface HomePageProps {
  instrument?: InstrumentMode;
  onSwitchInstrument?: (next: InstrumentMode) => void;
  filters?: HomeFilterState;
  onFiltersChange?: (next: HomeFilterState) => void;
  restoreScrollY?: number;
  onScrollChange?: (scrollY: number) => void;
  loadingSongId?: string | null;
  loadError?: string | null;
  playCounts?: PlayCountsMap;
  onSelectSong: (entry: SongCatalogEntry) => void;
  onSelectViolinSong?: (entry: ViolinSongCatalogEntry) => void;
}

const GITHUB_REPO_URL = 'https://github.com/ypwhs/PianoVis';

const GROUP_MODE_LABELS_BY_LANG: Record<AppLanguage, Record<GroupByMode, string>> = {
  zh: {
    category: '按类型分区',
    difficulty: '按难度分区',
    key: '按调号分区',
    artist: '按歌手/作曲家分区',
  },
  en: {
    category: 'By Category',
    difficulty: 'By Difficulty',
    key: 'By Key',
    artist: 'By Artist',
  },
};

const SORT_LABELS_BY_LANG: Record<AppLanguage, Record<SortByMode, string>> = {
  zh: {
    popular: '热度优先',
    'difficulty-asc': '难度从易到难',
    'difficulty-desc': '难度从难到易',
    'duration-asc': '时长从短到长',
    'duration-desc': '时长从长到短',
    'bpm-desc': '速度从快到慢',
    title: '曲名排序',
  },
  en: {
    popular: 'Popular First',
    'difficulty-asc': 'Difficulty: Easy → Hard',
    'difficulty-desc': 'Difficulty: Hard → Easy',
    'duration-asc': 'Duration: Short → Long',
    'duration-desc': 'Duration: Long → Short',
    'bpm-desc': 'Tempo: Fast → Slow',
    title: 'Title A–Z',
  },
};

const CATEGORY_SECTION_SUB_EN: Record<SongCategory, string> = {
  beginner: 'Simple melodies for learning keys and basic coordination',
  etude: 'Classic Beyer, Czerny, Burgmüller, Hanon & Clementi exercises',
  classical: 'Baroque, Classical, Romantic & Impressionist piano pieces',
  modern: 'Contemporary solo piano, new age & instrumental favorites',
  ost: 'Film, TV, anime & game soundtracks',
  pop: 'Curated Mandarin & international pop piano songs',
};

const CATEGORY_TABS: { value: CategoryFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'beginner', label: '启蒙音乐' },
  { value: 'etude', label: '练习曲' },
  { value: 'classical', label: '古典音乐' },
  { value: 'modern', label: '现代钢琴' },
  { value: 'ost', label: '影视原声' },
  { value: 'pop', label: '流行音乐' },
];

const GROUP_MODE_OPTIONS: { value: GroupByMode; label: string }[] = [
  { value: 'category', label: '按类型分区' },
  { value: 'difficulty', label: '按难度分区' },
  { value: 'key', label: '按调号分区' },
  { value: 'artist', label: '按歌手/作曲家分区' },
];

const SORT_OPTIONS: { value: SortByMode; label: string }[] = [
  { value: 'popular', label: '热度优先' },
  { value: 'difficulty-asc', label: '难度从易到难' },
  { value: 'difficulty-desc', label: '难度从难到易' },
  { value: 'duration-asc', label: '时长从短到长' },
  { value: 'duration-desc', label: '时长从长到短' },
  { value: 'bpm-desc', label: '速度从快到慢' },
  { value: 'title', label: '曲名排序' },
];

const TIER_COLOR_BY_ID: Readonly<Record<DifficultyTier, 'emerald' | 'sky' | 'amber' | 'rose'>> = {
  beginner: 'emerald',
  intermediate: 'sky',
  advanced: 'amber',
  virtuoso: 'rose',
};

const KEY_CHIPS: { value: KeyFilter; label: string }[] = [
  { value: 'all', label: '全部调号' },
  { value: 'natural', label: 'C / a' },
  { value: 'sharp', label: '升号调 (♯)' },
  { value: 'flat', label: '降号调 (♭)' },
];

const CATEGORY_SECTION_META: Record<SongCategory, { title: string; subtitle: string }> = {
  beginner: { title: '启蒙音乐', subtitle: '旋律简单好听，适合入门认键与双手配合' },
  etude: { title: '练习曲', subtitle: '拜厄、车尔尼、布格缪勒、哈农与克莱门蒂经典练习' },
  classical: { title: '古典音乐', subtitle: '巴洛克、古典、浪漫与印象派经典钢琴曲' },
  modern: { title: '现代钢琴', subtitle: '当代独奏钢琴、新世纪与轻音乐精选' },
  ost: { title: '影视原声', subtitle: '电影、剧集、动漫与游戏原声精选' },
  pop: { title: '流行音乐', subtitle: '精选华语与欧美流行钢琴曲' },
};

function getKeyGroup(sharps: number): 'natural' | 'sharp' | 'flat' {
  if (sharps === 0) return 'natural';
  return sharps > 0 ? 'sharp' : 'flat';
}

function getEstimatedSeconds(entry: SongCatalogEntry): number {
  return (entry.totalBeats / Math.max(1, entry.bpm)) * 60;
}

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

const CJK_RE = /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/;

function normalizeSearchText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s·.,，。()（）\-—_/:：'"!！?？]/g, '')
    .trim();
}

function buildSearchVariants(raw: string): string[] {
  const base = normalizeSearchText(raw);
  if (!base) return [];
  const toDigits = base.replace(/[零一二两三四五六七八九]/g, (ch) => ZH_TO_DIGIT[ch] ?? ch);
  const toZh = base.replace(/[0-9]/g, (ch) => DIGIT_TO_ZH[ch] ?? ch);
  return [...new Set([base, toDigits, toZh])];
}

interface CatalogDerivedMeta {
  artist: string;
  popularity: number;
  estSeconds: number;
  aliasLine: string;
  haystack: string;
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

const GitHubOctocatIcon: React.FC<{ size?: number }> = ({ size = 15 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M12 0.297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385 0.6 0.113 0.82-0.258 0.82-0.577 0-0.285-0.01-1.04-0.015-2.04-3.338 0.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-0.744 0.084-0.729 0.084-0.729 1.205 0.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495 0.998 0.108-0.776 0.417-1.305 0.76-1.605-2.665-0.3-5.466-1.332-5.466-5.93 0-1.31 0.465-2.38 1.235-3.22-0.135-0.303-0.54-1.523 0.105-3.176 0 0 1.005-0.322 3.3 1.23 0.96-0.267 1.98-0.399 3-0.405 1.02 0.006 2.04 0.138 3 0.405 2.28-1.552 3.285-1.23 3.285-1.23 0.645 1.653 0.24 2.873 0.12 3.176 0.765 0.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92 0.42 0.36 0.81 1.096 0.81 2.22 0 1.606-0.015 2.896-0.015 3.286 0 0.315 0.21 0.69 0.825 0.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
  </svg>
);

const titleCollatorZh = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' });
const titleCollatorEn = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

interface SongCardProps {
  entry: SongCatalogEntry;
  estSeconds: number;
  aliasLine: string;
  lang: AppLanguage;
  enMeta?: SongEnglishMeta;
  playCount: number;
  isLoading: boolean;
  disabled: boolean;
  onSelectSong: (entry: SongCatalogEntry) => void;
}

const SongCard: React.FC<SongCardProps> = React.memo(
  ({ entry, estSeconds, aliasLine, lang, enMeta, playCount, isLoading, disabled, onSelectSong }) => {
    const t = getUiText(lang);
    const keyLabel =
      lang === 'en' ? entry.keySignature.labelEn : formatKeySignatureBilingual(entry.keySignature);
    const tempoLabel =
      lang === 'en' ? entry.tempoMarking : formatTempoMarkingBilingual(entry.tempoMarking);
    const badgeLabel = CATEGORY_BADGES_BY_LANG[lang][entry.category];
    const diffLabel = formatGradeLabel(entry.difficulty, lang, 'short');
    const tierColor = TIER_COLOR_BY_ID[getDifficultyTier(entry.difficulty)];
    const primaryTitle = lang === 'en' ? entry.titleEn || entry.titleZh : entry.titleZh;
    const secondaryTitle = lang === 'en' ? '' : entry.titleEn;
    const displayComposer = formatComposerForLang(entry.composer, lang);
    const displayAliasLine =
      lang === 'en'
        ? enMeta?.catalogOpus && !CJK_RE.test(enMeta.catalogOpus)
          ? enMeta.catalogOpus
          : ''
        : aliasLine;
    const displayDesc =
      lang === 'en'
        ? enMeta?.description ?? (!CJK_RE.test(entry.description) ? entry.description : '')
        : entry.description;
    const displayFocus =
      lang === 'en'
        ? enMeta?.techniqueFocus ?? []
        : entry.techniqueFocus;

    return (
      <button
        type="button"
        className={`song-card ${isLoading ? 'is-loading' : ''}`}
        style={{ '--card-accent': entry.accentColor } as React.CSSProperties}
        disabled={disabled}
        onPointerEnter={() => {
          if (entry.scoreUrl) prefetchSingleScore(entry.scoreUrl);
        }}
        onFocus={() => {
          if (entry.scoreUrl) prefetchSingleScore(entry.scoreUrl);
        }}
        onClick={() => onSelectSong(entry)}
      >
        <div className="song-preview-wrap">
          <SongCoverPreview entry={entry} lang={lang} />
          <div className="song-card-top">
            <span className={`difficulty-badge tier-${tierColor}`}>
              <span className="tier-dot" aria-hidden="true" />
              {diffLabel}
            </span>
            <span className="duration-badge">{formatTime(estSeconds)}</span>
          </div>
        </div>

        <div className="song-title-row">
          <h4 className="song-title-zh">{primaryTitle}</h4>
          <span className={`cat-pill cat-${entry.category}`}>{badgeLabel}</span>
        </div>
        {secondaryTitle && <div className="song-title-en">{secondaryTitle}</div>}
        {displayAliasLine && (
          <div className="song-alias-line" title={displayAliasLine}>
            {displayAliasLine}
          </div>
        )}
        <div className="song-composer">{displayComposer}</div>

        <div className="song-meta-chips">
          <span className="meta-chip" title={keyLabel}>
            {keyLabel}
          </span>
          <span className="meta-chip" title={MUSIC_TERM_LABELS.timeSignature}>
            {entry.timeSignature.numerator}/{entry.timeSignature.denominator}
          </span>
          <span
            className="meta-chip"
            style={{ whiteSpace: 'normal', lineHeight: 1.25 }}
            title={`${entry.bpm} ${MUSIC_TERM_LABELS.bpm} · ${tempoLabel}`}
          >
            <Activity size={11} opacity={0.8} style={{ flexShrink: 0 }} />
            {entry.bpm} BPM · {tempoLabel}
          </span>
        </div>

        <p className="song-desc">{displayDesc}</p>

        <div className="song-focus-row">
          {displayFocus.map((tag) => (
            <span key={tag} className="focus-tag">
              {tag}
            </span>
          ))}
        </div>

        <div className="song-card-footer">
          <span className="song-note-count">
            {t.home.noteEvents(entry.noteCount)}
            {playCount > 0 && (
              <span
                className="song-play-count"
                title={
                  lang === 'en'
                    ? `Played ${playCount} ${playCount === 1 ? 'time' : 'times'} locally`
                    : `本地点击 ${playCount} 次`
                }
                style={{
                  marginLeft: 8,
                  paddingLeft: 8,
                  borderLeft: '1px solid var(--border-subtle)',
                  color: 'var(--gold-bright)',
                  fontVariantNumeric: 'tabular-nums',
                  whiteSpace: 'nowrap',
                }}
              >
                ▶ {playCount}
              </span>
            )}
          </span>
          <span className="play-cta">
            {isLoading ? (
              <>
                <Loader2 size={13} className="spin-icon" />
                {t.home.loading}
              </>
            ) : (
              <>
                <Play size={13} fill="currentColor" />
                {t.home.playCta}
              </>
            )}
          </span>
        </div>
      </button>
    );
  },
);

SongCard.displayName = 'SongCard';

type ViolinCategoryFilter = 'all' | ViolinCategory;

const VIOLIN_PAGE_SIZE = 48;

const VIOLIN_CATEGORY_TABS: readonly ViolinCategoryFilter[] = [
  'all',
  'beginner',
  'etude',
  'classical',
  'modern',
  'ost',
  'pop',
];

interface ViolinSongCardProps {
  entry: ViolinSongCatalogEntry;
  lang: AppLanguage;
  playCount: number;
  isLoading: boolean;
  onSelect: (entry: ViolinSongCatalogEntry) => void;
}

const ViolinSongCard: React.FC<ViolinSongCardProps> = React.memo(
  ({ entry, lang, playCount, isLoading, onSelect }) => {
    const t = getUiText(lang);
    const estSeconds = (entry.totalBeats / Math.max(1, entry.bpm)) * 60;
    const keyLabel =
      lang === 'en'
        ? entry.keySignature.labelEn
        : formatKeySignatureBilingual(entry.keySignature);
    const tempoLabel =
      lang === 'en'
        ? entry.tempoMarking
        : formatTempoMarkingBilingual(entry.tempoMarking);
    const badgeLabel = VIOLIN_CATEGORY_BADGES_BY_LANG[lang][entry.category];
    const diffLabel = formatGradeLabel(entry.difficulty, lang, 'short');
    const tierColor = TIER_COLOR_BY_ID[getDifficultyTier(entry.difficulty)];
    const primaryTitle = lang === 'en' ? entry.titleEn || entry.titleZh : entry.titleZh;
    const secondaryTitle = lang === 'en' ? '' : entry.titleEn;
    const displayComposer = formatComposerForLang(entry.composer, lang);
    const displayDesc =
      lang === 'en'
        ? entry.detailedIntroEn.split('\n')[0] || entry.description
        : entry.description;

    const previewAdapter = useMemo(
      () => entry as unknown as SongCatalogEntry,
      [entry],
    );

    return (
      <button
        type="button"
        className={`song-card ${isLoading ? 'is-loading' : ''}`}
        style={{ '--card-accent': entry.accentColor } as React.CSSProperties}
        onClick={() => onSelect(entry)}
      >
        <div className="song-preview-wrap">
          <SongCoverPreview entry={previewAdapter} lang={lang} />
          <div className="song-card-top">
            <span className={`difficulty-badge tier-${tierColor}`}>
              <span className="tier-dot" aria-hidden="true" />
              {diffLabel}
            </span>
            <span className="duration-badge">{formatTime(estSeconds)}</span>
          </div>
        </div>

        <div className="song-title-row">
          <h4 className="song-title-zh">{primaryTitle}</h4>
          <span className={`cat-pill cat-violin-${entry.category}`}>{badgeLabel}</span>
        </div>
        {secondaryTitle && <div className="song-title-en">{secondaryTitle}</div>}
        <div className="song-composer">{displayComposer}</div>

        <div className="song-meta-chips">
          <span className="meta-chip" title={keyLabel}>
            {keyLabel}
          </span>
          <span className="meta-chip" title={MUSIC_TERM_LABELS.timeSignature}>
            {entry.timeSignature.numerator}/{entry.timeSignature.denominator}
          </span>
          <span
            className="meta-chip"
            style={{ whiteSpace: 'normal', lineHeight: 1.25 }}
            title={`${entry.bpm} ${MUSIC_TERM_LABELS.bpm} · ${tempoLabel}`}
          >
            <Activity size={11} opacity={0.8} style={{ flexShrink: 0 }} />
            {entry.bpm} BPM · {tempoLabel}
          </span>
        </div>

        <p className="song-desc">{displayDesc}</p>

        <div className="song-focus-row">
          {((entry.chordCount ?? 0) > 0 || (entry.maxPolyphony ?? 1) >= 2) && (
            <span
              className="violin-poly-badge"
              title={
                lang === 'en'
                  ? `Includes polyphonic stops (${entry.chordCount ?? 0} chord onsets, up to ${entry.maxPolyphony ?? 2} notes)`
                  : `含双音/多音和弦（${entry.chordCount ?? 0} 处和弦，最高 ${entry.maxPolyphony ?? 2} 音）`
              }
            >
              {t.violin.polyChordBadge(entry.maxPolyphony ?? 2)}
            </span>
          )}
          {entry.techniqueFocus.map((tag) => (
            <span key={tag} className="focus-tag">
              {tag}
            </span>
          ))}
        </div>

        <div className="song-card-footer">
          <span className="song-note-count">
            {t.home.noteEvents(entry.noteCount)}
            {playCount > 0 && (
              <span
                className="song-play-count"
                style={{
                  marginLeft: 8,
                  paddingLeft: 8,
                  borderLeft: '1px solid var(--border-subtle)',
                  color: 'var(--gold-bright)',
                  fontVariantNumeric: 'tabular-nums',
                  whiteSpace: 'nowrap',
                }}
              >
                ▶ {playCount}
              </span>
            )}
          </span>
          <span className="play-cta">
            {isLoading ? (
              <>
                <Loader2 size={13} className="spin-icon" />
                {t.home.loading}
              </>
            ) : (
              <>
                <Play size={13} fill="currentColor" />
                {t.home.playCta}
              </>
            )}
          </span>
        </div>
      </button>
    );
  },
);

ViolinSongCard.displayName = 'ViolinSongCard';

interface SongSection {
  key: string;
  title: string;
  subtitle?: string;
  items: SongCatalogEntry[];
}

export const HomePage: React.FC<HomePageProps> = ({
  instrument = 'piano',
  onSwitchInstrument,
  filters,
  onFiltersChange,
  restoreScrollY = 0,
  onScrollChange,
  loadingSongId = null,
  loadError = null,
  playCounts,
  onSelectSong,
  onSelectViolinSong,
}) => {
  const isViolin = instrument === 'violin';
  const [violinCategory, setViolinCategory] = useState<ViolinCategoryFilter>('all');
  const [violinDifficulty, setViolinDifficulty] = useState<DifficultyFilter>('all');
  const [violinKeyFilter, setViolinKeyFilter] = useState<KeyFilter>('all');
  const [violinArtist, setViolinArtist] = useState<string>('all');
  const [violinArtistExpanded, setViolinArtistExpanded] = useState<boolean>(false);
  const [violinSort, setViolinSort] = useState<SortByMode>('popular');
  const [violinQuery, setViolinQuery] = useState<string>('');
  const [violinPage, setViolinPage] = useState<number>(1);
  const { lang, toggleLang, theme, toggleTheme } = useAppPreferences();
  const englishMetaMap = useEnglishSongMeta(lang);
  const t = getUiText(lang);
  const pageRef = useRef<HTMLDivElement | null>(null);
  const resultsTopRef = useRef<HTMLDivElement | null>(null);
  const [localFilters, setLocalFilters] = useState<HomeFilterState>(DEFAULT_HOME_FILTERS);
  const [artistBarExpanded, setArtistBarExpanded] = useState<boolean>(false);
  const [hasArtistOverflow, setHasArtistOverflow] = useState<boolean>(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);
  const artistChipListRef = useRef<HTMLDivElement | null>(null);
  const activeFilters = filters ?? localFilters;
  const {
    category: categoryFilter,
    groupBy,
    difficulty: difficultyFilter,
    keyFilter,
    sortBy,
    artist: artistFilter,
    page: requestedPage,
    searchQuery: query,
  } = activeFilters;

  const updateFilters = useCallback(
    (patch: Partial<HomeFilterState>) => {
      const resetsPage =
        patch.category !== undefined ||
        patch.artist !== undefined ||
        patch.difficulty !== undefined ||
        patch.keyFilter !== undefined ||
        patch.searchQuery !== undefined ||
        patch.sortBy !== undefined ||
        patch.groupBy !== undefined;
      const next: HomeFilterState = {
        ...activeFilters,
        ...patch,
        ...(resetsPage && patch.page === undefined ? { page: 1 } : {}),
      };
      if (
        (patch.category !== undefined && patch.category !== activeFilters.category && patch.artist === undefined) ||
        (next.category !== 'pop' &&
          next.category !== 'etude' &&
          next.category !== 'modern' &&
          next.category !== 'ost' &&
          next.category !== 'classical')
      ) {
        next.artist = 'all';
      }
      if (onFiltersChange) onFiltersChange(next);
      else setLocalFilters(next);
    },
    [activeFilters, onFiltersChange],
  );

  useEffect(() => {
    if (restoreScrollY <= 0) return;
    const rafId = window.requestAnimationFrame(() => {
      if (pageRef.current) {
        pageRef.current.scrollTop = restoreScrollY;
      }
      if (window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [restoreScrollY]);

  const entryMetaMap = useMemo(() => {
    const map = new Map<string, CatalogDerivedMeta>();
    for (const entry of SONG_CATALOG) {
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
          formatComposerForLang(entry.composer, 'en'),
          entry.keySignature.labelZh,
          entry.keySignature.labelEn,
          entry.keySignature.tonic,
          entry.difficultyLabel,
          `grade${entry.difficulty}`,
          CATEGORY_SECTION_META[entry.category].title,
          CATEGORY_LABELS_BY_LANG.en[entry.category],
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
  }, []);

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      all: SONG_CATALOG.length,
      beginner: 0,
      etude: 0,
      classical: 0,
      modern: 0,
      ost: 0,
      pop: 0,
    };
    for (const entry of SONG_CATALOG) {
      counts[entry.category] += 1;
    }
    return counts;
  }, []);

  const showArtistBar =
    categoryFilter === 'pop' ||
    categoryFilter === 'etude' ||
    categoryFilter === 'modern' ||
    categoryFilter === 'ost' ||
    categoryFilter === 'classical';

  // Collapse artist/composer bar to 2 rows whenever category changes
  useEffect(() => {
    setArtistBarExpanded(false);
  }, [categoryFilter]);

  const artistChipItems = useMemo(() => {
    if (!showArtistBar) return [];
    const counts = new Map<string, { count: number; sampleComposer: string }>();
    for (const entry of SONG_CATALOG) {
      if (entry.category !== categoryFilter) continue;
      const artist = entryMetaMap.get(entry.id)?.artist ?? extractDisplayArtist(entry.composer);
      const prev = counts.get(artist);
      if (prev) prev.count += 1;
      else counts.set(artist, { count: 1, sampleComposer: entry.composer });
    }
    return [...counts.entries()]
      .map(([name, info]) => ({
        name,
        label: lang === 'en' ? formatComposerForLang(info.sampleComposer, 'en') : name,
        count: info.count,
      }))
      .sort((a, b) => {
        const collator = lang === 'en' ? titleCollatorEn : titleCollatorZh;
        return b.count - a.count || collator.compare(lang === 'en' ? a.label : a.name, lang === 'en' ? b.label : b.name);
      });
  }, [entryMetaMap, categoryFilter, showArtistBar, lang]);

  // Measure whether artist chips exceed 2 rows (compact 24 + 6 + 24 = 54px) or
  // overflow horizontally on compact mobile collapsed row, and keep active chip visible.
  useLayoutEffect(() => {
    const el = artistChipListRef.current;
    if (!showArtistBar || !el) {
      setHasArtistOverflow(false);
      return;
    }

    const measure = () => {
      const style = window.getComputedStyle(el);
      const isHorizontalCollapsed = style.flexWrap === 'nowrap';
      setHasArtistOverflow(
        isHorizontalCollapsed
          ? el.scrollWidth > el.clientWidth + 4
          : el.scrollHeight > 58,
      );
      if (artistFilter !== 'all') {
        const activeChip = el.querySelector<HTMLElement>('.artist-chip.active');
        if (activeChip) {
          if (isHorizontalCollapsed) {
            activeChip.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          } else if (activeChip.offsetTop >= 52) {
            setArtistBarExpanded(true);
          }
        }
      }
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [showArtistBar, artistChipItems, artistFilter, lang]);

  const compareSongs = useCallback(
    (a: SongCatalogEntry, b: SongCatalogEntry): number => {
      const titleCollator = lang === 'en' ? titleCollatorEn : titleCollatorZh;
      const getTitle = (s: SongCatalogEntry) => (lang === 'en' ? s.titleEn || s.titleZh : s.titleZh);
      const ma = entryMetaMap.get(a.id);
      const mb = entryMetaMap.get(b.id);
      const basePopA = ma?.popularity ?? 0;
      const basePopB = mb?.popularity ?? 0;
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
          primary = (ma?.estSeconds ?? 0) - (mb?.estSeconds ?? 0);
          break;
        case 'duration-desc':
          primary = (mb?.estSeconds ?? 0) - (ma?.estSeconds ?? 0);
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
    },
    [entryMetaMap, sortBy, playCounts, lang],
  );

  const { filteredSongs, isCrossCategoryFallback } = useMemo(() => {
    const queryVariants = buildSearchVariants(query);
    const hasQuery = queryVariants.length > 0;
    const matchesQuery = (entry: SongCatalogEntry) => {
      if (!hasQuery) return true;
      const haystack = entryMetaMap.get(entry.id)?.haystack ?? '';
      return queryVariants.some((v) => haystack.includes(v));
    };

    const strict = SONG_CATALOG.filter((entry) => {
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) {
        return false;
      }
      if (showArtistBar && artistFilter !== 'all') {
        const artist = entryMetaMap.get(entry.id)?.artist ?? extractDisplayArtist(entry.composer);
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

    if (hasQuery && strict.length === 0 && hasOtherFilter) {
      const globalHits = SONG_CATALOG.filter(matchesQuery);
      if (globalHits.length > 0) {
        return { filteredSongs: globalHits, isCrossCategoryFallback: true };
      }
    }

    return { filteredSongs: strict, isCrossCategoryFallback: false };
  }, [categoryFilter, showArtistBar, artistFilter, difficultyFilter, keyFilter, query, entryMetaMap]);

  const allSections = useMemo<SongSection[]>(() => {
    if (groupBy === 'category') {
      const order: SongCategory[] = ['beginner', 'etude', 'classical', 'modern', 'ost', 'pop'];
      return order
        .map((cat) => ({
          key: `cat-${cat}`,
          title: CATEGORY_LABELS_BY_LANG[lang][cat],
          subtitle:
            lang === 'en' ? CATEGORY_SECTION_SUB_EN[cat] : CATEGORY_SECTION_META[cat].subtitle,
          items: filteredSongs.filter((s) => s.category === cat).sort(compareSongs),
        }))
        .filter((sec) => sec.items.length > 0);
    }

    if (groupBy === 'difficulty') {
      return ALL_DIFFICULTY_GRADES.map((grade) => ({
        key: `diff-${grade}`,
        title: formatGradeLabel(grade, lang, 'full'),
        subtitle: getGradeDescription(grade, lang),
        items: filteredSongs.filter((s) => s.difficulty === grade).sort(compareSongs),
      })).filter((sec) => sec.items.length > 0);
    }

    if (groupBy === 'artist') {
      const groups = new Map<string, SongCatalogEntry[]>();
      for (const s of filteredSongs) {
        const artist = entryMetaMap.get(s.id)?.artist ?? extractDisplayArtist(s.composer);
        const list = groups.get(artist);
        if (list) list.push(s);
        else groups.set(artist, [s]);
      }
      return [...groups.entries()]
        .map(([artist, items]) => {
          const sortedItems = items.sort(compareSongs);
          const maxPop = Math.max(
            ...sortedItems.map((it) => entryMetaMap.get(it.id)?.popularity ?? 0),
          );
          return {
            key: `artist-${artist}`,
            title: artist,
            subtitle: sortedItems[0]?.composer !== artist ? sortedItems[0]?.composer : undefined,
            items: sortedItems,
            maxPop,
          };
        })
        .sort((a, b) => {
          const collator = lang === 'en' ? titleCollatorEn : titleCollatorZh;
          return (
            b.items.length - a.items.length ||
            b.maxPop - a.maxPop ||
            collator.compare(a.title, b.title)
          );
        });
    }

    const keyGroups: { key: 'natural' | 'sharp' | 'flat'; title: string; subtitle: string }[] =
      lang === 'en'
        ? [
            { key: 'natural', title: 'Natural (C Major / A Minor)', subtitle: 'White-key home tonality for easy reading' },
            { key: 'sharp', title: 'Sharp Keys (♯)', subtitle: 'Bright sharp tonalities' },
            { key: 'flat', title: 'Flat Keys (♭)', subtitle: 'Warm flat tonalities' },
          ]
        : [
            { key: 'natural', title: '无升降号 (C 大调 / a 小调)', subtitle: '纯白键主调，容易上手读谱' },
            { key: 'sharp', title: '升号调 (♯)', subtitle: '明亮清澈的升号调' },
            { key: 'flat', title: '降号调 (♭)', subtitle: '柔和抒情的降号调' },
          ];
    return keyGroups
      .map((g) => ({
        key: `key-${g.key}`,
        title: g.title,
        subtitle: g.subtitle,
        items: filteredSongs
          .filter((s) => getKeyGroup(s.keySignature.sharps) === g.key)
          .sort(compareSongs),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [filteredSongs, groupBy, compareSongs, entryMetaMap, lang]);

  const orderedCount = filteredSongs.length;
  const totalPages = Math.max(1, Math.ceil(orderedCount / PAGE_SIZE));
  const safePage = Math.max(
    1,
    Math.min(totalPages, Number.isFinite(requestedPage) ? Math.floor(requestedPage) : 1),
  );
  const pageStartIdx = (safePage - 1) * PAGE_SIZE;
  const pageEndIdx = Math.min(orderedCount, pageStartIdx + PAGE_SIZE);

  const sections = useMemo<SongSection[]>(() => {
    if (orderedCount <= PAGE_SIZE) return allSections;
    const flatOrdered: SongCatalogEntry[] = [];
    for (const sec of allSections) {
      for (const item of sec.items) {
        flatOrdered.push(item);
      }
    }
    const pageIds = new Set<string>(
      flatOrdered.slice(pageStartIdx, pageEndIdx).map((item) => item.id),
    );
    return allSections
      .map((sec) => ({
        ...sec,
        items: sec.items.filter((item) => pageIds.has(item.id)),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [allSections, orderedCount, pageStartIdx, pageEndIdx]);

  const pageScoreUrls = useMemo<string[]>(() => {
    const seen = new Set<string>();
    const urls: string[] = [];
    for (const sec of sections) {
      for (const item of sec.items) {
        if (!item.scoreUrl || seen.has(item.scoreUrl)) continue;
        seen.add(item.scoreUrl);
        urls.push(item.scoreUrl);
        if (urls.length >= PAGE_SIZE) return urls;
      }
    }
    return urls;
  }, [sections]);

  const pageScoreUrlsKey = pageScoreUrls.join('|');
  const isSearchActive = query.trim().length > 0;
  useEffect(() => {
    if (!pageScoreUrlsKey) return;
    const urls = pageScoreUrlsKey.split('|');
    if (isSearchActive) {
      let cancelPrefetch: (() => void) | null = null;
      const timerId = window.setTimeout(() => {
        cancelPrefetch = prefetchPageScores(urls, {
          scheduleIdle: false,
          waitForServiceWorker: false,
        });
      }, 150);
      return () => {
        window.clearTimeout(timerId);
        cancelPrefetch?.();
      };
    }
    return prefetchPageScores(urls, {
      fallbackDelayMs: 250,
      idleTimeoutMs: 800,
    });
  }, [pageScoreUrlsKey, isSearchActive]);

  const pageNumbers = useMemo<(number | 'ellipsis-start' | 'ellipsis-end')[]>(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | 'ellipsis-start' | 'ellipsis-end')[] = [1];
    const windowStart = Math.max(2, safePage - 1);
    const windowEnd = Math.min(totalPages - 1, safePage + 1);
    if (windowStart > 2) pages.push('ellipsis-start');
    for (let p = windowStart; p <= windowEnd; p++) pages.push(p);
    if (windowEnd < totalPages - 1) pages.push('ellipsis-end');
    pages.push(totalPages);
    return pages;
  }, [safePage, totalPages]);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      const clamped = Math.max(1, Math.min(totalPages, nextPage));
      if (clamped === safePage) return;
      updateFilters({ page: clamped });
      window.requestAnimationFrame(() => {
        if (resultsTopRef.current) {
          resultsTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (pageRef.current) {
          pageRef.current.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    },
    [safePage, totalPages, updateFilters],
  );

  const hasActiveFilters =
    categoryFilter !== 'all' ||
    difficultyFilter !== 'all' ||
    keyFilter !== 'all' ||
    artistFilter !== 'all' ||
    sortBy !== 'popular' ||
    query.trim().length > 0;

  const drawerActiveCount =
    (difficultyFilter !== 'all' ? 1 : 0) +
    (keyFilter !== 'all' ? 1 : 0) +
    (sortBy !== 'popular' ? 1 : 0) +
    (groupBy !== 'category' ? 1 : 0);

  const handleResetFilters = useCallback(() => {
    if (onFiltersChange) onFiltersChange(DEFAULT_HOME_FILTERS);
    else setLocalFilters(DEFAULT_HOME_FILTERS);
  }, [onFiltersChange]);

  // Violin catalog filtering, composer pills, popularity ranking & pagination
  const violinCategoryCounts = useMemo(() => {
    const counts: Record<ViolinCategoryFilter, number> = {
      all: VIOLIN_CATALOG.length,
      beginner: 0,
      etude: 0,
      classical: 0,
      modern: 0,
      ost: 0,
      pop: 0,
    };
    for (const item of VIOLIN_CATALOG) {
      counts[item.category] = (counts[item.category] ?? 0) + 1;
    }
    return counts;
  }, []);

  const showViolinArtistBar =
    violinCategory === 'classical' ||
    violinCategory === 'etude' ||
    violinCategory === 'modern' ||
    violinCategory === 'ost' ||
    violinCategory === 'pop';

  const violinArtistChips = useMemo(() => {
    if (!showViolinArtistBar) return [];
    const map = new Map<string, { name: string; label: string; count: number }>();
    for (const entry of VIOLIN_CATALOG) {
      if (entry.category !== violinCategory) continue;
      const key = extractDisplayArtist(entry.composer);
      if (!key) continue;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          name: key,
          label: formatComposerForLang(key, lang),
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => b.count - a.count || a.label.localeCompare(b.label),
    );
  }, [showViolinArtistBar, violinCategory, lang]);

  const filteredViolinSongs = useMemo(() => {
    const variants = buildSearchVariants(violinQuery);
    const filtered = VIOLIN_CATALOG.filter((entry) => {
      if (violinCategory !== 'all' && entry.category !== violinCategory) return false;
      if (showViolinArtistBar && violinArtist !== 'all') {
        if (extractDisplayArtist(entry.composer) !== violinArtist) return false;
      }
      if (violinDifficulty !== 'all') {
        if (typeof violinDifficulty === 'number') {
          if (entry.difficulty !== violinDifficulty) return false;
        } else if (!matchesDifficultyTier(entry.difficulty, violinDifficulty)) {
          return false;
        }
      }
      if (violinKeyFilter !== 'all') {
        if (getKeyGroup(entry.keySignature.sharps) !== violinKeyFilter) return false;
      }
      if (variants.length > 0) {
        const hay = normalizeSearchText(
          `${entry.titleZh} ${entry.titleEn} ${entry.composer} ${entry.description} ${entry.techniqueFocus.join(' ')} ${entry.keySignature.labelZh} ${entry.keySignature.labelEn}`,
        );
        if (!variants.some((v) => hay.includes(v))) return false;
      }
      return true;
    });

    const collator = lang === 'en' ? titleCollatorEn : titleCollatorZh;
    return filtered.slice().sort((a, b) => {
      if (violinSort === 'difficulty-asc') return a.difficulty - b.difficulty;
      if (violinSort === 'difficulty-desc') return b.difficulty - a.difficulty;
      if (violinSort === 'duration-asc') {
        return a.totalBeats / Math.max(1, a.bpm) - b.totalBeats / Math.max(1, b.bpm);
      }
      if (violinSort === 'duration-desc') {
        return b.totalBeats / Math.max(1, b.bpm) - a.totalBeats / Math.max(1, a.bpm);
      }
      if (violinSort === 'bpm-desc') return b.bpm - a.bpm;
      if (violinSort === 'title') {
        return collator.compare(
          lang === 'en' ? a.titleEn : a.titleZh,
          lang === 'en' ? b.titleEn : b.titleZh,
        );
      }
      // Popular: popularityScore + local browser play-count boost
      const scoreA =
        (a.popularityScore ?? 50) +
        computeClickBoost(playCounts?.[a.id]?.count ?? 0);
      const scoreB =
        (b.popularityScore ?? 50) +
        computeClickBoost(playCounts?.[b.id]?.count ?? 0);
      if (scoreA !== scoreB) return scoreB - scoreA;
      return 0;
    });
  }, [
    violinCategory,
    showViolinArtistBar,
    violinArtist,
    violinDifficulty,
    violinKeyFilter,
    violinQuery,
    violinSort,
    lang,
    playCounts,
  ]);

  const violinTotalPages = Math.max(
    1,
    Math.ceil(filteredViolinSongs.length / VIOLIN_PAGE_SIZE),
  );
  const violinSafePage = Math.max(1, Math.min(violinPage, violinTotalPages));
  const violinPageStart = (violinSafePage - 1) * VIOLIN_PAGE_SIZE;
  const violinPageEnd = Math.min(
    filteredViolinSongs.length,
    violinPageStart + VIOLIN_PAGE_SIZE,
  );
  const pagedViolinSongs = useMemo(
    () => filteredViolinSongs.slice(violinPageStart, violinPageEnd),
    [filteredViolinSongs, violinPageStart, violinPageEnd],
  );
  const violinPageNumbers = useMemo<
    (number | 'ellipsis-start' | 'ellipsis-end')[]
  >(() => {
    if (violinTotalPages <= 7) {
      return Array.from({ length: violinTotalPages }, (_, i) => i + 1);
    }
    const pages: (number | 'ellipsis-start' | 'ellipsis-end')[] = [1];
    const windowStart = Math.max(2, violinSafePage - 1);
    const windowEnd = Math.min(violinTotalPages - 1, violinSafePage + 1);
    if (windowStart > 2) pages.push('ellipsis-start');
    for (let p = windowStart; p <= windowEnd; p++) pages.push(p);
    if (windowEnd < violinTotalPages - 1) pages.push('ellipsis-end');
    pages.push(violinTotalPages);
    return pages;
  }, [violinSafePage, violinTotalPages]);

  const handleViolinPageChange = useCallback(
    (nextPage: number) => {
      const clamped = Math.max(1, Math.min(violinTotalPages, nextPage));
      if (clamped === violinSafePage) return;
      setViolinPage(clamped);
      window.requestAnimationFrame(() => {
        if (resultsTopRef.current) {
          resultsTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (pageRef.current) {
          pageRef.current.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    },
    [violinSafePage, violinTotalPages],
  );

  const hasActiveViolinFilters =
    violinCategory !== 'all' ||
    violinArtist !== 'all' ||
    violinDifficulty !== 'all' ||
    violinKeyFilter !== 'all' ||
    violinSort !== 'popular' ||
    violinQuery.trim().length > 0;

  const handleResetViolinFilters = useCallback(() => {
    setViolinCategory('all');
    setViolinArtist('all');
    setViolinDifficulty('all');
    setViolinKeyFilter('all');
    setViolinSort('popular');
    setViolinQuery('');
    setViolinPage(1);
  }, []);

  return (
    <div
      ref={pageRef}
      className="home-page"
      onScroll={(e) => {
        onScrollChange?.(e.currentTarget.scrollTop);
      }}
    >
      <div className="home-ambient-grid" aria-hidden="true" />
      <div className="home-inner">
        <div className="home-chrome">
          <header className="home-brand-row">
            <div className="brand-mark">
              <div className="brand-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 26 26" fill="none">
                  <rect
                    x="2"
                    y="4"
                    width="22"
                    height="18"
                    rx="3"
                    stroke="#f5c85b"
                    strokeWidth="1.7"
                    fill="rgba(246, 242, 233, 0.08)"
                  />
                  <line x1="7.5" y1="4" x2="7.5" y2="22" stroke="#d4af37" strokeWidth="1" opacity="0.55" />
                  <line x1="13" y1="4" x2="13" y2="22" stroke="#d4af37" strokeWidth="1" opacity="0.55" />
                  <line x1="18.5" y1="4" x2="18.5" y2="22" stroke="#d4af37" strokeWidth="1" opacity="0.55" />
                  <rect x="5.6" y="4" width="3.8" height="11" rx="1" fill="#f5c85b" />
                  <rect x="11.1" y="4" width="3.8" height="11" rx="1" fill="#0d0f14" stroke="#f5c85b" strokeWidth="0.8" />
                  <rect x="16.6" y="4" width="3.8" height="11" rx="1" fill="#f5c85b" />
                </svg>
              </div>
              <h1 className="brand-title">PianoVis</h1>
              <a
                className="brand-version-badge"
                href={getVersionTagUrl(APP_VERSION, GITHUB_REPO_URL)}
                target="_blank"
                rel="noopener noreferrer"
                title={t.common.versionTitle(APP_VERSION)}
                aria-label={t.common.versionTitle(APP_VERSION)}
              >
                {APP_VERSION}
              </a>
            </div>

            {onSwitchInstrument && (
              <div
                className="instrument-switcher"
                role="tablist"
                aria-label={t.violin.instrumentSwitcherAria}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isViolin}
                  className={`instrument-switch-btn ${!isViolin ? 'active' : ''}`}
                  onClick={() => onSwitchInstrument('piano')}
                >
                  {t.violin.instrumentPiano}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isViolin}
                  className={`instrument-switch-btn ${isViolin ? 'active' : ''}`}
                  onClick={() => onSwitchInstrument('violin')}
                >
                  {t.violin.instrumentViolin}
                </button>
              </div>
            )}

            <span className="home-brand-divider" aria-hidden="true" />
            <p className="home-subtitle">
              {isViolin ? t.violin.subtitle : t.home.subtitle}
            </p>

            <div className="feature-pills" role="list">
              <span className="feature-pill" role="listitem">
                <Sparkles size={11} />
                {isViolin ? t.violin.pillStrings : t.home.pill3dKeys}
              </span>
              <span className="feature-pill" role="listitem">
                <Hand size={11} />
                {isViolin ? t.violin.pillBowing : t.home.pillHands}
              </span>
              <span className="feature-pill" role="listitem">
                <Music size={11} />
                {isViolin ? t.violin.pillModes : t.home.pillModes}
              </span>
            </div>
          </header>

          <div className="home-top-actions">
            <button
              type="button"
              className="pref-btn"
              onClick={toggleLang}
              title={t.common.langToggleTitle}
              aria-label={t.common.langToggleTitle}
            >
              {t.common.langSwitchLabel}
            </button>

            <button
              type="button"
              className="pref-btn pref-btn-icon"
              onClick={toggleTheme}
              title={theme === 'dark' ? t.common.themeToLight : t.common.themeToDark}
              aria-label={theme === 'dark' ? t.common.themeToLight : t.common.themeToDark}
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            </button>

            <a
              className="github-pill-link"
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t.common.github}
              title={t.common.github}
            >
              <GitHubOctocatIcon size={14} />
              <span>{t.common.github}</span>
            </a>
          </div>

          {/* Primary Category Tabs + Desktop Grouping Mode Switcher */}
          {isViolin ? (
            <>
              <div className="catalog-toolbar">
                <div
                  className="category-tabs"
                  role="tablist"
                  aria-label={lang === 'en' ? 'Violin Categories' : '小提琴曲库分类'}
                >
                  {VIOLIN_CATEGORY_TABS.map((cat) => {
                    const isActive = violinCategory === cat;
                    const tabLabel =
                      cat === 'all'
                        ? t.home.all
                        : VIOLIN_CATEGORY_LABELS_BY_LANG[lang][cat];
                    return (
                      <button
                        key={cat}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        className={`category-tab ${isActive ? 'active' : ''}`}
                        onClick={() => {
                          setViolinCategory(cat);
                          setViolinArtist('all');
                          setViolinArtistExpanded(false);
                          setViolinPage(1);
                        }}
                      >
                        <span>{tabLabel}</span>
                        <span className="tab-count">{violinCategoryCounts[cat]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="home-search-row">
                <div className="search-field">
                  <Search size={14} className="search-icon" aria-hidden="true" />
                  <input
                    type="text"
                    className="search-input"
                    value={violinQuery}
                    onChange={(e) => {
                      setViolinQuery(e.target.value);
                      setViolinPage(1);
                    }}
                    placeholder={t.violin.searchPlaceholder}
                    aria-label={t.home.searchAria}
                  />
                  {violinQuery && (
                    <button
                      type="button"
                      className="search-clear"
                      onClick={() => setViolinQuery('')}
                      aria-label={t.home.clearSearch}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                <div className="filter-controls-right">
                  <label
                    className="sort-select-wrap"
                    aria-label={lang === 'en' ? 'Sort order' : '曲目排序方式'}
                  >
                    <ArrowUpDown size={11} className="sort-select-icon" aria-hidden="true" />
                    <select
                      className="sort-select"
                      value={violinSort}
                      onChange={(e) => {
                        setViolinSort(e.target.value as SortByMode);
                        setViolinPage(1);
                      }}
                      aria-label={lang === 'en' ? 'Sort' : '排序方式'}
                    >
                      {SORT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {SORT_LABELS_BY_LANG[lang][opt.value]}
                        </option>
                      ))}
                    </select>
                  </label>

                  {hasActiveViolinFilters && (
                    <button
                      type="button"
                      className="filter-reset-btn"
                      onClick={handleResetViolinFilters}
                    >
                      <RotateCcw size={11} />
                      {t.home.resetFilters}
                    </button>
                  )}
                </div>
              </div>

              <div className="filter-chips-drawer is-open">
                <div className="filter-chips-row">
                  <div
                    className="chip-group"
                    role="group"
                    aria-label={lang === 'en' ? 'Difficulty' : '难度筛选'}
                  >
                    <button
                      type="button"
                      className={`filter-chip ${violinDifficulty === 'all' ? 'active' : ''}`}
                      onClick={() => {
                        setViolinDifficulty('all');
                        setViolinPage(1);
                      }}
                      aria-pressed={violinDifficulty === 'all'}
                    >
                      {lang === 'en' ? 'All Grades' : '全部'}
                    </button>
                    {DIFFICULTY_TIERS.map((tier) => {
                      const isActive = violinDifficulty === tier.id;
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          className={`filter-chip tier-chip-${tier.colorToken} ${isActive ? 'active' : ''}`}
                          onClick={() => {
                            setViolinDifficulty(isActive ? 'all' : tier.id);
                            setViolinPage(1);
                          }}
                          aria-pressed={isActive}
                        >
                          {lang === 'en' ? tier.labelEn : tier.labelZh}
                        </button>
                      );
                    })}
                    <label
                      className="grade-select-wrap"
                      aria-label={lang === 'en' ? 'Exact grade' : '精确级数筛选'}
                    >
                      <select
                        className="grade-select"
                        value={
                          typeof violinDifficulty === 'number'
                            ? String(violinDifficulty)
                            : ''
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          setViolinDifficulty(
                            val ? (Number(val) as DifficultyGrade) : 'all',
                          );
                          setViolinPage(1);
                        }}
                        aria-label={lang === 'en' ? 'Select grade' : '选择级数'}
                      >
                        <option value="">
                          {lang === 'en' ? 'Grade 1–10' : '精确级数'}
                        </option>
                        {ALL_DIFFICULTY_GRADES.map((g) => (
                          <option key={g} value={String(g)}>
                            {formatGradeLabel(g, lang, 'short')}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="filter-divider" aria-hidden="true" />

                  <div
                    className="chip-group"
                    role="group"
                    aria-label={lang === 'en' ? 'Key signature' : '调号筛选'}
                  >
                    {KEY_CHIPS.map((chip) => (
                      <button
                        key={chip.value}
                        type="button"
                        className={`filter-chip ${violinKeyFilter === chip.value ? 'active' : ''}`}
                        onClick={() => {
                          setViolinKeyFilter(chip.value);
                          setViolinPage(1);
                        }}
                        aria-pressed={violinKeyFilter === chip.value}
                      >
                        {lang === 'en'
                          ? chip.value === 'all'
                            ? 'All Keys'
                            : chip.value === 'natural'
                              ? 'C / a'
                              : chip.value === 'sharp'
                                ? 'Sharps (♯)'
                                : 'Flats (♭)'
                          : chip.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
          <div className="catalog-toolbar">
            <div className="category-tabs" role="tablist" aria-label={lang === 'en' ? 'Categories' : '曲库类型分区'}>
              {CATEGORY_TABS.map((tab) => {
                const isActive = categoryFilter === tab.value;
                const tabLabel =
                  tab.value === 'all' ? t.home.all : CATEGORY_LABELS_BY_LANG[lang][tab.value];
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`category-tab ${isActive ? 'active' : ''}`}
                    onClick={() => updateFilters({ category: tab.value })}
                  >
                    <span>{tabLabel}</span>
                    <span className="tab-count">{categoryCounts[tab.value]}</span>
                  </button>
                );
              })}
            </div>

            <div className="catalog-toolbar-right">
              <div className="segmented group-mode-segmented" role="group" aria-label={lang === 'en' ? 'Grouping' : '分区方式'}>
                {GROUP_MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`segmented-btn ${groupBy === opt.value ? 'active-gold' : ''}`}
                    onClick={() => updateFilters({ groupBy: opt.value })}
                    aria-pressed={groupBy === opt.value}
                  >
                    {GROUP_MODE_LABELS_BY_LANG[lang][opt.value]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Search Bar + Desktop Sort/Reset + Mobile Filter Toggle */}
          <div className="home-search-row">
            <div className="search-field">
              <Search size={14} className="search-icon" aria-hidden="true" />
              <input
                type="text"
                className="search-input"
                value={query}
                onChange={(e) => updateFilters({ searchQuery: e.target.value })}
                placeholder={t.home.searchPlaceholder}
                aria-label={t.home.searchAria}
              />
              {query && (
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => updateFilters({ searchQuery: '' })}
                  aria-label={t.home.clearSearch}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div className="filter-controls-right">
              <label className="sort-select-wrap" aria-label={lang === 'en' ? 'Sort order' : '曲目排序方式'}>
                <ArrowUpDown size={11} className="sort-select-icon" aria-hidden="true" />
                <select
                  className="sort-select"
                  value={sortBy}
                  onChange={(e) => updateFilters({ sortBy: e.target.value as SortByMode })}
                  aria-label={lang === 'en' ? 'Sort' : '排序方式'}
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {SORT_LABELS_BY_LANG[lang][opt.value]}
                    </option>
                  ))}
                </select>
              </label>

              {hasActiveFilters && (
                <button
                  type="button"
                  className="filter-reset-btn"
                  onClick={handleResetFilters}
                >
                  <RotateCcw size={11} />
                  {t.home.resetFilters}
                </button>
              )}
            </div>

            <button
              type="button"
              className={`mobile-filter-toggle-btn${mobileFiltersOpen ? ' is-open' : ''}${drawerActiveCount > 0 ? ' has-active' : ''}`}
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              aria-expanded={mobileFiltersOpen}
              aria-controls="home-filter-drawer"
              aria-label={t.home.filterToggleAria}
            >
              <SlidersHorizontal size={13} aria-hidden="true" />
              <span>{t.home.filterToggle}</span>
              {drawerActiveCount > 0 && (
                <span className="filter-badge-count">{drawerActiveCount}</span>
              )}
              <ChevronDown size={13} className="filter-toggle-chevron" aria-hidden="true" />
            </button>
          </div>

          {/* Multi-Dimensional Filter Chips (always visible on desktop, collapsible on mobile/landscape) */}
          <div
            id="home-filter-drawer"
            className={`filter-chips-drawer${mobileFiltersOpen ? ' is-open' : ''}`}
          >
            <div className="mobile-only-filter-row">
              <span className="drawer-row-label">{t.home.groupByLabel}</span>
              <div className="segmented group-mode-segmented" role="group" aria-label={lang === 'en' ? 'Grouping' : '分区方式'}>
                {GROUP_MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`segmented-btn ${groupBy === opt.value ? 'active-gold' : ''}`}
                    onClick={() => updateFilters({ groupBy: opt.value })}
                    aria-pressed={groupBy === opt.value}
                  >
                    {GROUP_MODE_LABELS_BY_LANG[lang][opt.value]}
                  </button>
                ))}
              </div>
            </div>

            <div className="filter-chips-row">
              <div className="chip-group" role="group" aria-label={lang === 'en' ? 'Difficulty' : '难度筛选'}>
                <span className="drawer-row-label mobile-only-label">{t.home.difficultyLabel}</span>
                <button
                  type="button"
                  className={`filter-chip ${difficultyFilter === 'all' ? 'active' : ''}`}
                  onClick={() => updateFilters({ difficulty: 'all' })}
                  aria-pressed={difficultyFilter === 'all'}
                >
                  {lang === 'en' ? 'All Grades' : '全部'}
                </button>
                {DIFFICULTY_TIERS.map((tier) => {
                  const isActive = difficultyFilter === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      className={`filter-chip tier-chip-${tier.colorToken} ${isActive ? 'active' : ''}`}
                      onClick={() =>
                        updateFilters({ difficulty: isActive ? 'all' : tier.id })
                      }
                      aria-pressed={isActive}
                    >
                      {lang === 'en' ? tier.labelEn : tier.labelZh}
                    </button>
                  );
                })}
                <label
                  className="grade-select-wrap"
                  aria-label={lang === 'en' ? 'Exact grade' : '精确级数筛选'}
                >
                  <select
                    className="grade-select"
                    value={typeof difficultyFilter === 'number' ? String(difficultyFilter) : ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) {
                        updateFilters({ difficulty: 'all' });
                      } else {
                        updateFilters({ difficulty: Number(val) as DifficultyGrade });
                      }
                    }}
                    aria-label={lang === 'en' ? 'Select grade' : '选择级数'}
                  >
                    <option value="">{lang === 'en' ? 'Grade 1–10' : '精确级数'}</option>
                    {ALL_DIFFICULTY_GRADES.map((g) => (
                      <option key={g} value={String(g)}>
                        {formatGradeLabel(g, lang, 'short')}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="filter-divider" aria-hidden="true" />

              <div className="chip-group" role="group" aria-label={lang === 'en' ? 'Key signature' : '调号筛选'}>
                <span className="drawer-row-label mobile-only-label">{t.home.keyLabel}</span>
                {KEY_CHIPS.map((chip) => (
                  <button
                    key={chip.value}
                    type="button"
                    className={`filter-chip ${keyFilter === chip.value ? 'active' : ''}`}
                    onClick={() => updateFilters({ keyFilter: chip.value })}
                    aria-pressed={keyFilter === chip.value}
                  >
                    {lang === 'en'
                      ? chip.value === 'all'
                        ? 'All Keys'
                        : chip.value === 'natural'
                          ? 'C / a'
                          : chip.value === 'sharp'
                            ? 'Sharps (♯)'
                            : 'Flats (♭)'
                      : chip.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mobile-only-filter-row mobile-sort-reset-row">
              <span className="drawer-row-label">{t.home.sortByLabel}</span>
              <div className="mobile-sort-reset-controls">
                <label className="sort-select-wrap" aria-label={lang === 'en' ? 'Sort order' : '曲目排序方式'}>
                  <ArrowUpDown size={11} className="sort-select-icon" aria-hidden="true" />
                  <select
                    className="sort-select"
                    value={sortBy}
                    onChange={(e) => updateFilters({ sortBy: e.target.value as SortByMode })}
                    aria-label={lang === 'en' ? 'Sort' : '排序方式'}
                  >
                    {SORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {SORT_LABELS_BY_LANG[lang][opt.value]}
                      </option>
                    ))}
                  </select>
                </label>

                {hasActiveFilters && (
                  <button
                    type="button"
                    className="filter-reset-btn"
                    onClick={handleResetFilters}
                  >
                    <RotateCcw size={11} />
                    {t.home.resetFilters}
                  </button>
                )}
              </div>
            </div>
          </div>
            </>
          )}
        </div>

        {isViolin ? (
          <section
            className="repertoire-section"
            aria-label={t.violin.repertoireHeading}
          >
            {showViolinArtistBar && violinArtistChips.length > 0 && (
              <div
                className={`artist-filter-panel ${
                  violinCategory === 'etude'
                    ? 'is-etude'
                    : violinCategory === 'modern'
                      ? 'is-modern'
                      : violinCategory === 'ost'
                        ? 'is-ost'
                        : violinCategory === 'classical'
                          ? 'is-classical'
                          : ''
                }`}
              >
                <div className="artist-filter-head">
                  <span className="artist-filter-title">
                    <Users size={13} aria-hidden="true" />
                    {violinCategory === 'etude'
                      ? t.home.artistFilterEtude
                      : violinCategory === 'modern'
                        ? t.home.artistFilterModern
                        : violinCategory === 'ost'
                          ? t.home.artistFilterOst
                          : violinCategory === 'classical'
                            ? t.home.artistFilterClassical
                            : t.home.artistFilterPop}
                    <span className="artist-filter-meta">
                      {lang === 'en'
                        ? `${violinArtistChips.length}`
                        : `共 ${violinArtistChips.length} 位`}
                    </span>
                  </span>
                  {violinArtistChips.length > 10 && (
                    <button
                      type="button"
                      className="artist-toggle-btn"
                      onClick={() => setViolinArtistExpanded((prev) => !prev)}
                      aria-expanded={violinArtistExpanded}
                    >
                      {violinArtistExpanded ? (
                        <>
                          {t.home.collapseArtists}
                          <ChevronUp size={13} />
                        </>
                      ) : (
                        <>
                          {t.home.expandAllArtists(violinArtistChips.length)}
                          <ChevronDown size={13} />
                        </>
                      )}
                    </button>
                  )}
                </div>
                <div className="artist-chip-list" role="group">
                  <button
                    type="button"
                    className={`artist-chip ${violinArtist === 'all' ? 'active' : ''}`}
                    onClick={() => {
                      setViolinArtist('all');
                      setViolinPage(1);
                    }}
                    aria-pressed={violinArtist === 'all'}
                  >
                    <span>
                      {violinCategory === 'pop'
                        ? t.home.allArtists
                        : violinCategory === 'etude'
                          ? t.home.allEtudes
                          : t.home.allComposers}
                    </span>
                    <span className="artist-chip-count">
                      {violinCategoryCounts[violinCategory]}
                    </span>
                  </button>
                  {(violinArtistExpanded
                    ? violinArtistChips
                    : violinArtistChips.slice(0, 12)
                  ).map((a) => {
                    const isActive = violinArtist === a.name;
                    return (
                      <button
                        key={a.name}
                        type="button"
                        className={`artist-chip ${isActive ? 'active' : ''}`}
                        onClick={() => {
                          setViolinArtist(isActive ? 'all' : a.name);
                          setViolinPage(1);
                        }}
                        aria-pressed={isActive}
                      >
                        <span>{a.label}</span>
                        <span className="artist-chip-count">{a.count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div ref={resultsTopRef} className="section-header">
              <h2 className="section-title">
                {t.violin.repertoireHeading}
                <span className="section-count-pill">
                  {filteredViolinSongs.length > VIOLIN_PAGE_SIZE
                    ? lang === 'en'
                      ? `Showing ${violinPageStart + 1}–${violinPageEnd} of ${filteredViolinSongs.length}`
                      : `显示 ${violinPageStart + 1}–${violinPageEnd} / 共 ${filteredViolinSongs.length} 首`
                    : t.home.showingCount(
                        filteredViolinSongs.length,
                        VIOLIN_CATALOG.length,
                      )}
                </span>
              </h2>
            </div>

            {loadError && (
              <div className="catalog-error-banner" role="alert">
                <span>{loadError}</span>
              </div>
            )}

            {filteredViolinSongs.length === 0 ? (
              <div className="empty-catalog-state">
                <p>{t.home.noMatches}</p>
                <button
                  type="button"
                  className="play-cta"
                  onClick={handleResetViolinFilters}
                >
                  <RotateCcw size={13} />
                  {t.home.clearFiltersShowAll}
                </button>
              </div>
            ) : (
              <div className="song-grid">
                {pagedViolinSongs.map((entry) => (
                  <ViolinSongCard
                    key={entry.id}
                    entry={entry}
                    lang={lang}
                    playCount={playCounts?.[entry.id]?.count ?? 0}
                    isLoading={loadingSongId === entry.id}
                    onSelect={(item) => onSelectViolinSong?.(item)}
                  />
                ))}
              </div>
            )}

            {filteredViolinSongs.length > VIOLIN_PAGE_SIZE && (
              <nav
                className="catalog-pagination"
                aria-label={lang === 'en' ? 'Violin Pagination' : '小提琴曲库分页导航'}
              >
                <div className="pagination-info">
                  {t.home.paginationSummary(
                    filteredViolinSongs.length,
                    violinSafePage,
                    violinTotalPages,
                    violinPageStart + 1,
                    violinPageEnd,
                  )}
                </div>
                <div className="pagination-controls">
                  <button
                    type="button"
                    className="pagination-btn pagination-nav-btn"
                    disabled={violinSafePage <= 1}
                    onClick={() => handleViolinPageChange(violinSafePage - 1)}
                    aria-label={t.home.prevPage}
                  >
                    <ChevronLeft size={14} />
                    <span>{t.home.prevPage}</span>
                  </button>

                  {violinPageNumbers.map((token) =>
                    typeof token === 'number' ? (
                      <button
                        key={token}
                        type="button"
                        className={`pagination-btn pagination-page-btn ${token === violinSafePage ? 'active' : ''}`}
                        onClick={() => handleViolinPageChange(token)}
                        aria-current={token === violinSafePage ? 'page' : undefined}
                      >
                        {token}
                      </button>
                    ) : (
                      <span
                        key={token}
                        className="pagination-ellipsis"
                        aria-hidden="true"
                      >
                        …
                      </span>
                    ),
                  )}

                  <button
                    type="button"
                    className="pagination-btn pagination-nav-btn"
                    disabled={violinSafePage >= violinTotalPages}
                    onClick={() => handleViolinPageChange(violinSafePage + 1)}
                    aria-label={t.home.nextPage}
                  >
                    <span>{t.home.nextPage}</span>
                    <ChevronRight size={14} />
                  </button>
                </div>
              </nav>
            )}
          </section>
        ) : (
        <section className="repertoire-section" aria-label={t.home.repertoireHeading}>

          {/* Pop Artist / Etude Method / Modern, OST & Classical Composer Chip Bar */}
          {showArtistBar && artistChipItems.length > 0 && (
            <div
              className={`artist-filter-panel ${
                categoryFilter === 'etude'
                  ? 'is-etude'
                  : categoryFilter === 'modern'
                    ? 'is-modern'
                    : categoryFilter === 'ost'
                      ? 'is-ost'
                      : categoryFilter === 'classical'
                        ? 'is-classical'
                        : ''
              }`}
              aria-label={
                categoryFilter === 'etude'
                  ? t.home.artistFilterEtude
                  : categoryFilter === 'modern'
                    ? t.home.artistFilterModern
                    : categoryFilter === 'ost'
                      ? t.home.artistFilterOst
                      : categoryFilter === 'classical'
                        ? t.home.artistFilterClassical
                        : t.home.artistFilterPop
              }
            >
              <div className="artist-filter-head">
                <span className="artist-filter-title">
                  <Users size={13} aria-hidden="true" />
                  {categoryFilter === 'etude'
                    ? t.home.artistFilterEtude
                    : categoryFilter === 'modern'
                      ? t.home.artistFilterModern
                      : categoryFilter === 'ost'
                        ? t.home.artistFilterOst
                        : categoryFilter === 'classical'
                          ? t.home.artistFilterClassical
                          : t.home.artistFilterPop}
                  <span className="artist-filter-meta">
                    {lang === 'en'
                      ? `${artistChipItems.length}`
                      : `共 ${artistChipItems.length} 位`}
                  </span>
                </span>
                {(hasArtistOverflow || artistBarExpanded) && (
                  <button
                    type="button"
                    className="artist-toggle-btn"
                    onClick={() => setArtistBarExpanded((prev) => !prev)}
                    aria-expanded={artistBarExpanded}
                  >
                    {artistBarExpanded ? (
                      <>
                        {t.home.collapseArtists}
                        <ChevronUp size={13} />
                      </>
                    ) : (
                      <>
                        {t.home.expandAllArtists(artistChipItems.length)}
                        <ChevronDown size={13} />
                      </>
                    )}
                  </button>
                )}
              </div>
              <div
                ref={artistChipListRef}
                className={`artist-chip-list${!artistBarExpanded ? ' is-collapsed' : ''}${hasArtistOverflow ? ' has-overflow' : ''}`}
                role="group"
                aria-label={
                  categoryFilter === 'etude'
                    ? t.home.artistFilterEtude
                    : categoryFilter === 'modern'
                      ? t.home.artistFilterModern
                      : categoryFilter === 'ost'
                        ? t.home.artistFilterOst
                        : categoryFilter === 'classical'
                          ? t.home.artistFilterClassical
                          : t.home.artistFilterPop
                }
              >
                <button
                  type="button"
                  className={`artist-chip ${artistFilter === 'all' ? 'active' : ''}`}
                  onClick={() => updateFilters({ artist: 'all' })}
                  aria-pressed={artistFilter === 'all'}
                >
                  <span>
                    {categoryFilter === 'etude'
                      ? t.home.allEtudes
                      : categoryFilter === 'modern' ||
                          categoryFilter === 'ost' ||
                          categoryFilter === 'classical'
                        ? t.home.allComposers
                        : t.home.allArtists}
                  </span>
                  <span className="artist-chip-count">{categoryCounts[categoryFilter]}</span>
                </button>
                {artistChipItems.map((a) => {
                  const isActive = artistFilter === a.name;
                  return (
                    <button
                      key={a.name}
                      type="button"
                      className={`artist-chip ${isActive ? 'active' : ''}`}
                      onClick={() =>
                        updateFilters({ artist: isActive ? 'all' : a.name })
                      }
                      aria-pressed={isActive}
                    >
                      <span>{a.label}</span>
                      <span className="artist-chip-count">{a.count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Summary Row */}
          <div ref={resultsTopRef} className="section-header">
            <h2 className="section-title">
              {t.home.repertoireHeading}
              <span className="section-count-pill">
                {orderedCount > PAGE_SIZE
                  ? lang === 'en'
                    ? `Showing ${pageStartIdx + 1}–${pageEndIdx} of ${orderedCount}`
                    : `显示 ${pageStartIdx + 1}–${pageEndIdx} / 共 ${orderedCount} 首`
                  : t.home.showingCount(orderedCount, SONG_CATALOG.length)}
              </span>
            </h2>
            <div className="section-meta">
              <div className="hand-dot-legend">
                <span className="legend-item">
                  <span className="dot dot-lh" />
                  {t.home.lhLegend}
                </span>
                <span className="legend-item">
                  <span className="dot dot-rh" />
                  {t.home.rhLegend}
                </span>
              </div>
            </div>
          </div>

          {isCrossCategoryFallback && (
            <div className="fallback-search-banner" role="status">
              <span>
                {lang === 'en'
                  ? `No matches in current filter — showing ${filteredSongs.length} matches across all songs`
                  : `当前筛选无匹配，已自动在全部曲库中找到 ${filteredSongs.length} 首`}
              </span>
              <button
                type="button"
                className="fallback-clear-btn"
                onClick={handleResetFilters}
              >
                <RotateCcw size={12} />
                {lang === 'en' ? 'Clear filters' : '清除筛选'}
              </button>
            </div>
          )}

          {loadError && (
            <div className="catalog-error-banner" role="alert">
              <span>{loadError}</span>
            </div>
          )}

          {sections.length === 0 ? (
            <div className="empty-catalog-state">
              <p>{t.home.noMatches}</p>
              <button type="button" className="play-cta" onClick={handleResetFilters}>
                <RotateCcw size={13} />
                {t.home.clearFiltersShowAll}
              </button>
            </div>
          ) : (
            <div className="catalog-sections">
              {sections.map((section) => (
                <div key={section.key} className="catalog-section-block">
                  <div className="catalog-section-head">
                    <div className="catalog-section-title-row">
                      <h3 className="catalog-section-title">{section.title}</h3>
                      <span className="catalog-section-count">
                        {t.home.songCountSuffix(section.items.length)}
                      </span>
                    </div>
                    {section.subtitle && (
                      <span className="catalog-section-sub">{section.subtitle}</span>
                    )}
                  </div>

                  <div className="song-grid">
                    {section.items.map((entry) => {
                      const meta = entryMetaMap.get(entry.id);
                      return (
                        <SongCard
                          key={entry.id}
                          entry={entry}
                          estSeconds={meta?.estSeconds ?? getEstimatedSeconds(entry)}
                          aliasLine={meta?.aliasLine ?? ''}
                          lang={lang}
                          enMeta={englishMetaMap?.[entry.id]}
                          playCount={playCounts?.[entry.id]?.count ?? 0}
                          isLoading={loadingSongId === entry.id}
                          disabled={false}
                          onSelectSong={onSelectSong}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {orderedCount > PAGE_SIZE && (
            <nav className="catalog-pagination" aria-label={lang === 'en' ? 'Pagination' : '曲库分页导航'}>
              <div className="pagination-info">
                {t.home.paginationSummary(
                  orderedCount,
                  safePage,
                  totalPages,
                  pageStartIdx + 1,
                  pageEndIdx,
                )}
              </div>
              <div className="pagination-controls">
                <button
                  type="button"
                  className="pagination-btn pagination-nav-btn"
                  disabled={safePage <= 1}
                  onClick={() => handlePageChange(safePage - 1)}
                  aria-label={t.home.prevPage}
                >
                  <ChevronLeft size={14} />
                  <span>{t.home.prevPage}</span>
                </button>

                {pageNumbers.map((token) =>
                  typeof token === 'number' ? (
                    <button
                      key={token}
                      type="button"
                      className={`pagination-btn pagination-page-btn ${token === safePage ? 'active' : ''}`}
                      onClick={() => handlePageChange(token)}
                      aria-current={token === safePage ? 'page' : undefined}
                    >
                      {token}
                    </button>
                  ) : (
                    <span key={token} className="pagination-ellipsis" aria-hidden="true">
                      …
                    </span>
                  ),
                )}

                <button
                  type="button"
                  className="pagination-btn pagination-nav-btn"
                  disabled={safePage >= totalPages}
                  onClick={() => handlePageChange(safePage + 1)}
                  aria-label={t.home.nextPage}
                >
                  <span>{t.home.nextPage}</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            </nav>
          )}
        </section>
        )}

        <footer className="home-footer">
          {isViolin ? (
            <span>{t.violin.footerHint}</span>
          ) : (
            <>
              <span>{t.home.footerPrefix}</span>
              <span className="kbd">A</span>–<span className="kbd">L</span>
              <span>{t.home.footerSuffix}</span>
            </>
          )}
          <span className="home-footer-sep" aria-hidden="true">·</span>
          <a
            className="app-version-tag"
            href={getVersionTagUrl(APP_VERSION, GITHUB_REPO_URL)}
            target="_blank"
            rel="noopener noreferrer"
            title={t.common.versionTitle(APP_VERSION)}
          >
            {APP_VERSION}
          </a>
        </footer>
      </div>
    </div>
  );
};
