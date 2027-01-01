package com.ypw.pianovis

import androidx.compose.ui.graphics.Color
import com.ypw.pianovis.app.PianoTheme
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

class ThemeContrastTest {

    private fun linearize(channel: Float): Double {
        val c = channel.toDouble().coerceIn(0.0, 1.0)
        return if (c <= 0.04045) c / 12.92 else ((c + 0.055) / 1.055).pow(2.4)
    }

    private fun relativeLuminance(color: Color): Double =
        0.2126 * linearize(color.red) +
            0.7152 * linearize(color.green) +
            0.0722 * linearize(color.blue)

    private fun compositeOver(foreground: Color, background: Color): Color {
        val a = foreground.alpha.coerceIn(0f, 1f)
        return Color(
            red = foreground.red * a + background.red * (1f - a),
            green = foreground.green * a + background.green * (1f - a),
            blue = foreground.blue * a + background.blue * (1f - a),
            alpha = 1f,
        )
    }

    private fun contrastRatio(foreground: Color, background: Color): Double {
        val fg = if (foreground.alpha < 1f) compositeOver(foreground, background) else foreground
        val l1 = relativeLuminance(fg)
        val l2 = relativeLuminance(background)
        val lighter = max(l1, l2)
        val darker = min(l1, l2)
        return (lighter + 0.05) / (darker + 0.05)
    }

    private fun assertContrastAtLeast(label: String, fg: Color, bg: Color, minRatio: Double = 4.5) {
        val ratio = contrastRatio(fg, bg)
        assertTrue(
            "$label contrast=${"%.2f".format(ratio)}:1 (expected >= ${"%.2f".format(minRatio)}:1)",
            ratio >= minRatio,
        )
    }

    @Test
    fun darkThemeTextAndAccentsMeetWcagAA() {
        val t = PianoTheme.Dark
        val surfaceOverBg = compositeOver(t.surface, t.background)
        val surfaceStrongOverBg = compositeOver(t.surfaceStrong, t.background)

        val backgrounds = listOf(
            "background" to t.background,
            "backgroundElevated" to t.backgroundElevated,
            "cardBackground" to t.cardBackground,
            "surface(composited)" to surfaceOverBg,
            "surfaceStrong(composited)" to surfaceStrongOverBg,
        )

        for ((bgName, bg) in backgrounds) {
            assertContrastAtLeast("Dark.textPrimary on $bgName", t.textPrimary, bg)
            assertContrastAtLeast("Dark.textSecondary on $bgName", t.textSecondary, bg)
            assertContrastAtLeast("Dark.textMuted on $bgName", t.textMuted, bg)
            assertContrastAtLeast("Dark.gold on $bgName", t.gold, bg)
            assertContrastAtLeast("Dark.goldBright on $bgName", t.goldBright, bg)
            assertContrastAtLeast("Dark.rightHand on $bgName", t.rightHand, bg)
            assertContrastAtLeast("Dark.leftHand on $bgName", t.leftHand, bg)
            assertContrastAtLeast("Dark.emerald on $bgName", t.emerald, bg)
            assertContrastAtLeast("Dark.rose on $bgName", t.rose, bg)
        }

        // Solid gold selection button uses dark text (#18120A) over gold.
        assertContrastAtLeast("Dark onPrimary on gold", Color(0xFF18120A), t.gold)
        assertContrastAtLeast("Dark onPrimary on goldBright", Color(0xFF18120A), t.goldBright)
    }

    @Test
    fun lightThemeTextAndAccentsMeetWcagAA() {
        val t = PianoTheme.Light
        val surfaceOverBg = compositeOver(t.surface, t.background)
        val surfaceStrongOverBg = compositeOver(t.surfaceStrong, t.background)

        val backgrounds = listOf(
            "background" to t.background,
            "backgroundElevated" to t.backgroundElevated,
            "cardBackground" to t.cardBackground,
            "surface(composited)" to surfaceOverBg,
            "surfaceStrong(composited)" to surfaceStrongOverBg,
        )

        for ((bgName, bg) in backgrounds) {
            assertContrastAtLeast("Light.textPrimary on $bgName", t.textPrimary, bg)
            assertContrastAtLeast("Light.textSecondary on $bgName", t.textSecondary, bg)
            assertContrastAtLeast("Light.textMuted on $bgName", t.textMuted, bg)
            assertContrastAtLeast("Light.gold on $bgName", t.gold, bg)
            assertContrastAtLeast("Light.goldBright on $bgName", t.goldBright, bg)
            assertContrastAtLeast("Light.rightHandBright on $bgName", t.rightHandBright, bg)
            assertContrastAtLeast("Light.leftHandBright on $bgName", t.leftHandBright, bg)
            assertContrastAtLeast("Light.emerald on $bgName", t.emerald, bg)
            assertContrastAtLeast("Light.rose on $bgName", t.rose, bg)
        }

        // Solid gold selection button in light theme keeps light text on dark gold.
        assertContrastAtLeast("Light onPrimary on gold", Color(0xFFFFFDF8), t.gold)
        assertContrastAtLeast("Light onPrimary on goldBright", Color(0xFFFFFDF8), t.goldBright)
    }

    @Test
    fun unplayedWaveformRemainsVisibleAcrossBothConsoleGradients() {
        for (theme in listOf(PianoTheme.Dark, PianoTheme.Light)) {
            val backgrounds = if (theme.isDark) {
                listOf(Color(0xFF10141E), Color(0xFF090C12))
            } else {
                listOf(Color(0xFFFAF6EE), Color(0xFFEFE8DA))
            }
            val overlay = if (theme.isDark) Color.White.copy(alpha = 0.04f) else Color.Black.copy(alpha = 0.045f)
            for (background in backgrounds) {
                assertContrastAtLeast(
                    "Unplayed waveform dark=${theme.isDark}",
                    theme.textMuted,
                    compositeOver(overlay, background),
                    minRatio = 3.0,
                )
            }
        }
    }

    @Test
    fun sheetMusicLightParchmentAndDarkSlatePalettesMeetWcagAA() {
        // Theme sheet paper tokens (both Dark and Light themes default to warm parchment).
        for (t in listOf(PianoTheme.Dark, PianoTheme.Light)) {
            val name = if (t.isDark) "Dark" else "Light"
            assertContrastAtLeast("$name.ink on paperBackground", t.ink, t.paperBackground)
            assertContrastAtLeast("$name.inkMuted on paperBackground", t.inkMuted, t.paperBackground)
            assertContrastAtLeast("$name.ink on paperEdge", t.ink, t.paperEdge)
            assertContrastAtLeast("$name.inkMuted on paperEdge", t.inkMuted, t.paperEdge)
        }

        // Light parchment spec palette (MOBILE_PARITY_SPEC.md section 4).
        val parchmentBg = Color(0xFFFAF7F0)
        assertContrastAtLeast("Spec parchment ink", Color(0xFF1C1D22), parchmentBg)
        assertContrastAtLeast("Spec parchment secondary ink", Color(0xFF5A5D68), parchmentBg)
        assertContrastAtLeast("Spec parchment crossHand (#9333EA)", Color(0xFF9333EA), parchmentBg)

        // Dark slate sheet palette (MOBILE_PARITY_SPEC.md section 4).
        val darkSlateBounds = listOf(
            "darkSlate(#11151E)" to Color(0xFF11151E),
            "darkSlate(#141822)" to Color(0xFF141822),
        )
        for ((bgName, bg) in darkSlateBounds) {
            assertContrastAtLeast("Spec dark sheet primary ink on $bgName", Color(0xFFF2ECE0), bg)
            assertContrastAtLeast("Spec dark sheet secondary text on $bgName", Color(0xFFB4BAC7), bg)
            assertContrastAtLeast("Spec dark sheet RH highlight on $bgName", Color(0xFFFBBF24), bg)
            assertContrastAtLeast("Spec dark sheet LH highlight on $bgName", Color(0xFF38BDF8), bg)
            assertContrastAtLeast("Spec dark sheet handShift on $bgName", Color(0xFF2DD4BF), bg)
            assertContrastAtLeast("Spec dark sheet crossHand on $bgName", Color(0xFFC084FC), bg)
        }
    }
}
