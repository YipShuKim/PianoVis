import XCTest
@testable import PianoVis

final class HandReachTests: XCTestCase {
    private func note(
        _ midi: Int, _ beat: Double, _ duration: Double, _ hand: Hand,
        velocity: Double = 0.6, crossed: Bool = false
    ) -> NoteEvent {
        NoteEvent(
            id: "\(midi)-\(beat)", midi: midi, startBeat: beat, durationBeats: duration,
            velocity: velocity, hand: hand, finger: 3, isCrossover: crossed
        )
    }

    private func contacts(_ notes: [NoteEvent], pedal: Bool = false) -> [NoteEvent] {
        var left: [NoteEvent] = [], right: [NoteEvent] = []
        HandReach.resolvePhysicalTwoHandNotes(
            activeNotes: notes, outLeft: &left, outRight: &right, pedalActive: pedal
        )
        return left + right
    }

    func test移动旋律下的重复低音() {
        let notes = [
            note(46, 0, 1, .left), note(52, 0, 1, .left),
            note(46, 1, 1, .left), note(52, 1, 1, .right),
            note(60, 1, 0.5, .right, velocity: 0.8), note(62, 1.5, 0.5, .right),
        ]
        var reversed = notes
        reversed.swapAt(2, 4)
        for input in [notes, reversed] {
            let restored = HandReach.assignRolledVoices(input)
            XCTAssertEqual(restored, input.map { $0.midi == 52 ? $0.withHand(.left) : $0 }, "左手保留重复伴奏的两个音")
            XCTAssertEqual(HandReach.assignRolledVoices(restored), restored, "再次加载不应改变分手")
        }
        var crossed = notes
        crossed[3] = note(52, 1, 1, .right, crossed: true)
        var changed = notes
        changed[1] = note(51, 0, 1, .left)
        let chord = notes + [note(65, 1.5, 0.5, .right)]
        let busy = notes + [note(48, 1.75, 0.25, .left)]
        for input in [crossed, changed, chord, busy] {
            XCTAssertEqual(HandReach.assignRolledVoices(input), input, "跨手、低音变化、和弦或左手另有起音时保留原谱")
        }
    }

    func test持续声部下的重复八分音符() {
        func phrase(at beat: Double) -> [NoteEvent] {
            [
                note(58, beat, 0.5, .left), note(70, beat, 2, .right),
                note(63, beat + 0.5, 0.5, .right), note(60, beat + 1, 0.5, .right),
                note(63, beat + 1.5, 0.5, .right),
            ]
        }
        let first = phrase(at: 0)
        XCTAssertEqual(HandReach.assignRolledVoices(first), first, "仅一组音型不足以推断分手")
        let repeated = first + phrase(at: 2)
        let expected = repeated.map { $0.midi < 70 ? $0.withHand(.left) : $0 }
        XCTAssertEqual(HandReach.assignRolledVoices(repeated), expected, "右手持音时，连续八分音符留在左手")
    }

    func test远距离声部和重复双音() {
        let notes = [
            note(74, 0, 2, .right), note(62, 0, 1, .right), note(66, 0, 1, .right),
            note(66, 1, 1, .right), note(62, 1, 1, .right), note(50, 3, 1, .left),
        ]
        let fixed = HandReach.assignRolledVoices(notes)
        XCTAssertEqual(fixed.map(\.hand), [.right, .left, .left, .left, .left, .left], "右手持长音，左手连续弹双音")
        var marked = notes
        marked[3] = note(66, 1, 1, .right, crossed: true)
        XCTAssertEqual(HandReach.assignRolledVoices(marked), marked, "保留明确的跨手记号")
    }

    func test跨拍八度与踏板() {
        for hand in [Hand.left, .right] {
            let held = [note(48, 0, 2, hand), note(55, 0, 2, hand)]
            let attack = note(60, 1, 0.5, hand)
            let chord = held + [attack]
            XCTAssertEqual(contacts(chord), chord, "跨度在八度以内时，另一指可以落键而原有长音继续保持")
            XCTAssertEqual(contacts(chord, pedal: true), [attack], "踏板延长的声音不要求手指继续按住")
            let ninth = note(62, 1, 0.5, hand)
            XCTAssertEqual(contacts(held + [ninth]), [ninth], "超过八度时整组松开")
            XCTAssertEqual(contacts([note(48, 0, 1.05, hand), attack]), [attack], "忽略连奏的短暂重叠")
            let other = note(57, 1, 0.5, hand == .left ? .right : .left)
            XCTAssertEqual(Set(contacts(chord + [other])), [attack, other], "双手交错时不强行保持跨拍八度")
        }
    }

    func test慢速分解和弦与同键重击() {
        let notes = [
            note(53, 0, 2, .left), note(57, 0.5, 1.5, .left),
            note(60, 1, 1, .left), note(65, 1.5, 0.5, .left),
        ]
        XCTAssertEqual(contacts(notes, pedal: true), notes, "同向分解和弦依次落键并一同松开")
        let old = note(60, 0, 2, .right, velocity: 0.9)
        let fresh = note(60, 1, 0.5, .right)
        XCTAssertEqual(contacts([fresh, old], pedal: true).map(\.id), [fresh.id], "同键重击只保留本次触键")
    }

    func test空闲手接续短重复音() {
        let bass = note(43, 0, 2, .left)
        let first = note(58, 0, 0.5, .right)
        let repeatNote = note(58, 0.5, 0.5, .left)
        let last = PlannedHandPose(
            beat: 0, notes: [PlannedContact(note: first, hand: .right, release: 0.5)],
            x: 0, spread: 1, blackShift: 0, travel: 0
        )
        var assigned: [String: Hand] = [:]
        let notes = [bass, first, repeatNote]
        HandReach.keepShortRepeat(
            beat: 0.5, notes: notes, first: 2, cursor: 3, active: [bass, repeatNote],
            last: last, rescuedHandById: &assigned
        )
        XCTAssertEqual(assigned, [repeatNote.id: .right], "右手接回重复音以便左手保持低音")
        assigned.removeAll()
        HandReach.keepShortRepeat(
            beat: 0.5, notes: notes, first: 2, cursor: 3, active: [bass, repeatNote, note(75, 0, 2, .right)],
            last: last, rescuedHandById: &assigned
        )
        XCTAssertTrue(assigned.isEmpty, "另一只手仍在按键时不接手")
    }
}
