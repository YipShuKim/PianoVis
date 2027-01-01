package com.ypw.pianovis.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.QueueMusic
import androidx.compose.material.icons.automirrored.rounded.VolumeOff
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.RecordVoiceOver
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material.icons.rounded.Repeat
import androidx.compose.material.icons.rounded.RepeatOne
import androidx.compose.material.icons.rounded.Replay
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material.icons.rounded.SkipNext
import androidx.compose.material.icons.rounded.SkipPrevious
import androidx.compose.material.icons.rounded.Timer
import androidx.compose.material.icons.rounded.Videocam
import androidx.compose.material3.Icon
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ypw.pianovis.app.AdaptiveLayoutMetrics
import com.ypw.pianovis.app.LocalAppStrings
import com.ypw.pianovis.app.LocalPianoTheme
import com.ypw.pianovis.app.PianoFont
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Centered cohesive playback console matching iOS `ControlBarView`:
 * - Single centered row on wide tablets (`metrics.isWideSingleRowConsole`)
 * - Two centered balanced rows on phones, foldables, and compact landscapes
 * - Horizontal scroll fallback prevents clipping/overflow across all 8 languages
 * - Waveform progress scrubber placed below controls above the bottom gesture bar
 */
@Composable
fun ControlBar(
    song: UiSongSummary,
    settings: UiVisualizerSettings,
    playback: UiPlaybackHudState,
    playlist: UiPlaylistState,
    metrics: AdaptiveLayoutMetrics,
    callbacks: PianoVisUiCallbacks,
    modifier: Modifier = Modifier,
) {
    val theme = LocalPianoTheme.current
    val compact = metrics.isCompactHeight || metrics.widthDp < 520f
    var lastNonZeroVolume by remember { mutableFloatStateOf(0.85f) }

    val bgBrush = Brush.verticalGradient(
        colors = if (theme.isDark) {
            listOf(Color(0xFF10141E).copy(alpha = 0.96f), Color(0xFF090C12).copy(alpha = 0.99f))
        } else {
            listOf(Color(0xFFFAF6EE).copy(alpha = 0.97f), Color(0xFFEFE8DA).copy(alpha = 0.99f))
        }
    )

    val onToggleMute = {
        if (settings.volume > 0.01f) {
            lastNonZeroVolume = settings.volume
            callbacks.onUpdateSettings { it.copy(volume = 0f) }
        } else {
            val restored = max(0.2f, lastNonZeroVolume)
            callbacks.onUpdateSettings { it.copy(volume = restored) }
        }
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .background(bgBrush)
            .border(
                width = 0.dp,
                color = Color.Transparent,
            ),
    ) {
        // Subtle top brass divider
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(1.dp)
                .background(Color(0xFFD4AF5A).copy(alpha = if (theme.isDark) 0.28f else 0.34f))
        )

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(
                    start = metrics.controlBarStartPadding.dp,
                    end = metrics.controlBarEndPadding.dp,
                    top = if (metrics.isCompactHeight) 1.dp else metrics.controlBarTopPadding.dp,
                    bottom = metrics.controlBarBottomPadding.dp,
                ),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(if (metrics.isCompactHeight) 1.dp else 6.dp),
        ) {
            if (metrics.isWideSingleRowConsole) {
                val wideScroll = rememberScrollState()
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .consoleHorizontalEdgeFade(wideScroll)
                        .horizontalScroll(wideScroll),
                    horizontalArrangement = Arrangement.spacedBy(10.dp, Alignment.CenterHorizontally),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    PlaybackControlsRowContent(
                        song = song,
                        settings = settings,
                        playback = playback,
                        playlist = playlist,
                        compact = false,
                        sliderWidth = 86.dp,
                        onToggleMute = onToggleMute,
                        onUpdateLastVolume = { lastNonZeroVolume = it },
                        callbacks = callbacks,
                    )
                    Box(
                        modifier = Modifier
                            .width(1.dp)
                            .height(22.dp)
                            .background(theme.borderHairline)
                    )
                    PracticeControlsRowContent(
                        settings = settings,
                        playback = playback,
                        compact = false,
                        callbacks = callbacks,
                    )
                }
            } else {
                // Row 1: Playback controls centered (with smooth edge fade if scrolling on narrow phones)
                val row1Scroll = rememberScrollState()
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .consoleHorizontalEdgeFade(row1Scroll)
                        .horizontalScroll(row1Scroll),
                    horizontalArrangement = Arrangement.spacedBy(if (compact) 4.dp else 8.dp, Alignment.CenterHorizontally),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    PlaybackControlsRowContent(
                        song = song,
                        settings = settings,
                        playback = playback,
                        playlist = playlist,
                        compact = compact,
                        sliderWidth = if (compact) 42.dp else 96.dp,
                        onToggleMute = onToggleMute,
                        onUpdateLastVolume = { lastNonZeroVolume = it },
                        callbacks = callbacks,
                    )
                }

                // Row 2: Practice & visual controls centered (with smooth edge fade if scrolling on narrow phones)
                val row2Scroll = rememberScrollState()
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .consoleHorizontalEdgeFade(row2Scroll)
                        .horizontalScroll(row2Scroll),
                    horizontalArrangement = Arrangement.spacedBy(if (compact) 4.dp else 8.dp, Alignment.CenterHorizontally),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    PracticeControlsRowContent(
                        settings = settings,
                        playback = playback,
                        compact = compact,
                        callbacks = callbacks,
                    )
                }
            }

            // Bottom waveform progress scrubber with trailing A–B loop pill (matching iOS)
            WaveformScrubberRow(
                song = song,
                playback = playback,
                height = metrics.waveformHeight.dp,
                compact = metrics.isCompactHeight || metrics.isInnerExpandedLandscape,
                onSeekBeat = callbacks.onSeekBeat,
                onToggleLoop = callbacks.onToggleLoop,
            )
        }
    }
}

@Composable
private fun PlaybackControlsRowContent(
    song: UiSongSummary,
    settings: UiVisualizerSettings,
    playback: UiPlaybackHudState,
    playlist: UiPlaylistState,
    compact: Boolean,
    sliderWidth: Dp,
    onToggleMute: () -> Unit,
    onUpdateLastVolume: (Float) -> Unit,
    callbacks: PianoVisUiCallbacks,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val btnHeight = if (compact) 26.dp else 32.dp
    val playSize = if (compact) 27.dp else 38.dp
    val iconBtnSize = if (compact) 26.dp else 30.dp

    // Transport group: Prev / Play-Pause / Next / Restart
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(if (compact) 2.dp else 5.dp),
    ) {
        ConsoleIconButton(
            icon = Icons.Rounded.SkipPrevious,
            contentDescription = strings.text("ui.controlBar.prevTrack"),
            enabled = playlist.canStep,
            size = iconBtnSize,
            onClick = callbacks.onPrevTrack,
            testTag = "controlBar.prev",
        )

        val playLabel = if (playback.isPlaying) {
            strings.text("ui.controlBar.pause")
        } else {
            strings.text("ui.controlBar.play")
        }
        Box(
            modifier = Modifier
                .size(playSize)
                .shadow(
                    elevation = 8.dp,
                    shape = CircleShape,
                    ambientColor = Color(0xFFD4AF5A).copy(alpha = 0.36f),
                    spotColor = Color(0xFFD4AF5A).copy(alpha = 0.36f),
                )
                .clip(CircleShape)
                .background(
                    Brush.linearGradient(
                        colors = listOf(Color(0xFFFBE08C), Color(0xFFF5C85B), Color(0xFFD4AF5A))
                    )
                )
                .border(1.dp, Color(0xFFFFF0BE).copy(alpha = 0.42f), CircleShape)
                .clickable(onClick = callbacks.onTogglePlay)
                .semantics { contentDescription = playLabel }
                .testTag("controlBar.playPause"),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = if (playback.isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                contentDescription = null,
                tint = Color(0xFF141008),
                modifier = Modifier.size(if (compact) 21.dp else 24.dp),
            )
        }

        ConsoleIconButton(
            icon = Icons.Rounded.SkipNext,
            contentDescription = strings.text("ui.controlBar.nextTrack"),
            enabled = playlist.canStep,
            size = iconBtnSize,
            onClick = callbacks.onNextTrack,
            testTag = "controlBar.next",
        )

        ConsoleIconButton(
            icon = Icons.Rounded.Replay,
            contentDescription = strings.text("ui.controlBar.restart"),
            size = iconBtnSize,
            onClick = callbacks.onRestart,
            testTag = "controlBar.restart",
        )
    }

    // Favorite Heart button
    val favDesc = if (song.isFavorite) {
        strings.text("ui.home.removeFavorite")
    } else {
        strings.text("ui.home.addFavorite")
    }
    Box(
        modifier = Modifier
            .size(btnHeight)
            .clip(RoundedCornerShape(8.dp))
            .background(if (song.isFavorite) theme.rose.copy(alpha = 0.16f) else theme.surfaceHover)
            .border(0.8.dp, if (song.isFavorite) theme.rose.copy(alpha = 0.45f) else theme.borderHairline, RoundedCornerShape(8.dp))
            .clickable { callbacks.onToggleFavorite(song.id) }
            .semantics { contentDescription = favDesc }
            .testTag("controlBar.favorite"),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = if (song.isFavorite) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
            contentDescription = null,
            tint = if (song.isFavorite) theme.rose else theme.textSecondary,
            modifier = Modifier.size(if (compact) 15.dp else 16.dp),
        )
    }

    // Playlist mode cycle + queue button
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(3.dp),
    ) {
        val isSpecialOrder = playlist.mode != UiPlayOrderMode.LIST_LOOP
        val orderIcon = when (playlist.mode) {
            UiPlayOrderMode.LIST_LOOP -> Icons.Rounded.Repeat
            UiPlayOrderMode.SINGLE_LOOP -> Icons.Rounded.RepeatOne
            UiPlayOrderMode.SHUFFLE -> Icons.Rounded.Shuffle
        }
        val orderLabel = UiFormatters.playOrderLabel(playlist.mode, strings)
        Box(
            modifier = Modifier
                .size(btnHeight)
                .clip(RoundedCornerShape(8.dp))
                .background(if (isSpecialOrder) theme.goldSoft else theme.surfaceHover)
                .border(0.8.dp, if (isSpecialOrder) theme.borderGold else theme.borderHairline, RoundedCornerShape(8.dp))
                .clickable(onClick = callbacks.onCyclePlayOrderMode)
                .semantics { contentDescription = orderLabel }
                .testTag("controlBar.playMode"),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = orderIcon,
                contentDescription = null,
                tint = if (isSpecialOrder) theme.goldBright else theme.textSecondary,
                modifier = Modifier.size(if (compact) 15.dp else 16.dp),
            )
        }

        val playlistDesc = strings.text("ui.controlBar.playlistToggle")
        Row(
            modifier = Modifier
                .height(btnHeight)
                .clip(RoundedCornerShape(8.dp))
                .background(theme.surfaceHover)
                .border(0.8.dp, theme.borderHairline, RoundedCornerShape(8.dp))
                .clickable { callbacks.onSetShowPlaylist(true) }
                .padding(horizontal = if (compact) 6.dp else 8.dp)
                .semantics { contentDescription = playlistDesc }
                .testTag("controlBar.playlist"),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(3.dp),
        ) {
            Icon(
                imageVector = Icons.AutoMirrored.Rounded.QueueMusic,
                contentDescription = null,
                tint = theme.textSecondary,
                modifier = Modifier.size(15.dp),
            )
            if (playlist.totalCount > 0) {
                Text(
                    text = "${playlist.displayPosition}/${playlist.totalCount}",
                    style = PianoFont.mono(if (compact) 9.5.sp else 10.5.sp, FontWeight.SemiBold),
                    color = theme.textSecondary,
                    maxLines = 1,
                )
            }
        }
    }

    // Speed capsule: [-] slider [+] + stacked 1.00x / 60 BPM (range 0.25..1.5 matching iOS)
    val clampedTempo = settings.tempoScale.coerceIn(0.25f, 1.5f)
    val isDefaultSpeed = abs(clampedTempo - 1.0f) < 0.01f
    val stepperSize = if (compact) 18.dp else 24.dp
    Row(
        modifier = Modifier
            .height(if (compact) 27.dp else 31.dp)
            .clip(RoundedCornerShape(9.dp))
            .background(if (isDefaultSpeed) theme.surfaceHover else theme.goldSoft.copy(alpha = 0.45f))
            .border(
                0.8.dp,
                if (isDefaultSpeed) theme.borderHairline else theme.borderGold.copy(alpha = 0.7f),
                RoundedCornerShape(9.dp),
            )
            .padding(horizontal = if (compact) 3.5.dp else 6.dp, vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(if (compact) 2.5.dp else 5.dp),
    ) {
        Box(
            modifier = Modifier
                .size(stepperSize)
                .clip(CircleShape)
                .background(theme.surfaceHover)
                .clickable {
                    val next = ((clampedTempo - 0.05f) / 0.05f).roundToInt() * 0.05f
                    callbacks.onUpdateSettings { it.copy(tempoScale = next.coerceIn(0.25f, 1.5f)) }
                }
                .semantics { contentDescription = strings.text("ui.controlBar.speedDown") }
                .testTag("controlBar.speedDown"),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = Icons.Rounded.Remove,
                contentDescription = null,
                tint = theme.textSecondary,
                modifier = Modifier.size(if (compact) 11.dp else 13.dp),
            )
        }
        SlimConsoleSlider(
            value = clampedTempo,
            range = 0.25f..1.5f,
            onValueChange = { raw ->
                val stepped = ((raw / 0.05f).roundToInt() * 0.05f).coerceIn(0.25f, 1.5f)
                callbacks.onUpdateSettings { it.copy(tempoScale = stepped) }
            },
            trackColor = theme.borderHairline,
            activeTrackColor = theme.gold,
            thumbColor = theme.goldBright,
            modifier = Modifier.width(sliderWidth).height(btnHeight),
        )
        Box(
            modifier = Modifier
                .size(stepperSize)
                .clip(CircleShape)
                .background(theme.surfaceHover)
                .clickable {
                    val next = ((clampedTempo + 0.05f) / 0.05f).roundToInt() * 0.05f
                    callbacks.onUpdateSettings { it.copy(tempoScale = next.coerceIn(0.25f, 1.5f)) }
                }
                .semantics { contentDescription = strings.text("ui.controlBar.speedUp") }
                .testTag("controlBar.speedUp"),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = Icons.Rounded.Add,
                contentDescription = null,
                tint = theme.textSecondary,
                modifier = Modifier.size(if (compact) 11.dp else 13.dp),
            )
        }
        Column(
            modifier = Modifier
                .clickable { callbacks.onUpdateSettings { it.copy(tempoScale = 1.0f) } }
                .padding(horizontal = 2.dp, vertical = 1.dp)
                .testTag("controlBar.speedReset"),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(1.dp),
        ) {
            Text(
                text = UiFormatters.formatTempoScale(clampedTempo),
                style = PianoFont.mono(if (compact) 9.sp else 10.5.sp, FontWeight.SemiBold).copy(
                    lineHeight = if (compact) 10.5.sp else 12.sp,
                ),
                color = if (isDefaultSpeed) theme.textPrimary else theme.goldBright,
                maxLines = 1,
            )
            Text(
                text = "${playback.effectiveBpm.roundToInt()} BPM",
                style = PianoFont.mono(if (compact) 8.sp else 9.sp, FontWeight.Medium).copy(
                    lineHeight = if (compact) 9.5.sp else 10.5.sp,
                ),
                color = theme.textSecondary,
                maxLines = 1,
            )
        }
    }

    // Volume mute + slider
    Row(
        modifier = Modifier
            .height(btnHeight)
            .clip(RoundedCornerShape(9.dp))
            .background(theme.surfaceHover)
            .border(0.8.dp, theme.borderHairline, RoundedCornerShape(9.dp))
            .padding(horizontal = if (compact) 5.dp else 7.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        val muteDesc = if (settings.volume <= 0.01f) {
            strings.text("ui.controlBar.unmute")
        } else {
            strings.text("ui.controlBar.mute")
        }
        Icon(
            imageVector = if (settings.volume <= 0.01f) Icons.AutoMirrored.Rounded.VolumeOff else Icons.AutoMirrored.Rounded.VolumeUp,
            contentDescription = muteDesc,
            tint = if (settings.volume <= 0.01f) theme.rose else theme.textSecondary,
            modifier = Modifier
                .size(16.dp)
                .clickable(onClick = onToggleMute)
                .testTag("controlBar.mute"),
        )
        SlimConsoleSlider(
            value = settings.volume.coerceIn(0f, 1f),
            range = 0f..1f,
            onValueChange = { raw ->
                val clamped = raw.coerceIn(0f, 1f)
                if (clamped > 0.02f) onUpdateLastVolume(clamped)
                callbacks.onUpdateSettings { it.copy(volume = clamped) }
            },
            trackColor = theme.borderHairline,
            activeTrackColor = theme.gold,
            thumbColor = theme.goldBright,
            modifier = Modifier.width(if (compact) 46.dp else 68.dp).height(btnHeight),
        )
    }
}

@Composable
private fun PracticeControlsRowContent(
    settings: UiVisualizerSettings,
    playback: UiPlaybackHudState,
    compact: Boolean,
    callbacks: PianoVisUiCallbacks,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val segHeight = if (compact) 26.dp else 30.dp

    // Hand mode segmented control: EXACT iOS/Web order: Left / Both / Right
    Row(
        modifier = Modifier
            .height(segHeight)
            .clip(RoundedCornerShape(9.dp))
            .background(theme.surfaceHover)
            .border(0.8.dp, theme.borderHairline, RoundedCornerShape(9.dp))
            .padding(2.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        UiHandPracticeMode.entries.forEach { mode ->
            val selected = settings.handMode == mode
            val activeTint = when (mode) {
                UiHandPracticeMode.LEFT -> theme.leftHandBright
                UiHandPracticeMode.BOTH -> theme.goldBright
                UiHandPracticeMode.RIGHT -> theme.rightHandBright
            }
            val activeBg = when (mode) {
                UiHandPracticeMode.LEFT -> theme.leftHandSoft
                UiHandPracticeMode.BOTH -> theme.goldSoft
                UiHandPracticeMode.RIGHT -> theme.rightHandSoft
            }
            SegmentedConsoleItem(
                label = UiFormatters.handModeLabel(mode, strings),
                selected = selected,
                activeColor = activeTint,
                activeBg = activeBg,
                compact = compact,
                onClick = { callbacks.onUpdateSettings { it.copy(handMode = mode) } },
                testTag = "controlBar.hand.${mode.name.lowercase()}",
            )
        }
    }

    // Note badge mode segmented control: Finger / Solfège / Pitch / Jianpu / Off
    Row(
        modifier = Modifier
            .height(segHeight)
            .clip(RoundedCornerShape(9.dp))
            .background(theme.surfaceHover)
            .border(0.8.dp, theme.borderHairline, RoundedCornerShape(9.dp))
            .padding(2.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        UiNoteBadgeMode.entries.forEach { mode ->
            val selected = settings.noteBadgeMode == mode
            SegmentedConsoleItem(
                label = UiFormatters.noteBadgeShortLabel(mode, strings),
                selected = selected,
                activeColor = theme.goldBright,
                activeBg = theme.goldSoft,
                compact = compact,
                onClick = { callbacks.onUpdateSettings { it.copy(noteBadgeMode = mode, showLyricsBar = mode != UiNoteBadgeMode.NONE) } },
                testTag = "controlBar.badge.${mode.name.lowercase()}",
            )
        }
    }

    // Metronome toggle
    val metDesc = if (settings.metronomeEnabled) {
        strings.text("ui.controlBar.metronomeOn")
    } else {
        strings.text("ui.controlBar.metronomeOff")
    }
    Box(
        modifier = Modifier
            .size(segHeight)
            .clip(RoundedCornerShape(8.dp))
            .background(if (settings.metronomeEnabled) theme.goldSoft else theme.surfaceHover)
            .border(0.8.dp, if (settings.metronomeEnabled) theme.borderGold else theme.borderHairline, RoundedCornerShape(8.dp))
            .clickable { callbacks.onUpdateSettings { it.copy(metronomeEnabled = !it.metronomeEnabled) } }
            .semantics { contentDescription = metDesc }
            .testTag("controlBar.metronome"),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = Icons.Rounded.Timer,
            contentDescription = null,
            tint = if (settings.metronomeEnabled) theme.goldBright else theme.textSecondary,
            modifier = Modifier.size(16.dp),
        )
    }

    // Vocal Solfège toggle
    val vocalActive = settings.vocalSolfegeMode != UiVocalSolfegeMode.OFF
    val vocalDesc = if (vocalActive) {
        strings.text("ui.controlBar.vocalSolfegeOn")
    } else {
        strings.text("ui.controlBar.vocalSolfegeOff")
    }
    Row(
        modifier = Modifier
            .height(segHeight)
            .clip(RoundedCornerShape(8.dp))
            .background(if (vocalActive) theme.goldSoft else theme.surfaceHover)
            .border(0.8.dp, if (vocalActive) theme.borderGold else theme.borderHairline, RoundedCornerShape(8.dp))
            .clickable {
                callbacks.onUpdateSettings { s ->
                    val next = if (s.vocalSolfegeMode == UiVocalSolfegeMode.OFF) {
                        if (s.solfegeSystem == UiSolfegeSystem.FIXED) UiVocalSolfegeMode.FIXED else UiVocalSolfegeMode.MOVABLE
                    } else {
                        UiVocalSolfegeMode.OFF
                    }
                    s.copy(vocalSolfegeMode = next)
                }
            }
            .padding(horizontal = if (compact) 6.dp else 8.dp)
            .semantics { contentDescription = vocalDesc }
            .testTag("controlBar.vocal"),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(3.dp),
    ) {
        Icon(
            imageVector = Icons.Rounded.RecordVoiceOver,
            contentDescription = null,
            tint = if (vocalActive) theme.goldBright else theme.textSecondary,
            modifier = Modifier.size(14.dp),
        )
        Text(
            text = strings.text("native.controlBar.vocal"),
            style = PianoFont.body(if (compact) 10.sp else 11.sp, if (vocalActive) FontWeight.Bold else FontWeight.Medium),
            color = if (vocalActive) theme.goldBright else theme.textSecondary,
            maxLines = 1,
        )
    }

    // Camera preset segmented control: [video reset icon] Classic / Performer / Cinema
    Row(
        modifier = Modifier
            .height(segHeight)
            .clip(RoundedCornerShape(9.dp))
            .background(theme.surfaceHover)
            .border(0.8.dp, theme.borderHairline, RoundedCornerShape(9.dp))
            .padding(2.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Box(
            modifier = Modifier
                .size(if (compact) 22.dp else 24.dp)
                .clip(RoundedCornerShape(6.dp))
                .background(if (playback.cameraAdjusted) theme.goldSoft else Color.Transparent)
                .clickable(onClick = callbacks.onResetCamera)
                .semantics { contentDescription = strings.text("ui.settingsDrawer.cameraResetBtn") }
                .testTag("controlBar.cameraReset"),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = Icons.Rounded.Videocam,
                contentDescription = null,
                tint = if (playback.cameraAdjusted) theme.goldBright else theme.textMuted,
                modifier = Modifier.size(if (compact) 13.dp else 14.dp),
            )
        }
        UiCameraPreset.entries.forEach { preset ->
            val selected = settings.cameraPreset == preset
            SegmentedConsoleItem(
                label = UiFormatters.cameraLabel(preset, strings),
                selected = selected,
                activeColor = theme.goldBright,
                activeBg = theme.goldSoft,
                compact = compact,
                onClick = {
                    if (selected) {
                        callbacks.onResetCamera()
                    } else {
                        callbacks.onUpdateSettings { it.copy(cameraPreset = preset) }
                    }
                },
                testTag = "controlBar.camera.${preset.name.lowercase()}",
            )
        }
    }

    // 3-Pedal Lyre widget
    if (settings.showPedal) {
        PedalLyreView(
            pedalActive = playback.effectivePedalActive,
            compact = compact,
            onManualPedalChange = callbacks.onManualPedalChange,
        )
    }
}

internal fun consoleSliderFraction(positionPx: Float, widthPx: Float, thumbRadiusPx: Float): Float =
    ((positionPx - thumbRadiusPx) / (widthPx - 2f * thumbRadiusPx).coerceAtLeast(1f)).coerceIn(0f, 1f)

@Composable
internal fun SlimConsoleSlider(
    value: Float,
    range: ClosedFloatingPointRange<Float>,
    onValueChange: (Float) -> Unit,
    trackColor: Color,
    activeTrackColor: Color,
    thumbColor: Color,
    modifier: Modifier = Modifier,
) {
    val span = (range.endInclusive - range.start).coerceAtLeast(0.0001f)
    val fraction = ((value - range.start) / span).coerceIn(0f, 1f)
    val currentOnValueChange by rememberUpdatedState(onValueChange)

    Box(
        modifier = modifier
            .pointerInput(range) {
                detectTapGestures { offset ->
                    val frac = consoleSliderFraction(offset.x, size.width.toFloat(), 5.5.dp.toPx())
                    currentOnValueChange(range.start + frac * span)
                }
            }
            .pointerInput(range) {
                detectHorizontalDragGestures { change, _ ->
                    change.consume()
                    val frac = consoleSliderFraction(change.position.x, size.width.toFloat(), 5.5.dp.toPx())
                    currentOnValueChange(range.start + frac * span)
                }
            },
        contentAlignment = Alignment.Center,
    ) {
        Canvas(modifier = Modifier.fillMaxWidth().height(16.dp)) {
            val h = size.height
            val w = size.width
            val midY = h * 0.5f
            val thumbR = 5.5.dp.toPx()
            val trackStart = thumbR
            val trackEnd = (w - thumbR).coerceAtLeast(trackStart)
            val trackW = (trackEnd - trackStart).coerceAtLeast(1f)
            val trackH = 3.dp.toPx()
            val activeX = trackStart + fraction * trackW

            drawRoundRect(
                color = trackColor,
                topLeft = Offset(trackStart, midY - trackH * 0.5f),
                size = Size(trackW, trackH),
                cornerRadius = CornerRadius(trackH * 0.5f, trackH * 0.5f),
            )
            drawRoundRect(
                color = activeTrackColor,
                topLeft = Offset(trackStart, midY - trackH * 0.5f),
                size = Size((activeX - trackStart).coerceAtLeast(0f), trackH),
                cornerRadius = CornerRadius(trackH * 0.5f, trackH * 0.5f),
            )
            drawCircle(
                color = thumbColor,
                radius = thumbR,
                center = Offset(activeX, midY),
            )
        }
    }
}

private fun Modifier.consoleHorizontalEdgeFade(scrollState: androidx.compose.foundation.ScrollState): Modifier =
    this
        .graphicsLayer(compositingStrategy = CompositingStrategy.Offscreen)
        .drawWithContent {
            drawContent()
            val fadePx = 18.dp.toPx().coerceAtMost(size.width * 0.14f)
            if (fadePx > 0f) {
                if (scrollState.canScrollBackward) {
                    drawRect(
                        brush = Brush.horizontalGradient(
                            colors = listOf(Color.Transparent, Color.Black),
                            startX = 0f,
                            endX = fadePx,
                        ),
                        blendMode = BlendMode.DstIn,
                    )
                }
                if (scrollState.canScrollForward) {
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

@Composable
private fun ConsoleIconButton(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    contentDescription: String,
    size: Dp,
    enabled: Boolean = true,
    onClick: () -> Unit,
    testTag: String,
) {
    val theme = LocalPianoTheme.current
    Box(
        modifier = Modifier
            .size(size)
            .clip(CircleShape)
            .background(
                if (enabled) theme.surfaceHover
                else theme.surfaceHover.copy(alpha = theme.surfaceHover.alpha * 0.4f)
            )
            .border(
                0.8.dp,
                if (enabled) theme.borderHairline
                else theme.borderHairline.copy(alpha = theme.borderHairline.alpha * 0.4f),
                CircleShape,
            )
            .clickable(enabled = enabled, onClick = onClick)
            .semantics { this.contentDescription = contentDescription }
            .testTag(testTag),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = if (enabled) theme.textPrimary else theme.textMuted.copy(alpha = 0.5f),
            modifier = Modifier.size(size * 0.58f),
        )
    }
}

@Composable
private fun SegmentedConsoleItem(
    label: String,
    selected: Boolean,
    activeColor: Color,
    activeBg: Color,
    compact: Boolean,
    onClick: () -> Unit,
    testTag: String,
) {
    val theme = LocalPianoTheme.current
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(7.dp))
            .background(if (selected) activeBg else Color.Transparent)
            .border(
                width = if (selected) 0.8.dp else 0.dp,
                color = if (selected) activeColor.copy(alpha = 0.55f) else Color.Transparent,
                shape = RoundedCornerShape(7.dp),
            )
            .clickable(onClick = onClick)
            .padding(horizontal = if (compact) 5.dp else 8.dp, vertical = 2.dp)
            .testTag(testTag),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = label,
            style = PianoFont.body(
                size = if (compact) 10.sp else 11.sp,
                weight = if (selected) FontWeight.Bold else FontWeight.Medium,
            ),
            color = if (selected) activeColor else theme.textSecondary,
            maxLines = 1,
        )
    }
}

@Composable
private fun WaveformScrubberRow(
    song: UiSongSummary,
    playback: UiPlaybackHudState,
    height: Dp,
    compact: Boolean,
    onSeekBeat: (Double) -> Unit,
    onToggleLoop: () -> Unit,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val safeTotalBeats = max(1.0, if (playback.totalBeats > 0.0) playback.totalBeats else song.totalBeats)
    val currentOnSeekBeat by rememberUpdatedState(onSeekBeat)
    val safeTotalSec = max(1.0, if (playback.totalSec > 0.0) playback.totalSec else song.durationSec)

    var isScrubbing by remember { mutableStateOf(false) }
    var scrubRatio by remember { mutableFloatStateOf(0f) }
    var widthPx by remember { mutableFloatStateOf(1f) }

    val progressRatio = if (isScrubbing) {
        scrubRatio
    } else {
        (playback.currentBeat / safeTotalBeats).toFloat().coerceIn(0f, 1f)
    }
    val displaySec = if (isScrubbing) safeTotalSec * scrubRatio else playback.currentSec
    val scrubberAria = strings.text("ui.controlBar.progressAria")
    val pillHeight = if (compact) 20.dp else 22.dp
    val loopActive = playback.loopState != UiPracticeLoopState.OFF
    val loopDesc = when (playback.loopState) {
        UiPracticeLoopState.OFF -> strings.text("ui.violin.loopSetA")
        UiPracticeLoopState.START -> strings.text("ui.violin.loopSetB")
        UiPracticeLoopState.ACTIVE -> strings.text("ui.violin.loopClear")
    }
    val loopText = when (playback.loopState) {
        UiPracticeLoopState.START -> "A…"
        else -> "A–B"
    }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .semantics { contentDescription = scrubberAria },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(if (compact) 6.dp else 8.dp),
    ) {
        WaveformTimePill(
            text = UiFormatters.formatDuration(displaySec),
            highlighted = true,
            compact = compact,
            height = pillHeight,
        )

        val peaks = playback.waveformPeaks
        val loopStartRatio = playback.loopStartBeat?.let { (it / safeTotalBeats).toFloat().coerceIn(0f, 1f) }
        val loopEndRatio = playback.loopEndBeat?.let { (it / safeTotalBeats).toFloat().coerceIn(0f, 1f) }

        Box(
            modifier = Modifier
                .weight(1f)
                .height(height)
                .clip(RoundedCornerShape(6.dp))
                .background(if (theme.isDark) Color.White.copy(alpha = 0.04f) else Color.Black.copy(alpha = 0.045f))
                .onSizeChanged { widthPx = max(1f, it.width.toFloat()) }
                .pointerInput(safeTotalBeats) {
                    detectTapGestures { offset ->
                        val ratio = (offset.x / max(1f, size.width.toFloat())).coerceIn(0f, 1f)
                        currentOnSeekBeat(ratio * safeTotalBeats)
                    }
                }
                .pointerInput(safeTotalBeats) {
                    detectHorizontalDragGestures(
                        onDragStart = { offset ->
                            isScrubbing = true
                            scrubRatio = (offset.x / widthPx).coerceIn(0f, 1f)
                        },
                        onDragEnd = {
                            isScrubbing = false
                            currentOnSeekBeat(scrubRatio * safeTotalBeats)
                        },
                        onDragCancel = {
                            isScrubbing = false
                        },
                        onHorizontalDrag = { change, _ ->
                            change.consume()
                            scrubRatio = (change.position.x / widthPx).coerceIn(0f, 1f)
                        },
                    )
                }
                .testTag("controlBar.waveform"),
        ) {
            Canvas(modifier = Modifier.matchParentSize()) {
                val w = size.width
                val h = size.height
                val midY = h * 0.5f

                // A–B Loop shaded region
                if (playback.loopState == UiPracticeLoopState.ACTIVE && loopStartRatio != null && loopEndRatio != null) {
                    val x1 = min(loopStartRatio, loopEndRatio) * w
                    val x2 = max(loopStartRatio, loopEndRatio) * w
                    drawRect(
                        color = theme.goldBright.copy(alpha = 0.22f),
                        topLeft = Offset(x1, 0f),
                        size = Size(max(2f, x2 - x1), h),
                    )
                    drawRect(color = theme.goldBright, topLeft = Offset(x1, 0f), size = Size(2.dp.toPx(), h))
                    drawRect(color = theme.goldBright, topLeft = Offset(x2 - 2.dp.toPx(), 0f), size = Size(2.dp.toPx(), h))
                } else if (playback.loopState == UiPracticeLoopState.START && loopStartRatio != null) {
                    val x1 = loopStartRatio * w
                    drawRect(color = theme.goldBright, topLeft = Offset(x1, 0f), size = Size(2.dp.toPx(), h))
                }

                // Waveform bars (fallback to gentle synthetic contour if empty)
                val barCount = if (peaks.isNotEmpty()) min(peaks.size, 120) else 64
                val step = w / barCount
                val barW = max(1.5.dp.toPx(), step * 0.58f)
                val playedX = progressRatio * w

                for (i in 0 until barCount) {
                    val amp = if (peaks.isNotEmpty()) {
                        peaks[(i * peaks.size / barCount).coerceIn(0, peaks.lastIndex)].coerceIn(0.12f, 1f)
                    } else {
                        val t = i.toFloat() / max(1, barCount - 1)
                        0.28f + 0.32f * kotlin.math.sin(t * 18f) * kotlin.math.sin(t * 18f)
                    }
                    val barH = max(3.dp.toPx(), amp * (h * 0.78f))
                    val x = i * step + (step - barW) * 0.5f
                    val color = if (x <= playedX) {
                        theme.goldBright
                    } else {
                        theme.textMuted
                    }
                    drawRoundRect(
                        color = color,
                        topLeft = Offset(x, midY - barH * 0.5f),
                        size = Size(barW, barH),
                        cornerRadius = CornerRadius(barW * 0.5f, barW * 0.5f),
                    )
                }

                // Playhead indicator
                val headX = playedX.coerceIn(1.5.dp.toPx(), w - 1.5.dp.toPx())
                drawRect(
                    color = if (theme.isDark) Color.White else Color(0xFF1B1813),
                    topLeft = Offset(headX - 1.dp.toPx(), 0f),
                    size = Size(2.dp.toPx(), h),
                )
            }
        }

        WaveformTimePill(
            text = UiFormatters.formatDuration(safeTotalSec),
            highlighted = false,
            compact = compact,
            height = pillHeight,
        )

        // Trailing A–B Loop pill at right end of waveform row (matching iOS)
        Row(
            modifier = Modifier
                .height(if (height >= pillHeight) height else pillHeight)
                .clip(CircleShape)
                .background(if (loopActive) theme.goldSoft else theme.surfaceHover)
                .border(0.8.dp, if (loopActive) theme.borderGold else theme.borderHairline, CircleShape)
                .clickable(onClick = onToggleLoop)
                .padding(horizontal = if (compact) 7.dp else 9.dp)
                .semantics { contentDescription = loopDesc }
                .testTag("controlBar.practiceLoop"),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            Icon(
                imageVector = Icons.Rounded.Repeat,
                contentDescription = null,
                tint = if (loopActive) theme.goldBright else theme.textSecondary,
                modifier = Modifier.size(12.dp),
            )
            Text(
                text = loopText,
                style = PianoFont.mono(if (compact) 9.5.sp else 10.sp, FontWeight.Bold),
                color = if (loopActive) theme.goldBright else theme.textSecondary,
                maxLines = 1,
            )
        }
    }
}

@Composable
private fun WaveformTimePill(
    text: String,
    highlighted: Boolean,
    compact: Boolean,
    height: Dp,
) {
    val theme = LocalPianoTheme.current
    Box(
        modifier = Modifier
            .height(height)
            .clip(CircleShape)
            .background(if (highlighted) theme.goldSoft else theme.surfaceHover)
            .border(0.8.dp, if (highlighted) theme.borderGold else theme.borderHairline, CircleShape)
            .padding(horizontal = if (compact) 6.dp else 7.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = text,
            style = PianoFont.mono(if (compact) 9.5.sp else 10.sp, FontWeight.SemiBold),
            color = if (highlighted) theme.goldBright else theme.textSecondary,
            maxLines = 1,
        )
    }
}
