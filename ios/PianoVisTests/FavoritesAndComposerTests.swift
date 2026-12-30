import SwiftUI
import XCTest
@testable import PianoVis

@MainActor
final class FavoritesAndComposerTests: XCTestCase {
    private let suite = "pianovis.tests.favorites.\(UUID())"
    private lazy var defaults = UserDefaults(suiteName: suite)!

    override func tearDown() {
        defaults.removePersistentDomain(forName: suite)
        super.tearDown()
    }

    func testQuickPresetsAndDrawerResetPreservePlaybackChoices() {
        var settings = VisualizerSettings(mode: .sheet, tempoScale: 0.75, handMode: .left)
        XCTAssertFalse(settings.canResetDrawer)
        XCTAssertEqual(settings.activePreset, .practice)
        settings.metronomeEnabled = true
        settings.vocalSolfegeMode = .movable
        settings.volume = 0.4
        settings.applyPreset(.concert)
        XCTAssertEqual(settings.activePreset, .concert)
        XCTAssertTrue(settings.showHands && !settings.showFingering && !settings.showLyricsBar)
        XCTAssertEqual(settings.noteBadgeMode, .none)
        XCTAssertEqual(settings.keyLabelMode, .none)
        XCTAssertEqual(settings.cameraPreset, .cinematic)
        settings.applyPreset(.sightRead)
        XCTAssertEqual(settings.activePreset, .sightRead)
        XCTAssertFalse(settings.showHands || settings.showLyricsBar)
        XCTAssertEqual(settings.cameraPreset, .performer)
        XCTAssertEqual(settings.noteBadgeMode, .note)
        XCTAssertEqual(settings.waterfallSpeed, 0.9)
        settings.showPedal = false
        XCTAssertNil(settings.activePreset)
        settings.applyPreset(.practice)
        XCTAssertTrue(settings.showHands && settings.showLyricsBar && settings.showPedal)
        XCTAssertEqual(settings.noteBadgeMode, .finger)
        XCTAssertEqual(settings.cameraPreset, .classic)
        XCTAssertEqual(settings.volume, 0.4)
        XCTAssertEqual(settings.vocalSolfegeMode, .movable)
        XCTAssertTrue(settings.metronomeEnabled && settings.canResetDrawer)
        settings = settings.drawerDefaults
        XCTAssertEqual(settings, VisualizerSettings(mode: .sheet, tempoScale: 0.75, handMode: .left))
        XCTAssertFalse(settings.canResetDrawer)
    }

    func testHomeArtistSelectionFollowsCategoryAndLanguage() throws {
        let vm = AppViewModel(defaults: defaults)
        XCTAssertTrue(vm.homeArtistFacets.isEmpty)
        vm.selectedCategory = .classical
        let artist = try XCTUnwrap(vm.homeArtistFacets.first)
        vm.selectedArtistKey = artist.key
        XCTAssertEqual(Set(vm.orderedHomeEntries.map(\.id)), artist.songIDs)
        XCTAssertTrue(vm.filteredEntries.allSatisfy { $0.category == .classical })
        vm.setLanguage(vm.language == .english ? .simplifiedChinese : .english)
        XCTAssertEqual(vm.selectedArtistKey, artist.key)
        XCTAssertEqual(vm.filteredEntries.count, artist.count)
        let entry = try XCTUnwrap(vm.filteredEntries.first)
        vm.searchQuery = entry.displayTitle(language: vm.language)
        XCTAssertFalse(vm.isCrossCategorySearchFallback)
        XCTAssertTrue(vm.filteredEntries.contains(entry))
        XCTAssertTrue(Set(vm.filteredEntries.map(\.id)).isSubset(of: artist.songIDs))
        vm.selectedCategory = .beginner
        XCTAssertNil(vm.selectedArtistKey)
        XCTAssertTrue(vm.homeArtistFacets.isEmpty)
        vm.resetFilters()
        XCTAssertEqual(vm.filteredEntries.count, vm.catalogEntries.count)
    }

    func testMigrationTogglePersistenceAndReload() throws {
        defaults.set(["old", "removed"], forKey: "pianovis.favorites.v1")
        let removed = CloudFavoriteRecord(isFavorite: false, updatedAtMs: 41)
        defaults.set(try JSONEncoder().encode(["removed": removed]), forKey: "pianovis.favoriteRecords.v1")
        let vm = AppViewModel(defaults: defaults)
        XCTAssertEqual(vm.favoriteSongIds, ["old"])
        let entry = try XCTUnwrap(vm.catalogEntries.first)
        vm.toggleFavorite(entry.id)
        XCTAssertEqual(vm.favoriteEntries.map(\.id), [entry.id])
        XCTAssertEqual(vm.favoriteCount, 1)
        let saved = try XCTUnwrap(CloudFavoriteRecord.load(from: defaults)[entry.id])
        XCTAssertTrue(saved.isFavorite)
        let restored = AppViewModel(defaults: defaults)
        XCTAssertTrue(restored.isFavorite(entry.id))
        restored.toggleFavorite(entry.id)
        XCTAssertEqual(defaults.stringArray(forKey: "pianovis.favorites.v1"), ["old"])
        let cancelled = try XCTUnwrap(CloudFavoriteRecord.load(from: defaults)[entry.id])
        XCTAssertGreaterThan(cancelled.updatedAtMs, saved.updatedAtMs)
        XCTAssertFalse(cancelled.isFavorite)
        XCTAssertFalse(AppViewModel(defaults: defaults).isFavorite(entry.id))
    }

    func testFavoritesIncludeLocalMIDIAndUseCurrentOrder() throws {
        try XCTSkipIf(FileManager.default.ubiquityIdentityToken != nil, "Requires a local-only library")
        // 单音 MIDI，格式 0，每拍 96 个计时单位。
        let data = Data([
            77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96,
            77, 84, 114, 107, 0, 0, 0, 12, 0, 0x90, 60, 80, 96, 0x80, 60, 0, 0, 0xff, 47, 0
        ])
        let midi = try MidiFileParser.parse(data: data, fileName: "\(UUID()).mid")
        try ImportedSongStore.shared.save(midi)
        defer { ImportedSongStore.shared.delete(id: midi.entry.id) }
        let vm = AppViewModel(defaults: defaults)
        let builtIn = try XCTUnwrap(vm.catalogEntries.first { $0.displayDurationSec > 5 })
        vm.toggleFavorite(builtIn.id)
        vm.toggleFavorite(midi.entry.id)
        vm.sortBy = .durationAsc
        XCTAssertEqual(vm.favoriteEntries.map(\.id), [midi.entry.id, builtIn.id])
        vm.sortBy = .durationDesc
        XCTAssertEqual(vm.favoriteEntries.map(\.id), [builtIn.id, midi.entry.id])
    }

    func testCloudChangesConvergeAndLateSnapshotCannotRestoreRemovedSong() {
        let old = CloudFavoriteRecord(isFavorite: true, updatedAtMs: 10)
        let removed = CloudFavoriteRecord(isFavorite: false, updatedAtMs: 20)
        let new = CloudFavoriteRecord(isFavorite: true, updatedAtMs: 30)
        let tie = CloudFavoriteRecord(isFavorite: true, updatedAtMs: 20)
        let local = ["a": old, "b": removed, "c": removed, "d": tie, "e": new]
        let remote = ["a": removed, "b": old, "c": new, "d": removed, "f": new]
        let result = CloudFavoriteRecord.merge(local, remote)
        XCTAssertEqual(result, ["a": removed, "b": removed, "c": new, "d": removed, "e": new, "f": new])
        XCTAssertEqual(CloudFavoriteRecord.merge(remote, local), result)
        let vm = AppViewModel(defaults: defaults)
        vm.mergeFavorites(local)
        vm.mergeFavorites(remote)
        XCTAssertEqual(vm.favoriteSongIds, ["c", "e", "f"])
        XCTAssertEqual(CloudFavoriteRecord.load(from: defaults), result)
        XCTAssertEqual(defaults.stringArray(forKey: "pianovis.favorites.v1"), ["c", "e", "f"])
        vm.toggleFavorite("c")
        vm.mergeFavorites(remote)
        XCTAssertFalse(AppViewModel(defaults: defaults).isFavorite("c"))
    }

    func testBilingualComposerGroupingAndCombinedSearch() throws {
        func song(_ id: String, _ name: String, _ en: String?, _ score: Int, artist: String? = nil) -> SongCatalogEntry {
            SongCatalogEntry(
                id: id, slug: id, titleZh: id, titleEn: id, composer: name, composerEn: en,
                artistZh: artist, category: artist == nil ? .classical : .pop, difficulty: 3, difficultyLabel: "", bpm: 100,
                tempoMarking: "", timeSignature: TimeSignature(numerator: 4, denominator: 4),
                timeSignatureChanges: nil, keySignature: KeySignature(tonic: "C", mode: "major", sharps: 0,
                                                                     labelZh: "C 大调", labelEn: "C Major"),
                pickupBeats: nil, totalBeats: 100, noteCount: 50, description: "", descriptionEn: nil,
                techniqueFocus: [], techniqueFocusEn: nil, accentColor: "", scoreFile: "", popularityRank: 1,
                popularityScore: score, names: nil, year: nil, eraOrStyle: nil, eraOrStyleEn: nil,
                detailedIntro: nil, detailedIntroEn: nil, practiceTips: nil, practiceTipsEn: nil
            )
        }
        let pieces = [song("Waltz", " 肖邦 ", "Chopin ", 45), song("Prelude", "肖邦", nil, 50),
                      song("Waltz 2", " CHOPIN\n", nil, 48), song("Waltz 3", "舒伯特", "Schubert", 90),
                      song("Minuet", "巴赫", "Bach", 99)]
        XCTAssertEqual(CatalogOrdering.canonicalComposerKey(for: pieces[0]), "chopin")
        for entry in pieces.prefix(3) {
            XCTAssertEqual(CatalogOrdering.songs(byComposerOf: entry, in: pieces), Array(pieces.prefix(3)))
        }
        let zh = CatalogOrdering.composerFacets(for: pieces, language: .simplifiedChinese)
        let en = CatalogOrdering.composerFacets(for: pieces, language: .english)
        XCTAssertEqual(zh.map(\.key), en.map(\.key))
        XCTAssertEqual(zh.map(\.displayName), ["肖邦", "巴赫", "舒伯特"])
        XCTAssertEqual(en.map(\.displayName), ["Chopin", "Bach", "Schubert"])
        XCTAssertEqual(en.map(\.count), [3, 1, 1])
        let pop = [song("First", "甲和乙", "One and Two", 45, artist: "甲"),
                   song("Second", "甲", "One", 50, artist: "甲")]
        let singer = try XCTUnwrap(CatalogOrdering.composerFacets(for: pieces + pop, language: .simplifiedChinese, homeCategory: .pop).first)
        XCTAssertEqual(singer.displayName, "甲")
        XCTAssertEqual(singer.nameEn, "One")
        XCTAssertEqual(singer.songIDs, ["First", "Second"])
        for key in ["肖邦", " Chopin", en[0].key] {
            let hits = CatalogOrdering.filterFavorites(
                entries: pieces, composerKey: key, searchQuery: " wALtz major ", sortBy: .popular,
                playCounts: ["Waltz": 2], language: .simplifiedChinese
            )
            XCTAssertEqual(hits.map(\.id), ["Waltz", "Waltz 2"])
        }
    }

    func testSourceLabels() {
        var source = PlaylistSourceInfo.defaultLibrary
        source.isFavoritesList = true
        XCTAssertEqual(source.formattedLabel(language: .simplifiedChinese), "我喜爱的音乐")
        XCTAssertEqual(source.formattedLabel(language: .english), "My favorites")
        source.composerFilter = "肖邦"
        source.composerFilterEn = "Chopin"
        XCTAssertEqual(source.formattedLabel(language: .simplifiedChinese), "我喜爱的音乐 · 肖邦")
        XCTAssertEqual(source.formattedLabel(language: .english), "My favorites · Chopin")
        source.isFavoritesList = false
        XCTAssertEqual(source.formattedLabel(language: .simplifiedChinese), "作者：肖邦")
        XCTAssertEqual(source.formattedLabel(language: .english), "Composer: Chopin")
        let pop = PlaylistSourceInfo(category: .pop, difficulty: nil, keyFilter: .all, sortBy: .popular,
                                     groupBy: .none, searchQuery: "", isImportedList: false,
                                     composerFilter: "甲", composerFilterEn: "One")
        XCTAssertEqual(pop.formattedLabel(language: .simplifiedChinese), "流行 · 甲")
        XCTAssertEqual(pop.formattedLabel(language: .english), "Pop · One")
    }

    func testBrowseAndFavoriteDuringPlaybackThenSwitchComposerTrack() async throws {
        guard PianoAudioEngine.usesOfflineAudio else { return XCTFail("Offline audio required") }
        let vm = AppViewModel(defaults: defaults)
        defer { vm.closeVisualizer() }
        let engine = vm.playbackEngine
        let entry = try XCTUnwrap(vm.catalogEntries.first { $0.composerEn?.contains("Chopin") == true })
        let name = entry.displayComposer(language: vm.language)
        let pieces = vm.songs(byComposerOf: entry)
        let other = try XCTUnwrap(pieces.first { $0.id != entry.id })
        func waitForLoad(_ id: String) async throws {
            for _ in 0..<250 where vm.loadingSongId != nil { try await Task.sleep(nanoseconds: 20_000_000) }
            XCTAssertNil(vm.loadError)
            XCTAssertEqual(vm.selectedSong?.id, id)
            XCTAssertEqual(engine.liveState.songId, id)
        }

        vm.toggleFavorite(entry.id)
        vm.selectSongFromFavorites(entry, filteredEntries: [entry], composerFilter: name, searchQuery: "Chopin")
        try await waitForLoad(entry.id)
        let queue = vm.playlistState
        XCTAssertTrue(queue.source.isFavoritesList)
        XCTAssertEqual(queue.source.searchQuery, "Chopin")
        XCTAssertEqual(queue.baseEntries, [entry])
        vm.seekCurrentTrack(toBeat: 4)
        vm.playCurrentTrack()
        XCTAssertTrue(engine.snapshot.isPlaying)
        let host = UIHostingController(rootView: SongInfoSheet(
            song: try XCTUnwrap(vm.selectedSong), language: vm.language, appVM: vm, initialShowComposerSongs: true
        ))
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let previousWindow = scene.keyWindow
        let window = UIWindow(windowScene: scene)
        let presenter = UIViewController()
        window.rootViewController = presenter
        window.makeKeyAndVisible()
        presenter.present(host, animated: false)
        defer {
            presenter.dismiss(animated: false)
            window.isHidden = true
            window.rootViewController = nil
            previousWindow?.makeKey()
        }
        func searchField(in view: UIView) -> UITextField? {
            if let field = view as? UITextField { return field }
            for child in view.subviews {
                if let field = searchField(in: child) { return field }
            }
            return nil
        }
        for _ in 0..<100 {
            if searchField(in: host.view)?.window != nil { break }
            try await Task.sleep(nanoseconds: 20_000_000)
        }
        let field = try XCTUnwrap(searchField(in: host.view))
        XCTAssertTrue(field.becomeFirstResponder())
        field.insertText("肖邦")
        field.sendActions(for: .editingChanged)
        field.setMarkedText("ye", selectedRange: NSRange(location: 2, length: 0))
        XCTAssertTrue(field.resignFirstResponder())
        XCTAssertEqual(field.text, "肖邦")
        vm.toggleFavorite(entry.id)
        vm.selectSongFromComposer(entry, composerName: name, entries: pieces)
        XCTAssertNil(vm.loadingSongId)
        XCTAssertTrue(engine.snapshot.isPlaying)
        XCTAssertGreaterThanOrEqual(engine.snapshot.currentBeat, 4)
        XCTAssertEqual(vm.playlistState, queue)
        XCTAssertEqual(vm.trackReplayNonce, 0)
        // 用户选曲应优先于尚未加载完的上一条请求。
        let pending = try XCTUnwrap(pieces.first { $0.id != entry.id && $0.id != other.id })
        vm.selectSongFromComposer(pending, composerName: name, entries: pieces)
        XCTAssertEqual(vm.loadingSongId, pending.id)
        vm.selectSongFromComposer(other, composerName: name, entries: pieces)
        try await waitForLoad(other.id)
        XCTAssertFalse(vm.playlistState.source.isFavoritesList)
        XCTAssertEqual(vm.playlistState.source.composerFilter, other.composer)
        XCTAssertEqual(vm.playlistState.baseEntries, pieces)
        XCTAssertFalse(PianoAudioEngine.shared.isRunning)
    }
}
