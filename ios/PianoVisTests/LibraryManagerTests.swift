import Compression
import CryptoKit
import Darwin
import Foundation
import SQLite3
import XCTest
@testable import PianoVis

final class LibraryManagerTests: XCTestCase {
    private var tempDir: URL!
    private var exportedURLs: [URL] = []
    private var activeServer: LoopbackHTTPServer?

    override func setUpWithError() throws {
        try super.setUpWithError()
        try? LibraryManager.shared.resetToBuiltInLibrary()
        tempDir = FileManager.default.temporaryDirectory
            .appendingPathComponent("pianovis-lib-tests-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: tempDir, withIntermediateDirectories: true)
    }

    override func tearDownWithError() throws {
        activeServer?.stop()
        activeServer = nil

        for url in exportedURLs {
            LibraryManager.shared.cleanupExportedSQLiteCopy(at: url)
        }
        exportedURLs.removeAll()

        try? LibraryManager.shared.resetToBuiltInLibrary()

        if let tempDir {
            try? FileManager.default.removeItem(at: tempDir)
        }
        tempDir = nil
        try super.tearDownWithError()
    }

    // MARK: - 1. Built-in Database Expectations

    func testBuiltInDatabaseValidationAndMetadata() throws {
        let bundleURL = try XCTUnwrap(
            SongDatabase.bundleDatabaseURL(),
            "Bundled pianovis.sqlite must exist in NativeData."
        )
        XCTAssertTrue(FileManager.default.fileExists(atPath: bundleURL.path))

        let info = try LibraryManager.shared.validateSQLiteLibrary(at: bundleURL)
        XCTAssertEqual(info.schemaVersion, 2)
        XCTAssertEqual(info.songCount, 986)
        XCTAssertEqual(info.nameZh, "内置曲库")
        XCTAssertEqual(info.nameEn, "Built-in Library")

        XCTAssertFalse(info.nameZh.contains("公有领域"))
        XCTAssertFalse(info.nameZh.contains("完整曲库"))
        XCTAssertFalse(info.nameEn.contains("公有领域"))
        XCTAssertFalse(info.nameEn.contains("完整曲库"))

        for pack in info.packs {
            XCTAssertFalse(pack.nameZh.contains("公有领域"))
            XCTAssertFalse(pack.nameZh.contains("完整曲库"))
            XCTAssertFalse(pack.nameEn.contains("公有领域"))
            XCTAssertFalse(pack.nameEn.contains("完整曲库"))
        }

        let locales = SongDatabase.shared.supportedI18nLocales()
        for expectedLocale in ["zh-Hans", "zh-Hant", "en", "ja", "ko", "fr", "de", "es"] {
            XCTAssertTrue(locales.contains(expectedLocale), "Missing locale \(expectedLocale) in built-in SQLite")
        }
        let jaRecord = try XCTUnwrap(SongDatabase.shared.loadSongI18n(songId: "clair-de-lune", locale: "ja"))
        XCTAssertFalse(jaRecord.title.isEmpty)
        XCTAssertFalse(jaRecord.composer.isEmpty)
        XCTAssertEqual(SongDatabase.shared.loadAllSongI18n(locale: "ja").count, 986)
    }

    // MARK: - 2. Validation Rejection Guards

    func testValidationRejectsInvalidFilesWithoutAlteringActiveLibrary() throws {
        XCTAssertFalse(SongDatabase.shared.isUsingExternalLibrary)
        XCTAssertEqual(try SongDatabase.shared.songCount(), 986)

        // Empty file
        let emptyURL = tempDir.appendingPathComponent("empty.sqlite")
        try Data().write(to: emptyURL)
        assertValidationAndImportReject(emptyURL) { error in
            if case LibraryManagerError.invalidFile = error { return true }
            return false
        }

        // Truncated SQLite header
        let truncatedURL = tempDir.appendingPathComponent("truncated.sqlite")
        try Data("SQLite format ".utf8).write(to: truncatedURL)
        assertValidationAndImportReject(truncatedURL) { error in
            if case LibraryManagerError.invalidFile = error { return true }
            return false
        }

        // HTML webpage disguised as .sqlite (both short and padded above 100 bytes)
        let htmlShortURL = tempDir.appendingPathComponent("spa-short.sqlite")
        try Data("<!doctype html><html><body>SPA</body></html>".utf8).write(to: htmlShortURL)
        assertValidationAndImportReject(htmlShortURL) { error in
            if case LibraryManagerError.invalidFile = error { return true }
            return false
        }

        let htmlPaddedURL = tempDir.appendingPathComponent("spa-padded.sqlite")
        let htmlPadded = "<!doctype html><html><head><title>App</title></head><body>SPA fallback page content padding for size threshold</body></html>"
        try Data(htmlPadded.utf8).write(to: htmlPaddedURL)
        assertValidationAndImportReject(htmlPaddedURL) { error in
            if case LibraryManagerError.invalidFile = error { return true }
            return false
        }

        // Valid SQLite file missing required schema tables
        let incompleteSQLiteURL = tempDir.appendingPathComponent("missing-tables.sqlite")
        try createIncompleteSQLiteFile(at: incompleteSQLiteURL)
        assertValidationAndImportReject(incompleteSQLiteURL) { error in
            if case LibraryManagerError.unsupportedSchema = error { return true }
            return false
        }

        // Active library must remain untouched
        XCTAssertFalse(SongDatabase.shared.isUsingExternalLibrary)
        XCTAssertEqual(try SongDatabase.shared.songCount(), 986)
        XCTAssertFalse(FileManager.default.fileExists(atPath: SongDatabase.externalLibraryDatabaseURL().path))
    }

    // MARK: - 3. Export SQLite Round-Trip & Cleanup

    func testExportSQLiteCopyRoundTripAndCleanup() throws {
        let exportedURL = try LibraryManager.shared.prepareExportableSQLiteCopy()
        exportedURLs.append(exportedURL)

        XCTAssertEqual(exportedURL.pathExtension.lowercased(), "sqlite")
        XCTAssertTrue(FileManager.default.fileExists(atPath: exportedURL.path))

        // Verify SQLite 3 magic header
        let handle = try FileHandle(forReadingFrom: exportedURL)
        defer { try? handle.close() }
        let header = try handle.read(upToCount: 16)
        XCTAssertEqual(header, Data("SQLite format 3\0".utf8))

        // Verify PRAGMA journal_mode == delete and zero -wal/-shm sidecars
        let journalMode = try queryJournalMode(at: exportedURL)
        XCTAssertEqual(journalMode?.lowercased(), "delete")
        XCTAssertFalse(FileManager.default.fileExists(atPath: exportedURL.path + "-wal"))
        XCTAssertFalse(FileManager.default.fileExists(atPath: exportedURL.path + "-shm"))

        // Verify exported file passes full library validation
        let validated = try LibraryManager.shared.validateSQLiteLibrary(at: exportedURL)
        XCTAssertEqual(validated.schemaVersion, 2)
        XCTAssertEqual(validated.songCount, 986)

        // Verify cleanup removes the temporary export directory
        let exportDir = exportedURL.deletingLastPathComponent()
        XCTAssertTrue(exportDir.lastPathComponent.hasPrefix("pianovis-export-"))
        LibraryManager.shared.cleanupExportedSQLiteCopy(at: exportedURL)
        exportedURLs.removeAll { $0 == exportedURL }

        XCTAssertFalse(FileManager.default.fileExists(atPath: exportedURL.path))
        XCTAssertFalse(FileManager.default.fileExists(atPath: exportDir.path))
    }

    // MARK: - 4. Local Import (Replace & Merge), Deduplication & Reset

    func testImportReplaceMergeDeduplicationAndResetToBuiltIn() throws {
        let syntheticSongId = "test-synth-piece-\(UUID().uuidString.prefix(8).lowercased())"
        let syntheticDBURL = tempDir.appendingPathComponent("synthetic-pack.sqlite")
        try createSyntheticSchemaV2Database(at: syntheticDBURL, songId: syntheticSongId)

        let packInfo = try LibraryManager.shared.validateSQLiteLibrary(at: syntheticDBURL)
        XCTAssertEqual(packInfo.schemaVersion, 2)
        XCTAssertEqual(packInfo.songCount, 1)

        // Replace mode installs the synthetic 1-song library cleanly
        let replaceResult = try LibraryManager.shared.importLocalFile(from: syntheticDBURL, mode: .replace)
        XCTAssertEqual(replaceResult.appliedMode, .replace)
        XCTAssertEqual(replaceResult.addedCount, 1)
        XCTAssertEqual(replaceResult.totalSongCount, 1)
        XCTAssertTrue(SongDatabase.shared.isUsingExternalLibrary)
        XCTAssertEqual(try SongDatabase.shared.songCount(), 1)
        XCTAssertNotNil(try SongDatabase.shared.loadCatalogEntry(id: syntheticSongId))

        // Reset restores built-in 986 pieces
        try LibraryManager.shared.resetToBuiltInLibrary()
        XCTAssertFalse(SongDatabase.shared.isUsingExternalLibrary)
        XCTAssertEqual(try SongDatabase.shared.songCount(), 986)
        XCTAssertNil(try SongDatabase.shared.loadCatalogEntry(id: syntheticSongId))

        // Merge adds the synthetic piece on top of built-in 986 and preserves song_i18n
        let firstMerge = try LibraryManager.shared.importLocalFile(from: syntheticDBURL, mode: .merge)
        XCTAssertEqual(firstMerge.appliedMode, .merge)
        XCTAssertEqual(firstMerge.addedCount, 1)
        XCTAssertEqual(firstMerge.skippedDuplicateCount, 0)
        XCTAssertEqual(firstMerge.totalSongCount, 987)
        XCTAssertTrue(SongDatabase.shared.isUsingExternalLibrary)
        XCTAssertEqual(try SongDatabase.shared.songCount(), 987)
        XCTAssertNotNil(try SongDatabase.shared.loadCatalogEntry(id: syntheticSongId))
        XCTAssertEqual(SongDatabase.shared.loadSongI18n(songId: syntheticSongId, locale: "ja")?.title, "テスト練習曲")
        XCTAssertNotNil(SongDatabase.shared.loadSongI18n(songId: "clair-de-lune", locale: "ja"))

        // Repeating merge deduplicates cleanly
        let secondMerge = try LibraryManager.shared.importLocalFile(from: syntheticDBURL, mode: .merge)
        XCTAssertEqual(secondMerge.appliedMode, .merge)
        XCTAssertEqual(secondMerge.addedCount, 0)
        XCTAssertGreaterThanOrEqual(secondMerge.skippedDuplicateCount, 1)
        XCTAssertEqual(secondMerge.totalSongCount, 987)
        XCTAssertEqual(try SongDatabase.shared.songCount(), 987)

        // Final reset restores 986 built-in pieces and removes external DB
        try LibraryManager.shared.resetToBuiltInLibrary()
        XCTAssertFalse(SongDatabase.shared.isUsingExternalLibrary)
        XCTAssertEqual(try SongDatabase.shared.songCount(), 986)
        XCTAssertFalse(FileManager.default.fileExists(atPath: SongDatabase.externalLibraryDatabaseURL().path))
    }

    // MARK: - 5. URL Import Guards & Loopback Server Tests

    func testURLImportRejectsExternalHTTPURLs() async {
        for badURL in ["http://example.com/library.sqlite", "http://example.com/manifest.json"] {
            do {
                _ = try await LibraryManager.shared.importFromURL(badURL, mode: .auto) { _, _ in }
                XCTFail("Expected invalidURL error for \(badURL)")
            } catch let error as LibraryManagerError {
                guard case .invalidURL = error else {
                    XCTFail("Expected LibraryManagerError.invalidURL for \(badURL), got \(error)")
                    return
                }
            } catch {
                XCTFail("Unexpected error type for \(badURL): \(error)")
            }
        }
    }

    func testURLImportRejectsHTMLResponseForManifestAndSQLite() async throws {
        let htmlBody = Data("<!doctype html><html><body>SPA</body></html>".utf8)
        let server = try LoopbackHTTPServer(routes: [
            "/manifest.json": .init(statusCode: 200, reason: "OK", contentType: "text/html; charset=utf-8", body: htmlBody),
            "/library.sqlite": .init(statusCode: 200, reason: "OK", contentType: "text/html; charset=utf-8", body: htmlBody),
        ])
        activeServer = server

        for path in ["/manifest.json", "/library.sqlite"] {
            let urlString = "http://127.0.0.1:\(server.port)\(path)"
            do {
                _ = try await LibraryManager.shared.importFromURL(urlString, mode: .merge) { _, _ in }
                XCTFail("Expected HTML rejection for \(path)")
            } catch let error as LibraryManagerError {
                guard case .downloadFailed(let detail) = error else {
                    XCTFail("Expected LibraryManagerError.downloadFailed for \(path), got \(error)")
                    continue
                }
                XCTAssertTrue(
                    detail.localizedCaseInsensitiveContains("html"),
                    "Expected HTML notice in error detail for \(path), got: \(detail)"
                )
            } catch {
                XCTFail("Unexpected error for \(path): \(error)")
            }
        }

        XCTAssertFalse(SongDatabase.shared.isUsingExternalLibrary)
        XCTAssertEqual(try SongDatabase.shared.songCount(), 986)
    }

    func testURLImportManifestChecksumMismatchThrows() async throws {
        let syntheticSongId = "test-url-badhash-\(UUID().uuidString.prefix(8).lowercased())"
        let packURL = tempDir.appendingPathComponent("badhash-pack.sqlite")
        try createSyntheticSchemaV2Database(at: packURL, songId: syntheticSongId)
        let packData = try Data(contentsOf: packURL)

        let wrongHash = String(repeating: "0", count: 64)
        let manifestJSON = """
        {
            "format": "pianovis-library-manifest",
            "schemaVersion": 2,
            "url": "/pack.sqlite",
            "sha256": "\(wrongHash)",
            "byteSize": \(packData.count)
        }
        """

        let server = try LoopbackHTTPServer(routes: [
            "/manifest.json": .init(statusCode: 200, reason: "OK", contentType: "application/json", body: Data(manifestJSON.utf8)),
            "/pack.sqlite": .init(statusCode: 200, reason: "OK", contentType: "application/octet-stream", body: packData),
        ])
        activeServer = server

        let manifestURL = "http://127.0.0.1:\(server.port)/manifest.json"
        do {
            _ = try await LibraryManager.shared.importFromURL(manifestURL, mode: .merge) { _, _ in }
            XCTFail("Expected checksumMismatch error")
        } catch let error as LibraryManagerError {
            guard case .checksumMismatch(let expected, let actual) = error else {
                XCTFail("Expected LibraryManagerError.checksumMismatch, got \(error)")
                return
            }
            XCTAssertEqual(expected, wrongHash)
            XCTAssertNotEqual(actual, wrongHash)
        } catch {
            XCTFail("Unexpected error: \(error)")
        }

        XCTAssertFalse(SongDatabase.shared.isUsingExternalLibrary)
        XCTAssertEqual(try SongDatabase.shared.songCount(), 986)
    }

    func testURLImportValidManifestWithMatchingSHA256ImportsCleanly() async throws {
        let syntheticSongId = "test-url-good-\(UUID().uuidString.prefix(8).lowercased())"
        let packURL = tempDir.appendingPathComponent("good-pack.sqlite")
        try createSyntheticSchemaV2Database(at: packURL, songId: syntheticSongId)
        let packData = try Data(contentsOf: packURL)
        let digestHex = SHA256.hash(data: packData).map { String(format: "%02x", $0) }.joined()

        let manifestJSON = """
        {
            "format": "pianovis-library-manifest",
            "schemaVersion": 2,
            "url": "/pack.sqlite",
            "sha256": "\(digestHex)",
            "byteSize": \(packData.count)
        }
        """

        let server = try LoopbackHTTPServer(routes: [
            "/manifest.json": .init(statusCode: 200, reason: "OK", contentType: "application/json", body: Data(manifestJSON.utf8)),
            "/pack.sqlite": .init(statusCode: 200, reason: "OK", contentType: "application/octet-stream", body: packData),
        ])
        activeServer = server

        let manifestURL = "http://127.0.0.1:\(server.port)/manifest.json"
        let result = try await LibraryManager.shared.importFromURL(manifestURL, mode: .merge) { _, _ in }

        XCTAssertEqual(result.appliedMode, .merge)
        XCTAssertEqual(result.addedCount, 1)
        XCTAssertEqual(result.totalSongCount, 987)
        XCTAssertTrue(SongDatabase.shared.isUsingExternalLibrary)
        XCTAssertEqual(try SongDatabase.shared.songCount(), 987)
        XCTAssertNotNil(try SongDatabase.shared.loadCatalogEntry(id: syntheticSongId))
    }

    // MARK: - Helpers

    private func assertValidationAndImportReject(
        _ url: URL,
        matcher: (LibraryManagerError) -> Bool,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        XCTAssertThrowsError(try LibraryManager.shared.validateSQLiteLibrary(at: url), file: file, line: line) { error in
            guard let libError = error as? LibraryManagerError else {
                XCTFail("Expected LibraryManagerError, got \(error)", file: file, line: line)
                return
            }
            XCTAssertTrue(matcher(libError), "Unexpected LibraryManagerError: \(libError)", file: file, line: line)
        }
        XCTAssertThrowsError(try LibraryManager.shared.importLocalFile(from: url, mode: .merge), file: file, line: line)
    }

    private func createIncompleteSQLiteFile(at url: URL) throws {
        var db: OpaquePointer?
        guard sqlite3_open_v2(url.path, &db, SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE, nil) == SQLITE_OK,
              let handle = db else {
            if let db { sqlite3_close_v2(db) }
            XCTFail("Failed to create incomplete SQLite fixture")
            return
        }
        defer { sqlite3_close_v2(handle) }
        try execSQL(handle, "PRAGMA journal_mode = DELETE;")
        try execSQL(handle, "CREATE TABLE dummy (id INTEGER PRIMARY KEY, label TEXT);")
        try execSQL(handle, "INSERT INTO dummy (id, label) VALUES (1, 'incomplete');")
    }

    private func queryJournalMode(at url: URL) throws -> String? {
        var db: OpaquePointer?
        guard sqlite3_open_v2(url.path, &db, SQLITE_OPEN_READONLY, nil) == SQLITE_OK,
              let handle = db else {
            if let db { sqlite3_close_v2(db) }
            return nil
        }
        defer { sqlite3_close_v2(handle) }

        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(handle, "PRAGMA journal_mode;", -1, &stmt, nil) == SQLITE_OK,
              let stmt else {
            return nil
        }
        defer { sqlite3_finalize(stmt) }
        guard sqlite3_step(stmt) == SQLITE_ROW, let ptr = sqlite3_column_text(stmt, 0) else {
            return nil
        }
        return String(cString: ptr)
    }

    private func createSyntheticSchemaV2Database(at url: URL, songId: String) throws {
        let entry = SongCatalogEntry(
            id: songId,
            slug: songId,
            titleZh: "测试练习曲",
            titleEn: "Synthetic Etude",
            composer: "测试作曲家",
            composerEn: "Test Composer",
            artistZh: "测试作曲家",
            category: .etude,
            difficulty: 3,
            difficultyLabel: "3 级",
            bpm: 120,
            tempoMarking: "Allegro",
            timeSignature: TimeSignature(numerator: 4, denominator: 4),
            timeSignatureChanges: nil,
            keySignature: .cMajor,
            pickupBeats: 0,
            totalBeats: 8,
            noteCount: 2,
            description: "用于单元测试的合成曲谱。",
            descriptionEn: "Synthetic piece for unit testing.",
            techniqueFocus: ["音阶"],
            techniqueFocusEn: ["Scale"],
            accentColor: "#60a5fa",
            scoreFile: "scores/\(songId).json",
            popularityRank: 9999,
            popularityScore: 10,
            names: SongNames(popular: ["Synthetic Etude"], officialZh: "测试练习曲", officialEn: "Synthetic Etude"),
            year: "2026",
            eraOrStyle: "测试",
            eraOrStyleEn: "Test",
            detailedIntro: "用于验证曲库导入与合并流程的合成曲谱。",
            detailedIntroEn: "Synthetic piece used to verify library import and merge.",
            practiceTips: nil,
            practiceTipsEn: nil
        )
        let score = SongScore(
            notes: [
                NoteEvent(id: "n1", midi: 60, startBeat: 0, durationBeats: 1, velocity: 0.75, hand: .right, finger: 1),
                NoteEvent(id: "n2", midi: 48, startBeat: 0, durationBeats: 2, velocity: 0.65, hand: .left, finger: 5),
            ],
            pedalEvents: [PedalEvent(startBeat: 0, endBeat: 2)],
            dynamics: [DynamicEvent(beat: 0, marking: .mf)],
            totalBeats: 8,
            pickupBeats: 0,
            timeSignatureChanges: nil
        )

        let encoder = JSONEncoder()
        let entryJSON = String(decoding: try encoder.encode(entry), as: UTF8.self)
        let rawScoreData = try encoder.encode(score)
        let compressedScoreData = try compressRawDeflate(rawScoreData)
        let scoreHash = SHA256.hash(data: rawScoreData).map { String(format: "%02x", $0) }.joined()
        let contentHash = SHA256.hash(data: Data("\(songId):\(scoreHash)".utf8)).map { String(format: "%02x", $0) }.joined()
        let packDigest = SHA256.hash(data: Data("\(songId):\(contentHash)\n".utf8)).map { String(format: "%02x", $0) }.joined()

        // 4-column planar preview buffer for 1 note (midi=60, right hand, velocity tier 3)
        let previewBlob = Data([12, 0xD0, 48, 60])

        var db: OpaquePointer?
        guard sqlite3_open_v2(url.path, &db, SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE, nil) == SQLITE_OK,
              let handle = db else {
            if let db { sqlite3_close_v2(db) }
            throw LibraryManagerError.sqliteFailed("Unable to open synthetic SQLite database")
        }
        defer { sqlite3_close_v2(handle) }

        try execSQL(handle, "PRAGMA foreign_keys = ON;")
        try execSQL(handle, "PRAGMA journal_mode = DELETE;")
        try execSQL(handle, """
            CREATE TABLE meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
            CREATE TABLE packs (
                pack_id TEXT PRIMARY KEY NOT NULL,
                edition TEXT NOT NULL,
                name_zh TEXT NOT NULL,
                name_en TEXT NOT NULL,
                version TEXT NOT NULL,
                source_url TEXT,
                song_count INTEGER NOT NULL DEFAULT 0,
                content_digest TEXT NOT NULL DEFAULT '',
                installed_at INTEGER NOT NULL
            );
            CREATE TABLE sources (
                repo_name TEXT PRIMARY KEY NOT NULL,
                url TEXT,
                stars INTEGER,
                license TEXT NOT NULL DEFAULT '',
                song_count INTEGER NOT NULL DEFAULT 0,
                snapshot_date TEXT NOT NULL DEFAULT '2026-12'
            );
            CREATE TABLE songs (
                id TEXT PRIMARY KEY NOT NULL,
                slug TEXT NOT NULL UNIQUE,
                sort_order INTEGER NOT NULL,
                category TEXT NOT NULL CHECK (category IN ('beginner','etude','classical','modern','ost','pop')),
                title_zh TEXT NOT NULL,
                title_en TEXT NOT NULL,
                composer TEXT NOT NULL,
                composer_en TEXT NOT NULL DEFAULT '',
                artist_zh TEXT NOT NULL DEFAULT '',
                difficulty INTEGER NOT NULL CHECK (difficulty BETWEEN 1 AND 10),
                bpm REAL NOT NULL CHECK (bpm > 0),
                total_beats REAL NOT NULL CHECK (total_beats >= 0),
                duration_sec REAL NOT NULL CHECK (duration_sec >= 0),
                note_count INTEGER NOT NULL CHECK (note_count >= 0),
                key_id TEXT NOT NULL,
                key_sharps INTEGER NOT NULL,
                time_sig_num INTEGER NOT NULL DEFAULT 4,
                time_sig_den INTEGER NOT NULL DEFAULT 4,
                popularity_rank INTEGER NOT NULL,
                popularity_score INTEGER NOT NULL DEFAULT 50,
                score_key TEXT NOT NULL,
                copyright_status TEXT NOT NULL DEFAULT 'public_domain' CHECK (copyright_status IN ('public_domain','external','user_imported')),
                license TEXT NOT NULL DEFAULT 'Public Domain',
                source_repo TEXT NOT NULL DEFAULT '',
                pack_id TEXT NOT NULL DEFAULT 'builtin-pd',
                content_hash TEXT NOT NULL,
                search_text TEXT NOT NULL DEFAULT '',
                updated_at INTEGER NOT NULL DEFAULT 0,
                json_payload TEXT NOT NULL
            );
            CREATE TABLE scores (
                song_id TEXT PRIMARY KEY NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
                score_stem TEXT NOT NULL UNIQUE,
                compression TEXT NOT NULL DEFAULT 'deflate-raw',
                raw_size INTEGER NOT NULL CHECK (raw_size >= 0),
                content_hash TEXT NOT NULL,
                payload BLOB NOT NULL
            );
            CREATE TABLE previews (
                song_id TEXT PRIMARY KEY NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
                start_sec REAL NOT NULL,
                end_sec REAL NOT NULL,
                total_sec REAL NOT NULL,
                beats_per_measure REAL NOT NULL,
                start_beat REAL NOT NULL,
                end_beat REAL NOT NULL,
                pickup_beats REAL NOT NULL DEFAULT 0,
                min_midi INTEGER NOT NULL,
                max_midi INTEGER NOT NULL,
                note_count INTEGER NOT NULL,
                notes_blob BLOB NOT NULL,
                chords_json TEXT NOT NULL DEFAULT '[]'
            );
            CREATE TABLE song_i18n (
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
        """)

        let metaRows: [(String, String)] = [
            ("schema_version", "2"),
            ("format", "pianovis-library"),
            ("edition", "expansion"),
            ("pack_id", "test-expansion-pack"),
            ("pack_name_zh", "测试扩展曲库"),
            ("pack_name_en", "Test Expansion Pack"),
            ("library_version", "1.0.0-test"),
            ("compression", "deflate-raw"),
            ("song_count", "1"),
            ("score_count", "1"),
            ("preview_count", "1"),
            ("content_digest", packDigest),
            ("built_at", "2026-12-23T00:00:00Z"),
        ]
        for (k, v) in metaRows {
            try runInsert(handle, sql: "INSERT INTO meta (key, value) VALUES (?1, ?2);") { stmt in
                bindText(stmt, 1, k)
                bindText(stmt, 2, v)
            }
        }

        try runInsert(
            handle,
            sql: """
                INSERT INTO packs (pack_id, edition, name_zh, name_en, version, source_url, song_count, content_digest, installed_at)
                VALUES (?1, ?2, ?3, ?4, ?5, NULL, 1, ?6, 1798000000);
            """
        ) { stmt in
            bindText(stmt, 1, "test-expansion-pack")
            bindText(stmt, 2, "expansion")
            bindText(stmt, 3, "测试扩展曲库")
            bindText(stmt, 4, "Test Expansion Pack")
            bindText(stmt, 5, "1.0.0-test")
            bindText(stmt, 6, packDigest)
        }

        try runInsert(
            handle,
            sql: """
                INSERT INTO sources (repo_name, url, stars, license, song_count, snapshot_date)
                VALUES (?1, NULL, NULL, 'MIT', 1, '2026-12');
            """
        ) { stmt in
            bindText(stmt, 1, "test/synthetic-pack")
        }

        try runInsert(
            handle,
            sql: """
                INSERT INTO songs (
                    id, slug, sort_order, category, title_zh, title_en, composer, composer_en, artist_zh,
                    difficulty, bpm, total_beats, duration_sec, note_count, key_id, key_sharps,
                    time_sig_num, time_sig_den, popularity_rank, popularity_score, score_key,
                    copyright_status, license, source_repo, pack_id, content_hash, search_text,
                    updated_at, json_payload
                ) VALUES (
                    ?1, ?2, 9999, 'etude', '测试练习曲', 'Synthetic Etude', '测试作曲家', 'Test Composer', '测试作曲家',
                    3, 120.0, 8.0, 4.0, 2, 'C-major', 0,
                    4, 4, 9999, 10, ?3,
                    'external', 'MIT', 'test/synthetic-pack', 'test-expansion-pack', ?4, 'synthetic etude',
                    1798000000, ?5
                );
            """
        ) { stmt in
            bindText(stmt, 1, songId)
            bindText(stmt, 2, songId)
            bindText(stmt, 3, "scores/\(songId).json")
            bindText(stmt, 4, contentHash)
            bindText(stmt, 5, entryJSON)
        }

        try runInsert(
            handle,
            sql: """
                INSERT INTO scores (song_id, score_stem, compression, raw_size, content_hash, payload)
                VALUES (?1, ?2, 'deflate-raw', ?3, ?4, ?5);
            """
        ) { stmt in
            bindText(stmt, 1, songId)
            bindText(stmt, 2, songId)
            sqlite3_bind_int64(stmt, 3, Int64(rawScoreData.count))
            bindText(stmt, 4, scoreHash)
            bindBlob(stmt, 5, compressedScoreData)
        }

        try runInsert(
            handle,
            sql: """
                INSERT INTO song_i18n (song_id, locale, title, composer, description)
                VALUES (?1, 'ja', 'テスト練習曲', 'テスト作曲家', '合成テスト');
            """
        ) { stmt in
            bindText(stmt, 1, songId)
        }

        try runInsert(
            handle,
            sql: """
                INSERT INTO previews (
                    song_id, start_sec, end_sec, total_sec, beats_per_measure, start_beat, end_beat,
                    pickup_beats, min_midi, max_midi, note_count, notes_blob, chords_json
                ) VALUES (?1, 0, 4, 4, 4, 0, 8, 0, 48, 60, 1, ?2, '[]');
            """
        ) { stmt in
            bindText(stmt, 1, songId)
            bindBlob(stmt, 2, previewBlob)
        }
    }

    private func compressRawDeflate(_ raw: Data) throws -> Data {
        let capacity = max(128, raw.count + 128)
        var output = Data(count: capacity)
        let encodedCount: Int = output.withUnsafeMutableBytes { dstRaw in
            raw.withUnsafeBytes { srcRaw in
                guard let dstPtr = dstRaw.bindMemory(to: UInt8.self).baseAddress,
                      let srcPtr = srcRaw.bindMemory(to: UInt8.self).baseAddress else {
                    return 0
                }
                return compression_encode_buffer(
                    dstPtr,
                    capacity,
                    srcPtr,
                    raw.count,
                    nil,
                    COMPRESSION_ZLIB
                )
            }
        }
        guard encodedCount > 0 else {
            throw LibraryManagerError.invalidFile("Failed to deflate synthetic score data.")
        }
        output.count = encodedCount
        return output
    }

    private func execSQL(_ db: OpaquePointer, _ sql: String) throws {
        var errMsg: UnsafeMutablePointer<CChar>?
        let rc = sqlite3_exec(db, sql, nil, nil, &errMsg)
        if rc != SQLITE_OK {
            let text = errMsg.map { String(cString: $0) } ?? "SQLite error \(rc)"
            if let errMsg { sqlite3_free(errMsg) }
            throw LibraryManagerError.sqliteFailed(text)
        }
    }

    private func runInsert(_ db: OpaquePointer, sql: String, bind: (OpaquePointer) -> Void) throws {
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK, let stmt else {
            throw LibraryManagerError.sqliteFailed(String(cString: sqlite3_errmsg(db)))
        }
        defer { sqlite3_finalize(stmt) }
        bind(stmt)
        guard sqlite3_step(stmt) == SQLITE_DONE else {
            throw LibraryManagerError.sqliteFailed(String(cString: sqlite3_errmsg(db)))
        }
    }

    private func bindText(_ stmt: OpaquePointer, _ index: Int32, _ value: String) {
        let transient = unsafeBitCast(-1, to: sqlite3_destructor_type.self)
        _ = value.withCString { sqlite3_bind_text(stmt, index, $0, -1, transient) }
    }

    private func bindBlob(_ stmt: OpaquePointer, _ index: Int32, _ data: Data) {
        let transient = unsafeBitCast(-1, to: sqlite3_destructor_type.self)
        _ = data.withUnsafeBytes { raw in
            sqlite3_bind_blob(stmt, index, raw.baseAddress, Int32(data.count), transient)
        }
    }
}

// MARK: - Lightweight Local Loopback HTTP Server (127.0.0.1)

private final class LoopbackHTTPServer: @unchecked Sendable {
    struct RouteResponse: Sendable {
        let statusCode: Int
        let reason: String
        let contentType: String
        let body: Data
    }

    let port: UInt16

    private let serverFd: Int32
    private let routes: [String: RouteResponse]
    private let lock = NSLock()
    private var stopped = false
    private let group = DispatchGroup()

    init(routes: [String: RouteResponse]) throws {
        self.routes = routes

        let fd = Darwin.socket(AF_INET, SOCK_STREAM, 0)
        guard fd >= 0 else {
            throw NSError(domain: NSPOSIXErrorDomain, code: Int(errno))
        }

        var reuse: Int32 = 1
        setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &reuse, socklen_t(MemoryLayout<Int32>.size))

        var addr = sockaddr_in()
        addr.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
        addr.sin_family = sa_family_t(AF_INET)
        addr.sin_port = in_port_t(0)
        addr.sin_addr = in_addr(s_addr: inet_addr("127.0.0.1"))

        let bindResult = withUnsafePointer(to: &addr) { ptr in
            ptr.withMemoryRebound(to: sockaddr.self, capacity: 1) { sockPtr in
                Darwin.bind(fd, sockPtr, socklen_t(MemoryLayout<sockaddr_in>.size))
            }
        }
        guard bindResult == 0 else {
            let err = errno
            Darwin.close(fd)
            throw NSError(domain: NSPOSIXErrorDomain, code: Int(err))
        }

        guard Darwin.listen(fd, 16) == 0 else {
            let err = errno
            Darwin.close(fd)
            throw NSError(domain: NSPOSIXErrorDomain, code: Int(err))
        }

        var boundAddr = sockaddr_in()
        var addrLen = socklen_t(MemoryLayout<sockaddr_in>.size)
        let nameResult = withUnsafeMutablePointer(to: &boundAddr) { ptr in
            ptr.withMemoryRebound(to: sockaddr.self, capacity: 1) { sockPtr in
                Darwin.getsockname(fd, sockPtr, &addrLen)
            }
        }
        guard nameResult == 0 else {
            let err = errno
            Darwin.close(fd)
            throw NSError(domain: NSPOSIXErrorDomain, code: Int(err))
        }

        self.serverFd = fd
        self.port = UInt16(bigEndian: boundAddr.sin_port)

        group.enter()
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            self?.acceptLoop()
        }
    }

    deinit {
        stop()
    }

    func stop() {
        lock.lock()
        let alreadyStopped = stopped
        stopped = true
        lock.unlock()
        guard !alreadyStopped else { return }

        Darwin.shutdown(serverFd, SHUT_RDWR)
        Darwin.close(serverFd)
        _ = group.wait(timeout: .now() + 2.0)
    }

    private func isStopped() -> Bool {
        lock.lock()
        defer { lock.unlock() }
        return stopped
    }

    private func acceptLoop() {
        defer { group.leave() }

        while !isStopped() {
            var pfd = pollfd(fd: serverFd, events: Int16(POLLIN), revents: 0)
            let ready = Darwin.poll(&pfd, 1, 50)
            if ready <= 0 { continue }
            if (pfd.revents & Int16(POLLNVAL | POLLERR | POLLHUP)) != 0 { break }

            let clientFd = Darwin.accept(serverFd, nil, nil)
            if clientFd < 0 {
                if isStopped() { break }
                continue
            }

            handleClient(clientFd)
        }
    }

    private func handleClient(_ clientFd: Int32) {
        defer {
            Darwin.shutdown(clientFd, SHUT_WR)
            Darwin.close(clientFd)
        }

        var noSigPipe: Int32 = 1
        setsockopt(clientFd, SOL_SOCKET, SO_NOSIGPIPE, &noSigPipe, socklen_t(MemoryLayout<Int32>.size))
        var timeout = timeval(tv_sec: 5, tv_usec: 0)
        setsockopt(clientFd, SOL_SOCKET, SO_RCVTIMEO, &timeout, socklen_t(MemoryLayout<timeval>.size))

        var requestData = Data()
        var buffer = [UInt8](repeating: 0, count: 4096)
        let headerEnd = Data("\r\n\r\n".utf8)
        while requestData.count < 16384 {
            let n = Darwin.recv(clientFd, &buffer, buffer.count, 0)
            if n <= 0 { break }
            requestData.append(buffer, count: n)
            if requestData.range(of: headerEnd) != nil { break }
        }

        let path = Self.parseRequestPath(from: requestData)
        let response = routes[path] ?? RouteResponse(
            statusCode: 404,
            reason: "Not Found",
            contentType: "text/plain",
            body: Data("Not Found".utf8)
        )

        let headerText = "HTTP/1.1 \(response.statusCode) \(response.reason)\r\n"
            + "Content-Type: \(response.contentType)\r\n"
            + "Content-Length: \(response.body.count)\r\n"
            + "Connection: close\r\n\r\n"
        var payload = Data(headerText.utf8)
        payload.append(response.body)

        payload.withUnsafeBytes { raw in
            guard let base = raw.baseAddress else { return }
            var sent = 0
            while sent < payload.count {
                let written = Darwin.send(clientFd, base.advanced(by: sent), payload.count - sent, 0)
                if written <= 0 { break }
                sent += written
            }
        }
    }

    private static func parseRequestPath(from data: Data) -> String {
        guard let text = String(data: data, encoding: .utf8),
              let firstLine = text.split(separator: "\r\n", maxSplits: 1).first else {
            return "/"
        }
        let parts = firstLine.split(separator: " ")
        guard parts.count >= 2 else { return "/" }
        let rawTarget = String(parts[1])
        if let queryIdx = rawTarget.firstIndex(of: "?") {
            return String(rawTarget[..<queryIdx])
        }
        return rawTarget
    }
}
