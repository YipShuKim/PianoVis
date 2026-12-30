package com.ypw.pianovis.model

import androidx.compose.runtime.Immutable
import com.ypw.pianovis.app.AppLanguage
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

// MARK: - Core Enums

enum class Hand(val rawValue: String) {
    LEFT("left"),
    RIGHT("right");

    companion object {
        fun fromRaw(raw: String?): Hand = when (raw?.trim()?.lowercase()) {
            "left", "lh", "l" -> LEFT
            else -> RIGHT
        }
    }
}

enum class SongCategory(val rawValue: String) {
    BEGINNER("beginner"),
    ETUDE("etude"),
    CLASSICAL("classical"),
    MODERN("modern"),
    OST("ost"),
    POP("pop");

    fun label(strings: (String) -> String): String =
        strings("categories.piano.labels.$rawValue")

    fun shortLabel(strings: (String) -> String): String =
        strings("categories.piano.badges.$rawValue")

    companion object {
        fun fromRaw(raw: String?): SongCategory = when (raw?.trim()?.lowercase()) {
            "beginner" -> BEGINNER
            "etude" -> ETUDE
            "classical" -> CLASSICAL
            "modern" -> MODERN
            "ost" -> OST
            "pop" -> POP
            else -> CLASSICAL
        }
    }
}

enum class DynamicMarking(val rawValue: String) {
    PP("pp"),
    P("p"),
    MP("mp"),
    MF("mf"),
    F("f"),
    FF("ff");

    companion object {
        fun fromRaw(raw: String?): DynamicMarking = when (raw?.trim()?.lowercase()) {
            "pppp", "ppp", "pp" -> PP
            "p" -> P
            "mp" -> MP
            "mf" -> MF
            "f", "sf", "sfz", "fp", "rfz" -> F
            "ff", "fff", "ffff" -> FF
            else -> MF
        }
    }
}

enum class VisualMode(val rawValue: String) {
    WATERFALL("waterfall"),
    SHEET("sheet");

    companion object {
        fun fromRaw(raw: String?): VisualMode = when (raw?.trim()?.lowercase()) {
            "sheet" -> SHEET
            else -> WATERFALL
        }
    }
}

/** Exact iOS / Web order: LEFT, BOTH, RIGHT. */
enum class HandPracticeMode(val rawValue: String) {
    LEFT("left"),
    BOTH("both"),
    RIGHT("right");

    fun compactLabel(strings: (String) -> String): String =
        strings("native.controlBar.hand.$rawValue")

    fun label(strings: (String) -> String): String = when (this) {
        LEFT -> strings("ui.common.leftHand")
        BOTH -> strings("ui.common.bothHands")
        RIGHT -> strings("ui.common.rightHand")
    }

    companion object {
        fun fromRaw(raw: String?): HandPracticeMode = when (raw?.trim()?.lowercase()) {
            "left" -> LEFT
            "right" -> RIGHT
            else -> BOTH
        }
    }
}

enum class CameraPreset(val rawValue: String) {
    CLASSIC("classic"),
    PERFORMER("performer"),
    CINEMATIC("cinematic");

    companion object {
        fun fromRaw(raw: String?): CameraPreset = when (raw?.trim()?.lowercase()) {
            "performer" -> PERFORMER
            "cinematic" -> CINEMATIC
            else -> CLASSIC
        }
    }
}

enum class NoteBadgeMode(val rawValue: String) {
    FINGER("finger"),
    SOLFEGE("solfege"),
    NOTE("note"),
    JIANPU("jianpu"),
    NONE("none");

    companion object {
        fun fromRaw(raw: String?): NoteBadgeMode = when (raw?.trim()?.lowercase()) {
            "finger" -> FINGER
            "solfege" -> SOLFEGE
            "note" -> NOTE
            "jianpu" -> JIANPU
            "none" -> NONE
            else -> FINGER
        }
    }
}

enum class KeyLabelMode(val rawValue: String) {
    NONE("none"),
    NOTE("note"),
    SOLFEGE("solfege");

    companion object {
        fun fromRaw(raw: String?): KeyLabelMode = when (raw?.trim()?.lowercase()) {
            "none" -> NONE
            "solfege" -> SOLFEGE
            else -> NOTE
        }
    }
}

enum class SolfegeSystem(val rawValue: String) {
    FIXED("fixed"),
    MOVABLE("movable");

    companion object {
        fun fromRaw(raw: String?): SolfegeSystem = when (raw?.trim()?.lowercase()) {
            "movable" -> MOVABLE
            else -> FIXED
        }
    }
}

enum class VocalSolfegeMode(val rawValue: String) {
    OFF("off"),
    FIXED("fixed"),
    MOVABLE("movable");

    companion object {
        fun fromRaw(raw: String?): VocalSolfegeMode = when (raw?.trim()?.lowercase()) {
            "fixed" -> FIXED
            "movable" -> MOVABLE
            else -> OFF
        }
    }
}

enum class PedalType(val rawValue: String) {
    SUSTAIN("sustain"),
    SOSTENUTO("sostenuto"),
    UNA_CORDA("unaCorda");

    companion object {
        fun fromRaw(raw: String?): PedalType = when (raw?.trim()?.lowercase()) {
            "sostenuto" -> SOSTENUTO
            "unacorda", "una_corda", "soft" -> UNA_CORDA
            else -> SUSTAIN
        }
    }
}

enum class SettingsPreset(val rawValue: String) {
    CONCERT("concert"),
    PRACTICE("practice"),
    SIGHT_READ("sightRead");

    fun label(strings: (String) -> String): String =
        strings("ui.settingsDrawer.presetChoices.$rawValue.label")
}

enum class ThemeMode(val rawValue: String) {
    DARK("dark"),
    LIGHT("light"),
    SYSTEM("system");

    companion object {
        fun fromRaw(raw: String?): ThemeMode = when (raw?.trim()?.lowercase()) {
            "light" -> LIGHT
            "system" -> SYSTEM
            else -> DARK
        }
    }
}

enum class HomeGroupBy(val rawValue: String) {
    NONE("none"),
    CATEGORY("category"),
    DIFFICULTY("difficulty"),
    KEY("key"),
    ARTIST("artist");

    fun label(strings: (String) -> String): String =
        strings("ui.home.groupModes.$rawValue")
}

enum class HomeKeyFilter(val rawValue: String) {
    ALL("all"),
    NATURAL("natural"),
    SHARP("sharp"),
    FLAT("flat");

    fun label(strings: (String) -> String): String =
        strings("ui.home.keyFilters.$rawValue")
}

enum class HomeSortBy(val rawValue: String, val i18nKey: String) {
    POPULAR("popular", "popular"),
    DIFFICULTY_ASC("difficultyAsc", "difficulty-asc"),
    DIFFICULTY_DESC("difficultyDesc", "difficulty-desc"),
    DURATION_ASC("durationAsc", "duration-asc"),
    DURATION_DESC("durationDesc", "duration-desc"),
    BPM_DESC("bpmDesc", "bpm-desc"),
    TITLE("title", "title");

    fun label(strings: (String) -> String): String =
        strings("ui.home.sortModes.$i18nKey")
}

sealed interface PracticeLoop {
    data object Off : PracticeLoop
    data class Start(val beat: Double) : PracticeLoop
    data class Active(val startBeat: Double, val endBeat: Double) : PracticeLoop {
        val length: Double get() = max(1e-6, endBeat - startBeat)
        fun contains(beat: Double): Boolean = beat >= startBeat && beat < endBeat
    }

    val activeRange: Active?
        get() = this as? Active

    fun wrappedBeat(beat: Double): Double {
        val active = activeRange ?: return beat
        if (beat < active.endBeat) return beat
        val len = active.length
        return active.startBeat + ((beat - active.endBeat) % len)
    }
}

// MARK: - Music Structure Models

@Immutable
data class KeySignature(
    val tonic: String,
    val mode: String,
    val sharps: Int,
    val labelZh: String,
    val labelEn: String,
) {
    val keyId: String get() = "$tonic-$mode"

    fun displayLabel(language: AppLanguage): String =
        MusicTheory.keySignatureLabel(this, language)

    companion object {
        val C_MAJOR = KeySignature(
            tonic = "C",
            mode = "major",
            sharps = 0,
            labelZh = "C 大调",
            labelEn = "C Major",
        )
    }
}

@Immutable
data class TimeSignature(
    val numerator: Int,
    val denominator: Int,
) {
    val displayString: String get() = "$numerator/$denominator"

    companion object {
        val COMMON_TIME = TimeSignature(numerator = 4, denominator = 4)
    }
}

@Immutable
data class TimeSignatureChange(
    val beat: Double,
    val numerator: Int,
    val denominator: Int,
) {
    val timeSignature: TimeSignature
        get() = TimeSignature(numerator = numerator, denominator = denominator)
}

typealias TimeSignatureEvent = TimeSignatureChange

@Immutable
data class TempoEvent(
    val beat: Double,
    val bpm: Double,
)

@Immutable
data class KeySignatureEvent(
    val beat: Double,
    val keySignature: KeySignature,
)

@Immutable
data class NoteEvent(
    val id: String,
    val midi: Int,
    val startBeat: Double,
    val durationBeats: Double,
    val velocity: Double,
    val hand: Hand,
    val finger: Int,
    val accidental: String? = null,
    val isCrossover: Boolean? = null,
    val detuneCents: Double? = null,
) {
    val endBeat: Double get() = startBeat + durationBeats

    fun withHand(newHand: Hand): NoteEvent = copy(hand = newHand)

    fun withFinger(newFinger: Int): NoteEvent = copy(finger = newFinger)
}

@Immutable
data class PedalEvent(
    val startBeat: Double,
    val endBeat: Double,
    val type: PedalType = PedalType.SUSTAIN,
)

@Immutable
data class DynamicEvent(
    val beat: Double,
    val marking: DynamicMarking,
)

@Immutable
data class SongNames(
    val popular: List<String>? = null,
    val officialZh: String? = null,
    val officialEn: String? = null,
    val original: String? = null,
    val originalLang: String? = null,
    val originalLangEn: String? = null,
    val catalogOpus: String? = null,
)

@Immutable
data class SongLocalizationRecord(
    val songId: String,
    val locale: String,
    val title: String,
    val composer: String,
    val catalogOpus: String,
    val description: String,
    val techniqueFocus: List<String>,
    val eraOrStyle: String,
    val originalLang: String,
    val detailedIntro: String,
    val practiceTips: List<String>,
    val aliases: List<String>,
)

// MARK: - Catalog & Score Models

@Immutable
data class SongCatalogEntry(
    val id: String,
    val slug: String? = null,
    val titleZh: String,
    val titleEn: String,
    val composer: String,
    val composerEn: String? = null,
    val artistZh: String? = null,
    val category: SongCategory,
    val difficulty: Int,
    val difficultyLabel: String,
    val bpm: Double,
    val tempoMarking: String,
    val timeSignature: TimeSignature,
    val timeSignatureChanges: List<TimeSignatureChange>? = null,
    val keySignature: KeySignature,
    val pickupBeats: Double? = null,
    val totalBeats: Double,
    val noteCount: Int,
    val description: String,
    val descriptionEn: String? = null,
    val techniqueFocus: List<String>,
    val techniqueFocusEn: List<String>? = null,
    val accentColor: String,
    val scoreFile: String,
    val popularityRank: Int,
    val popularityScore: Int? = null,
    val names: SongNames? = null,
    val year: String? = null,
    val eraOrStyle: String? = null,
    val eraOrStyleEn: String? = null,
    val detailedIntro: String? = null,
    val detailedIntroEn: String? = null,
    val practiceTips: List<String>? = null,
    val practiceTipsEn: List<String>? = null,
    val localizations: Map<String, SongLocalizationRecord>? = null,
) {
    val isImported: Boolean get() = id.startsWith(IMPORTED_MIDI_PREFIX)

    private fun localized(language: AppLanguage): SongLocalizationRecord? =
        localizations?.get(language.code)

    fun displayTitle(language: AppLanguage): String {
        val base = if (language == AppLanguage.SIMPLIFIED_CHINESE) {
            firstText(titleZh, titleEn)
        } else {
            firstText(titleEn, titleZh)
        }
        return firstText(localized(language)?.title, base, id)
    }

    fun displaySubtitle(language: AppLanguage): String {
        val alternate = if (language == AppLanguage.ENGLISH) "" else titleEn
        return if (alternate == displayTitle(language)) "" else alternate
    }

    fun displayComposer(language: AppLanguage, strings: ((String) -> String)? = null): String {
        if (isImported && strings != null) return strings("music.imported.composer")
        val base = if (language == AppLanguage.SIMPLIFIED_CHINESE) {
            firstText(composer, composerEn)
        } else {
            firstText(composerEn, composer)
        }
        return firstText(localized(language)?.composer, base)
    }

    fun displayArtist(language: AppLanguage, strings: ((String) -> String)? = null): String =
        if (language == AppLanguage.SIMPLIFIED_CHINESE) {
            firstText(artistZh, displayComposer(language, strings))
        } else {
            displayComposer(language, strings)
        }

    fun displayDescription(language: AppLanguage, strings: ((String) -> String)? = null): String {
        if (isImported && strings != null) return strings("music.imported.description")
        val base = if (language == AppLanguage.SIMPLIFIED_CHINESE) {
            firstText(description, descriptionEn)
        } else {
            firstText(descriptionEn, description)
        }
        return firstText(localized(language)?.description, base)
    }

    fun displayDetailedIntro(language: AppLanguage, strings: ((String) -> String)? = null): String {
        if (isImported) return displayDescription(language, strings)
        val base = if (language == AppLanguage.SIMPLIFIED_CHINESE) {
            firstText(detailedIntro, detailedIntroEn)
        } else {
            firstText(detailedIntroEn, detailedIntro)
        }
        return firstText(localized(language)?.detailedIntro, base, displayDescription(language, strings))
    }

    fun displayTechniqueFocus(language: AppLanguage, strings: ((String) -> String)? = null): List<String> {
        if (isImported && strings != null) return listOf(strings("playlist.source.imported"))
        return if (language == AppLanguage.SIMPLIFIED_CHINESE) {
            firstList(localized(language)?.techniqueFocus, techniqueFocus, techniqueFocusEn)
        } else {
            firstList(localized(language)?.techniqueFocus, techniqueFocusEn, techniqueFocus)
        }
    }

    fun displayPracticeTips(language: AppLanguage): List<String> {
        if (isImported) return emptyList()
        return if (language == AppLanguage.SIMPLIFIED_CHINESE) {
            firstList(localized(language)?.practiceTips, practiceTips, practiceTipsEn)
        } else {
            firstList(localized(language)?.practiceTips, practiceTipsEn, practiceTips)
        }
    }

    fun displayEraOrStyle(language: AppLanguage, strings: ((String) -> String)? = null): String? {
        if (isImported && strings != null) return strings("playlist.source.imported")
        val base = if (language == AppLanguage.SIMPLIFIED_CHINESE) {
            firstText(eraOrStyle, eraOrStyleEn)
        } else {
            firstText(eraOrStyleEn, eraOrStyle)
        }
        val value = firstText(localized(language)?.eraOrStyle, base)
        return value.ifEmpty { null }
    }

    fun displayCatalogOpus(
        language: AppLanguage,
        englishOpusFallback: ((String) -> String?)? = null,
    ): String {
        val translated = firstText(localized(language)?.catalogOpus)
        if (translated.isNotEmpty()) return translated
        val original = firstText(names?.catalogOpus)
        if (language == AppLanguage.SIMPLIFIED_CHINESE) return original
        val english = firstText(englishOpusFallback?.invoke(id))
        if (english.isNotEmpty()) return english
        return if (original.any { it.code in 0x4E00..0x9FFF }) "" else original
    }

    fun displayOriginalTitle(language: AppLanguage): String {
        val original = firstText(names?.original)
        val forbidden = when (language) {
            AppLanguage.SIMPLIFIED_CHINESE -> return original
            AppLanguage.TRADITIONAL_CHINESE -> "钢谱练节选设隐简键响声击扫转换关乐启复随单库"
            AppLanguage.JAPANESE -> "钢谱练节选设隐简键响击扫转换关乐启复单库"
            else -> return if (original.any { it.code in 0x4E00..0x9FFF }) displayTitle(language) else original
        }
        return if (original.any { it in forbidden }) displayTitle(language) else original
    }

    fun displayOriginalLang(language: AppLanguage): String {
        val base = if (language == AppLanguage.SIMPLIFIED_CHINESE) {
            firstText(names?.originalLang, names?.originalLangEn)
        } else {
            firstText(names?.originalLangEn, names?.originalLang)
        }
        return firstText(localized(language)?.originalLang, base)
    }

    fun displayAliases(language: AppLanguage): List<String> {
        val translated = firstList(localized(language)?.aliases)
        if (translated.isNotEmpty()) return translated
        val aliases = firstList(names?.popular)
        if (language == AppLanguage.SIMPLIFIED_CHINESE) return aliases
        return aliases.filter { alias -> alias.none { it.code in 0x4E00..0x9FFF } }
    }

    fun displayDifficulty(strings: (String, Map<String, String>) -> String): String =
        strings("ui.home.gradeLabel", mapOf("grade" to difficulty.coerceIn(1, 10).toString()))

    val displayDurationSec: Double
        get() = max(0.0, totalBeats * 60.0 / max(1.0, bpm))

    val formattedDuration: String
        get() {
            val totalSeconds = displayDurationSec.roundToInt()
            val minutes = totalSeconds / 60
            val seconds = totalSeconds % 60
            return "%d:%02d".format(minutes, seconds)
        }

    companion object {
        const val IMPORTED_MIDI_PREFIX = "local-midi-"

        private fun firstText(vararg candidates: String?): String =
            candidates.asSequence()
                .mapNotNull { it?.trim() }
                .firstOrNull { it.isNotEmpty() }
                ?: ""

        private fun firstList(vararg candidates: List<String>?): List<String> {
            for (candidate in candidates) {
                val values = candidate.orEmpty().map { it.trim() }.filter { it.isNotEmpty() }
                if (values.isNotEmpty()) return values
            }
            return emptyList()
        }
    }
}

@Immutable
data class SongScore(
    val notes: List<NoteEvent>,
    val pedalEvents: List<PedalEvent> = emptyList(),
    val dynamics: List<DynamicEvent> = emptyList(),
    val totalBeats: Double,
    val pickupBeats: Double? = null,
    val timeSignatureChanges: List<TimeSignatureChange>? = null,
    val tempoEvents: List<TempoEvent>? = null,
    val keySignatureEvents: List<KeySignatureEvent>? = null,
)

/** Public cross-package alias matching the mobile parity contract. */
typealias PianoScore = SongScore

@Immutable
data class SongDefinition(
    val meta: SongCatalogEntry,
    val score: SongScore,
) {
    val id: String get() = meta.id
    val notes: List<NoteEvent> get() = score.notes
    val pedalEvents: List<PedalEvent> get() = score.pedalEvents
    val dynamics: List<DynamicEvent> get() = score.dynamics
    val totalBeats: Double get() = if (score.totalBeats > 0.0) score.totalBeats else meta.totalBeats
    val pickupBeats: Double get() = score.pickupBeats ?: meta.pickupBeats ?: 0.0
    val timeSignatureChanges: List<TimeSignatureChange>?
        get() = score.timeSignatureChanges ?: meta.timeSignatureChanges
}

// MARK: - Preview Models

@Immutable
data class PreviewNote(
    val xNorm: Float,
    val widthNorm: Float,
    val midi: Int,
    val isRightHand: Boolean,
    val isLead: Boolean,
    val velocityTier: Int,
)

@Immutable
data class SongPreview(
    val songId: String,
    val startSec: Float,
    val endSec: Float,
    val totalSec: Float,
    val beatsPerMeasure: Float,
    val startBeat: Float,
    val endBeat: Float,
    val pickupBeats: Float,
    val minMidi: Int,
    val maxMidi: Int,
    val notes: List<PreviewNote>,
    val chords: List<Pair<Float, String>> = emptyList(),
)

// MARK: - Hand Planning Models

@Immutable
data class PlannedContact(
    val id: String,
    val midi: Int,
    val startBeat: Double,
    val durationBeats: Double,
    val velocity: Double,
    val hand: Hand,
    val finger: Int,
    val accidental: String? = null,
    val isCrossover: Boolean? = null,
    val detuneCents: Double? = null,
    val release: Double = startBeat + durationBeats,
    val reassigned: Boolean = false,
) {
    val endBeat: Double get() = startBeat + durationBeats

    fun contactEnd(mode: HandPracticeMode): Double =
        if (mode == HandPracticeMode.BOTH) release else min(release, endBeat)

    fun toNoteEvent(): NoteEvent = NoteEvent(
        id = id,
        midi = midi,
        startBeat = startBeat,
        durationBeats = durationBeats,
        velocity = velocity,
        hand = hand,
        finger = finger,
        accidental = accidental,
        isCrossover = isCrossover,
        detuneCents = detuneCents,
    )

    companion object {
        fun fromNote(note: NoteEvent, hand: Hand = note.hand, release: Double = note.endBeat): PlannedContact =
            PlannedContact(
                id = note.id,
                midi = note.midi,
                startBeat = note.startBeat,
                durationBeats = note.durationBeats,
                velocity = note.velocity,
                hand = hand,
                finger = note.finger,
                accidental = note.accidental,
                isCrossover = note.isCrossover,
                detuneCents = note.detuneCents,
                release = release,
            )
    }
}

@Immutable
data class PlannedHandPose(
    val beat: Double,
    val notes: List<PlannedContact>,
    val x: Float = 0f,
    val spread: Float = 1f,
    val blackShift: Float = 0f,
    val travel: Double = 0.0,
    val clearBy: Double? = null,
    val pedalRelaxed: Boolean = false,
)

@Immutable
data class HandPoseFrame(
    val beat: Double,
    val timeSec: Double,
    val leftPose: PlannedHandPose? = null,
    val rightPose: PlannedHandPose? = null,
    val leftX: Float = -3.0f,
    val rightX: Float = 3.0f,
    val leftBlackShift: Float = 0f,
    val rightBlackShift: Float = 0f,
    val leftIsPedalRelaxed: Boolean = false,
    val rightIsPedalRelaxed: Boolean = false,
    val activeLeftFingers: Map<Int, Int> = emptyMap(),
    val activeRightFingers: Map<Int, Int> = emptyMap(),
    val isCrossHand: Boolean = false,
    val isShiftingLeft: Boolean = false,
    val isShiftingRight: Boolean = false,
) {
    val isPedalRelaxed: Boolean get() = leftIsPedalRelaxed || rightIsPedalRelaxed
}

// MARK: - Playback, Stats & Settings Models

@Immutable
data class PedalState(
    val scoreSustain: Boolean = false,
    val manualSustain: Boolean = false,
    val sostenuto: Boolean = false,
    val unaCorda: Boolean = false,
    val showScorePedal: Boolean = true,
) {
    val activeSustain: Boolean get() = (showScorePedal && scoreSustain) || manualSustain
    val isManualSustain: Boolean get() = manualSustain
}

@Immutable
data class PlaybackSnapshot(
    val isPlaying: Boolean = false,
    val currentBeat: Double = 0.0,
    val totalBeats: Double = 0.0,
    val currentTimeSec: Double = 0.0,
    val totalTimeSec: Double = 0.0,
    val currentMeasure: Int = 1,
    val currentBeatInMeasure: Double = 0.0,
    val activeNotes: List<NoteEvent> = emptyList(),
    val upcomingNotes: List<NoteEvent> = emptyList(),
    val pedalActive: Boolean = false,
    val pedalState: PedalState = PedalState(),
    val currentDynamic: DynamicMarking = DynamicMarking.MF,
    val effectiveBpm: Double = 120.0,
) {
    companion object {
        val EMPTY = PlaybackSnapshot()
    }
}

@Immutable
data class VisualizerSettings(
    val mode: VisualMode = VisualMode.WATERFALL,
    val tempoScale: Double = 1.0,
    val handMode: HandPracticeMode = HandPracticeMode.BOTH,
    val showHands: Boolean = true,
    val showFingering: Boolean = true,
    val noteBadgeMode: NoteBadgeMode = NoteBadgeMode.FINGER,
    val showDynamics: Boolean = true,
    val showPedal: Boolean = true,
    val keyLabelMode: KeyLabelMode = KeyLabelMode.NOTE,
    val metronomeEnabled: Boolean = false,
    val solfegeSystem: SolfegeSystem = SolfegeSystem.FIXED,
    val vocalSolfegeMode: VocalSolfegeMode = VocalSolfegeMode.OFF,
    val vocalSolfegeVolume: Double = 0.72,
    val showLyricsBar: Boolean = true,
    val cameraPreset: CameraPreset = CameraPreset.CLASSIC,
    val waterfallSpeed: Double = 1.0,
    val volume: Double = 0.85,
) {
    /** Presets only change visual presentation, preserving speed, hand mode, volume and vocal settings. */
    fun applyPreset(preset: SettingsPreset): VisualizerSettings = when (preset) {
        SettingsPreset.CONCERT -> copy(
            showHands = true,
            showFingering = false,
            keyLabelMode = KeyLabelMode.NONE,
            showLyricsBar = false,
            showDynamics = true,
            showPedal = true,
            waterfallSpeed = 1.0,
            cameraPreset = CameraPreset.CINEMATIC,
            noteBadgeMode = NoteBadgeMode.NONE,
        )
        SettingsPreset.PRACTICE -> copy(
            showHands = true,
            showFingering = true,
            keyLabelMode = KeyLabelMode.NOTE,
            showLyricsBar = true,
            showDynamics = true,
            showPedal = true,
            waterfallSpeed = 1.0,
            cameraPreset = CameraPreset.CLASSIC,
            noteBadgeMode = NoteBadgeMode.FINGER,
        )
        SettingsPreset.SIGHT_READ -> copy(
            showHands = false,
            showFingering = true,
            keyLabelMode = KeyLabelMode.NOTE,
            showLyricsBar = false,
            showDynamics = true,
            showPedal = true,
            waterfallSpeed = 0.9,
            cameraPreset = CameraPreset.PERFORMER,
            noteBadgeMode = NoteBadgeMode.NOTE,
        )
    }

    val activePreset: SettingsPreset?
        get() = SettingsPreset.entries.firstOrNull { preset ->
            var candidate = applyPreset(preset)
            if (abs(candidate.waterfallSpeed - waterfallSpeed) < 0.01) {
                candidate = candidate.copy(waterfallSpeed = waterfallSpeed)
            }
            this == candidate
        }

    val drawerDefaults: VisualizerSettings
        get() = VisualizerSettings(mode = mode, tempoScale = tempoScale, handMode = handMode)

    val canResetDrawer: Boolean
        get() {
            var defaults = drawerDefaults
            if (abs(waterfallSpeed - defaults.waterfallSpeed) < 0.005) {
                defaults = defaults.copy(waterfallSpeed = waterfallSpeed)
            }
            if (abs(volume - defaults.volume) < 0.005) {
                defaults = defaults.copy(volume = volume)
            }
            if (abs(vocalSolfegeVolume - defaults.vocalSolfegeVolume) < 0.005) {
                defaults = defaults.copy(vocalSolfegeVolume = vocalSolfegeVolume)
            }
            return this != defaults
        }

    companion object {
        val DEFAULT = VisualizerSettings()
    }
}

@Immutable
data class SongPlayStats(
    val songId: String,
    val playCount: Int = 0,
    val totalSeconds: Double = 0.0,
    val lastPlayedAtMs: Long = 0L,
)

@Immutable
data class LibraryPackRecord(
    val packId: String,
    val edition: String,
    val nameZh: String,
    val nameEn: String,
    val version: String,
    val sourceUrl: String? = null,
    val songCount: Int,
    val installedAtEpochSec: Long = 0L,
)

@Immutable
data class LibrarySourceRecord(
    val repoName: String,
    val urlString: String? = null,
    val stars: Int? = null,
    val license: String,
    val songCount: Int,
    val snapshotDate: String,
)

@Immutable
data class LibraryInfo(
    val schemaVersion: Int,
    val edition: String,
    val packId: String,
    val nameZh: String,
    val nameEn: String,
    val version: String,
    val songCount: Int,
    val fileSizeBytes: Long,
    val isExternalLibrary: Boolean,
    val contentDigest: String,
    val builtAt: String,
    val packs: List<LibraryPackRecord>,
    val sources: List<LibrarySourceRecord>,
) {
    fun displayName(language: AppLanguage, strings: (String) -> String): String {
        if (!isExternalLibrary) return strings("native.builtInLibrary")
        val candidates = if (language == AppLanguage.SIMPLIFIED_CHINESE) {
            listOf(nameZh, nameEn)
        } else {
            listOf(nameEn, nameZh)
        }
        return candidates.firstOrNull { it.isNotBlank() } ?: strings("native.importedLibrary")
    }

    val isPublicDomainOnly: Boolean
        get() = edition == "public-domain" && !isExternalLibrary
}

/** Public alias matching the parity spec contract. */
typealias LibraryPackInfo = LibraryInfo

@Immutable
data class HomeSectionGroup(
    val id: String,
    val title: String,
    val subtitle: String? = null,
    val entries: List<SongCatalogEntry>,
)
