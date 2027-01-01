import Foundation

/// Hand ownership of a recognized chord symbol group.
public enum ChordGroupHand: String, Hashable, Sendable {
    case left
    case right
    case both
}

/// A recognized chord capsule anchored to one onset cluster (matches `src/utils/chordSymbol.ts`).
public struct ChordSymbolGroup: Sendable {
    public let hand: ChordGroupHand
    public let startBeat: Double
    public let anchorId: String
    public let memberIds: Set<String>
    public let symbol: String
    public let centerX: Float
    public let width: Float
}

/// Precomputed chord-symbol lookup tables for a song's waterfall capsules and hand badges.
public struct ChordSymbolLookup: Sendable {
    /// Per-hand chord groups named with two-hand + sustain pedal true bass context.
    public let byNoteId: [String: ChordSymbolGroup]
    /// Single-hand chord groups without cross-hand bass overrides (for single-hand practice).
    public let singleHandByNoteId: [String: ChordSymbolGroup]
    /// Combined two-hand / pedaled harmony groups.
    public let combined: [ChordSymbolGroup]

    public static let empty = ChordSymbolLookup(
        byNoteId: [:],
        singleHandByNoteId: [:],
        combined: []
    )
}

/// Pure-Swift 1:1 port of `src/utils/chordSymbol.ts` for waterfall chord capsules.
public enum ChordSymbolDetector {
    /// 只转换根音、斜杠低音和变化音级的升降号，识别结果保留 ASCII。
    static func formatDisplay(_ symbol: String) -> String {
        var result = ""
        var afterPitch = false
        for i in symbol.indices {
            let c = symbol[i]
            let next = symbol.index(after: i)
            if (c == "#" || c == "b") && (afterPitch || (next < symbol.endIndex && symbol[next].isNumber)) {
                result.append(c == "#" ? "♯" : "♭")
            } else {
                result.append(c)
            }
            afterPitch = ("A"..."G").contains(c) && (i == symbol.startIndex || symbol[symbol.index(before: i)] == "/")
        }
        return result
    }

    private struct ChordTemplate {
        let suffix: String
        let intervals: [Int]
    }

    private struct Candidate {
        let root: Int
        let suffix: String
    }

    private struct RolledCluster {
        let hand: Hand
        let minStart: Double
        let notes: [NoteEvent]
    }

    private struct TrackedSoundingNote {
        let note: NoteEvent
        let physicalEnd: Double
        let pedalEnd: Double
        let pedalEligible: Bool
    }

    private static let sharpPitchNames: [String] = [
        "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"
    ]

    private static let flatPitchNames: [String] = [
        "C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"
    ]

    private static let chordTemplates: [ChordTemplate] = [
        ChordTemplate(suffix: "", intervals: [0, 4, 7]),
        ChordTemplate(suffix: "m", intervals: [0, 3, 7]),
        ChordTemplate(suffix: "dim", intervals: [0, 3, 6]),
        ChordTemplate(suffix: "aug", intervals: [0, 4, 8]),
        ChordTemplate(suffix: "sus4", intervals: [0, 5, 7]),
        ChordTemplate(suffix: "sus2", intervals: [0, 2, 7]),
        ChordTemplate(suffix: "7", intervals: [0, 4, 7, 10]),
        ChordTemplate(suffix: "maj7", intervals: [0, 4, 7, 11]),
        ChordTemplate(suffix: "m7", intervals: [0, 3, 7, 10]),
        ChordTemplate(suffix: "m7b5", intervals: [0, 3, 6, 10]),
        ChordTemplate(suffix: "dim7", intervals: [0, 3, 6, 9]),
        ChordTemplate(suffix: "mMaj7", intervals: [0, 3, 7, 11]),
        ChordTemplate(suffix: "7sus4", intervals: [0, 5, 7, 10]),
        ChordTemplate(suffix: "6", intervals: [0, 4, 7, 9]),
        ChordTemplate(suffix: "m6", intervals: [0, 3, 7, 9]),
        ChordTemplate(suffix: "add9", intervals: [0, 2, 4, 7]),
        ChordTemplate(suffix: "madd9", intervals: [0, 2, 3, 7]),
        ChordTemplate(suffix: "9", intervals: [0, 2, 4, 7, 10]),
        ChordTemplate(suffix: "maj9", intervals: [0, 2, 4, 7, 11]),
        ChordTemplate(suffix: "m9", intervals: [0, 2, 3, 7, 10]),
        // Seventh shells without fifth (non-dominant shells match in root position only)
        ChordTemplate(suffix: "7", intervals: [0, 4, 10]),
        ChordTemplate(suffix: "maj7", intervals: [0, 4, 11]),
        ChordTemplate(suffix: "m7", intervals: [0, 3, 10]),
        ChordTemplate(suffix: "mMaj7", intervals: [0, 3, 11]),
    ]

    private static let rootPositionOnlyShellMasks: Set<Int> = {
        var masks = Set<Int>()
        for template in chordTemplates.dropFirst(21) {
            for root in 0..<12 {
                var mask = 0
                for interval in template.intervals {
                    mask |= 1 << ((root + interval) % 12)
                }
                masks.insert(mask)
            }
        }
        return masks
    }()

    private static let candidatesByMask: [Int: [Candidate]] = {
        var table: [Int: [Candidate]] = [:]
        for template in chordTemplates {
            for root in 0..<12 {
                var mask = 0
                for interval in template.intervals {
                    mask |= 1 << ((root + interval) % 12)
                }
                table[mask, default: []].append(Candidate(root: root, suffix: template.suffix))
            }
        }
        return table
    }()

    private static let transientColorSuffixes: Set<String> = [
        "sus2", "sus4", "7sus4", "add9", "madd9", "6", "m6", "aug", "dim"
    ]

    private static let beatEps: Double = 1e-6
    private static let handAnchorWindowBeats: Double = 0.06
    private static let rolledMaxStepBeats: Double = 0.14
    private static let rolledMaxSpreadBeats: Double = 0.30
    private static let rolledMaxEndDiffBeats: Double = 0.25
    private static let rolledMinOverlapBeats: Double = 0.20
    private static let shortPassingMaxBeats: Double = 0.50
    private static let sustainedColorMinBeats: Double = 0.75
    private static let offbeatTolerance: Double = 0.08
    private static let syncopatedPedalMaxLag: Double = 0.65
    private static let pedalDirectTouchTolerance: Double = 0.025

    public static func detectChordSymbol(
        midis: [Int],
        keySignature: KeySignature? = nil,
        bassMidiOverride: Int? = nil
    ) -> String? {
        let countWithOverride = midis.count + (bassMidiOverride != nil ? 1 : 0)
        guard countWithOverride >= 3 else { return nil }

        var mask = 0
        var bass = Int.max
        for midi in midis {
            mask |= 1 << toPitchClass(midi)
            if midi < bass { bass = midi }
        }
        if let override = bassMidiOverride {
            mask |= 1 << toPitchClass(override)
            if override < bass { bass = override }
        }

        guard let matches = candidatesByMask[mask], !matches.isEmpty else { return nil }
        let bassPc = toPitchClass(bass)
        let names = (keySignature?.sharps ?? 0) < 0 ? flatPitchNames : sharpPitchNames

        for match in matches where match.root == bassPc {
            return names[bassPc] + match.suffix
        }
        if rootPositionOnlyShellMasks.contains(mask) {
            return nil
        }

        let best = matches[0]
        let quality = (best.suffix == "m7" && (best.root + 10) % 12 == bassPc) ? "m" : best.suffix
        return "\(names[best.root])\(quality)/\(names[bassPc])"
    }

    public static func buildLookup(
        notes: [NoteEvent],
        keySignature: KeySignature,
        pedalEvents: [PedalEvent] = []
    ) -> ChordSymbolLookup {
        guard !notes.isEmpty else { return .empty }

        var byNoteId: [String: ChordSymbolGroup] = [:]
        var singleHandByNoteId: [String: ChordSymbolGroup] = [:]
        var combined: [ChordSymbolGroup] = []

        let windowBeats = handAnchorWindowBeats + 1e-9
        let sorted = notes.sorted { lhs, rhs in
            if lhs.startBeat != rhs.startBeat { return lhs.startBeat < rhs.startBeat }
            return lhs.midi < rhs.midi
        }
        let pedals = normalizePedals(pedalEvents)
        let pedalEndById = computePedalEnds(sortedNotes: sorted, pedals: pedals)

        var leftNotes: [NoteEvent] = []
        var rightNotes: [NoteEvent] = []
        leftNotes.reserveCapacity(sorted.count / 2)
        rightNotes.reserveCapacity(sorted.count / 2)
        for note in sorted {
            if note.hand == .left {
                leftNotes.append(note)
            } else {
                rightNotes.append(note)
            }
        }

        var clusters = groupSameHandRolledOnsets(leftNotes, hand: .left)
        clusters.append(contentsOf: groupSameHandRolledOnsets(rightNotes, hand: .right))
        clusters.sort { lhs, rhs in
            if lhs.minStart != rhs.minStart { return lhs.minStart < rhs.minStart }
            return (lhs.hand == .left ? 0 : 1) < (rhs.hand == .left ? 0 : 1)
        }
        let onsets = clusters.map { $0.notes }

        var tracked: [TrackedSoundingNote] = []
        var lastHarmonizedBassPc = -1
        var lastHarmonizedBassMidi = Int.max

        var idx = 0
        while idx < onsets.count {
            let first = onsets[idx]
            guard let anchor = first.first, let firstLast = first.last else {
                idx += 1
                continue
            }
            let beat = anchor.startBeat
            let firstMaxStart = firstLast.startBeat
            let next: [NoteEvent]? = (idx + 1 < onsets.count) ? onsets[idx + 1] : nil
            let nextMaxStart = next?.last?.startBeat ?? Double.infinity
            let eitherRolled = firstMaxStart > beat + windowBeats
                || (next != nil && nextMaxStart > (next![0].startBeat + windowBeats))

            let simultaneous: Bool
            if let nextCluster = next {
                simultaneous = nextMaxStart <= beat + windowBeats
                    || (eitherRolled
                        && nextCluster[0].hand != anchor.hand
                        && nextCluster[0].startBeat <= firstMaxStart + windowBeats
                        && nextMaxStart <= beat + 0.32 + 1e-9)
            } else {
                simultaneous = false
            }

            let attacks: [[NoteEvent]]
            if simultaneous, let nextCluster = next {
                attacks = [first, nextCluster]
                idx += 2
            } else {
                attacks = [first]
                idx += 1
            }

            tracked = tracked.filter { item in
                if item.physicalEnd > beat + 1e-9 { return true }
                return item.pedalEligible && item.pedalEnd > beat + 1e-9
            }

            let freshNotes: [NoteEvent] = attacks.count == 2 ? (attacks[0] + attacks[1]) : attacks[0]
            let freshLeftNotes = freshNotes.filter { $0.hand == .left }
            if !freshLeftNotes.isEmpty {
                let freshLeftMin = minMidi(freshLeftNotes)
                var pedaledOnlyLeftMin = Int.max
                for item in tracked {
                    if item.note.hand == .left
                        && item.physicalEnd <= beat + 1e-9
                        && item.note.midi < pedaledOnlyLeftMin {
                        pedaledOnlyLeftMin = item.note.midi
                    }
                }
                if freshLeftMin < pedaledOnlyLeftMin {
                    tracked = tracked.filter { $0.physicalEnd > beat + 1e-9 }
                }
            }

            let soundingContextNotes = tracked.map { $0.note }
            let allSoundingNotes = soundingContextNotes + freshNotes
            let trueBassMidi = minMidi(allSoundingNotes)
            let trueBassPc = toPitchClass(trueBassMidi)
            let bassChanged = trueBassMidi != lastHarmonizedBassMidi
                || trueBassPc != lastHarmonizedBassPc
                || freshLeftNotes.contains { $0.midi <= trueBassMidi }

            var recognized = false
            for attack in attacks {
                guard let attackAnchor = attack.first else { continue }
                let attackHand: ChordGroupHand = attackAnchor.hand == .left ? .left : .right
                if let singleGroup = recognize(
                    notes: attack,
                    anchor: attackAnchor,
                    hand: attackHand,
                    keySignature: keySignature,
                    bassMidiOverride: nil
                ) {
                    for memberId in singleGroup.memberIds {
                        singleHandByNoteId[memberId] = singleGroup
                    }

                    let attackMinMidi = minMidi(attack)
                    var twoHandGroup: ChordSymbolGroup? = singleGroup
                    if trueBassMidi < attackMinMidi {
                        twoHandGroup = recognize(
                            notes: attack,
                            anchor: attackAnchor,
                            hand: attackHand,
                            keySignature: keySignature,
                            bassMidiOverride: trueBassMidi
                        )
                        if twoHandGroup == nil,
                           let fullSymbol = detectChordSymbol(
                               midis: allSoundingNotes.map { $0.midi },
                               keySignature: keySignature
                           ) {
                            twoHandGroup = makeGroup(
                                notes: attack,
                                anchor: attackAnchor,
                                hand: attackHand,
                                symbol: fullSymbol
                            )
                        }
                        if let candidate = twoHandGroup,
                           isTransientColorSymbol(candidate.symbol),
                           !isSubstantialColorAttack(
                               beat: beat,
                               fresh: freshNotes,
                               simultaneous: simultaneous,
                               symbol: candidate.symbol
                           ) {
                            twoHandGroup = nil
                        }
                    }

                    if let resolved = twoHandGroup {
                        for memberId in resolved.memberIds {
                            byNoteId[memberId] = resolved
                        }
                        recognized = true
                        lastHarmonizedBassMidi = trueBassMidi
                        lastHarmonizedBassPc = trueBassPc
                    }
                }
            }

            let hasContext = !soundingContextNotes.isEmpty
            if !recognized && (simultaneous || hasContext) {
                let isShortSingleRightPassing = !simultaneous
                    && freshNotes.count == 1
                    && freshNotes[0].hand == .right
                    && freshNotes[0].durationBeats <= shortPassingMaxBeats + beatEps

                let suppressStaticMelodyFlicker = isShortSingleRightPassing
                    && !bassChanged
                    && lastHarmonizedBassPc == trueBassPc

                if !suppressStaticMelodyFlicker {
                    let freshMinMidi = minMidi(freshNotes)
                    let bassOverride: Int? = trueBassMidi < freshMinMidi ? trueBassMidi : nil
                    var joint: ChordSymbolGroup?

                    if simultaneous && bassOverride == nil && freshNotes.count >= 3 {
                        if let sym = detectChordSymbol(
                            midis: freshNotes.map { $0.midi },
                            keySignature: keySignature
                        ) {
                            joint = makeGroup(notes: freshNotes, anchor: anchor, hand: .both, symbol: sym)
                        }
                    }

                    if joint == nil && hasContext {
                        let combinedNotes = allSoundingNotes
                        var sym = detectChordSymbol(
                            midis: combinedNotes.map { $0.midi },
                            keySignature: keySignature
                        )
                        var memberNotes = combinedNotes

                        if sym == nil || isTransientColorSymbol(sym!) {
                            let leftAndFresh = soundingContextNotes.filter { $0.hand == .left } + freshNotes
                            if leftAndFresh.count >= 3,
                               let cleanSym = detectChordSymbol(
                                   midis: leftAndFresh.map { $0.midi },
                                   keySignature: keySignature
                               ),
                               sym == nil || !isTransientColorSymbol(cleanSym) {
                                sym = cleanSym
                                memberNotes = leftAndFresh
                            }
                        }

                        if (sym == nil || isTransientColorSymbol(sym!)) && !freshLeftNotes.isEmpty {
                            let leftOnly = soundingContextNotes.filter { $0.hand == .left } + freshLeftNotes
                            if leftOnly.count >= 3,
                               let leftSym = detectChordSymbol(
                                   midis: leftOnly.map { $0.midi },
                                   keySignature: keySignature
                               ),
                               sym == nil || !isTransientColorSymbol(leftSym) {
                                sym = leftSym
                                memberNotes = leftOnly
                            }
                        }

                        if let finalSym = sym, let firstMember = memberNotes.first {
                            let allSameHand = memberNotes.allSatisfy { $0.hand == firstMember.hand }
                            let groupHand: ChordGroupHand = allSameHand
                                ? (firstMember.hand == .left ? .left : .right)
                                : .both
                            joint = makeGroup(
                                notes: memberNotes,
                                anchor: anchor,
                                hand: groupHand,
                                symbol: finalSym
                            )
                        }
                    }

                    if let candidate = joint,
                       isTransientColorSymbol(candidate.symbol),
                       !isSubstantialColorAttack(
                           beat: beat,
                           fresh: freshNotes,
                           simultaneous: simultaneous,
                           symbol: candidate.symbol
                       ) {
                        joint = nil
                    }

                    if let finalJoint = joint {
                        combined.append(finalJoint)
                        lastHarmonizedBassMidi = trueBassMidi
                        lastHarmonizedBassPc = trueBassPc
                    }
                }
            }

            for attack in attacks {
                let isMultiNoteRight = (attack.first?.hand == .right) && attack.count >= 2
                for note in attack {
                    let physicalEnd = note.startBeat + note.durationBeats
                    let pedalEnd = pedalEndById[note.id] ?? physicalEnd
                    let pedalEligible = note.hand == .left
                        || isMultiNoteRight
                        || note.durationBeats >= sustainedColorMinBeats - beatEps
                    tracked.append(TrackedSoundingNote(
                        note: note,
                        physicalEnd: physicalEnd,
                        pedalEnd: pedalEnd,
                        pedalEligible: pedalEligible
                    ))
                }
            }
        }

        return ChordSymbolLookup(
            byNoteId: byNoteId,
            singleHandByNoteId: singleHandByNoteId,
            combined: combined
        )
    }

    // MARK: - Private Helpers

    private static func toPitchClass(_ midi: Int) -> Int {
        ((midi % 12) + 12) % 12
    }

    private static func minMidi(_ notes: [NoteEvent]) -> Int {
        var result = Int.max
        for note in notes where note.midi < result {
            result = note.midi
        }
        return result
    }

    private static func extractChordSuffix(_ symbol: String) -> String {
        let base = symbol.split(separator: "/").first.map(String.init) ?? symbol
        var cursor = base.startIndex
        if cursor < base.endIndex {
            let ch = base[cursor]
            if ch >= "A" && ch <= "G" {
                cursor = base.index(after: cursor)
                if cursor < base.endIndex && (base[cursor] == "#" || base[cursor] == "b") {
                    cursor = base.index(after: cursor)
                }
            }
        }
        return String(base[cursor...])
    }

    private static func isTransientColorSymbol(_ symbol: String) -> Bool {
        transientColorSuffixes.contains(extractChordSuffix(symbol))
    }

    private static func isOffbeat(_ beat: Double) -> Bool {
        abs(beat - beat.rounded()) > offbeatTolerance
    }

    private static func isSubstantialColorAttack(
        beat: Double,
        fresh: [NoteEvent],
        simultaneous: Bool,
        symbol: String
    ) -> Bool {
        var maxDur = 0.0
        var minDur = Double.infinity
        for note in fresh {
            if note.durationBeats > maxDur { maxDur = note.durationBeats }
            if note.durationBeats < minDur { minDur = note.durationBeats }
        }
        let isSlash = symbol.contains("/")
        if !isSlash && fresh.count >= 3 && minDur >= 0.45 - beatEps && maxDur >= 0.50 - beatEps {
            return true
        }
        let rightFresh = fresh.filter { $0.hand == .right }
        let melodySustained: Bool
        if !rightFresh.isEmpty {
            melodySustained = rightFresh.contains { $0.durationBeats >= sustainedColorMinBeats - beatEps }
        } else {
            melodySustained = maxDur >= sustainedColorMinBeats - beatEps
        }
        if melodySustained && (!isOffbeat(beat) || fresh.count >= 3) {
            return true
        }
        if simultaneous && !isOffbeat(beat) && minDur >= sustainedColorMinBeats - beatEps {
            return true
        }
        return false
    }

    private static func normalizePedals(_ pedalEvents: [PedalEvent]) -> [PedalEvent] {
        guard !pedalEvents.isEmpty else { return [] }
        let valid = pedalEvents
            .filter { $0.startBeat.isFinite && $0.endBeat.isFinite && $0.endBeat > $0.startBeat + beatEps }
            .sorted { lhs, rhs in
                if lhs.startBeat != rhs.startBeat { return lhs.startBeat < rhs.startBeat }
                return lhs.endBeat < rhs.endBeat
            }
        guard valid.count > 1 else { return valid }
        var merged: [PedalEvent] = [valid[0]]
        for idx in 1..<valid.count {
            let prev = merged[merged.count - 1]
            let cur = valid[idx]
            if cur.startBeat <= prev.endBeat + beatEps {
                merged[merged.count - 1] = PedalEvent(
                    startBeat: prev.startBeat,
                    endBeat: max(prev.endBeat, cur.endBeat)
                )
            } else {
                merged.append(cur)
            }
        }
        return merged
    }

    private static func computePedalEnds(
        sortedNotes: [NoteEvent],
        pedals: [PedalEvent]
    ) -> [String: Double] {
        guard !pedals.isEmpty else { return [:] }
        var result: [String: Double] = [:]
        let leftNotes = sortedNotes.filter { $0.hand == .left }
        var pedalCursor = 0

        for note in sortedNotes {
            let start = note.startBeat
            let end = start + note.durationBeats
            while pedalCursor < pedals.count && pedals[pedalCursor].endBeat <= start + beatEps {
                pedalCursor += 1
            }

            var extendedEnd = end
            var directlyCaptured = false
            var pIdx = pedalCursor
            while pIdx < pedals.count {
                let p = pedals[pIdx]
                if p.startBeat > end + pedalDirectTouchTolerance { break }
                if p.endBeat > start + beatEps {
                    extendedEnd = max(extendedEnd, p.endBeat)
                    directlyCaptured = true
                }
                pIdx += 1
            }

            if !directlyCaptured && note.hand == .left && pedalCursor < pedals.count {
                let nextPedal = pedals[pedalCursor]
                let prevPedalEnd = pedalCursor > 0 ? pedals[pedalCursor - 1].endBeat : -Double.infinity
                let lag = nextPedal.startBeat - start
                if lag > 0
                    && lag <= syncopatedPedalMaxLag + beatEps
                    && prevPedalEnd <= start + 0.05 + beatEps {
                    var supersededByLowerBass = false
                    for other in leftNotes {
                        if other.startBeat <= start + beatEps { continue }
                        if other.startBeat > nextPedal.startBeat + beatEps { break }
                        if other.midi <= note.midi {
                            supersededByLowerBass = true
                            break
                        }
                    }
                    if !supersededByLowerBass {
                        extendedEnd = max(extendedEnd, nextPedal.endBeat)
                    }
                }
            }

            if extendedEnd > end + beatEps {
                result[note.id] = extendedEnd
            }
        }
        return result
    }

    private static func makeGroup(
        notes: [NoteEvent],
        anchor: NoteEvent,
        hand: ChordGroupHand,
        symbol: String
    ) -> ChordSymbolGroup {
        var loMidi = Int.max
        var hiMidi = Int.min
        for note in notes {
            if note.midi < loMidi { loMidi = note.midi }
            if note.midi > hiMidi { hiMidi = note.midi }
        }
        let loSpec = MusicTheory.keyGeometrySpec(loMidi)
        let hiSpec = MusicTheory.keyGeometrySpec(hiMidi)
        let leftEdge = loSpec.x - loSpec.width * 0.5
        let rightEdge = hiSpec.x + hiSpec.width * 0.5
        return ChordSymbolGroup(
            hand: hand,
            startBeat: anchor.startBeat,
            anchorId: anchor.id,
            memberIds: Set(notes.map { $0.id }),
            symbol: symbol,
            centerX: (leftEdge + rightEdge) * 0.5,
            width: max(0.24, rightEdge - leftEdge)
        )
    }

    private static func recognize(
        notes: [NoteEvent],
        anchor: NoteEvent,
        hand: ChordGroupHand,
        keySignature: KeySignature,
        bassMidiOverride: Int?
    ) -> ChordSymbolGroup? {
        let countWithOverride = notes.count + (bassMidiOverride != nil ? 1 : 0)
        guard countWithOverride >= 3 else { return nil }
        guard let symbol = detectChordSymbol(
            midis: notes.map { $0.midi },
            keySignature: keySignature,
            bassMidiOverride: bassMidiOverride
        ) else {
            return nil
        }
        return makeGroup(notes: notes, anchor: anchor, hand: hand, symbol: symbol)
    }

    private static func groupSameHandRolledOnsets(
        _ sortedHandNotes: [NoteEvent],
        hand: Hand
    ) -> [RolledCluster] {
        guard !sortedHandNotes.isEmpty else { return [] }

        var buckets: [[NoteEvent]] = []
        var idx = 0
        while idx < sortedHandNotes.count {
            let start = sortedHandNotes[idx].startBeat
            var bucket: [NoteEvent] = []
            while idx < sortedHandNotes.count
                && sortedHandNotes[idx].startBeat - start <= handAnchorWindowBeats + beatEps {
                bucket.append(sortedHandNotes[idx])
                idx += 1
            }
            buckets.append(bucket)
        }

        var clusters: [RolledCluster] = []
        var bIdx = 0
        while bIdx < buckets.count {
            let first = buckets[bIdx]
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

            var nextIdx = bIdx + 1
            while nextIdx < buckets.count {
                let candidate = buckets[nextIdx]
                let bMinStart = candidate[0].startBeat
                let bMaxStart = candidate[candidate.count - 1].startBeat
                let step = bMinStart - maxStart
                let spread = bMaxStart - minStart
                if step > rolledMaxStepBeats + beatEps || spread > rolledMaxSpreadBeats + beatEps {
                    break
                }

                let repeatedPitch = candidate.contains { bn in
                    notes.contains { $0.midi == bn.midi }
                }
                if repeatedPitch { break }

                var bMinMidi = Int.max
                var bMaxMidi = Int.min
                var bMinEnd = Double.infinity
                var bMaxEnd = -Double.infinity
                for note in candidate {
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
                let shared = nextMinEnd - bMaxStart
                let endDiff = nextMaxEnd - nextMinEnd

                let validRoll = (notes.count + candidate.count <= 5)
                    && nextSpan <= 13
                    && shared >= rolledMinOverlapBeats - beatEps
                    && endDiff <= rolledMaxEndDiffBeats + beatEps
                if !validRoll { break }

                notes.append(contentsOf: candidate)
                maxStart = bMaxStart
                minMidi = nextMinMidi
                maxMidi = nextMaxMidi
                minEnd = nextMinEnd
                maxEnd = nextMaxEnd
                nextIdx += 1
            }

            clusters.append(RolledCluster(hand: hand, minStart: minStart, notes: notes))
            bIdx = nextIdx
        }
        return clusters
    }
}
