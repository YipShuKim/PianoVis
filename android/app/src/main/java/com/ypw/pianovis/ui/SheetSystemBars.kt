package com.ypw.pianovis.ui

import android.os.Build
import android.view.Window
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.view.WindowCompat

/**
 * Keeps Material3 ModalBottomSheet dialog window status/navigation bar icons
 * synchronized with the app's dark/light theme instead of resetting to light defaults.
 */
@Composable
internal fun SyncSheetSystemBars(
    isDarkTheme: Boolean,
    navBarColor: Color,
) {
    val view = LocalView.current
    SideEffect {
        val window: Window? = (view.parent as? DialogWindowProvider)?.window
        if (window != null) {
            val controller = WindowCompat.getInsetsController(window, view)
            controller.isAppearanceLightStatusBars = !isDarkTheme
            controller.isAppearanceLightNavigationBars = !isDarkTheme
            @Suppress("DEPRECATION")
            window.navigationBarColor = navBarColor.toArgb()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                window.isNavigationBarContrastEnforced = false
            }
        }
    }
}
