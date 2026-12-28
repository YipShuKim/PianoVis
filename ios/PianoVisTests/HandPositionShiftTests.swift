import XCTest
@testable import PianoVis

final class HandPositionShiftTests: XCTestCase {
    private func note(_ id: String, _ beat: Double, _ midi: Int, _ finger: Int, _ hand: Hand = .right,
                      duration: Double = 0.5, cross: Bool = false) -> NoteEvent {
        NoteEvent(id: id, midi: midi, startBeat: beat, durationBeats: duration, velocity: 0.7,
                  hand: hand, finger: finger, isCrossover: cross)
    }

    func test五指位内不误报() {
        var notes: [NoteEvent] = []
        for (i, pitch) in [60, 62, 64, 65, 67].enumerated() {
            notes.append(note("右\(i)", Double(i), pitch, i + 1))
            notes.append(note("左\(i)", Double(i), pitch - 12, 5 - i, .left))
        }
        let result = HandPositionShift.detect(notes)
        XCTAssertEqual(result.totalCount, 0, "双手在五指位内演奏时不应误报移位")
        XCTAssertTrue(result.shiftedNoteIds.isEmpty)
    }

    func test拇指穿指与同键换指() {
        let notes = [
            note("起音", 0, 60, 1), note("中指", 1, 64, 3), note("穿指", 2, 65, 1),
            note("食指", 3, 67, 2), note("换指", 4, 67, 4), note("保持", 5, 69, 5)
        ]
        let result = HandPositionShift.detect(notes.reversed())
        XCTAssertEqual(result.shiftedNoteIds, ["穿指", "换指"], "穿指和同键换指只标记到达音")
        XCTAssertEqual(result.rightCount, 2)
    }

    func test和弦移位与分手练习() {
        let notes = [
            note("左", 0, 48, 5, .left), note("右", 0, 60, 1),
            note("左跳", 1, 36, 5, .left), note("低音", 1, 72, 1), note("高音", 1.02, 76, 3)
        ]
        let result = HandPositionShift.detect(notes)
        XCTAssertEqual(result.totalCount, 2, "和弦内各音一起标记，只计一次移位")
        XCTAssertEqual(HandPositionShift.detect(notes, handMode: .left).shiftedNoteIds, ["左跳"])
        XCTAssertEqual(HandPositionShift.detect(notes, handMode: .right).shiftedNoteIds, ["低音", "高音"])
    }

    func test装饰音与连续大跳() {
        let notes = [
            note("起音", 0, 60, 1), note("装饰", 0.25, 69, 2), note("回原位", 0.5, 62, 2),
            note("移位", 1, 67, 1), note("相邻音", 1.25, 72, 1), note("大跳", 1.5, 84, 1)
        ]
        XCTAssertEqual(HandPositionShift.detect(notes).shiftedNoteIds, ["移位", "大跳"],
                       "过滤快速返回的伸指和连续小移位，保留大跳")
    }

    func test滚奏和弦与延音线() {
        let notes = [note("低", 3.6, 60, 1), note("中", 3.69, 62, 2), note("高", 3.78, 69, 5)]
        let parts = SheetSegment.layout(sortedNotes: notes, bars: [0, 4], meter: .commonTime, changes: [], key: .cMajor)
        XCTAssertEqual(parts.map(\.beat), [3.6, 3.6, 3.6, 4, 4, 4], "滚奏共用首音的横坐标，跨小节续音另列")
        XCTAssertEqual(parts.filter(\.rolled).map(\.note.startBeat), [3.6, 3.69, 3.78], "保留实际触键时刻")
        XCTAssertEqual(parts.compactMap(\.nextTie), [3, 4, 5], "各声部连接自己的续音")
        XCTAssertEqual(parts.indices.prefix(3).map { SheetSegment.tieDirection(at: $0, in: parts) },
                       [1, -1, -1], "内声部延音线朝较大的音程间隙弯曲")
    }

    func test分开滚奏与跨手标注() {
        let notes = [
            note("一", 0, 60, 1, duration: 1.5, cross: true), note("二", 0.1, 67, 5),
            note("三", 1, 48, 1, .left, cross: true), note("四", 3.95, 62, 1, cross: true), note("五", 4.05, 69, 5)
        ]
        let parts = SheetSegment.layout(sortedNotes: notes, bars: [0, 4], meter: .commonTime, changes: [], key: .cMajor)
        XCTAssertFalse(parts.contains(where: \.rolled), "结束时间相差过大或起拍跨越小节线时不应合为滚奏")
        XCTAssertEqual(parts.compactMap(\.nextCross), [2], "仅连接相邻且间隔不超过一点六拍的交替跨手音")
    }

    func test复拍子延音线() {
        let notes = [note("低音", 0, 48, 5, .left, duration: 2.5)]
        let parts = SheetSegment.layout(sortedNotes: notes, bars: [0, 3], meter: TimeSignature(numerator: 6, denominator: 8),
                                        changes: [], key: .cMajor)
        XCTAssertEqual(parts.map(\.duration), [1.5, 1], "八六拍中从小节开头持续两拍半的音按拍组拆分")
        XCTAssertEqual(parts.indices.map { SheetSegment.tieDirection(at: $0, in: parts) }, [-1, -1], "低音部单音延音线向上弯曲")
    }
}
