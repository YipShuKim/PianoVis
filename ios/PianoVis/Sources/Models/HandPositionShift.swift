/// 按左右手各自的拇指位置识别移位。每次和弦移位只计一次，圈出到达新位置的全部音符。
enum HandPositionShift {
    struct Result: Sendable {
        var shiftedNoteIds: Set<String> = []
        var leftCount = 0
        var rightCount = 0
        var totalCount: Int { leftCount + rightCount }
    }

    private struct Event {
        let notes: ArraySlice<NoteEvent>
        let beat: Double
        let thumb: Double
    }

    static func detect(_ notes: [NoteEvent], handMode: HandPracticeMode = .both) -> Result {
        var result = Result()
        if handMode != .right {
            result.leftCount = detect(notes, hand: .left, shifted: &result.shiftedNoteIds)
        }
        if handMode != .left {
            result.rightCount = detect(notes, hand: .right, shifted: &result.shiftedNoteIds)
        }
        return result
    }

    private static func detect(_ notes: [NoteEvent], hand: Hand, shifted: inout Set<String>) -> Int {
        let ordered = notes.filter {
            $0.hand == hand && $0.startBeat.isFinite && (1...5).contains($0.finger)
        }.sorted {
            $0.startBeat == $1.startBeat ? $0.midi < $1.midi : $0.startBeat < $1.startBeat
        }

        // 以白键间距为单位，从每个音的键位和指法推算拇指位置，和弦取平均值。
        let direction = hand == .right ? 1.0 : -1.0
        var events: [Event] = []
        var start = 0
        while start < ordered.count {
            let beat = ordered[start].startBeat
            var end = start
            var sum = 0.0
            while end < ordered.count && ordered[end].startBeat - beat <= 0.03 {
                let note = ordered[end]
                let position = MusicTheory.keyCenterX(note.midi) / MusicTheory.whiteKeyPitch
                sum += Double(position) - direction * Double(note.finger - 1)
                end += 1
            }
            events.append(Event(notes: ordered[start..<end], beat: beat, thumb: sum / Double(end - start)))
            start = end
        }

        guard let first = events.first else { return 0 }
        var thumb = first.thumb
        var lastShift: Int?
        var count = 0
        for index in events.indices.dropFirst() {
            let current = events[index]
            let previous = events[index - 1]
            let distance = abs(current.thumb - thumb)
            let substitution = previous.notes.count == 1 && current.notes.count == 1
                && previous.notes.first?.midi == current.notes.first?.midi
                && previous.notes.first?.finger != current.notes.first?.finger
                && distance >= 2
            guard substitution || distance >= 2.5 else { continue }

            // 短暂伸指后马上回原位时忽略装饰音，同键换指除外。
            if !substitution && current.notes.count == 1 && index + 1 < events.count {
                let next = events[index + 1]
                if next.beat - current.beat <= 0.6 && abs(next.thumb - thumb) <= 1.2 { continue }
            }
            // 不连续圈出一拍内的相邻音，跨五个白键以上的大跳仍保留。
            if let lastShift, index - lastShift < 2,
               current.beat - events[lastShift].beat < 1, distance < 5 { continue }

            for note in current.notes { shifted.insert(note.id) }
            thumb = current.thumb
            lastShift = index
            count += 1
        }
        return count
    }
}
