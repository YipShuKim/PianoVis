import type {
  DynamicEvent,
  FingerNumber,
  Hand,
  NoteEvent,
  SongDefinition,
  VisualizerSettings,
} from '../../types/piano';
import {
  BROKEN_CHORD_MAX_SPAN_SEMITONES,
  BROKEN_CHORD_MAX_SPREAD_BEATS,
  BROKEN_CHORD_MAX_STEP_BEATS,
  MAX_HAND_SPAN_SEMITONES,
  ROLLED_CHORD_MAX_END_DIFF_BEATS,
  ROLLED_CHORD_MAX_SPREAD_BEATS,
  ROLLED_CHORD_MAX_STEP_BEATS,
  ROLLED_CHORD_MIN_OVERLAP_BEATS,
} from '../../utils/handReach';
import { KEY_RANGE, WHITE_KEY_PITCH } from '../../utils/musicTheory';
import { TrajectoryPlanner } from './TrajectoryPlanner';
import { buildTwoHandPosesForSong, separateInnerVoices } from './handAssignment';
import {
  ACTIVE_MAX_SPLAY_RAD,
  FINGER_SPREAD_X,
  MAX_PALM_SPREAD_X,
  REACH_MAX,
  REACH_MIN,
  getCachedKeySpecPure,
} from './handConstants';
import {
  clampNumber,
  makeZeroHandChains,
  smoothstepNumber,
  solveWorldChainsFromCorridor,
  verifyTwoHandPoseIK,
} from './handIK';
import type {
  ClosedLoopIKFeedback,
  Contact,
  FingeringProblem,
  FingeringSolution,
  HandAssignmentResult,
  HandCorridorBox,
  HandPose,
  IKDefectReport,
  PlannedNote,
  PoseSegment,
  TwoHandTrajectoryPlan,
  Vec3Like,
} from './handTypes';

export type { FingeringProblem, FingeringSolution };

const BEAT_EPS = 1e-6;
const DEFAULT_PLAN_BPM = 120;
const MAX_RESOLVE_ITERS = 4;
const LOCAL_WINDOW_BEATS = 8;
const INV_WHITE_KEY_PITCH = 1 / WHITE_KEY_PITCH;

const safeBpm = (bpm: unknown): number =>
  typeof bpm === 'number' && Number.isFinite(bpm) && bpm > 0 ? bpm : DEFAULT_PLAN_BPM;

const POPCOUNT64 = new Uint8Array(64);
for (let m = 0; m < 64; m++) {
  let c = 0;
  for (let v = m; v; v >>= 1) c += v & 1;
  POPCOUNT64[m] = c;
}

const _MIDI_KEY_X = new Float64Array(128);
const _MIDI_IS_BLACK = new Uint8Array(128);
for (let m = 0; m < 128; m++) {
  const spec = getCachedKeySpecPure(m);
  _MIDI_KEY_X[m] = spec.x;
  _MIDI_IS_BLACK[m] = spec.isBlack ? 1 : 0;
}
const midiKeyX = (midi: number): number =>
  midi >= 0 && midi < 128 ? _MIDI_KEY_X[midi] : getCachedKeySpecPure(midi).x;
const midiIsBlack = (midi: number): number =>
  midi >= 0 && midi < 128 ? _MIDI_IS_BLACK[midi] : getCachedKeySpecPure(midi).isBlack ? 1 : 0;

function buildFingeringTables(hand: Hand): { lists: FingerNumber[][][]; masks: Uint8Array[] } {
  const lists: FingerNumber[][][] = Array.from({ length: 6 }, () => []);
  for (let mask = 1; mask < 32; mask++) {
    const fs: FingerNumber[] = [];
    for (let f = 1; f <= 5; f++) if (mask & (1 << (f - 1))) fs.push(f as FingerNumber);
    if (hand === 'left') fs.reverse();
    lists[fs.length].push(fs);
  }
  const masks = lists.map((list) =>
    Uint8Array.from(list, (fs) => fs.reduce((bits, f) => bits | (1 << f), 0)),
  );
  return { lists, masks };
}

const _leftTables = buildFingeringTables('left');
const _rightTables = buildFingeringTables('right');
const FINGERINGS = { left: _leftTables.lists, right: _rightTables.lists };
const FINGERINGS_MASK = { left: _leftTables.masks, right: _rightTables.masks };
const TAN_ACTIVE_MAX_SPLAY = Float64Array.from([0, 1, 2, 3, 4, 5], (f) =>
  f ? Math.tan(ACTIVE_MAX_SPLAY_RAD[f as FingerNumber]) : 0,
);

const _reachDiffMax = new Float64Array(36);
const _reachDiffMin = new Float64Array(36);
const _fingerOrderSign = new Int8Array(36);
for (let fj = 1; fj <= 5; fj++) {
  for (let fk = 1; fk <= 5; fk++) {
    const idx = fj * 6 + fk;
    _reachDiffMax[idx] = (REACH_MAX[fj] - REACH_MIN[fk]) * MAX_PALM_SPREAD_X;
    _reachDiffMin[idx] = (REACH_MIN[fj] - REACH_MAX[fk]) * MAX_PALM_SPREAD_X;
    _fingerOrderSign[idx] = fj > fk ? 1 : fj < fk ? -1 : 0;
  }
}

type PlanSongLike = Pick<SongDefinition, 'bpm' | 'pedalEvents'> & { notes?: readonly NoteEvent[] };
const concertFingeringCache = new WeakMap<readonly NoteEvent[], boolean>();

/**
 * Detect virtuoso rapid wide-leap bell-pattern repertoire from musical note structure
 * (high density of rapid >=12-semitone leaps and alternating octave+ bell figures).
 */
export function hasConcertFingering(song?: { notes?: readonly NoteEvent[] }): boolean {
  const notes = song?.notes;
  if (!notes || notes.length < 400) return false;
  const cached = concertFingeringCache.get(notes);
  if (cached !== undefined) return cached;
  let rhSteps = 0;
  let leap12 = 0;
  let bellAlt12 = 0;
  let prev1: NoteEvent | null = null;
  let prev2: NoteEvent | null = null;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    if (n.hand !== 'right') continue;
    if (prev1) {
      const dt = n.startBeat - prev1.startBeat;
      if (dt > 0.005) {
        rhSteps++;
        if (dt <= 0.35 && Math.abs(n.midi - prev1.midi) >= 12) {
          leap12++;
          if (prev2 && n.midi === prev2.midi) bellAlt12++;
        }
      }
    }
    prev2 = prev1;
    prev1 = n;
  }
  const result = rhSteps >= 100 && leap12 >= rhSteps * 0.3 && bellAlt12 >= 180;
  concertFingeringCache.set(notes, result);
  return result;
}

const inRange = (v: number, lo: number, hi: number): boolean => v >= lo && v <= hi;
const maxReleaseOf = (notes: readonly Contact[]): number => {
  let end = -Infinity;
  for (let i = 0; i < notes.length; i++) if (notes[i].release > end) end = notes[i].release;
  return end;
};
const findContactIdx = (notes: readonly Contact[], id: string): number => {
  for (let i = 0; i < notes.length; i++) if (notes[i].id === id) return i;
  return -1;
};
const findContact = (notes: readonly Contact[], id: string): Contact | undefined => {
  const idx = findContactIdx(notes, id);
  return idx >= 0 ? notes[idx] : undefined;
};
const allNotesExceptIn = (notes: readonly Contact[], skip: Contact, target: readonly Contact[]): boolean =>
  notes.every((n) => n === skip || findContactIdx(target, n.id) >= 0);
const hasPedalCoveringRange = (
  pedalEvents: SongDefinition['pedalEvents'] | undefined,
  startBeat: number,
  endBeat: number,
): boolean => !!pedalEvents?.some((p) => p.startBeat <= startBeat && p.endBeat >= endBeat);
const betweenMidi = (p: number, a: number, b: number): boolean => Number.isFinite(p) && (p - a) * (p - b) < 0;

function measureNotesTiming(notes: readonly Contact[], beat: number) {
  let minStart = Infinity;
  let maxStart = -Infinity;
  let minEnd = Infinity;
  let maxEnd = -Infinity;
  let freshCount = 0;
  for (const n of notes) {
    if (n.startBeat < minStart) minStart = n.startBeat;
    if (n.startBeat > maxStart) maxStart = n.startBeat;
    const e = n.startBeat + n.durationBeats;
    if (e < minEnd) minEnd = e;
    if (e > maxEnd) maxEnd = e;
    if (Math.abs(n.startBeat - beat) < BEAT_EPS) freshCount++;
  }
  return { minStart, maxStart, minEnd, maxEnd, freshCount };
}

// ---------------------------------------------------------------------------
// General Musical Pattern & Phrase Fingering Hints
// ---------------------------------------------------------------------------

function markChromaticVoice(poses: HandPose[], bpm: number, hints: Map<string, FingerNumber>): void {
  const fastLimit = 0.18 * safeBpm(bpm);
  for (let i = 0; i < poses.length; i++) {
    const pNotes = poses[i].notes;
    if (pNotes[pNotes.length - 1].startBeat !== poses[i].beat) continue;
    let end = i;
    let chords = pNotes.length === 3 ? 1 : 0;
    while (end + 1 < poses.length) {
      const dt = poses[end + 1].beat - poses[end].beat;
      if (dt * 60 > fastLimit || dt > 0.28) break;
      const topCur = poses[end].notes[poses[end].notes.length - 1];
      const topNext = poses[end + 1].notes[poses[end + 1].notes.length - 1];
      if (topNext.startBeat !== poses[end + 1].beat || Math.abs(topNext.midi - topCur.midi) !== 1) break;
      if (poses[end + 1].notes.length === 3) chords++;
      end++;
    }
    if (end - i >= 6 && chords >= 2) {
      for (let k = i; k <= end; k++) {
        const ns = poses[k].notes;
        const top = ns[ns.length - 1];
        const lowerWhite = top.midi > KEY_RANGE.MIN_MIDI && !midiIsBlack(top.midi - 1);
        hints.set(top.id, midiIsBlack(top.midi) ? 3 : lowerWhite ? 5 : 4);
        if (ns.length === 3) {
          hints.set(ns[0].id, 1);
          hints.set(ns[1].id, 2);
        }
      }
    }
    i = end;
  }
}

function markPositionChanges(
  poses: HandPose[],
  attacks: Contact[],
  sign: number,
  fast: (i: number) => boolean,
  suggest: (i: number, digits: FingerNumber[]) => void,
  hints: Map<string, FingerNumber>,
): void {
  const pitch = (i: number) => attacks[i]?.midi ?? Number.NaN;
  const step = (i: number) => pitch(i + 1) - pitch(i);
  const delta = (i: number) => sign * step(i);
  const rapidGroup = (i: number, count: number) => {
    for (let j = i; j < i + count - 1; j++) if (!fast(j) || !attacks[j + 1]) return false;
    return true;
  };
  for (let i = 0; i < poses.length; i++) {
    const n = attacks[i];
    if (!n) continue;
    const next = poses[i + 1];
    if (
      sign < 0 && next && next.beat - poses[i].beat <= 1 && next.notes.length >= 2 &&
      next.notes[0].midi - n.midi >= 7 && next.notes.every((x) => x.startBeat === next.beat)
    ) {
      hints.set(n.id, n.finger === 3 ? 3 : 5);
      if (next.notes.length === 3 && next.notes[2].midi - next.notes[0].midi <= 7) {
        hints.set(next.notes[0].id, 3);
        hints.set(next.notes[1].id, 2);
        hints.set(next.notes[2].id, 1);
      }
    }
    const a = delta(i);
    const b = delta(i + 1);
    const c = delta(i + 2);
    if (a === -1 && b === 1 && c === -1 && delta(i + 3) === 1 && delta(i + 4) <= -5 && poses[i + 5].beat - poses[i].beat <= 1.3) {
      suggest(i, [4, 3, 4, 3, 4, 1]); i += 5; continue;
    }
    if (sign > 0 && inRange(a, 2, 4) && inRange(b, 1, 5) && fast(i) && fast(i + 1) && poses[i + 3]?.notes.length >= 2 && attacks[i + 2].durationBeats > 0.4 && poses[i + 3].beat - poses[i + 2].beat <= 0.5) {
      suggest(i, [2, 3, 1]); i += 2; continue;
    }
    if (!rapidGroup(i, 4)) continue;
    if (a === -5 && inRange(b, -4, -3) && c === -2 && delta(i + 3) === -1 && rapidGroup(i, 5) && poses[i + 5]?.notes.length === 2) {
      suggest(i, [5, 2, 1, 5, 4]); i += 4; continue;
    }
    if (inRange(a, 1, 2) && a === -b && c >= 5 && delta(i + 3) <= -5 && delta(i + 4) > 0 && delta(i + 4) === -delta(i + 5) && pitch(i + 7) === pitch(i + 3) && rapidGroup(i, 8)) {
      suggest(i, [1, 3, 2, 5]); i += 3; continue;
    }
    if (sign < 0 && rapidGroup(i, 6) && a <= -7 && b <= -3 && c <= -3 && delta(i + 3) === -c && delta(i + 4) === -b) {
      suggest(i, [5, a < -12 ? 4 : 3, 2, 1, 2, 3]); i += 5; continue;
    }
    if (inRange(a, 6, 9) && a + b === 12 && inRange(c, 3, 5) && (!fast(i + 3) || step(i + 3) === -step(i + 2))) {
      const octF: FingerNumber = c <= 4 ? 4 : 3;
      suggest(i, [1, 2, octF, 5]);
      if (i >= 3 && rapidGroup(i - 3, 4) && pitch(i - 2) === pitch(i) && delta(i - 3) === b && delta(i - 2) === c) suggest(i - 3, [2, octF, 5]);
      i += 3; continue;
    }
    if (i > 0 && inRange(a, -5, -3) && a + b === -12 && inRange(c, 3, 5) && step(i - 1) === -step(i + 2) && fast(i - 1)) {
      const octF: FingerNumber = c <= 4 ? 4 : 3;
      suggest(i, [octF, 2, 1, 5]);
      if (rapidGroup(i + 3, 3) && pitch(i + 4) === pitch(i + 2) && delta(i + 4) === a) suggest(i + 4, [octF, 2]);
      i += 3; continue;
    }
    if (rapidGroup(i, 6) && pitch(i + 1) === pitch(i + 4) && pitch(i + 2) === pitch(i + 5) && a <= -5 && inRange(b, 2, 5) && a + b < 0 && c <= -6 && delta(i + 3) > 0) {
      suggest(i, [5, 2, 4, 1, 2, 3]); i += 5; continue;
    }
    if (rapidGroup(i, 7) && inRange(a, 1, 2) && inRange(b, 1, 2) && inRange(c, 1, 2) && pitch(i + 4) === pitch(i + 1) && pitch(i + 5) === pitch(i + 2) && pitch(i + 6) === pitch(i + 3)) {
      const ascInto = delta(i - 1) > 0 && delta(i - 2) > 0 && delta(i - 3) > 0;
      suggest(i, [delta(i - 1) < 0 || ascInto ? 4 : 3, 1, 2, 3]); i += 3; continue;
    }
    if (a === 1 && b === -1 && c === 2 && rapidGroup(i, 7) && delta(i + 3) === 1 && delta(i + 4) === 1 && delta(i + 5) === -1) {
      suggest(i, midiIsBlack(n.midi) ? [3, 1, 2, 3] : midiIsBlack(pitch(i + 1)) ? [2, 3, 1, 2] : [1, 2, 1, 3]); i += 3; continue;
    }
    if (a === -1 && inRange(b, -4, -2) && inRange(c, -4, -3) && rapidGroup(i, 6) && delta(i + 3) === 1 && delta(i + 4) === -1) {
      suggest(i, [4, 3, 2, 1, 4, 3]); i += 5; continue;
    }
    if (a === 1 && inRange(b, 2, 4) && inRange(c, 3, 4) && rapidGroup(i, 6) && delta(i + 3) === -1 && delta(i + 4) === 1) {
      suggest(i, [delta(i - 1) === -1 ? 3 : 2, 1, 2, 4]); i += 3;
    }
  }
}

function phraseFingers(poses: HandPose[], attackIndex: number[], sign: number, bpm: number, wholePart: boolean): Map<string, FingerNumber> {
  const effBpm = safeBpm(bpm);
  const hints = new Map<string, FingerNumber>();
  const attacks = poses.map((p, i) => p.notes[attackIndex[i]]);
  // Keep a five-finger position for a whole slow, single-voice white-key
  // part. An isolated correction window cannot establish that position.
  if (wholePart && poses.length >= 8 && poses.every((p, i) => p.notes.length === 1 && attacks[i] &&
      !midiIsBlack(attacks[i].midi) && (!i || p.beat - poses[i - 1].beat >= 0.49))) {
    let low = Infinity, high = -Infinity;
    for (const n of attacks) { low = Math.min(low, n.midi); high = Math.max(high, n.midi); }
    const keyOffset = (midi: number) => Math.round((midiKeyX(midi) - midiKeyX(low)) * INV_WHITE_KEY_PITCH);
    // An occasional upper octave in an otherwise fixed position takes
    // the little finger; it need not move the rest of the phrase.
    const octaveTurns = sign === 1 && keyOffset(high) === 7 && attacks.every((n, i) =>
      keyOffset(n.midi) <= 4 || (n.midi === high && attacks[i - 1]?.midi === low && attacks[i + 1]?.midi === low));
    if (keyOffset(high) === 4 || octaveTurns) {
      for (const n of attacks) hints.set(n.id, (sign === 1 ? Math.min(5, 1 + keyOffset(n.midi)) : 5 - keyOffset(n.midi)) as FingerNumber);
      return hints;
    }
    // A detached broken triad can start in a fresh position after a rest.
    for (let i = 0; sign < 0 && i + 2 < poses.length; i++) {
      if ((i && poses[i].beat - poses[i - 1].beat < 1) ||
          (poses[i + 3] && poses[i + 3].beat - poses[i + 2].beat < 1) ||
          poses[i + 2].beat - poses[i].beat !== 1) continue;
      const a = keyOffset(attacks[i].midi), b = keyOffset(attacks[i + 1].midi), c = keyOffset(attacks[i + 2].midi);
      if ((c - a === 4 && b - a === 2) || (c - a === 5 && inRange(b - a, 2, 3))) {
        hints.set(attacks[i].id, 5);
        hints.set(attacks[i + 1].id, b - a === 2 ? 3 : 2);
        hints.set(attacks[i + 2].id, 1);
      }
    }
  }
  const pitch = (i: number) => attacks[i]?.midi ?? Number.NaN;
  const step = (i: number) => pitch(i + 1) - pitch(i);
  const rapid = (i: number) => i + 1 < poses.length && (poses[i + 1].beat - poses[i].beat) * 60 <= 0.18 * effBpm;
  // Measured triplets may be a little slower than a rapid trill.
  const repeatStep = (i: number) => {
    const dt = poses[i + 1].beat - poses[i].beat;
    return rapid(i) || (Math.abs(dt * 3 - 1) < 0.001 && dt * 60 <= 0.22 * effBpm);
  };
  const fast = (i: number) => rapid(i) && poses[i + 1].beat - poses[i].beat <= 0.28;
  const suggest = (i: number, digits: FingerNumber[]) => {
    for (let j = 0; j < digits.length; j++) hints.set(attacks[i + j]!.id, digits[j]);
  };

  for (let i = 0; i < poses.length; i++) {
    const n = attacks[i];
    if (!n) continue;
    const s0 = step(i);

    if (Math.abs(s0) >= 7 && s0 === -step(i + 1) && poses[i].notes.length === 1 && poses[i + 1].notes.length === 1 && poses[i + 2].beat - poses[i].beat <= 1.05) {
      const inFive = Math.abs(s0) < 9 && (betweenMidi(pitch(i - 1), pitch(i), pitch(i + 1)) || betweenMidi(pitch(i + 3), pitch(i), pitch(i + 1)));
      const edgeF: FingerNumber = Math.abs(s0) < 8 && !inFive ? 2 : 1;
      if (i > 0 && step(i - 1) * s0 > 0 && rapid(i - 1) && hints.get(attacks[i - 1]!.id) === 5) {
        if (s0 * sign > 0) {
          hints.set(attacks[i + 1]!.id, 5);
          hints.set(attacks[i + 2]!.id, edgeF);
        }
      } else {
        suggest(i, s0 * sign > 0 ? [edgeF, 5, edgeF] : [5, edgeF, 5]);
      }
    }

    // LH Alberti bass (low - high - mid - high, span 5..12).
    if (
      sign < 0 && i + 3 < poses.length &&
      poses[i].notes.length === 1 && poses[i + 1].notes.length === 1 && poses[i + 2].notes.length === 1 && poses[i + 3].notes.length === 1 &&
      attacks[i + 1] && attacks[i + 2] && attacks[i + 3] &&
      poses[i + 1].beat - poses[i].beat <= 0.55 && poses[i + 2].beat - poses[i + 1].beat <= 0.55 && poses[i + 3].beat - poses[i + 2].beat <= 0.55 &&
      pitch(i + 1) === pitch(i + 3) && pitch(i) < pitch(i + 2) && pitch(i + 2) < pitch(i + 1) && inRange(pitch(i + 1) - pitch(i), 5, 12)
    ) {
      const p1 = pitch(i + 1);
      const p2 = pitch(i + 2);
      const p4 = i + 4 < poses.length ? pitch(i + 4) : Number.NaN;
      const p1Blk = midiIsBlack(p1) !== 0;
      const upperGap = p1 - p2;
      const avoidEndBlkThumb =
        p1Blk && Number.isFinite(p4) &&
        ((upperGap <= 5 && Math.abs(p4 - p1) <= 5 && (!midiIsBlack(p2) || !midiIsBlack(p4))) ||
          (!rapid(i) && !midiIsBlack(p4) && Math.abs(p4 - p1) <= 3));
      const fTop1: FingerNumber = p1Blk && p1 - pitch(i) <= 5 ? 2 : 1;
      const fMid: FingerNumber = fTop1 === 2 ? (upperGap <= 2 ? 3 : 4) :
        upperGap <= 2 || (p2 - pitch(i) === 5 && upperGap <= 4) ? 2 : 3;
      suggest(i, [5, fTop1, fMid, avoidEndBlkThumb ? 2 : 1]);
      i += 3; continue;
    }

    // Fast repeated-note finger rotation.
    if (s0 === 0 && repeatStep(i)) {
      let end = i + 1;
      while (step(end) === 0 && repeatStep(end)) end++;
      const count = end - i + 1;
      if (count >= 3) {
        const grouped = poses[i].notes.length > 1 || (step(i - 1) === 0 && poses[i].beat - poses[i - 1].beat <= 0.55) || (step(end) === 0 && poses[end + 1].beat - poses[end].beat <= 0.55);
        const nearWhite = (pi: number) => pi >= 0 && pi < poses.length && poses[pi].notes.some((x) => !midiIsBlack(x.midi) && Math.abs(x.midi - n.midi) <= 4);
        // A multiple of twelve alone cannot distinguish three from four.
        const fourPerBeat = count % 4 === 0 && Math.abs(poses[i + 1].beat - poses[i].beat - 0.25) < 0.001;
        const rot: FingerNumber[] = midiIsBlack(n.midi) && (nearWhite(i - 1) || nearWhite(end + 1)) ? [4, 3, 2] : count % 3 === 0 && !grouped && !fourPerBeat ? [3, 2, 1] : [4, 3, 2, 1];
        for (let k = i, idx = 0; k <= end; k++, idx = (idx + 1) % rot.length) {
          if (rot[idx] === 1 && poses[k].notes.some((x) => (n.midi - x.midi) * sign > 0)) idx = 0;
          hints.set(attacks[k].id, rot[idx]);
        }
        i = end; continue;
      }
    }

    if (!fast(i)) continue;
    if (sign === 1 && pitch(i) - pitch(i + 2) === 1 && pitch(i + 2) - pitch(i + 4) === 1) {
      let end = i;
      while (fast(end) && inRange(step(end), -12, -3) && (end === i || (fast(end - 1) && pitch(end - 2) - pitch(end) === 1))) end += 2;
      if (end - i >= 6) {
        let outer: FingerNumber = 5;
        for (let k = i; k < end; k += 2) {
          const span = -step(k);
          if (pitch(k + 1) === pitch(k - 1) && span >= 7) outer = 5;
          suggest(k, [outer, span >= 8 || (span >= 6 && pitch(k + 1) < pitch(k - 1)) ? 1 : 2]);
          outer = outer === 5 ? 4 : outer === 4 && -step(k + 2) <= 3 ? 3 : 5;
        }
        i = end - 1; continue;
      }
    }

    const dir = Math.sign(s0);
    if (!dir || !fast(i + 1)) continue;
    const outward = dir * sign > 0;
    const g0 = dir * s0;
    const g1 = dir * step(i + 1);
    if (g0 >= 3 && g1 >= 3 && Math.abs(g0 + g1 - 12) <= 1 && (step(i - 1) === 0 || step(i + 2) === 0 || g0 + g1 === 12)) {
      const thumbPos = outward ? i : i + 2;
      const thumbMidi = attacks[thumbPos]!.midi;
      const contPastBlk = !outward && midiIsBlack(thumbMidi) !== 0 && !!poses[thumbPos + 1]?.notes.some((q) => !midiIsBlack(q.midi) && Math.abs(q.midi - thumbMidi) <= 4 && (q.midi - thumbMidi) * dir > 0);
      const mid: FingerNumber = (outward ? g0 : g1) >= 6 ? 3 : 2;
      suggest(i, outward ? [1, mid, 5] : [5, mid, contPastBlk ? 2 : 1]);
      i++; continue;
    }

    if (i + 3 >= poses.length || !fast(i + 2)) continue;
    const g2 = dir * step(i + 2);
    if (inRange(g0 + g1 + g2, 12, 24) && inRange(g0, 3, 9) && inRange(g1, 3, 9) && inRange(g2, 3, 9)) {
      const [f0, f1, f2, f3] = [attacks[i]?.finger, attacks[i + 1]?.finger, attacks[i + 2]?.finger, attacks[i + 3]?.finger];
      if (outward) suggest(i, f0 === 1 && f1 === 2 && (f2 === 3 || f2 === 4) && f3 === 5 ? [f0, f1, f2, f3] : [1, 2, g2 <= 3 ? 4 : 3, 5]);
      else suggest(i, f0 === 5 && (f1 === 3 || f1 === 4) && f2 === 2 && f3 === 1 ? [f0, f1, f2, f3] : [5, g0 <= 3 ? 4 : 3, 2, 1]);
      i += 3; continue;
    }
    // A turn reached mid-scale must leave room for the preceding steps.
    if (
      i + 7 < poses.length && inRange(g0, 1, 4) && inRange(g1, 1, 4) && inRange(g2, 1, 4) && inRange(dir * step(i + 3), 1, 4) &&
      !(i > 0 && fast(i - 1) && inRange(dir * step(i - 1), 1, 2) && g0 <= 2 && g1 <= 2 && g2 <= 2) &&
      pitch(i + 5) === pitch(i + 3) && pitch(i + 6) === pitch(i + 2) && pitch(i + 7) === pitch(i + 1) &&
      fast(i + 3) && fast(i + 4) && fast(i + 5) && fast(i + 6) && dir * (pitch(i + 4) - n.midi) <= 10 &&
      !midiIsBlack(attacks[outward ? i : i + 4]!.midi)
    ) {
      suggest(i, outward ? [1, 2, 3, 4, 5, 4, 3, 2] : [5, 4, 3, 2, 1, 2, 3, 4]);
      if (i + 9 === poses.length && Math.abs(step(i + 7)) <= 5) suggest(i + 8, [step(i + 7) * sign > 0 ? 5 : 1]);
      i += 7;
    }
  }
  if (sign === 1) markChromaticVoice(poses, effBpm, hints);
  markPositionChanges(poses, attacks, sign, fast, suggest, hints);
  // Keep the thumb free when a stepwise line adds a second held key
  // before landing on the inner edge of a wide chord.
  for (let i = 0; i + 2 < poses.length; i++) {
    const a = attacks[i], b = attacks[i + 1], chord = poses[i + 2];
    if (!a || !b || poses[i].notes.length !== 1 || poses[i + 1].notes.length !== 2 ||
        findContactIdx(poses[i + 1].notes, a.id) < 0 || chord.notes.length < 2 ||
        chord.beat - poses[i].beat > 1 || chord.notes.some(n => n.startBeat !== chord.beat)) continue;
    const lo = chord.notes[0], hi = chord.notes[chord.notes.length - 1], inside = sign === 1 ? lo : hi;
    if (hi.midi - lo.midi >= 7 && inRange((a.midi - b.midi) * sign, 1, 2) &&
        inRange((b.midi - inside.midi) * sign, 1, 2) && ![a, b, inside].some(n => midiIsBlack(n.midi))) {
      suggest(i, [3, 2]);
    }
  }
  // A five-key figure repeated one white key higher/lower keeps its
  // fingering. When travelling towards the thumb, move the hand over it
  // on the way back to set up the next position.
  if (wholePart && poses.length >= 16 && poses.every((p, i) => p.notes.length === 1 && attacks[i] && !midiIsBlack(pitch(i)))) {
    const keys = attacks.map(n => Math.round((midiKeyX(n.midi) - midiKeyX(pitch(0))) * INV_WHITE_KEY_PITCH));
    for (let i = 0; i + 16 <= keys.length; i += 8) {
      const dir = keys[i + 8] - keys[i];
      if (Math.abs(dir) !== 1) continue;
      const shape = keys.slice(i, i + 8).map(k => (k - keys[i]) * dir);
      if (new Set(shape).size !== 5 || !shape.every((k, j) => k >= 0 && k <= 4 &&
          keys[i + 8 + j] - keys[i + j] === dir && fast(i + j) && (j === 7 || fast(i + 8 + j)))) continue;
      const pivot = shape.lastIndexOf(4);
      const digits = shape.map((k, j) => sign === dir ? k + 1 : 5 - k + Number(j > pivot));
      if (digits.every(d => d <= 5)) {
        suggest(i, digits as FingerNumber[]);
        suggest(i + 8, digits as FingerNumber[]);
      }
    }
  }
  return hints;
}

// ---------------------------------------------------------------------------
// Post-DP Hold Substitution, Interleaved Clearance & Transfers
// ---------------------------------------------------------------------------

export function repositionHolds(poses: HandPose[], other: HandPose[], sign: number, bpm: number): void {
  const effBpm = safeBpm(bpm);
  let cursor = 0;
  for (let i = 0; i < poses.length; i++) {
    const p = poses[i];
    if (p.notes.length < 2) continue;
    let held = p.notes[0];
    for (let k = 1; k < p.notes.length; k++) if (p.notes[k].release > held.release) held = p.notes[k];
    if (held.finger < 3 || held.isCrossover) continue;
    let free = -Infinity;
    for (const n of p.notes) if (n !== held && n.release > free) free = n.release;
    const next = poses[i + 1];
    const end = Math.min(held.release, next?.beat ?? Infinity);
    if (
      !Number.isFinite(free) || !Number.isFinite(held.release) ||
      held.release <= free + BEAT_EPS || end - free <= BEAT_EPS ||
      Math.min(free - p.beat, end - free) < (effBpm * 0.035) / 60 || free <= p.beat + BEAT_EPS ||
      (!!next && next.beat < free + 0.15 && findContactIdx(next.notes, held.id) >= 0)
    ) continue;
    while (cursor < other.length && other[cursor].beat < free) cursor++;
    let gap = Infinity;
    for (let j = Math.max(0, cursor - 1); j < other.length && other[j].beat < end; j++) {
      for (const n of other[j].notes) if (n.release > free && (held.midi - n.midi) * sign >= 0) gap = Math.min(gap, (held.midi - n.midi) * sign);
    }
    if (gap > 6 || (free - p.beat <= ROLLED_CHORD_MAX_STEP_BEATS && end - free < 0.5)) continue;
    const isB = midiIsBlack(held.midi) !== 0;
    // In a compact grip, going directly from pinky to thumb can put
    // the wrist four keys away. Preserve the thumb pivot on octaves.
    const longChange = !isB && held.finger === 5 && gap > 2 && p.notes[p.notes.length - 1].midi - p.notes[0].midi < 12 &&
      Math.abs(p.x - (midiKeyX(held.midi) - sign * FINGER_SPREAD_X[1])) > 4 * WHITE_KEY_PITCH;
    const finger: FingerNumber = longChange ? 3 : isB ? 2 : 1;
    const travel = Math.min(Number.isFinite(p.travel) ? p.travel : 0, (end - free) * 0.5);
    p.travel = end - free >= 0.25 ? Math.min((free - p.beat) * 0.35, (effBpm * 0.07) / 60) : 0;
    poses.splice(++i, 0, { beat: free, notes: [{ ...held, finger }], x: midiKeyX(held.midi) - sign * FINGER_SPREAD_X[finger], spread: 1, blackShift: isB ? -0.18 : 0, travel });
  }
}

export function clearInterleavedChords(poses: HandPose[], other: HandPose[], sign: number, song: PlanSongLike): void {
  let cursor = 0;
  for (let i = 0; i < poses.length; i++) {
    const p = poses[i];
    while (cursor < other.length && other[cursor].beat < p.beat) cursor++;
    const nextP = poses[i + 1];
    // Clear a departing hand before the other strikes a chord in its
    // place. Without pedal coverage only the restruck key can lift early.
    const stop = maxReleaseOf(p.notes);
    if ((!nextP || nextP.beat > stop + 0.06) && stop - p.beat >= 0.16) {
      const beatsPerSec = safeBpm(song.bpm) / 60;
      const lead = Math.min((stop - p.beat) * 0.4, beatsPerSec * 0.17);
      for (let j = cursor; j < other.length && other[j].beat <= stop + 0.16; j++) {
        const q = other[j];
        if (q.beat < stop - 0.051) continue;
        const point = q.beat - lead;
        const arriving = q.notes.filter(m => m.startBeat === q.beat);
        const radius = arriving.length >= 2 && q.beat <= stop + 0.08 ? 2 : 0;
        if (point < p.beat || !p.notes.some(n => n.release > point && arriving.some(m => Math.abs(m.midi - n.midi) <= radius))) continue;
        if (hasPedalCoveringRange(song.pedalEvents, point, stop)) {
          for (const n of p.notes) n.release = Math.min(n.release, point);
        } else if (q.beat > stop) {
          const lift = Math.max(point, q.beat - beatsPerSec * 0.075);
          for (const n of p.notes) if (arriving.some(m => m.midi === n.midi)) n.release = Math.min(n.release, lift);
        }
      }
    }
    if (p.notes.length === 1) {
      const n = p.notes[0];
      const isB = midiIsBlack(n.midi) !== 0;
      if (isB && n.finger === 5) {
        for (let j = Math.max(0, cursor - 1); j <= cursor && j < other.length; j++) {
          const q = other[j];
          const lo = q.notes[0];
          const hi = q.notes[q.notes.length - 1];
          if (q.beat <= p.beat && lo.release > p.beat && hi.release > p.beat && lo.midi < n.midi && hi.midi > n.midi) {
            p.x += sign * WHITE_KEY_PITCH * 0.36;
            p.blackShift = -0.3;
            break;
          }
        }
      }
      if (!nextP || findContactIdx(nextP.notes, n.id) < 0) {
        for (let j = cursor; j < other.length && other[j].beat < n.release; j++) {
          const q = other[j];
          if (q.beat > p.beat + 0.05 && n.release - q.beat <= 0.015 && q.notes.length >= 2 && q.notes[0].midi < n.midi && n.midi < q.notes[q.notes.length - 1].midi) {
            n.release = q.beat - 0.002;
            break;
          }
        }
      }
      if (n.finger === 2 && !isB) {
        for (let j = Math.max(0, cursor - 1); j <= cursor && j < other.length; j++) {
          if (other[j].beat <= p.beat && other[j].notes.some((m) => m.release > p.beat && Math.abs(m.midi - n.midi) <= 2)) {
            p.x = midiKeyX(n.midi) + sign * WHITE_KEY_PITCH * 0.28;
          }
        }
      }
      continue;
    }
    if (nextP && nextP.notes.some((mn) => findContactIdx(p.notes, mn.id) >= 0)) continue;
    const end = maxReleaseOf(p.notes);
    for (let j = cursor; j < other.length && other[j].beat < end; j++) {
      const q = other[j];
      const lo = q.notes[0].midi;
      const hi = q.notes[q.notes.length - 1].midi;
      if (!p.notes.some((n) => n.midi > lo && n.midi < hi)) continue;
      if (q.beat === p.beat && p.notes.every((n) => n.durationBeats <= 0.15)) {
        for (const n of p.notes) n.release = Math.min(n.release, p.beat + n.durationBeats * 0.7);
      } else if (q.beat >= p.beat + 0.12 && end <= q.beat + 0.25 && hi - lo >= 10) {
        for (const n of p.notes) n.release = Math.min(n.release, q.beat - 0.02);
        break;
      }
    }
  }
}

export function planHandOffs(poses: HandPose[], other: HandPose[], sign: number): void {
  let cursor = 0;
  for (let i = 0; i + 1 < poses.length; i++) {
    const pose = poses[i];
    const next = poses[i + 1];
    if ((next.x - pose.x) * sign < 3 * WHITE_KEY_PITCH) continue;
    while (cursor < other.length && other[cursor].beat <= pose.beat) cursor++;
    for (let j = cursor; j < other.length && other[j].beat < next.beat; j++) {
      const arrival = other[j];
      const step = arrival.beat - pose.beat;
      if (step < 0.1 || (pose.x - arrival.x) * sign > 4 * WHITE_KEY_PITCH || Math.abs(maxReleaseOf(pose.notes) - arrival.beat) > 0.061) continue;
      pose.clearBy = arrival.beat;
      pose.travel = Math.min(step * 0.76, pose.travel);
      for (const n of pose.notes) n.release = Math.min(n.release, arrival.beat - pose.travel);
      break;
    }
  }
}

const _tmpHeld: Contact[] = [];
const _tmpShared: Contact[] = [];

export function planTransfers(poses: HandPose[], sign: number, song: PlanSongLike): void {
  const effBpm = safeBpm(song.bpm);
  const baseTravelSec = 0.095;
  const signOverPitch = sign * INV_WHITE_KEY_PITCH;
  const concertFingering = hasConcertFingering(song);
  if (concertFingering) {
    for (let i = 0; i + 1 < poses.length; i++) {
      const pose = poses[i];
      const next = poses[i + 1];
      if (pose.notes.length !== 1 || next.beat - pose.beat > 0.26 || Math.abs(pose.notes[0].midi - next.notes[0].midi) < 7) continue;
      const n = pose.notes[0];
      const x = pose.x * signOverPitch;
      const bias = clampNumber((next.x * signOverPitch - x) * 0.32, -0.75, 0.75);
      const min = n.finger === 1 && midiIsBlack(n.midi) ? -3 : REACH_MIN[n.finger];
      pose.x = sign * WHITE_KEY_PITCH * clampNumber(x + bias, midiKeyX(n.midi) * signOverPitch - REACH_MAX[n.finger], midiKeyX(n.midi) * signOverPitch - min);
    }
  }
  let pedal = 0;
  const pedalEvents = song.pedalEvents ?? [];
  const reattackLiftById = new Set<string>();
  for (let i = 0; i < poses.length - 1; i++) {
    const pose = poses[i];
    const next = poses[i + 1];
    reattackLiftById.clear();
    for (const n of pose.notes) {
      let nextSameBeat = Infinity;
      for (let k = i + 1; k < poses.length && poses[k].beat <= n.startBeat + n.durationBeats + 0.5; k++) {
        const pk = poses[k];
        if (pk.beat > n.startBeat + BEAT_EPS && pk.notes.some((mn) => mn.midi === n.midi && mn.id !== n.id && Math.abs(mn.startBeat - pk.beat) < 1e-4)) {
          nextSameBeat = pk.beat;
          break;
        }
      }
      if (Number.isFinite(nextSameBeat)) {
        reattackLiftById.add(n.id);
        n.release = Math.min(n.release, nextSameBeat - Math.min((0.075 * effBpm) / 60, Math.max(0.05, nextSameBeat - n.startBeat) * 0.38));
      }
    }
    const travelWindow = (next.beat - pose.beat) * 0.85;
    // A wide finger substitution on a held key needs a free wrist.
    // Hand just that last part to the pedal if it covers the entire move.
    if (next.notes.length >= 2 && Math.abs(next.x - pose.x) > WHITE_KEY_PITCH * 3.5 &&
        next.notes.some(m => m.startBeat === next.beat)) {
      for (const n of pose.notes) {
        const index = findContactIdx(next.notes, n.id);
        if (index < 0 || Math.abs(n.finger - next.notes[index].finger) < 3 || (poses[i + 2] && findContactIdx(poses[i + 2].notes, n.id) >= 0)) continue;
        // Keep ordinary dyads held. Only free a thumb that must leap to
        // the new attack just before the old key is struck again.
        if (next.notes.length === 2 && (travelWindow < baseTravelSec * effBpm / 60 ||
            n.finger !== 1 || n.isCrossover || !reattackLiftById.has(n.id) ||
            !next.notes.some(m => m.startBeat === next.beat && !m.isCrossover &&
              m.finger === 1 && Math.abs(m.midi - n.midi) >= 7))) continue;
        const earliestLift = next.beat - Math.min(travelWindow, 0.235 * effBpm / 60);
        if (hasPedalCoveringRange(song.pedalEvents, earliestLift, next.notes[index].release)) {
          // Keep the held key if the remaining chord would need new fingers.
          const grip = next.notes.filter(m => m.id !== n.id);
          if (grip.some(m => m.startBeat !== next.beat) || !isPlayableGrip(grip, sign)) continue;
          if (grip.length >= 3 && grip[grip.length - 1].midi - grip[0].midi >= 8 && !grip.some(m => m.finger === 5)) continue;
          next.notes.splice(index, 1);
          n.release = Math.min(n.release, next.beat);
        }
      }
    }
    const end = maxReleaseOf(pose.notes);
    const gap = next.beat - end;
    while (pedal < pedalEvents.length && pedalEvents[pedal].endBeat < next.beat) pedal++;
    if (gap > BEAT_EPS && gap <= 0.055 && pedalEvents[pedal]?.startBeat <= end) {
      for (const n of pose.notes) if (!reattackLiftById.has(n.id) && n.release >= end - BEAT_EPS) n.release = next.beat;
    }
    const x = next.x * signOverPitch;
    _tmpHeld.length = 0;
    for (const n of pose.notes) {
      if (n.release >= next.beat - BEAT_EPS && next.notes.every((m) => Math.sign(m.midi - n.midi) === Math.sign(m.finger - n.finger) * sign)) {
        _tmpHeld.push(n);
      }
    }
    if (_tmpHeld.length > 0) {
      if (_tmpHeld.length > 1) _tmpHeld.sort((a, b) => Math.abs(midiKeyX(a.midi) * signOverPitch - x) - Math.abs(midiKeyX(b.midi) * signOverPitch - x));
      _tmpShared.length = 0;
      for (const m of next.notes) _tmpShared.push(m);
      _tmpShared.push(_tmpHeld[0]);
      const preferred = x * 0.65 + pose.x * signOverPitch * 0.35;
      for (let step = 0; step <= 6; step++) {
        const scale = Math.min(MAX_PALM_SPREAD_X, next.spread + step * 0.04);
        let lo = -Infinity;
        let hi = Infinity;
        for (const sn of _tmpShared) {
          const kv = midiKeyX(sn.midi) * signOverPitch;
          lo = Math.max(lo, kv - REACH_MAX[sn.finger] * scale);
          hi = Math.min(hi, kv - REACH_MIN[sn.finger] * scale);
        }
        if (lo <= hi) {
          next.spread = scale;
          next.x = clampNumber(preferred, lo, hi) * sign * WHITE_KEY_PITCH;
          break;
        }
        if (scale >= MAX_PALM_SPREAD_X - BEAT_EPS) break;
      }
    }
    const dist = Math.abs(next.x - pose.x) * INV_WHITE_KEY_PITCH;
    pose.travel = Math.min(travelWindow, ((baseTravelSec + Math.min(0.14, dist * 0.012)) * effBpm) / 60);
    // Moving the thumb onto a black key changes palm depth even when
    // horizontal travel is small. Leave time to reach the back of the key.
    const toBlackThumb = next.notes.some(m => m.finger === 1 && midiIsBlack(m.midi) && m.startBeat === next.beat) &&
      !pose.notes.some(n => n.finger === 1 && midiIsBlack(n.midi));
    for (const n of pose.notes) {
      const dest = next.notes.find((m) => m.finger === n.finger);
      if (dest?.midi === n.midi || findContactIdx(next.notes, n.id) >= 0) continue;
      const reach = (midiKeyX(n.midi) * signOverPitch - next.x * signOverPitch) / next.spread;
      const overflow = Math.max(REACH_MIN[n.finger] - reach, reach - REACH_MAX[n.finger]);
      const lift = Math.max(
        dest ? 0.65 : 0,
        overflow > 0.001 ? Math.min(0.92, 0.55 + overflow * 0.25) : 0,
        dist > 1.2 ? 0.72 : 0,
        toBlackThumb ? 0.72 : 0,
        midiIsBlack(n.midi) === 1 && next.blackShift - pose.blackShift > 0.14 ? 0.8 : 0,
      );
      if (lift > 0) {
        const contact = concertFingering && next.beat - pose.beat <= 0.061 ? Math.min((next.beat - pose.beat) / 2, effBpm / 3600) : 0;
        // A pedal taking over a sustained key may start during the wrist move.
        const pedalHold = pedalEvents[pedal];
        const catchBeat = !dest && next.notes.length === 1 && Math.abs(n.midi - next.notes[0].midi) <= 12 &&
          n.startBeat + n.durationBeats > next.beat + BEAT_EPS && n.release === next.beat &&
          pedalHold?.startBeat <= next.beat && pedalHold.endBeat > next.beat
          ? pedalHold.startBeat : -Infinity;
        n.release = Math.min(n.release, Math.max(pose.beat + contact, catchBeat, next.beat - pose.travel * lift));
      }
    }
  }
}

/** Release a settled grip only when one continuous pedal can carry every written tail. */
function relaxPedalledHolds(poses: HandPose[], song: PlanSongLike): void {
  if (!song.pedalEvents?.length) return;
  const beatsPerSec = safeBpm(song.bpm) / 60;
  for (let i = 0; i < poses.length; i++) {
    const pose = poses[i], next = poses[i + 1];
    const notes = pose.notes;
    // A held voice in the next grip still anchors that hand. Never release and
    // resurrect it, or cut a roll before all its notes have arrived.
    if (!notes.some(n => Math.abs(n.startBeat - pose.beat) < BEAT_EPS) ||
        next?.notes.some(n => findContactIdx(notes, n.id) >= 0)) continue;
    const lastAttack = Math.max(...notes.map(n => n.startBeat));
    const writtenEnd = Math.max(...notes.map(n => n.startBeat + n.durationBeats));
    const firstRelease = Math.min(...notes.map(n => n.release));
    const span = notes[notes.length - 1].midi - notes[0].midi;
    const leap = next ? Math.abs(next.x - pose.x) * INV_WHITE_KEY_PITCH : 0;
    const wide = span >= 9;
    const moving = leap >= 4;
    // Nearby single-note legato keeps its tactile connection, even at slow tempi.
    if (next && notes.length === 1 && next.notes.length === 1 && !moving &&
        (notes[0].midi > 53 || Math.abs(next.notes[0].midi - notes[0].midi) <= 4) &&
        (next.beat - writtenEnd) / beatsPerSec < 0.65) continue;
    const availableEnd = Math.min(firstRelease, next?.beat ?? Infinity);
    if ((availableEnd - lastAttack) / beatsPerSec < (moving ? 0.7 : wide ? 0.85 : 1.2)) continue;
    const velocity = Math.max(...notes.map(n => clampNumber(n.velocity, 0, 1)));
    // Seconds preserve an audible-looking, weighted landing across tempo changes.
    // Wide strained grips (9th/10th/octave+ chords) release tension promptly once
    // the sustain pedal catches them, while narrow lyrical holds stay calm.
    const dwellSec = moving
      ? clampNumber(0.32 + 0.14 * velocity + 0.12 / beatsPerSec, 0.38, 0.6)
      : wide
        ? clampNumber(0.36 + 0.14 * velocity + 0.10 / beatsPerSec, 0.44, 0.58)
        : clampNumber(0.66 + 0.16 * velocity + 0.16 / beatsPerSec, 0.78, 0.96);
    const naturalRelease = Math.max(pose.beat, lastAttack + dwellSec * beatsPerSec);
    // Standard per-measure pedal changes lift 0.04–0.16 beats right before the next chord
    // to clear old harmony cleanly; accept that barline breath when the next chord arrives
    // at writtenEnd, while strictly rejecting mid-note lifts (A1) and uncovered final tails.
    const barlineClearance = Math.min(0.16, 0.12 * beatsPerSec);
    const tailThreshold =
      next !== undefined && next.beat <= writtenEnd + BEAT_EPS
        ? writtenEnd - barlineClearance
        : writtenEnd;
    const pedal = song.pedalEvents.find(p => {
      if (p.endBeat < tailThreshold - BEAT_EPS) return false;
      const candidate = Math.max(naturalRelease, p.startBeat + 0.04 * beatsPerSec);
      return candidate <= availableEnd - 0.18 * beatsPerSec &&
        candidate <= p.endBeat - 0.06 * beatsPerSec;
    });
    if (!pedal) continue;
    const release = Math.max(naturalRelease, pedal.startBeat + 0.04 * beatsPerSec);
    const freeSec = next ? (next.beat - release) / beatsPerSec : Infinity;
    const minFreeSec = moving ? clampNumber(0.24 + leap * 0.025, 0.34, 0.6) : (wide ? 0.56 : 0.65);
    if (freeSec < minFreeSec) continue;
    for (const n of notes) n.release = Math.min(n.release, release);
    pose.pedalRelaxed = true;
    if (next && moving) pose.travel = Math.max(pose.travel, (pose.clearBy ?? next.beat) - release);
  }
}

function computePoseBlackShiftScalar(notes: readonly Contact[], fingers: readonly FingerNumber[]): number {
  let anyBlack = false;
  let thumbBlack = false;
  let pinkyBlack = false;
  for (let i = 0; i < notes.length; i++) {
    if (!midiIsBlack(notes[i].midi)) continue;
    anyBlack = true;
    if (fingers[i] === 1) thumbBlack = true;
    else if (fingers[i] === 5) pinkyBlack = true;
  }
  if (!anyBlack) return 0;
  if (thumbBlack) return -0.5;
  if (midiKeyX(notes[notes.length - 1].midi) - midiKeyX(notes[0].midi) >= WHITE_KEY_PITCH * 4.2) return -0.24;
  if (!pinkyBlack && notes.length >= 2) {
    for (let k = 1; k < notes.length; k++) {
      if (midiIsBlack(notes[k - 1].midi) !== midiIsBlack(notes[k].midi) && Math.abs(midiKeyX(notes[k].midi) - midiKeyX(notes[k - 1].midi)) < 0.17 && Math.abs(fingers[k] - fingers[k - 1]) === 1) {
        return -0.04;
      }
    }
  }
  return -0.18;
}

// ---------------------------------------------------------------------------
// Stored-Finger Sanity & Unified Black-Key Discipline Analysis
// ---------------------------------------------------------------------------

function isPlayableGrip(ns: readonly Contact[], sign: number): boolean {
  let hasThumb = false;
  let hasPinky = false;
  for (let k = 0; k < ns.length; k++) {
    if (ns[k].finger === 1) hasThumb = true;
    else if (ns[k].finger === 5) hasPinky = true;
    if (k > 0 && sign * (ns[k].finger - ns[k - 1].finger) <= 0) return false;
  }
  const chordSpan = ns[ns.length - 1].midi - ns[0].midi;
  const spanKeys = (midiKeyX(ns[ns.length - 1].midi) - midiKeyX(ns[0].midi)) * INV_WHITE_KEY_PITCH;
  if (ns.length < 5 && ((spanKeys >= 5.0 && !hasThumb) || (chordSpan >= 10 && (!hasThumb || !hasPinky)))) return false;
  if (ns.length === 2) {
    const loF = Math.min(ns[0].finger, ns[1].finger);
    const hiF = Math.max(ns[0].finger, ns[1].finger);
    if ((inRange(chordSpan, 2, 5) && loF === 1 && hiF === 5) || (inRange(chordSpan, 3, 5) && ((loF === 3 && hiF === 4) || (loF === 4 && hiF === 5))) || (chordSpan >= 5 && loF === 1 && hiF === 2)) {
      return false;
    }
    if (chordSpan <= 4 && ns.some((n) => midiIsBlack(n.midi) && (n.finger === 1 || n.finger === 5))) return false;
  }
  return true;
}

function isStoredFingerLocallySaneAt(poses: readonly HandPose[], attackIndex: readonly number[], sign: 1 | -1, pi: number): boolean {
  const ns = poses[pi].notes;
  if (ns.some((n) => !n.finger || n.finger < 1 || n.finger > 5)) return false;
  const adjSingle = (idx: number) => (idx >= 0 && idx < poses.length && attackIndex[idx] >= 0 ? poses[idx].notes[attackIndex[idx]] : undefined);
  if (ns.length >= 2) {
    if (!isPlayableGrip(ns, sign)) return false;
    const prevS = pi > 0 && poses[pi].beat - poses[pi - 1].beat <= 0.65 ? adjSingle(pi - 1) : undefined;
    if (prevS && prevS.finger >= 2) {
      for (const edge of [ns[sign === 1 ? ns.length - 1 : 0], ns[sign === 1 ? 0 : ns.length - 1]]) {
        const dm = edge.midi - prevS.midi;
        if (edge.finger >= 2 && dm !== 0 && Math.abs(dm) <= 4 && Math.sign(edge.finger - prevS.finger) === -Math.sign(dm) * sign) return false;
      }
    }
    return true;
  }
  const cur = adjSingle(pi);
  if (!cur) return true;
  const fCur = cur.finger;
  const prevS = adjSingle(pi - 1);
  const nextS = adjSingle(pi + 1);
  if (midiIsBlack(cur.midi)) {
    if (fCur === 1) {
      const allBlk = (!prevS || midiIsBlack(prevS.midi) !== 0) && (!nextS || midiIsBlack(nextS.midi) !== 0);
      if (!allBlk || !((prevS && Math.abs(cur.midi - prevS.midi) >= 12) || (nextS && Math.abs(nextS.midi - cur.midi) >= 12))) return false;
    } else if (fCur === 5 && !((prevS && Math.abs(cur.midi - prevS.midi) >= 8) || (nextS && Math.abs(nextS.midi - cur.midi) >= 8))) {
      return false;
    }
  }
  if (pi + 1 < poses.length && poses[pi + 1].notes.length >= 2 && poses[pi + 1].beat - poses[pi].beat <= 0.65) {
    const inner = poses[pi + 1].notes[sign === 1 ? 0 : poses[pi + 1].notes.length - 1];
    const dm = inner.midi - cur.midi;
    if (fCur >= 2 && inner.finger >= 2 && dm !== 0 && Math.abs(dm) <= 4 && Math.sign(inner.finger - fCur) === -Math.sign(dm) * sign) return false;
  }
  if (prevS && inRange(poses[pi].beat - poses[pi - 1].beat, 0.02 + BEAT_EPS, 0.65) && prevS.midi !== cur.midi && inRange(prevS.finger, 1, 5)) {
    if (prevS.finger === fCur) return false;
    const dm = cur.midi - prevS.midi;
    if (Math.sign(fCur - prevS.finger) === -Math.sign(dm) * sign) {
      if (Math.abs(dm) >= 5 ? prevS.finger !== 1 && fCur !== 1 : prevS.finger >= 2 && fCur >= 2 && !(Math.abs(dm) === 1 && midiIsBlack(prevS.midi) !== midiIsBlack(cur.midi))) return false;
    }
  }
  if (nextS && inRange(poses[pi + 1].beat - poses[pi].beat, 0.02 + BEAT_EPS, 0.65) && cur.midi !== nextS.midi && nextS.finger) {
    const dmN = nextS.midi - cur.midi;
    if (fCur === nextS.finger || (Math.abs(dmN) >= 5 && Math.sign(nextS.finger - fCur) === -Math.sign(dmN) * sign && fCur !== 1 && nextS.finger !== 1)) return false;
  }
  return true;
}

const _poseBlackFlags = new Int32Array(14);
const _adjDirP = { minD: 0, maxD: 0, opp10T: false, opp10P: false, opp8T: false, opp8P: false, whiteClose: false };
const _adjDirN = { minD: 0, maxD: 0, opp10T: false, opp10P: false, opp8T: false, opp8P: false, whiteClose: false };

function scanPoseMidiRange(pose: HandPose | undefined) {
  let min = Infinity;
  let max = -Infinity;
  let hasWhite = false;
  if (pose) {
    for (const q of pose.notes) {
      if (q.midi < min) min = q.midi;
      if (q.midi > max) max = q.midi;
      if (!midiIsBlack(q.midi)) hasWhite = true;
    }
  }
  return { min, max, hasWhite };
}

function scanAdjBlackDir(adjNotes: readonly Contact[] | null, nm: number, isRight: boolean, out: typeof _adjDirP): void {
  out.minD = adjNotes ? Infinity : 0;
  out.maxD = 0;
  out.opp10T = false;
  out.opp10P = false;
  out.opp8T = false;
  out.opp8P = false;
  out.whiteClose = false;
  if (!adjNotes) return;
  for (const q of adjNotes) {
    const qm = q.midi;
    const d = Math.abs(qm - nm);
    if (d < out.minD) out.minD = d;
    if (d > out.maxD) out.maxD = d;
    if (!midiIsBlack(qm) && d <= 4) out.whiteClose = true;
    const signedDiff = isRight ? qm - nm : nm - qm;
    if (signedDiff >= 10) out.opp10T = true;
    if (signedDiff <= -10) out.opp10P = true;
    if (signedDiff >= 8) out.opp8T = true;
    if (signedDiff <= -8) out.opp8P = true;
  }
}

function matchWideArpLookahead(
  poses: HandPose[],
  pi: number,
  nm: number,
  dirSign: 1 | -1,
  wantSign: 1 | -1,
  isThumbTurnaround: boolean,
  allowFromPrev: boolean,
  octaveOrHint: boolean,
): boolean {
  if (!allowFromPrev) return false;
  const isRight = dirSign === 1;
  const p1 = poses[pi + 1];
  const p2 = poses[pi + 2];
  if (!p1 || !p2 || p1.notes.length !== 1 || p2.notes.length !== 1 || p1.beat - poses[pi].beat > 0.65 + BEAT_EPS || p2.beat - p1.beat > 0.65 + BEAT_EPS) return false;
  const bM = p1.notes[0].midi;
  const cM = p2.notes[0].midi;
  const g1 = (bM - nm) * dirSign * wantSign;
  const g2 = (cM - bM) * dirSign * wantSign;
  if (!inRange(g1, 2, 9) || !inRange(g2, 2, 9)) return false;
  const p3 = poses[pi + 3];
  const p4 = poses[pi + 4];
  const p5 = poses[pi + 5];
  const edgeMidi = (p: HandPose | undefined) => (p ? p.notes[(wantSign === 1) === isRight ? p.notes.length - 1 : 0].midi : 0);
  const cont2After = (anchorM: number, a: HandPose | undefined, b: HandPose | undefined, prevP: HandPose) =>
    !!a && !!b && a.notes.length === 1 && a.beat - prevP.beat <= 0.65 + BEAT_EPS && b.beat - a.beat <= 0.65 + BEAT_EPS &&
    (a.notes[0].midi - anchorM) * dirSign * wantSign > 0 && (edgeMidi(b) - a.notes[0].midi) * dirSign * wantSign > 0;
  if (g1 + g2 >= 9 && !cont2After(cM, p3, p4, p2) && (octaveOrHint || g1 + g2 >= 11)) return true;
  if (p3 && p3.notes.length === 1 && p3.beat - p2.beat <= 0.65 + BEAT_EPS) {
    const dM = p3.notes[0].midi;
    const g3 = (dM - cM) * dirSign * wantSign;
    if (inRange(g3, 2, 9) && g1 + g2 + g3 >= 11) {
      const contAfterD = cont2After(dM, p4, p5, p3);
      if (!contAfterD || (wantSign === 1 && isThumbTurnaround && !midiIsBlack(p4!.notes[0].midi))) return true;
    }
  }
  return false;
}

function computePoseBlackFlags(
  poses: HandPose[],
  pi: number,
  dirSign: 1 | -1,
  concertFingering: boolean,
  allBlackCtxPose: boolean,
  anyWhite: boolean,
  prevMaxRel: number,
  isBlackBuf: Uint8Array,
  isFreshBuf: Uint8Array,
  hintBuf: Int8Array,
  octaveLink: Uint8Array,
): void {
  const isRight = dirSign === 1;
  _poseBlackFlags.fill(0);
  const pose = poses[pi];
  const notes = pose.notes;
  const nLen = notes.length;
  const prev = pi > 0 ? poses[pi - 1] : undefined;
  const nextPose = pi + 1 < poses.length ? poses[pi + 1] : undefined;
  const pr = scanPoseMidiRange(prev);
  const nr = scanPoseMidiRange(nextPose);
  const nm0 = notes[0].midi;
  const isOuterPeak5 =
    nLen === 1 &&
    (isRight
      ? nm0 >= pr.max && nm0 >= nr.max && (nm0 > pr.max || nm0 > nr.max || (!!prev && pr.min < nm0) || (!!nextPose && nr.min < nm0))
      : nm0 <= pr.min && nm0 <= nr.min && (nm0 < pr.min || nm0 < nr.min || (!!prev && pr.max > nm0) || (!!nextPose && nr.max > nm0)));
  const hasPrevOrNextWhite = pr.hasWhite || nr.hasWhite;
  const hasWhiteCtx5 = anyWhite || hasPrevOrNextWhite;
  _poseBlackFlags[0] = isOuterPeak5 ? 1 : 0;
  _poseBlackFlags[1] = hasWhiteCtx5 ? 1 : 0;
  _poseBlackFlags[2] = hasPrevOrNextWhite ? 1 : 0;
  if (concertFingering || allBlackCtxPose || !hasWhiteCtx5 || !(nLen === 1 || (nLen === 2 && notes[1].midi - notes[0].midi <= 4))) return;

  const prev2 = pi > 1 ? poses[pi - 2] : undefined;
  const prev3 = pi > 2 ? poses[pi - 3] : undefined;
  const prevNotes = prev?.notes ?? null;
  const nextNotes = nextPose?.notes ?? null;
  const prevSpanGE5 = !!prevNotes && prevNotes.length >= 2 && prevNotes[prevNotes.length - 1].midi - prevNotes[0].midi >= 5;
  const nextSpanGE5 = !!nextNotes && nextNotes.length >= 2 && nextNotes[nextNotes.length - 1].midi - nextNotes[0].midi >= 5;
  const hasAnyHeld2 = nLen === 2 && !!prevNotes && (notes[0].startBeat < pose.beat - BEAT_EPS || notes[1].startBeat < pose.beat - BEAT_EPS);

  const canAudit = nLen === 1 || (nLen === 2 && isFreshBuf[0] === 1 && isFreshBuf[1] === 1);
  const isSingleSandwich = nLen === 1 && prev?.notes.length === 1 && nextPose?.notes.length === 1;
  if (canAudit && isSingleSandwich && isFreshBuf[0] === 1) {
    const pm = prev!.notes[0].midi;
    const qm = nextPose!.notes[0].midi;
    const prevD = Math.abs(nm0 - pm);
    const nextD = Math.abs(qm - nm0);
    const prevBlk = midiIsBlack(pm) !== 0;
    const nextBlk = midiIsBlack(qm) !== 0;
    if (!prevBlk || !nextBlk) {
      if (prevD > 0 && nextD > 0) {
        const minD = Math.min(prevD, nextD);
        const maxD = Math.max(prevD, nextD);
        const isThumbApex = isRight ? nm0 < pm && nm0 < qm : nm0 > pm && nm0 > qm;
        if ((maxD <= 6 && minD <= 4) || (maxD <= 5 && minD <= 5 && (pose.beat - prev!.beat > 0.65 || nextPose!.beat - pose.beat > 0.65)) || (!isThumbApex && minD <= 4 && inRange(maxD, 5, 8))) {
          _poseBlackFlags[12] = 1;
        }
      } else if (notes[0].finger && inRange(notes[0].finger, 2, 4) && ((prevD === 0 && inRange(nextD, 1, 5) && !nextBlk) || (nextD === 0 && inRange(prevD, 1, 5) && !prevBlk))) {
        _poseBlackFlags[12] = 1;
      }
      if (prevD < 8 && nextD < 8 && ((pm < nm0 && nm0 < qm) || (pm > nm0 && nm0 > qm))) _poseBlackFlags[13] = 1;
    }
  }

  for (let j = 0; j < nLen; j++) {
    if (!isBlackBuf[j]) continue;
    const n = notes[j];
    const nm = n.midi;
    const bit = 1 << j;
    scanAdjBlackDir(prevNotes, nm, isRight, _adjDirP);
    scanAdjBlackDir(nextNotes, nm, isRight, _adjDirN);

    let auditAnchored = false;
    let prevSameMidi = false;
    let nextWideSameT = false;
    let nextWideSameP = false;
    if (prevNotes && prevSpanGE5) {
      for (const p of prevNotes) {
        if (p.midi === nm) {
          auditAnchored = true;
          if (p.release >= prevMaxRel - 0.05) prevSameMidi = true;
        }
      }
    }
    if (nextNotes) {
      const nTEdge = isRight ? 0 : nextNotes.length - 1;
      const nPEdge = isRight ? nextNotes.length - 1 : 0;
      const nSpan = nextNotes.length >= 2 ? nextNotes[nextNotes.length - 1].midi - nextNotes[0].midi : 0;
      let heldInNext = false;
      for (let nk = 0; nk < nextNotes.length; nk++) {
        const q = nextNotes[nk];
        if (q.id === n.id) heldInNext = true;
        if (nextSpanGE5 && (q.id === n.id || q.midi === nm)) {
          auditAnchored = true;
          if (q.id === n.id || nSpan >= 8 || nextNotes.length >= 4) {
            if (nk === nTEdge) nextWideSameT = true;
            if (nk === nPEdge) nextWideSameP = true;
          }
        }
      }
      if (heldInNext) {
        for (let look = 2; look <= 4 && pi + look < poses.length; look++) {
          const lns = poses[pi + look].notes;
          const lIdx = findContactIdx(lns, n.id);
          if (lIdx < 0) break;
          if (lns.length >= 2 && lns[lns.length - 1].midi - lns[0].midi >= 5) {
            if (lIdx === (isRight ? 0 : lns.length - 1)) nextWideSameT = true;
            if (lIdx === (isRight ? lns.length - 1 : 0)) nextWideSameP = true;
            break;
          }
        }
      }
    }

    if (canAudit && isFreshBuf[j] === 1 && !isSingleSandwich && !auditAnchored && _adjDirP.minD < 8 && _adjDirN.minD < 8 && (anyWhite || _adjDirP.whiteClose || _adjDirN.whiteClose) && (nLen === 2 || (_adjDirP.minD <= 5 && _adjDirN.minD <= 5 && Math.min(_adjDirP.minD, _adjDirN.minD) <= 4))) {
      _poseBlackFlags[12] |= bit;
    }
    if (hasAnyHeld2 || (!!prevNotes && n.startBeat < pose.beat - BEAT_EPS)) continue;

    if (prevSameMidi) _poseBlackFlags[5] |= bit;
    const wideLeap12 = _adjDirP.minD >= 12 || _adjDirN.minD >= 12;
    const wideOpp10T = (_adjDirP.minD >= 5 && _adjDirP.opp10T) || (_adjDirN.minD >= 5 && _adjDirN.opp10T);
    const wideOpp10P = (_adjDirP.minD >= 5 && _adjDirP.opp10P) || (_adjDirN.minD >= 5 && _adjDirN.opp10P);

    let wideArpT = false;
    let wideArpP = false;
    if (nLen === 1) {
      const prevSameInward = !!prev && prev.notes.length === 1 && pose.beat - prev.beat <= 0.65 + BEAT_EPS && (nm - prev.notes[0].midi) * dirSign < 0;
      const isThumbTurn = !!prev && pose.beat - prev.beat <= 0.65 + BEAT_EPS && (isRight ? nm < pr.min : nm > pr.max);
      wideArpT = matchWideArpLookahead(poses, pi, nm, dirSign, 1, isThumbTurn, true, octaveLink[pi] === 1 || hintBuf[j] === 1);
      wideArpP = matchWideArpLookahead(poses, pi, nm, dirSign, -1, false, !prevSameInward, octaveLink[pi] === 1 || hintBuf[j] === 5);
      if (prev && prev2 && prev.notes.length === 1 && prev2.notes.length === 1 && pose.beat - prev.beat <= 0.65 + BEAT_EPS && prev.beat - prev2.beat <= 0.65 + BEAT_EPS) {
        const g1 = (prev.notes[0].midi - prev2.notes[0].midi) * dirSign;
        const g2 = (nm - prev.notes[0].midi) * dirSign;
        if (g1 >= 1 && g2 >= 1 && g1 + g2 >= 9) _poseBlackFlags[9] |= 4;
        if (g1 <= -1 && g2 <= -1 && -(g1 + g2) >= 9) _poseBlackFlags[9] |= 1;
        if (prev3 && prev3.notes.length === 1 && prev2.beat - prev3.beat <= 0.65 + BEAT_EPS) {
          const g0 = (prev2.notes[0].midi - prev3.notes[0].midi) * dirSign;
          if (g0 >= 1 && g1 >= 1 && g2 >= 1 && g0 + g1 + g2 >= 11) _poseBlackFlags[9] |= 8;
          if (g0 <= -1 && g1 <= -1 && g2 <= -1 && -(g0 + g1 + g2) >= 11) _poseBlackFlags[9] |= 2;
        }
      }
    }

    const isConnPair = !!prev && !!nextPose && pose.beat - prev.beat <= 0.65 + BEAT_EPS && nextPose.beat - pose.beat <= 0.65 + BEAT_EPS;
    const isThumbApex = nLen === 1 && isConnPair && (isRight ? nm < pr.min && nm < nr.min : nm > pr.max && nm > nr.max);
    const brokenApexPure = isThumbApex && (_adjDirP.maxD >= 7 || _adjDirN.maxD >= 7 || (_adjDirP.minD >= 6 && _adjDirN.minD >= 6));
    if (isThumbApex && !brokenApexPure && _adjDirP.maxD >= 6) _poseBlackFlags[8] |= bit;
    if (prevNotes && _adjDirP.minD >= 8 && _adjDirP.opp8T) _poseBlackFlags[6] |= bit;
    if (prevNotes && _adjDirP.minD >= 8 && _adjDirP.opp8P) _poseBlackFlags[7] |= bit;

    if (nLen === 1 && isConnPair && prev!.notes.length === 1 && nextPose!.notes.length === 1) {
      const s1 = (nm - prev!.notes[0].midi) * dirSign;
      const s2 = (nextPose!.notes[0].midi - nm) * dirSign;
      if (pose.beat - prev!.beat <= 0.55 + BEAT_EPS && nextPose!.beat - pose.beat <= 0.55 + BEAT_EPS && inRange(s1, 1, 4) && inRange(s2, 1, 4)) {
        _poseBlackFlags[11] |= bit;
      }
      if ((s1 >= 3 && s2 >= 3 && s1 + s2 >= 10) || (s1 <= -3 && s2 <= -6 && -(s1 + s2) >= 10)) _poseBlackFlags[10] |= bit;
    }

    const thumbUnderWide =
      nLen === 1 && !!prev2 && !!prev && !!nextPose && prev2.notes.length === 1 && prev.notes.length === 1 && nextPose.notes.length >= 2 &&
      prev.beat - prev2.beat <= 0.55 + BEAT_EPS && pose.beat - prev.beat <= 0.55 + BEAT_EPS && nextPose.beat - pose.beat <= 0.75 + BEAT_EPS &&
      inRange((prev.notes[0].midi - prev2.notes[0].midi) * dirSign, 1, 5) && inRange((nm - prev.notes[0].midi) * dirSign, 1, 2) &&
      nextPose.notes[nextPose.notes.length - 1].midi - nextPose.notes[0].midi >= 8;

    if (!(wideLeap12 || wideOpp10T || nextWideSameT || wideArpT || brokenApexPure || (nLen === 1 && !!nextNotes && _adjDirN.minD >= 8 && _adjDirN.opp8T && nextNotes.length >= 2) || (thumbUnderWide && (hintBuf[j] === 1 || notes[j].finger === 1)))) {
      _poseBlackFlags[3] |= bit;
    }
    if (!(wideLeap12 || wideOpp10P || nextWideSameP || wideArpP || (nLen === 1 && !!nextNotes && _adjDirN.minD >= 8 && _adjDirN.opp8P && nextNotes.length >= 2) || isOuterPeak5)) {
      _poseBlackFlags[4] |= bit;
    }
  }
}

// ---------------------------------------------------------------------------
// Decomposed DP Fingering Solver (`planFingersForRig`)
// ---------------------------------------------------------------------------

const DP_STRIDE = 16;
let _dpParentBuf = new Int8Array(4096 * DP_STRIDE);
let _dpXBuf = new Float64Array(4096 * DP_STRIDE);
const _dpPrevCostA = new Float64Array(DP_STRIDE);
const _dpCurCostA = new Float64Array(DP_STRIDE);
const _dpPrevXA = new Float64Array(DP_STRIDE);
const _dpCurXA = new Float64Array(DP_STRIDE);
const _pairMidiSign = new Int8Array(25);
const _pairGapKeys = new Float64Array(25);
const _pairRelOk = new Uint8Array(5);
const _pairSameKeyFlag = new Uint8Array(25);
const _pairSameKeyDiffFPen = new Float64Array(25);
const _pairDiffKeySameFPen = new Float64Array(25);
const _xsBuf = new Float64Array(5);
const _isBlackBuf = new Uint8Array(5);
const _isFreshBuf = new Uint8Array(5);
const _hintBuf = new Int8Array(5);
const _prevXsBuf = new Float64Array(5);
const _prevIsBlackBuf = new Uint8Array(5);
const _gapKeysBuf = new Float64Array(5);
const _candBlackPens = new Int32Array(2);
const _poseBlkCtx = new Uint8Array(10); // [0:slowOctBass, 1:allowThumbFast, 2:allowPinkyFast, 3:blockedNonPeak5, 4:slowRepeatOrAnchor5, 5:isRepeatedCycle]

function preparePoseBlackCtx(
  pose: HandPose, prev: HandPose | undefined, nextPose: HandPose | undefined,
  isRight: boolean, sign: 1 | -1, concertFingering: boolean, allBlack: boolean, allBlackCtx: boolean,
  prevSingleMidi: number, nextSingleMidi: number, prevDeltaSingle: number, nextDeltaSingle: number,
  dtPose: number, nextBeatDelta: number, octaveLinked: boolean, isWideLeap8: boolean,
): void {
  const notes = pose.notes;
  const nLen = notes.length;
  const prevBlkS = prevSingleMidi >= 0 && _prevIsBlackBuf[0] === 1;
  const nextBlkS = nextSingleMidi >= 0 && midiIsBlack(nextSingleMidi) === 1;
  const adjWhiteHalf = (prevSingleMidi >= 0 && prevDeltaSingle === 1 && !prevBlkS) || (nextSingleMidi >= 0 && nextDeltaSingle === 1 && !nextBlkS);
  const isRepeatedCycle = nLen === 1 && ((prevSingleMidi >= 0 && prevDeltaSingle === 0) || (nextSingleMidi >= 0 && nextDeltaSingle === 0));
  const isRapidRepeat = nLen === 1 && ((prevSingleMidi >= 0 && prevDeltaSingle === 0 && dtPose <= 0.4) || (nextSingleMidi >= 0 && nextDeltaSingle === 0 && nextBeatDelta <= 0.4));
  const isArpOrLeap = octaveLinked || (nLen === 1 && !adjWhiteHalf && ((prevSingleMidi >= 0 && prevDeltaSingle >= 5) || (nextSingleMidi >= 0 && nextDeltaSingle >= 5)));
  const isAllBlackOct = nLen === 1 && allBlack && ((prevSingleMidi >= 0 && prevBlkS && prevDeltaSingle >= 12) || (nextSingleMidi >= 0 && nextBlkS && nextDeltaSingle >= 12));
  const isAllBlackWide = nLen === 1 && allBlack && prevSingleMidi >= 0 && prevBlkS && prevDeltaSingle >= 7 && (!nextPose || nextPose.notes.length > 1 || nextBlkS);
  const isPeakOrDropOct = (prevSingleMidi >= 0 && nextSingleMidi >= 0 && notes[0].midi > prevSingleMidi && notes[0].midi > nextSingleMidi && prevDeltaSingle >= 10 && nextDeltaSingle >= 7) || (prevDeltaSingle === 0 && inRange(nextDeltaSingle, 5, 12));
  const slowOctBass = !concertFingering && nLen === 1 && !isRight && dtPose >= 0.48 && nextBeatDelta >= 0.48 && isPeakOrDropOct && prevDeltaSingle <= 12 && nextDeltaSingle <= 12;
  const adjWhiteInward = nextSingleMidi >= 0 && !nextBlkS && (nextSingleMidi - notes[0].midi) * sign === -1;
  const isSlowDetached = !concertFingering && nLen === 1 && !allBlackCtx && dtPose >= 0.75 && !prevBlkS && prevDeltaSingle <= 11 && !!nextPose && !nextBlkS && nextDeltaSingle <= 5;
  const slowMelodic = nLen === 1 && !allBlackCtx && (isSlowDetached || ((!prevBlkS || !nextBlkS) && ((dtPose >= 0.3 && nextBeatDelta >= 0.3) || (Math.max(prevDeltaSingle, nextDeltaSingle) <= 5 && (dtPose >= 0.45 || nextBeatDelta >= 0.45)))));
  const slowRepeatOrAnchor5 = (!isRight && prevDeltaSingle >= 5 && nextDeltaSingle === 0 && nextBeatDelta >= 0.45) || (!concertFingering && nLen === 1 && !isWideLeap8 && (((prev?.notes.length ?? 0) >= 2 && prev!.notes[0].midi === notes[0].midi) || ((nextPose?.notes.length ?? 0) >= 2 && nextPose!.notes[0].midi === notes[0].midi)));
  const isOuterPeak5 = _poseBlackFlags[0] !== 0;
  const hasWhiteCtx5 = _poseBlackFlags[1] !== 0;
  let prevStep5 = prevDeltaSingle;
  let nextStep5 = nextDeltaSingle;
  if (nLen === 1 && !concertFingering && !isOuterPeak5 && hasWhiteCtx5) {
    if (prevSingleMidi < 0 && prev) { prevStep5 = 99; for (let k = 0; k < prev.notes.length; k++) { const d = Math.abs(notes[0].midi - prev.notes[k].midi); if (d < prevStep5) prevStep5 = d; } }
    if (nextSingleMidi < 0 && nextPose) { nextStep5 = 99; for (let k = 0; k < nextPose.notes.length; k++) { const d = Math.abs(nextPose.notes[k].midi - notes[0].midi); if (d < nextStep5) nextStep5 = d; } }
  }
  const blockedNonPeak5 = !concertFingering && nLen === 1 && !isOuterPeak5 && hasWhiteCtx5 && ((dtPose >= 0.75 && nextBeatDelta >= 0.45) || (prevStep5 <= 5 && nextStep5 <= 5 && dtPose >= 0.2 && nextBeatDelta >= 0.2));
  _poseBlkCtx[0] = slowOctBass ? 1 : 0;
  _poseBlkCtx[1] = isRapidRepeat || isAllBlackOct || (isWideLeap8 && !adjWhiteInward && !isSlowDetached) || (isArpOrLeap && !slowMelodic) ? 1 : 0;
  _poseBlkCtx[2] = isAllBlackWide ? 1 : 0;
  _poseBlkCtx[3] = ((nLen === 1 && isWideLeap8) || isArpOrLeap || (allBlackCtx && (prevDeltaSingle > 0 || nextDeltaSingle > 0))) && !slowRepeatOrAnchor5 && !blockedNonPeak5 ? 1 : 0;
  _poseBlkCtx[4] = blockedNonPeak5 ? 1 : 0;
  _poseBlkCtx[5] = slowRepeatOrAnchor5 ? 1 : 0;
  _poseBlkCtx[6] = isRepeatedCycle ? 1 : 0;
}

function preprocessRigPoses(
  poses: HandPose[],
  hand: Hand,
  song: PlanSongLike,
  otherPoses: HandPose[] | undefined,
  concertFingering: boolean,
  effBpm: number,
  trimmedRollPose: Uint8Array,
): void {
  if (!concertFingering && hand === 'left' && otherPoses?.length && poses.length) separateInnerVoices(poses, otherPoses);
  const ROLL_STEP_MAX = ROLLED_CHORD_MAX_STEP_BEATS + BEAT_EPS;
  if (concertFingering) {
    for (let i = 2; i < poses.length; i++) {
      const [grace, prevP, pose] = [poses[i - 2], poses[i - 1], poses[i]];
      if (grace.notes.length !== 1 || prevP.notes.length !== 1 || pose.notes.length !== 2 || prevP.beat - grace.beat > 0.061 || pose.beat - prevP.beat < 0.2) continue;
      const held = prevP.notes[0];
      if (Math.abs(held.midi - grace.notes[0].midi) < 12 || pose.notes[1].midi - pose.notes[0].midi < 10 || held.release - pose.beat > 0.061 || !hasPedalCoveringRange(song.pedalEvents, prevP.beat, pose.beat)) continue;
      const idx = findContactIdx(pose.notes, held.id);
      if (idx >= 0) {
        held.release = pose.beat;
        pose.notes.splice(idx, 1);
      }
    }
  }
  for (let i = 1; i + 1 < poses.length; i++) {
    const [prevP, pose, next] = [poses[i - 1], poses[i], poses[i + 1]];
    if (pose.notes.length < 3 || pose.beat - prevP.beat > ROLL_STEP_MAX || next.beat - pose.beat > ROLL_STEP_MAX) continue;
    const asc = next.notes[next.notes.length - 1].midi > pose.notes[pose.notes.length - 1].midi;
    const edge = asc ? 0 : pose.notes.length - 1;
    const first = pose.notes[edge];
    const last = next.notes[asc ? next.notes.length - 1 : 0];
    if (Math.abs(last.midi - first.midi) <= MAX_HAND_SPAN_SEMITONES || next.beat - first.startBeat > ROLLED_CHORD_MAX_SPREAD_BEATS + BEAT_EPS || first.startBeat + first.durationBeats - next.beat < ROLLED_CHORD_MIN_OVERLAP_BEATS || !allNotesExceptIn(pose.notes, first, next.notes)) continue;
    const held = findContact(prevP.notes, first.id);
    if (held && hasPedalCoveringRange(song.pedalEvents, prevP.beat, next.beat)) {
      held.release = Math.min(held.release, pose.beat);
      pose.notes.splice(edge, 1);
    }
  }
  for (let i = 1; i + 2 < poses.length; i++) {
    const [prevP, pose] = [poses[i - 1], poses[i]];
    if (pose.notes.length < 2 || pose.beat - prevP.beat > ROLL_STEP_MAX) continue;
    let peakIdx = -1;
    for (let k = i + 1; k < poses.length && k <= i + 2 && poses[k].beat - poses[k - 1].beat <= ROLL_STEP_MAX; k++) {
      if (poses[k].notes.length >= 3) peakIdx = k;
    }
    if (peakIdx < 0) continue;
    const peak = poses[peakIdx];
    const asc = peak.notes[peak.notes.length - 1].midi > prevP.notes[prevP.notes.length - 1].midi;
    const first = asc ? pose.notes[0] : pose.notes[pose.notes.length - 1];
    const peakEdge = asc ? peak.notes[peak.notes.length - 1] : peak.notes[0];
    const partner = asc ? pose.notes[1] : pose.notes[pose.notes.length - 2];
    if (
      first.startBeat >= pose.beat - BEAT_EPS || Math.abs(peakEdge.midi - first.midi) <= MAX_HAND_SPAN_SEMITONES ||
      peak.beat - first.startBeat > ROLLED_CHORD_MAX_SPREAD_BEATS + BEAT_EPS || findContactIdx(peak.notes, first.id) >= 0 ||
      Math.abs(partner.midi - first.midi) !== 8 || midiIsBlack(partner.midi) !== 0 ||
      peak.notes[peak.notes.length - 1].midi - peak.notes[0].midi < 11 || !allNotesExceptIn(pose.notes, first, peak.notes)
    ) continue;
    const held = findContact(prevP.notes, first.id);
    if (!held) continue;
    held.release = Math.min(held.release, pose.beat);
    trimmedRollPose[i] = 1;
    for (let k = i; k < peakIdx; k++) {
      const idx = findContactIdx(poses[k].notes, first.id);
      if (idx >= 0) poses[k].notes.splice(idx, 1);
    }
  }
  for (let i = 1; i < poses.length; i++) {
    const p = poses[i];
    const prior = poses[i - 1];
    const dt = p.beat - prior.beat;
    if (p.notes.length === 2 && inRange(dt, 0.12, 0.3)) {
      const held = p.notes.findIndex((n) => n.startBeat === prior.beat && n.durationBeats <= 0.33 && n.release - p.beat <= 0.055 && (n.release - p.beat) * 60 <= effBpm * 0.025);
      if (held >= 0 && p.notes[1 - held].startBeat === p.beat && p.notes[1 - held].durationBeats <= 0.33) {
        const contact = findContact(prior.notes, p.notes[held].id);
        if (contact && (!poses[i + 1] || findContactIdx(poses[i + 1].notes, contact.id) < 0)) {
          contact.release = p.beat;
          p.notes.splice(held, 1);
          continue;
        }
      }
    }
    if (p.notes.length >= 2 && dt <= 0.025 && p.notes.every((n) => n.durationBeats <= 0.058)) {
      if (p.notes.filter((n) => Math.abs(n.startBeat - p.beat) < BEAT_EPS).length !== 1) continue;
      for (let k = p.notes.length - 1; k >= 0; k--) {
        const n = p.notes[k];
        if (n.startBeat < p.beat - BEAT_EPS && n.release - p.beat <= 0.055) {
          for (let j = i - 1; j >= 0 && poses[j].beat >= n.startBeat - BEAT_EPS; j--) {
            const pc = findContact(poses[j].notes, n.id);
            if (pc && pc.release > p.beat) pc.release = p.beat;
          }
          for (let j = i + 1; j < poses.length && poses[j].beat <= n.release + BEAT_EPS; j++) {
            const idx = findContactIdx(poses[j].notes, n.id);
            if (idx >= 0) poses[j].notes.splice(idx, 1);
          }
          p.notes.splice(k, 1);
        }
      }
    }
  }
}

function buildPoseStructureMasks(poses: HandPose[]) {
  const ROLL_STEP_MAX = ROLLED_CHORD_MAX_STEP_BEATS + BEAT_EPS;
  const BROKEN_STEP_MAX = BROKEN_CHORD_MAX_STEP_BEATS + BEAT_EPS;
  const nPoses = poses.length;
  const isRollBuildup = new Uint8Array(nPoses);
  const isRollBridge = new Uint8Array(nPoses);
  const isBrokenBuildup = new Uint8Array(nPoses);
  const attackIndex = new Array<number>(nPoses);
  const octaveLink = new Uint8Array(nPoses);

  for (let i = 0; i < nPoses; i++) {
    const a = poses[i];
    const b = poses[i + 1];
    if (b && b.beat - a.beat <= ROLL_STEP_MAX) {
      let shared = 0;
      for (const an of a.notes) if (findContactIdx(b.notes, an.id) >= 0) shared++;
      if (shared > 0) {
        isRollBridge[i] = 1;
        isRollBridge[i + 1] = 1;
        if (shared === a.notes.length && b.notes.length > a.notes.length) isRollBuildup[i] = 1;
      }
    }
    let firstIdx = -1;
    for (let j = 0; j < a.notes.length; j++) {
      if (Math.abs(a.notes[j].startBeat - a.beat) < BEAT_EPS) {
        if (firstIdx < 0) firstIdx = j;
        else { firstIdx = -1; break; }
      }
    }
    attackIndex[i] = firstIdx;
  }

  for (let end = 2; end < nPoses; end++) {
    const peak = poses[end];
    const pns = peak.notes;
    if (!inRange(pns.length, 3, 5) || pns[pns.length - 1].midi - pns[0].midi > BROKEN_CHORD_MAX_SPAN_SEMITONES) continue;
    const t = measureNotesTiming(pns, peak.beat);
    if (Math.abs(t.maxStart - peak.beat) > BEAT_EPS || t.maxStart - t.minStart > BROKEN_CHORD_MAX_SPREAD_BEATS + BEAT_EPS || t.maxEnd - t.minEnd > ROLLED_CHORD_MAX_END_DIFF_BEATS + BEAT_EPS || t.minEnd - peak.beat < ROLLED_CHORD_MIN_OVERLAP_BEATS - BEAT_EPS) continue;
    let start = end;
    let dir: -1 | 0 | 1 = 0;
    let maxStep = 0;
    while (start > 0) {
      const prevP = poses[start - 1];
      const curP = poses[start];
      const dt = curP.beat - prevP.beat;
      if (dt > BROKEN_STEP_MAX || peak.beat - prevP.beat > BROKEN_CHORD_MAX_SPREAD_BEATS + BEAT_EPS || curP.notes.length <= prevP.notes.length || !prevP.notes.every((pn) => findContactIdx(curP.notes, pn.id) >= 0)) break;
      let newMin = Infinity;
      let newMax = -Infinity;
      for (const cn of curP.notes) {
        if (findContactIdx(prevP.notes, cn.id) < 0) {
          if (cn.midi < newMin) newMin = cn.midi;
          if (cn.midi > newMax) newMax = cn.midi;
        }
      }
      if (newMin > prevP.notes[prevP.notes.length - 1].midi && (dir === 0 || dir === 1)) dir = 1;
      else if (newMax < prevP.notes[0].midi && (dir === 0 || dir === -1)) dir = -1;
      else break;
      if (dt > maxStep) maxStep = dt;
      start--;
    }
    if (end - start >= 2 && t.minEnd - peak.beat >= Math.max(ROLLED_CHORD_MIN_OVERLAP_BEATS, maxStep * 1.15) - BEAT_EPS) {
      isBrokenBuildup.fill(1, start, end);
    }
  }

  for (let i = 0; i < nPoses; i++) {
    if (attackIndex[i] < 0) continue;
    let span = 0;
    for (let k = i + 1; k < nPoses && k <= i + 3 && attackIndex[k] >= 0 && poses[k].beat - poses[k - 1].beat <= 0.3; k++) {
      const gap = poses[k].notes[attackIndex[k]].midi - poses[k - 1].notes[attackIndex[k - 1]].midi;
      if (gap * span < 0 || !inRange(Math.abs(gap), 3, 9)) break;
      span += gap;
      if (Math.abs(span) === 12) octaveLink.fill(1, i, k + 1);
    }
  }
  return { isRollBuildup, isRollBridge, isBrokenBuildup, attackIndex, octaveLink };
}

/** A wide partial grip can reserve the thumb only if it completes a sustained broken chord. */
export function reservesThumbForHeldChord(poses: HandPose[], index: number): boolean {
  const prev = poses[index - 1], cur = poses[index], next = poses[index + 1];
  if (!prev || !next || next.notes.length !== cur.notes.length + 1 || cur.notes.some(n => n.finger === 1)) return false;
  const low = next.notes[0], high = next.notes[next.notes.length - 1];
  const thumb = low.finger === 1 && high.finger === 5 ? low : high.finger === 1 && low.finger === 5 ? high : null;
  if (!thumb || Math.abs(thumb.startBeat - next.beat) > BEAT_EPS) return false;
  if (next.notes.some(n => n.release - next.beat < ROLLED_CHORD_MIN_OVERLAP_BEATS - BEAT_EPS)) return false;
  const retained = (n: Contact) => next.notes.some(c => c.id === n.id && c.midi === n.midi && c.finger === n.finger);
  return prev.notes.every(retained) && cur.notes.every(retained) &&
    buildPoseStructureMasks([prev, cur, next]).isBrokenBuildup[1] === 1;
}

const _otherCtx = {
  otherCursor: 0, maxMidi: -Infinity, minMidi: Infinity, hasNear: false,
  crossedHold: false, across: false, adjacentInner: false, insideFinger: 0, adjacentToCrossing: false, closeDyads: false,
};

function analyzeOtherHandContext(poses: HandPose[], pi: number, otherPoses: HandPose[] | undefined, maxRelease: number, phrase: boolean, sign: 1 | -1): void {
  const ctx = _otherCtx;
  ctx.maxMidi = -Infinity; ctx.minMidi = Infinity; ctx.hasNear = false;
  ctx.crossedHold = false; ctx.across = false; ctx.adjacentInner = false; ctx.insideFinger = 0; ctx.adjacentToCrossing = false;
  ctx.closeDyads = false;
  if (!otherPoses?.length) return;
  const pose = poses[pi];
  const notes = pose.notes;
  const nLen = notes.length;
  while (ctx.otherCursor < otherPoses.length && otherPoses[ctx.otherCursor].beat + 4 < pose.beat && !otherPoses[ctx.otherCursor].notes.some((n) => n.release >= pose.beat)) {
    ctx.otherCursor++;
  }
  for (let oi = ctx.otherCursor; oi < otherPoses.length; oi++) {
    const op = otherPoses[oi];
    if (op.beat >= maxRelease - BEAT_EPS && op.beat > pose.beat + BEAT_EPS) break;
    if (op.beat > pose.beat + BEAT_EPS) {
      for (const on of op.notes) {
        if (on.midi > ctx.maxMidi) ctx.maxMidi = on.midi;
        if (on.midi < ctx.minMidi) ctx.minMidi = on.midi;
        ctx.hasNear = true;
        if (nLen === 1 && notes[0].durationBeats >= 1 && (on.midi - notes[0].midi) * sign > 0) ctx.crossedHold = true;
      }
      continue;
    }
    const low = op.notes[0];
    const high = op.notes[op.notes.length - 1];
    if (nLen === 2 && op.notes.length === 2 && op.beat === pose.beat && high.midi - low.midi <= 4 &&
        notes[1].midi - notes[0].midi <= 4 && inRange(sign > 0 ? notes[0].midi - high.midi : low.midi - notes[1].midi, 1, 2) &&
        notes.every(n => n.startBeat === pose.beat && !n.isCrossover) && op.notes.every(n => n.startBeat === pose.beat && !n.isCrossover)) {
      ctx.closeDyads = true;
    }
    if (nLen === 1 && low !== high && low.release > pose.beat && high.release > pose.beat) {
      const inRangeOther = (p: HandPose | undefined) => p?.notes.length === 1 && low.midi < p.notes[0].midi && p.notes[0].midi < high.midi;
      if (inRangeOther(poses[pi - 1]) || inRangeOther(poses[pi + 1])) ctx.adjacentToCrossing = true;
      if (low.midi < notes[0].midi && notes[0].midi < high.midi) {
        ctx.insideFinger = op.notes.length < 4 && Math.min(notes[0].midi - low.midi, high.midi - notes[0].midi) < 5 ? 4 : 3;
      }
    }
    for (const on of op.notes) {
      if (nLen === 1 && on.release > pose.beat) {
        if ((on.midi - notes[0].midi) * sign >= 2) ctx.across = true;
        else if (on.release > pose.beat + BEAT_EPS && inRange((notes[0].midi - on.midi) * sign, 0, 3)) ctx.adjacentInner = true;
      }
      if (phrase ? on.release > pose.beat : on.release >= pose.beat - 0.15) {
        if (on.midi > ctx.maxMidi) ctx.maxMidi = on.midi;
        if (on.midi < ctx.minMidi) ctx.minMidi = on.midi;
        ctx.hasNear = true;
      }
    }
  }
}

function preparePairTables(
  pose: HandPose, prev: HandPose, sign: 1 | -1, prevMinBeat: number, dtPose: number, spanSemitones: number,
  isBuildupTransition: boolean, isTightRollStep: boolean, concertFingering: boolean, isConnectedStep: boolean, from: number, to: number,
): { hasAnySameKey: boolean; prevHasRelOk: boolean } {
  const notes = pose.notes;
  const nLen = notes.length;
  const prevNotes = prev.notes;
  const prevLen = prevNotes.length;
  const allPrevHeldIntoLarger = prevLen >= 2 && nLen > prevLen && prevNotes.every((pk) => findContactIdx(notes, pk.id) >= 0);
  let prevHasRelOk = false;
  for (let k = 0; k < prevLen; k++) {
    const ok = prevNotes[k].release >= prevMinBeat;
    _pairRelOk[k] = ok ? 1 : 0;
    if (ok) prevHasRelOk = true;
  }
  let hasAnySameKey = false;
  for (let j = 0; j < nLen; j++) {
    const nj = notes[j];
    const base = j * 5;
    for (let k = 0; k < prevLen; k++) {
      const pk = prevNotes[k];
      const idx = base + k;
      const dm = nj.midi - pk.midi;
      _pairMidiSign[idx] = dm > 0 ? 1 : dm < 0 ? -1 : 0;
      _pairGapKeys[idx] = (_xsBuf[j] - _prevXsBuf[k]) * sign * INV_WHITE_KEY_PITCH;
      _pairSameKeyFlag[idx] = dm === 0 ? 1 : 0;
      if (dm === 0) {
        hasAnySameKey = true;
        _pairSameKeyDiffFPen[idx] =
          nj.id !== pk.id ? (_hintBuf[j] > 0 ? 0 : 6)
            : isBuildupTransition ? 50000
              : isTightRollStep ? (nLen === 2 && spanSemitones >= 8 && dtPose < 0.06 ? 4000 : nj.release - pose.beat > 0.14 ? 8500 : 8000)
                : dtPose <= 0.18 && prevLen === 1 && nj.release - pose.beat > 0.05 ? 2400
                  : allPrevHeldIntoLarger && nj.startBeat < pose.beat - BEAT_EPS && nj.release - pose.beat > 0.05 ? 650
                    : prevLen >= 2 && nj.startBeat < pose.beat - BEAT_EPS && nj.release - pose.beat > 0.05 ? 360 : 240;
        _pairDiffKeySameFPen[idx] = 0;
      } else {
        _pairSameKeyDiffFPen[idx] = 0;
        const isEdgeFollow = !concertFingering && nLen === 1 && prevLen >= 2 && to >= 0 && ((sign === 1 && k === prevLen - 1 && nj.midi < pk.midi) || (sign === -1 && k === 0 && nj.midi > pk.midi)) && Math.abs(dm) <= 4;
        const blackSlide = nLen === 1 && Math.abs(dm) === 1 && sign * dm < 0 && _prevIsBlackBuf[k] === 1 && !_isBlackBuf[j];
        _pairDiffKeySameFPen[idx] = !concertFingering && ((j === to && k === from) || isEdgeFollow) && isConnectedStep && !blackSlide ? 28 : 5;
      }
    }
  }
  return { hasAnySameKey, prevHasRelOk };
}

const crowdedGapPen = (gapKeys: number, minNeed: number, allowFlexible: boolean): number => {
  if (gapKeys >= minNeed) return 0;
  const short = minNeed - gapKeys;
  const extreme = gapKeys <= 2.52;
  return (extreme ? 2800 : allowFlexible ? 90 : 320) * short * short + (extreme ? 1200 : 0);
};

function scoreChordCandidatePenalty(
  pose: HandPose, fingers: readonly FingerNumber[], candMask: number, isRight: boolean,
  activeSpanKeys: number, spanSemitones: number, concertFingering: boolean, phrase: boolean,
  isTightRollStep: boolean, allowFlexibleBridge: boolean, isRollBuildupCur: boolean,
  rolledTriad: boolean, hasEarlierStart: boolean, dtPose: number, nextBeatDelta: number,
): number {
  const notes = pose.notes;
  const nLen = notes.length;
  let pen = 0;
  if (nLen >= 3 && spanSemitones <= 4) {
    for (let k = 0; k < nLen; k++) if (fingers[k] === 1 && _isBlackBuf[k]) { pen += 550; break; }
  }
  if (nLen === 3 && inRange(spanSemitones, 7, 9) && notes.every((n, k) => n.durationBeats >= 1 && _isFreshBuf[k] === 1) && fingers[1] !== 3) pen += 35;
  if (rolledTriad) pen += 20 * (4 - Math.abs(fingers[2] - fingers[0])) + (fingers[1] !== 3 ? 6 : 0);

  const hasThumb = (candMask & 2) !== 0;
  const hasRing = (candMask & 16) !== 0;
  const hasPinky = (candMask & 32) !== 0;
  const blackThumbSide = _isBlackBuf[isRight ? 0 : nLen - 1] === 1;
  const missingThumbWide = activeSpanKeys >= 5.0 && !hasThumb;
  const missingOctaveAnchors = spanSemitones >= 10 && (!hasThumb || !hasPinky);
  const missingPinkyWide3 = nLen >= 3 && (spanSemitones >= 8 || activeSpanKeys >= 4.5) && !hasPinky;
  const missingWideAnchors =
    spanSemitones >= 8 &&
    ((!hasThumb &&
      !(activeSpanKeys < 5.0 && nLen >= 4 && hasPinky && (isRight ? fingers[0] === 2 : fingers[nLen - 1] === 2) && spanSemitones <= 9) &&
      !(nLen === 2 && spanSemitones === 8 && hasPinky && blackThumbSide && !concertFingering && (notes[0].finger === 5 || notes[1].finger === 5))) ||
      (!hasRing && !hasPinky));

  let impossibleAdjacent = false;
  for (let k = 1; k < nLen; k++) {
    const loF = Math.min(fingers[k - 1], fingers[k]);
    const hiF = Math.max(fingers[k - 1], fingers[k]);
    const slots = hiF - loF;
    const gapKeys = _gapKeysBuf[k];
    if (slots === 2 && nLen === 3 && spanSemitones <= 3 && hiF === 5) pen += 180;
    if (slots === 1) {
      if ((loF === 4 && gapKeys > 2.55) || (loF === 3 && gapKeys > 3.15) || (loF === 2 && gapKeys > 3.55) || (loF === 1 && nLen <= 3 && gapKeys > 3.65)) {
        impossibleAdjacent = true;
      }
    } else if (slots >= 3) {
      pen += crowdedGapPen(gapKeys, slots >= 4 ? 3.2 : 2.65, allowFlexibleBridge);
    } else if (slots === 2 && gapKeys < 0.78) {
      if (isTightRollStep && loF === 1 && notes[k].midi - notes[k - 1].midi === 1 && hasEarlierStart) pen += 120;
      const short = 0.78 - gapKeys;
      pen += (loF >= 2 ? 320 : allowFlexibleBridge ? 120 : 220) * short * short + (loF >= 2 && gapKeys < 0.65 ? 600 : 0);
    }
  }
  if (nLen === 3 && notes[1].release < Math.min(notes[0].release, notes[2].release) - BEAT_EPS && Math.abs(fingers[2] - fingers[0]) >= 3) {
    pen += crowdedGapPen(activeSpanKeys, 2.65, allowFlexibleBridge);
  }
  if (nLen === 2) {
    const loF = Math.min(fingers[0], fingers[1]);
    const hiF = Math.max(fingers[0], fingers[1]);
    const whiteInside = !_isBlackBuf[isRight ? 0 : 1];
    const freshPair = _isFreshBuf[0] === 1 && _isFreshBuf[1] === 1;
    if (spanSemitones === 1 && whiteInside && _isBlackBuf[isRight ? 1 : 0] && (loF === 2 || loF === 3)) pen += 260;
    if (spanSemitones === 2 && whiteInside && isTightRollStep && notes[0].durationBeats <= 0.08 && notes[1].durationBeats <= 0.08 && hiF === 3) pen += 55;
    if (!concertFingering && !whiteInside && !_isBlackBuf[isRight ? 1 : 0] && spanSemitones >= 4 && loF === 2 && hiF === 3) pen += 48;
    if (inRange(spanSemitones, 2, 5) && loF === 1 && hiF === 5) pen += freshPair && !concertFingering ? 240 : allowFlexibleBridge ? 60 : 180;
    if (inRange(spanSemitones, 3, 5) && ((loF === 3 && hiF === 4) || (loF === 4 && hiF === 5))) pen += freshPair && !concertFingering ? 1400 : allowFlexibleBridge ? 36 : 115;
    if (!concertFingering && spanSemitones === 4 && loF === 1 && hiF === 2 && Math.abs(notes[0].startBeat - notes[1].startBeat) <= 0.05 && !_isBlackBuf[0] && !_isBlackBuf[1]) pen += allowFlexibleBridge ? 8 : 22;
    if (!concertFingering && !phrase && spanSemitones >= 5 && loF === 1 && hiF === 2 && activeSpanKeys >= 2.35) pen += allowFlexibleBridge ? 14 : 34;
  }
  if (isTightRollStep && missingOctaveAnchors && ((nLen === 2 && spanSemitones === 11) || (spanSemitones >= 12 && Math.abs(fingers[0] - fingers[nLen - 1]) <= 2))) pen += 4200;
  const trill = concertFingering && isRight && nLen === 2 && notes[0].durationBeats <= 0.125 && notes[1].startBeat < pose.beat && fingers[0] === 2 && fingers[1] === 5 && spanSemitones < 10;
  if (nLen < 5 && !trill) {
    if (!allowFlexibleBridge) {
      pen += missingThumbWide || missingOctaveAnchors ? 2400 : missingPinkyWide3 || missingWideAnchors ? 1200 : 0;
      if (impossibleAdjacent) pen += 2200;
    } else if (!isRollBuildupCur) {
      pen += (missingOctaveAnchors ? 1200 : missingPinkyWide3 || missingWideAnchors ? 950 : 0) + (missingThumbWide ? 950 : 0);
      if (impossibleAdjacent) pen += dtPose <= 0.14 + BEAT_EPS || nextBeatDelta <= 0.14 + BEAT_EPS ? 950 : 2200;
    } else {
      if (missingThumbWide || missingWideAnchors || missingOctaveAnchors) pen += 650;
      if (impossibleAdjacent) pen += 750;
    }
  }
  return pen;
}

function scoreBlackKeyCandidatePenalty(
  notes: readonly Contact[], fingers: readonly FingerNumber[], concertFingering: boolean,
  anyWhite: boolean, allBlackCtx: boolean, spanSemitones: number,
  prevDeltaSingle: number, nextDeltaSingle: number,
): number {
  _candBlackPens[0] = 0;
  _candBlackPens[1] = 0;
  const nLen = notes.length;
  if (!(nLen === 1 || (nLen === 2 && spanSemitones <= 4))) {
    if (nLen >= 2 && anyWhite && (spanSemitones <= 7 || (spanSemitones === 8 && (notes[0].finger || notes[1].finger)))) {
      let pen = 0;
      for (let j = 0; j < nLen; j++) if (_isBlackBuf[j] && fingers[j] === 1 && !concertFingering && _hintBuf[j] !== 1) pen += 220;
      return pen;
    }
    return 0;
  }
  const slowOctBass = _poseBlkCtx[0] !== 0;
  const allowThumbFast = _poseBlkCtx[1] !== 0;
  const isAllBlackWide = _poseBlkCtx[2] !== 0;
  const allowPinkyFast = _poseBlkCtx[3] !== 0;
  const blockedNonPeak5 = _poseBlkCtx[4] !== 0;
  const slowRepeatOrAnchor5 = _poseBlkCtx[5] !== 0;
  const isRepeatedCycle = _poseBlkCtx[6] !== 0;
  const hasWhiteCtx5 = _poseBlackFlags[1] !== 0;

  let pen = 0;
  for (let j = 0; j < nLen; j++) {
    if (!_isBlackBuf[j] || !_isFreshBuf[j]) continue;
    const fj = fingers[j];
    const bit = 1 << j;
    if (fj === 1) {
      const auditBlk = !concertFingering && (_poseBlackFlags[12] & bit) !== 0;
      if ((_poseBlackFlags[3] & bit) !== 0) {
        const p = _hintBuf[j] === 1 && (_poseBlackFlags[11] & bit) !== 0 ? 2 : 950;
        pen += p;
        if (p >= 900) _candBlackPens[0] |= bit;
      } else if ((concertFingering && notes[j].finger === 1) || (_hintBuf[j] === 1 && !slowOctBass) || (!slowOctBass && !auditBlk && (allowThumbFast || (isAllBlackWide && notes[j].finger === 1)))) {
        pen += 2;
      } else if (nLen === 2) {
        pen += anyWhite ? 260 : auditBlk ? 220 : !allBlackCtx && !concertFingering ? 120 : 28;
      } else {
        pen += slowOctBass ? 180 : auditBlk ? 320 : 140;
      }
    } else if (fj === 5) {
      const auditMid = (_poseBlackFlags[13] & bit) !== 0;
      if ((_poseBlackFlags[4] & bit) !== 0) {
        pen += 950;
        _candBlackPens[1] |= bit;
      } else if ((concertFingering && notes[j].finger === 5) || (_hintBuf[j] === 5 && !(auditMid && prevDeltaSingle <= 4 && nextDeltaSingle <= 4) && !blockedNonPeak5) || allowPinkyFast) {
        pen += 2;
      } else if (nLen === 2) {
        pen += !allBlackCtx && hasWhiteCtx5 && !concertFingering ? 120 : anyWhite ? 160 : 8;
      } else {
        pen += slowRepeatOrAnchor5 ? 120 : auditMid ? 240 : isRepeatedCycle ? 65 : 18;
      }
    }
  }
  return pen;
}

function computeBlackRebate(
  isSinglePair: boolean, pi: number, oi: number, sign: 1 | -1, isRight: boolean,
  notes: readonly Contact[], prevNotes: readonly Contact[], oldFingers: readonly FingerNumber[],
  parentBuf: Int8Array,
): number {
  const thumbMask = _candBlackPens[0];
  const pinkyMask = _candBlackPens[1];
  if (isSinglePair) {
    const fPrev = oldFingers[0];
    if ((thumbMask & 1) !== 0) {
      let ok =
        ((_poseBlackFlags[6] & 1) !== 0 && fPrev >= 4) ||
        ((_poseBlackFlags[8] & 1) !== 0 && fPrev >= 4) ||
        ((_poseBlackFlags[10] & 1) !== 0 && (sign === 1 ? (prevNotes[0].midi < notes[0].midi ? fPrev >= 3 : fPrev >= 2) : prevNotes[0].midi < notes[0].midi ? fPrev >= 2 : fPrev >= 3)) ||
        ((_poseBlackFlags[11] & 1) !== 0 && fPrev >= 3 && _hintBuf[0] === 1);
      if (!ok && (_poseBlackFlags[9] & 3) !== 0 && fPrev >= 2) {
        const oi2 = pi >= 2 ? parentBuf[((pi - 1) << 4) | oi] : -1;
        const f2 = oi2 >= 0 ? oi2 + 1 : 0;
        if ((_poseBlackFlags[9] & 1) !== 0 && fPrev <= 3 && f2 >= 4) ok = true;
        else if ((_poseBlackFlags[9] & 2) !== 0 && f2 > fPrev && oi2 >= 0 && pi >= 3) {
          const oi3 = parentBuf[((pi - 2) << 4) | oi2];
          if (oi3 >= 0 && oi3 + 1 > f2 && oi3 + 1 >= 4) ok = true;
        }
      }
      return ok ? 948 : 0;
    }
    if ((pinkyMask & 1) !== 0) {
      let ok = (_poseBlackFlags[7] & 1) !== 0 && fPrev <= 2;
      if (!ok && (_poseBlackFlags[9] & 12) !== 0 && fPrev >= 2) {
        const oi2 = pi >= 2 ? parentBuf[((pi - 1) << 4) | oi] : -1;
        const f2 = oi2 >= 0 ? oi2 + 1 : 0;
        if ((_poseBlackFlags[9] & 4) !== 0 && fPrev <= 3 && f2 === 1) ok = true;
        else if ((_poseBlackFlags[9] & 8) !== 0 && fPrev <= 4 && f2 >= 2 && fPrev > f2 && oi2 >= 0 && pi >= 3 && parentBuf[((pi - 2) << 4) | oi2] === 0) ok = true;
      }
      return ok ? 948 : 0;
    }
    return 0;
  }
  let rebate = 0;
  for (let j = 0; j < notes.length; j++) {
    const bit = 1 << j;
    const isT = (thumbMask & bit) !== 0;
    const isP = !isT && (pinkyMask & bit) !== 0;
    if (!isT && !isP) continue;
    const nm = notes[j].midi;
    for (let k = 0; k < prevNotes.length; k++) {
      const pm = prevNotes[k].midi;
      const pf = oldFingers[k];
      const hit = isT
        ? ((_poseBlackFlags[5] & bit) !== 0 && pm === nm && pf === 1) ||
          ((_poseBlackFlags[6] & bit) !== 0 && pf >= 4 && (isRight ? pm >= nm + 8 : pm <= nm - 8)) ||
          ((_poseBlackFlags[8] & bit) !== 0 && pf >= 4 && Math.abs(pm - nm) >= 6)
        : ((_poseBlackFlags[5] & bit) !== 0 && pm === nm && pf === 5) ||
          ((_poseBlackFlags[7] & bit) !== 0 && pf <= 2 && (isRight ? pm <= nm - 8 : pm >= nm + 8));
      if (hit) { rebate += 948; break; }
    }
  }
  return rebate;
}

function scoreLeapOrStepTransition(
  fPrev: FingerNumber, fCur: FingerNumber, jump: number, absJump: number,
  hasOctaveOrWideFast: boolean, hasConnectedStepRule: boolean, concertFingering: boolean,
  tightRollLeapPen: number, hintCur: number, prevBlack: boolean, curBlack: boolean,
  blackPinkyCross: boolean, allowWeak45LeapPen: boolean,
): number {
  if (hasOctaveOrWideFast) {
    const inner = jump > 0 ? fPrev : fCur;
    const outer = jump > 0 ? fCur : fPrev;
    let pen = inner > outer
      ? absJump >= 12 && outer >= 2 ? Math.max(460, tightRollLeapPen) : absJump >= 5 ? tightRollLeapPen : 85
      : inner === outer ? (absJump >= 5 ? tightRollLeapPen : 85) : 0;
    if (allowWeak45LeapPen && !concertFingering && absJump >= 6 && outer === 5 && inner === 4) pen += 14;
    if (absJump >= 7) {
      pen += 4 * ((inner > 2 ? inner - 2 : 0) + (outer < 4 ? 4 - outer : 0));
      if (absJump >= 12) pen += (inner - 1 + 5 - outer) * 6;
    }
    return pen;
  }
  if (hasConnectedStepRule) {
    const reversed = jump > 0 ? fCur < fPrev : fCur > fPrev;
    const invalidPair = (fPrev >= 2 && fCur >= 2) || (fPrev === 1 && fCur === 5) || (fPrev === 5 && fCur === 1);
    if (reversed && invalidPair && (hintCur !== fCur || blackPinkyCross)) {
      const classicChromaticCross =
        absJump === 1 && prevBlack !== curBlack && Math.abs(fPrev - fCur) === 1 &&
        ((jump > 0 && !prevBlack && curBlack && fPrev >= 4 && fCur <= 4) || (jump < 0 && prevBlack && !curBlack && fPrev <= 4 && fCur >= 4));
      if (!classicChromaticCross) return (absJump >= 2 ? 115 : 85) + (blackPinkyCross ? 360 : 0);
    }
  }
  return 0;
}

export function planFingersForRig(
  rig: { hand: Hand; sign: 1 | -1; poses: HandPose[] },
  song: PlanSongLike,
  otherPoses?: HandPose[],
  options?: {
    forbiddenAssignments?: ReadonlyMap<string, ReadonlySet<FingerNumber>>;
    penaltyOverrides?: ReadonlyMap<string, ReadonlyMap<FingerNumber, number>>;
    skipPreprocess?: boolean;
  },
): void {
  const poses = rig.poses;
  if (poses.length === 0) return;
  const effBpm = safeBpm(song.bpm);
  const needSlots = poses.length * DP_STRIDE;
  if (_dpParentBuf.length < needSlots) {
    _dpParentBuf = new Int8Array(needSlots);
    _dpXBuf = new Float64Array(needSlots);
  }
  const parentBuf = _dpParentBuf;
  const xBuf = _dpXBuf;
  let prevCost = _dpPrevCostA;
  let curCost = _dpCurCostA;
  let prevX = _dpPrevXA;
  let curX = _dpCurXA;
  let prevCandCount = 0;
  let prevCandidateList: FingerNumber[][] = [];
  let prevCandidateMasks: Uint8Array = FINGERINGS_MASK[rig.hand][0];
  let prev: HandPose | undefined;
  const concertFingering = hasConcertFingering(song);
  const trimmedRollPose = new Uint8Array(poses.length);

  if (!options?.skipPreprocess) {
    preprocessRigPoses(poses, rig.hand, song, otherPoses, concertFingering, effBpm, trimmedRollPose);
  }
  const { isRollBuildup, isRollBridge, isBrokenBuildup, attackIndex, octaveLink } = buildPoseStructureMasks(poses);
  const hints = phraseFingers(poses, attackIndex, rig.sign, effBpm, !options?.skipPreprocess);
  const ROLL_STEP_MAX = ROLLED_CHORD_MAX_STEP_BEATS + BEAT_EPS;
  const isRight = rig.hand === 'right';
  const hasOverrides = Boolean(options?.forbiddenAssignments || options?.penaltyOverrides);
  _otherCtx.otherCursor = 0;
  let prevBestOi = 0;

  for (let pi = 0; pi < poses.length; pi++) {
    const pose = poses[pi];
    const notes = pose.notes;
    const nLen = notes.length;
    const nextPose = poses[pi + 1];
    let phrase = false;
    let maxRelease = -Infinity;
    let allBlack = nLen > 0;
    let anyBlack = false;
    let anyWhite = false;
    let hasEarlierStart = false;
    let hasAnyMarked = false;
    for (let j = 0; j < nLen; j++) {
      const n = notes[j];
      const blk = midiIsBlack(n.midi);
      _xsBuf[j] = midiKeyX(n.midi);
      _isBlackBuf[j] = blk;
      if (blk) anyBlack = true;
      else { allBlack = false; anyWhite = true; }
      if (n.startBeat < pose.beat) hasEarlierStart = true;
      const fresh = Math.abs(n.startBeat - pose.beat) < BEAT_EPS;
      _isFreshBuf[j] = fresh ? 1 : 0;
      const h = fresh ? hints.get(n.id) ?? 0 : 0;
      _hintBuf[j] = h;
      if (h > 0) phrase = true;
      if (n.release > maxRelease) maxRelease = n.release;
      if (n.finger) hasAnyMarked = true;
    }

    analyzeOtherHandContext(poses, pi, otherPoses, maxRelease, phrase, rig.sign);
    const activeSpanX = _xsBuf[nLen - 1] - _xsBuf[0];
    const activeSpanKeys = activeSpanX * INV_WHITE_KEY_PITCH;
    const spanSemitones = nLen > 1 ? notes[nLen - 1].midi - notes[0].midi : 0;
    pose.spread = _otherCtx.insideFinger ? (_isBlackBuf[0] ? 1.08 : 1.12) : 1.0 + clampNumber((activeSpanKeys - 4.0) / 3.5, 0, 1) * 0.22;

    const prevMaxRel = prev ? maxReleaseOf(prev.notes) : -Infinity;
    const rest = prev ? pose.beat - prevMaxRel : Infinity;
    const connected = 1 - smoothstepNumber(rest, 0.5, 1.5);
    const dtPose = prev ? pose.beat - prev.beat : Infinity;
    const nextBeatDelta = nextPose ? nextPose.beat - pose.beat : Infinity;
    const isTightRollStep = !!prev && dtPose <= ROLL_STEP_MAX;
    const isBuildupTransition = (isTightRollStep && pi > 0 && isRollBuildup[pi - 1] === 1) || (!!prev && pi > 0 && isBrokenBuildup[pi - 1] === 1);
    const rolledTriad =
      isBuildupTransition && !isRollBuildup[pi] && nLen === 3 &&
      notes.every((n, k) => pose.beat - n.startBeat <= ROLLED_CHORD_MAX_SPREAD_BEATS + BEAT_EPS && n.release - pose.beat >= ROLLED_CHORD_MIN_OVERLAP_BEATS && (k === 0 || inRange(n.midi - notes[k - 1].midi, 3, 4)));

    const from = prev ? attackIndex[pi - 1] : -1;
    const to = attackIndex[pi];
    const jump = from >= 0 && to >= 0 ? (notes[to].midi - prev!.notes[from].midi) * rig.sign : 0;
    const absJump = Math.abs(jump);
    const prevSingleMidi = prev && prev.notes.length === 1 ? prev.notes[0].midi : -1;
    const nextSingleMidi = nextPose && nextPose.notes.length === 1 ? nextPose.notes[0].midi : -1;
    const prevDeltaSingle = prevSingleMidi >= 0 ? Math.abs(notes[0].midi - prevSingleMidi) : 99;
    const nextDeltaSingle = nextSingleMidi >= 0 ? Math.abs(nextSingleMidi - notes[0].midi) : 99;
    const leap = (nLen === 1 && prev?.notes.length === 1 && absJump >= 7) || (nLen === 1 && nextSingleMidi >= 0 && nextDeltaSingle >= 7);
    const isWideLeap8 = nLen === 1 && ((prevSingleMidi >= 0 && prevDeltaSingle >= 8) || (nextSingleMidi >= 0 && nextDeltaSingle >= 8));
    const isConnectedStep = dtPose <= 0.65 || (dtPose <= 1.05 && rest <= 0.15 && prev?.notes.length === 1);

    let allBlackCtx = allBlack;
    if (allBlackCtx && (prev?.notes.some((p) => !midiIsBlack(p.midi)) || nextPose?.notes.some((q) => !midiIsBlack(q.midi)))) allBlackCtx = false;
    if (anyBlack && nLen <= 2) {
      computePoseBlackFlags(poses, pi, rig.sign, concertFingering, allBlackCtx, anyWhite, prevMaxRel, _isBlackBuf, _isFreshBuf, _hintBuf, octaveLink);
      if (nLen === 1 || spanSemitones <= 4) {
        preparePoseBlackCtx(pose, prev, nextPose, isRight, rig.sign, concertFingering, allBlack, allBlackCtx, prevSingleMidi, nextSingleMidi, prevDeltaSingle, nextDeltaSingle, dtPose, nextBeatDelta, octaveLink[pi] === 1, isWideLeap8);
      }
    } else {
      _poseBlackFlags.fill(0);
      _poseBlackFlags[1] = anyWhite ? 1 : 0;
    }
    const hasAnyBlackPrevRebate = (_poseBlackFlags[5] | _poseBlackFlags[6] | _poseBlackFlags[7] | _poseBlackFlags[8] | _poseBlackFlags[9] | _poseBlackFlags[10] | _poseBlackFlags[11]) !== 0;

    let prevMinBeat = 0;
    let hasOctaveOrWideFast = false;
    let hasConnectedStepRule = false;
    let hasAnySameKey = false;
    let prevHasRelOk = false;
    if (prev) {
      prevMinBeat = pose.beat - Math.max(0, rest) - BEAT_EPS;
      hasOctaveOrWideFast = octaveLink[pi] === 1 || (absJump >= 5 && dtPose <= 0.600001);
      hasConnectedStepRule = !concertFingering && from >= 0 && to >= 0 && isConnectedStep && inRange(absJump, 1, 4);
      if (nLen > 1 || prev.notes.length > 1) {
        const res = preparePairTables(pose, prev, rig.sign, prevMinBeat, dtPose, spanSemitones, isBuildupTransition, isTightRollStep, concertFingering, isConnectedStep, from, to);
        hasAnySameKey = res.hasAnySameKey;
        prevHasRelOk = res.prevHasRelOk;
      }
    }
    if (nLen > 1) for (let k = 1; k < nLen; k++) _gapKeysBuf[k] = (_xsBuf[k] - _xsBuf[k - 1]) * INV_WHITE_KEY_PITCH;

    const saneEditorialBase = hasAnyMarked && isStoredFingerLocallySaneAt(poses, attackIndex, rig.sign, pi) && !phrase && !leap && !_otherCtx.across && (to < 0 || jump !== 0) && nLen <= 3;
    const otherInnerNote = isRight ? notes[0] : notes[nLen - 1];
    const otherGapSemi = _otherCtx.hasNear ? (isRight ? otherInnerNote.midi - _otherCtx.maxMidi : _otherCtx.minMidi - otherInnerNote.midi) : 999;
    const otherCheckRange = _otherCtx.hasNear && (inRange(otherGapSemi, -1, 6) || (otherGapSemi < -1 && nLen === 1 && _isBlackBuf[0] === 1));
    const otherProx = otherCheckRange ? Math.max(0, (10 - otherGapSemi) / 10) : 0;

    // On a long, close dyad the marked inside thumb keeps an idle thumb
    // out of the neighbouring hand's path, even when it plays a black key.
    const innerIdx = isRight ? 0 : nLen - 1;
    const closeThumb = nLen === 2 && inRange(otherGapSemi, 1, 2) && inRange(spanSemitones, 3, 4) &&
      _isBlackBuf[innerIdx] && !_isBlackBuf[1 - innerIdx] && otherInnerNote.finger === 1 &&
      notes[1 - innerIdx].finger === 3 && notes.every(n => n.startBeat === pose.beat && n.durationBeats >= 1) &&
      otherPoses?.some(p => p.beat > pose.beat && p.beat < Math.min(notes[0].release, notes[1].release) &&
        p.notes.some(n => n.startBeat === p.beat && inRange((otherInnerNote.midi - n.midi) * rig.sign, 1, 2)));
    const candidateList = FINGERINGS[rig.hand][nLen] ?? [];
    const candidateMasks = FINGERINGS_MASK[rig.hand][nLen] ?? FINGERINGS_MASK[rig.hand][0];
    const unitPose = pose.spread * WHITE_KEY_PITCH;
    const tightRollLeapPen = trimmedRollPose[pi] === 1 && absJump >= 5 ? 1400 : 380;
    const fastSameKeyCheck = !hasAnySameKey && (from < 0 || to < 0);
    const inwardScale = nLen === 1 && prev?.notes.length === 1 && jump < 0 && absJump <= 2 &&
      pi > 1 && !notes[0].finger && !_hintBuf[0] && dtPose <= 0.65 && prev.beat - poses[pi - 2].beat <= 0.65 &&
      poses[pi - 2].notes.length === 1 && inRange((poses[pi - 2].notes[0].midi - prev.notes[0].midi) * rig.sign, 1, 2);

    for (let ci = 0; ci < candidateList.length; ci++) {
      const fingers = candidateList[ci];
      const candMask = candidateMasks[ci];
      let spanSoftPenalty = _otherCtx.crossedHold && fingers[0] === 1 ? 38 : 0;

      if (hasOverrides) {
        let forbidden = false;
        for (let j = 0; j < nLen; j++) {
          if (options!.forbiddenAssignments?.get(notes[j].id)?.has(fingers[j])) { forbidden = true; break; }
          const ov = options!.penaltyOverrides?.get(notes[j].id)?.get(fingers[j]);
          if (ov !== undefined) spanSoftPenalty += ov;
        }
        if (forbidden && candidateList.length > 1) spanSoftPenalty += 100000;
      }

      if ((_otherCtx.across || _otherCtx.insideFinger) && _isFreshBuf[0] && !concertFingering) {
        const f0 = fingers[0];
        if (_isBlackBuf[0]) {
          if (_otherCtx.across && f0 === 1 && jump !== 0) spanSoftPenalty += 470;
          if (_otherCtx.insideFinger && jump === 0 && f0 === 2) spanSoftPenalty += 70;
        } else if (_otherCtx.insideFinger) {
          if (f0 !== _otherCtx.insideFinger) spanSoftPenalty += 265;
        } else if (f0 < (notes[0].durationBeats <= 0.15 ? 4 : 3)) {
          spanSoftPenalty += 65;
        }
      } else if (nLen === 1 && _otherCtx.adjacentInner && _isFreshBuf[0] && !concertFingering && fingers[0] >= 3 &&
          (absJump >= 10 || (otherGapSemi < -1 && !_otherCtx.across))) {
        spanSoftPenalty += 22;
      }

      if (nLen >= 2) {
        spanSoftPenalty += scoreChordCandidatePenalty(
          pose, fingers, candMask, isRight, activeSpanKeys, spanSemitones, concertFingering, phrase,
          isTightRollStep, isRollBridge[pi] === 1, isRollBuildup[pi] === 1, rolledTriad, hasEarlierStart, dtPose, nextBeatDelta,
        );
      }

      // Prefer 1-3 on adjacent thirds. Keep narrower pairs and mixed
      // black-key grips compact with 2-3 so idle thumbs can tuck away.
      if (_otherCtx.closeDyads && !concertFingering && fingers[1 - innerIdx] === 3) {
        const inner = spanSemitones >= 3 && (!_isBlackBuf[innerIdx] || allBlackCtx) ? 1 : 2;
        if (fingers[innerIdx] === inner) spanSoftPenalty -= 80;
      }
      if (closeThumb && fingers[innerIdx] === 1 && fingers[1 - innerIdx] === notes[1 - innerIdx].finger) {
        _candBlackPens.fill(0);
        spanSoftPenalty -= 64;
      } else if (anyBlack) {
        spanSoftPenalty += scoreBlackKeyCandidatePenalty(notes, fingers, concertFingering, anyWhite, allBlackCtx, spanSemitones, prevDeltaSingle, nextDeltaSingle);
      } else {
        _candBlackPens[0] = 0;
        _candBlackPens[1] = 0;
      }

      if (otherCheckRange) {
        const innerF = isRight ? fingers[0] : fingers[nLen - 1];
        if (otherGapSemi < -1) {
          if (innerF === 1) spanSoftPenalty += 18;
        } else {
          if (otherGapSemi <= 2 && nLen === 2 && spanSemitones <= 2 && notes[0].startBeat === pose.beat && notes[1].startBeat === pose.beat && !_isBlackBuf[0] && !_isBlackBuf[1] && Math.abs(fingers[1] - fingers[0]) === 2) {
            spanSoftPenalty += 160;
          }
          const heavyLim = innerF === 5 ? 6 : innerF === 4 ? 5 : innerF === 3 ? 3 : -99;
          if (otherGapSemi <= heavyLim && !concertFingering && nLen === 1 && (!leap || otherInnerNote.durationBeats >= 1 || (otherGapSemi >= 5 && innerF === 5))) {
            spanSoftPenalty += 420;
          }
          const innerIdle = innerF - 1;
          if (innerIdle >= 2 && otherGapSemi <= (innerIdle >= 3 ? 6 : nLen === 1 ? 4 : 5)) {
            spanSoftPenalty += otherProx * otherProx * (innerIdle - 0.5) * (_otherCtx.adjacentToCrossing ? 4 : 240);
          } else if (innerIdle === 1 && otherGapSemi <= (nLen === 1 ? 3 : 5) && !_isBlackBuf[isRight ? 0 : nLen - 1]) {
            spanSoftPenalty += otherProx * 26;
          }
        }
      }

      // Unified palm-X placement and shape / splay / editorial scoring
      let x = 0;
      let shape = spanSoftPenalty;
      let loSigned = -Infinity;
      let hiSigned = Infinity;
      for (let j = 0; j < nLen; j++) {
        const fj = fingers[j];
        x += _xsBuf[j] - FINGER_SPREAD_X[fj] * rig.sign * 0.9;
        const kx = rig.sign * _xsBuf[j];
        loSigned = Math.max(loSigned, kx - REACH_MAX[fj] * unitPose);
        hiSigned = Math.min(hiSigned, kx - REACH_MIN[fj] * unitPose);
      }
      if (nLen > 1) {
        if (activeSpanX > WHITE_KEY_PITCH * 4.0) x = x * 0.35 + ((_xsBuf[0] + _xsBuf[nLen - 1]) * 0.5 + 0.42 * WHITE_KEY_PITCH * rig.sign) * nLen * 0.65;
        x /= nLen;
      }
      if (loSigned <= hiSigned) {
        x = rig.sign * clampNumber(rig.sign * x, loSigned, hiSigned);
      } else {
        x = rig.sign * 0.5 * (loSigned + hiSigned);
        const excessKeys = (loSigned - hiSigned) * INV_WHITE_KEY_PITCH;
        shape += excessKeys * excessKeys * 2400;
      }
      for (let j = 0; j < nLen; j++) {
        const fj = fingers[j];
        const dx = _xsBuf[j] - (x + FINGER_SPREAD_X[fj] * rig.sign * pose.spread);
        const reach = dx * INV_WHITE_KEY_PITCH;
        shape += reach * reach;
        const maxSplayDx = TAN_ACTIVE_MAX_SPLAY[fj] * (_isBlackBuf[j] ? 0.65 : 0.98);
        if (Math.abs(dx) > maxSplayDx * 1.02) {
          const over = Math.abs(dx) / maxSplayDx - 1.02;
          shape += over * over * 320;
        }
        const h = _hintBuf[j];
        if (h > 0 && fj !== h) shape += 64;
        const marked = notes[j].finger;
        if (marked && fj !== marked) {
          const supported = h === marked || (!phrase && leap && (marked === 1 || marked === 5));
          const saneEd = saneEditorialBase && (nLen === 1 || notes[j].durationBeats > 0.15 || spanSemitones >= 7);
          shape += concertFingering ? 480 : supported ? 16 : saneEd && effBpm <= 120 ? 10 : saneEd ? 4.5 : 0.65;
        }
      }

      let bestOptCost = prev ? Infinity : shape;
      let bestParent = -1;
      if (prev) {
        const prevLen = prev.notes.length;
        const prevNotes = prev.notes;
        const maxBlackRebate = (_candBlackPens[0] !== 0 || _candBlackPens[1] !== 0) && hasAnyBlackPrevRebate ? 948 : 0;
        const isSinglePair = nLen === 1 && prevLen === 1;
        const nj0 = notes[0];
        const pk0 = prevNotes[0];
        const fj0 = fingers[0];
        const sameKeySingle = isSinglePair && nj0.midi === pk0.midi;
        const mRelOkSingle = isSinglePair && pk0.release >= prevMinBeat;
        const gapSingle = isSinglePair ? (_xsBuf[0] - _prevXsBuf[0]) * rig.sign * INV_WHITE_KEY_PITCH : 0;
        const midiOrderReqSingle = isSinglePair ? Math.sign(nj0.midi - pk0.midi) * rig.sign : 0;
        const sameKeyPenSingle = !isSinglePair ? 0 : nj0.id === pk0.id
          ? isBuildupTransition ? 50000 : isTightRollStep ? 8000 : dtPose <= 0.18 && nj0.release - pose.beat > 0.05 ? 2400 : 240
          : _hintBuf[0] > 0 ? 0 : 6;
        const blackSlideSingle = isSinglePair && Math.abs(nj0.midi - pk0.midi) === 1 && rig.sign * (nj0.midi - pk0.midi) < 0 && _prevIsBlackBuf[0] === 1 && !_isBlackBuf[0];
        const sameFingerPenSingle = !concertFingering && from >= 0 && to >= 0 && isConnectedStep && !blackSlideSingle ? 28 : 5;
        const thumbCrossOkSingle = mRelOkSingle && pk0.release <= pose.beat + BEAT_EPS && absJump <= 5;
        const blackThumbOppActive = isSinglePair && !concertFingering && dtPose >= 0.75 && nextBeatDelta >= 0.75 && inRange(absJump, 8, 11);
        const curBlackPinkyCross = isSinglePair && !concertFingering && fj0 === 5 && ((_poseBlackFlags[13] & 1) !== 0 || (_isBlackBuf[0] === 1 && _poseBlackFlags[2] !== 0 && _poseBlackFlags[0] === 0));

        for (let stepIdx = -1; stepIdx < prevCandCount; stepIdx++) {
          const oi = stepIdx < 0 ? prevBestOi : stepIdx;
          if (stepIdx === prevBestOi) continue;
          const costLB = prevCost[oi] + shape;
          if (costLB - maxBlackRebate > bestOptCost) continue;
          const oldFingers = prevCandidateList[oi];
          const blackRebate = maxBlackRebate > 0 ? computeBlackRebate(isSinglePair, pi, oi, rig.sign, isRight, notes, prevNotes, oldFingers, parentBuf) : 0;
          const dx = (x - prevX[oi]) * INV_WHITE_KEY_PITCH;
          let penalty = dx * dx * 0.36;
          let legato = false;

          if (isSinglePair) {
            const fPrev = oldFingers[0];
            if (mRelOkSingle) {
              const fPair = fj0 * 6 + fPrev;
              legato =
                (thumbCrossOkSingle && (
                  (jump > 0 && fj0 === 1 && (fPrev === 3 || fPrev === 4)) ||
                  (jump < 0 && fPrev === 1 && (fj0 === 3 || fj0 === 4 || (absJump <= 4 && fj0 === 2 && !inwardScale)))
                )) ||
                (_fingerOrderSign[fPair] === midiOrderReqSingle && gapSingle <= _reachDiffMax[fPair] && gapSingle >= _reachDiffMin[fPair]);
            }
            if (!legato) penalty += 8;
            penalty += scoreLeapOrStepTransition(fPrev, fj0, jump, absJump, hasOctaveOrWideFast, hasConnectedStepRule, concertFingering, tightRollLeapPen, _hintBuf[0], _prevIsBlackBuf[0] === 1, _isBlackBuf[0] === 1, curBlackPinkyCross || (!concertFingering && fPrev === 5 && _prevIsBlackBuf[0] === 1), true);
            if (sameKeySingle && fj0 !== fPrev) penalty += sameKeyPenSingle;
            else if (!sameKeySingle && fj0 === fPrev) penalty += fj0 === 5 && isConnectedStep && !concertFingering ? 28 : sameFingerPenSingle;
            const blackThumbOpp = blackThumbOppActive && ((jump < 0 && fj0 === 1 && _isBlackBuf[0] && fPrev < 4) || (jump > 0 && fPrev === 1 && _prevIsBlackBuf[0] === 1 && fj0 < 4)) ? 260 : 0;
            const cost = costLB - blackRebate + penalty * connected + blackThumbOpp;
            if (cost < bestOptCost || (cost === bestOptCost && oi < bestParent)) { bestOptCost = cost; bestParent = oi; }
          } else {
            if (prevHasRelOk) {
              for (let k = 0; k < prevLen && !legato; k++) {
                if (_pairRelOk[k] === 0) continue;
                let allMatch = true;
                for (let j = 0; j < nLen; j++) {
                  const idx = j * 5 + k;
                  const fPair = fingers[j] * 6 + oldFingers[k];
                  if (_pairMidiSign[idx] !== _fingerOrderSign[fPair] * rig.sign || _pairGapKeys[idx] > _reachDiffMax[fPair] || _pairGapKeys[idx] < _reachDiffMin[fPair]) {
                    allMatch = false; break;
                  }
                }
                if (allMatch) legato = true;
              }
            }
            if (!legato) penalty += 8;
            if (hasOctaveOrWideFast || hasConnectedStepRule) {
              penalty += scoreLeapOrStepTransition(oldFingers[from], fingers[to], jump, absJump, hasOctaveOrWideFast, hasConnectedStepRule, concertFingering, tightRollLeapPen, _hintBuf[to], _prevIsBlackBuf[from] === 1, _isBlackBuf[to] === 1, false, false);
            } else if (nLen === 2 && prevLen === 2 && isConnectedStep && !concertFingering) {
              const d0 = (notes[0].midi - prevNotes[0].midi) * rig.sign;
              const d1 = (notes[1].midi - prevNotes[1].midi) * rig.sign;
              if (d0 !== 0 && d0 * d1 > 0 && Math.abs(d0) <= 4 && Math.abs(d1) <= 4 && (d0 > 0 ? fingers[0] < oldFingers[0] : fingers[0] > oldFingers[0]) && (d1 > 0 ? fingers[1] < oldFingers[1] : fingers[1] > oldFingers[1])) {
                penalty += 115;
              }
            }
            const sharedMask = candMask & prevCandidateMasks[oi];
            if (fastSameKeyCheck) {
              if (sharedMask !== 0) penalty += POPCOUNT64[sharedMask] * 5 + ((sharedMask & 32) !== 0 && isConnectedStep && !concertFingering ? 23 : 0);
            } else if (hasAnySameKey || sharedMask !== 0) {
              for (let j = 0; j < nLen; j++) {
                const fj = fingers[j];
                const base = j * 5;
                for (let k = 0; k < prevLen; k++) {
                  const idx = base + k;
                  if (_pairSameKeyFlag[idx] === 1) { if (fj !== oldFingers[k]) penalty += _pairSameKeyDiffFPen[idx]; }
                  else if (fj === oldFingers[k]) penalty += fj === 5 && isConnectedStep && !concertFingering ? Math.max(28, _pairDiffKeySameFPen[idx]) : _pairDiffKeySameFPen[idx];
                }
              }
            }
            const cost = costLB - blackRebate + penalty * connected;
            if (cost < bestOptCost || (cost === bestOptCost && oi < bestParent)) { bestOptCost = cost; bestParent = oi; }
          }
        }
      }
      curCost[ci] = bestOptCost;
      curX[ci] = x;
      const slot = (pi << 4) | ci;
      parentBuf[slot] = bestParent;
      xBuf[slot] = x;
    }

    const tmpCost = prevCost; prevCost = curCost; curCost = tmpCost;
    const tmpX = prevX; prevX = curX; curX = tmpX;
    prevCandCount = candidateList.length;
    prevBestOi = 0;
    for (let bi = 1; bi < prevCandCount; bi++) if (prevCost[bi] < prevCost[prevBestOi]) prevBestOi = bi;
    prevCandidateList = candidateList;
    prevCandidateMasks = candidateMasks;
    prev = pose;
    for (let j = 0; j < nLen; j++) { _prevXsBuf[j] = _xsBuf[j]; _prevIsBlackBuf[j] = _isBlackBuf[j]; }
  }

  if (prevCandCount === 0) return;
  let curCi = 0;
  for (let i = 1; i < prevCandCount; i++) if (prevCost[i] < prevCost[curCi]) curCi = i;
  for (let i = poses.length - 1; i >= 0 && curCi >= 0; i--) {
    const pose = poses[i];
    const slot = (i << 4) | curCi;
    pose.x = xBuf[slot];
    const bestFingers = FINGERINGS[rig.hand][pose.notes.length][curCi];
    for (let j = 0; j < pose.notes.length; j++) pose.notes[j].finger = bestFingers[j];
    pose.blackShift = computePoseBlackShiftScalar(pose.notes, bestFingers);
    curCi = parentBuf[slot];
  }
  if (!options?.skipPreprocess) {
    planTransfers(poses, rig.sign, song);
    if (otherPoses && !concertFingering) {
      clearInterleavedChords(poses, otherPoses, rig.sign, song);
      repositionHolds(poses, otherPoses, rig.sign, effBpm);
    }
  }
}

export function finalizeDisplaySongNotes(song: SongDefinition, leftPoses: readonly HandPose[], rightPoses: readonly HandPose[]): SongDefinition {
  const attacks = new Map<string, FingerNumber>();
  const assignedHands = new Map<string, Hand>();
  for (const [hand, poses] of [['left', leftPoses], ['right', rightPoses]] as const) {
    const isRight = hand === 'right';
    for (const pose of poses) {
      for (const n of pose.notes) {
        if (Math.abs(n.startBeat - pose.beat) < BEAT_EPS) {
          attacks.set(n.id, n.finger);
          assignedHands.set(n.id, hand);
        }
      }
    }
    for (let pi = 0; pi < poses.length; pi++) {
      const pose = poses[pi];
      const ns = pose.notes;
      if (ns.length < 3 || ns[ns.length - 1].midi - ns[0].midi > 14) continue;
      const t = measureNotesTiming(ns, pose.beat);
      const spread = t.maxStart - t.minStart;
      if (t.freshCount !== 1 || spread < 0.015 - BEAT_EPS || spread > 0.32 + BEAT_EPS || t.maxEnd - t.minEnd > 0.3 + BEAT_EPS || Math.abs(t.maxStart - pose.beat) >= BEAT_EPS) continue;
      let mono = true;
      for (let m = 1; m < ns.length; m++) {
        const fA = attacks.get(ns[m - 1].id) ?? ns[m - 1].finger;
        const fB = attacks.get(ns[m].id) ?? ns[m].finger;
        if (isRight ? fB <= fA : fB >= fA) { mono = false; break; }
      }
      if (mono) continue;
      const prevPose = pi > 0 ? poses[pi - 1] : null;
      const droppedPrev = prevPose ? prevPose.notes.filter((pn) => findContactIdx(ns, pn.id) < 0) : [];
      if (droppedPrev.length === 0) {
        for (const n of ns) attacks.set(n.id, n.finger);
      } else {
        const boundF = isRight ? Math.max(...droppedPrev.map((d) => attacks.get(d.id) ?? d.finger)) : Math.min(...droppedPrev.map((d) => attacks.get(d.id) ?? d.finger));
        if (isRight ? boundF + ns.length <= 5 : boundF - ns.length >= 1) {
          for (let m = 0; m < ns.length; m++) attacks.set(ns[m].id, (isRight ? boundF + 1 + m : boundF - 1 - m) as FingerNumber);
        } else if (prevPose) {
          const unionMap = new Map<string, NoteEvent>();
          for (const pn of prevPose.notes) unionMap.set(pn.id, pn);
          for (const cn of ns) unionMap.set(cn.id, cn);
          const union = Array.from(unionMap.values()).sort((a, b) => a.midi - b.midi);
          if (union.length <= 5) {
            for (let m = 0; m < union.length; m++) attacks.set(union[m].id, (isRight ? 1 + m : 5 - m) as FingerNumber);
          } else {
            for (const n of ns) if (Math.abs(n.startBeat - pose.beat) < BEAT_EPS) attacks.set(n.id, n.finger);
          }
        }
      }
    }
  }
  return {
    ...song,
    notes: song.notes.map((n) => {
      const finger = attacks.get(n.id);
      const hand = assignedHands.get(n.id) ?? n.hand;
      return finger && (finger !== n.finger || hand !== n.hand) ? { ...n, hand, finger } : n;
    }),
  };
}

// ---------------------------------------------------------------------------
// Stage 3: Pure-TS 3D Analytical IK Verification & Closed-Loop Local Re-solve
// ---------------------------------------------------------------------------

const _verifyChainsL = makeZeroHandChains();
const _verifyChainsR = makeZeroHandChains();
const _verifyPalmL: Vec3Like = { x: 0, y: 0, z: 0 };
const _verifyPalmR: Vec3Like = { x: 0, y: 0, z: 0 };
const _verifyRotL = { pitch: 0, yaw: 0, roll: 0 };
const _verifyRotR = { pitch: 0, yaw: 0, roll: 0 };

function evalTwoHandIK(
  beat: number,
  lBox: HandCorridorBox | undefined, lPose: PoseSegment | undefined,
  rBox: HandCorridorBox | undefined, rPose: PoseSegment | undefined,
): IKDefectReport[] {
  const lRes = lBox || lPose
    ? solveWorldChainsFromCorridor('left', lBox, lPose, _verifyChainsL, _verifyPalmL, _verifyRotL)
    : { spreadX: 1, activeNotes: [] as readonly PlannedNote[] };
  const rRes = rBox || rPose
    ? solveWorldChainsFromCorridor('right', rBox, rPose, _verifyChainsR, _verifyPalmR, _verifyRotR)
    : { spreadX: 1, activeNotes: [] as readonly PlannedNote[] };
  return verifyTwoHandPoseIK(beat, _verifyChainsL, _verifyChainsR, lRes.activeNotes, rRes.activeNotes, _verifyPalmL, _verifyPalmR, _verifyRotL, _verifyRotR, lRes.spreadX, rRes.spreadX).defects;
}

function lowerBoundPoseBeat(poses: readonly PoseSegment[], beat: number): number {
  let lo = 0;
  let hi = poses.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (poses[mid].beat < beat) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function mergeRawWindows(raw: [number, number][]): [number, number][] {
  if (raw.length === 0) return [];
  raw.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [raw[0]];
  for (let i = 1; i < raw.length; i++) {
    const last = merged[merged.length - 1];
    if (raw[i][0] <= last[1] + 1) { if (raw[i][1] > last[1]) last[1] = raw[i][1]; }
    else merged.push(raw[i]);
  }
  return merged;
}

const mergeBeatWindows = (defects: readonly IKDefectReport[]): [number, number][] =>
  mergeRawWindows(defects.map((d) => [Math.max(0, d.beat - LOCAL_WINDOW_BEATS), d.beat + LOCAL_WINDOW_BEATS]));

function findPoseForBeatAndIds(poses: readonly PoseSegment[], beat: number, noteIds: readonly string[]): PoseSegment | undefined {
  if (poses.length === 0) return undefined;
  const best = Math.max(0, lowerBoundPoseBeat(poses, beat + BEAT_EPS) - 1);
  if (noteIds.length > 0) {
    const pBest = poses[best];
    if (noteIds.every((id) => findContactIdx(pBest.notes, id) >= 0)) return pBest;
    for (let i = best; i >= 0 && poses[i].beat >= beat - 8; i--) {
      const n = findContact(poses[i].notes, noteIds[0]);
      if (n && Math.abs(n.startBeat - poses[i].beat) <= BEAT_EPS) return poses[i];
    }
  }
  return poses[best];
}

function isActiveNotesHazard(notes: readonly PlannedNote[], isRight: boolean): boolean {
  const nLen = notes.length;
  if (nLen === 0) return false;
  if (nLen === 1) return midiIsBlack(notes[0].midi) === 1 && notes[0].finger === 1;
  let hasWhite = false;
  let thumbOnBlack = false;
  let prevBlk = 0;
  for (let i = 0; i < nLen; i++) {
    const n = notes[i];
    const blk = midiIsBlack(n.midi);
    if (blk) { if (n.finger === 1) thumbOnBlack = true; }
    else hasWhite = true;
    if (i > 0) {
      const prev = notes[i - 1];
      const df = Math.abs(n.finger - prev.finger);
      const dm = n.midi - prev.midi;
      if ((isRight ? n.finger <= prev.finger : n.finger >= prev.finger) || (df >= 2 && dm <= 1) || (df >= 3 && dm <= 3) || (dm <= 1 && blk !== prevBlk)) return true;
    }
    prevBlk = blk;
  }
  return thumbOnBlack && hasWhite && notes[nLen - 1].midi - notes[0].midi <= 7;
}

const isHazardKnot = (l: readonly PlannedNote[], r: readonly PlannedNote[]): boolean =>
  isActiveNotesHazard(l, false) || isActiveNotesHazard(r, true) ||
  (l.length > 0 && r.length > 0 && r[0].midi - l[l.length - 1].midi <= 3 && r[r.length - 1].midi >= l[0].midi && (r[0].finger >= 3 || l[l.length - 1].finger >= 3));

const hasActiveNotesAtBeat = (pose: PoseSegment, beat: number): boolean => pose.notes.some((n) => n.release > beat + BEAT_EPS);
const beatInWindows = (beat: number, windows?: readonly [number, number][]): boolean =>
  !windows || windows.length === 0 || windows.some((w) => beat >= w[0] - BEAT_EPS && beat <= w[1] + BEAT_EPS);

function isActionableIKDefect(d: IKDefectReport, lp: PoseSegment | undefined, rp: PoseSegment | undefined): boolean {
  if (d.defectKind === 'sameKeyMultiFinger' || d.defectKind === 'thumbFingerIllegalCross' || d.defectKind === 'nonThumbOrderInversion' || d.defectKind === 'upcomingPrepCross') return true;
  const pose = d.hand === 'left' ? lp : rp;
  if (d.defectKind === 'tipLateralCrowding' || d.defectKind === 'fingerCapsuleSelfIntersect') {
    if (d.severity <= (d.defectKind === 'tipLateralCrowding' ? 0 : 0.008) || d.conflictingNoteIds.length < 2) return false;
    if (pose && pose.notes.length >= 5 && pose.notes.every((n, i, arr) => i === 0 || (d.hand === 'right' ? n.finger > arr[i - 1].finger : n.finger < arr[i - 1].finger))) return false;
    if (pose && d.conflictingNoteIds.length === 2) {
      const a = findContact(pose.notes, d.conflictingNoteIds[0]);
      const b = findContact(pose.notes, d.conflictingNoteIds[1]);
      if (a && b && Math.abs(a.midi - b.midi) === 1) {
        if (Math.abs(a.finger - b.finger) === 1 && a.finger >= 2 && b.finger >= 2 && d.severity <= 0.085) return false;
        if (d.severity <= 0.035 && Math.min(a.startBeat, b.startBeat) < Math.max(a.startBeat, b.startBeat) - BEAT_EPS) return false;
      }
    }
    return true;
  }
  if (d.defectKind === 'activeFloat') return d.severity > 0.045;
  if (d.defectKind === 'outOfBoundsZ') return (!pose || pose.notes.length < 5) && d.conflictingNoteIds.length > 0;
  if (d.defectKind === 'activeBlackKeySideClip') {
    if (d.severity <= 0.012) return false;
    if (d.severity > 0.075 && d.conflictingNoteIds.length > 0) return true;
    return !!pose && pose.notes.length >= 2 && pose.notes[pose.notes.length - 1].midi - pose.notes[0].midi <= 7 && !pose.notes.some((n) => n.reassigned) && !(pose.notes[0].startBeat < pose.beat - BEAT_EPS && pose.beat - pose.notes[0].startBeat <= 0.08) && pose.notes.some((n) => n.finger === 1 && midiIsBlack(n.midi) !== 0);
  }
  if (d.defectKind === 'twoHandCollision') {
    if (d.severity <= 0.015 || !lp || !rp || !hasActiveNotesAtBeat(lp, d.beat) || !hasActiveNotesAtBeat(rp, d.beat)) return false;
    const pose2 = d.hand === 'left' ? lp : rp;
    const inner = d.hand === 'right' ? pose2.notes[0] : pose2.notes[pose2.notes.length - 1];
    if (!inner || inner.finger < 3) return false;
    const [lMin, lMax] = [lp.notes[0]?.midi ?? 999, lp.notes[lp.notes.length - 1]?.midi ?? -999];
    const [rMin, rMax] = [rp.notes[0]?.midi ?? 999, rp.notes[rp.notes.length - 1]?.midi ?? -999];
    const shallowCross = d.hand === 'right' && pose2.notes.length === 1 && rMax < lMin && lMin - rMax <= 2 && inner.finger >= 2;
    if ((rMax < lMin && !shallowCross) || (!shallowCross && rMin < lMax - 1 && (lMin <= rMin || pose2.notes.length === 1))) return false;
    return shallowCross || rMin - lMax <= 3;
  }
  return false;
}

function verifyPlanIK(plan: TwoHandTrajectoryPlan, leftPoses: readonly PoseSegment[], rightPoses: readonly PoseSegment[], windows?: readonly [number, number][]): IKDefectReport[] {
  const defects: IKDefectReport[] = [];
  const knots = plan.left.knots.length > 0 ? plan.left.knots : plan.right.knots;
  if (knots.length > 0) {
    let lastBeat = -Infinity;
    let lastL = -1;
    let lastR = -1;
    const seenPassing = new Set<string>();
    for (const k of knots) {
      if (!beatInWindows(k.beat, windows)) continue;
      const lCnt = k.left.activeNotes.length;
      const rCnt = k.right.activeNotes.length;
      if ((lCnt === 0 && rCnt === 0) || (k.beat - lastBeat < 0.08 && lCnt === lastL && rCnt === lastR) || !isHazardKnot(k.left.activeNotes, k.right.activeNotes)) continue;
      let passKey = '';
      if (lCnt + rCnt <= 8) {
        for (const n of k.left.activeNotes) passKey += `L${n.midi}@${n.finger}`;
        passKey += `:${Math.round(k.left.preferredX * 10)},${Math.round(k.left.preferredZ * 10)}|`;
        for (const n of k.right.activeNotes) passKey += `R${n.midi}@${n.finger}`;
        passKey += `:${Math.round(k.right.preferredX * 10)},${Math.round(k.right.preferredZ * 10)}`;
        if (seenPassing.has(passKey)) continue;
      }
      lastBeat = k.beat; lastL = lCnt; lastR = rCnt;
      const found = evalTwoHandIK(k.beat, k.left, undefined, k.right, undefined);
      if (found.length === 0 && passKey) seenPassing.add(passKey);
      else for (const d of found) defects.push(d);
    }
    return defects;
  }
  const beats = [...leftPoses.map((p) => p.beat), ...rightPoses.map((p) => p.beat)].sort((a, b) => a - b);
  for (let bi = 0, li = 0, ri = 0; bi < beats.length; bi++) {
    const beat = beats[bi];
    if ((bi > 0 && Math.abs(beat - beats[bi - 1]) <= BEAT_EPS) || !beatInWindows(beat, windows)) continue;
    while (li + 1 < leftPoses.length && leftPoses[li + 1].beat <= beat + BEAT_EPS) li++;
    while (ri + 1 < rightPoses.length && rightPoses[ri + 1].beat <= beat + BEAT_EPS) ri++;
    const lp = leftPoses[li] && Math.abs(leftPoses[li].beat - beat) <= BEAT_EPS ? leftPoses[li] : undefined;
    const rp = rightPoses[ri] && Math.abs(rightPoses[ri].beat - beat) <= BEAT_EPS ? rightPoses[ri] : undefined;
    if (!isHazardKnot(lp?.notes ?? [], rp?.notes ?? [])) continue;
    for (const d of evalTwoHandIK(beat, undefined, lp, undefined, rp)) defects.push(d);
  }
  return defects;
}

function recordDefectOverrides(defects: readonly IKDefectReport[], leftPoses: readonly PoseSegment[], rightPoses: readonly PoseSegment[], feedback: ClosedLoopIKFeedback): boolean {
  let added = false;
  const penalize = (noteId: string, finger: FingerNumber, amount: number) => {
    let map = feedback.penaltyOverrides.get(noteId);
    if (!map) { map = new Map(); feedback.penaltyOverrides.set(noteId, map); }
    if (amount > (map.get(finger) ?? 0)) { map.set(finger, amount); added = true; }
  };
  const forbid = (noteId: string, finger: FingerNumber) => {
    let set = feedback.forbiddenAssignments.get(noteId);
    if (!set) { set = new Set(); feedback.forbiddenAssignments.set(noteId, set); }
    if (!set.has(finger)) {
      if (set.size < 2) { set.add(finger); added = true; }
      else penalize(noteId, finger, 900);
    }
  };
  const requiresWideAnchor = (poses: readonly PoseSegment[], noteId: string, hand: Hand, finger: FingerNumber): boolean => {
    if (finger !== 1 && finger !== 5) return false;
    return poses.some((p) => {
      if (!inRange(p.notes.length, 2, 4)) return false;
      const [lo, hi] = [p.notes[0], p.notes[p.notes.length - 1]];
      if (((finger === 1) === (hand === 'right') ? lo : hi).id !== noteId) return false;
      const spanSt = hi.midi - lo.midi;
      const spanKeys = (midiKeyX(hi.midi) - midiKeyX(lo.midi)) * INV_WHITE_KEY_PITCH;
      return spanSt >= 10 || (finger === 1 ? spanKeys >= 5.0 : p.notes.length >= 3 && (spanSt >= 8 || spanKeys >= 4.5));
    });
  };

  const seenBlackSide = new Set<string>();
  for (const d of defects) {
    const poses = d.hand === 'left' ? leftPoses : rightPoses;
    const pose = findPoseForBeatAndIds(poses, d.beat, d.conflictingNoteIds);
    if (!pose) continue;
    const poseSpan = pose.notes.length >= 2 ? pose.notes[pose.notes.length - 1].midi - pose.notes[0].midi : 0;

    if (d.defectKind === 'activeBlackKeySideClip' || d.defectKind === 'outOfBoundsZ') {
      for (const nid of d.conflictingNoteIds) {
        const note = findContact(pose.notes, nid);
        if (!note || (pose.notes.length >= 3 && poseSpan >= 8 && (note.finger === 1 || note.finger === 5) && !midiIsBlack(note.midi)) || requiresWideAnchor(poses, nid, d.hand, note.finger)) continue;
        const sk = `${nid}:${note.finger}`;
        if (!seenBlackSide.has(sk)) {
          seenBlackSide.add(sk);
          if ((feedback.penaltyOverrides.get(nid)?.get(note.finger) ?? 0) >= 240) forbid(nid, note.finger);
          else penalize(nid, note.finger, 520);
        }
      }
      for (const n of pose.notes) {
        if (n.finger === 1 && midiIsBlack(n.midi) && !requiresWideAnchor(poses, n.id, d.hand, 1)) {
          penalize(n.id, 1, (feedback.penaltyOverrides.get(n.id)?.get(1) ?? 0) >= 1400 ? 2600 : 1400);
        }
      }
    } else if (d.defectKind === 'activeFloat') {
      for (const nid of d.conflictingNoteIds) {
        const note = findContact(pose.notes, nid);
        if (note) penalize(nid, note.finger, 320);
      }
    } else if (d.defectKind === 'twoHandCollision') {
      const innerNote = pose.notes[d.hand === 'right' ? 0 : pose.notes.length - 1];
      if (!innerNote || innerNote.finger < 2) continue;
      const prevPen = feedback.penaltyOverrides.get(innerNote.id)?.get(innerNote.finger) ?? 0;
      if (pose.notes.length === 1) {
        const pen = prevPen >= 1200 ? 3200 : prevPen >= 480 ? 1400 : d.severity > 0.045 ? 600 : 420;
        if (innerNote.finger === 2 && !midiIsBlack(innerNote.midi)) penalize(innerNote.id, 2, pen);
        penalize(innerNote.id, 3, pen); penalize(innerNote.id, 4, pen); penalize(innerNote.id, 5, pen);
        const pi = poses.indexOf(pose);
        const handSign = d.hand === 'right' ? 1 : -1;
        const guardAdjLeap = (adjPose: PoseSegment | undefined, dt: number, leapStep: number) => {
          if (!adjPose || dt > 0.600001 || adjPose.notes.length !== 1 || leapStep < 5) return;
          penalize(innerNote.id, 1, pen);
          const minF = (midiIsBlack(adjPose.notes[0].midi) && leapStep < 10 ? 3 : 2) as FingerNumber;
          if (adjPose.notes[0].finger >= minF) for (let pf = minF; pf <= 5; pf = (pf + 1) as FingerNumber) penalize(adjPose.notes[0].id, pf, pen);
        };
        if (pi > 0) guardAdjLeap(poses[pi - 1], pose.beat - poses[pi - 1].beat, (innerNote.midi - poses[pi - 1].notes[0].midi) * handSign);
        if (pi + 1 < poses.length) guardAdjLeap(poses[pi + 1], poses[pi + 1].beat - pose.beat, -(poses[pi + 1].notes[0].midi - innerNote.midi) * handSign);
      } else if (innerNote.finger >= 3) {
        penalize(innerNote.id, innerNote.finger, prevPen >= 1400 ? 3200 : prevPen >= 640 ? 1500 : d.severity > 0.1 ? 650 : 320);
      }
    } else if (
      d.defectKind === 'fingerCapsuleSelfIntersect' || d.defectKind === 'tipLateralCrowding' ||
      d.defectKind === 'sameKeyMultiFinger' || d.defectKind === 'thumbFingerIllegalCross' ||
      d.defectKind === 'nonThumbOrderInversion' || d.defectKind === 'upcomingPrepCross'
    ) {
      const hardConflict = d.defectKind === 'sameKeyMultiFinger' || d.defectKind === 'thumbFingerIllegalCross' || d.defectKind === 'nonThumbOrderInversion' || (d.defectKind === 'fingerCapsuleSelfIntersect' && d.conflictingNoteIds.length >= 2);
      if (hardConflict && d.conflictingNoteIds.length > 0) {
        const nA = d.conflictingNoteIds.length === 2 ? findContact(pose.notes, d.conflictingNoteIds[0]) : undefined;
        const nB = d.conflictingNoteIds.length === 2 ? findContact(pose.notes, d.conflictingNoteIds[1]) : undefined;
        const tightSecond = d.defectKind === 'fingerCapsuleSelfIntersect' && pose.notes.length >= 4 && poseSpan >= 10 && !!nA && !!nB && Math.abs(nA.midi - nB.midi) <= 2 && Math.abs(nA.finger - nB.finger) === 1;
        for (const nid of d.conflictingNoteIds) {
          const note = findContact(pose.notes, nid);
          if (!note || (pose.notes.length >= 3 && poseSpan >= 8 && (note.finger === 1 || note.finger === 5)) || requiresWideAnchor(poses, nid, d.hand, note.finger)) continue;
          if (tightSecond) penalize(nid, note.finger, 180);
          else forbid(nid, note.finger);
        }
        if (d.defectKind === 'nonThumbOrderInversion' && d.conflictingNoteIds.length < 2 && pose.notes.length >= 2) {
          for (const note of pose.notes) if (note.finger !== 1 && !d.conflictingNoteIds.includes(note.id)) penalize(note.id, note.finger, 240);
        }
      } else if (d.conflictingNoteIds.length > 0) {
        for (const nid of d.conflictingNoteIds) {
          const note = findContact(pose.notes, nid);
          if (!note || requiresWideAnchor(poses, nid, d.hand, note.finger)) continue;
          if (d.defectKind === 'tipLateralCrowding' && note.finger === 1 && midiIsBlack(note.midi)) forbid(nid, 1);
          else penalize(nid, note.finger, 240);
        }
      } else if (d.defectKind !== 'fingerCapsuleSelfIntersect' && d.defectKind !== 'tipLateralCrowding') {
        for (const n of pose.notes) {
          if (d.conflictingFingers.includes(n.finger)) penalize(n.id, n.finger, 260);
          else if (d.defectKind === 'thumbFingerIllegalCross' && n.finger === 2) forbid(n.id, 2);
        }
      }
    }
  }
  return added;
}

function slicePosesByRange(poses: readonly PoseSegment[], startBeat: number, endBeat: number): PoseSegment[] {
  const out: PoseSegment[] = [];
  for (let i = lowerBoundPoseBeat(poses, startBeat - BEAT_EPS); i < poses.length && poses[i].beat <= endBeat + BEAT_EPS; i++) out.push(poses[i]);
  return out;
}

function slicePosesByWindows(poses: readonly PoseSegment[], windows: readonly [number, number][]): PoseSegment[] {
  if (windows.length === 0 || poses.length === 0) return [];
  const out: PoseSegment[] = [];
  for (let i = lowerBoundPoseBeat(poses, windows[0][0] - BEAT_EPS), wi = 0; i < poses.length && wi < windows.length; i++) {
    while (wi < windows.length && poses[i].beat > windows[wi][1] + BEAT_EPS) wi++;
    if (wi < windows.length && poses[i].beat >= windows[wi][0] - BEAT_EPS) out.push(poses[i]);
  }
  return out;
}

function reSolveLocalPhraseWindow(
  hand: Hand, poses: PoseSegment[], otherPoses: readonly PoseSegment[],
  winStart: number, winEnd: number, songLike: PlanSongLike, feedback: ClosedLoopIKFeedback,
): boolean {
  if (poses.length === 0) return false;
  let lo = Math.max(0, lowerBoundPoseBeat(poses, winStart - 2) - 1);
  for (let pad = 0; lo > 0 && pad < 16 && poses[lo].notes.some((n) => n.startBeat < poses[lo].beat - BEAT_EPS); pad++) lo--;
  let hi = lo;
  while (hi + 1 < poses.length && poses[hi + 1].beat <= winEnd + 2) hi++;
  hi = Math.min(poses.length - 1, hi + 1);
  for (let pad = 0; hi + 1 < poses.length && pad < 16 && poses[hi + 1].notes.some((n) => n.startBeat < poses[hi + 1].beat - BEAT_EPS); pad++) hi++;
  if (hi < lo) return false;

  const slice = poses.slice(lo, hi + 1);
  const prevFingers: FingerNumber[] = [];
  for (const p of slice) for (const n of p.notes) prevFingers.push(n.finger);

  let localForbidden: Map<string, Set<FingerNumber>> | ReadonlyMap<string, ReadonlySet<FingerNumber>> = feedback.forbiddenAssignments;
  if (slice.length > 0) {
    let copied: Map<string, Set<FingerNumber>> | null = null;
    for (const n of slice[0].notes) {
      if (n.startBeat < slice[0].beat - BEAT_EPS && inRange(n.finger, 1, 5) && !feedback.forbiddenAssignments.get(n.id)?.has(n.finger)) {
        if (!copied) { copied = new Map(); feedback.forbiddenAssignments.forEach((set, id) => copied!.set(id, new Set(set))); }
        const locked = copied.get(n.id) ?? new Set<FingerNumber>();
        copied.set(n.id, locked);
        for (let f = 1 as FingerNumber; f <= 5; f = (f + 1) as FingerNumber) if (f !== n.finger) locked.add(f);
      }
    }
    if (copied) localForbidden = copied;
  }

  const sign: 1 | -1 = hand === 'right' ? 1 : -1;
  planFingersForRig({ hand, sign, poses: slice }, songLike, slicePosesByRange(otherPoses, Math.max(0, winStart - 6), winEnd + 6) as HandPose[], {
    forbiddenAssignments: localForbidden, penaltyOverrides: feedback.penaltyOverrides, skipPreprocess: true,
  });

  const solvedById = new Map<string, FingerNumber>();
  for (const p of slice) for (const n of p.notes) if (Math.abs(n.startBeat - p.beat) < BEAT_EPS) solvedById.set(n.id, n.finger);
  for (let i = hi + 1; i < poses.length; i++) {
    const ns = poses[i].notes;
    let touched = false;
    for (let j = 0; j < ns.length; j++) {
      const f = solvedById.get(ns[j].id);
      if (f && ns[j].startBeat < poses[i].beat - BEAT_EPS) {
        if ((j === 0 || (sign === 1 ? f > ns[j - 1].finger : f < ns[j - 1].finger)) && (j + 1 >= ns.length || (sign === 1 ? f < ns[j + 1].finger : f > ns[j + 1].finger))) {
          ns[j].finger = f;
        }
        touched = true;
      }
    }
    if (!touched) break;
  }
  let pIdx = 0;
  for (const p of slice) for (const n of p.notes) if (n.finger !== prevFingers[pIdx++]) return true;
  return false;
}

function collectFailingHazardWindows(leftPoses: readonly PoseSegment[], rightPoses: readonly PoseSegment[], maxRawWindows = Infinity): [number, number][] {
  const raw: [number, number][] = [];
  const isTwoHandNear = (lp: PoseSegment | undefined, rp: PoseSegment | undefined) => {
    if (!lp || !rp || !lp.notes.length || !rp.notes.length) return false;
    const [lMin, lMax] = [lp.notes[0].midi, lp.notes[lp.notes.length - 1].midi];
    const [rMin, rMax] = [rp.notes[0].midi, rp.notes[rp.notes.length - 1].midi];
    if (rMin - lMax > 3) return false;
    const notDeepCross = !(rMin < lMax - 1 && (lMin <= rMin || rp.notes.length === 1));
    return (rMax >= lMin && notDeepCross && (rp.notes[0].finger >= 3 || lp.notes[lp.notes.length - 1].finger >= 3)) ||
      (rp.notes.length === 1 && rMin < lMin && lMin - rMin <= 2 && rp.notes[0].finger >= 2);
  };
  const scanHand = (primary: readonly PoseSegment[], other: readonly PoseSegment[], isRight: boolean) => {
    const singleMemo = new Map<number, boolean>();
    const multiMemo = new Map<string, boolean>();
    for (let i = 0, oi = 0, lastBeat = -Infinity; i < primary.length && raw.length < maxRawWindows; i++) {
      const pp = primary[i];
      if (pp.beat <= lastBeat + 4) continue;
      while (oi + 1 < other.length && other[oi + 1].beat <= pp.beat + BEAT_EPS) oi++;
      if (isRight && other[oi] && Math.abs(other[oi].beat - pp.beat) <= BEAT_EPS) continue;
      const op = other[oi] && other[oi].beat <= pp.beat + BEAT_EPS && hasActiveNotesAtBeat(other[oi], pp.beat) ? other[oi] : undefined;
      const lp = isRight ? op : pp;
      const rp = isRight ? pp : op;
      const near2H = isTwoHandNear(lp, rp);
      if (!isActiveNotesHazard(pp.notes, isRight) && !near2H) continue;

      let fails = false;
      if (!near2H) {
        const evalSingleSide = () => evalTwoHandIK(pp.beat, undefined, isRight ? undefined : pp, undefined, isRight ? pp : undefined).some((d) => isActionableIKDefect(d, isRight ? undefined : pp, isRight ? pp : undefined));
        if (pp.notes.length === 1) {
          const key = ((pp.notes[0].midi & 127) << 20) | ((pp.notes[0].finger & 7) << 17) | ((Math.round(pp.spread * 20) & 63) << 11) | ((Math.round((pp.blackShift + 1) * 20) & 63) << 5);
          fails = singleMemo.get(key) ?? (singleMemo.set(key, evalSingleSide()), singleMemo.get(key)!);
        } else {
          let key = `${Math.round(pp.x * 20)}:${Math.round(pp.spread * 20)}:${Math.round((pp.blackShift + 1) * 20)}`;
          for (const n of pp.notes) key += `,${n.midi}@${n.finger}`;
          fails = multiMemo.get(key) ?? (multiMemo.set(key, evalSingleSide()), multiMemo.get(key)!);
        }
      } else {
        fails = evalTwoHandIK(pp.beat, undefined, lp, undefined, rp).some((d) => isActionableIKDefect(d, lp, rp));
      }
      if (fails) { lastBeat = pp.beat; raw.push([Math.max(0, pp.beat - 3.0), pp.beat + 3.0]); }
    }
  };
  scanHand(leftPoses, rightPoses, false);
  scanHand(rightPoses, leftPoses, true);
  return mergeRawWindows(raw);
}

const shiftPosesForWindow = (poses: readonly PoseSegment[], shift: number): PoseSegment[] =>
  poses.map((p) => ({ ...p, beat: p.beat - shift, notes: p.notes.map((n) => ({ ...n, startBeat: n.startBeat - shift, release: n.release - shift })) }));

export class FingeringEngine {
  public lastIKDefects: IKDefectReport[] = [];
  public lastResolveIterations = 0;
  private readonly localPlanner = new TrajectoryPlanner();

  public solveHand(problem: FingeringProblem): FingeringSolution {
    const sign: 1 | -1 = problem.hand === 'right' ? 1 : -1;
    const poses = problem.poses ?? buildTwoHandPosesForSong(problem.notes, problem.hand, problem.song?.pedalEvents)[problem.hand === 'left' ? 'leftPoses' : 'rightPoses'];
    const songLike: PlanSongLike = problem.song?.notes ? problem.song : { bpm: problem.song?.bpm ?? problem.bpm, pedalEvents: problem.song?.pedalEvents ?? [], notes: problem.notes };
    planFingersForRig({ hand: problem.hand, sign, poses }, songLike, problem.otherPoses, { forbiddenAssignments: problem.forbiddenAssignments, penaltyOverrides: problem.penaltyOverrides, skipPreprocess: false });
    const fingerById = new Map<string, FingerNumber>();
    for (const p of poses) for (const n of p.notes) if (Math.abs(n.startBeat - p.beat) < BEAT_EPS) fingerById.set(n.id, n.finger);
    return {
      notes: problem.notes.map((n) => { const f = fingerById.get(n.id); return f && f !== n.finger ? { ...n, finger: f } : n; }),
      poses,
      unnaturalFlags: 0,
    };
  }

  public solveTwoHands(leftNotes: PlannedNote[], rightNotes: PlannedNote[], bpm: number, feedback?: ClosedLoopIKFeedback | null, song?: PlanSongLike): { leftPoses: PoseSegment[]; rightPoses: PoseSegment[] } {
    const combined = [...leftNotes, ...rightNotes].sort((a, b) => a.startBeat - b.startBeat);
    const { leftPoses, rightPoses } = buildTwoHandPosesForSong(combined, 'both', song?.pedalEvents);
    const songLike: PlanSongLike = song?.notes ? song : { bpm: song?.bpm ?? bpm, pedalEvents: song?.pedalEvents ?? [], notes: combined };
    const opts = feedback ? { forbiddenAssignments: feedback.forbiddenAssignments, penaltyOverrides: feedback.penaltyOverrides, skipPreprocess: false } : undefined;
    planFingersForRig({ hand: 'left', sign: -1, poses: leftPoses }, songLike, rightPoses, opts);
    planFingersForRig({ hand: 'right', sign: 1, poses: rightPoses }, songLike, leftPoses, opts);
    if (hasConcertFingering(songLike)) {
      planHandOffs(leftPoses, rightPoses, -1);
      planHandOffs(rightPoses, leftPoses, 1);
    }
    return { leftPoses, rightPoses };
  }

  public solveTwoHandsWithIKFeedback(
    assignment: HandAssignmentResult, bpm: number, _totalBeats: number, _dynamics: readonly DynamicEvent[],
    buildTrajectory: (l: PoseSegment[], r: PoseSegment[]) => TwoHandTrajectoryPlan, song?: PlanSongLike,
  ): { leftPoses: PoseSegment[]; rightPoses: PoseSegment[]; plan: TwoHandTrajectoryPlan } {
    const { leftPoses, rightPoses } = this.solveTwoHands(assignment.leftNotes, assignment.rightNotes, bpm, null, song);
    const songLike: PlanSongLike = song ?? { bpm, pedalEvents: [], notes: assignment.displayNotes };
    const feedback: ClosedLoopIKFeedback = { iteration: 0, defects: [], forbiddenAssignments: new Map(), penaltyOverrides: new Map() };
    let plan = buildTrajectory(leftPoses, rightPoses);
    let activeWindows: [number, number][] | undefined;
    for (let iter = 0; iter < MAX_RESOLVE_ITERS; iter++) {
      feedback.iteration = iter;
      const defects = verifyPlanIK(plan, leftPoses, rightPoses, activeWindows);
      feedback.defects = defects;
      if (defects.length === 0 || iter + 1 >= MAX_RESOLVE_ITERS || !recordDefectOverrides(defects, leftPoses, rightPoses, feedback)) break;
      activeWindows = mergeBeatWindows(defects);
      for (const [ws, we] of activeWindows) {
        reSolveLocalPhraseWindow('left', leftPoses, rightPoses, ws, we, songLike, feedback);
        reSolveLocalPhraseWindow('right', rightPoses, leftPoses, ws, we, songLike, feedback);
      }
      plan = buildTrajectory(slicePosesByWindows(leftPoses, activeWindows), slicePosesByWindows(rightPoses, activeWindows));
    }
    if (activeWindows?.length) plan = buildTrajectory(leftPoses, rightPoses);
    return { leftPoses, rightPoses, plan };
  }

  public solveForSong(song: SongDefinition, mode: VisualizerSettings['handMode']): { leftPoses: HandPose[]; rightPoses: HandPose[]; displaySong: SongDefinition } {
    const { leftPoses, rightPoses } = buildTwoHandPosesForSong(song.notes, mode, song.pedalEvents);
    planFingersForRig({ hand: 'left', sign: -1, poses: leftPoses }, song, rightPoses);
    planFingersForRig({ hand: 'right', sign: 1, poses: rightPoses }, song, leftPoses);
    const isConcert = hasConcertFingering(song);
    if (isConcert && mode === 'both') {
      planHandOffs(leftPoses, rightPoses, -1);
      planHandOffs(rightPoses, leftPoses, 1);
    }

    const dynamics = song.dynamics ?? [];
    this.lastIKDefects = [];
    this.lastResolveIterations = 0;
    if (leftPoses.length + rightPoses.length > 0 && !isConcert) {
      const feedback: ClosedLoopIKFeedback = { iteration: 0, defects: [], forbiddenAssignments: new Map(), penaltyOverrides: new Map() };
      let evalWindows = collectFailingHazardWindows(leftPoses, rightPoses);
      for (let iter = 0; iter < MAX_RESOLVE_ITERS && evalWindows.length > 0; iter++) {
        this.lastResolveIterations = iter + 1;
        const iterDefects: IKDefectReport[] = [];
        for (const win of evalWindows) {
          const trajStart = iter === 0 ? win[0] : win[0] <= 0.5 ? 0 : Math.max(0, win[0] + LOCAL_WINDOW_BEATS - 2.5);
          const trajEnd = iter === 0 ? win[1] : Math.max(trajStart + 4, win[1] - LOCAL_WINDOW_BEATS + 2.5);
          const lWin = slicePosesByRange(leftPoses, trajStart, trajEnd);
          const rWin = slicePosesByRange(rightPoses, trajStart, trajEnd);
          if (!lWin.length && !rWin.length) continue;
          const shift = Math.max(0, trajStart - 1);
          const lShifted = shift > 0 ? shiftPosesForWindow(lWin, shift) : lWin;
          const rShifted = shift > 0 ? shiftPosesForWindow(rWin, shift) : rWin;
          const localDyn = dynamics.length > 0 && shift > 0
            ? dynamics.filter((d) => d.beat >= shift - 2 && d.beat <= trajEnd + 2).map((d) => ({ ...d, beat: d.beat - shift }))
            : dynamics;
          const plan = this.localPlanner.buildPlan(lShifted, rShifted, safeBpm(song.bpm), Math.max(2, trajEnd - shift + 2), localDyn);
          for (const d of verifyPlanIK(plan, lShifted, rShifted, [[Math.max(0, trajStart - shift), trajEnd - shift]])) {
            const lp = findPoseForBeatAndIds(lShifted, d.beat, d.hand === 'left' ? d.conflictingNoteIds : []);
            const rp = findPoseForBeatAndIds(rShifted, d.beat, d.hand === 'right' ? d.conflictingNoteIds : []);
            if (isActionableIKDefect(d, lp, rp)) {
              iterDefects.push({ ...d, beat: d.beat + shift, beatWindow: [d.beatWindow[0] + shift, d.beatWindow[1] + shift] });
            }
          }
        }
        this.lastIKDefects = iterDefects;
        if (iterDefects.length === 0 || !recordDefectOverrides(iterDefects, leftPoses, rightPoses, feedback) || iter + 1 >= MAX_RESOLVE_ITERS) break;
        const solveLeft = iterDefects.some((d) => d.hand === 'left');
        const solveRight = iterDefects.some((d) => d.hand === 'right');
        const nextWindows: [number, number][] = [];
        for (const [ws, we] of mergeBeatWindows(iterDefects)) {
          let changed = false;
          if (solveLeft && reSolveLocalPhraseWindow('left', leftPoses, rightPoses, ws, we, song, feedback)) changed = true;
          if (solveRight && reSolveLocalPhraseWindow('right', rightPoses, leftPoses, ws, we, song, feedback)) changed = true;
          if (changed) nextWindows.push([ws, we]);
        }
        if (nextWindows.length === 0) break;
        evalWindows = nextWindows;
      }
    }
    relaxPedalledHolds(leftPoses, song);
    relaxPedalledHolds(rightPoses, song);
    return { leftPoses, rightPoses, displaySong: finalizeDisplaySongNotes(song, leftPoses, rightPoses) };
  }
}
