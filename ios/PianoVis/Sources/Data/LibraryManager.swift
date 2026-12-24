import Compression
import CryptoKit
import Foundation
import SQLite3

public struct LibraryPackRecord: Identifiable, Hashable, Sendable {
    public var id: String { packId }
    public let packId: String
    public let edition: String
    public let nameZh: String
    public let nameEn: String
    public let version: String
    public let sourceURL: String?
    public let songCount: Int
    public let installedAt: Date
}

public struct LibrarySourceRecord: Identifiable, Hashable, Sendable {
    public var id: String { repoName }
    public let repoName: String
    public let urlString: String?
    public let stars: Int?
    public let license: String
    public let songCount: Int
    public let snapshotDate: String
}

public struct LibraryInfo: Hashable, Sendable {
    public let schemaVersion: Int
    public let edition: String
    public let packId: String
    public let nameZh: String
    public let nameEn: String
    public let version: String
    public let songCount: Int
    public let fileSizeBytes: Int64
    public let isExternalLibrary: Bool
    public let contentDigest: String
    public let builtAt: String
    public let packs: [LibraryPackRecord]
    public let sources: [LibrarySourceRecord]

    public func displayName(isEnglish: Bool) -> String { isEnglish ? nameEn : nameZh }
    public var isPublicDomainOnly: Bool { edition == "public-domain" && !isExternalLibrary }
}

public enum LibraryImportMode: String, CaseIterable, Identifiable, Sendable {
    case auto
    case replace
    case merge
    public var id: String { rawValue }
}

public struct LibraryImportResult: Sendable {
    public let appliedMode: LibraryImportMode
    public let packNameZh: String
    public let packNameEn: String
    public let addedCount: Int
    public let updatedCount: Int
    public let skippedDuplicateCount: Int
    public let totalSongCount: Int
}

public enum LibraryManagerError: Error, LocalizedError {
    case invalidFile(String)
    case unsupportedSchema(String)
    case sqliteFailed(String)
    case invalidURL(String)
    case downloadFailed(String)
    case invalidManifest(String)
    case checksumMismatch(expected: String, actual: String)
    case baseDatabaseMissing

    public var errorDescription: String? {
        switch self {
        case .invalidFile(let detail):
            return "Invalid library file: \(detail)"
        case .unsupportedSchema(let detail):
            return "Unsupported library format: \(detail)"
        case .sqliteFailed(let detail):
            return "Library database error: \(detail)"
        case .invalidURL(let detail):
            return "Invalid library URL: \(detail)"
        case .downloadFailed(let detail):
            return "Library download failed: \(detail)"
        case .invalidManifest(let detail):
            return "Invalid library manifest: \(detail)"
        case .checksumMismatch(let expected, let actual):
            return "SHA-256 verification failed (expected \(expected.prefix(12)), got \(actual.prefix(12)))."
        case .baseDatabaseMissing:
            return "Built-in library database is unavailable for merge."
        }
    }
}

private struct LibraryManifestPayload: Decodable {
    let format: String
    let schemaVersion: Int
    let url: String
    let sha256: String?
    let byteSize: Int64?
}

private struct ExistingSongRow {
    let id: String
    let slug: String
    let contentHash: String
    let jsonPayload: String
}

private struct IncomingSongPackage {
    let id: String
    let slug: String
    let sortOrder: Int64
    let category: String
    let titleZh: String
    let titleEn: String
    let composer: String
    let composerEn: String
    let artistZh: String
    let difficulty: Int64
    let bpm: Double
    let totalBeats: Double
    let durationSec: Double
    let noteCount: Int64
    let keyId: String
    let keySharps: Int64
    let timeSigNum: Int64
    let timeSigDen: Int64
    let popularityRank: Int64
    let popularityScore: Int64
    let scoreKey: String
    let copyrightStatus: String
    let license: String
    let sourceRepo: String
    let packId: String
    let contentHash: String
    let searchText: String
    let updatedAt: Int64
    let jsonPayload: String
    let scoreStem: String
    let scoreCompression: String
    let scoreRawSize: Int64
    let scoreContentHash: String
    let scorePayload: Data
    let previewStartSec: Double
    let previewEndSec: Double
    let previewTotalSec: Double
    let previewBeatsPerMeasure: Double
    let previewStartBeat: Double
    let previewEndBeat: Double
    let previewPickupBeats: Double
    let previewMinMidi: Int64
    let previewMaxMidi: Int64
    let previewNoteCount: Int64
    let previewNotesBlob: Data
    let previewChordsJSON: String
}

private struct IncomingPackRow {
    let packId: String
    let edition: String
    let nameZh: String
    let nameEn: String
    let version: String
    let sourceURL: String?
    let songCount: Int64
    let contentDigest: String
}

private struct IncomingSourceRow {
    let repoName: String
    let url: String?
    let stars: Int64?
    let license: String
    let snapshotDate: String
}

private final class LibraryDownloadSessionDelegate: NSObject, URLSessionDownloadDelegate, @unchecked Sendable {
    private let stateLock = NSLock()
    private let destinationURL: URL
    private let progressHandler: @Sendable (Double?, String?) -> Void
    private var continuation: CheckedContinuation<(URL, URLResponse), Error>?
    private var receivedFile = false
    private var lastReportedFraction: Double = -1
    private var lastReportTime: CFAbsoluteTime = 0

    init(
        destinationURL: URL,
        progressHandler: @escaping @Sendable (Double?, String?) -> Void,
        continuation: CheckedContinuation<(URL, URLResponse), Error>
    ) {
        self.destinationURL = destinationURL
        self.progressHandler = progressHandler
        self.continuation = continuation
    }

    func urlSession(
        _ session: URLSession,
        downloadTask: URLSessionDownloadTask,
        didWriteData bytesWritten: Int64,
        totalBytesWritten: Int64,
        totalBytesExpectedToWrite: Int64
    ) {
        let now = CFAbsoluteTimeGetCurrent()
        let fraction: Double? = totalBytesExpectedToWrite > 0
            ? min(1.0, max(0.0, Double(totalBytesWritten) / Double(totalBytesExpectedToWrite)))
            : nil

        stateLock.lock()
        let shouldEmit: Bool
        if let fraction {
            shouldEmit = (fraction >= 1.0)
                || (fraction - lastReportedFraction >= 0.01)
                || (now - lastReportTime >= 0.15)
            if shouldEmit {
                lastReportedFraction = fraction
                lastReportTime = now
            }
        } else {
            shouldEmit = (now - lastReportTime >= 0.25)
            if shouldEmit {
                lastReportTime = now
            }
        }
        stateLock.unlock()

        guard shouldEmit else { return }
        let formatted = ByteCountFormatter.string(fromByteCount: totalBytesWritten, countStyle: .file)
        if let fraction, totalBytesExpectedToWrite > 0 {
            let totalFormatted = ByteCountFormatter.string(fromByteCount: totalBytesExpectedToWrite, countStyle: .file)
            progressHandler(fraction, "\(formatted) / \(totalFormatted)")
        } else {
            progressHandler(nil, formatted)
        }
    }

    func urlSession(
        _ session: URLSession,
        downloadTask: URLSessionDownloadTask,
        didFinishDownloadingTo location: URL
    ) {
        do {
            try? FileManager.default.removeItem(at: destinationURL)
            try FileManager.default.moveItem(at: location, to: destinationURL)
            stateLock.lock()
            receivedFile = true
            stateLock.unlock()
            if let response = downloadTask.response {
                resumeOnce(.success((destinationURL, response)))
            } else {
                resumeOnce(.failure(LibraryManagerError.downloadFailed("Missing server response.")))
            }
        } catch {
            resumeOnce(.failure(LibraryManagerError.downloadFailed(error.localizedDescription)))
        }
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        if let error {
            resumeOnce(.failure(error))
            return
        }
        stateLock.lock()
        let didMove = receivedFile
        stateLock.unlock()
        if !didMove {
            resumeOnce(.failure(LibraryManagerError.downloadFailed("Download finished without file data.")))
        }
    }

    private func resumeOnce(_ result: Result<(URL, URLResponse), Error>) {
        stateLock.lock()
        guard let cont = continuation else {
            stateLock.unlock()
            return
        }
        continuation = nil
        stateLock.unlock()
        cont.resume(with: result)
    }
}

/// Validates, imports, merges, downloads on demand, and resets external PianoVis
/// SQLite score libraries without initiating network traffic automatically.
public final class LibraryManager: @unchecked Sendable {
    public static let shared = LibraryManager()

    private static let sqliteTransient = unsafeBitCast(-1, to: sqlite3_destructor_type.self)
    private static let sqliteHeaderBytes = Data("SQLite format 3\0".utf8)
    private static let requiredCoreTables = ["meta", "packs", "sources", "songs", "scores", "previews"]
    private static let allCategories: Set<String> = ["beginner", "etude", "classical", "modern", "ost", "pop"]
    private static let maxManifestBytes: Int64 = 2 * 1024 * 1024

    private let operationLock = NSLock()
    private let downloadLock = NSLock()
    private var activeDownloadTask: URLSessionDownloadTask?
    private var activeDownloadSession: URLSession?

    private init() {}

    // MARK: - Validation

    public func validateSQLiteLibrary(at url: URL) throws -> LibraryInfo {
        let fm = FileManager.default
        guard fm.fileExists(atPath: url.path) else {
            throw LibraryManagerError.invalidFile("File does not exist.")
        }
        guard let attrs = try? fm.attributesOfItem(atPath: url.path),
              let fileSize = (attrs[.size] as? NSNumber)?.int64Value,
              fileSize >= 100 else {
            throw LibraryManagerError.invalidFile("File is too small to be a SQLite database.")
        }

        let header = try Self.readLeadingBytes(from: url, count: 16)
        guard header == Self.sqliteHeaderBytes else {
            throw LibraryManagerError.invalidFile("File header is not a valid SQLite 3 database.")
        }

        let db = try Self.openHandle(at: url, flags: SQLITE_OPEN_READONLY | SQLITE_OPEN_FULLMUTEX)
        defer { sqlite3_close_v2(db) }

        let checkResult = try Self.querySingleText(db: db, sql: "PRAGMA quick_check;")
        guard checkResult == "ok" else {
            throw LibraryManagerError.invalidFile("SQLite integrity check failed: \(checkResult ?? "unknown").")
        }

        for table in Self.requiredCoreTables {
            guard Self.tableExists(db: db, name: table) else {
                throw LibraryManagerError.unsupportedSchema("Missing required table '\(table)'.")
            }
        }

        let format = Self.queryMetaValue(db: db, key: "format")
        let schemaVersion = Self.queryMetaValue(db: db, key: "schema_version")
        guard format == "pianovis-library", schemaVersion == "2" else {
            throw LibraryManagerError.unsupportedSchema(
                "Expected format=pianovis-library and schema_version=2 (got format=\(format ?? "nil"), schema_version=\(schemaVersion ?? "nil"))."
            )
        }

        let songCount = try Self.queryScalarInt(db: db, sql: "SELECT COUNT(*) FROM songs;")
        let scoreCount = try Self.queryScalarInt(db: db, sql: "SELECT COUNT(*) FROM scores;")
        let previewCount = try Self.queryScalarInt(db: db, sql: "SELECT COUNT(*) FROM previews;")
        guard songCount > 0, scoreCount == songCount, previewCount == songCount else {
            throw LibraryManagerError.invalidFile(
                "Row count mismatch (songs=\(songCount), scores=\(scoreCount), previews=\(previewCount))."
            )
        }

        try Self.sampleVerifyFirstSong(db: db)

        return try SongDatabase(databaseURL: url).loadLibraryInfo()
    }

    // MARK: - Local Import & Merge

    public func importLocalFile(
        from url: URL,
        mode: LibraryImportMode = .auto,
        sourceURL: String? = nil
    ) throws -> LibraryImportResult {
        operationLock.lock()
        defer { operationLock.unlock() }

        let fm = FileManager.default
        let libraryDir = SongDatabase.activeLibraryDirectoryURL()
        try fm.createDirectory(at: libraryDir, withIntermediateDirectories: true)

        let incoming = try validateSQLiteLibrary(at: url)
        let appliedMode: LibraryImportMode = (mode == .replace || (mode == .auto && incoming.edition == "full"))
            ? .replace
            : .merge
        let activeURL = SongDatabase.externalLibraryDatabaseURL()
        let normalizedSource = Self.nonEmpty(sourceURL)

        switch appliedMode {
        case .replace:
            let stagedURL = libraryDir.appendingPathComponent("active_library.sqlite.next-\(UUID().uuidString)")
            defer { Self.removeDatabaseAndSidecars(at: stagedURL) }

            try fm.copyItem(at: url, to: stagedURL)
            Self.ensureWritable(at: stagedURL)
            Self.removeSidecars(at: stagedURL)

            if let normalizedSource {
                try Self.updatePackSourceURL(
                    at: stagedURL,
                    packId: incoming.packId,
                    sourceURL: normalizedSource
                )
            }

            try Self.ensureDeleteJournalMode(at: stagedURL)
            try Self.atomicallyInstallDatabase(from: stagedURL, to: activeURL)
            SongDatabase.shared.reloadActiveDatabase()

            return LibraryImportResult(
                appliedMode: .replace,
                packNameZh: incoming.nameZh,
                packNameEn: incoming.nameEn,
                addedCount: incoming.songCount,
                updatedCount: 0,
                skippedDuplicateCount: 0,
                totalSongCount: incoming.songCount
            )

        case .merge, .auto:
            let baseURL: URL
            if fm.fileExists(atPath: activeURL.path),
               (try? validateSQLiteLibrary(at: activeURL)) != nil {
                baseURL = activeURL
            } else if let bundleURL = SongDatabase.bundleDatabaseURL() {
                guard (try? validateSQLiteLibrary(at: bundleURL)) != nil else {
                    throw LibraryManagerError.unsupportedSchema("Built-in library must be schema v2 to merge.")
                }
                baseURL = bundleURL
            } else {
                throw LibraryManagerError.baseDatabaseMissing
            }

            let mergeWorkURL = libraryDir.appendingPathComponent("merge_work_\(UUID().uuidString).sqlite")
            let incomingStageURL = libraryDir.appendingPathComponent("incoming_stage_\(UUID().uuidString).sqlite")
            defer {
                Self.removeDatabaseAndSidecars(at: mergeWorkURL)
                Self.removeDatabaseAndSidecars(at: incomingStageURL)
            }

            try fm.copyItem(at: baseURL, to: mergeWorkURL)
            Self.ensureWritable(at: mergeWorkURL)
            Self.removeSidecars(at: mergeWorkURL)

            try fm.copyItem(at: url, to: incomingStageURL)
            Self.ensureWritable(at: incomingStageURL)
            Self.removeSidecars(at: incomingStageURL)

            let counts = try Self.performMerge(
                workDatabaseURL: mergeWorkURL,
                incomingDatabaseURL: incomingStageURL,
                sourceURL: normalizedSource
            )

            try Self.ensureDeleteJournalMode(at: mergeWorkURL)
            try Self.atomicallyInstallDatabase(from: mergeWorkURL, to: activeURL)
            SongDatabase.shared.reloadActiveDatabase()

            return LibraryImportResult(
                appliedMode: .merge,
                packNameZh: incoming.nameZh,
                packNameEn: incoming.nameEn,
                addedCount: counts.added,
                updatedCount: counts.updated,
                skippedDuplicateCount: counts.skippedDuplicates,
                totalSongCount: counts.total
            )
        }
    }

    // MARK: - On-Demand URL Import

    public func importFromURL(
        _ urlString: String,
        mode: LibraryImportMode = .auto,
        progress: @escaping @Sendable (Double?, String?) -> Void
    ) async throws -> LibraryImportResult {
        let validatedURL = try Self.validateDownloadURL(urlString)
        let firstDownload = try await downloadFileOnDemand(from: validatedURL, progress: progress)
        defer { try? FileManager.default.removeItem(at: firstDownload.fileURL) }

        if Self.detectHTMLResponse(fileURL: firstDownload.fileURL, response: firstDownload.response) {
            throw LibraryManagerError.downloadFailed(
                "The server returned an HTML webpage instead of a library file or manifest JSON. Please verify the link address."
            )
        }

        if Self.isManifestResponse(
            fileURL: firstDownload.fileURL,
            requestURL: validatedURL,
            response: firstDownload.response
        ) {
            progress(nil, "Reading library manifest...")
            let manifestData = try Data(contentsOf: firstDownload.fileURL)
            guard Int64(manifestData.count) <= Self.maxManifestBytes else {
                throw LibraryManagerError.invalidManifest("Manifest file exceeds maximum size.")
            }
            let manifest: LibraryManifestPayload
            do {
                manifest = try JSONDecoder().decode(LibraryManifestPayload.self, from: manifestData)
            } catch {
                throw LibraryManagerError.invalidManifest(error.localizedDescription)
            }
            guard manifest.format == "pianovis-library-manifest", manifest.schemaVersion == 2 else {
                throw LibraryManagerError.invalidManifest("Unsupported manifest format or schema version.")
            }
            guard let resolvedURL = URL(string: manifest.url, relativeTo: validatedURL)?.absoluteURL else {
                throw LibraryManagerError.invalidManifest("Manifest library URL is invalid.")
            }
            let verifiedTargetURL = try Self.validateDownloadURL(resolvedURL.absoluteString)

            progress(0.0, "Downloading library...")
            let sqliteDownload = try await downloadFileOnDemand(from: verifiedTargetURL, progress: progress)
            defer { try? FileManager.default.removeItem(at: sqliteDownload.fileURL) }

            if Self.detectHTMLResponse(fileURL: sqliteDownload.fileURL, response: sqliteDownload.response) {
                throw LibraryManagerError.downloadFailed(
                    "The server returned an HTML webpage instead of a SQLite library file. Please verify the library link in the manifest."
                )
            }

            if let expectedHash = Self.nonEmpty(manifest.sha256)?.lowercased() {
                progress(1.0, "Verifying SHA-256...")
                let actualHash = try Self.sha256Hex(ofFileAt: sqliteDownload.fileURL)
                guard actualHash == expectedHash else {
                    throw LibraryManagerError.checksumMismatch(expected: expectedHash, actual: actualHash)
                }
            }

            try Task.checkCancellation()
            progress(1.0, "Validating & installing...")
            return try await Task.detached(priority: .userInitiated) {
                try LibraryManager.shared.importLocalFile(
                    from: sqliteDownload.fileURL,
                    mode: mode,
                    sourceURL: verifiedTargetURL.absoluteString
                )
            }.value
        }

        try Task.checkCancellation()
        progress(1.0, "Validating & installing...")
        return try await Task.detached(priority: .userInitiated) {
            try LibraryManager.shared.importLocalFile(
                from: firstDownload.fileURL,
                mode: mode,
                sourceURL: validatedURL.absoluteString
            )
        }.value
    }

    public func cancelActiveDownload() {
        downloadLock.lock()
        let task = activeDownloadTask
        let session = activeDownloadSession
        activeDownloadTask = nil
        activeDownloadSession = nil
        downloadLock.unlock()

        task?.cancel()
        session?.invalidateAndCancel()
    }

    // MARK: - Reset & Cloud Snapshot Installation

    public func installSyncedSnapshot(from url: URL, sourceURL: String? = nil) throws -> LibraryImportResult {
        try importLocalFile(from: url, mode: .replace, sourceURL: sourceURL)
    }

    public func removeExternalLibraryOnly() throws {
        operationLock.lock()
        defer { operationLock.unlock() }

        let activeURL = SongDatabase.externalLibraryDatabaseURL()
        Self.removeDatabaseAndSidecars(at: activeURL)
        SongDatabase.shared.reloadActiveDatabase()
    }

    public func resetToBuiltInLibrary() throws {
        try removeExternalLibraryOnly()
    }

    // MARK: - Export Active SQLite Library

    public func prepareExportableSQLiteCopy() throws -> URL {
        operationLock.lock()
        defer { operationLock.unlock() }

        guard let sourceURL = SongDatabase.activeDatabaseURL() else {
            throw LibraryManagerError.baseDatabaseMissing
        }
        let info = try SongDatabase.shared.loadLibraryInfo()
        let sanitizedVersion = Self.sanitizeExportFileComponent(info.version.isEmpty ? "1.0.0" : info.version)
        let prefix = info.isExternalLibrary ? "pianovis-library" : "pianovis-builtin"
        let fileName = "\(prefix)-\(sanitizedVersion).sqlite"

        let exportDir = FileManager.default.temporaryDirectory
            .appendingPathComponent("pianovis-export-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: exportDir, withIntermediateDirectories: true)
        let destinationURL = exportDir.appendingPathComponent(fileName)

        do {
            try FileManager.default.copyItem(at: sourceURL, to: destinationURL)
            Self.ensureWritable(at: destinationURL)
            try Self.ensureDeleteJournalMode(at: destinationURL)
            Self.removeSidecars(at: destinationURL)
            _ = try validateSQLiteLibrary(at: destinationURL)
            return destinationURL
        } catch {
            try? FileManager.default.removeItem(at: exportDir)
            throw error
        }
    }

    public func cleanupExportedSQLiteCopy(at url: URL) {
        let parent = url.deletingLastPathComponent()
        if parent.lastPathComponent.hasPrefix("pianovis-export-") {
            try? FileManager.default.removeItem(at: parent)
        } else {
            Self.removeDatabaseAndSidecars(at: url)
        }
    }

    private static func sanitizeExportFileComponent(_ raw: String) -> String {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        let allowed = CharacterSet.alphanumerics.union(CharacterSet(charactersIn: "._-"))
        let cleaned = trimmed.unicodeScalars.map { allowed.contains($0) ? Character($0) : "-" }
        let collapsed = String(cleaned).trimmingCharacters(in: CharacterSet(charactersIn: ".-_"))
        return collapsed.isEmpty ? "v1" : collapsed
    }

    // MARK: - Download Helpers

    private func downloadFileOnDemand(
        from url: URL,
        progress: @escaping @Sendable (Double?, String?) -> Void
    ) async throws -> (fileURL: URL, response: URLResponse) {
        let tempFileURL = FileManager.default.temporaryDirectory
            .appendingPathComponent("pianovis-download-\(UUID().uuidString).tmp")
        defer { clearActiveDownloadReferences() }

        let result: (URL, URLResponse) = try await withTaskCancellationHandler(operation: {
            try await withCheckedThrowingContinuation { continuation in
                let config = URLSessionConfiguration.ephemeral
                config.waitsForConnectivity = false
                config.timeoutIntervalForRequest = 30
                config.timeoutIntervalForResource = 600
                config.requestCachePolicy = .reloadIgnoringLocalCacheData

                let delegate = LibraryDownloadSessionDelegate(
                    destinationURL: tempFileURL,
                    progressHandler: progress,
                    continuation: continuation
                )
                let session = URLSession(configuration: config, delegate: delegate, delegateQueue: nil)
                let task = session.downloadTask(with: url)

                downloadLock.lock()
                activeDownloadSession = session
                activeDownloadTask = task
                downloadLock.unlock()

                if Task.isCancelled {
                    cancelActiveDownload()
                } else {
                    task.resume()
                }
            }
        }, onCancel: {
            cancelActiveDownload()
        })

        if let http = result.1 as? HTTPURLResponse, !(200...299).contains(http.statusCode) {
            try? FileManager.default.removeItem(at: tempFileURL)
            throw LibraryManagerError.downloadFailed("HTTP \(http.statusCode)")
        }
        return (result.0, result.1)
    }

    private func clearActiveDownloadReferences() {
        downloadLock.lock()
        let session = activeDownloadSession
        activeDownloadTask = nil
        activeDownloadSession = nil
        downloadLock.unlock()
        session?.finishTasksAndInvalidate()
    }

    private static func validateDownloadURL(_ raw: String) throws -> URL {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty,
              let components = URLComponents(string: trimmed),
              let scheme = components.scheme?.lowercased(),
              let host = components.host?.lowercased(),
              !host.isEmpty,
              let url = components.url else {
            throw LibraryManagerError.invalidURL("Please enter a valid URL.")
        }

        if scheme == "https" {
            return url
        }
        if scheme == "http", host == "127.0.0.1" || host == "localhost" {
            return url
        }
        throw LibraryManagerError.invalidURL("Only HTTPS URLs are allowed (HTTP is restricted to localhost).")
    }

    private static func detectHTMLResponse(fileURL: URL, response: URLResponse) -> Bool {
        if let http = response as? HTTPURLResponse,
           let contentType = http.value(forHTTPHeaderField: "Content-Type")?.lowercased(),
           contentType.contains("text/html") {
            return true
        }
        if let sample = try? readLeadingBytes(from: fileURL, count: 256), !sample.isEmpty {
            let trimmed = String(decoding: sample, as: UTF8.self)
                .trimmingCharacters(in: CharacterSet.whitespacesAndNewlines.union(CharacterSet(charactersIn: "\u{FEFF}")))
                .lowercased()
            if trimmed.hasPrefix("<!doctype html") || trimmed.hasPrefix("<html") {
                return true
            }
        }
        return false
    }

    private static func isManifestResponse(
        fileURL: URL,
        requestURL: URL,
        response: URLResponse
    ) -> Bool {
        if let http = response as? HTTPURLResponse,
           let contentType = http.value(forHTTPHeaderField: "Content-Type")?.lowercased(),
           contentType.contains("json") {
            return true
        }
        if requestURL.pathExtension.lowercased() == "json" {
            return true
        }
        if let sample = try? readLeadingBytes(from: fileURL, count: 64) {
            for byte in sample {
                if byte == 0x20 || byte == 0x09 || byte == 0x0A || byte == 0x0D {
                    continue
                }
                return byte == 0x7B // '{'
            }
        }
        return false
    }

    // MARK: - Merge Engine

    private static func performMerge(
        workDatabaseURL: URL,
        incomingDatabaseURL: URL,
        sourceURL: String?
    ) throws -> (added: Int, updated: Int, skippedDuplicates: Int, total: Int) {
        let db = try openHandle(at: workDatabaseURL, flags: SQLITE_OPEN_READWRITE | SQLITE_OPEN_FULLMUTEX)
        var attached = false
        var inTransaction = false
        defer {
            if inTransaction {
                try? execute(db: db, sql: "ROLLBACK;")
            }
            if attached {
                try? execute(db: db, sql: "DETACH DATABASE incoming;")
            }
            sqlite3_close_v2(db)
        }

        try execute(db: db, sql: "PRAGMA foreign_keys = ON;")
        try execute(db: db, sql: "PRAGMA busy_timeout = 5000;")

        // SQLite requires ATTACH DATABASE before starting a transaction.
        try attachDatabase(db: db, path: incomingDatabaseURL.path, schemaName: "incoming")
        attached = true

        try execute(db: db, sql: "BEGIN IMMEDIATE;")
        inTransaction = true

        var existingById = try loadExistingSongs(db: db)
        var idByHash: [String: String] = [:]
        var idBySlug: [String: String] = [:]
        idByHash.reserveCapacity(existingById.count)
        idBySlug.reserveCapacity(existingById.count)
        for row in existingById.values {
            if !row.contentHash.isEmpty, idByHash[row.contentHash] == nil {
                idByHash[row.contentHash] = row.id
            }
            idBySlug[row.slug] = row.id
        }
        var songIdByScoreStem = try loadExistingScoreStems(db: db)

        let incomingPackages = try readIncomingPackages(db: db)
        let incomingPacks = try readIncomingPacks(db: db)
        let incomingSources = try readIncomingSources(db: db)

        var addedCount = 0
        var updatedCount = 0
        var skippedDuplicateCount = 0

        let insertSongStmt = try prepare(
            db: db,
            sql: """
                INSERT INTO main.songs (
                    id, slug, sort_order, category, title_zh, title_en, composer, composer_en, artist_zh,
                    difficulty, bpm, total_beats, duration_sec, note_count, key_id, key_sharps,
                    time_sig_num, time_sig_den, popularity_rank, popularity_score, score_key,
                    copyright_status, license, source_repo, pack_id, content_hash, search_text,
                    updated_at, json_payload
                ) VALUES (
                    ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9,
                    ?10, ?11, ?12, ?13, ?14, ?15, ?16,
                    ?17, ?18, ?19, ?20, ?21,
                    ?22, ?23, ?24, ?25, ?26, ?27,
                    ?28, ?29
                );
                """
        )
        defer { sqlite3_finalize(insertSongStmt) }

        let updateSongStmt = try prepare(
            db: db,
            sql: """
                UPDATE main.songs SET
                    slug = ?2, sort_order = ?3, category = ?4, title_zh = ?5, title_en = ?6,
                    composer = ?7, composer_en = ?8, artist_zh = ?9, difficulty = ?10, bpm = ?11,
                    total_beats = ?12, duration_sec = ?13, note_count = ?14, key_id = ?15, key_sharps = ?16,
                    time_sig_num = ?17, time_sig_den = ?18, popularity_rank = ?19, popularity_score = ?20,
                    score_key = ?21, copyright_status = ?22, license = ?23, source_repo = ?24,
                    pack_id = ?25, content_hash = ?26, search_text = ?27, updated_at = ?28, json_payload = ?29
                WHERE id = ?1;
                """
        )
        defer { sqlite3_finalize(updateSongStmt) }

        let upsertScoreStmt = try prepare(
            db: db,
            sql: """
                INSERT INTO main.scores (song_id, score_stem, compression, raw_size, content_hash, payload)
                VALUES (?1, ?2, ?3, ?4, ?5, ?6)
                ON CONFLICT(song_id) DO UPDATE SET
                    score_stem = excluded.score_stem,
                    compression = excluded.compression,
                    raw_size = excluded.raw_size,
                    content_hash = excluded.content_hash,
                    payload = excluded.payload;
                """
        )
        defer { sqlite3_finalize(upsertScoreStmt) }

        let upsertPreviewStmt = try prepare(
            db: db,
            sql: """
                INSERT INTO main.previews (
                    song_id, start_sec, end_sec, total_sec, beats_per_measure, start_beat,
                    end_beat, pickup_beats, min_midi, max_midi, note_count, notes_blob, chords_json
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
                ON CONFLICT(song_id) DO UPDATE SET
                    start_sec = excluded.start_sec,
                    end_sec = excluded.end_sec,
                    total_sec = excluded.total_sec,
                    beats_per_measure = excluded.beats_per_measure,
                    start_beat = excluded.start_beat,
                    end_beat = excluded.end_beat,
                    pickup_beats = excluded.pickup_beats,
                    min_midi = excluded.min_midi,
                    max_midi = excluded.max_midi,
                    note_count = excluded.note_count,
                    notes_blob = excluded.notes_blob,
                    chords_json = excluded.chords_json;
                """
        )
        defer { sqlite3_finalize(upsertPreviewStmt) }

        let nowUnix = Int64(Date().timeIntervalSince1970)

        for pkg in incomingPackages {
            if let existing = existingById[pkg.id] {
                if existing.contentHash == pkg.contentHash && existing.jsonPayload == pkg.jsonPayload {
                    skippedDuplicateCount += 1
                    continue
                }

                let resolvedSlug = resolveUniqueSlug(
                    preferred: pkg.slug,
                    songId: pkg.id,
                    contentHash: pkg.contentHash,
                    idBySlug: idBySlug
                )
                let resolvedPayload = resolvedSlug == pkg.slug
                    ? pkg.jsonPayload
                    : rewriteSlugInJSON(pkg.jsonPayload, slug: resolvedSlug)
                let resolvedStem = resolveUniqueScoreStem(
                    preferred: pkg.scoreStem,
                    songId: pkg.id,
                    contentHash: pkg.contentHash,
                    songIdByStem: songIdByScoreStem
                )

                try bindSongStatement(
                    db: db,
                    stmt: updateSongStmt,
                    pkg: pkg,
                    slug: resolvedSlug,
                    jsonPayload: resolvedPayload,
                    updatedAt: pkg.updatedAt > 0 ? pkg.updatedAt : nowUnix
                )
                try stepDone(db: db, stmt: updateSongStmt)
                sqlite3_reset(updateSongStmt)
                sqlite3_clear_bindings(updateSongStmt)

                try bindAndStepScore(db: db, stmt: upsertScoreStmt, pkg: pkg, scoreStem: resolvedStem)
                try bindAndStepPreview(db: db, stmt: upsertPreviewStmt, pkg: pkg)

                if existing.slug != resolvedSlug {
                    idBySlug.removeValue(forKey: existing.slug)
                }
                if !existing.contentHash.isEmpty, idByHash[existing.contentHash] == pkg.id {
                    idByHash.removeValue(forKey: existing.contentHash)
                }
                existingById[pkg.id] = ExistingSongRow(
                    id: pkg.id,
                    slug: resolvedSlug,
                    contentHash: pkg.contentHash,
                    jsonPayload: resolvedPayload
                )
                idBySlug[resolvedSlug] = pkg.id
                if !pkg.contentHash.isEmpty {
                    idByHash[pkg.contentHash] = pkg.id
                }
                for (stemKey, ownerId) in songIdByScoreStem where ownerId == pkg.id && stemKey != resolvedStem {
                    songIdByScoreStem.removeValue(forKey: stemKey)
                }
                songIdByScoreStem[resolvedStem] = pkg.id
                updatedCount += 1
            } else {
                if !pkg.contentHash.isEmpty, idByHash[pkg.contentHash] != nil {
                    skippedDuplicateCount += 1
                    continue
                }

                let resolvedSlug = resolveUniqueSlug(
                    preferred: pkg.slug,
                    songId: pkg.id,
                    contentHash: pkg.contentHash,
                    idBySlug: idBySlug
                )
                let resolvedPayload = resolvedSlug == pkg.slug
                    ? pkg.jsonPayload
                    : rewriteSlugInJSON(pkg.jsonPayload, slug: resolvedSlug)
                let resolvedStem = resolveUniqueScoreStem(
                    preferred: pkg.scoreStem,
                    songId: pkg.id,
                    contentHash: pkg.contentHash,
                    songIdByStem: songIdByScoreStem
                )

                try bindSongStatement(
                    db: db,
                    stmt: insertSongStmt,
                    pkg: pkg,
                    slug: resolvedSlug,
                    jsonPayload: resolvedPayload,
                    updatedAt: pkg.updatedAt > 0 ? pkg.updatedAt : nowUnix
                )
                try stepDone(db: db, stmt: insertSongStmt)
                sqlite3_reset(insertSongStmt)
                sqlite3_clear_bindings(insertSongStmt)

                try bindAndStepScore(db: db, stmt: upsertScoreStmt, pkg: pkg, scoreStem: resolvedStem)
                try bindAndStepPreview(db: db, stmt: upsertPreviewStmt, pkg: pkg)

                existingById[pkg.id] = ExistingSongRow(
                    id: pkg.id,
                    slug: resolvedSlug,
                    contentHash: pkg.contentHash,
                    jsonPayload: resolvedPayload
                )
                idBySlug[resolvedSlug] = pkg.id
                if !pkg.contentHash.isEmpty {
                    idByHash[pkg.contentHash] = pkg.id
                }
                songIdByScoreStem[resolvedStem] = pkg.id
                addedCount += 1
            }
        }

        // Merge pack metadata
        let upsertPackStmt = try prepare(
            db: db,
            sql: """
                INSERT INTO main.packs (
                    pack_id, edition, name_zh, name_en, version, source_url, song_count, content_digest, installed_at
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
                ON CONFLICT(pack_id) DO UPDATE SET
                    edition = excluded.edition,
                    name_zh = excluded.name_zh,
                    name_en = excluded.name_en,
                    version = excluded.version,
                    source_url = COALESCE(excluded.source_url, main.packs.source_url),
                    song_count = excluded.song_count,
                    content_digest = excluded.content_digest,
                    installed_at = excluded.installed_at;
                """
        )
        defer { sqlite3_finalize(upsertPackStmt) }

        for pack in incomingPacks {
            try bindText(db: db, stmt: upsertPackStmt, index: 1, value: pack.packId)
            try bindText(db: db, stmt: upsertPackStmt, index: 2, value: pack.edition)
            try bindText(db: db, stmt: upsertPackStmt, index: 3, value: pack.nameZh)
            try bindText(db: db, stmt: upsertPackStmt, index: 4, value: pack.nameEn)
            try bindText(db: db, stmt: upsertPackStmt, index: 5, value: pack.version)
            try bindOptionalText(db: db, stmt: upsertPackStmt, index: 6, value: sourceURL ?? pack.sourceURL)
            sqlite3_bind_int64(upsertPackStmt, 7, pack.songCount)
            try bindText(db: db, stmt: upsertPackStmt, index: 8, value: pack.contentDigest)
            sqlite3_bind_int64(upsertPackStmt, 9, nowUnix)
            try stepDone(db: db, stmt: upsertPackStmt)
            sqlite3_reset(upsertPackStmt)
            sqlite3_clear_bindings(upsertPackStmt)
        }

        // Merge source metadata and recompute exact counts from main.songs
        let upsertSourceStmt = try prepare(
            db: db,
            sql: """
                INSERT INTO main.sources (repo_name, url, stars, license, song_count, snapshot_date)
                VALUES (?1, ?2, ?3, ?4, 0, ?5)
                ON CONFLICT(repo_name) DO UPDATE SET
                    url = COALESCE(NULLIF(excluded.url, ''), main.sources.url),
                    stars = COALESCE(excluded.stars, main.sources.stars),
                    license = CASE WHEN excluded.license != '' THEN excluded.license ELSE main.sources.license END,
                    snapshot_date = CASE WHEN excluded.snapshot_date != '' THEN excluded.snapshot_date ELSE main.sources.snapshot_date END;
                """
        )
        defer { sqlite3_finalize(upsertSourceStmt) }

        for src in incomingSources {
            try bindText(db: db, stmt: upsertSourceStmt, index: 1, value: src.repoName)
            try bindOptionalText(db: db, stmt: upsertSourceStmt, index: 2, value: src.url)
            if let stars = src.stars {
                sqlite3_bind_int64(upsertSourceStmt, 3, stars)
            } else {
                sqlite3_bind_null(upsertSourceStmt, 3)
            }
            try bindText(db: db, stmt: upsertSourceStmt, index: 4, value: src.license)
            try bindText(db: db, stmt: upsertSourceStmt, index: 5, value: src.snapshotDate)
            try stepDone(db: db, stmt: upsertSourceStmt)
            sqlite3_reset(upsertSourceStmt)
            sqlite3_clear_bindings(upsertSourceStmt)
        }

        try recomputeSourceCounts(db: db)

        // Merge localized song metadata when incoming database carries song_i18n
        if tableExists(db: db, schema: "incoming", name: "song_i18n") {
            try execute(
                db: db,
                sql: """
                    CREATE TABLE IF NOT EXISTS main.song_i18n (
                        song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
                        locale TEXT NOT NULL CHECK (locale IN ('zh-Hant','ja','ko','fr','de','es')),
                        title TEXT NOT NULL DEFAULT '',
                        composer TEXT NOT NULL DEFAULT '',
                        catalog_opus TEXT NOT NULL DEFAULT '',
                        description TEXT NOT NULL DEFAULT '',
                        technique_focus_json TEXT NOT NULL DEFAULT '[]',
                        era_or_style TEXT NOT NULL DEFAULT '',
                        original_lang TEXT NOT NULL DEFAULT '',
                        detailed_intro TEXT NOT NULL DEFAULT '',
                        practice_tips_json TEXT NOT NULL DEFAULT '[]',
                        aliases_json TEXT NOT NULL DEFAULT '[]',
                        PRIMARY KEY (song_id, locale)
                    );
                    CREATE INDEX IF NOT EXISTS main.idx_song_i18n_locale ON song_i18n(locale, song_id);
                    """
            )
            try execute(
                db: db,
                sql: """
                    INSERT INTO main.song_i18n (
                        song_id, locale, title, composer, catalog_opus, description,
                        technique_focus_json, era_or_style, original_lang,
                        detailed_intro, practice_tips_json, aliases_json
                    )
                    SELECT
                        i.song_id, i.locale, i.title, i.composer, i.catalog_opus, i.description,
                        i.technique_focus_json, i.era_or_style, i.original_lang,
                        i.detailed_intro, i.practice_tips_json, i.aliases_json
                    FROM incoming.song_i18n i
                    JOIN main.songs s ON s.id = i.song_id
                    WHERE true
                    ON CONFLICT(song_id, locale) DO UPDATE SET
                        title = excluded.title,
                        composer = excluded.composer,
                        catalog_opus = excluded.catalog_opus,
                        description = excluded.description,
                        technique_focus_json = excluded.technique_focus_json,
                        era_or_style = excluded.era_or_style,
                        original_lang = excluded.original_lang,
                        detailed_intro = excluded.detailed_intro,
                        practice_tips_json = excluded.practice_tips_json,
                        aliases_json = excluded.aliases_json;
                    """
            )
        }

        // Update meta summary
        let finalSongCount = try queryScalarInt(db: db, sql: "SELECT COUNT(*) FROM main.songs;")
        let finalScoreCount = try queryScalarInt(db: db, sql: "SELECT COUNT(*) FROM main.scores;")
        let finalPreviewCount = try queryScalarInt(db: db, sql: "SELECT COUNT(*) FROM main.previews;")
        let finalI18nCount = tableExists(db: db, schema: "main", name: "song_i18n")
            ? (try queryScalarInt(db: db, sql: "SELECT COUNT(*) FROM main.song_i18n;"))
            : 0
        let presentCategories = try readDistinctCategories(db: db)
        let mergedEdition = allCategories.isSubset(of: presentCategories) ? "full" : "merged"
        let digest = try computeContentDigest(db: db)
        let updatedISO = ISO8601DateFormatter().string(from: Date())

        var metaUpdates: [(String, String)] = [
            ("schema_version", "2"),
            ("format", "pianovis-library"),
            ("edition", mergedEdition),
            ("pack_id", mergedEdition == "full" ? "pianovis-full" : "pianovis-merged"),
            ("pack_name_zh", mergedEdition == "full" ? "曲库" : "已合并曲库"),
            ("pack_name_en", mergedEdition == "full" ? "Score Library" : "Merged Library"),
            ("song_count", String(finalSongCount)),
            ("score_count", String(finalScoreCount)),
            ("preview_count", String(finalPreviewCount)),
            ("content_digest", digest),
            ("updated_at", updatedISO),
        ]
        if finalI18nCount > 0 {
            metaUpdates.append(("i18n_locales", "zh-Hans,zh-Hant,en,ja,ko,fr,de,es"))
            metaUpdates.append(("i18n_row_count", String(finalI18nCount)))
        }
        try upsertMetaEntries(db: db, entries: metaUpdates)

        try execute(db: db, sql: "COMMIT;")
        inTransaction = false

        try execute(db: db, sql: "DETACH DATABASE incoming;")
        attached = false

        let check = try querySingleText(db: db, sql: "PRAGMA quick_check;")
        guard check == "ok" else {
            throw LibraryManagerError.sqliteFailed("Post-merge integrity check failed: \(check ?? "unknown").")
        }
        try execute(db: db, sql: "PRAGMA journal_mode = DELETE;")

        return (addedCount, updatedCount, skippedDuplicateCount, finalSongCount)
    }

    private static func updatePackSourceURL(at dbURL: URL, packId: String, sourceURL: String) throws {
        let db = try openHandle(at: dbURL, flags: SQLITE_OPEN_READWRITE | SQLITE_OPEN_FULLMUTEX)
        defer { sqlite3_close_v2(db) }
        try execute(db: db, sql: "PRAGMA busy_timeout = 5000;")

        let stmt = try prepare(db: db, sql: "UPDATE packs SET source_url = ?1 WHERE pack_id = ?2;")
        defer { sqlite3_finalize(stmt) }
        try bindText(db: db, stmt: stmt, index: 1, value: sourceURL)
        try bindText(db: db, stmt: stmt, index: 2, value: packId)
        try stepDone(db: db, stmt: stmt)

        if sqlite3_changes(db) == 0 {
            let fallbackStmt = try prepare(db: db, sql: "UPDATE packs SET source_url = ?1;")
            defer { sqlite3_finalize(fallbackStmt) }
            try bindText(db: db, stmt: fallbackStmt, index: 1, value: sourceURL)
            try stepDone(db: db, stmt: fallbackStmt)
        }
        try execute(db: db, sql: "PRAGMA journal_mode = DELETE;")
    }

    private static func sampleVerifyFirstSong(db: OpaquePointer) throws {
        let songSql = "SELECT id, json_payload FROM songs ORDER BY sort_order ASC, id ASC LIMIT 1;"
        let songStmt = try prepare(db: db, sql: songSql)
        defer { sqlite3_finalize(songStmt) }
        guard sqlite3_step(songStmt) == SQLITE_ROW,
              let songId = readColumnString(songStmt, index: 0),
              let jsonText = readColumnString(songStmt, index: 1),
              let jsonData = jsonText.data(using: .utf8) else {
            throw LibraryManagerError.invalidFile("Unable to read sample song row.")
        }
        do {
            _ = try JSONDecoder().decode(SongCatalogEntry.self, from: jsonData)
        } catch {
            throw LibraryManagerError.invalidFile("Sample song catalog JSON failed to decode: \(error.localizedDescription)")
        }

        let scoreStmt = try prepare(db: db, sql: "SELECT raw_size, payload FROM scores WHERE song_id = ?1 LIMIT 1;")
        defer { sqlite3_finalize(scoreStmt) }
        try bindText(db: db, stmt: scoreStmt, index: 1, value: songId)
        guard sqlite3_step(scoreStmt) == SQLITE_ROW else {
            throw LibraryManagerError.invalidFile("Missing score row for sample song '\(songId)'.")
        }
        let rawSize = Int(sqlite3_column_int64(scoreStmt, 0))
        let compressed = readColumnBlob(scoreStmt, index: 1)
        let decompressed = try SongDatabase.decompressRawDeflate(compressed, expectedSize: rawSize)
        let decodedScore = try JSONDecoder().decode(SongScore.self, from: decompressed)
        guard !decodedScore.notes.isEmpty else {
            throw LibraryManagerError.invalidFile("Sample score for '\(songId)' has no notes.")
        }

        let previewStmt = try prepare(
            db: db,
            sql: "SELECT note_count, notes_blob, chords_json FROM previews WHERE song_id = ?1 LIMIT 1;"
        )
        defer { sqlite3_finalize(previewStmt) }
        try bindText(db: db, stmt: previewStmt, index: 1, value: songId)
        guard sqlite3_step(previewStmt) == SQLITE_ROW else {
            throw LibraryManagerError.invalidFile("Missing preview row for sample song '\(songId)'.")
        }
        let noteCount = Int(sqlite3_column_int64(previewStmt, 0))
        let notesBlob = readColumnBlob(previewStmt, index: 1)
        let chordsJSON = readColumnString(previewStmt, index: 2) ?? "[]"
        let notes = try SongPreviewPack.decodePlanarNotes(notesBlob, noteCount: noteCount)
        guard !notes.isEmpty else {
            throw LibraryManagerError.invalidFile("Sample preview for '\(songId)' has no notes.")
        }
        _ = SongPreviewPack.decodeChordsJSON(chordsJSON)
    }

    private static func loadExistingSongs(db: OpaquePointer) throws -> [String: ExistingSongRow] {
        let stmt = try prepare(db: db, sql: "SELECT id, slug, content_hash, json_payload FROM main.songs;")
        defer { sqlite3_finalize(stmt) }
        var map: [String: ExistingSongRow] = [:]
        while sqlite3_step(stmt) == SQLITE_ROW {
            guard let id = readColumnString(stmt, index: 0),
                  let slug = readColumnString(stmt, index: 1),
                  let contentHash = readColumnString(stmt, index: 2),
                  let jsonPayload = readColumnString(stmt, index: 3) else {
                continue
            }
            map[id] = ExistingSongRow(id: id, slug: slug, contentHash: contentHash, jsonPayload: jsonPayload)
        }
        return map
    }

    private static func loadExistingScoreStems(db: OpaquePointer) throws -> [String: String] {
        let stmt = try prepare(db: db, sql: "SELECT score_stem, song_id FROM main.scores;")
        defer { sqlite3_finalize(stmt) }
        var map: [String: String] = [:]
        while sqlite3_step(stmt) == SQLITE_ROW {
            guard let stem = readColumnString(stmt, index: 0),
                  let songId = readColumnString(stmt, index: 1) else {
                continue
            }
            map[stem] = songId
        }
        return map
    }

    private static func readIncomingPackages(db: OpaquePointer) throws -> [IncomingSongPackage] {
        let sql = """
            SELECT
                s.id, s.slug, s.sort_order, s.category, s.title_zh, s.title_en,
                s.composer, s.composer_en, s.artist_zh, s.difficulty, s.bpm,
                s.total_beats, s.duration_sec, s.note_count, s.key_id, s.key_sharps,
                s.time_sig_num, s.time_sig_den, s.popularity_rank, s.popularity_score,
                s.score_key, s.copyright_status, s.license, s.source_repo, s.pack_id,
                s.content_hash, s.search_text, s.updated_at, s.json_payload,
                sc.score_stem, sc.compression, sc.raw_size, sc.content_hash, sc.payload,
                p.start_sec, p.end_sec, p.total_sec, p.beats_per_measure, p.start_beat,
                p.end_beat, p.pickup_beats, p.min_midi, p.max_midi, p.note_count,
                p.notes_blob, p.chords_json
            FROM incoming.songs s
            JOIN incoming.scores sc ON sc.song_id = s.id
            JOIN incoming.previews p ON p.song_id = s.id
            ORDER BY s.sort_order ASC, s.id ASC;
            """
        let stmt = try prepare(db: db, sql: sql)
        defer { sqlite3_finalize(stmt) }

        var list: [IncomingSongPackage] = []
        while true {
            let rc = sqlite3_step(stmt)
            if rc == SQLITE_DONE { break }
            guard rc == SQLITE_ROW else {
                throw LibraryManagerError.sqliteFailed(lastErrorMessage(db))
            }
            guard let id = readColumnString(stmt, index: 0),
                  let slug = readColumnString(stmt, index: 1),
                  let category = readColumnString(stmt, index: 3),
                  let jsonPayload = readColumnString(stmt, index: 28) else {
                continue
            }
            list.append(
                IncomingSongPackage(
                    id: id,
                    slug: slug,
                    sortOrder: sqlite3_column_int64(stmt, 2),
                    category: category,
                    titleZh: readColumnString(stmt, index: 4) ?? "",
                    titleEn: readColumnString(stmt, index: 5) ?? "",
                    composer: readColumnString(stmt, index: 6) ?? "",
                    composerEn: readColumnString(stmt, index: 7) ?? "",
                    artistZh: readColumnString(stmt, index: 8) ?? "",
                    difficulty: sqlite3_column_int64(stmt, 9),
                    bpm: sqlite3_column_double(stmt, 10),
                    totalBeats: sqlite3_column_double(stmt, 11),
                    durationSec: sqlite3_column_double(stmt, 12),
                    noteCount: sqlite3_column_int64(stmt, 13),
                    keyId: readColumnString(stmt, index: 14) ?? "C-major",
                    keySharps: sqlite3_column_int64(stmt, 15),
                    timeSigNum: sqlite3_column_int64(stmt, 16),
                    timeSigDen: sqlite3_column_int64(stmt, 17),
                    popularityRank: sqlite3_column_int64(stmt, 18),
                    popularityScore: sqlite3_column_int64(stmt, 19),
                    scoreKey: readColumnString(stmt, index: 20) ?? "scores/\(id).json",
                    copyrightStatus: readColumnString(stmt, index: 21) ?? "external",
                    license: readColumnString(stmt, index: 22) ?? "",
                    sourceRepo: readColumnString(stmt, index: 23) ?? "",
                    packId: readColumnString(stmt, index: 24) ?? "pianovis-expansion",
                    contentHash: readColumnString(stmt, index: 25) ?? "",
                    searchText: readColumnString(stmt, index: 26) ?? "",
                    updatedAt: sqlite3_column_int64(stmt, 27),
                    jsonPayload: jsonPayload,
                    scoreStem: readColumnString(stmt, index: 29) ?? id,
                    scoreCompression: readColumnString(stmt, index: 30) ?? "deflate-raw",
                    scoreRawSize: sqlite3_column_int64(stmt, 31),
                    scoreContentHash: readColumnString(stmt, index: 32) ?? "",
                    scorePayload: readColumnBlob(stmt, index: 33),
                    previewStartSec: sqlite3_column_double(stmt, 34),
                    previewEndSec: sqlite3_column_double(stmt, 35),
                    previewTotalSec: sqlite3_column_double(stmt, 36),
                    previewBeatsPerMeasure: sqlite3_column_double(stmt, 37),
                    previewStartBeat: sqlite3_column_double(stmt, 38),
                    previewEndBeat: sqlite3_column_double(stmt, 39),
                    previewPickupBeats: sqlite3_column_double(stmt, 40),
                    previewMinMidi: sqlite3_column_int64(stmt, 41),
                    previewMaxMidi: sqlite3_column_int64(stmt, 42),
                    previewNoteCount: sqlite3_column_int64(stmt, 43),
                    previewNotesBlob: readColumnBlob(stmt, index: 44),
                    previewChordsJSON: readColumnString(stmt, index: 45) ?? "[]"
                )
            )
        }
        return list
    }

    private static func readIncomingPacks(db: OpaquePointer) throws -> [IncomingPackRow] {
        let sql = """
            SELECT pack_id, edition, name_zh, name_en, version, source_url, song_count, content_digest
            FROM incoming.packs;
            """
        let stmt = try prepare(db: db, sql: sql)
        defer { sqlite3_finalize(stmt) }
        var rows: [IncomingPackRow] = []
        while sqlite3_step(stmt) == SQLITE_ROW {
            guard let packId = readColumnString(stmt, index: 0) else { continue }
            rows.append(
                IncomingPackRow(
                    packId: packId,
                    edition: readColumnString(stmt, index: 1) ?? "expansion",
                    nameZh: readColumnString(stmt, index: 2) ?? packId,
                    nameEn: readColumnString(stmt, index: 3) ?? packId,
                    version: readColumnString(stmt, index: 4) ?? "1",
                    sourceURL: nonEmpty(readColumnString(stmt, index: 5)),
                    songCount: sqlite3_column_int64(stmt, 6),
                    contentDigest: readColumnString(stmt, index: 7) ?? ""
                )
            )
        }
        return rows
    }

    private static func readIncomingSources(db: OpaquePointer) throws -> [IncomingSourceRow] {
        let sql = "SELECT repo_name, url, stars, license, snapshot_date FROM incoming.sources;"
        let stmt = try prepare(db: db, sql: sql)
        defer { sqlite3_finalize(stmt) }
        var rows: [IncomingSourceRow] = []
        while sqlite3_step(stmt) == SQLITE_ROW {
            guard let repoName = readColumnString(stmt, index: 0), !repoName.isEmpty else { continue }
            let stars: Int64? = sqlite3_column_type(stmt, 2) == SQLITE_NULL
                ? nil
                : sqlite3_column_int64(stmt, 2)
            rows.append(
                IncomingSourceRow(
                    repoName: repoName,
                    url: nonEmpty(readColumnString(stmt, index: 1)),
                    stars: stars,
                    license: readColumnString(stmt, index: 3) ?? "",
                    snapshotDate: readColumnString(stmt, index: 4) ?? ""
                )
            )
        }
        return rows
    }

    private static func resolveUniqueSlug(
        preferred: String,
        songId: String,
        contentHash: String,
        idBySlug: [String: String]
    ) -> String {
        if let owner = idBySlug[preferred], owner != songId {
            let suffix = String(contentHash.prefix(6)).isEmpty ? "ext" : String(contentHash.prefix(6))
            let base = "\(preferred)-\(suffix)"
            if idBySlug[base] == nil || idBySlug[base] == songId {
                return base
            }
            var counter = 2
            while let other = idBySlug["\(base)-\(counter)"], other != songId {
                counter += 1
            }
            return "\(base)-\(counter)"
        }
        return preferred
    }

    private static func resolveUniqueScoreStem(
        preferred: String,
        songId: String,
        contentHash: String,
        songIdByStem: [String: String]
    ) -> String {
        if let owner = songIdByStem[preferred], owner != songId {
            if songIdByStem[songId] == nil || songIdByStem[songId] == songId {
                return songId
            }
            let suffix = String(contentHash.prefix(6)).isEmpty ? "ext" : String(contentHash.prefix(6))
            let base = "\(songId)-\(suffix)"
            if songIdByStem[base] == nil || songIdByStem[base] == songId {
                return base
            }
            var counter = 2
            while let other = songIdByStem["\(base)-\(counter)"], other != songId {
                counter += 1
            }
            return "\(base)-\(counter)"
        }
        return preferred
    }

    private static func rewriteSlugInJSON(_ jsonPayload: String, slug: String) -> String {
        guard let data = jsonPayload.data(using: .utf8),
              var dict = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else {
            return jsonPayload
        }
        dict["slug"] = slug
        guard let updatedData = try? JSONSerialization.data(withJSONObject: dict),
              let updatedText = String(data: updatedData, encoding: .utf8) else {
            return jsonPayload
        }
        return updatedText
    }

    private static func recomputeSourceCounts(db: OpaquePointer) throws {
        try execute(db: db, sql: "UPDATE main.sources SET song_count = 0;")
        let countStmt = try prepare(
            db: db,
            sql: "SELECT source_repo, COUNT(*) FROM main.songs WHERE source_repo != '' GROUP BY source_repo;"
        )
        defer { sqlite3_finalize(countStmt) }

        var counts: [(String, Int64)] = []
        while sqlite3_step(countStmt) == SQLITE_ROW {
            if let repo = readColumnString(countStmt, index: 0), !repo.isEmpty {
                counts.append((repo, sqlite3_column_int64(countStmt, 1)))
            }
        }

        let updateStmt = try prepare(
            db: db,
            sql: """
                INSERT INTO main.sources (repo_name, url, stars, license, song_count, snapshot_date)
                VALUES (?1, NULL, NULL, '', ?2, '')
                ON CONFLICT(repo_name) DO UPDATE SET song_count = excluded.song_count;
                """
        )
        defer { sqlite3_finalize(updateStmt) }

        for (repo, count) in counts {
            try bindText(db: db, stmt: updateStmt, index: 1, value: repo)
            sqlite3_bind_int64(updateStmt, 2, count)
            try stepDone(db: db, stmt: updateStmt)
            sqlite3_reset(updateStmt)
            sqlite3_clear_bindings(updateStmt)
        }
        try execute(db: db, sql: "DELETE FROM main.sources WHERE song_count <= 0;")
    }

    private static func readDistinctCategories(db: OpaquePointer) throws -> Set<String> {
        let stmt = try prepare(db: db, sql: "SELECT DISTINCT category FROM main.songs;")
        defer { sqlite3_finalize(stmt) }
        var categories: Set<String> = []
        while sqlite3_step(stmt) == SQLITE_ROW {
            if let cat = readColumnString(stmt, index: 0) {
                categories.insert(cat)
            }
        }
        return categories
    }

    private static func computeContentDigest(db: OpaquePointer) throws -> String {
        let stmt = try prepare(db: db, sql: "SELECT id, content_hash FROM main.songs ORDER BY id ASC;")
        defer { sqlite3_finalize(stmt) }
        var hasher = SHA256()
        while sqlite3_step(stmt) == SQLITE_ROW {
            let id = readColumnString(stmt, index: 0) ?? ""
            let hash = readColumnString(stmt, index: 1) ?? ""
            let line = "\(id):\(hash)\n"
            if let data = line.data(using: .utf8) {
                hasher.update(data: data)
            }
        }
        return hasher.finalize().map { String(format: "%02x", $0) }.joined()
    }

    private static func upsertMetaEntries(db: OpaquePointer, entries: [(String, String)]) throws {
        let stmt = try prepare(
            db: db,
            sql: """
                INSERT INTO main.meta (key, value) VALUES (?1, ?2)
                ON CONFLICT(key) DO UPDATE SET value = excluded.value;
                """
        )
        defer { sqlite3_finalize(stmt) }
        for (key, value) in entries {
            try bindText(db: db, stmt: stmt, index: 1, value: key)
            try bindText(db: db, stmt: stmt, index: 2, value: value)
            try stepDone(db: db, stmt: stmt)
            sqlite3_reset(stmt)
            sqlite3_clear_bindings(stmt)
        }
    }

    private static func bindSongStatement(
        db: OpaquePointer,
        stmt: OpaquePointer,
        pkg: IncomingSongPackage,
        slug: String,
        jsonPayload: String,
        updatedAt: Int64
    ) throws {
        try bindText(db: db, stmt: stmt, index: 1, value: pkg.id)
        try bindText(db: db, stmt: stmt, index: 2, value: slug)
        sqlite3_bind_int64(stmt, 3, pkg.sortOrder)
        try bindText(db: db, stmt: stmt, index: 4, value: pkg.category)
        try bindText(db: db, stmt: stmt, index: 5, value: pkg.titleZh)
        try bindText(db: db, stmt: stmt, index: 6, value: pkg.titleEn)
        try bindText(db: db, stmt: stmt, index: 7, value: pkg.composer)
        try bindText(db: db, stmt: stmt, index: 8, value: pkg.composerEn)
        try bindText(db: db, stmt: stmt, index: 9, value: pkg.artistZh)
        sqlite3_bind_int64(stmt, 10, pkg.difficulty)
        sqlite3_bind_double(stmt, 11, pkg.bpm)
        sqlite3_bind_double(stmt, 12, pkg.totalBeats)
        sqlite3_bind_double(stmt, 13, pkg.durationSec)
        sqlite3_bind_int64(stmt, 14, pkg.noteCount)
        try bindText(db: db, stmt: stmt, index: 15, value: pkg.keyId)
        sqlite3_bind_int64(stmt, 16, pkg.keySharps)
        sqlite3_bind_int64(stmt, 17, pkg.timeSigNum)
        sqlite3_bind_int64(stmt, 18, pkg.timeSigDen)
        sqlite3_bind_int64(stmt, 19, pkg.popularityRank)
        sqlite3_bind_int64(stmt, 20, pkg.popularityScore)
        try bindText(db: db, stmt: stmt, index: 21, value: pkg.scoreKey)
        try bindText(db: db, stmt: stmt, index: 22, value: pkg.copyrightStatus)
        try bindText(db: db, stmt: stmt, index: 23, value: pkg.license)
        try bindText(db: db, stmt: stmt, index: 24, value: pkg.sourceRepo)
        try bindText(db: db, stmt: stmt, index: 25, value: pkg.packId)
        try bindText(db: db, stmt: stmt, index: 26, value: pkg.contentHash)
        try bindText(db: db, stmt: stmt, index: 27, value: pkg.searchText)
        sqlite3_bind_int64(stmt, 28, updatedAt)
        try bindText(db: db, stmt: stmt, index: 29, value: jsonPayload)
    }

    private static func bindAndStepScore(
        db: OpaquePointer,
        stmt: OpaquePointer,
        pkg: IncomingSongPackage,
        scoreStem: String
    ) throws {
        try bindText(db: db, stmt: stmt, index: 1, value: pkg.id)
        try bindText(db: db, stmt: stmt, index: 2, value: scoreStem)
        try bindText(db: db, stmt: stmt, index: 3, value: pkg.scoreCompression)
        sqlite3_bind_int64(stmt, 4, pkg.scoreRawSize)
        try bindText(db: db, stmt: stmt, index: 5, value: pkg.scoreContentHash)
        try bindBlob(db: db, stmt: stmt, index: 6, data: pkg.scorePayload)
        try stepDone(db: db, stmt: stmt)
        sqlite3_reset(stmt)
        sqlite3_clear_bindings(stmt)
    }

    private static func bindAndStepPreview(
        db: OpaquePointer,
        stmt: OpaquePointer,
        pkg: IncomingSongPackage
    ) throws {
        try bindText(db: db, stmt: stmt, index: 1, value: pkg.id)
        sqlite3_bind_double(stmt, 2, pkg.previewStartSec)
        sqlite3_bind_double(stmt, 3, pkg.previewEndSec)
        sqlite3_bind_double(stmt, 4, pkg.previewTotalSec)
        sqlite3_bind_double(stmt, 5, pkg.previewBeatsPerMeasure)
        sqlite3_bind_double(stmt, 6, pkg.previewStartBeat)
        sqlite3_bind_double(stmt, 7, pkg.previewEndBeat)
        sqlite3_bind_double(stmt, 8, pkg.previewPickupBeats)
        sqlite3_bind_int64(stmt, 9, pkg.previewMinMidi)
        sqlite3_bind_int64(stmt, 10, pkg.previewMaxMidi)
        sqlite3_bind_int64(stmt, 11, pkg.previewNoteCount)
        try bindBlob(db: db, stmt: stmt, index: 12, data: pkg.previewNotesBlob)
        try bindText(db: db, stmt: stmt, index: 13, value: pkg.previewChordsJSON)
        try stepDone(db: db, stmt: stmt)
        sqlite3_reset(stmt)
        sqlite3_clear_bindings(stmt)
    }

    // MARK: - File & Crypto Utilities

    private static func atomicallyInstallDatabase(from stagedURL: URL, to activeURL: URL) throws {
        let fm = FileManager.default
        removeSidecars(at: activeURL)
        if fm.fileExists(atPath: activeURL.path) {
            _ = try fm.replaceItemAt(activeURL, withItemAt: stagedURL)
        } else {
            try fm.moveItem(at: stagedURL, to: activeURL)
        }
        removeSidecars(at: activeURL)
    }

    private static func ensureWritable(at url: URL) {
        try? FileManager.default.setAttributes([.posixPermissions: 0o644], ofItemAtPath: url.path)
    }

    private static func ensureDeleteJournalMode(at url: URL) throws {
        let db = try openHandle(at: url, flags: SQLITE_OPEN_READWRITE)
        defer { sqlite3_close_v2(db) }
        try execute(db: db, sql: "PRAGMA wal_checkpoint(TRUNCATE);")
        try execute(db: db, sql: "PRAGMA journal_mode = DELETE;")
    }

    private static func removeSidecars(at dbURL: URL) {
        let fm = FileManager.default
        for suffix in ["-wal", "-shm", "-journal"] {
            try? fm.removeItem(atPath: dbURL.path + suffix)
        }
    }

    private static func removeDatabaseAndSidecars(at dbURL: URL) {
        try? FileManager.default.removeItem(at: dbURL)
        removeSidecars(at: dbURL)
    }

    private static func readLeadingBytes(from url: URL, count: Int) throws -> Data {
        let handle = try FileHandle(forReadingFrom: url)
        defer { try? handle.close() }
        return try handle.read(upToCount: count) ?? Data()
    }

    private static func sha256Hex(ofFileAt url: URL) throws -> String {
        let handle = try FileHandle(forReadingFrom: url)
        defer { try? handle.close() }
        var hasher = SHA256()
        while true {
            let chunk = try handle.read(upToCount: 1024 * 1024) ?? Data()
            if chunk.isEmpty { break }
            hasher.update(data: chunk)
        }
        return hasher.finalize().map { String(format: "%02x", $0) }.joined()
    }

    private static func nonEmpty(_ value: String?) -> String? {
        guard let trimmed = value?.trimmingCharacters(in: .whitespacesAndNewlines),
              !trimmed.isEmpty else {
            return nil
        }
        return trimmed
    }

    // MARK: - SQLite Helpers

    private static func openHandle(at url: URL, flags: Int32) throws -> OpaquePointer {
        var opened: OpaquePointer?
        let rc = sqlite3_open_v2(url.path, &opened, flags, nil)
        guard rc == SQLITE_OK, let handle = opened else {
            let message = opened.map { lastErrorMessage($0) } ?? "SQLite error code \(rc)"
            if let opened {
                sqlite3_close_v2(opened)
            }
            throw LibraryManagerError.sqliteFailed(message)
        }
        return handle
    }

    private static func prepare(db: OpaquePointer, sql: String) throws -> OpaquePointer {
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt else {
            throw LibraryManagerError.sqliteFailed(lastErrorMessage(db))
        }
        return stmt
    }

    private static func execute(db: OpaquePointer, sql: String) throws {
        var errMsg: UnsafeMutablePointer<CChar>?
        let rc = sqlite3_exec(db, sql, nil, nil, &errMsg)
        if rc != SQLITE_OK {
            let message = errMsg.map { String(cString: $0) } ?? lastErrorMessage(db)
            if let errMsg { sqlite3_free(errMsg) }
            throw LibraryManagerError.sqliteFailed(message)
        }
    }

    private static func attachDatabase(db: OpaquePointer, path: String, schemaName: String) throws {
        let stmt = try prepare(db: db, sql: "ATTACH DATABASE ?1 AS \(schemaName);")
        defer { sqlite3_finalize(stmt) }
        try bindText(db: db, stmt: stmt, index: 1, value: path)
        try stepDone(db: db, stmt: stmt)
    }

    private static func stepDone(db: OpaquePointer, stmt: OpaquePointer) throws {
        let rc = sqlite3_step(stmt)
        guard rc == SQLITE_DONE else {
            throw LibraryManagerError.sqliteFailed(lastErrorMessage(db))
        }
    }

    private static func bindText(db: OpaquePointer, stmt: OpaquePointer, index: Int32, value: String) throws {
        let rc = value.withCString { cStr in
            sqlite3_bind_text(stmt, index, cStr, -1, sqliteTransient)
        }
        guard rc == SQLITE_OK else {
            throw LibraryManagerError.sqliteFailed(lastErrorMessage(db))
        }
    }

    private static func bindOptionalText(db: OpaquePointer, stmt: OpaquePointer, index: Int32, value: String?) throws {
        if let value {
            try bindText(db: db, stmt: stmt, index: index, value: value)
        } else {
            let rc = sqlite3_bind_null(stmt, index)
            guard rc == SQLITE_OK else {
                throw LibraryManagerError.sqliteFailed(lastErrorMessage(db))
            }
        }
    }

    private static func bindBlob(db: OpaquePointer, stmt: OpaquePointer, index: Int32, data: Data) throws {
        let rc: Int32
        if data.isEmpty {
            rc = sqlite3_bind_blob(stmt, index, nil, 0, sqliteTransient)
        } else {
            rc = data.withUnsafeBytes { rawBuffer in
                sqlite3_bind_blob(stmt, index, rawBuffer.baseAddress, Int32(data.count), sqliteTransient)
            }
        }
        guard rc == SQLITE_OK else {
            throw LibraryManagerError.sqliteFailed(lastErrorMessage(db))
        }
    }

    private static func tableExists(db: OpaquePointer, schema: String = "main", name: String) -> Bool {
        guard let stmt = try? prepare(
            db: db,
            sql: "SELECT 1 FROM \(schema).sqlite_master WHERE type = 'table' AND name = ?1 LIMIT 1;"
        ) else {
            return false
        }
        defer { sqlite3_finalize(stmt) }
        guard (try? bindText(db: db, stmt: stmt, index: 1, value: name)) != nil else {
            return false
        }
        return sqlite3_step(stmt) == SQLITE_ROW
    }

    private static func queryMetaValue(db: OpaquePointer, key: String) -> String? {
        guard let stmt = try? prepare(db: db, sql: "SELECT value FROM meta WHERE key = ?1 LIMIT 1;") else {
            return nil
        }
        defer { sqlite3_finalize(stmt) }
        guard (try? bindText(db: db, stmt: stmt, index: 1, value: key)) != nil else {
            return nil
        }
        guard sqlite3_step(stmt) == SQLITE_ROW else {
            return nil
        }
        return readColumnString(stmt, index: 0)
    }

    private static func querySingleText(db: OpaquePointer, sql: String) throws -> String? {
        let stmt = try prepare(db: db, sql: sql)
        defer { sqlite3_finalize(stmt) }
        guard sqlite3_step(stmt) == SQLITE_ROW else {
            return nil
        }
        return readColumnString(stmt, index: 0)
    }

    private static func queryScalarInt(db: OpaquePointer, sql: String) throws -> Int {
        let stmt = try prepare(db: db, sql: sql)
        defer { sqlite3_finalize(stmt) }
        guard sqlite3_step(stmt) == SQLITE_ROW else {
            throw LibraryManagerError.sqliteFailed(lastErrorMessage(db))
        }
        return Int(sqlite3_column_int64(stmt, 0))
    }

    private static func readColumnString(_ stmt: OpaquePointer, index: Int32) -> String? {
        guard sqlite3_column_type(stmt, index) != SQLITE_NULL,
              let ptr = sqlite3_column_text(stmt, index) else {
            return nil
        }
        let byteCount = Int(sqlite3_column_bytes(stmt, index))
        return String(bytes: UnsafeBufferPointer(start: ptr, count: byteCount), encoding: .utf8)
    }

    private static func readColumnBlob(_ stmt: OpaquePointer, index: Int32) -> Data {
        let byteCount = Int(sqlite3_column_bytes(stmt, index))
        guard byteCount > 0, let ptr = sqlite3_column_blob(stmt, index) else {
            return Data()
        }
        return Data(bytes: ptr, count: byteCount)
    }

    private static func lastErrorMessage(_ db: OpaquePointer) -> String {
        if let errPtr = sqlite3_errmsg(db) {
            return String(cString: errPtr)
        }
        return "Unknown SQLite error"
    }
}
