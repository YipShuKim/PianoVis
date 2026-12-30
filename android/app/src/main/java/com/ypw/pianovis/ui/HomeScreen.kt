package com.ypw.pianovis.ui

import androidx.compose.animation.AnimatedVisibility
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
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FilterList
import androidx.compose.material.icons.rounded.LibraryMusic
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.Piano
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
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
                // Category pills row
                item(span = { GridItemSpan(maxLineSpan) }, key = "categoryPills") {
                    CategoryPillsRow(
                        categories = nonZeroCategories,
                        categoryCounts = state.categoryCounts,
                        totalCount = state.totalCatalogCount,
                        selectedCategory = state.filters.selectedCategory,
                        onSelectCategory = callbacks.onSelectCategory,
                    )
                }

                // Compact filter controls (group, sort, key, grade)
                item(span = { GridItemSpan(maxLineSpan) }, key = "filterBar") {
                    HomeFilterControlsBar(
                        filters = state.filters,
                        composerFacets = state.composerFacets,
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

                // "My Favorites" horizontal carousel
                if (state.favoriteEntries.isNotEmpty() || state.filters.searchQuery.isBlank()) {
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
    }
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
    val isNarrow = metrics.widthDp < 410f
    val showSubtitle = (!metrics.isCompactHeight || metrics.heightDp >= 420f) && metrics.widthDp >= 440f
    val showLibraryText = !isNarrow
    val iconSize = if (metrics.isCompactHeight) 30.dp else 32.dp
    val libraryDesc = strings.text("native.openLibraryManager")
    val themeDesc = strings.text("native.toggleTheme")
    val settingsDesc = strings.text("ui.visualizer.settings")

    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(if (isNarrow) 6.dp else 8.dp),
    ) {
        // Brand emblem + title
        Row(
            modifier = Modifier.weight(1f),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(if (isNarrow) 7.dp else 9.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(if (metrics.isCompactHeight) 28.dp else 32.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(
                        Brush.linearGradient(
                            colors = listOf(Color(0xFF1E2538), Color(0xFF0E121D))
                        )
                    )
                    .border(1.dp, theme.borderGold, RoundedCornerShape(8.dp)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = Icons.Rounded.Piano,
                    contentDescription = null,
                    tint = theme.goldBright,
                    modifier = Modifier.size(if (metrics.isCompactHeight) 17.dp else 19.dp),
                )
            }
            Column(verticalArrangement = Arrangement.spacedBy(0.dp)) {
                Text(
                    text = strings.text("app.name"),
                    style = PianoFont.display(if (metrics.isCompactHeight) 18.sp else 20.sp, FontWeight.Bold),
                    color = theme.goldBright,
                    maxLines = 1,
                )
                if (showSubtitle) {
                    Text(
                        text = strings.text("ui.home.subtitle"),
                        style = PianoFont.body(10.5.sp, FontWeight.Medium),
                        color = theme.textMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }

        // Action cluster (zero overlap even at 360dp)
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

            // Settings shortcut
            Box(
                modifier = Modifier
                    .size(iconSize)
                    .glassCapsule(theme = theme)
                    .clickable {
                        onBeforeModal()
                        callbacks.onSetShowSettings(true)
                    }
                    .semantics { contentDescription = settingsDesc }
                    .testTag("home.settingsButton"),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = Icons.Rounded.Settings,
                    contentDescription = null,
                    tint = theme.textSecondary,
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
    composerFacets: List<UiComposerFacet>,
    callbacks: PianoVisUiCallbacks,
) {
    val theme = LocalPianoTheme.current
    val strings = LocalAppStrings.current
    var sortMenuExpanded by remember { mutableStateOf(false) }
    var groupMenuExpanded by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            // Filter drawer toggle
            Row(
                modifier = Modifier
                    .height(30.dp)
                    .glassCapsule(theme = theme, active = filters.filtersExpanded || filters.selectedGrade != null || filters.selectedKeyFilter != UiKeySignatureFilter.ALL)
                    .clickable(onClick = callbacks.onToggleFiltersExpanded)
                    .padding(horizontal = 10.dp)
                    .testTag("home.filterToggle"),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Icon(
                    imageVector = Icons.Rounded.FilterList,
                    contentDescription = null,
                    tint = if (filters.filtersExpanded) theme.goldBright else theme.textSecondary,
                    modifier = Modifier.size(14.dp),
                )
                Text(
                    text = strings.text("ui.home.filterToggle"),
                    style = PianoFont.body(11.5.sp, FontWeight.SemiBold),
                    color = if (filters.filtersExpanded) theme.goldBright else theme.textSecondary,
                    maxLines = 1,
                )
            }

            // Group mode dropdown
            Box {
                SmallDropdownTrigger(
                    prefix = strings.text("ui.home.groupByLabel"),
                    value = UiFormatters.groupModeLabel(filters.groupMode, strings),
                    onClick = { groupMenuExpanded = true },
                    testTag = "home.groupDropdown",
                )
                DropdownMenu(
                    expanded = groupMenuExpanded,
                    onDismissRequest = { groupMenuExpanded = false },
                    modifier = Modifier.background(theme.backgroundElevated),
                ) {
                    UiCatalogGroupMode.entries.forEach { mode ->
                        DropdownMenuItem(
                            text = {
                                Text(
                                    text = UiFormatters.groupModeLabel(mode, strings),
                                    color = if (mode == filters.groupMode) theme.goldBright else theme.textPrimary,
                                    fontWeight = if (mode == filters.groupMode) FontWeight.Bold else FontWeight.Normal,
                                )
                            },
                            onClick = {
                                groupMenuExpanded = false
                                callbacks.onSelectGroupMode(mode)
                            },
                        )
                    }
                }
            }

            // Sort mode dropdown
            Box {
                SmallDropdownTrigger(
                    prefix = strings.text("ui.home.sortByLabel"),
                    value = UiFormatters.sortModeLabel(filters.sortMode, strings),
                    onClick = { sortMenuExpanded = true },
                    testTag = "home.sortDropdown",
                )
                DropdownMenu(
                    expanded = sortMenuExpanded,
                    onDismissRequest = { sortMenuExpanded = false },
                    modifier = Modifier.background(theme.backgroundElevated),
                ) {
                    UiCatalogSortMode.entries.forEach { mode ->
                        DropdownMenuItem(
                            text = {
                                Text(
                                    text = UiFormatters.sortModeLabel(mode, strings),
                                    color = if (mode == filters.sortMode) theme.goldBright else theme.textPrimary,
                                    fontWeight = if (mode == filters.sortMode) FontWeight.Bold else FontWeight.Normal,
                                )
                            },
                            onClick = {
                                sortMenuExpanded = false
                                callbacks.onSelectSortMode(mode)
                            },
                        )
                    }
                }
            }

            if (filters.hasActiveRefinements) {
                Text(
                    text = strings.text("ui.home.clearFiltersShort"),
                    style = PianoFont.body(11.sp, FontWeight.SemiBold),
                    color = theme.rose,
                    maxLines = 1,
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(theme.rose.copy(alpha = 0.14f))
                        .clickable(onClick = callbacks.onClearFilters)
                        .padding(horizontal = 10.dp, vertical = 6.dp)
                        .testTag("home.clearFilters"),
                )
            }
        }

        AnimatedVisibility(visible = filters.filtersExpanded) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .glassCard(theme = theme, cornerRadius = 12.dp)
                    .padding(10.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                // Key signature filter row
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = strings.text("ui.home.keyLabel"),
                        style = PianoFont.body(11.sp, FontWeight.Bold),
                        color = theme.textMuted,
                    )
                    UiKeySignatureFilter.entries.forEach { keyFilter ->
                        FilterPillChip(
                            label = UiFormatters.keyFilterLabel(keyFilter, strings),
                            count = null,
                            selected = filters.selectedKeyFilter == keyFilter,
                            onClick = { callbacks.onSelectKeyFilter(keyFilter) },
                            compact = true,
                        )
                    }
                }

                // Difficulty grade 1–10 chips
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(5.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = strings.text("ui.home.difficultyLabel"),
                        style = PianoFont.body(11.sp, FontWeight.Bold),
                        color = theme.textMuted,
                    )
                    FilterPillChip(
                        label = strings.text("ui.home.allGrades"),
                        count = null,
                        selected = filters.selectedGrade == null,
                        onClick = { callbacks.onSelectGrade(null) },
                        compact = true,
                    )
                    (1..10).forEach { grade ->
                        FilterPillChip(
                            label = strings.text("ui.home.gradeLabel", mapOf("grade" to grade.toString())),
                            count = null,
                            selected = filters.selectedGrade == grade,
                            onClick = { callbacks.onSelectGrade(if (filters.selectedGrade == grade) null else grade) },
                            compact = true,
                        )
                    }
                }

                // Composer / Artist chips (when available)
                if (composerFacets.isNotEmpty()) {
                    ComposerFilterStrip(
                        facets = composerFacets.take(24),
                        selectedKey = filters.selectedComposerKey,
                        onSelectKey = callbacks.onSelectComposerKey,
                    )
                }
            }
        }
    }
}

@Composable
internal fun ComposerFilterStrip(
    facets: List<UiComposerFacet>,
    selectedKey: String?,
    onSelectKey: (String?) -> Unit,
    modifier: Modifier = Modifier,
) {
    val strings = LocalAppStrings.current
    Row(
        modifier = modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        FilterPillChip(
            label = strings.text("ui.home.allComposers"),
            count = null,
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
        verticalArrangement = Arrangement.spacedBy(7.dp),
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
                style = PianoFont.body(14.sp, FontWeight.Bold),
                color = theme.textPrimary,
                maxLines = 1,
            )
            if (favorites.isNotEmpty()) {
                CountChip(favorites.size.toString())
            }
            Spacer(modifier = Modifier.weight(1f))
            Text(
                text = viewAllDesc,
                style = PianoFont.body(11.5.sp, FontWeight.SemiBold),
                color = theme.goldBright,
                modifier = Modifier
                    .clip(CircleShape)
                    .clickable(onClick = onOpenAll)
                    .padding(horizontal = 8.dp, vertical = 4.dp)
                    .semantics { contentDescription = viewAllDesc }
                    .testTag("home.favoritesViewAll"),
            )
        }

        if (favorites.isEmpty()) {
            Text(
                text = strings.text("ui.home.favoritesEmpty"),
                style = PianoFont.body(12.sp),
                color = theme.textMuted,
                modifier = Modifier
                    .fillMaxWidth()
                    .glassCard(theme = theme, cornerRadius = 12.dp)
                    .padding(horizontal = 12.dp, vertical = 10.dp),
            )
        } else {
            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                items(items = favorites.take(12), key = { "fav_card_${it.id}" }) { entry ->
                    SongCard(
                        entry = entry,
                        coverHeight = 82.dp,
                        compact = true,
                        isLoading = loadingSongId == entry.id,
                        isActive = activeSongId == entry.id,
                        trackPrefix = "favoriteCarouselTrack",
                        onTap = { onSelectSong(entry) },
                        onToggleFavorite = { onToggleFavorite(entry.id) },
                        modifier = Modifier.width(214.dp),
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
private fun SmallDropdownTrigger(
    prefix: String,
    value: String,
    onClick: () -> Unit,
    testTag: String,
) {
    val theme = LocalPianoTheme.current
    Row(
        modifier = Modifier
            .height(30.dp)
            .glassCapsule(theme = theme)
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp)
            .testTag(testTag),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Text(
            text = "$prefix:",
            style = PianoFont.body(11.sp),
            color = theme.textMuted,
            maxLines = 1,
        )
        Text(
            text = value,
            style = PianoFont.body(11.5.sp, FontWeight.SemiBold),
            color = theme.textPrimary,
            maxLines = 1,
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
