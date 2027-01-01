package com.ypw.pianovis

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.ypw.pianovis.app.AppLanguage
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class VisualizerAndControlsTest {

    @get:Rule
    val composeRule = createEmptyComposeRule()

    private fun enterFirstSong() {
        val cardTag = TestSupport.waitForCatalogLoaded(composeRule)
        composeRule.onNodeWithTag(cardTag).performClick()
        composeRule.waitForIdle()
        TestSupport.waitForTag(composeRule, "visualizer.stage3dPane", timeoutMs = 20_000L)
    }

    @Test
    fun switchWaterfallAndSheetInDarkAndLightThemes() {
        ActivityScenario.launch<MainActivity>(TestSupport.mutedMainActivityIntent()).use {
            enterFirstSong()

            // Ensure clean starting mode (SharedPreferences may persist Sheet across earlier tests).
            composeRule.onNodeWithTag("visualizer.mode.waterfall").performClick()
            composeRule.waitForIdle()
            composeRule.onNodeWithTag("visualizer.stage3dPane").assertIsDisplayed()
            assertTrue(
                "Sheet pane should not be shown in Waterfall mode",
                composeRule.onAllNodesWithTag("visualizer.sheetPane").fetchSemanticsNodes().isEmpty(),
            )

            // Switch to Sheet mode (dark theme).
            composeRule.onNodeWithTag("visualizer.mode.sheet").performClick()
            composeRule.waitForIdle()
            TestSupport.waitForTag(composeRule, "visualizer.sheetPane", timeoutMs = 10_000L)
            composeRule.onNodeWithTag("visualizer.sheetPane").assertIsDisplayed()
            composeRule.onNodeWithTag("visualizer.stage3dPane").assertIsDisplayed()

            // Toggle to Light theme while in Sheet mode.
            composeRule.onNodeWithTag("visualizer.themeButton").performClick()
            composeRule.waitForIdle()
            composeRule.onNodeWithTag("visualizer.sheetPane").assertIsDisplayed()
            composeRule.onNodeWithTag("visualizer.stage3dPane").assertIsDisplayed()

            // Switch back to Waterfall in Light theme, then restore Dark theme.
            composeRule.onNodeWithTag("visualizer.mode.waterfall").performClick()
            composeRule.waitForIdle()
            assertTrue(
                "Sheet pane should hide after switching back to Waterfall mode",
                composeRule.onAllNodesWithTag("visualizer.sheetPane").fetchSemanticsNodes().isEmpty(),
            )
            composeRule.onNodeWithTag("visualizer.themeButton").performClick()
            composeRule.waitForIdle()
            composeRule.onNodeWithTag("visualizer.stage3dPane").assertIsDisplayed()
        }
    }

    @Test
    fun toggleHandModeBadgesLoopMetronomeVocalAndCameraPresets() {
        ActivityScenario.launch<MainActivity>(TestSupport.mutedMainActivityIntent()).use {
            enterFirstSong()

            // Hand mode exact order: LEFT / BOTH / RIGHT.
            listOf("left", "both", "right", "both").forEach { hand ->
                composeRule.onNodeWithTag("controlBar.hand.$hand").performScrollTo().performClick()
                composeRule.waitForIdle()
            }

            // Cycle all 5 note badge modes.
            listOf("solfege", "note", "jianpu", "none", "finger").forEach { badge ->
                composeRule.onNodeWithTag("controlBar.badge.$badge").performScrollTo().performClick()
                composeRule.waitForIdle()
            }

            // Toggle A-B loop through OFF -> START -> ACTIVE -> OFF (now pinned on Waveform row).
            repeat(3) {
                composeRule.onNodeWithTag("controlBar.practiceLoop").assertIsDisplayed().performClick()
                composeRule.waitForIdle()
            }

            // Toggle metronome on and off.
            repeat(2) {
                composeRule.onNodeWithTag("controlBar.metronome").performScrollTo().performClick()
                composeRule.waitForIdle()
            }

            // Toggle vocal solfège on and off.
            repeat(2) {
                composeRule.onNodeWithTag("controlBar.vocal").performScrollTo().performClick()
                composeRule.waitForIdle()
            }

            // Cycle all 3 camera presets.
            listOf("performer", "cinematic", "classic").forEach { preset ->
                composeRule.onNodeWithTag("controlBar.camera.$preset").performScrollTo().performClick()
                composeRule.waitForIdle()
            }

            composeRule.onNodeWithTag("visualizer.stage3dPane").assertIsDisplayed()
        }
    }

    @Test
    fun switchAllEightLanguagesZeroCrashAndZeroRawKeyLeaks() {
        ActivityScenario.launch<MainActivity>(TestSupport.mutedMainActivityIntent()).use {
            enterFirstSong()

            for (lang in AppLanguage.entries) {
                composeRule.onNodeWithTag("languageMenu").performClick()
                composeRule.waitForIdle()

                composeRule.onNodeWithTag("languageOption.${lang.code}").performClick()
                composeRule.waitForIdle()

                composeRule.onNodeWithTag("visualizer.stage3dPane").assertIsDisplayed()
                val leaks = TestSupport.findRawKeyLeaks(composeRule)
                assertTrue("Raw i18n key leak on Visualizer for locale '${lang.code}': $leaks", leaks.isEmpty())
            }

            // Return to Home and verify English has no leaks either.
            composeRule.onNodeWithTag("languageMenu").performClick()
            composeRule.waitForIdle()
            composeRule.onNodeWithTag("languageOption.${AppLanguage.ENGLISH.code}").performClick()
            composeRule.waitForIdle()

            composeRule.onNodeWithTag("visualizer.back").performClick()
            composeRule.waitForIdle()
            TestSupport.waitForTag(composeRule, "home.grid", timeoutMs = 10_000L)
            val homeLeaks = TestSupport.findRawKeyLeaks(composeRule)
            assertTrue("Raw i18n key leak on Home: $homeLeaks", homeLeaks.isEmpty())
        }
    }
}
