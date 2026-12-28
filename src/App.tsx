import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DifficultyGrade,
  DifficultyTier,
  SongCatalogEntry,
  SongDefinition,
  VisualizerSettings,
} from './types/piano';
import type {
  ViolinSongCatalogEntry,
  ViolinSongDefinition,
  ViolinVisualizerSettings,
} from './types/violin';
import type {
  GuitarSongCatalogEntry,
  GuitarSongDefinition,
  GuitarVisualizerSettings,
} from './types/guitar';
import type {
  DrumSongCatalogEntry,
  DrumSongDefinition,
  DrumVisualizerSettings,
} from './types/drums';
import {
  applyVisualizerSettingsPatch,
  loadVisualizerSettings,
  saveVisualizerSettings,
} from './utils/visualizerSettings';
import {
  applyViolinSettingsPatch,
  loadViolinSettings,
  saveViolinSettings,
} from './utils/violinSettings';
import {
  applyGuitarSettingsPatch,
  loadGuitarSettings,
  saveGuitarSettings,
} from './utils/guitarSettings';
import {
  applyDrumSettingsPatch,
  loadDrumSettings,
  saveDrumSettings,
} from './utils/drumSettings';
import {
  getCachedViolinCatalogModule,
  loadViolinCatalogModule,
} from './data/violin/violinCatalogLoader';
import {
  getCachedGuitarCatalogModule,
  loadGuitarCatalogModule,
} from './data/guitar/guitarCatalogLoader';
import {
  getCachedDrumCatalogModule,
  loadDrumCatalogModule,
} from './data/drums/drumCatalogLoader';
import { pianoAudio } from './audio/pianoAudio';
import { violinAudio } from './audio/violinAudio';
import { guitarAudio } from './audio/guitarAudio';
import { drumAudio } from './audio/drumAudio';
import { metronomeAudio } from './audio/metronomeAudio';
import { solfegeVoiceAudio } from './audio/solfegeVoiceAudio';
import {
  SONG_CATALOG,
  getCatalogEntryBySlug,
  invalidateLoadedScoreCache,
  loadSongBySlug,
} from './data/songCatalog';
import { getPlayCounts, PlayCountsMap, subscribePlayCounts } from './utils/playHistory';
import {
  ImportedMidiRecord,
  parseMidiBuffer,
  recordToSongDefinition,
} from './utils/midiImport';
import {
  deleteImportedSong,
  loadImportedSongs,
  saveImportedSong,
} from './utils/importedSongsStore';
import { reportClientEvent, setDiagSongId } from './utils/clientErrorLogger';
import {
  detectUiLanguage,
  formatPlayerLoadError,
  getCachedDrumPlayerModule,
  getCachedGuitarPlayerModule,
  getCachedPlayerModule,
  getCachedViolinPlayerModule,
  isPlayerModuleReloadingError,
  loadDrumPlayerModule,
  loadGuitarPlayerModule,
  loadPlayerModule,
  loadViolinPlayerModule,
  onScoresInvalidated,
  prefetchSingleScore,
  scheduleIdleDrumPreload,
  scheduleIdleGuitarPreload,
  scheduleIdlePlayerPreload,
  scheduleIdleViolinPreload,
} from './utils/modulePreload';
import {
  CategoryFilter,
  DEFAULT_HOME_FILTERS,
  DifficultyFilter,
  GroupByMode,
  HomeFilterState,
  HomePage,
  InstrumentMode,
  KeyFilter,
  SortByMode,
} from './components/HomePage';
import {
  orderAltCatalogEntries,
  orderPianoCatalogEntries,
  type AltCatalogEntry,
} from './utils/catalogOrdering';
import {
  catalogEntryToPlaylistItem,
  createPlaylistState,
  cyclePlayOrderMode,
  getCurrentTrack,
  getNextTrack,
  getPrevTrack,
  importedRecordToPlaylistItem,
  jumpToPlaylistIndex,
  loadPlayOrderMode,
  reshufflePlaylist,
  savePlayOrderMode,
  setPlaylistMode,
  stepPlaylistNext,
  stepPlaylistPrev,
  type PlayOrderMode,
  type PlaylistItem,
  type PlaylistSourceInfo,
  type PlaylistState,
  type VisualizerPlaylistControls,
} from './utils/playlistQueue';
import {
  AppPreferencesProvider,
  getUiText,
  isChineseLanguage,
  useAppPreferences,
} from './i18n';
import { getSongsByComposer } from './utils/composerCatalog';
import { isFavorite, toggleFavorite } from './utils/favoritesStore';
import { resolveLocalizedSongComposer, useLocalizedCatalog } from './data/localizedCatalogLoader';
import { formatDocumentTitle } from './utils/documentTitle';

const VALID_CATEGORIES = new Set<CategoryFilter>(['all', 'beginner', 'etude', 'classical', 'modern', 'ost', 'pop']);
const VALID_GROUPS = new Set<GroupByMode>(['none', 'category', 'difficulty', 'key', 'artist']);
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
  const favoriteSort = params.get('fsort') as SortByMode;
  const favorites = params.has('favorites') ? {
    artist: params.get('fartist') ?? '',
    searchQuery: params.get('fq') ?? '',
    sortBy: VALID_SORTS.has(favoriteSort) ? favoriteSort : DEFAULT_HOME_FILTERS.sortBy,
  } : undefined;

  const category: CategoryFilter =
    rawCat && VALID_CATEGORIES.has(rawCat) ? rawCat : DEFAULT_HOME_FILTERS.category;
  const groupBy: GroupByMode =
    rawGroup && VALID_GROUPS.has(rawGroup) ? rawGroup : DEFAULT_HOME_FILTERS.groupBy;
  const difficulty: DifficultyFilter = parseDifficultyParam(rawDiff);
  const keyFilter: KeyFilter =
    rawKey && VALID_KEYS.has(rawKey) ? rawKey : DEFAULT_HOME_FILTERS.keyFilter;
  const sortBy: SortByMode =
    rawSort && VALID_SORTS.has(rawSort) ? rawSort : DEFAULT_HOME_FILTERS.sortBy;
  const artist =
    category === 'pop' ||
    category === 'etude' ||
    category === 'modern' ||
    category === 'ost' ||
    category === 'classical'
      ? rawArtist
      : 'all';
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
    favorites,
  };
}

function buildHomeUrl(
  filters: HomeFilterState,
  instrument: InstrumentMode = 'piano',
): string {
  const basePath =
    instrument === 'violin'
      ? '/violin'
      : instrument === 'guitar'
        ? '/guitar'
        : instrument === 'drums'
          ? '/drums'
          : '/';
  const params = new URLSearchParams();
  if (filters.category !== 'all') params.set('cat', filters.category);
  if (filters.groupBy !== 'none') params.set('group', filters.groupBy);
  if (filters.difficulty !== 'all') params.set('diff', String(filters.difficulty));
  if (filters.keyFilter !== 'all') params.set('key', filters.keyFilter);
  if (filters.sortBy !== 'popular') params.set('sort', filters.sortBy);
  if (filters.artist !== 'all') params.set('artist', filters.artist);
  if (filters.page > 1) params.set('page', String(filters.page));
  const trimmedQ = filters.searchQuery.trim();
  if (trimmedQ) params.set('q', trimmedQ);
  if (filters.favorites) {
    const { artist, searchQuery, sortBy } = filters.favorites;
    params.set('favorites', '1');
    if (artist) params.set('fartist', artist);
    if (searchQuery) params.set('fq', searchQuery);
    if (sortBy !== 'popular') params.set('fsort', sortBy);
  }
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

function parseSongSlugFromPathname(pathname: string): string | null {
  const match = pathname.match(/^\/song\/([^/]+)\/?$/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

function isViolinPathname(pathname: string): boolean {
  return /^\/violin\/?$/.test(pathname);
}

function isGuitarPathname(pathname: string): boolean {
  return /^\/guitar\/?$/.test(pathname);
}

function isDrumsPathname(pathname: string): boolean {
  return /^\/drums\/?$/.test(pathname);
}

function instrumentFromPathname(pathname: string): InstrumentMode {
  if (isViolinPathname(pathname)) return 'violin';
  if (isGuitarPathname(pathname)) return 'guitar';
  if (isDrumsPathname(pathname)) return 'drums';
  return 'piano';
}

const AppContent: React.FC = () => {
  const { lang, localeRevision } = useAppPreferences();
  const t = getUiText(lang);
  const [instrument, setInstrument] = useState<InstrumentMode>(() =>
    instrumentFromPathname(window.location.pathname),
  );
  const [player, setPlayer] = useState<typeof import('./components/VisualizerPage') | null>(() =>
    getCachedPlayerModule(),
  );
  const [violinPlayer, setViolinPlayer] = useState<
    typeof import('./components/ViolinVisualizerPage') | null
  >(() => getCachedViolinPlayerModule());
  const [guitarPlayer, setGuitarPlayer] = useState<
    typeof import('./components/GuitarVisualizerPage') | null
  >(() => getCachedGuitarPlayerModule());
  const [drumPlayer, setDrumPlayer] = useState<
    typeof import('./components/DrumVisualizerPage') | null
  >(() => getCachedDrumPlayerModule());
  const [selectedSong, setSelectedSong] = useState<SongDefinition | null>(null);
  const [selectedViolinSong, setSelectedViolinSong] =
    useState<ViolinSongDefinition | null>(null);
  const [selectedGuitarSong, setSelectedGuitarSong] =
    useState<GuitarSongDefinition | null>(null);
  const [selectedDrumSong, setSelectedDrumSong] =
    useState<DrumSongDefinition | null>(null);
  const [loadingSongId, setLoadingSongId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryTarget, setRetryTarget] = useState<{
    slug: string;
    label?: string;
    uiId?: string;
  } | null>(null);
  const loadRequestRef = useRef(0);
  const loadAbortRef = useRef<AbortController | null>(null);
  const [settings, setSettings] = useState<VisualizerSettings>(loadVisualizerSettings);
  const [violinSettings, setViolinSettings] =
    useState<ViolinVisualizerSettings>(loadViolinSettings);
  const [guitarSettings, setGuitarSettings] =
    useState<GuitarVisualizerSettings>(loadGuitarSettings);
  const [drumSettings, setDrumSettings] =
    useState<DrumVisualizerSettings>(loadDrumSettings);
  const [playCounts, setPlayCounts] = useState<PlayCountsMap>(() => getPlayCounts());
  const playCountsRef = useRef<PlayCountsMap>(playCounts);
  playCountsRef.current = playCounts;
  useEffect(() => subscribePlayCounts(setPlayCounts), []);
  const [importedSongs, setImportedSongs] = useState<ImportedMidiRecord[]>([]);
  const importedSongsRef = useRef<ImportedMidiRecord[]>(importedSongs);
  importedSongsRef.current = importedSongs;
  const [playOrderMode, setPlayOrderMode] = useState<PlayOrderMode>(() => loadPlayOrderMode());
  const playOrderModeRef = useRef<PlayOrderMode>(playOrderMode);
  playOrderModeRef.current = playOrderMode;
  const [playlistState, setPlaylistState] = useState<PlaylistState | null>(null);
  const playlistStateRef = useRef<PlaylistState | null>(playlistState);
  playlistStateRef.current = playlistState;

  const setPlaylistStateSynced = useCallback((next: PlaylistState | null) => {
    playlistStateRef.current = next;
    setPlaylistState(next);
  }, []);

  const ensureFallbackQueueForSong = useCallback(
    (
      songId: string,
      songInstrument: InstrumentMode,
      altEntries?: readonly AltCatalogEntry[],
    ) => {
      const existing = playlistStateRef.current;
      if (existing && existing.source.instrument === songInstrument) {
        const existingIdx = existing.orderedItems.findIndex((item) => item.id === songId);
        if (existingIdx >= 0) {
          if (existing.currentIndex !== existingIdx) {
            setPlaylistStateSynced({ ...existing, currentIndex: existingIdx });
          }
          return;
        }
      }

      const lang = detectUiLanguage();
      let items: PlaylistItem[] = [];
      if (songInstrument === 'piano') {
        const ordered = orderPianoCatalogEntries(
          SONG_CATALOG,
          DEFAULT_HOME_FILTERS,
          playCountsRef.current,
          lang,
        ).orderedSongs;
        items = ordered.map((entry) => catalogEntryToPlaylistItem(entry, 'piano'));
      } else if (altEntries && altEntries.length > 0) {
        const ordered = orderAltCatalogEntries(
          altEntries,
          DEFAULT_HOME_FILTERS,
          playCountsRef.current,
          lang,
        );
        items = ordered.map((entry) => catalogEntryToPlaylistItem(entry, songInstrument));
      }

      if (items.length === 0) return;
      const source: PlaylistSourceInfo = {
        ...DEFAULT_HOME_FILTERS,
        instrument: songInstrument,
      };
      setPlaylistStateSynced(
        createPlaylistState(items, songId, playOrderModeRef.current, source),
      );
    },
    [setPlaylistStateSynced],
  );

  useEffect(() => {
    let active = true;
    void loadImportedSongs().then((rows) => {
      if (active) setImportedSongs(rows);
    });
    return () => {
      active = false;
    };
  }, []);

  const [homeFilters, setHomeFilters] = useState<HomeFilterState>(() =>
    parseFiltersFromSearch(window.location.search),
  );
  const homeFiltersRef = useRef<HomeFilterState>(homeFilters);
  homeFiltersRef.current = homeFilters;
  const savedFiltersByInstrumentRef = useRef<Record<InstrumentMode, HomeFilterState>>({
    piano: instrumentFromPathname(window.location.pathname) === 'piano' ? homeFilters : DEFAULT_HOME_FILTERS,
    violin: instrumentFromPathname(window.location.pathname) === 'violin' ? homeFilters : DEFAULT_HOME_FILTERS,
    guitar: instrumentFromPathname(window.location.pathname) === 'guitar' ? homeFilters : DEFAULT_HOME_FILTERS,
    drums: instrumentFromPathname(window.location.pathname) === 'drums' ? homeFilters : DEFAULT_HOME_FILTERS,
  });

  const savedHomeScrollRef = useRef<number>(0);
  const [restoreScrollY, setRestoreScrollY] = useState<number>(0);
  const enteredFromHomeRef = useRef<boolean>(false);

  const stopAudioSafely = useCallback(
    (options?: { preservePianoTail?: boolean; preserveGuitarTail?: boolean }) => {
      try {
        if (options?.preservePianoTail) {
          pianoAudio.releaseAllWithTail();
        } else {
          pianoAudio.stopAll();
        }
      } catch {
        // Ignore audio shutdown errors on mobile Safari
      }
      try {
        violinAudio.stopAll();
      } catch {
        // Ignore violin audio shutdown errors on mobile Safari
      }
      try {
        if (options?.preserveGuitarTail) {
          guitarAudio.releaseAllWithTail();
        } else {
          guitarAudio.stopAll();
        }
      } catch {
        // Ignore guitar audio shutdown errors on mobile Safari
      }
    try {
      drumAudio.stopAll();
    } catch {
      // Ignore drum audio shutdown errors on mobile Safari
    }
    try {
      metronomeAudio.stopAll();
    } catch {
      // Ignore metronome shutdown errors on mobile Safari
    }
    try {
      solfegeVoiceAudio.stopAll();
    } catch {
      // Ignore vocal solfege shutdown errors on mobile Safari
    }
  }, []);

  // Silently preload the active instrument's 3D player bundle and models during idle time.
  useEffect(() => {
    if (
      selectedSong !== null ||
      selectedViolinSong !== null ||
      selectedGuitarSong !== null ||
      selectedDrumSong !== null
    ) {
      return;
    }
    if (parseSongSlugFromPathname(window.location.pathname) !== null) return;
    if (instrument === 'drums') {
      return scheduleIdleDrumPreload();
    }
    if (instrument === 'guitar') {
      return scheduleIdleGuitarPreload();
    }
    if (instrument === 'violin') {
      return scheduleIdleViolinPreload();
    }
    return scheduleIdlePlayerPreload();
  }, [selectedSong, selectedViolinSong, selectedGuitarSong, selectedDrumSong, instrument]);

  // Drop in-memory cached scores immediately when the Service Worker reports server-side updates.
  useEffect(() => {
    return onScoresInvalidated((urls) => {
      invalidateLoadedScoreCache(urls);
    });
  }, []);

  const loadSongBySlugInternal = useCallback(async (songSlug: string, label?: string, uiId?: string) => {
    if (loadAbortRef.current) {
      loadAbortRef.current.abort();
      loadAbortRef.current = null;
    }
    const controller = new AbortController();
    loadAbortRef.current = controller;
    const reqId = ++loadRequestRef.current;
    let timedOut = false;
    let reloading = false;
    setLoadError(null);
    setRetryTarget(null);

    // Lazy lookup order: Piano -> Violin -> Guitar -> Drums so `/` downloads 0 B of
    // Violin/Guitar/Drums, `/violin` downloads 0 B of Guitar/Drums, and `/guitar` downloads 0 B of Drums.
    const pianoEntry = getCatalogEntryBySlug(songSlug);
    const cachedViolinCat = getCachedViolinCatalogModule();
    let violinCatMod = cachedViolinCat;
    let violinEntry = cachedViolinCat?.getViolinCatalogEntryBySlug(songSlug);
    if (!pianoEntry && !violinEntry) {
      try {
        violinCatMod = await loadViolinCatalogModule();
        if (loadRequestRef.current !== reqId) return;
        violinEntry = violinCatMod.getViolinCatalogEntryBySlug(songSlug);
      } catch {
        // Fall through to Guitar / standard error handling if violin catalog chunk fails
      }
    }

    if (!pianoEntry && !violinEntry) {
      const cachedGuitarCat = getCachedGuitarCatalogModule();
      let guitarCatMod = cachedGuitarCat;
      let guitarEntry = cachedGuitarCat?.getGuitarCatalogEntryBySlug(songSlug);
      if (!guitarEntry) {
        try {
          guitarCatMod = await loadGuitarCatalogModule();
          if (loadRequestRef.current !== reqId) return;
          guitarEntry = guitarCatMod.getGuitarCatalogEntryBySlug(songSlug);
        } catch {
          // Fall through to standard error handling if guitar catalog chunk fails
        }
      }
      if (guitarEntry && guitarCatMod) {
        const cachedGuitarMod = getCachedGuitarPlayerModule();
        if (!cachedGuitarMod) {
          setLoadingSongId(uiId ?? guitarEntry.id);
        }
        const timeoutId = window.setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, 15000);
        try {
          const [fullGuitarSong, guitarMod] = await Promise.all([
            guitarCatMod.loadGuitarSongBySlug(songSlug, controller.signal),
            cachedGuitarMod
              ? Promise.resolve(cachedGuitarMod)
              : loadGuitarPlayerModule({ signal: controller.signal }),
          ]);
          if (loadRequestRef.current !== reqId) return;
          if (!fullGuitarSong) {
            const ui = getUiText(detectUiLanguage());
            throw new Error(
              ui.errors.scoreNotFound(ui.guitar.instrumentGuitar, label ?? songSlug),
            );
          }
          ensureFallbackQueueForSong(fullGuitarSong.id, 'guitar', guitarCatMod.GUITAR_CATALOG);
          setInstrument('guitar');
          setGuitarPlayer(guitarMod);
          setSelectedSong(null);
          setSelectedViolinSong(null);
          setSelectedDrumSong(null);
          setSelectedGuitarSong(fullGuitarSong);
          setRetryTarget(null);
        } catch (err) {
          if (loadRequestRef.current !== reqId) return;
          const ui = getUiText(detectUiLanguage());
          const msg =
            err instanceof Error
              ? err.message
              : ui.errors.scoreLoadFailed(ui.guitar.instrumentGuitar, label ?? songSlug);
          setLoadError(msg);
          setRetryTarget({ slug: songSlug, label, uiId });
          setSelectedGuitarSong(null);
        } finally {
          window.clearTimeout(timeoutId);
          if (loadAbortRef.current === controller) {
            loadAbortRef.current = null;
          }
          if (loadRequestRef.current === reqId) {
            setLoadingSongId(null);
          }
        }
        return;
      }

      const cachedDrumCat = getCachedDrumCatalogModule();
      let drumCatMod = cachedDrumCat;
      let drumEntry = cachedDrumCat?.getDrumCatalogEntryBySlug(songSlug);
      if (!drumEntry) {
        try {
          drumCatMod = await loadDrumCatalogModule();
          if (loadRequestRef.current !== reqId) return;
          drumEntry = drumCatMod.getDrumCatalogEntryBySlug(songSlug);
        } catch {
          // Fall through to standard error handling if drum catalog chunk fails
        }
      }
      if (drumEntry && drumCatMod) {
        const cachedDrumMod = getCachedDrumPlayerModule();
        if (!cachedDrumMod) {
          setLoadingSongId(uiId ?? drumEntry.id);
        }
        const timeoutId = window.setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, 15000);
        try {
          const [fullDrumSong, drumMod] = await Promise.all([
            drumCatMod.loadDrumSongBySlug(songSlug, controller.signal),
            cachedDrumMod
              ? Promise.resolve(cachedDrumMod)
              : loadDrumPlayerModule({ signal: controller.signal }),
          ]);
          if (loadRequestRef.current !== reqId) return;
          if (!fullDrumSong) {
            const ui = getUiText(detectUiLanguage());
            throw new Error(
              ui.errors.scoreNotFound(ui.drums.instrumentDrums, label ?? songSlug),
            );
          }
          ensureFallbackQueueForSong(fullDrumSong.id, 'drums', drumCatMod.DRUM_SONG_CATALOG);
          setInstrument('drums');
          setDrumPlayer(drumMod);
          setSelectedSong(null);
          setSelectedViolinSong(null);
          setSelectedGuitarSong(null);
          setSelectedDrumSong(fullDrumSong);
          setRetryTarget(null);
        } catch (err) {
          if (loadRequestRef.current !== reqId) return;
          const ui = getUiText(detectUiLanguage());
          const msg =
            err instanceof Error
              ? err.message
              : ui.errors.scoreLoadFailed(ui.drums.instrumentDrums, label ?? songSlug);
          setLoadError(msg);
          setRetryTarget({ slug: songSlug, label, uiId });
          setSelectedDrumSong(null);
        } finally {
          window.clearTimeout(timeoutId);
          if (loadAbortRef.current === controller) {
            loadAbortRef.current = null;
          }
          if (loadRequestRef.current === reqId) {
            setLoadingSongId(null);
          }
        }
        return;
      }
    }

    if (violinEntry && violinCatMod) {
      const cachedViolinMod = getCachedViolinPlayerModule();
      if (!cachedViolinMod) {
        setLoadingSongId(uiId ?? violinEntry.id);
      }
      const timeoutId = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 15000);
      try {
        const [fullViolinSong, violinMod] = await Promise.all([
          violinCatMod.loadViolinSongBySlug(songSlug, controller.signal),
          cachedViolinMod
            ? Promise.resolve(cachedViolinMod)
            : loadViolinPlayerModule({ signal: controller.signal }),
        ]);
        if (loadRequestRef.current !== reqId) return;
        if (!fullViolinSong) {
          const ui = getUiText(detectUiLanguage());
          throw new Error(
            ui.errors.scoreNotFound(ui.violin.instrumentViolin, label ?? songSlug),
          );
        }
        ensureFallbackQueueForSong(fullViolinSong.id, 'violin', violinCatMod.VIOLIN_CATALOG);
        setInstrument('violin');
        setViolinPlayer(violinMod);
        setSelectedSong(null);
        setSelectedGuitarSong(null);
        setSelectedDrumSong(null);
        setSelectedViolinSong(fullViolinSong);
        setRetryTarget(null);
      } catch (err) {
        if (loadRequestRef.current !== reqId) return;
        const ui = getUiText(detectUiLanguage());
        const msg =
          err instanceof Error
            ? err.message
            : ui.errors.scoreLoadFailed(ui.violin.instrumentViolin, label ?? songSlug);
        setLoadError(msg);
        setRetryTarget({ slug: songSlug, label, uiId });
        setSelectedViolinSong(null);
      } finally {
        window.clearTimeout(timeoutId);
        if (loadAbortRef.current === controller) {
          loadAbortRef.current = null;
        }
        if (loadRequestRef.current === reqId) {
          setLoadingSongId(null);
        }
      }
      return;
    }

    setLoadingSongId(uiId ?? getCatalogEntryBySlug(songSlug)?.id ?? null);

    // Observe import failures even if the score fails first. A dynamic import can't be
    // cancelled, but navigation or the score timeout must also stop waiting for it.
    const playerRequest = Promise.race([
      Promise.allSettled([loadPlayerModule({ signal: controller.signal })]),
      new Promise<null>((resolve) => {
        controller.signal.addEventListener('abort', () => resolve(null), { once: true });
      }),
    ]);
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 15000);

    try {
      const fullSong = await loadSongBySlug(songSlug, controller.signal);
      if (loadRequestRef.current !== reqId) return;
      const playerResult = (await playerRequest)?.[0];
      if (loadRequestRef.current !== reqId) return;
      if (!playerResult || controller.signal.aborted) {
        throw new Error(getUiText(detectUiLanguage()).errors.loadingTimeout);
      }
      if (playerResult.status === 'rejected') throw playerResult.reason;
      ensureFallbackQueueForSong(fullSong.id, 'piano');
      setPlayer(playerResult.value);
      setSelectedViolinSong(null);
      setSelectedGuitarSong(null);
      setSelectedDrumSong(null);
      setSelectedSong(fullSong);
      setRetryTarget(null);
    } catch (err) {
      if (loadRequestRef.current !== reqId) return;
      if (isPlayerModuleReloadingError(err)) {
        reloading = true;
        return;
      }
      const isAbort =
        (err instanceof DOMException && err.name === 'AbortError') ||
        (err instanceof Error && err.name === 'AbortError');
      if (isAbort && !timedOut) {
        return;
      }
      const ui = getUiText(detectUiLanguage());
      const effectiveError = isAbort && timedOut
        ? new Error(ui.errors.loadingTimeout)
        : err;
      const rawMessage =
        effectiveError instanceof Error
          ? effectiveError.message
          : ui.errors.scoreLoadFailed(ui.violin.instrumentPiano, label ?? songSlug);
      const friendlyMessage = formatPlayerLoadError(effectiveError, {
        songLabel: label ?? songSlug,
      });
      reportClientEvent('score_load_fail', {
        songId: uiId ?? getCatalogEntryBySlug(songSlug)?.id ?? songSlug,
        message: rawMessage,
      });
      setLoadError(friendlyMessage);
      setRetryTarget({ slug: songSlug, label, uiId });
      setSelectedSong(null);
    } finally {
      window.clearTimeout(timeoutId);
      if (loadAbortRef.current === controller) {
        loadAbortRef.current = null;
      }
      if (loadRequestRef.current === reqId && !reloading) {
        setLoadingSongId(null);
      }
    }
  }, [ensureFallbackQueueForSong]);

  // Keep current song ID synced for client diagnostic telemetry
  useEffect(() => {
    setDiagSongId(
      selectedSong?.id ??
        selectedViolinSong?.id ??
        selectedGuitarSong?.id ??
        selectedDrumSong?.id ??
        '',
    );
  }, [selectedSong, selectedViolinSong, selectedGuitarSong, selectedDrumSong]);

  const activeTitleTarget = useMemo(() => {
    if (selectedSong) return { song: selectedSong, instrument: 'piano' as const };
    if (selectedViolinSong) return { song: selectedViolinSong, instrument: 'violin' as const };
    if (selectedGuitarSong) return { song: selectedGuitarSong, instrument: 'guitar' as const };
    if (selectedDrumSong) return { song: selectedDrumSong, instrument: 'drums' as const };
    return null;
  }, [selectedSong, selectedViolinSong, selectedGuitarSong, selectedDrumSong]);

  const activeLocalizedCatalog = useLocalizedCatalog(
    lang,
    activeTitleTarget?.instrument ?? 'piano',
    activeTitleTarget !== null,
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = formatDocumentTitle(
      lang,
      activeTitleTarget?.song,
      activeLocalizedCatalog,
    );
  }, [lang, localeRevision, activeTitleTarget, activeLocalizedCatalog]);

  // Persist user visualizer settings
  useEffect(() => {
    saveVisualizerSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveViolinSettings(violinSettings);
  }, [violinSettings]);

  useEffect(() => {
    saveGuitarSettings(guitarSettings);
  }, [guitarSettings]);

  useEffect(() => {
    saveDrumSettings(drumSettings);
  }, [drumSettings]);

  // Initial route check: support direct page load / refresh on /song/<slug>
  useEffect(() => {
    const initialSongSlug = parseSongSlugFromPathname(window.location.pathname);
    if (initialSongSlug) {
      enteredFromHomeRef.current = false;
      void loadSongBySlugInternal(initialSongSlug);
    }
  }, [loadSongBySlugInternal]);

  // Keep URL query params synced with Home filters for Piano (/), Violin (/violin), Guitar (/guitar) and Drums (/drums)
  useEffect(() => {
    if (
      selectedSong !== null ||
      selectedViolinSong !== null ||
      selectedGuitarSong !== null ||
      selectedDrumSong !== null
    ) {
      return;
    }
    if (parseSongSlugFromPathname(window.location.pathname) !== null) return;
    const nextUrl = buildHomeUrl(homeFilters, instrument);
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (currentUrl !== nextUrl) {
      window.history.replaceState(
        { view: instrument === 'piano' ? 'home' : instrument },
        '',
        nextUrl,
      );
    }
  }, [homeFilters, selectedSong, selectedViolinSong, selectedGuitarSong, selectedDrumSong, instrument]);

  // Handle browser Back / Forward navigation & iOS Safari bfcache restore
  useEffect(() => {
    const handlePopState = () => {
      const songSlug = parseSongSlugFromPathname(window.location.pathname);
      if (songSlug) {
        void loadSongBySlugInternal(songSlug);
      } else {
        if (loadAbortRef.current) {
          loadAbortRef.current.abort();
          loadAbortRef.current = null;
        }
        loadRequestRef.current += 1;
        setLoadingSongId(null);
        setLoadError(null);
        const nextInstrument: InstrumentMode = instrumentFromPathname(window.location.pathname);
        stopAudioSafely({
          preservePianoTail: nextInstrument === 'piano',
          preserveGuitarTail: nextInstrument === 'guitar',
        });
        setSelectedSong(null);
        setSelectedViolinSong(null);
        setSelectedGuitarSong(null);
        setSelectedDrumSong(null);
        setInstrument(nextInstrument);
        setHomeFilters(parseFiltersFromSearch(window.location.search));
        setRestoreScrollY(savedHomeScrollRef.current);
      }
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      if (loadAbortRef.current) {
        loadAbortRef.current.abort();
        loadAbortRef.current = null;
      }
      loadRequestRef.current += 1;
      setLoadingSongId(null);
      setLoadError(null);
      const songSlug = parseSongSlugFromPathname(window.location.pathname);
      if (!songSlug) {
        stopAudioSafely();
        setSelectedSong(null);
        setSelectedViolinSong(null);
        setSelectedGuitarSong(null);
        setSelectedDrumSong(null);
        const nextInstrument: InstrumentMode = instrumentFromPathname(window.location.pathname);
        setInstrument(nextInstrument);
        setHomeFilters(parseFiltersFromSearch(window.location.search));
        setRestoreScrollY(savedHomeScrollRef.current);
      } else {
        setSelectedSong((cur) => (cur?.slug === songSlug ? cur : null));
        setSelectedViolinSong((cur) => (cur?.slug === songSlug ? cur : null));
        setSelectedGuitarSong((cur) => (cur?.slug === songSlug ? cur : null));
        setSelectedDrumSong((cur) => (cur?.slug === songSlug ? cur : null));
        void loadSongBySlugInternal(songSlug);
      }
    };

    // Keep playing smoothly when switching tabs or returning to Home Screen;
    // only mark pre-unlock background transitions so WebKit can recreate safely if needed.
    const markBackgrounded = () => {
      pianoAudio.markBackgrounded();
    };
    const handlePageHide = () => {
      pianoAudio.markBackgrounded();
      try {
        pianoAudio.stopAll();
      } catch {
        // Ignore audio shutdown errors on mobile Safari
      }
    };
    const onVisibilityChange = () => {
      if (document.hidden) markBackgrounded();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('pageshow', handlePageShow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [loadSongBySlugInternal, stopAudioSafely]);

  // Prime only on the catalog. A direct song load must respect autoplay policy.
  useEffect(() => {
    if (
      selectedSong ||
      selectedViolinSong ||
      selectedGuitarSong ||
      selectedDrumSong ||
      parseSongSlugFromPathname(window.location.pathname)
    ) {
      return;
    }
    const events = ['pointerdown', 'touchstart', 'click'];
    const cleanup = () => {
      for (const event of events) window.removeEventListener(event, prime, true);
    };
    const prime = () => {
      cleanup();
      if (instrument === 'drums') {
        void drumAudio.ensureReady();
      } else if (instrument === 'guitar') {
        void guitarAudio.ensureReady();
      } else if (instrument === 'violin') {
        void violinAudio.ensureReady();
      } else {
        void pianoAudio.recoverAfterBackground({ fromGesture: true });
      }
    };
    for (const event of events) {
      window.addEventListener(event, prime, { capture: true, passive: true });
    }
    return cleanup;
  }, [selectedSong, selectedViolinSong, selectedGuitarSong, selectedDrumSong, instrument]);

  const handleSelectSong = useCallback(
    async (
      entry: SongCatalogEntry,
      playlistContext?: { items: PlaylistItem[]; source: PlaylistSourceInfo },
    ) => {
      // Touch activation may arrive only on click. Never wait for the player or score.
      void pianoAudio.recoverAfterBackground({ fromGesture: true });

      // Save current home scroll position before leaving the catalog
      const homeEl = document.querySelector('.home-page') as HTMLElement | null;
      savedHomeScrollRef.current = homeEl ? homeEl.scrollTop : 0;
      enteredFromHomeRef.current = true;

      const songSlug = entry.slug;
      const curLang = detectUiLanguage();
      const songLabel = isChineseLanguage(curLang)
        ? entry.titleZh
        : entry.titleEn || entry.titleZh;
      if (!songSlug) {
        reportClientEvent('score_load_fail', {
          songId: entry.id,
          message: 'missing_slug',
        });
        const ui = getUiText(curLang);
        setLoadError(ui.errors.scoreNotFound(ui.violin.instrumentPiano, songLabel));
        return;
      }

      if (playlistContext && playlistContext.items.length > 0) {
        setPlaylistStateSynced(
          createPlaylistState(
            playlistContext.items,
            entry.id,
            playOrderModeRef.current,
            playlistContext.source,
          ),
        );
      } else {
        setPlaylistStateSynced(null);
      }

      window.history.pushState(
        { view: 'song', songSlug, fromHome: true },
        '',
        `/song/${encodeURIComponent(songSlug)}`,
      );

      await loadSongBySlugInternal(songSlug, songLabel, entry.id);
    },
    [loadSongBySlugInternal, setPlaylistStateSynced],
  );

  const handleSelectImportedSong = useCallback(
    async (
      record: ImportedMidiRecord,
      playlistContext?: { items: PlaylistItem[]; source: PlaylistSourceInfo },
    ) => {
      void pianoAudio.recoverAfterBackground({ fromGesture: true });
      const homeEl = document.querySelector('.home-page') as HTMLElement | null;
      savedHomeScrollRef.current = homeEl ? homeEl.scrollTop : 0;
      enteredFromHomeRef.current = false;

      if (playlistContext && playlistContext.items.length > 0) {
        setPlaylistStateSynced(
          createPlaylistState(
            playlistContext.items,
            record.id,
            playOrderModeRef.current,
            playlistContext.source,
          ),
        );
      } else {
        const list = importedSongsRef.current;
        const items = list.map(importedRecordToPlaylistItem);
        if (items.length > 0) {
          setPlaylistStateSynced(
            createPlaylistState(items, record.id, playOrderModeRef.current, {
              ...DEFAULT_HOME_FILTERS,
              instrument: 'piano',
              isImportedList: true,
            }),
          );
        } else {
          setPlaylistStateSynced(null);
        }
      }

      setLoadError(null);
      setRetryTarget(null);
      setLoadingSongId(record.id);
      try {
        const playerMod = getCachedPlayerModule() ?? (await loadPlayerModule());
        setPlayer(playerMod);
        setSelectedViolinSong(null);
        setSelectedGuitarSong(null);
        setSelectedDrumSong(null);
        setSelectedSong(recordToSongDefinition(record));
      } catch (err) {
        const curLang = detectUiLanguage();
        const songLabel = isChineseLanguage(curLang)
          ? record.entry.titleZh
          : record.entry.titleEn || record.entry.titleZh;
        setLoadError(
          formatPlayerLoadError(err, { songLabel }),
        );
      } finally {
        setLoadingSongId(null);
      }
    },
    [setPlaylistStateSynced],
  );

  const handleImportMidiFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files);
      if (list.length === 0) return;
      setLoadError(null);
      setRetryTarget(null);
      const ui = getUiText(detectUiLanguage());
      const newRecords: ImportedMidiRecord[] = [];
      const errors: string[] = [];

      for (const file of list) {
        try {
          const buffer = await file.arrayBuffer();
          const parsed = parseMidiBuffer(buffer, file.name);
          await saveImportedSong(parsed.record);
          newRecords.push(parsed.record);
        } catch (err) {
          const reason =
            err instanceof Error
              ? err.message
              : ui.errors.invalidMidi;
          errors.push(ui.home.importMidiError(file.name, reason));
        }
      }

      if (newRecords.length > 0) {
        setImportedSongs((prev) => {
          const merged = [...newRecords.reverse(), ...prev];
          const seen = new Set<string>();
          return merged.filter((item) => {
            if (seen.has(item.id)) return false;
            seen.add(item.id);
            return true;
          });
        });
        if (list.length === 1) {
          await handleSelectImportedSong(newRecords[0]);
        }
      }
      if (errors.length > 0) {
        setLoadError(errors.join(' · '));
      }
    },
    [handleSelectImportedSong],
  );

  const handleDeleteImportedSong = useCallback(async (id: string) => {
    await deleteImportedSong(id);
    if (isFavorite('piano', id)) toggleFavorite('piano', id);
    setImportedSongs((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleBackHome = useCallback(() => {
    if (loadAbortRef.current) {
      loadAbortRef.current.abort();
      loadAbortRef.current = null;
    }
    loadRequestRef.current += 1;
    stopAudioSafely({ preservePianoTail: true });
    setLoadingSongId(null);
    setLoadError(null);
    setSelectedSong(null);
    setRestoreScrollY(savedHomeScrollRef.current);

    if (enteredFromHomeRef.current && window.history.state?.fromHome) {
      enteredFromHomeRef.current = false;
      window.history.back();
      return;
    }

    enteredFromHomeRef.current = false;
    window.history.replaceState({ view: 'home' }, '', buildHomeUrl(homeFiltersRef.current));
  }, [stopAudioSafely]);

  const handleHomeScrollChange = useCallback((scrollY: number) => {
    savedHomeScrollRef.current = scrollY;
  }, []);

  const handleUpdateSettings = useCallback(
    (patch: Partial<VisualizerSettings>) => {
      setSettings((prev) => applyVisualizerSettingsPatch(prev, patch));
    },
    [],
  );

  const handleUpdateViolinSettings = useCallback(
    (patch: Partial<ViolinVisualizerSettings>) => {
      setViolinSettings((prev) => applyViolinSettingsPatch(prev, patch));
    },
    [],
  );

  const handleUpdateGuitarSettings = useCallback(
    (patch: Partial<GuitarVisualizerSettings>) => {
      setGuitarSettings((prev) => applyGuitarSettingsPatch(prev, patch));
    },
    [],
  );

  const handleUpdateDrumSettings = useCallback(
    (patch: Partial<DrumVisualizerSettings>) => {
      setDrumSettings((prev) => applyDrumSettingsPatch(prev, patch));
    },
    [],
  );

  const handleSwitchInstrument = useCallback(
    (next: InstrumentMode) => {
      if (next === instrument) return;
      stopAudioSafely();
      setLoadError(null);
      setRetryTarget(null);
      setSelectedSong(null);
      setSelectedViolinSong(null);
      setSelectedGuitarSong(null);
      setSelectedDrumSong(null);
      savedFiltersByInstrumentRef.current[instrument] = homeFiltersRef.current;
      const nextFilters =
        savedFiltersByInstrumentRef.current[next] ?? DEFAULT_HOME_FILTERS;
      setHomeFilters(nextFilters);
      setInstrument(next);
      const targetUrl = buildHomeUrl(nextFilters, next);
      window.history.pushState(
        { view: next === 'piano' ? 'home' : next },
        '',
        targetUrl,
      );
    },
    [instrument, stopAudioSafely],
  );

  const handleSelectViolinSong = useCallback(
    async (
      entry: ViolinSongCatalogEntry,
      playlistContext?: { items: PlaylistItem[]; source: PlaylistSourceInfo },
    ) => {
      // Unlock Web Audio synchronously within the user click gesture before async score fetch.
      void violinAudio.ensureReady();
      const homeEl = document.querySelector('.home-page') as HTMLElement | null;
      savedHomeScrollRef.current = homeEl ? homeEl.scrollTop : 0;
      enteredFromHomeRef.current = true;
      if (playlistContext && playlistContext.items.length > 0) {
        setPlaylistStateSynced(
          createPlaylistState(
            playlistContext.items,
            entry.id,
            playOrderModeRef.current,
            playlistContext.source,
          ),
        );
      } else {
        setPlaylistStateSynced(null);
      }
      window.history.pushState(
        { view: 'song', songSlug: entry.slug, fromHome: true, instrument: 'violin' },
        '',
        `/song/${encodeURIComponent(entry.slug)}`,
      );
      const curLang = detectUiLanguage();
      const songLabel = isChineseLanguage(curLang)
        ? entry.titleZh
        : entry.titleEn || entry.titleZh;
      await loadSongBySlugInternal(entry.slug, songLabel, entry.id);
    },
    [loadSongBySlugInternal, setPlaylistStateSynced],
  );

  const handleBackFromViolin = useCallback(() => {
    if (loadAbortRef.current) {
      loadAbortRef.current.abort();
      loadAbortRef.current = null;
    }
    loadRequestRef.current += 1;
    stopAudioSafely();
    setLoadingSongId(null);
    setLoadError(null);
    setSelectedViolinSong(null);
    setInstrument('violin');
    setRestoreScrollY(savedHomeScrollRef.current);

    if (enteredFromHomeRef.current && window.history.state?.fromHome) {
      enteredFromHomeRef.current = false;
      window.history.back();
      return;
    }

    enteredFromHomeRef.current = false;
    window.history.replaceState(
      { view: 'violin' },
      '',
      buildHomeUrl(homeFiltersRef.current, 'violin'),
    );
  }, [stopAudioSafely]);

  const handleSelectGuitarSong = useCallback(
    async (
      entry: GuitarSongCatalogEntry,
      playlistContext?: { items: PlaylistItem[]; source: PlaylistSourceInfo },
    ) => {
      // Unlock Web Audio synchronously within the click gesture before async score fetch.
      void guitarAudio.ensureReady();
      const homeEl = document.querySelector('.home-page') as HTMLElement | null;
      savedHomeScrollRef.current = homeEl ? homeEl.scrollTop : 0;
      enteredFromHomeRef.current = true;
      if (playlistContext && playlistContext.items.length > 0) {
        setPlaylistStateSynced(
          createPlaylistState(
            playlistContext.items,
            entry.id,
            playOrderModeRef.current,
            playlistContext.source,
          ),
        );
      } else {
        setPlaylistStateSynced(null);
      }
      window.history.pushState(
        { view: 'song', songSlug: entry.slug, fromHome: true, instrument: 'guitar' },
        '',
        `/song/${encodeURIComponent(entry.slug)}`,
      );
      const curLang = detectUiLanguage();
      const songLabel = isChineseLanguage(curLang)
        ? entry.titleZh
        : entry.titleEn || entry.titleZh;
      await loadSongBySlugInternal(entry.slug, songLabel, entry.id);
    },
    [loadSongBySlugInternal, setPlaylistStateSynced],
  );

  const handleBackFromGuitar = useCallback(() => {
    if (loadAbortRef.current) {
      loadAbortRef.current.abort();
      loadAbortRef.current = null;
    }
    loadRequestRef.current += 1;
    stopAudioSafely({ preserveGuitarTail: true });
    setLoadingSongId(null);
    setLoadError(null);
    setSelectedGuitarSong(null);
    setInstrument('guitar');
    setRestoreScrollY(savedHomeScrollRef.current);

    if (enteredFromHomeRef.current && window.history.state?.fromHome) {
      enteredFromHomeRef.current = false;
      window.history.back();
      return;
    }

    enteredFromHomeRef.current = false;
    window.history.replaceState(
      { view: 'guitar' },
      '',
      buildHomeUrl(homeFiltersRef.current, 'guitar'),
    );
  }, [stopAudioSafely]);

  const handleSelectDrumSong = useCallback(
    async (
      entry: DrumSongCatalogEntry,
      playlistContext?: { items: PlaylistItem[]; source: PlaylistSourceInfo },
    ) => {
      // Unlock Web Audio synchronously within the click gesture before async score fetch.
      void drumAudio.ensureReady();
      if (entry.hasBackingTrack) {
        void pianoAudio.recoverAfterBackground({ fromGesture: true });
      }
      const homeEl = document.querySelector('.home-page') as HTMLElement | null;
      savedHomeScrollRef.current = homeEl ? homeEl.scrollTop : 0;
      enteredFromHomeRef.current = true;
      if (playlistContext && playlistContext.items.length > 0) {
        setPlaylistStateSynced(
          createPlaylistState(
            playlistContext.items,
            entry.id,
            playOrderModeRef.current,
            playlistContext.source,
          ),
        );
      } else {
        setPlaylistStateSynced(null);
      }
      window.history.pushState(
        { view: 'song', songSlug: entry.slug, fromHome: true, instrument: 'drums' },
        '',
        `/song/${encodeURIComponent(entry.slug)}`,
      );
      const curLang = detectUiLanguage();
      const songLabel = isChineseLanguage(curLang)
        ? entry.titleZh
        : entry.titleEn || entry.titleZh;
      await loadSongBySlugInternal(entry.slug, songLabel, entry.id);
    },
    [loadSongBySlugInternal, setPlaylistStateSynced],
  );

  const handleBackFromDrums = useCallback(() => {
    if (loadAbortRef.current) {
      loadAbortRef.current.abort();
      loadAbortRef.current = null;
    }
    loadRequestRef.current += 1;
    stopAudioSafely();
    setLoadingSongId(null);
    setLoadError(null);
    setSelectedDrumSong(null);
    setInstrument('drums');
    setRestoreScrollY(savedHomeScrollRef.current);

    if (enteredFromHomeRef.current && window.history.state?.fromHome) {
      enteredFromHomeRef.current = false;
      window.history.back();
      return;
    }

    enteredFromHomeRef.current = false;
    window.history.replaceState(
      { view: 'drums' },
      '',
      buildHomeUrl(homeFiltersRef.current, 'drums'),
    );
  }, [stopAudioSafely]);

  const switchToPlaylistItem = useCallback(
    async (
      targetItem: PlaylistItem,
      nextState: PlaylistState,
      options: { fromUserGesture: boolean },
    ) => {
      setPlaylistStateSynced(nextState);
      // Track switch cancels the previous song immediately; only Back-to-Home preserves the piano tail.
      stopAudioSafely({ preservePianoTail: false });

      if (targetItem.isImported) {
        if (options.fromUserGesture) {
          void pianoAudio.recoverAfterBackground({ fromGesture: true });
        }
        if (loadAbortRef.current) {
          loadAbortRef.current.abort();
          loadAbortRef.current = null;
        }
        loadRequestRef.current += 1;
        const record = importedSongsRef.current.find((r) => r.id === targetItem.id);
        if (!record) {
          const curLang = detectUiLanguage();
          const ui = getUiText(curLang);
          const title = isChineseLanguage(curLang)
            ? targetItem.titleZh
            : targetItem.titleEn || targetItem.titleZh;
          setLoadError(ui.errors.importedNotFound(title));
          return;
        }
        setLoadError(null);
        setRetryTarget(null);
        setLoadingSongId(record.id);
        try {
          const playerMod = getCachedPlayerModule() ?? (await loadPlayerModule());
          setPlayer(playerMod);
          setSelectedViolinSong(null);
          setSelectedGuitarSong(null);
          setSelectedDrumSong(null);
          setSelectedSong(recordToSongDefinition(record));
        } catch (err) {
          const curLang = detectUiLanguage();
          const songLabel = isChineseLanguage(curLang)
            ? record.entry.titleZh
            : record.entry.titleEn || record.entry.titleZh;
          setLoadError(formatPlayerLoadError(err, { songLabel }));
        } finally {
          setLoadingSongId(null);
        }
        return;
      }

      if (options.fromUserGesture) {
        if (targetItem.instrument === 'drums') {
          void drumAudio.ensureReady();
        } else if (targetItem.instrument === 'guitar') {
          void guitarAudio.ensureReady();
        } else if (targetItem.instrument === 'violin') {
          void violinAudio.ensureReady();
        } else {
          void pianoAudio.recoverAfterBackground({ fromGesture: true });
        }
      }

      const targetSlug = targetItem.slug;
      window.history.replaceState(
        {
          view: 'song',
          songSlug: targetSlug,
          fromHome: enteredFromHomeRef.current,
          instrument: targetItem.instrument,
        },
        '',
        `/song/${encodeURIComponent(targetSlug)}`,
      );
      const label = isChineseLanguage(detectUiLanguage())
        ? targetItem.titleZh
        : targetItem.titleEn || targetItem.titleZh;
      await loadSongBySlugInternal(targetSlug, label, targetItem.id);
    },
    [loadSongBySlugInternal, setPlaylistStateSynced, stopAudioSafely],
  );

  const handlePlaylistPrev = useCallback(() => {
    const cur = playlistStateRef.current;
    if (!cur) return;
    const step = stepPlaylistPrev(cur);
    if (step.action === 'switch' && step.targetItem) {
      void switchToPlaylistItem(step.targetItem, step.nextState, { fromUserGesture: true });
    }
  }, [switchToPlaylistItem]);

  const handlePlaylistNext = useCallback(() => {
    const cur = playlistStateRef.current;
    if (!cur) return;
    const step = stepPlaylistNext(cur, { manual: true });
    if (step.action === 'switch' && step.targetItem) {
      void switchToPlaylistItem(step.targetItem, step.nextState, { fromUserGesture: true });
    }
  }, [switchToPlaylistItem]);

  const handlePlaylistSongEnded = useCallback(() => {
    const cur = playlistStateRef.current;
    if (!cur) return;
    const step = stepPlaylistNext(cur, { manual: false });
    if (step.action === 'switch' && step.targetItem) {
      void switchToPlaylistItem(step.targetItem, step.nextState, { fromUserGesture: false });
    }
  }, [switchToPlaylistItem]);

  const handlePlaylistSelectIndex = useCallback(
    (index: number) => {
      const cur = playlistStateRef.current;
      if (!cur) return;
      const step = jumpToPlaylistIndex(cur, index);
      if (step.action === 'switch' && step.targetItem) {
        void switchToPlaylistItem(step.targetItem, step.nextState, { fromUserGesture: true });
      }
    },
    [switchToPlaylistItem],
  );

  const handlePlaylistSetMode = useCallback(
    (nextMode: PlayOrderMode) => {
      playOrderModeRef.current = nextMode;
      setPlayOrderMode(nextMode);
      savePlayOrderMode(nextMode);
      const cur = playlistStateRef.current;
      if (cur) {
        setPlaylistStateSynced(setPlaylistMode(cur, nextMode));
      }
    },
    [setPlaylistStateSynced],
  );

  const handlePlaylistCycleMode = useCallback(() => {
    handlePlaylistSetMode(cyclePlayOrderMode(playOrderModeRef.current));
  }, [handlePlaylistSetMode]);

  const handlePlaylistReshuffle = useCallback(() => {
    playOrderModeRef.current = 'shuffle';
    setPlayOrderMode('shuffle');
    savePlayOrderMode('shuffle');
    const cur = playlistStateRef.current;
    if (cur) {
      setPlaylistStateSynced(reshufflePlaylist(cur));
    }
  }, [setPlaylistStateSynced]);

  const isPlayingSong = Boolean(
    selectedSong || selectedViolinSong || selectedGuitarSong || selectedDrumSong,
  );

  // Idle-prefetch the upcoming piano score so track switches feel instantaneous.
  useEffect(() => {
    if (!isPlayingSong || !playlistState) return;
    const upcoming = getNextTrack(playlistState);
    if (!upcoming || upcoming.isImported || upcoming.instrument !== 'piano' || !upcoming.scoreUrl) {
      return;
    }
    const url = upcoming.scoreUrl;
    if (typeof window.requestIdleCallback === 'function') {
      const idleId = window.requestIdleCallback(() => prefetchSingleScore(url), { timeout: 1500 });
      return () => {
        if (typeof window.cancelIdleCallback === 'function') {
          window.cancelIdleCallback(idleId);
        }
      };
    }
    const timerId = window.setTimeout(() => prefetchSingleScore(url), 400);
    return () => window.clearTimeout(timerId);
  }, [isPlayingSong, playlistState]);

  const composerSongs = useMemo(() => {
    if (!activeTitleTarget) return [];
    const { song, instrument } = activeTitleTarget;
    if (instrument === 'piano' && importedSongs.some((item) => item.id === song.id)) {
      return getSongsByComposer(importedSongs.map(importedRecordToPlaylistItem), song);
    }
    const catalog: readonly (SongCatalogEntry | AltCatalogEntry)[] =
      instrument === 'violin' ? getCachedViolinCatalogModule()?.VIOLIN_CATALOG ?? [] :
      instrument === 'guitar' ? getCachedGuitarCatalogModule()?.GUITAR_CATALOG ?? [] :
      instrument === 'drums' ? getCachedDrumCatalogModule()?.DRUM_SONG_CATALOG ?? [] :
      SONG_CATALOG;
    return getSongsByComposer(catalog, song).map((entry) => catalogEntryToPlaylistItem(entry, instrument));
  }, [activeTitleTarget, importedSongs]);

  const handleSelectComposerSong = useCallback((item: PlaylistItem) => {
    if (!activeTitleTarget || item.id === activeTitleTarget.song.id) return;
    const source: PlaylistSourceInfo = {
      ...DEFAULT_HOME_FILTERS, kind: 'composer', instrument: item.instrument,
      artist: resolveLocalizedSongComposer(item.id, item.composer, lang, activeLocalizedCatalog),
    };
    const queue = createPlaylistState(composerSongs, item.id, playOrderModeRef.current, source);
    void switchToPlaylistItem(item, queue, { fromUserGesture: true });
  }, [activeTitleTarget, composerSongs, switchToPlaylistItem, lang, activeLocalizedCatalog]);

  const playlistControls = useMemo<VisualizerPlaylistControls | undefined>(() => {
    if (!playlistState || playlistState.orderedItems.length === 0) return undefined;
    return {
      state: playlistState,
      currentTrack: getCurrentTrack(playlistState),
      nextTrack: getNextTrack(playlistState, { manual: true }),
      prevTrack: getPrevTrack(playlistState),
      canStep: playlistState.orderedItems.length > 1,
      onPrev: handlePlaylistPrev,
      onNext: handlePlaylistNext,
      onSongEnded: handlePlaylistSongEnded,
      onSelectIndex: handlePlaylistSelectIndex,
      composerSongs,
      onSelectComposerSong: handleSelectComposerSong,
      onCycleMode: handlePlaylistCycleMode,
      onSetMode: handlePlaylistSetMode,
      onReshuffle: handlePlaylistReshuffle,
    };
  }, [
    playlistState,
    handlePlaylistPrev,
    handlePlaylistNext,
    handlePlaylistSongEnded,
    handlePlaylistSelectIndex,
    composerSongs,
    handleSelectComposerSong,
    handlePlaylistCycleMode,
    handlePlaylistSetMode,
    handlePlaylistReshuffle,
  ]);

  return (
    <div className="app-shell">
        {selectedDrumSong && drumPlayer ? (
          <drumPlayer.DrumVisualizerPage
            song={selectedDrumSong}
            settings={drumSettings}
            onBackHome={handleBackFromDrums}
            onUpdateSettings={handleUpdateDrumSettings}
            playlist={playlistControls}
          />
        ) : selectedGuitarSong && guitarPlayer ? (
          <guitarPlayer.GuitarVisualizerPage
            song={selectedGuitarSong}
            settings={guitarSettings}
            onBackHome={handleBackFromGuitar}
            onUpdateSettings={handleUpdateGuitarSettings}
            playlist={playlistControls}
          />
        ) : selectedViolinSong && violinPlayer ? (
          <violinPlayer.ViolinVisualizerPage
            song={selectedViolinSong}
            settings={violinSettings}
            onBackHome={handleBackFromViolin}
            onUpdateSettings={handleUpdateViolinSettings}
            playlist={playlistControls}
          />
        ) : selectedSong && player ? (
          <player.VisualizerPage
            song={selectedSong}
            settings={settings}
            onBackHome={handleBackHome}
            onUpdateSettings={handleUpdateSettings}
            playlist={playlistControls}
          />
        ) : (
          <HomePage
            instrument={instrument}
            onSwitchInstrument={handleSwitchInstrument}
            filters={homeFilters}
            onFiltersChange={setHomeFilters}
            restoreScrollY={restoreScrollY}
            onScrollChange={handleHomeScrollChange}
            loadingSongId={loadingSongId}
            loadError={retryTarget ? null : loadError}
            playCounts={playCounts}
            importedSongs={importedSongs}
            onImportMidiFiles={handleImportMidiFiles}
            onSelectImportedSong={handleSelectImportedSong}
            onDeleteImportedSong={handleDeleteImportedSong}
            onSelectSong={handleSelectSong}
            onSelectViolinSong={handleSelectViolinSong}
            onSelectGuitarSong={handleSelectGuitarSong}
            onSelectDrumSong={handleSelectDrumSong}
          />
        )}
        {!isPlayingSong && loadError && retryTarget && (
          <div
            className="catalog-error-banner"
            role="alert"
            style={{
              position: 'fixed',
              bottom: 24,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 1000,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              maxWidth: 'min(92vw, 640px)',
              padding: '10px 14px',
              backdropFilter: 'blur(12px)',
              boxShadow: '0 10px 28px rgba(0, 0, 0, 0.35)',
            }}
          >
            <span style={{ flex: 1, lineHeight: 1.45 }}>{loadError}</span>
            <button
              type="button"
              className="play-cta"
              onClick={() => {
                void loadSongBySlugInternal(retryTarget.slug, retryTarget.label, retryTarget.uiId);
              }}
              style={{ flexShrink: 0, padding: '6px 12px', cursor: 'pointer' }}
            >
              {t.common.retry}
            </button>
            <button
              type="button"
              aria-label={t.common.dismiss}
              onClick={() => {
                setLoadError(null);
                setRetryTarget(null);
              }}
              style={{
                flexShrink: 0,
                background: 'transparent',
                border: 'none',
                color: 'inherit',
                fontSize: '1rem',
                lineHeight: 1,
                cursor: 'pointer',
                padding: '4px 6px',
              }}
            >
              ×
            </button>
          </div>
        )}
    </div>
  );
};

export const App: React.FC = () => (
  <AppPreferencesProvider>
    <AppContent />
  </AppPreferencesProvider>
);

export default App;
