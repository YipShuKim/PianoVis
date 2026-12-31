package com.ypw.pianovis

import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.union
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import com.ypw.pianovis.app.AdaptiveLayoutMetrics
import com.ypw.pianovis.app.LayoutInsets
import com.ypw.pianovis.ui.contentInsets
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ContentInsetsTest {
    @Test
    fun threeButtonAndTaskbarClearanceUsesLargestInsetWithoutAddingOverlappingBars() {
        for (densityScale in listOf(1f, 2f, 2.625f)) {
            val density = Density(densityScale)
            for (barDp in listOf(24, 48, 56, 72)) {
                val pixels = (barDp * densityScale).toInt()
                val nav = WindowInsets(bottom = pixels)
                for (safeBottom in listOf(0, pixels)) {
                    for (tappableBottom in listOf(0, pixels + 8)) {
                        val insets = contentInsets(
                            WindowInsets(top = 24, bottom = safeBottom), nav,
                            WindowInsets(bottom = tappableBottom),
                        )
                        val clearancePx = insets.getBottom(density)
                        assertEquals(maxOf(pixels, tappableBottom), clearancePx)
                        for ((width, height) in listOf(393f to 852f, 914f to 411f, 800f to 840f, 1280f to 800f)) {
                            val metrics = AdaptiveLayoutMetrics(width, height, LayoutInsets(bottom = clearancePx / densityScale))
                            val waveformClearance = clearancePx + metrics.controlBarBottomPadding * densityScale
                            assertTrue(waveformClearance >= pixels)
                            assertTrue(metrics.controlBarBottomPadding in 4f..10f)
                        }
                    }
                }
            }
        }
    }

    @Test
    fun safeDrawingPreservesStatusCutoutAndImeOnAllEdges() {
        val density = Density(1f)
        val systemBars = WindowInsets(top = 24, right = 48, bottom = 56)
        val cutout = WindowInsets(left = 44, top = 32)
        val ime = WindowInsets(bottom = 280)
        val safeDrawing = systemBars.union(cutout).union(ime)
        val result = contentInsets(safeDrawing, systemBars, WindowInsets(bottom = 72))
        for (direction in LayoutDirection.entries) {
            assertEquals(44, result.getLeft(density, direction))
            assertEquals(48, result.getRight(density, direction))
        }
        assertEquals(32, result.getTop(density))
        assertEquals(280, result.getBottom(density))
        val keyboardHidden = contentInsets(systemBars.union(cutout), systemBars, WindowInsets(bottom = 72))
        assertEquals(72, keyboardHidden.getBottom(density))
        val curvedEdges = contentInsets(
            WindowInsets(0, 0, 0, 0), WindowInsets(0, 0, 0, 0), WindowInsets(0, 0, 0, 0),
            WindowInsets(left = 8, right = 10),
        )
        assertEquals(8, curvedEdges.getLeft(density, LayoutDirection.Ltr))
        assertEquals(10, curvedEdges.getRight(density, LayoutDirection.Ltr))
    }
}
