package com.ypw.pianovis

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotFocused
import androidx.compose.ui.test.assertTextContains
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeUp
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class HomeNavigationAndSearchTest {

    @get:Rule
    val composeRule = createEmptyComposeRule()

    @Test
    fun catalogLoadsWithoutPrematureEmptyStateFlash() {
        ActivityScenario.launch<MainActivity>(TestSupport.mutedMainActivityIntent()).use {
            var sawNoMatchesBeforeCatalog = false
            val deadline = System.currentTimeMillis() + 35_000L
            var catalogReady = false

            while (System.currentTimeMillis() < deadline && !catalogReady) {
                composeRule.waitForIdle()
                val cards = composeRule
                    .onAllNodes(TestSupport.hasTestTagPrefix("libraryTrack."))
                    .fetchSemanticsNodes()
                if (cards.isNotEmpty()) {
                    catalogReady = true
                    break
                }
                val emptyTextEn = composeRule
                    .onAllNodesWithText("No songs match", substring = true, ignoreCase = true)
                    .fetchSemanticsNodes()
                val emptyTextZh = composeRule
                    .onAllNodesWithText("没有找到符合", substring = true)
                    .fetchSemanticsNodes()
                if (emptyTextEn.isNotEmpty() || emptyTextZh.isNotEmpty()) {
                    sawNoMatchesBeforeCatalog = true
                }
                Thread.sleep(100L)
            }

            assertTrue("Catalog should load within 35s", catalogReady)
            assertFalse("Empty-state message must never flash before catalog finishes loading", sawNoMatchesBeforeCatalog)

            val leaks = TestSupport.findRawKeyLeaks(composeRule)
            assertTrue("Unexpected raw i18n keys on Home: $leaks", leaks.isEmpty())
        }
    }

    @Test
    fun searchFiltersAndScrollDismissesKeyboardKeepingText() {
        ActivityScenario.launch<MainActivity>(TestSupport.mutedMainActivityIntent()).use {
            TestSupport.waitForCatalogLoaded(composeRule)

            val searchNode = composeRule.onNodeWithTag("home.searchField", useUnmergedTree = true)
            searchNode.performClick()
            searchNode.performTextInput("chopin")

            // Allow 150ms debounce + filtering recomposition.
            Thread.sleep(450L)
            composeRule.waitForIdle()

            TestSupport.waitForTagPrefix(composeRule, "libraryTrack.", timeoutMs = 10_000L)
            searchNode.assertTextContains("chopin", substring = true, ignoreCase = true)

            // Scrolling results must dismiss focus/keyboard while keeping confirmed query text.
            composeRule.onNodeWithTag("home.grid").performTouchInput { swipeUp() }
            composeRule.waitForIdle()

            searchNode.assertIsNotFocused()
            searchNode.assertTextContains("chopin", substring = true, ignoreCase = true)

            // Clearing search restores catalog cleanly.
            composeRule.onNodeWithTag("home.searchField.clear", useUnmergedTree = true).performClick()
            Thread.sleep(300L)
            composeRule.waitForIdle()
            TestSupport.waitForTagPrefix(composeRule, "libraryTrack.", timeoutMs = 10_000L)
        }
    }

    @Test
    fun favoriteToggleUpdatesFavoritesScreen() {
        ActivityScenario.launch<MainActivity>(TestSupport.mutedMainActivityIntent()).use {
            TestSupport.waitForCatalogLoaded(composeRule)

            val carouselFavIds = composeRule
                .onAllNodes(TestSupport.hasTestTagPrefix("favoriteCarouselTrack."))
                .fetchSemanticsNodes()
                .mapNotNull { TestSupport.testTagOf(it)?.removePrefix("favoriteCarouselTrack.") }
                .toSet()

            val libraryTags = composeRule
                .onAllNodes(TestSupport.hasTestTagPrefix("libraryTrack."))
                .fetchSemanticsNodes()
                .mapNotNull { TestSupport.testTagOf(it) }
            val targetCardTag = libraryTags.firstOrNull {
                it.removePrefix("libraryTrack.") !in carouselFavIds
            } ?: libraryTags.first()
            val songId = targetCardTag.removePrefix("libraryTrack.")
            val wasAlreadyFavorited = songId in carouselFavIds

            // Scope the heart click strictly to the library grid card (same song can appear in carousel).
            val homeFavMatcher = hasTestTag("favorite.$songId") and hasAnyAncestor(hasTestTag(targetCardTag))
            if (wasAlreadyFavorited) {
                // Ensure we start from unfavorited state so we test adding to Favorites cleanly.
                composeRule.onNode(homeFavMatcher, useUnmergedTree = true).performClick()
                composeRule.waitForIdle()
            }
            composeRule.onNode(homeFavMatcher, useUnmergedTree = true).performClick()
            composeRule.waitForIdle()

            // Navigate to Favorites screen via View All.
            composeRule.onNodeWithTag("home.favoritesViewAll").performClick()
            composeRule.waitForIdle()

            TestSupport.waitForTag(composeRule, "favorites.grid", timeoutMs = 10_000L)
            val expectedFavCard = "favoriteTrack.$songId"
            val favCardPresent = runCatching {
                TestSupport.waitForTag(composeRule, expectedFavCard, timeoutMs = 10_000L)
                true
            }.getOrDefault(false)
            assertTrue("Expected favorited song '$songId' to appear in FavoritesScreen", favCardPresent)

            // Clean up favorite state unless it was originally favorited.
            if (!wasAlreadyFavorited) {
                composeRule.onNode(
                    hasTestTag("favorite.$songId") and hasAnyAncestor(hasTestTag(expectedFavCard)),
                    useUnmergedTree = true,
                ).performClick()
                composeRule.waitForIdle()
            }

            composeRule.onNodeWithTag("favorites.back").performClick()
            composeRule.waitForIdle()
            TestSupport.waitForTag(composeRule, "home.grid", timeoutMs = 10_000L)
        }
    }

    @Test
    fun openSongSongInfoComposerNavigationAndMiniPlayer() {
        ActivityScenario.launch<MainActivity>(TestSupport.mutedMainActivityIntent()).use {
            val firstCardTag = TestSupport.waitForCatalogLoaded(composeRule)
            val songId = firstCardTag.removePrefix("libraryTrack.")

            composeRule.onNodeWithTag(firstCardTag).performClick()
            composeRule.waitForIdle()

            TestSupport.waitForTag(composeRule, "visualizer.stage3dPane", timeoutMs = 20_000L)
            TestSupport.waitForTag(composeRule, "playingTrack.$songId", timeoutMs = 15_000L)

            // Open Song Info sheet and tap composer pill -> ComposerSongsScreen.
            composeRule.onNodeWithTag("visualizer.infoButton").performClick()
            composeRule.waitForIdle()

            TestSupport.waitForTag(composeRule, "openComposerSongs", timeoutMs = 10_000L)
            composeRule.onNodeWithTag("openComposerSongs").performScrollTo().performClick()
            composeRule.waitForIdle()

            TestSupport.waitForTag(composeRule, "composer.grid", timeoutMs = 10_000L)
            TestSupport.waitForTagPrefix(composeRule, "composerTrack.", timeoutMs = 10_000L)
            composeRule.onNodeWithTag("composer.miniPlayer").assertIsDisplayed()

            // Return to Visualizer without crashing.
            composeRule.onNodeWithTag("composer.back").performClick()
            composeRule.waitForIdle()
            TestSupport.waitForTag(composeRule, "visualizer.stage3dPane", timeoutMs = 10_000L)
            composeRule.onNodeWithTag("playingTrack.$songId").assertExists()

            // Also verify back-to-Home works cleanly.
            composeRule.onNodeWithTag("visualizer.back").performClick()
            composeRule.waitForIdle()
            TestSupport.waitForTag(composeRule, "home.grid", timeoutMs = 10_000L)
        }
    }
}
