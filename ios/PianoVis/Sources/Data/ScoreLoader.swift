import Foundation

public enum ScoreLoaderError: Error, LocalizedError {
    case nativeDataMissing
    case scoreFileMissing(String)
    case songNotFound(String)

    public var errorDescription: String? {
        switch self {
        case .nativeDataMissing:
            return "NativeData directory is missing from app bundle."
        case .scoreFileMissing(let path):
            return "Score file not found: \(path)"
        case .songNotFound(let songId):
            return "Song not found in catalog: \(songId)"
        }
    }
}

public actor ScoreLoader {
    public static let shared = ScoreLoader()

    private let maxCacheEntries = 24
    private var cache: [String: SongScore] = [:]
    private var cacheOrder: [String] = []

    public init() {}

    public func clearCache() {
        cache.removeAll()
        cacheOrder.removeAll()
    }

    public func loadScore(for entry: SongCatalogEntry) async throws -> SongScore {
        if let cached = cache[entry.id] {
            touchCacheKey(entry.id)
            return cached
        }

        let songId = entry.id
        let scoreFile = entry.scoreFile
        let songBpm = entry.bpm
        let fallbackTotalBeats = entry.totalBeats
        let fallbackPickup = entry.pickupBeats

        let normalizedScore: SongScore = try await Task.detached(priority: .userInitiated) {
            let data: Data
            do {
                data = try SongDatabase.shared.loadScoreJSON(id: songId, scoreFile: scoreFile)
            } catch SongDatabaseError.databaseMissing {
                throw ScoreLoaderError.nativeDataMissing
            } catch SongDatabaseError.scoreNotFound {
                throw ScoreLoaderError.scoreFileMissing(scoreFile)
            }
            let rawScore = try JSONDecoder().decode(SongScore.self, from: data)
            return Self.normalizeScore(
                rawScore,
                songId: songId,
                bpm: songBpm,
                fallbackTotalBeats: fallbackTotalBeats,
                fallbackPickup: fallbackPickup
            )
        }.value

        storeInCache(normalizedScore, forKey: entry.id)
        return normalizedScore
    }

    public func loadSong(for entry: SongCatalogEntry) async throws -> SongDefinition {
        let score = try await loadScore(for: entry)
        return SongDefinition(meta: entry, score: score)
    }

    public func loadSong(id: String) async throws -> SongDefinition {
        guard let entry = CatalogStore.shared.entry(for: id) else {
            throw ScoreLoaderError.songNotFound(id)
        }
        return try await loadSong(for: entry)
    }

    private func touchCacheKey(_ key: String) {
        if let idx = cacheOrder.firstIndex(of: key) {
            cacheOrder.remove(at: idx)
        }
        cacheOrder.append(key)
    }

    private func storeInCache(_ score: SongScore, forKey key: String) {
        cache[key] = score
        touchCacheKey(key)
        while cacheOrder.count > maxCacheEntries {
            let evicted = cacheOrder.removeFirst()
            cache.removeValue(forKey: evicted)
        }
    }

    // MARK: - Score Normalization & Rolled Voice Restoration

    private static func normalizeScore(
        _ score: SongScore,
        songId: String,
        bpm: Double,
        fallbackTotalBeats: Double,
        fallbackPickup: Double?
    ) -> SongScore {
        let sortedNotes = score.notes.sorted { lhs, rhs in
            if lhs.startBeat != rhs.startBeat {
                return lhs.startBeat < rhs.startBeat
            }
            return lhs.midi < rhs.midi
        }
        let assignedNotes = HandReach.assignRolledVoices(sortedNotes)
        let sortedPedals = score.pedalEvents.sorted { $0.startBeat < $1.startBeat }
        let sortedDynamics = score.dynamics.sorted { $0.beat < $1.beat }
        let total = score.totalBeats > 0 ? score.totalBeats : max(1.0, fallbackTotalBeats)

        let planned = HandPlanner.computeAndCachePlan(
            songId: songId,
            bpm: bpm,
            notes: assignedNotes,
            pedalEvents: sortedPedals,
            mode: .both
        )

        return SongScore(
            notes: planned.displayNotes,
            pedalEvents: sortedPedals,
            dynamics: sortedDynamics,
            totalBeats: total,
            pickupBeats: score.pickupBeats ?? fallbackPickup,
            timeSignatureChanges: score.timeSignatureChanges
        )
    }
}

/// Shared two-hand physical reach resolver matching `src/utils/handReach.ts`.
enum HandReach {
    /// Maximum physically playable single-hand span in semitones before rescue/release.
    static let maxHandSpanSemitones: Int = 13
    /// Maximum combined span when keeping earlier sustained chords alongside newer attacks.
    static let maxCrossBeatSpanSemitones: Int = 10
    /// Maximum span permitted when dynamically rescuing edge notes onto the opposite hand.
    static let otherHandRescueMaxSpan: Int = 12
    /// Maximum distance from a rescued note to the receiving hand's nearest active note.
    static let maxRescueGapSemitones: Int = 9
    /// Lowest MIDI pitch the right hand may dynamically rescue from the left hand (E3).
    static let minRightRescueMidi: Int = 52
    /// Highest MIDI pitch the left hand may dynamically rescue from the right hand (C5).
    static let maxLeftRescueMidi: Int = 72
    /// Anchor window (beats) treating near-simultaneous attacks as a single chord onset.
    static let handAnchorWindowBeats: Double = 0.06
    /// Allow a rounded eighth of a beat in an otherwise tightly connected roll.
    static let rolledChordMaxStepBeats: Double = 0.14
    static let rolledChordTightStepBeats: Double = 0.12
    /// Maximum total onset spread (beats) from the first to last note of a rolled chord.
    static let rolledChordMaxSpreadBeats: Double = 0.30
    /// Maximum release-time difference (beats) for rolled chord tones held together as one chord.
    static let rolledChordMaxEndDiffBeats: Double = 0.25
    /// Minimum shared sustain overlap (beats) after the latest onset for monotonically rolled chords.
    static let rolledChordMinOverlapBeats: Double = 0.20
    /// Maximum number of simultaneous keys pressed by one hand.
    static let maxHandPolyphony: Int = 5
    static let beatEps: Double = 1e-6

    private struct OnsetBucket {
        var repBeat: Double
        var notes: [NoteEvent]
    }

    private struct SimultaneousOverloadInfo {
        var overloaded: Bool = false
        var cutoff: Double = 0
        var lowIdx: Int = -1
        var highIdx: Int = -1
    }

    /// Restores a quiet ascending accompaniment split by a pitch-based hand boundary.
    static func assignRolledVoices(_ notes: [NoteEvent]) -> [NoteEvent] {
        guard notes.count >= 4 else { return notes }

        var result = notes
        var heldUntil = -Double.infinity

        for idx in 0..<(notes.count - 1) {
            let first = notes[idx]
            let second = notes[idx + 1]
            let reversed = second.startBeat == first.startBeat && first.hand == .right
            let bass = reversed ? second : first
            let top = reversed ? first : second

            let hasSustain = heldUntil > bass.startBeat + beatEps
            heldUntil = max(heldUntil, first.endBeat)

            if hasSustain
                || bass.hand != .left
                || top.hand != .right
                || (bass.isCrossover ?? false)
                || (top.isCrossover ?? false)
                || top.startBeat - bass.startBeat > handAnchorWindowBeats
                || top.velocity - bass.velocity < 0.10 {
                continue
            }

            var last = bass
            var minEnd = bass.endBeat
            var maxEnd = minEnd
            var endIdx = idx + 2

            while endIdx < notes.count && endIdx - idx <= maxHandPolyphony {
                let candidate = notes[endIdx]
                let gap = candidate.startBeat - last.startBeat
                if gap <= beatEps
                    || gap > rolledChordMaxStepBeats + beatEps
                    || candidate.startBeat - bass.startBeat > rolledChordMaxSpreadBeats + beatEps
                    || (candidate.isCrossover ?? false)
                    || candidate.midi <= last.midi
                    || candidate.midi >= top.midi
                    || candidate.midi > maxLeftRescueMidi
                    || candidate.midi - bass.midi > maxCrossBeatSpanSemitones
                    || abs(candidate.velocity - bass.velocity) > 0.06 {
                    break
                }
                minEnd = min(minEnd, candidate.endBeat)
                maxEnd = max(maxEnd, candidate.endBeat)
                last = candidate
                endIdx += 1
            }

            if endIdx - idx < 4
                || last.hand != .right
                || top.endBeat <= last.startBeat
                || maxEnd - minEnd > rolledChordMaxEndDiffBeats + beatEps
                || minEnd - last.startBeat < rolledChordMinOverlapBeats {
                continue
            }
            if endIdx < notes.count && notes[endIdx].startBeat <= bass.startBeat + rolledChordMaxSpreadBeats {
                continue
            }

            var checkIdx = endIdx
            while checkIdx < notes.count
                && notes[checkIdx].startBeat < maxEnd - beatEps
                && notes[checkIdx].hand == .right {
                checkIdx += 1
            }
            if checkIdx < notes.count && notes[checkIdx].startBeat < maxEnd - beatEps {
                continue
            }

            for replaceIdx in (idx + 2)..<endIdx where notes[replaceIdx].hand == .right {
                result[replaceIdx] = notes[replaceIdx].withHand(.left)
            }
        }

        return result
    }

    private static func dedupHand(
        activeNotes: [NoteEvent],
        hand: Hand,
        out: inout [NoteEvent]
    ) {
        out.removeAll(keepingCapacity: true)
        for note in activeNotes where note.hand == hand {
            if let foundIdx = out.firstIndex(where: { $0.midi == note.midi }) {
                let prev = out[foundIdx]
                if note.startBeat > prev.startBeat
                    || (note.startBeat == prev.startBeat && note.velocity > prev.velocity) {
                    out[foundIdx] = note
                }
            } else {
                out.append(note)
            }
        }
    }

    private static func sortByMidiAsc(_ arr: inout [NoteEvent]) {
        guard arr.count > 1 else { return }
        for i in 1..<arr.count {
            let cur = arr[i]
            var j = i - 1
            while j >= 0 && arr[j].midi > cur.midi {
                arr[j + 1] = arr[j]
                j -= 1
            }
            arr[j + 1] = cur
        }
    }

    static func computeUnifiedAnchorCutoff(_ sorted: [NoteEvent]) -> Double {
        let len = sorted.count
        if len == 0 { return -Double.infinity }

        var latestBeat = -Double.infinity
        for note in sorted where note.startBeat > latestBeat {
            latestBeat = note.startBeat
        }
        let baseCutoff = latestBeat - handAnchorWindowBeats
        if len <= 1 { return baseCutoff }

        var anchorCount = 0
        var anchorMinMidi = Int.max
        var anchorMaxMidi = Int.min
        var anchorMinStart = Double.infinity
        var anchorMinEnd = Double.infinity
        var anchorMaxEnd = -Double.infinity

        var earlier: [NoteEvent] = []
        earlier.reserveCapacity(len)
        for note in sorted {
            if note.startBeat >= baseCutoff {
                anchorCount += 1
                if note.midi < anchorMinMidi { anchorMinMidi = note.midi }
                if note.midi > anchorMaxMidi { anchorMaxMidi = note.midi }
                if note.startBeat < anchorMinStart { anchorMinStart = note.startBeat }
                let endBeat = note.endBeat
                if endBeat < anchorMinEnd { anchorMinEnd = endBeat }
                if endBeat > anchorMaxEnd { anchorMaxEnd = endBeat }
            } else {
                earlier.append(note)
            }
        }

        if earlier.isEmpty
            || anchorCount == 0
            || anchorCount >= maxHandPolyphony
            || anchorMaxMidi - anchorMinMidi > maxHandSpanSemitones {
            return baseCutoff
        }

        // Sort earlier notes by startBeat descending so rolled onset buckets chain newest -> oldest
        for i in 1..<earlier.count {
            let cur = earlier[i]
            var j = i - 1
            while j >= 0 && earlier[j].startBeat < cur.startBeat {
                earlier[j + 1] = earlier[j]
                j -= 1
            }
            earlier[j + 1] = cur
        }

        var buckets: [OnsetBucket] = []
        for note in earlier {
            if let bucketIdx = buckets.firstIndex(where: { abs($0.repBeat - note.startBeat) <= handAnchorWindowBeats }) {
                buckets[bucketIdx].notes.append(note)
            } else {
                buckets.append(OnsetBucket(repBeat: note.startBeat, notes: [note]))
            }
        }

        var cutoff = baseCutoff
        var totalStep = 0.0
        var rollDir = 0 // +1 ascending roll, -1 descending roll

        for (bucketIdx, bucket) in buckets.enumerated() {
            let bNotes = bucket.notes
            let bLen = bNotes.count
            if anchorCount + bLen > maxHandPolyphony { break }

            var bMinStart = Double.infinity
            var bMaxStart = -Double.infinity
            var bMinMidi = Int.max
            var bMaxMidi = Int.min
            var bMinEnd = Double.infinity
            var bMaxEnd = -Double.infinity
            for note in bNotes {
                if note.startBeat < bMinStart { bMinStart = note.startBeat }
                if note.startBeat > bMaxStart { bMaxStart = note.startBeat }
                if note.midi < bMinMidi { bMinMidi = note.midi }
                if note.midi > bMaxMidi { bMaxMidi = note.midi }
                let endBeat = note.endBeat
                if endBeat < bMinEnd { bMinEnd = endBeat }
                if endBeat > bMaxEnd { bMaxEnd = endBeat }
            }

            let step = anchorMinStart - bMaxStart
            if step > rolledChordMaxStepBeats + beatEps { break }
            if latestBeat - bMinStart > rolledChordMaxSpreadBeats + beatEps { break }

            let nextMinMidi = min(bMinMidi, anchorMinMidi)
            let nextMaxMidi = max(bMaxMidi, anchorMaxMidi)
            if nextMaxMidi - nextMinMidi > maxHandSpanSemitones { break }

            let nextMinEnd = min(bMinEnd, anchorMinEnd)
            let nextMaxEnd = max(bMaxEnd, anchorMaxEnd)
            let endsMatch = nextMaxEnd - nextMinEnd <= rolledChordMaxEndDiffBeats + beatEps

            var nextRollDir = rollDir
            var isMonotonic = false
            if bMaxMidi < anchorMinMidi && (rollDir == 0 || rollDir == 1) {
                isMonotonic = true
                nextRollDir = 1
            } else if bMinMidi > anchorMaxMidi && (rollDir == 0 || rollDir == -1) {
                isMonotonic = true
                nextRollDir = -1
            }
            let sustainedTogether =
                isMonotonic && nextMinEnd - latestBeat >= rolledChordMinOverlapBeats - beatEps

            if !endsMatch && !sustainedTogether { break }
            if step > rolledChordTightStepBeats + beatEps && (!endsMatch || !sustainedTogether) { break }

            anchorCount += bLen
            anchorMinMidi = nextMinMidi
            anchorMaxMidi = nextMaxMidi
            anchorMinStart = bMinStart
            anchorMinEnd = nextMinEnd
            anchorMaxEnd = nextMaxEnd
            rollDir = nextRollDir
            totalStep += step
            if totalStep <= Double(bucketIdx + 1) * rolledChordTightStepBeats + beatEps {
                cutoff = anchorMinStart - beatEps
            }
        }

        return cutoff
    }

    static func handNeedsRelief(_ sorted: [NoteEvent]) -> Bool {
        let len = sorted.count
        if len <= 1 { return false }
        if len > maxHandPolyphony { return true }
        if sorted[len - 1].midi - sorted[0].midi > maxHandSpanSemitones { return true }

        let cutoff = computeUnifiedAnchorCutoff(sorted)
        var anchorMin = Int.max
        var anchorMax = Int.min
        var hasEarlier = false
        for note in sorted {
            if note.startBeat >= cutoff {
                if note.midi < anchorMin { anchorMin = note.midi }
                if note.midi > anchorMax { anchorMax = note.midi }
            } else {
                hasEarlier = true
            }
        }
        if !hasEarlier { return false }

        for note in sorted where note.startBeat < cutoff {
            let nextMin = min(note.midi, anchorMin)
            let nextMax = max(note.midi, anchorMax)
            if nextMax - nextMin > maxCrossBeatSpanSemitones { return true }
        }
        return false
    }

    private static func inspectSimultaneousOverload(_ sorted: [NoteEvent]) -> SimultaneousOverloadInfo {
        var info = SimultaneousOverloadInfo()
        let len = sorted.count
        if len <= 1 { return info }

        var latestBeat = -Double.infinity
        for note in sorted where note.startBeat > latestBeat {
            latestBeat = note.startBeat
        }
        let cutoff = latestBeat - handAnchorWindowBeats
        var anchorCount = 0
        var anchorMin = Int.max
        var anchorMax = Int.min
        var lowIdx = -1
        var highIdx = -1
        for (i, note) in sorted.enumerated() where note.startBeat >= cutoff {
            anchorCount += 1
            if note.midi < anchorMin {
                anchorMin = note.midi
                lowIdx = i
            }
            if note.midi > anchorMax {
                anchorMax = note.midi
                highIdx = i
            }
        }
        if anchorCount <= 1 { return info }
        if anchorCount > maxHandPolyphony || anchorMax - anchorMin > maxHandSpanSemitones {
            info.overloaded = true
            info.cutoff = cutoff
            info.lowIdx = lowIdx
            info.highIdx = highIdx
        }
        return info
    }

    private static func tryRescueEdgeNotes(
        src: inout [NoteEvent],
        dst: inout [NoteEvent],
        isSrcRight: Bool
    ) {
        if dst.isEmpty || dst.count >= maxHandPolyphony { return }
        var simInfo = inspectSimultaneousOverload(src)
        if !simInfo.overloaded { return }

        var dstMin = dst[0].midi
        var dstMax = dst[dst.count - 1].midi
        var dstLatestBeat = -Double.infinity
        for note in dst where note.startBeat > dstLatestBeat {
            dstLatestBeat = note.startBeat
        }

        var trialDst: [NoteEvent] = []
        trialDst.reserveCapacity(maxHandPolyphony + 1)

        while dst.count < maxHandPolyphony && simInfo.overloaded {
            let candIdx = isSrcRight ? simInfo.lowIdx : simInfo.highIdx
            if candIdx < 0 || candIdx >= src.count { break }
            let candidate = src[candIdx]

            if isSrcRight {
                if candidate.midi > maxLeftRescueMidi { break }
            } else {
                if candidate.midi < minRightRescueMidi { break }
            }

            var remainingEdge: Int?
            for i in 0..<src.count {
                if i == candIdx || src[i].startBeat < simInfo.cutoff { continue }
                if isSrcRight {
                    if remainingEdge == nil || src[i].midi < remainingEdge! {
                        remainingEdge = src[i].midi
                    }
                } else {
                    if remainingEdge == nil || src[i].midi > remainingEdge! {
                        remainingEdge = src[i].midi
                    }
                }
            }
            guard let edge = remainingEdge else { break }

            let nextDstMin = min(candidate.midi, dstMin)
            let nextDstMax = max(candidate.midi, dstMax)

            if isSrcRight {
                if nextDstMax >= edge { break }
            } else {
                if nextDstMin <= edge { break }
            }

            let nearestGap = isSrcRight ? (candidate.midi - dstMax) : (dstMin - candidate.midi)
            if nearestGap > maxRescueGapSemitones { break }
            // Do not tether a passing sixteenth to a distant, longer chord tone.
            // A sixth or wider would pull the moving hand back across its run.
            if nearestGap >= 8
                && dst.count == 1
                && dst[0].durationBeats <= 0.25
                && candidate.durationBeats >= 2.0 * dst[0].durationBeats {
                break
            }

            let isSimultaneousWithDst = abs(candidate.startBeat - dstLatestBeat) <= handAnchorWindowBeats
            let maxAllowedSpan = isSimultaneousWithDst ? otherHandRescueMaxSpan : maxCrossBeatSpanSemitones
            if nextDstMax - nextDstMin > maxAllowedSpan { break }

            if let unison = dst.firstIndex(where: { $0.midi == candidate.midi }) {
                let other = dst[unison]
                if candidate.endBeat > other.endBeat + beatEps {
                    dst[unison] = candidate
                    dstLatestBeat = max(dstLatestBeat, candidate.startBeat)
                }
                src.remove(at: candIdx)
                simInfo = inspectSimultaneousOverload(src)
                continue
            }

            trialDst.removeAll(keepingCapacity: true)
            trialDst.append(contentsOf: dst)
            trialDst.append(candidate)
            sortByMidiAsc(&trialDst)
            if handNeedsRelief(trialDst) { break }

            src.remove(at: candIdx)
            dst.append(candidate)
            sortByMidiAsc(&dst)
            dstMin = nextDstMin
            dstMax = nextDstMax
            if candidate.startBeat > dstLatestBeat { dstLatestBeat = candidate.startBeat }

            simInfo = inspectSimultaneousOverload(src)
        }
    }

    private static func resolveSingleHandWholeChords(
        src: [NoteEvent],
        out: inout [NoteEvent]
    ) {
        out.removeAll(keepingCapacity: true)
        let len = src.count
        if len == 0 { return }

        if !handNeedsRelief(src) {
            out.append(contentsOf: src)
            return
        }

        let anchorCutoff = computeUnifiedAnchorCutoff(src)

        var anchors: [NoteEvent] = []
        var earlier: [NoteEvent] = []
        anchors.reserveCapacity(len)
        earlier.reserveCapacity(len)
        for note in src {
            if note.startBeat >= anchorCutoff {
                anchors.append(note)
            } else {
                earlier.append(note)
            }
        }

        if anchors.isEmpty {
            anchors.append(src[0])
        }

        // Sort anchor onset by velocity desc, startBeat desc
        for i in 1..<anchors.count {
            let cur = anchors[i]
            var j = i - 1
            while j >= 0 && (
                anchors[j].velocity < cur.velocity
                    || (anchors[j].velocity == cur.velocity && anchors[j].startBeat < cur.startBeat)
            ) {
                anchors[j + 1] = anchors[j]
                j -= 1
            }
            anchors[j + 1] = cur
        }

        var keptMin = Int.max
        var keptMax = Int.min
        for note in anchors {
            if out.count >= maxHandPolyphony { break }
            if out.isEmpty {
                out.append(note)
                keptMin = note.midi
                keptMax = note.midi
            } else {
                let nextMin = min(note.midi, keptMin)
                let nextMax = max(note.midi, keptMax)
                if nextMax - nextMin <= maxHandSpanSemitones {
                    out.append(note)
                    keptMin = nextMin
                    keptMax = nextMax
                }
            }
        }

        if !earlier.isEmpty && out.count < maxHandPolyphony {
            for i in 1..<earlier.count {
                let cur = earlier[i]
                var j = i - 1
                while j >= 0 && earlier[j].startBeat < cur.startBeat {
                    earlier[j + 1] = earlier[j]
                    j -= 1
                }
                earlier[j + 1] = cur
            }

            var buckets: [OnsetBucket] = []
            for note in earlier {
                if let bIdx = buckets.firstIndex(where: { abs($0.repBeat - note.startBeat) <= handAnchorWindowBeats }) {
                    buckets[bIdx].notes.append(note)
                } else {
                    buckets.append(OnsetBucket(repBeat: note.startBeat, notes: [note]))
                }
            }

            let keptCenter = Double(keptMin + keptMax) * 0.5
            var bucketOrder = Array(0..<buckets.count)
            for i in 1..<bucketOrder.count {
                let curIdx = bucketOrder[i]
                let curB = buckets[curIdx]
                var curDist = 0.0
                for note in curB.notes {
                    curDist += abs(Double(note.midi) - keptCenter)
                }
                curDist /= Double(curB.notes.count)

                var j = i - 1
                while j >= 0 {
                    let prevB = buckets[bucketOrder[j]]
                    let beatDiff = curB.repBeat - prevB.repBeat
                    if beatDiff < -beatEps { break }
                    if abs(beatDiff) <= beatEps {
                        var prevDist = 0.0
                        for note in prevB.notes {
                            prevDist += abs(Double(note.midi) - keptCenter)
                        }
                        prevDist /= Double(prevB.notes.count)
                        if prevDist <= curDist { break }
                    }
                    bucketOrder[j + 1] = bucketOrder[j]
                    j -= 1
                }
                bucketOrder[j + 1] = curIdx
            }

            for bIdx in bucketOrder {
                let bNotes = buckets[bIdx].notes
                if out.count + bNotes.count > maxHandPolyphony { continue }

                var nextMin = keptMin
                var nextMax = keptMax
                for note in bNotes {
                    if note.midi < nextMin { nextMin = note.midi }
                    if note.midi > nextMax { nextMax = note.midi }
                }
                if nextMax - nextMin <= maxCrossBeatSpanSemitones {
                    out.append(contentsOf: bNotes)
                    keptMin = nextMin
                    keptMax = nextMax
                }
            }
        }

        sortByMidiAsc(&out)
    }

    /// Resolves physically playable left/right contacts from active notes.
    static func resolvePhysicalTwoHandNotes(
        activeNotes: [NoteEvent],
        outLeft: inout [NoteEvent],
        outRight: inout [NoteEvent]
    ) {
        outLeft.removeAll(keepingCapacity: true)
        outRight.removeAll(keepingCapacity: true)
        if activeNotes.isEmpty { return }

        var leftRaw: [NoteEvent] = []
        var rightRaw: [NoteEvent] = []
        leftRaw.reserveCapacity(activeNotes.count)
        rightRaw.reserveCapacity(activeNotes.count)

        dedupHand(activeNotes: activeNotes, hand: .left, out: &leftRaw)
        dedupHand(activeNotes: activeNotes, hand: .right, out: &rightRaw)
        sortByMidiAsc(&leftRaw)
        sortByMidiAsc(&rightRaw)

        tryRescueEdgeNotes(src: &rightRaw, dst: &leftRaw, isSrcRight: true)
        tryRescueEdgeNotes(src: &leftRaw, dst: &rightRaw, isSrcRight: false)

        resolveSingleHandWholeChords(src: leftRaw, out: &outLeft)
        resolveSingleHandWholeChords(src: rightRaw, out: &outRight)
    }
}
