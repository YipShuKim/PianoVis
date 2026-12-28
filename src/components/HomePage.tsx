import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Drum,
  Hand,
  Heart,
  Loader2,
  Moon,
  Music,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  DifficultyGrade,
  DifficultyTier,
  PreviewNote,
  SongCatalogEntry,
} from '../types/piano';
import type { ViolinSongCatalogEntry } from '../types/violin';
import type { GuitarSongCatalogEntry } from '../types/guitar';
import type { DrumSongCatalogEntry } from '../types/drums';
import {
  getCachedViolinCatalogModule,
  loadViolinCatalogModule,
} from '../data/violin/violinCatalogLoader';
import {
  getCachedGuitarCatalogModule,
  loadGuitarCatalogModule,
} from '../data/guitar/guitarCatalogLoader';
import {
  getCachedDrumCatalogModule,
  loadDrumCatalogModule,
} from '../data/drums/drumCatalogLoader';
import { useViolinMetaEn } from '../data/violin/violinMetaEnLoader';
import { useGuitarMetaEn } from '../data/guitar/guitarMetaEnLoader';
import { useDrumMetaEn } from '../data/drums/drumMetaEnLoader';
import {
  resolveLocalizedSongTitle,
  useLocalizedCatalog,
  type LocalizedSongCardMeta,
} from '../data/localizedCatalogLoader';
import {
  loadDrumPreviewPack,
  loadGuitarPreviewPack,
  loadViolinPreviewPack,
} from '../utils/songPreviewPack';
import {
  COLLATORS_BY_LANG,
  DEFAULT_HOME_FILTERS,
  buildPianoCatalogMetaMap,
  getEstimatedSeconds,
  isArtistBarCategory,
  orderAltCatalogEntries,
  orderPianoCatalogEntries,
  type CategoryFilter,
  type DifficultyFilter,
  type GroupByMode,
  type HomeFilterState,
  type InstrumentMode,
  type KeyFilter,
  type SongSection,
  type SortByMode,
} from '../utils/catalogOrdering';
import {
  catalogEntryToPlaylistItem,
  importedRecordToPlaylistItem,
  type PlaylistItem,
  type PlaylistSourceInfo,
} from '../utils/playlistQueue';
import {
  ALL_DIFFICULTY_GRADES,
  DIFFICULTY_TIERS,
  formatGradeLabel,
  getDifficultyTier,
  getDifficultyTierLabel,
} from '../utils/difficulty';
import { SONG_CATALOG } from '../data/songCatalog';
import { SongCardFrame, useFavorites } from './FavoriteButton';
import { CollectionSongList } from './CollectionSongList';
import { IosAppBanner, IosAppModal } from './IosAppBanner';
import {
  readIosPromoDismissed,
  saveIosPromoDismissed,
  shouldShowIosAppPromo,
} from '../utils/iosAppPromo';
import { buildComposerAliases, buildComposerFacets, filterFavorites } from '../utils/composerCatalog';
import { extractDisplayArtist } from '../data/songPopularity';
import { PlayCountsMap } from '../utils/playHistory';
import type { ImportedMidiRecord } from '../utils/midiImport';
import type { SongEnglishMeta } from '../data/songMetaEnTypes';
import {
  formatComposerForLang,
  useEnglishSongMeta,
} from '../data/songMetaEnLoader';
import {
  AppLanguage,
  getCategoryBadges,
  getCategoryLabels,
  getDrumCategoryBadges,
  getDrumCategoryLabels,
  getGuitarCategoryBadges,
  getGuitarCategoryLabels,
  getUiText,
  getViolinCategoryBadges,
  getViolinCategoryLabels,
  isChineseLanguage,
  useAppPreferences,
  usesEnglishSongMeta,
} from '../i18n';
import {
  formatKeySignatureShort,
  formatTempoMarking,
  formatTime,
} from '../utils/musicTheory';
import { LanguageSelector } from './LanguageSelector';
import { SongCoverPreview } from './SongCoverPreview';
import { prefetchPageScores, prefetchSingleScore } from '../utils/modulePreload';
import { APP_VERSION, getVersionTagUrl } from '../utils/appVersion';

export {
  DEFAULT_HOME_FILTERS,
  type CategoryFilter,
  type DifficultyFilter,
  type GroupByMode,
  type HomeFilterState,
  type InstrumentMode,
  type KeyFilter,
  type SortByMode,
};

const PAGE_SIZE = 100;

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
  importedSongs?: ImportedMidiRecord[];
  onImportMidiFiles?: (files: FileList | File[]) => void | Promise<void>;
  onSelectImportedSong?: (
    record: ImportedMidiRecord,
    playlistContext?: { items: PlaylistItem[]; source: PlaylistSourceInfo },
  ) => void;
  onDeleteImportedSong?: (id: string) => void;
  onSelectSong: (
    entry: SongCatalogEntry,
    playlistContext?: { items: PlaylistItem[]; source: PlaylistSourceInfo },
  ) => void;
  onSelectViolinSong?: (
    entry: ViolinSongCatalogEntry,
    playlistContext?: { items: PlaylistItem[]; source: PlaylistSourceInfo },
  ) => void;
  onSelectGuitarSong?: (
    entry: GuitarSongCatalogEntry,
    playlistContext?: { items: PlaylistItem[]; source: PlaylistSourceInfo },
  ) => void;
  onSelectDrumSong?: (
    entry: DrumSongCatalogEntry,
    playlistContext?: { items: PlaylistItem[]; source: PlaylistSourceInfo },
  ) => void;
}

const GITHUB_REPO_URL = 'https://github.com/ypwhs/PianoVis';

const CATEGORY_TABS: { value: CategoryFilter }[] = [
  { value: 'all' },
  { value: 'beginner' },
  { value: 'etude' },
  { value: 'classical' },
  { value: 'modern' },
  { value: 'ost' },
  { value: 'pop' },
];

const GROUP_MODE_OPTIONS: { value: GroupByMode }[] = [
  { value: 'none' },
  { value: 'category' },
  { value: 'difficulty' },
  { value: 'key' },
  { value: 'artist' },
];

const DEFAULT_FAVORITE_FILTERS: NonNullable<HomeFilterState['favorites']> = {
  artist: '', searchQuery: '', sortBy: 'popular',
};

const SORT_OPTIONS: { value: SortByMode }[] = [
  { value: 'popular' },
  { value: 'difficulty-asc' },
  { value: 'difficulty-desc' },
  { value: 'duration-asc' },
  { value: 'duration-desc' },
  { value: 'bpm-desc' },
  { value: 'title' },
];

const TIER_COLOR_BY_ID: Readonly<Record<DifficultyTier, 'emerald' | 'sky' | 'amber' | 'rose'>> = {
  beginner: 'emerald',
  intermediate: 'sky',
  advanced: 'amber',
  virtuoso: 'rose',
};

const KEY_CHIPS: { value: KeyFilter }[] = [
  { value: 'all' },
  { value: 'natural' },
  { value: 'sharp' },
  { value: 'flat' },
];

const CJK_RE = /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/;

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

function uniqueTags(items: readonly string[]): string[] {
  return Array.from(new Set(items.filter(Boolean)));
}

interface SongCardProps {
  entry: SongCatalogEntry;
  estSeconds: number;
  aliasLine: string;
  lang: AppLanguage;
  enMeta?: SongEnglishMeta;
  localizedMeta?: LocalizedSongCardMeta;
  playCount: number;
  isLoading: boolean;
  disabled: boolean;
  onSelectSong: (entry: SongCatalogEntry) => void;
}

const SongCard: React.FC<SongCardProps> = React.memo(
  ({
    entry,
    estSeconds,
    aliasLine,
    lang,
    enMeta,
    localizedMeta,
    playCount,
    isLoading,
    disabled,
    onSelectSong,
  }) => {
    const t = getUiText(lang);
    const isZh = isChineseLanguage(lang);
    const useEnMeta = usesEnglishSongMeta(lang);
    const keyLabel = formatKeySignatureShort(entry.keySignature, lang);
    const tempoLabel = formatTempoMarking(entry.tempoMarking, lang);
    const badgeLabel = getCategoryBadges(lang)[entry.category];
    const diffLabel = formatGradeLabel(entry.difficulty, lang, 'short');
    const tierColor = TIER_COLOR_BY_ID[getDifficultyTier(entry.difficulty)];
    const primaryTitle =
      localizedMeta?.t || (isZh ? entry.titleZh : entry.titleEn || entry.titleZh);
    const secondaryTitle =
      entry.titleEn &&
      (isZh ||
        (Boolean(localizedMeta?.t) &&
          localizedMeta!.t!.trim().toLowerCase() !==
            entry.titleEn.trim().toLowerCase()))
        ? entry.titleEn
        : '';
    const displayComposer =
      localizedMeta?.c || formatComposerForLang(entry.composer, lang);
    const displayAliasLine = localizedMeta
      ? localizedMeta.o ?? ''
      : useEnMeta
        ? enMeta?.catalogOpus && !CJK_RE.test(enMeta.catalogOpus)
          ? enMeta.catalogOpus
          : ''
        : aliasLine;
    const displayDesc = localizedMeta?.d
      ? localizedMeta.d
      : useEnMeta
        ? enMeta?.description ?? (!CJK_RE.test(entry.description) ? entry.description : '')
        : entry.description;
    const displayFocus = localizedMeta
      ? localizedMeta.f ?? []
      : useEnMeta
        ? enMeta?.techniqueFocus ?? []
        : entry.techniqueFocus;

    return (<SongCardFrame instrument="piano" id={entry.id}>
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
        <div className="song-card-surface">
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
          <span className="meta-chip" title={t.visualizer.timeShort}>
            {entry.timeSignature.numerator}/{entry.timeSignature.denominator}
          </span>
          <span
            className="meta-chip"
            style={{ whiteSpace: 'normal', lineHeight: 1.25 }}
            title={`${entry.bpm} BPM · ${tempoLabel}`}
          >
            <Activity size={11} opacity={0.8} style={{ flexShrink: 0 }} />
            {entry.bpm} BPM · {tempoLabel}
          </span>
        </div>

        <p className="song-desc">{displayDesc}</p>

        {uniqueTags(displayFocus).length > 0 && (
          <div className="song-focus-row">
            {uniqueTags(displayFocus).map((tag) => (
              <span key={tag} className="focus-tag">
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="song-card-footer">
          <span className="song-note-count">
            {t.home.noteEvents(entry.noteCount)}
            {playCount > 0 && (
              <span
                className="song-play-count"
                title={t.home.playCountBadge(playCount)}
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
        </div>
      </button>
    </SongCardFrame>);
  },
);

SongCard.displayName = 'SongCard';

const VIOLIN_PAGE_SIZE = 48;

interface ViolinSongCardProps {
  entry: ViolinSongCatalogEntry;
  previewNotes?: PreviewNote[];
  detailedIntroEn?: string;
  localizedMeta?: LocalizedSongCardMeta;
  lang: AppLanguage;
  playCount: number;
  isLoading: boolean;
  onSelect: (entry: ViolinSongCatalogEntry) => void;
}

const ViolinSongCard: React.FC<ViolinSongCardProps> = React.memo(
  ({
    entry,
    previewNotes,
    detailedIntroEn,
    localizedMeta,
    lang,
    playCount,
    isLoading,
    onSelect,
  }) => {
    const t = getUiText(lang);
    const isZh = isChineseLanguage(lang);
    const useEnMeta = usesEnglishSongMeta(lang);
    const estSeconds = (entry.totalBeats / Math.max(1, entry.bpm)) * 60;
    const keyLabel = formatKeySignatureShort(entry.keySignature, lang);
    const tempoLabel = formatTempoMarking(entry.tempoMarking, lang);
    const badgeLabel = getViolinCategoryBadges(lang)[entry.category];
    const diffLabel = formatGradeLabel(entry.difficulty, lang, 'short');
    const tierColor = TIER_COLOR_BY_ID[getDifficultyTier(entry.difficulty)];
    const primaryTitle =
      localizedMeta?.t || (isZh ? entry.titleZh : entry.titleEn || entry.titleZh);
    const secondaryTitle =
      entry.titleEn &&
      (isZh ||
        (Boolean(localizedMeta?.t) &&
          localizedMeta!.t!.trim().toLowerCase() !==
            entry.titleEn.trim().toLowerCase()))
        ? entry.titleEn
        : '';
    const displayComposer =
      localizedMeta?.c || formatComposerForLang(entry.composer, lang);
    const enIntro = detailedIntroEn ?? entry.detailedIntroEn ?? '';
    const displayDesc = localizedMeta?.d
      ? localizedMeta.d
      : useEnMeta
        ? enIntro.split('\n')[0] || (!CJK_RE.test(entry.description) ? entry.description : '')
        : entry.description;

    const previewAdapter = useMemo(
      () =>
        ({
          ...entry,
          previewNotes: previewNotes ?? entry.previewNotes,
        }) as unknown as SongCatalogEntry,
      [entry, previewNotes],
    );

    return (<SongCardFrame instrument="violin" id={entry.id}>
      <button
        type="button"
        className={`song-card ${isLoading ? 'is-loading' : ''}`}
        style={{ '--card-accent': entry.accentColor } as React.CSSProperties}
        onClick={() => onSelect(entry)}
      >
        <div className="song-card-surface">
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
          <span className="meta-chip" title={t.visualizer.timeShort}>
            {entry.timeSignature.numerator}/{entry.timeSignature.denominator}
          </span>
          <span
            className="meta-chip"
            style={{ whiteSpace: 'normal', lineHeight: 1.25 }}
            title={`${entry.bpm} BPM · ${tempoLabel}`}
          >
            <Activity size={11} opacity={0.8} style={{ flexShrink: 0 }} />
            {entry.bpm} BPM · {tempoLabel}
          </span>
        </div>

        <p className="song-desc">{displayDesc}</p>

        {(() => {
          const hasPoly = (entry.chordCount ?? 0) > 0 || (entry.maxPolyphony ?? 1) >= 2;
          const tags = uniqueTags(
            localizedMeta
              ? localizedMeta.f ?? []
              : useEnMeta
                ? entry.techniqueFocus.filter((tag) => !CJK_RE.test(tag))
                : entry.techniqueFocus,
          );
          if (!hasPoly && tags.length === 0) return null;
          return (
            <div className="song-focus-row">
              {hasPoly && (
                <span
                  className="violin-poly-badge"
                  title={t.home.violinPolyTooltip(
                    entry.chordCount ?? 0,
                    entry.maxPolyphony ?? 2,
                  )}
                >
                  {t.violin.polyChordBadge(entry.maxPolyphony ?? 2)}
                </span>
              )}
              {tags.map((tag) => (
                <span key={tag} className="focus-tag">
                  {tag}
                </span>
              ))}
            </div>
          );
        })()}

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
        </div>
      </button>
    </SongCardFrame>);
  },
);

ViolinSongCard.displayName = 'ViolinSongCard';

interface GuitarSongCardProps {
  entry: GuitarSongCatalogEntry;
  previewNotes?: PreviewNote[];
  detailedIntroEn?: string;
  localizedMeta?: LocalizedSongCardMeta;
  lang: AppLanguage;
  playCount: number;
  isLoading: boolean;
  onSelect: (entry: GuitarSongCatalogEntry) => void;
}

const GuitarSongCard: React.FC<GuitarSongCardProps> = React.memo(
  ({
    entry,
    previewNotes,
    detailedIntroEn,
    localizedMeta,
    lang,
    playCount,
    isLoading,
    onSelect,
  }) => {
    const t = getUiText(lang);
    const isZh = isChineseLanguage(lang);
    const useEnMeta = usesEnglishSongMeta(lang);
    const estSeconds = (entry.totalBeats / Math.max(1, entry.bpm)) * 60;
    const keyLabel = formatKeySignatureShort(entry.keySignature, lang);
    const tempoLabel = formatTempoMarking(entry.tempoMarking, lang);
    const badgeLabel = getGuitarCategoryBadges(lang)[entry.category];
    const diffLabel = formatGradeLabel(entry.difficulty, lang, 'short');
    const tierColor = TIER_COLOR_BY_ID[getDifficultyTier(entry.difficulty)];
    const primaryTitle =
      localizedMeta?.t || (isZh ? entry.titleZh : entry.titleEn || entry.titleZh);
    const secondaryTitle =
      entry.titleEn &&
      (isZh ||
        (Boolean(localizedMeta?.t) &&
          localizedMeta!.t!.trim().toLowerCase() !==
            entry.titleEn.trim().toLowerCase()))
        ? entry.titleEn
        : '';
    const displayComposer =
      localizedMeta?.c || formatComposerForLang(entry.composer, lang);
    const enIntro = detailedIntroEn ?? entry.detailedIntroEn ?? '';
    const displayDesc = localizedMeta?.d
      ? localizedMeta.d
      : useEnMeta
        ? enIntro.split('\n')[0] || (!CJK_RE.test(entry.description) ? entry.description : '')
        : entry.description;
    const displayTags = localizedMeta
      ? localizedMeta.f ?? []
      : useEnMeta
        ? entry.techniqueFocus.filter((tag) => !CJK_RE.test(tag))
        : entry.techniqueFocus;
    const hasBarreCue =
      entry.techniqueFocus.some((tag) => /横按|barre/i.test(tag)) ||
      (entry.maxPolyphony ?? 1) >= 5;

    const previewAdapter = useMemo(
      () =>
        ({
          ...entry,
          previewNotes: previewNotes ?? entry.previewNotes,
        }) as unknown as SongCatalogEntry,
      [entry, previewNotes],
    );

    return (<SongCardFrame instrument="guitar" id={entry.id}>
      <button
        type="button"
        className={`song-card ${isLoading ? 'is-loading' : ''}`}
        style={{ '--card-accent': entry.accentColor } as React.CSSProperties}
        onClick={() => onSelect(entry)}
      >
        <div className="song-card-surface">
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
          <span className={`cat-pill cat-guitar-${entry.category}`}>{badgeLabel}</span>
        </div>
        {secondaryTitle && <div className="song-title-en">{secondaryTitle}</div>}
        <div className="song-composer">{displayComposer}</div>

        <div className="song-meta-chips">
          <span className="meta-chip" title={keyLabel}>
            {keyLabel}
          </span>
          <span className="meta-chip" title={t.visualizer.timeShort}>
            {entry.timeSignature.numerator}/{entry.timeSignature.denominator}
          </span>
          <span
            className="meta-chip"
            style={{ whiteSpace: 'normal', lineHeight: 1.25 }}
            title={`${entry.bpm} BPM · ${tempoLabel}`}
          >
            <Activity size={11} opacity={0.8} style={{ flexShrink: 0 }} />
            {entry.bpm} BPM · {tempoLabel}
          </span>
        </div>

        <p className="song-desc">{displayDesc}</p>

        {(() => {
          const tags = uniqueTags(displayTags);
          const showBarreBadge =
            hasBarreCue && !tags.some((tag) => /横按|barre/i.test(tag));
          const hasBadges =
            (entry.chordCount ?? 0) > 0 ||
            (entry.maxPolyphony ?? 1) >= 5 ||
            showBarreBadge;
          if (!hasBadges && tags.length === 0) return null;
          return (
            <div className="song-focus-row">
              {(entry.chordCount ?? 0) > 0 && (
                <span
                  className="guitar-poly-badge"
                  title={t.home.guitarChordTooltip(
                    entry.chordCount ?? 0,
                    entry.maxPolyphony ?? 2,
                  )}
                >
                  {t.guitar.chordBadgeCount(entry.chordCount ?? 0)}
                </span>
              )}
              {(entry.maxPolyphony ?? 1) >= 5 && (
                <span className="guitar-poly-badge is-chord-span">
                  {t.guitar.polyChordBadge(entry.maxPolyphony ?? 6)}
                </span>
              )}
              {showBarreBadge && (
                <span className="guitar-barre-badge">{t.guitar.barreCue}</span>
              )}
              {tags.map((tag) => (
                <span key={tag} className="focus-tag">
                  {tag}
                </span>
              ))}
            </div>
          );
        })()}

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
        </div>
      </button>
    </SongCardFrame>);
  },
);

GuitarSongCard.displayName = 'GuitarSongCard';

interface DrumSongCardProps {
  entry: DrumSongCatalogEntry;
  previewNotes?: PreviewNote[];
  detailedIntroEn?: string;
  localizedMeta?: LocalizedSongCardMeta;
  lang: AppLanguage;
  playCount: number;
  isLoading: boolean;
  onSelect: (entry: DrumSongCatalogEntry) => void;
}

const DrumSongCard: React.FC<DrumSongCardProps> = React.memo(
  ({
    entry,
    previewNotes,
    detailedIntroEn,
    localizedMeta,
    lang,
    playCount,
    isLoading,
    onSelect,
  }) => {
    const t = getUiText(lang);
    const isZh = isChineseLanguage(lang);
    const useEnMeta = usesEnglishSongMeta(lang);
    const estSeconds = (entry.totalBeats / Math.max(1, entry.bpm)) * 60;
    const tempoLabel = formatTempoMarking(entry.tempoMarking, lang);
    const badgeLabel = getDrumCategoryBadges(lang)[entry.category];
    const diffLabel = formatGradeLabel(entry.difficulty, lang, 'short');
    const tierColor = TIER_COLOR_BY_ID[getDifficultyTier(entry.difficulty)];
    const primaryTitle =
      localizedMeta?.t || (isZh ? entry.titleZh : entry.titleEn || entry.titleZh);
    const secondaryTitle =
      entry.titleEn &&
      (isZh ||
        (Boolean(localizedMeta?.t) &&
          localizedMeta!.t!.trim().toLowerCase() !==
            entry.titleEn.trim().toLowerCase()))
        ? entry.titleEn
        : '';
    const displayComposer =
      localizedMeta?.c || formatComposerForLang(entry.composer, lang);
    const enIntro = detailedIntroEn ?? '';
    const displayDesc = localizedMeta?.d
      ? localizedMeta.d
      : useEnMeta
        ? enIntro.split('\n')[0] || (!CJK_RE.test(entry.description) ? entry.description : '')
        : entry.description;
    const displayTags = localizedMeta
      ? localizedMeta.f ?? []
      : useEnMeta
        ? entry.techniqueFocus.filter((tag) => !CJK_RE.test(tag))
        : entry.techniqueFocus;
    const displayGroove = localizedMeta?.g || entry.grooveStyle;

    const previewAdapter = useMemo(
      () =>
        ({
          ...entry,
          previewNotes: previewNotes ?? entry.previewNotes,
        }) as unknown as SongCatalogEntry,
      [entry, previewNotes],
    );

    return (<SongCardFrame instrument="drums" id={entry.id}>
      <button
        type="button"
        className={`song-card ${isLoading ? 'is-loading' : ''}`}
        style={{ '--card-accent': entry.accentColor } as React.CSSProperties}
        onClick={() => onSelect(entry)}
      >
        <div className="song-card-surface">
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
            <span className={`cat-pill cat-drums-${entry.category}`}>{badgeLabel}</span>
          </div>
          {secondaryTitle && <div className="song-title-en">{secondaryTitle}</div>}
          <div className="song-composer">{displayComposer}</div>

          <div className="song-meta-chips">
            <span className="meta-chip" title={t.visualizer.timeShort}>
              {entry.timeSignature.numerator}/{entry.timeSignature.denominator}
            </span>
            <span
              className="meta-chip"
              style={{ whiteSpace: 'normal', lineHeight: 1.25 }}
              title={`${entry.bpm} BPM · ${tempoLabel}`}
            >
              <Activity size={11} opacity={0.8} style={{ flexShrink: 0 }} />
              {entry.bpm} BPM · {tempoLabel}
            </span>
            {displayGroove && (
              <span className="drum-groove-badge">{displayGroove}</span>
            )}
          </div>

          <p className="song-desc">{displayDesc}</p>

          {(() => {
            const tags = uniqueTags(displayTags);
            if (!entry.hasBackingTrack && tags.length === 0) return null;
            return (
              <div className="song-focus-row">
                {entry.hasBackingTrack && (
                  <span className="drum-backing-badge">
                    {t.drums.backingTrackBadge}
                  </span>
                )}
                {tags.map((tag) => (
                  <span key={tag} className="focus-tag">
                    {tag}
                  </span>
                ))}
              </div>
            );
          })()}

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
        </div>
      </button>
    </SongCardFrame>);
  },
);

DrumSongCard.displayName = 'DrumSongCard';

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
  importedSongs = [],
  onImportMidiFiles,
  onSelectImportedSong,
  onDeleteImportedSong,
  onSelectSong,
  onSelectViolinSong,
  onSelectGuitarSong,
  onSelectDrumSong,
}) => {
  const isViolin = instrument === 'violin';
  const isGuitar = instrument === 'guitar';
  const isDrums = instrument === 'drums';
  const isAltInstrument = isViolin || isGuitar || isDrums;

  const [violinCatalog, setViolinCatalog] = useState<ViolinSongCatalogEntry[] | null>(
    () => getCachedViolinCatalogModule()?.VIOLIN_CATALOG ?? null,
  );
  useEffect(() => {
    if (!isViolin || violinCatalog !== null) return;
    let cancelled = false;
    void loadViolinCatalogModule().then((mod) => {
      if (!cancelled) setViolinCatalog(mod.VIOLIN_CATALOG);
    });
    return () => {
      cancelled = true;
    };
  }, [isViolin, violinCatalog]);

  const [violinPreviewMap, setViolinPreviewMap] = useState<Map<string, PreviewNote[]> | null>(null);
  useEffect(() => {
    if (!isViolin || violinPreviewMap !== null) return;
    let cancelled = false;
    void loadViolinPreviewPack().then((map) => {
      if (!cancelled) setViolinPreviewMap(map);
    });
    return () => {
      cancelled = true;
    };
  }, [isViolin, violinPreviewMap]);

  const [guitarCatalog, setGuitarCatalog] = useState<GuitarSongCatalogEntry[] | null>(
    () => getCachedGuitarCatalogModule()?.GUITAR_CATALOG ?? null,
  );
  useEffect(() => {
    if (!isGuitar || guitarCatalog !== null) return;
    let cancelled = false;
    void loadGuitarCatalogModule().then((mod) => {
      if (!cancelled) setGuitarCatalog(mod.GUITAR_CATALOG);
    });
    return () => {
      cancelled = true;
    };
  }, [isGuitar, guitarCatalog]);

  const [guitarPreviewMap, setGuitarPreviewMap] = useState<Map<string, PreviewNote[]> | null>(null);
  useEffect(() => {
    if (!isGuitar || guitarPreviewMap !== null) return;
    let cancelled = false;
    void loadGuitarPreviewPack().then((map) => {
      if (!cancelled) setGuitarPreviewMap(map);
    });
    return () => {
      cancelled = true;
    };
  }, [isGuitar, guitarPreviewMap]);

  const [drumCatalog, setDrumCatalog] = useState<DrumSongCatalogEntry[] | null>(
    () => getCachedDrumCatalogModule()?.DRUM_SONG_CATALOG ?? null,
  );
  useEffect(() => {
    if (!isDrums || drumCatalog !== null) return;
    let cancelled = false;
    void loadDrumCatalogModule().then((mod) => {
      if (!cancelled) setDrumCatalog(mod.DRUM_SONG_CATALOG);
    });
    return () => {
      cancelled = true;
    };
  }, [isDrums, drumCatalog]);

  const [drumPreviewMap, setDrumPreviewMap] = useState<Map<string, PreviewNote[]> | null>(null);
  useEffect(() => {
    if (!isDrums || drumPreviewMap !== null) return;
    let cancelled = false;
    void loadDrumPreviewPack().then((map) => {
      if (!cancelled) setDrumPreviewMap(map);
    });
    return () => {
      cancelled = true;
    };
  }, [isDrums, drumPreviewMap]);

  const { lang, theme, toggleTheme } = useAppPreferences();
  const localizedCatalog = useLocalizedCatalog(lang, instrument);
  const englishMetaMap = useEnglishSongMeta(isAltInstrument ? 'zh-Hans' : lang);
  const violinMetaEn = useViolinMetaEn(isViolin ? lang : 'zh-Hans');
  const guitarMetaEn = useGuitarMetaEn(isGuitar ? lang : 'zh-Hans');
  const drumMetaEn = useDrumMetaEn(isDrums ? lang : 'zh-Hans');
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
        !isArtistBarCategory(next.category)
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

  const entryMetaMap = useMemo(
    () =>
      buildPianoCatalogMetaMap(SONG_CATALOG, {
        formatComposerEn: (composer) => formatComposerForLang(composer, 'en'),
      }),
    [],
  );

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

  const showArtistBar = isArtistBarCategory(categoryFilter);

  // Collapse artist/composer bar to 2 rows whenever category changes
  useEffect(() => {
    setArtistBarExpanded(false);
  }, [categoryFilter]);

  const artistChipItems = useMemo(() => {
    if (!showArtistBar) return [];
    const counts = new Map<string, { count: number; sampleComposer: string; locLabel?: string }>();
    for (const entry of SONG_CATALOG) {
      if (entry.category !== categoryFilter) continue;
      const artist = entryMetaMap.get(entry.id)?.artist ?? extractDisplayArtist(entry.composer);
      const locComposer = localizedCatalog?.[entry.id]?.c;
      const prev = counts.get(artist);
      if (prev) {
        prev.count += 1;
        if (!prev.locLabel && locComposer) prev.locLabel = locComposer;
      } else {
        counts.set(artist, { count: 1, sampleComposer: entry.composer, locLabel: locComposer });
      }
    }
    const collator = COLLATORS_BY_LANG[lang];
    const isZh = isChineseLanguage(lang);
    return [...counts.entries()]
      .map(([name, info]) => ({
        name,
        label: info.locLabel || (isZh ? name : formatComposerForLang(info.sampleComposer, lang)),
        count: info.count,
      }))
      .sort((a, b) => b.count - a.count || collator.compare(a.label, b.label));
  }, [entryMetaMap, categoryFilter, showArtistBar, lang, localizedCatalog]);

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

  const pianoOrdering = useMemo(
    () =>
      orderPianoCatalogEntries(
        SONG_CATALOG,
        activeFilters,
        playCounts,
        lang,
        entryMetaMap,
        localizedCatalog,
      ),
    [activeFilters, playCounts, lang, entryMetaMap, localizedCatalog],
  );
  const {
    filteredSongs,
    isCrossCategoryFallback,
    sections: allSections,
    orderedSongs: orderedPianoSongs,
  } = pianoOrdering;

  const orderedCount = filteredSongs.length;
  const totalPages = Math.max(1, Math.ceil(orderedCount / PAGE_SIZE));
  const safePage = Math.max(
    1,
    Math.min(totalPages, Number.isFinite(requestedPage) ? Math.floor(requestedPage) : 1),
  );
  const pageStartIdx = (safePage - 1) * PAGE_SIZE;
  const pageEndIdx = Math.min(orderedCount, pageStartIdx + PAGE_SIZE);

  const flatPagedSongs = useMemo<SongCatalogEntry[]>(() => {
    if (groupBy !== 'none') return [];
    return orderedPianoSongs.slice(pageStartIdx, pageEndIdx);
  }, [groupBy, orderedPianoSongs, pageStartIdx, pageEndIdx]);

  const sections = useMemo<SongSection[]>(() => {
    if (groupBy === 'none') return [];
    if (orderedCount <= PAGE_SIZE) return allSections;
    const pageIds = new Set<string>(
      orderedPianoSongs.slice(pageStartIdx, pageEndIdx).map((item) => item.id),
    );
    return allSections
      .map((sec) => ({
        ...sec,
        items: sec.items.filter((item) => pageIds.has(item.id)),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [groupBy, allSections, orderedCount, orderedPianoSongs, pageStartIdx, pageEndIdx]);

  const pageScoreUrls = useMemo<string[]>(() => {
    const seen = new Set<string>();
    const urls: string[] = [];
    if (groupBy === 'none') {
      for (const item of flatPagedSongs) {
        if (!item.scoreUrl || seen.has(item.scoreUrl)) continue;
        seen.add(item.scoreUrl);
        urls.push(item.scoreUrl);
        if (urls.length >= PAGE_SIZE) return urls;
      }
      return urls;
    }
    for (const sec of sections) {
      for (const item of sec.items) {
        if (!item.scoreUrl || seen.has(item.scoreUrl)) continue;
        seen.add(item.scoreUrl);
        urls.push(item.scoreUrl);
        if (urls.length >= PAGE_SIZE) return urls;
      }
    }
    return urls;
  }, [groupBy, flatPagedSongs, sections]);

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

  const hasActiveFilters =
    categoryFilter !== 'all' ||
    difficultyFilter !== 'all' ||
    keyFilter !== 'all' ||
    artistFilter !== 'all' ||
    sortBy !== 'popular' ||
    groupBy !== 'none' ||
    query.trim().length > 0;

  const drawerActiveCount =
    (difficultyFilter !== 'all' ? 1 : 0) +
    (keyFilter !== 'all' ? 1 : 0) +
    (sortBy !== 'popular' ? 1 : 0) +
    (groupBy !== 'none' ? 1 : 0);

  const handleResetFilters = useCallback(() => {
    if (onFiltersChange) onFiltersChange(DEFAULT_HOME_FILTERS);
    else setLocalFilters(DEFAULT_HOME_FILTERS);
  }, [onFiltersChange]);

  // Unified non-piano instrument catalog filtering (Violin, Guitar & Drums share HomeFilterState)
  const altCatalogList: (ViolinSongCatalogEntry | GuitarSongCatalogEntry | DrumSongCatalogEntry)[] = isViolin
    ? (violinCatalog ?? [])
    : isGuitar
      ? (guitarCatalog ?? [])
      : isDrums
        ? (drumCatalog ?? [])
        : [];

  const { ids, isFavorite, onToggleFavorite } = useFavorites(instrument);
  const [iosPromoDismissed, setIosPromoDismissed] = useState<boolean>(() =>
    readIosPromoDismissed(),
  );
  const [iosAppModalOpen, setIosAppModalOpen] = useState(false);
  const showIosAppBanner = useMemo(
    () => shouldShowIosAppPromo({ dismissed: iosPromoDismissed }),
    [iosPromoDismissed],
  );
  const handleDismissIosPromo = useCallback(() => {
    saveIosPromoDismissed();
    setIosPromoDismissed(true);
  }, []);
  const favoriteFilters = activeFilters.favorites;
  const favoriteSongs = useMemo(() => {
    if (!ids.length) return [];
    const saved = new Set(ids);
    const items = isAltInstrument
      ? altCatalogList.filter((entry) => saved.has(entry.id)).map((entry) => ({
          ...catalogEntryToPlaylistItem(entry, instrument), popularityScore: entry.popularityScore,
        }))
      : SONG_CATALOG.filter((entry) => saved.has(entry.id)).map((entry) => ({
          ...catalogEntryToPlaylistItem(entry, 'piano'), popularityScore: entryMetaMap.get(entry.id)?.popularity,
        }));
    const local = isAltInstrument ? [] : importedSongs.filter((item) => saved.has(item.id)).map(importedRecordToPlaylistItem);
    const byId = new Map([...items, ...local].map((song) => [song.id, song]));
    return ids.flatMap((id) => byId.get(id) ?? []);
  }, [ids, instrument, isAltInstrument, altCatalogList, importedSongs, entryMetaMap]);
  const aliases = useMemo(() => buildComposerAliases(favoriteSongs), [favoriteSongs]);
  const facets = useMemo(() => buildComposerFacets(favoriteSongs, lang, localizedCatalog, aliases),
    [favoriteSongs, lang, localizedCatalog, aliases]);
  // 取消某位作者的最后一首收藏后，保留搜索与排序，显示其他作者的收藏。
  const favorites = favoriteFilters?.artist && !facets.some((facet) => facet.key === favoriteFilters.artist)
    ? { ...favoriteFilters, artist: '' } : favoriteFilters;
  const matchingFavorites = useMemo(() => favorites
    ? filterFavorites(favoriteSongs, favorites, lang, playCounts, localizedCatalog, aliases)
    : favoriteSongs, [favoriteSongs, favorites, lang, playCounts, localizedCatalog, aliases]);
  const setFavoritesView = (next?: HomeFilterState['favorites']) => {
    updateFilters({ favorites: next });
    if (Boolean(favorites) !== Boolean(next)) pageRef.current?.scrollTo(0, 0);
  };
  const selectFavorite = (item: PlaylistItem) => {
    const source: PlaylistSourceInfo = {
      ...DEFAULT_HOME_FILTERS,
      kind: 'favorites',
      instrument,
      artist: facets.find((facet) => facet.key === favorites?.artist)?.displayName ?? 'all',
      sortBy: favorites?.sortBy ?? 'popular',
      searchQuery: favorites?.searchQuery ?? '',
    };
    const context = { items: matchingFavorites, source };
    if (item.isImported) {
      const record = importedSongs.find((record) => record.id === item.id);
      if (record) onSelectImportedSong?.(record, context);
    } else if (isAltInstrument) {
      const entry = altCatalogList.find((entry) => entry.id === item.id);
      if (entry?.instrument === 'violin') onSelectViolinSong?.(entry, context);
      if (entry?.instrument === 'guitar') onSelectGuitarSong?.(entry, context);
      if (entry?.instrument === 'drums') onSelectDrumSong?.(entry, context);
    } else {
      const entry = SONG_CATALOG.find((entry) => entry.id === item.id);
      if (entry) onSelectSong(entry, context);
    }
  };

  const altCategoryCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      all: altCatalogList.length,
      beginner: 0,
      etude: 0,
      classical: 0,
      modern: 0,
      ost: 0,
      pop: 0,
    };
    for (const item of altCatalogList) {
      counts[item.category] = (counts[item.category] ?? 0) + 1;
    }
    return counts;
  }, [altCatalogList]);

  const altArtistChips = useMemo(() => {
    if (!isAltInstrument || !showArtistBar) return [];
    const map = new Map<string, { name: string; label: string; count: number; hasLoc?: boolean }>();
    for (const entry of altCatalogList) {
      if (entry.category !== categoryFilter) continue;
      const key = extractDisplayArtist(entry.composer);
      if (!key) continue;
      const locComposer = localizedCatalog?.[entry.id]?.c;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        if (!existing.hasLoc && locComposer) {
          existing.label = locComposer;
          existing.hasLoc = true;
        }
      } else {
        map.set(key, {
          name: key,
          label: locComposer || formatComposerForLang(key, lang),
          count: 1,
          hasLoc: Boolean(locComposer),
        });
      }
    }
    const collator = COLLATORS_BY_LANG[lang];
    return Array.from(map.values()).sort(
      (a, b) => b.count - a.count || collator.compare(a.label, b.label),
    );
  }, [isAltInstrument, showArtistBar, altCatalogList, categoryFilter, lang, localizedCatalog]);

  const filteredAltSongs = useMemo(() => {
    if (!isAltInstrument) return [];
    return orderAltCatalogEntries(
      altCatalogList,
      activeFilters,
      playCounts,
      lang,
      localizedCatalog,
    );
  }, [isAltInstrument, altCatalogList, activeFilters, playCounts, lang, localizedCatalog]);

  const handleSelectPianoWithQueue = useCallback(
    (entry: SongCatalogEntry) => {
      const source: PlaylistSourceInfo = {
        instrument: 'piano',
        category: categoryFilter,
        artist: artistFilter,
        difficulty: difficultyFilter,
        keyFilter,
        sortBy,
        groupBy,
        searchQuery: query,
        isCrossCategoryFallback,
      };
      const items = orderedPianoSongs.map((item) => catalogEntryToPlaylistItem(item, 'piano'));
      onSelectSong(entry, { items, source });
    },
    [
      onSelectSong,
      orderedPianoSongs,
      categoryFilter,
      artistFilter,
      difficultyFilter,
      keyFilter,
      sortBy,
      groupBy,
      query,
      isCrossCategoryFallback,
    ],
  );

  const handleSelectViolinWithQueue = useCallback(
    (entry: ViolinSongCatalogEntry) => {
      if (!onSelectViolinSong) return;
      const source: PlaylistSourceInfo = {
        instrument: 'violin',
        category: categoryFilter,
        artist: artistFilter,
        difficulty: difficultyFilter,
        keyFilter,
        sortBy,
        groupBy: 'none',
        searchQuery: query,
      };
      const items = filteredAltSongs.map((item) => catalogEntryToPlaylistItem(item, 'violin'));
      onSelectViolinSong(entry, { items, source });
    },
    [
      onSelectViolinSong,
      filteredAltSongs,
      categoryFilter,
      artistFilter,
      difficultyFilter,
      keyFilter,
      sortBy,
      query,
    ],
  );

  const handleSelectGuitarWithQueue = useCallback(
    (entry: GuitarSongCatalogEntry) => {
      if (!onSelectGuitarSong) return;
      const source: PlaylistSourceInfo = {
        instrument: 'guitar',
        category: categoryFilter,
        artist: artistFilter,
        difficulty: difficultyFilter,
        keyFilter,
        sortBy,
        groupBy: 'none',
        searchQuery: query,
      };
      const items = filteredAltSongs.map((item) => catalogEntryToPlaylistItem(item, 'guitar'));
      onSelectGuitarSong(entry, { items, source });
    },
    [
      onSelectGuitarSong,
      filteredAltSongs,
      categoryFilter,
      artistFilter,
      difficultyFilter,
      keyFilter,
      sortBy,
      query,
    ],
  );

  const handleSelectDrumWithQueue = useCallback(
    (entry: DrumSongCatalogEntry) => {
      if (!onSelectDrumSong) return;
      const source: PlaylistSourceInfo = {
        instrument: 'drums',
        category: categoryFilter,
        artist: artistFilter,
        difficulty: difficultyFilter,
        keyFilter,
        sortBy,
        groupBy: 'none',
        searchQuery: query,
      };
      const items = filteredAltSongs.map((item) => catalogEntryToPlaylistItem(item, 'drums'));
      onSelectDrumSong(entry, { items, source });
    },
    [
      onSelectDrumSong,
      filteredAltSongs,
      categoryFilter,
      artistFilter,
      difficultyFilter,
      keyFilter,
      sortBy,
      query,
    ],
  );

  const handleSelectImportedWithQueue = useCallback(
    (record: ImportedMidiRecord) => {
      if (!onSelectImportedSong) return;
      const source: PlaylistSourceInfo = {
        instrument: 'piano',
        category: 'all',
        artist: 'all',
        difficulty: 'all',
        keyFilter: 'all',
        sortBy: 'popular',
        groupBy: 'none',
        searchQuery: '',
        isImportedList: true,
      };
      const items = importedSongs.map(importedRecordToPlaylistItem);
      onSelectImportedSong(record, { items, source });
    },
    [onSelectImportedSong, importedSongs],
  );

  // Unified counts, artist bar, and pagination shared by Piano, Violin, and Guitar
  const activeCategoryCounts = isAltInstrument ? altCategoryCounts : categoryCounts;
  const activeArtistChips = isAltInstrument ? altArtistChips : artistChipItems;
  const activePageSize = isAltInstrument ? VIOLIN_PAGE_SIZE : PAGE_SIZE;
  const activeOrderedCount = isAltInstrument ? filteredAltSongs.length : orderedCount;
  const activeTotalCatalog = isAltInstrument ? altCatalogList.length : SONG_CATALOG.length;
  const activeTotalPages = Math.max(1, Math.ceil(activeOrderedCount / activePageSize));
  const activeSafePage = Math.max(1, Math.min(requestedPage, activeTotalPages));
  const activePageStartIdx = (activeSafePage - 1) * activePageSize;
  const activePageEndIdx = Math.min(activeOrderedCount, activePageStartIdx + activePageSize);

  const pagedAltSongs = useMemo(
    () => (isAltInstrument ? filteredAltSongs.slice(activePageStartIdx, activePageEndIdx) : []),
    [isAltInstrument, filteredAltSongs, activePageStartIdx, activePageEndIdx],
  );

  const activePageNumbers = useMemo<(number | 'ellipsis-start' | 'ellipsis-end')[]>(() => {
    if (activeTotalPages <= 7) {
      return Array.from({ length: activeTotalPages }, (_, i) => i + 1);
    }
    const pages: (number | 'ellipsis-start' | 'ellipsis-end')[] = [1];
    const windowStart = Math.max(2, activeSafePage - 1);
    const windowEnd = Math.min(activeTotalPages - 1, activeSafePage + 1);
    if (windowStart > 2) pages.push('ellipsis-start');
    for (let p = windowStart; p <= windowEnd; p++) pages.push(p);
    if (windowEnd < activeTotalPages - 1) pages.push('ellipsis-end');
    pages.push(activeTotalPages);
    return pages;
  }, [activeSafePage, activeTotalPages]);

  const handleActivePageChange = useCallback(
    (nextPage: number) => {
      const clamped = Math.max(1, Math.min(activeTotalPages, nextPage));
      if (clamped === activeSafePage) return;
      updateFilters({ page: clamped });
      window.requestAnimationFrame(() => {
        if (resultsTopRef.current) {
          resultsTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (pageRef.current) {
          pageRef.current.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    },
    [activeSafePage, activeTotalPages, updateFilters],
  );

  const midiInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);
  const [isDraggingMidi, setIsDraggingMidi] = useState(false);

  const handleOpenMidiPicker = useCallback(() => {
    if (!midiInputRef.current) return;
    midiInputRef.current.value = '';
    midiInputRef.current.click();
  }, []);

  const handleMidiFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        void onImportMidiFiles?.(e.target.files);
      }
      e.target.value = '';
    },
    [onImportMidiFiles],
  );

  const handleDragEnter = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      if (isAltInstrument || !onImportMidiFiles) return;
      if (!Array.from(e.dataTransfer.types).includes('Files')) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setIsDraggingMidi(true);
    },
    [isAltInstrument, onImportMidiFiles],
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      if (isAltInstrument || !onImportMidiFiles) return;
      if (!Array.from(e.dataTransfer.types).includes('Files')) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    },
    [isAltInstrument, onImportMidiFiles],
  );

  const handleDragLeave = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      if (isAltInstrument || !onImportMidiFiles) return;
      if (!Array.from(e.dataTransfer.types).includes('Files')) return;
      e.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) {
        setIsDraggingMidi(false);
      }
    },
    [isAltInstrument, onImportMidiFiles],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      if (isAltInstrument || !onImportMidiFiles) return;
      e.preventDefault();
      dragDepthRef.current = 0;
      setIsDraggingMidi(false);
      const files = Array.from(e.dataTransfer.files).filter((file) =>
        /\.(mid|midi)$/i.test(file.name) ||
        file.type === 'audio/midi' ||
        file.type === 'audio/x-midi',
      );
      if (files.length > 0) {
        void onImportMidiFiles(files);
      }
    },
    [isAltInstrument, onImportMidiFiles],
  );

  return (
    <div
      ref={pageRef}
      className={`home-page${isDraggingMidi ? ' is-dragging-midi' : ''}`}
      onScroll={(e) => {
        onScrollChange?.(e.currentTarget.scrollTop);
      }}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {isDraggingMidi && (
        <div className="midi-drop-overlay" role="status" aria-live="polite">
          <div className="midi-drop-card">
            <Upload size={28} aria-hidden="true" />
            <strong>{t.home.dropMidiOverlayTitle}</strong>
            <span>{t.home.dropMidiOverlaySub}</span>
          </div>
        </div>
      )}
      {!isAltInstrument && onImportMidiFiles && (
        <input
          ref={midiInputRef}
          type="file"
          accept=".mid,.midi,audio/midi,audio/x-midi"
          multiple
          hidden
          data-testid="midi-file-input"
          onChange={handleMidiFileChange}
        />
      )}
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
          </header>

            {onSwitchInstrument && (
              <div
                className="instrument-switcher"
                role="tablist"
                aria-label={t.violin.instrumentSwitcherAria}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={instrument === 'piano'}
                  className={`instrument-switch-btn ${instrument === 'piano' ? 'active' : ''}`}
                  onClick={() => onSwitchInstrument('piano')}
                >
                  {t.violin.instrumentPiano}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isViolin}
                  className={`instrument-switch-btn ${isViolin ? 'active' : ''}`}
                  onMouseEnter={() => {
                    void loadViolinCatalogModule();
                    void loadViolinPreviewPack();
                  }}
                  onFocus={() => {
                    void loadViolinCatalogModule();
                    void loadViolinPreviewPack();
                  }}
                  onClick={() => onSwitchInstrument('violin')}
                >
                  {t.violin.instrumentViolin}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isGuitar}
                  className={`instrument-switch-btn ${isGuitar ? 'active' : ''}`}
                  onMouseEnter={() => {
                    void loadGuitarCatalogModule();
                    void loadGuitarPreviewPack();
                  }}
                  onFocus={() => {
                    void loadGuitarCatalogModule();
                    void loadGuitarPreviewPack();
                  }}
                  onClick={() => onSwitchInstrument('guitar')}
                >
                  {t.guitar.instrumentGuitar}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isDrums}
                  className={`instrument-switch-btn is-drums ${isDrums ? 'active' : ''}`}
                  onMouseEnter={() => {
                    void loadDrumCatalogModule();
                    void loadDrumPreviewPack();
                  }}
                  onFocus={() => {
                    void loadDrumCatalogModule();
                    void loadDrumPreviewPack();
                  }}
                  onClick={() => onSwitchInstrument('drums')}
                >
                  <Drum size={13} aria-hidden="true" />
                  {t.drums.instrumentDrums}
                </button>
              </div>
            )}

            <div className="feature-pills" role="list">
              <span className="feature-pill" role="listitem">
                <Sparkles size={11} />
                {isDrums
                  ? t.drums.pillKit
                  : isGuitar
                    ? t.guitar.pillStrings
                    : isViolin
                      ? t.violin.pillStrings
                      : t.home.pill3dKeys}
              </span>
              <span className="feature-pill" role="listitem">
                <Hand size={11} />
                {isDrums
                  ? t.drums.pillNotation
                  : isGuitar
                    ? t.guitar.pillTab
                    : isViolin
                      ? t.violin.pillBowing
                      : t.home.pillHands}
              </span>
              <span className="feature-pill" role="listitem">
                <Music size={11} />
                {isDrums
                  ? t.drums.pillBacking
                  : isGuitar
                    ? t.guitar.pillModes
                    : isViolin
                      ? t.violin.pillModes
                      : t.home.pillModes}
              </span>
            </div>

          <div className="home-top-actions">
            <button
              type="button"
              className="pref-btn ios-app-header-btn"
              onClick={() => setIosAppModalOpen(true)}
              title={t.home.iosApp.regionAria}
              aria-label={t.home.iosApp.regionAria}
              aria-haspopup="dialog"
              aria-expanded={iosAppModalOpen}
              data-testid="ios-app-header-btn"
            >
              <Smartphone size={13} aria-hidden="true" />
              <span className="ios-app-header-label-full">{t.home.iosApp.badge}</span>
              <span className="ios-app-header-label-short" aria-hidden="true">App</span>
            </button>
            {!isAltInstrument && onImportMidiFiles && (
              <button
                type="button"
                className="pref-btn midi-import-btn"
                onClick={handleOpenMidiPicker}
                title={t.home.importMidiTitle}
                aria-label={t.home.importMidiTitle}
              >
                <Upload size={13} aria-hidden="true" />
                <span>{t.home.importMidiBtn}</span>
              </button>
            )}
            <LanguageSelector variant="home" />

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

          {!favorites && (<>
          <div className="catalog-toolbar">
            <div className="category-tabs" role="tablist" aria-label={t.home.categoriesAria}>
              {CATEGORY_TABS.map((tab) => {
                const isActive = categoryFilter === tab.value;
                const tabLabel =
                  tab.value === 'all'
                    ? t.home.all
                    : isDrums
                      ? getDrumCategoryLabels(lang)[tab.value]
                      : isGuitar
                        ? getGuitarCategoryLabels(lang)[tab.value]
                        : isViolin
                          ? getViolinCategoryLabels(lang)[tab.value]
                          : getCategoryLabels(lang)[tab.value];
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
                    <span className="tab-count">{activeCategoryCounts[tab.value]}</span>
                  </button>
                );
              })}
            </div>

            {!isAltInstrument && (
            <div className="catalog-toolbar-right">
              <div className="segmented group-mode-segmented" role="group" aria-label={t.home.groupingAria}>
                {GROUP_MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`segmented-btn ${groupBy === opt.value ? 'active-gold' : ''}`}
                    onClick={() => updateFilters({ groupBy: opt.value })}
                    aria-pressed={groupBy === opt.value}
                  >
                    {t.home.groupModes[opt.value]}
                  </button>
                ))}
              </div>
            </div>
            )}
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
                placeholder={
                  isDrums
                    ? t.drums.searchPlaceholder
                    : isGuitar
                      ? t.guitar.searchPlaceholder
                      : isViolin
                        ? t.violin.searchPlaceholder
                        : t.home.searchPlaceholder
                }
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
              <label className="sort-select-wrap" aria-label={t.home.sortOrderAria}>
                <ArrowUpDown size={11} className="sort-select-icon" aria-hidden="true" />
                <select
                  className="sort-select"
                  value={sortBy}
                  onChange={(e) => updateFilters({ sortBy: e.target.value as SortByMode })}
                  aria-label={t.home.sortAria}
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {t.home.sortModes[opt.value]}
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
              <div className="segmented group-mode-segmented" role="group" aria-label={t.home.groupingAria}>
                {GROUP_MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`segmented-btn ${groupBy === opt.value ? 'active-gold' : ''}`}
                    onClick={() => updateFilters({ groupBy: opt.value })}
                    aria-pressed={groupBy === opt.value}
                  >
                    {t.home.groupModes[opt.value]}
                  </button>
                ))}
              </div>
            </div>

            <div className="filter-chips-row">
              <div className="chip-group" role="group" aria-label={t.home.difficultyAria}>
                <span className="drawer-row-label mobile-only-label">{t.home.difficultyLabel}</span>
                <button
                  type="button"
                  className={`filter-chip ${difficultyFilter === 'all' ? 'active' : ''}`}
                  onClick={() => updateFilters({ difficulty: 'all' })}
                  aria-pressed={difficultyFilter === 'all'}
                >
                  {t.home.allGrades}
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
                      {getDifficultyTierLabel(tier.id, lang, 'full')}
                    </button>
                  );
                })}
                <label
                  className="grade-select-wrap"
                  aria-label={t.home.exactGradeAria}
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
                    aria-label={t.home.selectGradeAria}
                  >
                    <option value="">{t.home.exactGradePlaceholder}</option>
                    {ALL_DIFFICULTY_GRADES.map((g) => (
                      <option key={g} value={String(g)}>
                        {formatGradeLabel(g, lang, 'short')}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="filter-divider" aria-hidden="true" />

              <div className="chip-group" role="group" aria-label={t.home.keySignatureAria}>
                <span className="drawer-row-label mobile-only-label">{t.home.keyLabel}</span>
                {KEY_CHIPS.map((chip) => (
                  <button
                    key={chip.value}
                    type="button"
                    className={`filter-chip ${keyFilter === chip.value ? 'active' : ''}`}
                    onClick={() => updateFilters({ keyFilter: chip.value })}
                    aria-pressed={keyFilter === chip.value}
                  >
                    {t.home.keyFilters[chip.value]}
                  </button>
                ))}
              </div>
            </div>

            <div className="mobile-only-filter-row mobile-sort-reset-row">
              <span className="drawer-row-label">{t.home.sortByLabel}</span>
              <div className="mobile-sort-reset-controls">
                <label className="sort-select-wrap" aria-label={t.home.sortOrderAria}>
                  <ArrowUpDown size={11} className="sort-select-icon" aria-hidden="true" />
                  <select
                    className="sort-select"
                    value={sortBy}
                    onChange={(e) => updateFilters({ sortBy: e.target.value as SortByMode })}
                    aria-label={t.home.sortAria}
                  >
                    {SORT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {t.home.sortModes[opt.value]}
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
          </>)}
        </div>

        {!isAltInstrument && !favorites && showIosAppBanner && (
          <IosAppBanner
            songCount={SONG_CATALOG.length}
            onDismiss={handleDismissIosPromo}
          />
        )}

        {favorites ? (
          <section className="favorites-view repertoire-section">
            <div className="favorites-heading">
              <button type="button" className="composer-button" onClick={() => setFavoritesView()}>
                <ChevronLeft size={14} /> {t.visualizer.backToLibrary}
              </button>
              <h2>{t.home.favorites} · {t.home.songCountSuffix(matchingFavorites.length)}</h2>
            </div>
            <div className="favorites-tools">
              <input type="search" className="collection-search" value={favorites.searchQuery}
                aria-label={t.home.searchFavorites} placeholder={t.home.searchFavorites}
                onChange={(event) => setFavoritesView({ ...favorites, searchQuery: event.target.value })} />
              <select className="sort-select" value={favorites.sortBy} aria-label={t.home.sortAria}
                onChange={(event) => setFavoritesView({ ...favorites, sortBy: event.target.value as SortByMode })}>
                {SORT_OPTIONS.map(({ value }) => <option key={value} value={value}>{t.home.sortModes[value]}</option>)}
              </select>
            </div>
            <div className="favorite-facets" role="group" aria-label={t.home.allComposers}>
              {[{ key: '', displayName: t.home.allComposers, count: favoriteSongs.length }, ...facets].map((facet) => (
                <button key={facet.key} type="button" aria-pressed={favorites.artist === facet.key}
                  className={`artist-chip ${favorites.artist === facet.key ? 'active' : ''}`}
                  onClick={() => setFavoritesView({ ...favorites, artist: facet.key })}>
                  {facet.displayName} <span className="artist-chip-count">{facet.count}</span>
                </button>
              ))}
            </div>
            {loadError && <p role="alert">{loadError}</p>}
            {!favoriteSongs.length ? <p className="empty-catalog-state">{t.home.favoritesEmpty}</p> : (
              <CollectionSongList songs={matchingFavorites} localized={localizedCatalog} onSelect={selectFavorite}
                isFavorite={isFavorite} onToggleFavorite={onToggleFavorite} />
            )}
          </section>
        ) : (
        <section
          className="repertoire-section"
          aria-label={
            isDrums
              ? t.drums.repertoireHeading
              : isGuitar
                ? t.guitar.repertoireHeading
                : isViolin
                  ? t.violin.repertoireHeading
                  : t.home.repertoireHeading
          }
        >

          {favoriteSongs.length > 0 && (
            <div className="favorites-preview">
              <strong><Heart size={15} fill="currentColor" /> {t.home.favorites}</strong>
              <div className="favorites-preview-songs">
                {favoriteSongs.slice(0, 5).map((item) => (
                  <button key={item.id} type="button" onClick={() => selectFavorite(item)}>
                    {resolveLocalizedSongTitle(item, lang, localizedCatalog)}
                  </button>
                ))}
              </div>
              <button type="button" className="composer-button" onClick={() => setFavoritesView(DEFAULT_FAVORITE_FILTERS)}>
                {t.home.viewAll} ({favoriteSongs.length}) <ChevronRight size={14} />
              </button>
            </div>
          )}
          {/* Pop Artist / Etude Method / Modern, OST & Classical Composer Chip Bar */}
          {showArtistBar && activeArtistChips.length > 0 && (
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
                    {t.home.artistCountMeta(activeArtistChips.length)}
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
                        {t.home.expandAllArtists(activeArtistChips.length)}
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
                  <span className="artist-chip-count">{activeCategoryCounts[categoryFilter]}</span>
                </button>
                {activeArtistChips.map((a) => {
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

          {!isAltInstrument && importedSongs.length > 0 && (
            <div className="catalog-section-block imported-midi-section">
              <div className="catalog-section-head">
                <div className="catalog-section-title-row">
                  <h3 className="catalog-section-title">{t.home.importedSectionTitle}</h3>
                  <span className="catalog-section-count">
                    {t.home.songCountSuffix(importedSongs.length)}
                  </span>
                </div>
                <span className="catalog-section-sub">{t.home.importedSectionSub}</span>
              </div>

              <div className="song-grid">
                {importedSongs.map((record) => {
                  const entry = record.entry;
                  const title = isChineseLanguage(lang)
                    ? entry.titleZh
                    : entry.titleEn || entry.titleZh;
                  return (
                    <div key={record.id} className="imported-song-card-wrap">
                      <SongCard
                        entry={entry}
                        estSeconds={getEstimatedSeconds(entry)}
                        aliasLine={record.fileName}
                        lang={lang}
                        playCount={playCounts?.[entry.id]?.count ?? 0}
                        isLoading={loadingSongId === record.id}
                        disabled={false}
                        onSelectSong={() => handleSelectImportedWithQueue(record)}
                      />
                      {onDeleteImportedSong && (
                        <button
                          type="button"
                          className="imported-delete-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteImportedSong(record.id);
                          }}
                          title={t.home.deleteImportedAria(title)}
                          aria-label={t.home.deleteImportedAria(title)}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Summary Row */}
          <div ref={resultsTopRef} className="section-header">
            <h2 className="section-title">
              {isDrums
                ? t.drums.repertoireHeading
                : isGuitar
                  ? t.guitar.repertoireHeading
                  : isViolin
                    ? t.violin.repertoireHeading
                    : t.home.repertoireHeading}
              <span className="section-count-pill">
                {activeOrderedCount > activePageSize
                  ? t.home.showingRange(
                      activePageStartIdx + 1,
                      activePageEndIdx,
                      activeOrderedCount,
                    )
                  : t.home.showingCount(activeOrderedCount, activeTotalCatalog)}
              </span>
            </h2>
            {!isAltInstrument && (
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
            )}
          </div>

          {!isAltInstrument && isCrossCategoryFallback && (
            <div className="fallback-search-banner" role="status">
              <span>{t.home.crossCategoryBanner(filteredSongs.length)}</span>
              <button
                type="button"
                className="fallback-clear-btn"
                onClick={handleResetFilters}
              >
                <RotateCcw size={12} />
                {t.home.clearFiltersShort}
              </button>
            </div>
          )}

          {loadError && (
            <div className="catalog-error-banner" role="alert">
              <span>{loadError}</span>
            </div>
          )}

          {(isViolin && violinCatalog === null) ||
          (isGuitar && guitarCatalog === null) ||
          (isDrums && drumCatalog === null) ? (
            <div className="empty-catalog-state">
              <Loader2 size={20} className="spin-icon" aria-hidden="true" />
              <p>{t.home.loading}</p>
            </div>
          ) : (isAltInstrument ? pagedAltSongs.length === 0 : groupBy === 'none' ? flatPagedSongs.length === 0 : sections.length === 0) ? (
            <div className="empty-catalog-state">
              <p>{t.home.noMatches}</p>
              <button type="button" className="play-cta" onClick={handleResetFilters}>
                <RotateCcw size={13} />
                {t.home.clearFiltersShowAll}
              </button>
            </div>
          ) : isViolin ? (
            <div className="song-grid">
              {(pagedAltSongs as ViolinSongCatalogEntry[]).map((entry) => (
                <ViolinSongCard
                  key={entry.id}
                  entry={entry}
                  previewNotes={violinPreviewMap?.get(entry.id)}
                  detailedIntroEn={violinMetaEn?.[entry.id]?.detailedIntroEn}
                  localizedMeta={localizedCatalog?.[entry.id]}
                  lang={lang}
                  playCount={playCounts?.[entry.id]?.count ?? 0}
                  isLoading={loadingSongId === entry.id}
                  onSelect={handleSelectViolinWithQueue}
                />
              ))}
            </div>
          ) : isGuitar ? (
            <div className="song-grid">
              {(pagedAltSongs as GuitarSongCatalogEntry[]).map((entry) => (
                <GuitarSongCard
                  key={entry.id}
                  entry={entry}
                  previewNotes={guitarPreviewMap?.get(entry.id)}
                  detailedIntroEn={guitarMetaEn?.[entry.id]?.detailedIntroEn}
                  localizedMeta={localizedCatalog?.[entry.id]}
                  lang={lang}
                  playCount={playCounts?.[entry.id]?.count ?? 0}
                  isLoading={loadingSongId === entry.id}
                  onSelect={handleSelectGuitarWithQueue}
                />
              ))}
            </div>
          ) : isDrums ? (
            <div className="song-grid">
              {(pagedAltSongs as DrumSongCatalogEntry[]).map((entry) => (
                <DrumSongCard
                  key={entry.id}
                  entry={entry}
                  previewNotes={drumPreviewMap?.get(entry.id)}
                  detailedIntroEn={drumMetaEn?.[entry.id]?.detailedIntroEn}
                  localizedMeta={localizedCatalog?.[entry.id]}
                  lang={lang}
                  playCount={playCounts?.[entry.id]?.count ?? 0}
                  isLoading={loadingSongId === entry.id}
                  onSelect={handleSelectDrumWithQueue}
                />
              ))}
            </div>
          ) : groupBy === 'none' ? (
            <div className="song-grid">
              {flatPagedSongs.map((entry) => {
                const meta = entryMetaMap.get(entry.id);
                return (
                  <SongCard
                    key={entry.id}
                    entry={entry}
                    estSeconds={meta?.estSeconds ?? getEstimatedSeconds(entry)}
                    aliasLine={meta?.aliasLine ?? ''}
                    lang={lang}
                    enMeta={englishMetaMap?.[entry.id]}
                    localizedMeta={localizedCatalog?.[entry.id]}
                    playCount={playCounts?.[entry.id]?.count ?? 0}
                    isLoading={loadingSongId === entry.id}
                    disabled={false}
                    onSelectSong={handleSelectPianoWithQueue}
                  />
                );
              })}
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
                          localizedMeta={localizedCatalog?.[entry.id]}
                          playCount={playCounts?.[entry.id]?.count ?? 0}
                          isLoading={loadingSongId === entry.id}
                          disabled={false}
                          onSelectSong={handleSelectPianoWithQueue}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeOrderedCount > activePageSize && (
            <nav className="catalog-pagination" aria-label={t.home.paginationAria}>
              <div className="pagination-info">
                {t.home.paginationSummary(
                  activeOrderedCount,
                  activeSafePage,
                  activeTotalPages,
                  activePageStartIdx + 1,
                  activePageEndIdx,
                )}
              </div>
              <div className="pagination-controls">
                <button
                  type="button"
                  className="pagination-btn pagination-nav-btn"
                  disabled={activeSafePage <= 1}
                  onClick={() => handleActivePageChange(activeSafePage - 1)}
                  aria-label={t.home.prevPage}
                >
                  <ChevronLeft size={14} />
                  <span>{t.home.prevPage}</span>
                </button>

                {activePageNumbers.map((token) =>
                  typeof token === 'number' ? (
                    <button
                      key={token}
                      type="button"
                      className={`pagination-btn pagination-page-btn ${token === activeSafePage ? 'active' : ''}`}
                      onClick={() => handleActivePageChange(token)}
                      aria-current={token === activeSafePage ? 'page' : undefined}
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
                  disabled={activeSafePage >= activeTotalPages}
                  onClick={() => handleActivePageChange(activeSafePage + 1)}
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
          {isDrums ? (
            <span>{t.drums.footerHint}</span>
          ) : isGuitar ? (
            <span>{t.guitar.footerHint}</span>
          ) : isViolin ? (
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
            className="home-footer-credit-link"
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            PianoVis (MIT)
          </a>
          <span className="home-footer-sep" aria-hidden="true">·</span>
          <span className="home-footer-credits">
            {t.home.footerCreditsPrefix}
            {isDrums ? (
              <a
                className="home-footer-credit-link"
                href="https://creativecommons.org/licenses/by-sa/3.0/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Salamander Drumkit (CC-BY-SA-3.0)
              </a>
            ) : isGuitar ? (
              <a
                className="home-footer-credit-link"
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Classical Guitar (CC-BY-3.0) · 3D Model (CC-BY-4.0)
              </a>
            ) : isViolin ? (
              <a
                className="home-footer-credit-link"
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Solo Violin (CC-BY-3.0) · 3D Models (CC-BY-4.0)
              </a>
            ) : (
              <a
                className="home-footer-credit-link"
                href="https://creativecommons.org/licenses/by/3.0/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Salamander Grand Piano (Alexander Holm, CC-BY-3.0)
              </a>
            )}
          </span>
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
      <IosAppModal
        open={iosAppModalOpen}
        songCount={SONG_CATALOG.length}
        onClose={() => setIosAppModalOpen(false)}
      />
    </div>
  );
};
