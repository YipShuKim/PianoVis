package com.ypw.pianovis.sheet

import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

/**
 * Pure Kotlin ARGB contrast palette for light/parchment and dark slate sheet music paper.
 * Every text, notehead, hand-accent, and annotation badge color is calibrated for WCAG >= 4.5:1.
 */
data class SheetContrastPalette(
    val isDark: Boolean,
    val isParchment: Boolean,
    val paperTop: Long,
    val paperBottom: Long,
    val paperGlow: Long,
    val paperFadeSolid: Long,
    val paperFadeMid: Long,
    val paperFadeClear: Long,
    val headerFadeMid: Long,
    val headerFadeClear: Long,
    val borderColor: Long,
    val staffLine: Long,
    val staffLineDim: Long,
    val barLine: Long,
    val endBarThin: Long,
    val endBarThick: Long,
    val braceInk: Long,
    val clefInk: Long,
    val keySigInk: Long,
    val timeSigInk: Long,
    val barNumberInk: Long,
    val ink: Long,
    val secondaryInk: Long,
    val inkDim: Long,
    val beamInk: Long,
    val hollowFill: Long,
    val leftHand: Long,
    val leftHandGlow: Long,
    val rightHand: Long,
    val rightHandGlow: Long,
    val chordSymbolInk: Long,
    val dynamicInk: Long,
    val pedalInk: Long,
    val pedalActiveInk: Long,
    val playheadLine: Long,
    val playheadHalo: Long,
    val playheadDot: Long,
    val playheadDotGlow: Long,
    val handShiftStroke: Long,
    val handShiftFill: Long,
    val handShiftText: Long,
    val crossHandStroke: Long,
    val crossHandFill: Long,
    val crossHandText: Long,
    val crossHandArc: Long,
    val legendBg: Long,
    val legendBorder: Long,
    val legendText: Long,
    val seekPillBg: Long,
    val seekPillBorder: Long,
    val seekPillText: Long,
    val topVignette: Long,
    val bottomVignette: Long,
) {
    companion object {
        /**
         * Light mode: warm parchment paper (`#FAF7F0`) with crisp espresso-charcoal ink (`#1C1917`),
         * cobalt LH (`#1D4ED8`), burnt-amber RH (`#B45309`), and clear staff lines (`#A8A29E`).
         */
        val Parchment = SheetContrastPalette(
            isDark = false,
            isParchment = true,
            paperTop = 0xFFFAF7F0L,
            paperBottom = 0xFFF4EDE0L,
            paperGlow = 0x94FFFFFFL,
            paperFadeSolid = 0xF5F7F2E8L,
            paperFadeMid = 0x8AF7F2E8L,
            paperFadeClear = 0x00F7F2E8L,
            headerFadeMid = 0xFAF5EFE2L,
            headerFadeClear = 0x00F5EFE2L,
            borderColor = 0x57D4AF5AL,
            staffLine = 0xFFA8A29EL,
            staffLineDim = 0x3BA8A29EL,
            barLine = 0x8078716CL,
            endBarThin = 0xB81C1917L,
            endBarThick = 0xE61C1917L,
            braceInk = 0xE01C1917L,
            clefInk = 0xF01C1917L,
            keySigInk = 0xEB1C1917L,
            timeSigInk = 0xF01C1917L,
            barNumberInk = 0xFF57534EL,
            ink = 0xFF1C1917L,
            secondaryInk = 0xFF57534EL,
            inkDim = 0x301C1917L,
            beamInk = 0xEB1C1917L,
            hollowFill = 0xF7FAF7F0L,
            leftHand = 0xFF1D4ED8L,
            leftHandGlow = 0x7A3B82F6L,
            rightHand = 0xFFA84B06L,
            rightHandGlow = 0x7AF59E0BL,
            chordSymbolInk = 0xFF3F3A34L,
            dynamicInk = 0xE0292524L,
            pedalInk = 0xFF57534EL,
            pedalActiveInk = 0xFF92400EL,
            playheadLine = 0xEBC9982EL,
            playheadHalo = 0x42F5C85BL,
            playheadDot = 0xFFD97706L,
            playheadDotGlow = 0x59F59E0BL,
            handShiftStroke = 0xFF10B981L,
            handShiftFill = 0xFFECFDF5L,
            handShiftText = 0xFF065F46L,
            crossHandStroke = 0xFFA855F7L,
            crossHandFill = 0xFFF5F3FFL,
            crossHandText = 0xFF6B21A8L,
            crossHandArc = 0xC7A855F7L,
            legendBg = 0xDDFBF8F1L,
            legendBorder = 0x261C1917L,
            legendText = 0xFF44403CL,
            seekPillBg = 0xD1FFFFFFL,
            seekPillBorder = 0x1F1C1917L,
            seekPillText = 0xFF44403CL,
            topVignette = 0x0F000000L,
            bottomVignette = 0x12000000L,
        )

        /**
         * Dark mode: deep slate paper (`#121622`) with luminous warm ivory ink (`#F3F4F6`),
         * sky-blue LH (`#7DD3FC`), amber-gold RH (`#FBBF24`), and crisp slate staff lines (`#475569`).
         */
        val DarkSlate = SheetContrastPalette(
            isDark = true,
            isParchment = false,
            paperTop = 0xFF121622L,
            paperBottom = 0xFF0E121CL,
            paperGlow = 0x24334155L,
            paperFadeSolid = 0xF5121622L,
            paperFadeMid = 0x8A121622L,
            paperFadeClear = 0x00121622L,
            headerFadeMid = 0xFA111520L,
            headerFadeClear = 0x00111520L,
            borderColor = 0x66D4AF5AL,
            staffLine = 0xFF475569L,
            staffLineDim = 0x45475569L,
            barLine = 0x9964748BL,
            endBarThin = 0xC7E2E8F0L,
            endBarThick = 0xF0F3F4F6L,
            braceInk = 0xF0F3F4F6L,
            clefInk = 0xF5F3F4F6L,
            keySigInk = 0xF0F3F4F6L,
            timeSigInk = 0xF5F3F4F6L,
            barNumberInk = 0xFFCBD5E1L,
            ink = 0xFFF3F4F6L,
            secondaryInk = 0xFFCBD5E1L,
            inkDim = 0x36F3F4F6L,
            beamInk = 0xF0F3F4F6L,
            hollowFill = 0xFA121622L,
            leftHand = 0xFF7DD3FCL,
            leftHandGlow = 0x7A38BDF8L,
            rightHand = 0xFFFBBF24L,
            rightHandGlow = 0x7AF59E0BL,
            chordSymbolInk = 0xFFFDE68AL,
            dynamicInk = 0xEBE2E8F0L,
            pedalInk = 0xFFCBD5E1L,
            pedalActiveInk = 0xFFFCD34DL,
            playheadLine = 0xF0F5C85BL,
            playheadHalo = 0x3AF5C85BL,
            playheadDot = 0xFFFBBF24L,
            playheadDotGlow = 0x66F59E0BL,
            handShiftStroke = 0xFF10B981L,
            handShiftFill = 0xFF064E3BL,
            handShiftText = 0xFF6EE7B7L,
            crossHandStroke = 0xFFA855F7L,
            crossHandFill = 0xFF3B0764L,
            crossHandText = 0xFFD8B4FEL,
            crossHandArc = 0xD1C084FCL,
            legendBg = 0xDC1A2030L,
            legendBorder = 0x3D94A3B8L,
            legendText = 0xFFE2E8F0L,
            seekPillBg = 0xDC1A2030L,
            seekPillBorder = 0x3D94A3B8L,
            seekPillText = 0xFFE2E8F0L,
            topVignette = 0x2E000000L,
            bottomVignette = 0x36000000L,
        )

        /**
         * Returns a deterministic high-contrast palette for the given theme.
         * Never returns dark ink on dark background or light ink on light background.
         */
        fun forTheme(isDark: Boolean, useParchmentInDark: Boolean = false): SheetContrastPalette {
            return if (!isDark || useParchmentInDark) Parchment else DarkSlate
        }

        /** WCAG 2.1 relative luminance for an opaque ARGB color. */
        fun relativeLuminance(argb: Long): Double {
            fun linearize(channel: Long): Double {
                val s = (channel and 0xFFL) / 255.0
                return if (s <= 0.03928) s / 12.92 else ((s + 0.055) / 1.055).pow(2.4)
            }
            val r = linearize(argb shr 16)
            val g = linearize(argb shr 8)
            val b = linearize(argb)
            return 0.2126 * r + 0.7152 * g + 0.0722 * b
        }

        /** WCAG 2.1 contrast ratio in range [1.0, 21.0]. */
        fun contrastRatio(foregroundArgb: Long, backgroundArgb: Long): Double {
            val l1 = relativeLuminance(foregroundArgb)
            val l2 = relativeLuminance(backgroundArgb)
            val lighter = max(l1, l2)
            val darker = min(l1, l2)
            return (lighter + 0.05) / (darker + 0.05)
        }
    }
}

/**
 * Duration glyph classification for noteheads, stems, dots, and flags.
 */
data class SheetDurationSpec(
    val isWhole: Boolean,
    val isHollow: Boolean,
    val hasStem: Boolean,
    val hasDot: Boolean,
    val flags: Int,
)

enum class SheetRestKind {
    WHOLE,
    HALF,
    QUARTER,
    EIGHTH,
    SIXTEENTH,
}

data class SheetRestSymbol(
    val hand: SheetHand,
    val measureNumber: Int,
    val startBeat: Double,
    val durationBeats: Double,
    val kind: SheetRestKind,
    val diatonicStep: Int,
)

data class SheetKeySigGlyph(
    val symbol: String,
    val diatonicStep: Int,
    val hand: SheetHand,
    val index: Int,
)

data class SheetLedgerLine(
    val diatonicStep: Int,
    val hand: SheetHand,
)

data class SheetChordAnnotation(
    val beat: Double,
    val symbol: String,
)

data class SheetMeasureLayout(
    val number: Int,
    val startBeat: Double,
    val endBeat: Double,
    val timeSignature: SheetTimeSignature,
)

data class SheetEngravedSegment(
    val note: SheetNoteItem,
    val beat: Double,
    val endBeat: Double,
    val diatonicStep: Int,
    val accidentalGlyph: String?,
    val isContinuation: Boolean,
    val isRolled: Boolean,
    val chordStart: Int,
    val chordEnd: Int,
    val stemUp: Boolean,
    val chordDuration: Double,
    val durationSpec: SheetDurationSpec,
    val headOffsetLines: Float,
    val accidentalOffsetLines: Float,
    val nextTieIndex: Int?,
    val nextCrossIndex: Int?,
    val tieDirection: Float,
    val ledgerLines: List<SheetLedgerLine>,
)

data class SheetBeamGroup(
    val hand: SheetHand,
    val representativeIndices: List<Int>,
    val firstStartBeat: Double,
    val lastStartBeat: Double,
    val minDiatonicStep: Int,
    val maxDiatonicStep: Int,
    val stemUp: Boolean,
    val isSixteenth: Boolean,
    val flagsByMember: List<Int>,
)

/**
 * Adaptive layout geometry shared by both the Canvas renderer and pure JVM hit-test / layout tests.
 * All coordinates are expressed in logical dp (converted to px in Compose Canvas via density).
 */
data class SheetStaffMetrics(
    val widthDp: Float,
    val heightDp: Float,
    val isTightHeight: Boolean,
    val isCompactWidth: Boolean,
    val showSeekHint: Boolean,
    val compactLegend: Boolean,
    val headerWidthDp: Float,
    val beatScaleDp: Float,
    val tileWidthDp: Float,
    val playheadXDp: Float,
    val lineSpacingDp: Float,
    val staffHeightDp: Float,
    val gapBetweenStavesDp: Float,
    val totalGrandStaffHeightDp: Float,
    val trebleTopDp: Float,
    val trebleBottomDp: Float,
    val bassTopDp: Float,
    val bassBottomDp: Float,
    val chordYDp: Float,
    val barNumYDp: Float,
    val barNumFontDp: Float,
    val chordFontDp: Float,
    val legendBottomDp: Float,
    val playheadTopDp: Float,
    val playheadBeadRadiusDp: Float,
    val fingeringTopDp: Float,
    val pedalYDp: Float,
    val dynamicYDp: Float,
    val noteRxDp: Float,
    val noteRyDp: Float,
    val stemHeightDp: Float,
    val drawChordStrip: Boolean,
    val drawPedalStrip: Boolean,
    val zoomScale: Float,
) {
    fun yForDiatonic(step: Int, hand: SheetHand): Float {
        return if (hand == SheetHand.RIGHT) {
            trebleBottomDp - (step - TREBLE_BOTTOM_STEP) * (lineSpacingDp * 0.5f)
        } else {
            bassBottomDp - (step - BASS_BOTTOM_STEP) * (lineSpacingDp * 0.5f)
        }
    }

    fun xForBeat(beat: Double, currentBeat: Double, activePlayheadX: Float = playheadXDp): Float {
        return activePlayheadX + ((beat - currentBeat) * beatScaleDp).toFloat()
    }

    fun beatForX(xDp: Float, currentBeat: Double, activePlayheadX: Float = playheadXDp): Double {
        return currentBeat + ((xDp - activePlayheadX) / beatScaleDp)
    }

    companion object {
        const val BEATS_PER_TILE: Double = 8.0
        const val PLAYHEAD_FRACTION: Float = 0.26f
        const val TREBLE_BOTTOM_STEP: Int = 30 // E4
        const val TREBLE_TOP_STEP: Int = 38    // F5
        const val BASS_BOTTOM_STEP: Int = 18   // G2
        const val BASS_TOP_STEP: Int = 26      // A3
        const val MIN_ZOOM: Float = 0.65f
        const val MAX_ZOOM: Float = 1.85f
    }
}

/**
 * Automatic page turning for fast passages (`bpm * tempoScale >= 150`).
 */
class SheetPages(
    measureBarBeats: List<Double>,
    totalBeats: Double,
    visibleBeats: Double,
) {
    private val starts = ArrayList<Double>()

    init {
        starts.add(0.0)
        val span = max(0.5, visibleBeats * 0.76)
        var start = 0.0
        var bar = 0.0
        val boundaries = ArrayList<Double>(measureBarBeats.size + 1)
        boundaries.addAll(measureBarBeats)
        boundaries.add(totalBeats)
        for (end in boundaries) {
            if (end <= bar) continue
            if (totalBeats - start <= visibleBeats * 0.84) break
            val parts = max(1, ceil((end - bar) / span - 1e-6).toInt())
            val step = (end - bar) / parts.toDouble()
            for (part in 0 until parts) {
                if (bar + (part + 1) * step > start + span + 1e-6) {
                    start = bar + part * step
                    starts.add(start)
                }
            }
            bar = end
        }
    }

    fun startBeatAt(beat: Double): Double {
        val upper = SheetEngravingEngine.lowerBound(starts, beat + 1e-9)
        return starts[max(0, upper - 1)]
    }

    companion object {
        fun enabled(bpm: Double, tempoScale: Double): Boolean = bpm * tempoScale >= 150.0
    }
}

/**
 * Complete pre-computed engraving layout for a score + hand mode.
 */
class SheetEngravingLayout internal constructor(
    val score: SheetScoreData,
    val handMode: SheetHandMode,
    val segments: List<SheetEngravedSegment>,
    val segmentStartBeats: DoubleArray,
    val segmentBeamIndices: IntArray,
    val maxSegmentDuration: Double,
    val beams: List<SheetBeamGroup>,
    val beamFirstBeats: DoubleArray,
    val maxBeamSpanBeats: Double,
    val rests: List<SheetRestSymbol>,
    val restStartBeats: DoubleArray,
    val keySignatureGlyphs: List<SheetKeySigGlyph>,
    val measures: List<SheetMeasureLayout>,
    val measureBarBeats: DoubleArray,
    val measureBarNumbers: IntArray,
    val pedalSpans: List<SheetPedalSpan>,
    val pedalStartBeats: DoubleArray,
    val maxPedalDuration: Double,
    val dynamics: List<SheetDynamicItem>,
    val dynamicBeats: DoubleArray,
    val chords: List<SheetChordAnnotation>,
    val chordBeats: DoubleArray,
    val timeSignatureChanges: List<SheetTimeSignatureChange>,
    val trebleExtensionLines: Float,
    val bassExtensionLines: Float,
    val hasLeftShift: Boolean,
    val hasRightShift: Boolean,
    val hasLeftCross: Boolean,
    val hasRightCross: Boolean,
    val totalBeats: Double,
) {
    val hasVisibleShiftMarker: Boolean
        get() = when (handMode) {
            SheetHandMode.BOTH -> hasLeftShift || hasRightShift
            SheetHandMode.LEFT -> hasLeftShift
            SheetHandMode.RIGHT -> hasRightShift
        }

    val hasVisibleCrossMarker: Boolean
        get() = when (handMode) {
            SheetHandMode.BOTH -> hasLeftCross || hasRightCross
            SheetHandMode.LEFT -> hasLeftCross
            SheetHandMode.RIGHT -> hasRightCross
        }

    fun computeMetrics(
        widthDp: Float,
        heightDp: Float,
        paged: Boolean = false,
        zoomScale: Float = 1.0f,
        showChords: Boolean = true,
        showPedal: Boolean = true,
    ): SheetStaffMetrics {
        val safeW = max(120f, widthDp)
        val safeH = max(80f, heightDp)
        val clampedZoom = zoomScale.coerceIn(SheetStaffMetrics.MIN_ZOOM, SheetStaffMetrics.MAX_ZOOM)
        val isTightHeight = safeH < 210f
        val isCompactWidth = safeW < 440f
        val showSeekHint = safeH >= 175f && safeW >= 520f
        val compactLegend = safeW < 480f || safeH < 180f

        val keyCount = abs(score.keySignature.clampedSharps)
        val baseHeader = if (isCompactWidth) 74f else 92f
        val headerWidthDp = (baseHeader + keyCount * if (isCompactWidth) 4.2f else 5.2f)
            .coerceIn(70f, min(132f, safeW * 0.34f))

        val baseBeatScale = when {
            safeH < 170f -> 68f
            safeH < 210f -> 74f
            isCompactWidth -> 76f
            else -> 84f
        }
        val compactPagedScale = floor(((safeW - headerWidthDp) * 0.76f) / 4f).coerceAtLeast(44f)
        val beatScaleDp = (if (paged) min(baseBeatScale, compactPagedScale) else baseBeatScale) * clampedZoom

        val isExtremeTight = safeH < 130f
        val isUltraTight = safeH < 155f
        val hasLegend = hasVisibleShiftMarker || hasVisibleCrossMarker
        val showChordLane = showChords && chords.isNotEmpty() && safeH >= 132f
        val hasPedal = showPedal && pedalSpans.isNotEmpty()

        // Strict non-overlapping vertical lanes above treble staff:
        //   1. legendLane (top-left Shift/Cross pill)
        //   2. barNumLane (measure numbers)
        //   3. chordLane (optional chord symbols)
        //   4. playheadBeadLane (golden playhead cursor bead)
        //   5. fingeringLane (treble fingering digits / shift circles / cross tags)
        val legendTopPadDp = when {
            isExtremeTight -> 2.0f
            compactLegend -> 2.5f
            else -> 4.5f
        }
        val legendPillHeightDp = when {
            isExtremeTight -> 11.0f
            compactLegend -> 11.5f
            else -> 14.5f
        }
        val legendBottomDp = if (hasLegend) legendTopPadDp + legendPillHeightDp else 0f

        val barNumFontDp = when {
            isExtremeTight -> 7.0f
            isUltraTight -> 7.5f
            isTightHeight -> 8.5f
            else -> 9.5f
        }
        val barNumHalfHDp = barNumFontDp * 0.56f
        val barNumTopDp = if (hasLegend) {
            legendBottomDp + when {
                isExtremeTight -> 1.0f
                isUltraTight -> 1.5f
                else -> 2.5f
            }
        } else {
            when {
                isExtremeTight -> 2.0f
                isUltraTight -> 2.5f
                else -> 4.0f
            }
        }
        val barNumYDp = barNumTopDp + barNumHalfHDp
        val barNumBottomDp = barNumYDp + barNumHalfHDp

        val chordFontDp = when {
            isUltraTight -> 8.2f
            isTightHeight -> 9.0f
            else -> 10.2f
        }
        val chordHalfHDp = chordFontDp * 0.58f
        val chordYDp: Float
        val chordBottomDp: Float
        if (showChordLane) {
            val chordTopDp = barNumBottomDp + (if (isUltraTight) 1.5f else 2.0f)
            chordYDp = chordTopDp + chordHalfHDp
            chordBottomDp = chordYDp + chordHalfHDp
        } else {
            chordYDp = barNumYDp
            chordBottomDp = barNumBottomDp
        }

        val playheadBeadRadiusDp = when {
            isExtremeTight -> 1.6f
            isUltraTight -> 1.8f
            else -> 2.2f
        }
        val playheadTopDp = chordBottomDp + when {
            isExtremeTight -> 2.4f
            isUltraTight -> 3.0f
            else -> 4.0f
        }
        val playheadBeadBottomDp = playheadTopDp + playheadBeadRadiusDp

        val fingeringTopDp = playheadBeadBottomDp + when {
            isExtremeTight -> 2.2f
            isUltraTight -> 2.5f
            else -> 3.5f
        }
        val fingeringLaneHeightDp = when {
            isExtremeTight -> 9.0f
            isUltraTight -> 11.5f
            isTightHeight -> 13.0f
            else -> 15.0f
        }
        val topReserve = fingeringTopDp + fingeringLaneHeightDp

        val bassFingeringReserve = when {
            isExtremeTight -> 9.0f
            isUltraTight -> 11.0f
            isTightHeight -> 12.5f
            else -> 14.5f
        }
        val pedalReserve = if (hasPedal) {
            if (isExtremeTight) 15f else if (isUltraTight) 13f else if (isTightHeight) 12f else 14.5f
        } else if (isExtremeTight) 2.5f else 3.5f
        val bottomReserve = bassFingeringReserve + pedalReserve

        val upperExt = min(
            trebleExtensionLines,
            when {
                isExtremeTight -> 1.0f
                isUltraTight -> 1.5f
                isTightHeight -> 2.2f
                else -> 4.0f
            },
        )
        val lowerExt = min(
            bassExtensionLines,
            when {
                isExtremeTight -> 1.0f
                isUltraTight -> 1.5f
                isTightHeight -> 2.2f
                else -> 4.0f
            },
        )

        val available = max(24f, safeH - topReserve - bottomReserve)
        val minSpacing = when {
            isExtremeTight -> 3.2f
            isUltraTight -> 4.4f
            else -> 5.2f
        }
        val normalSpacing = (safeH * if (isTightHeight) 0.036f else 0.038f).coerceIn(minSpacing, 12.2f)
        val spacingDivisor = (if (isExtremeTight) 10.2f else 11.2f) + upperExt + lowerExt
        val lineSpacingDp = min(normalSpacing, max(2.6f, available / spacingDivisor))
        val staffHeightDp = lineSpacingDp * 4f
        val minGapMult = when {
            isExtremeTight -> 1.85f
            isUltraTight -> 2.15f
            else -> 2.6f
        }
        val gapLimit = available - lineSpacingDp * (8f + upperExt + lowerExt)
        val desiredGap = safeH * if (isTightHeight) 0.125f else 0.145f
        val gapBetweenStavesDp = max(
            lineSpacingDp * minGapMult,
            min(max(lineSpacingDp * minGapMult, gapLimit), min(desiredGap, lineSpacingDp * 5.8f)),
        )
        val totalGrandStaffHeightDp = staffHeightDp * 2f + gapBetweenStavesDp

        val minTrebleTop = topReserve + upperExt * lineSpacingDp
        val maxTrebleTop = safeH - bottomReserve - lowerExt * lineSpacingDp - totalGrandStaffHeightDp
        val centeredTrebleTop = topReserve + (available - totalGrandStaffHeightDp) * 0.5f
        val trebleTopDp = if (maxTrebleTop >= minTrebleTop) {
            centeredTrebleTop.coerceIn(minTrebleTop, maxTrebleTop)
        } else {
            max(topReserve, min(safeH - bottomReserve - totalGrandStaffHeightDp, centeredTrebleTop))
        }
        val trebleBottomDp = trebleTopDp + staffHeightDp
        val bassTopDp = trebleBottomDp + gapBetweenStavesDp
        val bassBottomDp = bassTopDp + staffHeightDp

        val pedalYDp = safeH - (if (isTightHeight) 6f else 8f)
        val dynamicYDp = (trebleBottomDp + bassTopDp) * 0.5f

        val playheadXDp = max(headerWidthDp + 24f, safeW * SheetStaffMetrics.PLAYHEAD_FRACTION)
            .coerceAtMost(max(headerWidthDp + 24f, safeW - 24f))

        return SheetStaffMetrics(
            widthDp = safeW,
            heightDp = safeH,
            isTightHeight = isTightHeight,
            isCompactWidth = isCompactWidth,
            showSeekHint = showSeekHint,
            compactLegend = compactLegend,
            headerWidthDp = headerWidthDp,
            beatScaleDp = beatScaleDp,
            tileWidthDp = (SheetStaffMetrics.BEATS_PER_TILE * beatScaleDp).toFloat(),
            playheadXDp = playheadXDp,
            lineSpacingDp = lineSpacingDp,
            staffHeightDp = staffHeightDp,
            gapBetweenStavesDp = gapBetweenStavesDp,
            totalGrandStaffHeightDp = totalGrandStaffHeightDp,
            trebleTopDp = trebleTopDp,
            trebleBottomDp = trebleBottomDp,
            bassTopDp = bassTopDp,
            bassBottomDp = bassBottomDp,
            chordYDp = chordYDp,
            barNumYDp = barNumYDp,
            barNumFontDp = barNumFontDp,
            chordFontDp = chordFontDp,
            legendBottomDp = legendBottomDp,
            playheadTopDp = playheadTopDp,
            playheadBeadRadiusDp = playheadBeadRadiusDp,
            fingeringTopDp = fingeringTopDp,
            pedalYDp = pedalYDp,
            dynamicYDp = dynamicYDp,
            noteRxDp = lineSpacingDp * 0.60f,
            noteRyDp = lineSpacingDp * 0.44f,
            stemHeightDp = lineSpacingDp * (if (isExtremeTight) 2.05f else if (isUltraTight) 2.35f else 2.95f),
            drawChordStrip = showChordLane,
            drawPedalStrip = hasPedal && pedalYDp > bassBottomDp + lineSpacingDp * 1.4f,
            zoomScale = clampedZoom,
        )
    }

    /** Exact measure screen X interval `[leftDp, rightDp]` for smooth scroll & hit-testing. */
    fun measureXRange(
        measureIndex: Int,
        currentBeat: Double,
        metrics: SheetStaffMetrics,
        activePlayheadX: Float = metrics.playheadXDp,
    ): Pair<Float, Float>? {
        val m = measures.getOrNull(measureIndex) ?: return null
        val x1 = metrics.xForBeat(m.startBeat, currentBeat, activePlayheadX)
        val x2 = metrics.xForBeat(m.endBeat, currentBeat, activePlayheadX)
        return x1 to x2
    }

    /**
     * Exact tap-to-seek hit test returning target beat in `[0, totalBeats]`,
     * or `null` if `(xDp, yDp)` is outside the interactive grand-staff viewport.
     */
    fun hitTestBeat(
        xDp: Float,
        yDp: Float,
        currentBeat: Double,
        metrics: SheetStaffMetrics,
        activePlayheadX: Float = metrics.playheadXDp,
        allowHeaderTap: Boolean = true,
    ): Double? {
        if (!xDp.isFinite() || !yDp.isFinite()) return null
        if (xDp < 0f || xDp > metrics.widthDp || yDp < 0f || yDp > metrics.heightDp) return null
        if (!allowHeaderTap && xDp < metrics.headerWidthDp) return null
        val raw = metrics.beatForX(xDp, currentBeat, activePlayheadX)
        return raw.coerceIn(0.0, totalBeats)
    }

    /**
     * Exact tap-to-seek hit test returning target playback time in seconds,
     * or `null` if `(xDp, yDp)` is outside the interactive viewport.
     */
    fun hitTestTime(
        xDp: Float,
        yDp: Float,
        currentTimeSec: Double,
        metrics: SheetStaffMetrics,
        activePlayheadX: Float = metrics.playheadXDp,
        allowHeaderTap: Boolean = true,
    ): Double? {
        val currentBeat = score.beatAtTimeSec(currentTimeSec)
        val beat = hitTestBeat(xDp, yDp, currentBeat, metrics, activePlayheadX, allowHeaderTap)
            ?: return null
        return score.timeSecAtBeat(beat)
    }

    fun activeSegmentIndicesAt(beat: Double): List<Int> {
        val result = ArrayList<Int>()
        val searchStart = beat - maxSegmentDuration - 0.01
        var idx = SheetEngravingEngine.lowerBound(segmentStartBeats, searchStart)
        while (idx < segments.size) {
            val sb = segmentStartBeats[idx]
            if (sb > beat) break
            val seg = segments[idx]
            if (seg.endBeat > beat && seg.note.startBeat <= beat) {
                if (handMatches(seg.note.hand)) {
                    result.add(idx)
                }
            }
            idx++
        }
        return result
    }

    fun activePedalAt(beat: Double): SheetPedalSpan? {
        val searchStart = beat - maxPedalDuration - 0.01
        var idx = SheetEngravingEngine.lowerBound(pedalStartBeats, searchStart)
        while (idx < pedalSpans.size) {
            val p = pedalSpans[idx]
            if (p.startBeat > beat) break
            if (beat <= p.endBeat) return p
            idx++
        }
        return null
    }

    fun handMatches(hand: SheetHand): Boolean = when (handMode) {
        SheetHandMode.BOTH -> true
        SheetHandMode.LEFT -> hand == SheetHand.LEFT
        SheetHandMode.RIGHT -> hand == SheetHand.RIGHT
    }

    fun measureIndexAtBeat(beat: Double): Int {
        if (measureBarBeats.isEmpty()) return 0
        val idx = SheetEngravingEngine.lowerBound(measureBarBeats, beat + 1e-6)
        return max(0, idx - 1)
    }
}

/**
 * Pure Kotlin note badge formatter (no octave numbers in solfege, matching PianoVis spec).
 */
object SheetNoteBadgeFormatter {
    private val NOTE_NAMES_SHARP = arrayOf("C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B")
    private val NOTE_NAMES_FLAT = arrayOf("C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B")
    private val SOLFEGE_FIXED = arrayOf("Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si")
    private val SOLFEGE_FLAT = arrayOf("Do", "Re♭", "Re", "Mi♭", "Mi", "Fa", "Sol♭", "Sol", "La♭", "La", "Si♭", "Si")
    private val SOLFEGE_MOVABLE = arrayOf("Do", "♯Do", "Re", "♭Mi", "Mi", "Fa", "♯Fa", "Sol", "♭La", "La", "♭Si", "Si")
    private val NUMBERED = arrayOf("1", "♯1", "2", "♭3", "3", "4", "♯4", "5", "♭6", "6", "♭7", "7")

    fun majorTonicPitchClass(sharps: Int): Int {
        return ((sharps * 7) % 12 + 12) % 12
    }

    fun format(
        note: SheetNoteItem,
        mode: SheetBadgeMode,
        keySignature: SheetKeySignature,
        solfegeSystem: SheetSolfegeSystem,
    ): String {
        val pc = ((note.midi % 12) + 12) % 12
        val octave = (note.midi / 12) - 1
        return when (mode) {
            SheetBadgeMode.NONE -> ""
            SheetBadgeMode.FINGER -> note.finger?.takeIf { it in 1..5 }?.toString() ?: ""
            SheetBadgeMode.NOTE_NAME -> {
                val names = if (keySignature.usesFlats || note.accidental == SheetAccidental.FLAT) {
                    NOTE_NAMES_FLAT
                } else {
                    NOTE_NAMES_SHARP
                }
                "${names[pc]}$octave"
            }
            SheetBadgeMode.SOLFEGE -> when (solfegeSystem) {
                SheetSolfegeSystem.FIXED -> {
                    val table = if (keySignature.usesFlats) SOLFEGE_FLAT else SOLFEGE_FIXED
                    table[pc]
                }
                SheetSolfegeSystem.MOVABLE -> {
                    val tonic = majorTonicPitchClass(keySignature.clampedSharps)
                    val rel = ((pc - tonic) % 12 + 12) % 12
                    SOLFEGE_MOVABLE[rel]
                }
            }
            SheetBadgeMode.NUMBERED -> {
                val tonic = majorTonicPitchClass(keySignature.clampedSharps)
                val rel = ((pc - tonic) % 12 + 12) % 12
                NUMBERED[rel]
            }
        }
    }
}

/**
 * Pure Kotlin chord symbol detector for simultaneous pitch-class clusters.
 */
object SheetChordDetector {
    private val ROOT_SHARP = arrayOf("C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B")
    private val ROOT_FLAT = arrayOf("C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B")

    private val PATTERNS: List<Pair<Set<Int>, String>> = listOf(
        setOf(0, 4, 7, 11) to "maj7",
        setOf(0, 3, 7, 10) to "m7",
        setOf(0, 4, 7, 10) to "7",
        setOf(0, 3, 6, 9) to "dim7",
        setOf(0, 3, 6, 10) to "m7♭5",
        setOf(0, 4, 7, 9) to "6",
        setOf(0, 3, 7, 9) to "m6",
        setOf(0, 2, 4, 7) to "add9",
        setOf(0, 4, 7) to "",
        setOf(0, 3, 7) to "m",
        setOf(0, 3, 6) to "dim",
        setOf(0, 4, 8) to "aug",
        setOf(0, 2, 7) to "sus2",
        setOf(0, 5, 7) to "sus4",
    )

    fun detect(midis: List<Int>, keySignature: SheetKeySignature): String? {
        if (midis.size < 3) return null
        val pcs = midis.map { ((it % 12) + 12) % 12 }.toSet()
        if (pcs.size < 3) return null
        val names = if (keySignature.usesFlats) ROOT_FLAT else ROOT_SHARP
        val lowestPc = ((midis.minOrNull() ?: return null) % 12 + 12) % 12

        // Prefer root matching the lowest bass note first.
        val candidateRoots = buildList {
            add(lowestPc)
            for (pc in pcs.sorted()) {
                if (pc != lowestPc) add(pc)
            }
        }
        for (root in candidateRoots) {
            val intervals = pcs.map { ((it - root) % 12 + 12) % 12 }.toSet()
            for ((pattern, suffix) in PATTERNS) {
                if (intervals == pattern) {
                    return "${names[root]}$suffix"
                }
            }
        }
        return null
    }
}

/**
 * Pure Kotlin grand-staff engraving layout engine.
 * Zero Android UI dependency so JVM unit tests can assert exact positions, rests, stems, beams, and ties.
 */
object SheetEngravingEngine {
    private val PITCH_CLASS_TO_DIATONIC = intArrayOf(0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6)
    private val BLACK_KEY_MASK = booleanArrayOf(false, true, false, true, false, false, true, false, true, false, true, false)

    // Standard circle-of-fifths order
    private val SHARP_LETTER_ORDER = intArrayOf(3, 0, 4, 1, 5, 2, 6) // F C G D A E B
    private val FLAT_LETTER_ORDER = intArrayOf(6, 2, 5, 1, 4, 0, 3)  // B E A D G C F

    // Standard key-signature diatonic steps (C4 = 28, E4 = 30, F5 = 38, G2 = 18, A3 = 26)
    val TREBLE_SHARP_STEPS = intArrayOf(38, 35, 39, 36, 33, 37, 34) // F5 C5 G5 D5 A4 E5 B4
    val BASS_SHARP_STEPS = intArrayOf(24, 21, 25, 22, 19, 23, 20)   // F3 C3 G3 D3 A2 E3 B2
    val TREBLE_FLAT_STEPS = intArrayOf(34, 37, 33, 36, 32, 35, 31)  // B4 E5 A4 D5 G4 C5 F4
    val BASS_FLAT_STEPS = intArrayOf(20, 23, 19, 22, 18, 21, 17)    // B2 E3 A2 D3 G2 C3 F2

    fun isBlackKey(midi: Int): Boolean = BLACK_KEY_MASK[((midi % 12) + 12) % 12]

    /**
     * Converts MIDI pitch to diatonic staff step where C4 = 28 (treble bottom E4 = 30, bass bottom G2 = 18).
     */
    fun diatonicStep(
        midi: Int,
        accidental: SheetAccidental? = null,
        usesFlats: Boolean = false,
    ): Int {
        val octave = (midi / 12) - 1
        val pc = ((midi % 12) + 12) % 12
        var stepInOctave = PITCH_CLASS_TO_DIATONIC[pc]
        if (isBlackKey(midi) && (accidental == SheetAccidental.FLAT || (accidental == null && usesFlats))) {
            stepInOctave += 1
        }
        return octave * 7 + stepInOctave
    }

    fun keySignatureGlyphs(keySignature: SheetKeySignature): List<SheetKeySigGlyph> {
        val sharps = keySignature.clampedSharps
        if (sharps == 0) return emptyList()
        val count = abs(sharps).coerceAtMost(7)
        val symbol = if (sharps > 0) "♯" else "♭"
        val trebleSteps = if (sharps > 0) TREBLE_SHARP_STEPS else TREBLE_FLAT_STEPS
        val bassSteps = if (sharps > 0) BASS_SHARP_STEPS else BASS_FLAT_STEPS
        val out = ArrayList<SheetKeySigGlyph>(count * 2)
        for (i in 0 until count) {
            out.add(SheetKeySigGlyph(symbol, trebleSteps[i], SheetHand.RIGHT, i))
            out.add(SheetKeySigGlyph(symbol, bassSteps[i], SheetHand.LEFT, i))
        }
        return out
    }

    fun computeLedgerLines(diatonicStep: Int, hand: SheetHand): List<SheetLedgerLine> {
        val bottomLine = if (hand == SheetHand.RIGHT) SheetStaffMetrics.TREBLE_BOTTOM_STEP else SheetStaffMetrics.BASS_BOTTOM_STEP
        val topLine = bottomLine + 8
        if (diatonicStep in bottomLine..topLine) return emptyList()
        val lines = ArrayList<SheetLedgerLine>()
        if (diatonicStep < bottomLine) {
            var line = bottomLine - 2
            while (line >= diatonicStep) {
                lines.add(SheetLedgerLine(line, hand))
                line -= 2
            }
        } else {
            var line = topLine + 2
            while (line <= diatonicStep) {
                lines.add(SheetLedgerLine(line, hand))
                line += 2
            }
        }
        return lines
    }

    fun classifyDuration(durationBeats: Double): SheetDurationSpec = when {
        durationBeats >= 3.6 -> SheetDurationSpec(isWhole = true, isHollow = true, hasStem = false, hasDot = false, flags = 0)
        durationBeats >= 2.6 -> SheetDurationSpec(isWhole = false, isHollow = true, hasStem = true, hasDot = true, flags = 0)
        durationBeats >= 1.75 -> SheetDurationSpec(isWhole = false, isHollow = true, hasStem = true, hasDot = false, flags = 0)
        durationBeats >= 1.3 -> SheetDurationSpec(isWhole = false, isHollow = false, hasStem = true, hasDot = true, flags = 0)
        durationBeats >= 0.85 -> SheetDurationSpec(isWhole = false, isHollow = false, hasStem = true, hasDot = false, flags = 0)
        durationBeats >= 0.68 -> SheetDurationSpec(isWhole = false, isHollow = false, hasStem = true, hasDot = true, flags = 1)
        durationBeats >= 0.36 -> SheetDurationSpec(isWhole = false, isHollow = false, hasStem = true, hasDot = false, flags = 1)
        else -> SheetDurationSpec(isWhole = false, isHollow = false, hasStem = true, hasDot = false, flags = 2)
    }

    private fun keyAlterationMap(sharps: Int): Map<Int, String> {
        val map = HashMap<Int, String>()
        val clamped = sharps.coerceIn(-7, 7)
        if (clamped > 0) {
            for (i in 0 until clamped) map[SHARP_LETTER_ORDER[i]] = "♯"
        } else if (clamped < 0) {
            for (i in 0 until -clamped) map[FLAT_LETTER_ORDER[i]] = "♭"
        }
        return map
    }

    private fun resolveAccidentalGlyph(
        note: SheetNoteItem,
        diatonicStep: Int,
        isContinuation: Boolean,
        keySignature: SheetKeySignature,
        keyMap: Map<Int, String>,
        measureMemory: MutableMap<Int, String?>,
    ): String? {
        if (isContinuation) return null
        val letter = ((diatonicStep % 7) + 7) % 7
        val inKey = keyMap[letter]
        val rawGlyph = when {
            note.accidental != null -> note.accidental.glyph
            isBlackKey(note.midi) -> if (keySignature.usesFlats) {
                if (inKey == "♭") null else "♭"
            } else {
                if (inKey == "♯") null else "♯"
            }
            inKey != null -> "♮"
            else -> null
        }

        val prev = measureMemory[diatonicStep]
        return when {
            prev == null && !measureMemory.containsKey(diatonicStep) -> {
                if (rawGlyph != null) measureMemory[diatonicStep] = rawGlyph
                rawGlyph
            }
            rawGlyph == prev -> null
            rawGlyph == null && prev != null -> {
                val restore = inKey ?: "♮"
                measureMemory[diatonicStep] = null
                if (restore == prev) null else restore
            }
            else -> {
                measureMemory[diatonicStep] = rawGlyph
                rawGlyph
            }
        }
    }

    fun lowerBound(values: DoubleArray, target: Double): Int {
        var low = 0
        var high = values.size
        while (low < high) {
            val mid = (low + high) ushr 1
            if (values[mid] < target) low = mid + 1 else high = mid
        }
        return low
    }

    fun lowerBound(values: List<Double>, target: Double): Int {
        var low = 0
        var high = values.size
        while (low < high) {
            val mid = (low + high) ushr 1
            if (values[mid] < target) low = mid + 1 else high = mid
        }
        return low
    }

    /**
     * Builds the complete grand-staff engraving layout from a standalone [SheetScoreData] snapshot.
     */
    fun build(
        score: SheetScoreData,
        handMode: SheetHandMode = SheetHandMode.BOTH,
    ): SheetEngravingLayout {
        val totalBeats = score.safeTotalBeats
        val sortedChanges = score.timeSignatureChanges
            .filter { it.beat.isFinite() && it.beat >= -1e-6 && it.beat < totalBeats - 0.02 }
            .sortedBy { it.beat }

        val measures = buildMeasures(score, sortedChanges, totalBeats)
        val barBeats = DoubleArray(measures.size) { measures[it].startBeat }
        val barNumbers = IntArray(measures.size) { measures[it].number }

        val sortedNotes = score.notes.sortedWith(
            compareBy<SheetNoteItem> { it.startBeat }.thenBy { it.midi }
        )

        val rolledAnchors = detectRolledAnchors(sortedNotes, barBeats)
        val keySig = score.keySignature
        val keyMap = keyAlterationMap(keySig.clampedSharps)

        val rawSegs = ArrayList<MutableSegment>(sortedNotes.size)
        val measureAccMemory = HashMap<Int, MutableMap<Int, String?>>()

        fun barIndexForBeat(beat: Double): Int = lowerBound(barBeats, beat + 1e-6)

        for (note in sortedNotes) {
            val step = diatonicStep(note.midi, note.accidental, keySig.usesFlats)
            var cursor = note.startBeat.coerceIn(0.0, totalBeats)
            val noteEnd = note.endBeat.coerceIn(cursor + 0.01, totalBeats + 0.01)
            while (cursor < noteEnd - 0.005) {
                val barIdx = barIndexForBeat(cursor)
                val barStart = if (barIdx > 0) barBeats[barIdx - 1] else 0.0
                var segEnd = if (barIdx < barBeats.size) min(barBeats[barIdx], noteEnd) else noteEnd
                // Compound 6/8 dotted-quarter + quarter split at start of bar.
                if (cursor - barStart <= 0.02 && (segEnd - cursor) in 2.35..2.65) {
                    val activeTs = sortedChanges.lastOrNull { it.beat <= cursor + 1e-6 }?.timeSignature
                        ?: score.timeSignature
                    if (activeTs.numerator == 6 && activeTs.denominator == 8) {
                        segEnd = barStart + 1.5
                    }
                }
                if (segEnd <= cursor + 1e-4) segEnd = noteEnd
                val isContinuation = cursor > note.startBeat + 1e-6
                val anchor = if (!isContinuation) rolledAnchors[note.id] else null
                rawSegs.add(
                    MutableSegment(
                        note = note,
                        beat = anchor ?: cursor,
                        endBeat = segEnd,
                        diatonicStep = step,
                        isContinuation = isContinuation,
                        isRolled = anchor != null,
                        measureNumber = barIdx,
                    )
                )
                cursor = segEnd
            }
        }

        rawSegs.sortWith(
            compareBy<MutableSegment> { it.beat }
                .thenBy { if (it.note.hand == SheetHand.LEFT) 0 else 1 }
                .thenBy { it.diatonicStep }
        )

        // Resolve per-measure accidentals in chronological order.
        for (seg in rawSegs) {
            val mem = measureAccMemory.getOrPut(seg.measureNumber) { HashMap() }
            seg.accidentalGlyph = resolveAccidentalGlyph(
                note = seg.note,
                diatonicStep = seg.diatonicStep,
                isContinuation = seg.isContinuation,
                keySignature = keySig,
                keyMap = keyMap,
                measureMemory = mem,
            )
        }

        // Group same-beat same-hand chords: stem direction, 2nd-interval displacement, 2D accidental packing.
        var start = 0
        while (start < rawSegs.size) {
            val first = rawSegs[start]
            var end = start + 1
            while (end < rawSegs.size &&
                abs(rawSegs[end].beat - first.beat) < 1e-6 &&
                rawSegs[end].note.hand == first.note.hand
            ) {
                end++
            }
            val count = end - start
            val centerStep = if (first.note.hand == SheetHand.RIGHT) 34 else 22
            var stepSum = 0
            var minEnd = Double.POSITIVE_INFINITY
            for (i in start until end) {
                stepSum += rawSegs[i].diatonicStep
                minEnd = min(minEnd, rawSegs[i].endBeat)
            }
            val stemUp = stepSum < centerStep * count
            val chordDuration = max(0.05, minEnd - first.beat)
            val durSpec = classifyDuration(chordDuration)

            // Second-interval notehead displacement (collision avoidance).
            if (stemUp) {
                for (i in start + 1 until end) {
                    if (abs(rawSegs[i].diatonicStep - rawSegs[i - 1].diatonicStep) == 1 &&
                        rawSegs[i - 1].headOffsetLines == 0f
                    ) {
                        rawSegs[i].headOffsetLines = 0.96f
                    }
                }
            } else {
                for (i in end - 2 downTo start) {
                    if (abs(rawSegs[i + 1].diatonicStep - rawSegs[i].diatonicStep) == 1 &&
                        rawSegs[i + 1].headOffsetLines == 0f
                    ) {
                        rawSegs[i].headOffsetLines = -0.96f
                    }
                }
            }

            // Greedy multi-column 2D accidental packing (top-to-bottom).
            val minHead = (start until end).minOf { rawSegs[it].headOffsetLines }.coerceAtMost(0f)
            val accCols = ArrayList<MutableList<IntRange>>()
            for (i in end - 1 downTo start) {
                if (rawSegs[i].accidentalGlyph == null) continue
                val s = rawSegs[i].diatonicStep
                val range = (s - 1)..(s + 1)
                var chosen = 0
                while (chosen < accCols.size) {
                    val overlaps = accCols[chosen].any { max(it.first, range.first) <= min(it.last, range.last) }
                    if (!overlaps) break
                    chosen++
                }
                if (chosen == accCols.size) accCols.add(ArrayList())
                accCols[chosen].add(range)
                rawSegs[i].accidentalOffsetLines = minHead - 1.18f - chosen * 0.92f
            }

            for (i in start until end) {
                rawSegs[i].chordStart = start
                rawSegs[i].chordEnd = end
                rawSegs[i].stemUp = stemUp
                rawSegs[i].chordDuration = chordDuration
                rawSegs[i].durationSpec = durSpec
            }
            start = end
        }

        // Ties and cross-hand arcs.
        val continuations = HashMap<String, Int>()
        var lastCrossIdx: Int? = null
        for (i in rawSegs.indices.reversed()) {
            val seg = rawSegs[i]
            seg.nextTieIndex = continuations.remove(seg.note.id)
            if (seg.isContinuation) {
                continuations[seg.note.id] = i
            } else if (seg.note.isCrossover) {
                val prevCross = lastCrossIdx
                if (prevCross != null &&
                    rawSegs[prevCross].note.hand != seg.note.hand &&
                    rawSegs[prevCross].beat - seg.beat <= 1.6
                ) {
                    seg.nextCrossIndex = prevCross
                }
                lastCrossIdx = i
            }
        }

        // Tie direction per engraving rule.
        for (i in rawSegs.indices) {
            val seg = rawSegs[i]
            val chordSize = seg.chordEnd - seg.chordStart
            seg.tieDirection = when {
                chordSize <= 1 -> {
                    if (seg.note.hand == SheetHand.LEFT || seg.diatonicStep >= 34 || !seg.stemUp) -1f else 1f
                }
                i == seg.chordStart -> 1f
                i + 1 == seg.chordEnd -> -1f
                else -> {
                    val above = rawSegs[i + 1].diatonicStep - seg.diatonicStep
                    val below = seg.diatonicStep - rawSegs[i - 1].diatonicStep
                    when {
                        above > below -> -1f
                        below > above -> 1f
                        2 * (i - seg.chordStart) >= chordSize -> -1f
                        else -> 1f
                    }
                }
            }
        }

        val shiftMarkerIds = score.markers
            .filter { it.kind == SheetMarkerKind.HAND_SHIFT }
            .map { it.id }
            .toSet()
        val shiftMarkerBeats = score.markers
            .filter { it.kind == SheetMarkerKind.HAND_SHIFT }
            .map { it.beat }

        val segments = rawSegs.map { s ->
            val noteIsShifted = s.note.isShifted ||
                s.note.id in shiftMarkerIds ||
                shiftMarkerBeats.any { abs(it - s.note.startBeat) <= 0.03 }
            val resolvedNote = if (noteIsShifted && !s.note.isShifted) {
                s.note.copy(isShifted = true)
            } else {
                s.note
            }
            SheetEngravedSegment(
                note = resolvedNote,
                beat = s.beat,
                endBeat = s.endBeat,
                diatonicStep = s.diatonicStep,
                accidentalGlyph = s.accidentalGlyph,
                isContinuation = s.isContinuation,
                isRolled = s.isRolled,
                chordStart = s.chordStart,
                chordEnd = s.chordEnd,
                stemUp = s.stemUp,
                chordDuration = s.chordDuration,
                durationSpec = s.durationSpec,
                headOffsetLines = s.headOffsetLines,
                accidentalOffsetLines = s.accidentalOffsetLines,
                nextTieIndex = s.nextTieIndex,
                nextCrossIndex = s.nextCrossIndex,
                tieDirection = s.tieDirection,
                ledgerLines = computeLedgerLines(s.diatonicStep, s.note.hand),
            )
        }

        val segStartBeats = DoubleArray(segments.size) { segments[it].beat }
        var maxSegDur = 0.0
        for (seg in segments) {
            maxSegDur = max(maxSegDur, seg.endBeat - seg.beat)
        }

        // Beam grouping (consecutive eighth / 16th notes per hand per beam unit within a measure).
        val beamBuckets = LinkedHashMap<String, MutableList<Int>>()
        for (idx in segments.indices) {
            val seg = segments[idx]
            if (idx != seg.chordStart) continue
            if (seg.chordDuration > 0.6) continue
            val mIdx = max(0, lowerBound(barBeats, seg.beat + 1e-6) - 1)
            val m = measures.getOrNull(mIdx)
            val unit = m?.timeSignature?.beamUnitBeats ?: score.timeSignature.beamUnitBeats
            val mStart = m?.startBeat ?: 0.0
            val bucketIdx = floor((seg.beat - mStart) / unit + 1e-4).toInt()
            val key = "${seg.note.hand.name}|$mIdx|$bucketIdx"
            beamBuckets.getOrPut(key) { ArrayList() }.add(idx)
        }

        val beams = ArrayList<SheetBeamGroup>()
        for (indices in beamBuckets.values) {
            if (indices.size < 2) continue
            val reps = ArrayList<Int>()
            var lastBeat = -999.0
            for (idx in indices) {
                val b = segStartBeats[idx]
                if (b - lastBeat > 0.06) {
                    reps.add(idx)
                    lastBeat = b
                }
            }
            if (reps.size < 2) continue
            val hand = segments[reps[0]].note.hand
            var stepSum = 0
            var minStep = Int.MAX_VALUE
            var maxStep = Int.MIN_VALUE
            var allSixteenth = true
            val flags = ArrayList<Int>(reps.size)
            for (rep in reps) {
                val seg = segments[rep]
                val low = seg.diatonicStep
                val high = segments[seg.chordEnd - 1].diatonicStep
                stepSum += (low + high) / 2
                minStep = min(minStep, low)
                maxStep = max(maxStep, high)
                val f = seg.durationSpec.flags.coerceAtLeast(1)
                flags.add(f)
                if (f < 2) allSixteenth = false
            }
            val center = if (hand == SheetHand.RIGHT) 34.0 else 22.0
            val stemUp = (stepSum.toDouble() / reps.size) < center
            beams.add(
                SheetBeamGroup(
                    hand = hand,
                    representativeIndices = reps,
                    firstStartBeat = segStartBeats[reps.first()],
                    lastStartBeat = segStartBeats[reps.last()],
                    minDiatonicStep = minStep,
                    maxDiatonicStep = maxStep,
                    stemUp = stemUp,
                    isSixteenth = allSixteenth,
                    flagsByMember = flags,
                )
            )
        }

        beams.sortWith(
            compareBy<SheetBeamGroup> { it.firstStartBeat }
                .thenBy { it.hand.ordinal }
                .thenBy { it.lastStartBeat }
        )

        val segBeamIdx = IntArray(segments.size) { -1 }
        val beamFirstBeats = DoubleArray(beams.size)
        var maxBeamSpan = 0.0
        for ((bIdx, beam) in beams.withIndex()) {
            beamFirstBeats[bIdx] = beam.firstStartBeat
            maxBeamSpan = max(maxBeamSpan, max(0.0, beam.lastStartBeat - beam.firstStartBeat))
            for (rep in beam.representativeIndices) {
                segBeamIdx[rep] = bIdx
            }
        }

        val rests = computeRestSymbols(measures, segments)
        val restStartBeats = DoubleArray(rests.size) { rests[it].startBeat }

        val pedals = score.pedalSpans
            .filter { it.endBeat > it.startBeat + 0.02 }
            .sortedBy { it.startBeat }
        val pedalStartBeats = DoubleArray(pedals.size) { pedals[it].startBeat }
        var maxPedalDur = 0.0
        for (p in pedals) maxPedalDur = max(maxPedalDur, p.endBeat - p.startBeat)

        val dynamics = score.dynamics.sortedBy { it.beat }
        val dynamicBeats = DoubleArray(dynamics.size) { dynamics[it].beat }

        val chords = buildChordAnnotations(score, segments)
        val chordBeats = DoubleArray(chords.size) { chords[it].beat }

        val rightHigh = segments.filter { it.note.hand == SheetHand.RIGHT }.maxOfOrNull { it.diatonicStep } ?: 38
        val leftLow = segments.filter { it.note.hand == SheetHand.LEFT }.minOfOrNull { it.diatonicStep } ?: 18
        val trebleExt = max(0, rightHigh - 38) / 2f
        val bassExt = max(0, 18 - leftLow) / 2f

        val hasLeftShift = segments.any { it.note.hand == SheetHand.LEFT && it.note.isShifted } ||
            score.markers.any { it.kind == SheetMarkerKind.HAND_SHIFT && it.hand == SheetHand.LEFT }
        val hasRightShift = segments.any { it.note.hand == SheetHand.RIGHT && it.note.isShifted } ||
            score.markers.any { it.kind == SheetMarkerKind.HAND_SHIFT && it.hand == SheetHand.RIGHT }
        val hasLeftCross = segments.any { it.note.hand == SheetHand.LEFT && it.note.isCrossover } ||
            score.markers.any { it.kind == SheetMarkerKind.CROSS_HAND && it.hand == SheetHand.LEFT }
        val hasRightCross = segments.any { it.note.hand == SheetHand.RIGHT && it.note.isCrossover } ||
            score.markers.any { it.kind == SheetMarkerKind.CROSS_HAND && it.hand == SheetHand.RIGHT }

        return SheetEngravingLayout(
            score = score,
            handMode = handMode,
            segments = segments,
            segmentStartBeats = segStartBeats,
            segmentBeamIndices = segBeamIdx,
            maxSegmentDuration = maxSegDur,
            beams = beams,
            beamFirstBeats = beamFirstBeats,
            maxBeamSpanBeats = maxBeamSpan,
            rests = rests,
            restStartBeats = restStartBeats,
            keySignatureGlyphs = keySignatureGlyphs(keySig),
            measures = measures,
            measureBarBeats = barBeats,
            measureBarNumbers = barNumbers,
            pedalSpans = pedals,
            pedalStartBeats = pedalStartBeats,
            maxPedalDuration = maxPedalDur,
            dynamics = dynamics,
            dynamicBeats = dynamicBeats,
            chords = chords,
            chordBeats = chordBeats,
            timeSignatureChanges = sortedChanges,
            trebleExtensionLines = trebleExt,
            bassExtensionLines = bassExt,
            hasLeftShift = hasLeftShift,
            hasRightShift = hasRightShift,
            hasLeftCross = hasLeftCross,
            hasRightCross = hasRightCross,
            totalBeats = totalBeats,
        )
    }

    private fun buildMeasures(
        score: SheetScoreData,
        sortedChanges: List<SheetTimeSignatureChange>,
        totalBeats: Double,
    ): List<SheetMeasureLayout> {
        if (score.measures.isNotEmpty()) {
            return score.measures.sortedBy { it.startBeat }.map {
                SheetMeasureLayout(
                    number = it.number,
                    startBeat = it.startBeat,
                    endBeat = it.endBeat,
                    timeSignature = it.timeSignature,
                )
            }
        }
        val list = ArrayList<SheetMeasureLayout>()
        val pickup = score.pickupBeats.coerceIn(0.0, totalBeats)
        var beat = pickup
        var changeIdx = 0
        var activeTs = score.timeSignature
        var number = 1
        while (beat < totalBeats - 1e-6) {
            while (changeIdx < sortedChanges.size && sortedChanges[changeIdx].beat <= beat + 1e-6) {
                activeTs = sortedChanges[changeIdx].timeSignature
                changeIdx++
            }
            val barLen = max(0.25, activeTs.beatsPerMeasure)
            val nextChange = if (changeIdx < sortedChanges.size) sortedChanges[changeIdx].beat else totalBeats
            val end = min(totalBeats, min(beat + barLen, nextChange))
            list.add(SheetMeasureLayout(number++, beat, end, activeTs))
            beat = end
        }
        return list
    }

    private fun detectRolledAnchors(
        sortedNotes: List<SheetNoteItem>,
        barBeats: DoubleArray,
    ): Map<String, Double> {
        val anchors = HashMap<String, Double>()
        for (hand in SheetHand.entries) {
            val handNotes = sortedNotes.filter { it.hand == hand }
            var i = 0
            while (i < handNotes.size) {
                var j = i + 1
                var minStart = handNotes[i].startBeat
                var maxStart = handNotes[i].startBeat
                var minEnd = handNotes[i].endBeat
                var maxEnd = handNotes[i].endBeat
                while (j < handNotes.size && handNotes[j].startBeat - handNotes[j - 1].startBeat in 0.015..0.095 &&
                    handNotes[j].startBeat - minStart <= 0.28
                ) {
                    maxStart = max(maxStart, handNotes[j].startBeat)
                    minEnd = min(minEnd, handNotes[j].endBeat)
                    maxEnd = max(maxEnd, handNotes[j].endBeat)
                    j++
                }
                if (j - i >= 2 && maxStart - minStart > 0.025 && maxEnd - minEnd <= 0.35 + 1e-6) {
                    val firstBar = lowerBound(barBeats, minStart + 1e-6)
                    val lastBar = lowerBound(barBeats, maxStart + 1e-6)
                    if (firstBar == lastBar) {
                        for (k in i until j) anchors[handNotes[k].id] = minStart
                    }
                }
                i = j
            }
        }
        return anchors
    }

    private fun buildChordAnnotations(
        score: SheetScoreData,
        segments: List<SheetEngravedSegment>,
    ): List<SheetChordAnnotation> {
        val collected = ArrayList<SheetChordAnnotation>()
        for (c in score.chords) {
            if (c.symbol.isNotBlank()) collected.add(SheetChordAnnotation(c.beat, c.symbol.trim()))
        }
        for (m in score.measures) {
            val sym = m.chordSymbol?.trim()
            if (!sym.isNullOrEmpty()) collected.add(SheetChordAnnotation(m.startBeat, sym))
        }
        for (mk in score.markers) {
            if (mk.kind == SheetMarkerKind.CHORD && mk.label.isNotBlank()) {
                collected.add(SheetChordAnnotation(mk.beat, mk.label.trim()))
            }
        }
        // Group explicit per-note chord symbols or auto-detect from >= 3 simultaneous attacks.
        val grouped = segments
            .filter { !it.isContinuation }
            .groupBy { floor(it.beat * 8.0 + 0.5) / 8.0 }

        for ((beat, group) in grouped) {
            val explicit = group.firstNotNullOfOrNull { it.note.chordSymbol?.trim()?.takeIf(String::isNotEmpty) }
            if (explicit != null) {
                collected.add(SheetChordAnnotation(beat, explicit))
            } else if (collected.none { abs(it.beat - beat) <= 0.25 } && group.size >= 3) {
                val detected = SheetChordDetector.detect(group.map { it.note.midi }, score.keySignature)
                if (detected != null) collected.add(SheetChordAnnotation(beat, detected))
            }
        }

        // Deduplicate closely spaced identical or overlapping chord symbols.
        collected.sortBy { it.beat }
        val result = ArrayList<SheetChordAnnotation>()
        for (ann in collected) {
            val prev = result.lastOrNull()
            if (prev == null) {
                result.add(ann)
            } else if (abs(ann.beat - prev.beat) < 0.4) {
                // Keep first explicit symbol in the same beat window.
                continue
            } else if (prev.symbol == ann.symbol && ann.beat - prev.beat < 1.5) {
                continue
            } else {
                result.add(ann)
            }
        }
        return result
    }

    /**
     * Computes clean per-hand rest symbols covering empty beat intervals inside each measure.
     */
    fun computeRestSymbols(
        measures: List<SheetMeasureLayout>,
        segments: List<SheetEngravedSegment>,
    ): List<SheetRestSymbol> {
        if (measures.isEmpty()) return emptyList()
        val rests = ArrayList<SheetRestSymbol>()
        for (hand in SheetHand.entries) {
            val step = if (hand == SheetHand.RIGHT) 34 else 22
            val handSpans = segments
                .filter { it.note.hand == hand }
                .map { it.beat to it.endBeat }
                .sortedBy { it.first }
            var cursorHint = 0
            for (m in measures) {
                val mStart = m.startBeat
                val mEnd = m.endBeat
                if (mEnd - mStart < 0.25) continue
                while (cursorHint < handSpans.size && handSpans[cursorHint].second <= mStart + 0.01) {
                    cursorHint++
                }
                val merged = ArrayList<Pair<Double, Double>>()
                var scan = cursorHint
                while (scan < handSpans.size && handSpans[scan].first < mEnd - 0.01) {
                    val s = max(mStart, handSpans[scan].first)
                    val e = min(mEnd, handSpans[scan].second)
                    if (e > s + 0.01) {
                        val last = merged.lastOrNull()
                        if (last != null && s <= last.second + 0.02) {
                            merged[merged.lastIndex] = last.first to max(last.second, e)
                        } else {
                            merged.add(s to e)
                        }
                    }
                    scan++
                }

                if (merged.isEmpty()) {
                    rests.add(SheetRestSymbol(hand, m.number, mStart, mEnd - mStart, SheetRestKind.WHOLE, step))
                    continue
                }

                var pos = mStart
                for ((s, e) in merged) {
                    emitRestsForGap(rests, hand, m.number, pos, s, step)
                    pos = max(pos, e)
                }
                emitRestsForGap(rests, hand, m.number, pos, mEnd, step)
            }
        }
        rests.sortWith(compareBy<SheetRestSymbol> { it.startBeat }.thenBy { it.hand.ordinal })
        return rests
    }

    private fun emitRestsForGap(
        out: MutableList<SheetRestSymbol>,
        hand: SheetHand,
        measureNumber: Int,
        start: Double,
        end: Double,
        diatonicStep: Int,
    ) {
        var cursor = start
        var remaining = end - start
        while (remaining >= 0.24) {
            val (kind, dur) = when {
                remaining >= 3.8 -> SheetRestKind.WHOLE to 4.0
                remaining >= 1.9 -> SheetRestKind.HALF to 2.0
                remaining >= 0.9 -> SheetRestKind.QUARTER to 1.0
                remaining >= 0.45 -> SheetRestKind.EIGHTH to 0.5
                else -> SheetRestKind.SIXTEENTH to 0.25
            }
            val actual = min(dur, remaining)
            out.add(SheetRestSymbol(hand, measureNumber, cursor, actual, kind, diatonicStep))
            cursor += actual
            remaining = end - cursor
        }
    }

    private class MutableSegment(
        val note: SheetNoteItem,
        val beat: Double,
        val endBeat: Double,
        val diatonicStep: Int,
        val isContinuation: Boolean,
        val isRolled: Boolean,
        val measureNumber: Int,
        var accidentalGlyph: String? = null,
        var chordStart: Int = 0,
        var chordEnd: Int = 1,
        var stemUp: Boolean = true,
        var chordDuration: Double = 1.0,
        var durationSpec: SheetDurationSpec = SheetDurationSpec(false, false, true, false, 0),
        var headOffsetLines: Float = 0f,
        var accidentalOffsetLines: Float = -1.2f,
        var nextTieIndex: Int? = null,
        var nextCrossIndex: Int? = null,
        var tieDirection: Float = -1f,
    )
}
