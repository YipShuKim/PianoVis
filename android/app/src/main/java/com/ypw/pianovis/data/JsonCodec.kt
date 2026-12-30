package com.ypw.pianovis.data

import com.ypw.pianovis.model.CameraPreset
import com.ypw.pianovis.model.DynamicEvent
import com.ypw.pianovis.model.DynamicMarking
import com.ypw.pianovis.model.Hand
import com.ypw.pianovis.model.HandPracticeMode
import com.ypw.pianovis.model.KeyLabelMode
import com.ypw.pianovis.model.KeySignature
import com.ypw.pianovis.model.NoteBadgeMode
import com.ypw.pianovis.model.NoteEvent
import com.ypw.pianovis.model.PedalEvent
import com.ypw.pianovis.model.PedalType
import com.ypw.pianovis.model.PreviewNote
import com.ypw.pianovis.model.SolfegeSystem
import com.ypw.pianovis.model.SongCatalogEntry
import com.ypw.pianovis.model.SongCategory
import com.ypw.pianovis.model.SongNames
import com.ypw.pianovis.model.SongPreview
import com.ypw.pianovis.model.SongScore
import com.ypw.pianovis.model.TimeSignature
import com.ypw.pianovis.model.TimeSignatureChange
import com.ypw.pianovis.model.VisualMode
import com.ypw.pianovis.model.VisualizerSettings
import com.ypw.pianovis.model.VocalSolfegeMode
import kotlin.math.max

/**
 * Pure-Kotlin JSON parser, serializer, and model codecs.
 * Avoids Android `org.json` stubs so JVM unit tests execute identically to device runtime.
 */
object JsonCodec {
    fun parse(json: String): Any? = JsonReader(json).readRoot()

    @Suppress("UNCHECKED_CAST")
    fun parseObject(json: String): Map<String, Any?>? = parse(json) as? Map<String, Any?>

    @Suppress("UNCHECKED_CAST")
    fun parseArray(json: String): List<Any?>? = parse(json) as? List<Any?>

    fun stringify(value: Any?): String {
        val sb = StringBuilder(256)
        writeValue(sb, value)
        return sb.toString()
    }

    private fun writeValue(sb: StringBuilder, value: Any?) {
        when (value) {
            null -> sb.append("null")
            is Boolean -> sb.append(if (value) "true" else "false")
            is Int -> sb.append(value)
            is Long -> sb.append(value)
            is Float -> sb.append(if (value.isFinite()) value.toString() else "0")
            is Double -> sb.append(if (value.isFinite()) {
                val asLong = value.toLong()
                if (value == asLong.toDouble()) asLong.toString() else value.toString()
            } else {
                "0"
            })
            is Number -> sb.append(value.toString())
            is String -> writeString(sb, value)
            is Map<*, *> -> {
                sb.append('{')
                var first = true
                for ((k, v) in value) {
                    if (k == null) continue
                    if (!first) sb.append(',')
                    first = false
                    writeString(sb, k.toString())
                    sb.append(':')
                    writeValue(sb, v)
                }
                sb.append('}')
            }
            is Iterable<*> -> {
                sb.append('[')
                var first = true
                for (item in value) {
                    if (!first) sb.append(',')
                    first = false
                    writeValue(sb, item)
                }
                sb.append(']')
            }
            else -> writeString(sb, value.toString())
        }
    }

    private fun writeString(sb: StringBuilder, s: String) {
        sb.append('"')
        for (i in s.indices) {
            when (val c = s[i]) {
                '"' -> sb.append("\\\"")
                '\\' -> sb.append("\\\\")
                '\b' -> sb.append("\\b")
                '\u000C' -> sb.append("\\f")
                '\n' -> sb.append("\\n")
                '\r' -> sb.append("\\r")
                '\t' -> sb.append("\\t")
                else -> if (c.code < 0x20) {
                    sb.append("\\u%04x".format(c.code))
                } else {
                    sb.append(c)
                }
            }
        }
        sb.append('"')
    }

    // MARK: - Model Codecs

    fun decodeStringList(json: String?): List<String> {
        if (json.isNullOrBlank()) return emptyList()
        val arr = parseArray(json) ?: return emptyList()
        return arr.mapNotNull { it as? String }
    }

    fun decodeSongCatalogEntry(json: String): SongCatalogEntry? =
        parseObject(json)?.let(::mapToCatalogEntry)

    fun decodeSongCatalogEntries(json: String): List<SongCatalogEntry> {
        val arr = parseArray(json) ?: return emptyList()
        val out = ArrayList<SongCatalogEntry>(arr.size)
        for (item in arr) {
            val map = item as? Map<*, *> ?: continue
            mapToCatalogEntry(map)?.let(out::add)
        }
        return out
    }

    fun encodeSongCatalogEntry(entry: SongCatalogEntry): String =
        stringify(catalogEntryToMap(entry))

    fun encodeSongCatalogEntries(entries: List<SongCatalogEntry>): String =
        stringify(entries.map(::catalogEntryToMap))

    fun decodeSongScore(json: String): SongScore? {
        val obj = parseObject(json) ?: return null
        val notesRaw = obj["notes"] as? List<*> ?: emptyList<Any?>()
        val notes = ArrayList<NoteEvent>(notesRaw.size)
        for (item in notesRaw) {
            val m = item as? Map<*, *> ?: continue
            val midi = m.intOrNull("midi") ?: continue
            val startBeat = m.doubleOrNull("startBeat") ?: continue
            val durationBeats = m.doubleOrNull("durationBeats") ?: 0.25
            notes.add(
                NoteEvent(
                    id = m.stringOrNull("id") ?: "n${notes.size + 1}",
                    midi = midi,
                    startBeat = startBeat,
                    durationBeats = durationBeats,
                    velocity = m.doubleOrNull("velocity") ?: 0.72,
                    hand = Hand.fromRaw(m.stringOrNull("hand")),
                    finger = m.intOrNull("finger") ?: 0,
                    accidental = m.stringOrNull("accidental"),
                    isCrossover = m.boolOrNull("isCrossover"),
                    detuneCents = m.doubleOrNull("detuneCents"),
                )
            )
        }

        val pedalsRaw = obj["pedalEvents"] as? List<*> ?: emptyList<Any?>()
        val pedals = ArrayList<PedalEvent>(pedalsRaw.size)
        for (item in pedalsRaw) {
            val m = item as? Map<*, *> ?: continue
            val s = m.doubleOrNull("startBeat") ?: continue
            val e = m.doubleOrNull("endBeat") ?: continue
            pedals.add(PedalEvent(s, e, PedalType.fromRaw(m.stringOrNull("type"))))
        }

        val dynamicsRaw = obj["dynamics"] as? List<*> ?: emptyList<Any?>()
        val dynamics = ArrayList<DynamicEvent>(dynamicsRaw.size)
        for (item in dynamicsRaw) {
            val m = item as? Map<*, *> ?: continue
            val beat = m.doubleOrNull("beat") ?: continue
            val marking = DynamicMarking.fromRaw(m.stringOrNull("marking"))
            dynamics.add(DynamicEvent(beat, marking))
        }

        val tsChanges = decodeTimeSigChanges(obj["timeSignatureChanges"])
        val pickupBeats = obj.doubleOrNull("pickupBeats")
        val decodedTotal = obj.doubleOrNull("totalBeats")
        val totalBeats = if (decodedTotal != null && decodedTotal > 0.0) {
            decodedTotal
        } else {
            max(1.0, notes.maxOfOrNull { it.startBeat + it.durationBeats } ?: 1.0)
        }

        return SongScore(
            notes = notes,
            pedalEvents = pedals,
            dynamics = dynamics,
            totalBeats = totalBeats,
            pickupBeats = pickupBeats,
            timeSignatureChanges = tsChanges,
        )
    }

    fun encodeSongScore(score: SongScore): String {
        val map = linkedMapOf<String, Any?>(
            "totalBeats" to score.totalBeats,
            "pickupBeats" to (score.pickupBeats ?: 0.0),
            "notes" to score.notes.map { n ->
                linkedMapOf<String, Any?>(
                    "id" to n.id,
                    "midi" to n.midi,
                    "startBeat" to n.startBeat,
                    "durationBeats" to n.durationBeats,
                    "velocity" to n.velocity,
                    "hand" to n.hand.rawValue,
                    "finger" to n.finger,
                ).apply {
                    if (n.accidental != null) put("accidental", n.accidental)
                    if (n.isCrossover != null) put("isCrossover", n.isCrossover)
                    if (n.detuneCents != null) put("detuneCents", n.detuneCents)
                }
            },
            "pedalEvents" to score.pedalEvents.map { p ->
                linkedMapOf<String, Any?>(
                    "startBeat" to p.startBeat,
                    "endBeat" to p.endBeat,
                ).apply {
                    if (p.type != PedalType.SUSTAIN) put("type", p.type.rawValue)
                }
            },
            "dynamics" to score.dynamics.map { d ->
                linkedMapOf<String, Any?>(
                    "beat" to d.beat,
                    "marking" to d.marking.rawValue,
                )
            },
        )
        score.timeSignatureChanges?.takeIf { it.isNotEmpty() }?.let { changes ->
            map["timeSignatureChanges"] = changes.map { c ->
                linkedMapOf<String, Any?>(
                    "beat" to c.beat,
                    "numerator" to c.numerator,
                    "denominator" to c.denominator,
                )
            }
        }
        return stringify(map)
    }

    fun encodeSongPreview(preview: SongPreview): String = stringify(
        linkedMapOf<String, Any?>(
            "songId" to preview.songId,
            "startSec" to preview.startSec.toDouble(),
            "endSec" to preview.endSec.toDouble(),
            "totalSec" to preview.totalSec.toDouble(),
            "beatsPerMeasure" to preview.beatsPerMeasure.toDouble(),
            "startBeat" to preview.startBeat.toDouble(),
            "endBeat" to preview.endBeat.toDouble(),
            "pickupBeats" to preview.pickupBeats.toDouble(),
            "minMidi" to preview.minMidi,
            "maxMidi" to preview.maxMidi,
            "notes" to preview.notes.map { n ->
                linkedMapOf<String, Any?>(
                    "xNorm" to n.xNorm.toDouble(),
                    "widthNorm" to n.widthNorm.toDouble(),
                    "midi" to n.midi,
                    "isRightHand" to n.isRightHand,
                    "isLead" to n.isLead,
                    "velocityTier" to n.velocityTier,
                )
            },
        )
    )

    fun decodeSongPreview(json: String): SongPreview? {
        val obj = parseObject(json) ?: return null
        val songId = obj.stringOrNull("songId") ?: return null
        val notesRaw = obj["notes"] as? List<*> ?: emptyList<Any?>()
        val notes = ArrayList<PreviewNote>(notesRaw.size)
        for (item in notesRaw) {
            val m = item as? Map<*, *> ?: continue
            notes.add(
                PreviewNote(
                    xNorm = (m.doubleOrNull("xNorm") ?: 0.0).toFloat(),
                    widthNorm = (m.doubleOrNull("widthNorm") ?: 0.01).toFloat(),
                    midi = (m.intOrNull("midi") ?: 60).coerceIn(0, 127),
                    isRightHand = m.boolOrNull("isRightHand") ?: true,
                    isLead = m.boolOrNull("isLead") ?: false,
                    velocityTier = (m.intOrNull("velocityTier") ?: 1).coerceIn(0, 3),
                )
            )
        }
        return SongPreview(
            songId = songId,
            startSec = (obj.doubleOrNull("startSec") ?: 0.0).toFloat(),
            endSec = (obj.doubleOrNull("endSec") ?: 0.0).toFloat(),
            totalSec = (obj.doubleOrNull("totalSec") ?: 0.0).toFloat(),
            beatsPerMeasure = (obj.doubleOrNull("beatsPerMeasure") ?: 4.0).toFloat(),
            startBeat = (obj.doubleOrNull("startBeat") ?: 0.0).toFloat(),
            endBeat = (obj.doubleOrNull("endBeat") ?: 0.0).toFloat(),
            pickupBeats = (obj.doubleOrNull("pickupBeats") ?: 0.0).toFloat(),
            minMidi = (obj.intOrNull("minMidi") ?: 48).coerceIn(0, 127),
            maxMidi = (obj.intOrNull("maxMidi") ?: 72).coerceIn(0, 127),
            notes = notes,
            chords = emptyList(),
        )
    }

    fun encodeVisualizerSettings(s: VisualizerSettings): String = stringify(
        linkedMapOf<String, Any?>(
            "mode" to s.mode.rawValue,
            "tempoScale" to s.tempoScale,
            "handMode" to s.handMode.rawValue,
            "showHands" to s.showHands,
            "showFingering" to s.showFingering,
            "noteBadgeMode" to s.noteBadgeMode.rawValue,
            "showDynamics" to s.showDynamics,
            "showPedal" to s.showPedal,
            "keyLabelMode" to s.keyLabelMode.rawValue,
            "metronomeEnabled" to s.metronomeEnabled,
            "solfegeSystem" to s.solfegeSystem.rawValue,
            "vocalSolfegeMode" to s.vocalSolfegeMode.rawValue,
            "vocalSolfegeVolume" to s.vocalSolfegeVolume,
            "showLyricsBar" to s.showLyricsBar,
            "cameraPreset" to s.cameraPreset.rawValue,
            "waterfallSpeed" to s.waterfallSpeed,
            "volume" to s.volume,
        )
    )

    fun decodeVisualizerSettings(json: String?): VisualizerSettings {
        if (json.isNullOrBlank()) return VisualizerSettings.DEFAULT
        val obj = parseObject(json) ?: return VisualizerSettings.DEFAULT
        val d = VisualizerSettings.DEFAULT
        return VisualizerSettings(
            mode = obj.stringOrNull("mode")?.let(VisualMode::fromRaw) ?: d.mode,
            tempoScale = (obj.doubleOrNull("tempoScale") ?: d.tempoScale).coerceIn(0.25, 2.0),
            handMode = obj.stringOrNull("handMode")?.let(HandPracticeMode::fromRaw) ?: d.handMode,
            showHands = obj.boolOrNull("showHands") ?: d.showHands,
            showFingering = obj.boolOrNull("showFingering") ?: d.showFingering,
            noteBadgeMode = obj.stringOrNull("noteBadgeMode")?.let(NoteBadgeMode::fromRaw) ?: d.noteBadgeMode,
            showDynamics = obj.boolOrNull("showDynamics") ?: d.showDynamics,
            showPedal = obj.boolOrNull("showPedal") ?: d.showPedal,
            keyLabelMode = obj.stringOrNull("keyLabelMode")?.let(KeyLabelMode::fromRaw) ?: d.keyLabelMode,
            metronomeEnabled = obj.boolOrNull("metronomeEnabled") ?: d.metronomeEnabled,
            solfegeSystem = obj.stringOrNull("solfegeSystem")?.let(SolfegeSystem::fromRaw) ?: d.solfegeSystem,
            vocalSolfegeMode = obj.stringOrNull("vocalSolfegeMode")?.let(VocalSolfegeMode::fromRaw) ?: d.vocalSolfegeMode,
            vocalSolfegeVolume = (obj.doubleOrNull("vocalSolfegeVolume") ?: d.vocalSolfegeVolume).coerceIn(0.0, 1.0),
            showLyricsBar = obj.boolOrNull("showLyricsBar") ?: d.showLyricsBar,
            cameraPreset = obj.stringOrNull("cameraPreset")?.let(CameraPreset::fromRaw) ?: d.cameraPreset,
            waterfallSpeed = (obj.doubleOrNull("waterfallSpeed") ?: d.waterfallSpeed).coerceIn(0.4, 3.0),
            volume = (obj.doubleOrNull("volume") ?: d.volume).coerceIn(0.0, 1.0),
        )
    }

    fun rewriteSlugField(jsonPayload: String, newSlug: String): String {
        val obj = parseObject(jsonPayload) ?: return jsonPayload
        val mutable = LinkedHashMap(obj)
        mutable["slug"] = newSlug
        return stringify(mutable)
    }

    private fun mapToCatalogEntry(obj: Map<*, *>): SongCatalogEntry? {
        val id = obj.stringOrNull("id") ?: return null
        val tsObj = obj["timeSignature"] as? Map<*, *>
        val timeSig = if (tsObj != null) {
            TimeSignature(
                numerator = tsObj.intOrNull("numerator") ?: 4,
                denominator = tsObj.intOrNull("denominator") ?: 4,
            )
        } else {
            TimeSignature.COMMON_TIME
        }
        val ksObj = obj["keySignature"] as? Map<*, *>
        val keySig = if (ksObj != null) {
            KeySignature(
                tonic = ksObj.stringOrNull("tonic") ?: "C",
                mode = ksObj.stringOrNull("mode") ?: "major",
                sharps = ksObj.intOrNull("sharps") ?: 0,
                labelZh = ksObj.stringOrNull("labelZh") ?: "C 大调",
                labelEn = ksObj.stringOrNull("labelEn") ?: "C Major",
            )
        } else {
            KeySignature.C_MAJOR
        }
        val namesObj = obj["names"] as? Map<*, *>
        val names = namesObj?.let { n ->
            SongNames(
                popular = n.stringListOrNull("popular"),
                officialZh = n.stringOrNull("officialZh"),
                officialEn = n.stringOrNull("officialEn"),
                original = n.stringOrNull("original"),
                originalLang = n.stringOrNull("originalLang"),
                originalLangEn = n.stringOrNull("originalLangEn"),
                catalogOpus = n.stringOrNull("catalogOpus"),
            )
        }

        return SongCatalogEntry(
            id = id,
            slug = obj.stringOrNull("slug"),
            titleZh = obj.stringOrNull("titleZh") ?: "",
            titleEn = obj.stringOrNull("titleEn") ?: "",
            composer = obj.stringOrNull("composer") ?: "",
            composerEn = obj.stringOrNull("composerEn"),
            artistZh = obj.stringOrNull("artistZh"),
            category = SongCategory.fromRaw(obj.stringOrNull("category")),
            difficulty = obj.intOrNull("difficulty") ?: 1,
            difficultyLabel = obj.stringOrNull("difficultyLabel") ?: "",
            bpm = obj.doubleOrNull("bpm") ?: 120.0,
            tempoMarking = obj.stringOrNull("tempoMarking") ?: "",
            timeSignature = timeSig,
            timeSignatureChanges = decodeTimeSigChanges(obj["timeSignatureChanges"]),
            keySignature = keySig,
            pickupBeats = obj.doubleOrNull("pickupBeats"),
            totalBeats = obj.doubleOrNull("totalBeats") ?: 0.0,
            noteCount = obj.intOrNull("noteCount") ?: 0,
            description = obj.stringOrNull("description") ?: "",
            descriptionEn = obj.stringOrNull("descriptionEn"),
            techniqueFocus = obj.stringListOrNull("techniqueFocus") ?: emptyList(),
            techniqueFocusEn = obj.stringListOrNull("techniqueFocusEn"),
            accentColor = obj.stringOrNull("accentColor") ?: "#d4af5a",
            scoreFile = obj.stringOrNull("scoreFile") ?: "scores/$id.json",
            popularityRank = obj.intOrNull("popularityRank") ?: 9999,
            popularityScore = obj.intOrNull("popularityScore"),
            names = names,
            year = obj.stringOrNull("year"),
            eraOrStyle = obj.stringOrNull("eraOrStyle"),
            eraOrStyleEn = obj.stringOrNull("eraOrStyleEn"),
            detailedIntro = obj.stringOrNull("detailedIntro"),
            detailedIntroEn = obj.stringOrNull("detailedIntroEn"),
            practiceTips = obj.stringListOrNull("practiceTips"),
            practiceTipsEn = obj.stringListOrNull("practiceTipsEn"),
        )
    }

    private fun catalogEntryToMap(e: SongCatalogEntry): Map<String, Any?> {
        val m = linkedMapOf<String, Any?>(
            "id" to e.id,
            "slug" to e.slug,
            "titleZh" to e.titleZh,
            "titleEn" to e.titleEn,
            "composer" to e.composer,
            "composerEn" to e.composerEn,
            "artistZh" to e.artistZh,
            "category" to e.category.rawValue,
            "difficulty" to e.difficulty,
            "difficultyLabel" to e.difficultyLabel,
            "bpm" to e.bpm,
            "tempoMarking" to e.tempoMarking,
            "timeSignature" to linkedMapOf("numerator" to e.timeSignature.numerator, "denominator" to e.timeSignature.denominator),
            "keySignature" to linkedMapOf(
                "tonic" to e.keySignature.tonic,
                "mode" to e.keySignature.mode,
                "sharps" to e.keySignature.sharps,
                "labelZh" to e.keySignature.labelZh,
                "labelEn" to e.keySignature.labelEn,
            ),
            "pickupBeats" to (e.pickupBeats ?: 0.0),
            "totalBeats" to e.totalBeats,
            "noteCount" to e.noteCount,
            "description" to e.description,
            "descriptionEn" to e.descriptionEn,
            "techniqueFocus" to e.techniqueFocus,
            "techniqueFocusEn" to e.techniqueFocusEn,
            "accentColor" to e.accentColor,
            "scoreFile" to e.scoreFile,
            "popularityRank" to e.popularityRank,
            "popularityScore" to e.popularityScore,
            "year" to e.year,
            "eraOrStyle" to e.eraOrStyle,
            "eraOrStyleEn" to e.eraOrStyleEn,
            "detailedIntro" to e.detailedIntro,
            "detailedIntroEn" to e.detailedIntroEn,
            "practiceTips" to e.practiceTips,
            "practiceTipsEn" to e.practiceTipsEn,
        )
        e.timeSignatureChanges?.takeIf { it.isNotEmpty() }?.let { list ->
            m["timeSignatureChanges"] = list.map { c ->
                linkedMapOf("beat" to c.beat, "numerator" to c.numerator, "denominator" to c.denominator)
            }
        }
        e.names?.let { n ->
            m["names"] = linkedMapOf<String, Any?>(
                "popular" to n.popular,
                "officialZh" to n.officialZh,
                "officialEn" to n.officialEn,
                "original" to n.original,
                "originalLang" to n.originalLang,
                "originalLangEn" to n.originalLangEn,
                "catalogOpus" to n.catalogOpus,
            )
        }
        return m
    }

    private fun decodeTimeSigChanges(raw: Any?): List<TimeSignatureChange>? {
        val list = raw as? List<*> ?: return null
        val out = ArrayList<TimeSignatureChange>(list.size)
        for (item in list) {
            val m = item as? Map<*, *> ?: continue
            val beat = m.doubleOrNull("beat") ?: continue
            val num = m.intOrNull("numerator") ?: continue
            val den = m.intOrNull("denominator") ?: continue
            out.add(TimeSignatureChange(beat, num, den))
        }
        return out.ifEmpty { null }
    }

    // MARK: - Map Accessors

    private fun Map<*, *>.stringOrNull(key: String): String? = this[key] as? String
    private fun Map<*, *>.boolOrNull(key: String): Boolean? = this[key] as? Boolean
    private fun Map<*, *>.doubleOrNull(key: String): Double? = when (val v = this[key]) {
        is Number -> v.toDouble()
        is String -> v.toDoubleOrNull()
        else -> null
    }
    private fun Map<*, *>.intOrNull(key: String): Int? = when (val v = this[key]) {
        is Int -> v
        is Long -> v.toInt()
        is Double -> v.toInt()
        is Float -> v.toInt()
        is Number -> v.toInt()
        is String -> v.toIntOrNull()
        else -> null
    }
    private fun Map<*, *>.stringListOrNull(key: String): List<String>? {
        val list = this[key] as? List<*> ?: return null
        return list.mapNotNull { it as? String }
    }
}

private class JsonReader(private val input: String) {
    private var idx = 0
    private val len = input.length

    fun readRoot(): Any? {
        skipWs()
        if (idx < len && input[idx] == '\uFEFF') {
            idx++
            skipWs()
        }
        if (idx >= len) return null
        return readValue()
    }

    private fun readValue(): Any? {
        skipWs()
        if (idx >= len) return null
        return when (val ch = input[idx]) {
            '{' -> readObject()
            '[' -> readArray()
            '"' -> readString()
            't' -> readLiteral("true", true)
            'f' -> readLiteral("false", false)
            'n' -> readLiteral("null", null)
            '-', in '0'..'9' -> readNumber()
            else -> null
        }
    }

    private fun readObject(): Map<String, Any?> {
        idx++ // '{'
        val map = LinkedHashMap<String, Any?>()
        skipWs()
        if (idx < len && input[idx] == '}') {
            idx++
            return map
        }
        while (idx < len) {
            skipWs()
            if (idx >= len || input[idx] != '"') break
            val key = readString()
            skipWs()
            if (idx >= len || input[idx] != ':') break
            idx++
            val value = readValue()
            map[key] = value
            skipWs()
            if (idx >= len) break
            when (input[idx]) {
                ',' -> idx++
                '}' -> {
                    idx++
                    return map
                }
                else -> break
            }
        }
        return map
    }

    private fun readArray(): List<Any?> {
        idx++ // '['
        val list = ArrayList<Any?>()
        skipWs()
        if (idx < len && input[idx] == ']') {
            idx++
            return list
        }
        while (idx < len) {
            val value = readValue()
            list.add(value)
            skipWs()
            if (idx >= len) break
            when (input[idx]) {
                ',' -> idx++
                ']' -> {
                    idx++
                    return list
                }
                else -> break
            }
        }
        return list
    }

    private fun readString(): String {
        idx++ // '"'
        val start = idx
        var escaped = false
        while (idx < len) {
            val c = input[idx]
            if (c == '\\') {
                escaped = true
                break
            }
            if (c == '"') {
                val simple = input.substring(start, idx)
                idx++
                return simple
            }
            idx++
        }
        val sb = StringBuilder()
        if (escaped) {
            sb.append(input, start, idx)
            while (idx < len) {
                val c = input[idx++]
                when (c) {
                    '"' -> return sb.toString()
                    '\\' -> {
                        if (idx >= len) return sb.toString()
                        when (val e = input[idx++]) {
                            '"', '\\', '/' -> sb.append(e)
                            'b' -> sb.append('\b')
                            'f' -> sb.append('\u000C')
                            'n' -> sb.append('\n')
                            'r' -> sb.append('\r')
                            't' -> sb.append('\t')
                            'u' -> {
                                if (idx + 4 <= len) {
                                    val code = input.substring(idx, idx + 4).toIntOrNull(16)
                                    if (code != null) {
                                        sb.append(code.toChar())
                                        idx += 4
                                    }
                                }
                            }
                            else -> sb.append(e)
                        }
                    }
                    else -> sb.append(c)
                }
            }
        }
        return sb.toString()
    }

    private fun readNumber(): Number? {
        val start = idx
        if (input[idx] == '-') idx++
        while (idx < len && input[idx] in '0'..'9') idx++
        var isFloat = false
        if (idx < len && input[idx] == '.') {
            isFloat = true
            idx++
            while (idx < len && input[idx] in '0'..'9') idx++
        }
        if (idx < len && (input[idx] == 'e' || input[idx] == 'E')) {
            isFloat = true
            idx++
            if (idx < len && (input[idx] == '+' || input[idx] == '-')) idx++
            while (idx < len && input[idx] in '0'..'9') idx++
        }
        val token = input.substring(start, idx)
        return if (isFloat) {
            token.toDoubleOrNull()
        } else {
            val l = token.toLongOrNull() ?: return token.toDoubleOrNull()
            if (l in Int.MIN_VALUE..Int.MAX_VALUE) l.toInt() else l
        }
    }

    private fun readLiteral(expected: String, value: Any?): Any? {
        if (input.startsWith(expected, idx)) {
            idx += expected.length
            return value
        }
        return null
    }

    private fun skipWs() {
        while (idx < len) {
            val c = input[idx]
            if (c == ' ' || c == '\t' || c == '\n' || c == '\r') idx++ else break
        }
    }
}
