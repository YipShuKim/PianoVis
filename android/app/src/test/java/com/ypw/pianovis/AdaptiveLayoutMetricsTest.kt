package com.ypw.pianovis

import com.ypw.pianovis.app.AdaptiveLayoutMetrics
import com.ypw.pianovis.app.AppLanguage
import com.ypw.pianovis.app.AppStrings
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

class AdaptiveLayoutMetricsTest {

    @Test
    fun straightPhonePortrait_usesSingleColumnCompactLayout() {
        val metrics = AdaptiveLayoutMetrics(
            widthDp = 390f,
            heightDp = 844f,
            safeAreaInsets = LayoutInsets(top = 47f, bottom = 34f),
        )

        assertEquals(ViewportLayoutClass.COMPACT_PORTRAIT, metrics.layoutClass)
        assertEquals(1, metrics.homeColumnCount)
        assertFalse(metrics.isCompactTwoColumn)
        assertFalse(metrics.isHudSingleRow)
        assertTrue(metrics.isCompactWidth)
        assertFalse(metrics.isCompactHeight)
        assertEquals(104f, metrics.homeCoverHeight, 0.01f)
        assertEquals(8f, metrics.controlBarBottomPadding, 0.01f)
        assertEquals(0f, metrics.topHudExtraPadding, 0.01f)
        assertEquals(350f, metrics.sheetPaneHeight(844f), 0.01f)
    }

    @Test
    fun widePhonePortrait16By10_usesCompactTwoColumnGrid() {
        val puraXStyle = AdaptiveLayoutMetrics(
            widthDp = 430f,
            heightDp = 688f,
            safeAreaInsets = LayoutInsets(top = 24f, bottom = 16f),
        )
        assertEquals(ViewportLayoutClass.WIDE_PHONE_PORTRAIT, puraXStyle.layoutClass)
        assertEquals(2, puraXStyle.homeColumnCount)
        assertTrue(puraXStyle.isCompactTwoColumn)
        assertTrue(puraXStyle.isCompactGridCard)
        assertFalse(puraXStyle.isHudSingleRow)
        assertEquals(76f, puraXStyle.homeCoverHeight, 0.01f)
        assertEquals(10f, puraXStyle.homeGridSpacing, 0.01f)
        assertEquals(14f, puraXStyle.homeHorizontalPadding, 0.01f)
        assertEquals(12f, puraXStyle.topHudExtraPadding, 0.01f)

        val wide460 = AdaptiveLayoutMetrics(
            widthDp = 460f,
            heightDp = 920f,
            safeAreaInsets = LayoutInsets(top = 32f, bottom = 20f),
        )
        assertEquals(ViewportLayoutClass.WIDE_PHONE_PORTRAIT, wide460.layoutClass)
        assertEquals(2, wide460.homeColumnCount)
        assertTrue(wide460.isCompactTwoColumn)
    }

    @Test
    fun compactLandscape_usesTwoRowConsoleAndLandscapeColumns() {
        val metrics = AdaptiveLayoutMetrics(
            widthDp = 844f,
            heightDp = 390f,
            safeAreaInsets = LayoutInsets(top = 0f, bottom = 21f, start = 47f, end = 47f),
        )

        assertEquals(ViewportLayoutClass.COMPACT_LANDSCAPE, metrics.layoutClass)
        assertTrue(metrics.isCompactHeight)
        assertTrue(metrics.isLandscape)
        assertTrue(metrics.isHudSingleRow)
        assertTrue(metrics.isTightSingleRowHud)
        assertTrue(metrics.isExpandedTwoRowConsole)
        assertFalse(metrics.isWideSingleRowConsole)
        assertEquals(3, metrics.homeColumnCount)
        assertEquals(12f, metrics.topHudExtraPadding, 0.01f)
        assertEquals(4f, metrics.controlBarBottomPadding, 0.01f)
        assertEquals(20f, metrics.waveformHeight, 0.01f)
        assertEquals(144.3f, metrics.sheetPaneHeight(390f), 0.1f)

        val narrowLandscape = AdaptiveLayoutMetrics(widthDp = 540f, heightDp = 360f)
        assertEquals(ViewportLayoutClass.COMPACT_LANDSCAPE, narrowLandscape.layoutClass)
        assertFalse(narrowLandscape.isHudSingleRow)
        assertEquals(2, narrowLandscape.homeColumnCount)
    }

    @Test
    fun biFoldSquareExpanded_handlesTopBreathingAndFoldHingeSplit() {
        val flatInner = AdaptiveLayoutMetrics(
            widthDp = 717f,
            heightDp = 760f,
            safeAreaInsets = LayoutInsets(top = 0f, bottom = 0f),
            foldState = FoldState(posture = FoldPosture.FLAT),
        )

        assertEquals(ViewportLayoutClass.SQUARE_EXPANDED, flatInner.layoutClass)
        assertTrue(flatInner.isInnerExpanded)
        assertTrue(flatInner.isHudSingleRow)
        assertTrue(flatInner.needsTopBreathingSpace)
        assertEquals(15f, flatInner.topHudExtraPadding, 0.01f)
        assertEquals(2, flatInner.homeColumnCount)
        assertFalse(flatInner.isTabletopMode)
        assertFalse(flatInner.isBookMode)

        val tabletopInner = AdaptiveLayoutMetrics(
            widthDp = 760f,
            heightDp = 717f,
            foldState = FoldState(
                posture = FoldPosture.HALF_OPENED_HORIZONTAL,
                hingeBounds = LayoutRect(left = 0f, top = 346f, right = 760f, bottom = 370f),
                isSeparating = true,
            ),
        )
        assertEquals(ViewportLayoutClass.SQUARE_EXPANDED, tabletopInner.layoutClass)
        assertTrue(tabletopInner.isInnerExpandedLandscape)
        assertEquals(3, tabletopInner.homeColumnCount)
        assertTrue(tabletopInner.isTabletopMode)
        assertEquals(346f, tabletopInner.topPaneHeightDp)
        assertEquals(347f, tabletopInner.bottomPaneHeightDp)
        assertEquals(346f, tabletopInner.sheetPaneHeight(717f), 0.01f)
        assertEquals(298f, tabletopInner.sheetPaneHeight(600f, stageTopDp = 48f), 0.01f)

        val bookInner = AdaptiveLayoutMetrics(
            widthDp = 760f,
            heightDp = 717f,
            foldState = FoldState(
                posture = FoldPosture.HALF_OPENED_VERTICAL,
                hingeBounds = LayoutRect(left = 368f, top = 0f, right = 392f, bottom = 717f),
                isSeparating = true,
            ),
        )
        assertTrue(bookInner.isBookMode)
        assertFalse(bookInner.isTabletopMode)
        assertEquals(368f, bookInner.startPaneWidthDp)
        assertEquals(368f, bookInner.endPaneWidthDp)
        assertNull(bookInner.topPaneHeightDp)
    }

    @Test
    fun tabletAndTriFoldWide_usesSingleRowConsoleAndMaxContentWidth() {
        val wideLandscape = AdaptiveLayoutMetrics(
            widthDp = 1280f,
            heightDp = 800f,
            safeAreaInsets = LayoutInsets(top = 24f, bottom = 16f),
            isTabletDevice = true,
        )

        assertEquals(ViewportLayoutClass.TABLET_REGULAR, wideLandscape.layoutClass)
        assertTrue(wideLandscape.isWide)
        assertFalse(wideLandscape.isWideSingleRowConsole)
        assertTrue(wideLandscape.isExpandedTwoRowConsole)
        assertTrue(wideLandscape.showBackButtonLabel)
        assertTrue(wideLandscape.showInfoButtonLabel)
        assertEquals(3, wideLandscape.homeColumnCount)
        assertEquals(1320f, wideLandscape.homeMaxContentWidth)
        assertEquals(116f, wideLandscape.homeCoverHeight, 0.01f)
        assertEquals(368f, wideLandscape.sheetPaneHeight(800f), 0.01f)

        val extraWide = AdaptiveLayoutMetrics(
            widthDp = 1440f,
            heightDp = 960f,
            safeAreaInsets = LayoutInsets(top = 24f, bottom = 16f),
            isTabletDevice = true,
        )
        assertTrue(extraWide.isWideSingleRowConsole)
        assertFalse(extraWide.isExpandedTwoRowConsole)

        val tabletPortrait = AdaptiveLayoutMetrics(
            widthDp = 1024f,
            heightDp = 1366f,
            safeAreaInsets = LayoutInsets(top = 24f, bottom = 20f),
            isTabletDevice = true,
        )
        assertEquals(ViewportLayoutClass.TABLET_REGULAR, tabletPortrait.layoutClass)
        assertTrue(tabletPortrait.isWide)
        assertFalse(tabletPortrait.isWideSingleRowConsole)
        assertTrue(tabletPortrait.isExpandedTwoRowConsole)
        assertNotNull(tabletPortrait.homeMaxContentWidth)
    }

    @Test
    fun appLanguage_normalizesEightLocalesAndParsesNestedJson() {
        assertEquals(8, AppLanguage.entries.size)
        assertEquals(AppLanguage.TRADITIONAL_CHINESE, AppLanguage.normalize("zh_TW"))
        assertEquals(AppLanguage.TRADITIONAL_CHINESE, AppLanguage.normalize("zh-HK"))
        assertEquals(AppLanguage.SIMPLIFIED_CHINESE, AppLanguage.normalize("zh-CN"))
        assertEquals(AppLanguage.JAPANESE, AppLanguage.normalize("ja-JP"))
        assertEquals(AppLanguage.ENGLISH, AppLanguage.detect(listOf("pt-BR")))

        val strings = AppStrings.fromJson(
            language = AppLanguage.SIMPLIFIED_CHINESE,
            json = """
                {
                  "ui": {
                    "home": {
                      "playCountBadge": "{count} \u6b21\u6f14\u594f",
                      "playCountBadge.one": "{count} \u6b21"
                    }
                  }
                }
            """.trimIndent(),
            fallbackJson = """{"fallback.only":"English Value"}""",
        )
        assertEquals("1 次", strings.text("ui.home.playCountBadge", mapOf("count" to "1")))
        assertEquals("5 次演奏", strings.text("ui.home.playCountBadge", mapOf("count" to "5")))
        assertEquals("English Value", strings.text("fallback.only"))
    }
}
