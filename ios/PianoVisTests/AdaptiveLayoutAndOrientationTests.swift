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
        XCTAssertEqual(modes.map { $0.label(isEnglish: false) }, ["左手", "双手", "右手"])
        XCTAssertEqual(modes.map { $0.label(isEnglish: true) }, ["LH", "Both", "RH"])
        for mode in modes {
            let data = Data(#"{"handMode":"\#(mode.rawValue)"}"#.utf8)
            XCTAssertEqual(try JSONDecoder().decode(VisualizerSettings.self, from: data).handMode, mode)
        }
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
            viewport(867, 635, left: 0, bottom: 34, right: 84),
            AdaptiveLayoutMetrics(size: CGSize(width: 1024, height: 1366)),
            AdaptiveLayoutMetrics(size: CGSize(width: 1179, height: 820)),
            AdaptiveLayoutMetrics(size: CGSize(width: 1180, height: 820)),
        ]
        for metrics in postures {
            let size = metrics.size
            for english in [false, true] {
                let bar = ControlBarView(
                    song: song, engine: engine, hudState: engine.hudState, snapshot: engine.snapshot,
                    settings: VisualizerSettings(
                        tempoScale: 0.75, noteBadgeMode: .solfege, showPedal: true, cameraPreset: .cinematic
                    ),
                    metrics: metrics, isEnglish: english, manualPedal: false, onManualPedalChange: { _ in },
                    onTogglePlay: {}, onRestart: {}, onSeekBeat: { _ in }, onResetCamera: {},
                    onUpdateSettings: { _ in }, playlistState: playlist, onPrevTrack: {}, onNextTrack: {},
                    onCyclePlayOrderMode: {}, onOpenPlaylist: {}
                )
                let host = UIHostingController(rootView: bar)
                // 测试宽度已经扣除了安全区，不再叠加当前模拟器的横屏边距。
                if #available(iOS 16.4, *) { host.safeAreaRegions = [] }
                let measured = host.sizeThatFits(in: size)
                host.view.frame = CGRect(x: 0, y: 0, width: size.width, height: measured.height)
                window.rootViewController?.view.addSubview(host.view)
                defer { host.view.removeFromSuperview() }
                host.view.layoutIfNeeded()
                let label = "\(english ? "英文" : "中文")底栏在 \(size) 下实测 \(measured)"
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
            XCTAssertFalse(mode.label(isEnglish: true).isEmpty)
            XCTAssertFalse(mode.label(isEnglish: false).isEmpty)
        }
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
