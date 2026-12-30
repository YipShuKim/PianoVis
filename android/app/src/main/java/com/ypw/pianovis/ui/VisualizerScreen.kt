package com.ypw.pianovis.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.GraphicEq
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ypw.pianovis.app.AdaptiveLayoutMetrics
import com.ypw.pianovis.app.LocalAppStrings
import com.ypw.pianovis.app.LocalPianoTheme
import com.ypw.pianovis.app.PianoFont
import com.ypw.pianovis.app.glassCapsule
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Full-featured concert visualizer screen hosting:
 * - Adaptive Top HUD (single-row on wide/landscape, compact 2-row on portrait)
 * - Pluggable `stage3dSlot` and `sheetMusicSlot` with foldable tabletop hinge split
 * - Solfège ribbon overlay, LH/RH velocity meter, Reset Camera pill
 * - Exact iOS-parity centered ControlBar with waveform progress scrubber
 */
@Composable
fun VisualizerScreen(
    state: PianoVisUiState,
    metrics: AdaptiveLayoutMetrics,
    callbacks: PianoVisUiCallbacks,
    stage3dSlot: Stage3DSlot,
    sheetMusicSlot: SheetMusicSlot,
    modifier: Modifier = Modifier,
) {
    val song = state.currentSong ?: return
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val settings = state.settings
    val playback = state.playback

    val stageBackdrop = if (theme.isDark) Color(0xFF090C14) else Color(0xFFE6EAF2)

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(theme.background),
    ) {
        // 1. Top Concert HUD Bar
        VisualizerTopHud(
            song = song,
            state = state,
            metrics = metrics,
            callbacks = callbacks,
        )

        // 2. Main Stage Workspace (supports foldable tabletop hinge split in Sheet mode)
        BoxWithConstraints(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .background(stageBackdrop),
        ) {
            val stageHeightDp = maxHeight.value
            val sheetHeightDp = metrics.sheetPaneHeight(stageHeightDp)
            val hingeGapDp = if (metrics.isTabletopMode) {
                metrics.hingeBounds?.height?.coerceIn(0f, 36f) ?: 0f
            } else {
                0f
            }
            val showSheet = settings.mode == UiVisualizerMode.SHEET

            Column(modifier = Modifier.fillMaxSize()) {
                if (showSheet) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(sheetHeightDp.dp)
                            .background(if (theme.isDark) Color(0xFF11151E) else Color(0xFFFAF7F0))
                            .padding(
                                start = metrics.safeAreaInsets.start.dp,
                                end = metrics.safeAreaInsets.end.dp,
                            )
                            .border(
                                width = 1.dp,
                                color = Color(0xFFD4AF5A).copy(alpha = 0.34f),
                            )
                            .testTag("visualizer.sheetPane"),
                    ) {
                        sheetMusicSlot(Modifier.fillMaxSize())
                    }
                    if (hingeGapDp > 0f) {
                        Spacer(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(hingeGapDp.dp)
                                .background(theme.background)
                        )
                    }
                }

                // 3D Stage always stays mounted for zero context loss
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .testTag("visualizer.stage3dPane"),
                ) {
                    stage3dSlot(Modifier.fillMaxSize())

                    // Stage Overlays: Solfège Ribbon, Velocity Meter, Loading Samples, Reset Camera pill
                    StageOverlays(
                        settings = settings,
                        playback = playback,
                        metrics = metrics,
                        callbacks = callbacks,
                        modifier = Modifier.fillMaxSize(),
                    )
                }
            }
        }

        // 3. Bottom Centered Console Control Bar
        ControlBar(
            song = song,
            settings = settings,
            playback = playback,
            playlist = state.playlist,
            metrics = metrics,
            callbacks = callbacks,
        )
    }
}

@Composable
private fun VisualizerTopHud(
    song: UiSongSummary,
    state: PianoVisUiState,
    metrics: AdaptiveLayoutMetrics,
    callbacks: PianoVisUiCallbacks,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val topPad = (metrics.safeAreaInsets.top + metrics.hudTopPadding).dp
    val bottomPad = metrics.hudVerticalPadding.dp
    val startPad = (metrics.safeAreaInsets.start + metrics.hudStartPadding).dp
    val endPad = (metrics.safeAreaInsets.end + metrics.hudEndPadding).dp
    val iconSize = if (metrics.isCompactHeight) 28.dp else 32.dp

    val hudBrush = Brush.verticalGradient(
        colors = if (theme.isDark) {
            listOf(Color(0xFF0C0F16).copy(alpha = 0.97f), Color(0xFF0A0C12).copy(alpha = 0.95f))
        } else {
            listOf(Color(0xFFFCF9F2).copy(alpha = 0.97f), Color(0xFFF3ECE0).copy(alpha = 0.96f))
        }
    )

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(hudBrush),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = startPad, end = endPad, top = topPad, bottom = bottomPad),
            verticalArrangement = Arrangement.spacedBy(if (metrics.isCompactHeight) 3.dp else 5.dp),
        ) {
            if (metrics.isHudSingleRow) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    HudBackAndTitle(
                        song = song,
                        metrics = metrics,
                        onBack = callbacks.onBack,
                        onOpenComposer = {
                            callbacks.onOpenComposerSongs(song.composer, song.composerKey)
                        },
                        onOpenSongInfo = { callbacks.onSetShowSongInfo(true) },
                        titleMaxWidth = if (metrics.isWide) 230.dp else if (metrics.isTightSingleRowHud) 128.dp else 170.dp,
                    )

                    ModeToggleSegmented(
                        mode = state.settings.mode,
                        compact = metrics.isCompactHeight || metrics.isTightSingleRowHud,
                        onChangeMode = { next -> callbacks.onUpdateSettings { it.copy(mode = next) } },
                    )

                    HudBadgesStrip(
                        song = song,
                        playback = state.playback,
                        compact = metrics.isCompactHeight || metrics.isTightSingleRowHud,
                        modifier = Modifier.weight(1f),
                    )

                    if (state.playback.showFpsBadge && state.playback.fps != null) {
                        FpsBadgePill(fps = state.playback.fps, compact = true)
                    }

                    LanguageMenu(
                        currentLanguage = state.language,
                        onSelectLanguage = callbacks.onSelectLanguage,
                        size = iconSize,
                    )

                    HudIconButton(
                        icon = if (state.settings.isDarkTheme) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                        contentDescription = strings.text("native.toggleTheme"),
                        size = iconSize,
                        tint = theme.goldBright,
                        onClick = callbacks.onToggleTheme,
                        testTag = "visualizer.themeButton",
                    )

                    HudIconButton(
                        icon = Icons.Rounded.Settings,
                        contentDescription = strings.text("ui.visualizer.settings"),
                        size = iconSize,
                        tint = theme.textSecondary,
                        onClick = { callbacks.onSetShowSettings(true) },
                        testTag = "visualizer.settingsButton",
                    )
                }
            } else {
                // Row 1: Back, Title/Composer, Info, Mode Toggle, Settings
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    HudBackAndTitle(
                        song = song,
                        metrics = metrics,
                        onBack = callbacks.onBack,
                        onOpenComposer = {
                            callbacks.onOpenComposerSongs(song.composer, song.composerKey)
                        },
                        onOpenSongInfo = { callbacks.onSetShowSongInfo(true) },
                        modifier = Modifier.weight(1f),
                    )

                    ModeToggleSegmented(
                        mode = state.settings.mode,
                        compact = true,
                        onChangeMode = { next -> callbacks.onUpdateSettings { it.copy(mode = next) } },
                    )

                    HudIconButton(
                        icon = Icons.Rounded.Settings,
                        contentDescription = strings.text("ui.visualizer.settings"),
                        size = iconSize,
                        tint = theme.textSecondary,
                        onClick = { callbacks.onSetShowSettings(true) },
                        testTag = "visualizer.settingsButton",
                    )
                }

                // Row 2: Scrollable theory badges + pinned FPS, Language, Theme
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    HudBadgesStrip(
                        song = song,
                        playback = state.playback,
                        compact = true,
                        modifier = Modifier.weight(1f),
                    )
                    if (state.playback.showFpsBadge && state.playback.fps != null) {
                        FpsBadgePill(fps = state.playback.fps, compact = true)
                    }
                    LanguageMenu(
                        currentLanguage = state.language,
                        onSelectLanguage = callbacks.onSelectLanguage,
                        size = 28.dp,
                    )
                    HudIconButton(
                        icon = if (state.settings.isDarkTheme) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                        contentDescription = strings.text("native.toggleTheme"),
                        size = 28.dp,
                        tint = theme.goldBright,
                        onClick = callbacks.onToggleTheme,
                        testTag = "visualizer.themeButton",
                    )
                }
            }
        }

        // Bottom hairline
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(1.dp)
                .background(theme.borderHairline)
        )
    }
}

@Composable
private fun HudBackAndTitle(
    song: UiSongSummary,
    metrics: AdaptiveLayoutMetrics,
    onBack: () -> Unit,
    onOpenComposer: () -> Unit,
    onOpenSongInfo: () -> Unit,
    modifier: Modifier = Modifier,
    titleMaxWidth: Dp? = null,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val backDesc = strings.text("ui.visualizer.backToLibrary")
    val infoDesc = strings.text("ui.visualizer.songInfo")

    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        // Back button
        Row(
            modifier = Modifier
                .height(if (metrics.isCompactHeight) 30.dp else 36.dp)
                .clip(CircleShape)
                .background(theme.surfaceHover)
                .border(0.9.dp, theme.borderHairline, CircleShape)
                .clickable(onClick = onBack)
                .padding(horizontal = if (metrics.showBackButtonLabel) 12.dp else 9.dp)
                .semantics { contentDescription = backDesc }
                .testTag("visualizer.back"),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Icon(
                imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                contentDescription = null,
                tint = theme.textPrimary,
                modifier = Modifier.size(16.dp),
            )
            if (metrics.showBackButtonLabel) {
                Text(
                    text = backDesc,
                    style = PianoFont.body(12.sp, FontWeight.SemiBold),
                    color = theme.textPrimary,
                    maxLines = 1,
                )
            }
        }

        // Title + clickable composer
        val titleModifier = if (titleMaxWidth != null) {
            Modifier.widthIn(max = titleMaxWidth)
        } else {
            Modifier.weight(1f)
        }
        Column(modifier = titleModifier) {
            Text(
                text = song.title,
                style = PianoFont.body(
                    size = if (metrics.isCompactHeight) 12.5.sp else 14.sp,
                    weight = FontWeight.Bold,
                ),
                color = theme.textPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.testTag("playingTrack.${song.id}"),
            )
            if (song.composer.isNotBlank()) {
                Text(
                    text = song.composer,
                    style = PianoFont.body(10.5.sp, FontWeight.Medium),
                    color = theme.textMuted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier
                        .clickable(onClick = onOpenComposer)
                        .testTag("playingComposer"),
                )
            }
        }

        // Song Info button
        Row(
            modifier = Modifier
                .height(if (metrics.isCompactHeight) 28.dp else 30.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(theme.surfaceHover)
                .border(0.8.dp, theme.borderHairline, RoundedCornerShape(8.dp))
                .clickable(onClick = onOpenSongInfo)
                .padding(horizontal = if (metrics.showInfoButtonLabel) 9.dp else 7.dp)
                .semantics { contentDescription = infoDesc }
                .testTag("visualizer.infoButton"),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(3.dp),
        ) {
            Icon(
                imageVector = Icons.AutoMirrored.Rounded.MenuBook,
                contentDescription = null,
                tint = theme.gold,
                modifier = Modifier.size(14.dp),
            )
            if (metrics.showInfoButtonLabel) {
                Text(
                    text = infoDesc,
                    style = PianoFont.body(11.sp, FontWeight.SemiBold),
                    color = theme.goldBright,
                    maxLines = 1,
                )
            }
        }
    }
}

@Composable
private fun ModeToggleSegmented(
    mode: UiVisualizerMode,
    compact: Boolean,
    onChangeMode: (UiVisualizerMode) -> Unit,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val height = if (compact) 28.dp else 32.dp
    val aria = strings.text("ui.visualizer.viewModeAria")

    Row(
        modifier = Modifier
            .height(height)
            .clip(CircleShape)
            .background(theme.surfaceHover)
            .border(0.8.dp, theme.borderHairline, CircleShape)
            .padding(2.dp)
            .semantics { contentDescription = aria }
            .testTag("visualizer.modeToggle"),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        ModeSegmentButton(
            label = strings.text("ui.visualizer.modeWaterfall"),
            selected = mode == UiVisualizerMode.WATERFALL,
            compact = compact,
            onClick = { onChangeMode(UiVisualizerMode.WATERFALL) },
            testTag = "visualizer.mode.waterfall",
        )
        ModeSegmentButton(
            label = strings.text("ui.visualizer.modeSheet"),
            selected = mode == UiVisualizerMode.SHEET,
            compact = compact,
            onClick = { onChangeMode(UiVisualizerMode.SHEET) },
            testTag = "visualizer.mode.sheet",
        )
    }
}

@Composable
private fun ModeSegmentButton(
    label: String,
    selected: Boolean,
    compact: Boolean,
    onClick: () -> Unit,
    testTag: String,
) {
    val theme = LocalPianoTheme.current
    Box(
        modifier = Modifier
            .fillMaxHeight()
            .clip(CircleShape)
            .background(
                if (selected) {
                    Brush.linearGradient(listOf(Color(0xFFF5C85B), Color(0xFFD4AF5A)))
                } else {
                    Brush.linearGradient(listOf(Color.Transparent, Color.Transparent))
                }
            )
            .clickable(onClick = onClick)
            .padding(horizontal = if (compact) 7.dp else 10.dp)
            .testTag(testTag),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = label,
            style = PianoFont.body(
                size = if (compact) 10.sp else 11.5.sp,
                weight = if (selected) FontWeight.Bold else FontWeight.Medium,
            ),
            color = if (selected) Color(0xFF141008) else theme.textSecondary,
            maxLines = 1,
        )
    }
}

@Composable
private fun HudBadgesStrip(
    song: UiSongSummary,
    playback: UiPlaybackHudState,
    compact: Boolean,
    modifier: Modifier = Modifier,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val measureText = if (playback.isPickup) {
        strings.text(
            "native.pickupBeat",
            mapOf("p0" to playback.currentBeatInMeasure.toString(), "p1" to playback.beatsPerMeasure.toString()),
        )
    } else {
        strings.text(
            if (compact) "native.compactMeasureBeat" else "native.measureBeat",
            mapOf(
                "p0" to playback.currentMeasure.toString(),
                "p1" to playback.currentBeatInMeasure.toString(),
                "p2" to playback.beatsPerMeasure.toString(),
            ),
        )
    }

    val badgeScroll = rememberScrollState()
    Row(
        modifier = modifier
            .graphicsLayer(compositingStrategy = CompositingStrategy.Offscreen)
            .drawWithContent {
                drawContent()
                val fadePx = 16.dp.toPx().coerceAtMost(size.width * 0.2f)
                if (fadePx > 0f) {
                    if (badgeScroll.canScrollBackward) {
                        drawRect(
                            brush = Brush.horizontalGradient(
                                colors = listOf(Color.Transparent, Color.Black),
                                startX = 0f,
                                endX = fadePx,
                            ),
                            blendMode = BlendMode.DstIn,
                        )
                    }
                    if (badgeScroll.canScrollForward) {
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
            .horizontalScroll(badgeScroll),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp),
    ) {
        HudTheoryChip(song.keySignatureLabel, compact, accent = theme.goldBright)
        HudTheoryChip("${playback.timeSignatureNumerator}/${playback.timeSignatureDenominator}", compact)
        HudTheoryChip("${playback.effectiveBpm.roundToInt()} BPM", compact)
        HudTheoryChip(measureText, compact)
        if (playback.dynamicMarking.isNotBlank()) {
            HudTheoryChip(
                text = UiFormatters.dynamicMarkingLabel(playback.dynamicMarking, strings),
                compact = compact,
                accent = theme.rightHandBright,
            )
        }
        if (playback.effectivePedalActive) {
            HudTheoryChip(
                text = strings.text("ui.visualizer.sustainShort"),
                compact = compact,
                accent = theme.goldBright,
                highlighted = true,
            )
        }
    }
}

@Composable
private fun HudTheoryChip(
    text: String,
    compact: Boolean,
    accent: Color? = null,
    highlighted: Boolean = false,
) {
    val theme = LocalPianoTheme.current
    val fg = accent ?: theme.textSecondary
    Box(
        modifier = Modifier
            .height(if (compact) 23.dp else 26.dp)
            .clip(CircleShape)
            .background(if (highlighted) theme.goldSoft else theme.surfaceHover)
            .border(0.7.dp, if (highlighted) theme.borderGold else theme.borderHairline, CircleShape)
            .padding(horizontal = if (compact) 7.dp else 8.5.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = text,
            style = PianoFont.mono(if (compact) 9.5.sp else 10.5.sp, FontWeight.SemiBold),
            color = fg,
            maxLines = 1,
        )
    }
}

@Composable
private fun FpsBadgePill(fps: Int, compact: Boolean) {
    val theme = LocalPianoTheme.current
    val color = when {
        fps >= 55 -> theme.emerald
        fps >= 40 -> theme.goldBright
        else -> theme.rose
    }
    Text(
        text = "$fps FPS",
        style = PianoFont.mono(if (compact) 9.5.sp else 10.sp, FontWeight.Bold),
        color = color,
        maxLines = 1,
        modifier = Modifier
            .clip(CircleShape)
            .background(theme.surface)
            .border(0.7.dp, color.copy(alpha = 0.45f), CircleShape)
            .padding(horizontal = 6.dp, vertical = 3.dp)
            .testTag("visualizer.fpsBadge"),
    )
}

@Composable
private fun HudIconButton(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    contentDescription: String,
    size: Dp,
    tint: Color,
    onClick: () -> Unit,
    testTag: String,
) {
    val theme = LocalPianoTheme.current
    Box(
        modifier = Modifier
            .size(size)
            .clip(RoundedCornerShape(8.dp))
            .background(theme.surfaceHover)
            .border(0.8.dp, theme.borderHairline, RoundedCornerShape(8.dp))
            .clickable(onClick = onClick)
            .semantics { this.contentDescription = contentDescription }
            .testTag(testTag),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = tint,
            modifier = Modifier.size(size * 0.56f),
        )
    }
}

@Composable
private fun StageOverlays(
    settings: UiVisualizerSettings,
    playback: UiPlaybackHudState,
    metrics: AdaptiveLayoutMetrics,
    callbacks: PianoVisUiCallbacks,
    modifier: Modifier = Modifier,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val compact = metrics.isCompactHeight || metrics.stageOverlayUsesSeparateRows
    val showRibbon = settings.mode == UiVisualizerMode.WATERFALL &&
        settings.showLyricsBar &&
        playback.solfegePhrases.isNotEmpty()

    Box(
        modifier = modifier.padding(
            start = (metrics.safeAreaInsets.start + max(8f, metrics.hudStartPadding)).dp,
            end = (metrics.safeAreaInsets.end + max(8f, metrics.hudEndPadding)).dp,
            top = 8.dp,
            bottom = 8.dp,
        )
    ) {
        // Top-left: Subtle LH/RH Velocity Meter
        VelocityMeterPill(
            leftVelocity = playback.leftVelocity,
            rightVelocity = playback.rightVelocity,
            compact = compact,
            modifier = Modifier.align(Alignment.TopStart),
        )

        // Top-right: Reset Camera pill and/or Loading Samples pill (stacked cleanly, zero overlap)
        Column(
            modifier = Modifier.align(Alignment.TopEnd),
            horizontalAlignment = Alignment.End,
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            AnimatedVisibility(
                visible = playback.cameraAdjusted,
                enter = fadeIn(),
                exit = fadeOut(),
            ) {
                Row(
                    modifier = Modifier
                        .glassCapsule(theme = theme, active = true)
                        .clickable(onClick = callbacks.onResetCamera)
                        .padding(horizontal = 10.dp, vertical = 5.dp)
                        .testTag("visualizer.resetCamera"),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Refresh,
                        contentDescription = null,
                        tint = theme.goldBright,
                        modifier = Modifier.size(13.dp),
                    )
                    Text(
                        text = strings.text("ui.common.resetView"),
                        style = PianoFont.body(11.sp, FontWeight.Bold),
                        color = theme.goldBright,
                        maxLines = 1,
                    )
                }
            }

            if (playback.isLoadingSamples) {
                Row(
                    modifier = Modifier
                        .glassCapsule(theme = theme)
                        .padding(horizontal = 9.dp, vertical = 4.dp)
                        .testTag("visualizer.loadingSamples"),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.GraphicEq,
                        contentDescription = null,
                        tint = theme.goldBright,
                        modifier = Modifier.size(12.dp),
                    )
                    Text(
                        text = strings.text("native.loadingSamples"),
                        style = PianoFont.body(10.sp, FontWeight.SemiBold),
                        color = theme.textSecondary,
                        maxLines = 1,
                    )
                }
            }
        }

        // Top-center / bottom-center: Solfège Ribbon (or compact restore button when hidden)
        if (showRibbon) {
            val ribbonAtBottom = compact && metrics.isPortraitPhone
            val ribbonTopOffset = if (!ribbonAtBottom && metrics.widthDp < 980f) 34.dp else 0.dp
            SolfegeRibbon(
                phrases = playback.solfegePhrases,
                activeIndex = playback.activeSolfegeIndex,
                anchorIndex = playback.anchorSolfegeIndex,
                solfegeSystem = settings.solfegeSystem,
                compact = compact,
                onChangeSolfegeSystem = { sys ->
                    callbacks.onUpdateSettings { it.copy(solfegeSystem = sys) }
                },
                onHideBar = {
                    callbacks.onUpdateSettings { it.copy(showLyricsBar = false) }
                },
                modifier = Modifier
                    .align(if (ribbonAtBottom) Alignment.BottomCenter else Alignment.TopCenter)
                    .padding(top = ribbonTopOffset)
                    .widthIn(max = 680.dp),
            )
        } else if (settings.mode == UiVisualizerMode.WATERFALL && !settings.showLyricsBar && playback.solfegePhrases.isNotEmpty()) {
            Row(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .glassCapsule(theme = theme)
                    .clickable { callbacks.onUpdateSettings { it.copy(showLyricsBar = true) } }
                    .padding(horizontal = 9.dp, vertical = 4.dp)
                    .testTag("visualizer.showSolfegeBar"),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Icon(
                    imageVector = Icons.Rounded.MusicNote,
                    contentDescription = null,
                    tint = theme.gold,
                    modifier = Modifier.size(12.dp),
                )
                Text(
                    text = strings.text("ui.lyricsBar.showBarBtn"),
                    style = PianoFont.body(10.5.sp, FontWeight.SemiBold),
                    color = theme.textSecondary,
                    maxLines = 1,
                )
            }
        }
    }
}

@Composable
private fun VelocityMeterPill(
    leftVelocity: Float,
    rightVelocity: Float,
    compact: Boolean,
    modifier: Modifier = Modifier,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val barWidth = if (compact) 36.dp else 48.dp
    val lh = leftVelocity.coerceIn(0f, 1f)
    val rh = rightVelocity.coerceIn(0f, 1f)

    Row(
        modifier = modifier
            .glassCapsule(theme = theme)
            .padding(horizontal = 7.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        if (!compact) {
            Icon(
                imageVector = Icons.Rounded.Tune,
                contentDescription = strings.text("ui.visualizer.velocityLabel"),
                tint = theme.textMuted,
                modifier = Modifier.size(12.dp),
            )
        }
        VelocityMiniBar(label = strings.text("ui.common.leftHand"), value = lh, color = theme.leftHand, width = barWidth)
        VelocityMiniBar(label = strings.text("ui.common.rightHand"), value = rh, color = theme.rightHand, width = barWidth)
    }
}

@Composable
private fun VelocityMiniBar(
    label: String,
    value: Float,
    color: Color,
    width: Dp,
) {
    val theme = LocalPianoTheme.current
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(3.dp),
    ) {
        Text(
            text = label,
            style = PianoFont.mono(9.sp, FontWeight.Bold),
            color = color,
            maxLines = 1,
        )
        Box(
            modifier = Modifier
                .width(width)
                .height(5.dp)
                .clip(CircleShape)
                .background(if (theme.isDark) Color.White.copy(alpha = 0.12f) else Color.Black.copy(alpha = 0.12f)),
        ) {
            Box(
                modifier = Modifier
                    .fillMaxHeight()
                    .fillMaxWidth(value)
                    .clip(CircleShape)
                    .background(color),
            )
        }
    }
}
