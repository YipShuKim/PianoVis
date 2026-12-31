package com.ypw.pianovis

import com.ypw.pianovis.ui.consoleSliderFraction
import org.junit.Assert.assertEquals
import org.junit.Test

class ConsoleSliderTest {
    @Test
    fun visibleTrackEndpointsAndMidpointMatchInputAcrossWidthsAndDensities() {
        for (density in listOf(1f, 2f, 2.625f, 3.5f)) {
            for (widthDp in listOf(42f, 46f, 68f, 86f, 96f)) {
                val width = widthDp * density
                val radius = 5.5f * density
                assertEquals(0f, consoleSliderFraction(radius, width, radius), 0.0001f)
                assertEquals(0.5f, consoleSliderFraction(width / 2f, width, radius), 0.0001f)
                assertEquals(1f, consoleSliderFraction(width - radius, width, radius), 0.0001f)
                assertEquals(0f, consoleSliderFraction(-20f, width, radius), 0f)
                assertEquals(1f, consoleSliderFraction(width + 20f, width, radius), 0f)
            }
        }
    }
}
