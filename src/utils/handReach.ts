import type { Hand, NoteEvent } from '../types/piano';

/** Maximum physically playable single-hand span in semitones before rescue/release. */
export const MAX_HAND_SPAN_SEMITONES = 13;

/** Maximum combined span when keeping earlier sustained chords alongside newer attacks. */
export const MAX_CROSS_BEAT_SPAN_SEMITONES = 10;

/** Maximum span permitted when dynamically rescuing edge notes onto the opposite hand. */
export const OTHER_HAND_RESCUE_MAX_SPAN = 12;

/** Maximum distance from a rescued note to the receiving hand's nearest active note. */
export const MAX_RESCUE_GAP_SEMITONES = 9;

/** Lowest MIDI pitch the right hand may dynamically rescue from the left hand (E3). */
export const MIN_RIGHT_RESCUE_MIDI = 52;

/** Highest MIDI pitch the left hand may dynamically rescue from the right hand (C5). */
export const MAX_LEFT_RESCUE_MIDI = 72;

/** Anchor window (beats) treating near-simultaneous attacks as a single chord onset. */
export const HAND_ANCHOR_WINDOW_BEATS = 0.06;

/** Allow a rounded eighth of a beat in an otherwise tightly connected roll. */
export const ROLLED_CHORD_MAX_STEP_BEATS = 0.14;
export const ROLLED_CHORD_TIGHT_STEP_BEATS = 0.12;

/** Maximum total onset spread (beats) from the first to last note of a rolled chord. */
export const ROLLED_CHORD_MAX_SPREAD_BEATS = 0.3;

/** Maximum onset gap (beats) between adjacent steps of a slow broken-chord / arpeggio buildup. */
export const BROKEN_CHORD_MAX_STEP_BEATS = 0.55;

/** Maximum total onset spread (beats) from first to last note of a slow broken-chord buildup. */
export const BROKEN_CHORD_MAX_SPREAD_BEATS = 1.6;

/** Maximum combined span (semitones) for a slow broken-chord buildup held together (1 octave). */
export const BROKEN_CHORD_MAX_SPAN_SEMITONES = 12;

/** Maximum release-time difference (beats) for rolled chord tones held together as one chord. */
export const ROLLED_CHORD_MAX_END_DIFF_BEATS = 0.25;

/** Minimum shared sustain overlap (beats) after the latest onset for monotonically rolled chords. */
export const ROLLED_CHORD_MIN_OVERLAP_BEATS = 0.2;

/** Maximum number of simultaneous keys pressed by one hand. */
export const MAX_HAND_POLYPHONY = 5;

const BEAT_EPS = 1e-6;

/**
 * Restore a quiet ascending accompaniment split by a pitch-based hand boundary.
 * Decide before playback so practice filters and visual cues agree from attack
 * to release. Only borrow from below a distinct, louder upper voice.
 */
export function assignRolledVoices(notes: NoteEvent[]): NoteEvent[] {
  let result = notes;
  let heldUntil = -Infinity;
  const end = (n: NoteEvent) => n.startBeat + n.durationBeats;
  for (let i = 0; i < notes.length; i++) {
    const first = notes[i];
    const second = notes[i + 1];
    const reversed = second && second.startBeat === first.startBeat && first.hand === 'right';
    const bass = reversed ? second : first;
    const top = reversed ? first : second;
    const hasSustain = heldUntil > bass.startBeat + BEAT_EPS;
    heldUntil = Math.max(heldUntil, end(first));
    if (hasSustain || !top || bass.hand !== 'left' || top.hand !== 'right' ||
        bass.isCrossover || top.isCrossover || top.startBeat - bass.startBeat > HAND_ANCHOR_WINDOW_BEATS ||
        top.velocity - bass.velocity < 0.1) continue;

    let last = bass;
    let minEnd = end(bass);
    let maxEnd = minEnd;
    let j = i + 2;
    for (; j < notes.length && j - i <= MAX_HAND_POLYPHONY; j++) {
      const n = notes[j];
      const gap = n.startBeat - last.startBeat;
      if (gap <= BEAT_EPS || gap > ROLLED_CHORD_MAX_STEP_BEATS + BEAT_EPS ||
          n.startBeat - bass.startBeat > ROLLED_CHORD_MAX_SPREAD_BEATS + BEAT_EPS ||
          n.isCrossover || n.midi <= last.midi || n.midi >= top.midi ||
          n.midi > MAX_LEFT_RESCUE_MIDI || n.midi - bass.midi > MAX_CROSS_BEAT_SPAN_SEMITONES ||
          Math.abs(n.velocity - bass.velocity) > 0.06) break;
      minEnd = Math.min(minEnd, end(n));
      maxEnd = Math.max(maxEnd, end(n));
      last = n;
    }
    if (j - i < 4 || last.hand !== 'right' || end(top) <= last.startBeat ||
        maxEnd - minEnd > ROLLED_CHORD_MAX_END_DIFF_BEATS + BEAT_EPS ||
        minEnd - last.startBeat < ROLLED_CHORD_MIN_OVERLAP_BEATS ||
        (notes[j] && notes[j].startBeat <= bass.startBeat + ROLLED_CHORD_MAX_SPREAD_BEATS)) continue;
    // Leave the original split if the bass hand has to leave before the roll ends.
    let k = j;
    while (k < notes.length && notes[k].startBeat < maxEnd - BEAT_EPS && notes[k].hand === 'right') k++;
    if (k < notes.length && notes[k].startBeat < maxEnd - BEAT_EPS) continue;

    if (result === notes) result = notes.slice();
    for (let k = i + 2; k < j; k++) {
      if (notes[k].hand === 'right') result[k] = { ...notes[k], hand: 'left' };
    }
  }

  // Pass 2: Restore quiet accompaniment dyads / continuous 8th-note arpeggios
  // split across C4 by a pitch cutoff while the right hand holds a louder,
  // higher melody note. Keeps LH/RH practice views and 3D hands consistent.
  let out = result;
  const setLeft = (idx: number) => {
    if (out === notes) out = notes.slice();
    if (out[idx].hand !== 'left') out[idx] = { ...out[idx], hand: 'left' };
  };

  interface BeatGroup {
    beat: number;
    indices: number[];
  }
  const groups: BeatGroup[] = [];
  for (let i = 0; i < out.length; i++) {
    const b = out[i].startBeat;
    const last = groups[groups.length - 1];
    if (last && Math.abs(b - last.beat) <= HAND_ANCHOR_WINDOW_BEATS) {
      last.indices.push(i);
    } else {
      groups.push({ beat: b, indices: [i] });
    }
  }

  const activeRight: NoteEvent[] = [];
  const activeLeft: NoteEvent[] = [];
  let prevLeftBeat = -Infinity;
  let prevLeftMaxEnd = -Infinity;
  let prevLeftMaxMidi = -Infinity;
  let prevLeftVel = 0;

  for (let g = 0; g < groups.length; g++) {
    const { beat, indices } = groups[g];
    for (let i = activeRight.length - 1; i >= 0; i--) {
      if (end(activeRight[i]) <= beat + BEAT_EPS) activeRight.splice(i, 1);
    }
    for (let i = activeLeft.length - 1; i >= 0; i--) {
      if (end(activeLeft[i]) <= beat + BEAT_EPS) activeLeft.splice(i, 1);
    }

    const leftIdx: number[] = [];
    const rightIdx: number[] = [];
    for (const idx of indices) {
      if (out[idx].hand === 'left') leftIdx.push(idx);
      else rightIdx.push(idx);
    }

    // Held higher, louder melody notes started strictly before this bucket.
    let topHeldMidi = -Infinity;
    let topHeldVel = -Infinity;
    for (const h of activeRight) {
      if (h.startBeat < beat - BEAT_EPS && end(h) > beat + BEAT_EPS) {
        if (h.midi > topHeldMidi) topHeldMidi = h.midi;
        if (h.velocity > topHeldVel) topHeldVel = h.velocity;
      }
    }

    const movedToLeft: number[] = [];

    if (leftIdx.length > 0 && rightIdx.length > 0 && topHeldMidi > -Infinity) {
      // Sub-rule 2a: simultaneous split accompaniment dyad (e.g. L:C4 + R:E4) under held RH melody.
      let lMin = Infinity;
      let lMax = -Infinity;
      let curMinVel = Infinity;
      let curMaxVel = -Infinity;
      const usedMidis = new Set<number>();
      for (const n of activeLeft) {
        if (n.midi < lMin) lMin = n.midi;
        if (n.midi > lMax) lMax = n.midi;
        usedMidis.add(n.midi);
      }
      let freshLMin = Infinity;
      for (const idx of leftIdx) {
        const n = out[idx];
        if (n.midi < freshLMin) freshLMin = n.midi;
        if (n.midi < lMin) lMin = n.midi;
        if (n.midi > lMax) lMax = n.midi;
        if (n.velocity < curMinVel) curMinVel = n.velocity;
        if (n.velocity > curMaxVel) curMaxVel = n.velocity;
        usedMidis.add(n.midi);
      }
      const sortedRight = rightIdx.slice().sort((a, b) => out[a].midi - out[b].midi);

      let countFresh = leftIdx.length;
      let countTotal = activeLeft.length + leftIdx.length;
      let curMin = lMin;
      let curMax = lMax;
      for (const idx of sortedRight) {
        const n = out[idx];
        const nextMinVel = Math.min(curMinVel, n.velocity);
        const nextMaxVel = Math.max(curMaxVel, n.velocity);
        const eligible =
          !n.isCrossover &&
          n.midi <= 69 &&
          n.midi > freshLMin &&
          n.midi - freshLMin <= 9 &&
          !usedMidis.has(n.midi) &&
          nextMaxVel - nextMinVel <= 0.08 &&
          activeRight.some(
            h =>
              h.startBeat < beat - BEAT_EPS &&
              end(h) > beat + BEAT_EPS &&
              h.midi >= n.midi + 2 &&
              h.velocity >= n.velocity + 0.08,
          );
        if (!eligible) break;
        const nextMin = Math.min(curMin, n.midi);
        const nextMax = Math.max(curMax, n.midi);
        if (
          countFresh + 1 <= 4 &&
          countTotal + 1 <= MAX_HAND_POLYPHONY &&
          nextMax - nextMin <= MAX_CROSS_BEAT_SPAN_SEMITONES &&
          nextMax - freshLMin <= MAX_CROSS_BEAT_SPAN_SEMITONES
        ) {
          movedToLeft.push(idx);
          countFresh++;
          countTotal++;
          curMin = nextMin;
          curMax = nextMax;
          curMinVel = nextMinVel;
          curMaxVel = nextMaxVel;
          usedMidis.add(n.midi);
        } else {
          break;
        }
      }
    } else if (
      leftIdx.length === 0 &&
      rightIdx.length >= 1 &&
      rightIdx.length <= 2 &&
      activeLeft.length === 0 &&
      prevLeftMaxEnd <= beat + 0.08 &&
      beat - prevLeftBeat > ROLLED_CHORD_MAX_STEP_BEATS + BEAT_EPS &&
      beat - prevLeftBeat <= 0.60 &&
      topHeldMidi > -Infinity
    ) {
      // Sub-rule 2b: quiet LH arpeggio / descending thirds continuing above C4 under held RH melody.
      const rNotes = rightIdx.map(idx => out[idx]);
      let rMin = Infinity;
      let rMax = -Infinity;
      let rMaxVel = -Infinity;
      let valid = true;
      for (const n of rNotes) {
        if (
          n.isCrossover ||
          n.midi > 69 ||
          n.durationBeats < 0.15 ||
          Math.abs(n.velocity - prevLeftVel) > 0.07
        ) {
          valid = false;
          break;
        }
        if (n.midi < rMin) rMin = n.midi;
        if (n.midi > rMax) rMax = n.midi;
        if (n.velocity > rMaxVel) rMaxVel = n.velocity;
      }
      if (
        valid &&
        rMax - rMin <= 5 &&
        rMin - prevLeftMaxMidi >= -5 &&
        rMin - prevLeftMaxMidi <= 7 &&
        topHeldMidi >= rMax + 2 &&
        topHeldVel >= rMaxVel + 0.08
      ) {
        for (const idx of rightIdx) movedToLeft.push(idx);
      }
    }

    if (movedToLeft.length > 0) {
      for (const idx of movedToLeft) setLeft(idx);
    }

    const finalLeft = indices.filter(idx => out[idx].hand === 'left');
    const finalRight = indices.filter(idx => out[idx].hand === 'right');
    if (finalLeft.length > 0) {
      let maxEnd = -Infinity;
      let maxMidi = -Infinity;
      let velSum = 0;
      for (const idx of finalLeft) {
        const n = out[idx];
        activeLeft.push(n);
        if (end(n) > maxEnd) maxEnd = end(n);
        if (n.midi > maxMidi) maxMidi = n.midi;
        velSum += n.velocity;
      }
      prevLeftBeat = beat;
      prevLeftMaxEnd = maxEnd;
      prevLeftMaxMidi = maxMidi;
      prevLeftVel = velSum / finalLeft.length;
    }
    for (const idx of finalRight) {
      activeRight.push(out[idx]);
    }
  }

  // Pass 3: Restore sustained LH open-octave/power-chord tops (rolled or simultaneous)
  // split across a pitch cutoff while RH moves far above (>= 11 semitones, or >= 10 with
  // a simultaneous octave+ upper voice) so RH physically cannot hold the note.
  const activeLhIdx: number[] = [];
  for (let idx = 0; idx < out.length; idx++) {
    const r = out[idx];
    const rStart = r.startBeat;
    const rEnd = end(r);
    for (let k = activeLhIdx.length - 1; k >= 0; k--) {
      if (end(out[activeLhIdx[k]]) <= rStart + BEAT_EPS) activeLhIdx.splice(k, 1);
    }
    if (r.hand === 'left') {
      activeLhIdx.push(idx);
      continue;
    }
    if (r.isCrossover || r.midi > MAX_LEFT_RESCUE_MIDI || r.durationBeats < 0.75) continue;

    // Protect genuine RH chords: abort if another simultaneous RH note sits within 9 semitones.
    let nearRhChord = false;
    for (let j = idx - 1; j >= 0 && out[j].startBeat >= rStart - HAND_ANCHOR_WINDOW_BEATS - BEAT_EPS; j--) {
      const m = out[j];
      if (m.hand === 'right' && Math.abs(m.midi - r.midi) <= 9) {
        nearRhChord = true;
        break;
      }
    }
    if (!nearRhChord) {
      for (let j = idx + 1; j < out.length && out[j].startBeat <= rStart + HAND_ANCHOR_WINDOW_BEATS + BEAT_EPS; j++) {
        const m = out[j];
        if (m.hand === 'right' && Math.abs(m.midi - r.midi) <= 9) {
          nearRhChord = true;
          break;
        }
      }
    }
    if (nearRhChord) continue;

    // Collect matching LH chord tones sharing the same release time and similar velocity.
    const lh: NoteEvent[] = [];
    const lhIdxSet = new Set<number>();
    let lMinMidi = Infinity;
    let lMaxMidi = -Infinity;
    let lMinStart = Infinity;
    let lMaxStart = -Infinity;
    let dupMidi = false;
    const scanStartBeat = rStart - ROLLED_CHORD_MAX_SPREAD_BEATS - BEAT_EPS;
    const scanEndBeat = rStart + HAND_ANCHOR_WINDOW_BEATS + BEAT_EPS;
    let firstScan = idx;
    while (firstScan > 0 && out[firstScan - 1].startBeat >= scanStartBeat) firstScan--;
    for (let j = firstScan; j < out.length && out[j].startBeat <= scanEndBeat; j++) {
      if (j === idx) continue;
      const m = out[j];
      if (m.hand !== 'left' || m.isCrossover) continue;
      if (m.midi === r.midi) {
        dupMidi = true;
        break;
      }
      if (
        m.midi < r.midi &&
        m.durationBeats >= 0.75 &&
        Math.abs(end(m) - rEnd) <= ROLLED_CHORD_MAX_END_DIFF_BEATS + BEAT_EPS &&
        Math.abs(m.velocity - r.velocity) <= 0.10
      ) {
        lh.push(m);
        lhIdxSet.add(j);
        if (m.midi < lMinMidi) lMinMidi = m.midi;
        if (m.midi > lMaxMidi) lMaxMidi = m.midi;
        if (m.startBeat < lMinStart) lMinStart = m.startBeat;
        if (m.startBeat > lMaxStart) lMaxStart = m.startBeat;
      }
    }
    if (
      dupMidi ||
      lh.length < 1 ||
      lh.length > 3 ||
      r.midi - lMinMidi > OTHER_HAND_RESCUE_MAX_SPAN
    ) {
      continue;
    }

    // Rolled-chord geometry guard when `r` starts after the LH chord tones.
    if (rStart > lMaxStart + HAND_ANCHOR_WINDOW_BEATS + BEAT_EPS) {
      if (r.midi <= lMaxMidi || rStart - lMinStart > ROLLED_CHORD_MAX_SPREAD_BEATS + BEAT_EPS) {
        continue;
      }
      const combinedStarts = lh.map(m => m.startBeat);
      combinedStarts.push(rStart);
      combinedStarts.sort((a, b) => a - b);
      let rollStepOk = true;
      for (let k = 1; k < combinedStarts.length; k++) {
        if (combinedStarts[k] - combinedStarts[k - 1] > ROLLED_CHORD_MAX_STEP_BEATS + BEAT_EPS) {
          rollStepOk = false;
          break;
        }
      }
      if (!rollStepOk) continue;
    }

    // LH availability guard: no new LH attack before release, and earlier sustains stay within span/polyphony.
    let lhBusy = false;
    const busyEnd = rEnd - ROLLED_CHORD_MAX_END_DIFF_BEATS - BEAT_EPS;
    for (let j = idx + 1; j < out.length && out[j].startBeat < busyEnd; j++) {
      if (out[j].hand === 'left' && out[j].startBeat > rStart + HAND_ANCHOR_WINDOW_BEATS + BEAT_EPS) {
        lhBusy = true;
        break;
      }
    }
    if (lhBusy) continue;

    let earlierCount = 0;
    let combinedMin = lMinMidi;
    let combinedMax = r.midi;
    for (let k = 0; k < activeLhIdx.length; k++) {
      const aj = activeLhIdx[k];
      if (lhIdxSet.has(aj)) continue;
      const m = out[aj];
      if (m.startBeat < lMinStart - HAND_ANCHOR_WINDOW_BEATS - BEAT_EPS && end(m) > rStart + BEAT_EPS) {
        earlierCount++;
        if (m.midi < combinedMin) combinedMin = m.midi;
        if (m.midi > combinedMax) combinedMax = m.midi;
      }
    }
    if (
      earlierCount + lh.length + 1 > 4 ||
      combinedMax - combinedMin > OTHER_HAND_RESCUE_MAX_SPAN
    ) {
      continue;
    }

    // RH physical impossibility guard: while `r` sustains, RH plays strictly later notes too high to keep holding `r`.
    let hasSimHigh = false;
    for (let j = firstScan; j < out.length && out[j].startBeat <= scanEndBeat; j++) {
      if (j === idx) continue;
      const m = out[j];
      if (m.hand === 'right' && !m.isCrossover && m.midi >= r.midi + 12) {
        hasSimHigh = true;
        break;
      }
    }
    let impossibleForRh = false;
    const sustainCheckStart = rStart + HAND_ANCHOR_WINDOW_BEATS + BEAT_EPS;
    const sustainCheckEnd = rEnd - 0.10;
    for (let j = idx + 1; j < out.length && out[j].startBeat < sustainCheckEnd; j++) {
      const h = out[j];
      if (h.hand !== 'right' || h.isCrossover || h.startBeat <= sustainCheckStart) continue;
      if (h.midi >= r.midi + 11 || (hasSimHigh && h.midi >= r.midi + 10)) {
        impossibleForRh = true;
        break;
      }
    }
    if (!impossibleForRh) continue;

    setLeft(idx);
    activeLhIdx.push(idx);
  }

  // Pass 4: Restore sustained mid-register arpeggio top notes split onto RH when they
  // immediately continue a preceding LH 8th-note arpeggio, LH stays idle throughout the
  // sustain, and RH plays >= 2 moving strictly-higher onset groups reaching far above.
  for (let idx = 0; idx < out.length; idx++) {
    const r = out[idx];
    if (r.hand !== 'right' || r.isCrossover || r.midi > MAX_LEFT_RESCUE_MIDI || r.durationBeats < 1.0) {
      continue;
    }
    const rStart = r.startBeat;
    const rEnd = end(r);

    // 1. Onset exclusivity: no simultaneous RH note within <= 9 semitones, no simultaneous LH note.
    let onsetConflict = false;
    for (let j = idx - 1; j >= 0 && out[j].startBeat >= rStart - HAND_ANCHOR_WINDOW_BEATS - BEAT_EPS; j--) {
      const m = out[j];
      if (m.hand === 'left' || (m.hand === 'right' && Math.abs(m.midi - r.midi) <= 9)) {
        onsetConflict = true;
        break;
      }
    }
    if (!onsetConflict) {
      for (let j = idx + 1; j < out.length && out[j].startBeat <= rStart + HAND_ANCHOR_WINDOW_BEATS + BEAT_EPS; j++) {
        const m = out[j];
        if (m.hand === 'left' || (m.hand === 'right' && Math.abs(m.midi - r.midi) <= 9)) {
          onsetConflict = true;
          break;
        }
      }
    }
    if (onsetConflict) continue;

    // 2. Preceding LH arpeggio continuation.
    let prevLhIdx = -1;
    for (let j = idx - 1; j >= 0 && out[j].startBeat >= rStart - 0.60 - BEAT_EPS; j--) {
      if (out[j].hand === 'left' && out[j].startBeat < rStart - HAND_ANCHOR_WINDOW_BEATS - BEAT_EPS) {
        prevLhIdx = j;
        break;
      }
    }
    if (prevLhIdx < 0) continue;
    const prevLh = out[prevLhIdx];
    const stepBeat = rStart - prevLh.startBeat;
    const pitchStep = r.midi - prevLh.midi;
    if (
      prevLh.isCrossover ||
      stepBeat <= ROLLED_CHORD_MAX_STEP_BEATS + BEAT_EPS ||
      stepBeat > 0.60 + BEAT_EPS ||
      end(prevLh) > rStart + 0.08 + BEAT_EPS ||
      pitchStep < 3 ||
      pitchStep > 8 ||
      Math.abs(r.velocity - prevLh.velocity) > 0.08 + BEAT_EPS
    ) {
      continue;
    }

    // 3. LH idle during sustain: no earlier LH note sustains into r, and no new LH attack before r ends.
    let lhBusy = false;
    for (let j = idx - 1; j >= 0 && out[j].startBeat >= rStart - 16 - BEAT_EPS; j--) {
      const m = out[j];
      if (m.hand === 'left' && end(m) > rStart + 0.08 + BEAT_EPS) {
        lhBusy = true;
        break;
      }
    }
    if (!lhBusy) {
      const busyEnd = rEnd - ROLLED_CHORD_MAX_END_DIFF_BEATS - BEAT_EPS;
      for (let j = idx + 1; j < out.length && out[j].startBeat < busyEnd; j++) {
        if (out[j].hand === 'left' && out[j].startBeat > rStart + HAND_ANCHOR_WINDOW_BEATS + BEAT_EPS) {
          lhBusy = true;
          break;
        }
      }
    }
    if (lhBusy) continue;

    // 4. Unplayable moving higher RH voice during sustain.
    const scanStart = rStart + HAND_ANCHOR_WINDOW_BEATS + BEAT_EPS;
    const scanEnd = rEnd - 0.10;
    let upperGroupCount = 0;
    let lastGroupBeat = -Infinity;
    let lastGroupCount = 0;
    let hasUpperChord = false;
    let maxRhMidi = -Infinity;
    let lowerRhConflict = false;
    for (let j = idx + 1; j < out.length && out[j].startBeat < scanEnd; j++) {
      const h = out[j];
      if (h.hand !== 'right' || h.isCrossover || h.startBeat <= scanStart) continue;
      if (h.midi <= r.midi) {
        lowerRhConflict = true;
        break;
      }
      if (h.midi > maxRhMidi) maxRhMidi = h.midi;
      if (h.startBeat - lastGroupBeat > HAND_ANCHOR_WINDOW_BEATS) {
        upperGroupCount++;
        lastGroupBeat = h.startBeat;
        lastGroupCount = 1;
      } else {
        lastGroupCount++;
        if (lastGroupCount >= 2) hasUpperChord = true;
      }
    }
    if (lowerRhConflict || upperGroupCount < 2) continue;
    if (maxRhMidi < r.midi + 10 && !(hasUpperChord && maxRhMidi >= r.midi + 9)) continue;

    setLeft(idx);
  }

  return out;
}

interface OnsetBucket {
  repBeat: number;
  notes: NoteEvent[];
}

interface SimultaneousOverloadInfo {
  overloaded: boolean;
  cutoff: number;
  lowIdx: number;
  highIdx: number;
}

// Reusable module-level scratch buffers for zero-allocation per-frame resolution
const scratchLeftRaw: NoteEvent[] = [];
const scratchRightRaw: NoteEvent[] = [];
const scratchLeftOut: NoteEvent[] = [];
const scratchRightOut: NoteEvent[] = [];
const scratchAnchors: NoteEvent[] = [];
const scratchEarlier: NoteEvent[] = [];
const scratchTrialDst: NoteEvent[] = [];
const scratchSimInfo: SimultaneousOverloadInfo = {
  overloaded: false,
  cutoff: 0,
  lowIdx: -1,
  highIdx: -1,
};
const scratchBucketPool: OnsetBucket[] = Array.from({ length: 16 }, () => ({
  repBeat: 0,
  notes: [],
}));
const scratchBuckets: OnsetBucket[] = [];
const scratchBucketOrder: number[] = [];
const scratchAnchorEarlier: NoteEvent[] = [];
const scratchAnchorBucketPool: OnsetBucket[] = Array.from({ length: 16 }, () => ({
  repBeat: 0,
  notes: [],
}));
const scratchAnchorBuckets: OnsetBucket[] = [];

function dedupHand(
  activeNotes: readonly NoteEvent[],
  hand: Hand,
  out: NoteEvent[],
): void {
  out.length = 0;
  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i];
    if (n.hand !== hand) continue;
    let foundIdx = -1;
    for (let j = 0; j < out.length; j++) {
      if (out[j].midi === n.midi) {
        foundIdx = j;
        break;
      }
    }
    if (foundIdx === -1) {
      out.push(n);
    } else {
      const prev = out[foundIdx];
      if (
        n.startBeat > prev.startBeat ||
        (n.startBeat === prev.startBeat && n.velocity > prev.velocity)
      ) {
        out[foundIdx] = n;
      }
    }
  }
}

function sortByMidiAsc(arr: NoteEvent[]): void {
  for (let i = 1; i < arr.length; i++) {
    const cur = arr[i];
    let j = i - 1;
    while (j >= 0 && arr[j].midi > cur.midi) {
      arr[j + 1] = arr[j];
      j--;
    }
    arr[j + 1] = cur;
  }
}

/**
 * Computes the earliest `startBeat` cutoff that belongs to the hand's unified anchor onset.
 *
 * Normally this is `latestStartBeat - HAND_ANCHOR_WINDOW_BEATS` (0.06 beats).
 * When earlier onset buckets chain smoothly onto the latest onset as a **rolled chord**
 * (adjacent onset gap `<= 0.14` beats, total roll spread `<= 0.30` beats, matching chord
 * release `<= 0.25` beats OR monotonically rolled chord tones remaining active together
 * for `>= 0.20` beats after the latest onset) AND the combined group stays within
 * `MAX_HAND_SPAN_SEMITONES` (13) and `MAX_HAND_POLYPHONY` (5), the cutoff extends backward
 * to include the entire rolled chord as ONE unified anchor so its lower/earlier notes are
 * never dropped by the 10-semitone cross-beat cap.
 */
export function computeUnifiedAnchorCutoff(sorted: readonly NoteEvent[]): number {
  const len = sorted.length;
  if (len === 0) return -Infinity;

  let latestBeat = -Infinity;
  for (let i = 0; i < len; i++) {
    if (sorted[i].startBeat > latestBeat) latestBeat = sorted[i].startBeat;
  }
  const baseCutoff = latestBeat - HAND_ANCHOR_WINDOW_BEATS;
  if (len <= 1) return baseCutoff;

  let anchorCount = 0;
  let anchorMinMidi = Infinity;
  let anchorMaxMidi = -Infinity;
  let anchorMinStart = Infinity;
  let anchorMinEnd = Infinity;
  let anchorMaxEnd = -Infinity;

  scratchAnchorEarlier.length = 0;
  for (let i = 0; i < len; i++) {
    const n = sorted[i];
    if (n.startBeat >= baseCutoff) {
      anchorCount++;
      if (n.midi < anchorMinMidi) anchorMinMidi = n.midi;
      if (n.midi > anchorMaxMidi) anchorMaxMidi = n.midi;
      if (n.startBeat < anchorMinStart) anchorMinStart = n.startBeat;
      const endBeat = n.startBeat + n.durationBeats;
      if (endBeat < anchorMinEnd) anchorMinEnd = endBeat;
      if (endBeat > anchorMaxEnd) anchorMaxEnd = endBeat;
    } else {
      scratchAnchorEarlier.push(n);
    }
  }

  // Never extend an already simultaneously overloaded anchor (or when no earlier notes exist)
  if (
    scratchAnchorEarlier.length === 0 ||
    anchorCount === 0 ||
    anchorCount >= MAX_HAND_POLYPHONY ||
    anchorMaxMidi - anchorMinMidi > MAX_HAND_SPAN_SEMITONES
  ) {
    return baseCutoff;
  }

  // Sort earlier notes by startBeat descending so rolled onset buckets chain cleanly newest -> oldest
  for (let i = 1; i < scratchAnchorEarlier.length; i++) {
    const cur = scratchAnchorEarlier[i];
    let j = i - 1;
    while (j >= 0 && scratchAnchorEarlier[j].startBeat < cur.startBeat) {
      scratchAnchorEarlier[j + 1] = scratchAnchorEarlier[j];
      j--;
    }
    scratchAnchorEarlier[j + 1] = cur;
  }

  // Group earlier notes into 0.06-beat onset buckets (whole-bucket all-or-nothing chaining)
  scratchAnchorBuckets.length = 0;
  let poolUsed = 0;
  for (let i = 0; i < scratchAnchorEarlier.length; i++) {
    const n = scratchAnchorEarlier[i];
    let bucket: OnsetBucket | null = null;
    for (let b = 0; b < scratchAnchorBuckets.length; b++) {
      if (Math.abs(scratchAnchorBuckets[b].repBeat - n.startBeat) <= HAND_ANCHOR_WINDOW_BEATS) {
        bucket = scratchAnchorBuckets[b];
        break;
      }
    }
    if (!bucket) {
      if (poolUsed >= scratchAnchorBucketPool.length) {
        scratchAnchorBucketPool.push({ repBeat: 0, notes: [] });
      }
      bucket = scratchAnchorBucketPool[poolUsed++];
      bucket.repBeat = n.startBeat;
      bucket.notes.length = 0;
      scratchAnchorBuckets.push(bucket);
    }
    bucket.notes.push(n);
  }

  const initAnchorCount = anchorCount;
  const initAnchorMinMidi = anchorMinMidi;
  const initAnchorMaxMidi = anchorMaxMidi;
  const initAnchorMinStart = anchorMinStart;
  const initAnchorMinEnd = anchorMinEnd;
  const initAnchorMaxEnd = anchorMaxEnd;

  let cutoff = baseCutoff;
  let totalStep = 0;
  let rollDir: -1 | 0 | 1 = 0; // +1 = ascending roll (earlier notes lower), -1 = descending roll

  for (let b = 0; b < scratchAnchorBuckets.length; b++) {
    const bNotes = scratchAnchorBuckets[b].notes;
    const bLen = bNotes.length;
    if (anchorCount + bLen > MAX_HAND_POLYPHONY) break;

    let bMinStart = Infinity;
    let bMaxStart = -Infinity;
    let bMinMidi = Infinity;
    let bMaxMidi = -Infinity;
    let bMinEnd = Infinity;
    let bMaxEnd = -Infinity;
    for (let k = 0; k < bLen; k++) {
      const n = bNotes[k];
      if (n.startBeat < bMinStart) bMinStart = n.startBeat;
      if (n.startBeat > bMaxStart) bMaxStart = n.startBeat;
      if (n.midi < bMinMidi) bMinMidi = n.midi;
      if (n.midi > bMaxMidi) bMaxMidi = n.midi;
      const endBeat = n.startBeat + n.durationBeats;
      if (endBeat < bMinEnd) bMinEnd = endBeat;
      if (endBeat > bMaxEnd) bMaxEnd = endBeat;
    }

    const step = anchorMinStart - bMaxStart;
    if (step > ROLLED_CHORD_MAX_STEP_BEATS + BEAT_EPS) break;
    if (latestBeat - bMinStart > ROLLED_CHORD_MAX_SPREAD_BEATS + BEAT_EPS) break;

    const nextMinMidi = bMinMidi < anchorMinMidi ? bMinMidi : anchorMinMidi;
    const nextMaxMidi = bMaxMidi > anchorMaxMidi ? bMaxMidi : anchorMaxMidi;
    if (nextMaxMidi - nextMinMidi > MAX_HAND_SPAN_SEMITONES) break;

    const nextMinEnd = bMinEnd < anchorMinEnd ? bMinEnd : anchorMinEnd;
    const nextMaxEnd = bMaxEnd > anchorMaxEnd ? bMaxEnd : anchorMaxEnd;
    const endsMatch = nextMaxEnd - nextMinEnd <= ROLLED_CHORD_MAX_END_DIFF_BEATS + BEAT_EPS;

    let nextRollDir: -1 | 0 | 1 = rollDir;
    let isMonotonic = false;
    if (bMaxMidi < anchorMinMidi && (rollDir === 0 || rollDir === 1)) {
      isMonotonic = true;
      nextRollDir = 1;
    } else if (bMinMidi > anchorMaxMidi && (rollDir === 0 || rollDir === -1)) {
      isMonotonic = true;
      nextRollDir = -1;
    }
    const sustainedTogether =
      isMonotonic && nextMinEnd - latestBeat >= ROLLED_CHORD_MIN_OVERLAP_BEATS - BEAT_EPS;

    if (!endsMatch && !sustainedTogether) break;
    if (step > ROLLED_CHORD_TIGHT_STEP_BEATS + BEAT_EPS && (!endsMatch || !sustainedTogether)) break;

    anchorCount += bLen;
    anchorMinMidi = nextMinMidi;
    anchorMaxMidi = nextMaxMidi;
    anchorMinStart = bMinStart;
    anchorMinEnd = nextMinEnd;
    anchorMaxEnd = nextMaxEnd;
    rollDir = nextRollDir;
    // A loose step needs a faster one in the same roll. An unrelated sustain
    // outside the window must never qualify an isolated pair.
    totalStep += step;
    if (totalStep <= (b + 1) * ROLLED_CHORD_TIGHT_STEP_BEATS + BEAT_EPS) {
      cutoff = anchorMinStart - BEAT_EPS;
    }
  }

  // Slow broken-chord / arpeggio buildup (e.g. F4 -> A4 -> C5 -> F5 ending chord):
  // strictly monotonic >= 3 onset buckets chaining within <= 0.55-beat steps and <= 1.60-beat
  // spread, staying within 1 octave (<= 12 semitones) and <= 5 notes, releasing together
  // (<= 0.25 beats) and sustaining together (>= 0.20 beats after the latest onset).
  if (
    scratchAnchorBuckets.length >= 2 &&
    initAnchorMaxMidi - initAnchorMinMidi <= BROKEN_CHORD_MAX_SPAN_SEMITONES
  ) {
    let bcCount = initAnchorCount;
    let bcMinMidi = initAnchorMinMidi;
    let bcMaxMidi = initAnchorMaxMidi;
    let bcMinStart = initAnchorMinStart;
    let bcMinEnd = initAnchorMinEnd;
    let bcMaxEnd = initAnchorMaxEnd;
    let bcDir: -1 | 0 | 1 = 0;
    let chainedBuckets = 0;
    let brokenCutoff = baseCutoff;

    for (let b = 0; b < scratchAnchorBuckets.length; b++) {
      const bNotes = scratchAnchorBuckets[b].notes;
      const bLen = bNotes.length;
      if (bcCount + bLen > MAX_HAND_POLYPHONY) break;

      let bMinStart = Infinity;
      let bMaxStart = -Infinity;
      let bMinMidi = Infinity;
      let bMaxMidi = -Infinity;
      let bMinEnd = Infinity;
      let bMaxEnd = -Infinity;
      for (let k = 0; k < bLen; k++) {
        const n = bNotes[k];
        if (n.startBeat < bMinStart) bMinStart = n.startBeat;
        if (n.startBeat > bMaxStart) bMaxStart = n.startBeat;
        if (n.midi < bMinMidi) bMinMidi = n.midi;
        if (n.midi > bMaxMidi) bMaxMidi = n.midi;
        const endBeat = n.startBeat + n.durationBeats;
        if (endBeat < bMinEnd) bMinEnd = endBeat;
        if (endBeat > bMaxEnd) bMaxEnd = endBeat;
      }

      const step = bcMinStart - bMaxStart;
      if (step > BROKEN_CHORD_MAX_STEP_BEATS + BEAT_EPS) break;
      if (latestBeat - bMinStart > BROKEN_CHORD_MAX_SPREAD_BEATS + BEAT_EPS) break;

      const nextMinMidi = bMinMidi < bcMinMidi ? bMinMidi : bcMinMidi;
      const nextMaxMidi = bMaxMidi > bcMaxMidi ? bMaxMidi : bcMaxMidi;
      if (nextMaxMidi - nextMinMidi > BROKEN_CHORD_MAX_SPAN_SEMITONES) break;

      let nextDir: -1 | 0 | 1 = bcDir;
      let isMonotonic = false;
      if (bMaxMidi < bcMinMidi && (bcDir === 0 || bcDir === 1)) {
        isMonotonic = true;
        nextDir = 1;
      } else if (bMinMidi > bcMaxMidi && (bcDir === 0 || bcDir === -1)) {
        isMonotonic = true;
        nextDir = -1;
      }
      if (!isMonotonic) break;

      const nextMinEnd = bMinEnd < bcMinEnd ? bMinEnd : bcMinEnd;
      const nextMaxEnd = bMaxEnd > bcMaxEnd ? bMaxEnd : bcMaxEnd;
      const endsMatch = nextMaxEnd - nextMinEnd <= ROLLED_CHORD_MAX_END_DIFF_BEATS + BEAT_EPS;
      const sustainedTogether =
        nextMinEnd - latestBeat >= ROLLED_CHORD_MIN_OVERLAP_BEATS - BEAT_EPS;
      if (!endsMatch || !sustainedTogether) break;

      bcCount += bLen;
      bcMinMidi = nextMinMidi;
      bcMaxMidi = nextMaxMidi;
      bcMinStart = bMinStart;
      bcMinEnd = nextMinEnd;
      bcMaxEnd = nextMaxEnd;
      bcDir = nextDir;
      chainedBuckets++;
      if (chainedBuckets >= 2) {
        brokenCutoff = bcMinStart - BEAT_EPS;
      }
    }

    if (brokenCutoff < cutoff) {
      cutoff = brokenCutoff;
    }
  }

  return cutoff;
}

/**
 * Checks whether a sorted-ascending note list exceeds single-hand span (>13),
 * polyphony (>5), or cross-beat stretch (>10 between unified anchor onset & earlier sustains).
 */
export function handNeedsRelief(sorted: readonly NoteEvent[]): boolean {
  const len = sorted.length;
  if (len <= 1) return false;
  if (len > MAX_HAND_POLYPHONY) return true;
  if (sorted[len - 1].midi - sorted[0].midi > MAX_HAND_SPAN_SEMITONES) return true;

  const cutoff = computeUnifiedAnchorCutoff(sorted);
  let anchorMin = Infinity;
  let anchorMax = -Infinity;
  let hasEarlier = false;
  for (let i = 0; i < len; i++) {
    const n = sorted[i];
    if (n.startBeat >= cutoff) {
      if (n.midi < anchorMin) anchorMin = n.midi;
      if (n.midi > anchorMax) anchorMax = n.midi;
    } else {
      hasEarlier = true;
    }
  }
  if (!hasEarlier) return false;

  for (let i = 0; i < len; i++) {
    const n = sorted[i];
    if (n.startBeat >= cutoff) continue;
    const nextMin = n.midi < anchorMin ? n.midi : anchorMin;
    const nextMax = n.midi > anchorMax ? n.midi : anchorMax;
    if (nextMax - nextMin > MAX_CROSS_BEAT_SPAN_SEMITONES) return true;
  }
  return false;
}

/**
 * Inspects whether a sorted-ascending note list has a genuine simultaneous onset overload
 * (`> 5` simultaneous notes or `> 13` semitones span inside the latest anchor onset window),
 * populating `scratchSimInfo` with the anchor cutoff and lowest/highest anchor indices.
 * Cross-beat stretch alone is NOT considered a simultaneous overload (earlier sustained chords
 * are released cleanly via `resolveSingleHandWholeChords` while sustain pedal holds audio).
 */
function inspectSimultaneousOverload(sorted: readonly NoteEvent[]): void {
  const len = sorted.length;
  scratchSimInfo.overloaded = false;
  scratchSimInfo.cutoff = 0;
  scratchSimInfo.lowIdx = -1;
  scratchSimInfo.highIdx = -1;
  if (len <= 1) return;

  let latestBeat = -Infinity;
  for (let i = 0; i < len; i++) {
    if (sorted[i].startBeat > latestBeat) latestBeat = sorted[i].startBeat;
  }
  const cutoff = latestBeat - HAND_ANCHOR_WINDOW_BEATS;
  let anchorCount = 0;
  let anchorMin = Infinity;
  let anchorMax = -Infinity;
  let lowIdx = -1;
  let highIdx = -1;
  for (let i = 0; i < len; i++) {
    const n = sorted[i];
    if (n.startBeat >= cutoff) {
      anchorCount++;
      if (n.midi < anchorMin) {
        anchorMin = n.midi;
        lowIdx = i;
      }
      if (n.midi > anchorMax) {
        anchorMax = n.midi;
        highIdx = i;
      }
    }
  }
  if (anchorCount <= 1) return;
  if (anchorCount > MAX_HAND_POLYPHONY || anchorMax - anchorMin > MAX_HAND_SPAN_SEMITONES) {
    scratchSimInfo.overloaded = true;
    scratchSimInfo.cutoff = cutoff;
    scratchSimInfo.lowIdx = lowIdx;
    scratchSimInfo.highIdx = highIdx;
  }
}

/**
 * Dynamically rescues edge notes from a simultaneously overloaded anchor chord (`> 13`
 * semitones or `> 5` notes at the same onset) onto an active opposite hand when:
 * - The opposite hand is already active (`dst.length > 0`; never steal onto an idle hand
 *   or pull a hand across the keyboard during an articulation gap);
 * - The candidate belongs to the source hand's current anchor onset (never steal earlier
 *   sustained notes, which belong to `resolveSingleHandWholeChords`);
 * - The candidate stays inside the receiving hand's natural register (`>= E3` for RH,
 *   `<= C5` for LH), satisfies strict non-crossing (`max(LH) < min(RH)`), and keeps the
 *   receiving hand comfortable (`<= 12` semitones if simultaneous, `<= 10` cross-beat,
 *   `<= 5` notes, and `!handNeedsRelief`).
 */
function tryRescueEdgeNotes(
  src: NoteEvent[],
  dst: NoteEvent[],
  isSrcRight: boolean,
): void {
  if (dst.length === 0 || dst.length >= MAX_HAND_POLYPHONY) return;
  inspectSimultaneousOverload(src);
  if (!scratchSimInfo.overloaded) return;

  const origDstLen = dst.length;
  const origDstMin = dst[0].midi;
  const origDstMax = dst[dst.length - 1].midi;
  let dstMin = origDstMin;
  let dstMax = origDstMax;
  let dstLatestBeat = -Infinity;
  for (let i = 0; i < dst.length; i++) {
    if (dst[i].startBeat > dstLatestBeat) dstLatestBeat = dst[i].startBeat;
  }

  while (dst.length < MAX_HAND_POLYPHONY && scratchSimInfo.overloaded) {
    const candIdx = isSrcRight ? scratchSimInfo.lowIdx : scratchSimInfo.highIdx;
    if (candIdx < 0) break;
    const candidate = src[candIdx];

    // Natural register guard: never pull RH into bass or LH into high treble
    if (isSrcRight) {
      if (candidate.midi > MAX_LEFT_RESCUE_MIDI) break;
    } else {
      if (candidate.midi < MIN_RIGHT_RESCUE_MIDI) break;
    }

    // Locate remaining inner edge among source anchor notes
    let remainingEdge = isSrcRight ? Infinity : -Infinity;
    for (let i = 0; i < src.length; i++) {
      if (i === candIdx || src[i].startBeat < scratchSimInfo.cutoff) continue;
      if (isSrcRight) {
        if (src[i].midi < remainingEdge) remainingEdge = src[i].midi;
      } else {
        if (src[i].midi > remainingEdge) remainingEdge = src[i].midi;
      }
    }
    if (!Number.isFinite(remainingEdge)) break;

    const nextDstMin = candidate.midi < dstMin ? candidate.midi : dstMin;
    const nextDstMax = candidate.midi > dstMax ? candidate.midi : dstMax;

    // Enforce strict non-crossing: max(LH) < min(RH)
    if (isSrcRight) {
      if (nextDstMax >= remainingEdge) break;
    } else {
      if (nextDstMin <= remainingEdge) break;
    }

    // Proximity check against BOTH original receiving hand cluster and current dst:
    // never chain multiple rescues beyond MAX_RESCUE_GAP_SEMITONES or OTHER_HAND_RESCUE_MAX_SPAN.
    const origGap = isSrcRight
      ? candidate.midi - origDstMax
      : origDstMin - candidate.midi;
    const origSpan = Math.max(origDstMax, candidate.midi) - Math.min(origDstMin, candidate.midi);
    const nearestGap = isSrcRight
      ? candidate.midi - dstMax
      : dstMin - candidate.midi;
    if (
      origGap > MAX_RESCUE_GAP_SEMITONES ||
      origSpan > OTHER_HAND_RESCUE_MAX_SPAN ||
      nearestGap > MAX_RESCUE_GAP_SEMITONES
    ) {
      break;
    }
    // Do not tether a passing sixteenth or high single-note treble leap onto a distant single note.
    if (origDstLen === 1) {
      if (
        origGap >= 5 &&
        dst[0].durationBeats <= 0.25 &&
        candidate.durationBeats >= (origGap >= 8 ? 2 : 3) * dst[0].durationBeats
      ) {
        break;
      }
      if (origGap >= 8 && !isSrcRight && candidate.midi > MAX_LEFT_RESCUE_MIDI) break;
    }

    const isSimultaneousWithDst =
      Math.abs(candidate.startBeat - dstLatestBeat) <= HAND_ANCHOR_WINDOW_BEATS;
    const maxAllowedSpan = isSimultaneousWithDst
      ? OTHER_HAND_RESCUE_MAX_SPAN
      : MAX_CROSS_BEAT_SPAN_SEMITONES;
    if (nextDstMax - nextDstMin > maxAllowedSpan) break;

    // A unison already covered by the receiving hand needs no second finger.
    const unison = dst.findIndex(n => n.midi === candidate.midi);
    if (unison !== -1) {
      const other = dst[unison];
      // Keep an ongoing contact through a shorter doubled attack. Both sound
      // events remain in the score, but the physical key has only one release.
      if (candidate.startBeat + candidate.durationBeats > other.startBeat + other.durationBeats + BEAT_EPS) {
        dst[unison] = candidate;
        dstLatestBeat = Math.max(dstLatestBeat, candidate.startBeat);
      }
      src.splice(candIdx, 1);
      inspectSimultaneousOverload(src);
      continue;
    }

    // Never overload the receiving hand or force it to drop its own notes
    scratchTrialDst.length = 0;
    for (let i = 0; i < dst.length; i++) scratchTrialDst.push(dst[i]);
    scratchTrialDst.push(candidate);
    sortByMidiAsc(scratchTrialDst);
    if (handNeedsRelief(scratchTrialDst)) break;

    src.splice(candIdx, 1);
    dst.push(candidate);
    sortByMidiAsc(dst);
    dstMin = nextDstMin;
    dstMax = nextDstMax;
    if (candidate.startBeat > dstLatestBeat) dstLatestBeat = candidate.startBeat;

    inspectSimultaneousOverload(src);
  }
}

/**
 * Resolves a single hand using whole-chord consistent release:
 * - Always anchors on the newest unified chord onset (simultaneous `0.06`-beat onset, or
 *   a physically playable rolled chord chaining backward within `0.14`-beat steps / `0.30`-beat
 *   total spread, `<= 13` semitones, `<= 5` notes).
 * - Groups earlier sustained notes into `0.06`-beat chord buckets.
 * - Admits an earlier bucket ONLY if ALL of its notes fit together within
 *   `MAX_CROSS_BEAT_SPAN_SEMITONES` (10) and `MAX_HAND_POLYPHONY` (5).
 *   Otherwise releases the entire chord bucket together (audio/sustain pedal continues).
 */
function resolveSingleHandWholeChords(
  src: readonly NoteEvent[],
  out: NoteEvent[],
): void {
  out.length = 0;
  const len = src.length;
  if (len === 0) return;

  if (!handNeedsRelief(src)) {
    for (let i = 0; i < len; i++) {
      out.push(src[i]);
    }
    return;
  }

  const anchorCutoff = computeUnifiedAnchorCutoff(src);

  scratchAnchors.length = 0;
  scratchEarlier.length = 0;
  for (let i = 0; i < len; i++) {
    const n = src[i];
    if (n.startBeat >= anchorCutoff) {
      scratchAnchors.push(n);
    } else {
      scratchEarlier.push(n);
    }
  }

  if (scratchAnchors.length === 0) {
    scratchAnchors.push(src[0]);
  }

  // Sort anchor onset by velocity desc, startBeat desc
  for (let i = 1; i < scratchAnchors.length; i++) {
    const cur = scratchAnchors[i];
    let j = i - 1;
    while (
      j >= 0 &&
      (scratchAnchors[j].velocity < cur.velocity ||
        (scratchAnchors[j].velocity === cur.velocity &&
          scratchAnchors[j].startBeat < cur.startBeat))
    ) {
      scratchAnchors[j + 1] = scratchAnchors[j];
      j--;
    }
    scratchAnchors[j + 1] = cur;
  }

  let keptMin = Infinity;
  let keptMax = -Infinity;
  for (let i = 0; i < scratchAnchors.length && out.length < MAX_HAND_POLYPHONY; i++) {
    const n = scratchAnchors[i];
    if (out.length === 0) {
      out.push(n);
      keptMin = n.midi;
      keptMax = n.midi;
    } else {
      const nextMin = n.midi < keptMin ? n.midi : keptMin;
      const nextMax = n.midi > keptMax ? n.midi : keptMax;
      if (nextMax - nextMin <= MAX_HAND_SPAN_SEMITONES) {
        out.push(n);
        keptMin = nextMin;
        keptMax = nextMax;
      }
    }
  }

  // Group earlier sustained notes into 0.06-beat onset buckets (all-or-nothing retention)
  if (scratchEarlier.length > 0 && out.length < MAX_HAND_POLYPHONY) {
    // Sort earlier notes by startBeat desc so newest chord buckets form cleanly
    for (let i = 1; i < scratchEarlier.length; i++) {
      const cur = scratchEarlier[i];
      let j = i - 1;
      while (j >= 0 && scratchEarlier[j].startBeat < cur.startBeat) {
        scratchEarlier[j + 1] = scratchEarlier[j];
        j--;
      }
      scratchEarlier[j + 1] = cur;
    }

    scratchBuckets.length = 0;
    scratchBucketOrder.length = 0;
    let poolUsed = 0;

    for (let i = 0; i < scratchEarlier.length; i++) {
      const n = scratchEarlier[i];
      let bucket: OnsetBucket | null = null;
      for (let b = 0; b < scratchBuckets.length; b++) {
        if (Math.abs(scratchBuckets[b].repBeat - n.startBeat) <= HAND_ANCHOR_WINDOW_BEATS) {
          bucket = scratchBuckets[b];
          break;
        }
      }
      if (!bucket) {
        if (poolUsed >= scratchBucketPool.length) {
          scratchBucketPool.push({ repBeat: 0, notes: [] });
        }
        bucket = scratchBucketPool[poolUsed++];
        bucket.repBeat = n.startBeat;
        bucket.notes.length = 0;
        scratchBuckets.push(bucket);
      }
      bucket.notes.push(n);
    }

    const keptCenter = (keptMin + keptMax) * 0.5;
    // Order buckets by recency desc, tie-break closeness to keptCenter
    for (let b = 0; b < scratchBuckets.length; b++) {
      scratchBucketOrder.push(b);
    }
    for (let i = 1; i < scratchBucketOrder.length; i++) {
      const curIdx = scratchBucketOrder[i];
      const curB = scratchBuckets[curIdx];
      let curDist = 0;
      for (let k = 0; k < curB.notes.length; k++) {
        curDist += Math.abs(curB.notes[k].midi - keptCenter);
      }
      curDist /= curB.notes.length;

      let j = i - 1;
      while (j >= 0) {
        const prevB = scratchBuckets[scratchBucketOrder[j]];
        const beatDiff = curB.repBeat - prevB.repBeat;
        if (beatDiff < -1e-6) break;
        if (Math.abs(beatDiff) <= 1e-6) {
          let prevDist = 0;
          for (let k = 0; k < prevB.notes.length; k++) {
            prevDist += Math.abs(prevB.notes[k].midi - keptCenter);
          }
          prevDist /= prevB.notes.length;
          if (prevDist <= curDist) break;
        }
        scratchBucketOrder[j + 1] = scratchBucketOrder[j];
        j--;
      }
      scratchBucketOrder[j + 1] = curIdx;
    }

    for (let i = 0; i < scratchBucketOrder.length; i++) {
      const bNotes = scratchBuckets[scratchBucketOrder[i]].notes;
      if (out.length + bNotes.length > MAX_HAND_POLYPHONY) continue;

      let nextMin = keptMin;
      let nextMax = keptMax;
      for (let k = 0; k < bNotes.length; k++) {
        const m = bNotes[k].midi;
        if (m < nextMin) nextMin = m;
        if (m > nextMax) nextMax = m;
      }
      // Whole-chord retention: keep ALL notes of this earlier chord, or release ALL together
      if (nextMax - nextMin <= MAX_CROSS_BEAT_SPAN_SEMITONES) {
        for (let k = 0; k < bNotes.length; k++) {
          out.push(bNotes[k]);
        }
        keptMin = nextMin;
        keptMax = nextMax;
      }
    }
  }

  sortByMidiAsc(out);
}

/**
 * Shared zero-allocation two-hand physical reach resolver used by `PianoKeyboard3D`,
 * `TranslucentHands3D`, and `WaterfallNotes3D` so pressed keys, glowing strike sparks,
 * and translucent fingertips stay 1:1 synchronized:
 *
 * 1. Deduplicates each hand by MIDI (prefer latest `startBeat`, then highest `velocity`).
 * 2. Dynamically rescues edge notes ONLY from a simultaneously overloaded anchor chord
 *    (`> 13` semitones or `> 5` notes at the same onset) onto an already-active opposite
 *    hand inside its natural register (`>= E3` for RH, `<= C5` for LH), keeping `span <= 12`
 *    (or `<= 10` cross-beat), `count <= 5`, strict `max(LH) < min(RH)`, and never overloading
 *    the receiving hand. Never steals cross-beat sustains or pulls an idle opposite hand.
 * 3. Releases remaining unreachable earlier sustained chords **whole** (all-or-nothing
 *    by `0.06`-beat onset bucket) when cross-beat span exceeds 10 semitones or polyphony > 5.
 * 4. Audio in `PlaybackEngine` remains 100% full duration (sustain pedal holds released notes).
 */
export function resolvePhysicalTwoHandNotes(
  activeNotes: readonly NoteEvent[],
  outLeft: NoteEvent[],
  outRight: NoteEvent[],
): void {
  outLeft.length = 0;
  outRight.length = 0;
  if (activeNotes.length === 0) return;

  dedupHand(activeNotes, 'left', scratchLeftRaw);
  dedupHand(activeNotes, 'right', scratchRightRaw);
  sortByMidiAsc(scratchLeftRaw);
  sortByMidiAsc(scratchRightRaw);

  // Dynamic cross-hand rescue (avoid rescuing back into a hand that itself needs relief)
  tryRescueEdgeNotes(scratchRightRaw, scratchLeftRaw, true);
  tryRescueEdgeNotes(scratchLeftRaw, scratchRightRaw, false);

  resolveSingleHandWholeChords(scratchLeftRaw, outLeft);
  resolveSingleHandWholeChords(scratchRightRaw, outRight);
}

/** Backward-compatible single-hand wrapper around `resolvePhysicalTwoHandNotes`. */
export function filterPhysicalHandNotes(
  activeNotes: readonly NoteEvent[],
  hand: Hand,
  out: NoteEvent[],
): NoteEvent[] {
  resolvePhysicalTwoHandNotes(activeNotes, scratchLeftOut, scratchRightOut);
  const src = hand === 'left' ? scratchLeftOut : scratchRightOut;
  out.length = 0;
  for (let i = 0; i < src.length; i++) {
    out.push(src[i]);
  }
  return out;
}
