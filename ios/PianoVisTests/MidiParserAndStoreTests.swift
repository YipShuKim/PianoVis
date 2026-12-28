import Foundation
import XCTest
@testable import PianoVis

final class MidiParserAndStoreTests: XCTestCase {
    private var createdSongIds: Set<String> = []

    override func tearDown() {
        for id in createdSongIds {
            ImportedSongStore.shared.delete(id: id)
        }
        createdSongIds.removeAll()
        super.tearDown()
    }

    // MARK: - 1. SMF Format 0 Parsing

    func testParseFormat0MidiNotesTempoMeterKeyPedalAndHands() throws {
        let ppq: UInt16 = 480
        var track = MidiTrackBuilder()
        // Tempo: 100 BPM = 600,000 us/quarter
        track.addTempo(deltaTicks: 0, usPerQuarter: 600_000)
        // Meter: 3/4 (denominator exponent 2 -> 2^2 = 4)
        track.addTimeSignature(deltaTicks: 0, numerator: 3, denominatorPower: 2)
        // Key: G Major (1 sharp, major = 0)
        track.addKeySignature(deltaTicks: 0, sharps: 1, isMinor: false)
        // Sustain pedal down at beat 0
        track.addControlChange(deltaTicks: 0, channel: 0, controller: 64, value: 127)

        // Beat 0: Left-hand C3 (48) + Right-hand C4 (60)
        track.addNoteOn(deltaTicks: 0, channel: 0, midi: 48, velocity: 80)
        track.addNoteOn(deltaTicks: 0, channel: 0, midi: 60, velocity: 96)
        // Beat 1: C4 off, E4 (64) on
        track.addNoteOff(deltaTicks: 480, channel: 0, midi: 60, velocity: 0)
        track.addNoteOn(deltaTicks: 0, channel: 0, midi: 64, velocity: 100)
        // Beat 2: C3 off, E4 off, pedal up, G4 (67) on
        track.addNoteOff(deltaTicks: 480, channel: 0, midi: 48, velocity: 0)
        track.addNoteOff(deltaTicks: 0, channel: 0, midi: 64, velocity: 0)
        track.addControlChange(deltaTicks: 0, channel: 0, controller: 64, value: 0)
        track.addNoteOn(deltaTicks: 0, channel: 0, midi: 67, velocity: 104)
        // Beat 3: G4 off via velocity-0 Note On
        track.addNoteOn(deltaTicks: 480, channel: 0, midi: 67, velocity: 0)
        track.addEndOfTrack(deltaTicks: 0)

        let data = SMFBuilder.build(format: 0, ppq: ppq, tracks: [track.data])
        let parsed = try MidiFileParser.parse(data: data, fileName: "Waltz_Study.mid")

        XCTAssertEqual(parsed.entry.titleEn, "Waltz Study")
        XCTAssertEqual(parsed.entry.titleZh, "Waltz Study")
        XCTAssertTrue(ImportedSongStore.isImportedSongId(parsed.entry.id))
        XCTAssertEqual(parsed.entry.bpm, 100, accuracy: 0.01)
        XCTAssertEqual(parsed.entry.timeSignature, TimeSignature(numerator: 3, denominator: 4))
        XCTAssertEqual(parsed.entry.keySignature.tonic, "G")
        XCTAssertEqual(parsed.entry.keySignature.mode, "major")
        XCTAssertEqual(parsed.entry.keySignature.sharps, 1)

        // Notes verification
        XCTAssertEqual(parsed.score.notes.count, 4)
        let byMidi = Dictionary(uniqueKeysWithValues: parsed.score.notes.map { ($0.midi, $0) })

        let bassC3 = try XCTUnwrap(byMidi[48])
        XCTAssertEqual(bassC3.hand, .left)
        XCTAssertEqual(bassC3.startBeat, 0.0, accuracy: 0.001)
        XCTAssertEqual(bassC3.durationBeats, 2.0, accuracy: 0.001)
        XCTAssertEqual(bassC3.velocity, 80.0 / 127.0, accuracy: 0.01)

        let c4 = try XCTUnwrap(byMidi[60])
        XCTAssertEqual(c4.hand, .right)
        XCTAssertEqual(c4.startBeat, 0.0, accuracy: 0.001)
        XCTAssertEqual(c4.durationBeats, 1.0, accuracy: 0.001)

        let e4 = try XCTUnwrap(byMidi[64])
        XCTAssertEqual(e4.hand, .right)
        XCTAssertEqual(e4.startBeat, 1.0, accuracy: 0.001)
        XCTAssertEqual(e4.durationBeats, 1.0, accuracy: 0.001)

        let g4 = try XCTUnwrap(byMidi[67])
        XCTAssertEqual(g4.hand, .right)
        XCTAssertEqual(g4.startBeat, 2.0, accuracy: 0.001)
        XCTAssertEqual(g4.durationBeats, 1.0, accuracy: 0.001)

        // Pedal verification
        XCTAssertEqual(parsed.score.pedalEvents.count, 1)
        XCTAssertEqual(parsed.score.pedalEvents[0].startBeat, 0.0, accuracy: 0.001)
        XCTAssertEqual(parsed.score.pedalEvents[0].endBeat, 2.0, accuracy: 0.001)

        // Preview verification
        XCTAssertEqual(parsed.preview.notes.count, 4)
        XCTAssertEqual(parsed.preview.minMidi, 48)
        XCTAssertEqual(parsed.preview.maxMidi, 67)
    }

    // MARK: - 2. SMF Format 1 Multi-Track Parsing

    func testParseFormat1MultiTrackHandAssignmentMeterChangeAndDrumFiltering() throws {
        let ppq: UInt16 = 480

        // Track 0: Conductor / metadata track
        var metaTrack = MidiTrackBuilder()
        metaTrack.addTempo(deltaTicks: 0, usPerQuarter: 500_000) // 120 BPM
        metaTrack.addTimeSignature(deltaTicks: 0, numerator: 4, denominatorPower: 2) // 4/4
        metaTrack.addKeySignature(deltaTicks: 0, sharps: -1, isMinor: true) // D minor (1 flat)
        // Meter change to 3/4 at beat 4 (1920 ticks)
        metaTrack.addTimeSignature(deltaTicks: 1920, numerator: 3, denominatorPower: 2)
        metaTrack.addEndOfTrack(deltaTicks: 0)

        // Track 1: Right-hand track (includes MIDI 58 below C4 to verify track-based right-hand assignment,
        // plus a percussion channel 9 note that must be ignored)
        var rhTrack = MidiTrackBuilder()
        rhTrack.addNoteOn(deltaTicks: 0, channel: 0, midi: 58, velocity: 90)
        rhTrack.addNoteOn(deltaTicks: 0, channel: 9, midi: 36, velocity: 110) // Drum channel -> ignored
        rhTrack.addNoteOff(deltaTicks: 480, channel: 0, midi: 58, velocity: 0)
        rhTrack.addNoteOff(deltaTicks: 0, channel: 9, midi: 36, velocity: 0)
        rhTrack.addNoteOn(deltaTicks: 0, channel: 0, midi: 72, velocity: 95)
        rhTrack.addNoteOff(deltaTicks: 480, channel: 0, midi: 72, velocity: 0)
        rhTrack.addNoteOn(deltaTicks: 960, channel: 0, midi: 76, velocity: 100) // Beat 4
        rhTrack.addNoteOff(deltaTicks: 480, channel: 0, midi: 76, velocity: 0)
        rhTrack.addEndOfTrack(deltaTicks: 0)

        // Track 2: Left-hand track (includes MIDI 62 above C4 to verify track-based left-hand assignment + pedal)
        var lhTrack = MidiTrackBuilder()
        lhTrack.addControlChange(deltaTicks: 0, channel: 1, controller: 64, value: 120)
        lhTrack.addNoteOn(deltaTicks: 0, channel: 1, midi: 43, velocity: 78)
        lhTrack.addNoteOff(deltaTicks: 960, channel: 1, midi: 43, velocity: 0)
        lhTrack.addNoteOn(deltaTicks: 0, channel: 1, midi: 62, velocity: 82)
        lhTrack.addNoteOff(deltaTicks: 960, channel: 1, midi: 62, velocity: 0)
        lhTrack.addControlChange(deltaTicks: 0, channel: 1, controller: 64, value: 10)
        lhTrack.addEndOfTrack(deltaTicks: 0)

        let data = SMFBuilder.build(format: 1, ppq: ppq, tracks: [metaTrack.data, rhTrack.data, lhTrack.data])
        let parsed = try MidiFileParser.parse(data: data, fileName: "Two_Track_Sonata.midi")

        XCTAssertEqual(parsed.entry.titleEn, "Two Track Sonata")
        XCTAssertEqual(parsed.entry.bpm, 120, accuracy: 0.01)
        XCTAssertEqual(parsed.entry.timeSignature, TimeSignature(numerator: 4, denominator: 4))
        XCTAssertEqual(parsed.entry.keySignature.tonic, "D")
        XCTAssertEqual(parsed.entry.keySignature.mode, "minor")
        XCTAssertEqual(parsed.entry.keySignature.sharps, -1)

        // Time signature change at beat 4 -> 3/4
        let changes = try XCTUnwrap(parsed.score.timeSignatureChanges)
        XCTAssertEqual(changes.count, 1)
        XCTAssertEqual(changes[0].beat, 4.0, accuracy: 0.001)
        XCTAssertEqual(changes[0].numerator, 3)
        XCTAssertEqual(changes[0].denominator, 4)

        // 5 piano notes (channel 9 drum note filtered out)
        XCTAssertEqual(parsed.score.notes.count, 5)
        XCTAssertFalse(parsed.score.notes.contains(where: { $0.midi == 36 }))

        let byMidi = Dictionary(uniqueKeysWithValues: parsed.score.notes.map { ($0.midi, $0) })
        XCTAssertEqual(byMidi[58]?.hand, .right)
        XCTAssertEqual(byMidi[72]?.hand, .right)
        XCTAssertEqual(byMidi[76]?.hand, .right)
        XCTAssertEqual(byMidi[43]?.hand, .left)
        XCTAssertEqual(byMidi[62]?.hand, .left)

        // Sustain pedal segment 0..4
        XCTAssertEqual(parsed.score.pedalEvents.count, 1)
        XCTAssertEqual(parsed.score.pedalEvents[0].startBeat, 0.0, accuracy: 0.001)
        XCTAssertEqual(parsed.score.pedalEvents[0].endBeat, 4.0, accuracy: 0.001)
    }

    // MARK: - 3. Corrupt, Empty & Invalid MIDI Guards

    func testParseRejectsCorruptEmptyAndInvalidMidiBytes() {
        // Empty bytes
        assertMidiError(Data(), fileName: "empty.mid") { error in
            if case .invalidHeader = error { return true }
            return false
        }

        // Plain text / non-MIDI bytes
        assertMidiError(Data("This is definitely not a MIDI file!".utf8), fileName: "text.mid") { error in
            if case .invalidHeader = error { return true }
            return false
        }

        // Truncated MThd header (fewer than 14 bytes)
        assertMidiError(Data([0x4D, 0x54, 0x68, 0x64, 0x00, 0x00, 0x00, 0x06]), fileName: "short.mid") { error in
            if case .invalidHeader = error { return true }
            return false
        }

        // Unsupported SMF format 3
        let badFormatData = SMFBuilder.build(format: 3, ppq: 480, tracks: [])
        assertMidiError(badFormatData, fileName: "fmt3.mid") { error in
            if case .unsupportedFormat(3) = error { return true }
            return false
        }

        // SMPTE timecode division (top bit set)
        let smpteData = SMFBuilder.build(format: 0, ppq: 0xE728, tracks: [])
        assertMidiError(smpteData, fileName: "smpte.mid") { error in
            if case .smpteNotSupported = error { return true }
            return false
        }

        // Valid MIDI with empty track (no playable notes)
        var emptyTrack = MidiTrackBuilder()
        emptyTrack.addEndOfTrack(deltaTicks: 0)
        let noNotesData = SMFBuilder.build(format: 0, ppq: 480, tracks: [emptyTrack.data])
        assertMidiError(noNotesData, fileName: "silent.mid") { error in
            if case .noPlayableNotes = error { return true }
            return false
        }

        // Truncated track chunk claiming 500 bytes but containing only 4 garbage bytes
        var truncatedTrack = Data([
            0x4D, 0x54, 0x68, 0x64, 0x00, 0x00, 0x00, 0x06,
            0x00, 0x00, 0x00, 0x01, 0x01, 0xE0,
            0x4D, 0x54, 0x72, 0x6B, 0x00, 0x00, 0x01, 0xF4,
            0x00, 0x90, 0x3C, 0x64,
        ])
        assertMidiError(truncatedTrack, fileName: "truncated-track.mid") { error in
            if case .noPlayableNotes = error { return true }
            return false
        }
        // Keep compiler happy about var if mutated later
        truncatedTrack.removeAll()
    }

    // MARK: - 4. ImportedSongStore Round-Trip

    func testImportedSongStoreSaveLoadExportDeleteAndCloudRestoreRoundTrip() throws {
        var track = MidiTrackBuilder()
        track.addTempo(deltaTicks: 0, usPerQuarter: 500_000)
        track.addTimeSignature(deltaTicks: 0, numerator: 4, denominatorPower: 2)
        track.addKeySignature(deltaTicks: 0, sharps: 0, isMinor: false)
        track.addControlChange(deltaTicks: 0, channel: 0, controller: 64, value: 127)
        track.addNoteOn(deltaTicks: 0, channel: 0, midi: 60, velocity: 92)
        track.addNoteOn(deltaTicks: 0, channel: 0, midi: 48, velocity: 76)
        track.addNoteOff(deltaTicks: 480, channel: 0, midi: 60, velocity: 0)
        track.addNoteOn(deltaTicks: 0, channel: 0, midi: 64, velocity: 96)
        track.addNoteOff(deltaTicks: 480, channel: 0, midi: 48, velocity: 0)
        track.addNoteOff(deltaTicks: 0, channel: 0, midi: 64, velocity: 0)
        track.addControlChange(deltaTicks: 0, channel: 0, controller: 64, value: 0)
        track.addEndOfTrack(deltaTicks: 0)

        let midiData = SMFBuilder.build(format: 0, ppq: 480, tracks: [track.data])
        let uniqueName = "StoreRoundTrip_\(UUID().uuidString.prefix(8)).mid"
        let parsed = try MidiFileParser.parse(data: midiData, fileName: uniqueName)
        let songId = parsed.entry.id
        createdSongIds.insert(songId)

        // Save
        try ImportedSongStore.shared.save(parsed)

        // Load entries & IDs
        let entries = ImportedSongStore.shared.loadEntries()
        XCTAssertTrue(entries.contains(where: { $0.id == songId }))
        XCTAssertTrue(ImportedSongStore.shared.allSongIds().contains(songId))

        // Load score
        let loadedScore = try ImportedSongStore.shared.loadScore(id: songId)
        XCTAssertEqual(loadedScore.notes, parsed.score.notes)
        XCTAssertEqual(loadedScore.pedalEvents, parsed.score.pedalEvents)
        XCTAssertEqual(loadedScore.totalBeats, parsed.score.totalBeats)

        // Load preview
        let loadedPreview = try XCTUnwrap(ImportedSongStore.shared.preview(for: songId))
        XCTAssertEqual(loadedPreview.songId, songId)
        XCTAssertEqual(loadedPreview.notes.count, parsed.preview.notes.count)

        // Export CloudMidiPackage
        let exportedPkg = try XCTUnwrap(ImportedSongStore.shared.exportPackage(id: songId))
        XCTAssertEqual(exportedPkg.schemaVersion, 1)
        XCTAssertEqual(exportedPkg.id, songId)
        XCTAssertFalse(exportedPkg.contentHash.isEmpty)
        XCTAssertEqual(exportedPkg.entry.id, songId)
        XCTAssertEqual(exportedPkg.score.notes, parsed.score.notes)
        XCTAssertEqual(exportedPkg.preview.notes.count, parsed.preview.notes.count)

        // Delete
        ImportedSongStore.shared.delete(id: songId)
        XCTAssertFalse(ImportedSongStore.shared.loadEntries().contains(where: { $0.id == songId }))
        XCTAssertFalse(ImportedSongStore.shared.allSongIds().contains(songId))
        XCTAssertNil(ImportedSongStore.shared.exportPackage(id: songId))
        XCTAssertThrowsError(try ImportedSongStore.shared.loadScore(id: songId))

        // Restore from CloudMidiPackage and verify again
        try ImportedSongStore.shared.saveFromCloud(exportedPkg)
        XCTAssertTrue(ImportedSongStore.shared.loadEntries().contains(where: { $0.id == songId }))
        let restoredScore = try ImportedSongStore.shared.loadScore(id: songId)
        XCTAssertEqual(restoredScore.notes, parsed.score.notes)

        // Clean deleteFromCloud
        ImportedSongStore.shared.deleteFromCloud(id: songId)
        XCTAssertFalse(ImportedSongStore.shared.allSongIds().contains(songId))
        createdSongIds.remove(songId)
    }

    @MainActor
    func testImportStartsInLocalPlaylistWithPreviouslyImportedSongs() async throws {
        try XCTSkipIf(FileManager.default.ubiquityIdentityToken != nil, "Run with a local-only test library")
        var track = MidiTrackBuilder()
        track.addNoteOn(deltaTicks: 0, channel: 0, midi: 60, velocity: 92)
        track.addNoteOff(deltaTicks: 480, channel: 0, midi: 60, velocity: 0)
        track.addEndOfTrack(deltaTicks: 0)
        let data = SMFBuilder.build(format: 0, ppq: 480, tracks: [track.data])
        let previous = try MidiFileParser.parse(data: data, fileName: "\(UUID()).mid")
        try ImportedSongStore.shared.save(previous)
        createdSongIds.insert(previous.entry.id)

        let file = FileManager.default.temporaryDirectory.appendingPathComponent("\(UUID()).mid")
        try data.write(to: file)
        defer { try? FileManager.default.removeItem(at: file) }
        let id = try MidiFileParser.parse(data: data, fileName: file.lastPathComponent).entry.id
        createdSongIds.insert(id)
        let vm = AppViewModel()
        defer { vm.closeVisualizer() }
        vm.importMidiFile(from: file)
        for _ in 0..<250 {
            if vm.loadingSongId == nil { break }
            try await Task.sleep(nanoseconds: 20_000_000)
        }
        XCTAssertNil(vm.loadError)
        XCTAssertEqual(vm.playlistState.currentEntry?.id, id)
        XCTAssertEqual(vm.playlistState.source, .importedMidi)
        XCTAssertEqual(vm.playlistState.baseEntries.map(\.id), vm.importedEntries.map(\.id))
        XCTAssertTrue(vm.playlistState.canStep)
    }

    // MARK: - Helpers

    private func assertMidiError(
        _ data: Data,
        fileName: String,
        matcher: (MidiParseError) -> Bool,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        XCTAssertThrowsError(try MidiFileParser.parse(data: data, fileName: fileName), file: file, line: line) { error in
            guard let parseError = error as? MidiParseError else {
                XCTFail("Expected MidiParseError, got \(error)", file: file, line: line)
                return
            }
            XCTAssertTrue(matcher(parseError), "Unexpected MidiParseError: \(parseError)", file: file, line: line)
        }
    }
}

// MARK: - Standard MIDI File Binary Builders

private enum SMFBuilder {
    static func build(format: UInt16, ppq: UInt16, tracks: [Data]) -> Data {
        var out = Data()
        // MThd chunk
        out.append(contentsOf: [0x4D, 0x54, 0x68, 0x64])
        appendUInt32BE(&out, 6)
        appendUInt16BE(&out, format)
        appendUInt16BE(&out, UInt16(tracks.count))
        appendUInt16BE(&out, ppq)

        for track in tracks {
            out.append(contentsOf: [0x4D, 0x54, 0x72, 0x6B])
            appendUInt32BE(&out, UInt32(track.count))
            out.append(track)
        }
        return out
    }

    private static func appendUInt16BE(_ data: inout Data, _ value: UInt16) {
        data.append(UInt8((value >> 8) & 0xFF))
        data.append(UInt8(value & 0xFF))
    }

    private static func appendUInt32BE(_ data: inout Data, _ value: UInt32) {
        data.append(UInt8((value >> 24) & 0xFF))
        data.append(UInt8((value >> 16) & 0xFF))
        data.append(UInt8((value >> 8) & 0xFF))
        data.append(UInt8(value & 0xFF))
    }
}

private struct MidiTrackBuilder {
    private(set) var data = Data()

    mutating func addTempo(deltaTicks: Int, usPerQuarter: Int) {
        appendVLQ(deltaTicks)
        data.append(contentsOf: [
            0xFF, 0x51, 0x03,
            UInt8((usPerQuarter >> 16) & 0xFF),
            UInt8((usPerQuarter >> 8) & 0xFF),
            UInt8(usPerQuarter & 0xFF),
        ])
    }

    mutating func addTimeSignature(deltaTicks: Int, numerator: UInt8, denominatorPower: UInt8) {
        appendVLQ(deltaTicks)
        data.append(contentsOf: [0xFF, 0x58, 0x04, numerator, denominatorPower, 24, 8])
    }

    mutating func addKeySignature(deltaTicks: Int, sharps: Int8, isMinor: Bool) {
        appendVLQ(deltaTicks)
        data.append(contentsOf: [0xFF, 0x59, 0x02, UInt8(bitPattern: sharps), isMinor ? 1 : 0])
    }

    mutating func addControlChange(deltaTicks: Int, channel: UInt8, controller: UInt8, value: UInt8) {
        appendVLQ(deltaTicks)
        data.append(contentsOf: [0xB0 | (channel & 0x0F), controller & 0x7F, value & 0x7F])
    }

    mutating func addNoteOn(deltaTicks: Int, channel: UInt8, midi: UInt8, velocity: UInt8) {
        appendVLQ(deltaTicks)
        data.append(contentsOf: [0x90 | (channel & 0x0F), midi & 0x7F, velocity & 0x7F])
    }

    mutating func addNoteOff(deltaTicks: Int, channel: UInt8, midi: UInt8, velocity: UInt8) {
        appendVLQ(deltaTicks)
        data.append(contentsOf: [0x80 | (channel & 0x0F), midi & 0x7F, velocity & 0x7F])
    }

    mutating func addEndOfTrack(deltaTicks: Int) {
        appendVLQ(deltaTicks)
        data.append(contentsOf: [0xFF, 0x2F, 0x00])
    }

    private mutating func appendVLQ(_ value: Int) {
        var v = max(0, value)
        var bytes: [UInt8] = [UInt8(v & 0x7F)]
        v >>= 7
        while v > 0 {
            bytes.append(UInt8((v & 0x7F) | 0x80))
            v >>= 7
        }
        for byte in bytes.reversed() {
            data.append(byte)
        }
    }
}
