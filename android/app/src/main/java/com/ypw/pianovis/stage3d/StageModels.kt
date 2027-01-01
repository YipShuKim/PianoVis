package com.ypw.pianovis.stage3d

import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

enum class StageHandSide {
    LEFT,
    RIGHT
}

enum class StageVisualMode {
    WATERFALL,
    SHEET
}

enum class StageHandPracticeMode {
    LEFT,
    BOTH,
    RIGHT
}

enum class StageNoteBadgeMode {
    FINGER,
    SOLFEGE,
    NOTE,
    JIANPU,
    NONE
}

enum class StageKeyLabelMode {
    NONE,
    NOTE,
    SOLFEGE
}

enum class StageSolfegeSystem {
    FIXED,
    MOVABLE
}

enum class StageCameraPreset {
    CLASSIC,
    PERFORMER,
    CINEMATIC
}

data class StageNoteBar(
    val id: String,
    val midi: Int,
    val startBeat: Double,
    val durationBeats: Double,
    val velocity: Double = 0.72,
    val hand: StageHandSide = StageHandSide.RIGHT,
    val finger: Int = 1,
    val isActive: Boolean = false,
    val isShifted: Boolean = false,
    val chordSymbol: String? = null,
    val chordAnchorId: String? = null,
    val chordCenterX: Float? = null,
    val chordGapBeats: Double? = null,
    val customLabel: String? = null
) {
    val endBeat: Double get() = startBeat + durationBeats
}

data class StageActiveKey(
    val midi: Int,
    val hand: StageHandSide,
    val velocity: Double = 0.72,
    val noteId: String = ""
)

data class StageHandFingerTarget(
    val finger: Int,
    val midi: Int? = null,
    val isActive: Boolean = false,
    val isBlack: Boolean = false,
    val velocity: Float = 0.72f,
    val contactWeight: Float = if (isActive) 1.0f else 0.0f,
    val targetX: Float? = null,
    val targetY: Float? = null,
    val targetZ: Float? = null
)

data class StageHandPose(
    val hand: StageHandSide,
    val wristX: Float,
    val wristY: Float,
    val wristZ: Float,
    val palmRoll: Float = 0f,
    val palmPitch: Float = 0f,
    val palmYaw: Float = 0f,
    val pedalRelaxed: Boolean = false,
    val motion: Float = 0f,
    val spreadX: Float = 1.0f,
    val blackShift: Float = 0.0f,
    val fingers: List<StageHandFingerTarget> = emptyList()
)

data class StageSettings(
    val mode: StageVisualMode = StageVisualMode.WATERFALL,
    val handMode: StageHandPracticeMode = StageHandPracticeMode.BOTH,
    val cameraPreset: StageCameraPreset = StageCameraPreset.CLASSIC,
    val waterfallSpeed: Float = 1.0f,
    val noteBadgeMode: StageNoteBadgeMode = StageNoteBadgeMode.FINGER,
    val keyLabelMode: StageKeyLabelMode = StageKeyLabelMode.NOTE,
    val solfegeSystem: StageSolfegeSystem = StageSolfegeSystem.FIXED,
    val showHands: Boolean = true,
    val showPedal: Boolean = true,
    val showDynamics: Boolean = true
)

data class StageFrameSnapshot(
    val songId: String = "",
    val currentBeat: Double = 0.0,
    val isPlaying: Boolean = false,
    val bpm: Double = 120.0,
    val beatsPerMeasure: Double = 4.0,
    val beatStep: Double = 1.0,
    val pickupBeats: Double = 0.0,
    val totalBeats: Double = 64.0,
    val preferFlats: Boolean = false,
    val movableRootPc: Int = 0,
    val songCenterX: Float = 0f,
    val songSpanWidth: Float = StageMetrics.KEYBOARD_TOTAL_WIDTH,
    val pedalActive: Boolean = false,
    val notes: List<StageNoteBar> = emptyList(),
    val activeKeys: List<StageActiveKey> = emptyList(),
    val manualActiveNotes: Set<Int> = emptySet(),
    val leftHandPose: StageHandPose? = null,
    val rightHandPose: StageHandPose? = null,
    val settings: StageSettings = StageSettings()
) {
    companion object {
        val Empty = StageFrameSnapshot()
    }
}

/**
 * Shared 88-key 3D geometry constants matching iOS PianoStageMetrics & Web PianoVis 1:1
 * so keyboard, waterfall note bars, labels, ripples, and GLB crystal hands align seamlessly.
 */
object StageMetrics {
    const val MIN_MIDI: Int = 21  // A0
    const val MAX_MIDI: Int = 108 // C8
    const val TOTAL_KEYS: Int = 88
    const val TOTAL_WHITE_KEYS: Int = 52

    const val WHITE_KEY_WIDTH: Float = 0.23f
    const val WHITE_KEY_GAP: Float = 0.012f
    const val WHITE_KEY_PITCH: Float = WHITE_KEY_WIDTH + WHITE_KEY_GAP // 0.242f
    const val WHITE_KEY_DEPTH: Float = 1.48f
    const val WHITE_KEY_HEIGHT: Float = 0.22f

    const val BLACK_KEY_WIDTH: Float = 0.142f
    const val BLACK_KEY_DEPTH: Float = 0.94f
    const val BLACK_KEY_HEIGHT: Float = 0.20f

    const val KEYBOARD_TOTAL_WIDTH: Float = TOTAL_WHITE_KEYS * WHITE_KEY_PITCH - WHITE_KEY_GAP // 12.572f
    const val KEY_BACK_Z: Float = -WHITE_KEY_DEPTH * 0.5f // -0.74f
    const val KEY_FRONT_Z: Float = WHITE_KEY_DEPTH * 0.5f // +0.74f
    const val BLACK_KEY_CENTER_Z: Float = KEY_BACK_Z + BLACK_KEY_DEPTH * 0.5f // -0.27f
    const val BLACK_KEY_FRONT_Z: Float = KEY_BACK_Z + BLACK_KEY_DEPTH // +0.20f
    const val WHITE_KEY_TOP_Y: Float = WHITE_KEY_HEIGHT // 0.22f
    const val BLACK_KEY_TOP_Y: Float = WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT // 0.42f

    const val RUNWAY_LENGTH: Float = 13.5f
    const val RUNWAY_TILT_X: Float = 0.14f
    const val RUNWAY_ORIGIN_Y: Float = 0.43f
    const val RUNWAY_ORIGIN_Z: Float = KEY_BACK_Z - 0.03f
    const val BASE_SPEED_UNIT: Float = 1.18f

    data class KeySpec(
        val midi: Int,
        val isBlack: Boolean,
        val x: Float,
        val width: Float,
        val depth: Float,
        val height: Float,
        val whiteIndex: Int
    )

    private val blackOpticalOffsets = mapOf(
        1 to -0.07f,  // C#
        3 to 0.07f,   // D#
        6 to -0.08f,  // F#
        8 to 0.0f,    // G#
        10 to 0.08f   // A#
    )

    private val blackPitchClasses = setOf(1, 3, 6, 8, 10)

    fun isBlackPitch(midi: Int): Boolean {
        val pc = ((midi % 12) + 12) % 12
        return pc in blackPitchClasses
    }

    val allKeySpecs: List<KeySpec> = buildList(TOTAL_KEYS) {
        val whiteIndices = IntArray(128)
        var cursor = 0
        for (m in MIN_MIDI..MAX_MIDI) {
            if (isBlackPitch(m)) {
                whiteIndices[m] = cursor - 1
            } else {
                whiteIndices[m] = cursor
                cursor += 1
            }
        }
        fun whiteX(index: Int): Float = (index - (TOTAL_WHITE_KEYS - 1) * 0.5f) * WHITE_KEY_PITCH

        for (m in MIN_MIDI..MAX_MIDI) {
            val black = isBlackPitch(m)
            val wIdx = whiteIndices[m]
            if (!black) {
                add(
                    KeySpec(
                        midi = m,
                        isBlack = false,
                        x = whiteX(wIdx),
                        width = WHITE_KEY_WIDTH,
                        depth = WHITE_KEY_DEPTH,
                        height = WHITE_KEY_HEIGHT,
                        whiteIndex = wIdx
                    )
                )
            } else {
                val pc = ((m % 12) + 12) % 12
                val prevX = whiteX(wIdx)
                val nextX = whiteX(wIdx + 1)
                val offset = (blackOpticalOffsets[pc] ?: 0f) * WHITE_KEY_PITCH
                add(
                    KeySpec(
                        midi = m,
                        isBlack = true,
                        x = (prevX + nextX) * 0.5f + offset,
                        width = BLACK_KEY_WIDTH,
                        depth = BLACK_KEY_DEPTH,
                        height = BLACK_KEY_HEIGHT,
                        whiteIndex = wIdx
                    )
                )
            }
        }
    }

    val keyMinX: Float = allKeySpecs.first().x - WHITE_KEY_WIDTH * 0.5f
    val keyMaxX: Float = allKeySpecs.last().x + WHITE_KEY_WIDTH * 0.5f

    fun keySpec(midi: Int): KeySpec {
        val clamped = midi.coerceIn(MIN_MIDI, MAX_MIDI)
        return allKeySpecs[clamped - MIN_MIDI]
    }

    fun normalizeVelocity(velocity: Double): Float {
        if (!velocity.isFinite()) return 0.65f
        val norm = if (velocity > 1.0) velocity / 127.0 else velocity
        return norm.toFloat().coerceIn(0.05f, 1.0f)
    }

    fun mapDynamicIntensity(velocity: Double): Float {
        val v = normalizeVelocity(velocity)
        val x = ((v - 0.15f) / 0.85f).coerceIn(0f, 1f)
        val s = x * x * (3f - 2f * x)
        return 0.35f * x + 0.65f * s
    }

    fun srgbToLinear(r: Float, g: Float, b: Float): FloatArray {
        fun conv(c: Float): Float {
            val cl = c.coerceIn(0f, 1f)
            return if (cl <= 0.04045f) cl / 12.92f else ((cl + 0.055f) / 1.055f).pow(2.4f)
        }
        return floatArrayOf(conv(r), conv(g), conv(b))
    }

    fun noteLabel(midi: Int, preferFlats: Boolean = false): String {
        val sharps = arrayOf("C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B")
        val flats = arrayOf("C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B")
        val pc = ((midi % 12) + 12) % 12
        val octave = (midi / 12) - 1
        return "${if (preferFlats) flats[pc] else sharps[pc]}$octave"
    }

    fun solfegeLabel(midi: Int, preferFlats: Boolean = false, rootPc: Int = 0): String {
        val sharps = arrayOf("Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si")
        val flats = arrayOf("Do", "Re♭", "Re", "Mi♭", "Mi", "Fa", "Sol♭", "Sol", "La♭", "La", "Si♭", "Si")
        val pc = (((midi - rootPc) % 12) + 12) % 12
        return if (preferFlats) flats[pc] else sharps[pc]
    }

    fun jianpuLabel(midi: Int, preferFlats: Boolean = false, rootPc: Int = 0): String {
        val sharps = arrayOf("1", "♯1", "2", "♯2", "3", "4", "♯4", "5", "♯5", "6", "♯6", "7")
        val flats = arrayOf("1", "♭2", "2", "♭3", "3", "4", "♭5", "5", "♭6", "6", "♭7", "7")
        val shifted = midi - rootPc
        val pc = ((shifted % 12) + 12) % 12
        val octave = (shifted / 12) - 1
        val base = if (preferFlats) flats[pc] else sharps[pc]
        val diff = octave - 4
        if (diff > 0) return base + "⁺".repeat(min(diff, 3))
        if (diff < 0) return base + "₋".repeat(min(-diff, 3))
        return base
    }

    fun clampSpan(minMidi: Int, maxMidi: Int): Pair<Float, Float> {
        val lo = keySpec(minMidi)
        val hi = keySpec(maxMidi)
        val left = lo.x - lo.width * 0.5f
        val right = hi.x + hi.width * 0.5f
        return ((left + right) * 0.5f) to max(2.2f, right - left)
    }
}
