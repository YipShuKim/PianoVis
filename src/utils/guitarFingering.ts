import type { NoteEvent } from '../types/piano';
import type {
  GuitarCategory,
  GuitarFinger,
  GuitarNotePlan,
  GuitarStringIndex,
  GuitarStringName,
  GuitarStringNumber,
  GuitarTechnique,
  RightHandFinger,
} from '../types/guitar';

/** Open standard-tuned guitar strings ordered lowest to highest: E2(40), A2(45), D3(50), G3(55), B3(59), E4(64). */
export const GUITAR_OPEN_STRINGS = [40, 45, 50, 55, 59, 64] as const;

/** String labels ordered lowest (6th string) to highest (1st string). */
export const GUITAR_STRING_NAMES = ['E6', 'A5', 'D4', 'G3', 'B2', 'e1'] as const;

/** Standard string numbering ordered lowest (6) to highest (1). */
export const GUITAR_STRING_NUMBERS = [6, 5, 4, 3, 2, 1] as const;

/** Standard classical guitar neck upper fret (fret 19 on e1 = B5 / MIDI 83). */
export const GUITAR_MAX_FRET = 19;

/** Extended upper fret limit on high e1 so MIDI 84..88 never crash planning. */
export const GUITAR_EXTENDED_MAX_FRET = 24;

export const GUITAR_MIN_MIDI = 40;
export const GUITAR_STANDARD_MAX_MIDI = 83;
export const GUITAR_EXTENDED_MAX_MIDI = 88;

const ONSET_CLUSTER_EPS_BEATS = 1e-3;
const MAX_ERGONOMIC_FRET_SPAN = 4;
const MAX_WIDE_FRET_SPAN = 5;
const MAX_CHORD_STATES = 8;
const MAX_FALLBACK_DFS_NODES = 960;

export interface GuitarPitchCandidate {
  stringIndex: GuitarStringIndex;
  fret: number;
  stringName: GuitarStringName;
  stringNumber: GuitarStringNumber;
}

export interface GuitarPerformanceOptions {
  tempoBpm?: number;
  category?: GuitarCategory;
  preferLowerPosition?: boolean;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function normalizeVelocity01(velocity: number): number {
  if (!Number.isFinite(velocity)) return 0.72;
  const scaled = velocity > 1 ? velocity / 127 : velocity;
  return clamp(scaled, 0.05, 1);
}

/** Maps string index `0..5` to `'E6' | 'A5' | 'D4' | 'G3' | 'B2' | 'e1'`. */
export function getGuitarStringName(index: GuitarStringIndex): GuitarStringName {
  return GUITAR_STRING_NAMES[index];
}

/** Maps string index `0..5` to standard numbering `6..1`. */
export function getGuitarStringNumber(index: GuitarStringIndex): GuitarStringNumber {
  return GUITAR_STRING_NUMBERS[index];
}

function computeCandidatesForMidi(safeMidi: number): GuitarPitchCandidate[] {
  const candidates: GuitarPitchCandidate[] = [];
  for (let s = 5; s >= 0; s--) {
    const stringIndex = s as GuitarStringIndex;
    const fret = safeMidi - GUITAR_OPEN_STRINGS[stringIndex];
    const maxFret = stringIndex === 5 ? GUITAR_EXTENDED_MAX_FRET : GUITAR_MAX_FRET;
    if (fret < 0 || fret > maxFret) continue;
    candidates.push({
      stringIndex,
      fret,
      stringName: GUITAR_STRING_NAMES[stringIndex],
      stringNumber: GUITAR_STRING_NUMBERS[stringIndex],
    });
  }
  candidates.sort((a, b) => a.fret - b.fret || b.stringIndex - a.stringIndex);
  return candidates;
}

const CANDIDATE_TABLE: readonly (readonly GuitarPitchCandidate[])[] = Array.from(
  { length: GUITAR_EXTENDED_MAX_MIDI - GUITAR_MIN_MIDI + 1 },
  (_, idx) => computeCandidatesForMidi(GUITAR_MIN_MIDI + idx),
);

function getCachedCandidates(midi: number): readonly GuitarPitchCandidate[] {
  const safeMidi = Number.isFinite(midi)
    ? clamp(Math.round(midi), GUITAR_MIN_MIDI, GUITAR_EXTENDED_MAX_MIDI)
    : 64;
  return CANDIDATE_TABLE[safeMidi - GUITAR_MIN_MIDI];
}

/**
 * Returns all valid `(stringIndex, fret, stringName, stringNumber)` candidates for a
 * MIDI pitch. Standard frets span `0..19` (MIDI 40..83); MIDI 84..88 map cleanly onto
 * high e1 frets `20..24`, and out-of-range inputs clamp to `[40, 88]`.
 */
export function midiToGuitarCandidates(midi: number): GuitarPitchCandidate[] {
  return getCachedCandidates(midi).slice();
}

interface IndexedNote {
  note: NoteEvent;
  originalIndex: number;
  clampedMidi: number;
  velNorm: number;
}

interface TimeSlice {
  startBeat: number;
  maxDurationBeats: number;
  minDurationBeats: number;
  avgVelNorm: number;
  items: IndexedNote[];
}

interface ChordFingerResult {
  fingers: GuitarFinger[];
  barreFret: number | undefined;
  position: number;
  minFret: number;
  maxFret: number;
  span: number;
}

interface SliceDPState {
  assignments: GuitarPitchCandidate[];
  fingers: GuitarFinger[];
  barreFret: number | undefined;
  usedStringMask: number;
  lowString: GuitarStringIndex;
  highString: GuitarStringIndex;
  avgString: number;
  handPosition: number;
  allOpen: boolean;
  unaryCost: number;
}

function getPositionWeight(
  category: GuitarCategory | undefined,
  preferLowerPosition: boolean | undefined,
): number {
  let w = 0.72;
  if (category === 'beginner') w = 1.65;
  else if (category === 'etude') w = 0.85;
  else if (category === 'pop') w = 0.9;
  else if (category === 'classical') w = 0.62;
  if (preferLowerPosition === true) w *= 1.5;
  else if (preferLowerPosition === false) w *= 0.7;
  return w;
}

/**
 * Assigns left-hand fingers (`0..4`) and detects full/partial barres for a chord
 * shape without falsely flagging open cowboy chords (E, Em, A, Am, C, D, G).
 */
function assignChordFingersAndBarre(
  assignments: readonly GuitarPitchCandidate[],
): ChordFingerResult {
  const count = assignments.length;
  const fingers: GuitarFinger[] = new Array(count).fill(0);

  let minFret = 999;
  let maxFret = 0;
  let frettedCount = 0;
  let minFretCount = 0;
  let minBarreString = 6;

  for (let i = 0; i < count; i++) {
    const f = assignments[i].fret;
    if (f > 0) {
      frettedCount++;
      if (f < minFret) {
        minFret = f;
        minFretCount = 1;
        minBarreString = assignments[i].stringIndex;
      } else if (f === minFret) {
        minFretCount++;
        if (assignments[i].stringIndex < minBarreString) {
          minBarreString = assignments[i].stringIndex;
        }
      }
      if (f > maxFret) maxFret = f;
    }
  }

  if (frettedCount === 0) {
    return {
      fingers,
      barreFret: undefined,
      position: 1,
      minFret: 0,
      maxFret: 0,
      span: 0,
    };
  }

  const span = maxFret - minFret;
  const position = clamp(minFret, 1, 20);

  if (count === 1) {
    const c = assignments[0];
    // For isolated high single notes, default to finger 1 (DP transitions refine continuity later).
    fingers[0] = (c.fret === 1 ? 1 : c.fret === 2 ? 2 : c.fret === 3 ? 3 : c.fret === 4 ? 4 : 1) as GuitarFinger;
    return { fingers, barreFret: undefined, position, minFret, maxFret, span: 0 };
  }

  let hasOpenAboveBarre = false;
  for (let i = 0; i < count; i++) {
    if (assignments[i].fret === 0 && assignments[i].stringIndex > minBarreString) {
      hasOpenAboveBarre = true;
      break;
    }
  }

  const isBarre =
    !hasOpenAboveBarre &&
    minFretCount >= 2 &&
    (frettedCount > 4 ||
      (maxFret > minFret && frettedCount >= 4) ||
      minFretCount >= 3);

  if (isBarre) {
    const remaining: number[] = [];
    for (let i = 0; i < count; i++) {
      if (assignments[i].fret === minFret) {
        fingers[i] = 1;
      } else if (assignments[i].fret > minFret) {
        remaining.push(i);
      }
    }
    remaining.sort(
      (a, b) =>
        assignments[a].fret - assignments[b].fret ||
        assignments[a].stringIndex - assignments[b].stringIndex,
    );
    const pool: readonly GuitarFinger[] = [2, 3, 4];
    for (let k = 0; k < remaining.length; k++) {
      const idx = remaining[k];
      const delta = assignments[idx].fret - minFret;
      if (remaining.length === 1 && delta >= 3) {
        fingers[idx] = 4;
      } else if (remaining.length === 1 && delta === 2) {
        fingers[idx] = 3;
      } else {
        fingers[idx] = k < pool.length ? pool[k] : 4;
      }
    }
    return {
      fingers,
      barreFret: clamp(minFret, 1, 20),
      position,
      minFret,
      maxFret,
      span,
    };
  }

  // Non-barre open / closed chord shape.
  const frettedIndices: number[] = [];
  for (let i = 0; i < count; i++) {
    if (assignments[i].fret > 0) frettedIndices.push(i);
  }
  frettedIndices.sort(
    (a, b) =>
      assignments[a].fret - assignments[b].fret ||
      assignments[a].stringIndex - assignments[b].stringIndex,
  );

  // Special ergonomic power-chord mapping (2 notes separated by 2 frets -> fingers 1 and 3).
  if (frettedIndices.length === 2 && span === 2) {
    fingers[frettedIndices[0]] = 1;
    fingers[frettedIndices[1]] = 3;
  } else if (frettedIndices.length === 2 && span >= 3) {
    fingers[frettedIndices[0]] = 1;
    fingers[frettedIndices[1]] = 4;
  } else {
    // Assign fingers monotonically with sorted fret order so lower frets never sit on higher fingers.
    let usedMask = 0;
    let prevFinger = 0;
    for (let k = 0; k < frettedIndices.length; k++) {
      const idx = frettedIndices[k];
      const delta = assignments[idx].fret - minFret;
      const remaining = frettedIndices.length - k - 1;
      const preferred =
        minFret <= 2 && maxFret <= 4 && frettedIndices.length <= 3
          ? clamp(assignments[idx].fret, 1, 4)
          : clamp(1 + Math.min(3, delta), 1, 4);
      const minAllowed = clamp(prevFinger + 1, 1, 4);
      const maxAllowed = clamp(4 - Math.min(3, remaining), minAllowed, 4);
      let chosen = clamp(preferred, minAllowed, maxAllowed) as GuitarFinger;
      if ((usedMask & (1 << chosen)) !== 0) {
        let found = 0;
        for (let f = minAllowed; f <= 4; f++) {
          if ((usedMask & (1 << f)) === 0) {
            found = f;
            break;
          }
        }
        if (found === 0) {
          for (let f = 1; f <= 4; f++) {
            if ((usedMask & (1 << f)) === 0) {
              found = f;
              break;
            }
          }
        }
        chosen = (found || 4) as GuitarFinger;
      }
      usedMask |= 1 << chosen;
      fingers[idx] = chosen;
      prevFinger = chosen;
    }
  }

  return { fingers, barreFret: undefined, position, minFret, maxFret, span };
}

function buildSingleNoteStates(
  slice: TimeSlice,
  posWeight: number,
  category: GuitarCategory | undefined,
): SliceDPState[] {
  const item = slice.items[0];
  const cands = getCachedCandidates(item.clampedMidi);
  const states: SliceDPState[] = new Array(cands.length);

  for (let i = 0; i < cands.length; i++) {
    const c = cands[i];
    const isOpen = c.fret === 0;
    const position = isOpen ? 1 : clamp(c.fret, 1, 20);
    let unaryCost = 0;

    if (isOpen) {
      unaryCost = category === 'beginner' ? -1.45 : -0.6;
    } else {
      unaryCost = c.fret * posWeight;
      if (c.fret > 12) unaryCost += (c.fret - 12) * 0.55;
      // Slightly prefer wound bass strings for bass pitches (<= E3) and plain strings for melody (>= G3).
      if (item.clampedMidi <= 52 && c.stringIndex > 2) unaryCost += 0.9;
      if (item.clampedMidi >= 64 && c.stringIndex < 3) unaryCost += 0.85;
    }

    const finger: GuitarFinger = isOpen
      ? 0
      : ((c.fret <= 4 ? c.fret : 1) as GuitarFinger);

    states[i] = {
      assignments: [c],
      fingers: [finger],
      barreFret: undefined,
      usedStringMask: 1 << c.stringIndex,
      lowString: c.stringIndex,
      highString: c.stringIndex,
      avgString: c.stringIndex,
      handPosition: position,
      allOpen: isOpen,
      unaryCost,
    };
  }

  return states;
}

function scoreChordCombo(
  assignments: readonly GuitarPitchCandidate[],
  posWeight: number,
  category: GuitarCategory | undefined,
): SliceDPState | null {
  const count = assignments.length;
  const fingerInfo = assignChordFingersAndBarre(assignments);

  // Reject impossible stretches beyond 5 frets (allow 5 only as expensive fallback).
  if (fingerInfo.span > MAX_WIDE_FRET_SPAN) {
    return null;
  }

  let usedMask = 0;
  let lowStr = 5 as GuitarStringIndex;
  let highStr = 0 as GuitarStringIndex;
  let strSum = 0;
  let openCount = 0;
  let cost = 0;

  for (let i = 0; i < count; i++) {
    const c = assignments[i];
    const bit = 1 << c.stringIndex;
    usedMask |= bit;
    if (c.stringIndex < lowStr) lowStr = c.stringIndex;
    if (c.stringIndex > highStr) highStr = c.stringIndex;
    strSum += c.stringIndex;
    if (c.fret === 0) {
      openCount++;
      cost -= category === 'beginner' ? 1.35 : 0.85;
    } else {
      cost += c.fret * posWeight * 0.72;
      if (c.fret > 12) cost += (c.fret - 12) * 0.65;
    }
  }

  // Reward contiguous strings (no skipped muted middle string).
  const stringSpan = highStr - lowStr + 1;
  const skipped = Math.max(0, stringSpan - count);
  cost += skipped * 8.5;

  // Ergonomic fret-span cost.
  if (fingerInfo.span === 4) {
    cost += 2.2;
  } else if (fingerInfo.span === MAX_WIDE_FRET_SPAN) {
    cost += 9.5;
  } else {
    cost += fingerInfo.span * 0.45;
  }

  // Prefer open chords over barre when both are ergonomic, and keep barre clean when required.
  if (fingerInfo.barreFret !== undefined) {
    cost += 0.55;
  }

  // Open + high fret mismatch penalty (e.g., open string mixed with fret 9).
  if (openCount > 0 && fingerInfo.maxFret > 4) {
    cost += (fingerInfo.maxFret - 4) * 3.8;
  }

  // Mild preference for natural ascending pitch-to-string order.
  for (let i = 1; i < count; i++) {
    if (assignments[i].stringIndex < assignments[i - 1].stringIndex) {
      cost += 4.5;
    }
  }

  return {
    assignments: assignments.slice(),
    fingers: fingerInfo.fingers,
    barreFret: fingerInfo.barreFret,
    usedStringMask: usedMask,
    lowString: lowStr,
    highString: highStr,
    avgString: strSum / count,
    handPosition: fingerInfo.position,
    allOpen: openCount === count,
    unaryCost: cost,
  };
}

function buildChordStates(
  slice: TimeSlice,
  posWeight: number,
  category: GuitarCategory | undefined,
): SliceDPState[] {
  const items = slice.items;
  const count = items.length;
  const perNote = items.map((it) => getCachedCandidates(it.clampedMidi));

  const results: SliceDPState[] = [];
  const scratch: GuitarPitchCandidate[] = new Array(count);

  // Pass 1: strict ascending stringIndex (matches natural guitar chord voicings and stays tiny).
  const searchAscending = (
    idx: number,
    prevStr: number,
    minFret: number,
    maxFret: number,
  ): void => {
    if (idx === count) {
      const scored = scoreChordCombo(scratch, posWeight, category);
      if (scored) results.push(scored);
      return;
    }
    const cands = perNote[idx];
    for (let i = 0; i < cands.length; i++) {
      const c = cands[i];
      if (c.stringIndex <= prevStr) continue;
      let nextMin = minFret;
      let nextMax = maxFret;
      if (c.fret > 0) {
        if (c.fret < nextMin) nextMin = c.fret;
        if (c.fret > nextMax) nextMax = c.fret;
        if (nextMax - nextMin > MAX_ERGONOMIC_FRET_SPAN) continue;
      }
      scratch[idx] = c;
      searchAscending(idx + 1, c.stringIndex, nextMin, nextMax);
    }
  };

  if (count <= 6) {
    searchAscending(0, -1, 999, 0);
  }

  // Pass 2: if strict ascending found nothing ergonomic, allow arbitrary distinct strings up to span 5.
  if (results.length === 0 && count <= 6) {
    let nodes = 0;
    const searchGeneral = (
      idx: number,
      usedMask: number,
      minFret: number,
      maxFret: number,
    ): void => {
      if (nodes++ > MAX_FALLBACK_DFS_NODES) return;
      if (idx === count) {
        const scored = scoreChordCombo(scratch, posWeight, category);
        if (scored) results.push(scored);
        return;
      }
      const cands = perNote[idx];
      for (let i = 0; i < cands.length; i++) {
        const c = cands[i];
        const bit = 1 << c.stringIndex;
        if ((usedMask & bit) !== 0) continue;
        let nextMin = minFret;
        let nextMax = maxFret;
        if (c.fret > 0) {
          if (c.fret < nextMin) nextMin = c.fret;
          if (c.fret > nextMax) nextMax = c.fret;
          if (nextMax - nextMin > MAX_WIDE_FRET_SPAN) continue;
        }
        scratch[idx] = c;
        searchGeneral(idx + 1, usedMask | bit, nextMin, nextMax);
      }
    };
    searchGeneral(0, 0, 999, 0);
  }

  if (results.length > 0) {
    results.sort((a, b) => a.unaryCost - b.unaryCost);
    return results.length > MAX_CHORD_STATES ? results.slice(0, MAX_CHORD_STATES) : results;
  }

  // Fallback for impossible synthetic inputs (e.g. > 6 simultaneous notes or extreme piano voicings):
  // assign distinct strings wherever physically possible and minimize fret jump from already-chosen notes.
  let usedMask = 0;
  let refFretSum = 0;
  let refFretCount = 0;
  const fallback: GuitarPitchCandidate[] = new Array(count);
  for (let i = 0; i < count; i++) {
    const cands = perNote[i];
    const targetFret = refFretCount > 0 ? refFretSum / refFretCount : 0;
    let pick = cands[0];
    let bestScore = Number.POSITIVE_INFINITY;
    for (let k = 0; k < cands.length; k++) {
      const c = cands[k];
      const strPenalty = (usedMask & (1 << c.stringIndex)) !== 0 ? 1000 : 0;
      const distPenalty = c.fret === 0 ? 0 : refFretCount > 0 ? Math.abs(c.fret - targetFret) : c.fret * 0.5;
      const score = strPenalty + distPenalty;
      if (score < bestScore) {
        bestScore = score;
        pick = c;
      }
    }
    usedMask |= 1 << pick.stringIndex;
    fallback[i] = pick;
    if (pick.fret > 0) {
      refFretSum += pick.fret;
      refFretCount++;
    }
  }
  const scored = scoreChordCombo(fallback, posWeight, category);
  if (scored) return [scored];

  const fingerInfo = assignChordFingersAndBarre(fallback);
  let lowStr = 5 as GuitarStringIndex;
  let highStr = 0 as GuitarStringIndex;
  let strSum = 0;
  let allOpen = true;
  for (let i = 0; i < count; i++) {
    const c = fallback[i];
    if (c.stringIndex < lowStr) lowStr = c.stringIndex;
    if (c.stringIndex > highStr) highStr = c.stringIndex;
    strSum += c.stringIndex;
    if (c.fret > 0) allOpen = false;
  }
  return [
    {
      assignments: fallback,
      fingers: fingerInfo.fingers,
      barreFret: fingerInfo.barreFret,
      usedStringMask: usedMask,
      lowString: lowStr,
      highString: highStr,
      avgString: strSum / count,
      handPosition: fingerInfo.position,
      allOpen,
      unaryCost: 0,
    },
  ];
}

function computeTransitionCost(
  prev: SliceDPState,
  curr: SliceDPState,
  dtSec: number,
  gapBeats: number,
): number {
  let cost = 0;

  // 1. Hand position shift along the neck (strongly smoother across fast passages).
  const posDiff = Math.abs(curr.handPosition - prev.handPosition);
  if (posDiff > 0) {
    const openBridgeDiscount = prev.allOpen || curr.allOpen ? 0.35 : 1.0;
    const speedFactor =
      gapBeats >= 0.35
        ? 0.5
        : dtSec < 0.16
          ? 2.15
          : dtSec < 0.28
            ? 1.4
            : dtSec >= 0.65
              ? 0.7
              : 1.0;
    cost += (1.1 + 0.85 * posDiff) * openBridgeDiscount * speedFactor;
  }

  // 2. Mild same-string jump penalty when skipping huge fret distances on adjacent single notes.
  if (
    !prev.allOpen &&
    !curr.allOpen &&
    prev.assignments.length === 1 &&
    curr.assignments.length === 1 &&
    prev.assignments[0].stringIndex === curr.assignments[0].stringIndex
  ) {
    const fretJump = Math.abs(curr.assignments[0].fret - prev.assignments[0].fret);
    if (fretJump > 4) {
      cost += (fretJump - 4) * 0.65;
    }
  }

  // 3. String crossing comfort for melodic single-note runs.
  const strGap =
    curr.lowString > prev.highString
      ? curr.lowString - prev.highString
      : prev.lowString > curr.highString
        ? prev.lowString - curr.highString
        : Math.abs(curr.avgString - prev.avgString) * 0.35;

  if (strGap > 1) {
    const restRelief = gapBeats >= 0.45 ? 0.55 : 1.0;
    cost += (strGap - 1) * 0.9 * restRelief;
  }

  return cost;
}

/**
 * Refines single-note left-hand finger numbers relative to an anchor hand position so
 * melodies play naturally across fingers 1..4 instead of pressing every fret with finger 1.
 */
function refineSingleNoteFinger(
  cand: GuitarPitchCandidate,
  anchorPos: number,
  prevCand: GuitarPitchCandidate | null,
  prevFinger: GuitarFinger,
): GuitarFinger {
  if (cand.fret === 0) return 0;
  const rel = cand.fret - anchorPos;
  if (rel >= 0 && rel <= 3) {
    const natural = (rel + 1) as GuitarFinger;
    if (prevCand && prevCand.fret === cand.fret && prevCand.stringIndex === cand.stringIndex && prevFinger > 0) {
      return prevFinger;
    }
    return natural;
  }
  return (cand.fret <= 4 ? cand.fret : 1) as GuitarFinger;
}

interface RightHandPlanSlice {
  rhFingers: RightHandFinger[];
  techniques: GuitarTechnique[];
  rollOffsetsMs: number[];
  strumDirection?: 'down' | 'up';
}

function planRightHandAndTechniques(
  slices: readonly TimeSlice[],
  chosenStates: readonly SliceDPState[],
  secPerBeat: number,
  category: GuitarCategory | undefined,
): RightHandPlanSlice[] {
  const numSlices = slices.length;
  const out: RightHandPlanSlice[] = new Array(numSlices);

  const isTremoloSlice = new Uint8Array(numSlices);
  const tremoloRole: RightHandFinger[] = new Array(numSlices);

  // 1. Detect classic p-a-m-i tremolo runs and fast repeated treble triplets (a-m-i).
  const TREMOLO_CYCLE: readonly RightHandFinger[] = ['a', 'm', 'i'];
  for (let t = 0; t < numSlices; t++) {
    if (isTremoloSlice[t] || slices[t].items.length !== 1) continue;
    const state = chosenStates[t];
    const cand = state.assignments[0];
    if (cand.stringIndex < 3) continue;

    // Extend consecutive fast same-string treble notes.
    let end = t;
    while (end + 1 < numSlices) {
      const nextSlice = slices[end + 1];
      if (nextSlice.items.length !== 1) break;
      const nextCand = chosenStates[end + 1].assignments[0];
      if (nextCand.stringIndex !== cand.stringIndex) break;
      const ioiSec = (nextSlice.startBeat - slices[end].startBeat) * secPerBeat;
      if (ioiSec <= 0 || ioiSec > 0.28) break;
      const pitchDiff = Math.abs(nextSlice.items[0].clampedMidi - slices[end].items[0].clampedMidi);
      if (pitchDiff > 2) break;
      end++;
    }

    const runLen = end - t + 1;
    if (runLen >= 3) {
      const hasBassLead =
        t > 0 &&
        slices[t - 1].items.length === 1 &&
        chosenStates[t - 1].assignments[0].stringIndex <= 2 &&
        (slices[t].startBeat - slices[t - 1].startBeat) * secPerBeat <= 0.32;

      if (hasBassLead && !isTremoloSlice[t - 1]) {
        isTremoloSlice[t - 1] = 1;
        tremoloRole[t - 1] = 'p';
      }

      for (let k = 0; k < runLen; k++) {
        isTremoloSlice[t + k] = 1;
        tremoloRole[t + k] = TREMOLO_CYCLE[k % 3];
      }
      t = end;
    }
  }

  // 2. Detect arpeggio passages (consecutive single notes moving across >= 3 strings with fast IOI).
  const isArpeggioSlice = new Uint8Array(numSlices);
  for (let t = 0; t < numSlices; t++) {
    if (isTremoloSlice[t] || slices[t].items.length !== 1) continue;
    let end = t;
    let mask = 1 << chosenStates[t].assignments[0].stringIndex;
    let distinctCount = 1;
    while (end + 1 < numSlices) {
      const nextSlice = slices[end + 1];
      if (isTremoloSlice[end + 1] || nextSlice.items.length !== 1) break;
      const ioiSec = (nextSlice.startBeat - slices[end].startBeat) * secPerBeat;
      if (ioiSec > 0.38 || ioiSec < 0.01) break;
      const nextStr = chosenStates[end + 1].assignments[0].stringIndex;
      if (nextStr === chosenStates[end].assignments[0].stringIndex) break;
      end++;
      const bit = 1 << nextStr;
      if ((mask & bit) === 0) {
        mask |= bit;
        distinctCount++;
      }
    }
    if (end - t + 1 >= 3 && distinctCount >= 3) {
      for (let k = t; k <= end; k++) isArpeggioSlice[k] = 1;
      t = end;
    }
  }

  // 3. Assign right-hand fingers, techniques, strum direction, and chord roll timings.
  const TREBLE_ALT: readonly RightHandFinger[] = ['i', 'm'];
  let altIdx = 0;
  let lastStrumDir: 'down' | 'up' | null = null;
  let lastStrumBeat = -999;

  for (let t = 0; t < numSlices; t++) {
    const slice = slices[t];
    const state = chosenStates[t];
    const count = slice.items.length;
    const rhFingers: RightHandFinger[] = new Array(count);
    const techniques: GuitarTechnique[] = new Array(count);
    const rollOffsetsMs: number[] = new Array(count).fill(0);
    let strumDirection: 'down' | 'up' | undefined;

    if (count === 1) {
      const cand = state.assignments[0];
      const durSec = slice.maxDurationBeats * secPerBeat;
      if (isTremoloSlice[t]) {
        rhFingers[0] = tremoloRole[t];
        techniques[0] = 'tremolo';
      } else if (isArpeggioSlice[t]) {
        rhFingers[0] =
          cand.stringIndex <= 2
            ? 'p'
            : cand.stringIndex === 3
              ? 'i'
              : cand.stringIndex === 4
                ? 'm'
                : 'a';
        techniques[0] = 'arpeggio';
      } else if (cand.stringIndex <= 2) {
        rhFingers[0] = 'p';
        techniques[0] = 'free-stroke';
      } else {
        rhFingers[0] = TREBLE_ALT[altIdx & 1];
        altIdx++;
        const isAccentedMelody = slice.avgVelNorm >= 0.8 && durSec >= 0.28;
        techniques[0] = isAccentedMelody ? 'rest-stroke' : 'free-stroke';
      }
    } else if (count >= 4) {
      const isClassicalBlockChord =
        category === 'classical' && count === 4 && slice.avgVelNorm < 0.65;

      if (isClassicalBlockChord) {
        const pima: readonly RightHandFinger[] = ['p', 'i', 'm', 'a'];
        const order = state.assignments
          .map((c, idx) => ({ idx, stringIndex: c.stringIndex }))
          .sort((a, b) => a.stringIndex - b.stringIndex);
        const totalRollMs = 6;
        for (let k = 0; k < count; k++) {
          const origIdx = order[k].idx;
          rhFingers[origIdx] = pima[Math.min(k, 3)];
          techniques[origIdx] = state.barreFret !== undefined ? 'barre' : 'free-stroke';
          rollOffsetsMs[origIdx] = Number(((k / (count - 1)) * totalRollMs).toFixed(2));
        }
      } else {
        const dtBeat = slice.startBeat - lastStrumBeat;
        strumDirection =
          dtBeat > 0 && dtBeat <= 0.75 && lastStrumDir === 'down' ? 'up' : 'down';
        lastStrumDir = strumDirection;
        lastStrumBeat = slice.startBeat;

        // Strum roll span strictly in [12..30] ms for 4-6 note strums.
        const totalRollMs = clamp(
          12 + (count - 4) * 5 + (1 - slice.avgVelNorm) * 4,
          12,
          28,
        );
        const order = state.assignments
          .map((c, idx) => ({ idx, stringIndex: c.stringIndex }))
          .sort((a, b) =>
            strumDirection === 'down'
              ? a.stringIndex - b.stringIndex
              : b.stringIndex - a.stringIndex,
          );
        const rh: RightHandFinger = strumDirection === 'down' ? 'strum-down' : 'strum-up';
        const tech: GuitarTechnique = state.barreFret !== undefined ? 'barre' : 'strum';
        for (let k = 0; k < count; k++) {
          const origIdx = order[k].idx;
          rhFingers[origIdx] = rh;
          techniques[origIdx] = tech;
          rollOffsetsMs[origIdx] = Number(((k / (count - 1)) * totalRollMs).toFixed(2));
        }
      }
    } else {
      // 2-3 note classical / fingerstyle chord: p-i-m-a with subtle 0..6 ms roll.
      const order = state.assignments
        .map((c, idx) => ({ idx, stringIndex: c.stringIndex }))
        .sort((a, b) => a.stringIndex - b.stringIndex);
      const totalRollMs = count === 2 ? 0 : 4;
      const upperPool: readonly RightHandFinger[] = ['i', 'm', 'a'];
      let upperCursor = 0;
      for (let k = 0; k < count; k++) {
        const origIdx = order[k].idx;
        const sIdx = order[k].stringIndex;
        if (k === 0 && sIdx <= 2) {
          rhFingers[origIdx] = 'p';
        } else {
          rhFingers[origIdx] = upperPool[Math.min(upperCursor++, 2)];
        }
        techniques[origIdx] = state.barreFret !== undefined ? 'barre' : 'free-stroke';
        rollOffsetsMs[origIdx] =
          count > 1 ? Number(((k / (count - 1)) * totalRollMs).toFixed(2)) : 0;
      }
    }

    out[t] = { rhFingers, techniques, rollOffsetsMs, strumDirection };
  }

  return out;
}

function computeVibratoDepth(
  cand: GuitarPitchCandidate,
  technique: GuitarTechnique,
  durSec: number,
  velNorm: number,
): number {
  if (cand.fret === 0 || technique === 'strum' || technique === 'tremolo') return 0;
  if (durSec < 0.24) return 0;
  const sustainFactor = clamp((durSec - 0.22) / 0.85, 0, 1);
  const depth = sustainFactor * (0.25 + 0.45 * velNorm);
  return Number(clamp(depth, 0, 0.72).toFixed(3));
}

/**
 * Plans ergonomic guitar left-hand string/fret/finger/barre assignments and right-hand
 * plucking/strumming across a score via Viterbi dynamic programming.
 * Handles simultaneous chords up to 6 notes with strictly zero same-string collisions.
 */
export function planGuitarPerformance(
  notes: readonly NoteEvent[],
  options: GuitarPerformanceOptions = {},
): GuitarNotePlan[] {
  const totalNotes = notes.length;
  if (totalNotes === 0) return [];

  const tempoBpm = clamp(options.tempoBpm ?? 112, 24, 320);
  const secPerBeat = 60 / tempoBpm;
  const category = options.category;
  const posWeight = getPositionWeight(category, options.preferLowerPosition);

  const indexed: IndexedNote[] = new Array(totalNotes);
  for (let i = 0; i < totalNotes; i++) {
    const note = notes[i];
    const safeMidi = Number.isFinite(note.midi)
      ? clamp(Math.round(note.midi), GUITAR_MIN_MIDI, GUITAR_EXTENDED_MAX_MIDI)
      : 64;
    indexed[i] = {
      note,
      originalIndex: i,
      clampedMidi: safeMidi,
      velNorm: normalizeVelocity01(note.velocity),
    };
  }

  indexed.sort(
    (a, b) =>
      a.note.startBeat - b.note.startBeat ||
      a.clampedMidi - b.clampedMidi ||
      a.originalIndex - b.originalIndex,
  );

  // Cluster simultaneous onsets into time slices.
  const slices: TimeSlice[] = [];
  for (let i = 0; i < totalNotes; i++) {
    const item = indexed[i];
    const dur = Math.max(
      0.01,
      Number.isFinite(item.note.durationBeats) ? item.note.durationBeats : 0.25,
    );
    const last = slices[slices.length - 1];
    if (last && Math.abs(item.note.startBeat - last.startBeat) <= ONSET_CLUSTER_EPS_BEATS) {
      last.items.push(item);
      if (dur > last.maxDurationBeats) last.maxDurationBeats = dur;
      if (dur < last.minDurationBeats) last.minDurationBeats = dur;
      last.avgVelNorm =
        (last.avgVelNorm * (last.items.length - 1) + item.velNorm) / last.items.length;
    } else {
      slices.push({
        startBeat: item.note.startBeat,
        maxDurationBeats: dur,
        minDurationBeats: dur,
        avgVelNorm: item.velNorm,
        items: [item],
      });
    }
  }

  const numSlices = slices.length;
  const sliceStates: SliceDPState[][] = new Array(numSlices);
  const backpointers: Int32Array[] = new Array(numSlices);
  let prevCosts = new Float64Array(16);
  let currCosts = new Float64Array(16);
  let prevCount = 0;

  for (let t = 0; t < numSlices; t++) {
    const slice = slices[t];
    const states =
      slice.items.length === 1
        ? buildSingleNoteStates(slice, posWeight, category)
        : buildChordStates(slice, posWeight, category);

    sliceStates[t] = states;
    const count = states.length;
    if (count > currCosts.length) {
      currCosts = new Float64Array(count * 2);
    }
    const ptrs = new Int32Array(count);

    if (t === 0) {
      for (let s = 0; s < count; s++) {
        currCosts[s] = states[s].unaryCost + (states[s].handPosition - 1) * 0.25;
        ptrs[s] = -1;
      }
    } else {
      const prevStates = sliceStates[t - 1];
      const prevSlice = slices[t - 1];
      const dtSec = Math.max(0.01, (slice.startBeat - prevSlice.startBeat) * secPerBeat);
      const gapBeats = slice.startBeat - (prevSlice.startBeat + prevSlice.maxDurationBeats);

      for (let s = 0; s < count; s++) {
        const currState = states[s];
        let bestCost = Number.POSITIVE_INFINITY;
        let bestPrev = 0;
        for (let p = 0; p < prevCount; p++) {
          const candCost =
            prevCosts[p] + computeTransitionCost(prevStates[p], currState, dtSec, gapBeats);
          if (candCost < bestCost) {
            bestCost = candCost;
            bestPrev = p;
          }
        }
        currCosts[s] = bestCost + currState.unaryCost;
        ptrs[s] = bestPrev;
      }
    }

    backpointers[t] = ptrs;
    const swap = prevCosts;
    prevCosts = currCosts;
    currCosts = swap;
    prevCount = count;
  }

  // Backtrack optimal sequence.
  const chosenStates: SliceDPState[] = new Array(numSlices);
  let bestFinal = 0;
  for (let s = 1; s < prevCount; s++) {
    if (prevCosts[s] < prevCosts[bestFinal]) bestFinal = s;
  }
  let cursor = bestFinal;
  for (let t = numSlices - 1; t >= 0; t--) {
    chosenStates[t] = sliceStates[t][cursor];
    cursor = backpointers[t][cursor];
  }

  // Plan right-hand fingers, techniques, strums, tremolo, and chord roll timings.
  const rhPlans = planRightHandAndTechniques(slices, chosenStates, secPerBeat, category);

  // Assemble output 1:1 aligned with input notes.
  const result: GuitarNotePlan[] = new Array(totalNotes);
  let anchorPos = 1;
  let prevSingleCand: GuitarPitchCandidate | null = null;
  let prevSingleFinger: GuitarFinger = 0;

  for (let t = 0; t < numSlices; t++) {
    const slice = slices[t];
    const state = chosenStates[t];
    const rh = rhPlans[t];
    const chordSize = slice.items.length;

    if (!state.allOpen) {
      if (chordSize > 1) {
        anchorPos = state.handPosition;
      } else {
        const f = state.assignments[0].fret;
        if (f < anchorPos || f > anchorPos + 3) {
          anchorPos = clamp(f, 1, 20);
        }
      }
    }

    for (let i = 0; i < chordSize; i++) {
      const item = slice.items[i];
      const cand = state.assignments[i];
      const durBeats = item.note.durationBeats;
      const durSec = Math.max(0.01, durBeats) * secPerBeat;
      const finger: GuitarFinger =
        chordSize === 1
          ? refineSingleNoteFinger(cand, anchorPos, prevSingleCand, prevSingleFinger)
          : state.fingers[i];

      if (chordSize === 1) {
        prevSingleCand = cand;
        prevSingleFinger = finger;
      } else {
        prevSingleCand = null;
        prevSingleFinger = 0;
      }

      const technique = rh.techniques[i];
      const position = clamp(state.allOpen ? anchorPos : state.handPosition, 1, 20);

      const plan: GuitarNotePlan = {
        noteId: item.note.id,
        midi: item.note.midi,
        startBeat: item.note.startBeat,
        durationBeats: durBeats,
        velocity: item.note.velocity,
        stringIndex: cand.stringIndex,
        stringName: cand.stringName,
        stringNumber: cand.stringNumber,
        fret: cand.fret,
        finger,
        rightHandFinger: rh.rhFingers[i],
        position,
        technique,
        chordSize,
        chordRollOffsetMs: rh.rollOffsetsMs[i],
        vibratoDepth: computeVibratoDepth(cand, technique, durSec, item.velNorm),
      };

      if (state.barreFret !== undefined) {
        plan.barreFret = state.barreFret;
      }
      if (rh.strumDirection !== undefined) {
        plan.strumDirection = rh.strumDirection;
      }

      result[item.originalIndex] = plan;
    }
  }

  return result;
}
