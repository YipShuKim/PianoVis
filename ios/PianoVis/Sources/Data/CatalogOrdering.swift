import Foundation

enum CatalogOrdering {
    static func computeClickBoost(_ count: Int) -> Int {
        guard count > 0 else { return 0 }
        let raw = 18.0 * log2(Double(count + 1)) + Double(count) * 4.0
        return min(120, Int(raw.rounded()))
    }

    static func computeSecondsBoost(_ playedSeconds: Double) -> Int {
        guard playedSeconds.isFinite, playedSeconds > 0 else { return 0 }
        let raw = 2.5 * log2(playedSeconds + 1.0) + min(playedSeconds, 180.0) * 0.03
        return min(18, Int(raw.rounded()))
    }

    static func computePlayBoost(count: Int, playedSeconds: Double) -> Int {
        if count > 0 { return computeClickBoost(count) }
        if playedSeconds.isFinite, playedSeconds > 0 { return computeSecondsBoost(playedSeconds) }
        return 0
    }

    static func effectivePopularity(
        for entry: SongCatalogEntry,
        playCount: Int,
        playedSeconds: Double = 0
    ) -> Int {
        (entry.popularityScore ?? 50) + computePlayBoost(count: playCount, playedSeconds: playedSeconds)
    }

    static func buildSearchHaystacks(for entries: [SongCatalogEntry]) -> [String: String] {
        var map: [String: String] = [:]
        map.reserveCapacity(entries.count)
        for entry in entries {
            map[entry.id] = buildSearchHaystack(for: entry)
        }
        return map
    }

    static func buildSearchHaystack(for entry: SongCatalogEntry) -> String {
        var tokens = [entry.id, entry.titleZh, entry.titleEn, entry.slug ?? "", entry.composer,
                      entry.composerEn ?? "", entry.artistZh ?? "", entry.names?.original ?? "",
                      entry.names?.catalogOpus ?? "", entry.names?.officialZh ?? "", entry.names?.officialEn ?? "",
                      entry.eraOrStyle ?? "", entry.eraOrStyleEn ?? "",
                      entry.keySignature.labelZh, entry.keySignature.labelEn]
        tokens.append(contentsOf: entry.names?.popular ?? [])
        for record in (entry.localizations ?? [:]).values {
            tokens += [record.title, record.composer, record.catalogOpus, record.eraOrStyle]
            tokens.append(contentsOf: record.aliases)
        }
        tokens += AppLanguage.allCases.map { entry.keySignature.displayLabel(language: $0) }
        return normalizedSearchText(tokens.joined(separator: " "))
    }

    static func normalizedSearchText(_ text: String) -> String {
        text.folding(options: [.caseInsensitive, .diacriticInsensitive, .widthInsensitive], locale: Locale(identifier: "en"))
            .lowercased()
    }

    static func canonicalComposerKey(for name: String) -> String {
        name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    }

    static func canonicalComposerKey(for entry: SongCatalogEntry) -> String {
        let english = canonicalComposerKey(for: entry.composerEn ?? "")
        return english.isEmpty ? canonicalComposerKey(for: entry.composer) : english
    }

    // 一首双语曲目可以把仅有中文名和仅有英文名的作品归到同一位作者名下。
    private static func composerAliases(in entries: [SongCatalogEntry]) -> [String: String] {
        var aliases: [String: String] = [:]
        func resolve(_ name: String) -> String {
            var key = name
            while let next = aliases[key] { key = next }
            return key
        }
        for entry in entries {
            let a = resolve(canonicalComposerKey(for: entry.composer))
            let b = resolve(canonicalComposerKey(for: entry.composerEn ?? ""))
            if !a.isEmpty, !b.isEmpty, a != b { aliases[max(a, b)] = min(a, b) }
        }
        for name in aliases.keys { aliases[name] = resolve(name) }
        return aliases
    }

    static func songs(byComposerOf entry: SongCatalogEntry, in entries: [SongCatalogEntry]) -> [SongCatalogEntry] {
        let aliases = composerAliases(in: entries)
        let keys = [canonicalComposerKey(for: entry), canonicalComposerKey(for: entry.composer)]
            .filter { !$0.isEmpty }.map { aliases[$0] ?? $0 }
        return entries.filter {
            let key = canonicalComposerKey(for: $0)
            return keys.contains(aliases[key] ?? key)
        }
    }

    struct ComposerFacet {
        let key: String
        let displayName: String
        let nameZh: String
        let nameEn: String
        let songIDs: Set<String>
        let names: [String: String]
        var count: Int { songIDs.count }
    }

    static func composerName(in songs: [SongCatalogEntry], language: AppLanguage) -> String? {
        let example = songs.first {
            !($0.localizations?[language.rawValue]?.composer ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        } ?? songs.first {
            !$0.composer.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty &&
                !($0.composerEn ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        } ?? songs.first
        guard let example else { return nil }
        return example.displayComposer(language: language).trimmingCharacters(in: .whitespacesAndNewlines)
    }

    static func composerFacets(for entries: [SongCatalogEntry], language: AppLanguage,
                               homeCategory: SongCategory? = nil) -> [ComposerFacet] {
        let pieces = homeCategory.map { category in entries.filter { $0.category == category } } ?? entries
        let aliases = composerAliases(in: pieces)
        let groups = Dictionary(grouping: pieces) { entry in
            let key = homeCategory == .pop ? canonicalComposerKey(for: entry.displayArtist(language: .simplifiedChinese))
                                           : canonicalComposerKey(for: entry)
            return aliases[key] ?? key
        }
        var facets: [(facet: ComposerFacet, popularity: Int)] = []
        for (key, songs) in groups where !key.isEmpty {
            let artist = homeCategory == nil ? nil : songs.first?.artistZh?.trimmingCharacters(in: .whitespacesAndNewlines)
            let zh = artist.flatMap { $0.isEmpty ? nil : $0 } ?? composerName(in: songs, language: .simplifiedChinese) ?? key
            let solo = homeCategory == .pop ? songs.first { $0.composer == zh && $0.composerEn?.isEmpty == false } : nil
            let en = solo?.composerEn ?? composerName(in: songs, language: .english) ?? zh
            let names = Dictionary(uniqueKeysWithValues: AppLanguage.allCases.map { lang in
                let name = lang == .simplifiedChinese ? zh : (lang == .english ? en : composerName(in: solo.map { [$0] } ?? songs, language: lang) ?? en)
                return (lang.rawValue, name)
            })
            let facet = ComposerFacet(key: key, displayName: names[language.rawValue] ?? en,
                                      nameZh: zh, nameEn: en, songIDs: Set(songs.map(\.id)), names: names)
            let popularity = songs.map { $0.popularityScore ?? 50 }.max() ?? 0
            facets.append((facet, popularity))
        }
        return facets.sorted {
            if $0.facet.count != $1.facet.count { return $0.facet.count > $1.facet.count }
            if $0.popularity != $1.popularity { return $0.popularity > $1.popularity }
            return $0.facet.displayName.compare($1.facet.displayName, options: [.caseInsensitive, .diacriticInsensitive, .numeric],
                                                locale: language.locale) == .orderedAscending
        }.map(\.facet)
    }

    static func filterFavorites(
        entries: [SongCatalogEntry], composerKey: String?, searchQuery: String,
        sortBy: HomeSortBy, playCounts: [String: Int], playSeconds: [String: Double] = [:],
        lastPlayedAt: [String: TimeInterval] = [:], language: AppLanguage
    ) -> [SongCatalogEntry] {
        var matches = entries
        if let composerKey {
            let aliases = composerAliases(in: entries)
            let name = canonicalComposerKey(for: composerKey)
            let target = aliases[name] ?? name
            matches = entries.filter {
                let key = canonicalComposerKey(for: $0)
                return (aliases[key] ?? key) == target
            }
        }
        return filterAndSortEntries(
            entries: matches, category: nil, difficulty: nil, keyFilter: .all,
            searchQuery: searchQuery, sortBy: sortBy, playCounts: playCounts,
            playSeconds: playSeconds, lastPlayedAt: lastPlayedAt, language: language
        ).entries
    }

    private static func compareTitles(
        _ lhs: SongCatalogEntry,
        _ rhs: SongCatalogEntry,
        language: AppLanguage
    ) -> ComparisonResult {
        lhs.displayTitle(language: language)
            .compare(rhs.displayTitle(language: language), options: [.caseInsensitive, .diacriticInsensitive, .numeric], locale: language.locale)
    }

    static func sortEntries(
        _ list: [SongCatalogEntry],
        sortBy: HomeSortBy,
        playCounts: [String: Int],
        playSeconds: [String: Double] = [:],
        lastPlayedAt: [String: TimeInterval] = [:],
        language: AppLanguage
    ) -> [SongCatalogEntry] {
        if sortBy == .title {
            return list.sorted { lhs, rhs in
                let cmp = compareTitles(lhs, rhs, language: language)
                if cmp != .orderedSame { return cmp == .orderedAscending }
                return (lhs.popularityScore ?? 50) > (rhs.popularityScore ?? 50)
            }
        }

        return list.sorted { lhs, rhs in
            let popDiff = (rhs.popularityScore ?? 50) - (lhs.popularityScore ?? 50)

            switch sortBy {
            case .popular:
                let countL = playCounts[lhs.id] ?? 0
                let countR = playCounts[rhs.id] ?? 0
                let secsL = playSeconds[lhs.id] ?? 0
                let secsR = playSeconds[rhs.id] ?? 0
                let effDiff = effectivePopularity(for: rhs, playCount: countR, playedSeconds: secsR)
                    - effectivePopularity(for: lhs, playCount: countL, playedSeconds: secsL)
                if effDiff != 0 { return effDiff < 0 }
                if countL != countR { return countL > countR }
                if abs(secsL - secsR) > 0.001 { return secsL > secsR }
                let lastL = lastPlayedAt[lhs.id] ?? 0
                let lastR = lastPlayedAt[rhs.id] ?? 0
                if lastL != lastR { return lastL > lastR }
                if lhs.difficulty != rhs.difficulty { return lhs.difficulty < rhs.difficulty }
                return compareTitles(lhs, rhs, language: language) == .orderedAscending

            case .difficultyAsc:
                if lhs.difficulty != rhs.difficulty { return lhs.difficulty < rhs.difficulty }
                if popDiff != 0 { return popDiff < 0 }
                return compareTitles(lhs, rhs, language: language) == .orderedAscending

            case .difficultyDesc:
                if lhs.difficulty != rhs.difficulty { return lhs.difficulty > rhs.difficulty }
                if popDiff != 0 { return popDiff < 0 }
                return compareTitles(lhs, rhs, language: language) == .orderedAscending

            case .durationAsc:
                if lhs.displayDurationSec != rhs.displayDurationSec {
                    return lhs.displayDurationSec < rhs.displayDurationSec
                }
                if popDiff != 0 { return popDiff < 0 }
                return compareTitles(lhs, rhs, language: language) == .orderedAscending

            case .durationDesc:
                if lhs.displayDurationSec != rhs.displayDurationSec {
                    return lhs.displayDurationSec > rhs.displayDurationSec
                }
                if popDiff != 0 { return popDiff < 0 }
                return compareTitles(lhs, rhs, language: language) == .orderedAscending

            case .bpmDesc:
                if lhs.bpm != rhs.bpm { return lhs.bpm > rhs.bpm }
                if popDiff != 0 { return popDiff < 0 }
                return compareTitles(lhs, rhs, language: language) == .orderedAscending

            case .title:
                return false
            }
        }
    }

    static func filterAndSortEntries(
        entries: [SongCatalogEntry],
        category: SongCategory?,
        difficulty: Int?,
        keyFilter: HomeKeyFilter,
        searchQuery: String,
        sortBy: HomeSortBy,
        playCounts: [String: Int],
        playSeconds: [String: Double] = [:],
        lastPlayedAt: [String: TimeInterval] = [:],
        language: AppLanguage,
        searchHaystacks: [String: String]? = nil,
        artistSongIDs: Set<String>? = nil
    ) -> (entries: [SongCatalogEntry], isCrossCategoryFallback: Bool) {
        let queryTerms = normalizedSearchText(searchQuery)
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .split(whereSeparator: { $0.isWhitespace })
            .map(String.init)
        let hasQuery = !queryTerms.isEmpty

        func matchesQuery(_ entry: SongCatalogEntry) -> Bool {
            guard hasQuery else { return true }
            let haystack = searchHaystacks?[entry.id] ?? buildSearchHaystack(for: entry)
            for term in queryTerms where !haystack.contains(term) {
                return false
            }
            return true
        }

        let strict = entries.filter { entry in
            if let artistSongIDs, !artistSongIDs.contains(entry.id) { return false }
            if let category, entry.category != category {
                return false
            }
            if let difficulty, entry.difficulty != difficulty {
                return false
            }
            switch keyFilter {
            case .all:
                break
            case .natural:
                if entry.keySignature.sharps != 0 { return false }
            case .sharp:
                if entry.keySignature.sharps <= 0 { return false }
            case .flat:
                if entry.keySignature.sharps >= 0 { return false }
            }
            return matchesQuery(entry)
        }

        let hasOtherFilter = category != nil || difficulty != nil || keyFilter != .all || artistSongIDs != nil
        var resolved = strict
        var isFallback = false
        if hasQuery && strict.isEmpty && hasOtherFilter {
            let globalHits = entries.filter(matchesQuery)
            if !globalHits.isEmpty {
                resolved = globalHits
                isFallback = true
            }
        }

        let sorted = sortEntries(
            resolved,
            sortBy: sortBy,
            playCounts: playCounts,
            playSeconds: playSeconds,
            lastPlayedAt: lastPlayedAt,
            language: language
        )
        return (sorted, isFallback)
    }

    static func groupSections(
        _ sortedItems: [SongCatalogEntry],
        groupBy: HomeGroupBy,
        language: AppLanguage
    ) -> [HomeSectionGroup] {
        guard !sortedItems.isEmpty else { return [] }

        switch groupBy {
        case .none:
            return [
                HomeSectionGroup(
                    id: "all-unified",
                    title: "",
                    subtitle: nil,
                    entries: sortedItems
                )
            ]

        case .category:
            var map: [SongCategory: [SongCatalogEntry]] = [:]
            for item in sortedItems {
                map[item.category, default: []].append(item)
            }
            return SongCategory.allCases.compactMap { category in
                guard let entries = map[category], !entries.isEmpty else { return nil }
                return HomeSectionGroup(
                    id: "cat-\(category.rawValue)",
                    title: categoryTitle(category, language: language),
                    subtitle: categorySubtitle(category, language: language),
                    entries: entries
                )
            }

        case .difficulty:
            var map: [Int: [SongCatalogEntry]] = [:]
            for item in sortedItems {
                map[item.difficulty, default: []].append(item)
            }
            return map.keys.sorted().compactMap { grade in
                guard let entries = map[grade], !entries.isEmpty else { return nil }
                return HomeSectionGroup(
                    id: "diff-\(grade)",
                    title: language.text("ui.home.gradeLabel", ["grade": String(grade)]),
                    subtitle: difficultySubtitle(grade, language: language),
                    entries: entries
                )
            }

        case .key:
            let buckets: [(key: String, match: (Int) -> Bool)] = [
                ("natural", { $0 == 0 }), ("sharp", { $0 > 0 }), ("flat", { $0 < 0 })
            ]
            return buckets.compactMap { bucket in
                let matched = sortedItems.filter { bucket.match($0.keySignature.sharps) }
                guard !matched.isEmpty else { return nil }
                return HomeSectionGroup(
                    id: "key-\(bucket.key)",
                    title: language.text("catalog.keyGroup.\(bucket.key).title"),
                    subtitle: language.text("catalog.keyGroup.\(bucket.key).subtitle"),
                    entries: matched
                )
            }

        case .artist:
            return composerFacets(for: sortedItems, language: language).map { facet in
                HomeSectionGroup(id: "artist-\(facet.key)", title: facet.displayName, subtitle: nil,
                                 entries: sortedItems.filter { facet.songIDs.contains($0.id) })
            }
        }
    }

    static func categoryTitle(_ category: SongCategory, language: AppLanguage) -> String {
        language.text("catalog.categoryTitle.\(category.rawValue)")
    }

    static func categorySubtitle(_ category: SongCategory, language: AppLanguage) -> String {
        language.text("catalog.categorySubtitle.\(category.rawValue)")
    }

    static func difficultySubtitle(_ grade: Int, language: AppLanguage) -> String {
        language.text("catalog.gradeDescription.\(max(1, min(10, grade)))")
    }

}

final class PlaybackProgressTracker {
    private static let maxTickDeltaSec: Double = 1.5
    private static let periodicFlushSec: Double = 5.0
    private static let minFlushSec: Double = 0.25

    let songId: String
    private var totalDurationSec: Double
    private var sessionPlayedSec: Double = 0
    private var unflushedSec: Double = 0
    private var creditedInCycle: Bool = false
    private var lastTickSec: Double? = nil
    private var lastPlayheadSec: Double = 0
    private let onCommit: (Double, Bool) -> Void

    init(
        songId: String,
        totalDurationSec: Double,
        onCommit: @escaping (Double, Bool) -> Void
    ) {
        self.songId = songId
        self.totalDurationSec = (totalDurationSec.isFinite && totalDurationSec > 0) ? totalDurationSec : 0
        self.onCommit = onCommit
    }

    private var thresholdSec: Double {
        max(1.0, totalDurationSec * 0.5)
    }

    private func clampDt(nowSec: Double) -> Double {
        guard let lastTickSec, nowSec.isFinite else { return 0 }
        let raw = nowSec - lastTickSec
        guard raw.isFinite, raw > 0 else { return 0 }
        return min(Self.maxTickDeltaSec, raw)
    }

    private func flush(forceMin: Bool) {
        if !creditedInCycle && sessionPlayedSec >= thresholdSec {
            creditedInCycle = true
            let delta = unflushedSec
            unflushedSec = 0
            onCommit(delta, true)
            return
        }
        let minNeeded = forceMin ? Self.minFlushSec : Self.periodicFlushSec
        if unflushedSec >= minNeeded {
            let delta = unflushedSec
            unflushedSec = 0
            onCommit(delta, false)
        }
    }

    func tick(
        isPlaying: Bool,
        currentTimeSec: Double,
        totalDurationSec reportedTotalDurationSec: Double,
        nowSec: Double
    ) {
        if reportedTotalDurationSec.isFinite && reportedTotalDurationSec > 0 {
            totalDurationSec = reportedTotalDurationSec
        }
        let safePlayhead = currentTimeSec.isFinite ? max(0, currentTimeSec) : 0

        if isPlaying {
            if lastTickSec != nil {
                if lastPlayheadSec >= thresholdSec && totalDurationSec > 0 && safePlayhead < totalDurationSec * 0.15 {
                    sessionPlayedSec = 0
                    creditedInCycle = false
                }
                let dt = clampDt(nowSec: nowSec)
                sessionPlayedSec += dt
                unflushedSec += dt
                flush(forceMin: false)
            }
            lastTickSec = nowSec
            lastPlayheadSec = safePlayhead
        } else {
            if lastTickSec != nil {
                let dt = clampDt(nowSec: nowSec)
                sessionPlayedSec += dt
                unflushedSec += dt
                lastTickSec = nil
            }
            flush(forceMin: true)
            if totalDurationSec > 0 &&
                (safePlayhead >= totalDurationSec - 0.25 ||
                    (lastPlayheadSec >= thresholdSec && safePlayhead < totalDurationSec * 0.15)) {
                sessionPlayedSec = 0
                creditedInCycle = false
            }
            lastPlayheadSec = safePlayhead
        }
    }

    func finishCycle(nowSec: Double) {
        if lastTickSec != nil {
            let dt = clampDt(nowSec: nowSec)
            sessionPlayedSec += dt
            unflushedSec += dt
            lastTickSec = nil
        }
        flush(forceMin: true)
        sessionPlayedSec = 0
        creditedInCycle = false
        lastPlayheadSec = 0
    }

    func dispose(nowSec: Double) {
        if lastTickSec != nil {
            let dt = clampDt(nowSec: nowSec)
            sessionPlayedSec += dt
            unflushedSec += dt
            lastTickSec = nil
        }
        flush(forceMin: true)
    }
}
