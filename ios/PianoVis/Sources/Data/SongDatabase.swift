import Compression
import Foundation
import SQLite3

public enum SongDatabaseError: Error, LocalizedError {
    case databaseMissing
    case openFailed(String)
    case queryFailed(String)
    case scoreNotFound(String)
    case decompressionFailed(String)

    public var errorDescription: String? {
        switch self {
        case .databaseMissing:
            return "NativeData/pianovis.sqlite is missing from app bundle."
        case .openFailed(let message):
            return "Failed to open pianovis.sqlite: \(message)"
        case .queryFailed(let message):
            return "SQLite query failed: \(message)"
        case .scoreNotFound(let key):
            return "Score not found in pianovis.sqlite: \(key)"
        case .decompressionFailed(let message):
            return "Failed to decompress score payload: \(message)"
        }
    }
}

/// Thread-safe, read-only SQLite data store for PianoVis catalog metadata,
/// preview binary pack, and raw-deflate compressed score payloads.
public final class SongDatabase: @unchecked Sendable {
    public static let shared = SongDatabase()
    public static let databaseFileName = "pianovis.sqlite"
    public static let previewsAssetKey = "song_previews_v1"

    private static let sqliteTransient = unsafeBitCast(-1, to: sqlite3_destructor_type.self)

    private let customDatabaseURL: URL?
    private let accessLock = NSLock()
    private var dbHandle: OpaquePointer?

    public init(databaseURL: URL? = nil) {
        self.customDatabaseURL = databaseURL
    }

    deinit {
        accessLock.lock()
        if let handle = dbHandle {
            sqlite3_close_v2(handle)
            dbHandle = nil
        }
        accessLock.unlock()
    }

    public static func defaultDatabaseURL() -> URL? {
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

    // MARK: - Catalog Queries

    public func loadAllCatalogEntries() throws -> [SongCatalogEntry] {
        let combinedJSON: Data = try withDatabase { db in
            let sql = "SELECT json_payload FROM songs ORDER BY sort_order ASC;"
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

        return try JSONDecoder().decode([SongCatalogEntry].self, from: combinedJSON)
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
        return try JSONDecoder().decode(SongCatalogEntry.self, from: payloadData)
    }

    // MARK: - Asset Queries

    public func loadAssetData(key: String) throws -> Data? {
        try withDatabase { db in
            let sql = "SELECT payload FROM assets WHERE key = ?1 LIMIT 1;"
            var stmt: OpaquePointer?
            guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt else {
                throw SongDatabaseError.queryFailed(Self.lastErrorMessage(db))
            }
            defer { sqlite3_finalize(stmt) }

            try Self.bindText(db: db, stmt: stmt, index: 1, value: key)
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
                throw SongDatabaseError.queryFailed(Self.lastErrorMessage(db))
            }
        }
    }

    // MARK: - Score Queries

    public func loadScoreJSON(id: String, scoreFile: String? = nil) throws -> Data {
        let fetched: (rawSize: Int, compressed: Data)? = try withDatabase { db in
            if let byId = try Self.fetchCompressedScore(
                db: db,
                sql: "SELECT raw_size, payload FROM scores WHERE id = ?1 LIMIT 1;",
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

    // MARK: - Counts

    public func songCount() throws -> Int {
        try queryScalarInt("SELECT COUNT(*) FROM songs;")
    }

    public func scoreCount() throws -> Int {
        try queryScalarInt("SELECT COUNT(*) FROM scores;")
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

        guard let dbURL = customDatabaseURL ?? Self.defaultDatabaseURL(),
              FileManager.default.fileExists(atPath: dbURL.path) else {
            throw SongDatabaseError.databaseMissing
        }

        var opened: OpaquePointer?
        let flags = SQLITE_OPEN_READONLY | SQLITE_OPEN_FULLMUTEX
        let rc = sqlite3_open_v2(dbURL.path, &opened, flags, nil)
        guard rc == SQLITE_OK, let handle = opened else {
            let message = opened.map { Self.lastErrorMessage($0) } ?? "SQLite error code \(rc)"
            if let opened {
                sqlite3_close_v2(opened)
            }
            throw SongDatabaseError.openFailed(message)
        }

        dbHandle = handle
        return handle
    }

    private func queryScalarInt(_ sql: String) throws -> Int {
        try withDatabase { db in
            var stmt: OpaquePointer?
            guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt else {
                throw SongDatabaseError.queryFailed(Self.lastErrorMessage(db))
            }
            defer { sqlite3_finalize(stmt) }

            let rc = sqlite3_step(stmt)
            guard rc == SQLITE_ROW else {
                throw SongDatabaseError.queryFailed(Self.lastErrorMessage(db))
            }
            return Int(sqlite3_column_int64(stmt, 0))
        }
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

    private static func decompressRawDeflate(_ compressed: Data, expectedSize: Int) throws -> Data {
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
}
