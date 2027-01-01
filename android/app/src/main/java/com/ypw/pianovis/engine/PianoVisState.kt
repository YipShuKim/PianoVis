package com.ypw.pianovis.engine

import android.content.ContentResolver
import android.content.Context
import android.content.SharedPreferences
import android.net.Uri
import androidx.compose.runtime.Stable
import com.ypw.pianovis.app.AppLanguage
import com.ypw.pianovis.app.AppStrings
import com.ypw.pianovis.data.CatalogOrdering
import com.ypw.pianovis.data.EnglishCatalogOpus
import com.ypw.pianovis.data.FavoritesStore
import com.ypw.pianovis.data.ImportedSongStore
import com.ypw.pianovis.data.JsonCodec
import com.ypw.pianovis.data.LibraryImportMode
import com.ypw.pianovis.data.LibraryImportResult
import com.ypw.pianovis.data.LibraryManager
import com.ypw.pianovis.data.LibraryManagerException
import com.ypw.pianovis.data.MidiFileParser
import com.ypw.pianovis.data.PlayHistoryStore
import com.ypw.pianovis.data.PlaybackProgressTracker
import com.ypw.pianovis.data.SongDatabase
import com.ypw.pianovis.model.HomeGroupBy
import com.ypw.pianovis.model.HomeKeyFilter
import com.ypw.pianovis.model.HomeSectionGroup
import com.ypw.pianovis.model.HomeSortBy
import com.ypw.pianovis.model.LibraryInfo
import com.ypw.pianovis.model.PedalType
import com.ypw.pianovis.model.PlayOrderMode
import com.ypw.pianovis.model.PlaylistQueueEngine
import com.ypw.pianovis.model.PlaylistSourceInfo
import com.ypw.pianovis.model.PlaylistState
import com.ypw.pianovis.model.PlaylistStepAction
import com.ypw.pianovis.model.PlaylistStepResult
import com.ypw.pianovis.model.SongCatalogEntry
import com.ypw.pianovis.model.SongCategory
import com.ypw.pianovis.model.SongDefinition
import com.ypw.pianovis.model.SongPreview
import com.ypw.pianovis.model.ThemeMode
import com.ypw.pianovis.model.VisualizerSettings
import com.ypw.pianovis.model.VocalSolfegeMode
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * Callback interface decoupling `PianoVisState` from the `audio/` module.
 * Implement this in `audio/` and assign [PianoVisState.audioDelegate] in 5 lines.
 */
interface AudioEngineDelegate {
    fun playNote(midi: Int, velocity: Double, durationSec: Double = 0.6) {}
    fun scheduleSong(song: SongDefinition, leads: List<LeadMelodyNote>, fromBeat: Double) {}
    fun cancelAll() {}
    fun setPedal(type: PedalType, active: Boolean) {}
    fun setVolume(volume: Double) {}
    fun setTempoScale(tempoScale: Double) {}
    fun setVocalSolfege(mode: VocalSolfegeMode, volume: Double) {}
    fun setMetronomeEnabled(enabled: Boolean) {}
    fun setTestMuted(muted: Boolean) {}
    fun clockBridge(): AudioClockBridge? = null
}

/**
 * `@Stable` application state store with full iOS `AppViewModel` parity.
 * Manages catalog loading, 8-language switching, theme mode, 150ms debounced search,
 * filters/sorting/grouping, favorites & composer facets, playlist queue, settings persistence,
 * library import/export/reset, MIDI import/delete, and playback orchestration.
 */
@Stable
class PianoVisState(
    context: Context,
    private val testMuted: Boolean = false,
    private val scope: CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate),
) {
    private val appContext = context.applicationContext
    private val prefs: SharedPreferences = appContext.getSharedPreferences(FavoritesStore.PREFS_NAME, Context.MODE_PRIVATE)
    val songDatabase = SongDatabase(appContext)
    val libraryManager = LibraryManager(songDatabase)
    val importedSongStore = ImportedSongStore(appContext)
    val favoritesStore = FavoritesStore(prefs)
    val playHistoryStore = PlayHistoryStore(prefs)
    val playbackEngine = PlaybackEngine()

    var audioDelegate: AudioEngineDelegate? = null
        set(value) {
            field = value
            value?.setTestMuted(testMuted)
            value?.setVolume(_settings.value.volume)
            value?.setTempoScale(_settings.value.tempoScale)
            value?.setVocalSolfege(_settings.value.vocalSolfegeMode, _settings.value.vocalSolfegeVolume)
            value?.setMetronomeEnabled(_settings.value.metronomeEnabled)
            playbackEngine.clockBridge = value?.clockBridge()
        }

    // MARK: - Core Settings, Language & Theme

    private val _settings = MutableStateFlow(JsonCodec.decodeVisualizerSettings(prefs.getString(SETTINGS_KEY, null)))
    val settings: StateFlow<VisualizerSettings> = _settings.asStateFlow()

    private val initialLang = AppLanguage.normalize(prefs.getString(LANG_KEY, null)) ?: AppLanguage.detect()
    private val _language = MutableStateFlow(initialLang)
    val language: StateFlow<AppLanguage> = _language.asStateFlow()

    private val _appStrings = MutableStateFlow(AppStrings.load(appContext, initialLang))
    val appStrings: StateFlow<AppStrings> = _appStrings.asStateFlow()

    private val _themeMode = MutableStateFlow(
        ThemeMode.fromRaw(prefs.getString(THEME_KEY, ThemeMode.DARK.rawValue))
    )
    val themeMode: StateFlow<ThemeMode> = _themeMode.asStateFlow()

    private val _isDarkTheme = MutableStateFlow(_themeMode.value != ThemeMode.LIGHT)
    val isDarkTheme: StateFlow<Boolean> = _isDarkTheme.asStateFlow()

    // MARK: - Catalog & Library State

    private val _catalogEntries = MutableStateFlow<List<SongCatalogEntry>>(emptyList())
    val catalogEntries: StateFlow<List<SongCatalogEntry>> = _catalogEntries.asStateFlow()

    private val _importedEntries = MutableStateFlow<List<SongCatalogEntry>>(emptyList())
    val importedEntries: StateFlow<List<SongCatalogEntry>> = _importedEntries.asStateFlow()

    private val _libraryInfo = MutableStateFlow<LibraryInfo?>(null)
    val libraryInfo: StateFlow<LibraryInfo?> = _libraryInfo.asStateFlow()

    private val _isCatalogLoaded = MutableStateFlow(false)
    val isCatalogLoaded: StateFlow<Boolean> = _isCatalogLoaded.asStateFlow()

    private val _isImportingLibrary = MutableStateFlow(false)
    val isImportingLibrary: StateFlow<Boolean> = _isImportingLibrary.asStateFlow()

    private val _isExportingLibrary = MutableStateFlow(false)
    val isExportingLibrary: StateFlow<Boolean> = _isExportingLibrary.asStateFlow()

    private val _libraryBannerMessage = MutableStateFlow<String?>(null)
    val libraryBannerMessage: StateFlow<String?> = _libraryBannerMessage.asStateFlow()

    private val _loadError = MutableStateFlow<String?>(null)
    val loadError: StateFlow<String?> = _loadError.asStateFlow()

    // MARK: - Selection, HandPlan & Playlist State

    private val _selectedSong = MutableStateFlow<SongDefinition?>(null)
    val selectedSong: StateFlow<SongDefinition?> = _selectedSong.asStateFlow()

    private val _currentHandPlan = MutableStateFlow<HandPlan?>(null)
    val currentHandPlan: StateFlow<HandPlan?> = _currentHandPlan.asStateFlow()

    private val _loadingSongId = MutableStateFlow<String?>(null)
    val loadingSongId: StateFlow<String?> = _loadingSongId.asStateFlow()

    private val _playOrderMode = MutableStateFlow(PlayOrderMode.fromRaw(prefs.getString(PlayOrderMode.STORAGE_KEY, null)))
    val playOrderMode: StateFlow<PlayOrderMode> = _playOrderMode.asStateFlow()

    private val _playlistState = MutableStateFlow(PlaylistState.EMPTY)
    val playlistState: StateFlow<PlaylistState> = _playlistState.asStateFlow()

    private val _trackReplayNonce = MutableStateFlow(0)
    val trackReplayNonce: StateFlow<Int> = _trackReplayNonce.asStateFlow()

    // MARK: - Favorites & Play History State

    private val _favoriteSongIds = MutableStateFlow(favoritesStore.favoriteIds())
    val favoriteSongIds: StateFlow<Set<String>> = _favoriteSongIds.asStateFlow()

    private val _playCounts = MutableStateFlow(playHistoryStore.playCounts())
    val playCounts: StateFlow<Map<String, Int>> = _playCounts.asStateFlow()

    // MARK: - Home Filters & Search State

    private val _selectedCategory = MutableStateFlow<SongCategory?>(null)
    val selectedCategory: StateFlow<SongCategory?> = _selectedCategory.asStateFlow()

    private val _homeArtistFacets = MutableStateFlow<List<CatalogOrdering.ComposerFacet>>(emptyList())
    val homeArtistFacets: StateFlow<List<CatalogOrdering.ComposerFacet>> = _homeArtistFacets.asStateFlow()

    private val _selectedArtistKey = MutableStateFlow<String?>(null)
    val selectedArtistKey: StateFlow<String?> = _selectedArtistKey.asStateFlow()

    private val _groupBy = MutableStateFlow(HomeGroupBy.NONE)
    val groupBy: StateFlow<HomeGroupBy> = _groupBy.asStateFlow()

    private val _selectedDifficulty = MutableStateFlow<Int?>(null)
    val selectedDifficulty: StateFlow<Int?> = _selectedDifficulty.asStateFlow()

    private val _keyFilter = MutableStateFlow(HomeKeyFilter.ALL)
    val keyFilter: StateFlow<HomeKeyFilter> = _keyFilter.asStateFlow()

    private val _sortBy = MutableStateFlow(HomeSortBy.POPULAR)
    val sortBy: StateFlow<HomeSortBy> = _sortBy.asStateFlow()

    private val _searchQuery = MutableStateFlow("")
    val searchQuery: StateFlow<String> = _searchQuery.asStateFlow()

    private val _filteredEntries = MutableStateFlow<List<SongCatalogEntry>>(emptyList())
    val filteredEntries: StateFlow<List<SongCatalogEntry>> = _filteredEntries.asStateFlow()

    private val _groupedSections = MutableStateFlow<List<HomeSectionGroup>>(emptyList())
    val groupedSections: StateFlow<List<HomeSectionGroup>> = _groupedSections.asStateFlow()

    private val _isCrossCategorySearchFallback = MutableStateFlow(false)
    val isCrossCategorySearchFallback: StateFlow<Boolean> = _isCrossCategorySearchFallback.asStateFlow()

    private var appliedSearchQuery = ""
    private var searchDebounceJob: Job? = null
    private var songLoadJob: Job? = null
    private var autoPlayJob: Job? = null
    private var autoAdvanceJob: Job? = null
    private var playProgressTracker: PlaybackProgressTracker? = null
    private var searchHaystacks: Map<String, String> = emptyMap()
    private var cachedCategoryCounts: Map<SongCategory, Int> = emptyMap()
    private var isAppInBackground = false

    val orderedHomeEntries: List<SongCatalogEntry>
        get() = _groupedSections.value.flatMap { it.entries }

    val hasActiveFilters: Boolean
        get() = _selectedCategory.value != null ||
            _groupBy.value != HomeGroupBy.NONE ||
            _sortBy.value != HomeSortBy.POPULAR ||
            _selectedDifficulty.value != null ||
            _keyFilter.value != HomeKeyFilter.ALL ||
            _searchQuery.value.isNotBlank()

    val favoriteEntries: List<SongCatalogEntry>
        get() {
            val favs = _favoriteSongIds.value
            if (favs.isEmpty()) return emptyList()
            val all = (_catalogEntries.value + _importedEntries.value).filter { it.id in favs }
            return sortedSongs(all)
        }

    init {
        playbackEngine.applySettings(_settings.value)
        playbackEngine.onPlaybackProgressTick = { songId, playing, currentSec, totalSec ->
            if (playProgressTracker?.songId == songId) {
                playProgressTracker?.tick(playing, currentSec, totalSec, System.nanoTime() / 1_000_000_000.0)
            }
        }
        playbackEngine.onEnded = {
            playProgressTracker?.finishCycle(System.nanoTime() / 1_000_000_000.0)
            handlePlaybackEnded()
        }
        loadCatalog()
    }

    // MARK: - String Helpers

    fun text(key: String, args: Map<String, String> = emptyMap()): String =
        _appStrings.value.text(key, args)

    fun englishOpusFallback(songId: String): String? = EnglishCatalogOpus.values[songId]

    fun loadPreview(songId: String): SongPreview? =
        if (ImportedSongStore.isImportedSongId(songId)) importedSongStore.preview(songId)
        else songDatabase.loadPreview(songId)

    // MARK: - Catalog Loading & Reload

    fun loadCatalog() {
        if (_isCatalogLoaded.value) return
        scope.launch {
            reloadCatalogInternal()
            _isCatalogLoaded.value = true
        }
    }

    suspend fun reloadCatalogAfterLibraryChange() {
        withContext(Dispatchers.Main.immediate) {
            reloadCatalogInternal()
            val cat = _selectedCategory.value
            if (cat != null && categoryCount(cat) == 0) {
                _selectedCategory.value = null
            }
            val active = _selectedSong.value
            if (active != null && !ImportedSongStore.isImportedSongId(active.id) &&
                _catalogEntries.value.none { it.id == active.id }
            ) {
                closeVisualizer()
            }
        }
    }

    private suspend fun reloadCatalogInternal() {
        val (entries, info, imported) = withContext(Dispatchers.IO) {
            val loadedEntries = runCatching { songDatabase.loadAllCatalogEntries() }.getOrDefault(emptyList())
            val loadedInfo = runCatching { songDatabase.loadLibraryInfo() }.getOrNull()
            val loadedImported = importedSongStore.loadEntries()
            Triple(loadedEntries, loadedInfo, loadedImported)
        }
        _catalogEntries.value = entries
        _libraryInfo.value = info
        _importedEntries.value = imported
        rebuildCatalogCaches()
    }

    private fun rebuildCatalogCaches() {
        val entries = _catalogEntries.value
        searchHaystacks = CatalogOrdering.buildSearchHaystacks(entries)
        val counts = HashMap<SongCategory, Int>()
        for (e in entries) counts[e.category] = (counts[e.category] ?: 0) + 1
        cachedCategoryCounts = counts
        rebuildHomeArtists(resetSelection = false)
    }

    private fun rebuildHomeArtists(resetSelection: Boolean) {
        val cat = _selectedCategory.value
        _homeArtistFacets.value = if (cat != null && cat != SongCategory.BEGINNER) {
            CatalogOrdering.composerFacets(_catalogEntries.value, _language.value, cat)
        } else {
            emptyList()
        }
        val selectedKey = _selectedArtistKey.value
        if (selectedKey != null && (resetSelection || _homeArtistFacets.value.none { it.key == selectedKey })) {
            _selectedArtistKey.value = null
        }
        rebuildFilteredCatalog()
    }

    private fun rebuildFilteredCatalog() {
        val selectedArtist = _selectedArtistKey.value?.let { key ->
            _homeArtistFacets.value.firstOrNull { it.key == key }
        }
        val result = CatalogOrdering.filterAndSortEntries(
            entries = _catalogEntries.value,
            category = _selectedCategory.value,
            difficulty = _selectedDifficulty.value,
            keyFilter = _keyFilter.value,
            searchQuery = appliedSearchQuery,
            sortBy = _sortBy.value,
            playCounts = playHistoryStore.playCounts(),
            playSeconds = playHistoryStore.playSeconds(),
            lastPlayedAt = playHistoryStore.lastPlayedAt(),
            language = _language.value,
            searchHaystacks = searchHaystacks,
            artistSongIds = selectedArtist?.songIds,
        )
        _filteredEntries.value = result.entries
        _isCrossCategorySearchFallback.value = result.isCrossCategoryFallback
        _groupedSections.value = CatalogOrdering.groupSections(
            sortedItems = result.entries,
            groupBy = _groupBy.value,
            strings = { k, a -> _appStrings.value.text(k, a) },
            language = _language.value,
        )
    }

    // MARK: - Filters & Debounced Search

    fun setCategory(category: SongCategory?) {
        if (_selectedCategory.value == category) return
        _selectedCategory.value = category
        rebuildHomeArtists(resetSelection = true)
    }

    fun setSelectedArtistKey(key: String?) {
        if (_selectedArtistKey.value == key) return
        _selectedArtistKey.value = key
        rebuildFilteredCatalog()
    }

    fun setGroupBy(mode: HomeGroupBy) {
        if (_groupBy.value == mode) return
        _groupBy.value = mode
        rebuildFilteredCatalog()
    }

    fun setDifficulty(difficulty: Int?) {
        if (_selectedDifficulty.value == difficulty) return
        _selectedDifficulty.value = difficulty
        rebuildFilteredCatalog()
    }

    fun setKeyFilter(filter: HomeKeyFilter) {
        if (_keyFilter.value == filter) return
        _keyFilter.value = filter
        rebuildFilteredCatalog()
    }

    fun setSortBy(sort: HomeSortBy) {
        if (_sortBy.value == sort) return
        _sortBy.value = sort
        rebuildFilteredCatalog()
    }

    /** 150ms debounced search matching iOS/Web parity. */
    fun setSearchQuery(query: String, immediate: Boolean = false) {
        _searchQuery.value = query
        searchDebounceJob?.cancel()
        if (immediate || query.isEmpty()) {
            appliedSearchQuery = query
            rebuildFilteredCatalog()
        } else {
            searchDebounceJob = scope.launch {
                delay(SEARCH_DEBOUNCE_MS)
                appliedSearchQuery = query
                rebuildFilteredCatalog()
            }
        }
    }

    fun resetFilters() {
        searchDebounceJob?.cancel()
        _selectedCategory.value = null
        _selectedArtistKey.value = null
        _groupBy.value = HomeGroupBy.NONE
        _selectedDifficulty.value = null
        _keyFilter.value = HomeKeyFilter.ALL
        _sortBy.value = HomeSortBy.POPULAR
        _searchQuery.value = ""
        appliedSearchQuery = ""
        rebuildHomeArtists(resetSelection = true)
    }

    fun categoryCount(category: SongCategory?): Int =
        if (category == null) _catalogEntries.value.size else (cachedCategoryCounts[category] ?: 0)

    // MARK: - Language, Theme & Settings

    fun setLanguage(nextLanguage: AppLanguage) {
        if (_language.value == nextLanguage) return
        _language.value = nextLanguage
        _appStrings.value = AppStrings.load(appContext, nextLanguage)
        prefs.edit().putString(LANG_KEY, nextLanguage.code).apply()
        rebuildHomeArtists(resetSelection = false)
    }

    fun setThemeMode(mode: ThemeMode, systemIsDark: Boolean = _isDarkTheme.value) {
        _themeMode.value = mode
        _isDarkTheme.value = when (mode) {
            ThemeMode.DARK -> true
            ThemeMode.LIGHT -> false
            ThemeMode.SYSTEM -> systemIsDark
        }
        prefs.edit().putString(THEME_KEY, mode.rawValue).apply()
    }

    fun syncSystemTheme(systemIsDark: Boolean) {
        if (_themeMode.value == ThemeMode.SYSTEM) {
            _isDarkTheme.value = systemIsDark
        }
    }

    fun toggleTheme() {
        setThemeMode(if (_isDarkTheme.value) ThemeMode.LIGHT else ThemeMode.DARK)
    }

    fun updateSettings(transform: (VisualizerSettings) -> VisualizerSettings) {
        val prev = _settings.value
        val next = transform(prev)
        if (next == prev) return
        _settings.value = next
        playbackEngine.applySettings(next)
        audioDelegate?.let { d ->
            d.setVolume(next.volume)
            d.setTempoScale(next.tempoScale)
            d.setVocalSolfege(next.vocalSolfegeMode, next.vocalSolfegeVolume)
            d.setMetronomeEnabled(next.metronomeEnabled)
        }
        prefs.edit().putString(SETTINGS_KEY, JsonCodec.encodeVisualizerSettings(next)).apply()
        val activeSong = _selectedSong.value
        if (prev.handMode != next.handMode && activeSong != null) {
            val targetMode = next.handMode
            scope.launch {
                val updatedPlan = withContext(Dispatchers.IO) {
                    HandPlanner.plannedHands(activeSong, targetMode)
                }
                if (_selectedSong.value?.id == activeSong.id && _settings.value.handMode == targetMode) {
                    _currentHandPlan.value = updatedPlan
                }
            }
        }
    }

    // MARK: - Favorites & Composer Views

    fun isFavorite(songId: String): Boolean = songId in _favoriteSongIds.value

    fun toggleFavorite(songId: String) {
        favoritesStore.toggle(songId)
        _favoriteSongIds.value = favoritesStore.favoriteIds()
    }

    fun playCount(songId: String): Int = playHistoryStore.playCount(songId)

    fun songsByComposerOf(song: SongCatalogEntry): List<SongCatalogEntry> =
        sortedSongs(CatalogOrdering.songsByComposerOf(song, _catalogEntries.value + _importedEntries.value))

    fun filterFavorites(composerKey: String?, query: String): List<SongCatalogEntry> =
        CatalogOrdering.filterFavorites(
            entries = favoriteEntries,
            composerKey = composerKey,
            searchQuery = query,
            sortBy = _sortBy.value,
            playCounts = playHistoryStore.playCounts(),
            playSeconds = playHistoryStore.playSeconds(),
            lastPlayedAt = playHistoryStore.lastPlayedAt(),
            language = _language.value,
        )

    private fun sortedSongs(entries: List<SongCatalogEntry>): List<SongCatalogEntry> =
        CatalogOrdering.sortEntries(
            list = entries,
            sortBy = _sortBy.value,
            playCounts = playHistoryStore.playCounts(),
            playSeconds = playHistoryStore.playSeconds(),
            lastPlayedAt = playHistoryStore.lastPlayedAt(),
            language = _language.value,
        )

    // MARK: - Selection, Playlist & Composer Track Switch (without stopping playback!)

    fun selectSong(entry: SongCatalogEntry, seekBeat: Double? = null, isImportedList: Boolean = false) {
        if (_loadingSongId.value != null) return
        val baseList = if (isImportedList) _importedEntries.value else orderedHomeEntries
        val source = if (isImportedList) {
            PlaylistSourceInfo.IMPORTED_MIDI
        } else {
            val isFallback = _isCrossCategorySearchFallback.value
            val artist = if (isFallback) null else _homeArtistFacets.value.firstOrNull { it.key == _selectedArtistKey.value }
            PlaylistSourceInfo(
                category = if (isFallback) null else _selectedCategory.value,
                difficulty = if (isFallback) null else _selectedDifficulty.value,
                keyFilter = if (isFallback) HomeKeyFilter.ALL else _keyFilter.value,
                sortBy = _sortBy.value,
                groupBy = _groupBy.value,
                searchQuery = appliedSearchQuery,
                isImportedList = false,
                composerFilter = artist?.nameZh,
                composerFilterEn = artist?.nameEn,
                composerNames = artist?.names.orEmpty(),
            )
        }
        selectSongFromQueue(entry, baseList, source, seekBeat, immediatePlay = false)
    }

    fun selectSongFromFavorites(
        entry: SongCatalogEntry,
        filteredEntries: List<SongCatalogEntry>,
        composerFilter: String? = null,
        searchQuery: String = "",
    ) {
        if (_loadingSongId.value != null) return
        val songs = if (composerFilter == null) emptyList() else songsByComposerOf(entry)
        val source = collectionSource(songs, composerFilter, favorites = true, query = searchQuery)
        selectSongFromQueue(entry, filteredEntries, source, seekBeat = null, immediatePlay = false)
    }

    /** Switches track from composer songs view without stopping playback continuity. */
    fun selectSongFromComposer(entry: SongCatalogEntry, composerName: String, entries: List<SongCatalogEntry>) {
        if (_selectedSong.value?.id == entry.id) return
        val wasPlaying = playbackEngine.snapshot.value.isPlaying
        val source = collectionSource(entries, composerName, favorites = false, query = "")
        selectSongFromQueue(entry, entries, source, seekBeat = null, immediatePlay = wasPlaying)
    }

    private fun collectionSource(
        songs: List<SongCatalogEntry>,
        composer: String?,
        favorites: Boolean,
        query: String,
    ): PlaylistSourceInfo {
        val names = AppLanguage.entries.mapNotNull { lang ->
            CatalogOrdering.composerName(songs, lang)?.let { lang.code to it }
        }.toMap()
        return PlaylistSourceInfo(
            sortBy = _sortBy.value,
            searchQuery = query,
            isFavoritesList = favorites,
            composerFilter = names[AppLanguage.SIMPLIFIED_CHINESE.code] ?: composer,
            composerFilterEn = names[AppLanguage.ENGLISH.code] ?: composer,
            composerNames = names,
        )
    }

    private fun selectSongFromQueue(
        entry: SongCatalogEntry,
        entries: List<SongCatalogEntry>,
        source: PlaylistSourceInfo,
        seekBeat: Double?,
        immediatePlay: Boolean,
    ) {
        val queueEntries = if (entries.any { it.id == entry.id }) entries else listOf(entry)
        val nextQueue = PlaylistQueueEngine.create(queueEntries, entry.id, _playOrderMode.value, source)
        loadSongIntoVisualizer(entry, seekBeat, nextQueue, immediatePlay)
    }

    private fun loadSongIntoVisualizer(
        entry: SongCatalogEntry,
        seekBeat: Double?,
        nextPlaylist: PlaylistState?,
        immediatePlay: Boolean,
    ) {
        cancelPendingPlaybackJobs()
        songLoadJob?.cancel()
        _loadingSongId.value = entry.id
        _loadError.value = null

        songLoadJob = scope.launch {
            try {
                val (prepared, plan) = withContext(Dispatchers.IO) {
                    val score = if (ImportedSongStore.isImportedSongId(entry.id)) {
                        importedSongStore.loadScore(entry.id)
                    } else {
                        songDatabase.loadScore(entry.id, entry.scoreFile)
                    }
                    val def = SongDefinition(entry, score)
                    val prep = PlaybackEngine.prepareSong(def)
                    val handPlan = HandPlanner.plannedHands(prep.song, _settings.value.handMode)
                    prep to handPlan
                }

                playProgressTracker?.dispose(System.nanoTime() / 1_000_000_000.0)
                val estDuration = prepared.song.totalBeats * 60.0 / maxOf(1.0, entry.bpm)
                playProgressTracker = PlaybackProgressTracker(entry.id, estDuration) { deltaSec, inc ->
                    playHistoryStore.commit(entry.id, deltaSec, inc)
                    _playCounts.value = playHistoryStore.playCounts()
                    rebuildFilteredCatalog()
                }

                playbackEngine.loadPreparedSong(prepared)
                playbackEngine.applySettings(_settings.value)
                if (playbackEngine.clockBridge == null) {
                    audioDelegate?.scheduleSong(prepared.song, prepared.leads, fromBeat = seekBeat ?: 0.0)
                }

                if (nextPlaylist != null) _playlistState.value = nextPlaylist
                _currentHandPlan.value = plan
                _selectedSong.value = prepared.song
                _loadingSongId.value = null

                when {
                    seekBeat != null -> {
                        playbackEngine.seek(seekBeat.coerceIn(0.0, prepared.song.totalBeats))
                        playbackEngine.pause()
                    }
                    testMuted -> playbackEngine.pause()
                    immediatePlay || isAppInBackground -> playbackEngine.play()
                    else -> {
                        // Lead-in silence before starting playback on newly selected track.
                        autoPlayJob = scope.launch {
                            delay(LEAD_IN_SILENCE_MS)
                            if (_selectedSong.value?.id == prepared.song.id && !playbackEngine.snapshot.value.isPlaying) {
                                playbackEngine.play()
                            }
                        }
                    }
                }
            } catch (_: Exception) {
                _loadingSongId.value = null
                _loadError.value = text("state.error.loadScore", mapOf("title" to entry.displayTitle(_language.value)))
            }
        }
    }

    fun playlistPrev(immediatePlay: Boolean = false) =
        applyPlaylistStep(PlaylistQueueEngine.stepPrev(_playlistState.value), immediatePlay)

    fun playlistNext(manual: Boolean = true, immediatePlay: Boolean = false) =
        applyPlaylistStep(PlaylistQueueEngine.stepNext(_playlistState.value, manual), immediatePlay)

    fun playlistJump(index: Int) =
        applyPlaylistStep(PlaylistQueueEngine.jump(_playlistState.value, index), immediatePlay = false)

    fun cyclePlayOrderMode() = setPlayOrderMode(_playOrderMode.value.next)

    fun setPlayOrderMode(mode: PlayOrderMode) {
        _playOrderMode.value = mode
        prefs.edit().putString(PlayOrderMode.STORAGE_KEY, mode.rawValue).apply()
        if (_playlistState.value.baseEntries.isNotEmpty()) {
            _playlistState.value = PlaylistQueueEngine.setMode(_playlistState.value, mode)
        }
    }

    fun reshufflePlaylist() {
        if (_playlistState.value.baseEntries.isEmpty()) return
        _playOrderMode.value = PlayOrderMode.SHUFFLE
        prefs.edit().putString(PlayOrderMode.STORAGE_KEY, PlayOrderMode.SHUFFLE.rawValue).apply()
        _playlistState.value = PlaylistQueueEngine.reshuffle(_playlistState.value)
    }

    private fun applyPlaylistStep(result: PlaylistStepResult, immediatePlay: Boolean) {
        when (result.action) {
            PlaylistStepAction.NONE -> Unit
            PlaylistStepAction.REPLAY -> {
                _playlistState.value = result.nextState
                cancelPendingPlaybackJobs()
                playProgressTracker?.finishCycle(System.nanoTime() / 1_000_000_000.0)
                playbackEngine.seek(0.0)
                if (!testMuted) playbackEngine.play()
                _trackReplayNonce.value++
            }
            PlaylistStepAction.SWITCH_TRACK -> {
                val target = result.targetEntry ?: return
                loadSongIntoVisualizer(target, null, result.nextState, immediatePlay || isAppInBackground)
            }
        }
    }

    private fun handlePlaybackEnded() {
        cancelPendingPlaybackJobs()
        if (_selectedSong.value == null) return
        val shouldReplay = _playlistState.value.mode == PlayOrderMode.SINGLE_LOOP || !_playlistState.value.canStep
        val pauseMs = if (shouldReplay) END_PAUSE_SINGLE_MS else if (isAppInBackground) 250L else END_PAUSE_NEXT_MS
        autoAdvanceJob = scope.launch {
            delay(pauseMs)
            if (_selectedSong.value == null) return@launch
            if (shouldReplay) {
                playbackEngine.seek(0.0)
                if (!testMuted) playbackEngine.play()
            } else {
                playlistNext(manual = false, immediatePlay = true)
            }
        }
    }

    // MARK: - Playback Controls & Lifecycle

    fun seekToBeat(beat: Double) {
        if (_selectedSong.value == null) return
        cancelPendingPlaybackJobs()
        playbackEngine.seekToBeat(beat)
    }

    fun seekToTimeSeconds(seconds: Double) {
        if (_selectedSong.value == null) return
        cancelPendingPlaybackJobs()
        playbackEngine.seekToTimeSeconds(seconds)
    }

    fun playCurrentTrack() {
        if (_selectedSong.value == null) return
        cancelPendingPlaybackJobs()
        playbackEngine.play()
    }

    fun pauseCurrentTrack() {
        cancelPendingPlaybackJobs()
        playbackEngine.pause()
    }

    fun togglePlay() {
        if (_selectedSong.value == null) return
        if (playbackEngine.snapshot.value.isPlaying) pauseCurrentTrack() else playCurrentTrack()
    }

    fun setPedal(type: PedalType, active: Boolean) {
        playbackEngine.setPedal(type, active)
        audioDelegate?.setPedal(type, active)
    }

    fun setAppInBackground(inBackground: Boolean) {
        isAppInBackground = inBackground
        playbackEngine.setBackgroundMode(inBackground)
    }

    fun closeVisualizer() {
        songLoadJob?.cancel()
        cancelPendingPlaybackJobs()
        playProgressTracker?.dispose(System.nanoTime() / 1_000_000_000.0)
        playProgressTracker = null
        playbackEngine.stop()
        playbackEngine.setBackgroundMode(false)
        audioDelegate?.cancelAll()
        _selectedSong.value = null
        _currentHandPlan.value = null
        _loadingSongId.value = null
    }

    private fun cancelPendingPlaybackJobs() {
        autoPlayJob?.cancel()
        autoPlayJob = null
        autoAdvanceJob?.cancel()
        autoAdvanceJob = null
    }

    // MARK: - Library & MIDI Import / Export / Reset

    fun importLibraryUri(
        contentResolver: ContentResolver,
        uri: Uri,
        mode: LibraryImportMode = LibraryImportMode.AUTO,
    ) {
        if (_isImportingLibrary.value) return
        _isImportingLibrary.value = true
        _loadError.value = null
        _libraryBannerMessage.value = null
        scope.launch {
            try {
                val result = withContext(Dispatchers.IO) {
                    libraryManager.importFromUri(contentResolver, uri, mode)
                }
                reloadCatalogAfterLibraryChange()
                _libraryBannerMessage.value = formatImportResult(result)
            } catch (e: Exception) {
                _loadError.value = formatLibraryError(e)
            } finally {
                _isImportingLibrary.value = false
            }
        }
    }

    fun exportLibraryUri(contentResolver: ContentResolver, uri: Uri) {
        if (_isExportingLibrary.value || _isImportingLibrary.value) return
        _isExportingLibrary.value = true
        _loadError.value = null
        scope.launch {
            try {
                withContext(Dispatchers.IO) {
                    libraryManager.exportToUri(contentResolver, uri)
                }
            } catch (_: Exception) {
                _loadError.value = text("state.error.exportLibrary")
            } finally {
                _isExportingLibrary.value = false
            }
        }
    }

    fun resetToBuiltInLibrary() {
        if (_isImportingLibrary.value) return
        _isImportingLibrary.value = true
        _loadError.value = null
        scope.launch {
            try {
                withContext(Dispatchers.IO) {
                    libraryManager.resetToBuiltInLibrary()
                }
                reloadCatalogAfterLibraryChange()
                val count = _libraryInfo.value?.songCount ?: _catalogEntries.value.size
                _libraryBannerMessage.value = text("state.library.restored", mapOf("count" to count.toString()))
            } catch (_: Exception) {
                _loadError.value = text("state.error.resetLibrary")
            } finally {
                _isImportingLibrary.value = false
            }
        }
    }

    fun importMidiUri(contentResolver: ContentResolver, uri: Uri, fileName: String) {
        _loadError.value = null
        scope.launch {
            try {
                val parsed = withContext(Dispatchers.IO) {
                    val bytes = contentResolver.openInputStream(uri)?.use { it.readBytes() }
                        ?: throw IllegalStateException("Cannot read MIDI file.")
                    val result = MidiFileParser.parse(bytes, fileName)
                    importedSongStore.save(result)
                    result
                }
                _importedEntries.value = importedSongStore.loadEntries()
                selectSong(parsed.entry, isImportedList = true)
            } catch (_: Exception) {
                _loadError.value = text("state.error.importMidi")
            }
        }
    }

    fun deleteImportedSong(id: String) {
        importedSongStore.delete(id)
        _importedEntries.value = importedSongStore.loadEntries()
        if (_selectedSong.value?.id == id) closeVisualizer()
    }

    fun clearBanner() {
        _libraryBannerMessage.value = null
    }

    fun clearError() {
        _loadError.value = null
    }

    private fun formatImportResult(result: LibraryImportResult): String {
        val key = if (result.appliedMode == LibraryImportMode.MERGE) "state.library.merged" else "state.library.loaded"
        val name = if (_language.value == AppLanguage.SIMPLIFIED_CHINESE) result.packNameZh else result.packNameEn
        return text(
            key,
            mapOf(
                "name" to name,
                "count" to result.totalSongCount.toString(),
                "added" to result.addedCount.toString(),
                "updated" to result.updatedCount.toString(),
                "skipped" to result.skippedDuplicateCount.toString(),
            ),
        )
    }

    private fun formatLibraryError(error: Throwable): String = when (error) {
        is LibraryManagerException.InvalidFile -> text("state.error.invalidLibrary")
        is LibraryManagerException.UnsupportedSchema -> text("state.error.unsupportedLibrary")
        is LibraryManagerException.SqliteFailed -> text("state.error.readLibrary")
        is LibraryManagerException.BaseDatabaseMissing -> text("state.error.missingLibrary")
        else -> text("state.error.importLibrary")
    }

    companion object {
        private const val SETTINGS_KEY = "pianovis.settings.v1"
        private const val LANG_KEY = "pianovis.lang.v1"
        private const val THEME_KEY = "pianovis.theme.v1"
        private const val SEARCH_DEBOUNCE_MS = 150L
        private const val LEAD_IN_SILENCE_MS = 500L
        private const val END_PAUSE_SINGLE_MS = 650L
        private const val END_PAUSE_NEXT_MS = 800L
    }
}
