package com.ypw.pianovis.sheet

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.DashPathEffect
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.util.LruCache
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Convenience converter from ARGB Long palette token to Compose [Color].
 */
fun Long.toComposeColor(): Color = Color(this.toInt())

/**
 * High-contrast grand-staff sheet music view with hardware-accelerated 8-beat tile caching,
 * crisp vector glyphs (immune to missing emulator musical fonts), dual light/dark palettes,
 * hand-shift (`#10B981`) and cross-hand (`#A855F7`) markers, tap/drag-to-seek, and pinch zoom.
 */
@Composable
fun SheetMusicView(
    score: SheetScoreData,
    overlayState: SheetOverlayState = SheetOverlayState(),
    modifier: Modifier = Modifier,
    isDark: Boolean = false,
    useParchmentInDark: Boolean = false,
    onSeekTimeSec: ((Double) -> Unit)? = null,
    onSeekBeat: ((Double) -> Unit)? = null,
    onZoomScaleChange: ((Float) -> Unit)? = null,
) {
    val palette = remember(isDark, useParchmentInDark) {
        SheetContrastPalette.forTheme(isDark = isDark, useParchmentInDark = useParchmentInDark)
    }
    val layout = remember(score, overlayState.handMode) {
        SheetEngravingEngine.build(score = score, handMode = overlayState.handMode)
    }

    var localZoom by remember(score.id) {
        mutableFloatStateOf(overlayState.zoomScale.coerceIn(SheetStaffMetrics.MIN_ZOOM, SheetStaffMetrics.MAX_ZOOM))
    }
    LaunchedEffect(overlayState.zoomScale) {
        localZoom = overlayState.zoomScale.coerceIn(SheetStaffMetrics.MIN_ZOOM, SheetStaffMetrics.MAX_ZOOM)
    }

    val lifecycleOwner = LocalLifecycleOwner.current
    var lifecycleActive by remember(lifecycleOwner) {
        mutableStateOf(lifecycleOwner.lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED))
    }
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, _ ->
            lifecycleActive = lifecycleOwner.lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val pausedByLifecycle = overlayState.isBackgrounded || !lifecycleActive
    val rawBeat = overlayState.resolveBeat(score)
    var frozenBeat by remember(score.id) { mutableStateOf(rawBeat) }
    if (!pausedByLifecycle) {
        frozenBeat = rawBeat
    }
    val effectiveBeat = if (pausedByLifecycle) frozenBeat else rawBeat

    val tileCache = remember { SheetTileBitmapCache(maxBytes = 24 * 1024 * 1024) }
    DisposableEffect(Unit) {
        onDispose { tileCache.clear() }
    }

    val cornerShape = RoundedCornerShape(12.dp)
    val latestBeat by rememberUpdatedState(effectiveBeat)
    val latestOnSeekTime by rememberUpdatedState(onSeekTimeSec)
    val latestOnSeekBeat by rememberUpdatedState(onSeekBeat)
    val latestOnZoom by rememberUpdatedState(onZoomScaleChange)

    BoxWithConstraints(
        modifier = modifier
            .clip(cornerShape)
            .background(palette.paperTop.toComposeColor())
            .border(width = 1.dp, color = palette.borderColor.toComposeColor(), shape = cornerShape),
    ) {
        val density = LocalDensity.current.density.coerceAtLeast(1f)
        val widthDp = constraints.maxWidth / density
        val heightDp = constraints.maxHeight / density
        val paged = remember(score.safeBpm, overlayState.tempoScale) {
            SheetPages.enabled(score.safeBpm, overlayState.tempoScale)
        }
        val metrics = remember(
            layout,
            widthDp,
            heightDp,
            paged,
            localZoom,
            overlayState.showChordSymbols,
            overlayState.showPedal,
        ) {
            layout.computeMetrics(
                widthDp = widthDp,
                heightDp = heightDp,
                paged = paged,
                zoomScale = localZoom,
                showChords = overlayState.showChordSymbols,
                showPedal = overlayState.showPedal,
            )
        }
        val pages = remember(layout, metrics, paged) {
            if (!paged) {
                null
            } else {
                SheetPages(
                    measureBarBeats = layout.measureBarBeats.toList(),
                    totalBeats = layout.totalBeats,
                    visibleBeats = ((metrics.widthDp - metrics.headerWidthDp) / metrics.beatScaleDp).toDouble(),
                )
            }
        }
        val activePlayheadXDp = if (pages != null) {
            val inset = (metrics.widthDp - metrics.headerWidthDp) * 0.08f
            val pageStart = pages.startBeatAt(effectiveBeat)
            metrics.headerWidthDp + inset + ((effectiveBeat - pageStart) * metrics.beatScaleDp).toFloat()
        } else {
            metrics.playheadXDp
        }

        val latestPlayheadX by rememberUpdatedState(activePlayheadXDp)
        val latestMetrics by rememberUpdatedState(metrics)

        val renderKey = remember(
            score.id,
            palette.isDark,
            palette.isParchment,
            overlayState.handMode,
            overlayState.badgeMode,
            overlayState.solfegeSystem,
            overlayState.showPedal,
            overlayState.showDynamics,
            overlayState.showChordSymbols,
            overlayState.crossHandLabel,
            metrics.widthDp.roundToInt(),
            metrics.heightDp.roundToInt(),
            (metrics.beatScaleDp * 10f).roundToInt(),
            (density * 10f).roundToInt(),
        ) {
            buildString {
                append(score.id).append('|')
                append(if (palette.isDark) 'D' else 'L')
                append(if (palette.isParchment) 'P' else 'S').append('|')
                append(overlayState.handMode.ordinal).append('|')
                append(overlayState.badgeMode.ordinal).append('|')
                append(overlayState.solfegeSystem.ordinal).append('|')
                append(if (overlayState.showPedal) 1 else 0)
                append(if (overlayState.showDynamics) 1 else 0)
                append(if (overlayState.showChordSymbols) 1 else 0).append('|')
                append(overlayState.crossHandLabel).append('|')
                append(metrics.heightDp.roundToInt()).append('|')
                append((metrics.beatScaleDp * 10f).roundToInt()).append('|')
                append((density * 10f).roundToInt())
            }
        }

        val gestureModifier = Modifier
            .fillMaxSize()
            .pointerInput(score.id, layout) {
                awaitEachGesture {
                    val down = awaitFirstDown(requireUnconsumed = false)
                    val startX = down.position.x / density
                    val startY = down.position.y / density
                    val startBeat = latestBeat
                    var isDrag = false
                    var isZoom = false

                    while (true) {
                        val event = awaitPointerEvent()
                        val pressed = event.changes.filter { it.pressed }
                        if (pressed.isEmpty()) break

                        if (pressed.size >= 2) {
                            val zoomChange = event.calculateZoom()
                            if (abs(zoomChange - 1f) > 0.005f) {
                                isZoom = true
                                val nextZoom = (localZoom * zoomChange)
                                    .coerceIn(SheetStaffMetrics.MIN_ZOOM, SheetStaffMetrics.MAX_ZOOM)
                                localZoom = nextZoom
                                latestOnZoom?.invoke(nextZoom)
                                event.changes.forEach { if (it.positionChanged()) it.consume() }
                            }
                            continue
                        }

                        if (!isZoom) {
                            val curX = pressed.first().position.x / density
                            val dx = curX - startX
                            if (abs(dx) > 4f || isDrag) {
                                isDrag = true
                                val deltaBeats = -(dx / latestMetrics.beatScaleDp).toDouble()
                                val targetBeat = (startBeat + deltaBeats).coerceIn(0.0, layout.totalBeats)
                                latestOnSeekBeat?.invoke(targetBeat)
                                latestOnSeekTime?.invoke(score.timeSecAtBeat(targetBeat))
                                pressed.first().consume()
                            }
                        }
                    }

                    if (!isDrag && !isZoom) {
                        val targetBeat = layout.hitTestBeat(
                            xDp = startX,
                            yDp = startY,
                            currentBeat = startBeat,
                            metrics = latestMetrics,
                            activePlayheadX = latestPlayheadX,
                            allowHeaderTap = true,
                        )
                        if (targetBeat != null) {
                            latestOnSeekBeat?.invoke(targetBeat)
                            latestOnSeekTime?.invoke(score.timeSecAtBeat(targetBeat))
                        }
                    }
                }
            }

        Canvas(modifier = gestureModifier) {
            val canvas = drawContext.canvas.nativeCanvas
            val wPx = size.width
            val hPx = size.height
            if (wPx < 4f || hPx < 4f) return@Canvas

            val pxScale = density
            val headerWPx = metrics.headerWidthDp * pxScale
            val clipLeftPx = max(0f, headerWPx - 4f * pxScale)
            val playheadXPx = activePlayheadXDp * pxScale

            // 1. Paper gradient + radial glow
            SheetCanvasRenderer.drawPaperBackground(canvas, wPx, hPx, palette)

            // 2. Continuous grand-staff background lines
            SheetCanvasRenderer.drawStaffLines(canvas, metrics, pxScale, palette)

            // 3. Scroll-clipped cached 8-beat engraving tiles
            canvas.save()
            canvas.clipRect(clipLeftPx, 0f, wPx, hPx)

            val beatScaleDp = metrics.beatScaleDp
            val visibleLeftBeat = effectiveBeat - ((activePlayheadXDp - (metrics.headerWidthDp - 4f)) / beatScaleDp)
            val visibleRightBeat = effectiveBeat + ((metrics.widthDp - activePlayheadXDp) / beatScaleDp)
            val firstTile = floor(visibleLeftBeat / SheetStaffMetrics.BEATS_PER_TILE).toInt()
            val lastTile = floor(visibleRightBeat / SheetStaffMetrics.BEATS_PER_TILE).toInt().coerceAtLeast(firstTile)
            val tileWidthPx = metrics.tileWidthDp * pxScale
            val maxTileIndex = ceil(layout.totalBeats / SheetStaffMetrics.BEATS_PER_TILE).toInt() + 1

            val paintBitmap = SheetCanvasRenderer.bitmapPaint
            for (tileIdx in firstTile..lastTile) {
                if (tileIdx < -1 || tileIdx > maxTileIndex) continue
                val tileStartBeat = tileIdx * SheetStaffMetrics.BEATS_PER_TILE
                val tileOriginX = playheadXPx + ((tileStartBeat - effectiveBeat) * beatScaleDp).toFloat() * pxScale
                val cacheKey = "$renderKey|t$tileIdx"
                val bmp = tileCache.getOrPut(
                    key = cacheKey,
                    widthPx = max(1, ceil(tileWidthPx).toInt()),
                    heightPx = max(1, ceil(hPx).toInt()),
                ) { target ->
                    val tileCanvas = Canvas(target)
                    SheetCanvasRenderer.drawTile(
                        canvas = tileCanvas,
                        tileIndex = tileIdx,
                        layout = layout,
                        metrics = metrics,
                        px = pxScale,
                        palette = palette,
                        overlayState = overlayState,
                    )
                }
                canvas.drawBitmap(bmp, tileOriginX, 0f, paintBitmap)
            }

            // Soft left fade over past notes when scrolling continuously
            if (pages == null) {
                SheetCanvasRenderer.drawPastFade(
                    canvas = canvas,
                    leftPx = clipLeftPx,
                    rightPx = max(clipLeftPx + 1f, playheadXPx),
                    heightPx = hPx,
                    palette = palette,
                )
            }

            // 4. Active sounding note highlights + active sustain pedal glow
            SheetCanvasRenderer.drawActiveNotesOverlay(
                canvas = canvas,
                layout = layout,
                metrics = metrics,
                currentBeat = effectiveBeat,
                activePlayheadXDp = activePlayheadXDp,
                px = pxScale,
                palette = palette,
            )
            if (overlayState.showPedal && metrics.drawPedalStrip) {
                SheetCanvasRenderer.drawActivePedalOverlay(
                    canvas = canvas,
                    layout = layout,
                    metrics = metrics,
                    currentBeat = effectiveBeat,
                    activePlayheadXDp = activePlayheadXDp,
                    activeManual = overlayState.activePedalManual,
                    px = pxScale,
                    palette = palette,
                )
            }

            canvas.restore()

            // 5. Playback cursor line + amber halo + bead
            SheetCanvasRenderer.drawPlayhead(canvas, metrics, playheadXPx, pxScale, palette)

            // 6. Sticky left grand-staff header (cached bitmap)
            val headerKey = "$renderKey|hdr"
            val headerBmp = tileCache.getOrPut(
                key = headerKey,
                widthPx = max(1, ceil(headerWPx).toInt()),
                heightPx = max(1, ceil(hPx).toInt()),
            ) { target ->
                val hc = Canvas(target)
                SheetCanvasRenderer.drawHeader(hc, layout, metrics, pxScale, palette)
            }
            canvas.drawBitmap(headerBmp, 0f, 0f, paintBitmap)

            // 7. Subtle top & bottom paper edge vignettes
            SheetCanvasRenderer.drawEdgeVignettes(canvas, wPx, hPx, pxScale, palette)
        }

        // Top-left legend chip (shift / cross-hand), auto-compacted on narrow/short screens.
        val showShiftLegend = overlayState.badgeMode == SheetBadgeMode.FINGER && layout.hasVisibleShiftMarker
        val showCrossLegend = layout.hasVisibleCrossMarker
        if (showShiftLegend || showCrossLegend) {
            SheetLegendChip(
                showShift = showShiftLegend,
                showCross = showCrossLegend,
                shiftLabel = sanitizeSheetLegendLabel(overlayState.shiftLabel, "Shift"),
                crossLabel = sanitizeSheetLegendLabel(overlayState.crossHandLabel, "Cross"),
                compact = metrics.compactLegend,
                palette = palette,
                modifier = Modifier
                    .align(Alignment.TopStart)
                    .padding(
                        start = if (metrics.compactLegend) 6.dp else 8.dp,
                        top = when {
                            metrics.heightDp < 130f -> 2.0.dp
                            metrics.compactLegend -> 2.5.dp
                            else -> 4.5.dp
                        },
                    ),
            )
        }

        // Top-right subtle seek hint pill (hidden on compact phones/landscape to guarantee zero overlap).
        if (metrics.showSeekHint && (onSeekTimeSec != null || onSeekBeat != null)) {
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(end = 8.dp, top = 6.dp)
                    .clip(CircleShape)
                    .background(palette.seekPillBg.toComposeColor())
                    .border(0.75.dp, palette.seekPillBorder.toComposeColor(), CircleShape)
                    .padding(horizontal = 8.dp, vertical = 2.dp),
            ) {
                Text(
                    text = overlayState.seekHintLabel,
                    color = palette.seekPillText.toComposeColor(),
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Medium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

private fun sanitizeSheetLegendLabel(raw: String, fallback: String): String {
    val trimmed = raw.trim()
    if (trimmed.isEmpty()) return fallback
    if (trimmed.startsWith("ui.") || trimmed.startsWith("native.") || trimmed.startsWith("state.")) {
        return fallback
    }
    return trimmed
}

@Composable
private fun SheetLegendChip(
    showShift: Boolean,
    showCross: Boolean,
    shiftLabel: String,
    crossLabel: String,
    compact: Boolean,
    palette: SheetContrastPalette,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .clip(CircleShape)
            .background(palette.legendBg.toComposeColor())
            .border(0.7.dp, palette.legendBorder.toComposeColor(), CircleShape)
            .padding(
                horizontal = if (compact) 5.dp else 7.dp,
                vertical = if (compact) 1.dp else 2.dp,
            ),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(if (compact) 4.dp else 6.dp),
    ) {
        if (showShift) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(2.5.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(if (compact) 6.5.dp else 7.5.dp)
                        .border(1.3.dp, palette.handShiftStroke.toComposeColor(), CircleShape),
                )
                Text(
                    text = shiftLabel,
                    color = palette.legendText.toComposeColor(),
                    fontSize = if (compact) 7.5.sp else 8.5.sp,
                    lineHeight = if (compact) 9.sp else 10.sp,
                    fontWeight = FontWeight.Medium,
                    maxLines = 1,
                    softWrap = false,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        if (showCross) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(2.5.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(if (compact) 5.5.dp else 6.5.dp)
                        .clip(CircleShape)
                        .background(palette.crossHandStroke.toComposeColor()),
                )
                Text(
                    text = crossLabel,
                    color = palette.legendText.toComposeColor(),
                    fontSize = if (compact) 7.5.sp else 8.5.sp,
                    lineHeight = if (compact) 9.sp else 10.sp,
                    fontWeight = FontWeight.Medium,
                    maxLines = 1,
                    softWrap = false,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

private class SheetTileBitmapCache(maxBytes: Int) {
    private val cache = object : LruCache<String, Bitmap>(maxBytes) {
        override fun sizeOf(key: String, value: Bitmap): Int = value.allocationByteCount
    }

    fun getOrPut(key: String, widthPx: Int, heightPx: Int, draw: (Bitmap) -> Unit): Bitmap {
        val existing = cache.get(key)
        if (existing != null && !existing.isRecycled && existing.width == widthPx && existing.height == heightPx) {
            return existing
        }
        val bitmap = Bitmap.createBitmap(widthPx, heightPx, Bitmap.Config.ARGB_8888)
        draw(bitmap)
        cache.put(key, bitmap)
        return bitmap
    }

    fun clear() {
        cache.evictAll()
    }
}

/**
 * Pure vector Android Canvas renderer for tiles, headers, clefs, accidentals, rests, beams, ties, and annotations.
 * Avoids Unicode musical symbol fonts so AOSP emulators never render tofu boxes.
 */
private object SheetCanvasRenderer {
    val bitmapPaint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.DITHER_FLAG)

    private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
    }
    private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    private val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
        textAlign = Paint.Align.CENTER
    }
    private val tmpRect = RectF()
    private val tmpPath = Path()
    private val crossDash = DashPathEffect(floatArrayOf(6f, 6f), 0f)

    private val serifBold: Typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
    private val serifBoldItalic: Typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD_ITALIC)
    private val sansBold: Typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
    private val monoBold: Typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)

    fun drawPaperBackground(canvas: Canvas, w: Float, h: Float, palette: SheetContrastPalette) {
        fillPaint.shader = LinearGradient(
            0f, 0f, 0f, h,
            palette.paperTop.toInt(),
            palette.paperBottom.toInt(),
            Shader.TileMode.CLAMP,
        )
        canvas.drawRect(0f, 0f, w, h, fillPaint)

        fillPaint.shader = RadialGradient(
            w * 0.5f, h * 0.48f, max(w, h) * 0.58f,
            palette.paperGlow.toInt(),
            0x00000000,
            Shader.TileMode.CLAMP,
        )
        canvas.drawRect(0f, 0f, w, h, fillPaint)
        fillPaint.shader = null
    }

    fun drawStaffLines(canvas: Canvas, metrics: SheetStaffMetrics, px: Float, palette: SheetContrastPalette) {
        strokePaint.color = palette.staffLine.toInt()
        strokePaint.strokeWidth = (0.95f * px).coerceAtLeast(1f)
        strokePaint.pathEffect = null
        val startX = 12f * px
        val endX = (metrics.widthDp - 8f) * px
        for (i in 0 until 5) {
            val ty = (metrics.trebleTopDp + i * metrics.lineSpacingDp) * px
            canvas.drawLine(startX, ty, endX, ty, strokePaint)
            val by = (metrics.bassTopDp + i * metrics.lineSpacingDp) * px
            canvas.drawLine(startX, by, endX, by, strokePaint)
        }
    }

    fun drawPastFade(canvas: Canvas, leftPx: Float, rightPx: Float, heightPx: Float, palette: SheetContrastPalette) {
        val width = max(1f, rightPx - leftPx)
        val stopMid = (10f / width).coerceIn(0.05f, 0.35f)
        fillPaint.shader = LinearGradient(
            leftPx, 0f, rightPx, 0f,
            intArrayOf(
                palette.paperFadeSolid.toInt(),
                palette.paperFadeMid.toInt(),
                palette.paperFadeMid.toInt(),
                palette.paperFadeClear.toInt(),
            ),
            floatArrayOf(0f, stopMid, 0.90f, 1f),
            Shader.TileMode.CLAMP,
        )
        canvas.drawRect(leftPx, 0f, rightPx, heightPx, fillPaint)
        fillPaint.shader = null
    }

    fun drawPlayhead(canvas: Canvas, metrics: SheetStaffMetrics, playheadXPx: Float, px: Float, palette: SheetContrastPalette) {
        val dotR = metrics.playheadBeadRadiusDp * px
        val dotY = metrics.playheadTopDp * px
        val glowR = dotR * (if (metrics.heightDp < 130f) 1.75f else 2.0f)
        val haloTop = dotY
        val haloBottom = min(
            if (metrics.drawPedalStrip) (metrics.pedalYDp - 7f) * px else metrics.heightDp * px - 2f * px,
            (metrics.bassBottomDp + metrics.lineSpacingDp * 2.2f) * px,
        )
        val halfHalo = 18f * px

        fillPaint.shader = LinearGradient(
            playheadXPx - halfHalo, 0f, playheadXPx + halfHalo, 0f,
            intArrayOf(0x00000000, palette.playheadHalo.toInt(), 0x00000000),
            floatArrayOf(0f, 0.5f, 1f),
            Shader.TileMode.CLAMP,
        )
        canvas.drawRect(playheadXPx - halfHalo, haloTop, playheadXPx + halfHalo, haloBottom, fillPaint)
        fillPaint.shader = null

        strokePaint.color = palette.playheadLine.toInt()
        strokePaint.strokeWidth = (1.8f * px).coerceAtLeast(1.4f)
        strokePaint.pathEffect = null
        canvas.drawLine(playheadXPx, dotY, playheadXPx, haloBottom - 1.5f * px, strokePaint)

        fillPaint.shader = RadialGradient(
            playheadXPx, dotY, glowR,
            palette.playheadDotGlow.toInt(),
            0x00000000,
            Shader.TileMode.CLAMP,
        )
        canvas.drawCircle(playheadXPx, dotY, glowR, fillPaint)
        fillPaint.shader = null

        fillPaint.color = palette.playheadDot.toInt()
        canvas.drawCircle(playheadXPx, dotY, dotR, fillPaint)
    }

    fun drawEdgeVignettes(canvas: Canvas, w: Float, h: Float, px: Float, palette: SheetContrastPalette) {
        val topH = 8f * px
        fillPaint.shader = LinearGradient(0f, 0f, 0f, topH, palette.topVignette.toInt(), 0x00000000, Shader.TileMode.CLAMP)
        canvas.drawRect(0f, 0f, w, topH, fillPaint)
        val botH = 10f * px
        fillPaint.shader = LinearGradient(0f, h - botH, 0f, h, 0x00000000, palette.bottomVignette.toInt(), Shader.TileMode.CLAMP)
        canvas.drawRect(0f, h - botH, w, h, fillPaint)
        fillPaint.shader = null
    }

    fun drawHeader(
        canvas: Canvas,
        layout: SheetEngravingLayout,
        metrics: SheetStaffMetrics,
        px: Float,
        palette: SheetContrastPalette,
    ) {
        val hw = metrics.headerWidthDp * px
        val h = metrics.heightDp * px

        fillPaint.shader = LinearGradient(
            0f, 0f, hw, 0f,
            intArrayOf(palette.paperTop.toInt(), palette.headerFadeMid.toInt(), palette.headerFadeClear.toInt()),
            floatArrayOf(0f, 0.78f, 1f),
            Shader.TileMode.CLAMP,
        )
        canvas.drawRect(0f, 0f, hw, h, fillPaint)
        fillPaint.shader = null

        val barX = 14f * px
        strokePaint.color = palette.staffLine.toInt()
        strokePaint.strokeWidth = (0.95f * px).coerceAtLeast(1f)
        strokePaint.pathEffect = null
        for (i in 0 until 5) {
            val ty = (metrics.trebleTopDp + i * metrics.lineSpacingDp) * px
            canvas.drawLine(barX, ty, hw - 6f * px, ty, strokePaint)
            val by = (metrics.bassTopDp + i * metrics.lineSpacingDp) * px
            canvas.drawLine(barX, by, hw - 6f * px, by, strokePaint)
        }

        val trebleTop = metrics.trebleTopDp * px
        val bassBottom = metrics.bassBottomDp * px

        // Left vertical grand-staff bar
        strokePaint.color = palette.braceInk.toInt()
        strokePaint.strokeWidth = 1.5f * px
        canvas.drawLine(barX, trebleTop, barX, bassBottom, strokePaint)

        // Curly grand-staff brace
        drawGrandBrace(canvas, barX - 3f * px, trebleTop, bassBottom, px, palette.braceInk.toInt())

        // Crisp vector treble & bass clefs
        val clefX = 28f * px
        drawTrebleClefVector(canvas, clefX, metrics.trebleTopDp * px, metrics.lineSpacingDp * px, palette.clefInk.toInt())
        drawBassClefVector(canvas, clefX - 2f * px, metrics.bassTopDp * px, metrics.lineSpacingDp * px, palette.clefInk.toInt())

        // Key signature sharps / flats (vector glyphs)
        val keyCount = abs(layout.score.keySignature.clampedSharps)
        var nextXDp = 43f
        if (keyCount > 0) {
            val maxKeyArea = max(12f, metrics.headerWidthDp - nextXDp - 20f)
            val stepDp = (maxKeyArea / keyCount).coerceIn(4.2f, 6.2f)
            val glyphSize = metrics.lineSpacingDp * 1.15f * px
            for (g in layout.keySignatureGlyphs) {
                val gx = (nextXDp + g.index * stepDp) * px
                val gy = metrics.yForDiatonic(g.diatonicStep, g.hand) * px
                drawAccidentalVector(canvas, g.symbol, gx, gy, glyphSize, palette.keySigInk.toInt())
            }
            nextXDp += keyCount * stepDp + 3f
        }

        // Time signature numerals
        val ts = layout.score.timeSignature
        val tsX = min(metrics.headerWidthDp - 13f, max(50f, nextXDp + 4f)) * px
        textPaint.typeface = serifBold
        textPaint.color = palette.timeSigInk.toInt()
        textPaint.textSize = (metrics.lineSpacingDp * 1.85f * px).coerceAtLeast(8f)
        val numStr = ts.numerator.toString()
        val denStr = ts.denominator.toString()
        drawCenteredText(canvas, numStr, tsX, (metrics.trebleTopDp + metrics.lineSpacingDp * 1.0f) * px, textPaint)
        drawCenteredText(canvas, denStr, tsX, (metrics.trebleTopDp + metrics.lineSpacingDp * 3.0f) * px, textPaint)
        drawCenteredText(canvas, numStr, tsX, (metrics.bassTopDp + metrics.lineSpacingDp * 1.0f) * px, textPaint)
        drawCenteredText(canvas, denStr, tsX, (metrics.bassTopDp + metrics.lineSpacingDp * 3.0f) * px, textPaint)
    }

    fun drawTile(
        canvas: Canvas,
        tileIndex: Int,
        layout: SheetEngravingLayout,
        metrics: SheetStaffMetrics,
        px: Float,
        palette: SheetContrastPalette,
        overlayState: SheetOverlayState,
    ) {
        val tileStartBeat = tileIndex * SheetStaffMetrics.BEATS_PER_TILE
        val tileEndBeat = tileStartBeat + SheetStaffMetrics.BEATS_PER_TILE
        val tileWPx = metrics.tileWidthDp * px
        val tileHPx = metrics.heightDp * px
        val edgeMargin = 1.6
        val beatScaleDp = metrics.beatScaleDp
        val lsPx = metrics.lineSpacingDp * px
        val unit = lsPx / 10f

        fun localXPx(beat: Double): Float = ((beat - tileStartBeat) * beatScaleDp).toFloat() * px

        // 1. Measure barlines, measure numbers, and inline time signature changes
        var barIdx = SheetEngravingEngine.lowerBound(layout.measureBarBeats, tileStartBeat - edgeMargin)
        while (barIdx < layout.measureBarBeats.size) {
            val beat = layout.measureBarBeats[barIdx]
            if (beat > tileEndBeat + edgeMargin) break
            val downbeatX = localXPx(beat)
            var right = downbeatX - lsPx * 0.9f
            var left = right - 2.8f * lsPx
            var scan = SheetEngravingEngine.lowerBound(layout.segmentStartBeats, beat - 1.0)
            while (scan < layout.segments.size && layout.segmentStartBeats[scan] < beat + 0.45) {
                val nx = localXPx(layout.segmentStartBeats[scan])
                if (nx < downbeatX - 0.5f) {
                    left = max(left, nx + metrics.noteRxDp * px + 2f * px)
                } else {
                    val seg = layout.segments[scan]
                    val leftEdge = min(seg.headOffsetLines - 0.95f, seg.accidentalOffsetLines - 0.6f)
                    val inset = if (seg.isRolled) leftEdge - 0.8f else leftEdge - 0.1f
                    right = min(right, nx + inset * lsPx)
                }
                scan++
            }
            val crowded = left > right
            val barX = if (crowded) downbeatX else right
            if (barX >= -2f * px && barX <= tileWPx + 2f * px) {
                strokePaint.color = palette.barLine.toInt()
                strokePaint.strokeWidth = (0.95f * px).coerceAtLeast(1f)
                strokePaint.pathEffect = null
                val y1 = (if (crowded) metrics.trebleBottomDp else metrics.trebleTopDp) * px
                val y2 = (if (crowded) metrics.bassTopDp else metrics.bassBottomDp) * px
                canvas.drawLine(barX, y1, barX, y2, strokePaint)
            }
            if (barX >= -24f * px && barX <= tileWPx + 12f * px) {
                textPaint.typeface = monoBold
                textPaint.color = palette.barNumberInk.toInt()
                textPaint.textSize = metrics.barNumFontDp * px
                drawCenteredText(canvas, layout.measureBarNumbers[barIdx].toString(), barX, metrics.barNumYDp * px, textPaint)
            }
            barIdx++
        }

        // Inline time signature changes
        for (ch in layout.timeSignatureChanges) {
            if (ch.beat <= 0.01 || ch.beat < tileStartBeat - edgeMargin || ch.beat > tileEndBeat + edgeMargin) continue
            val cx = localXPx(ch.beat) - lsPx * 0.45f
            textPaint.typeface = serifBold
            textPaint.color = palette.timeSigInk.toInt()
            textPaint.textSize = (lsPx * 1.65f).coerceAtLeast(7.5f)
            val ns = ch.timeSignature.numerator.toString()
            val ds = ch.timeSignature.denominator.toString()
            drawCenteredText(canvas, ns, cx, (metrics.trebleTopDp + metrics.lineSpacingDp) * px, textPaint)
            drawCenteredText(canvas, ds, cx, (metrics.trebleTopDp + metrics.lineSpacingDp * 3f) * px, textPaint)
            drawCenteredText(canvas, ns, cx, (metrics.bassTopDp + metrics.lineSpacingDp) * px, textPaint)
            drawCenteredText(canvas, ds, cx, (metrics.bassTopDp + metrics.lineSpacingDp * 3f) * px, textPaint)
        }

        // 2. Final double barline
        val endX = localXPx(layout.totalBeats)
        if (endX >= -12f * px && endX <= tileWPx + 12f * px) {
            val y1 = metrics.trebleTopDp * px
            val y2 = metrics.bassBottomDp * px
            strokePaint.pathEffect = null
            strokePaint.color = palette.endBarThin.toInt()
            strokePaint.strokeWidth = 1.0f * px
            canvas.drawLine(endX - 4.5f * px, y1, endX - 4.5f * px, y2, strokePaint)
            strokePaint.color = palette.endBarThick.toInt()
            strokePaint.strokeWidth = 2.8f * px
            canvas.drawLine(endX, y1, endX, y2, strokePaint)
        }

        // 3. Chord symbols above treble staff (dedicated non-overlapping chord lane)
        if (overlayState.showChordSymbols && metrics.drawChordStrip && layout.chords.isNotEmpty()) {
            var lastChordRight = Float.NEGATIVE_INFINITY
            textPaint.typeface = sansBold
            textPaint.color = palette.chordSymbolInk.toInt()
            textPaint.textSize = metrics.chordFontDp * px
            var cIdx = SheetEngravingEngine.lowerBound(layout.chordBeats, tileStartBeat - edgeMargin)
            while (cIdx < layout.chords.size) {
                val c = layout.chords[cIdx]
                if (c.beat > tileEndBeat + edgeMargin) break
                val cx = localXPx(c.beat)
                val halfW = textPaint.measureText(c.symbol) * 0.5f + 3f * px
                if (cx - halfW > lastChordRight) {
                    drawCenteredText(canvas, c.symbol, cx, metrics.chordYDp * px, textPaint)
                    lastChordRight = cx + halfW
                }
                cIdx++
            }
        }

        // 4. Sustain pedal brackets
        if (overlayState.showPedal && metrics.drawPedalStrip && layout.pedalSpans.isNotEmpty()) {
            val pedSearch = tileStartBeat - edgeMargin - layout.maxPedalDuration
            var pIdx = SheetEngravingEngine.lowerBound(layout.pedalStartBeats, pedSearch)
            val pedY = metrics.pedalYDp * px
            val pedLabelW = (if (metrics.isTightHeight) 20f else 23f) * px
            textPaint.typeface = serifBoldItalic
            textPaint.textSize = (if (metrics.isTightHeight) 8.2f else 9.2f) * px
            textPaint.color = palette.pedalInk.toInt()
            strokePaint.color = palette.pedalInk.toInt()
            strokePaint.strokeWidth = (1.05f * px).coerceAtLeast(1f)
            strokePaint.pathEffect = null

            while (pIdx < layout.pedalSpans.size) {
                val p = layout.pedalSpans[pIdx]
                if (p.startBeat > tileEndBeat + edgeMargin) break
                if (p.endBeat >= tileStartBeat - edgeMargin) {
                    val x1 = localXPx(p.startBeat)
                    val x2 = localXPx(p.endBeat)
                    if (x2 - x1 > 8f * px) {
                        if (x1 >= -26f * px && x1 <= tileWPx + 8f * px) {
                            textPaint.textAlign = Paint.Align.LEFT
                            drawCenteredText(canvas, "Ped.", x1 + 1f * px, pedY, textPaint)
                            textPaint.textAlign = Paint.Align.CENTER
                        }
                        val bracketStart = min(x2 - 4f * px, x1 + pedLabelW)
                        if (x2 > bracketStart + 4f * px) {
                            canvas.drawLine(bracketStart, pedY + 2f * px, x2, pedY + 2f * px, strokePaint)
                            canvas.drawLine(x2, pedY + 2f * px, x2, pedY - 3f * px, strokePaint)
                        }
                    }
                }
                pIdx++
            }
        }

        // 5. Dynamics markings in inter-staff gutter
        if (overlayState.showDynamics && layout.dynamics.isNotEmpty()) {
            textPaint.typeface = serifBoldItalic
            textPaint.color = palette.dynamicInk.toInt()
            textPaint.textSize = (lsPx * 1.25f).coerceAtLeast(8.5f * px)
            var dIdx = SheetEngravingEngine.lowerBound(layout.dynamicBeats, tileStartBeat - edgeMargin)
            while (dIdx < layout.dynamics.size) {
                val dyn = layout.dynamics[dIdx]
                if (dyn.beat > tileEndBeat + edgeMargin) break
                val dx = localXPx(dyn.beat)
                if (dx >= -24f * px && dx <= tileWPx + 24f * px) {
                    drawCenteredText(canvas, dyn.marking, dx, metrics.dynamicYDp * px, textPaint)
                }
                dIdx++
            }
        }

        // 6. Rest symbols
        var rIdx = SheetEngravingEngine.lowerBound(layout.restStartBeats, tileStartBeat - edgeMargin)
        while (rIdx < layout.rests.size) {
            val rest = layout.rests[rIdx]
            if (rest.startBeat > tileEndBeat + edgeMargin) break
            val handMatches = layout.handMatches(rest.hand)
            val restColor = if (handMatches) palette.secondaryInk.toInt() else palette.inkDim.toInt()
            val rx = localXPx(rest.startBeat + rest.durationBeats * 0.5)
            val ry = metrics.yForDiatonic(rest.diatonicStep, rest.hand) * px
            drawRestVector(canvas, rest.kind, rx, ry, lsPx, restColor)
            rIdx++
        }

        // 7. Notes (ties, cross-hand curves, ledger lines, accidentals, noteheads, dots, stems, flags, annotations)
        val noteRx = metrics.noteRxDp * px
        val noteRy = metrics.noteRyDp * px
        val stemH = metrics.stemHeightDp * px
        val labelEndLeft = floatArrayOf(Float.NEGATIVE_INFINITY)
        val labelEndRight = floatArrayOf(Float.NEGATIVE_INFINITY)
        val badgeTextSize = max(
            when {
                metrics.heightDp < 130f -> 6.2f
                metrics.heightDp < 155f -> 7.0f
                else -> 7.6f
            } * px,
            lsPx * 0.80f,
        )
        val accGlyphSize = lsPx * 1.15f

        val segSearch = tileStartBeat - max(edgeMargin, max(layout.maxSegmentDuration, 1.6))
        var idx = SheetEngravingEngine.lowerBound(layout.segmentStartBeats, segSearch)
        while (idx < layout.segments.size) {
            val seg = layout.segments[idx]
            if (seg.beat > tileEndBeat + edgeMargin) break

            val handMatches = layout.handMatches(seg.note.hand)
            val centerX = localXPx(seg.beat)
            val headX = centerX + seg.headOffsetLines * lsPx
            val y = metrics.yForDiatonic(seg.diatonicStep, seg.note.hand) * px
            val noteColor = if (handMatches) palette.ink.toInt() else palette.inkDim.toInt()
            val staffLineColor = if (handMatches) palette.staffLine.toInt() else palette.staffLineDim.toInt()

            // Tie curve
            val tieTargetIdx = seg.nextTieIndex
            if (tieTargetIdx != null && tieTargetIdx < layout.segments.size) {
                val next = layout.segments[tieTargetIdx]
                val dir = seg.tieDirection
                val x1 = headX + 5.5f * unit
                val x2 = localXPx(next.beat) + (next.headOffsetLines * 10f - 5.5f) * unit
                val arcY = y + dir * 4f * unit
                val depth = min(18f * unit, max(7.5f * unit, 5.5f * unit + abs(x2 - x1) * 0.032f))
                val ctrlY = arcY + dir * depth
                tmpPath.reset()
                tmpPath.moveTo(x1, arcY)
                tmpPath.cubicTo(x1 + (x2 - x1) * 0.25f, ctrlY, x1 + (x2 - x1) * 0.75f, ctrlY, x2, arcY)
                strokePaint.color = noteColor
                strokePaint.strokeWidth = max(1f, 1.35f * unit)
                strokePaint.pathEffect = null
                canvas.drawPath(tmpPath, strokePaint)
            }

            // Cross-hand dashed arc across staves
            val crossTargetIdx = seg.nextCrossIndex
            if (overlayState.handMode == SheetHandMode.BOTH && crossTargetIdx != null && crossTargetIdx < layout.segments.size) {
                val next = layout.segments[crossTargetIdx]
                val x2 = localXPx(next.beat) + next.headOffsetLines * lsPx
                val y2 = metrics.yForDiatonic(next.diatonicStep, next.note.hand) * px
                tmpPath.reset()
                tmpPath.moveTo(headX, y)
                tmpPath.quadTo((headX + x2) * 0.5f + 10f * unit, (y + y2) * 0.5f, x2, y2)
                strokePaint.color = palette.crossHandArc.toInt()
                strokePaint.strokeWidth = max(1.1f, 1.35f * unit)
                strokePaint.pathEffect = crossDash
                canvas.drawPath(tmpPath, strokePaint)
                strokePaint.pathEffect = null
            }

            // Ledger lines
            if (seg.ledgerLines.isNotEmpty()) {
                strokePaint.color = staffLineColor
                strokePaint.strokeWidth = max(1f, 0.95f * px)
                strokePaint.pathEffect = null
                for (ledger in seg.ledgerLines) {
                    val ly = metrics.yForDiatonic(ledger.diatonicStep, ledger.hand) * px
                    canvas.drawLine(headX - noteRx * 1.48f, ly, headX + noteRx * 1.48f, ly, strokePaint)
                }
            }

            // Accidental vector glyph
            val accGlyph = seg.accidentalGlyph
            if (!seg.isContinuation && accGlyph != null) {
                val ax = centerX + seg.accidentalOffsetLines * lsPx
                drawAccidentalVector(canvas, accGlyph, ax, y, accGlyphSize, noteColor)
            }

            // Tilted oval notehead (hollow for whole/half, solid for quarter+)
            drawNotehead(
                canvas = canvas,
                cx = headX,
                cy = y,
                rx = noteRx,
                ry = noteRy,
                isHollow = seg.durationSpec.isHollow,
                strokeW = max(1.2f, 1.6f * px),
                fillColor = noteColor,
                hollowBg = palette.hollowFill.toInt(),
            )

            // Augmentation dot
            if (seg.durationSpec.hasDot) {
                val dotYOffset = if (seg.diatonicStep % 2 == 0) -lsPx * 0.25f else 0f
                fillPaint.color = noteColor
                canvas.drawCircle(headX + noteRx * 1.55f, y + dotYOffset, max(1.4f, 1.7f * unit), fillPaint)
            }

            // Draw chord-level elements once per chord
            if (idx == seg.chordStart) {
                val chordBottomY = y
                val chordTopY = metrics.yForDiatonic(layout.segments[seg.chordEnd - 1].diatonicStep, seg.note.hand) * px

                // Rolled arpeggio wave
                var anyRolled = false
                for (k in seg.chordStart until seg.chordEnd) {
                    if (layout.segments[k].isRolled) {
                        anyRolled = true
                        break
                    }
                }
                if (anyRolled) {
                    var leftEdge = 0f
                    for (k in seg.chordStart until seg.chordEnd) {
                        val s = layout.segments[k]
                        leftEdge = min(leftEdge, min(s.headOffsetLines - 0.95f, s.accidentalOffsetLines - 0.6f))
                    }
                    drawArpeggioWave(
                        canvas = canvas,
                        waveX = centerX + (leftEdge - 0.45f) * lsPx,
                        topY = chordTopY - 4f * unit,
                        bottomY = chordBottomY + 4f * unit,
                        unit = unit,
                        color = noteColor,
                    )
                }

                // Standalone stem & flags when not beamed
                val beamIdx = layout.segmentBeamIndices[idx]
                val flags = seg.durationSpec.flags
                val standaloneH = if (flags > 0) lsPx * 3.4f else stemH
                if (!seg.durationSpec.isWhole && beamIdx < 0) {
                    val stemX = centerX + (if (seg.stemUp) noteRx else -noteRx) * 0.88f
                    val stemBaseY = if (seg.stemUp) chordBottomY else chordTopY
                    val stemTipY = if (seg.stemUp) chordTopY - standaloneH else chordBottomY + standaloneH
                    strokePaint.color = noteColor
                    strokePaint.strokeWidth = max(1.1f, 1.25f * px)
                    strokePaint.pathEffect = null
                    canvas.drawLine(stemX, stemBaseY, stemX, stemTipY, strokePaint)

                    if (flags > 0) {
                        drawStemFlags(canvas, stemX, stemTipY, seg.stemUp, flags, unit, noteColor)
                    }
                }

                // Fingering / badge / hand-shift / cross-hand annotations
                val hasCross = (seg.chordStart until seg.chordEnd).any { layout.segments[it].note.isCrossover }
                if (handMatches && (overlayState.badgeMode != SheetBadgeMode.NONE || hasCross)) {
                    val beam = if (beamIdx >= 0) layout.beams[beamIdx] else null
                    val up = beam?.stemUp ?: seg.stemUp
                    val spanTop = beam?.let { metrics.yForDiatonic(it.maxDiatonicStep, seg.note.hand) * px } ?: chordTopY
                    val spanBottom = beam?.let { metrics.yForDiatonic(it.minDiatonicStep, seg.note.hand) * px } ?: chordBottomY
                    val hStem = if (beam == null) standaloneH else stemH
                    val outerY = if (seg.note.hand == SheetHand.RIGHT) {
                        min(metrics.trebleTopDp * px, spanTop - if (!seg.durationSpec.isWhole && up) hStem else 0f)
                    } else {
                        max(metrics.bassBottomDp * px, spanBottom + if (!seg.durationSpec.isWhole && !up) hStem else 0f)
                    }
                    val topLimit = metrics.fingeringTopDp * px
                    val bottomLimit = if (overlayState.showPedal && metrics.drawPedalStrip) {
                        metrics.pedalYDp * px - 9f * px
                    } else {
                        tileHPx - 2f * px
                    }
                    val tracker = if (seg.note.hand == SheetHand.LEFT) labelEndLeft else labelEndRight
                    drawChordAnnotations(
                        canvas = canvas,
                        layout = layout,
                        chordStart = seg.chordStart,
                        chordEnd = seg.chordEnd,
                        centerX = centerX,
                        outerY = outerY,
                        topLimit = topLimit,
                        bottomLimit = bottomLimit,
                        labelEndTracker = tracker,
                        badgeTextSize = badgeTextSize,
                        px = px,
                        palette = palette,
                        overlayState = overlayState,
                    )
                }
            }
            idx++
        }

        // 8. Beams (primary + secondary for 16th notes)
        val beamSearch = tileStartBeat - edgeMargin - layout.maxBeamSpanBeats
        var bIdx = SheetEngravingEngine.lowerBound(layout.beamFirstBeats, beamSearch)
        while (bIdx < layout.beams.size) {
            val beam = layout.beams[bIdx]
            if (beam.firstStartBeat > tileEndBeat + edgeMargin) break
            if (beam.lastStartBeat >= tileStartBeat - edgeMargin) {
                val handMatches = layout.handMatches(beam.hand)
                val color = if (handMatches) palette.beamInk.toInt() else palette.inkDim.toInt()
                val stemOffsetX = (if (beam.stemUp) noteRx else -noteRx) * 0.88f
                val extremeY = if (beam.stemUp) {
                    metrics.yForDiatonic(beam.maxDiatonicStep, beam.hand) * px - stemH
                } else {
                    metrics.yForDiatonic(beam.minDiatonicStep, beam.hand) * px + stemH
                }

                strokePaint.color = color
                strokePaint.strokeWidth = max(1.1f, 1.25f * px)
                strokePaint.pathEffect = null

                val stemXs = FloatArray(beam.representativeIndices.size)
                for ((p, repIdx) in beam.representativeIndices.withIndex()) {
                    val rep = layout.segments[repIdx]
                    val baseIdx = if (beam.stemUp) rep.chordStart else rep.chordEnd - 1
                    val ny = metrics.yForDiatonic(layout.segments[baseIdx].diatonicStep, beam.hand) * px
                    val sx = localXPx(layout.segmentStartBeats[repIdx]) + stemOffsetX
                    stemXs[p] = sx
                    canvas.drawLine(sx, ny, sx, extremeY, strokePaint)
                }

                strokePaint.strokeCap = Paint.Cap.BUTT
                strokePaint.strokeWidth = max(2.2f, 3.1f * px)
                canvas.drawLine(stemXs.first(), extremeY, stemXs.last(), extremeY, strokePaint)

                // Secondary beams or stubs for 16th notes
                val secOff = (if (beam.stemUp) 4.6f else -4.6f) * px
                strokePaint.strokeWidth = max(1.8f, 2.3f * px)
                val stubLen = 6.5f * px
                for (p in stemXs.indices) {
                    if (beam.flagsByMember[p] < 2) continue
                    val hasNext = p + 1 < stemXs.size && beam.flagsByMember[p + 1] >= 2
                    val hasPrev = p > 0 && beam.flagsByMember[p - 1] >= 2
                    if (hasNext) {
                        canvas.drawLine(stemXs[p], extremeY + secOff, stemXs[p + 1], extremeY + secOff, strokePaint)
                    } else if (!hasPrev) {
                        val dir = if (p + 1 < stemXs.size) 1f else -1f
                        canvas.drawLine(stemXs[p], extremeY + secOff, stemXs[p] + dir * stubLen, extremeY + secOff, strokePaint)
                    }
                }
                strokePaint.strokeCap = Paint.Cap.ROUND
            }
            bIdx++
        }
    }

    fun drawActiveNotesOverlay(
        canvas: Canvas,
        layout: SheetEngravingLayout,
        metrics: SheetStaffMetrics,
        currentBeat: Double,
        activePlayheadXDp: Float,
        px: Float,
        palette: SheetContrastPalette,
    ) {
        val indices = layout.activeSegmentIndicesAt(currentBeat)
        if (indices.isEmpty()) return
        val noteRx = metrics.noteRxDp * px
        val noteRy = metrics.noteRyDp * px
        val glowR = metrics.lineSpacingDp * 1.25f * px

        for (segIdx in indices) {
            val seg = layout.segments[segIdx]
            val xDp = metrics.xForBeat(seg.beat, currentBeat, activePlayheadXDp) + seg.headOffsetLines * metrics.lineSpacingDp
            if (xDp < metrics.headerWidthDp - 14f || xDp > metrics.widthDp + 14f) continue
            val cx = xDp * px
            val cy = metrics.yForDiatonic(seg.diatonicStep, seg.note.hand) * px
            val isRight = seg.note.hand == SheetHand.RIGHT
            val core = (if (isRight) palette.rightHand else palette.leftHand).toInt()
            val glow = (if (isRight) palette.rightHandGlow else palette.leftHandGlow).toInt()

            fillPaint.shader = RadialGradient(cx, cy, glowR, glow, 0x00000000, Shader.TileMode.CLAMP)
            canvas.drawCircle(cx, cy, glowR, fillPaint)
            fillPaint.shader = null

            drawNotehead(
                canvas = canvas,
                cx = cx,
                cy = cy,
                rx = noteRx + 0.35f * px,
                ry = noteRy + 0.35f * px,
                isHollow = seg.durationSpec.isHollow,
                strokeW = max(1.6f, 2.0f * px),
                fillColor = core,
                hollowBg = palette.hollowFill.toInt(),
            )
        }
    }

    fun drawActivePedalOverlay(
        canvas: Canvas,
        layout: SheetEngravingLayout,
        metrics: SheetStaffMetrics,
        currentBeat: Double,
        activePlayheadXDp: Float,
        activeManual: Boolean,
        px: Float,
        palette: SheetContrastPalette,
    ) {
        val active = layout.activePedalAt(currentBeat) ?: return
        val rawX1 = metrics.xForBeat(active.startBeat, currentBeat, activePlayheadXDp)
        val rawX2 = metrics.xForBeat(active.endBeat, currentBeat, activePlayheadXDp)
        val x1 = max(metrics.headerWidthDp, rawX1) * px
        val x2 = min(metrics.widthDp - 6f, rawX2) * px
        if (x2 - x1 < 8f * px) return
        val pedY = metrics.pedalYDp * px
        val color = palette.pedalActiveInk.toInt()
        val labelW = (if (metrics.isTightHeight) 20f else 23f) * px

        textPaint.typeface = serifBoldItalic
        textPaint.color = color
        textPaint.textSize = (if (metrics.isTightHeight) 8.4f else 9.4f) * px
        textPaint.textAlign = Paint.Align.LEFT
        drawCenteredText(canvas, "Ped.", x1 + 1f * px, pedY, textPaint)
        textPaint.textAlign = Paint.Align.CENTER

        val bracketStart = min(x2 - 4f * px, x1 + labelW)
        if (x2 > bracketStart + 4f * px) {
            strokePaint.color = color
            strokePaint.strokeWidth = max(1.4f, (if (activeManual) 2.0f else 1.6f) * px)
            strokePaint.pathEffect = null
            canvas.drawLine(bracketStart, pedY + 2f * px, x2, pedY + 2f * px, strokePaint)
            if (rawX2 <= metrics.widthDp - 6f) {
                canvas.drawLine(x2, pedY + 2f * px, x2, pedY - 3f * px, strokePaint)
            }
        }
    }

    private fun drawChordAnnotations(
        canvas: Canvas,
        layout: SheetEngravingLayout,
        chordStart: Int,
        chordEnd: Int,
        centerX: Float,
        outerY: Float,
        topLimit: Float,
        bottomLimit: Float,
        labelEndTracker: FloatArray,
        badgeTextSize: Float,
        px: Float,
        palette: SheetContrastPalette,
        overlayState: SheetOverlayState,
    ) {
        val attacks = ArrayList<SheetEngravedSegment>(chordEnd - chordStart)
        for (k in chordStart until chordEnd) {
            val s = layout.segments[k]
            if (!s.isContinuation) attacks.add(s)
        }
        if (attacks.isEmpty()) return

        val first = attacks[0]
        val hasCross = attacks.any { it.note.isCrossover }
        val hasShift = overlayState.badgeMode == SheetBadgeMode.FINGER && attacks.any { it.note.isShifted }

        val labels = ArrayList<String>()
        if (overlayState.badgeMode != SheetBadgeMode.NONE) {
            for (seg in attacks) {
                val txt = SheetNoteBadgeFormatter.format(
                    note = seg.note,
                    mode = overlayState.badgeMode,
                    keySignature = layout.score.keySignature,
                    solfegeSystem = overlayState.solfegeSystem,
                )
                if (txt.isNotEmpty() && txt !in labels) labels.add(txt)
            }
        }
        val badge = labels.joinToString("·")
        if (badge.isEmpty() && !hasCross) return

        val sign = if (first.note.hand == SheetHand.RIGHT) -1f else 1f
        textPaint.typeface = sansBold
        textPaint.textSize = badgeTextSize
        val radius = badgeTextSize * 0.78f
        val textW = if (badge.isNotEmpty()) textPaint.measureText(badge) else 0f
        val half = if (hasShift) {
            if (badge.length <= 1) radius else max(radius, textW * 0.5f + 3.5f * px)
        } else {
            textW * 0.5f
        }
        val crossHalf = 12.5f * px
        val extent = if (hasCross) max(crossHalf, half) else half
        val x = max(centerX, min(centerX + extent + 4f * px, labelEndTracker[0] + extent + 1.5f * px))
        labelEndTracker[0] = x + extent

        val extraCrossGap = if (hasCross && badge.isNotEmpty()) 13.5f * px else 0f
        val rawY = outerY + sign * (radius + (if (hasShift) 5.5f else 3.5f) * px)
        val minCenterY = topLimit + radius + extraCrossGap
        val maxCenterY = max(minCenterY, bottomLimit - radius - extraCrossGap - 1f * px)
        val y = rawY.coerceIn(minCenterY, maxCenterY)

        if (badge.isNotEmpty()) {
            if (hasShift) {
                tmpRect.set(x - half, y - radius, x + half, y + radius)
                fillPaint.color = palette.handShiftFill.toInt()
                canvas.drawRoundRect(tmpRect, radius, radius, fillPaint)
                strokePaint.color = palette.handShiftStroke.toInt()
                strokePaint.strokeWidth = max(1f, 1.25f * px)
                strokePaint.pathEffect = null
                canvas.drawRoundRect(tmpRect, radius, radius, strokePaint)
                textPaint.color = palette.handShiftText.toInt()
            } else {
                textPaint.color = palette.ink.toInt()
            }
            drawCenteredText(canvas, badge, x, y, textPaint)
        }

        if (hasCross) {
            val cy = y + sign * extraCrossGap
            val pillH = 11.5f * px
            val tag = sanitizeSheetLegendLabel(overlayState.crossHandLabel, "Cross")
            textPaint.typeface = sansBold
            textPaint.textSize = 7.2f * px
            val tagHalf = max(crossHalf, textPaint.measureText(tag) * 0.5f + 4f * px)
            tmpRect.set(x - tagHalf, cy - pillH * 0.5f, x + tagHalf, cy + pillH * 0.5f)
            fillPaint.color = palette.crossHandFill.toInt()
            canvas.drawRoundRect(tmpRect, pillH * 0.5f, pillH * 0.5f, fillPaint)
            strokePaint.color = palette.crossHandStroke.toInt()
            strokePaint.strokeWidth = max(0.9f, 1.0f * px)
            strokePaint.pathEffect = null
            canvas.drawRoundRect(tmpRect, pillH * 0.5f, pillH * 0.5f, strokePaint)
            textPaint.color = palette.crossHandText.toInt()
            drawCenteredText(canvas, tag, x, cy, textPaint)
        }
    }

    private fun drawNotehead(
        canvas: Canvas,
        cx: Float,
        cy: Float,
        rx: Float,
        ry: Float,
        isHollow: Boolean,
        strokeW: Float,
        fillColor: Int,
        hollowBg: Int,
    ) {
        canvas.save()
        canvas.translate(cx, cy)
        canvas.rotate(-18f)
        tmpRect.set(-rx, -ry, rx, ry)
        if (isHollow) {
            fillPaint.color = hollowBg
            canvas.drawOval(tmpRect, fillPaint)
            strokePaint.color = fillColor
            strokePaint.strokeWidth = strokeW
            strokePaint.pathEffect = null
            canvas.drawOval(tmpRect, strokePaint)
        } else {
            fillPaint.color = fillColor
            canvas.drawOval(tmpRect, fillPaint)
        }
        canvas.restore()
    }

    private fun drawStemFlags(
        canvas: Canvas,
        stemX: Float,
        stemTipY: Float,
        stemUp: Boolean,
        flags: Int,
        unit: Float,
        color: Int,
    ) {
        canvas.save()
        canvas.translate(stemX, stemTipY)
        canvas.scale(unit, if (stemUp) unit else -unit)
        fillPaint.color = color
        for (i in 0 until flags) {
            tmpPath.reset()
            tmpPath.moveTo(-0.6f, 0f)
            tmpPath.lineTo(0.6f, 0f)
            tmpPath.cubicTo(1.6f, 7f, 13.6f, 8f, 7.6f, 21f)
            tmpPath.cubicTo(9.6f, 10f, 3.6f, 10f, -0.6f, 6f)
            tmpPath.close()
            canvas.drawPath(tmpPath, fillPaint)
            canvas.translate(0f, 7f)
        }
        canvas.restore()
    }

    private fun drawArpeggioWave(
        canvas: Canvas,
        waveX: Float,
        topY: Float,
        bottomY: Float,
        unit: Float,
        color: Int,
    ) {
        val span = max(16.5f * unit, bottomY - topY)
        val halfWaves = max(3, (span / (5.5f * unit)).roundToInt())
        val stepY = span / halfWaves
        tmpPath.reset()
        tmpPath.moveTo(waveX, topY)
        for (i in 0 until halfWaves) {
            val dx = if (i % 2 == 0) -2.1f else 2.1f
            tmpPath.quadTo(waveX + dx * unit, topY + (i + 0.5f) * stepY, waveX, topY + (i + 1) * stepY)
        }
        strokePaint.color = color
        strokePaint.strokeWidth = max(1f, 1.45f * unit)
        strokePaint.pathEffect = null
        canvas.drawPath(tmpPath, strokePaint)
    }

    private fun drawGrandBrace(
        canvas: Canvas,
        x: Float,
        topY: Float,
        bottomY: Float,
        px: Float,
        color: Int,
    ) {
        val midY = (topY + bottomY) * 0.5f
        val h = bottomY - topY
        tmpPath.reset()
        tmpPath.moveTo(x, topY + 1f * px)
        tmpPath.cubicTo(x - 6.5f * px, topY + h * 0.20f, x, midY - h * 0.08f, x - 5.5f * px, midY)
        tmpPath.cubicTo(x, midY + h * 0.08f, x - 6.5f * px, bottomY - h * 0.20f, x, bottomY - 1f * px)
        strokePaint.color = color
        strokePaint.strokeWidth = max(1.4f, 2.0f * px)
        strokePaint.pathEffect = null
        canvas.drawPath(tmpPath, strokePaint)
    }

    private fun drawTrebleClefVector(canvas: Canvas, cx: Float, trebleTop: Float, lineSpacing: Float, color: Int) {
        val scale = (lineSpacing * 4f) / 40f
        canvas.save()
        canvas.translate(cx - 24f * scale, trebleTop)
        canvas.scale(scale, scale)

        strokePaint.color = color
        strokePaint.strokeWidth = 2.6f
        strokePaint.pathEffect = null

        // Inner G-line spiral
        tmpPath.reset()
        tmpPath.moveTo(21f, 31f)
        tmpPath.cubicTo(14f, 31f, 10f, 25f, 11f, 18f)
        tmpPath.cubicTo(12f, 10f, 20f, 5f, 27f, 5f)
        tmpPath.cubicTo(34f, 5f, 37f, 10f, 37f, 16f)
        tmpPath.cubicTo(37f, 22f, 32f, 27f, 25f, 27f)
        tmpPath.cubicTo(20f, 27f, 17f, 23f, 17f, 19f)
        tmpPath.cubicTo(17f, 16f, 20f, 13f, 24f, 13f)
        tmpPath.cubicTo(27f, 13f, 29f, 15f, 29f, 18f)
        canvas.drawPath(tmpPath, strokePaint)

        // Central spine loop & descending tail (refined proportions to clear compact top legend)
        tmpPath.reset()
        tmpPath.moveTo(25f, 36f)
        tmpPath.cubicTo(25f, 24f, 23f, -1f, 23f, -6f)
        tmpPath.cubicTo(23f, -11.5f, 28.5f, -13.5f, 31.5f, -11f)
        tmpPath.cubicTo(35f, -7.5f, 32.5f, 0f, 24f, 6.5f)
        tmpPath.cubicTo(16f, 12.5f, 10f, 18f, 10f, 25f)
        tmpPath.cubicTo(10f, 33f, 17f, 37f, 24f, 36f)
        tmpPath.cubicTo(32f, 35f, 37f, 28f, 37f, 20f)
        canvas.drawPath(tmpPath, strokePaint)

        tmpPath.reset()
        tmpPath.moveTo(25f, 36f)
        tmpPath.lineTo(25f, 44.5f)
        tmpPath.cubicTo(25f, 48.5f, 21f, 51f, 16.5f, 50f)
        tmpPath.cubicTo(12.5f, 49f, 11.5f, 45.5f, 13.5f, 44f)
        canvas.drawPath(tmpPath, strokePaint)

        fillPaint.color = color
        canvas.drawCircle(14.2f, 45.0f, 2.0f, fillPaint)
        canvas.restore()
    }

    private fun drawBassClefVector(canvas: Canvas, cx: Float, bassTop: Float, lineSpacing: Float, color: Int) {
        val scale = (lineSpacing * 4f) / 40f
        canvas.save()
        canvas.translate(cx - 16f * scale, bassTop + 1f * scale)
        canvas.scale(scale, scale)

        strokePaint.color = color
        strokePaint.strokeWidth = 3.2f
        strokePaint.pathEffect = null

        tmpPath.reset()
        tmpPath.moveTo(9f, 10f)
        tmpPath.cubicTo(11f, 2f, 22f, 0f, 26f, 8f)
        tmpPath.cubicTo(30f, 16f, 24f, 29f, 10f, 35f)
        canvas.drawPath(tmpPath, strokePaint)

        fillPaint.color = color
        canvas.drawCircle(11f, 10.5f, 3.2f, fillPaint)
        // Two F-line dots (above & below 4th line)
        canvas.drawCircle(31.5f, 6.2f, 2.1f, fillPaint)
        canvas.drawCircle(31.5f, 14.8f, 2.1f, fillPaint)
        canvas.restore()
    }

    private fun drawAccidentalVector(canvas: Canvas, glyph: String, cx: Float, cy: Float, size: Float, color: Int) {
        val s = size * 0.5f
        strokePaint.color = color
        strokePaint.pathEffect = null
        when (glyph) {
            "♯" -> {
                strokePaint.strokeWidth = max(1f, s * 0.22f)
                val vx = s * 0.34f
                canvas.drawLine(cx - vx, cy - s * 1.05f, cx - vx, cy + s * 1.05f, strokePaint)
                canvas.drawLine(cx + vx, cy - s * 1.15f, cx + vx, cy + s * 0.95f, strokePaint)
                strokePaint.strokeWidth = max(1.4f, s * 0.34f)
                canvas.drawLine(cx - s * 0.68f, cy - s * 0.24f, cx + s * 0.68f, cy - s * 0.44f, strokePaint)
                canvas.drawLine(cx - s * 0.68f, cy + s * 0.42f, cx + s * 0.68f, cy + s * 0.22f, strokePaint)
            }
            "♭" -> {
                strokePaint.strokeWidth = max(1f, s * 0.24f)
                val sx = cx - s * 0.28f
                canvas.drawLine(sx, cy - s * 1.25f, sx, cy + s * 0.68f, strokePaint)
                tmpPath.reset()
                tmpPath.moveTo(sx, cy + s * 0.08f)
                tmpPath.cubicTo(sx + s * 0.72f, cy - s * 0.42f, sx + s * 0.95f, cy + s * 0.16f, sx, cy + s * 0.68f)
                canvas.drawPath(tmpPath, strokePaint)
            }
            "♮" -> {
                strokePaint.strokeWidth = max(1f, s * 0.21f)
                val vx = s * 0.30f
                canvas.drawLine(cx - vx, cy - s * 1.12f, cx - vx, cy + s * 0.46f, strokePaint)
                canvas.drawLine(cx + vx, cy - s * 0.46f, cx + vx, cy + s * 1.12f, strokePaint)
                strokePaint.strokeWidth = max(1.3f, s * 0.32f)
                canvas.drawLine(cx - vx, cy - s * 0.32f, cx + vx, cy - s * 0.48f, strokePaint)
                canvas.drawLine(cx - vx, cy + s * 0.48f, cx + vx, cy + s * 0.32f, strokePaint)
            }
        }
    }

    private fun drawRestVector(canvas: Canvas, kind: SheetRestKind, cx: Float, cy: Float, ls: Float, color: Int) {
        fillPaint.color = color
        strokePaint.color = color
        strokePaint.pathEffect = null
        when (kind) {
            SheetRestKind.WHOLE -> {
                // Hangs below the 4th staff line
                val y = cy - ls
                tmpRect.set(cx - ls * 0.55f, y, cx + ls * 0.55f, y + ls * 0.5f)
                canvas.drawRect(tmpRect, fillPaint)
            }
            SheetRestKind.HALF -> {
                // Sits on the 3rd (middle) staff line
                tmpRect.set(cx - ls * 0.55f, cy - ls * 0.5f, cx + ls * 0.55f, cy)
                canvas.drawRect(tmpRect, fillPaint)
            }
            SheetRestKind.QUARTER -> {
                strokePaint.strokeWidth = max(1.2f, ls * 0.20f)
                tmpPath.reset()
                tmpPath.moveTo(cx - ls * 0.22f, cy - ls * 1.15f)
                tmpPath.lineTo(cx + ls * 0.30f, cy - ls * 0.42f)
                tmpPath.lineTo(cx - ls * 0.24f, cy + ls * 0.16f)
                tmpPath.lineTo(cx + ls * 0.32f, cy + ls * 0.85f)
                tmpPath.cubicTo(cx - ls * 0.10f, cy + ls * 0.60f, cx - ls * 0.34f, cy + ls * 0.92f, cx + ls * 0.06f, cy + ls * 1.24f)
                canvas.drawPath(tmpPath, strokePaint)
            }
            SheetRestKind.EIGHTH -> {
                strokePaint.strokeWidth = max(1.1f, ls * 0.16f)
                canvas.drawCircle(cx - ls * 0.18f, cy - ls * 0.34f, ls * 0.22f, fillPaint)
                canvas.drawLine(cx - ls * 0.14f, cy - ls * 0.24f, cx + ls * 0.26f, cy - ls * 0.42f, strokePaint)
                canvas.drawLine(cx + ls * 0.26f, cy - ls * 0.42f, cx - ls * 0.12f, cy + ls * 0.95f, strokePaint)
            }
            SheetRestKind.SIXTEENTH -> {
                strokePaint.strokeWidth = max(1.05f, ls * 0.15f)
                canvas.drawCircle(cx - ls * 0.10f, cy - ls * 0.62f, ls * 0.20f, fillPaint)
                canvas.drawCircle(cx - ls * 0.28f, cy + ls * 0.06f, ls * 0.20f, fillPaint)
                canvas.drawLine(cx + ls * 0.30f, cy - ls * 0.68f, cx - ls * 0.18f, cy + ls * 1.10f, strokePaint)
                canvas.drawLine(cx - ls * 0.06f, cy - ls * 0.54f, cx + ls * 0.26f, cy - ls * 0.68f, strokePaint)
                canvas.drawLine(cx - ls * 0.24f, cy + ls * 0.14f, cx + ls * 0.10f, cy + ls * 0.00f, strokePaint)
            }
        }
    }

    private fun drawCenteredText(canvas: Canvas, text: String, x: Float, centerY: Float, paint: Paint) {
        val fm = paint.fontMetrics
        val baseline = centerY - (fm.ascent + fm.descent) * 0.5f
        canvas.drawText(text, x, baseline, paint)
    }
}
