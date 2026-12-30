package com.ypw.pianovis.engine

import androidx.compose.runtime.Immutable
import com.ypw.pianovis.model.Hand
import com.ypw.pianovis.model.KeySignature
import com.ypw.pianovis.model.MusicTheory
import com.ypw.pianovis.model.NoteEvent
import com.ypw.pianovis.model.SolfegeSystem
import com.ypw.pianovis.model.SongDefinition
import com.ypw.pianovis.model.VocalSolfegeMode
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

@Immutable
data class LeadMelodyNote(
    val id: String,
    val midi: Int,
    val startBeat: Double,
    val durationBeats: Double,
    val velocity: Double,
    val hand: Hand,
    val solfegeFixed: String,
    val solfegeMovable: String,
    val syllableFixed: String,
    val syllableMovable: String,
    val degreeNumber: Int,
    val detuneCents: Double? = null,
) {
    val endBeat: Double get() = startBeat + durationBeats

    fun displayLabel(system: SolfegeSystem): String =
        if (system == SolfegeSystem.MOVABLE) solfegeMovable else solfegeFixed

    fun displayLabel(mode: VocalSolfegeMode): String =
        if (mode == VocalSolfegeMode.MOVABLE) solfegeMovable else solfegeFixed

    fun vocalSyllable(mode: VocalSolfegeMode): String =
        if (mode == VocalSolfegeMode.MOVABLE) syllableMovable else syllableFixed
}

@Immutable
data class SolfegeRibbonSegment(
    val phraseIndex: Int,
    val startBeat: Double,
    val endBeat: Double,
    val notes: List<LeadMelodyNote>,
)

/**
 * Strict accompaniment-filtering lead melody extractor and phrase ribbon segmenter.
 * Exact 1:1 port of iOS `LeadMelodyExtractor.swift`.
 */
object LeadMelodyExtractor {
    private data class HandOnsetCluster(
        val hand: Hand,
        val notes: List<NoteEvent>,
        val minStart: Double,
        val maxStart: Double,
    )

    private data class MelodyOnset(
        val note: NoteEvent,
        val right: List<NoteEvent>,
    )

    private const val ONSET_WINDOW = 0.06
    private const val RELEASE_TOLERANCE = 0.04
    private const val ROLLED_MAX_STEP = 0.14
    private const val ROLLED_MAX_SPREAD = 0.32
    private const val ROLLED_MAX_END_DIFF = 0.35
    private const val ROLLED_MAX_SPAN = 14
    private const val ROLLED_WIDE_MAX_SPAN = 24
    private const val ROLLED_MIN_SHARED = 0.12
    private const val ROLLED_TWO_NOTE_MIN_SHARED = 0.18
    private const val BEAT_EPS = 1e-6

    fun extract(song: SongDefinition): List<LeadMelodyNote> =
        extract(song.notes, song.meta.keySignature)

    fun extract(notes: List<NoteEvent>, keySignature: KeySignature): List<LeadMelodyNote> {
        if (notes.isEmpty()) return emptyList()

        val sorted = notes.sortedWith(compareBy<NoteEvent> { it.startBeat }.thenBy { it.midi })
        val rightNotes = sorted.filter { it.hand == Hand.RIGHT }
        val onsets = collectOnsets(sorted, leftSolo = rightNotes.isEmpty())
        if (rightNotes.isEmpty()) {
            return toLeadNotes(onsets.map { it.note }, keySignature)
        }

        findLeftMelody(sorted, onsets)?.let { leftMelody ->
            return toLeadNotes(leftMelody, keySignature)
        }

        val velocities = rightNotes.map { it.velocity }.sorted()
        val hasContrast = rightNotes.size >= 8 &&
            (velocities[(rightNotes.size * 0.90).toInt().coerceAtMost(velocities.lastIndex)] -
                velocities[(rightNotes.size * 0.25).toInt().coerceAtMost(velocities.lastIndex)] >= 0.12)
        val songAccent = velocities[(rightNotes.size * 0.80).toInt().coerceAtMost(velocities.lastIndex)]

        val velocityCounts = HashMap<Int, Int>()
        for (vel in velocities) {
            val level = (vel * 100.0).roundToInt()
            velocityCounts[level] = (velocityCounts[level] ?: 0) + 1
        }

        val weakBeat = if (hasContrast) metricWeakBeat(velocityCounts, rightNotes.size, onsets) else null
        val register = if (hasContrast) percentileDouble(rightNotes.map { it.midi.toDouble() }, 0.5) else 0.0

        val voices = if (hasContrast) {
            selectByDynamics(onsets, register, songAccent, weakBeat)
        } else {
            onsets.map { it.note }
        }

        val voicesAfterInterludes = filterQuietInterludes(
            voices = voices,
            hasContrast = hasContrast,
            distinctVelocityLevels = velocityCounts.size,
            songAccent = songAccent,
            register = register,
            weakBeat = weakBeat,
        )

        val sounding = ArrayList<NoteEvent>(voicesAfterInterludes.size)
        var activeRight: NoteEvent? = null
        var heldRight: NoteEvent? = null

        for (note in voicesAfterInterludes) {
            if (note.hand == Hand.LEFT) {
                if (masksLeft(heldRight, note)) continue
            } else {
                val active = activeRight
                if (active != null && active.endBeat > note.startBeat + RELEASE_TOLERANCE && note.midi < active.midi - 2) {
                    val shortInner = note.durationBeats <= 0.6 && note.velocity <= active.velocity + 0.06
                    val enclosedSoftInner = note.midi <= active.midi - 4 &&
                        note.velocity <= active.velocity - 0.10 &&
                        note.endBeat <= active.endBeat + 0.12
                    val enclosedBass = note.midi <= active.midi - 12 &&
                        note.durationBeats <= 1.0 &&
                        note.velocity <= active.velocity &&
                        note.endBeat <= active.endBeat + RELEASE_TOLERANCE
                    if (shortInner || enclosedSoftInner || enclosedBass) continue
                }
                activeRight = note
                heldRight = if (heldRight == null || note.endBeat > heldRight.endBeat) note else heldRight
            }
            sounding.add(note)
        }

        val sustained = removeBassFills(sounding)

        val candidates = ArrayList<NoteEvent>(sustained.size)
        for (idx in sustained.indices) {
            val cur = sustained[idx]
            if (idx > 0 && idx + 1 < sustained.size) {
                val prev = sustained[idx - 1]
                val next = sustained[idx + 1]
                if (cur.durationBeats <= 0.5 &&
                    cur.startBeat - prev.startBeat <= 0.6 &&
                    next.startBeat - cur.startBeat <= 0.6 &&
                    prev.midi - cur.midi >= 7 &&
                    next.midi - cur.midi >= 7 &&
                    abs(prev.midi - next.midi) <= 5 &&
                    cur.velocity <= min(prev.velocity, next.velocity) - 0.06
                ) {
                    continue
                }
            }
            candidates.add(cur)
        }

        val filtered = ArrayList<NoteEvent>(candidates.size)
        for (idx in candidates.indices) {
            val cur = candidates[idx]
            val prev = candidates.getOrNull(idx - 1)
            val next = candidates.getOrNull(idx + 1)

            val isTurn = prev != null && next != null &&
                next.durationBeats >= 0.25 &&
                prev.hand == cur.hand && next.hand == cur.hand &&
                cur.startBeat - prev.startBeat <= 0.3 &&
                prev.durationBeats < 0.14 &&
                prev.midi == next.midi &&
                prev.midi > cur.midi &&
                prev.midi - cur.midi <= 2 &&
                cur.velocity >= max(prev.velocity, next.velocity) - 0.05

            if (next != null && !isTurn &&
                cur.durationBeats < 0.14 &&
                next.startBeat - cur.startBeat < 0.16 &&
                (next.midi > cur.midi || next.velocity > cur.velocity + 0.05)
            ) {
                continue
            }
            filtered.add(cur)
        }

        val entryBeat = rightNotes[0].startBeat - ONSET_WINDOW
        val entryIdx = sorted.indexOfFirst { it.startBeat >= entryBeat }
        if (entryIdx > 0) {
            val intro = sorted.subList(0, entryIdx)
            if (isMelodicLine(intro)) {
                return toLeadNotes(intro + filtered.filter { it.startBeat >= entryBeat }, keySignature)
            }
        }
        return toLeadNotes(filtered, keySignature)
    }

    /** Segments extracted lead melody notes into smooth phrase ribbons for UI display. */
    fun buildRibbonSegments(
        leadNotes: List<LeadMelodyNote>,
        phraseGapBeats: Double = 1.5,
        maxNotesPerSegment: Int = 10,
    ): List<SolfegeRibbonSegment> {
        if (leadNotes.isEmpty()) return emptyList()
        val segments = mutableListOf<SolfegeRibbonSegment>()
        var current = mutableListOf(leadNotes[0])
        var phraseIdx = 0
        for (i in 1 until leadNotes.size) {
            val prev = leadNotes[i - 1]
            val cur = leadNotes[i]
            val gap = cur.startBeat - prev.endBeat
            if (gap >= phraseGapBeats || current.size >= maxNotesPerSegment) {
                segments.add(
                    SolfegeRibbonSegment(
                        phraseIndex = phraseIdx++,
                        startBeat = current.first().startBeat,
                        endBeat = current.last().endBeat,
                        notes = current,
                    )
                )
                current = mutableListOf()
            }
            current.add(cur)
        }
        if (current.isNotEmpty()) {
            segments.add(
                SolfegeRibbonSegment(
                    phraseIndex = phraseIdx,
                    startBeat = current.first().startBeat,
                    endBeat = current.last().endBeat,
                    notes = current,
                )
            )
        }
        return segments
    }

    private fun groupSameHandRolledOnsets(sortedHandNotes: List<NoteEvent>): List<HandOnsetCluster> {
        if (sortedHandNotes.isEmpty()) return emptyList()
        val buckets = mutableListOf<List<NoteEvent>>()
        var idx = 0
        while (idx < sortedHandNotes.size) {
            val start = sortedHandNotes[idx].startBeat
            val bucket = mutableListOf<NoteEvent>()
            while (idx < sortedHandNotes.size && sortedHandNotes[idx].startBeat - start <= ONSET_WINDOW + BEAT_EPS) {
                bucket.add(sortedHandNotes[idx])
                idx++
            }
            buckets.add(bucket)
        }

        val clusters = mutableListOf<HandOnsetCluster>()
        var bucketIdx = 0
        while (bucketIdx < buckets.size) {
            val first = buckets[bucketIdx]
            val notes = first.toMutableList()
            val minStart = first[0].startBeat
            var maxStart = first.last().startBeat
            var minMidi = first.minOf { it.midi }
            var maxMidi = first.maxOf { it.midi }
            var minEnd = first.minOf { it.endBeat }
            var maxEnd = first.maxOf { it.endBeat }

            var nextIdx = bucketIdx + 1
            var usedInnerVoice = false
            while (nextIdx < buckets.size) {
                val cand = buckets[nextIdx]
                val bMinStart = cand[0].startBeat
                val bMaxStart = cand.last().startBeat
                val step = bMinStart - maxStart
                val spread = bMaxStart - minStart
                if (step > ROLLED_MAX_STEP + BEAT_EPS || spread > ROLLED_MAX_SPREAD + BEAT_EPS) break
                if (cand.any { bn -> notes.any { it.midi == bn.midi } }) break

                val bMinMidi = cand.minOf { it.midi }
                val bMaxMidi = cand.maxOf { it.midi }
                val bMinEnd = cand.minOf { it.endBeat }
                val bMaxEnd = cand.maxOf { it.endBeat }
                val nextMinMidi = min(minMidi, bMinMidi)
                val nextMaxMidi = max(maxMidi, bMaxMidi)
                val nextSpan = nextMaxMidi - nextMinMidi
                val nextMinEnd = min(minEnd, bMinEnd)
                val nextMaxEnd = max(maxEnd, bMaxEnd)
                val nextCount = notes.size + cand.size
                val shared = nextMinEnd - bMaxStart
                val endDiff = nextMaxEnd - nextMinEnd

                val wholeSpanOk = nextSpan <= ROLLED_MAX_SPAN ||
                    (nextCount >= 3 && nextSpan <= ROLLED_WIDE_MAX_SPAN && endDiff <= 0.12 + BEAT_EPS && shared >= 0.20 - BEAT_EPS)
                val wholeOk = !usedInnerVoice && wholeSpanOk &&
                    shared >= ROLLED_MIN_SHARED - BEAT_EPS &&
                    endDiff <= ROLLED_MAX_END_DIFF + BEAT_EPS &&
                    endDiff <= shared * 0.65 + BEAT_EPS

                var innerOk = false
                if (!wholeOk && notes.size >= 2 && bMaxMidi < maxMidi) {
                    val lowerAnchor = notes.filter { it.midi < maxMidi && abs(it.endBeat - bMaxEnd) <= 0.15 + BEAT_EPS }
                    if (lowerAnchor.isNotEmpty()) {
                        val lMinMidi = min(bMinMidi, lowerAnchor.minOf { it.midi })
                        val lMaxMidi = max(bMaxMidi, lowerAnchor.maxOf { it.midi })
                        val lMinEnd = min(bMinEnd, lowerAnchor.minOf { it.endBeat })
                        val lMaxEnd = max(bMaxEnd, lowerAnchor.maxOf { it.endBeat })
                        val lShared = lMinEnd - bMaxStart
                        val lEndDiff = lMaxEnd - lMinEnd
                        if (lMaxMidi - lMinMidi <= ROLLED_MAX_SPAN &&
                            lShared >= ROLLED_TWO_NOTE_MIN_SHARED - BEAT_EPS &&
                            lEndDiff <= 0.15 + BEAT_EPS &&
                            lEndDiff <= lShared * 0.65 + BEAT_EPS
                        ) {
                            innerOk = true
                            usedInnerVoice = true
                        }
                    }
                }
                if (!wholeOk && !innerOk) break
                notes.addAll(cand)
                maxStart = bMaxStart
                minMidi = nextMinMidi
                maxMidi = nextMaxMidi
                minEnd = nextMinEnd
                maxEnd = nextMaxEnd
                nextIdx++
            }

            val hand = first[0].hand
            if (nextIdx > bucketIdx + 1 && notes.size == 2) {
                val spread = maxStart - minStart
                val shared = minEnd - maxStart
                val span = maxMidi - minMidi
                if (shared < ROLLED_TWO_NOTE_MIN_SHARED - BEAT_EPS ||
                    shared < 1.5 * spread - BEAT_EPS ||
                    (hand == Hand.RIGHT && span < 3)
                ) {
                    clusters.add(HandOnsetCluster(hand, first, first[0].startBeat, first.last().startBeat))
                    bucketIdx++
                    continue
                }
            }
            clusters.add(HandOnsetCluster(hand, notes, minStart, maxStart))
            bucketIdx = nextIdx
        }
        return clusters
    }

    private fun collectOnsets(sorted: List<NoteEvent>, leftSolo: Boolean): List<MelodyOnset> {
        val rightNotes = mutableListOf<NoteEvent>()
        val leftNotes = mutableListOf<NoteEvent>()
        for (n in sorted) {
            if (n.hand == Hand.RIGHT) rightNotes.add(n) else leftNotes.add(n)
        }
        val rightClusters = groupSameHandRolledOnsets(rightNotes)
        val leftClusters = groupSameHandRolledOnsets(leftNotes)
        val onsets = ArrayList<MelodyOnset>(rightClusters.size + leftClusters.size)

        for (rc in rightClusters) {
            val group = rc.notes
            val top = group.maxWithOrNull(compareBy<NoteEvent> { it.midi }.thenBy { it.velocity }) ?: continue
            if (group.size >= 3 && top.midi < 55) continue
            val loudest = group.maxWithOrNull(compareBy<NoteEvent> { it.velocity }.thenBy { it.midi }) ?: top
            val chosen = if (loudest.midi >= 55 && loudest.velocity >= top.velocity + 0.12) loudest else top
            onsets.add(MelodyOnset(chosen, group))
        }

        var rightIdx = 0
        for (lc in leftClusters) {
            val leftGroup = lc.notes
            if (leftSolo) {
                leftGroup.maxWithOrNull(compareBy<NoteEvent> { it.midi }.thenBy { it.velocity })?.let {
                    onsets.add(MelodyOnset(it, emptyList()))
                }
                continue
            }
            if (leftGroup.size != 1) continue
            val leftNote = leftGroup[0]
            if (leftNote.midi < 48) continue
            while (rightIdx < rightClusters.size && rightClusters[rightIdx].maxStart < leftNote.startBeat - ONSET_WINDOW - BEAT_EPS) {
                rightIdx++
            }
            if (rightIdx < rightClusters.size && rightClusters[rightIdx].minStart <= leftNote.startBeat + ONSET_WINDOW + BEAT_EPS) {
                continue
            }
            onsets.add(MelodyOnset(leftNote, emptyList()))
        }

        onsets.sortWith(
            compareBy<MelodyOnset> { it.note.startBeat }
                .thenBy { if (it.right.isEmpty()) 1 else 0 }
                .thenBy { it.note.midi }
        )
        return onsets
    }

    private fun percentileDouble(values: List<Double>, fraction: Double): Double {
        if (values.isEmpty()) return 0.0
        val sorted = values.sorted()
        val idx = (sorted.size * fraction).toInt().coerceIn(0, sorted.lastIndex)
        return sorted[idx]
    }

    private fun isMelodicLine(notes: List<NoteEvent>): Boolean {
        if (notes.size < 4) return false
        var steps = 0
        for (i in 1 until notes.size) {
            val prev = notes[i - 1]
            val gap = notes[i].startBeat - prev.startBeat
            if (gap <= ONSET_WINDOW || gap > prev.durationBeats + 1.0 + RELEASE_TOLERANCE) return false
            val interval = abs(notes[i].midi - prev.midi)
            if (interval in 1..2) steps++
        }
        return steps * 3 >= notes.size - 1
    }

    private fun findLeftMelody(sorted: List<NoteEvent>, onsets: List<MelodyOnset>): List<NoteEvent>? {
        val upper = onsets.filter { it.right.isNotEmpty() }
        if (upper.size < 8) return null
        var repeats = 0
        for (i in 1 until upper.size) {
            if (upper[i].note.midi == upper[i - 1].note.midi) repeats++
        }
        if (repeats.toDouble() < upper.size * 0.6) return null
        val left = sorted.filter { it.hand == Hand.LEFT }
        if (left.size * 2 < upper.size || !isMelodicLine(left)) return null
        val firstLeft = left.first()
        val lastLeft = left.last()
        val firstUpper = upper.first()
        val lastUpper = upper.last()
        if (firstLeft.startBeat > firstUpper.note.startBeat + 1.0 || lastLeft.endBeat < lastUpper.note.startBeat - 1.0) {
            return null
        }
        val leftVel = percentileDouble(left.map { it.velocity }, 0.75)
        val upperVel = percentileDouble(upper.map { it.note.velocity }, 0.75)
        return if (leftVel >= upperVel + 0.05) left else null
    }

    private fun masksLeft(held: NoteEvent?, note: NoteEvent): Boolean {
        if (held == null || held.endBeat <= note.startBeat + RELEASE_TOLERANCE) return false
        return note.midi <= held.midi || note.velocity < held.velocity + 0.06
    }

    private fun metricWeakBeat(counts: Map<Int, Int>, total: Int, onsets: List<MelodyOnset>): Double? {
        val topLevels = counts.entries.sortedByDescending { it.value }.take(3)
        var covered = 0
        var low = Int.MAX_VALUE
        var high = Int.MIN_VALUE
        for ((level, count) in topLevels) {
            covered += count
            low = min(low, level)
            high = max(high, level)
            val weakCount = counts[low] ?: continue
            val strongCount = counts[high] ?: continue
            val frequent = weakCount >= total * 0.1 && strongCount >= total * 0.1
            val metricRange = high - low >= 14 && low >= high * 0.75
            if (covered < total * 0.85 || !frequent || !metricRange) continue
            var inner = 0
            for (onset in onsets) {
                if (onset.note.velocity < low / 100.0 + 0.12) continue
                for (n in onset.right) {
                    if ((n.velocity * 100.0).roundToInt() == low) inner++
                }
            }
            if (inner * 2 < weakCount) return low / 100.0
        }
        return null
    }

    private fun selectByDynamics(
        onsets: List<MelodyOnset>,
        register: Double,
        songAccent: Double,
        weakBeat: Double?,
    ): List<NoteEvent> {
        val selected = ArrayList<NoteEvent>(onsets.size)
        var startIdx = 0
        var endIdx = 0
        var held: NoteEvent? = null

        for (idx in onsets.indices) {
            val onset = onsets[idx]
            val note = onset.note
            val beat = note.startBeat

            if (onset.right.isNotEmpty()) {
                held = if (held == null || note.endBeat > held.endBeat) note else held
            } else if (masksLeft(held, note)) {
                continue
            }

            while (startIdx < onsets.size && onsets[startIdx].note.startBeat < beat - 4.0) startIdx++
            while (endIdx < onsets.size && onsets[endIdx].note.startBeat <= beat + 4.0) endIdx++

            val nearby = onsets.subList(startIdx, endIdx).map { it.note }
            val phrase = nearby.filter { it.hand == Hand.RIGHT }
            if (phrase.size < 3) {
                val bassPulse = onset.right.isEmpty() &&
                    note.midi.toDouble() <= register - 12.0 &&
                    note.velocity <= songAccent - 0.06 &&
                    note.durationBeats <= 1.0 &&
                    nearby.any { it.id != note.id && it.hand == Hand.LEFT && it.midi == note.midi && abs(it.startBeat - beat) <= 0.75 }
                if (!bassPulse) selected.add(note)
                continue
            }

            val accent = percentileDouble(phrase.map { it.velocity }, 0.75)
            val prominent = phrase.filter { it.velocity >= accent - 0.06 }
            val center = percentileDouble(prominent.map { it.midi.toDouble() }, 0.5)
            val deficit = accent - note.velocity
            val drop = center - note.midi.toDouble()

            if (onset.right.isEmpty()) {
                if (idx > 0) {
                    val prev = onsets[idx - 1].note
                    if (prev.hand == Hand.RIGHT && prev.midi < note.midi && beat - prev.startBeat <= 0.5) {
                        selected.add(note)
                        continue
                    }
                }
                val next = onsets.getOrNull(idx + 1)?.note
                val gap = if (next?.hand == Hand.RIGHT) next.startBeat - beat else Double.POSITIVE_INFINITY
                if (min(note.durationBeats, gap) <= 1.0 && drop >= 10.0 && deficit >= 0.06) continue
            }

            val softPad = if (weakBeat != null) {
                note.velocity <= weakBeat - 0.06 || (drop >= 5.0 && note.velocity < weakBeat - 0.01)
            } else {
                true
            }

            if (onset.right.size > 1 && note.durationBeats >= 0.75 && deficit >= 0.14 && softPad) {
                val continuation = onset.right.firstOrNull { cand ->
                    cand.durationBeats < 0.75 &&
                        prominent.any { it.midi == cand.midi && it.startBeat < beat && beat - it.startBeat <= 0.6 } &&
                        prominent.any { it.midi == cand.midi && it.startBeat > beat && it.startBeat - beat <= 0.6 }
                }
                if (continuation != null) selected.add(continuation)
                continue
            }

            val minDeficit = if (drop >= 12.0) 0.05 else 0.12
            if (note.durationBeats <= 0.6 && drop >= 7.0 && deficit >= minDeficit) {
                val higher = prominent.filter { it.midi >= note.midi + 7 && abs(it.startBeat - beat) <= 2.0 }
                if (higher.any { it.startBeat < beat } && higher.any { it.startBeat > beat }) continue
                val atEdge = idx == 0 || idx == onsets.lastIndex
                if (atEdge && drop >= 12.0 && deficit >= 0.12 && higher.size >= 3) continue
            }
            selected.add(note)
        }
        return selected
    }

    private fun filterQuietInterludes(
        voices: List<NoteEvent>,
        hasContrast: Boolean,
        distinctVelocityLevels: Int,
        songAccent: Double,
        register: Double,
        weakBeat: Double?,
    ): List<NoteEvent> {
        if (!hasContrast || distinctVelocityLevels < 5) return voices
        val softThreshold = songAccent - 0.14
        val output = ArrayList<NoteEvent>(voices.size)
        var idx = 0
        while (idx < voices.size) {
            val cur = voices[idx]
            if (cur.hand != Hand.RIGHT || cur.velocity > softThreshold) {
                output.add(cur)
                idx++
                continue
            }
            var endIdx = idx
            var maxRunVel = cur.velocity
            var maxRunMidi = Int.MIN_VALUE
            while (endIdx < voices.size && voices[endIdx].hand == Hand.RIGHT && voices[endIdx].velocity <= softThreshold) {
                maxRunVel = max(maxRunVel, voices[endIdx].velocity)
                maxRunMidi = max(maxRunMidi, voices[endIdx].midi)
                endIdx++
            }
            val runLen = endIdx - idx
            val runSpan = voices[endIdx - 1].endBeat - voices[idx].startBeat
            val prevRh = (idx - 1 downTo 0).firstOrNull { voices[it].hand == Hand.RIGHT }?.let { voices[it] }
            val nextRh = (endIdx until voices.size).firstOrNull { voices[it].hand == Hand.RIGHT }?.let { voices[it] }

            var isInterlude = false
            var surroundingMaxMidi = Int.MIN_VALUE
            if (prevRh != null && nextRh != null) {
                val surroundingVel = min(prevRh.velocity, nextRh.velocity)
                surroundingMaxMidi = max(prevRh.midi, nextRh.midi)
                val totalGap = nextRh.startBeat - prevRh.startBeat
                val sandwiched = runLen in 2..8 && runSpan >= 1.5 && totalGap <= 6.5 &&
                    maxRunMidi <= surroundingMaxMidi && maxRunVel <= surroundingVel - 0.14
                if (sandwiched) {
                    val direction = nextRh.midi - prevRh.midi
                    var connects = abs(direction) >= 3
                    if (connects) {
                        val line = buildList {
                            add(prevRh)
                            addAll(voices.subList(idx, endIdx))
                            add(nextRh)
                        }
                        for (s in 1 until line.size) {
                            val step = line[s].midi - line[s - 1].midi
                            if (abs(step) > 2 || step * direction < 0 || line[s].startBeat - line[s - 1].endBeat > 0.5) {
                                connects = false
                                break
                            }
                        }
                    }
                    isInterlude = !connects
                }
            }

            for (runIdx in idx until endIdx) {
                val note = voices[runIdx]
                if (isInterlude) {
                    val wb = weakBeat ?: continue
                    val lowInPhrase = note.midi.toDouble() <= register || note.midi <= surroundingMaxMidi - 5
                    if (lowInPhrase && note.velocity <= wb - 0.03) continue
                    if (runIdx > 0 && runIdx + 1 < voices.size) {
                        val isolatedBass = note.durationBeats <= 1.0 &&
                            note.midi.toDouble() <= register - 7.0 &&
                            min(voices[runIdx - 1].midi, voices[runIdx + 1].midi) - note.midi >= 12
                        if (isolatedBass) continue
                    }
                }
                output.add(note)
            }
            idx = endIdx
        }
        return output
    }

    private fun removeBassFills(notes: List<NoteEvent>): List<NoteEvent> {
        val result = ArrayList<NoteEvent>(notes.size)
        var idx = 0
        while (idx < notes.size) {
            if (notes[idx].hand == Hand.RIGHT) {
                result.add(notes[idx])
                idx++
                continue
            }
            val first = idx
            while (idx < notes.size && notes[idx].hand == Hand.LEFT) idx++
            if (first > 0 && idx < notes.size) {
                val before = notes[first - 1]
                val after = notes[idx]
                val rest = after.startBeat - before.endBeat
                val ceiling = min(before.midi, after.midi) - 12
                val accent = min(before.velocity, after.velocity)
                if (rest in (0.5 - RELEASE_TOLERANCE)..(2.0 + RELEASE_TOLERANCE) && idx - first <= 4) {
                    val isBassFill = notes.subList(first, idx).all { item ->
                        val shortEnough = item.durationBeats <= 1.0 ||
                            (item.midi <= ceiling - 7 && after.startBeat - item.startBeat <= 1.0)
                        shortEnough && item.midi <= ceiling && item.velocity <= accent + 0.06
                    }
                    if (isBassFill) continue
                }
            }
            result.addAll(notes.subList(first, idx))
        }
        return result
    }

    private fun toLeadNotes(filtered: List<NoteEvent>, keySignature: KeySignature): List<LeadMelodyNote> {
        val result = ArrayList<LeadMelodyNote>(filtered.size)
        for (idx in filtered.indices) {
            val cur = filtered[idx]
            val next = filtered.getOrNull(idx + 1)
            val rawDuration = max(0.05, cur.durationBeats)
            val clampedDuration = if (next != null) {
                max(0.05, min(rawDuration, next.startBeat - cur.startBeat))
            } else {
                rawDuration
            }
            val fixed = MusicTheory.solfegeDetails(cur.midi, keySignature, SolfegeSystem.FIXED)
            val movable = MusicTheory.solfegeDetails(cur.midi, keySignature, SolfegeSystem.MOVABLE)
            result.add(
                LeadMelodyNote(
                    id = cur.id,
                    midi = cur.midi,
                    startBeat = cur.startBeat,
                    durationBeats = clampedDuration,
                    velocity = cur.velocity,
                    hand = cur.hand,
                    solfegeFixed = fixed.label,
                    solfegeMovable = movable.label,
                    syllableFixed = fixed.syllable,
                    syllableMovable = movable.syllable,
                    degreeNumber = movable.degreeNumber,
                    detuneCents = cur.detuneCents,
                )
            )
        }
        return result
    }
}
