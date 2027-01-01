package com.ypw.pianovis

import com.ypw.pianovis.app.AppLanguage
import com.ypw.pianovis.app.AppStrings
import com.ypw.pianovis.app.parseI18nJson
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class AppLanguageParityTest {

    private fun resolveI18nDir(): File {
        val candidates = listOf(
            File("src/main/assets/i18n"),
            File("app/src/main/assets/i18n"),
            File("android/app/src/main/assets/i18n"),
        )
        return candidates.firstOrNull { it.isDirectory }
            ?: error("Unable to locate android/app/src/main/assets/i18n from cwd=${File(".").absolutePath}")
    }

    private fun loadAllPacks(): Map<AppLanguage, Map<String, String>> {
        val dir = resolveI18nDir()
        val result = LinkedHashMap<AppLanguage, Map<String, String>>()
        for (lang in AppLanguage.entries) {
            val file = File(dir, lang.assetFileName)
            assertTrue("Missing i18n pack: ${file.path}", file.isFile)
            val table = parseI18nJson(file.readText(Charsets.UTF_8))
            assertTrue("Empty i18n pack: ${file.path}", table.isNotEmpty())
            result[lang] = table
        }
        return result
    }

    private fun extractPlaceholders(template: String): Set<String> =
        placeholderRegex.findAll(template).map { it.groupValues[1] }.toSet()

    @Test
    fun languageMetadataAndNormalizationMatchParitySpec() {
        assertEquals(
            listOf("zh-Hans", "zh-Hant", "en", "ja", "ko", "fr", "de", "es"),
            AppLanguage.entries.map { it.code },
        )
        assertEquals(
            listOf("简体中文", "繁體中文", "English", "日本語", "한국어", "Français", "Deutsch", "Español"),
            AppLanguage.entries.map { it.nativeName },
        )
        for (lang in AppLanguage.entries) {
            assertEquals(lang, AppLanguage.fromCode(lang.code))
            assertEquals(lang, AppLanguage.normalize(lang.code))
            assertEquals("${lang.code}.json", lang.assetFileName)
            assertEquals(lang.code, lang.locale.toLanguageTag())
        }

        val cases = listOf(
            "zh" to AppLanguage.SIMPLIFIED_CHINESE,
            "zh-Hans" to AppLanguage.SIMPLIFIED_CHINESE,
            "zh-CN" to AppLanguage.SIMPLIFIED_CHINESE,
            "zh-SG" to AppLanguage.SIMPLIFIED_CHINESE,
            "zh-Hant" to AppLanguage.TRADITIONAL_CHINESE,
            "zh-TW" to AppLanguage.TRADITIONAL_CHINESE,
            "zh-HK" to AppLanguage.TRADITIONAL_CHINESE,
            "zh-MO" to AppLanguage.TRADITIONAL_CHINESE,
            "zh-Hant-US" to AppLanguage.TRADITIONAL_CHINESE,
            " ZH_hant_HK " to AppLanguage.TRADITIONAL_CHINESE,
            "en-GB" to AppLanguage.ENGLISH,
            "JA_jp" to AppLanguage.JAPANESE,
            "ko-KR" to AppLanguage.KOREAN,
            "fr-CA" to AppLanguage.FRENCH,
            "de-AT" to AppLanguage.GERMAN,
            "es-MX" to AppLanguage.SPANISH,
        )
        for ((raw, expected) in cases) {
            assertEquals(raw, expected, AppLanguage.normalize(raw))
        }
        for (invalid in listOf(null, "", "   ", "ru", "pt-BR", "english", "zhong")) {
            assertNull("Expected null for '$invalid'", AppLanguage.normalize(invalid))
        }
        assertEquals(AppLanguage.JAPANESE, AppLanguage.detect(listOf("pt-BR", "ja-JP", "en-US")))
        assertEquals(AppLanguage.TRADITIONAL_CHINESE, AppLanguage.detect(listOf("zh-TW", "en")))
        assertEquals(AppLanguage.FRENCH, AppLanguage.detect(listOf("fr-CA", "de")))
        assertEquals(AppLanguage.ENGLISH, AppLanguage.detect(listOf("ru-RU")))
        assertEquals(AppLanguage.ENGLISH, AppLanguage.detect(emptyList()))
        assertTrue(AppLanguage.SIMPLIFIED_CHINESE.isChinese)
        assertTrue(AppLanguage.TRADITIONAL_CHINESE.isChinese)
        assertFalse(AppLanguage.JAPANESE.isChinese)
    }

    @Test
    fun allEightPacksHave100PercentKeyParityAndCleanContent() {
        val packs = loadAllPacks()
        assertEquals(8, packs.size)

        val dir = resolveI18nDir()
        val jsonFiles = dir.listFiles { f -> f.isFile && f.extension == "json" }.orEmpty()
        assertEquals(
            "Unexpected extra/missing json packs in ${dir.path}",
            AppLanguage.entries.map { it.assetFileName }.toSet(),
            jsonFiles.map { it.name }.toSet(),
        )

        val englishKeys = packs.getValue(AppLanguage.ENGLISH).keys
        assertTrue("Expected > 200 i18n keys, got ${englishKeys.size}", englishKeys.size > 200)

        for (lang in AppLanguage.entries) {
            val table = packs.getValue(lang)
            val missing = englishKeys - table.keys
            val extra = table.keys - englishKeys
            assertTrue("${lang.code} missing keys: $missing", missing.isEmpty())
            assertTrue("${lang.code} extra keys: $extra", extra.isEmpty())

            for ((key, value) in table) {
                val context = "${lang.code}: $key = $value"
                assertFalse("Blank value: $context", value.isBlank())
                assertFalse("Flag emoji found: $context", flagEmojiRegex.containsMatchIn(value))

                for (label in forbiddenRegionLabels) {
                    assertFalse("Forbidden region label '$label' in $context", value.contains(label))
                }
                for (term in bannedMobileTerms) {
                    assertFalse("Banned mobile term '$term' in $context", value.contains(term))
                }

                when (lang) {
                    AppLanguage.TRADITIONAL_CHINESE -> {
                        val leaked = value.filter { it in traditionalForbidden }
                        assertTrue("Simplified-only char(s) '$leaked' in $context", leaked.isEmpty())
                    }
                    AppLanguage.JAPANESE -> {
                        val leaked = value.filter { it in japaneseForbidden }
                        assertTrue("Simplified-only char(s) '$leaked' in $context", leaked.isEmpty())
                    }
                    AppLanguage.ENGLISH,
                    AppLanguage.KOREAN,
                    AppLanguage.FRENCH,
                    AppLanguage.GERMAN,
                    AppLanguage.SPANISH -> {
                        assertFalse("Unexpected Han character in $context", hanRegex.containsMatchIn(value))
                    }
                    AppLanguage.SIMPLIFIED_CHINESE -> Unit
                }
            }
        }
    }

    @Test
    fun placeholderParityAndSubstitutionHoldAcrossAllEightLanguages() {
        val packs = loadAllPacks()
        val englishTable = packs.getValue(AppLanguage.ENGLISH)

        for (key in englishTable.keys.sorted()) {
            val expectedPlaceholders = extractPlaceholders(englishTable.getValue(key))
            val args = expectedPlaceholders.associateWith { "2" }

            for (lang in AppLanguage.entries) {
                val table = packs.getValue(lang)
                val value = table.getValue(key)
                val actualPlaceholders = extractPlaceholders(value)
                assertEquals(
                    "${lang.code}: $key placeholder mismatch",
                    expectedPlaceholders,
                    actualPlaceholders,
                )

                if (expectedPlaceholders.isNotEmpty()) {
                    val strings = AppStrings(lang, table, englishTable)
                    val resolved = strings.text(key, args)
                    assertTrue(
                        "${lang.code}: $key left unsubstituted placeholder in '$resolved'",
                        extractPlaceholders(resolved).isEmpty(),
                    )
                }
            }
        }
    }

    @Test
    fun playCountBadgeOneInterpolationAndSharedTerminologyWorkAcrossAllLanguages() {
        val packs = loadAllPacks()
        val englishTable = packs.getValue(AppLanguage.ENGLISH)

        for (lang in AppLanguage.entries) {
            val table = packs.getValue(lang)
            val strings = AppStrings(lang, table, englishTable)

            assertTrue("${lang.code} missing ui.home.playCountBadge", strings.hasKey("ui.home.playCountBadge"))
            assertTrue("${lang.code} missing ui.home.playCountBadge.one", strings.hasKey("ui.home.playCountBadge.one"))

            val singular = strings.text("ui.home.playCountBadge", mapOf("count" to "1"))
            val plural = strings.text("ui.home.playCountBadge", mapOf("count" to "5"))
            assertEquals(table.getValue("ui.home.playCountBadge.one").replace("{count}", "1"), singular)
            assertEquals(table.getValue("ui.home.playCountBadge").replace("{count}", "5"), plural)
            assertTrue("${lang.code} singular missing '1': $singular", singular.contains("1"))
            assertTrue("${lang.code} plural missing '5': $plural", plural.contains("5"))
            assertFalse("${lang.code} singular has leftover '{': $singular", singular.contains('{'))
            assertFalse("${lang.code} plural has leftover '{': $plural", plural.contains('{'))

            val measureBeat = strings.text("ui.visualizer.measureBeat", mapOf("measure" to "4", "beat" to "2"))
            assertTrue("${lang.code} measureBeat missing '4': $measureBeat", measureBeat.contains("4"))
            assertTrue("${lang.code} measureBeat missing '2': $measureBeat", measureBeat.contains("2"))
            assertFalse("${lang.code} measureBeat has leftover '{': $measureBeat", measureBeat.contains('{'))
        }

        // Exact cross-platform terminology checks aligned with iOS AppLanguageTests.
        fun text(lang: AppLanguage, key: String, args: Map<String, String> = emptyMap()) =
            AppStrings(lang, packs.getValue(lang), englishTable).text(key, args)

        assertEquals("ノーツ落下", text(AppLanguage.JAPANESE, "ui.visualizer.modeWaterfall"))
        assertEquals("ダンパーペダル", text(AppLanguage.JAPANESE, "ui.common.sustainPedal"))
        assertEquals("타건 세기", text(AppLanguage.KOREAN, "ui.visualizer.velocityLabel"))
        assertEquals("Pédale forte", text(AppLanguage.FRENCH, "ui.common.sustainPedal"))
        assertEquals("Notenfall", text(AppLanguage.GERMAN, "ui.visualizer.modeWaterfall"))
        assertEquals("Pedal de resonancia", text(AppLanguage.SPANISH, "ui.common.sustainPedal"))
        assertEquals("譜號", text(AppLanguage.TRADITIONAL_CHINESE, "ui.visualizer.clefShort"))
        assertEquals("Grade 5", text(AppLanguage.ENGLISH, "ui.home.gradeLabel", mapOf("grade" to "5")))
        assertEquals("5 级", text(AppLanguage.SIMPLIFIED_CHINESE, "ui.home.gradeLabel", mapOf("grade" to "5")))
        assertEquals("Played 1 time locally", text(AppLanguage.ENGLISH, "ui.home.playCountBadge", mapOf("count" to "1")))
        assertEquals("Played 5 times locally", text(AppLanguage.ENGLISH, "ui.home.playCountBadge", mapOf("count" to "5")))
        assertEquals("Reproducido 1 vez en local", text(AppLanguage.SPANISH, "ui.home.playCountBadge", mapOf("count" to "1")))
    }

    companion object {
        private val placeholderRegex = Regex("\\{([A-Za-z][A-Za-z0-9_]*)\\}")
        private val hanRegex = Regex("[\\u4E00-\\u9FFF]")
        private val flagEmojiRegex = Regex("[\\uD83C][\\uDDE6-\\uDDFF][\\uD83C][\\uDDE6-\\uDDFF]")

        private val traditionalForbidden = "钢谱练节选设隐简键响声击扫转换关乐启复随单库".toSet()
        private val japaneseForbidden = "钢谱练节选设隐简键响击扫转换关乐启复单库".toSet()

        private val forbiddenRegionLabels = listOf(
            "中国台湾", "中國台灣", "台灣地區",
            "中国香港", "中國香港",
            "中国澳门", "中國澳門",
            "zh-CN", "zh-TW", "zh-HK", "zh-MO",
        )

        private val bannedMobileTerms = listOf(
            "SCORE_SOURCES.md",
            "完整曲库",
            "完整曲庫",
            "公有领域",
            "公有領域",
        )
    }
}
