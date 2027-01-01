package com.ypw.pianovis.ui

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ypw.pianovis.app.LocalAppStrings
import com.ypw.pianovis.app.LocalPianoTheme
import com.ypw.pianovis.app.PianoFont

/**
 * Framed brass 3-pedal lyre widget matching iOS `PedalLyreView`:
 * passive Una Corda + Sostenuto slots, interactive press-and-hold Sustain pedal.
 */
@Composable
fun PedalLyreView(
    pedalActive: Boolean,
    onManualPedalChange: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
    compact: Boolean = false,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    var isPressed by remember { mutableStateOf(false) }
    val effectiveActive = pedalActive || isPressed
    val currentOnManualPedalChange by rememberUpdatedState(onManualPedalChange)

    DisposableEffect(Unit) {
        onDispose {
            if (isPressed) {
                isPressed = false
                currentOnManualPedalChange(false)
            }
        }
    }

    val shape = RoundedCornerShape(9.dp)
    val bgBrush = Brush.verticalGradient(
        colors = if (theme.isDark) {
            listOf(Color(0xFF161410).copy(alpha = 0.96f), Color(0xFF09090B).copy(alpha = 0.98f))
        } else {
            listOf(Color(0xFFF8F3E8).copy(alpha = 0.96f), Color(0xFFEDE5D5).copy(alpha = 0.98f))
        }
    )
    val borderColor = if (effectiveActive) {
        if (theme.isDark) Color(0xFFF5C85B).copy(alpha = 0.70f) else Color(0xFFC69322).copy(alpha = 0.74f)
    } else {
        if (theme.isDark) Color(0xFFD4AF5A).copy(alpha = 0.28f) else Color(0xFFB89B62).copy(alpha = 0.36f)
    }
    val lyreAria = strings.text("ui.pedalWidget.ariaLabel")
    val sustainAria = strings.text("ui.common.sustainPedal")

    Row(
        modifier = modifier
            .heightIn(min = if (compact) 26.dp else 34.dp)
            .clip(shape)
            .background(bgBrush, shape)
            .border(if (effectiveActive) 1.dp else 0.8.dp, borderColor, shape)
            .padding(horizontal = if (compact) 5.dp else 6.dp, vertical = if (compact) 1.dp else 2.dp)
            .semantics { contentDescription = lyreAria }
            .testTag("pedalLyre"),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(if (compact) 3.dp else 4.dp),
    ) {
        PassivePedalSlot(
            label = strings.text("native.pedal.unaCorda"),
            compact = compact,
            isDark = theme.isDark,
        )
        PassivePedalSlot(
            label = strings.text("native.pedal.sostenuto"),
            compact = compact,
            isDark = theme.isDark,
        )
        SustainPedalSlot(
            label = strings.text("native.pedal.sustain"),
            compact = compact,
            isDark = theme.isDark,
            active = effectiveActive,
            accessibilityLabel = sustainAria,
            onPressChanged = { pressed ->
                if (isPressed != pressed) {
                    isPressed = pressed
                    currentOnManualPedalChange(pressed)
                }
            },
        )
    }
}

@Composable
private fun PassivePedalSlot(
    label: String,
    compact: Boolean,
    isDark: Boolean,
) {
    Column(
        modifier = Modifier
            .widthIn(min = if (compact) 24.dp else 28.dp)
            .padding(horizontal = 2.dp)
            .alpha(if (isDark) 0.76f else 0.88f),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(1.dp),
    ) {
        BrassPedalLever(depressed = false, glowing = false, compact = compact)
        Text(
            text = label,
            style = PianoFont.body(if (compact) 8.sp else 8.5.sp, FontWeight.SemiBold),
            color = if (isDark) Color(0xFFCABA8E).copy(alpha = 0.72f) else Color(0xFF6B5A3E).copy(alpha = 0.85f),
            maxLines = 1,
        )
    }
}

@Composable
private fun SustainPedalSlot(
    label: String,
    compact: Boolean,
    isDark: Boolean,
    active: Boolean,
    accessibilityLabel: String,
    onPressChanged: (Boolean) -> Unit,
) {
    val currentOnPressChanged by rememberUpdatedState(onPressChanged)
    val slotShape = RoundedCornerShape(6.dp)
    val bg = if (active) {
        Color(if (isDark) 0xFFF59E0B else 0xFFD4AF5A).copy(alpha = 0.22f)
    } else {
        Color.Transparent
    }
    val stroke = if (active) {
        Color(if (isDark) 0xFFFBBF24 else 0xFFC69322).copy(alpha = 0.68f)
    } else {
        Color.Transparent
    }
    val textColor = when {
        isDark && active -> Color(0xFFFDE68A)
        isDark -> Color(0xFFEBD494).copy(alpha = 0.92f)
        active -> Color(0xFF8C5E08)
        else -> Color(0xFF564324)
    }

    Column(
        modifier = Modifier
            .widthIn(min = if (compact) 28.dp else 32.dp)
            .clip(slotShape)
            .background(bg, slotShape)
            .border(0.8.dp, stroke, slotShape)
            .padding(horizontal = 3.dp, vertical = if (compact) 0.dp else 1.dp)
            .pointerInput(Unit) {
                detectTapGestures(
                    onPress = {
                        currentOnPressChanged(true)
                        try {
                            awaitRelease()
                        } finally {
                            currentOnPressChanged(false)
                        }
                    }
                )
            }
            .semantics { contentDescription = accessibilityLabel }
            .testTag("pedalLyre.sustain"),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(1.dp),
    ) {
        BrassPedalLever(depressed = active, glowing = active, compact = compact)
        Text(
            text = label,
            style = PianoFont.body(
                size = if (compact) 8.sp else 8.5.sp,
                weight = if (active) FontWeight.Bold else FontWeight.SemiBold,
            ),
            color = textColor,
            maxLines = 1,
        )
    }
}

@Composable
private fun BrassPedalLever(
    depressed: Boolean,
    glowing: Boolean,
    compact: Boolean,
) {
    val pressAmount by animateFloatAsState(
        targetValue = if (depressed) 1f else 0f,
        animationSpec = spring(dampingRatio = 0.78f, stiffness = 900f),
        label = "pedalLever",
    )
    val leverWidth = 13.dp
    val leverHeight = if (compact) 11.dp else 13.dp

    Canvas(modifier = Modifier.size(leverWidth, leverHeight)) {
        val w = size.width
        val h = size.height

        // Felt socket lip
        drawRoundRect(
            color = if (glowing) Color(0xFF9F2633).copy(alpha = 0.92f) else Color(0xFF6F1B24).copy(alpha = 0.78f),
            topLeft = Offset(w * 0.08f, 0f),
            size = Size(w * 0.84f, 2.dp.toPx()),
            cornerRadius = CornerRadius(2.dp.toPx(), 2.dp.toPx()),
        )

        // Spoon-tip brass lever
        val yOffset = (0.8f + pressAmount * 1.4f).dp.toPx()
        val scaleY = 1f - pressAmount * 0.14f
        val spoonH = (h - yOffset) * scaleY
        val left = w * 0.12f
        val right = w * 0.88f
        val neckInset = (right - left) * 0.16f
        val spoonY = yOffset + spoonH * 0.50f
        val midX = w * 0.5f

        val path = Path().apply {
            moveTo(left + neckInset, yOffset)
            lineTo(right - neckInset, yOffset)
            lineTo(right - neckInset * 0.4f, spoonY)
            quadraticTo(right, yOffset + spoonH, midX, yOffset + spoonH)
            quadraticTo(left, yOffset + spoonH, left + neckInset * 0.4f, spoonY)
            close()
        }

        val brush = Brush.verticalGradient(
            colors = if (glowing) {
                listOf(Color(0xFFFFF3B0), Color(0xFFF5C242), Color(0xFF9A6B16))
            } else {
                listOf(Color(0xFFE7C667), Color(0xFFC89D34), Color(0xFF7D5B18))
            },
            startY = yOffset,
            endY = yOffset + spoonH,
        )
        drawPath(path = path, brush = brush)
        drawPath(
            path = path,
            color = if (glowing) Color(0xFFFFFBE6).copy(alpha = 0.80f) else Color(0xFF5A3E10).copy(alpha = 0.85f),
            style = Stroke(width = 0.7.dp.toPx()),
        )

        // Top specular highlight
        drawRoundRect(
            color = Color(0xFFFFF8D2).copy(alpha = if (glowing) 0.85f else 0.55f),
            topLeft = Offset(midX - w * 0.22f, yOffset + 1.2.dp.toPx()),
            size = Size(w * 0.44f, 1.3.dp.toPx()),
            cornerRadius = CornerRadius(1.dp.toPx(), 1.dp.toPx()),
        )
    }
}
