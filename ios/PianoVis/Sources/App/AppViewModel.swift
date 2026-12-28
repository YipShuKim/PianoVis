import SwiftUI
import Combine
import QuartzCore

enum HomeGroupBy: String, CaseIterable, Identifiable {
    case none
    case category
    case difficulty
    case key
    case artist

    var id: String { rawValue }

    func label(language: AppLanguage) -> String {
        language.text("ui.home.groupModes.\(rawValue)")
    }
}

enum HomeKeyFilter: String, CaseIterable, Identifiable {
    case all
    case natural
    case sharp
    case flat

    var id: String { rawValue }

    func label(language: AppLanguage) -> String {
        language.text("ui.home.keyFilters.\(rawValue)")
    }
}

enum HomeSortBy: String, CaseIterable, Identifiable {
    case popular
    case difficultyAsc
    case difficultyDesc
    case durationAsc
    case durationDesc
    case bpmDesc
    case title

    var id: String { rawValue }

    func label(language: AppLanguage) -> String {
        let key: String
        switch self {
        case .popular: key = "popular"
        case .difficultyAsc: key = "difficulty-asc"
        case .difficultyDesc: key = "difficulty-desc"
        case .durationAsc: key = "duration-asc"
        case .durationDesc: key = "duration-desc"
        case .bpmDesc: key = "bpm-desc"
        case .title: key = "title"
        }
        return language.text("ui.home.sortModes.\(key)")
    }
}

struct HomeSectionGroup: Identifiable {
    let id: String
    let title: String
    let subtitle: String?
    let entries: [SongCatalogEntry]
}

@MainActor
final class AppViewModel: ObservableObject {
    private static let settingsStorageKey = "pianovis.settings.v1"
    private static let langStorageKey = "pianovis.lang.v1"
    private static let langUpdatedAtStorageKey = "pianovis.lang.updatedAtMs.v1"
    private static let themeStorageKey = "pianovis.theme.v1"
    private static let playCountsStorageKey = "pianovis.playCounts.v1"
    private static let playSecondsStorageKey = "pianovis.playSeconds.v1"
    private static let playLastPlayedAtStorageKey = "pianovis.playLastPlayedAt.v1"
    private static let favoritesKey = "pianovis.favorites.v1"
    private let defaults: UserDefaults
    private var favoriteRecords: [String: CloudFavoriteRecord]
    @Published private(set) var favoriteSongIds: Set<String>

    @Published var settings: VisualizerSettings
    @Published var language: AppLanguage {
        didSet {
            guard oldValue != language else { return }
            defaults.set(language.rawValue, forKey: Self.langStorageKey)
            rebuildHomeArtists()
            refreshLocalizedMessages()
            syncNowPlaying()
        }
    }
    @Published var isDarkTheme: Bool
    @Published private(set) var playCounts: [String: Int]
    @Published private(set) var playSeconds: [String: Double]
    @Published private(set) var playLastPlayedAt: [String: TimeInterval]
    @Published var playOrderMode: PlayOrderMode
    @Published private(set) var playlistState: PlaylistState = .empty
    @Published private(set) var trackReplayNonce: Int = 0

    @Published private(set) var catalogEntries: [SongCatalogEntry] = []
    @Published private(set) var importedEntries: [SongCatalogEntry] = []
    @Published private(set) var libraryInfo: LibraryInfo?
    @Published private(set) var isCatalogLoaded = false
    @Published var showLibraryManager = false
    @Published private(set) var isImportingLibrary = false
    @Published private(set) var isExportingLibrary = false
    @Published var exportedLibraryItem: ExportedLibraryShareItem? = nil
    @Published private(set) var libraryImportStatusText: String? = nil
    @Published var libraryBannerMessage: String? = nil
    @Published private(set) var iCloudSyncState: ICloudSyncState = .unavailable
    @Published private(set) var isICloudAvailable: Bool = false
    @Published var iCloudLibrarySyncEnabled: Bool = true
    @Published private(set) var lastICloudSyncDate: Date? = nil
    @Published var iCloudManualFeedback: String? = nil
    @Published var iCloudManualFeedbackIsError: Bool = false
    let willSelectSong = PassthroughSubject<Void, Never>()
    @Published var selectedSong: SongDefinition?
    @Published var loadingSongId: String?
    @Published var loadError: String?
    @Published var pendingSeekBeat: Double?

    // Home filters
    @Published var selectedCategory: SongCategory? = nil {
        didSet {
            if oldValue != selectedCategory { rebuildHomeArtists(resetSelection: true) }
        }
    }
    @Published private(set) var homeArtistFacets: [CatalogOrdering.ComposerFacet] = []
    @Published var selectedArtistKey: String? {
        didSet {
            if oldValue != selectedArtistKey { rebuildFilteredCatalog() }
        }
    }
    private var selectedArtist: CatalogOrdering.ComposerFacet? {
        guard let selectedArtistKey else { return nil }
        return homeArtistFacets.first { $0.key == selectedArtistKey }
    }
    @Published var groupBy: HomeGroupBy = .none {
        didSet {
            if oldValue != groupBy { rebuildFilteredCatalog() }
        }
    }
    @Published var selectedDifficulty: Int? = nil {
        didSet {
            if oldValue != selectedDifficulty { rebuildFilteredCatalog() }
        }
    }
    @Published var keyFilter: HomeKeyFilter = .all {
        didSet {
            if oldValue != keyFilter { rebuildFilteredCatalog() }
        }
    }
    @Published var sortBy: HomeSortBy = .popular {
        didSet {
            if oldValue != sortBy { rebuildFilteredCatalog() }
        }
    }
    @Published var searchQuery: String = "" {
        didSet {
            if oldValue != searchQuery { rebuildFilteredCatalog() }
        }
    }

    @Published private(set) var filteredEntries: [SongCatalogEntry] = []
    @Published private(set) var groupedSections: [HomeSectionGroup] = []
    @Published private(set) var isCrossCategorySearchFallback: Bool = false

    private var searchHaystacks: [String: String] = [:]
    private var cachedCategoryCounts: [SongCategory: Int] = [:]
    private var isBatchUpdatingFilters: Bool = false

    let playbackEngine: PlaybackEngine

    private var didHandleLaunchArgs = false
    private var activeLibraryImportTask: Task<Void, Never>? = nil
    private var iCloudManualFeedbackMessage: LocalizedMessage?
    private var libraryBannerDescriptor: LocalizedMessage?
    private var loadErrorDescriptor: LocalizedMessage?
    private var libraryImportStatusKey: String?
    private var songLoadTask: Task<Void, Never>?
    private var autoPlayTask: Task<Void, Never>? = nil
    private var autoAdvanceTask: Task<Void, Never>? = nil
    private var isAppInBackground: Bool = false
    private var wasPlayingBeforeInterruption: Bool = false
    private var playProgressTracker: PlaybackProgressTracker? = nil

    var theme: PianoTheme {
        PianoTheme.forDarkMode(isDarkTheme)
    }

    init(playbackEngine: PlaybackEngine = PlaybackEngine(), defaults: UserDefaults = .standard) {
        self.playbackEngine = playbackEngine
        self.defaults = defaults
        var records = CloudFavoriteRecord.load(from: defaults)
        let storedIds = defaults.stringArray(forKey: Self.favoritesKey)
            ?? defaults.data(forKey: Self.favoritesKey).flatMap { try? JSONDecoder().decode([String].self, from: $0) }
            ?? []
        // 旧列表没有修改时间，不能覆盖其他设备上已有的取消记录。
        for id in storedIds where records[id] == nil {
            records[id] = CloudFavoriteRecord(isFavorite: true, updatedAtMs: 0)
        }
        self.favoriteRecords = records
        self.favoriteSongIds = Set(records.compactMap { $0.value.isFavorite ? $0.key : nil })

        if let data = defaults.data(forKey: Self.settingsStorageKey),
           let decoded = try? JSONDecoder().decode(VisualizerSettings.self, from: data) {
            self.settings = decoded
        } else {
            self.settings = VisualizerSettings.defaultSettings
        }

        let initialLanguage = AppLanguage.normalize(defaults.string(forKey: Self.langStorageKey))
            ?? AppLanguage.detect()
        self.language = initialLanguage
        defaults.set(initialLanguage.rawValue, forKey: Self.langStorageKey)

        if let storedTheme = defaults.string(forKey: Self.themeStorageKey) {
            self.isDarkTheme = (storedTheme != "light")
        } else {
            self.isDarkTheme = true
        }

        if let data = defaults.data(forKey: Self.playCountsStorageKey),
           let decoded = try? JSONDecoder().decode([String: Int].self, from: data) {
            self.playCounts = decoded
        } else {
            self.playCounts = [:]
        }

        if let data = defaults.data(forKey: Self.playSecondsStorageKey),
           let decoded = try? JSONDecoder().decode([String: Double].self, from: data) {
            self.playSeconds = decoded
        } else {
            self.playSeconds = [:]
        }

        if let data = defaults.data(forKey: Self.playLastPlayedAtStorageKey),
           let decoded = try? JSONDecoder().decode([String: TimeInterval].self, from: data) {
            self.playLastPlayedAt = decoded
        } else {
            self.playLastPlayedAt = [:]
        }

        self.playOrderMode = PlayOrderMode.load(from: defaults)
        self.iCloudLibrarySyncEnabled = ICloudSyncManager.shared.isSyncExternalLibraryEnabled
        if !records.isEmpty { persistFavorites() }
        configurePlaybackAndRemoteControls()
        loadCatalog()
        if defaults === UserDefaults.standard { startICloudSync() }
    }

    private func configurePlaybackAndRemoteControls() {
        playbackEngine.onStateChanged = { [weak self] in
            self?.syncNowPlaying()
        }
        playbackEngine.onPlaybackProgressTick = { [weak self] songId, isPlaying, currentTimeSec, totalTimeSec in
            guard let self, self.playProgressTracker?.songId == songId else { return }
            self.playProgressTracker?.tick(
                isPlaying: isPlaying,
                currentTimeSec: currentTimeSec,
                totalDurationSec: totalTimeSec,
                nowSec: CACurrentMediaTime()
            )
        }
        playbackEngine.onEnded = { [weak self] in
            self?.playProgressTracker?.finishCycle(nowSec: CACurrentMediaTime())
            self?.handlePlaybackEnded()
        }
        PianoAudioEngine.shared.onAudioInterruption = { [weak self] interrupted in
            Task { @MainActor [weak self] in
                self?.handleAudioInterruption(interrupted)
            }
        }
        NowPlayingManager.shared.configure(
            handlers: NowPlayingCommandHandlers(
                onPlay: { [weak self] in
                    self?.playCurrentTrack()
                },
                onPause: { [weak self] in
                    self?.pauseCurrentTrack()
                },
                onTogglePlayPause: { [weak self] in
                    self?.togglePlay()
                },
                onNextTrack: { [weak self] in
                    self?.playlistNext(manual: true, immediatePlay: true)
                },
                onPreviousTrack: { [weak self] in
                    self?.playlistPrev(immediatePlay: true)
                },
                onSeekToTime: { [weak self] seconds in
                    self?.seekCurrentTrack(toTimeSeconds: seconds)
                }
            )
        )
    }

    func handleScenePhaseChange(_ phase: ScenePhase) {
        switch phase {
        case .active:
            isAppInBackground = false
            playbackEngine.setBackgroundMode(false)
            if selectedSong != nil {
                if playbackEngine.snapshot.isPlaying {
                    PianoAudioEngine.shared.startIfNeeded()
                }
                syncNowPlaying()
            }
        case .inactive:
            // Keep playback alive when Control Center is pulled down from the top-right corner.
            break
        case .background:
            isAppInBackground = true
            if selectedSong != nil && (playbackEngine.snapshot.isPlaying || autoPlayTask != nil || autoAdvanceTask != nil) {
                playbackEngine.setBackgroundMode(true)
                syncNowPlaying()
            } else if selectedSong != nil {
                playbackEngine.setBackgroundMode(true)
                PianoAudioEngine.shared.pauseEngineForIdleBackground()
                syncNowPlaying()
            } else {
                NowPlayingManager.shared.clear()
                PianoAudioEngine.shared.suspendForBackground()
            }
        @unknown default:
            break
        }
    }

    func cancelPendingPlaybackTasks() {
        autoPlayTask?.cancel()
        autoPlayTask = nil
        autoAdvanceTask?.cancel()
        autoAdvanceTask = nil
    }

    func playCurrentTrack() {
        guard selectedSong != nil else { return }
        cancelPendingPlaybackTasks()
        wasPlayingBeforeInterruption = false
        PianoAudioEngine.shared.startIfNeeded()
        playbackEngine.setBackgroundMode(isAppInBackground)
        playbackEngine.play()
        syncNowPlaying()
    }

    func pauseCurrentTrack() {
        cancelPendingPlaybackTasks()
        wasPlayingBeforeInterruption = false
        playbackEngine.pause()
        if isAppInBackground {
            PianoAudioEngine.shared.pauseEngineForIdleBackground()
        }
        syncNowPlaying()
    }

    func togglePlay() {
        guard selectedSong != nil else { return }
        if playbackEngine.snapshot.isPlaying {
            pauseCurrentTrack()
        } else {
            playCurrentTrack()
        }
    }

    func togglePracticeLoop() {
        guard selectedSong != nil else { return }
        cancelPendingPlaybackTasks()
        playbackEngine.togglePracticeLoop()
    }

    func restartCurrentTrack() {
        guard selectedSong != nil else { return }
        cancelPendingPlaybackTasks()
        wasPlayingBeforeInterruption = false
        PianoAudioEngine.shared.startIfNeeded()
        playbackEngine.setBackgroundMode(isAppInBackground)
        playbackEngine.restart()
        syncNowPlaying()
    }

    func seekCurrentTrack(toBeat beat: Double) {
        guard selectedSong != nil else { return }
        cancelPendingPlaybackTasks()
        playbackEngine.seek(toBeat: beat)
        syncNowPlaying()
    }

    func seekCurrentTrack(toTimeSeconds seconds: Double) {
        guard selectedSong != nil else { return }
        cancelPendingPlaybackTasks()
        playbackEngine.seek(toTimeSeconds: seconds)
        syncNowPlaying()
    }

    func syncNowPlaying() {
        guard let song = selectedSong else {
            NowPlayingManager.shared.clear()
            return
        }
        NowPlayingManager.shared.update(
            song: song,
            snapshot: playbackEngine.snapshot,
            playlistState: playlistState,
            language: language
        )
    }

    private func handlePlaybackEnded() {
        cancelPendingPlaybackTasks()
        guard selectedSong != nil else { return }
        let shouldReplay = playlistState.mode == .singleLoop || !playlistState.canStep
        let delayNs: UInt64 = shouldReplay ? 650_000_000 : (isAppInBackground ? 250_000_000 : 800_000_000)
        autoAdvanceTask = Task { @MainActor [weak self] in
            do {
                try await Task.sleep(nanoseconds: delayNs)
            } catch {
                return
            }
            guard let self, !Task.isCancelled, self.selectedSong != nil else { return }
            if shouldReplay {
                self.playbackEngine.seek(toBeat: 0)
                PianoAudioEngine.shared.startIfNeeded()
                self.playbackEngine.setBackgroundMode(self.isAppInBackground)
                self.playbackEngine.play()
                self.syncNowPlaying()
            } else {
                self.playlistSongEnded()
            }
            self.autoAdvanceTask = nil
        }
    }

    private func handleAudioInterruption(_ interrupted: Bool) {
        if interrupted {
            if playbackEngine.snapshot.isPlaying || autoPlayTask != nil || autoAdvanceTask != nil {
                wasPlayingBeforeInterruption = true
            }
            cancelPendingPlaybackTasks()
            playbackEngine.pause()
            syncNowPlaying()
        } else if wasPlayingBeforeInterruption && selectedSong != nil {
            wasPlayingBeforeInterruption = false
            PianoAudioEngine.shared.startIfNeeded()
            playbackEngine.setBackgroundMode(isAppInBackground)
            playbackEngine.play()
            syncNowPlaying()
        }
    }

    private func startICloudSync() {
        let callbacks = ICloudSyncCallbacks(
            onStateChanged: { [weak self] state, available, date in
                Task { @MainActor [weak self] in
                    guard let self else { return }
                    self.iCloudSyncState = state
                    self.isICloudAvailable = available
                    if let date {
                        self.lastICloudSyncDate = date
                    }
                }
            },
            onExternalLibrarySynced: { [weak self] result in
                Task { @MainActor [weak self] in
                    guard let self else { return }
                    await self.reloadCatalogAfterLibraryChange()
                    let count = self.libraryInfo?.songCount ?? result.totalSongCount
                    self.showLibraryBanner(LocalizedMessage("state.cloud.pulled", ["count": String(count)],
                        localizedArguments: ["name": [.simplifiedChinese: result.packNameZh, .english: result.packNameEn]]))
                }
            },
            onBuiltInLibrarySynced: { [weak self] in
                Task { @MainActor [weak self] in
                    guard let self else { return }
                    await self.reloadCatalogAfterLibraryChange()
                    let count = self.libraryInfo?.songCount ?? self.catalogEntries.count
                    self.showLibraryBanner(LocalizedMessage("state.cloud.reset", ["count": String(count)]))
                }
            },
            onImportedMidiChanged: { [weak self] in
                Task { @MainActor [weak self] in
                    guard let self else { return }
                    self.importedEntries = ImportedSongStore.shared.loadEntries()
                }
            },
            onPreferencesMerged: { [weak self] snapshot in
                Task { @MainActor [weak self] in
                    guard let self else { return }
                    self.mergeFavorites(snapshot.favorites)
                    if let remoteSettings = snapshot.settings, remoteSettings != self.settings {
                        self.settings = remoteSettings
                        self.persistSettings(pushToCloud: false)
                    }
                    self.applyCloudLanguage(snapshot.language, updatedAtMs: snapshot.langUpdatedAtMs)
                    if let remoteDark = snapshot.isDarkTheme, remoteDark != self.isDarkTheme {
                        self.isDarkTheme = remoteDark
                        self.defaults.set(remoteDark ? "dark" : "light", forKey: Self.themeStorageKey)
                    }
                    if snapshot.playCounts != self.playCounts {
                        self.playCounts = snapshot.playCounts
                        if let encoded = try? JSONEncoder().encode(self.playCounts) {
                            self.defaults.set(encoded, forKey: Self.playCountsStorageKey)
                        }
                    }
                }
            },
            onManualSyncCompleted: { [weak self] message, isError in
                Task { @MainActor [weak self] in
                    guard let self else { return }
                    self.iCloudManualFeedbackMessage = message
                    self.iCloudManualFeedback = message.text(language: self.language)
                    self.iCloudManualFeedbackIsError = isError
                }
            },
            onDemoLog: { _ in }
        )
        ICloudSyncManager.shared.start(callbacks: callbacks)
    }

    func setICloudLibrarySyncEnabled(_ enabled: Bool) {
        iCloudLibrarySyncEnabled = enabled
        ICloudSyncManager.shared.isSyncExternalLibraryEnabled = enabled
        if enabled, let info = libraryInfo, info.isExternalLibrary {
            ICloudSyncManager.shared.pushExternalLibraryState(
                activeDBURL: SongDatabase.externalLibraryDatabaseURL(),
                info: info,
                sourceURL: info.packs.first?.sourceURL
            )
        }
    }

    func triggerICloudSyncNow() {
        iCloudManualFeedbackMessage = nil
        iCloudManualFeedback = nil
        iCloudManualFeedbackIsError = false
        iCloudSyncState = .syncing(
            progress: nil,
            message: LocalizedMessage("state.cloud.checking")
        )
        ICloudSyncManager.shared.triggerManualSync()
    }

    func exportCurrentLibrary() {
        guard !isExportingLibrary && !isImportingLibrary else { return }
        if let existing = exportedLibraryItem {
            LibraryManager.shared.cleanupExportedSQLiteCopy(at: existing.url)
            exportedLibraryItem = nil
        }
        isExportingLibrary = true
        loadError = nil
        Task {
            do {
                let url = try await Task.detached(priority: .userInitiated) {
                    try LibraryManager.shared.prepareExportableSQLiteCopy()
                }.value
                isExportingLibrary = false
                exportedLibraryItem = ExportedLibraryShareItem(url: url)
                HapticsManager.light()
            } catch {
                isExportingLibrary = false
                reportError(LocalizedMessage("state.error.exportLibrary"))
            }
        }
    }

    func finishLibraryExport() {
        if let item = exportedLibraryItem {
            LibraryManager.shared.cleanupExportedSQLiteCopy(at: item.url)
            exportedLibraryItem = nil
        }
    }

    func loadCatalog() {
        guard !isCatalogLoaded else { return }
        catalogEntries = CatalogStore.shared.entries
        libraryInfo = CatalogStore.shared.libraryInfo
        importedEntries = ImportedSongStore.shared.loadEntries()
        isCatalogLoaded = true
        rebuildCatalogCaches()
    }

    func reloadCatalogAfterLibraryChange() async {
        await ScoreLoader.shared.clearCache()
        CatalogStore.shared.reload()
        catalogEntries = CatalogStore.shared.entries
        libraryInfo = CatalogStore.shared.libraryInfo
        rebuildCatalogCaches()

        if let category = selectedCategory, categoryCount(category) == 0 {
            selectedCategory = nil
        }
        if let activeSong = selectedSong,
           !ImportedSongStore.isImportedSongId(activeSong.id),
           !catalogEntries.contains(where: { $0.id == activeSong.id }) {
            closeVisualizer()
        }
    }

    private func rebuildCatalogCaches() {
        searchHaystacks = CatalogOrdering.buildSearchHaystacks(for: catalogEntries)
        var counts: [SongCategory: Int] = [:]
        for entry in catalogEntries {
            counts[entry.category, default: 0] += 1
        }
        cachedCategoryCounts = counts
        rebuildHomeArtists()
    }

    // 作者列表只随分类、曲库和语言更新，输入搜索词时沿用已分好的曲目。
    private func rebuildHomeArtists(resetSelection: Bool = false) {
        if let category = selectedCategory, category != .beginner {
            homeArtistFacets = CatalogOrdering.composerFacets(
                for: catalogEntries, language: language, homeCategory: category
            )
        } else {
            homeArtistFacets = []
        }
        if selectedArtistKey != nil && (resetSelection || selectedArtist == nil) {
            selectedArtistKey = nil
        } else {
            rebuildFilteredCatalog()
        }
    }

    private func rebuildFilteredCatalog() {
        guard !isBatchUpdatingFilters else { return }
        let result = CatalogOrdering.filterAndSortEntries(
            entries: catalogEntries,
            category: selectedCategory,
            difficulty: selectedDifficulty,
            keyFilter: keyFilter,
            searchQuery: searchQuery,
            sortBy: sortBy,
            playCounts: playCounts,
            playSeconds: playSeconds,
            lastPlayedAt: playLastPlayedAt,
            language: language,
            searchHaystacks: searchHaystacks,
            artistSongIDs: selectedArtist?.songIDs
        )
        filteredEntries = result.entries
        isCrossCategorySearchFallback = result.isCrossCategoryFallback
        groupedSections = CatalogOrdering.groupSections(
            result.entries,
            groupBy: groupBy,
            language: language
        )
    }

    func importLibraryFile(from url: URL, mode: LibraryImportMode = .auto) {
        guard !isImportingLibrary else { return }
        activeLibraryImportTask = Task {
            await performImportLibraryFile(from: url, mode: mode)
        }
    }

    func resetToBuiltInLibrary() {
        guard !isImportingLibrary else { return }
        activeLibraryImportTask = Task {
            await performResetToBuiltInLibrary()
        }
    }

    func handleIncomingURL(_ url: URL) {
        let ext = url.pathExtension.lowercased()
        if LibraryManager.supportedLibraryExtensions.contains(ext) {
            showLibraryManager = true
            importLibraryFile(from: url, mode: .auto)
        } else if ext == "mid" || ext == "midi" {
            importMidiFile(from: url)
        }
    }

    private func performImportLibraryFile(from url: URL, mode: LibraryImportMode) async {
        isImportingLibrary = true
        setLibraryImportStatus("state.library.importing")
        loadError = nil
        libraryBannerMessage = nil
        defer {
            isImportingLibrary = false
            libraryImportStatusText = nil
            activeLibraryImportTask = nil
        }

        let shouldStop = url.startAccessingSecurityScopedResource()
        defer {
            if shouldStop {
                url.stopAccessingSecurityScopedResource()
            }
        }

        do {
            let result = try await Task.detached(priority: .userInitiated) {
                let fm = FileManager.default
                let ext = url.pathExtension.lowercased()
                let stageExt = ext.isEmpty ? "pianodb" : ext
                let stagedURL = fm.temporaryDirectory
                    .appendingPathComponent("pianovis-open-\(UUID().uuidString).\(stageExt)")
                defer { try? fm.removeItem(at: stagedURL) }

                var coordError: NSError?
                var copyError: Error?
                let coordinator = NSFileCoordinator(filePresenter: nil)
                coordinator.coordinate(readingItemAt: url, options: [], error: &coordError) { coordinatedURL in
                    do {
                        try? fm.removeItem(at: stagedURL)
                        try fm.copyItem(at: coordinatedURL, to: stagedURL)
                    } catch {
                        copyError = error
                    }
                }
                if let coordError {
                    throw coordError
                }
                if let copyError {
                    throw copyError
                }

                return try LibraryManager.shared.importLocalFile(from: stagedURL, mode: mode)
            }.value
            await reloadCatalogAfterLibraryChange()
            showLibraryBanner(formatImportSuccessMessage(result))
            if let info = libraryInfo, info.isExternalLibrary {
                ICloudSyncManager.shared.pushExternalLibraryState(
                    activeDBURL: SongDatabase.externalLibraryDatabaseURL(),
                    info: info,
                    sourceURL: info.packs.first?.sourceURL
                )
            }
            HapticsManager.light()
            #if DEBUG
            printDemoLibraryLog(
                action: "importFile",
                status: "ok",
                added: result.addedCount,
                updated: result.updatedCount,
                skippedDuplicates: result.skippedDuplicateCount,
                total: result.totalSongCount,
                edition: libraryInfo?.edition ?? "unknown"
            )
            #endif
        } catch {
            reportError(formatLibraryError(error))
            #if DEBUG
            printDemoLibraryLog(
                action: "importFile",
                status: "error",
                added: 0,
                updated: 0,
                skippedDuplicates: 0,
                total: catalogEntries.count,
                edition: libraryInfo?.edition ?? "unknown",
                errorMessage: error.localizedDescription
            )
            #endif
        }
    }

    private func performResetToBuiltInLibrary() async {
        isImportingLibrary = true
        setLibraryImportStatus("state.library.restoring")
        loadError = nil
        libraryBannerMessage = nil
        defer {
            isImportingLibrary = false
            libraryImportStatusText = nil
            activeLibraryImportTask = nil
        }

        do {
            try await Task.detached(priority: .userInitiated) {
                try LibraryManager.shared.resetToBuiltInLibrary()
            }.value
            await reloadCatalogAfterLibraryChange()
            let count = libraryInfo?.songCount ?? catalogEntries.count
            showLibraryBanner(LocalizedMessage("state.library.restored", ["count": String(count)]))
            if let info = libraryInfo {
                ICloudSyncManager.shared.pushBuiltInResetState(info: info)
            }
            HapticsManager.light()
            #if DEBUG
            printDemoLibraryLog(
                action: "reset",
                status: "ok",
                added: 0,
                updated: 0,
                skippedDuplicates: 0,
                total: count,
                edition: libraryInfo?.edition ?? "unknown"
            )
            #endif
        } catch {
            reportError(LocalizedMessage("state.error.resetLibrary"))
            #if DEBUG
            printDemoLibraryLog(
                action: "reset",
                status: "error",
                added: 0,
                updated: 0,
                skippedDuplicates: 0,
                total: catalogEntries.count,
                edition: libraryInfo?.edition ?? "unknown",
                errorMessage: error.localizedDescription
            )
            #endif
        }
    }

    private func formatLibraryError(_ error: Error) -> LocalizedMessage {
        let key: String
        if let libraryError = error as? LibraryManagerError {
            switch libraryError {
            case .invalidFile: key = "state.error.invalidLibrary"
            case .unsupportedSchema: key = "state.error.unsupportedLibrary"
            case .sqliteFailed: key = "state.error.readLibrary"
            case .baseDatabaseMissing: key = "state.error.missingLibrary"
            }
        } else {
            key = "state.error.importLibrary"
        }
        return LocalizedMessage(key)
    }

    private func formatImportSuccessMessage(_ result: LibraryImportResult) -> LocalizedMessage {
        let key = result.appliedMode == .merge ? "state.library.merged" : "state.library.loaded"
        return LocalizedMessage(key, ["count": String(result.totalSongCount),
                                      "added": String(result.addedCount), "updated": String(result.updatedCount),
                                      "skipped": String(result.skippedDuplicateCount)],
                                localizedArguments: ["name": [.simplifiedChinese: result.packNameZh, .english: result.packNameEn]])
    }

    func reportError(_ message: LocalizedMessage) {
        loadErrorDescriptor = message
        loadError = message.text(language: language)
    }

    private func showLibraryBanner(_ message: LocalizedMessage) {
        libraryBannerDescriptor = message
        libraryBannerMessage = message.text(language: language)
    }

    private func setLibraryImportStatus(_ key: String) {
        libraryImportStatusKey = key
        libraryImportStatusText = language.text(key)
    }

    private func refreshLocalizedMessages() {
        if loadError != nil, let message = loadErrorDescriptor { loadError = message.text(language: language) }
        if libraryBannerMessage != nil, let message = libraryBannerDescriptor {
            libraryBannerMessage = message.text(language: language)
        }
        if libraryImportStatusText != nil, let key = libraryImportStatusKey { libraryImportStatusText = language.text(key) }
        if iCloudManualFeedback != nil, let message = iCloudManualFeedbackMessage {
            iCloudManualFeedback = message.text(language: language)
        }
    }

    #if DEBUG
    private func printDemoLibraryLog(
        action: String,
        status: String,
        added: Int,
        updated: Int,
        skippedDuplicates: Int,
        total: Int,
        edition: String,
        errorMessage: String? = nil
    ) {
        var line = "[LIBRARY_DEMO] action=\(action) status=\(status) added=\(added) updated=\(updated) skippedDuplicates=\(skippedDuplicates) total=\(total) edition=\(edition)"
        if let errorMessage, !errorMessage.isEmpty {
            let safeError = errorMessage.replacingOccurrences(of: "\n", with: " ")
            line += " error=\"\(safeError)\""
        }
        print(line)
        fflush(stdout)
    }
    #endif

    func importMidiFile(from url: URL) {
        let shouldStop = url.startAccessingSecurityScopedResource()
        defer {
            if shouldStop {
                url.stopAccessingSecurityScopedResource()
            }
        }
        do {
            let data = try Data(contentsOf: url)
            let fileName = url.lastPathComponent
            let parsed = try MidiFileParser.parse(data: data, fileName: fileName)
            try ImportedSongStore.shared.save(parsed)
            importedEntries = ImportedSongStore.shared.loadEntries()
            ICloudSyncManager.shared.pushImportedMidi(id: parsed.entry.id)
            loadError = nil
            HapticsManager.light()
            selectSong(parsed.entry, isImportedList: true)
        } catch {
            reportError(LocalizedMessage("state.error.importMidi"))
        }
    }

    func deleteImportedSong(id: String) {
        ImportedSongStore.shared.delete(id: id)
        importedEntries = ImportedSongStore.shared.loadEntries()
        ICloudSyncManager.shared.pushDeletedMidi(id: id)
        HapticsManager.selection()
    }

    func updateSettings(_ transform: (inout VisualizerSettings) -> Void) {
        var next = settings
        transform(&next)
        guard next != settings else { return }
        settings = next
        playbackEngine.applySettings(next)
        PianoAudioEngine.shared.setVolume(next.volume)
        PianoAudioEngine.shared.setVocalSolfege(mode: next.vocalSolfegeMode, volume: next.vocalSolfegeVolume)
        persistSettings()
        if selectedSong != nil {
            syncNowPlaying()
        }
    }

    func applyCloudLanguage(_ remoteLanguage: AppLanguage?, updatedAtMs: Int64) {
        let currentTimestamp = (defaults.object(forKey: Self.langUpdatedAtStorageKey) as? NSNumber)?.int64Value ?? 0
        guard let remoteLanguage, updatedAtMs >= currentTimestamp else { return }
        language = remoteLanguage
        defaults.set(remoteLanguage.rawValue, forKey: Self.langStorageKey)
        defaults.set(updatedAtMs, forKey: Self.langUpdatedAtStorageKey)
    }

    func setLanguage(_ nextLanguage: AppLanguage) {
        guard nextLanguage != language else { return }
        HapticsManager.selection()
        language = nextLanguage
        if defaults === UserDefaults.standard {
            ICloudSyncManager.shared.pushLanguage(language)
        }
    }

    func toggleTheme() {
        HapticsManager.selection()
        isDarkTheme.toggle()
        defaults.set(isDarkTheme ? "dark" : "light", forKey: Self.themeStorageKey)
        ICloudSyncManager.shared.pushTheme(isDarkTheme: isDarkTheme)
    }

    func playCount(for songId: String) -> Int {
        playCounts[songId] ?? 0
    }

    func isFavorite(_ songId: String) -> Bool {
        favoriteSongIds.contains(songId)
    }

    func toggleFavorite(_ songId: String) {
        let now = Int64(Date().timeIntervalSince1970 * 1000)
        let previous = favoriteRecords[songId]?.updatedAtMs ?? 0
        let timestamp = max(now, previous == .max ? previous : previous + 1)
        favoriteRecords[songId] = CloudFavoriteRecord(isFavorite: !isFavorite(songId), updatedAtMs: timestamp)
        favoriteSongIds.formSymmetricDifference([songId])
        HapticsManager.light()
        persistFavorites()
        if defaults === UserDefaults.standard { ICloudSyncManager.shared.pushFavorites(favoriteRecords) }
    }

    func mergeFavorites(_ remote: [String: CloudFavoriteRecord]) {
        // 收到回调前用户可能又点了爱心，按当前记录重新比较。
        let merged = CloudFavoriteRecord.merge(favoriteRecords, remote)
        guard merged != favoriteRecords else { return }
        favoriteRecords = merged
        favoriteSongIds = Set(merged.compactMap { $0.value.isFavorite ? $0.key : nil })
        persistFavorites()
    }

    private func persistFavorites() {
        guard let data = try? JSONEncoder().encode(favoriteRecords) else { return }
        defaults.set(data, forKey: CloudFavoriteRecord.storageKey)
        defaults.set(favoriteSongIds.sorted(), forKey: Self.favoritesKey)
    }

    var favoriteEntries: [SongCatalogEntry] {
        guard !favoriteSongIds.isEmpty else { return [] }
        var remaining = favoriteSongIds
        let favorites = (catalogEntries + importedEntries).filter { remaining.remove($0.id) != nil }
        return sortedSongs(favorites)
    }

    var favoriteCount: Int { favoriteEntries.count }

    func songs(byComposerOf song: SongCatalogEntry) -> [SongCatalogEntry] {
        let entries = CatalogOrdering.songs(byComposerOf: song, in: catalogEntries + importedEntries)
        return sortedSongs(entries)
    }

    private func sortedSongs(_ entries: [SongCatalogEntry]) -> [SongCatalogEntry] {
        CatalogOrdering.sortEntries(entries, sortBy: sortBy, playCounts: playCounts, playSeconds: playSeconds,
                                    lastPlayedAt: playLastPlayedAt, language: language)
    }

    func resetFilters() {
        HapticsManager.selection()
        isBatchUpdatingFilters = true
        selectedCategory = nil
        groupBy = .none
        selectedDifficulty = nil
        keyFilter = .all
        sortBy = .popular
        searchQuery = ""
        isBatchUpdatingFilters = false
        rebuildFilteredCatalog()
    }

    var hasActiveFilters: Bool {
        selectedCategory != nil ||
        groupBy != .none ||
        sortBy != .popular ||
        selectedDifficulty != nil ||
        keyFilter != .all ||
        !searchQuery.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    func categoryCount(_ category: SongCategory?) -> Int {
        guard let category else { return catalogEntries.count }
        return cachedCategoryCounts[category] ?? 0
    }

    var orderedHomeEntries: [SongCatalogEntry] {
        groupedSections.flatMap { $0.entries }
    }

    private func currentHomePlaylistSource(isImportedList: Bool) -> PlaylistSourceInfo {
        if isImportedList {
            return .importedMidi
        }
        let artist = isCrossCategorySearchFallback ? nil : selectedArtist
        return PlaylistSourceInfo(
            category: isCrossCategorySearchFallback ? nil : selectedCategory,
            difficulty: isCrossCategorySearchFallback ? nil : selectedDifficulty,
            keyFilter: isCrossCategorySearchFallback ? .all : keyFilter,
            sortBy: sortBy,
            groupBy: groupBy,
            searchQuery: searchQuery,
            isImportedList: false,
            composerFilter: artist?.nameZh,
            composerFilterEn: artist?.nameEn,
            composerNames: artist?.names ?? [:]
        )
    }

    func selectSong(_ entry: SongCatalogEntry, seekBeat: Double? = nil, isImportedList: Bool = false) {
        guard loadingSongId == nil else { return }
        let baseList = isImportedList ? importedEntries : orderedHomeEntries
        let source = currentHomePlaylistSource(isImportedList: isImportedList)
        selectSong(entry, from: baseList, source: source, seekBeat: seekBeat)
    }

    func selectSongFromFavorites(_ entry: SongCatalogEntry, filteredEntries: [SongCatalogEntry],
                                 composerFilter: String? = nil, searchQuery: String = "") {
        guard loadingSongId == nil else { return }
        let songs = composerFilter == nil ? [] : songs(byComposerOf: entry)
        let source = collectionSource(songs, composer: composerFilter, favorites: true, query: searchQuery)
        selectSong(entry, from: filteredEntries, source: source)
    }

    func selectSongFromComposer(_ entry: SongCatalogEntry, composerName: String, entries: [SongCatalogEntry]) {
        guard selectedSong?.id != entry.id else { return }
        let source = collectionSource(entries, composer: composerName, favorites: false, query: "")
        selectSong(entry, from: entries, source: source)
    }

    private func collectionSource(_ songs: [SongCatalogEntry], composer: String?, favorites: Bool,
                                  query: String) -> PlaylistSourceInfo {
        let names = Dictionary(uniqueKeysWithValues: AppLanguage.allCases.compactMap { language in
            CatalogOrdering.composerName(in: songs, language: language).map { (language.rawValue, $0) }
        })
        return PlaylistSourceInfo(
            category: nil, difficulty: nil, keyFilter: .all, sortBy: sortBy, groupBy: .none,
            searchQuery: query, isImportedList: false, isFavoritesList: favorites,
            composerFilter: names[AppLanguage.simplifiedChinese.rawValue] ?? composer,
            composerFilterEn: names[AppLanguage.english.rawValue] ?? composer,
            composerNames: names
        )
    }

    private func selectSong(_ entry: SongCatalogEntry, from entries: [SongCatalogEntry],
                            source: PlaylistSourceInfo, seekBeat: Double? = nil) {
        // Ending editing can commit a new search. Queue the results the user actually tapped.
        let queueEntries = entries.contains(where: { $0.id == entry.id }) ? entries : [entry]
        willSelectSong.send()
        let nextQueue = PlaylistQueueEngine.create(
            baseEntries: queueEntries,
            currentId: entry.id,
            mode: playOrderMode,
            source: source
        )
        loadSongIntoVisualizer(entry, seekBeat: seekBeat, nextPlaylistState: nextQueue)
    }

    private func loadSongIntoVisualizer(
        _ entry: SongCatalogEntry,
        seekBeat: Double? = nil,
        nextPlaylistState: PlaylistState? = nil,
        immediatePlay: Bool = false
    ) {
        cancelPendingPlaybackTasks()
        songLoadTask?.cancel()
        loadingSongId = entry.id
        loadError = nil
        pendingSeekBeat = seekBeat

        songLoadTask = Task { [weak self] in
            do {
                let prepared = try await ScoreLoader.shared.loadForPlayback(entry)
                guard let self, !Task.isCancelled else { return }
                let definition = prepared.song
                self.cancelPendingPlaybackTasks()
                self.wasPlayingBeforeInterruption = false
                self.playProgressTracker?.dispose(nowSec: CACurrentMediaTime())
                let songId = entry.id
                let estDurationSec = (definition.score.totalBeats / max(1.0, definition.meta.bpm)) * 60.0
                self.playProgressTracker = PlaybackProgressTracker(
                    songId: songId,
                    totalDurationSec: estDurationSec
                ) { [weak self] deltaSec, incrementCount in
                    self?.commitPlaybackProgress(
                        for: songId,
                        deltaSeconds: deltaSec,
                        incrementCount: incrementCount
                    )
                }

                self.playbackEngine.loadPreparedSong(prepared)
                self.playbackEngine.applySettings(self.settings)
                PianoAudioEngine.shared.setVolume(self.settings.volume)
                PianoAudioEngine.shared.setVocalSolfege(
                    mode: self.settings.vocalSolfegeMode,
                    volume: self.settings.vocalSolfegeVolume
                )

                if let nextPlaylistState {
                    self.playlistState = nextPlaylistState
                }
                self.selectedSong = definition
                self.loadingSongId = nil

                if let seekBeat {
                    self.playbackEngine.seek(toBeat: max(0, min(seekBeat, definition.score.totalBeats)))
                    self.playbackEngine.pause()
                } else if PianoAudioEngine.isUIAutomation {
                    self.playbackEngine.pause()
                } else if immediatePlay || self.isAppInBackground {
                    PianoAudioEngine.shared.startIfNeeded()
                    self.playbackEngine.setBackgroundMode(self.isAppInBackground)
                    self.playbackEngine.play()
                } else {
                    // The end pause precedes the switch. Each new song gets its own lead-in.
                    self.autoPlayTask = Task { @MainActor [weak self] in
                        do {
                            try await Task.sleep(nanoseconds: 500_000_000)
                        } catch {
                            return
                        }
                        guard let self,
                              !Task.isCancelled,
                              self.selectedSong?.id == definition.id,
                              !self.playbackEngine.snapshot.isPlaying else {
                            return
                        }
                        PianoAudioEngine.shared.startIfNeeded()
                        self.playbackEngine.setBackgroundMode(self.isAppInBackground)
                        self.playbackEngine.play()
                        self.syncNowPlaying()
                        self.autoPlayTask = nil
                    }
                }
                self.syncNowPlaying()
            } catch {
                guard let self, !Task.isCancelled else { return }
                self.loadingSongId = nil
                self.pendingSeekBeat = nil
                self.reportError(LocalizedMessage("state.error.loadScore", localizedArguments: [
                    "title": Dictionary(uniqueKeysWithValues: AppLanguage.allCases.map { ($0, entry.displayTitle(language: $0)) })
                ]))
            }
        }
    }

    func playlistPrev(immediatePlay: Bool = false) {
        willSelectSong.send()
        applyPlaylistStep(PlaylistQueueEngine.stepPrev(playlistState), immediatePlay: immediatePlay)
    }

    func playlistNext(manual: Bool = true, immediatePlay: Bool = false) {
        if manual { willSelectSong.send() }
        applyPlaylistStep(PlaylistQueueEngine.stepNext(playlistState, manual: manual), immediatePlay: immediatePlay)
    }

    func playlistSongEnded() {
        applyPlaylistStep(PlaylistQueueEngine.stepNext(playlistState, manual: false), immediatePlay: isAppInBackground)
    }

    func playlistJump(to index: Int) {
        willSelectSong.send()
        applyPlaylistStep(PlaylistQueueEngine.jump(in: playlistState, to: index), immediatePlay: false)
    }

    func cyclePlayOrderMode() {
        setPlayOrderMode(playOrderMode.next)
    }

    func setPlayOrderMode(_ mode: PlayOrderMode) {
        playOrderMode = mode
        mode.save(to: defaults)
        if !playlistState.baseEntries.isEmpty {
            playlistState = PlaylistQueueEngine.setMode(playlistState, to: mode)
            if selectedSong != nil {
                syncNowPlaying()
            }
        }
    }

    func reshufflePlaylist() {
        guard !playlistState.baseEntries.isEmpty else { return }
        playOrderMode = .shuffle
        playOrderMode.save(to: defaults)
        playlistState = PlaylistQueueEngine.reshuffle(playlistState)
        if selectedSong != nil {
            syncNowPlaying()
        }
    }

    private func applyPlaylistStep(_ result: PlaylistStepResult, immediatePlay: Bool) {
        switch result.action {
        case .none:
            return
        case .replay:
            playlistState = result.nextState
            cancelPendingPlaybackTasks()
            wasPlayingBeforeInterruption = false
            playProgressTracker?.finishCycle(nowSec: CACurrentMediaTime())
            playbackEngine.seek(toBeat: 0)
            PianoAudioEngine.shared.startIfNeeded()
            playbackEngine.setBackgroundMode(isAppInBackground)
            playbackEngine.play()
            trackReplayNonce &+= 1
            syncNowPlaying()
        case .switchTrack:
            guard let target = result.targetEntry else { return }
            loadSongIntoVisualizer(
                target,
                seekBeat: nil,
                nextPlaylistState: result.nextState,
                immediatePlay: immediatePlay || isAppInBackground
            )
        }
    }

    func prepareForBack() {
        cancelPendingPlaybackTasks()
        wasPlayingBeforeInterruption = false
        playbackEngine.pause()
        syncNowPlaying()
    }

    func closeVisualizer() {
        songLoadTask?.cancel()
        songLoadTask = nil
        cancelPendingPlaybackTasks()
        wasPlayingBeforeInterruption = false
        playProgressTracker?.dispose(nowSec: CACurrentMediaTime())
        playProgressTracker = nil
        playbackEngine.stop()
        playbackEngine.setBackgroundMode(false)
        NowPlayingManager.shared.clear()
        selectedSong = nil
        pendingSeekBeat = nil
        loadingSongId = nil
    }

    func handleLaunchArguments() {
        guard !didHandleLaunchArgs else { return }
        didHandleLaunchArgs = true

        let args = ProcessInfo.processInfo.arguments
        var demoSongId: String?
        var demoMode: VisualMode?
        var demoSeekBeat: Double?
        var demoOrientation: OrientationMode?
        #if DEBUG
        var auditCatalog = false
        var auditOutPath: String?
        var demoBadgeMode: NoteBadgeMode?
        var demoWaterfallSpeed: Double?
        var demoOpenLibrary = false
        var demoImportLibraryFile: String?
        var demoResetLibrary = false
        var demoTriggerCloudSync = false
        var demoImportMidiFile: String?
        var demoExportLibrary = false
        #endif

        var idx = 0
        while idx < args.count {
            let arg = args[idx]
            #if DEBUG
            if arg == "-auditCatalog" {
                auditCatalog = true
                idx += 1
                continue
            }
            if arg == "-auditOut", idx + 1 < args.count {
                auditOutPath = args[idx + 1]
                idx += 2
                continue
            }
            if arg == "-demoBadge", idx + 1 < args.count {
                if let parsed = NoteBadgeMode(rawValue: args[idx + 1].trimmingCharacters(in: .whitespacesAndNewlines).lowercased()) {
                    demoBadgeMode = parsed
                }
                idx += 2
                continue
            }
            if arg == "-demoWaterfallSpeed", idx + 1 < args.count {
                demoWaterfallSpeed = Double(args[idx + 1])
                idx += 2
                continue
            }
            if arg == "-demoOpenLibrary" {
                demoOpenLibrary = true
                idx += 1
                continue
            }
            if arg == "-demoImportLibraryFile", idx + 1 < args.count {
                demoImportLibraryFile = args[idx + 1]
                idx += 2
                continue
            }
            if arg == "-demoResetLibrary" {
                demoResetLibrary = true
                idx += 1
                continue
            }
            if arg == "-demoTriggerCloudSync" {
                demoTriggerCloudSync = true
                idx += 1
                continue
            }
            if arg == "-demoImportMidiFile", idx + 1 < args.count {
                demoImportMidiFile = args[idx + 1]
                idx += 2
                continue
            }
            if arg == "-demoExportLibrary" {
                demoExportLibrary = true
                idx += 1
                continue
            }
            #endif
            if arg == "-demoSong", idx + 1 < args.count {
                demoSongId = args[idx + 1]
                idx += 2
                continue
            }
            if arg == "-demoMode", idx + 1 < args.count {
                let raw = args[idx + 1].lowercased()
                if raw == "waterfall" { demoMode = .waterfall }
                else if raw == "sheet" { demoMode = .sheet }
                idx += 2
                continue
            }
            if arg == "-demoSeekBeat", idx + 1 < args.count {
                demoSeekBeat = Double(args[idx + 1])
                idx += 2
                continue
            }
            if arg == "-demoOrientation", idx + 1 < args.count {
                let raw = args[idx + 1].trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
                if raw == "landscape" { demoOrientation = .landscape }
                else if raw == "portrait" { demoOrientation = .portrait }
                else if raw == "auto" { demoOrientation = .auto }
                idx += 2
                continue
            }
            idx += 1
        }

        #if DEBUG
        if auditCatalog {
            let entries = catalogEntries
            let outPath = auditOutPath
            Task.detached(priority: .userInitiated) {
                let start = CFAbsoluteTimeGetCurrent()
                var ok = 0
                var failed = 0
                var failures: [String] = []
                for (index, entry) in entries.enumerated() {
                    if index > 0 && index % 32 == 0 {
                        await ScoreLoader.shared.clearCache()
                    }
                    do {
                        let score = try await ScoreLoader.shared.loadScore(for: entry)
                        let def = SongDefinition(meta: entry, score: score)
                        _ = LeadMelodyExtractor.extract(from: def).count
                        _ = SheetMusicView.auditBuildLayout(for: def)
                        if entry.id == "twinkle-variations" || entry.id == "la-campanella" || index % 10 == 0 {
                            _ = HandPlanner.computePlannedHands(
                                songId: entry.id,
                                bpm: entry.bpm,
                                notes: score.notes,
                                pedalEvents: score.pedalEvents,
                                mode: .left
                            )
                            _ = HandPlanner.computePlannedHands(
                                songId: entry.id,
                                bpm: entry.bpm,
                                notes: score.notes,
                                pedalEvents: score.pedalEvents,
                                mode: .right
                            )
                        }
                        ok += 1
                    } catch {
                        failed += 1
                        failures.append("\(entry.id): \(error.localizedDescription)")
                    }
                }
                let elapsed = CFAbsoluteTimeGetCurrent() - start
                var lines: [String] = [
                    String(format: "[CATALOG_AUDIT] total=%d ok=%d failed=%d elapsed=%.2fs", entries.count, ok, failed, elapsed)
                ]
                lines.append(contentsOf: failures.prefix(40))
                let report = lines.joined(separator: "\n") + "\n"
                if let outPath {
                    try? report.write(toFile: outPath, atomically: true, encoding: .utf8)
                }
                print(report, terminator: "")
                fflush(stdout)
                exit(failed == 0 ? 0 : 1)
            }
            return
        }
        #endif

        if let demoOrientation {
            OrientationManager.shared.applyDemoOrientation(demoOrientation)
        }

        if let demoMode {
            updateSettings { $0.mode = demoMode }
        }

        #if DEBUG
        if let demoBadgeMode {
            updateSettings { $0.noteBadgeMode = demoBadgeMode }
        }
        if let demoWaterfallSpeed {
            updateSettings { $0.waterfallSpeed = max(0.4, min(3.0, demoWaterfallSpeed)) }
        }
        if demoOpenLibrary {
            showLibraryManager = true
        }
        if demoResetLibrary || demoImportLibraryFile != nil || demoImportMidiFile != nil || demoTriggerCloudSync || demoExportLibrary {
            let fileArg = demoImportLibraryFile
            let midiArg = demoImportMidiFile
            let shouldReset = demoResetLibrary
            let shouldSync = demoTriggerCloudSync
            let shouldExport = demoExportLibrary
            let targetSongId = demoSongId
            let targetSeekBeat = demoSeekBeat
            activeLibraryImportTask = Task {
                if shouldReset {
                    await performResetToBuiltInLibrary()
                }
                if let fileArg {
                    await performImportLibraryFile(from: URL(fileURLWithPath: fileArg), mode: .auto)
                }
                if let midiArg {
                    let midiURL = URL(fileURLWithPath: midiArg)
                    if let data = try? Data(contentsOf: midiURL),
                       let parsed = try? MidiFileParser.parse(data: data, fileName: midiURL.lastPathComponent),
                       (try? ImportedSongStore.shared.save(parsed)) != nil {
                        importedEntries = ImportedSongStore.shared.loadEntries()
                        ICloudSyncManager.shared.pushImportedMidi(id: parsed.entry.id)
                        print("[ICLOUD_DEMO] action=demoImportMidi status=ok id=\(parsed.entry.id) title=\(parsed.entry.titleEn)")
                        fflush(stdout)
                    }
                }
                if shouldSync {
                    triggerICloudSyncNow()
                }
                if shouldExport {
                    do {
                        let exportURL = try await Task.detached(priority: .userInitiated) {
                            try LibraryManager.shared.prepareExportableSQLiteCopy()
                        }.value
                        let size = (try? FileManager.default.attributesOfItem(atPath: exportURL.path)[.size] as? NSNumber)?.int64Value ?? 0
                        let info = try SongDatabase(databaseURL: exportURL).loadLibraryInfo()
                        let walExists = FileManager.default.fileExists(atPath: exportURL.path + "-wal")
                        let shmExists = FileManager.default.fileExists(atPath: exportURL.path + "-shm")
                        print("[LIBRARY_DEMO] action=export status=ok file=\(exportURL.lastPathComponent) songs=\(info.songCount) size=\(size) wal=\(walExists) shm=\(shmExists)")
                        fflush(stdout)
                        LibraryManager.shared.cleanupExportedSQLiteCopy(at: exportURL)
                    } catch {
                        print("[LIBRARY_DEMO] action=export status=error error=\"\(error.localizedDescription)\"")
                        fflush(stdout)
                    }
                }
                if let targetSongId {
                    openDemoSongIfFound(songId: targetSongId, seekBeat: targetSeekBeat)
                }
            }
            return
        }
        #endif

        if let demoSongId {
            openDemoSongIfFound(songId: demoSongId, seekBeat: demoSeekBeat)
        }
    }

    private func openDemoSongIfFound(songId: String, seekBeat: Double?) {
        let matched = catalogEntries.first(where: { $0.id == songId })
            ?? catalogEntries.first(where: { $0.id.contains(songId) })
            ?? catalogEntries.first(where: { ($0.slug ?? "") == songId })
        if let entry = matched {
            selectSong(entry, seekBeat: seekBeat)
        }
    }

    private func commitPlaybackProgress(
        for songId: String,
        deltaSeconds: Double,
        incrementCount: Bool
    ) {
        guard !songId.isEmpty else { return }
        let safeDelta = (deltaSeconds.isFinite && deltaSeconds > 0) ? deltaSeconds : 0
        guard safeDelta > 0 || incrementCount else { return }

        let now = Date().timeIntervalSince1970
        if safeDelta > 0 {
            let nextSeconds = (playSeconds[songId] ?? 0) + safeDelta
            playSeconds[songId] = (nextSeconds * 100).rounded() / 100
            if let encodedSecs = try? JSONEncoder().encode(playSeconds) {
                defaults.set(encodedSecs, forKey: Self.playSecondsStorageKey)
            }
        }
        playLastPlayedAt[songId] = now
        if let encodedLast = try? JSONEncoder().encode(playLastPlayedAt) {
            defaults.set(encodedLast, forKey: Self.playLastPlayedAtStorageKey)
        }
        if incrementCount {
            playCounts[songId, default: 0] += 1
            if let encoded = try? JSONEncoder().encode(playCounts) {
                self.defaults.set(encoded, forKey: Self.playCountsStorageKey)
            }
            ICloudSyncManager.shared.pushPlayCounts(playCounts)
        }
        rebuildFilteredCatalog()
    }

    private func persistSettings(pushToCloud: Bool = true) {
        if let encoded = try? JSONEncoder().encode(settings) {
            defaults.set(encoded, forKey: Self.settingsStorageKey)
        }
        if pushToCloud {
            ICloudSyncManager.shared.pushSettings(settings)
        }
    }
}
