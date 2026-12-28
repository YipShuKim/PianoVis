import Foundation
import XCTest
@testable import PianoVis

final class PlaybackAndMusicTheoryTests: XCTestCase {
    // MARK: - Helpers

    private func loadBundledSong(id: String) async throws -> SongDefinition {
        CatalogStore.shared.loadIfNeeded()
        guard let entry = CatalogStore.shared.entry(for: id) else {
            XCTFail("Expected bundled song '\(id)' to exist in CatalogStore")
            throw ScoreLoaderError.songNotFound(id)
        }
        return try await ScoreLoader.shared.loadSong(for: entry)
    }

    // MARK: - PlaybackEngine Lifecycle & Regression Guards

    @MainActor
    func testPlaybackEngineLifecycleSeekPauseStopAndManualPedal() async throws {
        let song = try await loadBundledSong(id: "twinkle-variations")
        XCTAssertGreaterThan(song.totalBeats, 20.0, "twinkle-variations should be longer than 20 beats")

        let engine = PlaybackEngine()
        defer {
            engine.setManualPedal(false)
            engine.stop()
        }

        // 1. loadSong initializes currentBeat == 0, isPlaying == false
        engine.loadSong(song)
        XCTAssertEqual(engine.snapshot.currentBeat, 0, accuracy: 1e-6)
        XCTAssertEqual(engine.liveState.currentBeat, 0, accuracy: 1e-6)
        XCTAssertFalse(engine.snapshot.isPlaying)
        XCTAssertFalse(engine.liveState.isPlaying)
        XCTAssertEqual(engine.snapshot.totalBeats, song.totalBeats, accuracy: 1e-6)
        XCTAssertEqual(engine.liveState.songId, song.id)

        // 2. Regression guard for Back button Beat-0 flash bug:
        //    seek(toBeat: 12.0) -> pause() (both from paused and playing states) preserves currentBeat near 12.0.
        engine.seek(toBeat: 12.0)
        XCTAssertEqual(engine.snapshot.currentBeat, 12.0, accuracy: 1e-6)
        XCTAssertEqual(engine.liveState.currentBeat, 12.0, accuracy: 1e-6)

        engine.pause()
        XCTAssertFalse(engine.snapshot.isPlaying)
        XCTAssertEqual(engine.snapshot.currentBeat, 12.0, accuracy: 1e-4)
        XCTAssertEqual(engine.liveState.currentBeat, 12.0, accuracy: 1e-4)

        // Also exercise play() -> pause() transition so PlaybackEngine.pause()'s active path runs end-to-end
        engine.play()
        XCTAssertTrue(engine.snapshot.isPlaying)
        XCTAssertTrue(engine.liveState.isPlaying)
        engine.pause()
        XCTAssertFalse(engine.snapshot.isPlaying)
        XCTAssertFalse(engine.liveState.isPlaying)
        XCTAssertGreaterThanOrEqual(engine.snapshot.currentBeat, 12.0, "pause() must never reset currentBeat to 0")
        XCTAssertLessThan(engine.snapshot.currentBeat, 13.5)
        XCTAssertEqual(engine.liveState.currentBeat, engine.snapshot.currentBeat, accuracy: 1e-3)

        // 3. Seek clamping on negative and beyond-end beats
        engine.seek(toBeat: -5.0)
        XCTAssertEqual(engine.snapshot.currentBeat, 0.0, accuracy: 1e-6)
        XCTAssertEqual(engine.liveState.currentBeat, 0.0, accuracy: 1e-6)

        engine.seek(toBeat: 999_999.0)
        XCTAssertEqual(engine.snapshot.currentBeat, song.totalBeats, accuracy: 1e-6)
        XCTAssertEqual(engine.liveState.currentBeat, song.totalBeats, accuracy: 1e-6)

        // 4. setManualPedal(true) / false cleanly updates liveState.manualPedal & effective pedal state
        engine.seek(toBeat: 0.0)
        engine.setManualPedal(true)
        XCTAssertTrue(engine.liveState.manualPedal)
        XCTAssertTrue(engine.liveState.pedalActive)
        XCTAssertTrue(engine.snapshot.pedalActive)
        XCTAssertTrue(engine.hudState.pedalActive)

        engine.setManualPedal(false)
        XCTAssertFalse(engine.liveState.manualPedal)
        XCTAssertFalse(engine.liveState.pedalActive)
        XCTAssertFalse(engine.snapshot.pedalActive)
        XCTAssertFalse(engine.hudState.pedalActive)

        // 5. stop() resets currentBeat == 0, isPlaying == false, scorePedalActive == false
        engine.seek(toBeat: 12.0)
        engine.play()
        engine.stop()
        XCTAssertEqual(engine.snapshot.currentBeat, 0.0, accuracy: 1e-6)
        XCTAssertEqual(engine.liveState.currentBeat, 0.0, accuracy: 1e-6)
        XCTAssertFalse(engine.snapshot.isPlaying)
        XCTAssertFalse(engine.liveState.isPlaying)
        XCTAssertFalse(engine.liveState.pedalActive)
        XCTAssertFalse(engine.snapshot.pedalActive)
        XCTAssertFalse(engine.hudState.pedalActive)
    }

    func testFastSheetPaging() {
        XCTAssertFalse(SheetPages.enabled(bpm: 200, tempoScale: 0.5))
        XCTAssertTrue(SheetPages.enabled(bpm: 100, tempoScale: 1.5))
        let bars: [Double] = [0, 4, 8, 12, 16, 20]
        let pages = SheetPages(bars: bars, total: 24, visibleBeats: 11)
        XCTAssertEqual(pages.start(at: 7.99), 0)
        XCTAssertEqual(pages.start(at: 8), 8)
        XCTAssertEqual(pages.start(at: 15.9), 8)
        XCTAssertEqual(pages.start(at: 24), 16)
        XCTAssertEqual(pages.start(at: 0), 0)

        // Pickup, meter change, and a bar too wide for one phone screen.
        let phone = SheetPages(bars: [1, 5, 8, 11], total: 14, visibleBeats: 4)
        for beat in stride(from: 0.0, through: 14, by: 0.125) {
            XCTAssertTrue((0...3.36).contains(beat - phone.start(at: beat)))
        }
    }

    // MARK: - LeadMelodyExtractor, SheetMusicView, HandPlanner on Real Bundled Songs

    func testMusicAnalysisAndPlanningOnTwinkleVariationsAndLaCampanella() async throws {
        let targetSongIds = ["twinkle-variations", "la-campanella"]

        for songId in targetSongIds {
            let song = try await loadBundledSong(id: songId)
            XCTAssertFalse(song.notes.isEmpty, "\(songId) should have notes")

            // 1. LeadMelodyExtractor
            let leads = LeadMelodyExtractor.extract(from: song)
            XCTAssertFalse(leads.isEmpty, "\(songId): LeadMelodyExtractor must produce non-empty lead melody")
            for lead in leads {
                XCTAssertTrue((21...108).contains(lead.midi), "\(songId): lead MIDI out of 88-key range: \(lead.midi)")
                XCTAssertGreaterThan(lead.durationBeats, 0)
                XCTAssertFalse(lead.solfegeFixed.isEmpty)
                XCTAssertFalse(lead.solfegeMovable.isEmpty)
                XCTAssertFalse(lead.syllableFixed.isEmpty)
                XCTAssertFalse(lead.syllableMovable.isEmpty)
                XCTAssertTrue((1...7).contains(lead.degreeNumber))
            }

            // 2. SheetMusicView.auditBuildLayout (crash regression guard)
            #if DEBUG
            let engravedNoteCount = SheetMusicView.auditBuildLayout(for: song)
            XCTAssertGreaterThan(engravedNoteCount, 0, "\(songId): SheetMusicView layout must engrave > 0 notes")
            #endif

            // 3. HandPlanner.computePlannedHands (both hands + valid finger indices 1...5)
            let plan = HandPlanner.computePlannedHands(
                songId: song.id,
                bpm: song.meta.bpm,
                notes: song.notes,
                pedalEvents: song.pedalEvents,
                mode: .both
            )
            XCTAssertFalse(plan.leftPoses.isEmpty, "\(songId): leftPoses should be non-empty")
            XCTAssertFalse(plan.rightPoses.isEmpty, "\(songId): rightPoses should be non-empty")
            XCTAssertEqual(plan.displayNotes.count, song.notes.count)

            for pose in plan.leftPoses + plan.rightPoses {
                XCTAssertTrue(pose.x.isFinite && pose.spread.isFinite && pose.blackShift.isFinite)
                for contact in pose.notes {
                    XCTAssertTrue(
                        (1...5).contains(contact.finger),
                        "\(songId): invalid planned contact finger \(contact.finger) at beat \(pose.beat)"
                    )
                }
            }
            for note in plan.displayNotes {
                XCTAssertTrue(
                    (1...5).contains(note.finger),
                    "\(songId): invalid display note finger \(note.finger)"
                )
            }
        }
    }

    // MARK: - VisualizerSettings Codable & Defaults

    func testVisualizerSettingsDefaultsAndCodableRoundTrip() throws {
        let defaults = VisualizerSettings.defaultSettings
        XCTAssertEqual(defaults.mode, .waterfall)
        XCTAssertEqual(defaults.tempoScale, 1.0, accuracy: 1e-6)
        XCTAssertEqual(defaults.handMode, .both)
        XCTAssertTrue(defaults.showHands)
        XCTAssertTrue(defaults.showFingering)
        XCTAssertEqual(defaults.noteBadgeMode, .finger)
        XCTAssertTrue(defaults.showDynamics)
        XCTAssertTrue(defaults.showPedal)
        XCTAssertEqual(defaults.keyLabelMode, .note)
        XCTAssertFalse(defaults.metronomeEnabled)
        XCTAssertEqual(defaults.solfegeSystem, .fixed)
        XCTAssertEqual(defaults.vocalSolfegeMode, .off)
        XCTAssertEqual(defaults.vocalSolfegeVolume, 0.72, accuracy: 1e-6)
        XCTAssertTrue(defaults.showLyricsBar)
        XCTAssertEqual(defaults.cameraPreset, .classic)
        XCTAssertEqual(defaults.waterfallSpeed, 1.0, accuracy: 1e-6)
        XCTAssertEqual(defaults.volume, 0.85, accuracy: 1e-6)

        // Full custom non-default round-trip
        let custom = VisualizerSettings(
            mode: .sheet,
            tempoScale: 0.75,
            handMode: .right,
            showHands: false,
            showFingering: false,
            noteBadgeMode: .solfege,
            showDynamics: false,
            showPedal: false,
            keyLabelMode: .solfege,
            metronomeEnabled: true,
            solfegeSystem: .movable,
            vocalSolfegeMode: .movable,
            vocalSolfegeVolume: 0.45,
            showLyricsBar: false,
            cameraPreset: .performer,
            waterfallSpeed: 1.35,
            volume: 0.62
        )

        let encoded = try JSONEncoder().encode(custom)
        let decoded = try JSONDecoder().decode(VisualizerSettings.self, from: encoded)
        XCTAssertEqual(decoded, custom)

        // Forward-compatible decoding from empty JSON object falls back to defaults
        let emptyDecoded = try JSONDecoder().decode(VisualizerSettings.self, from: Data("{}".utf8))
        XCTAssertEqual(emptyDecoded, VisualizerSettings.defaultSettings)
    }

    // MARK: - Core MusicTheory Utilities

    func testMusicTheoryPitchFrequencySolfegeAndMeasureMapping() {
        XCTAssertEqual(MusicTheory.noteName(60), "C4")
        XCTAssertEqual(MusicTheory.noteName(69), "A4")
        XCTAssertEqual(MusicTheory.noteName(61, preferFlats: false), "C#4")
        XCTAssertEqual(MusicTheory.noteName(61, preferFlats: true), "Db4")
        XCTAssertEqual(MusicTheory.midiToFreq(69), 440.0, accuracy: 1e-6)
        XCTAssertEqual(MusicTheory.midiToFreq(81), 880.0, accuracy: 1e-6)
        XCTAssertTrue(MusicTheory.isBlackKey(61))
        XCTAssertFalse(MusicTheory.isBlackKey(60))

        let gMajor = KeySignature(tonic: "G", mode: "major", sharps: 1, labelZh: "G 大调", labelEn: "G Major")
        XCTAssertEqual(MusicTheory.midiToSolfege(67, keySignature: gMajor, system: .fixed), "Sol")
        XCTAssertEqual(MusicTheory.midiToSolfege(67, keySignature: gMajor, system: .movable), "Do")

        let info = MusicTheory.beatToMeasureInfo(
            beat: 4.5,
            timeSignature: .commonTime,
            pickupBeats: 0,
            timeSignatureChanges: nil
        )
        XCTAssertEqual(info.measure, 2)
        XCTAssertEqual(info.beatInMeasure, 0.5, accuracy: 1e-6)
        XCTAssertFalse(info.isPickup)
    }
}
