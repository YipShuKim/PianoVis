import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Hand,
  Loader2,
  Music,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { SongCatalogEntry, SongCategory } from '../types/piano';
import { SONG_CATALOG, resolveSongDetails } from '../data/songCatalog';
import {
  MUSIC_TERM_LABELS,
  formatKeySignatureBilingual,
  formatTempoMarkingBilingual,
  formatTime,
  getBeatsPerMeasure,
} from '../utils/musicTheory';

export type CategoryFilter = 'all' | SongCategory;
export type GroupByMode = 'category' | 'difficulty' | 'key';
export type DifficultyFilter = 'all' | 1 | 2 | 3;
export type KeyFilter = 'all' | 'natural' | 'sharp' | 'flat';

export interface HomeFilterState {
  category: CategoryFilter;
  groupBy: GroupByMode;
  difficulty: DifficultyFilter;
  keyFilter: KeyFilter;
  searchQuery: string;
}

export const DEFAULT_HOME_FILTERS: HomeFilterState = {
  category: 'all',
  groupBy: 'category',
  difficulty: 'all',
  keyFilter: 'all',
  searchQuery: '',
};

export interface HomePageProps {
  filters?: HomeFilterState;
  onFiltersChange?: (next: HomeFilterState) => void;
  restoreScrollY?: number;
  onScrollChange?: (scrollY: number) => void;
  loadingSongId?: string | null;
  loadError?: string | null;
  onSelectSong: (entry: SongCatalogEntry) => void;
}

const CATEGORY_TABS: { value: CategoryFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'beginner', label: '启蒙音乐' },
  { value: 'classical', label: '古典音乐' },
  { value: 'pop', label: '流行音乐' },
];

const GROUP_MODE_OPTIONS: { value: GroupByMode; label: string }[] = [
  { value: 'category', label: '按类型分区' },
  { value: 'difficulty', label: '按难度分区' },
  { value: 'key', label: '按调号分区' },
];

const DIFFICULTY_CHIPS: { value: DifficultyFilter; label: string }[] = [
  { value: 'all', label: '全部难度' },
  { value: 1, label: '入门' },
  { value: 2, label: '初级' },
  { value: 3, label: '进阶' },
];

const KEY_CHIPS: { value: KeyFilter; label: string }[] = [
  { value: 'all', label: '全部调号' },
  { value: 'natural', label: 'C / a' },
  { value: 'sharp', label: '升号调 (♯)' },
  { value: 'flat', label: '降号调 (♭)' },
];

const CATEGORY_SECTION_META: Record<SongCategory, { title: string; subtitle: string }> = {
  beginner: { title: '启蒙音乐', subtitle: '旋律朗朗上口，适合零基础熟悉键盘与双手配合' },
  classical: { title: '古典音乐', subtitle: '巴洛克、古典、浪漫派经典钢琴文献与完整乐谱' },
  pop: { title: '流行音乐', subtitle: '精选华语流行代表作，体验现代伴奏织体与延音' },
};

const CATEGORY_BADGE_LABEL: Record<SongCategory, string> = {
  beginner: '启蒙',
  classical: '古典',
  pop: '流行',
};

function getKeyGroup(sharps: number): 'natural' | 'sharp' | 'flat' {
  if (sharps === 0) return 'natural';
  return sharps > 0 ? 'sharp' : 'flat';
}

const PianoRollPreview: React.FC<{ entry: SongCatalogEntry }> = ({ entry }) => {
  const { rects, measureLines, minMidi, maxMidi } = useMemo(() => {
    const viewW = 320;
    const viewH = 88;
    const padX = 6;
    const padY = 18;
    const usableW = viewW - padX * 2;
    const usableH = viewH - padY - 8;

    let minM = 84;
    let maxM = 48;
    for (const n of entry.previewNotes) {
      if (n.m < minM) minM = n.m;
      if (n.m > maxM) maxM = n.m;
    }
    const low = minM - 2;
    const high = maxM + 2;
    const span = Math.max(12, high - low);

    const previewRects = entry.previewNotes.map((n, idx) => {
      const x = padX + Math.max(0, Math.min(1, n.s)) * usableW;
      const w = Math.max(2.6, Math.min(usableW - (x - padX), Math.max(0.01, n.d) * usableW));
      const normY = (n.m - low) / span;
      const y = padY + (1 - normY) * usableH;
      return {
        key: idx,
        x,
        y,
        w,
        hand: n.h,
      };
    });

    const total = Math.max(1, entry.totalBeats);
    const beatsPerMeasure = getBeatsPerMeasure(entry.timeSignature);
    const measureCount = Math.floor(total / Math.max(1, beatsPerMeasure));
    const tickStride = Math.max(1, Math.ceil(measureCount / 16));
    const lines: number[] = [];
    const pickup = entry.pickupBeats ?? 0;
    let barIdx = 0;
    for (let b = pickup; b < total; b += beatsPerMeasure) {
      if (barIdx % tickStride === 0) {
        lines.push(padX + (b / total) * usableW);
      }
      barIdx++;
    }

    return { rects: previewRects, measureLines: lines, minMidi: minM, maxMidi: maxM };
  }, [entry]);

  return (
    <svg
      className="song-preview-svg"
      viewBox="0 0 320 88"
      preserveAspectRatio="none"
      aria-hidden="true"
      data-range={`${minMidi}-${maxMidi}`}
    >
      <defs>
        <linearGradient id={`rh-${entry.id}`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#fcd34d" />
        </linearGradient>
        <linearGradient id={`lh-${entry.id}`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#7dd3fc" />
        </linearGradient>
        <radialGradient id={`glow-${entry.id}`} cx="50%" cy="55%" r="55%">
          <stop offset="0%" stopColor={entry.accentColor} stopOpacity="0.16" />
          <stop offset="100%" stopColor={entry.accentColor} stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect x="0" y="0" width="320" height="88" fill={`url(#glow-${entry.id})`} />

      {[28, 44, 60, 74].map((gy) => (
        <line
          key={gy}
          x1="0"
          x2="320"
          y1={gy}
          y2={gy}
          stroke="rgba(255,255,255,0.045)"
          strokeWidth="0.7"
        />
      ))}

      {measureLines.map((lx, idx) => (
        <line
          key={idx}
          x1={lx}
          x2={lx}
          y1="14"
          y2="86"
          stroke="rgba(255,255,255,0.065)"
          strokeWidth="0.7"
          strokeDasharray="2 3"
        />
      ))}

      {rects.map((r) => (
        <rect
          key={r.key}
          x={r.x}
          y={r.y}
          width={r.w}
          height={3.6}
          rx={1.8}
          fill={r.hand === 1 ? `url(#rh-${entry.id})` : `url(#lh-${entry.id})`}
          opacity={r.hand === 1 ? 0.92 : 0.78}
        />
      ))}
    </svg>
  );
};

interface SongSection {
  key: string;
  title: string;
  subtitle?: string;
  items: SongCatalogEntry[];
}

export const HomePage: React.FC<HomePageProps> = ({
  filters,
  onFiltersChange,
  restoreScrollY = 0,
  onScrollChange,
  loadingSongId = null,
  loadError = null,
  onSelectSong,
}) => {
  const pageRef = useRef<HTMLDivElement | null>(null);
  const [localFilters, setLocalFilters] = useState<HomeFilterState>(DEFAULT_HOME_FILTERS);
  const activeFilters = filters ?? localFilters;
  const { category: categoryFilter, groupBy, difficulty: difficultyFilter, keyFilter, searchQuery: query } =
    activeFilters;

  const updateFilters = (patch: Partial<HomeFilterState>) => {
    const next: HomeFilterState = { ...activeFilters, ...patch };
    if (onFiltersChange) onFiltersChange(next);
    else setLocalFilters(next);
  };

  useEffect(() => {
    if (restoreScrollY <= 0) return;
    const rafId = window.requestAnimationFrame(() => {
      if (pageRef.current) {
        pageRef.current.scrollTop = restoreScrollY;
      }
      window.scrollTo(0, restoreScrollY);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [restoreScrollY]);

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      all: SONG_CATALOG.length,
      beginner: 0,
      classical: 0,
      pop: 0,
    };
    for (const entry of SONG_CATALOG) {
      counts[entry.category] += 1;
    }
    return counts;
  }, []);

  const filteredSongs = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return SONG_CATALOG.filter((entry) => {
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) {
        return false;
      }
      if (difficultyFilter !== 'all' && entry.difficulty !== difficultyFilter) {
        return false;
      }
      if (keyFilter !== 'all' && getKeyGroup(entry.keySignature.sharps) !== keyFilter) {
        return false;
      }
      if (normalizedQuery) {
        const details = resolveSongDetails(entry);
        const haystack = [
          entry.titleZh,
          entry.titleEn,
          entry.composer,
          entry.keySignature.labelZh,
          entry.keySignature.labelEn,
          entry.keySignature.tonic,
          entry.difficultyLabel,
          CATEGORY_SECTION_META[entry.category].title,
          ...entry.techniqueFocus,
          ...(details.names.popular ?? []),
          details.names.officialZh ?? '',
          details.names.officialEn ?? '',
          details.names.original ?? '',
          details.names.catalogOpus ?? '',
          details.eraOrStyle ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) {
          return false;
        }
      }
      return true;
    });
  }, [categoryFilter, difficultyFilter, keyFilter, query]);

  const sections = useMemo<SongSection[]>(() => {
    if (groupBy === 'category') {
      const order: SongCategory[] = ['beginner', 'classical', 'pop'];
      return order
        .map((cat) => ({
          key: `cat-${cat}`,
          title: CATEGORY_SECTION_META[cat].title,
          subtitle: CATEGORY_SECTION_META[cat].subtitle,
          items: filteredSongs.filter((s) => s.category === cat),
        }))
        .filter((sec) => sec.items.length > 0);
    }

    if (groupBy === 'difficulty') {
      const tiers: { level: 1 | 2 | 3; title: string; subtitle: string }[] = [
        { level: 1, title: '入门', subtitle: '节奏清晰、跨度舒适，适合轻松上手' },
        { level: 2, title: '初级', subtitle: '加入踏板、和弦伴奏与基础换指' },
        { level: 3, title: '进阶', subtitle: '复调织体、快速跑动与细腻强弱对比' },
      ];
      return tiers
        .map((t) => ({
          key: `diff-${t.level}`,
          title: t.title,
          subtitle: t.subtitle,
          items: filteredSongs.filter((s) => s.difficulty === t.level),
        }))
        .filter((sec) => sec.items.length > 0);
    }

    const keyGroups: { key: 'natural' | 'sharp' | 'flat'; title: string; subtitle: string }[] = [
      { key: 'natural', title: '无升降号 (C 大调 / a 小调)', subtitle: '纯白键主调，便于直观理解音程与唱名' },
      { key: 'sharp', title: '升号调 (♯)', subtitle: '明亮清澈的升号调性体系' },
      { key: 'flat', title: '降号调 (♭)', subtitle: '温润抒情的降号调性体系' },
    ];
    return keyGroups
      .map((g) => ({
        key: `key-${g.key}`,
        title: g.title,
        subtitle: g.subtitle,
        items: filteredSongs.filter((s) => getKeyGroup(s.keySignature.sharps) === g.key),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [filteredSongs, groupBy]);

  const hasActiveFilters =
    categoryFilter !== 'all' ||
    difficultyFilter !== 'all' ||
    keyFilter !== 'all' ||
    query.trim().length > 0;

  const handleResetFilters = () => {
    if (onFiltersChange) onFiltersChange(DEFAULT_HOME_FILTERS);
    else setLocalFilters(DEFAULT_HOME_FILTERS);
  };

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
        <header className="home-hero">
          <div className="brand-mark">
            <div className="brand-icon" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
                <rect
                  x="2"
                  y="4"
                  width="22"
                  height="18"
                  rx="3"
                  stroke="#f5c85b"
                  strokeWidth="1.6"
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
          </div>

          <p className="home-subtitle">沉浸式 3D 钢琴可视化演奏与指法教学</p>

          <div className="feature-pills" role="list">
            <span className="feature-pill" role="listitem">
              <Sparkles size={13} />
              3D 琴键建模
            </span>
            <span className="feature-pill" role="listitem">
              <Hand size={13} />
              半透明指法手势
            </span>
            <span className="feature-pill" role="listitem">
              <Music size={13} />
              瀑布流 / 五线谱
            </span>
          </div>
        </header>

        <section className="repertoire-section" aria-label="精选曲库">
          {/* Primary Category Tabs + Grouping Mode Switcher */}
          <div className="catalog-toolbar">
            <div className="category-tabs" role="tablist" aria-label="曲库类型分区">
              {CATEGORY_TABS.map((tab) => {
                const isActive = categoryFilter === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`category-tab ${isActive ? 'active' : ''}`}
                    onClick={() => updateFilters({ category: tab.value })}
                  >
                    <span>{tab.label}</span>
                    <span className="tab-count">{categoryCounts[tab.value]}</span>
                  </button>
                );
              })}
            </div>

            <div className="catalog-toolbar-right">
              <div className="segmented group-mode-segmented" role="group" aria-label="分区方式">
                {GROUP_MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`segmented-btn ${groupBy === opt.value ? 'active-gold' : ''}`}
                    onClick={() => updateFilters({ groupBy: opt.value })}
                    aria-pressed={groupBy === opt.value}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Search + Multi-Dimensional Filter Chips */}
          <div className="filter-panel">
            <div className="search-field">
              <Search size={15} className="search-icon" aria-hidden="true" />
              <input
                type="text"
                className="search-input"
                value={query}
                onChange={(e) => updateFilters({ searchQuery: e.target.value })}
                placeholder="搜索曲名、周杰伦、林俊杰、肖邦、贝多芬或调号…"
                aria-label="搜索曲目"
              />
              {query && (
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => updateFilters({ searchQuery: '' })}
                  aria-label="清空搜索"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="filter-chips-row">
              <div className="chip-group" role="group" aria-label="难度筛选">
                {DIFFICULTY_CHIPS.map((chip) => (
                  <button
                    key={chip.value}
                    type="button"
                    className={`filter-chip ${difficultyFilter === chip.value ? 'active' : ''}`}
                    onClick={() => updateFilters({ difficulty: chip.value })}
                    aria-pressed={difficultyFilter === chip.value}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <div className="filter-divider" aria-hidden="true" />

              <div className="chip-group" role="group" aria-label="调号筛选">
                {KEY_CHIPS.map((chip) => (
                  <button
                    key={chip.value}
                    type="button"
                    className={`filter-chip ${keyFilter === chip.value ? 'active' : ''}`}
                    onClick={() => updateFilters({ keyFilter: chip.value })}
                    aria-pressed={keyFilter === chip.value}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  className="filter-reset-btn"
                  onClick={handleResetFilters}
                >
                  <RotateCcw size={12} />
                  重置筛选
                </button>
              )}
            </div>
          </div>

          {/* Summary Row */}
          <div className="section-header">
            <h2 className="section-title">
              精选曲库
              <span className="section-count-pill">
                显示 {filteredSongs.length} / {SONG_CATALOG.length} 首
              </span>
            </h2>
            <div className="section-meta">
              <div className="hand-dot-legend">
                <span className="legend-item">
                  <span className="dot dot-rh" />
                  右手旋律
                </span>
                <span className="legend-item">
                  <span className="dot dot-lh" />
                  左手伴奏
                </span>
              </div>
            </div>
          </div>

          {loadError && (
            <div className="catalog-error-banner" role="alert">
              <span>{loadError}</span>
            </div>
          )}

          {sections.length === 0 ? (
            <div className="empty-catalog-state">
              <p>未找到符合当前筛选条件的曲目</p>
              <button
                type="button"
                className="play-cta"
                onClick={handleResetFilters}
              >
                <RotateCcw size={13} />
                清空筛选查看全部曲目
              </button>
            </div>
          ) : (
            <div className="catalog-sections">
              {sections.map((section) => (
                <div key={section.key} className="catalog-section-block">
                  <div className="catalog-section-head">
                    <div className="catalog-section-title-row">
                      <h3 className="catalog-section-title">{section.title}</h3>
                      <span className="catalog-section-count">{section.items.length} 首</span>
                    </div>
                    {section.subtitle && (
                      <span className="catalog-section-sub">{section.subtitle}</span>
                    )}
                  </div>

                  <div className="song-grid">
                    {section.items.map((entry) => {
                      const estSeconds = (entry.totalBeats / Math.max(1, entry.bpm)) * 60;
                      const isLoading = loadingSongId === entry.id;
                      const entryDetails = resolveSongDetails(entry);
                      const subMetaParts: string[] = [];
                      if (
                        entryDetails.names.original &&
                        entryDetails.names.original !== entry.titleZh &&
                        entryDetails.names.original !== entry.titleEn
                      ) {
                        subMetaParts.push(entryDetails.names.original);
                      } else if (
                        entryDetails.names.popular &&
                        entryDetails.names.popular.length > 0
                      ) {
                        const diffAlias = entryDetails.names.popular.find(
                          (a) => a !== entry.titleZh && a !== entry.titleEn,
                        );
                        if (diffAlias) subMetaParts.push(`又名 ${diffAlias}`);
                      }
                      if (entryDetails.names.catalogOpus) {
                        subMetaParts.push(entryDetails.names.catalogOpus);
                      }
                      const aliasLine = subMetaParts.slice(0, 2).join(' · ');

                      return (
                        <button
                          key={entry.id}
                          type="button"
                          className={`song-card ${isLoading ? 'is-loading' : ''}`}
                          style={{ '--card-accent': entry.accentColor } as React.CSSProperties}
                          disabled={loadingSongId !== null}
                          onClick={() => onSelectSong(entry)}
                        >
                          <div className="song-preview-wrap">
                            <PianoRollPreview entry={entry} />
                            <div className="song-card-top">
                              <span className="difficulty-badge">
                                <span className="diff-dots" aria-hidden="true">
                                  {[1, 2, 3].map((lvl) => (
                                    <span
                                      key={lvl}
                                      className={`diff-dot ${lvl <= entry.difficulty ? 'filled' : ''}`}
                                    />
                                  ))}
                                </span>
                                {entry.difficultyLabel}
                              </span>
                              <span className="duration-badge">
                                {formatTime(estSeconds)}
                              </span>
                            </div>
                          </div>

                          <div className="song-title-row">
                            <h4 className="song-title-zh">{entry.titleZh}</h4>
                            <span className={`cat-pill cat-${entry.category}`}>
                              {CATEGORY_BADGE_LABEL[entry.category]}
                            </span>
                          </div>
                          <div className="song-title-en">{entry.titleEn}</div>
                          {aliasLine && (
                            <div className="song-alias-line" title={aliasLine}>
                              {aliasLine}
                            </div>
                          )}
                          <div className="song-composer">{entry.composer}</div>

                          <div className="song-meta-chips">
                            <span
                              className="meta-chip"
                              title={formatKeySignatureBilingual(entry.keySignature)}
                            >
                              {formatKeySignatureBilingual(entry.keySignature)}
                            </span>
                            <span
                              className="meta-chip"
                              title={MUSIC_TERM_LABELS.timeSignature}
                            >
                              {entry.timeSignature.numerator}/{entry.timeSignature.denominator}
                            </span>
                            <span
                              className="meta-chip"
                              style={{ whiteSpace: 'normal', lineHeight: 1.25 }}
                              title={`${entry.bpm} ${MUSIC_TERM_LABELS.bpm} · ${formatTempoMarkingBilingual(entry.tempoMarking)}`}
                            >
                              <Activity size={11} opacity={0.8} style={{ flexShrink: 0 }} />
                              {entry.bpm} BPM · {formatTempoMarkingBilingual(entry.tempoMarking)}
                            </span>
                          </div>

                          <p className="song-desc">{entry.description}</p>

                          <div className="song-focus-row">
                            {entry.techniqueFocus.map((tag) => (
                              <span key={tag} className="focus-tag">
                                {tag}
                              </span>
                            ))}
                          </div>

                          <div className="song-card-footer">
                            <span className="song-note-count">
                              {entry.noteCount} 个音符事件
                            </span>
                            <span className="play-cta">
                              {isLoading ? (
                                <>
                                  <Loader2 size={13} className="spin-icon" />
                                  正在加载…
                                </>
                              ) : (
                                <>
                                  <Play size={13} fill="currentColor" />
                                  点击演奏
                                </>
                              )}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <footer className="home-footer">
          <span>支持电脑键盘</span>
          <span className="kbd">A</span>–<span className="kbd">L</span>
          <span>即兴弹奏，或进入演奏厅直接点击 / 滑动 3D 琴键</span>
        </footer>
      </div>
    </div>
  );
};
