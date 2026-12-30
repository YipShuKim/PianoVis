import Foundation
import SQLite3
import XCTest
@testable import PianoVis

final class SongLocalizationTests: XCTestCase {
    private let extraLanguages: [AppLanguage] = [.traditionalChinese, .japanese, .korean, .french, .german, .spanish]

    private func fixtureEntry(id: String = "localized-piece", title: String = "English title", opus: String = "Op. 1") -> SongCatalogEntry {
        SongCatalogEntry(
            id: id, slug: nil, titleZh: "中文标题", titleEn: title,
            composer: "中文作者", composerEn: "English composer", artistZh: nil,
            category: .classical, difficulty: 4, difficultyLabel: "", bpm: 100,
            tempoMarking: "Andante", timeSignature: .commonTime, timeSignatureChanges: nil,
            keySignature: .cMajor, pickupBeats: nil, totalBeats: 80, noteCount: 40,
            description: "中文简介", descriptionEn: "English description",
            techniqueFocus: ["中文技巧"], techniqueFocusEn: ["English technique"],
            accentColor: "#D4AF37", scoreFile: "fixture.json", popularityRank: 1, popularityScore: 50,
            names: SongNames(popular: ["中文别名", "English alias"], officialZh: "正式中文名称",
                             officialEn: "Formal English Name", original: "钢琴曲", originalLang: "法语",
                             originalLangEn: "French", catalogOpus: opus),
            year: nil, eraOrStyle: "中文风格", eraOrStyleEn: "English style",
            detailedIntro: "中文正文", detailedIntroEn: "English introduction",
            practiceTips: ["中文要点"], practiceTipsEn: ["English tip"]
        )
    }

    private func makeDatabase(entries: [SongCatalogEntry], localizedSQL: String? = nil) throws -> (SongDatabase, URL) {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("song-i18n-\(UUID().uuidString).sqlite")
        var handle: OpaquePointer?
        XCTAssertEqual(sqlite3_open(url.path, &handle), SQLITE_OK)
        let db = try XCTUnwrap(handle)
        defer { sqlite3_close(db) }
        let schema = """
            CREATE TABLE songs (id TEXT PRIMARY KEY, slug TEXT, sort_order INTEGER, popularity_rank INTEGER, json_payload TEXT);
            """
        XCTAssertEqual(sqlite3_exec(db, schema, nil, nil, nil), SQLITE_OK)
        for (index, entry) in entries.enumerated() {
            var statement: OpaquePointer?
            XCTAssertEqual(sqlite3_prepare_v2(db, "INSERT INTO songs VALUES (?1, ?1, ?2, 1, ?3);", -1, &statement, nil), SQLITE_OK)
            let stmt = try XCTUnwrap(statement)
            defer { sqlite3_finalize(stmt) }
            let transient = unsafeBitCast(-1, to: sqlite3_destructor_type.self)
            let payload = try XCTUnwrap(String(data: JSONEncoder().encode(entry), encoding: .utf8))
            _ = entry.id.withCString { sqlite3_bind_text(stmt, 1, $0, -1, transient) }
            sqlite3_bind_int(stmt, 2, Int32(index))
            _ = payload.withCString { sqlite3_bind_text(stmt, 3, $0, -1, transient) }
            XCTAssertEqual(sqlite3_step(stmt), SQLITE_DONE)
        }
        if let localizedSQL {
            let translations = """
                CREATE TABLE song_i18n (
                    song_id TEXT, locale TEXT, title TEXT DEFAULT '', composer TEXT DEFAULT '',
                    catalog_opus TEXT DEFAULT '', description TEXT DEFAULT '', technique_focus_json TEXT DEFAULT '[]',
                    era_or_style TEXT DEFAULT '', original_lang TEXT DEFAULT '', detailed_intro TEXT DEFAULT '',
                    practice_tips_json TEXT DEFAULT '[]', aliases_json TEXT DEFAULT '[]', PRIMARY KEY (song_id, locale));
                \(localizedSQL)
                """
            XCTAssertEqual(sqlite3_exec(db, translations, nil, nil, nil), SQLITE_OK)
        }
        addTeardownBlock { try? FileManager.default.removeItem(at: url) }
        return (SongDatabase(databaseURL: url), url)
    }

    func testBundledSQLiteLoadsAllSixLocalizationRecordsAndFields() throws {
        let database = SongDatabase(databaseURL: try XCTUnwrap(SongDatabase.bundleDatabaseURL()))
        let entry = try XCTUnwrap(database.loadCatalogEntry(id: "clair-de-lune"))
        XCTAssertEqual(Set(entry.localizations?.keys.map { $0 } ?? []), Set(extraLanguages.map(\.rawValue)))
        XCTAssertEqual(entry.displayTitle(language: .japanese), "月の光（ベルガマスク組曲）")
        for language in extraLanguages {
            let record = try XCTUnwrap(database.loadSongI18n(songId: entry.id, locale: language.rawValue))
            XCTAssertEqual(entry.displayTitle(language: language), record.title)
            XCTAssertEqual(entry.displayComposer(language: language), record.composer)
            XCTAssertEqual(entry.displayCatalogOpus(language: language), record.catalogOpus)
            XCTAssertEqual(entry.displayDescription(language: language), record.description)
            XCTAssertEqual(entry.displayTechniqueFocus(language: language), record.techniqueFocus)
            XCTAssertEqual(entry.displayEraOrStyle(language: language), record.eraOrStyle)
            XCTAssertEqual(entry.displayOriginalLang(language: language), record.originalLang)
            XCTAssertEqual(entry.displayDetailedIntro(language: language), record.detailedIntro.isEmpty ? entry.displayDetailedIntro(language: .english) : record.detailedIntro)
            XCTAssertEqual(entry.displayPracticeTips(language: language), record.practiceTips.isEmpty ? entry.displayPracticeTips(language: .english) : record.practiceTips)
            XCTAssertEqual(entry.displayAliases(language: language), record.aliases.isEmpty ? entry.displayAliases(language: .english) : record.aliases)
            XCTAssertEqual(database.loadAllSongI18n(locale: language.rawValue)[entry.id], record)
        }
        let entries = try database.loadAllCatalogEntries()
        XCTAssertEqual(entries.first { $0.id == entry.id }, entry)
        XCTAssertEqual(entries.count, try database.songCount())
    }

    func testBlankFieldsFallBackIndividuallyAndDoNotHideAvailableTranslations() throws {
        let base = fixtureEntry()
        let (database, _) = try makeDatabase(entries: [base], localizedSQL: """
            INSERT INTO song_i18n (song_id, locale, title, composer, description, technique_focus_json, practice_tips_json)
            VALUES ('localized-piece', 'ja', '月の光', '  ', '', '[" ", "指の独立"]', '[" "]');
            """)
        let entry = try XCTUnwrap(database.loadCatalogEntry(id: base.id))
        XCTAssertEqual(entry.displayTitle(language: .japanese), "月の光")
        XCTAssertEqual(entry.displayOriginalTitle(language: .japanese), "月の光")
        XCTAssertEqual(entry.displayOriginalTitle(language: .traditionalChinese), "English title")
        XCTAssertEqual(entry.displayOriginalTitle(language: .english), "English title")
        XCTAssertEqual(entry.displayOriginalTitle(language: .simplifiedChinese), "钢琴曲")
        XCTAssertEqual(entry.displayComposer(language: .japanese), "English composer")
        XCTAssertEqual(entry.displayDescription(language: .japanese), "English description")
        XCTAssertEqual(entry.displayDetailedIntro(language: .japanese), "English introduction")
        XCTAssertEqual(entry.displayTechniqueFocus(language: .japanese), ["指の独立"])
        XCTAssertEqual(entry.displayPracticeTips(language: .japanese), ["English tip"])
        XCTAssertEqual(entry.displayEraOrStyle(language: .japanese), "English style")
        XCTAssertEqual(entry.displayCatalogOpus(language: .japanese), "Op. 1")
        XCTAssertEqual(entry.displayOriginalLang(language: .japanese), "French")
        XCTAssertEqual(entry.displayAliases(language: .japanese), ["English alias"])
        XCTAssertEqual(entry.displayTitle(language: .traditionalChinese), "English title")
        XCTAssertEqual(entry.displayTitle(language: .simplifiedChinese), "中文标题")
    }

    func testLegacySQLiteWithoutLocalizationTableKeepsCatalogReadable() throws {
        let (database, _) = try makeDatabase(entries: [fixtureEntry()])
        let entry = try XCTUnwrap(database.loadAllCatalogEntries().first)
        XCTAssertNil(database.loadSongI18n(songId: entry.id, locale: "ja"))
        XCTAssertTrue(database.loadAllSongI18n(locale: "ja").isEmpty)
        XCTAssertEqual(fixtureEntry(title: " ").displayTitle(language: .english), "中文标题")
        for language in extraLanguages + [.english] {
            XCTAssertEqual(entry.displayTitle(language: language), "English title")
            XCTAssertEqual(entry.displayDetailedIntro(language: language), "English introduction")
        }
    }

    func testLocalizationCacheRefreshesWhenDatabaseReloads() throws {
        let (database, url) = try makeDatabase(entries: [fixtureEntry()], localizedSQL: """
            INSERT INTO song_i18n (song_id, locale, title) VALUES ('localized-piece', 'fr', 'Premier titre');
            """)
        XCTAssertEqual(try database.loadCatalogEntry(id: "localized-piece")?.displayTitle(language: .french), "Premier titre")
        var handle: OpaquePointer?
        XCTAssertEqual(sqlite3_open(url.path, &handle), SQLITE_OK)
        let db = try XCTUnwrap(handle)
        XCTAssertEqual(sqlite3_exec(db, "UPDATE song_i18n SET title = 'Nouveau titre';", nil, nil, nil), SQLITE_OK)
        sqlite3_close(db)
        XCTAssertEqual(database.loadSongI18n(songId: "localized-piece", locale: "fr")?.title, "Premier titre")
        database.reloadActiveDatabase()
        XCTAssertEqual(try database.loadCatalogEntry(id: "localized-piece")?.displayTitle(language: .french), "Nouveau titre")
    }

    func testLocalizedAliasesComposerAndAccentsAreSearchable() throws {
        let (database, _) = try makeDatabase(entries: [fixtureEntry()], localizedSQL: """
            INSERT INTO song_i18n (song_id, locale, title, composer, aliases_json)
            VALUES ('localized-piece', 'fr', 'Étude', 'Frédéric Chopin', '["Mélodie oubliée"]');
            INSERT INTO song_i18n (song_id, locale, title, composer, aliases_json)
            VALUES ('localized-piece', 'ja', '月の光', 'ドビュッシー', '["ベルガマスク"]');
            """)
        let store = CatalogStore(database: database)
        for (language, query) in [(AppLanguage.french, "etude"), (.french, "melodie oubliee"), (.japanese, "月の光"), (.japanese, "ベルガマスク"), (.korean, "English alias"), (.english, "localized-piece"),
                                  (.simplifiedChinese, "正式中文名称"), (.english, "Formal English Name"),
                                  (.simplifiedChinese, "中文风格"), (.english, "English style")] {
            XCTAssertEqual(store.filteredEntries(searchText: query, language: language).map(\.id), ["localized-piece"])
            XCTAssertEqual(CatalogOrdering.filterAndSortEntries(entries: store.entries, category: nil, difficulty: nil,
                keyFilter: .all, searchQuery: query, sortBy: .title, playCounts: [:], language: language).entries.map(\.id), ["localized-piece"])
        }
        XCTAssertEqual(store.filteredEntries(composer: "ドビュッシー", language: .japanese).count, 1)
    }

    func testTitleSortingUsesSelectedLocaleAndNumericComparison() throws {
        let (database, _) = try makeDatabase(entries: [fixtureEntry(id: "first", title: "A"), fixtureEntry(id: "second", title: "B")], localizedSQL: """
            INSERT INTO song_i18n (song_id, locale, title) VALUES ('first', 'fr', 'Étude 10');
            INSERT INTO song_i18n (song_id, locale, title) VALUES ('second', 'fr', 'Étude 2');
            INSERT INTO song_i18n (song_id, locale, title) VALUES ('first', 'ja', 'わらべうた');
            INSERT INTO song_i18n (song_id, locale, title) VALUES ('second', 'ja', 'あさのうた');
            """)
        let store = CatalogStore(database: database)
        XCTAssertEqual(store.filteredEntries(sort: .titleAsc, language: .english).map(\.id), ["first", "second"])
        for language in [AppLanguage.french, .japanese] {
            XCTAssertEqual(store.filteredEntries(sort: .titleAsc, language: language).map(\.id), ["second", "first"])
            XCTAssertEqual(CatalogOrdering.sortEntries(store.entries, sortBy: .title, playCounts: [:], language: language).map(\.id), ["second", "first"])
        }
    }

    func testComposerFacetIdentityAndPlaylistSourceSurviveLanguageChanges() throws {
        let database = SongDatabase(databaseURL: try XCTUnwrap(SongDatabase.bundleDatabaseURL()))
        let entry = try XCTUnwrap(database.loadCatalogEntry(id: "clair-de-lune"))
        let expectedKey = try XCTUnwrap(CatalogOrdering.composerFacets(for: [entry], language: .english).first?.key)
        for language in AppLanguage.allCases {
            let facet = try XCTUnwrap(CatalogOrdering.composerFacets(for: [entry], language: language).first)
            XCTAssertEqual(facet.key, expectedKey)
            XCTAssertEqual(facet.displayName, entry.displayComposer(language: language))
            var source = PlaylistSourceInfo.defaultLibrary
            source.composerFilter = expectedKey
            source.composerNames = facet.names
            XCTAssertTrue(source.formattedLabel(language: language).contains(facet.displayName))
            let queue = PlaylistQueueEngine.create(baseEntries: [entry], currentId: entry.id, mode: .listLoop, source: source)
            XCTAssertEqual(queue.currentEntry?.displayTitle(language: language), entry.displayTitle(language: language))
        }
    }

    func testMajorAndMinorKeyNamesMatchAllEightWebLanguages() {
        let aMinor = KeySignature(tonic: "A", mode: "minor", sharps: 0, labelZh: "a 小调", labelEn: "A Minor")
        let major: [AppLanguage: String] = [.simplifiedChinese: "C 大调 · C Major", .traditionalChinese: "C 大調 · C Major",
            .english: "C Major", .japanese: "ハ長調", .korean: "다장조", .french: "do majeur", .german: "C-Dur", .spanish: "do mayor"]
        let minor: [AppLanguage: String] = [.simplifiedChinese: "a 小调 · A Minor", .traditionalChinese: "a 小調 · A Minor",
            .english: "A Minor", .japanese: "イ短調", .korean: "가단조", .french: "la mineur", .german: "a-Moll", .spanish: "la menor"]
        for language in AppLanguage.allCases {
            XCTAssertEqual(KeySignature.cMajor.displayLabel(language: language), major[language])
            XCTAssertEqual(aMinor.displayLabel(language: language), minor[language])
        }
    }

    func testAccidentalsMultipleKeysAndMissingEnglishKeyLabel() {
        let keys = KeySignature(tonic: "F#", mode: "major", sharps: 6, labelZh: "F♯ 大调", labelEn: "F♯ Major (6♯) / B♭ Minor (5♭)")
        XCTAssertEqual(keys.displayLabel(language: .japanese), "嬰ヘ長調 (6♯) / 変ロ短調 (5♭)")
        XCTAssertEqual(keys.displayLabel(language: .korean), "올림바장조 (6♯) / 내림나단조 (5♭)")
        XCTAssertEqual(keys.displayLabel(language: .german), "Fis-Dur (6♯) / b-Moll (5♭)")
        XCTAssertEqual(keys.displayLabel(language: .french), "fa dièse majeur (6♯) / si bémol mineur (5♭)")
        XCTAssertEqual(keys.displayLabel(language: .spanish), "fa sostenido mayor (6♯) / si bemol menor (5♭)")
        let missing = KeySignature(tonic: "B", mode: "minor", sharps: 2, labelZh: "b 小调", labelEn: "")
        XCTAssertEqual(missing.displayLabel(language: .german), "h-Moll")
    }

    func testTempoDynamicsAndGradeLabelsMatchWeb() {
        XCTAssertEqual(MusicTheory.tempoMarkingLabel("Allegro con brio", language: .simplifiedChinese), "Allegro con brio 充满活力的快板")
        XCTAssertEqual(MusicTheory.tempoMarkingLabel("Allegro con brio", language: .traditionalChinese), "Allegro con brio 充滿活力的快板")
        for language in AppLanguage.allCases where !language.isChinese {
            XCTAssertEqual(MusicTheory.tempoMarkingLabel(" Andante ", language: language), "Andante")
        }
        XCTAssertEqual(MusicTheory.dynamicLabel(.ff, language: .japanese), "ff フォルティッシモ")
        XCTAssertEqual(MusicTheory.dynamicLabel(.ff, language: .korean), "ff 포르티시모")
        XCTAssertEqual(MusicTheory.dynamicLabel(.ff, language: .spanish), "ff fortísimo")
        let expected: [AppLanguage: String] = [.simplifiedChinese: "4 级", .traditionalChinese: "4 級", .english: "Grade 4",
            .japanese: "グレード 4", .korean: "4급", .french: "Niveau 4", .german: "Grad 4", .spanish: "Grado 4"]
        for language in AppLanguage.allCases { XCTAssertEqual(fixtureEntry().displayDifficulty(language: language), expected[language]) }
    }

    func testEnglishCatalogReferencesFillLegacySQLiteGapWithoutHan() throws {
        for value in EnglishCatalogOpus.values.values {
            XCTAssertFalse(value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            XCTAssertFalse(value.unicodeScalars.contains { (0x4E00...0x9FFF).contains($0.value) })
        }
        let database = SongDatabase(databaseURL: try XCTUnwrap(SongDatabase.bundleDatabaseURL()))
        var entry = try XCTUnwrap(database.loadCatalogEntry(id: "ode-to-joy"))
        XCTAssertEqual(entry.displayCatalogOpus(language: .english), "Op. 125 (Symphony No. 9, 4th Mvt.)")
        XCTAssertEqual(entry.displayCatalogOpus(language: .traditionalChinese), "Op. 125（第九交響曲第四樂章）")
        XCTAssertEqual(entry.displayCatalogOpus(language: .japanese), "作品125（交響曲第9番 第4楽章）")
        entry.localizations = nil
        XCTAssertEqual(entry.displayCatalogOpus(language: .japanese), entry.displayCatalogOpus(language: .english))
        let missing = fixtureEntry(id: "untranslated-reference", opus: "原版钢琴曲集")
        XCTAssertEqual(missing.displayCatalogOpus(language: .simplifiedChinese), "原版钢琴曲集")
        for language in AppLanguage.allCases where language != .simplifiedChinese {
            XCTAssertTrue(missing.displayCatalogOpus(language: language).isEmpty)
        }
    }

    func testImportedMetadataUsesCurrentLanguageAndPreservesFilename() {
        let entry = fixtureEntry(id: "local-midi-fixture", title: "My File.mid")
        for language in AppLanguage.allCases {
            XCTAssertEqual(entry.displayTitle(language: language), language == .simplifiedChinese ? "中文标题" : "My File.mid")
            XCTAssertEqual(entry.displayComposer(language: language), language.text("music.imported.composer"))
            XCTAssertEqual(entry.displayDescription(language: language), language.text("music.imported.description"))
            XCTAssertEqual(entry.displayTechniqueFocus(language: language), [language.text("playlist.source.imported")])
        }
    }
}
