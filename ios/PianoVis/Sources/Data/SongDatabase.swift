import Compression
import Foundation
import SQLite3

public struct SongLocalizationRecord: Codable, Hashable, Sendable {
    public let songId: String
    public let locale: String
    public let title: String
    public let composer: String
    public let catalogOpus: String
    public let description: String
    public let techniqueFocus: [String]
    public let eraOrStyle: String
    public let originalLang: String
    public let detailedIntro: String
    public let practiceTips: [String]
    public let aliases: [String]
}

public enum SongDatabaseError: Error, LocalizedError {
    case databaseMissing
    case openFailed(String)
    case queryFailed(String)
    case scoreNotFound(String)
    case decompressionFailed(String)

    public var errorDescription: String? {
        switch self {
        case .databaseMissing:
            return "Library database pianovis.sqlite is missing."
        case .openFailed(let message):
            return "Failed to open pianovis.sqlite: \(message)"
        case .queryFailed(let message):
            return "SQLite query failed: \(message)"
        case .scoreNotFound(let key):
            return "Score not found in library database: \(key)"
        case .decompressionFailed(let message):
            return "Failed to decompress score payload: \(message)"
        }
    }
}

/// Thread-safe, read-only SQLite data store for PianoVis catalog metadata,
/// per-song preview records, and raw-deflate compressed score payloads.
/// Supports both schema v2 (external or built-in) and schema v1 fallback.
public final class SongDatabase: @unchecked Sendable {
    public static let shared = SongDatabase()
    public static let databaseFileName = "pianovis.sqlite"
    public static let externalDatabaseFileName = "active_library.sqlite"
    public static let previewsAssetKey = "song_previews_v1"

    private static let sqliteTransient = unsafeBitCast(-1, to: sqlite3_destructor_type.self)
    private static let previewCacheCapacity = 256

    private let customDatabaseURL: URL?
    private let accessLock = NSLock()
    private var dbHandle: OpaquePointer?
    private var activeURL: URL?
    private var activeIsExternal: Bool = false
    private var failedExternalFallback: Bool = false
    private var cachedSchemaVersion: Int?
    private var cachedHasPreviewsTable: Bool?
    private var legacyPreviewPack: SongPreviewPack?
    private var didLoadLegacyPreviewPack: Bool = false
    private var previewCache: [String: SongPreview] = [:]
    private var previewCacheOrder: [String] = []
    private var localizationCache: [String: [String: SongLocalizationRecord]]?

    public init(databaseURL: URL? = nil) {
        self.customDatabaseURL = databaseURL
    }

    deinit {
        accessLock.lock()
        closeHandleLocked()
        accessLock.unlock()
    }

    // MARK: - Database Locations

    public static func activeLibraryDirectoryURL() -> URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
        return base
            .appendingPathComponent("PianoVis", isDirectory: true)
            .appendingPathComponent("Library", isDirectory: true)
    }

    public static func externalLibraryDatabaseURL() -> URL {
        activeLibraryDirectoryURL().appendingPathComponent(externalDatabaseFileName)
    }

    public static func bundleDatabaseURL() -> URL? {
        if let nativeRoot = CatalogStore.nativeDataRootURL() {
            let candidate = nativeRoot.appendingPathComponent(databaseFileName)
            if FileManager.default.fileExists(atPath: candidate.path) {
                return candidate
            }
        }
        if let direct = Bundle.main.url(
            forResource: "pianovis",
            withExtension: "sqlite",
            subdirectory: "NativeData"
        ) {
            return direct
        }
        return nil
    }

    public static func activeDatabaseURL() -> URL? {
        let external = externalLibraryDatabaseURL()
        if isReadableNonEmptyFile(external) {
            return external
        }
        return bundleDatabaseURL()
    }

    public static func setExternalLibraryBackupExclusion(_ excluded: Bool) {
        var url = externalLibraryDatabaseURL()
        guard FileManager.default.fileExists(atPath: url.path) else { return }
        var values = URLResourceValues()
        values.isExcludedFromBackup = excluded
        try? url.setResourceValues(values)
    }

    public static func defaultDatabaseURL() -> URL? {
        activeDatabaseURL()
    }

    public var isUsingExternalLibrary: Bool {
        accessLock.lock()
        defer { accessLock.unlock() }
        if dbHandle == nil {
            _ = try? openLockedIfNeeded()
        }
        return activeIsExternal
    }

    /// Closes any open database handle and clears cached schema and preview state
    /// so the next query opens the active external or built-in library file.
    public func reloadActiveDatabase() {
        accessLock.lock()
        closeHandleLocked()
        failedExternalFallback = false
        clearRuntimeCachesLocked()
        accessLock.unlock()
    }

    // MARK: - Catalog Queries

    public func loadAllCatalogEntries() throws -> [SongCatalogEntry] {
        let combinedJSON: Data = try withDatabase { db in
            let sql = "SELECT json_payload FROM songs ORDER BY sort_order ASC, popularity_rank ASC, id ASC;"
            var stmt: OpaquePointer?
            guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt else {
                throw SongDatabaseError.queryFailed(Self.lastErrorMessage(db))
            }
            defer { sqlite3_finalize(stmt) }

            var buffer = Data()
            buffer.reserveCapacity(3_800_000)
            buffer.append(0x5B) // '['

            var isFirst = true
            while true {
                let rc = sqlite3_step(stmt)
                if rc == SQLITE_ROW {
                    guard let textPtr = sqlite3_column_text(stmt, 0) else { continue }
                    let byteCount = Int(sqlite3_column_bytes(stmt, 0))
                    if !isFirst {
                        buffer.append(0x2C) // ','
                    }
                    buffer.append(textPtr, count: byteCount)
                    isFirst = false
                } else if rc == SQLITE_DONE {
                    break
                } else {
                    throw SongDatabaseError.queryFailed(Self.lastErrorMessage(db))
                }
            }

            buffer.append(0x5D) // ']'
            return buffer
        }

        var entries = try JSONDecoder().decode([SongCatalogEntry].self, from: combinedJSON)
        let localized = try loadCatalogLocalizations()
        for index in entries.indices { entries[index].localizations = localized[entries[index].id] }
        return entries
    }

    public func loadCatalogEntry(id: String) throws -> SongCatalogEntry? {
        let payloadData: Data? = try withDatabase { db in
            let sql = "SELECT json_payload FROM songs WHERE id = ?1 OR slug = ?1 LIMIT 1;"
            var stmt: OpaquePointer?
            guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt else {
                throw SongDatabaseError.queryFailed(Self.lastErrorMessage(db))
            }
            defer { sqlite3_finalize(stmt) }

            try Self.bindText(db: db, stmt: stmt, index: 1, value: id)
            let rc = sqlite3_step(stmt)
            if rc == SQLITE_ROW {
                guard let textPtr = sqlite3_column_text(stmt, 0) else { return nil }
                let byteCount = Int(sqlite3_column_bytes(stmt, 0))
                return Data(bytes: textPtr, count: byteCount)
            } else if rc == SQLITE_DONE {
                return nil
            } else {
                throw SongDatabaseError.queryFailed(Self.lastErrorMessage(db))
            }
        }

        guard let payloadData else { return nil }
        var entry = try JSONDecoder().decode(SongCatalogEntry.self, from: payloadData)
        entry.localizations = try loadCatalogLocalizations()[entry.id]
        return entry
    }

    // MARK: - Asset & Preview Queries

    public func loadAssetData(key: String) throws -> Data? {
        try withDatabase { db in
            try Self.loadAssetDataLocked(db: db, key: key)
        }
    }

    public func loadPreview(songId: String) -> SongPreview? {
        accessLock.lock()
        defer { accessLock.unlock() }

        if let cached = previewCache[songId] {
            touchPreviewCacheKeyLocked(songId)
            return cached
        }

        guard let db = try? openLockedIfNeeded() else {
            return nil
        }

        let schema = detectSchemaLocked(db: db)
        let decoded: SongPreview?
        if schema.hasPreviewsTable {
            decoded = Self.queryPreviewRow(db: db, songId: songId)
        } else {
            if !didLoadLegacyPreviewPack {
                didLoadLegacyPreviewPack = true
                if let packData = try? Self.loadAssetDataLocked(db: db, key: Self.previewsAssetKey),
                   !packData.isEmpty {
                    legacyPreviewPack = try? SongPreviewPack(data: packData)
                }
            }
            decoded = legacyPreviewPack?.preview(for: songId)
        }

        if let decoded {
            storePreviewInCacheLocked(decoded, forKey: songId)
        }
        return decoded
    }

    // MARK: - Score Queries

    public func loadScoreJSON(id: String, scoreFile: String? = nil) throws -> Data {
        let fetched: (rawSize: Int, compressed: Data)? = try withDatabase { db in
            let schema = detectSchemaLocked(db: db)
            let primaryColumn = schema.version >= 2 ? "song_id" : "id"
            if let byId = try Self.fetchCompressedScore(
                db: db,
                sql: "SELECT raw_size, payload FROM scores WHERE \(primaryColumn) = ?1 LIMIT 1;",
                key: id
            ) {
                return byId
            }

            if let scoreFile {
                let stem = Self.scoreStem(from: scoreFile)
                if !stem.isEmpty,
                   let byFileStem = try Self.fetchCompressedScore(
                       db: db,
                       sql: "SELECT raw_size, payload FROM scores WHERE score_stem = ?1 LIMIT 1;",
                       key: stem
                   ) {
                    return byFileStem
                }
            }

            let idStem = Self.scoreStem(from: id)
            if !idStem.isEmpty,
               let byIdStem = try Self.fetchCompressedScore(
                   db: db,
                   sql: "SELECT raw_size, payload FROM scores WHERE score_stem = ?1 LIMIT 1;",
                   key: idStem
               ) {
                return byIdStem
            }

            return nil
        }

        guard let fetched else {
            throw SongDatabaseError.scoreNotFound(scoreFile ?? id)
        }
        return try Self.decompressRawDeflate(fetched.compressed, expectedSize: fetched.rawSize)
    }

    // MARK: - Library Metadata

    public func loadLibraryInfo() throws -> LibraryInfo {
        try withDatabase { db in
            let schema = detectSchemaLocked(db: db)
            let meta = Self.readMetaDictionary(db: db)
            let actualSongCount = (try? Self.queryScalarIntLocked(db: db, sql: "SELECT COUNT(*) FROM songs;")) ?? 0
            let fileSizeBytes = Self.fileSizeBytes(at: activeURL)
            let isExternal = activeIsExternal

            let edition = meta["edition"] ?? "public-domain"
            let packId = meta["pack_id"] ?? (edition == "full" ? "pianovis-full" : "builtin-pd")
            let defaultNames = Self.defaultDisplayNames(for: edition)
            let nameZh = Self.nonEmpty(meta["pack_name_zh"]) ?? defaultNames.zh
            let nameEn = Self.nonEmpty(meta["pack_name_en"]) ?? defaultNames.en
            let version = Self.nonEmpty(meta["library_version"]) ?? String(schema.version)
            let contentDigest = meta["content_digest"] ?? ""
            let builtAt = meta["built_at"] ?? ""

            var packs: [LibraryPackRecord] = []
            if Self.tableExists(db: db, name: "packs") {
                packs = Self.readPacks(db: db)
            }
            if packs.isEmpty {
                let fallbackDate = Self.parseISODate(builtAt) ?? Date(timeIntervalSince1970: 0)
                packs = [
                    LibraryPackRecord(
                        packId: packId,
                        edition: edition,
                        nameZh: nameZh,
                        nameEn: nameEn,
                        version: version,
                        sourceURL: nil,
                        songCount: actualSongCount,
                        installedAt: fallbackDate
                    )
                ]
            }

            let sources: [LibrarySourceRecord]
            if Self.tableExists(db: db, name: "sources") {
                sources = Self.readSources(db: db)
            } else {
                sources = []
            }

            return LibraryInfo(
                schemaVersion: schema.version,
                edition: edition,
                packId: packId,
                nameZh: nameZh,
                nameEn: nameEn,
                version: version,
                songCount: actualSongCount,
                fileSizeBytes: fileSizeBytes,
                isExternalLibrary: isExternal,
                contentDigest: contentDigest,
                builtAt: builtAt,
                packs: packs,
                sources: sources
            )
        }
    }

    // MARK: - Counts & Localization Queries

    public func songCount() throws -> Int {
        try queryScalarInt("SELECT COUNT(*) FROM songs;")
    }

    public func scoreCount() throws -> Int {
        try queryScalarInt("SELECT COUNT(*) FROM scores;")
    }

    public func supportedI18nLocales() -> [String] {
        (try? withDatabase { db in
            if Self.tableExists(db: db, name: "meta"),
               let raw = Self.queryMetaValue(db: db, key: "i18n_locales") {
                let parsed = raw
                    .split(separator: ",")
                    .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
                    .filter { !$0.isEmpty }
                if !parsed.isEmpty {
                    return parsed
                }
            }
            var locales = ["zh-Hans", "en"]
            if Self.tableExists(db: db, name: "song_i18n") {
                let sql = "SELECT DISTINCT locale FROM song_i18n ORDER BY locale ASC;"
                var stmt: OpaquePointer?
                if sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt {
                    defer { sqlite3_finalize(stmt) }
                    while sqlite3_step(stmt) == SQLITE_ROW {
                        if let loc = Self.readColumnString(stmt, index: 0), !loc.isEmpty, !locales.contains(loc) {
                            locales.append(loc)
                        }
                    }
                }
            }
            return locales
        }) ?? ["zh-Hans", "en"]
    }

    /// Read the localization table once for this database; legacy libraries may omit it.
    private func loadCatalogLocalizations() throws -> [String: [String: SongLocalizationRecord]] {
        try withDatabase { db in
            if let localizationCache { return localizationCache }
            guard Self.tableExists(db: db, name: "song_i18n") else {
                localizationCache = [:]
                return [:]
            }
            let sql = """
                SELECT song_id, locale, title, composer, catalog_opus, description,
                       technique_focus_json, era_or_style, original_lang,
                       detailed_intro, practice_tips_json, aliases_json
                FROM song_i18n;
                """
            var stmt: OpaquePointer?
            guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt else {
                throw SongDatabaseError.queryFailed(Self.lastErrorMessage(db))
            }
            defer { sqlite3_finalize(stmt) }
            var result: [String: [String: SongLocalizationRecord]] = [:]
            while true {
                let code = sqlite3_step(stmt)
                if code == SQLITE_DONE { break }
                guard code == SQLITE_ROW else { throw SongDatabaseError.queryFailed(Self.lastErrorMessage(db)) }
                if let record = Self.decodeSongLocalizationRow(stmt), AppLanguage(rawValue: record.locale) != nil {
                    result[record.songId, default: [:]][record.locale] = record
                }
            }
            localizationCache = result
            return result
        }
    }

    public func loadSongI18n(songId: String, locale: String) -> SongLocalizationRecord? {
        try? loadCatalogLocalizations()[songId]?[locale]
    }

    public func loadAllSongI18n(locale: String) -> [String: SongLocalizationRecord] {
        ((try? loadCatalogLocalizations()) ?? [:]).compactMapValues { $0[locale] }
    }

    private static func decodeSongLocalizationRow(_ stmt: OpaquePointer) -> SongLocalizationRecord? {
        guard let songId = readColumnString(stmt, index: 0),
              let locale = readColumnString(stmt, index: 1) else {
            return nil
        }
        return SongLocalizationRecord(
            songId: songId,
            locale: locale,
            title: readColumnString(stmt, index: 2) ?? "",
            composer: readColumnString(stmt, index: 3) ?? "",
            catalogOpus: readColumnString(stmt, index: 4) ?? "",
            description: readColumnString(stmt, index: 5) ?? "",
            techniqueFocus: decodeJSONStringArray(readColumnString(stmt, index: 6)),
            eraOrStyle: readColumnString(stmt, index: 7) ?? "",
            originalLang: readColumnString(stmt, index: 8) ?? "",
            detailedIntro: readColumnString(stmt, index: 9) ?? "",
            practiceTips: decodeJSONStringArray(readColumnString(stmt, index: 10)),
            aliases: decodeJSONStringArray(readColumnString(stmt, index: 11))
        )
    }

    private static func decodeJSONStringArray(_ raw: String?) -> [String] {
        guard let raw, let data = raw.data(using: .utf8),
              let arr = try? JSONDecoder().decode([String].self, from: data) else {
            return []
        }
        return arr
    }

    // MARK: - Shared Decompression

    static func decompressRawDeflate(_ compressed: Data, expectedSize: Int) throws -> Data {
        guard expectedSize >= 0 else {
            throw SongDatabaseError.decompressionFailed("Invalid raw size \(expectedSize).")
        }
        if expectedSize == 0 {
            return Data()
        }
        guard !compressed.isEmpty else {
            throw SongDatabaseError.decompressionFailed("Compressed payload is empty.")
        }

        let capacity = expectedSize + 1
        var output = Data(count: capacity)
        let decodedCount: Int = output.withUnsafeMutableBytes { dstRaw in
            compressed.withUnsafeBytes { srcRaw in
                guard let dstPtr = dstRaw.bindMemory(to: UInt8.self).baseAddress,
                      let srcPtr = srcRaw.bindMemory(to: UInt8.self).baseAddress else {
                    return 0
                }
                return compression_decode_buffer(
                    dstPtr,
                    capacity,
                    srcPtr,
                    compressed.count,
                    nil,
                    COMPRESSION_ZLIB
                )
            }
        }

        guard decodedCount == expectedSize else {
            throw SongDatabaseError.decompressionFailed(
                "Expected \(expectedSize) bytes, decoded \(decodedCount) bytes."
            )
        }
        output.count = decodedCount
        return output
    }

    // MARK: - Internal Helpers

    private func withDatabase<T>(_ body: (OpaquePointer) throws -> T) throws -> T {
        accessLock.lock()
        defer { accessLock.unlock() }
        let handle = try openLockedIfNeeded()
        return try body(handle)
    }

    private func openLockedIfNeeded() throws -> OpaquePointer {
        if let existing = dbHandle {
            return existing
        }

        if let customDatabaseURL {
            guard FileManager.default.fileExists(atPath: customDatabaseURL.path) else {
                throw SongDatabaseError.databaseMissing
            }
            let handle = try Self.openReadOnlyHandle(at: customDatabaseURL)
            dbHandle = handle
            activeURL = customDatabaseURL
            activeIsExternal = customDatabaseURL.standardizedFileURL == Self.externalLibraryDatabaseURL().standardizedFileURL
            return handle
        }

        let externalURL = Self.externalLibraryDatabaseURL()
        if !failedExternalFallback && Self.isReadableNonEmptyFile(externalURL) {
            do {
                let handle = try Self.openReadOnlyHandle(at: externalURL)
                guard Self.tableExists(db: handle, name: "songs"),
                      (try? Self.queryScalarIntLocked(db: handle, sql: "SELECT COUNT(*) FROM songs;")) ?? 0 > 0 else {
                    sqlite3_close_v2(handle)
                    throw SongDatabaseError.openFailed("External library database failed integrity probe.")
                }
                dbHandle = handle
                activeURL = externalURL
                activeIsExternal = true
                return handle
            } catch {
                print("[SongDatabase] External library unavailable, falling back to built-in: \(error.localizedDescription)")
                failedExternalFallback = true
            }
        }

        guard let bundleURL = Self.bundleDatabaseURL(),
              FileManager.default.fileExists(atPath: bundleURL.path) else {
            throw SongDatabaseError.databaseMissing
        }
        let handle = try Self.openReadOnlyHandle(at: bundleURL)
        dbHandle = handle
        activeURL = bundleURL
        activeIsExternal = false
        return handle
    }

    private func closeHandleLocked() {
        if let handle = dbHandle {
            sqlite3_close_v2(handle)
            dbHandle = nil
        }
        activeURL = nil
        activeIsExternal = false
    }

    private func clearRuntimeCachesLocked() {
        localizationCache = nil
        cachedSchemaVersion = nil
        cachedHasPreviewsTable = nil
        legacyPreviewPack = nil
        didLoadLegacyPreviewPack = false
        previewCache.removeAll(keepingCapacity: true)
        previewCacheOrder.removeAll(keepingCapacity: true)
    }

    private func detectSchemaLocked(db: OpaquePointer) -> (version: Int, hasPreviewsTable: Bool) {
        if let version = cachedSchemaVersion, let hasPreviews = cachedHasPreviewsTable {
            return (version, hasPreviews)
        }
        var version = 1
        if Self.tableExists(db: db, name: "meta"),
           let value = Self.queryMetaValue(db: db, key: "schema_version"),
           let parsed = Int(value) {
            version = parsed
        }
        let hasPreviews = Self.tableExists(db: db, name: "previews")
        cachedSchemaVersion = version
        cachedHasPreviewsTable = hasPreviews
        return (version, hasPreviews)
    }

    private func touchPreviewCacheKeyLocked(_ key: String) {
        if let idx = previewCacheOrder.firstIndex(of: key) {
            previewCacheOrder.remove(at: idx)
        }
        previewCacheOrder.append(key)
    }

    private func storePreviewInCacheLocked(_ preview: SongPreview, forKey key: String) {
        previewCache[key] = preview
        touchPreviewCacheKeyLocked(key)
        while previewCacheOrder.count > Self.previewCacheCapacity {
            let evicted = previewCacheOrder.removeFirst()
            previewCache.removeValue(forKey: evicted)
        }
    }

    private func queryScalarInt(_ sql: String) throws -> Int {
        try withDatabase { db in
            try Self.queryScalarIntLocked(db: db, sql: sql)
        }
    }

    private static func openReadOnlyHandle(at url: URL) throws -> OpaquePointer {
        var opened: OpaquePointer?
        let flags = SQLITE_OPEN_READONLY | SQLITE_OPEN_FULLMUTEX
        let rc = sqlite3_open_v2(url.path, &opened, flags, nil)
        guard rc == SQLITE_OK, let handle = opened else {
            let message = opened.map { lastErrorMessage($0) } ?? "SQLite error code \(rc)"
            if let opened {
                sqlite3_close_v2(opened)
            }
            throw SongDatabaseError.openFailed(message)
        }
        return handle
    }

    private static func isReadableNonEmptyFile(_ url: URL) -> Bool {
        let fm = FileManager.default
        guard fm.fileExists(atPath: url.path),
              let attrs = try? fm.attributesOfItem(atPath: url.path),
              let fileSize = attrs[.size] as? NSNumber else {
            return false
        }
        return fileSize.int64Value >= 100
    }

    private static func fileSizeBytes(at url: URL?) -> Int64 {
        guard let url,
              let attrs = try? FileManager.default.attributesOfItem(atPath: url.path),
              let size = attrs[.size] as? NSNumber else {
            return 0
        }
        return size.int64Value
    }

    private static func loadAssetDataLocked(db: OpaquePointer, key: String) throws -> Data? {
        guard tableExists(db: db, name: "assets") else {
            return nil
        }
        let sql = "SELECT payload FROM assets WHERE key = ?1 LIMIT 1;"
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt else {
            throw SongDatabaseError.queryFailed(lastErrorMessage(db))
        }
        defer { sqlite3_finalize(stmt) }

        try bindText(db: db, stmt: stmt, index: 1, value: key)
        let rc = sqlite3_step(stmt)
        if rc == SQLITE_ROW {
            let byteCount = Int(sqlite3_column_bytes(stmt, 0))
            guard byteCount > 0, let blobPtr = sqlite3_column_blob(stmt, 0) else {
                return Data()
            }
            return Data(bytes: blobPtr, count: byteCount)
        } else if rc == SQLITE_DONE {
            return nil
        } else {
            throw SongDatabaseError.queryFailed(lastErrorMessage(db))
        }
    }

    private static func queryPreviewRow(db: OpaquePointer, songId: String) -> SongPreview? {
        let sql = """
            SELECT song_id, start_sec, end_sec, total_sec, beats_per_measure,
                   start_beat, end_beat, pickup_beats, min_midi, max_midi,
                   note_count, notes_blob, chords_json
            FROM previews
            WHERE song_id = ?1
            LIMIT 1;
            """
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt else {
            return nil
        }
        defer { sqlite3_finalize(stmt) }

        guard (try? bindText(db: db, stmt: stmt, index: 1, value: songId)) != nil else {
            return nil
        }
        guard sqlite3_step(stmt) == SQLITE_ROW else {
            return nil
        }

        let resolvedId = readColumnString(stmt, index: 0) ?? songId
        let startSec = Float(sqlite3_column_double(stmt, 1))
        let endSec = Float(sqlite3_column_double(stmt, 2))
        let totalSec = Float(sqlite3_column_double(stmt, 3))
        let beatsPerMeasure = Float(sqlite3_column_double(stmt, 4))
        let startBeat = Float(sqlite3_column_double(stmt, 5))
        let endBeat = Float(sqlite3_column_double(stmt, 6))
        let pickupBeats = Float(sqlite3_column_double(stmt, 7))
        let minMidi = UInt8(clamping: Int(sqlite3_column_int64(stmt, 8)))
        let maxMidi = UInt8(clamping: Int(sqlite3_column_int64(stmt, 9)))
        let noteCount = Int(sqlite3_column_int64(stmt, 10))
        let blobLength = Int(sqlite3_column_bytes(stmt, 11))
        let blob: Data
        if blobLength > 0, let blobPtr = sqlite3_column_blob(stmt, 11) {
            blob = Data(bytes: blobPtr, count: blobLength)
        } else {
            blob = Data()
        }
        let chordsRaw = readColumnString(stmt, index: 12) ?? "[]"

        guard let notes = try? SongPreviewPack.decodePlanarNotes(blob, noteCount: noteCount) else {
            return nil
        }
        let chords = SongPreviewPack.decodeChordsJSON(chordsRaw)

        return SongPreview(
            songId: resolvedId,
            startSec: startSec,
            endSec: endSec,
            totalSec: totalSec,
            beatsPerMeasure: beatsPerMeasure,
            startBeat: startBeat,
            endBeat: endBeat,
            pickupBeats: pickupBeats,
            minMidi: minMidi,
            maxMidi: maxMidi,
            notes: notes,
            chords: chords
        )
    }

    private static func tableExists(db: OpaquePointer, name: String) -> Bool {
        let sql = "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?1 LIMIT 1;"
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt else {
            return false
        }
        defer { sqlite3_finalize(stmt) }
        guard (try? bindText(db: db, stmt: stmt, index: 1, value: name)) != nil else {
            return false
        }
        return sqlite3_step(stmt) == SQLITE_ROW
    }

    private static func queryMetaValue(db: OpaquePointer, key: String) -> String? {
        let sql = "SELECT value FROM meta WHERE key = ?1 LIMIT 1;"
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt else {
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

    private static func readMetaDictionary(db: OpaquePointer) -> [String: String] {
        guard tableExists(db: db, name: "meta") else { return [:] }
        let sql = "SELECT key, value FROM meta;"
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt else {
            return [:]
        }
        defer { sqlite3_finalize(stmt) }

        var dict: [String: String] = [:]
        while sqlite3_step(stmt) == SQLITE_ROW {
            if let key = readColumnString(stmt, index: 0),
               let value = readColumnString(stmt, index: 1) {
                dict[key] = value
            }
        }
        return dict
    }

    private static func readPacks(db: OpaquePointer) -> [LibraryPackRecord] {
        let sql = """
            SELECT pack_id, edition, name_zh, name_en, version, source_url, song_count, installed_at
            FROM packs
            ORDER BY installed_at ASC, pack_id ASC;
            """
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt else {
            return []
        }
        defer { sqlite3_finalize(stmt) }

        var list: [LibraryPackRecord] = []
        while sqlite3_step(stmt) == SQLITE_ROW {
            guard let packId = readColumnString(stmt, index: 0) else { continue }
            let edition = readColumnString(stmt, index: 1) ?? "custom"
            let nameZh = readColumnString(stmt, index: 2) ?? packId
            let nameEn = readColumnString(stmt, index: 3) ?? packId
            let version = readColumnString(stmt, index: 4) ?? "1"
            let sourceURL = nonEmpty(readColumnString(stmt, index: 5))
            let songCount = Int(sqlite3_column_int64(stmt, 6))
            let installedDate = readColumnDate(stmt, index: 7)
            list.append(
                LibraryPackRecord(
                    packId: packId,
                    edition: edition,
                    nameZh: nameZh,
                    nameEn: nameEn,
                    version: version,
                    sourceURL: sourceURL,
                    songCount: songCount,
                    installedAt: installedDate
                )
            )
        }
        return list
    }

    private static func readSources(db: OpaquePointer) -> [LibrarySourceRecord] {
        let sql = """
            SELECT repo_name, url, stars, license, song_count, snapshot_date
            FROM sources
            ORDER BY song_count DESC, COALESCE(stars, -1) DESC, repo_name ASC;
            """
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt else {
            return []
        }
        defer { sqlite3_finalize(stmt) }

        var list: [LibrarySourceRecord] = []
        while sqlite3_step(stmt) == SQLITE_ROW {
            guard let repoName = readColumnString(stmt, index: 0), !repoName.isEmpty else { continue }
            let urlString = nonEmpty(readColumnString(stmt, index: 1))
            let stars: Int? = sqlite3_column_type(stmt, 2) == SQLITE_NULL
                ? nil
                : Int(sqlite3_column_int64(stmt, 2))
            let license = readColumnString(stmt, index: 3) ?? ""
            let songCount = Int(sqlite3_column_int64(stmt, 4))
            let snapshotDate = readColumnString(stmt, index: 5) ?? ""
            list.append(
                LibrarySourceRecord(
                    repoName: repoName,
                    urlString: urlString,
                    stars: stars,
                    license: license,
                    songCount: songCount,
                    snapshotDate: snapshotDate
                )
            )
        }
        return list
    }

    private static func readColumnString(_ stmt: OpaquePointer, index: Int32) -> String? {
        guard sqlite3_column_type(stmt, index) != SQLITE_NULL,
              let ptr = sqlite3_column_text(stmt, index) else {
            return nil
        }
        let byteCount = Int(sqlite3_column_bytes(stmt, index))
        return String(bytes: UnsafeBufferPointer(start: ptr, count: byteCount), encoding: .utf8)
    }

    private static func readColumnDate(_ stmt: OpaquePointer, index: Int32) -> Date {
        let colType = sqlite3_column_type(stmt, index)
        if colType == SQLITE_INTEGER || colType == SQLITE_FLOAT {
            return Date(timeIntervalSince1970: sqlite3_column_double(stmt, index))
        }
        if colType == SQLITE_TEXT, let text = readColumnString(stmt, index: index), let parsed = parseISODate(text) {
            return parsed
        }
        return Date(timeIntervalSince1970: 0)
    }

    private static func parseISODate(_ value: String) -> Date? {
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = formatter.date(from: trimmed) {
            return date
        }
        formatter.formatOptions = [.withInternetDateTime]
        return formatter.date(from: trimmed)
    }

    private static func nonEmpty(_ value: String?) -> String? {
        guard let trimmed = value?.trimmingCharacters(in: .whitespacesAndNewlines),
              !trimmed.isEmpty else {
            return nil
        }
        return trimmed
    }

    private static func defaultDisplayNames(for edition: String) -> (zh: String, en: String) {
        switch edition {
        case "full":
            return ("曲库", "Score Library")
        case "expansion":
            return ("扩展曲库包", "Expansion Pack")
        case "merged":
            return ("已合并曲库", "Merged Library")
        case "public-domain":
            return ("内置曲库", "Built-in Library")
        default:
            return ("外部曲库", "External Library")
        }
    }

    private static func queryScalarIntLocked(db: OpaquePointer, sql: String) throws -> Int {
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt else {
            throw SongDatabaseError.queryFailed(lastErrorMessage(db))
        }
        defer { sqlite3_finalize(stmt) }

        let rc = sqlite3_step(stmt)
        guard rc == SQLITE_ROW else {
            throw SongDatabaseError.queryFailed(lastErrorMessage(db))
        }
        return Int(sqlite3_column_int64(stmt, 0))
    }

    private static func fetchCompressedScore(
        db: OpaquePointer,
        sql: String,
        key: String
    ) throws -> (rawSize: Int, compressed: Data)? {
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt else {
            throw SongDatabaseError.queryFailed(lastErrorMessage(db))
        }
        defer { sqlite3_finalize(stmt) }

        try bindText(db: db, stmt: stmt, index: 1, value: key)
        let rc = sqlite3_step(stmt)
        if rc == SQLITE_ROW {
            let rawSize = Int(sqlite3_column_int64(stmt, 0))
            let byteCount = Int(sqlite3_column_bytes(stmt, 1))
            let data: Data
            if byteCount > 0, let blobPtr = sqlite3_column_blob(stmt, 1) {
                data = Data(bytes: blobPtr, count: byteCount)
            } else {
                data = Data()
            }
            return (rawSize, data)
        } else if rc == SQLITE_DONE {
            return nil
        } else {
            throw SongDatabaseError.queryFailed(lastErrorMessage(db))
        }
    }

    private static func bindText(
        db: OpaquePointer,
        stmt: OpaquePointer,
        index: Int32,
        value: String
    ) throws {
        let rc = value.withCString { cStr in
            sqlite3_bind_text(stmt, index, cStr, -1, sqliteTransient)
        }
        guard rc == SQLITE_OK else {
            throw SongDatabaseError.queryFailed(lastErrorMessage(db))
        }
    }

    private static func lastErrorMessage(_ db: OpaquePointer) -> String {
        if let errPtr = sqlite3_errmsg(db) {
            return String(cString: errPtr)
        }
        return "Unknown SQLite error"
    }

    private static func scoreStem(from rawPath: String) -> String {
        let filename = (rawPath as NSString).lastPathComponent
        if filename.hasSuffix(".json") {
            return String(filename.dropLast(5))
        }
        return filename
    }
}
