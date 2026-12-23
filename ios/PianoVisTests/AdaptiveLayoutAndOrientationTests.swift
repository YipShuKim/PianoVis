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
        XCTAssertTrue(metrics.isWideSingleRowConsole, "iPhone Duo unfolded landscape must use wide single-row console")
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
        XCTAssertTrue(metrics.isHudSingleRow)
        XCTAssertNotNil(metrics.homeMaxContentWidth)
        XCTAssertGreaterThanOrEqual(metrics.controlBarBottomPadding, 18)
    }

    // MARK: - Cross-Posture Invariants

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
