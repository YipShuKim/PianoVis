import Foundation

enum PlayOrderMode: String, CaseIterable, Codable, Identifiable, Sendable {
    case listLoop = "list-loop"
    case singleLoop = "single-loop"
    case shuffle = "shuffle"

    static let storageKey = "pianovis.playOrderMode.v1"
    static let defaultMode: PlayOrderMode = .listLoop

    var id: String { rawValue }

    var next: PlayOrderMode {
        switch self {
        case .listLoop: return .singleLoop
        case .singleLoop: return .shuffle
        case .shuffle: return .listLoop
        }
    }

    var systemImage: String {
        switch self {
        case .listLoop: return "repeat"
        case .singleLoop: return "repeat.1"
        case .shuffle: return "shuffle"
        }
    }

    func label(language: AppLanguage) -> String {
        switch self {
        case .listLoop: return language.text("ui.playlist.modeListLoop")
        case .singleLoop: return language.text("ui.playlist.modeSingleLoop")
        case .shuffle: return language.text("ui.playlist.modeShuffle")
        }
    }

    static func load(from defaults: UserDefaults = .standard) -> PlayOrderMode {
        guard let raw = defaults.string(forKey: storageKey),
              let mode = PlayOrderMode(rawValue: raw) else {
            return defaultMode
        }
        return mode
    }

    func save(to defaults: UserDefaults = .standard) {
        defaults.set(rawValue, forKey: Self.storageKey)
    }
}

struct PlaylistSourceInfo: Equatable, Sendable {
    let category: SongCategory?
    let difficulty: Int?
    let keyFilter: HomeKeyFilter
    let sortBy: HomeSortBy
    let groupBy: HomeGroupBy
    let searchQuery: String
    let isImportedList: Bool
    var isFavoritesList: Bool = false
    var composerFilter: String? = nil
    var composerFilterEn: String? = nil
    var composerNames: [String: String] = [:]

    static let defaultLibrary = PlaylistSourceInfo(
        category: nil,
        difficulty: nil,
        keyFilter: .all,
        sortBy: .popular,
        groupBy: .none,
        searchQuery: "",
        isImportedList: false
    )

    static let importedMidi = PlaylistSourceInfo(
        category: nil,
        difficulty: nil,
        keyFilter: .all,
        sortBy: .popular,
        groupBy: .none,
        searchQuery: "",
        isImportedList: true
    )

    func formattedLabel(language: AppLanguage) -> String {
        if isImportedList { return language.text("playlist.source.imported") }

        let composer = composerNames[language.rawValue]
            ?? (language == .simplifiedChinese ? composerFilter : composerFilterEn ?? composerFilter)
        var parts: [String] = []
        if isFavoritesList {
            parts.append(language.text("playlist.source.favorites"))
            if let composer { parts.append(composer) }
        } else if let category {
            parts.append(category.shortLabel(language: language))
            if let composer { parts.append(composer) }
        } else if let composer {
            parts.append(language.text("playlist.source.composer", ["composer": composer]))
        } else {
            parts.append(language.text("playlist.category.all"))
        }

        if let difficulty { parts.append(language.text("ui.home.gradeLabel", ["grade": String(difficulty)])) }
        if keyFilter != .all { parts.append(keyFilter.label(language: language)) }
        let trimmedQuery = searchQuery.trimmingCharacters(in: .whitespacesAndNewlines)
        if !trimmedQuery.isEmpty && ((language.isChinese || language == .japanese) || !Self.containsCJK(trimmedQuery)) {
            parts.append(language.text("playlist.source.search", ["query": trimmedQuery]))
        }
        if groupBy != .none { parts.append(groupBy.label(language: language)) }
        if sortBy != .popular { parts.append(sortBy.label(language: language)) }
        return parts.joined(separator: " · ")
    }

    static func containsCJK(_ text: String) -> Bool {
        for scalar in text.unicodeScalars {
            let v = scalar.value
            if (0x4E00...0x9FFF).contains(v)
                || (0x3000...0x303F).contains(v)
                || (0xFF00...0xFFEF).contains(v) {
                return true
            }
        }
        return false
    }
}

struct PlaylistState: Equatable, Sendable {
    let baseEntries: [SongCatalogEntry]
    let orderedEntries: [SongCatalogEntry]
    let currentIndex: Int
    let mode: PlayOrderMode
    let source: PlaylistSourceInfo

    static let empty = PlaylistState(
        baseEntries: [],
        orderedEntries: [],
        currentIndex: -1,
        mode: .defaultMode,
        source: .defaultLibrary
    )

    var totalCount: Int {
        orderedEntries.count
    }

    var displayPosition: Int {
        guard !orderedEntries.isEmpty else { return 0 }
        let safe = max(0, min(orderedEntries.count - 1, currentIndex))
        return safe + 1
    }

    var canStep: Bool {
        orderedEntries.count > 1
    }

    var currentEntry: SongCatalogEntry? {
        guard currentIndex >= 0 && currentIndex < orderedEntries.count else { return nil }
        return orderedEntries[currentIndex]
    }

    var nextQueueIndex: Int {
        let len = orderedEntries.count
        guard len > 1, mode != .singleLoop else { return -1 }
        let safeIdx = (currentIndex >= 0 && currentIndex < len) ? currentIndex : 0
        return (safeIdx + 1) % len
    }

    func nextEntry(manual: Bool = false) -> SongCatalogEntry? {
        let len = orderedEntries.count
        guard len > 0 else { return nil }
        if len == 1 { return orderedEntries[0] }
        let safeIdx = (currentIndex >= 0 && currentIndex < len) ? currentIndex : 0
        if mode == .singleLoop && !manual {
            return orderedEntries[safeIdx]
        }
        return orderedEntries[(safeIdx + 1) % len]
    }

    var prevEntry: SongCatalogEntry? {
        let len = orderedEntries.count
        guard len > 0 else { return nil }
        if len == 1 { return orderedEntries[0] }
        let safeIdx = (currentIndex >= 0 && currentIndex < len) ? currentIndex : 0
        return orderedEntries[(safeIdx - 1 + len) % len]
    }
}

enum PlaylistStepAction: Equatable, Sendable {
    case switchTrack
    case replay
    case none
}

struct PlaylistStepResult: Equatable, Sendable {
    let action: PlaylistStepAction
    let nextState: PlaylistState
    let targetEntry: SongCatalogEntry?
}

enum PlaylistQueueEngine {
    /// Fisher-Yates shuffle pinning `anchorId` (when present) at index 0.
    static func buildShuffledQueue(
        baseEntries: [SongCatalogEntry],
        anchorId: String?,
        rng: () -> Double = { Double.random(in: 0..<1) }
    ) -> [SongCatalogEntry] {
        guard baseEntries.count > 1 else {
            return baseEntries
        }

        var anchor: SongCatalogEntry?
        var rest: [SongCatalogEntry] = []
        rest.reserveCapacity(baseEntries.count)

        for entry in baseEntries {
            if anchor == nil, let anchorId, entry.id == anchorId {
                anchor = entry
            } else {
                rest.append(entry)
            }
        }

        if rest.count > 1 {
            for i in stride(from: rest.count - 1, through: 1, by: -1) {
                let sample = max(0.0, min(0.999999999, rng()))
                let j = Int(floor(sample * Double(i + 1)))
                rest.swapAt(i, j)
            }
        }

        if let anchor {
            return [anchor] + rest
        }
        return rest
    }

    static func create(
        baseEntries: [SongCatalogEntry],
        currentId: String?,
        mode: PlayOrderMode,
        source: PlaylistSourceInfo,
        rng: () -> Double = { Double.random(in: 0..<1) }
    ) -> PlaylistState {
        guard !baseEntries.isEmpty else {
            return PlaylistState(
                baseEntries: [],
                orderedEntries: [],
                currentIndex: -1,
                mode: mode,
                source: source
            )
        }

        if mode == .shuffle {
            let anchorId: String
            if let currentId, baseEntries.contains(where: { $0.id == currentId }) {
                anchorId = currentId
            } else {
                anchorId = baseEntries[0].id
            }
            return PlaylistState(
                baseEntries: baseEntries,
                orderedEntries: buildShuffledQueue(baseEntries: baseEntries, anchorId: anchorId, rng: rng),
                currentIndex: 0,
                mode: mode,
                source: source
            )
        }

        let foundIndex = currentId.flatMap { target in baseEntries.firstIndex(where: { $0.id == target }) } ?? 0
        return PlaylistState(
            baseEntries: baseEntries,
            orderedEntries: baseEntries,
            currentIndex: foundIndex,
            mode: mode,
            source: source
        )
    }

    static func setMode(
        _ state: PlaylistState,
        to nextMode: PlayOrderMode,
        rng: () -> Double = { Double.random(in: 0..<1) }
    ) -> PlaylistState {
        guard !state.baseEntries.isEmpty else {
            return PlaylistState(
                baseEntries: [],
                orderedEntries: [],
                currentIndex: -1,
                mode: nextMode,
                source: state.source
            )
        }

        let currentId = state.currentEntry?.id ?? state.baseEntries[0].id

        if nextMode == .shuffle {
            if state.mode == .shuffle {
                return state
            }
            return PlaylistState(
                baseEntries: state.baseEntries,
                orderedEntries: buildShuffledQueue(baseEntries: state.baseEntries, anchorId: currentId, rng: rng),
                currentIndex: 0,
                mode: .shuffle,
                source: state.source
            )
        }

        let naturalIndex = state.baseEntries.firstIndex(where: { $0.id == currentId }) ?? 0
        return PlaylistState(
            baseEntries: state.baseEntries,
            orderedEntries: state.baseEntries,
            currentIndex: naturalIndex,
            mode: nextMode,
            source: state.source
        )
    }

    static func reshuffle(
        _ state: PlaylistState,
        rng: () -> Double = { Double.random(in: 0..<1) }
    ) -> PlaylistState {
        guard !state.baseEntries.isEmpty else { return state }
        let anchorId = state.currentEntry?.id ?? state.baseEntries[0].id
        return PlaylistState(
            baseEntries: state.baseEntries,
            orderedEntries: buildShuffledQueue(baseEntries: state.baseEntries, anchorId: anchorId, rng: rng),
            currentIndex: 0,
            mode: .shuffle,
            source: state.source
        )
    }

    static func stepNext(
        _ state: PlaylistState,
        manual: Bool = false
    ) -> PlaylistStepResult {
        let len = state.orderedEntries.count
        guard len > 0 else {
            return PlaylistStepResult(action: .none, nextState: state, targetEntry: nil)
        }
        if len == 1 {
            let only = state.orderedEntries[0]
            let next = state.currentIndex == 0
                ? state
                : PlaylistState(
                    baseEntries: state.baseEntries,
                    orderedEntries: state.orderedEntries,
                    currentIndex: 0,
                    mode: state.mode,
                    source: state.source
                )
            return PlaylistStepResult(action: .replay, nextState: next, targetEntry: only)
        }
        let safeIdx = (state.currentIndex >= 0 && state.currentIndex < len) ? state.currentIndex : 0
        if state.mode == .singleLoop && !manual {
            let next = state.currentIndex == safeIdx
                ? state
                : PlaylistState(
                    baseEntries: state.baseEntries,
                    orderedEntries: state.orderedEntries,
                    currentIndex: safeIdx,
                    mode: state.mode,
                    source: state.source
                )
            return PlaylistStepResult(action: .replay, nextState: next, targetEntry: state.orderedEntries[safeIdx])
        }
        let nextIdx = (safeIdx + 1) % len
        let next = PlaylistState(
            baseEntries: state.baseEntries,
            orderedEntries: state.orderedEntries,
            currentIndex: nextIdx,
            mode: state.mode,
            source: state.source
        )
        return PlaylistStepResult(action: .switchTrack, nextState: next, targetEntry: state.orderedEntries[nextIdx])
    }

    static func stepPrev(_ state: PlaylistState) -> PlaylistStepResult {
        let len = state.orderedEntries.count
        guard len > 0 else {
            return PlaylistStepResult(action: .none, nextState: state, targetEntry: nil)
        }
        if len == 1 {
            let only = state.orderedEntries[0]
            let next = state.currentIndex == 0
                ? state
                : PlaylistState(
                    baseEntries: state.baseEntries,
                    orderedEntries: state.orderedEntries,
                    currentIndex: 0,
                    mode: state.mode,
                    source: state.source
                )
            return PlaylistStepResult(action: .replay, nextState: next, targetEntry: only)
        }
        let safeIdx = (state.currentIndex >= 0 && state.currentIndex < len) ? state.currentIndex : 0
        let prevIdx = (safeIdx - 1 + len) % len
        let next = PlaylistState(
            baseEntries: state.baseEntries,
            orderedEntries: state.orderedEntries,
            currentIndex: prevIdx,
            mode: state.mode,
            source: state.source
        )
        return PlaylistStepResult(action: .switchTrack, nextState: next, targetEntry: state.orderedEntries[prevIdx])
    }

    static func jump(in state: PlaylistState, to index: Int) -> PlaylistStepResult {
        let len = state.orderedEntries.count
        guard len > 0, index >= 0, index < len else {
            return PlaylistStepResult(action: .none, nextState: state, targetEntry: nil)
        }
        let target = state.orderedEntries[index]
        if index == state.currentIndex {
            return PlaylistStepResult(action: .replay, nextState: state, targetEntry: target)
        }
        let next = PlaylistState(
            baseEntries: state.baseEntries,
            orderedEntries: state.orderedEntries,
            currentIndex: index,
            mode: state.mode,
            source: state.source
        )
        return PlaylistStepResult(action: .switchTrack, nextState: next, targetEntry: target)
    }
}
