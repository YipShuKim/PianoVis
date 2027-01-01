package com.ypw.pianovis

import android.content.Intent
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.junit4.ComposeTestRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.test.core.app.ApplicationProvider
import com.ypw.pianovis.app.PianoVisIntentExtras

internal object TestSupport {
    private val RAW_KEY_PATTERN = Regex(
        """\b(?:ui\.(?:home|visualizer|controlBar|settingsDrawer|songInfoDrawer|playlist|library|common|lyricsBar|pedalWidget|violin)\.[a-zA-Z0-9_.]+|native\.[a-zA-Z0-9_.]+|categories\.piano\.[a-zA-Z0-9_.]+|music\.(?:dynamic|imported)\.[a-zA-Z0-9_.]+|app\.(?:name|tagline))"""
    )

    fun mutedMainActivityIntent(): Intent {
        return Intent(ApplicationProvider.getApplicationContext(), MainActivity::class.java).apply {
            putExtra(PianoVisIntentExtras.TEST_MUTED, true)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
        }
    }

    fun waitForTagPrefix(
        rule: ComposeTestRule,
        prefix: String,
        timeoutMs: Long = 30_000L,
    ): SemanticsNode {
        val matcher = hasTestTagPrefix(prefix)
        rule.waitUntil(timeoutMs) {
            rule.onAllNodes(matcher, useUnmergedTree = false).fetchSemanticsNodes().isNotEmpty()
        }
        return rule.onAllNodes(matcher, useUnmergedTree = false).fetchSemanticsNodes().first()
    }

    fun waitForTag(
        rule: ComposeTestRule,
        tag: String,
        timeoutMs: Long = 30_000L,
    ) {
        rule.waitUntil(timeoutMs) {
            rule.onAllNodesWithTag(tag, useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()
        }
    }

    fun hasTestTagPrefix(prefix: String): SemanticsMatcher =
        SemanticsMatcher("testTag starts with '$prefix'") { node ->
            val tag = node.config.getOrNull(SemanticsProperties.TestTag)
            tag != null && tag.startsWith(prefix)
        }

    fun testTagOf(node: SemanticsNode): String? =
        node.config.getOrNull(SemanticsProperties.TestTag)

    fun findRawKeyLeaks(rule: ComposeTestRule): List<String> {
        val leaks = mutableListOf<String>()
        val roots = rule.onAllNodes(SemanticsMatcher("all nodes") { true }, useUnmergedTree = true)
            .fetchSemanticsNodes(atLeastOneRootRequired = false)
        for (node in roots) {
            node.config.getOrNull(SemanticsProperties.Text)?.forEach { annotated ->
                val text = annotated.text
                val match = RAW_KEY_PATTERN.find(text)
                if (match != null) {
                    leaks.add("text='${text}' (matched '${match.value}')")
                }
            }
            node.config.getOrNull(SemanticsProperties.ContentDescription)?.forEach { desc ->
                val match = RAW_KEY_PATTERN.find(desc)
                if (match != null) {
                    leaks.add("contentDescription='${desc}' (matched '${match.value}')")
                }
            }
        }
        return leaks.distinct()
    }

    fun findFirstSongTag(rule: ComposeTestRule, prefix: String = "libraryTrack."): String {
        val node = waitForTagPrefix(rule, prefix)
        return checkNotNull(testTagOf(node)) { "Expected testTag on matched node with prefix $prefix" }
    }

    fun waitForCatalogLoaded(rule: ComposeTestRule, timeoutMs: Long = 35_000L): String {
        return findFirstSongTag(rule, "libraryTrack.")
    }

    fun openFirstSongIntoVisualizer(rule: ComposeTestRule, timeoutMs: Long = 35_000L): String {
        val cardTag = waitForCatalogLoaded(rule, timeoutMs)
        val songId = cardTag.removePrefix("libraryTrack.")
        rule.onNodeWithTag(cardTag).assertExists()
        return songId
    }
}

private fun <T> androidx.compose.ui.semantics.SemanticsConfiguration.getOrNull(
    key: androidx.compose.ui.semantics.SemanticsPropertyKey<T>,
): T? = if (contains(key)) get(key) else null

internal fun SemanticsNodeInteraction.isPresent(): Boolean =
    runCatching { fetchSemanticsNode() }.isSuccess
