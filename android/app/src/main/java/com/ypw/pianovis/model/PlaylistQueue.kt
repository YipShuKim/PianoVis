package com.ypw.pianovis.model

import androidx.compose.runtime.Immutable
import com.ypw.pianovis.app.AppLanguage
import kotlin.math.floor
import kotlin.random.Random

enum class PlayOrderMode(val rawValue: String) {
    LIST_LOOP("list-loop"),
    SINGLE_LOOP("single-loop"),
    SHUFFLE("shuffle");

    val next: PlayOrderMode
        get() = when (this) {
            LIST_LOOP -> SINGLE_LOOP
            SINGLE_LOOP -> SHUFFLE
            SHUFFLE -> LIST_LOOP
        }

    fun label(strings: (String) -> String): String = when (this) {
        LIST_LOOP -> strings("ui.playlist.modeListLoop")
        SINGLE_LOOP -> strings("ui.playlist.modeSingleLoop")
        SHUFFLE -> strings("ui.playlist.modeShuffle")
    }

    companion object {
        const val STORAGE_KEY = "pianovis.playOrderMode.v1"
        val DEFAULT: PlayOrderMode = LIST_LOOP

        fun fromRaw(raw: String?): PlayOrderMode = when (raw?.trim()) {
            SINGLE_LOOP.rawValue -> SINGLE_LOOP
            SHUFFLE.rawValue -> SHUFFLE
            else -> LIST_LOOP
        }
    }
}

@Immutable
data class PlaylistSourceInfo(
    val category: SongCategory? = null,
    val difficulty: Int? = null,
    val keyFilter: HomeKeyFilter = HomeKeyFilter.ALL,
    val sortBy: HomeSortBy = HomeSortBy.POPULAR,
    val groupBy: HomeGroupBy = HomeGroupBy.NONE,
    val searchQuery: String = "",
    val isImportedList: Boolean = false,
    val isFavoritesList: Boolean = false,
    val composerFilter: String? = null,
    val composerFilterEn: String? = null,
    val composerNames: Map<String, String> = emptyMap(),
) {
    fun formattedLabel(
        language: AppLanguage,
        strings: (String, Map<String, String>) -> String,
    ): String {
        val text: (String) -> String = { key -> strings(key, emptyMap()) }
        if (isImportedList) return text("playlist.source.imported")

        val composer = composerNames[language.code]
            ?: if (language == AppLanguage.SIMPLIFIED_CHINESE) composerFilter else composerFilterEn ?: composerFilter

        val parts = mutableListOf<String>()
        when {
            isFavoritesList -> {
                parts.add(text("playlist.source.favorites"))
                if (composer != null) parts.add(composer)
            }
            category != null -> {
                parts.add(category.shortLabel(text))
                if (composer != null) parts.add(composer)
            }
            composer != null -> parts.add(strings("playlist.source.composer", mapOf("composer" to composer)))
            else -> parts.add(text("playlist.category.all"))
        }

        if (difficulty != null) {
            parts.add(strings("ui.home.gradeLabel", mapOf("grade" to difficulty.toString())))
        }
        if (keyFilter != HomeKeyFilter.ALL) parts.add(keyFilter.label(text))
        val trimmedQuery = searchQuery.trim()
        if (trimmedQuery.isNotEmpty() && ((language.isChinese || language == AppLanguage.JAPANESE) || !containsCJK(trimmedQuery))) {
            parts.add(strings("playlist.source.search", mapOf("query" to trimmedQuery)))
        }
        if (groupBy != HomeGroupBy.NONE) parts.add(groupBy.label(text))
        if (sortBy != HomeSortBy.POPULAR) parts.add(sortBy.label(text))
        return parts.joinToString(" · ")
    }

    companion object {
        val DEFAULT_LIBRARY = PlaylistSourceInfo()
        val IMPORTED_MIDI = PlaylistSourceInfo(isImportedList = true)

        fun containsCJK(text: String): Boolean = text.any { ch ->
            val v = ch.code
            v in 0x4E00..0x9FFF || v in 0x3000..0x303F || v in 0xFF00..0xFFEF
        }
    }
}

@Immutable
data class PlaylistState(
    val baseEntries: List<SongCatalogEntry> = emptyList(),
    val orderedEntries: List<SongCatalogEntry> = emptyList(),
    val currentIndex: Int = -1,
    val mode: PlayOrderMode = PlayOrderMode.DEFAULT,
    val source: PlaylistSourceInfo = PlaylistSourceInfo.DEFAULT_LIBRARY,
) {
    val totalCount: Int get() = orderedEntries.size

    val displayPosition: Int
        get() = if (orderedEntries.isEmpty()) 0 else currentIndex.coerceIn(0, orderedEntries.lastIndex) + 1

    val canStep: Boolean get() = orderedEntries.size > 1

    val currentEntry: SongCatalogEntry?
        get() = orderedEntries.getOrNull(currentIndex)

    val nextQueueIndex: Int
        get() {
            val len = orderedEntries.size
            if (len <= 1 || mode == PlayOrderMode.SINGLE_LOOP) return -1
            val safeIdx = if (currentIndex in 0 until len) currentIndex else 0
            return (safeIdx + 1) % len
        }

    fun nextEntry(manual: Boolean = false): SongCatalogEntry? {
        val len = orderedEntries.size
        if (len == 0) return null
        if (len == 1) return orderedEntries[0]
        val safeIdx = if (currentIndex in 0 until len) currentIndex else 0
        if (mode == PlayOrderMode.SINGLE_LOOP && !manual) return orderedEntries[safeIdx]
        return orderedEntries[(safeIdx + 1) % len]
    }

    val prevEntry: SongCatalogEntry?
        get() {
            val len = orderedEntries.size
            if (len == 0) return null
            if (len == 1) return orderedEntries[0]
            val safeIdx = if (currentIndex in 0 until len) currentIndex else 0
            return orderedEntries[(safeIdx - 1 + len) % len]
        }

    companion object {
        val EMPTY = PlaylistState()
    }
}

enum class PlaylistStepAction {
    SWITCH_TRACK,
    REPLAY,
    NONE,
}

@Immutable
data class PlaylistStepResult(
    val action: PlaylistStepAction,
    val nextState: PlaylistState,
    val targetEntry: SongCatalogEntry?,
)

object PlaylistQueueEngine {
    /** Fisher-Yates shuffle pinning `anchorId` (when present) at index 0. */
    fun buildShuffledQueue(
        baseEntries: List<SongCatalogEntry>,
        anchorId: String?,
        rng: () -> Double = { Random.nextDouble() },
    ): List<SongCatalogEntry> {
        if (baseEntries.size <= 1) return baseEntries

        var anchor: SongCatalogEntry? = null
        val rest = ArrayList<SongCatalogEntry>(baseEntries.size)
        for (entry in baseEntries) {
            if (anchor == null && anchorId != null && entry.id == anchorId) {
                anchor = entry
            } else {
                rest.add(entry)
            }
        }

        if (rest.size > 1) {
            for (i in rest.lastIndex downTo 1) {
                val sample = rng().coerceIn(0.0, 0.999999999)
                val j = floor(sample * (i + 1)).toInt()
                val tmp = rest[i]
                rest[i] = rest[j]
                rest[j] = tmp
            }
        }

        return if (anchor != null) listOf(anchor) + rest else rest
    }

    fun create(
        baseEntries: List<SongCatalogEntry>,
        currentId: String?,
        mode: PlayOrderMode,
        source: PlaylistSourceInfo,
        rng: () -> Double = { Random.nextDouble() },
    ): PlaylistState {
        if (baseEntries.isEmpty()) {
            return PlaylistState(
                baseEntries = emptyList(),
                orderedEntries = emptyList(),
                currentIndex = -1,
                mode = mode,
                source = source,
            )
        }

        if (mode == PlayOrderMode.SHUFFLE) {
            val anchorId = if (currentId != null && baseEntries.any { it.id == currentId }) {
                currentId
            } else {
                baseEntries[0].id
            }
            return PlaylistState(
                baseEntries = baseEntries,
                orderedEntries = buildShuffledQueue(baseEntries, anchorId, rng),
                currentIndex = 0,
                mode = mode,
                source = source,
            )
        }

        val foundIndex = currentId?.let { id -> baseEntries.indexOfFirst { it.id == id }.takeIf { it >= 0 } } ?: 0
        return PlaylistState(
            baseEntries = baseEntries,
            orderedEntries = baseEntries,
            currentIndex = foundIndex,
            mode = mode,
            source = source,
        )
    }

    fun setMode(
        state: PlaylistState,
        nextMode: PlayOrderMode,
        rng: () -> Double = { Random.nextDouble() },
    ): PlaylistState {
        if (state.baseEntries.isEmpty()) {
            return state.copy(orderedEntries = emptyList(), currentIndex = -1, mode = nextMode)
        }
        val currentId = state.currentEntry?.id ?: state.baseEntries[0].id
        if (nextMode == PlayOrderMode.SHUFFLE) {
            if (state.mode == PlayOrderMode.SHUFFLE) return state
            return state.copy(
                orderedEntries = buildShuffledQueue(state.baseEntries, currentId, rng),
                currentIndex = 0,
                mode = PlayOrderMode.SHUFFLE,
            )
        }
        val naturalIndex = state.baseEntries.indexOfFirst { it.id == currentId }.coerceAtLeast(0)
        return state.copy(
            orderedEntries = state.baseEntries,
            currentIndex = naturalIndex,
            mode = nextMode,
        )
    }

    fun reshuffle(
        state: PlaylistState,
        rng: () -> Double = { Random.nextDouble() },
    ): PlaylistState {
        if (state.baseEntries.isEmpty()) return state
        val anchorId = state.currentEntry?.id ?: state.baseEntries[0].id
        return state.copy(
            orderedEntries = buildShuffledQueue(state.baseEntries, anchorId, rng),
            currentIndex = 0,
            mode = PlayOrderMode.SHUFFLE,
        )
    }

    fun stepNext(state: PlaylistState, manual: Boolean = false): PlaylistStepResult {
        val len = state.orderedEntries.size
        if (len == 0) return PlaylistStepResult(PlaylistStepAction.NONE, state, null)
        if (len == 1) {
            val only = state.orderedEntries[0]
            val next = if (state.currentIndex == 0) state else state.copy(currentIndex = 0)
            return PlaylistStepResult(PlaylistStepAction.REPLAY, next, only)
        }
        val safeIdx = if (state.currentIndex in 0 until len) state.currentIndex else 0
        if (state.mode == PlayOrderMode.SINGLE_LOOP && !manual) {
            val next = if (state.currentIndex == safeIdx) state else state.copy(currentIndex = safeIdx)
            return PlaylistStepResult(PlaylistStepAction.REPLAY, next, state.orderedEntries[safeIdx])
        }
        val nextIdx = (safeIdx + 1) % len
        return PlaylistStepResult(
            action = PlaylistStepAction.SWITCH_TRACK,
            nextState = state.copy(currentIndex = nextIdx),
            targetEntry = state.orderedEntries[nextIdx],
        )
    }

    fun stepPrev(state: PlaylistState): PlaylistStepResult {
        val len = state.orderedEntries.size
        if (len == 0) return PlaylistStepResult(PlaylistStepAction.NONE, state, null)
        if (len == 1) {
            val only = state.orderedEntries[0]
            val next = if (state.currentIndex == 0) state else state.copy(currentIndex = 0)
            return PlaylistStepResult(PlaylistStepAction.REPLAY, next, only)
        }
        val safeIdx = if (state.currentIndex in 0 until len) state.currentIndex else 0
        val prevIdx = (safeIdx - 1 + len) % len
        return PlaylistStepResult(
            action = PlaylistStepAction.SWITCH_TRACK,
            nextState = state.copy(currentIndex = prevIdx),
            targetEntry = state.orderedEntries[prevIdx],
        )
    }

    fun jump(state: PlaylistState, index: Int): PlaylistStepResult {
        val len = state.orderedEntries.size
        if (len == 0 || index !in 0 until len) {
            return PlaylistStepResult(PlaylistStepAction.NONE, state, null)
        }
        val target = state.orderedEntries[index]
        if (index == state.currentIndex) {
            return PlaylistStepResult(PlaylistStepAction.REPLAY, state, target)
        }
        return PlaylistStepResult(
            action = PlaylistStepAction.SWITCH_TRACK,
            nextState = state.copy(currentIndex = index),
            targetEntry = target,
        )
    }
}
