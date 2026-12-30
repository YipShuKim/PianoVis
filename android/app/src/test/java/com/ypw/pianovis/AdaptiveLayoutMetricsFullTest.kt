package com.ypw.pianovis

import com.ypw.pianovis.app.AdaptiveLayoutMetrics
import com.ypw.pianovis.app.FoldPosture
import com.ypw.pianovis.app.FoldState
import com.ypw.pianovis.app.LayoutInsets
import com.ypw.pianovis.app.LayoutRect
import com.ypw.pianovis.app.ViewportLayoutClass
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AdaptiveLayoutMetricsFullTest {

    private fun pxToDp(px: Int, densityDpi: Int): Float = px * 160f / densityDpi

    // region Straight Phone Portrait

    @Test
    fun straightPortrait_360x800_393x852_412x915_useSingleColumnCompact() {
        val cases = listOf(
            Triple("360x800", 360f, 800f) to LayoutInsets(top = 28f, bottom = 16f),
            Triple("393x852", 393f, 852f) to LayoutInsets(top = 59f, bottom = 34f),
            Triple("412x915", 412f, 915f) to LayoutInsets(top = 32f, bottom = 24f),
        )

        for ((spec, insets) in cases) {
            val (label, w, h) = spec
            val metrics = AdaptiveLayoutMetrics(
                widthDp = w,
                heightDp = h,
                safeAreaInsets = insets,
            )
            assertEquals("$label layoutClass", ViewportLayoutClass.COMPACT_PORTRAIT, metrics.layoutClass)
            assertEquals("$label homeColumnCount", 1, metrics.homeColumnCount)
            assertFalse("$label isCompactTwoColumn", metrics.isCompactTwoColumn)
            assertFalse("$label isCompactGridCard", metrics.isCompactGridCard)
            assertTrue("$label isPortraitPhone", metrics.isPortraitPhone)
            assertTrue("$label isCompactWidth", metrics.isCompactWidth)
            assertFalse("$label isCompactHeight", metrics.isCompactHeight)
            assertFalse("$label isLandscape", metrics.isLandscape)
            assertFalse("$label isHudSingleRow", metrics.isHudSingleRow)
            assertFalse("$label isWideSingleRowConsole", metrics.isWideSingleRowConsole)
            assertFalse("$label isExpandedTwoRowConsole", metrics.isExpandedTwoRowConsole)
            assertFalse("$label needsTopBreathingSpace", metrics.needsTopBreathingSpace)
            assertEquals("$label topHudExtraPadding", 0f, metrics.topHudExtraPadding, 0.01f)
            assertEquals("$label homeCoverHeight", 104f, metrics.homeCoverHeight, 0.01f)
            assertEquals("$label sheetPaneFraction", 0.43f, metrics.sheetPaneFraction, 0.001f)
            assertTrue(
                "$label sheetPaneHeight within [210, 350]",
                metrics.sheetPaneHeight(h) in 210f..350f,
            )
            assertNull("$label homeMaxContentWidth", metrics.homeMaxContentWidth)
            assertTrue("$label stageOverlayUsesSeparateRows", metrics.stageOverlayUsesSeparateRows)
        }
    }

    @Test
    fun straightPortrait_393x852_and_412x915_controlBarBottomPadding() {
        val m393 = AdaptiveLayoutMetrics(
            widthDp = 393f,
            heightDp = 852f,
            safeAreaInsets = LayoutInsets(top = 59f, bottom = 34f),
        )
        assertEquals(22f, m393.controlBarBottomPadding, 0.01f)

        val m360 = AdaptiveLayoutMetrics(
            widthDp = 360f,
            heightDp = 800f,
            safeAreaInsets = LayoutInsets(top = 28f, bottom = 0f),
        )
        assertEquals(8f, m360.controlBarBottomPadding, 0.01f)

        val m412 = AdaptiveLayoutMetrics(
            widthDp = 412f,
            heightDp = 915f,
            safeAreaInsets = LayoutInsets(top = 32f, bottom = 16f),
        )
        assertEquals(20f, m412.controlBarBottomPadding, 0.01f)
    }

    // endregion

    // region Wide 16:10 Portrait (Pura X-style)

    @Test
    fun widePortrait16By10_480x770_and_1320x2120at440dpi_useCompactTwoColumn() {
        val dp480 = AdaptiveLayoutMetrics(
            widthDp = 480f,
            heightDp = 770f,
            safeAreaInsets = LayoutInsets(top = 24f, bottom = 16f),
        )
        val puraXPx = AdaptiveLayoutMetrics(
            widthDp = pxToDp(1320, 440),
            heightDp = pxToDp(2120, 440),
            safeAreaInsets = LayoutInsets(top = 24f, bottom = 16f),
        )

        for ((label, m) in listOf("480x770" to dp480, "1320x2120@440" to puraXPx)) {
            assertEquals("$label layoutClass", ViewportLayoutClass.WIDE_PHONE_PORTRAIT, m.layoutClass)
            assertEquals("$label homeColumnCount", 2, m.homeColumnCount)
            assertTrue("$label isCompactTwoColumn", m.isCompactTwoColumn)
            assertTrue("$label isCompactGridCard", m.isCompactGridCard)
            assertTrue("$label isPortraitPhone", m.isPortraitPhone)
            assertFalse("$label isHudSingleRow", m.isHudSingleRow)
            assertEquals("$label homeCoverHeight", 76f, m.homeCoverHeight, 0.01f)
            assertEquals("$label homeGridSpacing", 10f, m.homeGridSpacing, 0.01f)
            assertEquals("$label homeHorizontalPadding", 14f, m.homeHorizontalPadding, 0.01f)
            assertEquals("$label topHudExtraPadding", 12f, m.topHudExtraPadding, 0.01f)
            assertEquals("$label sheetPaneFraction", 0.43f, m.sheetPaneFraction, 0.001f)
        }
    }

    @Test
    fun widePortrait_breakpointBoundaries_420_and_450() {
        // 420 / 720 = 0.5833 >= 0.58 -> wide phone
        val wideBoundary = AdaptiveLayoutMetrics(widthDp = 420f, heightDp = 720f)
        assertEquals(ViewportLayoutClass.WIDE_PHONE_PORTRAIT, wideBoundary.layoutClass)
        assertEquals(2, wideBoundary.homeColumnCount)

        // 419 / 760 = 0.5513 < 0.58 and < 450 -> compact portrait
        val narrowBoundary = AdaptiveLayoutMetrics(widthDp = 419f, heightDp = 760f)
        assertEquals(ViewportLayoutClass.COMPACT_PORTRAIT, narrowBoundary.layoutClass)
        assertEquals(1, narrowBoundary.homeColumnCount)

        // 450 width regardless of aspect ratio -> wide phone
        val width450 = AdaptiveLayoutMetrics(widthDp = 450f, heightDp = 960f)
        assertEquals(ViewportLayoutClass.WIDE_PHONE_PORTRAIT, width450.layoutClass)
        assertEquals(2, width450.homeColumnCount)

        // Full bounds including horizontal insets can trigger wide phone on 410dp viewport
        val insetPushed = AdaptiveLayoutMetrics(
            widthDp = 410f,
            heightDp = 700f,
            safeAreaInsets = LayoutInsets(start = 24f, end = 24f),
        )
        assertEquals(ViewportLayoutClass.WIDE_PHONE_PORTRAIT, insetPushed.layoutClass)
        assertEquals(2, insetPushed.homeColumnCount)
    }

    // endregion

    // region Compact Landscape

    @Test
    fun compactLandscape_852x393_915x412_2400x1080at420dpi_useTwoRowConsole() {
        val cases = listOf(
            "852x393" to AdaptiveLayoutMetrics(
                widthDp = 852f,
                heightDp = 393f,
                safeAreaInsets = LayoutInsets(top = 0f, bottom = 21f, start = 59f, end = 59f),
            ),
            "915x412" to AdaptiveLayoutMetrics(
                widthDp = 915f,
                heightDp = 412f,
                safeAreaInsets = LayoutInsets(top = 0f, bottom = 16f, start = 32f, end = 32f),
            ),
            "2400x1080@420" to AdaptiveLayoutMetrics(
                widthDp = pxToDp(2400, 420),
                heightDp = pxToDp(1080, 420),
                safeAreaInsets = LayoutInsets(top = 0f, bottom = 16f, start = 28f, end = 28f),
            ),
        )

        for ((label, m) in cases) {
            assertEquals("$label layoutClass", ViewportLayoutClass.COMPACT_LANDSCAPE, m.layoutClass)
            assertTrue("$label isCompactHeight", m.isCompactHeight)
            assertTrue("$label isLandscape", m.isLandscape)
            assertTrue("$label isHudSingleRow", m.isHudSingleRow)
            assertTrue("$label isTightSingleRowHud", m.isTightSingleRowHud)
            assertTrue("$label isExpandedTwoRowConsole", m.isExpandedTwoRowConsole)
            assertFalse("$label isWideSingleRowConsole", m.isWideSingleRowConsole)
            assertEquals("$label homeColumnCount", 3, m.homeColumnCount)
            assertEquals("$label topHudExtraPadding", 12f, m.topHudExtraPadding, 0.01f)
            assertEquals("$label controlBarBottomPadding", 18f, m.controlBarBottomPadding, 0.01f)
            assertEquals("$label waveformHeight", 20f, m.waveformHeight, 0.01f)
            assertFalse("$label stageOverlayUsesSeparateRows", m.stageOverlayUsesSeparateRows)

            val sheetH = m.sheetPaneHeight(m.heightDp)
            assertTrue("$label sheetH=$sheetH in [112, 220]", sheetH in 112f..220f)
            assertEquals("$label sheetH=44%", m.heightDp * 0.44f, sheetH, 0.1f)
        }
    }

    @Test
    fun compactLandscape_narrowWidths_useTwoColumnsAndSeparateOverlayRows() {
        val narrow = AdaptiveLayoutMetrics(widthDp = 540f, heightDp = 360f)
        assertEquals(ViewportLayoutClass.COMPACT_LANDSCAPE, narrow.layoutClass)
        assertEquals(2, narrow.homeColumnCount)
        assertFalse(narrow.isHudSingleRow)
        assertTrue(narrow.stageOverlayUsesSeparateRows)

        val mid = AdaptiveLayoutMetrics(widthDp = 640f, heightDp = 360f)
        assertEquals(3, mid.homeColumnCount)
        assertTrue(mid.isHudSingleRow)
        assertTrue(mid.stageOverlayUsesSeparateRows)

        val wideOverlay = AdaptiveLayoutMetrics(widthDp = 680f, heightDp = 360f)
        assertFalse(wideOverlay.stageOverlayUsesSeparateRows)
    }

    // endregion

    // region Bi-Fold Square Expanded / Tabletop / Book

    @Test
    fun biFoldSquareExpanded_740x800_and_2160x2208at420dpi_classifyProperly() {
        val m740 = AdaptiveLayoutMetrics(
            widthDp = 740f,
            heightDp = 800f,
            safeAreaInsets = LayoutInsets(top = 0f, bottom = 0f),
            foldState = FoldState(posture = FoldPosture.FLAT),
        )
        val m2160 = AdaptiveLayoutMetrics(
            widthDp = pxToDp(2160, 420),
            heightDp = pxToDp(2208, 420),
            safeAreaInsets = LayoutInsets(top = 20f, bottom = 16f),
            foldState = FoldState(posture = FoldPosture.FLAT),
        )

        for ((label, m) in listOf("740x800" to m740, "2160x2208@420" to m2160)) {
            assertEquals("$label layoutClass", ViewportLayoutClass.SQUARE_EXPANDED, m.layoutClass)
            assertTrue("$label isInnerExpanded", m.isInnerExpanded)
            assertFalse("$label isInnerExpandedLandscape", m.isInnerExpandedLandscape)
            assertTrue("$label isHudSingleRow", m.isHudSingleRow)
            assertTrue("$label isTightSingleRowHud", m.isTightSingleRowHud)
            assertTrue("$label isExpandedTwoRowConsole", m.isExpandedTwoRowConsole)
            assertFalse("$label isWideSingleRowConsole", m.isWideSingleRowConsole)
            assertFalse("$label isTabletopMode", m.isTabletopMode)
            assertFalse("$label isBookMode", m.isBookMode)
            assertEquals("$label homeColumnCount", 2, m.homeColumnCount)
            assertEquals("$label sheetPaneFraction", 0.45f, m.sheetPaneFraction, 0.001f)
            assertTrue("$label sheetH in [220, 370]", m.sheetPaneHeight(m.heightDp) in 220f..370f)
            assertNull("$label topPaneHeightDp", m.topPaneHeightDp)
            assertNull("$label bottomPaneHeightDp", m.bottomPaneHeightDp)
            assertNull("$label startPaneWidthDp", m.startPaneWidthDp)
            assertNull("$label endPaneWidthDp", m.endPaneWidthDp)
        }
        assertEquals(15f, m740.topHudExtraPadding, 0.01f)
        assertEquals(12f, m2160.topHudExtraPadding, 0.01f)
    }

    @Test
    fun biFoldTabletopHalfOpened_snapsSheetHeightToHinge() {
        val hinge = LayoutRect(left = 0f, top = 390f, right = 740f, bottom = 414f)
        val tabletop = AdaptiveLayoutMetrics(
            widthDp = 740f,
            heightDp = 800f,
            foldState = FoldState(
                posture = FoldPosture.HALF_OPENED_HORIZONTAL,
                hingeBounds = hinge,
                isSeparating = true,
            ),
        )

        assertTrue(tabletop.isTabletopMode)
        assertFalse(tabletop.isBookMode)
        assertEquals(hinge, tabletop.hingeBounds)
        assertEquals(390f, tabletop.topPaneHeightDp)
        assertEquals(386f, tabletop.bottomPaneHeightDp)
        assertNull(tabletop.startPaneWidthDp)
        assertNull(tabletop.endPaneWidthDp)
        // 390 is within [25%, 70%] of 800 (200..560) -> snaps exactly to hinge.top
        assertEquals(390f, tabletop.sheetPaneHeight(800f), 0.01f)

        // Hinge outside 25%..70% range falls back to normal fraction clamping.
        val extremeHinge = AdaptiveLayoutMetrics(
            widthDp = 740f,
            heightDp = 800f,
            foldState = FoldState(
                posture = FoldPosture.HALF_OPENED_HORIZONTAL,
                hingeBounds = LayoutRect(left = 0f, top = 120f, right = 740f, bottom = 140f),
                isSeparating = true,
            ),
        )
        assertTrue(extremeHinge.isTabletopMode)
        assertEquals(360f, extremeHinge.sheetPaneHeight(800f), 0.01f)

        // Empty hinge bounds do not activate tabletop mode.
        val emptyHinge = AdaptiveLayoutMetrics(
            widthDp = 740f,
            heightDp = 800f,
            foldState = FoldState(
                posture = FoldPosture.HALF_OPENED_HORIZONTAL,
                hingeBounds = LayoutRect(left = 0f, top = 390f, right = 740f, bottom = 390f),
            ),
        )
        assertFalse(emptyHinge.isTabletopMode)
        assertNull(emptyHinge.hingeBounds)
    }

    @Test
    fun biFoldBookHalfOpened_reportsLeftAndRightPaneWidths() {
        val hinge = LayoutRect(left = 392f, top = 0f, right = 416f, bottom = 740f)
        val book = AdaptiveLayoutMetrics(
            widthDp = 808f,
            heightDp = 740f,
            safeAreaInsets = LayoutInsets(top = 0f, bottom = 0f),
            foldState = FoldState(
                posture = FoldPosture.HALF_OPENED_VERTICAL,
                hingeBounds = hinge,
                isSeparating = true,
            ),
        )

        assertEquals(ViewportLayoutClass.SQUARE_EXPANDED, book.layoutClass)
        assertTrue(book.isInnerExpandedLandscape)
        assertTrue(book.isBookMode)
        assertFalse(book.isTabletopMode)
        assertEquals(392f, book.startPaneWidthDp)
        assertEquals(392f, book.endPaneWidthDp)
        assertNull(book.topPaneHeightDp)
        assertNull(book.bottomPaneHeightDp)
        assertEquals(3, book.homeColumnCount)
        assertEquals(10f, book.topHudExtraPadding, 0.01f)
        assertEquals(22f, book.waveformHeight, 0.01f)
        // Book mode does not hijack sheetPaneHeight with a vertical hinge.
        assertEquals(333f, book.sheetPaneHeight(740f), 0.01f)
    }

    // endregion

    // region Tablet / Tri-Fold Wide

    @Test
    fun tabletAndTriFoldWide_1280x800_and_1440x960_useSingleRowConsole() {
        val cases = listOf(
            "1280x800" to AdaptiveLayoutMetrics(
                widthDp = 1280f,
                heightDp = 800f,
                safeAreaInsets = LayoutInsets(top = 24f, bottom = 16f),
                isTabletDevice = true,
            ),
            "1440x960" to AdaptiveLayoutMetrics(
                widthDp = 1440f,
                heightDp = 960f,
                safeAreaInsets = LayoutInsets(top = 28f, bottom = 20f),
                isTabletDevice = true,
            ),
        )

        for ((label, m) in cases) {
            assertEquals("$label layoutClass", ViewportLayoutClass.TABLET_REGULAR, m.layoutClass)
            assertTrue("$label isWide", m.isWide)
            val expectSingleRow = m.widthDp >= 1360f
            assertEquals("$label isWideSingleRowConsole", expectSingleRow, m.isWideSingleRowConsole)
            assertEquals("$label isExpandedTwoRowConsole", !expectSingleRow, m.isExpandedTwoRowConsole)
            assertTrue("$label isHudSingleRow", m.isHudSingleRow)
            assertFalse("$label isTightSingleRowHud", m.isTightSingleRowHud)
            assertTrue("$label showBackButtonLabel", m.showBackButtonLabel)
            assertTrue("$label showInfoButtonLabel", m.showInfoButtonLabel)
            assertEquals("$label homeColumnCount", 3, m.homeColumnCount)
            assertEquals("$label homeMaxContentWidth", 1320f, m.homeMaxContentWidth)
            assertEquals("$label homeCoverHeight", 116f, m.homeCoverHeight, 0.01f)
            assertEquals("$label sheetPaneFraction", 0.46f, m.sheetPaneFraction, 0.001f)
            assertEquals("$label controlBarBottomPadding", 18f, m.controlBarBottomPadding, 0.01f)
        }

        // Console breakpoint boundary: 1359 vs 1360 (prevents 1280dp tablet clipping)
        val belowConsole = AdaptiveLayoutMetrics(widthDp = 1359f, heightDp = 800f)
        assertEquals(ViewportLayoutClass.TABLET_REGULAR, belowConsole.layoutClass)
        assertFalse(belowConsole.isWideSingleRowConsole)
        assertTrue(belowConsole.isExpandedTwoRowConsole)
        assertTrue(belowConsole.showBackButtonLabel)
        assertTrue(belowConsole.showInfoButtonLabel)

        val atConsole = AdaptiveLayoutMetrics(widthDp = 1360f, heightDp = 800f)
        assertTrue(atConsole.isWideSingleRowConsole)
        assertFalse(atConsole.isExpandedTwoRowConsole)
        assertTrue(atConsole.showInfoButtonLabel)

        val atInfoLabel = AdaptiveLayoutMetrics(widthDp = 1220f, heightDp = 800f)
        assertTrue(atInfoLabel.showInfoButtonLabel)
    }

    // endregion

    // region Cutout, Side Safe-Area & Top Breathing Space

    @Test
    fun topBreathingSpace_and_asymmetricCutoutAdjustments() {
        // top < 12dp: innerExpandedLandscape +10, compactLandscape +12, others +15
        val innerLandscapeNoTop = AdaptiveLayoutMetrics(
            widthDp = 760f,
            heightDp = 700f,
            safeAreaInsets = LayoutInsets(top = 0f, bottom = 0f),
        )
        assertTrue(innerLandscapeNoTop.needsTopBreathingSpace)
        assertEquals(10f, innerLandscapeNoTop.topHudExtraPadding, 0.01f)

        val phoneLandscapeNoTop = AdaptiveLayoutMetrics(
            widthDp = 852f,
            heightDp = 393f,
            safeAreaInsets = LayoutInsets(top = 4f, bottom = 16f, start = 48f, end = 0f),
        )
        assertTrue(phoneLandscapeNoTop.needsTopBreathingSpace)
        assertEquals(12f, phoneLandscapeNoTop.topHudExtraPadding, 0.01f)
        assertTrue(phoneLandscapeNoTop.hasLeftCutout)
        assertFalse(phoneLandscapeNoTop.hasRightCutout)
        assertTrue(phoneLandscapeNoTop.isAsymmetricSideCutout)
        // Left inset >= 24 caps HUD padding to <= 10; right inset = 0 enforces corner target (20).
        assertEquals(10f, phoneLandscapeNoTop.hudStartPadding, 0.01f)
        assertEquals(20f, phoneLandscapeNoTop.hudEndPadding, 0.01f)

        val portraitNoTop = AdaptiveLayoutMetrics(
            widthDp = 393f,
            heightDp = 852f,
            safeAreaInsets = LayoutInsets(top = 0f, bottom = 0f),
        )
        assertEquals(15f, portraitNoTop.topHudExtraPadding, 0.01f)
        assertEquals(20f, portraitNoTop.homeStartPadding, 0.01f)
        assertEquals(20f, portraitNoTop.homeEndPadding, 0.01f)
        assertEquals(16f, portraitNoTop.controlBarStartPadding, 0.01f)
        assertEquals(16f, portraitNoTop.controlBarEndPadding, 0.01f)

        // 12 <= top < 28: landscape/innerExpandedLandscape +8, others +12
        val landscapeMidTop = AdaptiveLayoutMetrics(
            widthDp = 852f,
            heightDp = 393f,
            safeAreaInsets = LayoutInsets(top = 20f, bottom = 0f, start = 0f, end = 48f),
        )
        assertTrue(landscapeMidTop.needsTopBreathingSpace)
        assertEquals(8f, landscapeMidTop.topHudExtraPadding, 0.01f)
        assertTrue(landscapeMidTop.hasRightCutout)
        assertFalse(landscapeMidTop.hasLeftCutout)
        assertEquals(10f, landscapeMidTop.hudEndPadding, 0.01f)
        assertEquals(20f, landscapeMidTop.hudStartPadding, 0.01f)

        val innerLandscapeMidTop = AdaptiveLayoutMetrics(
            widthDp = 760f,
            heightDp = 700f,
            safeAreaInsets = LayoutInsets(top = 18f, bottom = 0f),
        )
        assertEquals(8f, innerLandscapeMidTop.topHudExtraPadding, 0.01f)

        val portraitMidTop = AdaptiveLayoutMetrics(
            widthDp = 393f,
            heightDp = 852f,
            safeAreaInsets = LayoutInsets(top = 24f, bottom = 20f),
        )
        assertEquals(12f, portraitMidTop.topHudExtraPadding, 0.01f)

        // top >= 28: no extra breathing space required
        val tallTop = AdaptiveLayoutMetrics(
            widthDp = 393f,
            heightDp = 852f,
            safeAreaInsets = LayoutInsets(top = 28f, bottom = 34f),
        )
        assertFalse(tallTop.needsTopBreathingSpace)
        assertEquals(0f, tallTop.topHudExtraPadding, 0.01f)
        assertNotNull(tallTop.hudTopPadding)
        assertEquals(4.5f, tallTop.hudTopPadding, 0.01f)
        assertEquals(6f, tallTop.homeTopPadding, 0.01f)
    }

    @Test
    fun symmetricInsetsWithin8dp_areNotFlaggedAsAsymmetricCutout() {
        val symmetric = AdaptiveLayoutMetrics(
            widthDp = 852f,
            heightDp = 393f,
            safeAreaInsets = LayoutInsets(start = 24f, end = 32f),
        )
        assertFalse(symmetric.isAsymmetricSideCutout)

        val asymmetric = AdaptiveLayoutMetrics(
            widthDp = 852f,
            heightDp = 393f,
            safeAreaInsets = LayoutInsets(start = 24f, end = 33f),
        )
        assertTrue(asymmetric.isAsymmetricSideCutout)
        assertTrue(asymmetric.hasRightCutout)
    }

    // endregion
}
