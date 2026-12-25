import type { NoteEvent, TimeSignature, TimeSignatureChange } from '../types/piano';
import type {
  BowDirection,
  BowStrokeType,
  ViolinArticulation,
  ViolinBowingSource,
  ViolinCategory,
  ViolinFinger,
  ViolinNotePlan,
  ViolinScoreBowingTrust,
  ViolinStringIndex,
  ViolinStringName,
} from '../types/violin';
import { beatToMeasureInfo, getBeatsPerMeasure } from './musicTheory';

/** Open violin strings ordered lowest to highest: G3(55), D4(62), A4(69), E5(76). */
export const VIOLIN_OPEN_STRINGS = [55, 62, 69, 76] as const;

/** Open violin string letter names ordered lowest to highest. */
export const VIOLIN_STRING_NAMES = ['G', 'D', 'A', 'E'] as const;

export const VIOLIN_MIN_MIDI = 55;
export const VIOLIN_MAX_MIDI = 100;

/** Natural curved-bridge roll timings (ms, low-string -> high-string) for 3- and 4-note violin chords. */
const CHORD_ROLL_3_MS: readonly number[] = [0, 28, 56];
const CHORD_ROLL_4_MS: readonly number[] = [0, 26, 54, 82];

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
  timeSignature?: TimeSignature;
  timeSignatureChanges?: TimeSignatureChange[];
  pickupBeats?: number;
  sourceRepo?: string;
  bowingSource?: ViolinScoreBowingTrust;
}

const AUTHORITATIVE_BOWING_REPOS: ReadonlySet<string> = new Set([
  'salu133445/bach-violin-dataset',
  'OpenScore/StringQuartets',
  'presto.fuzzylogic.co.za/etudes',
  'crescendoacademyec/inicio',
  'lemonzi/caprice-studio',
  'bel28kent/telemann',
  'craigsapp/vivaldi-op6',
  'rajeshprasanth/Violin-Etudes',
  'tedmuller.us/Piano/Meditation',
]);

interface MeterInfoAtBeat {
  measure: number;
  beatInMeasure: number;
  isPickup: boolean;
  ts: TimeSignature;
  beatsPerMeasure: number;
  isDownbeat: boolean;
  isStrongBeat: boolean;
  beatGroupKey: string;
}

function getMeterInfoAtBeat(
  beat: number,
  baseTs: TimeSignature,
  changes: readonly TimeSignatureChange[] | undefined,
  pickupBeats: number,
): MeterInfoAtBeat {
  let activeTs = baseTs;
  let segmentStart = pickupBeats > 0 ? pickupBeats : 0;
  let measureOffset = 0;

  if (pickupBeats > 0 && beat + 1e-6 < pickupBeats) {
    const bpm = Math.max(0.5, getBeatsPerMeasure(baseTs));
    return {
      measure: 0,
      beatInMeasure: Math.max(0, beat),
      isPickup: true,
      ts: baseTs,
      beatsPerMeasure: bpm,
      isDownbeat: false,
      isStrongBeat: false,
      beatGroupKey: 'p:0',
    };
  }

  if (changes && changes.length > 0) {
    for (let i = 0; i < changes.length; i++) {
      const ch = changes[i];
      if (ch.beat <= segmentStart + 1e-4) {
        activeTs = { numerator: ch.numerator, denominator: ch.denominator };
        continue;
      }
      if (ch.beat > beat + 1e-6) break;
      const segBeats = Math.max(0.5, getBeatsPerMeasure(activeTs));
      measureOffset += Math.round((ch.beat - segmentStart) / segBeats);
      segmentStart = ch.beat;
      activeTs = { numerator: ch.numerator, denominator: ch.denominator };
    }
  }

  const beatsPerMeasure = Math.max(0.5, getBeatsPerMeasure(activeTs));
  const localInfo = beatToMeasureInfo(beat, activeTs, segmentStart);
  const measure = measureOffset + localInfo.measure;
  const beatInMeasure = localInfo.beatInMeasure;
  const isDownbeat =
    !localInfo.isPickup &&
    (beatInMeasure < 0.08 || beatsPerMeasure - beatInMeasure < 0.08);

  let isStrongBeat = isDownbeat;
  let groupUnit = beatsPerMeasure;
  if (activeTs.denominator === 8 && activeTs.numerator % 3 === 0 && activeTs.numerator >= 6) {
    // Compound meter (6/8, 9/8, 12/8): dotted-quarter pulses (1.5 quarter-note beats)
    groupUnit = 1.5;
    const sub = beatInMeasure % 1.5;
    if (sub < 0.08 || 1.5 - sub < 0.08) {
      isStrongBeat = true;
    }
  } else if (
    (activeTs.numerator === 4 && activeTs.denominator === 4) ||
    (activeTs.numerator === 2 && activeTs.denominator === 2)
  ) {
    groupUnit = 2;
    if (Math.abs(beatInMeasure - 2) < 0.08) {
      isStrongBeat = true;
    }
  } else if (activeTs.numerator === 2 && activeTs.denominator === 4) {
    groupUnit = 2;
  } else if (activeTs.numerator === 3 && activeTs.denominator === 4) {
    // Triple meter: only beat 1 is strong (NOT beat 3)
    groupUnit = 3;
  }

  const subGroup = Math.floor((beatInMeasure + 1e-4) / groupUnit);
  return {
    measure,
    beatInMeasure,
    isPickup: localInfo.isPickup,
    ts: activeTs,
    beatsPerMeasure,
    isDownbeat,
    isStrongBeat,
    beatGroupKey: `${measure}:${subGroup}`,
  };
}

function getSliceScoreBowDirection(slice: TimeSlice): BowDirection | undefined {
  for (let i = 0; i < slice.items.length; i++) {
    const bd = slice.items[i].note.bowDirection;
    if (bd === 'down' || bd === 'up') return bd;
  }
  return undefined;
}

function getSliceScoreSlurId(slice: TimeSlice): number | undefined {
  for (let i = 0; i < slice.items.length; i++) {
    const sg = slice.items[i].note.slurGroupId;
    if (sg !== undefined && Number.isFinite(sg)) return sg;
  }
  return undefined;
}

function getSliceScoreArticulation(slice: TimeSlice): string | undefined {
  for (let i = 0; i < slice.items.length; i++) {
    const art = slice.items[i].note.articulation;
    if (art) return art.toLowerCase();
  }
  return undefined;
}

function mapScoreArticulation(raw: string): ViolinArticulation | null {
  switch (raw) {
    case 'staccato':
    case 'staccatissimo':
      return 'staccato';
    case 'spiccato':
      return 'spiccato';
    case 'accent':
    case 'marcato':
    case 'strong-accent':
      return 'marcato';
    case 'tenuto':
      return 'legato';
    case 'pizzicato':
    case 'pizz':
      return 'pizzicato';
    case 'tremolo':
      return 'tremolo';
    default:
      return null;
  }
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
const OCCUPIED_STRING_PENALTY = 240;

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

function computeUncachedCandidates(
  safeMidi: number,
  allowExtendedLowerStrings: boolean,
): ViolinPitchCandidate[] {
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

// Precomputed lookup tables across G3(55)..E7(100) for zero-allocation O(1) candidate lookup in DP.
const STANDARD_CANDIDATE_TABLE: readonly (readonly ViolinPitchCandidate[])[] = Array.from(
  { length: VIOLIN_MAX_MIDI - VIOLIN_MIN_MIDI + 1 },
  (_, idx) => computeUncachedCandidates(VIOLIN_MIN_MIDI + idx, false),
);

const EXTENDED_CANDIDATE_TABLE: readonly (readonly ViolinPitchCandidate[])[] = Array.from(
  { length: VIOLIN_MAX_MIDI - VIOLIN_MIN_MIDI + 1 },
  (_, idx) => computeUncachedCandidates(VIOLIN_MIN_MIDI + idx, true),
);

// Precomputed open-string hover candidates (string 0..3 x position 1..4).
const OPEN_HOVER_TABLE: readonly (readonly ViolinPitchCandidate[])[] = Array.from(
  { length: 4 },
  (_, s) => {
    const stringIndex = s as ViolinStringIndex;
    const stringName = VIOLIN_STRING_NAMES[stringIndex];
    return [1, 2, 3, 4].map((pos) => ({
      stringIndex,
      stringName,
      semitoneOffset: 0,
      finger: 0 as ViolinFinger,
      position: pos,
    }));
  },
);

function getCachedCandidates(
  midi: number,
  allowExtendedLowerStrings: boolean,
): readonly ViolinPitchCandidate[] {
  const safeMidi = Number.isFinite(midi)
    ? clamp(Math.round(midi), VIOLIN_MIN_MIDI, VIOLIN_MAX_MIDI)
    : 69;
  const idx = safeMidi - VIOLIN_MIN_MIDI;
  return allowExtendedLowerStrings
    ? EXTENDED_CANDIDATE_TABLE[idx]
    : STANDARD_CANDIDATE_TABLE[idx];
}

/**
 * Generates all playable `(string, position, finger)` candidates for a MIDI pitch
 * in the violin range G3 (55) to E7 (100). Out-of-range inputs are clamped cleanly.
 */
export function midiToViolinCandidates(midi: number): ViolinPitchCandidate[] {
  return getCachedCandidates(midi, false).slice();
}

interface IndexedNote {
  note: NoteEvent;
  originalIndex: number;
  clampedMidi: number;
  velNorm: number;
  /** -1 = prefers lower string (moving upper voice overlaps), +1 = prefers higher string, 0 = neutral. */
  droneStringBias: -1 | 0 | 1;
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
  usedStringMask: number;
  lowString: ViolinStringIndex;
  highString: ViolinStringIndex;
  avgString: number;
  /** Effective left-hand position (1..7) for shift tracking. */
  handPosition: number;
  /** True if every note in this slice uses an open string. */
  allOpen: boolean;
  unaryCost: number;
}

function isLyricalCantabileCategory(category: ViolinCategory | undefined): boolean {
  return category === 'modern' || category === 'ost' || category === 'pop';
}

function getPositionPenaltyWeight(
  category: ViolinCategory | undefined,
  preferLowerPosition: boolean | undefined,
): number {
  let weight = 1.15;
  if (category === 'beginner') weight = 3.8;
  else if (category === 'etude') weight = 1.45;
  else if (category === 'classical') weight = 0.96;
  else if (category === 'modern') weight = 1.05;
  else if (category === 'ost') weight = 1.0;
  else if (category === 'pop') weight = 1.15;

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
  droneStringBias: -1 | 0 | 1,
): number {
  let cost = 0;

  // Hard penalty against colliding with an earlier sustained drone/pedal note still ringing on this string.
  if ((occupiedStringMask & (1 << cand.stringIndex)) !== 0) {
    cost += OCCUPIED_STRING_PENALTY;
  }

  // When this note itself is a held drone overlapped by future moving voices, steer it away from their register.
  if (droneStringBias < 0) {
    // Upper voice moves right above this drone: favor lower string for the drone
    cost += cand.stringIndex * 1.4;
  } else if (droneStringBias > 0) {
    // Lower voice moves underneath this drone: favor higher string for the drone
    cost += (3 - cand.stringIndex) * 1.4;
  }

  // Position height preference
  cost += (cand.position - 1) * posWeight;

  // High semitone offset damping on thicker lower strings (unless warm cantabile phrase)
  if (cand.stringIndex < 3 && cand.semitoneOffset > 9) {
    const excess = cand.semitoneOffset - 9;
    const stringThicknessFactor =
      cand.stringIndex === 0 ? 0.55 : cand.stringIndex === 1 ? 0.45 : 0.35;
    const lyricalDiscount =
      durSec >= 0.55 && (category === 'classical' || isLyricalCantabileCategory(category))
        ? 0.58
        : 1.0;
    cost += excess * stringThicknessFactor * lyricalDiscount;
  }

  if (cand.finger === 0) {
    // Open strings shine in fast scale/arpeggio crossings and beginner repertoire,
    // while rapid back-and-forth neighbor oscillations and lyrical sustained notes prefer stopped fingers.
    if (durSec <= 0.24) {
      cost -= category === 'beginner' ? 1.85 : 0.82;
    } else if (category === 'beginner') {
      cost -= 1.5;
    } else if (
      durSec >= 0.62 &&
      (category === 'classical' || isLyricalCantabileCategory(category)) &&
      droneStringBias === 0
    ) {
      cost += cand.stringIndex === 3 ? 3.1 : 1.9;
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
      (category === 'classical' || isLyricalCantabileCategory(category))
    ) {
      cost -= 0.55;
    }
  }

  return cost;
}

/**
 * Adjusts chord finger assignments when stopped notes in the same hand position
 * collide on the same finger at different offsets, invert order relative to
 * semitone offsets, leave an overly wide stretch between adjacent fingers, or
 * waste finger 1/4 on a wide span. Fast path returns immediately when valid.
 */
function refineChordFingers(cands: readonly ViolinPitchCandidate[]): ViolinPitchCandidate[] {
  const len = cands.length;
  if (len <= 1) return cands.slice();

  const stoppedIndices: number[] = [];
  for (let i = 0; i < len; i++) {
    if (cands[i].finger > 0 && cands[i].semitoneOffset > 0) {
      stoppedIndices.push(i);
    }
  }
  if (stoppedIndices.length <= 1) {
    return cands.slice();
  }

  stoppedIndices.sort(
    (a, b) =>
      cands[a].semitoneOffset - cands[b].semitoneOffset ||
      cands[a].stringIndex - cands[b].stringIndex,
  );
  const minSemi = cands[stoppedIndices[0]].semitoneOffset;
  const maxSemi = cands[stoppedIndices[stoppedIndices.length - 1]].semitoneOffset;
  const span = maxSemi - minSemi;

  let isValid = true;
  let minF = 5;
  let maxF = 0;
  const usedSemiByFinger = [-1, -1, -1, -1, -1];
  for (let k = 0; k < stoppedIndices.length; k++) {
    const c = cands[stoppedIndices[k]];
    if (c.finger < minF) minF = c.finger;
    if (c.finger > maxF) maxF = c.finger;
    if (k > 0) {
      const prev = cands[stoppedIndices[k - 1]];
      if (c.semitoneOffset > prev.semitoneOffset && c.finger <= prev.finger) {
        isValid = false;
        break;
      }
      if (c.semitoneOffset === prev.semitoneOffset && c.finger < prev.finger) {
        isValid = false;
        break;
      }
      const df = c.finger - prev.finger;
      const ds = c.semitoneOffset - prev.semitoneOffset;
      if ((df === 1 && ds >= 4) || (df > 0 && ds / df > 2.5)) {
        isValid = false;
        break;
      }
    }
    const existingSemi = usedSemiByFinger[c.finger];
    if (existingSemi >= 0 && existingSemi !== c.semitoneOffset) {
      isValid = false;
      break;
    }
    usedSemiByFinger[c.finger] = c.semitoneOffset;
  }

  if (isValid && !(minF > 1 && span >= 4) && !(maxF < 4 && span >= 5)) {
    return cands.slice();
  }

  const groups: Array<{ semi: number; indices: number[] }> = [];
  for (let k = 0; k < stoppedIndices.length; k++) {
    const idx = stoppedIndices[k];
    const semi = cands[idx].semitoneOffset;
    const prevGroup = groups[groups.length - 1];
    if (prevGroup && prevGroup.semi === semi) {
      prevGroup.indices.push(idx);
    } else {
      groups.push({ semi, indices: [idx] });
    }
  }

  const groupCount = groups.length;
  const baseAnchor = span >= 4 ? minSemi : minSemi <= 2 ? 1 : minSemi;
  const assigned: number[] = new Array(groupCount);
  for (let g = 0; g < groupCount; g++) {
    const minAllowed = g === 0 ? 1 : assigned[g - 1] + 1;
    const maxAllowed = 4 - (groupCount - 1 - g);
    const rel = groups[g].semi - baseAnchor;
    const ideal =
      span >= 4
        ? Math.round(1 + (rel / Math.max(1, span)) * 3)
        : rel <= 1
          ? 1
          : rel <= 3
            ? 2
            : rel <= 5
              ? 3
              : 4;
    assigned[g] = clamp(ideal, minAllowed, maxAllowed);
  }

  const out = cands.slice();
  for (let g = 0; g < groupCount; g++) {
    const f = assigned[g] as ViolinFinger;
    const idxs = groups[g].indices;
    for (let k = 0; k < idxs.length; k++) {
      const idx = idxs[k];
      if (out[idx].finger !== f) {
        out[idx] = { ...out[idx], finger: f };
      }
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

  let bestFallbackStates: SliceDPState[] | null = null;

  // Try standard candidates first; if no drone-collision-free assignment exists, try extended offsets up to 24.
  for (const allowExtended of [false, true]) {
    const perNoteCands = items.map((item) => {
      const all = getCachedCandidates(item.clampedMidi, allowExtended);
      if (count < 3 || all.length <= 10) return all;
      // Keep up to 3 lowest-position candidates per string so 3/4-note chords search instantaneously
      const perStrCount = [0, 0, 0, 0];
      const pruned: ViolinPitchCandidate[] = [];
      for (let i = 0; i < all.length; i++) {
        const c = all[i];
        if (perStrCount[c.stringIndex] < 3) {
          perStrCount[c.stringIndex]++;
          pruned.push(c);
        }
      }
      return pruned;
    });

    const rawCombos: {
      cands: ViolinPitchCandidate[];
      usedMask: number;
      cost: number;
      handPos: number;
    }[] = [];

    const chosenScratch: ViolinPitchCandidate[] = [];

    const search = (
      idx: number,
      usedMask: number,
      minStoppedPos: number,
      maxStoppedPos: number,
    ): void => {
      if (idx === count) {
        const refined = refineChordFingers(chosenScratch);
        let cost = 0;
        let stoppedCount = 0;
        let posSum = 0;
        let minStr = 3;
        let maxStr = 0;

        let minStoppedSemi = 99;
        let maxStoppedSemi = -99;
        for (let i = 0; i < refined.length; i++) {
          const c = refined[i];
          cost += computeSingleCandidateUnaryCost(
            c,
            durSec,
            category,
            posWeight,
            occupiedStringMask,
            items[i].droneStringBias,
          );
          if (c.finger > 0) {
            stoppedCount++;
            posSum += c.position;
            if (c.semitoneOffset < minStoppedSemi) minStoppedSemi = c.semitoneOffset;
            if (c.semitoneOffset > maxStoppedSemi) maxStoppedSemi = c.semitoneOffset;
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
          const semiSpread = maxStoppedSemi - minStoppedSemi;
          if (semiSpread > 5) {
            cost += (semiSpread - 5) * 16;
          }
          if (semiSpread > 7) {
            cost += (semiSpread - 7) * 60;
          }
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
        rawCombos.push({
          cands: refined,
          usedMask,
          cost,
          handPos: clamp(handPos, 1, 7),
        });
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
        chosenScratch.push(cand);
        search(idx + 1, usedMask | bit, nextMinPos, nextMaxPos);
        chosenScratch.pop();
      }
    };

    search(0, 0, 99, -99);

    if (rawCombos.length > 0) {
      rawCombos.sort((a, b) => a.cost - b.cost);
      const top = rawCombos.slice(0, 12);
      const mapped: SliceDPState[] = top.map((combo) => {
        let lowStr = 3 as ViolinStringIndex;
        let highStr = 0 as ViolinStringIndex;
        let strSum = 0;
        let allOpen = true;
        for (let i = 0; i < combo.cands.length; i++) {
          const c = combo.cands[i];
          if (c.stringIndex < lowStr) lowStr = c.stringIndex;
          if (c.stringIndex > highStr) highStr = c.stringIndex;
          strSum += c.stringIndex;
          if (c.finger !== 0) allOpen = false;
        }
        return {
          assignments: combo.cands,
          usedStringMask: combo.usedMask,
          lowString: lowStr,
          highString: highStr,
          avgString: strSum / combo.cands.length,
          handPosition: combo.handPos,
          allOpen,
          unaryCost: combo.cost,
        };
      });

      const hasDroneFreeCombo =
        occupiedStringMask === 0 ||
        rawCombos.some((c) => (c.usedMask & occupiedStringMask) === 0);

      if (hasDroneFreeCombo) {
        return mapped;
      }
      bestFallbackStates = mapped;
    }
  }

  if (bestFallbackStates) {
    return bestFallbackStates;
  }

  // Fallback for wide/synthetic chords that exceeded position-spread pruning:
  // pick distinct-string candidates ordered by pitch while minimizing semitone spread.
  const order = Array.from({ length: count }, (_, idx) => idx).sort(
    (a, b) => items[a].clampedMidi - items[b].clampedMidi,
  );
  let usedMask = 0;
  let pickedMinSemi = 99;
  let pickedMaxSemi = -99;
  const fallbackAssignments: ViolinPitchCandidate[] = new Array(count);
  for (let k = 0; k < order.length; k++) {
    const idx = order[k];
    const cands = getCachedCandidates(items[idx].clampedMidi, true);
    let bestCand = cands[0];
    let bestScore = Infinity;
    for (let j = 0; j < cands.length; j++) {
      const c = cands[j];
      const bit = 1 << c.stringIndex;
      let score = 0;
      if ((usedMask & bit) !== 0) score += 1000;
      if ((occupiedStringMask & bit) !== 0) score += 200;
      if (c.finger > 0 && pickedMinSemi <= pickedMaxSemi) {
        const nextMin = Math.min(pickedMinSemi, c.semitoneOffset);
        const nextMax = Math.max(pickedMaxSemi, c.semitoneOffset);
        score += (nextMax - nextMin) * 12;
      }
      score += c.position * 0.5;
      if (score < bestScore) {
        bestScore = score;
        bestCand = c;
      }
    }
    usedMask |= 1 << bestCand.stringIndex;
    if (bestCand.finger > 0) {
      if (bestCand.semitoneOffset < pickedMinSemi) pickedMinSemi = bestCand.semitoneOffset;
      if (bestCand.semitoneOffset > pickedMaxSemi) pickedMaxSemi = bestCand.semitoneOffset;
    }
    fallbackAssignments[idx] = bestCand;
  }
  const refined = refineChordFingers(fallbackAssignments);
  let lowStr = 3 as ViolinStringIndex;
  let highStr = 0 as ViolinStringIndex;
  let strSum = 0;
  let allOpen = true;
  let handPos = 1;
  for (let i = 0; i < refined.length; i++) {
    const c = refined[i];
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
      usedStringMask: usedMask,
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
  const item = slice.items[0];
  let cands = getCachedCandidates(item.clampedMidi, false);

  // If every standard candidate collides with a held drone string, unlock extended offsets up to 24.
  if (
    occupiedStringMask !== 0 &&
    cands.every((c) => (occupiedStringMask & (1 << c.stringIndex)) !== 0)
  ) {
    cands = getCachedCandidates(item.clampedMidi, true);
  }

  const states: SliceDPState[] = [];

  for (let i = 0; i < cands.length; i++) {
    const cand = cands[i];
    const bit = 1 << cand.stringIndex;
    const unaryCost = computeSingleCandidateUnaryCost(
      cand,
      durSec,
      category,
      posWeight,
      occupiedStringMask,
      item.droneStringBias,
    );

    if (cand.finger === 0) {
      const hoverRow = OPEN_HOVER_TABLE[cand.stringIndex];
      for (let h = 0; h < 4; h++) {
        const hoverPos = h + 1;
        const hoverPenalty = h === 0 ? 0 : 0.12 * h;
        states.push({
          assignments: [hoverRow[h]],
          usedStringMask: bit,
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
        usedStringMask: bit,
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

  // 1b. Avoid oscillating strings or fingers on consecutive identical pitches
  if (
    prev.assignments.length === 1 &&
    curr.assignments.length === 1 &&
    gapBeats < 1.5
  ) {
    const pCand = prev.assignments[0];
    const cCand = curr.assignments[0];
    const prevMidi = VIOLIN_OPEN_STRINGS[pCand.stringIndex] + pCand.semitoneOffset;
    const currMidi = VIOLIN_OPEN_STRINGS[cCand.stringIndex] + cCand.semitoneOffset;
    if (prevMidi === currMidi) {
      if (pCand.stringIndex !== cCand.stringIndex) {
        cost += 3.2;
      } else if (pCand.finger !== cCand.finger) {
        cost += 2.2;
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
  trustScoreMarkings: boolean,
): ViolinArticulation {
  const curr = slices[index];
  if (trustScoreMarkings) {
    const scoreArt = getSliceScoreArticulation(curr);
    if (scoreArt) {
      const mapped = mapScoreArticulation(scoreArt);
      if (mapped) return mapped;
    }
  }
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
    prevTopMidi === currTopMidi &&
    prev !== null &&
    curr.startBeat - (prev.startBeat + prev.maxDurationBeats) <= 0.04 &&
    prev.maxDurationBeats * secPerBeat <= 0.135 &&
    ((nextTopMidi === currTopMidi &&
      next !== null &&
      gapAfterBeats <= 0.04 &&
      next.maxDurationBeats * secPerBeat <= 0.135) ||
      (index >= 2 &&
        slices[index - 2].items[slices[index - 2].items.length - 1].clampedMidi === currTopMidi &&
        slices[index - 2].maxDurationBeats * secPerBeat <= 0.135))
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
      (category === 'classical' || category === 'etude')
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
    (curr.items.length >= 3 && curr.avgVelNorm >= 0.7) ||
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
    const hasExplicitSlur = getSliceScoreSlurId(curr) !== undefined;

    if (
      durSec <= 0.22 &&
      (intervalFromPrev === 0 ||
        intervalToNext === 0 ||
        (intervalFromPrev >= 5 && intervalToNext >= 5) ||
        category === 'etude')
    ) {
      if (
        (hasExplicitSlur ||
          (durSec >= 0.3 && isLyricalCantabileCategory(category)) ||
          category === 'classical') &&
        intervalFromPrev !== 0 &&
        intervalToNext !== 0 &&
        ((intervalFromPrev >= 1 && intervalFromPrev <= 2) ||
          (intervalToNext >= 1 && intervalToNext <= 2))
      ) {
        return 'legato';
      }
      return 'detache';
    }

    if (
      durSec >= 0.42 ||
      hasExplicitSlur ||
      (durSec >= 0.3 && isLyricalCantabileCategory(category)) ||
      (intervalFromPrev >= 1 && intervalFromPrev <= 4) ||
      (intervalToNext >= 1 && intervalToNext <= 4)
    ) {
      if (durSec < 0.3 && !hasExplicitSlur && isLyricalCantabileCategory(category)) {
        return 'detache';
      }
      return 'legato';
    }
  }

  if (
    durSec >= 0.55 &&
    (category === 'classical' || isLyricalCantabileCategory(category))
  ) {
    return 'legato';
  }

  return 'detache';
}

interface BowingPlanOutput {
  bowDirections: BowDirection[];
  slurGroupIds: (number | undefined)[];
  bowStrokeIds: number[];
  bowStrokeStartBeats: number[];
  bowStrokeEndBeats: number[];
  bowStrokeTypes: BowStrokeType[];
  bowRetakeBefore: boolean[];
  bowingSources: ViolinBowingSource[];
}

function finalizeStrokeMetadata(
  slices: readonly TimeSlice[],
  bowDirections: BowDirection[],
  slurGroupIds: (number | undefined)[],
  rawArticulations: readonly (string | undefined)[],
  bowingSources: ViolinBowingSource[],
): BowingPlanOutput {
  const n = slices.length;
  const bowStrokeIds: number[] = new Array(n);
  const bowStrokeStartBeats: number[] = new Array(n);
  const bowStrokeEndBeats: number[] = new Array(n);
  const bowStrokeTypes: BowStrokeType[] = new Array(n);
  const bowRetakeBefore: boolean[] = new Array(n).fill(false);

  if (n === 0) {
    return {
      bowDirections,
      slurGroupIds,
      bowStrokeIds,
      bowStrokeStartBeats,
      bowStrokeEndBeats,
      bowStrokeTypes,
      bowRetakeBefore,
      bowingSources,
    };
  }

  // Group consecutive slices belonging to the same continuous stroke.
  // Partition [bowStrokeStartBeat, bowStrokeEndBeat] chronologically so overlapping
  // sustained voices hand off cleanly to every re-articulating stroke without stalling.
  let strokeId = 0;
  let i = 0;
  let prevDir: BowDirection | null = null;
  let runningMaxEndBeat = 0;

  while (i < n) {
    strokeId++;
    const dir = bowDirections[i];
    const slurId = slurGroupIds[i];
    let j = i + 1;
    if (slurId !== undefined) {
      while (j < n && slurGroupIds[j] === slurId && bowDirections[j] === dir) {
        j++;
      }
    }

    const strokeStart = slices[i].startBeat;
    let naturalEnd = slices[i].startBeat + slices[i].maxDurationBeats;
    let hasHookedArt = false;
    for (let k = i; k < j; k++) {
      const endK = slices[k].startBeat + slices[k].maxDurationBeats;
      if (endK > naturalEnd) naturalEnd = endK;
      const ra = rawArticulations[k];
      if (ra === 'staccato' || ra === 'spiccato' || ra === 'tenuto') {
        hasHookedArt = true;
      }
    }
    if (naturalEnd > runningMaxEndBeat) {
      runningMaxEndBeat = naturalEnd;
    }
    const nextStrokeStart = j < n ? slices[j].startBeat : Number.POSITIVE_INFINITY;
    const strokeEnd = Math.max(
      strokeStart + 0.01,
      Math.min(runningMaxEndBeat, nextStrokeStart),
    );

    const retakeBefore = prevDir !== null && prevDir === dir;
    let strokeType: BowStrokeType = 'normal';
    if (j - i >= 2) {
      strokeType = hasHookedArt ? 'hooked' : 'slur';
    } else if (retakeBefore) {
      strokeType = 'retake';
    }

    for (let k = i; k < j; k++) {
      bowStrokeIds[k] = strokeId;
      bowStrokeStartBeats[k] = strokeStart;
      bowStrokeEndBeats[k] = strokeEnd;
      bowStrokeTypes[k] = strokeType;
      bowRetakeBefore[k] = k === i ? retakeBefore : false;
    }

    prevDir = dir;
    i = j;
  }

  return {
    bowDirections,
    slurGroupIds,
    bowStrokeIds,
    bowStrokeStartBeats,
    bowStrokeEndBeats,
    bowStrokeTypes,
    bowRetakeBefore,
    bowingSources,
  };
}

function planBowingAndSlurs(
  slices: readonly TimeSlice[],
  chosenStates: readonly SliceDPState[],
  articulations: readonly ViolinArticulation[],
  category: ViolinCategory | undefined,
  secPerBeat: number,
  options: {
    baseTs: TimeSignature;
    timeSignatureChanges?: TimeSignatureChange[];
    pickupBeats: number;
    tier: ViolinBowingSource; // 'score' | 'repaired' | 'algorithm'
  },
): BowingPlanOutput {
  const n = slices.length;
  const slurGroupIds: (number | undefined)[] = new Array(n).fill(undefined);
  const bowDirections: BowDirection[] = new Array(n);
  const bowingSources: ViolinBowingSource[] = new Array(n).fill(options.tier);
  const rawArticulations = slices.map((s) => getSliceScoreArticulation(s));
  if (n === 0) {
    return finalizeStrokeMetadata(slices, bowDirections, slurGroupIds, rawArticulations, bowingSources);
  }

  const meterInfos = slices.map((s) =>
    getMeterInfoAtBeat(s.startBeat, options.baseTs, options.timeSignatureChanges, options.pickupBeats),
  );

  // Rule-of-the-Down-Bow helper for initial bow direction
  const pickOpeningBow = (idx: number): BowDirection => {
    const slice = slices[idx];
    const mi = meterInfos[idx];
    if (slice.items.length >= 2) return 'down';
    if (mi.isPickup) return 'up';
    const beatFrac = ((mi.beatInMeasure % 1) + 1) % 1;
    const isOffbeat = beatFrac >= 0.24 && beatFrac <= 0.88;
    if (isOffbeat || (slice.startBeat > 0.45 && !mi.isStrongBeat)) return 'up';
    return 'down';
  };

  if (options.tier === 'score' || options.tier === 'repaired') {
    const isAuthoritative = options.tier === 'score';
    // 1. Validate & import score slurs
    let nextSlurId = 1;
    let i = 0;
    while (i < n) {
      const rawId = getSliceScoreSlurId(slices[i]);
      if (rawId === undefined) {
        i++;
        continue;
      }
      let j = i + 1;
      while (j < n && getSliceScoreSlurId(slices[j]) === rawId) {
        j++;
      }

      // Guard against corrupted/unclosed slurs:
      // - Tier 1 (authoritative): only split malformed >16-beat or >24-note slurs
      // - Tier 2 (unverified): split on rests >0.15 beats, >4.5s, or >8 beats
      let segStart = i;
      for (let k = i; k < j; k++) {
        let shouldSplitBefore = false;
        if (k > segStart) {
          const prevSlice = slices[k - 1];
          const currSlice = slices[k];
          const gapBeats = currSlice.startBeat - (prevSlice.startBeat + prevSlice.maxDurationBeats);
          const spanBeats = currSlice.startBeat + currSlice.maxDurationBeats - slices[segStart].startBeat;
          const spanSec = spanBeats * secPerBeat;
          const spanCount = k - segStart + 1;

          if (isAuthoritative) {
            if (spanBeats > 16.05 || spanCount > 24) {
              shouldSplitBefore = true;
            }
          } else {
            if (gapBeats > 0.15 || spanSec > 4.5 || spanBeats > 8.05) {
              shouldSplitBefore = true;
            }
          }
        }
        if (shouldSplitBefore) {
          if (k - segStart >= 2) {
            const gid = nextSlurId++;
            for (let m = segStart; m < k; m++) slurGroupIds[m] = gid;
          }
          segStart = k;
        }
      }
      if (j - segStart >= 2) {
        const gid = nextSlurId++;
        for (let m = segStart; m < j; m++) slurGroupIds[m] = gid;
      }
      i = j;
    }

    // 2. Import explicit score bowDirections with Tier-2 playability validation
    const explicitDirs: (BowDirection | undefined)[] = slices.map((s) =>
      getSliceScoreBowDirection(s),
    );
    const firstExplicitIdx = explicitDirs.findIndex((d) => d !== undefined);

    if (firstExplicitIdx >= 0 && firstExplicitIdx <= 8 && explicitDirs[firstExplicitIdx]) {
      // Anchor opening unmarked notes backward from the first explicit marking
      bowDirections[firstExplicitIdx] = explicitDirs[firstExplicitIdx]!;
      for (let k = firstExplicitIdx - 1; k >= 0; k--) {
        if (slurGroupIds[k] !== undefined && slurGroupIds[k] === slurGroupIds[k + 1]) {
          bowDirections[k] = bowDirections[k + 1];
        } else {
          bowDirections[k] = bowDirections[k + 1] === 'down' ? 'up' : 'down';
        }
      }
    }

    let runningSoundingEndBeat = 0;
    for (let k = 0; k < n; k++) {
      if (k > 0) {
        const prevEnd = slices[k - 1].startBeat + slices[k - 1].maxDurationBeats;
        if (prevEnd > runningSoundingEndBeat) runningSoundingEndBeat = prevEnd;
      }
      if (bowDirections[k] !== undefined) continue;
      const explicit = explicitDirs[k];

      if (k === 0) {
        bowDirections[k] = explicit ?? pickOpeningBow(0);
        continue;
      }

      if (slurGroupIds[k] !== undefined && slurGroupIds[k] === slurGroupIds[k - 1]) {
        bowDirections[k] = bowDirections[k - 1];
        continue;
      }

      const gapBeats = slices[k].startBeat - runningSoundingEndBeat;
      const gapSec = gapBeats * secPerBeat;

      if (explicit !== undefined) {
        if (!isAuthoritative && explicit === bowDirections[k - 1] && gapSec < 0.14) {
          // Tier 2 repair: reject impossible rapid unslurred same-direction mark
          bowDirections[k] = bowDirections[k - 1] === 'down' ? 'up' : 'down';
          bowingSources[k] = 'repaired';
        } else {
          bowDirections[k] = explicit;
          bowingSources[k] = isAuthoritative ? 'score' : 'repaired';
        }
        continue;
      }

      // Unmarked continuation: retake only after real rest gap >= 0.18s onto strong beat or 3/4-note chord
      if (
        gapSec >= 0.18 &&
        (meterInfos[k].isStrongBeat || slices[k].items.length >= 3)
      ) {
        bowDirections[k] = 'down';
        continue;
      }

      bowDirections[k] = bowDirections[k - 1] === 'down' ? 'up' : 'down';
    }

    return finalizeStrokeMetadata(
      slices,
      bowDirections,
      slurGroupIds,
      rawArticulations,
      bowingSources,
    );
  }

  // Tier 3: Principled meter-aware algorithm for unmarked MIDI / CSV scores
  const maxSlurBeats = isLyricalCantabileCategory(category) ? 2.5 : 2.0;
  const maxSlurSec = 1.6;
  const maxSlurNotes = 4;

  // Pass 1: Identify natural legato slur groups strictly on short connected subdivisions
  // (Never auto-slur slow/medium détaché notes >= 0.75 beats or >= 0.45s like Pachelbel's Canon Bar 1!)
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
    const durSec = slice.maxDurationBeats * secPerBeat;
    const isShortConnected = slice.maxDurationBeats < 0.75 && durSec < 0.45;
    const canParticipate = art === 'legato' && slice.items.length === 1 && isShortConnected;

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
    const maxInterval = isLyricalCantabileCategory(category) ? 5 : 4;
    const crossesBarOrGroup =
      meterInfos[i - 1].measure !== meterInfos[i].measure ||
      meterInfos[i - 1].beatGroupKey !== meterInfos[i].beatGroupKey;
    const stringJump = Math.abs(
      chosenStates[i].assignments[0].stringIndex - chosenStates[i - 1].assignments[0].stringIndex,
    );
    const nextGroupBeats = groupBeats + slice.maxDurationBeats;

    const canExtend =
      gap <= 0.035 &&
      interval >= 1 &&
      interval <= maxInterval &&
      stringJump <= 1 &&
      !crossesBarOrGroup &&
      groupCount + 1 <= maxSlurNotes &&
      nextGroupBeats <= maxSlurBeats + 1e-4 &&
      nextGroupBeats * secPerBeat <= maxSlurSec + 1e-4;

    if (canExtend) {
      groupBeats = nextGroupBeats;
      groupCount += 1;
    } else {
      closeCurrentGroup(i);
      groupStart = i;
      groupBeats = slice.maxDurationBeats;
      groupCount = 1;
    }
  }
  closeCurrentGroup(n);

  // Pass 2: Assign musical bow directions (Rule of the Down-Bow + zero impossible rapid retakes)
  let runningSoundingEndBeat = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) {
      const prevEnd = slices[i - 1].startBeat + slices[i - 1].maxDurationBeats;
      if (prevEnd > runningSoundingEndBeat) runningSoundingEndBeat = prevEnd;
    }
    if (i === 0) {
      bowDirections[i] = pickOpeningBow(0);
      continue;
    }

    if (slurGroupIds[i] !== undefined && slurGroupIds[i] === slurGroupIds[i - 1]) {
      bowDirections[i] = bowDirections[i - 1];
      continue;
    }

    const slice = slices[i];
    const gapBeats = slice.startBeat - runningSoundingEndBeat;
    const gapSec = gapBeats * secPerBeat;

    // Only emit a non-slurred retake when a genuine breath/rest (>= 0.18s) fits an airborne circular lift
    if (gapSec >= 0.18 && (meterInfos[i].isStrongBeat || slice.items.length >= 3)) {
      bowDirections[i] = 'down';
      continue;
    }

    bowDirections[i] = bowDirections[i - 1] === 'down' ? 'up' : 'down';
  }

  return finalizeStrokeMetadata(
    slices,
    bowDirections,
    slurGroupIds,
    rawArticulations,
    bowingSources,
  );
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
    category === 'ost'
      ? 0.95
      : category === 'modern'
        ? 0.92
        : category === 'pop'
          ? 0.86
          : category === 'classical'
            ? 0.82
            : category === 'etude'
              ? 0.56
              : category === 'beginner'
                ? 0.36
                : 0.76;
  const cantabilePosBonus = cand.position >= 2 && cand.position <= 5 ? 0.06 : 0;

  const raw = clamp(
    durationBloom * dynamicWarmth * styleScale + cantabilePosBonus * durationBloom,
    0,
    1,
  );
  return Math.round(raw * 1000) / 1000;
}

/**
 * Computes low-string -> high-string curved-bridge roll timings (`chordRollOffsetMs`)
 * for every voice in a time-slice:
 * - Single notes & 2-note double stops: `0` ms
 * - 3-note chords: `[0, 28, 56]` ms low-string -> high-string
 * - 4-note chords: `[0, 26, 54, 82]` ms low-string -> high-string
 * Scaled down proportionally on ultra-fast passages so the roll never outlasts the chord.
 */
function computeSliceChordRollOffsetsMs(
  slice: TimeSlice,
  assignments: readonly ViolinPitchCandidate[],
  nextSliceStartBeat: number | null,
  secPerBeat: number,
): number[] {
  const count = slice.items.length;
  const offsets = new Array<number>(count).fill(0);
  if (count <= 2) {
    return offsets;
  }

  const baseTable = count === 3 ? CHORD_ROLL_3_MS : CHORD_ROLL_4_MS;
  const maxBaseMs =
    count <= 4
      ? baseTable[count - 1]
      : CHORD_ROLL_4_MS[3] + (count - 4) * 26;

  const sliceDurMs = slice.minDurationBeats * secPerBeat * 1000;
  const ioiMs =
    nextSliceStartBeat !== null
      ? Math.max(1, (nextSliceStartBeat - slice.startBeat) * secPerBeat * 1000)
      : Number.POSITIVE_INFINITY;
  const maxAllowedMs = Math.max(12, Math.min(sliceDurMs * 0.62, ioiMs * 0.58));
  const scale = maxAllowedMs < maxBaseMs ? maxAllowedMs / maxBaseMs : 1;

  // Rank voices strictly from lowest violin string (G=0) to highest string (E=3)
  const order = Array.from({ length: count }, (_, idx) => idx);
  order.sort(
    (a, b) =>
      assignments[a].stringIndex - assignments[b].stringIndex ||
      slice.items[a].clampedMidi - slice.items[b].clampedMidi,
  );

  for (let rank = 0; rank < count; rank++) {
    const voiceIdx = order[rank];
    const baseMs =
      rank < baseTable.length
        ? baseTable[rank]
        : CHORD_ROLL_4_MS[3] + (rank - 3) * 26;
    offsets[voiceIdx] = Math.round(baseMs * scale);
  }

  return offsets;
}

/**
 * Annotates sustained drone notes before DP so a held pedal tone naturally vacates
 * the string register needed by overlapping moving voices.
 */
function annotateSustainedDroneBiases(slices: TimeSlice[]): void {
  const numSlices = slices.length;
  for (let t = 0; t < numSlices - 1; t++) {
    const slice = slices[t];
    const nextStart = slices[t + 1].startBeat;
    for (let i = 0; i < slice.items.length; i++) {
      const item = slice.items[i];
      const noteEnd = item.note.startBeat + item.note.durationBeats;
      if (noteEnd <= nextStart + 0.04) continue;

      let upperCloseCount = 0;
      let lowerCount = 0;
      for (let u = t + 1; u < numSlices; u++) {
        const future = slices[u];
        if (future.startBeat >= noteEnd - 0.04) break;
        for (let j = 0; j < future.items.length; j++) {
          const fMidi = future.items[j].clampedMidi;
          if (fMidi > item.clampedMidi) {
            upperCloseCount++;
          } else if (fMidi < item.clampedMidi) {
            lowerCount++;
          }
        }
      }

      if (upperCloseCount > 0 && lowerCount === 0) {
        item.droneStringBias = -1;
      } else if (lowerCount > 0 && upperCloseCount === 0) {
        item.droneStringBias = 1;
      }
    }
  }
}

/**
 * Post-backtrack verification pass guaranteeing zero same-string overlap between
 * held drone/pedal notes and subsequent moving notes whenever a free playable string exists.
 */
function resolveResidualSustainCollisions(
  slices: readonly TimeSlice[],
  chosenStates: SliceDPState[],
): void {
  // Active string occupancy: endBeat and originating (sliceIndex, itemIndex)
  const stringEndBeats = [-1, -1, -1, -1];
  const stringOwnerSlice = [-1, -1, -1, -1];
  const stringOwnerItem = [-1, -1, -1, -1];

  for (let t = 0; t < slices.length; t++) {
    const slice = slices[t];
    const state = chosenStates[t];
    let heldMask = 0;
    for (let s = 0; s < 4; s++) {
      if (stringEndBeats[s] > slice.startBeat + 0.03) {
        heldMask |= 1 << s;
      }
    }

    if (heldMask !== 0 && (state.usedStringMask & heldMask) !== 0) {
      let siblingMask = 0;
      for (let i = 0; i < state.assignments.length; i++) {
        siblingMask |= 1 << state.assignments[i].stringIndex;
      }

      const updatedAssignments = state.assignments.slice();
      let changed = false;

      for (let i = 0; i < updatedAssignments.length; i++) {
        const curCand = updatedAssignments[i];
        const curBit = 1 << curCand.stringIndex;
        if ((heldMask & curBit) === 0) continue;

        const forbidden = (heldMask | siblingMask) & ~curBit;
        // 1. Try moving the incoming note to an unoccupied string close to current hand position
        const allCands = getCachedCandidates(slice.items[i].clampedMidi, true);
        let bestAlt: ViolinPitchCandidate | null = null;
        let bestDist = Number.POSITIVE_INFINITY;
        for (let k = 0; k < allCands.length; k++) {
          const alt = allCands[k];
          if (((heldMask | (siblingMask & ~curBit)) & (1 << alt.stringIndex)) !== 0) {
            continue;
          }
          const dist = Math.abs(alt.position - state.handPosition) + alt.semitoneOffset * 0.15;
          if (dist < bestDist) {
            bestDist = dist;
            bestAlt = alt;
          }
        }

        if (bestAlt) {
          siblingMask = (siblingMask & ~curBit) | (1 << bestAlt.stringIndex);
          updatedAssignments[i] = bestAlt;
          changed = true;
          continue;
        }

        // 2. Otherwise check if the earlier held drone note itself can move to a free string
        const ownerT = stringOwnerSlice[curCand.stringIndex];
        const ownerI = stringOwnerItem[curCand.stringIndex];
        if (ownerT >= 0 && ownerI >= 0) {
          const ownerSlice = slices[ownerT];
          const ownerState = chosenStates[ownerT];
          const ownerEnd = stringEndBeats[curCand.stringIndex];
          let windowUsedMask = ownerState.usedStringMask | siblingMask | forbidden;
          for (let w = ownerT + 1; w <= t; w++) {
            if (slices[w].startBeat < ownerEnd - 0.03) {
              windowUsedMask |= chosenStates[w].usedStringMask;
            }
          }
          const ownerCands = getCachedCandidates(ownerSlice.items[ownerI].clampedMidi, true);
          const altDrone = ownerCands.find(
            (c) => (windowUsedMask & (1 << c.stringIndex)) === 0,
          );
          if (altDrone) {
            const nextOwnerAssigns = ownerState.assignments.slice();
            nextOwnerAssigns[ownerI] = altDrone;
            let nextOwnerMask = 0;
            for (let m = 0; m < nextOwnerAssigns.length; m++) {
              nextOwnerMask |= 1 << nextOwnerAssigns[m].stringIndex;
            }
            chosenStates[ownerT] = {
              ...ownerState,
              assignments: nextOwnerAssigns,
              usedStringMask: nextOwnerMask,
            };
            stringEndBeats[altDrone.stringIndex] = ownerEnd;
            stringOwnerSlice[altDrone.stringIndex] = ownerT;
            stringOwnerItem[altDrone.stringIndex] = ownerI;
            stringEndBeats[curCand.stringIndex] = -1;
            heldMask = (heldMask & ~curBit) | (1 << altDrone.stringIndex);
          }
        }
      }

      if (changed) {
        const refined = refineChordFingers(updatedAssignments);
        let newMask = 0;
        let lowStr = 3 as ViolinStringIndex;
        let highStr = 0 as ViolinStringIndex;
        let strSum = 0;
        let allOpen = true;
        for (let i = 0; i < refined.length; i++) {
          const c = refined[i];
          newMask |= 1 << c.stringIndex;
          if (c.stringIndex < lowStr) lowStr = c.stringIndex;
          if (c.stringIndex > highStr) highStr = c.stringIndex;
          strSum += c.stringIndex;
          if (c.finger !== 0) allOpen = false;
        }
        chosenStates[t] = {
          ...state,
          assignments: refined,
          usedStringMask: newMask,
          lowString: lowStr,
          highString: highStr,
          avgString: strSum / refined.length,
          allOpen,
        };
      }
    }

    const finalState = chosenStates[t];
    for (let i = 0; i < slice.items.length; i++) {
      const s = finalState.assignments[i].stringIndex;
      const endBeat = slice.items[i].note.startBeat + slice.items[i].note.durationBeats;
      if (endBeat >= stringEndBeats[s]) {
        stringEndBeats[s] = endBeat;
        stringOwnerSlice[s] = t;
        stringOwnerItem[s] = i;
      }
    }
  }
}

/**
 * Computes an idiomatic, deterministic violin fingering, hand-position, bowing,
 * slur, articulation, vibrato, and curved-bridge chord-roll plan across G/D/A/E
 * strings and positions 1..7.
 *
 * Returns one `ViolinNotePlan` per input `NoteEvent` in matching order (`noteId === note.id`).
 */
export function planViolinPerformance(
  notes: NoteEvent[],
  options?: ViolinPerformanceOptions,
): ViolinNotePlan[] {
  const totalNotes = notes.length;
  if (totalNotes === 0) return [];

  const tempoBpm =
    options?.tempoBpm !== undefined && Number.isFinite(options.tempoBpm) && options.tempoBpm > 0
      ? options.tempoBpm
      : 100;
  const secPerBeat = 60 / tempoBpm;
  const category = options?.category;
  const posWeight = getPositionPenaltyWeight(category, options?.preferLowerPosition);

  // Sort chronologically while tracking original indices so output matches input 1:1.
  const indexed: IndexedNote[] = new Array(totalNotes);
  for (let i = 0; i < totalNotes; i++) {
    const note = notes[i];
    indexed[i] = {
      note,
      originalIndex: i,
      clampedMidi: Number.isFinite(note.midi)
        ? clamp(Math.round(note.midi), VIOLIN_MIN_MIDI, VIOLIN_MAX_MIDI)
        : 69,
      velNorm: normalizeVelocity01(note.velocity),
      droneStringBias: 0,
    };
  }

  indexed.sort(
    (a, b) =>
      a.note.startBeat - b.note.startBeat ||
      a.clampedMidi - b.clampedMidi ||
      a.originalIndex - b.originalIndex,
  );

  // Cluster simultaneous onsets into time-slices (chords / double stops / single notes).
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

  annotateSustainedDroneBiases(slices);

  // Forward Viterbi dynamic programming over time-slices using pooled cost buffers.
  const numSlices = slices.length;
  const sliceStates: SliceDPState[][] = new Array(numSlices);
  const backpointers: Int32Array[] = new Array(numSlices);
  let prevCosts = new Float64Array(64);
  let currCosts = new Float64Array(64);
  let prevStateCount = 0;

  // Track active sustained notes from earlier slices to prevent drone string collisions.
  const activeSustains: { endBeat: number; stringIndex: ViolinStringIndex }[] = [];

  for (let t = 0; t < numSlices; t++) {
    const slice = slices[t];
    const durSec = slice.maxDurationBeats * secPerBeat;

    let occupiedMask = 0;
    for (let k = activeSustains.length - 1; k >= 0; k--) {
      if (activeSustains[k].endBeat <= slice.startBeat + 0.03) {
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
    const stateCount = states.length;
    if (stateCount > currCosts.length) {
      currCosts = new Float64Array(stateCount * 2);
    }
    const ptrs = new Int32Array(stateCount);

    if (t === 0) {
      for (let s = 0; s < stateCount; s++) {
        const openingBias = (states[s].handPosition - 1) * 0.35;
        currCosts[s] = states[s].unaryCost + openingBias;
        ptrs[s] = -1;
      }
    } else {
      const prevStates = sliceStates[t - 1];
      const prevSlice = slices[t - 1];
      const dtSec = Math.max(0.01, (slice.startBeat - prevSlice.startBeat) * secPerBeat);
      const gapBeats = slice.startBeat - (prevSlice.startBeat + prevSlice.maxDurationBeats);

      for (let s = 0; s < stateCount; s++) {
        const currState = states[s];
        let bestCost = Number.POSITIVE_INFINITY;
        let bestPrev = 0;

        for (let p = 0; p < prevStateCount; p++) {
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

    let minIdx = 0;
    for (let s = 1; s < stateCount; s++) {
      if (currCosts[s] < currCosts[minIdx]) minIdx = s;
    }
    const bestProvisional = states[minIdx];
    const nextSliceStart = t + 1 < numSlices ? slices[t + 1].startBeat : Number.POSITIVE_INFINITY;
    for (let i = 0; i < slice.items.length; i++) {
      const noteEnd = slice.items[i].note.startBeat + slice.items[i].note.durationBeats;
      if (noteEnd > nextSliceStart + 0.04) {
        activeSustains.push({
          endBeat: noteEnd,
          stringIndex: bestProvisional.assignments[i].stringIndex,
        });
      }
    }

    backpointers[t] = ptrs;
    const swap = prevCosts;
    prevCosts = currCosts;
    currCosts = swap;
    prevStateCount = stateCount;
  }

  // Backtrack optimal state sequence
  const chosenStates: SliceDPState[] = new Array(numSlices);
  let bestFinalIdx = 0;
  for (let s = 1; s < prevStateCount; s++) {
    if (prevCosts[s] < prevCosts[bestFinalIdx]) {
      bestFinalIdx = s;
    }
  }
  let cursor = bestFinalIdx;
  for (let t = numSlices - 1; t >= 0; t--) {
    chosenStates[t] = sliceStates[t][cursor];
    cursor = backpointers[t][cursor];
  }

  resolveResidualSustainCollisions(slices, chosenStates);

  // Classify articulations, slurs, and bow directions across the planned trajectory
  const hasScoreMarkings = slices.some(
    (s) =>
      getSliceScoreBowDirection(s) !== undefined ||
      getSliceScoreSlurId(s) !== undefined ||
      getSliceScoreArticulation(s) !== undefined,
  );
  const explicitSource = options?.bowingSource;
  const isAuthoritativeRepo = Boolean(
    options?.sourceRepo && AUTHORITATIVE_BOWING_REPOS.has(options.sourceRepo),
  );
  const bowingTier: ViolinBowingSource = !hasScoreMarkings
    ? 'algorithm'
    : explicitSource === 'authoritative' || (explicitSource === undefined && isAuthoritativeRepo)
      ? 'score'
      : 'repaired';

  const baseTs: TimeSignature = options?.timeSignature ?? { numerator: 4, denominator: 4 };
  const pickupBeats = options?.pickupBeats && options.pickupBeats > 0 ? options.pickupBeats : 0;

  const articulations: ViolinArticulation[] = new Array(numSlices);
  for (let t = 0; t < numSlices; t++) {
    articulations[t] = classifySliceArticulation(
      slices,
      t,
      secPerBeat,
      category,
      hasScoreMarkings,
    );
  }

  const bowingPlan = planBowingAndSlurs(slices, chosenStates, articulations, category, secPerBeat, {
    baseTs,
    timeSignatureChanges: options?.timeSignatureChanges,
    pickupBeats,
    tier: bowingTier,
  });

  // Assemble per-note ViolinNotePlan output aligned 1:1 with input notes
  const result: ViolinNotePlan[] = new Array(totalNotes);

  for (let t = 0; t < numSlices; t++) {
    const slice = slices[t];
    const state = chosenStates[t];
    const articulation = articulations[t];
    const bowDirection = bowingPlan.bowDirections[t];
    const slurGroupId = bowingPlan.slurGroupIds[t];
    const bowStrokeId = bowingPlan.bowStrokeIds[t];
    const bowStrokeStartBeat = bowingPlan.bowStrokeStartBeats[t];
    const bowStrokeEndBeat = bowingPlan.bowStrokeEndBeats[t];
    const bowStrokeType = bowingPlan.bowStrokeTypes[t];
    const bowRetakeBefore = bowingPlan.bowRetakeBefore[t];
    const bowingSource = bowingPlan.bowingSources[t];
    const chordSize = slice.items.length;
    const isDoubleStop = chordSize >= 2;
    const nextStartBeat = t + 1 < numSlices ? slices[t + 1].startBeat : null;
    const rollOffsetsMs = computeSliceChordRollOffsetsMs(
      slice,
      state.assignments,
      nextStartBeat,
      secPerBeat,
    );

    for (let i = 0; i < chordSize; i++) {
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
        bowStrokeId,
        bowStrokeStartBeat,
        bowStrokeEndBeat,
        bowStrokeType,
        bowRetakeBefore,
        bowingSource,
        vibratoDepth,
        isDoubleStop,
        chordSize,
        chordRollOffsetMs: rollOffsetsMs[i],
      };
      if (slurGroupId !== undefined) {
        plan.slurGroupId = slurGroupId;
      }

      result[item.originalIndex] = plan;
    }
  }

  return result;
}
