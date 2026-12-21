import Foundation

public struct LeadMelodyNote: Identifiable, Hashable, Sendable {
    public let id: String
    public let midi: Int
    public let startBeat: Double
    public let durationBeats: Double
    public let velocity: Double
    public let hand: Hand
    public let solfegeFixed: String
    public let solfegeMovable: String
    public let syllableFixed: String
    public let syllableMovable: String
    public let degreeNumber: Int
    public let detuneCents: Double?

    public var endBeat: Double {
        startBeat + durationBeats
    }

    public func displayLabel(system: SolfegeSystem) -> String {
        system == .movable ? solfegeMovable : solfegeFixed
    }

    public func displayLabel(mode: VocalSolfegeMode) -> String {
        mode == .movable ? solfegeMovable : solfegeFixed
    }

    public func vocalSyllable(mode: VocalSolfegeMode) -> String {
        mode == .movable ? syllableMovable : syllableFixed
    }
}

private struct HandOnsetCluster {
    let hand: Hand
    let notes: [NoteEvent]
    let minStart: Double
    let maxStart: Double
}

private struct MelodyOnset {
    let note: NoteEvent
    let right: [NoteEvent]
}

public enum LeadMelodyExtractor {
    private static let onsetWindow: Double = 0.06
    private static let releaseTolerance: Double = 0.04
    private static let rolledMaxStep: Double = 0.14
    private static let rolledMaxSpread: Double = 0.32
    private static let rolledMaxEndDiff: Double = 0.35
    private static let rolledMaxSpan: Int = 14
    private static let rolledWideMaxSpan: Int = 24
    private static let rolledMinShared: Double = 0.12
    private static let rolledTwoNoteMinShared: Double = 0.18
    private static let beatEps: Double = 1e-6

    public static func extract(from song: SongDefinition) -> [LeadMelodyNote] {
        extract(notes: song.notes, keySignature: song.meta.keySignature)
    }

    public static func extract(notes: [NoteEvent], keySignature: KeySignature) -> [LeadMelodyNote] {
        guard !notes.isEmpty else { return [] }

        let sorted = notes.sorted { lhs, rhs in
            if lhs.startBeat != rhs.startBeat {
                return lhs.startBeat < rhs.startBeat
            }
            return lhs.midi < rhs.midi
        }

        let rightNotes = sorted.filter { $0.hand == .right }
        let onsets = collectOnsets(sorted: sorted, leftSolo: rightNotes.isEmpty)
        if rightNotes.isEmpty {
            return toLeadNotes(onsets.map(\.note), keySignature: keySignature)
        }

        if let leftMelody = findLeftMelody(sorted: sorted, onsets: onsets) {
            return toLeadNotes(leftMelody, keySignature: keySignature)
        }

        let velocities = rightNotes.map(\.velocity).sorted()
        let hasContrast = rightNotes.count >= 8
            && (velocities[Int(Double(rightNotes.count) * 0.90)]
                - velocities[Int(Double(rightNotes.count) * 0.25)] >= 0.12)
        let songAccent = velocities[Int(Double(rightNotes.count) * 0.80)]

        var velocityCounts: [Int: Int] = [:]
        for vel in velocities {
            let level = Int((vel * 100.0).rounded())
            velocityCounts[level, default: 0] += 1
        }

        let weakBeat = hasContrast
            ? metricWeakBeat(counts: velocityCounts, total: rightNotes.count, onsets: onsets)
            : nil
        let register = hasContrast
            ? percentileDouble(rightNotes.map { Double($0.midi) }, fraction: 0.5)
            : 0.0

        let voices: [NoteEvent] = hasContrast
            ? selectByDynamics(
                onsets: onsets,
                register: register,
                songAccent: songAccent,
                weakBeat: weakBeat
            )
            : onsets.map(\.note)

        let voicesAfterInterludes = filterQuietInterludes(
            voices: voices,
            hasContrast: hasContrast,
            distinctVelocityLevels: velocityCounts.count,
            songAccent: songAccent,
            register: register,
            weakBeat: weakBeat
        )

        var sounding: [NoteEvent] = []
        sounding.reserveCapacity(voicesAfterInterludes.count)
        var activeRight: NoteEvent? = nil
        var heldRight: NoteEvent? = nil

        for note in voicesAfterInterludes {
            if note.hand == .left {
                if masksLeft(held: heldRight, note: note) {
                    continue
                }
            } else {
                if let active = activeRight {
                    let activeEnd = active.endBeat
                    let noteEnd = note.endBeat
                    if activeEnd > note.startBeat + releaseTolerance && note.midi < active.midi - 2 {
                        let shortInner = note.durationBeats <= 0.6 && note.velocity <= active.velocity + 0.06
                        let enclosedSoftInner = note.midi <= active.midi - 4
                            && note.velocity <= active.velocity - 0.10
                            && noteEnd <= activeEnd + 0.12
                        let enclosedBass = note.midi <= active.midi - 12
                            && note.durationBeats <= 1.0
                            && note.velocity <= active.velocity
                            && noteEnd <= activeEnd + releaseTolerance
                        if shortInner || enclosedSoftInner || enclosedBass {
                            continue
                        }
                    }
                }
                activeRight = note
                if let currentHeld = heldRight {
                    if note.endBeat > currentHeld.endBeat {
                        heldRight = note
                    }
                } else {
                    heldRight = note
                }
            }
            sounding.append(note)
        }

        let sustained = removeBassFills(sounding)

        var candidates: [NoteEvent] = []
        candidates.reserveCapacity(sustained.count)
        for idx in 0..<sustained.count {
            let cur = sustained[idx]
            if idx > 0 && idx + 1 < sustained.count {
                let prev = sustained[idx - 1]
                let next = sustained[idx + 1]
                if cur.durationBeats <= 0.5
                    && cur.startBeat - prev.startBeat <= 0.6
                    && next.startBeat - cur.startBeat <= 0.6
                    && prev.midi - cur.midi >= 7
                    && next.midi - cur.midi >= 7
                    && abs(prev.midi - next.midi) <= 5
                    && cur.velocity <= min(prev.velocity, next.velocity) - 0.06 {
                    continue
                }
            }
            candidates.append(cur)
        }

        var filtered: [NoteEvent] = []
        filtered.reserveCapacity(candidates.count)
        for idx in 0..<candidates.count {
            let cur = candidates[idx]
            let prev = idx > 0 ? candidates[idx - 1] : nil
            let next = idx + 1 < candidates.count ? candidates[idx + 1] : nil

            var isTurn = false
            if let prev, let next {
                isTurn = next.durationBeats >= 0.25
                    && prev.hand == cur.hand
                    && next.hand == cur.hand
                    && cur.startBeat - prev.startBeat <= 0.3
                    && prev.durationBeats < 0.14
                    && prev.midi == next.midi
                    && prev.midi > cur.midi
                    && prev.midi - cur.midi <= 2
                    && cur.velocity >= max(prev.velocity, next.velocity) - 0.05
            }

            if let next,
               !isTurn,
               cur.durationBeats < 0.14,
               next.startBeat - cur.startBeat < 0.16,
               (next.midi > cur.midi || next.velocity > cur.velocity + 0.05) {
                continue
            }
            filtered.append(cur)
        }

        let entryBeat = rightNotes[0].startBeat - onsetWindow
        if let entryIdx = sorted.firstIndex(where: { $0.startBeat >= entryBeat }), entryIdx > 0 {
            let intro = Array(sorted[0..<entryIdx])
            if isMelodicLine(intro) {
                let combined = intro + filtered.filter { $0.startBeat >= entryBeat }
                return toLeadNotes(combined, keySignature: keySignature)
            }
        }

        return toLeadNotes(filtered, keySignature: keySignature)
    }

    // MARK: - Rolled Onset Grouping

    private static func groupSameHandRolledOnsets(_ sortedHandNotes: [NoteEvent]) -> [HandOnsetCluster] {
        guard !sortedHandNotes.isEmpty else { return [] }

        var buckets: [[NoteEvent]] = []
        var idx = 0
        while idx < sortedHandNotes.count {
            let start = sortedHandNotes[idx].startBeat
            var bucket: [NoteEvent] = []
            while idx < sortedHandNotes.count
                && sortedHandNotes[idx].startBeat - start <= onsetWindow + beatEps {
                bucket.append(sortedHandNotes[idx])
                idx += 1
            }
            buckets.append(bucket)
        }

        var clusters: [HandOnsetCluster] = []
        var bucketIdx = 0
        while bucketIdx < buckets.count {
            let first = buckets[bucketIdx]
            var notes = first
            let minStart = first[0].startBeat
            var maxStart = first[first.count - 1].startBeat
            var minMidi = Int.max
            var maxMidi = Int.min
            var minEnd = Double.infinity
            var maxEnd = -Double.infinity

            for note in first {
                minMidi = min(minMidi, note.midi)
                maxMidi = max(maxMidi, note.midi)
                minEnd = min(minEnd, note.endBeat)
                maxEnd = max(maxEnd, note.endBeat)
            }

            var nextIdx = bucketIdx + 1
            var usedInnerVoice = false
            while nextIdx < buckets.count {
                let candidateBucket = buckets[nextIdx]
                let bMinStart = candidateBucket[0].startBeat
                let bMaxStart = candidateBucket[candidateBucket.count - 1].startBeat
                let step = bMinStart - maxStart
                let spread = bMaxStart - minStart
                if step > rolledMaxStep + beatEps || spread > rolledMaxSpread + beatEps {
                    break
                }

                let hasRepeatedPitch = candidateBucket.contains { bn in
                    notes.contains { $0.midi == bn.midi }
                }
                if hasRepeatedPitch { break }

                var bMinMidi = Int.max
                var bMaxMidi = Int.min
                var bMinEnd = Double.infinity
                var bMaxEnd = -Double.infinity
                for note in candidateBucket {
                    bMinMidi = min(bMinMidi, note.midi)
                    bMaxMidi = max(bMaxMidi, note.midi)
                    bMinEnd = min(bMinEnd, note.endBeat)
                    bMaxEnd = max(bMaxEnd, note.endBeat)
                }

                let nextMinMidi = min(minMidi, bMinMidi)
                let nextMaxMidi = max(maxMidi, bMaxMidi)
                let nextSpan = nextMaxMidi - nextMinMidi
                let nextMinEnd = min(minEnd, bMinEnd)
                let nextMaxEnd = max(maxEnd, bMaxEnd)
                let nextCount = notes.count + candidateBucket.count
                let shared = nextMinEnd - bMaxStart
                let endDiff = nextMaxEnd - nextMinEnd

                let wholeSpanOk = nextSpan <= rolledMaxSpan
                    || (nextCount >= 3
                        && nextSpan <= rolledWideMaxSpan
                        && endDiff <= 0.12 + beatEps
                        && shared >= 0.20 - beatEps)

                let wholeOk = !usedInnerVoice
                    && wholeSpanOk
                    && shared >= rolledMinShared - beatEps
                    && endDiff <= rolledMaxEndDiff + beatEps
                    && endDiff <= shared * 0.65 + beatEps

                var innerOk = false
                if !wholeOk && notes.count >= 2 && bMaxMidi < maxMidi {
                    let lowerAnchor = notes.filter {
                        $0.midi < maxMidi && abs($0.endBeat - bMaxEnd) <= 0.15 + beatEps
                    }
                    if !lowerAnchor.isEmpty {
                        var lMinMidi = bMinMidi
                        var lMaxMidi = bMaxMidi
                        var lMinEnd = bMinEnd
                        var lMaxEnd = bMaxEnd
                        for anchor in lowerAnchor {
                            lMinMidi = min(lMinMidi, anchor.midi)
                            lMaxMidi = max(lMaxMidi, anchor.midi)
                            lMinEnd = min(lMinEnd, anchor.endBeat)
                            lMaxEnd = max(lMaxEnd, anchor.endBeat)
                        }
                        let lShared = lMinEnd - bMaxStart
                        let lEndDiff = lMaxEnd - lMinEnd
                        if lMaxMidi - lMinMidi <= rolledMaxSpan
                            && lShared >= rolledTwoNoteMinShared - beatEps
                            && lEndDiff <= 0.15 + beatEps
                            && lEndDiff <= lShared * 0.65 + beatEps {
                            innerOk = true
                            usedInnerVoice = true
                        }
                    }
                }

                if !wholeOk && !innerOk { break }

                notes.append(contentsOf: candidateBucket)
                maxStart = bMaxStart
                minMidi = nextMinMidi
                maxMidi = nextMaxMidi
                minEnd = nextMinEnd
                maxEnd = nextMaxEnd
                nextIdx += 1
            }

            let hand = first[0].hand
            if nextIdx > bucketIdx + 1 && notes.count == 2 {
                let spread = maxStart - minStart
                let shared = minEnd - maxStart
                let span = maxMidi - minMidi
                if shared < rolledTwoNoteMinShared - beatEps
                    || shared < 1.5 * spread - beatEps
                    || (hand == .right && span < 3) {
                    clusters.append(
                        HandOnsetCluster(
                            hand: hand,
                            notes: first,
                            minStart: first[0].startBeat,
                            maxStart: first[first.count - 1].startBeat
                        )
                    )
                    bucketIdx += 1
                    continue
                }
            }

            clusters.append(
                HandOnsetCluster(hand: hand, notes: notes, minStart: minStart, maxStart: maxStart)
            )
            bucketIdx = nextIdx
        }

        return clusters
    }

    private static func collectOnsets(sorted: [NoteEvent], leftSolo: Bool) -> [MelodyOnset] {
        var rightNotes: [NoteEvent] = []
        var leftNotes: [NoteEvent] = []
        for note in sorted {
            if note.hand == .right {
                rightNotes.append(note)
            } else {
                leftNotes.append(note)
            }
        }

        let rightClusters = groupSameHandRolledOnsets(rightNotes)
        let leftClusters = groupSameHandRolledOnsets(leftNotes)
        var onsets: [MelodyOnset] = []
        onsets.reserveCapacity(rightClusters.count + leftClusters.count)

        for rc in rightClusters {
            let group = rc.notes
            guard let top = group.max(by: { lhs, rhs in
                if lhs.midi != rhs.midi { return lhs.midi < rhs.midi }
                return lhs.velocity < rhs.velocity
            }) else { continue }

            if group.count >= 3 && top.midi < 55 { continue }

            let loudest = group.max(by: { lhs, rhs in
                if lhs.velocity != rhs.velocity { return lhs.velocity < rhs.velocity }
                return lhs.midi < rhs.midi
            }) ?? top

            let chosen = (loudest.midi >= 55 && loudest.velocity >= top.velocity + 0.12) ? loudest : top
            onsets.append(MelodyOnset(note: chosen, right: group))
        }

        var rightIdx = 0
        for lc in leftClusters {
            let leftGroup = lc.notes
            if leftSolo {
                if let topLeft = leftGroup.max(by: { lhs, rhs in
                    if lhs.midi != rhs.midi { return lhs.midi < rhs.midi }
                    return lhs.velocity < rhs.velocity
                }) {
                    onsets.append(MelodyOnset(note: topLeft, right: []))
                }
                continue
            }

            guard leftGroup.count == 1 else { continue }
            let leftNote = leftGroup[0]
            if leftNote.midi < 48 { continue }

            while rightIdx < rightClusters.count
                && rightClusters[rightIdx].maxStart < leftNote.startBeat - onsetWindow - beatEps {
                rightIdx += 1
            }
            if rightIdx < rightClusters.count
                && rightClusters[rightIdx].minStart <= leftNote.startBeat + onsetWindow + beatEps {
                continue
            }
            onsets.append(MelodyOnset(note: leftNote, right: []))
        }

        onsets.sort { lhs, rhs in
            if lhs.note.startBeat != rhs.note.startBeat {
                return lhs.note.startBeat < rhs.note.startBeat
            }
            let leftRank = lhs.right.isEmpty ? 1 : 0
            let rightRank = rhs.right.isEmpty ? 1 : 0
            if leftRank != rightRank {
                return leftRank < rightRank
            }
            return lhs.note.midi < rhs.note.midi
        }
        return onsets
    }

    // MARK: - Voice & Dynamics Filtering

    private static func percentileDouble(_ values: [Double], fraction: Double) -> Double {
        guard !values.isEmpty else { return 0 }
        let sorted = values.sorted()
        let idx = min(sorted.count - 1, max(0, Int(Double(sorted.count) * fraction)))
        return sorted[idx]
    }

    private static func isMelodicLine(_ notes: [NoteEvent]) -> Bool {
        guard notes.count >= 4 else { return false }
        var steps = 0
        for idx in 1..<notes.count {
            let prev = notes[idx - 1]
            let gap = notes[idx].startBeat - prev.startBeat
            if gap <= onsetWindow || gap > prev.durationBeats + 1.0 + releaseTolerance {
                return false
            }
            let interval = abs(notes[idx].midi - prev.midi)
            if interval > 0 && interval <= 2 {
                steps += 1
            }
        }
        return steps * 3 >= notes.count - 1
    }

    private static func findLeftMelody(sorted: [NoteEvent], onsets: [MelodyOnset]) -> [NoteEvent]? {
        let upper = onsets.filter { !$0.right.isEmpty }
        guard upper.count >= 8 else { return nil }
        var repeats = 0
        for idx in 1..<upper.count {
            if upper[idx].note.midi == upper[idx - 1].note.midi {
                repeats += 1
            }
        }
        guard Double(repeats) >= Double(upper.count) * 0.6 else { return nil }

        let left = sorted.filter { $0.hand == .left }
        guard left.count * 2 >= upper.count, isMelodicLine(left) else { return nil }
        guard let firstLeft = left.first,
              let lastLeft = left.last,
              let firstUpper = upper.first,
              let lastUpper = upper.last else { return nil }

        if firstLeft.startBeat > firstUpper.note.startBeat + 1.0
            || lastLeft.endBeat < lastUpper.note.startBeat - 1.0 {
            return nil
        }

        let leftVel = percentileDouble(left.map(\.velocity), fraction: 0.75)
        let upperVel = percentileDouble(upper.map { $0.note.velocity }, fraction: 0.75)
        return leftVel >= upperVel + 0.05 ? left : nil
    }

    private static func masksLeft(held: NoteEvent?, note: NoteEvent) -> Bool {
        guard let held else { return false }
        if held.endBeat <= note.startBeat + releaseTolerance { return false }
        return note.midi <= held.midi || note.velocity < held.velocity + 0.06
    }

    private static func metricWeakBeat(
        counts: [Int: Int],
        total: Int,
        onsets: [MelodyOnset]
    ) -> Double? {
        let topLevels = counts.sorted { $0.value > $1.value }.prefix(3)
        var covered = 0
        var low = Int.max
        var high = Int.min

        for (level, count) in topLevels {
            covered += count
            low = min(low, level)
            high = max(high, level)
            guard let weakCount = counts[low], let strongCount = counts[high] else { continue }
            let frequent = Double(weakCount) >= Double(total) * 0.1 && Double(strongCount) >= Double(total) * 0.1
            let metricRange = high - low >= 14 && Double(low) >= Double(high) * 0.75
            if Double(covered) < Double(total) * 0.85 || !frequent || !metricRange {
                continue
            }

            var inner = 0
            for onset in onsets {
                if onset.note.velocity < Double(low) / 100.0 + 0.12 { continue }
                for note in onset.right where Int((note.velocity * 100.0).rounded()) == low {
                    inner += 1
                }
            }
            if inner * 2 < weakCount {
                return Double(low) / 100.0
            }
        }
        return nil
    }

    private static func selectByDynamics(
        onsets: [MelodyOnset],
        register: Double,
        songAccent: Double,
        weakBeat: Double?
    ) -> [NoteEvent] {
        var selected: [NoteEvent] = []
        selected.reserveCapacity(onsets.count)
        var startIdx = 0
        var endIdx = 0
        var held: NoteEvent? = nil

        for idx in 0..<onsets.count {
            let onset = onsets[idx]
            let note = onset.note
            let beat = note.startBeat

            if !onset.right.isEmpty {
                if let currentHeld = held {
                    if note.endBeat > currentHeld.endBeat { held = note }
                } else {
                    held = note
                }
            } else if masksLeft(held: held, note: note) {
                continue
            }

            while startIdx < onsets.count && onsets[startIdx].note.startBeat < beat - 4.0 {
                startIdx += 1
            }
            while endIdx < onsets.count && onsets[endIdx].note.startBeat <= beat + 4.0 {
                endIdx += 1
            }

            let nearby = onsets[startIdx..<endIdx].map(\.note)
            let phrase = nearby.filter { $0.hand == .right }

            if phrase.count < 3 {
                let bassPulse = onset.right.isEmpty
                    && Double(note.midi) <= register - 12.0
                    && note.velocity <= songAccent - 0.06
                    && note.durationBeats <= 1.0
                    && nearby.contains { other in
                        other.id != note.id
                            && other.hand == .left
                            && other.midi == note.midi
                            && abs(other.startBeat - beat) <= 0.75
                    }
                if !bassPulse {
                    selected.append(note)
                }
                continue
            }

            let accent = percentileDouble(phrase.map(\.velocity), fraction: 0.75)
            let prominent = phrase.filter { $0.velocity >= accent - 0.06 }
            let center = percentileDouble(prominent.map { Double($0.midi) }, fraction: 0.5)
            let deficit = accent - note.velocity
            let drop = center - Double(note.midi)

            if onset.right.isEmpty {
                if idx > 0 {
                    let prev = onsets[idx - 1].note
                    if prev.hand == .right && prev.midi < note.midi && beat - prev.startBeat <= 0.5 {
                        selected.append(note)
                        continue
                    }
                }
                let next = idx + 1 < onsets.count ? onsets[idx + 1].note : nil
                let gap = (next?.hand == .right) ? (next!.startBeat - beat) : Double.infinity
                if min(note.durationBeats, gap) <= 1.0 && drop >= 10.0 && deficit >= 0.06 {
                    continue
                }
            }

            let softPad: Bool
            if let wb = weakBeat {
                softPad = note.velocity <= wb - 0.06 || (drop >= 5.0 && note.velocity < wb - 0.01)
            } else {
                softPad = true
            }

            if onset.right.count > 1 && note.durationBeats >= 0.75 && deficit >= 0.14 && softPad {
                if let continuation = onset.right.first(where: { candidate in
                    candidate.durationBeats < 0.75
                        && prominent.contains { $0.midi == candidate.midi && $0.startBeat < beat && beat - $0.startBeat <= 0.6 }
                        && prominent.contains { $0.midi == candidate.midi && $0.startBeat > beat && $0.startBeat - beat <= 0.6 }
                }) {
                    selected.append(continuation)
                }
                continue
            }

            let minDeficit = drop >= 12.0 ? 0.05 : 0.12
            if note.durationBeats <= 0.6 && drop >= 7.0 && deficit >= minDeficit {
                let higher = prominent.filter {
                    $0.midi >= note.midi + 7 && abs($0.startBeat - beat) <= 2.0
                }
                if higher.contains(where: { $0.startBeat < beat })
                    && higher.contains(where: { $0.startBeat > beat }) {
                    continue
                }
                let atEdge = idx == 0 || idx == onsets.count - 1
                if atEdge && drop >= 12.0 && deficit >= 0.12 && higher.count >= 3 {
                    continue
                }
            }

            selected.append(note)
        }

        return selected
    }

    private static func filterQuietInterludes(
        voices: [NoteEvent],
        hasContrast: Bool,
        distinctVelocityLevels: Int,
        songAccent: Double,
        register: Double,
        weakBeat: Double?
    ) -> [NoteEvent] {
        guard hasContrast && distinctVelocityLevels >= 5 else {
            return voices
        }

        let softThreshold = songAccent - 0.14
        var output: [NoteEvent] = []
        output.reserveCapacity(voices.count)

        var idx = 0
        while idx < voices.count {
            let cur = voices[idx]
            if cur.hand != .right || cur.velocity > softThreshold {
                output.append(cur)
                idx += 1
                continue
            }

            var endIdx = idx
            var maxRunVel = cur.velocity
            var maxRunMidi = Int.min
            while endIdx < voices.count
                && voices[endIdx].hand == .right
                && voices[endIdx].velocity <= softThreshold {
                maxRunVel = max(maxRunVel, voices[endIdx].velocity)
                maxRunMidi = max(maxRunMidi, voices[endIdx].midi)
                endIdx += 1
            }

            let runLen = endIdx - idx
            let runSpan = voices[endIdx - 1].endBeat - voices[idx].startBeat

            var prevRh: NoteEvent? = nil
            if idx > 0 {
                for backIdx in stride(from: idx - 1, through: 0, by: -1) {
                    if voices[backIdx].hand == .right {
                        prevRh = voices[backIdx]
                        break
                    }
                }
            }
            var nextRh: NoteEvent? = nil
            if endIdx < voices.count {
                for fwdIdx in endIdx..<voices.count {
                    if voices[fwdIdx].hand == .right {
                        nextRh = voices[fwdIdx]
                        break
                    }
                }
            }

            var isInterlude = false
            var surroundingMaxMidi = Int.min
            if let prevRh, let nextRh {
                let surroundingVel = min(prevRh.velocity, nextRh.velocity)
                surroundingMaxMidi = max(prevRh.midi, nextRh.midi)
                let totalGap = nextRh.startBeat - prevRh.startBeat
                let sandwiched = runLen >= 2
                    && runLen <= 8
                    && runSpan >= 1.5
                    && totalGap <= 6.5
                    && maxRunMidi <= surroundingMaxMidi
                    && maxRunVel <= surroundingVel - 0.14

                if sandwiched {
                    let direction = nextRh.midi - prevRh.midi
                    var connects = abs(direction) >= 3
                    if connects {
                        let line = [prevRh] + Array(voices[idx..<endIdx]) + [nextRh]
                        for stepIdx in 1..<line.count {
                            let step = line[stepIdx].midi - line[stepIdx - 1].midi
                            if abs(step) > 2
                                || step * direction < 0
                                || line[stepIdx].startBeat - line[stepIdx - 1].endBeat > 0.5 {
                                connects = false
                                break
                            }
                        }
                    }
                    isInterlude = !connects
                }
            }

            for runIdx in idx..<endIdx {
                let note = voices[runIdx]
                if isInterlude {
                    guard let wb = weakBeat else { continue }
                    let lowInPhrase = Double(note.midi) <= register || note.midi <= surroundingMaxMidi - 5
                    if lowInPhrase && note.velocity <= wb - 0.03 {
                        continue
                    }
                    if runIdx > 0 && runIdx + 1 < voices.count {
                        let isolatedBass = note.durationBeats <= 1.0
                            && Double(note.midi) <= register - 7.0
                            && min(voices[runIdx - 1].midi, voices[runIdx + 1].midi) - note.midi >= 12
                        if isolatedBass { continue }
                    }
                }
                output.append(note)
            }
            idx = endIdx
        }

        return output
    }

    private static func removeBassFills(_ notes: [NoteEvent]) -> [NoteEvent] {
        var result: [NoteEvent] = []
        result.reserveCapacity(notes.count)
        var idx = 0
        while idx < notes.count {
            if notes[idx].hand == .right {
                result.append(notes[idx])
                idx += 1
                continue
            }
            let first = idx
            while idx < notes.count && notes[idx].hand == .left {
                idx += 1
            }
            if first > 0 && idx < notes.count {
                let before = notes[first - 1]
                let after = notes[idx]
                let rest = after.startBeat - before.endBeat
                let ceiling = min(before.midi, after.midi) - 12
                let accent = min(before.velocity, after.velocity)
                if rest >= 0.5 - releaseTolerance
                    && rest <= 2.0 + releaseTolerance
                    && idx - first <= 4 {
                    let isBassFill = notes[first..<idx].allSatisfy { item in
                        let shortEnough = item.durationBeats <= 1.0
                            || (item.midi <= ceiling - 7 && after.startBeat - item.startBeat <= 1.0)
                        return shortEnough && item.midi <= ceiling && item.velocity <= accent + 0.06
                    }
                    if isBassFill { continue }
                }
            }
            result.append(contentsOf: notes[first..<idx])
        }
        return result
    }

    private static func toLeadNotes(_ filtered: [NoteEvent], keySignature: KeySignature) -> [LeadMelodyNote] {
        var result: [LeadMelodyNote] = []
        result.reserveCapacity(filtered.count)

        for idx in 0..<filtered.count {
            let cur = filtered[idx]
            let next = idx + 1 < filtered.count ? filtered[idx + 1] : nil
            let rawDuration = max(0.05, cur.durationBeats)
            let clampedDuration: Double
            if let next {
                clampedDuration = max(0.05, min(rawDuration, next.startBeat - cur.startBeat))
            } else {
                clampedDuration = rawDuration
            }

            let fixed = MusicTheory.solfegeDetails(midi: cur.midi, keySignature: keySignature, system: .fixed)
            let movable = MusicTheory.solfegeDetails(midi: cur.midi, keySignature: keySignature, system: .movable)

            result.append(
                LeadMelodyNote(
                    id: cur.id,
                    midi: cur.midi,
                    startBeat: cur.startBeat,
                    durationBeats: clampedDuration,
                    velocity: cur.velocity,
                    hand: cur.hand,
                    solfegeFixed: fixed.label,
                    solfegeMovable: movable.label,
                    syllableFixed: fixed.syllable,
                    syllableMovable: movable.syllable,
                    degreeNumber: movable.degreeNumber,
                    detuneCents: cur.detuneCents
                )
            )
        }

        return result
    }
}
