package com.ypw.pianovis

import com.ypw.pianovis.audio.AudioEngineMode
import com.ypw.pianovis.audio.AudioHandMode
import com.ypw.pianovis.audio.AudioMetronomeEvent
import com.ypw.pianovis.audio.AudioNoteEvent
import com.ypw.pianovis.audio.AudioPedalEvent
import com.ypw.pianovis.audio.AudioScorePayload
import com.ypw.pianovis.audio.AudioVocalMode
import com.ypw.pianovis.audio.PianoAudioEngine
import com.ypw.pianovis.sheet.SheetAccidental
import com.ypw.pianovis.sheet.SheetChordItem
import com.ypw.pianovis.sheet.SheetContrastPalette
import com.ypw.pianovis.sheet.SheetDynamicItem
import com.ypw.pianovis.sheet.SheetEngravingEngine
import com.ypw.pianovis.sheet.SheetHand
import com.ypw.pianovis.sheet.SheetHandMode
import com.ypw.pianovis.sheet.SheetKeySignature
import com.ypw.pianovis.sheet.SheetNoteItem
import com.ypw.pianovis.sheet.SheetPedalSpan
import com.ypw.pianovis.sheet.SheetScoreData
import com.ypw.pianovis.sheet.SheetTimeSignature
import com.ypw.pianovis.sheet.SheetTimeSignatureChange
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs
import kotlin.math.sqrt

class SheetAndOfflineAudioTests {

    // region SheetEngravingEngine

    @Test
    fun sheetEngravingEngine_buildsLayoutAcrossMetersAndHitTestsAccurately() {
        val score = SheetScoreData(
            id = "sheet-test",
            title = "Test Study",
            bpm = 120.0,
            totalBeats = 12.0,
            timeSignature = SheetTimeSignature(4, 4),
            timeSignatureChanges = listOf(
                SheetTimeSignatureChange(beat = 8.0, timeSignature = SheetTimeSignature(3, 4)),
            ),
            keySignature = SheetKeySignature(sharps = 1),
            notes = listOf(
                SheetNoteItem("n1", 67, 0.0, 0.5, hand = SheetHand.RIGHT, finger = 1, isLeadMelody = true),
                SheetNoteItem("n2", 69, 0.5, 0.5, hand = SheetHand.RIGHT, finger = 2, isLeadMelody = true),
                SheetNoteItem("n3", 71, 1.0, 1.0, hand = SheetHand.RIGHT, finger = 3, isShifted = true),
                SheetNoteItem("n4", 66, 2.0, 1.0, hand = SheetHand.RIGHT, accidental = SheetAccidental.SHARP, finger = 2),
                SheetNoteItem("l1", 43, 0.0, 2.0, hand = SheetHand.LEFT, finger = 5),
                SheetNoteItem("l2", 50, 2.0, 2.0, hand = SheetHand.LEFT, finger = 1, isCrossover = true),
                SheetNoteItem("r8", 74, 8.0, 3.0, hand = SheetHand.RIGHT, finger = 5),
            ),
            pedalSpans = listOf(SheetPedalSpan(0.0, 4.0)),
            dynamics = listOf(SheetDynamicItem(0.0, "mf")),
            chords = listOf(SheetChordItem(0.0, "G")),
        )

        val layout = SheetEngravingEngine.build(score, SheetHandMode.BOTH)
        assertTrue("Expected at least 3 measures, got ${layout.measures.size}", layout.measures.size >= 3)
        assertTrue("Expected engraved segments", layout.segments.isNotEmpty())
        assertTrue("Expected chord annotations", layout.chords.isNotEmpty())
        assertTrue("Expected beam group for eighth-note pair", layout.beams.isNotEmpty())

        // Adaptive metrics across portrait, compact landscape, and tablet heights.
        val formFactors = listOf(
            Triple("portrait", 393f, 340f),
            Triple("landscape", 852f, 170f),
            Triple("tablet", 1280f, 368f),
        )
        for ((name, w, h) in formFactors) {
            val metrics = layout.computeMetrics(widthDp = w, heightDp = h)
            assertTrue("$name treble below top", metrics.trebleTopDp > 0f)
            assertTrue("$name bass below treble", metrics.bassTopDp > metrics.trebleBottomDp)
            assertTrue("$name bass fits inside height", metrics.bassBottomDp < h + 40f)
            assertTrue("$name positive beatScale", metrics.beatScaleDp > 0f)

            // Hit test at playhead returns current time accurately.
            val hitAtPlayhead = layout.hitTestTime(
                xDp = metrics.playheadXDp,
                yDp = metrics.trebleTopDp + 10f,
                currentTimeSec = 2.0,
                metrics = metrics,
            )
            assertNotNull("$name playhead hit", hitAtPlayhead)
            assertEquals(2.0, hitAtPlayhead!!, 0.05)

            // Out-of-bounds tap returns null.
            assertNull(layout.hitTestTime(-10f, metrics.trebleTopDp, 2.0, metrics))
            assertNull(layout.hitTestTime(w + 50f, metrics.trebleTopDp, 2.0, metrics))
        }
    }

    @Test
    fun sheetEngravingEngine_separatesTopLanesAndPlayheadBeadAcrossHeights() {
        val scoreWithAll = SheetScoreData(
            id = "lane-sep-full",
            title = "Lane Separation Check",
            bpm = 60.0,
            totalBeats = 16.0,
            pickupBeats = 0.5,
            timeSignature = SheetTimeSignature(3, 8),
            keySignature = SheetKeySignature(sharps = 0),
            notes = listOf(
                SheetNoteItem("p1", 76, 0.0, 0.25, hand = SheetHand.RIGHT, finger = 4),
                SheetNoteItem("p2", 75, 0.25, 0.25, hand = SheetHand.RIGHT, finger = 3),
                SheetNoteItem("m1", 76, 0.5, 0.25, hand = SheetHand.RIGHT, finger = 4, isShifted = true),
                SheetNoteItem("m2", 81, 1.0, 0.5, hand = SheetHand.RIGHT, finger = 5, isCrossover = true),
                SheetNoteItem("b1", 45, 0.5, 0.5, hand = SheetHand.LEFT, finger = 5, isShifted = true),
                SheetNoteItem("b2", 38, 1.5, 0.5, hand = SheetHand.LEFT, finger = 1),
            ),
            pedalSpans = listOf(SheetPedalSpan(0.5, 3.5)),
            dynamics = listOf(SheetDynamicItem(0.5, "pp")),
            chords = listOf(SheetChordItem(0.5, "Am")),
        )
        val layout = SheetEngravingEngine.build(scoreWithAll, SheetHandMode.BOTH)
        assertTrue(layout.hasVisibleShiftMarker)
        assertTrue(layout.hasVisibleCrossMarker)

        val cases = listOf(
            Triple("extreme-tight-96", 852f, 96f),
            Triple("extreme-tight-100", 852f, 100f),
            Triple("ultra-tight-112", 852f, 112f),
            Triple("compact-125", 852f, 125f),
            Triple("compact-135", 852f, 135f),
            Triple("compact-145", 852f, 145f),
            Triple("compact-160", 852f, 160f),
            Triple("portrait-210", 393f, 210f),
            Triple("portrait-280", 393f, 280f),
            Triple("portrait-350", 393f, 350f),
        )
        for (showChords in listOf(false, true)) {
            for (showPedal in listOf(false, true)) {
                for ((label, w, h) in cases) {
                    val m = layout.computeMetrics(
                        widthDp = w,
                        heightDp = h,
                        showChords = showChords,
                        showPedal = showPedal,
                    )
                    val ctx = "$label chords=$showChords pedal=$showPedal"
                    val barNumTop = m.barNumYDp - m.barNumFontDp * 0.56f
                    val barNumBottom = m.barNumYDp + m.barNumFontDp * 0.56f
                    assertTrue("$ctx legend(${m.legendBottomDp}) < barNumTop($barNumTop)", m.legendBottomDp < barNumTop)

                    var upperLaneBottom = barNumBottom
                    if (m.drawChordStrip) {
                        val chordTop = m.chordYDp - m.chordFontDp * 0.58f
                        val chordBottom = m.chordYDp + m.chordFontDp * 0.58f
                        assertTrue("$ctx barNumBottom($barNumBottom) < chordTop($chordTop)", barNumBottom < chordTop)
                        upperLaneBottom = chordBottom
                    }

                    val beadTop = m.playheadTopDp - m.playheadBeadRadiusDp
                    val beadBottom = m.playheadTopDp + m.playheadBeadRadiusDp
                    assertTrue("$ctx upperLaneBottom($upperLaneBottom) < beadTop($beadTop)", upperLaneBottom < beadTop)
                    assertTrue("$ctx beadBottom($beadBottom) < fingeringTop(${m.fingeringTopDp})", beadBottom < m.fingeringTopDp)
                    val minTrebleClearance = if (h < 130f) 9f else 10f
                    assertTrue("$ctx fingeringTop(${m.fingeringTopDp}) + $minTrebleClearance <= trebleTop(${m.trebleTopDp})", m.fingeringTopDp + minTrebleClearance <= m.trebleTopDp)
                    assertTrue("$ctx trebleBottom(${m.trebleBottomDp}) < bassTop(${m.bassTopDp})", m.trebleBottomDp < m.bassTopDp)
                    assertTrue("$ctx bassBottom(${m.bassBottomDp}) <= height($h) - 2", m.bassBottomDp <= h - 2f)
                    assertTrue("$ctx bassBottom(${m.bassBottomDp}) < height($h) - 9", m.bassBottomDp < h - 9f)
                    if (m.drawPedalStrip) {
                        assertTrue("$ctx bassBottom(${m.bassBottomDp}) + 10 <= pedalY(${m.pedalYDp}) - 8", m.bassBottomDp + 10f <= m.pedalYDp - 8f)
                        assertTrue("$ctx pedalY(${m.pedalYDp}) <= height($h) - 4", m.pedalYDp <= h - 4f)
                    }
                }
            }
        }
    }

    @Test
    fun sheetContrastPalette_guaranteesWcagAAInLightParchmentAndDarkSlate() {
        val light = SheetContrastPalette.forTheme(isDark = false)
        val dark = SheetContrastPalette.forTheme(isDark = true)
        assertFalse(light.isDark)
        assertTrue(light.isParchment)
        assertTrue(dark.isDark)
        assertFalse(dark.isParchment)

        fun assertWcag(label: String, fg: Long, bg: Long, minRatio: Double = 4.5) {
            val ratio = SheetContrastPalette.contrastRatio(fg, bg)
            assertTrue("$label ratio=${"%.2f".format(ratio)}:1 < $minRatio:1", ratio >= minRatio)
        }

        for (p in listOf(light, dark)) {
            val name = if (p.isDark) "DarkSlate" else "Parchment"
            for ((bgName, bg) in listOf("paperTop" to p.paperTop, "paperBottom" to p.paperBottom)) {
                assertWcag("$name ink on $bgName", p.ink, bg)
                assertWcag("$name secondaryInk on $bgName", p.secondaryInk, bg)
                assertWcag("$name barNumberInk on $bgName", p.barNumberInk, bg)
                assertWcag("$name leftHand on $bgName", p.leftHand, bg)
                assertWcag("$name rightHand on $bgName", p.rightHand, bg)
                assertWcag("$name chordSymbolInk on $bgName", p.chordSymbolInk, bg)
                assertWcag("$name pedalInk on $bgName", p.pedalInk, bg)
                assertWcag("$name pedalActiveInk on $bgName", p.pedalActiveInk, bg)
            }
            assertWcag("$name handShiftText on handShiftFill", p.handShiftText, p.handShiftFill)
            assertWcag("$name crossHandText on crossHandFill", p.crossHandText, p.crossHandFill)
            assertWcag("$name legendText on legendBg", p.legendText, p.legendBg or 0xFF000000L)
            assertWcag("$name seekPillText on seekPillBg", p.seekPillText, p.seekPillBg or 0xFF000000L)
        }
    }

    // endregion

    // region Offline PianoAudioEngine

    private fun peakAndRms(interleaved: FloatArray): Pair<Float, Double> {
        var peak = 0f
        var sumSq = 0.0
        for (sample in interleaved) {
            assertTrue("Non-finite audio sample detected: $sample", sample.isFinite())
            val a = abs(sample)
            if (a > peak) peak = a
            sumSq += sample.toDouble() * sample.toDouble()
        }
        val rms = if (interleaved.isEmpty()) 0.0 else sqrt(sumSq / interleaved.size)
        return peak to rms
    }

    @Test
    fun pianoAudioEngine_offlineMutedRenderProducesCleanNonZeroPcm() {
        val engine = PianoAudioEngine(context = null, testMuted = true, initialSampleRate = 48_000)
        try {
            assertTrue(engine.testMuted)
            assertFalse("testMuted engine must never open hardware AudioTrack", engine.isRunning)

            // Baseline silence when nothing is scheduled.
            val silent = engine.renderOfflineForTest(durationSec = 0.1, sampleRate = 48_000)
            assertEquals(4_800 * 2, silent.size)
            val (silentPeak, _) = peakAndRms(silent)
            assertTrue("Expected silence before scheduling, got peak=$silentPeak", silentPeak < 1e-4f)

            // Schedule a C-major arpeggio with sustain pedal, vocal solfège, and metronome click.
            val payload = AudioScorePayload(
                notes = listOf(
                    AudioNoteEvent(0.0, 0.5, midi = 60, velocity = 0.85f, hand = AudioHandMode.RIGHT, isLead = true, fixedSyllableIndex = 0, movableSyllableIndex = 0),
                    AudioNoteEvent(0.2, 0.5, midi = 64, velocity = 0.82f, hand = AudioHandMode.RIGHT, isLead = true, fixedSyllableIndex = 2, movableSyllableIndex = 2),
                    AudioNoteEvent(0.4, 0.6, midi = 67, velocity = 0.88f, hand = AudioHandMode.RIGHT, isLead = true, fixedSyllableIndex = 4, movableSyllableIndex = 4),
                    AudioNoteEvent(0.0, 1.0, midi = 48, velocity = 0.72f, hand = AudioHandMode.LEFT),
                ),
                pedals = listOf(AudioPedalEvent(0.0, active = true)),
                metronomeBeats = listOf(AudioMetronomeEvent(0.0, isAccent = true)),
                totalDurationSec = 1.2,
                baseBpm = 120.0,
            )

            engine.setEngineMode(AudioEngineMode.SYNTH)
            engine.setVolume(0.9f)
            engine.setVocalSolfege(AudioVocalMode.FIXED, volume = 0.6f)
            engine.setMetronomeEnabled(true, volume = 0.5f)
            engine.scheduleScore(payload, startSec = 0.0, tempoScale = 1.0, handMode = AudioHandMode.BOTH)
            engine.play(startSec = 0.0)
            assertFalse("testMuted engine must stay off hardware even when playing", engine.isRunning)

            val rendered = engine.renderOfflineForTest(durationSec = 1.0, sampleRate = 48_000)
            assertEquals(48_000 * 2, rendered.size)
            val (peak, rms) = peakAndRms(rendered)
            assertTrue("Expected non-zero peak energy > 0.01, got $peak", peak > 0.01f)
            assertTrue("Expected audible RMS > 0.001, got $rms", rms > 0.001)
            assertTrue("Audio output should not clip beyond reasonable headroom, got peak=$peak", peak <= 1.5f)

            // Stop silences voices & reverb immediately; vocal uses a 15ms anti-pop exponential release.
            engine.stopAll(fadeOut = false)
            val afterStop = engine.renderOfflineForTest(durationSec = 0.5, sampleRate = 48_000)
            val tailSlice = afterStop.copyOfRange(afterStop.size / 2, afterStop.size)
            val (tailPeak, _) = peakAndRms(tailSlice)
            assertTrue("Expected >26dB attenuation after stop (peak=$peak, tailPeak=$tailPeak)", tailPeak < peak * 0.05f && tailPeak < 0.01f)
            val finalSlice = afterStop.copyOfRange(afterStop.size - 4_800, afterStop.size)
            val (finalPeak, _) = peakAndRms(finalSlice)
            assertTrue("Expected decay to near-silence by 500ms, got finalPeak=$finalPeak", finalPeak < 1e-3f)
        } finally {
            engine.release()
        }
    }

    @Test
    fun pianoAudioEngine_handModeFiltersOfflineAudio() {
        val engine = PianoAudioEngine(context = null, testMuted = true, initialSampleRate = 48_000)
        try {
            val rightOnlyPayload = AudioScorePayload(
                notes = listOf(
                    AudioNoteEvent(0.0, 0.5, midi = 72, velocity = 0.9f, hand = AudioHandMode.RIGHT),
                ),
                totalDurationSec = 0.6,
            )
            engine.setMetronomeEnabled(false, 0f)
            engine.setVocalSolfege(AudioVocalMode.OFF, 0f)
            engine.scheduleScore(rightOnlyPayload, startSec = 0.0, handMode = AudioHandMode.LEFT)
            engine.play(startSec = 0.0)
            val pcm = engine.renderOfflineForTest(durationSec = 0.4, sampleRate = 48_000)
            val (peak, _) = peakAndRms(pcm)
            assertTrue("LEFT handMode must filter out RIGHT-only notes, got peak=$peak", peak < 1e-4f)
        } finally {
            engine.release()
        }
    }

    // endregion
}
