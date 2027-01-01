package com.ypw.pianovis.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.calculateEndPadding
import androidx.compose.foundation.layout.calculateStartPadding
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.layout.tappableElement
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.waterfall
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.platform.LocalLayoutDirection
import com.ypw.pianovis.app.AdaptiveLayoutMetrics
import com.ypw.pianovis.app.FoldState
import com.ypw.pianovis.app.LayoutInsets
import com.ypw.pianovis.app.LocalPianoTheme

/**
 * Top-level standalone UI entry point for `com.ypw.pianovis.ui`.
 *
 * Accepts immutable [state], event [callbacks], and pluggable [stage3dSlot] / [sheetMusicSlot]
 * composables so the UI layer compiles cleanly in isolation and integrates with `data/`, `engine/`,
 * `audio/`, `stage3d/`, and `sheet/` without file conflicts.
 */
@Composable
fun PianoVisRoot(
    state: PianoVisUiState,
    callbacks: PianoVisUiCallbacks,
    foldState: FoldState = FoldState.Unknown,
    stage3dSlot: Stage3DSlot = {},
    sheetMusicSlot: SheetMusicSlot = {},
    modifier: Modifier = Modifier,
) {
    val layoutDirection = LocalLayoutDirection.current
    val contentInsets = pianoContentInsets()
    val contentPadding = contentInsets.asPaddingValues()
    val safePadding = WindowInsets.systemBars.union(WindowInsets.displayCutout)
        .union(WindowInsets.waterfall).union(WindowInsets.tappableElement).asPaddingValues()
    val theme = LocalPianoTheme.current

    // Apply and consume once, during layout, before any screen or native rendering surface.
    BoxWithConstraints(
        modifier = modifier.fillMaxSize()
            .background(theme.background)
            .windowInsetsPadding(contentInsets)
            .clipToBounds(),
    ) {
        val insets = LayoutInsets(
            top = safePadding.calculateTopPadding().value,
            bottom = safePadding.calculateBottomPadding().value,
            start = safePadding.calculateStartPadding(layoutDirection).value,
            end = safePadding.calculateEndPadding(layoutDirection).value,
        )
        // Keyboard animation resizes content, but must not change the device layout class.
        val keyboardHeight = (contentPadding.calculateBottomPadding() - safePadding.calculateBottomPadding()).value.coerceAtLeast(0f)
        val leftInset = safePadding.calculateLeftPadding(layoutDirection).value
        val metrics = remember(maxWidth, maxHeight, keyboardHeight, insets, foldState) {
            AdaptiveLayoutMetrics(
                widthDp = maxWidth.value,
                heightDp = maxHeight.value + keyboardHeight,
                safeAreaInsets = insets,
                foldState = foldState.copy(hingeBounds = foldState.hingeBounds?.let {
                    it.copy(
                        left = it.left - leftInset,
                        right = it.right - leftInset,
                        top = it.top - insets.top,
                        bottom = it.bottom - insets.top,
                    )
                }),
            )
        }

        AnimatedContent(
            targetState = state.screen,
            transitionSpec = {
                fadeIn(animationSpec = tween(220)) togetherWith fadeOut(animationSpec = tween(180))
            },
            label = "pianoVisScreen",
            modifier = Modifier.fillMaxSize(),
        ) { screen ->
            when (screen) {
                UiScreen.HOME -> HomeScreen(
                    state = state,
                    metrics = metrics,
                    callbacks = callbacks,
                )
                UiScreen.FAVORITES -> FavoritesScreen(
                    state = state,
                    metrics = metrics,
                    callbacks = callbacks,
                )
                UiScreen.COMPOSER_SONGS -> ComposerSongsScreen(
                    state = state,
                    metrics = metrics,
                    callbacks = callbacks,
                )
                UiScreen.VISUALIZER -> {
                    if (state.currentSong != null) {
                        VisualizerScreen(
                            state = state,
                            metrics = metrics,
                            callbacks = callbacks,
                            stage3dSlot = stage3dSlot,
                            sheetMusicSlot = sheetMusicSlot,
                        )
                    } else {
                        HomeScreen(
                            state = state,
                            metrics = metrics,
                            callbacks = callbacks,
                        )
                    }
                }
            }
        }

        // Modal Sheets
        if (state.modals.showSongInfo && state.currentSong != null) {
            val composerCount = remember(
                state.currentComposerSongCount,
                state.activeComposerEntries,
                state.catalogSections,
                state.favoriteEntries,
                state.importedEntries,
                state.currentSong.composerKey,
            ) {
                when {
                    state.currentComposerSongCount > 0 -> state.currentComposerSongCount
                    state.activeComposerEntries.isNotEmpty() &&
                        state.activeComposerEntries.first().composerKey == state.currentSong.composerKey ->
                        state.activeComposerEntries.size
                    else -> {
                        (state.catalogSections.asSequence().flatMap { it.entries.asSequence() } +
                            state.favoriteEntries.asSequence() +
                            state.importedEntries.asSequence())
                            .distinctBy { it.id }
                            .count { it.composerKey == state.currentSong.composerKey }
                    }
                }
            }
            SongInfoSheet(
                song = state.currentSong,
                language = state.language,
                composerSongCount = composerCount,
                onToggleFavorite = callbacks.onToggleFavorite,
                onOpenComposerSongs = callbacks.onOpenComposerSongs,
                onDismiss = { callbacks.onSetShowSongInfo(false) },
            )
        }

        if (state.modals.showPlaylist) {
            PlaylistSheet(
                playlist = state.playlist,
                onSetMode = callbacks.onSetPlayOrderMode,
                onReshuffle = callbacks.onReshufflePlaylist,
                onJumpToIndex = callbacks.onJumpToPlaylistIndex,
                onRemoveIndex = callbacks.onRemovePlaylistIndex,
                onMoveItem = callbacks.onMovePlaylistItem,
                onDismiss = { callbacks.onSetShowPlaylist(false) },
            )
        }

        if (state.modals.showSettings) {
            SettingsSheet(
                language = state.language,
                settings = state.settings,
                playback = state.playback,
                libraryInfo = state.libraryInfo,
                totalCatalogCount = state.totalCatalogCount,
                appVersionLabel = state.appVersionLabel,
                callbacks = callbacks,
                onDismiss = { callbacks.onSetShowSettings(false) },
            )
        }

        if (state.modals.showLibraryManager) {
            LibraryManagerSheet(
                libraryInfo = state.libraryInfo,
                totalCatalogCount = state.totalCatalogCount,
                categoryCounts = state.categoryCounts,
                importedEntries = state.importedEntries,
                bannerMessage = state.bannerMessage,
                errorMessage = state.errorMessage,
                isBusy = state.isBusy,
                showResetDialog = state.modals.showResetLibraryDialog,
                callbacks = callbacks,
                onDismiss = { callbacks.onSetShowLibraryManager(false) },
            )
        }
    }
}
