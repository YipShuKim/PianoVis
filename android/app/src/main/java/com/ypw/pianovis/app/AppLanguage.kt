package com.ypw.pianovis.app

import android.content.Context
import androidx.compose.runtime.staticCompositionLocalOf
import java.io.IOException
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap

/**
 * Region-neutral BCP 47 language identifiers shared across Web, iOS, and Android.
 */
enum class AppLanguage(
    val code: String,
    val nativeName: String,
) {
    SIMPLIFIED_CHINESE("zh-Hans", "简体中文"),
    TRADITIONAL_CHINESE("zh-Hant", "繁體中文"),
    ENGLISH("en", "English"),
    JAPANESE("ja", "日本語"),
    KOREAN("ko", "한국어"),
    FRENCH("fr", "Français"),
    GERMAN("de", "Deutsch"),
    SPANISH("es", "Español");

    val isChinese: Boolean
        get() = this == SIMPLIFIED_CHINESE || this == TRADITIONAL_CHINESE

    val locale: Locale
        get() = Locale.forLanguageTag(code)

    val assetFileName: String
        get() = "$code.json"

    companion object {
        private val traditionalSubtags = setOf("hant", "tw", "hk", "mo")

        fun fromCode(code: String?): AppLanguage? {
            if (code.isNullOrBlank()) return null
            return entries.firstOrNull { it.code.equals(code, ignoreCase = true) }
        }

        fun normalize(raw: String?): AppLanguage? {
            if (raw.isNullOrBlank()) return null
            val subtags = raw.trim()
                .lowercase(Locale.ROOT)
                .replace('_', '-')
                .split('-')
                .filter { it.isNotEmpty() }
            val primary = subtags.firstOrNull() ?: return null
            if (primary == "zh") {
                val isTraditional = subtags.drop(1).any { it in traditionalSubtags }
                return if (isTraditional) TRADITIONAL_CHINESE else SIMPLIFIED_CHINESE
            }
            return entries.firstOrNull { it.code == primary }
        }

        fun detect(preferredTags: List<String> = listOf(Locale.getDefault().toLanguageTag())): AppLanguage {
            for (tag in preferredTags) {
                normalize(tag)?.let { return it }
            }
            return ENGLISH
        }
    }
}

/**
 * Lightweight offline string pack loader reading `assets/i18n/<lang>.json`.
 * Falls back cleanly to English and finally the raw lookup key when assets are absent.
 */
class AppStrings(
    val language: AppLanguage,
    private val primaryTable: Map<String, String>,
    private val fallbackTable: Map<String, String> = emptyMap(),
) {
    fun text(key: String, args: Map<String, String> = emptyMap()): String {
        val lookupKey = if (key == "ui.home.playCountBadge" && args["count"] == "1") {
            "$key.one"
        } else {
            key
        }
        val template = primaryTable[lookupKey]
            ?: fallbackTable[lookupKey]
            ?: primaryTable[key]
            ?: fallbackTable[key]
            ?: BuiltInFallback[lookupKey]
            ?: BuiltInFallback[key]
            ?: return lookupKey

        if (args.isEmpty()) return template
        var resolved = template
        for ((name, value) in args) {
            resolved = resolved.replace("{$name}", value)
        }
        return resolved
    }

    fun hasKey(key: String): Boolean =
        primaryTable.containsKey(key) || fallbackTable.containsKey(key)

    companion object {
        private val BuiltInFallback = mapOf(
            "app.name" to "PianoVis",
            "app.tagline" to "3D Piano Visualizer",
        )

        private val cache = ConcurrentHashMap<AppLanguage, Map<String, String>>()

        fun load(
            context: Context,
            language: AppLanguage,
            assetDirectory: String = "i18n",
        ): AppStrings {
            val primary = loadTable(context, language, assetDirectory)
            val fallback = if (language == AppLanguage.ENGLISH) {
                emptyMap()
            } else {
                loadTable(context, AppLanguage.ENGLISH, assetDirectory)
            }
            return AppStrings(language = language, primaryTable = primary, fallbackTable = fallback)
        }

        fun fromJson(
            language: AppLanguage,
            json: String,
            fallbackJson: String? = null,
        ): AppStrings {
            val primary = parseI18nJson(json)
            val fallback = if (fallbackJson != null) parseI18nJson(fallbackJson) else emptyMap()
            return AppStrings(language = language, primaryTable = primary, fallbackTable = fallback)
        }

        fun empty(language: AppLanguage = AppLanguage.detect()): AppStrings =
            AppStrings(language = language, primaryTable = emptyMap())

        fun clearCache() {
            cache.clear()
        }

        private fun loadTable(
            context: Context,
            language: AppLanguage,
            assetDirectory: String,
        ): Map<String, String> {
            cache[language]?.let { return it }
            val path = "$assetDirectory/${language.assetFileName}"
            val loaded = try {
                context.assets.open(path).bufferedReader(Charsets.UTF_8).use { reader ->
                    parseI18nJson(reader.readText())
                }
            } catch (_: IOException) {
                emptyMap()
            }
            if (loaded.isNotEmpty()) {
                cache[language] = loaded
            }
            return loaded
        }
    }
}

val LocalAppLanguage = staticCompositionLocalOf { AppLanguage.ENGLISH }
val LocalAppStrings = staticCompositionLocalOf { AppStrings.empty(AppLanguage.ENGLISH) }

/**
 * Pure-Kotlin JSON parser for flat or nested string-valued i18n packs.
 * Avoids Android `org.json` stubs so JVM unit tests run identically to device runtime.
 */
internal fun parseI18nJson(json: String): Map<String, String> {
    val parser = MinimalJsonObjectParser(json)
    return parser.parseRoot()
}

private class MinimalJsonObjectParser(private val input: String) {
    private var index = 0
    private val length = input.length

    fun parseRoot(): Map<String, String> {
        val result = LinkedHashMap<String, String>()
        skipWhitespace()
        if (index < length && input[index] == '\uFEFF') {
            index++
            skipWhitespace()
        }
        if (index >= length || input[index] != '{') return emptyMap()
        parseObject(prefix = "", out = result)
        return result
    }

    private fun parseObject(prefix: String, out: MutableMap<String, String>) {
        if (!consume('{')) return
        skipWhitespace()
        if (peek() == '}') {
            index++
            return
        }
        while (index < length) {
            skipWhitespace()
            if (peek() != '"') return
            val key = parseString()
            val fullKey = if (prefix.isEmpty()) key else "$prefix.$key"
            skipWhitespace()
            if (!consume(':')) return
            skipWhitespace()
            when (peek()) {
                '"' -> out[fullKey] = parseString()
                '{' -> parseObject(fullKey, out)
                else -> skipValue()
            }
            skipWhitespace()
            when (peek()) {
                ',' -> index++
                '}' -> {
                    index++
                    return
                }
                else -> return
            }
        }
    }

    private fun parseString(): String {
        if (!consume('"')) return ""
        val sb = StringBuilder()
        while (index < length) {
            val ch = input[index++]
            when (ch) {
                '"' -> return sb.toString()
                '\\' -> {
                    if (index >= length) return sb.toString()
                    when (val esc = input[index++]) {
                        '"' -> sb.append('"')
                        '\\' -> sb.append('\\')
                        '/' -> sb.append('/')
                        'b' -> sb.append('\b')
                        'f' -> sb.append('\u000C')
                        'n' -> sb.append('\n')
                        'r' -> sb.append('\r')
                        't' -> sb.append('\t')
                        'u' -> {
                            if (index + 4 <= length) {
                                val hex = input.substring(index, index + 4)
                                val code = hex.toIntOrNull(16)
                                if (code != null) {
                                    sb.append(code.toChar())
                                    index += 4
                                }
                            }
                        }
                        else -> sb.append(esc)
                    }
                }
                else -> sb.append(ch)
            }
        }
        return sb.toString()
    }

    private fun skipValue() {
        skipWhitespace()
        when (peek()) {
            '"' -> parseString()
            '{' -> skipBalanced('{', '}')
            '[' -> skipBalanced('[', ']')
            else -> {
                while (index < length) {
                    val c = input[index]
                    if (c == ',' || c == '}' || c == ']' || c.isWhitespace()) break
                    index++
                }
            }
        }
    }

    private fun skipBalanced(open: Char, close: Char) {
        if (!consume(open)) return
        var depth = 1
        while (index < length && depth > 0) {
            when (val ch = input[index++]) {
                '"' -> {
                    index--
                    parseString()
                }
                open -> depth++
                close -> depth--
            }
        }
    }

    private fun skipWhitespace() {
        while (index < length && input[index].isWhitespace()) {
            index++
        }
    }

    private fun consume(expected: Char): Boolean {
        if (index < length && input[index] == expected) {
            index++
            return true
        }
        return false
    }

    private fun peek(): Char? = if (index < length) input[index] else null
}
