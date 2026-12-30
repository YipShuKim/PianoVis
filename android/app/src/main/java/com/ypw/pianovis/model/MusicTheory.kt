package com.ypw.pianovis.model

import androidx.compose.runtime.Immutable
import com.ypw.pianovis.app.AppLanguage
import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

@Immutable
data class KeyGeometrySpec(
    val midi: Int,
    val isBlack: Boolean,
    val x: Float,
    val width: Float,
    val depth: Float,
    val height: Float,
    val whiteIndex: Int,
)

@Immutable
data class StaffPosition(
    val diatonicStep: Int,
    val accidentalSymbol: String?,
)

@Immutable
data class MeasureInfo(
    val measure: Int,
    val beatInMeasure: Double,
    val isPickup: Boolean,
    val timeSignature: TimeSignature,
    val beatsPerMeasure: Double,
)

@Immutable
data class SolfegeDetails(
    val label: String,
    val syllable: String,
    val degreeNumber: Int,
)

/**
 * Pure-Kotlin music theory and 88-key piano geometry matching iOS `MusicTheory.swift`.
 */
object MusicTheory {
    const val MIN_MIDI: Int = 21
    const val MAX_MIDI: Int = 108
    const val TOTAL_KEYS: Int = 88
    const val TOTAL_WHITE_KEYS: Int = 52

    const val WHITE_KEY_WIDTH: Float = 0.23f
    const val WHITE_KEY_GAP: Float = 0.012f
    const val WHITE_KEY_PITCH: Float = WHITE_KEY_WIDTH + WHITE_KEY_GAP
    const val WHITE_KEY_DEPTH: Float = 1.48f
    const val WHITE_KEY_HEIGHT: Float = 0.22f

    const val BLACK_KEY_WIDTH: Float = 0.142f
    const val BLACK_KEY_DEPTH: Float = 0.94f
    const val BLACK_KEY_HEIGHT: Float = 0.20f

    const val KEYBOARD_TOTAL_WIDTH: Float = TOTAL_WHITE_KEYS * WHITE_KEY_PITCH - WHITE_KEY_GAP

    const val KEY_BACK_Z: Float = -WHITE_KEY_DEPTH * 0.5f
    const val KEY_FRONT_Z: Float = WHITE_KEY_DEPTH * 0.5f
    const val WHITE_KEY_CENTER_Z: Float = 0f
    const val BLACK_KEY_CENTER_Z: Float = KEY_BACK_Z + BLACK_KEY_DEPTH * 0.5f
    const val WHITE_KEY_TOP_Y: Float = WHITE_KEY_HEIGHT

    private val blackKeyPitchClasses = setOf(1, 3, 6, 8, 10)

    private val noteNamesSharp = arrayOf("C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B")
    private val noteNamesFlat = arrayOf("C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B")

    private val solfegeDisplaySharp = arrayOf("Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si")
    private val solfegeDisplayFlat = arrayOf("Do", "Re♭", "Re", "Mi♭", "Mi", "Fa", "Sol♭", "Sol", "La♭", "La", "Si♭", "Si")

    private val solfegeSyllableSharp = arrayOf("do", "do", "re", "re", "mi", "fa", "fa", "sol", "sol", "la", "la", "si")
    private val solfegeSyllableFlat = arrayOf("do", "re", "re", "mi", "mi", "fa", "sol", "sol", "la", "la", "si", "si")

    private val degreeNumbersSharp = intArrayOf(1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6, 7)
    private val degreeNumbersFlat = intArrayOf(1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7, 7)

    private val jianpuSharp = arrayOf("1", "♯1", "2", "♯2", "3", "4", "♯4", "5", "♯5", "6", "♯6", "7")
    private val jianpuFlat = arrayOf("1", "♭2", "2", "♭3", "3", "4", "♭5", "5", "♭6", "6", "♭7", "7")

    private val letterBasePc = intArrayOf(0, 2, 4, 5, 7, 9, 11)
    private val sharpOrder = intArrayOf(3, 0, 4, 1, 5, 2, 6) // F C G D A E B
    private val flatOrder = intArrayOf(6, 2, 5, 1, 4, 0, 3)  // B E A D G C F

    private val blackKeyOpticalOffsets = mapOf(
        1 to -0.07f,
        3 to 0.07f,
        6 to -0.08f,
        8 to 0.0f,
        10 to 0.08f,
    )

    private val tonicPitchClassMap = mapOf(
        "C" to 0, "B#" to 0, "B♯" to 0,
        "C#" to 1, "C♯" to 1, "Db" to 1, "D♭" to 1,
        "D" to 2,
        "D#" to 3, "D♯" to 3, "Eb" to 3, "E♭" to 3,
        "E" to 4, "Fb" to 4, "F♭" to 4,
        "F" to 5, "E#" to 5, "E♯" to 5,
        "F#" to 6, "F♯" to 6, "Gb" to 6, "G♭" to 6,
        "G" to 7,
        "G#" to 8, "G♯" to 8, "Ab" to 8, "A♭" to 8,
        "A" to 9,
        "A#" to 10, "A♯" to 10, "Bb" to 10, "B♭" to 10,
        "B" to 11, "Cb" to 11, "C♭" to 11,
    )

    private val whiteIndexTable: IntArray = IntArray(MAX_MIDI + 1).also { table ->
        var whiteIdx = 0
        for (midi in MIN_MIDI..MAX_MIDI) {
            if (positiveMod(midi, 12) in blackKeyPitchClasses) {
                table[midi] = max(0, whiteIdx - 1)
            } else {
                table[midi] = whiteIdx
                whiteIdx++
            }
        }
    }

    private val keySpecTable: Array<KeyGeometrySpec> = Array(TOTAL_KEYS) { offset ->
        val midi = MIN_MIDI + offset
        val pc = positiveMod(midi, 12)
        val black = pc in blackKeyPitchClasses
        val whiteIdx = whiteIndexTable[midi]
        if (!black) {
            KeyGeometrySpec(
                midi = midi,
                isBlack = false,
                x = whiteIndexToX(whiteIdx),
                width = WHITE_KEY_WIDTH,
                depth = WHITE_KEY_DEPTH,
                height = WHITE_KEY_HEIGHT,
                whiteIndex = whiteIdx,
            )
        } else {
            val prevX = whiteIndexToX(whiteIdx)
            val nextX = whiteIndexToX(whiteIdx + 1)
            val optical = (blackKeyOpticalOffsets[pc] ?: 0f) * WHITE_KEY_PITCH
            KeyGeometrySpec(
                midi = midi,
                isBlack = true,
                x = (prevX + nextX) * 0.5f + optical,
                width = BLACK_KEY_WIDTH,
                depth = BLACK_KEY_DEPTH,
                height = BLACK_KEY_HEIGHT,
                whiteIndex = whiteIdx,
            )
        }
    }

    fun positiveMod(value: Int, modulus: Int): Int = ((value % modulus) + modulus) % modulus

    fun isBlackKey(midi: Int): Boolean = positiveMod(midi, 12) in blackKeyPitchClasses

    fun whiteKeyIndex(midi: Int): Int = whiteIndexTable[midi.coerceIn(MIN_MIDI, MAX_MIDI)]

    fun whiteIndexToX(whiteIndex: Int): Float =
        (whiteIndex.toFloat() - (TOTAL_WHITE_KEYS - 1) * 0.5f) * WHITE_KEY_PITCH

    fun keyCenterX(midi: Int): Float = keyGeometrySpec(midi).x

    fun keyGeometrySpec(midi: Int): KeyGeometrySpec =
        keySpecTable[midi.coerceIn(MIN_MIDI, MAX_MIDI) - MIN_MIDI]

    fun midiToFreq(midi: Int, detuneCents: Double = 0.0): Double =
        440.0 * 2.0.pow(((midi - 69).toDouble() + detuneCents / 100.0) / 12.0)

    fun noteName(midi: Int, preferFlats: Boolean = false): String {
        val pc = positiveMod(midi, 12)
        val octave = floor(midi / 12.0).toInt() - 1
        val name = if (preferFlats) noteNamesFlat[pc] else noteNamesSharp[pc]
        return "$name$octave"
    }

    fun movableDoRootPc(keySignature: KeySignature?): Int {
        val ks = keySignature ?: return 0
        val raw = ks.tonic.trim()
        if (raw.isEmpty()) return 0
        val normalized = raw[0].uppercaseChar() + raw.substring(1)
        val tonicPc = tonicPitchClassMap[normalized] ?: 0
        return if (ks.mode.equals("minor", ignoreCase = true)) positiveMod(tonicPc + 3, 12) else tonicPc
    }

    /** Returns solfège label without octave numbers. */
    fun midiToSolfege(
        midi: Int,
        keySignature: KeySignature? = null,
        system: SolfegeSystem = SolfegeSystem.FIXED,
    ): String {
        val preferFlats = (keySignature?.sharps ?: 0) < 0
        val rootPc = if (system == SolfegeSystem.MOVABLE) movableDoRootPc(keySignature) else 0
        val pc = positiveMod(midi - rootPc, 12)
        return if (preferFlats) solfegeDisplayFlat[pc] else solfegeDisplaySharp[pc]
    }

    fun solfegeDetails(
        midi: Int,
        keySignature: KeySignature?,
        system: SolfegeSystem,
    ): SolfegeDetails {
        val preferFlats = (keySignature?.sharps ?: 0) < 0
        val rootPc = if (system == SolfegeSystem.MOVABLE) movableDoRootPc(keySignature) else 0
        val pc = positiveMod(midi - rootPc, 12)
        return if (preferFlats) {
            SolfegeDetails(solfegeDisplayFlat[pc], solfegeSyllableFlat[pc], degreeNumbersFlat[pc])
        } else {
            SolfegeDetails(solfegeDisplaySharp[pc], solfegeSyllableSharp[pc], degreeNumbersSharp[pc])
        }
    }

    fun midiToJianpu(
        midi: Int,
        keySignature: KeySignature? = null,
        system: SolfegeSystem = SolfegeSystem.FIXED,
    ): String {
        val preferFlats = (keySignature?.sharps ?: 0) < 0
        val rootPc = if (system == SolfegeSystem.MOVABLE) movableDoRootPc(keySignature) else 0
        val shifted = midi - rootPc
        val pc = positiveMod(shifted, 12)
        val octave = floor(shifted / 12.0).toInt() - 1
        val base = if (preferFlats) jianpuFlat[pc] else jianpuSharp[pc]
        val octDiff = octave - 4
        return when {
            octDiff > 0 -> base + "⁺".repeat(min(octDiff, 3))
            octDiff < 0 -> base + "₋".repeat(min(-octDiff, 3))
            else -> base
        }
    }

    fun formatNoteBadge(
        note: NoteEvent,
        mode: NoteBadgeMode,
        keySignature: KeySignature?,
        solfegeSystem: SolfegeSystem,
    ): String = when (mode) {
        NoteBadgeMode.FINGER -> if (note.finger > 0) note.finger.toString() else ""
        NoteBadgeMode.SOLFEGE -> midiToSolfege(note.midi, keySignature, solfegeSystem)
        NoteBadgeMode.NOTE -> {
            val preferFlats = (keySignature?.sharps ?: 0) < 0
            noteName(note.midi, preferFlats)
                .replace("#", "♯")
                .replace("b", "♭")
        }
        NoteBadgeMode.JIANPU -> midiToJianpu(note.midi, keySignature, solfegeSystem)
        NoteBadgeMode.NONE -> ""
    }

    fun formatChordSymbol(midis: List<Int>, keySignature: KeySignature? = null, bassMidiOverride: Int? = null): String? =
        ChordSymbolFormatter.formatChord(midis, keySignature, bassMidiOverride)

    private fun keySignatureAlterations(sharps: Int): IntArray {
        val alts = IntArray(7)
        val clamped = sharps.coerceIn(-7, 7)
        if (clamped > 0) {
            for (i in 0 until clamped) alts[sharpOrder[i]] = 1
        } else if (clamped < 0) {
            for (i in 0 until -clamped) alts[flatOrder[i]] = -1
        }
        return alts
    }

    private fun findSpelling(midi: Int, alteration: Int): Triple<Int, Int, Int>? {
        val baseOctave = floor(midi / 12.0).toInt() - 1
        for (octOffset in -1..1) {
            val octave = baseOctave + octOffset
            for (letterIndex in 0 until 7) {
                val naturalMidi = (octave + 1) * 12 + letterBasePc[letterIndex]
                if (naturalMidi + alteration == midi) {
                    return Triple(letterIndex, octave, alteration)
                }
            }
        }
        return null
    }

    /**
     * Maps a MIDI note under a key signature to diatonic step (`C4 = 0`, `D4 = 1`, `B3 = -1`)
     * and any explicit accidental symbol (`"♯"`, `"♭"`, `"♮"`, or `null` when covered by key signature).
     */
    fun midiToStaffStep(
        midi: Int,
        keySignature: KeySignature,
        hand: Hand = Hand.RIGHT,
        accidental: String? = null,
    ): StaffPosition {
        val sigAlts = keySignatureAlterations(keySignature.sharps)
        val preferFlats = keySignature.sharps < 0

        var spelling: Triple<Int, Int, Int>? = when (accidental) {
            "sharp" -> findSpelling(midi, 1)
            "flat" -> findSpelling(midi, -1)
            "natural" -> findSpelling(midi, 0)
            else -> null
        }

        if (spelling == null) {
            spelling = findSpelling(midi, 0)
        }
        if (spelling == null) {
            val sharpSpell = findSpelling(midi, 1)
            val flatSpell = findSpelling(midi, -1)
            spelling = when {
                sharpSpell != null && sigAlts[sharpSpell.first] == 1 -> sharpSpell
                flatSpell != null && sigAlts[flatSpell.first] == -1 -> flatSpell
                preferFlats -> flatSpell ?: sharpSpell
                else -> sharpSpell ?: flatSpell
            }
        }

        val resolved = spelling ?: run {
            val octave = floor(midi / 12.0).toInt() - 1
            return StaffPosition((octave - 4) * 7, null)
        }

        val diatonicStep = (resolved.second - 4) * 7 + resolved.first
        val sigAlt = sigAlts[resolved.first]
        val symbol = when {
            resolved.third == sigAlt -> null
            resolved.third == 1 -> "♯"
            resolved.third == -1 -> "♭"
            else -> "♮"
        }
        return StaffPosition(diatonicStep, symbol)
    }

    fun beatsPerMeasure(ts: TimeSignature): Double {
        val denom = max(1, ts.denominator)
        return max(1, ts.numerator).toDouble() * (4.0 / denom.toDouble())
    }

    fun beatToMeasureInfo(beat: Double, songMeta: SongCatalogEntry): MeasureInfo =
        beatToMeasureInfo(
            beat = beat,
            timeSignature = songMeta.timeSignature,
            pickupBeats = songMeta.pickupBeats ?: 0.0,
            timeSignatureChanges = songMeta.timeSignatureChanges,
        )

    fun beatToMeasureInfo(
        beat: Double,
        timeSignature: TimeSignature,
        pickupBeats: Double = 0.0,
        timeSignatureChanges: List<TimeSignatureChange>? = null,
    ): MeasureInfo {
        val eps = 1e-9
        val pickup = if (pickupBeats > 0.0) pickupBeats else 0.0
        val initialBpm = beatsPerMeasure(timeSignature)

        if (pickup > 0.0 && beat + eps < pickup) {
            return MeasureInfo(
                measure = 0,
                beatInMeasure = max(0.0, beat),
                isPickup = true,
                timeSignature = timeSignature,
                beatsPerMeasure = initialBpm,
            )
        }

        if (timeSignatureChanges.isNullOrEmpty()) {
            val shifted = max(0.0, beat - pickup) + eps
            val measure = floor(shifted / initialBpm).toInt() + 1
            val rawInMeasure = shifted % initialBpm
            return MeasureInfo(
                measure = measure,
                beatInMeasure = max(0.0, rawInMeasure - eps),
                isPickup = false,
                timeSignature = timeSignature,
                beatsPerMeasure = initialBpm,
            )
        }

        val sortedChanges = timeSignatureChanges.sortedBy { it.beat }
        var curBeat = pickup
        var curMeasure = 1
        var curTs = timeSignature
        var curBpm = initialBpm

        for (change in sortedChanges) {
            val changeBeat = max(curBeat, change.beat)
            if (beat + eps < changeBeat) break
            val span = changeBeat - curBeat
            if (span > eps) {
                val fullMeasures = floor((span + eps) / curBpm).toInt()
                curMeasure += max(0, fullMeasures)
                curBeat = changeBeat
            }
            curTs = change.timeSignature
            curBpm = beatsPerMeasure(curTs)
        }

        val remaining = max(0.0, beat - curBeat) + eps
        val addedMeasures = floor(remaining / curBpm).toInt()
        val rawInMeasure = remaining % curBpm
        return MeasureInfo(
            measure = curMeasure + addedMeasures,
            beatInMeasure = max(0.0, rawInMeasure - eps),
            isPickup = false,
            timeSignature = curTs,
            beatsPerMeasure = curBpm,
        )
    }

    fun velocityToDynamic(velocity: Double): DynamicMarking {
        val midiVel = if (velocity <= 1.0) velocity * 127.0 else velocity
        return when {
            midiVel < 30.0 -> DynamicMarking.PP
            midiVel < 50.0 -> DynamicMarking.P
            midiVel < 70.0 -> DynamicMarking.MP
            midiVel < 90.0 -> DynamicMarking.MF
            midiVel < 110.0 -> DynamicMarking.F
            else -> DynamicMarking.FF
        }
    }

    fun dynamicLabel(marking: DynamicMarking, strings: (String) -> String): String =
        strings("music.dynamic.${marking.rawValue}")

    private val tempoMarkingZh = mapOf(
        "adagio" to "柔板",
        "adagio / allegro" to "柔板 / 快板",
        "adagio cantabile" to "如歌的柔板",
        "adagio sostenuto" to "持续的柔板",
        "allegretto" to "小快板",
        "allegro" to "快板",
        "allegro con brio" to "充满活力的快板",
        "allegro moderato" to "中庸的快板",
        "animato" to "活泼地",
        "andante" to "行板",
        "andante con moto" to "流动的行板",
        "andante espressivo" to "富有表现力的行板",
        "andante non troppo" to "不太慢的行板",
        "andante très expressif" to "富有表现力的行板",
        "andantino" to "小行板",
        "andantino con moto" to "流动的小行板",
        "larghetto" to "小广板",
        "largo" to "广板",
        "largo / moderato" to "广板 / 中板",
        "lent" to "慢板",
        "lent et douloureux" to "缓慢而悲痛地",
        "lento con gran espressione" to "充满深情的慢板",
        "moderato" to "中板",
        "not fast (ragtime)" to "不快（拉格泰姆）",
        "poco allegro, con affetto" to "稍快板，深情地",
        "poco moto" to "略带流动",
        "presto" to "急板",
        "presto agitato" to "激动的急板",
        "sehr langsam" to "极慢",
        "tempo di marcia" to "进行曲速度",
        "tempo di valse" to "圆舞曲速度",
        "tempo giusto" to "严格按速度",
    )

    private val tempoWordZh = mapOf(
        "grave" to "庄板", "largo" to "广板", "larghetto" to "小广板", "lento" to "慢板", "lent" to "慢板",
        "adagio" to "柔板", "andante" to "行板", "andantino" to "小行板", "moderato" to "中板",
        "allegretto" to "小快板", "allegro" to "快板", "animato" to "活泼地", "vivace" to "活泼的快板",
        "vivo" to "生动地", "presto" to "急板", "prestissimo" to "最急板", "cantabile" to "如歌地",
        "sostenuto" to "持续地", "espressivo" to "富有表现力", "expressif" to "富有表现力",
        "très" to "非常", "tres" to "非常", "agitato" to "激动地", "brio" to "活力", "moto" to "流动",
        "poco" to "略微", "non" to "不", "troppo" to "过分", "ma" to "但", "con" to "带",
        "gran" to "极大", "espressione" to "表情", "affetto" to "深情", "tempo" to "速度",
        "marcia" to "进行曲", "valse" to "圆舞曲", "giusto" to "严格", "sehr" to "极",
        "langsam" to "慢", "douloureux" to "悲痛地", "et" to "而", "di" to "",
        "ragtime" to "拉格泰姆", "fast" to "快", "not" to "不",
    )

    private val japaneseTonicNames = mapOf(
        "C" to "ハ", "C#" to "嬰ハ", "Db" to "変ニ", "D" to "ニ", "D#" to "嬰ニ", "Eb" to "変ホ",
        "E" to "ホ", "F" to "ヘ", "F#" to "嬰ヘ", "Gb" to "変ト", "G" to "ト", "G#" to "嬰ト",
        "Ab" to "変イ", "A" to "イ", "A#" to "嬰イ", "Bb" to "変ロ", "B" to "ロ",
        "Cb" to "変ハ", "B#" to "嬰ロ", "E#" to "嬰ホ", "Fb" to "変ヘ",
    )

    private val koreanTonicNames = mapOf(
        "C" to "다", "C#" to "올림다", "Db" to "내림라", "D" to "라", "D#" to "올림라", "Eb" to "내림마",
        "E" to "마", "F" to "바", "F#" to "올림바", "Gb" to "내림사", "G" to "사", "G#" to "올림사",
        "Ab" to "내림가", "A" to "가", "A#" to "올림가", "Bb" to "내림나", "B" to "나",
        "Cb" to "내림다", "B#" to "올림나", "E#" to "올림마", "Fb" to "내림바",
    )

    private val frenchTonicNames = mapOf(
        "C" to "do", "C#" to "do dièse", "Db" to "ré bémol", "D" to "ré", "D#" to "ré dièse", "Eb" to "mi bémol",
        "E" to "mi", "F" to "fa", "F#" to "fa dièse", "Gb" to "sol bémol", "G" to "sol", "G#" to "sol dièse",
        "Ab" to "la bémol", "A" to "la", "A#" to "la dièse", "Bb" to "si bémol", "B" to "si",
        "Cb" to "do bémol", "B#" to "si dièse", "E#" to "mi dièse", "Fb" to "fa bémol",
    )

    private val germanMajorTonicNames = mapOf(
        "C" to "C", "C#" to "Cis", "Db" to "Des", "D" to "D", "D#" to "Dis", "Eb" to "Es",
        "E" to "E", "F" to "F", "F#" to "Fis", "Gb" to "Ges", "G" to "G", "G#" to "Gis",
        "Ab" to "As", "A" to "A", "A#" to "Ais", "Bb" to "B", "B" to "H",
        "Cb" to "Ces", "B#" to "His", "E#" to "Eis", "Fb" to "Fes",
    )

    private val germanMinorTonicNames = mapOf(
        "C" to "c", "C#" to "cis", "Db" to "des", "D" to "d", "D#" to "dis", "Eb" to "es",
        "E" to "e", "F" to "f", "F#" to "fis", "Gb" to "ges", "G" to "g", "G#" to "gis",
        "Ab" to "as", "A" to "a", "A#" to "ais", "Bb" to "b", "B" to "h",
        "Cb" to "ces", "B#" to "his", "E#" to "eis", "Fb" to "fes",
    )

    private val spanishTonicNames = mapOf(
        "C" to "do", "C#" to "do sostenido", "Db" to "re bemol", "D" to "re", "D#" to "re sostenido", "Eb" to "mi bemol",
        "E" to "mi", "F" to "fa", "F#" to "fa sostenido", "Gb" to "sol bemol", "G" to "sol", "G#" to "sol sostenido",
        "Ab" to "la bemol", "A" to "la", "A#" to "la sostenido", "Bb" to "si bemol", "B" to "si",
        "Cb" to "do bemol", "B#" to "si sostenido", "E#" to "mi sostenido", "Fb" to "fa bemol",
    )

    private val traditionalMusicPairs = listOf(
        "大调" to "大調", "小调" to "小調", "充满" to "充滿", "庄" to "莊", "广" to "廣",
        "泼" to "潑", "欢" to "歡", "优" to "優", "轻" to "輕", "带" to "帶",
        "流动" to "流動", "动" to "動", "表现" to "表現", "持续" to "持續", "缓" to "緩",
        "极" to "極", "严" to "嚴", "圆" to "圓", "进" to "進", "态" to "態",
        "气" to "氣", "过" to "過", "满" to "滿", "现" to "現", "续" to "續",
        "调" to "調", "乐" to "樂", "声" to "聲", "节" to "節",
    )

    private val keyLabelRegex = Regex("""^([A-Ga-g])([♯♭#b]?)\s*(Major|Minor)(\s*\([^)]*\))?$""", RegexOption.IGNORE_CASE)
    private val zhAccidentalParenRegex = Regex("""\s*\([^)]*[♯♭][^)]*\)\s*$""")

    private fun traditionalMusicText(text: String): String {
        var out = text
        for ((s, t) in traditionalMusicPairs) out = out.replace(s, t)
        return out
    }

    private fun tempoTranslation(marking: String): String {
        val normalized = marking.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }.joinToString(" ").lowercase()
        tempoMarkingZh[normalized]?.let { return it }
        if (normalized.contains(" / ")) {
            val parts = normalized.split(" / ").map(::tempoTranslation)
            if (parts.all { it.isNotEmpty() }) return parts.joinToString(" / ")
        }
        val tokens = normalized.split(' ', ',', '(', ')').filter { it.isNotEmpty() }
        val translated = tokens.mapNotNull { tempoWordZh[it] }.filter { it.isNotEmpty() }
        return if (translated.isNotEmpty() && translated.size * 2 >= tokens.size) {
            translated.joinToString(" ")
        } else {
            ""
        }
    }

    fun tempoMarkingLabel(marking: String, language: AppLanguage = AppLanguage.SIMPLIFIED_CHINESE): String {
        val trimmed = marking.trim()
        if (!language.isChinese) return trimmed
        val translation = tempoTranslation(trimmed)
        val hasHan = trimmed.any { it.code in 0x4E00..0x9FFF }
        val label = if (hasHan || translation.isEmpty()) trimmed else "$trimmed $translation"
        return if (language == AppLanguage.TRADITIONAL_CHINESE) traditionalMusicText(label) else label
    }

    private fun localizedKeyPart(label: String, language: AppLanguage): String {
        val value = label.trim()
        val match = keyLabelRegex.matchEntire(value) ?: return value
        val letter = match.groupValues[1].uppercase()
        val accidental = match.groupValues[2].replace("♯", "#").replace("♭", "b")
        val key = letter + accidental
        val minor = match.groupValues[3].equals("minor", ignoreCase = true)
        val suffix = match.groupValues[4]
        return when (language) {
            AppLanguage.JAPANESE -> (japaneseTonicNames[key] ?: key) + (if (minor) "短調" else "長調") + suffix
            AppLanguage.KOREAN -> (koreanTonicNames[key] ?: key) + (if (minor) "단조" else "장조") + suffix
            AppLanguage.FRENCH -> (frenchTonicNames[key] ?: key.lowercase()) + (if (minor) " mineur" else " majeur") + suffix
            AppLanguage.GERMAN -> {
                val name = if (minor) germanMinorTonicNames[key] ?: key.lowercase() else germanMajorTonicNames[key] ?: key
                name + (if (minor) "-Moll" else "-Dur") + suffix
            }
            AppLanguage.SPANISH -> (spanishTonicNames[key] ?: key.lowercase()) + (if (minor) " menor" else " mayor") + suffix
            else -> value
        }
    }

    fun keySignatureLabel(keySignature: KeySignature, language: AppLanguage): String {
        val zh = keySignature.labelZh.trim()
        val en = keySignature.labelEn.trim()
        if (language.isChinese) {
            val zhBase = zh.replace(zhAccidentalParenRegex, "").trim()
            val label = when {
                en.isEmpty() -> zh
                zh.isEmpty() -> en
                else -> "$zhBase · $en"
            }
            return if (language == AppLanguage.TRADITIONAL_CHINESE) traditionalMusicText(label) else label
        }
        val base = en.ifEmpty {
            "${keySignature.tonic} ${if (keySignature.mode.equals("minor", ignoreCase = true)) "Minor" else "Major"}"
        }
        return base.split(" / ").joinToString(" / ") { localizedKeyPart(it, language) }
    }
}

private object ChordSymbolFormatter {
    private val sharpNames = arrayOf("C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B")
    private val flatNames = arrayOf("C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B")

    private val templates = listOf(
        "" to intArrayOf(0, 4, 7),
        "m" to intArrayOf(0, 3, 7),
        "dim" to intArrayOf(0, 3, 6),
        "aug" to intArrayOf(0, 4, 8),
        "sus4" to intArrayOf(0, 5, 7),
        "sus2" to intArrayOf(0, 2, 7),
        "7" to intArrayOf(0, 4, 7, 10),
        "maj7" to intArrayOf(0, 4, 7, 11),
        "m7" to intArrayOf(0, 3, 7, 10),
        "m7b5" to intArrayOf(0, 3, 6, 10),
        "dim7" to intArrayOf(0, 3, 6, 9),
        "mMaj7" to intArrayOf(0, 3, 7, 11),
        "7sus4" to intArrayOf(0, 5, 7, 10),
        "6" to intArrayOf(0, 4, 7, 9),
        "m6" to intArrayOf(0, 3, 7, 9),
        "add9" to intArrayOf(0, 2, 4, 7),
        "madd9" to intArrayOf(0, 2, 3, 7),
        "9" to intArrayOf(0, 2, 4, 7, 10),
        "maj9" to intArrayOf(0, 2, 4, 7, 11),
        "m9" to intArrayOf(0, 2, 3, 7, 10),
        "7" to intArrayOf(0, 4, 10),
        "maj7" to intArrayOf(0, 4, 11),
        "m7" to intArrayOf(0, 3, 10),
        "mMaj7" to intArrayOf(0, 3, 11),
    )

    private val rootPositionOnlyMasks: Set<Int> = buildSet {
        for ((_, intervals) in templates.drop(21)) {
            for (root in 0 until 12) {
                var mask = 0
                for (iv in intervals) mask = mask or (1 shl ((root + iv) % 12))
                add(mask)
            }
        }
    }

    private val candidatesByMask: Map<Int, List<Pair<Int, String>>> = buildMap<Int, MutableList<Pair<Int, String>>> {
        for ((suffix, intervals) in templates) {
            for (root in 0 until 12) {
                var mask = 0
                for (iv in intervals) mask = mask or (1 shl ((root + iv) % 12))
                getOrPut(mask) { mutableListOf() }.add(root to suffix)
            }
        }
    }

    fun formatChord(midis: List<Int>, keySignature: KeySignature?, bassMidiOverride: Int?): String? {
        if (midis.size + (if (bassMidiOverride != null) 1 else 0) < 3) return null
        var mask = 0
        var bass = Int.MAX_VALUE
        for (midi in midis) {
            mask = mask or (1 shl MusicTheory.positiveMod(midi, 12))
            if (midi < bass) bass = midi
        }
        if (bassMidiOverride != null) {
            mask = mask or (1 shl MusicTheory.positiveMod(bassMidiOverride, 12))
            if (bassMidiOverride < bass) bass = bassMidiOverride
        }
        val matches = candidatesByMask[mask] ?: return null
        val bassPc = MusicTheory.positiveMod(bass, 12)
        val names = if ((keySignature?.sharps ?: 0) < 0) flatNames else sharpNames
        for ((root, suffix) in matches) {
            if (root == bassPc) return names[bassPc] + suffix
        }
        if (mask in rootPositionOnlyMasks) return null
        val (bestRoot, bestSuffix) = matches[0]
        val quality = if (bestSuffix == "m7" && (bestRoot + 10) % 12 == bassPc) "m" else bestSuffix
        return "${names[bestRoot]}$quality/${names[bassPc]}"
    }
}
