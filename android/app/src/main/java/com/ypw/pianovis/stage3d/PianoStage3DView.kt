package com.ypw.pianovis.stage3d

import android.annotation.SuppressLint
import android.content.Context
import android.opengl.GLSurfaceView
import android.os.SystemClock
import android.util.Log
import android.view.MotionEvent
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import javax.microedition.khronos.egl.EGL10
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.egl.EGLDisplay
import kotlin.math.hypot

/**
 * Imperative controller allowing parent Compose UI or coordinators to reset camera,
 * toggle dark/light theme, wake/pause rendering, and request single frames cleanly.
 */
class PianoStageController internal constructor() {
    internal var glView: InteractivePianoGLSurfaceView? = null
    internal var renderer: PianoStageRenderer? = null

    fun resetCamera() {
        glView?.cancelActiveGestures()
        renderer?.resetCamera()
        glView?.requestRender()
    }

    fun requestRenderFrame() {
        glView?.requestRender()
    }

    fun setTheme(isDark: Boolean) {
        renderer?.setTheme(isDark)
        glView?.requestRender()
    }

    fun setRenderActive(active: Boolean) {
        renderer?.setRenderActive(active)
        glView?.let { v ->
            v.renderMode = if (active) GLSurfaceView.RENDERMODE_CONTINUOUSLY else GLSurfaceView.RENDERMODE_WHEN_DIRTY
            if (active) v.requestRender()
        }
    }
}

@Composable
fun rememberPianoStageController(): PianoStageController = remember { PianoStageController() }

/**
 * OpenGL ES 3.0 Compose 3D Piano Stage view with exact iOS multi-touch gesture parity:
 * - Single finger tap/slide on keys triggers free-play + glissando without fighting orbit drag;
 * - Single finger drag on empty background orbits 360° horizontally with clamped pitch;
 * - Second finger landing anywhere immediately cancels active keys and switches to pinch-zoom + pan;
 * - Double-tap on empty background resets camera to active preset.
 */
@Composable
fun PianoStage3DView(
    snapshot: StageFrameSnapshot,
    modifier: Modifier = Modifier,
    isDarkTheme: Boolean = true,
    renderActive: Boolean = true,
    cameraResetNonce: Int = 0,
    controller: PianoStageController = rememberPianoStageController(),
    onFreePlayKeyDown: (midi: Int, velocity: Double) -> Unit = { _, _ -> },
    onFreePlayKeyUp: (midi: Int) -> Unit = {},
    onCameraAdjustedChanged: ((Boolean) -> Unit)? = null
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current

    val stageView = remember(context) {
        InteractivePianoGLSurfaceView(context, isDarkTheme).also { view ->
            controller.glView = view
            controller.renderer = view.stageRenderer
        }
    }

    LaunchedEffect(onCameraAdjustedChanged) {
        stageView.onCameraAdjustedChanged = onCameraAdjustedChanged
    }
    LaunchedEffect(onFreePlayKeyDown, onFreePlayKeyUp) {
        stageView.onKeyDown = onFreePlayKeyDown
        stageView.onKeyUp = onFreePlayKeyUp
    }
    LaunchedEffect(snapshot) {
        stageView.stageRenderer.updateSnapshot(snapshot)
        if (renderActive) stageView.requestRender()
    }
    LaunchedEffect(isDarkTheme) {
        stageView.stageRenderer.setTheme(isDarkTheme)
        if (renderActive) stageView.requestRender()
    }
    LaunchedEffect(renderActive) {
        controller.setRenderActive(renderActive)
    }
    LaunchedEffect(cameraResetNonce) {
        if (cameraResetNonce > 0) {
            controller.resetCamera()
        }
    }

    DisposableEffect(lifecycleOwner, stageView) {
        val observer = LifecycleEventObserver { _, event ->
            when (event) {
                Lifecycle.Event.ON_RESUME -> {
                    stageView.stageRenderer.setRenderActive(renderActive)
                    try {
                        stageView.onResume()
                    } catch (t: Throwable) {
                        Log.w("PianoStage3DView", "onResume warning: ${t.message}")
                    }
                }
                Lifecycle.Event.ON_PAUSE -> {
                    stageView.cancelActiveGestures()
                    stageView.stageRenderer.setRenderActive(false)
                    try {
                        stageView.onPause()
                    } catch (t: Throwable) {
                        Log.w("PianoStage3DView", "onPause warning: ${t.message}")
                    }
                }
                else -> Unit
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
            stageView.cancelActiveGestures()
            stageView.stageRenderer.setRenderActive(false)
            stageView.queueEvent {
                stageView.stageRenderer.release()
            }
            if (controller.glView === stageView) {
                controller.glView = null
                controller.renderer = null
            }
        }
    }

    AndroidView(
        factory = { stageView },
        modifier = modifier,
        update = { view ->
            view.stageRenderer.updateSnapshot(snapshot)
            view.stageRenderer.setTheme(isDarkTheme)
        }
    )
}

/**
 * Custom GLSurfaceView configured for OpenGL ES 3.0 with safe EGL depth fallback for emulators
 * (including SwiftShader) and exact iOS-parity multi-touch piano / camera arbitration.
 */
@SuppressLint("ViewConstructor")
internal class InteractivePianoGLSurfaceView(
    context: Context,
    initialDarkTheme: Boolean
) : GLSurfaceView(context) {

    var onKeyDown: ((Int, Double) -> Unit)? = null
    var onKeyUp: ((Int) -> Unit)? = null
    var onCameraAdjustedChanged: ((Boolean) -> Unit)? = null

    val stageRenderer = PianoStageRenderer(
        context = context.applicationContext,
        initialDarkTheme = initialDarkTheme,
        onCameraAdjustedChanged = { adjusted ->
            post { onCameraAdjustedChanged?.invoke(adjusted) }
        }
    )

    private val density = context.resources.displayMetrics.density.coerceAtLeast(1f)
    private val activeKeyByPointer = HashMap<Int, Int>(8)
    private val pointerPos = HashMap<Int, Pair<Float, Float>>(8)
    private var orbitPointerId: Int? = null
    private var orbitStartX = 0f
    private var orbitStartY = 0f
    private var lastOrbitX = 0f
    private var lastOrbitY = 0f
    private var orbitTravel = 0f
    private var orbitEngaged = false

    private var twoFingerActive = false
    private var pinchIdA: Int? = null
    private var pinchIdB: Int? = null
    private var lastPinchDist = 0f
    private var lastPinchMidX = 0f
    private var lastPinchMidY = 0f

    private var lastEmptyTapTimeMs = 0L
    private var lastEmptyTapX = 0f
    private var lastEmptyTapY = 0f

    init {
        setEGLContextClientVersion(3)
        setEGLConfigChooser(MultisampleConfigChooser())
        preserveEGLContextOnPause = true
        setRenderer(stageRenderer)
        renderMode = RENDERMODE_CONTINUOUSLY
    }

    /**
     * Requests 4x MSAA with 24-bit depth, falling back gracefully to 2x MSAA -> 0x MSAA (24-bit)
     * -> 0x MSAA (16-bit) so hardware GPUs and emulators both obtain the sharpest supported config.
     */
    private class MultisampleConfigChooser : EGLConfigChooser {
        override fun chooseConfig(egl: EGL10, display: EGLDisplay): EGLConfig {
            val tiers = arrayOf(
                intArrayOf(
                    EGL10.EGL_RENDERABLE_TYPE, EGL_OPENGL_ES2_BIT,
                    EGL10.EGL_RED_SIZE, 8,
                    EGL10.EGL_GREEN_SIZE, 8,
                    EGL10.EGL_BLUE_SIZE, 8,
                    EGL10.EGL_ALPHA_SIZE, 8,
                    EGL10.EGL_DEPTH_SIZE, 24,
                    EGL10.EGL_SAMPLE_BUFFERS, 1,
                    EGL10.EGL_SAMPLES, 4,
                    EGL10.EGL_NONE
                ),
                intArrayOf(
                    EGL10.EGL_RENDERABLE_TYPE, EGL_OPENGL_ES2_BIT,
                    EGL10.EGL_RED_SIZE, 8,
                    EGL10.EGL_GREEN_SIZE, 8,
                    EGL10.EGL_BLUE_SIZE, 8,
                    EGL10.EGL_ALPHA_SIZE, 8,
                    EGL10.EGL_DEPTH_SIZE, 24,
                    EGL10.EGL_SAMPLE_BUFFERS, 1,
                    EGL10.EGL_SAMPLES, 2,
                    EGL10.EGL_NONE
                ),
                intArrayOf(
                    EGL10.EGL_RENDERABLE_TYPE, EGL_OPENGL_ES2_BIT,
                    EGL10.EGL_RED_SIZE, 8,
                    EGL10.EGL_GREEN_SIZE, 8,
                    EGL10.EGL_BLUE_SIZE, 8,
                    EGL10.EGL_ALPHA_SIZE, 8,
                    EGL10.EGL_DEPTH_SIZE, 24,
                    EGL10.EGL_NONE
                ),
                intArrayOf(
                    EGL10.EGL_RENDERABLE_TYPE, EGL_OPENGL_ES2_BIT,
                    EGL10.EGL_RED_SIZE, 8,
                    EGL10.EGL_GREEN_SIZE, 8,
                    EGL10.EGL_BLUE_SIZE, 8,
                    EGL10.EGL_ALPHA_SIZE, 8,
                    EGL10.EGL_DEPTH_SIZE, 16,
                    EGL10.EGL_NONE
                )
            )
            val numConfig = IntArray(1)
            val valArr = IntArray(1)
            fun attr(cfg: EGLConfig, key: Int): Int {
                return if (egl.eglGetConfigAttrib(display, cfg, key, valArr)) valArr[0] else 0
            }

            for (spec in tiers) {
                if (!egl.eglChooseConfig(display, spec, null, 0, numConfig) || numConfig[0] <= 0) {
                    continue
                }
                val configs = arrayOfNulls<EGLConfig>(numConfig[0])
                if (!egl.eglChooseConfig(display, spec, configs, configs.size, numConfig) || numConfig[0] <= 0) {
                    continue
                }
                val best = configs.filterNotNull()
                    .filter {
                        attr(it, EGL10.EGL_RED_SIZE) >= 8 &&
                            attr(it, EGL10.EGL_GREEN_SIZE) >= 8 &&
                            attr(it, EGL10.EGL_BLUE_SIZE) >= 8 &&
                            attr(it, EGL10.EGL_DEPTH_SIZE) >= 16
                    }
                    .maxWithOrNull(
                        compareBy<EGLConfig> { attr(it, EGL10.EGL_SAMPLES) }
                            .thenBy { attr(it, EGL10.EGL_DEPTH_SIZE) }
                            .thenBy { attr(it, EGL10.EGL_ALPHA_SIZE) }
                    )
                if (best != null) {
                    val chosenSamples = attr(best, EGL10.EGL_SAMPLES)
                    val chosenDepth = attr(best, EGL10.EGL_DEPTH_SIZE)
                    val chosenBufs = attr(best, EGL10.EGL_SAMPLE_BUFFERS)
                    Log.i(
                        "PianoStage3DView",
                        "EGL config selected: sampleBuffers=$chosenBufs samples=$chosenSamples depth=$chosenDepth"
                    )
                    return best
                }
            }
            throw IllegalArgumentException("No suitable EGLConfig found for PianoStage3DView")
        }

        private companion object {
            const val EGL_OPENGL_ES2_BIT = 4
        }
    }

    fun cancelActiveGestures() {
        releaseAllActiveKeys()
        pointerPos.clear()
        orbitPointerId = null
        orbitTravel = 0f
        orbitEngaged = false
        twoFingerActive = false
        pinchIdA = null
        pinchIdB = null
        lastPinchDist = 0f
        lastEmptyTapTimeMs = 0L
        stageRenderer.setGestureActive(false)
    }

    private fun releaseAllActiveKeys() {
        if (activeKeyByPointer.isEmpty()) return
        for (midi in activeKeyByPointer.values.toList()) {
            onKeyUp?.invoke(midi)
        }
        activeKeyByPointer.clear()
    }

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouchEvent(event: MotionEvent): Boolean {
        val action = event.actionMasked
        val idx = event.actionIndex
        val pointerId = event.getPointerId(idx)

        // Update tracked coordinates
        when (action) {
            MotionEvent.ACTION_DOWN, MotionEvent.ACTION_POINTER_DOWN -> {
                for (i in 0 until event.pointerCount) {
                    pointerPos[event.getPointerId(i)] = event.getX(i) to event.getY(i)
                }
            }
            MotionEvent.ACTION_MOVE -> {
                for (i in 0 until event.pointerCount) {
                    pointerPos[event.getPointerId(i)] = event.getX(i) to event.getY(i)
                }
            }
        }

        when (action) {
            MotionEvent.ACTION_DOWN -> {
                val x = event.getX(0)
                val y = event.getY(0)
                val hit = stageRenderer.hitTestKey(x, y)
                if (hit != null) {
                    lastEmptyTapTimeMs = 0L
                    activeKeyByPointer[pointerId] = hit.first
                    onKeyDown?.invoke(hit.first, hit.second)
                } else {
                    orbitPointerId = pointerId
                    orbitStartX = x; orbitStartY = y
                    lastOrbitX = x; lastOrbitY = y
                    orbitTravel = 0f
                    orbitEngaged = false
                    stageRenderer.setGestureActive(true)
                }
                return true
            }

            MotionEvent.ACTION_POINTER_DOWN -> {
                if (event.pointerCount >= 2) {
                    // Second finger anywhere immediately cancels active keys & promotes to 2-finger pinch + pan
                    releaseAllActiveKeys()
                    orbitPointerId = null
                    orbitTravel = 0f
                    orbitEngaged = false
                    lastEmptyTapTimeMs = 0L
                    twoFingerActive = true
                    stageRenderer.setGestureActive(true)
                    initPinch(event)
                }
                return true
            }

            MotionEvent.ACTION_MOVE -> {
                if (twoFingerActive || event.pointerCount >= 2) {
                    if (pinchIdA == null || pinchIdB == null) initPinch(event)
                    val a = pinchIdA?.let { pointerPos[it] }
                    val b = pinchIdB?.let { pointerPos[it] }
                    if (a != null && b != null) {
                        val dist = hypot(b.first - a.first, b.second - a.second).coerceAtLeast(1f)
                        val midX = (a.first + b.first) * 0.5f
                        val midY = (a.second + b.second) * 0.5f
                        if (lastPinchDist > 0f) {
                            val ratio = lastPinchDist / dist
                            stageRenderer.applyTwoFingerGesture(ratio, midX - lastPinchMidX, midY - lastPinchMidY, density)
                            requestRender()
                        }
                        lastPinchDist = dist
                        lastPinchMidX = midX
                        lastPinchMidY = midY
                    }
                    return true
                }

                // Single-finger drag: orbit OR piano key glissando
                val op = orbitPointerId
                if (op != null) {
                    val p = pointerPos[op]
                    if (p != null) {
                        val dx = p.first - lastOrbitX
                        val dy = p.second - lastOrbitY
                        lastOrbitX = p.first
                        lastOrbitY = p.second
                        orbitTravel += hypot(dx, dy)
                        if (!orbitEngaged && orbitTravel >= 3f * density) orbitEngaged = true
                        if (orbitEngaged && (kotlin.math.abs(dx) > 0.1f || kotlin.math.abs(dy) > 0.1f)) {
                            stageRenderer.applyOrbitDelta(dx, dy, density)
                            requestRender()
                        }
                    }
                    return true
                }

                for (i in 0 until event.pointerCount) {
                    val pid = event.getPointerId(i)
                    val prevMidi = activeKeyByPointer[pid] ?: continue
                    val hit = stageRenderer.hitTestKey(event.getX(i), event.getY(i))
                    if (hit != null) {
                        if (hit.first != prevMidi) {
                            onKeyUp?.invoke(prevMidi)
                            activeKeyByPointer[pid] = hit.first
                            onKeyDown?.invoke(hit.first, hit.second)
                        }
                    } else {
                        activeKeyByPointer.remove(pid)
                        onKeyUp?.invoke(prevMidi)
                    }
                }
                return true
            }

            MotionEvent.ACTION_POINTER_UP -> {
                val upMidi = activeKeyByPointer.remove(pointerId)
                if (upMidi != null) onKeyUp?.invoke(upMidi)
                pointerPos.remove(pointerId)
                if (pointerId == pinchIdA || pointerId == pinchIdB) {
                    pinchIdA = null
                    pinchIdB = null
                    lastPinchDist = 0f
                }
                return true
            }

            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                val isCancel = action == MotionEvent.ACTION_CANCEL
                val upMidi = activeKeyByPointer.remove(pointerId)
                if (upMidi != null) onKeyUp?.invoke(upMidi)
                releaseAllActiveKeys()

                val endX = event.getX(idx)
                val endY = event.getY(idx)
                val wasOrbit = orbitPointerId == pointerId
                val netDisp = hypot(endX - orbitStartX, endY - orbitStartY)

                if (!isCancel && !twoFingerActive && wasOrbit &&
                    orbitTravel < 8f * density && netDisp < 8f * density
                ) {
                    val now = SystemClock.uptimeMillis()
                    val distPrev = hypot(endX - lastEmptyTapX, endY - lastEmptyTapY)
                    if (now - lastEmptyTapTimeMs < 350L && distPrev < 44f * density) {
                        lastEmptyTapTimeMs = 0L
                        stageRenderer.resetCamera()
                        requestRender()
                    } else {
                        lastEmptyTapTimeMs = now
                        lastEmptyTapX = endX
                        lastEmptyTapY = endY
                    }
                } else if (isCancel || twoFingerActive) {
                    lastEmptyTapTimeMs = 0L
                }

                pointerPos.clear()
                orbitPointerId = null
                orbitTravel = 0f
                orbitEngaged = false
                twoFingerActive = false
                pinchIdA = null
                pinchIdB = null
                lastPinchDist = 0f
                stageRenderer.setGestureActive(false)
                return true
            }
        }
        return super.onTouchEvent(event)
    }

    private fun initPinch(event: MotionEvent) {
        if (event.pointerCount < 2) return
        pinchIdA = event.getPointerId(0)
        pinchIdB = event.getPointerId(1)
        val ax = event.getX(0); val ay = event.getY(0)
        val bx = event.getX(1); val by = event.getY(1)
        lastPinchDist = hypot(bx - ax, by - ay).coerceAtLeast(1f)
        lastPinchMidX = (ax + bx) * 0.5f
        lastPinchMidY = (ay + by) * 0.5f
    }
}
