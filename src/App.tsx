import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  DifficultyGrade,
  DifficultyTier,
  NoteBadgeMode,
  SongCatalogEntry,
  SongDefinition,
  VisualizerSettings,
} from './types/piano';
import { pianoAudio } from './audio/pianoAudio';
import { metronomeAudio } from './audio/metronomeAudio';
import { loadSongById } from './data/songCatalog';
import {
  CategoryFilter,
  DEFAULT_HOME_FILTERS,
  DifficultyFilter,
  GroupByMode,
  HomeFilterState,
  HomePage,
  KeyFilter,
  SortByMode,
} from './components/HomePage';
import { VisualizerPage } from './components/VisualizerPage';
import { AppPreferencesProvider } from './i18n';

const SETTINGS_STORAGE_KEY = 'pianovis.settings.v1';

const VALID_NOTE_BADGE_MODES = new Set<NoteBadgeMode>([
  'finger',
  'solfege',
  'note',
  'jianpu',
  'none',
]);

const VALID_CATEGORIES = new Set<CategoryFilter>(['all', 'beginner', 'etude', 'classical', 'ost', 'pop']);
const VALID_GROUPS = new Set<GroupByMode>(['category', 'difficulty', 'key', 'artist']);
const VALID_KEYS = new Set<KeyFilter>(['all', 'natural', 'sharp', 'flat']);
const VALID_SORTS = new Set<SortByMode>([
  'popular',
  'difficulty-asc',
  'difficulty-desc',
  'duration-asc',
  'duration-desc',
  'bpm-desc',
  'title',
]);

function loadInitialSettings(): VisualizerSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<VisualizerSettings>;
    const migratedNoteBadgeMode: NoteBadgeMode =
      parsed.noteBadgeMode && VALID_NOTE_BADGE_MODES.has(parsed.noteBadgeMode)
        ? parsed.noteBadgeMode
        : parsed.showFingering === false
          ? 'none'
          : 'finger';
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      noteBadgeMode: migratedNoteBadgeMode,
      showFingering: migratedNoteBadgeMode !== 'none',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

const VALID_TIERS = new Set<DifficultyTier>(['beginner', 'intermediate', 'advanced', 'virtuoso']);

function parseDifficultyParam(raw: string | null): DifficultyFilter {
  if (!raw) return 'all';
  if (VALID_TIERS.has(raw as DifficultyTier)) {
    return raw as DifficultyTier;
  }
  const num = Number(raw);
  if (Number.isInteger(num) && num >= 1 && num <= 10) {
    return num as DifficultyGrade;
  }
  return 'all';
}

function parseFiltersFromSearch(search: string): HomeFilterState {
  const params = new URLSearchParams(search);
  const rawCat = params.get('cat') as CategoryFilter | null;
  const rawGroup = params.get('group') as GroupByMode | null;
  const rawDiff = params.get('diff');
  const rawKey = params.get('key') as KeyFilter | null;
  const rawSort = params.get('sort') as SortByMode | null;
  const rawArtist = params.get('artist')?.trim() || 'all';
  const rawPage = Number(params.get('page'));
  const rawQ = params.get('q') ?? '';

  const category: CategoryFilter =
    rawCat && VALID_CATEGORIES.has(rawCat) ? rawCat : DEFAULT_HOME_FILTERS.category;
  const groupBy: GroupByMode =
    rawGroup && VALID_GROUPS.has(rawGroup) ? rawGroup : DEFAULT_HOME_FILTERS.groupBy;
  const difficulty: DifficultyFilter = parseDifficultyParam(rawDiff);
  const keyFilter: KeyFilter =
    rawKey && VALID_KEYS.has(rawKey) ? rawKey : DEFAULT_HOME_FILTERS.keyFilter;
  const sortBy: SortByMode =
    rawSort && VALID_SORTS.has(rawSort) ? rawSort : DEFAULT_HOME_FILTERS.sortBy;
  const artist = category === 'pop' || category === 'etude' || category === 'ost' ? rawArtist : 'all';
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  return {
    category,
    groupBy,
    difficulty,
    keyFilter,
    sortBy,
    artist,
    page,
    searchQuery: rawQ,
  };
}

function buildHomeUrl(filters: HomeFilterState): string {
  const params = new URLSearchParams();
  if (filters.category !== 'all') params.set('cat', filters.category);
  if (filters.groupBy !== 'category') params.set('group', filters.groupBy);
  if (filters.difficulty !== 'all') params.set('diff', String(filters.difficulty));
  if (filters.keyFilter !== 'all') params.set('key', filters.keyFilter);
  if (filters.sortBy !== 'popular') params.set('sort', filters.sortBy);
  if (filters.artist !== 'all') params.set('artist', filters.artist);
  if (filters.page > 1) params.set('page', String(filters.page));
  const trimmedQ = filters.searchQuery.trim();
  if (trimmedQ) params.set('q', trimmedQ);
  const qs = params.toString();
  return qs ? `/?${qs}` : '/';
}

function parseSongIdFromPathname(pathname: string): string | null {
  const match = pathname.match(/^\/song\/([^/]+)\/?$/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export const App: React.FC = () => {
  const [selectedSong, setSelectedSong] = useState<SongDefinition | null>(null);
  const [loadingSongId, setLoadingSongId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const loadRequestRef = useRef(0);
  const [settings, setSettings] = useState<VisualizerSettings>(loadInitialSettings);

  const [homeFilters, setHomeFilters] = useState<HomeFilterState>(() =>
    parseFiltersFromSearch(window.location.search),
  );
  const homeFiltersRef = useRef<HomeFilterState>(homeFilters);
  homeFiltersRef.current = homeFilters;

  const savedHomeScrollRef = useRef<number>(0);
  const [restoreScrollY, setRestoreScrollY] = useState<number>(0);
  const enteredFromHomeRef = useRef<boolean>(false);

  const loadSongByIdInternal = useCallback(async (songId: string, label?: string) => {
    const reqId = ++loadRequestRef.current;
    setLoadError(null);
    setLoadingSongId(songId);
    try {
      const fullSong = await loadSongById(songId);
      if (loadRequestRef.current !== reqId) return;
      setSelectedSong(fullSong);
    } catch (err) {
      if (loadRequestRef.current !== reqId) return;
      const message =
        err instanceof Error ? err.message : `乐谱加载失败：${label ?? songId}`;
      setLoadError(message);
      setSelectedSong(null);
    } finally {
      if (loadRequestRef.current === reqId) {
        setLoadingSongId(null);
      }
    }
  }, []);

  // Persist user visualizer settings
  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors in restricted browsing modes.
    }
  }, [settings]);

  // Initial route check: support direct page load / refresh on /song/<id>
  useEffect(() => {
    const initialSongId = parseSongIdFromPathname(window.location.pathname);
    if (initialSongId) {
      enteredFromHomeRef.current = false;
      void loadSongByIdInternal(initialSongId);
    }
  }, [loadSongByIdInternal]);

  // Keep URL query params synced with Home filters while on Home view
  useEffect(() => {
    if (selectedSong !== null) return;
    if (parseSongIdFromPathname(window.location.pathname) !== null) return;
    const nextUrl = buildHomeUrl(homeFilters);
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (currentUrl !== nextUrl) {
      window.history.replaceState({ view: 'home' }, '', nextUrl);
    }
  }, [homeFilters, selectedSong]);

  // Handle browser Back / Forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const songId = parseSongIdFromPathname(window.location.pathname);
      if (songId) {
        void loadSongByIdInternal(songId);
      } else {
        loadRequestRef.current += 1;
        setLoadingSongId(null);
        setLoadError(null);
        pianoAudio.stopAll();
        metronomeAudio.stopAll();
        setSelectedSong(null);
        setHomeFilters(parseFiltersFromSearch(window.location.search));
        setRestoreScrollY(savedHomeScrollRef.current);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [loadSongByIdInternal]);

  const handleSelectSong = useCallback(
    async (entry: SongCatalogEntry) => {
      // Unlock Web Audio synchronously within the user click gesture.
      void pianoAudio.ensureStarted();
      metronomeAudio.ensureStarted(pianoAudio.getAudioContext() ?? undefined);

      // Save current home scroll position before leaving the catalog
      const homeEl = document.querySelector('.home-page') as HTMLElement | null;
      savedHomeScrollRef.current = homeEl ? homeEl.scrollTop : window.scrollY;
      enteredFromHomeRef.current = true;

      window.history.pushState(
        { view: 'song', songId: entry.id, fromHome: true },
        '',
        `/song/${encodeURIComponent(entry.id)}`,
      );

      await loadSongByIdInternal(entry.id, entry.titleZh);
    },
    [loadSongByIdInternal],
  );

  const handleBackHome = useCallback(() => {
    loadRequestRef.current += 1;
    setLoadingSongId(null);
    setLoadError(null);
    pianoAudio.stopAll();
    metronomeAudio.stopAll();

    if (enteredFromHomeRef.current && window.history.state?.fromHome) {
      enteredFromHomeRef.current = false;
      window.history.back();
      return;
    }

    enteredFromHomeRef.current = false;
    window.history.pushState({ view: 'home' }, '', buildHomeUrl(homeFiltersRef.current));
    setSelectedSong(null);
    setRestoreScrollY(savedHomeScrollRef.current);
  }, []);

  const handleHomeScrollChange = useCallback((scrollY: number) => {
    savedHomeScrollRef.current = scrollY;
  }, []);

  const handleUpdateSettings = useCallback(
    (patch: Partial<VisualizerSettings>) => {
      setSettings((prev) => ({ ...prev, ...patch }));
    },
    [],
  );

  return (
    <AppPreferencesProvider>
      <div className="app-shell">
        {selectedSong ? (
          <VisualizerPage
            song={selectedSong}
            settings={settings}
            onBackHome={handleBackHome}
            onUpdateSettings={handleUpdateSettings}
          />
        ) : (
          <HomePage
            filters={homeFilters}
            onFiltersChange={setHomeFilters}
            restoreScrollY={restoreScrollY}
            onScrollChange={handleHomeScrollChange}
            loadingSongId={loadingSongId}
            loadError={loadError}
            onSelectSong={handleSelectSong}
          />
        )}
      </div>
    </AppPreferencesProvider>
  );
};

export default App;
