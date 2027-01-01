import Foundation

public struct KeyGeometrySpec: Sendable, Hashable {
    public let midi: Int
    public let isBlack: Bool
    public let x: Float
    public let width: Float
    public let depth: Float
    public let height: Float
    public let whiteIndex: Int
}

public struct StaffPosition: Sendable, Hashable {
    public let diatonicStep: Int
    public let accidentalSymbol: String?
}

public struct MeasureInfo: Sendable, Hashable {
    public let measure: Int
    public let beatInMeasure: Double
    public let isPickup: Bool
    public let timeSignature: TimeSignature
    public let beatsPerMeasure: Double
}

public enum MusicTheory {
    // MARK: - 88-Key Piano Range & 3D Geometry Constants

    public static let minMidi: Int = 21
    public static let maxMidi: Int = 108
    public static let totalKeys: Int = 88
    public static let totalWhiteKeys: Int = 52

    public static let whiteKeyWidth: Float = 0.23
    public static let whiteKeyGap: Float = 0.012
    public static let whiteKeyPitch: Float = whiteKeyWidth + whiteKeyGap
    public static let whiteKeyDepth: Float = 1.48
    public static let whiteKeyHeight: Float = 0.22

    public static let blackKeyWidth: Float = 0.142
    public static let blackKeyDepth: Float = 0.94
    public static let blackKeyHeight: Float = 0.20

    public static let keyboardTotalWidth: Float =
        Float(totalWhiteKeys) * whiteKeyPitch - whiteKeyGap

    public static let keyBackZ: Float = -whiteKeyDepth * 0.5
    public static let keyFrontZ: Float = whiteKeyDepth * 0.5
    public static let whiteKeyCenterZ: Float = 0
    public static let blackKeyCenterZ: Float = keyBackZ + blackKeyDepth * 0.5
    public static let whiteKeyTopY: Float = whiteKeyHeight

    // MARK: - Pitch Tables

    private static let blackKeyPitchClasses: Set<Int> = [1, 3, 6, 8, 10]

    private static let noteNamesSharp: [String] = [
        "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"
    ]
    private static let noteNamesFlat: [String] = [
        "C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"
    ]

    private static let solfegeDisplaySharp: [String] = [
        "Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"
    ]
    private static let solfegeDisplayFlat: [String] = [
        "Do", "Re♭", "Re", "Mi♭", "Mi", "Fa", "Sol♭", "Sol", "La♭", "La", "Si♭", "Si"
    ]

    private static let solfegeSyllableSharp: [String] = [
        "do", "do", "re", "re", "mi", "fa", "fa", "sol", "sol", "la", "la", "si"
    ]
    private static let solfegeSyllableFlat: [String] = [
        "do", "re", "re", "mi", "mi", "fa", "sol", "sol", "la", "la", "si", "si"
    ]

    private static let degreeNumbersSharp: [Int] = [
        1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6, 7
    ]
    private static let degreeNumbersFlat: [Int] = [
        1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7, 7
    ]

    private static let jianpuSharp: [String] = [
        "1", "♯1", "2", "♯2", "3", "4", "♯4", "5", "♯5", "6", "♯6", "7"
    ]
    private static let jianpuFlat: [String] = [
        "1", "♭2", "2", "♭3", "3", "4", "♭5", "5", "♭6", "6", "♭7", "7"
    ]

    private static let letterBasePc: [Int] = [0, 2, 4, 5, 7, 9, 11]
    private static let sharpOrder: [Int] = [3, 0, 4, 1, 5, 2, 6] // F C G D A E B
    private static let flatOrder: [Int] = [6, 2, 5, 1, 4, 0, 3]  // B E A D G C F

    private static let blackKeyOpticalOffsets: [Int: Float] = [
        1: -0.07,
        3: 0.07,
        6: -0.08,
        8: 0.0,
        10: 0.08
    ]

    private static let tonicPitchClassMap: [String: Int] = [
        "C": 0, "B#": 0, "B♯": 0,
        "C#": 1, "C♯": 1, "Db": 1, "D♭": 1,
        "D": 2,
        "D#": 3, "D♯": 3, "Eb": 3, "E♭": 3,
        "E": 4, "Fb": 4, "F♭": 4,
        "F": 5, "E#": 5, "E♯": 5,
        "F#": 6, "F♯": 6, "Gb": 6, "G♭": 6,
        "G": 7,
        "G#": 8, "G♯": 8, "Ab": 8, "A♭": 8,
        "A": 9,
        "A#": 10, "A♯": 10, "Bb": 10, "B♭": 10,
        "B": 11, "Cb": 11, "C♭": 11
    ]

    private static let whiteIndexTable: [Int] = {
        var table = Array(repeating: 0, count: maxMidi + 1)
        var whiteIdx = 0
        for midi in minMidi...maxMidi {
            if blackKeyPitchClasses.contains(positiveMod(midi, 12)) {
                table[midi] = max(0, whiteIdx - 1)
            } else {
                table[midi] = whiteIdx
                whiteIdx += 1
            }
        }
        return table
    }()

    private static let keySpecTable: [KeyGeometrySpec] = {
        var specs: [KeyGeometrySpec] = []
        specs.reserveCapacity(totalKeys)
        for midi in minMidi...maxMidi {
            let black = blackKeyPitchClasses.contains(positiveMod(midi, 12))
            let whiteIdx = whiteIndexTable[midi]
            if !black {
                specs.append(
                    KeyGeometrySpec(
                        midi: midi,
                        isBlack: false,
                        x: whiteIndexToX(whiteIdx),
                        width: whiteKeyWidth,
                        depth: whiteKeyDepth,
                        height: whiteKeyHeight,
                        whiteIndex: whiteIdx
                    )
                )
            } else {
                let pc = positiveMod(midi, 12)
                let prevX = whiteIndexToX(whiteIdx)
                let nextX = whiteIndexToX(whiteIdx + 1)
                let optical = (blackKeyOpticalOffsets[pc] ?? 0) * whiteKeyPitch
                specs.append(
                    KeyGeometrySpec(
                        midi: midi,
                        isBlack: true,
                        x: (prevX + nextX) * 0.5 + optical,
                        width: blackKeyWidth,
                        depth: blackKeyDepth,
                        height: blackKeyHeight,
                        whiteIndex: whiteIdx
                    )
                )
            }
        }
        return specs
    }()

    // MARK: - Helpers

    public static func positiveMod(_ value: Int, _ modulus: Int) -> Int {
        ((value % modulus) + modulus) % modulus
    }

    public static func isBlackKey(_ midi: Int) -> Bool {
        blackKeyPitchClasses.contains(positiveMod(midi, 12))
    }

    public static func whiteKeyIndex(_ midi: Int) -> Int {
        let clamped = max(minMidi, min(maxMidi, midi))
        return whiteIndexTable[clamped]
    }

    public static func whiteIndexToX(_ whiteIndex: Int) -> Float {
        (Float(whiteIndex) - Float(totalWhiteKeys - 1) * 0.5) * whiteKeyPitch
    }

    public static func keyCenterX(_ midi: Int) -> Float {
        keyGeometrySpec(midi).x
    }

    public static func keyGeometrySpec(_ midi: Int) -> KeyGeometrySpec {
        let clamped = max(minMidi, min(maxMidi, midi))
        return keySpecTable[clamped - minMidi]
    }

    public static func midiToFreq(_ midi: Int, detuneCents: Double = 0) -> Double {
        440.0 * pow(2.0, (Double(midi - 69) + detuneCents / 100.0) / 12.0)
    }

    // MARK: - Pitch Naming & Solfege

    public static func noteName(_ midi: Int, preferFlats: Bool = false) -> String {
        let pc = positiveMod(midi, 12)
        let octave = Int(floor(Double(midi) / 12.0)) - 1
        let name = preferFlats ? noteNamesFlat[pc] : noteNamesSharp[pc]
        return "\(name)\(octave)"
    }

    public static func movableDoRootPc(_ keySignature: KeySignature?) -> Int {
        guard let ks = keySignature else { return 0 }
        let raw = ks.tonic.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let first = raw.first else { return 0 }
        let normalized = String(first).uppercased() + raw.dropFirst()
        let tonicPc = tonicPitchClassMap[normalized] ?? 0
        return ks.mode.lowercased() == "minor" ? positiveMod(tonicPc + 3, 12) : tonicPc
    }

    public static func midiToSolfege(
        _ midi: Int,
        keySignature: KeySignature? = nil,
        system: SolfegeSystem = .fixed
    ) -> String {
        let preferFlats = (keySignature?.sharps ?? 0) < 0
        let rootPc = system == .movable ? movableDoRootPc(keySignature) : 0
        let pc = positiveMod(midi - rootPc, 12)
        return preferFlats ? solfegeDisplayFlat[pc] : solfegeDisplaySharp[pc]
    }

    public static func solfegeDetails(
        midi: Int,
        keySignature: KeySignature?,
        system: SolfegeSystem
    ) -> (label: String, syllable: String, degreeNumber: Int) {
        let preferFlats = (keySignature?.sharps ?? 0) < 0
        let rootPc = system == .movable ? movableDoRootPc(keySignature) : 0
        let pc = positiveMod(midi - rootPc, 12)
        if preferFlats {
            return (solfegeDisplayFlat[pc], solfegeSyllableFlat[pc], degreeNumbersFlat[pc])
        }
        return (solfegeDisplaySharp[pc], solfegeSyllableSharp[pc], degreeNumbersSharp[pc])
    }

    public static func midiToJianpu(
        _ midi: Int,
        keySignature: KeySignature? = nil,
        system: SolfegeSystem = .fixed
    ) -> String {
        let preferFlats = (keySignature?.sharps ?? 0) < 0
        let rootPc = system == .movable ? movableDoRootPc(keySignature) : 0
        let shifted = midi - rootPc
        let pc = positiveMod(shifted, 12)
        let octave = Int(floor(Double(shifted) / 12.0)) - 1
        let base = preferFlats ? jianpuFlat[pc] : jianpuSharp[pc]
        let octDiff = octave - 4
        if octDiff > 0 {
            return base + String(repeating: "⁺", count: min(octDiff, 3))
        }
        if octDiff < 0 {
            return base + String(repeating: "₋", count: min(-octDiff, 3))
        }
        return base
    }

    public static func formatNoteBadge(
        note: NoteEvent,
        mode: NoteBadgeMode,
        keySignature: KeySignature?,
        solfegeSystem: SolfegeSystem
    ) -> String {
        switch mode {
        case .finger:
            return note.finger > 0 ? String(note.finger) : ""
        case .solfege:
            return midiToSolfege(note.midi, keySignature: keySignature, system: solfegeSystem)
        case .note:
            let preferFlats = (keySignature?.sharps ?? 0) < 0
            if let sp = explicitSpelling(midi: note.midi, accidental: note.accidental) {
                let letters = ["C", "D", "E", "F", "G", "A", "B"]
                return "\(letters[sp.letterIndex])\(sp.alteration == 0 ? "" : sp.symbol)\(sp.octave)"
            }
            return noteName(note.midi, preferFlats: preferFlats)
                .replacingOccurrences(of: "#", with: "♯")
                .replacingOccurrences(of: "b", with: "♭")
        case .jianpu:
            return midiToJianpu(note.midi, keySignature: keySignature, system: solfegeSystem)
        case .none:
            return ""
        }
    }

    // MARK: - Grand Staff Pitch Spelling

    private static func keySignatureAlterations(sharps: Int) -> [Int] {
        var alts = Array(repeating: 0, count: 7)
        let clamped = max(-7, min(7, sharps))
        if clamped > 0 {
            for idx in 0..<clamped {
                alts[sharpOrder[idx]] = 1
            }
        } else if clamped < 0 {
            for idx in 0..<(-clamped) {
                alts[flatOrder[idx]] = -1
            }
        }
        return alts
    }

    struct PitchSpelling {
        let letterIndex: Int
        let octave: Int
        let alteration: Int
        var symbol: String { ["𝄫", "♭", "♮", "♯", "𝄪"][alteration + 2] }
    }

    private static func findSpelling(midi: Int, alteration: Int) -> PitchSpelling? {
        let natural = midi - alteration
        guard let index = letterBasePc.firstIndex(of: positiveMod(natural, 12)) else { return nil }
        return PitchSpelling(letterIndex: index, octave: Int(floor(Double(natural) / 12)) - 1, alteration: alteration)
    }

    static func explicitSpelling(midi: Int, accidental: String?) -> PitchSpelling? {
        guard let accidental else { return nil }
        let alteration: Int
        switch accidental.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "sharp", "#", "♯": alteration = 1
        case "flat", "b", "♭": alteration = -1
        case "natural", "n", "♮": alteration = 0
        case "double-sharp", "##", "x", "♯♯", "𝄪": alteration = 2
        case "double-flat", "bb", "♭♭", "𝄫": alteration = -2
        default: return nil
        }
        return findSpelling(midi: midi, alteration: alteration)
    }

    /// Maps a MIDI note under a key signature to diatonic step (`C4 = 0`, `D4 = 1`, `B3 = -1`)
    /// and its accidental symbol, or `nil` when covered by the key signature.
    public static func midiToStaffStep(
        _ midi: Int,
        keySignature: KeySignature,
        hand: Hand = .right,
        accidental: String? = nil
    ) -> StaffPosition {
        let sigAlts = keySignatureAlterations(sharps: keySignature.sharps)
        let preferFlats = keySignature.sharps < 0

        var spelling = explicitSpelling(midi: midi, accidental: accidental)
            ?? findSpelling(midi: midi, alteration: 0)

        if spelling == nil {
            let sharpSpell = findSpelling(midi: midi, alteration: 1)
            let flatSpell = findSpelling(midi: midi, alteration: -1)
            if let sp = sharpSpell, sigAlts[sp.letterIndex] == 1 {
                spelling = sp
            } else if let fp = flatSpell, sigAlts[fp.letterIndex] == -1 {
                spelling = fp
            } else {
                spelling = preferFlats ? (flatSpell ?? sharpSpell) : (sharpSpell ?? flatSpell)
            }
        }

        guard let resolved = spelling else {
            let octave = Int(floor(Double(midi) / 12.0)) - 1
            return StaffPosition(diatonicStep: (octave - 4) * 7, accidentalSymbol: nil)
        }

        let diatonicStep = (resolved.octave - 4) * 7 + resolved.letterIndex
        let sigAlt = sigAlts[resolved.letterIndex]
        let symbol = resolved.alteration == sigAlt ? nil : resolved.symbol
        return StaffPosition(diatonicStep: diatonicStep, accidentalSymbol: symbol)
    }

    // MARK: - Meter & Measure Math

    public static func beatsPerMeasure(_ ts: TimeSignature) -> Double {
        let denom = max(1, ts.denominator)
        return Double(max(1, ts.numerator)) * (4.0 / Double(denom))
    }

    public static func beatToMeasureInfo(
        beat: Double,
        songMeta: SongCatalogEntry
    ) -> MeasureInfo {
        beatToMeasureInfo(
            beat: beat,
            timeSignature: songMeta.timeSignature,
            pickupBeats: songMeta.pickupBeats ?? 0,
            timeSignatureChanges: songMeta.timeSignatureChanges
        )
    }

    public static func beatToMeasureInfo(
        beat: Double,
        timeSignature: TimeSignature,
        pickupBeats: Double = 0,
        timeSignatureChanges: [TimeSignatureChange]? = nil
    ) -> MeasureInfo {
        let eps = 1e-9
        let pickup = pickupBeats > 0 ? pickupBeats : 0
        let initialBpm = beatsPerMeasure(timeSignature)

        if pickup > 0 && beat + eps < pickup {
            return MeasureInfo(
                measure: 0,
                beatInMeasure: max(0, beat),
                isPickup: true,
                timeSignature: timeSignature,
                beatsPerMeasure: initialBpm
            )
        }

        guard let changes = timeSignatureChanges, !changes.isEmpty else {
            let shifted = max(0, beat - pickup) + eps
            let measure = Int(floor(shifted / initialBpm)) + 1
            let rawInMeasure = shifted.truncatingRemainder(dividingBy: initialBpm)
            return MeasureInfo(
                measure: measure,
                beatInMeasure: max(0, rawInMeasure - eps),
                isPickup: false,
                timeSignature: timeSignature,
                beatsPerMeasure: initialBpm
            )
        }

        let sortedChanges = changes.sorted { $0.beat < $1.beat }
        var curBeat = pickup
        var curMeasure = 1
        var curTs = timeSignature
        var curBpm = initialBpm

        for change in sortedChanges {
            let changeBeat = max(curBeat, change.beat)
            if beat + eps < changeBeat {
                break
            }
            let span = changeBeat - curBeat
            if span > eps {
                let fullMeasures = Int(floor((span + eps) / curBpm))
                curMeasure += max(0, fullMeasures)
                curBeat = changeBeat
            }
            curTs = change.timeSignature
            curBpm = beatsPerMeasure(curTs)
        }

        let remaining = max(0, beat - curBeat) + eps
        let addedMeasures = Int(floor(remaining / curBpm))
        let rawInMeasure = remaining.truncatingRemainder(dividingBy: curBpm)
        return MeasureInfo(
            measure: curMeasure + addedMeasures,
            beatInMeasure: max(0, rawInMeasure - eps),
            isPickup: false,
            timeSignature: curTs,
            beatsPerMeasure: curBpm
        )
    }

    // MARK: - Dynamics, Key & Tempo Labels

    public static func velocityToDynamic(_ velocity: Double) -> DynamicMarking {
        let midiVel = velocity <= 1.0 ? velocity * 127.0 : velocity
        if midiVel < 30 { return .pp }
        if midiVel < 50 { return .p }
        if midiVel < 70 { return .mp }
        if midiVel < 90 { return .mf }
        if midiVel < 110 { return .f }
        return .ff
    }

    public static func dynamicLabel(_ marking: DynamicMarking, language: AppLanguage) -> String {
        language.text("music.dynamic.\(marking.rawValue)")
    }

    private static let tempoMarkingZh: [String: String] = [
        "adagio": "柔板",
        "adagio / allegro": "柔板 / 快板",
        "adagio cantabile": "如歌的柔板",
        "adagio sostenuto": "持续的柔板",
        "allegretto": "小快板",
        "allegro": "快板",
        "allegro con brio": "充满活力的快板",
        "allegro moderato": "中庸的快板",
        "animato": "活泼地",
        "andante": "行板",
        "andante con moto": "流动的行板",
        "andante espressivo": "富有表现力的行板",
        "andante non troppo": "不太慢的行板",
        "andante très expressif": "富有表现力的行板",
        "andantino": "小行板",
        "andantino con moto": "流动的小行板",
        "larghetto": "小广板",
        "largo": "广板",
        "largo / moderato": "广板 / 中板",
        "lent": "慢板",
        "lent et douloureux": "缓慢而悲痛地",
        "lento con gran espressione": "充满深情的慢板",
        "moderato": "中板",
        "not fast (ragtime)": "不快（拉格泰姆）",
        "poco allegro, con affetto": "稍快板，深情地",
        "poco moto": "略带流动",
        "presto": "急板",
        "presto agitato": "激动的急板",
        "sehr langsam": "极慢",
        "tempo di marcia": "进行曲速度",
        "tempo di valse": "圆舞曲速度",
        "tempo giusto": "严格按速度"
    ]

    private static let tempoWordZh: [String: String] = [
        "grave": "庄板",
        "largo": "广板",
        "larghetto": "小广板",
        "lento": "慢板",
        "lent": "慢板",
        "adagio": "柔板",
        "andante": "行板",
        "andantino": "小行板",
        "moderato": "中板",
        "allegretto": "小快板",
        "allegro": "快板",
        "animato": "活泼地",
        "vivace": "活泼的快板",
        "vivo": "生动地",
        "presto": "急板",
        "prestissimo": "最急板",
        "cantabile": "如歌地",
        "sostenuto": "持续地",
        "espressivo": "富有表现力",
        "expressif": "富有表现力",
        "très": "非常",
        "tres": "非常",
        "agitato": "激动地",
        "brio": "活力",
        "moto": "流动",
        "poco": "略微",
        "non": "不",
        "troppo": "过分",
        "ma": "但",
        "con": "带",
        "gran": "极大",
        "espressione": "表情",
        "affetto": "深情",
        "tempo": "速度",
        "marcia": "进行曲",
        "valse": "圆舞曲",
        "giusto": "严格",
        "sehr": "极",
        "langsam": "慢",
        "douloureux": "悲痛地",
        "et": "而",
        "di": "",
        "ragtime": "拉格泰姆",
        "fast": "快",
        "not": "不"
    ]

    private static let japaneseTonicNames: [String: String] = [
        "C": "ハ",
        "C#": "嬰ハ",
        "Db": "変ニ",
        "D": "ニ",
        "D#": "嬰ニ",
        "Eb": "変ホ",
        "E": "ホ",
        "F": "ヘ",
        "F#": "嬰ヘ",
        "Gb": "変ト",
        "G": "ト",
        "G#": "嬰ト",
        "Ab": "変イ",
        "A": "イ",
        "A#": "嬰イ",
        "Bb": "変ロ",
        "B": "ロ",
        "Cb": "変ハ",
        "B#": "嬰ロ",
        "E#": "嬰ホ",
        "Fb": "変ヘ"
    ]

    private static let koreanTonicNames: [String: String] = [
        "C": "다",
        "C#": "올림다",
        "Db": "내림라",
        "D": "라",
        "D#": "올림라",
        "Eb": "내림마",
        "E": "마",
        "F": "바",
        "F#": "올림바",
        "Gb": "내림사",
        "G": "사",
        "G#": "올림사",
        "Ab": "내림가",
        "A": "가",
        "A#": "올림가",
        "Bb": "내림나",
        "B": "나",
        "Cb": "내림다",
        "B#": "올림나",
        "E#": "올림마",
        "Fb": "내림바"
    ]

    private static let frenchTonicNames: [String: String] = [
        "C": "do",
        "C#": "do dièse",
        "Db": "ré bémol",
        "D": "ré",
        "D#": "ré dièse",
        "Eb": "mi bémol",
        "E": "mi",
        "F": "fa",
        "F#": "fa dièse",
        "Gb": "sol bémol",
        "G": "sol",
        "G#": "sol dièse",
        "Ab": "la bémol",
        "A": "la",
        "A#": "la dièse",
        "Bb": "si bémol",
        "B": "si",
        "Cb": "do bémol",
        "B#": "si dièse",
        "E#": "mi dièse",
        "Fb": "fa bémol"
    ]

    private static let germanMajorTonicNames: [String: String] = [
        "C": "C",
        "C#": "Cis",
        "Db": "Des",
        "D": "D",
        "D#": "Dis",
        "Eb": "Es",
        "E": "E",
        "F": "F",
        "F#": "Fis",
        "Gb": "Ges",
        "G": "G",
        "G#": "Gis",
        "Ab": "As",
        "A": "A",
        "A#": "Ais",
        "Bb": "B",
        "B": "H",
        "Cb": "Ces",
        "B#": "His",
        "E#": "Eis",
        "Fb": "Fes"
    ]

    private static let germanMinorTonicNames: [String: String] = [
        "C": "c",
        "C#": "cis",
        "Db": "des",
        "D": "d",
        "D#": "dis",
        "Eb": "es",
        "E": "e",
        "F": "f",
        "F#": "fis",
        "Gb": "ges",
        "G": "g",
        "G#": "gis",
        "Ab": "as",
        "A": "a",
        "A#": "ais",
        "Bb": "b",
        "B": "h",
        "Cb": "ces",
        "B#": "his",
        "E#": "eis",
        "Fb": "fes"
    ]

    private static let spanishTonicNames: [String: String] = [
        "C": "do",
        "C#": "do sostenido",
        "Db": "re bemol",
        "D": "re",
        "D#": "re sostenido",
        "Eb": "mi bemol",
        "E": "mi",
        "F": "fa",
        "F#": "fa sostenido",
        "Gb": "sol bemol",
        "G": "sol",
        "G#": "sol sostenido",
        "Ab": "la bemol",
        "A": "la",
        "A#": "la sostenido",
        "Bb": "si bemol",
        "B": "si",
        "Cb": "do bemol",
        "B#": "si sostenido",
        "E#": "mi sostenido",
        "Fb": "fa bemol"
    ]

    private static let traditionalMusicPairs: [(String, String)] = [
        ("大调", "大調"),
        ("小调", "小調"),
        ("充满", "充滿"),
        ("庄", "莊"),
        ("广", "廣"),
        ("泼", "潑"),
        ("欢", "歡"),
        ("优", "優"),
        ("轻", "輕"),
        ("带", "帶"),
        ("流动", "流動"),
        ("动", "動"),
        ("表现", "表現"),
        ("持续", "持續"),
        ("慢", "慢"),
        ("缓", "緩"),
        ("极", "極"),
        ("严", "嚴"),
        ("圆", "圓"),
        ("舞", "舞"),
        ("曲", "曲"),
        ("进", "進"),
        ("行", "行"),
        ("态", "態"),
        ("气", "氣"),
        ("略", "略"),
        ("表", "表"),
        ("情", "情"),
        ("过", "過"),
        ("满", "滿"),
        ("现", "現"),
        ("续", "續"),
        ("调", "調"),
        ("乐", "樂"),
        ("声", "聲"),
        ("节", "節"),
        ("激", "激"),
        ("拉格泰姆", "拉格泰姆")
    ]

    private static func traditionalMusicText(_ text: String) -> String {
        traditionalMusicPairs.reduce(text) { value, pair in
            value.replacingOccurrences(of: pair.0, with: pair.1)
        }
    }

    private static func tempoTranslation(_ marking: String) -> String {
        let normalized = marking.components(separatedBy: .whitespacesAndNewlines)
            .filter { !$0.isEmpty }.joined(separator: " ").lowercased()
        if let exact = tempoMarkingZh[normalized] { return exact }
        if normalized.contains(" / ") {
            let parts = normalized.components(separatedBy: " / ").map(tempoTranslation)
            if parts.allSatisfy({ !$0.isEmpty }) { return parts.joined(separator: " / ") }
        }
        let tokens = normalized.components(separatedBy: CharacterSet(charactersIn: " ,()"))
            .filter { !$0.isEmpty }
        let translated = tokens.compactMap { tempoWordZh[$0] }.filter { !$0.isEmpty }
        return !translated.isEmpty && translated.count * 2 >= tokens.count
            ? translated.joined(separator: " ") : ""
    }

    public static func tempoMarkingLabel(_ marking: String, language: AppLanguage = .simplifiedChinese) -> String {
        let trimmed = marking.trimmingCharacters(in: .whitespacesAndNewlines)
        guard language.isChinese else { return trimmed }
        let translation = tempoTranslation(trimmed)
        let hasHan = trimmed.unicodeScalars.contains { (0x4E00...0x9FFF).contains($0.value) }
        let label = hasHan || translation.isEmpty ? trimmed : "\(trimmed) \(translation)"
        return language == .traditionalChinese ? traditionalMusicText(label) : label
    }

    private static let keyLabelPattern = try! NSRegularExpression(
        pattern: #"^([A-Ga-g])([♯♭#b]?)\s*(Major|Minor)(\s*\([^)]*\))?$"#,
        options: [.caseInsensitive]
    )

    private static func localizedKeyPart(_ label: String, language: AppLanguage) -> String {
        let value = label.trimmingCharacters(in: .whitespacesAndNewlines)
        let range = NSRange(value.startIndex..<value.endIndex, in: value)
        guard let match = keyLabelPattern.firstMatch(in: value, range: range) else { return value }
        func capture(_ index: Int) -> String {
            Range(match.range(at: index), in: value).map { String(value[$0]) } ?? ""
        }
        let letter = capture(1).uppercased()
        let accidental = capture(2).replacingOccurrences(of: "♯", with: "#").replacingOccurrences(of: "♭", with: "b")
        let key = letter + accidental
        let minor = capture(3).lowercased() == "minor"
        let suffix = capture(4)
        switch language {
        case .japanese: return (japaneseTonicNames[key] ?? key) + (minor ? "短調" : "長調") + suffix
        case .korean: return (koreanTonicNames[key] ?? key) + (minor ? "단조" : "장조") + suffix
        case .french: return (frenchTonicNames[key] ?? key.lowercased()) + (minor ? " mineur" : " majeur") + suffix
        case .german:
            let name = minor ? germanMinorTonicNames[key] ?? key.lowercased() : germanMajorTonicNames[key] ?? key
            return name + (minor ? "-Moll" : "-Dur") + suffix
        case .spanish: return (spanishTonicNames[key] ?? key.lowercased()) + (minor ? " menor" : " mayor") + suffix
        default: return value
        }
    }

    public static func keySignatureLabel(_ keySignature: KeySignature, language: AppLanguage) -> String {
        let zh = keySignature.labelZh.trimmingCharacters(in: .whitespacesAndNewlines)
        let en = keySignature.labelEn.trimmingCharacters(in: .whitespacesAndNewlines)
        if language.isChinese {
            let zhBase = zh.replacingOccurrences(of: #"\s*\([^)]*[♯♭][^)]*\)\s*$"#, with: "", options: .regularExpression)
                .trimmingCharacters(in: .whitespacesAndNewlines)
            let label = en.isEmpty ? zh : (zh.isEmpty ? en : "\(zhBase) · \(en)")
            return language == .traditionalChinese ? traditionalMusicText(label) : label
        }
        let base = en.isEmpty ? "\(keySignature.tonic) \(keySignature.mode.lowercased() == "minor" ? "Minor" : "Major")" : en
        return base.components(separatedBy: " / ").map { localizedKeyPart($0, language: language) }.joined(separator: " / ")
    }
}
