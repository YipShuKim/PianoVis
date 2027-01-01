package com.ypw.pianovis.data

import com.ypw.pianovis.model.Hand
import com.ypw.pianovis.model.KeySignature
import com.ypw.pianovis.model.NoteEvent
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/**
 * Exact 1–10 piano grade difficulty estimator matching iOS `PianoDifficultyEstimator.swift`
 * and Web `pianoDifficulty.ts`.
 */
object PianoDifficultyEstimator {
    private const val TOGETHER = 0.04 + 1e-8
    private val THRESHOLDS = doubleArrayOf(1.5, 2.7, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5, 10.0)
    private val MAJOR_INTERVALS = intArrayOf(0, 2, 4, 5, 7, 9, 11)

    private class Attack(val beat: Double) {
        val ends = HashMap<Int, Double>()
    }

    private fun groupHand(notes: List<NoteEvent>, hand: Hand): List<Attack> {
        val groups = mutableListOf<Attack>()
        val ordered = notes.filter { it.hand == hand }.sortedBy { it.startBeat }
        for (note in ordered) {
            if (groups.isEmpty() || note.startBeat - groups.last().beat > TOGETHER) {
                groups.add(Attack(note.startBeat))
            }
            groups.last().ends[note.midi] = note.startBeat + note.durationBeats
        }
        return groups
    }

    private fun accidentalRate(notes: List<NoteEvent>, key: KeySignature?): Double {
        val histogram = IntArray(12)
        for (n in notes) histogram[((n.midi % 12) + 12) % 12]++
        fun covered(root: Int): Int {
            var sum = 0
            for (iv in MAJOR_INTERVALS) sum += histogram[(root + iv) % 12]
            return sum
        }
        val inside = if (key != null) {
            covered((key.sharps * 7 + 84) % 12)
        } else {
            (0 until 12).maxOf(::covered)
        }
        return (notes.size - inside).toDouble() / max(1, notes.size).toDouble()
    }

    fun estimate(
        notes: List<NoteEvent>,
        totalBeats: Double,
        bpm: Double,
        keySignature: KeySignature? = null,
    ): Int {
        val seconds = 60.0 / if (bpm > 0.0 && bpm.isFinite()) bpm else 120.0
        val duration = max(1.0, if (totalBeats.isFinite()) totalBeats * seconds else 0.0)
        val left = groupHand(notes, Hand.LEFT)
        val right = groupHand(notes, Hand.RIGHT)
        val attacks = (left.size + right.size).toDouble()

        var paired = 0.0
        var l = 0
        var r = 0
        while (l < left.size && r < right.size) {
            val diff = left[l].beat - right[r].beat
            when {
                abs(diff) <= TOGETHER -> {
                    paired += 1.0
                    l++
                    r++
                }
                diff < 0 -> l++
                else -> r++
            }
        }

        val events = ArrayList<Pair<Double, Double>>(left.size + right.size)
        var repeats = 0.0
        var held = 0.0
        var quick7 = 0.0
        var quick12 = 0.0
        var shiftSpeed = 0.0
        var leaps = 0.0
        var chordLeaps = 0.0
        var fast = 0.0
        var rapid = 0.0
        var repeatedFast = 0.0
        var longestRun = 0.0
        var movingOctaves = 0.0
        var octaveSeconds = 0.0
        var doubles = 0.0
        var chords = 0.0
        var movingChords = 0.0
        var wide = 0.0
        var shapes = 0.0

        for (groups in listOf(left, right)) {
            val positions = HashSet<List<Int>>()
            var active = HashMap<Int, Double>()
            var last = emptyList<Int>()
            var center = 0.0
            var previousTime = Double.NEGATIVE_INFINITY
            var run = 0.0
            var octaveStart = 0.0
            var lastOctave = Double.NEGATIVE_INFINITY

            for (g in groups) {
                val time = g.beat * seconds
                val dt = time - previousTime
                val keys = g.ends.keys.sorted()
                positions.add(keys)
                val repeated = keys == last
                if (repeated) repeats += 1.0
                val span = keys.last() - keys.first()
                val newCenter = keys.first().toDouble() + span / 2.0
                val gap = abs(newCenter - center)
                if (gap >= 7.0 && dt <= 0.8 + 1e-8) {
                    if (gap >= 15.0) leaps += 1.0
                    if (gap >= 12.0 && (keys.size > 1 || last.size > 1)) chordLeaps += 1.0
                    shiftSpeed += min(120.0, gap / dt)
                    if (dt <= 0.36 + 1e-8) {
                        quick7 += 1.0
                        if (gap >= 12.0) quick12 += 1.0
                    }
                }
                if (dt <= 0.18 + 1e-8 && repeated) repeatedFast += 1.0
                if (dt <= 0.25 + 1e-8 && !repeated) fast += 1.0
                if (dt <= 0.18 + 1e-8 && !repeated) rapid += 1.0
                val nextActive = HashMap<Int, Double>()
                for ((midi, end) in active) {
                    if ((end - g.beat) * seconds > 0.08 + 1e-8 && !g.ends.containsKey(midi)) {
                        nextActive[midi] = end
                    }
                }
                active = nextActive
                if (active.isNotEmpty()) held += 1.0
                for ((midi, end) in g.ends) active[midi] = end

                if (keys.size > 1) {
                    chords += 1.0
                    if (last.isNotEmpty() && !repeated && span < 12 && keys.size == 2) doubles += 1.0
                    if (last.isNotEmpty() && !repeated && keys.size >= 3) movingChords += (keys.size - 2).toDouble()
                }
                if (span >= 12) {
                    if (last.isNotEmpty() && gap > 0.0) movingOctaves += 1.0
                    if (time - lastOctave > 1.2 + 1e-8) octaveStart = time
                    octaveSeconds = max(octaveSeconds, time - octaveStart)
                    lastOctave = time
                }
                if (span > 12) wide += 1.0
                run = if (keys.size > 1) 0.0 else if (dt <= 0.18 + 1e-8 && !repeated) run + 1.0 else 1.0
                longestRun = max(longestRun, run)
                events.add(time to if (repeated) 0.25 else 1.0)
                previousTime = time
                last = keys
                center = newCenter
            }
            shapes += positions.size.toDouble()
        }

        events.sortBy { it.first }
        var peak = 0.0
        var sum = 0.0
        var start = 0
        for (event in events) {
            sum += event.second
            while (event.first - events[start].first >= 4.0 - 1e-8) {
                sum -= events[start].second
                start++
            }
            peak = max(peak, sum / 4.0)
        }

        val effective = (attacks - 0.75 * repeats) / duration
        val sync = paired / max(1.0, attacks - paired)
        val balance = 2.0 * min(left.size, right.size).toDouble() / max(1.0, attacks)
        val hold = held / max(1.0, attacks)
        val chromatic = accidentalRate(notes, keySignature)
        fun cap(x: Double): Double = x.coerceIn(0.0, 1.0)
        fun sq(x: Double): Double = x * x

        val variety = cap(shapes / 150.0)
        val speed = 0.9 * cap(effective / 8.0) + 0.5 * cap(peak / 12.0) + 0.75 * cap((peak - 10.0) / 10.0) +
            0.25 * cap((longestRun - 4.0) / 60.0) + (1.25 + 1.35 * variety) * sq(cap(rapid / duration / 5.5)) +
            cap(repeatedFast / duration / 1.5)
        val movement = 0.35 * cap(((quick7 + quick12) / 3.0 + shiftSpeed / 100.0) / duration / 2.0) +
            1.5 * cap((quick12 / duration - 0.75) / 2.0) +
            2.4 * variety * sq(cap((chordLeaps + leaps) / duration / 1.3))
        val coordination = 1.7 * balance * (1.0 - sync) + 2.15 * (0.3 + 0.7 * variety) * sq(cap(hold / 0.25))
        val texture = 0.85 * cap(chords / duration / 3.0) + 1.2 * sq(cap((movingOctaves + wide) / duration)) +
            0.8 * cap(movingChords / duration / 1.5) + 0.35 * sq(cap(octaveSeconds / 40.0)) +
            2.0 * cap((doubles / duration - 1.0) / 4.0) * cap(doubles / 200.0)
        val reading = 0.45 * variety + 0.35 * cap(chromatic / 0.08)
        val stamina = 1.4 * cap((duration - 60.0) / 150.0) * cap(effective / 3.0)
        val ease = 2.2 * cap(1.0 - fast / duration / 0.25) * cap(1.0 - chromatic / 0.02) *
            cap((7.5 - peak) / 2.5) * cap((180.0 - duration) / 80.0) * cap((0.2 - hold) / 0.1) *
            cap(1.0 - octaveSeconds / 40.0)

        val score = 0.8 + speed + movement + coordination + texture + reading + stamina - ease
        return 1 + THRESHOLDS.count { score >= it }
    }
}
