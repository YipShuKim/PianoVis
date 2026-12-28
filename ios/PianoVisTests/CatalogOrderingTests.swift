import XCTest
@testable import PianoVis

final class CatalogOrderingTests: XCTestCase {
    private func makeEntry(
        id: String,
        category: SongCategory = .classical,
        titleZh: String,
        titleEn: String,
        composer: String = "Composer A",
        difficulty: Int = 3,
        sharps: Int = 0,
        popularityRank: Int = 10,
        popularityScore: Int = 50,
        bpm: Double = 120,
        totalBeats: Double = 64
    ) -> SongCatalogEntry {
        SongCatalogEntry(
            id: id,
            slug: id,
            titleZh: titleZh,
            titleEn: titleEn,
            composer: composer,
            composerEn: composer,
            artistZh: nil,
            category: category,
            difficulty: difficulty,
            difficultyLabel: "\(difficulty) 级",
            bpm: bpm,
            tempoMarking: "Moderato",
            timeSignature: TimeSignature(numerator: 4, denominator: 4),
            timeSignatureChanges: nil,
            keySignature: KeySignature(
                tonic: sharps == 0 ? "C" : (sharps > 0 ? "G" : "F"),
                mode: "major",
                sharps: sharps,
                labelZh: sharps == 0 ? "C 大调" : (sharps > 0 ? "G 大调" : "F 大调"),
                labelEn: sharps == 0 ? "C Major" : (sharps > 0 ? "G Major" : "F Major")
            ),
            pickupBeats: nil,
            totalBeats: totalBeats,
            noteCount: 100,
            description: "Test piece",
            descriptionEn: "Test piece",
            techniqueFocus: [],
            techniqueFocusEn: nil,
            accentColor: "#D4AF37",
            scoreFile: "\(id).json",
            popularityRank: popularityRank,
            popularityScore: popularityScore,
            names: nil,
            year: nil,
            eraOrStyle: nil,
            eraOrStyleEn: nil,
            detailedIntro: nil,
            detailedIntroEn: nil,
            practiceTips: nil,
            practiceTipsEn: nil
        )
    }

    func testComputeClickBoostMatchesWebFormula() {
        XCTAssertEqual(CatalogOrdering.computeClickBoost(0), 0)
        XCTAssertEqual(CatalogOrdering.computeClickBoost(-3), 0)
        XCTAssertEqual(CatalogOrdering.computeClickBoost(1), 22)
        XCTAssertEqual(CatalogOrdering.computeClickBoost(2), 37)
        XCTAssertEqual(CatalogOrdering.computeClickBoost(3), 48)
        XCTAssertEqual(CatalogOrdering.computeClickBoost(5), 67)
        XCTAssertEqual(CatalogOrdering.computeClickBoost(10), 102)
        XCTAssertEqual(CatalogOrdering.computeClickBoost(15), 120)
        XCTAssertEqual(CatalogOrdering.computeClickBoost(100), 120)
        XCTAssertEqual(CatalogOrdering.computeSecondsBoost(0), 0)
        XCTAssertGreaterThan(CatalogOrdering.computeSecondsBoost(10), 0)
        XCTAssertLessThanOrEqual(CatalogOrdering.computeSecondsBoost(300), 18)
        XCTAssertLessThan(CatalogOrdering.computeSecondsBoost(9999), CatalogOrdering.computeClickBoost(1))
        XCTAssertEqual(CatalogOrdering.computePlayBoost(count: 0, playedSeconds: 30), CatalogOrdering.computeSecondsBoost(30))
        XCTAssertEqual(CatalogOrdering.computePlayBoost(count: 1, playedSeconds: 30), CatalogOrdering.computeClickBoost(1))
    }

    func testPlaybackProgressTracker50PercentThresholdAndReplay() {
        var commits: [(delta: Double, inc: Bool)] = []
        let tracker = PlaybackProgressTracker(songId: "demo-song", totalDurationSec: 20) { delta, inc in
            commits.append((delta, inc))
        }
        // Play 6 seconds (<50% threshold of 10s): flushes seconds only, zero count increments.
        for t in 0...6 {
            tracker.tick(isPlaying: true, currentTimeSec: Double(t), totalDurationSec: 20, nowSec: Double(t))
        }
        tracker.tick(isPlaying: false, currentTimeSec: 6, totalDurationSec: 20, nowSec: 6)
        XCTAssertFalse(commits.contains(where: { $0.inc }))
        let secsBefore = commits.reduce(0.0) { $0 + $1.delta }
        XCTAssertGreaterThanOrEqual(secsBefore, 5.5)
        XCTAssertLessThanOrEqual(secsBefore, 6.5)

        // Resume and play 5 more seconds (total 11s >= 10s) -> credits count=1 once.
        for t in 10...15 {
            tracker.tick(isPlaying: true, currentTimeSec: Double(6 + t - 10), totalDurationSec: 20, nowSec: Double(t))
        }
        XCTAssertEqual(commits.filter(\.inc).count, 1)
        for t in 16...19 {
            tracker.tick(isPlaying: true, currentTimeSec: Double(11 + t - 15), totalDurationSec: 20, nowSec: Double(t))
        }
        XCTAssertEqual(commits.filter(\.inc).count, 1)

        // Finish cycle / replay >=50% -> credits count=2.
        tracker.finishCycle(nowSec: 19)
        for t in 30...41 {
            tracker.tick(isPlaying: true, currentTimeSec: Double(t - 30), totalDurationSec: 20, nowSec: Double(t))
        }
        XCTAssertEqual(commits.filter(\.inc).count, 2)

        // Paused seek-to-start (pause + scrub back to 0) resets cycle -> credits count=3.
        tracker.tick(isPlaying: false, currentTimeSec: 11, totalDurationSec: 20, nowSec: 41)
        tracker.tick(isPlaying: false, currentTimeSec: 0, totalDurationSec: 20, nowSec: 42)
        for t in 50...61 {
            tracker.tick(isPlaying: true, currentTimeSec: Double(t - 50), totalDurationSec: 20, nowSec: Double(t))
        }
        XCTAssertEqual(commits.filter(\.inc).count, 3)

        // Ordering: <50% songs rank by seconds; >=50% song ranks strictly above both.
        let sA = makeEntry(id: "a", titleZh: "A", titleEn: "A", popularityScore: 50)
        let sB = makeEntry(id: "b", titleZh: "B", titleEn: "B", popularityScore: 50)
        let sC = makeEntry(id: "c", titleZh: "C", titleEn: "C", popularityScore: 50)
        let ordered = CatalogOrdering.sortEntries(
            [sA, sB, sC],
            sortBy: .popular,
            playCounts: ["c": 1],
            playSeconds: ["a": 12, "b": 45, "c": 11],
            language: .english
        )
        XCTAssertEqual(ordered.map(\.id), ["c", "b", "a"])
    }

    func testUnifiedPopularSortRanksByScoreAndClickBoostAcrossCategories() {
        let furElise = makeEntry(
            id: "fur-elise",
            category: .classical,
            titleZh: "致爱丽丝",
            titleEn: "Fur Elise",
            difficulty: 4,
            popularityRank: 1,
            popularityScore: 100
        )
        let littleStar = makeEntry(
            id: "little-star",
            category: .beginner,
            titleZh: "小星星",
            titleEn: "Twinkle Little Star",
            difficulty: 1,
            popularityRank: 17,
            popularityScore: 97
        )
        let hiddenGem = makeEntry(
            id: "hidden-gem",
            category: .etude,
            titleZh: "冷门练习曲",
            titleEn: "Hidden Etude",
            difficulty: 5,
            popularityRank: 900,
            popularityScore: 45
        )

        // Without play counts, classical Fur Elise (100) precedes beginner Little Star (97).
        let unplayed = CatalogOrdering.sortEntries(
            [littleStar, hiddenGem, furElise],
            sortBy: .popular,
            playCounts: [:],
            language: .simplifiedChinese
        )
        XCTAssertEqual(unplayed.map(\.id), ["fur-elise", "little-star", "hidden-gem"])

        let sections = CatalogOrdering.groupSections(unplayed, groupBy: .none, language: .simplifiedChinese)
        XCTAssertEqual(sections.count, 1)
        XCTAssertEqual(sections[0].title, "")
        XCTAssertEqual(sections[0].entries.map(\.id), ["fur-elise", "little-star", "hidden-gem"])

        // Playing hiddenGem 5 times gives 45 + 67 = 112 > 100, promoting it to #1.
        let boosted = CatalogOrdering.sortEntries(
            [furElise, littleStar, hiddenGem],
            sortBy: .popular,
            playCounts: ["hidden-gem": 5],
            language: .simplifiedChinese
        )
        XCTAssertEqual(boosted.map(\.id), ["hidden-gem", "fur-elise", "little-star"])
    }

    func testPopularTieBreakingUsesPlayCountThenLastPlayedThenDifficultyThenTitle() {
        let a = makeEntry(id: "a", titleZh: "Alpha", titleEn: "Alpha", difficulty: 2, popularityScore: 72)
        let b = makeEntry(id: "b", titleZh: "Beta", titleEn: "Beta", difficulty: 2, popularityScore: 50)
        // Effective: a = 72 + 0 = 72, b = 50 + 22 = 72 -> b wins because playCount 1 > 0
        let res1 = CatalogOrdering.sortEntries(
            [a, b],
            sortBy: .popular,
            playCounts: ["b": 1],
            lastPlayedAt: ["b": 100],
            language: .english
        )
        XCTAssertEqual(res1.map(\.id), ["b", "a"])

        // Same effective score & playCount -> newer lastPlayedAt wins
        let c = makeEntry(id: "c", titleZh: "Gamma", titleEn: "Gamma", difficulty: 2, popularityScore: 50)
        let res2 = CatalogOrdering.sortEntries(
            [b, c],
            sortBy: .popular,
            playCounts: ["b": 1, "c": 1],
            lastPlayedAt: ["b": 100, "c": 200],
            language: .english
        )
        XCTAssertEqual(res2.map(\.id), ["c", "b"])
    }

    func testKeyAndArtistGroupingAndCrossCategorySearchFallback() {
        let cMaj = makeEntry(id: "c", category: .beginner, titleZh: "C 曲", titleEn: "C", composer: "Bach", sharps: 0, popularityScore: 80)
        let gMaj = makeEntry(id: "g", category: .classical, titleZh: "G 曲", titleEn: "G", composer: "Chopin", sharps: 1, popularityScore: 90)
        let fMaj = makeEntry(id: "f", category: .classical, titleZh: "F 曲", titleEn: "F", composer: "Chopin", sharps: -1, popularityScore: 85)
        let all = [cMaj, gMaj, fMaj]

        let keySections = CatalogOrdering.groupSections(all, groupBy: .key, language: .simplifiedChinese)
        XCTAssertEqual(keySections.map(\.id), ["key-natural", "key-sharp", "key-flat"])

        let artistSections = CatalogOrdering.groupSections(all, groupBy: .artist, language: .english)
        XCTAssertEqual(artistSections.map(\.title), ["Chopin", "Bach"])

        let fallback = CatalogOrdering.filterAndSortEntries(
            entries: all,
            category: .beginner,
            difficulty: nil,
            keyFilter: .all,
            searchQuery: "Chopin",
            sortBy: .popular,
            playCounts: [:],
            language: .english
        )
        XCTAssertTrue(fallback.isCrossCategoryFallback)
        XCTAssertEqual(fallback.entries.map(\.id), ["g", "f"])
    }

    @MainActor
    func testDefaultsUseUnifiedNoneGrouping() {
        let vm = AppViewModel()
        XCTAssertEqual(vm.groupBy, .none)
        XCTAssertEqual(PlaylistSourceInfo.defaultLibrary.groupBy, .none)
        XCTAssertEqual(PlaylistSourceInfo.importedMidi.groupBy, .none)
    }

    func testSearchAndSort1600SongsPerformanceUnderBudget() {
        var entries: [SongCatalogEntry] = []
        entries.reserveCapacity(1600)
        for i in 0..<1600 {
            let composer = (i % 5 == 0) ? "Chopin" : "Composer \(i % 40)"
            let titleZh = (i % 7 == 0) ? "月光练习曲 \(i)" : "测试乐曲 \(i)"
            entries.append(
                makeEntry(
                    id: "song-\(i)",
                    category: SongCategory.allCases[i % 3],
                    titleZh: titleZh,
                    titleEn: "\(composer) Piece \(i)",
                    composer: composer,
                    difficulty: (i % 10) + 1,
                    sharps: (i % 7) - 3,
                    popularityRank: i + 1,
                    popularityScore: 35 + (i % 66)
                )
            )
        }
        let haystacks = CatalogOrdering.buildSearchHaystacks(for: entries)
        let queries = [
            "c", "ch", "cho", "chop", "chopi", "chopin", "chopin 10",
            "月", "月光", "练习", "测试", "123", "", "g", "f", "c", "composer", "5", "月光 7", ""
        ]
        let start = CFAbsoluteTimeGetCurrent()
        var lastCount = 0
        for q in queries {
            let result = CatalogOrdering.filterAndSortEntries(
                entries: entries,
                category: nil,
                difficulty: nil,
                keyFilter: .all,
                searchQuery: q,
                sortBy: .popular,
                playCounts: [:],
                language: .simplifiedChinese,
                searchHaystacks: haystacks
            )
            lastCount = result.entries.count
        }
        let elapsed = CFAbsoluteTimeGetCurrent() - start
        XCTAssertEqual(lastCount, 1600)
        XCTAssertLessThan(elapsed, 0.5, "20 incremental searches across 1600 songs took \(elapsed)s (expected < 0.5s)")
    }

    @MainActor
    func testAppViewModelCachesFilteredSectionsAndUpdatesOnSearch() {
        let vm = AppViewModel()
        let initialCount = vm.filteredEntries.count
        XCTAssertGreaterThan(initialCount, 0)
        XCTAssertEqual(vm.groupedSections.count, 1)
        vm.searchQuery = "Chopin"
        XCTAssertLessThan(vm.filteredEntries.count, initialCount)
        XCTAssertGreaterThan(vm.filteredEntries.count, 0)
        XCTAssertEqual(vm.groupedSections.flatMap(\.entries).count, vm.filteredEntries.count)
        vm.resetFilters()
        XCTAssertEqual(vm.filteredEntries.count, initialCount)
    }
}
