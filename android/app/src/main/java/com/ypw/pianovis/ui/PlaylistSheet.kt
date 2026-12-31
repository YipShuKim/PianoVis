package com.ypw.pianovis.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.QueueMusic
import androidx.compose.material.icons.rounded.ArrowDownward
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.Casino
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.FilterList
import androidx.compose.material.icons.rounded.GraphicEq
import androidx.compose.material.icons.rounded.MyLocation
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Repeat
import androidx.compose.material.icons.rounded.RepeatOne
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ypw.pianovis.app.LocalAppStrings
import com.ypw.pianovis.app.LocalPianoTheme
import com.ypw.pianovis.app.PianoFont
import com.ypw.pianovis.app.glassCard
import kotlinx.coroutines.launch
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PlaylistSheet(
    playlist: UiPlaylistState,
    onSetMode: (UiPlayOrderMode) -> Unit,
    onReshuffle: () -> Unit,
    onJumpToIndex: (Int) -> Unit,
    onRemoveIndex: (Int) -> Unit,
    onMoveItem: (from: Int, to: Int) -> Unit,
    onDismiss: () -> Unit,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val focusManager = LocalFocusManager.current
    val scrollDismissConnection = rememberScrollToDismissKeyboardConnection(focusManager)
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = false)
    val listState = rememberLazyListState()
    val scope = rememberCoroutineScope()

    var searchQuery by remember { mutableStateOf("") }

    data class IndexedTrack(val originalIndex: Int, val entry: UiSongSummary)

    val filtered = remember(playlist.orderedEntries, searchQuery) {
        val all = playlist.orderedEntries.mapIndexed { idx, entry -> IndexedTrack(idx, entry) }
        val needle = searchQuery.trim().lowercase(Locale.ROOT)
        if (needle.isEmpty()) {
            all
        } else {
            val tokens = needle.split(Regex("\\s+"))
            all.filter { item ->
                val hay = "${item.entry.title} ${item.entry.composer}".lowercase(Locale.ROOT)
                tokens.all { hay.contains(it) }
            }
        }
    }

    LaunchedEffect(playlist.currentIndex) {
        if (playlist.currentIndex in playlist.orderedEntries.indices && searchQuery.isEmpty()) {
            listState.scrollToItem(playlist.currentIndex)
        }
    }

    val closeDesc = strings.text("ui.playlist.closeAria")

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = theme.background,
        contentColor = theme.textPrimary,
        contentWindowInsets = { pianoContentInsets() },
    ) {
        SyncSheetSystemBars(isDarkTheme = theme.isDark, navBarColor = theme.background)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 620.dp),
        ) {
            // Keep the header reachable when the keyboard leaves little vertical space.
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f, fill = false)
                    .nestedScroll(scrollDismissConnection)
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp)
                    .padding(bottom = 12.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                // Header
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = strings.text("ui.playlist.title"),
                        style = PianoFont.display(18.sp, FontWeight.Bold),
                        color = theme.textPrimary,
                        modifier = Modifier.weight(1f),
                    )
                    if (playlist.totalCount > 0) {
                        CountChip("${playlist.displayPosition}/${playlist.totalCount}")
                        Spacer(modifier = Modifier.width(8.dp))
                    }
                    Box(
                        modifier = Modifier
                            .size(34.dp)
                            .clip(CircleShape)
                            .background(theme.surfaceHover)
                            .clickable(onClick = onDismiss)
                            .semantics { contentDescription = closeDesc }
                            .testTag("playlist.close"),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Close,
                            contentDescription = null,
                            tint = theme.textSecondary,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                }

                // Queue source subtitle
                if (playlist.sourceLabel.isNotBlank()) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.FilterList,
                            contentDescription = null,
                            tint = theme.gold,
                            modifier = Modifier.size(14.dp),
                        )
                        Text(
                            text = strings.text("ui.playlist.sourcePrefix") + playlist.sourceLabel,
                            style = PianoFont.body(12.sp, FontWeight.Medium),
                            color = theme.textSecondary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }

                // Order mode segmented bar + reshuffle button
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Row(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(10.dp))
                            .background(theme.surface)
                            .border(0.8.dp, theme.borderHairline, RoundedCornerShape(10.dp))
                            .horizontalScroll(rememberScrollState())
                            .padding(3.dp),
                        horizontalArrangement = Arrangement.spacedBy(3.dp),
                    ) {
                        UiPlayOrderMode.entries.forEach { mode ->
                            val selected = playlist.mode == mode
                            val icon = when (mode) {
                                UiPlayOrderMode.LIST_LOOP -> Icons.Rounded.Repeat
                                UiPlayOrderMode.SINGLE_LOOP -> Icons.Rounded.RepeatOne
                                UiPlayOrderMode.SHUFFLE -> Icons.Rounded.Shuffle
                            }
                            Row(
                                modifier = Modifier
                                    .widthIn(min = 80.dp)
                                    .heightIn(min = 32.dp)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(
                                        if (selected) {
                                            Brush.linearGradient(listOf(Color(0xFFF5C85B), Color(0xFFD4AF5A)))
                                        } else {
                                            Brush.linearGradient(listOf(Color.Transparent, Color.Transparent))
                                        }
                                    )
                                    .clickable { onSetMode(mode) }
                                    .padding(horizontal = 8.dp, vertical = 5.dp)
                                    .testTag("playlist.mode.${mode.name.lowercase()}"),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterHorizontally),
                            ) {
                                Icon(
                                    imageVector = icon,
                                    contentDescription = null,
                                    tint = if (selected) Color(0xFF141008) else theme.textSecondary,
                                    modifier = Modifier.size(14.dp),
                                )
                                Text(
                                    text = UiFormatters.playOrderLabel(mode, strings),
                                    style = PianoFont.body(11.sp, if (selected) FontWeight.Bold else FontWeight.Medium),
                                    color = if (selected) Color(0xFF141008) else theme.textSecondary,
                                    maxLines = 1,
                                )
                            }
                        }
                    }

                    if (playlist.mode == UiPlayOrderMode.SHUFFLE && playlist.totalCount > 1) {
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(theme.goldSoft)
                                .border(0.8.dp, theme.borderGold, RoundedCornerShape(10.dp))
                                .clickable(onClick = onReshuffle)
                                .semantics { contentDescription = strings.text("ui.playlist.reshuffle") }
                                .testTag("playlist.reshuffle"),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Casino,
                                contentDescription = null,
                                tint = theme.goldBright,
                                modifier = Modifier.size(18.dp),
                            )
                        }
                    }
                }

                // Up Next / Single Loop banner
                val nextEntry = playlist.nextEntry
                if (playlist.mode == UiPlayOrderMode.SINGLE_LOOP) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .glassCard(theme = theme, cornerRadius = 12.dp, goldBorder = true)
                            .padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.RepeatOne,
                            contentDescription = null,
                            tint = theme.goldBright,
                            modifier = Modifier.size(18.dp),
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = strings.text("ui.playlist.singleLoopBannerTitle"),
                                style = PianoFont.body(12.sp, FontWeight.SemiBold),
                                color = theme.textPrimary,
                                maxLines = 1,
                            )
                            Text(
                                text = if (nextEntry != null) {
                                    strings.text("native.manualNext", mapOf("p0" to nextEntry.title))
                                } else {
                                    strings.text("ui.playlist.singleTrackLoopDesc")
                                },
                                style = PianoFont.body(11.sp),
                                color = theme.textMuted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                } else if (nextEntry != null && playlist.totalCount > 1) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .glassCard(theme = theme, cornerRadius = 12.dp, goldBorder = true)
                            .clickable {
                                playlist.nextEntryIndex?.let {
                                    onJumpToIndex(it)
                                    onDismiss()
                                }
                            }
                            .padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(28.dp)
                                .background(Color(0xFFF5C85B), CircleShape),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.PlayArrow,
                                contentDescription = null,
                                tint = Color(0xFF141008),
                                modifier = Modifier.size(18.dp),
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "${strings.text("ui.playlist.upNextLabel")} · ${nextEntry.title}",
                                style = PianoFont.body(12.sp, FontWeight.SemiBold),
                                color = theme.textPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                text = "${nextEntry.composer} · ${UiFormatters.formatDuration(nextEntry.durationSec)}",
                                style = PianoFont.body(11.sp),
                                color = theme.textMuted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        Icon(
                            imageVector = Icons.Rounded.ChevronRight,
                            contentDescription = null,
                            tint = theme.textMuted,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                }

                // Search bar + Locate current button
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    SongSearchField(
                        query = searchQuery,
                        onQueryChange = { searchQuery = it },
                        onFocusChanged = { focused ->
                            if (focused) scope.launch { sheetState.expand() }
                        },
                        placeholder = strings.text("ui.playlist.searchPlaceholder"),
                        height = 36.dp,
                        testTag = "playlist.searchField",
                        clearContentDescription = strings.text("ui.playlist.clearSearch"),
                        modifier = Modifier.weight(1f),
                    )
                    Row(
                        modifier = Modifier
                            .height(36.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(theme.goldSoft)
                            .border(0.8.dp, theme.borderGold, RoundedCornerShape(10.dp))
                            .clickable(enabled = playlist.currentIndex in playlist.orderedEntries.indices) {
                                searchQuery = ""
                                focusManager.clearFocus()
                                scope.launch {
                                    listState.animateScrollToItem(playlist.currentIndex.coerceAtLeast(0))
                                }
                            }
                            .padding(horizontal = 10.dp)
                            .testTag("playlist.locate"),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.MyLocation,
                            contentDescription = null,
                            tint = theme.goldBright,
                            modifier = Modifier.size(14.dp),
                        )
                        Text(
                            text = strings.text("ui.playlist.locateCurrent"),
                            style = PianoFont.body(11.5.sp, FontWeight.SemiBold),
                            color = theme.goldBright,
                            maxLines = 1,
                        )
                    }
                }

                if (searchQuery.isNotBlank()) {
                    Text(
                        text = strings.text(
                            "ui.playlist.filteredCount",
                            mapOf("shown" to filtered.size.toString(), "total" to playlist.totalCount.toString()),
                        ),
                        style = PianoFont.body(11.sp),
                        color = theme.textMuted,
                    )
                }
            }

            HorizontalDivider(color = theme.borderHairline)

            // Track list
            if (playlist.totalCount == 0) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 48.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Rounded.QueueMusic,
                        contentDescription = null,
                        tint = theme.textMuted.copy(alpha = 0.65f),
                        modifier = Modifier.size(32.dp),
                    )
                    Text(strings.text("ui.playlist.emptyList"), color = theme.textSecondary)
                }
            } else if (filtered.isEmpty()) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 48.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Rounded.QueueMusic,
                        contentDescription = null,
                        tint = theme.textMuted.copy(alpha = 0.65f),
                        modifier = Modifier.size(32.dp),
                    )
                    Text(strings.text("ui.playlist.emptyMatch"), color = theme.textSecondary)
                }
            } else {
                LazyColumn(
                    state = listState,
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f, fill = false)
                        .nestedScroll(scrollDismissConnection)
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    items(
                        items = filtered,
                        key = { "${it.entry.id}_${it.originalIndex}" },
                    ) { item ->
                        val isCurrent = item.originalIndex == playlist.currentIndex
                        val isNext = item.originalIndex == playlist.nextEntryIndex
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(11.dp))
                                .background(if (isCurrent) theme.goldSoft else Color.Transparent)
                                .border(
                                    width = if (isCurrent) 0.9.dp else 0.dp,
                                    color = if (isCurrent) theme.borderGold else Color.Transparent,
                                    shape = RoundedCornerShape(11.dp),
                                )
                                .clickable {
                                    focusManager.clearFocus()
                                    onJumpToIndex(item.originalIndex)
                                    onDismiss()
                                }
                                .padding(horizontal = 10.dp, vertical = 9.dp)
                                .testTag("playlist.item.${item.originalIndex}"),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(9.dp),
                        ) {
                            Box(
                                modifier = Modifier.width(26.dp),
                                contentAlignment = Alignment.Center,
                            ) {
                                if (isCurrent) {
                                    Icon(
                                        imageVector = Icons.Rounded.GraphicEq,
                                        contentDescription = null,
                                        tint = theme.goldBright,
                                        modifier = Modifier.size(16.dp),
                                    )
                                } else {
                                    Text(
                                        text = (item.originalIndex + 1).toString(),
                                        style = PianoFont.mono(11.sp),
                                        color = theme.textMuted,
                                    )
                                }
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                ) {
                                    Text(
                                        text = item.entry.title,
                                        style = PianoFont.body(13.sp, if (isCurrent) FontWeight.Bold else FontWeight.Medium),
                                        color = if (isCurrent) theme.goldBright else theme.textPrimary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.weight(1f, fill = false),
                                    )
                                    if (isNext) {
                                        Text(
                                            text = strings.text("ui.playlist.nextBadge"),
                                            style = PianoFont.body(9.5.sp, FontWeight.Bold),
                                            color = theme.goldBright,
                                            modifier = Modifier
                                                .background(theme.goldSoft, CircleShape)
                                                .padding(horizontal = 6.dp, vertical = 1.dp),
                                        )
                                    }
                                }
                                val badge = if (item.entry.isImported) {
                                    strings.text("ui.playlist.importedTag")
                                } else {
                                    UiFormatters.categoryBadge(item.entry.category, strings)
                                }
                                Text(
                                    text = "${item.entry.composer} · $badge",
                                    style = PianoFont.body(11.sp),
                                    color = theme.textMuted,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }

                            if (playlist.canReorderOrRemove && searchQuery.isEmpty()) {
                                if (item.originalIndex > 0) {
                                    Icon(
                                        imageVector = Icons.Rounded.ArrowUpward,
                                        contentDescription = null,
                                        tint = theme.textMuted,
                                        modifier = Modifier
                                            .size(20.dp)
                                            .clickable { onMoveItem(item.originalIndex, item.originalIndex - 1) },
                                    )
                                }
                                if (item.originalIndex < playlist.totalCount - 1) {
                                    Icon(
                                        imageVector = Icons.Rounded.ArrowDownward,
                                        contentDescription = null,
                                        tint = theme.textMuted,
                                        modifier = Modifier
                                            .size(20.dp)
                                            .clickable { onMoveItem(item.originalIndex, item.originalIndex + 1) },
                                    )
                                }
                                Icon(
                                    imageVector = Icons.Rounded.DeleteOutline,
                                    contentDescription = null,
                                    tint = theme.rose,
                                    modifier = Modifier
                                        .size(20.dp)
                                        .clickable { onRemoveIndex(item.originalIndex) },
                                )
                            } else {
                                Text(
                                    text = UiFormatters.formatDuration(item.entry.durationSec),
                                    style = PianoFont.mono(10.5.sp),
                                    color = if (isCurrent) theme.goldBright else theme.textMuted,
                                )
                            }
                        }
                    }
                }
            }
            Spacer(modifier = Modifier.height(16.dp))
        }
    }
}
