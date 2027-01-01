package com.ypw.pianovis.data

import com.ypw.pianovis.engine.HandReach
import com.ypw.pianovis.engine.PlaybackEngine
import com.ypw.pianovis.model.DynamicEvent
import com.ypw.pianovis.model.DynamicMarking
import com.ypw.pianovis.model.Hand
import com.ypw.pianovis.model.KeySignature
import com.ypw.pianovis.model.KeySignatureEvent
import com.ypw.pianovis.model.NoteEvent
import com.ypw.pianovis.model.PedalEvent
import com.ypw.pianovis.model.PreviewNote
import com.ypw.pianovis.model.SongCatalogEntry
import com.ypw.pianovis.model.SongCategory
import com.ypw.pianovis.model.SongNames
import com.ypw.pianovis.model.SongPreview
import com.ypw.pianovis.model.SongScore
import com.ypw.pianovis.model.TempoEvent
import com.ypw.pianovis.model.TimeSignature
import com.ypw.pianovis.model.TimeSignatureChange
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.round
import kotlin.math.sqrt

sealed class MidiParseException(message: String) : Exception(message) {
    class InvalidHeader : MidiParseException("Invalid MIDI header (missing MThd).")
    class UnsupportedFormat(format: Int) : MidiParseException("Unsupported MIDI format: $format.")
    class SmpteNotSupported : MidiParseException("SMPTE timecode MIDI files are not supported.")
    class TruncatedData : MidiParseException("MIDI file data is truncated or corrupted.")
    class NoPlayableNotes : MidiParseException("No playable piano notes found in this MIDI file.")
}

data class ParsedMidiImport(
    val entry: SongCatalogEntry,
    val score: SongScore,
    val preview: SongPreview,
)

/**
 * Pure-Kotlin SMF Format 0/1/2 MIDI parser matching iOS `MidiFileParser.swift`:
 * VLQ, running status, tempo map, time/key signatures, sustain CC64, drum channel 9 skip,
 * A0–C8 folding, track->LH/RH split, Krumhansl-Schmuckler key estimation, zero crash on malformed bytes.
 */
object MidiFileParser {
    private data class RawTempo(val tick: Int, val usPerQuarter: Int)
    private data class RawTimeSig(val tick: Int, val numerator: Int, val denominator: Int)
    private data class RawKeySig(val tick: Int, val sharps: Int, val isMinor: Boolean)
    private data class RawNote(
        val trackIndex: Int,
        val channel: Int,
        val midi: Int,
        val startTick: Int,
        val endTick: Int,
        val velocity: Int,
    )
    private data class ActiveStart(val startTick: Int, val velocity: Int)
    private data class RawPedal(val startTick: Int, val endTick: Int)
    private data class KeyLabelInfo(val tonic: String, val zh: String, val en: String)
    private class TimedNote(val raw: RawNote, val beat: Double, var duration: Double, val velocity: Double)

    private val majorKeys = mapOf(
        -7 to KeyLabelInfo("Cb", "C♭ 大调 (7♭)", "C♭ Major (7♭)"),
        -6 to KeyLabelInfo("Gb", "G♭ 大调 (6♭)", "G♭ Major (6♭)"),
        -5 to KeyLabelInfo("Db", "D♭ 大调 (5♭)", "D♭ Major (5♭)"),
        -4 to KeyLabelInfo("Ab", "A♭ 大调 (4♭)", "A♭ Major (4♭)"),
        -3 to KeyLabelInfo("Eb", "E♭ 大调 (3♭)", "E♭ Major (3♭)"),
        -2 to KeyLabelInfo("Bb", "B♭ 大调 (2♭)", "B♭ Major (2♭)"),
        -1 to KeyLabelInfo("F", "F 大调 (1♭)", "F Major (1♭)"),
        0 to KeyLabelInfo("C", "C 大调", "C Major"),
        1 to KeyLabelInfo("G", "G 大调 (1♯)", "G Major (1♯)"),
        2 to KeyLabelInfo("D", "D 大调 (2♯)", "D Major (2♯)"),
        3 to KeyLabelInfo("A", "A 大调 (3♯)", "A Major (3♯)"),
        4 to KeyLabelInfo("E", "E 大调 (4♯)", "E Major (4♯)"),
        5 to KeyLabelInfo("B", "B 大调 (5♯)", "B Major (5♯)"),
        6 to KeyLabelInfo("F#", "F♯ 大调 (6♯)", "F♯ Major (6♯)"),
        7 to KeyLabelInfo("C#", "C♯ 大调 (7♯)", "C♯ Major (7♯)"),
    )

    private val minorKeys = mapOf(
        -7 to KeyLabelInfo("Ab", "a♭ 小调 (7♭)", "A♭ Minor (7♭)"),
        -6 to KeyLabelInfo("Eb", "e♭ 小调 (6♭)", "E♭ Minor (6♭)"),
        -5 to KeyLabelInfo("Bb", "b♭ 小调 (5♭)", "B♭ Minor (5♭)"),
        -4 to KeyLabelInfo("F", "f 小调 (4♭)", "F Minor (4♭)"),
        -3 to KeyLabelInfo("C", "c 小调 (3♭)", "C Minor (3♭)"),
        -2 to KeyLabelInfo("G", "g 小调 (2♭)", "G Minor (2♭)"),
        -1 to KeyLabelInfo("D", "d 小调 (1♭)", "D Minor (1♭)"),
        0 to KeyLabelInfo("A", "a 小调", "A Minor"),
        1 to KeyLabelInfo("E", "e 小调 (1♯)", "E Minor (1♯)"),
        2 to KeyLabelInfo("B", "b 小调 (2♯)", "B Minor (2♯)"),
        3 to KeyLabelInfo("F#", "f♯ 小调 (3♯)", "F♯ Minor (3♯)"),
        4 to KeyLabelInfo("C#", "c♯ 小调 (4♯)", "C♯ Minor (4♯)"),
        5 to KeyLabelInfo("G#", "g♯ 小调 (5♯)", "G♯ Minor (5♯)"),
        6 to KeyLabelInfo("D#", "d♯ 小调 (6♯)", "D♯ Minor (6♯)"),
        7 to KeyLabelInfo("A#", "a♯ 小调 (7♯)", "A♯ Minor (7♯)"),
    )

    private val ksMajorProfile = doubleArrayOf(6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88)
    private val ksMinorProfile = doubleArrayOf(6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17)
    private val pitchClassToSharpsMajor = intArrayOf(0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5)
    private val pitchClassToSharpsMinor = intArrayOf(-3, 4, -1, -6, 1, -4, 3, -2, 5, 0, -5, 2)
    private val accentPalette = arrayOf("#f5c85b", "#60a5fa", "#a78bfa", "#34d399", "#fb7185", "#f59e0b")

    private fun pianoPitch(pitch: Int): Int {
        var midi = pitch
        while (midi < 21) midi += 12
        while (midi > 108) midi -= 12
        return midi
    }

    fun parse(data: ByteArray, fileName: String): ParsedMidiImport {
        if (data.size < 14) throw MidiParseException.InvalidHeader()
        if (data[0].toInt() != 0x4D || data[1].toInt() != 0x54 || data[2].toInt() != 0x68 || data[3].toInt() != 0x64) {
            throw MidiParseException.InvalidHeader()
        }

        val headerLen = readUInt32BE(data, 4).toInt()
        if (headerLen < 6 || 8 + headerLen > data.size) throw MidiParseException.TruncatedData()
        val format = readUInt16BE(data, 8)
        val trackCount = readUInt16BE(data, 10)
        val division = readUInt16BE(data, 12)

        if (format !in 0..2) throw MidiParseException.UnsupportedFormat(format)
        if ((division and 0x8000) != 0) throw MidiParseException.SmpteNotSupported()
        val ppq = max(1, division and 0x7FFF)

        val tempoEvents = mutableListOf<RawTempo>()
        val timeSigEvents = mutableListOf<RawTimeSig>()
        val keySigEvents = mutableListOf<RawKeySig>()
        val rawNotes = mutableListOf<RawNote>()
        val pedalSegments = mutableListOf<RawPedal>()

        var offset = 8 + headerLen
        for (trackIndex in 0 until trackCount) {
            if (offset + 8 > data.size) break
            val isMTrk = data[offset].toInt() == 0x4D && data[offset + 1].toInt() == 0x54 &&
                data[offset + 2].toInt() == 0x72 && data[offset + 3].toInt() == 0x6B
            val rawChunkLen = readUInt32BE(data, offset + 4)
            val chunkLen = min(data.size - (offset + 8), rawChunkLen.coerceAtLeast(0L).toInt())
            val fullChunkPresent = rawChunkLen <= (data.size - (offset + 8)).toLong()
            offset += 8
            val chunkEnd = offset + chunkLen
            if (!isMTrk) {
                offset = chunkEnd
                continue
            }

            var pos = offset
            var absTick = 0
            var runningStatus = 0
            val activeNotes = HashMap<Int, MutableList<ActiveStart>>()
            val pedalStartByChannel = HashMap<Int, Int>()

            while (pos < chunkEnd) {
                val delta = readVLQ(data, pos, chunkEnd) ?: break
                absTick += delta.first
                pos = delta.second
                if (pos >= chunkEnd) break

                var status = data[pos].toInt() and 0xFF
                if (status < 0x80) {
                    if (runningStatus == 0) break
                    status = runningStatus
                } else {
                    pos++
                    if (status < 0xF0) runningStatus = status
                }

                if (status == 0xFF) {
                    if (pos >= chunkEnd) break
                    val metaType = data[pos].toInt() and 0xFF
                    pos++
                    val lenInfo = readVLQ(data, pos, chunkEnd) ?: break
                    val dataStart = lenInfo.second
                    val dataEnd = min(chunkEnd, dataStart + lenInfo.first)
                    when {
                        metaType == 0x51 && dataEnd - dataStart >= 3 -> {
                            val us = ((data[dataStart].toInt() and 0xFF) shl 16) or
                                ((data[dataStart + 1].toInt() and 0xFF) shl 8) or
                                (data[dataStart + 2].toInt() and 0xFF)
                            if (us > 0) tempoEvents.add(RawTempo(absTick, us))
                        }
                        metaType == 0x58 && dataEnd - dataStart >= 2 -> {
                            val num = max(1, data[dataStart].toInt() and 0xFF)
                            val denPow = min(5, data[dataStart + 1].toInt() and 0xFF)
                            timeSigEvents.add(RawTimeSig(absTick, num, 1 shl denPow))
                        }
                        metaType == 0x59 && dataEnd - dataStart >= 2 -> {
                            val rawSf = data[dataStart].toInt() and 0xFF
                            val sf = if (rawSf > 127) rawSf - 256 else rawSf
                            val isMinor = (data[dataStart + 1].toInt() and 0xFF) == 1
                            keySigEvents.add(RawKeySig(absTick, sf.coerceIn(-7, 7), isMinor))
                        }
                        metaType == 0x2F -> break
                    }
                    pos = dataEnd
                    continue
                }

                if (status == 0xF0 || status == 0xF7) {
                    val lenInfo = readVLQ(data, pos, chunkEnd) ?: break
                    pos = min(chunkEnd, lenInfo.second + lenInfo.first)
                    continue
                }

                val command = status and 0xF0
                val channel = status and 0x0F

                when (command) {
                    0x80, 0x90 -> {
                        if (pos + 1 >= chunkEnd) break
                        val midi = data[pos].toInt() and 0xFF
                        val vel = data[pos + 1].toInt() and 0xFF
                        pos += 2
                        if (channel == 9) continue // skip percussion
                        val key = (channel shl 8) or midi
                        if (command == 0x90 && vel > 0) {
                            activeNotes.getOrPut(key) { mutableListOf() }.add(ActiveStart(absTick, vel))
                        } else {
                            val stack = activeNotes[key]
                            if (!stack.isNullOrEmpty()) {
                                val started = stack.removeAt(0)
                                if (absTick > started.startTick) {
                                    rawNotes.add(
                                        RawNote(trackIndex, channel, pianoPitch(midi), started.startTick, absTick, started.velocity)
                                    )
                                }
                            }
                        }
                    }
                    0xB0 -> {
                        if (pos + 1 >= chunkEnd) break
                        val controller = data[pos].toInt() and 0xFF
                        val value = data[pos + 1].toInt() and 0xFF
                        pos += 2
                        if (controller == 64) {
                            if (value >= 64) {
                                pedalStartByChannel.putIfAbsent(channel, absTick)
                            } else {
                                val start = pedalStartByChannel.remove(channel)
                                if (start != null && absTick > start) pedalSegments.add(RawPedal(start, absTick))
                            }
                        }
                    }
                    0xC0, 0xD0 -> pos = min(chunkEnd, pos + 1)
                    0xA0, 0xE0 -> pos = min(chunkEnd, pos + 2)
                    else -> pos = min(chunkEnd, pos + 1)
                }
            }

            for (start in pedalStartByChannel.values) {
                if (absTick > start) pedalSegments.add(RawPedal(start, absTick))
            }
            if (fullChunkPresent) {
                for ((key, stack) in activeNotes) {
                    val midi = key and 0xFF
                    val ch = (key ushr 8) and 0x0F
                    for (started in stack) {
                        rawNotes.add(
                            RawNote(
                                trackIndex, ch, pianoPitch(midi),
                                started.startTick, max(absTick, started.startTick + (ppq + 1) / 2), started.velocity,
                            )
                        )
                    }
                }
            }
            offset = chunkEnd
        }

        if (rawNotes.isEmpty()) throw MidiParseException.NoPlayableNotes()

        tempoEvents.sortBy { it.tick }
        timeSigEvents.sortBy { it.tick }
        keySigEvents.sortBy { it.tick }

        val initialUs = tempoEvents.firstOrNull()?.usPerQuarter ?: 500_000
        val bpm = round(60_000_000.0 / initialUs.toDouble()).coerceIn(30.0, 260.0)
        val firstTs = timeSigEvents.firstOrNull()
        val timeSignature = TimeSignature(firstTs?.numerator ?: 4, firstTs?.denominator ?: 4)
        val beatsPerMeasure = timeSignature.numerator.toDouble() * (4.0 / timeSignature.denominator.toDouble())

        val minStartTick = rawNotes.minOf { it.startTick }
        val trimMeasures = floor(max(0.0, minStartTick.toDouble() / ppq.toDouble()) / beatsPerMeasure)
        val trimTicks = round(trimMeasures * beatsPerMeasure * ppq.toDouble()).toInt()

        val tracks = rawNotes.groupBy { it.trackIndex }
        val trackHands = HashMap<Int, Hand>()
        if (format == 1 && tracks.size == 2) {
            val ids = tracks.keys.sorted()
            val m0 = tracks[ids[0]]!!.map { it.midi }.average()
            val m1 = tracks[ids[1]]!!.map { it.midi }.average()
            if (abs(m0 - m1) >= 2.0) {
                trackHands[ids[0]] = if (m0 > m1) Hand.RIGHT else Hand.LEFT
                trackHands[ids[1]] = if (m1 > m0) Hand.RIGHT else Hand.LEFT
            }
        }

        fun roundBeat(b: Double): Double = round(b * 10_000.0) / 10_000.0
        val timed = rawNotes.map { item ->
            TimedNote(
                raw = item,
                beat = roundBeat(max(0.0, item.startTick.toDouble() / ppq.toDouble() - trimMeasures * beatsPerMeasure)),
                duration = roundBeat(max(0.03125, (item.endTick - item.startTick).toDouble() / ppq.toDouble())),
                velocity = (item.velocity.toDouble() / 127.0).coerceIn(0.15, 1.0),
            )
        }.sortedWith(compareBy<TimedNote> { it.beat }.thenByDescending { it.velocity })

        val kept = mutableListOf<TimedNote>()
        val lastIndex = HashMap<Int, Int>()
        for (item in timed) {
            val midi = item.raw.midi
            val prevIdx = lastIndex[midi]
            if (prevIdx != null) {
                val prev = kept[prevIdx]
                val delta = item.beat - prev.beat
                if (delta < 0.015) {
                    if (item.velocity > prev.velocity) kept[prevIdx] = item
                    continue
                }
                if (prev.beat + prev.duration > item.beat) {
                    val trimmed = delta - 0.005
                    prev.duration = if (trimmed >= 0.03125) roundBeat(trimmed) else max(0.03125, roundBeat(delta))
                }
            }
            lastIndex[midi] = kept.size
            kept.add(item)
        }
        kept.sortWith(compareBy<TimedNote> { it.beat }.thenBy { it.raw.midi })

        val notes = kept.mapIndexed { index, item ->
            val midi = item.raw.midi
            val hand = trackHands[item.raw.trackIndex] ?: if (midi >= 60) Hand.RIGHT else Hand.LEFT
            NoteEvent(
                id = "m${index + 1}",
                midi = midi,
                startBeat = item.beat,
                durationBeats = item.duration,
                velocity = item.velocity,
                hand = hand,
                finger = defaultFinger(midi, hand),
            )
        }

        val assignedNotes = HandReach.assignRolledVoices(notes)
        val pedalEvents = PlaybackEngine.separatePedalChanges(
            pedalSegments.map { seg ->
                PedalEvent(
                    startBeat = max(0, seg.startTick - trimTicks).toDouble() / ppq.toDouble(),
                    endBeat = max(0, seg.endTick - trimTicks).toDouble() / ppq.toDouble(),
                )
            }
        )
        val dynamics = buildDynamics(assignedNotes)
        val tsChanges = buildTimeSignatureChanges(timeSigEvents, trimTicks, ppq)
        val tempoMap = tempoEvents.map { ev ->
            TempoEvent(
                beat = roundBeat(max(0, ev.tick - trimTicks).toDouble() / ppq.toDouble()),
                bpm = round(60_000_000.0 / ev.usPerQuarter.toDouble()).coerceIn(30.0, 260.0),
            )
        }.ifEmpty { null }
        val keySigMap = keySigEvents.map { ks ->
            KeySignatureEvent(
                beat = roundBeat(max(0, ks.tick - trimTicks).toDouble() / ppq.toDouble()),
                keySignature = makeKeySignature(ks.sharps, ks.isMinor),
            )
        }.ifEmpty { null }

        val maxEndBeat = assignedNotes.maxOfOrNull { it.endBeat } ?: beatsPerMeasure
        val totalBeats = max(beatsPerMeasure, ceil(maxEndBeat / beatsPerMeasure) * beatsPerMeasure)
        val keySig = keySigEvents.firstOrNull()?.let { makeKeySignature(it.sharps, it.isMinor) }
            ?: inferKeySignature(rawNotes).let { makeKeySignature(it.first, it.second) }

        val cleanTitle = cleanTitleFromFileName(fileName)
        val hashHex = stableShortHash(data, fileName)
        val id = "${ImportedSongStore.ID_PREFIX}$hashHex"
        val accent = accentPalette[abs(hashHex.hashCode()) % accentPalette.size]
        val difficulty = PianoDifficultyEstimator.estimate(assignedNotes, totalBeats, bpm, keySig)

        val entry = SongCatalogEntry(
            id = id,
            slug = id,
            titleZh = cleanTitle,
            titleEn = cleanTitle,
            composer = "本地导入",
            composerEn = "Local MIDI",
            artistZh = "本地导入",
            category = SongCategory.MODERN,
            difficulty = difficulty,
            difficultyLabel = "$difficulty 级",
            bpm = bpm,
            tempoMarking = tempoLabelForBpm(bpm),
            timeSignature = timeSignature,
            timeSignatureChanges = tsChanges.ifEmpty { null },
            keySignature = keySig,
            pickupBeats = 0.0,
            totalBeats = totalBeats,
            noteCount = assignedNotes.size,
            description = "从本地 MIDI 文件导入：$fileName",
            descriptionEn = "Imported from local MIDI file: $fileName",
            techniqueFocus = listOf("本地 MIDI"),
            techniqueFocusEn = listOf("Local MIDI"),
            accentColor = accent,
            scoreFile = "imported/$id.json",
            popularityRank = 0,
            popularityScore = 0,
            names = SongNames(popular = listOf(cleanTitle), officialZh = cleanTitle, officialEn = cleanTitle, original = fileName),
            eraOrStyle = "本地导入 MIDI",
            eraOrStyleEn = "Imported MIDI",
            detailedIntro = "从本地文件《$fileName》解析导入，仅保存在当前设备。",
            detailedIntroEn = "Parsed from local file \"$fileName\" and stored strictly on this device.",
        )
        val score = SongScore(
            notes = assignedNotes,
            pedalEvents = pedalEvents,
            dynamics = dynamics,
            totalBeats = totalBeats,
            pickupBeats = 0.0,
            timeSignatureChanges = tsChanges.ifEmpty { null },
            tempoEvents = tempoMap,
            keySignatureEvents = keySigMap,
        )
        val preview = buildPreview(id, assignedNotes, bpm, totalBeats, beatsPerMeasure)
        return ParsedMidiImport(entry, score, preview)
    }

    private fun readUInt16BE(bytes: ByteArray, offset: Int): Int =
        ((bytes[offset].toInt() and 0xFF) shl 8) or (bytes[offset + 1].toInt() and 0xFF)

    private fun readUInt32BE(bytes: ByteArray, offset: Int): Long =
        ((bytes[offset].toLong() and 0xFFL) shl 24) or
            ((bytes[offset + 1].toLong() and 0xFFL) shl 16) or
            ((bytes[offset + 2].toLong() and 0xFFL) shl 8) or
            (bytes[offset + 3].toLong() and 0xFFL)

    private fun readVLQ(bytes: ByteArray, start: Int, end: Int): Pair<Int, Int>? {
        var value = 0
        var pos = start
        var count = 0
        while (pos < end && count < 4) {
            val b = bytes[pos].toInt() and 0xFF
            pos++
            count++
            value = (value shl 7) or (b and 0x7F)
            if ((b and 0x80) == 0) return value to pos
        }
        return null
    }

    private fun defaultFinger(midi: Int, hand: Hand): Int {
        val mod = ((midi % 12) + 12) % 12
        return if (hand == Hand.RIGHT) {
            when (mod) { 0, 5 -> 1; 2, 7 -> 2; 4, 9 -> 3; 11 -> 4; else -> 3 }
        } else {
            when (mod) { 0, 5 -> 5; 2, 7 -> 4; 4, 9 -> 3; 11 -> 2; else -> 3 }
        }
    }

    private fun buildDynamics(notes: List<NoteEvent>): List<DynamicEvent> {
        if (notes.isEmpty()) return emptyList()
        val result = mutableListOf<DynamicEvent>()
        var lastMarking: DynamicMarking? = null
        var bucketBeat = -1.0
        var sumVel = 0.0
        var count = 0
        fun flush() {
            if (count <= 0) return
            val avg = sumVel / count.toDouble()
            val marking = when {
                avg < 0.28 -> DynamicMarking.PP
                avg < 0.42 -> DynamicMarking.P
                avg < 0.56 -> DynamicMarking.MP
                avg < 0.72 -> DynamicMarking.MF
                avg < 0.86 -> DynamicMarking.F
                else -> DynamicMarking.FF
            }
            if (marking != lastMarking) {
                result.add(DynamicEvent(max(0.0, bucketBeat), marking))
                lastMarking = marking
            }
        }
        for (n in notes) {
            val b = floor(n.startBeat / 4.0) * 4.0
            if (b != bucketBeat) {
                flush()
                bucketBeat = b
                sumVel = n.velocity
                count = 1
            } else {
                sumVel += n.velocity
                count++
            }
        }
        flush()
        return result
    }

    private fun buildTimeSignatureChanges(events: List<RawTimeSig>, trimTicks: Int, ppq: Int): List<TimeSignatureChange> {
        if (events.size <= 1) return emptyList()
        val out = mutableListOf<TimeSignatureChange>()
        var prev = events[0]
        for (ev in events.drop(1)) {
            if (ev.numerator == prev.numerator && ev.denominator == prev.denominator) continue
            val beat = round(max(0, ev.tick - trimTicks).toDouble() / ppq.toDouble() * 1000.0) / 1000.0
            out.add(TimeSignatureChange(beat, ev.numerator, ev.denominator))
            prev = ev
        }
        return out
    }

    private fun makeKeySignature(sharps: Int, isMinor: Boolean): KeySignature {
        val clamped = sharps.coerceIn(-7, 7)
        val info = (if (isMinor) minorKeys else majorKeys)[clamped] ?: KeyLabelInfo("C", "C 大调", "C Major")
        return KeySignature(info.tonic, if (isMinor) "minor" else "major", clamped, info.zh, info.en)
    }

    private fun inferKeySignature(notes: List<RawNote>): Pair<Int, Boolean> {
        val hist = DoubleArray(12)
        for (n in notes) hist[((n.midi % 12) + 12) % 12] += max(1, n.endTick - n.startTick).toDouble()
        val mean = hist.average()
        fun corr(profile: DoubleArray, shift: Int): Double {
            val pMean = profile.average()
            var prod = 0.0
            var eH = 0.0
            var eP = 0.0
            for (i in 0 until 12) {
                val h = hist[(i + shift) % 12] - mean
                val p = profile[i] - pMean
                prod += h * p
                eH += h * h
                eP += p * p
            }
            val denom = sqrt(eH * eP)
            return if (denom > 1e-6) prod / denom else 0.0
        }
        var best = Double.NEGATIVE_INFINITY
        var bestSharps = 0
        var bestMinor = false
        for (tonic in 0 until 12) {
            val maj = corr(ksMajorProfile, tonic)
            if (maj > best) { best = maj; bestSharps = pitchClassToSharpsMajor[tonic]; bestMinor = false }
            val mn = corr(ksMinorProfile, tonic)
            if (mn > best) { best = mn; bestSharps = pitchClassToSharpsMinor[tonic]; bestMinor = true }
        }
        return bestSharps to bestMinor
    }

    private fun cleanTitleFromFileName(fileName: String): String =
        fileName.replace(Regex("\\.(mid|midi)$", RegexOption.IGNORE_CASE), "")
            .replace('_', ' ')
            .trim()
            .ifEmpty { "Imported MIDI" }

    private fun stableShortHash(data: ByteArray, fileName: String): String {
        var hash = -3750763034362895579L // FNV-1a 64-bit offset basis
        val prime = 1099511628211L
        for (b in fileName.toByteArray(Charsets.UTF_8)) {
            hash = (hash xor (b.toLong() and 0xFFL)) * prime
        }
        val sampleCount = min(data.size, 4096)
        for (i in 0 until sampleCount) {
            hash = (hash xor (data[i].toLong() and 0xFFL)) * prime
        }
        hash = (hash xor data.size.toLong()) * prime
        return "%010x".format(hash and 0xFFFFFFFFFFL)
    }

    private fun tempoLabelForBpm(bpm: Double): String = when {
        bpm < 60.0 -> "Largo"
        bpm < 76.0 -> "Adagio"
        bpm < 108.0 -> "Andante"
        bpm < 120.0 -> "Moderato"
        bpm < 156.0 -> "Allegro"
        else -> "Presto"
    }

    private fun buildPreview(
        songId: String,
        notes: List<NoteEvent>,
        bpm: Double,
        totalBeats: Double,
        beatsPerMeasure: Double,
    ): SongPreview {
        val secPerBeat = 60.0 / max(1.0, bpm)
        val windowBeats = min(totalBeats, max(beatsPerMeasure * 4.0, 45.0 / secPerBeat))
        val spanBeats = max(1.0, windowBeats)
        val subset = notes.filter { it.startBeat < windowBeats }.take(360)
        var minMidi = 108
        var maxMidi = 21
        for (n in subset) {
            if (n.midi < minMidi) minMidi = n.midi
            if (n.midi > maxMidi) maxMidi = n.midi
        }
        if (minMidi > maxMidi) { minMidi = 48; maxMidi = 72 }
        val previewNotes = subset.map { n ->
            val x = (n.startBeat / spanBeats).coerceIn(0.0, 1.0).toFloat()
            val w = (n.durationBeats / spanBeats).coerceIn(0.008, 1.0 - x).toFloat()
            val tier = (n.velocity * 3.99).toInt().coerceIn(0, 3)
            PreviewNote(x, w, n.midi.coerceIn(0, 127), n.hand == Hand.RIGHT, n.hand == Hand.RIGHT, tier)
        }
        return SongPreview(
            songId = songId,
            startSec = 0f,
            endSec = (windowBeats * secPerBeat).toFloat(),
            totalSec = (totalBeats * secPerBeat).toFloat(),
            beatsPerMeasure = beatsPerMeasure.toFloat(),
            startBeat = 0f,
            endBeat = windowBeats.toFloat(),
            pickupBeats = 0f,
            minMidi = minMidi,
            maxMidi = maxMidi,
            notes = previewNotes,
            chords = emptyList(),
        )
    }
}
