package com.ypw.pianovis.engine

import com.ypw.pianovis.model.Hand
import com.ypw.pianovis.model.NoteEvent
import com.ypw.pianovis.model.PlannedHandPose
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/**
 * Shared two-hand physical reach resolver matching iOS `HandReach` (`ScoreLoader.swift`).
 */
object HandReach {
    const val MAX_HAND_SPAN_SEMITONES: Int = 13
    const val MAX_CROSS_BEAT_SPAN_SEMITONES: Int = 10
    const val OTHER_HAND_RESCUE_MAX_SPAN: Int = 12
    const val MAX_RESCUE_GAP_SEMITONES: Int = 9
    const val MIN_RIGHT_RESCUE_MIDI: Int = 52
    const val MAX_LEFT_RESCUE_MIDI: Int = 72
    const val HAND_ANCHOR_WINDOW_BEATS: Double = 0.06
    const val ROLLED_CHORD_MAX_STEP_BEATS: Double = 0.14
    const val ROLLED_CHORD_TIGHT_STEP_BEATS: Double = 0.12
    const val ROLLED_CHORD_MAX_SPREAD_BEATS: Double = 0.30
    const val BROKEN_CHORD_MAX_STEP_BEATS: Double = 0.55
    const val BROKEN_CHORD_MAX_SPREAD_BEATS: Double = 1.6
    const val BROKEN_CHORD_MAX_SPAN_SEMITONES: Int = 12
    const val ROLLED_CHORD_MAX_END_DIFF_BEATS: Double = 0.25
    const val ROLLED_CHORD_MIN_OVERLAP_BEATS: Double = 0.20
    const val MAX_HAND_POLYPHONY: Int = 5
    const val BEAT_EPS: Double = 1e-6

    fun assignRolledVoices(notes: List<NoteEvent>): List<NoteEvent> {
        if (notes.size <= 1) return notes
        val out = notes.toMutableList()
        restoreSplitLines(out)
        restoreRolledAccompaniment(out)
        restoreSplitDyads(out)
        restoreSustainedOctaveTop(out)
        restoreArpeggioTop(out)
        restoreWideVoices(out)
        return out
    }

    private fun restoreSplitLines(notes: MutableList<NoteEvent>) {
        var lower = Int.MIN_VALUE
        var upper = Int.MAX_VALUE
        for (n in notes) {
            if (n.isCrossover == true || n.startBeat % 0.5 != 0.0 || n.durationBeats % 0.5 != 0.0) return
            if (n.hand == Hand.LEFT) lower = max(lower, n.midi) else upper = min(upper, n.midi)
            if (lower >= upper) return
        }
        if (lower == Int.MIN_VALUE || upper == Int.MAX_VALUE) return

        val fixes = mutableListOf<List<Int>>()
        var leftEnd = Double.NEGATIVE_INFINITY
        for (i in notes.indices) {
            val hold = notes[i]
            if (hold.hand == Hand.LEFT) {
                if (hold.durationBeats > 0.5) leftEnd = max(leftEnd, hold.endBeat)
                continue
            }
            if (hold.durationBeats < 1.5 || hold.startBeat < leftEnd) continue
            var j = i
            while (j > 0 && notes[j - 1].startBeat == hold.startBeat) j--
            val line = mutableListOf<Int>()
            while (j < notes.size && notes[j].startBeat < hold.endBeat) {
                if (j != i) {
                    if (notes[j].durationBeats != 0.5) break
                    if (line.isNotEmpty() && notes[line.last()].endBeat != notes[j].startBeat) break
                    line.add(j)
                }
                j++
            }
            if ((j != notes.size && notes[j].startBeat < hold.endBeat) || line.size < 3 ||
                notes[line.last()].endBeat != hold.endBeat
            ) continue
            val low = line.minOf { notes[it].midi }
            val high = line.maxOf { notes[it].midi }
            if (hold.midi < low && leftEnd == hold.startBeat && line.all { notes[it].hand == Hand.RIGHT }) {
                fixes.add(listOf(i))
            } else if (hold.midi > high && high - low <= 12 && notes[line[0]].hand == Hand.LEFT) {
                if (line.size == 3 && notes[line[0]].midi < notes[line[2]].midi && notes[line[2]].midi < notes[line[1]].midi) {
                    while (j < notes.size && notes[j].startBeat == hold.endBeat) {
                        if (notes[j].midi == high && notes[j].durationBeats == 0.5) line.add(j)
                        j++
                    }
                }
                if (line.any { notes[it].hand == Hand.RIGHT }) fixes.add(line)
            }
        }
        if (fixes.size < 2) return
        for (i in 2 until notes.size - 3) {
            if (notes[i].hand != Hand.RIGHT || notes[i - 2].hand != Hand.LEFT || notes[i + 2].hand != Hand.LEFT) continue
            val parallel = listOf(-2, 0, 2).all { off ->
                val a = notes[i + off]
                val b = notes[i + off + 1]
                b.hand == Hand.RIGHT && a.startBeat == notes[i].startBeat + off * 0.25 &&
                    a.startBeat == b.startBeat && a.durationBeats == 0.5 && b.durationBeats == 0.5 &&
                    b.midi - a.midi == 12
            }
            if (parallel) fixes.add(listOf(i))
        }
        for (group in fixes) {
            for (i in group) {
                if (notes[i].hand != Hand.LEFT) notes[i] = notes[i].withHand(Hand.LEFT)
            }
        }
    }

    private fun restoreWideVoices(notes: MutableList<NoteEvent>) {
        if (notes.none { it.hand == Hand.LEFT } || notes.none { it.hand == Hand.RIGHT }) return
        var until = Double.NEGATIVE_INFINITY
        for (i in notes.indices) {
            val start = notes[i].startBeat
            val free = start >= until - BEAT_EPS
            until = max(until, notes[i].endBeat)
            if (!free) continue
            var end = until
            var j = i + 1
            while (j < notes.size && notes[j].startBeat == start) {
                end = max(end, notes[j].endBeat)
                j++
            }
            if (end - start !in 0.8..4.0) continue
            val held = mutableListOf<Int>()
            val line = mutableListOf<Int>()
            j = i
            while (j < notes.size && notes[j].startBeat < end - BEAT_EPS) {
                val n = notes[j]
                if (n.isCrossover == true || n.endBeat > end + BEAT_EPS) break
                if (n.startBeat == start && n.endBeat == end) {
                    held.add(j)
                } else if (n.durationBeats <= (end - start) * 0.5 &&
                    (line.isEmpty() || n.durationBeats == notes[line[0]].durationBeats)
                ) {
                    line.add(j)
                } else {
                    break
                }
                j++
            }
            if ((j != notes.size && notes[j].startBeat < end - BEAT_EPS) || held.size !in 1..2 || line.isEmpty()) continue
            val a = notes[held[0]]
            val b = notes[held.last()]
            val first = notes[line[0]]
            val upper = first.midi > max(a.midi, b.midi)
            val edge = if (upper) max(a.midi, b.midi) else min(a.midi, b.midi)
            if (abs(a.midi - b.midi) > 5 || !line.all { if (upper) notes[it].midi > edge else notes[it].midi < edge }) continue
            var repeated = false
            if (line.size == 4) {
                val p = notes[line[0]]
                val q = notes[line[1]]
                val r = notes[line[2]]
                val s = notes[line[3]]
                repeated = p.startBeat == start && q.startBeat == start && r.startBeat == (start + end) / 2.0 &&
                    s.startBeat == r.startBeat && abs(p.midi - q.midi) <= 5 &&
                    ((p.midi == r.midi && q.midi == s.midi) || (p.midi == s.midi && q.midi == r.midi))
            }
            if (!repeated && line.zipWithNext().any { (prev, next) ->
                    notes[next].startBeat < notes[prev].endBeat - BEAT_EPS || abs(notes[next].midi - notes[prev].midi) > 7
                }
            ) continue
            val minGap = if (line.size == 1 && first.startBeat == start) MAX_HAND_SPAN_SEMITONES + 1 else if (repeated) 12 else 13
            if (held.none { h -> line.any { notes[h].hand == notes[it].hand && abs(notes[h].midi - notes[it].midi) >= minGap } }) {
                continue
            }
            val holding = if (upper) Hand.LEFT else Hand.RIGHT
            val moving = if (upper) Hand.RIGHT else Hand.LEFT
            for (k in held) if (notes[k].hand != holding) notes[k] = notes[k].withHand(holding)
            for (k in line) if (notes[k].hand != moving) notes[k] = notes[k].withHand(moving)
        }
    }

    private fun restoreRolledAccompaniment(notes: MutableList<NoteEvent>) {
        var heldUntil = Double.NEGATIVE_INFINITY
        for (idx in 0 until notes.size - 1) {
            val first = notes[idx]
            val second = notes[idx + 1]
            val reversed = second.startBeat == first.startBeat && first.hand == Hand.RIGHT
            val bass = if (reversed) second else first
            val top = if (reversed) first else second
            val hasSustain = heldUntil > bass.startBeat + BEAT_EPS
            heldUntil = max(heldUntil, first.endBeat)
            if (hasSustain || bass.hand != Hand.LEFT || top.hand != Hand.RIGHT ||
                bass.isCrossover == true || top.isCrossover == true ||
                top.startBeat - bass.startBeat > HAND_ANCHOR_WINDOW_BEATS ||
                top.velocity - bass.velocity < 0.10
            ) continue

            var last = bass
            var minEnd = bass.endBeat
            var maxEnd = minEnd
            var endIdx = idx + 2
            while (endIdx < notes.size && endIdx - idx <= MAX_HAND_POLYPHONY) {
                val cand = notes[endIdx]
                val gap = cand.startBeat - last.startBeat
                if (gap <= BEAT_EPS || gap > ROLLED_CHORD_MAX_STEP_BEATS + BEAT_EPS ||
                    cand.startBeat - bass.startBeat > ROLLED_CHORD_MAX_SPREAD_BEATS + BEAT_EPS ||
                    cand.isCrossover == true || cand.midi <= last.midi || cand.midi >= top.midi ||
                    cand.midi > MAX_LEFT_RESCUE_MIDI || cand.midi - bass.midi > MAX_CROSS_BEAT_SPAN_SEMITONES ||
                    abs(cand.velocity - bass.velocity) > 0.06
                ) break
                minEnd = min(minEnd, cand.endBeat)
                maxEnd = max(maxEnd, cand.endBeat)
                last = cand
                endIdx++
            }
            if (endIdx - idx < 4 || last.hand != Hand.RIGHT || top.endBeat <= last.startBeat ||
                maxEnd - minEnd > ROLLED_CHORD_MAX_END_DIFF_BEATS + BEAT_EPS ||
                minEnd - last.startBeat < ROLLED_CHORD_MIN_OVERLAP_BEATS
            ) continue
            for (k in (idx + 2) until endIdx) {
                if (notes[k].hand == Hand.RIGHT) notes[k] = notes[k].withHand(Hand.LEFT)
            }
        }
    }

    private fun restoreSplitDyads(notes: MutableList<NoteEvent>) {
        var i = 0
        while (i < notes.size) {
            val beat = notes[i].startBeat
            var j = i
            while (j < notes.size && abs(notes[j].startBeat - beat) <= BEAT_EPS) j++
            if (j - i == 2) {
                val a = notes[i]
                val b = notes[i + 1]
                if (a.hand != b.hand && a.isCrossover != true && b.isCrossover != true) {
                    val low = if (a.midi < b.midi) i else i + 1
                    val high = if (low == i) i + 1 else i
                    val span = notes[high].midi - notes[low].midi
                    if (span in 1..4 && abs(notes[high].velocity - notes[low].velocity) <= 0.08 &&
                        abs(notes[high].durationBeats - notes[low].durationBeats) <= 0.05 &&
                        notes[low].midi >= MIN_RIGHT_RESCUE_MIDI && notes[high].midi <= MAX_LEFT_RESCUE_MIDI
                    ) {
                        val prevSameBeat = if (i > 0) notes[i - 1] else null
                        if (prevSameBeat != null && prevSameBeat.hand == Hand.LEFT && notes[low].midi - prevSameBeat.midi >= 7) {
                            notes[low] = notes[low].withHand(Hand.RIGHT)
                        }
                    }
                }
            }
            i = j
        }
    }

    private fun restoreSustainedOctaveTop(notes: MutableList<NoteEvent>) {
        for (i in 1 until notes.size) {
            val cur = notes[i]
            val prev = notes[i - 1]
            if (cur.hand == Hand.RIGHT && prev.hand == Hand.LEFT &&
                abs(cur.startBeat - prev.startBeat) <= BEAT_EPS &&
                cur.midi - prev.midi == 12 &&
                cur.durationBeats >= 1.0 &&
                abs(cur.durationBeats - prev.durationBeats) <= BEAT_EPS &&
                cur.midi <= MAX_LEFT_RESCUE_MIDI &&
                cur.velocity <= prev.velocity + 0.05
            ) {
                notes[i] = cur.withHand(Hand.LEFT)
            }
        }
    }

    private fun restoreArpeggioTop(notes: MutableList<NoteEvent>) {
        var i = 0
        while (i + 3 < notes.size) {
            val a = notes[i]
            if (a.hand == Hand.LEFT && a.isCrossover != true) {
                val b = notes[i + 1]
                val c = notes[i + 2]
                val d = notes[i + 3]
                if (b.hand == Hand.LEFT && c.hand == Hand.LEFT && d.hand == Hand.RIGHT &&
                    b.startBeat - a.startBeat in 0.1..0.55 &&
                    abs((c.startBeat - b.startBeat) - (b.startBeat - a.startBeat)) <= 0.05 &&
                    abs((d.startBeat - c.startBeat) - (b.startBeat - a.startBeat)) <= 0.05 &&
                    a.midi < b.midi && b.midi < c.midi && c.midi < d.midi &&
                    d.midi - a.midi <= BROKEN_CHORD_MAX_SPAN_SEMITONES &&
                    d.midi <= MAX_LEFT_RESCUE_MIDI &&
                    abs(d.velocity - c.velocity) <= 0.08
                ) {
                    notes[i + 3] = d.withHand(Hand.LEFT)
                    i += 4
                    continue
                }
            }
            i++
        }
    }

    /**
     * Prevents impossible simultaneous chords when holding notes while new ones arrive.
     * Mirrors iOS `HandReach.keepShortRepeat`.
     */
    fun keepShortRepeat(
        beat: Double,
        notes: List<NoteEvent>,
        first: Int,
        cursor: Int,
        active: List<NoteEvent>,
        last: PlannedHandPose?,
        rescuedHandById: MutableMap<String, Hand>,
    ) {
        val lastPose = last ?: return
        if (lastPose.notes.isEmpty()) return
        for (i in first until cursor) {
            val n = notes[i]
            if (abs(n.startBeat - beat) > BEAT_EPS) continue
            val matching = active.firstOrNull { it.id != n.id && it.midi == n.midi && it.hand != n.hand } ?: continue
            if (matching.durationBeats <= 0.5 && lastPose.notes.any { it.id == matching.id }) {
                rescuedHandById[n.id] = matching.hand
            }
        }
    }

    /**
     * Splits active notes into physically playable LH and RH groups (at most 5 keys each,
     * span <= [MAX_HAND_SPAN_SEMITONES]) with dynamic cross-hand rescue when helpful.
     */
    fun resolvePhysicalTwoHandNotes(
        activeNotes: List<NoteEvent>,
        outLeft: MutableList<NoteEvent>,
        outRight: MutableList<NoteEvent>,
        pedalCovers: ((NoteEvent) -> Boolean)? = null,
    ) {
        outLeft.clear()
        outRight.clear()
        if (activeNotes.isEmpty()) return

        for (note in activeNotes) {
            if (note.hand == Hand.LEFT) outLeft.add(note) else outRight.add(note)
        }
        outLeft.sortBy { it.midi }
        outRight.sortBy { it.midi }

        // Deduplicate same MIDI held by both hands: newest onset wins.
        if (outLeft.isNotEmpty() && outRight.isNotEmpty()) {
            val leftByMidi = outLeft.associateBy { it.midi }
            val removeFromLeft = HashSet<String>()
            val removeFromRight = HashSet<String>()
            for (r in outRight) {
                val l = leftByMidi[r.midi] ?: continue
                if (r.startBeat >= l.startBeat) removeFromLeft.add(l.id) else removeFromRight.add(r.id)
            }
            if (removeFromLeft.isNotEmpty()) outLeft.removeAll { it.id in removeFromLeft }
            if (removeFromRight.isNotEmpty()) outRight.removeAll { it.id in removeFromRight }
        }

        // Attempt dynamic edge-note rescue if one hand exceeds playable span.
        if (outLeft.size >= 2 && outLeft.last().midi - outLeft.first().midi > MAX_HAND_SPAN_SEMITONES) {
            val top = outLeft.last()
            if (top.midi >= MIN_RIGHT_RESCUE_MIDI && top.isCrossover != true && outRight.size < MAX_HAND_POLYPHONY) {
                val newRightLo = if (outRight.isEmpty()) top.midi else min(outRight.first().midi, top.midi)
                val newRightHi = if (outRight.isEmpty()) top.midi else max(outRight.last().midi, top.midi)
                val gap = if (outRight.isEmpty()) 0 else abs(top.midi - outRight.first().midi)
                if (newRightHi - newRightLo <= OTHER_HAND_RESCUE_MAX_SPAN && gap <= MAX_RESCUE_GAP_SEMITONES) {
                    outLeft.removeAt(outLeft.lastIndex)
                    outRight.add(top.withHand(Hand.RIGHT))
                    outRight.sortBy { it.midi }
                }
            }
        }
        if (outRight.size >= 2 && outRight.last().midi - outRight.first().midi > MAX_HAND_SPAN_SEMITONES) {
            val bottom = outRight.first()
            if (bottom.midi <= MAX_LEFT_RESCUE_MIDI && bottom.isCrossover != true && outLeft.size < MAX_HAND_POLYPHONY) {
                val newLeftLo = if (outLeft.isEmpty()) bottom.midi else min(outLeft.first().midi, bottom.midi)
                val newLeftHi = if (outLeft.isEmpty()) bottom.midi else max(outLeft.last().midi, bottom.midi)
                val gap = if (outLeft.isEmpty()) 0 else abs(outLeft.last().midi - bottom.midi)
                if (newLeftHi - newLeftLo <= OTHER_HAND_RESCUE_MAX_SPAN && gap <= MAX_RESCUE_GAP_SEMITONES) {
                    outRight.removeAt(0)
                    outLeft.add(bottom.withHand(Hand.LEFT))
                    outLeft.sortBy { it.midi }
                }
            }
        }

        trimSingleHandOverload(outLeft, Hand.LEFT, pedalCovers)
        trimSingleHandOverload(outRight, Hand.RIGHT, pedalCovers)
    }

    private fun trimSingleHandOverload(
        group: MutableList<NoteEvent>,
        hand: Hand,
        pedalCovers: ((NoteEvent) -> Boolean)?,
    ) {
        if (group.size <= 1) return
        val maxStart = group.maxOf { it.startBeat }
        // First drop earlier notes covered by sustain pedal if span or polyphony is overloaded.
        if (pedalCovers != null) {
            var guard = 0
            while (guard++ < 16 && (group.size > MAX_HAND_POLYPHONY || group.last().midi - group.first().midi > MAX_HAND_SPAN_SEMITONES)) {
                val dropIdx = group.indexOfFirst { it.startBeat < maxStart - BEAT_EPS && pedalCovers(it) }
                if (dropIdx < 0) break
                group.removeAt(dropIdx)
            }
        }
        // Release oldest held tones if still exceeding span / polyphony.
        while (group.size > MAX_HAND_POLYPHONY) {
            val oldestIdx = group.indices.minByOrNull { group[it].startBeat } ?: break
            group.removeAt(oldestIdx)
        }
        while (group.size >= 2 && group.last().midi - group.first().midi > MAX_HAND_SPAN_SEMITONES) {
            val hasEarlier = group.any { it.startBeat < maxStart - BEAT_EPS }
            if (hasEarlier) {
                val earliestIdx = group.indices.minByOrNull { group[it].startBeat } ?: break
                group.removeAt(earliestIdx)
            } else {
                // Keep outer melody edge for RH, bass anchor for LH.
                if (hand == Hand.RIGHT) group.removeAt(0) else group.removeAt(group.lastIndex)
            }
        }
    }
}
