import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dices,
  ListMusic,
  LocateFixed,
  Play,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  Volume2,
  X,
} from 'lucide-react';
import {
  AppLanguage,
  CATEGORY_BADGES_BY_LANG,
  DRUM_CATEGORY_BADGES_BY_LANG,
  GUITAR_CATEGORY_BADGES_BY_LANG,
  VIOLIN_CATEGORY_BADGES_BY_LANG,
  getUiText,
  useAppPreferences,
} from '../i18n';
import {
  resolveLocalizedSongComposer,
  resolveLocalizedSongTitle,
  useLocalizedCatalog,
} from '../data/localizedCatalogLoader';
import { FavoriteButton, useFavorites } from './FavoriteButton';
import { formatTime } from '../utils/musicTheory';
import {
  formatPlaylistSourceLabel,
  type PlayOrderMode,
  type PlaylistItem,
  type VisualizerPlaylistControls,
} from '../utils/playlistQueue';

const ROW_HEIGHT = 56;
const OVERSCAN = 6;

export interface PlaylistDrawerProps {
  open: boolean;
  playlist: VisualizerPlaylistControls;
  onClose: () => void;
}

function getTrackDurationSec(item: PlaylistItem): number {
  return (item.totalBeats / Math.max(1, item.bpm)) * 60;
}

function getCategoryBadge(item: PlaylistItem, lang: AppLanguage): string {
  const cat = item.category;
  switch (item.instrument) {
    case 'violin':
      return (VIOLIN_CATEGORY_BADGES_BY_LANG[lang] as Record<string, string>)[cat] ?? cat;
    case 'guitar':
      return (GUITAR_CATEGORY_BADGES_BY_LANG[lang] as Record<string, string>)[cat] ?? cat;
    case 'drums':
      return (DRUM_CATEGORY_BADGES_BY_LANG[lang] as Record<string, string>)[cat] ?? cat;
    default:
      return (CATEGORY_BADGES_BY_LANG[lang] as Record<string, string>)[cat] ?? cat;
  }
}

interface IndexedEntry {
  item: PlaylistItem;
  originalIndex: number;
  displayTitle: string;
  displayComposer: string;
  searchText: string;
}

export const PlaylistDrawer: React.FC<PlaylistDrawerProps> = ({
  open,
  playlist,
  onClose,
}) => {
  const { lang } = useAppPreferences();
  const text = getUiText(lang).playlist;
  const { state, nextTrack, canStep, onNext, onSelectIndex, onSetMode, onReshuffle } =
    playlist;
  const { orderedItems, currentIndex, mode, source } = state;
  const localizedCatalog = useLocalizedCatalog(lang, source.instrument);
  const { isFavorite, onToggleFavorite } = useFavorites(source.instrument);

  const [query, setQuery] = useState('');
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(440);
  const listRef = useRef<HTMLDivElement | null>(null);
  const wasOpenRef = useRef(false);
  const pendingCenterRef = useRef(false);

  const totalCount = orderedItems.length;
  const safeCurrentIndex =
    totalCount > 0 ? Math.max(0, Math.min(totalCount - 1, currentIndex)) : -1;
  const nextQueueIndex =
    totalCount > 1 && mode !== 'single-loop' && safeCurrentIndex >= 0
      ? (safeCurrentIndex + 1) % totalCount
      : -1;

  const indexedEntries = useMemo<IndexedEntry[]>(() => {
    const out: IndexedEntry[] = new Array(orderedItems.length);
    for (let i = 0; i < orderedItems.length; i++) {
      const item = orderedItems[i];
      const displayTitle = resolveLocalizedSongTitle(item, lang, localizedCatalog);
      const displayComposer = resolveLocalizedSongComposer(
        item.id,
        item.composer,
        lang,
        localizedCatalog,
      );
      out[i] = {
        item,
        originalIndex: i,
        displayTitle,
        displayComposer,
        searchText: `${item.titleZh} ${item.titleEn} ${displayTitle} ${item.composer} ${displayComposer}`.toLowerCase(),
      };
    }
    return out;
  }, [orderedItems, lang, localizedCatalog]);

  const sourceLabel = useMemo(() => {
    const composer = indexedEntries[0]?.displayComposer;
    const byAuthor = source.kind && source.artist && source.artist !== 'all';
    return formatPlaylistSourceLabel(byAuthor && composer ? { ...source, artist: composer } : source, lang);
  }, [source, indexedEntries, lang]);

  const trimmedQuery = query.trim().toLowerCase();
  const filteredEntries = useMemo<IndexedEntry[]>(() => {
    if (!trimmedQuery) return indexedEntries;
    const parts = trimmedQuery.split(/\s+/).filter(Boolean);
    return indexedEntries.filter((entry) =>
      parts.every((part) => entry.searchText.includes(part)),
    );
  }, [indexedEntries, trimmedQuery]);

  const scrollToOriginalIndex = useCallback(
    (targetOriginalIndex: number, entries: readonly IndexedEntry[]) => {
      const el = listRef.current;
      if (!el || targetOriginalIndex < 0) return;
      const pos = entries.findIndex((e) => e.originalIndex === targetOriginalIndex);
      if (pos < 0) return;
      const height = el.clientHeight || viewportHeight;
      const maxScroll = Math.max(0, entries.length * ROW_HEIGHT - height);
      const nextTop = Math.max(
        0,
        Math.min(maxScroll, pos * ROW_HEIGHT - (height - ROW_HEIGHT) * 0.5),
      );
      el.scrollTop = nextTop;
      setScrollTop(nextTop);
    },
    [viewportHeight],
  );

  // Measure virtual scroll viewport height
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const updateSize = () => {
      if (el.clientHeight > 0) {
        setViewportHeight(el.clientHeight);
      }
    };
    updateSize();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);

  // Center the current track ONLY on the closed -> open transition
  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened) return;
    const el = listRef.current;
    if (el && el.clientHeight > 0) {
      setViewportHeight(el.clientHeight);
    }
    const frame = requestAnimationFrame(() => {
      scrollToOriginalIndex(safeCurrentIndex, filteredEntries);
    });
    return () => cancelAnimationFrame(frame);
    // Intentionally depend only on open so user scrolling inside the open drawer is never hijacked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // If locate-current cleared the search filter, scroll once filteredEntries restores full list
  useEffect(() => {
    if (!pendingCenterRef.current || trimmedQuery) return;
    pendingCenterRef.current = false;
    const frame = requestAnimationFrame(() => {
      scrollToOriginalIndex(safeCurrentIndex, filteredEntries);
    });
    return () => cancelAnimationFrame(frame);
  }, [trimmedQuery, safeCurrentIndex, filteredEntries, scrollToOriginalIndex]);

  const handleLocateCurrent = useCallback(() => {
    if (safeCurrentIndex < 0) return;
    if (trimmedQuery) {
      const visibleInFilter = filteredEntries.some(
        (e) => e.originalIndex === safeCurrentIndex,
      );
      if (!visibleInFilter) {
        pendingCenterRef.current = true;
        setQuery('');
        return;
      }
    }
    scrollToOriginalIndex(safeCurrentIndex, filteredEntries);
  }, [safeCurrentIndex, trimmedQuery, filteredEntries, scrollToOriginalIndex]);

  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  const totalHeight = filteredEntries.length * ROW_HEIGHT;
  const startIdx = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const endIdx = Math.min(
    filteredEntries.length,
    Math.ceil((scrollTop + viewportHeight) / ROW_HEIGHT) + OVERSCAN,
  );
  const visibleSlice = filteredEntries.slice(startIdx, endIdx);

  const modeChoices = useMemo<
    ReadonlyArray<{ value: PlayOrderMode; label: string; icon: React.ReactNode }>
  >(
    () => [
      { value: 'list-loop', label: text.modeListLoop, icon: <Repeat size={13} /> },
      { value: 'single-loop', label: text.modeSingleLoop, icon: <Repeat1 size={13} /> },
      { value: 'shuffle', label: text.modeShuffle, icon: <Shuffle size={13} /> },
    ],
    [text.modeListLoop, text.modeSingleLoop, text.modeShuffle],
  );

  const nextTrackTitle = nextTrack
    ? resolveLocalizedSongTitle(nextTrack, lang, localizedCatalog)
    : '';
  const nextTrackComposer = nextTrack
    ? resolveLocalizedSongComposer(nextTrack.id, nextTrack.composer, lang, localizedCatalog)
    : '';
  const nextTrackDuration = nextTrack ? formatTime(getTrackDurationSec(nextTrack)) : '';

  return (
    <>
      <div
        className={`drawer-backdrop ${open ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`settings-drawer playlist-drawer ${open ? 'open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={text.title}
      >
        <div className="drawer-header playlist-drawer-header">
          <div className="playlist-drawer-title-group">
            <div className="info-drawer-title-wrap">
              <ListMusic size={17} className="info-drawer-icon" aria-hidden="true" />
              <h2 className="drawer-title">{text.title}</h2>
              {totalCount > 0 && (
                <span className="playlist-count-pill">
                  {safeCurrentIndex + 1} / {totalCount}
                </span>
              )}
            </div>
            <p className="playlist-source-bar" title={`${text.sourcePrefix}${sourceLabel}`}>
              <span className="playlist-source-prefix">{text.sourcePrefix}</span>
              <span className="playlist-source-label">{sourceLabel}</span>
            </p>
          </div>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label={text.closeAria}
          >
            <X size={18} />
          </button>
        </div>

        <div className="playlist-controls-panel">
          {/* Play order segmented control */}
          <div className="playlist-mode-row">
            <div
              className="drawer-segmented playlist-mode-bar"
              role="group"
              aria-label={text.modeAria}
            >
              {modeChoices.map((opt) => {
                const active = mode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`drawer-choice playlist-mode-choice ${active ? 'active' : ''}`}
                    aria-pressed={active}
                    onClick={() => onSetMode(opt.value)}
                  >
                    {opt.icon}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {mode === 'shuffle' && totalCount > 1 && (
              <button
                type="button"
                className="playlist-reshuffle-btn"
                onClick={onReshuffle}
                title={text.reshuffleTitle}
                aria-label={text.reshuffleTitle}
              >
                <Dices size={13} />
                <span>{text.reshuffle}</span>
              </button>
            )}
          </div>

          {/* Pinned Up-Next preview card */}
          {mode === 'single-loop' ? (
            <div className="playlist-next-card is-single-loop">
              <div className="playlist-next-card-main">
                <span className="playlist-next-eyebrow">
                  <Repeat1 size={12} aria-hidden="true" />
                  <span>{text.singleLoopBannerTitle}</span>
                </span>
                <span className="playlist-next-sub">
                  {text.singleLoopBannerDesc(canStep && nextTrack ? nextTrackTitle : undefined)}
                </span>
              </div>
              {canStep && nextTrack && (
                <button
                  type="button"
                  className="playlist-next-jump-btn"
                  onClick={onNext}
                  title={nextTrackTitle}
                >
                  {text.jumpNextBtn}
                </button>
              )}
            </div>
          ) : canStep && nextTrack ? (
            <button
              type="button"
              className="playlist-next-card is-clickable"
              onClick={onNext}
              title={`${text.upNextLabel}: ${nextTrackTitle} · ${text.upNextPlayHint}`}
            >
              <div className="playlist-next-card-main">
                <span className="playlist-next-eyebrow">
                  {mode === 'shuffle' ? (
                    <Shuffle size={11} aria-hidden="true" />
                  ) : (
                    <Repeat size={11} aria-hidden="true" />
                  )}
                  <span>{text.upNextLabel}</span>
                  <span className="playlist-next-hint">{text.upNextPlayHint}</span>
                </span>
                <span className="playlist-next-title">{nextTrackTitle}</span>
                <span className="playlist-next-meta">
                  {nextTrackComposer} · {nextTrackDuration}
                </span>
              </div>
              <span className="playlist-next-play-icon" aria-hidden="true">
                <Play size={14} fill="currentColor" style={{ marginLeft: 1 }} />
              </span>
            </button>
          ) : (
            <div className="playlist-next-card is-single-loop">
              <div className="playlist-next-card-main">
                <span className="playlist-next-eyebrow">
                  <Repeat1 size={12} aria-hidden="true" />
                  <span>{text.singleTrackLoopDesc}</span>
                </span>
              </div>
            </div>
          )}

          {/* Compact search + locate current */}
          <div className="playlist-toolbar">
            <div className="playlist-search-wrap">
              <Search size={13} className="playlist-search-icon" aria-hidden="true" />
              <input
                type="text"
                className="playlist-search-input"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (listRef.current) {
                    listRef.current.scrollTop = 0;
                  }
                  setScrollTop(0);
                }}
                placeholder={text.searchPlaceholder}
                aria-label={text.searchAria}
              />
              {query && (
                <button
                  type="button"
                  className="playlist-search-clear"
                  onClick={() => {
                    setQuery('');
                    if (listRef.current) {
                      listRef.current.scrollTop = 0;
                    }
                    setScrollTop(0);
                  }}
                  aria-label={text.clearSearch}
                >
                  <X size={12} />
                </button>
              )}
            </div>
            <button
              type="button"
              className="playlist-locate-btn"
              onClick={handleLocateCurrent}
              disabled={safeCurrentIndex < 0}
              title={text.locateCurrentTitle}
              aria-label={text.locateCurrentTitle}
            >
              <LocateFixed size={13} />
              <span>{text.locateCurrent}</span>
            </button>
          </div>

          {trimmedQuery && (
            <div className="playlist-filter-status">
              {text.filteredCount(filteredEntries.length, totalCount)}
            </div>
          )}
        </div>

        {/* Virtualized scrolling queue list */}
        <div
          ref={listRef}
          className="playlist-list-scroll"
          onScroll={handleScroll}
          role="list"
          aria-label={text.title}
        >
          {totalCount === 0 ? (
            <div className="playlist-empty-state">{text.emptyList}</div>
          ) : filteredEntries.length === 0 ? (
            <div className="playlist-empty-state">{text.emptyMatch}</div>
          ) : (
            <div
              className="playlist-virtual-spacer"
              style={{ height: `${totalHeight}px` }}
            >
              <div
                className="playlist-virtual-window"
                style={{ transform: `translateY(${startIdx * ROW_HEIGHT}px)` }}
              >
                {visibleSlice.map((entry) => {
                  const isCurrent = entry.originalIndex === safeCurrentIndex;
                  const isNext = entry.originalIndex === nextQueueIndex;
                  const durationStr = formatTime(getTrackDurationSec(entry.item));
                  const badgeLabel = entry.item.isImported
                    ? text.importedTag
                    : getCategoryBadge(entry.item, lang);

                  return (
                    <div role="listitem" className="playlist-item" key={entry.item.id}>
                      <button
                        type="button"
                        aria-current={isCurrent ? 'true' : undefined}
                        className={`playlist-row${isCurrent ? ' is-current' : ''}${isNext ? ' is-next' : ''}`}
                        onClick={() => onSelectIndex(entry.originalIndex)}
                      >
                        <span className="playlist-row-index">
                          {isCurrent ? (
                            <Volume2 size={14} className="playlist-playing-icon" aria-hidden="true" />
                          ) : (
                            entry.originalIndex + 1
                          )}
                        </span>
                        <span className="playlist-row-main">
                          <span className="playlist-row-title-line">
                            <span className="playlist-row-title">{entry.displayTitle}</span>
                            {isNext && (
                              <span className="playlist-next-pill">{text.nextBadge}</span>
                            )}
                          </span>
                          <span className="playlist-row-meta">
                            <span className="playlist-row-composer">{entry.displayComposer}</span>
                            <span className="playlist-row-dot" aria-hidden="true">·</span>
                            <span className="playlist-row-cat">{badgeLabel}</span>
                          </span>
                        </span>
                        <span className="playlist-row-duration">{durationStr}</span>
                      </button>
                      <FavoriteButton active={isFavorite(entry.item.id)} onToggle={() => onToggleFavorite(entry.item.id)} />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="playlist-drawer-footer">{text.shortcutHint}</div>
      </aside>
    </>
  );
};

export default PlaylistDrawer;
