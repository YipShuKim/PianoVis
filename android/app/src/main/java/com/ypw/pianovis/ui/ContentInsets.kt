package com.ypw.pianovis.ui

import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.tappableElement
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.waterfall
import androidx.compose.runtime.Composable

internal fun contentInsets(
    safeDrawing: WindowInsets,
    navigationBars: WindowInsets,
    tappableElement: WindowInsets,
    waterfall: WindowInsets = WindowInsets(0, 0, 0, 0),
): WindowInsets = safeDrawing.union(navigationBars).union(tappableElement).union(waterfall)

@Composable
internal fun pianoContentInsets(): WindowInsets = contentInsets(
    // safeDrawing includes status/caption bars, display cutouts and IME.
    WindowInsets.safeDrawing,
    WindowInsets.navigationBars,
    WindowInsets.tappableElement,
    WindowInsets.waterfall,
)
