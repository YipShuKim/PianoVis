import CoreGraphics
import CoreText
import UIKit
import Foundation

// MARK: - Shared A4 Engraving Constants

enum A4PageMetrics {
    static let pageWidth: CGFloat = 794 // 210mm @ 96dpi
    static let pageHeight: CGFloat = 1123 // 297mm @ 96dpi
    static let marginX: CGFloat = 48
    static let marginTop: CGFloat = 46
    static let marginBottom: CGFloat = 44
    static let contentWidth: CGFloat = pageWidth - marginX * 2 // 698

    static let trebleTopY: CGFloat = 0 // F5 = 0, bottom E4 = 40
    static let staffHeight: CGFloat = 40
    static let stepPx: CGFloat = 5 // 5px per diatonic step -> 10px between staff lines
    static let secondOffsetPx: CGFloat = 11.0 // zero rotated-ellipse + stroke overlap
    static let fingerFont: CTFont = {
        let descriptor = UIFont.systemFont(ofSize: 9.8, weight: .bold).fontDescriptor
        return CTFontCreateWithFontDescriptor(descriptor.withDesign(.serif) ?? descriptor, 9.8, nil)
    }()
    static let fingerLineGap: CGFloat = 9.5
    static let pedalLabelWidth: CGFloat = 29
    static let pedalMinLabelSliceWidth = pedalLabelWidth + 7
}

enum A4SheetDensity: String, CaseIterable, Identifiable, Sendable {
    case compact
    case standard
    case large

    var id: String { rawValue }

    struct Preset: Sendable {
        let staffScale: CGFloat
        let minSystemGap: CGFloat
        let maxSystemGap: CGFloat
        let springUnit: CGFloat
    }

    var preset: Preset {
        switch self {
        case .compact: return Preset(staffScale: 0.64, minSystemGap: 16, maxSystemGap: 30, springUnit: 29)
        case .standard: return Preset(staffScale: 0.72, minSystemGap: 20, maxSystemGap: 36, springUnit: 34)
        case .large: return Preset(staffScale: 0.84, minSystemGap: 24, maxSystemGap: 40, springUnit: 40)
        }
    }

    func label(language: AppLanguage) -> String {
        switch self {
        case .compact: return language.text("ui.sheetExport.densityCompact")
        case .standard: return language.text("ui.sheetExport.densityStandard")
        case .large: return language.text("ui.sheetExport.densityLarge")
        }
    }
}

struct A4ExportOptions: Sendable {
    var handMode: HandPracticeMode
    var noteBadgeMode: NoteBadgeMode
    var solfegeSystem: SolfegeSystem
    var showPedal: Bool
    var showDynamics: Bool
    var showChords: Bool
    var showRests: Bool
    var showShiftAndCrossover: Bool
    var showMeasureNumbers: Bool = true
    var density: A4SheetDensity
    var language: AppLanguage
    var title: String
    var subtitle: String?
    var composer: String
    var metaLine: String
    var pageFooterLeft: String
    var crossoverTag: String
    var pageNumberFormatter: @Sendable (Int, Int) -> String
}

enum A4ExportMetaBuilder {
    static func metaLine(for song: SongDefinition, language: AppLanguage) -> String {
        let bpmInt = Int(song.meta.bpm.rounded())
        let tempoText = song.meta.timeSignature.denominator == 8
            ? "♩ = \(bpmInt) (♪ = \(bpmInt * 2))"
            : "♩ = \(bpmInt)"
        var parts: [String] = [
            MusicTheory.keySignatureLabel(song.meta.keySignature, language: language),
            "\(song.meta.timeSignature.numerator)/\(song.meta.timeSignature.denominator)",
            tempoText,
        ]
        if !song.meta.tempoMarking.isEmpty {
            parts.append(MusicTheory.tempoMarkingLabel(song.meta.tempoMarking, language: language))
        }
        return parts.joined(separator: " · ")
    }
}

// MARK: - Layout Output Types

enum A4RestKind: String, Sendable {
    case whole, half, quarter, eighth, sixteenth
}

struct A4RestLayout: Sendable {
    let id: String
    let hand: Hand
    let measureIndex: Int
    let startBeat: Double
    let durationBeats: Double
    let kind: A4RestKind
    let hasDot: Bool
    let centeredInMeasure: Bool
    let x: CGFloat
    let y: CGFloat
}

struct A4NoteHeadLayout: Sendable {
    let segId: String
    let noteId: String
    let diatonicStep: Int
    let accidentalSymbol: String?
    var headOffsetX: CGFloat
    var accidentalOffsetX: CGFloat
    let y: CGFloat
    let ledgersY: [CGFloat]
    let isContinuation: Bool
}

struct A4DotLayout: Sendable {
    let x: CGFloat
    let y: CGFloat
}

struct A4MergedLedgerLayout: Sendable {
    let y: CGFloat
    let x1: CGFloat
    let x2: CGFloat
}

struct A4TupletLabelLayout: Sendable {
    let text: String
    let x: CGFloat
    let y: CGFloat
    let stemDir: Int // 1 = down, -1 = up
}

enum PianoBeam {
    static let primary: CGFloat = 4.3
    static let secondary: CGFloat = 3.6
    static let tertiary: CGFloat = 3
    static let gap: CGFloat = 6.2
    static let stem: CGFloat = 26
    static let tripleStem: CGFloat = 33
}

enum BeamStubSide: Sendable {
    case left
    case right
}

struct A4BeamSegment: Sendable {
    let x1: CGFloat
    let y1: CGFloat
    let x2: CGFloat
    let y2: CGFloat
    var stub: BeamStubSide? = nil
}

struct A4ChordLayout: Sendable {
    let key: String
    let hand: Hand
    let startBeat: Double
    let measureIndex: Int
    let x: CGFloat
    var stemDir: Int // 1 = down, -1 = up
    var stemX: CGFloat
    var stemBaseY: CGFloat
    var stemTipY: CGFloat
    let hasStem: Bool
    let isHollow: Bool
    let hasDot: Bool
    var dots: [A4DotLayout]
    var mergedLedgers: [A4MergedLedgerLayout]
    let tuplet: Int?
    let flags: Int // 0..3
    var isBeamed: Bool
    var segments: [A4NoteHeadLayout]
    let isRolled: Bool
    var arpeggioX: CGFloat?
    let hasCrossover: Bool
    let hasShift: Bool
    let badgeLines: [String]
    var badgeAnchorY: CGFloat
    var crossoverY: CGFloat
}

struct A4BeamLayout: Sendable {
    let key: String
    let hand: Hand
    let stemDir: Int
    let primary: A4BeamSegment
    let secondary: [A4BeamSegment]
    let tertiary: [A4BeamSegment]
    let tupletLabel: A4TupletLabelLayout?
}

struct A4TieLayout: Sendable {
    let id: String
    let hand: Hand
    let x1: CGFloat
    let y1: CGFloat
    let x2: CGFloat
    let y2: CGFloat
    let curveDir: Int
}

struct A4CrossoverLayout: Sendable {
    let id: String
    let x1: CGFloat
    let y1: CGFloat
    let x2: CGFloat
    let y2: CGFloat
}

struct A4PedalSliceLayout: Sendable {
    let id: String
    let x1: CGFloat
    let x2: CGFloat
    let y: CGFloat
    let showLabel: Bool
    let hasReleaseHook: Bool
    let isCompactBracket: Bool
}

struct A4DynamicLayout: Sendable {
    let id: String
    let marking: DynamicMarking
    let displayText: String?
    var x: CGFloat
    var y: CGFloat
}

struct A4ChordSymbolLayout: Sendable {
    let id: String
    let symbol: String
    let x: CGFloat
    let y: CGFloat
    let width: CGFloat
    let fontSize: CGFloat
}

struct A4SystemMeasureLayout: Sendable {
    let measureIndex: Int
    let measureNumber: Int
    let isPickupStart: Bool
    let startBeat: Double
    let endBeat: Double
    let startX: CGFloat
    let endX: CGFloat
    let timeSignature: TimeSignature
    let timeSignatureChange: TimeSignature?
    let inlineSigX: CGFloat?
    let showMeasureNumber: Bool
    let measureNumberX: CGFloat
    let isFinalMeasure: Bool
}

struct A4SystemLayout: Sendable {
    let systemIndex: Int
    let indent: CGFloat
    let pageX: CGFloat
    var pageY: CGFloat
    let pageWidth: CGFloat
    let pageHeight: CGFloat
    let scale: CGFloat
    let localWidth: CGFloat
    let localHeight: CGFloat
    let topPad: CGFloat
    let trebleTopY: CGFloat
    let bassTopY: CGFloat
    let bassBottomY: CGFloat
    let headerEndX: CGFloat
    let showInitialTimeSig: Bool
    let initialTimeSig: TimeSignature
    let initialTimeSigX: CGFloat
    let keySigX: CGFloat
    let clefX: CGFloat
    let pedalY: CGFloat
    let measureNumberY: CGFloat
    let measures: [A4SystemMeasureLayout]
    let chords: [A4ChordLayout]
    let beams: [A4BeamLayout]
    let rests: [A4RestLayout]
    var ties: [A4TieLayout]
    let crossovers: [A4CrossoverLayout]
    let pedals: [A4PedalSliceLayout]
    let dynamics: [A4DynamicLayout]
    let chordSymbols: [A4ChordSymbolLayout]
}

struct A4TitleBlock: Sendable {
    let title: String
    let subtitle: String?
    let composer: String
    let metaLine: String
    let topY: CGFloat
    let ruleY: CGFloat
}

struct A4RunningHeader: Sendable {
    let title: String
    let pageLabel: String
    let y: CGFloat
}

struct A4Footer: Sendable {
    let left: String
    let right: String
    let y: CGFloat
}

struct A4PageLayout: Sendable {
    let pageNumber: Int
    let totalPages: Int
    let isFirstPage: Bool
    let titleBlock: A4TitleBlock?
    let runningHeader: A4RunningHeader?
    let footer: A4Footer
    let systems: [A4SystemLayout]
}

struct A4ScoreDocument: Sendable {
    let pageWidth: CGFloat
    let pageHeight: CGFloat
    let marginX: CGFloat
    let keySignature: KeySignature
    let totalMeasures: Int
    let pickupBeats: Double
    let totalPages: Int
    let density: A4SheetDensity
    let noteBadgeMode: NoteBadgeMode
    let handMode: HandPracticeMode
    let crossoverTag: String
    let options: A4ExportOptions
    let pages: [A4PageLayout]
}

// MARK: - Engraving Geometry Helpers

enum A4EngravingHelpers {
    static func validMeter(_ meter: TimeSignature) -> Bool {
        meter.numerator > 0 && meter.denominator > 0 && MusicTheory.beatsPerMeasure(meter) > 0.02
    }

    static func simplifyDisplayDynamics(_ dynamics: [DynamicEvent], beatsPerMeasure: Double = 4) -> [DynamicEvent] {
        guard dynamics.count > 1 else { return dynamics }
        let sorted = dynamics.sorted { $0.beat < $1.beat }
        let bar = beatsPerMeasure.isFinite && beatsPerMeasure > 0 ? beatsPerMeasure : 4
        let gap = max(4, min(6, 2 * bar))
        let hold = max(2.5, min(4, 1.5 * bar))
        if zip(sorted, sorted.dropFirst()).allSatisfy({ $1.beat - $0.beat >= hold }) { return sorted }
        let scale: [DynamicMarking] = [.pp, .p, .mp, .mf, .f, .ff]
        let levels = sorted.map { $0.displayText == nil ? scale.firstIndex(of: $0.marking) : nil }
        var last = 0
        var result = [sorted[0]]
        for i in 1..<sorted.count {
            let d = sorted[i]
            let visible = sorted[last]
            if d.beat == visible.beat && (d == visible || (levels[i] != nil && levels[last] != nil)) { continue }
            // Preserve abrupt changes relative to either the source or the last visible mark.
            if let level = levels[i], let prev = levels[last], let source = levels[i - 1], abs(level - source) < 3 {
                let step = abs(level - prev)
                let close = d.beat - visible.beat < gap
                if step == 0 && (close || source != level) { continue }
                if step == 1 && close { continue }
                if step < 3, i + 1 < sorted.count, let next = levels[i + 1],
                   sorted[i + 1].beat - d.beat < hold, abs(next - prev) < step { continue }
            }
            last = i
            result.append(d)
        }
        return result
    }

    static let sharpOrder = [3, 0, 4, 1, 5, 2, 6] // F C G D A E B
    static let flatOrder = [6, 2, 5, 1, 4, 0, 3] // B E A D G C F

    static let trebleSharpSteps = [10, 7, 11, 8, 5, 9, 6]
    static let bassSharpSteps = [-4, -7, -3, -6, -9, -5, -8]
    static let trebleFlatSteps = [6, 9, 5, 8, 4, 7, 3]
    static let bassFlatSteps = [-8, -5, -9, -6, -10, -7, -11]

    static func staffStepToY(diatonicStep: Int, staffTopY: CGFloat, isTreble: Bool) -> CGFloat {
        let topLineStep = isTreble ? 10 : -2
        return staffTopY + CGFloat(topLineStep - diatonicStep) * A4PageMetrics.stepPx
    }

    static func computeLedgerLines(diatonicStep: Int, isTreble: Bool) -> [Int] {
        var lines: [Int] = []
        if isTreble {
            if diatonicStep <= 0 {
                var s = 0
                while s >= diatonicStep { lines.append(s); s -= 2 }
            } else if diatonicStep >= 12 {
                var s = 12
                while s <= diatonicStep { lines.append(s); s += 2 }
            }
        } else {
            if diatonicStep >= 0 {
                var s = 0
                while s <= diatonicStep { lines.append(s); s += 2 }
            } else if diatonicStep <= -12 {
                var s = -12
                while s >= diatonicStep { lines.append(s); s -= 2 }
            }
        }
        return lines
    }

    static func keyAlterationGlyph(diatonicStep: Int, sharps: Int) -> String {
        let letterIndex = MusicTheory.positiveMod(diatonicStep, 7)
        if sharps > 0 {
            let count = min(7, sharps)
            if sharpOrder.prefix(count).contains(letterIndex) { return "♯" }
        } else if sharps < 0 {
            let count = min(7, -sharps)
            if flatOrder.prefix(count).contains(letterIndex) { return "♭" }
        }
        return "♮"
    }

    static func resolveMeasureAccidental(
        midi: Int,
        diatonicStep: Int,
        rawSymbol: String?,
        isContinuation: Bool,
        keySignature: KeySignature,
        memory: inout [Int: String?]
    ) -> String? {
        if isContinuation { return nil }
        guard let prevOpt = memory[diatonicStep] else {
            if rawSymbol != nil { memory[diatonicStep] = .some(rawSymbol) }
            return rawSymbol
        }
        if rawSymbol == prevOpt { return nil }
        if rawSymbol == nil, prevOpt != nil {
            let keyDefault = MusicTheory.midiToStaffStep(midi, keySignature: keySignature)
            let cancelSym: String
            if keySignature.sharps != 0 && keyDefault.accidentalSymbol == nil {
                cancelSym = keyAlterationGlyph(diatonicStep: diatonicStep, sharps: keySignature.sharps)
            } else {
                cancelSym = "♮"
            }
            memory[diatonicStep] = .some(nil)
            return cancelSym == prevOpt ? nil : cancelSym
        }
        memory[diatonicStep] = .some(rawSymbol)
        return rawSymbol
    }

    static func classifyDuration(_ durationBeats: Double, isTriplet16: Bool = false) -> (isHollow: Bool, hasStem: Bool, hasDot: Bool, flags: Int) {
        if isTriplet16 { return (false, true, false, 2) }
        if durationBeats < 0.19 { return (false, true, false, 3) }
        if durationBeats >= 0.32 && durationBeats < 0.44 { return (false, true, true, 2) }
        if durationBeats >= 3.6 { return (true, false, false, 0) }
        if durationBeats >= 2.6 { return (true, true, true, 0) }
        if durationBeats >= 1.75 { return (true, true, false, 0) }
        if durationBeats >= 1.3 { return (false, true, true, 0) }
        if durationBeats >= 0.85 { return (false, true, false, 0) }
        if durationBeats >= 0.68 { return (false, true, true, 1) }
        if durationBeats >= 0.36 { return (false, true, false, 1) }
        return (false, true, false, 2)
    }

    static func measureBeamUnit(_ ts: TimeSignature) -> Double {
        if ts.denominator == 8 {
            return (ts.numerator % 3 == 0 && ts.numerator >= 6) ? 1.5 : MusicTheory.beatsPerMeasure(ts)
        }
        return 1.0
    }

    static func chordNoteheadOffsets(
        diatonicSteps: [Int],
        stemDir: Int,
        displacementPx: CGFloat = A4PageMetrics.secondOffsetPx,
        topDownForDownStem: Bool = true
    ) -> [CGFloat] {
        var offsets = Array(repeating: CGFloat(0), count: diatonicSteps.count)
        guard diatonicSteps.count > 1 else { return offsets }
        if stemDir == -1 || !topDownForDownStem {
            let delta = stemDir == -1 ? displacementPx : -displacementPx
            for i in 1..<diatonicSteps.count {
                if abs(diatonicSteps[i] - diatonicSteps[i - 1]) == 1 && offsets[i - 1] == 0 {
                    offsets[i] = delta
                }
            }
        } else {
            for i in stride(from: diatonicSteps.count - 2, through: 0, by: -1) {
                if abs(diatonicSteps[i + 1] - diatonicSteps[i]) == 1 && offsets[i + 1] == 0 {
                    offsets[i] = -displacementPx
                }
            }
        }
        return offsets
    }

    static func packChordAccidentals2D(
        items: [(baseY: CGFloat, headOffsetX: CGFloat, hasAccidental: Bool)],
        defaultOffset: CGFloat,
        columnSpacing: CGFloat = 9.8,
        glyphHalfHeight: CGFloat = 7.8
    ) -> (accidentalOffsets: [CGFloat], maxLeftAccReach: CGFloat) {
        var offsets = Array(repeating: defaultOffset, count: items.count)
        guard !items.isEmpty else { return (offsets, 6) }
        let minHeadX = min(CGFloat(0), items.map(\.headOffsetX).min() ?? 0)
        var columns: [[(CGFloat, CGFloat)]] = []
        var maxLeftAccReach: CGFloat = minHeadX < 0 ? -minHeadX + 6 : 6

        for i in stride(from: items.count - 1, through: 0, by: -1) {
            guard items[i].hasAccidental else { continue }
            let yCenter = items[i].baseY
            let yTop = yCenter - glyphHalfHeight
            let yBot = yCenter + glyphHalfHeight
            var chosen = 0
            while chosen < columns.count {
                let overlaps = columns[chosen].contains { (ot, ob) in min(yBot, ob) - max(yTop, ot) > 0 }
                if !overlaps { break }
                chosen += 1
            }
            if chosen == columns.count { columns.append([]) }
            columns[chosen].append((yTop, yBot))
            let targetRelChordX = minHeadX + defaultOffset - CGFloat(chosen) * columnSpacing
            offsets[i] = targetRelChordX - items[i].headOffsetX
            maxLeftAccReach = max(maxLeftAccReach, -targetRelChordX + 5)
        }
        return (offsets, maxLeftAccReach)
    }

    static func computeTieCurveDirection(
        segIdxInChord: Int,
        chordSegYs: [CGFloat],
        stemDir: Int,
        hand: Hand,
        diatonicStep: Int
    ) -> Int {
        let n = chordSegYs.count
        if n <= 1 {
            if hand == .left { return -1 }
            if diatonicStep >= 6 { return -1 }
            return stemDir == -1 ? 1 : -1
        }
        if segIdxInChord == n - 1 { return -1 }
        if segIdxInChord == 0 { return 1 }
        let gapUp = chordSegYs[segIdxInChord] - chordSegYs[segIdxInChord + 1]
        let gapDown = chordSegYs[segIdxInChord - 1] - chordSegYs[segIdxInChord]
        if gapUp > gapDown { return -1 }
        if gapDown > gapUp { return 1 }
        return segIdxInChord >= (n + 1) / 2 ? -1 : 1
    }

    static func computeChordDots(
        segments: [(diatonicStep: Int, headOffsetX: CGFloat, y: CGFloat)],
        chordX: CGFloat,
        hasDot: Bool
    ) -> [A4DotLayout] {
        guard hasDot, !segments.isEmpty else { return [] }
        let maxHeadX = segments.map { chordX + $0.headOffsetX }.max() ?? chordX
        let dotX = maxHeadX + 9.4
        let ordered = segments.sorted { $0.y < $1.y }
        var usedYs: [CGFloat] = []
        var dots: [A4DotLayout] = []
        let isOccupied: (CGFloat) -> Bool = { y in usedYs.contains { abs($0 - y) < 2.0 } }
        for seg in ordered {
            let onLine = MusicTheory.positiveMod(seg.diatonicStep, 2) == 0
            let preferred = onLine ? seg.y - A4PageMetrics.stepPx : seg.y
            var dotY = preferred
            if isOccupied(dotY) {
                if onLine && !isOccupied(seg.y + A4PageMetrics.stepPx) {
                    dotY = seg.y + A4PageMetrics.stepPx
                } else {
                    for k in 1...4 {
                        let down = preferred + CGFloat(k * 2) * A4PageMetrics.stepPx
                        if !isOccupied(down) { dotY = down; break }
                        let up = preferred - CGFloat(k * 2) * A4PageMetrics.stepPx
                        if !isOccupied(up) { dotY = up; break }
                    }
                }
            }
            usedYs.append(dotY)
            dots.append(A4DotLayout(x: dotX, y: dotY))
        }
        return dots
    }

    static func computeMergedLedgers(
        segments: [(headOffsetX: CGFloat, ledgersY: [CGFloat])],
        chordX: CGFloat
    ) -> [A4MergedLedgerLayout] {
        var ranges: [Int: (CGFloat, CGFloat)] = [:]
        for seg in segments {
            let nx = chordX + seg.headOffsetX
            for ly in seg.ledgersY {
                let key = Int((ly * 100).rounded())
                if let cur = ranges[key] {
                    ranges[key] = (min(cur.0, nx - 9.2), max(cur.1, nx + 9.2))
                } else {
                    ranges[key] = (nx - 9.2, nx + 9.2)
                }
            }
        }
        return ranges.keys.sorted().map { key in
            let r = ranges[key]!
            return A4MergedLedgerLayout(y: CGFloat(key) / 100, x1: r.0, x2: r.1)
        }
    }
}

// MARK: - Internal Builder Structures

private struct MeasureSpec {
    let measureIndex: Int
    let measureNumber: Int
    let isPickupStart: Bool
    let beat: Double
    let endBeat: Double
    let timeSignature: TimeSignature
    let timeSignatureChange: TimeSignature?
}

private struct SplitSegment {
    let segId: String
    let note: NoteEvent
    let startBeat: Double
    let durationBeats: Double
    let measureIndex: Int
    let isContinuation: Bool
    var tieToNext: Bool = false
    var tieToSegId: String? = nil
    let diatonicStep: Int
    var accidentalSymbol: String?
}

private struct ArrangedSegment {
    let base: SplitSegment
    let headOffsetX: CGFloat
    let accidentalOffsetX: CGFloat
}

private struct RawRestSpec {
    let id: String
    let hand: Hand
    let measureIndex: Int
    let startBeat: Double
    let durationBeats: Double
    let kind: A4RestKind
    let hasDot: Bool
    let centeredInMeasure: Bool
}

private struct RawChordSpec {
    let key: String
    let hand: Hand
    let startBeat: Double
    let durationBeats: Double
    let measureIndex: Int
    var beamGroupKey: String?
    let stemDir: Int
    var hasStem: Bool
    let isHollow: Bool
    var hasDot: Bool
    var tuplet: Int?
    var flags: Int
    let isRolled: Bool
    let hasCrossover: Bool
    let hasShift: Bool
    let hasLedger: Bool
    let hasAnyAccidental: Bool
    let segments: [ArrangedSegment]
    let badgeLines: [String]
    let leftExtent: CGFloat
    let rightExtent: CGFloat
    let arpeggioOffset: CGFloat?
}

private struct RawChordSymbolSpec {
    let id: String
    let measureIndex: Int
    let startBeat: Double
    let symbol: String
    let width: CGFloat
}

private struct MeasureColumn {
    let beatKey: Int
    let beat: Double
    var leftExtent: CGFloat
    var rightExtent: CGFloat
    var localX: CGFloat = 0
}

private struct PreparedMeasure {
    let spec: MeasureSpec
    let chords: [RawChordSpec]
    let rests: [RawRestSpec]
    let symbols: [RawChordSymbolSpec]
    let columns: [MeasureColumn]
    let leadPad: CGFloat
    let trailPad: CGFloat
    let minWidth: CGFloat
    let sigPad: CGFloat

    func beatToLocalX(_ beat: Double, scaleX: CGFloat = 1) -> CGFloat {
        let clampedBeat = max(spec.beat, min(spec.endBeat, beat))
        if columns.isEmpty {
            let ratio = (clampedBeat - spec.beat) / max(1e-4, spec.endBeat - spec.beat)
            return (sigPad + CGFloat(ratio) * (minWidth - sigPad)) * scaleX
        }
        if clampedBeat <= columns[0].beat + 1e-6 {
            if columns[0].beat <= spec.beat + 1e-6 {
                return columns[0].localX * scaleX
            }
            let span = max(1e-4, columns[0].beat - spec.beat)
            let t = CGFloat(max(0, (clampedBeat - spec.beat) / span))
            let startAnchor = sigPad + 6
            return (startAnchor + t * (columns[0].localX - startAnchor)) * scaleX
        }
        for i in 0..<(columns.count - 1) {
            let a = columns[i]
            let b = columns[i + 1]
            if clampedBeat <= b.beat + 1e-6 {
                let t = CGFloat((clampedBeat - a.beat) / max(1e-4, b.beat - a.beat))
                return (a.localX + t * (b.localX - a.localX)) * scaleX
            }
        }
        let last = columns[columns.count - 1]
        let span = max(1e-4, spec.endBeat - last.beat)
        let t = CGFloat(min(1, (clampedBeat - last.beat) / span))
        return (last.localX + t * (minWidth - last.localX)) * scaleX
    }
}

private struct BeamInput {
    let x: CGFloat
    let stemDir: Int
    let flags: Int
    let noteYs: [CGFloat]
    let ledgersY: [CGFloat]
    let diatonicSteps: [Int]
    let startBeat: Double
}

private struct SolvedBeam {
    let stemDir: Int
    let stemXs: [CGFloat]
    let stemBaseYs: [CGFloat]
    let stemTipYs: [CGFloat]
    let primary: A4BeamSegment
    let secondary: [A4BeamSegment]
    let tertiary: [A4BeamSegment]
    let maxStemLen: CGFloat
}

// MARK: - A4 Score Layout Builder

enum SheetA4LayoutBuilder {
    static func build(song: SongDefinition, options: A4ExportOptions) -> A4ScoreDocument {
        let (systems, totalMeasures) = buildPageSystems(song: song, options: options)
        let pages = paginateSystems(systems, options: options)
        return A4ScoreDocument(
            pageWidth: A4PageMetrics.pageWidth,
            pageHeight: A4PageMetrics.pageHeight,
            marginX: A4PageMetrics.marginX,
            keySignature: song.meta.keySignature,
            totalMeasures: totalMeasures,
            pickupBeats: song.pickupBeats,
            totalPages: pages.count,
            density: options.density,
            noteBadgeMode: options.noteBadgeMode,
            handMode: options.handMode,
            crossoverTag: options.crossoverTag,
            options: options,
            pages: pages
        )
    }

    private static func estimateBadgeWidth(_ lines: [String], fontSize: CGFloat) -> CGFloat {
        var maxW: CGFloat = 0
        for line in lines {
            var w: CGFloat = 0
            for ch in line {
                if let scalar = ch.unicodeScalars.first, scalar.value >= 0x2E80 {
                    w += fontSize * 0.95
                } else if ch == "♯" || ch == "♭" || ch == "♮" {
                    w += fontSize * 0.65
                } else if ch == "·" || ch == "." {
                    w += fontSize * 0.34
                } else {
                    w += fontSize * 0.58
                }
            }
            if w > maxW { maxW = w }
        }
        return maxW
    }

    private static func estimateChordSymbolWidth(_ symbol: String, fontSize: CGFloat) -> CGFloat {
        ceil(CGFloat(symbol.count) * fontSize * 0.64) + 12
    }

    private static func normalizeTimeSignatureChanges(
        base: TimeSignature,
        changes: [TimeSignatureChange]?,
        totalBeats: Double
    ) -> (start: TimeSignature, inline: [(beat: Double, ts: TimeSignature)]) {
        var start = A4EngravingHelpers.validMeter(base) ? base : .commonTime
        var inline: [(beat: Double, ts: TimeSignature)] = []
        guard let changes, !changes.isEmpty else { return (start, inline) }
        let sorted = changes
            .filter { $0.beat.isFinite && $0.beat >= -1e-6 && $0.beat < totalBeats - 0.02 && A4EngravingHelpers.validMeter($0.timeSignature) }
            .sorted { $0.beat < $1.beat }
        var current = start
        for ch in sorted {
            let nextTs = ch.timeSignature
            if ch.beat <= 1e-6 {
                start = nextTs
                current = nextTs
                continue
            }
            if let last = inline.last, abs(last.beat - ch.beat) <= 1e-6 {
                inline[inline.count - 1] = (ch.beat, nextTs)
                current = nextTs
                continue
            }
            if current == nextTs { continue }
            inline.append((ch.beat, nextTs))
            current = nextTs
        }
        return (start, inline)
    }

    private static func buildMeasureSpecs(song: SongDefinition) -> (specs: [MeasureSpec], boundaries: [Double], hasMeterChanges: Bool) {
        let totalBeats = song.totalBeats
        let (startTs, inlineChanges) = normalizeTimeSignatureChanges(
            base: song.meta.timeSignature,
            changes: song.timeSignatureChanges,
            totalBeats: totalBeats
        )
        let pickup = max(0, song.pickupBeats)
        var boundaries: [Double] = []
        var specs: [MeasureSpec] = []
        var cursor = 0.0
        var changeIdx = 0
        var currentTs = startTs
        var nextNumber = 1

        if pickup > 0 {
            boundaries.append(0)
            specs.append(MeasureSpec(
                measureIndex: 0,
                measureNumber: 0,
                isPickupStart: true,
                beat: 0,
                endBeat: min(pickup, totalBeats),
                timeSignature: currentTs,
                timeSignatureChange: nil
            ))
            cursor = pickup
        }

        while cursor < totalBeats - 0.02 {
            var changeTs: TimeSignature? = nil
            while changeIdx < inlineChanges.count && inlineChanges[changeIdx].beat <= cursor + 1e-6 {
                currentTs = inlineChanges[changeIdx].ts
                changeTs = currentTs
                changeIdx += 1
            }
            let barLen = MusicTheory.beatsPerMeasure(currentTs)
            var endBeat = min(totalBeats, cursor + barLen)
            if changeIdx < inlineChanges.count &&
                inlineChanges[changeIdx].beat < endBeat - 0.02 &&
                inlineChanges[changeIdx].beat > cursor + 0.02 {
                endBeat = inlineChanges[changeIdx].beat
            }
            boundaries.append(cursor)
            specs.append(MeasureSpec(
                measureIndex: specs.count,
                measureNumber: nextNumber,
                isPickupStart: false,
                beat: cursor,
                endBeat: endBeat,
                timeSignature: currentTs,
                timeSignatureChange: changeTs
            ))
            nextNumber += 1
            cursor = endBeat
        }

        boundaries.append(totalBeats)
        return (specs, boundaries, !inlineChanges.isEmpty)
    }

    private static func measureIndexOfBeat(_ beat: Double, boundaries: [Double]) -> Int {
        guard boundaries.count >= 2 else { return 0 }
        for i in 0..<(boundaries.count - 1) {
            if beat >= boundaries[i] - 1e-6 && beat < boundaries[i + 1] - 1e-6 {
                return i
            }
        }
        return max(0, boundaries.count - 2)
    }

    private static func emitRestsForGap(
        out: inout [RawRestSpec],
        hand: Hand,
        measure: MeasureSpec,
        start: Double,
        end: Double
    ) {
        let measureIndex = measure.measureIndex
        let ts = measure.timeSignature
        let origin = measure.isPickupStart ? measure.endBeat - MusicTheory.beatsPerMeasure(ts) : measure.beat
        let eighths = ts.denominator == 8 && [3, 6, 9, 12].contains(ts.numerator)
        let quarters = ts.denominator == 4 && [2, 3, 4].contains(ts.numerator)
        let eps = 1e-4
        var cursor = start
        var idx = 0
        while end - cursor >= 0.24 {
            let rel = cursor - origin
            let remaining = end - cursor
            var chunk = remaining
            if eighths || quarters {
                // Combine only complete compound beats or a complete half of 4/4.
                let group = eighths ? 1.5 : 2.0
                let aligned = abs(rel - (rel / group).rounded() * group) <= eps
                let combine = (eighths ? ts.numerator > 3 : ts.numerator == 4) && aligned && remaining >= group - eps
                let unit = combine ? group : (eighths ? 0.5 : 1.0)
                let boundary = origin + (floor((rel + eps) / unit) + 1) * unit
                chunk = min(remaining, boundary - cursor)
                if chunk < 0.24 {
                    guard boundary > cursor else { break }
                    cursor = boundary
                    continue
                }
            }
            let kind: A4RestKind
            let dur: Double
            var hasDot = false
            if chunk >= 3.8 {
                kind = .whole; dur = 4.0
            } else if chunk >= 2.85 {
                kind = .half; dur = 3.0; hasDot = true
            } else if chunk >= 1.9 {
                kind = .half; dur = 2.0
            } else if chunk >= 1.4 {
                kind = .quarter; dur = 1.5; hasDot = true
            } else if chunk >= 0.9 {
                kind = .quarter; dur = 1.0
            } else if chunk >= 0.7 {
                kind = .eighth; dur = 0.75; hasDot = true
            } else if chunk >= 0.45 {
                kind = .eighth; dur = 0.5
            } else {
                kind = .sixteenth; dur = 0.25
            }
            let actual = min(dur, chunk)
            guard cursor + actual > cursor else { break }
            out.append(RawRestSpec(
                id: "r-\(hand.rawValue)-\(measureIndex)-\(Int((cursor * 100).rounded()))-\(idx)",
                hand: hand,
                measureIndex: measureIndex,
                startBeat: cursor,
                durationBeats: actual,
                kind: kind,
                hasDot: hasDot,
                centeredInMeasure: false
            ))
            idx += 1
            cursor += actual
        }
    }

    private static func buildRestsForMeasures(specs: [MeasureSpec], activeNotes: [NoteEvent], handMode: HandPracticeMode) -> [RawRestSpec] {
        let hands: [Hand] = handMode == .both ? [.right, .left] : (handMode == .right ? [.right] : [.left])
        var rests: [RawRestSpec] = []
        for hand in hands {
            var byMeasure: [Int: [(Double, Double)]] = [:]
            for n in activeNotes where n.hand == hand {
                let ns = n.startBeat
                let ne = n.endBeat
                for m in specs {
                    if ne <= m.beat + 1e-4 { continue }
                    if ns >= m.endBeat - 1e-4 { continue }
                    let cs = max(m.beat, ns)
                    let ce = min(m.endBeat, ne)
                    if ce - cs > 1e-4 {
                        byMeasure[m.measureIndex, default: []].append((cs, ce))
                    }
                }
            }
            for m in specs {
                guard var intervals = byMeasure[m.measureIndex], !intervals.isEmpty else {
                    if m.isPickupStart {
                        emitRestsForGap(out: &rests, hand: hand, measure: m, start: m.beat, end: m.endBeat)
                    } else {
                        rests.append(RawRestSpec(
                            id: "rw-\(hand.rawValue)-\(m.measureIndex)",
                            hand: hand,
                            measureIndex: m.measureIndex,
                            startBeat: (m.beat + m.endBeat) * 0.5,
                            durationBeats: m.endBeat - m.beat,
                            kind: .whole,
                            hasDot: false,
                            centeredInMeasure: true
                        ))
                    }
                    continue
                }
                intervals.sort { $0.0 != $1.0 ? $0.0 < $1.0 : $0.1 < $1.1 }
                var merged: [(Double, Double)] = [intervals[0]]
                for cur in intervals.dropFirst() {
                    if cur.0 <= merged[merged.count - 1].1 + 0.08 {
                        merged[merged.count - 1].1 = max(merged[merged.count - 1].1, cur.1)
                    } else {
                        merged.append(cur)
                    }
                }
                var cursor = m.beat
                for (s, e) in merged {
                    emitRestsForGap(out: &rests, hand: hand, measure: m, start: cursor, end: s)
                    cursor = max(cursor, e)
                }
                emitRestsForGap(out: &rests, hand: hand, measure: m, start: cursor, end: m.endBeat)
            }
        }
        return rests
    }

    private struct ParsedChordSymbol {
        let root: String
        let triad: String
        let isSus: Bool
        let bass: String
    }

    private static func parseChordSymbol(_ symbol: String) -> ParsedChordSymbol {
        let parts = symbol.split(separator: "/", maxSplits: 1).map(String.init)
        let base = parts[0]
        let slashBass = parts.count > 1 ? parts[1] : nil
        let root: String
        let suffix: String
        if let first = base.first, "ABCDEFG".contains(first) {
            let idx1 = base.index(after: base.startIndex)
            if idx1 < base.endIndex && (base[idx1] == "#" || base[idx1] == "b") {
                let idx2 = base.index(after: idx1)
                root = String(base[..<idx2])
                suffix = String(base[idx2...])
            } else {
                root = String(base[..<idx1])
                suffix = String(base[idx1...])
            }
        } else {
            root = base
            suffix = ""
        }
        let isSus = suffix.contains("sus")
        let triad: String
        if isSus { triad = "sus" }
        else if suffix.hasPrefix("dim") { triad = "dim" }
        else if suffix.hasPrefix("aug") { triad = "aug" }
        else if suffix.hasPrefix("m") && !suffix.hasPrefix("maj") { triad = "m" }
        else { triad = "" }
        return ParsedChordSymbol(root: root, triad: triad, isSus: isSus, bass: slashBass ?? root)
    }

    private static func collectChordSymbols(
        lookup: ChordSymbolLookup,
        boundaries: [Double],
        handMode: HandPracticeMode,
        fontSize: CGFloat
    ) -> [RawChordSymbolSpec] {
        let wantedHand: ChordGroupHand? = handMode == .both ? nil : (handMode == .right ? .right : .left)
        var groups: [ChordSymbolGroup] = wantedHand == nil
            ? lookup.combined
            : lookup.combined.filter { $0.hand == wantedHand }
        let sourceByNote = handMode == .both ? lookup.byNoteId : lookup.singleHandByNoteId
        for (id, group) in sourceByNote where id == group.anchorId {
            if wantedHand == nil || group.hand == wantedHand {
                groups.append(group)
            }
        }
        groups.sort { a, b in
            if a.startBeat != b.startBeat { return a.startBeat < b.startBeat }
            return (a.hand == .both ? 1 : 0) < (b.hand == .both ? 1 : 0)
        }

        var out: [RawChordSymbolSpec] = []
        var seen: Set<String> = []
        var lastMeasure = -1
        var lastSymbol = ""
        var lastBeat = -Double.infinity
        var lastParsed: ParsedChordSymbol? = nil

        for g in groups {
            let mIdx = measureIndexOfBeat(g.startBeat, boundaries: boundaries)
            if mIdx != lastMeasure {
                seen.removeAll()
                lastMeasure = mIdx
                lastSymbol = ""
                lastBeat = -Double.infinity
                lastParsed = nil
            }
            if g.symbol == lastSymbol { continue }
            if seen.contains(g.symbol) && lastParsed?.isSus != true { continue }
            if g.startBeat - lastBeat < 0.25 - 1e-6 { continue }
            let parsed = parseChordSymbol(g.symbol)
            if let prev = lastParsed,
               !prev.isSus && !parsed.isSus,
               g.startBeat - lastBeat < 2 - 1e-6,
               parsed.root == prev.root && parsed.triad == prev.triad && parsed.bass == prev.bass {
                continue
            }
            seen.insert(g.symbol)
            lastSymbol = g.symbol
            lastBeat = g.startBeat
            lastParsed = parsed
            out.append(RawChordSymbolSpec(
                id: "sym-\(g.anchorId)",
                measureIndex: mIdx,
                startBeat: g.startBeat,
                symbol: g.symbol,
                width: estimateChordSymbolWidth(g.symbol, fontSize: fontSize)
            ))
        }
        return out
    }

    private static func computeBeamWithLedgerClearance(
        run: [BeamInput],
        staffTopY: CGFloat,
        measureStartBeat: Double,
        forceStemDir: Int? = nil,
        maxSlope: CGFloat = 0.165
    ) -> SolvedBeam {
        let hasTriple = run.contains { $0.flags >= 3 }
        let stemLength: CGFloat = hasTriple ? PianoBeam.tripleStem : PianoBeam.stem
        let minStemLength: CGFloat = hasTriple ? 29 : 23
        let stemOffsetX: CGFloat = 5.15
        let secondaryGap = PianoBeam.gap

        let avgScore = run.reduce(0) { $0 + (forceStemDir ?? $1.stemDir) }
        let stemDir = avgScore > 0 ? 1 : -1

        let first = run[0]
        let last = run[run.count - 1]
        let rawTips: [CGFloat] = run.map { r in
            stemDir == -1 ? ((r.noteYs.min() ?? 0) - stemLength) : ((r.noteYs.max() ?? 0) + stemLength)
        }
        let rawSlope = (rawTips[rawTips.count - 1] - rawTips[0]) / max(1, last.x - first.x)
        let slope = max(-maxSlope, min(maxSlope, rawSlope))

        var baseAtFirst = rawTips[0]
        for r in run {
            let expected = baseAtFirst + slope * (r.x - first.x)
            let minTip = stemDir == -1
                ? ((r.noteYs.min() ?? 0) - minStemLength)
                : ((r.noteYs.max() ?? 0) + minStemLength)
            if stemDir == -1 && expected > minTip {
                baseAtFirst -= (expected - minTip)
            } else if stemDir == 1 && expected < minTip {
                baseAtFirst += (minTip - expected)
            }
        }

        let stemXs = run.map { stemDir == -1 ? $0.x + stemOffsetX : $0.x - stemOffsetX }
        let stemBaseYs = run.map { stemDir == -1 ? ($0.noteYs.max() ?? 0) : ($0.noteYs.min() ?? 0) }
        var stemTipYs = run.map { baseAtFirst + slope * ($0.x - first.x) }

        // Push beams clear of high/low ledger-line regions (e.g., Bars 81-82 high E7 triplets).
        let staffBottomY = staffTopY + A4PageMetrics.staffHeight
        let hasSecondary = run.contains { $0.flags >= 2 }
        let beamClearance: CGFloat = hasTriple ? 20.5 : (hasSecondary ? 14.5 : 9.0)
        var shiftY: CGFloat = 0
        if stemDir == 1 {
            let hasHighAbove = run.contains { ($0.noteYs.min() ?? 0) < staffTopY - 10 }
            if hasHighAbove {
                var maxLedgerY = -CGFloat.infinity
                for r in run {
                    for ly in r.ledgersY where ly < staffTopY - 1 {
                        maxLedgerY = max(maxLedgerY, ly)
                    }
                }
                if maxLedgerY.isFinite {
                    let minAllowed = maxLedgerY + beamClearance
                    for tipY in stemTipYs where tipY < minAllowed {
                        shiftY = max(shiftY, minAllowed - tipY)
                    }
                }
            }
        } else {
            let hasLowBelow = run.contains { ($0.noteYs.max() ?? 0) > staffBottomY + 10 }
            if hasLowBelow {
                var minLedgerY = CGFloat.infinity
                for r in run {
                    for ly in r.ledgersY where ly > staffBottomY + 1 {
                        minLedgerY = min(minLedgerY, ly)
                    }
                }
                if minLedgerY.isFinite {
                    let maxAllowed = minLedgerY - beamClearance
                    for tipY in stemTipYs where tipY > maxAllowed {
                        shiftY = min(shiftY, maxAllowed - tipY)
                    }
                }
            }
        }
        stemTipYs = stemTipYs.map { $0 + shiftY }

        let primary = A4BeamSegment(
            x1: stemXs[0], y1: stemTipYs[0],
            x2: stemXs[stemXs.count - 1], y2: stemTipYs[stemTipYs.count - 1]
        )
        let dx = primary.x2 - primary.x1
        let effSlope = abs(dx) > 1e-6 ? (primary.y2 - primary.y1) / dx : 0
        let secOffset = stemDir == -1 ? secondaryGap : -secondaryGap
        let tertOffset = stemDir == -1 ? secondaryGap * 2 : -secondaryGap * 2
        let subBeatOf: (Double) -> Int = { Int(floor((($0 - measureStartBeat) + 1e-4) / 0.5)) }

        var secondary: [A4BeamSegment] = []
        var tertiary: [A4BeamSegment] = []
        func buildLevel(_ level: Int, offset: CGFloat, into out: inout [A4BeamSegment], stubLen: CGFloat) {
            for i in 0..<run.count {
                if run[i].flags < level { continue }
                let bCur = subBeatOf(run[i].startBeat)
                let canJoinNext = i + 1 < run.count && run[i + 1].flags >= level && (!hasTriple || subBeatOf(run[i + 1].startBeat) == bCur)
                let joinedPrev = i > 0 && run[i - 1].flags >= level && (!hasTriple || subBeatOf(run[i - 1].startBeat) == bCur)
                if canJoinNext {
                    out.append(A4BeamSegment(
                        x1: stemXs[i], y1: stemTipYs[i] + offset,
                        x2: stemXs[i + 1], y2: stemTipYs[i + 1] + offset
                    ))
                } else if !joinedPrev {
                    let hasNextInSub = i + 1 < run.count && (!hasTriple || subBeatOf(run[i + 1].startBeat) == bCur)
                    let dir = i == 0 || hasNextInSub ? 1 : -1
                    let x1 = stemXs[i]
                    let x2 = x1 + CGFloat(dir) * min(stubLen, abs(stemXs[i + dir] - x1) / 2)
                    out.append(A4BeamSegment(
                        x1: x1, y1: stemTipYs[i] + offset,
                        x2: x2, y2: stemTipYs[i] + offset + effSlope * (x2 - x1),
                        stub: dir > 0 ? .right : .left
                    ))
                }
            }
        }
        buildLevel(2, offset: secOffset, into: &secondary, stubLen: 9.2)
        if hasTriple { buildLevel(3, offset: tertOffset, into: &tertiary, stubLen: 9.0) }

        var maxStemLen: CGFloat = 0
        for i in 0..<run.count {
            maxStemLen = max(maxStemLen, abs(stemTipYs[i] - stemBaseYs[i]))
        }
        return SolvedBeam(
            stemDir: stemDir,
            stemXs: stemXs,
            stemBaseYs: stemBaseYs,
            stemTipYs: stemTipYs,
            primary: primary,
            secondary: secondary,
            tertiary: tertiary,
            maxStemLen: maxStemLen
        )
    }

    private static func solveBeamGroup(run: [BeamInput], staffTopY: CGFloat, measureStartBeat: Double) -> SolvedBeam {
        let allSteps = run.flatMap(\.diatonicSteps)
        let span = (allSteps.max() ?? 0) - (allSteps.min() ?? 0)
        if span > 10 {
            let up = computeBeamWithLedgerClearance(run: run, staffTopY: staffTopY, measureStartBeat: measureStartBeat, forceStemDir: -1, maxSlope: 0.32)
            let down = computeBeamWithLedgerClearance(run: run, staffTopY: staffTopY, measureStartBeat: measureStartBeat, forceStemDir: 1, maxSlope: 0.32)
            if abs(up.maxStemLen - down.maxStemLen) > 0.5 {
                return up.maxStemLen < down.maxStemLen ? up : down
            }
            let center = staffTopY + 20
            let upDist = abs((up.primary.y1 + up.primary.y2) * 0.5 - center)
            let downDist = abs((down.primary.y1 + down.primary.y2) * 0.5 - center)
            return upDist <= downDist ? up : down
        }
        return computeBeamWithLedgerClearance(run: run, staffTopY: staffTopY, measureStartBeat: measureStartBeat)
    }

    private static func snapPedalBeat(_ beat: Double, boundaries: [Double], noteOnsets: [Double], tolerance: Double = 0.06) -> Double {
        var best = beat
        var bestDist = tolerance + 1e-6
        for b in boundaries {
            let d = abs(b - beat)
            if d <= tolerance && d < bestDist {
                bestDist = d
                best = b
            }
        }
        for t in noteOnsets {
            let d = abs(t - beat)
            if d <= tolerance && d + 1e-5 < bestDist {
                bestDist = d
                best = t
            }
        }
        return best
    }

    private static func buildBalancedSystemLines(
        prepared: [PreparedMeasure],
        firstSystemHeaderW: CGFloat,
        subSystemHeaderW: CGFloat,
        firstIndent: CGFloat,
        targetSystemLocalWidth: CGFloat
    ) -> [[Int]] {
        let n = prepared.count
        if n == 0 { return [] }
        if n == 1 { return [[0]] }
        let inlineSigExtra: CGFloat = 26
        var prefix = Array(repeating: CGFloat(0), count: n + 1)
        for i in 0..<n { prefix[i + 1] = prefix[i] + prepared[i].minWidth }

        var dp = Array(repeating: Double.infinity, count: n + 1)
        var next = Array(repeating: 0, count: n + 1)
        dp[n] = 0

        for i in stride(from: n - 1, through: 0, by: -1) {
            let isFirstCandidate = i == 0
            let availForFirst = targetSystemLocalWidth - firstIndent - firstSystemHeaderW
            let availForSub = targetSystemLocalWidth - subSystemHeaderW
            for j in (i + 1)...n {
                let firstHasChange = !isFirstCandidate && prepared[i].spec.timeSignatureChange != nil
                let avail = isFirstCandidate ? availForFirst : availForSub - (firstHasChange ? inlineSigExtra : 0)
                let used = prefix[j] - prefix[i]
                if j > i + 1 && used > avail { break }
                let fill = Double(min(1, used / max(1, avail)))
                let cost: Double
                if j == n {
                    let stubPenalty = fill < 0.28 ? (0.28 - fill) * 2.2 : 0
                    cost = (1 - fill) * (1 - fill) * 0.24 + stubPenalty
                } else {
                    let slack = 1 - fill
                    cost = slack * slack + 0.015
                }
                let total = cost + dp[j]
                if total < dp[i] {
                    dp[i] = total
                    next[i] = j
                }
            }
        }

        var lines: [[Int]] = []
        var cursor = 0
        while cursor < n {
            let end = next[cursor] > cursor ? next[cursor] : cursor + 1
            lines.append(Array(cursor..<end))
            cursor = end
        }
        return lines
    }

    private static func buildPageSystems(song: SongDefinition, options: A4ExportOptions) -> (systems: [A4SystemLayout], totalMeasures: Int) {
        let preset = options.density.preset
        let scale = preset.staffScale
        let targetSystemLocalWidth = A4PageMetrics.contentWidth / scale
        let activeNotes = options.handMode == .both
            ? song.notes
            : song.notes.filter { $0.hand == (options.handMode == .right ? .right : .left) }

        let (specs, boundaries, hasMeterChanges) = buildMeasureSpecs(song: song)
        let totalMeasures = specs.filter { !$0.isPickupStart }.count

        let badgeMode = options.noteBadgeMode
        let showBadge = badgeMode != .none
        let badgeFontSize: CGFloat = badgeMode == .finger ? 9.8 : (badgeMode == .jianpu ? 9.0 : 8.2)
        let badgeLineGap: CGFloat = badgeMode == .jianpu ? 9.8 : (badgeMode == .finger ? A4PageMetrics.fingerLineGap : 9.0)
        let chordSymFontSize: CGFloat = 11.5

        let chordLookup = ChordSymbolDetector.buildLookup(
            notes: song.notes,
            keySignature: song.meta.keySignature,
            pedalEvents: song.pedalEvents
        )
        let rawChordSymbols = options.showChords
            ? collectChordSymbols(lookup: chordLookup, boundaries: boundaries, handMode: options.handMode, fontSize: chordSymFontSize)
            : []

        // Split notes across measure boundaries (and 6/8 dotted-quarter + quarter ties)
        var segments: [SplitSegment] = []
        for note in activeNotes {
            let start = note.startBeat
            let end = note.endBeat
            var cursor = start
            var partIdx = 0
            var prevSegIdx: Int? = nil

            while cursor < end - 0.005 {
                let mIdx = measureIndexOfBeat(cursor, boundaries: boundaries)
                let barEnd = mIdx + 1 < boundaries.count ? boundaries[mIdx + 1] : end
                var segEnd = min(end, barEnd)
                if mIdx < specs.count {
                    let mSpec = specs[mIdx]
                    if mSpec.timeSignature.denominator == 8 && mSpec.timeSignature.numerator == 6 {
                        let relStart = cursor - mSpec.beat
                        let rawDur = segEnd - cursor
                        if relStart <= 0.02 && rawDur >= 2.35 && rawDur <= 2.65 {
                            segEnd = min(segEnd, mSpec.beat + 1.5)
                        }
                    }
                }
                let dur = segEnd - cursor
                if dur <= 0.005 { break }

                let pos = MusicTheory.midiToStaffStep(note.midi, keySignature: song.meta.keySignature, hand: note.hand, accidental: note.accidental)
                let segId = "\(note.id)__\(partIdx)"
                let seg = SplitSegment(
                    segId: segId,
                    note: note,
                    startBeat: cursor,
                    durationBeats: dur,
                    measureIndex: mIdx,
                    isContinuation: partIdx > 0,
                    diatonicStep: pos.diatonicStep,
                    accidentalSymbol: partIdx > 0 ? nil : pos.accidentalSymbol
                )
                let newIdx = segments.count
                if let pIdx = prevSegIdx {
                    segments[pIdx].tieToNext = true
                    segments[pIdx].tieToSegId = segId
                }
                segments.append(seg)
                prevSegIdx = newIdx
                cursor = segEnd
                partIdx += 1
            }
        }

        // Per-(hand, measure) accidental memory
        var segIndicesByHM: [String: [Int]] = [:]
        for idx in segments.indices {
            let k = "\(segments[idx].note.hand.rawValue):\(segments[idx].measureIndex)"
            segIndicesByHM[k, default: []].append(idx)
        }
        for idxs in segIndicesByHM.values {
            let ordered = idxs.sorted {
                let a = segments[$0], b = segments[$1]
                return a.startBeat != b.startBeat ? a.startBeat < b.startBeat : a.diatonicStep < b.diatonicStep
            }
            var memory: [Int: String?] = [:]
            for idx in ordered {
                segments[idx].accidentalSymbol = A4EngravingHelpers.resolveMeasureAccidental(
                    midi: segments[idx].note.midi,
                    diatonicStep: segments[idx].diatonicStep,
                    rawSymbol: segments[idx].accidentalSymbol,
                    isContinuation: segments[idx].isContinuation,
                    keySignature: song.meta.keySignature,
                    memory: &memory
                )
            }
        }

        // Rolled chord anchor grouping
        var rolledAnchorByNoteId: [String: Double] = [:]
        for hand in [Hand.left, .right] {
            let handNotes = activeNotes.filter { $0.hand == hand }.sorted {
                $0.startBeat != $1.startBeat ? $0.startBeat < $1.startBeat : $0.midi < $1.midi
            }
            for cluster in LeadMelodyExtractor.groupSameHandRolledOnsets(handNotes) {
                guard cluster.notes.count >= 2, cluster.maxStart - cluster.minStart > 0.025 else { continue }
                let firstBar = measureIndexOfBeat(cluster.notes[0].startBeat, boundaries: boundaries)
                let sameBar = cluster.notes.allSatisfy { measureIndexOfBeat($0.startBeat, boundaries: boundaries) == firstBar }
                let ends = cluster.notes.map(\.endBeat)
                guard sameBar, (ends.max() ?? 0) - (ends.min() ?? 0) <= 0.35 + 1e-6 else { continue }
                for n in cluster.notes { rolledAnchorByNoteId[n.id] = cluster.minStart }
            }
        }

        var groupMap: [String: [SplitSegment]] = [:]
        var rolledKeys: Set<String> = []
        for seg in segments {
            let rolledAnchor = !seg.isContinuation ? rolledAnchorByNoteId[seg.note.id] : nil
            let groupBeat = rolledAnchor ?? seg.startBeat
            let beatKey = Int((groupBeat * 100).rounded())
            let key = "\(seg.note.hand.rawValue):\(beatKey)"
            if rolledAnchor != nil { rolledKeys.insert(key) }
            groupMap[key, default: []].append(seg)
        }

        let initialMeter = specs.first?.timeSignature ?? song.meta.timeSignature
        let defaultBeamUnit = A4EngravingHelpers.measureBeamUnit(initialMeter)
        let pickup = max(0, song.pickupBeats)
        let shiftResult = options.showShiftAndCrossover ? HandPositionShift.detect(activeNotes, handMode: options.handMode) : nil

        var rawChords: [RawChordSpec] = []
        for (key, var segs) in groupMap {
            segs.sort { $0.diatonicStep < $1.diatonicStep }
            let hand = segs[0].note.hand
            let isTreble = hand == .right
            let startBeat = segs.map(\.startBeat).min() ?? 0
            let maxOrigStart = segs.map(\.startBeat).max() ?? startBeat
            let isRolled = rolledKeys.contains(key) && segs.count >= 2 && maxOrigStart - startBeat > 0.025
            let mIdx = segs[0].measureIndex
            let minDur = segs.map { $0.durationBeats + ($0.startBeat - startBeat) }.min() ?? 0.25
            let durInfo = A4EngravingHelpers.classifyDuration(minDur)
            let midStep = isTreble ? 6 : -6
            let avgStep = Double(segs.reduce(0) { $0 + $1.diatonicStep }) / Double(segs.count)
            let stemDir = avgStep >= Double(midStep) ? 1 : -1

            let headOffsets = A4EngravingHelpers.chordNoteheadOffsets(
                diatonicSteps: segs.map(\.diatonicStep),
                stemDir: stemDir,
                displacementPx: A4PageMetrics.secondOffsetPx,
                topDownForDownStem: true
            )
            let hasLedger = segs.contains { !A4EngravingHelpers.computeLedgerLines(diatonicStep: $0.diatonicStep, isTreble: isTreble).isEmpty }
            let hasAnyAcc = segs.contains { $0.accidentalSymbol != nil }
            let tempYs = segs.map { A4EngravingHelpers.staffStepToY(diatonicStep: $0.diatonicStep, staffTopY: 0, isTreble: isTreble) }
            let packed = A4EngravingHelpers.packChordAccidentals2D(
                items: segs.enumerated().map { (tempYs[$0.offset], headOffsets[$0.offset], $0.element.accidentalSymbol != nil) },
                defaultOffset: hasLedger ? -15.5 : -13.2
            )
            let arranged = segs.enumerated().map {
                ArrangedSegment(base: $0.element, headOffsetX: headOffsets[$0.offset], accidentalOffsetX: packed.accidentalOffsets[$0.offset])
            }

            let hasCrossover = options.showShiftAndCrossover && arranged.contains { $0.base.note.isCrossover == true }
            let hasShift = shiftResult != nil && arranged.contains { !$0.base.isContinuation && shiftResult!.shiftedNoteIds.contains($0.base.note.id) }

            let badgeLines: [String]
            if !showBadge || (badgeMode != .finger && arranged[0].base.isContinuation) {
                badgeLines = []
            } else if badgeMode == .finger {
                var lines: [String] = []
                for s in arranged.sorted(by: { $0.base.note.midi > $1.base.note.midi }) where !s.base.isContinuation {
                    let finger = s.base.note.finger
                    if finger > 0 && !lines.contains(String(finger)) { lines.append(String(finger)) }
                }
                badgeLines = lines
            } else if options.showChords && arranged.contains(where: { !$0.base.isContinuation && (options.handMode == .both ? chordLookup.byNoteId : chordLookup.singleHandByNoteId)[$0.base.note.id] != nil }) {
                badgeLines = []
            } else {
                var pcs = Set(arranged.map { MusicTheory.positiveMod($0.base.note.midi, 12) })
                if pcs.count >= 3, let highest = arranged.max(by: { $0.base.note.midi < $1.base.note.midi }) {
                    let lbl = MusicTheory.formatNoteBadge(note: highest.base.note, mode: badgeMode, keySignature: song.meta.keySignature, solfegeSystem: options.solfegeSystem)
                    badgeLines = lbl.isEmpty ? [] : [lbl]
                } else {
                    var labels: [String] = []
                    for s in arranged.reversed() {
                        if arranged.count > 2 && pcs.remove(MusicTheory.positiveMod(s.base.note.midi, 12)) == nil { continue }
                        let lbl = MusicTheory.formatNoteBadge(note: s.base.note, mode: badgeMode, keySignature: song.meta.keySignature, solfegeSystem: options.solfegeSystem)
                        if !lbl.isEmpty && !labels.contains(lbl) { labels.append(lbl) }
                    }
                    badgeLines = labels
                }
            }

            var minHeadX: CGFloat = -6.0
            var maxHeadX: CGFloat = 6.0
            for s in arranged {
                let segHasLedger = !A4EngravingHelpers.computeLedgerLines(diatonicStep: s.base.diatonicStep, isTreble: isTreble).isEmpty
                minHeadX = min(minHeadX, s.headOffsetX - (segHasLedger ? 9.5 : 6.2))
                maxHeadX = max(maxHeadX, s.headOffsetX + (segHasLedger ? 9.5 : 6.2))
            }
            let maxHeadCenterX = arranged.map(\.headOffsetX).max() ?? 0
            let hasSecond = arranged.indices.contains { i in
                i > 0 && abs(arranged[i].base.diatonicStep - arranged[i - 1].base.diatonicStep) == 1
            }
            let worstLeftHeadX = hasSecond ? min(minHeadX, -A4PageMetrics.secondOffsetPx - (hasLedger ? 9.5 : 6.2)) : minHeadX
            let worstRightHeadX = hasSecond ? max(maxHeadCenterX, A4PageMetrics.secondOffsetPx) : maxHeadCenterX
            let arpeggioOffset = isRolled ? min(minHeadX, -packed.maxLeftAccReach) - 4.5 : nil
            let badgeHalfW = estimateBadgeWidth(badgeLines, fontSize: badgeFontSize) * 0.5
            let shiftHalfW: CGFloat = (hasShift && badgeMode == .finger) ? 7.5 : 0
            let crossHalfW: CGFloat = hasCrossover ? 12.0 : 0
            let accLeft = hasAnyAcc ? packed.maxLeftAccReach + 2 : packed.maxLeftAccReach

            let leftExtent = max(
                -worstLeftHeadX,
                accLeft,
                arpeggioOffset.map { -$0 + 3.5 } ?? 0,
                badgeHalfW + (shiftHalfW > 0 ? 2 : 0),
                shiftHalfW,
                crossHalfW
            )
            let rightExtent = max(
                maxHeadX,
                durInfo.hasDot ? worstRightHeadX + 13.0 : 0,
                badgeHalfW + (shiftHalfW > 0 ? 2 : 0),
                shiftHalfW,
                crossHalfW
            )

            let measure = mIdx < specs.count ? specs[mIdx] : nil
            let beamUnit = (!hasMeterChanges || measure == nil) ? defaultBeamUnit : A4EngravingHelpers.measureBeamUnit(measure!.timeSignature)
            let relBeat: Double
            if hasMeterChanges, let measure {
                relBeat = max(0, startBeat - measure.beat)
            } else if pickup > 0 && startBeat >= pickup {
                relBeat = startBeat - pickup
            } else {
                relBeat = startBeat
            }
            let beatBucket = Int(floor((relBeat + 1e-6) / beamUnit))
            let beamGroupKey = durInfo.flags > 0 ? "\(hand.rawValue):\(mIdx):\(beatBucket)" : nil

            rawChords.append(RawChordSpec(
                key: key,
                hand: hand,
                startBeat: startBeat,
                durationBeats: minDur,
                measureIndex: mIdx,
                beamGroupKey: beamGroupKey,
                stemDir: stemDir,
                hasStem: durInfo.hasStem,
                isHollow: durInfo.isHollow,
                hasDot: durInfo.hasDot,
                tuplet: nil,
                flags: durInfo.flags,
                isRolled: isRolled,
                hasCrossover: hasCrossover,
                hasShift: hasShift,
                hasLedger: hasLedger,
                hasAnyAccidental: hasAnyAcc,
                segments: arranged,
                badgeLines: badgeLines,
                leftExtent: leftExtent,
                rightExtent: rightExtent,
                arpeggioOffset: arpeggioOffset
            ))
        }

        rawChords.sort { a, b in
            if a.startBeat != b.startBeat { return a.startBeat < b.startBeat }
            return a.hand == .right && b.hand == .left
        }

        // Detect 16th-note triplets (3 equal notes inside a 0.5-beat window with 0.145...0.188 spacing).
        var rawIdxByHM: [String: [Int]] = [:]
        for idx in rawChords.indices {
            let k = "\(rawChords[idx].hand.rawValue):\(rawChords[idx].measureIndex)"
            rawIdxByHM[k, default: []].append(idx)
        }
        for idxs in rawIdxByHM.values {
            let mIdx = rawChords[idxs[0]].measureIndex
            guard mIdx < specs.count else { continue }
            let mSpec = specs[mIdx]
            let windowCount = Int(floor((mSpec.endBeat - mSpec.beat + 1e-4) / 0.5))
            guard windowCount > 0 else { continue }
            for w in 0..<windowCount {
                let ws = mSpec.beat + Double(w) * 0.5
                let we = ws + 0.5
                let winIdxs = idxs.filter { rawChords[$0].startBeat >= ws - 0.025 && rawChords[$0].startBeat < we - 0.025 }
                guard winIdxs.count == 3 else { continue }
                guard abs(rawChords[winIdxs[0]].startBeat - ws) <= 0.04 else { continue }
                let s1 = rawChords[winIdxs[1]].startBeat - rawChords[winIdxs[0]].startBeat
                let s2 = rawChords[winIdxs[2]].startBeat - rawChords[winIdxs[1]].startBeat
                if (0.145...0.188).contains(s1) && (0.145...0.188).contains(s2) &&
                    winIdxs.allSatisfy({ rawChords[$0].durationBeats < 0.21 && !rawChords[$0].isHollow }) {
                    let tKey = "\(rawChords[winIdxs[0]].hand.rawValue):\(mIdx):t16:\(w)"
                    for ci in winIdxs {
                        rawChords[ci].tuplet = 3
                        rawChords[ci].flags = 2
                        rawChords[ci].hasDot = false
                        rawChords[ci].hasStem = true
                        rawChords[ci].beamGroupKey = tKey
                    }
                }
            }
        }

        let rawRests = options.showRests ? buildRestsForMeasures(specs: specs, activeNotes: activeNotes, handMode: options.handMode) : []

        var chordsByMeasure: [Int: [RawChordSpec]] = [:]
        for c in rawChords { chordsByMeasure[c.measureIndex, default: []].append(c) }
        var restsByMeasure: [Int: [RawRestSpec]] = [:]
        for r in rawRests { restsByMeasure[r.measureIndex, default: []].append(r) }
        var symbolsByMeasure: [Int: [RawChordSymbolSpec]] = [:]
        for s in rawChordSymbols { symbolsByMeasure[s.measureIndex, default: []].append(s) }

        let splitBeamGap = options.showRests ? 0.24 : 0.45
        var beamedKeysPreview: Set<String> = []
        var previewByHM: [String: [RawChordSpec]] = [:]
        for c in rawChords {
            previewByHM["\(c.hand.rawValue):\(c.measureIndex)", default: []].append(c)
        }
        for hmList in previewByHM.values {
            var activeKey: String? = nil
            var activeRun: [RawChordSpec] = []
            var prevEnd = -Double.infinity
            let flush = {
                if activeKey != nil && activeRun.count >= 2 {
                    for r in activeRun { beamedKeysPreview.insert(r.key) }
                }
                activeKey = nil
                activeRun.removeAll()
            }
            for c in hmList {
                guard let bg = c.beamGroupKey, c.flags > 0 else {
                    flush(); prevEnd = -Double.infinity; continue
                }
                if activeKey == bg && c.startBeat - prevEnd < splitBeamGap {
                    activeRun.append(c)
                } else {
                    flush(); activeKey = bg; activeRun = [c]
                }
                let maxDur = c.segments.map(\.base.durationBeats).max() ?? c.durationBeats
                prevEnd = max(prevEnd, c.startBeat + maxDur)
            }
            flush()
        }

        let prepared: [PreparedMeasure] = specs.map { spec in
            let mChords = chordsByMeasure[spec.measureIndex] ?? []
            let mRests = restsByMeasure[spec.measureIndex] ?? []
            let mSymbols = symbolsByMeasure[spec.measureIndex] ?? []
            var colMap: [Int: MeasureColumn] = [:]

            func ensureCol(_ beat: Double) -> Int {
                let bk = Int((beat * 100).rounded())
                if colMap[bk] == nil {
                    colMap[bk] = MeasureColumn(beatKey: bk, beat: beat, leftExtent: 6, rightExtent: 6)
                }
                return bk
            }
            for c in mChords {
                let bk = ensureCol(c.startBeat)
                let isBeamed = beamedKeysPreview.contains(c.key)
                let flagExtra: CGFloat = (!isBeamed && c.flags > 0 && c.stemDir == -1) ? 9.5 : 0
                colMap[bk]!.leftExtent = max(colMap[bk]!.leftExtent, c.leftExtent)
                colMap[bk]!.rightExtent = max(colMap[bk]!.rightExtent, max(c.rightExtent, 6 + flagExtra))
            }
            for r in mRests where !r.centeredInMeasure {
                let bk = ensureCol(r.startBeat)
                colMap[bk]!.leftExtent = max(colMap[bk]!.leftExtent, 7)
                colMap[bk]!.rightExtent = max(colMap[bk]!.rightExtent, r.hasDot ? 13 : 8)
            }

            var columns = colMap.values.sorted { $0.beat < $1.beat }
            let sigPad: CGFloat = spec.timeSignatureChange != nil ? 34 : 0
            let firstLeft = columns.first?.leftExtent ?? 8
            let lastRight = columns.last?.rightExtent ?? 8
            let leadPad = max(16, firstLeft + 10) + sigPad
            let trailPad = max(15, lastRight + 9)
            let minWidth: CGFloat

            if columns.isEmpty {
                minWidth = max(58, CGFloat(spec.endBeat - spec.beat) * 26) + sigPad
            } else {
                var x = leadPad
                columns[0].localX = x
                for i in 1..<columns.count {
                    let prev = columns[i - 1]
                    let cur = columns[i]
                    let dt = max(0.06, cur.beat - prev.beat)
                    let gap = max(prev.rightExtent + cur.leftExtent + 4.8, CGFloat(sqrt(dt)) * preset.springUnit)
                    x += gap
                    columns[i].localX = x
                }
                let trailingGap = max(
                    trailPad,
                    CGFloat(sqrt(max(0.06, spec.endBeat - columns[columns.count - 1].beat))) * preset.springUnit * 0.62
                )
                minWidth = max(58 + sigPad, x + trailingGap)
            }
            return PreparedMeasure(
                spec: spec,
                chords: mChords,
                rests: mRests,
                symbols: mSymbols,
                columns: columns,
                leadPad: leadPad,
                trailPad: trailPad,
                minWidth: minWidth,
                sigPad: sigPad
            )
        }

        let keyAccCount = abs(song.meta.keySignature.sharps)
        let subSystemHeaderW = 46 + CGFloat(keyAccCount) * 10.5 + 14
        let firstSystemHeaderW = subSystemHeaderW + 24
        let firstIndent: CGFloat = 16

        let lineIndices = buildBalancedSystemLines(
            prepared: prepared,
            firstSystemHeaderW: firstSystemHeaderW,
            subSystemHeaderW: subSystemHeaderW,
            firstIndent: firstIndent,
            targetSystemLocalWidth: targetSystemLocalWidth
        )

        var sysMeasureStartX: [Int: CGFloat] = [:]
        var sysMeasureScaleX: [Int: CGFloat] = [:]
        var sysMeasurePrepared: [Int: PreparedMeasure] = [:]
        var sysHeaderEndX: [CGFloat] = []
        var sysLocalWidths: [CGFloat] = []

        for (sysIdx, line) in lineIndices.enumerated() {
            let isFirst = sysIdx == 0
            let indent = isFirst ? firstIndent : 0
            let availTotal = targetSystemLocalWidth - indent
            let baseHeaderW = isFirst ? firstSystemHeaderW : subSystemHeaderW
            let firstHasInline = !isFirst && prepared[line[0]].spec.timeSignatureChange != nil
            let headerW = baseHeaderW + (firstHasInline ? 26 : 0)
            let availBarsW = max(120, availTotal - headerW)
            let sumMinW = line.reduce(CGFloat(0)) { $0 + prepared[$1].minWidth }
            let isLast = sysIdx == lineIndices.count - 1
            let rawRatio = availBarsW / max(1, sumMinW)
            var scaleX = isLast ? min(1.42, max(0.5, rawRatio)) : max(0.45, rawRatio)
            if sumMinW * scaleX > availBarsW + 0.5 { scaleX = availBarsW / sumMinW }

            var x = headerW
            for mArrIdx in line {
                let pm = prepared[mArrIdx]
                sysMeasureStartX[pm.spec.measureIndex] = x
                sysMeasureScaleX[pm.spec.measureIndex] = scaleX
                sysMeasurePrepared[pm.spec.measureIndex] = pm
                x += pm.minWidth * scaleX
            }
            sysHeaderEndX.append(headerW)
            sysLocalWidths.append(isLast ? min(availTotal, x) : availTotal)
        }

        func beatToX(_ mIdx: Int, _ beat: Double) -> CGFloat? {
            guard let startX = sysMeasureStartX[mIdx], let scaleX = sysMeasureScaleX[mIdx], let pm = sysMeasurePrepared[mIdx] else { return nil }
            return startX + pm.beatToLocalX(beat, scaleX: scaleX)
        }

        struct SegPos {
            let sysIdx: Int
            let nx: CGFloat
            let segIdx: Int
            let chordSegYs: [CGFloat]
            let stemDir: Int
            let diatonicStep: Int
            let hand: Hand
            let localRelY: CGFloat
        }
        let nominalBeatsPerMeasure = MusicTheory.beatsPerMeasure(initialMeter)
        let displayDynamics = options.showDynamics
            ? A4EngravingHelpers.simplifyDisplayDynamics(song.dynamics, beatsPerMeasure: nominalBeatsPerMeasure)
            : []

        var segPosById: [String: SegPos] = [:]
        var systems: [A4SystemLayout] = []

        for (sysIdx, line) in lineIndices.enumerated() {
            let isFirst = sysIdx == 0
            let indent = isFirst ? firstIndent : 0
            let headerEndX = sysHeaderEndX[sysIdx]
            let localWidth = sysLocalWidths[sysIdx]
            let firstPm = prepared[line[0]]
            let showInitialTimeSig = isFirst || firstPm.spec.timeSignatureChange != nil
            let initialTimeSig = firstPm.spec.timeSignature
            let keySigX: CGFloat = 44
            let clefX: CGFloat = 12
            let initialTimeSigX = isFirst ? headerEndX - 18 : headerEndX - 16

            var sysChordsRaw: [RawChordSpec] = []
            var sysRestsRaw: [RawRestSpec] = []
            var sysSymbolsRaw: [RawChordSymbolSpec] = []
            var sysStartBeat = Double.infinity
            var sysEndBeat = -Double.infinity
            for mArrIdx in line {
                let pm = prepared[mArrIdx]
                sysStartBeat = min(sysStartBeat, pm.spec.beat)
                sysEndBeat = max(sysEndBeat, pm.spec.endBeat)
                sysChordsRaw.append(contentsOf: pm.chords)
                sysRestsRaw.append(contentsOf: pm.rests)
                sysSymbolsRaw.append(contentsOf: pm.symbols)
            }

            let sysHasDynamics = options.showDynamics && displayDynamics.contains {
                $0.beat >= sysStartBeat - 0.02 && $0.beat < sysEndBeat - 0.001
            }

            // Staff-local beam tip extremes for inter-staff gap & dynamics centering
            var trebleMaxRelY: CGFloat = 42
            var bassMinRelY: CGFloat = -2
            for c in sysChordsRaw {
                let isTreble = c.hand == .right
                let relYs = c.segments.map { A4EngravingHelpers.staffStepToY(diatonicStep: $0.base.diatonicStep, staffTopY: 0, isTreble: isTreble) }
                let stemLen: CGFloat = beamedKeysPreview.contains(c.key)
                    ? (c.flags >= 3 ? PianoBeam.tripleStem : PianoBeam.stem)
                    : (c.flags >= 3 ? 40 : (c.flags > 0 ? 35 : 25))
                if isTreble {
                    let bottom = relYs.max() ?? 0
                    trebleMaxRelY = max(trebleMaxRelY, bottom + ((c.hasStem && c.stemDir == 1) ? stemLen + 2 : 8))
                } else {
                    let top = relYs.min() ?? 0
                    bassMinRelY = min(bassMinRelY, top - ((c.hasStem && c.stemDir == -1) ? stemLen + 2 : 8))
                }
            }

            var preBeamsByHM: [String: [RawChordSpec]] = [:]
            for c in sysChordsRaw { preBeamsByHM["\(c.hand.rawValue):\(c.measureIndex)", default: []].append(c) }
            for hmList in preBeamsByHM.values {
                let hand = hmList[0].hand
                let isTreble = hand == .right
                let mStart = specs[hmList[0].measureIndex].beat
                var activeKey: String? = nil
                var activeRun: [RawChordSpec] = []
                var prevEnd = -Double.infinity
                let flushPre = {
                    if activeKey != nil && activeRun.count >= 2 {
                        let inputs = activeRun.map { r in
                            BeamInput(
                                x: beatToX(r.measureIndex, r.startBeat) ?? 0,
                                stemDir: r.stemDir,
                                flags: r.flags,
                                noteYs: r.segments.map { A4EngravingHelpers.staffStepToY(diatonicStep: $0.base.diatonicStep, staffTopY: 0, isTreble: isTreble) },
                                ledgersY: r.segments.flatMap { s in
                                    A4EngravingHelpers.computeLedgerLines(diatonicStep: s.base.diatonicStep, isTreble: isTreble).map {
                                        A4EngravingHelpers.staffStepToY(diatonicStep: $0, staffTopY: 0, isTreble: isTreble)
                                    }
                                },
                                diatonicSteps: r.segments.map(\.base.diatonicStep),
                                startBeat: r.startBeat
                            )
                        }
                        let geom = solveBeamGroup(run: inputs, staffTopY: 0, measureStartBeat: mStart)
                        let tupletExtra: CGFloat = activeRun.allSatisfy({ $0.tuplet == 3 }) ? 14 : 0
                        let extra = ceil(PianoBeam.gap * (!geom.tertiary.isEmpty ? 2 : (!geom.secondary.isEmpty ? 1 : 0)))
                        if isTreble && geom.stemDir == 1 {
                            trebleMaxRelY = max(trebleMaxRelY, max(geom.primary.y1, geom.primary.y2) + extra + tupletExtra + 4)
                        } else if !isTreble && geom.stemDir == -1 {
                            bassMinRelY = min(bassMinRelY, min(geom.primary.y1, geom.primary.y2) - extra - tupletExtra - 4)
                        }
                    }
                    activeKey = nil
                    activeRun.removeAll()
                }
                for item in hmList {
                    guard let bg = item.beamGroupKey, item.flags > 0 else {
                        flushPre(); prevEnd = -Double.infinity; continue
                    }
                    if activeKey == bg && item.startBeat - prevEnd < splitBeamGap {
                        activeRun.append(item)
                    } else {
                        flushPre(); activeKey = bg; activeRun = [item]
                    }
                    let maxDur = item.segments.map(\.base.durationBeats).max() ?? item.durationBeats
                    prevEnd = max(prevEnd, item.startBeat + maxDur)
                }
                flushPre()
            }

            let interStaffGap: CGFloat = sysHasDynamics ? 24 : 14
            let bassTopY = max(CGFloat(88), ceil(trebleMaxRelY - bassMinRelY + interStaffGap))
            let bassBottomY = bassTopY + A4PageMetrics.staffHeight
            let dynamicsMidY = ((trebleMaxRelY + (bassTopY + bassMinRelY)) * 0.5 + 4).rounded()

            var chords: [A4ChordLayout] = []
            for c in sysChordsRaw {
                let x = beatToX(c.measureIndex, c.startBeat) ?? headerEndX + 16
                let isTreble = c.hand == .right
                let staffTop = isTreble ? A4PageMetrics.trebleTopY : bassTopY
                let segs: [A4NoteHeadLayout] = c.segments.map { s in
                    let y = A4EngravingHelpers.staffStepToY(diatonicStep: s.base.diatonicStep, staffTopY: staffTop, isTreble: isTreble)
                    let ledgersY = A4EngravingHelpers.computeLedgerLines(diatonicStep: s.base.diatonicStep, isTreble: isTreble).map {
                        A4EngravingHelpers.staffStepToY(diatonicStep: $0, staffTopY: staffTop, isTreble: isTreble)
                    }
                    return A4NoteHeadLayout(
                        segId: s.base.segId,
                        noteId: s.base.note.id,
                        diatonicStep: s.base.diatonicStep,
                        accidentalSymbol: s.base.accidentalSymbol,
                        headOffsetX: s.headOffsetX,
                        accidentalOffsetX: s.accidentalOffsetX,
                        y: y,
                        ledgersY: ledgersY,
                        isContinuation: s.base.isContinuation
                    )
                }
                let ys = segs.map(\.y)
                let topY = ys.min() ?? staffTop
                let botY = ys.max() ?? staffTop
                let stemX = c.stemDir == -1 ? x + 5.15 : x - 5.15
                let stemBaseY = c.stemDir == -1 ? botY : topY
                let stemLen: CGFloat = beamedKeysPreview.contains(c.key)
                    ? (c.flags >= 3 ? PianoBeam.tripleStem : PianoBeam.stem)
                    : (c.flags >= 3 ? 40 : (c.flags > 0 ? 35 : 25))
                let stemTipY = c.stemDir == -1 ? min(topY - stemLen, staffTop + 20) : max(botY + stemLen, staffTop + 20)
                let arpeggioX = (c.isRolled && c.arpeggioOffset != nil) ? x + c.arpeggioOffset! : nil
                let dots = A4EngravingHelpers.computeChordDots(segments: segs.map { ($0.diatonicStep, $0.headOffsetX, $0.y) }, chordX: x, hasDot: c.hasDot)
                let mergedLedgers = A4EngravingHelpers.computeMergedLedgers(segments: segs.map { ($0.headOffsetX, $0.ledgersY) }, chordX: x)
                chords.append(A4ChordLayout(
                    key: c.key,
                    hand: c.hand,
                    startBeat: c.startBeat,
                    measureIndex: c.measureIndex,
                    x: x,
                    stemDir: c.stemDir,
                    stemX: stemX,
                    stemBaseY: stemBaseY,
                    stemTipY: stemTipY,
                    hasStem: c.hasStem,
                    isHollow: c.isHollow,
                    hasDot: c.hasDot,
                    dots: dots,
                    mergedLedgers: mergedLedgers,
                    tuplet: c.tuplet,
                    flags: c.flags,
                    isBeamed: false,
                    segments: segs,
                    isRolled: c.isRolled,
                    arpeggioX: arpeggioX,
                    hasCrossover: c.hasCrossover,
                    hasShift: c.hasShift,
                    badgeLines: c.badgeLines,
                    badgeAnchorY: 0,
                    crossoverY: 0
                ))
            }

            // Build beams per (hand, measure)
            var idxByHM: [String: [Int]] = [:]
            for i in sysChordsRaw.indices {
                idxByHM["\(sysChordsRaw[i].hand.rawValue):\(sysChordsRaw[i].measureIndex)", default: []].append(i)
            }
            var beams: [A4BeamLayout] = []
            for items in idxByHM.values {
                var activeKey: String? = nil
                var activeRun: [Int] = []
                var prevEnd = -Double.infinity
                var runIdx = 0
                let flush = {
                    if let key = activeKey, activeRun.count >= 2 {
                        let firstIdx = activeRun[0]
                        let staffTop = chords[firstIdx].hand == .right ? A4PageMetrics.trebleTopY : bassTopY
                        let mStart = specs[sysChordsRaw[firstIdx].measureIndex].beat
                        let inputs = activeRun.map { ci in
                            BeamInput(
                                x: chords[ci].x,
                                stemDir: chords[ci].stemDir,
                                flags: chords[ci].flags,
                                noteYs: chords[ci].segments.map(\.y),
                                ledgersY: chords[ci].segments.flatMap(\.ledgersY),
                                diatonicSteps: chords[ci].segments.map(\.diatonicStep),
                                startBeat: sysChordsRaw[ci].startBeat
                            )
                        }
                        let geom = solveBeamGroup(run: inputs, staffTopY: staffTop, measureStartBeat: mStart)
                        for (pos, ci) in activeRun.enumerated() {
                            let stemChanged = chords[ci].stemDir != geom.stemDir
                            chords[ci].stemDir = geom.stemDir
                            chords[ci].stemX = geom.stemXs[pos]
                            chords[ci].stemBaseY = geom.stemBaseYs[pos]
                            chords[ci].stemTipY = geom.stemTipYs[pos]
                            chords[ci].isBeamed = true
                            if stemChanged && chords[ci].segments.count > 1 {
                                let newOffsets = A4EngravingHelpers.chordNoteheadOffsets(
                                    diatonicSteps: chords[ci].segments.map(\.diatonicStep),
                                    stemDir: geom.stemDir,
                                    displacementPx: A4PageMetrics.secondOffsetPx,
                                    topDownForDownStem: true
                                )
                                let packed = A4EngravingHelpers.packChordAccidentals2D(
                                    items: chords[ci].segments.enumerated().map { ($0.element.y, newOffsets[$0.offset], $0.element.accidentalSymbol != nil) },
                                    defaultOffset: sysChordsRaw[ci].hasLedger ? -15.5 : -13.2
                                )
                                var minHeadX: CGFloat = -6.0
                                for idx in chords[ci].segments.indices {
                                    chords[ci].segments[idx].headOffsetX = newOffsets[idx]
                                    chords[ci].segments[idx].accidentalOffsetX = packed.accidentalOffsets[idx]
                                    minHeadX = min(minHeadX, newOffsets[idx] - (chords[ci].segments[idx].ledgersY.isEmpty ? 6.2 : 9.5))
                                }
                                chords[ci].dots = A4EngravingHelpers.computeChordDots(
                                    segments: chords[ci].segments.map { ($0.diatonicStep, $0.headOffsetX, $0.y) },
                                    chordX: chords[ci].x,
                                    hasDot: chords[ci].hasDot
                                )
                                chords[ci].mergedLedgers = A4EngravingHelpers.computeMergedLedgers(
                                    segments: chords[ci].segments.map { ($0.headOffsetX, $0.ledgersY) },
                                    chordX: chords[ci].x
                                )
                                if chords[ci].isRolled {
                                    chords[ci].arpeggioX = chords[ci].x + min(minHeadX, -packed.maxLeftAccReach) - 4.5
                                }
                            }
                        }
                        var tupletLabel: A4TupletLabelLayout? = nil
                        if activeRun.count == 3 && activeRun.allSatisfy({ chords[$0].tuplet == 3 }) {
                            let midX = (geom.primary.x1 + geom.primary.x2) * 0.5
                            let midY = (geom.primary.y1 + geom.primary.y2) * 0.5
                            tupletLabel = A4TupletLabelLayout(
                                text: "3",
                                x: midX,
                                y: geom.stemDir == -1 ? midY - 6 : midY + 12.5,
                                stemDir: geom.stemDir
                            )
                        }
                        beams.append(A4BeamLayout(
                            key: "\(key):\(runIdx)",
                            hand: chords[firstIdx].hand,
                            stemDir: geom.stemDir,
                            primary: geom.primary,
                            secondary: geom.secondary,
                            tertiary: geom.tertiary,
                            tupletLabel: tupletLabel
                        ))
                        runIdx += 1
                    }
                    activeKey = nil
                    activeRun.removeAll()
                }
                for ci in items {
                    let raw = sysChordsRaw[ci]
                    guard let bg = raw.beamGroupKey, chords[ci].flags > 0 else {
                        flush(); prevEnd = -Double.infinity; continue
                    }
                    if activeKey == bg && raw.startBeat - prevEnd < splitBeamGap {
                        activeRun.append(ci)
                    } else {
                        flush(); activeKey = bg; activeRun = [ci]
                    }
                    let maxDur = raw.segments.map(\.base.durationBeats).max() ?? raw.durationBeats
                    prevEnd = max(prevEnd, raw.startBeat + maxDur)
                }
                flush()
            }

            // Record segment coordinates for ties
            for c in chords {
                let ys = c.segments.map(\.y)
                for (i, s) in c.segments.enumerated() {
                    segPosById[s.segId] = SegPos(
                        sysIdx: sysIdx,
                        nx: c.x + s.headOffsetX,
                        segIdx: i,
                        chordSegYs: ys,
                        stemDir: c.stemDir,
                        diatonicStep: s.diatonicStep,
                        hand: c.hand,
                        localRelY: s.y
                    )
                }
            }

            let fingerCenterOffset = CTFontGetCapHeight(A4PageMetrics.fingerFont) * 0.5
            // Badge & crossover anchors + vertical bounds
            var minTopY: CGFloat = A4PageMetrics.trebleTopY - 12
            var maxBotY: CGFloat = bassBottomY + 14
            for i in chords.indices {
                let ys = chords[i].segments.map(\.y)
                let topMostY = ys.min() ?? 0
                let botMostY = ys.max() ?? 0
                let extraStack = chords[i].badgeLines.count > 1 ? CGFloat(chords[i].badgeLines.count - 1) * badgeLineGap : 0
                let isShiftFinger = showBadge && badgeMode == .finger && chords[i].hasShift
                let isSingleDigitShift = isShiftFinger && chords[i].badgeLines.count == 1 && (chords[i].badgeLines.first?.count ?? 0) <= 1
                let ringOuterR: CGFloat = (isSingleDigitShift ? 7.2 : 6.6) + 1.15 / 2
                if chords[i].hand == .right {
                    let stemTop = (chords[i].hasStem && chords[i].stemDir == -1) ? chords[i].stemTipY : topMostY
                    let obstacleTop = min(A4PageMetrics.trebleTopY, topMostY - 4.5, stemTop)
                    let badgeAnchorY: CGFloat = isShiftFinger
                        ? obstacleTop - 5 - ringOuterR + fingerCenterOffset
                        : min(A4PageMetrics.trebleTopY - 9, stemTop - 8)
                    let topBadgeY = badgeAnchorY - extraStack
                    let visualTop: CGFloat
                    if !chords[i].badgeLines.isEmpty {
                        visualTop = isShiftFinger
                            ? topBadgeY - fingerCenterOffset - ringOuterR
                            : topBadgeY - badgeFontSize * 0.9
                    } else {
                        visualTop = min(A4PageMetrics.trebleTopY - 6, stemTop - 4)
                    }
                    let crossoverY = visualTop - 9
                    chords[i].badgeAnchorY = badgeAnchorY
                    chords[i].crossoverY = crossoverY
                    minTopY = min(minTopY, min(topMostY - 9, stemTop - 7))
                    if chords[i].hasCrossover { minTopY = min(minTopY, crossoverY - 8) }
                    else if !chords[i].badgeLines.isEmpty { minTopY = min(minTopY, visualTop - 5) }
                } else {
                    let stemBot = (chords[i].hasStem && chords[i].stemDir == 1) ? chords[i].stemTipY : botMostY
                    let obstacleBot = max(bassBottomY, botMostY + 4.5, stemBot)
                    let badgeAnchorY: CGFloat = isShiftFinger
                        ? obstacleBot + 5 + ringOuterR + fingerCenterOffset
                        : max(bassBottomY + 13, stemBot + 12)
                    let botBadgeY = badgeAnchorY + extraStack
                    let visualBot: CGFloat
                    if !chords[i].badgeLines.isEmpty {
                        visualBot = isShiftFinger
                            ? botBadgeY - fingerCenterOffset + ringOuterR
                            : botBadgeY + 4.5
                    } else {
                        visualBot = max(bassBottomY + 6, stemBot + 5)
                    }
                    let crossoverY = visualBot + 9.5
                    chords[i].badgeAnchorY = badgeAnchorY
                    chords[i].crossoverY = crossoverY
                    maxBotY = max(maxBotY, max(botMostY + 10, stemBot + 8))
                    if chords[i].hasCrossover { maxBotY = max(maxBotY, crossoverY + 7) }
                    else if !chords[i].badgeLines.isEmpty { maxBotY = max(maxBotY, visualBot + 4) }
                }
            }
            for b in beams {
                if b.hand == .right && b.stemDir == -1 {
                    minTopY = min(minTopY, min(b.primary.y1, b.primary.y2) - 8)
                    if let lbl = b.tupletLabel { minTopY = min(minTopY, lbl.y - 10) }
                } else if b.hand == .left && b.stemDir == 1 {
                    maxBotY = max(maxBotY, max(b.primary.y1, b.primary.y2) + 8)
                    if let lbl = b.tupletLabel { maxBotY = max(maxBotY, lbl.y + 6) }
                }
            }

            // Rests
            var rests: [A4RestLayout] = []
            for r in sysRestsRaw {
                guard let mStartX = sysMeasureStartX[r.measureIndex],
                      let mScale = sysMeasureScaleX[r.measureIndex],
                      let pm = sysMeasurePrepared[r.measureIndex] else { continue }
                let x = r.centeredInMeasure ? mStartX + (pm.minWidth * mScale) * 0.5 : (beatToX(r.measureIndex, r.startBeat) ?? mStartX + 12)
                let y = (r.hand == .right ? A4PageMetrics.trebleTopY : bassTopY) + 20
                rests.append(A4RestLayout(
                    id: r.id, hand: r.hand, measureIndex: r.measureIndex,
                    startBeat: r.startBeat, durationBeats: r.durationBeats,
                    kind: r.kind, hasDot: r.hasDot, centeredInMeasure: r.centeredInMeasure, x: x, y: y
                ))
            }

            // Dynamics (clamped away from barlines and spaced >= 18px apart)
            var dynamics: [A4DynamicLayout] = []
            if options.showDynamics {
                for (di, d) in displayDynamics.enumerated() {
                    if d.beat < sysStartBeat - 0.02 || d.beat >= sysEndBeat - 0.001 { continue }
                    let mIdx = measureIndexOfBeat(d.beat, boundaries: boundaries)
                    guard let bx = beatToX(mIdx, d.beat) else { continue }
                    let mStartX = sysMeasureStartX[mIdx] ?? headerEndX
                    let dx = max(mStartX + 12, min(localWidth - 10, bx))
                    let dy = max(trebleMaxRelY + 11, min(bassTopY + bassMinRelY - 5, dynamicsMidY))
                    dynamics.append(A4DynamicLayout(id: "dyn-\(sysIdx)-\(di)", marking: d.marking, displayText: d.displayText, x: dx, y: dy))
                }
                dynamics.sort { $0.x < $1.x }
                if dynamics.count > 1 {
                    for i in 1..<dynamics.count {
                        if dynamics[i].x < dynamics[i - 1].x + 18 {
                            dynamics[i].x = min(localWidth - 10, dynamics[i - 1].x + 18)
                        }
                    }
                }
            }

            // Chord symbols above treble
            var chordSymbols: [A4ChordSymbolLayout] = []
            if !sysSymbolsRaw.isEmpty {
                var rowEnds: [CGFloat] = []
                let rowHeight = chordSymFontSize + 7
                for s in sysSymbolsRaw {
                    guard let bx = beatToX(s.measureIndex, s.startBeat) else { continue }
                    let half = s.width * 0.5
                    let x = max(headerEndX + half, min(localWidth - half - 2, bx))
                    var row = 0
                    while row < rowEnds.count && rowEnds[row] + 4 > x - half { row += 1 }
                    if row == rowEnds.count { rowEnds.append(x + half) } else { rowEnds[row] = x + half }
                    chordSymbols.append(A4ChordSymbolLayout(
                        id: s.id, symbol: s.symbol, x: x,
                        y: minTopY - 9 - CGFloat(row) * rowHeight,
                        width: s.width, fontSize: chordSymFontSize
                    ))
                }
                if !rowEnds.isEmpty {
                    minTopY = minTopY - 9 - CGFloat(rowEnds.count - 1) * rowHeight - 12
                }
            }

            // Editorial system-start measure numbers (ON by default, anchored above left edge of treble staff)
            let showMeasureNumbers = options.showMeasureNumbers
            let sysHasMeasureNumber = showMeasureNumbers && sysIdx > 0 && prepared[line[0]].spec.measureNumber > 0
            var measureNumberY: CGFloat = A4PageMetrics.trebleTopY - 12
            if sysHasMeasureNumber {
                for cs in chordSymbols where cs.x - cs.width * 0.5 < 42 {
                    measureNumberY = min(measureNumberY, cs.y - cs.fontSize * 0.5 - 8)
                }
                minTopY = min(minTopY, measureNumberY - 10)
            }

            // Sustain pedal slices (snap written marks to nearby barlines/onsets without altering audio data)
            var pedals: [A4PedalSliceLayout] = []
            let pedalY = maxBotY + 14
            if options.showPedal && !song.pedalEvents.isEmpty {
                let sysOnsets = Array(Set(sysChordsRaw.map { (($0.startBeat * 1000).rounded()) / 1000 })).sorted()
                var sysRawPedals: [(pi: Int, x1: CGFloat, x2Raw: CGFloat, isFirst: Bool, isLast: Bool)] = []
                for (pi, p) in song.pedalEvents.enumerated() {
                    let sStart = snapPedalBeat(p.startBeat, boundaries: boundaries, noteOnsets: sysOnsets)
                    let sEnd = snapPedalBeat(p.endBeat, boundaries: boundaries, noteOnsets: sysOnsets)
                    let dispStart = sEnd > sStart + 0.05 ? sStart : p.startBeat
                    let dispEnd = sEnd > sStart + 0.05 ? sEnd : p.endBeat
                    if dispEnd <= sysStartBeat + 0.01 || dispStart >= sysEndBeat - 0.01 { continue }
                    let clampedStart = max(sysStartBeat, dispStart)
                    let clampedEnd = min(sysEndBeat, dispEnd)
                    let isFirstSlice = dispStart >= sysStartBeat - 0.01
                    let isLastSlice = dispEnd <= sysEndBeat + 0.01
                    let mStart = measureIndexOfBeat(clampedStart, boundaries: boundaries)
                    let mEnd = measureIndexOfBeat(max(clampedStart, clampedEnd - 0.005), boundaries: boundaries)
                    let x1Raw = beatToX(mStart, clampedStart) ?? (headerEndX + 4)
                    let x1 = max(headerEndX + 2, x1Raw)
                    let x2Raw = clampedEnd >= sysEndBeat - 0.005 ? (localWidth - 2) : (beatToX(mEnd, clampedEnd) ?? (localWidth - 2))
                    sysRawPedals.append((pi, x1, x2Raw, isFirstSlice, isLastSlice))
                }
                for idx in sysRawPedals.indices {
                    let cur = sysRawPedals[idx]
                    let next = idx + 1 < sysRawPedals.count ? sysRawPedals[idx + 1] : nil
                    var x2Limit = localWidth - 2
                    if cur.isLast { x2Limit = cur.x2Raw - 3 }
                    if let next, next.x1 - 3 < x2Limit { x2Limit = next.x1 - 3 }
                    let x2 = max(cur.x1 + 6, min(localWidth - 2, x2Limit))
                    let isCompact = cur.isFirst && (x2 - cur.x1) < A4PageMetrics.pedalMinLabelSliceWidth
                    pedals.append(A4PedalSliceLayout(
                        id: "ped-\(sysIdx)-\(cur.pi)",
                        x1: cur.x1, x2: x2, y: pedalY,
                        showLabel: cur.isFirst && !isCompact,
                        hasReleaseHook: cur.isLast,
                        isCompactBracket: isCompact
                    ))
                }
                if !pedals.isEmpty { maxBotY = pedalY + 12 }
            }

            // Measures geometry
            let sysMeasures: [A4SystemMeasureLayout] = line.enumerated().map { (posIdx, mArrIdx) in
                let pm = prepared[mArrIdx]
                let startX = sysMeasureStartX[pm.spec.measureIndex]!
                let mScale = sysMeasureScaleX[pm.spec.measureIndex]!
                let endX = startX + pm.minWidth * mScale
                let showBarNum = showMeasureNumbers && posIdx == 0 && pm.spec.measureNumber > 0 && sysIdx > 0
                return A4SystemMeasureLayout(
                    measureIndex: pm.spec.measureIndex,
                    measureNumber: pm.spec.measureNumber,
                    isPickupStart: pm.spec.isPickupStart,
                    startBeat: pm.spec.beat,
                    endBeat: pm.spec.endBeat,
                    startX: startX,
                    endX: endX,
                    timeSignature: pm.spec.timeSignature,
                    timeSignatureChange: (posIdx == 0 && !isFirst) ? nil : pm.spec.timeSignatureChange,
                    inlineSigX: (posIdx > 0 && pm.spec.timeSignatureChange != nil) ? startX + 16 : nil,
                    showMeasureNumber: showBarNum,
                    measureNumberX: (posIdx == 0 && !isFirst) ? 2 : startX + 3,
                    isFinalMeasure: pm.spec.measureIndex == specs.count - 1
                )
            }

            // Crossovers within this system
            var crossovers: [A4CrossoverLayout] = []
            if options.showShiftAndCrossover {
                let crossNotes = activeNotes.filter {
                    $0.isCrossover == true && $0.startBeat >= sysStartBeat - 0.02 && $0.startBeat < sysEndBeat - 0.001
                }
                if crossNotes.count >= 2 {
                    for i in 0..<(crossNotes.count - 1) {
                        let a = crossNotes[i], b = crossNotes[i + 1]
                        if a.hand == b.hand || b.startBeat - a.startBeat > 1.6 { continue }
                        let ma = measureIndexOfBeat(a.startBeat, boundaries: boundaries)
                        let mb = measureIndexOfBeat(b.startBeat, boundaries: boundaries)
                        guard let x1 = beatToX(ma, a.startBeat), let x2 = beatToX(mb, b.startBeat) else { continue }
                        let pa = MusicTheory.midiToStaffStep(a.midi, keySignature: song.meta.keySignature, hand: a.hand, accidental: a.accidental)
                        let pb = MusicTheory.midiToStaffStep(b.midi, keySignature: song.meta.keySignature, hand: b.hand, accidental: b.accidental)
                        let ya = A4EngravingHelpers.staffStepToY(diatonicStep: pa.diatonicStep, staffTopY: a.hand == .right ? A4PageMetrics.trebleTopY : bassTopY, isTreble: a.hand == .right)
                        let yb = A4EngravingHelpers.staffStepToY(diatonicStep: pb.diatonicStep, staffTopY: b.hand == .right ? A4PageMetrics.trebleTopY : bassTopY, isTreble: b.hand == .right)
                        crossovers.append(A4CrossoverLayout(id: "cx-\(sysIdx)-\(a.id)-\(b.id)", x1: x1, y1: ya, x2: x2, y2: yb))
                    }
                }
            }

            let topPad = max(CGFloat(24), ceil(-minTopY))
            let localHeight = topPad + ceil(maxBotY + 6)
            systems.append(A4SystemLayout(
                systemIndex: sysIdx,
                indent: indent,
                pageX: A4PageMetrics.marginX + indent * scale,
                pageY: 0,
                pageWidth: localWidth * scale,
                pageHeight: localHeight * scale,
                scale: scale,
                localWidth: localWidth,
                localHeight: localHeight,
                topPad: topPad,
                trebleTopY: A4PageMetrics.trebleTopY,
                bassTopY: bassTopY,
                bassBottomY: bassBottomY,
                headerEndX: headerEndX,
                showInitialTimeSig: showInitialTimeSig,
                initialTimeSig: initialTimeSig,
                initialTimeSigX: initialTimeSigX,
                keySigX: keySigX,
                clefX: clefX,
                pedalY: pedalY,
                measureNumberY: measureNumberY,
                measures: sysMeasures,
                chords: chords,
                beams: beams,
                rests: rests,
                ties: [],
                crossovers: crossovers,
                pedals: pedals,
                dynamics: dynamics,
                chordSymbols: chordSymbols
            ))
        }

        // Cross-system ties
        for seg in segments {
            guard seg.tieToNext, let toId = seg.tieToSegId,
                  let fromPos = segPosById[seg.segId], let toPos = segPosById[toId] else { continue }
            let curveDir = A4EngravingHelpers.computeTieCurveDirection(
                segIdxInChord: fromPos.segIdx,
                chordSegYs: fromPos.chordSegYs,
                stemDir: fromPos.stemDir,
                hand: fromPos.hand,
                diatonicStep: fromPos.diatonicStep
            )
            if fromPos.sysIdx == toPos.sysIdx {
                systems[fromPos.sysIdx].ties.append(A4TieLayout(
                    id: "t-\(seg.segId)-\(toId)", hand: fromPos.hand,
                    x1: fromPos.nx + 5.2, y1: fromPos.localRelY,
                    x2: toPos.nx - 5.2, y2: toPos.localRelY, curveDir: curveDir
                ))
            } else {
                let fromSys = systems[fromPos.sysIdx]
                let toSys = systems[toPos.sysIdx]
                systems[fromPos.sysIdx].ties.append(A4TieLayout(
                    id: "t-out-\(seg.segId)", hand: fromPos.hand,
                    x1: fromPos.nx + 5.2, y1: fromPos.localRelY,
                    x2: min(fromSys.localWidth - 1, fromPos.nx + 28), y2: fromPos.localRelY, curveDir: curveDir
                ))
                systems[toPos.sysIdx].ties.append(A4TieLayout(
                    id: "t-in-\(toId)", hand: toPos.hand,
                    x1: max(toSys.headerEndX + 2, toPos.nx - 22), y1: toPos.localRelY,
                    x2: toPos.nx - 5.2, y2: toPos.localRelY, curveDir: curveDir
                ))
            }
        }

        return (systems, totalMeasures)
    }

    private static func paginateSystems(_ systems: [A4SystemLayout], options: A4ExportOptions) -> [A4PageLayout] {
        let preset = options.density.preset
        let firstPageTop = A4PageMetrics.marginTop + ((options.subtitle?.isEmpty == false) ? 96 : 78)
        let nextPageTop = A4PageMetrics.marginTop + 26
        let contentBottom = A4PageMetrics.pageHeight - A4PageMetrics.marginBottom - 22

        let n = systems.count
        var pageBuckets: [[A4SystemLayout]] = []
        if n > 0 {
            var dp = Array(repeating: Double.infinity, count: n + 1)
            var nextIdx = Array(repeating: 0, count: n + 1)
            dp[n] = 0
            for i in stride(from: n - 1, through: 0, by: -1) {
                let availH = contentBottom - (i == 0 ? firstPageTop : nextPageTop)
                var usedH: CGFloat = 0
                for j in i..<n {
                    let gap: CGFloat = j > i ? preset.minSystemGap : 0
                    let nextUsed = usedH + gap + systems[j].pageHeight
                    if j > i && nextUsed > availH { break }
                    usedH = nextUsed
                    let fill = Double(min(1, usedH / max(1, availH)))
                    let isFinal = j + 1 == n
                    let orphanPenalty: Double = (isFinal && i > 0 && (j - i + 1) < 2) ? 500 : 0
                    let cost = 10000 + (1 - fill) * (1 - fill) * 100 + orphanPenalty + dp[j + 1]
                    if cost < dp[i] {
                        dp[i] = cost
                        nextIdx[i] = j + 1
                    }
                }
            }
            var cur = 0
            while cur < n {
                let end = nextIdx[cur] > cur ? nextIdx[cur] : cur + 1
                pageBuckets.append(Array(systems[cur..<end]))
                cur = end
            }
        }
        if pageBuckets.isEmpty { pageBuckets.append([]) }

        let totalPages = pageBuckets.count
        return pageBuckets.enumerated().map { (idx, bucket) in
            let pageNumber = idx + 1
            let isFirstPage = idx == 0
            let isLastPage = idx == totalPages - 1
            let topY = isFirstPage ? firstPageTop : nextPageTop
            let availH = contentBottom - topY
            let sumSysH = bucket.reduce(CGFloat(0)) { $0 + $1.pageHeight }
            let minTotalH = sumSysH + CGFloat(max(0, bucket.count - 1)) * preset.minSystemGap
            let fillRatio = minTotalH / max(1, availH)

            var gap = preset.minSystemGap
            if bucket.count >= 2 {
                let idealGap = (availH - sumSysH) / CGFloat(bucket.count - 1)
                if isLastPage && fillRatio < 0.65 {
                    gap = min(preset.maxSystemGap, preset.minSystemGap + 8)
                } else {
                    gap = max(preset.minSystemGap, min(preset.maxSystemGap, idealGap))
                }
            }
            var cursorY = topY
            let placed = bucket.map { s -> A4SystemLayout in
                var copy = s
                copy.pageY = cursorY
                cursorY += s.pageHeight + gap
                return copy
            }
            let pageLabel = options.pageNumberFormatter(pageNumber, totalPages)
            return A4PageLayout(
                pageNumber: pageNumber,
                totalPages: totalPages,
                isFirstPage: isFirstPage,
                titleBlock: isFirstPage ? A4TitleBlock(
                    title: options.title,
                    subtitle: options.subtitle,
                    composer: options.composer,
                    metaLine: options.metaLine,
                    topY: A4PageMetrics.marginTop,
                    ruleY: firstPageTop - 16
                ) : nil,
                runningHeader: !isFirstPage ? A4RunningHeader(
                    title: options.title,
                    pageLabel: pageLabel,
                    y: A4PageMetrics.marginTop + 6
                ) : nil,
                footer: A4Footer(
                    left: options.pageFooterLeft,
                    right: pageLabel,
                    y: A4PageMetrics.pageHeight - A4PageMetrics.marginBottom + 6
                ),
                systems: placed
            )
        }
    }
}
