package com.ypw.pianovis.app

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp

@Immutable
data class PianoTheme(
    val isDark: Boolean,
    // Backgrounds
    val background: Color,
    val backgroundElevated: Color,
    val surface: Color,
    val surfaceStrong: Color,
    val surfaceHover: Color,
    val cardBackground: Color,
    // Borders
    val borderHairline: Color,
    val borderSubtle: Color,
    val borderGold: Color,
    // Text
    val textPrimary: Color,
    val textSecondary: Color,
    val textMuted: Color,
    // Accents
    val gold: Color,
    val goldBright: Color,
    val goldSoft: Color,
    val rightHand: Color,
    val rightHandBright: Color,
    val rightHandSoft: Color,
    val leftHand: Color,
    val leftHandBright: Color,
    val leftHandSoft: Color,
    val emerald: Color,
    val rose: Color,
    // Sheet music paper
    val paperBackground: Color,
    val paperEdge: Color,
    val ink: Color,
    val inkMuted: Color,
) {
    val pageGradient: Brush
        get() = if (isDark) {
            Brush.verticalGradient(
                colors = listOf(
                    Color(0xFF090C13),
                    Color(0xFF080A0F),
                    Color(0xFF07090D),
                )
            )
        } else {
            Brush.verticalGradient(
                colors = listOf(
                    Color(0xFFFBF8F1),
                    Color(0xFFF4EFE4),
                    Color(0xFFECE5D6),
                )
            )
        }

    companion object {
        val Dark = PianoTheme(
            isDark = true,
            background = Color(0xFF080A0F),
            backgroundElevated = Color(0xFF121621),
            surface = Color(red = 13f / 255f, green = 16f / 255f, blue = 24f / 255f, alpha = 0.78f),
            surfaceStrong = Color(red = 11f / 255f, green = 14f / 255f, blue = 21f / 255f, alpha = 0.94f),
            surfaceHover = Color.White.copy(alpha = 0.08f),
            cardBackground = Color(0xFF10141F),
            borderHairline = Color.White.copy(alpha = 0.10f),
            borderSubtle = Color.White.copy(alpha = 0.06f),
            borderGold = Color(0xFFD4AF5A).copy(alpha = 0.40f),
            textPrimary = Color(0xFFF6F2E9),
            textSecondary = Color(0xFFD5CFC3),
            textMuted = Color(0xFF8F98A8),
            gold = Color(0xFFD4AF5A),
            goldBright = Color(0xFFF5C85B),
            goldSoft = Color(0xFFD4AF5A).copy(alpha = 0.15f),
            rightHand = Color(0xFFF59E0B),
            rightHandBright = Color(0xFFFCD34D),
            rightHandSoft = Color(0xFFF59E0B).copy(alpha = 0.16f),
            leftHand = Color(0xFF38BDF8),
            leftHandBright = Color(0xFF7DD3FC),
            leftHandSoft = Color(0xFF38BDF8).copy(alpha = 0.16f),
            emerald = Color(0xFF34D399),
            rose = Color(0xFFFB7185),
            paperBackground = Color(0xFFF8F4EB),
            paperEdge = Color(0xFFE9E1CF),
            ink = Color(0xFF1C1D22),
            inkMuted = Color(0xFF5A5D68),
        )

        val Light = PianoTheme(
            isDark = false,
            background = Color(0xFFF6F1E7),
            backgroundElevated = Color(0xFFFFFFFF),
            surface = Color(red = 252f / 255f, green = 249f / 255f, blue = 242f / 255f, alpha = 0.86f),
            surfaceStrong = Color(red = 255f / 255f, green = 252f / 255f, blue = 246f / 255f, alpha = 0.96f),
            surfaceHover = Color(0xFF1C1A16).copy(alpha = 0.06f),
            cardBackground = Color(0xFFFFFDF8),
            borderHairline = Color(0xFF2A2318).copy(alpha = 0.11f),
            borderSubtle = Color(0xFF2A2318).copy(alpha = 0.06f),
            borderGold = Color(0xFFB88E2F).copy(alpha = 0.44f),
            textPrimary = Color(0xFF1B1813),
            textSecondary = Color(0xFF4A4338),
            textMuted = Color(0xFF665D50),
            gold = Color(0xFF805813),
            goldBright = Color(0xFF714905),
            goldSoft = Color(0xFFB08629).copy(alpha = 0.13f),
            rightHand = Color(0xFFD97706),
            rightHandBright = Color(0xFF893D04),
            rightHandSoft = Color(0xFFD97706).copy(alpha = 0.14f),
            leftHand = Color(0xFF0284C7),
            leftHandBright = Color(0xFF005682),
            leftHandSoft = Color(0xFF0284C7).copy(alpha = 0.14f),
            emerald = Color(0xFF006447),
            rose = Color(0xFFB9133B),
            paperBackground = Color(0xFFFBF8F1),
            paperEdge = Color(0xFFE4DBC8),
            ink = Color(0xFF1C1D22),
            inkMuted = Color(0xFF5A5D68),
        )

        /** Solid selection buttons always keep dark text over bright gold in both themes. */
        val selectionGradient: Brush = Brush.linearGradient(
            colors = listOf(Dark.goldBright, Dark.gold)
        )

        fun forDarkMode(isDark: Boolean): PianoTheme = if (isDark) Dark else Light
    }
}

val LocalPianoTheme = staticCompositionLocalOf { PianoTheme.Dark }

@Composable
fun PianoVisTheme(
    darkTheme: Boolean = true,
    content: @Composable () -> Unit,
) {
    val theme = PianoTheme.forDarkMode(darkTheme)
    val colorScheme = if (darkTheme) {
        darkColorScheme(
            primary = theme.gold,
            onPrimary = Color(0xFF18120A),
            secondary = theme.leftHand,
            tertiary = theme.rightHand,
            background = theme.background,
            onBackground = theme.textPrimary,
            surface = theme.cardBackground,
            onSurface = theme.textPrimary,
            surfaceVariant = theme.backgroundElevated,
            onSurfaceVariant = theme.textSecondary,
            outline = theme.borderHairline,
            error = theme.rose,
        )
    } else {
        lightColorScheme(
            primary = theme.gold,
            onPrimary = Color(0xFFFFFDF8),
            secondary = theme.leftHand,
            tertiary = theme.rightHand,
            background = theme.background,
            onBackground = theme.textPrimary,
            surface = theme.cardBackground,
            onSurface = theme.textPrimary,
            surfaceVariant = theme.backgroundElevated,
            onSurfaceVariant = theme.textSecondary,
            outline = theme.borderHairline,
            error = theme.rose,
        )
    }

    CompositionLocalProvider(LocalPianoTheme provides theme) {
        MaterialTheme(
            colorScheme = colorScheme,
            content = content,
        )
    }
}

object PianoFont {
    fun display(size: TextUnit, weight: FontWeight = FontWeight.Bold): TextStyle = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = weight,
        fontSize = size,
    )

    fun body(size: TextUnit, weight: FontWeight = FontWeight.Normal): TextStyle = TextStyle(
        fontFamily = FontFamily.Default,
        fontWeight = weight,
        fontSize = size,
    )

    fun mono(size: TextUnit, weight: FontWeight = FontWeight.Medium): TextStyle = TextStyle(
        fontFamily = FontFamily.Monospace,
        fontWeight = weight,
        fontSize = size,
        fontFeatureSettings = "tnum",
    )
}

fun Modifier.glassCard(
    theme: PianoTheme,
    cornerRadius: Dp = 16.dp,
    goldBorder: Boolean = false,
): Modifier {
    val shape = RoundedCornerShape(cornerRadius)
    return this
        .shadow(
            elevation = if (theme.isDark) 10.dp else 5.dp,
            shape = shape,
            ambientColor = Color.Black.copy(alpha = if (theme.isDark) 0.36f else 0.08f),
            spotColor = Color.Black.copy(alpha = if (theme.isDark) 0.36f else 0.08f),
        )
        .clip(shape)
        .background(theme.surface, shape)
        .border(
            width = 1.dp,
            color = if (goldBorder) theme.borderGold else theme.borderHairline,
            shape = shape,
        )
}

fun Modifier.glassCapsule(
    theme: PianoTheme,
    active: Boolean = false,
): Modifier = this
    .clip(CircleShape)
    .background(if (active) theme.goldSoft else theme.surface, CircleShape)
    .border(
        width = 1.dp,
        color = if (active) theme.borderGold else theme.borderHairline,
        shape = CircleShape,
    )
