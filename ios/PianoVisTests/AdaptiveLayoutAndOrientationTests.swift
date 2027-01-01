import SwiftUI
import UIKit
import XCTest
@testable import PianoVis

final class AdaptiveLayoutAndOrientationTests: XCTestCase {
    private struct PostureFixture {
        let name: String
        let metrics: AdaptiveLayoutMetrics
        let stageHeight: CGFloat
    }

    private func allFivePostures() -> [PostureFixture] {
        [
            PostureFixture(
                name: "Compact iPhone Portrait",
                metrics: AdaptiveLayoutMetrics(
                    size: CGSize(width: 393, height: 852),
                    safeAreaInsets: EdgeInsets(top: 59, leading: 0, bottom: 34, trailing: 0),
                    horizontalSizeClass: .compact,
                    verticalSizeClass: .regular
                ),
                stageHeight: 700
            ),
            PostureFixture(
                name: "Compact iPhone Landscape",
                metrics: AdaptiveLayoutMetrics(
                    size: CGSize(width: 852, height: 393),
                    safeAreaInsets: EdgeInsets(top: 0, leading: 59, bottom: 21, trailing: 59),
                    horizontalSizeClass: .compact,
                    verticalSizeClass: .compact
                ),
                stageHeight: 330
            ),
            PostureFixture(
                name: "iPhone Duo Folded Portrait",
                metrics: AdaptiveLayoutMetrics(
                    size: CGSize(width: 466, height: 678),
                    safeAreaInsets: EdgeInsets(top: 0, leading: 0, bottom: 21, trailing: 0),
                    horizontalSizeClass: .compact,
                    verticalSizeClass: .regular
                ),
                stageHeight: 560
            ),
            PostureFixture(
                name: "iPhone Duo Unfolded Landscape",
                metrics: AdaptiveLayoutMetrics(
                    size: CGSize(width: 951, height: 669),
                    safeAreaInsets: EdgeInsets(top: 0, leading: 0, bottom: 21, trailing: 0),
                    horizontalSizeClass: .regular,
                    verticalSizeClass: .regular
                ),
                stageHeight: 560
            ),
            PostureFixture(
                name: "iPad 13-inch Landscape",
                metrics: AdaptiveLayoutMetrics(
                    size: CGSize(width: 1366, height: 1024),
                    safeAreaInsets: EdgeInsets(top: 24, leading: 0, bottom: 20, trailing: 0),
                    horizontalSizeClass: .regular,
                    verticalSizeClass: .regular
                ),
                stageHeight: 880
            ),
        ]
    }

    // MARK: - Exhaustive 5-Posture Assertions

    func testSideCutoutRequiresMoreThanEightPointsDifference() {
        for difference in [CGFloat(0), 8, 8.5] {
            for rightSide in [false, true] {
                let metrics = AdaptiveLayoutMetrics(
                    size: CGSize(width: 867, height: 635),
                    safeAreaInsets: EdgeInsets(
                        top: 0, leading: rightSide ? 12 : 12 + difference,
                        bottom: 34, trailing: rightSide ? 12 + difference : 12
                    ),
                    interfaceIdiom: .phone
                )
                let asymmetric = difference > 8
                XCTAssertEqual(metrics.hasRightCutout, asymmetric && rightSide)
                XCTAssertEqual(metrics.hasLeftCutout, asymmetric && !rightSide)
                XCTAssertEqual(metrics.isAsymmetricSideCutout, asymmetric)
                XCTAssertEqual(metrics.usesDuoVerticalToolbar, asymmetric)
            }
        }
    }

    func testDuoFoldedAndExpandedSideRailGeometry() {
        // 沿用现有布局用例的尺寸，补充左右安全区组合；这些输入不代表本次模拟器实测。
        for size in [CGSize(width: 466, height: 678), CGSize(width: 382, height: 644),
                     CGSize(width: 951, height: 669), CGSize(width: 867, height: 635),
                     CGSize(width: 585, height: 917)] {
            for rightSide in [false, true] {
                let metrics = AdaptiveLayoutMetrics(
                    size: size,
                    safeAreaInsets: EdgeInsets(
                        top: 0, leading: rightSide ? 0 : 84,
                        bottom: 34, trailing: rightSide ? 84 : 0
                    ),
                    horizontalSizeClass: size.width < 560 ? .compact : .regular,
                    verticalSizeClass: .regular,
                    interfaceIdiom: .phone
                )
                XCTAssertTrue(metrics.usesDuoVerticalToolbar, "侧边竖栏输入：\(size)")
                XCTAssertEqual(metrics.hasRightCutout, rightSide)
                XCTAssertEqual(metrics.hasLeftCutout, !rightSide)
                XCTAssertTrue(metrics.isAsymmetricSideCutout)
            }
            let withoutSideRail = AdaptiveLayoutMetrics(size: size, interfaceIdiom: .phone)
            XCTAssertFalse(withoutSideRail.usesDuoVerticalToolbar)
            XCTAssertFalse(withoutSideRail.isAsymmetricSideCutout)
        }
    }

    func testCatalogStartsBelowEitherSideOfDuoStatusBar() {
        for (width, height, bar) in [(382.0, 644.0, 174.0), (867.0, 635.0, 124.0)] {
            for left in [false, true] {
                for top in [0.0, 82.0] {
                    let metrics = AdaptiveLayoutMetrics(
                        size: CGSize(width: width, height: height - top),
                        safeAreaInsets: EdgeInsets(top: top, leading: left ? 84 : 0,
                                                   bottom: 34, trailing: left ? 0 : 84),
                        interfaceIdiom: .phone
                    )
                    let region = metrics.duoCatalogViewport(corner: CGSize(width: 84, height: bar))
                    XCTAssertEqual(region?.expandedEdge, left ? .leading : .trailing)
                    XCTAssertEqual(region?.minimumHeaderHeight, bar - top)
                    XCTAssertNil(metrics.duoCatalogViewport(corner: CGSize(width: 55, height: 55)))
                }
            }
        }
    }

    func testUnfoldedPortraitKeepsTopStatusBarInset() {
        let metrics = AdaptiveLayoutMetrics(
            size: CGSize(width: 669, height: 835),
            safeAreaInsets: EdgeInsets(top: 82, leading: 0, bottom: 34, trailing: 0),
            interfaceIdiom: .phone
        )
        let viewport = metrics.duoCatalogViewport(corner: CGSize(width: 144, height: 82))
        XCTAssertEqual(viewport?.expandedEdge, [])
        XCTAssertEqual(viewport?.minimumHeaderHeight, 0)
    }

    func testOrdinaryIPhonePortraitAndLandscapeNeverUseVerticalToolbar() {
        let portrait = AdaptiveLayoutMetrics(
            size: CGSize(width: 393, height: 852),
            safeAreaInsets: EdgeInsets(top: 59, leading: 0, bottom: 34, trailing: 0),
            interfaceIdiom: .phone
        )
        XCTAssertFalse(portrait.usesDuoVerticalToolbar)
        XCTAssertFalse(portrait.hasRightCutout)
        XCTAssertFalse(portrait.hasLeftCutout)
        XCTAssertFalse(portrait.isAsymmetricSideCutout)

        for height in [CGFloat(320), 393, 432, 519.9] {
            for sides in [(59.0, 59.0), (59.0, 0.0), (0.0, 59.0), (0.0, 84.0)] {
                let metrics = AdaptiveLayoutMetrics(
                    size: CGSize(width: 852, height: height),
                    safeAreaInsets: EdgeInsets(top: 0, leading: sides.0, bottom: 21, trailing: sides.1),
                    horizontalSizeClass: .compact,
                    verticalSizeClass: .compact,
                    interfaceIdiom: .phone
                )
                XCTAssertEqual(metrics.layoutClass, .compactLandscape)
                XCTAssertFalse(metrics.usesDuoVerticalToolbar)
                XCTAssertNil(metrics.duoCatalogViewport(corner: CGSize(width: 84, height: 174)))
                XCTAssertEqual(metrics.hasLeftCutout, sides.0 > sides.1 + 8)
                XCTAssertEqual(metrics.hasRightCutout, sides.1 > sides.0 + 8)
                XCTAssertEqual(metrics.isAsymmetricSideCutout, abs(sides.0 - sides.1) > 8)
            }
        }
    }

    func testIPadNeverUsesDuoVerticalToolbarIncludingNarrowWindows() {
        for size in [CGSize(width: 1366, height: 1024), CGSize(width: 867, height: 635),
                     CGSize(width: 382, height: 644)] {
            for sides in [(0.0, 0.0), (0.0, 84.0), (84.0, 0.0)] {
                let metrics = AdaptiveLayoutMetrics(
                    size: size,
                    safeAreaInsets: EdgeInsets(top: 0, leading: sides.0, bottom: 20, trailing: sides.1),
                    horizontalSizeClass: .regular,
                    verticalSizeClass: .regular,
                    interfaceIdiom: .pad
                )
                XCTAssertFalse(metrics.usesDuoVerticalToolbar)
                XCTAssertNil(metrics.duoCatalogViewport(corner: CGSize(width: 84, height: 174)))
                XCTAssertEqual(metrics.hasLeftCutout, sides.0 > sides.1 + 8)
                XCTAssertEqual(metrics.hasRightCutout, sides.1 > sides.0 + 8)
                XCTAssertEqual(metrics.isAsymmetricSideCutout, abs(sides.0 - sides.1) > 8)
            }
        }
    }

    func testTopCutoutDoesNotEnableDuoVerticalToolbar() {
        let metrics = AdaptiveLayoutMetrics(
            size: CGSize(width: 393, height: 852),
            safeAreaInsets: EdgeInsets(top: 59, leading: 0, bottom: 34, trailing: 20),
            interfaceIdiom: .phone
        )
        XCTAssertTrue(metrics.hasRightCutout)
        XCTAssertFalse(metrics.usesDuoVerticalToolbar)
    }

    func testVerticalToolbarHeightBoundary() {
        for height in [CGFloat(519.9), 520] {
            let metrics = AdaptiveLayoutMetrics(
                size: CGSize(width: 852, height: height),
                safeAreaInsets: EdgeInsets(top: 0, leading: 0, bottom: 34, trailing: 84),
                interfaceIdiom: .phone
            )
            XCTAssertEqual(metrics.usesDuoVerticalToolbar, height >= 520)
        }
    }

    func testCompactIPhonePortraitPosture() {
        let metrics = AdaptiveLayoutMetrics(
            size: CGSize(width: 393, height: 852),
            safeAreaInsets: EdgeInsets(top: 59, leading: 0, bottom: 34, trailing: 0),
            horizontalSizeClass: .compact,
            verticalSizeClass: .regular
        )

        XCTAssertEqual(metrics.layoutClass, .compactPortrait)
        XCTAssertTrue(metrics.isCompactWidth)
        XCTAssertFalse(metrics.isCompactHeight)
        XCTAssertFalse(metrics.isLandscape)
        XCTAssertFalse(metrics.isWide)
        XCTAssertFalse(metrics.isDuoInnerExpanded)
        XCTAssertFalse(metrics.isDuoInnerLandscape)
        XCTAssertFalse(metrics.isWideSingleRowConsole)
        XCTAssertEqual(metrics.homeColumnCount, 1)
        XCTAssertFalse(metrics.needsTopBreathingSpace)
        XCTAssertEqual(metrics.topHudExtraPadding, 0)
        XCTAssertEqual(metrics.controlBarBottomPadding, 22)
        XCTAssertEqual(metrics.waveformHeight, 24)
    }

    func testCompactIPhoneLandscapePosture() {
        let metrics = AdaptiveLayoutMetrics(
            size: CGSize(width: 852, height: 393),
            safeAreaInsets: EdgeInsets(top: 0, leading: 59, bottom: 21, trailing: 59),
            horizontalSizeClass: .compact,
            verticalSizeClass: .compact
        )

        XCTAssertEqual(metrics.layoutClass, .compactLandscape)
        XCTAssertTrue(metrics.isCompactHeight)
        XCTAssertTrue(metrics.isLandscape)
        XCTAssertFalse(metrics.isWide)
        XCTAssertFalse(metrics.isDuoInnerLandscape)
        XCTAssertTrue(metrics.isExpandedTwoRowConsole)
        XCTAssertFalse(metrics.isWideSingleRowConsole)
        XCTAssertEqual(metrics.homeColumnCount, 3)
        XCTAssertTrue(metrics.needsTopBreathingSpace)
        XCTAssertGreaterThan(metrics.topHudExtraPadding, 0)
        XCTAssertEqual(metrics.hudLeadingPadding, 10)
        XCTAssertEqual(metrics.hudTrailingPadding, 10)
        XCTAssertEqual(metrics.controlBarBottomPadding, 18)
        XCTAssertEqual(metrics.waveformHeight, 20)
        XCTAssertEqual(metrics.sheetPaneHeight(forStageHeight: 246), 112, accuracy: 0.5)
    }

    func testIPhoneDuoFoldedPortraitPosture() {
        let metrics = AdaptiveLayoutMetrics(
            size: CGSize(width: 466, height: 678),
            safeAreaInsets: EdgeInsets(top: 0, leading: 0, bottom: 21, trailing: 0),
            horizontalSizeClass: .compact,
            verticalSizeClass: .regular
        )

        XCTAssertEqual(metrics.layoutClass, .compactPortrait)
        XCTAssertFalse(metrics.isLandscape)
        XCTAssertEqual(metrics.homeColumnCount, 2, "iPhone Duo folded portrait must render 2 catalog columns")
        XCTAssertTrue(metrics.isCompactTwoColumn)
        XCTAssertTrue(metrics.needsTopBreathingSpace)
        XCTAssertEqual(metrics.topHudExtraPadding, 15)
        XCTAssertGreaterThanOrEqual(metrics.controlBarBottomPadding, 18)
        XCTAssertEqual(metrics.waveformHeight, 24)
    }

    func testIPhoneDuoUnfoldedLandscapePosture() {
        let metrics = AdaptiveLayoutMetrics(
            size: CGSize(width: 951, height: 669),
            safeAreaInsets: EdgeInsets(top: 0, leading: 0, bottom: 21, trailing: 0),
            horizontalSizeClass: .regular,
            verticalSizeClass: .regular
        )

        XCTAssertEqual(metrics.layoutClass, .squareExpanded)
        XCTAssertTrue(metrics.isLandscape)
        XCTAssertTrue(metrics.isDuoInnerExpanded)
        XCTAssertTrue(metrics.isDuoInnerLandscape, "iPhone Duo unfolded landscape must set isDuoInnerLandscape == true")
        XCTAssertEqual(metrics.homeColumnCount, 3, "iPhone Duo unfolded landscape must render 3 catalog columns")
        XCTAssertGreaterThanOrEqual(metrics.controlBarBottomPadding, 18)
        XCTAssertTrue(metrics.isExpandedTwoRowConsole)
        XCTAssertFalse(metrics.isWideSingleRowConsole)
        XCTAssertEqual(metrics.waveformHeight, 22)
    }

    func testIPad13LandscapePosture() {
        let metrics = AdaptiveLayoutMetrics(
            size: CGSize(width: 1366, height: 1024),
            safeAreaInsets: EdgeInsets(top: 24, leading: 0, bottom: 20, trailing: 0),
            horizontalSizeClass: .regular,
            verticalSizeClass: .regular
        )

        XCTAssertEqual(metrics.layoutClass, .tabletRegular)
        XCTAssertTrue(metrics.isLandscape)
        XCTAssertTrue(metrics.isWide, "iPad 13-inch landscape must set isWide == true")
        XCTAssertEqual(metrics.homeColumnCount, 3, "iPad 13-inch landscape must render 3 catalog columns")
        XCTAssertTrue(metrics.isWideSingleRowConsole)
        XCTAssertFalse(metrics.isExpandedTwoRowConsole)
        XCTAssertTrue(metrics.isHudSingleRow)
        XCTAssertNotNil(metrics.homeMaxContentWidth)
        XCTAssertGreaterThanOrEqual(metrics.controlBarBottomPadding, 18)
    }

    func testHandPracticeModeOrderAndStoredValues() throws {
        let modes = HandPracticeMode.allCases
        XCTAssertEqual(modes, [.left, .both, .right])
        XCTAssertEqual(modes.map(\.rawValue), ["left", "both", "right"])
        XCTAssertEqual(modes.map { $0.label(language: .simplifiedChinese) }, ["左手", "双手", "右手"])
        XCTAssertEqual(modes.map { $0.label(language: .english) }, ["LH", "Both", "RH"])
        for mode in modes {
            let data = Data(#"{"handMode":"\#(mode.rawValue)"}"#.utf8)
            XCTAssertEqual(try JSONDecoder().decode(VisualizerSettings.self, from: data).handMode, mode)
        }
    }

    @MainActor
    func testLanguageMenuKeepsCompactSizeInEveryLanguage() throws {
        guard PianoAudioEngine.usesOfflineAudio else { return XCTFail("测试进程必须隔离音频输出") }
        let suite = "pianovis.tests.language-menu.\(UUID())"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suite))
        defer { defaults.removePersistentDomain(forName: suite) }
        let model = AppViewModel(defaults: defaults)
        defer { model.playbackEngine.stop() }
        for language in AppLanguage.allCases {
            model.setLanguage(language)
            for side: CGFloat in [26, 30, 34] {
                let host = UIHostingController(rootView: LanguageMenu(appVM: model, size: side))
                if #available(iOS 16.4, *) { host.safeAreaRegions = [] }
                let size = host.sizeThatFits(in: CGSize(width: 466, height: 678))
                XCTAssertEqual(size.width, side, accuracy: 0.5, language.rawValue)
                XCTAssertEqual(size.height, side, accuracy: 0.5, language.rawValue)
            }
        }
    }

    @MainActor
    func testPracticeLoopSelectionAndSongChange() async throws {
        guard PianoAudioEngine.usesOfflineAudio else { return XCTFail("测试进程必须隔离音频输出") }
        CatalogStore.shared.loadIfNeeded()
        let song = try await ScoreLoader.shared.loadSong(id: "twinkle-variations")
        let next = try await ScoreLoader.shared.loadSong(id: "la-campanella")
        let engine = PlaybackEngine()
        defer { engine.stop() }
        engine.loadSong(song)
        engine.seek(toBeat: 2)
        engine.togglePracticeLoop()
        XCTAssertEqual(engine.practiceLoop, .start(2))
        engine.seek(toBeat: 5)
        engine.togglePracticeLoop()
        XCTAssertEqual(engine.practiceLoop, .active(2..<5))
        XCTAssertEqual(engine.liveState.currentBeat, 2)
        XCTAssertFalse(engine.snapshot.isPlaying)
        engine.seek(toBeat: 4)
        engine.togglePracticeLoop()
        XCTAssertEqual(engine.practiceLoop, .off)
        XCTAssertEqual(engine.liveState.currentBeat, 4)
        engine.seek(toBeat: song.totalBeats)
        engine.togglePracticeLoop()
        engine.togglePracticeLoop()
        XCTAssertEqual(engine.practiceLoop, .active((song.totalBeats - 0.25)..<song.totalBeats))
        engine.loadSong(next)
        XCTAssertEqual(engine.practiceLoop, .off)
        XCTAssertEqual(engine.liveState.currentBeat, 0)
    }

    func testPracticeLoopWrapsWithinAudioBlockAndDisplayFrame() {
        let audio = PianoAudioEngine.makeForTesting()
        let timeline = CompiledSequencerTimeline(
            notes: [RTNoteEvent(startBeat: 0, durationBeats: 1, midi: 60, handRaw: 0, velocity: 0.7, detuneCents: 0)],
            pedals: [RTPedalEvent(beat: 0.25, active: true), RTPedalEvent(beat: 0.75, active: false)],
            leads: [], metronomes: [], totalBeats: 1, baseBpm: 120
        )
        audio.loadSequencerTimeline(timeline)
        audio.setPracticeLoop(0.5..<1, isPlaying: true, sessionId: 7)
        // 每半拍 12,000 个采样点。连续跨过两次曲尾后，应在 A 点之后 0.05 拍。
        var samples = [Float](repeating: 0, count: 25_200)
        _ = audio.renderOfflineBlockForTesting(frameCount: samples.count, pianoLeft: &samples, pianoRight: nil)
        let clock = audio.readSequencerTelemetry()
        XCTAssertTrue(clock.isPlaying && clock.scorePedalActive)
        XCTAssertFalse(clock.hasReachedEnd)
        XCTAssertEqual(clock.beat, 0.55, accuracy: 1e-6)
        XCTAssertTrue(samples.allSatisfy { $0.isFinite })
        for start in [0, 12_000, 24_000] {
            XCTAssertTrue(samples[start..<(start + 1_200)].contains { abs($0) > 0.001 })
        }
        audio.setPracticeLoop(nil, isPlaying: true, sessionId: 8)
        _ = audio.renderOfflineBlockForTesting(frameCount: 12_000, pianoLeft: &samples, pianoRight: nil)
        XCTAssertTrue(audio.readSequencerTelemetry().hasReachedEnd)

        var frame = LiveRenderSnapshot()
        frame.practiceLoop = .active(0.5..<1)
        frame.isPlaying = true
        frame.anchorBeat = 0.95
        frame.anchorMediaTime = 1
        frame.totalBeats = 1
        XCTAssertEqual(frame.interpolatedBeat(now: 1.05), clock.beat, accuracy: 1e-6)
    }

    func testControlBarWidthThresholds() {
        for size in [CGSize(width: 660, height: 393), CGSize(width: 669, height: 951),
                     CGSize(width: 1024, height: 1366), CGSize(width: 1179, height: 820)] {
            let metrics = AdaptiveLayoutMetrics(size: size)
            XCTAssertTrue(metrics.isExpandedTwoRowConsole, "宽高为 \(size) 时应分两行")
            XCTAssertFalse(metrics.isWideSingleRowConsole)
        }
        let wide = AdaptiveLayoutMetrics(size: CGSize(width: 1180, height: 820))
        XCTAssertTrue(wide.isWideSingleRowConsole)
        XCTAssertFalse(wide.isExpandedTwoRowConsole)
    }

    /// 防止 SwiftUI 嵌套泛型类型元数据过深在真机 1 MB 主线程栈上触发 `decodeMangledType` 栈溢出。
    func testViewBodyGenericTypeMetadataFitsMobileStack() {
        let controlBarDesc = String(reflecting: ControlBarView.Body.self)
        let visualizerDesc = String(reflecting: VisualizerView.Body.self)
        let homeDesc = String(reflecting: HomeView.Body.self)
        let songInfoDesc = String(reflecting: SongInfoSheet.Body.self)
        let favoritesDesc = String(reflecting: FavoritesView.Body.self)
        let composerDesc = String(reflecting: ComposerSongsView.Body.self)

        print("TYPE_META_LEN controlBar=\(controlBarDesc.count) visualizer=\(visualizerDesc.count) home=\(homeDesc.count) songInfo=\(songInfoDesc.count) favorites=\(favoritesDesc.count) composer=\(composerDesc.count)")

        XCTAssertLessThan(controlBarDesc.count, 4_000, "ControlBarView.Body 泛型类型过深 (\(controlBarDesc.count) 字符)")
        XCTAssertLessThan(visualizerDesc.count, 16_000, "VisualizerView.Body 泛型类型过深 (\(visualizerDesc.count) 字符)")
        XCTAssertLessThan(homeDesc.count, 12_000, "HomeView.Body 泛型类型过深 (\(homeDesc.count) 字符)")
        XCTAssertLessThan(songInfoDesc.count, 6_000, "SongInfoSheet.Body 泛型类型过深 (\(songInfoDesc.count) 字符)")
        XCTAssertLessThan(favoritesDesc.count, 6_000, "FavoritesView.Body 泛型类型过深 (\(favoritesDesc.count) 字符)")
        XCTAssertLessThan(composerDesc.count, 6_000, "ComposerSongsView.Body 泛型类型过深 (\(composerDesc.count) 字符)")

        // 在 512 KB 栈线程（仅为真机主线程 1 MB 栈的一半）上解析所有核心视图 Body 类型，确保绝不栈溢出。
        let done = expectation(description: "512KB stack metadata decode")
        let worker = Thread {
            _ = String(reflecting: ControlBarView.Body.self)
            _ = String(reflecting: VisualizerView.Body.self)
            _ = String(reflecting: HomeView.Body.self)
            _ = String(reflecting: HomeArtistFilterView.Body.self)
            _ = String(reflecting: SongInfoSheet.Body.self)
            _ = String(reflecting: SettingsSheet.Body.self)
            _ = String(reflecting: FavoritesView.Body.self)
            _ = String(reflecting: ComposerSongsView.Body.self)
            done.fulfill()
        }
        worker.stackSize = 512 * 1024
        worker.start()
        wait(for: [done], timeout: 5.0)
    }

    @MainActor
    func testControlBarHeightAndHorizontalScrolling() async throws {
        guard PianoAudioEngine.usesOfflineAudio else { return XCTFail("测试进程必须隔离音频输出") }
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let window = UIWindow(windowScene: scene)
        window.rootViewController = UIViewController()
        window.isHidden = false
        defer { window.isHidden = true }
        CatalogStore.shared.loadIfNeeded()
        let song = try await ScoreLoader.shared.loadSong(id: "twinkle-variations")
        let engine = PlaybackEngine()
        let entries = CatalogStore.shared.entries
        let playlist = PlaylistState(
            baseEntries: entries, orderedEntries: entries, currentIndex: entries.count - 1,
            mode: .listLoop, source: .defaultLibrary
        )

        func containsScrollView(_ view: UIView) -> Bool {
            view is UIScrollView || view.subviews.contains(where: containsScrollView)
        }

        // 除整屏尺寸外，覆盖扣除安全区后的实际可用宽度与单行分界。
        func viewport(_ width: CGFloat, _ height: CGFloat, left: CGFloat, bottom: CGFloat, right: CGFloat) -> AdaptiveLayoutMetrics {
            AdaptiveLayoutMetrics(
                size: CGSize(width: width, height: height),
                safeAreaInsets: EdgeInsets(top: 0, leading: left, bottom: bottom, trailing: right)
            )
        }
        let postures = allFivePostures().map(\.metrics) + [
            AdaptiveLayoutMetrics(size: CGSize(width: 660, height: 393)),
            AdaptiveLayoutMetrics(size: CGSize(width: 660, height: 951)),
            viewport(594, 432, left: 84, bottom: 34, right: 0),
            viewport(734, 373, left: 59, bottom: 20, right: 59),
            AdaptiveLayoutMetrics(
                size: CGSize(width: 874, height: 402),
                safeAreaInsets: EdgeInsets(top: 0, leading: 0, bottom: 21, trailing: 0),
                horizontalSizeClass: .regular,
                verticalSizeClass: .compact,
                interfaceIdiom: .phone
            ),
            AdaptiveLayoutMetrics(
                size: CGSize(width: 951, height: 635),
                safeAreaInsets: EdgeInsets(top: 0, leading: 0, bottom: 34, trailing: 0),
                horizontalSizeClass: .regular,
                verticalSizeClass: .regular,
                interfaceIdiom: .phone
            ),
            AdaptiveLayoutMetrics(
                size: CGSize(width: 466, height: 644),
                safeAreaInsets: EdgeInsets(top: 0, leading: 0, bottom: 34, trailing: 0),
                horizontalSizeClass: .compact,
                verticalSizeClass: .regular,
                interfaceIdiom: .phone
            ),
            AdaptiveLayoutMetrics(size: CGSize(width: 1024, height: 1366)),
            AdaptiveLayoutMetrics(size: CGSize(width: 1179, height: 820)),
            AdaptiveLayoutMetrics(size: CGSize(width: 1180, height: 820)),
        ]
        for metrics in postures {
            let size = metrics.size
            let hideFavoriteForDuo = metrics.usesDuoVerticalToolbar || (metrics.isDuoInnerLandscape && size.width == 951) || (metrics.interfaceIdiom == .phone && size.width == 466 && size.height == 644)
            for language in AppLanguage.allCases {
                let edgeInset: CGFloat = (size.width == 874 && size.height == 402) ? 20 : 0
                let bar = ControlBarView(
                    song: song, engine: engine, hudState: engine.hudState, snapshot: engine.snapshot,
                    settings: VisualizerSettings(
                        tempoScale: 0.75, noteBadgeMode: .solfege, showPedal: true, cameraPreset: .cinematic
                    ),
                    metrics: metrics, language: language, manualPedal: false, onManualPedalChange: { _ in },
                    onTogglePlay: {}, onRestart: {}, onToggleLoop: {}, onSeekBeat: { _ in }, onResetCamera: {},
                    onUpdateSettings: { _ in }, playlistState: playlist, onPrevTrack: {}, onNextTrack: {},
                    onCyclePlayOrderMode: {}, onOpenPlaylist: {},
                    isFavorite: true,
                    showFavoriteButton: !hideFavoriteForDuo,
                    onToggleFavorite: {},
                    edgeLeadingInset: edgeInset,
                    edgeTrailingInset: edgeInset
                )
                #if DEBUG
                var frames: [ControlBarPart: CGRect] = [:]
                let host = UIHostingController(rootView: bar.overlayPreferenceValue(ControlBarBounds.self) { anchors in
                    GeometryReader { proxy in
                        let _ = frames = anchors.mapValues { proxy[$0] }
                        Color.clear.allowsHitTesting(false)
                    }
                })
                #else
                let host = UIHostingController(rootView: bar)
                #endif
                // 测试宽度已经扣除了安全区，不再叠加当前模拟器的横屏边距。
                if #available(iOS 16.4, *) { host.safeAreaRegions = [] }
                let measured = host.sizeThatFits(in: size)
                host.view.frame = CGRect(x: 0, y: 0, width: size.width, height: measured.height)
                window.rootViewController?.view.addSubview(host.view)
                defer { host.view.removeFromSuperview() }
                host.view.layoutIfNeeded()
                let label = "\(language.nativeName)底栏在 \(size) 下实测 \(measured)"
                #if DEBUG
                let loop = try XCTUnwrap(frames[.practiceLoop], label)
                let waveform = try XCTUnwrap(frames[.waveform], label)
                XCTAssertGreaterThan(waveform.width, 0, label)
                XCTAssertLessThan(waveform.maxX, loop.minX, label)
                XCTAssertLessThanOrEqual(loop.maxX, size.width - metrics.controlBarTrailingPadding + 0.5, label)
                XCTAssertEqual(loop.height, metrics.waveformHeight, accuracy: 0.5, label)
                if metrics.isExpandedTwoRowConsole {
                    try checkRows(frames, metrics: metrics, hideFavorite: hideFavoriteForDuo, label: label)
                } else if metrics.isWideSingleRowConsole {
                    XCTAssertNotNil(frames[.tempoSlider], label)
                    XCTAssertEqual(try XCTUnwrap(frames[.volumeSlider]).width, 76, accuracy: 0.5, label)
                } else {
                    XCTAssertEqual(metrics.controlBarLeadingPadding, metrics.controlBarTrailingPadding, accuracy: 0.5, label)
                    XCTAssertNil(frames[.tempoSlider], label)
                    XCTAssertEqual(try XCTUnwrap(frames[.volumeSlider]).width, 52, accuracy: 0.5, label)
                }
                #endif
                // 系统会把内容尺寸向上取整到物理像素。
                XCTAssertEqual(measured.width, size.width, accuracy: 1 / window.screen.scale, label)
                XCTAssertEqual(containsScrollView(host.view), metrics.layoutClass == .compactPortrait, label)
                let controlsHeight = measured.height - metrics.controlBarTopPadding
                    - metrics.controlBarBottomPadding - metrics.waveformHeight
                if metrics.isWideSingleRowConsole {
                    XCTAssertTrue((35...45).contains(controlsHeight), label)
                } else {
                    XCTAssertTrue((60...85).contains(controlsHeight), label)
                }
                if metrics.isCompactHeight {
                    XCTAssertLessThanOrEqual(measured.height, 108, label)
                }
            }
        }
    }

    #if DEBUG
    private func checkRows(
        _ frames: [ControlBarPart: CGRect], metrics: AdaptiveLayoutMetrics, hideFavorite: Bool, label: String
    ) throws {
        let tempo = try XCTUnwrap(frames[.tempoSlider], label)
        let volume = try XCTUnwrap(frames[.volumeSlider], label)
        let width = metrics.size.width
        let phone = width == 852 || width == 734
        let duo = width == 951
        if phone || duo {
            XCTAssertEqual(tempo.width, phone ? 92 : 120, accuracy: 0.5, label)
            XCTAssertEqual(volume.width, phone ? 112 : 148, accuracy: 0.5, label)
        }

        func measure(_ parts: [ControlBarPart], row: Int) throws -> CGRect {
            let groups = try parts.map { try XCTUnwrap(frames[$0], label) }
            let bounds = groups.reduce(CGRect.null) { $0.union($1) }
            let gaps = zip(groups, groups.dropFirst()).map { $1.minX - $0.maxX }
            let gap = try XCTUnwrap(gaps.first)
            XCTAssertGreaterThanOrEqual(gap, 4.5, label)
            XCTAssertLessThanOrEqual(gap, 12.5, label)
            for value in gaps {
                XCTAssertEqual(value, gap, accuracy: 0.5, label)
            }
            XCTAssertGreaterThanOrEqual(bounds.minX, metrics.controlBarLeadingPadding - 0.5, label)
            XCTAssertLessThanOrEqual(bounds.maxX, width - metrics.controlBarTrailingPadding + 0.5, label)
            // 对已扣除安全区的横屏尺寸，换算为到屏幕边缘的距离。
            let insets = width == 734 ? metrics.safeAreaInsets : EdgeInsets()
            let left = bounds.minX + insets.leading
            let right = width - bounds.maxX + insets.trailing
            XCTAssertEqual(left, right, accuracy: 0.5, label)
            if phone || duo {
                let sliders = row == 1 ? String(format: " 速度条 %.2f 音量条 %.2f", tempo.width, volume.width) : ""
                print(String(format: "底栏实测 %@ 第 %d 行 宽度 %.2f 左距 %.2f 右距 %.2f 组距 %.2f",
                             label, row, bounds.width, left, right, gap) + sliders)
            }
            return bounds
        }

        let row1Parts: [ControlBarPart] = hideFavorite
            ? [.transport, .playlist, .tempo, .volume]
            : [.transport, .favorite, .playlist, .tempo, .volume]
        let playback = try measure(row1Parts, row: 1)
        let practice = try measure([.hands, .badges, .metronome, .vocal, .camera, .pedals], row: 2)
        if !hideFavorite {
            let transport = try XCTUnwrap(frames[.transport], label)
            let favorite = try XCTUnwrap(frames[.favorite], label)
            let playlist = try XCTUnwrap(frames[.playlist], label)
            XCTAssertGreaterThan(favorite.minX, transport.maxX - 0.5, label)
            XCTAssertLessThan(favorite.maxX, playlist.minX + 0.5, label)
        } else {
            XCTAssertNil(frames[.favorite], label)
        }
        XCTAssertLessThan(playback.maxY, practice.minY, label)
        XCTAssertTrue(playback.contains(tempo) && playback.contains(volume), label)
        if phone || duo {
            XCTAssertLessThan(abs(playback.width - practice.width), width * 0.15, label)
        }
    }
    #endif

    // MARK: - 不同屏幕下的尺寸限制

    func testMetricsBoundsHoldAcrossAllFivePostures() {
        for fixture in allFivePostures() {
            let m = fixture.metrics
            let label = fixture.name

            let sheetHeight = m.sheetPaneHeight(forStageHeight: fixture.stageHeight)
            XCTAssertGreaterThan(sheetHeight, 0, "\(label): sheetPaneHeight must be > 0")
            XCTAssertLessThanOrEqual(sheetHeight, fixture.stageHeight * 0.50 + 0.001, "\(label): sheetPaneHeight must not exceed 50% of stage")
            XCTAssertLessThanOrEqual(sheetHeight, m.sheetPaneMaxHeight + 0.001, "\(label): sheetPaneHeight must respect max bound")

            // Extreme tiny stage height must still yield finite positive height <= 50% of safe floor (120)
            let tinySheetHeight = m.sheetPaneHeight(forStageHeight: 40)
            XCTAssertGreaterThan(tinySheetHeight, 0, "\(label): tiny stage sheetPaneHeight must be > 0")
            XCTAssertLessThanOrEqual(tinySheetHeight, 60.001, "\(label): tiny stage sheetPaneHeight must clamp to half safe floor")

            XCTAssertGreaterThan(m.hudLeadingPadding, 0, "\(label): hudLeadingPadding must be > 0")
            XCTAssertLessThanOrEqual(m.hudLeadingPadding, 40, "\(label): hudLeadingPadding out of sensible bounds")

            XCTAssertGreaterThan(m.hudTrailingPadding, 0, "\(label): hudTrailingPadding must be > 0")
            XCTAssertLessThanOrEqual(m.hudTrailingPadding, 40, "\(label): hudTrailingPadding out of sensible bounds")

            XCTAssertTrue((8...18).contains(m.controlBarLeadingPadding), label)
            XCTAssertTrue((8...18).contains(m.controlBarTrailingPadding), label)
            XCTAssertTrue((3...8).contains(m.controlBarTopPadding), label)
            XCTAssertGreaterThan(m.controlBarBottomPadding, 0, "\(label): controlBarBottomPadding must be > 0")
            XCTAssertLessThanOrEqual(m.controlBarBottomPadding, 44, "\(label): controlBarBottomPadding out of sensible bounds")

            XCTAssertGreaterThanOrEqual(m.waveformHeight, 16, "\(label): waveformHeight too small")
            XCTAssertLessThanOrEqual(m.waveformHeight, 36, "\(label): waveformHeight too large")
        }
    }

    // MARK: - OrientationMode & OrientationManager

    func testOrientationModeNextCycleAndMetadata() {
        XCTAssertEqual(OrientationMode.auto.next, .landscape)
        XCTAssertEqual(OrientationMode.landscape.next, .portrait)
        XCTAssertEqual(OrientationMode.portrait.next, .auto)

        // Full 3-step cycle returns to starting mode for every case
        for mode in OrientationMode.allCases {
            XCTAssertEqual(mode.next.next.next, mode)
            XCTAssertFalse(mode.systemImage.isEmpty)
            XCTAssertFalse(mode.label(language: .english).isEmpty)
            XCTAssertFalse(mode.label(language: .simplifiedChinese).isEmpty)
        }
    }

    func testStageOverlaySeparatesRowsBelow840Points() {
        let narrow = AdaptiveLayoutMetrics(
            size: CGSize(width: 680, height: 390),
            safeAreaInsets: EdgeInsets(),
            horizontalSizeClass: .compact,
            verticalSizeClass: .compact
        )
        let midCompact = AdaptiveLayoutMetrics(
            size: CGSize(width: 839, height: 390),
            safeAreaInsets: EdgeInsets(),
            horizontalSizeClass: .compact,
            verticalSizeClass: .compact
        )
        let wide = AdaptiveLayoutMetrics(
            size: CGSize(width: 840, height: 600),
            safeAreaInsets: EdgeInsets(),
            horizontalSizeClass: .regular,
            verticalSizeClass: .regular
        )
        XCTAssertTrue(narrow.stageOverlayUsesSeparateRows)
        XCTAssertTrue(midCompact.stageOverlayUsesSeparateRows)
        XCTAssertFalse(wide.stageOverlayUsesSeparateRows)
    }

    func testOrientationManagerMaskForIPhoneAndIPad() {
        // iPhone masks
        XCTAssertEqual(OrientationManager.mask(for: .auto, isPad: false), .allButUpsideDown)
        XCTAssertEqual(OrientationManager.mask(for: .landscape, isPad: false), .landscape)
        XCTAssertEqual(OrientationManager.mask(for: .portrait, isPad: false), .portrait)

        // iPad masks
        XCTAssertEqual(OrientationManager.mask(for: .auto, isPad: true), .all)
        XCTAssertEqual(OrientationManager.mask(for: .landscape, isPad: true), .landscape)
        XCTAssertEqual(OrientationManager.mask(for: .portrait, isPad: true), [.portrait, .portraitUpsideDown])
    }
}
