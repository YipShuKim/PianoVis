package com.ypw.pianovis.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ypw.pianovis.app.LocalAppStrings
import com.ypw.pianovis.app.LocalPianoTheme
import com.ypw.pianovis.app.PianoFont
import com.ypw.pianovis.app.glassCapsule

/**
 * Floating lead-melody solfège bar matching iOS `SolfegeRibbonView`:
 * Fixed/Movable segmented switch, clean flowing solfège chips without octave numbers, and hide button.
 */
@Composable
fun SolfegeRibbon(
    phrases: List<UiSolfegePhrase>,
    activeIndex: Int,
    anchorIndex: Int,
    solfegeSystem: UiSolfegeSystem,
    compact: Boolean,
    onChangeSolfegeSystem: (UiSolfegeSystem) -> Unit,
    onHideBar: () -> Unit,
    modifier: Modifier = Modifier,
) {
    if (phrases.isEmpty()) return

    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val controlHeight = if (compact) 24.dp else 26.dp

    val currentPhrase = remember(phrases, anchorIndex) {
        findPhrase(phrases, anchorIndex)
    } ?: return

    val ribbonAria = strings.text("ui.lyricsBar.ariaLabel")
    val hideAria = strings.text("ui.lyricsBar.hideBarTitle")

    Row(
        modifier = modifier
            .glassCapsule(theme = theme)
            .padding(horizontal = if (compact) 6.dp else 8.dp, vertical = if (compact) 4.dp else 5.dp)
            .semantics { contentDescription = ribbonAria }
            .testTag("solfegeRibbon"),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(if (compact) 5.dp else 7.dp),
    ) {
        // Fixed / Movable Do segmented switch
        Row(
            modifier = Modifier
                .height(controlHeight)
                .clip(CircleShape)
                .background(if (theme.isDark) Color.White.copy(alpha = 0.06f) else Color.Black.copy(alpha = 0.05f))
                .border(0.8.dp, Color(0xFFD4AF5A).copy(alpha = if (theme.isDark) 0.28f else 0.36f), CircleShape)
                .padding(2.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            SystemSegmentChip(
                title = strings.text("ui.settingsDrawer.fixedDoOption"),
                selected = solfegeSystem == UiSolfegeSystem.FIXED,
                compact = compact,
                onClick = { onChangeSolfegeSystem(UiSolfegeSystem.FIXED) },
                testTag = "solfegeRibbon.fixed",
            )
            SystemSegmentChip(
                title = strings.text("ui.settingsDrawer.movableDoOption"),
                selected = solfegeSystem == UiSolfegeSystem.MOVABLE,
                compact = compact,
                onClick = { onChangeSolfegeSystem(UiSolfegeSystem.MOVABLE) },
                testTag = "solfegeRibbon.movable",
            )
        }

        // Flowing syllable chips (auto-scrollable with soft edge fade before close button)
        val chipScrollState = rememberScrollState()
        Row(
            modifier = Modifier
                .weight(1f, fill = false)
                .graphicsLayer(compositingStrategy = CompositingStrategy.Offscreen)
                .drawWithContent {
                    drawContent()
                    val fadePx = 16.dp.toPx().coerceAtMost(size.width * 0.25f)
                    if (fadePx > 0f) {
                        if (chipScrollState.canScrollBackward) {
                            drawRect(
                                brush = Brush.horizontalGradient(
                                    colors = listOf(Color.Transparent, Color.Black),
                                    startX = 0f,
                                    endX = fadePx,
                                ),
                                blendMode = BlendMode.DstIn,
                            )
                        }
                        if (chipScrollState.canScrollForward) {
                            drawRect(
                                brush = Brush.horizontalGradient(
                                    colors = listOf(Color.Black, Color.Transparent),
                                    startX = size.width - fadePx,
                                    endX = size.width,
                                ),
                                blendMode = BlendMode.DstIn,
                            )
                        }
                    }
                }
                .horizontalScroll(chipScrollState),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(if (compact) 3.5.dp else 5.dp),
        ) {
            currentPhrase.notes.forEachIndexed { offset, note ->
                val globalIndex = currentPhrase.startIndex + offset
                val isCurrent = globalIndex == activeIndex
                val isPast = if (activeIndex >= 0) {
                    globalIndex < activeIndex
                } else {
                    anchorIndex > 0 && globalIndex <= anchorIndex
                }
                // Strip any trailing octave digits defensively for clean solfège presentation
                val displayText = note.label.trimEnd { it.isDigit() }

                val chipBrush = if (isCurrent) {
                    Brush.linearGradient(
                        colors = listOf(Color(0xFFFDE68A), Color(0xFFF5B942), Color(0xFFD99B1E))
                    )
                } else {
                    val flat = if (theme.isDark) Color.White.copy(alpha = 0.06f) else Color.Black.copy(alpha = 0.05f)
                    Brush.linearGradient(colors = listOf(flat, flat))
                }
                val borderColor = when {
                    isCurrent -> Color(0xFFFFF3C4).copy(alpha = 0.85f)
                    note.isLeftHand -> theme.leftHand.copy(alpha = if (theme.isDark) 0.55f else 0.45f)
                    else -> if (theme.isDark) Color.White.copy(alpha = 0.12f) else Color.Black.copy(alpha = 0.10f)
                }

                Box(
                    modifier = Modifier
                        .height(controlHeight - 2.dp)
                        .widthIn(min = if (compact) 26.dp else 32.dp)
                        .alpha(if (isPast && !isCurrent) 0.42f else 1f)
                        .clip(CircleShape)
                        .background(chipBrush, CircleShape)
                        .border(if (isCurrent) 1.dp else 0.8.dp, borderColor, CircleShape)
                        .padding(horizontal = if (compact) 6.dp else 8.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = displayText,
                        style = PianoFont.body(
                            size = if (compact) 10.sp else 11.5.sp,
                            weight = if (isCurrent) FontWeight.Bold else FontWeight.SemiBold,
                        ),
                        color = if (isCurrent) {
                            Color(0xFF161005)
                        } else {
                            if (theme.isDark) Color(0xFFE2E8F0).copy(alpha = 0.84f) else theme.textSecondary
                        },
                        maxLines = 1,
                    )
                }
            }
        }

        // Hide button
        Box(
            modifier = Modifier
                .size(controlHeight)
                .clip(CircleShape)
                .background(if (theme.isDark) Color.White.copy(alpha = 0.06f) else Color.Black.copy(alpha = 0.05f))
                .border(0.8.dp, theme.borderHairline, CircleShape)
                .clickable(onClick = onHideBar)
                .semantics { contentDescription = hideAria }
                .testTag("solfegeRibbon.hide"),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = Icons.Rounded.Close,
                contentDescription = null,
                tint = theme.textMuted,
                modifier = Modifier.size(if (compact) 13.dp else 14.dp),
            )
        }
    }
}

@Composable
private fun SystemSegmentChip(
    title: String,
    selected: Boolean,
    compact: Boolean,
    onClick: () -> Unit,
    testTag: String,
) {
    val theme = LocalPianoTheme.current
    val bgBrush = if (selected) {
        Brush.linearGradient(
            colors = if (theme.isDark) {
                listOf(Color(0xFFF5B432).copy(alpha = 0.34f), Color(0xFFD4AF37).copy(alpha = 0.22f))
            } else {
                listOf(Color(0xFFF5C85B).copy(alpha = 0.44f), Color(0xFFD4AF5A).copy(alpha = 0.30f))
            }
        )
    } else {
        Brush.linearGradient(colors = listOf(Color.Transparent, Color.Transparent))
    }

    Box(
        modifier = Modifier
            .clip(CircleShape)
            .background(bgBrush, CircleShape)
            .border(
                width = if (selected) 0.8.dp else 0.dp,
                color = if (selected) Color(0xFFF5C85B).copy(alpha = if (theme.isDark) 0.52f else 0.65f) else Color.Transparent,
                shape = CircleShape,
            )
            .clickable(onClick = onClick)
            .padding(horizontal = if (compact) 5.dp else 8.dp, vertical = 2.dp)
            .testTag(testTag),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = title,
            style = PianoFont.body(
                size = if (compact) 9.5.sp else 10.5.sp,
                weight = if (selected) FontWeight.Bold else FontWeight.SemiBold,
            ),
            color = if (selected) {
                if (theme.isDark) Color(0xFFFFE58F) else Color(0xFF784E06)
            } else {
                theme.textSecondary.copy(alpha = 0.82f)
            },
            maxLines = 1,
        )
    }
}

private fun findPhrase(phrases: List<UiSolfegePhrase>, noteIndex: Int): UiSolfegePhrase? {
    if (phrases.isEmpty()) return null
    var lo = 0
    var hi = phrases.lastIndex
    while (lo <= hi) {
        val mid = (lo + hi) ushr 1
        val phrase = phrases[mid]
        when {
            noteIndex < phrase.startIndex -> hi = mid - 1
            noteIndex > phrase.endIndex -> lo = mid + 1
            else -> return phrase
        }
    }
    return if (noteIndex <= phrases.first().startIndex) phrases.first() else phrases.last()
}
