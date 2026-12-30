package com.ypw.pianovis.app

import androidx.window.layout.FoldingFeature
import androidx.window.layout.WindowLayoutInfo

/**
 * Converts AndroidX WindowManager `WindowLayoutInfo` into pure-Kotlin dp `FoldState`.
 */
fun WindowLayoutInfo.toFoldState(density: Float): FoldState {
    val safeDensity = if (density > 0f) density else 1f
    val feature = displayFeatures.filterIsInstance<FoldingFeature>().firstOrNull()
        ?: return FoldState.Unknown

    val posture = when (feature.state) {
        FoldingFeature.State.FLAT -> FoldPosture.FLAT
        FoldingFeature.State.HALF_OPENED -> when (feature.orientation) {
            FoldingFeature.Orientation.HORIZONTAL -> FoldPosture.HALF_OPENED_HORIZONTAL
            FoldingFeature.Orientation.VERTICAL -> FoldPosture.HALF_OPENED_VERTICAL
            else -> FoldPosture.UNKNOWN
        }
        else -> FoldPosture.UNKNOWN
    }

    val bounds = feature.bounds
    val rect = LayoutRect(
        left = bounds.left / safeDensity,
        top = bounds.top / safeDensity,
        right = bounds.right / safeDensity,
        bottom = bounds.bottom / safeDensity,
    )

    return FoldState(
        posture = posture,
        hingeBounds = rect,
        isSeparating = feature.isSeparating,
    )
}
