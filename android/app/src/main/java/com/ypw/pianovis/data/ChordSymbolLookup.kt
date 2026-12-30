package com.ypw.pianovis.data

import com.ypw.pianovis.model.Hand
import com.ypw.pianovis.model.KeySignature
import com.ypw.pianovis.model.MusicTheory
import com.ypw.pianovis.model.NoteEvent
import com.ypw.pianovis.model.PedalEvent
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.round

enum class ChordGroupHand {
    LEFT,
    RIGHT,
    BOTH,
}

data class ChordSymbolGroup(
    val hand: ChordGroupHand,
    val startBeat: Double,
    val anchorId: String,
    val memberIds: Set<String>,
    val symbol: String,
    val centerX: Float,
    val width: Float,
)

data class ChordSymbolLookup(
    val byNoteId: Map<String, ChordSymbolGroup>,
    val singleHandByNoteId: Map<String, ChordSymbolGroup>,
    val combined: List<ChordSymbolGroup>,
) {
    companion object {
        val EMPTY = ChordSymbolLookup(emptyMap(), emptyMap(), emptyList())
    }
}

/**
 * Pure-Kotlin 1:1 port of iOS `ChordSymbolLookup.swift` for waterfall chord capsules.
 */
object ChordSymbolDetector {
    private data class ChordTemplate(val suffix: String, val intervals: IntArray)
    private data class Candidate(val root: Int, val suffix: String)
    private data class RolledCluster(val hand: Hand, val minStart: Double, val notes: List<NoteEvent>)
    private data class TrackedSoundingNote(
        val note: NoteEvent,
        val physicalEnd: Double,
        val pedalEnd: Double,
        val pedalEligible: Boolean,
    )

    private val sharpPitchNames = arrayOf("C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B")
    private val flatPitchNames = arrayOf("C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B")

    private val chordTemplates = listOf(
        ChordTemplate("", intArrayOf(0, 4, 7)),
        ChordTemplate("m", intArrayOf(0, 3, 7)),
        ChordTemplate("dim", intArrayOf(0, 3, 6)),
        ChordTemplate("aug", intArrayOf(0, 4, 8)),
        ChordTemplate("sus4", intArrayOf(0, 5, 7)),
        ChordTemplate("sus2", intArrayOf(0, 2, 7)),
        ChordTemplate("7", intArrayOf(0, 4, 7, 10)),
        ChordTemplate("maj7", intArrayOf(0, 4, 7, 11)),
        ChordTemplate("m7", intArrayOf(0, 3, 7, 10)),
        ChordTemplate("m7b5", intArrayOf(0, 3, 6, 10)),
        ChordTemplate("dim7", intArrayOf(0, 3, 6, 9)),
        ChordTemplate("mMaj7", intArrayOf(0, 3, 7, 11)),
        ChordTemplate("7sus4", intArrayOf(0, 5, 7, 10)),
        ChordTemplate("6", intArrayOf(0, 4, 7, 9)),
        ChordTemplate("m6", intArrayOf(0, 3, 7, 9)),
        ChordTemplate("add9", intArrayOf(0, 2, 4, 7)),
        ChordTemplate("madd9", intArrayOf(0, 2, 3, 7)),
        ChordTemplate("9", intArrayOf(0, 2, 4, 7, 10)),
        ChordTemplate("maj9", intArrayOf(0, 2, 4, 7, 11)),
        ChordTemplate("m9", intArrayOf(0, 2, 3, 7, 10)),
        ChordTemplate("7", intArrayOf(0, 4, 10)),
        ChordTemplate("maj7", intArrayOf(0, 4, 11)),
        ChordTemplate("m7", intArrayOf(0, 3, 10)),
        ChordTemplate("mMaj7", intArrayOf(0, 3, 11)),
    )

    private val rootPositionOnlyShellMasks: Set<Int> = buildSet {
        for (template in chordTemplates.drop(21)) {
            for (root in 0 until 12) {
                var mask = 0
                for (interval in template.intervals) mask = mask or (1 shl ((root + interval) % 12))
                add(mask)
            }
        }
    }

    private val candidatesByMask: Map<Int, List<Candidate>> = buildMap<Int, MutableList<Candidate>> {
        for (template in chordTemplates) {
            for (root in 0 until 12) {
                var mask = 0
                for (interval in template.intervals) mask = mask or (1 shl ((root + interval) % 12))
                getOrPut(mask) { mutableListOf() }.add(Candidate(root, template.suffix))
            }
        }
    }

    private val transientColorSuffixes = setOf("sus2", "sus4", "7sus4", "add9", "madd9", "6", "m6", "aug", "dim")

    private const val BEAT_EPS = 1e-6
    private const val HAND_ANCHOR_WINDOW_BEATS = 0.06
    private const val ROLLED_MAX_STEP_BEATS = 0.14
    private const val ROLLED_MAX_SPREAD_BEATS = 0.30
    private const val ROLLED_MAX_END_DIFF_BEATS = 0.25
    private const val ROLLED_MIN_OVERLAP_BEATS = 0.20
    private const val SHORT_PASSING_MAX_BEATS = 0.50
    private const val SUSTAINED_COLOR_MIN_BEATS = 0.75
    private const val OFFBEAT_TOLERANCE = 0.08
    private const val SYNCOPATED_PEDAL_MAX_LAG = 0.65
    private const val PEDAL_DIRECT_TOUCH_TOLERANCE = 0.025

    fun detectChordSymbol(
        midis: List<Int>,
        keySignature: KeySignature? = null,
        bassMidiOverride: Int? = null,
    ): String? {
        val countWithOverride = midis.size + if (bassMidiOverride != null) 1 else 0
        if (countWithOverride < 3) return null

        var mask = 0
        var bass = Int.MAX_VALUE
        for (midi in midis) {
            mask = mask or (1 shl toPitchClass(midi))
            if (midi < bass) bass = midi
        }
        if (bassMidiOverride != null) {
            mask = mask or (1 shl toPitchClass(bassMidiOverride))
            if (bassMidiOverride < bass) bass = bassMidiOverride
        }

        val matches = candidatesByMask[mask] ?: return null
        if (matches.isEmpty()) return null
        val bassPc = toPitchClass(bass)
        val names = if ((keySignature?.sharps ?: 0) < 0) flatPitchNames else sharpPitchNames

        for (match in matches) {
            if (match.root == bassPc) return names[bassPc] + match.suffix
        }
        if (mask in rootPositionOnlyShellMasks) return null

        val best = matches[0]
        val quality = if (best.suffix == "m7" && (best.root + 10) % 12 == bassPc) "m" else best.suffix
        return "${names[best.root]}$quality/${names[bassPc]}"
    }

    fun buildLookup(
        notes: List<NoteEvent>,
        keySignature: KeySignature,
        pedalEvents: List<PedalEvent> = emptyList(),
    ): ChordSymbolLookup {
        if (notes.isEmpty()) return ChordSymbolLookup.EMPTY

        val byNoteId = HashMap<String, ChordSymbolGroup>()
        val singleHandByNoteId = HashMap<String, ChordSymbolGroup>()
        val combined = mutableListOf<ChordSymbolGroup>()

        val windowBeats = HAND_ANCHOR_WINDOW_BEATS + 1e-9
        val sorted = notes.sortedWith(compareBy<NoteEvent> { it.startBeat }.thenBy { it.midi })
        val pedals = normalizePedals(pedalEvents)
        val pedalEndById = computePedalEnds(sorted, pedals)

        val leftNotes = ArrayList<NoteEvent>(sorted.size / 2)
        val rightNotes = ArrayList<NoteEvent>(sorted.size / 2)
        for (n in sorted) {
            if (n.hand == Hand.LEFT) leftNotes.add(n) else rightNotes.add(n)
        }

        val clusters = ArrayList<RolledCluster>()
        clusters.addAll(groupSameHandRolledOnsets(leftNotes, Hand.LEFT))
        clusters.addAll(groupSameHandRolledOnsets(rightNotes, Hand.RIGHT))
        clusters.sortWith(compareBy<RolledCluster> { it.minStart }.thenBy { if (it.hand == Hand.LEFT) 0 else 1 })
        val onsets = clusters.map { it.notes }

        var tracked = mutableListOf<TrackedSoundingNote>()
        var lastHarmonizedBassPc = -1
        var lastHarmonizedBassMidi = Int.MAX_VALUE

        var idx = 0
        while (idx < onsets.size) {
            val first = onsets[idx]
            val anchor = first.firstOrNull()
            if (anchor == null) {
                idx++
                continue
            }
            val firstLast = first.last()
            val beat = anchor.startBeat
            val firstMaxStart = firstLast.startBeat
            val next = if (idx + 1 < onsets.size) onsets[idx + 1] else null
            val nextMaxStart = next?.lastOrNull()?.startBeat ?: Double.POSITIVE_INFINITY
            val eitherRolled = firstMaxStart > beat + windowBeats ||
                (next != null && nextMaxStart > next[0].startBeat + windowBeats)

            val simultaneous = next != null && (
                nextMaxStart <= beat + windowBeats ||
                    (eitherRolled &&
                        next[0].hand != anchor.hand &&
                        next[0].startBeat <= firstMaxStart + windowBeats &&
                        nextMaxStart <= beat + 0.32 + 1e-9)
                )

            val attacks: List<List<NoteEvent>>
            if (simultaneous && next != null) {
                attacks = listOf(first, next)
                idx += 2
            } else {
                attacks = listOf(first)
                idx++
            }

            tracked = tracked.filterTo(mutableListOf()) { item ->
                item.physicalEnd > beat + 1e-9 || (item.pedalEligible && item.pedalEnd > beat + 1e-9)
            }

            val freshNotes = if (attacks.size == 2) attacks[0] + attacks[1] else attacks[0]
            val freshLeftNotes = freshNotes.filter { it.hand == Hand.LEFT }
            if (freshLeftNotes.isNotEmpty()) {
                val freshLeftMin = minMidi(freshLeftNotes)
                var pedaledOnlyLeftMin = Int.MAX_VALUE
                for (item in tracked) {
                    if (item.note.hand == Hand.LEFT && item.physicalEnd <= beat + 1e-9 && item.note.midi < pedaledOnlyLeftMin) {
                        pedaledOnlyLeftMin = item.note.midi
                    }
                }
                if (freshLeftMin < pedaledOnlyLeftMin) {
                    tracked = tracked.filterTo(mutableListOf()) { it.physicalEnd > beat + 1e-9 }
                }
            }

            val soundingContextNotes = tracked.map { it.note }
            val allSoundingNotes = soundingContextNotes + freshNotes
            val trueBassMidi = minMidi(allSoundingNotes)
            val trueBassPc = toPitchClass(trueBassMidi)
            val bassChanged = trueBassMidi != lastHarmonizedBassMidi ||
                trueBassPc != lastHarmonizedBassPc ||
                freshLeftNotes.any { it.midi <= trueBassMidi }

            var recognized = false
            for (attack in attacks) {
                val attackAnchor = attack.firstOrNull() ?: continue
                val attackHand = if (attackAnchor.hand == Hand.LEFT) ChordGroupHand.LEFT else ChordGroupHand.RIGHT
                val singleGroup = recognize(attack, attackAnchor, attackHand, keySignature, null) ?: continue
                for (memberId in singleGroup.memberIds) singleHandByNoteId[memberId] = singleGroup

                val attackMinMidi = minMidi(attack)
                var twoHandGroup: ChordSymbolGroup? = singleGroup
                if (trueBassMidi < attackMinMidi) {
                    twoHandGroup = recognize(attack, attackAnchor, attackHand, keySignature, trueBassMidi)
                    if (twoHandGroup == null) {
                        val fullSymbol = detectChordSymbol(allSoundingNotes.map { it.midi }, keySignature)
                        if (fullSymbol != null) {
                            twoHandGroup = makeGroup(attack, attackAnchor, attackHand, fullSymbol)
                        }
                    }
                    if (twoHandGroup != null &&
                        isTransientColorSymbol(twoHandGroup.symbol) &&
                        !isSubstantialColorAttack(beat, freshNotes, simultaneous, twoHandGroup.symbol)
                    ) {
                        twoHandGroup = null
                    }
                }

                if (twoHandGroup != null) {
                    for (memberId in twoHandGroup.memberIds) byNoteId[memberId] = twoHandGroup
                    recognized = true
                    lastHarmonizedBassMidi = trueBassMidi
                    lastHarmonizedBassPc = trueBassPc
                }
            }

            val hasContext = soundingContextNotes.isNotEmpty()
            if (!recognized && (simultaneous || hasContext)) {
                val isShortSingleRightPassing = !simultaneous &&
                    freshNotes.size == 1 &&
                    freshNotes[0].hand == Hand.RIGHT &&
                    freshNotes[0].durationBeats <= SHORT_PASSING_MAX_BEATS + BEAT_EPS

                val suppressStaticMelodyFlicker = isShortSingleRightPassing &&
                    !bassChanged &&
                    lastHarmonizedBassPc == trueBassPc

                if (!suppressStaticMelodyFlicker) {
                    val freshMinMidi = minMidi(freshNotes)
                    val bassOverride = if (trueBassMidi < freshMinMidi) trueBassMidi else null
                    var joint: ChordSymbolGroup? = null

                    if (simultaneous && bassOverride == null && freshNotes.size >= 3) {
                        val sym = detectChordSymbol(freshNotes.map { it.midi }, keySignature)
                        if (sym != null) joint = makeGroup(freshNotes, anchor, ChordGroupHand.BOTH, sym)
                    }

                    if (joint == null && hasContext) {
                        var sym = detectChordSymbol(allSoundingNotes.map { it.midi }, keySignature)
                        var memberNotes = allSoundingNotes

                        if (sym == null || isTransientColorSymbol(sym)) {
                            val leftAndFresh = soundingContextNotes.filter { it.hand == Hand.LEFT } + freshNotes
                            if (leftAndFresh.size >= 3) {
                                val cleanSym = detectChordSymbol(leftAndFresh.map { it.midi }, keySignature)
                                if (cleanSym != null && (sym == null || !isTransientColorSymbol(cleanSym))) {
                                    sym = cleanSym
                                    memberNotes = leftAndFresh
                                }
                            }
                        }

                        if ((sym == null || isTransientColorSymbol(sym)) && freshLeftNotes.isNotEmpty()) {
                            val leftOnly = soundingContextNotes.filter { it.hand == Hand.LEFT } + freshLeftNotes
                            if (leftOnly.size >= 3) {
                                val leftSym = detectChordSymbol(leftOnly.map { it.midi }, keySignature)
                                if (leftSym != null && (sym == null || !isTransientColorSymbol(leftSym))) {
                                    sym = leftSym
                                    memberNotes = leftOnly
                                }
                            }
                        }

                        if (sym != null && memberNotes.isNotEmpty()) {
                            val firstHand = memberNotes[0].hand
                            val groupHand = if (memberNotes.all { it.hand == firstHand }) {
                                if (firstHand == Hand.LEFT) ChordGroupHand.LEFT else ChordGroupHand.RIGHT
                            } else {
                                ChordGroupHand.BOTH
                            }
                            joint = makeGroup(memberNotes, anchor, groupHand, sym)
                        }
                    }

                    if (joint != null &&
                        isTransientColorSymbol(joint.symbol) &&
                        !isSubstantialColorAttack(beat, freshNotes, simultaneous, joint.symbol)
                    ) {
                        joint = null
                    }

                    if (joint != null) {
                        combined.add(joint)
                        lastHarmonizedBassMidi = trueBassMidi
                        lastHarmonizedBassPc = trueBassPc
                    }
                }
            }

            for (attack in attacks) {
                val isMultiNoteRight = attack.firstOrNull()?.hand == Hand.RIGHT && attack.size >= 2
                for (note in attack) {
                    val physicalEnd = note.startBeat + note.durationBeats
                    val pedalEnd = pedalEndById[note.id] ?: physicalEnd
                    val pedalEligible = note.hand == Hand.LEFT || isMultiNoteRight ||
                        note.durationBeats >= SUSTAINED_COLOR_MIN_BEATS - BEAT_EPS
                    tracked.add(TrackedSoundingNote(note, physicalEnd, pedalEnd, pedalEligible))
                }
            }
        }

        return ChordSymbolLookup(byNoteId, singleHandByNoteId, combined)
    }

    private fun toPitchClass(midi: Int): Int = ((midi % 12) + 12) % 12

    private fun minMidi(notes: List<NoteEvent>): Int {
        var result = Int.MAX_VALUE
        for (n in notes) if (n.midi < result) result = n.midi
        return result
    }

    private fun extractChordSuffix(symbol: String): String {
        val base = symbol.substringBefore('/')
        var cursor = 0
        if (cursor < base.length && base[cursor] in 'A'..'G') {
            cursor++
            if (cursor < base.length && (base[cursor] == '#' || base[cursor] == 'b')) cursor++
        }
        return base.substring(cursor)
    }

    private fun isTransientColorSymbol(symbol: String): Boolean =
        extractChordSuffix(symbol) in transientColorSuffixes

    private fun isOffbeat(beat: Double): Boolean = abs(beat - round(beat)) > OFFBEAT_TOLERANCE

    private fun isSubstantialColorAttack(
        beat: Double,
        fresh: List<NoteEvent>,
        simultaneous: Boolean,
        symbol: String,
    ): Boolean {
        var maxDur = 0.0
        var minDur = Double.POSITIVE_INFINITY
        for (n in fresh) {
            if (n.durationBeats > maxDur) maxDur = n.durationBeats
            if (n.durationBeats < minDur) minDur = n.durationBeats
        }
        val isSlash = symbol.contains('/')
        if (!isSlash && fresh.size >= 3 && minDur >= 0.45 - BEAT_EPS && maxDur >= 0.50 - BEAT_EPS) {
            return true
        }
        val rightFresh = fresh.filter { it.hand == Hand.RIGHT }
        val melodySustained = if (rightFresh.isNotEmpty()) {
            rightFresh.any { it.durationBeats >= SUSTAINED_COLOR_MIN_BEATS - BEAT_EPS }
        } else {
            maxDur >= SUSTAINED_COLOR_MIN_BEATS - BEAT_EPS
        }
        if (melodySustained && (!isOffbeat(beat) || fresh.size >= 3)) return true
        if (simultaneous && !isOffbeat(beat) && minDur >= SUSTAINED_COLOR_MIN_BEATS - BEAT_EPS) return true
        return false
    }

    private fun normalizePedals(pedalEvents: List<PedalEvent>): List<PedalEvent> {
        if (pedalEvents.isEmpty()) return emptyList()
        val valid = pedalEvents
            .filter { it.startBeat.isFinite() && it.endBeat.isFinite() && it.endBeat > it.startBeat + BEAT_EPS }
            .sortedWith(compareBy<PedalEvent> { it.startBeat }.thenBy { it.endBeat })
        if (valid.size <= 1) return valid
        val merged = mutableListOf(valid[0])
        for (i in 1 until valid.size) {
            val prev = merged.last()
            val cur = valid[i]
            if (cur.startBeat <= prev.endBeat + BEAT_EPS) {
                merged[merged.lastIndex] = prev.copy(endBeat = max(prev.endBeat, cur.endBeat))
            } else {
                merged.add(cur)
            }
        }
        return merged
    }

    private fun computePedalEnds(sortedNotes: List<NoteEvent>, pedals: List<PedalEvent>): Map<String, Double> {
        if (pedals.isEmpty()) return emptyMap()
        val result = HashMap<String, Double>()
        val leftNotes = sortedNotes.filter { it.hand == Hand.LEFT }
        var pedalCursor = 0

        for (note in sortedNotes) {
            val start = note.startBeat
            val end = start + note.durationBeats
            while (pedalCursor < pedals.size && pedals[pedalCursor].endBeat <= start + BEAT_EPS) {
                pedalCursor++
            }
            var extendedEnd = end
            var directlyCaptured = false
            var pIdx = pedalCursor
            while (pIdx < pedals.size) {
                val p = pedals[pIdx]
                if (p.startBeat > end + PEDAL_DIRECT_TOUCH_TOLERANCE) break
                if (p.endBeat > start + BEAT_EPS) {
                    extendedEnd = max(extendedEnd, p.endBeat)
                    directlyCaptured = true
                }
                pIdx++
            }
            if (!directlyCaptured && note.hand == Hand.LEFT && pedalCursor < pedals.size) {
                val nextPedal = pedals[pedalCursor]
                val prevPedalEnd = if (pedalCursor > 0) pedals[pedalCursor - 1].endBeat else Double.NEGATIVE_INFINITY
                val lag = nextPedal.startBeat - start
                if (lag > 0 && lag <= SYNCOPATED_PEDAL_MAX_LAG + BEAT_EPS && prevPedalEnd <= start + 0.05 + BEAT_EPS) {
                    var supersededByLowerBass = false
                    for (other in leftNotes) {
                        if (other.startBeat <= start + BEAT_EPS) continue
                        if (other.startBeat > nextPedal.startBeat + BEAT_EPS) break
                        if (other.midi <= note.midi) {
                            supersededByLowerBass = true
                            break
                        }
                    }
                    if (!supersededByLowerBass) extendedEnd = max(extendedEnd, nextPedal.endBeat)
                }
            }
            if (extendedEnd > end + BEAT_EPS) result[note.id] = extendedEnd
        }
        return result
    }

    private fun makeGroup(
        notes: List<NoteEvent>,
        anchor: NoteEvent,
        hand: ChordGroupHand,
        symbol: String,
    ): ChordSymbolGroup {
        var loMidi = Int.MAX_VALUE
        var hiMidi = Int.MIN_VALUE
        for (n in notes) {
            if (n.midi < loMidi) loMidi = n.midi
            if (n.midi > hiMidi) hiMidi = n.midi
        }
        val loSpec = MusicTheory.keyGeometrySpec(loMidi)
        val hiSpec = MusicTheory.keyGeometrySpec(hiMidi)
        val leftEdge = loSpec.x - loSpec.width * 0.5f
        val rightEdge = hiSpec.x + hiSpec.width * 0.5f
        return ChordSymbolGroup(
            hand = hand,
            startBeat = anchor.startBeat,
            anchorId = anchor.id,
            memberIds = notes.mapTo(HashSet()) { it.id },
            symbol = symbol,
            centerX = (leftEdge + rightEdge) * 0.5f,
            width = max(0.24f, rightEdge - leftEdge),
        )
    }

    private fun recognize(
        notes: List<NoteEvent>,
        anchor: NoteEvent,
        hand: ChordGroupHand,
        keySignature: KeySignature,
        bassMidiOverride: Int?,
    ): ChordSymbolGroup? {
        if (notes.size + (if (bassMidiOverride != null) 1 else 0) < 3) return null
        val symbol = detectChordSymbol(notes.map { it.midi }, keySignature, bassMidiOverride) ?: return null
        return makeGroup(notes, anchor, hand, symbol)
    }

    private fun groupSameHandRolledOnsets(sortedHandNotes: List<NoteEvent>, hand: Hand): List<RolledCluster> {
        if (sortedHandNotes.isEmpty()) return emptyList()
        val buckets = mutableListOf<List<NoteEvent>>()
        var idx = 0
        while (idx < sortedHandNotes.size) {
            val start = sortedHandNotes[idx].startBeat
            val bucket = mutableListOf<NoteEvent>()
            while (idx < sortedHandNotes.size && sortedHandNotes[idx].startBeat - start <= HAND_ANCHOR_WINDOW_BEATS + BEAT_EPS) {
                bucket.add(sortedHandNotes[idx])
                idx++
            }
            buckets.add(bucket)
        }

        val clusters = mutableListOf<RolledCluster>()
        var bIdx = 0
        while (bIdx < buckets.size) {
            val first = buckets[bIdx]
            val notes = first.toMutableList()
            val minStart = first[0].startBeat
            var maxStart = first.last().startBeat
            var minMidi = first.minOf { it.midi }
            var maxMidi = first.maxOf { it.midi }
            var minEnd = first.minOf { it.endBeat }
            var maxEnd = first.maxOf { it.endBeat }

            var nextIdx = bIdx + 1
            while (nextIdx < buckets.size) {
                val candidate = buckets[nextIdx]
                val bMinStart = candidate[0].startBeat
                val bMaxStart = candidate.last().startBeat
                val step = bMinStart - maxStart
                val spread = bMaxStart - minStart
                if (step > ROLLED_MAX_STEP_BEATS + BEAT_EPS || spread > ROLLED_MAX_SPREAD_BEATS + BEAT_EPS) break
                if (candidate.any { bn -> notes.any { it.midi == bn.midi } }) break

                val bMinMidi = candidate.minOf { it.midi }
                val bMaxMidi = candidate.maxOf { it.midi }
                val bMinEnd = candidate.minOf { it.endBeat }
                val bMaxEnd = candidate.maxOf { it.endBeat }
                val nextMinMidi = min(minMidi, bMinMidi)
                val nextMaxMidi = max(maxMidi, bMaxMidi)
                val nextMinEnd = min(minEnd, bMinEnd)
                val nextMaxEnd = max(maxEnd, bMaxEnd)
                val shared = nextMinEnd - bMaxStart
                val endDiff = nextMaxEnd - nextMinEnd
                val validRoll = (notes.size + candidate.size <= 5) &&
                    (nextMaxMidi - nextMinMidi <= 13) &&
                    shared >= ROLLED_MIN_OVERLAP_BEATS - BEAT_EPS &&
                    endDiff <= ROLLED_MAX_END_DIFF_BEATS + BEAT_EPS
                if (!validRoll) break

                notes.addAll(candidate)
                maxStart = bMaxStart
                minMidi = nextMinMidi
                maxMidi = nextMaxMidi
                minEnd = nextMinEnd
                maxEnd = nextMaxEnd
                nextIdx++
            }
            clusters.add(RolledCluster(hand, minStart, notes))
            bIdx = nextIdx
        }
        return clusters
    }
}
