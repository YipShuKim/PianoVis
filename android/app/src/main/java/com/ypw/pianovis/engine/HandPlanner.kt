package com.ypw.pianovis.engine

import com.ypw.pianovis.model.Hand
import com.ypw.pianovis.model.HandPoseFrame
import com.ypw.pianovis.model.HandPositionShift
import com.ypw.pianovis.model.HandPracticeMode
import com.ypw.pianovis.model.MusicTheory
import com.ypw.pianovis.model.NoteEvent
import com.ypw.pianovis.model.PedalEvent
import com.ypw.pianovis.model.PianoScore
import com.ypw.pianovis.model.PlannedContact
import com.ypw.pianovis.model.PlannedHandPose
import com.ypw.pianovis.model.SongDefinition
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/**
 * Full planned hand & fingering solution for a score, exposing pose sampling,
 * per-note finger assignments, position-shift markers, and cross-hand markers.
 */
class HandPlan(
    val leftPoses: List<PlannedHandPose>,
    val rightPoses: List<PlannedHandPose>,
    val displayNotes: List<NoteEvent>,
    val shifts: HandPositionShift.Result,
    val crossHandNoteIds: Set<String>,
    val bpm: Double = 120.0,
) {
    private val fingerById: Map<String, Int> = HashMap<String, Int>(displayNotes.size).apply {
        for (n in displayNotes) put(n.id, n.finger)
    }

    fun fingerForNote(noteId: String): Int? = fingerById[noteId]

    fun sampleFrame(timeSec: Double, bpmOverride: Double = bpm): HandPoseFrame {
        val safeBpm = if (bpmOverride.isFinite() && bpmOverride > 0.0) bpmOverride else 120.0
        val beat = max(0.0, timeSec) * safeBpm / 60.0
        return sampleFrameAtBeat(beat = beat, timeSec = timeSec, bpmOverride = safeBpm)
    }

    fun sampleFrameAtBeat(
        beat: Double,
        timeSec: Double = max(0.0, beat) * 60.0 / max(1.0, bpm),
        bpmOverride: Double = bpm,
    ): HandPoseFrame {
        val left = sampleHandState(leftPoses, beat, Hand.LEFT)
        val right = sampleHandState(rightPoses, beat, Hand.RIGHT)

        var leftX = left.x
        var rightX = right.x
        // Enforce non-overlapping palms horizontally when both hands approach the same register.
        val minSep = HandPlanner.MIN_PALM_SEPARATION_X
        if (rightX - leftX < minSep) {
            val mid = (leftX + rightX) * 0.5f
            leftX = mid - minSep * 0.5f
            rightX = mid + minSep * 0.5f
        }

        val leftMaxMidi = left.activeFingers.keys.maxOrNull()
        val rightMinMidi = right.activeFingers.keys.minOrNull()
        val isCrossHand = leftMaxMidi != null && rightMinMidi != null && leftMaxMidi > rightMinMidi

        val shiftWindowBeats = max(0.25, 0.30 * max(20.0, bpmOverride) / 60.0)
        return HandPoseFrame(
            beat = beat,
            timeSec = timeSec,
            leftPose = left.pose,
            rightPose = right.pose,
            leftX = leftX,
            rightX = rightX,
            leftBlackShift = left.blackShift,
            rightBlackShift = right.blackShift,
            leftIsPedalRelaxed = left.pedalRelaxed,
            rightIsPedalRelaxed = right.pedalRelaxed,
            activeLeftFingers = left.activeFingers,
            activeRightFingers = right.activeFingers,
            isCrossHand = isCrossHand,
            isShiftingLeft = left.isShifting(beat, shiftWindowBeats),
            isShiftingRight = right.isShifting(beat, shiftWindowBeats),
        )
    }

    private data class HandSample(
        val pose: PlannedHandPose?,
        val nextPose: PlannedHandPose?,
        val x: Float,
        val blackShift: Float,
        val pedalRelaxed: Boolean,
        val activeFingers: Map<Int, Int>,
    ) {
        fun isShifting(beat: Double, windowBeats: Double): Boolean {
            val cur = pose ?: return false
            val nxt = nextPose ?: return false
            val dist = abs(nxt.x - cur.x) / MusicTheory.WHITE_KEY_PITCH
            return dist >= 2.5f && nxt.beat - beat in 0.0..windowBeats
        }
    }

    private fun sampleHandState(poses: List<PlannedHandPose>, beat: Double, hand: Hand): HandSample {
        if (poses.isEmpty()) {
            val restX = if (hand == Hand.LEFT) -3.2f * MusicTheory.WHITE_KEY_PITCH else 3.2f * MusicTheory.WHITE_KEY_PITCH
            return HandSample(null, null, restX, 0f, false, emptyMap())
        }
        val idx = upperBound(poses, beat) - 1
        if (idx < 0) {
            val first = poses[0]
            return HandSample(null, first, first.x, first.blackShift, false, emptyMap())
        }
        val cur = poses[idx]
        val next = poses.getOrNull(idx + 1)

        var x = cur.x
        var blackShift = cur.blackShift
        if (next != null) {
            val leadIn = max(0.08, min(0.55, cur.travel.takeIf { it > 0.0 } ?: (next.beat - cur.beat) * 0.45))
            val moveStart = max(cur.beat, next.beat - leadIn)
            if (beat > moveStart && next.beat > moveStart + HandReach.BEAT_EPS) {
                val t = HandPlanner.smoothstep(beat, moveStart, next.beat).toFloat()
                x = cur.x + (next.x - cur.x) * t
                blackShift = cur.blackShift + (next.blackShift - cur.blackShift) * t
            }
        }

        val activeFingers = HashMap<Int, Int>(cur.notes.size)
        var anyHeld = false
        for (c in cur.notes) {
            if (beat >= c.startBeat - HandReach.BEAT_EPS && beat < c.release + HandReach.BEAT_EPS) {
                activeFingers[c.midi] = c.finger
                anyHeld = true
            }
        }
        val pedalRelaxed = cur.pedalRelaxed && !anyHeld
        return HandSample(cur, next, x, blackShift, pedalRelaxed, activeFingers)
    }

    private fun upperBound(poses: List<PlannedHandPose>, beat: Double): Int {
        var lo = 0
        var hi = poses.size
        while (lo < hi) {
            val mid = (lo + hi) ushr 1
            if (poses[mid].beat <= beat + HandReach.BEAT_EPS) lo = mid + 1 else hi = mid
        }
        return lo
    }
}

/**
 * Score-level fingering and hand trajectory planner ported from iOS `TranslucentHands3DNode.swift`.
 * Handles 1–5 finger DP assignment, thumb-under crossings, wide chords, pedal-relaxed holds,
 * leap pre-shift detection, and zero hand overlap.
 */
object HandPlanner {
    val REACH_MIN = floatArrayOf(0f, -3.55f, -1.55f, -0.65f, 0.35f, 1.35f)
    val REACH_MAX = floatArrayOf(0f, -0.85f, 0.15f, 1.05f, 2.15f, 3.15f)
    val MIN_PALM_SEPARATION_X: Float = MusicTheory.WHITE_KEY_PITCH * 4.2f
    private const val MAX_PLAN_CACHE_ENTRIES = 48

    private val leftFingerings: List<List<IntArray>> = buildFingeringsByCount(Hand.LEFT)
    private val rightFingerings: List<List<IntArray>> = buildFingeringsByCount(Hand.RIGHT)

    private data class PlanCacheKey(val songId: String, val mode: HandPracticeMode)

    private val cacheLock = Any()
    private val planCache = LinkedHashMap<PlanCacheKey, HandPlan>(16, 0.75f, true)

    private fun buildFingeringsByCount(hand: Hand): List<List<IntArray>> {
        val groups = List(6) { mutableListOf<IntArray>() }
        for (mask in 1 until 32) {
            val fingers = mutableListOf<Int>()
            for (f in 1..5) {
                if ((mask and (1 shl (f - 1))) != 0) fingers.add(f)
            }
            if (hand == Hand.LEFT) fingers.reverse()
            groups[fingers.size].add(fingers.toIntArray())
        }
        return groups
    }

    fun smoothstep(x: Double, minEdge: Double, maxEdge: Double): Double {
        if (x <= minEdge) return 0.0
        if (x >= maxEdge) return 1.0
        val t = (x - minEdge) / (maxEdge - minEdge)
        return t * t * (3.0 - 2.0 * t)
    }

    fun smoothstepFloat(x: Float, minEdge: Float, maxEdge: Float): Float {
        if (x <= minEdge) return 0f
        if (x >= maxEdge) return 1f
        val t = (x - minEdge) / (maxEdge - minEdge)
        return t * t * (3f - 2f * t)
    }

    fun planScore(
        score: PianoScore,
        bpm: Double = 120.0,
        mode: HandPracticeMode = HandPracticeMode.BOTH,
        songId: String = "",
    ): HandPlan = computePlannedHands(
        songId = songId,
        bpm = bpm,
        allNotes = score.notes,
        pedalEvents = score.pedalEvents,
        mode = mode,
    )

    fun plannedHands(song: SongDefinition, mode: HandPracticeMode = HandPracticeMode.BOTH): HandPlan {
        val key = PlanCacheKey(song.id, mode)
        synchronized(cacheLock) {
            planCache[key]?.let { return it }
        }
        val plan = computePlannedHands(
            songId = song.id,
            bpm = song.meta.bpm,
            allNotes = song.notes,
            pedalEvents = song.pedalEvents,
            mode = mode,
        )
        synchronized(cacheLock) {
            planCache[key] = plan
            while (planCache.size > MAX_PLAN_CACHE_ENTRIES) {
                val it = planCache.entries.iterator()
                if (it.hasNext()) {
                    it.next()
                    it.remove()
                }
            }
        }
        return plan
    }

    fun clearCache() {
        synchronized(cacheLock) { planCache.clear() }
    }

    fun computePlannedHands(
        songId: String,
        bpm: Double,
        allNotes: List<NoteEvent>,
        pedalEvents: List<PedalEvent>,
        mode: HandPracticeMode = HandPracticeMode.BOTH,
    ): HandPlan {
        val filtered = when (mode) {
            HandPracticeMode.BOTH -> allNotes
            HandPracticeMode.LEFT -> allNotes.filter { it.hand == Hand.LEFT }
            HandPracticeMode.RIGHT -> allNotes.filter { it.hand == Hand.RIGHT }
        }.sortedWith(compareBy<NoteEvent> { it.startBeat }.thenBy { it.midi })

        val beatSet = HashSet<Double>(filtered.size * 2)
        for (n in filtered) {
            beatSet.add(n.startBeat)
            beatSet.add(n.endBeat)
        }
        val sortedBeats = beatSet.sorted()

        val leftPoses = mutableListOf<PlannedHandPose>()
        val rightPoses = mutableListOf<PlannedHandPose>()
        val resolvedLeft = mutableListOf<NoteEvent>()
        val resolvedRight = mutableListOf<NoteEvent>()
        val active = mutableListOf<NoteEvent>()
        val keptActive = HashSet<String>()
        val rescuedHandById = HashMap<String, Hand>()
        val effectiveActive = mutableListOf<NoteEvent>()

        var cursor = 0
        var pedalIdx = 0
        var lastBeat = Double.NEGATIVE_INFINITY

        for (beat in sortedBeats) {
            if (beat - lastBeat <= HandReach.BEAT_EPS) continue
            lastBeat = beat
            while (pedalIdx < pedalEvents.size && pedalEvents[pedalIdx].endBeat <= beat) pedalIdx++
            val first = cursor
            while (cursor < filtered.size && filtered[cursor].startBeat <= beat + 1e-6) {
                active.add(filtered[cursor])
                cursor++
            }
            active.removeAll { n ->
                val done = n.endBeat <= beat + 1e-6
                if (done) rescuedHandById.remove(n.id)
                done
            }
            if (mode == HandPracticeMode.BOTH && first < cursor) {
                val last = if (filtered[first].hand == Hand.LEFT) rightPoses.lastOrNull() else leftPoses.lastOrNull()
                HandReach.keepShortRepeat(beat, filtered, first, cursor, active, last, rescuedHandById)
            }
            effectiveActive.clear()
            for (n in active) {
                val overrideHand = rescuedHandById[n.id]
                effectiveActive.add(if (overrideHand != null && overrideHand != n.hand) n.withHand(overrideHand) else n)
            }
            val curPedal = pedalEvents.getOrNull(pedalIdx)
            val pedalCovers: ((NoteEvent) -> Boolean)? = if (curPedal != null && curPedal.startBeat <= beat) {
                val lift = curPedal.endBeat
                { held ->
                    if (held.endBeat <= lift + HandReach.BEAT_EPS) {
                        true
                    } else {
                        var covered = false
                        for (j in cursor until filtered.size) {
                            val n = filtered[j]
                            if (n.startBeat >= lift - HandReach.BEAT_EPS) break
                            if (n.hand == held.hand && (n.midi == held.midi || abs(n.midi - held.midi) > 12)) {
                                covered = true
                                break
                            }
                        }
                        covered
                    }
                }
            } else {
                null
            }

            HandReach.resolvePhysicalTwoHandNotes(effectiveActive, resolvedLeft, resolvedRight, pedalCovers)
            if (mode == HandPracticeMode.LEFT) resolvedRight.clear()
            if (mode == HandPracticeMode.RIGHT) resolvedLeft.clear()

            keptActive.clear()
            for (n in resolvedLeft) {
                keptActive.add(n.id)
                if (n.hand != Hand.LEFT) rescuedHandById[n.id] = Hand.LEFT
            }
            for (n in resolvedRight) {
                keptActive.add(n.id)
                if (n.hand != Hand.RIGHT) rescuedHandById[n.id] = Hand.RIGHT
            }
            active.removeAll { n ->
                val drop = n.id !in keptActive
                if (drop) rescuedHandById.remove(n.id)
                drop
            }

            addPose(leftPoses, Hand.LEFT, resolvedLeft, beat)
            addPose(rightPoses, Hand.RIGHT, resolvedRight, beat)
        }

        // DP fingering assignment + wrist X + black-key depth + leap travel window.
        planFingersDP(leftPoses, Hand.LEFT, -1, bpm)
        planFingersDP(rightPoses, Hand.RIGHT, 1, bpm)
        smoothDepth(leftPoses, bpm)
        smoothDepth(rightPoses, bpm)
        relaxPedalledHolds(leftPoses, bpm, pedalEvents)
        relaxPedalledHolds(rightPoses, bpm, pedalEvents)

        val attacks = HashMap<String, Int>(allNotes.size)
        val assignedHands = HashMap<String, Hand>(allNotes.size)
        val crossHandIds = HashSet<String>()

        for ((hand, poses) in listOf(Hand.LEFT to leftPoses, Hand.RIGHT to rightPoses)) {
            for (pose in poses) {
                for (note in pose.notes) {
                    if (abs(note.startBeat - pose.beat) < 1e-6) {
                        attacks[note.id] = note.finger
                        assignedHands[note.id] = hand
                    }
                    if (note.isCrossover == true || note.reassigned) {
                        crossHandIds.add(note.id)
                    }
                }
            }
        }

        val displayNotes = allNotes.map { n ->
            val f = attacks[n.id]
            val h = assignedHands[n.id] ?: n.hand
            if (f != null && (f != n.finger || h != n.hand)) {
                n.copy(hand = h, finger = f)
            } else {
                n
            }
        }

        // Mark simultaneous cross-hand overlaps (LH pitch > RH pitch).
        val activeLeft = mutableListOf<NoteEvent>()
        val activeRight = mutableListOf<NoteEvent>()
        for (n in displayNotes.sortedBy { it.startBeat }) {
            activeLeft.removeAll { it.endBeat <= n.startBeat + HandReach.BEAT_EPS }
            activeRight.removeAll { it.endBeat <= n.startBeat + HandReach.BEAT_EPS }
            if (n.hand == Hand.LEFT) {
                if (activeRight.any { it.midi < n.midi }) crossHandIds.add(n.id)
                activeLeft.add(n)
            } else {
                if (activeLeft.any { it.midi > n.midi }) crossHandIds.add(n.id)
                activeRight.add(n)
            }
        }

        val shifts = HandPositionShift.detect(displayNotes, mode)
        return HandPlan(
            leftPoses = leftPoses,
            rightPoses = rightPoses,
            displayNotes = displayNotes,
            shifts = shifts,
            crossHandNoteIds = crossHandIds,
            bpm = bpm,
        )
    }

    private fun addPose(
        poses: MutableList<PlannedHandPose>,
        hand: Hand,
        notes: List<NoteEvent>,
        beat: Double,
    ) {
        if (poses.isNotEmpty()) {
            val lastIdx = poses.lastIndex
            val last = poses[lastIdx]
            val updatedPrev = last.notes.map { existing ->
                if (notes.none { it.id == existing.id }) {
                    existing.copy(release = min(existing.release, beat))
                } else {
                    existing
                }
            }
            poses[lastIdx] = last.copy(notes = updatedPrev)
            val allRetained = notes.all { note ->
                updatedPrev.any { it.id == note.id && it.release > beat + 1e-6 }
            }
            if (allRetained) return
        }
        if (notes.isEmpty()) return
        val contacts = notes.map { PlannedContact.fromNote(it, hand = hand, release = it.endBeat) }
        poses.add(PlannedHandPose(beat = beat, notes = contacts))
    }

    private data class CandidateState(
        val fingers: IntArray,
        val wristX: Float,
        val cost: Double,
        val prevIdx: Int,
    )

    private fun planFingersDP(
        poses: MutableList<PlannedHandPose>,
        hand: Hand,
        sign: Int,
        bpm: Double,
    ) {
        if (poses.isEmpty()) return
        val signF = sign.toFloat()
        val pitch = MusicTheory.WHITE_KEY_PITCH
        val bank = if (hand == Hand.RIGHT) rightFingerings else leftFingerings
        val layers = ArrayList<List<CandidateState>>(poses.size)

        for (pi in poses.indices) {
            val pose = poses[pi]
            val notes = pose.notes
            val count = notes.size.coerceIn(1, 5)
            val combos = bank[count]
            val layer = mutableListOf<CandidateState>()
            val prevLayer = if (pi > 0) layers[pi - 1] else null
            val prevPose = if (pi > 0) poses[pi - 1] else null
            val dtSec = if (prevPose != null) ((pose.beat - prevPose.beat) * 60.0 / max(20.0, bpm)).coerceAtLeast(0.02) else 1.0

            val keyPositions = FloatArray(notes.size) { MusicTheory.keyCenterX(notes[it].midi) }
            val isBlack = BooleanArray(notes.size) { MusicTheory.isBlackKey(notes[it].midi) }

            for (fingers in combos) {
                if (notes.size >= 2 && !isPlayableGrip(notes, fingers, sign)) continue
                var baseCost = 0.0
                var minWrist = Float.NEGATIVE_INFINITY
                var maxWrist = Float.POSITIVE_INFINITY
                var avgWrist = 0f

                for (k in 0 until min(notes.size, fingers.size)) {
                    val f = fingers[k]
                    val kp = signF * keyPositions[k] / pitch
                    val minR = if (f == 1 && isBlack[k]) -3.0f else REACH_MIN[f]
                    val maxR = REACH_MAX[f]
                    minWrist = max(minWrist, kp - maxR)
                    maxWrist = min(maxWrist, kp - minR)
                    avgWrist += kp - (minR + maxR) * 0.5f

                    // Prefer trusting valid stored editorial fingers.
                    if (notes[k].finger == f && f in 1..5) baseCost -= 1.8
                    // Penalize thumb/pinky on black keys in tight contexts.
                    if (isBlack[k] && f == 1) baseCost += 1.9
                    if (isBlack[k] && f == 5 && notes.size == 1) baseCost += 0.9
                }
                val wristNorm = if (minWrist <= maxWrist) {
                    (avgWrist / notes.size).coerceIn(minWrist, maxWrist)
                } else {
                    avgWrist / notes.size
                }
                val wristX = signF * wristNorm * pitch

                if (prevLayer == null || prevPose == null) {
                    layer.add(CandidateState(fingers, wristX, baseCost, -1))
                } else {
                    var bestCost = Double.POSITIVE_INFINITY
                    var bestPrev = 0
                    for (prevIdx in prevLayer.indices) {
                        val prev = prevLayer[prevIdx]
                        var trans = prev.cost + baseCost
                        val shiftWhite = abs(wristX - prev.wristX) / pitch
                        trans += shiftWhite * (if (dtSec < 0.25) 1.65 else 0.75)

                        // Preserve fingers on held/tied notes when possible.
                        for (k in 0 until min(notes.size, fingers.size)) {
                            val note = notes[k]
                            val prevMatch = prevPose.notes.indexOfFirst { it.id == note.id }
                            if (prevMatch >= 0 && prevMatch < prev.fingers.size && prev.fingers[prevMatch] != fingers[k]) {
                                trans += 12.0
                            }
                        }

                        // Stepwise single-note voicing preference (supports thumb-under crossings).
                        if (notes.size == 1 && prevPose.notes.size == 1) {
                            val prevN = prevPose.notes[0]
                            val curN = notes[0]
                            val prevF = prev.fingers[0]
                            val curF = fingers[0]
                            val dm = curN.midi - prevN.midi
                            if (dm == 0) {
                                if (prevF != curF && dtSec < 0.25) trans += 2.2
                            } else {
                                if (prevF == curF) trans += if (dtSec < 0.35) 5.5 else 1.5
                                val dir = (if (dm > 0) 1 else -1) * sign
                                val fingerDir = if (curF > prevF) 1 else if (curF < prevF) -1 else 0
                                if (fingerDir == -dir) {
                                    // Natural thumb-under / finger-over crossing when one finger is thumb.
                                    if (prevF == 1 || curF == 1) {
                                        if (abs(dm) <= 4) trans += 0.6 else trans += 2.0
                                    } else {
                                        trans += 8.5
                                    }
                                }
                                if (abs(dm) >= 10 && prevF != 1 && curF != 1 && prevF != 5 && curF != 5) {
                                    trans += 4.5
                                }
                            }
                        }

                        if (trans < bestCost) {
                            bestCost = trans
                            bestPrev = prevIdx
                        }
                    }
                    layer.add(CandidateState(fingers, wristX, bestCost, bestPrev))
                }
            }

            if (layer.isEmpty()) {
                val fallback = IntArray(notes.size) { k ->
                    val raw = notes[k].finger
                    if (raw in 1..5) raw else if (sign == 1) (k + 1).coerceAtMost(5) else (5 - k).coerceAtLeast(1)
                }
                val avgX = notes.map { MusicTheory.keyCenterX(it.midi) }.average().toFloat()
                val prevBest = prevLayer?.indices?.minByOrNull { prevLayer[it].cost } ?: -1
                layer.add(CandidateState(fallback, avgX, prevLayer?.getOrNull(prevBest)?.cost ?: 0.0, prevBest))
            }
            layers.add(layer)
        }

        // Backtrack optimal path.
        var bestIdx = layers.last().indices.minByOrNull { layers.last()[it].cost } ?: 0
        for (pi in poses.lastIndex downTo 0) {
            val state = layers[pi][bestIdx]
            val pose = poses[pi]
            val updatedNotes = pose.notes.mapIndexed { k, c ->
                val f = if (k < state.fingers.size) state.fingers[k] else c.finger
                c.copy(finger = f)
            }
            val pitch = MusicTheory.WHITE_KEY_PITCH
            val thumbNeedsBlack = updatedNotes.any { it.finger == 1 && MusicTheory.isBlackKey(it.midi) }
            val needsBlackReach = updatedNotes.any { MusicTheory.isBlackKey(it.midi) }
            val pinkyNeedsBlack = updatedNotes.any { it.finger == 5 && MusicTheory.isBlackKey(it.midi) }
            var hasInnerSemitonePair = false
            if (needsBlackReach && !thumbNeedsBlack && !pinkyNeedsBlack && updatedNotes.size >= 2) {
                for (k in 1 until updatedNotes.size) {
                    val xA = MusicTheory.keyCenterX(updatedNotes[k - 1].midi)
                    val xB = MusicTheory.keyCenterX(updatedNotes[k].midi)
                    val bA = MusicTheory.isBlackKey(updatedNotes[k - 1].midi)
                    val bB = MusicTheory.isBlackKey(updatedNotes[k].midi)
                    if (abs(xB - xA) < 0.17f && bA != bB && abs(updatedNotes[k].finger - updatedNotes[k - 1].finger) == 1) {
                        hasInnerSemitonePair = true
                        break
                    }
                }
            }
            val activeSpanX = MusicTheory.keyCenterX(updatedNotes.last().midi) - MusicTheory.keyCenterX(updatedNotes.first().midi)
            val isWideBlackChord = needsBlackReach && activeSpanX >= pitch * 4.2f
            val blackShift = when {
                thumbNeedsBlack -> -0.50f
                isWideBlackChord -> -0.24f
                hasInnerSemitonePair -> -0.04f
                needsBlackReach -> -0.18f
                else -> 0.0f
            }
            val travel = if (pi + 1 < poses.size) {
                min(0.65, (poses[pi + 1].beat - pose.beat) * 0.45)
            } else {
                0.0
            }
            poses[pi] = pose.copy(
                notes = updatedNotes,
                x = state.wristX,
                blackShift = blackShift,
                travel = travel,
            )
            bestIdx = state.prevIdx.coerceAtLeast(0)
        }
    }

    private fun isPlayableGrip(notes: List<PlannedContact>, fingers: IntArray, sign: Int): Boolean {
        if (notes.isEmpty() || fingers.size != notes.size) return false
        for (i in 1 until notes.size) {
            if ((fingers[i] - fingers[i - 1]) * sign <= 0) return false
        }
        val first = notes.first()
        val last = notes.last()
        val span = last.midi - first.midi
        val width = MusicTheory.keyCenterX(last.midi) - MusicTheory.keyCenterX(first.midi)
        val hasThumb = fingers.any { it == 1 }
        if (notes.size < 5 && ((width >= MusicTheory.WHITE_KEY_PITCH * 5f && !hasThumb) ||
                (span >= 10 && (!hasThumb || fingers.none { it == 5 })))
        ) return false
        if (notes.size == 2) {
            val lo = min(fingers[0], fingers[1])
            val hi = max(fingers[0], fingers[1])
            if (span in 2..5 && lo == 1 && hi == 5) return false
            if (span in 3..5 && lo >= 3 && hi == lo + 1) return false
            if (span >= 5 && hi == 2) return false
            if (span <= 4 && notes.indices.any { (fingers[it] == 1 || fingers[it] == 5) && MusicTheory.isBlackKey(notes[it].midi) }) {
                return false
            }
        }
        return true
    }

    /** Exact port of iOS `smoothDepth`: keeps wrist forward between adjacent black-key attacks. */
    fun smoothDepth(poses: MutableList<PlannedHandPose>, bpm: Double) {
        if (poses.size < 3) return
        val q = bpm / 60.0
        for (i in 1 until poses.lastIndex) {
            val prev = poses[i - 1]
            val cur = poses[i]
            val next = poses[i + 1]
            if (cur.notes.size != 1) continue
            val n = cur.notes[0]
            if (n.finger == 1 || MusicTheory.isBlackKey(n.midi)) continue
            if (n.finger != 5 && n.midi % 12 in listOf(2, 7, 9)) continue
            if (prev.notes.none { MusicTheory.isBlackKey(it.midi) } ||
                next.notes.none { MusicTheory.isBlackKey(it.midi) }
            ) continue
            val prevRelease = prev.notes.maxOfOrNull { it.release } ?: prev.beat
            if (cur.beat - prevRelease > 0.65 * q || next.beat - n.release > 0.65 * q) continue
            val depth = max(prev.blackShift, next.blackShift)
            poses[i] = cur.copy(blackShift = max(if (n.finger == 5) -0.24f else -0.16f, depth))
        }
    }

    /**
     * Exact port of iOS `relaxPedalledHolds`: once a chord is settled and sustain pedal carries
     * its written tail, shorten physical key hold so the hand naturally relaxes and pre-shifts.
     */
    fun relaxPedalledHolds(poses: MutableList<PlannedHandPose>, bpm: Double, pedalEvents: List<PedalEvent>) {
        if (pedalEvents.isEmpty() || poses.isEmpty()) return
        val q = (if (bpm.isFinite() && bpm > 0.0) bpm else 120.0) / 60.0
        val eps = HandReach.BEAT_EPS
        for (i in poses.indices) {
            val pose = poses[i]
            val next = poses.getOrNull(i + 1)
            val notes = pose.notes
            if (notes.none { abs(it.startBeat - pose.beat) < eps }) continue
            if (next != null && next.notes.any { n -> notes.any { it.id == n.id } }) continue
            val lastAttack = notes.maxOf { it.startBeat }
            val writtenEnd = notes.maxOf { it.endBeat }
            val availableEnd = min(notes.minOf { it.release }, next?.beat ?: Double.POSITIVE_INFINITY)
            val span = notes.last().midi - notes.first().midi
            val leap = if (next != null) abs(next.x - pose.x).toDouble() / MusicTheory.WHITE_KEY_PITCH else 0.0
            val wide = span >= 9
            val moving = leap >= 4.0
            if (next != null && notes.size == 1 && next.notes.size == 1 && !moving &&
                (notes[0].midi > 53 || abs(next.notes[0].midi - notes[0].midi) <= 4) &&
                (next.beat - writtenEnd) / q < 0.65
            ) continue
            val minAvail = if (moving) 0.7 else if (wide) 0.85 else 1.2
            if ((availableEnd - lastAttack) / q < minAvail) continue
            val v = notes.maxOf { it.velocity.coerceIn(0.0, 1.0) }
            val dwellSec = when {
                moving -> (0.32 + 0.14 * v + 0.12 / q).coerceIn(0.38, 0.60)
                wide -> (0.36 + 0.14 * v + 0.10 / q).coerceIn(0.44, 0.58)
                else -> (0.66 + 0.16 * v + 0.16 / q).coerceIn(0.78, 0.96)
            }
            val naturalRelease = max(pose.beat, lastAttack + dwellSec * q)
            val barlineClearance = min(0.16, 0.12 * q)
            val tailThreshold = if (next != null && next.beat <= writtenEnd + eps) {
                writtenEnd - barlineClearance
            } else {
                writtenEnd
            }
            val pedal = pedalEvents.firstOrNull { p ->
                val candidate = max(naturalRelease, p.startBeat + 0.04 * q)
                p.endBeat >= tailThreshold - eps &&
                    candidate <= availableEnd - 0.18 * q &&
                    candidate <= p.endBeat - 0.06 * q
            } ?: continue
            val release = max(naturalRelease, pedal.startBeat + 0.04 * q)
            val freeSec = if (next != null) (next.beat - release) / q else Double.POSITIVE_INFINITY
            val minFreeSec = if (moving) (0.24 + leap * 0.025).coerceIn(0.34, 0.60) else if (wide) 0.56 else 0.65
            if (freeSec < minFreeSec) continue
            val relaxedNotes = notes.map { it.copy(release = min(it.release, release)) }
            val travel = if (next != null && moving) {
                max(pose.travel, (pose.clearBy ?: next.beat) - release)
            } else {
                pose.travel
            }
            poses[i] = pose.copy(notes = relaxedNotes, pedalRelaxed = true, travel = travel)
        }
    }
}
