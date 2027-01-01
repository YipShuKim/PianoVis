package com.ypw.pianovis.stage3d

import android.content.Context
import android.opengl.GLES30
import android.opengl.GLSurfaceView
import android.os.SystemClock
import android.util.Log
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import java.nio.ShortBuffer
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10
import kotlin.math.PI
import kotlin.math.asin
import kotlin.math.atan
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.tan

/**
 * Full OpenGL ES 3.0 3D piano stage renderer achieving visual & interaction parity with iOS SceneKit:
 * - Tabletop 88-key grand piano chassis (no legs, no bottom pedal lyre), curved cheek blocks,
 *   crimson felt strip, champagne-gold trim, PIANOVIS nameplate, animated brass sustain damper rail.
 * - Single-batch 52 white + 36 black keys with smooth pivot dip, glowing highlights, front LED strips,
 *   and expanding radial ripple pools.
 * - Curved-shoulder chamfered glass waterfall note bars with strict runway depth clipping, horizon fade,
 *   scrolling measure/beat grid lines, dynamic strike rail, impact sparks, and crisp upright atlas badges.
 * - Dual-pass Fresnel translucent 25-bone GLB crystal hands (depth prepass + crystal alpha pass).
 * - 3 camera presets (`CLASSIC`, `PERFORMER`, `CINEMATIC`), unified 38° vFov, closed-form Z shift
 *   for all 5 form factors, smooth damping, and SwiftShader-safe GL error guards.
 */
class PianoStageRenderer(
    private val context: Context,
    initialDarkTheme: Boolean = true,
    private val onCameraAdjustedChanged: ((Boolean) -> Unit)? = null
) : GLSurfaceView.Renderer {
    companion object {
        private const val TAG = "PianoStageRenderer"
        private const val UNIFIED_VFOV_DEG = 38.0f
        private const val USER_ZOOM_MIN = 0.52f
        private const val USER_ZOOM_MAX = 1.65f
        private const val USER_PAN_X_LIMIT = StageMetrics.KEYBOARD_TOTAL_WIDTH * 0.45f
        private const val USER_PAN_Z_LIMIT = 6.0f
        private const val CAMERA_PITCH_MIN = 0.06f
        private const val CAMERA_PITCH_MAX = 1.54f
        private const val CAMERA_DIST_MIN = 2.6f
        private const val CAMERA_DIST_MAX = 48.0f
        private const val SHEET_MAX_HFOV_DEG = 64.0f
        private const val WATERFALL_MAX_HFOV_DEG = 72.0f
        private const val MAX_WATERFALL_BARS = 320
        private const val MAX_GRID_LINES = 160
        private const val MAX_BADGES = 320
        private const val MAX_SPARKS = 64
        private const val MAX_RIPPLES = 36
        private const val MAX_LED_STRIPS = 88

        internal fun offscreenSampleCount(defaultSamples: Int, maxSamples: Int): Int {
            val samples = min(4, maxSamples)
            return if (samples >= 2 && samples > defaultSamples) samples else 0
        }

        internal data class BaseCameraTarget(
            val pos: Vec3,
            val lookAt: Vec3,
            val baseYaw: Float,
            val basePitch: Float,
            val baseDist: Float,
            val effectiveVFovDeg: Float
        )

        /**
         * Shared optics-accurate camera framing across phone portrait, foldable square,
         * tablet split-pane, and wide landscape viewports.
         * Caps horizontal FOV (64° Sheet / 72° Waterfall) by narrowing vertical FOV on wide
         * strips so cheek blocks remain dignified and straight instead of flaring like a fisheye.
         */
        internal fun computeBaseCameraTarget(
            width: Int,
            height: Int,
            mode: StageVisualMode,
            cameraPreset: StageCameraPreset,
            songCenterX: Float,
            songSpanWidth: Float,
            elapsedPlayTime: Float = 0f
        ): BaseCameraTarget {
            val aspect = max(0.35f, width.toFloat() / max(1, height).toFloat())
            val tanHalfBaseV = tan(UNIFIED_VFOV_DEG * PI.toFloat() / 360f)
            val maxHFovDeg = if (mode == StageVisualMode.SHEET) SHEET_MAX_HFOV_DEG else WATERFALL_MAX_HFOV_DEG
            val tanHalfMaxH = tan(maxHFovDeg * PI.toFloat() / 360f)
            val tanHalfV = min(tanHalfBaseV, tanHalfMaxH / aspect)
            val vFovRad = 2f * atan(tanHalfV)
            val effectiveVFovDeg = vFovRad * 180f / PI.toFloat()
            val tanHalfH = tanHalfV * aspect

            val songPaddedSpan = min(
                StageMetrics.KEYBOARD_TOTAL_WIDTH + 0.22f,
                max(4.6f, songSpanWidth + 1.4f)
            )
            val isWide = aspect >= 1.4f
            val paddedSpan = if (isWide) {
                max(songPaddedSpan, StageMetrics.KEYBOARD_TOTAL_WIDTH + 1.45f)
            } else {
                songPaddedSpan
            }
            val halfSpan = paddedSpan * 0.5f
            val fillRatio = if (mode == StageVisualMode.SHEET && isWide) {
                0.95f
            } else if (mode == StageVisualMode.SHEET) {
                0.94f
            } else {
                0.96f
            }
            val baseDist = max(
                4.4f,
                min(18.5f, halfSpan / max(0.28f, tanHalfH * fillRatio))
            )

            val keyFrontZ = StageMetrics.KEY_FRONT_Z
            val keyTopY = StageMetrics.WHITE_KEY_TOP_Y
            val wideFactor = ((aspect - 1.35f) / 0.45f).coerceIn(0f, 1f)

            var cx = if (isWide) 0f else songCenterX
            var bPos: Vec3
            var bLook: Vec3
            var finalDist = baseDist

            if (mode == StageVisualMode.SHEET) {
                val narrow = ((1.65f - aspect) / 0.65f).coerceIn(0f, 1f)
                val yK = 0.88f + narrow * 0.06f
                val zK = 0.40f - narrow * 0.06f
                var d = baseDist * (0.96f - narrow * 0.15f)

                if (!isWide) {
                    val refPos = Vec3(0f, 1.25f + d * yK, keyFrontZ + 0.32f + d * zK)
                    val refLook = Vec3(0f, keyTopY + 0.06f, -0.06f + narrow * 0.40f)
                    val refForward = (refLook - refPos).normalized()
                    val kbDepth = (Vec3(0f, keyTopY, 0.25f) - refPos).dot(refForward)
                    if (kbDepth > 1e-3f) {
                        val visHalfW = kbDepth * tanHalfH
                        val halfBoard = StageMetrics.KEYBOARD_TOTAL_WIDTH * 0.5f + 0.35f
                        val maxCx = max(0f, halfBoard - visHalfW * 0.98f)
                        cx = songCenterX.coerceIn(-maxCx, maxCx)
                    }
                }

                fun buildCentered(dVal: Float): Pair<Vec3, Vec3> {
                    var pos = Vec3(cx, 1.25f + dVal * yK, keyFrontZ + 0.32f + dVal * zK)
                    var look = Vec3(cx, keyTopY + 0.06f, -0.06f + narrow * 0.40f)
                    val fVec = look - pos
                    val fLen = max(1e-6f, fVec.length())
                    val fx = fVec.x / fLen; val fy = fVec.y / fLen; val fz = fVec.z / fLen
                    val rLen = max(1e-6f, hypot(fz, fx))
                    val rx = -fz / rLen; val rz = fx / rLen
                    val ux = -rz * fy; val uy = rz * fx - rx * fz; val uz = rx * fy

                    val midY = 0.04f
                    val midZ = 0.02f
                    val vx = cx - pos.x; val vy = midY - pos.y; val vz = midZ - pos.z
                    val depth = vx * fx + vy * fy + vz * fz
                    if (depth > 1e-3f) {
                        val upProj = vx * ux + vy * uy + vz * uz
                        val targetMidNdcY = 0.0f
                        val denom = targetMidNdcY * tanHalfV * fz - uz
                        if (kotlin.math.abs(denom) > 1e-4f) {
                            val shiftZ = ((targetMidNdcY * tanHalfV * depth - upProj) / denom).coerceIn(-4f, 4f)
                            pos = Vec3(pos.x, pos.y, pos.z + shiftZ)
                            look = Vec3(look.x, look.y, look.z + shiftZ)
                        }
                    }
                    return pos to look
                }

                val pair0 = buildCentered(d)
                bPos = pair0.first
                bLook = pair0.second

                // Pull back on ultra-wide short strips so back fallboard & front lip never clip vertically
                val fVec = bLook - bPos
                val fLen = max(1e-6f, fVec.length())
                val fx = fVec.x / fLen; val fy = fVec.y / fLen; val fz = fVec.z / fLen
                val rLen = max(1e-6f, hypot(fz, fx))
                val rx = -fz / rLen; val rz = fx / rLen
                val ux = -rz * fy; val uy = rz * fx - rx * fz; val uz = rx * fy
                fun projNdcY(py: Float, pz: Float): Float {
                    val vx = cx - bPos.x; val vy = py - bPos.y; val vz = pz - bPos.z
                    val depth = max(1e-3f, vx * fx + vy * fy + vz * fz)
                    return (vx * ux + vy * uy + vz * uz) / (depth * tanHalfV)
                }
                val yTop = projNdcY(0.42f, -0.92f)
                val yBot = projNdcY(-0.36f, 0.96f)
                val vMax = max(kotlin.math.abs(yTop), kotlin.math.abs(yBot))
                if (vMax > 0.94f) {
                    d *= (vMax / 0.92f)
                    val pair1 = buildCentered(d)
                    bPos = pair1.first
                    bLook = pair1.second
                }
                finalDist = d
            } else {
                when (cameraPreset) {
                    StageCameraPreset.PERFORMER -> {
                        val d = baseDist * 1.01f
                        val shiftZ = 0.088f * wideFactor * baseDist
                        bPos = Vec3(cx, 1.45f + d * 0.72f, keyFrontZ + 0.5f + d * 0.5f)
                        bLook = Vec3(cx, keyTopY + 0.06f, -0.95f - shiftZ)
                    }
                    StageCameraPreset.CINEMATIC -> {
                        val driftX = sin(elapsedPlayTime * 0.18f) * 1.15f
                        val driftY = cos(elapsedPlayTime * 0.14f) * 0.16f
                        val d = baseDist * 1.02f
                        val shiftZ = 0.115f * wideFactor * baseDist
                        bPos = Vec3(cx - 2.1f + driftX, 1.35f + d * 0.58f + driftY, keyFrontZ + 0.6f + d * 0.64f)
                        bLook = Vec3(cx + 0.1f, keyTopY + 0.16f, -1.25f - shiftZ)
                    }
                    StageCameraPreset.CLASSIC -> {
                        val d = baseDist * 0.875f
                        bPos = Vec3(cx, 1.55f + d * 0.92f, keyFrontZ + 0.25f + d * 0.42f)
                        bLook = Vec3(cx, keyTopY + 0.08f, -1.55f)
                    }
                }

                // Closed-form pure-Z shift eliminating bottom dark void while preserving perspective
                val fVec = bLook - bPos
                val fLen = max(1e-6f, fVec.length())
                val fx = fVec.x / fLen; val fy = fVec.y / fLen; val fz = fVec.z / fLen
                val rLen = max(1e-6f, hypot(fz, fx))
                val rx = -fz / rLen; val rz = fx / rLen
                val ux = -rz * fy; val uy = rz * fx - rx * fz; val uz = rx * fy
                val vx = cx - bPos.x; val vy = keyTopY + 0.32f - bPos.y; val vz = keyFrontZ + 1.55f - bPos.z
                val depth = vx * fx + vy * fy + vz * fz
                if (depth > 1e-3f) {
                    val upProj = vx * ux + vy * uy + vz * uz
                    val curNdcY = upProj / (depth * tanHalfV)
                    val sqBoost = when {
                        aspect in 0.65f..1.25f -> 1f
                        aspect < 0.65f -> ((aspect - 0.45f) / 0.20f).coerceIn(0.5f, 1f)
                        else -> ((1.45f - aspect) / 0.20f).coerceIn(0f, 1f)
                    }
                    val targetNdcY = -0.84f - 0.05f * sqBoost
                    if (curNdcY > targetNdcY) {
                        val denom = uz - targetNdcY * tanHalfV * fz
                        if (kotlin.math.abs(denom) > 1e-4f) {
                            val shiftZ = ((targetNdcY * tanHalfV * depth - upProj) / denom).coerceIn(0f, 12f)
                            bPos = Vec3(bPos.x, bPos.y, bPos.z - shiftZ)
                            bLook = Vec3(bLook.x, bLook.y, bLook.z - shiftZ)
                        }
                    }
                }
            }

            val off = bPos - bLook
            val baseR = max(0.001f, off.length())
            val baseYaw = atan2(off.x, off.z)
            val basePitch = asin((off.y / baseR).coerceIn(-0.999f, 0.999f))
            return BaseCameraTarget(bPos, bLook, baseYaw, basePitch, finalDist, effectiveVFovDeg)
        }
    }

    // Thread-safe shared state between UI/touch thread and GL thread
    private val lock = Any()
    private var snapshot: StageFrameSnapshot = StageFrameSnapshot.Empty
    private var isDarkTheme: Boolean = initialDarkTheme
    private var renderActive: Boolean = true

    private var targetZoom = 1.0f
    private var targetPanX = 0f
    private var targetPanZ = 0f
    private var targetYawDelta = 0f
    private var targetPitchDelta = 0f
    private var baseYawHint = 0f
    private var basePitchHint = 0.85f
    private var resetRequested = false
    private var userGestureActive = false
    private var lastReportedAdjusted = false

    // Viewport & matrices (GL thread only, synchronized snapshot for touch raycast)
    private var viewWidth = 1
    private var viewHeight = 1
    private val projMatrix = FloatArray(16)
    private val viewMatrix = FloatArray(16)
    private val projViewMatrix = FloatArray(16)
    private val invProjViewMatrix = FloatArray(16)
    private val lastRayInvPV = FloatArray(16)
    private val rayLock = Any()

    // Reusable scratch matrices & vectors
    private val mvpMatrix = FloatArray(16)
    private val modelMatrix = FloatArray(16)
    private val mvMatrix = FloatArray(16)
    private val runwayModel = FloatArray(16)
    private val runwayRot = FloatArray(16)
    private val runwayTrans = FloatArray(16)
    private val damperModel = FloatArray(16)
    private val identityMat = FloatArray(16).also { Mat4.setIdentity(it) }
    private val camPosArr = FloatArray(3)
    private val keyDirDark = floatArrayOf(0.2007f, 0.8027f, 0.5619f)
    private val rimDir = floatArrayOf(-0.56f, 0.50f, -0.66f)

    // Smoothed camera state
    private var camInitialized = false
    private var lastViewportW = -1
    private var lastViewportH = -1
    private var lastMode: StageVisualMode? = null
    private var lastPreset: StageCameraPreset? = null
    private var curZoom = 1.0f
    private var curPanX = 0f
    private var curPanZ = 0f
    private var curYawDelta = 0f
    private var curPitchDelta = 0f
    private var smoothedBasePos = Vec3(0f, 10.1f, 4.1f)
    private var smoothedBaseLook = Vec3(0f, 0.3f, -1.75f)
    private var curCamPos = Vec3(0f, 10.1f, 4.1f)
    private var curLookAt = Vec3(0f, 0.3f, -1.75f)
    private var curVFovDeg = UNIFIED_VFOV_DEG
    private var elapsedPlayTime = 0f
    private var lastFrameNanos = 0L
    private var pulsePhase = 0f
    private var waterfallOpacity = 1f
    private var damperLift = 0f
    private var lastAppliedThemeDark: Boolean? = null
    private var lastSongId = ""
    private var lastBadgeMode: StageNoteBadgeMode? = null
    private var lastSolfegeSystem: StageSolfegeSystem? = null

    // GL Programs
    private var progChassis = 0
    private var progFloor = 0
    private var progKeys = 0
    private var progColorAlpha = 0
    private var progTextured = 0
    private var progWaterfallBar = 0
    private var progBillboard = 0
    private var progHandDepth = 0
    private var progHandCrystal = 0

    // Cached GL uniform locations (eliminates per-frame JNI string lookups)
    private var uFloorMVP = -1
    private var uFloorCamPos = -1
    private var uFloorBase = -1
    private var uFloorSpec = -1
    private var uFloorShininess = -1
    private var uFloorFogColor = -1
    private var uFloorFogStart = -1
    private var uFloorFogEnd = -1

    private var uChassisMVP = -1
    private var uChassisModel = -1
    private var uChassisCamPos = -1
    private var uChassisBaseColor = -1
    private var uChassisSpecColor = -1
    private var uChassisEmissionColor = -1
    private var uChassisEmissionIntensity = -1
    private var uChassisShininess = -1
    private var uChassisAmbientColor = -1
    private var uChassisKeyDir = -1
    private var uChassisKeyColor = -1
    private var uChassisRimDir = -1
    private var uChassisRimColor = -1
    private var uChassisFogColor = -1
    private var uChassisFogStart = -1
    private var uChassisFogEnd = -1
    private var uChassisAlpha = -1

    private var uKeysMVP = -1
    private var uKeysCamPos = -1
    private var uKeysSpecColor = -1
    private var uKeysShininess = -1
    private var uKeysAmbientColor = -1
    private var uKeysKeyDir = -1
    private var uKeysKeyColor = -1
    private var uKeysRimDir = -1
    private var uKeysRimColor = -1
    private var uKeysFogColor = -1
    private var uKeysFogStart = -1
    private var uKeysFogEnd = -1

    private var uColorAlphaMVP = -1
    private var uColorAlphaOpacityScale = -1

    private var uTexturedMVP = -1
    private var uTexturedTex = -1
    private var uTexturedTint = -1

    private var uBarMVP = -1
    private var uBarModel = -1
    private var uBarCamPos = -1
    private var uBarRhBase = -1
    private var uBarRhBright = -1
    private var uBarLhBase = -1
    private var uBarLhBright = -1
    private var uBarHorizonCol = -1
    private var uBarVisAlpha = -1
    private var uBarExposure = -1

    private var uBillboardMV = -1
    private var uBillboardProj = -1
    private var uBillboardTex = -1
    private var uBillboardOpacityScale = -1

    private var uHandDepthProjView = -1
    private var uHandDepthArmature = -1
    private var uHandDepthJoints = -1

    private var uHandCrystalProjView = -1
    private var uHandCrystalArmature = -1
    private var uHandCrystalJoints = -1
    private var uHandCrystalCamPos = -1
    private var uHandCrystalBrightColor = -1
    private var uHandCrystalBaseColor = -1
    private var uHandCrystalRimColor = -1
    private var uHandCrystalInteriorAlpha = -1
    private var uHandCrystalOpacity = -1
    private var uHandCrystalRimBoost = -1
    private var uHandCrystalExposure = -1

    // Reusable per-frame scratch state (zero steady-state GC allocations)
    private val nextContactsScratch = HashMap<Int, String>(32)
    private val activeIdByMidiScratch = HashMap<Int, String>(32)
    private val runwayMvpScratch = FloatArray(16)
    private val runwayMvScratch = FloatArray(16)
    private val keyColLinScratch = FloatArray(3)
    private val ledCornersX = FloatArray(8)
    private val ledCornersY = FloatArray(8)
    private val ledCornersZ = FloatArray(8)
    private val ledFaces = arrayOf(
        intArrayOf(0, 1, 2, 3), intArrayOf(5, 4, 7, 6), intArrayOf(3, 2, 6, 7),
        intArrayOf(4, 5, 1, 0), intArrayOf(1, 5, 6, 2), intArrayOf(4, 0, 3, 7)
    )

    // Pre-allocated constant shader color/direction arrays (linearized sRGB matching HarmonyOS & iOS)
    private fun scaledLin(r: Float, g: Float, b: Float, scale: Float): FloatArray {
        val c = StageMetrics.srgbToLinear(r, g, b)
        return floatArrayOf(c[0] * scale, c[1] * scale, c[2] * scale)
    }

    private val keyDirLight = floatArrayOf(0.21f, 0.79f, 0.58f)
    private val fogDarkCol = StageMetrics.srgbToLinear(0.024f, 0.031f, 0.055f)     // #06080E
    private val fogLightCol = StageMetrics.srgbToLinear(0.902f, 0.918f, 0.949f)    // #E6EAF2 silver-slate studio
    private val ambDarkCol = scaledLin(0.831f, 0.890f, 0.973f, 0.34f)
    private val ambLightCol = floatArrayOf(0.52f, 0.54f, 0.58f)
    private val keyDarkCol = scaledLin(1.0f, 0.953f, 0.863f, 0.98f)
    private val keyLightCol = scaledLin(1.0f, 0.973f, 0.922f, 0.82f)
    private val rimDarkCol = scaledLin(0.576f, 0.773f, 0.992f, 0.78f)
    private val rimLightCol = scaledLin(0.859f, 0.918f, 0.996f, 0.45f)
    private val innerDarkCol = StageMetrics.srgbToLinear(0.086f, 0.114f, 0.169f)
    private val innerLightCol = StageMetrics.srgbToLinear(0.110f, 0.141f, 0.204f)
    private val innerSpecCol = StageMetrics.srgbToLinear(0.15f, 0.15f, 0.18f)
    private val zeroVec3 = floatArrayOf(0f, 0f, 0f)
    private val whiteVec3 = floatArrayOf(1f, 1f, 1f)
    private val ebonyDarkCol = StageMetrics.srgbToLinear(0.145f, 0.180f, 0.251f)
    private val ebonyLightCol = StageMetrics.srgbToLinear(0.165f, 0.200f, 0.271f)
    private val ebonySpecCol = StageMetrics.srgbToLinear(0.46f, 0.54f, 0.68f)
    private val ebonyEmitDarkCol = StageMetrics.srgbToLinear(0.043f, 0.063f, 0.114f)
    private val ebonyEmitLightCol = StageMetrics.srgbToLinear(0.071f, 0.094f, 0.149f)
    private val goldCol = StageMetrics.srgbToLinear(0.898f, 0.757f, 0.408f)
    private val goldSpecCol = StageMetrics.srgbToLinear(1f, 0.961f, 0.800f)
    private val goldEmitCol = StageMetrics.srgbToLinear(0.361f, 0.259f, 0.071f)
    private val feltCol = StageMetrics.srgbToLinear(0.561f, 0.094f, 0.141f)
    private val feltSpecCol = StageMetrics.srgbToLinear(0.12f, 0.04f, 0.05f)
    private val feltEmitCol = StageMetrics.srgbToLinear(0.231f, 0.031f, 0.055f)
    private val damperCol = StageMetrics.srgbToLinear(0.902f, 0.745f, 0.388f)
    private val damperSpecCol = StageMetrics.srgbToLinear(1f, 0.953f, 0.769f)
    private val damperEmitCol = StageMetrics.srgbToLinear(0.706f, 0.482f, 0.094f)
    private val damperGlowCol = StageMetrics.srgbToLinear(0.992f, 0.902f, 0.541f)
    private val damperGlowEmitCol = StageMetrics.srgbToLinear(1f, 0.9f, 0.5f)
    private val blackKeySpecCol = StageMetrics.srgbToLinear(0.68f, 0.76f, 0.88f)
    private val whiteKeySpecCol = StageMetrics.srgbToLinear(0.333f, 0.322f, 0.290f)
    private val measDarkCol = floatArrayOf(0.996f, 0.953f, 0.780f)
    private val measLightCol = floatArrayOf(0.580f, 0.639f, 0.722f)
    private val beatDarkCol = floatArrayOf(0.580f, 0.639f, 0.722f)
    private val beatLightCol = floatArrayOf(0.796f, 0.835f, 0.882f)
    private val handRhBrightCol = floatArrayOf(0.992f, 0.878f, 0.525f)
    private val handLhBrightCol = floatArrayOf(0.490f, 0.827f, 0.988f)
    private val handRhBaseCol = floatArrayOf(0.941f, 0.702f, 0.220f)
    private val handLhBaseCol = floatArrayOf(0.220f, 0.741f, 0.973f)
    private val handRhRimDarkCol = floatArrayOf(1f, 0.922f, 0.675f)
    private val handLhRimDarkCol = floatArrayOf(0.761f, 0.914f, 0.996f)
    private val handRhRimLightCol = floatArrayOf(0.984f, 0.859f, 0.510f)
    private val handLhRimLightCol = floatArrayOf(0.549f, 0.851f, 0.988f)

    // Static GL buffers
    private class StaticGlMesh(val vbo: Int, val ibo: Int, val indexCount: Int)
    private var meshKeybed: StaticGlMesh? = null
    private var meshEbony: StaticGlMesh? = null
    private var meshGold: StaticGlMesh? = null
    private var meshFelt: StaticGlMesh? = null
    private var meshDamper: StaticGlMesh? = null
    private var meshDamperGlow: StaticGlMesh? = null
    private var meshFloor: StaticGlMesh? = null
    private var meshNameplate: StaticGlMesh? = null
    private var meshBackdrop: StaticGlMesh? = null
    private var meshStrikeRail: StaticGlMesh? = null
    private var meshStrikeHalo: StaticGlMesh? = null
    private var meshUnitQuad: StaticGlMesh? = null

    // Textures
    private var texNoteLabels = 0
    private var texSolfegeLabels = 0
    private var texNameplate = 0
    private var texRipple = 0
    private var texSpark = 0
    private var texBackdropDark = 0
    private var texBackdropLight = 0
    private var texFingerAtlas = 0
    private val dynamicBadgeAtlas = StageLabelAtlas.DynamicBadgeAtlas()

    // Dynamic 88 keys state & GL buffers
    private val whiteTemplate = PianoGeometry.buildKeyBatchTemplate(false)
    private val blackTemplate = PianoGeometry.buildKeyBatchTemplate(true)
    private val unitBarTemplate = PianoGeometry.buildUnitBarTemplate()
    private val whiteKeyStaging = FloatArray(whiteTemplate.totalVertices * 10)
    private val blackKeyStaging = FloatArray(blackTemplate.totalVertices * 10)
    private var whiteKeyFb: FloatBuffer = makeFloatBuffer(whiteKeyStaging.size)
    private var blackKeyFb: FloatBuffer = makeFloatBuffer(blackKeyStaging.size)
    private var whiteKeyVbo = 0
    private var whiteKeyIbo = 0
    private var blackKeyVbo = 0
    private var blackKeyIbo = 0
    private val keyDipByMidi = FloatArray(128)
    private val keyStates = Array(128) { KeyAnimState() }
    private val prevContactIds = HashMap<Int, String>(32)

    private class KeyAnimState {
        var curPress = 0f
        var tgtPress = 0f
        var curGlow = 0f
        var tgtGlow = 0f
        var tgtVel = 0.72f
        var activeR = 0.961f
        var activeG = 0.620f
        var activeB = 0.043f
        var tgtR = 0.961f
        var tgtG = 0.620f
        var tgtB = 0.043f
        var owner = 0 // 0=none, 1=left, 2=right, 3=manual
        var activeOwner = 0
        var wasPressed = false
    }

    // White key label atlas dynamic VBO
    private val labelVerts = FloatArray(StageMetrics.TOTAL_WHITE_KEYS * 4 * 5) // pos3 + uv2
    private val labelFb: FloatBuffer = makeFloatBuffer(labelVerts.size)
    private var labelVbo = 0
    private var labelIbo = 0

    // LED strips batch
    private val ledVerts = FloatArray(MAX_LED_STRIPS * 24 * 7) // pos3 + color4
    private val ledFb: FloatBuffer = makeFloatBuffer(ledVerts.size)
    private var ledVbo = 0
    private var ledIbo = 0

    // Ripple pool
    private class RippleSlot {
        var active = false
        var age = 0f
        var duration = 0.42f
        var maxScale = 0.55f
        var baseOpacity = 0.30f
        var midi = 60
        var x = 0f
        var z = 0f
        var r = 1f
        var g = 0.85f
        var b = 0.3f
    }
    private val ripplePool = Array(MAX_RIPPLES) { RippleSlot() }

    // Waterfall dynamic batches
    private val barFloatStride = 12 // pos3 + norm3 + uv2 + meta4
    private val barVerts = FloatArray(MAX_WATERFALL_BARS * unitBarTemplate.vertexCount * barFloatStride)
    private val barFb: FloatBuffer = makeFloatBuffer(barVerts.size)
    private var barVbo = 0
    private var barIbo = 0

    private val gridVerts = FloatArray(MAX_GRID_LINES * 4 * 7) // pos3 + color4
    private val gridFb: FloatBuffer = makeFloatBuffer(gridVerts.size)
    private var gridVbo = 0
    private var gridIbo = 0

    private val sparkVerts = FloatArray(MAX_SPARKS * 4 * 11) // center3 + off2 + uv2 + color4
    private val sparkFb: FloatBuffer = makeFloatBuffer(sparkVerts.size)
    private var sparkVbo = 0
    private var sparkIbo = 0

    private val fingerBadgeVerts = FloatArray(MAX_BADGES * 4 * 11)
    private val fingerBadgeFb: FloatBuffer = makeFloatBuffer(fingerBadgeVerts.size)
    private var fingerBadgeVbo = 0

    private val dynamicBadgeVerts = FloatArray(MAX_BADGES * 4 * 11)
    private val dynamicBadgeFb: FloatBuffer = makeFloatBuffer(dynamicBadgeVerts.size)
    private var dynamicBadgeVbo = 0
    private var quadBatchIbo = 0

    // Skinned GLB crystal hands
    private class HandGlBuffers(val vbo: Int, val ibo: Int, val indexCount: Int)
    private var leftHandCtrl: HandRigController? = null
    private var rightHandCtrl: HandRigController? = null
    private var leftHandGl: HandGlBuffers? = null
    private var rightHandGl: HandGlBuffers? = null
    private var glReady = false

    // Offscreen 4x MSAA FBO fallback for EGL configs without native multisampling (e.g. SwiftShader)
    private var msaaFbo = 0
    private var msaaColorRb = 0
    private var msaaDepthRb = 0
    private var msaaW = 0
    private var msaaH = 0
    private var msaaSamples = 0
    private var defaultFbSamples = -1

    // Theme palettes (linearized sRGB)
    private val rhBarBaseLin = StageMetrics.srgbToLinear(0.984f, 0.749f, 0.141f)    // #FBBF24 warm amber-gold
    private val rhBarBrightLin = StageMetrics.srgbToLinear(0.992f, 0.902f, 0.541f)  // #FDE68A
    private val lhBarBaseLin = StageMetrics.srgbToLinear(0.376f, 0.647f, 0.980f)    // #60A5FA cool cyan-blue
    private val lhBarBrightLin = StageMetrics.srgbToLinear(0.490f, 0.827f, 0.988f)  // #7DD3FC

    private val darkHorizonLin = StageMetrics.srgbToLinear(0.024f, 0.031f, 0.055f)
    private val lightHorizonLin = StageMetrics.srgbToLinear(0.902f, 0.918f, 0.949f) // #E6EAF2
    private val whiteKeyBaseLin = StageMetrics.srgbToLinear(0.969f, 0.957f, 0.925f)
    private val blackKeyBaseLin = StageMetrics.srgbToLinear(0.102f, 0.122f, 0.169f)
    private val darkFloorBaseLin = StageMetrics.srgbToLinear(0.036f, 0.048f, 0.082f)
    private val darkFloorSpecLin = StageMetrics.srgbToLinear(0.141f, 0.188f, 0.271f)
    private val lightFloorBaseLin = StageMetrics.srgbToLinear(0.863f, 0.886f, 0.925f) // #DCE2EC (matches iOS)
    private val lightFloorSpecLin = StageMetrics.srgbToLinear(0.973f, 0.980f, 0.988f) // #F8FAFC (matches iOS)

    // Public control API (safe from main/UI thread)
    fun updateSnapshot(next: StageFrameSnapshot) {
        val presetChanged: Boolean
        synchronized(lock) {
            val prevPreset = snapshot.settings.cameraPreset
            snapshot = next
            presetChanged = prevPreset != next.settings.cameraPreset
            if (presetChanged) {
                userGestureActive = false
                targetZoom = 1.0f
                targetPanX = 0f
                targetPanZ = 0f
                targetYawDelta = 0f
                targetPitchDelta = 0f
                resetRequested = true
            }
        }
        if (presetChanged) {
            reportAdjusted(false, force = true)
        }
    }

    fun setTheme(dark: Boolean) {
        synchronized(lock) {
            isDarkTheme = dark
        }
    }

    fun setRenderActive(active: Boolean) {
        synchronized(lock) {
            renderActive = active
            if (active) lastFrameNanos = 0L
        }
    }

    fun setGestureActive(active: Boolean) {
        synchronized(lock) {
            userGestureActive = active
        }
    }

    fun applyOrbitDelta(dxPx: Float, dyPx: Float, density: Float) {
        val dx = dxPx / max(1f, density)
        val dy = dyPx / max(1f, density)
        val adjusted: Boolean
        synchronized(lock) {
            targetYawDelta -= dx * 0.0045f
            val minD = CAMERA_PITCH_MIN - basePitchHint
            val maxD = CAMERA_PITCH_MAX - basePitchHint
            targetPitchDelta = (targetPitchDelta + dy * 0.0034f).coerceIn(minD, maxD)
            adjusted = isAdjustedLocked()
        }
        reportAdjusted(adjusted)
    }

    fun applyTwoFingerGesture(scaleRatio: Float, panDxPx: Float, panDyPx: Float, density: Float) {
        val dx = panDxPx / max(1f, density)
        val dy = panDyPx / max(1f, density)
        val adjusted: Boolean
        synchronized(lock) {
            targetZoom = (targetZoom * scaleRatio).coerceIn(USER_ZOOM_MIN, USER_ZOOM_MAX)
            val panScale = 0.009f * targetZoom
            val yaw = baseYawHint + targetYawDelta
            val cosY = cos(yaw)
            val sinY = sin(yaw)
            targetPanX = (targetPanX + (-dx * cosY - dy * sinY) * panScale).coerceIn(-USER_PAN_X_LIMIT, USER_PAN_X_LIMIT)
            targetPanZ = (targetPanZ + (dx * sinY - dy * cosY) * panScale).coerceIn(-USER_PAN_Z_LIMIT, USER_PAN_Z_LIMIT)
            adjusted = isAdjustedLocked()
        }
        reportAdjusted(adjusted)
    }

    fun resetCamera() {
        synchronized(lock) {
            userGestureActive = false
            targetZoom = 1.0f
            targetPanX = 0f
            targetPanZ = 0f
            targetYawDelta = 0f
            targetPitchDelta = 0f
            resetRequested = true
        }
        reportAdjusted(false, force = true)
    }

    private fun isAdjustedLocked(): Boolean {
        return kotlin.math.abs(targetZoom - 1f) > 0.008f ||
            kotlin.math.abs(targetPanX) > 0.02f ||
            kotlin.math.abs(targetPanZ) > 0.02f ||
            kotlin.math.abs(targetPitchDelta) > 0.006f ||
            kotlin.math.abs(targetYawDelta) > 0.006f
    }

    private fun reportAdjusted(adjusted: Boolean, force: Boolean = false) {
        if (!force && adjusted == lastReportedAdjusted) return
        lastReportedAdjusted = adjusted
        onCameraAdjustedChanged?.invoke(adjusted)
    }

    /**
     * Exact ray-plane intersection matching iOS `InteractivePianoSCNView.hitTestKey`.
     * Black raised plane checked first so sharp/flat keys win cleanly over white keys.
     */
    fun hitTestKey(viewX: Float, viewY: Float): Pair<Int, Double>? {
        val invPV = FloatArray(16)
        val w: Int
        val h: Int
        synchronized(rayLock) {
            w = viewWidth
            h = viewHeight
            System.arraycopy(lastRayInvPV, 0, invPV, 0, 16)
        }
        if (w <= 1 || h <= 1) return null

        val ndcX = (viewX / w) * 2f - 1f
        val ndcY = 1f - (viewY / h) * 2f
        val near = FloatArray(3)
        val far = FloatArray(3)
        Mat4.transformPoint(invPV, ndcX, ndcY, -1f, near)
        Mat4.transformPoint(invPV, ndcX, ndcY, 1f, far)

        val ox = near[0]; val oy = near[1]; val oz = near[2]
        val dx = far[0] - ox; val dy = far[1] - oy; val dz = far[2] - oz
        if (kotlin.math.abs(dy) < 1e-6f) return null

        fun intersectY(planeY: Float): Vec3? {
            val t = (planeY - oy) / dy
            if (t < 0f || t > 1f) return null
            return Vec3(ox + dx * t, oy + dy * t, oz + dz * t)
        }

        val blackHit = intersectY(StageMetrics.BLACK_KEY_TOP_Y)
        if (blackHit != null &&
            blackHit.z >= StageMetrics.KEY_BACK_Z - 0.02f &&
            blackHit.z <= StageMetrics.BLACK_KEY_FRONT_Z + 0.02f
        ) {
            var best: StageMetrics.KeySpec? = null
            var bestDist = Float.MAX_VALUE
            val halfBlack = StageMetrics.BLACK_KEY_WIDTH * 0.5f + 0.014f
            for (spec in StageMetrics.allKeySpecs) {
                if (!spec.isBlack) continue
                val d = kotlin.math.abs(blackHit.x - spec.x)
                if (d <= halfBlack && d < bestDist) {
                    bestDist = d
                    best = spec
                }
            }
            if (best != null) {
                val zNorm = ((blackHit.z - StageMetrics.KEY_BACK_Z) /
                    (StageMetrics.KEY_FRONT_Z - StageMetrics.KEY_BACK_Z)).coerceIn(0f, 1f).toDouble()
                return best.midi to (0.48 + zNorm * 0.44)
            }
        }

        val whiteHit = intersectY(StageMetrics.WHITE_KEY_TOP_Y)
        if (whiteHit != null &&
            whiteHit.z >= StageMetrics.KEY_BACK_Z - 0.02f &&
            whiteHit.z <= StageMetrics.KEY_FRONT_Z + 0.04f &&
            whiteHit.x >= StageMetrics.keyMinX - 0.04f &&
            whiteHit.x <= StageMetrics.keyMaxX + 0.04f
        ) {
            var best: StageMetrics.KeySpec? = null
            var bestDist = Float.MAX_VALUE
            val halfPitch = StageMetrics.WHITE_KEY_PITCH * 0.5f + 0.014f
            for (spec in StageMetrics.allKeySpecs) {
                if (spec.isBlack) continue
                val d = kotlin.math.abs(whiteHit.x - spec.x)
                if (d <= halfPitch && d < bestDist) {
                    bestDist = d
                    best = spec
                }
            }
            if (best != null) {
                val zNorm = ((whiteHit.z - StageMetrics.KEY_BACK_Z) /
                    (StageMetrics.KEY_FRONT_Z - StageMetrics.KEY_BACK_Z)).coerceIn(0f, 1f).toDouble()
                return best.midi to (0.48 + zNorm * 0.44)
            }
        }
        return null
    }

    // GL Lifecycle
    override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
        glReady = false
        try {
            val rendererStr = GLES30.glGetString(GLES30.GL_RENDERER) ?: "unknown"
            val versionStr = GLES30.glGetString(GLES30.GL_VERSION) ?: "unknown"
            Log.i(TAG, "GLES context created: $versionStr / $rendererStr")

            GLES30.glEnable(GLES30.GL_DEPTH_TEST)
            GLES30.glDepthFunc(GLES30.GL_LEQUAL)
            GLES30.glDisable(GLES30.GL_CULL_FACE) // Safe across SwiftShader & curved meshes

            // Compute static waterfall runway transform
            Mat4.setTranslation(runwayTrans, 0f, StageMetrics.RUNWAY_ORIGIN_Y, StageMetrics.RUNWAY_ORIGIN_Z)
            Mat4.setRotationX(runwayRot, StageMetrics.RUNWAY_TILT_X)
            Mat4.multiply(runwayModel, runwayTrans, runwayRot)

            compileAllPrograms()
            uploadStaticGeometry()
            uploadTextures()
            loadAndUploadHands()

            // Prime initial white/black key buffers
            for (slice in whiteTemplate.slices) writeKeySlice(slice, 0f, whiteKeyBaseLin, 0f, false)
            for (slice in blackTemplate.slices) writeKeySlice(slice, 0f, blackKeyBaseLin, 0f, true)
            uploadFloatSub(whiteKeyVbo, whiteKeyFb, whiteKeyStaging)
            uploadFloatSub(blackKeyVbo, blackKeyFb, blackKeyStaging)
            updateAllWhiteKeyLabelQuads()
            uploadFloatSub(labelVbo, labelFb, labelVerts)

            lastAppliedThemeDark = null
            lastFrameNanos = 0L
            msaaFbo = 0; msaaColorRb = 0; msaaDepthRb = 0
            msaaW = 0; msaaH = 0; msaaSamples = 0
            defaultFbSamples = -1
            glReady = true
        } catch (t: Throwable) {
            Log.e(TAG, "Failed to initialize GL stage resources safely", t)
            glReady = false
        }
    }

    override fun onSurfaceChanged(gl: GL10?, width: Int, height: Int) {
        val w = max(1, width)
        val h = max(1, height)
        synchronized(rayLock) {
            viewWidth = w
            viewHeight = h
        }
        GLES30.glViewport(0, 0, w, h)
    }

    override fun onDrawFrame(gl: GL10?) {
        if (!glReady) return
        val snap: StageFrameSnapshot
        val dark: Boolean
        val active: Boolean
        val tZoom: Float; val tPanX: Float; val tPanZ: Float
        val tYaw: Float; val tPitch: Float
        val doReset: Boolean
        val gesture: Boolean
        synchronized(lock) {
            active = renderActive
            if (!active) return
            snap = snapshot
            dark = isDarkTheme
            tZoom = targetZoom; tPanX = targetPanX; tPanZ = targetPanZ
            tYaw = targetYawDelta; tPitch = targetPitchDelta
            doReset = resetRequested
            resetRequested = false
            gesture = userGestureActive
        }

        val now = SystemClock.elapsedRealtimeNanos()
        val dt = if (lastFrameNanos == 0L || (now - lastFrameNanos) > 250_000_000L) {
            1f / 60f
        } else {
            ((now - lastFrameNanos) / 1_000_000_000.0).toFloat().coerceIn(0.001f, 0.05f)
        }
        lastFrameNanos = now

        if (snap.isPlaying) {
            elapsedPlayTime += dt
            pulsePhase += dt * 7.5f
        }

        if (snap.songId != lastSongId ||
            snap.settings.noteBadgeMode != lastBadgeMode ||
            snap.settings.solfegeSystem != lastSolfegeSystem
        ) {
            lastSongId = snap.songId
            lastBadgeMode = snap.settings.noteBadgeMode
            lastSolfegeSystem = snap.settings.solfegeSystem
            dynamicBadgeAtlas.reset()
        }

        val useMsaaFbo = ensureMsaaFbo(viewWidth, viewHeight)
        GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, if (useMsaaFbo) msaaFbo else 0)
        GLES30.glViewport(0, 0, viewWidth, viewHeight)

        // Clear color synced to dark/light studio (#E6EAF2 silver-slate matches iOS)
        if (dark) {
            GLES30.glClearColor(6f / 255f, 8f / 255f, 14f / 255f, 1f)
        } else {
            GLES30.glClearColor(230f / 255f, 234f / 255f, 242f / 255f, 1f)
        }
        GLES30.glClear(GLES30.GL_COLOR_BUFFER_BIT or GLES30.GL_DEPTH_BUFFER_BIT)

        updateCamera(dt, snap, tZoom, tPanX, tPanZ, tYaw, tPitch, doReset, gesture)
        updateKeysAndDamper(dt, snap)
        updateRipples(dt)

        val fogCol = if (dark) fogDarkCol else fogLightCol
        val camDist = curCamPos.length()
        val fogStart = max(if (dark) 14f else 18f, camDist + 4f)
        val fogEnd = fogStart + (if (dark) 32f else 38f)
        val ambCol = if (dark) ambDarkCol else ambLightCol
        val keyCol = if (dark) keyDarkCol else keyLightCol
        val rimCol = if (dark) rimDarkCol else rimLightCol
        val keyDir = keyDirLight

        // 1. Opaque floor
        drawFloor(dark, fogCol, fogStart, fogEnd)

        // 2. Opaque tabletop grand piano chassis (NO legs, NO bottom pedal lyre)
        drawChassis(dark, snap.settings.showPedal, ambCol, keyDir, keyCol, rimCol, fogCol, fogStart, fogEnd)

        // 3. Opaque batched 52 white keys + 36 black keys
        drawKeyBatch(false, ambCol, keyDir, keyCol, rimCol, fogCol, fogStart, fogEnd)
        drawKeyBatch(true, ambCol, keyDir, keyCol, rimCol, fogCol, fogStart, fogEnd)

        // 4. White key pitch / solfège labels
        if (snap.settings.keyLabelMode != StageKeyLabelMode.NONE) {
            drawWhiteKeyLabels(snap.settings.keyLabelMode)
        }

        // 5. Nameplate on fallboard
        drawTexturedMesh(meshNameplate, texNameplate, identityMat, 1f, 1f, 1f, 0.90f, additive = false)

        // 6. Front glowing LED strips + expanding strike ripples
        drawLedStrips(dark)
        drawRipples(dark)

        // 7. Waterfall runway backdrop, grid, chamfered glass bars, badges, strike rail & sparks
        drawWaterfall(dt, snap, dark)

        // 8. Dual-pass Fresnel translucent 25-bone crystal hands
        drawHands(dt, snap, dark)

        if (useMsaaFbo) {
            GLES30.glBindFramebuffer(GLES30.GL_READ_FRAMEBUFFER, msaaFbo)
            GLES30.glBindFramebuffer(GLES30.GL_DRAW_FRAMEBUFFER, 0)
            GLES30.glBlitFramebuffer(
                0, 0, viewWidth, viewHeight,
                0, 0, viewWidth, viewHeight,
                GLES30.GL_COLOR_BUFFER_BIT,
                GLES30.GL_NEAREST
            )
            GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, 0)
        }

        lastAppliedThemeDark = dark
    }

    private fun releaseMsaaFbo() {
        if (msaaFbo != 0) {
            GLES30.glDeleteFramebuffers(1, intArrayOf(msaaFbo), 0)
            msaaFbo = 0
        }
        if (msaaColorRb != 0) {
            GLES30.glDeleteRenderbuffers(1, intArrayOf(msaaColorRb), 0)
            msaaColorRb = 0
        }
        if (msaaDepthRb != 0) {
            GLES30.glDeleteRenderbuffers(1, intArrayOf(msaaDepthRb), 0)
            msaaDepthRb = 0
        }
        msaaW = 0
        msaaH = 0
        msaaSamples = 0
    }

    private fun ensureMsaaFbo(w: Int, h: Int): Boolean {
        if (w <= 0 || h <= 0) return false
        val intBuf = IntArray(1)
        if (defaultFbSamples < 0) {
            GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, 0)
            GLES30.glGetIntegerv(GLES30.GL_SAMPLES, intBuf, 0)
            defaultFbSamples = intBuf[0]
        }
        if (defaultFbSamples >= 4) return false
        if (msaaFbo != 0 && msaaW == w && msaaH == h) return true

        releaseMsaaFbo()
        GLES30.glGetIntegerv(GLES30.GL_MAX_SAMPLES, intBuf, 0)
        val samples = offscreenSampleCount(defaultFbSamples, intBuf[0])
        if (samples == 0) return false

        val fbIds = IntArray(1)
        val rbIds = IntArray(2)
        GLES30.glGenFramebuffers(1, fbIds, 0)
        GLES30.glGenRenderbuffers(2, rbIds, 0)
        val fbo = fbIds[0]
        val colorRb = rbIds[0]
        val depthRb = rbIds[1]
        if (fbo == 0 || colorRb == 0 || depthRb == 0) {
            if (fbo != 0) GLES30.glDeleteFramebuffers(1, intArrayOf(fbo), 0)
            if (colorRb != 0) GLES30.glDeleteRenderbuffers(1, intArrayOf(colorRb), 0)
            if (depthRb != 0) GLES30.glDeleteRenderbuffers(1, intArrayOf(depthRb), 0)
            return false
        }

        while (GLES30.glGetError() != GLES30.GL_NO_ERROR) {}
        GLES30.glBindRenderbuffer(GLES30.GL_RENDERBUFFER, colorRb)
        GLES30.glRenderbufferStorageMultisample(GLES30.GL_RENDERBUFFER, samples, GLES30.GL_RGBA8, w, h)
        if (GLES30.glGetError() != GLES30.GL_NO_ERROR) {
            GLES30.glDeleteFramebuffers(1, intArrayOf(fbo), 0)
            GLES30.glDeleteRenderbuffers(2, rbIds, 0)
            return false
        }

        GLES30.glBindRenderbuffer(GLES30.GL_RENDERBUFFER, depthRb)
        GLES30.glRenderbufferStorageMultisample(GLES30.GL_RENDERBUFFER, samples, GLES30.GL_DEPTH_COMPONENT24, w, h)
        if (GLES30.glGetError() != GLES30.GL_NO_ERROR) {
            GLES30.glRenderbufferStorageMultisample(GLES30.GL_RENDERBUFFER, samples, GLES30.GL_DEPTH_COMPONENT16, w, h)
        }
        GLES30.glBindRenderbuffer(GLES30.GL_RENDERBUFFER, 0)

        GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, fbo)
        GLES30.glFramebufferRenderbuffer(GLES30.GL_FRAMEBUFFER, GLES30.GL_COLOR_ATTACHMENT0, GLES30.GL_RENDERBUFFER, colorRb)
        GLES30.glFramebufferRenderbuffer(GLES30.GL_FRAMEBUFFER, GLES30.GL_DEPTH_ATTACHMENT, GLES30.GL_RENDERBUFFER, depthRb)
        val status = GLES30.glCheckFramebufferStatus(GLES30.GL_FRAMEBUFFER)
        GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, 0)
        if (status != GLES30.GL_FRAMEBUFFER_COMPLETE) {
            GLES30.glDeleteFramebuffers(1, intArrayOf(fbo), 0)
            GLES30.glDeleteRenderbuffers(2, rbIds, 0)
            Log.w(TAG, "Offscreen MSAA FBO incomplete: 0x${status.toString(16)} (${w}x${h} ${samples}x)")
            return false
        }

        msaaFbo = fbo
        msaaColorRb = colorRb
        msaaDepthRb = depthRb
        msaaW = w
        msaaH = h
        msaaSamples = samples
        Log.i(TAG, "Offscreen MSAA FBO ready: ${w}x${h} ${samples}x")
        return true
    }

    fun release() {
        glReady = false
        try {
            releaseMsaaFbo()
            val programs = intArrayOf(
                progChassis, progFloor, progKeys, progColorAlpha,
                progTextured, progWaterfallBar, progBillboard, progHandDepth, progHandCrystal
            )
            for (p in programs) if (p != 0) GLES30.glDeleteProgram(p)
            progChassis = 0; progFloor = 0; progKeys = 0; progColorAlpha = 0
            progTextured = 0; progWaterfallBar = 0; progBillboard = 0; progHandDepth = 0; progHandCrystal = 0

            val texs = intArrayOf(
                texNoteLabels, texSolfegeLabels, texNameplate, texRipple,
                texSpark, texBackdropDark, texBackdropLight, texFingerAtlas
            )
            GLES30.glDeleteTextures(texs.size, texs, 0)
            texNoteLabels = 0; texSolfegeLabels = 0; texNameplate = 0; texRipple = 0
            texSpark = 0; texBackdropDark = 0; texBackdropLight = 0; texFingerAtlas = 0
            dynamicBadgeAtlas.release()

            val bufs = listOfNotNull(
                meshKeybed?.vbo, meshKeybed?.ibo,
                meshEbony?.vbo, meshEbony?.ibo,
                meshGold?.vbo, meshGold?.ibo,
                meshFelt?.vbo, meshFelt?.ibo,
                meshDamper?.vbo, meshDamper?.ibo,
                meshDamperGlow?.vbo, meshDamperGlow?.ibo,
                meshFloor?.vbo, meshFloor?.ibo,
                meshNameplate?.vbo, meshNameplate?.ibo,
                meshBackdrop?.vbo, meshBackdrop?.ibo,
                meshStrikeRail?.vbo, meshStrikeRail?.ibo,
                meshStrikeHalo?.vbo, meshStrikeHalo?.ibo,
                meshUnitQuad?.vbo, meshUnitQuad?.ibo,
                whiteKeyVbo, whiteKeyIbo, blackKeyVbo, blackKeyIbo,
                labelVbo, labelIbo, ledVbo, ledIbo,
                barVbo, barIbo, gridVbo, gridIbo,
                sparkVbo, fingerBadgeVbo, dynamicBadgeVbo, quadBatchIbo,
                leftHandGl?.vbo, leftHandGl?.ibo, rightHandGl?.vbo, rightHandGl?.ibo
            ).filter { it != 0 }.toIntArray()
            if (bufs.isNotEmpty()) GLES30.glDeleteBuffers(bufs.size, bufs, 0)
        } catch (t: Throwable) {
            Log.w(TAG, "Non-fatal error releasing GL resources: ${t.message}")
        }
    }

    // --- Shader & Asset Setup ---

    private fun compileAllPrograms() {
        progChassis = PianoStageShaders.buildProgram("chassis", PianoStageShaders.CHASSIS_VS, PianoStageShaders.CHASSIS_FS)
        progFloor = PianoStageShaders.buildProgram("floor", PianoStageShaders.FLOOR_VS, PianoStageShaders.FLOOR_FS)
        progKeys = PianoStageShaders.buildProgram("keys", PianoStageShaders.KEYS_VS, PianoStageShaders.KEYS_FS)
        progColorAlpha = PianoStageShaders.buildProgram("colorAlpha", PianoStageShaders.COLOR_ALPHA_VS, PianoStageShaders.COLOR_ALPHA_FS)
        progTextured = PianoStageShaders.buildProgram("textured", PianoStageShaders.TEXTURED_VS, PianoStageShaders.TEXTURED_FS)
        progWaterfallBar = PianoStageShaders.buildProgram("waterfallBar", PianoStageShaders.WATERFALL_BAR_VS, PianoStageShaders.WATERFALL_BAR_FS)
        progBillboard = PianoStageShaders.buildProgram("billboard", PianoStageShaders.BILLBOARD_VS, PianoStageShaders.BILLBOARD_FS)
        progHandDepth = PianoStageShaders.buildProgram("handDepth", PianoStageShaders.HAND_VS, PianoStageShaders.HAND_DEPTH_FS)
        progHandCrystal = PianoStageShaders.buildProgram("handCrystal", PianoStageShaders.HAND_VS, PianoStageShaders.HAND_CRYSTAL_FS)
        cacheUniformLocations()
    }

    private fun jointUniformLoc(program: Int): Int {
        if (program == 0) return -1
        val loc = GLES30.glGetUniformLocation(program, "uJointMatrices")
        return if (loc >= 0) loc else GLES30.glGetUniformLocation(program, "uJointMatrices[0]")
    }

    private fun cacheUniformLocations() {
        if (progFloor != 0) {
            uFloorMVP = GLES30.glGetUniformLocation(progFloor, "uMVP")
            uFloorCamPos = GLES30.glGetUniformLocation(progFloor, "uCamPos")
            uFloorBase = GLES30.glGetUniformLocation(progFloor, "uFloorBase")
            uFloorSpec = GLES30.glGetUniformLocation(progFloor, "uFloorSpec")
            uFloorShininess = GLES30.glGetUniformLocation(progFloor, "uShininess")
            uFloorFogColor = GLES30.glGetUniformLocation(progFloor, "uFogColor")
            uFloorFogStart = GLES30.glGetUniformLocation(progFloor, "uFogStart")
            uFloorFogEnd = GLES30.glGetUniformLocation(progFloor, "uFogEnd")
        }
        if (progChassis != 0) {
            uChassisMVP = GLES30.glGetUniformLocation(progChassis, "uMVP")
            uChassisModel = GLES30.glGetUniformLocation(progChassis, "uModel")
            uChassisCamPos = GLES30.glGetUniformLocation(progChassis, "uCamPos")
            uChassisBaseColor = GLES30.glGetUniformLocation(progChassis, "uBaseColor")
            uChassisSpecColor = GLES30.glGetUniformLocation(progChassis, "uSpecColor")
            uChassisEmissionColor = GLES30.glGetUniformLocation(progChassis, "uEmissionColor")
            uChassisEmissionIntensity = GLES30.glGetUniformLocation(progChassis, "uEmissionIntensity")
            uChassisShininess = GLES30.glGetUniformLocation(progChassis, "uShininess")
            uChassisAmbientColor = GLES30.glGetUniformLocation(progChassis, "uAmbientColor")
            uChassisKeyDir = GLES30.glGetUniformLocation(progChassis, "uKeyDir")
            uChassisKeyColor = GLES30.glGetUniformLocation(progChassis, "uKeyColor")
            uChassisRimDir = GLES30.glGetUniformLocation(progChassis, "uRimDir")
            uChassisRimColor = GLES30.glGetUniformLocation(progChassis, "uRimColor")
            uChassisFogColor = GLES30.glGetUniformLocation(progChassis, "uFogColor")
            uChassisFogStart = GLES30.glGetUniformLocation(progChassis, "uFogStart")
            uChassisFogEnd = GLES30.glGetUniformLocation(progChassis, "uFogEnd")
            uChassisAlpha = GLES30.glGetUniformLocation(progChassis, "uAlpha")
        }
        if (progKeys != 0) {
            uKeysMVP = GLES30.glGetUniformLocation(progKeys, "uMVP")
            uKeysCamPos = GLES30.glGetUniformLocation(progKeys, "uCamPos")
            uKeysSpecColor = GLES30.glGetUniformLocation(progKeys, "uSpecColor")
            uKeysShininess = GLES30.glGetUniformLocation(progKeys, "uShininess")
            uKeysAmbientColor = GLES30.glGetUniformLocation(progKeys, "uAmbientColor")
            uKeysKeyDir = GLES30.glGetUniformLocation(progKeys, "uKeyDir")
            uKeysKeyColor = GLES30.glGetUniformLocation(progKeys, "uKeyColor")
            uKeysRimDir = GLES30.glGetUniformLocation(progKeys, "uRimDir")
            uKeysRimColor = GLES30.glGetUniformLocation(progKeys, "uRimColor")
            uKeysFogColor = GLES30.glGetUniformLocation(progKeys, "uFogColor")
            uKeysFogStart = GLES30.glGetUniformLocation(progKeys, "uFogStart")
            uKeysFogEnd = GLES30.glGetUniformLocation(progKeys, "uFogEnd")
        }
        if (progColorAlpha != 0) {
            uColorAlphaMVP = GLES30.glGetUniformLocation(progColorAlpha, "uMVP")
            uColorAlphaOpacityScale = GLES30.glGetUniformLocation(progColorAlpha, "uOpacityScale")
        }
        if (progTextured != 0) {
            uTexturedMVP = GLES30.glGetUniformLocation(progTextured, "uMVP")
            uTexturedTex = GLES30.glGetUniformLocation(progTextured, "uTex")
            uTexturedTint = GLES30.glGetUniformLocation(progTextured, "uTint")
        }
        if (progWaterfallBar != 0) {
            uBarMVP = GLES30.glGetUniformLocation(progWaterfallBar, "uMVP")
            uBarModel = GLES30.glGetUniformLocation(progWaterfallBar, "uModel")
            uBarCamPos = GLES30.glGetUniformLocation(progWaterfallBar, "uCamPos")
            uBarRhBase = GLES30.glGetUniformLocation(progWaterfallBar, "uRhBase")
            uBarRhBright = GLES30.glGetUniformLocation(progWaterfallBar, "uRhBright")
            uBarLhBase = GLES30.glGetUniformLocation(progWaterfallBar, "uLhBase")
            uBarLhBright = GLES30.glGetUniformLocation(progWaterfallBar, "uLhBright")
            uBarHorizonCol = GLES30.glGetUniformLocation(progWaterfallBar, "uHorizonCol")
            uBarVisAlpha = GLES30.glGetUniformLocation(progWaterfallBar, "uVisAlpha")
            uBarExposure = GLES30.glGetUniformLocation(progWaterfallBar, "uExposure")
        }
        if (progBillboard != 0) {
            uBillboardMV = GLES30.glGetUniformLocation(progBillboard, "uMV")
            uBillboardProj = GLES30.glGetUniformLocation(progBillboard, "uProj")
            uBillboardTex = GLES30.glGetUniformLocation(progBillboard, "uTex")
            uBillboardOpacityScale = GLES30.glGetUniformLocation(progBillboard, "uOpacityScale")
        }
        if (progHandDepth != 0) {
            uHandDepthProjView = GLES30.glGetUniformLocation(progHandDepth, "uProjView")
            uHandDepthArmature = GLES30.glGetUniformLocation(progHandDepth, "uArmatureToWorld")
            uHandDepthJoints = jointUniformLoc(progHandDepth)
        }
        if (progHandCrystal != 0) {
            uHandCrystalProjView = GLES30.glGetUniformLocation(progHandCrystal, "uProjView")
            uHandCrystalArmature = GLES30.glGetUniformLocation(progHandCrystal, "uArmatureToWorld")
            uHandCrystalJoints = jointUniformLoc(progHandCrystal)
            uHandCrystalCamPos = GLES30.glGetUniformLocation(progHandCrystal, "uCamPos")
            uHandCrystalBrightColor = GLES30.glGetUniformLocation(progHandCrystal, "uBrightColor")
            uHandCrystalBaseColor = GLES30.glGetUniformLocation(progHandCrystal, "uBaseColor")
            uHandCrystalRimColor = GLES30.glGetUniformLocation(progHandCrystal, "uRimColor")
            uHandCrystalInteriorAlpha = GLES30.glGetUniformLocation(progHandCrystal, "uInteriorAlpha")
            uHandCrystalOpacity = GLES30.glGetUniformLocation(progHandCrystal, "uOpacity")
            uHandCrystalRimBoost = GLES30.glGetUniformLocation(progHandCrystal, "uRimBoost")
            uHandCrystalExposure = GLES30.glGetUniformLocation(progHandCrystal, "uExposure")
        }
    }

    private fun uploadStaticGeometry() {
        meshKeybed = createStaticMesh(PianoGeometry.buildKeybedMesh())
        meshEbony = createStaticMesh(PianoGeometry.buildEbonyCabinetMesh())
        meshGold = createStaticMesh(PianoGeometry.buildGoldTrimMesh())
        meshFelt = createStaticMesh(PianoGeometry.buildCrimsonFeltMesh())
        meshDamper = createStaticMesh(PianoGeometry.buildDamperRailMesh())
        meshDamperGlow = createStaticMesh(PianoGeometry.buildDamperGlowLipMesh())

        // Floor plane (pos3 + uv2)
        val floorVerts = floatArrayOf(
            -32f, -0.59f, 17.5f, 0f, 0f,
            32f, -0.59f, 17.5f, 1f, 0f,
            32f, -0.59f, -24.5f, 1f, 1f,
            -32f, -0.59f, -24.5f, 0f, 1f
        )
        val qIdx = shortArrayOf(0, 1, 2, 0, 2, 3)
        meshFloor = createStaticRaw(floorVerts, qIdx)

        // Front keyslip PIANOVIS nameplate (exact 6.40:1 aspect matching 1024x160 bitmap, fully unobstructed in all views)
        val nz = StageMetrics.KEY_FRONT_Z + 0.155f
        val plateVerts = floatArrayOf(
            -0.48f, -0.052f, nz, 0f, 1f,
            0.48f, -0.052f, nz, 1f, 1f,
            0.48f, 0.098f, nz, 1f, 0f,
            -0.48f, 0.098f, nz, 0f, 0f
        )
        meshNameplate = createStaticRaw(plateVerts, qIdx)

        // Waterfall backdrop plane in runway space
        val rwHalf = (StageMetrics.KEYBOARD_TOTAL_WIDTH + 0.30f) * 0.5f
        val rLen = StageMetrics.RUNWAY_LENGTH
        val backVerts = floatArrayOf(
            -rwHalf, -0.02f, 0f, 0f, 0f,
            rwHalf, -0.02f, 0f, 1f, 0f,
            rwHalf, -0.02f, -rLen, 1f, 1f,
            -rwHalf, -0.02f, -rLen, 0f, 1f
        )
        meshBackdrop = createStaticRaw(backVerts, qIdx)

        // Strike rail bar in runway space (pos3 + color4)
        val srHalf = (StageMetrics.KEYBOARD_TOTAL_WIDTH + 0.12f) * 0.5f
        val railVerts = floatArrayOf(
            -srHalf, 0.028f, 0.018f, 1f, 1f, 1f, 1f,
            srHalf, 0.028f, 0.018f, 1f, 1f, 1f, 1f,
            srHalf, 0.028f, -0.018f, 1f, 1f, 1f, 1f,
            -srHalf, 0.028f, -0.018f, 1f, 1f, 1f, 1f
        )
        meshStrikeRail = createStaticRaw(railVerts, qIdx)

        // Strike halo glow plane
        val shHalf = (StageMetrics.KEYBOARD_TOTAL_WIDTH + 0.25f) * 0.5f
        val haloVerts = floatArrayOf(
            -shHalf, 0.008f, 0.10f, 0f, 0f,
            shHalf, 0.008f, 0.10f, 1f, 0f,
            shHalf, 0.008f, -0.14f, 1f, 1f,
            -shHalf, 0.008f, -0.14f, 0f, 1f
        )
        meshStrikeHalo = createStaticRaw(haloVerts, qIdx)

        // Unit XZ quad for ripples
        val uqVerts = floatArrayOf(
            -0.5f, 0f, 0.5f, 0f, 0f,
            0.5f, 0f, 0.5f, 1f, 0f,
            0.5f, 0f, -0.5f, 1f, 1f,
            -0.5f, 0f, -0.5f, 0f, 1f
        )
        meshUnitQuad = createStaticRaw(uqVerts, qIdx)

        // Dynamic keys VBO/IBO
        whiteKeyVbo = genBuffer(GLES30.GL_ARRAY_BUFFER, whiteKeyStaging.size * 4, GLES30.GL_DYNAMIC_DRAW)
        whiteKeyIbo = genStaticShortIbo(whiteTemplate.indices)
        blackKeyVbo = genBuffer(GLES30.GL_ARRAY_BUFFER, blackKeyStaging.size * 4, GLES30.GL_DYNAMIC_DRAW)
        blackKeyIbo = genStaticShortIbo(blackTemplate.indices)

        // Label atlas VBO/IBO (52 white keys)
        val lblIdx = ShortArray(StageMetrics.TOTAL_WHITE_KEYS * 6)
        val grid = StageLabelAtlas.KEY_LABEL_GRID
        val invGrid = 1f / grid
        val inset = 1f / StageLabelAtlas.KEY_LABEL_SIZE
        for (spec in StageMetrics.allKeySpecs) {
            if (spec.isBlack) continue
            val q = spec.whiteIndex
            val col = q % grid
            val row = q / grid
            val u0 = col * invGrid + inset
            val u1 = (col + 1) * invGrid - inset
            val v0 = row * invGrid + inset
            val v1 = (row + 1) * invGrid - inset
            val base = q * 20
            labelVerts[base + 3] = u0; labelVerts[base + 4] = v0
            labelVerts[base + 8] = u1; labelVerts[base + 9] = v0
            labelVerts[base + 13] = u0; labelVerts[base + 14] = v1
            labelVerts[base + 18] = u1; labelVerts[base + 19] = v1
            val vb = (q * 4).toShort()
            val ib = q * 6
            lblIdx[ib + 0] = vb; lblIdx[ib + 1] = (vb + 2).toShort(); lblIdx[ib + 2] = (vb + 1).toShort()
            lblIdx[ib + 3] = (vb + 1).toShort(); lblIdx[ib + 4] = (vb + 2).toShort(); lblIdx[ib + 5] = (vb + 3).toShort()
        }
        labelVbo = genBuffer(GLES30.GL_ARRAY_BUFFER, labelVerts.size * 4, GLES30.GL_DYNAMIC_DRAW)
        labelIbo = genStaticShortIbo(lblIdx)

        // LED strips VBO/IBO (88 * 6 faces)
        val ledIdx = ShortArray(MAX_LED_STRIPS * 36)
        for (item in 0 until MAX_LED_STRIPS) {
            val itemBase = item * 24
            for (face in 0 until 6) {
                val fb = (itemBase + face * 4).toShort()
                val ib = item * 36 + face * 6
                ledIdx[ib + 0] = fb; ledIdx[ib + 1] = (fb + 1).toShort(); ledIdx[ib + 2] = (fb + 2).toShort()
                ledIdx[ib + 3] = fb; ledIdx[ib + 4] = (fb + 2).toShort(); ledIdx[ib + 5] = (fb + 3).toShort()
            }
        }
        ledVbo = genBuffer(GLES30.GL_ARRAY_BUFFER, ledVerts.size * 4, GLES30.GL_DYNAMIC_DRAW)
        ledIbo = genStaticShortIbo(ledIdx)

        // Waterfall bars VBO/IBO
        val barIdx = ShortArray(MAX_WATERFALL_BARS * unitBarTemplate.indexCount)
        val vPer = unitBarTemplate.vertexCount
        val iPer = unitBarTemplate.indexCount
        for (b in 0 until MAX_WATERFALL_BARS) {
            val vBase = b * vPer
            val iBase = b * iPer
            for (k in 0 until iPer) {
                barIdx[iBase + k] = (vBase + unitBarTemplate.indices[k].toInt()).toShort()
            }
        }
        barVbo = genBuffer(GLES30.GL_ARRAY_BUFFER, barVerts.size * 4, GLES30.GL_DYNAMIC_DRAW)
        barIbo = genStaticShortIbo(barIdx)

        // Shared quad batch IBO for grid, sparks, badges
        val maxQuads = max(MAX_GRID_LINES, max(MAX_BADGES, MAX_SPARKS))
        val qbIdx = ShortArray(maxQuads * 6)
        for (q in 0 until maxQuads) {
            val vb = (q * 4).toShort()
            val ib = q * 6
            qbIdx[ib + 0] = vb; qbIdx[ib + 1] = (vb + 1).toShort(); qbIdx[ib + 2] = (vb + 2).toShort()
            qbIdx[ib + 3] = vb; qbIdx[ib + 4] = (vb + 2).toShort(); qbIdx[ib + 5] = (vb + 3).toShort()
        }
        quadBatchIbo = genStaticShortIbo(qbIdx)
        gridVbo = genBuffer(GLES30.GL_ARRAY_BUFFER, gridVerts.size * 4, GLES30.GL_DYNAMIC_DRAW)
        gridIbo = quadBatchIbo
        sparkVbo = genBuffer(GLES30.GL_ARRAY_BUFFER, sparkVerts.size * 4, GLES30.GL_DYNAMIC_DRAW)
        fingerBadgeVbo = genBuffer(GLES30.GL_ARRAY_BUFFER, fingerBadgeVerts.size * 4, GLES30.GL_DYNAMIC_DRAW)
        dynamicBadgeVbo = genBuffer(GLES30.GL_ARRAY_BUFFER, dynamicBadgeVerts.size * 4, GLES30.GL_DYNAMIC_DRAW)
    }

    private fun uploadTextures() {
        fun upAndRecycle(bmp: android.graphics.Bitmap, mipmap: Boolean = false): Int {
            val id = StageLabelAtlas.uploadTexture(bmp, clamp = true, mipmap = mipmap)
            bmp.recycle()
            return id
        }
        texNoteLabels = upAndRecycle(StageLabelAtlas.createWhiteKeyLabelBitmap(StageKeyLabelMode.NOTE), mipmap = true)
        texSolfegeLabels = upAndRecycle(StageLabelAtlas.createWhiteKeyLabelBitmap(StageKeyLabelMode.SOLFEGE), mipmap = true)
        texNameplate = upAndRecycle(StageLabelAtlas.createNameplateBitmap(), mipmap = true)
        texRipple = upAndRecycle(StageLabelAtlas.createRippleBitmap())
        texSpark = upAndRecycle(StageLabelAtlas.createSparkBitmap())
        texBackdropDark = upAndRecycle(StageLabelAtlas.createBackdropBitmap(true))
        texBackdropLight = upAndRecycle(StageLabelAtlas.createBackdropBitmap(false))
        texFingerAtlas = upAndRecycle(StageLabelAtlas.createFingerBadgeAtlasBitmap())
        dynamicBadgeAtlas.ensureGlTexture()
    }

    private fun loadAndUploadHands() {
        val leftAsset = GLBHandLoader.loadHand(context, StageHandSide.LEFT)
        val rightAsset = GLBHandLoader.loadHand(context, StageHandSide.RIGHT)
        leftHandCtrl = HandRigController(leftAsset)
        rightHandCtrl = HandRigController(rightAsset)
        leftHandGl = uploadHandBuffers(leftAsset)
        rightHandGl = uploadHandBuffers(rightAsset)
    }

    private fun uploadHandBuffers(asset: GLBHandLoader.LoadedHandAsset): HandGlBuffers {
        val vbo = genBuffer(GLES30.GL_ARRAY_BUFFER, asset.vertices.size * 4, GLES30.GL_STATIC_DRAW)
        GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, vbo)
        val fb = makeFloatBuffer(asset.vertices.size)
        fb.put(asset.vertices).position(0)
        GLES30.glBufferSubData(GLES30.GL_ARRAY_BUFFER, 0, asset.vertices.size * 4, fb)
        GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, 0)
        val ibo = genStaticShortIbo(asset.indices)
        return HandGlBuffers(vbo, ibo, asset.indices.size)
    }

    // --- Camera (Exact 38° vFov + Closed-Form Z Shift for All 5 Form Factors) ---

    private fun updateCamera(
        dt: Float,
        snap: StageFrameSnapshot,
        tZoom: Float,
        tPanX: Float,
        tPanZ: Float,
        tYaw: Float,
        tPitch: Float,
        doReset: Boolean,
        gesture: Boolean
    ) {
        val w: Int
        val h: Int
        synchronized(rayLock) {
            w = viewWidth
            h = viewHeight
        }
        val aspect = max(0.35f, w.toFloat() / max(1, h).toFloat())

        if (doReset) {
            curYawDelta = atan2(sin(curYawDelta), cos(curYawDelta))
        }
        val userRate = 1f - exp(-dt / 0.08f)
        curZoom += (tZoom - curZoom) * userRate
        curPanX += (tPanX - curPanX) * userRate
        curPanZ += (tPanZ - curPanZ) * userRate
        curYawDelta += (tYaw - curYawDelta) * userRate
        curPitchDelta += (tPitch - curPitchDelta) * userRate

        val target = computeBaseCameraTarget(
            width = w,
            height = h,
            mode = snap.settings.mode,
            cameraPreset = snap.settings.cameraPreset,
            songCenterX = snap.songCenterX,
            songSpanWidth = snap.songSpanWidth,
            elapsedPlayTime = elapsedPlayTime
        )
        val bPos = target.pos
        val bLook = target.lookAt
        synchronized(lock) {
            baseYawHint = target.baseYaw
            basePitchHint = target.basePitch
        }

        val vpChanged = w != lastViewportW || h != lastViewportH
        val modeChanged = lastMode != null && lastMode != snap.settings.mode
        val presetChanged = lastPreset != null && lastPreset != snap.settings.cameraPreset
        lastViewportW = w; lastViewportH = h; lastMode = snap.settings.mode; lastPreset = snap.settings.cameraPreset

        if (!camInitialized || (vpChanged && !modeChanged) || (doReset && !presetChanged)) {
            smoothedBasePos = bPos
            smoothedBaseLook = bLook
            curVFovDeg = target.effectiveVFovDeg
            camInitialized = true
        } else {
            val baseRate = 1f - exp(-dt / (if (gesture) 0.08f else 0.28f))
            smoothedBasePos = Vec3.lerp(smoothedBasePos, bPos, baseRate)
            smoothedBaseLook = Vec3.lerp(smoothedBaseLook, bLook, baseRate)
            curVFovDeg += (target.effectiveVFovDeg - curVFovDeg) * baseRate
        }

        val sOff = smoothedBasePos - smoothedBaseLook
        val sR = max(0.001f, sOff.length())
        val sYaw = atan2(sOff.x, sOff.z) + curYawDelta
        val sPitch = (asin((sOff.y / sR).coerceIn(-0.999f, 0.999f)) + curPitchDelta).coerceIn(CAMERA_PITCH_MIN, CAMERA_PITCH_MAX)
        val finalR = (sR * curZoom).coerceIn(CAMERA_DIST_MIN, CAMERA_DIST_MAX)
        val cosP = cos(sPitch)

        curLookAt = Vec3(smoothedBaseLook.x + curPanX, smoothedBaseLook.y, smoothedBaseLook.z + curPanZ)
        curCamPos = Vec3(
            curLookAt.x + sin(sYaw) * cosP * finalR,
            curLookAt.y + sin(sPitch) * finalR,
            curLookAt.z + cos(sYaw) * cosP * finalR
        )
        camPosArr[0] = curCamPos.x; camPosArr[1] = curCamPos.y; camPosArr[2] = curCamPos.z

        Mat4.setPerspective(projMatrix, curVFovDeg, aspect, 0.1f, 120f)
        Mat4.setLookAt(viewMatrix, curCamPos, curLookAt, Vec3.UP)
        Mat4.multiply(projViewMatrix, projMatrix, viewMatrix)
        Mat4.invert4x4(invProjViewMatrix, projViewMatrix)
        synchronized(rayLock) {
            System.arraycopy(invProjViewMatrix, 0, lastRayInvPV, 0, 16)
        }
    }

    // --- Keys, LED Strips, Labels, Ripples & Brass Damper Rail ---

    private fun updateKeysAndDamper(dt: Float, snap: StageFrameSnapshot) {
        for (st in keyStates) {
            st.tgtPress = 0f; st.tgtGlow = 0f; st.owner = 0
        }

        val showDyn = snap.settings.showDynamics
        nextContactsScratch.clear()
        for (ak in snap.activeKeys) {
            val midi = ak.midi
            if (midi !in StageMetrics.MIN_MIDI..StageMetrics.MAX_MIDI) continue
            val st = keyStates[midi]
            val vel = if (showDyn) StageMetrics.normalizeVelocity(ak.velocity) else 0.72f
            val press = 0.68f + (if (showDyn) vel else 0.78f) * 0.32f
            val isBlack = StageMetrics.isBlackPitch(midi)
            if (press > st.tgtPress) {
                st.tgtPress = press
                st.tgtVel = vel
                st.tgtGlow = 0.45f + vel * 0.75f
                st.owner = if (ak.hand == StageHandSide.RIGHT) 2 else 1
                if (ak.hand == StageHandSide.RIGHT) {
                    if (isBlack) { st.tgtR = 0.984f; st.tgtG = 0.749f; st.tgtB = 0.141f }
                    else { st.tgtR = 0.918f; st.tgtG = 0.596f; st.tgtB = 0.039f }
                } else {
                    if (isBlack) { st.tgtR = 0.376f; st.tgtG = 0.647f; st.tgtB = 0.980f }
                    else { st.tgtR = 0.055f; st.tgtG = 0.647f; st.tgtB = 0.914f }
                }
                if (!st.wasPressed || prevContactIds[midi] != ak.noteId) {
                    if (ak.hand == StageHandSide.RIGHT) {
                        spawnRipple(midi, 0.992f, 0.902f, 0.541f, vel, showDyn)
                    } else {
                        spawnRipple(midi, 0.490f, 0.827f, 0.988f, vel, showDyn)
                    }
                }
            }
            nextContactsScratch[midi] = ak.noteId
        }
        prevContactIds.clear()
        prevContactIds.putAll(nextContactsScratch)

        for (midi in snap.manualActiveNotes) {
            if (midi !in StageMetrics.MIN_MIDI..StageMetrics.MAX_MIDI) continue
            val st = keyStates[midi]
            st.tgtPress = 0.96f
            st.tgtVel = 0.85f
            st.tgtGlow = 0.95f
            st.owner = 3
            st.tgtR = 0.063f; st.tgtG = 0.725f; st.tgtB = 0.506f
            if (!st.wasPressed) spawnRipple(midi, 0.431f, 0.906f, 0.718f, 0.85f, true)
        }

        val cRate = 1f - exp(-dt / 0.04f)
        var whiteDirty = false
        var blackDirty = false
        var labelDirty = false

        fun stepKey(slice: PianoGeometry.KeyRestSlice, isBlack: Boolean) {
            val midi = slice.spec.midi
            val st = keyStates[midi]
            val active = st.tgtPress > 0f
            val pressing = st.tgtPress > st.curPress
            val tau = if (showDyn) {
                val dyn = StageMetrics.mapDynamicIntensity(st.tgtVel.toDouble())
                if (pressing) 0.034f - 0.026f * dyn else 0.034f - 0.012f * dyn
            } else {
                if (pressing) 0.012f else 0.028f
            }
            val rate = 1f - exp(-dt / tau)
            val oldPress = st.curPress
            val oldGlow = st.curGlow
            st.curPress += (st.tgtPress - st.curPress) * rate
            st.curGlow += (st.tgtGlow - st.curGlow) * rate
            if (kotlin.math.abs(st.tgtPress - st.curPress) <= 0.001f) st.curPress = st.tgtPress
            if (kotlin.math.abs(st.tgtGlow - st.curGlow) <= 0.001f) st.curGlow = st.tgtGlow
            st.activeR += (st.tgtR - st.activeR) * cRate
            st.activeG += (st.tgtG - st.activeG) * cRate
            st.activeB += (st.tgtB - st.activeB) * cRate
            st.wasPressed = active
            if (st.owner != 0) st.activeOwner = st.owner
            else if (st.curPress == 0f && st.curGlow == 0f) st.activeOwner = 0

            val changed = active || oldPress != st.curPress || oldGlow != st.curGlow || st.activeOwner != 0
            if (changed) {
                val angle = st.curPress * slice.maxDipAngle
                keyDipByMidi[midi] = -sin(angle) * slice.leverArm
                val baseLin = if (isBlack) blackKeyBaseLin else whiteKeyBaseLin
                val lit = st.curPress > 0.002f || st.curGlow > 0.002f
                val colLin = if (lit) {
                    val amt = if (isBlack) min(0.70f, st.curGlow * 0.64f) else min(0.92f, max(st.curPress * 0.88f, st.curGlow * 0.86f))
                    val bR = if (isBlack) 0.102f else 0.969f
                    val bG = if (isBlack) 0.122f else 0.957f
                    val bB = if (isBlack) 0.169f else 0.925f
                    writeSrgbToLinear(
                        keyColLinScratch,
                        bR + (st.activeR - bR) * amt,
                        bG + (st.activeG - bG) * amt,
                        bB + (st.activeB - bB) * amt
                    )
                    keyColLinScratch
                } else baseLin
                val emit = if (lit) (if (isBlack) st.curGlow * 0.65f else st.curGlow * 0.14f) else 0f
                writeKeySlice(slice, angle, colLin, emit, isBlack)
                if (isBlack) blackDirty = true else {
                    whiteDirty = true
                    updateWhiteKeyLabelQuad(slice.spec, angle)
                    labelDirty = true
                }
            }
        }

        for (s in whiteTemplate.slices) stepKey(s, false)
        for (s in blackTemplate.slices) stepKey(s, true)
        if (whiteDirty) uploadFloatSub(whiteKeyVbo, whiteKeyFb, whiteKeyStaging)
        if (blackDirty) uploadFloatSub(blackKeyVbo, blackKeyFb, blackKeyStaging)
        if (labelDirty) uploadFloatSub(labelVbo, labelFb, labelVerts)

        // Brass sustain damper rail smooth lift
        val tgtLift = if (snap.pedalActive) 1f else 0f
        val dTau = if (tgtLift > damperLift) 0.042f else 0.075f
        damperLift += (tgtLift - damperLift) * (1f - exp(-dt / dTau))
        if (kotlin.math.abs(tgtLift - damperLift) < 0.001f) damperLift = tgtLift
    }

    private fun writeKeySlice(
        slice: PianoGeometry.KeyRestSlice,
        angle: Float,
        colLin: FloatArray,
        emit: Float,
        isBlack: Boolean
    ) {
        val dstArr = if (isBlack) blackKeyStaging else whiteKeyStaging
        val cosA = cos(angle); val sinA = sin(angle)
        val pivotY = slice.pivotY
        val keyBackZ = StageMetrics.KEY_BACK_Z
        val rotated = kotlin.math.abs(angle) > 0.0002f
        val pos = slice.positions
        val norm = slice.normals
        val vStart = slice.vertexStart
        val r = colLin[0]; val g = colLin[1]; val b = colLin[2]
        for (vi in 0 until slice.vertexCount) {
            val s = vi * 3
            val d = (vStart + vi) * 10
            val px = pos[s]; val py = pos[s + 1]; val pz = pos[s + 2]
            val nx = norm[s]; val ny = norm[s + 1]; val nz = norm[s + 2]
            if (rotated) {
                val dy = py - pivotY
                val dz = pz - keyBackZ
                dstArr[d + 0] = px
                dstArr[d + 1] = pivotY + dy * cosA - dz * sinA
                dstArr[d + 2] = keyBackZ + dy * sinA + dz * cosA
                dstArr[d + 3] = nx
                dstArr[d + 4] = ny * cosA - nz * sinA
                dstArr[d + 5] = ny * sinA + nz * cosA
            } else {
                dstArr[d + 0] = px; dstArr[d + 1] = py; dstArr[d + 2] = pz
                dstArr[d + 3] = nx; dstArr[d + 4] = ny; dstArr[d + 5] = nz
            }
            dstArr[d + 6] = r; dstArr[d + 7] = g; dstArr[d + 8] = b; dstArr[d + 9] = emit
        }
    }

    private fun updateAllWhiteKeyLabelQuads() {
        for (spec in StageMetrics.allKeySpecs) {
            if (!spec.isBlack) updateWhiteKeyLabelQuad(spec, 0f)
        }
    }

    private fun updateWhiteKeyLabelQuad(spec: StageMetrics.KeySpec, angle: Float) {
        val half = StageMetrics.WHITE_KEY_WIDTH * 0.86f * 0.5f
        val localY = 0.005f
        val zCenter = StageMetrics.WHITE_KEY_DEPTH - 0.175f
        val zBack = zCenter - half
        val zFront = zCenter + half
        val cosA = cos(angle); val sinA = sin(angle)
        val pivotY = StageMetrics.WHITE_KEY_TOP_Y
        val keyBackZ = StageMetrics.KEY_BACK_Z
        val yBack = pivotY + localY * cosA - zBack * sinA
        val zWBack = keyBackZ + localY * sinA + zBack * cosA
        val yFront = pivotY + localY * cosA - zFront * sinA
        val zWFront = keyBackZ + localY * sinA + zFront * cosA
        val xL = spec.x - half
        val xR = spec.x + half
        val b = spec.whiteIndex * 20
        labelVerts[b + 0] = xL; labelVerts[b + 1] = yBack; labelVerts[b + 2] = zWBack
        labelVerts[b + 5] = xR; labelVerts[b + 6] = yBack; labelVerts[b + 7] = zWBack
        labelVerts[b + 10] = xL; labelVerts[b + 11] = yFront; labelVerts[b + 12] = zWFront
        labelVerts[b + 15] = xR; labelVerts[b + 16] = yFront; labelVerts[b + 17] = zWFront
    }

    private fun spawnRipple(midi: Int, r: Float, g: Float, b: Float, vel: Float, showDyn: Boolean) {
        val spec = StageMetrics.keySpec(midi)
        var slot = ripplePool.firstOrNull { !it.active }
        if (slot == null) slot = ripplePool.maxByOrNull { it.age } ?: return
        val v = if (showDyn) vel else 0.70f
        slot.active = true
        slot.age = 0f
        slot.midi = midi
        slot.x = spec.x
        slot.z = if (spec.isBlack) StageMetrics.BLACK_KEY_CENTER_Z + 0.16f else StageMetrics.KEY_FRONT_Z - 0.34f
        slot.duration = 0.34f + v * 0.22f
        slot.maxScale = (if (spec.isBlack) 0.32f else 0.40f) + v * 0.28f
        slot.baseOpacity = 0.22f + v * 0.26f
        slot.r = r; slot.g = g; slot.b = b
    }

    private fun updateRipples(dt: Float) {
        for (s in ripplePool) {
            if (!s.active) continue
            s.age += dt
            if (s.age >= s.duration) s.active = false
        }
    }

    private fun writeSrgbToLinear(out: FloatArray, r: Float, g: Float, b: Float) {
        fun conv(c: Float): Float {
            val cl = c.coerceIn(0f, 1f)
            return if (cl <= 0.04045f) cl / 12.92f else ((cl + 0.055f) / 1.055f).pow(2.4f)
        }
        out[0] = conv(r)
        out[1] = conv(g)
        out[2] = conv(b)
    }

    // --- Draw Passes ---

    private fun drawFloor(dark: Boolean, fogCol: FloatArray, fogStart: Float, fogEnd: Float) {
        val m = meshFloor ?: return
        if (progFloor == 0) return
        GLES30.glUseProgram(progFloor)
        GLES30.glUniformMatrix4fv(uFloorMVP, 1, false, projViewMatrix, 0)
        GLES30.glUniform3fv(uFloorCamPos, 1, camPosArr, 0)
        val base = if (dark) darkFloorBaseLin else lightFloorBaseLin
        val spec = if (dark) darkFloorSpecLin else lightFloorSpecLin
        GLES30.glUniform3fv(uFloorBase, 1, base, 0)
        GLES30.glUniform3fv(uFloorSpec, 1, spec, 0)
        GLES30.glUniform1f(uFloorShininess, if (dark) 44f else 26f)
        GLES30.glUniform3fv(uFloorFogColor, 1, fogCol, 0)
        GLES30.glUniform1f(uFloorFogStart, fogStart)
        GLES30.glUniform1f(uFloorFogEnd, fogEnd)

        GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, m.vbo)
        GLES30.glBindBuffer(GLES30.GL_ELEMENT_ARRAY_BUFFER, m.ibo)
        GLES30.glEnableVertexAttribArray(0)
        GLES30.glEnableVertexAttribArray(1)
        GLES30.glVertexAttribPointer(0, 3, GLES30.GL_FLOAT, false, 20, 0)
        GLES30.glVertexAttribPointer(1, 2, GLES30.GL_FLOAT, false, 20, 12)
        GLES30.glDrawElements(GLES30.GL_TRIANGLES, m.indexCount, GLES30.GL_UNSIGNED_SHORT, 0)
        GLES30.glDisableVertexAttribArray(0)
        GLES30.glDisableVertexAttribArray(1)
    }

    private fun drawChassis(
        dark: Boolean,
        showPedal: Boolean,
        ambCol: FloatArray,
        keyDir: FloatArray,
        keyCol: FloatArray,
        rimCol: FloatArray,
        fogCol: FloatArray,
        fogStart: Float,
        fogEnd: Float
    ) {
        if (progChassis == 0) return
        GLES30.glUseProgram(progChassis)
        GLES30.glUniform3fv(uChassisCamPos, 1, camPosArr, 0)
        GLES30.glUniform3fv(uChassisAmbientColor, 1, ambCol, 0)
        GLES30.glUniform3fv(uChassisKeyDir, 1, keyDir, 0)
        GLES30.glUniform3fv(uChassisKeyColor, 1, keyCol, 0)
        GLES30.glUniform3fv(uChassisRimDir, 1, rimDir, 0)
        GLES30.glUniform3fv(uChassisRimColor, 1, rimCol, 0)
        GLES30.glUniform3fv(uChassisFogColor, 1, fogCol, 0)
        GLES30.glUniform1f(uChassisFogStart, fogStart)
        GLES30.glUniform1f(uChassisFogEnd, fogEnd)
        GLES30.glUniform1f(uChassisAlpha, 1f)

        fun drawOne(
            mesh: StaticGlMesh?,
            model: FloatArray,
            base: FloatArray,
            spec: FloatArray,
            emit: FloatArray,
            emitInt: Float,
            shininess: Float
        ) {
            mesh ?: return
            Mat4.multiply(mvpMatrix, projViewMatrix, model)
            GLES30.glUniformMatrix4fv(uChassisMVP, 1, false, mvpMatrix, 0)
            GLES30.glUniformMatrix4fv(uChassisModel, 1, false, model, 0)
            GLES30.glUniform3fv(uChassisBaseColor, 1, base, 0)
            GLES30.glUniform3fv(uChassisSpecColor, 1, spec, 0)
            GLES30.glUniform3fv(uChassisEmissionColor, 1, emit, 0)
            GLES30.glUniform1f(uChassisEmissionIntensity, emitInt)
            GLES30.glUniform1f(uChassisShininess, shininess)
            GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, mesh.vbo)
            GLES30.glBindBuffer(GLES30.GL_ELEMENT_ARRAY_BUFFER, mesh.ibo)
            GLES30.glEnableVertexAttribArray(0)
            GLES30.glEnableVertexAttribArray(1)
            GLES30.glVertexAttribPointer(0, 3, GLES30.GL_FLOAT, false, 24, 0)
            GLES30.glVertexAttribPointer(1, 3, GLES30.GL_FLOAT, false, 24, 12)
            GLES30.glDrawElements(GLES30.GL_TRIANGLES, mesh.indexCount, GLES30.GL_UNSIGNED_SHORT, 0)
            GLES30.glDisableVertexAttribArray(0)
            GLES30.glDisableVertexAttribArray(1)
        }

        drawOne(meshKeybed, identityMat, if (dark) innerDarkCol else innerLightCol, innerSpecCol, zeroVec3, 0f, 18f)
        drawOne(meshEbony, identityMat, if (dark) ebonyDarkCol else ebonyLightCol, ebonySpecCol, if (dark) ebonyEmitDarkCol else ebonyEmitLightCol, if (dark) 0.14f else 0.30f, if (dark) 38f else 32f)
        drawOne(meshGold, identityMat, goldCol, goldSpecCol, goldEmitCol, 0.46f, 112f)
        drawOne(meshFelt, identityMat, feltCol, feltSpecCol, feltEmitCol, 0.50f, 8f)

        if (showPedal) {
            Mat4.setTranslation(damperModel, 0f, damperLift * 0.048f, 0f)
            drawOne(meshDamper, damperModel, damperCol, damperSpecCol, damperEmitCol, 0.22f + damperLift * 0.68f, 128f)
            if (damperLift > 0.02f) {
                GLES30.glEnable(GLES30.GL_BLEND)
                GLES30.glBlendFunc(GLES30.GL_SRC_ALPHA, GLES30.GL_ONE)
                GLES30.glDepthMask(false)
                GLES30.glUniform1f(uChassisAlpha, damperLift * 0.80f)
                drawOne(meshDamperGlow, damperModel, damperGlowCol, whiteVec3, damperGlowEmitCol, 0.9f, 64f)
                GLES30.glDepthMask(true)
                GLES30.glDisable(GLES30.GL_BLEND)
            }
        }
    }

    private fun drawKeyBatch(
        isBlack: Boolean,
        ambCol: FloatArray,
        keyDir: FloatArray,
        keyCol: FloatArray,
        rimCol: FloatArray,
        fogCol: FloatArray,
        fogStart: Float,
        fogEnd: Float
    ) {
        if (progKeys == 0) return
        val vbo = if (isBlack) blackKeyVbo else whiteKeyVbo
        val ibo = if (isBlack) blackKeyIbo else whiteKeyIbo
        val idxCount = if (isBlack) blackTemplate.indices.size else whiteTemplate.indices.size

        GLES30.glUseProgram(progKeys)
        GLES30.glUniformMatrix4fv(uKeysMVP, 1, false, projViewMatrix, 0)
        GLES30.glUniform3fv(uKeysCamPos, 1, camPosArr, 0)
        GLES30.glUniform3fv(uKeysSpecColor, 1, if (isBlack) blackKeySpecCol else whiteKeySpecCol, 0)
        GLES30.glUniform1f(uKeysShininess, if (isBlack) 56f else 92f)
        GLES30.glUniform3fv(uKeysAmbientColor, 1, ambCol, 0)
        GLES30.glUniform3fv(uKeysKeyDir, 1, keyDir, 0)
        GLES30.glUniform3fv(uKeysKeyColor, 1, keyCol, 0)
        GLES30.glUniform3fv(uKeysRimDir, 1, rimDir, 0)
        GLES30.glUniform3fv(uKeysRimColor, 1, rimCol, 0)
        GLES30.glUniform3fv(uKeysFogColor, 1, fogCol, 0)
        GLES30.glUniform1f(uKeysFogStart, fogStart)
        GLES30.glUniform1f(uKeysFogEnd, fogEnd)

        GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, vbo)
        GLES30.glBindBuffer(GLES30.GL_ELEMENT_ARRAY_BUFFER, ibo)
        GLES30.glEnableVertexAttribArray(0)
        GLES30.glEnableVertexAttribArray(1)
        GLES30.glEnableVertexAttribArray(2)
        GLES30.glVertexAttribPointer(0, 3, GLES30.GL_FLOAT, false, 40, 0)
        GLES30.glVertexAttribPointer(1, 3, GLES30.GL_FLOAT, false, 40, 12)
        GLES30.glVertexAttribPointer(2, 4, GLES30.GL_FLOAT, false, 40, 24)
        GLES30.glDrawElements(GLES30.GL_TRIANGLES, idxCount, GLES30.GL_UNSIGNED_SHORT, 0)
        GLES30.glDisableVertexAttribArray(0)
        GLES30.glDisableVertexAttribArray(1)
        GLES30.glDisableVertexAttribArray(2)
    }

    private fun drawWhiteKeyLabels(mode: StageKeyLabelMode) {
        if (progTextured == 0) return
        val tex = if (mode == StageKeyLabelMode.SOLFEGE) texSolfegeLabels else texNoteLabels
        if (tex == 0) return
        GLES30.glEnable(GLES30.GL_BLEND)
        GLES30.glBlendFunc(GLES30.GL_ONE, GLES30.GL_ONE_MINUS_SRC_ALPHA)
        GLES30.glDepthMask(false)
        GLES30.glUseProgram(progTextured)
        GLES30.glUniformMatrix4fv(uTexturedMVP, 1, false, projViewMatrix, 0)
        GLES30.glActiveTexture(GLES30.GL_TEXTURE0)
        GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, tex)
        GLES30.glUniform1i(uTexturedTex, 0)
        GLES30.glUniform4f(uTexturedTint, 1f, 1f, 1f, 0.94f)
        GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, labelVbo)
        GLES30.glBindBuffer(GLES30.GL_ELEMENT_ARRAY_BUFFER, labelIbo)
        GLES30.glEnableVertexAttribArray(0)
        GLES30.glEnableVertexAttribArray(1)
        GLES30.glVertexAttribPointer(0, 3, GLES30.GL_FLOAT, false, 20, 0)
        GLES30.glVertexAttribPointer(1, 2, GLES30.GL_FLOAT, false, 20, 12)
        GLES30.glDrawElements(GLES30.GL_TRIANGLES, StageMetrics.TOTAL_WHITE_KEYS * 6, GLES30.GL_UNSIGNED_SHORT, 0)
        GLES30.glDisableVertexAttribArray(0)
        GLES30.glDisableVertexAttribArray(1)
        GLES30.glDepthMask(true)
        GLES30.glDisable(GLES30.GL_BLEND)
    }

    private fun drawLedStrips(dark: Boolean) {
        if (progColorAlpha == 0) return
        var count = 0
        val keyBackZ = StageMetrics.KEY_BACK_Z
        for (spec in StageMetrics.allKeySpecs) {
            val st = keyStates[spec.midi]
            if (st.curPress <= 0.02f || st.curGlow <= 0.006f || st.activeOwner == 0) continue
            if (count >= MAX_LED_STRIPS) break
            val isBlack = spec.isBlack
            val hw = (if (isBlack) StageMetrics.BLACK_KEY_WIDTH - 0.032f else StageMetrics.WHITE_KEY_WIDTH - 0.026f) * 0.5f
            val hh = (if (isBlack) 0.018f else 0.026f) * 0.5f
            val hd = 0.009f
            val localY = if (isBlack) -0.012f else -0.014f
            val localZ = if (isBlack) StageMetrics.BLACK_KEY_DEPTH - 0.08f else StageMetrics.WHITE_KEY_DEPTH + 0.002f
            val pivotY = if (isBlack) StageMetrics.BLACK_KEY_TOP_Y else StageMetrics.WHITE_KEY_TOP_Y
            val angle = st.curPress * (if (isBlack) 0.076f else 0.082f)
            val cosA = cos(angle); val sinA = sin(angle)
            val r: Float; val g: Float; val b: Float
            when (st.activeOwner) {
                2 -> { r = 0.992f; g = 0.855f; b = 0.360f }
                1 -> { r = 0.490f; g = 0.827f; b = 0.988f }
                else -> { r = 0.431f; g = 0.906f; b = 0.718f }
            }
            val a = min(0.95f, st.curPress * (if (isBlack) 0.88f else 0.94f))

            fun xform(lx: Float, ly: Float, lz: Float, dstOff: Int) {
                val py = localY + ly
                val pz = localZ + lz
                ledVerts[dstOff + 0] = spec.x + lx
                ledVerts[dstOff + 1] = pivotY + py * cosA - pz * sinA
                ledVerts[dstOff + 2] = keyBackZ + py * sinA + pz * cosA
                ledVerts[dstOff + 3] = r
                ledVerts[dstOff + 4] = g
                ledVerts[dstOff + 5] = b
                ledVerts[dstOff + 6] = a
            }
            ledCornersX[0] = -hw; ledCornersY[0] = -hh; ledCornersZ[0] = hd
            ledCornersX[1] = hw;  ledCornersY[1] = -hh; ledCornersZ[1] = hd
            ledCornersX[2] = hw;  ledCornersY[2] = hh;  ledCornersZ[2] = hd
            ledCornersX[3] = -hw; ledCornersY[3] = hh;  ledCornersZ[3] = hd
            ledCornersX[4] = -hw; ledCornersY[4] = -hh; ledCornersZ[4] = -hd
            ledCornersX[5] = hw;  ledCornersY[5] = -hh; ledCornersZ[5] = -hd
            ledCornersX[6] = hw;  ledCornersY[6] = hh;  ledCornersZ[6] = -hd
            ledCornersX[7] = -hw; ledCornersY[7] = hh;  ledCornersZ[7] = -hd
            var base = count * 24 * 7
            for (f in ledFaces) {
                for (ci in f) {
                    xform(ledCornersX[ci], ledCornersY[ci], ledCornersZ[ci], base)
                    base += 7
                }
            }
            count += 1
        }
        if (count == 0) return
        uploadFloatSub(ledVbo, ledFb, ledVerts, count * 24 * 7)
        GLES30.glEnable(GLES30.GL_BLEND)
        GLES30.glBlendFunc(GLES30.GL_SRC_ALPHA, if (dark) GLES30.GL_ONE else GLES30.GL_ONE_MINUS_SRC_ALPHA)
        GLES30.glDepthMask(false)
        GLES30.glUseProgram(progColorAlpha)
        GLES30.glUniformMatrix4fv(uColorAlphaMVP, 1, false, projViewMatrix, 0)
        GLES30.glUniform1f(uColorAlphaOpacityScale, 1f)
        GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, ledVbo)
        GLES30.glBindBuffer(GLES30.GL_ELEMENT_ARRAY_BUFFER, ledIbo)
        GLES30.glEnableVertexAttribArray(0)
        GLES30.glEnableVertexAttribArray(1)
        GLES30.glVertexAttribPointer(0, 3, GLES30.GL_FLOAT, false, 28, 0)
        GLES30.glVertexAttribPointer(1, 4, GLES30.GL_FLOAT, false, 28, 12)
        GLES30.glDrawElements(GLES30.GL_TRIANGLES, count * 36, GLES30.GL_UNSIGNED_SHORT, 0)
        GLES30.glDisableVertexAttribArray(0)
        GLES30.glDisableVertexAttribArray(1)
        GLES30.glDepthMask(true)
        GLES30.glDisable(GLES30.GL_BLEND)
    }

    private fun drawRipples(dark: Boolean) {
        val m = meshUnitQuad ?: return
        if (progTextured == 0 || texRipple == 0) return
        var any = false
        for (s in ripplePool) if (s.active) { any = true; break }
        if (!any) return

        GLES30.glEnable(GLES30.GL_BLEND)
        GLES30.glBlendFunc(GLES30.GL_ONE, if (dark) GLES30.GL_ONE else GLES30.GL_ONE_MINUS_SRC_ALPHA)
        GLES30.glDepthMask(false)
        GLES30.glUseProgram(progTextured)
        GLES30.glActiveTexture(GLES30.GL_TEXTURE0)
        GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, texRipple)
        GLES30.glUniform1i(uTexturedTex, 0)
        val mvpLoc = uTexturedMVP
        val tintLoc = uTexturedTint

        GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, m.vbo)
        GLES30.glBindBuffer(GLES30.GL_ELEMENT_ARRAY_BUFFER, m.ibo)
        GLES30.glEnableVertexAttribArray(0)
        GLES30.glEnableVertexAttribArray(1)
        GLES30.glVertexAttribPointer(0, 3, GLES30.GL_FLOAT, false, 20, 0)
        GLES30.glVertexAttribPointer(1, 2, GLES30.GL_FLOAT, false, 20, 12)

        for (s in ripplePool) {
            if (!s.active) continue
            val p = (s.age / s.duration).coerceIn(0f, 1f)
            val alpha = s.baseOpacity * (1f - p).pow(1.8f)
            if (alpha < 0.015f) continue
            val scale = 0.12f + (1f - (1f - p).pow(2.4f)) * s.maxScale
            val spec = StageMetrics.keySpec(s.midi)
            val topY = (if (spec.isBlack) StageMetrics.BLACK_KEY_TOP_Y else StageMetrics.WHITE_KEY_TOP_Y) + keyDipByMidi[s.midi] + 0.016f
            Mat4.setTRS(modelMatrix, Vec3(s.x, topY, s.z), Quat.IDENTITY, Vec3(scale, 1f, scale))
            Mat4.multiply(mvpMatrix, projViewMatrix, modelMatrix)
            GLES30.glUniformMatrix4fv(mvpLoc, 1, false, mvpMatrix, 0)
            GLES30.glUniform4f(tintLoc, s.r, s.g, s.b, alpha)
            GLES30.glDrawElements(GLES30.GL_TRIANGLES, m.indexCount, GLES30.GL_UNSIGNED_SHORT, 0)
        }
        GLES30.glDisableVertexAttribArray(0)
        GLES30.glDisableVertexAttribArray(1)
        GLES30.glDepthMask(true)
        GLES30.glDisable(GLES30.GL_BLEND)
    }

    private fun drawWaterfall(dt: Float, snap: StageFrameSnapshot, dark: Boolean) {
        val targetVis = if (snap.settings.mode == StageVisualMode.WATERFALL) 1f else 0f
        waterfallOpacity += (targetVis - waterfallOpacity) * (1f - exp(-dt / 0.14f))
        if (kotlin.math.abs(targetVis - waterfallOpacity) <= 0.002f) waterfallOpacity = targetVis
        if (waterfallOpacity < 0.015f) return

        val runwayMvp = runwayMvpScratch
        Mat4.multiply(runwayMvp, projViewMatrix, runwayModel)
        val runwayMv = runwayMvScratch
        Mat4.multiply(runwayMv, viewMatrix, runwayModel)

        // 1. Backdrop plane
        val bgTex = if (dark) texBackdropDark else texBackdropLight
        drawTexturedMesh(meshBackdrop, bgTex, runwayModel, 1f, 1f, 1f, waterfallOpacity, additive = false)

        val speedUnit = StageMetrics.BASE_SPEED_UNIT * snap.settings.waterfallSpeed.coerceIn(0.4f, 3.0f)
        val runwayLen = StageMetrics.RUNWAY_LENGTH
        val lookaheadEnd = snap.currentBeat + (runwayLen / speedUnit).toDouble()

        // 2. Measure & beat horizontal grid lines
        drawWaterfallGrid(snap, speedUnit, runwayMvp, dark)

        // 3. Strike rail & halo
        val activeCnt = min(10, snap.activeKeys.size).toFloat()
        val railPulse = min(1f, (if (dark) 0.74f else 0.82f) + 0.06f * sin(pulsePhase * 0.5f) + min(0.20f, activeCnt * 0.03f))
        val haloAlpha = min(0.54f, (if (dark) 0.28f else 0.22f) + activeCnt * 0.036f)
        drawTexturedMesh(meshStrikeHalo, texSpark, runwayModel, 0.961f, 0.620f, 0.043f, haloAlpha * waterfallOpacity, additive = dark)
        meshStrikeRail?.let { sr ->
            if (progColorAlpha != 0) {
                GLES30.glEnable(GLES30.GL_BLEND)
                GLES30.glBlendFunc(GLES30.GL_SRC_ALPHA, if (dark) GLES30.GL_ONE else GLES30.GL_ONE_MINUS_SRC_ALPHA)
                GLES30.glDepthMask(false)
                GLES30.glUseProgram(progColorAlpha)
                GLES30.glUniformMatrix4fv(uColorAlphaMVP, 1, false, runwayMvp, 0)
                GLES30.glUniform1f(uColorAlphaOpacityScale, railPulse * waterfallOpacity)
                GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, sr.vbo)
                GLES30.glBindBuffer(GLES30.GL_ELEMENT_ARRAY_BUFFER, sr.ibo)
                GLES30.glEnableVertexAttribArray(0)
                GLES30.glEnableVertexAttribArray(1)
                GLES30.glVertexAttribPointer(0, 3, GLES30.GL_FLOAT, false, 28, 0)
                GLES30.glVertexAttribPointer(1, 4, GLES30.GL_FLOAT, false, 28, 12)
                GLES30.glDrawElements(GLES30.GL_TRIANGLES, sr.indexCount, GLES30.GL_UNSIGNED_SHORT, 0)
                GLES30.glDisableVertexAttribArray(0)
                GLES30.glDisableVertexAttribArray(1)
                GLES30.glDepthMask(true)
                GLES30.glDisable(GLES30.GL_BLEND)
            }
        }

        // 4. Batched chamfered glass falling note bars + upright badges
        val showBadges = snap.settings.noteBadgeMode != StageNoteBadgeMode.NONE
        val isFingerMode = snap.settings.noteBadgeMode == StageNoteBadgeMode.FINGER
        val vPer = unitBarTemplate.vertexCount
        var barCount = 0
        var fingerCount = 0
        var dynCount = 0

        activeIdByMidiScratch.clear()
        for (ak in snap.activeKeys) activeIdByMidiScratch[ak.midi] = ak.noteId

        for (note in snap.notes) {
            if (note.startBeat > lookaheadEnd) continue
            if (note.endBeat <= snap.currentBeat) continue
            if (snap.settings.handMode == StageHandPracticeMode.LEFT && note.hand != StageHandSide.LEFT) continue
            if (snap.settings.handMode == StageHandPracticeMode.RIGHT && note.hand != StageHandSide.RIGHT) continue
            if (note.midi !in StageMetrics.MIN_MIDI..StageMetrics.MAX_MIDI) continue

            val reached = note.startBeat <= snap.currentBeat
            val isActive = note.isActive || (reached && activeIdByMidiScratch[note.midi] == note.id)
            if (snap.settings.showHands && reached && !isActive) continue

            val spec = StageMetrics.keySpec(note.midi)
            val vel = if (snap.settings.showDynamics) StageMetrics.normalizeVelocity(note.velocity) else 0.72f
            val visStart = max(snap.currentBeat, note.startBeat)
            val visEnd = min(lookaheadEnd, note.endBeat)
            val dist = ((visStart - snap.currentBeat) * speedUnit).toFloat()
            if (dist >= runwayLen) continue
            val rawLen = ((visEnd - visStart) * speedUnit).toFloat()
            val gap = if (note.endBeat <= lookaheadEnd) min(0.06f, rawLen * 0.16f) else 0f
            val barLen = max(0.06f, rawLen - gap)
            val barW = spec.width * (if (spec.isBlack) 0.88f else 0.86f)
            val barH = (if (spec.isBlack) 0.11f else 0.095f) + (if (snap.settings.showDynamics) vel * 0.048f else 0.025f)
            val baseY = if (spec.isBlack) 0.05f else 0.015f
            val hFront = (runwayLen - dist) / 2.2f
            val hBack = (runwayLen - (dist + barLen)) / 2.2f
            val hFade = if (dist > runwayLen - 2.2f) max(0f, (runwayLen - dist) / 2.2f) else 1f
            val isRight = note.hand == StageHandSide.RIGHT
            val handF = if (isRight) 1f else 0f
            val actF = if (isActive) 1f else 0f

            if (barCount < MAX_WATERFALL_BARS) {
                var o = barCount * vPer * barFloatStride
                for (vi in 0 until vPer) {
                    barVerts[o + 0] = spec.x + unitBarTemplate.px[vi] * barW
                    barVerts[o + 1] = baseY + unitBarTemplate.py[vi] * barH
                    barVerts[o + 2] = -dist + unitBarTemplate.pz[vi] * barLen
                    if (spec.isBlack) {
                        barVerts[o + 3] = unitBarTemplate.nxB[vi]
                        barVerts[o + 4] = unitBarTemplate.nyB[vi]
                        barVerts[o + 5] = unitBarTemplate.nzB[vi]
                    } else {
                        barVerts[o + 3] = unitBarTemplate.nxW[vi]
                        barVerts[o + 4] = unitBarTemplate.nyW[vi]
                        barVerts[o + 5] = unitBarTemplate.nzW[vi]
                    }
                    val uvV = unitBarTemplate.v[vi]
                    barVerts[o + 6] = unitBarTemplate.u[vi]
                    barVerts[o + 7] = uvV
                    barVerts[o + 8] = handF
                    barVerts[o + 9] = vel
                    barVerts[o + 10] = actF
                    barVerts[o + 11] = if (uvV == 0f) hFront else hBack
                    o += barFloatStride
                }
                barCount += 1
            }

            // Collect upright badge quad
            if (showBadges && dist < runwayLen - 1.5f && hFade > 0.35f) {
                val pinActive = isActive && !snap.settings.showHands
                if (pinActive || dist >= 0.08f) {
                    val alpha = if (pinActive) 0.96f else hFade * 0.94f
                    if (isFingerMode && fingerCount < MAX_BADGES) {
                        val fIdx = (note.finger - 1).coerceIn(0, 4)
                        val row = (if (isRight) 1 else 0) + (if (note.isShifted) 2 else 0)
                        val u0 = fIdx.toFloat() / StageLabelAtlas.FINGER_ATLAS_COLS
                        val u1 = (fIdx + 1).toFloat() / StageLabelAtlas.FINGER_ATLAS_COLS
                        val v0 = row.toFloat() / StageLabelAtlas.FINGER_ATLAS_ROWS
                        val v1 = (row + 1).toFloat() / StageLabelAtlas.FINGER_ATLAS_ROWS
                        val hs = (if (pinActive) 0.195f else 0.165f) * 0.91f * 0.5f
                        writeBillboard(
                            fingerBadgeVerts, fingerCount * 44,
                            spec.x, baseY + barH + (if (pinActive) 0.14f else 0.115f), if (pinActive) -0.18f else -(dist + 0.16f),
                            hs, hs, u0, u1, v0, v1, 1f, 1f, 1f, alpha
                        )
                        fingerCount += 1
                    } else if (!isFingerMode && dynCount < MAX_BADGES) {
                        val isChordAnchor = note.chordSymbol != null && (note.chordAnchorId == null || note.chordAnchorId == note.id)
                        val text = when {
                            isChordAnchor -> note.chordSymbol!!
                            note.chordSymbol != null -> ""
                            !note.customLabel.isNullOrEmpty() -> note.customLabel
                            else -> formatBadge(note, snap)
                        }
                        if (text.isNotEmpty()) {
                            val key = (if (isRight) "R|" else "L|") + text
                            val uv = dynamicBadgeAtlas.entryFor(key, isRight, text)
                            if (uv != null) {
                                val bh = if (isChordAnchor) {
                                    val gapB = note.chordGapBeats ?: Double.POSITIVE_INFINITY
                                    val maxByGap = if (gapB.isFinite()) gapB.toFloat() * speedUnit * 0.75f else 0.33f
                                    max(0.21f, min(0.33f, maxByGap)) * 0.91f
                                } else {
                                    (if (pinActive) 0.195f else 0.165f) * 0.91f
                                }
                                writeBillboard(
                                    dynamicBadgeVerts, dynCount * 44,
                                    note.chordCenterX ?: spec.x,
                                    baseY + barH + (if (pinActive) 0.14f else 0.115f),
                                    if (pinActive) -0.18f else -(dist + 0.16f),
                                    bh * uv.aspect * 0.5f, bh * 0.5f,
                                    uv.u0, uv.u1, uv.v0, uv.v1, 1f, 1f, 1f, alpha
                                )
                                dynCount += 1
                            }
                        }
                    }
                }
            }
        }

        if (barCount > 0 && progWaterfallBar != 0) {
            uploadFloatSub(barVbo, barFb, barVerts, barCount * vPer * barFloatStride)
            GLES30.glEnable(GLES30.GL_BLEND)
            GLES30.glBlendFunc(GLES30.GL_SRC_ALPHA, GLES30.GL_ONE_MINUS_SRC_ALPHA)
            GLES30.glUseProgram(progWaterfallBar)
            GLES30.glUniformMatrix4fv(uBarMVP, 1, false, runwayMvp, 0)
            GLES30.glUniformMatrix4fv(uBarModel, 1, false, runwayModel, 0)
            GLES30.glUniform3fv(uBarCamPos, 1, camPosArr, 0)
            GLES30.glUniform3fv(uBarRhBase, 1, rhBarBaseLin, 0)
            GLES30.glUniform3fv(uBarRhBright, 1, rhBarBrightLin, 0)
            GLES30.glUniform3fv(uBarLhBase, 1, lhBarBaseLin, 0)
            GLES30.glUniform3fv(uBarLhBright, 1, lhBarBrightLin, 0)
            GLES30.glUniform3fv(uBarHorizonCol, 1, if (dark) darkHorizonLin else lightHorizonLin, 0)
            GLES30.glUniform1f(uBarVisAlpha, waterfallOpacity)
            GLES30.glUniform1f(uBarExposure, if (dark) 1.15f else 1.08f)

            val strideB = barFloatStride * 4
            GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, barVbo)
            GLES30.glBindBuffer(GLES30.GL_ELEMENT_ARRAY_BUFFER, barIbo)
            GLES30.glEnableVertexAttribArray(0)
            GLES30.glEnableVertexAttribArray(1)
            GLES30.glEnableVertexAttribArray(2)
            GLES30.glEnableVertexAttribArray(3)
            GLES30.glVertexAttribPointer(0, 3, GLES30.GL_FLOAT, false, strideB, 0)
            GLES30.glVertexAttribPointer(1, 3, GLES30.GL_FLOAT, false, strideB, 12)
            GLES30.glVertexAttribPointer(2, 2, GLES30.GL_FLOAT, false, strideB, 24)
            GLES30.glVertexAttribPointer(3, 4, GLES30.GL_FLOAT, false, strideB, 32)
            GLES30.glDrawElements(GLES30.GL_TRIANGLES, barCount * unitBarTemplate.indexCount, GLES30.GL_UNSIGNED_SHORT, 0)
            GLES30.glDisableVertexAttribArray(0)
            GLES30.glDisableVertexAttribArray(1)
            GLES30.glDisableVertexAttribArray(2)
            GLES30.glDisableVertexAttribArray(3)
            GLES30.glDisable(GLES30.GL_BLEND)
        }

        // 5. Strike impact sparks
        var sparkCount = 0
        for (ak in snap.activeKeys) {
            if (sparkCount >= MAX_SPARKS) break
            if (snap.settings.handMode == StageHandPracticeMode.LEFT && ak.hand != StageHandSide.LEFT) continue
            if (snap.settings.handMode == StageHandPracticeMode.RIGHT && ak.hand != StageHandSide.RIGHT) continue
            val spec = StageMetrics.keySpec(ak.midi)
            val vel = if (snap.settings.showDynamics) StageMetrics.normalizeVelocity(ak.velocity) else 0.72f
            val baseY = if (spec.isBlack) 0.05f else 0.015f
            val pulse = 0.88f + sin(pulsePhase + ak.midi) * 0.12f
            val size = (0.48f + vel * 0.48f) * pulse
            val sc = if (ak.hand == StageHandSide.RIGHT) rhBarBrightLin else lhBarBrightLin
            writeBillboard(
                sparkVerts, sparkCount * 44,
                spec.x, baseY + 0.08f, 0.02f,
                size * 0.5f, size * 0.36f,
                0f, 1f, 0f, 1f,
                if (dark) min(1f, sc[0] * 0.75f + 0.32f) else sc[0],
                if (dark) min(1f, sc[1] * 0.75f + 0.32f) else sc[1],
                if (dark) min(1f, sc[2] * 0.75f + 0.32f) else sc[2],
                min(1f, 0.62f + vel * 0.40f)
            )
            sparkCount += 1
        }
        drawBillboards(sparkVbo, sparkFb, sparkVerts, sparkCount, texSpark, runwayMv, additive = dark)
        drawBillboards(fingerBadgeVbo, fingerBadgeFb, fingerBadgeVerts, fingerCount, texFingerAtlas, runwayMv, additive = false)
        drawBillboards(dynamicBadgeVbo, dynamicBadgeFb, dynamicBadgeVerts, dynCount, dynamicBadgeAtlas.textureId, runwayMv, additive = false)
    }

    private fun drawWaterfallGrid(snap: StageFrameSnapshot, speedUnit: Float, runwayMvp: FloatArray, dark: Boolean) {
        if (progColorAlpha == 0) return
        val bpm = max(1.0, snap.beatsPerMeasure)
        val pickup = max(0.0, snap.pickupBeats)
        val step = if (snap.beatStep > 0.05) snap.beatStep else 1.0
        val runwayLen = StageMetrics.RUNWAY_LENGTH
        val endBeat = min(snap.totalBeats + 1.0, snap.currentBeat + runwayLen / speedUnit)
        val halfW = (StageMetrics.KEYBOARD_TOTAL_WIDTH + 0.10f) * 0.5f
        val measCol = if (dark) measDarkCol else measLightCol
        val beatCol = if (dark) beatDarkCol else beatLightCol
        val mAlphaBase = if (dark) 0.28f else 0.58f
        val bAlphaBase = if (dark) 0.12f else 0.65f

        var count = 0
        fun addLine(y: Float, z: Float, halfD: Float, col: FloatArray, a: Float) {
            if (count >= MAX_GRID_LINES) return
            val o = count * 28
            val zF = z + halfD; val zB = z - halfD
            gridVerts[o + 0] = -halfW; gridVerts[o + 1] = y; gridVerts[o + 2] = zF; gridVerts[o + 3] = col[0]; gridVerts[o + 4] = col[1]; gridVerts[o + 5] = col[2]; gridVerts[o + 6] = a
            gridVerts[o + 7] = halfW; gridVerts[o + 8] = y; gridVerts[o + 9] = zF; gridVerts[o + 10] = col[0]; gridVerts[o + 11] = col[1]; gridVerts[o + 12] = col[2]; gridVerts[o + 13] = a
            gridVerts[o + 14] = halfW; gridVerts[o + 15] = y; gridVerts[o + 16] = zB; gridVerts[o + 17] = col[0]; gridVerts[o + 18] = col[1]; gridVerts[o + 19] = col[2]; gridVerts[o + 20] = a
            gridVerts[o + 21] = -halfW; gridVerts[o + 22] = y; gridVerts[o + 23] = zB; gridVerts[o + 24] = col[0]; gridVerts[o + 25] = col[1]; gridVerts[o + 26] = col[2]; gridVerts[o + 27] = a
            count += 1
        }

        var bIdx = kotlin.math.ceil((snap.currentBeat - pickup) / step).toInt()
        var iters = 0
        while (iters++ < 256) {
            val sb = pickup + bIdx * step
            bIdx += 1
            if (sb < snap.currentBeat - 0.01) continue
            if (sb > endBeat) break
            val rel = sb - pickup
            if (rel >= 0 && kotlin.math.abs(rel - kotlin.math.round(rel / bpm) * bpm) < 0.01) continue
            val dist = ((sb - snap.currentBeat) * speedUnit).toFloat()
            val fade = ((runwayLen - dist) / 2.2f).coerceIn(0f, 1f)
            if (dist <= runwayLen && bAlphaBase * fade > 0.005f) {
                addLine(0.002f, -dist, 0.007f, beatCol, bAlphaBase * fade)
            }
        }
        var mIdx = max(0, kotlin.math.floor((snap.currentBeat - pickup) / bpm).toInt())
        iters = 0
        while (iters++ < 128) {
            val mb = pickup + mIdx * bpm
            mIdx += 1
            if (mb < snap.currentBeat - 0.01) continue
            if (mb > endBeat) break
            val dist = ((mb - snap.currentBeat) * speedUnit).toFloat()
            val fade = ((runwayLen - dist) / 2.2f).coerceIn(0f, 1f)
            if (dist <= runwayLen && mAlphaBase * fade > 0.005f) {
                addLine(0.004f, -dist, 0.016f, measCol, mAlphaBase * fade)
            }
        }
        if (count == 0) return
        uploadFloatSub(gridVbo, gridFb, gridVerts, count * 28)
        GLES30.glEnable(GLES30.GL_BLEND)
        GLES30.glBlendFunc(GLES30.GL_SRC_ALPHA, GLES30.GL_ONE_MINUS_SRC_ALPHA)
        GLES30.glDepthMask(false)
        GLES30.glUseProgram(progColorAlpha)
        GLES30.glUniformMatrix4fv(uColorAlphaMVP, 1, false, runwayMvp, 0)
        GLES30.glUniform1f(uColorAlphaOpacityScale, waterfallOpacity)
        GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, gridVbo)
        GLES30.glBindBuffer(GLES30.GL_ELEMENT_ARRAY_BUFFER, gridIbo)
        GLES30.glEnableVertexAttribArray(0)
        GLES30.glEnableVertexAttribArray(1)
        GLES30.glVertexAttribPointer(0, 3, GLES30.GL_FLOAT, false, 28, 0)
        GLES30.glVertexAttribPointer(1, 4, GLES30.GL_FLOAT, false, 28, 12)
        GLES30.glDrawElements(GLES30.GL_TRIANGLES, count * 6, GLES30.GL_UNSIGNED_SHORT, 0)
        GLES30.glDisableVertexAttribArray(0)
        GLES30.glDisableVertexAttribArray(1)
        GLES30.glDepthMask(true)
        GLES30.glDisable(GLES30.GL_BLEND)
    }

    private fun drawHands(dt: Float, snap: StageFrameSnapshot, dark: Boolean) {
        val showHands = snap.settings.showHands
        val showLeft = showHands && snap.settings.handMode != StageHandPracticeMode.RIGHT
        val showRight = showHands && snap.settings.handMode != StageHandPracticeMode.LEFT
        val lCtrl = leftHandCtrl
        val rCtrl = rightHandCtrl

        val dipFn: (Int) -> Float = { m -> if (m in 0..127) keyDipByMidi[m] else 0f }
        val rX = rCtrl?.update(dt, snap.rightHandPose, snap.activeKeys, dipFn, null, snap.pedalActive, showRight)
        lCtrl?.update(dt, snap.leftHandPose, snap.activeKeys, dipFn, if (showRight) rX else null, snap.pedalActive, showLeft)

        if (progHandDepth == 0 || progHandCrystal == 0) return

        val stride = 16 * 4
        fun bindHandMesh(glBuf: HandGlBuffers) {
            GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, glBuf.vbo)
            GLES30.glBindBuffer(GLES30.GL_ELEMENT_ARRAY_BUFFER, glBuf.ibo)
            GLES30.glEnableVertexAttribArray(0)
            GLES30.glEnableVertexAttribArray(1)
            GLES30.glEnableVertexAttribArray(2)
            GLES30.glEnableVertexAttribArray(3)
            GLES30.glEnableVertexAttribArray(4)
            GLES30.glVertexAttribPointer(0, 3, GLES30.GL_FLOAT, false, stride, 0)
            GLES30.glVertexAttribPointer(1, 3, GLES30.GL_FLOAT, false, stride, 12)
            GLES30.glVertexAttribPointer(2, 2, GLES30.GL_FLOAT, false, stride, 24)
            GLES30.glVertexAttribPointer(3, 4, GLES30.GL_FLOAT, false, stride, 32)
            GLES30.glVertexAttribPointer(4, 4, GLES30.GL_FLOAT, false, stride, 48)
        }

        fun unbindHandAttribs() {
            GLES30.glDisableVertexAttribArray(0)
            GLES30.glDisableVertexAttribArray(1)
            GLES30.glDisableVertexAttribArray(2)
            GLES30.glDisableVertexAttribArray(3)
            GLES30.glDisableVertexAttribArray(4)
        }

        val lGl = leftHandGl
        val rGl = rightHandGl
        val drawLeft = lCtrl != null && lGl != null && lCtrl.opacity >= 0.02f
        val drawRight = rCtrl != null && rGl != null && rCtrl.opacity >= 0.02f
        if (!drawLeft && !drawRight) return

        // Outward winding verified on both left.glb and right.glb; cull back faces to match iOS `isDoubleSided = false`
        GLES30.glEnable(GLES30.GL_CULL_FACE)
        GLES30.glCullFace(GLES30.GL_BACK)

        // Pass 1: Depth-only prepass for BOTH hands so overlapping translucent fingers share clean depth occlusion
        GLES30.glUseProgram(progHandDepth)
        GLES30.glUniformMatrix4fv(uHandDepthProjView, 1, false, projViewMatrix, 0)
        GLES30.glColorMask(false, false, false, false)
        GLES30.glDepthMask(true)
        GLES30.glDisable(GLES30.GL_BLEND)
        if (drawLeft) {
            bindHandMesh(lGl!!)
            GLES30.glUniformMatrix4fv(uHandDepthArmature, 1, false, lCtrl!!.armatureToWorld, 0)
            if (uHandDepthJoints >= 0) {
                GLES30.glUniformMatrix4fv(uHandDepthJoints, GLBHandLoader.MAX_JOINTS, false, lCtrl.skinMatricesFlat, 0)
            }
            GLES30.glDrawElements(GLES30.GL_TRIANGLES, lGl.indexCount, GLES30.GL_UNSIGNED_SHORT, 0)
        }
        if (drawRight) {
            bindHandMesh(rGl!!)
            GLES30.glUniformMatrix4fv(uHandDepthArmature, 1, false, rCtrl!!.armatureToWorld, 0)
            if (uHandDepthJoints >= 0) {
                GLES30.glUniformMatrix4fv(uHandDepthJoints, GLBHandLoader.MAX_JOINTS, false, rCtrl.skinMatricesFlat, 0)
            }
            GLES30.glDrawElements(GLES30.GL_TRIANGLES, rGl.indexCount, GLES30.GL_UNSIGNED_SHORT, 0)
        }
        GLES30.glColorMask(true, true, true, true)

        // Pass 2: Fresnel crystal translucent pass for BOTH hands
        GLES30.glEnable(GLES30.GL_BLEND)
        GLES30.glBlendFunc(GLES30.GL_SRC_ALPHA, GLES30.GL_ONE_MINUS_SRC_ALPHA)
        GLES30.glDepthMask(false)
        GLES30.glUseProgram(progHandCrystal)
        GLES30.glUniformMatrix4fv(uHandCrystalProjView, 1, false, projViewMatrix, 0)
        GLES30.glUniform3fv(uHandCrystalCamPos, 1, camPosArr, 0)
        GLES30.glUniform1f(uHandCrystalInteriorAlpha, if (dark) 0.36f else 0.42f)
        GLES30.glUniform1f(uHandCrystalExposure, if (dark) 1.15f else 1.08f)

        fun drawCrystal(ctrl: HandRigController, glBuf: HandGlBuffers, isRight: Boolean) {
            bindHandMesh(glBuf)
            GLES30.glUniformMatrix4fv(uHandCrystalArmature, 1, false, ctrl.armatureToWorld, 0)
            if (uHandCrystalJoints >= 0) {
                GLES30.glUniformMatrix4fv(uHandCrystalJoints, GLBHandLoader.MAX_JOINTS, false, ctrl.skinMatricesFlat, 0)
            }
            val bright = if (isRight) handRhBrightCol else handLhBrightCol
            val base = if (isRight) handRhBaseCol else handLhBaseCol
            val rim = if (dark) {
                if (isRight) handRhRimDarkCol else handLhRimDarkCol
            } else {
                if (isRight) handRhRimLightCol else handLhRimLightCol
            }
            GLES30.glUniform3fv(uHandCrystalBrightColor, 1, bright, 0)
            GLES30.glUniform3fv(uHandCrystalBaseColor, 1, base, 0)
            GLES30.glUniform3fv(uHandCrystalRimColor, 1, rim, 0)
            GLES30.glUniform1f(uHandCrystalOpacity, ctrl.opacity)
            GLES30.glUniform1f(uHandCrystalRimBoost, ctrl.rimBoost)
            GLES30.glDrawElements(GLES30.GL_TRIANGLES, glBuf.indexCount, GLES30.GL_UNSIGNED_SHORT, 0)
        }

        if (drawLeft) drawCrystal(lCtrl!!, lGl!!, false)
        if (drawRight) drawCrystal(rCtrl!!, rGl!!, true)

        unbindHandAttribs()
        GLES30.glDepthMask(true)
        GLES30.glDisable(GLES30.GL_BLEND)
        GLES30.glDisable(GLES30.GL_CULL_FACE)
    }

    private fun drawBillboards(
        vbo: Int,
        fb: FloatBuffer,
        data: FloatArray,
        count: Int,
        texId: Int,
        mv: FloatArray,
        additive: Boolean
    ) {
        if (count == 0 || texId == 0 || progBillboard == 0) return
        uploadFloatSub(vbo, fb, data, count * 44)
        GLES30.glEnable(GLES30.GL_BLEND)
        GLES30.glBlendFunc(GLES30.GL_ONE, if (additive) GLES30.GL_ONE else GLES30.GL_ONE_MINUS_SRC_ALPHA)
        GLES30.glDepthMask(false)
        GLES30.glUseProgram(progBillboard)
        GLES30.glUniformMatrix4fv(uBillboardMV, 1, false, mv, 0)
        GLES30.glUniformMatrix4fv(uBillboardProj, 1, false, projMatrix, 0)
        GLES30.glActiveTexture(GLES30.GL_TEXTURE0)
        GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, texId)
        GLES30.glUniform1i(uBillboardTex, 0)
        GLES30.glUniform1f(uBillboardOpacityScale, waterfallOpacity)
        GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, vbo)
        GLES30.glBindBuffer(GLES30.GL_ELEMENT_ARRAY_BUFFER, quadBatchIbo)
        GLES30.glEnableVertexAttribArray(0)
        GLES30.glEnableVertexAttribArray(1)
        GLES30.glEnableVertexAttribArray(2)
        GLES30.glEnableVertexAttribArray(3)
        GLES30.glVertexAttribPointer(0, 3, GLES30.GL_FLOAT, false, 44, 0)
        GLES30.glVertexAttribPointer(1, 2, GLES30.GL_FLOAT, false, 44, 12)
        GLES30.glVertexAttribPointer(2, 2, GLES30.GL_FLOAT, false, 44, 20)
        GLES30.glVertexAttribPointer(3, 4, GLES30.GL_FLOAT, false, 44, 28)
        GLES30.glDrawElements(GLES30.GL_TRIANGLES, count * 6, GLES30.GL_UNSIGNED_SHORT, 0)
        GLES30.glDisableVertexAttribArray(0)
        GLES30.glDisableVertexAttribArray(1)
        GLES30.glDisableVertexAttribArray(2)
        GLES30.glDisableVertexAttribArray(3)
        GLES30.glDepthMask(true)
        GLES30.glDisable(GLES30.GL_BLEND)
    }

    private fun drawTexturedMesh(
        mesh: StaticGlMesh?,
        texId: Int,
        model: FloatArray,
        r: Float,
        g: Float,
        b: Float,
        a: Float,
        additive: Boolean
    ) {
        if (mesh == null || texId == 0 || progTextured == 0 || a < 0.006f) return
        Mat4.multiply(mvpMatrix, projViewMatrix, model)
        GLES30.glEnable(GLES30.GL_BLEND)
        GLES30.glBlendFunc(GLES30.GL_ONE, if (additive) GLES30.GL_ONE else GLES30.GL_ONE_MINUS_SRC_ALPHA)
        GLES30.glDepthMask(false)
        GLES30.glUseProgram(progTextured)
        GLES30.glUniformMatrix4fv(uTexturedMVP, 1, false, mvpMatrix, 0)
        GLES30.glActiveTexture(GLES30.GL_TEXTURE0)
        GLES30.glBindTexture(GLES30.GL_TEXTURE_2D, texId)
        GLES30.glUniform1i(uTexturedTex, 0)
        GLES30.glUniform4f(uTexturedTint, r, g, b, a)
        GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, mesh.vbo)
        GLES30.glBindBuffer(GLES30.GL_ELEMENT_ARRAY_BUFFER, mesh.ibo)
        GLES30.glEnableVertexAttribArray(0)
        GLES30.glEnableVertexAttribArray(1)
        GLES30.glVertexAttribPointer(0, 3, GLES30.GL_FLOAT, false, 20, 0)
        GLES30.glVertexAttribPointer(1, 2, GLES30.GL_FLOAT, false, 20, 12)
        GLES30.glDrawElements(GLES30.GL_TRIANGLES, mesh.indexCount, GLES30.GL_UNSIGNED_SHORT, 0)
        GLES30.glDisableVertexAttribArray(0)
        GLES30.glDisableVertexAttribArray(1)
        GLES30.glDepthMask(true)
        GLES30.glDisable(GLES30.GL_BLEND)
    }

    private fun writeBillboard(
        arr: FloatArray,
        o: Int,
        cx: Float, cy: Float, cz: Float,
        hw: Float, hh: Float,
        u0: Float, u1: Float, v0: Float, v1: Float,
        r: Float, g: Float, b: Float, a: Float
    ) {
        arr[o + 0] = cx; arr[o + 1] = cy; arr[o + 2] = cz; arr[o + 3] = -hw; arr[o + 4] = -hh; arr[o + 5] = u0; arr[o + 6] = v1; arr[o + 7] = r; arr[o + 8] = g; arr[o + 9] = b; arr[o + 10] = a
        arr[o + 11] = cx; arr[o + 12] = cy; arr[o + 13] = cz; arr[o + 14] = hw; arr[o + 15] = -hh; arr[o + 16] = u1; arr[o + 17] = v1; arr[o + 18] = r; arr[o + 19] = g; arr[o + 20] = b; arr[o + 21] = a
        arr[o + 22] = cx; arr[o + 23] = cy; arr[o + 24] = cz; arr[o + 25] = hw; arr[o + 26] = hh; arr[o + 27] = u1; arr[o + 28] = v0; arr[o + 29] = r; arr[o + 30] = g; arr[o + 31] = b; arr[o + 32] = a
        arr[o + 33] = cx; arr[o + 34] = cy; arr[o + 35] = cz; arr[o + 36] = -hw; arr[o + 37] = hh; arr[o + 38] = u0; arr[o + 39] = v0; arr[o + 40] = r; arr[o + 41] = g; arr[o + 42] = b; arr[o + 43] = a
    }

    private fun formatBadge(note: StageNoteBar, snap: StageFrameSnapshot): String {
        val root = if (snap.settings.solfegeSystem == StageSolfegeSystem.MOVABLE) snap.movableRootPc else 0
        return when (snap.settings.noteBadgeMode) {
            StageNoteBadgeMode.FINGER -> "${note.finger.coerceIn(1, 5)}"
            StageNoteBadgeMode.SOLFEGE -> StageMetrics.solfegeLabel(note.midi, snap.preferFlats, root)
            StageNoteBadgeMode.NOTE -> StageMetrics.noteLabel(note.midi, snap.preferFlats)
            StageNoteBadgeMode.JIANPU -> StageMetrics.jianpuLabel(note.midi, snap.preferFlats, root)
            StageNoteBadgeMode.NONE -> ""
        }
    }

    // --- GL Buffer Helpers ---

    private fun createStaticMesh(mesh: PianoGeometry.StaticMesh): StaticGlMesh =
        createStaticRaw(mesh.vertexData, mesh.indices)

    private fun createStaticRaw(verts: FloatArray, indices: ShortArray): StaticGlMesh {
        val vbo = genBuffer(GLES30.GL_ARRAY_BUFFER, verts.size * 4, GLES30.GL_STATIC_DRAW)
        GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, vbo)
        val fb = makeFloatBuffer(verts.size)
        fb.put(verts).position(0)
        GLES30.glBufferSubData(GLES30.GL_ARRAY_BUFFER, 0, verts.size * 4, fb)
        GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, 0)
        return StaticGlMesh(vbo, genStaticShortIbo(indices), indices.size)
    }

    private fun genStaticShortIbo(indices: ShortArray): Int {
        val ibo = genBuffer(GLES30.GL_ELEMENT_ARRAY_BUFFER, indices.size * 2, GLES30.GL_STATIC_DRAW)
        GLES30.glBindBuffer(GLES30.GL_ELEMENT_ARRAY_BUFFER, ibo)
        val sb: ShortBuffer = ByteBuffer.allocateDirect(indices.size * 2)
            .order(ByteOrder.nativeOrder())
            .asShortBuffer()
        sb.put(indices).position(0)
        GLES30.glBufferSubData(GLES30.GL_ELEMENT_ARRAY_BUFFER, 0, indices.size * 2, sb)
        GLES30.glBindBuffer(GLES30.GL_ELEMENT_ARRAY_BUFFER, 0)
        return ibo
    }

    private fun genBuffer(target: Int, byteSize: Int, usage: Int): Int {
        val ids = IntArray(1)
        GLES30.glGenBuffers(1, ids, 0)
        val id = ids[0]
        if (id != 0) {
            GLES30.glBindBuffer(target, id)
            GLES30.glBufferData(target, max(4, byteSize), null, usage)
            GLES30.glBindBuffer(target, 0)
        }
        return id
    }

    private fun uploadFloatSub(vbo: Int, fb: FloatBuffer, data: FloatArray, floatCount: Int = data.size) {
        if (vbo == 0 || floatCount <= 0) return
        fb.clear()
        fb.put(data, 0, floatCount).position(0)
        GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, vbo)
        GLES30.glBufferSubData(GLES30.GL_ARRAY_BUFFER, 0, floatCount * 4, fb)
        GLES30.glBindBuffer(GLES30.GL_ARRAY_BUFFER, 0)
    }

    private fun makeFloatBuffer(size: Int): FloatBuffer =
        ByteBuffer.allocateDirect(max(4, size) * 4)
            .order(ByteOrder.nativeOrder())
            .asFloatBuffer()
}
