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
            language: .simplifiedChinese,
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
            language: .english,
            artwork: nil
        )
        XCTAssertEqual(enInfo[MPMediaItemPropertyTitle] as? String, "Background Test Piece")
    }

    func testNowPlayingMetadataFollowsAllEightCatalogTranslations() throws {
        let template = makeShortSong(id: "localized-metadata", bpm: 120, totalBeats: 16)
        let database = SongDatabase(databaseURL: try XCTUnwrap(SongDatabase.bundleDatabaseURL()))
        let entry = try XCTUnwrap(database.loadCatalogEntry(id: "clair-de-lune"))
        let song = SongDefinition(meta: entry, score: template.score)
        let engine = PlaybackEngine()
        engine.loadSong(song)
        let playlist = PlaylistQueueEngine.create(baseEntries: [entry], currentId: entry.id,
                                                   mode: .listLoop, source: .defaultLibrary)
        for language in AppLanguage.allCases {
            let info = NowPlayingMetadataBuilder.buildInfo(song: song, snapshot: engine.snapshot,
                                                           playlistState: playlist, language: language, artwork: nil)
            XCTAssertEqual(info[MPMediaItemPropertyTitle] as? String, entry.displayTitle(language: language))
            XCTAssertEqual(info[MPMediaItemPropertyArtist] as? String, entry.displayComposer(language: language))
            XCTAssertEqual(info[MPMediaItemPropertyAlbumTitle] as? String,
                           "PianoVis · \(playlist.source.formattedLabel(language: language))")
            if language == .japanese {
                XCTAssertEqual(info[MPMediaItemPropertyTitle] as? String, "月の光（ベルガマスク組曲）")
            }
        }
        engine.stop()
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

    func testStageCoordinatorConcurrentUpdatesAndDetachRejectLateWork() async throws {
        XCTAssertTrue(PianoAudioEngine.usesOfflineAudio)
        let songs = [makeShortSong(id: "stage-a"), makeShortSong(id: "stage-b")]
        let engines = [PlaybackEngine(), PlaybackEngine()]
        for index in songs.indices { engines[index].loadSong(songs[index]) }
        defer { engines.forEach { $0.stop() } }
        let viewport = CGSize(width: 393, height: 420)
        var detached = false
        var fpsCallbacks = 0
        let callback: (Int) -> Void = { _ in
            XCTAssertTrue(Thread.isMainThread)
            XCTAssertFalse(detached, "Detached stage must not deliver queued FPS blocks")
            fpsCallbacks += 1
        }
        let coordinator = StageCoordinator(
            song: songs[0], engine: engines[0], settings: .defaultSettings,
            manualActiveNotes: [], manualPedal: false,
            onManualNoteOn: { _, _ in }, onManualNoteOff: { _ in },
            onFpsUpdate: callback, isDarkTheme: true, cameraResetNonce: 0,
            initialViewportSize: viewport, onCameraAdjusted: nil
        )
        let view = InteractivePianoSCNView(frame: CGRect(origin: .zero, size: viewport))
        coordinator.attachView(view)
        let renderer = SCNRenderer(device: nil, options: nil)
        let renderQueue = DispatchQueue(label: "stage-concurrency-test")
        let firstFrames = expectation(description: "Initial renderer frames")
        renderQueue.async {
            coordinator.renderer(renderer, updateAtTime: 1)
            coordinator.renderer(renderer, updateAtTime: 1.6)
            firstFrames.fulfill()
        }
        await fulfillment(of: [firstFrames], timeout: 10)
        try await waitForCondition("FPS delivered on main queue") { fpsCallbacks > 0 }

        let framesFinished = expectation(description: "Renderer continues across teardown")
        let continueAfterDetach = DispatchSemaphore(value: 0)
        renderQueue.async {
            for index in 0..<160 {
                autoreleasepool {
                    coordinator.renderer(renderer, updateAtTime: 2 + Double(index) * 0.017)
                }
                if index == 79 {
                    XCTAssertEqual(continueAfterDetach.wait(timeout: .now() + 10), .success)
                }
            }
            framesFinished.fulfill()
        }
        for index in 0..<80 {
            let choice = index % 2
            coordinator.updateFromSwiftUI(
                song: songs[choice], engine: engines[choice], settings: .defaultSettings,
                manualActiveNotes: [], manualPedal: index % 3 == 0,
                onManualNoteOn: { _, _ in }, onManualNoteOff: { _ in },
                onFpsUpdate: index % 3 == 0 ? nil : callback,
                isDarkTheme: choice == 0, cameraResetNonce: 0, onCameraAdjusted: nil
            )
            await Task.yield()
        }
        PianoStage3DView.dismantleUIView(view, coordinator: coordinator)
        detached = true
        let callbacksAtDetach = fpsCallbacks
        continueAfterDetach.signal()
        coordinator.wakeRenderLoop()
        coordinator.updateFromSwiftUI(
            song: songs[0], engine: engines[0], settings: .defaultSettings,
            manualActiveNotes: [], manualPedal: false,
            onManualNoteOn: { _, _ in XCTFail("Detached note callback") },
            onManualNoteOff: { _ in XCTFail("Detached note callback") },
            onFpsUpdate: callback, isDarkTheme: false, cameraResetNonce: 1,
            onCameraAdjusted: { _ in XCTFail("Detached camera callback") }
        )
        coordinator.handleKeyTouchDown(midi: 60, velocity: 0.5)
        coordinator.handleKeyTouchUp(midi: 60)
        coordinator.resetUserCamera()
        NotificationCenter.default.post(name: UIApplication.willEnterForegroundNotification, object: nil)
        await fulfillment(of: [framesFinished], timeout: 20)
        RunLoop.main.run(until: Date().addingTimeInterval(0.05))
        XCTAssertEqual(fpsCallbacks, callbacksAtDetach)
        XCTAssertNil(engines[0].liveState.onStateMutation)
        XCTAssertNil(engines[1].liveState.onStateMutation)
        XCTAssertTrue(coordinator.isRenderLoopPausedForBackground)
        XCTAssertFalse(view.isPlaying)
        XCTAssertFalse(view.rendersContinuously)
    }

    func testStageDismantleClearsCallbacksAndQueuedWakeAndFps() {
        let engine = PlaybackEngine()
        defer { engine.stop() }
        let coordinator = StageCoordinator(
            song: makeShortSong(), engine: engine, settings: .defaultSettings,
            manualActiveNotes: [], manualPedal: false,
            onManualNoteOn: { _, _ in }, onManualNoteOff: { _ in },
            onFpsUpdate: { _ in XCTFail("Stale FPS callback after dismantle") },
            isDarkTheme: true, cameraResetNonce: 0,
            initialViewportSize: CGSize(width: 393, height: 420), onCameraAdjusted: nil
        )
        let view = InteractivePianoSCNView(frame: CGRect(x: 0, y: 0, width: 393, height: 420))
        coordinator.attachView(view)
        view.onKeyTouchDown = { _, _ in }
        view.onKeyTouchUp = { _ in }
        view.onCameraOrbitDrag = { _, _ in }
        view.onCameraTwoFingerGesture = { _, _, _ in }
        view.onCameraGestureActiveChanged = { _ in }
        view.onCameraReset = {}
        view.onViewportSizeChanged = { _ in }
        view.onInteractionWake = {}
        let renderer = SCNRenderer(device: nil, options: nil)
        let group = DispatchGroup()
        group.enter()
        DispatchQueue.global(qos: .userInitiated).async {
            coordinator.renderer(renderer, updateAtTime: 1)
            coordinator.renderer(renderer, updateAtTime: 1.6)
            coordinator.wakeRenderLoop()
            group.leave()
        }
        // Keep the main queue occupied until teardown so pending blocks run afterward.
        XCTAssertEqual(group.wait(timeout: .now() + 10), .success)
        PianoStage3DView.dismantleUIView(view, coordinator: coordinator)
        RunLoop.main.run(until: Date().addingTimeInterval(0.05))
        XCTAssertNil(view.delegate)
        XCTAssertNil(view.onKeyTouchDown)
        XCTAssertNil(view.onKeyTouchUp)
        XCTAssertNil(view.onCameraOrbitDrag)
        XCTAssertNil(view.onCameraTwoFingerGesture)
        XCTAssertNil(view.onCameraGestureActiveChanged)
        XCTAssertNil(view.onCameraReset)
        XCTAssertNil(view.onViewportSizeChanged)
        XCTAssertNil(view.onInteractionWake)
        XCTAssertFalse(view.isPlaying)
        XCTAssertFalse(view.rendersContinuously)
    }

    func testSongSearchFieldDismantleRemovesDelegateAndTargets() {
        let input = SongSearchInput()
        let field = UITextField()
        input.attach(to: field)
        XCTAssertNotNil(field.delegate)
        XCTAssertFalse(field.allTargets.isEmpty)
        SongSearchField.dismantleUIView(field, coordinator: ())
        XCTAssertNil(field.delegate)
        XCTAssertTrue(field.allTargets.isEmpty)
    }

    func testRealtimeSequencerSubSlicePrecisionIn4096FrameBuffer() async throws {
        let sampleRate = 48_000.0
        let frameCount = 4096
        let onsetFrame = 1200 // beat 0.05 at 120 BPM (2 beats/sec -> 24_000 samples/beat)

        let audio = PianoAudioEngine.makeForTesting(sampleRate: sampleRate)
        audio.setVolume(0.9)
        audio.setVocalSolfege(mode: .fixed, volume: 0.85)

        var endedSessionId: UInt64 = 0
        audio.onSequencerEnded = { sessionId in
            endedSessionId = sessionId
        }

        let timeline = CompiledSequencerTimeline(
            notes: [
                RTNoteEvent(startBeat: 0.05, durationBeats: 0.20, midi: 60, handRaw: 0, velocity: 0.85, detuneCents: 0.0),
            ],
            pedals: [
                RTPedalEvent(beat: 0.0, active: true),
                RTPedalEvent(beat: 0.10, active: false),
            ],
            leads: [
                RTLeadEvent(startBeat: 0.05, durationBeats: 0.20, midi: 60, handRaw: 0, fixedSyllableIndex: 0, movableSyllableIndex: 0, velocity: 0.8),
            ],
            metronomes: [
                RTMetronomeEvent(beat: 0.05, isAccent: true),
            ],
            totalBeats: 0.16,
            baseBpm: 120.0
        )

        audio.loadSequencerTimeline(timeline)
        audio.updateSequencerConfig(
            tempoScale: 1.0,
            handMode: .both,
            showPedal: true,
            metronomeEnabled: true,
            vocalMode: .fixed
        )
        let sessionId: UInt64 = 42
        audio.playSequencer(fromBeat: 0.0, sessionId: sessionId)

        let pianoL = UnsafeMutablePointer<Float>.allocate(capacity: frameCount)
        let pianoR = UnsafeMutablePointer<Float>.allocate(capacity: frameCount)
        let metroL = UnsafeMutablePointer<Float>.allocate(capacity: frameCount)
        let metroR = UnsafeMutablePointer<Float>.allocate(capacity: frameCount)
        defer {
            pianoL.deallocate()
            pianoR.deallocate()
            metroL.deallocate()
            metroR.deallocate()
        }

        let result = audio.renderOfflineBlockForTesting(
            frameCount: frameCount,
            pianoLeft: pianoL,
            pianoRight: pianoR,
            metronomeLeft: metroL,
            metronomeRight: metroR
        )
        XCTAssertTrue(result.pianoRendered)
        XCTAssertTrue(result.metronomeRendered)

        // Exact sub-slice silence before frame 1200 for both piano/solfege and metronome.
        for frame in 0..<onsetFrame {
            XCTAssertEqual(pianoL[frame], 0.0, "Expected zero piano sample before onset frame \(onsetFrame), got \(pianoL[frame]) at \(frame)")
            XCTAssertEqual(metroL[frame], 0.0, "Expected zero metronome sample before onset frame \(onsetFrame), got \(metroL[frame]) at \(frame)")
        }

        var pianoPeakAfter: Float = 0.0
        var metroPeakAfter: Float = 0.0
        for frame in onsetFrame..<frameCount {
            pianoPeakAfter = max(pianoPeakAfter, abs(pianoL[frame]))
            metroPeakAfter = max(metroPeakAfter, abs(metroL[frame]))
        }
        XCTAssertGreaterThan(pianoPeakAfter, 0.001, "Expected piano/solfege audio starting at frame \(onsetFrame)")
        XCTAssertGreaterThan(metroPeakAfter, 0.001, "Expected metronome click starting at frame \(onsetFrame)")

        let telemetry = audio.readSequencerTelemetry()
        XCTAssertTrue(telemetry.hasReachedEnd)
        XCTAssertFalse(telemetry.isPlaying)
        XCTAssertEqual(telemetry.beat, 0.16, accuracy: 1e-6)
        XCTAssertEqual(telemetry.sessionId, sessionId)

        try await waitForCondition(timeout: 2.0, "main-thread onSequencerEnded woken by audio thread") {
            endedSessionId == sessionId
        }

        // Verify solfege independently produces sample-accurate audio in a 4096-frame block.
        let solfegeAudio = PianoAudioEngine.makeForTesting(sampleRate: sampleRate)
        solfegeAudio.setVolume(0.9)
        solfegeAudio.setVocalSolfege(mode: .fixed, volume: 0.9)
        let solfegeTimeline = CompiledSequencerTimeline(
            notes: [],
            pedals: [],
            leads: [
                RTLeadEvent(startBeat: 0.05, durationBeats: 0.25, midi: 64, handRaw: 0, fixedSyllableIndex: 2, movableSyllableIndex: 2, velocity: 0.9),
            ],
            metronomes: [],
            totalBeats: 0.50,
            baseBpm: 120.0
        )
        solfegeAudio.loadSequencerTimeline(solfegeTimeline)
        solfegeAudio.updateSequencerConfig(
            tempoScale: 1.0,
            handMode: .both,
            showPedal: false,
            metronomeEnabled: false,
            vocalMode: .fixed
        )
        solfegeAudio.playSequencer(fromBeat: 0.0, sessionId: 99)

        _ = solfegeAudio.renderOfflineBlockForTesting(
            frameCount: frameCount,
            pianoLeft: pianoL,
            pianoRight: pianoR
        )
        for frame in 0..<onsetFrame {
            XCTAssertEqual(pianoL[frame], 0.0, "Expected zero solfege sample before onset frame \(onsetFrame)")
        }
        var solfegePeakAfter: Float = 0.0
        for frame in onsetFrame..<frameCount {
            solfegePeakAfter = max(solfegePeakAfter, abs(pianoL[frame]))
        }
        XCTAssertGreaterThan(solfegePeakAfter, 0.0005, "Expected solfege vocal audio after onset frame \(onsetFrame)")
    }

    func testLockFreeAudioRenderNeverDropsSilentFramesUnderConcurrentProducerStress() {
        let audio = PianoAudioEngine.makeForTesting(sampleRate: 48_000.0)
        audio.setVolume(0.85)
        audio.setVocalSolfege(mode: .fixed, volume: 0.7)
        audio.setManualPedal(true)
        audio.noteOn(midi: 60, velocity: 0.9, durationSec: 4.0)
        audio.noteOn(midi: 64, velocity: 0.85, durationSec: 4.0)
        audio.noteOn(midi: 67, velocity: 0.85, durationSec: 4.0)

        let blockFrames = 512
        let blockCount = 200
        let leftBuf = UnsafeMutablePointer<Float>.allocate(capacity: blockFrames)
        let rightBuf = UnsafeMutablePointer<Float>.allocate(capacity: blockFrames)
        let metroBuf = UnsafeMutablePointer<Float>.allocate(capacity: blockFrames)
        defer {
            leftBuf.deallocate()
            rightBuf.deallocate()
            metroBuf.deallocate()
        }

        // Prime initial chord voices so every subsequent block must carry audible signal.
        _ = audio.renderOfflineBlockForTesting(
            frameCount: blockFrames,
            pianoLeft: leftBuf,
            pianoRight: rightBuf,
            metronomeLeft: metroBuf,
            metronomeRight: nil
        )

        let stopFlag = AudioAtomicInt32(0)
        let producerGroup = DispatchGroup()
        for worker in 0..<3 {
            producerGroup.enter()
            DispatchQueue.global(qos: .userInteractive).async {
                var iter = 0
                while stopFlag.load() == 0 {
                    switch (iter + worker) % 6 {
                    case 0:
                        audio.noteOn(midi: 60 + (iter % 12), velocity: 0.8, durationSec: 2.0)
                    case 1:
                        audio.setScorePedal(iter % 2 == 0)
                    case 2:
                        audio.setManualPedal(true)
                    case 3:
                        audio.setVolume(0.75 + 0.1 * Double(iter % 3))
                    case 4:
                        audio.setVocalSolfege(mode: .fixed, volume: 0.65)
                    default:
                        audio.playMetronomeClick(isAccent: iter % 4 == 0)
                    }
                    iter += 1
                }
                producerGroup.leave()
            }
        }

        var silentBlocks = 0
        let renderDone = DispatchGroup()
        renderDone.enter()
        DispatchQueue.global(qos: .userInteractive).async {
            for _ in 0..<blockCount {
                _ = audio.renderOfflineBlockForTesting(
                    frameCount: blockFrames,
                    pianoLeft: leftBuf,
                    pianoRight: rightBuf,
                    metronomeLeft: metroBuf,
                    metronomeRight: nil
                )
                var peak: Float = 0.0
                for frame in 0..<blockFrames {
                    let a = abs(leftBuf[frame])
                    if a > peak { peak = a }
                }
                if peak < 0.0001 {
                    silentBlocks += 1
                }
            }
            renderDone.leave()
        }

        renderDone.wait()
        stopFlag.store(1)
        producerGroup.wait()

        XCTAssertEqual(silentBlocks, 0, "Lock-free render callback must never drop a silent frame under producer contention")
    }

    func testAudioSessionPreferredBufferDurationMatchesRealtimeTarget() {
        XCTAssertEqual(AudioSessionManager.preferredIOBufferDuration, 0.0232, accuracy: 1e-6)
    }

    func testBackgroundModeDoesNotPollLiveRenderSnapshotsAt60Hz() async throws {
        let engine = PlaybackEngine()
        defer { engine.stop() }

        let song = makeShortSong(id: "bg-no-poll", bpm: 240, totalBeats: 1.2)
        var endedCount = 0
        engine.onEnded = { endedCount += 1 }

        engine.setBackgroundMode(true)
        engine.loadSong(song)
        engine.play()

        let startMutation = engine.liveState.readRenderSnapshot().mutationVersion
        try await waitForCondition(timeout: 3.0, "background one-shot completion fires onEnded") {
            endedCount >= 1
        }
        let endMutation = engine.liveState.readRenderSnapshot().mutationVersion

        // Background mode must only mutate on completion (no 16 ms polling loop).
        XCTAssertLessThanOrEqual(endMutation - startMutation, 4)
    }
}
