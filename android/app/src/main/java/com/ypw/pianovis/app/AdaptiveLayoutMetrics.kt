package com.ypw.pianovis.app

import kotlin.math.max
import kotlin.math.min

/**
 * Multi-form-factor viewport classification aligned with the shared mobile parity spec.
 */
enum class ViewportLayoutClass {
    /** Standard straight phone portrait (width < 560, aspect < 0.58, width < 450). */
    COMPACT_PORTRAIT,

    /** Wide straight phone / 16:10 portrait (e.g. Pura X-style) using a compact 2-column grid. */
    WIDE_PHONE_PORTRAIT,

    /** Phone landscape with compact height (< 520dp). */
    COMPACT_LANDSCAPE,

    /** Bi-fold inner expanded near-square viewport (shortSide >= 520, longSide < 1050). */
    SQUARE_EXPANDED,

    /** Tablet or tri-fold wide expanded viewport (shortSide >= 560, longSide >= 1050). */
    TABLET_REGULAR,
}

enum class FoldPosture {
    FLAT,
    HALF_OPENED_HORIZONTAL,
    HALF_OPENED_VERTICAL,
    UNKNOWN,
}

data class LayoutInsets(
    val top: Float = 0f,
    val bottom: Float = 0f,
    val start: Float = 0f,
    val end: Float = 0f,
)

data class LayoutRect(
    val left: Float,
    val top: Float,
    val right: Float,
    val bottom: Float,
) {
    val width: Float get() = max(0f, right - left)
    val height: Float get() = max(0f, bottom - top)
    val centerX: Float get() = (left + right) * 0.5f
    val centerY: Float get() = (top + bottom) * 0.5f
    val isEmpty: Boolean get() = width <= 0f || height <= 0f
}

data class FoldState(
    val posture: FoldPosture = FoldPosture.UNKNOWN,
    val hingeBounds: LayoutRect? = null,
    val isSeparating: Boolean = false,
) {
    companion object {
        val Unknown = FoldState()
    }
}

/**
 * Pure-Kotlin dp layout metrics matching iOS `AdaptiveLayoutMetrics` numeric breakpoints,
 * extended with `WIDE_PHONE_PORTRAIT` (16:10) and foldable hinge/crease state.
 */
data class AdaptiveLayoutMetrics(
    val widthDp: Float,
    val heightDp: Float,
    val safeAreaInsets: LayoutInsets = LayoutInsets(),
    val foldState: FoldState = FoldState.Unknown,
    val isTabletDevice: Boolean = false,
) {
    val layoutClass: ViewportLayoutClass = classify(
        widthDp = widthDp,
        heightDp = heightDp,
        safeAreaInsets = safeAreaInsets,
    )

    val fullBoundsWidth: Float
        get() = widthDp + safeAreaInsets.start + safeAreaInsets.end

    val fullBoundsHeight: Float
        get() = heightDp + safeAreaInsets.top + safeAreaInsets.bottom

    val isCompactHeight: Boolean
        get() = layoutClass == ViewportLayoutClass.COMPACT_LANDSCAPE || heightDp < 520f

    val isCompactWidth: Boolean
        get() = layoutClass == ViewportLayoutClass.COMPACT_PORTRAIT ||
            layoutClass == ViewportLayoutClass.WIDE_PHONE_PORTRAIT ||
            widthDp < 560f

    val isPortraitPhone: Boolean
        get() = layoutClass == ViewportLayoutClass.COMPACT_PORTRAIT ||
            layoutClass == ViewportLayoutClass.WIDE_PHONE_PORTRAIT

    val isLandscape: Boolean
        get() = widthDp > heightDp

    val hasRightCutout: Boolean
        get() = safeAreaInsets.end > safeAreaInsets.start + 8f

    val hasLeftCutout: Boolean
        get() = safeAreaInsets.start > safeAreaInsets.end + 8f

    val isAsymmetricSideCutout: Boolean
        get() = hasRightCutout || hasLeftCutout

    val isInnerExpanded: Boolean
        get() = layoutClass == ViewportLayoutClass.SQUARE_EXPANDED

    val isInnerExpandedLandscape: Boolean
        get() = isInnerExpanded && isLandscape

    val isWide: Boolean
        get() = layoutClass == ViewportLayoutClass.TABLET_REGULAR && widthDp >= 1020f

    val isWideSingleRowConsole: Boolean
        get() = layoutClass == ViewportLayoutClass.TABLET_REGULAR && widthDp >= 1360f

    val isExpandedTwoRowConsole: Boolean
        get() = !isPortraitPhone && !isWideSingleRowConsole

    val needsTopBreathingSpace: Boolean
        get() = safeAreaInsets.top < 28f

    /** Explicit top padding so HUD and Home headers never sit flush against minimal bezels. */
    val topHudExtraPadding: Float
        get() {
            if (safeAreaInsets.top < 12f) {
                if (isInnerExpandedLandscape) return 10f
                if (layoutClass == ViewportLayoutClass.COMPACT_LANDSCAPE) return 12f
                return 15f
            }
            if (safeAreaInsets.top < 28f) {
                return if (layoutClass == ViewportLayoutClass.COMPACT_LANDSCAPE || isInnerExpandedLandscape) {
                    8f
                } else {
                    12f
                }
            }
            return 0f
        }

    // region Foldable Hinge / Crease Geometry

    val hingeBounds: LayoutRect?
        get() = foldState.hingeBounds?.takeIf { !it.isEmpty }

    val isTabletopMode: Boolean
        get() = foldState.posture == FoldPosture.HALF_OPENED_HORIZONTAL && hingeBounds != null

    val isBookMode: Boolean
        get() = foldState.posture == FoldPosture.HALF_OPENED_VERTICAL && hingeBounds != null

    val topPaneHeightDp: Float?
        get() {
            if (!isTabletopMode) return null
            val hinge = hingeBounds ?: return null
            return max(0f, hinge.top)
        }

    val bottomPaneHeightDp: Float?
        get() {
            if (!isTabletopMode) return null
            val hinge = hingeBounds ?: return null
            return max(0f, heightDp - hinge.bottom)
        }

    val startPaneWidthDp: Float?
        get() {
            if (!isBookMode) return null
            val hinge = hingeBounds ?: return null
            return max(0f, hinge.left)
        }

    val endPaneWidthDp: Float?
        get() {
            if (!isBookMode) return null
            val hinge = hingeBounds ?: return null
            return max(0f, widthDp - hinge.right)
        }

    // endregion

    // region Split-Screen Sheet Pane Metrics

    val sheetPaneFraction: Float
        get() = when (layoutClass) {
            ViewportLayoutClass.COMPACT_PORTRAIT,
            ViewportLayoutClass.WIDE_PHONE_PORTRAIT -> 0.43f
            ViewportLayoutClass.COMPACT_LANDSCAPE -> 0.44f
            ViewportLayoutClass.SQUARE_EXPANDED -> 0.45f
            ViewportLayoutClass.TABLET_REGULAR -> if (widthDp >= 1020f) 0.46f else 0.45f
        }

    val sheetPaneMinHeight: Float
        get() = when (layoutClass) {
            ViewportLayoutClass.COMPACT_PORTRAIT,
            ViewportLayoutClass.WIDE_PHONE_PORTRAIT -> 210f
            ViewportLayoutClass.COMPACT_LANDSCAPE -> 112f
            ViewportLayoutClass.SQUARE_EXPANDED -> 220f
            ViewportLayoutClass.TABLET_REGULAR -> if (widthDp >= 1020f) 250f else 220f
        }

    val sheetPaneMaxHeight: Float
        get() = when (layoutClass) {
            ViewportLayoutClass.COMPACT_PORTRAIT,
            ViewportLayoutClass.WIDE_PHONE_PORTRAIT -> 350f
            ViewportLayoutClass.COMPACT_LANDSCAPE -> 220f
            ViewportLayoutClass.SQUARE_EXPANDED -> 370f
            ViewportLayoutClass.TABLET_REGULAR -> if (widthDp >= 1020f) 396f else 370f
        }

    fun sheetPaneHeight(stageHeightDp: Float): Float {
        val safeStage = max(120f, stageHeightDp)
        val hinge = hingeBounds
        if (foldState.posture == FoldPosture.HALF_OPENED_HORIZONTAL && hinge != null) {
            val hingeTop = hinge.top
            if (hingeTop in (safeStage * 0.25f)..(safeStage * 0.70f)) {
                return hingeTop
            }
        }
        val preferred = safeStage * sheetPaneFraction
        val dynamicMax = min(sheetPaneMaxHeight, safeStage * 0.50f)
        val dynamicMin = min(sheetPaneMinHeight, dynamicMax)
        return min(max(preferred, dynamicMin), dynamicMax)
    }

    // endregion

    // region Home Catalog Grid Metrics

    val homeColumnCount: Int
        get() {
            if (widthDp > heightDp) {
                if (widthDp >= 600f || fullBoundsWidth >= 640f) {
                    return 3
                }
                return 2
            }
            if (widthDp >= 980f) {
                return 3
            }
            if (layoutClass == ViewportLayoutClass.WIDE_PHONE_PORTRAIT) {
                return 2
            }
            val aspect = widthDp / max(1f, heightDp)
            val fullWidth = fullBoundsWidth
            val fullAspect = fullWidth / max(1f, fullBoundsHeight)
            if (fullWidth >= 450f ||
                widthDp >= 450f ||
                (fullWidth >= 420f && fullAspect >= 0.58f) ||
                (widthDp >= 420f && aspect >= 0.58f)
            ) {
                return 2
            }
            return 1
        }

    val isCompactTwoColumn: Boolean
        get() = homeColumnCount == 2 && widthDp < 600f

    val isCompactGridCard: Boolean
        get() = (homeColumnCount == 2 && widthDp < 600f) || (homeColumnCount >= 3 && widthDp < 920f)

    val homeHorizontalPadding: Float
        get() {
            if (homeColumnCount >= 3 && widthDp < 760f) return 9f
            if (homeColumnCount >= 3 && widthDp < 980f) return 13f
            if (isCompactTwoColumn) return if (widthDp < 420f) 12f else 14f
            return when (layoutClass) {
                ViewportLayoutClass.COMPACT_PORTRAIT,
                ViewportLayoutClass.WIDE_PHONE_PORTRAIT -> 14f
                ViewportLayoutClass.COMPACT_LANDSCAPE -> 16f
                ViewportLayoutClass.SQUARE_EXPANDED -> 18f
                ViewportLayoutClass.TABLET_REGULAR -> if (widthDp >= 980f) 26f else 20f
            }
        }

    val homeStartPadding: Float
        get() = edgeAdjustedHomePadding(safeAreaInsets.start)

    val homeEndPadding: Float
        get() = edgeAdjustedHomePadding(safeAreaInsets.end)

    val homeTopPadding: Float
        get() = (if (isCompactHeight) 4f else 6f) + topHudExtraPadding

    val homeGridSpacing: Float
        get() {
            if (homeColumnCount >= 3 && widthDp < 760f) return 8f
            if (homeColumnCount >= 3 && widthDp < 980f) return 12f
            if (isCompactTwoColumn) return 10f
            return when (layoutClass) {
                ViewportLayoutClass.COMPACT_PORTRAIT,
                ViewportLayoutClass.WIDE_PHONE_PORTRAIT -> 12f
                ViewportLayoutClass.COMPACT_LANDSCAPE -> 12f
                ViewportLayoutClass.SQUARE_EXPANDED -> 14f
                ViewportLayoutClass.TABLET_REGULAR -> if (widthDp >= 980f) 16f else 14f
            }
        }

    val homeCoverHeight: Float
        get() {
            if (homeColumnCount >= 3) {
                if (widthDp < 760f) return 62f
                if (widthDp < 980f) return 76f
                return 116f
            }
            if (isCompactTwoColumn) {
                return if (widthDp < 420f) 72f else 76f
            }
            return when (layoutClass) {
                ViewportLayoutClass.COMPACT_PORTRAIT,
                ViewportLayoutClass.WIDE_PHONE_PORTRAIT -> 104f
                ViewportLayoutClass.COMPACT_LANDSCAPE -> 96f
                ViewportLayoutClass.SQUARE_EXPANDED -> 108f
                ViewportLayoutClass.TABLET_REGULAR -> if (widthDp >= 980f) 116f else 108f
            }
        }

    val homeMaxContentWidth: Float?
        get() = if (isWide) 1320f else null

    // endregion

    // region Concert HUD & ControlBar Metrics

    val isHudSingleRow: Boolean
        get() = when (layoutClass) {
            ViewportLayoutClass.COMPACT_PORTRAIT,
            ViewportLayoutClass.WIDE_PHONE_PORTRAIT -> false
            ViewportLayoutClass.COMPACT_LANDSCAPE -> widthDp >= 560f
            ViewportLayoutClass.SQUARE_EXPANDED -> widthDp >= 620f
            ViewportLayoutClass.TABLET_REGULAR -> true
        }

    val isTightSingleRowHud: Boolean
        get() = isHudSingleRow && widthDp < 920f

    val showBackButtonLabel: Boolean
        get() = layoutClass == ViewportLayoutClass.TABLET_REGULAR && widthDp >= 1150f

    val showInfoButtonLabel: Boolean
        get() = layoutClass == ViewportLayoutClass.TABLET_REGULAR && widthDp >= 1220f

    val hudHorizontalPadding: Float
        get() = when (layoutClass) {
            ViewportLayoutClass.COMPACT_PORTRAIT,
            ViewportLayoutClass.WIDE_PHONE_PORTRAIT -> 12f
            ViewportLayoutClass.COMPACT_LANDSCAPE -> if (widthDp < 700f) 10f else 12f
            ViewportLayoutClass.SQUARE_EXPANDED -> if (widthDp < 720f) 12f else 16f
            ViewportLayoutClass.TABLET_REGULAR -> if (widthDp >= 1020f) 18f else 16f
        }

    val hudStartPadding: Float
        get() = edgeAdjustedHudPadding(safeAreaInsets.start)

    val hudEndPadding: Float
        get() = edgeAdjustedHudPadding(safeAreaInsets.end)

    val hudVerticalPadding: Float
        get() = when (layoutClass) {
            ViewportLayoutClass.COMPACT_PORTRAIT,
            ViewportLayoutClass.WIDE_PHONE_PORTRAIT -> 4.5f
            ViewportLayoutClass.COMPACT_LANDSCAPE -> 4f
            ViewportLayoutClass.SQUARE_EXPANDED -> if (isInnerExpandedLandscape) 5f else 5.5f
            ViewportLayoutClass.TABLET_REGULAR -> if (widthDp >= 980f) 7f else 5.5f
        }

    val hudTopPadding: Float
        get() = hudVerticalPadding + topHudExtraPadding

    val controlBarHorizontalPadding: Float
        get() = when (layoutClass) {
            ViewportLayoutClass.COMPACT_PORTRAIT,
            ViewportLayoutClass.WIDE_PHONE_PORTRAIT -> 10f
            ViewportLayoutClass.COMPACT_LANDSCAPE -> 8f
            ViewportLayoutClass.SQUARE_EXPANDED -> 14f
            ViewportLayoutClass.TABLET_REGULAR -> if (widthDp >= 1020f) 18f else 14f
        }

    val controlBarStartPadding: Float
        get() = edgeAdjustedControlBarPadding(safeAreaInsets.start)

    val controlBarEndPadding: Float
        get() = edgeAdjustedControlBarPadding(safeAreaInsets.end)

    val controlBarTopPadding: Float
        get() {
            if (isInnerExpandedLandscape) return 6f
            return when (layoutClass) {
                ViewportLayoutClass.COMPACT_PORTRAIT,
                ViewportLayoutClass.WIDE_PHONE_PORTRAIT -> 6f
                ViewportLayoutClass.COMPACT_LANDSCAPE -> 3f
                ViewportLayoutClass.SQUARE_EXPANDED -> 7f
                ViewportLayoutClass.TABLET_REGULAR -> if (widthDp >= 980f) 8f else 7f
            }
        }

    val controlBarBottomPadding: Float
        get() {
            val basePad = when {
                isInnerExpandedLandscape -> if (safeAreaInsets.bottom >= 20f) 18f else 8f
                isInnerExpanded && !isLandscape -> if (safeAreaInsets.bottom >= 24f) 20f else 10f
                layoutClass == ViewportLayoutClass.COMPACT_LANDSCAPE -> if (safeAreaInsets.bottom > 1f) 18f else 6f
                layoutClass == ViewportLayoutClass.TABLET_REGULAR -> if (safeAreaInsets.bottom > 1f) 18f else 8f
                isPortraitPhone -> if (safeAreaInsets.bottom >= 24f) 22f else max(8f, safeAreaInsets.bottom + 4f)
                else -> if (safeAreaInsets.bottom > 1f) 18f else 8f
            }
            // Android 3-button navigation bars (>= 40dp) need full clearance; iOS-style gesture bars (<= 36dp) keep exact parity.
            return if (safeAreaInsets.bottom > 36f) max(safeAreaInsets.bottom + 4f, basePad) else basePad
        }

    val waveformHeight: Float
        get() {
            if (isInnerExpandedLandscape) return 22f
            if (isInnerExpanded && !isLandscape) return 24f
            return when (layoutClass) {
                ViewportLayoutClass.COMPACT_LANDSCAPE -> 20f
                ViewportLayoutClass.COMPACT_PORTRAIT,
                ViewportLayoutClass.WIDE_PHONE_PORTRAIT,
                ViewportLayoutClass.SQUARE_EXPANDED,
                ViewportLayoutClass.TABLET_REGULAR -> 24f
            }
        }

    val stageOverlayUsesSeparateRows: Boolean
        get() = widthDp < 680f

    // endregion

    private fun edgeAdjustedHomePadding(inset: Float): Float {
        val base = homeHorizontalPadding
        if (inset >= 24f) return min(base, 12f)
        if (!needsTopBreathingSpace) return base
        val cornerTarget = when {
            homeColumnCount >= 3 && widthDp < 760f -> 11f
            isCompactGridCard || (homeColumnCount >= 3 && widthDp < 980f) -> 14f
            else -> 20f
        }
        return max(base, cornerTarget - inset)
    }

    private fun edgeAdjustedHudPadding(inset: Float): Float {
        val base = hudHorizontalPadding
        if (inset >= 24f) return min(base, 10f)
        if (!needsTopBreathingSpace) return base
        val cornerTarget = when {
            layoutClass == ViewportLayoutClass.COMPACT_LANDSCAPE -> if (widthDp < 700f) 14f else 20f
            isInnerExpandedLandscape -> 18f
            widthDp < 720f -> 16f
            else -> 22f
        }
        return max(base, cornerTarget - inset)
    }

    private fun edgeAdjustedControlBarPadding(inset: Float): Float {
        if (isInnerExpandedLandscape) {
            return if (inset >= 24f) 8f else 16f
        }
        val base = controlBarHorizontalPadding
        if (inset >= 24f) return min(base, 8f)
        val edgeTarget = 16f
        if (safeAreaInsets.bottom <= 1f && inset < edgeTarget) {
            return max(base, edgeTarget - inset)
        }
        return base
    }

    companion object {
        fun classify(
            widthDp: Float,
            heightDp: Float,
            safeAreaInsets: LayoutInsets = LayoutInsets(),
        ): ViewportLayoutClass {
            val width = max(1f, widthDp)
            val height = max(1f, heightDp)
            val shortSide = min(width, height)
            val longSide = max(width, height)
            val fullWidth = width + safeAreaInsets.start + safeAreaInsets.end
            val fullHeight = height + safeAreaInsets.top + safeAreaInsets.bottom
            val aspect = width / height
            val fullAspect = fullWidth / max(1f, fullHeight)

            if (height < 520f && width > height) {
                return ViewportLayoutClass.COMPACT_LANDSCAPE
            }
            if (width < 560f && height >= width) {
                val isWidePhone = fullWidth >= 450f ||
                    width >= 450f ||
                    (fullWidth >= 420f && fullAspect >= 0.58f) ||
                    (width >= 420f && aspect >= 0.58f)
                return if (isWidePhone) {
                    ViewportLayoutClass.WIDE_PHONE_PORTRAIT
                } else {
                    ViewportLayoutClass.COMPACT_PORTRAIT
                }
            }
            if (shortSide >= 560f && longSide >= 1050f) {
                return ViewportLayoutClass.TABLET_REGULAR
            }
            if (shortSide >= 520f) {
                return ViewportLayoutClass.SQUARE_EXPANDED
            }
            return if (width > height) {
                ViewportLayoutClass.COMPACT_LANDSCAPE
            } else {
                ViewportLayoutClass.COMPACT_PORTRAIT
            }
        }
    }
}
