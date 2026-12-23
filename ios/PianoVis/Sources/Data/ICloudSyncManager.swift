import CryptoKit
import Foundation
import SQLite3

public enum ICloudSyncState: Equatable, Sendable {
    case unavailable
    case idle
    case syncing(progress: Double?, detailZh: String, detailEn: String)
    case synced(Date)
    case error(String)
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

public struct CloudPreferencesSnapshot: Sendable {
    public let settings: VisualizerSettings?
    public let settingsUpdatedAtMs: Int64
    public let isEnglish: Bool?
    public let langUpdatedAtMs: Int64
    public let isDarkTheme: Bool?
    public let themeUpdatedAtMs: Int64
    public let playCounts: [String: Int]
}

public struct ICloudSyncCallbacks: Sendable {
    public let onStateChanged: @Sendable (ICloudSyncState, Bool, Date?) -> Void
    public let onExternalLibrarySynced: @Sendable (LibraryImportResult) -> Void
    public let onBuiltInLibrarySynced: @Sendable () -> Void
    public let onImportedMidiChanged: @Sendable () -> Void
    public let onPreferencesMerged: @Sendable (CloudPreferencesSnapshot) -> Void
    public let onDemoLog: @Sendable (String) -> Void
}

private struct CloudKVEnvelope<T: Codable>: Codable {
    let value: T
    let updatedAtMs: Int64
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
    private static let kvDeletedMidiKey = "pianovis.kv.deletedMidi.v1"

    private static let snapshotPrefix = "pianovis-library-"
    private static let stateFileName = "library-state.json"

    private let lock = NSLock()
    private let workQueue = DispatchQueue(label: "com.ypw.pianovis.icloud.sync", qos: .utility)

    private var callbacks: ICloudSyncCallbacks?
    private var started = false
    private var containerURL: URL?
    private var documentsURL: URL?
    private var demoKVFileURL: URL?
    private var isDemoContainer = false
    private var isAvailable = false
    private var lastSyncDate: Date?
    private var syncState: ICloudSyncState = .unavailable
    private var metadataQuery: NSMetadataQuery?
    private var observers: [NSObjectProtocol] = []
    private var localMidiHashCache: [String: String] = [:]
    private var isSyncPassRunning = false
    private var pendingFollowUpSync = false

    private init() {
        if let storedDate = UserDefaults.standard.object(forKey: Self.lastSyncDateKey) as? Date {
            self.lastSyncDate = storedDate
        }
    }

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
        self.callbacks = callbacks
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
            guard let docsURL = self.ensureReadyDocumentsURL() else {
                SongDatabase.setExternalLibraryBackupExclusion(false)
                return
            }
            self.emitState(.syncing(progress: 0.15, detailZh: "正在上传曲库到 iCloud…", detailEn: "Uploading library to iCloud..."))
            do {
                try self.uploadExternalLibrarySnapshot(
                    docsURL: docsURL,
                    localDBURL: activeDBURL,
                    info: info,
                    sourceURL: sourceURL
                )
                SongDatabase.setExternalLibraryBackupExclusion(true)
                self.markSyncedNow()
                self.emitDemoLog("action=pushLibrary status=ok mode=external songs=\(info.songCount) digest=\(info.contentDigest.prefix(12))")
            } catch {
                SongDatabase.setExternalLibraryBackupExclusion(false)
                self.emitState(.error(error.localizedDescription))
                self.emitDemoLog("action=pushLibrary status=error error=\"\(Self.safeLogText(error.localizedDescription))\"")
            }
        }
    }

    public func pushBuiltInResetState(info: LibraryInfo) {
        workQueue.async { [weak self] in
            guard let self else { return }
            SongDatabase.setExternalLibraryBackupExclusion(false)
            guard self.isSyncExternalLibraryEnabled,
                  let docsURL = self.ensureReadyDocumentsURL() else {
                return
            }
            self.emitState(.syncing(progress: 0.3, detailZh: "正在同步恢复内置曲库…", detailEn: "Syncing reset to built-in library..."))
            do {
                let libraryDir = docsURL.appendingPathComponent("Library", isDirectory: true)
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
                self.emitState(.error(error.localizedDescription))
                self.emitDemoLog("action=pushReset status=error error=\"\(Self.safeLogText(error.localizedDescription))\"")
            }
        }
    }

    public func pushImportedMidi(id: String) {
        workQueue.async { [weak self] in
            guard let self, let docsURL = self.ensureReadyDocumentsURL() else { return }
            guard let pkg = ImportedSongStore.shared.exportPackage(id: id) else { return }
            do {
                let midiDir = docsURL.appendingPathComponent("ImportedMIDI", isDirectory: true)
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

            if let docsURL = self.ensureReadyDocumentsURL() {
                let fileURL = docsURL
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

    public func pushLanguage(isEnglish: Bool) {
        let nowMs = Self.nowMilliseconds()
        UserDefaults.standard.set(nowMs, forKey: Self.langUpdatedAtKey)
        workQueue.async { [weak self] in
            guard let self, self.isReadyForKV() else { return }
            let envelope = CloudKVEnvelope(value: isEnglish, updatedAtMs: nowMs)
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

    // MARK: - Container Setup & Observers

    private func initializeContainerAndStart() {
        #if DEBUG
        if let demoDir = Self.parseDemoCloudContainerDir() {
            let demoURL = URL(fileURLWithPath: demoDir, isDirectory: true)
            let docsURL = demoURL.appendingPathComponent("Documents", isDirectory: true)
            let kvURL = demoURL.appendingPathComponent("kvstore.json")
            do {
                try FileManager.default.createDirectory(at: docsURL, withIntermediateDirectories: true)
                try FileManager.default.createDirectory(
                    at: docsURL.appendingPathComponent("Library", isDirectory: true),
                    withIntermediateDirectories: true
                )
                try FileManager.default.createDirectory(
                    at: docsURL.appendingPathComponent("ImportedMIDI", isDirectory: true),
                    withIntermediateDirectories: true
                )
            } catch {
                emitState(.error(error.localizedDescription))
                return
            }

            lock.lock()
            self.containerURL = demoURL
            self.documentsURL = docsURL
            self.demoKVFileURL = kvURL
            self.isDemoContainer = true
            self.isAvailable = true
            lock.unlock()

            emitDemoLog("action=init mode=demo containerReady=true")
            emitState(.idle)
            runSyncPass(reason: "startup-demo")
            return
        }
        #endif

        guard FileManager.default.ubiquityIdentityToken != nil,
              let resolvedContainer = FileManager.default.url(
                  forUbiquityContainerIdentifier: Self.containerIdentifier
              ) else {
            SongDatabase.setExternalLibraryBackupExclusion(false)
            lock.lock()
            self.isAvailable = false
            lock.unlock()
            emitState(.unavailable)
            return
        }

        let docsURL = resolvedContainer.appendingPathComponent("Documents", isDirectory: true)
        try? FileManager.default.createDirectory(at: docsURL, withIntermediateDirectories: true)
        try? FileManager.default.createDirectory(
            at: docsURL.appendingPathComponent("Library", isDirectory: true),
            withIntermediateDirectories: true
        )
        try? FileManager.default.createDirectory(
            at: docsURL.appendingPathComponent("ImportedMIDI", isDirectory: true),
            withIntermediateDirectories: true
        )

        lock.lock()
        self.containerURL = resolvedContainer
        self.documentsURL = docsURL
        self.isDemoContainer = false
        self.isAvailable = true
        lock.unlock()

        registerSystemObservers()
        startMetadataQuery()
        NSUbiquitousKeyValueStore.default.synchronize()

        emitState(.idle)
        runSyncPass(reason: "startup")
    }

    private func registerSystemObservers() {
        let center = NotificationCenter.default
        let kvObserver = center.addObserver(
            forName: NSUbiquitousKeyValueStore.didChangeExternallyNotification,
            object: NSUbiquitousKeyValueStore.default,
            queue: nil
        ) { [weak self] _ in
            self?.workQueue.async {
                self?.syncKeyValues()
                self?.syncImportedMidiFiles()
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
            let query = NSMetadataQuery()
            query.searchScopes = [NSMetadataQueryUbiquitousDocumentsScope]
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
            self.observers.append(gatherObserver)
            self.observers.append(updateObserver)
            self.lock.unlock()

            query.start()
        }
    }

    private func stopMetadataQuery() {
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            self.lock.lock()
            let query = self.metadataQuery
            self.metadataQuery = nil
            self.lock.unlock()
            query?.stop()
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
                detailZh: "正在从 iCloud 下载…",
                detailEn: "Downloading from iCloud..."
            ))
        }

        workQueue.async { [weak self] in
            self?.runSyncPass(reason: "metadata")
        }
    }

    // MARK: - Full Sync Pass

    private func runSyncPass(reason: String) {
        lock.lock()
        if !isAvailable {
            lock.unlock()
            return
        }
        if isSyncPassRunning {
            pendingFollowUpSync = true
            lock.unlock()
            return
        }
        isSyncPassRunning = true
        pendingFollowUpSync = false
        lock.unlock()

        defer {
            lock.lock()
            let runAgain = pendingFollowUpSync
            pendingFollowUpSync = false
            isSyncPassRunning = false
            lock.unlock()
            if runAgain {
                workQueue.async { [weak self] in
                    self?.runSyncPass(reason: "followup")
                }
            }
        }

        guard let docsURL = ensureReadyDocumentsURL() else { return }
        emitState(.syncing(progress: nil, detailZh: "正在与 iCloud 同步…", detailEn: "Syncing with iCloud..."))

        var hadError: String?
        syncKeyValues()

        do {
            if isSyncExternalLibraryEnabled {
                try syncExternalLibrary(docsURL: docsURL)
            }
        } catch {
            hadError = error.localizedDescription
            emitDemoLog("action=syncLibrary status=error reason=\(reason) error=\"\(Self.safeLogText(error.localizedDescription))\"")
        }

        syncImportedMidiFiles()
        scanUserDroppedFiles(docsURL: docsURL)

        if let hadError {
            emitState(.error(hadError))
        } else {
            markSyncedNow()
        }
    }

    // MARK: - External SQLite Snapshot Sync

    private func syncExternalLibrary(docsURL: URL) throws {
        let libraryDir = docsURL.appendingPathComponent("Library", isDirectory: true)
        try FileManager.default.createDirectory(at: libraryDir, withIntermediateDirectories: true)

        let stateURL = libraryDir.appendingPathComponent(Self.stateFileName)
        resolveConflictsIfNeeded(at: stateURL)

        let localInfo = try? SongDatabase.shared.loadLibraryInfo()
        let remoteState = readRemoteLibraryState(from: libraryDir)
        let localAppliedUpdatedAt = appliedUpdatedAtMs()
        let localAppliedRev = appliedRevision()

        // Case 1: Remote has no state yet -> upload local external library if present.
        guard let remote = remoteState else {
            if let localInfo, localInfo.isExternalLibrary {
                try uploadExternalLibrarySnapshot(
                    docsURL: docsURL,
                    localDBURL: SongDatabase.externalLibraryDatabaseURL(),
                    info: localInfo,
                    sourceURL: localInfo.packs.first?.sourceURL
                )
                SongDatabase.setExternalLibraryBackupExclusion(true)
                emitDemoLog("action=syncLibrary direction=upload reason=remoteEmpty songs=\(localInfo.songCount)")
            }
            return
        }

        // Case 2: Fresh device (no external library locally and never explicitly reset) + remote has external library.
        if (localInfo?.isExternalLibrary != true), localAppliedUpdatedAt == 0, remote.mode == "external" {
            try pullExternalLibrarySnapshot(libraryDir: libraryDir, remote: remote)
            return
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
                return
            }

            // If remote state is newer (or local has no external library while remote does), pull it.
            if remote.updatedAtMs > localAppliedUpdatedAt || remote.revision > localAppliedRev || (localInfo?.isExternalLibrary != true && localAppliedUpdatedAt == 0) {
                try pullExternalLibrarySnapshot(libraryDir: libraryDir, remote: remote)
                return
            }

            // Otherwise local external library is newer — upload it.
            if let localInfo, localInfo.isExternalLibrary {
                try uploadExternalLibrarySnapshot(
                    docsURL: docsURL,
                    localDBURL: SongDatabase.externalLibraryDatabaseURL(),
                    info: localInfo,
                    sourceURL: localInfo.packs.first?.sourceURL
                )
                SongDatabase.setExternalLibraryBackupExclusion(true)
                emitDemoLog("action=syncLibrary direction=upload reason=localNewer songs=\(localInfo.songCount)")
            }
            return
        }

        // Case 4: Remote explicitly switched back to built-in public-domain library.
        if remote.mode == "builtin" {
            if (localInfo?.isExternalLibrary == true),
               (remote.updatedAtMs > localAppliedUpdatedAt || remote.revision > localAppliedRev) {
                try LibraryManager.shared.removeExternalLibraryOnly()
                SongDatabase.setExternalLibraryBackupExclusion(false)
                saveAppliedState(revision: remote.revision, updatedAtMs: remote.updatedAtMs)
                callbacks?.onBuiltInLibrarySynced()
                emitDemoLog("action=syncLibrary direction=pullReset songs=\(remote.songCount) revision=\(remote.revision)")
            } else {
                saveAppliedState(revision: max(localAppliedRev, remote.revision), updatedAtMs: max(localAppliedUpdatedAt, remote.updatedAtMs))
                SongDatabase.setExternalLibraryBackupExclusion(false)
            }
        }
    }

    private func uploadExternalLibrarySnapshot(
        docsURL: URL,
        localDBURL: URL,
        info: LibraryInfo,
        sourceURL: String?
    ) throws {
        guard FileManager.default.fileExists(atPath: localDBURL.path) else { return }

        let libraryDir = docsURL.appendingPathComponent("Library", isDirectory: true)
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
    }

    private func pullExternalLibrarySnapshot(libraryDir: URL, remote: CloudLibraryState) throws {
        guard let fileName = remote.fileName, !fileName.isEmpty else { return }
        let remoteFileURL = libraryDir.appendingPathComponent(fileName)

        guard ensureUbiquitousFileDownloaded(at: remoteFileURL) else {
            emitState(.syncing(progress: 0.1, detailZh: "正在等待 iCloud 下载曲库…", detailEn: "Waiting for iCloud library download..."))
            emitDemoLog("action=syncLibrary direction=waitingDownload file=\(fileName)")
            return
        }

        emitState(.syncing(progress: 0.7, detailZh: "正在校验并应用 iCloud 曲库…", detailEn: "Validating and installing iCloud library..."))

        let tempCopyURL = FileManager.default.temporaryDirectory
            .appendingPathComponent("pianovis-cloud-pull-\(UUID().uuidString).sqlite")
        defer { try? FileManager.default.removeItem(at: tempCopyURL) }

        try coordinatedReadCopy(from: remoteFileURL, to: tempCopyURL)
        let result = try LibraryManager.shared.installSyncedSnapshot(from: tempCopyURL, sourceURL: remote.sourceURL)
        SongDatabase.setExternalLibraryBackupExclusion(true)
        saveAppliedState(revision: remote.revision, updatedAtMs: remote.updatedAtMs)
        callbacks?.onExternalLibrarySynced(result)
        emitDemoLog("action=syncLibrary direction=pull status=ok songs=\(result.totalSongCount) revision=\(remote.revision)")
    }

    // MARK: - Imported MIDI Sync

    private func syncImportedMidiFiles() {
        guard let docsURL = ensureReadyDocumentsURL() else { return }
        let midiDir = docsURL.appendingPathComponent("ImportedMIDI", isDirectory: true)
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
                emitDemoLog("action=syncMidi direction=deleteLocal id=\(local.id)")
            }
        }

        // 2. Scan remote .pvmidi.json packages.
        var remotePackageIds: Set<String> = []
        let remoteURLs = (try? FileManager.default.contentsOfDirectory(
            at: midiDir,
            includingPropertiesForKeys: [.isRegularFileKey, .contentModificationDateKey],
            options: [.skipsHiddenFiles]
        )) ?? []

        for fileURL in remoteURLs {
            if fileURL.lastPathComponent.hasSuffix(".icloud") {
                try? FileManager.default.startDownloadingUbiquitousItem(at: fileURL)
                continue
            }
            guard fileURL.lastPathComponent.hasSuffix(".pvmidi.json") else { continue }
            resolveConflictsIfNeeded(at: fileURL)
            guard ensureUbiquitousFileDownloaded(at: fileURL),
                  let data = try? coordinatedRead(from: fileURL),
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
                    emitDemoLog("action=syncMidi direction=pullUpdate id=\(remotePkg.id)")
                } else {
                    if let updatedData = try? JSONEncoder().encode(localPkg) {
                        try? coordinatedWrite(data: updatedData, to: fileURL)
                    }
                }
            } else {
                try? ImportedSongStore.shared.saveFromCloud(remotePkg)
                tombstones.removeValue(forKey: remotePkg.id)
                changedLocal = true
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
                emitDemoLog("action=syncMidi direction=pushNew id=\(songId)")
            }
        }

        writeDeletedMidiMap(tombstones)
        if changedLocal {
            callbacks?.onImportedMidiChanged()
        }
    }

    // MARK: - Drop-in Files inside iCloud Drive ("Files -> iCloud Drive -> PianoVis")

    private func scanUserDroppedFiles(docsURL: URL) {
        let scanDirs = [
            docsURL,
            docsURL.appendingPathComponent("ImportedMIDI", isDirectory: true),
        ]
        var seen = readDropFingerprints()
        var seenChanged = false
        var midiChanged = false

        for dir in scanDirs {
            let items = (try? FileManager.default.contentsOfDirectory(
                at: dir,
                includingPropertiesForKeys: [.isRegularFileKey, .fileSizeKey, .contentModificationDateKey],
                options: [.skipsHiddenFiles]
            )) ?? []

            for url in items {
                let name = url.lastPathComponent
                if name.hasSuffix(".icloud") {
                    try? FileManager.default.startDownloadingUbiquitousItem(at: url)
                    continue
                }
                let ext = url.pathExtension.lowercased()
                guard ["mid", "midi", "sqlite", "pvlib", "db"].contains(ext) else { continue }
                guard let values = try? url.resourceValues(forKeys: [.isRegularFileKey, .fileSizeKey, .contentModificationDateKey]),
                      values.isRegularFile == true else {
                    continue
                }
                let fp = DropFileFingerprint(
                    fileName: url.path.replacingOccurrences(of: docsURL.path, with: ""),
                    sizeBytes: Int64(values.fileSize ?? 0),
                    modifiedAtMs: Int64(((values.contentModificationDate?.timeIntervalSince1970 ?? 0) * 1000).rounded())
                )
                if seen.contains(fp) { continue }
                guard ensureUbiquitousFileDownloaded(at: url) else { continue }

                if ext == "mid" || ext == "midi" {
                    let tempURL = FileManager.default.temporaryDirectory
                        .appendingPathComponent("pianovis-drop-\(UUID().uuidString).\(ext)")
                    defer { try? FileManager.default.removeItem(at: tempURL) }
                    do {
                        try coordinatedReadCopy(from: url, to: tempURL)
                        let data = try Data(contentsOf: tempURL)
                        let parsed = try MidiFileParser.parse(data: data, fileName: name)
                        try ImportedSongStore.shared.save(parsed)
                        midiChanged = true
                        pushImportedMidi(id: parsed.entry.id)
                        seen.append(fp)
                        seenChanged = true
                        emitDemoLog("action=dropImportMidi status=ok file=\(name) id=\(parsed.entry.id)")
                    } catch {
                        emitDemoLog("action=dropImportMidi status=error file=\(name) error=\"\(Self.safeLogText(error.localizedDescription))\"")
                    }
                } else if isSyncExternalLibraryEnabled {
                    let tempURL = FileManager.default.temporaryDirectory
                        .appendingPathComponent("pianovis-drop-\(UUID().uuidString).sqlite")
                    defer { try? FileManager.default.removeItem(at: tempURL) }
                    do {
                        try coordinatedReadCopy(from: url, to: tempURL)
                        let result = try LibraryManager.shared.importLocalFile(from: tempURL, mode: .auto, sourceURL: nil)
                        if let info = try? SongDatabase.shared.loadLibraryInfo() {
                            try uploadExternalLibrarySnapshot(
                                docsURL: docsURL,
                                localDBURL: SongDatabase.externalLibraryDatabaseURL(),
                                info: info,
                                sourceURL: nil
                            )
                            SongDatabase.setExternalLibraryBackupExclusion(true)
                        }
                        callbacks?.onExternalLibrarySynced(result)
                        seen.append(fp)
                        seenChanged = true
                        emitDemoLog("action=dropImportLibrary status=ok file=\(name) total=\(result.totalSongCount)")
                    } catch {
                        emitDemoLog("action=dropImportLibrary status=error file=\(name) error=\"\(Self.safeLogText(error.localizedDescription))\"")
                    }
                }
            }
        }

        if seenChanged {
            writeDropFingerprints(seen)
        }
        if midiChanged {
            callbacks?.onImportedMidiChanged()
        }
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

        // 2. Language (newest timestamp wins)
        var resolvedLang: Bool?
        let localLangTs = (defaults.object(forKey: Self.langUpdatedAtKey) as? NSNumber)?.int64Value ?? 0
        var resolvedLangTs = localLangTs
        if let remoteData = kvData(forKey: Self.kvLangKey),
           let remoteEnv = try? decoder.decode(CloudKVEnvelope<Bool>.self, from: remoteData) {
            if remoteEnv.updatedAtMs > localLangTs {
                resolvedLang = remoteEnv.value
                resolvedLangTs = remoteEnv.updatedAtMs
                defaults.set(remoteEnv.updatedAtMs, forKey: Self.langUpdatedAtKey)
            }
        } else if let storedLang = defaults.string(forKey: "pianovis.lang.v1") {
            let env = CloudKVEnvelope(value: storedLang == "en", updatedAtMs: max(localLangTs, 1))
            if let encoded = try? encoder.encode(env) {
                kvSetData(encoded, forKey: Self.kvLangKey)
            }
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

        kvSynchronize()

        let snapshot = CloudPreferencesSnapshot(
            settings: resolvedSettings,
            settingsUpdatedAtMs: resolvedSettingsTs,
            isEnglish: resolvedLang,
            langUpdatedAtMs: resolvedLangTs,
            isDarkTheme: resolvedTheme,
            themeUpdatedAtMs: resolvedThemeTs,
            playCounts: mergedCounts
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

    private func ensureReadyDocumentsURL() -> URL? {
        lock.lock()
        let avail = isAvailable
        let docs = documentsURL
        lock.unlock()
        return avail ? docs : nil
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
            options: [.skipsHiddenFiles]
        )) ?? []
        for url in urls {
            let name = url.lastPathComponent
            guard name.hasPrefix(Self.snapshotPrefix), name.hasSuffix(".sqlite") else { continue }
            if name != keepFileName {
                coordinatedRemove(at: url)
            }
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
        let placeholder = url.deletingLastPathComponent().appendingPathComponent(".\(url.lastPathComponent).icloud")
        if fm.fileExists(atPath: placeholder.path) {
            try? fm.startDownloadingUbiquitousItem(at: url)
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

    private func markSyncedNow() {
        let now = Date()
        UserDefaults.standard.set(now, forKey: Self.lastSyncDateKey)
        lock.lock()
        lastSyncDate = now
        lock.unlock()
        emitState(.synced(now))
    }

    private func emitState(_ state: ICloudSyncState) {
        lock.lock()
        self.syncState = state
        let avail = self.isAvailable
        let date = self.lastSyncDate
        let cb = self.callbacks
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
