import type { Hand, NoteEvent } from '../types/piano';

export const MAX_HAND_SPAN_SEMITONES = 13;
export const MAX_CROSS_BEAT_SPAN_SEMITONES = 10;
export const OTHER_HAND_RESCUE_MAX_SPAN = 12;
export const MAX_RESCUE_GAP_SEMITONES = 9;
export const MIN_RIGHT_RESCUE_MIDI = 52;
export const MAX_LEFT_RESCUE_MIDI = 72;
export const HAND_ANCHOR_WINDOW_BEATS = 0.06;
export const ROLLED_CHORD_MAX_STEP_BEATS = 0.14;
export const ROLLED_CHORD_TIGHT_STEP_BEATS = 0.12;
export const ROLLED_CHORD_MAX_SPREAD_BEATS = 0.3;
export const BROKEN_CHORD_MAX_STEP_BEATS = 0.55;
export const BROKEN_CHORD_MAX_SPREAD_BEATS = 1.6;
export const BROKEN_CHORD_MAX_SPAN_SEMITONES = 12;
export const ROLLED_CHORD_MAX_END_DIFF_BEATS = 0.25;
export const ROLLED_CHORD_MIN_OVERLAP_BEATS = 0.2;
export const MAX_HAND_POLYPHONY = 5;

const BEAT_EPS = 1e-6;
const noteEnd = (n: NoteEvent): number => n.startBeat + n.durationBeats;

function hasSimultaneousConflict(notes: readonly NoteEvent[], idx: number, startBeat: number, midi: number, blockLeft: boolean): boolean {
  const minB = startBeat - HAND_ANCHOR_WINDOW_BEATS - BEAT_EPS;
  const maxB = startBeat + HAND_ANCHOR_WINDOW_BEATS + BEAT_EPS;
  for (let j = idx - 1; j >= 0 && notes[j].startBeat >= minB; j--) {
    const m = notes[j];
    if ((blockLeft && m.hand === 'left') || (m.hand === 'right' && Math.abs(m.midi - midi) <= 9)) return true;
  }
  for (let j = idx + 1; j < notes.length && notes[j].startBeat <= maxB; j++) {
    const m = notes[j];
    if ((blockLeft && m.hand === 'left') || (m.hand === 'right' && Math.abs(m.midi - midi) <= 9)) return true;
  }
  return false;
}

function hasLaterLeftAttack(notes: readonly NoteEvent[], idx: number, startBeat: number, endBeat: number, octaveTop?: number): boolean {
  const busyStart = startBeat + HAND_ANCHOR_WINDOW_BEATS + BEAT_EPS;
  const busyEnd = endBeat - (octaveTop == null ? ROLLED_CHORD_MAX_END_DIFF_BEATS : 0) - BEAT_EPS;
  for (let j = idx + 1; j < notes.length && notes[j].startBeat < busyEnd; j++) {
    if (notes[j].startBeat > busyStart &&
        (notes[j].hand === 'left' || (octaveTop != null && notes[j].midi <= octaveTop))) return true;
  }
  return false;
}

function pruneEndedNotes(arr: NoteEvent[], beat: number): void {
  for (let i = arr.length - 1; i >= 0; i--) if (noteEnd(arr[i]) <= beat + BEAT_EPS) arr.splice(i, 1);
}

function restoreRolledAccompPass1(notes: NoteEvent[], setLeft: (idx: number) => void): void {
  let heldUntil = -Infinity;
  for (let i = 0; i < notes.length; i++) {
    const [first, second] = [notes[i], notes[i + 1]];
    const rev = second && second.startBeat === first.startBeat && first.hand === 'right';
    const bass = rev ? second : first;
    const top = rev ? first : second;
    const hasSustain = heldUntil > bass.startBeat + BEAT_EPS;
    heldUntil = Math.max(heldUntil, noteEnd(first));
    if (hasSustain || !top || bass.hand !== 'left' || top.hand !== 'right' || bass.isCrossover || top.isCrossover || top.startBeat - bass.startBeat > HAND_ANCHOR_WINDOW_BEATS || top.velocity - bass.velocity < 0.1) continue;

    let last = bass;
    let minEnd = noteEnd(bass);
    let maxEnd = minEnd;
    let j = i + 2;
    for (; j < notes.length && j - i <= MAX_HAND_POLYPHONY; j++) {
      const n = notes[j];
      const gap = n.startBeat - last.startBeat;
      if (gap <= BEAT_EPS || gap > ROLLED_CHORD_MAX_STEP_BEATS + BEAT_EPS || n.startBeat - bass.startBeat > ROLLED_CHORD_MAX_SPREAD_BEATS + BEAT_EPS || n.isCrossover || n.midi <= last.midi || n.midi >= top.midi || n.midi > MAX_LEFT_RESCUE_MIDI || n.midi - bass.midi > MAX_CROSS_BEAT_SPAN_SEMITONES || Math.abs(n.velocity - bass.velocity) > 0.06) break;
      minEnd = Math.min(minEnd, noteEnd(n));
      maxEnd = Math.max(maxEnd, noteEnd(n));
      last = n;
    }
    if (j - i < 4 || last.hand !== 'right' || noteEnd(top) <= last.startBeat || maxEnd - minEnd > ROLLED_CHORD_MAX_END_DIFF_BEATS + BEAT_EPS || minEnd - last.startBeat < ROLLED_CHORD_MIN_OVERLAP_BEATS || (notes[j] && notes[j].startBeat <= bass.startBeat + ROLLED_CHORD_MAX_SPREAD_BEATS)) continue;
    let k = j;
    while (k < notes.length && notes[k].startBeat < maxEnd - BEAT_EPS && notes[k].hand === 'right') k++;
    if (k < notes.length && notes[k].startBeat < maxEnd - BEAT_EPS) continue;
    for (let m = i + 2; m < j; m++) if (notes[m].hand === 'right') setLeft(m);
  }
}

function restoreSplitDyadsPass2(getOut: () => NoteEvent[], setLeft: (idx: number) => void): void {
  const init = getOut();
  const groups: Array<{ beat: number; indices: number[] }> = [];
  for (let i = 0; i < init.length; i++) {
    const last = groups[groups.length - 1];
    if (last && Math.abs(init[i].startBeat - last.beat) <= HAND_ANCHOR_WINDOW_BEATS) last.indices.push(i);
    else groups.push({ beat: init[i].startBeat, indices: [i] });
  }
  const activeRight: NoteEvent[] = [];
  const activeLeft: NoteEvent[] = [];
  let lastBassGroup: number[] = [];
  let prevLeftBeat = -Infinity;
  let prevLeftMaxEnd = -Infinity;
  let prevLeftMaxMidi = -Infinity;
  let prevLeftVel = 0;

  for (let groupIndex = 0; groupIndex < groups.length; groupIndex++) {
    const { beat, indices } = groups[groupIndex];
    const out = getOut();
    pruneEndedNotes(activeRight, beat);
    pruneEndedNotes(activeLeft, beat);
    const leftIdx: number[] = [];
    const rightIdx: number[] = [];
    for (const idx of indices) (out[idx].hand === 'left' ? leftIdx : rightIdx).push(idx);
    let topHeldMidi = -Infinity;
    let topHeldVel = -Infinity;
    for (const h of activeRight) {
      if (h.startBeat < beat - BEAT_EPS && noteEnd(h) > beat + BEAT_EPS) {
        if (h.midi > topHeldMidi) topHeldMidi = h.midi;
        if (h.velocity > topHeldVel) topHeldVel = h.velocity;
      }
    }

    // A pitch split can put the top of a sustained bass octave in a much
    // louder, shorter treble chord. Reunite the voice at its attack only.
    if (!activeLeft.length && !activeRight.length && leftIdx.length >= 2 && rightIdx.length >= 3) {
      const chord = indices.map(i => out[i]).sort((a, b) => a.midi - b.midi);
      const bass = chord[0];
      const split = chord.findIndex(n => n.midi > bass.midi + 12);
      if (split > leftIdx.length && split <= 4 && chord.length - split >= 2 &&
          bass.durationBeats >= 0.75 && chord[split - 1].midi === bass.midi + 12 &&
          chord.every((n, k) => !n.isCrossover && (!k || n.midi > chord[k - 1].midi) &&
            (k < leftIdx.length ? n.hand === 'left' : n.hand === 'right') &&
            (k < split ? Math.abs(n.velocity - bass.velocity) <= 0.05 && Math.abs(noteEnd(n) - noteEnd(bass)) <= 0.08
              : n.velocity >= bass.velocity + 0.1 && noteEnd(n) < noteEnd(bass) - 0.2)) &&
          !hasLaterLeftAttack(out, indices[0], beat, noteEnd(bass), bass.midi + 12)) {
        for (const idx of rightIdx) if (out[idx].midi <= bass.midi + 12) setLeft(idx);
      }
    } else if (!activeLeft.length && !activeRight.length && leftIdx.length === 1 && rightIdx.length === 2 &&
               beat - prevLeftMaxEnd <= 0.08 + BEAT_EPS && beat - prevLeftBeat <= 1) {
      // A moving melody can start together with the repeated bass. Require
      // a single follow-up note before release, leaving chords intact.
      const bass = out[leftIdx[0]];
      const [inner, melody] = rightIdx.sort((a, b) => out[a].midi - out[b].midi);
      const n = out[inner], top = out[melody];
      const following = groups[groupIndex + 1]?.indices;
      const next = following?.length === 1 ? out[following[0]] : undefined;
      if (next?.hand === 'right' && !next.isCrossover && next.midi > n.midi &&
          next.startBeat >= noteEnd(top) - BEAT_EPS && next.startBeat < noteEnd(n) - BEAT_EPS &&
          n.midi === prevLeftMaxMidi && n.midi > bass.midi && n.midi - bass.midi <= MAX_RESCUE_GAP_SEMITONES &&
          n.startBeat === bass.startBeat && n.durationBeats === bass.durationBeats && n.velocity === bass.velocity &&
          top.midi >= n.midi + 2 && top.velocity >= n.velocity + 0.08 &&
          !indices.some(i => out[i].isCrossover) &&
          [bass, n].every(key => lastBassGroup.some(i => out[i].hand === 'left' && !out[i].isCrossover &&
            out[i].midi === key.midi && beat - noteEnd(out[i]) <= 0.08 + BEAT_EPS)) &&
          !hasLaterLeftAttack(out, inner, beat, noteEnd(n), n.midi)) {
        setLeft(inner);
      }
    } else if (leftIdx.length > 0 && rightIdx.length > 0 && topHeldMidi > -Infinity) {
      let curMin = Infinity; let curMax = -Infinity; let freshLMin = Infinity; let curMinVel = Infinity; let curMaxVel = -Infinity;
      const usedMidis = new Set<number>();
      for (const n of activeLeft) { curMin = Math.min(curMin, n.midi); curMax = Math.max(curMax, n.midi); usedMidis.add(n.midi); }
      for (const idx of leftIdx) {
        const n = out[idx];
        freshLMin = Math.min(freshLMin, n.midi); curMin = Math.min(curMin, n.midi); curMax = Math.max(curMax, n.midi);
        curMinVel = Math.min(curMinVel, n.velocity); curMaxVel = Math.max(curMaxVel, n.velocity); usedMidis.add(n.midi);
      }
      let countFresh = leftIdx.length;
      let countTotal = activeLeft.length + leftIdx.length;
      for (const idx of rightIdx.slice().sort((a, b) => out[a].midi - out[b].midi)) {
        const n = out[idx];
        // If the bass steps across an inner note while the treble holds,
        // take that note with the bass at its attack, before the crossing.
        if (!activeLeft.length && activeRight.length === 1 && leftIdx.length === 1 && rightIdx.length === 1 &&
            topHeldMidi - n.midi > MAX_HAND_SPAN_SEMITONES && n.midi <= MAX_LEFT_RESCUE_MIDI) {
          const bass = out[leftIdx[0]], next = out[indices[indices.length - 1] + 1];
          if (next?.hand === 'left' && ![bass, n, next, activeRight[0]].some(m => m.isCrossover) &&
              bass.midi < n.midi && n.midi < next.midi && n.midi - bass.midi <= MAX_RESCUE_GAP_SEMITONES &&
              next.midi - bass.midi <= MAX_CROSS_BEAT_SPAN_SEMITONES && next.startBeat === noteEnd(bass) &&
              next.startBeat < noteEnd(n) && noteEnd(n) <= Math.min(noteEnd(next), noteEnd(activeRight[0]))) {
            setLeft(idx);
            break;
          }
        }
        const nextMinVel = Math.min(curMinVel, n.velocity);
        const nextMaxVel = Math.max(curMaxVel, n.velocity);
        const nextMin = Math.min(curMin, n.midi);
        const nextMax = Math.max(curMax, n.midi);
        if (
          n.isCrossover || n.midi > 69 || n.midi <= freshLMin || n.midi - freshLMin > 9 || usedMidis.has(n.midi) ||
          nextMaxVel - nextMinVel > 0.08 || countFresh + 1 > 4 || countTotal + 1 > MAX_HAND_POLYPHONY ||
          nextMax - nextMin > MAX_CROSS_BEAT_SPAN_SEMITONES || nextMax - freshLMin > MAX_CROSS_BEAT_SPAN_SEMITONES ||
          !activeRight.some((h) => h.startBeat < beat - BEAT_EPS && noteEnd(h) > beat + BEAT_EPS && h.midi >= n.midi + 2 && h.velocity >= n.velocity + 0.08)
        ) break;
        setLeft(idx);
        countFresh++; countTotal++; curMin = nextMin; curMax = nextMax; curMinVel = nextMinVel; curMaxVel = nextMaxVel; usedMidis.add(n.midi);
      }
    } else if (
      leftIdx.length === 0 && rightIdx.length >= 1 && rightIdx.length <= 2 && activeLeft.length === 0 &&
      prevLeftMaxEnd <= beat + 0.08 && beat - prevLeftBeat > ROLLED_CHORD_MAX_STEP_BEATS + BEAT_EPS && beat - prevLeftBeat <= 0.6 && topHeldMidi > -Infinity
    ) {
      let rMin = Infinity; let rMax = -Infinity; let rMaxVel = -Infinity; let valid = true;
      for (const idx of rightIdx) {
        const n = out[idx];
        if (n.isCrossover || n.midi > 69 || n.durationBeats < 0.15 || Math.abs(n.velocity - prevLeftVel) > 0.07) { valid = false; break; }
        rMin = Math.min(rMin, n.midi); rMax = Math.max(rMax, n.midi); rMaxVel = Math.max(rMaxVel, n.velocity);
      }
      if (valid && rMax - rMin <= 5 && rMin - prevLeftMaxMidi >= -5 && rMin - prevLeftMaxMidi <= 7 && topHeldMidi >= rMax + 2 && topHeldVel >= rMaxVel + 0.08) {
        for (const idx of rightIdx) setLeft(idx);
      }
    }

    const updated = getOut();
    let leftCount = 0; let maxEnd = -Infinity; let maxMidi = -Infinity; let velSum = 0;
    for (const idx of indices) {
      const n = updated[idx];
      if (n.hand === 'left') {
        activeLeft.push(n); leftCount++;
        maxEnd = Math.max(maxEnd, noteEnd(n)); maxMidi = Math.max(maxMidi, n.midi); velSum += n.velocity;
      } else activeRight.push(n);
    }
    if (leftCount > 0) {
      lastBassGroup = indices;
      prevLeftBeat = beat; prevLeftMaxEnd = maxEnd; prevLeftMaxMidi = maxMidi; prevLeftVel = velSum / leftCount;
    }
  }
}

function restoreSustainedOctaveTopPass3(getOut: () => NoteEvent[], setLeft: (idx: number) => void): void {
  const activeLhIdx: number[] = [];
  for (let idx = 0; idx < getOut().length; idx++) {
    const out = getOut();
    const r = out[idx];
    const [rStart, rEnd] = [r.startBeat, noteEnd(r)];
    for (let k = activeLhIdx.length - 1; k >= 0; k--) if (noteEnd(out[activeLhIdx[k]]) <= rStart + BEAT_EPS) activeLhIdx.splice(k, 1);
    if (r.hand === 'left') { activeLhIdx.push(idx); continue; }
    if (r.isCrossover || r.midi > MAX_LEFT_RESCUE_MIDI || r.durationBeats < 0.75 || hasSimultaneousConflict(out, idx, rStart, r.midi, false)) continue;

    const lh: NoteEvent[] = [];
    const lhIdxSet = new Set<number>();
    let lMinMidi = Infinity; let lMaxMidi = -Infinity; let lMinStart = Infinity; let lMaxStart = -Infinity;
    let dupMidi = false; let hasSimHigh = false;
    const scanStart = rStart - ROLLED_CHORD_MAX_SPREAD_BEATS - BEAT_EPS;
    const scanEnd = rStart + HAND_ANCHOR_WINDOW_BEATS + BEAT_EPS;
    let firstScan = idx;
    while (firstScan > 0 && out[firstScan - 1].startBeat >= scanStart) firstScan--;
    for (let j = firstScan; j < out.length && out[j].startBeat <= scanEnd; j++) {
      if (j === idx) continue;
      const m = out[j];
      if (m.hand === 'right') { if (!m.isCrossover && m.midi >= r.midi + 12) hasSimHigh = true; continue; }
      if (m.isCrossover) continue;
      if (m.midi === r.midi) { dupMidi = true; break; }
      if (m.midi < r.midi && m.durationBeats >= 0.75 && Math.abs(noteEnd(m) - rEnd) <= ROLLED_CHORD_MAX_END_DIFF_BEATS + BEAT_EPS && Math.abs(m.velocity - r.velocity) <= 0.1) {
        lh.push(m); lhIdxSet.add(j);
        lMinMidi = Math.min(lMinMidi, m.midi); lMaxMidi = Math.max(lMaxMidi, m.midi);
        lMinStart = Math.min(lMinStart, m.startBeat); lMaxStart = Math.max(lMaxStart, m.startBeat);
      }
    }
    if (dupMidi || lh.length < 1 || lh.length > 3 || r.midi - lMinMidi > OTHER_HAND_RESCUE_MAX_SPAN) continue;
    if (rStart > lMaxStart + HAND_ANCHOR_WINDOW_BEATS + BEAT_EPS) {
      if (r.midi <= lMaxMidi || rStart - lMinStart > ROLLED_CHORD_MAX_SPREAD_BEATS + BEAT_EPS) continue;
      const starts = [...lh.map((m) => m.startBeat), rStart].sort((a, b) => a - b);
      if (starts.some((s, k) => k > 0 && s - starts[k - 1] > ROLLED_CHORD_MAX_STEP_BEATS + BEAT_EPS)) continue;
    }
    if (hasLaterLeftAttack(out, idx, rStart, rEnd)) continue;

    let earlierCount = 0; let combinedMin = lMinMidi; let combinedMax = r.midi;
    for (const aj of activeLhIdx) {
      if (lhIdxSet.has(aj)) continue;
      const m = out[aj];
      if (m.startBeat < lMinStart - HAND_ANCHOR_WINDOW_BEATS - BEAT_EPS && noteEnd(m) > rStart + BEAT_EPS) {
        earlierCount++; combinedMin = Math.min(combinedMin, m.midi); combinedMax = Math.max(combinedMax, m.midi);
      }
    }
    if (earlierCount + lh.length + 1 > 4 || combinedMax - combinedMin > OTHER_HAND_RESCUE_MAX_SPAN) continue;

    let impossibleForRh = false;
    for (let j = idx + 1; j < out.length && out[j].startBeat < rEnd - 0.1; j++) {
      const h = out[j];
      if (h.hand === 'right' && !h.isCrossover && h.startBeat > rStart + HAND_ANCHOR_WINDOW_BEATS + BEAT_EPS && (h.midi >= r.midi + 11 || (hasSimHigh && h.midi >= r.midi + 10))) {
        impossibleForRh = true; break;
      }
    }
    if (impossibleForRh) { setLeft(idx); activeLhIdx.push(idx); }
  }
}

function restoreArpeggioTopPass4(getOut: () => NoteEvent[], setLeft: (idx: number) => void): void {
  for (let idx = 0; idx < getOut().length; idx++) {
    const out = getOut();
    const r = out[idx];
    if (r.hand !== 'right' || r.isCrossover || r.midi > MAX_LEFT_RESCUE_MIDI || r.durationBeats < 1.0) continue;
    const [rStart, rEnd] = [r.startBeat, noteEnd(r)];
    if (hasSimultaneousConflict(out, idx, rStart, r.midi, true)) continue;

    let prevLhIdx = -1;
    for (let j = idx - 1; j >= 0 && out[j].startBeat >= rStart - 0.6 - BEAT_EPS; j--) {
      if (out[j].hand === 'left' && out[j].startBeat < rStart - HAND_ANCHOR_WINDOW_BEATS - BEAT_EPS) { prevLhIdx = j; break; }
    }
    if (prevLhIdx < 0) continue;
    const prevLh = out[prevLhIdx];
    const stepBeat = rStart - prevLh.startBeat;
    const pitchStep = r.midi - prevLh.midi;
    if (prevLh.isCrossover || stepBeat <= ROLLED_CHORD_MAX_STEP_BEATS + BEAT_EPS || stepBeat > 0.6 + BEAT_EPS || noteEnd(prevLh) > rStart + 0.08 + BEAT_EPS || pitchStep < 3 || pitchStep > 8 || Math.abs(r.velocity - prevLh.velocity) > 0.08 + BEAT_EPS) continue;

    let lhBusy = hasLaterLeftAttack(out, idx, rStart, rEnd);
    for (let j = idx - 1; !lhBusy && j >= 0 && out[j].startBeat >= rStart - 16 - BEAT_EPS; j--) {
      if (out[j].hand === 'left' && noteEnd(out[j]) > rStart + 0.08 + BEAT_EPS) lhBusy = true;
    }
    if (lhBusy) continue;

    let upperGroupCount = 0; let lastGroupBeat = -Infinity; let lastGroupCount = 0;
    let hasUpperChord = false; let maxRhMidi = -Infinity; let lowerRhConflict = false;
    for (let j = idx + 1; j < out.length && out[j].startBeat < rEnd - 0.1; j++) {
      const h = out[j];
      if (h.hand !== 'right' || h.isCrossover || h.startBeat <= rStart + HAND_ANCHOR_WINDOW_BEATS + BEAT_EPS) continue;
      if (h.midi <= r.midi) { lowerRhConflict = true; break; }
      if (h.midi > maxRhMidi) maxRhMidi = h.midi;
      if (h.startBeat - lastGroupBeat > HAND_ANCHOR_WINDOW_BEATS) { upperGroupCount++; lastGroupBeat = h.startBeat; lastGroupCount = 1; }
      else if (++lastGroupCount >= 2) hasUpperChord = true;
    }
    if (!lowerRhConflict && upperGroupCount >= 2 && (maxRhMidi >= r.midi + 10 || (hasUpperChord && maxRhMidi >= r.midi + 9))) setLeft(idx);
  }
}

// In two-voice exercises a pitch cutoff can split a running eighth-note
// line between the hands, leaving the other hand holding a single note.
// Only infer the lower staff for a complete, unambiguous repeated texture.
function restoreSplitLines(notes: NoteEvent[], setLeft: (idx: number) => void): void {
  let split = -Infinity, upper = Infinity;
  for (const n of notes) {
    if (n.isCrossover || n.startBeat % 0.5 !== 0 || n.durationBeats % 0.5 !== 0) return;
    if (n.hand === 'left') split = Math.max(split, n.midi);
    else upper = Math.min(upper, n.midi);
    if (split >= upper) return;
  }
  if (!Number.isFinite(split) || !Number.isFinite(upper)) return;
  const fixes: number[][] = [];
  let leftEnd = -Infinity;
  for (let i = 0; i < notes.length; i++) {
    const hold = notes[i];
    if (hold.hand === 'left') {
      if (hold.durationBeats > 0.5) leftEnd = Math.max(leftEnd, noteEnd(hold));
      continue;
    }
    if (hold.durationBeats < 1.5 || hold.startBeat < leftEnd) continue;
    const end = noteEnd(hold);
    const line: number[] = [];
    let j = i;
    while (j && notes[j - 1].startBeat === hold.startBeat) j--;
    for (; j < notes.length && notes[j].startBeat < end; j++) {
      const n = notes[j];
      if (n === hold) continue;
      if (n.durationBeats !== 0.5 ||
          (line.length && n.startBeat !== noteEnd(notes[line[line.length - 1]]))) break;
      line.push(j);
    }
    // A second note at the final onset makes the lower voice ambiguous.
    if ((j < notes.length && notes[j].startBeat < end) || line.length < 3 || noteEnd(notes[line[line.length - 1]]) !== end) continue;
    const pitches = line.map(k => notes[k].midi);
    const low = Math.min(...pitches), high = Math.max(...pitches);
    if (hold.midi < low && line.every(k => notes[k].hand === 'right')) {
      if (leftEnd === hold.startBeat) fixes.push([i]);
    } else if (hold.midi > high && high - low <= 12 && notes[line[0]].hand === 'left') {
      // The last high note of an Alberti figure often coincides with
      // the next melody attack just outside the held-note interval.
      if (line.length === 3 && pitches[0] < pitches[2] && pitches[2] < pitches[1]) {
        for (; j < notes.length && notes[j].startBeat === end; j++) {
          if (notes[j].midi === high && notes[j].durationBeats === 0.5) line.push(j);
        }
      }
      if (line.some(k => notes[k].hand === 'right')) fixes.push(line);
    }
  }
  if (fixes.length < 2) return;
  for (const line of fixes) for (const idx of line) setLeft(idx);
  // Restore both voices of parallel octaves between established pairs.
  for (let i = 2; i + 3 < notes.length; i++) {
    if (notes[i].hand !== 'right' || notes[i - 2].hand !== 'left' || notes[i + 2].hand !== 'left') continue;
    if ([-2, 0, 2].every(k => {
      const a = notes[i + k], b = notes[i + k + 1];
      return b.hand === 'right' && a.startBeat === notes[i].startBeat + k * 0.25 &&
        a.startBeat === b.startBeat && a.durationBeats === 0.5 && b.durationBeats === 0.5 && b.midi - a.midi === 12;
    })) setLeft(i);
  }
}

// A pitch cutoff can split a sustained chord or the running voice over
// it. Deal with complete, isolated groups before deciding what to lift.
function restoreWideVoices(notes: NoteEvent[], assign: (idx: number, hand: Hand) => void): void {
  if (!notes.some(n => n.hand === 'left') || !notes.some(n => n.hand === 'right')) return;
  let until = -Infinity;
  for (let i = 0; i < notes.length; i++) {
    const start = notes[i].startBeat;
    const free = start >= until - BEAT_EPS;
    until = Math.max(until, noteEnd(notes[i]));
    if (!free) continue;
    let end = until;
    for (let j = i + 1; j < notes.length && notes[j].startBeat === start; j++) end = Math.max(end, noteEnd(notes[j]));
    if (end - start < 0.8 || end - start > 4) continue;
    const held: number[] = [], line: number[] = [];
    let j = i;
    for (; j < notes.length && notes[j].startBeat < end - BEAT_EPS; j++) {
      const n = notes[j];
      if (n.isCrossover || noteEnd(n) > end + BEAT_EPS) break;
      if (n.startBeat === start && noteEnd(n) === end) held.push(j);
      else if (n.durationBeats <= (end - start) * 0.5 && (!line.length || n.durationBeats === notes[line[0]].durationBeats)) line.push(j);
      else break;
    }
    if ((j < notes.length && notes[j].startBeat < end - BEAT_EPS) || !held.length || held.length > 2 || !line.length) continue;
    const a = notes[held[0]], b = notes[held[held.length - 1]];
    const upper = notes[line[0]].midi > Math.max(a.midi, b.midi);
    const edge = upper ? Math.max(a.midi, b.midi) : Math.min(a.midi, b.midi);
    if (Math.abs(a.midi - b.midi) > 5 || line.some(k => upper ? notes[k].midi <= edge : notes[k].midi >= edge)) continue;
    // The quicker part can be a repeated dyad below a single sustained note.
    const [p, q, r, s] = line;
    const repeated = line.length === 4 && notes[p].startBeat === start && notes[q].startBeat === start &&
      notes[r].startBeat === (start + end) / 2 && notes[s].startBeat === notes[r].startBeat &&
      Math.abs(notes[p].midi - notes[q].midi) <= 5 &&
      ((notes[p].midi === notes[r].midi && notes[q].midi === notes[s].midi) ||
       (notes[p].midi === notes[s].midi && notes[q].midi === notes[r].midi));
    if (!repeated && line.some((k, t) => {
      if (!t) return false;
      const prev = notes[line[t - 1]];
      return notes[k].startBeat < noteEnd(prev) - BEAT_EPS || Math.abs(notes[k].midi - prev.midi) > 7;
    })) continue;
    // A compact chord repeated directly after the melody ends stays
    // in the same hand, provided the repeated keys have room to ring.
    let x: NoteEvent | undefined, y: NoteEvent | undefined;
    if (held.length === 2 && notes[j] && notes[j].startBeat - end <= HAND_ANCHOR_WINDOW_BEATS) {
      for (let k = j; k < notes.length && notes[k].startBeat === notes[j].startBeat; k++) {
        const n = notes[k];
        if (n.isCrossover) { x = y = undefined; break; }
        if (n.midi === a.midi) x = n;
        else if (n.midi === b.midi) y = n;
      }
    }
    const restatement = x && y && Math.abs(x.durationBeats - y.durationBeats) <= HAND_ANCHOR_WINDOW_BEATS;
    const splitChord = restatement && a.hand !== b.hand && Math.abs(notes[line[0]].midi - edge) >= 7;
    const singleOnset = line.length === 1 && notes[line[0]].startBeat === start;
    const minGap = singleOnset ? MAX_HAND_SPAN_SEMITONES + 1 : repeated ? 12 : 13;
    if (!splitChord && !held.some(h => line.some(k => notes[h].hand === notes[k].hand &&
        Math.abs(notes[h].midi - notes[k].midi) >= minGap))) continue;
    if (restatement && (!notes[j + 2] || notes[j + 2].startBeat >= Math.max(noteEnd(notes[j]), noteEnd(notes[j + 1])) - BEAT_EPS)) {
      held.push(j, j + 1);
    }
    for (const k of held) assign(k, upper ? 'left' : 'right');
    for (const k of line) assign(k, upper ? 'right' : 'left');
  }
}

/** Restore quiet accompaniment lines/chords split across a pitch-based hand boundary. */
export function assignRolledVoices(notes: NoteEvent[]): NoteEvent[] {
  let out = notes;
  const getOut = () => out;
  const assign = (idx: number, hand: Hand) => {
    if (out[idx].hand === hand) return;
    if (out === notes) out = notes.slice();
    out[idx] = { ...out[idx], hand };
  };
  const setLeft = (idx: number) => assign(idx, 'left');
  restoreSplitLines(out, setLeft);
  restoreRolledAccompPass1(out, setLeft);
  restoreSplitDyadsPass2(getOut, setLeft);
  restoreSustainedOctaveTopPass3(getOut, setLeft);
  restoreArpeggioTopPass4(getOut, setLeft);
  restoreWideVoices(out, assign);
  return out;
}

interface OnsetBucket { repBeat: number; notes: NoteEvent[]; }
interface BucketStats { minStart: number; maxStart: number; minMidi: number; maxMidi: number; minEnd: number; maxEnd: number; }

const scratchLeftRaw: NoteEvent[] = [];
const scratchRightRaw: NoteEvent[] = [];
const scratchLeftOut: NoteEvent[] = [];
const scratchRightOut: NoteEvent[] = [];
const scratchAnchors: NoteEvent[] = [];
const scratchEarlier: NoteEvent[] = [];
const scratchTrialDst: NoteEvent[] = [];
const scratchSimInfo = { overloaded: false, cutoff: 0, lowIdx: -1, highIdx: -1 };
const scratchBucketPool: OnsetBucket[] = Array.from({ length: 16 }, () => ({ repBeat: 0, notes: [] }));
const scratchBuckets: OnsetBucket[] = [];
const scratchBucketOrder: number[] = [];
const scratchAnchorEarlier: NoteEvent[] = [];
const scratchAnchorBucketPool: OnsetBucket[] = Array.from({ length: 16 }, () => ({ repBeat: 0, notes: [] }));
const scratchAnchorBuckets: OnsetBucket[] = [];
const scratchBStats: BucketStats = { minStart: 0, maxStart: 0, minMidi: 0, maxMidi: 0, minEnd: 0, maxEnd: 0 };

function dedupHand(activeNotes: readonly NoteEvent[], hand: Hand, out: NoteEvent[]): void {
  out.length = 0;
  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i];
    if (n.hand !== hand) continue;
    let foundIdx = -1;
    for (let j = 0; j < out.length; j++) if (out[j].midi === n.midi) { foundIdx = j; break; }
    if (foundIdx === -1) out.push(n);
    else if (n.startBeat > out[foundIdx].startBeat || (n.startBeat === out[foundIdx].startBeat && n.velocity > out[foundIdx].velocity)) out[foundIdx] = n;
  }
}

function sortByMidiAsc(arr: NoteEvent[]): void {
  for (let i = 1; i < arr.length; i++) {
    const cur = arr[i]; let j = i - 1;
    while (j >= 0 && arr[j].midi > cur.midi) { arr[j + 1] = arr[j]; j--; }
    arr[j + 1] = cur;
  }
}

function sortByStartBeatDesc(arr: NoteEvent[]): void {
  for (let i = 1; i < arr.length; i++) {
    const cur = arr[i]; let j = i - 1;
    while (j >= 0 && arr[j].startBeat < cur.startBeat) { arr[j + 1] = arr[j]; j--; }
    arr[j + 1] = cur;
  }
}

function groupIntoOnsetBuckets(notes: NoteEvent[], pool: OnsetBucket[], outBuckets: OnsetBucket[]): void {
  sortByStartBeatDesc(notes);
  outBuckets.length = 0;
  let poolUsed = 0;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    let bucket: OnsetBucket | null = null;
    for (let b = 0; b < outBuckets.length; b++) {
      if (Math.abs(outBuckets[b].repBeat - n.startBeat) <= HAND_ANCHOR_WINDOW_BEATS) { bucket = outBuckets[b]; break; }
    }
    if (!bucket) {
      if (poolUsed >= pool.length) pool.push({ repBeat: 0, notes: [] });
      bucket = pool[poolUsed++];
      bucket.repBeat = n.startBeat;
      bucket.notes.length = 0;
      outBuckets.push(bucket);
    }
    bucket.notes.push(n);
  }
}

function measureBucketStats(notes: readonly NoteEvent[], out: BucketStats): void {
  let minStart = Infinity; let maxStart = -Infinity; let minMidi = Infinity; let maxMidi = -Infinity; let minEnd = Infinity; let maxEnd = -Infinity;
  for (let k = 0; k < notes.length; k++) {
    const n = notes[k];
    if (n.startBeat < minStart) minStart = n.startBeat;
    if (n.startBeat > maxStart) maxStart = n.startBeat;
    if (n.midi < minMidi) minMidi = n.midi;
    if (n.midi > maxMidi) maxMidi = n.midi;
    const e = noteEnd(n);
    if (e < minEnd) minEnd = e;
    if (e > maxEnd) maxEnd = e;
  }
  out.minStart = minStart; out.maxStart = maxStart; out.minMidi = minMidi; out.maxMidi = maxMidi; out.minEnd = minEnd; out.maxEnd = maxEnd;
}

function chainAnchorCutoff(
  buckets: readonly OnsetBucket[], latestBeat: number, baseCutoff: number,
  initCount: number, initMinMidi: number, initMaxMidi: number, initMinStart: number, initMinEnd: number, initMaxEnd: number, brokenMode: boolean,
): number {
  const maxStep = brokenMode ? BROKEN_CHORD_MAX_STEP_BEATS : ROLLED_CHORD_MAX_STEP_BEATS;
  const maxSpread = brokenMode ? BROKEN_CHORD_MAX_SPREAD_BEATS : ROLLED_CHORD_MAX_SPREAD_BEATS;
  const maxSpan = brokenMode ? BROKEN_CHORD_MAX_SPAN_SEMITONES : MAX_HAND_SPAN_SEMITONES;
  let count = initCount; let minMidi = initMinMidi; let maxMidi = initMaxMidi;
  let minStart = initMinStart; let minEnd = initMinEnd; let maxEnd = initMaxEnd;
  let dir: -1 | 0 | 1 = 0; let totalStep = 0; let cutoff = baseCutoff;

  for (let b = 0; b < buckets.length; b++) {
    const bNotes = buckets[b].notes;
    if (count + bNotes.length > MAX_HAND_POLYPHONY) break;
    measureBucketStats(bNotes, scratchBStats);
    const step = minStart - scratchBStats.maxStart;
    if (step > maxStep + BEAT_EPS || latestBeat - scratchBStats.minStart > maxSpread + BEAT_EPS) break;
    const nextMinMidi = Math.min(scratchBStats.minMidi, minMidi);
    const nextMaxMidi = Math.max(scratchBStats.maxMidi, maxMidi);
    if (nextMaxMidi - nextMinMidi > maxSpan) break;
    let nextDir: -1 | 0 | 1 = dir;
    let isMonotonic = false;
    if (scratchBStats.maxMidi < minMidi && (dir === 0 || dir === 1)) { isMonotonic = true; nextDir = 1; }
    else if (scratchBStats.minMidi > maxMidi && (dir === 0 || dir === -1)) { isMonotonic = true; nextDir = -1; }
    const nextMinEnd = Math.min(scratchBStats.minEnd, minEnd);
    const nextMaxEnd = Math.max(scratchBStats.maxEnd, maxEnd);
    const endsMatch = nextMaxEnd - nextMinEnd <= ROLLED_CHORD_MAX_END_DIFF_BEATS + BEAT_EPS;
    const sustained = isMonotonic && nextMinEnd - latestBeat >= ROLLED_CHORD_MIN_OVERLAP_BEATS - BEAT_EPS;
    if (brokenMode ? (!isMonotonic || !endsMatch || !sustained) : ((!endsMatch && !sustained) || (step > ROLLED_CHORD_TIGHT_STEP_BEATS + BEAT_EPS && (!endsMatch || !sustained)))) break;

    count += bNotes.length; minMidi = nextMinMidi; maxMidi = nextMaxMidi; minStart = scratchBStats.minStart;
    minEnd = nextMinEnd; maxEnd = nextMaxEnd; dir = nextDir; totalStep += step;
    if (brokenMode ? b + 1 >= 2 : totalStep <= (b + 1) * ROLLED_CHORD_TIGHT_STEP_BEATS + BEAT_EPS) cutoff = minStart - BEAT_EPS;
  }
  return cutoff;
}

/** Earliest `startBeat` cutoff belonging to the hand's unified anchor onset. */
export function computeUnifiedAnchorCutoff(sorted: readonly NoteEvent[]): number {
  const len = sorted.length;
  if (len === 0) return -Infinity;
  let latestBeat = -Infinity;
  for (let i = 0; i < len; i++) if (sorted[i].startBeat > latestBeat) latestBeat = sorted[i].startBeat;
  const baseCutoff = latestBeat - HAND_ANCHOR_WINDOW_BEATS;
  if (len <= 1) return baseCutoff;

  let anchorCount = 0; let anchorMinMidi = Infinity; let anchorMaxMidi = -Infinity;
  let anchorMinStart = Infinity; let anchorMinEnd = Infinity; let anchorMaxEnd = -Infinity;
  scratchAnchorEarlier.length = 0;
  for (let i = 0; i < len; i++) {
    const n = sorted[i];
    if (n.startBeat >= baseCutoff) {
      anchorCount++; anchorMinMidi = Math.min(anchorMinMidi, n.midi); anchorMaxMidi = Math.max(anchorMaxMidi, n.midi);
      anchorMinStart = Math.min(anchorMinStart, n.startBeat);
      const e = noteEnd(n); anchorMinEnd = Math.min(anchorMinEnd, e); anchorMaxEnd = Math.max(anchorMaxEnd, e);
    } else scratchAnchorEarlier.push(n);
  }
  if (!scratchAnchorEarlier.length || anchorCount === 0 || anchorCount >= MAX_HAND_POLYPHONY || anchorMaxMidi - anchorMinMidi > MAX_HAND_SPAN_SEMITONES) return baseCutoff;

  groupIntoOnsetBuckets(scratchAnchorEarlier, scratchAnchorBucketPool, scratchAnchorBuckets);
  let cutoff = chainAnchorCutoff(scratchAnchorBuckets, latestBeat, baseCutoff, anchorCount, anchorMinMidi, anchorMaxMidi, anchorMinStart, anchorMinEnd, anchorMaxEnd, false);
  if (scratchAnchorBuckets.length >= 2 && anchorMaxMidi - anchorMinMidi <= BROKEN_CHORD_MAX_SPAN_SEMITONES) {
    cutoff = Math.min(cutoff, chainAnchorCutoff(scratchAnchorBuckets, latestBeat, baseCutoff, anchorCount, anchorMinMidi, anchorMaxMidi, anchorMinStart, anchorMinEnd, anchorMaxEnd, true));
  }
  return cutoff;
}

type PedalCoverage = (held: NoteEvent) => boolean;

// A sustained voice and a moving finger can share an octave. Do not stretch
// for short legato tails, unrelated arpeggio steps or a new block chord.
function canKeepHeldOctave(notes: readonly NoteEvent[], pedalCovers?: PedalCoverage): boolean {
  if (notes.length > 3) return false;
  let latest = -Infinity, earliest = Infinity;
  for (const n of notes) {
    earliest = Math.min(earliest, n.startBeat);
    latest = Math.max(latest, n.startBeat);
  }
  let attacks = 0;
  let needsFinger = false;
  for (const n of notes) {
    if (n.startBeat >= latest - HAND_ANCHOR_WINDOW_BEATS) attacks++;
    else if (n.startBeat > earliest + HAND_ANCHOR_WINDOW_BEATS || n.durationBeats < 0.8 ||
        noteEnd(n) < latest + 0.15 - BEAT_EPS) return false;
    else if (!pedalCovers?.(n)) needsFinger = true;
  }
  // A change of pedal damps any released voice, even if the pedal goes down again.
  return attacks === 1 && needsFinger;
}

export function handNeedsRelief(sorted: readonly NoteEvent[], allowHeldOctave = true, pedalCovers?: PedalCoverage): boolean {
  const len = sorted.length;
  if (len <= 1) return false;
  const span = sorted[len - 1].midi - sorted[0].midi;
  if (len > MAX_HAND_POLYPHONY || span > MAX_HAND_SPAN_SEMITONES) return true;
  if (span <= MAX_CROSS_BEAT_SPAN_SEMITONES) return false;
  if (allowHeldOctave && span <= 12 && canKeepHeldOctave(sorted, pedalCovers)) return false;
  const cutoff = computeUnifiedAnchorCutoff(sorted);
  let anchorMin = Infinity; let anchorMax = -Infinity; let hasEarlier = false;
  for (let i = 0; i < len; i++) {
    const n = sorted[i];
    if (n.startBeat >= cutoff) { anchorMin = Math.min(anchorMin, n.midi); anchorMax = Math.max(anchorMax, n.midi); }
    else hasEarlier = true;
  }
  if (!hasEarlier) return false;
  for (let i = 0; i < len; i++) {
    if (sorted[i].startBeat < cutoff && Math.max(sorted[i].midi, anchorMax) - Math.min(sorted[i].midi, anchorMin) > MAX_CROSS_BEAT_SPAN_SEMITONES) return true;
  }
  return false;
}

function inspectSimultaneousOverload(sorted: readonly NoteEvent[]): void {
  scratchSimInfo.overloaded = false; scratchSimInfo.cutoff = 0; scratchSimInfo.lowIdx = -1; scratchSimInfo.highIdx = -1;
  if (sorted.length <= 1) return;
  let latestBeat = -Infinity;
  for (let i = 0; i < sorted.length; i++) if (sorted[i].startBeat > latestBeat) latestBeat = sorted[i].startBeat;
  const cutoff = latestBeat - HAND_ANCHOR_WINDOW_BEATS;
  let anchorCount = 0; let anchorMin = Infinity; let anchorMax = -Infinity; let lowIdx = -1; let highIdx = -1;
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i].startBeat < cutoff) continue;
    anchorCount++;
    if (sorted[i].midi < anchorMin) { anchorMin = sorted[i].midi; lowIdx = i; }
    if (sorted[i].midi > anchorMax) { anchorMax = sorted[i].midi; highIdx = i; }
  }
  if (anchorCount > 1 && (anchorCount > MAX_HAND_POLYPHONY || anchorMax - anchorMin > MAX_HAND_SPAN_SEMITONES)) {
    scratchSimInfo.overloaded = true; scratchSimInfo.cutoff = cutoff; scratchSimInfo.lowIdx = lowIdx; scratchSimInfo.highIdx = highIdx;
  }
}

function tryRescueEdgeNotes(src: NoteEvent[], dst: NoteEvent[], isSrcRight: boolean): void {
  if (dst.length === 0 || dst.length >= MAX_HAND_POLYPHONY) return;
  inspectSimultaneousOverload(src);
  if (!scratchSimInfo.overloaded) return;

  const origDstLen = dst.length;
  const [origDstMin, origDstMax] = [dst[0].midi, dst[dst.length - 1].midi];
  let [dstMin, dstMax] = [origDstMin, origDstMax];
  let dstLatestBeat = -Infinity;
  for (let i = 0; i < dst.length; i++) if (dst[i].startBeat > dstLatestBeat) dstLatestBeat = dst[i].startBeat;

  while (dst.length < MAX_HAND_POLYPHONY && scratchSimInfo.overloaded) {
    const candIdx = isSrcRight ? scratchSimInfo.lowIdx : scratchSimInfo.highIdx;
    if (candIdx < 0) break;
    const candidate = src[candIdx];
    if (isSrcRight ? candidate.midi > MAX_LEFT_RESCUE_MIDI : candidate.midi < MIN_RIGHT_RESCUE_MIDI) break;
    let remainingEdge = isSrcRight ? Infinity : -Infinity;
    for (let i = 0; i < src.length; i++) {
      if (i !== candIdx && src[i].startBeat >= scratchSimInfo.cutoff && (isSrcRight ? src[i].midi < remainingEdge : src[i].midi > remainingEdge)) remainingEdge = src[i].midi;
    }
    if (!Number.isFinite(remainingEdge)) break;

    const nextDstMin = Math.min(candidate.midi, dstMin);
    const nextDstMax = Math.max(candidate.midi, dstMax);
    if (isSrcRight ? nextDstMax >= remainingEdge : nextDstMin <= remainingEdge) break;
    const origGap = isSrcRight ? candidate.midi - origDstMax : origDstMin - candidate.midi;
    const nearestGap = isSrcRight ? candidate.midi - dstMax : dstMin - candidate.midi;
    if (origGap > MAX_RESCUE_GAP_SEMITONES || Math.max(origDstMax, candidate.midi) - Math.min(origDstMin, candidate.midi) > OTHER_HAND_RESCUE_MAX_SPAN || nearestGap > MAX_RESCUE_GAP_SEMITONES) break;
    if (origDstLen === 1 && ((origGap >= 5 && dst[0].durationBeats <= 0.25 && candidate.durationBeats >= (origGap >= 8 ? 2 : 3) * dst[0].durationBeats) || (origGap >= 8 && !isSrcRight && candidate.midi > MAX_LEFT_RESCUE_MIDI))) break;
    if (nextDstMax - nextDstMin > (Math.abs(candidate.startBeat - dstLatestBeat) <= HAND_ANCHOR_WINDOW_BEATS ? OTHER_HAND_RESCUE_MAX_SPAN : MAX_CROSS_BEAT_SPAN_SEMITONES)) break;

    const unison = dst.findIndex((n) => n.midi === candidate.midi);
    if (unison !== -1) {
      if (noteEnd(candidate) > noteEnd(dst[unison]) + BEAT_EPS) { dst[unison] = candidate; dstLatestBeat = Math.max(dstLatestBeat, candidate.startBeat); }
      src.splice(candIdx, 1); inspectSimultaneousOverload(src); continue;
    }
    scratchTrialDst.length = 0;
    for (let i = 0; i < dst.length; i++) scratchTrialDst.push(dst[i]);
    scratchTrialDst.push(candidate);
    sortByMidiAsc(scratchTrialDst);
    if (handNeedsRelief(scratchTrialDst)) break;

    src.splice(candIdx, 1); dst.push(candidate); sortByMidiAsc(dst);
    dstMin = nextDstMin; dstMax = nextDstMax;
    if (candidate.startBeat > dstLatestBeat) dstLatestBeat = candidate.startBeat;
    inspectSimultaneousOverload(src);
  }
}

function resolveSingleHandWholeChords(src: readonly NoteEvent[], out: NoteEvent[], allowHeldOctave: boolean, pedalCovers?: PedalCoverage): void {
  out.length = 0;
  if (src.length === 0) return;
  if (!handNeedsRelief(src, allowHeldOctave, pedalCovers)) { for (let i = 0; i < src.length; i++) out.push(src[i]); return; }

  const anchorCutoff = computeUnifiedAnchorCutoff(src);
  scratchAnchors.length = 0; scratchEarlier.length = 0;
  for (let i = 0; i < src.length; i++) (src[i].startBeat >= anchorCutoff ? scratchAnchors : scratchEarlier).push(src[i]);
  if (scratchAnchors.length === 0) scratchAnchors.push(src[0]);

  for (let i = 1; i < scratchAnchors.length; i++) {
    const cur = scratchAnchors[i]; let j = i - 1;
    while (j >= 0 && (scratchAnchors[j].velocity < cur.velocity || (scratchAnchors[j].velocity === cur.velocity && scratchAnchors[j].startBeat < cur.startBeat))) {
      scratchAnchors[j + 1] = scratchAnchors[j]; j--;
    }
    scratchAnchors[j + 1] = cur;
  }

  let keptMin = Infinity; let keptMax = -Infinity;
  for (let i = 0; i < scratchAnchors.length && out.length < MAX_HAND_POLYPHONY; i++) {
    const n = scratchAnchors[i];
    const nextMin = out.length === 0 ? n.midi : Math.min(n.midi, keptMin);
    const nextMax = out.length === 0 ? n.midi : Math.max(n.midi, keptMax);
    if (out.length === 0 || nextMax - nextMin <= MAX_HAND_SPAN_SEMITONES) { out.push(n); keptMin = nextMin; keptMax = nextMax; }
  }

  // A quiet bass chord can lose several keys to one short, louder inner
  // voice. Prefer a larger playable grip when it also keeps the bass.
  if (!scratchEarlier.length && src[0].hand === 'left' && src.length > out.length + 1 &&
      src.every(n => n.startBeat === src[0].startBeat) && !out.includes(src[0])) {
    let count = 1;
    while (count < src.length && count < MAX_HAND_POLYPHONY &&
           src[count].midi - src[0].midi <= MAX_HAND_SPAN_SEMITONES) count++;
    if (count < src.length && count > out.length && noteEnd(src[0]) > noteEnd(src[count])) {
      out.length = 0;
      for (let i = 0; i < count; i++) out.push(src[i]);
    }
  }

  if (scratchEarlier.length > 0 && out.length < MAX_HAND_POLYPHONY) {
    groupIntoOnsetBuckets(scratchEarlier, scratchBucketPool, scratchBuckets);
    const keptCenter = (keptMin + keptMax) * 0.5;
    scratchBucketOrder.length = 0;
    for (let b = 0; b < scratchBuckets.length; b++) scratchBucketOrder.push(b);
    const avgDist = (b: OnsetBucket) => { let s = 0; for (let k = 0; k < b.notes.length; k++) s += Math.abs(b.notes[k].midi - keptCenter); return s / b.notes.length; };
    for (let i = 1; i < scratchBucketOrder.length; i++) {
      const curIdx = scratchBucketOrder[i]; const curB = scratchBuckets[curIdx]; const curDist = avgDist(curB);
      let j = i - 1;
      while (j >= 0) {
        const prevB = scratchBuckets[scratchBucketOrder[j]]; const beatDiff = curB.repBeat - prevB.repBeat;
        if (beatDiff < -BEAT_EPS || (Math.abs(beatDiff) <= BEAT_EPS && avgDist(prevB) <= curDist)) break;
        scratchBucketOrder[j + 1] = scratchBucketOrder[j]; j--;
      }
      scratchBucketOrder[j + 1] = curIdx;
    }
    for (let i = 0; i < scratchBucketOrder.length; i++) {
      const bNotes = scratchBuckets[scratchBucketOrder[i]].notes;
      if (out.length + bNotes.length > MAX_HAND_POLYPHONY) continue;
      let nextMin = keptMin; let nextMax = keptMax;
      for (let k = 0; k < bNotes.length; k++) { nextMin = Math.min(nextMin, bNotes[k].midi); nextMax = Math.max(nextMax, bNotes[k].midi); }
      if (nextMax - nextMin <= MAX_CROSS_BEAT_SPAN_SEMITONES) {
        for (let k = 0; k < bNotes.length; k++) out.push(bNotes[k]);
        keptMin = nextMin; keptMax = nextMax;
      }
    }
  }
  sortByMidiAsc(out);
}

/** Shared zero-allocation two-hand physical reach resolver for synchronized keyboard, waterfall, and 3D hands. */
export function resolvePhysicalTwoHandNotes(activeNotes: readonly NoteEvent[], outLeft: NoteEvent[], outRight: NoteEvent[], pedal: boolean | PedalCoverage = false): void {
  outLeft.length = 0; outRight.length = 0;
  if (activeNotes.length === 0) return;
  dedupHand(activeNotes, 'left', scratchLeftRaw);
  dedupHand(activeNotes, 'right', scratchRightRaw);
  sortByMidiAsc(scratchLeftRaw);
  sortByMidiAsc(scratchRightRaw);
  tryRescueEdgeNotes(scratchRightRaw, scratchLeftRaw, true);
  tryRescueEdgeNotes(scratchLeftRaw, scratchRightRaw, false);
  const pedalCovers = typeof pedal === 'function' ? pedal : undefined;
  const allowHeldOctave = pedal !== true && (!scratchLeftRaw.length || !scratchRightRaw.length ||
    scratchLeftRaw[scratchLeftRaw.length - 1].midi < scratchRightRaw[0].midi);
  resolveSingleHandWholeChords(scratchLeftRaw, outLeft, allowHeldOctave, pedalCovers);
  resolveSingleHandWholeChords(scratchRightRaw, outRight, allowHeldOctave, pedalCovers);
}

/** Backward-compatible single-hand wrapper around `resolvePhysicalTwoHandNotes`. */
export function filterPhysicalHandNotes(activeNotes: readonly NoteEvent[], hand: Hand, out: NoteEvent[]): NoteEvent[] {
  resolvePhysicalTwoHandNotes(activeNotes, scratchLeftOut, scratchRightOut);
  const src = hand === 'left' ? scratchLeftOut : scratchRightOut;
  out.length = 0;
  for (let i = 0; i < src.length; i++) out.push(src[i]);
  return out;
}
