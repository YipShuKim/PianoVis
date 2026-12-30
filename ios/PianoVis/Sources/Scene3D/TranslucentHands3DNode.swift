import Foundation
import Metal
import SceneKit
import UIKit
import simd

// MARK: - Score-Level Hand & Fingering Planner

struct PlannedContact: Sendable {
    let id: String
    let midi: Int
    let startBeat: Double
    let durationBeats: Double
    let velocity: Double
    var hand: Hand
    var finger: Int
    let accidental: String?
    let isCrossover: Bool?
    let detuneCents: Double?
    var release: Double
    var reassigned: Bool

    init(note: NoteEvent, hand: Hand, release: Double, reassigned: Bool = false) {
        self.id = note.id
        self.midi = note.midi
        self.startBeat = note.startBeat
        self.durationBeats = note.durationBeats
        self.velocity = note.velocity
        self.hand = hand
        self.finger = note.finger
        self.accidental = note.accidental
        self.isCrossover = note.isCrossover
        self.detuneCents = note.detuneCents
        self.release = release
        self.reassigned = reassigned
    }

    func contactEnd(_ mode: HandPracticeMode) -> Double {
        mode == .both ? release : min(release, endBeat)
    }

    var event: NoteEvent {
        NoteEvent(id: id, midi: midi, startBeat: startBeat, durationBeats: durationBeats,
                  velocity: velocity, hand: hand, finger: finger, accidental: accidental,
                  isCrossover: isCrossover, detuneCents: detuneCents)
    }

    var endBeat: Double {
        startBeat + durationBeats
    }

    func reattackPhase(to next: PlannedContact, attackBeat: Double, currentBeat: Double, bpm: Double) -> Float? {
        let gap = attackBeat - release
        guard midi == next.midi, id != next.id, gap > HandReach.beatEps,
              gap <= 0.35 * bpm / 60 + HandReach.beatEps, currentBeat >= release - HandReach.beatEps,
              currentBeat < attackBeat else { return nil }
        return Float(max(0, min(1, (currentBeat - release) / max(1e-4, gap))))
    }
}

struct PlannedHandPose: Sendable {
    var beat: Double
    var notes: [PlannedContact]
    var x: Float
    var spread: Float
    var blackShift: Float
    var travel: Double
    var clearBy: Double?
    var pedalRelaxed: Bool = false
}

struct PlannedSongHands: Sendable {
    let leftPoses: [PlannedHandPose]
    let rightPoses: [PlannedHandPose]
    let displayNotes: [NoteEvent]
}

// 每个琴键只能有一次实际触键。两手交接时，后起的音符接管该键。
struct HandContactFrame {
    private(set) var notes: [NoteEvent] = []
    private(set) var contactIds: [Int: String] = [:]

    mutating func add(_ note: NoteEvent) {
        if contactIds[note.midi] != nil, let i = notes.firstIndex(where: { $0.midi == note.midi }) {
            guard notes[i].startBeat < note.startBeat else { return }
            notes[i] = note
        } else {
            notes.append(note)
        }
        contactIds[note.midi] = note.id
    }
}

enum HandPlanner {
    // Anatomical non-crossing lateral reach windows from wrist in white-key widths (RH; mirrored for LH).
    static let reachMin: [Float] = [0, -3.55, -1.55, -0.65, 0.35, 1.35]
    static let reachMax: [Float] = [0, -0.85, 0.15, 1.05, 2.15, 3.15]
    static let maxPalmSpreadX: Float = 1.24

    static let fingerSpreadX: [Float] = [
        0.0,
        -2.55 * PianoStageMetrics.whiteKeyPitch,
        -0.95 * PianoStageMetrics.whiteKeyPitch,
        0.15 * PianoStageMetrics.whiteKeyPitch,
        1.15 * PianoStageMetrics.whiteKeyPitch,
        2.05 * PianoStageMetrics.whiteKeyPitch,
    ]

    private static let leftFingerings: [[[Int]]] = buildFingeringsByCount(hand: .left)
    private static let rightFingerings: [[[Int]]] = buildFingeringsByCount(hand: .right)

    private struct PlanCacheKey: Hashable {
        let songId: String
        let mode: HandPracticeMode
    }

    private final class PlanCacheBox: @unchecked Sendable {
        let lock = NSLock()
        var plansByKey: [PlanCacheKey: PlannedSongHands] = [:]
        var keyOrder: [PlanCacheKey] = []
        let maxPlanEntries = 48
    }

    private static let cacheBox = PlanCacheBox()

    private static func buildFingeringsByCount(hand: Hand) -> [[[Int]]] {
        var groups = Array(repeating: [[Int]](), count: 6)
        for mask in 1..<32 {
            var fingers: [Int] = []
            for f in 1...5 where (mask & (1 << (f - 1))) != 0 {
                fingers.append(f)
            }
            if hand == .left {
                fingers.reverse()
            }
            groups[fingers.count].append(fingers)
        }
        return groups
    }

    // 由右手连续快速折返八度的密度决定是否提前换手，导入的乐谱也按同样的规则处理。
    static func hasConcertFingering(_ notes: [NoteEvent]) -> Bool {
        guard notes.count >= 400 else { return false }
        var steps = 0, leaps = 0, returns = 0
        var previous: NoteEvent?
        var priorMidi: Int?
        for note in notes where note.hand == .right {
            if let previous {
                let gap = note.startBeat - previous.startBeat
                if gap > 0.005 {
                    steps += 1
                    if gap <= 0.35, abs(note.midi - previous.midi) >= 12 {
                        leaps += 1
                        if priorMidi == note.midi { returns += 1 }
                    }
                }
            }
            priorMidi = previous?.midi
            previous = note
        }
        return steps >= 100 && leaps * 10 >= steps * 3 && returns >= 180
    }

    static func smoothstep(_ x: Double, _ minEdge: Double, _ maxEdge: Double) -> Double {
        if x <= minEdge { return 0.0 }
        if x >= maxEdge { return 1.0 }
        let t = (x - minEdge) / (maxEdge - minEdge)
        return t * t * (3.0 - 2.0 * t)
    }

    static func smoothstepFloat(_ x: Float, _ minEdge: Float, _ maxEdge: Float) -> Float {
        if x <= minEdge { return 0.0 }
        if x >= maxEdge { return 1.0 }
        let t = (x - minEdge) / (maxEdge - minEdge)
        return t * t * (3.0 - 2.0 * t)
    }

    private static func signInt(_ value: Int) -> Int {
        value > 0 ? 1 : (value < 0 ? -1 : 0)
    }

    static func computeAndCachePlan(
        songId: String,
        bpm: Double,
        notes: [NoteEvent],
        pedalEvents: [PedalEvent],
        mode: HandPracticeMode
    ) -> PlannedSongHands {
        let plan = computePlannedHands(
            songId: songId,
            bpm: bpm,
            notes: notes,
            pedalEvents: pedalEvents,
            mode: mode
        )
        let key = PlanCacheKey(songId: songId, mode: mode)
        cacheBox.lock.lock()
        cacheBox.plansByKey[key] = plan
        if let idx = cacheBox.keyOrder.firstIndex(of: key) {
            cacheBox.keyOrder.remove(at: idx)
        }
        cacheBox.keyOrder.append(key)
        while cacheBox.keyOrder.count > cacheBox.maxPlanEntries {
            let evicted = cacheBox.keyOrder.removeFirst()
            cacheBox.plansByKey.removeValue(forKey: evicted)
        }
        cacheBox.lock.unlock()
        return plan
    }

    static func plannedHands(for song: SongDefinition, mode: HandPracticeMode) -> PlannedSongHands {
        let key = PlanCacheKey(songId: song.id, mode: mode)
        cacheBox.lock.lock()
        if let cached = cacheBox.plansByKey[key] {
            cacheBox.lock.unlock()
            return cached
        }
        cacheBox.lock.unlock()

        let plan = computePlannedHands(
            songId: song.id,
            bpm: song.meta.bpm,
            notes: song.notes,
            pedalEvents: song.pedalEvents,
            mode: mode
        )
        cacheBox.lock.lock()
        cacheBox.plansByKey[key] = plan
        if let idx = cacheBox.keyOrder.firstIndex(of: key) {
            cacheBox.keyOrder.remove(at: idx)
        }
        cacheBox.keyOrder.append(key)
        while cacheBox.keyOrder.count > cacheBox.maxPlanEntries {
            let evicted = cacheBox.keyOrder.removeFirst()
            cacheBox.plansByKey.removeValue(forKey: evicted)
        }
        cacheBox.lock.unlock()
        return plan
    }

    static func computePlannedHands(
        songId: String,
        bpm: Double,
        notes allNotes: [NoteEvent],
        pedalEvents: [PedalEvent],
        mode: HandPracticeMode
    ) -> PlannedSongHands {
        var filteredNotes: [NoteEvent]
        switch mode {
        case .both:
            filteredNotes = allNotes
        case .left:
            filteredNotes = allNotes.filter { $0.hand == .left }
        case .right:
            filteredNotes = allNotes.filter { $0.hand == .right }
        }

        if filteredNotes.indices.dropFirst().contains(where: { filteredNotes[$0].startBeat < filteredNotes[$0 - 1].startBeat }) {
            filteredNotes.sort { $0.startBeat < $1.startBeat }
        }
        var beatSet = Set<Double>()
        beatSet.reserveCapacity(filteredNotes.count * 2)
        for note in filteredNotes {
            beatSet.insert(note.startBeat)
            beatSet.insert(note.endBeat)
        }
        let sortedBeats = beatSet.sorted()

        var leftPoses: [PlannedHandPose] = []
        var rightPoses: [PlannedHandPose] = []
        var resolvedLeft: [NoteEvent] = []
        var resolvedRight: [NoteEvent] = []
        var active: [NoteEvent] = []
        var keptActive = Set<String>()
        var rescuedHandById: [String: Hand] = [:]
        var effectiveActive: [NoteEvent] = []

        var cursor = 0
        var pedal = 0
        var lastBeat = -Double.infinity
        for beat in sortedBeats where beat - lastBeat > HandReach.beatEps {
            lastBeat = beat
            while pedal < pedalEvents.count && pedalEvents[pedal].endBeat <= beat { pedal += 1 }
            let first = cursor
            while cursor < filteredNotes.count && filteredNotes[cursor].startBeat <= beat + 1e-6 {
                active.append(filteredNotes[cursor])
                cursor += 1
            }
            var idx = active.count - 1
            while idx >= 0 {
                if active[idx].endBeat <= beat + 1e-6 {
                    rescuedHandById.removeValue(forKey: active[idx].id)
                    active.remove(at: idx)
                }
                idx -= 1
            }
            if mode == .both && first < cursor {
                let last = filteredNotes[first].hand == .left ? rightPoses.last : leftPoses.last
                HandReach.keepShortRepeat(beat: beat, notes: filteredNotes, first: first, cursor: cursor,
                                          active: active, last: last, rescuedHandById: &rescuedHandById)
            }
            effectiveActive.removeAll(keepingCapacity: true)
            for note in active {
                if let overrideHand = rescuedHandById[note.id], overrideHand != note.hand {
                    effectiveActive.append(note.withHand(overrideHand))
                } else {
                    effectiveActive.append(note)
                }
            }
            let pedalCovers: ((NoteEvent) -> Bool)? = pedal < pedalEvents.count && pedalEvents[pedal].startBeat <= beat ? { held in
                let lift = pedalEvents[pedal].endBeat
                if held.endBeat <= lift + HandReach.beatEps { return true }
                // 抬踏板前同手必须重击或跨出八度时，旧音可先交给当前踏板。
                for j in cursor..<filteredNotes.count {
                    let note = filteredNotes[j]
                    if note.startBeat >= lift - HandReach.beatEps { break }
                    if note.hand == held.hand && (note.midi == held.midi || abs(note.midi - held.midi) > 12) { return true }
                }
                return false
            } : nil
            HandReach.resolvePhysicalTwoHandNotes(
                activeNotes: effectiveActive,
                outLeft: &resolvedLeft,
                outRight: &resolvedRight,
                pedalCovers: pedalCovers
            )
            if mode == .left { resolvedRight.removeAll(keepingCapacity: true) }
            if mode == .right { resolvedLeft.removeAll(keepingCapacity: true) }
            keptActive.removeAll(keepingCapacity: true)
            for note in resolvedLeft {
                keptActive.insert(note.id)
                if note.hand != .left {
                    rescuedHandById[note.id] = .left
                }
            }
            for note in resolvedRight {
                keptActive.insert(note.id)
                if note.hand != .right {
                    rescuedHandById[note.id] = .right
                }
            }
            var pruneIdx = active.count - 1
            while pruneIdx >= 0 {
                if !keptActive.contains(active[pruneIdx].id) {
                    rescuedHandById.removeValue(forKey: active[pruneIdx].id)
                    active.remove(at: pruneIdx)
                }
                pruneIdx -= 1
            }
            addPose(poses: &leftPoses, hand: .left, notes: resolvedLeft, beat: beat)
            addPose(poses: &rightPoses, hand: .right, notes: resolvedRight, beat: beat)
        }

        let concertFingering = hasConcertFingering(allNotes)
        planFingers(
            poses: &leftPoses,
            hand: .left,
            sign: -1,
            concertFingering: concertFingering,
            bpm: bpm,
            pedalEvents: pedalEvents,
            otherPoses: &rightPoses
        )
        planFingers(
            poses: &rightPoses,
            hand: .right,
            sign: 1,
            concertFingering: concertFingering,
            bpm: bpm,
            pedalEvents: pedalEvents,
            otherPoses: &leftPoses
        )

        if concertFingering && mode == .both {
            planHandOffs(poses: &leftPoses, other: rightPoses, sign: -1)
            planHandOffs(poses: &rightPoses, other: leftPoses, sign: 1)
        }

        smoothDepth(&leftPoses, bpm: bpm)
        smoothDepth(&rightPoses, bpm: bpm)
        relaxPedalledHolds(poses: &leftPoses, bpm: bpm, pedalEvents: pedalEvents)
        relaxPedalledHolds(poses: &rightPoses, bpm: bpm, pedalEvents: pedalEvents)

        var attacks: [String: Int] = [:]
        var assignedHands: [String: Hand] = [:]
        attacks.reserveCapacity(allNotes.count)

        let rigPairs: [(Hand, [PlannedHandPose])] = [(.left, leftPoses), (.right, rightPoses)]
        for (rigHand, rigPoses) in rigPairs {
            for pose in rigPoses {
                for note in pose.notes where abs(note.startBeat - pose.beat) < 1e-6 {
                    attacks[note.id] = note.finger
                    assignedHands[note.id] = rigHand
                }
            }
            for pi in 0..<rigPoses.count {
                let pose = rigPoses[pi]
                if pose.notes.count < 3 { continue }
                let ns = pose.notes
                if ns[ns.count - 1].midi - ns[0].midi > 14 { continue }
                var minStart = Double.infinity
                var maxStart = -Double.infinity
                var minEnd = Double.infinity
                var maxEnd = -Double.infinity
                for note in ns {
                    if note.startBeat < minStart { minStart = note.startBeat }
                    if note.startBeat > maxStart { maxStart = note.startBeat }
                    let endVal = note.endBeat
                    if endVal < minEnd { minEnd = endVal }
                    if endVal > maxEnd { maxEnd = endVal }
                }
                let spread = maxStart - minStart
                if spread >= 0.015 - 1e-6
                    && spread <= 0.32 + 1e-6
                    && maxEnd - minEnd <= 0.30 + 1e-6
                    && abs(maxStart - pose.beat) < 1e-6 {
                    let isRight = rigHand == .right
                    var alreadyMonotonic = true
                    for m in 1..<ns.count {
                        let fPrev = attacks[ns[m - 1].id] ?? ns[m - 1].finger
                        let fCur = attacks[ns[m].id] ?? ns[m].finger
                        if isRight ? (fCur <= fPrev) : (fCur >= fPrev) {
                            alreadyMonotonic = false
                            break
                        }
                    }
                    if !alreadyMonotonic {
                        let prevPose = pi > 0 ? rigPoses[pi - 1] : nil
                        let droppedPrev: [PlannedContact] = prevPose?.notes.filter { pn in
                            !ns.contains(where: { $0.id == pn.id })
                        } ?? []
                        if droppedPrev.isEmpty {
                            for note in ns {
                                attacks[note.id] = note.finger
                            }
                        } else {
                            let boundF: Int
                            if isRight {
                                boundF = droppedPrev.map { attacks[$0.id] ?? $0.finger }.max() ?? 1
                            } else {
                                boundF = droppedPrev.map { attacks[$0.id] ?? $0.finger }.min() ?? 5
                            }
                            let fitsAfterDropped = isRight ? (boundF + ns.count <= 5) : (boundF - ns.count >= 1)
                            if fitsAfterDropped {
                                for m in 0..<ns.count {
                                    let fAssign = isRight ? (boundF + 1 + m) : (boundF - 1 - m)
                                    attacks[ns[m].id] = fAssign
                                }
                            } else if let prevPose {
                                var unionMap: [String: PlannedContact] = [:]
                                for pn in prevPose.notes { unionMap[pn.id] = pn }
                                for cn in ns { unionMap[cn.id] = cn }
                                let union = unionMap.values.sorted { $0.midi < $1.midi }
                                if union.count <= 5 {
                                    for m in 0..<union.count {
                                        let fAssign = isRight ? (1 + m) : (5 - m)
                                        attacks[union[m].id] = fAssign
                                    }
                                } else {
                                    for note in ns {
                                        attacks[note.id] = note.finger
                                    }
                                }
                            } else {
                                for note in ns {
                                    attacks[note.id] = note.finger
                                }
                            }
                        }
                    }
                }
            }
        }

        let displayNotes: [NoteEvent] = allNotes.map { note in
            let plannedFinger = attacks[note.id]
            let plannedHand = assignedHands[note.id] ?? note.hand
            if let finger = plannedFinger, finger != note.finger || plannedHand != note.hand {
                return NoteEvent(
                    id: note.id,
                    midi: note.midi,
                    startBeat: note.startBeat,
                    durationBeats: note.durationBeats,
                    velocity: note.velocity,
                    hand: plannedHand,
                    finger: finger,
                    accidental: note.accidental,
                    isCrossover: note.isCrossover,
                    detuneCents: note.detuneCents
                )
            }
            return note
        }

        return PlannedSongHands(
            leftPoses: leftPoses,
            rightPoses: rightPoses,
            displayNotes: displayNotes
        )
    }

    // 两次黑键之间的单个白键可以在稍深处弹奏，避免手腕先退出再立即前伸。
    static func smoothDepth(_ poses: inout [PlannedHandPose], bpm: Double) {
        for i in poses.indices.dropFirst().dropLast() {
            let prev = poses[i - 1], cur = poses[i], next = poses[i + 1]
            guard cur.notes.count == 1, let n = cur.notes.first, n.finger != 1,
                  !PianoStageMetrics.keySpec(for: n.midi).isBlack,
                  n.finger == 5 || ![2, 7, 9].contains(n.midi % 12),
                  prev.notes.contains(where: { PianoStageMetrics.keySpec(for: $0.midi).isBlack }),
                  next.notes.contains(where: { PianoStageMetrics.keySpec(for: $0.midi).isBlack }),
                  cur.beat - (prev.notes.map(\.release).max() ?? prev.beat) <= 0.65 * bpm / 60,
                  next.beat - n.release <= 0.65 * bpm / 60 else { continue }
            // 白键保留指腹与邻近黑键的间距，小指可以随腕部向里多移一些。
            let depth = max(prev.blackShift, next.blackShift)
            poses[i].blackShift = max(n.finger == 5 ? -0.24 : -0.16, depth)
        }
    }

    private static func addPose(
        poses: inout [PlannedHandPose],
        hand: Hand,
        notes: [NoteEvent],
        beat: Double
    ) {
        if !poses.isEmpty {
            let lastIdx = poses.count - 1
            for i in 0..<poses[lastIdx].notes.count {
                let existingId = poses[lastIdx].notes[i].id
                if !notes.contains(where: { $0.id == existingId }) {
                    poses[lastIdx].notes[i].release = min(poses[lastIdx].notes[i].release, beat)
                }
            }
            let allRetained = notes.allSatisfy { note in
                poses[lastIdx].notes.contains(where: { old in
                    old.id == note.id && old.release > beat + 1e-6
                })
            }
            if allRetained { return }
        }
        if notes.isEmpty { return }
        let contacts = notes.map { PlannedContact(note: $0, hand: hand, release: $0.endBeat) }
        poses.append(PlannedHandPose(
            beat: beat,
            notes: contacts,
            x: 0,
            spread: 1,
            blackShift: 0,
            travel: 0,
            clearBy: nil
        ))
    }

    // MARK: - Inner Voice Separation (#100)

    private final class SplitPathNode {
        let leftIds: Set<String>
        let cost: Double
        let movedIds: [String]
        let prev: SplitPathNode?

        init(leftIds: Set<String>, cost: Double, movedIds: [String], prev: SplitPathNode?) {
            self.leftIds = leftIds
            self.cost = cost
            self.movedIds = movedIds
            self.prev = prev
        }
    }

    /// Separates close two-hand chord crossings divided by voice instead of reach.
    /// Plans on actual contacts and never transfers a key while it is held.
    private static func separateInnerVoices(
        left: inout [PlannedHandPose],
        right: inout [PlannedHandPose]
    ) {
        var contactsById: [String: PlannedContact] = [:]
        var insertionOrder: [String] = []
        for poses in [left, right] {
            for pose in poses {
                for note in pose.notes {
                    if contactsById[note.id] == nil {
                        insertionOrder.append(note.id)
                    }
                    contactsById[note.id] = note
                }
            }
        }
        var orderedEntries: [(index: Int, contact: PlannedContact)] = []
        orderedEntries.reserveCapacity(insertionOrder.count)
        for (idx, id) in insertionOrder.enumerated() {
            if let contact = contactsById[id] {
                orderedEntries.append((idx, contact))
            }
        }
        orderedEntries.sort { lhs, rhs in
            if lhs.contact.startBeat != rhs.contact.startBeat {
                return lhs.contact.startBeat < rhs.contact.startBeat
            }
            return lhs.index < rhs.index
        }
        let notes = orderedEntries.map(\.contact)

        var candidates = Set<String>()
        var active: [PlannedContact] = []
        for note in notes {
            active.removeAll { $0.release <= note.startBeat + 1e-6 }
            for other in active {
                if note.hand == other.hand
                    || (note.isCrossover ?? false)
                    || (other.isCrossover ?? false) {
                    continue
                }
                let overlap = note.hand == .left ? (note.midi - other.midi) : (other.midi - note.midi)
                if overlap > 0 && overlap <= HandReach.maxHandSpanSemitones {
                    candidates.insert(note.id)
                    candidates.insert(other.id)
                }
            }
            active.append(note)
        }
        if candidates.isEmpty { return }

        // Keep the thumb passage of rapid solo lines intact.
        for poses in [left, right] {
            let single: [PlannedContact?] = poses.map { pose in
                let fresh = pose.notes.filter { $0.startBeat == pose.beat }
                return fresh.count == 1 ? fresh[0] : nil
            }
            for (i, maybeNote) in single.enumerated() {
                guard let note = maybeNote,
                      note.durationBeats >= 0.08,
                      note.durationBeats <= 0.5 else { continue }
                let prev = i > 0 ? single[i - 1] : nil
                let nextSingle = i + 1 < single.count ? single[i + 1] : nil
                func isLeap(_ other: PlannedContact?) -> Bool {
                    guard let other else { return false }
                    return abs(other.startBeat - note.startBeat) <= 0.3
                        && abs(other.midi - note.midi) >= 5
                }
                if let prev,
                   note.startBeat - prev.startBeat <= 0.2,
                   isLeap(prev) || isLeap(nextSingle) {
                    candidates.remove(note.id)
                }
            }
        }
        if candidates.isEmpty { return }

        var paths: [SplitPathNode] = [SplitPathNode(leftIds: [], cost: 0, movedIds: [], prev: nil)]
        active.removeAll(keepingCapacity: true)
        var i = 0
        while i < notes.count {
            let beat = notes[i].startBeat
            active.removeAll { $0.release <= beat + 1e-6 }
            while i < notes.count && notes[i].startBeat <= beat + 1e-6 {
                active.append(notes[i])
                i += 1
            }
            if !active.contains(where: { candidates.contains($0.id) }) { continue }
            active.sort { lhs, rhs in
                if lhs.midi != rhs.midi { return lhs.midi < rhs.midi }
                return lhs.id < rhs.id
            }
            let original = active.filter { $0.hand == .left }
            let held = active.filter { candidates.contains($0.id) && $0.startBeat < beat - 1e-6 }
            var nextPaths: [SplitPathNode] = []

            func consider(_ leftGroup: [PlannedContact], basePenalty: Double) {
                let leftSet = Set(leftGroup.map(\.id))
                let moved = active.filter { leftSet.contains($0.id) != ($0.hand == .left) }
                if moved.contains(where: { !candidates.contains($0.id) }) { return }
                var penalty = basePenalty
                if !moved.isEmpty {
                    let rightGroup = active.filter { !leftSet.contains($0.id) }
                    for group in [leftGroup, rightGroup] {
                        if group.count > 5 { return }
                        if group.count >= 2 {
                            for j in 1..<group.count where group[j].midi == group[j - 1].midi {
                                return
                            }
                            let span = group[group.count - 1].midi - group[0].midi
                            if span > HandReach.maxHandSpanSemitones { return }
                            penalty += 0.025 * Double(span * span)
                        }
                    }
                }
                guard let prev = paths.first(where: { path in
                    held.allSatisfy { path.leftIds.contains($0.id) == leftSet.contains($0.id) }
                }) else { return }
                let fresh = moved.filter { $0.startBeat >= beat - 1e-6 }.map(\.id)
                nextPaths.append(SplitPathNode(
                    leftIds: leftSet,
                    cost: prev.cost + penalty + Double(fresh.count) * 4.0,
                    movedIds: fresh,
                    prev: prev
                ))
            }

            let firstRightMidi = active.first(where: { $0.hand == .right })?.midi
            let lastLeftMidi = original.last?.midi
            let gap: Double = (firstRightMidi != nil && lastLeftMidi != nil)
                ? Double(firstRightMidi! - lastLeftMidi!)
                : .infinity

            let passingOctave = active.count >= 4
                && active[0].hand == active[active.count - 1].hand
                && active[active.count - 1].midi - active[0].midi == 12
                && active[0].durationBeats <= 0.14
                && active[active.count - 1].durationBeats <= 0.14

            let firstLeftMidi = original.first?.midi
            let lastRightMidi = active.last(where: { $0.hand == .right })?.midi
            let innerGap: Double = (firstLeftMidi != nil && lastRightMidi != nil)
                ? Double(firstLeftMidi! - lastRightMidi!)
                : .infinity

            let sustained = active.contains(where: { $0.durationBeats >= 0.25 })
            let crowded = gap < 0
                && !passingOctave
                && sustained
                && (innerGap <= 0 || active.count >= 4 || (innerGap <= 3 && !held.isEmpty))

            consider(original, basePenalty: crowded ? 60.0 : 0.0)
            for cut in 0...active.count {
                let subset = Array(active[0..<cut])
                if cut == original.count && zip(subset, original).allSatisfy({ $0.id == $1.id }) {
                    continue
                }
                let merge = (cut == 0 || cut == active.count)
                    && !original.isEmpty
                    && original.count < active.count
                consider(subset, basePenalty: merge ? 18.0 : 0.0)
            }
            nextPaths.sort { $0.cost < $1.cost }
            if nextPaths.isEmpty { return }
            paths = nextPaths
        }

        var movedIds = Set<String>()
        var walk: SplitPathNode? = paths.first
        while let node = walk {
            for id in node.movedIds {
                movedIds.insert(id)
            }
            walk = node.prev
        }
        if movedIds.isEmpty { return }

        func rebuild(poses: inout [PlannedHandPose], hand: Hand) {
            var onsets: [Double: PlannedHandPose] = [:]
            for pose in poses {
                onsets[pose.beat] = pose
            }
            let part = notes.filter { ($0.hand == hand) != movedIds.contains($0.id) }
            poses.removeAll(keepingCapacity: true)
            var running: [PlannedContact] = []
            var idx = 0
            while idx < part.count {
                let beat = part[idx].startBeat
                running.removeAll { $0.release <= beat + 1e-6 }
                while idx < part.count && part[idx].startBeat <= beat + 1e-6 {
                    running.append(part[idx])
                    idx += 1
                }
                running.sort { lhs, rhs in
                    if lhs.midi != rhs.midi { return lhs.midi < rhs.midi }
                    return lhs.id < rhs.id
                }
                let existing = onsets[beat]
                let mappedNotes = running.map { contact -> PlannedContact in
                    var copy = contact
                    copy.hand = hand
                    copy.reassigned = movedIds.contains(contact.id)
                    return copy
                }
                poses.append(PlannedHandPose(
                    beat: beat,
                    notes: mappedNotes,
                    x: existing?.x ?? 0,
                    spread: existing?.spread ?? 1,
                    blackShift: existing?.blackShift ?? 0,
                    travel: existing?.travel ?? 0,
                    clearBy: existing?.clearBy
                ))
            }
        }

        rebuild(poses: &left, hand: .left)
        rebuild(poses: &right, hand: .right)
    }

    // MARK: - Phrase Fingering Hints (#96 + #100)

    private static func phraseFingers(
        poses: [PlannedHandPose],
        attackIndex: [Int],
        sign: Int,
        bpm: Double
    ) -> [String: Int] {
        var hints: [String: Int] = [:]
        let attacks: [PlannedContact?] = poses.enumerated().map { idx, pose in
            let ai = attackIndex[idx]
            return (ai >= 0 && ai < pose.notes.count) ? pose.notes[ai] : nil
        }

        func pitch(_ idx: Int) -> Double {
            guard idx >= 0 && idx < attacks.count, let attack = attacks[idx] else { return .nan }
            return Double(attack.midi)
        }
        func step(_ idx: Int) -> Double {
            pitch(idx + 1) - pitch(idx)
        }
        func repeatStep(_ idx: Int) -> Bool {
            guard idx + 1 < poses.count else { return false }
            let dt = poses[idx + 1].beat - poses[idx].beat
            return rapid(idx) || (abs(dt * 3 - 1) < 0.001 && dt * 60 <= 0.22 * bpm)
        }
        func rapid(_ idx: Int) -> Bool {
            idx >= 0 && idx + 1 < poses.count
                && (poses[idx + 1].beat - poses[idx].beat) * 60.0 <= 0.18 * bpm
        }
        func fast(_ idx: Int) -> Bool {
            rapid(idx) && poses[idx + 1].beat - poses[idx].beat <= 0.28
        }
        func suggest(_ start: Int, _ digits: [Int]) {
            for (j, finger) in digits.enumerated() {
                let target = start + j
                if target >= 0 && target < attacks.count, let attack = attacks[target] {
                    hints[attack.id] = finger
                }
            }
        }

        // 整段单声部都在白键上时，按白键间距确定五指位。
        let singleWhite = poses.count >= 8 && poses.indices.allSatisfy {
            poses[$0].notes.count == 1 && attacks[$0] != nil && !PianoStageMetrics.keySpec(for: poses[$0].notes[0].midi).isBlack
        }
        let keys = singleWhite ? poses.map { Int((PianoStageMetrics.keySpec(for: $0.notes[0].midi).x / PianoStageMetrics.whiteKeyPitch + 0.5).rounded()) } : []
        if singleWhite, let low = keys.min(), let high = keys.max(),
           poses.indices.dropFirst().allSatisfy({ poses[$0].beat - poses[$0 - 1].beat >= 0.49 }) {
            let octaveTurns = sign > 0 && high - low == 7 && keys.indices.allSatisfy { i in
                keys[i] - low <= 4 || (keys[i] == high && i > 0 && i + 1 < keys.count && keys[i - 1] == low && keys[i + 1] == low)
            }
            if high - low == 4 || octaveTurns {
                suggest(0, keys.map { sign > 0 ? min(5, 1 + $0 - low) : 5 - ($0 - low) })
                return hints
            }
            if sign < 0 {
                for k in 0..<(keys.count - 2) {
                    guard (k == 0 || poses[k].beat - poses[k - 1].beat >= 1),
                          (k + 3 == keys.count || poses[k + 3].beat - poses[k + 2].beat >= 1),
                          poses[k + 2].beat - poses[k].beat == 1 else { continue }
                    let span = keys[k + 2] - keys[k], mid = keys[k + 1] - keys[k]
                    if (span == 4 && mid == 2) || (span == 5 && (2...3).contains(mid)) {
                        suggest(k, [5, mid == 2 ? 3 : 2, 1])
                    }
                }
            }
        }

        var i = 0
        while i < poses.count {
            defer { i += 1 }
            guard let note = attacks[i] else { continue }

            // Recurrent bass and treble anchors, including detached eighths.
            let stepI = step(i)
            if abs(stepI) >= 7
                && stepI == -step(i + 1)
                && poses[i].notes.count == 1
                && i + 2 < poses.count
                && poses[i + 1].notes.count == 1
                && poses[i + 2].beat - poses[i].beat <= 1.05 {
                func between(_ p: Double, _ a: Double, _ b: Double) -> Bool {
                    p.isFinite && (p - a) * (p - b) < 0.0
                }
                let anchorInFiveFinger = abs(stepI) < 9.0
                    && (between(pitch(i - 1), pitch(i), pitch(i + 1)) || between(pitch(i + 3), pitch(i), pitch(i + 1)))
                let inner = (abs(stepI) < 9.0 && !anchorInFiveFinger) ? 2 : 1
                suggest(i, stepI * Double(sign) > 0 ? [inner, 5, inner] : [5, inner, 5])
            }

            // Classic left-hand Alberti bass (low - high - mid - high): 5-1-3-1 or 5-1-2-1.
            if sign < 0
                && i + 3 < poses.count
                && (0...3).allSatisfy({ poses[i + $0].notes.count == 1 && attacks[i + $0] != nil })
                && (0...2).allSatisfy({ poses[i + $0 + 1].beat - poses[i + $0].beat <= 0.55 })
                && pitch(i + 1) == pitch(i + 3)
                && pitch(i) < pitch(i + 2)
                && pitch(i + 2) < pitch(i + 1)
                && pitch(i + 1) - pitch(i) >= 5.0
                && pitch(i + 1) - pitch(i) <= 12.0 {
                let upperGap = pitch(i + 1) - pitch(i + 2)
                let highBlack = PianoStageMetrics.keySpec(for: Int(pitch(i + 1))).isBlack
                let top = highBlack && pitch(i + 1) - pitch(i) <= 5 ? 2 : 1
                let middle = top == 2 ? (upperGap <= 2 ? 3 : 4)
                    : (upperGap <= 2 || (pitch(i + 2) - pitch(i) == 5 && upperGap <= 4) ? 2 : 3)
                var last = 1
                if highBlack && pitch(i + 4).isFinite {
                    let nextWhite = !PianoStageMetrics.keySpec(for: Int(pitch(i + 4))).isBlack
                    let midWhite = !PianoStageMetrics.keySpec(for: Int(pitch(i + 2))).isBlack
                    let gap = abs(pitch(i + 4) - pitch(i + 1))
                    if (upperGap <= 5 && gap <= 5 && (midWhite || nextWhite)) || (!rapid(i) && nextWhite && gap <= 3) { last = 2 }
                }
                suggest(i, [5, top, middle, last])
                i += 3
                continue
            }

            if stepI == 0 && repeatStep(i) {
                var end = i + 1
                while step(end) == 0 && repeatStep(end) {
                    end += 1
                }
                let count = end - i + 1
                if count >= 3 {
                    let prevGrouped = i > 0 && step(i - 1) == 0 && poses[i].beat - poses[i - 1].beat <= 0.55
                    let nextGrouped = end + 1 < poses.count && step(end) == 0 && poses[end + 1].beat - poses[end].beat <= 0.55
                    let grouped = poses[i].notes.count > 1 || prevGrouped || nextGrouped
                    let fourPerBeat = count % 4 == 0 && abs(poses[i + 1].beat - poses[i].beat - 0.25) < 0.001
                    let nearWhite = [i - 1, end + 1].contains { k in
                        poses.indices.contains(k) && poses[k].notes.contains { abs($0.midi - note.midi) <= 4 && !PianoStageMetrics.keySpec(for: $0.midi).isBlack }
                    }
                    let rotation = PianoStageMetrics.keySpec(for: note.midi).isBlack && nearWhite
                        ? [4, 3, 2] : (count % 3 == 0 && !grouped && !fourPerBeat ? [3, 2, 1] : [4, 3, 2, 1])
                    var rotIndex = 0
                    for k in i...end {
                        if rotation[rotIndex] == 1
                            && poses[k].notes.contains(where: { (note.midi - $0.midi) * sign > 0 }) {
                            rotIndex = 0
                        }
                        if let ak = attacks[k] {
                            hints[ak.id] = rotation[rotIndex]
                        }
                        rotIndex = (rotIndex + 1) % rotation.count
                    }
                    i = end
                    continue
                }
            }

            if !fast(i) { continue }

            // Interleaved chromatic descent: retain outer voice under 5/4.
            if sign == 1 && pitch(i) - pitch(i + 2) == 1 && pitch(i + 2) - pitch(i + 4) == 1 {
                var end = i
                while fast(end)
                    && step(end) <= -3
                    && step(end) >= -12
                    && (end == i || (fast(end - 1) && pitch(end - 2) - pitch(end) == 1)) {
                    end += 2
                }
                if end - i >= 6 {
                    var outer = 5
                    var k = i
                    while k < end {
                        let span = -step(k)
                        if pitch(k + 1) == pitch(k - 1) && span >= 7 {
                            outer = 5
                        }
                        let innerFinger = (span >= 8 || (span >= 6 && pitch(k + 1) < pitch(k - 1))) ? 1 : 2
                        suggest(k, [outer, innerFinger])
                        if outer == 5 {
                            outer = 4
                        } else if outer == 4 && -step(k + 2) <= 3 {
                            outer = 3
                        } else {
                            outer = 5
                        }
                        k += 2
                    }
                    i = end - 1
                    continue
                }
            }

            let direction: Double = stepI > 0 ? 1.0 : (stepI < 0 ? -1.0 : 0.0)
            if direction == 0 || !fast(i + 1) { continue }
            let outward = direction * Double(sign) > 0
            func gap(_ k: Int) -> Double { direction * step(i + k) }

            // A repeated boundary belongs to two different octave positions.
            if gap(0) >= 3 && gap(1) >= 3 && abs(gap(0) + gap(1) - 12) <= 1
                && (step(i - 1) == 0 || step(i + 2) == 0 || gap(0) + gap(1) == 12) {
                let middle = (outward ? gap(0) : gap(1)) >= 6 ? 3 : 2
                suggest(i, outward ? [1, middle, 5] : [5, middle, 1])
                i += 1
                continue
            }

            if i + 3 >= poses.count || !fast(i + 2) { continue }
            let span = gap(0) + gap(1) + gap(2)
            if span >= 12 && span <= 24
                && gap(0) >= 3 && gap(0) <= 9
                && gap(1) >= 3 && gap(1) <= 9
                && gap(2) >= 3 && gap(2) <= 9 {
                if let a0 = attacks[i], let a1 = attacks[i + 1], let a2 = attacks[i + 2], let a3 = attacks[i + 3] {
                    let compatible = outward
                        ? (a0.finger == 1 && a1.finger == 2 && (a2.finger == 3 || a2.finger == 4) && a3.finger == 5)
                        : (a0.finger == 5 && (a1.finger == 3 || a1.finger == 4) && a2.finger == 2 && a3.finger == 1)
                    if compatible {
                        suggest(i, [a0.finger, a1.finger, a2.finger, a3.finger])
                    } else {
                        suggest(i, outward
                            ? [1, 2, gap(2) <= 3 ? 4 : 3, 5]
                            : [5, gap(0) <= 3 ? 4 : 3, 2, 1])
                    }
                }
                i += 3
                continue
            }

            // Five-finger exercise returning through the same three middle keys.
            if i + 7 < poses.count
                && (0...3).allSatisfy({ gap($0) >= 1 && gap($0) <= 4 })
                && !(i > 0 && fast(i - 1) && (1...2).contains(direction * step(i - 1))
                    && gap(0) <= 2 && gap(1) <= 2 && gap(2) <= 2)
                && (1...3).allSatisfy({ pitch(i + 4 + $0) == pitch(i + 4 - $0) })
                && (3...6).allSatisfy({ fast(i + $0) })
                && direction * (pitch(i + 4) - Double(note.midi)) <= 10 {
                suggest(i, outward ? [1, 2, 3, 4, 5, 4, 3, 2] : [5, 4, 3, 2, 1, 2, 3, 4])
                if i + 9 == poses.count && abs(step(i + 7)) <= 5 {
                    suggest(i + 8, [step(i + 7) * Double(sign) > 0 ? 5 : 1])
                }
                i += 7
            }
        }

        if sign == 1 {
            markChromaticVoice(poses: poses, fast: fast, hints: &hints)
        }
        markPositionChanges(
            poses: poses,
            attacks: attacks,
            sign: sign,
            fast: fast,
            hints: &hints
        )
        for i in poses.indices.dropLast(2) {
            let chord = poses[i + 2]
            guard let a = attacks[i], let b = attacks[i + 1], poses[i].notes.count == 1,
                  poses[i + 1].notes.count == 2, poses[i + 1].notes.contains(where: { $0.id == a.id }),
                  chord.beat - poses[i].beat <= 1, chord.notes.allSatisfy({ $0.startBeat == chord.beat }),
                  let low = chord.notes.first, let high = chord.notes.last, high.midi - low.midi >= 7 else { continue }
            let inner = sign > 0 ? low : high
            if (1...2).contains((a.midi - b.midi) * sign) && (1...2).contains((b.midi - inner.midi) * sign)
                && [a, b, inner].allSatisfy({ !PianoStageMetrics.keySpec(for: $0.midi).isBlack }) {
                suggest(i, [3, 2])
            }
        }
        for i in stride(from: 0, through: keys.count - 16, by: 8) {
            let direction = keys[i + 8] - keys[i]
            guard abs(direction) == 1 else { continue }
            let shape = keys[i..<(i + 8)].map { ($0 - keys[i]) * direction }
            guard Set(shape).count == 5, let pivot = shape.lastIndex(of: 4), shape.indices.allSatisfy({ j in
                (0...4).contains(shape[j]) && keys[i + 8 + j] - keys[i + j] == direction && fast(i + j) && (j == 7 || fast(i + 8 + j))
            }) else { continue }
            let digits = shape.indices.map { j in sign == direction ? shape[j] + 1 : 5 - shape[j] + (j > pivot ? 1 : 0) }
            if digits.allSatisfy({ $0 <= 5 }) {
                suggest(i, digits)
                suggest(i + 8, digits)
            }
        }
        return hints
    }

    private static func markChromaticVoice(
        poses: [PlannedHandPose],
        fast: (Int) -> Bool,
        hints: inout [String: Int]
    ) {
        guard !poses.isEmpty else { return }
        let tops: [PlannedContact?] = poses.map { $0.notes.last }
        func connects(_ idx: Int) -> Bool {
            fast(idx)
                && idx + 1 < poses.count
                && {
                    guard let cur = tops[idx], let next = tops[idx + 1] else { return false }
                    return next.startBeat == poses[idx + 1].beat
                        && abs(next.midi - cur.midi) == 1
                }()
        }
        var i = 0
        while i < poses.count {
            defer { i += 1 }
            guard let firstTop = tops[i], firstTop.startBeat == poses[i].beat, connects(i) else { continue }
            var end = i
            var chords = poses[i].notes.count == 3 ? 1 : 0
            while connects(end) {
                end += 1
                if poses[end].notes.count == 3 { chords += 1 }
            }
            if end - i >= 6 && chords >= 2 {
                for k in i...end {
                    guard let top = tops[k] else { continue }
                    let black = PianoStageMetrics.keySpec(for: top.midi).isBlack
                    let lowerWhite = top.midi > PianoStageMetrics.minMidi
                        && !PianoStageMetrics.keySpec(for: top.midi - 1).isBlack
                    hints[top.id] = black ? 3 : (lowerWhite ? 5 : 4)
                    if poses[k].notes.count == 3 {
                        hints[poses[k].notes[0].id] = 1
                        hints[poses[k].notes[1].id] = 2
                    }
                }
            }
            i = end
        }
    }

    private static func markPositionChanges(
        poses: [PlannedHandPose],
        attacks: [PlannedContact?],
        sign: Int,
        fast: (Int) -> Bool,
        hints: inout [String: Int]
    ) {
        func suggest(_ start: Int, _ digits: [Int]) {
            for (j, finger) in digits.enumerated() {
                let target = start + j
                if target >= 0 && target < attacks.count, let attack = attacks[target] {
                    hints[attack.id] = finger
                }
            }
        }
        func pitch(_ idx: Int) -> Double {
            guard idx >= 0 && idx < attacks.count, let attack = attacks[idx] else { return .nan }
            return Double(attack.midi)
        }
        func step(_ idx: Int) -> Double {
            pitch(idx + 1) - pitch(idx)
        }
        func delta(_ idx: Int) -> Double {
            Double(sign) * step(idx)
        }
        func rapidGroup(_ start: Int, _ count: Int) -> Bool {
            guard start >= 0 && start + count - 1 < attacks.count else { return false }
            for j in start..<(start + count - 1) {
                if !fast(j) || attacks[j + 1] == nil { return false }
            }
            return true
        }

        var i = 0
        while i < poses.count {
            defer { i += 1 }
            let nextPose = i + 1 < poses.count ? poses[i + 1] : nil
            let current = poses[i].notes
            if sign < 0,
               let next = nextPose,
               next.beat - poses[i].beat <= 1,
               current.count == 2,
               current[1].midi - current[0].midi == 12,
               next.notes.count == 2,
               next.notes[0].midi - current[1].midi >= 5,
               next.notes[1].midi - next.notes[0].midi == 5 {
                hints[next.notes[0].id] = 3
                hints[next.notes[1].id] = 1
            }

            guard let note = attacks[i] else { continue }

            // Detached bass leaves the hand free to close over the next chord.
            if sign < 0,
               let next = nextPose,
               next.beat - poses[i].beat <= 1,
               next.notes.count >= 2,
               next.notes[0].midi - note.midi >= 7,
               next.notes.allSatisfy({ $0.startBeat == next.beat }) {
                let compact = next.notes[next.notes.count - 1].midi - next.notes[0].midi <= 7
                hints[note.id] = (!compact && note.finger == 3) ? 3 : 5
                if compact && next.notes.count == 3 {
                    let chordFingers = [3, 2, 1]
                    for j in 0..<3 {
                        hints[next.notes[j].id] = chordFingers[j]
                    }
                }
            }

            // Short upper-neighbour trill before a drop to the thumb.
            if i + 5 < poses.count
                && delta(i) == -1 && delta(i + 1) == 1 && delta(i + 2) == -1
                && delta(i + 3) == 1 && delta(i + 4) <= -5
                && poses[i + 5].beat - poses[i].beat <= 1.3 {
                suggest(i, [4, 3, 4, 3, 4, 1])
                i += 5
                continue
            }

            if sign > 0
                && delta(i) >= 2 && delta(i) <= 4
                && delta(i + 1) > 0 && delta(i + 1) <= 5
                && fast(i) && fast(i + 1)
                && i + 3 < poses.count
                && poses[i + 3].notes.count >= 2
                && (attacks[i + 2]?.durationBeats ?? 0) > 0.4
                && poses[i + 3].beat - poses[i + 2].beat <= 0.5 {
                suggest(i, [2, 3, 1])
                i += 2
                continue
            }

            if !rapidGroup(i, 4) { continue }
            let a = delta(i)
            let b = delta(i + 1)
            let c = delta(i + 2)

            if a == -5 && b <= -3 && b >= -4 && c == -2 && delta(i + 3) == -1
                && rapidGroup(i, 5)
                && i + 5 < poses.count
                && poses[i + 5].notes.count == 2 {
                suggest(i, [5, 2, 1, 5, 4])
                i += 4
                continue
            }

            if a > 0 && a <= 2 && a == -b && c >= 5 && delta(i + 3) <= -5
                && delta(i + 4) > 0 && delta(i + 4) == -delta(i + 5)
                && pitch(i + 7) == pitch(i + 3)
                && rapidGroup(i, 8) {
                suggest(i, [1, 3, 2, 5])
                i += 3
                continue
            }

            if sign < 0 && rapidGroup(i, 6) && a <= -7 && b <= -3 && c <= -3
                && delta(i + 3) == -c && delta(i + 4) == -b {
                suggest(i, [5, a < -12 ? 4 : 3, 2, 1, 2, 3])
                i += 5
                continue
            }

            // Broken tenth resets to the thumb on the third note of the previous group.
            if a >= 6 && a <= 9 && a + b == 12 && c >= 3 && c <= 5
                && (!fast(i + 3) || step(i + 3) == -step(i + 2)) {
                let octaveFinger = c <= 4 ? 4 : 3
                suggest(i, [1, 2, octaveFinger, 5])
                if i >= 3 && rapidGroup(i - 3, 4) && pitch(i - 2) == pitch(i)
                    && delta(i - 3) == b && delta(i - 2) == c {
                    suggest(i - 3, [2, octaveFinger, 5])
                }
                i += 3
                continue
            }

            if i > 0 && a <= -3 && a >= -5 && a + b == -12 && c >= 3 && c <= 5
                && step(i - 1) == -step(i + 2) && fast(i - 1) {
                let octaveFinger = c <= 4 ? 4 : 3
                suggest(i, [octaveFinger, 2, 1, 5])
                if rapidGroup(i + 3, 3) && pitch(i + 4) == pitch(i + 2) && delta(i + 4) == a {
                    suggest(i + 4, [octaveFinger, 2])
                }
                i += 3
                continue
            }

            if rapidGroup(i, 6) && pitch(i + 1) == pitch(i + 4) && pitch(i + 2) == pitch(i + 5)
                && a <= -5 && b >= 2 && b <= 5 && a + b < 0 && c <= -6 && delta(i + 3) > 0 {
                suggest(i, [5, 2, 4, 1, 2, 3])
                i += 5
                continue
            }

            if rapidGroup(i, 7) && a > 0 && a <= 2 && b > 0 && b <= 2 && c > 0 && c <= 2
                && pitch(i + 4) == pitch(i + 1) && pitch(i + 5) == pitch(i + 2) && pitch(i + 6) == pitch(i + 3) {
                suggest(i, [delta(i - 1) < 0 ? 4 : 3, 1, 2, 3])
                i += 3
                continue
            }

            if a == 1 && b == -1 && c == 2 && rapidGroup(i, 7)
                && delta(i + 3) == 1 && delta(i + 4) == 1 && delta(i + 5) == -1 {
                let startBlack = PianoStageMetrics.keySpec(for: note.midi).isBlack
                let nextBlack = attacks[i + 1].map { PianoStageMetrics.keySpec(for: $0.midi).isBlack } ?? false
                suggest(i, startBlack ? [3, 1, 2, 3] : (nextBlack ? [2, 3, 1, 2] : [1, 2, 1, 3]))
                i += 3
                continue
            }

            if a == -1 && b <= -2 && b >= -4 && c <= -3 && c >= -4
                && rapidGroup(i, 6) && delta(i + 3) == 1 && delta(i + 4) == -1 {
                suggest(i, [4, 3, 2, 1, 4, 3])
                i += 5
                continue
            }

            if a == 1 && b >= 2 && b <= 4 && c >= 3 && c <= 4
                && rapidGroup(i, 6) && delta(i + 3) == -1 && delta(i + 4) == 1 {
                suggest(i, [delta(i - 1) == -1 ? 3 : 2, 1, 2, 4])
                i += 3
            }
        }
    }

    // MARK: - Viterbi Fingering Planner

    private final class FingeringChoice {
        let fingers: [Int]
        let x: Float
        var cost: Double
        var parent: FingeringChoice?

        init(fingers: [Int], x: Float, cost: Double, parent: FingeringChoice? = nil) {
            self.fingers = fingers
            self.x = x
            self.cost = cost
            self.parent = parent
        }
    }

    private static func isPlayableGrip(_ notes: [PlannedContact], sign: Int) -> Bool {
        guard let first = notes.first, let last = notes.last else { return false }
        for i in notes.indices.dropFirst() where (notes[i].finger - notes[i - 1].finger) * sign <= 0 { return false }
        let span = last.midi - first.midi
        let width = PianoStageMetrics.keySpec(for: last.midi).x - PianoStageMetrics.keySpec(for: first.midi).x
        let thumb = notes.contains { $0.finger == 1 }
        if notes.count < 5 && ((width >= PianoStageMetrics.whiteKeyPitch * 5 && !thumb)
            || (span >= 10 && (!thumb || !notes.contains { $0.finger == 5 }))) { return false }
        if notes.count == 2 {
            let lo = min(first.finger, last.finger)
            let hi = max(first.finger, last.finger)
            if (2...5).contains(span) && lo == 1 && hi == 5 { return false }
            if (3...5).contains(span) && lo >= 3 && hi == lo + 1 { return false }
            if span >= 5 && hi == 2 { return false }
            if span <= 4 && notes.contains(where: {
                ($0.finger == 1 || $0.finger == 5) && PianoStageMetrics.keySpec(for: $0.midi).isBlack
            }) { return false }
        }
        return true
    }

    // 分解和弦须逐次向同一侧增加音符，并在最后一音落下后共同保持。
    private static func brokenChordSteps(_ poses: [PlannedHandPose]) -> [Bool] {
        var result = [Bool](repeating: false, count: poses.count)
        for end in poses.indices.dropFirst(2) {
            let peak = poses[end]
            let notes = peak.notes
            guard (3...5).contains(notes.count),
                  notes.last!.midi - notes[0].midi <= HandReach.brokenChordMaxSpanSemitones,
                  let earliest = notes.map(\.startBeat).min(),
                  let latest = notes.map(\.startBeat).max(),
                  abs(latest - peak.beat) < 1e-6,
                  latest - earliest <= HandReach.brokenChordMaxSpreadBeats + 1e-6,
                  let firstEnd = notes.map(\.endBeat).min(), let lastEnd = notes.map(\.endBeat).max(),
                  lastEnd - firstEnd <= HandReach.rolledChordMaxEndDiffBeats + 1e-6 else { continue }
            var start = end
            var direction = 0
            var longestStep = 0.0
            while start > 0 {
                let prev = poses[start - 1], cur = poses[start]
                let step = cur.beat - prev.beat
                guard step <= HandReach.brokenChordMaxStepBeats + 1e-6,
                      peak.beat - prev.beat <= HandReach.brokenChordMaxSpreadBeats + 1e-6,
                      cur.notes.count > prev.notes.count, let low = prev.notes.first, let high = prev.notes.last,
                      prev.notes.allSatisfy({ n in cur.notes.contains { $0.id == n.id } }) else { break }
                let added = cur.notes.filter { n in !prev.notes.contains { $0.id == n.id } }
                if direction >= 0 && added.allSatisfy({ $0.midi > high.midi }) { direction = 1 }
                else if direction <= 0 && added.allSatisfy({ $0.midi < low.midi }) { direction = -1 }
                else { break }
                longestStep = max(longestStep, step)
                start -= 1
            }
            if end - start >= 2 && firstEnd - peak.beat >= max(HandReach.rolledChordMinOverlapBeats, longestStep * 1.15) - 1e-6 {
                for i in start..<end { result[i] = true }
            }
        }
        return result
    }

    private static func planFingers(
        poses: inout [PlannedHandPose],
        hand: Hand,
        sign: Int,
        concertFingering: Bool,
        bpm: Double,
        pedalEvents: [PedalEvent],
        otherPoses: inout [PlannedHandPose]
    ) {
        if !concertFingering && hand == .left && !otherPoses.isEmpty && !poses.isEmpty {
            separateInnerVoices(left: &poses, right: &otherPoses)
        }
        guard !poses.isEmpty else { return }

        if concertFingering && poses.count >= 3 {
            for i in 2..<poses.count {
                let grace = poses[i - 2]
                let prevPose = poses[i - 1]
                let pose = poses[i]
                if grace.notes.count != 1 || prevPose.notes.count != 1 || pose.notes.count != 2
                    || prevPose.beat - grace.beat > 0.061
                    || pose.beat - prevPose.beat < 0.2 {
                    continue
                }
                let held = prevPose.notes[0]
                if abs(held.midi - grace.notes[0].midi) < 12
                    || pose.notes[1].midi - pose.notes[0].midi < 10
                    || held.release - pose.beat > 0.061
                    || !pedalEvents.contains(where: { $0.startBeat <= prevPose.beat && $0.endBeat >= pose.beat }) {
                    continue
                }
                if let index = poses[i].notes.firstIndex(where: { $0.id == held.id }) {
                    poses[i - 1].notes[0].release = pose.beat
                    poses[i].notes.remove(at: index)
                }
            }
        }

        let rollStepMax = HandReach.rolledChordMaxStepBeats + 1e-6
        if poses.count >= 3 {
            for i in 1..<(poses.count - 1) {
                let prevPose = poses[i - 1]
                let pose = poses[i]
                let nextPose = poses[i + 1]
                if pose.notes.count < 3
                    || pose.beat - prevPose.beat > rollStepMax
                    || nextPose.beat - pose.beat > rollStepMax {
                    continue
                }
                let ascending = nextPose.notes[nextPose.notes.count - 1].midi > pose.notes[pose.notes.count - 1].midi
                let edge = ascending ? 0 : (pose.notes.count - 1)
                let first = pose.notes[edge]
                let last = nextPose.notes[ascending ? (nextPose.notes.count - 1) : 0]
                if abs(last.midi - first.midi) <= HandReach.maxHandSpanSemitones
                    || nextPose.beat - first.startBeat > HandReach.rolledChordMaxSpreadBeats + 1e-6
                    || first.endBeat - nextPose.beat < HandReach.rolledChordMinOverlapBeats
                    || !pose.notes.allSatisfy({ n in
                        n.id == first.id || nextPose.notes.contains(where: { $0.id == n.id })
                    }) {
                    continue
                }
                if let heldIdx = poses[i - 1].notes.firstIndex(where: { $0.id == first.id }),
                   pedalEvents.contains(where: { $0.startBeat <= prevPose.beat && $0.endBeat >= nextPose.beat }) {
                    poses[i - 1].notes[heldIdx].release = min(poses[i - 1].notes[heldIdx].release, pose.beat)
                    poses[i].notes.remove(at: edge)
                }
            }
        }

        // Release trailing sixteenth overlaps at the next attack.
        if poses.count >= 2 {
            for i in 1..<poses.count {
                let p = poses[i]
                let prior = poses[i - 1]
                if p.notes.count != 2
                    || p.beat - prior.beat < 0.12
                    || p.beat - prior.beat > 0.3 {
                    continue
                }
                guard let held = p.notes.firstIndex(where: { n in
                    n.startBeat == prior.beat
                        && n.durationBeats <= 0.33
                        && n.release - p.beat <= 0.055
                        && (n.release - p.beat) * 60.0 <= bpm * 0.025
                }) else { continue }
                let freshNote = p.notes[1 - held]
                if freshNote.startBeat != p.beat || freshNote.durationBeats > 0.33 { continue }
                let heldId = p.notes[held].id
                if let contactIdx = poses[i - 1].notes.firstIndex(where: { $0.id == heldId }) {
                    let carriedFurther = (i + 1 < poses.count)
                        && poses[i + 1].notes.contains(where: { $0.id == heldId })
                    if !carriedFurther {
                        poses[i - 1].notes[contactIdx].release = p.beat
                        poses[i].notes.remove(at: held)
                    }
                }
            }
        }

        let brokenSteps = brokenChordSteps(poses)
        var isRollBuildup = [UInt8](repeating: 0, count: poses.count)
        var isRollBridge = [UInt8](repeating: 0, count: poses.count)
        if poses.count >= 2 {
            for i in 0..<(poses.count - 1) {
                let a = poses[i]
                let b = poses[i + 1]
                if b.beat - a.beat <= rollStepMax {
                    var shared = 0
                    for na in a.notes where b.notes.contains(where: { $0.id == na.id }) {
                        shared += 1
                    }
                    if shared > 0 {
                        isRollBridge[i] = 1
                        isRollBridge[i + 1] = 1
                        if shared == a.notes.count && b.notes.count > a.notes.count {
                            isRollBuildup[i] = 1
                        }
                    }
                }
            }
        }

        let attackIndex: [Int] = poses.map { p in
            guard let index = p.notes.firstIndex(where: { abs($0.startBeat - p.beat) < 1e-6 }) else {
                return -1
            }
            for j in 0..<p.notes.count where j != index {
                if abs(p.notes[j].startBeat - p.beat) < 1e-6 {
                    return -1
                }
            }
            return index
        }
        let hints = phraseFingers(poses: poses, attackIndex: attackIndex, sign: sign, bpm: bpm)

        // Reject corrupted auto-generated note.finger digits so deliberate (+10) only
        // trusts locally coherent editorial fingerings.
        func isStoredFingerLocallySane(_ pi: Int) -> Bool {
            let ns = poses[pi].notes
            for k in 0..<ns.count {
                let f = ns[k].finger
                if f < 1 || f > 5 { return false }
            }
            if ns.count >= 2 {
                if !isPlayableGrip(ns, sign: sign) { return false }
                // Check single-note <-> chord transitions for inverted edge fingers.
                let edgeIdx = sign == 1 ? (ns.count - 1) : 0
                let innerIdx = sign == 1 ? 0 : (ns.count - 1)
                if pi > 0 && attackIndex[pi - 1] >= 0 && poses[pi].beat - poses[pi - 1].beat <= 0.65 {
                    let prevNote = poses[pi - 1].notes[attackIndex[pi - 1]]
                    let pF = prevNote.finger
                    let edge = ns[edgeIdx]
                    if pF >= 2 && edge.finger >= 2 && prevNote.midi != edge.midi {
                        let dm = edge.midi - prevNote.midi
                        let dir = signInt(dm) * sign
                        if abs(dm) <= 4 && signInt(edge.finger - pF) == -dir { return false }
                    }
                    let inner = ns[innerIdx]
                    if pF >= 2 && inner.finger >= 2 && prevNote.midi != inner.midi {
                        let dm = inner.midi - prevNote.midi
                        let dir = signInt(dm) * sign
                        if abs(dm) <= 4 && signInt(inner.finger - pF) == -dir { return false }
                    }
                }
                return true
            }
            let curIdx = attackIndex[pi]
            if curIdx < 0 { return true }
            let cur = ns[curIdx]
            let fCur = cur.finger
            let curBlack = PianoStageMetrics.keySpec(for: cur.midi).isBlack
            if curBlack && fCur == 1 {
                let prevSingle: PlannedContact? = (pi > 0 && attackIndex[pi - 1] >= 0) ? poses[pi - 1].notes[attackIndex[pi - 1]] : nil
                let nextSingle: PlannedContact? = (pi + 1 < poses.count && attackIndex[pi + 1] >= 0) ? poses[pi + 1].notes[attackIndex[pi + 1]] : nil
                let wideCtx = (prevSingle.map { abs(cur.midi - $0.midi) >= 7 } ?? false)
                    || (nextSingle.map { abs($0.midi - cur.midi) >= 7 } ?? false)
                if !wideCtx { return false }
            }
            if pi + 1 < poses.count && poses[pi + 1].notes.count >= 2 && poses[pi + 1].beat - poses[pi].beat <= 0.65 {
                let nxt = poses[pi + 1].notes
                let inner = nxt[sign == 1 ? 0 : (nxt.count - 1)]
                if fCur >= 2 && inner.finger >= 2 && inner.midi != cur.midi {
                    let dm = inner.midi - cur.midi
                    let dir = signInt(dm) * sign
                    if abs(dm) <= 4 && signInt(inner.finger - fCur) == -dir { return false }
                }
            }
            func checkPair(_ a: PlannedContact, _ b: PlannedContact, _ dt: Double) -> Bool {
                if dt <= 0.02 || dt > 0.65 || a.midi == b.midi { return true }
                let fA = a.finger
                let fB = b.finger
                if fA < 1 || fA > 5 || fB < 1 || fB > 5 { return true }
                if fA == fB { return false }
                let dm = b.midi - a.midi
                let dir = signInt(dm) * sign
                let reversed = signInt(fB - fA) == -dir
                if !reversed { return true }
                if abs(dm) >= 5 { return fA == 1 || fB == 1 }
                if fA >= 2 && fB >= 2 {
                    let oneBlack = PianoStageMetrics.keySpec(for: a.midi).isBlack != PianoStageMetrics.keySpec(for: b.midi).isBlack
                    if abs(dm) == 1 && oneBlack { return true }
                    return false
                }
                return true
            }
            if pi > 0 && attackIndex[pi - 1] >= 0 {
                if !checkPair(poses[pi - 1].notes[attackIndex[pi - 1]], cur, poses[pi].beat - poses[pi - 1].beat) {
                    return false
                }
            }
            if pi + 1 < poses.count && attackIndex[pi + 1] >= 0 {
                let nxt = poses[pi + 1].notes[attackIndex[pi + 1]]
                let dtN = poses[pi + 1].beat - poses[pi].beat
                if dtN > 0.02 && dtN <= 0.65 && cur.midi != nxt.midi && cur.finger >= 1 && nxt.finger >= 1 {
                    if cur.finger == nxt.finger { return false }
                    let dmN = nxt.midi - cur.midi
                    if abs(dmN) >= 5 && signInt(nxt.finger - cur.finger) == -signInt(dmN) * sign && cur.finger != 1 && nxt.finger != 1 {
                        return false
                    }
                }
            }
            return true
        }

        var octaveLink = [UInt8](repeating: 0, count: poses.count)
        for i in 0..<poses.count {
            if attackIndex[i] < 0 { continue }
            var span = 0
            let maxK = min(poses.count - 1, i + 3)
            if i + 1 <= maxK {
                for k in (i + 1)...maxK {
                    if attackIndex[k] < 0 || poses[k].beat - poses[k - 1].beat > 0.3 { break }
                    let gap = poses[k].notes[attackIndex[k]].midi - poses[k - 1].notes[attackIndex[k - 1]].midi
                    if gap * span < 0 || abs(gap) < 3 || abs(gap) > 9 { break }
                    span += gap
                    if abs(span) == 12 {
                        for idx in (i + 1)...k {
                            octaveLink[idx] = 1
                        }
                    }
                }
            }
        }

        let signFloat = Float(sign)
        let pitch = PianoStageMetrics.whiteKeyPitch
        let fingeringTable = hand == .left ? leftFingerings : rightFingerings

        var choices: [FingeringChoice] = []
        var prevPoseIndex: Int?
        var otherCursor = 0

        for pi in 0..<poses.count {
            let pose = poses[pi]
            let notes = pose.notes
            if notes.isEmpty { continue }

            let hint: [Int?] = notes.map { abs($0.startBeat - pose.beat) < 1e-6 ? hints[$0.id] : nil }
            let phrase = hint.contains(where: { $0 != nil })
            let maxRelease = notes.map(\.release).max() ?? pose.beat
            var otherHandMaxMidi = -Double.infinity
            var otherHandMinMidi = Double.infinity
            var hasOtherHandNear = false
            var crossedHold = false
            var across = false
            var insideFinger = 0
            var adjacentToCrossing = false
            var adjacentInner = false
            var closeDyads = false
            var approachesThumb = false
            let inner = sign > 0 ? 0 : notes.count - 1

            if !otherPoses.isEmpty {
                while otherCursor < otherPoses.count
                    && otherPoses[otherCursor].beat + 4.0 < pose.beat
                    && otherPoses[otherCursor].notes.allSatisfy({ $0.release < pose.beat }) {
                    otherCursor += 1
                }
                for oi in otherCursor..<otherPoses.count {
                    let op = otherPoses[oi]
                    if op.beat >= maxRelease - 1e-6 && op.beat > pose.beat + 1e-6 { break }
                    if notes.count == 2 && op.notes.count == 2 && op.beat == pose.beat
                        && op.notes[1].midi - op.notes[0].midi <= 4 && notes[1].midi - notes[0].midi <= 4
                        && (1...2).contains((notes[inner].midi - op.notes[1 - inner].midi) * sign)
                        && notes.allSatisfy({ $0.startBeat == pose.beat && $0.isCrossover != true })
                        && op.notes.allSatisfy({ $0.startBeat == pose.beat && $0.isCrossover != true }) {
                        closeDyads = true
                    }
                    if op.beat > pose.beat + 1e-6 {
                        if notes.count == 2 && op.beat < min(notes[0].release, notes[1].release)
                            && op.notes.contains(where: { $0.startBeat == op.beat && (1...2).contains((notes[inner].midi - $0.midi) * sign) }) {
                            approachesThumb = true
                        }
                        for on in op.notes {
                            let om = Double(on.midi)
                            if om > otherHandMaxMidi { otherHandMaxMidi = om }
                            if om < otherHandMinMidi { otherHandMinMidi = om }
                            hasOtherHandNear = true
                            if notes.count == 1
                                && notes[0].durationBeats >= 1.0
                                && (on.midi - notes[0].midi) * sign > 0 {
                                crossedHold = true
                            }
                        }
                        continue
                    }
                    if let low = op.notes.first,
                       let high = op.notes.last,
                       notes.count == 1,
                       op.notes.count > 1,
                       low.release > pose.beat,
                       high.release > pose.beat {
                        func isInside(_ candidate: PlannedHandPose?) -> Bool {
                            guard let candidate, candidate.notes.count == 1 else { return false }
                            let m = candidate.notes[0].midi
                            return low.midi < m && m < high.midi
                        }
                        let prevCandidate = pi > 0 ? poses[pi - 1] : nil
                        let nextCandidate = pi + 1 < poses.count ? poses[pi + 1] : nil
                        if isInside(prevCandidate) || isInside(nextCandidate) {
                            adjacentToCrossing = true
                        }
                        if isInside(pose) {
                            let edgeGap = min(notes[0].midi - low.midi, high.midi - notes[0].midi)
                            insideFinger = (op.notes.count < 4 && edgeGap < 5) ? 4 : 3
                        }
                    }
                    for on in op.notes {
                        if on.release > pose.beat
                            && notes.count == 1
                            && (on.midi - notes[0].midi) * sign >= 2 {
                            across = true
                        } else if notes.count == 1 && on.release > pose.beat + 1e-6
                                    && (0...3).contains((notes[0].midi - on.midi) * sign) {
                            adjacentInner = true
                        }
                        if phrase ? (on.release > pose.beat) : (on.release >= pose.beat - 0.15) {
                            let om = Double(on.midi)
                            if om > otherHandMaxMidi { otherHandMaxMidi = om }
                            if om < otherHandMinMidi { otherHandMinMidi = om }
                            hasOtherHandNear = true
                        }
                    }
                }
            }

            let xs = notes.map { PianoStageMetrics.keySpec(for: $0.midi).x }
            let activeSpanX = xs[xs.count - 1] - xs[0]
            let activeSpanKeys = activeSpanX / pitch
            let spanSemitones = notes.count > 1 ? (notes[notes.count - 1].midi - notes[0].midi) : 0
            let wideT = max(0.0, min(1.0, (activeSpanKeys - 4.0) / 3.5))
            let targetPalmSpreadX: Float = 1.0 + wideT * 0.22
            let resolvedSpread: Float = insideFinger != 0
                ? (PianoStageMetrics.keySpec(for: notes[0].midi).isBlack ? 1.08 : 1.12)
                : targetPalmSpreadX
            poses[pi].spread = resolvedSpread

            let prevPose: PlannedHandPose? = prevPoseIndex.map { poses[$0] }
            let rest: Double = prevPose.map { p in
                pose.beat - (p.notes.map(\.release).max() ?? p.beat)
            } ?? .infinity
            let connected = 1.0 - smoothstep(rest, 0.5, 1.5)
            let isTightRollStep = prevPose.map { pose.beat - $0.beat <= rollStepMax } ?? false
            let isBuildupTransition: Bool = {
                if pi > 0 && brokenSteps[pi - 1] { return true }
                guard isTightRollStep, let p = prevPose else { return false }
                return p.notes.allSatisfy { pn in notes.contains(where: { $0.id == pn.id }) }
                    && notes.count > p.notes.count
            }()
            let allowFlexibleBridge = isRollBridge[pi] == 1
            let rolledTriad: Bool = {
                guard isBuildupTransition && isRollBuildup[pi] == 0 && notes.count == 3 else { return false }
                for k in 0..<3 {
                    let n = notes[k]
                    if pose.beat - n.startBeat > HandReach.rolledChordMaxSpreadBeats + 1e-6 { return false }
                    if n.release - pose.beat < HandReach.rolledChordMinOverlapBeats { return false }
                    if k > 0 {
                        let diff = n.midi - notes[k - 1].midi
                        if diff < 3 || diff > 4 { return false }
                    }
                }
                return true
            }()

            let single = notes.count == 1 && prevPose?.notes.count == 1
            let from = prevPoseIndex.map { attackIndex[$0] } ?? -1
            let to = attackIndex[pi]
            let jump: Int = {
                guard from >= 0, to >= 0, let p = prevPose else { return 0 }
                return (notes[to].midi - p.notes[from].midi) * sign
            }()
            let nextSingleLeap: Bool = {
                guard notes.count == 1, pi + 1 < poses.count, poses[pi + 1].notes.count == 1 else { return false }
                return abs(poses[pi + 1].notes[0].midi - notes[0].midi) >= 7
            }()
            let leap = (single && abs(jump) >= 7) || nextSingleLeap

            let gapSemi = sign > 0 ? Double(notes[inner].midi) - otherHandMaxMidi : otherHandMinMidi - Double(notes[inner].midi)
            let innerBlack = PianoStageMetrics.keySpec(for: notes[inner].midi).isBlack
            let closeThumb = approachesThumb && (1...2).contains(gapSemi) && (3...4).contains(spanSemitones)
                && innerBlack && !PianoStageMetrics.keySpec(for: notes[1 - inner].midi).isBlack
                && notes[inner].finger == 1 && notes[1 - inner].finger == 3
                && notes.allSatisfy { $0.startBeat == pose.beat && $0.durationBeats >= 1 }
            var nextChoices: [FingeringChoice] = []
            let countKey = min(5, notes.count)
            nextChoices.reserveCapacity(fingeringTable[countKey].count)

            for fingers in fingeringTable[countKey] {
                var spanSoftPenalty: Double = (crossedHold && fingers[0] == 1) ? 38.0 : 0.0

                if notes.count >= 3 && spanSemitones <= 4 {
                    for k in 0..<notes.count where fingers[k] == 1 && PianoStageMetrics.keySpec(for: notes[k].midi).isBlack {
                        spanSoftPenalty += 550.0
                        break
                    }
                }

                if (across || insideFinger != 0) && notes[0].startBeat == pose.beat && !concertFingering {
                    let finger = fingers[0]
                    if PianoStageMetrics.keySpec(for: notes[0].midi).isBlack {
                        if across && finger == 1 && jump != 0 { spanSoftPenalty += 470.0 }
                        if insideFinger != 0 && jump == 0 && finger == 2 { spanSoftPenalty += 70.0 }
                    } else if insideFinger != 0 {
                        if finger != insideFinger { spanSoftPenalty += 265.0 }
                    } else if finger < (notes[0].durationBeats <= 0.15 ? 4 : 3) {
                        spanSoftPenalty += 65.0
                    }
                } else if adjacentInner && notes[0].startBeat == pose.beat && !concertFingering && fingers[0] >= 3
                            && (abs(jump) >= 10 || (gapSemi < -1 && !across)) {
                    spanSoftPenalty += 22
                }

                if notes.count == 3
                    && spanSemitones >= 7 && spanSemitones <= 9
                    && notes.allSatisfy({ $0.durationBeats >= 1.0 && $0.startBeat == pose.beat })
                    && fingers[1] != 3 {
                    spanSoftPenalty += 35.0
                }

                if rolledTriad {
                    spanSoftPenalty += Double(20 * (4 - abs(fingers[2] - fingers[0])))
                    if fingers[1] != 3 { spanSoftPenalty += 6.0 }
                }

                let hasThumb = fingers.contains(1)
                let hasPinky = fingers.contains(5)
                let hasFour = fingers.contains(4)
                let missingThumbWide = notes.count >= 2 && activeSpanKeys >= 5.0 && !hasThumb
                let missingOctaveAnchors = notes.count >= 2 && spanSemitones >= 10 && (!hasThumb || !hasPinky)
                let missingPinkyWide3 = notes.count >= 3 && (spanSemitones >= 8 || activeSpanKeys >= 4.5) && !hasPinky
                let missingWideAnchors = notes.count >= 2 && spanSemitones >= 8 && (!hasThumb || (!hasFour && !hasPinky))

                var impossibleAdjacent = false
                var crowdedSkipPenalty = 0.0
                if notes.count >= 2 {
                    for k in 1..<notes.count {
                        let fA = fingers[k - 1]
                        let fB = fingers[k]
                        let loF = min(fA, fB)
                        let hiF = max(fA, fB)
                        let slots = hiF - loF
                        let gapKeys = Double((xs[k] - xs[k - 1]) / pitch)
                        if slots == 2 && notes.count == 3 && spanSemitones <= 3 && hiF == 5 {
                            crowdedSkipPenalty += 180.0
                        }
                        if slots == 1 {
                            if (loF == 4 && gapKeys > 2.55)
                                || (loF == 3 && gapKeys > 3.15)
                                || (loF == 2 && gapKeys > 3.55)
                                || (loF == 1 && notes.count <= 3 && gapKeys > 3.65) {
                                impossibleAdjacent = true
                            }
                        } else if slots >= 3 {
                            let minNeed = slots >= 4 ? 3.2 : 2.65
                            if gapKeys < minNeed {
                                let short = minNeed - gapKeys
                                let extreme = gapKeys <= 2.52
                                let quadWeight = extreme ? 2800.0 : (allowFlexibleBridge ? 90.0 : 320.0)
                                crowdedSkipPenalty += quadWeight * short * short + (extreme ? 1200.0 : 0.0)
                            }
                        } else if slots == 2 && gapKeys < 1.22 {
                            if isTightRollStep && loF == 1 && notes[k].midi - notes[k - 1].midi == 1
                                && notes.contains(where: { $0.startBeat < pose.beat }) {
                                crowdedSkipPenalty += 120.0
                            }
                            let short = 1.22 - gapKeys
                            crowdedSkipPenalty += (allowFlexibleBridge ? 140.0 : 260.0) * short * short
                        }
                    }
                }
                // Guard against a transient inner note releasing to leave outer fingers squeezing idle fingers inside < 2.65 keys.
                if notes.count == 3
                    && notes[1].startBeat < pose.beat - 1e-6
                    && notes[1].release < min(notes[0].release, notes[2].release) - 1e-6 {
                    let outerSlots = abs(fingers[2] - fingers[0])
                    if outerSlots >= 3 && Double(activeSpanKeys) < 2.65 {
                        let short = 2.65 - Double(activeSpanKeys)
                        let extreme = Double(activeSpanKeys) <= 2.52
                        crowdedSkipPenalty += (extreme ? 2800.0 : (allowFlexibleBridge ? 90.0 : 320.0)) * short * short
                            + (extreme ? 1200.0 : 0.0)
                    }
                }

                if notes.count == 2 {
                    let loF = min(fingers[0], fingers[1])
                    let hiF = max(fingers[0], fingers[1])
                    let insideIdx = sign == 1 ? 0 : 1
                    let outsideIdx = sign == 1 ? 1 : 0
                    let whiteInside = !PianoStageMetrics.keySpec(for: notes[insideIdx].midi).isBlack
                    if spanSemitones == 1
                        && whiteInside
                        && PianoStageMetrics.keySpec(for: notes[outsideIdx].midi).isBlack
                        && (loF == 2 || loF == 3) {
                        spanSoftPenalty += 260.0
                    }
                    if spanSemitones == 2
                        && whiteInside
                        && isTightRollStep
                        && notes.allSatisfy({ $0.durationBeats <= 0.08 })
                        && hiF == 3 {
                        spanSoftPenalty += 55.0
                    }
                    if spanSemitones >= 2 && spanSemitones <= 5 && loF == 1 && hiF == 5 {
                        spanSoftPenalty += allowFlexibleBridge ? 60.0 : 180.0
                    }
                    if spanSemitones >= 3 && spanSemitones <= 5
                        && ((loF == 3 && hiF == 4) || (loF == 4 && hiF == 5)) {
                        spanSoftPenalty += allowFlexibleBridge ? 36.0 : 115.0
                    }
                    if !concertFingering
                        && spanSemitones == 4
                        && loF == 1
                        && hiF == 2
                        && abs(notes[0].startBeat - notes[1].startBeat) <= 0.05
                        && !PianoStageMetrics.keySpec(for: notes[0].midi).isBlack
                        && !PianoStageMetrics.keySpec(for: notes[1].midi).isBlack {
                        // Simultaneous white-key major thirds span 2 white keys; prefer natural 1-3 / 2-4 over stretched 1-2.
                        spanSoftPenalty += allowFlexibleBridge ? 8.0 : 22.0
                    }
                }

                // 两手同时弹相邻三度时让拇指靠近键面，窄双音则收起拇指。
                if closeDyads && !concertFingering && fingers[1 - inner] == 3 {
                    let outerBlack = PianoStageMetrics.keySpec(for: notes[1 - inner].midi).isBlack
                    let preferred = spanSemitones >= 3 && (!innerBlack || outerBlack) ? 1 : 2
                    if fingers[inner] == preferred { spanSoftPenalty -= 80 }
                }
                if closeThumb && fingers[inner] == 1 && fingers[1 - inner] == 3 {
                    spanSoftPenalty -= 64
                } else if notes.count == 1 || (notes.count == 2 && spanSemitones <= 5) {
                    for j in 0..<notes.count {
                        if !PianoStageMetrics.keySpec(for: notes[j].midi).isBlack { continue }
                        if fingers[j] == 1 {
                            spanSoftPenalty += (leap || hint[j] == 1) ? 2.0 : (notes.count == 1 ? 14.5 : 26.0)
                        } else if fingers[j] == 5 {
                            spanSoftPenalty += (leap || hint[j] == 5) ? 2.0 : (notes.count == 1 ? 4.0 : 6.0)
                        }
                    }
                }

                if hasOtherHandNear {
                    let isRight = hand == .right
                    let innerNote = isRight ? notes[0] : notes[notes.count - 1]
                    let innerFinger = isRight ? fingers[0] : fingers[notes.count - 1]
                    let innerIsBlack = innerBlack
                    if gapSemi < -1 && notes.count == 1 && innerFinger == 1 && innerIsBlack {
                        spanSoftPenalty += 18.0
                    }
                    if gapSemi >= -1 && gapSemi <= 6 {
                        if gapSemi <= 2
                            && notes.count == 2
                            && spanSemitones <= 2
                            && abs(fingers[1] - fingers[0]) == 2
                            && notes.allSatisfy({ $0.startBeat == pose.beat && !PianoStageMetrics.keySpec(for: $0.midi).isBlack }) {
                            spanSoftPenalty += 160.0
                        }
                        let heavyInnerLimit: Double = innerFinger == 5 ? 6.0 : (innerFinger == 4 ? 5.0 : (innerFinger == 3 ? 3.0 : -99.0))
                        if !concertFingering
                            && notes.count == 1
                            && gapSemi <= heavyInnerLimit
                            && (!leap || innerNote.durationBeats >= 1.0 || (gapSemi >= 5 && innerFinger == 5)) {
                            spanSoftPenalty += 420.0
                        }
                        let prox = max(0.0, (10.0 - gapSemi) / 10.0)
                        let innerIdle = innerFinger - 1
                        let isSingle = notes.count == 1
                        if innerIdle >= 2 && gapSemi <= (innerIdle >= 3 ? 6.0 : (isSingle ? 4.0 : 5.0)) {
                            spanSoftPenalty += prox * prox * (Double(innerIdle) - 0.5) * (adjacentToCrossing ? 4.0 : 240.0)
                        } else if innerIdle == 1 && gapSemi <= (isSingle ? 3.0 : 5.0) && !innerIsBlack {
                            spanSoftPenalty += prox * 26.0
                        }
                    }
                }

                spanSoftPenalty += crowdedSkipPenalty

                let trill = concertFingering
                    && hand == .right
                    && notes.count == 2
                    && notes[0].durationBeats <= 0.125
                    && notes[1].startBeat < pose.beat
                    && fingers[0] == 2
                    && fingers[1] == 5
                    && spanSemitones < 10

                if isTightRollStep
                    && missingOctaveAnchors
                    && ((notes.count == 2 && spanSemitones == 11)
                        || (spanSemitones >= 12 && abs(fingers[0] - fingers[notes.count - 1]) <= 2)) {
                    spanSoftPenalty += 4200.0
                }

                if notes.count < 5 && !trill {
                    if !allowFlexibleBridge {
                        if missingThumbWide || missingOctaveAnchors || missingPinkyWide3 || missingWideAnchors {
                            spanSoftPenalty += 1200.0
                        }
                        if impossibleAdjacent { spanSoftPenalty += 900.0 }
                    } else if isRollBuildup[pi] == 0 {
                        if missingOctaveAnchors {
                            spanSoftPenalty += 1200.0
                        } else if missingPinkyWide3 {
                            spanSoftPenalty += 950.0
                        } else if missingWideAnchors {
                            spanSoftPenalty += 950.0
                        }
                        if missingThumbWide { spanSoftPenalty += 950.0 }
                        if impossibleAdjacent { spanSoftPenalty += 950.0 }
                    } else {
                        if missingThumbWide || missingWideAnchors || missingOctaveAnchors {
                            spanSoftPenalty += 650.0
                        }
                        if impossibleAdjacent { spanSoftPenalty += 750.0 }
                    }
                }

                var weightedPalmX: Float = 0.0
                for j in 0..<notes.count {
                    let offsetX = fingerSpreadX[fingers[j]] * signFloat
                    weightedPalmX += xs[j] - offsetX * 0.9
                }
                let weightSum = Float(notes.count)
                if activeSpanX > pitch * 4.0 && notes.count > 1 {
                    let midpointX = (xs[0] + xs[xs.count - 1]) * 0.5 + 0.42 * pitch * signFloat
                    weightedPalmX = weightedPalmX * 0.35 + midpointX * weightSum * 0.65
                }
                var x = weightedPalmX / weightSum
                let unit = resolvedSpread * pitch
                var loSigned = -Float.greatestFiniteMagnitude
                var hiSigned = Float.greatestFiniteMagnitude
                for j in 0..<notes.count {
                    let f = fingers[j]
                    let kx = signFloat * xs[j]
                    let loJ = kx - reachMax[f] * unit
                    let hiJ = kx - reachMin[f] * unit
                    if loJ > loSigned { loSigned = loJ }
                    if hiJ < hiSigned { hiSigned = hiJ }
                }
                if loSigned <= hiSigned {
                    let clampedSigned = max(loSigned, min(hiSigned, signFloat * x))
                    x = signFloat * clampedSigned
                } else {
                    x = signFloat * 0.5 * (loSigned + hiSigned)
                    let excessKeys = Double((loSigned - hiSigned) / pitch)
                    spanSoftPenalty += excessKeys * excessKeys * 2400.0
                }

                let storedSane = isStoredFingerLocallySane(pi)
                var shape = spanSoftPenalty
                for j in 0..<notes.count {
                    let reach = Double((xs[j] - x - fingerSpreadX[fingers[j]] * signFloat * resolvedSpread) / pitch)
                    let marked = notes[j].finger
                    shape += reach * reach
                    if let h = hint[j], fingers[j] != h {
                        shape += 64.0
                    }
                    if marked >= 1 && marked <= 5 && fingers[j] != marked {
                        let supported = hint[j] == marked || (!phrase && leap && (marked == 1 || marked == 5))
                        let saneEditorial = storedSane
                            && !phrase
                            && !leap
                            && !across
                            && (to < 0 || jump != 0)
                            && notes.count <= 3
                            && (notes.count == 1 || notes[j].durationBeats > 0.15 || spanSemitones >= 7)
                        let deliberate = saneEditorial && bpm <= 120.0
                        shape += concertFingering ? 480.0 : (supported ? 16.0 : (deliberate ? 10.0 : (saneEditorial ? 4.5 : 0.65)))
                    }
                }

                let option = FingeringChoice(
                    fingers: fingers,
                    x: x,
                    cost: prevPose != nil ? .infinity : shape,
                    parent: nil
                )
                if let p = prevPose {
                    let dtPose = pose.beat - p.beat
                    let isConnectedStep = dtPose <= 0.65 || (dtPose <= 1.05 && rest <= 0.15 && p.notes.count == 1)
                    let inwardScale = notes.count == 1 && p.notes.count == 1 && jump < 0 && abs(jump) <= 2
                        && pi > 1 && notes[0].finger == 0 && hint[0] == nil && dtPose <= 0.65
                        && p.beat - poses[pi - 2].beat <= 0.65 && poses[pi - 2].notes.count == 1
                        && (1...2).contains((poses[pi - 2].notes[0].midi - p.notes[0].midi) * sign)
                    for old in choices {
                        let dx = Double((x - old.x) / pitch)
                        var penalty = dx * dx * 0.36
                        var legato = false
                        for k in 0..<p.notes.count {
                            let pn = p.notes[k]
                            if pn.release < pose.beat - max(0.0, rest) - 1e-6 { continue }
                            let keyX = PianoStageMetrics.keySpec(for: pn.midi).x
                            let f = old.fingers[k]
                            var allOk = true
                            for j in 0..<notes.count {
                                let mn = notes[j]
                                let gap = (xs[j] - keyX) * signFloat / pitch
                                if single
                                    && pn.release <= pose.beat + 1e-6
                                    && abs(jump) <= 5
                                    && ((jump > 0 && fingers[j] == 1 && (f == 3 || f == 4))
                                        || (jump < 0 && f == 1 && (fingers[j] == 3 || fingers[j] == 4))
                                        || (jump < 0 && abs(jump) <= 4 && f == 1 && fingers[j] == 2 && !inwardScale)) {
                                    continue
                                }
                                let orderMatch = signInt(mn.midi - pn.midi) == signInt(fingers[j] - f) * sign
                                let maxGap = (reachMax[fingers[j]] - reachMin[f]) * maxPalmSpreadX
                                let minGap = (reachMin[fingers[j]] - reachMax[f]) * maxPalmSpreadX
                                if !orderMatch || gap > maxGap || gap < minGap {
                                    allOk = false
                                    break
                                }
                            }
                            if allOk {
                                legato = true
                                break
                            }
                        }
                        if !legato { penalty += 8.0 }

                        if octaveLink[pi] != 0 || (abs(jump) >= 5 && dtPose <= 0.600001) {
                            if from >= 0 && from < old.fingers.count && to >= 0 && to < fingers.count {
                                let inner = jump > 0 ? old.fingers[from] : fingers[to]
                                let outer = jump > 0 ? fingers[to] : old.fingers[from]
                                if inner > outer {
                                    penalty += (abs(jump) >= 12 && outer >= 2) ? 460.0 : (abs(jump) >= 5 ? 380.0 : 85.0)
                                } else if inner == outer {
                                    penalty += abs(jump) >= 5 ? 380.0 : 85.0
                                }
                                if abs(jump) >= 7 {
                                    penalty += Double(4 * (max(0, inner - 2) + max(0, 4 - outer)))
                                    if abs(jump) >= 12 {
                                        penalty += Double((inner - 1 + 5 - outer) * 6)
                                    }
                                }
                            }
                        } else if !concertFingering && from >= 0 && to >= 0 && from < old.fingers.count && to < fingers.count && isConnectedStep && abs(jump) >= 1 && abs(jump) <= 4 {
                            // Penalize non-thumb crossing over non-thumb on connected steps (e.g. 5->4 going up).
                            let fPrev = old.fingers[from]
                            let fCur = fingers[to]
                            let reversed = jump > 0 ? (fCur < fPrev) : (fCur > fPrev)
                            if reversed && fPrev >= 2 && fCur >= 2 && hint[to] != fCur {
                                let prevSpec = PianoStageMetrics.keySpec(for: p.notes[from].midi)
                                let curSpec = PianoStageMetrics.keySpec(for: notes[to].midi)
                                let oneBlack = prevSpec.isBlack != curSpec.isBlack
                                let classicChromaticCross = abs(jump) == 1 && oneBlack
                                    && ((jump > 0 && !prevSpec.isBlack && curSpec.isBlack && fPrev >= 4 && fCur <= 4)
                                        || (jump < 0 && prevSpec.isBlack && !curSpec.isBlack && fPrev <= 4 && fCur >= 4))
                                if !classicChromaticCross {
                                    penalty += abs(jump) >= 2 ? 115.0 : 85.0
                                }
                            }
                        }

                        for j in 0..<notes.count {
                            for k in 0..<p.notes.count {
                                let sameKey = notes[j].midi == p.notes[k].midi
                                let sameFinger = fingers[j] == old.fingers[k]
                                if sameKey && !sameFinger {
                                    if notes[j].id == p.notes[k].id {
                                        let tightWeight: Double
                                        if isBuildupTransition {
                                            tightWeight = 50000.0
                                        } else if isTightRollStep {
                                            tightWeight = (notes.count == 2 && spanSemitones >= 8 && pose.beat - p.beat < 0.06)
                                                ? 4000.0
                                                : (notes[j].release - pose.beat > 0.14 ? 8500 : 8000)
                                        } else {
                                            tightWeight = dtPose <= 0.18 && notes[j].release - pose.beat > 0.05 ? 2400 : 240
                                        }
                                        penalty += tightWeight
                                    } else {
                                        penalty += hint[j] != nil ? 0.0 : 6.0
                                    }
                                }
                                if !sameKey && sameFinger {
                                    let isEdgeFollow = !concertFingering
                                        && notes.count == 1
                                        && p.notes.count >= 2
                                        && to >= 0
                                        && ((sign == 1 && k == p.notes.count - 1 && notes[j].midi < p.notes[k].midi)
                                            || (sign == -1 && k == 0 && notes[j].midi > p.notes[k].midi))
                                        && abs(notes[j].midi - p.notes[k].midi) <= 4
                                    if !concertFingering && ((j == to && k == from) || isEdgeFollow) && hint[j] == nil && isConnectedStep {
                                        let dm = notes[j].midi - p.notes[k].midi
                                        let blackSlide = abs(dm) == 1
                                            && PianoStageMetrics.keySpec(for: p.notes[k].midi).isBlack
                                            && !PianoStageMetrics.keySpec(for: notes[j].midi).isBlack
                                        penalty += blackSlide ? 5.0 : (abs(dm) <= 4 ? 38.0 : 28.0)
                                    } else {
                                        penalty += 5.0
                                    }
                                }
                            }
                        }

                        let cost = old.cost + shape + penalty * connected
                        if cost < option.cost {
                            option.cost = cost
                            option.parent = old
                        }
                    }
                }
                nextChoices.append(option)
            }
            choices = nextChoices
            prevPoseIndex = pi
        }

        guard !choices.isEmpty else { return }
        var best = choices[0]
        for candidate in choices.dropFirst() where candidate.cost < best.cost {
            best = candidate
        }

        var pi = poses.count - 1
        while pi >= 0 {
            if poses[pi].notes.isEmpty {
                pi -= 1
                continue
            }
            poses[pi].x = best.x
            for j in 0..<poses[pi].notes.count where j < best.fingers.count {
                poses[pi].notes[j].finger = best.fingers[j]
            }
            let pNotes = poses[pi].notes
            let needsBlackReach = pNotes.contains { PianoStageMetrics.keySpec(for: $0.midi).isBlack }
            let thumbNeedsBlack = pNotes.contains { $0.finger == 1 && PianoStageMetrics.keySpec(for: $0.midi).isBlack }
            let pinkyNeedsBlack = pNotes.contains { $0.finger == 5 && PianoStageMetrics.keySpec(for: $0.midi).isBlack }
            var hasInnerSemitonePair = false
            if needsBlackReach && !thumbNeedsBlack && !pinkyNeedsBlack && pNotes.count >= 2 {
                for k in 1..<pNotes.count {
                    let sA = PianoStageMetrics.keySpec(for: pNotes[k - 1].midi)
                    let sB = PianoStageMetrics.keySpec(for: pNotes[k].midi)
                    if abs(sB.x - sA.x) < 0.17
                        && sA.isBlack != sB.isBlack
                        && abs(pNotes[k].finger - pNotes[k - 1].finger) == 1 {
                        hasInnerSemitonePair = true
                        break
                    }
                }
            }
            let activeSpanX = PianoStageMetrics.keySpec(for: pNotes[pNotes.count - 1].midi).x
                - PianoStageMetrics.keySpec(for: pNotes[0].midi).x
            let isWideBlackChord = needsBlackReach && activeSpanX >= pitch * 4.2
            let blackShiftZ: Float
            if thumbNeedsBlack {
                blackShiftZ = -0.50
            } else if isWideBlackChord {
                blackShiftZ = -0.24
            } else if hasInnerSemitonePair {
                blackShiftZ = -0.04
            } else if needsBlackReach {
                blackShiftZ = -0.18
            } else {
                blackShiftZ = 0.0
            }
            poses[pi].blackShift = blackShiftZ
            if let parent = best.parent {
                best = parent
            }
            pi -= 1
        }

        planTransfers(poses: &poses, sign: sign, concertFingering: concertFingering, bpm: bpm, pedalEvents: pedalEvents)
        if !otherPoses.isEmpty && !concertFingering {
            clearInterleavedChords(poses: &poses, other: otherPoses, sign: sign, bpm: bpm, pedalEvents: pedalEvents)
            repositionHolds(poses: &poses, other: otherPoses, sign: sign, bpm: bpm)
        }
    }

    // MARK: - Post-Passes (#100 Reposition Holds, Clear Interleaved Chords, Hand-Offs, Transfers)

    private static func repositionHolds(
        poses: inout [PlannedHandPose],
        other: [PlannedHandPose],
        sign: Int,
        bpm: Double
    ) {
        var cursor = 0
        var i = 0
        while i < poses.count {
            defer { i += 1 }
            let p = poses[i]
            if p.notes.count < 2 { continue }
            var heldIdx = 0
            for idx in 1..<p.notes.count where p.notes[idx].release > p.notes[heldIdx].release {
                heldIdx = idx
            }
            let held = p.notes[heldIdx]
            if held.finger < 3 || (held.isCrossover ?? false) { continue }
            var free = -Double.infinity
            for idx in 0..<p.notes.count where idx != heldIdx {
                if p.notes[idx].release > free {
                    free = p.notes[idx].release
                }
            }
            let nextPose = i + 1 < poses.count ? poses[i + 1] : nil
            let end = min(held.release, nextPose?.beat ?? .infinity)
            if min(free - p.beat, end - free) < bpm * 0.035 / 60.0 || free <= p.beat + 1e-6 {
                continue
            }
            if let next = nextPose,
               next.notes.contains(where: { $0.id == held.id }) && next.beat < free + 0.15 {
                continue
            }
            while cursor < other.count && other[cursor].beat < free {
                cursor += 1
            }
            var gap = Double.infinity
            let startJ = max(0, cursor - 1)
            for j in startJ..<other.count {
                if other[j].beat >= end { break }
                for n in other[j].notes {
                    let oriented = (held.midi - n.midi) * sign
                    if n.release > free && oriented >= 0 {
                        gap = min(gap, Double(oriented))
                    }
                }
            }
            if gap > 6.0 { continue }

            let spec = PianoStageMetrics.keySpec(for: held.midi)
            let longChange = !spec.isBlack && held.finger == 5 && gap > 2
                && p.notes.last!.midi - p.notes[0].midi < 12
                && abs(p.x - (spec.x - Float(sign) * fingerSpreadX[1])) > 4 * PianoStageMetrics.whiteKeyPitch
            let finger = longChange ? 3 : (spec.isBlack ? 2 : 1)
            let x = spec.x - Float(sign) * fingerSpreadX[finger]
            if free - p.beat <= HandReach.rolledChordMaxStepBeats && end - free < 0.5 {
                continue
            }
            let travel = min(p.travel, (end - free) * 0.5)
            poses[i].travel = end - free >= 0.25 ? min((free - p.beat) * 0.35, bpm * 0.07 / 60.0) : 0.0
            var subContact = held
            subContact.finger = finger
            i += 1
            poses.insert(
                PlannedHandPose(
                    beat: free,
                    notes: [subContact],
                    x: x,
                    spread: 1.0,
                    blackShift: spec.isBlack ? -0.18 : 0.0,
                    travel: travel,
                    clearBy: nil
                ),
                at: i
            )
        }
    }

    private static func clearInterleavedChords(
        poses: inout [PlannedHandPose],
        other: [PlannedHandPose],
        sign: Int, bpm: Double, pedalEvents: [PedalEvent]
    ) {
        let signFloat = Float(sign)
        let pitch = PianoStageMetrics.whiteKeyPitch
        var cursor = 0
        for i in 0..<poses.count {
            let pBeat = poses[i].beat
            while cursor < other.count && other[cursor].beat < pBeat {
                cursor += 1
            }
            // 换手前给接手的和弦留出空间。没有踏板覆盖时只松开即将重击的键。
            let stop = poses[i].notes.map(\.release).max() ?? pBeat
            let next = i + 1 < poses.count ? poses[i + 1] : nil
            if (next?.beat ?? .infinity) > stop + 0.06 && stop - pBeat >= 0.16 {
                let lead = min((stop - pBeat) * 0.4, bpm / 60 * 0.17)
                for q in other[cursor...] {
                    if q.beat > stop + 0.16 { break }
                    let point = q.beat - lead
                    guard q.beat >= stop - 0.051, point >= pBeat else { continue }
                    let arriving = q.notes.filter { $0.startBeat == q.beat }
                    let radius = arriving.count >= 2 && q.beat <= stop + 0.08 ? 2 : 0
                    guard poses[i].notes.contains(where: { n in
                        n.release > point && arriving.contains { abs($0.midi - n.midi) <= radius }
                    }) else { continue }
                    let covered = pedalEvents.contains { $0.startBeat <= point && $0.endBeat >= stop }
                    for k in poses[i].notes.indices {
                        let n = poses[i].notes[k]
                        if covered {
                            poses[i].notes[k].release = min(n.release, point)
                        } else if q.beat > stop && arriving.contains(where: { $0.midi == n.midi }) {
                            poses[i].notes[k].release = min(n.release, max(point, q.beat - bpm / 60 * 0.075))
                        }
                    }
                }
            }
            if poses[i].notes.count == 1 {
                let n = poses[i].notes[0]
                if next?.notes.contains(where: { $0.id == n.id }) != true {
                    for q in other[cursor...] {
                        if q.beat >= n.release { break }
                        if q.beat > pBeat + 0.05 && n.release - q.beat <= 0.015 && q.notes.count >= 2
                            && q.notes[0].midi < n.midi && n.midi < q.notes.last!.midi {
                            poses[i].notes[0].release = q.beat - 0.002
                            break
                        }
                    }
                }
                let spec = PianoStageMetrics.keySpec(for: n.midi)
                if spec.isBlack && n.finger == 5 {
                    let startJ = max(0, cursor - 1)
                    let endJ = min(cursor, other.count - 1)
                    if startJ <= endJ {
                        for j in startJ...endJ {
                            let q = other[j]
                            guard let low = q.notes.first, let high = q.notes.last else { continue }
                            if q.beat <= pBeat
                                && low.release > pBeat
                                && high.release > pBeat
                                && low.midi < n.midi
                                && high.midi > n.midi {
                                poses[i].x += signFloat * pitch * 0.36
                                poses[i].blackShift = -0.3
                                break
                            }
                        }
                    }
                }
                if n.finger != 2 || spec.isBlack { continue }
                let startJ = max(0, cursor - 1)
                let endJ = min(cursor, other.count - 1)
                if startJ <= endJ {
                    for j in startJ...endJ {
                        if other[j].beat <= pBeat
                            && other[j].notes.contains(where: { $0.release > pBeat && abs($0.midi - n.midi) <= 2 }) {
                            poses[i].x = spec.x + signFloat * pitch * 0.28
                        }
                    }
                }
                continue
            }

            if i + 1 < poses.count {
                let nextNotes = poses[i + 1].notes
                if nextNotes.contains(where: { m in poses[i].notes.contains(where: { $0.id == m.id }) }) {
                    continue
                }
            }
            let end = poses[i].notes.map(\.release).max() ?? pBeat
            for j in cursor..<other.count {
                if other[j].beat >= end { break }
                let q = other[j]
                guard let low = q.notes.first?.midi, let high = q.notes.last?.midi else { continue }
                if !poses[i].notes.contains(where: { $0.midi > low && $0.midi < high }) { continue }
                if q.beat == pBeat && poses[i].notes.allSatisfy({ $0.durationBeats <= 0.15 }) {
                    for k in 0..<poses[i].notes.count {
                        let clipped = pBeat + poses[i].notes[k].durationBeats * 0.70
                        poses[i].notes[k].release = min(poses[i].notes[k].release, clipped)
                    }
                } else if q.beat >= pBeat + 0.12 && end <= q.beat + 0.25 && high - low >= 10 {
                    for k in 0..<poses[i].notes.count {
                        poses[i].notes[k].release = min(poses[i].notes[k].release, q.beat - 0.02)
                    }
                    break
                }
            }
        }
    }

    private static func planHandOffs(
        poses: inout [PlannedHandPose],
        other: [PlannedHandPose],
        sign: Int
    ) {
        guard poses.count >= 2 else { return }
        let signFloat = Float(sign)
        let pitch = PianoStageMetrics.whiteKeyPitch
        var cursor = 0
        for i in 0..<(poses.count - 1) {
            let pose = poses[i]
            let next = poses[i + 1]
            if (next.x - pose.x) * signFloat < 3.0 * pitch { continue }
            while cursor < other.count && other[cursor].beat <= pose.beat {
                cursor += 1
            }
            for j in cursor..<other.count {
                if other[j].beat >= next.beat { break }
                let arrival = other[j]
                let step = arrival.beat - pose.beat
                if step < 0.1 || (pose.x - arrival.x) * signFloat > 4.0 * pitch { continue }
                let end = pose.notes.map(\.release).max() ?? pose.beat
                if abs(end - arrival.beat) > 0.061 { continue }
                let travel = min(step * 0.76, pose.travel)
                poses[i].clearBy = arrival.beat
                poses[i].travel = travel
                for k in 0..<poses[i].notes.count {
                    poses[i].notes[k].release = min(poses[i].notes[k].release, arrival.beat - travel)
                }
                break
            }
        }
    }

    static func planTransfers(
        poses: inout [PlannedHandPose],
        sign: Int,
        concertFingering: Bool,
        bpm: Double,
        pedalEvents: [PedalEvent]
    ) {
        guard poses.count >= 2 else { return }
        let signFloat = Float(sign)
        let pitch = PianoStageMetrics.whiteKeyPitch
        func keyPos(_ note: PlannedContact) -> Float {
            PianoStageMetrics.keySpec(for: note.midi).x * signFloat / pitch
        }

        if concertFingering {
            for i in 0..<(poses.count - 1) {
                let pose = poses[i]
                let next = poses[i + 1]
                if pose.notes.count != 1 || next.beat - pose.beat > 0.26 || next.notes.isEmpty { continue }
                let n = pose.notes[0]
                let f = n.finger
                if abs(n.midi - next.notes[0].midi) < 7 { continue }
                let x = signFloat * pose.x / pitch
                let dx = signFloat * next.x / pitch - x
                let bias = max(-0.75, min(0.75, dx * 0.32))
                let minReach: Float = (f == 1 && PianoStageMetrics.keySpec(for: n.midi).isBlack) ? -3.0 : reachMin[f]
                let lo = keyPos(n) - reachMax[f]
                let hi = keyPos(n) - minReach
                let clamped = max(lo, min(hi, x + bias))
                poses[i].x = signFloat * pitch * clamped
            }
        }

        var pedalIdx = 0
        for i in 0..<(poses.count - 1) {
            let poseBeat = poses[i].beat
            let nextBeat = poses[i + 1].beat
            var reattackLiftById = Set<String>()

            for k in 0..<poses[i].notes.count {
                let n = poses[i].notes[k]
                var nextSameBeat = Double.infinity
                for pkIdx in (i + 1)..<poses.count {
                    let pk = poses[pkIdx]
                    if pk.beat > n.endBeat + 0.5 { break }
                    if pk.beat <= n.startBeat + 1e-6 { continue }
                    if pk.notes.contains(where: { $0.midi == n.midi && $0.id != n.id && abs($0.startBeat - pk.beat) < 1e-4 }) {
                        nextSameBeat = pk.beat
                        break
                    }
                }
                if nextSameBeat.isFinite {
                    reattackLiftById.insert(n.id)
                    let stepBeats = max(0.05, nextSameBeat - n.startBeat)
                    let liftBeats = min((0.075 * bpm) / 60.0, stepBeats * 0.38)
                    poses[i].notes[k].release = min(poses[i].notes[k].release, nextSameBeat - liftBeats)
                }
            }

            let travelWindow = (nextBeat - poseBeat) * 0.85
            let next = poses[i + 1]
            if next.notes.count >= 2 && abs(next.x - poses[i].x) > pitch * 3.5
                && next.notes.contains(where: { $0.startBeat == nextBeat }) {
                for k in poses[i].notes.indices {
                    let held = poses[i].notes[k]
                    guard let target = next.notes.first(where: { $0.id == held.id }),
                          abs(held.finger - target.finger) >= 3,
                          i + 2 >= poses.count || !poses[i + 2].notes.contains(where: { $0.id == held.id }) else { continue }
                    let grip = next.notes.filter { $0.id != held.id }
                    // 普通双音保持到谱面结束。只有拇指大跳后原键还要重击时才提前换位。
                    if grip.count == 1 {
                        guard travelWindow >= 0.095 * bpm / 60, held.finger == 1, held.isCrossover != true,
                              reattackLiftById.contains(held.id), grip[0].finger == 1, grip[0].isCrossover != true,
                              abs(grip[0].midi - held.midi) >= 7 else { continue }
                    }
                    let earliest = nextBeat - min(travelWindow, 0.235 * bpm / 60)
                    guard pedalEvents.contains(where: { $0.startBeat <= earliest && $0.endBeat >= target.release }),
                          grip.allSatisfy({ $0.startBeat == nextBeat }), isPlayableGrip(grip, sign: sign) else { continue }
                    if grip.count >= 3 && grip.last!.midi - grip[0].midi >= 8 && !grip.contains(where: { $0.finger == 5 }) { continue }
                    poses[i + 1].notes = grip
                    poses[i].notes[k].release = min(held.release, nextBeat)
                    break
                }
            }

            let end = poses[i].notes.map(\.release).max() ?? poseBeat
            let gap = nextBeat - end
            while pedalIdx < pedalEvents.count && pedalEvents[pedalIdx].endBeat < nextBeat {
                pedalIdx += 1
            }
            if gap > 1e-6 && gap <= 0.055
                && pedalIdx < pedalEvents.count
                && pedalEvents[pedalIdx].startBeat <= end {
                for k in 0..<poses[i].notes.count {
                    let n = poses[i].notes[k]
                    if reattackLiftById.contains(n.id) { continue }
                    if n.release < end - 1e-6 { continue }
                    poses[i].notes[k].release = nextBeat
                }
            }

            let nextXKeys = poses[i + 1].x * signFloat / pitch
            let nextNotes = poses[i + 1].notes
            var held = poses[i].notes.filter { n in
                n.release >= nextBeat - 1e-6
                    && nextNotes.allSatisfy { m in
                        signInt(m.midi - n.midi) == signInt(m.finger - n.finger) * sign
                    }
            }
            held.sort { abs(keyPos($0) - nextXKeys) < abs(keyPos($1) - nextXKeys) }
            if let anchorHeld = held.first {
                let shared = nextNotes + [anchorHeld]
                let preferred = nextXKeys * 0.65 + (poses[i].x * signFloat / pitch) * 0.35
                for stepIdx in 0...6 {
                    let scale = min(maxPalmSpreadX, poses[i + 1].spread + Float(stepIdx) * 0.04)
                    var lo = -Float.greatestFiniteMagnitude
                    var hi = Float.greatestFiniteMagnitude
                    for sNote in shared {
                        let kp = keyPos(sNote)
                        lo = max(lo, kp - reachMax[sNote.finger] * scale)
                        hi = min(hi, kp - reachMin[sNote.finger] * scale)
                    }
                    if lo <= hi {
                        poses[i + 1].spread = scale
                        poses[i + 1].x = max(lo, min(hi, preferred)) * signFloat * pitch
                        break
                    }
                    if scale >= maxPalmSpreadX - 1e-6 { break }
                }
            }

            let dist = abs(poses[i + 1].x - poses[i].x) / pitch
            let travelSeconds = 0.095 + min(0.14, Double(dist) * 0.012)
            let travel = min(travelWindow, travelSeconds * bpm / 60.0)
            poses[i].travel = travel

            let nextXAfter = poses[i + 1].x
            let nextSpreadAfter = poses[i + 1].spread
            let nextBlackShift = poses[i + 1].blackShift
            let poseBlackShift = poses[i].blackShift
            let toBlackThumb = nextNotes.contains { $0.finger == 1 && $0.startBeat == nextBeat && PianoStageMetrics.keySpec(for: $0.midi).isBlack }
                && !poses[i].notes.contains { $0.finger == 1 && PianoStageMetrics.keySpec(for: $0.midi).isBlack }

            for k in 0..<poses[i].notes.count {
                let n = poses[i].notes[k]
                let dest = nextNotes.first(where: { $0.finger == n.finger })
                if dest?.midi == n.midi
                    || nextNotes.contains(where: { $0.id == n.id }) {
                    continue
                }
                let reach = (keyPos(n) - nextXAfter * signFloat / pitch) / nextSpreadAfter
                let overflow = max(reachMin[n.finger] - reach, reach - reachMax[n.finger])
                let specN = PianoStageMetrics.keySpec(for: n.midi)
                let blackBackout = specN.isBlack && nextBlackShift - poseBlackShift > 0.14
                let lift = max(
                    dest != nil ? 0.65 : 0.0,
                    overflow > 0.001 ? min(0.92, 0.55 + Double(overflow) * 0.25) : 0.0,
                    dist > 1.2 || toBlackThumb ? 0.72 : 0.0,
                    blackBackout ? 0.80 : 0.0
                )
                if lift > 0.0 {
                    let contact = (concertFingering && nextBeat - poseBeat <= 0.061)
                        ? min((nextBeat - poseBeat) * 0.5, bpm / 3600.0)
                        : 0.0
                    let pedalHold = pedalIdx < pedalEvents.count ? pedalEvents[pedalIdx] : nil
                    let catchBeat = dest == nil && nextNotes.count == 1 && abs(n.midi - nextNotes[0].midi) <= 12
                        && n.endBeat > nextBeat + HandReach.beatEps && n.release == nextBeat
                        && (pedalHold?.startBeat ?? .infinity) <= nextBeat && (pedalHold?.endBeat ?? -.infinity) > nextBeat
                        ? pedalHold!.startBeat : -.infinity
                    poses[i].notes[k].release = min(
                        poses[i].notes[k].release,
                        max(poseBeat + contact, catchBeat, nextBeat - travel * lift)
                    )
                }
            }
        }
    }

    // 整组已落稳且同一段踏板可承接书写尾音时，只缩短物理触键。
    static func relaxPedalledHolds(poses: inout [PlannedHandPose], bpm: Double, pedalEvents: [PedalEvent]) {
        guard !pedalEvents.isEmpty else { return }
        let q = (bpm.isFinite && bpm > 0 ? bpm : 120) / 60
        let eps = HandReach.beatEps
        func clamp(_ value: Double, _ lo: Double, _ hi: Double) -> Double { max(lo, min(hi, value)) }
        for i in poses.indices {
            let pose = poses[i]
            let next = i + 1 < poses.count ? poses[i + 1] : nil
            let notes = pose.notes
            guard notes.contains(where: { abs($0.startBeat - pose.beat) < eps }),
                  next?.notes.contains(where: { n in notes.contains { $0.id == n.id } }) != true else { continue }
            let lastAttack = notes.map(\.startBeat).max()!
            let writtenEnd = notes.map(\.endBeat).max()!
            let availableEnd = min(notes.map(\.release).min()!, next?.beat ?? .infinity)
            let span = notes.last!.midi - notes[0].midi
            let leap = next.map { Double(abs($0.x - pose.x) / PianoStageMetrics.whiteKeyPitch) } ?? 0
            let wide = span >= 9, moving = leap >= 4
            if let next, notes.count == 1 && next.notes.count == 1 && !moving
                && (notes[0].midi > 53 || abs(next.notes[0].midi - notes[0].midi) <= 4)
                && (next.beat - writtenEnd) / q < 0.65 { continue }
            if (availableEnd - lastAttack) / q < (moving ? 0.7 : (wide ? 0.85 : 1.2)) { continue }
            let v = notes.map { clamp($0.velocity, 0, 1) }.max()!
            let dwellSec = moving ? clamp(0.32 + 0.14 * v + 0.12 / q, 0.38, 0.60)
                : (wide ? clamp(0.36 + 0.14 * v + 0.10 / q, 0.44, 0.58)
                    : clamp(0.66 + 0.16 * v + 0.16 / q, 0.78, 0.96))
            let naturalRelease = max(pose.beat, lastAttack + dwellSec * q)
            let barlineClearance = min(0.16, 0.12 * q)
            let tailThreshold = next != nil && next!.beat <= writtenEnd + eps ? writtenEnd - barlineClearance : writtenEnd
            guard let pedal = pedalEvents.first(where: { p in
                let candidate = max(naturalRelease, p.startBeat + 0.04 * q)
                return p.endBeat >= tailThreshold - eps && candidate <= availableEnd - 0.18 * q
                    && candidate <= p.endBeat - 0.06 * q
            }) else { continue }
            let release = max(naturalRelease, pedal.startBeat + 0.04 * q)
            let freeSec = next.map { ($0.beat - release) / q } ?? .infinity
            let minFreeSec = moving ? clamp(0.24 + leap * 0.025, 0.34, 0.60) : (wide ? 0.56 : 0.65)
            if freeSec < minFreeSec { continue }
            for k in notes.indices { poses[i].notes[k].release = min(notes[k].release, release) }
            poses[i].pedalRelaxed = true
            if let next, moving { poses[i].travel = max(pose.travel, (pose.clearBy ?? next.beat) - release) }
        }
    }
}

// MARK: - Translucent 3D Hands SceneKit Node

/// Drives left and right 25-bone crystal translucent pianist hands over the 88-key grand piano
/// using PianoVis's score-level hand planner, coupled-arch analytical 3-segment finger IK solver,
/// key-surface clearance, two-hand separation + depth/arch stagger, idle thumb tuck, and theme sync.
final class TranslucentHands3DNode: SCNNode {
    private static let handScale: Float = GLBHandLoader.handScale
    private static let invHandScale: Float = 1.0 / GLBHandLoader.handScale

    // Natural resting Z landing offsets inward from keyFrontZ on white keys
    private static let whiteStrikeZOffset: [Int: Float] = [
        1: -0.14, // z = +0.60
        2: -0.34, // z = +0.40
        3: -0.38, // z = +0.36
        4: -0.34, // z = +0.40
        5: -0.24, // z = +0.50
    ]

    // Natural relaxed pianist C-arch resting tip offsets relative to each knuckle (aligned meters)
    private static let restCurveLocal: [Int: SIMD3<Float>] = [
        1: SIMD3<Float>(0.016, -0.006, -0.077),
        2: SIMD3<Float>(-0.004, -0.014, -0.068),
        3: SIMD3<Float>(-0.007, -0.017, -0.073),
        4: SIMD3<Float>(-0.014, -0.014, -0.068),
        5: SIMD3<Float>(-0.014, -0.010, -0.056),
    ]
    private static let tuckedThumbLocal = SIMD3<Float>(0.013, -0.010, -0.076)
    private static let tuckedPinkyLocal = SIMD3<Float>(-0.009, -0.012, -0.056)

    private static let activeTipYPad: [Int: Float] = [
        1: 0.090,
        2: 0.080,
        3: 0.090,
        4: 0.085,
        5: 0.068,
    ]

    // Physical fingertip skin radii for idle key-surface clearance
    private static let fingerTipSkinRadius: [Int: Float] = [
        1: 0.105,
        2: 0.094,
        3: 0.105,
        4: 0.100,
        5: 0.078,
    ]

    private static let idleHoverMarginBase: Float = 0.030
    private static let palmMinYOffset: Float = 0.37

    private static let idleMaxSplayRad: [Int: Float] = [
        1: 32.0 * .pi / 180.0,
        2: 14.0 * .pi / 180.0,
        3: 12.0 * .pi / 180.0,
        4: 14.0 * .pi / 180.0,
        5: 18.0 * .pi / 180.0,
    ]

    private static let activeMaxSplayRad: [Int: Float] = [
        1: 50.0 * .pi / 180.0,
        2: 27.0 * .pi / 180.0,
        3: 26.0 * .pi / 180.0,
        4: 27.0 * .pi / 180.0,
        5: 33.0 * .pi / 180.0,
    ]

    private static let minPalmSeparationX: Float = PianoStageMetrics.whiteKeyPitch * 7.6
    private static let idleYieldPalmSeparationX: Float = PianoStageMetrics.whiteKeyPitch * 7.8
    private static let bothIdlePalmSeparationX: Float = PianoStageMetrics.whiteKeyPitch * 7.6
    private static let crossingTriggerGapX: Float = PianoStageMetrics.whiteKeyPitch * 0.5
    private static let maxPushReachOffsetX: Float = PianoStageMetrics.whiteKeyPitch * 0.85
    private static let maxCollisionYawRad: Float = 0.18
    private static let crossingLiftY: Float = 0.44
    private static let crossingUpperShiftZ: Float = -0.18
    private static let crossingLowerShiftZ: Float = 0.08
    private static let minAdjTipGapX: Float = PianoStageMetrics.whiteKeyPitch * 0.62
    private static let phalanxCapsuleR: [Int: (Float, Float, Float)] = [
        1: (0.130, 0.095, 0.088),
        2: (0.092, 0.082, 0.076),
        3: (0.092, 0.082, 0.078),
        4: (0.085, 0.076, 0.074),
        5: (0.076, 0.070, 0.064),
    ]
    private static let palmCollisionSpheres: [(x: Float, y: Float, z: Float, r: Float)] = [
        (0, -0.08, -0.05, 0.25),
        (-0.28, -0.10, -0.45, 0.21),
        (0.18, -0.08, -0.62, 0.21),
    ]

    private static func thumbMinReachForNotes(_ notes: [PlannedContact]) -> Float {
        guard notes.count >= 2 else { return -2.65 }
        var minX = Float.greatestFiniteMagnitude
        var maxX = -Float.greatestFiniteMagnitude
        for n in notes {
            let x = PianoStageMetrics.keySpec(for: n.midi).x
            if x < minX { minX = x }
            if x > maxX { maxX = x }
        }
        let spanKeys = (maxX - minX) / PianoStageMetrics.whiteKeyPitch
        let t = HandPlanner.smoothstepFloat(spanKeys, 3.5, 5.5)
        return -2.65 + (HandPlanner.reachMin[1] - (-2.65)) * t
    }

    private static func maxOutwardPushForNotes(
        rig: HandRigState,
        notes: [PlannedContact],
        rawX: Float,
        spanNotes: [PlannedContact]? = nil
    ) -> Float {
        guard !notes.isEmpty else { return maxPushReachOffsetX }
        let unit = rig.targetSpreadX * PianoStageMetrics.whiteKeyPitch
        let thumbMin = thumbMinReachForNotes(spanNotes ?? notes)
        var maxPush = maxPushReachOffsetX
        for n in notes {
            let f = max(1, min(5, n.finger))
            let spec = PianoStageMetrics.keySpec(for: n.midi)
            let minReach: Float = f == 1 ? (spec.isBlack ? max(-2.65, thumbMin) : thumbMin) : HandPlanner.reachMin[f]
            let hiSigned = rig.sign * spec.x - minReach * unit
            let allow = max(0.0, hiSigned - rig.sign * rawX)
            if allow < maxPush { maxPush = allow }
        }
        return maxPush
    }

    private static func activeSpanNotes(
        rig: HandRigState,
        isPlaying: Bool,
        currentBeat: Double,
        effectiveBpm: Double
    ) -> [PlannedContact] {
        guard isPlaying, !rig.activeContacts.isEmpty,
              rig.poseIndex >= 0, rig.poseIndex + 1 < rig.poses.count else {
            return rig.activeContacts
        }
        let cur = rig.poses[rig.poseIndex]
        let upcoming = rig.poses[rig.poseIndex + 1]
        if upcoming.beat == cur.beat || upcoming.notes.count <= rig.activeContacts.count {
            return rig.activeContacts
        }
        let secToAttack = ((upcoming.beat - currentBeat) * 60.0) / max(1.0, effectiveBpm)
        if secToAttack < 0.0 || secToAttack > 0.16 {
            return rig.activeContacts
        }
        if rig.activeContacts.contains(where: { an in upcoming.notes.contains(where: { $0.id == an.id }) }) {
            return upcoming.notes
        }
        return rig.activeContacts
    }

    private static func maxOutwardPushForRig(
        rig: HandRigState,
        rawX: Float,
        isPlaying: Bool,
        currentBeat: Double,
        effectiveBpm: Double
    ) -> Float {
        guard rig.hasActive, !rig.activeContacts.isEmpty else { return maxPushReachOffsetX }
        let spanNotes = activeSpanNotes(
            rig: rig,
            isPlaying: isPlaying,
            currentBeat: currentBeat,
            effectiveBpm: effectiveBpm
        )
        return maxOutwardPushForNotes(rig: rig, notes: rig.activeContacts, rawX: rawX, spanNotes: spanNotes)
    }

    private static func segSegDist3D(
        _ p1: SIMD3<Float>, _ q1: SIMD3<Float>,
        _ p2: SIMD3<Float>, _ q2: SIMD3<Float>
    ) -> Float {
        let d1 = q1 - p1
        let d2 = q2 - p2
        let r = p1 - p2
        let a = simd_dot(d1, d1)
        let e = simd_dot(d2, d2)
        let f = simd_dot(d2, r)
        var s: Float = 0
        var t: Float = 0
        if a <= 1e-8 && e <= 1e-8 {
            return simd_length(r)
        }
        if a <= 1e-8 {
            t = max(0, min(1, f / e))
        } else {
            let c = simd_dot(d1, r)
            if e <= 1e-8 {
                s = max(0, min(1, -c / a))
            } else {
                let b = simd_dot(d1, d2)
                let denom = a * e - b * b
                if denom > 1e-8 {
                    s = max(0, min(1, (b * f - c * e) / denom))
                }
                t = (b * s + f) / e
                if t < 0 {
                    t = 0
                    s = max(0, min(1, -c / a))
                } else if t > 1 {
                    t = 1
                    s = max(0, min(1, (b - c) / a))
                }
            }
        }
        let c1 = p1 + d1 * s
        let c2 = p2 + d2 * t
        return simd_length(c1 - c2)
    }

    private static func pointSegDist3D(_ p: SIMD3<Float>, _ a: SIMD3<Float>, _ b: SIMD3<Float>) -> Float {
        let ab = b - a
        let lenSq = simd_dot(ab, ab)
        if lenSq <= 1e-8 { return simd_length(p - a) }
        let t = max(0, min(1, simd_dot(p - a, ab) / lenSq))
        return simd_length(p - (a + ab * t))
    }

    private final class FingerChain {
        let finger: Int
        let isThumb: Bool
        let bones: [SCNNode]
        let restPosArm: [SIMD3<Float>]
        let restQuatArm: [simd_quatf]
        let restPosAligned: [SIMD3<Float>]
        let restDirAligned: [SIMD3<Float>]
        let lengths: (Float, Float, Float)
        let gamma: Float
        let uMax: Float
        let reachLut: [Float]
        let restYaw: Float

        var minJointX: Float { min(lastJ0World.x, lastJ1World.x, lastJ2World.x, lastTipWorld.x) }
        var maxJointX: Float { max(lastJ0World.x, lastJ1World.x, lastJ2World.x, lastTipWorld.x) }
        var strikePoint = SIMD3<Float>.zero
        var contact: PlannedContact?
        var currentTipLocal: SIMD3<Float>
        var targetTipLocal: SIMD3<Float>
        var lastJ0Aligned: SIMD3<Float>
        var lastJ1Aligned: SIMD3<Float>
        var lastJ2Aligned: SIMD3<Float>
        var lastTipAligned: SIMD3<Float>
        var lastJ0World: SIMD3<Float> = .zero
        var lastJ1World: SIMD3<Float> = .zero
        var lastJ2World: SIMD3<Float> = .zero
        var lastTipWorld: SIMD3<Float> = .zero
        var currentGlow: Float = 0.0
        var targetVelocity: Float = 0.72
        var isActive: Bool = false

        init?(finger: Int, loaded: LoadedHandRig) {
            guard let names = GLBHandLoader.fingerBoneNames[finger], names.count == 4 else { return nil }
            var foundBones: [SCNNode] = []
            for boneName in names {
                guard let node = loaded.bonesByName[boneName] else { return nil }
                foundBones.append(node)
            }
            self.finger = finger
            self.isThumb = finger == 1
            self.bones = foundBones

            let rPosArm = foundBones.map { $0.simdPosition }
            let rQuatArm = foundBones.map { simd_normalize($0.simdOrientation) }
            self.restPosArm = rPosArm
            self.restQuatArm = rQuatArm

            let alignQ = loaded.restAlignOrientation
            let wristP = loaded.wristRestPosition
            let rPosAligned = rPosArm.map { alignQ.act($0 - wristP) }
            self.restPosAligned = rPosAligned

            let v0 = rPosAligned[1] - rPosAligned[0]
            let v1 = rPosAligned[2] - rPosAligned[1]
            let v2 = rPosAligned[3] - rPosAligned[2]
            let l0 = max(0.001, simd_length(v0))
            let l1 = max(0.001, simd_length(v1))
            let l2 = max(0.001, simd_length(v2))
            self.lengths = (l0, l1, l2)
            self.restDirAligned = [v0 / l0, v1 / l1, v2 / l2]

            let tipSpan = rPosAligned[3] - rPosAligned[0]
            self.restYaw = atan2(tipSpan.x, -tipSpan.z)

            let gammaVal: Float = finger == 1 ? 0.40 : (finger == 5 ? 0.42 : 0.46)
            let maxRad = min(
                (finger == 1 ? 52.0 : 72.0) * Float.pi / 180.0,
                (Float.pi / (1.0 + gammaVal)) * 0.92
            )
            self.gamma = gammaVal
            self.uMax = maxRad

            var lut = [Float](repeating: 0, count: 65)
            for k in 0...64 {
                let uk = (maxRad * Float(k)) / 64.0
                let uk2 = (1.0 + gammaVal) * uk
                let ax = l0 + l1 * cos(uk) + l2 * cos(uk2)
                let ay = -(l1 * sin(uk) + l2 * sin(uk2))
                lut[k] = hypot(ax, ay)
            }
            self.reachLut = lut

            let sign: Float = loaded.hand == .right ? 1.0 : -1.0
            let curve = TranslucentHands3DNode.restCurveLocal[finger] ?? SIMD3<Float>(0, -0.013, -0.075)
            let initialTip = SIMD3<Float>(
                rPosAligned[0].x + curve.x * (-sign),
                rPosAligned[0].y + curve.y,
                rPosAligned[0].z + curve.z
            )
            self.currentTipLocal = initialTip
            self.targetTipLocal = initialTip
            self.lastJ0Aligned = rPosAligned[0]
            self.lastJ1Aligned = rPosAligned[1]
            self.lastJ2Aligned = rPosAligned[2]
            self.lastTipAligned = initialTip
        }
    }

    private final class HandRigState {
        let hand: Hand
        let sign: Float // +1 right, -1 left
        let loaded: LoadedHandRig
        let palmNode: SCNNode
        let chains: [FingerChain]

        var poses: [PlannedHandPose] = []
        var poseIndex: Int = -1
        var motion: Float = 0.0
        var activeContacts: [PlannedContact] = []
        var upcomingContacts: [PlannedContact] = []
        var upcomingBeat: Double?

        var palmPosition: SIMD3<Float>
        var targetPalmPosition: SIMD3<Float>
        var plannedX: Float
        var collisionX: Float = 0.0
        var currentPitch: Float = 0.04
        var targetPitch: Float = 0.04
        var currentYaw: Float = 0.0
        var smoothYaw: Float = 0.0
        var targetYaw: Float = 0.0
        var currentRoll: Float = 0.0
        var targetRoll: Float = 0.0
        var currentSpreadX: Float = 1.0
        var targetSpreadX: Float = 1.0
        var currentOpacity: Float = 0.85
        var currentRimBoost: Float = 0.0
        var targetWeight: Float = 0.0
        var weightImpulse: Float = 0.0
        var weightDip: Float = 0.0
        var restFactor: Float = 0.0
        var targetRest: Float = 0.0
        var idleYield: Float = 0.0
        var nextBeatDist: Double = .infinity
        var idleYieldParkX: Float? = nil
        var lastBeat: Double = -.infinity
        var continuous = false
        var resetPose = true
        var lastIsPlaying: Bool = false
        var lastSongId: String = ""
        var holdFingerprint: UInt64 = 0
        var holdDurationSec: Float = 0.0
        var showDynamics: Bool = true
        var activeDyn: Float = 0.0
        var upcomingDyn: Float = 0.0
        var activeDynForMotion: Float = 0.0
        var prevActiveIds = Set<String>()
        var onsetDipAge: Float = -1.0
        var onsetDipTau: Float = 0.032
        var onsetDipAmpY: Float = 0.0
        var onsetDipAmpPitch: Float = 0.0
        var onsetPulseCarryY: Float = 0.0
        var onsetPulseCarryPitch: Float = 0.0
        var onsetPulseY: Float = 0.0
        var onsetPulsePitch: Float = 0.0
        var reattackPalmLiftY: Float = 0.0
        var preLiftY: Float = 0.0
        var crossoverArc: Float = 0.0
        var hasActive: Bool = false
        var hasCrossover: Bool = false
        var isMuted: Bool = false
        var activeMeanX: Float = 0.0
        var lastActiveCount: Int = 0

        let auraNodes: [SCNNode]
        let auraMaterials: [SCNMaterial]
        let badgeNodes: [SCNNode]
        let badgeMaterials: [SCNMaterial]
        var badgeAssignedKeys: [String] = ["", "", "", "", ""]
        var badgeOpacities: [Float] = [0, 0, 0, 0, 0]
        var badgeLastAppliedOpacities: [Float] = [-1, -1, -1, -1, -1]
        var badgeLastAppliedPositions: [SIMD3<Float>] = Array(repeating: SIMD3<Float>(repeating: .nan), count: 5)
        var badgeLastAppliedScales: [SIMD3<Float>] = Array(repeating: SIMD3<Float>(repeating: .nan), count: 5)
        var badgeHoldTimers: [Float] = [0, 0, 0, 0, 0]

        init(hand: Hand, loaded: LoadedHandRig, auraImage: UIImage) {
            self.hand = hand
            self.sign = hand == .right ? 1.0 : -1.0
            self.loaded = loaded

            let pNode = SCNNode()
            pNode.name = "HandPalm_\(hand.rawValue)"
            pNode.addChildNode(loaded.armatureNode)
            self.palmNode = pNode

            var builtChains: [FingerChain] = []
            for f in 1...5 {
                if let chain = FingerChain(finger: f, loaded: loaded) {
                    builtChains.append(chain)
                }
            }
            self.chains = builtChains

            let auraTint = hand == .right
                ? UIColor(red: 0.988, green: 0.827, blue: 0.302, alpha: 1.0) // #fcd34d
                : UIColor(red: 0.490, green: 0.827, blue: 0.988, alpha: 1.0) // #7dd3fc
            let auraPlaneTemplate = SCNPlane(width: 1.0, height: 1.0)
            let badgePlaneTemplate = SCNPlane(width: 1.0, height: 1.0)
            let billboard = SCNBillboardConstraint()
            billboard.freeAxes = [.X, .Y]

            var builtAuraNodes: [SCNNode] = []
            var builtAuraMats: [SCNMaterial] = []
            var builtBadgeNodes: [SCNNode] = []
            var builtBadgeMats: [SCNMaterial] = []
            for idx in 0..<5 {
                let aPlane = (auraPlaneTemplate.copy() as? SCNPlane) ?? SCNPlane(width: 1.0, height: 1.0)
                let aMat = SCNMaterial()
                aMat.lightingModel = .constant
                aMat.diffuse.contents = auraImage
                aMat.multiply.contents = auraTint
                aMat.blendMode = .add
                aMat.writesToDepthBuffer = false
                aMat.readsFromDepthBuffer = true
                aPlane.materials = [aMat]
                let aNode = SCNNode(geometry: aPlane)
                aNode.name = "FingerAura_\(hand.rawValue)_\(idx + 1)"
                aNode.eulerAngles = SCNVector3(-Float.pi * 0.5, 0, 0)
                aNode.renderingOrder = 12
                aNode.isHidden = true
                builtAuraNodes.append(aNode)
                builtAuraMats.append(aMat)

                let bPlane = (badgePlaneTemplate.copy() as? SCNPlane) ?? SCNPlane(width: 1.0, height: 1.0)
                let bMat = SCNMaterial()
                bMat.lightingModel = .constant
                bMat.writesToDepthBuffer = false
                bMat.readsFromDepthBuffer = false
                bPlane.materials = [bMat]
                let bNode = SCNNode(geometry: bPlane)
                bNode.name = "FingerBadge_\(hand.rawValue)_\(idx + 1)"
                bNode.constraints = [billboard]
                bNode.renderingOrder = 14
                bNode.isHidden = true
                builtBadgeNodes.append(bNode)
                builtBadgeMats.append(bMat)
            }
            self.auraNodes = builtAuraNodes
            self.auraMaterials = builtAuraMats
            self.badgeNodes = builtBadgeNodes
            self.badgeMaterials = builtBadgeMats

            let startX: Float = hand == .right ? 0.65 : -1.35
            let startPos = SIMD3<Float>(
                startX,
                PianoStageMetrics.whiteKeyTopY + 0.50,
                PianoStageMetrics.keyFrontZ + 1.20
            )
            self.palmPosition = startPos
            self.targetPalmPosition = startPos
            self.plannedX = startX
            self.activeMeanX = startX
            pNode.simdPosition = startPos
        }
    }

    private let leftRig: HandRigState
    private let rightRig: HandRigState
    private let auraImage: UIImage
    private let badgeMetalDevice: MTLDevice? = MTLCreateSystemDefaultDevice()
    private var badgeTextureCache: [String: (texture: Any, aspect: Float)] = [:]
    private let maxCachedBadges: Int = 180
    private var idleBreathPhase: Float = 0
    private var plannedSong: SongDefinition?
    private var plannedMode: HandPracticeMode = .both
    private var lastPass4UpperHand: Hand? = nil
    private var heldClearance: (left: UInt64, right: UInt64, leftPalm: PalmPlacement, rightPalm: PalmPlacement)?

    private var displayNotes: [NoteEvent] = []
    private var waterfallNotes: [NoteEvent] = []
    private var fallbackLeftScratch: [NoteEvent] = []
    private var fallbackRightScratch: [NoteEvent] = []

    override init() {
        let auraImg = Self.createAuraImage(scale: UIScreen.main.scale)
        self.auraImage = auraImg
        let leftLoaded = GLBHandLoader.loadHand(hand: .left)
        let rightLoaded = GLBHandLoader.loadHand(hand: .right)
        self.leftRig = HandRigState(hand: .left, loaded: leftLoaded, auraImage: auraImg)
        self.rightRig = HandRigState(hand: .right, loaded: rightLoaded, auraImage: auraImg)

        super.init()
        name = "TranslucentHands3D"
        addChildNode(leftRig.palmNode)
        addChildNode(rightRig.palmNode)
        for node in leftRig.auraNodes { addChildNode(node) }
        for node in rightRig.auraNodes { addChildNode(node) }
        for node in leftRig.badgeNodes { addChildNode(node) }
        for node in rightRig.badgeNodes { addChildNode(node) }

        fallbackLeftScratch.reserveCapacity(12)
        fallbackRightScratch.reserveCapacity(12)
        leftRig.activeContacts.reserveCapacity(8)
        rightRig.activeContacts.reserveCapacity(8)
        leftRig.upcomingContacts.reserveCapacity(8)
        rightRig.upcomingContacts.reserveCapacity(8)

        prewarmHandBadges()
        applyIdlePose(rig: leftRig)
        applyIdlePose(rig: rightRig)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    func setTheme(isDark: Bool) {
        leftRig.loaded.applyTheme(isDark: isDark)
        rightRig.loaded.applyTheme(isDark: isDark)
        let auraBlend: SCNBlendMode = isDark ? .add : .alpha
        for mat in leftRig.auraMaterials { mat.blendMode = auraBlend }
        for mat in rightRig.auraMaterials { mat.blendMode = auraBlend }
    }

    /// Loads or computes the score-level hand plan and snaps palms toward the opening registers.
    func alignToSong(_ song: SongDefinition) {
        plannedSong = song
        plannedMode = .both
        lastPass4UpperHand = nil
        loadPoses(song, mode: .both)
        leftRig.poseIndex = -1
        rightRig.poseIndex = -1
        leftRig.motion = 0
        rightRig.motion = 0
        for rig in [leftRig, rightRig] {
            rig.collisionX = 0
            rig.smoothYaw = 0
            rig.idleYieldParkX = nil
            rig.holdFingerprint = 0
            rig.holdDurationSec = 0
            rig.prevActiveIds.removeAll(keepingCapacity: true)
            rig.onsetDipAge = -1
            rig.onsetPulseCarryY = 0
            rig.onsetPulseCarryPitch = 0
            rig.onsetPulseY = 0
            rig.onsetPulsePitch = 0
            rig.reattackPalmLiftY = 0
            rig.preLiftY = 0
            rig.lastBeat = -.infinity
        }

        var leftX: Float
        var rightX: Float
        if let firstLeft = leftRig.poses.first {
            leftX = firstLeft.x
        } else {
            leftX = openingAverageX(notes: song.score.notes, hand: .left, fallback: -1.35)
        }
        if let firstRight = rightRig.poses.first {
            rightX = firstRight.x
        } else {
            rightX = openingAverageX(notes: song.score.notes, hand: .right, fallback: 0.65)
        }

        if rightX - leftX < Self.minPalmSeparationX {
            let mid = (leftX + rightX) * 0.5
            leftX = mid - Self.minPalmSeparationX * 0.5
            rightX = mid + Self.minPalmSeparationX * 0.5
        }

        leftRig.palmPosition.x = leftX
        leftRig.targetPalmPosition.x = leftX
        leftRig.plannedX = leftX
        leftRig.activeMeanX = leftX
        leftRig.palmNode.simdPosition = leftRig.palmPosition

        rightRig.palmPosition.x = rightX
        rightRig.targetPalmPosition.x = rightX
        rightRig.plannedX = rightX
        rightRig.activeMeanX = rightX
        rightRig.palmNode.simdPosition = rightRig.palmPosition
    }

    private func openingAverageX(notes: [NoteEvent], hand: Hand, fallback: Float) -> Float {
        var sum: Float = 0
        var count = 0
        for note in notes.prefix(24) where note.hand == hand {
            guard note.midi >= PianoStageMetrics.minMidi, note.midi <= PianoStageMetrics.maxMidi else { continue }
            sum += PianoStageMetrics.keySpec(for: note.midi).x
            count += 1
        }
        return count > 0 ? (sum / Float(count)) : fallback
    }

    private func loadPoses(_ song: SongDefinition, mode: HandPracticeMode) {
        let planned = HandPlanner.plannedHands(for: song, mode: mode)
        plannedMode = mode
        heldClearance = nil
        leftRig.poses = planned.leftPoses
        rightRig.poses = planned.rightPoses
        displayNotes = planned.displayNotes
        // 只有音柱跟随实际松键时间，播放和五线谱继续使用原谱时值。
        var ends: [String: Double] = [:]
        for poses in [planned.leftPoses, planned.rightPoses] {
            for pose in poses {
                for n in pose.notes { ends[n.id] = n.contactEnd(mode) }
            }
        }
        waterfallNotes = displayNotes.map { n in
            guard let end = ends[n.id], end > n.startBeat, end != n.endBeat else { return n }
            return NoteEvent(id: n.id, midi: n.midi, startBeat: n.startBeat, durationBeats: end - n.startBeat,
                             velocity: n.velocity, hand: n.hand, finger: n.finger, accidental: n.accidental,
                             isCrossover: n.isCrossover, detuneCents: n.detuneCents)
        }
    }

    func notesForWaterfall(showHands: Bool) -> [NoteEvent] {
        showHands ? waterfallNotes : displayNotes
    }

    func contactFrame(at currentBeat: Double, activeNotes: [NoteEvent], pedalActive: Bool,
                      settings: VisualizerSettings) -> HandContactFrame {
        if let song = plannedSong, plannedMode != settings.handMode {
            loadPoses(song, mode: settings.handMode)
        }
        if !settings.showHands {
            HandReach.resolvePhysicalTwoHandNotes(activeNotes: activeNotes, outLeft: &fallbackLeftScratch,
                                                  outRight: &fallbackRightScratch, pedalActive: pedalActive)
        }
        var frame = HandContactFrame()
        let beat = currentBeat + HandReach.beatEps
        for rig in [leftRig, rightRig] {
            let poses = rig.poses
            var lo = 0
            var hi = poses.count
            while lo < hi {
                let mid = (lo + hi) >> 1
                if poses[mid].beat <= beat { lo = mid + 1 } else { hi = mid }
            }
            rig.poseIndex = lo - 1
            let pose = lo > 0 ? poses[lo - 1] : nil
            let next = lo < poses.count ? poses[lo] : nil
            rig.motion = 0
            rig.upcomingContacts.removeAll(keepingCapacity: true)
            rig.upcomingBeat = nil
            if let pose, let next {
                let arrival = pose.clearBy ?? next.beat
                rig.motion = Float(HandPlanner.smoothstep(beat, arrival - pose.travel, arrival))
            }
            if settings.handMode == .left && rig.hand == .right || settings.handMode == .right && rig.hand == .left { continue }
            if let next, next.beat - currentBeat <= 1.6 {
                rig.upcomingBeat = next.beat
                rig.upcomingContacts = next.notes
            }
            if settings.showHands {
                if let pose {
                    for n in pose.notes where beat < n.contactEnd(settings.handMode) { frame.add(n.event) }
                }
            } else {
                for n in rig.hand == .left ? fallbackLeftScratch : fallbackRightScratch {
                    frame.add(pose?.notes.first(where: { $0.id == n.id })?.event ?? n.withHand(rig.hand))
                }
            }
        }
        return frame
    }

    func update(
        dt: Float,
        currentBeat: Double,
        contacts: HandContactFrame,
        keyboard: PianoKeyboard3DNode,
        settings: VisualizerSettings,
        isPlaying: Bool = true,
        keySignature: KeySignature? = nil
    ) {
        let handsEnabled = settings.showHands
        if !handsEnabled && leftRig.currentOpacity < 0.02 && rightRig.currentOpacity < 0.02 {
            isHidden = true
            return
        }
        isHidden = false
        if isPlaying { idleBreathPhase += dt * 1.45 }

        let effectiveBpm = max(1.0, (plannedSong?.meta.bpm ?? 120.0) * settings.tempoScale)
        let leftVisible = handsEnabled && (settings.handMode == .both || settings.handMode == .left)
        let rightVisible = handsEnabled && (settings.handMode == .both || settings.handMode == .right)
        leftRig.isMuted = !leftVisible
        rightRig.isMuted = !rightVisible

        for rig in [leftRig, rightRig] {
            rig.activeContacts.removeAll(keepingCapacity: true)
            guard rig.poseIndex >= 0 else { continue }
            for n in rig.poses[rig.poseIndex].notes where contacts.contactIds[n.midi] == n.id {
                rig.activeContacts.append(n)
            }
        }

        computeTargetPalmPose(
            rig: leftRig,
            currentBeat: currentBeat,
            effectiveBpm: effectiveBpm,
            visible: leftVisible,
            settings: settings,
            isPlaying: isPlaying,
            dt: dt
        )
        computeTargetPalmPose(
            rig: rightRig,
            currentBeat: currentBeat,
            effectiveBpm: effectiveBpm,
            visible: rightVisible,
            settings: settings,
            isPlaying: isPlaying,
            dt: dt
        )

        // Track steady planted chords during playback so moving hands yield before shaking a held chord.
        updateHoldDuration(rig: leftRig, isPlaying: isPlaying, dt: dt)
        updateHoldDuration(rig: rightRig, isPlaying: isPlaying, dt: dt)

        if leftVisible && rightVisible {
            applyTwoHandCollisionAvoidance(
                left: leftRig,
                right: rightRig,
                isPlaying: isPlaying,
                currentBeat: currentBeat,
                effectiveBpm: effectiveBpm
            )
        }

        integrateAndSolveHand(
            rig: leftRig,
            otherRig: rightRig,
            currentBeat: currentBeat,
            effectiveBpm: effectiveBpm,
            keyboard: keyboard,
            settings: settings,
            isPlaying: isPlaying,
            visible: leftVisible,
            dt: dt
        )
        integrateAndSolveHand(
            rig: rightRig,
            otherRig: leftRig,
            currentBeat: currentBeat,
            effectiveBpm: effectiveBpm,
            keyboard: keyboard,
            settings: settings,
            isPlaying: isPlaying,
            visible: rightVisible,
            dt: dt
        )

        if leftVisible && rightVisible {
            enforceTwoHand3DClearance(left: leftRig, right: rightRig, isPlaying: isPlaying)
        }
        for rig in [leftRig, rightRig] {
            updateOverlays(rig: rig, settings: settings, isPlaying: isPlaying, keySignature: keySignature, dt: dt)
        }
    }

    private func updateHoldDuration(rig: HandRigState, isPlaying: Bool, dt: Float) {
        if isPlaying && rig.hasActive && !rig.activeContacts.isEmpty {
            let fingerprint = Self.computeHoldFingerprint(rig.activeContacts)
            if fingerprint == rig.holdFingerprint {
                rig.holdDurationSec += dt
            } else {
                rig.holdFingerprint = fingerprint
                rig.holdDurationSec = 0
            }
        } else {
            rig.holdFingerprint = 0
            rig.holdDurationSec = 0
        }
    }

    private static func computeHoldFingerprint(_ contacts: [PlannedContact]) -> UInt64 {
        var hash: UInt64 = 14695981039346656037
        let prime: UInt64 = 1099511628211
        hash ^= UInt64(contacts.count)
        hash &*= prime
        for contact in contacts {
            for byte in contact.id.utf8 {
                hash ^= UInt64(byte)
                hash &*= prime
            }
            hash ^= UInt64(truncatingIfNeeded: contact.finger)
            hash &*= prime
        }
        return hash
    }

    private func computeTargetPalmPose(
        rig: HandRigState,
        currentBeat: Double,
        effectiveBpm: Double,
        visible: Bool,
        settings: VisualizerSettings,
        isPlaying: Bool,
        dt: Float
    ) {
        let active = rig.activeContacts
        let hasActive = !active.isEmpty
        rig.hasActive = hasActive
        rig.hasCrossover = active.contains { $0.isCrossover == true }

        let prevBeat = rig.lastBeat
        let curSongId = plannedSong?.id ?? ""
        let songChanged = rig.lastSongId != curSongId
        let beatJump = !prevBeat.isFinite || abs(currentBeat - prevBeat) > 1.25 || currentBeat < prevBeat - 0.05
        rig.resetPose = songChanged || beatJump
        rig.continuous = isPlaying && !songChanged && !beatJump && currentBeat > prevBeat
            && (currentBeat - prevBeat) * 60 / effectiveBpm < Double(dt) * 2 + 0.01
        rig.lastBeat = currentBeat
        rig.lastIsPlaying = isPlaying
        rig.lastSongId = curSongId

        guard visible else {
            rig.targetRest = 1.0
            rig.idleYield = 1.0
            rig.nextBeatDist = .infinity
            rig.idleYieldParkX = nil
            return
        }

        if active.count > rig.lastActiveCount {
            rig.weightDip = min(0.065, rig.weightDip + 0.038)
        }
        rig.lastActiveCount = active.count
        rig.weightDip *= exp(-dt / 0.11)

        var maxVel: Float = 0.0
        var maxOnsetVel: Float = -1.0
        var activeXSum: Float = 0
        for n in active {
            activeXSum += PianoStageMetrics.keySpec(for: n.midi).x
            let nv = settings.showDynamics ? PianoStageMetrics.normalizeVelocity(n.velocity) : 0.72
            if nv > maxVel { maxVel = nv }
            if !rig.prevActiveIds.contains(n.id) && nv > maxOnsetVel {
                maxOnsetVel = nv
            }
        }
        rig.prevActiveIds.removeAll(keepingCapacity: true)
        for n in active {
            rig.prevActiveIds.insert(n.id)
        }
        rig.activeMeanX = hasActive ? (activeXSum / Float(active.count)) : rig.palmPosition.x
        rig.targetWeight = hasActive ? maxVel : 0.0
        let weightTau: Float = hasActive ? 0.035 : 0.18
        rig.weightImpulse += (rig.targetWeight - rig.weightImpulse) * (1.0 - exp(-dt / weightTau))
        if abs(rig.targetWeight - rig.weightImpulse) < 0.001 {
            rig.weightImpulse = rig.targetWeight
        }

        let pose: PlannedHandPose? = rig.poseIndex >= 0 && rig.poseIndex < rig.poses.count
            ? rig.poses[rig.poseIndex]
            : rig.poses.first
        let nextPose: PlannedHandPose? = (rig.poseIndex + 1 >= 0 && rig.poseIndex + 1 < rig.poses.count)
            ? rig.poses[rig.poseIndex + 1]
            : pose

        rig.showDynamics = settings.showDynamics
        rig.activeDyn = hasActive ? (settings.showDynamics ? PianoStageMetrics.mapDynamicIntensity(Double(maxVel)) : 0.72) : 0.0
        var upcomingMaxVel: Float = 0.0
        if let next = nextPose, let pose, next.beat != pose.beat {
            for n in next.notes {
                let nv = PianoStageMetrics.normalizeVelocity(n.velocity)
                if nv > upcomingMaxVel { upcomingMaxVel = nv }
            }
        }
        rig.upcomingDyn = (settings.showDynamics && upcomingMaxVel > 0)
            ? PianoStageMetrics.mapDynamicIntensity(Double(upcomingMaxVel))
            : 0.0
        rig.activeDynForMotion = hasActive ? rig.activeDyn : rig.upcomingDyn

        // Unidirectional onset-triggered wrist shock-absorption pulse (zero oscillation, zero re-trigger on holds).
        let resetDynamics = !isPlaying || songChanged || beatJump || !settings.showDynamics
        if resetDynamics {
            rig.onsetDipAge = -1.0
            rig.onsetDipTau = 0.032
            rig.onsetDipAmpY = 0.0
            rig.onsetDipAmpPitch = 0.0
            rig.onsetPulseCarryY = 0.0
            rig.onsetPulseCarryPitch = 0.0
            rig.onsetPulseY = 0.0
            rig.onsetPulsePitch = 0.0
        } else {
            if maxOnsetVel >= 0.0 {
                let dOnset = PianoStageMetrics.mapDynamicIntensity(Double(maxOnsetVel))
                rig.onsetPulseCarryY = rig.onsetPulseY
                rig.onsetPulseCarryPitch = rig.onsetPulsePitch
                rig.onsetDipAge = 0.0
                rig.onsetDipTau = 0.055 + (0.018 - 0.055) * dOnset
                rig.onsetDipAmpY = 0.004 + (0.052 - 0.004) * dOnset
                rig.onsetDipAmpPitch = 0.005 + (0.048 - 0.005) * dOnset
            }
            if rig.onsetDipAge >= 0.0 {
                let stepDt = max(0.0, dt)
                rig.onsetDipAge += stepDt
                let decayCarry = exp(-stepDt / (rig.onsetDipTau * 1.4))
                rig.onsetPulseCarryY *= decayCarry
                rig.onsetPulseCarryPitch *= decayCarry
                let u = rig.onsetDipAge / rig.onsetDipTau
                if u > 10.0 && rig.onsetPulseCarryY < 1e-4 && rig.onsetPulseCarryPitch < 1e-4 {
                    rig.onsetDipAge = -1.0
                    rig.onsetPulseCarryY = 0.0
                    rig.onsetPulseCarryPitch = 0.0
                    rig.onsetPulseY = 0.0
                    rig.onsetPulsePitch = 0.0
                } else {
                    let env = u * exp(1.0 - u)
                    rig.onsetPulseY = min(0.052, max(rig.onsetPulseCarryY, rig.onsetDipAmpY * env))
                    rig.onsetPulsePitch = min(0.048, max(rig.onsetPulseCarryPitch, rig.onsetDipAmpPitch * env))
                }
            }
        }

        let nextBeatDist: Double = (rig.poseIndex + 1 < rig.poses.count && rig.poseIndex + 1 >= 0)
            ? (rig.poses[rig.poseIndex + 1].beat - currentBeat)
            : .infinity
        rig.nextBeatDist = nextBeatDist
        rig.targetRest = hasActive ? 0.0 : Float(HandPlanner.smoothstep(nextBeatDist, 0.55, 2.6))
        let poseEndForYield: Double = pose.map { $0.notes.map(\.release).max() ?? $0.beat } ?? currentBeat
        let pedalRest = !hasActive && pose?.pedalRelaxed == true && currentBeat >= poseEndForYield
        let prepare = Float(1 - HandPlanner.smoothstep(nextBeatDist * 60 / effectiveBpm, 0.02, 0.20))
        if pedalRest { rig.targetRest = 1 - prepare }
        let idleGapBeats: Double = (rig.poseIndex + 1 < rig.poses.count && rig.poseIndex + 1 >= 0)
            ? max(0.0, rig.poses[rig.poseIndex + 1].beat - poseEndForYield)
            : .infinity
        let idleGapSec: Double = idleGapBeats.isFinite ? (idleGapBeats * 60.0) / max(1.0, effectiveBpm) : .infinity
        rig.idleYield = hasActive
            ? 0.0
            : (!isPlaying
                ? 1.0
                : Float(HandPlanner.smoothstep(nextBeatDist, 0.12, 0.45) * HandPlanner.smoothstep(idleGapSec, 0.24, 0.42)))
        if hasActive || !isPlaying || rig.idleYield <= 0.01 || currentBeat < prevBeat || currentBeat - prevBeat > 0.5 {
            rig.idleYieldParkX = nil
        }
        let restRate = 1.0 - exp(-dt / 0.14)
        rig.restFactor += (rig.targetRest - rig.restFactor) * restRate

        let halfBoard = PianoStageMetrics.keyboardTotalWidth * 0.5

        if let pose, let next = nextPose {
            var moveT = rig.motion
            if !hasActive && !pedalRest && next.beat != pose.beat && currentBeat < next.beat {
                let poseEnd = pose.notes.map(\.release).max() ?? pose.beat
                let idleGap = next.beat - poseEnd
                if currentBeat > poseEnd && idleGap > pose.travel + 0.05 {
                    let prepSpan = min(idleGap, max(pose.travel, 0.65 * (effectiveBpm / 60.0)))
                    let earlyT = Float(HandPlanner.smoothstep(currentBeat, poseEnd, poseEnd + prepSpan))
                    if earlyT > moveT { moveT = earlyT }
                }
            }

            let targetX = pose.x + (next.x - pose.x) * moveT
            var targetSpread = pose.spread + (next.spread - pose.spread) * moveT
            let relax = pedalRest ? Float(HandPlanner.smoothstep((currentBeat - poseEndForYield) * 60 / effectiveBpm, 0, 0.25)) : 0
            if pedalRest {
                let restingSpread = pose.spread + (1 - pose.spread) * relax
                targetSpread = restingSpread + (next.spread - restingSpread) * prepare
            }
            // 纵深与横向共用乐谱时钟，白键转黑键时提前准备，不等松键才突然向前。
            var depthT = moveT
            if next.blackShift < pose.blackShift && next.beat > pose.beat {
                let lead = min((next.beat - pose.beat) * 0.85, max(pose.travel, effectiveBpm * 0.19 / 60))
                depthT = max(moveT, Float(HandPlanner.smoothstep(currentBeat, next.beat - lead, next.beat)))
            }
            var blackShiftZ = pose.blackShift + (next.blackShift - pose.blackShift) * depthT
            if pedalRest { blackShiftZ = pose.blackShift * (1 - relax) * (1 - prepare) + next.blackShift * prepare }
            rig.crossoverArc = 4.0 * moveT * (1.0 - moveT) * min(
                1.0,
                abs(next.x - pose.x) / (5.0 * PianoStageMetrics.whiteKeyPitch)
            )

            let wideT = max(0.0, min(1.0, (targetSpread - 1.0) / 0.22))
            let wideArchDropY = wideT * 0.04
            let blackLiftY = min(1.0, max(0.0, -blackShiftZ - 0.04) / 0.14) * PianoStageMetrics.blackKeyHeight * 0.72
            let restLiftY = rig.restFactor * 0.10
            let archBiasY: Float = (settings.showDynamics && hasActive)
                ? (-0.014 + (0.036 - (-0.014)) * rig.activeDyn)
                : 0.0
            let weightDropY: Float = settings.showDynamics ? rig.onsetPulseY : 0.014
            let crossoverLiftY = rig.crossoverArc * 0.12

            var reattackPalmLiftY: Float = 0.0
            if !hasActive && next.beat != pose.beat && currentBeat < next.beat {
                for pn in pose.notes {
                    if let match = next.notes.first(where: { $0.midi == pn.midi && $0.id != pn.id }),
                       let phase = pn.reattackPhase(to: match, attackBeat: next.beat, currentBeat: currentBeat, bpm: plannedSong?.meta.bpm ?? effectiveBpm) {
                        let reattackPalmAmp: Float = settings.showDynamics
                            ? (0.015 + (0.075 - 0.015) * PianoStageMetrics.mapDynamicIntensity(match.velocity))
                            : 0.05
                        reattackPalmLiftY = max(reattackPalmLiftY, reattackPalmAmp * sin(Float.pi * phase))
                    }
                }
            }
            rig.reattackPalmLiftY = reattackPalmLiftY

            let breathY: Float = hasActive ? 0.0 : (sin(idleBreathPhase + (rig.sign > 0 ? 0.0 : 1.1)) * 0.014)
            let baseY = max(
                PianoStageMetrics.whiteKeyTopY + Self.palmMinYOffset,
                PianoStageMetrics.whiteKeyTopY + 0.40 + archBiasY - wideArchDropY + blackLiftY + restLiftY + crossoverLiftY + reattackPalmLiftY - weightDropY + breathY
            )
            var baseZ = PianoStageMetrics.keyFrontZ + 1.20 - wideT * 0.10 + blackShiftZ
            var clampedX = max(-halfBoard + 0.3, min(halfBoard - 0.3, targetX))

            // Pre-clamp active palm X and reserve black/white-thumb Z before two-hand avoidance
            if hasActive {
                let unit = targetSpread * PianoStageMetrics.whiteKeyPitch
                let spanNotes = Self.activeSpanNotes(
                    rig: rig,
                    isPlaying: isPlaying,
                    currentBeat: currentBeat,
                    effectiveBpm: effectiveBpm
                )
                let activeThumbMin = Self.thumbMinReachForNotes(spanNotes)
                var loSigned = -Float.greatestFiniteMagnitude
                var hiSigned = Float.greatestFiniteMagnitude
                var minActiveX = Float.greatestFiniteMagnitude
                var maxActiveX = -Float.greatestFiniteMagnitude
                var anyBlack = false
                var thumbBlack = false
                var thumbWhite = false

                for n in active {
                    let spec = PianoStageMetrics.keySpec(for: n.midi)
                    let finger = max(1, min(5, n.finger))
                    let minReach: Float = finger == 1
                        ? (spec.isBlack ? max(-2.65, activeThumbMin) : activeThumbMin)
                        : HandPlanner.reachMin[finger]
                    let kx = rig.sign * spec.x
                    let loN = kx - HandPlanner.reachMax[finger] * unit
                    let hiN = kx - minReach * unit
                    if loN > loSigned { loSigned = loN }
                    if hiN < hiSigned { hiSigned = hiN }
                    if spec.x < minActiveX { minActiveX = spec.x }
                    if spec.x > maxActiveX { maxActiveX = spec.x }
                    if spec.isBlack {
                        anyBlack = true
                        if finger == 1 { thumbBlack = true }
                    } else if finger == 1 {
                        thumbWhite = true
                    }
                }
                let curSigned = rig.sign * clampedX
                clampedX = loSigned <= hiSigned
                    ? rig.sign * max(loSigned, min(hiSigned, curSigned))
                    : rig.sign * 0.5 * (loSigned + hiSigned)

                if thumbBlack {
                    baseZ = min(baseZ, PianoStageMetrics.keyFrontZ + 1.20 - 0.50)
                } else if anyBlack {
                    let isWide = maxActiveX - minActiveX >= PianoStageMetrics.whiteKeyPitch * 4.2
                    baseZ = min(baseZ, PianoStageMetrics.keyFrontZ + 1.20 - (isWide ? 0.24 : 0.18))
                } else if thumbWhite {
                    baseZ = min(baseZ, PianoStageMetrics.keyFrontZ + 1.20)
                }
            }

            rig.plannedX = clampedX
            rig.targetPalmPosition = SIMD3<Float>(clampedX, baseY, baseZ)
            rig.targetSpreadX = max(1.0, min(HandPlanner.maxPalmSpreadX, targetSpread))
            let blackRatio: Float = hasActive
                ? Float(active.filter { PianoStageMetrics.keySpec(for: $0.midi).isBlack }.count) / Float(active.count)
                : 0.0
            rig.targetPitch = hasActive ? (0.02 + blackRatio * 0.04) : 0.06
            let chordSpan = active.count > 1
                ? abs(PianoStageMetrics.keySpec(for: active[active.count - 1].midi).x - PianoStageMetrics.keySpec(for: active[0].midi).x)
                : 0.0
            rig.targetRoll = hasActive ? (rig.sign * min(0.08, chordSpan * 0.03)) : 0.0
            rig.targetYaw = max(-0.14, min(0.14, (clampedX - rig.palmPosition.x) * 0.08))
            return
        }

        // Unplanned fallback
        let reference = hasActive ? active : rig.upcomingContacts
        var blackKeyWeight: Float = 0
        var meanWristX = rig.targetPalmPosition.x
        var minKeyX: Float = 0
        var maxKeyX: Float = 0

        if !reference.isEmpty {
            var wristXSum: Float = 0
            var weightSum: Float = 0
            minKeyX = Float.greatestFiniteMagnitude
            maxKeyX = -Float.greatestFiniteMagnitude
            for note in reference {
                guard note.midi >= PianoStageMetrics.minMidi, note.midi <= PianoStageMetrics.maxMidi else { continue }
                let spec = PianoStageMetrics.keySpec(for: note.midi)
                let finger = max(1, min(5, note.finger))
                let fingerOffset = HandPlanner.fingerSpreadX[finger] * rig.sign
                let weight: Float = hasActive ? 1.0 : 0.65
                wristXSum += (spec.x - fingerOffset) * weight
                weightSum += weight
                if spec.isBlack { blackKeyWeight += weight }
                if spec.x < minKeyX { minKeyX = spec.x }
                if spec.x > maxKeyX { maxKeyX = spec.x }
            }
            if weightSum > 0 {
                meanWristX = wristXSum / weightSum
                blackKeyWeight /= weightSum
            }
        }

        let breathY: Float = hasActive ? 0.0 : (sin(idleBreathPhase + (rig.sign > 0 ? 0.0 : 1.1)) * 0.018)
        let baseY: Float = PianoStageMetrics.whiteKeyTopY + (hasActive ? 0.44 : 0.50) + blackKeyWeight * 0.14 - rig.weightDip + breathY
        let baseZ: Float = PianoStageMetrics.keyFrontZ + 1.20 - blackKeyWeight * 0.40
        let fallbackX = max(-halfBoard + 0.3, min(halfBoard - 0.3, meanWristX))
        rig.plannedX = fallbackX
        rig.targetPalmPosition = SIMD3<Float>(fallbackX, baseY, baseZ)
        let chordSpan = max(0, maxKeyX - minKeyX)
        rig.targetSpreadX = max(1.0, min(1.22, 1.0 + max(0, chordSpan - 1.25) * 0.14))
        rig.targetPitch = hasActive ? (0.02 + blackKeyWeight * 0.04) : 0.06
        rig.targetRoll = hasActive ? (rig.sign * min(0.08, chordSpan * 0.03)) : 0.0
        rig.targetYaw = max(-0.14, min(0.14, (meanWristX - rig.palmPosition.x) * 0.08))
    }

    // MARK: - Pass 2 Two-Hand Collision Avoidance (#114 / #115 / #118 / #122)

    // 以松键和下一次落键为起止点，让交叉或撤回的手沿同一条弧线移动。
    private func planCrossingFlight(_ rig: HandRigState, over other: HandRigState,
                                    beat: Double, bpm: Double) -> Bool {
        guard !rig.hasActive, rig.poseIndex >= 0, rig.poseIndex + 1 < rig.poses.count else { return false }
        let from = rig.poses[rig.poseIndex], to = rig.poses[rig.poseIndex + 1]
        let arrival = from.clearBy ?? to.beat
        guard let start = from.notes.map(\.release).max(), beat >= start, beat < arrival,
              !from.notes.contains(where: { n in to.notes.contains { $0.midi == n.midi } }) else { return false }
        let duration = (arrival - start) * 60 / bpm
        guard duration > 0.02, duration <= 1.5 else { return false }
        let otherX = other.plannedX
        let gap0 = (from.x - otherX) * rig.sign, gap1 = (to.x - otherX) * rig.sign
        let distance = abs(to.x - from.x)
        guard (gap0 <= 0.38) != (gap1 <= 0.38)
                || (min(gap0, gap1) < 0.20 && distance > PianoStageMetrics.whiteKeyPitch * 1.5)
                || (max(gap0, gap1) <= 0.38 && distance > PianoStageMetrics.whiteKeyPitch * 2) else { return false }
        let surface = PianoStageMetrics.whiteKeyTopY
        let under = other.targetPalmPosition.y >= surface + 0.68 && gap1 > gap0 + 0.45
            && !from.notes.contains { $0.isCrossover == true }
        let delayed = !under && gap0 > 0.50 && gap1 <= 0.38 && duration >= 0.35
        let progress = Float((beat - start) / (arrival - start))
        let t = delayed ? max(0, (progress - 0.30) / 0.70) : progress
        let smooth = HandPlanner.smoothstepFloat(t, 0, 1)
        let arc = sin(Float.pi * t)
        let baseY = surface + 0.40
        let y = under ? max(surface + Self.palmMinYOffset, min(baseY, other.targetPalmPosition.y - 0.35))
            : min(max(baseY + 0.80 * arc, other.targetPalmPosition.y + 0.72 * arc), surface + (delayed ? 1.18 : 1.48))
        let depth = from.blackShift + (to.blackShift - from.blackShift) * smooth
        let z = PianoStageMetrics.keyFrontZ + 1.20 + depth + (under ? 0.28 : -0.22) * arc
        rig.plannedX = from.x + (to.x - from.x) * smooth
        rig.targetPalmPosition = SIMD3(rig.plannedX, y, min(PianoStageMetrics.keyFrontZ + 1.45, z))
        rig.targetYaw = 0
        rig.idleYieldParkX = nil
        return true
    }

    private func applyTwoHandCollisionAvoidance(
        left: HandRigState,
        right: HandRigState,
        isPlaying: Bool,
        currentBeat: Double,
        effectiveBpm: Double
    ) {
        let isTrueCrossing = left.hasActive
            && right.hasActive
            && left.activeMeanX > right.activeMeanX + Self.crossingTriggerGapX

        if isTrueCrossing {
            if right.hasCrossover && !left.hasCrossover {
                right.targetPalmPosition.y += Self.crossingLiftY
                right.targetPalmPosition.z += Self.crossingUpperShiftZ
                left.targetPalmPosition.z += Self.crossingLowerShiftZ
            } else {
                left.targetPalmPosition.y += Self.crossingLiftY
                left.targetPalmPosition.z += Self.crossingUpperShiftZ
                right.targetPalmPosition.z += Self.crossingLowerShiftZ
            }
            left.targetYaw = 0
            right.targetYaw = 0
            return
        }

        if isPlaying && (!left.hasActive || !right.hasActive) {
            let leftFlying = planCrossingFlight(left, over: right, beat: currentBeat, bpm: effectiveBpm)
            let rightFlying = planCrossingFlight(right, over: left, beat: currentBeat, bpm: effectiveBpm)
            if leftFlying || rightFlying { return }
            if left.targetPalmPosition.x - right.targetPalmPosition.x >= 0.78 * (left.targetSpreadX + right.targetSpreadX) { return }
        }
        let rawLeft = left.targetPalmPosition.x
        let rawRight = right.targetPalmPosition.x
        var leftInnerX = rawLeft + (left.hasActive ? 0.80 : 0.74) * left.targetSpreadX
        for n in left.activeContacts {
            let kx = PianoStageMetrics.keySpec(for: n.midi).x + 0.14
            if kx > leftInnerX { leftInnerX = kx }
        }
        var rightInnerX = rawRight - (right.hasActive ? 0.80 : 0.74) * right.targetSpreadX
        for n in right.activeContacts {
            let kx = PianoStageMetrics.keySpec(for: n.midi).x - 0.14
            if kx < rightInnerX { rightInnerX = kx }
        }

        let gap = rawRight - rawLeft
        let leftPhrasing = left.hasActive || (isPlaying && left.idleYield < 0.25)
        let rightPhrasing = right.hasActive || (isPlaying && right.idleYield < 0.25)
        let rightYields = (left.hasActive && !right.hasActive)
            || (!right.hasActive && right.idleYield >= 0.25 && leftPhrasing)
        let leftYields = !rightYields
            && ((right.hasActive && !left.hasActive)
                || (!left.hasActive && left.idleYield >= 0.25 && rightPhrasing))
        let singleIdle = leftYields || rightYields
        let bothIdle = !left.hasActive && !right.hasActive && !singleIdle
        let yieldWeight: Float = singleIdle
            ? (rightYields ? right.idleYield : left.idleYield)
            : (bothIdle ? min(left.idleYield, right.idleYield) : 0.0)

        let minSepX: Float
        let innerPad: Float
        if singleIdle {
            minSepX = Self.minPalmSeparationX + (Self.idleYieldPalmSeparationX - Self.minPalmSeparationX) * yieldWeight
            innerPad = 0.34 + (0.36 - 0.34) * yieldWeight
        } else if bothIdle {
            minSepX = Self.minPalmSeparationX + (Self.bothIdlePalmSeparationX - Self.minPalmSeparationX) * yieldWeight
            innerPad = 0.28 + (0.32 - 0.28) * yieldWeight
        } else {
            minSepX = Self.minPalmSeparationX
            innerPad = gap < PianoStageMetrics.whiteKeyPitch * 6.0 ? 0.36 : 0.28
        }

        let innerOverlap = leftInnerX - rightInnerX + innerPad
        var deficit = max(minSepX - gap, innerOverlap)
        if isPlaying && singleIdle {
            let free = leftYields ? left : right
            if free.poseIndex >= 0 && free.poseIndex + 1 < free.poses.count {
                let p = free.poses[free.poseIndex], next = free.poses[free.poseIndex + 1]
                let end = p.notes.map(\.release).max() ?? p.beat
                let seconds = Float(60 / effectiveBpm)
                let room = max(0, min(Float(currentBeat - end), Float(free.nextBeatDist)) * seconds)
                let speed = abs(next.x - p.x) / (PianoStageMetrics.whiteKeyPitch * max(0.22, Float(next.beat - end) * seconds))
                let sameKey = p.notes.contains { n in next.notes.contains { $0.midi == n.midi } }
                let ease = min(1, room / 0.085) * (1 - HandPlanner.smoothstepFloat(speed, 9, 18))
                deficit *= sameKey ? 0 : ease * (1 - HandPlanner.smoothstepFloat(free.targetPalmPosition.y, 0.86, 1.15))
            }
        }

        func computeParkBlend(_ rig: HandRigState, _ rawX: Float, _ parkX: Float) -> Float {
            let releaseBeats = min(1.2, 0.45 + Double(abs(rawX - parkX)) * 0.35)
            return Float(HandPlanner.smoothstep(rig.nextBeatDist, 0.12, releaseBeats))
        }

        if rightYields {
            let rightNext: PlannedHandPose? = (right.poseIndex + 1 >= 0 && right.poseIndex + 1 < right.poses.count)
                ? right.poses[right.poseIndex + 1]
                : nil
            if left.hasActive {
                let rightBriefGap = isPlaying && (right.idleYield < 0.25 || (rightNext.map { $0.beat - currentBeat < 0.35 } ?? false))
                if rightBriefGap && left.holdDurationSec > 0.08 {
                    left.targetPalmPosition.x = left.plannedX + left.collisionX
                    left.targetYaw = left.smoothYaw
                }
            }
            let rightUpcomingMaxPush: Float = (isPlaying && rightNext != nil && !rightNext!.notes.isEmpty && right.idleYield < 0.999)
                ? Self.maxOutwardPushForNotes(rig: right, notes: rightNext!.notes, rawX: rawRight)
                : deficit
            let effDeficitR: Float = deficit > 0.0
                ? (min(deficit, rightUpcomingMaxPush) + (deficit - min(deficit, rightUpcomingMaxPush)) * (isPlaying ? right.idleYield : 1.0))
                : 0.0
            let pushedR = effDeficitR > 0.0 ? rawRight + effDeficitR : rawRight
            if isPlaying && right.idleYield > 0.25 {
                if effDeficitR > 0.0 {
                    right.idleYieldParkX = right.idleYieldParkX.map { max($0, pushedR) } ?? pushedR
                } else if let parkR = right.idleYieldParkX, rawRight > parkR {
                    right.idleYieldParkX = rawRight
                }
            }
            if isPlaying, let parkR = right.idleYieldParkX {
                let parkBlend = computeParkBlend(right, rawRight, parkR)
                let parkedR = max(pushedR, parkR)
                right.targetPalmPosition.x = pushedR + (parkedR - pushedR) * parkBlend
            } else {
                right.targetPalmPosition.x = pushedR
            }
            let pushR = max(0.0, right.targetPalmPosition.x - rawRight)
            let idleYawR: Float = pushR > 0.08 ? min(0.10, ((pushR - 0.08) / (PianoStageMetrics.whiteKeyPitch * 2.8)) * 0.10) : 0.0
            let activeYawR = min(Self.maxCollisionYawRad, (pushR / (PianoStageMetrics.whiteKeyPitch * 2.2)) * 0.24)
            let yT = isPlaying ? right.idleYield : 1.0
            right.targetYaw = activeYawR + (idleYawR - activeYawR) * yT
            return
        }

        if leftYields {
            let leftNext: PlannedHandPose? = (left.poseIndex + 1 >= 0 && left.poseIndex + 1 < left.poses.count)
                ? left.poses[left.poseIndex + 1]
                : nil
            if right.hasActive {
                let leftBriefGap = isPlaying && (left.idleYield < 0.25 || (leftNext.map { $0.beat - currentBeat < 0.35 } ?? false))
                if leftBriefGap && right.holdDurationSec > 0.08 {
                    right.targetPalmPosition.x = right.plannedX + right.collisionX
                    right.targetYaw = right.smoothYaw
                }
            }
            let leftUpcomingMaxPush: Float = (isPlaying && leftNext != nil && !leftNext!.notes.isEmpty && left.idleYield < 0.999)
                ? Self.maxOutwardPushForNotes(rig: left, notes: leftNext!.notes, rawX: rawLeft)
                : deficit
            let effDeficitL: Float = deficit > 0.0
                ? (min(deficit, leftUpcomingMaxPush) + (deficit - min(deficit, leftUpcomingMaxPush)) * (isPlaying ? left.idleYield : 1.0))
                : 0.0
            let pushedL = effDeficitL > 0.0 ? rawLeft - effDeficitL : rawLeft
            if isPlaying && left.idleYield > 0.25 {
                if effDeficitL > 0.0 {
                    left.idleYieldParkX = left.idleYieldParkX.map { min($0, pushedL) } ?? pushedL
                } else if let parkL = left.idleYieldParkX, rawLeft < parkL {
                    left.idleYieldParkX = rawLeft
                }
            }
            if isPlaying, let parkL = left.idleYieldParkX {
                let parkBlend = computeParkBlend(left, rawLeft, parkL)
                let parkedL = min(pushedL, parkL)
                left.targetPalmPosition.x = pushedL + (parkedL - pushedL) * parkBlend
            } else {
                left.targetPalmPosition.x = pushedL
            }
            let pushL = max(0.0, rawLeft - left.targetPalmPosition.x)
            let idleYawL: Float = pushL > 0.08 ? -min(0.10, ((pushL - 0.08) / (PianoStageMetrics.whiteKeyPitch * 2.8)) * 0.10) : 0.0
            let activeYawL = -min(Self.maxCollisionYawRad, (pushL / (PianoStageMetrics.whiteKeyPitch * 2.2)) * 0.24)
            let yT = isPlaying ? left.idleYield : 1.0
            left.targetYaw = activeYawL + (idleYawL - activeYawL) * yT
            return
        }

        if bothIdle {
            var targetL = rawLeft
            var targetR = rawRight
            if isPlaying, let parkL = left.idleYieldParkX {
                let bL = computeParkBlend(left, rawLeft, parkL)
                targetL = rawLeft + (min(rawLeft, parkL) - rawLeft) * bL
            }
            if isPlaying, let parkR = right.idleYieldParkX {
                let bR = computeParkBlend(right, rawRight, parkR)
                targetR = rawRight + (max(rawRight, parkR) - rawRight) * bR
            }
            let gap2 = targetR - targetL
            let innerOverlap2 = leftInnerX + (targetL - rawLeft) - (rightInnerX + (targetR - rawRight)) + innerPad
            let bothDeficit = max(minSepX - gap2, innerOverlap2)
            if bothDeficit > 0.0 {
                let half = bothDeficit * 0.5
                let leftNext: PlannedHandPose? = (left.poseIndex + 1 >= 0 && left.poseIndex + 1 < left.poses.count) ? left.poses[left.poseIndex + 1] : nil
                let rightNext: PlannedHandPose? = (right.poseIndex + 1 >= 0 && right.poseIndex + 1 < right.poses.count) ? right.poses[right.poseIndex + 1] : nil
                let maxL: Float = (isPlaying && leftNext != nil && !leftNext!.notes.isEmpty && left.idleYield < 0.999)
                    ? Self.maxOutwardPushForNotes(rig: left, notes: leftNext!.notes, rawX: targetL)
                    : half
                let maxR: Float = (isPlaying && rightNext != nil && !rightNext!.notes.isEmpty && right.idleYield < 0.999)
                    ? Self.maxOutwardPushForNotes(rig: right, notes: rightNext!.notes, rawX: targetR)
                    : half
                targetL -= min(half, maxL) + (half - min(half, maxL)) * (isPlaying ? left.idleYield : 1.0)
                targetR += min(half, maxR) + (half - min(half, maxR)) * (isPlaying ? right.idleYield : 1.0)
            }
            left.targetPalmPosition.x = targetL
            right.targetPalmPosition.x = targetR
            let pushL = max(0.0, rawLeft - targetL)
            let pushR = max(0.0, targetR - rawRight)
            left.targetYaw = pushL > 0.08 ? -min(0.10, ((pushL - 0.08) / (PianoStageMetrics.whiteKeyPitch * 2.8)) * 0.10) : 0.0
            right.targetYaw = pushR > 0.08 ? min(0.10, ((pushR - 0.08) / (PianoStageMetrics.whiteKeyPitch * 2.8)) * 0.10) : 0.0
            return
        }

        if gap >= minSepX && innerOverlap <= 0 { return }

        // Both hands active and close: when one hand holds a steady chord while the other moves,
        // let the moving hand absorb the push first so the planted chord never shakes back and forth.
        let leftPlanted = isPlaying && left.holdDurationSec > 0.08 && right.holdDurationSec <= 0.08
        let rightPlanted = isPlaying && right.holdDurationSec > 0.08 && left.holdDurationSec <= 0.08
        var pushL: Float = 0.0
        var pushR: Float = 0.0
        let maxPushL = Self.maxOutwardPushForRig(
            rig: left,
            rawX: rawLeft,
            isPlaying: isPlaying,
            currentBeat: currentBeat,
            effectiveBpm: effectiveBpm
        )
        let maxPushR = Self.maxOutwardPushForRig(
            rig: right,
            rawX: rawRight,
            isPlaying: isPlaying,
            currentBeat: currentBeat,
            effectiveBpm: effectiveBpm
        )
        if !leftPlanted && !rightPlanted && left.activeContacts.count != right.activeContacts.count
            && min(left.activeContacts.count, right.activeContacts.count) == 1
            && !left.activeContacts.contains(where: { $0.finger == 1 })
            && !right.activeContacts.contains(where: { $0.finger == 1 }) {
            let clearance = 1.40 + 0.30 * (left.targetSpreadX + right.targetSpreadX - 2)
            let pivot = min(0.10, max(0, clearance - gap))
            if left.activeContacts.count == 1 { pushL = min(maxPushL, pivot) }
            else { pushR = min(maxPushR, pivot) }
        } else if leftPlanted {
            pushR = min(deficit, maxPushR)
            pushL = min(max(0.0, deficit - pushR), maxPushL)
        } else if rightPlanted {
            pushL = min(deficit, maxPushL)
            pushR = min(max(0.0, deficit - pushL), maxPushR)
        } else {
            pushL = min(deficit * 0.5, maxPushL)
            pushR = min(deficit * 0.5, maxPushR)
            if pushL + pushR < deficit {
                let rem = deficit - pushL - pushR
                if pushL < maxPushL {
                    pushL = min(maxPushL, pushL + rem)
                } else if pushR < maxPushR {
                    pushR = min(maxPushR, pushR + rem)
                }
            }
        }
        left.targetPalmPosition.x -= pushL
        right.targetPalmPosition.x += pushR

        left.targetYaw = -min(Self.maxCollisionYawRad, (pushL / (PianoStageMetrics.whiteKeyPitch * 2.2)) * 0.24)
        right.targetYaw = min(Self.maxCollisionYawRad, (pushR / (PianoStageMetrics.whiteKeyPitch * 2.2)) * 0.24)

        let remainingGap = right.targetPalmPosition.x - left.targetPalmPosition.x
        if remainingGap < minSepX {
            let missingKeys = (minSepX - remainingGap) / PianoStageMetrics.whiteKeyPitch
            let tightT = HandPlanner.smoothstepFloat(missingKeys, 0.0, 4.8)
            let arch = HandPlanner.smoothstepFloat(missingKeys, 1.8, 4.6)
            let leftDeeper = left.targetPalmPosition.z < right.targetPalmPosition.z - 0.04
            let upper = leftPlanted ? right : (rightPlanted ? left : (leftDeeper ? left : right))
            let lower = upper === left ? right : left
            upper.targetPalmPosition.y += tightT * 0.04 + arch * 0.21
            upper.targetPalmPosition.z -= tightT * 0.03 + arch * 0.12
            let lowerHasThumbWhite = lower.activeContacts.contains {
                $0.finger == 1 && !PianoStageMetrics.keySpec(for: $0.midi).isBlack
            }
            if !lowerHasThumbWhite && !leftPlanted && !rightPlanted {
                lower.targetPalmPosition.z += tightT * 0.04
            }
        }
    }

    // MARK: - Pass 3 Integration & Finger IK (#100 Idle Thumb Tuck)

    private func idleFingerCurve(finger: Int, active: [PlannedContact]) -> SIMD3<Float> {
        let isWhiteChord = active.count >= 3
            && active.allSatisfy { !PianoStageMetrics.keySpec(for: $0.midi).isBlack }
        if (finger == 1 || finger == 5)
            && isWhiteChord
            && !active.contains(where: { $0.isCrossover == true }) {
            return finger == 1 ? Self.tuckedThumbLocal : Self.tuckedPinkyLocal
        }
        return Self.restCurveLocal[finger] ?? SIMD3<Float>(0, -0.013, -0.075)
    }

    private func integrateAndSolveHand(
        rig: HandRigState,
        otherRig: HandRigState,
        currentBeat: Double,
        effectiveBpm: Double,
        keyboard: PianoKeyboard3DNode,
        settings: VisualizerSettings,
        isPlaying: Bool,
        visible: Bool,
        dt: Float
    ) {
        let active = rig.activeContacts
        let upcoming = rig.upcomingContacts
        let hasActive = !active.isEmpty

        let targetOp: Float
        if !visible {
            targetOp = 0.0
        } else if hasActive {
            targetOp = min(1.0, 0.95 + (settings.showDynamics ? rig.weightImpulse * 0.05 : 0.02))
        } else {
            targetOp = 0.84 - rig.restFactor * 0.22
        }
        let opRate = 1.0 - exp(-dt / (isPlaying ? 0.14 : 0.045))
        rig.currentOpacity += (targetOp - rig.currentOpacity) * opRate
        rig.palmNode.isHidden = rig.currentOpacity < 0.015
        if rig.palmNode.isHidden {
            hideOverlays(rig: rig)
            return
        }

        let targetRimBoost: Float = settings.showDynamics
            ? rig.weightImpulse
            : (hasActive ? 0.45 : 0.0)
        rig.currentRimBoost += (targetRimBoost - rig.currentRimBoost) * (1.0 - exp(-dt / 0.09))
        rig.loaded.updateGlassUniforms(opacity: rig.currentOpacity, rimBoost: rig.currentRimBoost)

        let targetEmissive: Float = hasActive
            ? (0.22 + (settings.showDynamics ? rig.weightImpulse * 0.16 : 0.08))
            : (0.16 - rig.restFactor * 0.04)
        if abs(Float(rig.loaded.glassMaterial.emission.intensity) - targetEmissive) > 0.001 {
            rig.loaded.glassMaterial.emission.intensity = CGFloat(targetEmissive)
        }

        let secondsToAttack: Float = rig.upcomingBeat.map {
            Float(max(0.0, $0 - currentBeat) * 60.0 / effectiveBpm)
        } ?? .infinity

        // Fade dynamic pitch, pre-strike lift, and arch Z smoothly to 0 near the opposite hand or crossings.
        var nearHandDamper: Float = 1.0
        if !otherRig.isMuted && !otherRig.palmNode.isHidden {
            let isCrossing = rig.hasActive
                && otherRig.hasActive
                && (rig.sign < 0
                    ? rig.activeMeanX > otherRig.activeMeanX + Self.crossingTriggerGapX
                    : otherRig.activeMeanX > rig.activeMeanX + Self.crossingTriggerGapX)
            if isCrossing || rig.hasCrossover || otherRig.hasCrossover {
                nearHandDamper = 0.0
            } else {
                let gapX = (rig.targetPalmPosition.x - otherRig.targetPalmPosition.x) * rig.sign
                nearHandDamper = HandPlanner.smoothstepFloat(
                    gapX,
                    Self.minPalmSeparationX,
                    Self.minPalmSeparationX + PianoStageMetrics.whiteKeyPitch * 4.0
                )
            }
        }

        let curPoseBeat = (rig.poseIndex >= 0 && rig.poseIndex < rig.poses.count) ? rig.poses[rig.poseIndex].beat : nil
        var preLiftY: Float = 0.0
        var preLiftPitch: Float = 0.0
        if isPlaying
            && !rig.hasActive
            && rig.idleYieldParkX == nil
            && !upcoming.isEmpty
            && rig.upcomingBeat != curPoseBeat
            && secondsToAttack > 0.0
            && secondsToAttack <= 0.28 {
            let preEnv = sin(Float.pi * (secondsToAttack / 0.28))
            let preAmpY: Float = settings.showDynamics ? (0.008 + (0.090 - 0.008) * rig.upcomingDyn) : 0.025
            preLiftY = preAmpY * preEnv * nearHandDamper
            if settings.showDynamics {
                preLiftPitch = (0.034 * rig.upcomingDyn) * preEnv * nearHandDamper
            }
        }
        rig.preLiftY = preLiftY
        let extraPreLiftY = max(0.0, preLiftY - rig.reattackPalmLiftY)
        if extraPreLiftY > 0.0 {
            rig.targetPalmPosition.y += extraPreLiftY
        }

        if settings.showDynamics && hasActive {
            let anyBlack = active.contains { PianoStageMetrics.keySpec(for: $0.midi).isBlack }
            let thumbWhite = active.contains { $0.finger == 1 && !PianoStageMetrics.keySpec(for: $0.midi).isBlack }
            if !anyBlack {
                let rawArchZ = (0.040 + (-0.045 - 0.040) * rig.activeDyn) * nearHandDamper
                let safeArchZ = thumbWhite ? max(0.0, rawArchZ) : rawArchZ
                if abs(safeArchZ) > 1e-4 {
                    rig.targetPalmPosition.z = max(
                        PianoStageMetrics.keyBackZ + 0.90,
                        min(PianoStageMetrics.keyFrontZ + 1.24, rig.targetPalmPosition.z + safeArchZ)
                    )
                }
            }
        }

        let dynPitch: Float = settings.showDynamics ? ((rig.onsetPulsePitch - preLiftPitch) * nearHandDamper) : -0.007
        rig.targetPitch += dynPitch

        let plannedX = rig.plannedX
        let isPlantedHold = isPlaying && rig.hasActive && rig.holdDurationSec > 0.08
        let priorPosition = rig.palmPosition
        let isIdleParked = isPlaying && !rig.hasActive && rig.idleYield > 0.25 && rig.idleYieldParkX != nil
        if isIdleParked {
            let movingAway = rig.sign * (rig.targetPalmPosition.x - rig.palmPosition.x) > 0.0
            let idleTau: Float = movingAway ? 0.07 : 0.11
            rig.palmPosition.x += (rig.targetPalmPosition.x - rig.palmPosition.x) * (1.0 - exp(-dt / idleTau))
            rig.collisionX = rig.palmPosition.x - plannedX
        } else {
            let targetColX = rig.targetPalmPosition.x - plannedX
            let colTau: Float = !isPlaying
                ? 0.04
                : ((isPlantedHold && abs(targetColX) < abs(rig.collisionX)) ? 0.38 : 0.05)
            rig.collisionX += (targetColX - rig.collisionX) * (1.0 - exp(-dt / colTau))
            rig.palmPosition.x = plannedX + rig.collisionX
        }

        if rig.continuous && rig.poseIndex >= 0 && rig.poseIndex + 1 < rig.poses.count {
            let p = rig.poses[rig.poseIndex], next = rig.poses[rig.poseIndex + 1]
            let pitch = PianoStageMetrics.whiteKeyPitch
            let stride = pitch * 60 * dt
            let dx = rig.palmPosition.x - priorPosition.x
            let rapid = abs(next.x - p.x) > pitch * 48 * Float((next.beat - p.beat) * 60 / effectiveBpm)
            if abs(dx) > stride && !rapid && rig.reattackPalmLiftY == 0 {
                let x = priorPosition.x + (dx > 0 ? stride : -stride)
                let reachable = active.allSatisfy { n in
                    let distance = (PianoStageMetrics.keySpec(for: n.midi).x - x) * rig.sign / (pitch * rig.targetSpreadX)
                    return (HandPlanner.reachMin[n.finger]...HandPlanner.reachMax[n.finger]).contains(distance)
                }
                if reachable && (!hasActive || abs(x - plannedX) <= 2.5 * pitch) { rig.palmPosition.x = x }
            }
        }

        let palmMovingDown = rig.targetPalmPosition.y < rig.palmPosition.y - 1e-4
        let palmTauY: Float = rig.showDynamics
            ? (palmMovingDown
                ? (0.042 + (0.016 - 0.042) * rig.activeDynForMotion)
                : (0.046 + (0.028 - 0.046) * rig.activeDynForMotion))
            : (palmMovingDown ? 0.026 : 0.036)
        let posRateY = 1.0 - exp(-dt / palmTauY)
        let posRateZ = 1.0 - exp(-dt / (hasActive ? 0.045 : 0.08))
        rig.palmPosition.y += (rig.targetPalmPosition.y - rig.palmPosition.y) * posRateY
        rig.palmPosition.z += (rig.targetPalmPosition.z - rig.palmPosition.z) * posRateZ

        let pitchTau: Float = !isPlaying
            ? 0.045
            : ((settings.showDynamics && rig.onsetPulsePitch > 0.004) ? 0.040 : 0.085)
        let yawTau: Float = !isPlaying
            ? 0.045
            : ((isPlantedHold && abs(rig.targetYaw) < abs(rig.smoothYaw)) ? 0.38 : 0.095)
        let rotRate = 1.0 - exp(-dt / (isPlaying ? 0.12 : 0.045))
        rig.currentPitch += (rig.targetPitch - rig.currentPitch) * (1.0 - exp(-dt / pitchTau))
        rig.smoothYaw += (rig.targetYaw - rig.smoothYaw) * (1.0 - exp(-dt / yawTau))
        rig.currentYaw = rig.smoothYaw
        rig.currentRoll += (rig.targetRoll - rig.currentRoll) * rotRate
        rig.currentSpreadX += (rig.targetSpreadX - rig.currentSpreadX) * (1.0 - exp(-dt / 0.09))

        if rig.resetPose {
            rig.palmPosition = rig.targetPalmPosition
            rig.collisionX = rig.palmPosition.x - plannedX
            rig.currentSpreadX = rig.targetSpreadX
            rig.currentPitch = rig.targetPitch
            rig.currentRoll = rig.targetRoll
            rig.smoothYaw = 0
            rig.currentYaw = 0
        }
        let palmQuat = simd_normalize(
            simd_quatf(angle: rig.currentYaw, axis: SIMD3<Float>(0, 1, 0)) *
            simd_quatf(angle: rig.currentPitch, axis: SIMD3<Float>(1, 0, 0)) *
            simd_quatf(angle: rig.currentRoll, axis: SIMD3<Float>(0, 0, 1))
        )
        rig.palmNode.simdPosition = rig.palmPosition
        rig.palmNode.simdOrientation = palmQuat
        rig.palmNode.simdScale = SIMD3<Float>(rig.currentSpreadX, 1.0, 1.0)

        let invPalmQuat = palmQuat.inverse

        let activeByFinger = assignDistinctFingers(notes: active, isRight: rig.hand == .right)
        let upcomingByFinger = assignDistinctFingers(notes: upcoming, isRight: rig.hand == .right)

        for chain in rig.chains {
            let f = chain.finger
            let activeNote = activeByFinger[f]
            chain.contact = activeNote
            let upcomingNote = upcomingByFinger[f]
            let reattackPhase: Float? = upcomingNote.flatMap { next in
                guard let attackBeat = rig.upcomingBeat, rig.poses.indices.contains(rig.poseIndex) else { return nil }
                return rig.poses[rig.poseIndex].notes.compactMap {
                    $0.reattackPhase(to: next, attackBeat: attackBeat, currentBeat: currentBeat, bpm: plannedSong?.meta.bpm ?? effectiveBpm)
                }.first
            }
            let prepIdleCeiling: Float = (activeNote == nil && upcomingNote != nil && settings.showDynamics && secondsToAttack <= 0.28)
                ? (0.025 + (Self.idleHoverMarginBase - 0.025) * PianoStageMetrics.mapDynamicIntensity(upcomingNote!.velocity))
                : Self.idleHoverMarginBase
            let hoverMargin: Float = (activeNote == nil && upcomingNote != nil)
                ? (0.005 + (prepIdleCeiling - 0.005) * HandPlanner.smoothstepFloat(secondsToAttack, 0.0, 0.12))
                : Self.idleHoverMarginBase

            if let note = activeNote,
               note.midi >= PianoStageMetrics.minMidi,
               note.midi <= PianoStageMetrics.maxMidi {
                chain.isActive = true
                chain.targetVelocity = PianoStageMetrics.normalizeVelocity(note.velocity)
                let spec = PianoStageMetrics.keySpec(for: note.midi)

                var semitonePushX: Float = 0.0
                var semitoneWhiteApron = false
                var semitoneBlackDeep = false
                var whiteAdjZShift: Float = 0.0
                for adjDir in [-1, 1] {
                    let adjF = f + adjDir
                    if adjF < 1 || adjF > 5 { continue }
                    guard let adjNote = activeByFinger[adjF] else { continue }
                    let adjSpec = PianoStageMetrics.keySpec(for: adjNote.midi)
                    let dxAdj = spec.x - adjSpec.x
                    if adjNote.midi == note.midi {
                        let ordDir = f > adjF ? rig.sign : -rig.sign
                        semitonePushX += ordDir * 0.046
                        whiteAdjZShift += f > adjF ? -0.16 : 0.14
                    } else if abs(dxAdj) < 0.17 && spec.isBlack != adjSpec.isBlack {
                        let dir: Float = dxAdj >= 0 ? 1.0 : -1.0
                        if !spec.isBlack {
                            semitonePushX += dir * (adjF == 1 ? 0.056 : 0.048)
                            semitoneWhiteApron = true
                        } else {
                            semitonePushX += dir * (f == 1 ? 0.046 : 0.032)
                            semitoneBlackDeep = true
                        }
                    } else if !spec.isBlack && !adjSpec.isBlack && abs(dxAdj) <= PianoStageMetrics.whiteKeyPitch + 0.025 {
                        let dir: Float = dxAdj >= 0 ? 1.0 : -1.0
                        semitonePushX += dir * 0.022
                        whiteAdjZShift += f == 3 ? -0.07 : ((f == 2 || f == 4) ? 0.07 : 0.0)
                    }
                }
                let whiteChord = active.count >= 3 && active.allSatisfy { !PianoStageMetrics.keySpec(for: $0.midi).isBlack }
                let limit = PianoStageMetrics.whiteKeyPitch * (!chain.isThumb && whiteChord ? 0.19 : 0.215)
                semitonePushX = max(-limit, min(limit, semitonePushX))

                let strikeZ: Float
                if spec.isBlack {
                    if chain.isThumb {
                        strikeZ = PianoStageMetrics.keyBackZ + PianoStageMetrics.blackKeyDepth - 0.07
                    } else if semitoneBlackDeep {
                        strikeZ = PianoStageMetrics.keyBackZ + PianoStageMetrics.blackKeyDepth * 0.26
                    } else {
                        strikeZ = PianoStageMetrics.blackKeyCenterZ + 0.10
                    }
                } else {
                    let baseWhiteZ = PianoStageMetrics.keyFrontZ + (Self.whiteStrikeZOffset[f] ?? -0.32)
                    if semitoneWhiteApron {
                        strikeZ = max(baseWhiteZ, PianoStageMetrics.keyFrontZ - 0.08)
                    } else {
                        strikeZ = max(
                            PianoStageMetrics.keyBackZ + 0.24,
                            min(PianoStageMetrics.keyFrontZ - 0.05, baseWhiteZ + whiteAdjZShift)
                        )
                    }
                }

                let strikeY = keyboard.keyTopSurfaceY(for: note.midi) + (Self.activeTipYPad[f] ?? 0.082)
                let worldTarget = SIMD3<Float>(spec.x + semitonePushX, strikeY, strikeZ)
                chain.strikePoint = worldTarget
                chain.targetTipLocal = worldToAlignedLocal(
                    worldPoint: worldTarget,
                    palmPos: rig.palmPosition,
                    invPalmQuat: invPalmQuat,
                    spreadX: rig.currentSpreadX
                )
            } else if let nextNote = upcomingNote,
                      secondsToAttack <= 0.24 || reattackPhase != nil,
                      nextNote.midi >= PianoStageMetrics.minMidi,
                      nextNote.midi <= PianoStageMetrics.maxMidi {
                chain.isActive = false
                let spec = PianoStageMetrics.keySpec(for: nextNote.midi)
                let strikeZ: Float = spec.isBlack
                    ? (PianoStageMetrics.blackKeyCenterZ + 0.16)
                    : (PianoStageMetrics.keyFrontZ + (Self.whiteStrikeZOffset[f] ?? -0.32))
                let surfaceY = keySurfaceHeightAt(x: spec.x, z: strikeZ, radiusX: 0.085, radiusZ: 0.095)
                let hoverCap: Float = settings.showDynamics
                    ? (0.032 + (0.165 - 0.032) * PianoStageMetrics.mapDynamicIntensity(nextNote.velocity))
                    : 0.110
                let prepHoverY: Float = settings.showDynamics
                    ? (hoverCap * min(1.0, secondsToAttack / 0.075))
                    : min(0.11, secondsToAttack * 0.85)
                let hoverY = max(
                    surfaceY + (Self.fingerTipSkinRadius[f] ?? 0.094) + hoverMargin,
                    (spec.isBlack
                        ? (PianoStageMetrics.whiteKeyTopY + PianoStageMetrics.blackKeyHeight)
                        : PianoStageMetrics.whiteKeyTopY) + (Self.activeTipYPad[f] ?? 0.082) + prepHoverY
                )
                var worldHover = SIMD3<Float>(spec.x, hoverY, strikeZ)
                if let phase = reattackPhase {
                    let wave = sin(Float.pi * phase)
                    let lift: Float = settings.showDynamics
                        ? 0.08 + 0.14 * PianoStageMetrics.mapDynamicIntensity(nextNote.velocity) : 0.15
                    worldHover.y = keyboard.keyTopSurfaceY(for: nextNote.midi) + (Self.activeTipYPad[f] ?? 0.082) + lift * wave * wave
                }
                var hoverLocal = worldToAlignedLocal(
                    worldPoint: worldHover,
                    palmPos: rig.palmPosition,
                    invPalmQuat: invPalmQuat,
                    spreadX: rig.currentSpreadX
                )
                let prepare: Float = reattackPhase != nil ? 1 : 1 - HandPlanner.smoothstepFloat(secondsToAttack, 0.015, 0.24)
                let rest = relaxedTip(chain, rig: rig, fade: HandPlanner.smoothstepFloat(secondsToAttack, 0.02, 0.18))
                hoverLocal = rest + (hoverLocal - rest) * prepare
                applyCloseHandIdleTuck(
                    tipLocal: &hoverLocal,
                    finger: f,
                    rig: rig,
                    otherRig: otherRig,
                    hasUpcoming: true,
                    secondsToAttack: secondsToAttack
                )
                chain.targetTipLocal = hoverLocal
            } else {
                chain.isActive = false
                var restLocal = relaxedTip(chain, rig: rig, fade: 1)
                applyCloseHandIdleTuck(
                    tipLocal: &restLocal,
                    finger: f,
                    rig: rig,
                    otherRig: otherRig,
                    hasUpcoming: false,
                    secondsToAttack: secondsToAttack
                )
                chain.targetTipLocal = restLocal
            }

            // 落键直接使用本帧键面高度，离键后才逐渐回到弯曲手型。
            let tipRate: Float = chain.isActive || rig.resetPose || !isPlaying ? 1 : 1 - exp(-dt / 0.060)
            chain.currentTipLocal += (chain.targetTipLocal - chain.currentTipLocal) * tipRate
            if !chain.isActive {
                let world = alignedLocalToWorld(localPoint: chain.currentTipLocal, palmPos: rig.palmPosition,
                                                palmQuat: palmQuat, spreadX: rig.currentSpreadX)
                let surface = keySurfaceHeightAt(x: world.x, z: world.z, radiusX: 0.085, radiusZ: 0.095)
                let height = surface + (Self.fingerTipSkinRadius[f] ?? 0.094) + hoverMargin
                if world.y < height {
                    chain.currentTipLocal = worldToAlignedLocal(worldPoint: SIMD3(world.x, height, world.z),
                        palmPos: rig.palmPosition, invPalmQuat: invPalmQuat, spreadX: rig.currentSpreadX)
                }
            }

            solveAndCommitFingerIK(rig: rig, chain: chain, targetTipAligned: chain.currentTipLocal)
            cacheChainWorldJoints(rig: rig, chain: chain, palmQuat: palmQuat)
        }
    }

    // 两手避让完成后，再按最终指尖位置更新光晕和指法。
    private func updateOverlays(rig: HandRigState, settings: VisualizerSettings, isPlaying: Bool,
                                keySignature: KeySignature?, dt: Float) {
        guard !rig.palmNode.isHidden else { return }
        let visible = !rig.isMuted
        for chain in rig.chains {
            let f = chain.finger
            let activeNote = chain.contact
            let idx = f - 1
            if idx >= 0 && idx < 5 {
                let targetGlow: Float = chain.isActive
                    ? (settings.showDynamics ? PianoStageMetrics.normalizeVelocity(activeNote?.velocity ?? 0.72) : 0.85)
                    : 0.0
                let glowTau: Float = isPlaying ? (chain.isActive ? 0.035 : 0.08) : 0.04
                chain.currentGlow += (targetGlow - chain.currentGlow) * (1.0 - exp(-dt / glowTau))
                if abs(targetGlow - chain.currentGlow) < 0.002 {
                    chain.currentGlow = targetGlow
                }

                let tipWorld = chain.lastTipWorld
                let j1World = chain.lastJ1World

                let auraNode = rig.auraNodes[idx]
                if visible && chain.currentGlow > 0.025 {
                    let auraY = max(PianoStageMetrics.whiteKeyTopY + 0.008, tipWorld.y - (chain.isActive ? 0.032 : 0.05))
                    let auraScale = 0.20 + chain.currentGlow * 0.30
                    let auraAlpha = min(0.86, chain.currentGlow * 0.72)
                    auraNode.isHidden = false
                    auraNode.simdPosition = SIMD3<Float>(tipWorld.x, auraY, tipWorld.z)
                    auraNode.simdScale = SIMD3<Float>(auraScale, auraScale, 1.0)
                    rig.auraMaterials[idx].transparency = CGFloat(auraAlpha)
                } else if !auraNode.isHidden {
                    auraNode.isHidden = true
                }

                updateFingerBadgeNode(
                    rig: rig,
                    idx: idx,
                    finger: f,
                    activeNote: (visible && chain.isActive) ? activeNote : nil,
                    settings: settings,
                    isPlaying: isPlaying,
                    keySignature: keySignature,
                    tipWorld: tipWorld,
                    j1World: j1World,
                    dt: dt
                )
            }
        }
    }

    private func hideOverlays(rig: HandRigState) {
        for idx in 0..<5 {
            if !rig.auraNodes[idx].isHidden { rig.auraNodes[idx].isHidden = true }
            if !rig.badgeNodes[idx].isHidden { rig.badgeNodes[idx].isHidden = true }
            rig.badgeOpacities[idx] = 0
            rig.badgeHoldTimers[idx] = 0
        }
    }

    private func updateFingerBadgeNode(
        rig: HandRigState,
        idx: Int,
        finger: Int,
        activeNote: PlannedContact?,
        settings: VisualizerSettings,
        isPlaying: Bool,
        keySignature: KeySignature?,
        tipWorld: SIMD3<Float>,
        j1World: SIMD3<Float>,
        dt: Float
    ) {
        let badgeNode = rig.badgeNodes[idx]
        guard settings.noteBadgeMode != .none else {
            if !badgeNode.isHidden { badgeNode.isHidden = true }
            rig.badgeOpacities[idx] = 0
            rig.badgeHoldTimers[idx] = 0
            return
        }

        let holdDuration: Float = isPlaying ? (settings.noteBadgeMode == .finger ? 0.16 : 0.11) : 0.0
        if !isPlaying {
            rig.badgeHoldTimers[idx] = 0
        }

        if let note = activeNote {
            let preferFlats = (keySignature?.sharps ?? 0) < 0
            let rootPc = (settings.solfegeSystem == .movable && keySignature != nil)
                ? PianoStageMetrics.movableRootPc(for: keySignature!)
                : 0
            let label: String
            switch settings.noteBadgeMode {
            case .finger:
                label = "\(max(1, min(5, finger)))"
            case .solfege:
                label = PianoStageMetrics.solfegeLabel(note.midi, preferFlats: preferFlats, rootPc: rootPc)
            case .note:
                label = PianoStageMetrics.noteLabel(note.midi, preferFlats: preferFlats)
            case .jianpu:
                label = PianoStageMetrics.jianpuLabel(note.midi, preferFlats: preferFlats, rootPc: rootPc)
            case .none:
                label = ""
            }

            if !label.isEmpty {
                let cacheKey = (rig.hand == .right ? "R|" : "L|") + label
                let entry = handBadgeTexture(for: cacheKey, hand: rig.hand, text: label)
                let badgeH: Float = 0.24
                let targetScale = SIMD3<Float>(badgeH * entry.aspect, badgeH, 1.0)
                let targetPos = SIMD3<Float>(
                    tipWorld.x,
                    max(tipWorld.y + 0.34, j1World.y + 0.20),
                    tipWorld.z - 0.02
                )
                if badgeNode.isHidden {
                    badgeNode.isHidden = false
                }
                if rig.badgeLastAppliedScales[idx].x.isNaN
                    || simd_distance_squared(rig.badgeLastAppliedScales[idx], targetScale) > 1e-6
                {
                    badgeNode.simdScale = targetScale
                    rig.badgeLastAppliedScales[idx] = targetScale
                }
                if rig.badgeLastAppliedPositions[idx].x.isNaN
                    || simd_distance_squared(rig.badgeLastAppliedPositions[idx], targetPos) > 1e-6
                {
                    badgeNode.simdPosition = targetPos
                    rig.badgeLastAppliedPositions[idx] = targetPos
                }
                if isPlaying {
                    rig.badgeOpacities[idx] += (0.98 - rig.badgeOpacities[idx]) * (1.0 - exp(-dt / 0.025))
                } else {
                    rig.badgeOpacities[idx] = 0.98
                }
                if abs(rig.badgeOpacities[idx] - rig.badgeLastAppliedOpacities[idx]) > 0.004 {
                    badgeNode.opacity = CGFloat(rig.badgeOpacities[idx])
                    rig.badgeLastAppliedOpacities[idx] = rig.badgeOpacities[idx]
                }
                if rig.badgeAssignedKeys[idx] != cacheKey {
                    rig.badgeMaterials[idx].diffuse.contents = entry.texture
                    rig.badgeAssignedKeys[idx] = cacheKey
                }
                rig.badgeHoldTimers[idx] = holdDuration
                return
            }
        }

        if holdDuration > 0 && rig.badgeHoldTimers[idx] > 0 {
            rig.badgeHoldTimers[idx] = max(0, rig.badgeHoldTimers[idx] - dt)
            let frac = rig.badgeHoldTimers[idx] / holdDuration
            rig.badgeOpacities[idx] = 0.98 * frac * frac
            if rig.badgeOpacities[idx] > 0.02 {
                if badgeNode.isHidden { badgeNode.isHidden = false }
                if abs(rig.badgeOpacities[idx] - rig.badgeLastAppliedOpacities[idx]) > 0.004 {
                    badgeNode.opacity = CGFloat(rig.badgeOpacities[idx])
                    rig.badgeLastAppliedOpacities[idx] = rig.badgeOpacities[idx]
                }
                return
            }
        }

        rig.badgeOpacities[idx] = 0
        if !badgeNode.isHidden {
            badgeNode.isHidden = true
        }
    }

    private func prewarmHandBadges() {
        for finger in 1...5 {
            let label = "\(finger)"
            _ = handBadgeTexture(for: "L|\(label)", hand: .left, text: label)
            _ = handBadgeTexture(for: "R|\(label)", hand: .right, text: label)
        }
    }

    private func handBadgeTexture(for cacheKey: String, hand: Hand, text: String) -> (texture: Any, aspect: Float) {
        if let existing = badgeTextureCache[cacheKey] {
            return existing
        }
        if badgeTextureCache.count >= maxCachedBadges {
            badgeTextureCache.removeAll(keepingCapacity: true)
        }

        let badge = StageLabelRasterizer.Badge(hand: hand, text: text, kind: .hand)
        let width = Int(badge.size.width)
        let height = Int(badge.size.height)
        guard let cg = StageLabelRasterizer.context(width: width, height: height) else {
            preconditionFailure("Unable to allocate hand badge")
        }
        badge.draw(in: cg)
        let descriptor = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .rgba8Unorm,
                                                                  width: width, height: height, mipmapped: false)
        descriptor.usage = .shaderRead
        descriptor.storageMode = .shared
        let uploaded: Any
        if let texture = badgeMetalDevice?.makeTexture(descriptor: descriptor), let bytes = cg.data {
            withExtendedLifetime(cg) {
                texture.replace(region: MTLRegionMake2D(0, 0, width, height), mipmapLevel: 0,
                                withBytes: bytes, bytesPerRow: width * 4)
            }
            uploaded = texture
        } else {
            guard let image = cg.makeImage() else { preconditionFailure("Unable to create hand badge") }
            uploaded = image
        }
        let entry = (texture: uploaded, aspect: Float(width) / Float(height))
        badgeTextureCache[cacheKey] = entry
        return entry
    }

    private static func createAuraImage(scale: CGFloat) -> UIImage {
        let size = CGSize(width: 128, height: 128)
        return UIImage(cgImage: StageLabelRasterizer.image(size: size, scale: scale) { cg in
            cg.clear(CGRect(origin: .zero, size: size))
            let colorSpace = CGColorSpaceCreateDeviceRGB()
            let colors = [
                CGColor(gray: 1.0, alpha: 0.96),
                CGColor(gray: 1.0, alpha: 0.52),
                CGColor(gray: 1.0, alpha: 0.14),
                CGColor(gray: 1.0, alpha: 0.0),
            ] as CFArray
            if let grad = CGGradient(colorsSpace: colorSpace, colors: colors, locations: [0.0, 0.42, 0.76, 1.0]) {
                let center = CGPoint(x: 64, y: 64)
                cg.drawRadialGradient(grad, startCenter: center, startRadius: 2, endCenter: center, endRadius: 62, options: [])
            }
        }, scale: scale, orientation: .up)
    }

    private func relaxedTip(_ chain: FingerChain, rig: HandRigState, fade: Float) -> SIMD3<Float> {
        let f = chain.finger, base = chain.restPosAligned[0]
        let curve = idleFingerCurve(finger: f, active: rig.activeContacts)
        var offset = SIMD3<Float>(-rig.sign * curve.x, curve.y + rig.restFactor * 0.008, curve.z)
        if !chain.isThumb {
            var ratio: Float = f == 5 ? 0.868 : 0.860
            var white = 99, black = 99
            for note in rig.activeContacts {
                let d = abs(note.finger - f)
                if PianoStageMetrics.keySpec(for: note.midi).isBlack { black = min(black, d) }
                else { white = min(white, d) }
            }
            if white <= 3 && black > 1 {
                let w: Float = (white == 1 ? 1 : (white == 2 ? 0.82 : 0.48)) * fade
                ratio -= 0.014 * w
                offset.y -= 0.002 * w
            } else if rig.activeContacts.filter({ abs($0.finger - f) == 1 }).count == 2 {
                ratio -= 0.010 * fade
            }
            let length = (chain.lengths.0 + chain.lengths.1 + chain.lengths.2) * ratio
            let z2 = length * length - offset.x * offset.x - offset.y * offset.y
            if z2 > 0.00048 { offset.z = -sqrt(z2) }
        }
        return base + offset
    }

    private func applyCloseHandIdleTuck(
        tipLocal: inout SIMD3<Float>,
        finger: Int,
        rig: HandRigState,
        otherRig: HandRigState,
        hasUpcoming: Bool,
        secondsToAttack: Float
    ) {
        guard finger <= 2 && rig.hasActive && otherRig.hasActive && !otherRig.isMuted else { return }
        let gap = (rig.targetPalmPosition.x - otherRig.targetPalmPosition.x) * rig.sign
        let tight = HandPlanner.smoothstepFloat(
            Self.minPalmSeparationX - gap,
            0.0,
            PianoStageMetrics.whiteKeyPitch * 3.6
        )
        // Retract the thumb first. Fade the curl before the next strike.
        let attackFade: Float = hasUpcoming ? HandPlanner.smoothstepFloat(secondsToAttack, 0.0, 0.12) : 1.0
        if finger == 1 && (rig.activeMeanX - otherRig.activeMeanX) * rig.sign >= -Self.crossingTriggerGapX {
            let pitch = PianoStageMetrics.whiteKeyPitch
            let tip = alignedLocalToWorld(localPoint: tipLocal, palmPos: rig.palmPosition,
                                          palmQuat: palmQuaternion(for: rig), spreadX: rig.currentSpreadX)
            let distance = otherRig.activeContacts.reduce(Float.infinity) {
                min($0, (tip.x - PianoStageMetrics.keySpec(for: $1.midi).x) * rig.sign)
            }
            let proximity = HandPlanner.smoothstepFloat(pitch * 1.65 - distance, 0, pitch * 1.15) * attackFade
            var move = proximity * pitch * 0.78
            if !rig.hasCrossover, let index = rig.activeContacts.first(where: { $0.finger == 2 }) {
                let limit = (PianoStageMetrics.keySpec(for: index.midi).x - tip.x) * rig.sign - pitch * 0.69
                move = min(move, max(0, limit))
            }
            tipLocal.x += rig.sign * move / (Self.handScale * rig.currentSpreadX)
            tipLocal.y += proximity * 0.002
            tipLocal.z += proximity * 0.012
            return
        }
        let tuck = tight * (finger == 1 ? 0.6 : 0.25) * attackFade
        tipLocal.x += rig.sign * tuck * 0.008
        tipLocal.y += tuck * 0.006
        tipLocal.z += tuck * 0.009
    }

    private func assignDistinctFingers(notes: [PlannedContact], isRight: Bool) -> [PlannedContact?] {
        var assigned: [PlannedContact?] = [nil, nil, nil, nil, nil, nil]
        guard !notes.isEmpty else { return assigned }

        var collisions: [PlannedContact] = []
        for note in notes {
            let f = note.finger
            if f >= 1 && f <= 5 && assigned[f] == nil {
                assigned[f] = note
            } else {
                collisions.append(note)
            }
        }
        if !collisions.isEmpty {
            let sorted = collisions.sorted { isRight ? ($0.midi < $1.midi) : ($0.midi > $1.midi) }
            for note in sorted {
                for candidate in 1...5 where assigned[candidate] == nil {
                    assigned[candidate] = note
                    break
                }
            }
        }
        return assigned
    }

    private func keySurfaceHeightAt(x: Float, z: Float, radiusX: Float, radiusZ: Float) -> Float {
        let featherX: Float = 0.06
        let featherZ: Float = 0.14
        if x < PianoStageMetrics.keyMinX - radiusX - featherX || x > PianoStageMetrics.keyMaxX + radiusX + featherX {
            return 0.0
        }
        if z < PianoStageMetrics.keyBackZ - radiusZ - featherZ || z > PianoStageMetrics.keyFrontZ + radiusZ + featherZ {
            return 0.0
        }

        let zHard = PianoStageMetrics.blackKeyFrontZ + radiusZ
        let zSoft = zHard + featherZ
        var wz: Float = 0.0
        if z <= zHard {
            wz = 1.0
        } else if z < zSoft {
            let t = 1.0 - (z - zHard) / featherZ
            wz = t * t * (3.0 - 2.0 * t)
        }

        if wz > 0.0 {
            let halfW = PianoStageMetrics.blackKeyWidth * 0.5
            let xHard = halfW + radiusX
            let xSoft = xHard + featherX
            var maxW: Float = 0.0
            for bx in PianoStageMetrics.blackKeyXs {
                if bx - x > xSoft { break }
                let dx = abs(x - bx)
                if dx <= xHard {
                    maxW = 1.0
                    break
                }
                if dx < xSoft {
                    let t = 1.0 - (dx - xHard) / featherX
                    let wx = t * t * (3.0 - 2.0 * t)
                    if wx > maxW { maxW = wx }
                }
            }
            if maxW > 0.0 {
                return PianoStageMetrics.whiteKeyTopY + PianoStageMetrics.blackKeyHeight * (maxW * wz)
            }
        }
        return PianoStageMetrics.whiteKeyTopY
    }

    private func applyIdlePose(rig: HandRigState) {
        for chain in rig.chains {
            solveAndCommitFingerIK(rig: rig, chain: chain, targetTipAligned: chain.currentTipLocal)
        }
    }

    private func worldToAlignedLocal(
        worldPoint: SIMD3<Float>,
        palmPos: SIMD3<Float>,
        invPalmQuat: simd_quatf,
        spreadX: Float
    ) -> SIMD3<Float> {
        let localScene = invPalmQuat.act(worldPoint - palmPos)
        return SIMD3<Float>(
            localScene.x / (Self.handScale * max(0.5, spreadX)),
            localScene.y * Self.invHandScale,
            localScene.z * Self.invHandScale
        )
    }

    private func alignedLocalToWorld(
        localPoint: SIMD3<Float>,
        palmPos: SIMD3<Float>,
        palmQuat: simd_quatf,
        spreadX: Float
    ) -> SIMD3<Float> {
        let scaled = SIMD3<Float>(
            localPoint.x * Self.handScale * spreadX,
            localPoint.y * Self.handScale,
            localPoint.z * Self.handScale
        )
        return palmPos + palmQuat.act(scaled)
    }

    // MARK: - Coupled-Arch 3-Segment Analytical Finger IK

    private func solveAndCommitFingerIK(
        rig: HandRigState,
        chain: FingerChain,
        targetTipAligned: SIMD3<Float>,
        commit: Bool = true
    ) {
        let j0 = chain.restPosAligned[0]
        var delta = targetTipAligned - j0
        let l0 = chain.lengths.0
        let l1 = chain.lengths.1
        let l2 = chain.lengths.2
        let totalLen = l0 + l1 + l2
        let maxTotal = totalLen * 0.992
        let minTotal = max(chain.reachLut[64] + 0.0015, chain.isActive ? 0.022 : totalLen * 0.72)
        if chain.isActive && simd_length(delta) < minTotal {
            let depth = minTotal * minTotal - delta.x * delta.x - delta.y * delta.y
            if depth > 1e-6 { delta.z = -sqrt(depth) }
        }
        let horizontal = hypot(delta.x, delta.z)
        let rawYaw = horizontal > (chain.isActive ? 0.0005 : 0.008)
            ? atan2(delta.x, -delta.z) : (chain.isActive ? 0 : chain.restYaw)
        let maxSplay = chain.isActive
            ? (Self.activeMaxSplayRad[chain.finger] ?? 0.45)
            : (Self.idleMaxSplayRad[chain.finger] ?? 0.24)
        let angle = rawYaw - chain.restYaw
        let yawOffset = max(-maxSplay, min(maxSplay, atan2(sin(angle), cos(angle))))
        let yaw = chain.restYaw + yawOffset

        let sinY = sin(yaw)
        let cosY = cos(yaw)
        let forwardDir = SIMD3<Float>(sinY, 0, -cosY)
        let upDir = SIMD3<Float>(0, 1, 0)

        var sFwd = simd_dot(delta, forwardDir)
        let minFwd: Float = chain.isActive ? 0.008 : 0.022
        if !chain.isThumb && sFwd < minFwd {
            sFwd = minFwd
        }
        var sUp = delta.y

        var rTotal = hypot(sFwd, sUp)
        if rTotal > maxTotal {
            // 接近伸展极限时优先保留指腹落键高度。
            if chain.isActive && abs(sUp) < maxTotal * 0.96 && rTotal <= maxTotal * 1.14 {
                sFwd = (sFwd >= 0 ? 1 : -1) * sqrt(max(1e-6, maxTotal * maxTotal - sUp * sUp))
            } else {
                let k = maxTotal / rTotal
                sFwd *= k
                sUp *= k
            }
            rTotal = maxTotal
        } else if rTotal < minTotal {
            if (chain.isActive || sUp < 0) && abs(sUp) < minTotal * 0.95 {
                sFwd = sqrt(max(1e-6, minTotal * minTotal - sUp * sUp))
            } else if !chain.isActive && sUp < 0 {
                sUp = -minTotal * 0.95
                sFwd = sqrt(max(1e-6, minTotal * minTotal - sUp * sUp))
            } else if rTotal < 1e-4 {
                sFwd = minTotal * 0.85
                sUp = -minTotal * 0.52
            } else {
                let k = minTotal / rTotal
                sFwd *= k
                sUp *= k
            }
            rTotal = minTotal
        }

        let gamma = chain.gamma
        let uMax = chain.uMax
        var u: Float = 0
        if rTotal < totalLen * 0.9995 {
            if rTotal <= chain.reachLut[64] {
                u = uMax
            } else {
                var loI = 0
                var hiI = 64
                while hiI - loI > 1 {
                    let midI = (loI + hiI) >> 1
                    if chain.reachLut[midI] > rTotal {
                        loI = midI
                    } else {
                        hiI = midI
                    }
                }
                let lo = (uMax * Float(loI)) / 64.0
                let hi = (uMax * Float(hiI)) / 64.0
                let rLo = chain.reachLut[loI]
                let rHi = chain.reachLut[hiI]
                let denom = rLo - rHi
                u = denom > 1e-7 ? lo + ((rLo - rTotal) / denom) * (hi - lo) : 0.5 * (lo + hi)
            }
        }

        let u2 = (1.0 + gamma) * u
        let archX = l0 + l1 * cos(u) + l2 * cos(u2)
        let archY = -(l1 * sin(u) + l2 * sin(u2))

        let psi = atan2(sUp, sFwd)
        var theta0 = psi - atan2(archY, archX)
        let maxTheta0: Float = 44.0 * .pi / 180.0
        let minTheta0: Float = -72.0 * .pi / 180.0
        if !chain.isActive {
            theta0 = max(minTheta0, min(maxTheta0, theta0))
        } else if theta0 < minTheta0 {
            theta0 = minTheta0
        }
        let theta1 = theta0 - u
        let theta2 = theta0 - u2

        let j1Fwd = l0 * cos(theta0)
        let j1Up = l0 * sin(theta0)
        let j2Fwd = j1Fwd + l1 * cos(theta1)
        let j2Up = j1Up + l1 * sin(theta1)
        let tipFwd = j2Fwd + l2 * cos(theta2)
        let tipUp = j2Up + l2 * sin(theta2)

        var j1 = j0 + forwardDir * j1Fwd + upDir * j1Up
        if chain.isThumb && !chain.isActive {
            j1 -= SIMD3<Float>(cosY, 0, sinY) * (rig.sign * 0.002)
        }
        let j2 = j0 + forwardDir * j2Fwd + upDir * j2Up
        let tip = j0 + forwardDir * tipFwd + upDir * tipUp
        chain.lastJ0Aligned = j0
        chain.lastJ1Aligned = j1
        chain.lastJ2Aligned = j2
        chain.lastTipAligned = tip
        if !commit { return }

        let dir0 = simd_normalize(j1 - j0)
        let dir1 = simd_normalize(j2 - j1)
        let dir2 = simd_normalize(tip - j2)

        let delta0 = shortestArcQuaternion(from: chain.restDirAligned[0], to: dir0)
        let delta1 = shortestArcQuaternion(from: chain.restDirAligned[1], to: dir1)
        let delta2 = shortestArcQuaternion(from: chain.restDirAligned[2], to: dir2)

        applyBoneTransform(rig: rig, chain: chain, index: 0, posAligned: j0, deltaAligned: delta0)
        applyBoneTransform(rig: rig, chain: chain, index: 1, posAligned: j1, deltaAligned: delta1)
        applyBoneTransform(rig: rig, chain: chain, index: 2, posAligned: j2, deltaAligned: delta2)
        applyBoneTransform(rig: rig, chain: chain, index: 3, posAligned: tip, deltaAligned: delta2)
    }

    private func applyBoneTransform(
        rig: HandRigState,
        chain: FingerChain,
        index: Int,
        posAligned: SIMD3<Float>,
        deltaAligned: simd_quatf
    ) {
        let bone = chain.bones[index]
        if index != 0 {
            bone.simdPosition = rig.loaded.wristRestOrientation.act(posAligned) + rig.loaded.wristRestPosition
        }
        let worldQuat = simd_normalize(
            rig.loaded.wristRestOrientation *
            deltaAligned *
            rig.loaded.restAlignOrientation *
            chain.restQuatArm[index]
        )
        bone.simdOrientation = worldQuat
    }

    private func shortestArcQuaternion(from a: SIMD3<Float>, to b: SIMD3<Float>) -> simd_quatf {
        let dotVal = max(-1.0, min(1.0, simd_dot(a, b)))
        if dotVal > 0.99999 {
            return simd_quatf(ix: 0, iy: 0, iz: 0, r: 1)
        }
        if dotVal < -0.99999 {
            var ortho = simd_cross(SIMD3<Float>(1, 0, 0), a)
            if simd_length_squared(ortho) < 1e-5 {
                ortho = simd_cross(SIMD3<Float>(0, 1, 0), a)
            }
            return simd_quatf(angle: .pi, axis: simd_normalize(ortho))
        }
        let crossVal = simd_cross(a, b)
        let w = 1.0 + dotVal
        return simd_normalize(simd_quatf(ix: crossVal.x, iy: crossVal.y, iz: crossVal.z, r: w))
    }

    private func cacheChainWorldJoints(rig: HandRigState, chain: FingerChain, palmQuat: simd_quatf) {
        chain.lastJ0World = alignedLocalToWorld(localPoint: chain.lastJ0Aligned, palmPos: rig.palmPosition, palmQuat: palmQuat, spreadX: rig.currentSpreadX)
        chain.lastJ1World = alignedLocalToWorld(localPoint: chain.lastJ1Aligned, palmPos: rig.palmPosition, palmQuat: palmQuat, spreadX: rig.currentSpreadX)
        chain.lastJ2World = alignedLocalToWorld(localPoint: chain.lastJ2Aligned, palmPos: rig.palmPosition, palmQuat: palmQuat, spreadX: rig.currentSpreadX)
        chain.lastTipWorld = alignedLocalToWorld(localPoint: chain.lastTipAligned, palmPos: rig.palmPosition, palmQuat: palmQuat, spreadX: rig.currentSpreadX)
    }

    private func palmQuaternion(for rig: HandRigState) -> simd_quatf {
        simd_normalize(
            simd_quatf(angle: rig.currentYaw, axis: SIMD3<Float>(0, 1, 0)) *
            simd_quatf(angle: rig.currentPitch, axis: SIMD3<Float>(1, 0, 0)) *
            simd_quatf(angle: rig.currentRoll, axis: SIMD3<Float>(0, 0, 1))
        )
    }

    // MARK: - Pass 4 Two-Hand 3D Capsule Clearance (#118 / #122)

    private struct TwoHandCollisionHit {
        let worstPen: Float
        let kind: Int // 0 = ff, 1 = pf, 2 = fp, 3 = pp
        let fL: Int
        let fR: Int
    }

    var handPenetration: Float {
        let hit = findWorstTwoHandCollision(left: leftRig, right: rightRig)
        return hit.worstPen
    }

    private func findWorstTwoHandCollision(left: HandRigState, right: HandRigState) -> TwoHandCollisionHit {
        let qL = palmQuaternion(for: left)
        let qR = palmQuaternion(for: right)
        let spL = Self.palmCollisionSpheres.map {
            left.palmPosition + qL.act(SIMD3<Float>($0.x * left.sign * left.currentSpreadX, $0.y, $0.z))
        }
        let spR = Self.palmCollisionSpheres.map {
            right.palmPosition + qR.act(SIMD3<Float>($0.x * right.sign * right.currentSpreadX, $0.y, $0.z))
        }

        var worstPen: Float = 0.0
        var kind = 0
        var fL = -1
        var fR = -1

        func segs(_ c: FingerChain) -> [(SIMD3<Float>, SIMD3<Float>)] {
            [(c.lastJ0World, c.lastJ1World), (c.lastJ1World, c.lastJ2World), (c.lastJ2World, c.lastTipWorld)]
        }

        for i in 0..<min(5, left.chains.count) {
            let cL = left.chains[i]
            guard let rL = Self.phalanxCapsuleR[cL.finger] else { continue }
            let rLArr = [rL.0, rL.1, rL.2]
            let sLArr = segs(cL)
            for j in 0..<min(5, right.chains.count) {
                let cR = right.chains[j]
                guard let rR = Self.phalanxCapsuleR[cR.finger] else { continue }
                var padding: Float = 0
                if cL.isThumb && cR.isThumb && (!cL.isActive || !cR.isActive) {
                    let l2 = left.chains[1].isActive, r2 = right.chains[1].isActive
                    let canTuck = (l2 && r2) || (cL.isActive && r2 && right.activeContacts.count == 1)
                        || (cR.isActive && l2 && left.activeContacts.count == 1)
                    padding = canTuck ? 0.02 : (left.hasActive && right.hasActive ? 0.10 : 0.08)
                } else if !cL.isActive && !cR.isActive && cL.finger + cR.finger == 3 {
                    padding = 0.10
                }
                let gap = rL.0 + rR.0 + padding
                if cL.minJointX > cR.maxJointX + gap || cR.minJointX > cL.maxJointX + gap { continue }
                let rRArr = [rR.0, rR.1, rR.2]
                let sRArr = segs(cR)
                for sL in 0..<3 {
                    for sR in 0..<3 {
                        let pen = rLArr[sL] + rRArr[sR] + padding - Self.segSegDist3D(sLArr[sL].0, sLArr[sL].1, sRArr[sR].0, sRArr[sR].1)
                        if pen > worstPen {
                            worstPen = pen
                            kind = 0
                            fL = i
                            fR = j
                        }
                    }
                }
            }
        }

        for p in 0..<Self.palmCollisionSpheres.count {
            let radL = Self.palmCollisionSpheres[p].r
            let radR = Self.palmCollisionSpheres[p].r
            for j in 0..<min(5, right.chains.count) {
                let cR = right.chains[j]
                if let rR = Self.phalanxCapsuleR[cR.finger] {
                    let rRArr = [rR.0, rR.1, rR.2]
                    let sRArr = segs(cR)
                    for sR in 0..<3 {
                        let pen = radL + rRArr[sR] - Self.pointSegDist3D(spL[p], sRArr[sR].0, sRArr[sR].1)
                        if pen > worstPen { worstPen = pen; kind = 1; fL = -1; fR = j }
                    }
                }
                if j < left.chains.count {
                    let cL = left.chains[j]
                    if let rL = Self.phalanxCapsuleR[cL.finger] {
                        let rLArr = [rL.0, rL.1, rL.2]
                        let sLArr = segs(cL)
                        for sL in 0..<3 {
                            let pen = radR + rLArr[sL] - Self.pointSegDist3D(spR[p], sLArr[sL].0, sLArr[sL].1)
                            if pen > worstPen { worstPen = pen; kind = 2; fL = j; fR = -1 }
                        }
                    }
                }
            }
            for q in 0..<Self.palmCollisionSpheres.count {
                let pen = radL + Self.palmCollisionSpheres[q].r - simd_length(spL[p] - spR[q])
                if pen > worstPen { worstPen = pen; kind = 3; fL = -1; fR = -1 }
            }
        }
        return TwoHandCollisionHit(worstPen: worstPen, kind: kind, fL: fL, fR: fR)
    }

    private func tuckIdleFinger3D(rig: HandRigState, otherRig: HandRigState, idx: Int, pen: Float) {
        guard idx >= 0 && idx < rig.chains.count else { return }
        let ch = rig.chains[idx]
        guard !ch.isActive else { return }
        let awayDir: Float = rig.palmPosition.x <= otherRig.palmPosition.x ? -1.0 : 1.0
        let sameAsSign = (awayDir > 0) == (rig.sign > 0)
        let guardNeighbor: FingerChain? = sameAsSign
            ? (idx + 1 < rig.chains.count ? rig.chains[idx + 1] : nil)
            : (idx > 0 ? rig.chains[idx - 1] : nil)
        let thumbTuckBehind = ch.isThumb && sameAsSign && guardNeighbor != nil
        let guardMargin: Float = thumbTuckBehind ? 0.025 : (Self.minAdjTipGapX + 0.02)
        let maxOutX: Float = guardNeighbor.map { $0.lastTipWorld.x - awayDir * guardMargin } ?? (awayDir * 1e6)
        let penRamp = HandPlanner.smoothstepFloat(pen, 0.004, 0.025)
        let wantX = ch.lastTipWorld.x + awayDir * (pen + 0.08 * penRamp)
        let finalX = awayDir > 0 ? min(wantX, maxOutX) : max(wantX, maxOutX)
        let blocked = abs(wantX - finalX) > 1e-3
        var targetWorld = ch.lastTipWorld
        targetWorld.x = finalX
        targetWorld.y += pen + (blocked ? 0.26 : 0.14) * penRamp
        if thumbTuckBehind, let neighbor = guardNeighbor {
            targetWorld.z = max(
                targetWorld.z + (blocked ? 0.22 : 0.16) * penRamp,
                neighbor.lastTipWorld.z + 0.44 * penRamp
            )
        } else {
            targetWorld.z += (blocked ? 0.18 : 0.12) * penRamp
        }
        let palmQuat = palmQuaternion(for: rig)
        let invPalmQuat = palmQuat.inverse
        let localTarget = worldToAlignedLocal(
            worldPoint: targetWorld,
            palmPos: rig.palmPosition,
            invPalmQuat: invPalmQuat,
            spreadX: rig.currentSpreadX
        )
        ch.currentTipLocal = localTarget
        solveAndCommitFingerIK(rig: rig, chain: ch, targetTipAligned: localTarget)
        cacheChainWorldJoints(rig: rig, chain: ch, palmQuat: palmQuat)
    }

    private struct PalmPlacement {
        var center: SIMD3<Float>
        var spread: Float
        var depth: Float
        var pitch: Float
        var splay: Float = 0
    }

    // 同时检查两手的指节间距和按键位置。试算时只更新关节坐标，不写入模型。
    private func placePalm(_ rig: HandRigState, _ placement: PalmPlacement, commit: Bool) -> Float {
        rig.currentPitch = placement.pitch
        rig.palmPosition = placement.center
        rig.currentSpreadX = placement.spread
        if commit {
            rig.palmNode.simdOrientation = palmQuaternion(for: rig)
            rig.palmNode.simdPosition = placement.center
            rig.palmNode.simdScale = SIMD3(placement.spread, 1, 1)
        }
        let rotation = palmQuaternion(for: rig)
        var error: Float = 0
        for chain in rig.chains {
            var local = chain.currentTipLocal
            if chain.isActive {
                var target = chain.strikePoint
                if let contact = chain.contact {
                    let spec = PianoStageMetrics.keySpec(for: contact.midi)
                    let deep = !chain.isThumb || [0, 4, 5, 11].contains(contact.midi % 12)
                    let back = spec.isBlack ? PianoStageMetrics.keyBackZ + 0.125
                        : (deep ? PianoStageMetrics.keyBackZ + 0.24 : PianoStageMetrics.blackKeyFrontZ + 0.125)
                    let front = spec.isBlack ? PianoStageMetrics.blackKeyFrontZ - 0.075 : PianoStageMetrics.keyFrontZ - 0.05
                    target.z = max(back, min(front, target.z + placement.depth))
                    if !spec.isBlack && target.z < PianoStageMetrics.blackKeyFrontZ + 0.10 {
                        switch contact.midi % 12 {
                        case 0, 5: target.x -= 0.05
                        case 4, 11: target.x += 0.05
                        case 7: target.x -= 0.0097
                        case 9: target.x += 0.0097
                        default: break
                        }
                    }
                }
                local = worldToAlignedLocal(worldPoint: target, palmPos: placement.center,
                                            invPalmQuat: rotation.inverse, spreadX: placement.spread)
            }
            if !chain.isActive && placement.depth != 0 {
                local = relaxedTip(chain, rig: rig, fade: 1)
                if placement.depth > 0 {
                    let tip = alignedLocalToWorld(localPoint: local, palmPos: rig.palmPosition,
                                                  palmQuat: rotation, spreadX: placement.spread)
                    // 下方手指弯曲后会靠近黑键，留出指腹厚度和转腕余量。
                    let y = PianoStageMetrics.whiteKeyTopY + PianoStageMetrics.blackKeyHeight
                        + (Self.fingerTipSkinRadius[chain.finger] ?? 0.094) + 0.065
                    local = worldToAlignedLocal(worldPoint: SIMD3(tip.x + rig.sign * placement.splay, y, PianoStageMetrics.keyFrontZ - 0.19),
                                                palmPos: rig.palmPosition, invPalmQuat: rotation.inverse, spreadX: placement.spread)
                }
            }
            solveAndCommitFingerIK(rig: rig, chain: chain, targetTipAligned: local, commit: commit)
            cacheChainWorldJoints(rig: rig, chain: chain, palmQuat: rotation)
            if chain.isActive {
                let miss = simd_abs(chain.lastTipWorld - chain.strikePoint)
                let black = chain.contact.map { PianoStageMetrics.keySpec(for: $0.midi).isBlack } ?? false
                let edge = black ? PianoStageMetrics.blackKeyFrontZ : PianoStageMetrics.keyFrontZ
                error = max(error, miss.x - 0.06, miss.y - 0.03, chain.lastTipWorld.z - edge + 0.02,
                            PianoStageMetrics.keyBackZ + 0.02 - chain.lastTipWorld.z)
            } else {
                let tip = chain.lastTipWorld
                let height = keySurfaceHeightAt(x: tip.x, z: tip.z, radiusX: 0.08, radiusZ: 0.08)
                error = max(error, height + 0.072 - tip.y)
            }
            if commit { chain.currentTipLocal = local }
        }
        return error
    }

    private func separateHeldChords(left: HandRigState, right: HandRigState) -> Bool {
        // 两手各按一组交错的键时，一只手沿键面深入，另一只手留在琴键前沿。
        guard left.activeContacts.count >= 2, right.activeContacts.count >= 2,
              let highest = left.activeContacts.last, let lowest = right.activeContacts.first,
              highest.midi > lowest.midi else {
            heldClearance = nil
            return false
        }
        let l = Self.computeHoldFingerprint(left.activeContacts)
        let r = Self.computeHoldFingerprint(right.activeContacts)
        let baseL = PalmPlacement(center: left.palmPosition, spread: left.currentSpreadX, depth: 0, pitch: left.currentPitch)
        let baseR = PalmPlacement(center: right.palmPosition, spread: right.currentSpreadX, depth: 0, pitch: right.currentPitch)

        func fits(_ a: PalmPlacement, _ b: PalmPlacement) -> Bool {
            guard placePalm(left, a, commit: false) == 0, placePalm(right, b, commit: false) == 0,
                  handPenetration <= 0.006 else { return false }
            _ = placePalm(left, a, commit: true)
            _ = placePalm(right, b, commit: true)
            heldClearance = (l, r, a, b)
            return true
        }
        if let held = heldClearance, held.left == l, held.right == r, !left.resetPose, !right.resetPose,
           fits(held.leftPalm, held.rightPalm) { return true }
        heldClearance = nil
        let floor = PianoStageMetrics.whiteKeyTopY + Self.palmMinYOffset
        let front = PianoStageMetrics.keyFrontZ
        for upper in [left, right] {
            let lower = upper === left ? right : left
            // 以四分之一白键宽为单位微调横向位置，给交错的拇指和中指留出空隙。
            let pitch = PianoStageMetrics.whiteKeyPitch
            let offset = pitch / 4
            for (dx, splay): (Float, Float) in [(offset, pitch), (0, pitch), (offset, 0)] {
                let down = PalmPlacement(center: SIMD3(lower.targetPalmPosition.x - lower.sign * offset, floor, front + 1.19),
                                         spread: HandPlanner.maxPalmSpreadX, depth: 0.08, pitch: -0.04, splay: splay)
                let up = PalmPlacement(center: SIMD3(upper.targetPalmPosition.x + upper.sign * dx, floor + 0.46, front - 0.26),
                                       spread: HandPlanner.maxPalmSpreadX, depth: -1.16, pitch: 0)
                if upper === left ? fits(up, down) : fits(down, up) { return true }
            }
        }
        _ = placePalm(left, baseL, commit: false)
        _ = placePalm(right, baseR, commit: false)
        return false
    }

    private func liftPalmInPlace(rig: HandRigState, deltaY: Float, deltaZ: Float) {
        let prevPos = rig.palmPosition
        rig.palmPosition.y = max(PianoStageMetrics.whiteKeyTopY + Self.palmMinYOffset, min(PianoStageMetrics.whiteKeyTopY + 1.25, rig.palmPosition.y + deltaY))
        rig.palmPosition.z = max(PianoStageMetrics.keyBackZ + 0.90, min(PianoStageMetrics.keyFrontZ + 1.24, rig.palmPosition.z + deltaZ))
        let dy = rig.palmPosition.y - prevPos.y
        let dz = rig.palmPosition.z - prevPos.z
        rig.palmNode.simdPosition = rig.palmPosition
        let palmQuat = palmQuaternion(for: rig)
        let invPalmQuat = palmQuat.inverse
        for ch in rig.chains {
            if ch.isActive {
                let keptWorld = ch.strikePoint
                ch.currentTipLocal = worldToAlignedLocal(
                    worldPoint: keptWorld,
                    palmPos: rig.palmPosition,
                    invPalmQuat: invPalmQuat,
                    spreadX: rig.currentSpreadX
                )
            } else {
                ch.currentTipLocal.y -= dy * Self.invHandScale
                ch.currentTipLocal.z -= dz * Self.invHandScale
            }
            solveAndCommitFingerIK(rig: rig, chain: ch, targetTipAligned: ch.currentTipLocal)
            cacheChainWorldJoints(rig: rig, chain: ch, palmQuat: palmQuat)
        }
    }

    private func enforceTwoHand3DClearance(left: HandRigState, right: HandRigState, isPlaying: Bool) {
        guard !left.palmNode.isHidden && !right.palmNode.isHidden else { return }
        let isTrueCrossing = left.hasActive
            && right.hasActive
            && left.activeMeanX > right.activeMeanX + Self.crossingTriggerGapX
        if isPlaying && (!left.hasActive || !right.hasActive)
            && left.palmPosition.x - right.palmPosition.x >= 0.78 * (left.currentSpreadX + right.currentSpreadX) { return }
        if !isTrueCrossing && right.palmPosition.x - left.palmPosition.x > 3.1 {
            lastPass4UpperHand = nil
            return
        }

        if left.hasActive && right.hasActive && (heldClearance != nil || handPenetration > 0.006) {
            if separateHeldChords(left: left, right: right) { return }
        } else {
            heldClearance = nil
        }

        let leftPlanted = isPlaying && left.hasActive && left.holdDurationSec > 0.08 && left.holdDurationSec > right.holdDurationSec + 0.06
        let rightPlanted = isPlaying && right.hasActive && right.holdDurationSec > 0.08 && right.holdDurationSec > left.holdDurationSec + 0.06

        for iter in 0..<8 {
            let hit = findWorstTwoHandCollision(left: left, right: right)
            if hit.worstPen <= 0.006 { break }

            if (iter < 4 || hit.worstPen < 0.05) && (hit.kind == 0 || hit.kind == 1 || hit.kind == 2) {
                let lIdle = hit.fL >= 0 && hit.fL < left.chains.count && !left.chains[hit.fL].isActive
                let rIdle = hit.fR >= 0 && hit.fR < right.chains.count && !right.chains[hit.fR].isActive
                if lIdle || rIdle {
                    if leftPlanted && rIdle {
                        tuckIdleFinger3D(rig: right, otherRig: left, idx: hit.fR, pen: hit.worstPen)
                        let afterMoving = findWorstTwoHandCollision(left: left, right: right)
                        if afterMoving.worstPen < hit.worstPen - 0.012 || afterMoving.worstPen <= 0.006 { continue }
                        if lIdle { tuckIdleFinger3D(rig: left, otherRig: right, idx: hit.fL, pen: afterMoving.worstPen) }
                    } else if rightPlanted && lIdle {
                        tuckIdleFinger3D(rig: left, otherRig: right, idx: hit.fL, pen: hit.worstPen)
                        let afterMoving = findWorstTwoHandCollision(left: left, right: right)
                        if afterMoving.worstPen < hit.worstPen - 0.012 || afterMoving.worstPen <= 0.006 { continue }
                        if rIdle { tuckIdleFinger3D(rig: right, otherRig: left, idx: hit.fR, pen: afterMoving.worstPen) }
                    } else {
                        if lIdle { tuckIdleFinger3D(rig: left, otherRig: right, idx: hit.fL, pen: hit.worstPen) }
                        if rIdle { tuckIdleFinger3D(rig: right, otherRig: left, idx: hit.fR, pen: hit.worstPen) }
                    }
                    if findWorstTwoHandCollision(left: left, right: right).worstPen < hit.worstPen - 0.012 { continue }
                }
            }

            let stepRamp = HandPlanner.smoothstepFloat(hit.worstPen, 0.004, 0.03)
            let liftStep = min(0.20, hit.worstPen * 0.90 + 0.06 * stepRamp)
            let zStep = min(0.14, hit.worstPen * 0.55 + 0.04 * stepRamp)

            let upper: HandRigState
            if leftPlanted {
                upper = right
            } else if rightPlanted {
                upper = left
            } else if let prevUpper = lastPass4UpperHand {
                upper = prevUpper == .left ? left : right
            } else {
                upper = left.palmPosition.z < right.palmPosition.z - 0.03 ? left : right
            }
            let lower = upper === left ? right : left
            lastPass4UpperHand = upper.hand
            liftPalmInPlace(rig: upper, deltaY: liftStep, deltaZ: -zStep * 0.65)
            if lower.hasActive && !((leftPlanted && lower === left) || (rightPlanted && lower === right)) {
                liftPalmInPlace(rig: lower, deltaY: -0.04 * stepRamp, deltaZ: zStep * 0.65)
            }
        }
    }
}
