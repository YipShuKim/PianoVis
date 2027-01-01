package com.ypw.pianovis.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ypw.pianovis.app.LocalAppStrings
import com.ypw.pianovis.app.LocalPianoTheme
import com.ypw.pianovis.app.PianoFont
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min

@Composable
fun SongCard(
    entry: UiSongSummary,
    coverHeight: Dp,
    compact: Boolean,
    isLoading: Boolean = false,
    isActive: Boolean = false,
    trackPrefix: String = "libraryTrack",
    onTap: () -> Unit,
    onToggleFavorite: (() -> Unit)? = null,
    onDeleteImported: (() -> Unit)? = null,
    modifier: Modifier = Modifier,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val cornerRadius = if (compact) 12.dp else 16.dp
    val shape = RoundedCornerShape(cornerRadius)
    val gradeColor = remember(entry.difficulty) { UiFormatters.gradeColor(entry.difficulty) }
    val categoryLabel = if (entry.isImported) {
        strings.text("ui.playlist.importedTag")
    } else {
        UiFormatters.categoryBadge(entry.category, strings)
    }

    Box(
        modifier = modifier
            .shadow(
                elevation = if (theme.isDark) 8.dp else 4.dp,
                shape = shape,
                ambientColor = Color.Black.copy(alpha = if (theme.isDark) 0.34f else 0.08f),
                spotColor = Color.Black.copy(alpha = if (theme.isDark) 0.34f else 0.08f),
            )
            .clip(shape)
            .background(theme.cardBackground, shape)
            .border(
                width = if (isActive) 2.2.dp else 1.dp,
                color = if (isActive) theme.goldBright else theme.borderHairline,
                shape = shape,
            )
            .clickable(onClick = onTap)
            .testTag("$trackPrefix.${entry.id}"),
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            // Cover waterfall preview + top badges + bottom chord/time caption bar
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(coverHeight)
                    .clip(RoundedCornerShape(topStart = cornerRadius, topEnd = cornerRadius)),
            ) {
                PianoRollPreviewCanvas(
                    entry = entry,
                    modifier = Modifier.fillMaxSize(),
                )

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = if (compact) 6.dp else 8.dp, vertical = if (compact) 5.dp else 7.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(if (compact) 4.dp else 6.dp),
                ) {
                    // Grade pill
                    Text(
                        text = strings.text("ui.home.gradeLabel", mapOf("grade" to entry.difficulty.toString())),
                        style = PianoFont.body(if (compact) 9.sp else 10.sp, FontWeight.Bold),
                        color = gradeColor,
                        maxLines = 1,
                        modifier = Modifier
                            .background(Color.Black.copy(alpha = 0.60f), CircleShape)
                            .border(0.7.dp, gradeColor.copy(alpha = 0.55f), CircleShape)
                            .padding(horizontal = if (compact) 5.5.dp else 7.dp, vertical = 2.dp),
                    )

                    Spacer(modifier = Modifier.weight(1f))

                    if (entry.playCount > 0) {
                        val playCountDesc = UiFormatters.playCountText(entry.playCount, strings)
                        Row(
                            modifier = Modifier
                                .background(Color.Black.copy(alpha = 0.58f), CircleShape)
                                .padding(horizontal = if (compact) 5.dp else 6.5.dp, vertical = 2.dp)
                                .semantics { contentDescription = playCountDesc },
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(2.dp),
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.PlayArrow,
                                contentDescription = null,
                                tint = Color(0xFFFCD34D),
                                modifier = Modifier.size(if (compact) 9.dp else 10.dp),
                            )
                            Text(
                                text = entry.playCount.toString(),
                                style = PianoFont.mono(if (compact) 9.sp else 10.sp, FontWeight.SemiBold),
                                color = Color(0xFFFCD34D),
                                maxLines = 1,
                            )
                        }
                    }

                    Text(
                        text = categoryLabel,
                        style = PianoFont.body(if (compact) 9.sp else 10.sp, FontWeight.SemiBold),
                        color = Color(0xFFE6ECF7),
                        maxLines = 1,
                        modifier = Modifier
                            .background(Color.Black.copy(alpha = 0.54f), CircleShape)
                            .border(0.6.dp, Color.White.copy(alpha = 0.16f), CircleShape)
                            .padding(horizontal = if (compact) 5.5.dp else 7.dp, vertical = 2.dp),
                    )
                }

                // Bottom caption strip with chord symbols and excerpt time range
                entry.preview?.let { preview ->
                    PreviewCaptionBar(
                        preview = preview,
                        compact = compact,
                        modifier = Modifier.align(Alignment.BottomCenter),
                    )
                }
            }

            // Metadata info section (heart overlaid above flush bottom-right duration)
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(
                        start = if (compact) 9.dp else 12.dp,
                        end = if (compact) 9.dp else 12.dp,
                        top = if (compact) 7.dp else 9.dp,
                        bottom = if (compact) 7.dp else 9.dp,
                    ),
            ) {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(if (compact) 2.5.dp else 4.dp),
                ) {
                    Text(
                        text = entry.title,
                        style = PianoFont.body(if (compact) 12.5.sp else 15.sp, FontWeight.Bold),
                        color = theme.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = if (onToggleFavorite != null) Modifier.padding(end = if (compact) 26.dp else 30.dp) else Modifier,
                    )
                    Text(
                        text = entry.composer.ifBlank { strings.text("music.imported.composer") },
                        style = PianoFont.body(if (compact) 10.5.sp else 12.5.sp, FontWeight.Medium),
                        color = theme.gold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = if (onToggleFavorite != null) Modifier.padding(end = if (compact) 26.dp else 30.dp) else Modifier,
                    )
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 1.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(if (compact) 5.dp else 8.dp),
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(2.dp),
                            modifier = Modifier.weight(1f, fill = false),
                        ) {
                            TuningForkIcon(
                                tint = theme.textMuted,
                                size = if (compact) 10.dp else 11.dp,
                            )
                            Text(
                                text = entry.keySignatureLabel,
                                style = PianoFont.body(if (compact) 9.sp else 11.sp, FontWeight.Medium),
                                color = theme.textSecondary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(2.dp),
                        ) {
                            MetronomeIcon(
                                tint = theme.textMuted,
                                size = if (compact) 9.5.dp else 11.dp,
                            )
                            Text(
                                text = "${entry.bpm.toInt()}",
                                style = PianoFont.mono(if (compact) 9.sp else 10.5.sp, FontWeight.Medium),
                                color = theme.textSecondary,
                                maxLines = 1,
                            )
                        }
                        Spacer(modifier = Modifier.weight(1f))
                        Text(
                            text = UiFormatters.formatDuration(entry.durationSec),
                            style = PianoFont.mono(if (compact) 9.5.sp else 10.5.sp, FontWeight.Medium),
                            color = theme.textMuted,
                            maxLines = 1,
                        )
                    }
                }

                if (onToggleFavorite != null) {
                    FavoriteIconButton(
                        songId = entry.id,
                        isFavorite = entry.isFavorite,
                        onClick = onToggleFavorite,
                        size = if (compact) 28.dp else 32.dp,
                        modifier = Modifier
                            .align(Alignment.BottomEnd)
                            .padding(bottom = if (compact) 16.dp else 20.dp),
                    )
                }
            }
        }

        // Imported MIDI delete button overlaid at TopEnd outside the cover badge row
        if (onDeleteImported != null) {
            val deleteDesc = strings.text("native.deleteImportedMIDI")
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(top = if (compact) 4.dp else 6.dp, end = if (compact) 4.dp else 6.dp)
                    .size(26.dp)
                    .clip(CircleShape)
                    .background(Color.Black.copy(alpha = 0.72f))
                    .border(0.7.dp, Color(0xFFFB7185).copy(alpha = 0.5f), CircleShape)
                    .clickable(onClick = onDeleteImported)
                    .semantics { contentDescription = deleteDesc }
                    .testTag("deleteImported.${entry.id}"),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = Icons.Rounded.DeleteOutline,
                    contentDescription = null,
                    tint = Color(0xFFFB7185),
                    modifier = Modifier.size(14.dp),
                )
            }
        }

        if (isLoading) {
            Box(
                modifier = Modifier
                    .matchParentSize()
                    .background(Color.Black.copy(alpha = 0.45f), shape),
                contentAlignment = Alignment.Center,
            ) {
                CircularProgressIndicator(
                    color = Color(0xFFF5C85B),
                    strokeWidth = 2.5.dp,
                    modifier = Modifier.size(26.dp),
                )
            }
        }
    }
}

@Composable
fun FavoriteIconButton(
    songId: String,
    isFavorite: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    size: Dp = 44.dp,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val label = if (isFavorite) {
        strings.text("ui.home.removeFavorite")
    } else {
        strings.text("ui.home.addFavorite")
    }
    Box(
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .clickable(onClick = onClick)
            .semantics { contentDescription = label }
            .testTag("favorite.$songId"),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = if (isFavorite) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
            contentDescription = null,
            tint = if (isFavorite) theme.rose else theme.textMuted,
            modifier = Modifier.size(if (size <= 36.dp) 17.dp else 20.dp),
        )
    }
}

@Composable
private fun PreviewCaptionBar(
    preview: UiSongPreview,
    compact: Boolean,
    modifier: Modifier = Modifier,
) {
    val strings = LocalAppStrings.current
    val textMeasurer = rememberTextMeasurer()
    val density = LocalDensity.current
    val isFull = preview.startSec <= 0.1f && preview.endSec >= preview.totalSec - 0.5f && preview.totalSec > 0f
    val timeTag = if (isFull) {
        strings.text("ui.home.fullSongTag")
    } else {
        "${UiFormatters.formatCompactTime(preview.startSec)}–${UiFormatters.formatCompactTime(preview.endSec)}"
    }
    val chordStyle = PianoFont.body(if (compact) 8.5.sp else 9.5.sp, FontWeight.SemiBold)
    val timeStyle = PianoFont.mono(if (compact) 8.5.sp else 9.5.sp, FontWeight.Medium)
    val hPad = if (compact) 6.dp else 8.dp

    BoxWithConstraints(
        modifier = modifier
            .fillMaxWidth()
            .height(if (compact) 17.dp else 20.dp)
            .background(Color(0xFF040914).copy(alpha = 0.68f))
            .border(width = 0.6.dp, color = Color(0xFFC2D4F3).copy(alpha = 0.14f))
            .padding(horizontal = hPad),
        contentAlignment = Alignment.Center,
    ) {
        val totalWidthPx = with(density) { maxWidth.toPx() }
        val gapPx = with(density) { 8.dp.toPx() }
        val chordLabel = remember(preview.chords, totalWidthPx, timeTag, chordStyle, timeStyle) {
            if (preview.chords.isEmpty()) return@remember ""
            val timeWidthPx = textMeasurer.measure(timeTag, style = timeStyle).size.width.toFloat()
            val maxChordWidthPx = max(0f, totalWidthPx - timeWidthPx - gapPx)
            if (maxChordWidthPx <= 16f) return@remember ""
            val candidates = preview.chords.take(4).map { it.label }
            val chosen = ArrayList<String>(4)
            for (chord in candidates) {
                val next = if (chosen.isEmpty()) chord else "${chosen.joinToString(" · ")} · $chord"
                val w = textMeasurer.measure(next, style = chordStyle).size.width.toFloat()
                if (chosen.isEmpty() || w <= maxChordWidthPx) {
                    chosen.add(chord)
                } else {
                    break
                }
            }
            chosen.joinToString(" · ")
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (chordLabel.isNotEmpty()) {
                Text(
                    text = chordLabel,
                    style = chordStyle,
                    color = Color(0xFFFFE6A7),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f),
                )
                Spacer(modifier = Modifier.width(6.dp))
            } else {
                Spacer(modifier = Modifier.weight(1f))
            }
            Text(
                text = timeTag,
                style = timeStyle,
                color = Color(0xFFC8D6ED),
                maxLines = 1,
            )
        }
    }
}

@Composable
private fun TuningForkIcon(tint: Color, size: Dp) {
    Canvas(modifier = Modifier.size(size)) {
        val w = this.size.width
        val h = this.size.height
        val stroke = Stroke(width = max(1f, w * 0.12f), cap = StrokeCap.Round, join = StrokeJoin.Round)
        val path = Path().apply {
            moveTo(w * 0.28f, h * 0.10f)
            lineTo(w * 0.28f, h * 0.44f)
            cubicTo(w * 0.28f, h * 0.66f, w * 0.72f, h * 0.66f, w * 0.72f, h * 0.44f)
            lineTo(w * 0.72f, h * 0.10f)
            moveTo(w * 0.50f, h * 0.60f)
            lineTo(w * 0.50f, h * 0.92f)
        }
        drawPath(path, color = tint, style = stroke)
    }
}

@Composable
private fun MetronomeIcon(tint: Color, size: Dp) {
    Canvas(modifier = Modifier.size(size)) {
        val w = this.size.width
        val h = this.size.height
        val stroke = Stroke(width = max(1f, w * 0.11f), cap = StrokeCap.Round, join = StrokeJoin.Round)
        val body = Path().apply {
            moveTo(w * 0.36f, h * 0.12f)
            lineTo(w * 0.64f, h * 0.12f)
            lineTo(w * 0.84f, h * 0.90f)
            lineTo(w * 0.16f, h * 0.90f)
            close()
        }
        drawPath(body, color = tint, style = stroke)
        drawLine(
            color = tint,
            start = Offset(w * 0.50f, h * 0.80f),
            end = Offset(w * 0.72f, h * 0.28f),
            strokeWidth = max(1f, w * 0.11f),
            cap = StrokeCap.Round,
        )
    }
}

/**
 * Pure horizontal-bar waterfall cover preview (zero area fill, zero jump lines).
 * Left hand uses sky blue (#38BDF8), right hand uses amber gold (#F59E0B), lead melody glows (#FEF08A).
 */
@Composable
fun PianoRollPreviewCanvas(
    entry: UiSongSummary,
    modifier: Modifier = Modifier,
) {
    val accent = remember(entry.accentColorHex) { UiFormatters.parseHexColor(entry.accentColorHex) }
    val preview = entry.preview

    Canvas(modifier = modifier) {
        val width = size.width
        val height = size.height
        if (width <= 1f || height <= 1f) return@Canvas

        // Midnight stage backdrop
        drawRect(
            brush = Brush.verticalGradient(
                colors = listOf(
                    Color(0xFF080E20),
                    Color(0xFF142138),
                    Color(0xFF080F20),
                )
            )
        )

        // Subtle radial accent glow
        drawRect(
            brush = Brush.radialGradient(
                colors = listOf(accent.copy(alpha = 0.22f), accent.copy(alpha = 0f)),
                center = Offset(width * 0.46f, height * 0.18f),
                radius = max(1f, width * 0.56f),
            )
        )

        val topPad = height * 0.26f
        val bottomPad = if (preview != null) height * 0.22f else height * 0.08f
        val usableHeight = max(12f, height - topPad - bottomPad)
        val leftPad = 6.dp.toPx()
        val span = max(1f, width - leftPad - 5.dp.toPx())

        val low = preview?.minMidi ?: 48
        val high = max(low + 12, preview?.maxMidi ?: 84)
        val pitchSpan = max(1, high - low)
        val step = usableHeight / pitchSpan

        fun pitchY(midi: Int): Float {
            val clamped = midi.coerceIn(low, high)
            return topPad + (high - clamped) * step
        }

        // Left pitch ruler & concert-C octave reference lines
        val rulerWidth = 3.dp.toPx()
        for (m in low..high) {
            val y = pitchY(m)
            val isBlack = (m % 12) in BlackKeyPitchClasses
            val keyColor = if (isBlack) Color(0xFF182137) else Color(0xFFA9B8CC).copy(alpha = 0.72f)
            drawRect(
                color = keyColor,
                topLeft = Offset(0f, y - step * 0.5f),
                size = Size(rulerWidth, max(1f, step)),
            )
            if (m % 12 == 0) {
                drawRect(
                    color = Color(0xFFCEE4FF).copy(alpha = 0.13f),
                    topLeft = Offset(rulerWidth, y),
                    size = Size(width - rulerWidth, 0.7.dp.toPx()),
                )
            }
        }

        // Subtle measure grid lines
        val beatsPerBar = max(1f, preview?.beatsPerMeasure ?: entry.timeSignatureNumerator.toFloat())
        val pickup = preview?.pickupBeats ?: entry.pickupBeats.toFloat()
        val startBeat = preview?.startBeat ?: 0f
        val endBeat = preview?.endBeat ?: max(1f, entry.totalBeats.toFloat())
        val beatSpan = max(1f, endBeat - startBeat)
        val firstBar = max(0, ceil((startBeat - pickup) / beatsPerBar - 0.0001f).toInt())
        var barIdx = firstBar
        val measureStroke = 0.7.dp.toPx()
        var guard = 0
        while (pickup + barIdx * beatsPerBar < endBeat && guard < 120) {
            val bx = leftPad + span * ((pickup + barIdx * beatsPerBar - startBeat) / beatSpan)
            val alpha = if (barIdx % 4 == 0) 0.18f else 0.08f
            drawRect(
                color = Color(0xFFD9E7FF).copy(alpha = alpha),
                topLeft = Offset(bx, topPad - 2f),
                size = Size(measureStroke, usableHeight + 4f),
            )
            barIdx++
            guard++
        }

        // Pure horizontal note bars (LH blue, RH gold, Lead bright cream-gold)
        val notes = preview?.notes
        if (!notes.isNullOrEmpty()) {
            val lhColor = Color(0xFF38BDF8).copy(alpha = 0.82f)
            val rhColor = Color(0xFFF59E0B).copy(alpha = 0.88f)
            val leadGlow = Color(0xFFFCD34D).copy(alpha = 0.30f)
            val leadColor = Color(0xFFFEF08A).copy(alpha = 0.96f)
            val baseBarH = max(2.0.dp.toPx(), min(3.2.dp.toPx(), step * 1.1f))
            val leadBarH = baseBarH * 1.28f

            for (note in notes) {
                val xNorm = note.xNorm.coerceIn(0f, 1f)
                val x = leftPad + span * xNorm
                val y = pitchY(note.midi)
                val barH = if (note.isLead) leadBarH else baseBarH
                val maxW = max(barH, (1f - xNorm) * span)
                val barW = max(barH + 0.8.dp.toPx(), min(maxW, note.widthNorm.coerceAtLeast(0.004f) * span))
                val radius = CornerRadius(barH * 0.5f, barH * 0.5f)
                val topLeft = Offset(x, y - barH * 0.5f)
                val barSize = Size(barW, barH)

                if (note.isLead) {
                    drawRoundRect(
                        color = leadGlow,
                        topLeft = topLeft,
                        size = barSize,
                        cornerRadius = radius,
                        style = Stroke(width = 2.0.dp.toPx()),
                    )
                    drawRoundRect(
                        color = leadColor,
                        topLeft = topLeft,
                        size = barSize,
                        cornerRadius = radius,
                    )
                } else {
                    drawRoundRect(
                        color = if (note.isRightHand) rhColor else lhColor,
                        topLeft = topLeft,
                        size = barSize,
                        cornerRadius = radius,
                    )
                }
            }
        }
    }
}

private val BlackKeyPitchClasses = setOf(1, 3, 6, 8, 10)
