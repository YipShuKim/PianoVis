import { common } from '@kit.AbilityKit';
import { AppLanguage, AppLanguageStore, detectSystemLanguage } from '../app/AppLanguage';
import { PianoTheme, resolvePianoTheme } from '../app/Theme';
import { CatalogOrdering, ComposerFacet, PlaybackProgressTracker } from '../data/CatalogOrdering';
import { FavoritesStore } from '../data/FavoritesStore';
import { ImportedSongStore } from '../data/ImportedSongStore';
import { LibraryManager } from '../data/LibraryManager';
import { PlayHistoryStore } from '../data/PlayHistoryStore';
import { SongDatabase } from '../data/SongDatabase';
import {
  ALL_SONG_CATEGORIES,
  createEmptyPlaybackSnapshot,
  HomeGroupBy,
  HomeKeyFilter,
  HomeSectionGroup,
  HomeSortBy,
  isImportedSongId,
  LibraryImportMode,
  LibraryImportResult,
  LibraryInfo,
  PlaybackSnapshot,
  PracticeLoop,
  SettingsPreset,
  SongCatalogEntry,
  SongCategory,
  SongDefinition,
  SongPreview,
  VisualizerSettings
} from '../model/PianoModels';
import {
  createDefaultLibrarySource,
  createEmptyPlaylistState,
  createImportedMidiSource,
  PlayOrderMode,
  PlaylistQueueEngine,
  PlaylistSourceInfo,
  PlaylistState,
  PlaylistStepAction
} from '../model/PlaylistQueue';
import { AudioClockBridge, PlaybackEngine } from './PlaybackEngine';

/**
 * Optional delegate implemented by the native OHAudio engine layer.
 */
export interface AudioEngineDelegate {
  onSongLoaded?(song: SongDefinition, settings: VisualizerSettings): void;
  onPlay?(fromBeat: number): void;
  onPause?(): void;
  onStop?(): void;
  onSeek?(toBeat: number): void;
  onSettingsChanged?(settings: VisualizerSettings): void;
  onPedalsChanged?(sustain: boolean, sostenuto: boolean, unaCorda: boolean): void;
  onPracticeLoopChanged?(loop: PracticeLoop): void;
  onNowPlayingChanged?(song: SongDefinition | undefined, snapshot: PlaybackSnapshot, playlist: PlaylistState): void;
  getClockBridge?(): AudioClockBridge | undefined;
}

export interface AppStateSnapshot {
  language: AppLanguage;
  isDarkTheme: boolean;
  isCatalogLoaded: boolean;
  settings: VisualizerSettings;
  playOrderMode: PlayOrderMode;
  playlistState: PlaylistState;
  catalogEntries: SongCatalogEntry[];
  importedEntries: SongCatalogEntry[];
  filteredEntries: SongCatalogEntry[];
  groupedSections: HomeSectionGroup[];
  homeArtistFacets: ComposerFacet[];
  selectedCategory?: SongCategory;
  selectedArtistKey?: string;
  selectedDifficulty?: number;
  keyFilter: HomeKeyFilter;
  sortBy: HomeSortBy;
  groupBy: HomeGroupBy;
  searchQuery: string;
  isCrossCategorySearchFallback: boolean;
  favoriteSongIds: Set<string>;
  libraryInfo?: LibraryInfo;
  selectedSong?: SongDefinition;
  loadingSongId?: string;
  loadError?: string;
  playbackSnapshot: PlaybackSnapshot;
  bannerMessage?: string;
  isImportingLibrary: boolean;
  isExportingLibrary: boolean;
}

export type AppStateListener = (snapshot: AppStateSnapshot) => void;

const SEARCH_DEBOUNCE_MS: number = 150;

export class AppStore {
  private static sharedInstance?: AppStore = undefined;

  static get shared(): AppStore {
    if (AppStore.sharedInstance === undefined) {
      AppStore.sharedInstance = new AppStore();
    }
    return AppStore.sharedInstance;
  }

  readonly playbackEngine: PlaybackEngine = new PlaybackEngine();
  private readonly favoritesStore: FavoritesStore = new FavoritesStore();
  private readonly historyStore: PlayHistoryStore = new PlayHistoryStore();
  private languageStore: AppLanguageStore = new AppLanguageStore();
  private audioDelegate?: AudioEngineDelegate = undefined;
  private context?: common.Context = undefined;
  private listeners: AppStateListener[] = [];

  private languageValue: AppLanguage = AppLanguage.SimplifiedChinese;
  private isDarkThemeValue: boolean = true;
  private settingsValue: VisualizerSettings = VisualizerSettings.defaultSettings();
  private playOrderModeValue: PlayOrderMode = PlayOrderMode.ListLoop;
  private playlistStateValue: PlaylistState = createEmptyPlaylistState();

  private catalogEntriesValue: SongCatalogEntry[] = [];
  private importedEntriesValue: SongCatalogEntry[] = [];
  private filteredEntriesValue: SongCatalogEntry[] = [];
  private groupedSectionsValue: HomeSectionGroup[] = [];
  private homeArtistFacetsValue: ComposerFacet[] = [];
  private categoryCounts: Map<SongCategory, number> = new Map<SongCategory, number>();
  private searchHaystacks: Map<string, string> = new Map<string, string>();
  private isCatalogLoadedValue: boolean = false;

  private selectedCategoryValue?: SongCategory = undefined;
  private selectedArtistKeyValue?: string = undefined;
  private selectedDifficultyValue?: number = undefined;
  private keyFilterValue: HomeKeyFilter = HomeKeyFilter.All;
  private sortByValue: HomeSortBy = HomeSortBy.Popular;
  private groupByValue: HomeGroupBy = HomeGroupBy.None;
  private searchQueryValue: string = '';
  private debouncedSearchQuery: string = '';
  private isCrossCategoryFallbackValue: boolean = false;
  private searchDebounceTimerId?: number = undefined;

  private libraryInfoValue?: LibraryInfo = undefined;
  private selectedSongValue?: SongDefinition = undefined;
  private loadingSongIdValue?: string = undefined;
  private loadErrorValue?: string = undefined;
  private bannerMessageValue?: string = undefined;
  private isImportingLibraryValue: boolean = false;
  private isExportingLibraryValue: boolean = false;

  private progressTracker?: PlaybackProgressTracker = undefined;
  private autoAdvanceTimerId?: number = undefined;
  private isInBackground: boolean = false;

  constructor() {
    this.playbackEngine.addListener({
      onSnapshot: (snap: PlaybackSnapshot) => {
        this.audioDelegate?.onNowPlayingChanged?.(this.selectedSongValue, snap, this.playlistStateValue);
        this.notifyListeners();
      },
      onProgressTick: (songId: string, isPlaying: boolean, curSec: number, totalSec: number) => {
        if (this.progressTracker !== undefined && this.progressTracker.songId === songId) {
          this.progressTracker.tick(isPlaying, curSec, totalSec, Date.now() / 1000.0);
        }
      },
      onEnded: () => {
        if (this.progressTracker !== undefined) {
          this.progressTracker.finishCycle(Date.now() / 1000.0);
        }
        this.handlePlaybackEnded();
      }
    });
  }

  get theme(): PianoTheme {
    return resolvePianoTheme(this.isDarkThemeValue);
  }

  get i18n(): AppLanguageStore {
    return this.languageStore;
  }

  subscribe(listener: AppStateListener): void {
    if (this.listeners.indexOf(listener) < 0) {
      this.listeners.push(listener);
    }
  }

  unsubscribe(listener: AppStateListener): void {
    const idx = this.listeners.indexOf(listener);
    if (idx >= 0) {
      this.listeners.splice(idx, 1);
    }
  }

  setAudioEngineDelegate(delegate?: AudioEngineDelegate): void {
    this.audioDelegate = delegate;
    this.playbackEngine.setAudioClockBridge(delegate?.getClockBridge?.());
  }

  getStateSnapshot(): AppStateSnapshot {
    return {
      language: this.languageValue,
      isDarkTheme: this.isDarkThemeValue,
      isCatalogLoaded: this.isCatalogLoadedValue,
      settings: this.settingsValue.clone(),
      playOrderMode: this.playOrderModeValue,
      playlistState: this.playlistStateValue,
      catalogEntries: this.catalogEntriesValue,
      importedEntries: this.importedEntriesValue,
      filteredEntries: this.filteredEntriesValue,
      groupedSections: this.groupedSectionsValue,
      homeArtistFacets: this.homeArtistFacetsValue,
      selectedCategory: this.selectedCategoryValue,
      selectedArtistKey: this.selectedArtistKeyValue,
      selectedDifficulty: this.selectedDifficultyValue,
      keyFilter: this.keyFilterValue,
      sortBy: this.sortByValue,
      groupBy: this.groupByValue,
      searchQuery: this.searchQueryValue,
      isCrossCategorySearchFallback: this.isCrossCategoryFallbackValue,
      favoriteSongIds: this.favoritesStore.getFavoriteIds(),
      libraryInfo: this.libraryInfoValue,
      selectedSong: this.selectedSongValue,
      loadingSongId: this.loadingSongIdValue,
      loadError: this.loadErrorValue,
      playbackSnapshot: this.selectedSongValue !== undefined
        ? this.playbackEngine.snapshot
        : createEmptyPlaybackSnapshot(),
      bannerMessage: this.bannerMessageValue,
      isImportingLibrary: this.isImportingLibraryValue,
      isExportingLibrary: this.isExportingLibraryValue
    };
  }

  private notifyListeners(): void {
    const snap = this.getStateSnapshot();
    for (let i = 0; i < this.listeners.length; i++) {
      this.listeners[i](snap);
    }
  }

  async initialize(context: common.Context): Promise<void> {
    this.context = context;
    SongDatabase.shared.attachContext(context);
    ImportedSongStore.shared.attachContext(context);
    this.languageStore = new AppLanguageStore(context.resourceManager);

    await this.favoritesStore.init(context);
    await this.historyStore.init(context);

    this.settingsValue = this.historyStore.loadSettings();
    this.languageValue = this.historyStore.loadLanguage() ?? detectSystemLanguage();
    this.isDarkThemeValue = this.historyStore.loadIsDarkTheme();
    this.playOrderModeValue = this.historyStore.loadPlayOrderMode();
    this.playbackEngine.applySettings(this.settingsValue);

    await this.loadCatalog();
  }

  async loadCatalog(): Promise<void> {
    try {
      const entries = await SongDatabase.shared.loadAllCatalogEntries();
      const info = await SongDatabase.shared.loadLibraryInfo();
      this.catalogEntriesValue = entries;
      this.libraryInfoValue = info;
      this.importedEntriesValue = ImportedSongStore.shared.loadEntries();
      this.rebuildIndexes();
      this.rebuildHomeArtists(false);
      this.isCatalogLoadedValue = true;
      this.loadErrorValue = undefined;
    } catch (err) {
      this.importedEntriesValue = ImportedSongStore.shared.loadEntries();
      this.isCatalogLoadedValue = true;
      this.loadErrorValue = String(err);
    }
    this.notifyListeners();
  }

  getVisibleCategories(): SongCategory[] {
    const list: SongCategory[] = [];
    for (let i = 0; i < ALL_SONG_CATEGORIES.length; i++) {
      const cat = ALL_SONG_CATEGORIES[i];
      if ((this.categoryCounts.get(cat) ?? 0) > 0) {
        list.push(cat);
      }
    }
    return list;
  }

  getCategoryCount(category: SongCategory): number {
    return this.categoryCounts.get(category) ?? 0;
  }

  async loadPreview(songId: string): Promise<SongPreview | undefined> {
    if (isImportedSongId(songId)) {
      return ImportedSongStore.shared.loadPreview(songId);
    }
    return SongDatabase.shared.loadPreview(songId);
  }

  // ==================== Language & Theme ====================

  setLanguage(language: AppLanguage): void {
    if (this.languageValue === language) {
      return;
    }
    this.languageValue = language;
    this.historyStore.saveLanguage(language);
    this.rebuildHomeArtists(false);
    this.audioDelegate?.onNowPlayingChanged?.(
      this.selectedSongValue,
      this.playbackEngine.snapshot,
      this.playlistStateValue
    );
    this.notifyListeners();
  }

  setDarkTheme(isDark: boolean): void {
    if (this.isDarkThemeValue === isDark) {
      return;
    }
    this.isDarkThemeValue = isDark;
    this.historyStore.saveIsDarkTheme(isDark);
    this.notifyListeners();
  }

  toggleTheme(): void {
    this.setDarkTheme(!this.isDarkThemeValue);
  }

  // ==================== Filters & 150ms Debounced Search ====================

  setCategory(category?: SongCategory): void {
    if (this.selectedCategoryValue === category) {
      return;
    }
    this.selectedCategoryValue = category;
    this.rebuildHomeArtists(true);
    this.notifyListeners();
  }

  setArtistKey(artistKey?: string): void {
    if (this.selectedArtistKeyValue === artistKey) {
      return;
    }
    this.selectedArtistKeyValue = artistKey;
    this.rebuildFilteredCatalog();
    this.notifyListeners();
  }

  setDifficulty(difficulty?: number): void {
    if (this.selectedDifficultyValue === difficulty) {
      return;
    }
    this.selectedDifficultyValue = difficulty;
    this.rebuildFilteredCatalog();
    this.notifyListeners();
  }

  setKeyFilter(keyFilter: HomeKeyFilter): void {
    if (this.keyFilterValue === keyFilter) {
      return;
    }
    this.keyFilterValue = keyFilter;
    this.rebuildFilteredCatalog();
    this.notifyListeners();
  }

  setSortBy(sortBy: HomeSortBy): void {
    if (this.sortByValue === sortBy) {
      return;
    }
    this.sortByValue = sortBy;
    this.rebuildFilteredCatalog();
    this.notifyListeners();
  }

  setGroupBy(groupBy: HomeGroupBy): void {
    if (this.groupByValue === groupBy) {
      return;
    }
    this.groupByValue = groupBy;
    this.rebuildFilteredCatalog();
    this.notifyListeners();
  }

  setSearchQuery(query: string): void {
    this.searchQueryValue = query;
    if (this.searchDebounceTimerId !== undefined) {
      clearTimeout(this.searchDebounceTimerId);
      this.searchDebounceTimerId = undefined;
    }
    if (query.trim().length === 0) {
      this.debouncedSearchQuery = '';
      this.rebuildFilteredCatalog();
      this.notifyListeners();
      return;
    }
    this.searchDebounceTimerId = setTimeout(() => {
      this.searchDebounceTimerId = undefined;
      this.debouncedSearchQuery = this.searchQueryValue;
      this.rebuildFilteredCatalog();
      this.notifyListeners();
    }, SEARCH_DEBOUNCE_MS);
    this.notifyListeners();
  }

  resetFilters(): void {
    if (this.searchDebounceTimerId !== undefined) {
      clearTimeout(this.searchDebounceTimerId);
      this.searchDebounceTimerId = undefined;
    }
    this.selectedCategoryValue = undefined;
    this.selectedArtistKeyValue = undefined;
    this.selectedDifficultyValue = undefined;
    this.keyFilterValue = HomeKeyFilter.All;
    this.sortByValue = HomeSortBy.Popular;
    this.groupByValue = HomeGroupBy.None;
    this.searchQueryValue = '';
    this.debouncedSearchQuery = '';
    this.rebuildHomeArtists(true);
    this.notifyListeners();
  }

  // ==================== Favorites & Composer Tracks ====================

  toggleFavorite(songId: string): boolean {
    const result = this.favoritesStore.toggleFavorite(songId);
    this.notifyListeners();
    return result;
  }

  isFavorite(songId: string): boolean {
    return this.favoritesStore.isFavorite(songId);
  }

  getFavoriteEntries(composerKey?: string, searchQuery: string = ''): SongCatalogEntry[] {
    const favIds = this.favoritesStore.getFavoriteIds();
    const matched: SongCatalogEntry[] = [];
    for (let i = 0; i < this.catalogEntriesValue.length; i++) {
      if (favIds.has(this.catalogEntriesValue[i].id)) {
        matched.push(this.catalogEntriesValue[i]);
      }
    }
    for (let i = 0; i < this.importedEntriesValue.length; i++) {
      if (favIds.has(this.importedEntriesValue[i].id)) {
        matched.push(this.importedEntriesValue[i]);
      }
    }
    return CatalogOrdering.filterFavorites(
      matched,
      composerKey,
      searchQuery,
      this.sortByValue,
      this.historyStore.getPlayCounts(),
      this.historyStore.getPlaySeconds(),
      this.historyStore.getLastPlayedAt(),
      this.languageValue
    );
  }

  getSongsByComposerOf(entry: SongCatalogEntry): SongCatalogEntry[] {
    return CatalogOrdering.songsByComposerOf(entry, this.catalogEntriesValue);
  }

  /**
   * Switches to another track by the same composer without stopping playback when currently playing.
   */
  async selectComposerTrack(entry: SongCatalogEntry): Promise<void> {
    const wasPlaying = this.playbackEngine.isPlaying;
    const composerSongs = this.getSongsByComposerOf(entry);
    const source = createDefaultLibrarySource();
    source.composerFilter = entry.composer;
    source.composerFilterEn = entry.composerEn ?? entry.composer;
    await this.selectSong(entry, composerSongs.length > 0 ? composerSongs : [entry], source, wasPlaying);
  }

  // ==================== Playback & Playlist ====================

  async selectSong(
    entry: SongCatalogEntry,
    queueEntries?: ReadonlyArray<SongCatalogEntry>,
    source?: PlaylistSourceInfo,
    autoPlay: boolean = false
  ): Promise<void> {
    this.cancelAutoAdvance();
    if (this.progressTracker !== undefined) {
      this.progressTracker.dispose(Date.now() / 1000.0);
      this.progressTracker = undefined;
    }

    this.loadingSongIdValue = entry.id;
    this.loadErrorValue = undefined;
    this.notifyListeners();

    const resolvedSource: PlaylistSourceInfo = source !== undefined
      ? source
      : (isImportedSongId(entry.id) ? createImportedMidiSource() : createDefaultLibrarySource());
    const baseList = queueEntries !== undefined && queueEntries.length > 0
      ? queueEntries
      : (isImportedSongId(entry.id) ? this.importedEntriesValue : this.filteredEntriesValue);
    this.playlistStateValue = PlaylistQueueEngine.create(
      baseList.length > 0 ? baseList : [entry],
      entry.id,
      this.playOrderModeValue,
      resolvedSource
    );

    try {
      const score = isImportedSongId(entry.id)
        ? ImportedSongStore.shared.loadScore(entry.id)
        : await SongDatabase.shared.loadScore(entry.id, entry.scoreFile);
      const song: SongDefinition = { meta: entry, score };
      this.selectedSongValue = song;
      this.loadingSongIdValue = undefined;

      this.playbackEngine.loadSong(song);
      this.audioDelegate?.onSongLoaded?.(song, this.settingsValue.clone());

      const totalSec = score.totalBeats / Math.max(0.01, this.playbackEngine.beatsPerSecond);
      this.progressTracker = new PlaybackProgressTracker(
        entry.id,
        totalSec,
        (deltaSec: number, creditedPlay: boolean) => {
          this.historyStore.recordProgress(entry.id, deltaSec, creditedPlay);
          if (creditedPlay) {
            this.rebuildFilteredCatalog();
            this.notifyListeners();
          }
        }
      );

      if (autoPlay) {
        this.play();
      } else {
        this.audioDelegate?.onNowPlayingChanged?.(song, this.playbackEngine.snapshot, this.playlistStateValue);
      }
    } catch (err) {
      this.loadingSongIdValue = undefined;
      this.loadErrorValue = String(err);
    }
    this.notifyListeners();
  }

  play(): void {
    if (this.selectedSongValue === undefined) {
      return;
    }
    this.cancelAutoAdvance();
    this.playbackEngine.play();
    this.audioDelegate?.onPlay?.(this.playbackEngine.currentBeat);
    this.notifyListeners();
  }

  pause(): void {
    this.cancelAutoAdvance();
    this.playbackEngine.pause();
    this.audioDelegate?.onPause?.();
    this.notifyListeners();
  }

  togglePlay(): void {
    if (this.playbackEngine.isPlaying) {
      this.pause();
    } else {
      this.play();
    }
  }

  stop(): void {
    this.cancelAutoAdvance();
    this.playbackEngine.stop();
    this.audioDelegate?.onStop?.();
    this.notifyListeners();
  }

  exitPlayer(): void {
    this.cancelAutoAdvance();
    if (this.progressTracker !== undefined) {
      this.progressTracker.dispose(Date.now() / 1000.0);
      this.progressTracker = undefined;
    }
    this.playbackEngine.stop();
    this.audioDelegate?.onStop?.();
    this.selectedSongValue = undefined;
    this.audioDelegate?.onNowPlayingChanged?.(undefined, createEmptyPlaybackSnapshot(), this.playlistStateValue);
    this.notifyListeners();
  }

  seekToBeat(beat: number): void {
    this.cancelAutoAdvance();
    this.playbackEngine.seekToBeat(beat);
    this.audioDelegate?.onSeek?.(this.playbackEngine.currentBeat);
    this.notifyListeners();
  }

  seekToTimeSeconds(seconds: number): void {
    this.cancelAutoAdvance();
    this.playbackEngine.seekToTimeSeconds(seconds);
    this.audioDelegate?.onSeek?.(this.playbackEngine.currentBeat);
    this.notifyListeners();
  }

  getPlayCounts(): Map<string, number> {
    return this.historyStore.getPlayCounts();
  }

  getPlayCount(songId: string): number {
    return this.historyStore.getPlayCounts().get(songId) ?? 0;
  }

  togglePracticeLoop(): void {
    if (this.selectedSongValue === undefined) {
      return;
    }
    this.cancelAutoAdvance();
    this.playbackEngine.togglePracticeLoop();
    this.audioDelegate?.onPracticeLoopChanged?.(this.playbackEngine.practiceLoop);
    this.notifyListeners();
  }

  setManualPedals(sustain: boolean, sostenuto: boolean, unaCorda: boolean): void {
    this.playbackEngine.setManualPedal(sustain);
    this.playbackEngine.setManualSostenuto(sostenuto);
    this.playbackEngine.setManualUnaCorda(unaCorda);
    this.audioDelegate?.onPedalsChanged?.(sustain, sostenuto, unaCorda);
    this.notifyListeners();
  }

  setBackgroundMode(inBackground: boolean): void {
    this.isInBackground = inBackground;
    this.playbackEngine.setBackgroundMode(inBackground);
  }

  setPlayOrderMode(mode: PlayOrderMode): void {
    this.playOrderModeValue = mode;
    this.playlistStateValue = PlaylistQueueEngine.setMode(this.playlistStateValue, mode);
    this.historyStore.savePlayOrderMode(mode);
    this.notifyListeners();
  }

  reshufflePlaylist(): void {
    this.playlistStateValue = PlaylistQueueEngine.reshuffle(this.playlistStateValue);
    this.playOrderModeValue = PlayOrderMode.Shuffle;
    this.historyStore.savePlayOrderMode(PlayOrderMode.Shuffle);
    this.notifyListeners();
  }

  async playlistNext(manual: boolean = true, immediatePlay: boolean = true): Promise<void> {
    const step = PlaylistQueueEngine.stepNext(this.playlistStateValue, manual);
    this.playlistStateValue = step.nextState;
    if (step.action === PlaylistStepAction.Replay) {
      this.seekToBeat(0);
      if (immediatePlay) {
        this.play();
      }
      return;
    }
    if (step.action === PlaylistStepAction.SwitchTrack && step.targetEntry !== undefined) {
      await this.selectSong(step.targetEntry, step.nextState.baseEntries, step.nextState.source, immediatePlay);
    }
  }

  async playlistPrev(immediatePlay: boolean = true): Promise<void> {
    const step = PlaylistQueueEngine.stepPrev(this.playlistStateValue);
    this.playlistStateValue = step.nextState;
    if (step.action === PlaylistStepAction.Replay) {
      this.seekToBeat(0);
      if (immediatePlay) {
        this.play();
      }
      return;
    }
    if (step.action === PlaylistStepAction.SwitchTrack && step.targetEntry !== undefined) {
      await this.selectSong(step.targetEntry, step.nextState.baseEntries, step.nextState.source, immediatePlay);
    }
  }

  async playlistJump(index: number, immediatePlay: boolean = true): Promise<void> {
    const step = PlaylistQueueEngine.jump(this.playlistStateValue, index);
    this.playlistStateValue = step.nextState;
    if (step.action === PlaylistStepAction.Replay) {
      this.seekToBeat(0);
      if (immediatePlay) {
        this.play();
      }
      return;
    }
    if (step.action === PlaylistStepAction.SwitchTrack && step.targetEntry !== undefined) {
      await this.selectSong(step.targetEntry, step.nextState.baseEntries, step.nextState.source, immediatePlay);
    }
  }

  private handlePlaybackEnded(): void {
    this.cancelAutoAdvance();
    if (this.selectedSongValue === undefined) {
      return;
    }
    const shouldReplay = this.playlistStateValue.mode === PlayOrderMode.SingleLoop
      || this.playlistStateValue.orderedEntries.length <= 1;
    const delayMs = shouldReplay ? 650 : (this.isInBackground ? 250 : 800);
    this.autoAdvanceTimerId = setTimeout(() => {
      this.autoAdvanceTimerId = undefined;
      if (this.selectedSongValue === undefined) {
        return;
      }
      if (shouldReplay) {
        this.seekToBeat(0);
        this.play();
      } else {
        this.playlistNext(false, true).catch(() => {
          // Ignore transition errors.
        });
      }
    }, delayMs);
  }

  private cancelAutoAdvance(): void {
    if (this.autoAdvanceTimerId !== undefined) {
      clearTimeout(this.autoAdvanceTimerId);
      this.autoAdvanceTimerId = undefined;
    }
  }

  // ==================== Settings ====================

  updateSettings(updater: (settings: VisualizerSettings) => void): void {
    const next = this.settingsValue.clone();
    updater(next);
    this.applySettings(next);
  }

  applySettings(next: VisualizerSettings): void {
    this.settingsValue = next.clone();
    this.historyStore.saveSettings(this.settingsValue);
    this.playbackEngine.applySettings(this.settingsValue);
    this.audioDelegate?.onSettingsChanged?.(this.settingsValue.clone());
    this.notifyListeners();
  }

  applySettingsPreset(preset: SettingsPreset): void {
    const next = this.settingsValue.clone();
    next.applyPreset(preset);
    this.applySettings(next);
  }

  resetDrawerSettings(): void {
    this.applySettings(this.settingsValue.drawerDefaults());
  }

  // ==================== Library & MIDI Management ====================

  async importLibraryFromUri(uri: string, mode: LibraryImportMode = LibraryImportMode.Auto): Promise<LibraryImportResult | undefined> {
    if (this.context === undefined || this.isImportingLibraryValue) {
      return undefined;
    }
    this.isImportingLibraryValue = true;
    this.notifyListeners();
    try {
      const result = await LibraryManager.shared.importFromUri(this.context, uri, mode);
      await this.loadCatalog();
      this.bannerMessageValue = `${result.packNameZh} (${result.totalSongCount})`;
      return result;
    } catch (err) {
      this.bannerMessageValue = String(err);
      return undefined;
    } finally {
      this.isImportingLibraryValue = false;
      this.notifyListeners();
    }
  }

  async importLibraryFromPicker(mode: LibraryImportMode = LibraryImportMode.Auto): Promise<LibraryImportResult | undefined> {
    if (this.context === undefined || this.isImportingLibraryValue) {
      return undefined;
    }
    this.isImportingLibraryValue = true;
    this.notifyListeners();
    try {
      const result = await LibraryManager.shared.pickAndImportLibrary(this.context, mode);
      if (result !== undefined) {
        await this.loadCatalog();
        this.bannerMessageValue = `${result.packNameZh} (${result.totalSongCount})`;
      }
      return result;
    } catch (err) {
      this.bannerMessageValue = String(err);
      return undefined;
    } finally {
      this.isImportingLibraryValue = false;
      this.notifyListeners();
    }
  }

  async exportLibrary(): Promise<string | undefined> {
    if (this.context === undefined || this.isExportingLibraryValue) {
      return undefined;
    }
    this.isExportingLibraryValue = true;
    this.notifyListeners();
    try {
      return await LibraryManager.shared.exportLibrary(this.context);
    } catch (err) {
      this.bannerMessageValue = String(err);
      return undefined;
    } finally {
      this.isExportingLibraryValue = false;
      this.notifyListeners();
    }
  }

  async resetToBuiltInLibrary(): Promise<void> {
    if (this.context === undefined) {
      return;
    }
    await LibraryManager.shared.resetToBuiltInLibrary(this.context);
    await this.loadCatalog();
    this.bannerMessageValue = this.languageStore.text(this.languageValue, 'native.builtInLibrary');
    this.notifyListeners();
  }

  async importMidiFromUri(uri: string): Promise<SongCatalogEntry | undefined> {
    if (this.context === undefined) {
      return undefined;
    }
    try {
      const parsed = await ImportedSongStore.shared.importFromUri(this.context, uri);
      this.importedEntriesValue = ImportedSongStore.shared.loadEntries();
      this.notifyListeners();
      return parsed.entry;
    } catch (err) {
      this.bannerMessageValue = String(err);
      this.notifyListeners();
      return undefined;
    }
  }

  async importMidiFromPicker(): Promise<SongCatalogEntry | undefined> {
    if (this.context === undefined) {
      return undefined;
    }
    try {
      const parsed = await ImportedSongStore.shared.pickAndImportMidi(this.context);
      if (parsed === undefined) {
        return undefined;
      }
      this.importedEntriesValue = ImportedSongStore.shared.loadEntries();
      this.notifyListeners();
      return parsed.entry;
    } catch (err) {
      this.bannerMessageValue = String(err);
      this.notifyListeners();
      return undefined;
    }
  }

  deleteImportedMidi(songId: string): void {
    ImportedSongStore.shared.delete(songId);
    this.importedEntriesValue = ImportedSongStore.shared.loadEntries();
    if (this.selectedSongValue !== undefined && this.selectedSongValue.meta.id === songId) {
      this.exitPlayer();
    } else {
      this.notifyListeners();
    }
  }

  clearBanner(): void {
    this.bannerMessageValue = undefined;
    this.notifyListeners();
  }

  // ==================== Internal Indexing ====================

  private rebuildIndexes(): void {
    this.categoryCounts.clear();
    for (let i = 0; i < this.catalogEntriesValue.length; i++) {
      const cat = this.catalogEntriesValue[i].category;
      this.categoryCounts.set(cat, (this.categoryCounts.get(cat) ?? 0) + 1);
    }
    this.searchHaystacks = CatalogOrdering.buildSearchHaystacks(this.catalogEntriesValue);
  }

  private rebuildHomeArtists(resetSelection: boolean): void {
    this.homeArtistFacetsValue = CatalogOrdering.composerFacets(
      this.catalogEntriesValue,
      this.languageValue,
      this.selectedCategoryValue
    );
    if (resetSelection) {
      this.selectedArtistKeyValue = undefined;
    } else if (this.selectedArtistKeyValue !== undefined) {
      let exists = false;
      for (let i = 0; i < this.homeArtistFacetsValue.length; i++) {
        if (this.homeArtistFacetsValue[i].key === this.selectedArtistKeyValue) {
          exists = true;
          break;
        }
      }
      if (!exists) {
        this.selectedArtistKeyValue = undefined;
      }
    }
    this.rebuildFilteredCatalog();
  }

  private rebuildFilteredCatalog(): void {
    let artistSongIds: Set<string> | undefined = undefined;
    if (this.selectedArtistKeyValue !== undefined) {
      for (let i = 0; i < this.homeArtistFacetsValue.length; i++) {
        if (this.homeArtistFacetsValue[i].key === this.selectedArtistKeyValue) {
          artistSongIds = this.homeArtistFacetsValue[i].songIds;
          break;
        }
      }
    }

    const result = CatalogOrdering.filterAndSortEntries(
      this.catalogEntriesValue,
      this.selectedCategoryValue,
      this.selectedDifficultyValue,
      this.keyFilterValue,
      this.debouncedSearchQuery,
      this.sortByValue,
      this.historyStore.getPlayCounts(),
      this.historyStore.getPlaySeconds(),
      this.historyStore.getLastPlayedAt(),
      this.languageValue,
      this.searchHaystacks,
      artistSongIds
    );
    this.filteredEntriesValue = result.entries;
    this.isCrossCategoryFallbackValue = result.isCrossCategoryFallback;
    this.groupedSectionsValue = CatalogOrdering.groupSections(
      result.entries,
      this.groupByValue,
      this.languageStore,
      this.languageValue
    );
  }
}
