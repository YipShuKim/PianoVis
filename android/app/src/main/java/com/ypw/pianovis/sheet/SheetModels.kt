package com.ypw.pianovis.sheet

import androidx.compose.runtime.Immutable

/**
 * Hand lane identifier for grand-staff engraving.
 */
enum class SheetHand {
    LEFT,
    RIGHT,
}

/**
 * Active hand practice/display filter.
 */
enum class SheetHandMode {
    BOTH,
    LEFT,
    RIGHT,
}

/**
 * Annotation badge rendered next to noteheads.
 */
enum class SheetBadgeMode {
    NONE,
    FINGER,
    NOTE_NAME,
    SOLFEGE,
    NUMBERED,
}

/**
 * Solfege naming convention (no octave digits).
 */
enum class SheetSolfegeSystem {
    FIXED,
    MOVABLE,
}

/**
 * Explicit accidental glyph override on a notehead.
 */
enum class SheetAccidental(val glyph: String) {
    SHARP("♯"),
    FLAT("♭"),
    NATURAL("♮");

    companion object {
        fun fromName(raw: String?): SheetAccidental? = when (raw?.lowercase()) {
            "sharp", "#" -> SHARP
            "flat", "b" -> FLAT
            "natural", "n" -> NATURAL
            else -> null
        }
    }
}

@Immutable
data class SheetTimeSignature(
    val numerator: Int = 4,
    val denominator: Int = 4,
) {
    val beatsPerMeasure: Double
        get() = (numerator.coerceAtLeast(1) * 4.0) / denominator.coerceAtLeast(1)

    val beamUnitBeats: Double
        get() = if (denominator == 8 && numerator >= 6 && numerator % 3 == 0) {
            1.5
        } else if (denominator == 8 && numerator < 6) {
            beatsPerMeasure
        } else {
            1.0
        }
}

@Immutable
data class SheetTimeSignatureChange(
    val beat: Double,
    val timeSignature: SheetTimeSignature,
)

@Immutable
data class SheetKeySignature(
    /** Positive = number of sharps (1..7), negative = number of flats (-1..-7), 0 = C major / A minor. */
    val sharps: Int = 0,
) {
    val clampedSharps: Int
        get() = sharps.coerceIn(-7, 7)

    val usesFlats: Boolean
        get() = clampedSharps < 0
}

@Immutable
data class SheetNoteItem(
    val id: String,
    val midi: Int,
    val startBeat: Double,
    val durationBeats: Double,
    val velocity: Float = 0.72f,
    val hand: SheetHand,
    val finger: Int? = null,
    val accidental: SheetAccidental? = null,
    val isCrossover: Boolean = false,
    val isShifted: Boolean = false,
    val isLeadMelody: Boolean = false,
    val chordSymbol: String? = null,
) {
    val endBeat: Double
        get() = startBeat + durationBeats.coerceAtLeast(0.01)
}

@Immutable
data class SheetMeasureItem(
    val number: Int,
    val startBeat: Double,
    val durationBeats: Double,
    val timeSignature: SheetTimeSignature = SheetTimeSignature(),
    val chordSymbol: String? = null,
) {
    val endBeat: Double
        get() = startBeat + durationBeats.coerceAtLeast(0.25)
}

@Immutable
data class SheetPedalSpan(
    val startBeat: Double,
    val endBeat: Double,
)

@Immutable
data class SheetDynamicItem(
    val beat: Double,
    val marking: String,
)

enum class SheetMarkerKind {
    HAND_SHIFT,
    CROSS_HAND,
    CHORD,
    DYNAMIC,
    PEDAL,
}

@Immutable
data class SheetMarker(
    val id: String,
    val beat: Double,
    val endBeat: Double = beat,
    val hand: SheetHand? = null,
    val kind: SheetMarkerKind,
    val label: String = "",
    val midi: Int? = null,
)

@Immutable
data class SheetChordItem(
    val beat: Double,
    val symbol: String,
)

@Immutable
data class SheetScoreData(
    val id: String,
    val title: String = "",
    val bpm: Double = 120.0,
    val totalBeats: Double = 16.0,
    val pickupBeats: Double = 0.0,
    val timeSignature: SheetTimeSignature = SheetTimeSignature(),
    val timeSignatureChanges: List<SheetTimeSignatureChange> = emptyList(),
    val keySignature: SheetKeySignature = SheetKeySignature(),
    val notes: List<SheetNoteItem> = emptyList(),
    val measures: List<SheetMeasureItem> = emptyList(),
    val pedalSpans: List<SheetPedalSpan> = emptyList(),
    val dynamics: List<SheetDynamicItem> = emptyList(),
    val markers: List<SheetMarker> = emptyList(),
    val chords: List<SheetChordItem> = emptyList(),
    val tempoPoints: List<SheetTempoPoint> = emptyList(),
) {
    val safeBpm: Double
        get() = if (bpm.isFinite() && bpm > 1.0) bpm else 120.0

    val safeTotalBeats: Double
        get() = if (totalBeats.isFinite() && totalBeats > 0.0) maxOf(1.0, totalBeats) else 16.0

    val durationSec: Double
        get() = timeSecAtBeat(safeTotalBeats)

    fun beatAtTimeSec(timeSec: Double): Double {
        if (!timeSec.isFinite() || timeSec <= 0.0) return 0.0
        if (tempoPoints.isEmpty()) {
            return (timeSec * safeBpm / 60.0).coerceIn(0.0, safeTotalBeats)
        }
        val sorted = tempoPoints.sortedBy { it.beat }
        var accSec = 0.0
        var prevBeat = 0.0
        var activeBpm = safeBpm
        for (pt in sorted) {
            if (pt.beat <= prevBeat) {
                if (pt.bpm.isFinite() && pt.bpm > 1.0) activeBpm = pt.bpm
                continue
            }
            val segBeats = pt.beat - prevBeat
            val segSec = segBeats * 60.0 / activeBpm
            if (accSec + segSec >= timeSec) {
                val remain = timeSec - accSec
                return (prevBeat + remain * activeBpm / 60.0).coerceIn(0.0, safeTotalBeats)
            }
            accSec += segSec
            prevBeat = pt.beat
            if (pt.bpm.isFinite() && pt.bpm > 1.0) activeBpm = pt.bpm
        }
        val remain = timeSec - accSec
        return (prevBeat + remain * activeBpm / 60.0).coerceIn(0.0, safeTotalBeats)
    }

    fun timeSecAtBeat(beat: Double): Double {
        if (!beat.isFinite() || beat <= 0.0) return 0.0
        val target = beat.coerceAtMost(safeTotalBeats)
        if (tempoPoints.isEmpty()) {
            return target * 60.0 / safeBpm
        }
        val sorted = tempoPoints.sortedBy { it.beat }
        var accSec = 0.0
        var prevBeat = 0.0
        var activeBpm = safeBpm
        for (pt in sorted) {
            if (pt.beat <= prevBeat) {
                if (pt.bpm.isFinite() && pt.bpm > 1.0) activeBpm = pt.bpm
                continue
            }
            if (pt.beat >= target) {
                accSec += (target - prevBeat) * 60.0 / activeBpm
                return accSec
            }
            accSec += (pt.beat - prevBeat) * 60.0 / activeBpm
            prevBeat = pt.beat
            if (pt.bpm.isFinite() && pt.bpm > 1.0) activeBpm = pt.bpm
        }
        accSec += (target - prevBeat) * 60.0 / activeBpm
        return accSec
    }
}

@Immutable
data class SheetTempoPoint(
    val beat: Double,
    val bpm: Double,
)

/**
 * Dynamic playback and annotation state rendered over the engraved score.
 */
@Immutable
data class SheetOverlayState(
    val currentTimeSec: Double = 0.0,
    val currentBeat: Double? = null,
    val isPlaying: Boolean = false,
    val handMode: SheetHandMode = SheetHandMode.BOTH,
    val badgeMode: SheetBadgeMode = SheetBadgeMode.FINGER,
    val solfegeSystem: SheetSolfegeSystem = SheetSolfegeSystem.FIXED,
    val showPedal: Boolean = true,
    val showDynamics: Boolean = true,
    val showChordSymbols: Boolean = true,
    val tempoScale: Double = 1.0,
    val zoomScale: Float = 1.0f,
    val isBackgrounded: Boolean = false,
    val activePedalManual: Boolean = false,
    val shiftLabel: String = "移位",
    val crossHandLabel: String = "跨手",
    val seekHintLabel: String = "拖动或点击跳转",
) {
    fun resolveBeat(score: SheetScoreData): Double {
        val explicit = currentBeat
        if (explicit != null && explicit.isFinite()) {
            return explicit.coerceIn(0.0, score.safeTotalBeats)
        }
        return score.beatAtTimeSec(currentTimeSec)
    }
}
