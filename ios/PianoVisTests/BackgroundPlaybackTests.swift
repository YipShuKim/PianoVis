import MediaPlayer
import SceneKit
import SwiftUI
import UIKit
import XCTest
@testable import PianoVis

@MainActor
final class BackgroundPlaybackTests: XCTestCase {
    private func waitForCondition(
        timeout: TimeInterval = 4.0,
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

    private func makeShortSong(id: String = "short-bg-test", bpm: Double = 180, totalBeats: Double = 1.0) -> SongDefinition {
        let entry = SongCatalogEntry(
            id: id,
            slug: id,
            titleZh: "后台测试曲",
            titleEn: "Background Test Piece",
            composer: "Test Composer",
            composerEn: "Test Composer",
            artistZh: nil,
            category: .classical,
            difficulty: 1,
            difficultyLabel: "1 级",
            bpm: bpm,
            tempoMarking: "Allegro",
            timeSignature: TimeSignature(numerator: 4, denominator: 4),
            timeSignatureChanges: nil,
            keySignature: KeySignature(tonic: "C", mode: "major", sharps: 0, labelZh: "C 大调", labelEn: "C Major"),
            pickupBeats: nil,
            totalBeats: totalBeats,
            noteCount: 2,
            description: "Short test piece",
            descriptionEn: "Short test piece",
            techniqueFocus: [],
            techniqueFocusEn: nil,
            accentColor: "#d4af5a",
            scoreFile: "\(id).json",
            popularityRank: 1,
            popularityScore: 100,
            names: nil,
            year: nil,
            eraOrStyle: nil,
            eraOrStyleEn: nil,
            detailedIntro: nil,
            detailedIntroEn: nil,
            practiceTips: nil,
            practiceTipsEn: nil
        )
        let notes = [
            NoteEvent(id: "\(id)-n1", midi: 60, startBeat: 0.0, durationBeats: 0.5, velocity: 0.7, hand: .right, finger: 1),
            NoteEvent(id: "\(id)-n2", midi: 64, startBeat: 0.5, durationBeats: 0.5, velocity: 0.7, hand: .right, finger: 3),
        ]
        let score = SongScore(
            notes: notes,
            pedalEvents: [],
            dynamics: [],
            totalBeats: totalBeats,
            pickupBeats: nil,
            timeSignatureChanges: nil
        )
        return SongDefinition(meta: entry, score: score)
    }

    func testPlaybackEngineBackgroundTimerAdvancesBeatsAndFiresOnEndedWithoutDisplayLink() async throws {
        let engine = PlaybackEngine()
        defer { engine.stop() }

        let song = makeShortSong(bpm: 240, totalBeats: 1.2)
        var endedCount = 0
        engine.onEnded = { endedCount += 1 }

        engine.setBackgroundMode(true)
        XCTAssertTrue(engine.isBackgroundMode)
        engine.loadSong(song)
        engine.play()
        XCTAssertTrue(engine.snapshot.isPlaying)

        try await waitForCondition(timeout: 3.0, "background timer advances and fires onEnded") {
            endedCount >= 1
        }
        XCTAssertEqual(endedCount, 1)
        XCTAssertFalse(engine.snapshot.isPlaying)
        XCTAssertGreaterThanOrEqual(engine.liveState.currentBeat, song.totalBeats - 0.01)
    }

    func testBackgroundAndInactiveScenePhaseKeepPlaybackAlive() async throws {
        let engine = PlaybackEngine()
        let appVM = AppViewModel(playbackEngine: engine)
        defer { appVM.closeVisualizer() }

        appVM.loadCatalog()
        guard let first = appVM.orderedHomeEntries.first else {
            XCTFail("Expected bundled song")
            return
        }
        appVM.setPlayOrderMode(.listLoop)
        appVM.selectSong(first)

        try await waitForCondition("initial song loaded") {
            appVM.selectedSong?.id == first.id
        }
        appVM.playCurrentTrack()
        XCTAssertTrue(engine.snapshot.isPlaying)

        // Pulling down Control Center triggers .inactive; music must keep playing.
        appVM.handleScenePhaseChange(.inactive)
        XCTAssertTrue(engine.snapshot.isPlaying)

        // Returning to Home Screen triggers .background; music must keep playing on timer mode.
        appVM.handleScenePhaseChange(.background)
        XCTAssertTrue(engine.snapshot.isPlaying)
        XCTAssertTrue(engine.isBackgroundMode)

        // Returning to app switches back to foreground DisplayLink cleanly while keeping playback alive.
        appVM.handleScenePhaseChange(.active)
        XCTAssertTrue(engine.snapshot.isPlaying)
        XCTAssertFalse(engine.isBackgroundMode)
    }

    func testRemoteControlCommandsControlPlayPauseNextPrevAndSeekInBackground() async throws {
        let engine = PlaybackEngine()
        let appVM = AppViewModel(playbackEngine: engine)
        defer { appVM.closeVisualizer() }

        appVM.loadCatalog()
        let entries = appVM.orderedHomeEntries
        XCTAssertGreaterThanOrEqual(entries.count, 2)
        let entryA = entries[0]
        let entryB = entries[1]

        appVM.setPlayOrderMode(.listLoop)
        appVM.selectSong(entryA)
        try await waitForCondition("song A loaded") {
            appVM.selectedSong?.id == entryA.id
        }

        appVM.handleScenePhaseChange(.background)
        XCTAssertTrue(NowPlayingManager.shared.handleRemoteCommand(.play))
        XCTAssertTrue(engine.snapshot.isPlaying)

        XCTAssertTrue(NowPlayingManager.shared.handleRemoteCommand(.seekToTime(2.0)))
        XCTAssertGreaterThan(engine.liveState.currentBeat, 0.5)

        XCTAssertTrue(NowPlayingManager.shared.handleRemoteCommand(.pause))
        XCTAssertFalse(engine.snapshot.isPlaying)

        XCTAssertTrue(NowPlayingManager.shared.handleRemoteCommand(.togglePlayPause))
        XCTAssertTrue(engine.snapshot.isPlaying)

        XCTAssertTrue(NowPlayingManager.shared.handleRemoteCommand(.nextTrack))
        try await waitForCondition("remote nextTrack switches to B and plays") {
            appVM.selectedSong?.id == entryB.id && engine.liveState.songId == entryB.id && engine.snapshot.isPlaying
        }

        XCTAssertTrue(NowPlayingManager.shared.handleRemoteCommand(.previousTrack))
        try await waitForCondition("remote previousTrack switches back to A and plays") {
            appVM.selectedSong?.id == entryA.id && engine.liveState.songId == entryA.id && engine.snapshot.isPlaying
        }
    }

    func testBackgroundAutoAdvanceSwitchesToNextTrackWithoutSwiftUI() async throws {
        let engine = PlaybackEngine()
        let appVM = AppViewModel(playbackEngine: engine)
        defer { appVM.closeVisualizer() }

        appVM.loadCatalog()
        let entries = appVM.orderedHomeEntries
        XCTAssertGreaterThanOrEqual(entries.count, 2)
        let entryA = entries[0]
        let entryB = entries[1]

        appVM.setPlayOrderMode(.listLoop)
        appVM.selectSong(entryA)
        try await waitForCondition("song A loaded") {
            appVM.selectedSong?.id == entryA.id
        }

        appVM.handleScenePhaseChange(.background)
        appVM.playCurrentTrack()
        XCTAssertTrue(engine.isBackgroundMode)

        // Simulate track completion without any SwiftUI view mounted.
        engine.onEnded?()
        try await waitForCondition(timeout: 3.5, "background auto-advance loads and plays song B") {
            appVM.selectedSong?.id == entryB.id && engine.liveState.songId == entryB.id && engine.snapshot.isPlaying
        }
    }

    func testNowPlayingMetadataBuilderPopulatesAllFieldsAndArtwork() {
        let song = makeShortSong(id: "meta-test", bpm: 120, totalBeats: 16)
        let snapshot = PlaybackSnapshot(
            isPlaying: true,
            currentBeat: 4.0,
            totalBeats: 16.0,
            currentTimeSec: 2.0,
            totalTimeSec: 8.0,
            currentMeasure: 2,
            currentBeatInMeasure: 0.0,
            pedalActive: false,
            currentDynamic: .mf,
            effectiveBpm: 120.0
        )
        let playlist = PlaylistQueueEngine.create(
            baseEntries: [song.meta],
            currentId: song.id,
            mode: .listLoop,
            source: .defaultLibrary
        )
        let artwork = NowPlayingMetadataBuilder.makeDefaultArtwork()

        let zhInfo = NowPlayingMetadataBuilder.buildInfo(
            song: song,
            snapshot: snapshot,
            playlistState: playlist,
            isEnglish: false,
            artwork: artwork
        )
        XCTAssertEqual(zhInfo[MPMediaItemPropertyTitle] as? String, "后台测试曲")
        XCTAssertEqual(zhInfo[MPMediaItemPropertyArtist] as? String, "Test Composer")
        XCTAssertEqual((zhInfo[MPMediaItemPropertyAlbumTitle] as? String)?.hasPrefix("PianoVis ·"), true)
        XCTAssertEqual(zhInfo[MPMediaItemPropertyPlaybackDuration] as? Double ?? -1, 8.0, accuracy: 0.001)
        XCTAssertEqual(zhInfo[MPNowPlayingInfoPropertyElapsedPlaybackTime] as? Double ?? -1, 2.0, accuracy: 0.001)
        XCTAssertEqual(zhInfo[MPNowPlayingInfoPropertyPlaybackRate] as? Double ?? -1, 1.0, accuracy: 0.001)
        XCTAssertEqual(zhInfo[MPNowPlayingInfoPropertyPlaybackQueueIndex] as? Int, 0)
        XCTAssertEqual(zhInfo[MPNowPlayingInfoPropertyPlaybackQueueCount] as? Int, 1)
        XCTAssertNotNil(zhInfo[MPMediaItemPropertyArtwork] as? MPMediaItemArtwork)

        let enInfo = NowPlayingMetadataBuilder.buildInfo(
            song: song,
            snapshot: snapshot,
            playlistState: playlist,
            isEnglish: true,
            artwork: nil
        )
        XCTAssertEqual(enInfo[MPMediaItemPropertyTitle] as? String, "Background Test Piece")
    }

    func testStageCoordinatorPausesMetalInBackgroundAndIgnoresWakeUntilForeground() {
        let song = makeShortSong(id: "gpu-pause-test", bpm: 120, totalBeats: 8)
        let engine = PlaybackEngine()
        engine.loadSong(song)

        let viewport = CGSize(width: 800, height: 480)
        let coordinator = StageCoordinator(
            song: song,
            engine: engine,
            settings: .defaultSettings,
            manualActiveNotes: [],
            manualPedal: false,
            onManualNoteOn: { _, _ in },
            onManualNoteOff: { _ in },
            onFpsUpdate: nil,
            isDarkTheme: true,
            cameraResetNonce: 0,
            initialViewportSize: viewport,
            onCameraAdjusted: nil
        )
        let view = InteractivePianoSCNView(
            frame: CGRect(origin: .zero, size: viewport),
            options: [SCNView.Option.preferredRenderingAPI.rawValue: SCNRenderingAPI.metal.rawValue]
        )
        view.scene = coordinator.scene
        view.pointOfView = coordinator.cameraNode
        view.primeInitialViewport(viewport)
        coordinator.attachView(view)
        defer {
            view.delegate = nil
            view.isPlaying = false
            view.rendersContinuously = false
            coordinator.detachView()
            engine.stop()
        }

        XCTAssertFalse(coordinator.isRenderLoopPausedForBackground)

        NotificationCenter.default.post(name: UIApplication.didEnterBackgroundNotification, object: nil)
        RunLoop.main.run(until: Date().addingTimeInterval(0.05))
        XCTAssertTrue(coordinator.isRenderLoopPausedForBackground)
        XCTAssertFalse(view.isPlaying)
        XCTAssertFalse(view.rendersContinuously)

        // Calling wakeRenderLoop while backgrounded must NOT resume Metal rendering.
        coordinator.wakeRenderLoop()
        RunLoop.main.run(until: Date().addingTimeInterval(0.05))
        XCTAssertFalse(view.isPlaying)
        XCTAssertFalse(view.rendersContinuously)

        NotificationCenter.default.post(name: UIApplication.willEnterForegroundNotification, object: nil)
        RunLoop.main.run(until: Date().addingTimeInterval(0.05))
        XCTAssertFalse(coordinator.isRenderLoopPausedForBackground)
        XCTAssertTrue(view.isPlaying)
        XCTAssertTrue(view.rendersContinuously)
    }
}
