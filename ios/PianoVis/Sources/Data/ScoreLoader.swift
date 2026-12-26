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

        // Pass 2: Restore quiet accompaniment dyads / continuous 8th-note arpeggios
        // split across C4 by a pitch cutoff while the right hand holds a louder,
        // higher melody note. Keeps LH/RH practice views and 3D hands consistent.
        var out = result
        func setLeft(_ idx: Int) {
            if out[idx].hand != .left {
                out[idx] = out[idx].withHand(.left)
            }
        }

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
        var prevLeftBeat = -Double.infinity
        var prevLeftMaxEnd = -Double.infinity
        var prevLeftMaxMidi = Int.min
        var prevLeftVel = 0.0

        for group in groups {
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

            if !leftIdx.isEmpty && !rightIdx.isEmpty && topHeldMidi > Int.min {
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
                setLeft(idx)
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
                prevLeftBeat = beat
                prevLeftMaxEnd = maxEnd
                prevLeftMaxMidi = maxMidi
                prevLeftVel = velSum / Double(finalLeftCount)
            }
        }

        // Pass 3: Restore sustained LH open-octave/power-chord tops (rolled or simultaneous)
        // split across a pitch cutoff while RH moves far above (>= 11 semitones, or >= 10 with
        // a simultaneous octave+ upper voice) so RH physically cannot hold the note.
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

            // LH availability guard: no new LH attack before release, and earlier sustains stay within span/polyphony.
            var lhBusy = false
            let busyEnd = rEnd - rolledChordMaxEndDiffBeats - beatEps
            j = idx + 1
            while j < out.count && out[j].startBeat < busyEnd {
                if out[j].hand == .left && out[j].startBeat > rStart + handAnchorWindowBeats + beatEps {
                    lhBusy = true
                    break
                }
                j += 1
            }
            if lhBusy { continue }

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

            setLeft(idx)
            activeLhIdx.append(idx)
        }

        // Pass 4: Restore sustained mid-register arpeggio top notes split onto RH when they
        // immediately continue a preceding LH 8th-note arpeggio, LH stays idle throughout the
        // sustain, and RH plays >= 2 moving strictly-higher onset groups reaching far above.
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
            if !lhBusy {
                let busyEnd = rEnd - rolledChordMaxEndDiffBeats - beatEps
                j = idx + 1
                while j < out.count && out[j].startBeat < busyEnd {
                    if out[j].hand == .left && out[j].startBeat > rStart + handAnchorWindowBeats + beatEps {
                        lhBusy = true
                        break
                    }
                    j += 1
                }
            }
            if lhBusy { continue }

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

            setLeft(idx)
        }

        return out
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
