import Combine
import Foundation

public enum CatalogSortOrder: String, CaseIterable, Hashable, Sendable {
    case popular
    case difficultyAsc
    case difficultyDesc
    case durationAsc
    case durationDesc
    case titleAsc
    case mostPlayed
}

public final class CatalogStore: ObservableObject {
    public static let shared = CatalogStore()

    @Published public private(set) var entries: [SongCatalogEntry] = []
    @Published public private(set) var libraryInfo: LibraryInfo? = nil
    @Published public private(set) var isLoaded: Bool = false
    @Published public private(set) var loadError: String? = nil

    private var entriesById: [String: SongCatalogEntry] = [:]
    private var entriesBySlug: [String: SongCatalogEntry] = [:]
    private var countsByCategory: [SongCategory: Int] = [:]
    private var previewPack: SongPreviewPack? = nil
    private var uniqueKeySignatures: [KeySignature] = []
    private var searchHaystackById: [String: String] = [:]

    public init(autoLoad: Bool = true) {
        if autoLoad {
            loadIfNeeded()
        }
    }

    public static func nativeDataRootURL() -> URL? {
        if let url = Bundle.main.url(forResource: "NativeData", withExtension: nil) {
            return url
        }
        let fallback = Bundle.main.bundleURL.appendingPathComponent("NativeData", isDirectory: true)
        if FileManager.default.fileExists(atPath: fallback.path) {
            return fallback
        }
        return nil
    }

    public func loadIfNeeded() {
        guard !isLoaded else { return }
        let database = SongDatabase.shared

        do {
            let decoded = try database.loadAllCatalogEntries()
            installEntries(decoded)
        } catch {
            loadError = "Failed to load catalog from pianovis.sqlite: \(error.localizedDescription)"
            return
        }

        libraryInfo = try? database.loadLibraryInfo()
        previewPack = nil
        loadError = nil
        isLoaded = true
    }

    public func reload() {
        isLoaded = false
        entries = []
        entriesById = [:]
        entriesBySlug = [:]
        countsByCategory = [:]
        previewPack = nil
        uniqueKeySignatures = []
        searchHaystackById = [:]
        libraryInfo = nil
        loadError = nil
        loadIfNeeded()
    }

    private func installEntries(_ decoded: [SongCatalogEntry]) {
        entries = decoded

        var byId: [String: SongCatalogEntry] = [:]
        byId.reserveCapacity(decoded.count)
        var bySlug: [String: SongCatalogEntry] = [:]
        bySlug.reserveCapacity(decoded.count)
        var counts: [SongCategory: Int] = [:]
        var seenKeys: Set<String> = []
        var keysList: [KeySignature] = []
        var haystacks: [String: String] = [:]
        haystacks.reserveCapacity(decoded.count)

        for item in decoded {
            byId[item.id] = item
            if let slug = item.slug, !slug.isEmpty {
                bySlug[slug] = item
            }
            counts[item.category, default: 0] += 1

            let keyId = item.keySignature.keyId
            if !seenKeys.contains(keyId) {
                seenKeys.insert(keyId)
                keysList.append(item.keySignature)
            }

            var tokens: [String] = [
                item.id,
                item.titleZh,
                item.titleEn,
                item.composer,
                item.composerEn ?? "",
                item.artistZh ?? "",
                item.keySignature.labelZh,
                item.keySignature.labelEn,
                item.eraOrStyle ?? "",
                item.eraOrStyleEn ?? ""
            ]
            if let names = item.names {
                if let popular = names.popular { tokens.append(contentsOf: popular) }
                if let offZh = names.officialZh { tokens.append(offZh) }
                if let offEn = names.officialEn { tokens.append(offEn) }
                if let orig = names.original { tokens.append(orig) }
                if let opus = names.catalogOpus { tokens.append(opus) }
            }
            haystacks[item.id] = tokens.joined(separator: " ").lowercased()
        }

        keysList.sort { lhs, rhs in
            if abs(lhs.sharps) != abs(rhs.sharps) {
                return abs(lhs.sharps) < abs(rhs.sharps)
            }
            if lhs.sharps != rhs.sharps {
                return lhs.sharps > rhs.sharps
            }
            if lhs.mode != rhs.mode {
                return lhs.mode < rhs.mode
            }
            return lhs.tonic < rhs.tonic
        }

        entriesById = byId
        entriesBySlug = bySlug
        countsByCategory = counts
        uniqueKeySignatures = keysList
        searchHaystackById = haystacks
    }

    // MARK: - O(1) Lookups

    public func entry(for songId: String) -> SongCatalogEntry? {
        loadIfNeeded()
        return entriesById[songId] ?? entriesBySlug[songId]
    }

    public func entry(forSlug slug: String) -> SongCatalogEntry? {
        loadIfNeeded()
        return entriesBySlug[slug] ?? entriesById[slug]
    }

    public func preview(for songId: String) -> SongPreview? {
        if ImportedSongStore.isImportedSongId(songId) {
            return ImportedSongStore.shared.preview(for: songId)
        }
        loadIfNeeded()
        if let dbPreview = SongDatabase.shared.loadPreview(songId: songId) {
            return dbPreview
        }
        return previewPack?.preview(for: songId)
    }

    public var totalCount: Int {
        loadIfNeeded()
        return entries.count
    }

    public var categoryCounts: [SongCategory: Int] {
        loadIfNeeded()
        return countsByCategory
    }

    public func count(for category: SongCategory?) -> Int {
        loadIfNeeded()
        guard let category else { return entries.count }
        return countsByCategory[category] ?? 0
    }

    public var allKeySignatures: [KeySignature] {
        loadIfNeeded()
        return uniqueKeySignatures
    }

    // MARK: - Search, Filter & Sort

    public func filteredEntries(
        category: SongCategory? = nil,
        searchText: String = "",
        difficulty: Int? = nil,
        keyId: String? = nil,
        composer: String? = nil,
        sort: CatalogSortOrder = .popular,
        isEnglish: Bool = false,
        playCounts: [String: Int] = [:],
        playSeconds: [String: Double] = [:]
    ) -> [SongCatalogEntry] {
        loadIfNeeded()
        let queryTerms = searchText
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .lowercased()
            .split(whereSeparator: { $0.isWhitespace })
            .map(String.init)

        let filtered = entries.filter { item in
            if let category, item.category != category {
                return false
            }
            if let difficulty, item.difficulty != difficulty {
                return false
            }
            if let keyId, !keyId.isEmpty, item.keySignature.keyId != keyId {
                return false
            }
            if let composer, !composer.isEmpty {
                let matchesArtist = item.artistZh == composer
                    || item.composer == composer
                    || item.composerEn == composer
                if !matchesArtist {
                    return false
                }
            }
            if !queryTerms.isEmpty {
                let haystack = searchHaystackById[item.id] ?? ""
                for term in queryTerms where !haystack.contains(term) {
                    return false
                }
            }
            return true
        }

        switch sort {
        case .popular:
            return filtered.sorted { lhs, rhs in
                let leftPlays = playCounts[lhs.id] ?? 0
                let rightPlays = playCounts[rhs.id] ?? 0
                let leftSecs = playSeconds[lhs.id] ?? 0
                let rightSecs = playSeconds[rhs.id] ?? 0
                let effDiff = CatalogOrdering.effectivePopularity(for: rhs, playCount: rightPlays, playedSeconds: rightSecs)
                    - CatalogOrdering.effectivePopularity(for: lhs, playCount: leftPlays, playedSeconds: leftSecs)
                if effDiff != 0 { return effDiff < 0 }
                if leftPlays != rightPlays { return leftPlays > rightPlays }
                if abs(leftSecs - rightSecs) > 0.001 { return leftSecs > rightSecs }
                if lhs.difficulty != rhs.difficulty { return lhs.difficulty < rhs.difficulty }
                return lhs.displayTitle(isEnglish: isEnglish)
                    .localizedCaseInsensitiveCompare(rhs.displayTitle(isEnglish: isEnglish)) == .orderedAscending
            }
        case .difficultyAsc:
            return filtered.sorted { lhs, rhs in
                if lhs.difficulty != rhs.difficulty {
                    return lhs.difficulty < rhs.difficulty
                }
                return lhs.popularityRank < rhs.popularityRank
            }
        case .difficultyDesc:
            return filtered.sorted { lhs, rhs in
                if lhs.difficulty != rhs.difficulty {
                    return lhs.difficulty > rhs.difficulty
                }
                return lhs.popularityRank < rhs.popularityRank
            }
        case .durationAsc:
            return filtered.sorted { lhs, rhs in
                if lhs.displayDurationSec != rhs.displayDurationSec {
                    return lhs.displayDurationSec < rhs.displayDurationSec
                }
                return lhs.popularityRank < rhs.popularityRank
            }
        case .durationDesc:
            return filtered.sorted { lhs, rhs in
                if lhs.displayDurationSec != rhs.displayDurationSec {
                    return lhs.displayDurationSec > rhs.displayDurationSec
                }
                return lhs.popularityRank < rhs.popularityRank
            }
        case .titleAsc:
            return filtered.sorted { lhs, rhs in
                lhs.displayTitle(isEnglish: isEnglish)
                    .localizedCaseInsensitiveCompare(rhs.displayTitle(isEnglish: isEnglish)) == .orderedAscending
            }
        case .mostPlayed:
            return filtered.sorted { lhs, rhs in
                let leftPlays = playCounts[lhs.id] ?? 0
                let rightPlays = playCounts[rhs.id] ?? 0
                if leftPlays != rightPlays {
                    return leftPlays > rightPlays
                }
                return lhs.popularityRank < rhs.popularityRank
            }
        }
    }
}
