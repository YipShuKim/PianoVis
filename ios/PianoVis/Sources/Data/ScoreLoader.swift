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
            let rawScore: SongScore
            if ImportedSongStore.isImportedSongId(songId) {
                rawScore = try ImportedSongStore.shared.loadScore(id: songId)
            } else {
                let data: Data
                do {
                    data = try SongDatabase.shared.loadScoreJSON(id: songId, scoreFile: scoreFile)
                } catch SongDatabaseError.databaseMissing {
                    throw ScoreLoaderError.nativeDataMissing
                } catch SongDatabaseError.scoreNotFound {
                    throw ScoreLoaderError.scoreFileMissing(scoreFile)
                }
                rawScore = try JSONDecoder().decode(SongScore.self, from: data)
            }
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

    // Keep sorting, melody extraction and timeline compilation on the score actor.
    func loadForPlayback(_ entry: SongCatalogEntry) async throws -> PlaybackEngine.PreparedSong {
        let song = try await loadSong(for: entry)
        try Task.checkCancellation()
        return PlaybackEngine.prepareSong(song)
    }

    public func loadSong(id: String) async throws -> SongDefinition {
        let entry = await MainActor.run { CatalogStore.shared.entry(for: id) }
        guard let entry else {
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
        let sortedPedals = PlaybackEngine.separatePedalChanges(score.pedalEvents)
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
    static let brokenChordMaxStepBeats = 0.55
    static let brokenChordMaxSpreadBeats = 1.6
    static let brokenChordMaxSpanSemitones = 12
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

    /// 先恢复被音高分界拆散的声部，再按实际能按住的键位分手。
    static func assignRolledVoices(_ notes: [NoteEvent]) -> [NoteEvent] {
        guard notes.count > 1 else { return notes }
        var out = notes
        restoreSplitLines(&out)
        restoreRolledAccompaniment(&out)
        restoreSplitDyads(&out)
        restoreSustainedOctaveTop(&out)
        restoreArpeggioTop(&out)
        restoreWideVoices(&out)
        return out
    }

    /// 整首曲子都按音高分手且没有跨手标记时，找回持续音下被拆散的八分音符。
    private static func restoreSplitLines(_ notes: inout [NoteEvent]) {
        var lower = Int.min
        var upper = Int.max
        for n in notes {
            guard n.isCrossover != true, n.startBeat.truncatingRemainder(dividingBy: 0.5) == 0,
                  n.durationBeats.truncatingRemainder(dividingBy: 0.5) == 0 else { return }
            if n.hand == .left { lower = max(lower, n.midi) }
            else { upper = min(upper, n.midi) }
            if lower >= upper { return }
        }
        guard lower != Int.min, upper != Int.max else { return }

        var fixes: [[Int]] = []
        var leftEnd = -Double.infinity
        for (i, hold) in notes.enumerated() {
            if hold.hand == .left {
                if hold.durationBeats > 0.5 { leftEnd = max(leftEnd, hold.endBeat) }
                continue
            }
            guard hold.durationBeats >= 1.5, hold.startBeat >= leftEnd else { continue }
            var j = i
            while j > 0 && notes[j - 1].startBeat == hold.startBeat { j -= 1 }
            var line: [Int] = []
            while j < notes.count && notes[j].startBeat < hold.endBeat {
                if j != i {
                    if notes[j].durationBeats != 0.5 { break }
                    if let last = line.last, notes[last].endBeat != notes[j].startBeat { break }
                    line.append(j)
                }
                j += 1
            }
            // 末尾出现和弦时，无法确定哪一个音属于伴奏。
            guard j == notes.count || notes[j].startBeat >= hold.endBeat,
                  line.count >= 3, let last = line.last, notes[last].endBeat == hold.endBeat else { continue }
            let pitches = line.map { notes[$0].midi }
            guard let low = pitches.min(), let high = pitches.max() else { continue }
            if hold.midi < low, leftEnd == hold.startBeat, line.allSatisfy({ notes[$0].hand == .right }) {
                fixes.append([i])
            } else if hold.midi > high, high - low <= 12, notes[line[0]].hand == .left {
                // 阿尔贝蒂低音的第四音可能正好与下一句旋律同时落键。
                if line.count == 3, pitches[0] < pitches[2], pitches[2] < pitches[1] {
                    while j < notes.count && notes[j].startBeat == hold.endBeat {
                        if notes[j].midi == high && notes[j].durationBeats == 0.5 { line.append(j) }
                        j += 1
                    }
                }
                if line.contains(where: { notes[$0].hand == .right }) { fixes.append(line) }
            }
        }
        guard fixes.count >= 2 else { return }
        for i in notes.indices where i >= 2 && i + 3 < notes.count {
            guard notes[i].hand == .right, notes[i - 2].hand == .left, notes[i + 2].hand == .left else { continue }
            let parallel = [-2, 0, 2].allSatisfy { offset in
                let a = notes[i + offset], b = notes[i + offset + 1]
                return b.hand == .right && a.startBeat == notes[i].startBeat + Double(offset) * 0.25
                    && a.startBeat == b.startBeat && a.durationBeats == 0.5 && b.durationBeats == 0.5
                    && b.midi - a.midi == 12
            }
            if parallel { fixes.append([i]) }
        }
        for i in fixes.joined() where notes[i].hand != .left { notes[i] = notes[i].withHand(.left) }
    }

    /// 声部之间相距太远时，把同时起落的持续音和另一声部的短音分给不同的手。
    private static func restoreWideVoices(_ notes: inout [NoteEvent]) {
        guard notes.contains(where: { $0.hand == .left }), notes.contains(where: { $0.hand == .right }) else { return }
        var until = -Double.infinity
        for i in notes.indices {
            let start = notes[i].startBeat
            let free = start >= until - beatEps
            until = max(until, notes[i].endBeat)
            if !free { continue }
            var end = until
            var j = i + 1
            while j < notes.count && notes[j].startBeat == start {
                end = max(end, notes[j].endBeat)
                j += 1
            }
            guard (0.8...4).contains(end - start) else { continue }
            var held: [Int] = []
            var line: [Int] = []
            j = i
            while j < notes.count && notes[j].startBeat < end - beatEps {
                let n = notes[j]
                if n.isCrossover == true || n.endBeat > end + beatEps { break }
                if n.startBeat == start && n.endBeat == end {
                    held.append(j)
                } else if n.durationBeats <= (end - start) * 0.5,
                          line.isEmpty || n.durationBeats == notes[line[0]].durationBeats {
                    line.append(j)
                } else { break }
                j += 1
            }
            guard j == notes.count || notes[j].startBeat >= end - beatEps,
                  (1...2).contains(held.count), let first = line.first else { continue }
            let a = notes[held[0]], b = notes[held[held.count - 1]]
            let upper = notes[first].midi > max(a.midi, b.midi)
            let edge = upper ? max(a.midi, b.midi) : min(a.midi, b.midi)
            guard abs(a.midi - b.midi) <= 5,
                  line.allSatisfy({ upper ? notes[$0].midi > edge : notes[$0].midi < edge }) else { continue }

            // 两次短双音可能按不同的音高顺序记录。
            var repeated = false
            if line.count == 4 {
                let p = notes[line[0]], q = notes[line[1]], r = notes[line[2]], s = notes[line[3]]
                repeated = p.startBeat == start && q.startBeat == start && r.startBeat == (start + end) / 2
                    && s.startBeat == r.startBeat && abs(p.midi - q.midi) <= 5
                    && ((p.midi == r.midi && q.midi == s.midi) || (p.midi == s.midi && q.midi == r.midi))
            }
            if !repeated && zip(line, line.dropFirst()).contains(where: { prev, next in
                notes[next].startBeat < notes[prev].endBeat - beatEps || abs(notes[next].midi - notes[prev].midi) > 7
            }) { continue }

            // 旋律刚结束就重复的双音也留给原手，除非同一时段还有别的音。
            var x: NoteEvent?, y: NoteEvent?
            if held.count == 2, j < notes.count, notes[j].startBeat - end <= handAnchorWindowBeats {
                for n in notes[j...] {
                    if n.startBeat != notes[j].startBeat { break }
                    if n.isCrossover == true { x = nil; y = nil; break }
                    if n.midi == a.midi { x = n }
                    else if n.midi == b.midi { y = n }
                }
            }
            let restatement: Bool
            if let x, let y { restatement = abs(x.durationBeats - y.durationBeats) <= handAnchorWindowBeats }
            else { restatement = false }
            let splitChord = restatement && a.hand != b.hand && abs(notes[first].midi - edge) >= 7
            let single = line.count == 1 && notes[first].startBeat == start
            let minGap = single ? maxHandSpanSemitones + 1 : (repeated ? 12 : 13)
            guard splitChord || held.contains(where: { h in
                line.contains { notes[h].hand == notes[$0].hand && abs(notes[h].midi - notes[$0].midi) >= minGap }
            }) else { continue }
            if restatement, j + 2 >= notes.count || notes[j + 2].startBeat >= max(notes[j].endBeat, notes[j + 1].endBeat) - beatEps {
                held.append(contentsOf: [j, j + 1])
            }
            let holding: Hand = upper ? .left : .right
            let moving: Hand = upper ? .right : .left
            for k in held where notes[k].hand != holding { notes[k] = notes[k].withHand(holding) }
            for k in line where notes[k].hand != moving { notes[k] = notes[k].withHand(moving) }
        }
    }

    private static func hasLaterLeftAttack(
        _ notes: [NoteEvent], after idx: Int, start: Double, end: Double, top: Int? = nil
    ) -> Bool {
        let busyStart = start + handAnchorWindowBeats + beatEps
        let busyEnd = end - (top == nil ? rolledChordMaxEndDiffBeats : 0) - beatEps
        for n in notes[(idx + 1)...] {
            if n.startBeat >= busyEnd { break }
            if n.startBeat > busyStart && (n.hand == .left || n.midi <= (top ?? Int.min)) { return true }
        }
        return false
    }

    private static func restoreRolledAccompaniment(_ notes: inout [NoteEvent]) {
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
                notes[replaceIdx] = notes[replaceIdx].withHand(.left)
            }
        }
    }

    private static func restoreSplitDyads(_ out: inout [NoteEvent]) {
        struct BeatGroup {
            let beat: Double
            var indices: [Int]
        }
        var groups: [BeatGroup] = []
        groups.reserveCapacity(out.count)
        for i in 0..<out.count {
            let b = out[i].startBeat
            if !groups.isEmpty && abs(b - groups[groups.count - 1].beat) <= handAnchorWindowBeats {
                groups[groups.count - 1].indices.append(i)
            } else {
                groups.append(BeatGroup(beat: b, indices: [i]))
            }
        }

        var activeRight: [NoteEvent] = []
        var activeLeft: [NoteEvent] = []
        var lastBassGroup: [Int] = []
        var prevLeftBeat = -Double.infinity
        var prevLeftMaxEnd = -Double.infinity
        var prevLeftMaxMidi = Int.min
        var prevLeftVel = 0.0

        for (groupIndex, group) in groups.enumerated() {
            let beat = group.beat
            let indices = group.indices
            activeRight.removeAll { $0.endBeat <= beat + beatEps }
            activeLeft.removeAll { $0.endBeat <= beat + beatEps }

            var leftIdx: [Int] = []
            var rightIdx: [Int] = []
            for idx in indices {
                if out[idx].hand == .left { leftIdx.append(idx) }
                else { rightIdx.append(idx) }
            }

            // Held higher, louder melody notes started strictly before this bucket.
            var topHeldMidi = Int.min
            var topHeldVel = -Double.infinity
            for h in activeRight where h.startBeat < beat - beatEps && h.endBeat > beat + beatEps {
                if h.midi > topHeldMidi { topHeldMidi = h.midi }
                if h.velocity > topHeldVel { topHeldVel = h.velocity }
            }

            var movedToLeft: [Int] = []

            if activeLeft.isEmpty, activeRight.isEmpty, leftIdx.count >= 2, rightIdx.count >= 3 {
                // 低音八度比上方和弦更弱、更长。只在起音时把它交给左手。
                let chord = indices.map { out[$0] }.sorted { $0.midi < $1.midi }
                let bass = chord[0]
                let top = bass.midi + 12
                if let split = chord.firstIndex(where: { $0.midi > top }),
                   split > leftIdx.count, split <= 4, chord.count - split >= 2,
                   bass.durationBeats >= 0.75, chord[split - 1].midi == top,
                   chord.indices.allSatisfy({ k in
                       let n = chord[k]
                       guard n.isCrossover != true, k == 0 || n.midi > chord[k - 1].midi,
                             n.hand == (k < leftIdx.count ? .left : .right) else { return false }
                       if k < split {
                           return abs(n.velocity - bass.velocity) <= 0.05 && abs(n.endBeat - bass.endBeat) <= 0.08
                       }
                       return n.velocity >= bass.velocity + 0.1 && n.endBeat < bass.endBeat - 0.2
                   }),
                   !hasLaterLeftAttack(out, after: indices[0], start: beat, end: bass.endBeat, top: top) {
                    movedToLeft = rightIdx.filter { out[$0].midi <= top }
                }
            } else if activeLeft.isEmpty, activeRight.isEmpty, leftIdx.count == 1, rightIdx.count == 2,
                      beat - prevLeftMaxEnd <= 0.08 + beatEps, beat - prevLeftBeat <= 1,
                      groupIndex + 1 < groups.count, groups[groupIndex + 1].indices.count == 1 {
                // 伴奏的两个音都要重现，旋律还要在它们松开前单独换音，避免拆开右手和弦。
                let bass = out[leftIdx[0]]
                rightIdx.sort { out[$0].midi < out[$1].midi }
                let inner = out[rightIdx[0]], top = out[rightIdx[1]]
                let next = out[groups[groupIndex + 1].indices[0]]
                let repeatsBass = [bass, inner].allSatisfy { key in
                    lastBassGroup.contains { i in
                        let n = out[i]
                        return n.hand == .left && n.isCrossover != true && n.midi == key.midi
                            && beat - n.endBeat <= 0.08 + beatEps
                    }
                }
                if repeatsBass, next.hand == .right, next.isCrossover != true, next.midi > inner.midi,
                   next.startBeat >= top.endBeat - beatEps, next.startBeat < inner.endBeat - beatEps,
                   inner.midi == prevLeftMaxMidi, inner.midi > bass.midi, inner.midi - bass.midi <= maxRescueGapSemitones,
                   inner.startBeat == bass.startBeat, inner.durationBeats == bass.durationBeats, inner.velocity == bass.velocity,
                   top.midi >= inner.midi + 2, top.velocity >= inner.velocity + 0.08,
                   !indices.contains(where: { out[$0].isCrossover == true }),
                   !hasLaterLeftAttack(out, after: rightIdx[0], start: beat, end: inner.endBeat, top: inner.midi) {
                    movedToLeft.append(rightIdx[0])
                }
            } else if !leftIdx.isEmpty && !rightIdx.isEmpty && topHeldMidi > Int.min {
                // Sub-rule 2a: simultaneous split accompaniment dyad under held RH melody.
                var lMin = Int.max
                var lMax = Int.min
                var curMinVel = Double.infinity
                var curMaxVel = -Double.infinity
                var usedMidis = Set<Int>()
                for n in activeLeft {
                    if n.midi < lMin { lMin = n.midi }
                    if n.midi > lMax { lMax = n.midi }
                    usedMidis.insert(n.midi)
                }
                var freshLMin = Int.max
                for idx in leftIdx {
                    let n = out[idx]
                    if n.midi < freshLMin { freshLMin = n.midi }
                    if n.midi < lMin { lMin = n.midi }
                    if n.midi > lMax { lMax = n.midi }
                    if n.velocity < curMinVel { curMinVel = n.velocity }
                    if n.velocity > curMaxVel { curMaxVel = n.velocity }
                    usedMidis.insert(n.midi)
                }
                let sortedRight = rightIdx.sorted { out[$0].midi < out[$1].midi }

                var countFresh = leftIdx.count
                var countTotal = activeLeft.count + leftIdx.count
                var curMin = lMin
                var curMax = lMax
                for idx in sortedRight {
                    let n = out[idx]
                    // 高音持续而低音即将越过内声部时，让左手从一开始就按住内声部。
                    if activeLeft.isEmpty, activeRight.count == 1, leftIdx.count == 1, rightIdx.count == 1,
                       topHeldMidi - n.midi > maxHandSpanSemitones, n.midi <= maxLeftRescueMidi,
                       let last = indices.last, last + 1 < out.count {
                        let bass = out[leftIdx[0]], next = out[last + 1]
                        if next.hand == .left, ![bass, n, next, activeRight[0]].contains(where: { $0.isCrossover == true }),
                           bass.midi < n.midi, n.midi < next.midi, n.midi - bass.midi <= maxRescueGapSemitones,
                           next.midi - bass.midi <= maxCrossBeatSpanSemitones, next.startBeat == bass.endBeat,
                           next.startBeat < n.endBeat, n.endBeat <= min(next.endBeat, activeRight[0].endBeat) {
                            movedToLeft.append(idx)
                            break
                        }
                    }
                    let nextMinVel = min(curMinVel, n.velocity)
                    let nextMaxVel = max(curMaxVel, n.velocity)
                    let hasHigherHeld = activeRight.contains { h in
                        h.startBeat < beat - beatEps
                            && h.endBeat > beat + beatEps
                            && h.midi >= n.midi + 2
                            && h.velocity >= n.velocity + 0.08
                    }
                    let eligible = n.isCrossover != true
                        && n.midi <= 69
                        && n.midi > freshLMin
                        && n.midi - freshLMin <= 9
                        && !usedMidis.contains(n.midi)
                        && nextMaxVel - nextMinVel <= 0.08
                        && hasHigherHeld
                    if !eligible { break }
                    let nextMin = min(curMin, n.midi)
                    let nextMax = max(curMax, n.midi)
                    if countFresh + 1 <= 4
                        && countTotal + 1 <= maxHandPolyphony
                        && nextMax - nextMin <= maxCrossBeatSpanSemitones
                        && nextMax - freshLMin <= maxCrossBeatSpanSemitones {
                        movedToLeft.append(idx)
                        countFresh += 1
                        countTotal += 1
                        curMin = nextMin
                        curMax = nextMax
                        curMinVel = nextMinVel
                        curMaxVel = nextMaxVel
                        usedMidis.insert(n.midi)
                    } else {
                        break
                    }
                }
            } else if leftIdx.isEmpty
                && rightIdx.count >= 1
                && rightIdx.count <= 2
                && activeLeft.isEmpty
                && prevLeftMaxEnd <= beat + 0.08
                && beat - prevLeftBeat > rolledChordMaxStepBeats + beatEps
                && beat - prevLeftBeat <= 0.60
                && topHeldMidi > Int.min {
                // Sub-rule 2b: quiet LH arpeggio / descending thirds continuing above C4 under held RH melody.
                var rMin = Int.max
                var rMax = Int.min
                var rMaxVel = -Double.infinity
                var valid = true
                for idx in rightIdx {
                    let n = out[idx]
                    if n.isCrossover == true
                        || n.midi > 69
                        || n.durationBeats < 0.15
                        || abs(n.velocity - prevLeftVel) > 0.07 {
                        valid = false
                        break
                    }
                    if n.midi < rMin { rMin = n.midi }
                    if n.midi > rMax { rMax = n.midi }
                    if n.velocity > rMaxVel { rMaxVel = n.velocity }
                }
                if valid
                    && prevLeftMaxMidi > Int.min
                    && rMax - rMin <= 5
                    && rMin - prevLeftMaxMidi >= -5
                    && rMin - prevLeftMaxMidi <= 7
                    && topHeldMidi >= rMax + 2
                    && topHeldVel >= rMaxVel + 0.08 {
                    movedToLeft.append(contentsOf: rightIdx)
                }
            }

            for idx in movedToLeft {
                out[idx] = out[idx].withHand(.left)
            }

            var finalLeftCount = 0
            var maxEnd = -Double.infinity
            var maxMidi = Int.min
            var velSum = 0.0
            for idx in indices {
                let n = out[idx]
                if n.hand == .left {
                    finalLeftCount += 1
                    activeLeft.append(n)
                    if n.endBeat > maxEnd { maxEnd = n.endBeat }
                    if n.midi > maxMidi { maxMidi = n.midi }
                    velSum += n.velocity
                } else {
                    activeRight.append(n)
                }
            }
            if finalLeftCount > 0 {
                lastBassGroup = indices
                prevLeftBeat = beat
                prevLeftMaxEnd = maxEnd
                prevLeftMaxMidi = maxMidi
                prevLeftVel = velSum / Double(finalLeftCount)
            }
        }
    }

    private static func restoreSustainedOctaveTop(_ out: inout [NoteEvent]) {
        var activeLhIdx: [Int] = []
        for idx in 0..<out.count {
            let r = out[idx]
            let rStart = r.startBeat
            let rEnd = r.endBeat
            activeLhIdx.removeAll { out[$0].endBeat <= rStart + beatEps }
            if r.hand == .left {
                activeLhIdx.append(idx)
                continue
            }
            if r.isCrossover == true || r.midi > maxLeftRescueMidi || r.durationBeats < 0.75 {
                continue
            }

            // Protect genuine RH chords: abort if another simultaneous RH note sits within 9 semitones.
            var nearRhChord = false
            var j = idx - 1
            while j >= 0 && out[j].startBeat >= rStart - handAnchorWindowBeats - beatEps {
                let m = out[j]
                if m.hand == .right && abs(m.midi - r.midi) <= 9 {
                    nearRhChord = true
                    break
                }
                j -= 1
            }
            if !nearRhChord {
                j = idx + 1
                while j < out.count && out[j].startBeat <= rStart + handAnchorWindowBeats + beatEps {
                    let m = out[j]
                    if m.hand == .right && abs(m.midi - r.midi) <= 9 {
                        nearRhChord = true
                        break
                    }
                    j += 1
                }
            }
            if nearRhChord { continue }

            // Collect matching LH chord tones sharing the same release time and similar velocity.
            var lh: [NoteEvent] = []
            var lhIdxSet = Set<Int>()
            var lMinMidi = Int.max
            var lMaxMidi = Int.min
            var lMinStart = Double.infinity
            var lMaxStart = -Double.infinity
            var dupMidi = false
            let scanStartBeat = rStart - rolledChordMaxSpreadBeats - beatEps
            let scanEndBeat = rStart + handAnchorWindowBeats + beatEps
            var firstScan = idx
            while firstScan > 0 && out[firstScan - 1].startBeat >= scanStartBeat {
                firstScan -= 1
            }
            j = firstScan
            while j < out.count && out[j].startBeat <= scanEndBeat {
                if j != idx {
                    let m = out[j]
                    if m.hand == .left && m.isCrossover != true {
                        if m.midi == r.midi {
                            dupMidi = true
                            break
                        }
                        if m.midi < r.midi
                            && m.durationBeats >= 0.75
                            && abs(m.endBeat - rEnd) <= rolledChordMaxEndDiffBeats + beatEps
                            && abs(m.velocity - r.velocity) <= 0.10 {
                            lh.append(m)
                            lhIdxSet.insert(j)
                            if m.midi < lMinMidi { lMinMidi = m.midi }
                            if m.midi > lMaxMidi { lMaxMidi = m.midi }
                            if m.startBeat < lMinStart { lMinStart = m.startBeat }
                            if m.startBeat > lMaxStart { lMaxStart = m.startBeat }
                        }
                    }
                }
                j += 1
            }
            if dupMidi || lh.isEmpty || lh.count > 3 || r.midi - lMinMidi > otherHandRescueMaxSpan {
                continue
            }

            // Rolled-chord geometry guard when `r` starts after the LH chord tones.
            if rStart > lMaxStart + handAnchorWindowBeats + beatEps {
                if r.midi <= lMaxMidi || rStart - lMinStart > rolledChordMaxSpreadBeats + beatEps {
                    continue
                }
                var combinedStarts = lh.map(\.startBeat)
                combinedStarts.append(rStart)
                combinedStarts.sort()
                var rollStepOk = true
                for k in 1..<combinedStarts.count {
                    if combinedStarts[k] - combinedStarts[k - 1] > rolledChordMaxStepBeats + beatEps {
                        rollStepOk = false
                        break
                    }
                }
                if !rollStepOk { continue }
            }

            if hasLaterLeftAttack(out, after: idx, start: rStart, end: rEnd) { continue }

            var earlierCount = 0
            var combinedMin = lMinMidi
            var combinedMax = r.midi
            for aj in activeLhIdx where !lhIdxSet.contains(aj) {
                let m = out[aj]
                if m.startBeat < lMinStart - handAnchorWindowBeats - beatEps && m.endBeat > rStart + beatEps {
                    earlierCount += 1
                    if m.midi < combinedMin { combinedMin = m.midi }
                    if m.midi > combinedMax { combinedMax = m.midi }
                }
            }
            if earlierCount + lh.count + 1 > 4 || combinedMax - combinedMin > otherHandRescueMaxSpan {
                continue
            }

            // RH physical impossibility guard: while `r` sustains, RH plays strictly later notes too high to keep holding `r`.
            var hasSimHigh = false
            j = firstScan
            while j < out.count && out[j].startBeat <= scanEndBeat {
                if j != idx {
                    let m = out[j]
                    if m.hand == .right && m.isCrossover != true && m.midi >= r.midi + 12 {
                        hasSimHigh = true
                        break
                    }
                }
                j += 1
            }
            var impossibleForRh = false
            let sustainCheckStart = rStart + handAnchorWindowBeats + beatEps
            let sustainCheckEnd = rEnd - 0.10
            j = idx + 1
            while j < out.count && out[j].startBeat < sustainCheckEnd {
                let h = out[j]
                if h.hand == .right && h.isCrossover != true && h.startBeat > sustainCheckStart {
                    if h.midi >= r.midi + 11 || (hasSimHigh && h.midi >= r.midi + 10) {
                        impossibleForRh = true
                        break
                    }
                }
                j += 1
            }
            if !impossibleForRh { continue }

            out[idx] = r.withHand(.left)
            activeLhIdx.append(idx)
        }
    }

    private static func restoreArpeggioTop(_ out: inout [NoteEvent]) {
        for idx in 0..<out.count {
            let r = out[idx]
            if r.hand != .right || r.isCrossover == true || r.midi > maxLeftRescueMidi || r.durationBeats < 1.0 {
                continue
            }
            let rStart = r.startBeat
            let rEnd = r.endBeat

            // 1. Onset exclusivity: no simultaneous RH note within <= 9 semitones, no simultaneous LH note.
            var onsetConflict = false
            var j = idx - 1
            while j >= 0 && out[j].startBeat >= rStart - handAnchorWindowBeats - beatEps {
                let m = out[j]
                if m.hand == .left || (m.hand == .right && abs(m.midi - r.midi) <= 9) {
                    onsetConflict = true
                    break
                }
                j -= 1
            }
            if !onsetConflict {
                j = idx + 1
                while j < out.count && out[j].startBeat <= rStart + handAnchorWindowBeats + beatEps {
                    let m = out[j]
                    if m.hand == .left || (m.hand == .right && abs(m.midi - r.midi) <= 9) {
                        onsetConflict = true
                        break
                    }
                    j += 1
                }
            }
            if onsetConflict { continue }

            // 2. Preceding LH arpeggio continuation.
            var prevLhIdx = -1
            j = idx - 1
            while j >= 0 && out[j].startBeat >= rStart - 0.60 - beatEps {
                if out[j].hand == .left && out[j].startBeat < rStart - handAnchorWindowBeats - beatEps {
                    prevLhIdx = j
                    break
                }
                j -= 1
            }
            if prevLhIdx < 0 { continue }
            let prevLh = out[prevLhIdx]
            let stepBeat = rStart - prevLh.startBeat
            let pitchStep = r.midi - prevLh.midi
            if prevLh.isCrossover == true
                || stepBeat <= rolledChordMaxStepBeats + beatEps
                || stepBeat > 0.60 + beatEps
                || prevLh.endBeat > rStart + 0.08 + beatEps
                || pitchStep < 3
                || pitchStep > 8
                || abs(r.velocity - prevLh.velocity) > 0.08 + beatEps {
                continue
            }

            // 3. LH idle during sustain: no earlier LH note sustains into r, and no new LH attack before r ends.
            var lhBusy = false
            j = idx - 1
            while j >= 0 && out[j].startBeat >= rStart - 16.0 - beatEps {
                let m = out[j]
                if m.hand == .left && m.endBeat > rStart + 0.08 + beatEps {
                    lhBusy = true
                    break
                }
                j -= 1
            }
            if lhBusy || hasLaterLeftAttack(out, after: idx, start: rStart, end: rEnd) { continue }

            // 4. Unplayable moving higher RH voice during sustain.
            let scanStart = rStart + handAnchorWindowBeats + beatEps
            let scanEnd = rEnd - 0.10
            var upperGroupCount = 0
            var lastGroupBeat = -Double.infinity
            var lastGroupCount = 0
            var hasUpperChord = false
            var maxRhMidi = Int.min
            var lowerRhConflict = false
            j = idx + 1
            while j < out.count && out[j].startBeat < scanEnd {
                let h = out[j]
                if h.hand == .right && h.isCrossover != true && h.startBeat > scanStart {
                    if h.midi <= r.midi {
                        lowerRhConflict = true
                        break
                    }
                    if h.midi > maxRhMidi { maxRhMidi = h.midi }
                    if h.startBeat - lastGroupBeat > handAnchorWindowBeats {
                        upperGroupCount += 1
                        lastGroupBeat = h.startBeat
                        lastGroupCount = 1
                    } else {
                        lastGroupCount += 1
                        if lastGroupCount >= 2 { hasUpperChord = true }
                    }
                }
                j += 1
            }
            if lowerRhConflict || upperGroupCount < 2 { continue }
            if maxRhMidi < r.midi + 10 && !(hasUpperChord && maxRhMidi >= r.midi + 9) { continue }

            out[idx] = r.withHand(.left)
        }
    }

    /// 重复的短音可交给刚弹过该键且已空闲的手，不挪动仍在按键的手。
    static func keepShortRepeat(
        beat: Double, notes: [NoteEvent], first: Int, cursor: Int, active: [NoteEvent],
        last: PlannedHandPose?, rescuedHandById: inout [String: Hand]
    ) {
        guard (1...2).contains(cursor - first), let last else { return }
        let hand: Hand = notes[first].hand == .left ? .right : .left
        guard !active.contains(where: { $0.isCrossover == true || (rescuedHandById[$0.id] ?? $0.hand) == hand }) else { return }
        let sign = hand == .right ? 1 : -1
        let recent = last.notes.filter { $0.isCrossover != true && beat - $0.release <= handAnchorWindowBeats }
        guard !recent.isEmpty else { return }
        let fresh = notes[first..<cursor].sorted { $0.midi < $1.midi }
        let held = active.filter { $0.startBeat < beat - beatEps && $0.endBeat >= beat + 0.15 - beatEps }
        func crosses(_ n: NoteEvent) -> Bool {
            active.contains { $0.startBeat < beat - beatEps && (n.midi - $0.midi) * sign <= 0 }
        }
        let tooWide = fresh.count == 2 && fresh[1].midi - fresh[0].midi > maxHandSpanSemitones
        let pair = fresh.count == 2 && last.notes.count == 2 && fresh[0].durationBeats == fresh[1].durationBeats
            && fresh[1].midi - fresh[0].midi <= 5 && fresh.indices.allSatisfy {
                !crosses(fresh[$0]) && last.notes[$0].isCrossover != true && abs(fresh[$0].midi - last.notes[$0].midi) <= 2
            }
        for n in fresh where n.durationBeats <= 0.5 {
            if !pair && (crosses(n) || fresh.contains(where: { ($0.midi - n.midi) * sign > 0 })) { continue }
            let repeated = recent.contains { $0.midi == n.midi }
            let far = held.contains { (n.midi - $0.midi) * sign >= 12 }
            let near = held.count >= 2 && recent.contains { abs(n.midi - $0.midi) <= 2 }
            let across = fresh.count == 2 || last.notes.contains { $0.isCrossover != true && (n.midi - $0.midi) * sign >= 5 }
            var returns = false
            for next in notes[cursor...] {
                if next.startBeat > beat + 0.5 + beatEps { break }
                if next.hand != hand { continue }
                if next.startBeat < beat + n.durationBeats - beatEps { return }
                if next.midi == n.midi && next.isCrossover != true { returns = true }
            }
            if (repeated && (tooWide || (returns && (!held.isEmpty || across)))) || (far && (repeated || near)) {
                for note in pair ? fresh : [n] { rescuedHandById[note.id] = hand }
                return
            }
        }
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

        let anchor = (anchorCount, anchorMinMidi, anchorMaxMidi, anchorMinStart, anchorMinEnd, anchorMaxEnd)
        let rolled = chainAnchorCutoff(buckets, latestBeat: latestBeat, anchor: anchor, broken: false)
        guard buckets.count >= 2, anchorMaxMidi - anchorMinMidi <= brokenChordMaxSpanSemitones else { return rolled }
        return min(rolled, chainAnchorCutoff(buckets, latestBeat: latestBeat, anchor: anchor, broken: true))
    }

    /// 从最后落键的一组音往前找。慢速分解和弦须同向、同时收尾，并至少分三次落键。
    private static func chainAnchorCutoff(
        _ buckets: [OnsetBucket], latestBeat: Double,
        anchor: (Int, Int, Int, Double, Double, Double), broken: Bool
    ) -> Double {
        var (anchorCount, anchorMinMidi, anchorMaxMidi, anchorMinStart, anchorMinEnd, anchorMaxEnd) = anchor
        let maxStep = broken ? brokenChordMaxStepBeats : rolledChordMaxStepBeats
        let maxSpread = broken ? brokenChordMaxSpreadBeats : rolledChordMaxSpreadBeats
        let maxSpan = broken ? brokenChordMaxSpanSemitones : maxHandSpanSemitones
        var cutoff = latestBeat - handAnchorWindowBeats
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
            if step > maxStep + beatEps || latestBeat - bMinStart > maxSpread + beatEps { break }

            let nextMinMidi = min(bMinMidi, anchorMinMidi)
            let nextMaxMidi = max(bMaxMidi, anchorMaxMidi)
            if nextMaxMidi - nextMinMidi > maxSpan { break }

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
            if (broken || step > rolledChordTightStepBeats + beatEps) && (!endsMatch || !sustainedTogether) { break }

            anchorCount += bLen
            anchorMinMidi = nextMinMidi
            anchorMaxMidi = nextMaxMidi
            anchorMinStart = bMinStart
            anchorMinEnd = nextMinEnd
            anchorMaxEnd = nextMaxEnd
            rollDir = nextRollDir
            totalStep += step
            if broken ? bucketIdx >= 1 : totalStep <= Double(bucketIdx + 1) * rolledChordTightStepBeats + beatEps {
                cutoff = anchorMinStart - beatEps
            }
        }

        return cutoff
    }

    /// 八度内可用一指弹新音，其余手指保留真正的长音，连奏时的短暂重叠不算。
    private static func canKeepHeldOctave(_ notes: [NoteEvent], pedalCovers: ((NoteEvent) -> Bool)? = nil) -> Bool {
        guard notes.count <= 3 else { return false }
        var earliest = Double.infinity, latest = -Double.infinity
        for n in notes {
            earliest = min(earliest, n.startBeat)
            latest = max(latest, n.startBeat)
        }
        var attacks = 0
        var needsFinger = false
        for n in notes {
            if n.startBeat >= latest - handAnchorWindowBeats {
                attacks += 1
            } else if n.startBeat > earliest + handAnchorWindowBeats || n.durationBeats < 0.8
                        || n.endBeat < latest + 0.15 - beatEps {
                return false
            } else if !(pedalCovers?(n) ?? false) {
                needsFinger = true
            }
        }
        return attacks == 1 && needsFinger
    }

    static func handNeedsRelief(_ sorted: [NoteEvent], allowHeldOctave: Bool = true,
                                pedalCovers: ((NoteEvent) -> Bool)? = nil) -> Bool {
        let len = sorted.count
        if len <= 1 { return false }
        let span = sorted[len - 1].midi - sorted[0].midi
        if len > maxHandPolyphony || span > maxHandSpanSemitones { return true }
        if span <= maxCrossBeatSpanSemitones { return false }
        if allowHeldOctave && span <= 12 && canKeepHeldOctave(sorted, pedalCovers: pedalCovers) { return false }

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
        let originalMin = dstMin, originalMax = dstMax
        let single = dst.count == 1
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

            // 连续接手多个音时，始终以接手前的位置判断距离，避免把快速经过音拉回远处。
            let gap = isSrcRight ? candidate.midi - originalMax : originalMin - candidate.midi
            if gap > maxRescueGapSemitones { break }
            if single {
                if gap >= 5, dst[0].durationBeats <= 0.25,
                   candidate.durationBeats >= (gap >= 8 ? 2 : 3) * dst[0].durationBeats { break }
                if gap >= 8 && !isSrcRight && candidate.midi > maxLeftRescueMidi { break }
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
        out: inout [NoteEvent],
        allowHeldOctave: Bool,
        pedalCovers: ((NoteEvent) -> Bool)? = nil
    ) {
        out.removeAll(keepingCapacity: true)
        let len = src.count
        if len == 0 { return }

        if !handNeedsRelief(src, allowHeldOctave: allowHeldOctave, pedalCovers: pedalCovers) {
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

        // 优先保留能多按几个键的低音和弦，避免较强的短音挤掉整组低音。
        if earlier.isEmpty, src[0].hand == .left, src.count > out.count + 1,
           src.allSatisfy({ $0.startBeat == src[0].startBeat }), !out.contains(where: { $0.id == src[0].id }) {
            let bass = src.prefix(maxHandPolyphony).prefix { $0.midi - src[0].midi <= maxHandSpanSemitones }
            if bass.count < src.count, bass.count > out.count, src[0].endBeat > src[bass.count].endBeat {
                out = Array(bass)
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

    /// 仅返回手指实际按住的音。踏板能延长声音，双手交错时也不强留跨拍八度。
    static func resolvePhysicalTwoHandNotes(
        activeNotes: [NoteEvent],
        outLeft: inout [NoteEvent],
        outRight: inout [NoteEvent],
        pedalActive: Bool = false,
        pedalCovers: ((NoteEvent) -> Bool)? = nil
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

        let allowHeldOctave = (pedalCovers != nil || !pedalActive)
            && (leftRaw.last?.midi ?? Int.min) < (rightRaw.first?.midi ?? Int.max)
        resolveSingleHandWholeChords(src: leftRaw, out: &outLeft, allowHeldOctave: allowHeldOctave, pedalCovers: pedalCovers)
        resolveSingleHandWholeChords(src: rightRaw, out: &outRight, allowHeldOctave: allowHeldOctave, pedalCovers: pedalCovers)
    }
}
