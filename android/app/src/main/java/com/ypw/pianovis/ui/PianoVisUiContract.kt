package com.ypw.pianovis.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Modifier
import com.ypw.pianovis.app.AppLanguage

enum class UiScreen {
    HOME,
    FAVORITES,
    COMPOSER_SONGS,
    VISUALIZER,
}

enum class UiVisualizerMode {
    WATERFALL,
    SHEET,
}

/** Exact iOS/Web order: Left / Both / Right. */
enum class UiHandPracticeMode {
    LEFT,
    BOTH,
    RIGHT,
}

enum class UiNoteBadgeMode {
    FINGER,
    SOLFEGE,
    NOTE,
    JIANPU,
    NONE,
}

enum class UiKeyLabelMode {
    NONE,
    NOTE,
    SOLFEGE,
}

enum class UiCameraPreset {
    CLASSIC,
    PERFORMER,
    CINEMATIC,
}

enum class UiSolfegeSystem {
    FIXED,
    MOVABLE,
}

enum class UiVocalSolfegeMode {
    OFF,
    FIXED,
    MOVABLE,
}

enum class UiSettingsPreset {
    CONCERT,
    PRACTICE,
    SIGHT_READ,
}

enum class UiPlayOrderMode {
    LIST_LOOP,
    SINGLE_LOOP,
    SHUFFLE,
}

enum class UiSongCategory(val key: String) {
    BEGINNER("beginner"),
    ETUDE("etude"),
    CLASSICAL("classical"),
    MODERN("modern"),
    OST("ost"),
    POP("pop"),
}

enum class UiCatalogSortMode(val key: String) {
    POPULAR("popular"),
    DIFFICULTY_ASC("difficulty-asc"),
    DIFFICULTY_DESC("difficulty-desc"),
    DURATION_ASC("duration-asc"),
    DURATION_DESC("duration-desc"),
    BPM_DESC("bpm-desc"),
    TITLE("title"),
}

enum class UiCatalogGroupMode(val key: String) {
    NONE("none"),
    CATEGORY("category"),
    DIFFICULTY("difficulty"),
    ARTIST("artist"),
    KEY("key"),
}

enum class UiKeySignatureFilter(val key: String) {
    ALL("all"),
    NATURAL("natural"),
    SHARP("sharp"),
    FLAT("flat"),
}

enum class UiLibraryImportMode {
    AUTO,
    MERGE,
    REPLACE,
}

enum class UiAudioEngineMode {
    SALAMANDER,
    SYNTH,
}

enum class UiPracticeLoopState {
    OFF,
    START,
    ACTIVE,
}

@Immutable
data class UiPreviewNote(
    val xNorm: Float,
    val widthNorm: Float,
    val midi: Int,
    val isRightHand: Boolean,
    val isLead: Boolean = false,
    val velocityLevel: Int = 2,
)

@Immutable
data class UiPreviewChord(
    val xNorm: Float,
    val label: String,
)

@Immutable
data class UiSongPreview(
    val minMidi: Int = 48,
    val maxMidi: Int = 84,
    val beatsPerMeasure: Float = 4f,
    val pickupBeats: Float = 0f,
    val startBeat: Float = 0f,
    val endBeat: Float = 64f,
    val startSec: Float = 0f,
    val endSec: Float = 30f,
    val totalSec: Float = 60f,
    val notes: List<UiPreviewNote> = emptyList(),
    val chords: List<UiPreviewChord> = emptyList(),
)

@Immutable
data class UiSongSummary(
    val id: String,
    val title: String,
    val subtitle: String = "",
    val composer: String = "",
    val composerKey: String = composer.lowercase(),
    val category: UiSongCategory = UiSongCategory.CLASSICAL,
    val difficulty: Int = 1,
    val keySignatureLabel: String = "C",
    val timeSignatureNumerator: Int = 4,
    val timeSignatureDenominator: Int = 4,
    val bpm: Double = 120.0,
    val durationSec: Double = 0.0,
    val totalBeats: Double = 0.0,
    val pickupBeats: Double = 0.0,
    val accentColorHex: String = "#D4AF5A",
    val playCount: Int = 0,
    val isFavorite: Boolean = false,
    val isImported: Boolean = false,
    val year: String? = null,
    val eraOrStyle: String? = null,
    val catalogOpus: String = "",
    val tempoMarking: String = "",
    val aliases: List<String> = emptyList(),
    val originalTitle: String = "",
    val originalLang: String = "",
    val officialZh: String = "",
    val officialEn: String = "",
    val techniqueFocus: List<String> = emptyList(),
    val detailedIntro: String = "",
    val practiceTips: List<String> = emptyList(),
    val measureCount: Int = 0,
    val noteCount: Int = 0,
    val pitchRangeLabel: String = "—",
    val preview: UiSongPreview? = null,
)

@Immutable
data class UiCatalogSection(
    val id: String,
    val title: String,
    val subtitle: String? = null,
    val entries: List<UiSongSummary>,
)

@Immutable
data class UiComposerFacet(
    val key: String,
    val displayName: String,
    val count: Int,
)

@Immutable
data class UiPlaylistState(
    val sourceLabel: String = "",
    val mode: UiPlayOrderMode = UiPlayOrderMode.LIST_LOOP,
    val currentIndex: Int = -1,
    val orderedEntries: List<UiSongSummary> = emptyList(),
    val nextEntryIndex: Int? = null,
    val canReorderOrRemove: Boolean = false,
) {
    val totalCount: Int get() = orderedEntries.size
    val displayPosition: Int get() = if (totalCount > 0 && currentIndex in orderedEntries.indices) currentIndex + 1 else 0
    val currentEntry: UiSongSummary? get() = orderedEntries.getOrNull(currentIndex)
    val nextEntry: UiSongSummary? get() = nextEntryIndex?.let { orderedEntries.getOrNull(it) }
    val canStep: Boolean get() = totalCount > 1
}

@Immutable
data class UiSolfegeNote(
    val id: String,
    val startBeat: Double,
    val durationBeats: Double,
    val label: String,
    val isLeftHand: Boolean = false,
)

@Immutable
data class UiSolfegePhrase(
    val startIndex: Int,
    val endIndex: Int,
    val notes: List<UiSolfegeNote>,
)

@Immutable
data class UiLibrarySourceRecord(
    val name: String,
    val songCount: Int,
    val license: String = "",
    val author: String = "",
    val snapshotDate: String = "",
)

@Immutable
data class UiLibraryPackInfo(
    val id: String,
    val name: String,
    val songCount: Int,
)

@Immutable
data class UiLibraryInfo(
    val name: String,
    val version: String = "",
    val isExternal: Boolean = false,
    val schemaVersion: Int = 2,
    val builtAt: String = "",
    val fileSizeBytes: Long = 0L,
    val songCount: Int = 0,
    val categoryCounts: Map<UiSongCategory, Int> = emptyMap(),
    val packs: List<UiLibraryPackInfo> = emptyList(),
    val sources: List<UiLibrarySourceRecord> = emptyList(),
)

@Immutable
data class UiVisualizerSettings(
    val mode: UiVisualizerMode = UiVisualizerMode.WATERFALL,
    val handMode: UiHandPracticeMode = UiHandPracticeMode.BOTH,
    val noteBadgeMode: UiNoteBadgeMode = UiNoteBadgeMode.FINGER,
    val keyLabelMode: UiKeyLabelMode = UiKeyLabelMode.NOTE,
    val cameraPreset: UiCameraPreset = UiCameraPreset.CLASSIC,
    val showHands: Boolean = true,
    val showDynamics: Boolean = true,
    val showPedal: Boolean = true,
    val showLyricsBar: Boolean = true,
    val metronomeEnabled: Boolean = false,
    val solfegeSystem: UiSolfegeSystem = UiSolfegeSystem.MOVABLE,
    val vocalSolfegeMode: UiVocalSolfegeMode = UiVocalSolfegeMode.OFF,
    val vocalVolume: Float = 0.72f,
    val volume: Float = 0.85f,
    val tempoScale: Float = 1.0f,
    val waterfallSpeed: Float = 1.0f,
    val audioEngineMode: UiAudioEngineMode = UiAudioEngineMode.SALAMANDER,
    val isDarkTheme: Boolean = true,
) {
    val activePreset: UiSettingsPreset?
        get() = when {
            !showHands && noteBadgeMode == UiNoteBadgeMode.NONE && keyLabelMode == UiKeyLabelMode.NONE && !showLyricsBar ->
                UiSettingsPreset.CONCERT
            showHands && noteBadgeMode == UiNoteBadgeMode.FINGER && showLyricsBar ->
                UiSettingsPreset.PRACTICE
            mode == UiVisualizerMode.SHEET && noteBadgeMode == UiNoteBadgeMode.SOLFEGE && keyLabelMode == UiKeyLabelMode.SOLFEGE ->
                UiSettingsPreset.SIGHT_READ
            else -> null
        }

    val canResetVisualDefaults: Boolean
        get() = mode != UiVisualizerMode.WATERFALL ||
            !showHands ||
            noteBadgeMode != UiNoteBadgeMode.FINGER ||
            keyLabelMode != UiKeyLabelMode.NOTE ||
            cameraPreset != UiCameraPreset.CLASSIC ||
            !showDynamics ||
            !showPedal ||
            !showLyricsBar ||
            kotlin.math.abs(waterfallSpeed - 1.0f) > 0.01f
}

@Immutable
data class UiPlaybackHudState(
    val isPlaying: Boolean = false,
    val isLoadingSamples: Boolean = false,
    val loadedSamples: Int = 0,
    val totalSamples: Int = 30,
    val currentBeat: Double = 0.0,
    val totalBeats: Double = 0.0,
    val currentSec: Double = 0.0,
    val totalSec: Double = 0.0,
    val currentMeasure: Int = 1,
    val currentBeatInMeasure: Int = 1,
    val beatsPerMeasure: Int = 4,
    val timeSignatureNumerator: Int = 4,
    val timeSignatureDenominator: Int = 4,
    val isPickup: Boolean = false,
    val effectiveBpm: Double = 120.0,
    val dynamicMarking: String = "mf",
    val pedalActive: Boolean = false,
    val manualPedalActive: Boolean = false,
    val leftVelocity: Float = 0f,
    val rightVelocity: Float = 0f,
    val hasHandShifts: Boolean = false,
    val cameraAdjusted: Boolean = false,
    val loopState: UiPracticeLoopState = UiPracticeLoopState.OFF,
    val loopStartBeat: Double? = null,
    val loopEndBeat: Double? = null,
    val fps: Int? = null,
    val showFpsBadge: Boolean = false,
    val waveformPeaks: List<Float> = emptyList(),
    val solfegePhrases: List<UiSolfegePhrase> = emptyList(),
    val activeSolfegeIndex: Int = -1,
    val anchorSolfegeIndex: Int = 0,
    val loadingSongId: String? = null,
) {
    val effectivePedalActive: Boolean get() = pedalActive || manualPedalActive
}

@Immutable
data class UiFilterState(
    val searchQuery: String = "",
    val selectedCategory: UiSongCategory? = null,
    val selectedComposerKey: String? = null,
    val selectedKeyFilter: UiKeySignatureFilter = UiKeySignatureFilter.ALL,
    val selectedGrade: Int? = null,
    val sortMode: UiCatalogSortMode = UiCatalogSortMode.POPULAR,
    val groupMode: UiCatalogGroupMode = UiCatalogGroupMode.CATEGORY,
    val isCrossCategoryFallback: Boolean = false,
    val crossCategoryMatchCount: Int = 0,
    val filtersExpanded: Boolean = false,
) {
    val hasActiveRefinements: Boolean
        get() = selectedCategory != null ||
            selectedComposerKey != null ||
            selectedKeyFilter != UiKeySignatureFilter.ALL ||
            selectedGrade != null ||
            searchQuery.isNotBlank()
}

@Immutable
data class UiModalState(
    val showSongInfo: Boolean = false,
    val showPlaylist: Boolean = false,
    val showSettings: Boolean = false,
    val showLibraryManager: Boolean = false,
    val showResetLibraryDialog: Boolean = false,
)

@Immutable
data class PianoVisUiState(
    val screen: UiScreen = UiScreen.HOME,
    val language: AppLanguage = AppLanguage.ENGLISH,
    val settings: UiVisualizerSettings = UiVisualizerSettings(),
    val filters: UiFilterState = UiFilterState(),
    val catalogSections: List<UiCatalogSection> = emptyList(),
    val categoryCounts: Map<UiSongCategory, Int> = emptyMap(),
    val totalCatalogCount: Int = 0,
    val composerFacets: List<UiComposerFacet> = emptyList(),
    val favoriteEntries: List<UiSongSummary> = emptyList(),
    val importedEntries: List<UiSongSummary> = emptyList(),
    val activeComposerName: String = "",
    val activeComposerEntries: List<UiSongSummary> = emptyList(),
    val currentSong: UiSongSummary? = null,
    val currentComposerSongCount: Int = 0,
    val playback: UiPlaybackHudState = UiPlaybackHudState(),
    val playlist: UiPlaylistState = UiPlaylistState(),
    val libraryInfo: UiLibraryInfo? = null,
    val modals: UiModalState = UiModalState(),
    val bannerMessage: String? = null,
    val errorMessage: String? = null,
    val isBusy: Boolean = false,
    val isCatalogLoaded: Boolean = true,
    val appVersionLabel: String = "",
)

@Immutable
data class PianoVisUiCallbacks(
    // Navigation
    val onNavigateHome: () -> Unit = {},
    val onOpenFavorites: () -> Unit = {},
    val onOpenComposerSongs: (composerName: String, composerKey: String) -> Unit = { _, _ -> },
    val onBack: () -> Unit = {},
    // Song Selection & Library
    val onSelectSong: (entry: UiSongSummary) -> Unit = {},
    val onSelectSongFromFavorites: (entry: UiSongSummary, filtered: List<UiSongSummary>) -> Unit = { _, _ -> },
    val onSelectSongFromComposer: (entry: UiSongSummary, composerName: String, entries: List<UiSongSummary>) -> Unit = { _, _, _ -> },
    val onSelectImportedSong: (entry: UiSongSummary) -> Unit = {},
    val onToggleFavorite: (songId: String) -> Unit = {},
    val onDeleteImportedSong: (songId: String) -> Unit = {},
    // Filters & Search
    val onSearchQueryChange: (String) -> Unit = {},
    val onSelectCategory: (UiSongCategory?) -> Unit = {},
    val onSelectComposerKey: (String?) -> Unit = {},
    val onSelectKeyFilter: (UiKeySignatureFilter) -> Unit = {},
    val onSelectGrade: (Int?) -> Unit = {},
    val onSelectSortMode: (UiCatalogSortMode) -> Unit = {},
    val onSelectGroupMode: (UiCatalogGroupMode) -> Unit = {},
    val onToggleFiltersExpanded: () -> Unit = {},
    val onClearFilters: () -> Unit = {},
    // Appearance & Language
    val onSelectLanguage: (AppLanguage) -> Unit = {},
    val onToggleTheme: () -> Unit = {},
    // Playback Controls
    val onTogglePlay: () -> Unit = {},
    val onRestart: () -> Unit = {},
    val onPrevTrack: () -> Unit = {},
    val onNextTrack: () -> Unit = {},
    val onSeekBeat: (Double) -> Unit = {},
    val onToggleLoop: () -> Unit = {},
    val onManualPedalChange: (Boolean) -> Unit = {},
    val onCyclePlayOrderMode: () -> Unit = {},
    val onSetPlayOrderMode: (UiPlayOrderMode) -> Unit = {},
    val onReshufflePlaylist: () -> Unit = {},
    val onJumpToPlaylistIndex: (Int) -> Unit = {},
    val onRemovePlaylistIndex: (Int) -> Unit = {},
    val onMovePlaylistItem: (fromIndex: Int, toIndex: Int) -> Unit = { _, _ -> },
    // Settings & Presets
    val onUpdateSettings: ((UiVisualizerSettings) -> UiVisualizerSettings) -> Unit = {},
    val onApplySettingsPreset: (UiSettingsPreset) -> Unit = {},
    val onResetVisualDefaults: () -> Unit = {},
    val onResetCamera: () -> Unit = {},
    // Modals & Drawers
    val onSetShowSongInfo: (Boolean) -> Unit = {},
    val onSetShowPlaylist: (Boolean) -> Unit = {},
    val onSetShowSettings: (Boolean) -> Unit = {},
    val onSetShowLibraryManager: (Boolean) -> Unit = {},
    val onSetShowResetLibraryDialog: (Boolean) -> Unit = {},
    // Library Management Actions
    val onImportLibraryFile: (UiLibraryImportMode) -> Unit = {},
    val onExportLibraryFile: () -> Unit = {},
    val onImportMidiFile: () -> Unit = {},
    val onResetToBuiltInLibrary: () -> Unit = {},
    // Banners
    val onDismissBanner: () -> Unit = {},
    val onDismissError: () -> Unit = {},
)

typealias Stage3DSlot = @Composable (Modifier) -> Unit
typealias SheetMusicSlot = @Composable (Modifier) -> Unit
