package com.ypw.pianovis

import com.ypw.pianovis.stage3d.PianoStageRenderer
import com.ypw.pianovis.stage3d.PianoStageShaders
import com.ypw.pianovis.stage3d.StageCameraPreset
import com.ypw.pianovis.stage3d.StageVisualMode
import org.junit.Assert.assertTrue
import org.junit.Test

class StageVisualParityTest {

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
            Case("tabletLightSheet", 2560, 720, StageVisualMode.SHEET, StageCameraPreset.CLASSIC),
            Case("ultraWideSheet", 2800, 480, StageVisualMode.SHEET, StageCameraPreset.CLASSIC),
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
                "${c.label} baseDist=${target.baseDist} must stay in [2.9, 18.5]",
                target.baseDist in 2.9f..18.501f,
            )
        }
    }
}
