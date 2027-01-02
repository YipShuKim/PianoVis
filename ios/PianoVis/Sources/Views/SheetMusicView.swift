import CoreText
import QuartzCore
import SwiftUI
import UIKit

struct SheetMusicView: View {
    let song: SongDefinition
    let engine: PlaybackEngine
    let settings: VisualizerSettings
    let language: AppLanguage
    let onSeekBeat: (Double) -> Void

    private let cachedLayout: CachedScoreLayout

    init(
        song: SongDefinition,
        engine: PlaybackEngine,
        settings: VisualizerSettings,
        language: AppLanguage,
        onSeekBeat: @escaping (Double) -> Void
    ) {
        self.song = song
        self.engine = engine
        self.settings = settings
        self.language = language
        self.onSeekBeat = onSeekBeat
        self.cachedLayout = CachedScoreLayout.layout(for: song, mode: settings.handMode)
    }

    #if DEBUG
    nonisolated static func auditBuildLayout(for song: SongDefinition) -> Int {
        CachedScoreLayout.layout(for: song).segments.count
    }
    #endif

    var body: some View {
        SheetMusicRepresentable(
            song: song,
            cachedLayout: cachedLayout,
            engine: engine,
            settings: settings,
            language: language,
            onSeekBeat: onSeekBeat
        )
        .background(Color(hex: 0xFAF7F0))
        .environment(\.colorScheme, .light)
        .overlay(alignment: .topLeading) {
            let left = settings.handMode != .right
            let right = settings.handMode != .left
            let shifted = (left && cachedLayout.shifts.leftCount > 0) || (right && cachedLayout.shifts.rightCount > 0)
            HStack(spacing: 4) {
                if settings.noteBadgeMode == .finger && shifted {
                    Circle().strokeBorder(Color(hex: 0x0D9488), lineWidth: 1.4).frame(width: 8, height: 8)
                    Text(language.text("ui.common.handShift"))
                }
                if (left && cachedLayout.crossedHands.contains(.left)) || (right && cachedLayout.crossedHands.contains(.right)) {
                    Circle().fill(Color(hex: 0x9333EA)).frame(width: 6, height: 6)
                    Text(language.text("ui.sheet.crossoverTag"))
                }
            }
            .font(.system(size: 9, weight: .medium))
            .foregroundColor(Color(hex: 0x44403C))
            .padding(.leading, 8)
            .padding(.top, 6)
            .allowsHitTesting(false)
        }
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .strokeBorder(Color(hex: 0xD4AF5A, opacity: 0.34), lineWidth: 1)
        )
    }
}

// MARK: - Cached Score Layout

private struct BeamGroup: Sendable {
    let hand: Hand
    let noteIndices: [Int]
    let hasTriple: Bool
    let firstStartBeat: Double
    let lastStartBeat: Double
    let minDiatonicStep: Int
    let maxDiatonicStep: Int
    let stemUp: Bool
}

/// 谱面分段保留原始音符。滚奏共用谱面横坐标，亮起时间仍由每个音自己的起拍决定。
struct SheetSegment: Sendable {
    let note: NoteEvent
    let beat: Double
    let endBeat: Double
    let step: Int
    let rolled: Bool
    let accidentalSymbol: String?
    var chord: Range<Int> = 0..<0
    var stemUp = false
    var duration = 0.0
    var headOffset: CGFloat = 0
    var accidentalOffset: CGFloat = 0
    var nextTie: Int?
    var nextCross: Int?
    var continuation: Bool { beat > note.startBeat + 1e-6 }

    static func layout(
        sortedNotes: [NoteEvent], bars: [Double], meter: TimeSignature,
        changes: [TimeSignatureChange], key: KeySignature
    ) -> [SheetSegment] {
        func nextBar(_ beat: Double) -> Int {
            CachedScoreLayout.lowerBound(bars, target: beat + 1e-6)
        }

        var anchors: [String: Double] = [:]
        for hand in [Hand.left, .right] {
            let clusters = LeadMelodyExtractor.groupSameHandRolledOnsets(sortedNotes.filter { $0.hand == hand })
            for group in clusters where group.maxStart - group.minStart > 0.025 {
                guard nextBar(group.minStart) == nextBar(group.maxStart),
                      let firstEnd = group.notes.map(\.endBeat).min(),
                      group.notes.allSatisfy({ $0.endBeat - firstEnd <= 0.35 + 1e-6 }) else { continue }
                for note in group.notes { anchors[note.id] = group.minStart }
            }
        }

        var result: [SheetSegment] = []
        result.reserveCapacity(sortedNotes.count)
        for note in sortedNotes {
            let explicit = MusicTheory.explicitSpelling(midi: note.midi, accidental: note.accidental)
            let step = explicit.map { $0.octave * 7 + $0.letterIndex }
                ?? (28 + MusicTheory.midiToStaffStep(note.midi, keySignature: key).diatonicStep)
            var cursor = note.startBeat
            while cursor < note.endBeat - 0.005 {
                let bar = nextBar(cursor)
                let start = bar > 0 ? bars[bar - 1] : 0
                var end = bar < bars.count ? min(bars[bar], note.endBeat) : note.endBeat
                // 八六拍小节开头的两拍半写成附点四分音符与四分音符相连。
                if cursor - start <= 0.02 && (2.35...2.65).contains(end - cursor) {
                    let signature = changes.last(where: { $0.beat <= cursor + 1e-6 })?.timeSignature ?? meter
                    if signature.numerator == 6 && signature.denominator == 8 { end = start + 1.5 }
                }
                let anchor = cursor == note.startBeat ? anchors[note.id] : nil
                result.append(SheetSegment(note: note, beat: anchor ?? cursor, endBeat: end,
                                           step: step, rolled: anchor != nil, accidentalSymbol: explicit?.symbol))
                cursor = end
            }
        }
        result.sort { a, b in
            if a.beat != b.beat { return a.beat < b.beat }
            if a.note.hand != b.note.hand { return a.note.hand == .left }
            return a.step < b.step
        }

        // 二度音程的符头交错排列，琶音线和延音线都按实际符头位置绘制。
        var start = 0
        while start < result.count {
            let first = result[start]
            var end = start + 1
            while end < result.count && result[end].beat == first.beat && result[end].note.hand == first.note.hand {
                end += 1
            }
            let chord = start..<end
            let stemUp = result[chord].reduce(0) { $0 + $1.step } < (first.note.hand == .right ? 34 : 22) * chord.count
            let duration = (result[chord].map(\.endBeat).min() ?? first.endBeat) - first.beat
            var lane = 0
            for i in chord {
                result[i].chord = chord
                result[i].stemUp = stemUp
                result[i].duration = duration
                if i > start, result[i].step - result[i - 1].step == 1, result[i - 1].headOffset == 0 {
                    result[i].headOffset = stemUp ? 0.96 : -0.96
                }
                if !result[i].continuation && result[i].accidentalSymbol != nil {
                    result[i].accidentalOffset = min(0, result[i].headOffset) - 1.2 - CGFloat(lane % 2) * 0.95
                    lane += 1
                }
            }
            start = end
        }

        var continuations: [String: Int] = [:]
        var cross: Int?
        for i in result.indices.reversed() {
            let seg = result[i]
            result[i].nextTie = continuations.removeValue(forKey: seg.note.id)
            if seg.continuation {
                continuations[seg.note.id] = i
            } else if seg.note.isCrossover == true {
                if let cross, result[cross].note.hand != seg.note.hand, result[cross].beat - seg.beat <= 1.6 {
                    result[i].nextCross = cross
                }
                cross = i
            }
        }
        return result
    }

    /// 外声部向和弦外侧弯，内声部优先朝较大的音程间隙弯。
    static func tieDirection(at i: Int, in segments: [SheetSegment]) -> CGFloat {
        let seg = segments[i]
        if seg.chord.count == 1 { return seg.note.hand == .left || seg.step >= 34 || !seg.stemUp ? -1 : 1 }
        if i == seg.chord.lowerBound { return 1 }
        if i + 1 == seg.chord.upperBound { return -1 }
        let above = segments[i + 1].step - seg.step
        let below = seg.step - segments[i - 1].step
        if above != below { return above > below ? -1 : 1 }
        return 2 * (i - seg.chord.lowerBound) >= seg.chord.count ? -1 : 1
    }
}

private final class CachedScoreLayout: @unchecked Sendable {
    private static let layoutCache: NSCache<NSString, CachedScoreLayout> = {
        let cache = NSCache<NSString, CachedScoreLayout>()
        cache.countLimit = 12
        return cache
    }()

    let segments: [SheetSegment]
    let shifts: HandPositionShift.Result
    let crossedHands: Set<Hand>
    let trebleExtension: CGFloat
    let bassExtension: CGFloat
    let fingerLaneExtra: [Hand: CGFloat]
    let noteStartBeats: [Double]
    let noteBeamIndex: [Int]
    let maxNoteDuration: Double

    let beams: [BeamGroup]
    let beamFirstBeats: [Double]
    let maxBeamSpanBeats: Double

    let pedalEvents: [PedalEvent]
    let pedalStartBeats: [Double]
    let maxPedalDuration: Double

    let dynamics: [DynamicEvent]
    let dynamicBeats: [Double]

    let measureBarBeats: [Double]
    let measureBarNumbers: [Int]

    let totalBeats: Double

    init(
        segments: [SheetSegment],
        shifts: HandPositionShift.Result,
        noteStartBeats: [Double],
        noteBeamIndex: [Int],
        maxNoteDuration: Double,
        beams: [BeamGroup],
        beamFirstBeats: [Double],
        maxBeamSpanBeats: Double,
        pedalEvents: [PedalEvent],
        pedalStartBeats: [Double],
        maxPedalDuration: Double,
        dynamics: [DynamicEvent],
        dynamicBeats: [Double],
        measureBarBeats: [Double],
        measureBarNumbers: [Int],
        totalBeats: Double
    ) {
        self.segments = segments
        // 按全曲最高和最低音预留加线和圆圈指法的位置，翻页时谱表保持不动。
        let high = segments.lazy.filter { $0.note.hand == .right }.map(\.step).max() ?? 38
        let low = segments.lazy.filter { $0.note.hand == .left }.map(\.step).min() ?? 18
        trebleExtension = CGFloat(max(0, high - 38)) / 2
        bassExtension = CGFloat(max(0, 18 - low)) / 2
        // 同一和弦只计一次。加线已经留出的高度可供位置较低的指法使用。
        var extra: [Hand: CGFloat] = [:]
        for i in segments.indices where segments[i].chord.lowerBound == i && segments[i].chord.count > 1 {
            let chord = segments[segments[i].chord]
            let attacks = chord.filter { !$0.continuation && $0.note.finger > 0 }
            let count = Set(attacks.map(\.note.finger)).count
            guard count > 1, let highest = chord.last else { continue }
            let hand = segments[i].note.hand
            let steps = hand == .right ? high - max(38, highest.step) : min(18, segments[i].step) - low
            let cross: CGFloat = attacks.contains { $0.note.isCrossover == true } ? 15 : 0
            let height = CGFloat(count - 1) * 8 + cross - CGFloat(max(0, steps)) * 1.5
            extra[hand] = max(extra[hand] ?? 0, height)
        }
        fingerLaneExtra = extra
        self.shifts = shifts
        self.crossedHands = Set(segments.lazy.filter { $0.note.isCrossover == true }.map { $0.note.hand })
        self.noteStartBeats = noteStartBeats
        self.noteBeamIndex = noteBeamIndex
        self.maxNoteDuration = maxNoteDuration
        self.beams = beams
        self.beamFirstBeats = beamFirstBeats
        self.maxBeamSpanBeats = maxBeamSpanBeats
        self.pedalEvents = pedalEvents
        self.pedalStartBeats = pedalStartBeats
        self.maxPedalDuration = maxPedalDuration
        self.dynamics = dynamics
        self.dynamicBeats = dynamicBeats
        self.measureBarBeats = measureBarBeats
        self.measureBarNumbers = measureBarNumbers
        self.totalBeats = totalBeats
    }

    static func layout(for song: SongDefinition, mode: HandPracticeMode = .both) -> CachedScoreLayout {
        let key = "\(song.id)|\(mode.rawValue)" as NSString
        if let existing = layoutCache.object(forKey: key) {
            return existing
        }
        let built = buildLayout(for: song, mode: mode)
        layoutCache.setObject(built, forKey: key)
        return built
    }

    static func lowerBound(_ values: [Double], target: Double) -> Int {
        var low = 0
        var high = values.count
        while low < high {
            let mid = (low + high) >> 1
            if values[mid] < target {
                low = mid + 1
            } else {
                high = mid
            }
        }
        return low
    }

    private static func buildLayout(for song: SongDefinition, mode: HandPracticeMode) -> CachedScoreLayout {
        let notes = HandPlanner.plannedHands(for: song, mode: mode).displayNotes.sorted { lhs, rhs in
            if lhs.startBeat != rhs.startBeat {
                return lhs.startBeat < rhs.startBeat
            }
            return lhs.midi < rhs.midi
        }
        let pickup = song.score.pickupBeats ?? song.meta.pickupBeats ?? 0
        let beatsPerBar = max(1.0, MusicTheory.beatsPerMeasure(song.meta.timeSignature))
        let totalBeats = max(1.0, song.score.totalBeats)

        var measureBarBeats: [Double] = []
        var measureBarNumbers: [Int] = []
        let maxBarCount = max(0, Int(ceil((totalBeats - pickup) / beatsPerBar)) + 2)
        measureBarBeats.reserveCapacity(maxBarCount)
        measureBarNumbers.reserveCapacity(maxBarCount)
        let changes = (song.timeSignatureChanges ?? []).sorted { $0.beat < $1.beat }
        var change = 0
        var beat = pickup
        var barLength = beatsPerBar
        while beat < totalBeats - 1e-6 {
            while change < changes.count && changes[change].beat <= beat + 1e-6 {
                barLength = max(0.25, MusicTheory.beatsPerMeasure(changes[change].timeSignature))
                change += 1
            }
            measureBarBeats.append(beat)
            measureBarNumbers.append(measureBarBeats.count)
            let nextChange = change < changes.count ? changes[change].beat : totalBeats
            beat = min(beat + barLength, nextChange)
        }

        let segments = SheetSegment.layout(sortedNotes: notes, bars: measureBarBeats, meter: song.meta.timeSignature,
                                           changes: changes, key: song.meta.keySignature)
        let noteStartBeats = segments.map(\.beat)
        var maxNoteDuration = 0.0
        var buckets: [String: [Int]] = [:]
        for (idx, seg) in segments.enumerated() {
            maxNoteDuration = max(maxNoteDuration, seg.endBeat - seg.beat)
            if seg.duration <= 0.6 && idx == seg.chord.lowerBound {
                let beatBucket = Int(floor(seg.beat * 1.0001))
                let key = "\(seg.note.hand.rawValue)-\(beatBucket)"
                buckets[key, default: []].append(idx)
            }
        }

        var beams: [BeamGroup] = []
        for (_, indices) in buckets {
            guard indices.count >= 2 else { continue }
            var onsetRepresentatives: [Int] = []
            var lastBeat = -999.0
            for idx in indices {
                let b = noteStartBeats[idx]
                if b - lastBeat > 0.06 {
                    onsetRepresentatives.append(idx)
                    lastBeat = b
                }
            }
            guard onsetRepresentatives.count >= 2 else { continue }
            let hand = segments[onsetRepresentatives[0]].note.hand
            var stepSum = 0
            var minStep = Int.max
            var maxStep = Int.min
            for i in onsetRepresentatives {
                let chord = segments[i].chord
                let low = segments[i].step
                let high = segments[chord.upperBound - 1].step
                stepSum += (high + low) / 2
                minStep = min(minStep, low)
                maxStep = max(maxStep, high)
            }
            let avgStep = Double(stepSum) / Double(onsetRepresentatives.count)
            let centerStep: Double = hand == .right ? 34.0 : 22.0
            let stemUp = avgStep < centerStep
            let firstStartBeat = noteStartBeats[onsetRepresentatives[0]]
            let lastStartBeat = noteStartBeats[onsetRepresentatives[onsetRepresentatives.count - 1]]
            beams.append(
                BeamGroup(
                    hand: hand,
                    noteIndices: onsetRepresentatives,
                    hasTriple: onsetRepresentatives.contains { segments[$0].duration <= 0.15 },
                    firstStartBeat: firstStartBeat,
                    lastStartBeat: lastStartBeat,
                    minDiatonicStep: minStep,
                    maxDiatonicStep: maxStep,
                    stemUp: stemUp
                )
            )
        }

        beams.sort { lhs, rhs in
            if lhs.firstStartBeat != rhs.firstStartBeat {
                return lhs.firstStartBeat < rhs.firstStartBeat
            }
            if lhs.hand != rhs.hand {
                return lhs.hand.rawValue < rhs.hand.rawValue
            }
            return lhs.lastStartBeat < rhs.lastStartBeat
        }

        var noteBeamIndex = Array(repeating: -1, count: segments.count)
        var beamFirstBeats: [Double] = []
        beamFirstBeats.reserveCapacity(beams.count)
        var maxBeamSpanBeats = 0.0
        for (beamIdx, beam) in beams.enumerated() {
            beamFirstBeats.append(beam.firstStartBeat)
            let span = max(0.0, beam.lastStartBeat - beam.firstStartBeat)
            if span > maxBeamSpanBeats {
                maxBeamSpanBeats = span
            }
            for noteIdx in beam.noteIndices {
                noteBeamIndex[noteIdx] = beamIdx
            }
        }

        let pedalEvents = song.score.pedalEvents.sorted { $0.startBeat < $1.startBeat }
        var pedalStartBeats: [Double] = []
        pedalStartBeats.reserveCapacity(pedalEvents.count)
        var maxPedalDuration = 0.0
        for pedal in pedalEvents {
            pedalStartBeats.append(pedal.startBeat)
            let span = max(0.0, pedal.endBeat - pedal.startBeat)
            if span > maxPedalDuration {
                maxPedalDuration = span
            }
        }

        let initialMeter = changes.last {
            abs($0.beat) <= 1e-6 && A4EngravingHelpers.validMeter($0.timeSignature)
        }?.timeSignature ?? song.meta.timeSignature
        let beatsPerMeasure = A4EngravingHelpers.validMeter(initialMeter) ? MusicTheory.beatsPerMeasure(initialMeter) : 4
        let dynamics = A4EngravingHelpers.simplifyDisplayDynamics(song.score.dynamics, beatsPerMeasure: beatsPerMeasure)
        let dynamicBeats = dynamics.map(\.beat)

        return CachedScoreLayout(
            segments: segments,
            shifts: HandPositionShift.detect(notes, handMode: mode),
            noteStartBeats: noteStartBeats,
            noteBeamIndex: noteBeamIndex,
            maxNoteDuration: maxNoteDuration,
            beams: beams,
            beamFirstBeats: beamFirstBeats,
            maxBeamSpanBeats: maxBeamSpanBeats,
            pedalEvents: pedalEvents,
            pedalStartBeats: pedalStartBeats,
            maxPedalDuration: maxPedalDuration,
            dynamics: dynamics,
            dynamicBeats: dynamicBeats,
            measureBarBeats: measureBarBeats,
            measureBarNumbers: measureBarNumbers,
            totalBeats: totalBeats
        )
    }
}

// MARK: - Palette & Metrics

private enum SheetPalette {
    static let colorSpace = CGColorSpaceCreateDeviceRGB()

    static func cgColor(_ hex: UInt32, alpha: CGFloat = 1.0) -> CGColor {
        let r = CGFloat((hex >> 16) & 0xFF) / 255.0
        let g = CGFloat((hex >> 8) & 0xFF) / 255.0
        let b = CGFloat(hex & 0xFF) / 255.0
        return CGColor(colorSpace: colorSpace, components: [r, g, b, alpha])
            ?? CGColor(red: r, green: g, blue: b, alpha: alpha)
    }

    static func uiColor(_ hex: UInt32, alpha: CGFloat = 1.0) -> UIColor {
        let r = CGFloat((hex >> 16) & 0xFF) / 255.0
        let g = CGFloat((hex >> 8) & 0xFF) / 255.0
        let b = CGFloat(hex & 0xFF) / 255.0
        return UIColor(red: r, green: g, blue: b, alpha: alpha)
    }

    static let parchmentTop = cgColor(0xFAF7F0)
    static let parchmentBottom = cgColor(0xF4EDE0)
    static let parchmentWhiteGlow = cgColor(0xFFFFFF, alpha: 0.58)
    static let clearColor = cgColor(0xFFFFFF, alpha: 0.0)
    static let hollowFill = cgColor(0xFAF7F0, alpha: 0.95)

    static let headerMid = cgColor(0xF5EFE2, alpha: 0.98)
    static let headerClear = cgColor(0xF5EFE2, alpha: 0.0)

    static let staffInk = cgColor(0x2B2C34, alpha: 0.72)
    static let staffInkFull = cgColor(0x2B2C34, alpha: 0.72 * 0.92)
    static let staffInkDim = cgColor(0x2B2C34, alpha: 0.72 * 0.16)
    static let barInk = cgColor(0x1C1D22, alpha: 0.34)
    static let barNumberInk = cgColor(0x655E53)
    static let endBarThin = cgColor(0x1C1D22, alpha: 0.65)
    static let endBarThick = cgColor(0x1C1D22, alpha: 0.85)
    static let leftBarInk = cgColor(0x1C1D22, alpha: 0.78)
    static let braceInk = cgColor(0x1C1D22, alpha: 0.85)
    static let clefInk = cgColor(0x1C1D22, alpha: 0.90)
    static let keySigInk = cgColor(0x1C1D22, alpha: 0.84)
    static let timeSigInk = cgColor(0x1C1D22, alpha: 0.88)

    static let playheadHaloEdge = cgColor(0xD4AF5A, alpha: 0.0)
    static let playheadHaloMid = cgColor(0xF5C85B, alpha: 0.25)
    static let playheadLine = cgColor(0xC9982E, alpha: 0.92)
    static let playheadDot = cgColor(0xD97706, alpha: 0.96)
    static let playheadDotGlow = cgColor(0xF59E0B, alpha: 0.34)

    static let pedalInk = cgColor(0x655E53)
    static let pedalActiveInk = cgColor(0x795009)
    static let dynamicInk = cgColor(0x2B2C34, alpha: 0.80)

    // Classic engraved charcoal-black ink for static tiles (matching Web SheetMusicView)
    static let noteInk = cgColor(0x1C1D22, alpha: 0.92)
    static let noteInkDim = cgColor(0x1C1D22, alpha: 0.16)
    static let beamInk = cgColor(0x1C1D22, alpha: 0.88)

    // Active sounding note glow (amber-gold RH / sky-blue LH)
    static let rhActive = cgColor(0xF59E0B, alpha: 1.0)
    static let rhGlowInner = cgColor(0xF59E0B, alpha: 0.52)
    static let rhGlowOuter = cgColor(0xF59E0B, alpha: 0.0)

    static let lhActive = cgColor(0x0EA5E9, alpha: 1.0)
    static let lhGlowInner = cgColor(0x38BDF8, alpha: 0.54)
    static let lhGlowOuter = cgColor(0x38BDF8, alpha: 0.0)

    static let maskClear = cgColor(0x000000, alpha: 0.0)
    static let maskPast = cgColor(0x000000, alpha: 0.46)
    static let maskPastEdge = cgColor(0x000000, alpha: 0.48)
    static let maskFull = cgColor(0x000000, alpha: 1.0)
    static let parchmentFadeSolid = cgColor(0xF7F2E8, alpha: 0.96)
    static let parchmentFadePast = cgColor(0xF7F2E8, alpha: 0.54)
    static let parchmentFadePastEdge = cgColor(0xF7F2E8, alpha: 0.52)
    static let parchmentFadeClear = cgColor(0xF7F2E8, alpha: 0.0)

    static let topVignette = cgColor(0x000000, alpha: 0.06)
    static let bottomVignette = cgColor(0x000000, alpha: 0.07)
    static let blackClear = cgColor(0x000000, alpha: 0.0)
}

// In fast passages keep the staff still and leave room to read ahead.
// Cache the turns with the tiles so seeking, rewinding and playback agree.
struct SheetPages {
    static func enabled(bpm: Double, tempoScale: Double) -> Bool {
        bpm * tempoScale >= 150
    }

    private var starts = [0.0]

    init(bars: [Double], total: Double, visibleBeats: Double) {
        let span = max(0.5, visibleBeats * 0.76)
        var start = 0.0
        var bar = 0.0
        for end in bars + [total] where end > bar {
            if total - start <= visibleBeats * 0.84 { break }
            let parts = max(1, Int(ceil((end - bar) / span - 1e-6)))
            let step = (end - bar) / Double(parts)
            for part in 0..<parts {
                if bar + Double(part + 1) * step > start + span + 1e-6 {
                    start = bar + Double(part) * step
                    starts.append(start)
                }
            }
            bar = end
        }
    }

    func start(at beat: Double) -> Double {
        let upper = CachedScoreLayout.lowerBound(starts, target: beat.nextUp)
        return starts[max(0, upper - 1)]
    }
}

private struct StaffMetrics: Equatable, Sendable {
    static let headerWidth: CGFloat = 96
    static let playheadFraction: CGFloat = 0.26
    static let beatsPerTile: Double = 8.0

    let size: CGSize
    let isTight: Bool
    let beatScale: CGFloat
    let tileWidthPt: CGFloat
    let playheadX: CGFloat
    let lineSpacing: CGFloat
    let staffHeight: CGFloat
    let gapBetweenStaves: CGFloat
    let totalHeight: CGFloat
    let trebleTop: CGFloat
    let trebleBottom: CGFloat
    let bassTop: CGFloat
    let bassBottom: CGFloat
    let barNumY: CGFloat
    let barNumBottomLimit: CGFloat
    let pedY: CGFloat
    let dynY: CGFloat
    let noteRx: CGFloat
    let pedalLabelWidth: CGFloat = 28
    var pedalMinLabelWidth: CGFloat { pedalLabelWidth + 8 }
    let stemHeight: CGFloat

    init(size: CGSize, paged: Bool, layout: CachedScoreLayout, badgeMode: NoteBadgeMode) {
        self.size = size
        let isTight = size.height < 210
        let normalScale: CGFloat = size.height < 190 ? 74 : 82
        // On phones fit four beats when noteheads still have room.
        let compactScale = floor((size.width - Self.headerWidth) * 0.76 / 4)
        let beatScale = paged ? min(normalScale, max(50, compactScale)) : normalScale
        let upper = layout.trebleExtension
        let lower = layout.bassExtension
        var topLanePad: CGFloat = isTight ? 24 : 28
        var bottomPad: CGFloat = 17
        let pedalSpace: CGFloat = layout.pedalEvents.isEmpty ? 0 : 13
        if badgeMode == .finger {
            let top = layout.fingerLaneExtra[.right] ?? 0
            let bottom = layout.fingerLaneExtra[.left] ?? 0
            let room = size.height - topLanePad - bottomPad - pedalSpace
            let budget = max(0, min(room * 0.5, room - 3 * (11.8 + upper + lower)))
            let fraction = min(1, budget / max(1, top + bottom))
            topLanePad += top * fraction
            bottomPad += bottom * fraction
        }
        let available = max(40, size.height - topLanePad - bottomPad - pedalSpace)
        let normalSpacing = min(max(size.height * (isTight ? 0.035 : 0.037), 6.6), 12.2)
        let lineSpacing = min(normalSpacing, max(3.0, available / (11.8 + upper + lower)))
        let staffHeight = lineSpacing * 4
        let gapLimit = available - lineSpacing * (8 + upper + lower)
        let gapBetweenStaves = max(lineSpacing * 3.8, min(size.height * (isTight ? 0.135 : 0.145), gapLimit, lineSpacing * 6))
        let totalHeight = staffHeight * 2 + gapBetweenStaves
        let trebleTop = max(topLanePad + upper * lineSpacing, min((size.height - totalHeight) * 0.48,
                                size.height - totalHeight - lower * lineSpacing - bottomPad - pedalSpace))
        let trebleBottom = trebleTop + staffHeight
        let bassTop = trebleBottom + gapBetweenStaves
        let bassBottom = bassTop + staffHeight
        let fingeringLaneH: CGFloat = max(isTight ? 16.0 : 19.0, lineSpacing * 2.35)
        let compactFingers = isTight && badgeMode == .finger && (layout.fingerLaneExtra[.right] ?? 0) > 0
        let barNumY = compactFingers ? 7.5 : max(isTight ? 7.5 : 9.0, min(trebleTop - upper * lineSpacing - fingeringLaneH, isTight ? 10.5 : 13.0))

        self.isTight = isTight
        self.beatScale = beatScale
        self.tileWidthPt = CGFloat(Self.beatsPerTile) * beatScale
        self.playheadX = max(Self.headerWidth + 28, size.width * Self.playheadFraction)
        self.lineSpacing = lineSpacing
        self.staffHeight = staffHeight
        self.gapBetweenStaves = gapBetweenStaves
        self.totalHeight = totalHeight
        self.trebleTop = trebleTop
        self.trebleBottom = trebleBottom
        self.bassTop = bassTop
        self.bassBottom = bassBottom
        self.barNumY = barNumY
        self.barNumBottomLimit = barNumY + (isTight ? 6.5 : 8.0)
        self.pedY = size.height - 7
        self.dynY = (trebleBottom + bassTop) * 0.5
        self.noteRx = lineSpacing * 0.60
        self.stemHeight = lineSpacing * 2.95
    }

    func yForDiatonic(_ step: Int, hand: Hand) -> CGFloat {
        if hand == .right {
            return trebleBottom - CGFloat(step - 30) * (lineSpacing * 0.5)
        } else {
            return bassBottom - CGFloat(step - 18) * (lineSpacing * 0.5)
        }
    }
}

private struct TileRenderConfig: Sendable {
    let songId: String
    let keySignature: KeySignature
    let layout: CachedScoreLayout
    let metrics: StaffMetrics
    let renderScale: CGFloat
    let handMode: HandPracticeMode
    let language: AppLanguage
    let badgeMode: NoteBadgeMode
    let solfegeSystem: SolfegeSystem
    let showPedal: Bool
    let showDynamics: Bool
    let cacheKeyPrefix: String

    func tileCacheKey(for tileIndex: Int) -> NSString {
        "\(cacheKeyPrefix)|t\(tileIndex)" as NSString
    }
}

private struct ActiveNoteSprites {
    let rhSolid: CGImage
    let rhWhole: CGImage
    let rhHollow: CGImage
    let lhSolid: CGImage
    let lhWhole: CGImage
    let lhHollow: CGImage
    let sideLength: CGFloat
}

private final class ActiveNoteLayer: CALayer {
    var spriteKind: UInt8 = 0
}

private final class TilePrefetchGate: @unchecked Sendable {
    private let lock = NSLock()
    private var activePrefix: String?
    private var activeRange: ClosedRange<Int> = 0...0

    func update(prefix: String, range: ClosedRange<Int>) {
        lock.lock()
        activePrefix = prefix
        activeRange = range
        lock.unlock()
    }

    func invalidate() {
        lock.lock()
        activePrefix = nil
        lock.unlock()
    }

    func shouldRender(prefix: String, tileIndex: Int) -> Bool {
        lock.lock()
        let allowed = (prefix == activePrefix) && activeRange.contains(tileIndex)
        lock.unlock()
        return allowed
    }
}

// MARK: - CoreGraphics + CoreText Tile & Static Layer Renderer

private enum SheetTileRenderer {
    private static let sharpOrderTreble = [38, 35, 39, 36, 33, 37, 34]
    private static let sharpOrderBass = [24, 21, 25, 22, 19, 23, 20]
    private static let flatOrderTreble = [34, 37, 33, 36, 32, 35, 31]
    private static let flatOrderBass = [20, 23, 19, 22, 18, 21, 17]

    private static func makeFormat(scale: CGFloat, opaque: Bool) -> UIGraphicsImageRendererFormat {
        let format = UIGraphicsImageRendererFormat()
        format.scale = scale
        format.opaque = opaque
        format.preferredRange = .standard
        return format
    }

    static func drawText(
        _ string: String,
        font: UIFont,
        color: CGColor,
        at point: CGPoint,
        leftBaseline: Bool = false,
        centerOnCapHeight: Bool = false,
        in cg: CGContext
    ) {
        let attributes: [NSAttributedString.Key: Any] = [
            NSAttributedString.Key(kCTFontAttributeName as String): font as CTFont,
            NSAttributedString.Key(kCTForegroundColorAttributeName as String): color,
        ]
        let attrString = NSAttributedString(string: string, attributes: attributes)
        let line = CTLineCreateWithAttributedString(attrString)

        cg.saveGState()
        if leftBaseline {
            cg.translateBy(x: point.x, y: point.y)
        } else {
            var ascent: CGFloat = 0
            var descent: CGFloat = 0
            let width = CGFloat(CTLineGetTypographicBounds(line, &ascent, &descent, nil))
            let baselineOffset = centerOnCapHeight ? font.capHeight * 0.5 : (ascent - descent) * 0.5
            cg.translateBy(x: point.x - width * 0.5, y: point.y + baselineOffset)
        }
        cg.scaleBy(x: 1, y: -1)
        cg.textMatrix = .identity
        cg.textPosition = .zero
        CTLineDraw(line, cg)
        cg.restoreGState()
    }

    // MARK: Static Background / Staff / Playhead / Header / Active Sprites

    private static func drawAnnotations(
        _ chord: ArraySlice<SheetSegment>, at center: CGFloat, outerY: CGFloat, bottomLimit: CGFloat,
        labelEnd: inout [Hand: CGFloat],
        font: UIFont, config: TileRenderConfig, in cg: CGContext
    ) {
        let attacks = chord.filter { !$0.continuation }
        guard let first = attacks.first else { return }
        let cross = attacks.contains { $0.note.isCrossover == true }
        let shift = config.badgeMode == .finger && attacks.contains { config.layout.shifts.shiftedNoteIds.contains($0.note.id) }
        var labels: [String] = []
        if config.badgeMode != .none {
            if config.badgeMode == .finger {
                for seg in attacks.sorted(by: { $0.note.midi > $1.note.midi }) {
                    let label = MusicTheory.formatNoteBadge(note: seg.note, mode: .finger,
                                                            keySignature: config.keySignature, solfegeSystem: config.solfegeSystem)
                    if !label.isEmpty && !labels.contains(label) { labels.append(label) }
                }
            } else if attacks.count >= 3,
               let symbol = ChordSymbolDetector.detectChordSymbol(midis: attacks.map { $0.note.midi }, keySignature: config.keySignature) {
                labels.append(ChordSymbolDetector.formatDisplay(symbol))
            } else {
                for seg in attacks {
                    let label = MusicTheory.formatNoteBadge(note: seg.note, mode: config.badgeMode,
                                                            keySignature: config.keySignature, solfegeSystem: config.solfegeSystem)
                    if !label.isEmpty && !labels.contains(label) { labels.append(label) }
                }
            }
        }
        let isVerticalFinger = config.badgeMode == .finger
        let badgeLines = isVerticalFinger || labels.isEmpty ? labels : [labels.joined(separator: "·")]
        let lineGap: CGFloat = isVerticalFinger ? font.pointSize * 0.98 : 0
        let stackSpan = CGFloat(max(0, badgeLines.count - 1)) * lineGap
        let sign: CGFloat = first.note.hand == .right ? -1 : 1
        let radius = font.pointSize * (shift ? 0.72 : 0.76)
        let capHalf = font.pointSize * 0.67
        let ringHalf = shift && badgeLines.count > 1 ? capHalf : radius
        let half: CGFloat
        if isVerticalFinger {
            half = shift ? ringHalf : font.pointSize * 0.36
        } else {
            let line = CTLineCreateWithAttributedString(NSAttributedString(string: badgeLines.first ?? "", attributes: [
                NSAttributedString.Key(kCTFontAttributeName as String): font as CTFont,
            ]))
            half = CGFloat(CTLineGetTypographicBounds(line, nil, nil, nil)) * 0.5
        }
        // 相邻但不能合写为滚奏的音符分别标注，避免两个指法叠在一起。
        let hand = first.note.hand
        let extent = cross ? max(12, half) : half
        let x = max(center, min(center + extent + 4, (labelEnd[hand] ?? -.infinity) + extent + 1.5))
        labelEnd[hand] = x + extent
        let stackHalf = stackSpan * 0.5 + ringHalf
        // Leave 3 pt between outlines before subtracting the two half-strokes.
        let crossOffset: CGFloat = badgeLines.isEmpty ? 0 : stackHalf + 3 + 6
        let outerExtent = cross ? crossOffset + 6 : stackHalf
        let rawY = outerY + sign * (stackHalf + (shift ? 6 : 4))
        // 窄谱面上整组缩放，避免把竖排指法推回符头或符干上。
        let edge = hand == .right ? config.metrics.barNumBottomLimit + 1 : bottomLimit - 1
        let room = (edge - outerY) * sign
        let required = abs(rawY - outerY) + outerExtent
        // 跨手标记与指法之间至少保留 1 点空白，不随整组缩小。
        let fixedGap: CGFloat = cross && room > 1 ? 1 : 0
        let fit = (badgeLines.count > 1 || shift) && room > 0 ? min(1, (room - fixedGap) / (required - fixedGap)) : 1
        if fit < 1 {
            cg.saveGState()
            cg.translateBy(x: x, y: outerY)
            cg.scaleBy(x: fit, y: fit)
            cg.translateBy(x: -x, y: -outerY)
        }
        defer { if fit < 1 { cg.restoreGState() } }
        let y = shift || fit < 1 ? rawY : (hand == .right ? max(rawY, edge + outerExtent) : min(rawY, edge - outerExtent))
        if !badgeLines.isEmpty {
            if shift {
                let rect = CGRect(x: x - half, y: y - stackHalf, width: 2 * half, height: 2 * stackHalf)
                cg.addPath(CGPath(roundedRect: rect, cornerWidth: half, cornerHeight: half, transform: nil))
                cg.setFillColor(SheetPalette.cgColor(0xF0FDFA))
                cg.setStrokeColor(SheetPalette.cgColor(0x0D9488))
                cg.setLineWidth(1.15)
                BitmapPathRenderer.draw { cg.drawPath(using: .fillStroke) }
            }
            let color = shift ? SheetPalette.cgColor(0x115E59) : SheetPalette.noteInk
            let topY = y - stackSpan * 0.5
            for (li, text) in badgeLines.enumerated() {
                drawText(text, font: font, color: color, at: CGPoint(x: x, y: topY + CGFloat(li) * lineGap), centerOnCapHeight: shift, in: cg)
            }
        }
        if cross {
            let cy = y + sign * (crossOffset + fixedGap * (1 / fit - 1))
            let rect = CGRect(x: x - 12, y: cy - 6, width: 24, height: 12)
            cg.addPath(CGPath(roundedRect: rect, cornerWidth: 6, cornerHeight: 6, transform: nil))
            cg.setFillColor(SheetPalette.cgColor(0xF5F3FF))
            cg.setStrokeColor(SheetPalette.cgColor(0x9333EA, alpha: 0.58))
            cg.setLineWidth(0.95)
            BitmapPathRenderer.draw { cg.drawPath(using: .fillStroke) }
            drawText(config.language.text("ui.sheet.crossoverTag"), font: UIFont.systemFont(ofSize: 7.5, weight: .bold),
                     color: SheetPalette.cgColor(0x7E22CE), at: CGPoint(x: x, y: cy), in: cg)
        }
    }

    static func renderBackground(size: CGSize, scale: CGFloat) -> CGImage? {
        guard size.width > 1, size.height > 1 else { return nil }
        let renderer = UIGraphicsImageRenderer(size: size, format: makeFormat(scale: scale, opaque: true))
        let image = renderer.image { ctx in
            let cg = ctx.cgContext
            let rect = CGRect(origin: .zero, size: size)
            if let linear = CGGradient(
                colorsSpace: SheetPalette.colorSpace,
                colors: [SheetPalette.parchmentTop, SheetPalette.parchmentBottom] as CFArray,
                locations: [0.0, 1.0]
            ) {
                cg.drawLinearGradient(
                    linear,
                    start: CGPoint(x: 0, y: 0),
                    end: CGPoint(x: 0, y: size.height),
                    options: []
                )
            } else {
                cg.setFillColor(SheetPalette.parchmentTop)
                cg.fill(rect)
            }

            if let radial = CGGradient(
                colorsSpace: SheetPalette.colorSpace,
                colors: [SheetPalette.parchmentWhiteGlow, SheetPalette.clearColor] as CFArray,
                locations: [0.0, 1.0]
            ) {
                let center = CGPoint(x: size.width * 0.5, y: size.height * 0.5)
                let endRadius = max(size.width, size.height) * 0.56
                cg.drawRadialGradient(
                    radial,
                    startCenter: center,
                    startRadius: 12,
                    endCenter: center,
                    endRadius: endRadius,
                    options: [.drawsBeforeStartLocation]
                )
            }
        }
        return image.cgImage
    }

    static func renderStaffLines(metrics: StaffMetrics, scale: CGFloat) -> CGImage? {
        guard metrics.size.width > 1, metrics.size.height > 1 else { return nil }
        let renderer = UIGraphicsImageRenderer(size: metrics.size, format: makeFormat(scale: scale, opaque: false))
        let image = renderer.image { ctx in
            let cg = ctx.cgContext
            cg.setStrokeColor(SheetPalette.staffInk)
            cg.setLineWidth(0.95)
            let endX = metrics.size.width - 10
            for i in 0..<5 {
                let ty = metrics.trebleTop + CGFloat(i) * metrics.lineSpacing
                cg.move(to: CGPoint(x: 15, y: ty))
                cg.addLine(to: CGPoint(x: endX, y: ty))
                let by = metrics.bassTop + CGFloat(i) * metrics.lineSpacing
                cg.move(to: CGPoint(x: 15, y: by))
                cg.addLine(to: CGPoint(x: endX, y: by))
            }
            cg.strokePath()
        }
        return image.cgImage
    }

    static func renderPlayhead(metrics: StaffMetrics, scale: CGFloat) -> CGImage? {
        guard metrics.size.height > 1 else { return nil }
        let stripWidth: CGFloat = 40
        let stripSize = CGSize(width: stripWidth, height: metrics.size.height)
        let centerX: CGFloat = stripWidth * 0.5
        let haloTop = max(2, min(metrics.barNumY - 5, metrics.trebleTop - metrics.lineSpacing * 3.0))
        let haloBottom = min(metrics.size.height - 2, metrics.bassBottom + metrics.lineSpacing * 2.4)
        let haloRect = CGRect(x: centerX - 18, y: haloTop, width: 36, height: max(10, haloBottom - haloTop))

        let renderer = UIGraphicsImageRenderer(size: stripSize, format: makeFormat(scale: scale, opaque: false))
        let image = renderer.image { ctx in
            let cg = ctx.cgContext
            if let gradient = CGGradient(
                colorsSpace: SheetPalette.colorSpace,
                colors: [SheetPalette.playheadHaloEdge, SheetPalette.playheadHaloMid, SheetPalette.playheadHaloEdge] as CFArray,
                locations: [0.0, 0.5, 1.0]
            ) {
                cg.saveGState()
                cg.clip(to: haloRect)
                cg.drawLinearGradient(
                    gradient,
                    start: CGPoint(x: haloRect.minX, y: haloRect.midY),
                    end: CGPoint(x: haloRect.maxX, y: haloRect.midY),
                    options: []
                )
                cg.restoreGState()
            }

            // Place the amber cursor bead cleanly above the fingering lane.
            let dotCenter = CGPoint(x: centerX, y: max(3.2, min(metrics.barNumY - 5.0, metrics.trebleTop - metrics.lineSpacing * 3.0)))
            cg.setStrokeColor(SheetPalette.playheadLine)
            cg.setLineWidth(2.0)
            cg.move(to: dotCenter)
            cg.addLine(to: CGPoint(x: centerX, y: haloBottom - 2))
            cg.strokePath()

            let dotGlowR: CGFloat = 5.0
            if let dotGradient = CGGradient(
                colorsSpace: SheetPalette.colorSpace,
                colors: [SheetPalette.playheadDotGlow, SheetPalette.playheadHaloEdge] as CFArray,
                locations: [0.0, 1.0]
            ) {
                cg.drawRadialGradient(
                    dotGradient,
                    startCenter: dotCenter,
                    startRadius: 0,
                    endCenter: dotCenter,
                    endRadius: dotGlowR,
                    options: []
                )
            }
            let dotR: CGFloat = 2.4
            cg.setFillColor(SheetPalette.playheadDot)
            cg.fillEllipse(in: CGRect(x: dotCenter.x - dotR, y: dotCenter.y - dotR, width: dotR * 2, height: dotR * 2))
        }
        return image.cgImage
    }

    private static let pedalFont = CTFontCreateWithName("Georgia-BoldItalic" as CFString, 11, nil) as UIFont

    private static func drawPedalLabel(x: CGFloat, y: CGFloat, color: CGColor, in cg: CGContext) {
        drawText("Ped.", font: pedalFont, color: color,
                 at: CGPoint(x: x + 1, y: y + 1.5), leftBaseline: true, in: cg)
    }

    static func renderActivePedalSprite(metrics: StaffMetrics, scale: CGFloat) -> (image: CGImage, size: CGSize)? {
        let size = CGSize(width: metrics.pedalLabelWidth, height: 24)
        let renderer = UIGraphicsImageRenderer(size: size, format: makeFormat(scale: scale, opaque: false))
        let image = renderer.image { ctx in
            let cg = ctx.cgContext
            drawPedalLabel(x: 0, y: size.height * 0.5, color: SheetPalette.pedalActiveInk, in: cg)
        }
        guard let cgImage = image.cgImage else { return nil }
        return (cgImage, size)
    }

    static func renderHeader(song: SongDefinition, metrics: StaffMetrics, scale: CGFloat) -> CGImage? {
        let headerWidth = StaffMetrics.headerWidth
        guard metrics.size.height > 1 else { return nil }
        let headerSize = CGSize(width: headerWidth, height: metrics.size.height)
        let renderer = UIGraphicsImageRenderer(size: headerSize, format: makeFormat(scale: scale, opaque: false))
        let image = renderer.image { ctx in
            let cg = ctx.cgContext
            let headerRect = CGRect(origin: .zero, size: headerSize)

            // Sleek warm-ivory paper fade strip behind sticky left clef header
            if let gradient = CGGradient(
                colorsSpace: SheetPalette.colorSpace,
                colors: [SheetPalette.parchmentTop, SheetPalette.headerMid, SheetPalette.headerClear] as CFArray,
                locations: [0.0, 0.78, 1.0]
            ) {
                cg.saveGState()
                cg.clip(to: headerRect)
                cg.drawLinearGradient(
                    gradient,
                    start: CGPoint(x: 0, y: 0),
                    end: CGPoint(x: headerWidth, y: 0),
                    options: []
                )
                cg.restoreGState()
            }

            // Header staff lines
            cg.setStrokeColor(SheetPalette.staffInk)
            cg.setLineWidth(0.95)
            for i in 0..<5 {
                let ty = metrics.trebleTop + CGFloat(i) * metrics.lineSpacing
                cg.move(to: CGPoint(x: 15, y: ty))
                cg.addLine(to: CGPoint(x: headerWidth - 8, y: ty))
                let by = metrics.bassTop + CGFloat(i) * metrics.lineSpacing
                cg.move(to: CGPoint(x: 15, y: by))
                cg.addLine(to: CGPoint(x: headerWidth - 8, y: by))
            }
            cg.strokePath()

            // Left grand-staff bar
            cg.setStrokeColor(SheetPalette.leftBarInk)
            cg.setLineWidth(1.5)
            cg.move(to: CGPoint(x: 15, y: metrics.trebleTop))
            cg.addLine(to: CGPoint(x: 15, y: metrics.bassBottom))
            cg.strokePath()

            // Curly grand-staff brace (Bravura SMuFL)
            let unit = min(0.86, metrics.lineSpacing / 10)
            BravuraSmuflGlyphs.drawGrandBrace(
                rightX: 12,
                topY: metrics.trebleTop,
                bottomY: metrics.bassBottom,
                color: SheetPalette.braceInk,
                in: cg
            )

            // Treble and bass clefs (Bravura SMuFL anchored directly on G4 / F3 lines)
            BravuraSmuflGlyphs.draw(
                .gClef,
                at: CGPoint(x: 18, y: metrics.trebleTop + metrics.lineSpacing * 3.0),
                scaleX: unit,
                scaleY: unit,
                color: SheetPalette.clefInk,
                in: cg
            )
            BravuraSmuflGlyphs.draw(
                .fClef,
                at: CGPoint(x: 18, y: metrics.bassTop + metrics.lineSpacing * 1.0),
                scaleX: unit,
                scaleY: unit,
                color: SheetPalette.clefInk,
                in: cg
            )

            // Key signature sharps / flats (Bravura SMuFL)
            let sharps = song.meta.keySignature.sharps
            var nextX: CGFloat = 46
            if sharps != 0 {
                let count = min(abs(sharps), 7)
                let accGlyph: SmuflGlyph = sharps > 0 ? .accidentalSharp : .accidentalFlat
                let tSteps = sharps > 0 ? sharpOrderTreble : flatOrderTreble
                let bSteps = sharps > 0 ? sharpOrderBass : flatOrderBass
                let stepSpacing = min(6.5, max(4.2, (headerWidth - 70) / CGFloat(max(1, count))))
                let accScale = min(0.78 * unit, stepSpacing / 10)
                for i in 0..<count {
                    let tx = nextX + CGFloat(i) * stepSpacing
                    let ty = metrics.yForDiatonic(tSteps[i], hand: .right)
                    let by = metrics.yForDiatonic(bSteps[i], hand: .left)
                    BravuraSmuflGlyphs.draw(accGlyph, at: CGPoint(x: tx, y: ty), scaleX: accScale, scaleY: accScale, centerX: true, color: SheetPalette.keySigInk, in: cg)
                    BravuraSmuflGlyphs.draw(accGlyph, at: CGPoint(x: tx, y: by), scaleX: accScale, scaleY: accScale, centerX: true, color: SheetPalette.keySigInk, in: cg)
                }
                nextX += CGFloat(count - 1) * stepSpacing + 12
            }

            // Time signature (Bravura SMuFL digits)
            let meterUnit = metrics.lineSpacing / 10
            let tsScale = BravuraSmuflGlyphs.timeSigInitialScale * meterUnit
            let tsX = min(headerWidth - 16, max(54, nextX))
            BravuraSmuflGlyphs.drawTimeSignature(song.meta.timeSignature.numerator, centerX: tsX, centerY: metrics.trebleTop + BravuraSmuflGlyphs.timeSigNumOffsetY * meterUnit, scale: tsScale, color: SheetPalette.timeSigInk, in: cg)
            BravuraSmuflGlyphs.drawTimeSignature(song.meta.timeSignature.denominator, centerX: tsX, centerY: metrics.trebleTop + BravuraSmuflGlyphs.timeSigDenOffsetY * meterUnit, scale: tsScale, color: SheetPalette.timeSigInk, in: cg)
            BravuraSmuflGlyphs.drawTimeSignature(song.meta.timeSignature.numerator, centerX: tsX, centerY: metrics.bassTop + BravuraSmuflGlyphs.timeSigNumOffsetY * meterUnit, scale: tsScale, color: SheetPalette.timeSigInk, in: cg)
            BravuraSmuflGlyphs.drawTimeSignature(song.meta.timeSignature.denominator, centerX: tsX, centerY: metrics.bassTop + BravuraSmuflGlyphs.timeSigDenOffsetY * meterUnit, scale: tsScale, color: SheetPalette.timeSigInk, in: cg)
        }
        return image.cgImage
    }

    static func renderActiveSprites(metrics: StaffMetrics, scale: CGFloat) -> ActiveNoteSprites? {
        let glowR = metrics.lineSpacing * 1.25
        let side = ceil(glowR * 2.0 + 4.0)
        guard side > 2 else { return nil }

        func buildSprite(isRight: Bool, glyph: SmuflGlyph) -> CGImage? {
            let renderer = UIGraphicsImageRenderer(size: CGSize(width: side, height: side), format: makeFormat(scale: scale, opaque: false))
            let image = renderer.image { ctx in
                let cg = ctx.cgContext
                let center = CGPoint(x: side * 0.5, y: side * 0.5)
                let inner = isRight ? SheetPalette.rhGlowInner : SheetPalette.lhGlowInner
                let outer = isRight ? SheetPalette.rhGlowOuter : SheetPalette.lhGlowOuter
                let activeColor = isRight ? SheetPalette.rhActive : SheetPalette.lhActive

                if let gradient = CGGradient(
                    colorsSpace: SheetPalette.colorSpace,
                    colors: [inner, outer] as CFArray,
                    locations: [0.0, 1.0]
                ) {
                    cg.drawRadialGradient(
                        gradient,
                        startCenter: center,
                        startRadius: 0,
                        endCenter: center,
                        endRadius: glowR,
                        options: []
                    )
                }

                let unit = metrics.lineSpacing / 10 * (glyph == .noteheadWhole ? 0.92 : 1)
                BravuraSmuflGlyphs.draw(
                    glyph,
                    at: center,
                    scaleX: unit,
                    scaleY: unit,
                    centerX: true,
                    color: activeColor,
                    in: cg
                )
            }
            return image.cgImage
        }

        guard
            let rhSolid = buildSprite(isRight: true, glyph: .noteheadBlack),
            let rhWhole = buildSprite(isRight: true, glyph: .noteheadWhole),
            let rhHollow = buildSprite(isRight: true, glyph: .noteheadHalf),
            let lhSolid = buildSprite(isRight: false, glyph: .noteheadBlack),
            let lhWhole = buildSprite(isRight: false, glyph: .noteheadWhole),
            let lhHollow = buildSprite(isRight: false, glyph: .noteheadHalf)
        else {
            return nil
        }

        return ActiveNoteSprites(
            rhSolid: rhSolid,
            rhWhole: rhWhole,
            rhHollow: rhHollow,
            lhSolid: lhSolid,
            lhWhole: lhWhole,
            lhHollow: lhHollow,
            sideLength: side
        )
    }

    // MARK: Fixed-Beat Scrolling Tile Rasterizer (Thread-Safe)

    static func renderTile(tileIndex: Int, config: TileRenderConfig) -> CGImage? {
        let size = CGSize(width: config.metrics.tileWidthPt, height: config.metrics.size.height)
        return renderBitmap(size: size, scale: config.renderScale) {
            drawTile(tileIndex: tileIndex, config: config, in: $0)
        }
    }

    static func renderBitmap(size: CGSize, scale: CGFloat, draw: (CGContext) -> Void) -> CGImage? {
        guard size.width > 1, size.height > 1, scale.isFinite, scale > 0 else { return nil }
        let width = Int(ceil(size.width * scale))
        let height = Int(ceil(size.height * scale))
        guard let cg = CGContext(
            data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
            space: SheetPalette.colorSpace,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
        ) else { return nil }
        // 与原先的左上原点保持一致；drawText 再局部翻转，令 CoreText 字形正向。
        cg.translateBy(x: 0, y: CGFloat(height))
        cg.scaleBy(x: scale, y: -scale)
        draw(cg)
        return cg.makeImage()
    }

    static func drawTile(tileIndex: Int, config: TileRenderConfig, in cg: CGContext) {
        let metrics = config.metrics
        let cached = config.layout
        let tileWidth = metrics.tileWidthPt
        let tileHeight = metrics.size.height
        guard tileWidth > 1, tileHeight > 1 else { return }

        let tileStartBeat = Double(tileIndex) * StaffMetrics.beatsPerTile
        let tileEndBeat = tileStartBeat + StaffMetrics.beatsPerTile
        let beatScale = metrics.beatScale
        let edgeMarginBeats = 1.5
        let drawPedal = config.showPedal && metrics.pedY > metrics.bassBottom + metrics.lineSpacing * 1.8

        func localX(_ beat: Double) -> CGFloat {
            CGFloat(beat - tileStartBeat) * beatScale
        }

        let barNumFont = UIFont.monospacedSystemFont(ofSize: metrics.isTight ? 9 : 10, weight: .semibold)
        let badgeFont = UIFont.systemFont(ofSize: max(8.0, metrics.lineSpacing * 0.78), weight: .bold)

        autoreleasepool {
            // 1. Measure barlines & bar numbers
            var barIdx = CachedScoreLayout.lowerBound(cached.measureBarBeats, target: tileStartBeat - edgeMarginBeats)
            if barIdx < cached.measureBarBeats.count {
                let barsPath = CGMutablePath()
                while barIdx < cached.measureBarBeats.count {
                    let beat = cached.measureBarBeats[barIdx]
                    if beat > tileEndBeat + edgeMarginBeats { break }
                    // Reserve space for accidentals and the previous note. In
                    // dense passages leave the rule between the two staves.
                    let downbeat = localX(beat)
                    var right = downbeat - metrics.lineSpacing
                    var left = right - 3 * metrics.lineSpacing
                    var idx = CachedScoreLayout.lowerBound(cached.noteStartBeats, target: beat - 1)
                    while idx < cached.segments.count && cached.noteStartBeats[idx] < beat + 0.5 {
                        let noteX = localX(cached.noteStartBeats[idx])
                        if noteX < downbeat - 0.001 {
                            left = max(left, noteX + metrics.noteRx + 2)
                        } else {
                            let seg = cached.segments[idx]
                            let leftEdge = min(seg.headOffset - 0.95, seg.accidentalOffset - 0.6)
                            let inset = seg.rolled ? leftEdge - 0.9 : leftEdge - 0.1
                            right = min(right, noteX + inset * metrics.lineSpacing)
                        }
                        idx += 1
                    }
                    let crowded = left > right
                    let x = crowded ? downbeat : right
                    if x >= -2 && x <= tileWidth + 2 {
                        barsPath.move(to: CGPoint(x: x, y: crowded ? metrics.trebleBottom : metrics.trebleTop))
                        barsPath.addLine(to: CGPoint(x: x, y: crowded ? metrics.bassTop : metrics.bassBottom))
                    }
                    if x >= -24 && x <= tileWidth + 24 {
                        drawText(
                            "\(cached.measureBarNumbers[barIdx])",
                            font: barNumFont,
                            color: SheetPalette.barNumberInk,
                            at: CGPoint(x: x, y: metrics.barNumY),
                            in: cg
                        )
                    }
                    barIdx += 1
                }
                if !barsPath.isEmpty {
                    cg.addPath(barsPath)
                    cg.setStrokeColor(SheetPalette.barInk)
                    cg.setLineWidth(0.9)
                    BitmapPathRenderer.draw { cg.strokePath() }
                }
            }

            // 2. End double barline
            let endX = localX(cached.totalBeats)
            if endX >= -12 && endX <= tileWidth + 12 {
                cg.setStrokeColor(SheetPalette.endBarThin)
                cg.setLineWidth(1.0)
                cg.move(to: CGPoint(x: endX - 5, y: metrics.trebleTop))
                cg.addLine(to: CGPoint(x: endX - 5, y: metrics.bassBottom))
                BitmapPathRenderer.draw { cg.strokePath() }

                cg.setStrokeColor(SheetPalette.endBarThick)
                cg.setLineWidth(2.8)
                cg.move(to: CGPoint(x: endX, y: metrics.trebleTop))
                cg.addLine(to: CGPoint(x: endX, y: metrics.bassBottom))
                BitmapPathRenderer.draw { cg.strokePath() }
            }

            let unit = metrics.lineSpacing / 10
            // 3. Pedal brackets (seamlessly span across tile edges)
            if drawPedal {
                let pedalSearchStart = tileStartBeat - edgeMarginBeats - cached.maxPedalDuration
                var pedalIdx = CachedScoreLayout.lowerBound(cached.pedalStartBeats, target: pedalSearchStart)
                let pedPath = CGMutablePath()
                while pedalIdx < cached.pedalEvents.count {
                    let pedal = cached.pedalEvents[pedalIdx]
                    if pedal.startBeat > tileEndBeat + edgeMarginBeats { break }
                    if pedal.endBeat >= tileStartBeat - edgeMarginBeats {
                        let x1 = localX(pedal.startBeat)
                        let x2 = localX(pedal.endBeat)
                        if x2 - x1 > 8 {
                            let showLabel = x2 - x1 >= metrics.pedalMinLabelWidth
                            if showLabel && x1 >= -36 && x1 <= tileWidth + 8 {
                                drawPedalLabel(x: x1, y: metrics.pedY, color: SheetPalette.pedalInk, in: cg)
                            }
                            let bracketStartX = showLabel ? x1 + metrics.pedalLabelWidth : x1
                            if x2 > bracketStartX + 4 {
                                BravuraSmuflGlyphs.addPedalBracket(to: pedPath, start: bracketStartX, end: x2,
                                                                   baseline: metrics.pedY + 2, hookHeight: 5)
                            }
                        }
                    }
                    pedalIdx += 1
                }
                if !pedPath.isEmpty {
                    cg.addPath(pedPath)
                    cg.setStrokeColor(SheetPalette.pedalInk)
                    cg.setLineWidth(1.05)
                    cg.setLineJoin(.miter)
                    BitmapPathRenderer.draw { cg.strokePath() }
                }
            }

            // 4. Dynamics markings in inter-staff gutter
            if config.showDynamics {
                var dynIdx = CachedScoreLayout.lowerBound(cached.dynamicBeats, target: tileStartBeat - edgeMarginBeats)
                while dynIdx < cached.dynamics.count {
                    let dyn = cached.dynamics[dynIdx]
                    if dyn.beat > tileEndBeat + edgeMarginBeats { break }
                    let x = localX(dyn.beat)
                    if x >= -28 && x <= tileWidth + 28 {
                        if let text = dyn.displayText {
                            drawText(text, font: .italicSystemFont(ofSize: 14 * unit), color: SheetPalette.dynamicInk,
                                     at: CGPoint(x: x, y: metrics.dynY), in: cg)
                        } else {
                            BravuraSmuflGlyphs.draw(
                                BravuraSmuflGlyphs.dynamicGlyph(dyn.marking),
                                at: CGPoint(x: x, y: metrics.dynY + 3.5 * unit),
                                scaleX: 0.58 * unit, scaleY: 0.58 * unit, centerX: true,
                                color: SheetPalette.dynamicInk, locked: true, in: cg
                            )
                        }
                    }
                    dynIdx += 1
                }
            }

            // 5. Notes pass (ledger lines, accidentals, tilted noteheads, standalone stems/flags, badges)
            let noteRx = metrics.noteRx
            let stemHeight = metrics.stemHeight
            func beamHeight(_ beam: BeamGroup) -> CGFloat {
                let length = beam.hasTriple ? PianoBeam.tripleStem : PianoBeam.stem
                return max(beam.hasTriple ? 20 : 15, length * unit)
            }

            // 延音线可能从上一块谱面延伸过来，需要从最早可能跨界的音符开始。
            var labelEnd: [Hand: CGFloat] = [:]
            let searchBeat = tileStartBeat - max(edgeMarginBeats, cached.maxNoteDuration, 1.6)
            var idx = CachedScoreLayout.lowerBound(cached.noteStartBeats, target: searchBeat)
            while idx < cached.segments.count {
                let startBeat = cached.noteStartBeats[idx]
                if startBeat > tileEndBeat + edgeMarginBeats { break }

                let seg = cached.segments[idx]
                let note = seg.note
                let handMatches = config.handMode == .both
                    || (config.handMode == .right && note.hand == .right)
                    || (config.handMode == .left && note.hand == .left)

                let center = localX(startBeat)
                let x = center + seg.headOffset * metrics.lineSpacing
                let step = seg.step
                let y = metrics.yForDiatonic(step, hand: note.hand)

                let fillColor: CGColor = handMatches ? SheetPalette.noteInk : SheetPalette.noteInkDim

                if let target = seg.nextTie {
                    let next = cached.segments[target]
                    let direction = SheetSegment.tieDirection(at: idx, in: cached.segments)
                    let x1 = x + 5.5 * unit
                    let x2 = localX(next.beat) + (next.headOffset * 10 - 5.5) * unit
                    let arcY = y + direction * 4 * unit
                    let depth = min(18 * unit, max(7.5 * unit, 5.5 * unit + abs(x2 - x1) * 0.032))
                    let controlY = arcY + direction * depth
                    cg.setStrokeColor(fillColor)
                    cg.setLineWidth(1.35 * unit)
                    cg.move(to: CGPoint(x: x1, y: arcY))
                    cg.addCurve(to: CGPoint(x: x2, y: arcY),
                                control1: CGPoint(x: x1 + (x2 - x1) * 0.25, y: controlY),
                                control2: CGPoint(x: x1 + (x2 - x1) * 0.75, y: controlY))
                    BitmapPathRenderer.draw { cg.strokePath() }
                }
                if config.handMode == .both, let target = seg.nextCross {
                    let next = cached.segments[target]
                    let x2 = localX(next.beat) + next.headOffset * metrics.lineSpacing
                    let y2 = metrics.yForDiatonic(next.step, hand: next.note.hand)
                    cg.saveGState()
                    cg.setLineDash(phase: 0, lengths: [3, 3])
                    cg.setStrokeColor(SheetPalette.cgColor(0x9333EA, alpha: 0.78))
                    cg.setLineWidth(1.3 * unit)
                    cg.move(to: CGPoint(x: x, y: y))
                    cg.addQuadCurve(to: CGPoint(x: x2, y: y2),
                                    control: CGPoint(x: (x + x2) / 2 + 10 * unit, y: (y + y2) / 2))
                    BitmapPathRenderer.draw { cg.strokePath() }
                    cg.restoreGState()
                }

                // Ledger lines
                let bottomLineStep = note.hand == .right ? 30 : 18
                let topLineStep = bottomLineStep + 8
                if step < bottomLineStep || step > topLineStep {
                    let ledgerPath = CGMutablePath()
                    if step < bottomLineStep {
                        var l = bottomLineStep - 2
                        while l >= step {
                            let ly = metrics.yForDiatonic(l, hand: note.hand)
                            ledgerPath.move(to: CGPoint(x: x - noteRx * 1.45, y: ly))
                            ledgerPath.addLine(to: CGPoint(x: x + noteRx * 1.45, y: ly))
                            l -= 2
                        }
                    } else {
                        var l = topLineStep + 2
                        while l <= step {
                            let ly = metrics.yForDiatonic(l, hand: note.hand)
                            ledgerPath.move(to: CGPoint(x: x - noteRx * 1.45, y: ly))
                            ledgerPath.addLine(to: CGPoint(x: x + noteRx * 1.45, y: ly))
                            l += 2
                        }
                    }
                    if !ledgerPath.isEmpty {
                        cg.addPath(ledgerPath)
                        cg.setStrokeColor(handMatches ? SheetPalette.staffInkFull : SheetPalette.staffInkDim)
                        cg.setLineWidth(0.95)
                        BitmapPathRenderer.draw { cg.strokePath() }
                    }
                }

                // Accidental (Bravura SMuFL)
                if !seg.continuation, let symbol = seg.accidentalSymbol {
                    BravuraSmuflGlyphs.drawAccidental(
                        symbol,
                        at: CGPoint(x: center + seg.accidentalOffset * metrics.lineSpacing, y: y),
                        scale: 0.78 * unit,
                        color: fillColor,
                        locked: true,
                        in: cg
                    )
                }

                // Hollow / solid notehead (Bravura SMuFL)
                let isHollow = seg.duration >= 1.9
                let isWholeNote = seg.duration >= 3.8
                let headGlyph: SmuflGlyph = isHollow ? (isWholeNote ? .noteheadWhole : .noteheadHalf) : .noteheadBlack
                let headScale = (isWholeNote ? 0.92 : 1.0) * unit
                BravuraSmuflGlyphs.draw(
                    headGlyph,
                    at: CGPoint(x: x, y: y),
                    scaleX: headScale,
                    scaleY: headScale,
                    centerX: true,
                    color: fillColor,
                    locked: true,
                    in: cg
                )

                // 同手和弦共用一条符干、一组指法标记和一条琶音线。
                guard idx == seg.chord.lowerBound else {
                    idx += 1
                    continue
                }
                let chord = cached.segments[seg.chord]
                let bottomY = y
                let topY = metrics.yForDiatonic(cached.segments[seg.chord.upperBound - 1].step, hand: note.hand)
                if chord.contains(where: { $0.rolled }) {
                    let leftEdge = chord.reduce(CGFloat.zero) { edge, head in
                        min(edge, head.headOffset - 0.95, head.accidentalOffset - 0.6)
                    }
                    let waveX = center + (leftEdge - 0.45) * metrics.lineSpacing
                    BravuraSmuflGlyphs.drawArpeggio(x: waveX, top: topY, bottom: bottomY, unit: unit,
                                                    color: fillColor, locked: true, in: cg)
                }

                let beamIdx = cached.noteBeamIndex[idx]
                let flags = seg.duration <= 0.15 ? 3 : (seg.duration <= 0.3 ? 2 : (seg.duration <= 0.6 ? 1 : 0))
                let standaloneHeight = flags >= 3 ? metrics.lineSpacing * 4.0 : (flags > 0 ? metrics.lineSpacing * 3.5 : stemHeight)
                if !isWholeNote && beamIdx < 0 {
                    let stemUp = seg.stemUp
                    let stemX = center + (stemUp ? noteRx : -noteRx) * 0.88
                    let stemEndY = stemUp ? (topY - standaloneHeight) : (bottomY + standaloneHeight)

                    cg.setStrokeColor(fillColor)
                    cg.setLineWidth(1.3)
                    cg.move(to: CGPoint(x: stemX, y: stemUp ? bottomY : topY))
                    cg.addLine(to: CGPoint(x: stemX, y: stemEndY))
                    BitmapPathRenderer.draw { cg.strokePath() }

                    if flags > 0 {
                        let flagGlyph: SmuflGlyph = flags == 3 ? (stemUp ? .flag32ndUp : .flag32ndDown) : flags == 2
                            ? (stemUp ? .flag16thUp : .flag16thDown)
                            : (stemUp ? .flag8thUp : .flag8thDown)
                        BravuraSmuflGlyphs.draw(
                            flagGlyph,
                            at: CGPoint(x: stemX - 0.6 * unit, y: stemEndY),
                            scaleX: unit,
                            scaleY: unit,
                            color: fillColor,
                            locked: true,
                            in: cg
                        )
                    }
                }

                if handMatches && (config.badgeMode != .none || chord.contains(where: { $0.note.isCrossover == true })) {
                    let beam = beamIdx >= 0 ? cached.beams[beamIdx] : nil
                    let up = beam?.stemUp ?? seg.stemUp
                    let spanTop = beam.map { metrics.yForDiatonic($0.maxDiatonicStep, hand: note.hand) } ?? topY
                    let spanBottom = beam.map { metrics.yForDiatonic($0.minDiatonicStep, hand: note.hand) } ?? bottomY
                    let height = beam.map(beamHeight) ?? standaloneHeight
                    let shift = config.badgeMode == .finger && chord.contains {
                        !$0.continuation && cached.shifts.shiftedNoteIds.contains($0.note.id)
                    }
                    let noteRy = shift ? metrics.lineSpacing * 0.44 : 0
                    let top = min(metrics.trebleTop, spanTop - (!isWholeNote && up ? height : noteRy))
                    let bottom = max(metrics.bassBottom, spanBottom + (!isWholeNote && !up ? height : noteRy))
                    drawAnnotations(chord, at: center, outerY: note.hand == .right ? top : bottom,
                                    bottomLimit: drawPedal && !cached.pedalEvents.isEmpty ? metrics.pedY - 9 : tileHeight,
                                    labelEnd: &labelEnd, font: badgeFont,
                                    config: config, in: cg)
                }

                idx += 1
            }

            // 6. Beams pass (seamlessly clipped across tile boundaries)
            let beamSearchStart = tileStartBeat - edgeMarginBeats - cached.maxBeamSpanBeats
            var beamIdx = CachedScoreLayout.lowerBound(cached.beamFirstBeats, target: beamSearchStart)
            while beamIdx < cached.beams.count {
                let beam = cached.beams[beamIdx]
                if beam.firstStartBeat > tileEndBeat + edgeMarginBeats { break }
                if beam.lastStartBeat < tileStartBeat - edgeMarginBeats {
                    beamIdx += 1
                    continue
                }

                let handMatches = config.handMode == .both
                    || (config.handMode == .right && beam.hand == .right)
                    || (config.handMode == .left && beam.hand == .left)

                let color: CGColor = handMatches ? SheetPalette.beamInk : SheetPalette.noteInkDim

                let stemOffsetX: CGFloat = beam.stemUp ? noteRx * 0.88 : -noteRx * 0.88
                let beamStemHeight = beamHeight(beam)
                let extremeY = beam.stemUp
                    ? metrics.yForDiatonic(beam.maxDiatonicStep, hand: beam.hand) - beamStemHeight
                    : metrics.yForDiatonic(beam.minDiatonicStep, hand: beam.hand) + beamStemHeight

                let stemsPath = CGMutablePath()
                let stemXs = beam.noteIndices.map { localX(cached.noteStartBeats[$0]) + stemOffsetX }
                for (sx, noteIdx) in zip(stemXs, beam.noteIndices) {
                    let group = cached.segments[noteIdx].chord
                    let base = beam.stemUp ? group.lowerBound : group.upperBound - 1
                    let ny = metrics.yForDiatonic(cached.segments[base].step, hand: beam.hand)
                    stemsPath.move(to: CGPoint(x: sx, y: ny))
                    stemsPath.addLine(to: CGPoint(x: sx, y: extremeY))
                }

                cg.addPath(stemsPath)
                cg.setStrokeColor(color)
                cg.setLineWidth(1.3)
                BitmapPathRenderer.draw { cg.strokePath() }

                cg.setFillColor(color)
                let last = stemXs.count - 1
                cg.addPath(BravuraSmuflGlyphs.beamPolygonPath(
                    x1: stemXs[0], y1: extremeY, x2: stemXs[last], y2: extremeY,
                    thickness: PianoBeam.primary, halfStem: 0.65
                ))
                // 混合时值中，只有一根符干的次级符杠朝相邻符干伸出。
                for (level, duration) in [0.3, 0.15].enumerated() {
                    let y = extremeY + (beam.stemUp ? PianoBeam.gap : -PianoBeam.gap) * CGFloat(level + 1)
                    var i = 0
                    while i <= last {
                        guard cached.segments[beam.noteIndices[i]].duration <= duration else { i += 1; continue }
                        let start = i
                        while i < last && cached.segments[beam.noteIndices[i + 1]].duration <= duration { i += 1 }
                        var endX = stemXs[i]
                        var stub: BeamStubSide?
                        if i == start {
                            let dir = i < last ? 1 : -1
                            endX += CGFloat(dir) * min(9.2, abs(stemXs[i + dir] - endX) / 2)
                            stub = dir > 0 ? .right : .left
                        }
                        cg.addPath(BravuraSmuflGlyphs.beamPolygonPath(
                            x1: stemXs[start], y1: y, x2: endX, y2: y,
                            thickness: level == 0 ? PianoBeam.secondary : PianoBeam.tertiary, halfStem: 0.65, stub: stub
                        ))
                        i += 1
                    }
                }
                BitmapPathRenderer.draw { cg.fillPath() }

                beamIdx += 1
            }
        }
    }

}

#if DEBUG
/// 供原生并发测试复用实际瓦片与文字绘制路径，不访问 UIView 或图层。
struct SheetTileRasterizationFixture: Sendable {
    private let config: TileRenderConfig

    init(song: SongDefinition, size: CGSize, scale: CGFloat, badgeMode: NoteBadgeMode) {
        let layout = CachedScoreLayout.layout(for: song)
        config = TileRenderConfig(
            songId: song.id, keySignature: song.meta.keySignature, layout: layout,
            metrics: StaffMetrics(size: size, paged: false, layout: layout, badgeMode: badgeMode), renderScale: scale,
            handMode: .both, language: .english, badgeMode: badgeMode, solfegeSystem: .fixed,
            showPedal: true, showDynamics: true, cacheKeyPrefix: "raster-test"
        )
    }

    var size: CGSize { CGSize(width: config.metrics.tileWidthPt, height: config.metrics.size.height) }
    var shiftedNoteCount: Int { config.layout.shifts.shiftedNoteIds.count }

    func render() -> CGImage? { SheetTileRenderer.renderTile(tileIndex: 0, config: config) }
    func draw(in context: CGContext) { SheetTileRenderer.drawTile(tileIndex: 0, config: config, in: context) }

    static func renderOrientationText() -> CGImage? {
        SheetTileRenderer.renderBitmap(size: CGSize(width: 64, height: 64), scale: 1) { context in
            SheetTileRenderer.drawText("F", font: UIFont.systemFont(ofSize: 36, weight: .bold),
                                       color: CGColor(gray: 0, alpha: 1),
                                       at: CGPoint(x: 32, y: 32), in: context)
        }
    }
}
#endif

// MARK: - DisplayLink Proxy

private final class SheetDisplayLinkProxy: NSObject {
    weak var owner: SheetMusicHostView?

    init(owner: SheetMusicHostView) {
        self.owner = owner
    }

    @objc func handleFrame(_ link: CADisplayLink) {
        owner?.handleDisplayLinkTick()
    }
}

// MARK: - GPU-Composited Tile-Cached Host View

private final class SheetMusicHostView: UIView {
    private static let tileImageCache: NSCache<NSString, CGImage> = {
        let cache = NSCache<NSString, CGImage>()
        cache.countLimit = 28
        cache.totalCostLimit = 48 * 1024 * 1024
        return cache
    }()

    private static let headerImageCache: NSCache<NSString, CGImage> = {
        let cache = NSCache<NSString, CGImage>()
        cache.countLimit = 16
        return cache
    }()

    private static let tileRenderQueue = DispatchQueue(
        label: "com.ypw.pianovis.sheettiles",
        qos: .userInitiated
    )

    // Static CoreAnimation layers
    private let backgroundLayer = CALayer()
    private let staffLinesLayer = CALayer()
    private let playheadLayer = CALayer()
    private let scrollClipLayer = CALayer()
    private let tilesContainerLayer = CALayer()
    private let tilesLeftFadeLayer = CAGradientLayer()
    private let activeOverlayContainer = CALayer()
    private let activePedalLabelLayer = CALayer()
    private let activePedalLineLayer = CAShapeLayer()
    private let headerLayer = CALayer()
    private let topVignetteLayer = CAGradientLayer()
    private let bottomVignetteLayer = CAGradientLayer()

    // Lightweight seek hint pill subview
    private let seekHintPill = UIView()
    private let seekHintIcon = UIImageView()
    private let seekHintLabel = UILabel()

    // Tile layer pool & prefetch state
    private var visibleTileLayers: [Int: CALayer] = [:]
    private var recycledTileLayers: [CALayer] = []
    private var inFlightTileKeys: Set<String> = []
    private let prefetchGate = TilePrefetchGate()
    private var lastVisibleTileRange: ClosedRange<Int>? = nil

    // Recycled active-note highlight overlay pool
    private var activeNotePool: [ActiveNoteLayer] = []
    private var activeSpriteSet: ActiveNoteSprites? = nil
    private var lastActiveCount: Int = 0

    // Configuration & state
    private var song: SongDefinition? = nil
    private var cachedLayout: CachedScoreLayout? = nil
    private var engine: PlaybackEngine? = nil
    private var settings: VisualizerSettings = .defaultSettings
    private var language: AppLanguage = .simplifiedChinese
    private var onSeekBeat: ((Double) -> Void)? = nil

    private var currentMetrics: StaffMetrics? = nil
    private var tileConfig: TileRenderConfig? = nil
    private var pages: SheetPages?
    private var lastLayoutSize: CGSize = .zero
    private var lastRenderScale: CGFloat = 0
    private var renderGeneration: UInt64 = 0

    // Per-frame dirty tracking (0 CPU when paused)
    private var lastRenderedBeat: Double = .nan
    private var lastRenderedGeneration: UInt64 = 0
    private var lastRenderedPlaying: Bool = false

    // 120Hz CADisplayLink
    private var displayLink: CADisplayLink? = nil
    private var isAppInBackground: Bool = false
    private var bgObserverToken: NSObjectProtocol?
    private var fgObserverToken: NSObjectProtocol?

    // Direct tap/drag-to-seek tracking
    private weak var activeTouch: UITouch? = nil
    private var touchStartPoint: CGPoint = .zero
    private var dragStartBeat: Double = 0
    private var tapBeat: Double = 0
    private var didExceedDragThreshold: Bool = false

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = SheetPalette.uiColor(0xFAF7F0)
        overrideUserInterfaceStyle = .light
        isOpaque = true
        clipsToBounds = true
        isMultipleTouchEnabled = false
        setupLayers()
        setupSeekHintPill()
        preallocateActiveNotePool(count: 24)
        registerAppLifecycleObservers()
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not supported")
    }

    deinit {
        removeAppLifecycleObservers()
        stopDisplayLink()
    }

    private func registerAppLifecycleObservers() {
        isAppInBackground = (UIApplication.shared.applicationState == .background)
        bgObserverToken = NotificationCenter.default.addObserver(
            forName: UIApplication.didEnterBackgroundNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            guard let self else { return }
            self.isAppInBackground = true
            self.displayLink?.isPaused = true
        }
        fgObserverToken = NotificationCenter.default.addObserver(
            forName: UIApplication.willEnterForegroundNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            guard let self else { return }
            self.isAppInBackground = false
            self.refreshPaperIfNeeded()
            self.renderLiveFrame(force: true)
            self.syncDisplayLinkPauseState()
        }
    }

    private func removeAppLifecycleObservers() {
        if let token = bgObserverToken {
            NotificationCenter.default.removeObserver(token)
            bgObserverToken = nil
        }
        if let token = fgObserverToken {
            NotificationCenter.default.removeObserver(token)
            fgObserverToken = nil
        }
    }

    // MARK: Setup

    private func setupLayers() {
        backgroundLayer.contentsGravity = .resize
        staffLinesLayer.contentsGravity = .resize
        playheadLayer.contentsGravity = .resize
        headerLayer.contentsGravity = .resize

        scrollClipLayer.masksToBounds = true
        tilesContainerLayer.masksToBounds = false
        tilesLeftFadeLayer.startPoint = CGPoint(x: 0.0, y: 0.5)
        tilesLeftFadeLayer.endPoint = CGPoint(x: 1.0, y: 0.5)
        tilesLeftFadeLayer.colors = [
            SheetPalette.parchmentFadeSolid,
            SheetPalette.parchmentFadePast,
            SheetPalette.parchmentFadePastEdge,
            SheetPalette.parchmentFadeClear,
        ]
        activeOverlayContainer.masksToBounds = false

        activePedalLabelLayer.anchorPoint = CGPoint(x: 0.0, y: 0.5)
        activePedalLabelLayer.contentsGravity = .resize
        activePedalLabelLayer.isHidden = true

        activePedalLineLayer.fillColor = nil
        activePedalLineLayer.strokeColor = SheetPalette.pedalActiveInk
        activePedalLineLayer.lineWidth = 1.6
        activePedalLineLayer.lineJoin = .miter
        activePedalLineLayer.isHidden = true

        topVignetteLayer.colors = [SheetPalette.topVignette, SheetPalette.blackClear]
        topVignetteLayer.startPoint = CGPoint(x: 0.5, y: 0.0)
        topVignetteLayer.endPoint = CGPoint(x: 0.5, y: 1.0)

        bottomVignetteLayer.colors = [SheetPalette.blackClear, SheetPalette.bottomVignette]
        bottomVignetteLayer.startPoint = CGPoint(x: 0.5, y: 0.0)
        bottomVignetteLayer.endPoint = CGPoint(x: 0.5, y: 1.0)

        layer.addSublayer(backgroundLayer)
        layer.addSublayer(staffLinesLayer)
        layer.addSublayer(scrollClipLayer)
        scrollClipLayer.addSublayer(tilesContainerLayer)
        scrollClipLayer.addSublayer(tilesLeftFadeLayer)
        scrollClipLayer.addSublayer(activeOverlayContainer)
        activeOverlayContainer.addSublayer(activePedalLineLayer)
        activeOverlayContainer.addSublayer(activePedalLabelLayer)
        layer.addSublayer(playheadLayer)
        layer.addSublayer(headerLayer)
        layer.addSublayer(topVignetteLayer)
        layer.addSublayer(bottomVignetteLayer)
    }

    private func setupSeekHintPill() {
        seekHintPill.isUserInteractionEnabled = false
        seekHintPill.backgroundColor = UIColor.white.withAlphaComponent(0.76)
        seekHintPill.layer.borderColor = SheetPalette.cgColor(0x1C1D22, alpha: 0.10)
        seekHintPill.layer.borderWidth = 0.7
        seekHintPill.layer.cornerCurve = .continuous

        let iconConfig = UIImage.SymbolConfiguration(pointSize: 9.5, weight: .semibold)
        seekHintIcon.image = UIImage(systemName: "hand.draw", withConfiguration: iconConfig)
        seekHintIcon.tintColor = SheetPalette.uiColor(0x5A5D68)
        seekHintIcon.contentMode = .scaleAspectFit

        seekHintLabel.font = UIFont.systemFont(ofSize: 9.5, weight: .medium)
        seekHintLabel.textColor = SheetPalette.uiColor(0x5A5D68)
        seekHintLabel.text = language.text("native.seekHint")

        seekHintPill.addSubview(seekHintIcon)
        seekHintPill.addSubview(seekHintLabel)
        addSubview(seekHintPill)
    }

    private func preallocateActiveNotePool(count: Int) {
        activeNotePool.reserveCapacity(count)
        for _ in 0..<count {
            let noteLayer = makeActiveNoteLayer()
            activeOverlayContainer.addSublayer(noteLayer)
            activeNotePool.append(noteLayer)
        }
    }

    private func makeActiveNoteLayer() -> ActiveNoteLayer {
        let noteLayer = ActiveNoteLayer()
        noteLayer.isHidden = true
        noteLayer.contentsGravity = .resize
        noteLayer.allowsEdgeAntialiasing = false
        return noteLayer
    }

    // MARK: Public Configuration & Lifecycle

    func configure(
        song: SongDefinition,
        cachedLayout: CachedScoreLayout,
        engine: PlaybackEngine,
        settings: VisualizerSettings,
        language: AppLanguage,
        onSeekBeat: @escaping (Double) -> Void
    ) {
        let songChanged = self.song?.id != song.id
        let settingsChanged = self.settings.handMode != settings.handMode
            || (pages != nil) != SheetPages.enabled(bpm: song.meta.bpm, tempoScale: settings.tempoScale)
            || self.settings.noteBadgeMode != settings.noteBadgeMode
            || self.settings.solfegeSystem != settings.solfegeSystem
            || self.settings.showPedal != settings.showPedal
            || self.settings.showDynamics != settings.showDynamics
        let languageChanged = self.language != language

        self.song = song
        self.cachedLayout = cachedLayout
        self.engine = engine
        self.settings = settings
        self.language = language
        self.onSeekBeat = onSeekBeat

        if backgroundLayer.contents == nil { refreshPaperIfNeeded() }
        if languageChanged {
            seekHintLabel.text = language.text("native.seekHint")
            layoutSeekHintPill()
        }

        if songChanged || settingsChanged || languageChanged {
            rebuildRenderConfiguration(rebuildStaticSizeLayers: false, rebuildHeader: songChanged)
            renderLiveFrame(force: true)
        } else if tileConfig == nil && bounds.width > 1 && bounds.height > 1 {
            rebuildRenderConfiguration(rebuildStaticSizeLayers: true, rebuildHeader: true)
            renderLiveFrame(force: true)
        } else if !engine.liveState.isPlaying {
            renderLiveFrame(force: false)
        }
        syncDisplayLinkPauseState()
    }

    override func didMoveToWindow() {
        super.didMoveToWindow()
        if window != nil {
            startDisplayLink()
            refreshPaperIfNeeded()
            if bounds.width > 1, bounds.height > 1 {
                let scale = currentDisplayScale()
                if abs(scale - lastRenderScale) > 0.01 {
                    rebuildRenderConfiguration(rebuildStaticSizeLayers: true, rebuildHeader: true)
                }
                renderLiveFrame(force: true)
            }
        } else {
            stopDisplayLink()
        }
    }

    override func removeFromSuperview() {
        stopDisplayLink()
        super.removeFromSuperview()
    }

    func tearDown() {
        renderGeneration &+= 1
        prefetchGate.invalidate()
        inFlightTileKeys.removeAll()
        removeAppLifecycleObservers()
        stopDisplayLink()
        activeTouch = nil
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        let size = bounds.size
        guard size.width > 1, size.height > 1 else { return }

        if backgroundLayer.contents == nil { refreshPaperIfNeeded() }
        let scale = currentDisplayScale()
        let sizeChanged = abs(size.width - lastLayoutSize.width) > 0.25
            || abs(size.height - lastLayoutSize.height) > 0.25
            || abs(scale - lastRenderScale) > 0.01

        if sizeChanged || tileConfig == nil {
            lastLayoutSize = size
            lastRenderScale = scale
            rebuildRenderConfiguration(rebuildStaticSizeLayers: true, rebuildHeader: true)
            layoutSeekHintPill()
            renderLiveFrame(force: true)
        }
    }

    private func currentDisplayScale() -> CGFloat {
        let raw = window?.screen.scale ?? traitCollection.displayScale
        let valid = raw > 0 ? raw : 2.0
        return min(max(valid, 1.0), 3.0)
    }

    private func layoutSeekHintPill() {
        let showPill = bounds.height >= 175 && bounds.width >= 520
        seekHintPill.isHidden = !showPill
        guard showPill else { return }

        seekHintLabel.sizeToFit()
        let iconSide: CGFloat = 11
        let spacing: CGFloat = 4
        let padH: CGFloat = 8
        let padV: CGFloat = 3
        let contentW = iconSide + spacing + seekHintLabel.bounds.width
        let contentH = max(iconSide, seekHintLabel.bounds.height)
        let pillW = ceil(contentW + padH * 2)
        let pillH = ceil(contentH + padV * 2)

        seekHintPill.frame = CGRect(
            x: bounds.width - pillW - 10,
            y: 7,
            width: pillW,
            height: pillH
        )
        seekHintPill.layer.cornerRadius = pillH * 0.5
        seekHintIcon.frame = CGRect(
            x: padH,
            y: (pillH - iconSide) * 0.5,
            width: iconSide,
            height: iconSide
        )
        seekHintLabel.frame = CGRect(
            x: padH + iconSide + spacing,
            y: (pillH - seekHintLabel.bounds.height) * 0.5,
            width: seekHintLabel.bounds.width,
            height: seekHintLabel.bounds.height
        )
    }

    // MARK: Static Layer & Tile Config Rebuild

    // 纸底独立于音符瓦片，恢复纸底时无需清空已绘制的乐谱。
    private func refreshPaperIfNeeded() {
        let size = bounds.size
        guard size.width > 1, size.height > 1 else { return }
        let scale = currentDisplayScale()
        guard backgroundLayer.contents == nil || backgroundLayer.bounds.size != size
            || backgroundLayer.contentsScale != scale else { return }
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        backgroundLayer.frame = CGRect(origin: .zero, size: size)
        backgroundLayer.contentsScale = scale
        backgroundLayer.contents = SheetTileRenderer.renderBackground(size: size, scale: scale)
        CATransaction.commit()
    }

    private func rebuildRenderConfiguration(rebuildStaticSizeLayers: Bool, rebuildHeader: Bool) {
        refreshPaperIfNeeded()
        let size = bounds.size
        guard size.width > 1, size.height > 1, let song, let cachedLayout else { return }

        let scale = currentDisplayScale()
        lastRenderScale = scale
        let paged = SheetPages.enabled(bpm: song.meta.bpm, tempoScale: settings.tempoScale)
        let metrics = StaffMetrics(size: size, paged: paged, layout: cachedLayout, badgeMode: settings.noteBadgeMode)
        let refreshLayers = rebuildStaticSizeLayers || currentMetrics != metrics
        pages = paged ? SheetPages(
            bars: cachedLayout.measureBarBeats,
            total: cachedLayout.totalBeats,
            visibleBeats: Double((size.width - StaffMetrics.headerWidth) / metrics.beatScale)
        ) : nil
        currentMetrics = metrics

        renderGeneration &+= 1
        inFlightTileKeys.removeAll()
        lastVisibleTileRange = nil

        CATransaction.begin()
        CATransaction.setDisableActions(true)

        // Recycle active tile layers so they pick up the new tile config cleanly
        for (_, tileLayer) in visibleTileLayers {
            tileLayer.contents = nil
            tileLayer.removeFromSuperlayer()
            recycledTileLayers.append(tileLayer)
        }
        visibleTileLayers.removeAll()

        // Hide active note overlays until next render pass
        for i in 0..<lastActiveCount where i < activeNotePool.count {
            activeNotePool[i].isHidden = true
            activeNotePool[i].spriteKind = 0
        }
        lastActiveCount = 0

        if refreshLayers {
            let fullRect = CGRect(origin: .zero, size: size)
            staffLinesLayer.frame = fullRect
            staffLinesLayer.contentsScale = scale
            staffLinesLayer.contents = SheetTileRenderer.renderStaffLines(metrics: metrics, scale: scale)

            playheadLayer.frame = CGRect(x: metrics.playheadX - 20, y: 0, width: 40, height: size.height)
            playheadLayer.contentsScale = scale
            playheadLayer.contents = SheetTileRenderer.renderPlayhead(metrics: metrics, scale: scale)

            let clipX = StaffMetrics.headerWidth - 4
            let clipRect = CGRect(x: clipX, y: 0, width: max(0, size.width - clipX), height: size.height)
            scrollClipLayer.frame = clipRect
            tilesContainerLayer.frame = CGRect(origin: .zero, size: clipRect.size)
            let fadeWidth = max(1, metrics.playheadX - clipX)
            tilesLeftFadeLayer.frame = CGRect(x: 0, y: 0, width: fadeWidth, height: clipRect.height)
            let fadeLoc = Double(min(0.28, 10.0 / fadeWidth))
            let pastEdgeLoc = max(fadeLoc, 0.90)
            tilesLeftFadeLayer.locations = [
                0.0,
                NSNumber(value: fadeLoc),
                NSNumber(value: pastEdgeLoc),
                1.0,
            ]
            activeOverlayContainer.frame = CGRect(origin: .zero, size: clipRect.size)
            activePedalLineLayer.frame = activeOverlayContainer.bounds

            if let pedSprite = SheetTileRenderer.renderActivePedalSprite(metrics: metrics, scale: scale) {
                activePedalLabelLayer.contents = pedSprite.image
                activePedalLabelLayer.contentsScale = scale
                activePedalLabelLayer.bounds = CGRect(origin: .zero, size: pedSprite.size)
            }

            topVignetteLayer.frame = CGRect(x: 0, y: 0, width: size.width, height: 8)
            bottomVignetteLayer.frame = CGRect(x: 0, y: max(0, size.height - 10), width: size.width, height: 10)

            activeSpriteSet = SheetTileRenderer.renderActiveSprites(metrics: metrics, scale: scale)
            if let sprites = activeSpriteSet {
                let spriteBounds = CGRect(x: 0, y: 0, width: sprites.sideLength, height: sprites.sideLength)
                for noteLayer in activeNotePool {
                    noteLayer.bounds = spriteBounds
                    noteLayer.contentsScale = scale
                    noteLayer.spriteKind = 0
                }
            }
        }

        if rebuildHeader || refreshLayers || headerLayer.contents == nil {
            headerLayer.frame = CGRect(x: 0, y: 0, width: StaffMetrics.headerWidth, height: size.height)
            headerLayer.contentsScale = scale
            let heightBucket = Int(round(size.height * 2.0))
            let scaleBucket = Int(round(scale * 10.0))
            let headerKey = "\(song.id)|h\(heightBucket)|s\(scaleBucket)|ks\(song.meta.keySignature.sharps)|ts\(song.meta.timeSignature.numerator)-\(song.meta.timeSignature.denominator)" as NSString
            if let cachedHeader = Self.headerImageCache.object(forKey: headerKey) {
                headerLayer.contents = cachedHeader
            } else if let renderedHeader = SheetTileRenderer.renderHeader(song: song, metrics: metrics, scale: scale) {
                Self.headerImageCache.setObject(renderedHeader, forKey: headerKey)
                headerLayer.contents = renderedHeader
            }
        }

        CATransaction.commit()

        let heightBucket = Int(round(size.height * 2.0))
        let beatScaleBucket = Int(round(metrics.beatScale * 10.0))
        let scaleBucket = Int(round(scale * 10.0))
        let prefix = "\(song.id)|h\(heightBucket)|b\(beatScaleBucket)|s\(scaleBucket)|hm\(settings.handMode.rawValue)|bm\(settings.noteBadgeMode.rawValue)|ss\(settings.solfegeSystem.rawValue)|p\(settings.showPedal ? 1 : 0)|d\(settings.showDynamics ? 1 : 0)|lang\(language.rawValue)"

        tileConfig = TileRenderConfig(
            songId: song.id,
            keySignature: song.meta.keySignature,
            layout: cachedLayout,
            metrics: metrics,
            renderScale: scale,
            handMode: settings.handMode,
            language: language,
            badgeMode: settings.noteBadgeMode,
            solfegeSystem: settings.solfegeSystem,
            showPedal: settings.showPedal,
            showDynamics: settings.showDynamics,
            cacheKeyPrefix: prefix
        )
    }

    // MARK: 120Hz DisplayLink Loop

    private func startDisplayLink() {
        guard displayLink == nil else { return }
        let proxy = SheetDisplayLinkProxy(owner: self)
        let link = CADisplayLink(target: proxy, selector: #selector(SheetDisplayLinkProxy.handleFrame(_:)))
        link.preferredFrameRateRange = CAFrameRateRange(minimum: 80, maximum: 120, preferred: 120)
        link.isPaused = isAppInBackground || !(engine?.liveState.isPlaying ?? false)
        link.add(to: .main, forMode: .common)
        displayLink = link
    }

    private func syncDisplayLinkPauseState() {
        let shouldPlay = !isAppInBackground && (engine?.liveState.isPlaying ?? false)
        if displayLink?.isPaused == shouldPlay {
            displayLink?.isPaused = !shouldPlay
        }
    }

    private func stopDisplayLink() {
        displayLink?.invalidate()
        displayLink = nil
    }

    fileprivate func handleDisplayLinkTick() {
        renderLiveFrame(force: false)
        if !(engine?.liveState.isPlaying ?? false) {
            displayLink?.isPaused = true
        }
    }

    private func renderLiveFrame(force: Bool) {
        guard let engine, let config = tileConfig else { return }
        let liveMatchesSong = (engine.liveState.songId == config.songId)
        let liveBeat = liveMatchesSong ? engine.liveState.interpolatedCurrentBeat() : 0
        let livePlaying = liveMatchesSong ? engine.liveState.isPlaying : false

        if !force
            && abs(liveBeat - lastRenderedBeat) < 1e-7
            && livePlaying == lastRenderedPlaying
            && renderGeneration == lastRenderedGeneration
        {
            return
        }

        lastRenderedBeat = liveBeat
        lastRenderedPlaying = livePlaying
        lastRenderedGeneration = renderGeneration

        let metrics = config.metrics
        let beatScale = metrics.beatScale
        let clipMinX = StaffMetrics.headerWidth - 4
        let playheadX: CGFloat
        if let pages {
            let inset = (metrics.size.width - StaffMetrics.headerWidth) * 0.08
            playheadX = StaffMetrics.headerWidth + inset + CGFloat(liveBeat - pages.start(at: liveBeat)) * beatScale
        } else {
            playheadX = metrics.playheadX
        }
        let visibleLeftBeat = liveBeat - Double((playheadX - clipMinX) / beatScale)
        let visibleRightBeat = liveBeat + Double((metrics.size.width - playheadX) / beatScale)

        let firstTile = Int(floor(visibleLeftBeat / StaffMetrics.beatsPerTile))
        let lastTile = Int(floor(visibleRightBeat / StaffMetrics.beatsPerTile))
        let visibleRange = firstTile...max(firstTile, lastTile)

        let scale = config.renderScale
        let firstTileBeat = Double(firstTile) * StaffMetrics.beatsPerTile
        let rawFirstOriginX = (playheadX + CGFloat(firstTileBeat - liveBeat) * beatScale) - clipMinX
        let snappedFirstOriginX = round(rawFirstOriginX * scale) / scale
        let tileWidth = metrics.tileWidthPt

        CATransaction.begin()
        CATransaction.setDisableActions(true)

        playheadLayer.position.x = playheadX
        tilesLeftFadeLayer.isHidden = pages != nil

        // 1. Recycle off-screen tiles
        if lastVisibleTileRange != visibleRange {
            var keysToRemove: [Int] = []
            for key in visibleTileLayers.keys where !visibleRange.contains(key) {
                keysToRemove.append(key)
            }
            for key in keysToRemove {
                if let removed = visibleTileLayers.removeValue(forKey: key) {
                    removed.contents = nil
                    removed.removeFromSuperlayer()
                    recycledTileLayers.append(removed)
                }
            }
        }

        // 2. Position visible tiles (2-3 CALayers)
        for tileIdx in visibleRange {
            let originX = snappedFirstOriginX + CGFloat(tileIdx - firstTile) * tileWidth
            if let existing = visibleTileLayers[tileIdx] {
                existing.position = CGPoint(x: originX, y: 0)
            } else {
                let tileLayer = dequeueTileLayer(metrics: metrics, scale: scale)
                tileLayer.position = CGPoint(x: originX, y: 0)
                let cacheKey = config.tileCacheKey(for: tileIdx)
                if let cachedImage = Self.tileImageCache.object(forKey: cacheKey) {
                    tileLayer.contents = cachedImage
                } else if let rendered = SheetTileRenderer.renderTile(tileIndex: tileIdx, config: config) {
                    let byteCost = rendered.bytesPerRow * rendered.height
                    Self.tileImageCache.setObject(rendered, forKey: cacheKey, cost: byteCost)
                    tileLayer.contents = rendered
                }
                tilesContainerLayer.addSublayer(tileLayer)
                visibleTileLayers[tileIdx] = tileLayer
            }
        }

        // 3. Update active-note & active-pedal highlight overlays (pure GPU)
        updateActiveNoteOverlays(
            currentBeat: liveBeat,
            playheadX: playheadX,
            config: config,
            clipMinX: clipMinX
        )
        updateActivePedalOverlay(
            currentBeat: liveBeat,
            playheadX: playheadX + (snappedFirstOriginX - rawFirstOriginX),
            config: config,
            clipMinX: clipMinX
        )

        CATransaction.commit()

        // 4. Pre-warm upcoming tiles on background serial queue only when crossing tile boundaries
        if lastVisibleTileRange != visibleRange {
            lastVisibleTileRange = visibleRange
            let prefetchStart = max(-1, firstTile - 1)
            let prefetchEnd = lastTile + 2
            prefetchGate.update(prefix: config.cacheKeyPrefix, range: prefetchStart...prefetchEnd)
            scheduleTilePrewarm(indices: [lastTile + 1, lastTile + 2, firstTile - 1], config: config)
        }
    }

    private func dequeueTileLayer(metrics: StaffMetrics, scale: CGFloat) -> CALayer {
        let tileLayer = recycledTileLayers.popLast() ?? CALayer()
        tileLayer.anchorPoint = .zero
        tileLayer.bounds = CGRect(x: 0, y: 0, width: metrics.tileWidthPt, height: metrics.size.height)
        tileLayer.contentsScale = scale
        tileLayer.contentsGravity = .resize
        tileLayer.allowsEdgeAntialiasing = false
        tileLayer.edgeAntialiasingMask = []
        return tileLayer
    }

    private func scheduleTilePrewarm(indices: [Int], config: TileRenderConfig) {
        let generation = renderGeneration
        let gate = prefetchGate
        let maxTileIndex = Int(ceil(config.layout.totalBeats / StaffMetrics.beatsPerTile)) + 1

        for tileIdx in indices {
            guard tileIdx >= -1, tileIdx <= maxTileIndex else { continue }
            let cacheKey = config.tileCacheKey(for: tileIdx)
            if Self.tileImageCache.object(forKey: cacheKey) != nil { continue }
            let keyString = cacheKey as String
            if inFlightTileKeys.contains(keyString) { continue }
            inFlightTileKeys.insert(keyString)

            Self.tileRenderQueue.async { [weak self] in
                guard gate.shouldRender(prefix: config.cacheKeyPrefix, tileIndex: tileIdx) else {
                    DispatchQueue.main.async {
                        self?.inFlightTileKeys.remove(keyString)
                    }
                    return
                }
                if Self.tileImageCache.object(forKey: cacheKey) != nil {
                    DispatchQueue.main.async {
                        self?.inFlightTileKeys.remove(keyString)
                    }
                    return
                }
                let rendered = SheetTileRenderer.renderTile(tileIndex: tileIdx, config: config)
                if let rendered {
                    let byteCost = rendered.bytesPerRow * rendered.height
                    Self.tileImageCache.setObject(rendered, forKey: cacheKey, cost: byteCost)
                }
                DispatchQueue.main.async { [weak self] in
                    guard let self else { return }
                    self.inFlightTileKeys.remove(keyString)
                    guard self.renderGeneration == generation,
                          let rendered,
                          let tileLayer = self.visibleTileLayers[tileIdx],
                          tileLayer.contents == nil
                    else {
                        return
                    }
                    CATransaction.begin()
                    CATransaction.setDisableActions(true)
                    tileLayer.contents = rendered
                    CATransaction.commit()
                }
            }
        }
    }

    private func updateActiveNoteOverlays(
        currentBeat: Double,
        playheadX: CGFloat,
        config: TileRenderConfig,
        clipMinX: CGFloat
    ) {
        guard let sprites = activeSpriteSet else { return }
        let cached = config.layout
        let metrics = config.metrics
        let beatScale = metrics.beatScale
        let clipWidth = metrics.size.width - clipMinX
        let halfSide = sprites.sideLength * 0.5

        let searchStart = currentBeat - cached.maxNoteDuration - 0.01
        var idx = CachedScoreLayout.lowerBound(cached.noteStartBeats, target: searchStart)
        var activeCount = 0

        while idx < cached.segments.count {
            let startBeat = cached.noteStartBeats[idx]
            if startBeat > currentBeat { break }
            let seg = cached.segments[idx]
            if seg.endBeat > currentBeat && seg.note.startBeat <= currentBeat {
                let note = seg.note
                let handMatches = config.handMode == .both
                    || (config.handMode == .right && note.hand == .right)
                    || (config.handMode == .left && note.hand == .left)

                if handMatches {
                    let localX = playheadX + CGFloat(startBeat - currentBeat) * beatScale + seg.headOffset * metrics.lineSpacing - clipMinX
                    if localX >= -halfSide && localX <= clipWidth + halfSide {
                        let y = metrics.yForDiatonic(seg.step, hand: note.hand)
                        let isRight = note.hand == .right
                        let isHollow = seg.duration >= 1.9
                        let kind: UInt8 = seg.duration >= 3.8 ? (isRight ? 5 : 6) : (isRight ? (isHollow ? 2 : 1) : (isHollow ? 4 : 3))

                        let noteLayer: ActiveNoteLayer
                        if activeCount < activeNotePool.count {
                            noteLayer = activeNotePool[activeCount]
                        } else {
                            noteLayer = makeActiveNoteLayer()
                            noteLayer.bounds = CGRect(x: 0, y: 0, width: sprites.sideLength, height: sprites.sideLength)
                            noteLayer.contentsScale = config.renderScale
                            activeOverlayContainer.addSublayer(noteLayer)
                            activeNotePool.append(noteLayer)
                        }

                        if noteLayer.spriteKind != kind {
                            noteLayer.spriteKind = kind
                            switch kind {
                            case 1: noteLayer.contents = sprites.rhSolid
                            case 2: noteLayer.contents = sprites.rhHollow
                            case 3: noteLayer.contents = sprites.lhSolid
                            case 4: noteLayer.contents = sprites.lhHollow
                            case 5: noteLayer.contents = sprites.rhWhole
                            default: noteLayer.contents = sprites.lhWhole
                            }
                        }

                        noteLayer.position = CGPoint(x: localX, y: y)
                        if noteLayer.isHidden {
                            noteLayer.isHidden = false
                        }
                        activeCount += 1
                    }
                }
            }
            idx += 1
        }

        if activeCount < lastActiveCount {
            for i in activeCount..<lastActiveCount where i < activeNotePool.count {
                activeNotePool[i].isHidden = true
            }
        }
        lastActiveCount = activeCount
    }

    private func updateActivePedalOverlay(
        currentBeat: Double,
        playheadX: CGFloat,
        config: TileRenderConfig,
        clipMinX: CGFloat
    ) {
        let metrics = config.metrics
        guard config.showPedal && metrics.pedY > metrics.bassBottom + metrics.lineSpacing * 1.8 else {
            activePedalLabelLayer.isHidden = true
            activePedalLineLayer.isHidden = true
            return
        }

        let cached = config.layout
        let searchStart = currentBeat - cached.maxPedalDuration - 0.01
        var idx = CachedScoreLayout.lowerBound(cached.pedalStartBeats, target: searchStart)
        var activePedal: PedalEvent? = nil
        while idx < cached.pedalEvents.count {
            let pedal = cached.pedalEvents[idx]
            if pedal.startBeat > currentBeat { break }
            if currentBeat <= pedal.endBeat {
                activePedal = pedal
                break
            }
            idx += 1
        }

        guard let pedal = activePedal else {
            activePedalLabelLayer.isHidden = true
            activePedalLineLayer.isHidden = true
            return
        }

        let beatScale = metrics.beatScale
        let rawX1 = playheadX + CGFloat(pedal.startBeat - currentBeat) * beatScale
        let rawX2 = playheadX + CGFloat(pedal.endBeat - currentBeat) * beatScale
        let x1 = max(StaffMetrics.headerWidth, rawX1)
        let x2 = min(metrics.size.width - 6, rawX2)
        guard x2 - x1 > 8 else {
            activePedalLabelLayer.isHidden = true
            activePedalLineLayer.isHidden = true
            return
        }

        let localX1 = x1 - clipMinX
        let localX2 = x2 - clipMinX
        let pedY = metrics.pedY

        // Highlight active "Ped." label in warm gold
        activePedalLabelLayer.position = CGPoint(x: localX1, y: pedY)
        activePedalLabelLayer.backgroundColor = rawX1 < StaffMetrics.headerWidth
            ? SheetPalette.parchmentBottom
            : nil
        let showLabel = rawX2 - x1 >= metrics.pedalMinLabelWidth
        activePedalLabelLayer.isHidden = !showLabel

        let bracketStartX = showLabel ? localX1 + metrics.pedalLabelWidth : localX1
        let path = CGMutablePath()
        if localX2 > bracketStartX {
            BravuraSmuflGlyphs.addPedalBracket(to: path, start: bracketStartX, end: localX2,
                                               baseline: pedY + 2, hookHeight: rawX2 <= metrics.size.width - 6 ? 5 : 0)
        }
        activePedalLineLayer.path = path
        activePedalLineLayer.isHidden = false
    }

    // MARK: Interactive Tap & Drag-to-Seek

    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) {
        guard activeTouch == nil, let touch = touches.first, let metrics = currentMetrics, lastRenderedBeat.isFinite else { return }
        activeTouch = touch
        touchStartPoint = touch.location(in: self)
        dragStartBeat = lastRenderedBeat
        tapBeat = lastRenderedBeat + Double((touchStartPoint.x - playheadLayer.position.x) / metrics.beatScale)
        didExceedDragThreshold = false
    }

    override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent?) {
        guard let touch = activeTouch, touches.contains(touch),
              let metrics = currentMetrics, let cachedLayout
        else {
            return
        }
        let loc = touch.location(in: self)
        let deltaX = loc.x - touchStartPoint.x
        if abs(deltaX) > 3 || didExceedDragThreshold {
            didExceedDragThreshold = true
            let deltaBeats = -Double(deltaX / metrics.beatScale)
            let target = min(max(0, dragStartBeat + deltaBeats), cachedLayout.totalBeats)
            onSeekBeat?(target)
            renderLiveFrame(force: false)
        }
    }

    override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) {
        guard let touch = activeTouch, touches.contains(touch) else { return }
        defer {
            activeTouch = nil
            didExceedDragThreshold = false
        }
        guard !didExceedDragThreshold, let cachedLayout else { return }
        let target = min(max(0, tapBeat), cachedLayout.totalBeats)
        HapticsManager.selection()
        onSeekBeat?(target)
        renderLiveFrame(force: false)
    }

    override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) {
        if let touch = activeTouch, touches.contains(touch) {
            activeTouch = nil
            didExceedDragThreshold = false
        }
    }
}

// MARK: - SwiftUI Bridge

private struct SheetMusicRepresentable: UIViewRepresentable {
    let song: SongDefinition
    let cachedLayout: CachedScoreLayout
    let engine: PlaybackEngine
    let settings: VisualizerSettings
    let language: AppLanguage
    let onSeekBeat: (Double) -> Void

    func makeUIView(context: Context) -> SheetMusicHostView {
        let view = SheetMusicHostView(frame: .zero)
        view.configure(
            song: song,
            cachedLayout: cachedLayout,
            engine: engine,
            settings: settings,
            language: language,
            onSeekBeat: onSeekBeat
        )
        return view
    }

    func updateUIView(_ uiView: SheetMusicHostView, context: Context) {
        uiView.configure(
            song: song,
            cachedLayout: cachedLayout,
            engine: engine,
            settings: settings,
            language: language,
            onSeekBeat: onSeekBeat
        )
    }

    static func dismantleUIView(_ uiView: SheetMusicHostView, coordinator: ()) {
        uiView.tearDown()
    }
}
