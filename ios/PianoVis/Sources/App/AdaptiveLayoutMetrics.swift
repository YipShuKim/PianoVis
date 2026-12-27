import SwiftUI
import UIKit

enum ViewportLayoutClass: String, Equatable, Sendable {
    case compactPortrait
    case compactLandscape
    case squareExpanded
    case tabletRegular
}

struct AdaptiveLayoutMetrics: Equatable {
    let size: CGSize
    let safeAreaInsets: EdgeInsets
    let horizontalSizeClass: UserInterfaceSizeClass?
    let verticalSizeClass: UserInterfaceSizeClass?
    let interfaceIdiom: UIUserInterfaceIdiom
    let layoutClass: ViewportLayoutClass

    init(
        size: CGSize,
        safeAreaInsets: EdgeInsets = EdgeInsets(),
        horizontalSizeClass: UserInterfaceSizeClass? = nil,
        verticalSizeClass: UserInterfaceSizeClass? = nil,
        interfaceIdiom: UIUserInterfaceIdiom = UIDevice.current.userInterfaceIdiom
    ) {
        self.size = size
        self.safeAreaInsets = safeAreaInsets
        self.horizontalSizeClass = horizontalSizeClass
        self.verticalSizeClass = verticalSizeClass
        self.interfaceIdiom = interfaceIdiom
        self.layoutClass = Self.classify(size: size)
    }

    static func classify(size: CGSize) -> ViewportLayoutClass {
        let width = max(1, size.width)
        let height = max(1, size.height)
        let shortSide = min(width, height)
        let longSide = max(width, height)

        if height < 520 && width > height {
            return .compactLandscape
        }
        if width < 560 && height >= width {
            return .compactPortrait
        }
        if shortSide >= 560 && longSide >= 1050 {
            return .tabletRegular
        }
        if shortSide >= 520 {
            return .squareExpanded
        }
        return width > height ? .compactLandscape : .compactPortrait
    }

    var fullBoundsWidth: CGFloat {
        size.width + safeAreaInsets.leading + safeAreaInsets.trailing
    }

    var fullBoundsHeight: CGFloat {
        size.height + safeAreaInsets.top + safeAreaInsets.bottom
    }

    var isCompactHeight: Bool {
        layoutClass == .compactLandscape || size.height < 520
    }

    var isCompactWidth: Bool {
        layoutClass == .compactPortrait || size.width < 560
    }

    var isLandscape: Bool {
        size.width > size.height
    }

    var hasRightCutout: Bool {
        safeAreaInsets.trailing > safeAreaInsets.leading + 8
    }

    var hasLeftCutout: Bool {
        safeAreaInsets.leading > safeAreaInsets.trailing + 8
    }

    var isAsymmetricSideCutout: Bool {
        hasRightCutout || hasLeftCutout
    }

    var usesDuoVerticalToolbar: Bool {
        // 普通手机横屏的侧边刘海也会造成不等宽安全区，不能仅凭左右差值显示竖栏。
        guard interfaceIdiom == .phone, !isCompactHeight,
              layoutClass != .tabletRegular else { return false }
        return safeAreaInsets.top < 28 && isAsymmetricSideCutout
    }

    var isDuoInnerExpanded: Bool {
        if layoutClass == .squareExpanded {
            return true
        }
        return UIDevice.current.userInterfaceIdiom == .phone
            && horizontalSizeClass == .regular
            && verticalSizeClass == .regular
    }

    var isDuoInnerLandscape: Bool {
        isDuoInnerExpanded && isLandscape
    }

    var isWide: Bool {
        layoutClass == .tabletRegular && size.width >= 1020
    }

    var isWideSingleRowConsole: Bool {
        layoutClass == .tabletRegular && size.width >= 1180
    }

    var isExpandedTwoRowConsole: Bool {
        layoutClass != .compactPortrait && !isWideSingleRowConsole
    }

    var needsTopBreathingSpace: Bool {
        safeAreaInsets.top < 28
    }

    /// Explicit top breathing padding so HUD & Home headers NEVER hug the top bezel at 0pt
    /// on displays with minimal/zero top safe area (e.g. foldable inner/outer displays or landscape).
    var topHudExtraPadding: CGFloat {
        if safeAreaInsets.top < 12 {
            if isDuoInnerLandscape {
                return 10
            }
            if layoutClass == .compactLandscape {
                return 12
            }
            return 15
        }
        if safeAreaInsets.top < 28 {
            return (layoutClass == .compactLandscape || isDuoInnerLandscape) ? 8 : 12
        }
        return 0
    }

    // MARK: - Split-Screen Sheet Pane Metrics

    var sheetPaneFraction: CGFloat {
        switch layoutClass {
        case .compactPortrait:
            return 0.43
        case .compactLandscape:
            return 0.44
        case .squareExpanded:
            return 0.45
        case .tabletRegular:
            return size.width >= 1020 ? 0.46 : 0.45
        }
    }

    var sheetPaneMinHeight: CGFloat {
        switch layoutClass {
        case .compactPortrait:
            return 210
        case .compactLandscape:
            return 112
        case .squareExpanded:
            return 220
        case .tabletRegular:
            return size.width >= 1020 ? 250 : 220
        }
    }

    var sheetPaneMaxHeight: CGFloat {
        switch layoutClass {
        case .compactPortrait:
            return 350
        case .compactLandscape:
            return 220
        case .squareExpanded:
            return 370
        case .tabletRegular:
            return size.width >= 1020 ? 396 : 370
        }
    }

    func sheetPaneHeight(forStageHeight stageHeight: CGFloat) -> CGFloat {
        let safeStage = max(120, stageHeight)
        let preferred = safeStage * sheetPaneFraction
        let dynamicMax = min(sheetPaneMaxHeight, safeStage * 0.50)
        let dynamicMin = min(sheetPaneMinHeight, dynamicMax)
        return min(max(preferred, dynamicMin), dynamicMax)
    }

    // MARK: - Home Catalog Grid Metrics

    struct CatalogViewport: Equatable {
        let expandedEdge: Edge.Set
        let minimumHeaderHeight: CGFloat
    }

    // 安全区内的视图查不到外侧遮挡区，角落尺寸则包含状态栏的完整预留矩形。
    func duoCatalogViewport(in geometry: GeometryProxy) -> CatalogViewport? {
        guard #available(iOS 27.1, *) else { return nil }
        let corners = geometry.containerCornerInsets
        let leading = hasLeftCutout || (!isAsymmetricSideCutout && corners.topLeading.width > corners.topTrailing.width)
        return duoCatalogViewport(corner: leading ? corners.topLeading : corners.topTrailing)
    }

    func duoCatalogViewport(corner: CGSize) -> CatalogViewport? {
        guard interfaceIdiom == .phone, !isCompactHeight, layoutClass != .tabletRegular else { return nil }
        // 展开竖屏时系统已经留出顶部空间，只需限制滚动内容不进入底部圆角。
        if !isAsymmetricSideCutout, layoutClass == .squareExpanded,
           corner.width > corner.height, corner.height > 0, corner.height <= safeAreaInsets.top {
            return CatalogViewport(expandedEdge: [], minimumHeaderHeight: 0)
        }
        // 导航页已在顶部安全区内扣除了标题栏高度，避免重复预留。
        guard isAsymmetricSideCutout, corner.width == max(safeAreaInsets.leading, safeAreaInsets.trailing),
              corner.height > corner.width, corner.height < fullBoundsHeight else { return nil }
        return CatalogViewport(expandedEdge: hasLeftCutout ? .leading : .trailing,
                               minimumHeaderHeight: max(0, corner.height - safeAreaInsets.top))
    }

    var homeColumnCount: Int {
        if size.width > size.height {
            if size.width >= 600 || fullBoundsWidth >= 640 {
                return 3
            }
            return 2
        }
        if size.width >= 980 {
            return 3
        }
        let aspect = size.width / max(1, size.height)
        let fullWidth = fullBoundsWidth
        let fullAspect = fullWidth / max(1, fullBoundsHeight)
        if fullWidth >= 450
            || size.width >= 450
            || (fullWidth >= 420 && fullAspect >= 0.58)
            || (size.width >= 420 && aspect >= 0.58) {
            return 2
        }
        return 1
    }

    var isCompactTwoColumn: Bool {
        homeColumnCount == 2 && size.width < 600
    }

    var isCompactGridCard: Bool {
        (homeColumnCount == 2 && size.width < 600) || (homeColumnCount >= 3 && size.width < 920)
    }

    var homeHorizontalPadding: CGFloat {
        if homeColumnCount >= 3 && size.width < 760 {
            return 9
        }
        if homeColumnCount >= 3 && size.width < 980 {
            return 13
        }
        if isCompactTwoColumn {
            return size.width < 420 ? 12 : 14
        }
        switch layoutClass {
        case .compactPortrait:
            return 14
        case .compactLandscape:
            return 16
        case .squareExpanded:
            return 18
        case .tabletRegular:
            return size.width >= 980 ? 26 : 20
        }
    }

    var homeLeadingPadding: CGFloat {
        let base = homeHorizontalPadding
        if safeAreaInsets.leading >= 24 {
            return min(base, 12)
        }
        guard needsTopBreathingSpace else { return base }
        let cornerTarget: CGFloat
        if homeColumnCount >= 3 && size.width < 760 {
            cornerTarget = 11
        } else if isCompactGridCard || (homeColumnCount >= 3 && size.width < 980) {
            cornerTarget = 14
        } else {
            cornerTarget = 20
        }
        return max(base, cornerTarget - safeAreaInsets.leading)
    }

    var homeTrailingPadding: CGFloat {
        let base = homeHorizontalPadding
        if safeAreaInsets.trailing >= 24 {
            return min(base, 12)
        }
        guard needsTopBreathingSpace else { return base }
        let cornerTarget: CGFloat
        if homeColumnCount >= 3 && size.width < 760 {
            cornerTarget = 11
        } else if isCompactGridCard || (homeColumnCount >= 3 && size.width < 980) {
            cornerTarget = 14
        } else {
            cornerTarget = 20
        }
        return max(base, cornerTarget - safeAreaInsets.trailing)
    }

    var homeTopPadding: CGFloat {
        (isCompactHeight ? 4 : 6) + topHudExtraPadding
    }

    var homeGridSpacing: CGFloat {
        if homeColumnCount >= 3 && size.width < 760 {
            return 8
        }
        if homeColumnCount >= 3 && size.width < 980 {
            return 12
        }
        if isCompactTwoColumn {
            return 10
        }
        switch layoutClass {
        case .compactPortrait:
            return 12
        case .compactLandscape:
            return 12
        case .squareExpanded:
            return 14
        case .tabletRegular:
            return size.width >= 980 ? 16 : 14
        }
    }

    var homeCoverHeight: CGFloat {
        if homeColumnCount >= 3 {
            if size.width < 760 {
                return 62
            }
            if size.width < 980 {
                return 76
            }
            return 116
        }
        if isCompactTwoColumn {
            return size.width < 420 ? 72 : 76
        }
        switch layoutClass {
        case .compactPortrait:
            return 104
        case .compactLandscape:
            return 96
        case .squareExpanded:
            return 108
        case .tabletRegular:
            return size.width >= 980 ? 116 : 108
        }
    }

    var homeMaxContentWidth: CGFloat? {
        isWide ? 1320 : nil
    }

    // MARK: - Concert HUD & ControlBar Metrics

    var isHudSingleRow: Bool {
        switch layoutClass {
        case .compactPortrait:
            return false
        case .compactLandscape:
            return size.width >= 560
        case .squareExpanded:
            return size.width >= 620
        case .tabletRegular:
            return true
        }
    }

    var isTightSingleRowHud: Bool {
        isHudSingleRow && size.width < 920
    }

    var showBackButtonLabel: Bool {
        layoutClass == .tabletRegular && size.width >= 1150
    }

    var showInfoButtonLabel: Bool {
        layoutClass == .tabletRegular && size.width >= 1220
    }

    var hudHorizontalPadding: CGFloat {
        switch layoutClass {
        case .compactPortrait:
            return 12
        case .compactLandscape:
            return size.width < 700 ? 10 : 12
        case .squareExpanded:
            return size.width < 720 ? 12 : 16
        case .tabletRegular:
            return size.width >= 1020 ? 18 : 16
        }
    }

    var hudLeadingPadding: CGFloat {
        let base = hudHorizontalPadding
        if safeAreaInsets.leading >= 24 {
            return min(base, 10)
        }
        guard needsTopBreathingSpace else { return base }
        let cornerTarget: CGFloat
        if layoutClass == .compactLandscape {
            cornerTarget = size.width < 700 ? 14 : 20
        } else if isDuoInnerLandscape {
            cornerTarget = 18
        } else if size.width < 720 {
            cornerTarget = 16
        } else {
            cornerTarget = 22
        }
        return max(base, cornerTarget - safeAreaInsets.leading)
    }

    var hudTrailingPadding: CGFloat {
        let base = hudHorizontalPadding
        if safeAreaInsets.trailing >= 24 {
            return min(base, 10)
        }
        guard needsTopBreathingSpace else { return base }
        let cornerTarget: CGFloat
        if layoutClass == .compactLandscape {
            cornerTarget = size.width < 700 ? 14 : 20
        } else if isDuoInnerLandscape {
            cornerTarget = 18
        } else if size.width < 720 {
            cornerTarget = 16
        } else {
            cornerTarget = 22
        }
        return max(base, cornerTarget - safeAreaInsets.trailing)
    }

    var hudVerticalPadding: CGFloat {
        switch layoutClass {
        case .compactPortrait:
            return 4.5
        case .compactLandscape:
            return 4
        case .squareExpanded:
            return isDuoInnerLandscape ? 5 : 5.5
        case .tabletRegular:
            return size.width >= 980 ? 7 : 5.5
        }
    }

    var hudTopPadding: CGFloat {
        hudVerticalPadding + topHudExtraPadding
    }

    var controlBarHorizontalPadding: CGFloat {
        switch layoutClass {
        case .compactPortrait:
            return 10
        case .compactLandscape:
            return 8
        case .squareExpanded:
            return 14
        case .tabletRegular:
            return size.width >= 1020 ? 18 : 14
        }
    }

    var controlBarLeadingPadding: CGFloat {
        if isDuoInnerLandscape {
            return safeAreaInsets.leading >= 24 ? 8 : 16
        }
        let base = controlBarHorizontalPadding
        if safeAreaInsets.leading >= 24 {
            return min(base, 8)
        }
        let edgeTarget: CGFloat = 16
        if safeAreaInsets.bottom <= 1 && safeAreaInsets.leading < edgeTarget {
            return max(base, edgeTarget - safeAreaInsets.leading)
        }
        return base
    }

    var controlBarTrailingPadding: CGFloat {
        if isDuoInnerLandscape {
            return safeAreaInsets.trailing >= 24 ? 8 : 16
        }
        let base = controlBarHorizontalPadding
        if safeAreaInsets.trailing >= 24 {
            return min(base, 8)
        }
        let edgeTarget: CGFloat = 16
        if safeAreaInsets.bottom <= 1 && safeAreaInsets.trailing < edgeTarget {
            return max(base, edgeTarget - safeAreaInsets.trailing)
        }
        return base
    }

    var controlBarTopPadding: CGFloat {
        if isDuoInnerLandscape {
            return 6
        }
        switch layoutClass {
        case .compactPortrait:
            return 6
        case .compactLandscape:
            return 3
        case .squareExpanded:
            return 7
        case .tabletRegular:
            return size.width >= 980 ? 8 : 7
        }
    }

    /// Physical bottom margin from the bottom of the controls to the physical bottom edge of the screen.
    var controlBarBottomPadding: CGFloat {
        if isDuoInnerLandscape {
            return safeAreaInsets.bottom >= 20 ? 18 : 8
        }
        if isDuoInnerExpanded && !isLandscape {
            return safeAreaInsets.bottom >= 24 ? 20 : 10
        }
        if layoutClass == .compactLandscape {
            return safeAreaInsets.bottom > 1 ? 18 : 6
        }
        if layoutClass == .tabletRegular {
            return safeAreaInsets.bottom > 1 ? 18 : 8
        }
        if layoutClass == .compactPortrait {
            return safeAreaInsets.bottom >= 24 ? 22 : max(8, safeAreaInsets.bottom + 4)
        }
        return safeAreaInsets.bottom > 1 ? 18 : 8
    }

    var waveformHeight: CGFloat {
        if isDuoInnerLandscape {
            return 22
        }
        if isDuoInnerExpanded && !isLandscape {
            return 24
        }
        switch layoutClass {
        case .compactLandscape:
            return 20
        case .compactPortrait:
            return 24
        case .squareExpanded:
            return 24
        case .tabletRegular:
            return 24
        }
    }

    var stageOverlayUsesSeparateRows: Bool {
        size.width < 680
    }
}
