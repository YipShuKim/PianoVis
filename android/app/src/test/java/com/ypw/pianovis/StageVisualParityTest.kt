package com.ypw.pianovis

import com.ypw.pianovis.stage3d.PianoGeometry
import com.ypw.pianovis.stage3d.PianoStageRenderer
import com.ypw.pianovis.stage3d.PianoStageShaders
import com.ypw.pianovis.stage3d.StageCameraPreset
import com.ypw.pianovis.stage3d.StageMetrics
import com.ypw.pianovis.stage3d.StageVisualMode
import com.ypw.pianovis.stage3d.Vec3
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.atan
import kotlin.math.atan2
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt
import kotlin.math.tan

class StageVisualParityTest {

    private fun projectNdc(
        p: Vec3,
        camPos: Vec3,
        lookAt: Vec3,
        vFovDeg: Float,
        aspect: Float,
    ): Pair<Float, Float> {
        val f = (lookAt - camPos).normalized()
        val rLen = max(1e-6f, hypot(f.z, f.x))
        val r = Vec3(-f.z / rLen, 0f, f.x / rLen)
        val u = Vec3(-r.z * f.y, r.z * f.x - r.x * f.z, r.x * f.y)
        val v = p - camPos
        val depth = max(1e-3f, v.dot(f))
        val tanHalfV = tan(vFovDeg * PI.toFloat() / 360f)
        val tanHalfH = tanHalfV * aspect
        return (v.dot(r) / (depth * tanHalfH)) to (v.dot(u) / (depth * tanHalfV))
    }

    @Test
    fun litShadersApplyLinearToSrgbEncoding() {
        val litShaders = mapOf(
            "CHASSIS_FS" to PianoStageShaders.CHASSIS_FS,
            "FLOOR_FS" to PianoStageShaders.FLOOR_FS,
            "KEYS_FS" to PianoStageShaders.KEYS_FS,
            "WATERFALL_BAR_FS" to PianoStageShaders.WATERFALL_BAR_FS,
        )
        for ((name, src) in litShaders) {
            assertTrue(
                "$name must convert linear output to sRGB via linearToSrgb",
                src.contains("linearToSrgb(") && src.contains("1.0 / 2.2"),
            )
        }
    }

    @Test
    fun cameraBaseDistMatchesIosBoundsAcrossFormFactors() {
        data class Case(
            val label: String,
            val w: Int,
            val h: Int,
            val mode: StageVisualMode,
            val preset: StageCameraPreset,
        )

        val cases = listOf(
            Case("phonePortraitWaterfall", 1080, 1800, StageVisualMode.WATERFALL, StageCameraPreset.CLASSIC),
            Case("phonePortraitSheet", 1080, 900, StageVisualMode.SHEET, StageCameraPreset.CLASSIC),
            Case("phoneLandscapeSheet", 2400, 400, StageVisualMode.SHEET, StageCameraPreset.CLASSIC),
            Case("phoneLandscapeShortSheet", 2400, 280, StageVisualMode.SHEET, StageCameraPreset.CLASSIC),
            Case("phoneLandscapeTallNavigationSheet", 2400, 282, StageVisualMode.SHEET, StageCameraPreset.CLASSIC),
            Case("phoneLandscapeWithCutoutSheet", 2268, 340, StageVisualMode.SHEET, StageCameraPreset.CLASSIC),
            Case("foldableSquareSheet", 2160, 900, StageVisualMode.SHEET, StageCameraPreset.CLASSIC),
            Case("tabletLightSheet", 2560, 568, StageVisualMode.SHEET, StageCameraPreset.CLASSIC),
            Case("ultraWideSheet", 2832, 380, StageVisualMode.SHEET, StageCameraPreset.CLASSIC),
            Case("squareWaterfall", 2160, 1856, StageVisualMode.WATERFALL, StageCameraPreset.CLASSIC),
            Case("landscapePerformer", 2400, 900, StageVisualMode.WATERFALL, StageCameraPreset.PERFORMER),
            Case("landscapeCinematic", 2400, 900, StageVisualMode.WATERFALL, StageCameraPreset.CINEMATIC),
        )

        for (c in cases) {
            val target = PianoStageRenderer.computeBaseCameraTarget(
                width = c.w,
                height = c.h,
                mode = c.mode,
                cameraPreset = c.preset,
                songCenterX = 0f,
                songSpanWidth = 7.2f,
            )
            assertTrue("${c.label} pos finite", target.pos.x.isFinite() && target.pos.y.isFinite() && target.pos.z.isFinite())
            assertTrue("${c.label} lookAt finite", target.lookAt.x.isFinite() && target.lookAt.y.isFinite() && target.lookAt.z.isFinite())
            assertTrue(
                "${c.label} baseDist=${target.baseDist} must stay in [2.9, 48.0]",
                target.baseDist in 2.9f..48.0f,
            )
            val aspect = c.w.toFloat() / c.h.toFloat()
            val hFovDeg = 2f * atan(tan(target.effectiveVFovDeg * PI.toFloat() / 360f) * aspect) * 180f / PI.toFloat()
            val maxAllowedH = if (c.mode == StageVisualMode.SHEET) 64.001f else 72.001f
            assertTrue("${c.label} hFov=$hFovDeg must be <= $maxAllowedH", hFovDeg <= maxAllowedH)

            if (c.mode == StageVisualMode.SHEET && aspect >= 1.8f) {
                val cheekX = StageMetrics.KEYBOARD_TOTAL_WIDTH * 0.5f + 0.36f
                val frontPt = projectNdc(Vec3(cheekX, 0.32f, 0.96f), target.pos, target.lookAt, target.effectiveVFovDeg, aspect)
                val backPt = projectNdc(Vec3(cheekX, 0.56f, -0.82f), target.pos, target.lookAt, target.effectiveVFovDeg, aspect)
                val dxPx = (frontPt.first - backPt.first) * 0.5f * c.w
                val dyPx = (backPt.second - frontPt.second) * 0.5f * c.h
                val slantDeg = atan2(abs(dxPx), max(1e-3f, abs(dyPx))) * 180f / PI.toFloat()
                assertTrue("${c.label} cheekSlant=$slantDeg deg must be < 15", slantDeg < 15f)

                val keyL = projectNdc(Vec3(-StageMetrics.WHITE_KEY_WIDTH * 0.5f, StageMetrics.WHITE_KEY_TOP_Y, StageMetrics.KEY_FRONT_Z), target.pos, target.lookAt, target.effectiveVFovDeg, aspect)
                val keyR = projectNdc(Vec3(StageMetrics.WHITE_KEY_WIDTH * 0.5f, StageMetrics.WHITE_KEY_TOP_Y, StageMetrics.KEY_FRONT_Z), target.pos, target.lookAt, target.effectiveVFovDeg, aspect)
                val keyB = projectNdc(Vec3(0f, StageMetrics.WHITE_KEY_TOP_Y, StageMetrics.KEY_BACK_Z), target.pos, target.lookAt, target.effectiveVFovDeg, aspect)
                val keyF = projectNdc(Vec3(0f, StageMetrics.WHITE_KEY_TOP_Y, StageMetrics.KEY_FRONT_Z), target.pos, target.lookAt, target.effectiveVFovDeg, aspect)
                val keyWpx = abs(keyR.first - keyL.first) * 0.5f * c.w
                val keyHpx = abs(keyB.second - keyF.second) * 0.5f * c.h
                val hwRatio = keyHpx / max(1e-3f, keyWpx)
                assertTrue("${c.label} keyH/W=$hwRatio must be in [5.3, 5.7]", hwRatio in 5.3f..5.7f)

                val yTop = projectNdc(Vec3(0f, 0.42f, -0.92f), target.pos, target.lookAt, target.effectiveVFovDeg, aspect).second
                val yBot = projectNdc(Vec3(0f, -0.36f, 0.96f), target.pos, target.lookAt, target.effectiveVFovDeg, aspect).second
                assertTrue("${c.label} playable vertical fit yTop=$yTop yBot=$yBot must stay in [-0.96, 0.96]", abs(yTop) <= 0.96f && abs(yBot) <= 0.96f)

                val outerX = StageMetrics.KEYBOARD_TOTAL_WIDTH * 0.5f + 0.64f + 0.04f + 0.025f
                val xL = projectNdc(Vec3(-outerX, StageMetrics.WHITE_KEY_TOP_Y, StageMetrics.KEY_FRONT_Z), target.pos, target.lookAt, target.effectiveVFovDeg, aspect).first
                val xR = projectNdc(Vec3(outerX, StageMetrics.WHITE_KEY_TOP_Y, StageMetrics.KEY_FRONT_Z), target.pos, target.lookAt, target.effectiveVFovDeg, aspect).first
                val widthPct = 50f * (xR - xL)
                assertTrue("${c.label} widthPct=$widthPct must be in [75, 98]", widthPct in 75f..98f)
            }
        }
    }

    @Test
    fun upgradesTwoSampleSurfaceWhenFourSampleRenderbufferIsSupported() {
        assertEquals(4, PianoStageRenderer.offscreenSampleCount(0, 4))
        assertEquals(4, PianoStageRenderer.offscreenSampleCount(2, 4))
        assertEquals(4, PianoStageRenderer.offscreenSampleCount(2, 8))
        assertEquals(0, PianoStageRenderer.offscreenSampleCount(4, 8))
        assertEquals(0, PianoStageRenderer.offscreenSampleCount(2, 2))
        assertEquals(2, PianoStageRenderer.offscreenSampleCount(0, 2))
        assertEquals(0, PianoStageRenderer.offscreenSampleCount(0, 1))
    }

    @Test
    fun roundedCabinetAndSteinwayKeyInvariants() {
        val cab = PianoGeometry.buildEbonyCabinetMesh()
        var minY = Float.POSITIVE_INFINITY
        var maxZ = Float.NEGATIVE_INFINITY
        var i = 0
        while (i < cab.vertexData.size) {
            val px = cab.vertexData[i]
            val py = cab.vertexData[i + 1]
            val pz = cab.vertexData[i + 2]
            val nx = cab.vertexData[i + 3]
            val ny = cab.vertexData[i + 4]
            val nz = cab.vertexData[i + 5]
            assertTrue("cabinet vertex finite", px.isFinite() && py.isFinite() && pz.isFinite())
            val cheekOuterX = StageMetrics.KEYBOARD_TOTAL_WIDTH * 0.5f + 0.64f + 0.04f + 0.025f
            assertTrue("cabinet must not protrude beyond side cheeks x=$px", abs(px) <= cheekOuterX + 0.0001f)
            val nLen = sqrt(nx * nx + ny * ny + nz * nz)
            assertTrue("cabinet normal unit length=$nLen", nLen in 0.98f..1.02f)
            if (pz > 0.955f) {
                assertTrue("front cheek bottom must be rounded at z=$pz, y=$py", py > -0.34f)
            }
            if (pz < -2.255f && py < -0.30f && py >= -0.36f) {
                assertTrue("rear cheek bottom must be rounded at z=$pz, y=$py", py > -0.34f)
            }
            minY = min(minY, py)
            maxZ = max(maxZ, pz)
            i += 6
        }
        assertTrue("cabinet minY=$minY must be >= -0.60", minY >= -0.60f)
        assertTrue("cabinet maxZ=$maxZ must not protrude past cheek front (<= 0.99)", maxZ <= 0.99f)

        val black = PianoGeometry.buildKeyBatchTemplate(true)
        val firstBlack = black.slices.first()
        var topMinX = Float.POSITIVE_INFINITY; var topMaxX = Float.NEGATIVE_INFINITY
        var botMinX = Float.POSITIVE_INFINITY; var botMaxX = Float.NEGATIVE_INFINITY
        var v = 0
        while (v < firstBlack.positions.size) {
            val x = firstBlack.positions[v]
            val y = firstBlack.positions[v + 1]
            val z = firstBlack.positions[v + 2]
            val nx = firstBlack.normals[v]
            val ny = firstBlack.normals[v + 1]
            val nz = firstBlack.normals[v + 2]
            assertTrue("black key finite", x.isFinite() && y.isFinite() && z.isFinite())
            val nLen = sqrt(nx * nx + ny * ny + nz * nz)
            assertTrue("black key normal unit=$nLen", nLen in 0.98f..1.02f)
            if (y > StageMetrics.BLACK_KEY_TOP_Y - 0.001f) {
                topMinX = min(topMinX, x); topMaxX = max(topMaxX, x)
            }
            if (y < StageMetrics.BLACK_KEY_TOP_Y - 0.20f) {
                botMinX = min(botMinX, x); botMaxX = max(botMaxX, x)
            }
            v += 3
        }
        assertTrue("Steinway black key must taper narrower at top", (topMaxX - topMinX) < (botMaxX - botMinX) * 0.95f)

        val white = PianoGeometry.buildKeyBatchTemplate(false)
        assertTrue("white key template populated", white.slices.size == StageMetrics.TOTAL_WHITE_KEYS)
        for (slice in white.slices) {
            var wv = 0
            while (wv < slice.positions.size) {
                val nLen = sqrt(
                    slice.normals[wv] * slice.normals[wv] +
                        slice.normals[wv + 1] * slice.normals[wv + 1] +
                        slice.normals[wv + 2] * slice.normals[wv + 2]
                )
                assertTrue("white key normal unit=$nLen", nLen in 0.98f..1.02f)
                wv += 3
            }
        }
    }
}
