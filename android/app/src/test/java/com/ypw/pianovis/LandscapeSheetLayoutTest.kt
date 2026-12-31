package com.ypw.pianovis

import com.ypw.pianovis.app.AdaptiveLayoutMetrics
import com.ypw.pianovis.app.LayoutInsets
import com.ypw.pianovis.sheet.SheetEngravingEngine
import com.ypw.pianovis.sheet.SheetHand
import com.ypw.pianovis.sheet.SheetNoteItem
import com.ypw.pianovis.sheet.SheetPedalSpan
import com.ypw.pianovis.sheet.SheetScoreData
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.roundToInt

class LandscapeSheetLayoutTest {
    @Test
    fun compactLandscapeReservesPianoSpaceAndKeepsGrandStaffFingeringAndPedal() {
        val score = SheetScoreData(
            id = "grand-staff-clearance", title = "Grand Staff", bpm = 60.0, totalBeats = 4.0,
            notes = listOf(
                SheetNoteItem("upper", 72, 0.0, 1.0, hand = SheetHand.RIGHT, finger = 1, isShifted = true),
                SheetNoteItem("lower", 48, 0.0, 1.0, hand = SheetHand.LEFT, finger = 5),
            ),
            pedalSpans = listOf(SheetPedalSpan(0.0, 2.0)),
        )
        val layout = SheetEngravingEngine.build(score)
        for (navigationHeight in listOf(24f, 48f, 56f, 72f)) {
            val metrics = AdaptiveLayoutMetrics(
                widthDp = 2400f / 2.625f,
                heightDp = 1080f / 2.625f - 24f - navigationHeight,
                safeAreaInsets = LayoutInsets(top = 24f, bottom = navigationHeight),
            )
            assertEquals(0.37f, metrics.sheetPaneFraction, 0.001f)
            // Budget excludes the HUD and two compact control rows plus waveform.
            val stageHeight = metrics.heightDp - 35f - 81f
            val sheetHeight = metrics.sheetPaneHeight(stageHeight)
            assertTrue("piano retains half the workspace", stageHeight - sheetHeight >= stageHeight * 0.5f)
            assertTrue("piano retains optical framing height", ((stageHeight - sheetHeight) * 2.625f).roundToInt() >= 282)
            val staff = layout.computeMetrics(widthDp = metrics.widthDp - 28f, heightDp = sheetHeight - 4f)
            assertTrue("pedal remains visible at $sheetHeight", staff.drawPedalStrip)
            assertTrue(staff.fingeringTopDp + 9f <= staff.trebleTopDp)
            assertTrue(staff.trebleBottomDp < staff.bassTopDp)
            assertTrue("bass fingering clears pedal", staff.bassBottomDp + 18f <= staff.pedalYDp)
            assertTrue(staff.pedalYDp + 4f <= sheetHeight - 4f)
        }
        val metrics = AdaptiveLayoutMetrics(914f, 411f)
        for (height in listOf(260f, 300f, 390f)) {
            assertEquals(height * 0.37f, metrics.sheetPaneHeight(height), 0.01f)
        }
        assertEquals(0f, metrics.sheetPaneHeight(0f), 0.01f)
    }
}
