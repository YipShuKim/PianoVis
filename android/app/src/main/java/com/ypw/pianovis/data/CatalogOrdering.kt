package com.ypw.pianovis.data

import com.ypw.pianovis.app.AppLanguage
import com.ypw.pianovis.model.HomeGroupBy
import com.ypw.pianovis.model.HomeKeyFilter
import com.ypw.pianovis.model.HomeSectionGroup
import com.ypw.pianovis.model.HomeSortBy
import com.ypw.pianovis.model.SongCatalogEntry
import com.ypw.pianovis.model.SongCategory
import java.text.Collator
import java.text.Normalizer
import java.util.Locale
import kotlin.math.abs
import kotlin.math.log2
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Weighted popularity ranking, composer facets, filters, grouping, and cross-category
 * global search fallback matching iOS `CatalogOrdering.swift`.
 */
object CatalogOrdering {
    data class ComposerFacet(
        val key: String,
        val displayName: String,
        val nameZh: String,
        val nameEn: String,
        val songIds: Set<String>,
        val names: Map<String, String>,
    ) {
        val count: Int get() = songIds.size
    }

    data class FilterResult(
        val entries: List<SongCatalogEntry>,
        val isCrossCategoryFallback: Boolean,
    )

    fun computeClickBoost(count: Int): Int {
        if (count <= 0) return 0
        val raw = 18.0 * log2((count + 1).toDouble()) + count.toDouble() * 4.0
        return min(120, raw.roundToInt())
    }

    fun computeSecondsBoost(playedSeconds: Double): Int {
        if (!playedSeconds.isFinite() || playedSeconds <= 0.0) return 0
        val raw = 2.5 * log2(playedSeconds + 1.0) + min(playedSeconds, 180.0) * 0.03
        return min(18, raw.roundToInt())
    }

    fun computePlayBoost(count: Int, playedSeconds: Double): Int = when {
        count > 0 -> computeClickBoost(count)
        playedSeconds.isFinite() && playedSeconds > 0.0 -> computeSecondsBoost(playedSeconds)
        else -> 0
    }

    fun effectivePopularity(
        entry: SongCatalogEntry,
        playCount: Int,
        playedSeconds: Double = 0.0,
    ): Int = (entry.popularityScore ?: 50) + computePlayBoost(playCount, playedSeconds)

    fun buildSearchHaystacks(entries: List<SongCatalogEntry>): Map<String, String> =
        HashMap<String, String>(entries.size).apply {
            for (entry in entries) put(entry.id, buildSearchHaystack(entry))
        }

    fun buildSearchHaystack(entry: SongCatalogEntry): String {
        val tokens = mutableListOf<String>(
            entry.id, entry.titleZh, entry.titleEn, entry.slug.orEmpty(), entry.composer,
            entry.composerEn.orEmpty(), entry.artistZh.orEmpty(), entry.names?.original.orEmpty(),
            entry.names?.catalogOpus.orEmpty(), entry.names?.officialZh.orEmpty(),
            entry.names?.officialEn.orEmpty(), entry.eraOrStyle.orEmpty(), entry.eraOrStyleEn.orEmpty(),
            entry.keySignature.labelZh, entry.keySignature.labelEn,
        )
        entry.names?.popular?.let(tokens::addAll)
        entry.localizations?.values?.forEach { rec ->
            tokens.add(rec.title)
            tokens.add(rec.composer)
            tokens.add(rec.catalogOpus)
            tokens.add(rec.eraOrStyle)
            tokens.addAll(rec.aliases)
        }
        for (lang in AppLanguage.entries) {
            tokens.add(entry.keySignature.displayLabel(lang))
        }
        return normalizedSearchText(tokens.joinToString(" "))
    }

    private val combiningMarksRegex = Regex("\\p{InCombiningDiacriticalMarks}+")

    fun normalizedSearchText(text: String): String {
        val nfkd = Normalizer.normalize(text, Normalizer.Form.NFKD)
        return combiningMarksRegex.replace(nfkd, "").lowercase(Locale.ENGLISH)
    }

    fun canonicalComposerKey(name: String): String = name.trim().lowercase(Locale.ENGLISH)

    fun canonicalComposerKey(entry: SongCatalogEntry): String {
        val english = canonicalComposerKey(entry.composerEn.orEmpty())
        return english.ifEmpty { canonicalComposerKey(entry.composer) }
    }

    private fun composerAliases(entries: List<SongCatalogEntry>): Map<String, String> {
        val aliases = HashMap<String, String>()
        fun resolve(name: String): String {
            var key = name
            while (true) {
                val next = aliases[key] ?: return key
                key = next
            }
        }
        for (entry in entries) {
            val a = resolve(canonicalComposerKey(entry.composer))
            val b = resolve(canonicalComposerKey(entry.composerEn.orEmpty()))
            if (a.isNotEmpty() && b.isNotEmpty() && a != b) {
                if (a > b) aliases[a] = b else aliases[b] = a
            }
        }
        for (k in aliases.keys.toList()) aliases[k] = resolve(k)
        return aliases
    }

    fun songsByComposerOf(entry: SongCatalogEntry, entries: List<SongCatalogEntry>): List<SongCatalogEntry> {
        val aliases = composerAliases(entries)
        val keys = listOf(canonicalComposerKey(entry), canonicalComposerKey(entry.composer))
            .filter { it.isNotEmpty() }
            .map { aliases[it] ?: it }
            .toSet()
        return entries.filter {
            val key = canonicalComposerKey(it)
            (aliases[key] ?: key) in keys
        }
    }

    fun composerName(songs: List<SongCatalogEntry>, language: AppLanguage): String? {
        val example = songs.firstOrNull {
            !it.localizations?.get(language.code)?.composer.isNullOrBlank()
        } ?: songs.firstOrNull {
            it.composer.isNotBlank() && !it.composerEn.isNullOrBlank()
        } ?: songs.firstOrNull() ?: return null
        return example.displayComposer(language).trim()
    }

    fun composerFacets(
        entries: List<SongCatalogEntry>,
        language: AppLanguage,
        homeCategory: SongCategory? = null,
    ): List<ComposerFacet> {
        val pieces = if (homeCategory != null) entries.filter { it.category == homeCategory } else entries
        val aliases = composerAliases(pieces)
        val groups = pieces.groupBy { entry ->
            val key = if (homeCategory == SongCategory.POP) {
                canonicalComposerKey(entry.displayArtist(AppLanguage.SIMPLIFIED_CHINESE))
            } else {
                canonicalComposerKey(entry)
            }
            aliases[key] ?: key
        }

        val collator = Collator.getInstance(language.locale).apply { strength = Collator.PRIMARY }
        val facets = mutableListOf<Pair<ComposerFacet, Int>>()
        for ((key, songs) in groups) {
            if (key.isEmpty()) continue
            val artist = if (homeCategory == null) null else songs.firstOrNull()?.artistZh?.trim()?.ifEmpty { null }
            val zh = artist ?: composerName(songs, AppLanguage.SIMPLIFIED_CHINESE) ?: key
            val solo = if (homeCategory == SongCategory.POP) {
                songs.firstOrNull { it.composer == zh && !it.composerEn.isNullOrBlank() }
            } else {
                null
            }
            val en = solo?.composerEn ?: composerName(songs, AppLanguage.ENGLISH) ?: zh
            val names = AppLanguage.entries.associate { lang ->
                val name = when (lang) {
                    AppLanguage.SIMPLIFIED_CHINESE -> zh
                    AppLanguage.ENGLISH -> en
                    else -> composerName(if (solo != null) listOf(solo) else songs, lang) ?: en
                }
                lang.code to name
            }
            val facet = ComposerFacet(
                key = key,
                displayName = names[language.code] ?: en,
                nameZh = zh,
                nameEn = en,
                songIds = songs.mapTo(HashSet()) { it.id },
                names = names,
            )
            val popularity = songs.maxOfOrNull { it.popularityScore ?: 50 } ?: 0
            facets.add(facet to popularity)
        }
        return facets.sortedWith { a, b ->
            if (a.first.count != b.first.count) return@sortedWith b.first.count.compareTo(a.first.count)
            if (a.second != b.second) return@sortedWith b.second.compareTo(a.second)
            collator.compare(a.first.displayName, b.first.displayName)
        }.map { it.first }
    }

    fun filterFavorites(
        entries: List<SongCatalogEntry>,
        composerKey: String?,
        searchQuery: String,
        sortBy: HomeSortBy,
        playCounts: Map<String, Int>,
        playSeconds: Map<String, Double> = emptyMap(),
        lastPlayedAt: Map<String, Double> = emptyMap(),
        language: AppLanguage,
    ): List<SongCatalogEntry> {
        val matches = if (composerKey != null) {
            val aliases = composerAliases(entries)
            val target = aliases[canonicalComposerKey(composerKey)] ?: canonicalComposerKey(composerKey)
            entries.filter {
                val key = canonicalComposerKey(it)
                (aliases[key] ?: key) == target
            }
        } else {
            entries
        }
        return filterAndSortEntries(
            entries = matches,
            category = null,
            difficulty = null,
            keyFilter = HomeKeyFilter.ALL,
            searchQuery = searchQuery,
            sortBy = sortBy,
            playCounts = playCounts,
            playSeconds = playSeconds,
            lastPlayedAt = lastPlayedAt,
            language = language,
        ).entries
    }

    fun sortEntries(
        list: List<SongCatalogEntry>,
        sortBy: HomeSortBy,
        playCounts: Map<String, Int>,
        playSeconds: Map<String, Double> = emptyMap(),
        lastPlayedAt: Map<String, Double> = emptyMap(),
        language: AppLanguage,
    ): List<SongCatalogEntry> {
        val collator = Collator.getInstance(language.locale).apply { strength = Collator.PRIMARY }
        fun cmpTitle(a: SongCatalogEntry, b: SongCatalogEntry): Int =
            collator.compare(a.displayTitle(language), b.displayTitle(language))

        if (sortBy == HomeSortBy.TITLE) {
            return list.sortedWith { lhs, rhs ->
                val cmp = cmpTitle(lhs, rhs)
                if (cmp != 0) cmp else (rhs.popularityScore ?: 50).compareTo(lhs.popularityScore ?: 50)
            }
        }

        return list.sortedWith { lhs, rhs ->
            val popDiff = (rhs.popularityScore ?: 50) - (lhs.popularityScore ?: 50)
            when (sortBy) {
                HomeSortBy.POPULAR -> {
                    val countL = playCounts[lhs.id] ?: 0
                    val countR = playCounts[rhs.id] ?: 0
                    val secsL = playSeconds[lhs.id] ?: 0.0
                    val secsR = playSeconds[rhs.id] ?: 0.0
                    val effL = effectivePopularity(lhs, countL, secsL)
                    val effR = effectivePopularity(rhs, countR, secsR)
                    if (effL != effR) return@sortedWith effR.compareTo(effL)
                    if (countL != countR) return@sortedWith countR.compareTo(countL)
                    if (abs(secsL - secsR) > 0.001) return@sortedWith secsR.compareTo(secsL)
                    val lastL = lastPlayedAt[lhs.id] ?: 0.0
                    val lastR = lastPlayedAt[rhs.id] ?: 0.0
                    if (lastL != lastR) return@sortedWith lastR.compareTo(lastL)
                    if (lhs.difficulty != rhs.difficulty) return@sortedWith lhs.difficulty.compareTo(rhs.difficulty)
                    cmpTitle(lhs, rhs)
                }
                HomeSortBy.DIFFICULTY_ASC -> {
                    if (lhs.difficulty != rhs.difficulty) lhs.difficulty.compareTo(rhs.difficulty)
                    else if (popDiff != 0) popDiff
                    else cmpTitle(lhs, rhs)
                }
                HomeSortBy.DIFFICULTY_DESC -> {
                    if (lhs.difficulty != rhs.difficulty) rhs.difficulty.compareTo(lhs.difficulty)
                    else if (popDiff != 0) popDiff
                    else cmpTitle(lhs, rhs)
                }
                HomeSortBy.DURATION_ASC -> {
                    val dCmp = lhs.displayDurationSec.compareTo(rhs.displayDurationSec)
                    if (dCmp != 0) dCmp else if (popDiff != 0) popDiff else cmpTitle(lhs, rhs)
                }
                HomeSortBy.DURATION_DESC -> {
                    val dCmp = rhs.displayDurationSec.compareTo(lhs.displayDurationSec)
                    if (dCmp != 0) dCmp else if (popDiff != 0) popDiff else cmpTitle(lhs, rhs)
                }
                HomeSortBy.BPM_DESC -> {
                    val bCmp = rhs.bpm.compareTo(lhs.bpm)
                    if (bCmp != 0) bCmp else if (popDiff != 0) popDiff else cmpTitle(lhs, rhs)
                }
                HomeSortBy.TITLE -> 0
            }
        }
    }

    fun filterAndSortEntries(
        entries: List<SongCatalogEntry>,
        category: SongCategory?,
        difficulty: Int?,
        keyFilter: HomeKeyFilter,
        searchQuery: String,
        sortBy: HomeSortBy,
        playCounts: Map<String, Int>,
        playSeconds: Map<String, Double> = emptyMap(),
        lastPlayedAt: Map<String, Double> = emptyMap(),
        language: AppLanguage,
        searchHaystacks: Map<String, String>? = null,
        artistSongIds: Set<String>? = null,
    ): FilterResult {
        val queryTerms = normalizedSearchText(searchQuery)
            .trim()
            .split(Regex("\\s+"))
            .filter { it.isNotEmpty() }
        val hasQuery = queryTerms.isNotEmpty()

        fun matchesQuery(entry: SongCatalogEntry): Boolean {
            if (!hasQuery) return true
            val haystack = searchHaystacks?.get(entry.id) ?: buildSearchHaystack(entry)
            return queryTerms.all { haystack.contains(it) }
        }

        val strict = entries.filter { entry ->
            if (artistSongIds != null && entry.id !in artistSongIds) return@filter false
            if (category != null && entry.category != category) return@filter false
            if (difficulty != null && entry.difficulty != difficulty) return@filter false
            when (keyFilter) {
                HomeKeyFilter.ALL -> Unit
                HomeKeyFilter.NATURAL -> if (entry.keySignature.sharps != 0) return@filter false
                HomeKeyFilter.SHARP -> if (entry.keySignature.sharps <= 0) return@filter false
                HomeKeyFilter.FLAT -> if (entry.keySignature.sharps >= 0) return@filter false
            }
            matchesQuery(entry)
        }

        val hasOtherFilter = category != null || difficulty != null || keyFilter != HomeKeyFilter.ALL || artistSongIds != null
        var resolved = strict
        var isFallback = false
        if (hasQuery && strict.isEmpty() && hasOtherFilter) {
            val globalHits = entries.filter(::matchesQuery)
            if (globalHits.isNotEmpty()) {
                resolved = globalHits
                isFallback = true
            }
        }

        val sorted = sortEntries(resolved, sortBy, playCounts, playSeconds, lastPlayedAt, language)
        return FilterResult(sorted, isFallback)
    }

    fun groupSections(
        sortedItems: List<SongCatalogEntry>,
        groupBy: HomeGroupBy,
        strings: (String, Map<String, String>) -> String,
        language: AppLanguage,
    ): List<HomeSectionGroup> {
        if (sortedItems.isEmpty()) return emptyList()
        return when (groupBy) {
            HomeGroupBy.NONE -> listOf(
                HomeSectionGroup(id = "all-unified", title = "", subtitle = null, entries = sortedItems)
            )
            HomeGroupBy.CATEGORY -> {
                val map = sortedItems.groupBy { it.category }
                SongCategory.entries.mapNotNull { cat ->
                    val list = map[cat].takeIf { !it.isNullOrEmpty() } ?: return@mapNotNull null
                    HomeSectionGroup(
                        id = "cat-${cat.rawValue}",
                        title = strings("catalog.categoryTitle.${cat.rawValue}", emptyMap()),
                        subtitle = strings("catalog.categorySubtitle.${cat.rawValue}", emptyMap()),
                        entries = list,
                    )
                }
            }
            HomeGroupBy.DIFFICULTY -> {
                val map = sortedItems.groupBy { it.difficulty }
                map.keys.sorted().mapNotNull { grade ->
                    val list = map[grade].takeIf { !it.isNullOrEmpty() } ?: return@mapNotNull null
                    HomeSectionGroup(
                        id = "diff-$grade",
                        title = strings("ui.home.gradeLabel", mapOf("grade" to grade.toString())),
                        subtitle = strings("catalog.gradeDescription.${grade.coerceIn(1, 10)}", emptyMap()),
                        entries = list,
                    )
                }
            }
            HomeGroupBy.KEY -> {
                val buckets = listOf<Triple<String, String, (Int) -> Boolean>>(
                    Triple("natural", "natural") { it == 0 },
                    Triple("sharp", "sharp") { it > 0 },
                    Triple("flat", "flat") { it < 0 },
                )
                buckets.mapNotNull { (key, _, match) ->
                    val matched = sortedItems.filter { match(it.keySignature.sharps) }
                    if (matched.isEmpty()) return@mapNotNull null
                    HomeSectionGroup(
                        id = "key-$key",
                        title = strings("catalog.keyGroup.$key.title", emptyMap()),
                        subtitle = strings("catalog.keyGroup.$key.subtitle", emptyMap()),
                        entries = matched,
                    )
                }
            }
            HomeGroupBy.ARTIST -> composerFacets(sortedItems, language).map { facet ->
                HomeSectionGroup(
                    id = "artist-${facet.key}",
                    title = facet.displayName,
                    subtitle = null,
                    entries = sortedItems.filter { it.id in facet.songIds },
                )
            }
        }
    }
}

/**
 * Tracks active playback time and increments play counts once 50% of the piece is played.
 */
class PlaybackProgressTracker(
    val songId: String,
    initialDurationSec: Double,
    private val onCommit: (deltaSec: Double, incrementCount: Boolean) -> Unit,
) {
    private var totalDurationSec: Double = if (initialDurationSec.isFinite() && initialDurationSec > 0.0) initialDurationSec else 0.0
    private var sessionPlayedSec = 0.0
    private var unflushedSec = 0.0
    private var creditedInCycle = false
    private var lastTickSec: Double? = null
    private var lastPlayheadSec = 0.0

    private val thresholdSec: Double get() = max(1.0, totalDurationSec * 0.5)

    private fun clampDt(nowSec: Double): Double {
        val last = lastTickSec ?: return 0.0
        if (!nowSec.isFinite()) return 0.0
        val raw = nowSec - last
        return if (raw.isFinite() && raw > 0.0) min(MAX_TICK_DELTA_SEC, raw) else 0.0
    }

    private fun flush(forceMin: Boolean) {
        if (!creditedInCycle && sessionPlayedSec >= thresholdSec) {
            creditedInCycle = true
            val delta = unflushedSec
            unflushedSec = 0.0
            onCommit(delta, true)
            return
        }
        val minNeeded = if (forceMin) MIN_FLUSH_SEC else PERIODIC_FLUSH_SEC
        if (unflushedSec >= minNeeded) {
            val delta = unflushedSec
            unflushedSec = 0.0
            onCommit(delta, false)
        }
    }

    fun tick(isPlaying: Boolean, currentTimeSec: Double, reportedTotalDurationSec: Double, nowSec: Double) {
        if (reportedTotalDurationSec.isFinite() && reportedTotalDurationSec > 0.0) {
            totalDurationSec = reportedTotalDurationSec
        }
        val safePlayhead = if (currentTimeSec.isFinite()) max(0.0, currentTimeSec) else 0.0
        if (isPlaying) {
            if (lastTickSec != null) {
                if (lastPlayheadSec >= thresholdSec && totalDurationSec > 0.0 && safePlayhead < totalDurationSec * 0.15) {
                    sessionPlayedSec = 0.0
                    creditedInCycle = false
                }
                val dt = clampDt(nowSec)
                sessionPlayedSec += dt
                unflushedSec += dt
                flush(false)
            }
            lastTickSec = nowSec
            lastPlayheadSec = safePlayhead
        } else {
            if (lastTickSec != null) {
                val dt = clampDt(nowSec)
                sessionPlayedSec += dt
                unflushedSec += dt
                lastTickSec = null
            }
            flush(true)
            if (totalDurationSec > 0.0 &&
                (safePlayhead >= totalDurationSec - 0.25 ||
                    (lastPlayheadSec >= thresholdSec && safePlayhead < totalDurationSec * 0.15))
            ) {
                sessionPlayedSec = 0.0
                creditedInCycle = false
            }
            lastPlayheadSec = safePlayhead
        }
    }

    fun finishCycle(nowSec: Double) {
        if (lastTickSec != null) {
            val dt = clampDt(nowSec)
            sessionPlayedSec += dt
            unflushedSec += dt
            lastTickSec = null
        }
        flush(true)
        sessionPlayedSec = 0.0
        creditedInCycle = false
        lastPlayheadSec = 0.0
    }

    fun dispose(nowSec: Double) {
        if (lastTickSec != null) {
            val dt = clampDt(nowSec)
            sessionPlayedSec += dt
            unflushedSec += dt
            lastTickSec = null
        }
        flush(true)
    }

    companion object {
        private const val MAX_TICK_DELTA_SEC = 1.5
        private const val PERIODIC_FLUSH_SEC = 5.0
        private const val MIN_FLUSH_SEC = 0.25
    }
}
