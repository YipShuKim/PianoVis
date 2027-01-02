import Foundation

// MARK: - Core Enums

public enum Hand: String, Codable, Hashable, Sendable {
    case left
    case right
}

public enum SongCategory: String, Codable, CaseIterable, Hashable, Sendable {
    case beginner
    case etude
    case classical
    case modern
    case ost
    case pop

    public func label(language: AppLanguage) -> String {
        language.text("categories.piano.labels.\(rawValue)")
    }

    public func shortLabel(language: AppLanguage) -> String {
        language.text("categories.piano.badges.\(rawValue)")
    }

}

public enum DynamicMarking: String, Codable, Hashable, Sendable {
    case pp
    case p
    case mp
    case mf
    case f
    case ff

    public init(from decoder: Decoder) throws {
        let container = try decoder.singleValueContainer()
        let raw = (try? container.decode(String.self))?.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() ?? "mf"
        switch raw {
        case "pppp", "ppp", "pp":
            self = .pp
        case "p":
            self = .p
        case "mp":
            self = .mp
        case "mf":
            self = .mf
        case "f", "sf", "sfz", "fp", "rfz":
            self = .f
        case "ff", "fff", "ffff":
            self = .ff
        default:
            self = .mf
        }
    }
}

public enum VisualMode: String, Codable, CaseIterable, Hashable, Sendable {
    case waterfall
    case sheet
}

public enum HandPracticeMode: String, Codable, CaseIterable, Hashable, Sendable {
    case left
    case both
    case right

    func compactLabel(language: AppLanguage) -> String {
        language.text("native.controlBar.hand.\(rawValue)")
    }

    func label(language: AppLanguage) -> String {
        switch self {
        case .left: return language.text("ui.common.leftHand")
        case .both: return language.text("ui.common.bothHands")
        case .right: return language.text("ui.common.rightHand")
        }
    }
}

public enum CameraPreset: String, Codable, CaseIterable, Hashable, Sendable {
    case classic
    case performer
    case cinematic
}

public enum NoteBadgeMode: String, Codable, CaseIterable, Hashable, Sendable {
    case finger
    case solfege
    case note
    case jianpu
    case none
}

public enum KeyLabelMode: String, Codable, CaseIterable, Hashable, Sendable {
    case none
    case note
    case solfege
}

public enum SolfegeSystem: String, Codable, CaseIterable, Hashable, Sendable {
    case fixed
    case movable
}

public enum VocalSolfegeMode: String, Codable, CaseIterable, Hashable, Sendable {
    case off
    case fixed
    case movable
}

// MARK: - Music Structure Models

public struct KeySignature: Codable, Hashable, Sendable {
    public let tonic: String
    public let mode: String
    public let sharps: Int
    public let labelZh: String
    public let labelEn: String

    public init(tonic: String, mode: String, sharps: Int, labelZh: String, labelEn: String) {
        self.tonic = tonic
        self.mode = mode
        self.sharps = sharps
        self.labelZh = labelZh
        self.labelEn = labelEn
    }

    public static let cMajor = KeySignature(
        tonic: "C",
        mode: "major",
        sharps: 0,
        labelZh: "C 大调",
        labelEn: "C Major"
    )

    public var keyId: String {
        "\(tonic)-\(mode)"
    }

    public func displayLabel(language: AppLanguage) -> String {
        MusicTheory.keySignatureLabel(self, language: language)
    }
}

public struct TimeSignature: Codable, Hashable, Sendable {
    public let numerator: Int
    public let denominator: Int

    public init(numerator: Int, denominator: Int) {
        self.numerator = numerator
        self.denominator = denominator
    }

    public static let commonTime = TimeSignature(numerator: 4, denominator: 4)

    public var displayString: String {
        "\(numerator)/\(denominator)"
    }
}

public struct TimeSignatureChange: Codable, Hashable, Sendable {
    public let beat: Double
    public let numerator: Int
    public let denominator: Int

    public init(beat: Double, numerator: Int, denominator: Int) {
        self.beat = beat
        self.numerator = numerator
        self.denominator = denominator
    }

    public var timeSignature: TimeSignature {
        TimeSignature(numerator: numerator, denominator: denominator)
    }
}

public struct NoteEvent: Codable, Identifiable, Hashable, Sendable {
    public let id: String
    public let midi: Int
    public let startBeat: Double
    public let durationBeats: Double
    public let velocity: Double
    public let hand: Hand
    public let finger: Int
    public let accidental: String?
    public let isCrossover: Bool?
    public let detuneCents: Double?

    public init(
        id: String,
        midi: Int,
        startBeat: Double,
        durationBeats: Double,
        velocity: Double,
        hand: Hand,
        finger: Int,
        accidental: String? = nil,
        isCrossover: Bool? = nil,
        detuneCents: Double? = nil
    ) {
        self.id = id
        self.midi = midi
        self.startBeat = startBeat
        self.durationBeats = durationBeats
        self.velocity = velocity
        self.hand = hand
        self.finger = finger
        self.accidental = accidental
        self.isCrossover = isCrossover
        self.detuneCents = detuneCents
    }

    public var endBeat: Double {
        startBeat + durationBeats
    }

    public func withHand(_ newHand: Hand) -> NoteEvent {
        NoteEvent(
            id: id,
            midi: midi,
            startBeat: startBeat,
            durationBeats: durationBeats,
            velocity: velocity,
            hand: newHand,
            finger: finger,
            accidental: accidental,
            isCrossover: isCrossover,
            detuneCents: detuneCents
        )
    }
}

public struct PedalEvent: Codable, Hashable, Sendable {
    public let startBeat: Double
    public let endBeat: Double

    public init(startBeat: Double, endBeat: Double) {
        self.startBeat = startBeat
        self.endBeat = endBeat
    }
}

public struct DynamicEvent: Codable, Hashable, Sendable {
    public let beat: Double
    public let marking: DynamicMarking

    // Playback keeps its normalized value. Preserve unsupported notation only for engraving.
    let displayText: String?
    private enum CodingKeys: String, CodingKey { case beat, marking }

    public init(from decoder: Decoder) throws {
        let values = try decoder.container(keyedBy: CodingKeys.self)
        beat = try values.decode(Double.self, forKey: .beat)
        marking = try values.decode(DynamicMarking.self, forKey: .marking)
        let text = try? values.decode(String.self, forKey: .marking).trimmingCharacters(in: .whitespacesAndNewlines)
        displayText = text?.lowercased() == marking.rawValue ? nil : text
    }

    public init(beat: Double, marking: DynamicMarking) {
        self.displayText = nil
        self.beat = beat
        self.marking = marking
    }
}

public struct SongNames: Codable, Hashable, Sendable {
    public let popular: [String]?
    public let officialZh: String?
    public let officialEn: String?
    public let original: String?
    public let originalLang: String?
    public let originalLangEn: String?
    public let catalogOpus: String?

    public init(
        popular: [String]? = nil,
        officialZh: String? = nil,
        officialEn: String? = nil,
        original: String? = nil,
        originalLang: String? = nil,
        originalLangEn: String? = nil,
        catalogOpus: String? = nil
    ) {
        self.popular = popular
        self.officialZh = officialZh
        self.officialEn = officialEn
        self.original = original
        self.originalLang = originalLang
        self.originalLangEn = originalLangEn
        self.catalogOpus = catalogOpus
    }
}

// MARK: - Catalog & Score Models

public struct SongCatalogEntry: Codable, Identifiable, Hashable, Sendable {
    public let id: String
    public let slug: String?
    public let titleZh: String
    public let titleEn: String
    public let composer: String
    public let composerEn: String?
    public let artistZh: String?
    public let category: SongCategory
    public let difficulty: Int
    public let difficultyLabel: String
    public let bpm: Double
    public let tempoMarking: String
    public let timeSignature: TimeSignature
    public let timeSignatureChanges: [TimeSignatureChange]?
    public let keySignature: KeySignature
    public let pickupBeats: Double?
    public let totalBeats: Double
    public let noteCount: Int
    public let description: String
    public let descriptionEn: String?
    public let techniqueFocus: [String]
    public let techniqueFocusEn: [String]?
    public let accentColor: String
    public let scoreFile: String
    public let popularityRank: Int
    public let popularityScore: Int?
    public let names: SongNames?
    public let year: String?
    public let eraOrStyle: String?
    public let eraOrStyleEn: String?
    public let detailedIntro: String?
    public let detailedIntroEn: String?
    public let practiceTips: [String]?
    public let practiceTipsEn: [String]?

    /// The six additional translations travel with each entry, including playlist snapshots.
    public var localizations: [String: SongLocalizationRecord]? = nil

    private func localized(_ language: AppLanguage) -> SongLocalizationRecord? {
        localizations?[language.rawValue]
    }

    private static func firstText(_ candidates: String?...) -> String {
        candidates.compactMap { $0?.trimmingCharacters(in: .whitespacesAndNewlines) }
            .first { !$0.isEmpty } ?? ""
    }

    private static func firstList(_ candidates: [String]?...) -> [String] {
        for candidate in candidates {
            let values = (candidate ?? []).map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
                .filter { !$0.isEmpty }
            if !values.isEmpty { return values }
        }
        return []
    }

    public func displayTitle(language: AppLanguage) -> String {
        let base = language == .simplifiedChinese
            ? Self.firstText(titleZh, titleEn) : Self.firstText(titleEn, titleZh)
        return Self.firstText(localized(language)?.title, base, id)
    }

    public func displaySubtitle(language: AppLanguage) -> String {
        let alternate = language == .english ? "" : titleEn
        return alternate == displayTitle(language: language) ? "" : alternate
    }

    public func displayComposer(language: AppLanguage) -> String {
        if ImportedSongStore.isImportedSongId(id) { return language.text("music.imported.composer") }
        let base = language == .simplifiedChinese
            ? Self.firstText(composer, composerEn) : Self.firstText(composerEn, composer)
        return Self.firstText(localized(language)?.composer, base)
    }

    public func displayArtist(language: AppLanguage) -> String {
        if language == .simplifiedChinese { return Self.firstText(artistZh, displayComposer(language: language)) }
        return displayComposer(language: language)
    }

    public func displayDescription(language: AppLanguage) -> String {
        if ImportedSongStore.isImportedSongId(id) { return language.text("music.imported.description") }
        let base = language == .simplifiedChinese
            ? Self.firstText(description, descriptionEn) : Self.firstText(descriptionEn, description)
        return Self.firstText(localized(language)?.description, base)
    }

    public func displayDetailedIntro(language: AppLanguage) -> String {
        if ImportedSongStore.isImportedSongId(id) { return displayDescription(language: language) }
        let base = language == .simplifiedChinese
            ? Self.firstText(detailedIntro, detailedIntroEn) : Self.firstText(detailedIntroEn, detailedIntro)
        return Self.firstText(localized(language)?.detailedIntro, base, displayDescription(language: language))
    }

    public func displayTechniqueFocus(language: AppLanguage) -> [String] {
        if ImportedSongStore.isImportedSongId(id) { return [language.text("playlist.source.imported")] }
        return language == .simplifiedChinese
            ? Self.firstList(localized(language)?.techniqueFocus, techniqueFocus, techniqueFocusEn)
            : Self.firstList(localized(language)?.techniqueFocus, techniqueFocusEn, techniqueFocus)
    }

    public func displayPracticeTips(language: AppLanguage) -> [String] {
        if ImportedSongStore.isImportedSongId(id) { return [] }
        return language == .simplifiedChinese
            ? Self.firstList(localized(language)?.practiceTips, practiceTips, practiceTipsEn)
            : Self.firstList(localized(language)?.practiceTips, practiceTipsEn, practiceTips)
    }

    public func displayEraOrStyle(language: AppLanguage) -> String? {
        if ImportedSongStore.isImportedSongId(id) { return language.text("playlist.source.imported") }
        let base = language == .simplifiedChinese
            ? Self.firstText(eraOrStyle, eraOrStyleEn) : Self.firstText(eraOrStyleEn, eraOrStyle)
        let value = Self.firstText(localized(language)?.eraOrStyle, base)
        return value.isEmpty ? nil : value
    }

    public func displayCatalogOpus(language: AppLanguage) -> String {
        let translated = Self.firstText(localized(language)?.catalogOpus)
        if !translated.isEmpty { return translated }
        let original = Self.firstText(names?.catalogOpus)
        if language == .simplifiedChinese { return original }
        let english = Self.firstText(EnglishCatalogOpus.values[id])
        if !english.isEmpty { return english }
        return original.unicodeScalars.contains { (0x4E00...0x9FFF).contains($0.value) } ? "" : original
    }

    public func displayOriginalTitle(language: AppLanguage) -> String {
        let original = Self.firstText(names?.original)
        let forbidden: String
        switch language {
        case .simplifiedChinese: return original
        case .traditionalChinese: forbidden = "钢谱练节选设隐简键响声击扫转换关乐启复随单库"
        case .japanese: forbidden = "钢谱练节选设隐简键响击扫转换关乐启复单库"
        default:
            return original.unicodeScalars.contains { (0x4E00...0x9FFF).contains($0.value) }
                ? displayTitle(language: language) : original
        }
        return original.contains(where: { forbidden.contains($0) }) ? displayTitle(language: language) : original
    }

    public func displayOriginalLang(language: AppLanguage) -> String {
        let base = language == .simplifiedChinese
            ? Self.firstText(names?.originalLang, names?.originalLangEn)
            : Self.firstText(names?.originalLangEn, names?.originalLang)
        return Self.firstText(localized(language)?.originalLang, base)
    }

    public func displayAliases(language: AppLanguage) -> [String] {
        let translated = Self.firstList(localized(language)?.aliases)
        if !translated.isEmpty { return translated }
        let aliases = Self.firstList(names?.popular)
        if language == .simplifiedChinese { return aliases }
        return aliases.filter { value in
            !value.unicodeScalars.contains { (0x4E00...0x9FFF).contains($0.value) }
        }
    }

    public func displayDifficulty(language: AppLanguage) -> String {
        language.text("ui.home.gradeLabel", ["grade": String(max(1, min(10, difficulty)))])
    }

    public var displayDurationSec: Double {
        let safeBpm = max(1.0, bpm)
        return max(0.0, totalBeats * 60.0 / safeBpm)
    }

    public var formattedDuration: String {
        let totalSeconds = Int(displayDurationSec.rounded())
        let minutes = totalSeconds / 60
        let seconds = totalSeconds % 60
        return String(format: "%d:%02d", minutes, seconds)
    }
}

public struct SongScore: Codable, Sendable {
    public let notes: [NoteEvent]
    public let pedalEvents: [PedalEvent]
    public let dynamics: [DynamicEvent]
    public let totalBeats: Double
    public let pickupBeats: Double?
    public let timeSignatureChanges: [TimeSignatureChange]?

    public init(
        notes: [NoteEvent],
        pedalEvents: [PedalEvent],
        dynamics: [DynamicEvent],
        totalBeats: Double,
        pickupBeats: Double? = nil,
        timeSignatureChanges: [TimeSignatureChange]? = nil
    ) {
        self.notes = notes
        self.pedalEvents = pedalEvents
        self.dynamics = dynamics
        self.totalBeats = totalBeats
        self.pickupBeats = pickupBeats
        self.timeSignatureChanges = timeSignatureChanges
    }

    private enum CodingKeys: String, CodingKey {
        case notes
        case pedalEvents
        case dynamics
        case totalBeats
        case pickupBeats
        case timeSignatureChanges
    }

    public init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let decodedNotes = try container.decodeIfPresent([NoteEvent].self, forKey: .notes) ?? []
        let decodedPedals = try container.decodeIfPresent([PedalEvent].self, forKey: .pedalEvents) ?? []
        let decodedDynamics = try container.decodeIfPresent([DynamicEvent].self, forKey: .dynamics) ?? []
        let decodedPickup = try container.decodeIfPresent(Double.self, forKey: .pickupBeats)
        let decodedChanges = try container.decodeIfPresent([TimeSignatureChange].self, forKey: .timeSignatureChanges)

        let decodedTotal: Double
        if let total = try container.decodeIfPresent(Double.self, forKey: .totalBeats), total > 0 {
            decodedTotal = total
        } else {
            let maxEnd = decodedNotes.reduce(0.0) { max($0, $1.startBeat + $1.durationBeats) }
            decodedTotal = max(1.0, maxEnd)
        }

        self.notes = decodedNotes
        self.pedalEvents = decodedPedals
        self.dynamics = decodedDynamics
        self.totalBeats = decodedTotal
        self.pickupBeats = decodedPickup
        self.timeSignatureChanges = decodedChanges
    }
}

public struct SongDefinition: Identifiable, Sendable {
    public let meta: SongCatalogEntry
    public let score: SongScore
    public var id: String { meta.id }

    public init(meta: SongCatalogEntry, score: SongScore) {
        self.meta = meta
        self.score = score
    }

    public var notes: [NoteEvent] { score.notes }
    public var pedalEvents: [PedalEvent] { score.pedalEvents }
    public var dynamics: [DynamicEvent] { score.dynamics }
    public var totalBeats: Double { score.totalBeats > 0 ? score.totalBeats : meta.totalBeats }
    public var pickupBeats: Double { score.pickupBeats ?? meta.pickupBeats ?? 0 }
    public var timeSignatureChanges: [TimeSignatureChange]? {
        score.timeSignatureChanges ?? meta.timeSignatureChanges
    }
}

// MARK: - Preview Pack Models

public struct PreviewNote: Hashable, Sendable {
    public let xNorm: Float
    public let widthNorm: Float
    public let midi: UInt8
    public let isRightHand: Bool
    public let isLead: Bool
    public let velocityTier: UInt8

    public init(
        xNorm: Float,
        widthNorm: Float,
        midi: UInt8,
        isRightHand: Bool,
        isLead: Bool,
        velocityTier: UInt8
    ) {
        self.xNorm = xNorm
        self.widthNorm = widthNorm
        self.midi = midi
        self.isRightHand = isRightHand
        self.isLead = isLead
        self.velocityTier = velocityTier
    }
}

public struct SongPreview: Sendable {
    public let songId: String
    public let startSec: Float
    public let endSec: Float
    public let totalSec: Float
    public let beatsPerMeasure: Float
    public let startBeat: Float
    public let endBeat: Float
    public let pickupBeats: Float
    public let minMidi: UInt8
    public let maxMidi: UInt8
    public let notes: [PreviewNote]
    public let chords: [(Float, String)]

    public init(
        songId: String,
        startSec: Float,
        endSec: Float,
        totalSec: Float,
        beatsPerMeasure: Float,
        startBeat: Float,
        endBeat: Float,
        pickupBeats: Float,
        minMidi: UInt8,
        maxMidi: UInt8,
        notes: [PreviewNote],
        chords: [(Float, String)]
    ) {
        self.songId = songId
        self.startSec = startSec
        self.endSec = endSec
        self.totalSec = totalSec
        self.beatsPerMeasure = beatsPerMeasure
        self.startBeat = startBeat
        self.endBeat = endBeat
        self.pickupBeats = pickupBeats
        self.minMidi = minMidi
        self.maxMidi = maxMidi
        self.notes = notes
        self.chords = chords
    }
}

// MARK: - Playback & Settings Models

public struct PlaybackSnapshot: Sendable {
    public var isPlaying: Bool
    public var currentBeat: Double
    public var totalBeats: Double
    public var currentTimeSec: Double
    public var totalTimeSec: Double
    public var currentMeasure: Int
    public var currentBeatInMeasure: Double
    public var activeNotes: [NoteEvent]
    public var upcomingNotes: [NoteEvent]
    public var pedalActive: Bool
    public var currentDynamic: DynamicMarking
    public var effectiveBpm: Double

    public init(
        isPlaying: Bool = false,
        currentBeat: Double = 0,
        totalBeats: Double = 0,
        currentTimeSec: Double = 0,
        totalTimeSec: Double = 0,
        currentMeasure: Int = 1,
        currentBeatInMeasure: Double = 0,
        activeNotes: [NoteEvent] = [],
        upcomingNotes: [NoteEvent] = [],
        pedalActive: Bool = false,
        currentDynamic: DynamicMarking = .mf,
        effectiveBpm: Double = 120
    ) {
        self.isPlaying = isPlaying
        self.currentBeat = currentBeat
        self.totalBeats = totalBeats
        self.currentTimeSec = currentTimeSec
        self.totalTimeSec = totalTimeSec
        self.currentMeasure = currentMeasure
        self.currentBeatInMeasure = currentBeatInMeasure
        self.activeNotes = activeNotes
        self.upcomingNotes = upcomingNotes
        self.pedalActive = pedalActive
        self.currentDynamic = currentDynamic
        self.effectiveBpm = effectiveBpm
    }

    public static let empty = PlaybackSnapshot()
}

enum SettingsPreset: CaseIterable {
    case concert, practice, sightRead

    func label(language: AppLanguage) -> String {
        let key: String
        switch self {
        case .concert: key = "concert"
        case .practice: key = "practice"
        case .sightRead: key = "sightRead"
        }
        return language.text("ui.settingsDrawer.presetChoices.\(key).label")
    }
}

public struct VisualizerSettings: Codable, Equatable, Sendable {
    public var mode: VisualMode
    public var tempoScale: Double
    public var handMode: HandPracticeMode
    public var showHands: Bool
    public var showFingering: Bool
    public var noteBadgeMode: NoteBadgeMode
    public var showDynamics: Bool
    public var showPedal: Bool
    public var keyLabelMode: KeyLabelMode
    public var metronomeEnabled: Bool
    public var solfegeSystem: SolfegeSystem
    public var vocalSolfegeMode: VocalSolfegeMode
    public var vocalSolfegeVolume: Double
    public var showLyricsBar: Bool
    public var cameraPreset: CameraPreset
    public var waterfallSpeed: Double
    public var volume: Double

    public static let defaultSettings = VisualizerSettings()

    // 预设仅改变画面，保留当前速度、分手练习、音量和跟唱设置。
    mutating func applyPreset(_ preset: SettingsPreset) {
        showHands = preset != .sightRead
        showFingering = preset != .concert
        keyLabelMode = preset == .concert ? .none : .note
        showLyricsBar = preset == .practice
        showDynamics = true
        showPedal = true
        waterfallSpeed = preset == .sightRead ? 0.9 : 1
        switch preset {
        case .concert:
            cameraPreset = .cinematic
            noteBadgeMode = .none
        case .practice:
            cameraPreset = .classic
            noteBadgeMode = .finger
        case .sightRead:
            cameraPreset = .performer
            noteBadgeMode = .note
        }
    }

    var activePreset: SettingsPreset? {
        SettingsPreset.allCases.first { preset in
            var candidate = self
            candidate.applyPreset(preset)
            if abs(candidate.waterfallSpeed - waterfallSpeed) < 0.01 { candidate.waterfallSpeed = waterfallSpeed }
            return self == candidate
        }
    }

    var drawerDefaults: VisualizerSettings {
        VisualizerSettings(mode: mode, tempoScale: tempoScale, handMode: handMode)
    }

    var canResetDrawer: Bool {
        var defaults = drawerDefaults
        if abs(waterfallSpeed - defaults.waterfallSpeed) < 0.005 { defaults.waterfallSpeed = waterfallSpeed }
        if abs(volume - defaults.volume) < 0.005 { defaults.volume = volume }
        if abs(vocalSolfegeVolume - defaults.vocalSolfegeVolume) < 0.005 { defaults.vocalSolfegeVolume = vocalSolfegeVolume }
        return self != defaults
    }

    public init(
        mode: VisualMode = .waterfall,
        tempoScale: Double = 1.0,
        handMode: HandPracticeMode = .both,
        showHands: Bool = true,
        showFingering: Bool = true,
        noteBadgeMode: NoteBadgeMode = .finger,
        showDynamics: Bool = true,
        showPedal: Bool = true,
        keyLabelMode: KeyLabelMode = .note,
        metronomeEnabled: Bool = false,
        solfegeSystem: SolfegeSystem = .fixed,
        vocalSolfegeMode: VocalSolfegeMode = .off,
        vocalSolfegeVolume: Double = 0.72,
        showLyricsBar: Bool = true,
        cameraPreset: CameraPreset = .classic,
        waterfallSpeed: Double = 1.0,
        volume: Double = 0.85
    ) {
        self.mode = mode
        self.tempoScale = tempoScale
        self.handMode = handMode
        self.showHands = showHands
        self.showFingering = showFingering
        self.noteBadgeMode = noteBadgeMode
        self.showDynamics = showDynamics
        self.showPedal = showPedal
        self.keyLabelMode = keyLabelMode
        self.metronomeEnabled = metronomeEnabled
        self.solfegeSystem = solfegeSystem
        self.vocalSolfegeMode = vocalSolfegeMode
        self.vocalSolfegeVolume = vocalSolfegeVolume
        self.showLyricsBar = showLyricsBar
        self.cameraPreset = cameraPreset
        self.waterfallSpeed = waterfallSpeed
        self.volume = volume
    }

    private enum CodingKeys: String, CodingKey {
        case mode
        case tempoScale
        case handMode
        case showHands
        case showFingering
        case noteBadgeMode
        case showDynamics
        case showPedal
        case keyLabelMode
        case metronomeEnabled
        case solfegeSystem
        case vocalSolfegeMode
        case vocalSolfegeVolume
        case showLyricsBar
        case cameraPreset
        case waterfallSpeed
        case volume
    }

    public init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let defaults = VisualizerSettings.defaultSettings
        self.mode = try container.decodeIfPresent(VisualMode.self, forKey: .mode) ?? defaults.mode
        self.tempoScale = try container.decodeIfPresent(Double.self, forKey: .tempoScale) ?? defaults.tempoScale
        self.handMode = try container.decodeIfPresent(HandPracticeMode.self, forKey: .handMode) ?? defaults.handMode
        self.showHands = try container.decodeIfPresent(Bool.self, forKey: .showHands) ?? defaults.showHands
        self.showFingering = try container.decodeIfPresent(Bool.self, forKey: .showFingering) ?? defaults.showFingering
        self.noteBadgeMode = try container.decodeIfPresent(NoteBadgeMode.self, forKey: .noteBadgeMode) ?? defaults.noteBadgeMode
        self.showDynamics = try container.decodeIfPresent(Bool.self, forKey: .showDynamics) ?? defaults.showDynamics
        self.showPedal = try container.decodeIfPresent(Bool.self, forKey: .showPedal) ?? defaults.showPedal
        self.keyLabelMode = try container.decodeIfPresent(KeyLabelMode.self, forKey: .keyLabelMode) ?? defaults.keyLabelMode
        self.metronomeEnabled = try container.decodeIfPresent(Bool.self, forKey: .metronomeEnabled) ?? defaults.metronomeEnabled
        self.solfegeSystem = try container.decodeIfPresent(SolfegeSystem.self, forKey: .solfegeSystem) ?? defaults.solfegeSystem
        self.vocalSolfegeMode = try container.decodeIfPresent(VocalSolfegeMode.self, forKey: .vocalSolfegeMode) ?? defaults.vocalSolfegeMode
        self.vocalSolfegeVolume = try container.decodeIfPresent(Double.self, forKey: .vocalSolfegeVolume) ?? defaults.vocalSolfegeVolume
        self.showLyricsBar = try container.decodeIfPresent(Bool.self, forKey: .showLyricsBar) ?? defaults.showLyricsBar
        self.cameraPreset = try container.decodeIfPresent(CameraPreset.self, forKey: .cameraPreset) ?? defaults.cameraPreset
        self.waterfallSpeed = try container.decodeIfPresent(Double.self, forKey: .waterfallSpeed) ?? defaults.waterfallSpeed
        self.volume = try container.decodeIfPresent(Double.self, forKey: .volume) ?? defaults.volume
    }
}
