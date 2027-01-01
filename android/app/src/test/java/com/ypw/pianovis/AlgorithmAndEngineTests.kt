package com.ypw.pianovis

import com.ypw.pianovis.data.PianoDifficultyEstimator
import com.ypw.pianovis.engine.HandPlanner
import com.ypw.pianovis.engine.LeadMelodyExtractor
import com.ypw.pianovis.model.Hand
import com.ypw.pianovis.model.HandPracticeMode
import com.ypw.pianovis.model.KeySignature
import com.ypw.pianovis.model.MusicTheory
import com.ypw.pianovis.model.NoteEvent
import com.ypw.pianovis.model.PedalEvent
import com.ypw.pianovis.model.SolfegeSystem
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AlgorithmAndEngineTests {

    @Test
    fun pianoDifficultyEstimator_distinguishesBeginnerFromVirtuosoAndRespectsRange() {
        val beginnerNotes = (0 until 16).map { i ->
            val scale = intArrayOf(60, 62, 64, 65, 67, 65, 64, 62)
            NoteEvent(
                id = "b-$i",
                midi = scale[i % scale.size],
                startBeat = i * 1.0,
                durationBeats = 0.9,
                velocity = 0.65,
                hand = Hand.RIGHT,
                finger = 1,
            )
        }
        val beginnerGrade = PianoDifficultyEstimator.estimate(
            notes = beginnerNotes,
            totalBeats = 16.0,
            bpm = 84.0,
            keySignature = KeySignature.C_MAJOR,
        )
        assertTrue("Expected beginner grade <= 2, got $beginnerGrade", beginnerGrade in 1..2)

        // Virtuoso rapid wide chromatic octaves & leaping chords in both hands.
        val hardNotes = mutableListOf<NoteEvent>()
        var id = 0
        for (i in 0 until 240) {
            val beat = i * 0.25
            val rhRoot = 60 + ((i * 7) % 24)
            hardNotes.add(NoteEvent("h-${id++}", rhRoot, beat, 0.22, 0.92, Hand.RIGHT, 1))
            hardNotes.add(NoteEvent("h-${id++}", rhRoot + 12, beat, 0.22, 0.92, Hand.RIGHT, 5))
            val lhRoot = 36 + ((i * 5) % 19)
            hardNotes.add(NoteEvent("h-${id++}", lhRoot, beat + 0.125, 0.20, 0.85, Hand.LEFT, 5))
            hardNotes.add(NoteEvent("h-${id++}", lhRoot + 12, beat + 0.125, 0.20, 0.85, Hand.LEFT, 1))
            hardNotes.add(NoteEvent("h-${id++}", lhRoot + 15, beat + 0.125, 0.20, 0.85, Hand.LEFT, 2))
        }
        val hardGrade = PianoDifficultyEstimator.estimate(
            notes = hardNotes,
            totalBeats = 60.0,
            bpm = 160.0,
            keySignature = KeySignature.C_MAJOR,
        )
        assertTrue("Expected hard grade >= 7, got $hardGrade", hardGrade in 7..10)

        // Empty score still stays within valid 1..10 range.
        val emptyGrade = PianoDifficultyEstimator.estimate(emptyList(), 4.0, 120.0, KeySignature.C_MAJOR)
        assertTrue(emptyGrade in 1..10)
    }

    @Test
    fun leadMelodyExtractor_filtersAccompanimentAndSegmentsPhrases() {
        val gMajor = KeySignature("G", "major", 1, "G 大调", "G Major")
        val notes = mutableListOf<NoteEvent>()
        // Phrase 1: beats 0..3 with LH accompaniment and softer RH inner voice
        for (i in 0 until 4) {
            notes.add(NoteEvent("lh-$i", 43 + (i % 2) * 7, i.toDouble(), 0.9, 0.45, Hand.LEFT, 5))
            notes.add(NoteEvent("inner-$i", 59, i.toDouble(), 0.4, 0.42, Hand.RIGHT, 1))
            notes.add(NoteEvent("mel1-$i", 67 + i * 2, i.toDouble(), 0.85, 0.90, Hand.RIGHT, 3))
        }
        // Rest gap >= 1.5 beats before Phrase 2: beats 6..9
        for (i in 0 until 4) {
            notes.add(NoteEvent("mel2-$i", 74 - i, 6.0 + i, 0.85, 0.88, Hand.RIGHT, 4))
        }

        val lead = LeadMelodyExtractor.extract(notes, gMajor)
        assertTrue("Lead should keep high right-hand melody notes", lead.size >= 8)
        assertTrue("Lead should filter out quiet LH accompaniment", lead.none { it.id.startsWith("lh-") })
        assertTrue("No octave digits in solfège labels", lead.all { n -> n.solfegeFixed.none { it.isDigit() } && n.solfegeMovable.none { it.isDigit() } })
        assertEquals("Do", lead.first { it.id == "mel1-0" }.displayLabel(SolfegeSystem.MOVABLE))
        assertEquals("Sol", lead.first { it.id == "mel1-0" }.displayLabel(SolfegeSystem.FIXED))

        val segments = LeadMelodyExtractor.buildRibbonSegments(lead, phraseGapBeats = 1.5, maxNotesPerSegment = 10)
        assertEquals(2, segments.size)
        assertEquals(4, segments[0].notes.size)
        assertEquals(4, segments[1].notes.size)

        // Left-hand solo piece falls back gracefully to extracting LH melody.
        val lhSolo = listOf(
            NoteEvent("solo-1", 48, 0.0, 1.0, 0.8, Hand.LEFT, 5),
            NoteEvent("solo-2", 52, 1.0, 1.0, 0.8, Hand.LEFT, 3),
            NoteEvent("solo-3", 55, 2.0, 1.0, 0.8, Hand.LEFT, 1),
        )
        val soloLead = LeadMelodyExtractor.extract(lhSolo, KeySignature.C_MAJOR)
        assertEquals(3, soloLead.size)
        assertTrue(soloLead.all { it.hand == Hand.LEFT })
    }

    @Test
    fun handPlanner_assignsFingersPreventsOverlapDetectsCrossAndRelaxesUnderPedal() {
        // Wide sustained chord under sustain pedal followed by a distant leap -> triggers pedalRelaxed!
        val notes = listOf(
            // Beat 0..4: wide LH C-E-G-C chord held under sustain pedal
            NoteEvent("p1", 36, 0.0, 4.0, 0.72, Hand.LEFT, 0),
            NoteEvent("p2", 43, 0.0, 4.0, 0.72, Hand.LEFT, 0),
            NoteEvent("p3", 48, 0.0, 4.0, 0.72, Hand.LEFT, 0),
            // Beat 4..6: distant leap up
            NoteEvent("p4", 60, 4.0, 2.0, 0.75, Hand.LEFT, 0),
            // RH simultaneously playing close to middle C (converging register) + lower note for cross-hand
            NoteEvent("r1", 59, 0.0, 2.0, 0.78, Hand.RIGHT, 0),
            NoteEvent("r2", 57, 4.0, 2.0, 0.78, Hand.RIGHT, 0),
        )
        val pedals = listOf(PedalEvent(startBeat = 0.0, endBeat = 4.2))
        val plan = HandPlanner.computePlannedHands(
            songId = "test-pedal-relax",
            bpm = 120.0,
            allNotes = notes,
            pedalEvents = pedals,
            mode = HandPracticeMode.BOTH,
        )

        // All notes receive valid 1..5 fingerings.
        assertEquals(notes.size, plan.displayNotes.size)
        assertTrue(plan.displayNotes.all { it.finger in 1..5 })

        // Sustain pedal relaxes held LH wide chord before next leap.
        assertTrue("Expected at least one LH pose with pedalRelaxed=true", plan.leftPoses.any { it.pedalRelaxed })

        // Cross-hand detected when LH jumps to C4 (60) above RH A3 (57) at beat 4.
        assertTrue("Expected cross-hand note detection at beat 4", plan.crossHandNoteIds.isNotEmpty())
        val frameAtCross = plan.sampleFrameAtBeat(4.5, bpmOverride = 120.0)
        assertTrue("Expected frame.isCrossHand=true at beat 4.5", frameAtCross.isCrossHand)

        // Shift detected on LH jump from bass C2..C3 to C4.
        assertTrue("Expected LH position shift count >= 1", plan.shifts.leftCount >= 1)

        // Non-overlapping palm separation holds across the entire timeline.
        for (step in 0..24) {
            val beat = step * 0.25
            val frame = plan.sampleFrameAtBeat(beat, bpmOverride = 120.0)
            val sep = frame.rightX - frame.leftX
            assertTrue(
                "Palm overlap at beat=$beat: sep=$sep < ${HandPlanner.MIN_PALM_SEPARATION_X}",
                sep >= HandPlanner.MIN_PALM_SEPARATION_X - 1e-3f,
            )
            assertTrue(frame.leftX.isFinite() && frame.rightX.isFinite())
        }

        // Single-hand practice mode plans only LEFT poses and shifts; untouched RH notes remain un-fingered.
        val leftOnly = HandPlanner.computePlannedHands("left-only", 120.0, notes, pedals, HandPracticeMode.LEFT)
        assertTrue(leftOnly.leftPoses.isNotEmpty())
        assertTrue(leftOnly.rightPoses.isEmpty())
        assertEquals(0, leftOnly.shifts.rightCount)
        assertTrue(leftOnly.displayNotes.filter { it.hand == Hand.LEFT }.all { it.finger in 1..5 })
        assertTrue(leftOnly.displayNotes.filter { it.hand == Hand.RIGHT }.all { it.finger == 0 })
    }
}
