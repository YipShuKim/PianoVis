package com.ypw.pianovis.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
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
import java.util.Locale

@Composable
fun FavoritesScreen(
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
    var selectedComposerKey by remember { mutableStateOf<String?>(null) }

    val favorites = state.favoriteEntries
    val composerFacets = remember(favorites) {
        favorites
            .groupBy { it.composerKey }
            .map { (key, list) ->
                UiComposerFacet(
                    key = key,
                    displayName = list.firstOrNull()?.composer?.ifBlank { key } ?: key,
                    count = list.size,
                )
            }
            .sortedByDescending { it.count }
    }

    val filtered = remember(favorites, query, selectedComposerKey, state.filters.sortMode) {
        val needle = query.trim().lowercase(Locale.ROOT)
        val matched = favorites.filter { entry ->
            val matchesComposer = selectedComposerKey == null || entry.composerKey == selectedComposerKey
            if (!matchesComposer) return@filter false
            if (needle.isEmpty()) return@filter true
            val hay = buildString {
                append(entry.title.lowercase(Locale.ROOT))
                append(' ')
                append(entry.composer.lowercase(Locale.ROOT))
                append(' ')
                append(entry.keySignatureLabel.lowercase(Locale.ROOT))
                entry.aliases.forEach {
                    append(' ')
                    append(it.lowercase(Locale.ROOT))
                }
            }
            needle.split(Regex("\\s+")).all { hay.contains(it) }
        }
        when (state.filters.sortMode) {
            UiCatalogSortMode.POPULAR -> matched.sortedWith(compareByDescending<UiSongSummary> { it.playCount }.thenBy { it.title })
            UiCatalogSortMode.DIFFICULTY_ASC -> matched.sortedWith(compareBy<UiSongSummary> { it.difficulty }.thenBy { it.title })
            UiCatalogSortMode.DIFFICULTY_DESC -> matched.sortedWith(compareByDescending<UiSongSummary> { it.difficulty }.thenBy { it.title })
            UiCatalogSortMode.DURATION_ASC -> matched.sortedWith(compareBy<UiSongSummary> { it.durationSec }.thenBy { it.title })
            UiCatalogSortMode.DURATION_DESC -> matched.sortedWith(compareByDescending<UiSongSummary> { it.durationSec }.thenBy { it.title })
            UiCatalogSortMode.BPM_DESC -> matched.sortedWith(compareByDescending<UiSongSummary> { it.bpm }.thenBy { it.title })
            UiCatalogSortMode.TITLE -> matched.sortedBy { it.title.lowercase(Locale.ROOT) }
        }
    }

    val topPad = (metrics.safeAreaInsets.top + metrics.homeTopPadding).dp
    val bottomPad = (metrics.safeAreaInsets.bottom + 24f).dp
    val creaseExtraPad = if (metrics.isBookMode) (metrics.hingeBounds?.width?.coerceIn(0f, 32f) ?: 0f) * 0.5f else 0f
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
                            .testTag("favorites.back"),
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
                        text = strings.text("ui.home.favorites"),
                        style = PianoFont.display(18.sp, FontWeight.Bold),
                        color = theme.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier
                            .align(Alignment.Center)
                            .padding(horizontal = 48.dp),
                    )
                }

                SongSearchField(
                    query = query,
                    onQueryChange = { query = it },
                    placeholder = strings.text("ui.home.searchFavorites"),
                    testTag = "favorites.searchField",
                )

                if (composerFacets.isNotEmpty()) {
                    ComposerFilterStrip(
                        facets = composerFacets,
                        totalCount = favorites.size,
                        isPop = false,
                        selectedKey = selectedComposerKey,
                        onSelectKey = { selectedComposerKey = it },
                    )
                }
            }

            // Scrollable favorites grid; also dismisses keyboard on vertical drag when list has 1 item.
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
                    .testTag("favorites.grid"),
                contentPadding = PaddingValues(
                    start = startPad + creaseExtraPad.dp,
                    end = endPad + creaseExtraPad.dp,
                    top = 4.dp,
                    bottom = bottomPad,
                ),
                horizontalArrangement = Arrangement.spacedBy((metrics.homeGridSpacing + if (metrics.isBookMode) 12f else 0f).dp),
                verticalArrangement = Arrangement.spacedBy(metrics.homeGridSpacing.dp),
            ) {
                if (filtered.isEmpty()) {
                    item(span = { GridItemSpan(maxLineSpan) }, key = "emptyFavorites") {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 56.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = if (favorites.isEmpty()) {
                                    strings.text("ui.home.favoritesEmpty")
                                } else {
                                    strings.text("ui.home.noMatches")
                                },
                                style = PianoFont.body(14.sp),
                                color = theme.textSecondary,
                            )
                        }
                    }
                } else {
                    items(items = filtered, key = { "fav_${it.id}" }) { entry ->
                        SongCard(
                            entry = entry,
                            coverHeight = metrics.homeCoverHeight.dp,
                            compact = metrics.isCompactGridCard,
                            isLoading = state.playback.loadingSongId == entry.id,
                            isActive = state.currentSong?.id == entry.id,
                            trackPrefix = "favoriteTrack",
                            onTap = {
                                focusManager.clearFocus()
                                callbacks.onSelectSongFromFavorites(entry, filtered)
                            },
                            onToggleFavorite = { callbacks.onToggleFavorite(entry.id) },
                        )
                    }
                }
                item(span = { GridItemSpan(maxLineSpan) }) {
                    Spacer(modifier = Modifier.padding(2.dp))
                }
            }
        }

        if (metrics.safeAreaInsets.bottom > 0f) {
            BottomNavScrim(
                insetBottomDp = metrics.safeAreaInsets.bottom,
                modifier = Modifier.align(Alignment.BottomCenter),
            )
        }
    }
}
