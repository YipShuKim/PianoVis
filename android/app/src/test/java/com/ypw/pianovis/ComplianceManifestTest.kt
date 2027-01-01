package com.ypw.pianovis

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.w3c.dom.Document
import org.w3c.dom.Element
import java.io.File
import javax.xml.parsers.DocumentBuilderFactory

class ComplianceManifestTest {

    private val androidNs = "http://schemas.android.com/apk/res/android"

    private fun resolveMainDir(): File {
        val candidates = listOf(
            File("src/main"),
            File("app/src/main"),
            File("android/app/src/main"),
        )
        return candidates.firstOrNull { File(it, "AndroidManifest.xml").isFile }
            ?: error("Unable to locate AndroidManifest.xml from cwd=${File(".").absolutePath}")
    }

    private fun parseManifest(): Document {
        val manifestFile = File(resolveMainDir(), "AndroidManifest.xml")
        val factory = DocumentBuilderFactory.newInstance().apply {
            isNamespaceAware = true
        }
        return factory.newDocumentBuilder().parse(manifestFile).apply {
            documentElement.normalize()
        }
    }

    private fun Element.androidAttr(name: String): String =
        getAttributeNS(androidNs, name).ifEmpty { getAttribute("android:$name") }

    private fun Document.elementsByTag(tag: String): List<Element> {
        val nodes = getElementsByTagName(tag)
        return (0 until nodes.length).map { nodes.item(it) as Element }
    }

    @Test
    fun manifestDeclaresZeroNetworkPermissionsAndRequiresMediaPlaybackService() {
        val doc = parseManifest()
        val permissions = doc.elementsByTag("uses-permission").map { it.androidAttr("name") }.toSet()

        val forbiddenPermissions = listOf(
            "android.permission.INTERNET",
            "android.permission.ACCESS_NETWORK_STATE",
            "android.permission.ACCESS_WIFI_STATE",
            "android.permission.CHANGE_NETWORK_STATE",
        )
        for (forbidden in forbiddenPermissions) {
            assertFalse("Forbidden network permission declared: $forbidden", forbidden in permissions)
        }

        assertTrue(
            "Missing android.permission.FOREGROUND_SERVICE",
            "android.permission.FOREGROUND_SERVICE" in permissions,
        )
        assertTrue(
            "Missing android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
            "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" in permissions,
        )
    }

    @Test
    fun manifestDisablesBackupAndRequiresOpenGlEs3() {
        val doc = parseManifest()
        val application = doc.elementsByTag("application").singleOrNull()
        assertNotNull("Missing <application> element", application)
        assertEquals("false", application!!.androidAttr("allowBackup"))
        assertEquals("true", application.androidAttr("resizeableActivity"))

        val glFeature = doc.elementsByTag("uses-feature")
            .firstOrNull { it.androidAttr("glEsVersion") == "0x00030000" }
        assertNotNull("Missing OpenGL ES 3.0 <uses-feature>", glFeature)
        assertEquals("true", glFeature!!.androidAttr("required"))
    }

    @Test
    fun manifestHasZeroCustomUrlSchemesAndCoversLibraryAndMidiDocuments() {
        val doc = parseManifest()
        val intentFilters = doc.elementsByTag("intent-filter")
        val allDataElements = doc.elementsByTag("data")

        val schemes = allDataElements
            .map { it.androidAttr("scheme") }
            .filter { it.isNotEmpty() }
            .toSet()

        assertFalse("Forbidden custom scheme pianovis:// present", schemes.any { it.equals("pianovis", ignoreCase = true) })
        val allowedSchemes = setOf("content", "file")
        val unexpectedSchemes = schemes - allowedSchemes
        assertTrue("Unexpected URL scheme(s) in manifest: $unexpectedSchemes", unexpectedSchemes.isEmpty())

        val rawManifest = File(resolveMainDir(), "AndroidManifest.xml").readText(Charsets.UTF_8)
        assertFalse("pianovis:// literal must not appear in AndroidManifest.xml", rawManifest.contains("pianovis://", ignoreCase = true))

        val pathPatterns = allDataElements
            .map { it.androidAttr("pathPattern") }
            .filter { it.isNotEmpty() }
        val mimeTypes = allDataElements
            .map { it.androidAttr("mimeType") }
            .filter { it.isNotEmpty() }
            .toSet()

        val requiredExtensions = listOf("pianodb", "sqlite", "db", "mid", "midi")
        for (ext in requiredExtensions) {
            assertTrue(
                "Missing pathPattern intent-filter for .$ext",
                pathPatterns.any { it.endsWith("\\.$ext") },
            )
        }

        val requiredMimeTypes = listOf(
            "application/vnd.sqlite3",
            "application/x-sqlite3",
            "audio/midi",
            "audio/x-midi",
        )
        for (mime in requiredMimeTypes) {
            assertTrue("Missing MIME type intent-filter for $mime", mime in mimeTypes)
        }

        assertTrue(
            "Expected at least one VIEW intent-filter for document import",
            intentFilters.any { filter ->
                val actions = filter.getElementsByTagName("action")
                (0 until actions.length).any {
                    (actions.item(it) as Element).androidAttr("name") == "android.intent.action.VIEW"
                }
            },
        )
    }

    @Test
    fun mainActivityHandlesConfigurationChangesAndKeyboardResize() {
        val doc = parseManifest()
        val mainActivity = doc.elementsByTag("activity")
            .firstOrNull { it.androidAttr("name") == ".MainActivity" }
        assertNotNull("Missing .MainActivity declaration", mainActivity)
        mainActivity!!

        assertEquals("true", mainActivity.androidAttr("exported"))
        assertEquals("true", mainActivity.androidAttr("resizeableActivity"))
        assertEquals("adjustResize", mainActivity.androidAttr("windowSoftInputMode"))

        val configChanges = mainActivity.androidAttr("configChanges").split('|').toSet()
        val requiredChanges = setOf(
            "orientation",
            "screenSize",
            "screenLayout",
            "smallestScreenSize",
            "uiMode",
            "density",
            "locale",
            "layoutDirection",
        )
        val missing = requiredChanges - configChanges
        assertTrue("Missing configChanges flags: $missing", missing.isEmpty())
    }

    @Test
    fun stringResourcesExcludeBannedMobileTerms() {
        val resDir = File(resolveMainDir(), "res")
        val bannedTerms = listOf("SCORE_SOURCES.md", "完整曲库", "完整曲庫", "公有领域", "公有領域")
        val stringFiles = resDir.walkTopDown()
            .filter { it.isFile && it.name == "strings.xml" }
            .toList()
        assertTrue("No strings.xml files found under ${resDir.path}", stringFiles.isNotEmpty())

        for (file in stringFiles) {
            val content = file.readText(Charsets.UTF_8)
            for (term in bannedTerms) {
                assertFalse("Banned term '$term' found in ${file.path}", content.contains(term))
            }
        }
    }
}
