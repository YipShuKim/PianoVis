import SceneKit
import UIKit
import XCTest
import simd
@testable import PianoVis

@MainActor
final class StageCameraAndTransitionTests: XCTestCase {
    private static let landscapeViewport = CGSize(width: 867, height: 490)
    private static let compactLandscapeViewport = CGSize(width: 594, height: 329.5)
    private static let duoPortraitViewport = CGSize(width: 382, height: 450.5)
    private static let iPadViewport = CGSize(width: 1024, height: 768)

    // MARK: - Helpers

    private func loadBundledSong(preferredId: String = "twinkle-variations") async throws -> SongDefinition {
        CatalogStore.shared.loadIfNeeded()
        if let preferred = CatalogStore.shared.entry(for: preferredId) {
            return try await ScoreLoader.shared.loadSong(for: preferred)
        }
        guard let fallback = CatalogStore.shared.entries.first else {
            XCTFail("CatalogStore should contain bundled songs")
            throw ScoreLoaderError.nativeDataMissing
        }
        return try await ScoreLoader.shared.loadSong(for: fallback)
    }

    private func makeStageHarness(
        song: SongDefinition,
        viewportSize: CGSize,
        settings: VisualizerSettings = .defaultSettings,
        onCameraAdjusted: ((Bool) -> Void)? = nil
    ) -> (engine: PlaybackEngine, coordinator: StageCoordinator, view: InteractivePianoSCNView) {
        let engine = PlaybackEngine()
        engine.loadSong(song)
        engine.applySettings(settings)

        let coordinator = StageCoordinator(
            song: song,
            engine: engine,
            settings: settings,
            manualActiveNotes: [],
            manualPedal: false,
            onManualNoteOn: { _, _ in },
            onManualNoteOff: { _ in },
            onFpsUpdate: nil,
            isDarkTheme: true,
            cameraResetNonce: 0,
            initialViewportSize: viewportSize,
            onCameraAdjusted: onCameraAdjusted
        )

        let view = InteractivePianoSCNView(
            frame: CGRect(origin: .zero, size: viewportSize),
            options: [
                SCNView.Option.preferredRenderingAPI.rawValue: SCNRenderingAPI.metal.rawValue,
            ]
        )
        view.rendersContinuously = false
        view.isPlaying = false
        view.scene = coordinator.scene
        view.pointOfView = coordinator.cameraNode
        view.primeInitialViewport(viewportSize)
        coordinator.attachView(view)
        // Keep the render loop driven deterministically by manual renderer(_:updateAtTime:) calls.
        view.rendersContinuously = false
        view.isPlaying = false

        return (engine, coordinator, view)
    }

    private func tearDownHarness(
        engine: PlaybackEngine,
        coordinator: StageCoordinator,
        view: InteractivePianoSCNView
    ) {
        view.delegate = nil
        view.isPlaying = false
        view.rendersContinuously = false
        coordinator.detachView()
        engine.stop()
    }

    private func stepRenderer(
        coordinator: StageCoordinator,
        view: InteractivePianoSCNView,
        startTime: inout TimeInterval,
        steps: Int,
        dt: TimeInterval = 0.05
    ) {
        for _ in 0..<steps {
            startTime += dt
            coordinator.renderer(view, updateAtTime: startTime)
        }
    }

    private func assertFinite(_ v: SIMD3<Float>, _ label: String, file: StaticString = #filePath, line: UInt = #line) {
        XCTAssertTrue(v.x.isFinite && v.y.isFinite && v.z.isFinite, "\(label) must be finite, got \(v)", file: file, line: line)
    }

    // MARK: - resolveInitialViewport

    func testResolveInitialViewportPreservesValidPosturesAndNeverSubstitutesHardcoded390x844() {
        let validViewports: [CGSize] = [
            Self.landscapeViewport,
            Self.compactLandscapeViewport,
            Self.duoPortraitViewport,
            Self.iPadViewport,
        ]

        for size in validViewports {
            let resolved = StageCoordinator.resolveInitialViewport(size)
            XCTAssertEqual(resolved.width, size.width, accuracy: 0.001)
            XCTAssertEqual(resolved.height, size.height, accuracy: 0.001)
            XCTAssertFalse(
                abs(resolved.width - 390) < 0.5 && abs(resolved.height - 844) < 0.5,
                "Valid viewport \(size) must never fall back to hardcoded 390x844"
            )
        }

        let degenerateSizes: [CGSize] = [
            .zero,
            CGSize(width: 10, height: 490),
            CGSize(width: 867, height: 10),
            CGSize(width: -100, height: 500),
        ]
        let screenSize = UIScreen.main.bounds.size
        for bad in degenerateSizes {
            let resolved = StageCoordinator.resolveInitialViewport(bad)
            XCTAssertEqual(resolved.width, screenSize.width, accuracy: 0.001)
            XCTAssertEqual(resolved.height, screenSize.height, accuracy: 0.001)
            XCTAssertGreaterThan(resolved.width, 0)
            XCTAssertGreaterThan(resolved.height, 0)
        }
    }

    // MARK: - Initial Framing & Zero Enter Zoom Jump

    func testInitialCameraIsFiniteAndMatchesSteadyStateWithoutZoomJumpAcrossPostures() async throws {
        let song = try await loadBundledSong()
        var initialPositionsByPosture: [SIMD3<Float>] = []

        for viewport in [Self.landscapeViewport, Self.duoPortraitViewport] {
            let (engine, coordinator, view) = makeStageHarness(song: song, viewportSize: viewport)
            defer { tearDownHarness(engine: engine, coordinator: coordinator, view: view) }

            let initialCamPos = coordinator.cameraNode.simdPosition
            assertFinite(initialCamPos, "Initial camera position for \(viewport)")
            XCTAssertGreaterThan(initialCamPos.y, PianoStageMetrics.whiteKeyTopY)
            initialPositionsByPosture.append(initialCamPos)

            // Verify primeInitialViewport + layoutSubviews with identical bounds does not fire a viewport jump
            var spuriousViewportCallbacks = 0
            view.onViewportSizeChanged = { _ in
                spuriousViewportCallbacks += 1
            }

            let scaleAfterPrime = view.contentScaleFactor
            XCTAssertGreaterThanOrEqual(scaleAfterPrime, 2.0)
            XCTAssertLessThanOrEqual(scaleAfterPrime, 3.0)
            let quantizedRemainder = abs((scaleAfterPrime * 20.0).rounded() - scaleAfterPrime * 20.0)
            XCTAssertLessThan(quantizedRemainder, 1e-4, "contentScaleFactor should be quantized to 0.05 increments")

            view.primeInitialViewport(viewport)
            view.layoutSubviews()
            XCTAssertEqual(spuriousViewportCallbacks, 0, "Identical bounds layoutSubviews must not trigger viewport resize")
            XCTAssertEqual(view.contentScaleFactor, scaleAfterPrime, accuracy: 1e-4)

            // Step 0.6s of frames (36 frames @ 60Hz) to verify zero initial 0.5-second zoom jump
            var time: TimeInterval = 100.0
            for _ in 0..<36 {
                time += 1.0 / 60.0
                coordinator.renderer(view, updateAtTime: time)
                let pos = coordinator.cameraNode.simdPosition
                assertFinite(pos, "Steady-state camera position for \(viewport)")
                let delta = simd_distance(pos, initialCamPos)
                XCTAssertLessThan(
                    delta,
                    1e-3,
                    "Camera must not jump during initial 0.6s settle for viewport \(viewport); delta=\(delta)"
                )
            }
        }

        XCTAssertEqual(initialPositionsByPosture.count, 2)
        XCTAssertGreaterThan(
            simd_distance(initialPositionsByPosture[0], initialPositionsByPosture[1]),
            0.25,
            "Landscape and Duo portrait viewports should compute distinct camera framings"
        )
    }

    func testGenuineViewportResizeNotifiesCallbackAndUpdatesCameraCleanly() async throws {
        let song = try await loadBundledSong()
        let (engine, coordinator, view) = makeStageHarness(song: song, viewportSize: Self.duoPortraitViewport)
        defer { tearDownHarness(engine: engine, coordinator: coordinator, view: view) }

        let portraitPos = coordinator.cameraNode.simdPosition
        var reportedSizes: [CGSize] = []
        view.onViewportSizeChanged = { size in
            reportedSizes.append(size)
            coordinator.updateViewportSize(size)
        }

        view.bounds = CGRect(origin: .zero, size: Self.landscapeViewport)
        view.layoutSubviews()

        XCTAssertEqual(reportedSizes.count, 1)
        XCTAssertEqual(reportedSizes.first?.width ?? 0, Self.landscapeViewport.width, accuracy: 0.01)
        XCTAssertEqual(reportedSizes.first?.height ?? 0, Self.landscapeViewport.height, accuracy: 0.01)

        var time: TimeInterval = 200.0
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 2, dt: 1.0 / 60.0)
        let landscapePos = coordinator.cameraNode.simdPosition
        assertFinite(landscapePos, "Resized landscape camera position")
        XCTAssertGreaterThan(simd_distance(portraitPos, landscapePos), 0.25)
    }

    // MARK: - 360° Orbit, Pitch Clamping, Pinch Zoom Bounds & Reset

    func testUnboundedHorizontalOrbitPitchClampingTwoFingerZoomAndReset() async throws {
        let song = try await loadBundledSong()
        var adjustedEvents: [Bool] = []
        let (engine, coordinator, view) = makeStageHarness(
            song: song,
            viewportSize: Self.landscapeViewport,
            onCameraAdjusted: { adjusted in
                adjustedEvents.append(adjusted)
            }
        )
        defer { tearDownHarness(engine: engine, coordinator: coordinator, view: view) }

        var time: TimeInterval = 300.0
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 2, dt: 1.0 / 60.0)
        let baselinePos = coordinator.cameraNode.simdPosition
        assertFinite(baselinePos, "Baseline camera position")

        // 1. Unbounded 360°+ horizontal orbit (0.0045 rad/pt => 90° = pi / 2 / 0.0045 pt)
        let quarterTurnDx = CGFloat((Float.pi * 0.5) / 0.0045)

        coordinator.applyUserOrbitDelta(dx: quarterTurnDx, dy: 0)
        XCTAssertEqual(adjustedEvents.last, true)
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 45, dt: 0.05)
        let pos90 = coordinator.cameraNode.simdPosition
        assertFinite(pos90, "Camera at 90° orbit")
        XCTAssertGreaterThan(abs(pos90.x - baselinePos.x), 1.0, "90° horizontal orbit should swing laterally")

        coordinator.applyUserOrbitDelta(dx: quarterTurnDx, dy: 0)
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 45, dt: 0.05)
        let pos180 = coordinator.cameraNode.simdPosition
        assertFinite(pos180, "Camera at 180° orbit")
        XCTAssertLessThan(pos180.z, baselinePos.z - 2.0, "180° orbit should move camera to rear side of keyboard")

        // Complete full 360° circle -> should match baseline position
        coordinator.applyUserOrbitDelta(dx: quarterTurnDx * 2.0, dy: 0)
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 60, dt: 0.05)
        let pos360 = coordinator.cameraNode.simdPosition
        assertFinite(pos360, "Camera at 360° orbit")
        XCTAssertLessThan(simd_distance(pos360, baselinePos), 0.05, "Full 360° orbit should return seamlessly to start")

        // Orbit another 90° (450° total) to verify horizontal yaw is truly unbounded
        coordinator.applyUserOrbitDelta(dx: quarterTurnDx, dy: 0)
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 45, dt: 0.05)
        let pos450 = coordinator.cameraNode.simdPosition
        assertFinite(pos450, "Camera at 450° orbit")
        XCTAssertLessThan(simd_distance(pos450, pos90), 0.05, "450° orbit should continue smoothly past 360°")

        // Reset camera and verify cameraAdjusted == false & return to baseline
        coordinator.resetUserCamera()
        XCTAssertEqual(adjustedEvents.last, false, "resetUserCamera must report cameraAdjusted == false")
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 60, dt: 0.05)
        let afterOrbitReset = coordinator.cameraNode.simdPosition
        XCTAssertLessThan(simd_distance(afterOrbitReset, baselinePos), 0.05)

        // 2. Vertical pitch clamping (high extreme & low extreme, zero gimbal flip)
        let baseFront = simd_act(coordinator.cameraNode.simdOrientation, SIMD3<Float>(0, 0, -1))
        let baselinePitch = asin(max(-1, min(1, -baseFront.y)))

        coordinator.applyUserOrbitDelta(dx: 0, dy: 5000)
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 60, dt: 0.05)
        let highFront = simd_act(coordinator.cameraNode.simdOrientation, SIMD3<Float>(0, 0, -1))
        let highUp = simd_act(coordinator.cameraNode.simdOrientation, SIMD3<Float>(0, 1, 0))
        let highPitch = asin(max(-1, min(1, -highFront.y)))
        XCTAssertLessThanOrEqual(highPitch, 1.55, "Pitch must clamp at or below upper ceiling (1.54 rad)")
        XCTAssertGreaterThan(highPitch, baselinePitch + 0.3)
        XCTAssertGreaterThan(highUp.y, 0, "Camera up vector must stay upright without flipping")

        // Further upward drag stays clamped
        coordinator.applyUserOrbitDelta(dx: 0, dy: 5000)
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 20, dt: 0.05)
        let highFrontAfter = simd_act(coordinator.cameraNode.simdOrientation, SIMD3<Float>(0, 0, -1))
        let highPitchAfter = asin(max(-1, min(1, -highFrontAfter.y)))
        XCTAssertEqual(highPitchAfter, highPitch, accuracy: 0.005)

        coordinator.applyUserOrbitDelta(dx: 0, dy: -5000)
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 60, dt: 0.05)
        let lowFront = simd_act(coordinator.cameraNode.simdOrientation, SIMD3<Float>(0, 0, -1))
        let lowUp = simd_act(coordinator.cameraNode.simdOrientation, SIMD3<Float>(0, 1, 0))
        let lowPitch = asin(max(-1, min(1, -lowFront.y)))
        XCTAssertGreaterThanOrEqual(lowPitch, 0.05, "Pitch must clamp at or above lower floor (0.06 rad)")
        XCTAssertLessThan(lowPitch, baselinePitch - 0.4)
        XCTAssertGreaterThan(lowUp.y, 0)

        // Further downward drag stays clamped
        coordinator.applyUserOrbitDelta(dx: 0, dy: -5000)
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 20, dt: 0.05)
        let lowFrontAfter = simd_act(coordinator.cameraNode.simdOrientation, SIMD3<Float>(0, 0, -1))
        let lowPitchAfter = asin(max(-1, min(1, -lowFrontAfter.y)))
        XCTAssertEqual(lowPitchAfter, lowPitch, accuracy: 0.005)

        coordinator.resetUserCamera()
        XCTAssertEqual(adjustedEvents.last, false)
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 60, dt: 0.05)

        // 3. Two-finger pinch zoom bounds + pan + reset
        for _ in 0..<6 {
            coordinator.applyUserTwoFingerDelta(scale: 0.25, panDx: 0, panDy: 0)
        }
        XCTAssertEqual(adjustedEvents.last, true)
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 60, dt: 0.05)
        let minZoomPos = coordinator.cameraNode.simdPosition
        assertFinite(minZoomPos, "Min zoom camera position")
        XCTAssertLessThan(minZoomPos.y, baselinePos.y - 0.5, "Zoom-in should move camera closer")
        XCTAssertGreaterThan(minZoomPos.y, PianoStageMetrics.whiteKeyTopY)

        // Further zoom-in beyond floor must stay clamped
        coordinator.applyUserTwoFingerDelta(scale: 0.1, panDx: 0, panDy: 0)
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 30, dt: 0.05)
        XCTAssertLessThan(
            simd_distance(coordinator.cameraNode.simdPosition, minZoomPos),
            0.01,
            "Pinch zoom-in must remain clamped at minimum bound"
        )

        for _ in 0..<8 {
            coordinator.applyUserTwoFingerDelta(scale: 4.0, panDx: 0, panDy: 0)
        }
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 60, dt: 0.05)
        let maxZoomPos = coordinator.cameraNode.simdPosition
        assertFinite(maxZoomPos, "Max zoom camera position")
        XCTAssertGreaterThan(maxZoomPos.y, baselinePos.y + 0.5, "Zoom-out should pull camera farther")

        // Further zoom-out beyond ceiling must stay clamped
        coordinator.applyUserTwoFingerDelta(scale: 10.0, panDx: 0, panDy: 0)
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 30, dt: 0.05)
        XCTAssertLessThan(
            simd_distance(coordinator.cameraNode.simdPosition, maxZoomPos),
            0.01,
            "Pinch zoom-out must remain clamped at maximum bound"
        )

        // Pan delta + final reset
        coordinator.applyUserTwoFingerDelta(scale: 1.0, panDx: 120, panDy: -60)
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 30, dt: 0.05)
        assertFinite(coordinator.cameraNode.simdPosition, "Panned camera position")

        coordinator.resetUserCamera()
        XCTAssertEqual(adjustedEvents.last, false)
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 60, dt: 0.05)
        XCTAssertLessThan(simd_distance(coordinator.cameraNode.simdPosition, baselinePos), 0.05)
    }

    // MARK: - PianoStageMetrics.songPitchBounds

    func testSongPitchBoundsHandlesEmptySingleNoteClampedAndFull88KeyRanges() {
        // Empty array
        let empty = PianoStageMetrics.songPitchBounds(notes: [])
        XCTAssertEqual(empty.minMidi, 48)
        XCTAssertEqual(empty.maxMidi, 72)
        XCTAssertTrue(empty.centerX.isFinite)
        XCTAssertTrue(empty.width.isFinite)
        XCTAssertGreaterThan(empty.width, 0)

        // Single middle-C note
        let singleNote = NoteEvent(
            id: "single-c4",
            midi: 60,
            startBeat: 0,
            durationBeats: 1,
            velocity: 0.8,
            hand: .right,
            finger: 1
        )
        let single = PianoStageMetrics.songPitchBounds(notes: [singleNote])
        XCTAssertEqual(single.minMidi, 60)
        XCTAssertEqual(single.maxMidi, 60)
        XCTAssertEqual(single.centerX, PianoStageMetrics.keySpec(for: 60).x, accuracy: 1e-4)
        XCTAssertEqual(single.width, 2.2, accuracy: 1e-4)

        // Full 88-key range (A0 = 21 to C8 = 108)
        let lowA0 = NoteEvent(id: "a0", midi: 21, startBeat: 0, durationBeats: 1, velocity: 0.7, hand: .left, finger: 5)
        let highC8 = NoteEvent(id: "c8", midi: 108, startBeat: 1, durationBeats: 1, velocity: 0.7, hand: .right, finger: 5)
        let fullRange = PianoStageMetrics.songPitchBounds(notes: [highC8, lowA0])
        XCTAssertEqual(fullRange.minMidi, 21)
        XCTAssertEqual(fullRange.maxMidi, 108)
        XCTAssertTrue(fullRange.centerX.isFinite)
        XCTAssertEqual(fullRange.centerX, 0, accuracy: 1e-3)
        XCTAssertEqual(fullRange.width, PianoStageMetrics.keyboardTotalWidth, accuracy: 1e-3)

        // Out-of-range MIDI values clamp safely to 21...108
        let subLow = NoteEvent(id: "sub", midi: 0, startBeat: 0, durationBeats: 1, velocity: 0.5, hand: .left, finger: 5)
        let superHigh = NoteEvent(id: "sup", midi: 127, startBeat: 0, durationBeats: 1, velocity: 0.5, hand: .right, finger: 5)
        let clamped = PianoStageMetrics.songPitchBounds(notes: [subLow, superHigh])
        XCTAssertEqual(clamped.minMidi, PianoStageMetrics.minMidi)
        XCTAssertEqual(clamped.maxMidi, PianoStageMetrics.maxMidi)
        XCTAssertTrue(clamped.centerX.isFinite && clamped.width.isFinite)
    }

    // MARK: - Track Switch Guard Against Stale Render Snapshot

    func testStageCoordinatorTrackSwitchUpdatesWaterfallAndIgnoresStaleLiveSnapshot() async throws {
        CatalogStore.shared.loadIfNeeded()
        let entries = CatalogStore.shared.entries
        guard entries.count >= 2 else {
            XCTFail("Need at least 2 bundled songs")
            return
        }
        let songA = try await loadBundledSong(preferredId: entries[0].id)
        let songB = try await loadBundledSong(preferredId: entries[1].id)
        XCTAssertNotEqual(songA.id, songB.id)

        let (engine, coordinator, view) = makeStageHarness(song: songA, viewportSize: Self.landscapeViewport)
        defer { tearDownHarness(engine: engine, coordinator: coordinator, view: view) }

        var time: TimeInterval = 50.0
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 3, dt: 1.0 / 60.0)
        XCTAssertEqual(coordinator.currentLoadedSongId, songA.id)
        XCTAssertEqual(coordinator.currentWaterfallSongId, songA.id)

        // Simulate the cross-song frame: SwiftUI updates stage to songB BEFORE engine.loadSong(songB) runs.
        coordinator.updateFromSwiftUI(
            song: songB,
            engine: engine,
            settings: .defaultSettings,
            manualActiveNotes: [],
            manualPedal: false,
            onManualNoteOn: { _, _ in },
            onManualNoteOff: { _ in },
            onFpsUpdate: nil,
            isDarkTheme: true,
            cameraResetNonce: 0,
            onCameraAdjusted: nil
        )
        XCTAssertEqual(engine.liveState.songId, songA.id, "Precondition: engine still holds stale songA on this frame")
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 3, dt: 1.0 / 60.0)
        XCTAssertEqual(coordinator.currentLoadedSongId, songB.id)
        XCTAssertEqual(coordinator.currentWaterfallSongId, songB.id)
        assertFinite(coordinator.cameraNode.simdPosition, "Camera after pre-engine song switch")

        // Now complete the switch on PlaybackEngine and confirm steady-state sync.
        engine.loadSong(songB)
        stepRenderer(coordinator: coordinator, view: view, startTime: &time, steps: 3, dt: 1.0 / 60.0)
        XCTAssertEqual(engine.liveState.songId, songB.id)
        XCTAssertEqual(coordinator.currentLoadedSongId, songB.id)
        XCTAssertEqual(coordinator.currentWaterfallSongId, songB.id)
        assertFinite(coordinator.cameraNode.simdPosition, "Camera after synced songB switch")
    }
}
