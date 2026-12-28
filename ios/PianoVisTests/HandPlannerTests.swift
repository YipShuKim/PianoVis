import SceneKit
import XCTest
@testable import PianoVis

final class HandPlannerTests: XCTestCase {
    private func note(_ midi: Int, _ start: Double, _ end: Double, _ finger: Int, hand: Hand = .left) -> NoteEvent {
        NoteEvent(id: "\(midi)-\(start)", midi: midi, startBeat: start, durationBeats: end - start,
                  velocity: 0.7, hand: hand, finger: finger)
    }

    private func pose(_ beat: Double, _ x: Float, _ notes: [NoteEvent], depth: Float = 0) -> PlannedHandPose {
        PlannedHandPose(beat: beat, notes: notes.map { PlannedContact(note: $0, hand: $0.hand, release: $0.endBeat) },
                        x: x, spread: 1, blackShift: depth, travel: 0)
    }

    func test快速八度折返按演奏特征识别() {
        func jumps(_ interval: Double, _ hand: Hand) -> [NoteEvent] {
            (0..<400).map { i in
                let beat = Double(i) * interval
                return note(i.isMultiple(of: 2) ? 60 : 72, beat, beat + 0.1, 1, hand: hand)
            }
        }
        XCTAssertTrue(HandPlanner.hasConcertFingering(jumps(0.25, .right)))
        XCTAssertFalse(HandPlanner.hasConcertFingering(jumps(0.5, .right)))
        XCTAssertFalse(HandPlanner.hasConcertFingering(jumps(0.25, .left)))
    }

    func test慢速分解和弦逐音保持原指() {
        let notes = [note(48, 0, 2, 5), note(52, 0.5, 2, 3), note(55, 1, 2, 1)]
        let plan = HandPlanner.computePlannedHands(songId: "分解和弦", bpm: 90, notes: notes, pedalEvents: [], mode: .both)
        XCTAssertEqual(plan.leftPoses.map { $0.notes.count }, [1, 2, 3])
        for n in notes {
            let contacts = plan.leftPoses.flatMap(\.notes).filter { $0.id == n.id }
            XCTAssertEqual(Set(contacts.map(\.finger)).count, 1)
            XCTAssertTrue(contacts.allSatisfy { $0.release == 2 })
        }
    }

    func test双音持续音只在踏板覆盖拇指大跳和重击时提前松键() {
        let full = [PedalEvent(startBeat: 0, endBeat: 2)]
        func transfer(_ pedals: [PedalEvent], repeatKey: Bool = true, start: Double = 1) -> [PlannedHandPose] {
            let first = note(48, 0, 1.5, 1)
            let held = note(48, 0, 1.5, 5)
            var poses = [pose(0, -1.8, [first]), pose(start, -0.5, [held, note(60, start, 1.5, 1)])]
            if repeatKey { poses.append(pose(1.5, -1.8, [note(48, 1.5, 2, 1)])) }
            HandPlanner.planTransfers(poses: &poses, sign: -1, concertFingering: false, bpm: 90, pedalEvents: pedals)
            return poses
        }
        for ordinary in [transfer([]), transfer(full, repeatKey: false), transfer(full, start: 0.1),
                         transfer([PedalEvent(startBeat: 0.9, endBeat: 2)]),
                         transfer([PedalEvent(startBeat: 0, endBeat: 1.3)])] {
            XCTAssertEqual(ordinary[1].notes.count, 2)
            XCTAssertGreaterThanOrEqual(ordinary[0].notes[0].release, ordinary[1].beat)
        }
        let leap = transfer(full)
        XCTAssertEqual(leap[1].notes.map(\.midi), [60])
        XCTAssertGreaterThan(leap[0].notes[0].release, 0.65)
        XCTAssertLessThan(leap[0].notes[0].release, 1)
    }

    func test踏板跨过短间隙时仅双手模式保留触键() throws {
        let first = note(48, 0, 0.97, 5)
        let next = note(50, 1, 2, 4)
        let wrist = PianoStageMetrics.keySpec(for: first.midi).x + 2.5 * PianoStageMetrics.whiteKeyPitch
        for hasPedal in [true, false] {
            var poses = [pose(0, wrist, [first]), pose(1, wrist, [next])]
            let events = hasPedal ? [PedalEvent(startBeat: 0, endBeat: 1.2)] : []
            HandPlanner.planTransfers(poses: &poses, sign: -1, concertFingering: false, bpm: 90, pedalEvents: events)
            let held = try XCTUnwrap(poses.first?.notes.first)
            XCTAssertEqual(held.contactEnd(.both), hasPedal ? 1 : first.endBeat)
            XCTAssertEqual(held.contactEnd(.left), first.endBeat)
            XCTAssertEqual(held.event.durationBeats, first.durationBeats)
        }
    }

    func test同键换手只保留新的触键编号() {
        let first = note(60, 0, 3, 1)
        let next = note(60, 1, 2, 2, hand: .right)
        for pair in [[first, next], [next, first]] {
            var frame = HandContactFrame()
            pair.forEach { frame.add($0) }
            XCTAssertEqual(frame.notes, [next])
            XCTAssertEqual(frame.contactIds, [60: next.id])
        }
    }

    func test两次黑键之间的白键保持纵深() {
        var poses = [pose(0, 0, [note(49, 0, 1, 3)], depth: -0.18),
                     pose(1, 0, [note(48, 1, 2, 4)]),
                     pose(2, 0, [note(49, 2, 3, 3)], depth: -0.18)]
        HandPlanner.smoothDepth(&poses, bpm: 120)
        XCTAssertLessThan(abs(poses[1].blackShift - poses[0].blackShift), 0.05)
        poses[1] = pose(1, 0, [note(50, 1, 2, 2)])
        HandPlanner.smoothDepth(&poses, bpm: 120)
        XCTAssertEqual(poses[1].blackShift, 0, "两侧都是黑键时，食指应留在白键前部")
    }

    @MainActor
    func test交错八度持续按住四键并避免双手穿插() async throws {
        CatalogStore.shared.loadIfNeeded()
        let song = try await ScoreLoader.shared.loadSong(id: "etude-pd-scarlatti-k307")
        let hands = TranslucentHands3DNode()
        let keyboard = PianoKeyboard3DNode()
        let settings = VisualizerSettings()
        hands.alignToSong(song)
        let expected = song.notes.filter { $0.startBeat <= 124 && $0.endBeat > 124 }
        XCTAssertEqual(expected.count, 4)
        var previousPalm: [String: SIMD3<Float>] = [:]
        for i in 0..<8 {
            let beat = 124 + Double(i) * song.meta.bpm / 3600
            let frame = hands.contactFrame(at: beat, activeNotes: expected, pedalActive: false, settings: settings)
            XCTAssertEqual(Set(frame.contactIds.values), Set(expected.map(\.id)))
            keyboard.update(dt: 1 / 60, contacts: frame, manualActiveNotes: [], pedalActive: false, settings: settings)
            hands.update(dt: 1 / 60, currentBeat: beat, contacts: frame, keyboard: keyboard, settings: settings)
            for n in frame.notes {
                let hand = n.hand.rawValue
                let palm = try XCTUnwrap(hands.childNode(withName: "HandPalm_\(hand)", recursively: true))
                let name = try XCTUnwrap(GLBHandLoader.fingerBoneNames[n.finger]?.last)
                let tip = try XCTUnwrap(palm.childNode(withName: name, recursively: true)).simdWorldPosition
                let surface = keyboard.keyTopSurfaceY(for: n.midi)
                XCTAssertEqual(tip.x, PianoStageMetrics.keySpec(for: n.midi).x, accuracy: 0.06, "第 \(i + 1) 帧，\(n.midi) 键")
                XCTAssertEqual(tip.y, surface + (n.finger == 1 ? 0.09 : 0.068), accuracy: 0.03)
                XCTAssertLessThanOrEqual(tip.z, PianoStageMetrics.keyFrontZ - 0.02)
                if let last = previousPalm[hand] {
                    XCTAssertLessThan(simd_distance(palm.simdPosition, last), 0.1, "持续按住同一组音时手腕不应跳动")
                }
                previousPalm[hand] = palm.simdPosition
            }
            for hand in [Hand.left, .right] {
                let palm = try XCTUnwrap(hands.childNode(withName: "HandPalm_\(hand.rawValue)", recursively: true))
                for finger in 2...4 {
                    let name = try XCTUnwrap(GLBHandLoader.fingerBoneNames[finger]?.last)
                    let tip = try XCTUnwrap(palm.childNode(withName: name, recursively: true)).simdWorldPosition
                    let black = tip.z < PianoStageMetrics.blackKeyFrontZ + 0.08
                        && PianoStageMetrics.blackKeyXs.contains { abs(tip.x - $0) < 0.14 }
                    let top = PianoStageMetrics.whiteKeyTopY + (black ? PianoStageMetrics.blackKeyHeight : 0)
                    XCTAssertGreaterThan(tip.y, top + 0.07, "第 \(i + 1) 帧，空闲手指不能压入琴键")
                }
            }
            XCTAssertLessThanOrEqual(hands.handPenetration, 0.006, "第 \(i + 1) 帧双手交错时应留有间隙")
        }
    }
}
