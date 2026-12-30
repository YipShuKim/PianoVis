package com.ypw.pianovis.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.SkipNext
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ypw.pianovis.app.AdaptiveLayoutMetrics
import com.ypw.pianovis.app.LocalAppStrings
import com.ypw.pianovis.app.LocalPianoTheme
import com.ypw.pianovis.app.PianoFont
import com.ypw.pianovis.app.glassCapsule
import com.ypw.pianovis.app.glassCard
import java.util.Locale

/**
 * Browse all pieces by a composer.
 * Selecting a track switches directly without interrupting active playback,
 * and shows a persistent mini player strip while a piece is loaded.
 */
@Composable
fun ComposerSongsScreen(
    state: PianoVisUiState,
    metrics: AdaptiveLayoutMetrics,
    callbacks: PianoVisUiCallbacks,
    modifier: Modifier = Modifier,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val focusManager = LocalFocusManager.current
    val keyboardController = LocalSoftwareKeyboardController.current
    val scrollDismissConnection = rememberScrollToDismissKeyboardConnection(focusManager)

    var query by remember { mutableStateOf("") }
    val allEntries = state.activeComposerEntries
    val composerName = state.activeComposerName.ifBlank {
        allEntries.firstOrNull()?.composer ?: ""
    }

    val filtered = remember(allEntries, query) {
        val needle = query.trim().lowercase(Locale.ROOT)
        if (needle.isEmpty()) {
            allEntries
        } else {
            allEntries.filter { entry ->
                val hay = "${entry.title} ${entry.subtitle} ${entry.keySignatureLabel}".lowercase(Locale.ROOT)
                needle.split(Regex("\\s+")).all { hay.contains(it) }
            }
        }
    }

    val topPad = (metrics.safeAreaInsets.top + metrics.homeTopPadding).dp
    val bottomPad = (metrics.safeAreaInsets.bottom + if (state.currentSong != null) 88f else 24f).dp
    val startPad = (metrics.safeAreaInsets.start + metrics.homeStartPadding).dp
    val endPad = (metrics.safeAreaInsets.end + metrics.homeEndPadding).dp
    val maxContentWidth = metrics.homeMaxContentWidth?.dp
    val widthConstraint = if (maxContentWidth != null) {
        Modifier.widthIn(max = maxContentWidth).fillMaxWidth()
    } else {
        Modifier.fillMaxWidth()
    }
    val backDesc = strings.text("native.back")

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(theme.pageGradient),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(top = topPad),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Column(
                modifier = widthConstraint
                    .padding(start = startPad, end = endPad, bottom = 10.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Box(modifier = Modifier.fillMaxWidth()) {
                    Box(
                        modifier = Modifier
                            .align(Alignment.CenterStart)
                            .size(38.dp)
                            .glassCapsule(theme = theme)
                            .clickable {
                                focusManager.clearFocus()
                                callbacks.onBack()
                            }
                            .semantics { contentDescription = backDesc }
                            .testTag("composer.back"),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                            contentDescription = null,
                            tint = theme.textPrimary,
                            modifier = Modifier.size(19.dp),
                        )
                    }
                    Text(
                        text = composerName,
                        style = PianoFont.display(18.sp, FontWeight.Bold),
                        color = theme.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier
                            .align(Alignment.Center)
                            .padding(horizontal = 48.dp),
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    SongSearchField(
                        query = query,
                        onQueryChange = { query = it },
                        placeholder = strings.text("ui.home.searchComposer"),
                        testTag = "composer.searchField",
                        modifier = Modifier.weight(1f),
                    )
                    CountChip(UiFormatters.formatSongCount(allEntries.size, strings))
                }
            }

            LazyVerticalGrid(
                columns = GridCells.Fixed(metrics.homeColumnCount),
                modifier = widthConstraint
                    .weight(1f)
                    .nestedScroll(scrollDismissConnection)
                    .pointerInput(Unit) {
                        detectVerticalDragGestures { _, _ ->
                            focusManager.clearFocus()
                            keyboardController?.hide()
                        }
                    }
                    .testTag("composer.grid"),
                contentPadding = PaddingValues(
                    start = startPad,
                    end = endPad,
                    top = 4.dp,
                    bottom = bottomPad,
                ),
                horizontalArrangement = Arrangement.spacedBy(metrics.homeGridSpacing.dp),
                verticalArrangement = Arrangement.spacedBy(metrics.homeGridSpacing.dp),
            ) {
                if (filtered.isEmpty()) {
                    item(span = { GridItemSpan(maxLineSpan) }, key = "emptyComposer") {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 56.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = strings.text("ui.home.noMatches"),
                                style = PianoFont.body(14.sp),
                                color = theme.textSecondary,
                            )
                        }
                    }
                } else {
                    items(items = filtered, key = { "comp_${it.id}" }) { entry ->
                        SongCard(
                            entry = entry,
                            coverHeight = metrics.homeCoverHeight.dp,
                            compact = metrics.isCompactGridCard,
                            isLoading = state.playback.loadingSongId == entry.id,
                            isActive = state.currentSong?.id == entry.id,
                            trackPrefix = "composerTrack",
                            onTap = {
                                focusManager.clearFocus()
                                callbacks.onSelectSongFromComposer(entry, composerName, filtered)
                            },
                            onToggleFavorite = { callbacks.onToggleFavorite(entry.id) },
                        )
                    }
                }
            }
        }

        // Bottom nav scrim + anchored mini player strip (zero transparent peek gap beneath mini player)
        if (state.currentSong != null) {
            val activeSong = state.currentSong
            val baseColor = if (theme.isDark) Color(0xFF07090F) else Color(0xFFF6F1E7)
            Box(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .fillMaxWidth()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(
                                baseColor.copy(alpha = 0f),
                                baseColor.copy(alpha = 0.90f),
                                baseColor,
                                baseColor,
                            )
                        )
                    )
                    .padding(
                        start = startPad,
                        end = endPad,
                        top = 18.dp,
                        bottom = (metrics.safeAreaInsets.bottom + 8f).dp,
                    ),
                contentAlignment = Alignment.BottomCenter,
            ) {
                MiniPlayerStrip(
                    song = activeSong,
                    isPlaying = state.playback.isPlaying,
                    onTogglePlay = callbacks.onTogglePlay,
                    onNext = callbacks.onNextTrack,
                    onOpenVisualizer = callbacks.onBack,
                    modifier = Modifier
                        .widthIn(max = 640.dp)
                        .fillMaxWidth(),
                )
            }
        } else if (metrics.safeAreaInsets.bottom > 0f) {
            BottomNavScrim(
                insetBottomDp = metrics.safeAreaInsets.bottom,
                modifier = Modifier.align(Alignment.BottomCenter),
            )
        }
    }
}

@Composable
private fun MiniPlayerStrip(
    song: UiSongSummary,
    isPlaying: Boolean,
    onTogglePlay: () -> Unit,
    onNext: () -> Unit,
    onOpenVisualizer: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val playLabel = if (isPlaying) strings.text("ui.controlBar.pause") else strings.text("ui.controlBar.play")
    val nextLabel = strings.text("ui.controlBar.nextTrack")

    val miniShape = RoundedCornerShape(16.dp)
    Row(
        modifier = modifier
            .shadow(
                elevation = if (theme.isDark) 14.dp else 8.dp,
                shape = miniShape,
                ambientColor = Color.Black.copy(alpha = 0.45f),
                spotColor = Color.Black.copy(alpha = 0.45f),
            )
            .clip(miniShape)
            .background(theme.backgroundElevated, miniShape)
            .border(1.dp, theme.borderGold, miniShape)
            .clickable(onClick = onOpenVisualizer)
            .padding(horizontal = 12.dp, vertical = 9.dp)
            .testTag("composer.miniPlayer"),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Box(
            modifier = Modifier
                .size(34.dp)
                .clip(RoundedCornerShape(9.dp))
                .background(theme.goldSoft)
                .border(0.8.dp, theme.borderGold, RoundedCornerShape(9.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = Icons.Rounded.MusicNote,
                contentDescription = null,
                tint = theme.goldBright,
                modifier = Modifier.size(18.dp),
            )
        }
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = song.title,
                style = PianoFont.body(13.sp, FontWeight.Bold),
                color = theme.textPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = song.composer,
                style = PianoFont.body(11.sp),
                color = theme.gold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Box(
            modifier = Modifier
                .size(36.dp)
                .clip(CircleShape)
                .background(theme.goldSoft)
                .border(0.8.dp, theme.borderGold, CircleShape)
                .clickable(onClick = onTogglePlay)
                .semantics { contentDescription = playLabel },
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = if (isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                contentDescription = null,
                tint = theme.goldBright,
                modifier = Modifier.size(20.dp),
            )
        }
        Box(
            modifier = Modifier
                .size(36.dp)
                .clip(CircleShape)
                .background(theme.surfaceHover)
                .clickable(onClick = onNext)
                .semantics { contentDescription = nextLabel },
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = Icons.Rounded.SkipNext,
                contentDescription = null,
                tint = theme.textPrimary,
                modifier = Modifier.size(20.dp),
            )
        }
    }
}
