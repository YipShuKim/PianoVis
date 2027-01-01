package com.ypw.pianovis

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class StressLifecycleTest {

    @get:Rule
    val composeRule = createEmptyComposeRule()

    @Test
    fun rapidEnterExitVisualizerTenTimesAndSwitchSongs() {
        ActivityScenario.launch<MainActivity>(TestSupport.mutedMainActivityIntent()).use {
            TestSupport.waitForCatalogLoaded(composeRule)

            val visibleTags = composeRule
                .onAllNodes(TestSupport.hasTestTagPrefix("libraryTrack."))
                .fetchSemanticsNodes()
                .mapNotNull { TestSupport.testTagOf(it) }
                .distinct()
            assertTrue("Expected at least 1 song card on Home", visibleTags.isNotEmpty())

            repeat(10) { iteration ->
                val targetTag = visibleTags[iteration % visibleTags.size]
                TestSupport.waitForTag(composeRule, targetTag, timeoutMs = 10_000L)
                composeRule.onNodeWithTag(targetTag).performClick()
                composeRule.waitForIdle()

                TestSupport.waitForTag(composeRule, "visualizer.stage3dPane", timeoutMs = 15_000L)
                if (iteration % 2 == 0) {
                    composeRule.onNodeWithTag("visualizer.mode.sheet").performClick()
                    composeRule.waitForIdle()
                    TestSupport.waitForTag(composeRule, "visualizer.sheetPane", timeoutMs = 10_000L)
                }

                composeRule.onNodeWithTag("visualizer.back").performClick()
                composeRule.waitForIdle()
                TestSupport.waitForTag(composeRule, "home.grid", timeoutMs = 10_000L)
            }
        }
    }

    @Test
    fun switchThemesAndActivityRecreateWithoutCrash() {
        ActivityScenario.launch<MainActivity>(TestSupport.mutedMainActivityIntent()).use { scenario ->
            val cardTag = TestSupport.waitForCatalogLoaded(composeRule)

            // Toggle theme on Home.
            composeRule.onNodeWithTag("home.themeButton").performClick()
            composeRule.waitForIdle()

            // Enter Visualizer, switch Sheet mode and theme.
            composeRule.onNodeWithTag(cardTag).performClick()
            composeRule.waitForIdle()
            TestSupport.waitForTag(composeRule, "visualizer.stage3dPane", timeoutMs = 15_000L)

            composeRule.onNodeWithTag("visualizer.mode.sheet").performClick()
            composeRule.waitForIdle()
            TestSupport.waitForTag(composeRule, "visualizer.sheetPane", timeoutMs = 10_000L)

            composeRule.onNodeWithTag("visualizer.themeButton").performClick()
            composeRule.waitForIdle()

            // Force Activity recreation (configuration change lifecycle).
            scenario.recreate()
            composeRule.waitForIdle()

            // Re-verify Home loads cleanly and Visualizer opens without crash after recreate.
            val recoveredCard = TestSupport.waitForCatalogLoaded(composeRule, timeoutMs = 30_000L)
            composeRule.onNodeWithTag(recoveredCard).performClick()
            composeRule.waitForIdle()
            TestSupport.waitForTag(composeRule, "visualizer.stage3dPane", timeoutMs = 15_000L)
            composeRule.onNodeWithTag("visualizer.stage3dPane").assertIsDisplayed()
        }
    }
}
