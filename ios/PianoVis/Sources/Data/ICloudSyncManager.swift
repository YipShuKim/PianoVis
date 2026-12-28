import CryptoKit
import Foundation
import SQLite3

public enum ICloudSyncState: Equatable, Sendable {
    case unavailable
    case idle
    case syncing(progress: Double?, message: LocalizedMessage)
    case synced(Date)
    case error(LocalizedMessage)
}

public struct CloudLibraryState: Codable, Equatable, Sendable {
    public let schemaVersion: Int
    public let mode: String // "external" | "builtin"
    public let revision: Int
    public let updatedAtMs: Int64
    public let deviceId: String
    public let fileName: String?
    public let contentDigest: String?
    public let songCount: Int
    public let edition: String
    public let version: String
    public let sourceURL: String?
}

public struct CloudMidiPackage: Codable, Sendable {
    public let schemaVersion: Int
    public let id: String
    public let updatedAtMs: Int64
    public let contentHash: String
    public let entry: SongCatalogEntry
    public let score: SongScore
    public let preview: StoredSongPreviewPayload
}

public struct CloudFavoriteRecord: Codable, Equatable, Sendable {
    public let isFavorite: Bool
    public let updatedAtMs: Int64

    public init(isFavorite: Bool, updatedAtMs: Int64) {
        self.isFavorite = isFavorite
        self.updatedAtMs = updatedAtMs
    }

    static let storageKey = "pianovis.favoriteRecords.v1"

    static func load(from defaults: UserDefaults) -> [String: Self] {
        guard let data = defaults.data(forKey: storageKey) else { return [:] }
        return (try? JSONDecoder().decode([String: Self].self, from: data)) ?? [:]
    }

    static func merge(_ local: [String: Self], _ remote: [String: Self]) -> [String: Self] {
        local.merging(remote) { lhs, rhs in
            // 同一毫秒内的冲突以取消为准，两台设备交换记录后结果一致。
            if lhs.updatedAtMs == rhs.updatedAtMs { return lhs.isFavorite ? rhs : lhs }
            return lhs.updatedAtMs > rhs.updatedAtMs ? lhs : rhs
        }
    }
}

public struct CloudPreferencesSnapshot: Sendable {
    public let settings: VisualizerSettings?
    public let settingsUpdatedAtMs: Int64
    public let language: AppLanguage?
    public let langUpdatedAtMs: Int64
    public let isDarkTheme: Bool?
    public let themeUpdatedAtMs: Int64
    public let playCounts: [String: Int]
    public var favorites: [String: CloudFavoriteRecord] = [:]
}

public struct ICloudSyncCallbacks: Sendable {
    public let onStateChanged: @Sendable (ICloudSyncState, Bool, Date?) -> Void
    public let onExternalLibrarySynced: @Sendable (LibraryImportResult) -> Void
    public let onBuiltInLibrarySynced: @Sendable () -> Void
    public let onImportedMidiChanged: @Sendable () -> Void
    public let onPreferencesMerged: @Sendable (CloudPreferencesSnapshot) -> Void
    public let onManualSyncCompleted: @Sendable (LocalizedMessage, Bool) -> Void
    public let onDemoLog: @Sendable (String) -> Void

    public init(
        onStateChanged: @escaping @Sendable (ICloudSyncState, Bool, Date?) -> Void,
        onExternalLibrarySynced: @escaping @Sendable (LibraryImportResult) -> Void,
        onBuiltInLibrarySynced: @escaping @Sendable () -> Void,
        onImportedMidiChanged: @escaping @Sendable () -> Void,
        onPreferencesMerged: @escaping @Sendable (CloudPreferencesSnapshot) -> Void,
        onManualSyncCompleted: @escaping @Sendable (LocalizedMessage, Bool) -> Void = { _, _ in },
        onDemoLog: @escaping @Sendable (String) -> Void = { _ in }
    ) {
        self.onStateChanged = onStateChanged
        self.onExternalLibrarySynced = onExternalLibrarySynced
        self.onBuiltInLibrarySynced = onBuiltInLibrarySynced
        self.onImportedMidiChanged = onImportedMidiChanged
        self.onPreferencesMerged = onPreferencesMerged
        self.onManualSyncCompleted = onManualSyncCompleted
        self.onDemoLog = onDemoLog
    }
}

private enum ExternalLibrarySyncOutcome {
    case none
    case pulled(LibraryImportResult)
    case uploaded(songCount: Int, packNameZh: String, packNameEn: String)
    case resetToBuiltIn(songCount: Int)
    case waitingDownload(fileName: String)
}

private struct MidiSyncOutcome {
    var pulledCount: Int = 0
    var pushedCount: Int = 0
    var deletedLocalCount: Int = 0
    var pendingDownloads: [String] = []
}

private struct DropScanOutcome {
    var importedLibraries: [LibraryImportResult] = []
    var deduplicatedDropCount: Int = 0
    var importedMidiCount: Int = 0
    var pendingDownloads: [String] = []
    var lastError: String?
}

private struct LegacyMigrationOutcome {
    var movedSnapshotCount: Int = 0
    var movedMidiCount: Int = 0
    var removedLegacyFiles: Int = 0
    var pendingDownloads: [String] = []
}

private struct CloudKVEnvelope<T: Codable>: Codable {
    let value: T
    let updatedAtMs: Int64
}


/// Reads the former Boolean value and legacy language strings, but always writes BCP 47.
struct CloudLanguagePreference: Codable, Equatable {
    let language: AppLanguage
    let updatedAtMs: Int64

    private enum CodingKeys: String, CodingKey { case value, updatedAtMs }

    init(language: AppLanguage, updatedAtMs: Int64) {
        self.language = language
        self.updatedAtMs = updatedAtMs
    }

    init(from decoder: Decoder) throws {
        let values = try decoder.container(keyedBy: CodingKeys.self)
        updatedAtMs = try values.decode(Int64.self, forKey: .updatedAtMs)
        if let raw = try? values.decode(String.self, forKey: .value), let normalized = AppLanguage.normalize(raw) {
            language = normalized
        } else if let legacy = try? values.decode(Bool.self, forKey: .value) {
            language = legacy ? .english : .simplifiedChinese
        } else {
            throw DecodingError.dataCorruptedError(forKey: .value, in: values, debugDescription: "Unsupported language preference")
        }
    }

    func encode(to encoder: Encoder) throws {
        var values = encoder.container(keyedBy: CodingKeys.self)
        try values.encode(language.rawValue, forKey: .value)
        try values.encode(updatedAtMs, forKey: .updatedAtMs)
    }
}

private struct DropFileFingerprint: Codable, Equatable {
    let fileName: String
    let sizeBytes: Int64
    let modifiedAtMs: Int64
}

/// Manages iCloud Drive document sync and iCloud Key-Value Store sync so that
/// imported libraries, user MIDI files, preferences, and play counts move
/// automatically across devices and phone upgrades — while SQLite always runs
/// strictly against local disk snapshots copied via `NSFileCoordinator`.
public final class ICloudSyncManager: @unchecked Sendable {
    public static let shared = ICloudSyncManager()
    public static let containerIdentifier = "iCloud.com.ypw.pianovis"

    private static let deviceIdKey = "pianovis.icloud.deviceId"
    private static let appliedRevisionKey = "pianovis.icloud.appliedStateRevision"
    private static let appliedUpdatedAtKey = "pianovis.icloud.appliedStateUpdatedAtMs"
    private static let syncExternalLibraryKey = "pianovis.icloud.syncExternalLibrary"
    private static let lastSyncDateKey = "pianovis.icloud.lastSyncDate"
    private static let dropFingerprintsKey = "pianovis.icloud.dropFingerprints.v1"

    private static let settingsUpdatedAtKey = "pianovis.settings.updatedAtMs.v1"
    private static let langUpdatedAtKey = "pianovis.lang.updatedAtMs.v1"
    private static let themeUpdatedAtKey = "pianovis.theme.updatedAtMs.v1"

    private static let kvSettingsKey = "pianovis.kv.settings.v1"
    private static let kvLangKey = "pianovis.kv.lang.v1"
    private static let kvThemeKey = "pianovis.kv.theme.v1"
    private static let kvPlayCountsKey = "pianovis.kv.playCounts.v1"
    private static let kvFavoritesKey = "pianovis.kv.favorites.v1"
    private static let kvDeletedMidiKey = "pianovis.kv.deletedMidi.v1"

    private static let snapshotPrefix = "pianovis-library-"
    private static let stateFileName = "library-state.json"
    private static let minManualSyncDurationSec: CFAbsoluteTime = 0.35
    private static let pendingDownloadRetryDelaySec: TimeInterval = 2.5
    private static let maxPendingDownloadRetries = 6

    private let lock = NSLock()
    private let workQueue = DispatchQueue(label: "com.ypw.pianovis.icloud.sync", qos: .utility)

    private var storedCallbacks: ICloudSyncCallbacks?
    private var callbacks: ICloudSyncCallbacks? {
        lock.lock()
        defer { lock.unlock() }
        return storedCallbacks
    }
    private var started = false
    private var containerURL: URL?
    private var documentsURL: URL?
    private var syncDataURL: URL?
    private var demoKVFileURL: URL?
    private var isDemoContainer = false
    private var isAvailable = false
    private var lastSyncDate: Date?
    private var syncState: ICloudSyncState = .unavailable
    private var metadataQuery: NSMetadataQuery?
    private var observers: [NSObjectProtocol] = []
    private var metadataObservers: [NSObjectProtocol] = []
    private var observersRegistered = false
    private var localMidiHashCache: [String: String] = [:]
    private var isSyncPassRunning = false
    private var pendingFollowUpSync = false
    private var pendingFollowUpIsManual = false
    private var pendingDownloadRetryCount = 0
    private var pendingDownloadOriginWasManual = false
    private var pendingDownloadRetryWorkItem: DispatchWorkItem?

    private init() {
        if let storedDate = UserDefaults.standard.object(forKey: Self.lastSyncDateKey) as? Date {
            self.lastSyncDate = storedDate
        }
    }

    #if DEBUG
    static func makeForTesting() -> ICloudSyncManager {
        let manager = ICloudSyncManager()
        manager.started = true
        return manager
    }

    func callbackSnapshotForTesting() -> ICloudSyncCallbacks? { callbacks }
    #endif

    public var isSyncExternalLibraryEnabled: Bool {
        get {
            if UserDefaults.standard.object(forKey: Self.syncExternalLibraryKey) == nil {
                return true
            }
            return UserDefaults.standard.bool(forKey: Self.syncExternalLibraryKey)
        }
        set {
            UserDefaults.standard.set(newValue, forKey: Self.syncExternalLibraryKey)
            if !newValue {
                SongDatabase.setExternalLibraryBackupExclusion(false)
            } else {
                triggerManualSync()
            }
        }
    }

    public func currentDeviceId() -> String {
        let defaults = UserDefaults.standard
        if let existing = defaults.string(forKey: Self.deviceIdKey), !existing.isEmpty {
            return existing
        }
        let created = UUID().uuidString
        defaults.set(created, forKey: Self.deviceIdKey)
        return created
    }

    public func start(callbacks: ICloudSyncCallbacks) {
        lock.lock()
        self.storedCallbacks = callbacks
        if started {
            let state = syncState
            let avail = isAvailable
            let date = lastSyncDate
            lock.unlock()
            callbacks.onStateChanged(state, avail, date)
            return
        }
        started = true
        lock.unlock()

        workQueue.async { [weak self] in
            self?.initializeContainerAndStart()
        }
    }

    public func triggerManualSync() {
        workQueue.async { [weak self] in
            self?.runSyncPass(reason: "manual")
        }
    }

    // MARK: - Local -> Cloud Push APIs

    public func pushExternalLibraryState(activeDBURL: URL, info: LibraryInfo, sourceURL: String?) {
        workQueue.async { [weak self] in
            guard let self else { return }
            guard self.isSyncExternalLibraryEnabled else {
                SongDatabase.setExternalLibraryBackupExclusion(false)
                return
            }
            guard let roots = self.ensureReadyCloudRoots() else {
                SongDatabase.setExternalLibraryBackupExclusion(false)
                return
            }
            self.emitState(.syncing(progress: 0.15, message: LocalizedMessage("state.cloud.uploading")))
            do {
                try self.uploadExternalLibrarySnapshot(
                    syncDataURL: roots.syncDataURL,
                    localDBURL: activeDBURL,
                    info: info,
                    sourceURL: sourceURL
                )
                SongDatabase.setExternalLibraryBackupExclusion(true)
                self.markSyncedNow()
                self.emitDemoLog("action=pushLibrary status=ok mode=external songs=\(info.songCount) digest=\(info.contentDigest.prefix(12))")
            } catch {
                SongDatabase.setExternalLibraryBackupExclusion(false)
                self.emitState(.error(LocalizedMessage("state.cloud.failed")))
                self.emitDemoLog("action=pushLibrary status=error error=\"\(Self.safeLogText(error.localizedDescription))\"")
            }
        }
    }

    public func pushBuiltInResetState(info: LibraryInfo) {
        workQueue.async { [weak self] in
            guard let self else { return }
            SongDatabase.setExternalLibraryBackupExclusion(false)
            guard self.isSyncExternalLibraryEnabled,
                  let roots = self.ensureReadyCloudRoots() else {
                return
            }
            self.emitState(.syncing(progress: 0.3, message: LocalizedMessage("state.cloud.restoring")))
            do {
                let libraryDir = roots.syncDataURL.appendingPathComponent("Library", isDirectory: true)
                try FileManager.default.createDirectory(at: libraryDir, withIntermediateDirectories: true)

                let prev = self.readRemoteLibraryState(from: libraryDir)
                let nextRev = (prev?.revision ?? self.appliedRevision()) + 1
                let nowMs = Self.nowMilliseconds()
                let state = CloudLibraryState(
                    schemaVersion: 1,
                    mode: "builtin",
                    revision: nextRev,
                    updatedAtMs: nowMs,
                    deviceId: self.currentDeviceId(),
                    fileName: nil,
                    contentDigest: info.contentDigest,
                    songCount: info.songCount,
                    edition: info.edition,
                    version: info.version,
                    sourceURL: nil
                )
                try self.writeRemoteLibraryState(state, to: libraryDir)
                self.removeOldSnapshots(in: libraryDir, keeping: nil)
                self.saveAppliedState(revision: nextRev, updatedAtMs: nowMs)
                self.markSyncedNow()
                self.emitDemoLog("action=pushReset status=ok mode=builtin revision=\(nextRev) songs=\(info.songCount)")
            } catch {
                self.emitState(.error(LocalizedMessage("state.cloud.failed")))
                self.emitDemoLog("action=pushReset status=error error=\"\(Self.safeLogText(error.localizedDescription))\"")
            }
        }
    }

    public func pushImportedMidi(id: String) {
        workQueue.async { [weak self] in
            guard let self, let roots = self.ensureReadyCloudRoots() else { return }
            guard let pkg = ImportedSongStore.shared.exportPackage(id: id) else { return }
            do {
                let midiDir = roots.syncDataURL.appendingPathComponent("ImportedMIDI", isDirectory: true)
                try FileManager.default.createDirectory(at: midiDir, withIntermediateDirectories: true)
                let fileURL = midiDir.appendingPathComponent("\(id).pvmidi.json")
                let data = try JSONEncoder().encode(pkg)
                try self.coordinatedWrite(data: data, to: fileURL)

                self.lock.lock()
                self.localMidiHashCache[id] = pkg.contentHash
                self.lock.unlock()

                // Remove any tombstone for this song ID.
                var tombstones = self.readDeletedMidiMap()
                if tombstones.removeValue(forKey: id) != nil {
                    self.writeDeletedMidiMap(tombstones)
                }

                self.markSyncedNow()
                self.emitDemoLog("action=pushMidi status=ok id=\(id)")
            } catch {
                self.emitDemoLog("action=pushMidi status=error id=\(id) error=\"\(Self.safeLogText(error.localizedDescription))\"")
            }
        }
    }

    public func pushDeletedMidi(id: String) {
        workQueue.async { [weak self] in
            guard let self else { return }
            var tombstones = self.readDeletedMidiMap()
            tombstones[id] = Self.nowMilliseconds()
            self.writeDeletedMidiMap(tombstones)

            self.lock.lock()
            self.localMidiHashCache.removeValue(forKey: id)
            self.lock.unlock()

            if let roots = self.ensureReadyCloudRoots() {
                let fileURL = roots.syncDataURL
                    .appendingPathComponent("ImportedMIDI", isDirectory: true)
                    .appendingPathComponent("\(id).pvmidi.json")
                self.coordinatedRemove(at: fileURL)
            }
            self.markSyncedNow()
            self.emitDemoLog("action=deleteMidi status=ok id=\(id)")
        }
    }

    public func pushSettings(_ settings: VisualizerSettings) {
        let nowMs = Self.nowMilliseconds()
        UserDefaults.standard.set(nowMs, forKey: Self.settingsUpdatedAtKey)
        workQueue.async { [weak self] in
            guard let self, self.isReadyForKV() else { return }
            let envelope = CloudKVEnvelope(value: settings, updatedAtMs: nowMs)
            if let data = try? JSONEncoder().encode(envelope) {
                self.kvSetData(data, forKey: Self.kvSettingsKey)
                self.kvSynchronize()
            }
        }
    }

    public func pushLanguage(_ language: AppLanguage) {
        lock.lock()
        let defaults = UserDefaults.standard
        let previous = (defaults.object(forKey: Self.langUpdatedAtKey) as? NSNumber)?.int64Value ?? 0
        let nowMs = max(Self.nowMilliseconds(), previous + 1)
        defaults.set(language.rawValue, forKey: "pianovis.lang.v1")
        defaults.set(nowMs, forKey: Self.langUpdatedAtKey)
        lock.unlock()
        workQueue.async { [weak self] in
            guard let self, self.isReadyForKV() else { return }
            let envelope = CloudLanguagePreference(language: language, updatedAtMs: nowMs)
            if let data = try? JSONEncoder().encode(envelope) {
                self.kvSetData(data, forKey: Self.kvLangKey)
                self.kvSynchronize()
            }
        }
    }

    public func pushTheme(isDarkTheme: Bool) {
        let nowMs = Self.nowMilliseconds()
        UserDefaults.standard.set(nowMs, forKey: Self.themeUpdatedAtKey)
        workQueue.async { [weak self] in
            guard let self, self.isReadyForKV() else { return }
            let envelope = CloudKVEnvelope(value: isDarkTheme, updatedAtMs: nowMs)
            if let data = try? JSONEncoder().encode(envelope) {
                self.kvSetData(data, forKey: Self.kvThemeKey)
                self.kvSynchronize()
            }
        }
    }

    public func pushPlayCounts(_ counts: [String: Int]) {
        workQueue.async { [weak self] in
            guard let self, self.isReadyForKV() else { return }
            var merged = self.readRemotePlayCounts()
            for (songId, count) in counts where count > 0 {
                merged[songId] = max(merged[songId] ?? 0, count)
            }
            if let data = try? JSONEncoder().encode(merged) {
                self.kvSetData(data, forKey: Self.kvPlayCountsKey)
                self.kvSynchronize()
            }
        }
    }

    public func pushFavorites(_ records: [String: CloudFavoriteRecord]) {
        workQueue.async { [weak self] in
            guard let self, self.isReadyForKV() else { return }
            let merged = self.mergeFavoritesWithCloud(records)
            self.kvSynchronize()
            if merged != records {
                // 推送期间也可能收到其他设备的修改。
                self.syncKeyValues()
            }
        }
    }

    private func mergeFavoritesWithCloud(_ local: [String: CloudFavoriteRecord]) -> [String: CloudFavoriteRecord] {
        let remote = kvData(forKey: Self.kvFavoritesKey).flatMap {
            try? JSONDecoder().decode([String: CloudFavoriteRecord].self, from: $0)
        } ?? [:]
        let merged = CloudFavoriteRecord.merge(local, remote)
        if merged != remote, let data = try? JSONEncoder().encode(merged) {
            kvSetData(data, forKey: Self.kvFavoritesKey)
        }
        return merged
    }

    // MARK: - Container Setup & Observers

    private func initializeContainerAndStart() {
        #if DEBUG
        if let demoDir = Self.parseDemoCloudContainerDir() {
            let demoURL = URL(fileURLWithPath: demoDir, isDirectory: true)
            let docsURL = demoURL.appendingPathComponent("Documents", isDirectory: true)
            let syncURL = demoURL.appendingPathComponent("SyncData", isDirectory: true)
            let kvURL = demoURL.appendingPathComponent("kvstore.json")
            do {
                try FileManager.default.createDirectory(at: docsURL, withIntermediateDirectories: true)
                try FileManager.default.createDirectory(
                    at: syncURL.appendingPathComponent("Library", isDirectory: true),
                    withIntermediateDirectories: true
                )
                try FileManager.default.createDirectory(
                    at: syncURL.appendingPathComponent("ImportedMIDI", isDirectory: true),
                    withIntermediateDirectories: true
                )
            } catch {
                emitState(.error(LocalizedMessage("state.cloud.failed")))
                return
            }

            lock.lock()
            self.containerURL = demoURL
            self.documentsURL = docsURL
            self.syncDataURL = syncURL
            self.demoKVFileURL = kvURL
            self.isDemoContainer = true
            self.isAvailable = true
            lock.unlock()

            emitDemoLog("action=init mode=demo containerReady=true")
            emitState(.idle)
            runSyncPass(reason: "startup-demo")
            scheduleDemoManualSyncIfRequested()
            return
        }
        #endif

        guard probeAndInitializeRealICloudContainer() else {
            #if DEBUG
            scheduleDemoManualSyncIfRequested()
            #endif
            return
        }

        emitState(.idle)
        runSyncPass(reason: "startup")
        #if DEBUG
        scheduleDemoManualSyncIfRequested()
        #endif
    }

    private func probeAndInitializeRealICloudContainer() -> Bool {
        guard FileManager.default.ubiquityIdentityToken != nil,
              let resolvedContainer = FileManager.default.url(
                  forUbiquityContainerIdentifier: Self.containerIdentifier
              ) else {
            SongDatabase.setExternalLibraryBackupExclusion(false)
            lock.lock()
            self.isAvailable = false
            self.containerURL = nil
            self.documentsURL = nil
            self.syncDataURL = nil
            lock.unlock()
            emitState(.unavailable)
            return false
        }

        let docsURL = resolvedContainer.appendingPathComponent("Documents", isDirectory: true)
        let syncURL = resolvedContainer.appendingPathComponent("SyncData", isDirectory: true)
        try? FileManager.default.createDirectory(at: docsURL, withIntermediateDirectories: true)
        try? FileManager.default.createDirectory(
            at: syncURL.appendingPathComponent("Library", isDirectory: true),
            withIntermediateDirectories: true
        )
        try? FileManager.default.createDirectory(
            at: syncURL.appendingPathComponent("ImportedMIDI", isDirectory: true),
            withIntermediateDirectories: true
        )

        lock.lock()
        self.containerURL = resolvedContainer
        self.documentsURL = docsURL
        self.syncDataURL = syncURL
        self.isDemoContainer = false
        self.isAvailable = true
        lock.unlock()

        registerSystemObservers()
        startMetadataQuery()
        NSUbiquitousKeyValueStore.default.synchronize()
        return true
    }

    private func registerSystemObservers() {
        lock.lock()
        if observersRegistered {
            lock.unlock()
            return
        }
        observersRegistered = true
        lock.unlock()

        let center = NotificationCenter.default
        let kvObserver = center.addObserver(
            forName: NSUbiquitousKeyValueStore.didChangeExternallyNotification,
            object: NSUbiquitousKeyValueStore.default,
            queue: nil
        ) { [weak self] _ in
            self?.workQueue.async {
                guard let self else { return }
                self.syncKeyValues()
                if let roots = self.ensureReadyCloudRoots() {
                    _ = self.syncImportedMidiFiles(syncDataURL: roots.syncDataURL)
                }
            }
        }
        let idObserver = center.addObserver(
            forName: .NSUbiquityIdentityDidChange,
            object: nil,
            queue: nil
        ) { [weak self] _ in
            self?.workQueue.async {
                self?.recheckUbiquityIdentity()
            }
        }
        lock.lock()
        observers.append(kvObserver)
        observers.append(idObserver)
        lock.unlock()
    }

    private func recheckUbiquityIdentity() {
        if isDemoContainer { return }
        if FileManager.default.ubiquityIdentityToken == nil {
            SongDatabase.setExternalLibraryBackupExclusion(false)
            lock.lock()
            isAvailable = false
            containerURL = nil
            documentsURL = nil
            syncDataURL = nil
            lock.unlock()
            stopMetadataQuery()
            emitState(.unavailable)
        } else if !isAvailable {
            initializeContainerAndStart()
        } else {
            runSyncPass(reason: "identity")
        }
    }

    private func startMetadataQuery() {
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            self.lock.lock()
            if self.metadataQuery != nil {
                self.lock.unlock()
                return
            }
            self.lock.unlock()

            let query = NSMetadataQuery()
            query.searchScopes = [
                NSMetadataQueryUbiquitousDocumentsScope,
                NSMetadataQueryUbiquitousDataScope,
            ]
            query.predicate = NSPredicate(value: true)
            query.notificationBatchingInterval = 1.0

            let center = NotificationCenter.default
            let gatherObserver = center.addObserver(
                forName: .NSMetadataQueryDidFinishGathering,
                object: query,
                queue: nil
            ) { [weak self] _ in
                self?.handleMetadataQueryNotification(query)
            }
            let updateObserver = center.addObserver(
                forName: .NSMetadataQueryDidUpdate,
                object: query,
                queue: nil
            ) { [weak self] _ in
                self?.handleMetadataQueryNotification(query)
            }

            self.lock.lock()
            self.metadataQuery = query
            self.metadataObservers.append(gatherObserver)
            self.metadataObservers.append(updateObserver)
            self.lock.unlock()

            query.start()
        }
    }

    private func stopMetadataQuery() {
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            self.lock.lock()
            let query = self.metadataQuery
            let oldObservers = self.metadataObservers
            self.metadataQuery = nil
            self.metadataObservers.removeAll()
            self.lock.unlock()
            query?.stop()
            for obs in oldObservers {
                NotificationCenter.default.removeObserver(obs)
            }
        }
    }

    private func handleMetadataQueryNotification(_ query: NSMetadataQuery) {
        query.disableUpdates()
        var pendingProgress: Double?
        let count = query.resultCount
        var totalSize: Double = 0
        var downloadedSize: Double = 0

        for idx in 0..<count {
            guard let item = query.result(at: idx) as? NSMetadataItem else { continue }
            guard let fileURL = item.value(forAttribute: NSMetadataItemURLKey) as? URL else { continue }
            let status = item.value(forAttribute: NSMetadataUbiquitousItemDownloadingStatusKey) as? String
            if status != NSMetadataUbiquitousItemDownloadingStatusCurrent {
                try? FileManager.default.startDownloadingUbiquitousItem(at: fileURL)
                let size = (item.value(forAttribute: NSMetadataItemFSSizeKey) as? NSNumber)?.doubleValue ?? 0
                let pct = (item.value(forAttribute: NSMetadataUbiquitousItemPercentDownloadedKey) as? NSNumber)?.doubleValue ?? 0
                totalSize += max(size, 1)
                downloadedSize += max(size, 1) * max(0, min(100, pct)) / 100.0
            }
        }
        if totalSize > 0 {
            pendingProgress = max(0, min(1, downloadedSize / totalSize))
        }
        query.enableUpdates()

        if let pendingProgress, pendingProgress < 0.999 {
            emitState(.syncing(
                progress: pendingProgress,
                message: LocalizedMessage("state.cloud.downloading")
            ))
        }

        workQueue.async { [weak self] in
            self?.runSyncPass(reason: "metadata")
        }
    }

    // MARK: - Full Sync Pass

    private func runSyncPass(reason: String) {
        let isManual = (reason == "manual")
        let startTime = CFAbsoluteTimeGetCurrent()

        lock.lock()
        let currentlyAvailable = isAvailable
        let currentlyDemo = isDemoContainer
        if isSyncPassRunning {
            pendingFollowUpSync = true
            if isManual {
                pendingFollowUpIsManual = true
            }
            lock.unlock()
            return
        }
        if !currentlyAvailable && !isManual {
            lock.unlock()
            return
        }
        isSyncPassRunning = true
        pendingFollowUpSync = false
        pendingFollowUpIsManual = false
        lock.unlock()

        defer {
            lock.lock()
            let runAgain = pendingFollowUpSync
            let runAgainManual = pendingFollowUpIsManual
            pendingFollowUpSync = false
            pendingFollowUpIsManual = false
            isSyncPassRunning = false
            lock.unlock()
            if runAgain {
                workQueue.async { [weak self] in
                    self?.runSyncPass(reason: runAgainManual ? "manual" : "followup")
                }
            }
        }

        if !currentlyAvailable {
            emitState(.syncing(progress: nil, message: LocalizedMessage("state.cloud.checkingDrive")))
            let recovered = !currentlyDemo && probeAndInitializeRealICloudContainer()
            if !recovered {
                ensureMinimumManualSyncDuration(startTime: startTime)
                emitState(.unavailable)
                callbacks?.onManualSyncCompleted(LocalizedMessage("state.cloud.unavailable"), true)
                emitDemoLog("action=manualSync status=unavailable")
                return
            }
        }

        guard let roots = ensureReadyCloudRoots() else {
            if isManual {
                ensureMinimumManualSyncDuration(startTime: startTime)
                emitState(.unavailable)
                callbacks?.onManualSyncCompleted(LocalizedMessage("state.cloud.unavailable"), true)
                emitDemoLog("action=manualSync status=unavailable")
            }
            return
        }

        emitState(.syncing(progress: nil, message: LocalizedMessage("state.cloud.syncing")))

        if isManual && !isDemoContainer {
            NSUbiquitousKeyValueStore.default.synchronize()
        }

        var hadError: String?
        var externalOutcome: ExternalLibrarySyncOutcome = .none
        var pendingDownloads: [String] = []

        syncKeyValues()

        let migrationOutcome = migrateLegacyPublicSyncDataIfNeeded(
            docsURL: roots.docsURL,
            syncDataURL: roots.syncDataURL
        )
        for fileName in migrationOutcome.pendingDownloads {
            Self.appendUnique(fileName, to: &pendingDownloads)
        }

        do {
            if isSyncExternalLibraryEnabled {
                externalOutcome = try syncExternalLibrary(syncDataURL: roots.syncDataURL)
                if case .waitingDownload(let fileName) = externalOutcome {
                    Self.appendUnique(fileName, to: &pendingDownloads)
                }
            }
        } catch {
            hadError = error.localizedDescription
            emitDemoLog("action=syncLibrary status=error reason=\(reason) error=\"\(Self.safeLogText(error.localizedDescription))\"")
        }

        let midiOutcome = syncImportedMidiFiles(syncDataURL: roots.syncDataURL)
        for fileName in midiOutcome.pendingDownloads {
            Self.appendUnique(fileName, to: &pendingDownloads)
        }

        let dropOutcome = scanUserDroppedFiles(docsURL: roots.docsURL, syncDataURL: roots.syncDataURL)
        for fileName in dropOutcome.pendingDownloads {
            Self.appendUnique(fileName, to: &pendingDownloads)
        }
        if hadError == nil, let dropError = dropOutcome.lastError {
            hadError = dropError
        }

        if isManual {
            ensureMinimumManualSyncDuration(startTime: startTime)
        }

        if !pendingDownloads.isEmpty {
            pendingDownloadRetryWorkItem?.cancel()
            pendingDownloadRetryWorkItem = nil

            if isManual {
                pendingDownloadRetryCount = 0
                pendingDownloadOriginWasManual = true
            }

            let fileNames = pendingDownloads.prefix(2).joined(separator: ", ")
                + (pendingDownloads.count > 2 ? " … (+\(pendingDownloads.count - 2))" : "")
            let timeText = Self.formatTimeHMS(Date())

            if pendingDownloadRetryCount < Self.maxPendingDownloadRetries {
                pendingDownloadRetryCount += 1
                let retryItem = DispatchWorkItem { [weak self] in
                    self?.runSyncPass(reason: "download-retry")
                }
                pendingDownloadRetryWorkItem = retryItem
                workQueue.asyncAfter(deadline: .now() + Self.pendingDownloadRetryDelaySec, execute: retryItem)

                emitState(.syncing(
                    progress: nil,
                    message: LocalizedMessage("state.cloud.downloadingFiles", ["files": fileNames])
                ))
                if isManual {
                    callbacks?.onManualSyncCompleted(LocalizedMessage("state.cloud.downloadRequested", ["files": fileNames, "time": timeText]), false)
                    emitDemoLog("action=manualSync status=downloading files=\(pendingDownloads.joined(separator: ","))")
                }
            } else {
                let notifyManual = isManual || pendingDownloadOriginWasManual
                pendingDownloadRetryCount = 0
                pendingDownloadOriginWasManual = false
                if let lastDate = lastSyncDate {
                    emitState(.synced(lastDate))
                } else {
                    emitState(.idle)
                }
                if notifyManual {
                    callbacks?.onManualSyncCompleted(LocalizedMessage("state.cloud.downloadDeferred", ["files": fileNames, "time": timeText]), false)
                    emitDemoLog("action=manualSync status=downloadingDeferred files=\(pendingDownloads.joined(separator: ","))")
                }
            }
            return
        }

        pendingDownloadRetryWorkItem?.cancel()
        pendingDownloadRetryWorkItem = nil
        pendingDownloadRetryCount = 0
        let notifyManual = isManual || (reason == "download-retry" && pendingDownloadOriginWasManual)
        pendingDownloadOriginWasManual = false

        if let hadError {
            emitState(.error(LocalizedMessage("state.cloud.failed")))
            if notifyManual {
                callbacks?.onManualSyncCompleted(LocalizedMessage("state.cloud.failed"), true)
                emitDemoLog("action=manualSync status=error error=\"\(Self.safeLogText(hadError))\"")
            }
            return
        }

        let syncedDate = markSyncedNow()
        if notifyManual {
            let timeText = Self.formatTimeHMS(syncedDate)
            let message = Self.buildManualSyncSummary(
                externalOutcome: externalOutcome,
                midiOutcome: midiOutcome,
                dropOutcome: dropOutcome,
                timeText: timeText
            )
            callbacks?.onManualSyncCompleted(message, false)
            emitDemoLog(
                "action=manualSync status=ok droppedLibs=\(dropOutcome.importedLibraries.count) droppedMidi=\(dropOutcome.importedMidiCount) midiPulled=\(midiOutcome.pulledCount) midiPushed=\(midiOutcome.pushedCount) summary=\"\(Self.safeLogText(message.text(language: .english)))\""
            )
        }
    }

    // MARK: - Legacy Public Directory Migration (Documents -> private SyncData)

    private func migrateLegacyPublicSyncDataIfNeeded(docsURL: URL, syncDataURL: URL) -> LegacyMigrationOutcome {
        var outcome = LegacyMigrationOutcome()
        let fm = FileManager.default

        let legacyLibraryDir = docsURL.appendingPathComponent("Library", isDirectory: true)
        let privateLibraryDir = syncDataURL.appendingPathComponent("Library", isDirectory: true)
        try? fm.createDirectory(at: privateLibraryDir, withIntermediateDirectories: true)

        if fm.fileExists(atPath: legacyLibraryDir.path) {
            let items = (try? fm.contentsOfDirectory(
                at: legacyLibraryDir,
                includingPropertiesForKeys: [.isRegularFileKey],
                options: []
            )) ?? []

            // Migrate managed SQLite snapshots first before moving library-state.json.
            var snapshotItems: [URL] = []
            var stateItems: [URL] = []
            for url in items {
                let name = url.lastPathComponent
                if name.hasSuffix(".icloud") {
                    guard let logical = Self.logicalFileNameFromICloudStub(name) else { continue }
                    if logical == Self.stateFileName {
                        stateItems.append(url)
                    } else if logical.hasPrefix(Self.snapshotPrefix) && logical.hasSuffix(".sqlite") {
                        snapshotItems.append(url)
                    }
                } else if name == Self.stateFileName {
                    stateItems.append(url)
                } else if name.hasPrefix(Self.snapshotPrefix) && name.hasSuffix(".sqlite") {
                    snapshotItems.append(url)
                }
            }

            for url in snapshotItems {
                let name = url.lastPathComponent
                if name.hasSuffix(".icloud") {
                    guard let logical = Self.logicalFileNameFromICloudStub(name) else { continue }
                    let logicalURL = legacyLibraryDir.appendingPathComponent(logical)
                    requestUbiquitousDownload(logicalURL: logicalURL, stubURL: url)
                    Self.appendUnique(logical, to: &outcome.pendingDownloads)
                    continue
                }
                let dstURL = privateLibraryDir.appendingPathComponent(name)
                if !fm.fileExists(atPath: dstURL.path) {
                    guard ensureUbiquitousFileDownloaded(at: url) else {
                        Self.appendUnique(name, to: &outcome.pendingDownloads)
                        continue
                    }
                    let tempURL = fm.temporaryDirectory.appendingPathComponent("pianovis-migrate-\(UUID().uuidString).sqlite")
                    defer { try? fm.removeItem(at: tempURL) }
                    do {
                        try coordinatedReadCopy(from: url, to: tempURL)
                        try coordinatedCopy(from: tempURL, to: dstURL)
                        outcome.movedSnapshotCount += 1
                    } catch {
                        emitDemoLog("action=migrateLegacy status=error file=\(name) error=\"\(Self.safeLogText(error.localizedDescription))\"")
                        continue
                    }
                }
                if fm.fileExists(atPath: dstURL.path) {
                    coordinatedRemove(at: url)
                    outcome.removedLegacyFiles += 1
                    emitDemoLog("action=migrateLegacy direction=moveSnapshot file=\(name)")
                }
            }

            for url in stateItems {
                let name = url.lastPathComponent
                if name.hasSuffix(".icloud") {
                    guard let logical = Self.logicalFileNameFromICloudStub(name) else { continue }
                    let logicalURL = legacyLibraryDir.appendingPathComponent(logical)
                    requestUbiquitousDownload(logicalURL: logicalURL, stubURL: url)
                    Self.appendUnique(logical, to: &outcome.pendingDownloads)
                    continue
                }
                let dstURL = privateLibraryDir.appendingPathComponent(Self.stateFileName)
                if !fm.fileExists(atPath: dstURL.path) {
                    guard ensureUbiquitousFileDownloaded(at: url) else {
                        Self.appendUnique(Self.stateFileName, to: &outcome.pendingDownloads)
                        continue
                    }
                    guard let data = try? coordinatedRead(from: url) else { continue }
                    if let legacyState = try? JSONDecoder().decode(CloudLibraryState.self, from: data),
                       let snapName = legacyState.fileName,
                       !snapName.isEmpty {
                        let privateSnapURL = privateLibraryDir.appendingPathComponent(snapName)
                        if !fm.fileExists(atPath: privateSnapURL.path) {
                            // Keep legacy state until its referenced snapshot is safely migrated.
                            continue
                        }
                    }
                    do {
                        try coordinatedWrite(data: data, to: dstURL)
                    } catch {
                        emitDemoLog("action=migrateLegacy status=error file=\(Self.stateFileName) error=\"\(Self.safeLogText(error.localizedDescription))\"")
                        continue
                    }
                }
                if fm.fileExists(atPath: dstURL.path) {
                    coordinatedRemove(at: url)
                    outcome.removedLegacyFiles += 1
                    emitDemoLog("action=migrateLegacy direction=moveState file=\(Self.stateFileName)")
                }
            }

            removeLegacyDirectoryIfEmpty(legacyLibraryDir)
        }

        let legacyMidiDir = docsURL.appendingPathComponent("ImportedMIDI", isDirectory: true)
        let privateMidiDir = syncDataURL.appendingPathComponent("ImportedMIDI", isDirectory: true)
        try? fm.createDirectory(at: privateMidiDir, withIntermediateDirectories: true)

        if fm.fileExists(atPath: legacyMidiDir.path) {
            let items = (try? fm.contentsOfDirectory(
                at: legacyMidiDir,
                includingPropertiesForKeys: [.isRegularFileKey],
                options: []
            )) ?? []

            for url in items {
                let name = url.lastPathComponent
                if name.hasSuffix(".icloud") {
                    guard let logical = Self.logicalFileNameFromICloudStub(name),
                          logical.hasSuffix(".pvmidi.json") else {
                        continue
                    }
                    let logicalURL = legacyMidiDir.appendingPathComponent(logical)
                    requestUbiquitousDownload(logicalURL: logicalURL, stubURL: url)
                    Self.appendUnique(logical, to: &outcome.pendingDownloads)
                    continue
                }
                guard !name.hasPrefix("."), name.hasSuffix(".pvmidi.json") else { continue }
                let dstURL = privateMidiDir.appendingPathComponent(name)
                if !fm.fileExists(atPath: dstURL.path) {
                    guard ensureUbiquitousFileDownloaded(at: url) else {
                        Self.appendUnique(name, to: &outcome.pendingDownloads)
                        continue
                    }
                    guard let data = try? coordinatedRead(from: url) else { continue }
                    do {
                        try coordinatedWrite(data: data, to: dstURL)
                        outcome.movedMidiCount += 1
                    } catch {
                        emitDemoLog("action=migrateLegacy status=error file=\(name) error=\"\(Self.safeLogText(error.localizedDescription))\"")
                        continue
                    }
                }
                if fm.fileExists(atPath: dstURL.path) {
                    coordinatedRemove(at: url)
                    outcome.removedLegacyFiles += 1
                    emitDemoLog("action=migrateLegacy direction=moveMidi file=\(name)")
                }
            }

            removeLegacyDirectoryIfEmpty(legacyMidiDir)
        }

        if outcome.movedSnapshotCount > 0 || outcome.movedMidiCount > 0 || outcome.removedLegacyFiles > 0 {
            emitDemoLog("action=migrateLegacy status=ok movedSnapshots=\(outcome.movedSnapshotCount) movedMidi=\(outcome.movedMidiCount) removedLegacy=\(outcome.removedLegacyFiles)")
        }
        return outcome
    }

    // MARK: - External SQLite Snapshot Sync

    private func syncExternalLibrary(syncDataURL: URL) throws -> ExternalLibrarySyncOutcome {
        let libraryDir = syncDataURL.appendingPathComponent("Library", isDirectory: true)
        try FileManager.default.createDirectory(at: libraryDir, withIntermediateDirectories: true)

        let stateURL = libraryDir.appendingPathComponent(Self.stateFileName)
        let stateStubURL = libraryDir.appendingPathComponent(".\(Self.stateFileName).icloud")
        if !isDemoContainer,
           !FileManager.default.fileExists(atPath: stateURL.path),
           FileManager.default.fileExists(atPath: stateStubURL.path) {
            requestUbiquitousDownload(logicalURL: stateURL, stubURL: stateStubURL)
            emitDemoLog("action=syncLibrary direction=waitingDownload file=\(Self.stateFileName)")
            return .waitingDownload(fileName: Self.stateFileName)
        }

        resolveConflictsIfNeeded(at: stateURL)

        let localInfo = try? SongDatabase.shared.loadLibraryInfo()
        let remoteState = readRemoteLibraryState(from: libraryDir)
        let localAppliedUpdatedAt = appliedUpdatedAtMs()
        let localAppliedRev = appliedRevision()

        // Case 1: Remote has no state yet -> upload local external library if present.
        guard let remote = remoteState else {
            if let localInfo, localInfo.isExternalLibrary {
                try uploadExternalLibrarySnapshot(
                    syncDataURL: syncDataURL,
                    localDBURL: SongDatabase.externalLibraryDatabaseURL(),
                    info: localInfo,
                    sourceURL: localInfo.packs.first?.sourceURL
                )
                SongDatabase.setExternalLibraryBackupExclusion(true)
                emitDemoLog("action=syncLibrary direction=upload reason=remoteEmpty songs=\(localInfo.songCount)")
                return .uploaded(songCount: localInfo.songCount, packNameZh: localInfo.nameZh, packNameEn: localInfo.nameEn)
            }
            return .none
        }

        // Case 2: Fresh device (no external library locally and never explicitly reset) + remote has external library.
        if (localInfo?.isExternalLibrary != true), localAppliedUpdatedAt == 0, remote.mode == "external" {
            return try pullExternalLibrarySnapshot(libraryDir: libraryDir, remote: remote)
        }

        // Case 3: Remote asks for external library.
        if remote.mode == "external" {
            if let localInfo,
               localInfo.isExternalLibrary,
               let remoteDigest = remote.contentDigest,
               !remoteDigest.isEmpty,
               localInfo.contentDigest == remoteDigest {
                saveAppliedState(revision: max(localAppliedRev, remote.revision), updatedAtMs: max(localAppliedUpdatedAt, remote.updatedAtMs))
                SongDatabase.setExternalLibraryBackupExclusion(true)
                emitDemoLog("action=syncLibrary direction=noop reason=digestMatch songs=\(localInfo.songCount)")
                return .none
            }

            // If remote state is newer (or local has no external library while remote does), pull it.
            if remote.updatedAtMs > localAppliedUpdatedAt || remote.revision > localAppliedRev || (localInfo?.isExternalLibrary != true && localAppliedUpdatedAt == 0) {
                return try pullExternalLibrarySnapshot(libraryDir: libraryDir, remote: remote)
            }

            // Otherwise local external library is newer — upload it.
            if let localInfo, localInfo.isExternalLibrary {
                try uploadExternalLibrarySnapshot(
                    syncDataURL: syncDataURL,
                    localDBURL: SongDatabase.externalLibraryDatabaseURL(),
                    info: localInfo,
                    sourceURL: localInfo.packs.first?.sourceURL
                )
                SongDatabase.setExternalLibraryBackupExclusion(true)
                emitDemoLog("action=syncLibrary direction=upload reason=localNewer songs=\(localInfo.songCount)")
                return .uploaded(songCount: localInfo.songCount, packNameZh: localInfo.nameZh, packNameEn: localInfo.nameEn)
            }
            return .none
        }

        // Case 4: Remote explicitly switched back to built-in library.
        if remote.mode == "builtin" {
            if (localInfo?.isExternalLibrary == true),
               (remote.updatedAtMs > localAppliedUpdatedAt || remote.revision > localAppliedRev) {
                try LibraryManager.shared.removeExternalLibraryOnly()
                SongDatabase.setExternalLibraryBackupExclusion(false)
                saveAppliedState(revision: remote.revision, updatedAtMs: remote.updatedAtMs)
                callbacks?.onBuiltInLibrarySynced()
                emitDemoLog("action=syncLibrary direction=pullReset songs=\(remote.songCount) revision=\(remote.revision)")
                return .resetToBuiltIn(songCount: remote.songCount)
            } else {
                saveAppliedState(revision: max(localAppliedRev, remote.revision), updatedAtMs: max(localAppliedUpdatedAt, remote.updatedAtMs))
                SongDatabase.setExternalLibraryBackupExclusion(false)
            }
        }
        return .none
    }

    @discardableResult
    private func uploadExternalLibrarySnapshot(
        syncDataURL: URL,
        localDBURL: URL,
        info: LibraryInfo,
        sourceURL: String?
    ) throws -> String? {
        guard FileManager.default.fileExists(atPath: localDBURL.path) else { return nil }

        let libraryDir = syncDataURL.appendingPathComponent("Library", isDirectory: true)
        try FileManager.default.createDirectory(at: libraryDir, withIntermediateDirectories: true)

        let digestPrefix = String(info.contentDigest.prefix(12))
        let safePrefix = digestPrefix.isEmpty ? String(info.songCount) : digestPrefix
        let snapshotName = "\(Self.snapshotPrefix)\(safePrefix).sqlite"
        let snapshotURL = libraryDir.appendingPathComponent(snapshotName)

        // Stage a clean single-file SQLite copy without sidecars before uploading.
        let stageURL = FileManager.default.temporaryDirectory
            .appendingPathComponent("pianovis-cloud-stage-\(UUID().uuidString).sqlite")
        defer {
            try? FileManager.default.removeItem(at: stageURL)
            for suffix in ["-wal", "-shm", "-journal"] {
                try? FileManager.default.removeItem(atPath: stageURL.path + suffix)
            }
        }
        try FileManager.default.copyItem(at: localDBURL, to: stageURL)
        Self.checkpointAndSwitchToDeleteJournalMode(at: stageURL)

        if !FileManager.default.fileExists(atPath: snapshotURL.path) {
            try coordinatedCopy(from: stageURL, to: snapshotURL)
        } else {
            let localSize = (try? FileManager.default.attributesOfItem(atPath: stageURL.path)[.size] as? NSNumber)?.int64Value ?? 0
            let remoteSize = (try? FileManager.default.attributesOfItem(atPath: snapshotURL.path)[.size] as? NSNumber)?.int64Value ?? -1
            if localSize != remoteSize {
                try coordinatedCopy(from: stageURL, to: snapshotURL)
            }
        }

        let prev = readRemoteLibraryState(from: libraryDir)
        let nextRev = (prev?.revision ?? appliedRevision()) + 1
        let nowMs = Self.nowMilliseconds()
        let nextState = CloudLibraryState(
            schemaVersion: 1,
            mode: "external",
            revision: nextRev,
            updatedAtMs: nowMs,
            deviceId: currentDeviceId(),
            fileName: snapshotName,
            contentDigest: info.contentDigest,
            songCount: info.songCount,
            edition: info.edition,
            version: info.version,
            sourceURL: sourceURL
        )
        try writeRemoteLibraryState(nextState, to: libraryDir)
        removeOldSnapshots(in: libraryDir, keeping: snapshotName)
        saveAppliedState(revision: nextRev, updatedAtMs: nowMs)
        return snapshotName
    }

    private func pullExternalLibrarySnapshot(libraryDir: URL, remote: CloudLibraryState) throws -> ExternalLibrarySyncOutcome {
        guard let fileName = remote.fileName, !fileName.isEmpty else { return .none }
        let remoteFileURL = libraryDir.appendingPathComponent(fileName)

        guard ensureUbiquitousFileDownloaded(at: remoteFileURL) else {
            emitState(.syncing(progress: 0.1, message: LocalizedMessage("state.cloud.waiting")))
            emitDemoLog("action=syncLibrary direction=waitingDownload file=\(fileName)")
            return .waitingDownload(fileName: fileName)
        }

        emitState(.syncing(progress: 0.7, message: LocalizedMessage("state.cloud.installing")))

        let tempCopyURL = FileManager.default.temporaryDirectory
            .appendingPathComponent("pianovis-cloud-pull-\(UUID().uuidString).sqlite")
        defer { try? FileManager.default.removeItem(at: tempCopyURL) }

        try coordinatedReadCopy(from: remoteFileURL, to: tempCopyURL)
        let result = try LibraryManager.shared.installSyncedSnapshot(from: tempCopyURL, sourceURL: remote.sourceURL)
        SongDatabase.setExternalLibraryBackupExclusion(true)
        saveAppliedState(revision: remote.revision, updatedAtMs: remote.updatedAtMs)
        callbacks?.onExternalLibrarySynced(result)
        emitDemoLog("action=syncLibrary direction=pull status=ok songs=\(result.totalSongCount) revision=\(remote.revision)")
        return .pulled(result)
    }

    // MARK: - Imported MIDI Sync

    private func syncImportedMidiFiles(syncDataURL: URL) -> MidiSyncOutcome {
        var outcome = MidiSyncOutcome()
        let midiDir = syncDataURL.appendingPathComponent("ImportedMIDI", isDirectory: true)
        try? FileManager.default.createDirectory(at: midiDir, withIntermediateDirectories: true)

        var tombstones = readDeletedMidiMap()
        var changedLocal = false
        let localEntries = ImportedSongStore.shared.loadEntries()
        let localById = Dictionary(uniqueKeysWithValues: localEntries.map { ($0.id, $0) })

        // 1. Apply remote tombstones first.
        for (songId, deletedAtMs) in tombstones {
            if let local = localById[songId],
               let pkg = ImportedSongStore.shared.exportPackage(id: songId),
               deletedAtMs >= pkg.updatedAtMs {
                ImportedSongStore.shared.deleteFromCloud(id: songId)
                changedLocal = true
                outcome.deletedLocalCount += 1
                emitDemoLog("action=syncMidi direction=deleteLocal id=\(local.id)")
            }
        }

        // 2. Scan remote .pvmidi.json packages (include hidden files so evicted .icloud stubs are visible).
        var remotePackageIds: Set<String> = []
        let remoteURLs = (try? FileManager.default.contentsOfDirectory(
            at: midiDir,
            includingPropertiesForKeys: [.isRegularFileKey, .contentModificationDateKey],
            options: []
        )) ?? []

        for fileURL in remoteURLs {
            let name = fileURL.lastPathComponent
            if name.hasSuffix(".icloud") {
                guard let logicalName = Self.logicalFileNameFromICloudStub(name),
                      logicalName.hasSuffix(".pvmidi.json") else {
                    continue
                }
                let logicalURL = midiDir.appendingPathComponent(logicalName)
                requestUbiquitousDownload(logicalURL: logicalURL, stubURL: fileURL)
                Self.appendUnique(logicalName, to: &outcome.pendingDownloads)
                emitDemoLog("action=syncMidi direction=downloadRequested file=\(logicalName)")
                continue
            }
            if name.hasPrefix(".") { continue }
            guard name.hasSuffix(".pvmidi.json") else { continue }
            resolveConflictsIfNeeded(at: fileURL)
            guard ensureUbiquitousFileDownloaded(at: fileURL) else {
                Self.appendUnique(name, to: &outcome.pendingDownloads)
                continue
            }
            guard let data = try? coordinatedRead(from: fileURL),
                  let remotePkg = try? JSONDecoder().decode(CloudMidiPackage.self, from: data) else {
                continue
            }
            remotePackageIds.insert(remotePkg.id)

            if let deletedAtMs = tombstones[remotePkg.id], deletedAtMs >= remotePkg.updatedAtMs {
                coordinatedRemove(at: fileURL)
                continue
            }

            if let localPkg = ImportedSongStore.shared.exportPackage(id: remotePkg.id) {
                if localPkg.contentHash == remotePkg.contentHash {
                    lock.lock()
                    localMidiHashCache[remotePkg.id] = remotePkg.contentHash
                    lock.unlock()
                    continue
                }
                if remotePkg.updatedAtMs > localPkg.updatedAtMs {
                    try? ImportedSongStore.shared.saveFromCloud(remotePkg)
                    tombstones.removeValue(forKey: remotePkg.id)
                    changedLocal = true
                    outcome.pulledCount += 1
                    emitDemoLog("action=syncMidi direction=pullUpdate id=\(remotePkg.id)")
                } else {
                    if let updatedData = try? JSONEncoder().encode(localPkg) {
                        try? coordinatedWrite(data: updatedData, to: fileURL)
                        outcome.pushedCount += 1
                    }
                }
            } else {
                try? ImportedSongStore.shared.saveFromCloud(remotePkg)
                tombstones.removeValue(forKey: remotePkg.id)
                changedLocal = true
                outcome.pulledCount += 1
                emitDemoLog("action=syncMidi direction=pullNew id=\(remotePkg.id)")
            }
        }

        // 3. Push local imported MIDIs not yet in cloud.
        let latestLocalIds = ImportedSongStore.shared.allSongIds()
        for songId in latestLocalIds where !remotePackageIds.contains(songId) {
            if tombstones[songId] != nil { continue }
            guard let pkg = ImportedSongStore.shared.exportPackage(id: songId),
                  let data = try? JSONEncoder().encode(pkg) else { continue }
            let targetURL = midiDir.appendingPathComponent("\(songId).pvmidi.json")
            if (try? coordinatedWrite(data: data, to: targetURL)) != nil {
                lock.lock()
                localMidiHashCache[songId] = pkg.contentHash
                lock.unlock()
                outcome.pushedCount += 1
                emitDemoLog("action=syncMidi direction=pushNew id=\(songId)")
            }
        }

        writeDeletedMidiMap(tombstones)
        if changedLocal {
            callbacks?.onImportedMidiChanged()
        }
        return outcome
    }

    // MARK: - Drop-in Files inside iCloud Drive ("Files -> iCloud Drive -> PianoVis")

    private func scanUserDroppedFiles(docsURL: URL, syncDataURL: URL) -> DropScanOutcome {
        var outcome = DropScanOutcome()
        let fm = FileManager.default
        let legacyLibraryDir = docsURL.appendingPathComponent("Library", isDirectory: true)
        let legacyMidiDir = docsURL.appendingPathComponent("ImportedMIDI", isDirectory: true)
        var scanDirs = [docsURL]
        if fm.fileExists(atPath: legacyLibraryDir.path) {
            scanDirs.append(legacyLibraryDir)
        }
        if fm.fileExists(atPath: legacyMidiDir.path) {
            scanDirs.append(legacyMidiDir)
        }
        let privateLibraryDir = syncDataURL.appendingPathComponent("Library", isDirectory: true)
        let docsStdPath = docsURL.standardizedFileURL.path
        var seen = readDropFingerprints()
        var seenChanged = false
        var midiChanged = false

        for dir in scanDirs {
            let items = (try? fm.contentsOfDirectory(
                at: dir,
                includingPropertiesForKeys: [.isRegularFileKey, .fileSizeKey, .contentModificationDateKey],
                options: []
            )) ?? []

            for url in items {
                let name = url.lastPathComponent
                if name.hasSuffix(".icloud") {
                    guard let logicalName = Self.logicalFileNameFromICloudStub(name) else { continue }
                    if Self.shouldSkipDroppedFileName(logicalName) { continue }
                    let logicalExt = (logicalName as NSString).pathExtension.lowercased()
                    guard logicalExt == "mid" || logicalExt == "midi" || LibraryManager.supportedLibraryExtensions.contains(logicalExt) else { continue }
                    let logicalURL = dir.appendingPathComponent(logicalName)
                    requestUbiquitousDownload(logicalURL: logicalURL, stubURL: url)
                    Self.appendUnique(logicalName, to: &outcome.pendingDownloads)
                    emitDemoLog("action=dropDownloadRequested file=\(logicalName)")
                    continue
                }
                if name.hasPrefix(".") { continue }
                if Self.shouldSkipDroppedFileName(name) { continue }

                let ext = url.pathExtension.lowercased()
                guard ext == "mid" || ext == "midi" || LibraryManager.supportedLibraryExtensions.contains(ext) else { continue }
                guard let values = try? url.resourceValues(forKeys: [.isRegularFileKey, .fileSizeKey, .contentModificationDateKey]),
                      values.isRegularFile == true else {
                    continue
                }
                let relativePath = url.standardizedFileURL.path.replacingOccurrences(of: docsStdPath, with: "")
                let fp = DropFileFingerprint(
                    fileName: relativePath,
                    sizeBytes: Int64(values.fileSize ?? 0),
                    modifiedAtMs: Int64(((values.contentModificationDate?.timeIntervalSince1970 ?? 0) * 1000).rounded())
                )
                if seen.contains(fp) {
                    if LibraryManager.supportedLibraryExtensions.contains(ext),
                       isSyncExternalLibraryEnabled,
                       let remoteState = readRemoteLibraryState(from: privateLibraryDir),
                       remoteState.mode == "external",
                       let remoteDigest = remoteState.contentDigest,
                       !remoteDigest.isEmpty,
                       let snapName = remoteState.fileName,
                       !snapName.isEmpty,
                       fm.fileExists(atPath: privateLibraryDir.appendingPathComponent(snapName).path),
                       ensureUbiquitousFileDownloaded(at: url) {
                        let tempCheckURL = fm.temporaryDirectory
                            .appendingPathComponent("pianovis-dedup-\(UUID().uuidString).sqlite")
                        defer { try? fm.removeItem(at: tempCheckURL) }
                        if (try? coordinatedReadCopy(from: url, to: tempCheckURL)) != nil,
                           let droppedInfo = try? SongDatabase(databaseURL: tempCheckURL).loadLibraryInfo(),
                           !droppedInfo.contentDigest.isEmpty,
                           droppedInfo.contentDigest == remoteDigest {
                            coordinatedRemove(at: url)
                            seen.removeAll { $0 == fp }
                            seenChanged = true
                            outcome.deduplicatedDropCount += 1
                            emitDemoLog("action=dropDedup status=removed file=\(name) digest=\(droppedInfo.contentDigest.prefix(12))")
                        }
                    }
                    continue
                }
                guard ensureUbiquitousFileDownloaded(at: url) else {
                    Self.appendUnique(name, to: &outcome.pendingDownloads)
                    continue
                }

                if ext == "mid" || ext == "midi" {
                    let tempURL = fm.temporaryDirectory
                        .appendingPathComponent("pianovis-drop-\(UUID().uuidString).\(ext)")
                    defer { try? fm.removeItem(at: tempURL) }
                    do {
                        try coordinatedReadCopy(from: url, to: tempURL)
                        let data = try Data(contentsOf: tempURL)
                        let parsed = try MidiFileParser.parse(data: data, fileName: name)
                        try ImportedSongStore.shared.save(parsed)
                        midiChanged = true
                        outcome.importedMidiCount += 1
                        pushImportedMidi(id: parsed.entry.id)
                        seen.append(fp)
                        seenChanged = true
                        emitDemoLog("action=dropImportMidi status=ok file=\(name) id=\(parsed.entry.id)")
                    } catch {
                        outcome.lastError = error.localizedDescription
                        emitDemoLog("action=dropImportMidi status=error file=\(name) error=\"\(Self.safeLogText(error.localizedDescription))\"")
                    }
                } else {
                    let tempURL = fm.temporaryDirectory
                        .appendingPathComponent("pianovis-drop-\(UUID().uuidString).sqlite")
                    defer { try? fm.removeItem(at: tempURL) }
                    do {
                        try coordinatedReadCopy(from: url, to: tempURL)
                        let result = try LibraryManager.shared.importLocalFile(from: tempURL, mode: .auto, sourceURL: nil)
                        var uploaded = false
                        var deduplicated = false
                        if isSyncExternalLibraryEnabled,
                           let info = try? SongDatabase.shared.loadLibraryInfo() {
                            do {
                                if let snapshotName = try uploadExternalLibrarySnapshot(
                                    syncDataURL: syncDataURL,
                                    localDBURL: SongDatabase.externalLibraryDatabaseURL(),
                                    info: info,
                                    sourceURL: nil
                                ) {
                                    SongDatabase.setExternalLibraryBackupExclusion(true)
                                    uploaded = true
                                    let snapshotURL = privateLibraryDir.appendingPathComponent(snapshotName)
                                    if fm.fileExists(atPath: snapshotURL.path) {
                                        coordinatedRemove(at: url)
                                        deduplicated = true
                                        outcome.deduplicatedDropCount += 1
                                    }
                                }
                            } catch {
                                emitDemoLog("action=dropUploadSnapshot status=error file=\(name) error=\"\(Self.safeLogText(error.localizedDescription))\"")
                            }
                        }
                        callbacks?.onExternalLibrarySynced(result)
                        if !deduplicated {
                            seen.append(fp)
                            seenChanged = true
                        }
                        outcome.importedLibraries.append(result)
                        emitDemoLog("action=dropImportLibrary status=ok file=\(name) total=\(result.totalSongCount) uploaded=\(uploaded) deduplicated=\(deduplicated)")
                    } catch {
                        outcome.lastError = error.localizedDescription
                        emitDemoLog("action=dropImportLibrary status=error file=\(name) error=\"\(Self.safeLogText(error.localizedDescription))\"")
                    }
                }
            }
        }

        removeLegacyDirectoryIfEmpty(legacyLibraryDir)
        removeLegacyDirectoryIfEmpty(legacyMidiDir)

        if seenChanged {
            writeDropFingerprints(seen)
        }
        if midiChanged {
            callbacks?.onImportedMidiChanged()
        }
        return outcome
    }

    // MARK: - Key-Value Sync (Settings, Language, Theme, Play Counts)

    private func syncKeyValues() {
        guard isReadyForKV() else { return }
        if !isDemoContainer {
            NSUbiquitousKeyValueStore.default.synchronize()
        }

        let defaults = UserDefaults.standard
        let decoder = JSONDecoder()
        let encoder = JSONEncoder()

        // 1. Settings (newest timestamp wins)
        var resolvedSettings: VisualizerSettings?
        var resolvedSettingsTs = Int64(defaults.integer(forKey: Self.settingsUpdatedAtKey))
        let localSettingsTs = (defaults.object(forKey: Self.settingsUpdatedAtKey) as? NSNumber)?.int64Value ?? 0
        resolvedSettingsTs = localSettingsTs
        if let remoteData = kvData(forKey: Self.kvSettingsKey),
           let remoteEnv = try? decoder.decode(CloudKVEnvelope<VisualizerSettings>.self, from: remoteData) {
            if remoteEnv.updatedAtMs > localSettingsTs {
                resolvedSettings = remoteEnv.value
                resolvedSettingsTs = remoteEnv.updatedAtMs
                defaults.set(remoteEnv.updatedAtMs, forKey: Self.settingsUpdatedAtKey)
            }
        } else if let localData = defaults.data(forKey: "pianovis.settings.v1"),
                  let localSettings = try? decoder.decode(VisualizerSettings.self, from: localData) {
            let env = CloudKVEnvelope(value: localSettings, updatedAtMs: max(localSettingsTs, 1))
            if let encoded = try? encoder.encode(env) {
                kvSetData(encoded, forKey: Self.kvSettingsKey)
            }
        }

        // 2. Language (newest timestamp wins, including legacy Boolean envelopes)
        let remoteLanguageData = kvData(forKey: Self.kvLangKey)
        lock.lock()
        let localLangTs = (defaults.object(forKey: Self.langUpdatedAtKey) as? NSNumber)?.int64Value ?? 0
        let preference = Self.mergeLanguagePreference(
            localLanguage: defaults.string(forKey: "pianovis.lang.v1"),
            localUpdatedAtMs: localLangTs,
            remoteData: remoteLanguageData
        )
        defaults.set(preference.language.rawValue, forKey: "pianovis.lang.v1")
        defaults.set(preference.updatedAtMs, forKey: Self.langUpdatedAtKey)
        lock.unlock()
        if let encoded = try? encoder.encode(preference) {
            kvSetData(encoded, forKey: Self.kvLangKey)
        }

        // 3. Theme (newest timestamp wins)
        var resolvedTheme: Bool?
        let localThemeTs = (defaults.object(forKey: Self.themeUpdatedAtKey) as? NSNumber)?.int64Value ?? 0
        var resolvedThemeTs = localThemeTs
        if let remoteData = kvData(forKey: Self.kvThemeKey),
           let remoteEnv = try? decoder.decode(CloudKVEnvelope<Bool>.self, from: remoteData) {
            if remoteEnv.updatedAtMs > localThemeTs {
                resolvedTheme = remoteEnv.value
                resolvedThemeTs = remoteEnv.updatedAtMs
                defaults.set(remoteEnv.updatedAtMs, forKey: Self.themeUpdatedAtKey)
            }
        } else if let storedTheme = defaults.string(forKey: "pianovis.theme.v1") {
            let env = CloudKVEnvelope(value: storedTheme != "light", updatedAtMs: max(localThemeTs, 1))
            if let encoded = try? encoder.encode(env) {
                kvSetData(encoded, forKey: Self.kvThemeKey)
            }
        }

        // 4. Play counts (element-wise max merge — never lose practice counts!)
        var mergedCounts: [String: Int] = [:]
        if let localData = defaults.data(forKey: "pianovis.playCounts.v1"),
           let localMap = try? decoder.decode([String: Int].self, from: localData) {
            mergedCounts = localMap
        }
        let remoteCounts = readRemotePlayCounts()
        for (songId, count) in remoteCounts where count > 0 {
            mergedCounts[songId] = max(mergedCounts[songId] ?? 0, count)
        }
        if mergedCounts != remoteCounts, let encoded = try? encoder.encode(mergedCounts) {
            kvSetData(encoded, forKey: Self.kvPlayCountsKey)
        }

        let favorites = mergeFavoritesWithCloud(CloudFavoriteRecord.load(from: defaults))
        kvSynchronize()

        let snapshot = CloudPreferencesSnapshot(
            settings: resolvedSettings,
            settingsUpdatedAtMs: resolvedSettingsTs,
            language: preference.language,
            langUpdatedAtMs: preference.updatedAtMs,
            isDarkTheme: resolvedTheme,
            themeUpdatedAtMs: resolvedThemeTs,
            playCounts: mergedCounts,
            favorites: favorites
        )
        callbacks?.onPreferencesMerged(snapshot)
    }

    // MARK: - Key-Value Storage Backing (Real iCloud KV vs Demo JSON)

    private func isReadyForKV() -> Bool {
        lock.lock()
        let demo = isDemoContainer
        let avail = isAvailable
        lock.unlock()
        return demo ? avail : (FileManager.default.ubiquityIdentityToken != nil)
    }

    private func kvData(forKey key: String) -> Data? {
        if isDemoContainer {
            let dict = readDemoKVStore()
            guard let b64 = dict[key] else { return nil }
            return Data(base64Encoded: b64)
        }
        return NSUbiquitousKeyValueStore.default.data(forKey: key)
    }

    private func kvSetData(_ data: Data, forKey key: String) {
        if isDemoContainer {
            var dict = readDemoKVStore()
            dict[key] = data.base64EncodedString()
            writeDemoKVStore(dict)
            return
        }
        NSUbiquitousKeyValueStore.default.set(data, forKey: key)
    }

    private func kvSynchronize() {
        if !isDemoContainer {
            NSUbiquitousKeyValueStore.default.synchronize()
        }
    }

    private func readDemoKVStore() -> [String: String] {
        guard let kvURL = demoKVFileURL,
              let data = try? Data(contentsOf: kvURL),
              let dict = try? JSONDecoder().decode([String: String].self, from: data) else {
            return [:]
        }
        return dict
    }

    private func writeDemoKVStore(_ dict: [String: String]) {
        guard let kvURL = demoKVFileURL,
              let data = try? JSONEncoder().encode(dict) else { return }
        try? data.write(to: kvURL, options: .atomic)
    }

    private func readRemotePlayCounts() -> [String: Int] {
        guard let data = kvData(forKey: Self.kvPlayCountsKey),
              let map = try? JSONDecoder().decode([String: Int].self, from: data) else {
            return [:]
        }
        return map
    }

    private func readDeletedMidiMap() -> [String: Int64] {
        guard let data = kvData(forKey: Self.kvDeletedMidiKey),
              let map = try? JSONDecoder().decode([String: Int64].self, from: data) else {
            return [:]
        }
        return map
    }

    private func writeDeletedMidiMap(_ map: [String: Int64]) {
        if let data = try? JSONEncoder().encode(map) {
            kvSetData(data, forKey: Self.kvDeletedMidiKey)
            kvSynchronize()
        }
    }

    // MARK: - Coordinated File Helpers

    private func ensureReadyCloudRoots() -> (docsURL: URL, syncDataURL: URL)? {
        lock.lock()
        let avail = isAvailable
        let docs = documentsURL
        let sync = syncDataURL
        lock.unlock()
        guard avail, let docs, let sync else { return nil }
        return (docs, sync)
    }

    private func removeLegacyDirectoryIfEmpty(_ dirURL: URL) {
        let fm = FileManager.default
        guard fm.fileExists(atPath: dirURL.path) else { return }
        guard let items = try? fm.contentsOfDirectory(
            at: dirURL,
            includingPropertiesForKeys: nil,
            options: []
        ) else {
            return
        }
        let nonDSStore = items.filter { $0.lastPathComponent != ".DS_Store" }
        guard nonDSStore.isEmpty else { return }
        for item in items where item.lastPathComponent == ".DS_Store" {
            try? fm.removeItem(at: item)
        }
        try? fm.removeItem(at: dirURL)
    }

    private func readRemoteLibraryState(from libraryDir: URL) -> CloudLibraryState? {
        let stateURL = libraryDir.appendingPathComponent(Self.stateFileName)
        guard ensureUbiquitousFileDownloaded(at: stateURL),
              let data = try? coordinatedRead(from: stateURL),
              let state = try? JSONDecoder().decode(CloudLibraryState.self, from: data) else {
            return nil
        }
        return state
    }

    private func writeRemoteLibraryState(_ state: CloudLibraryState, to libraryDir: URL) throws {
        let stateURL = libraryDir.appendingPathComponent(Self.stateFileName)
        let data = try JSONEncoder().encode(state)
        try coordinatedWrite(data: data, to: stateURL)
    }

    private func removeOldSnapshots(in libraryDir: URL, keeping keepFileName: String?) {
        let urls = (try? FileManager.default.contentsOfDirectory(
            at: libraryDir,
            includingPropertiesForKeys: nil,
            options: []
        )) ?? []
        for url in urls {
            let name = url.lastPathComponent
            guard !name.hasPrefix("."), name.hasPrefix(Self.snapshotPrefix), name.hasSuffix(".sqlite") else { continue }
            if name != keepFileName {
                coordinatedRemove(at: url)
            }
        }
    }

    private func requestUbiquitousDownload(logicalURL: URL, stubURL: URL) {
        if isDemoContainer { return }
        do {
            try FileManager.default.startDownloadingUbiquitousItem(at: logicalURL)
        } catch {
            try? FileManager.default.startDownloadingUbiquitousItem(at: stubURL)
        }
    }

    private func ensureUbiquitousFileDownloaded(at url: URL) -> Bool {
        if isDemoContainer {
            return FileManager.default.fileExists(atPath: url.path)
        }
        let fm = FileManager.default
        if let values = try? url.resourceValues(forKeys: [.ubiquitousItemDownloadingStatusKey]),
           let status = values.ubiquitousItemDownloadingStatus {
            if status == .current {
                return true
            }
            try? fm.startDownloadingUbiquitousItem(at: url)
            return false
        }
        if fm.fileExists(atPath: url.path) {
            return true
        }
        let stubURL = url.deletingLastPathComponent().appendingPathComponent(".\(url.lastPathComponent).icloud")
        if fm.fileExists(atPath: stubURL.path) {
            requestUbiquitousDownload(logicalURL: url, stubURL: stubURL)
        }
        return false
    }

    private func resolveConflictsIfNeeded(at url: URL) {
        if isDemoContainer { return }
        guard let conflicts = NSFileVersion.unresolvedConflictVersionsOfItem(at: url), !conflicts.isEmpty else {
            return
        }
        for conflict in conflicts {
            conflict.isResolved = true
        }
        try? NSFileVersion.removeOtherVersionsOfItem(at: url)
    }

    private func coordinatedRead(from url: URL) throws -> Data {
        var readError: NSError?
        var outData = Data()
        var innerError: Error?
        let coordinator = NSFileCoordinator()
        coordinator.coordinate(readingItemAt: url, options: [], error: &readError) { coordinatedURL in
            do {
                outData = try Data(contentsOf: coordinatedURL)
            } catch {
                innerError = error
            }
        }
        if let readError { throw readError }
        if let innerError { throw innerError }
        return outData
    }

    private func coordinatedReadCopy(from srcURL: URL, to dstURL: URL) throws {
        var readError: NSError?
        var innerError: Error?
        let coordinator = NSFileCoordinator()
        coordinator.coordinate(readingItemAt: srcURL, options: [], error: &readError) { coordinatedURL in
            do {
                try? FileManager.default.removeItem(at: dstURL)
                try FileManager.default.copyItem(at: coordinatedURL, to: dstURL)
            } catch {
                innerError = error
            }
        }
        if let readError { throw readError }
        if let innerError { throw innerError }
    }

    private func coordinatedCopy(from srcURL: URL, to dstURL: URL) throws {
        var writeError: NSError?
        var innerError: Error?
        let coordinator = NSFileCoordinator()
        coordinator.coordinate(writingItemAt: dstURL, options: .forReplacing, error: &writeError) { coordinatedURL in
            do {
                let fm = FileManager.default
                let tempURL = coordinatedURL.deletingLastPathComponent()
                    .appendingPathComponent(".tmp-\(UUID().uuidString)")
                try? fm.removeItem(at: tempURL)
                try fm.copyItem(at: srcURL, to: tempURL)
                if fm.fileExists(atPath: coordinatedURL.path) {
                    _ = try fm.replaceItemAt(coordinatedURL, withItemAt: tempURL)
                } else {
                    try fm.moveItem(at: tempURL, to: coordinatedURL)
                }
            } catch {
                innerError = error
            }
        }
        if let writeError { throw writeError }
        if let innerError { throw innerError }
    }

    private func coordinatedWrite(data: Data, to url: URL) throws {
        var writeError: NSError?
        var innerError: Error?
        let coordinator = NSFileCoordinator()
        coordinator.coordinate(writingItemAt: url, options: .forReplacing, error: &writeError) { coordinatedURL in
            do {
                try data.write(to: coordinatedURL, options: .atomic)
            } catch {
                innerError = error
            }
        }
        if let writeError { throw writeError }
        if let innerError { throw innerError }
    }

    private func coordinatedRemove(at url: URL) {
        var removeError: NSError?
        let coordinator = NSFileCoordinator()
        coordinator.coordinate(writingItemAt: url, options: .forDeleting, error: &removeError) { coordinatedURL in
            try? FileManager.default.removeItem(at: coordinatedURL)
        }
    }

    // MARK: - Local Sync Metadata

    private func appliedRevision() -> Int {
        UserDefaults.standard.integer(forKey: Self.appliedRevisionKey)
    }

    private func appliedUpdatedAtMs() -> Int64 {
        (UserDefaults.standard.object(forKey: Self.appliedUpdatedAtKey) as? NSNumber)?.int64Value ?? 0
    }

    private func saveAppliedState(revision: Int, updatedAtMs: Int64) {
        let defaults = UserDefaults.standard
        defaults.set(revision, forKey: Self.appliedRevisionKey)
        defaults.set(updatedAtMs, forKey: Self.appliedUpdatedAtKey)
    }

    private func readDropFingerprints() -> [DropFileFingerprint] {
        guard let data = UserDefaults.standard.data(forKey: Self.dropFingerprintsKey),
              let decoded = try? JSONDecoder().decode([DropFileFingerprint].self, from: data) else {
            return []
        }
        return decoded
    }

    private func writeDropFingerprints(_ list: [DropFileFingerprint]) {
        if let data = try? JSONEncoder().encode(list) {
            UserDefaults.standard.set(data, forKey: Self.dropFingerprintsKey)
        }
    }

    @discardableResult
    private func markSyncedNow() -> Date {
        let now = Date()
        UserDefaults.standard.set(now, forKey: Self.lastSyncDateKey)
        lock.lock()
        lastSyncDate = now
        lock.unlock()
        emitState(.synced(now))
        return now
    }

    private func ensureMinimumManualSyncDuration(startTime: CFAbsoluteTime) {
        let elapsed = CFAbsoluteTimeGetCurrent() - startTime
        if elapsed < Self.minManualSyncDurationSec {
            Thread.sleep(forTimeInterval: Self.minManualSyncDurationSec - elapsed)
        }
    }

    static func logicalFileNameFromICloudStub(_ name: String) -> String? {
        guard name.hasSuffix(".icloud") else { return nil }
        var stripped = String(name.dropLast(".icloud".count))
        if stripped.hasPrefix(".") {
            stripped = String(stripped.dropFirst())
        }
        return stripped.isEmpty ? nil : stripped
    }

    static func shouldSkipDroppedFileName(_ name: String) -> Bool {
        if name.isEmpty || name == ".DS_Store" || name.hasPrefix(".tmp-") {
            return true
        }
        if name == stateFileName {
            return true
        }
        if name.hasPrefix(snapshotPrefix) && name.lowercased().hasSuffix(".sqlite") {
            return true
        }
        return false
    }

    private static func appendUnique(_ value: String, to list: inout [String]) {
        if !list.contains(value) {
            list.append(value)
        }
    }

    private static func formatTimeHMS(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.dateFormat = "HH:mm:ss"
        return formatter.string(from: date)
    }

    private static func buildManualSyncSummary(
        externalOutcome: ExternalLibrarySyncOutcome,
        midiOutcome: MidiSyncOutcome,
        dropOutcome: DropScanOutcome,
        timeText: String
    ) -> LocalizedMessage {
        if let result = dropOutcome.importedLibraries.last {
            let key = dropOutcome.deduplicatedDropCount > 0 ? "state.cloud.importedMoved" : "state.cloud.imported"
            return LocalizedMessage(key, ["count": String(result.totalSongCount), "time": timeText],
                                    localizedArguments: ["name": [.simplifiedChinese: result.packNameZh, .english: result.packNameEn]])
        }
        if dropOutcome.deduplicatedDropCount > 0 {
            return LocalizedMessage("state.cloud.deduplicated", ["count": String(dropOutcome.deduplicatedDropCount), "time": timeText])
        }
        switch externalOutcome {
        case .pulled(let result):
            return LocalizedMessage("state.cloud.pulled", ["count": String(result.totalSongCount)],
                                    localizedArguments: ["name": [.simplifiedChinese: result.packNameZh, .english: result.packNameEn]])
        case .uploaded(let count, let nameZh, let nameEn):
            return LocalizedMessage("state.cloud.uploaded", ["count": String(count), "time": timeText],
                                    localizedArguments: ["name": [.simplifiedChinese: nameZh, .english: nameEn]])
        case .resetToBuiltIn(let count):
            return LocalizedMessage("state.cloud.reset", ["count": String(count)])
        case .none, .waitingDownload:
            break
        }
        let changes = dropOutcome.importedMidiCount + midiOutcome.pulledCount
            + midiOutcome.pushedCount + midiOutcome.deletedLocalCount
        if changes > 0 {
            return LocalizedMessage("state.cloud.midiUpdated", ["count": String(changes), "time": timeText])
        }
        return LocalizedMessage("state.cloud.current", ["time": timeText])
    }

    static func mergeLanguagePreference(localLanguage: String?, localUpdatedAtMs: Int64,
                                        remoteData: Data?) -> CloudLanguagePreference {
        let local = CloudLanguagePreference(language: AppLanguage.normalize(localLanguage) ?? AppLanguage.detect(),
                                            updatedAtMs: max(localUpdatedAtMs, 1))
        guard let remoteData,
              let remote = try? JSONDecoder().decode(CloudLanguagePreference.self, from: remoteData),
              remote.updatedAtMs > localUpdatedAtMs else { return local }
        return remote
    }

    private func emitState(_ state: ICloudSyncState) {
        lock.lock()
        self.syncState = state
        let avail = self.isAvailable
        let date = self.lastSyncDate
        let cb = self.storedCallbacks
        lock.unlock()
        cb?.onStateChanged(state, avail, date)
    }

    private func emitDemoLog(_ detail: String) {
        #if DEBUG
        let line = "[ICLOUD_DEMO] \(detail)"
        print(line)
        fflush(stdout)
        callbacks?.onDemoLog(line)
        #endif
    }

    private static func checkpointAndSwitchToDeleteJournalMode(at dbURL: URL) {
        var db: OpaquePointer?
        guard sqlite3_open_v2(dbURL.path, &db, SQLITE_OPEN_READWRITE, nil) == SQLITE_OK, let handle = db else {
            if let db { sqlite3_close_v2(db) }
            return
        }
        defer { sqlite3_close_v2(handle) }
        sqlite3_exec(handle, "PRAGMA wal_checkpoint(TRUNCATE);", nil, nil, nil)
        sqlite3_exec(handle, "PRAGMA journal_mode = DELETE;", nil, nil, nil)
    }

    private static func nowMilliseconds() -> Int64 {
        Int64((Date().timeIntervalSince1970 * 1000.0).rounded())
    }

    private static func safeLogText(_ text: String) -> String {
        text.replacingOccurrences(of: "\n", with: " ").replacingOccurrences(of: "\"", with: "'")
    }

    #if DEBUG
    private func scheduleDemoManualSyncIfRequested() {
        guard Self.hasLaunchFlag("-demoTriggerManualSync") else { return }
        workQueue.asyncAfter(deadline: .now() + 0.5) { [weak self] in
            self?.runSyncPass(reason: "manual")
        }
    }

    private static func hasLaunchFlag(_ flag: String) -> Bool {
        ProcessInfo.processInfo.arguments.contains(flag)
    }

    private static func parseDemoCloudContainerDir() -> String? {
        let args = ProcessInfo.processInfo.arguments
        for idx in 0..<(args.count - 1) where args[idx] == "-demoCloudContainerDir" {
            let trimmed = args[idx + 1].trimmingCharacters(in: .whitespacesAndNewlines)
            if !trimmed.isEmpty {
                return trimmed
            }
        }
        return nil
    }
    #endif
}
