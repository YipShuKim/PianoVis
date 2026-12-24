import SwiftUI
import UIKit
import XCTest
@testable import PianoVis

@MainActor
final class PlaylistQueueTests: XCTestCase {
    private var testSuiteName: String!
    private var testDefaults: UserDefaults!

    override func setUp() {
        super.setUp()
        testSuiteName = "com.ypw.pianovis.tests.playlist.\(UUID().uuidString)"
        testDefaults = UserDefaults(suiteName: testSuiteName)
    }

    override func tearDown() {
        if let suite = testSuiteName {
            testDefaults?.removePersistentDomain(forName: suite)
        }
        testDefaults = nil
        testSuiteName = nil
        super.tearDown()
    }

    private func makeEntry(id: String, index: Int = 0, category: SongCategory = .classical) -> SongCatalogEntry {
        SongCatalogEntry(
            id: id,
            slug: id,
            titleZh: "测试曲目 \(index + 1)",
            titleEn: "Test Track \(index + 1)",
            composer: "Composer \(index + 1)",
            composerEn: "Composer \(index + 1)",
            artistZh: nil,
            category: category,
            difficulty: (index % 10) + 1,
            difficultyLabel: "\((index % 10) + 1) 级",
            bpm: 100 + Double(index * 4),
            tempoMarking: "Moderato",
            timeSignature: TimeSignature(numerator: 4, denominator: 4),
            timeSignatureChanges: nil,
            keySignature: KeySignature(tonic: "C", mode: "major", sharps: 0, labelZh: "C 大调", labelEn: "C Major"),
            pickupBeats: nil,
            totalBeats: 64,
            noteCount: 120,
            description: "Test track",
            descriptionEn: "Test track",
            techniqueFocus: [],
            techniqueFocusEn: nil,
            accentColor: "#d4af5a",
            scoreFile: "\(id).json",
            popularityRank: index + 1,
            popularityScore: 50,
            names: nil,
            year: nil,
            eraOrStyle: nil,
            eraOrStyleEn: nil,
            detailedIntro: nil,
            detailedIntroEn: nil,
            practiceTips: nil,
            practiceTipsEn: nil
        )
    }

    private func makeEntries(count: Int) -> [SongCatalogEntry] {
        (0..<count).map { makeEntry(id: "track-\($0)", index: $0) }
    }

    private func makeSeededRng(seed: UInt64) -> () -> Double {
        var state = seed
        return {
            state = state &* 6364136223846793005 &+ 1442695040888963407
            return Double((state >> 11) & ((1 << 53) - 1)) / Double(1 << 53)
        }
    }

    func testPlayOrderModeCycleAndPersistence() {
        XCTAssertEqual(PlayOrderMode.listLoop.next, .singleLoop)
        XCTAssertEqual(PlayOrderMode.singleLoop.next, .shuffle)
        XCTAssertEqual(PlayOrderMode.shuffle.next, .listLoop)

        XCTAssertEqual(PlayOrderMode.load(from: testDefaults), .listLoop)
        PlayOrderMode.singleLoop.save(to: testDefaults)
        XCTAssertEqual(PlayOrderMode.load(from: testDefaults), .singleLoop)
        PlayOrderMode.shuffle.save(to: testDefaults)
        XCTAssertEqual(PlayOrderMode.load(from: testDefaults), .shuffle)
        testDefaults.set("invalid-mode", forKey: PlayOrderMode.storageKey)
        XCTAssertEqual(PlayOrderMode.load(from: testDefaults), .listLoop)
    }

    func testCreateAndNaturalOrdering() {
        let items = makeEntries(count: 5)
        let state = PlaylistQueueEngine.create(
            baseEntries: items,
            currentId: "track-2",
            mode: .listLoop,
            source: .defaultLibrary
        )
        XCTAssertEqual(state.totalCount, 5)
        XCTAssertEqual(state.currentIndex, 2)
        XCTAssertEqual(state.displayPosition, 3)
        XCTAssertEqual(state.currentEntry?.id, "track-2")
        XCTAssertTrue(state.canStep)
        XCTAssertEqual(state.prevEntry?.id, "track-1")
        XCTAssertEqual(state.nextEntry(manual: false)?.id, "track-3")
        XCTAssertEqual(state.nextQueueIndex, 3)

        let missing = PlaylistQueueEngine.create(
            baseEntries: items,
            currentId: "does-not-exist",
            mode: .listLoop,
            source: .defaultLibrary
        )
        XCTAssertEqual(missing.currentIndex, 0)
        XCTAssertEqual(missing.currentEntry?.id, "track-0")
    }

    func testShufflePinsAnchorAtIndexZeroAndRestoresNaturalOrder() {
        let items = makeEntries(count: 12)
        let rng = makeSeededRng(seed: 42)
        let shuffled = PlaylistQueueEngine.create(
            baseEntries: items,
            currentId: "track-7",
            mode: .shuffle,
            source: .defaultLibrary,
            rng: rng
        )
        XCTAssertEqual(shuffled.currentIndex, 0)
        XCTAssertEqual(shuffled.currentEntry?.id, "track-7")
        XCTAssertEqual(Set(shuffled.orderedEntries.map(\.id)), Set(items.map(\.id)))

        let backToNatural = PlaylistQueueEngine.setMode(shuffled, to: .listLoop)
        XCTAssertEqual(backToNatural.mode, .listLoop)
        XCTAssertEqual(backToNatural.orderedEntries.map(\.id), items.map(\.id))
        XCTAssertEqual(backToNatural.currentIndex, 7)
        XCTAssertEqual(backToNatural.currentEntry?.id, "track-7")

        let reshuffled = PlaylistQueueEngine.reshuffle(backToNatural, rng: makeSeededRng(seed: 99))
        XCTAssertEqual(reshuffled.mode, .shuffle)
        XCTAssertEqual(reshuffled.currentIndex, 0)
        XCTAssertEqual(reshuffled.currentEntry?.id, "track-7")
        XCTAssertEqual(Set(reshuffled.orderedEntries.map(\.id)), Set(items.map(\.id)))
    }

    func testStepNextAutoVsManualInSingleLoopAndWrapAround() {
        let items = makeEntries(count: 3)
        var state = PlaylistQueueEngine.create(
            baseEntries: items,
            currentId: "track-2",
            mode: .listLoop,
            source: .defaultLibrary
        )

        // List loop wraps from end to 0
        let wrapNext = PlaylistQueueEngine.stepNext(state, manual: false)
        XCTAssertEqual(wrapNext.action, .switchTrack)
        XCTAssertEqual(wrapNext.targetEntry?.id, "track-0")
        XCTAssertEqual(wrapNext.nextState.currentIndex, 0)

        // List loop prev wraps from 0 to end
        let wrapPrev = PlaylistQueueEngine.stepPrev(wrapNext.nextState)
        XCTAssertEqual(wrapPrev.action, .switchTrack)
        XCTAssertEqual(wrapPrev.targetEntry?.id, "track-2")
        XCTAssertEqual(wrapPrev.nextState.currentIndex, 2)

        // Single loop: auto replays current; manual switches to next
        state = PlaylistQueueEngine.setMode(wrapNext.nextState, to: .singleLoop)
        XCTAssertEqual(state.nextQueueIndex, -1)
        let autoEnded = PlaylistQueueEngine.stepNext(state, manual: false)
        XCTAssertEqual(autoEnded.action, .replay)
        XCTAssertEqual(autoEnded.targetEntry?.id, "track-0")

        let manualNext = PlaylistQueueEngine.stepNext(state, manual: true)
        XCTAssertEqual(manualNext.action, .switchTrack)
        XCTAssertEqual(manualNext.targetEntry?.id, "track-1")
    }

    func testJumpEmptyAndSingleTrackEdgeCases() {
        let empty = PlaylistQueueEngine.create(
            baseEntries: [],
            currentId: nil,
            mode: .listLoop,
            source: .defaultLibrary
        )
        XCTAssertEqual(empty.totalCount, 0)
        XCTAssertEqual(empty.displayPosition, 0)
        XCTAssertFalse(empty.canStep)
        XCTAssertEqual(PlaylistQueueEngine.stepNext(empty).action, .none)
        XCTAssertEqual(PlaylistQueueEngine.stepPrev(empty).action, .none)
        XCTAssertEqual(PlaylistQueueEngine.jump(in: empty, to: 0).action, .none)

        let single = PlaylistQueueEngine.create(
            baseEntries: makeEntries(count: 1),
            currentId: "track-0",
            mode: .listLoop,
            source: .defaultLibrary
        )
        XCTAssertFalse(single.canStep)
        XCTAssertEqual(PlaylistQueueEngine.stepNext(single, manual: true).action, .replay)
        XCTAssertEqual(PlaylistQueueEngine.stepPrev(single).action, .replay)

        let multi = PlaylistQueueEngine.create(
            baseEntries: makeEntries(count: 4),
            currentId: "track-1",
            mode: .listLoop,
            source: .defaultLibrary
        )
        XCTAssertEqual(PlaylistQueueEngine.jump(in: multi, to: 1).action, .replay)
        XCTAssertEqual(PlaylistQueueEngine.jump(in: multi, to: 3).action, .switchTrack)
        XCTAssertEqual(PlaylistQueueEngine.jump(in: multi, to: 3).targetEntry?.id, "track-3")
        XCTAssertEqual(PlaylistQueueEngine.jump(in: multi, to: -1).action, .none)
        XCTAssertEqual(PlaylistQueueEngine.jump(in: multi, to: 99).action, .none)
    }

    func testSourceLabelFormattingHasZeroCJKInEnglishMode() {
        let zhSource = PlaylistSourceInfo(
            category: .classical,
            difficulty: 5,
            keyFilter: .sharp,
            sortBy: .bpmDesc,
            groupBy: .difficulty,
            searchQuery: "月光",
            isImportedList: false
        )
        let zhLabel = zhSource.formattedLabel(isEnglish: false)
        XCTAssertTrue(zhLabel.contains("古典"))
        XCTAssertTrue(zhLabel.contains("月光"))

        let enLabel = zhSource.formattedLabel(isEnglish: true)
        XCTAssertFalse(PlaylistSourceInfo.containsCJK(enLabel), "English source label leaked CJK: \(enLabel)")
        XCTAssertTrue(enLabel.contains("Classical"))
        XCTAssertTrue(enLabel.contains("Lv.5"))

        let enSearchSource = PlaylistSourceInfo(
            category: nil,
            difficulty: nil,
            keyFilter: .all,
            sortBy: .popular,
            groupBy: .category,
            searchQuery: "Chopin",
            isImportedList: false
        )
        XCTAssertTrue(enSearchSource.formattedLabel(isEnglish: true).contains("Chopin"))
        XCTAssertEqual(PlaylistSourceInfo.importedMidi.formattedLabel(isEnglish: true), "Imported MIDI")
        XCTAssertEqual(PlaylistSourceInfo.importedMidi.formattedLabel(isEnglish: false), "本地导入 MIDI")
    }

    func testPlaybackEngineExposesOnEndedCallback() {
        let engine = PlaybackEngine()
        var endedCount = 0
        engine.onEnded = { endedCount += 1 }
        XCTAssertNotNil(engine.onEnded)
        engine.onEnded?()
        XCTAssertEqual(endedCount, 1)
    }

    private struct TrackSwitchTestHost: View {
        @ObservedObject var appVM: AppViewModel
        let engine: PlaybackEngine

        var body: some View {
            ZStack {
                if let song = appVM.selectedSong {
                    VisualizerView(
                        song: song,
                        appVM: appVM,
                        initialSeekBeat: appVM.pendingSeekBeat,
                        engine: engine
                    ) {
                        appVM.closeVisualizer()
                    }
                }
            }
            .environment(\.pianoTheme, appVM.theme)
        }
    }

    private func waitForCondition(
        timeout: TimeInterval = 5.0,
        _ description: String,
        predicate: () -> Bool
    ) async throws {
        let deadline = Date().addingTimeInterval(timeout)
        while Date() < deadline {
            RunLoop.main.run(until: Date().addingTimeInterval(0.02))
            if predicate() {
                return
            }
            try await Task.sleep(nanoseconds: 20_000_000)
        }
        XCTFail("Timed out waiting for: \(description)")
    }

    func testVisualizerViewTrackSwitchUpdatesPlaybackEngineToNewSongAcrossNextPrevJumpAndShuffle() async throws {
        let testEngine = PlaybackEngine()
        let appVM = AppViewModel(playbackEngine: testEngine)
        appVM.loadCatalog()
        let ordered = appVM.orderedHomeEntries
        XCTAssertGreaterThanOrEqual(ordered.count, 3, "Expected at least 3 real bundled songs in orderedHomeEntries")

        let entryA = ordered[0]
        let entryB = ordered[1]
        let entryC = ordered[2]
        let songA = try await ScoreLoader.shared.loadSong(for: entryA)
        let songB = try await ScoreLoader.shared.loadSong(for: entryB)
        let songC = try await ScoreLoader.shared.loadSong(for: entryC)
        XCTAssertNotEqual(entryA.id, entryB.id)
        XCTAssertNotEqual(entryB.id, entryC.id)
        XCTAssertNotEqual(
            songA.score.notes.prefix(5).map(\.midi),
            songB.score.notes.prefix(5).map(\.midi),
            "Selected test songs must have distinct opening notes"
        )

        appVM.setPlayOrderMode(.listLoop)

        let window = UIWindow(frame: CGRect(x: 0, y: 0, width: 390, height: 844))
        let host = UIHostingController(rootView: TrackSwitchTestHost(appVM: appVM, engine: testEngine))
        window.rootViewController = host
        window.makeKeyAndVisible()
        defer {
            appVM.closeVisualizer()
            testEngine.stop()
            window.isHidden = true
            window.rootViewController = nil
        }

        func assertEngineMatches(_ expected: SongDefinition, label: String) async throws {
            try await waitForCondition("\(label): selectedSong == \(expected.id) and liveState.songId == \(expected.id)") {
                appVM.selectedSong?.id == expected.id && testEngine.liveState.songId == expected.id
            }
            let snap = testEngine.liveState.readRenderSnapshot()
            XCTAssertEqual(snap.songId, expected.id, "\(label): render snapshot songId mismatch")
            XCTAssertEqual(testEngine.liveState.totalBeats, expected.totalBeats, accuracy: 0.001, "\(label): totalBeats mismatch")
            XCTAssertEqual(testEngine.liveState.notes.count, expected.score.notes.count, "\(label): note count mismatch")
            XCTAssertEqual(
                testEngine.liveState.notes.prefix(5).map(\.midi),
                expected.score.notes.prefix(5).map(\.midi),
                "\(label): opening MIDI pitches mismatch"
            )
            XCTAssertEqual(
                snap.notes.prefix(5).map(\.midi),
                expected.score.notes.prefix(5).map(\.midi),
                "\(label): snapshot opening MIDI pitches mismatch"
            )
        }

        // Initial entry: song A
        appVM.selectSong(entryA)
        try await assertEngineMatches(songA, label: "initial A")

        // Next -> song B (must NOT remain on song A!)
        appVM.playlistNext(manual: true)
        try await assertEngineMatches(songB, label: "next A->B")
        XCTAssertNotEqual(
            testEngine.liveState.notes.prefix(5).map(\.midi),
            songA.score.notes.prefix(5).map(\.midi),
            "Switching A->B must replace song A notes with song B notes"
        )

        // Next -> song C
        appVM.playlistNext(manual: true)
        try await assertEngineMatches(songC, label: "next B->C")

        // Prev -> song B
        appVM.playlistPrev()
        try await assertEngineMatches(songB, label: "prev C->B")

        // Jump -> index 0 (song A)
        appVM.playlistJump(to: 0)
        try await assertEngineMatches(songA, label: "jump -> A")

        // Shuffle mode next -> must match selectedSong and loaded score
        appVM.setPlayOrderMode(.shuffle)
        guard let shuffleTarget = appVM.playlistState.nextEntry(manual: true) else {
            XCTFail("Expected next track in shuffle mode")
            return
        }
        let expectedShuffleSong = try await ScoreLoader.shared.loadSong(for: shuffleTarget)
        appVM.playlistNext(manual: true)
        try await assertEngineMatches(expectedShuffleSong, label: "shuffle next -> \(shuffleTarget.id)")
    }
}
