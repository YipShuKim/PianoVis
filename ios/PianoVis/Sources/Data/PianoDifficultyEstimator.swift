import Foundation

/// Keep the hand grouping, units and weights in sync with pianoDifficulty.ts.
enum PianoDifficultyEstimator {
    private static let together = 0.04 + 1e-8

    private struct Attack {
        let beat: Double
        var ends: [Int: Double] = [:]
    }

    private static func groupHand(_ notes: [NoteEvent], _ hand: Hand) -> [Attack] {
        var groups: [Attack] = []
        for note in notes.filter({ $0.hand == hand }).sorted(by: { $0.startBeat < $1.startBeat }) {
            if groups.isEmpty || note.startBeat - groups[groups.count - 1].beat > together {
                groups.append(Attack(beat: note.startBeat))
            }
            groups[groups.count - 1].ends[note.midi] = note.startBeat + note.durationBeats
        }
        return groups
    }

    private static func accidentalRate(_ notes: [NoteEvent], _ key: KeySignature?) -> Double {
        var histogram = [Int](repeating: 0, count: 12)
        for n in notes { histogram[n.midi % 12] += 1 }
        func covered(_ root: Int) -> Int {
            [0, 2, 4, 5, 7, 9, 11].reduce(0) { $0 + histogram[(root + $1) % 12] }
        }
        let inside = key.map { covered(($0.sharps * 7 + 84) % 12) } ?? (0..<12).map(covered).max()!
        return Double(notes.count - inside) / Double(max(1, notes.count))
    }

    static func estimate(notes: [NoteEvent], totalBeats: Double, bpm: Double, keySignature: KeySignature? = nil) -> Int {
        let seconds = 60 / (bpm > 0 && bpm.isFinite ? bpm : 120)
        let duration = max(1, totalBeats.isFinite ? totalBeats * seconds : 0)
        let left = groupHand(notes, .left)
        let right = groupHand(notes, .right)
        let attacks = Double(left.count + right.count)
        var paired = 0.0, l = 0, r = 0
        while l < left.count && r < right.count {
            let diff = left[l].beat - right[r].beat
            if abs(diff) <= together {
                paired += 1
                l += 1
                r += 1
            } else if diff < 0 {
                l += 1
            } else {
                r += 1
            }
        }

        var events: [(time: Double, weight: Double)] = []
        var repeats = 0.0, held = 0.0, quick7 = 0.0, quick12 = 0.0, shiftSpeed = 0.0
        var leaps = 0.0, chordLeaps = 0.0, fast = 0.0, rapid = 0.0, repeatedFast = 0.0
        var longestRun = 0.0, movingOctaves = 0.0, octaveSeconds = 0.0
        var doubles = 0.0, chords = 0.0, movingChords = 0.0, wide = 0.0, shapes = 0.0
        for groups in [left, right] {
            var positions = Set<[Int]>()
            var active: [Int: Double] = [:]
            var last: [Int] = []
            var center = 0.0, previousTime = -Double.infinity
            var run = 0.0, octaveStart = 0.0, lastOctave = -Double.infinity
            for g in groups {
                let time = g.beat * seconds
                let dt = time - previousTime
                let keys = g.ends.keys.sorted()
                positions.insert(keys)
                let repeated = keys == last
                if repeated { repeats += 1 }
                let span = keys[keys.count - 1] - keys[0]
                let newCenter = Double(keys[0]) + Double(span) / 2
                let gap = abs(newCenter - center)
                if gap >= 7 && dt <= 0.8 + 1e-8 {
                    if gap >= 15 { leaps += 1 }
                    if gap >= 12 && (keys.count > 1 || last.count > 1) { chordLeaps += 1 }
                    shiftSpeed += min(120, gap / dt)
                    if dt <= 0.36 + 1e-8 {
                        quick7 += 1
                        if gap >= 12 { quick12 += 1 }
                    }
                }
                if dt <= 0.18 + 1e-8 && repeated { repeatedFast += 1 }
                if dt <= 0.25 + 1e-8 && !repeated { fast += 1 }
                if dt <= 0.18 + 1e-8 && !repeated { rapid += 1 }
                active = active.filter { ($0.value - g.beat) * seconds > 0.08 + 1e-8 && g.ends[$0.key] == nil }
                if !active.isEmpty { held += 1 }
                for (midi, end) in g.ends { active[midi] = end }

                if keys.count > 1 {
                    chords += 1
                    if !last.isEmpty && !repeated && span < 12 && keys.count == 2 { doubles += 1 }
                    if !last.isEmpty && !repeated && keys.count >= 3 { movingChords += Double(keys.count - 2) }
                }
                if span >= 12 {
                    if !last.isEmpty && gap > 0 { movingOctaves += 1 }
                    if time - lastOctave > 1.2 + 1e-8 { octaveStart = time }
                    octaveSeconds = max(octaveSeconds, time - octaveStart)
                    lastOctave = time
                }
                if span > 12 { wide += 1 }
                run = keys.count > 1 ? 0 : (dt <= 0.18 + 1e-8 && !repeated ? run + 1 : 1)
                longestRun = max(longestRun, run)
                events.append((time, repeated ? 0.25 : 1))
                previousTime = time
                last = keys
                center = newCenter
            }
            shapes += Double(positions.count)
        }

        events.sort { $0.time < $1.time }
        var peak = 0.0, sum = 0.0, start = 0
        for event in events {
            sum += event.weight
            while event.time - events[start].time >= 4 - 1e-8 {
                sum -= events[start].weight
                start += 1
            }
            peak = max(peak, sum / 4)
        }
        let effective = (attacks - 0.75 * repeats) / duration
        let sync = paired / max(1, attacks - paired)
        let balance = 2 * Double(min(left.count, right.count)) / max(1, attacks)
        let hold = held / max(1, attacks)
        let chromatic = accidentalRate(notes, keySignature)
        func cap(_ x: Double) -> Double { min(1, max(0, x)) }
        func squared(_ x: Double) -> Double { x * x }
        let variety = cap(shapes / 150)
        let speed = 0.9 * cap(effective / 8) + 0.5 * cap(peak / 12) + 0.75 * cap((peak - 10) / 10)
            + 0.25 * cap((longestRun - 4) / 60) + (1.25 + 1.35 * variety) * squared(cap(rapid / duration / 5.5))
            + cap(repeatedFast / duration / 1.5)
        let movement = 0.35 * cap(((quick7 + quick12) / 3 + shiftSpeed / 100) / duration / 2)
            + 1.5 * cap((quick12 / duration - 0.75) / 2)
            + 2.4 * variety * squared(cap((chordLeaps + leaps) / duration / 1.3))
        let coordination = 1.7 * balance * (1 - sync) + 2.15 * (0.3 + 0.7 * variety) * squared(cap(hold / 0.25))
        let texture = 0.85 * cap(chords / duration / 3) + 1.2 * squared(cap((movingOctaves + wide) / duration))
            + 0.8 * cap(movingChords / duration / 1.5) + 0.35 * squared(cap(octaveSeconds / 40))
            + 2 * cap((doubles / duration - 1) / 4) * cap(doubles / 200)
        let reading = 0.45 * variety + 0.35 * cap(chromatic / 0.08)
        let stamina = 1.4 * cap((duration - 60) / 150) * cap(effective / 3)
        let ease = 2.2 * cap(1 - fast / duration / 0.25) * cap(1 - chromatic / 0.02)
            * cap((7.5 - peak) / 2.5) * cap((180 - duration) / 80) * cap((0.2 - hold) / 0.1) * cap(1 - octaveSeconds / 40)
        let score = 0.8 + speed + movement + coordination + texture + reading + stamina - ease
        let thresholds = [1.5, 2.7, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5, 10]
        return 1 + thresholds.filter { score >= $0 }.count
    }
}
