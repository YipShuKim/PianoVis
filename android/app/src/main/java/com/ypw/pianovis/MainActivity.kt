package com.ypw.pianovis

import android.content.Intent
import android.graphics.Color as AndroidColor
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.WindowCompat
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.window.layout.WindowInfoTracker
import com.ypw.pianovis.app.FoldState
import com.ypw.pianovis.app.LocalAppLanguage
import com.ypw.pianovis.app.LocalAppStrings
import com.ypw.pianovis.app.PendingDocumentImport
import com.ypw.pianovis.app.PianoVisIntentExtras
import com.ypw.pianovis.app.PianoVisRuntimeConfig
import com.ypw.pianovis.app.PianoVisTheme
import com.ypw.pianovis.app.PianoTheme
import androidx.compose.ui.graphics.toArgb
import com.ypw.pianovis.app.toFoldState
import com.ypw.pianovis.audio.PianoAudioEngine
import com.ypw.pianovis.data.CatalogOrdering
import com.ypw.pianovis.data.LibraryImportMode
import com.ypw.pianovis.engine.PianoVisState
import com.ypw.pianovis.model.PedalType
import com.ypw.pianovis.model.PracticeLoop
import com.ypw.pianovis.model.SongCategory
import com.ypw.pianovis.model.VisualizerSettings
import com.ypw.pianovis.sheet.SheetMusicView
import com.ypw.pianovis.stage3d.PianoStage3DView
import com.ypw.pianovis.stage3d.rememberPianoStageController
import com.ypw.pianovis.ui.PianoVisRoot
import com.ypw.pianovis.ui.PianoVisUiCallbacks
import com.ypw.pianovis.ui.PianoVisUiState
import com.ypw.pianovis.ui.UiAudioEngineMode
import com.ypw.pianovis.ui.UiCatalogSection
import com.ypw.pianovis.ui.UiComposerFacet
import com.ypw.pianovis.ui.UiFilterState
import com.ypw.pianovis.ui.UiModalState
import com.ypw.pianovis.ui.UiPlaybackHudState
import com.ypw.pianovis.ui.UiPlaylistState
import com.ypw.pianovis.ui.UiPracticeLoopState
import com.ypw.pianovis.ui.UiScreen
import com.ypw.pianovis.ui.UiSongCategory
import com.ypw.pianovis.ui.UiSongSummary
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlin.math.max

class MainActivity : ComponentActivity() {
    private val _foldState = MutableStateFlow(FoldState.Unknown)
    val foldState: StateFlow<FoldState> = _foldState.asStateFlow()

    private val _runtimeConfig = MutableStateFlow(PianoVisRuntimeConfig())
    val runtimeConfig: StateFlow<PianoVisRuntimeConfig> = _runtimeConfig.asStateFlow()

    private val _pendingImport = MutableStateFlow<PendingDocumentImport?>(null)
    val pendingImport: StateFlow<PendingDocumentImport?> = _pendingImport.asStateFlow()

    private var stateStore: PianoVisState? = null
    private var audioBridge: PianoVisAudioBridge? = null
    private val _isAppInBackground = MutableStateFlow(false)
    private val isAppInBackground: StateFlow<Boolean> = _isAppInBackground.asStateFlow()

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)

        applyIntent(intent)

        val testMuted = _runtimeConfig.value.testMuted
        val store = PianoVisState(context = applicationContext, testMuted = testMuted)
        val audioEngine = PianoAudioEngine(context = applicationContext, testMuted = testMuted)
        val bridge = PianoVisAudioBridge(context = applicationContext, state = store, audioEngine = audioEngine)
        store.audioDelegate = bridge
        stateStore = store
        audioBridge = bridge

        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                val density = resources.displayMetrics.density
                WindowInfoTracker.getOrCreate(this@MainActivity)
                    .windowLayoutInfo(this@MainActivity)
                    .collect { info ->
                        _foldState.value = info.toFoldState(density)
                    }
            }
        }

        setContent {
            val activeFoldState by foldState.collectAsState()
            val pendingDoc by pendingImport.collectAsState()
            val appInBackground by isAppInBackground.collectAsState()
            val systemDark = isSystemInDarkTheme()

            LaunchedEffect(systemDark) {
                store.syncSystemTheme(systemDark)
            }

            val isDark by store.isDarkTheme.collectAsState()
            LaunchedEffect(isDark) {
                val barBackground = PianoTheme.forDarkMode(isDark).background.toArgb()
                enableEdgeToEdge(
                    statusBarStyle = if (isDark) {
                        SystemBarStyle.dark(AndroidColor.TRANSPARENT)
                    } else {
                        SystemBarStyle.light(AndroidColor.TRANSPARENT, AndroidColor.TRANSPARENT)
                    },
                    navigationBarStyle = if (isDark) {
                        SystemBarStyle.dark(barBackground)
                    } else {
                        SystemBarStyle.light(barBackground, barBackground)
                    },
                )
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    // The root paints an opaque background behind bars on edge-to-edge windows.
                    window.isNavigationBarContrastEnforced = false
                }
                val controller = WindowCompat.getInsetsController(window, window.decorView)
                controller.isAppearanceLightStatusBars = !isDark
                controller.isAppearanceLightNavigationBars = !isDark
            }

            PianoVisConnectedApp(
                store = store,
                audioBridge = bridge,
                foldState = activeFoldState,
                isAppInBackground = appInBackground,
                pendingDocument = pendingDoc,
                onConsumePendingDocument = { _pendingImport.value = null },
                appVersionLabel = BuildConfig.VERSION_NAME,
            )
        }
    }

    override fun onStart() {
        super.onStart()
        _isAppInBackground.value = false
        stateStore?.setAppInBackground(false)
    }

    override fun onStop() {
        super.onStop()
        _isAppInBackground.value = true
        stateStore?.setAppInBackground(true)
    }

    override fun onDestroy() {
        super.onDestroy()
        audioBridge?.release()
        audioBridge = null
        stateStore = null
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        applyIntent(intent)
    }

    private fun applyIntent(intent: Intent?) {
        if (intent == null) return
        val muted = intent.getBooleanExtra(PianoVisIntentExtras.TEST_MUTED, _runtimeConfig.value.testMuted)
        _runtimeConfig.value = PianoVisRuntimeConfig(testMuted = muted)

        if (intent.action == Intent.ACTION_VIEW) {
            val uri: Uri? = intent.data
            if (uri != null) {
                _pendingImport.value = PendingDocumentImport(
                    uriString = uri.toString(),
                    displayName = uri.lastPathSegment,
                    mimeType = intent.type,
                )
            }
        }
    }
}

@Composable
private fun PianoVisConnectedApp(
    store: PianoVisState,
    audioBridge: PianoVisAudioBridge,
    foldState: FoldState,
    isAppInBackground: Boolean,
    pendingDocument: PendingDocumentImport?,
    onConsumePendingDocument: () -> Unit,
    appVersionLabel: String,
) {
    val context = LocalContext.current
    val language by store.language.collectAsState()
    val strings by store.appStrings.collectAsState()
    val isDark by store.isDarkTheme.collectAsState()
    val settings by store.settings.collectAsState()
    val catalogEntries by store.catalogEntries.collectAsState()
    val importedEntries by store.importedEntries.collectAsState()
    val groupedSections by store.groupedSections.collectAsState()
    val artistFacets by store.homeArtistFacets.collectAsState()
    val selectedCategory by store.selectedCategory.collectAsState()
    val selectedArtistKey by store.selectedArtistKey.collectAsState()
    val selectedDifficulty by store.selectedDifficulty.collectAsState()
    val keyFilter by store.keyFilter.collectAsState()
    val sortBy by store.sortBy.collectAsState()
    val groupBy by store.groupBy.collectAsState()
    val searchQuery by store.searchQuery.collectAsState()
    val isCrossFallback by store.isCrossCategorySearchFallback.collectAsState()
    val favoriteIds by store.favoriteSongIds.collectAsState()
    val playCounts by store.playCounts.collectAsState()
    val selectedSong by store.selectedSong.collectAsState()
    val currentHandPlan by store.currentHandPlan.collectAsState()
    val loadingSongId by store.loadingSongId.collectAsState()
    val playlistState by store.playlistState.collectAsState()
    val libraryInfo by store.libraryInfo.collectAsState()
    val isCatalogLoaded by store.isCatalogLoaded.collectAsState()
    val isImporting by store.isImportingLibrary.collectAsState()
    val isExporting by store.isExportingLibrary.collectAsState()
    val bannerMessage by store.libraryBannerMessage.collectAsState()
    val errorMessage by store.loadError.collectAsState()
    val liveState by store.playbackEngine.liveState.collectAsState()
    val hudState by store.playbackEngine.hudState.collectAsState()
    val practiceLoop by store.playbackEngine.practiceLoop.collectAsState()
    val ribbonSegments by store.playbackEngine.ribbonSegments.collectAsState()
    val loadedSamples by audioBridge.audioEngine.loadedSampleCount.collectAsState()
    val coreSamplesReady by audioBridge.audioEngine.sampleBank.isCoreReady.collectAsState()
    val sampleLoadFinished by audioBridge.audioEngine.sampleBank.isLoadFinished.collectAsState()

    var screen by remember { mutableStateOf(UiScreen.HOME) }
    var previousScreen by remember { mutableStateOf(UiScreen.HOME) }
    var activeComposerSongId by remember { mutableStateOf<String?>(null) }
    var activeComposerName by remember { mutableStateOf("") }
    var activeComposerKey by remember { mutableStateOf("") }
    var filtersExpanded by remember { mutableStateOf(false) }
    var modals by remember { mutableStateOf(UiModalState()) }
    var audioEngineMode by remember { mutableStateOf(UiAudioEngineMode.SALAMANDER) }
    var cameraAdjusted by remember { mutableStateOf(false) }
    var cameraResetNonce by remember { mutableIntStateOf(0) }
    var manualActiveNotes by remember { mutableStateOf<Set<Int>>(emptySet()) }
    var pendingImportMode by remember { mutableStateOf(LibraryImportMode.AUTO) }

    val stageController = rememberPianoStageController()

    val canNavigateBack = modals.showResetLibraryDialog ||
        modals.showLibraryManager ||
        modals.showSettings ||
        modals.showPlaylist ||
        modals.showSongInfo ||
        screen != UiScreen.HOME

    BackHandler(enabled = canNavigateBack) {
        when {
            modals.showResetLibraryDialog -> modals = modals.copy(showResetLibraryDialog = false)
            modals.showLibraryManager -> modals = modals.copy(showLibraryManager = false)
            modals.showSettings -> modals = modals.copy(showSettings = false)
            modals.showPlaylist -> modals = modals.copy(showPlaylist = false)
            modals.showSongInfo -> modals = modals.copy(showSongInfo = false)
            screen == UiScreen.VISUALIZER -> {
                store.closeVisualizer()
                screen = if (previousScreen == UiScreen.VISUALIZER) UiScreen.HOME else previousScreen
            }
            screen == UiScreen.COMPOSER_SONGS -> {
                screen = if (selectedSong != null) UiScreen.VISUALIZER else previousScreen
            }
            screen == UiScreen.FAVORITES -> {
                screen = UiScreen.HOME
            }
            else -> Unit
        }
    }

    LaunchedEffect(selectedSong?.id) {
        if (selectedSong != null && screen != UiScreen.VISUALIZER && screen != UiScreen.COMPOSER_SONGS) {
            previousScreen = screen
            screen = UiScreen.VISUALIZER
        }
    }

    LaunchedEffect(liveState.isPlaying, screen) {
        if (!liveState.isPlaying) return@LaunchedEffect
        while (true) {
            withFrameNanos { nanos ->
                store.playbackEngine.tick(nanos / 1_000_000_000.0)
            }
        }
    }

    val openLibraryLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument(),
    ) { uri ->
        if (uri != null) {
            store.importLibraryUri(context.contentResolver, uri, pendingImportMode)
        }
    }

    val exportLibraryLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("application/vnd.sqlite3"),
    ) { uri ->
        if (uri != null) {
            store.exportLibraryUri(context.contentResolver, uri)
        }
    }

    val openMidiLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument(),
    ) { uri ->
        if (uri != null) {
            val fileName = MobileBridgeMappers.extractDisplayName(context, uri)
            store.importMidiUri(context.contentResolver, uri, fileName)
        }
    }

    LaunchedEffect(pendingDocument?.uriString) {
        val doc = pendingDocument ?: return@LaunchedEffect
        val uri = Uri.parse(doc.uriString)
        val fileName = doc.displayName ?: MobileBridgeMappers.extractDisplayName(context, uri)
        val lower = fileName.lowercase()
        when {
            lower.endsWith(".mid") || lower.endsWith(".midi") || doc.mimeType?.contains("midi") == true -> {
                store.importMidiUri(context.contentResolver, uri, fileName)
            }
            lower.endsWith(".pianodb") || lower.endsWith(".sqlite") || lower.endsWith(".db") ||
                doc.mimeType?.contains("sqlite") == true -> {
                store.importLibraryUri(context.contentResolver, uri, LibraryImportMode.AUTO)
            }
        }
        onConsumePendingDocument()
    }

    val opusFallback: (String) -> String? = remember(store) { { id -> store.englishOpusFallback(id) } }

    fun mapEntry(entry: com.ypw.pianovis.model.SongCatalogEntry): UiSongSummary = with(MobileBridgeMappers) {
        entry.toUi(
            language = language,
            strings = strings,
            playCount = playCounts[entry.id] ?: 0,
            isFavorite = entry.id in favoriteIds,
            preview = store.loadPreview(entry.id),
            englishOpusFallback = opusFallback,
        )
    }

    val entryLookup = remember(catalogEntries, importedEntries) {
        HashMap<String, com.ypw.pianovis.model.SongCatalogEntry>(catalogEntries.size + importedEntries.size).apply {
            for (e in catalogEntries) put(e.id, e)
            for (e in importedEntries) put(e.id, e)
        }
    }

    val uiCategoryCounts = remember(catalogEntries) {
        val map = HashMap<UiSongCategory, Int>()
        with(MobileBridgeMappers) {
            for (cat in SongCategory.entries) {
                map[cat.toUi()] = catalogEntries.count { it.category == cat }
            }
        }
        map
    }

    val uiSections = remember(groupedSections, language, strings, playCounts, favoriteIds) {
        groupedSections.map { sec ->
            UiCatalogSection(
                id = sec.id,
                title = sec.title,
                subtitle = sec.subtitle,
                entries = sec.entries.map { mapEntry(it) },
            )
        }
    }

    val uiComposerFacets = remember(artistFacets) {
        artistFacets.map { UiComposerFacet(key = it.key, displayName = it.displayName, count = it.count) }
    }

    val uiFavorites = remember(catalogEntries, importedEntries, favoriteIds, language, strings, playCounts) {
        store.favoriteEntries.map { mapEntry(it) }
    }

    val uiImported = remember(importedEntries, language, strings, playCounts, favoriteIds) {
        importedEntries.map { mapEntry(it) }
    }

    val activeComposerEntries = remember(activeComposerSongId, activeComposerKey, catalogEntries, importedEntries, language, strings, playCounts, favoriteIds) {
        val anchor = activeComposerSongId?.let { id -> entryLookup[id] }
        if (anchor != null) {
            store.songsByComposerOf(anchor).map { mapEntry(it) }
        } else if (activeComposerKey.isBlank()) {
            emptyList()
        } else {
            val all = catalogEntries + importedEntries
            all.filter { CatalogOrdering.canonicalComposerKey(it.displayArtist(language) { k -> strings.text(k) }) == activeComposerKey }
                .map { mapEntry(it) }
        }
    }

    val resolvedComposerName = remember(activeComposerSongId, activeComposerName, language, strings, entryLookup) {
        val anchor = activeComposerSongId?.let { id -> entryLookup[id] }
        if (anchor != null) anchor.displayArtist(language) { k -> strings.text(k) } else activeComposerName
    }

    val currentUiSong = remember(selectedSong, language, strings, playCounts, favoriteIds) {
        val s = selectedSong ?: return@remember null
        val range = if (s.notes.isEmpty()) {
            null
        } else {
            val minM = s.notes.minOf { it.midi }
            val maxM = s.notes.maxOf { it.midi }
            "${com.ypw.pianovis.model.MusicTheory.noteName(minM)}–${com.ypw.pianovis.model.MusicTheory.noteName(maxM)}"
        }
        with(MobileBridgeMappers) {
            s.meta.toUi(
                language = language,
                strings = strings,
                playCount = playCounts[s.id] ?: 0,
                isFavorite = s.id in favoriteIds,
                preview = store.loadPreview(s.id),
                englishOpusFallback = opusFallback,
                scorePitchRange = range,
            )
        }
    }

    val waveformPeaks = remember(selectedSong?.id) {
        MobileBridgeMappers.buildWaveformPeaks(selectedSong)
    }

    val solfegePhrases = remember(ribbonSegments, settings.solfegeSystem) {
        MobileBridgeMappers.buildSolfegePhrases(ribbonSegments, settings.solfegeSystem)
    }

    val activeSolfegeIndex = remember(liveState.activeLeadNote, solfegePhrases) {
        val id = liveState.activeLeadNote?.id ?: return@remember -1
        solfegePhrases.asSequence()
            .flatMap { p -> p.notes.mapIndexed { offset, note -> (p.startIndex + offset) to note } }
            .firstOrNull { (_, note) -> note.id == id }
            ?.first ?: -1
    }

    val uiSettings = remember(settings, isDark, audioEngineMode) {
        with(MobileBridgeMappers) { settings.toUi(isDark, audioEngineMode) }
    }

    val uiLibraryInfo = remember(libraryInfo, language, strings, uiCategoryCounts) {
        libraryInfo?.let { with(MobileBridgeMappers) { it.toUi(language, strings, uiCategoryCounts) } }
    }

    val uiPlaylist = remember(playlistState, language, strings, playCounts, favoriteIds) {
        UiPlaylistState(
            sourceLabel = playlistState.source.formattedLabel(language) { k, a -> strings.text(k, a) },
            mode = with(MobileBridgeMappers) { playlistState.mode.toUi() },
            currentIndex = playlistState.currentIndex,
            orderedEntries = playlistState.orderedEntries.map { mapEntry(it) },
            nextEntryIndex = playlistState.nextQueueIndex.takeIf { it >= 0 },
            canReorderOrRemove = playlistState.source.isImportedList,
        )
    }

    val loopStateTuple = remember(practiceLoop) {
        when (val lp = practiceLoop) {
            PracticeLoop.Off -> Triple(UiPracticeLoopState.OFF, null, null)
            is PracticeLoop.Start -> Triple(UiPracticeLoopState.START, lp.beat, null)
            is PracticeLoop.Active -> Triple(UiPracticeLoopState.ACTIVE, lp.startBeat, lp.endBeat)
        }
    }

    val songBpm = max(1.0, selectedSong?.meta?.bpm ?: 120.0)
    val totalBeats = selectedSong?.totalBeats ?: 0.0
    val totalSec = totalBeats * 60.0 / songBpm
    val currentSec = liveState.currentBeat * 60.0 / songBpm
    val ts = selectedSong?.meta?.timeSignature ?: com.ypw.pianovis.model.TimeSignature.COMMON_TIME

    val currentComposerSongCount = remember(selectedSong?.id, catalogEntries, importedEntries) {
        val song = selectedSong ?: return@remember 0
        store.songsByComposerOf(song.meta).size
    }

    val uiPlayback = UiPlaybackHudState(
        isPlaying = liveState.isPlaying,
        isLoadingSamples = !coreSamplesReady && !sampleLoadFinished,
        loadedSamples = loadedSamples,
        totalSamples = 30,
        currentBeat = liveState.currentBeat,
        totalBeats = totalBeats,
        currentSec = currentSec,
        totalSec = totalSec,
        currentMeasure = hudState.currentMeasure,
        currentBeatInMeasure = (hudState.currentBeatInMeasure.toInt() + 1).coerceAtLeast(1),
        beatsPerMeasure = ts.numerator,
        timeSignatureNumerator = ts.numerator,
        timeSignatureDenominator = ts.denominator,
        isPickup = liveState.currentBeat < (selectedSong?.pickupBeats ?: 0.0),
        effectiveBpm = liveState.effectiveBpm,
        dynamicMarking = hudState.currentDynamic.rawValue,
        pedalActive = liveState.pedalActive,
        manualPedalActive = hudState.pedalState.manualSustain,
        leftVelocity = liveState.activeNotes.filter { it.hand == com.ypw.pianovis.model.Hand.LEFT }.maxOfOrNull { it.velocity.toFloat() } ?: 0f,
        rightVelocity = liveState.activeNotes.filter { it.hand == com.ypw.pianovis.model.Hand.RIGHT }.maxOfOrNull { it.velocity.toFloat() } ?: 0f,
        hasHandShifts = currentHandPlan?.shifts?.shiftedNoteIds?.isNotEmpty() == true,
        cameraAdjusted = cameraAdjusted,
        loopState = loopStateTuple.first,
        loopStartBeat = loopStateTuple.second,
        loopEndBeat = loopStateTuple.third,
        waveformPeaks = waveformPeaks,
        solfegePhrases = solfegePhrases,
        activeSolfegeIndex = activeSolfegeIndex,
        anchorSolfegeIndex = activeSolfegeIndex.coerceAtLeast(0),
        loadingSongId = loadingSongId,
    )

    val uiState = PianoVisUiState(
        screen = screen,
        language = language,
        settings = uiSettings,
        filters = UiFilterState(
            searchQuery = searchQuery,
            selectedCategory = selectedCategory?.let { with(MobileBridgeMappers) { it.toUi() } },
            selectedComposerKey = selectedArtistKey,
            selectedKeyFilter = with(MobileBridgeMappers) { keyFilter.toUi() },
            selectedGrade = selectedDifficulty,
            sortMode = with(MobileBridgeMappers) { sortBy.toUi() },
            groupMode = with(MobileBridgeMappers) { groupBy.toUi() },
            isCrossCategoryFallback = isCrossFallback,
            crossCategoryMatchCount = if (isCrossFallback) uiSections.sumOf { it.entries.size } else 0,
            filtersExpanded = filtersExpanded,
        ),
        catalogSections = uiSections,
        categoryCounts = uiCategoryCounts,
        totalCatalogCount = catalogEntries.size,
        composerFacets = uiComposerFacets,
        favoriteEntries = uiFavorites,
        importedEntries = uiImported,
        activeComposerName = resolvedComposerName,
        activeComposerEntries = activeComposerEntries,
        currentComposerSongCount = currentComposerSongCount,
        currentSong = currentUiSong,
        playback = uiPlayback,
        playlist = uiPlaylist,
        libraryInfo = uiLibraryInfo,
        modals = modals,
        bannerMessage = bannerMessage,
        errorMessage = errorMessage,
        isCatalogLoaded = isCatalogLoaded,
        isBusy = isImporting || isExporting || loadingSongId != null,
        appVersionLabel = appVersionLabel,
    )

    val callbacks = PianoVisUiCallbacks(
        onNavigateHome = {
            if (screen == UiScreen.VISUALIZER) store.closeVisualizer()
            screen = UiScreen.HOME
        },
        onOpenFavorites = {
            previousScreen = screen
            screen = UiScreen.FAVORITES
        },
        onOpenComposerSongs = { composerName, composerKey ->
            modals = modals.copy(showSongInfo = false)
            activeComposerSongId = selectedSong?.id ?: entryLookup.values.firstOrNull {
                CatalogOrdering.canonicalComposerKey(it.displayArtist(language) { k -> strings.text(k) }) ==
                    composerKey.ifBlank { CatalogOrdering.canonicalComposerKey(composerName) }
            }?.id
            activeComposerName = composerName
            activeComposerKey = composerKey.ifBlank { CatalogOrdering.canonicalComposerKey(composerName) }
            previousScreen = screen
            screen = UiScreen.COMPOSER_SONGS
        },
        onBack = {
            when (screen) {
                UiScreen.VISUALIZER -> {
                    store.closeVisualizer()
                    screen = if (previousScreen == UiScreen.VISUALIZER) UiScreen.HOME else previousScreen
                }
                UiScreen.COMPOSER_SONGS -> screen = if (selectedSong != null) UiScreen.VISUALIZER else previousScreen
                UiScreen.FAVORITES -> screen = UiScreen.HOME
                UiScreen.HOME -> Unit
            }
        },
        onSelectSong = { summary ->
            entryLookup[summary.id]?.let { entry ->
                previousScreen = screen
                store.selectSong(entry, isImportedList = entry.isImported)
                screen = UiScreen.VISUALIZER
            }
        },
        onSelectSongFromFavorites = { summary, filtered ->
            entryLookup[summary.id]?.let { entry ->
                val list = filtered.mapNotNull { entryLookup[it.id] }
                previousScreen = UiScreen.FAVORITES
                store.selectSongFromFavorites(entry, list)
                screen = UiScreen.VISUALIZER
            }
        },
        onSelectSongFromComposer = { summary, composerName, entries ->
            entryLookup[summary.id]?.let { entry ->
                val list = entries.mapNotNull { entryLookup[it.id] }
                store.selectSongFromComposer(entry, composerName, list)
                screen = UiScreen.VISUALIZER
            }
        },
        onSelectImportedSong = { summary ->
            entryLookup[summary.id]?.let { entry ->
                previousScreen = screen
                store.selectSong(entry, isImportedList = true)
                screen = UiScreen.VISUALIZER
            }
        },
        onToggleFavorite = { store.toggleFavorite(it) },
        onDeleteImportedSong = { store.deleteImportedSong(it) },
        onSearchQueryChange = { store.setSearchQuery(it) },
        onSelectCategory = { cat -> store.setCategory(cat?.let { with(MobileBridgeMappers) { it.toDomain() } }) },
        onSelectComposerKey = { store.setSelectedArtistKey(it) },
        onSelectKeyFilter = { store.setKeyFilter(with(MobileBridgeMappers) { it.toDomain() }) },
        onSelectGrade = { store.setDifficulty(it) },
        onSelectSortMode = { store.setSortBy(with(MobileBridgeMappers) { it.toDomain() }) },
        onSelectGroupMode = { store.setGroupBy(with(MobileBridgeMappers) { it.toDomain() }) },
        onToggleFiltersExpanded = { filtersExpanded = !filtersExpanded },
        onClearFilters = { store.resetFilters() },
        onSelectLanguage = { store.setLanguage(it) },
        onToggleTheme = { store.toggleTheme() },
        onTogglePlay = { store.togglePlay() },
        onRestart = { store.playbackEngine.restart() },
        onPrevTrack = { store.playlistPrev() },
        onNextTrack = { store.playlistNext(manual = true) },
        onSeekBeat = { store.seekToBeat(it) },
        onToggleLoop = { store.playbackEngine.togglePracticeLoop() },
        onManualPedalChange = { store.setPedal(PedalType.SUSTAIN, it) },
        onCyclePlayOrderMode = { store.cyclePlayOrderMode() },
        onSetPlayOrderMode = { store.setPlayOrderMode(with(MobileBridgeMappers) { it.toDomain() }) },
        onReshufflePlaylist = { store.reshufflePlaylist() },
        onJumpToPlaylistIndex = { store.playlistJump(it) },
        onUpdateSettings = { transform ->
            val nextUi = transform(uiSettings)
            if (nextUi.isDarkTheme != isDark) store.toggleTheme()
            if (nextUi.audioEngineMode != audioEngineMode) {
                audioEngineMode = nextUi.audioEngineMode
                audioBridge.setEngineMode(nextUi.audioEngineMode)
            }
            val nextDomain = with(MobileBridgeMappers) { nextUi.toDomain() }
            store.updateSettings { nextDomain }
        },
        onApplySettingsPreset = { preset ->
            val domainPreset = with(MobileBridgeMappers) { preset.toDomain() }
            store.updateSettings { it.applyPreset(domainPreset) }
        },
        onResetVisualDefaults = {
            store.updateSettings { it.drawerDefaults }
            cameraResetNonce++
        },
        onResetCamera = {
            stageController.resetCamera()
            cameraResetNonce++
            cameraAdjusted = false
        },
        onSetShowSongInfo = { modals = modals.copy(showSongInfo = it) },
        onSetShowPlaylist = { modals = modals.copy(showPlaylist = it) },
        onSetShowSettings = { modals = modals.copy(showSettings = it) },
        onSetShowLibraryManager = { modals = modals.copy(showLibraryManager = it) },
        onSetShowResetLibraryDialog = { modals = modals.copy(showResetLibraryDialog = it) },
        onImportLibraryFile = { mode ->
            pendingImportMode = with(MobileBridgeMappers) { mode.toDomain() }
            openLibraryLauncher.launch(arrayOf("application/octet-stream", "application/vnd.sqlite3", "application/x-sqlite3", "*/*"))
        },
        onExportLibraryFile = {
            exportLibraryLauncher.launch("pianovis-library.pianodb")
        },
        onImportMidiFile = {
            openMidiLauncher.launch(arrayOf("audio/midi", "audio/x-midi", "application/octet-stream", "*/*"))
        },
        onResetToBuiltInLibrary = {
            modals = modals.copy(showResetLibraryDialog = false)
            store.resetToBuiltInLibrary()
        },
        onDismissBanner = { store.clearBanner() },
        onDismissError = { store.clearError() },
    )

    val cachedStageBars = remember(selectedSong?.id, currentHandPlan, settings.noteBadgeMode, settings.solfegeSystem) {
        selectedSong?.let { MobileBridgeMappers.buildCachedStageBars(it, currentHandPlan, settings) }
    }

    val stageSnapshot = remember(selectedSong?.id, cachedStageBars, currentHandPlan, liveState, settings, manualActiveNotes) {
        MobileBridgeMappers.buildStageSnapshot(
            song = selectedSong,
            cachedBars = cachedStageBars,
            handPlan = currentHandPlan,
            live = liveState,
            settings = settings,
            manualActiveNotes = manualActiveNotes,
        )
    }

    val sheetScore = remember(selectedSong?.id, currentHandPlan, language) {
        selectedSong?.let { MobileBridgeMappers.buildSheetScore(it, currentHandPlan, language) }
    }

    val sheetOverlay = remember(liveState, settings, strings, isAppInBackground) {
        MobileBridgeMappers.buildSheetOverlayState(
            live = liveState,
            settings = settings,
            strings = strings,
            isBackgrounded = isAppInBackground,
        )
    }

    DisposableEffect(Unit) {
        onDispose {
            manualActiveNotes = emptySet()
        }
    }

    PianoVisTheme(darkTheme = isDark) {
        CompositionLocalProvider(
            LocalAppLanguage provides language,
            LocalAppStrings provides strings,
        ) {
            PianoVisRoot(
                state = uiState,
                callbacks = callbacks,
                foldState = foldState,
                stage3dSlot = { modifier ->
                    PianoStage3DView(
                        snapshot = stageSnapshot,
                        modifier = modifier,
                        isDarkTheme = isDark,
                        renderActive = screen == UiScreen.VISUALIZER,
                        cameraResetNonce = cameraResetNonce,
                        controller = stageController,
                        onFreePlayKeyDown = { midi, vel ->
                            manualActiveNotes = manualActiveNotes + midi
                            audioBridge.playNote(midi, vel)
                        },
                        onFreePlayKeyUp = { midi ->
                            manualActiveNotes = manualActiveNotes - midi
                            audioBridge.releaseNote(midi)
                        },
                        onCameraAdjustedChanged = { adjusted -> cameraAdjusted = adjusted },
                    )
                },
                sheetMusicSlot = { modifier ->
                    if (sheetScore != null) {
                        SheetMusicView(
                            score = sheetScore,
                            overlayState = sheetOverlay,
                            modifier = modifier,
                            isDark = isDark,
                            onSeekBeat = { beat -> store.seekToBeat(beat) },
                        )
                    }
                },
            )
        }
    }
}
