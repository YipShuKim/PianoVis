import type { NoteEvent } from '../types/piano';
import type {
  BowDirection,
  ViolinArticulation,
  ViolinCategory,
  ViolinFinger,
  ViolinNotePlan,
  ViolinStringIndex,
  ViolinStringName,
} from '../types/violin';

/** Open violin strings ordered lowest to highest: G3(55), D4(62), A4(69), E5(76). */
export const VIOLIN_OPEN_STRINGS = [55, 62, 69, 76] as const;

/** Open violin string letter names ordered lowest to highest. */
export const VIOLIN_STRING_NAMES = ['G', 'D', 'A', 'E'] as const;

export const VIOLIN_MIN_MIDI = 55;
export const VIOLIN_MAX_MIDI = 100;

export interface ViolinPitchCandidate {
  stringIndex: ViolinStringIndex;
  stringName: ViolinStringName;
  semitoneOffset: number;
  finger: ViolinFinger;
  position: number;
}

export interface ViolinPerformanceOptions {
  tempoBpm?: number;
  category?: ViolinCategory;
  preferLowerPosition?: boolean;
}

interface PositionSpanSpec {
  position: number;
  minOffset: number;
  maxOffset: number;
  fingerForOffset: (offset: number) => ViolinFinger;
}

/**
 * Standard diatonic left-hand position spans (positions 1..7) mapped by semitone
 * offset above the open string. Position 7 includes the extended upper virtuoso
 * register up to 24 semitones (E7 = 100 on the E5 string).
 */
const POSITION_SPANS: readonly PositionSpanSpec[] = [
  {
    position: 1,
    minOffset: 1,
    maxOffset: 8,
    fingerForOffset: (o) => (o <= 2 ? 1 : o <= 4 ? 2 : o <= 6 ? 3 : 4),
  },
  {
    position: 2,
    minOffset: 3,
    maxOffset: 10,
    fingerForOffset: (o) => (o <= 4 ? 1 : o <= 6 ? 2 : o <= 8 ? 3 : 4),
  },
  {
    position: 3,
    minOffset: 5,
    maxOffset: 12,
    fingerForOffset: (o) => (o <= 6 ? 1 : o <= 8 ? 2 : o <= 10 ? 3 : 4),
  },
  {
    position: 4,
    minOffset: 7,
    maxOffset: 14,
    fingerForOffset: (o) => (o <= 8 ? 1 : o <= 10 ? 2 : o <= 12 ? 3 : 4),
  },
  {
    position: 5,
    minOffset: 9,
    maxOffset: 16,
    fingerForOffset: (o) => (o <= 10 ? 1 : o <= 12 ? 2 : o <= 14 ? 3 : 4),
  },
  {
    position: 6,
    minOffset: 11,
    maxOffset: 18,
    fingerForOffset: (o) => (o <= 12 ? 1 : o <= 14 ? 2 : o <= 16 ? 3 : 4),
  },
  {
    position: 7,
    minOffset: 13,
    maxOffset: 24,
    fingerForOffset: (o) => {
      if (o <= 14) return 1;
      if (o <= 16) return 2;
      if (o <= 18) return 3;
      if (o <= 20) return 2;
      if (o <= 22) return 3;
      return 4;
    },
  },
];

const MAX_STOPPED_OFFSET_BY_STRING: readonly number[] = [19, 19, 19, 24];
const CHORD_MAX_OFFSET_BY_STRING: readonly number[] = [24, 24, 24, 24];
const ONSET_CLUSTER_EPS_BEATS = 1e-3;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function normalizeVelocity01(velocity: number): number {
  if (!Number.isFinite(velocity)) return 0.72;
  const scaled = velocity > 1 ? velocity / 127 : velocity;
  return clamp(scaled, 0.05, 1);
}

/** Maps a violin string index (0..3) to its letter name ('G' | 'D' | 'A' | 'E'). */
export function getViolinStringName(index: ViolinStringIndex): ViolinStringName {
  return VIOLIN_STRING_NAMES[index];
}

function buildCandidatesForMidi(midi: number, allowExtendedLowerStrings: boolean): ViolinPitchCandidate[] {
  const safeMidi = Number.isFinite(midi)
    ? clamp(Math.round(midi), VIOLIN_MIN_MIDI, VIOLIN_MAX_MIDI)
    : 69;

  const maxOffsets = allowExtendedLowerStrings
    ? CHORD_MAX_OFFSET_BY_STRING
    : MAX_STOPPED_OFFSET_BY_STRING;

  const candidates: ViolinPitchCandidate[] = [];

  for (let s = 3; s >= 0; s--) {
    const stringIndex = s as ViolinStringIndex;
    const openMidi = VIOLIN_OPEN_STRINGS[stringIndex];
    const semitoneOffset = safeMidi - openMidi;
    if (semitoneOffset < 0 || semitoneOffset > maxOffsets[stringIndex]) {
      continue;
    }
    const stringName = VIOLIN_STRING_NAMES[stringIndex];

    if (semitoneOffset === 0) {
      candidates.push({
        stringIndex,
        stringName,
        semitoneOffset: 0,
        finger: 0,
        position: 1,
      });
      continue;
    }

    for (let p = 0; p < POSITION_SPANS.length; p++) {
      const span = POSITION_SPANS[p];
      if (semitoneOffset < span.minOffset || semitoneOffset > span.maxOffset) {
        continue;
      }
      // On lower strings (G/D/A), reserve offset 8 in 1st position for E-string or chord fallback
      // unless needed, keeping 1st-position candidates clean and idiomatic.
      if (
        !allowExtendedLowerStrings &&
        span.position === 1 &&
        semitoneOffset === 8 &&
        stringIndex < 3
      ) {
        continue;
      }
      candidates.push({
        stringIndex,
        stringName,
        semitoneOffset,
        finger: span.fingerForOffset(semitoneOffset),
        position: span.position,
      });
    }
  }

  candidates.sort(
    (a, b) =>
      a.position - b.position ||
      a.semitoneOffset - b.semitoneOffset ||
      b.stringIndex - a.stringIndex,
  );

  return candidates;
}

/**
 * Generates all playable `(string, position, finger)` candidates for a MIDI pitch
 * in the violin range G3 (55) to E7 (100). Out-of-range inputs are clamped cleanly.
 */
export function midiToViolinCandidates(midi: number): ViolinPitchCandidate[] {
  return buildCandidatesForMidi(midi, false);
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

interface SliceDPState {
  assignments: ViolinPitchCandidate[];
  lowString: ViolinStringIndex;
  highString: ViolinStringIndex;
  avgString: number;
  /** Effective left-hand position (1..7) for shift tracking. */
  handPosition: number;
  /** True if every note in this slice uses an open string. */
  allOpen: boolean;
  unaryCost: number;
}

function getPositionPenaltyWeight(
  category: ViolinCategory | undefined,
  preferLowerPosition: boolean | undefined,
): number {
  let weight = 1.25;
  if (category === 'beginner') weight = 3.8;
  else if (category === 'etude' || category === 'baroque') weight = 1.45;
  else if (category === 'classical') weight = 1.2;
  else if (category === 'romantic') weight = 0.85;
  else if (category === 'virtuoso') weight = 0.78;

  if (preferLowerPosition === true) {
    weight *= 1.85;
  } else if (preferLowerPosition === false) {
    weight *= 0.72;
  }
  return weight;
}

function computeSingleCandidateUnaryCost(
  cand: ViolinPitchCandidate,
  durSec: number,
  category: ViolinCategory | undefined,
  posWeight: number,
  occupiedStringMask: number,
): number {
  let cost = 0;

  // Avoid colliding with an earlier sustained drone/pedal note still ringing on this string.
  if ((occupiedStringMask & (1 << cand.stringIndex)) !== 0) {
    cost += 48;
  }

  // Position height preference
  cost += (cand.position - 1) * posWeight;

  // High semitone offset damping on thicker lower strings (unless warm romantic cantabile)
  if (cand.stringIndex < 3 && cand.semitoneOffset > 9) {
    const excess = cand.semitoneOffset - 9;
    const stringThicknessFactor = cand.stringIndex === 0 ? 0.55 : cand.stringIndex === 1 ? 0.45 : 0.35;
    const lyricalDiscount =
      durSec >= 0.55 && (category === 'romantic' || category === 'baroque') ? 0.55 : 1.0;
    cost += excess * stringThicknessFactor * lyricalDiscount;
  }

  if (cand.finger === 0) {
    // Open strings shine in fast scale/arpeggio crossings and beginner repertoire,
    // while rapid back-and-forth neighbor oscillations and lyrical notes prefer stopped fingers.
    if (durSec <= 0.24) {
      cost -= category === 'beginner' ? 1.85 : 0.82;
    } else if (category === 'beginner') {
      cost -= 1.5;
    } else if (durSec >= 0.62 && (category === 'romantic' || category === 'classical')) {
      cost += cand.stringIndex === 3 ? 3.2 : 2.0;
    } else if (durSec >= 0.75 && category === 'baroque' && cand.stringIndex === 3) {
      cost += 1.8;
    } else {
      cost -= 0.35;
    }
  } else {
    // Finger ergonomics
    if (cand.finger === 4) {
      cost += durSec <= 0.16 ? 0.32 : 0.25;
      if (cand.position === 1 && cand.semitoneOffset >= 8) {
        cost += 1.25;
      }
    }
    if (cand.position === 1 && cand.semitoneOffset === 1) {
      cost += 0.18;
    }

    // Cantabile singing reward on warm stopped A/D/G strings in positions 2..4
    if (
      durSec >= 0.55 &&
      cand.stringIndex <= 2 &&
      cand.position >= 2 &&
      cand.position <= 4 &&
      (category === 'romantic' || category === 'classical' || category === 'baroque')
    ) {
      cost -= 0.55;
    }
  }

  return cost;
}

/**
 * Adjusts chord finger assignments when two stopped notes in the same hand position
 * land in the same finger bucket at slightly different semitone offsets (e.g. G#3 + E4
 * in 1st position -> fingers 1 and 2).
 */
function refineChordFingers(cands: ViolinPitchCandidate[]): ViolinPitchCandidate[] {
  if (cands.length <= 1) return cands;
  const out = cands.map((c) => ({ ...c }));
  const usedStoppedFingers = new Map<ViolinFinger, number>();

  for (let i = 0; i < out.length; i++) {
    const c = out[i];
    if (c.finger === 0) continue;
    const prevOffset = usedStoppedFingers.get(c.finger);
    if (prevOffset === undefined) {
      usedStoppedFingers.set(c.finger, c.semitoneOffset);
    } else if (prevOffset !== c.semitoneOffset) {
      // A natural fifth barre shares the exact same semitone offset; otherwise step to an adjacent free finger.
      const candidatesOrder: ViolinFinger[] =
        c.semitoneOffset > prevOffset ? [2, 3, 4, 1] : [1, 2, 3, 4];
      for (const altFinger of candidatesOrder) {
        if (!usedStoppedFingers.has(altFinger) && Math.abs(altFinger - c.finger) <= 2) {
          c.finger = altFinger;
          break;
        }
      }
      usedStoppedFingers.set(c.finger, c.semitoneOffset);
    }
  }
  return out;
}

function buildChordStates(
  slice: TimeSlice,
  durSec: number,
  category: ViolinCategory | undefined,
  posWeight: number,
  occupiedStringMask: number,
): SliceDPState[] {
  const items = slice.items;
  const count = items.length;

  // Try standard candidates first; if no collision-free assignment exists, allow extended offsets up to 24.
  for (const allowExtended of [false, true]) {
    const perNoteCands = items.map((item) =>
      buildCandidatesForMidi(item.clampedMidi, allowExtended),
    );

    const rawCombos: { cands: ViolinPitchCandidate[]; cost: number; handPos: number }[] = [];

    const search = (
      idx: number,
      usedMask: number,
      chosen: ViolinPitchCandidate[],
      minStoppedPos: number,
      maxStoppedPos: number,
    ): void => {
      if (idx === count) {
        const refined = refineChordFingers(chosen);
        let cost = 0;
        let stoppedCount = 0;
        let posSum = 0;
        let minStr = 3;
        let maxStr = 0;

        for (let i = 0; i < refined.length; i++) {
          const c = refined[i];
          cost += computeSingleCandidateUnaryCost(
            c,
            durSec,
            category,
            posWeight,
            occupiedStringMask,
          );
          if (c.finger > 0) {
            stoppedCount++;
            posSum += c.position;
          }
          if (c.stringIndex < minStr) minStr = c.stringIndex;
          if (c.stringIndex > maxStr) maxStr = c.stringIndex;
        }

        // Strongly prefer chords on contiguous adjacent strings without skipping an unbowed middle string.
        const stringSpan = maxStr - minStr + 1;
        const skippedStrings = Math.max(0, stringSpan - refined.length);
        cost += skippedStrings * 14;

        // Stopped notes in a chord must fit within one left-hand span.
        if (stoppedCount >= 2) {
          const posSpread = maxStoppedPos - minStoppedPos;
          cost += posSpread === 0 ? 0 : posSpread === 1 ? 3.5 : 18 * posSpread;
        }

        // Prefer natural pitch-to-string ordering (lower pitch on lower string).
        for (let i = 1; i < refined.length; i++) {
          if (
            items[i].clampedMidi > items[i - 1].clampedMidi &&
            refined[i].stringIndex < refined[i - 1].stringIndex
          ) {
            cost += 6.5;
          }
        }

        const handPos = stoppedCount > 0 ? Math.round(posSum / stoppedCount) : 1;
        rawCombos.push({ cands: refined, cost, handPos: clamp(handPos, 1, 7) });
        return;
      }

      const options = perNoteCands[idx];
      for (let i = 0; i < options.length; i++) {
        const cand = options[i];
        const bit = 1 << cand.stringIndex;
        // Enforce distinct strings across simultaneous chord voices (up to 4 strings).
        if (idx < 4 && (usedMask & bit) !== 0) {
          continue;
        }
        const nextMinPos =
          cand.finger > 0 ? Math.min(minStoppedPos, cand.position) : minStoppedPos;
        const nextMaxPos =
          cand.finger > 0 ? Math.max(maxStoppedPos, cand.position) : maxStoppedPos;
        if (nextMaxPos - nextMinPos > 2) {
          continue;
        }
        chosen.push(cand);
        search(idx + 1, usedMask | bit, chosen, nextMinPos, nextMaxPos);
        chosen.pop();
      }
    };

    search(0, 0, [], 99, -99);

    if (rawCombos.length > 0) {
      rawCombos.sort((a, b) => a.cost - b.cost);
      const top = rawCombos.slice(0, 14);
      return top.map((combo) => {
        let lowStr = 3 as ViolinStringIndex;
        let highStr = 0 as ViolinStringIndex;
        let strSum = 0;
        let allOpen = true;
        for (const c of combo.cands) {
          if (c.stringIndex < lowStr) lowStr = c.stringIndex;
          if (c.stringIndex > highStr) highStr = c.stringIndex;
          strSum += c.stringIndex;
          if (c.finger !== 0) allOpen = false;
        }
        return {
          assignments: combo.cands,
          lowString: lowStr,
          highString: highStr,
          avgString: strSum / combo.cands.length,
          handPosition: combo.handPos,
          allOpen,
          unaryCost: combo.cost,
        };
      });
    }
  }

  // Fallback for impossible synthetic inputs (e.g. two simultaneous notes both < D4=62
  // where only the G string has non-negative semitone offset): greedy distinct-first assignment.
  const usedStrings = new Set<ViolinStringIndex>();
  const fallbackAssignments: ViolinPitchCandidate[] = [];
  for (let i = 0; i < count; i++) {
    const cands = buildCandidatesForMidi(items[i].clampedMidi, true);
    const distinct = cands.find((c) => !usedStrings.has(c.stringIndex)) ?? cands[0];
    usedStrings.add(distinct.stringIndex);
    fallbackAssignments.push(distinct);
  }
  const refined = refineChordFingers(fallbackAssignments);
  let lowStr = 3 as ViolinStringIndex;
  let highStr = 0 as ViolinStringIndex;
  let strSum = 0;
  let allOpen = true;
  let handPos = 1;
  for (const c of refined) {
    if (c.stringIndex < lowStr) lowStr = c.stringIndex;
    if (c.stringIndex > highStr) highStr = c.stringIndex;
    strSum += c.stringIndex;
    if (c.finger !== 0) {
      allOpen = false;
      handPos = c.position;
    }
  }
  return [
    {
      assignments: refined,
      lowString: lowStr,
      highString: highStr,
      avgString: strSum / refined.length,
      handPosition: handPos,
      allOpen,
      unaryCost: 0,
    },
  ];
}

function buildSingleNoteStates(
  slice: TimeSlice,
  durSec: number,
  category: ViolinCategory | undefined,
  posWeight: number,
  occupiedStringMask: number,
): SliceDPState[] {
  const cands = midiToViolinCandidates(slice.items[0].clampedMidi);
  const states: SliceDPState[] = [];

  for (let i = 0; i < cands.length; i++) {
    const cand = cands[i];
    const unaryCost = computeSingleCandidateUnaryCost(
      cand,
      durSec,
      category,
      posWeight,
      occupiedStringMask,
    );

    if (cand.finger === 0) {
      // Allow an open string to either stay in 1st position or let the left hand hover
      // quietly in positions 2..4 so a fleeting open string inside a 3rd-position phrase
      // neither incurs double shift penalties nor jitters the position guide.
      for (const hoverPos of [1, 2, 3, 4]) {
        const hoverPenalty = hoverPos === 1 ? 0 : 0.12 * (hoverPos - 1);
        const placed: ViolinPitchCandidate =
          hoverPos === 1 ? cand : { ...cand, position: hoverPos };
        states.push({
          assignments: [placed],
          lowString: cand.stringIndex,
          highString: cand.stringIndex,
          avgString: cand.stringIndex,
          handPosition: hoverPos,
          allOpen: true,
          unaryCost: unaryCost + hoverPenalty,
        });
      }
    } else {
      states.push({
        assignments: [cand],
        lowString: cand.stringIndex,
        highString: cand.stringIndex,
        avgString: cand.stringIndex,
        handPosition: cand.position,
        allOpen: false,
        unaryCost,
      });
    }
  }

  return states;
}

function computeTransitionCost(
  prev: SliceDPState,
  curr: SliceDPState,
  dtSec: number,
  gapBeats: number,
): number {
  let cost = 0;

  // 1. Hand position shift cost
  const posDiff = Math.abs(curr.handPosition - prev.handPosition);
  if (posDiff > 0) {
    // Shifting during or out of an open string is much easier than a stopped-to-stopped shift.
    const openBridgeDiscount = prev.allOpen || curr.allOpen ? 0.45 : 1.0;
    const speedFactor =
      gapBeats >= 0.35
        ? 0.52
        : dtSec < 0.16
          ? 2.25
          : dtSec < 0.28
            ? 1.45
            : dtSec >= 0.65
              ? 0.68
              : 1.0;
    cost += (1.65 + 1.15 * posDiff) * openBridgeDiscount * speedFactor;

    // Discourage audible single-finger fast slides unless separated by a breath
    if (
      !prev.allOpen &&
      !curr.allOpen &&
      prev.assignments.length === 1 &&
      curr.assignments.length === 1 &&
      prev.assignments[0].finger === curr.assignments[0].finger &&
      gapBeats < 0.1 &&
      dtSec < 0.35
    ) {
      cost += 0.95;
    }
  } else if (
    !prev.allOpen &&
    !curr.allOpen &&
    prev.assignments.length === 1 &&
    curr.assignments.length === 1
  ) {
    // Same position: avoid awkward same-finger hops across different semitone offsets
    const pCand = prev.assignments[0];
    const cCand = curr.assignments[0];
    if (pCand.finger === cCand.finger && pCand.semitoneOffset !== cCand.semitoneOffset) {
      const semiDiff = Math.abs(cCand.semitoneOffset - pCand.semitoneOffset);
      if (pCand.stringIndex === cCand.stringIndex) {
        cost += semiDiff === 1 ? 1.05 : 2.35;
      } else {
        cost += 1.65;
      }
    }
  }

  // 2. Bow string-crossing cost
  const strGap =
    curr.lowString > prev.highString
      ? curr.lowString - prev.highString
      : prev.lowString > curr.highString
        ? prev.lowString - curr.highString
        : Math.abs(curr.avgString - prev.avgString) * 0.5;

  if (strGap > 0) {
    if (strGap <= 1) {
      const fastCrossingWeight = dtSec < 0.16 && gapBeats < 0.05 ? 0.92 : 0.52;
      cost += strGap * fastCrossingWeight;
    } else {
      // Jumping over one or more unplayed middle strings
      const restRelief = gapBeats >= 0.5 ? 0.55 : 1.0;
      cost += (3.6 + (strGap - 1.5) * 2.8) * restRelief;
    }
  }

  return cost;
}

function classifySliceArticulation(
  slices: readonly TimeSlice[],
  index: number,
  secPerBeat: number,
  category: ViolinCategory | undefined,
): ViolinArticulation {
  const curr = slices[index];
  const prev = index > 0 ? slices[index - 1] : null;
  const next = index + 1 < slices.length ? slices[index + 1] : null;

  const durBeats = curr.maxDurationBeats;
  const durSec = durBeats * secPerBeat;
  const ioiToNextBeats = next ? next.startBeat - curr.startBeat : durBeats;
  const gapAfterBeats = next ? next.startBeat - (curr.startBeat + durBeats) : 0;

  const currTopMidi = curr.items[curr.items.length - 1].clampedMidi;
  const prevTopMidi = prev ? prev.items[prev.items.length - 1].clampedMidi : null;
  const nextTopMidi = next ? next.items[next.items.length - 1].clampedMidi : null;

  // 1. Rapid unslurred same-pitch scrubbed notes -> tremolo
  if (
    curr.items.length === 1 &&
    durSec <= 0.135 &&
    durBeats <= 0.26 &&
    ((prevTopMidi === currTopMidi &&
      prev !== null &&
      curr.startBeat - (prev.startBeat + prev.maxDurationBeats) <= 0.04 &&
      prev.maxDurationBeats * secPerBeat <= 0.135) &&
      ((nextTopMidi === currTopMidi &&
        next !== null &&
        gapAfterBeats <= 0.04 &&
        next.maxDurationBeats * secPerBeat <= 0.135) ||
        (index >= 2 &&
          slices[index - 2].items[slices[index - 2].items.length - 1].clampedMidi === currTopMidi &&
          slices[index - 2].maxDurationBeats * secPerBeat <= 0.135)))
  ) {
    return 'tremolo';
  }

  // 2. Detached short notes with audible air gap before the next attack (or closing a detached run)
  const gapBeforeBeats = prev ? curr.startBeat - (prev.startBeat + prev.maxDurationBeats) : 0;
  const dutyRatio = ioiToNextBeats > 1e-4 ? durBeats / ioiToNextBeats : 1;
  const closesDetachedRun =
    next === null &&
    prev !== null &&
    gapBeforeBeats >= 0.06 &&
    durSec <= 0.32 &&
    durBeats <= prev.maxDurationBeats + 0.02;
  const clearlyDetachedShort =
    (next !== null && dutyRatio <= 0.72 && gapAfterBeats >= 0.06 && durSec <= 0.36) ||
    (durSec <= 0.15 && gapAfterBeats >= 0.05) ||
    closesDetachedRun;

  if (clearlyDetachedShort) {
    if (
      durSec <= 0.19 &&
      curr.avgVelNorm < 0.8 &&
      (category === 'virtuoso' || category === 'classical' || category === 'baroque' || category === 'etude')
    ) {
      return 'spiccato';
    }
    return 'staccato';
  }

  // 3. Accented strong chords or dramatic dynamic peaks -> marcato
  const neighborVel =
    prev && next
      ? (prev.avgVelNorm + next.avgVelNorm) * 0.5
      : prev
        ? prev.avgVelNorm
        : next
          ? next.avgVelNorm
          : curr.avgVelNorm;

  if (
    (curr.items.length >= 3 && curr.avgVelNorm >= 0.72) ||
    (curr.avgVelNorm >= 0.88 && durBeats >= 0.45) ||
    (curr.avgVelNorm - neighborVel >= 0.17 && curr.avgVelNorm >= 0.78 && durBeats >= 0.35)
  ) {
    return 'marcato';
  }

  // 4. Connected notes: distinguish lyrical/stepwise legato from brisk detache
  const connectedToNeighbor =
    (next !== null && gapAfterBeats <= 0.04) ||
    (prev !== null && curr.startBeat - (prev.startBeat + prev.maxDurationBeats) <= 0.04);

  if (connectedToNeighbor) {
    const intervalFromPrev = prevTopMidi !== null ? Math.abs(currTopMidi - prevTopMidi) : 99;
    const intervalToNext = nextTopMidi !== null ? Math.abs(nextTopMidi - currTopMidi) : 99;

    // Fast moto-perpetuo 16ths with wide arpeggio leaps or repeated pitches use crisp detache
    if (
      durSec <= 0.22 &&
      (intervalFromPrev === 0 ||
        intervalToNext === 0 ||
        (intervalFromPrev >= 5 && intervalToNext >= 5) ||
        category === 'baroque' ||
        category === 'etude')
    ) {
      // Allow short stepwise 2-note figures in romantic/classical to remain legato
      if (
        (category === 'romantic' || category === 'classical') &&
        ((intervalFromPrev >= 1 && intervalFromPrev <= 2) ||
          (intervalToNext >= 1 && intervalToNext <= 2))
      ) {
        return 'legato';
      }
      return 'detache';
    }

    // Sustained singing notes or smooth melodic intervals -> legato
    if (
      durSec >= 0.42 ||
      category === 'romantic' ||
      (intervalFromPrev >= 1 && intervalFromPrev <= 4) ||
      (intervalToNext >= 1 && intervalToNext <= 4)
    ) {
      return 'legato';
    }
  }

  if (durSec >= 0.55 && (category === 'romantic' || category === 'classical' || category === 'baroque')) {
    return 'legato';
  }

  return 'detache';
}

function planBowingAndSlurs(
  slices: readonly TimeSlice[],
  chosenStates: readonly SliceDPState[],
  articulations: readonly ViolinArticulation[],
  category: ViolinCategory | undefined,
): { bowDirections: BowDirection[]; slurGroupIds: (number | undefined)[] } {
  const n = slices.length;
  const slurGroupIds: (number | undefined)[] = new Array(n).fill(undefined);
  const bowDirections: BowDirection[] = new Array(n);
  if (n === 0) return { bowDirections, slurGroupIds };

  const maxSlurBeats = category === 'romantic' ? 2.5 : 2.0;
  const maxSlurNotes = 4;

  // Pass 1: Identify natural legato slur groups (connected stepwise/lyrical single-note lines)
  let nextSlurId = 1;
  let groupStart = -1;
  let groupBeats = 0;
  let groupCount = 0;

  const closeCurrentGroup = (endExclusive: number): void => {
    if (groupStart >= 0 && groupCount >= 2) {
      const id = nextSlurId++;
      for (let k = groupStart; k < endExclusive; k++) {
        slurGroupIds[k] = id;
      }
    }
    groupStart = -1;
    groupBeats = 0;
    groupCount = 0;
  };

  for (let i = 0; i < n; i++) {
    const slice = slices[i];
    const art = articulations[i];
    const canParticipate = art === 'legato' && slice.items.length === 1;

    if (!canParticipate) {
      closeCurrentGroup(i);
      continue;
    }

    if (groupStart < 0) {
      groupStart = i;
      groupBeats = slice.maxDurationBeats;
      groupCount = 1;
      continue;
    }

    const prevSlice = slices[i - 1];
    const gap = slice.startBeat - (prevSlice.startBeat + prevSlice.maxDurationBeats);
    const prevMidi = prevSlice.items[0].clampedMidi;
    const currMidi = slice.items[0].clampedMidi;
    const interval = Math.abs(currMidi - prevMidi);
    const maxInterval = category === 'romantic' ? 5 : 4;
    const crossesHalfBarGrid =
      Math.floor((prevSlice.startBeat + 1e-4) / 2) !== Math.floor((slice.startBeat + 1e-4) / 2);
    const stringJump = Math.abs(
      chosenStates[i].assignments[0].stringIndex - chosenStates[i - 1].assignments[0].stringIndex,
    );

    const canExtend =
      gap <= 0.035 &&
      interval >= 1 &&
      interval <= maxInterval &&
      stringJump <= 1 &&
      !crossesHalfBarGrid &&
      groupCount + 1 <= maxSlurNotes &&
      groupBeats + slice.maxDurationBeats <= maxSlurBeats + 1e-4;

    if (canExtend) {
      groupBeats += slice.maxDurationBeats;
      groupCount += 1;
    } else {
      closeCurrentGroup(i);
      groupStart = i;
      groupBeats = slice.maxDurationBeats;
      groupCount = 1;
    }
  }
  closeCurrentGroup(n);

  // Pass 2: Assign musical bow directions (down / up)
  for (let i = 0; i < n; i++) {
    const slice = slices[i];
    const beatFrac = ((slice.startBeat % 1) + 1) % 1;
    const isOffbeatPickup = beatFrac >= 0.24 && beatFrac <= 0.88;
    const beatInBar4 = ((slice.startBeat % 4) + 4) % 4;
    const isStrongBeat = beatInBar4 < 0.08 || Math.abs(beatInBar4 - 2) < 0.08;

    if (i === 0) {
      // Upbeats / fractional pickup notes begin up-bow so the downbeat arrives down-bow;
      // strong beats and chords begin down-bow.
      if (slice.items.length >= 2) {
        bowDirections[i] = 'down';
      } else if (isOffbeatPickup || (slice.startBeat > 0.45 && !isStrongBeat)) {
        bowDirections[i] = 'up';
      } else {
        bowDirections[i] = 'down';
      }
      continue;
    }

    // Notes under the same slur share one continuous bow stroke.
    if (slurGroupIds[i] !== undefined && slurGroupIds[i] === slurGroupIds[i - 1]) {
      bowDirections[i] = bowDirections[i - 1];
      continue;
    }

    const prevSlice = slices[i - 1];
    const gap = slice.startBeat - (prevSlice.startBeat + prevSlice.maxDurationBeats);

    // Bow retake to down-bow after a substantial rest landing on a strong beat,
    // or for emphatic 3-4 string chords with breathing room.
    if (
      (gap >= 0.75 && isStrongBeat) ||
      (slice.items.length >= 3 && gap >= 0.15 && isStrongBeat)
    ) {
      bowDirections[i] = 'down';
      continue;
    }

    // Clean alternation across detache, staccato, spiccato, marcato, and slur boundaries.
    bowDirections[i] = bowDirections[i - 1] === 'down' ? 'up' : 'down';
  }

  return { bowDirections, slurGroupIds };
}

function computeVibratoDepth(
  cand: ViolinPitchCandidate,
  articulation: ViolinArticulation,
  durSec: number,
  velNorm: number,
  category: ViolinCategory | undefined,
): number {
  if (cand.finger === 0) return 0;
  if (
    articulation === 'staccato' ||
    articulation === 'spiccato' ||
    articulation === 'pizzicato' ||
    articulation === 'tremolo'
  ) {
    return 0;
  }
  if (durSec < 0.22) return 0;

  const durationBloom = clamp((durSec - 0.2) / 0.9, 0, 1);
  const dynamicWarmth = 0.72 + 0.28 * velNorm;
  const styleScale =
    category === 'romantic'
      ? 0.96
      : category === 'virtuoso' || category === 'classical'
        ? 0.78
        : category === 'etude'
          ? 0.56
          : category === 'baroque'
            ? 0.46
            : category === 'beginner'
              ? 0.36
              : 0.72;
  const cantabilePosBonus = cand.position >= 2 && cand.position <= 5 ? 0.06 : 0;

  const raw = clamp(durationBloom * dynamicWarmth * styleScale + cantabilePosBonus * durationBloom, 0, 1);
  return Math.round(raw * 1000) / 1000;
}

/**
 * Computes an idiomatic, deterministic violin fingering, hand-position, bowing,
 * slur, articulation, and vibrato plan across G/D/A/E strings and positions 1..7.
 *
 * Returns one `ViolinNotePlan` per input `NoteEvent` in matching order (`noteId === note.id`).
 */
export function planViolinPerformance(
  notes: NoteEvent[],
  options?: ViolinPerformanceOptions,
): ViolinNotePlan[] {
  if (notes.length === 0) return [];

  const tempoBpm =
    options?.tempoBpm !== undefined && Number.isFinite(options.tempoBpm) && options.tempoBpm > 0
      ? options.tempoBpm
      : 100;
  const secPerBeat = 60 / tempoBpm;
  const category = options?.category;
  const posWeight = getPositionPenaltyWeight(category, options?.preferLowerPosition);

  // Sort chronologically while tracking original indices so output matches input 1:1.
  const indexed: IndexedNote[] = notes.map((note, originalIndex) => ({
    note,
    originalIndex,
    clampedMidi: Number.isFinite(note.midi)
      ? clamp(Math.round(note.midi), VIOLIN_MIN_MIDI, VIOLIN_MAX_MIDI)
      : 69,
    velNorm: normalizeVelocity01(note.velocity),
  }));

  indexed.sort(
    (a, b) =>
      a.note.startBeat - b.note.startBeat ||
      a.clampedMidi - b.clampedMidi ||
      a.originalIndex - b.originalIndex,
  );

  // Cluster simultaneous onsets into time-slices (chords / double stops / single notes).
  const slices: TimeSlice[] = [];
  for (let i = 0; i < indexed.length; i++) {
    const item = indexed[i];
    const dur = Math.max(0.01, Number.isFinite(item.note.durationBeats) ? item.note.durationBeats : 0.25);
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

  // Forward Viterbi dynamic programming over time-slices.
  const numSlices = slices.length;
  const sliceStates: SliceDPState[][] = new Array(numSlices);
  const backpointers: Int32Array[] = new Array(numSlices);
  let prevCosts = new Float64Array(0);

  // Track active sustained notes from earlier slices to prevent drone string collisions.
  const activeSustains: { endBeat: number; stringIndex: ViolinStringIndex }[] = [];

  for (let t = 0; t < numSlices; t++) {
    const slice = slices[t];
    const durSec = slice.maxDurationBeats * secPerBeat;

    // Estimate strings occupied by earlier notes that overlap past this slice's onset
    let occupiedMask = 0;
    for (let k = activeSustains.length - 1; k >= 0; k--) {
      if (activeSustains[k].endBeat <= slice.startBeat + 0.02) {
        activeSustains.splice(k, 1);
      } else {
        occupiedMask |= 1 << activeSustains[k].stringIndex;
      }
    }

    const states =
      slice.items.length === 1
        ? buildSingleNoteStates(slice, durSec, category, posWeight, occupiedMask)
        : buildChordStates(slice, durSec, category, posWeight, occupiedMask);

    sliceStates[t] = states;
    const currCosts = new Float64Array(states.length);
    const ptrs = new Int32Array(states.length);

    if (t === 0) {
      for (let s = 0; s < states.length; s++) {
        // Gentle nudge toward starting a piece in a settled low position when otherwise equal
        const openingBias = (states[s].handPosition - 1) * 0.35;
        currCosts[s] = states[s].unaryCost + openingBias;
        ptrs[s] = -1;
      }
    } else {
      const prevStates = sliceStates[t - 1];
      const prevSlice = slices[t - 1];
      const dtSec = Math.max(0.01, (slice.startBeat - prevSlice.startBeat) * secPerBeat);
      const gapBeats = slice.startBeat - (prevSlice.startBeat + prevSlice.maxDurationBeats);

      for (let s = 0; s < states.length; s++) {
        const currState = states[s];
        let bestCost = Number.POSITIVE_INFINITY;
        let bestPrev = 0;

        for (let p = 0; p < prevStates.length; p++) {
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

    // Record best provisional state's long notes for overlap awareness on subsequent slices
    let minIdx = 0;
    for (let s = 1; s < states.length; s++) {
      if (currCosts[s] < currCosts[minIdx]) minIdx = s;
    }
    const bestProvisional = states[minIdx];
    for (let i = 0; i < slice.items.length; i++) {
      const noteEnd = slice.items[i].note.startBeat + slice.items[i].note.durationBeats;
      if (t + 1 < numSlices && noteEnd > slices[t + 1].startBeat + 0.04) {
        activeSustains.push({
          endBeat: noteEnd,
          stringIndex: bestProvisional.assignments[i].stringIndex,
        });
      }
    }

    backpointers[t] = ptrs;
    prevCosts = currCosts;
  }

  // Backtrack optimal state sequence
  const chosenStates: SliceDPState[] = new Array(numSlices);
  let bestFinalIdx = 0;
  for (let s = 1; s < prevCosts.length; s++) {
    if (prevCosts[s] < prevCosts[bestFinalIdx]) {
      bestFinalIdx = s;
    }
  }
  let cursor = bestFinalIdx;
  for (let t = numSlices - 1; t >= 0; t--) {
    chosenStates[t] = sliceStates[t][cursor];
    cursor = backpointers[t][cursor];
  }

  // Classify articulations, slurs, and bow directions across the planned trajectory
  const articulations: ViolinArticulation[] = new Array(numSlices);
  for (let t = 0; t < numSlices; t++) {
    articulations[t] = classifySliceArticulation(slices, t, secPerBeat, category);
  }

  const { bowDirections, slurGroupIds } = planBowingAndSlurs(
    slices,
    chosenStates,
    articulations,
    category,
  );

  // Assemble per-note ViolinNotePlan output aligned 1:1 with input notes
  const result: ViolinNotePlan[] = new Array(notes.length);

  for (let t = 0; t < numSlices; t++) {
    const slice = slices[t];
    const state = chosenStates[t];
    const articulation = articulations[t];
    const bowDirection = bowDirections[t];
    const slurGroupId = slurGroupIds[t];
    const isDoubleStop = slice.items.length > 1;

    for (let i = 0; i < slice.items.length; i++) {
      const item = slice.items[i];
      const cand = state.assignments[i];
      const durBeats = item.note.durationBeats;
      const durSec = Math.max(0.01, durBeats) * secPerBeat;
      const vibratoDepth = computeVibratoDepth(
        cand,
        articulation,
        durSec,
        item.velNorm,
        category,
      );

      const plan: ViolinNotePlan = {
        noteId: item.note.id,
        midi: item.note.midi,
        startBeat: item.note.startBeat,
        durationBeats: durBeats,
        velocity: item.note.velocity,
        stringIndex: cand.stringIndex,
        stringName: cand.stringName,
        finger: cand.finger,
        position: cand.position,
        semitoneOffset: cand.semitoneOffset,
        bowDirection,
        articulation,
        vibratoDepth,
        isDoubleStop,
      };
      if (slurGroupId !== undefined) {
        plan.slurGroupId = slurGroupId;
      }

      result[item.originalIndex] = plan;
    }
  }

  return result;
}
