package com.ypw.pianovis

import com.ypw.pianovis.app.AppLanguage
import com.ypw.pianovis.data.CatalogOrdering
import com.ypw.pianovis.data.ChordGroupHand
import com.ypw.pianovis.data.ChordSymbolDetector
import com.ypw.pianovis.data.MidiFileParser
import com.ypw.pianovis.data.MidiParseException
import com.ypw.pianovis.model.DynamicMarking
import com.ypw.pianovis.model.Hand
import com.ypw.pianovis.model.HomeGroupBy
import com.ypw.pianovis.model.HomeKeyFilter
import com.ypw.pianovis.model.HomeSortBy
import com.ypw.pianovis.model.KeySignature
import com.ypw.pianovis.model.MusicTheory
import com.ypw.pianovis.model.NoteBadgeMode
import com.ypw.pianovis.model.NoteEvent
import com.ypw.pianovis.model.PedalEvent
import com.ypw.pianovis.model.PlayOrderMode
import com.ypw.pianovis.model.PlaylistQueueEngine
import com.ypw.pianovis.model.PlaylistSourceInfo
import com.ypw.pianovis.model.PlaylistStepAction
import com.ypw.pianovis.model.SolfegeSystem
import com.ypw.pianovis.model.SongCatalogEntry
import com.ypw.pianovis.model.SongCategory
import com.ypw.pianovis.model.TimeSignature
import com.ypw.pianovis.model.TimeSignatureChange
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test
import java.io.ByteArrayOutputStream
import kotlin.math.abs

class MusicTheoryAndCatalogTests {

    // region Helpers

    private fun makeEntry(
        id: String,
        titleZh: String = id,
        titleEn: String = id,
        composer: String = "贝多芬",
        composerEn: String? = "Beethoven",
        category: SongCategory = SongCategory.CLASSICAL,
        difficulty: Int = 5,
        bpm: Double = 120.0,
        sharps: Int = 0,
        popularityScore: Int = 60,
        totalBeats: Double = 64.0,
    ): SongCatalogEntry = SongCatalogEntry(
        id = id,
        titleZh = titleZh,
        titleEn = titleEn,
        composer = composer,
        composerEn = composerEn,
        category = category,
        difficulty = difficulty,
        difficultyLabel = "$difficulty 级",
        bpm = bpm,
        tempoMarking = "Allegro",
        timeSignature = TimeSignature(4, 4),
        keySignature = KeySignature(
            tonic = when (sharps) {
                0 -> "C"
                1 -> "G"
                -1 -> "F"
                else -> "D"
            },
            mode = "major",
            sharps = sharps,
            labelZh = when (sharps) {
                0 -> "C 大调"
                1 -> "G 大调"
                -1 -> "F 大调"
                else -> "D 大调"
            },
            labelEn = when (sharps) {
                0 -> "C Major"
                1 -> "G Major"
                -1 -> "F Major"
                else -> "D Major"
            },
        ),
        totalBeats = totalBeats,
        noteCount = 120,
        description = "",
        techniqueFocus = emptyList(),
        accentColor = "#f5c85b",
        scoreFile = "$id.json",
        popularityRank = 1,
        popularityScore = popularityScore,
    )

    private fun writeVlq(out: ByteArrayOutputStream, value: Int) {
        var v = value
        val bytes = mutableListOf<Int>()
        bytes.add(v and 0x7F)
        v = v ushr 7
        while (v > 0) {
            bytes.add((v and 0x7F) or 0x80)
            v = v ushr 7
        }
        for (i in bytes.lastIndex downTo 0) out.write(bytes[i])
    }

    private fun writeU16(out: ByteArrayOutputStream, value: Int) {
        out.write((value ushr 8) and 0xFF)
        out.write(value and 0xFF)
    }

    private fun writeU32(out: ByteArrayOutputStream, value: Int) {
        out.write((value ushr 24) and 0xFF)
        out.write((value ushr 16) and 0xFF)
        out.write((value ushr 8) and 0xFF)
        out.write(value and 0xFF)
    }

    private fun buildMidi(format: Int, ppq: Int, tracks: List<ByteArray>): ByteArray {
        val out = ByteArrayOutputStream()
        out.write("MThd".toByteArray(Charsets.US_ASCII))
        writeU32(out, 6)
        writeU16(out, format)
        writeU16(out, tracks.size)
        writeU16(out, ppq)
        for (t in tracks) {
            out.write("MTrk".toByteArray(Charsets.US_ASCII))
            writeU32(out, t.size)
            out.write(t)
        }
        return out.toByteArray()
    }

    private fun buildNoteTrack(
        notes: List<Triple<Int, Int, Int>>, // (channel, midi, durationTicks)
        includeMetaAndPedal: Boolean = false,
        includePercussion: Boolean = false,
    ): ByteArray {
        val out = ByteArrayOutputStream()
        if (includeMetaAndPedal) {
            // Tempo: 100 BPM = 600,000 us/quarter
            writeVlq(out, 0); out.write(0xFF); out.write(0x51); out.write(3)
            out.write(0x09); out.write(0x27); out.write(0xC0)
            // Time sig: 3/4
            writeVlq(out, 0); out.write(0xFF); out.write(0x58); out.write(4)
            out.write(3); out.write(2); out.write(24); out.write(8)
            // Key sig: G major (1 sharp)
            writeVlq(out, 0); out.write(0xFF); out.write(0x59); out.write(2)
            out.write(1); out.write(0)
            // Sustain pedal down
            writeVlq(out, 0); out.write(0xB0); out.write(64); out.write(127)
        }
        if (includePercussion) {
            writeVlq(out, 0); out.write(0x99); out.write(36); out.write(100)
            writeVlq(out, 120); out.write(0x89); out.write(36); out.write(0)
        }
        for ((ch, midi, dur) in notes) {
            writeVlq(out, 0); out.write(0x90 or (ch and 0x0F)); out.write(midi); out.write(90)
            writeVlq(out, dur); out.write(0x80 or (ch and 0x0F)); out.write(midi); out.write(0)
        }
        if (includeMetaAndPedal) {
            // Sustain pedal up
            writeVlq(out, 0); out.write(0xB0); out.write(64); out.write(0)
        }
        // End of track
        writeVlq(out, 0); out.write(0xFF); out.write(0x2F); out.write(0)
        return out.toByteArray()
    }

    // endregion

    // region MusicTheory

    @Test
    fun musicTheory_88KeyGeometryAndFrequenciesAreConsistent() {
        var whites = 0
        var blacks = 0
        var prevWhiteX = Float.NEGATIVE_INFINITY
        for (midi in MusicTheory.MIN_MIDI..MusicTheory.MAX_MIDI) {
            val spec = MusicTheory.keyGeometrySpec(midi)
            assertEquals(midi, spec.midi)
            if (MusicTheory.isBlackKey(midi)) {
                blacks++
                assertTrue(spec.isBlack)
            } else {
                whites++
                assertFalse(spec.isBlack)
                assertTrue("White key X must strictly increase at midi=$midi", spec.x > prevWhiteX)
                prevWhiteX = spec.x
            }
        }
        assertEquals(52, whites)
        assertEquals(36, blacks)
        assertEquals(440.0, MusicTheory.midiToFreq(69), 1e-6)
        assertEquals(261.625565, MusicTheory.midiToFreq(60), 1e-4)
        assertEquals(880.0, MusicTheory.midiToFreq(81), 1e-6)
        assertEquals("C4", MusicTheory.noteName(60))
        assertEquals("Db4", MusicTheory.noteName(61, preferFlats = true))
        assertEquals("C#4", MusicTheory.noteName(61, preferFlats = false))
    }

    @Test
    fun musicTheory_solfegeJianpuBadgesAndStaffSteps() {
        val gMajor = KeySignature("G", "major", 1, "G 大调", "G Major")
        val fMajor = KeySignature("F", "major", -1, "F 大调", "F Major")

        // Solfège omits octave digits
        assertEquals("Do", MusicTheory.midiToSolfege(60, KeySignature.C_MAJOR, SolfegeSystem.FIXED))
        assertEquals("Do", MusicTheory.midiToSolfege(67, gMajor, SolfegeSystem.MOVABLE))
        assertEquals("Sol", MusicTheory.midiToSolfege(67, gMajor, SolfegeSystem.FIXED))
        assertEquals("Re♭", MusicTheory.midiToSolfege(61, fMajor, SolfegeSystem.FIXED))
        assertFalse(MusicTheory.midiToSolfege(72, KeySignature.C_MAJOR, SolfegeSystem.FIXED).any { it.isDigit() })

        // Jianpu octave markers
        assertEquals("1", MusicTheory.midiToJianpu(60, KeySignature.C_MAJOR, SolfegeSystem.FIXED))
        assertEquals("1⁺", MusicTheory.midiToJianpu(72, KeySignature.C_MAJOR, SolfegeSystem.FIXED))
        assertEquals("1₋", MusicTheory.midiToJianpu(48, KeySignature.C_MAJOR, SolfegeSystem.FIXED))

        // Key signature accidental suppression
        val fSharpInGMajor = MusicTheory.midiToStaffStep(66, gMajor)
        assertNull(fSharpInGMajor.accidentalSymbol)
        val fNaturalInGMajor = MusicTheory.midiToStaffStep(65, gMajor)
        assertEquals("♮", fNaturalInGMajor.accidentalSymbol)
        val bFlatInFMajor = MusicTheory.midiToStaffStep(70, fMajor)
        assertNull(bFlatInFMajor.accidentalSymbol)

        // Note badges
        val sampleNote = NoteEvent("n1", midi = 61, startBeat = 0.0, durationBeats = 1.0, velocity = 0.7, hand = Hand.RIGHT, finger = 3)
        assertEquals("3", MusicTheory.formatNoteBadge(sampleNote, NoteBadgeMode.FINGER, KeySignature.C_MAJOR, SolfegeSystem.FIXED))
        assertEquals("C♯4", MusicTheory.formatNoteBadge(sampleNote, NoteBadgeMode.NOTE, KeySignature.C_MAJOR, SolfegeSystem.FIXED))
        assertEquals("D♭4", MusicTheory.formatNoteBadge(sampleNote, NoteBadgeMode.NOTE, fMajor, SolfegeSystem.FIXED))
        assertEquals("", MusicTheory.formatNoteBadge(sampleNote, NoteBadgeMode.NONE, KeySignature.C_MAJOR, SolfegeSystem.FIXED))

        // Velocity to dynamic
        assertEquals(DynamicMarking.PP, MusicTheory.velocityToDynamic(0.1))
        assertEquals(DynamicMarking.MF, MusicTheory.velocityToDynamic(80.0))
        assertEquals(DynamicMarking.FF, MusicTheory.velocityToDynamic(120.0))

        // Localization labels
        assertTrue(MusicTheory.keySignatureLabel(gMajor, AppLanguage.GERMAN).contains("G-Dur"))
        assertTrue(MusicTheory.keySignatureLabel(gMajor, AppLanguage.JAPANESE).contains("ト長調"))
        assertTrue(MusicTheory.tempoMarkingLabel("Allegro", AppLanguage.SIMPLIFIED_CHINESE).contains("快板"))
    }

    @Test
    fun musicTheory_beatToMeasureInfoHandlesPickupAndMeterChanges() {
        val changes = listOf(TimeSignatureChange(beat = 9.0, numerator = 3, denominator = 4))
        val pickup = MusicTheory.beatToMeasureInfo(0.5, TimeSignature(4, 4), pickupBeats = 1.0, timeSignatureChanges = changes)
        assertTrue(pickup.isPickup)
        assertEquals(0, pickup.measure)

        val m1 = MusicTheory.beatToMeasureInfo(1.0, TimeSignature(4, 4), pickupBeats = 1.0, timeSignatureChanges = changes)
        assertFalse(m1.isPickup)
        assertEquals(1, m1.measure)
        assertEquals(0.0, m1.beatInMeasure, 1e-6)

        val m3 = MusicTheory.beatToMeasureInfo(9.0, TimeSignature(4, 4), pickupBeats = 1.0, timeSignatureChanges = changes)
        assertEquals(3, m3.measure)
        assertEquals(3, m3.timeSignature.numerator)
        assertEquals(3.0, m3.beatsPerMeasure, 1e-6)

        val m4 = MusicTheory.beatToMeasureInfo(12.5, TimeSignature(4, 4), pickupBeats = 1.0, timeSignatureChanges = changes)
        assertEquals(4, m4.measure)
        assertEquals(0.5, m4.beatInMeasure, 1e-6)
    }

    // endregion

    // region ChordSymbolDetector

    @Test
    fun chordSymbolDetector_identifiesTriadsSeventhsSlashChordsAndBuildLookup() {
        assertNull(ChordSymbolDetector.detectChordSymbol(listOf(60, 64)))
        assertEquals("C", ChordSymbolDetector.detectChordSymbol(listOf(60, 64, 67)))
        assertEquals("Am", ChordSymbolDetector.detectChordSymbol(listOf(57, 60, 64)))
        assertEquals("Cmaj7", ChordSymbolDetector.detectChordSymbol(listOf(60, 64, 67, 71)))
        assertEquals("G7", ChordSymbolDetector.detectChordSymbol(listOf(55, 59, 62, 65)))
        assertEquals("C/E", ChordSymbolDetector.detectChordSymbol(listOf(52, 55, 60)))
        val fKey = KeySignature("F", "major", -1, "F 大调", "F Major")
        assertEquals("Bb", ChordSymbolDetector.detectChordSymbol(listOf(58, 62, 65), fKey))

        val notes = listOf(
            NoteEvent("l1", 48, 0.0, 2.0, 0.65, Hand.LEFT, 5),
            NoteEvent("l2", 52, 0.0, 2.0, 0.65, Hand.LEFT, 3),
            NoteEvent("l3", 55, 0.0, 2.0, 0.65, Hand.LEFT, 1),
            NoteEvent("r1", 60, 0.0, 1.0, 0.85, Hand.RIGHT, 1),
        )
        val lookup = ChordSymbolDetector.buildLookup(
            notes = notes,
            keySignature = KeySignature.C_MAJOR,
            pedalEvents = listOf(PedalEvent(0.0, 2.0)),
        )
        val group = lookup.byNoteId["l1"]
        assertNotNull(group)
        assertEquals("C", group!!.symbol)
        assertEquals(ChordGroupHand.LEFT, group.hand)
        assertTrue(group.width > 0f)
    }

    // endregion

    // region MidiFileParser

    @Test
    fun midiFileParser_parsesFormat0AndFormat1WithMetaPedalAndPercussionFilter() {
        val ppq = 480
        val track0 = buildNoteTrack(
            notes = listOf(
                Triple(0, 60, 480),
                Triple(0, 64, 480),
                Triple(0, 12, 240), // below A0 -> folded up into piano range
                Triple(0, 120, 240), // above C8 -> folded down into piano range
            ),
            includeMetaAndPedal = true,
            includePercussion = true,
        )
        val smf0 = buildMidi(format = 0, ppq = ppq, tracks = listOf(track0))
        val parsed = MidiFileParser.parse(smf0, "Test_Piece.mid")

        assertEquals(100.0, parsed.entry.bpm, 0.5)
        assertEquals(3, parsed.entry.timeSignature.numerator)
        assertEquals(4, parsed.entry.timeSignature.denominator)
        assertEquals(1, parsed.entry.keySignature.sharps)
        assertEquals(4, parsed.score.notes.size) // percussion channel 9 excluded
        assertTrue(parsed.score.notes.all { it.midi in MusicTheory.MIN_MIDI..MusicTheory.MAX_MIDI })
        assertTrue(parsed.score.pedalEvents.isNotEmpty())
        assertTrue(parsed.preview.notes.isNotEmpty())

        // Format 1 two-track split assigns lower average track to LEFT, higher to RIGHT.
        val lhTrack = buildNoteTrack(listOf(Triple(0, 48, 480), Triple(0, 52, 480)))
        val rhTrack = buildNoteTrack(listOf(Triple(1, 72, 480), Triple(1, 76, 480)))
        val smf1 = buildMidi(format = 1, ppq = ppq, tracks = listOf(lhTrack, rhTrack))
        val parsed1 = MidiFileParser.parse(smf1, "TwoHands.midi")
        assertEquals(4, parsed1.score.notes.size)
        assertEquals(2, parsed1.score.notes.count { it.hand == Hand.LEFT })
        assertEquals(2, parsed1.score.notes.count { it.hand == Hand.RIGHT })
    }

    @Test
    fun midiFileParser_rejectsInvalidSmpteAndEmptyInputsCleanly() {
        fun expectError(label: String, block: () -> Unit, check: (Exception) -> Boolean) {
            try {
                block()
                fail("Expected error for $label")
            } catch (e: Exception) {
                assertTrue("Unexpected error for $label: $e", check(e))
            }
        }

        expectError("empty", { MidiFileParser.parse(byteArrayOf(), "a.mid") }) { it is MidiParseException.InvalidHeader }
        expectError("bad magic", { MidiFileParser.parse("NOPE123456789012".toByteArray(), "a.mid") }) { it is MidiParseException.InvalidHeader }
        expectError("unsupported format 3", { MidiFileParser.parse(buildMidi(3, 480, emptyList()), "a.mid") }) { it is MidiParseException.UnsupportedFormat }
        expectError("SMPTE division", { MidiFileParser.parse(buildMidi(0, 0xE728, emptyList()), "a.mid") }) { it is MidiParseException.SmpteNotSupported }
        expectError("no playable notes", { MidiFileParser.parse(buildMidi(0, 480, listOf(buildNoteTrack(emptyList(), includePercussion = true))), "a.mid") }) { it is MidiParseException.NoPlayableNotes }
        expectError("short header (<14 bytes)", { MidiFileParser.parse(byteArrayOf(0x4D, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0), "a.mid") }) { it is MidiParseException.InvalidHeader }
        expectError("truncated headerLen", { MidiFileParser.parse(byteArrayOf(0x4D, 0x54, 0x68, 0x64, 0, 0, 0, 20, 0, 0, 0, 1, 0x01, 0xE0.toByte()), "a.mid") }) { it is MidiParseException.TruncatedData }
    }

    // endregion

    // region CatalogOrdering

    @Test
    fun catalogOrdering_popularityBoostFiltersSearchFallbackAndGrouping() {
        // Exact parity formulas from MOBILE_PARITY_SPEC.md
        assertEquals(0, CatalogOrdering.computeClickBoost(0))
        assertEquals(22, CatalogOrdering.computeClickBoost(1)) // round(18 * log2(2) + 4) = 22
        assertEquals(120, CatalogOrdering.computeClickBoost(100)) // capped at 120
        assertEquals(0, CatalogOrdering.computeSecondsBoost(0.0))
        assertEquals(18, CatalogOrdering.computeSecondsBoost(500.0)) // capped at 18

        val e1 = makeEntry("fur-elise", "致爱丽丝", "Für Elise", composer = "贝多芬", composerEn = "Beethoven", category = SongCategory.CLASSICAL, difficulty = 4, sharps = 0, popularityScore = 80)
        val e2 = makeEntry("canon-d", "卡农", "Canon in D", composer = "帕赫贝尔", composerEn = "Pachelbel", category = SongCategory.CLASSICAL, difficulty = 5, sharps = 1, popularityScore = 70)
        val e3 = makeEntry("river-flows", "你的心河", "River Flows in You", composer = "李闰珉", composerEn = "Yiruma", category = SongCategory.MODERN, difficulty = 5, sharps = -1, popularityScore = 75)
        val catalog = listOf(e1, e2, e3)

        // Click boost pushes e2 ahead of e1
        val sortedByPop = CatalogOrdering.sortEntries(
            list = catalog,
            sortBy = HomeSortBy.POPULAR,
            playCounts = mapOf("canon-d" to 3),
            language = AppLanguage.ENGLISH,
        )
        assertEquals("canon-d", sortedByPop.first().id)

        // Diacritic-insensitive search + cross-category fallback when filtered category has no hit
        val fallback = CatalogOrdering.filterAndSortEntries(
            entries = catalog,
            category = SongCategory.CLASSICAL,
            difficulty = null,
            keyFilter = HomeKeyFilter.ALL,
            searchQuery = "yiruma",
            sortBy = HomeSortBy.POPULAR,
            playCounts = emptyMap(),
            language = AppLanguage.ENGLISH,
        )
        assertTrue(fallback.isCrossCategoryFallback)
        assertEquals(listOf("river-flows"), fallback.entries.map { it.id })

        val sharpOnly = CatalogOrdering.filterAndSortEntries(
            entries = catalog,
            category = null,
            difficulty = null,
            keyFilter = HomeKeyFilter.SHARP,
            searchQuery = "",
            sortBy = HomeSortBy.DIFFICULTY_ASC,
            playCounts = emptyMap(),
            language = AppLanguage.ENGLISH,
        )
        assertFalse(sharpOnly.isCrossCategoryFallback)
        assertEquals(listOf("canon-d"), sharpOnly.entries.map { it.id })

        // Diacritic folding for "Fur Elise"
        val diacriticHit = CatalogOrdering.filterAndSortEntries(
            entries = catalog,
            category = null,
            difficulty = null,
            keyFilter = HomeKeyFilter.ALL,
            searchQuery = "fur elise",
            sortBy = HomeSortBy.TITLE,
            playCounts = emptyMap(),
            language = AppLanguage.ENGLISH,
        )
        assertEquals(listOf("fur-elise"), diacriticHit.entries.map { it.id })

        val facets = CatalogOrdering.composerFacets(catalog, AppLanguage.ENGLISH)
        assertEquals(3, facets.size)
        val sections = CatalogOrdering.groupSections(
            sortedItems = catalog,
            groupBy = HomeGroupBy.CATEGORY,
            strings = { k, _ -> k },
            language = AppLanguage.ENGLISH,
        )
        assertEquals(2, sections.size)
        assertTrue(abs(CatalogOrdering.effectivePopularity(e1, 0, 120.0) - e1.popularityScore!!) > 0)
    }

    // endregion

    // region PlaylistQueueEngine

    @Test
    fun playlistQueueEngine_listSingleShuffleReshuffleAndEdgeCases() {
        val entries = (1..5).map { makeEntry("song-$it", titleEn = "Song $it") }

        // List loop wraps around both directions
        val listState = PlaylistQueueEngine.create(entries, "song-5", PlayOrderMode.LIST_LOOP, PlaylistSourceInfo.DEFAULT_LIBRARY)
        assertEquals(5, listState.displayPosition)
        val autoNext = PlaylistQueueEngine.stepNext(listState, manual = false)
        assertEquals(PlaylistStepAction.SWITCH_TRACK, autoNext.action)
        assertEquals("song-1", autoNext.targetEntry?.id)
        val prev = PlaylistQueueEngine.stepPrev(autoNext.nextState)
        assertEquals("song-5", prev.targetEntry?.id)

        // Single loop replays on auto-next, advances on manual-next
        val singleState = PlaylistQueueEngine.setMode(listState, PlayOrderMode.SINGLE_LOOP)
        val singleAuto = PlaylistQueueEngine.stepNext(singleState, manual = false)
        assertEquals(PlaylistStepAction.REPLAY, singleAuto.action)
        assertEquals("song-5", singleAuto.targetEntry?.id)
        assertEquals(-1, singleState.nextQueueIndex)
        val singleManual = PlaylistQueueEngine.stepNext(singleState, manual = true)
        assertEquals(PlaylistStepAction.SWITCH_TRACK, singleManual.action)
        assertEquals("song-1", singleManual.targetEntry?.id)

        // Shuffle pins current track at index 0 and preserves full permutation
        val shuffleState = PlaylistQueueEngine.setMode(listState, PlayOrderMode.SHUFFLE, rng = { 0.42 })
        assertEquals(0, shuffleState.currentIndex)
        assertEquals("song-5", shuffleState.orderedEntries[0].id)
        assertEquals(entries.map { it.id }.toSet(), shuffleState.orderedEntries.map { it.id }.toSet())

        val reshuffled = PlaylistQueueEngine.reshuffle(shuffleState, rng = { 0.13 })
        assertEquals("song-5", reshuffled.orderedEntries[0].id)
        assertEquals(5, reshuffled.totalCount)

        // Jump to same index replays; jump out of bounds is NONE
        assertEquals(PlaylistStepAction.REPLAY, PlaylistQueueEngine.jump(reshuffled, 0).action)
        assertEquals(PlaylistStepAction.NONE, PlaylistQueueEngine.jump(reshuffled, 99).action)

        // Empty and single-item edge cases
        val empty = PlaylistQueueEngine.create(emptyList(), null, PlayOrderMode.LIST_LOOP, PlaylistSourceInfo.DEFAULT_LIBRARY)
        assertEquals(PlaylistStepAction.NONE, PlaylistQueueEngine.stepNext(empty).action)
        assertEquals(0, empty.displayPosition)
        val solo = PlaylistQueueEngine.create(listOf(entries[0]), null, PlayOrderMode.LIST_LOOP, PlaylistSourceInfo.DEFAULT_LIBRARY)
        assertEquals(PlaylistStepAction.REPLAY, PlaylistQueueEngine.stepNext(solo, manual = true).action)
        assertFalse(solo.canStep)
    }

    // endregion
}
