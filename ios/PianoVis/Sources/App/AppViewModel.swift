import SwiftUI
import Combine

enum HomeGroupBy: String, CaseIterable, Identifiable {
    case category
    case difficulty
    case key
    case artist

    var id: String { rawValue }

    func label(isEnglish: Bool) -> String {
        switch self {
        case .category: return isEnglish ? "Category" : "类型"
        case .difficulty: return isEnglish ? "Difficulty" : "难度"
        case .key: return isEnglish ? "Key" : "调号"
        case .artist: return isEnglish ? "Composer" : "作曲家"
        }
    }
}

enum HomeKeyFilter: String, CaseIterable, Identifiable {
    case all
    case natural
    case sharp
    case flat

    var id: String { rawValue }

    func label(isEnglish: Bool) -> String {
        switch self {
        case .all: return isEnglish ? "All Keys" : "全部调号"
        case .natural: return "C / a"
        case .sharp: return isEnglish ? "Sharps ♯" : "升号 ♯"
        case .flat: return isEnglish ? "Flats ♭" : "降号 ♭"
        }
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

    func label(isEnglish: Bool) -> String {
        switch self {
        case .popular: return isEnglish ? "Popular" : "热度优先"
        case .difficultyAsc: return isEnglish ? "Easy → Hard" : "难度从易到难"
        case .difficultyDesc: return isEnglish ? "Hard → Easy" : "难度从难到易"
        case .durationAsc: return isEnglish ? "Short → Long" : "时长从短到长"
        case .durationDesc: return isEnglish ? "Long → Short" : "时长从长到短"
        case .bpmDesc: return isEnglish ? "Fast → Slow" : "速度从快到慢"
        case .title: return isEnglish ? "Title A–Z" : "曲名排序"
        }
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
    private static let themeStorageKey = "pianovis.theme.v1"
    private static let playCountsStorageKey = "pianovis.playCounts.v1"

    @Published var settings: VisualizerSettings
    @Published var isEnglish: Bool
    @Published var isDarkTheme: Bool
    @Published private(set) var playCounts: [String: Int]
    @Published var playOrderMode: PlayOrderMode
    @Published private(set) var playlistState: PlaylistState = .empty
    @Published private(set) var trackReplayNonce: Int = 0

    @Published private(set) var catalogEntries: [SongCatalogEntry] = []
    @Published private(set) var importedEntries: [SongCatalogEntry] = []
    @Published private(set) var libraryInfo: LibraryInfo?
    @Published private(set) var isCatalogLoaded = false
    @Published var showLibraryManager = false
    @Published var pendingImportURL: String? = nil
    @Published private(set) var isImportingLibrary = false
    @Published private(set) var isExportingLibrary = false
    @Published var exportedLibraryItem: ExportedLibraryShareItem? = nil
    @Published private(set) var libraryImportProgress: Double? = nil
    @Published private(set) var libraryImportStatusText: String? = nil
    @Published var libraryBannerMessage: String? = nil
    @Published private(set) var iCloudSyncState: ICloudSyncState = .unavailable
    @Published private(set) var isICloudAvailable: Bool = false
    @Published var iCloudLibrarySyncEnabled: Bool = true
    @Published private(set) var lastICloudSyncDate: Date? = nil
    @Published var iCloudManualFeedback: String? = nil
    @Published var iCloudManualFeedbackIsError: Bool = false
    @Published var selectedSong: SongDefinition?
    @Published var loadingSongId: String?
    @Published var loadError: String?
    @Published var pendingSeekBeat: Double?

    // Home filters
    @Published var selectedCategory: SongCategory? = nil
    @Published var groupBy: HomeGroupBy = .category
    @Published var selectedDifficulty: Int? = nil
    @Published var keyFilter: HomeKeyFilter = .all
    @Published var sortBy: HomeSortBy = .popular
    @Published var searchQuery: String = ""

    let playbackEngine: PlaybackEngine

    private var didHandleLaunchArgs = false
    private var activeLibraryImportTask: Task<Void, Never>? = nil
    private var iCloudManualFeedbackPair: (zh: String, en: String)? = nil
    private var songLoadGeneration: UInt64 = 0
    private var autoPlayTask: Task<Void, Never>? = nil
    private var autoAdvanceTask: Task<Void, Never>? = nil
    private var isAppInBackground: Bool = false
    private var wasPlayingBeforeInterruption: Bool = false

    var theme: PianoTheme {
        PianoTheme.forDarkMode(isDarkTheme)
    }

    init(playbackEngine: PlaybackEngine = PlaybackEngine()) {
        self.playbackEngine = playbackEngine
        let defaults = UserDefaults.standard

        if let data = defaults.data(forKey: Self.settingsStorageKey),
           let decoded = try? JSONDecoder().decode(VisualizerSettings.self, from: data) {
            self.settings = decoded
        } else {
            self.settings = VisualizerSettings.defaultSettings
        }

        if let storedLang = defaults.string(forKey: Self.langStorageKey) {
            self.isEnglish = (storedLang == "en")
        } else {
            let preferred = Locale.preferredLanguages.first ?? "zh"
            self.isEnglish = !preferred.hasPrefix("zh")
        }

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

        self.playOrderMode = PlayOrderMode.load(from: defaults)
        self.iCloudLibrarySyncEnabled = ICloudSyncManager.shared.isSyncExternalLibraryEnabled
        configurePlaybackAndRemoteControls()
        loadCatalog()
        startICloudSync()
    }

    private func configurePlaybackAndRemoteControls() {
        playbackEngine.onStateChanged = { [weak self] in
            self?.syncNowPlaying()
        }
        playbackEngine.onEnded = { [weak self] in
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
            isEnglish: isEnglish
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
                    self.libraryBannerMessage = self.isEnglish
                        ? "Synced \(result.packNameEn) from iCloud (\(count) pieces)."
                        : "已从 iCloud 自动同步 \(result.packNameZh)（共 \(count) 首）。"
                }
            },
            onBuiltInLibrarySynced: { [weak self] in
                Task { @MainActor [weak self] in
                    guard let self else { return }
                    await self.reloadCatalogAfterLibraryChange()
                    let count = self.libraryInfo?.songCount ?? self.catalogEntries.count
                    self.libraryBannerMessage = self.isEnglish
                        ? "Synced reset to built-in library from iCloud (\(count) pieces)."
                        : "已从 iCloud 同步恢复内置曲库（共 \(count) 首）。"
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
                    if let remoteSettings = snapshot.settings, remoteSettings != self.settings {
                        self.settings = remoteSettings
                        self.persistSettings(pushToCloud: false)
                    }
                    if let remoteEnglish = snapshot.isEnglish, remoteEnglish != self.isEnglish {
                        self.isEnglish = remoteEnglish
                        UserDefaults.standard.set(remoteEnglish ? "en" : "zh", forKey: Self.langStorageKey)
                    }
                    if let remoteDark = snapshot.isDarkTheme, remoteDark != self.isDarkTheme {
                        self.isDarkTheme = remoteDark
                        UserDefaults.standard.set(remoteDark ? "dark" : "light", forKey: Self.themeStorageKey)
                    }
                    if snapshot.playCounts != self.playCounts {
                        self.playCounts = snapshot.playCounts
                        if let encoded = try? JSONEncoder().encode(self.playCounts) {
                            UserDefaults.standard.set(encoded, forKey: Self.playCountsStorageKey)
                        }
                    }
                }
            },
            onManualSyncCompleted: { [weak self] zhMessage, enMessage, isError in
                Task { @MainActor [weak self] in
                    guard let self else { return }
                    self.iCloudManualFeedbackPair = (zh: zhMessage, en: enMessage)
                    self.iCloudManualFeedback = self.isEnglish ? enMessage : zhMessage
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
        iCloudManualFeedbackPair = nil
        iCloudManualFeedback = nil
        iCloudManualFeedbackIsError = false
        iCloudSyncState = .syncing(
            progress: nil,
            detailZh: "正在检查 iCloud 同步…",
            detailEn: "Checking iCloud sync..."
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
                loadError = isEnglish
                    ? "Failed to export library: \(error.localizedDescription)"
                    : "导出曲库失败：\(error.localizedDescription)"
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
    }

    func reloadCatalogAfterLibraryChange() async {
        await ScoreLoader.shared.clearCache()
        CatalogStore.shared.reload()
        catalogEntries = CatalogStore.shared.entries
        libraryInfo = CatalogStore.shared.libraryInfo

        if let category = selectedCategory, categoryCount(category) == 0 {
            selectedCategory = nil
        }
        if let activeSong = selectedSong,
           !ImportedSongStore.isImportedSongId(activeSong.id),
           !catalogEntries.contains(where: { $0.id == activeSong.id }) {
            closeVisualizer()
        }
    }

    func importLibraryFile(from url: URL, mode: LibraryImportMode = .auto) {
        guard !isImportingLibrary else { return }
        activeLibraryImportTask = Task {
            await performImportLibraryFile(from: url, mode: mode)
        }
    }

    func importLibraryFromURL(_ urlString: String, mode: LibraryImportMode = .auto) {
        guard !isImportingLibrary else { return }
        let trimmed = urlString.trimmingCharacters(in: .whitespacesAndNewlines)
        pendingImportURL = nil
        activeLibraryImportTask = Task {
            await performImportLibraryFromURL(trimmed, mode: mode)
        }
    }

    func cancelLibraryImport() {
        activeLibraryImportTask?.cancel()
        LibraryManager.shared.cancelActiveDownload()
    }

    func resetToBuiltInLibrary() {
        guard !isImportingLibrary else { return }
        activeLibraryImportTask = Task {
            await performResetToBuiltInLibrary()
        }
    }

    func handleIncomingURL(_ url: URL) {
        if url.scheme?.lowercased() == "pianovis" {
            let host = url.host?.lowercased() ?? ""
            let path = url.path.lowercased()
            if host == "import" || path == "/import" || path == "import" {
                let components = URLComponents(url: url, resolvingAgainstBaseURL: false)
                if let rawTarget = components?.queryItems?.first(where: { $0.name == "url" })?.value?
                    .trimmingCharacters(in: .whitespacesAndNewlines),
                   !rawTarget.isEmpty {
                    pendingImportURL = rawTarget
                    showLibraryManager = true
                    loadError = nil
                }
            }
            return
        }

        let ext = url.pathExtension.lowercased()
        switch ext {
        case "sqlite", "pvlib", "db":
            showLibraryManager = true
            importLibraryFile(from: url, mode: .auto)
        case "mid", "midi":
            importMidiFile(from: url)
        default:
            break
        }
    }

    private func performImportLibraryFile(from url: URL, mode: LibraryImportMode) async {
        isImportingLibrary = true
        libraryImportProgress = nil
        libraryImportStatusText = isEnglish ? "Validating & importing library..." : "正在校验并导入曲库…"
        loadError = nil
        libraryBannerMessage = nil
        defer {
            isImportingLibrary = false
            libraryImportProgress = nil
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
                try LibraryManager.shared.importLocalFile(from: url, mode: mode)
            }.value
            await reloadCatalogAfterLibraryChange()
            libraryBannerMessage = formatImportSuccessMessage(result)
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
            loadError = formatLibraryError(error, isDownload: false)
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

    private func performImportLibraryFromURL(_ urlString: String, mode: LibraryImportMode) async {
        isImportingLibrary = true
        libraryImportProgress = nil
        libraryImportStatusText = isEnglish ? "Connecting..." : "正在连接…"
        loadError = nil
        libraryBannerMessage = nil
        defer {
            isImportingLibrary = false
            libraryImportProgress = nil
            libraryImportStatusText = nil
            activeLibraryImportTask = nil
        }

        do {
            let result = try await LibraryManager.shared.importFromURL(urlString, mode: mode) { [weak self] progress, status in
                Task { @MainActor [weak self] in
                    guard let self, self.isImportingLibrary else { return }
                    self.libraryImportProgress = progress
                    if let status {
                        self.libraryImportStatusText = status
                    }
                }
            }
            await reloadCatalogAfterLibraryChange()
            libraryBannerMessage = formatImportSuccessMessage(result)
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
                action: "importURL",
                status: "ok",
                added: result.addedCount,
                updated: result.updatedCount,
                skippedDuplicates: result.skippedDuplicateCount,
                total: result.totalSongCount,
                edition: libraryInfo?.edition ?? "unknown"
            )
            #endif
        } catch is CancellationError {
            #if DEBUG
            printDemoLibraryLog(
                action: "importURL",
                status: "error",
                added: 0,
                updated: 0,
                skippedDuplicates: 0,
                total: catalogEntries.count,
                edition: libraryInfo?.edition ?? "unknown",
                errorMessage: "cancelled"
            )
            #endif
        } catch let urlError as URLError where urlError.code == .cancelled {
            #if DEBUG
            printDemoLibraryLog(
                action: "importURL",
                status: "error",
                added: 0,
                updated: 0,
                skippedDuplicates: 0,
                total: catalogEntries.count,
                edition: libraryInfo?.edition ?? "unknown",
                errorMessage: "cancelled"
            )
            #endif
        } catch {
            loadError = formatLibraryError(error, isDownload: true)
            #if DEBUG
            printDemoLibraryLog(
                action: "importURL",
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
        libraryImportProgress = nil
        libraryImportStatusText = isEnglish ? "Restoring built-in library..." : "正在恢复内置曲库…"
        loadError = nil
        libraryBannerMessage = nil
        defer {
            isImportingLibrary = false
            libraryImportProgress = nil
            libraryImportStatusText = nil
            activeLibraryImportTask = nil
        }

        do {
            try await Task.detached(priority: .userInitiated) {
                try LibraryManager.shared.resetToBuiltInLibrary()
            }.value
            await reloadCatalogAfterLibraryChange()
            let count = libraryInfo?.songCount ?? catalogEntries.count
            libraryBannerMessage = isEnglish
                ? "Restored built-in library (\(count) pieces)."
                : "已恢复内置曲库（共 \(count) 首）。"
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
            loadError = isEnglish
                ? "Failed to reset library: \(error.localizedDescription)"
                : "恢复内置曲库失败：\(error.localizedDescription)"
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

    private func formatLibraryError(_ error: Error, isDownload: Bool) -> String {
        if let libError = error as? LibraryManagerError {
            if isEnglish {
                let prefix = isDownload ? "Failed to download library" : "Failed to import library"
                return "\(prefix): \(libError.localizedDescription)"
            }
            let prefix = isDownload ? "下载曲库失败" : "导入曲库失败"
            switch libError {
            case .downloadFailed(let detail):
                let lower = detail.lowercased()
                if lower.contains("html") || detail.contains("网页") {
                    return "\(prefix)：该链接返回的是 HTML 网页，并非有效的曲库文件或清单 JSON，请检查链接地址是否正确。"
                }
                return "\(prefix)：\(detail)"
            case .invalidURL(let detail):
                return "\(prefix)：链接地址无效（\(detail)）。"
            case .invalidManifest(let detail):
                let lower = detail.lowercased()
                if lower.contains("html") || detail.contains("网页") {
                    return "\(prefix)：该链接返回的是 HTML 网页，并非有效的清单 JSON，请检查链接地址是否正确。"
                }
                return "\(prefix)：曲库清单格式无效（\(detail)）。"
            case .checksumMismatch:
                return "\(prefix)：文件 SHA-256 校验未通过，请重试或重新获取文件。"
            case .invalidFile(let detail):
                return "\(prefix)：曲库文件无效或已损坏（\(detail)）。"
            case .unsupportedSchema(let detail):
                return "\(prefix)：不支持的曲库格式版本（\(detail)）。"
            case .sqliteFailed(let detail):
                return "\(prefix)：曲库读取异常（\(detail)）。"
            case .baseDatabaseMissing:
                return "\(prefix)：内置曲库不可用，无法执行合并。"
            }
        }
        if isEnglish {
            return isDownload
                ? "Failed to download library: \(error.localizedDescription)"
                : "Failed to import library: \(error.localizedDescription)"
        }
        return isDownload
            ? "下载曲库失败：\(error.localizedDescription)"
            : "导入曲库失败：\(error.localizedDescription)"
    }

    private func formatImportSuccessMessage(_ result: LibraryImportResult) -> String {
        let packName = isEnglish ? result.packNameEn : result.packNameZh
        switch result.appliedMode {
        case .replace, .auto:
            return isEnglish
                ? "Loaded \(packName) (\(result.totalSongCount) pieces)."
                : "已切换到 \(packName)（共 \(result.totalSongCount) 首）。"
        case .merge:
            return isEnglish
                ? "Merged \(packName): +\(result.addedCount) added, \(result.updatedCount) updated, \(result.skippedDuplicateCount) skipped (\(result.totalSongCount) total)."
                : "已合并 \(packName)：新增 \(result.addedCount) 首，更新 \(result.updatedCount) 首，跳过重复 \(result.skippedDuplicateCount) 首（共 \(result.totalSongCount) 首）。"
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
            selectSong(parsed.entry)
        } catch {
            loadError = isEnglish
                ? "Failed to import MIDI: \(error.localizedDescription)"
                : "导入 MIDI 失败：\(error.localizedDescription)"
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

    func toggleLanguage() {
        HapticsManager.selection()
        isEnglish.toggle()
        if let pair = iCloudManualFeedbackPair {
            iCloudManualFeedback = isEnglish ? pair.en : pair.zh
        }
        UserDefaults.standard.set(isEnglish ? "en" : "zh", forKey: Self.langStorageKey)
        if selectedSong != nil {
            syncNowPlaying()
        }
        ICloudSyncManager.shared.pushLanguage(isEnglish: isEnglish)
    }

    func toggleTheme() {
        HapticsManager.selection()
        isDarkTheme.toggle()
        UserDefaults.standard.set(isDarkTheme ? "dark" : "light", forKey: Self.themeStorageKey)
        ICloudSyncManager.shared.pushTheme(isDarkTheme: isDarkTheme)
    }

    func playCount(for songId: String) -> Int {
        playCounts[songId] ?? 0
    }

    func resetFilters() {
        HapticsManager.selection()
        selectedCategory = nil
        selectedDifficulty = nil
        keyFilter = .all
        sortBy = .popular
        searchQuery = ""
    }

    var hasActiveFilters: Bool {
        selectedCategory != nil ||
        selectedDifficulty != nil ||
        keyFilter != .all ||
        !searchQuery.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    func categoryCount(_ category: SongCategory?) -> Int {
        guard let category else { return catalogEntries.count }
        return catalogEntries.reduce(0) { $0 + ($1.category == category ? 1 : 0) }
    }

    var filteredEntries: [SongCatalogEntry] {
        let query = searchQuery.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()

        let filtered = catalogEntries.filter { entry in
            if let category = selectedCategory, entry.category != category {
                return false
            }
            if let difficulty = selectedDifficulty, entry.difficulty != difficulty {
                return false
            }
            switch keyFilter {
            case .all:
                break
            case .natural:
                if entry.keySignature.sharps != 0 { return false }
            case .sharp:
                if entry.keySignature.sharps <= 0 { return false }
            case .flat:
                if entry.keySignature.sharps >= 0 { return false }
            }
            if !query.isEmpty {
                let haystack = [
                    entry.titleZh,
                    entry.titleEn,
                    entry.composer,
                    entry.composerEn ?? "",
                    entry.names?.original ?? "",
                    entry.names?.catalogOpus ?? "",
                    (entry.names?.popular ?? []).joined(separator: " "),
                    entry.keySignature.labelZh,
                    entry.keySignature.labelEn,
                ].joined(separator: " ").lowercased()
                if !haystack.contains(query) {
                    return false
                }
            }
            return true
        }

        return sortEntries(filtered)
    }

    var groupedSections: [HomeSectionGroup] {
        let items = filteredEntries
        guard !items.isEmpty else { return [] }

        switch groupBy {
        case .category:
            var map: [SongCategory: [SongCatalogEntry]] = [:]
            for item in items {
                map[item.category, default: []].append(item)
            }
            return SongCategory.allCases.compactMap { category in
                guard let entries = map[category], !entries.isEmpty else { return nil }
                return HomeSectionGroup(
                    id: "cat-\(category.rawValue)",
                    title: categoryTitle(category),
                    subtitle: categorySubtitle(category),
                    entries: entries
                )
            }

        case .difficulty:
            var map: [Int: [SongCatalogEntry]] = [:]
            for item in items {
                map[item.difficulty, default: []].append(item)
            }
            return map.keys.sorted().compactMap { grade in
                guard let entries = map[grade], !entries.isEmpty else { return nil }
                return HomeSectionGroup(
                    id: "diff-\(grade)",
                    title: isEnglish ? "Grade \(grade)" : "\(grade) 级",
                    subtitle: difficultySubtitle(grade),
                    entries: entries
                )
            }

        case .key:
            var map: [String: (sharps: Int, label: String, entries: [SongCatalogEntry])] = [:]
            for item in items {
                let label = isEnglish ? item.keySignature.labelEn : item.keySignature.labelZh
                let groupKey = "\(item.keySignature.sharps)-\(label)"
                if map[groupKey] == nil {
                    map[groupKey] = (item.keySignature.sharps, label, [item])
                } else {
                    map[groupKey]?.entries.append(item)
                }
            }
            return map.values
                .sorted { lhs, rhs in
                    if lhs.sharps != rhs.sharps { return abs(lhs.sharps) < abs(rhs.sharps) }
                    return lhs.label < rhs.label
                }
                .map { bucket in
                    HomeSectionGroup(
                        id: "key-\(bucket.sharps)-\(bucket.label)",
                        title: bucket.label,
                        subtitle: bucket.sharps == 0
                            ? (isEnglish ? "No sharps or flats" : "无升降号")
                            : (bucket.sharps > 0
                                ? (isEnglish ? "\(bucket.sharps) sharp(s)" : "\(bucket.sharps) 个升号")
                                : (isEnglish ? "\(-bucket.sharps) flat(s)" : "\(-bucket.sharps) 个降号")),
                        entries: bucket.entries
                    )
                }

        case .artist:
            var map: [String: [SongCatalogEntry]] = [:]
            for item in items {
                let name = item.displayComposer(isEnglish: isEnglish)
                map[name, default: []].append(item)
            }
            return map.keys
                .sorted { lhs, rhs in
                    let lc = map[lhs]?.count ?? 0
                    let rc = map[rhs]?.count ?? 0
                    if lc != rc { return lc > rc }
                    return lhs.localizedCompare(rhs) == .orderedAscending
                }
                .map { name in
                    HomeSectionGroup(
                        id: "artist-\(name)",
                        title: name,
                        subtitle: nil,
                        entries: map[name] ?? []
                    )
                }
        }
    }

    var orderedHomeEntries: [SongCatalogEntry] {
        groupedSections.flatMap { $0.entries }
    }

    private func currentHomePlaylistSource(isImportedList: Bool) -> PlaylistSourceInfo {
        if isImportedList {
            return .importedMidi
        }
        return PlaylistSourceInfo(
            category: selectedCategory,
            difficulty: selectedDifficulty,
            keyFilter: keyFilter,
            sortBy: sortBy,
            groupBy: groupBy,
            searchQuery: searchQuery,
            isImportedList: false
        )
    }

    func selectSong(_ entry: SongCatalogEntry, seekBeat: Double? = nil, isImportedList: Bool = false) {
        guard loadingSongId == nil else { return }
        let baseList = isImportedList ? importedEntries : orderedHomeEntries
        let queueEntries = baseList.contains(where: { $0.id == entry.id }) ? baseList : [entry]
        let source = currentHomePlaylistSource(isImportedList: isImportedList)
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
        let wasOpen = (selectedSong != nil)
        songLoadGeneration &+= 1
        let expectedGen = songLoadGeneration
        loadingSongId = entry.id
        loadError = nil
        pendingSeekBeat = seekBeat

        Task {
            do {
                let score = try await ScoreLoader.shared.loadScore(for: entry)
                guard expectedGen == self.songLoadGeneration else { return }
                let definition = SongDefinition(meta: entry, score: score)
                self.cancelPendingPlaybackTasks()
                self.wasPlayingBeforeInterruption = false

                self.playbackEngine.loadSong(definition)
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
                } else if immediatePlay || self.isAppInBackground {
                    PianoAudioEngine.shared.startIfNeeded()
                    self.playbackEngine.setBackgroundMode(self.isAppInBackground)
                    self.playbackEngine.play()
                } else {
                    let delayNs: UInt64 = wasOpen ? 250_000_000 : 500_000_000
                    self.autoPlayTask = Task { @MainActor [weak self] in
                        do {
                            try await Task.sleep(nanoseconds: delayNs)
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

                let songId = entry.id
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { [weak self] in
                    self?.incrementPlayCount(for: songId)
                }
            } catch {
                guard expectedGen == self.songLoadGeneration else { return }
                self.loadingSongId = nil
                self.pendingSeekBeat = nil
                self.loadError = isEnglish
                    ? "Failed to load score: \(entry.titleEn)"
                    : "加载曲谱失败：\(entry.titleZh)"
            }
        }
    }

    func playlistPrev(immediatePlay: Bool = false) {
        applyPlaylistStep(PlaylistQueueEngine.stepPrev(playlistState), immediatePlay: immediatePlay)
    }

    func playlistNext(manual: Bool = true, immediatePlay: Bool = false) {
        applyPlaylistStep(PlaylistQueueEngine.stepNext(playlistState, manual: manual), immediatePlay: immediatePlay)
    }

    func playlistSongEnded() {
        applyPlaylistStep(PlaylistQueueEngine.stepNext(playlistState, manual: false), immediatePlay: isAppInBackground)
    }

    func playlistJump(to index: Int) {
        applyPlaylistStep(PlaylistQueueEngine.jump(in: playlistState, to: index), immediatePlay: false)
    }

    func cyclePlayOrderMode() {
        setPlayOrderMode(playOrderMode.next)
    }

    func setPlayOrderMode(_ mode: PlayOrderMode) {
        playOrderMode = mode
        mode.save()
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
        playOrderMode.save()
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
        songLoadGeneration &+= 1
        cancelPendingPlaybackTasks()
        wasPlayingBeforeInterruption = false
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
        var demoImportLibraryURL: String?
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
            if arg == "-demoImportLibraryURL", idx + 1 < args.count {
                demoImportLibraryURL = args[idx + 1]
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
        if demoResetLibrary || demoImportLibraryFile != nil || demoImportLibraryURL != nil || demoImportMidiFile != nil || demoTriggerCloudSync || demoExportLibrary {
            let fileArg = demoImportLibraryFile
            let urlArg = demoImportLibraryURL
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
                } else if let urlArg {
                    await performImportLibraryFromURL(urlArg, mode: .auto)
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

    private func sortEntries(_ list: [SongCatalogEntry]) -> [SongCatalogEntry] {
        switch sortBy {
        case .popular:
            return list.sorted { lhs, rhs in
                let lp = lhs.popularityRank
                let rp = rhs.popularityRank
                let lBoost = playCounts[lhs.id] ?? 0
                let rBoost = playCounts[rhs.id] ?? 0
                let lScore = Double(lp) - Double(min(lBoost, 20)) * 6.0
                let rScore = Double(rp) - Double(min(rBoost, 20)) * 6.0
                if abs(lScore - rScore) > 0.01 { return lScore < rScore }
                return lhs.displayTitle(isEnglish: isEnglish) < rhs.displayTitle(isEnglish: isEnglish)
            }
        case .difficultyAsc:
            return list.sorted {
                if $0.difficulty != $1.difficulty { return $0.difficulty < $1.difficulty }
                return $0.popularityRank < $1.popularityRank
            }
        case .difficultyDesc:
            return list.sorted {
                if $0.difficulty != $1.difficulty { return $0.difficulty > $1.difficulty }
                return $0.popularityRank < $1.popularityRank
            }
        case .durationAsc:
            return list.sorted { $0.displayDurationSec < $1.displayDurationSec }
        case .durationDesc:
            return list.sorted { $0.displayDurationSec > $1.displayDurationSec }
        case .bpmDesc:
            return list.sorted { $0.bpm > $1.bpm }
        case .title:
            return list.sorted {
                $0.displayTitle(isEnglish: isEnglish)
                    .localizedCompare($1.displayTitle(isEnglish: isEnglish)) == .orderedAscending
            }
        }
    }

    private func incrementPlayCount(for songId: String) {
        playCounts[songId, default: 0] += 1
        if let encoded = try? JSONEncoder().encode(playCounts) {
            UserDefaults.standard.set(encoded, forKey: Self.playCountsStorageKey)
        }
        ICloudSyncManager.shared.pushPlayCounts(playCounts)
    }

    private func persistSettings(pushToCloud: Bool = true) {
        if let encoded = try? JSONEncoder().encode(settings) {
            UserDefaults.standard.set(encoded, forKey: Self.settingsStorageKey)
        }
        if pushToCloud {
            ICloudSyncManager.shared.pushSettings(settings)
        }
    }

    private func categoryTitle(_ category: SongCategory) -> String {
        switch category {
        case .beginner: return isEnglish ? "Beginner" : "启蒙音乐"
        case .etude: return isEnglish ? "Etudes" : "练习曲"
        case .classical: return isEnglish ? "Classical" : "古典音乐"
        case .modern: return isEnglish ? "Modern Piano" : "现代钢琴"
        case .ost: return isEnglish ? "Soundtracks" : "影视原声"
        case .pop: return isEnglish ? "Pop" : "流行音乐"
        }
    }

    private func categorySubtitle(_ category: SongCategory) -> String {
        switch category {
        case .beginner: return isEnglish ? "Simple melodies for learning keys and basic coordination" : "旋律简单好听，适合入门认键与双手配合"
        case .etude: return isEnglish ? "Beyer, Czerny, Burgmüller, Hanon & Clementi exercises" : "拜厄、车尔尼、布格缪勒、哈农与克莱门蒂经典练习"
        case .classical: return isEnglish ? "Baroque, Classical, Romantic & Impressionist repertoire" : "巴洛克、古典、浪漫与印象派经典钢琴曲"
        case .modern: return isEnglish ? "Contemporary solo piano, new age & instrumental favorites" : "当代独奏钢琴、新世纪与轻音乐精选"
        case .ost: return isEnglish ? "Film, TV, anime & game soundtracks" : "电影、电视剧、动漫与游戏配乐"
        case .pop: return isEnglish ? "Curated Mandarin & international pop piano songs" : "精选华语与国际流行钢琴改编"
        }
    }

    private func difficultySubtitle(_ grade: Int) -> String {
        if isEnglish {
            switch grade {
            case 1...2: return "Starter · Hand position & simple rhythm"
            case 3...5: return "Early Intermediate · Coordination & phrasing"
            case 6...8: return "Upper Intermediate · Expressive repertoire"
            default: return "Concert Level · Virtuoso technique"
            }
        } else {
            switch grade {
            case 1...2: return "启蒙阶段 · 基础手型与节奏"
            case 3...5: return "初中级 · 双手配合与分句"
            case 6...8: return "中高级 · 表现力与完整曲式"
            default: return "演奏级 · 高难度音乐会技巧"
            }
        }
    }
}
