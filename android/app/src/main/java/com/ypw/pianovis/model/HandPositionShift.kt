package com.ypw.pianovis.model

import androidx.compose.runtime.Immutable
import kotlin.math.abs

/**
 * Detects hand position shifts per hand from thumb position changes across note events.
 * Exact parity with iOS `HandPositionShift.swift`.
 */
object HandPositionShift {
    @Immutable
    data class Result(
        val shiftedNoteIds: Set<String> = emptySet(),
        val leftCount: Int = 0,
        val rightCount: Int = 0,
    ) {
        val totalCount: Int get() = leftCount + rightCount
    }

    private data class Event(
        val notes: List<NoteEvent>,
        val beat: Double,
        val thumb: Double,
    )

    fun detect(notes: List<NoteEvent>, handMode: HandPracticeMode = HandPracticeMode.BOTH): Result {
        val shifted = mutableSetOf<String>()
        val leftCount = if (handMode != HandPracticeMode.RIGHT) {
            detectForHand(notes, Hand.LEFT, shifted)
        } else {
            0
        }
        val rightCount = if (handMode != HandPracticeMode.LEFT) {
            detectForHand(notes, Hand.RIGHT, shifted)
        } else {
            0
        }
        return Result(shiftedNoteIds = shifted, leftCount = leftCount, rightCount = rightCount)
    }

    private fun detectForHand(
        notes: List<NoteEvent>,
        hand: Hand,
        shifted: MutableSet<String>,
    ): Int {
        val ordered = notes
            .filter { it.hand == hand && it.startBeat.isFinite() && it.finger in 1..5 }
            .sortedWith(compareBy<NoteEvent> { it.startBeat }.thenBy { it.midi })

        val direction = if (hand == Hand.RIGHT) 1.0 else -1.0
        val events = mutableListOf<Event>()
        var start = 0
        while (start < ordered.size) {
            val beat = ordered[start].startBeat
            var end = start
            var sum = 0.0
            while (end < ordered.size && ordered[end].startBeat - beat <= 0.03) {
                val note = ordered[end]
                val position = MusicTheory.keyCenterX(note.midi) / MusicTheory.WHITE_KEY_PITCH
                sum += position.toDouble() - direction * (note.finger - 1).toDouble()
                end++
            }
            events.add(Event(ordered.subList(start, end), beat, sum / (end - start).toDouble()))
            start = end
        }

        val first = events.firstOrNull() ?: return 0
        var thumb = first.thumb
        var lastShift: Int? = null
        var count = 0

        for (index in 1 until events.size) {
            val current = events[index]
            val previous = events[index - 1]
            val distance = abs(current.thumb - thumb)
            val substitution = previous.notes.size == 1 && current.notes.size == 1 &&
                previous.notes[0].midi == current.notes[0].midi &&
                previous.notes[0].finger != current.notes[0].finger &&
                distance >= 2.0
            if (!substitution && distance < 2.5) continue

            // Ignore brief finger extensions for grace/ornament tones that immediately return.
            if (!substitution && current.notes.size == 1 && index + 1 < events.size) {
                val next = events[index + 1]
                if (next.beat - current.beat <= 0.6 && abs(next.thumb - thumb) <= 1.2) continue
            }
            // Avoid circling back-to-back notes within one beat unless leaping >= 5 white keys.
            if (lastShift != null && index - lastShift < 2 &&
                current.beat - events[lastShift].beat < 1.0 && distance < 5.0
            ) {
                continue
            }

            for (note in current.notes) shifted.add(note.id)
            thumb = current.thumb
            lastShift = index
            count++
        }
        return count
    }
}
