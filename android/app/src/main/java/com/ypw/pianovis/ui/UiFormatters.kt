package com.ypw.pianovis.ui

import androidx.compose.ui.graphics.Color
import com.ypw.pianovis.app.AppStrings
import java.util.Locale
import kotlin.math.max
import kotlin.math.roundToInt

internal object UiFormatters {
    fun formatDuration(sec: Double): String {
        val clamped = max(0, sec.roundToInt())
        val minutes = clamped / 60
        val seconds = clamped % 60
        return String.format(Locale.US, "%d:%02d", minutes, seconds)
    }

    fun formatCompactTime(sec: Float): String = formatDuration(sec.toDouble())

    fun formatFileSize(bytes: Long): String {
        if (bytes <= 0L) return "—"
        val kb = bytes / 1024.0
        if (kb < 1024.0) return String.format(Locale.US, "%.0f KB", kb)
        val mb = kb / 1024.0
        if (mb < 1024.0) return String.format(Locale.US, "%.1f MB", mb)
        return String.format(Locale.US, "%.2f GB", mb / 1024.0)
    }

    fun formatTempoScale(scale: Float): String =
        String.format(Locale.US, "%.2fx", scale)

    fun formatShortSpeed(scale: Float): String =
        String.format(Locale.US, "%.1fx", scale)

    fun formatDisplayVersion(raw: String): String {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return "—"
        return when {
            trimmed.startsWith("v", ignoreCase = true) -> "v${trimmed.substring(1)}"
            trimmed.first().isDigit() -> "v$trimmed"
            else -> trimmed
        }
    }

    fun formatLibraryDate(raw: String): String {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return ""
        return try {
            val instant = java.time.Instant.parse(trimmed)
            java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd", Locale.US)
                .withZone(java.time.ZoneId.systemDefault())
                .format(instant)
        } catch (_: Exception) {
            if (trimmed.length >= 10 && trimmed[4] == '-' && trimmed[7] == '-') {
                trimmed.substring(0, 10)
            } else {
                trimmed
            }
        }
    }

    fun gradeColor(grade: Int): Color = when (grade) {
        in 1..2 -> Color(0xFF34D399)
        in 3..5 -> Color(0xFF38BDF8)
        in 6..8 -> Color(0xFFFBBF24)
        else -> Color(0xFFFB7185)
    }

    fun parseHexColor(hex: String?, fallback: Color = Color(0xFFD4AF5A)): Color {
        if (hex.isNullOrBlank()) return fallback
        val cleaned = hex.trim().removePrefix("#")
        return try {
            when (cleaned.length) {
                6 -> Color((0xFF000000L or cleaned.toLong(16)).toInt())
                8 -> Color(cleaned.toLong(16).toInt())
                else -> fallback
            }
        } catch (_: NumberFormatException) {
            fallback
        }
    }

    fun categoryLabel(category: UiSongCategory, strings: AppStrings): String =
        strings.text("categories.piano.labels.${category.key}")

    fun categoryBadge(category: UiSongCategory, strings: AppStrings): String =
        strings.text("categories.piano.badges.${category.key}")

    fun sortModeLabel(mode: UiCatalogSortMode, strings: AppStrings): String =
        strings.text("ui.home.sortModes.${mode.key}")

    fun groupModeLabel(mode: UiCatalogGroupMode, strings: AppStrings): String =
        strings.text("ui.home.groupModes.${mode.key}")

    fun keyFilterLabel(filter: UiKeySignatureFilter, strings: AppStrings): String =
        strings.text("ui.home.keyFilters.${filter.key}")

    fun handModeLabel(mode: UiHandPracticeMode, strings: AppStrings): String = when (mode) {
        UiHandPracticeMode.LEFT -> strings.text("native.controlBar.hand.left")
        UiHandPracticeMode.BOTH -> strings.text("native.controlBar.hand.both")
        UiHandPracticeMode.RIGHT -> strings.text("native.controlBar.hand.right")
    }

    fun noteBadgeShortLabel(mode: UiNoteBadgeMode, strings: AppStrings): String = when (mode) {
        UiNoteBadgeMode.FINGER -> strings.text("native.controlBar.badge.finger")
        UiNoteBadgeMode.SOLFEGE -> strings.text("native.controlBar.badge.solfege")
        UiNoteBadgeMode.NOTE -> strings.text("native.controlBar.badge.note")
        UiNoteBadgeMode.JIANPU -> strings.text("native.controlBar.badge.jianpu")
        UiNoteBadgeMode.NONE -> strings.text("native.controlBar.badge.none")
    }

    fun noteBadgeChoiceLabel(mode: UiNoteBadgeMode, strings: AppStrings): String = when (mode) {
        UiNoteBadgeMode.FINGER -> strings.text("ui.settingsDrawer.badgeChoices.finger.label")
        UiNoteBadgeMode.SOLFEGE -> strings.text("ui.settingsDrawer.badgeChoices.solfege.label")
        UiNoteBadgeMode.NOTE -> strings.text("ui.settingsDrawer.badgeChoices.note.label")
        UiNoteBadgeMode.JIANPU -> strings.text("ui.settingsDrawer.badgeChoices.jianpu.label")
        UiNoteBadgeMode.NONE -> strings.text("ui.settingsDrawer.badgeChoices.none.label")
    }

    fun keyLabelChoice(mode: UiKeyLabelMode, strings: AppStrings): String = when (mode) {
        UiKeyLabelMode.NONE -> strings.text("ui.settingsDrawer.keyLabelChoices.none.label")
        UiKeyLabelMode.NOTE -> strings.text("ui.settingsDrawer.keyLabelChoices.note.label")
        UiKeyLabelMode.SOLFEGE -> strings.text("ui.settingsDrawer.keyLabelChoices.solfege.label")
    }

    fun cameraLabel(preset: UiCameraPreset, strings: AppStrings): String = when (preset) {
        UiCameraPreset.CLASSIC -> strings.text("native.controlBar.camera.classic")
        UiCameraPreset.PERFORMER -> strings.text("native.controlBar.camera.performer")
        UiCameraPreset.CINEMATIC -> strings.text("native.controlBar.camera.cinematic")
    }

    fun presetLabel(preset: UiSettingsPreset, strings: AppStrings): String = when (preset) {
        UiSettingsPreset.CONCERT -> strings.text("ui.settingsDrawer.presetChoices.concert.label")
        UiSettingsPreset.PRACTICE -> strings.text("ui.settingsDrawer.presetChoices.practice.label")
        UiSettingsPreset.SIGHT_READ -> strings.text("ui.settingsDrawer.presetChoices.sightRead.label")
    }

    fun playOrderLabel(mode: UiPlayOrderMode, strings: AppStrings): String = when (mode) {
        UiPlayOrderMode.LIST_LOOP -> strings.text("ui.playlist.modeListLoop")
        UiPlayOrderMode.SINGLE_LOOP -> strings.text("ui.playlist.modeSingleLoop")
        UiPlayOrderMode.SHUFFLE -> strings.text("ui.playlist.modeShuffle")
    }

    fun dynamicMarkingLabel(marking: String, strings: AppStrings): String {
        val key = "music.dynamic.${marking.lowercase(Locale.ROOT)}"
        return if (strings.hasKey(key)) strings.text(key) else marking
    }

    fun playCountText(count: Int, strings: AppStrings): String =
        strings.text("ui.home.playCountBadge", mapOf("count" to count.toString()))

    fun formatSongCount(count: Int, strings: AppStrings): String =
        strings.text("ui.home.songCountSuffix", mapOf("count" to count.toString()))
}
