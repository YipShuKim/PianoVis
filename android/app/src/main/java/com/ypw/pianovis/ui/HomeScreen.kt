package com.ypw.pianovis.ui

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.BarChart
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FilterList
import androidx.compose.material.icons.rounded.GridView
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.LibraryMusic
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.SwapVert
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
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
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ypw.pianovis.R
import com.ypw.pianovis.app.AdaptiveLayoutMetrics
import com.ypw.pianovis.app.LocalAppStrings
import com.ypw.pianovis.app.LocalPianoTheme
import com.ypw.pianovis.app.PianoFont
import com.ypw.pianovis.app.glassCapsule
import com.ypw.pianovis.app.glassCard

@Composable
fun HomeScreen(
    state: PianoVisUiState,
    metrics: AdaptiveLayoutMetrics,
    callbacks: PianoVisUiCallbacks,
    modifier: Modifier = Modifier,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val focusManager = LocalFocusManager.current
    val scrollDismissConnection = rememberScrollToDismissKeyboardConnection(focusManager)

    val columns = metrics.homeColumnCount
    val gridSpacing = metrics.homeGridSpacing.dp
    val coverHeight = metrics.homeCoverHeight.dp
    val compactCard = metrics.isCompactGridCard
    val horizontalStart = (metrics.safeAreaInsets.start + metrics.homeStartPadding).dp
    val horizontalEnd = (metrics.safeAreaInsets.end + metrics.homeEndPadding).dp
    val topPad = (metrics.safeAreaInsets.top + metrics.homeTopPadding).dp
    val bottomPad = (metrics.safeAreaInsets.bottom + 24f).dp
    val maxContentWidth = metrics.homeMaxContentWidth?.dp

    val nonZeroCategories = remember(state.categoryCounts) {
        UiSongCategory.entries.filter { (state.categoryCounts[it] ?: 0) > 0 }
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(theme.pageGradient),
    ) {
        // Subtle ambient studio glows
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.radialGradient(
                        colors = listOf(
                            theme.gold.copy(alpha = if (theme.isDark) 0.13f else 0.08f),
                            Color.Transparent,
                        ),
                        radius = 900f,
                    )
                )
        )

        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(top = topPad),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            val widthConstraint = if (maxContentWidth != null) {
                Modifier.widthIn(max = maxContentWidth).fillMaxWidth()
            } else {
                Modifier.fillMaxWidth()
            }

            // Fixed compact top header + debounced search bar
            Column(
                modifier = widthConstraint
                    .padding(start = horizontalStart, end = horizontalEnd)
                    .padding(bottom = if (metrics.isCompactHeight) 6.dp else 8.dp),
                verticalArrangement = Arrangement.spacedBy(if (metrics.isCompactHeight) 6.dp else 8.dp),
            ) {
                HomeHeaderRow(
                    state = state,
                    metrics = metrics,
                    callbacks = callbacks,
                    onBeforeModal = { focusManager.clearFocus() },
                )

                SongSearchField(
                    query = state.filters.searchQuery,
                    onQueryChange = callbacks.onSearchQueryChange,
                    placeholder = strings.text("ui.home.searchPlaceholder"),
                    height = if (metrics.isCompactHeight) 36.dp else 40.dp,
                    testTag = "home.searchField",
                )
            }

            // Scrollable catalog grid with immediate scroll-to-dismiss keyboard
            LazyVerticalGrid(
                columns = GridCells.Fixed(columns),
                modifier = widthConstraint
                    .weight(1f)
                    .nestedScroll(scrollDismissConnection)
                    .testTag("home.grid"),
                contentPadding = PaddingValues(
                    start = horizontalStart,
                    end = horizontalEnd,
                    top = 2.dp,
                    bottom = bottomPad,
                ),
                horizontalArrangement = Arrangement.spacedBy(gridSpacing),
                verticalArrangement = Arrangement.spacedBy(gridSpacing),
            ) {
                // Category pills row + inline artist/composer filter strip when facets exist
                item(span = { GridItemSpan(maxLineSpan) }, key = "categoryPills") {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        CategoryPillsRow(
                            categories = nonZeroCategories,
                            categoryCounts = state.categoryCounts,
                            totalCount = state.totalCatalogCount,
                            selectedCategory = state.filters.selectedCategory,
                            onSelectCategory = callbacks.onSelectCategory,
                        )
                        if (state.composerFacets.isNotEmpty()) {
                            val activeTotal = state.filters.selectedCategory?.let { state.categoryCounts[it] ?: 0 }
                                ?: state.totalCatalogCount
                            ComposerFilterStrip(
                                facets = state.composerFacets,
                                totalCount = activeTotal,
                                isPop = state.filters.selectedCategory == UiSongCategory.POP,
                                selectedKey = state.filters.selectedComposerKey,
                                onSelectKey = callbacks.onSelectComposerKey,
                            )
                        }
                    }
                }

                // Inline 4-pill filter controls (Group -> Sort -> Key -> Grade 1–10 + circular reset)
                item(span = { GridItemSpan(maxLineSpan) }, key = "filterBar") {
                    HomeFilterControlsBar(
                        filters = state.filters,
                        callbacks = callbacks,
                    )
                }

                // Error & success banners
                state.errorMessage?.let { error ->
                    item(span = { GridItemSpan(maxLineSpan) }, key = "errorBanner") {
                        StatusBannerRow(
                            message = error,
                            isError = true,
                            onDismiss = callbacks.onDismissError,
                        )
                    }
                }
                state.bannerMessage?.let { message ->
                    item(span = { GridItemSpan(maxLineSpan) }, key = "infoBanner") {
                        StatusBannerRow(
                            message = message,
                            isError = false,
                            onDismiss = callbacks.onDismissBanner,
                        )
                    }
                }

                // "My Favorites" horizontal carousel (always visible & tappable matching iOS)
                item(span = { GridItemSpan(maxLineSpan) }, key = "favoritesCarousel") {
                    HomeFavoritesCarousel(
                        favorites = state.favoriteEntries,
                        activeSongId = state.currentSong?.id,
                        loadingSongId = state.playback.loadingSongId,
                        onOpenAll = {
                            focusManager.clearFocus()
                            callbacks.onOpenFavorites()
                        },
                        onSelectSong = { entry ->
                            focusManager.clearFocus()
                            callbacks.onSelectSongFromFavorites(entry, state.favoriteEntries)
                        },
                        onToggleFavorite = callbacks.onToggleFavorite,
                    )
                }

                // Imported MIDI section
                if (state.importedEntries.isNotEmpty()) {
                    item(span = { GridItemSpan(maxLineSpan) }, key = "importedHeader") {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Text(
                                text = strings.text("ui.home.importedSectionTitle"),
                                style = PianoFont.body(14.sp, FontWeight.Bold),
                                color = theme.goldBright,
                            )
                            CountChip(state.importedEntries.size.toString())
                            Spacer(modifier = Modifier.weight(1f))
                            Text(
                                text = strings.text("native.onDeviceOnly"),
                                style = PianoFont.body(11.sp),
                                color = theme.textMuted,
                            )
                        }
                    }
                    items(
                        items = state.importedEntries,
                        key = { "imported_${it.id}" },
                    ) { entry ->
                        SongCard(
                            entry = entry,
                            coverHeight = coverHeight,
                            compact = compactCard,
                            isLoading = state.playback.loadingSongId == entry.id,
                            isActive = state.currentSong?.id == entry.id,
                            trackPrefix = "importedTrack",
                            onTap = {
                                focusManager.clearFocus()
                                callbacks.onSelectImportedSong(entry)
                            },
                            onToggleFavorite = { callbacks.onToggleFavorite(entry.id) },
                            onDeleteImported = { callbacks.onDeleteImportedSong(entry.id) },
                        )
                    }
                }

                // Cross-category search fallback banner
                if (state.filters.isCrossCategoryFallback) {
                    item(span = { GridItemSpan(maxLineSpan) }, key = "crossCategoryBanner") {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .glassCard(theme = theme, cornerRadius = 10.dp)
                                .padding(horizontal = 10.dp, vertical = 7.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Search,
                                contentDescription = null,
                                tint = theme.goldBright,
                                modifier = Modifier.size(14.dp),
                            )
                            Text(
                                text = strings.text(
                                    "ui.home.crossCategoryBanner",
                                    mapOf("count" to state.filters.crossCategoryMatchCount.toString()),
                                ),
                                style = PianoFont.body(11.5.sp, FontWeight.Medium),
                                color = theme.textSecondary,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }

                // Main catalog sections
                val isInitialLoading = !state.isCatalogLoaded ||
                    (state.totalCatalogCount == 0 && !state.filters.hasActiveRefinements && state.errorMessage == null && state.libraryInfo == null)
                if (isInitialLoading && state.catalogSections.isEmpty()) {
                    item(span = { GridItemSpan(maxLineSpan) }, key = "loadingCatalog") {
                        LoadingCatalogState()
                    }
                } else if (state.catalogSections.isEmpty()) {
                    item(span = { GridItemSpan(maxLineSpan) }, key = "emptyCatalog") {
                        EmptyCatalogState(
                            hasFilters = state.filters.hasActiveRefinements,
                            onClearFilters = callbacks.onClearFilters,
                        )
                    }
                } else {
                    state.catalogSections.forEach { section ->
                        if (section.title.isNotBlank()) {
                            item(span = { GridItemSpan(maxLineSpan) }, key = "sec_${section.id}") {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(top = 6.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(7.dp),
                                ) {
                                    Text(
                                        text = section.title,
                                        style = PianoFont.display(if (compactCard) 16.sp else 17.5.sp, FontWeight.Bold),
                                        color = theme.textPrimary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    CountChip(section.entries.size.toString())
                                    Spacer(modifier = Modifier.weight(1f))
                                    if (!section.subtitle.isNullOrBlank()) {
                                        Text(
                                            text = section.subtitle,
                                            style = PianoFont.body(11.sp),
                                            color = theme.textMuted,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                }
                            }
                        }

                        items(
                            items = section.entries,
                            key = { "${section.id}_${it.id}" },
                        ) { entry ->
                            SongCard(
                                entry = entry,
                                coverHeight = coverHeight,
                                compact = compactCard,
                                isLoading = state.playback.loadingSongId == entry.id,
                                isActive = state.currentSong?.id == entry.id,
                                trackPrefix = "libraryTrack",
                                onTap = {
                                    focusManager.clearFocus()
                                    callbacks.onSelectSong(entry)
                                },
                                onToggleFavorite = { callbacks.onToggleFavorite(entry.id) },
                            )
                        }
                    }
                }
            }
        }

        // Bottom gradient scrim so scrolled card metadata never collides behind transparent nav buttons
        if (metrics.safeAreaInsets.bottom > 0f) {
            BottomNavScrim(
                insetBottomDp = metrics.safeAreaInsets.bottom,
                modifier = Modifier.align(Alignment.BottomCenter),
            )
        }
    }
}

@Composable
internal fun BottomNavScrim(
    insetBottomDp: Float,
    modifier: Modifier = Modifier,
) {
    val theme = LocalPianoTheme.current
    val baseColor = if (theme.isDark) Color(0xFF07090F) else Color(0xFFF6F1E7)
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height((insetBottomDp + 20f).dp)
            .background(
                Brush.verticalGradient(
                    colors = listOf(
                        baseColor.copy(alpha = 0f),
                        baseColor.copy(alpha = 0.86f),
                        baseColor,
                    )
                )
            )
    )
}

@Composable
private fun HomeHeaderRow(
    state: PianoVisUiState,
    metrics: AdaptiveLayoutMetrics,
    callbacks: PianoVisUiCallbacks,
    onBeforeModal: () -> Unit,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val isNarrow = metrics.widthDp < 380f
    val showSubtitle = !metrics.isCompactHeight || metrics.heightDp >= 420f
    val showLibraryText = !isNarrow
    val iconSize = if (metrics.isCompactHeight) 30.dp else 32.dp
    val libraryDesc = strings.text("native.openLibraryManager")
    val themeDesc = strings.text("native.toggleTheme")

    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(if (isNarrow) 6.dp else 8.dp),
    ) {
        // Brand emblem (real app launcher vector artwork) + title
        Row(
            modifier = Modifier.weight(1f),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(if (isNarrow) 7.dp else 9.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(if (metrics.isCompactHeight) 28.dp else 32.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(Color(0xFF0D0F14)),
                contentAlignment = Alignment.Center,
            ) {
                Image(
                    painter = painterResource(id = R.drawable.ic_launcher_foreground),
                    contentDescription = null,
                    modifier = Modifier
                        .fillMaxSize()
                        .graphicsLayer {
                            scaleX = 1.98f
                            scaleY = 1.98f
                        },
                )
            }
            Column(verticalArrangement = Arrangement.spacedBy(0.dp)) {
                Text(
                    text = strings.text("app.name"),
                    style = PianoFont.display(if (metrics.isCompactHeight) 18.sp else 20.sp, FontWeight.Bold),
                    color = theme.gold,
                    maxLines = 1,
                )
                if (showSubtitle) {
                    Text(
                        text = strings.text("ui.home.subtitle"),
                        style = PianoFont.body(9.5.sp, FontWeight.Medium).copy(lineHeight = 12.sp),
                        color = theme.textMuted,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }

        // Action cluster matching iOS order: [Library] -> [Language] -> [Theme]
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(if (isNarrow) 5.dp else 6.dp),
        ) {
            // Library manager button
            Row(
                modifier = Modifier
                    .height(iconSize)
                    .glassCapsule(theme = theme)
                    .clickable {
                        onBeforeModal()
                        callbacks.onSetShowLibraryManager(true)
                    }
                    .padding(horizontal = if (showLibraryText) 10.dp else 8.dp)
                    .semantics { contentDescription = libraryDesc }
                    .testTag("home.libraryButton"),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Icon(
                    imageVector = Icons.Rounded.LibraryMusic,
                    contentDescription = null,
                    tint = theme.goldBright,
                    modifier = Modifier.size(15.dp),
                )
                if (showLibraryText) {
                    Text(
                        text = strings.text("native.library"),
                        style = PianoFont.body(11.5.sp, FontWeight.Bold),
                        color = theme.goldBright,
                        maxLines = 1,
                    )
                }
            }

            // 8-language selector
            LanguageMenu(
                currentLanguage = state.language,
                onSelectLanguage = callbacks.onSelectLanguage,
                size = iconSize,
            )

            // Dark/Light theme toggle
            Box(
                modifier = Modifier
                    .size(iconSize)
                    .glassCapsule(theme = theme)
                    .clickable(onClick = callbacks.onToggleTheme)
                    .semantics { contentDescription = themeDesc }
                    .testTag("home.themeButton"),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = if (state.settings.isDarkTheme) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                    contentDescription = null,
                    tint = theme.goldBright,
                    modifier = Modifier.size(16.dp),
                )
            }
        }
    }
}

@Composable
private fun CategoryPillsRow(
    categories: List<UiSongCategory>,
    categoryCounts: Map<UiSongCategory, Int>,
    totalCount: Int,
    selectedCategory: UiSongCategory?,
    onSelectCategory: (UiSongCategory?) -> Unit,
) {
    val strings = LocalAppStrings.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        FilterPillChip(
            label = strings.text("ui.home.all"),
            count = totalCount.takeIf { it > 0 },
            selected = selectedCategory == null,
            onClick = { onSelectCategory(null) },
            testTag = "category.all",
        )
        categories.forEach { category ->
            val count = categoryCounts[category] ?: 0
            FilterPillChip(
                label = UiFormatters.categoryLabel(category, strings),
                count = count,
                selected = selectedCategory == category,
                onClick = { onSelectCategory(category) },
                testTag = "category.${category.key}",
            )
        }
    }
}

@Composable
private fun HomeFilterControlsBar(
    filters: UiFilterState,
    callbacks: PianoVisUiCallbacks,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    var groupMenuExpanded by remember { mutableStateOf(false) }
    var sortMenuExpanded by remember { mutableStateOf(false) }
    var keyMenuExpanded by remember { mutableStateOf(false) }
    var gradeMenuExpanded by remember { mutableStateOf(false) }

    val hasAnyActiveFilter = filters.hasActiveRefinements ||
        filters.groupMode != UiCatalogGroupMode.NONE ||
        filters.sortMode != UiCatalogSortMode.POPULAR

    val selectedGradeLabel = if (filters.selectedGrade != null) {
        strings.text("ui.home.gradeLabel", mapOf("grade" to filters.selectedGrade.toString()))
    } else {
        strings.text("ui.home.allGrades")
    }

    val filterScroll = rememberScrollState()
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .graphicsLayer(compositingStrategy = CompositingStrategy.Offscreen)
            .drawWithContent {
                drawContent()
                val fadePx = 12.dp.toPx().coerceAtMost(size.width * 0.12f)
                if (fadePx > 0f && filterScroll.canScrollForward) {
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
            .horizontalScroll(filterScroll)
            .padding(end = if (filterScroll.canScrollForward) 10.dp else 0.dp),
        horizontalArrangement = Arrangement.spacedBy(4.5.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        // 1. Group dropdown
        Box {
            FilterMenuChip(
                icon = Icons.Rounded.GridView,
                text = UiFormatters.groupModeLabel(filters.groupMode, strings),
                active = filters.groupMode != UiCatalogGroupMode.NONE,
                onClick = { groupMenuExpanded = true },
                testTag = "home.groupDropdown",
            )
            DropdownMenu(
                expanded = groupMenuExpanded,
                onDismissRequest = { groupMenuExpanded = false },
                modifier = Modifier.background(theme.backgroundElevated),
            ) {
                UiCatalogGroupMode.entries.forEach { mode ->
                    FilterDropdownMenuItem(
                        label = UiFormatters.groupModeLabel(mode, strings),
                        selected = mode == filters.groupMode,
                        onClick = {
                            groupMenuExpanded = false
                            callbacks.onSelectGroupMode(mode)
                        },
                    )
                }
            }
        }

        // 2. Sort dropdown
        Box {
            FilterMenuChip(
                icon = Icons.Rounded.SwapVert,
                text = UiFormatters.sortModeLabel(filters.sortMode, strings),
                active = filters.sortMode != UiCatalogSortMode.POPULAR,
                onClick = { sortMenuExpanded = true },
                testTag = "home.sortDropdown",
            )
            DropdownMenu(
                expanded = sortMenuExpanded,
                onDismissRequest = { sortMenuExpanded = false },
                modifier = Modifier.background(theme.backgroundElevated),
            ) {
                UiCatalogSortMode.entries.forEach { mode ->
                    FilterDropdownMenuItem(
                        label = UiFormatters.sortModeLabel(mode, strings),
                        selected = mode == filters.sortMode,
                        onClick = {
                            sortMenuExpanded = false
                            callbacks.onSelectSortMode(mode)
                        },
                    )
                }
            }
        }

        // 3. Key signature dropdown
        Box {
            FilterMenuChip(
                icon = Icons.Rounded.MusicNote,
                text = UiFormatters.keyFilterLabel(filters.selectedKeyFilter, strings),
                active = filters.selectedKeyFilter != UiKeySignatureFilter.ALL,
                onClick = { keyMenuExpanded = true },
                testTag = "home.keyDropdown",
            )
            DropdownMenu(
                expanded = keyMenuExpanded,
                onDismissRequest = { keyMenuExpanded = false },
                modifier = Modifier.background(theme.backgroundElevated),
            ) {
                UiKeySignatureFilter.entries.forEach { kf ->
                    FilterDropdownMenuItem(
                        label = UiFormatters.keyFilterLabel(kf, strings),
                        selected = kf == filters.selectedKeyFilter,
                        onClick = {
                            keyMenuExpanded = false
                            callbacks.onSelectKeyFilter(kf)
                        },
                    )
                }
            }
        }

        // 4. Difficulty Grade 1–10 dropdown
        Box {
            FilterMenuChip(
                icon = Icons.Rounded.BarChart,
                text = selectedGradeLabel,
                active = filters.selectedGrade != null,
                onClick = { gradeMenuExpanded = true },
                testTag = "home.gradeDropdown",
            )
            DropdownMenu(
                expanded = gradeMenuExpanded,
                onDismissRequest = { gradeMenuExpanded = false },
                modifier = Modifier.background(theme.backgroundElevated),
            ) {
                FilterDropdownMenuItem(
                    label = strings.text("ui.home.allGrades"),
                    selected = filters.selectedGrade == null,
                    onClick = {
                        gradeMenuExpanded = false
                        callbacks.onSelectGrade(null)
                    },
                )
                (1..10).forEach { grade ->
                    FilterDropdownMenuItem(
                        label = strings.text("ui.home.gradeLabel", mapOf("grade" to grade.toString())),
                        selected = filters.selectedGrade == grade,
                        onClick = {
                            gradeMenuExpanded = false
                            callbacks.onSelectGrade(grade)
                        },
                    )
                }
            }
        }

        // Circular gold icon-only reset button when any filter/sort/group is active
        if (hasAnyActiveFilter) {
            val resetDesc = strings.text("ui.home.resetFilters")
            Box(
                modifier = Modifier
                    .size(26.dp)
                    .clip(CircleShape)
                    .background(theme.goldSoft)
                    .clickable(onClick = callbacks.onClearFilters)
                    .semantics { contentDescription = resetDesc }
                    .testTag("home.clearFilters"),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = Icons.Rounded.Refresh,
                    contentDescription = null,
                    tint = theme.goldBright,
                    modifier = Modifier.size(13.dp),
                )
            }
        }
    }
}

@Composable
private fun FilterDropdownMenuItem(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
) {
    val theme = LocalPianoTheme.current
    DropdownMenuItem(
        text = {
            Text(
                text = label,
                color = if (selected) theme.goldBright else theme.textPrimary,
                fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal,
            )
        },
        trailingIcon = if (selected) {
            {
                Icon(
                    imageVector = Icons.Rounded.Check,
                    contentDescription = null,
                    tint = theme.goldBright,
                    modifier = Modifier.size(16.dp),
                )
            }
        } else {
            null
        },
        onClick = onClick,
    )
}

@Composable
internal fun ComposerFilterStrip(
    facets: List<UiComposerFacet>,
    totalCount: Int,
    isPop: Boolean = false,
    selectedKey: String?,
    onSelectKey: (String?) -> Unit,
    modifier: Modifier = Modifier,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    var menuExpanded by remember { mutableStateOf(false) }
    val allLabel = if (isPop) strings.text("ui.home.allArtists") else strings.text("ui.home.allComposers")
    val menuDesc = if (isPop) {
        strings.text("ui.home.artistFilterPop")
    } else {
        strings.text("ui.home.artistFilterClassical")
    }

    Row(
        modifier = modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Row(
            modifier = Modifier
                .weight(1f)
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(7.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            FilterPillChip(
                label = allLabel,
                count = totalCount,
                selected = selectedKey == null,
                onClick = { onSelectKey(null) },
                compact = true,
            )
            facets.forEach { facet ->
                FilterPillChip(
                    label = facet.displayName,
                    count = facet.count,
                    selected = selectedKey == facet.key,
                    onClick = { onSelectKey(if (selectedKey == facet.key) null else facet.key) },
                    compact = true,
                )
            }
        }

        if (facets.size > 3) {
            Box {
                Box(
                    modifier = Modifier
                        .size(32.dp)
                        .clip(CircleShape)
                        .clickable { menuExpanded = true }
                        .semantics { contentDescription = menuDesc }
                        .testTag("home.composerFilterMenu"),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = Icons.Rounded.FilterList,
                        contentDescription = null,
                        tint = theme.gold,
                        modifier = Modifier.size(20.dp),
                    )
                }
                DropdownMenu(
                    expanded = menuExpanded,
                    onDismissRequest = { menuExpanded = false },
                    modifier = Modifier.background(theme.backgroundElevated),
                ) {
                    FilterDropdownMenuItem(
                        label = "$allLabel ($totalCount)",
                        selected = selectedKey == null,
                        onClick = {
                            menuExpanded = false
                            onSelectKey(null)
                        },
                    )
                    facets.forEach { facet ->
                        FilterDropdownMenuItem(
                            label = "${facet.displayName} (${facet.count})",
                            selected = selectedKey == facet.key,
                            onClick = {
                                menuExpanded = false
                                onSelectKey(facet.key)
                            },
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun HomeFavoritesCarousel(
    favorites: List<UiSongSummary>,
    activeSongId: String?,
    loadingSongId: String?,
    onOpenAll: () -> Unit,
    onSelectSong: (UiSongSummary) -> Unit,
    onToggleFavorite: (String) -> Unit,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    val viewAllDesc = strings.text("ui.home.viewAll")

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 2.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .glassCard(theme = theme, cornerRadius = 12.dp)
                .clickable(onClick = onOpenAll)
                .padding(horizontal = 11.dp, vertical = 8.dp)
                .semantics { contentDescription = viewAllDesc }
                .testTag("home.favoritesViewAll"),
            verticalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Icon(
                    imageVector = Icons.Rounded.Favorite,
                    contentDescription = null,
                    tint = theme.rose,
                    modifier = Modifier.size(15.dp),
                )
                Text(
                    text = strings.text("ui.home.favorites"),
                    style = PianoFont.body(14.5.sp, FontWeight.Bold),
                    color = theme.textPrimary,
                    maxLines = 1,
                )
                Text(
                    text = favorites.size.toString(),
                    style = PianoFont.mono(11.sp, FontWeight.SemiBold),
                    color = theme.rose,
                    modifier = Modifier
                        .background(theme.rose.copy(alpha = 0.12f), CircleShape)
                        .padding(horizontal = 7.dp, vertical = 1.5.dp),
                )
                Spacer(modifier = Modifier.weight(1f))
                Text(
                    text = viewAllDesc,
                    style = PianoFont.body(12.sp, FontWeight.SemiBold),
                    color = theme.gold,
                    maxLines = 1,
                )
                Icon(
                    imageVector = Icons.Rounded.ChevronRight,
                    contentDescription = null,
                    tint = theme.gold,
                    modifier = Modifier.size(14.dp),
                )
            }
            if (favorites.isEmpty()) {
                Text(
                    text = strings.text("ui.home.favoritesEmpty"),
                    style = PianoFont.body(11.5.sp),
                    color = theme.textSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }

        if (favorites.isNotEmpty()) {
            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(9.dp),
            ) {
                items(items = favorites, key = { "fav_card_${it.id}" }) { entry ->
                    SongCard(
                        entry = entry,
                        coverHeight = 60.dp,
                        compact = true,
                        isLoading = loadingSongId == entry.id,
                        isActive = activeSongId == entry.id,
                        trackPrefix = "favoriteCarouselTrack",
                        onTap = { onSelectSong(entry) },
                        onToggleFavorite = { onToggleFavorite(entry.id) },
                        modifier = Modifier.width(184.dp),
                    )
                }
            }
        }
    }
}

@Composable
internal fun FilterPillChip(
    label: String,
    count: Int?,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    compact: Boolean = false,
    testTag: String? = null,
) {
    val theme = LocalPianoTheme.current
    val shape = CircleShape
    val bgModifier = if (selected) {
        Modifier.background(
            brush = Brush.linearGradient(listOf(Color(0xFFF5C85B), Color(0xFFD4AF5A))),
            shape = shape,
        )
    } else {
        Modifier
            .background(theme.surface, shape)
            .border(0.8.dp, theme.borderHairline, shape)
    }
    val textColor = if (selected) Color(0xFF141008) else theme.textSecondary
    val taggedModifier = if (testTag != null) modifier.testTag(testTag) else modifier

    Row(
        modifier = taggedModifier
            .height(if (compact) 26.dp else 30.dp)
            .clip(shape)
            .then(bgModifier)
            .clickable(onClick = onClick)
            .padding(horizontal = if (compact) 9.dp else 11.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Text(
            text = label,
            style = PianoFont.body(
                size = if (compact) 11.sp else 12.sp,
                weight = if (selected) FontWeight.Bold else FontWeight.Medium,
            ),
            color = textColor,
            maxLines = 1,
        )
        if (count != null && count > 0) {
            Text(
                text = count.toString(),
                style = PianoFont.mono(if (compact) 9.5.sp else 10.sp, FontWeight.SemiBold),
                color = if (selected) Color(0xFF141008).copy(alpha = 0.72f) else theme.textMuted,
                maxLines = 1,
            )
        }
    }
}

@Composable
private fun FilterMenuChip(
    icon: ImageVector,
    text: String,
    active: Boolean,
    onClick: () -> Unit,
    testTag: String,
) {
    val theme = LocalPianoTheme.current
    Row(
        modifier = Modifier
            .height(28.dp)
            .clip(CircleShape)
            .background(if (active) theme.goldSoft else theme.surface)
            .border(0.9.dp, if (active) theme.borderGold else theme.borderHairline, CircleShape)
            .clickable(onClick = onClick)
            .padding(horizontal = 7.dp)
            .testTag(testTag),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(3.dp),
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = if (active) theme.goldBright else theme.gold,
            modifier = Modifier.size(11.5.dp),
        )
        Text(
            text = text,
            style = PianoFont.body(11.sp, FontWeight.SemiBold),
            color = if (active) theme.goldBright else theme.textPrimary,
            maxLines = 1,
        )
        Icon(
            imageVector = Icons.Rounded.KeyboardArrowDown,
            contentDescription = null,
            tint = if (active) theme.gold else theme.textMuted,
            modifier = Modifier.size(11.5.dp),
        )
    }
}

@Composable
internal fun CountChip(text: String) {
    val theme = LocalPianoTheme.current
    Text(
        text = text,
        style = PianoFont.mono(10.5.sp, FontWeight.Bold),
        color = theme.goldBright,
        modifier = Modifier
            .background(theme.goldSoft, CircleShape)
            .padding(horizontal = 6.5.dp, vertical = 1.5.dp),
    )
}

@Composable
internal fun StatusBannerRow(
    message: String,
    isError: Boolean,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val theme = LocalPianoTheme.current
    val tint = if (isError) theme.rose else theme.emerald
    Row(
        modifier = modifier
            .fillMaxWidth()
            .glassCard(theme = theme, cornerRadius = 11.dp, goldBorder = !isError)
            .padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Icon(
            imageVector = if (isError) Icons.Rounded.ErrorOutline else Icons.Rounded.CheckCircle,
            contentDescription = null,
            tint = tint,
            modifier = Modifier.size(16.dp),
        )
        Text(
            text = message,
            style = PianoFont.body(12.sp, FontWeight.Medium),
            color = theme.textPrimary,
            modifier = Modifier.weight(1f),
        )
        Icon(
            imageVector = Icons.Rounded.Close,
            contentDescription = null,
            tint = theme.textMuted,
            modifier = Modifier
                .size(18.dp)
                .clip(CircleShape)
                .clickable(onClick = onDismiss),
        )
    }
}

@Composable
private fun LoadingCatalogState() {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 56.dp)
            .testTag("home.loadingState"),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        CircularProgressIndicator(
            color = theme.goldBright,
            strokeWidth = 2.5.dp,
            modifier = Modifier.size(28.dp),
        )
        Text(
            text = strings.text("ui.home.loading"),
            style = PianoFont.body(13.5.sp, FontWeight.Medium),
            color = theme.textSecondary,
        )
    }
}

@Composable
private fun EmptyCatalogState(
    hasFilters: Boolean,
    onClearFilters: () -> Unit,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 44.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Icon(
            imageVector = Icons.Rounded.AutoAwesome,
            contentDescription = null,
            tint = theme.textMuted,
            modifier = Modifier.size(28.dp),
        )
        Text(
            text = strings.text("ui.home.noMatches"),
            style = PianoFont.body(14.sp, FontWeight.Medium),
            color = theme.textSecondary,
        )
        if (hasFilters) {
            Text(
                text = strings.text("ui.home.clearFiltersShowAll"),
                style = PianoFont.body(12.5.sp, FontWeight.Bold),
                color = Color(0xFF141008),
                modifier = Modifier
                    .clip(CircleShape)
                    .background(Brush.linearGradient(listOf(Color(0xFFF5C85B), Color(0xFFD4AF5A))))
                    .clickable(onClick = onClearFilters)
                    .padding(horizontal = 16.dp, vertical = 8.dp),
            )
        }
    }
}
