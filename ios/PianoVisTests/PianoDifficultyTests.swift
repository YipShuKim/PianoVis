import Foundation
import XCTest
@testable import PianoVis

final class PianoDifficultyTests: XCTestCase {
    // The simulator reads the same inputs as the web tests, outside the app bundle.
    private let root = URL(fileURLWithPath: #filePath)
        .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()

    private struct Fixtures: Decodable {
        let scores: [Benchmark]
        let examples: [Example]
        let midi: [UInt8]
    }

    private struct Benchmark: Decodable {
        let file: String
        let bpm: Double
        let sharps, grade: Int
        let beats: Double?
        let excerpt: Int?
    }

    private struct Example: Decodable {
        let name: String
        let bpm, beats: Double
        let step: Double?
        let left, right: [[Double]]?
        let sharps: Int?
        let grade: Int
    }

    private func fixtures() throws -> Fixtures {
        let url = root.appendingPathComponent("scripts/piano_difficulty.fixtures.json")
        return try JSONDecoder().decode(Fixtures.self, from: Data(contentsOf: url))
    }

    private func signature(_ sharps: Int) -> KeySignature {
        KeySignature(tonic: "", mode: "major", sharps: sharps, labelZh: "", labelEn: "")
    }

    func testSharedTechnicalExamples() throws {
        for item in try fixtures().examples {
            var notes: [NoteEvent] = []
            for beat in stride(from: 0.0, to: item.beats, by: item.step ?? 1) {
                for hand in [Hand.left, .right] {
                    for row in (hand == .left ? item.left : item.right) ?? [] {
                        for pitch in row.dropFirst(2) {
                            notes.append(NoteEvent(id: String(notes.count), midi: Int(pitch),
                                                   startBeat: beat + row[0], durationBeats: row[1],
                                                   velocity: 0.7, hand: hand, finger: 1))
                        }
                    }
                }
            }
            let grade = PianoDifficultyEstimator.estimate(notes: notes.reversed(), totalBeats: item.beats,
                                                          bpm: item.bpm, keySignature: item.sharps.map(signature))
            XCTAssertEqual(grade, item.grade, item.name)
        }
    }

    func testSharedBenchmarksAndExcerpts() throws {
        for item in try fixtures().scores {
            let url = root.appendingPathComponent("public/scores/\(item.file).json")
            let score = try JSONDecoder().decode(SongScore.self, from: Data(contentsOf: url))
            let key = signature(item.sharps)
            let grade = PianoDifficultyEstimator.estimate(notes: score.notes, totalBeats: score.totalBeats,
                                                          bpm: item.bpm, keySignature: key)
            XCTAssertEqual(grade, item.grade, item.file)
            if let beats = item.beats, let expected = item.excerpt {
                let notes = score.notes.filter { $0.startBeat < beats }
                XCTAssertEqual(PianoDifficultyEstimator.estimate(notes: notes, totalBeats: beats, bpm: item.bpm,
                                                                keySignature: key), expected, item.file)
            }
        }
    }

    func testReversedMidiTracksWithReattackAndInferredKey() throws {
        let parsed = try MidiFileParser.parse(data: Data(fixtures().midi), fileName: "test.mid")
        XCTAssertEqual(parsed.entry.bpm, 100)
        XCTAssertEqual(parsed.entry.totalBeats, 4)
        XCTAssertEqual(parsed.entry.keySignature.sharps, 0)
        XCTAssertEqual(parsed.score.notes.first?.durationBeats, 0.495)
        XCTAssertEqual(parsed.score.notes.map(\.hand), [.left, .right, .left, .right, .left, .right])
        XCTAssertEqual(parsed.entry.difficulty, 2)
        XCTAssertEqual(parsed.entry.difficultyLabel, "2 级")
    }
}
