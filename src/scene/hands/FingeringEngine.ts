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
import {
  BLACK_KEY_DEPTH,
  KEY_BACK_Z,
  KEY_FRONT_Z,
  KEY_RANGE,
  WHITE_KEY_PITCH,
  WHITE_KEY_TOP_Y,
} from '../../utils/musicTheory';
import { TrajectoryPlanner } from './TrajectoryPlanner';
import {
  buildTwoHandPosesForSong,
  separateInnerVoices,
} from './handAssignment';
import {
  ACTIVE_MAX_SPLAY_RAD,
  BLACK_KEY_FRONT_Z,
  DEFAULT_HAND_FINGER_SPECS,
  FINGER_J1_SKIN_RADIUS,
  FINGER_J2_SKIN_RADIUS,
  FINGER_SPREAD_X,
  FINGER_TIP_SKIN_RADIUS,
  HAND_SCALE,
  IDLE_HOVER_MARGIN,
  MAX_PALM_SPREAD_X,
  MIN_ADJ_TIP_GAP_X,
  PALM_BASE_PITCH,
  PALM_BASE_ROLL,
  PALM_BASE_Y_OFFSET,
  PALM_BASE_Z_OFFSET,
  PALM_MIN_Y_OFFSET,
  PHALANX_CAPSULE_R,
  REACH_MAX,
  REACH_MIN,
  SIDE_CLIP_RX,
  SIDE_CLIP_RZ,
  WHITE_APRON_MIN_Z,
  WHITE_STRIKE_Z_OFFSET,
  getCachedKeySpecPure,
  idleFingerCurve,
} from './handConstants';
import {
  clampNumber,
  eulerYXZToQuat,
  getActivePadTargetY,
  getKeySurfaceHeightAt,
  getWhiteKeySlotOffsetX,
  invertUnitQuat,
  localAlignedToWorld,
  measureBlackKeySidePen,
  segSegDist3D,
  smoothstepNumber,
  solveFingerIK3Joint,
  verifyTwoHandPoseIK,
  worldToLocalAligned,
} from './handIK';
import type {
  BlackKeySidePenResult,
  ClosedLoopIKFeedback,
  Contact,
  FingerIKSolveResult,
  FingeringProblem,
  FingeringSolution,
  FingerWorldChain,
  HandAssignmentResult,
  HandCorridorBox,
  HandPose,
  IKDefectReport,
  PlannedNote,
  PoseSegment,
  QuatLike,
  TwoHandTrajectoryPlan,
  Vec3Like,
} from './handTypes';

export type { FingeringProblem, FingeringSolution };

const BEAT_EPS = 1e-6;
const DEFAULT_PLAN_BPM = 120;
const MAX_RESOLVE_ITERS = 4;

function safeBpm(bpm: unknown): number {
  return typeof bpm === 'number' && Number.isFinite(bpm) && bpm > 0 ? bpm : DEFAULT_PLAN_BPM;
}
const LOCAL_WINDOW_BEATS = 8;
const INV_WHITE_KEY_PITCH = 1 / WHITE_KEY_PITCH;
const POPCOUNT64 = new Uint8Array(64);
for (let m = 0; m < 64; m++) {
  let c = 0;
  let v = m;
  while (v) {
    c += v & 1;
    v >>= 1;
  }
  POPCOUNT64[m] = c;
}

const _MIDI_KEY_X = new Float64Array(128);
const _MIDI_IS_BLACK = new Uint8Array(128);
for (let m = 0; m < 128; m++) {
  const spec = getCachedKeySpecPure(m);
  _MIDI_KEY_X[m] = spec.x;
  _MIDI_IS_BLACK[m] = spec.isBlack ? 1 : 0;
}

function midiKeyX(midi: number): number {
  return midi >= 0 && midi < 128 ? _MIDI_KEY_X[midi] : getCachedKeySpecPure(midi).x;
}

function midiIsBlack(midi: number): number {
  return midi >= 0 && midi < 128 ? _MIDI_IS_BLACK[midi] : getCachedKeySpecPure(midi).isBlack ? 1 : 0;
}

function fingeringsByCount(hand: Hand): FingerNumber[][][] {
  const groups: FingerNumber[][][] = Array.from({ length: 6 }, () => []);
  for (let mask = 1; mask < 32; mask++) {
    const fingers: FingerNumber[] = [];
    for (let f = 1; f <= 5; f++) {
      if (mask & (1 << (f - 1))) fingers.push(f as FingerNumber);
    }
    if (hand === 'left') fingers.reverse();
    groups[fingers.length].push(fingers);
  }
  return groups;
}

function fingeringsMasksByCount(groups: FingerNumber[][][]): Uint8Array[] {
  const out: Uint8Array[] = new Array(groups.length);
  for (let len = 0; len < groups.length; len++) {
    const list = groups[len];
    const arr = new Uint8Array(list.length);
    for (let i = 0; i < list.length; i++) {
      let m = 0;
      const fs = list[i];
      for (let j = 0; j < fs.length; j++) m |= 1 << fs[j];
      arr[i] = m;
    }
    out[len] = arr;
  }
  return out;
}

const FINGERINGS = { left: fingeringsByCount('left'), right: fingeringsByCount('right') };
const FINGERINGS_MASK = {
  left: fingeringsMasksByCount(FINGERINGS.left),
  right: fingeringsMasksByCount(FINGERINGS.right),
};

export function hasConcertFingering(song: Pick<SongDefinition, 'id'>): boolean {
  return song.id === 'la-campanella' || song.id === 'mxl-la-campanella';
}

function attackIntervals(attacks: Contact[]) {
  const pitch = (i: number) => attacks[i]?.midi ?? Number.NaN;
  const step = (i: number) => pitch(i + 1) - pitch(i);
  return { pitch, step };
}

function markChromaticVoice(
  poses: HandPose[],
  bpm: number,
  hints: Map<string, FingerNumber>,
): void {
  const fastLimit = 0.18 * safeBpm(bpm);
  for (let i = 0; i < poses.length; i++) {
    const pNotes = poses[i].notes;
    const topI = pNotes[pNotes.length - 1];
    if (topI.startBeat !== poses[i].beat) continue;
    let end = i;
    let chords = pNotes.length === 3 ? 1 : 0;
    while (end + 1 < poses.length) {
      const pCur = poses[end];
      const pNext = poses[end + 1];
      const dt = pNext.beat - pCur.beat;
      if (dt * 60 > fastLimit || dt > 0.28) break;
      const topCur = pCur.notes[pCur.notes.length - 1];
      const topNext = pNext.notes[pNext.notes.length - 1];
      if (topNext.startBeat !== pNext.beat || Math.abs(topNext.midi - topCur.midi) !== 1) break;
      end++;
      if (pNext.notes.length === 3) chords++;
    }
    if (end - i >= 6 && chords >= 2) {
      for (let k = i; k <= end; k++) {
        const ns = poses[k].notes;
        const top = ns[ns.length - 1];
        const black = midiIsBlack(top.midi) !== 0;
        const lowerWhite =
          top.midi > KEY_RANGE.MIN_MIDI && midiIsBlack(top.midi - 1) === 0;
        hints.set(top.id, black ? 3 : lowerWhite ? 5 : 4);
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
  const { pitch, step } = attackIntervals(attacks);
  const delta = (i: number) => sign * step(i);
  const rapidGroup = (i: number, count: number) => {
    for (let j = i; j < i + count - 1; j++) if (!fast(j) || !attacks[j + 1]) return false;
    return true;
  };
  for (let i = 0; i < poses.length; i++) {
    const n = attacks[i];
    const next = poses[i + 1];
    const current = poses[i].notes;
    if (
      sign < 0 &&
      next &&
      next.beat - poses[i].beat <= 1 &&
      current.length === 2 &&
      current[1].midi - current[0].midi === 12 &&
      next.notes.length === 2 &&
      next.notes[0].midi - current[1].midi >= 5 &&
      next.notes[1].midi - next.notes[0].midi === 5
    ) {
      hints.set(next.notes[0].id, 3);
      hints.set(next.notes[1].id, 1);
    }
    if (!n) continue;
    if (
      sign < 0 &&
      next &&
      next.beat - poses[i].beat <= 1 &&
      next.notes.length >= 2 &&
      next.notes[0].midi - n.midi >= 7
    ) {
      let allFreshNext = true;
      for (let j = 0; j < next.notes.length; j++) {
        if (next.notes[j].startBeat !== next.beat) {
          allFreshNext = false;
          break;
        }
      }
      if (allFreshNext) {
        const compact = next.notes[next.notes.length - 1].midi - next.notes[0].midi <= 7;
        hints.set(n.id, n.finger === 3 ? 3 : 5);
        if (compact && next.notes.length === 3) {
          hints.set(next.notes[0].id, 3);
          hints.set(next.notes[1].id, 2);
          hints.set(next.notes[2].id, 1);
        }
      }
    }
    if (
      delta(i) === -1 &&
      delta(i + 1) === 1 &&
      delta(i + 2) === -1 &&
      delta(i + 3) === 1 &&
      delta(i + 4) <= -5 &&
      poses[i + 5].beat - poses[i].beat <= 1.3
    ) {
      suggest(i, [4, 3, 4, 3, 4, 1]);
      i += 5;
      continue;
    }
    if (
      sign > 0 &&
      delta(i) >= 2 &&
      delta(i) <= 4 &&
      delta(i + 1) > 0 &&
      delta(i + 1) <= 5 &&
      fast(i) &&
      fast(i + 1) &&
      poses[i + 3]?.notes.length >= 2 &&
      attacks[i + 2].durationBeats > 0.4 &&
      poses[i + 3].beat - poses[i + 2].beat <= 0.5
    ) {
      suggest(i, [2, 3, 1]);
      i += 2;
      continue;
    }
    if (!rapidGroup(i, 4)) continue;
    const a = delta(i);
    const b = delta(i + 1);
    const c = delta(i + 2);
    if (
      a === -5 &&
      b <= -3 &&
      b >= -4 &&
      c === -2 &&
      delta(i + 3) === -1 &&
      rapidGroup(i, 5) &&
      poses[i + 5]?.notes.length === 2
    ) {
      suggest(i, [5, 2, 1, 5, 4]);
      i += 4;
      continue;
    }
    if (
      a > 0 &&
      a <= 2 &&
      a === -b &&
      c >= 5 &&
      delta(i + 3) <= -5 &&
      delta(i + 4) > 0 &&
      delta(i + 4) === -delta(i + 5) &&
      pitch(i + 7) === pitch(i + 3) &&
      rapidGroup(i, 8)
    ) {
      suggest(i, [1, 3, 2, 5]);
      i += 3;
      continue;
    }
    if (
      sign < 0 &&
      rapidGroup(i, 6) &&
      a <= -7 &&
      b <= -3 &&
      c <= -3 &&
      delta(i + 3) === -c &&
      delta(i + 4) === -b
    ) {
      suggest(i, [5, a < -12 ? 4 : 3, 2, 1, 2, 3]);
      i += 5;
      continue;
    }
    if (
      a >= 6 &&
      a <= 9 &&
      a + b === 12 &&
      c >= 3 &&
      c <= 5 &&
      (!fast(i + 3) || step(i + 3) === -step(i + 2))
    ) {
      const octaveFinger = c <= 4 ? 4 : 3;
      suggest(i, [1, 2, octaveFinger, 5]);
      if (
        i >= 3 &&
        rapidGroup(i - 3, 4) &&
        pitch(i - 2) === pitch(i) &&
        delta(i - 3) === b &&
        delta(i - 2) === c
      ) {
        suggest(i - 3, [2, octaveFinger, 5]);
      }
      i += 3;
      continue;
    }
    if (
      i > 0 &&
      a <= -3 &&
      a >= -5 &&
      a + b === -12 &&
      c >= 3 &&
      c <= 5 &&
      step(i - 1) === -step(i + 2) &&
      fast(i - 1)
    ) {
      suggest(i, [c <= 4 ? 4 : 3, 2, 1, 5]);
      if (rapidGroup(i + 3, 3) && pitch(i + 4) === pitch(i + 2) && delta(i + 4) === a) {
        suggest(i + 4, [c <= 4 ? 4 : 3, 2]);
      }
      i += 3;
      continue;
    }
    if (
      rapidGroup(i, 6) &&
      pitch(i + 1) === pitch(i + 4) &&
      pitch(i + 2) === pitch(i + 5) &&
      a <= -5 &&
      b >= 2 &&
      b <= 5 &&
      a + b < 0 &&
      c <= -6 &&
      delta(i + 3) > 0
    ) {
      suggest(i, [5, 2, 4, 1, 2, 3]);
      i += 5;
      continue;
    }
    if (
      rapidGroup(i, 7) &&
      a > 0 &&
      a <= 2 &&
      b > 0 &&
      b <= 2 &&
      c > 0 &&
      c <= 2 &&
      pitch(i + 4) === pitch(i + 1) &&
      pitch(i + 5) === pitch(i + 2) &&
      pitch(i + 6) === pitch(i + 3)
    ) {
      const ascScaleInto =
        delta(i - 1) > 0 && delta(i - 2) > 0 && delta(i - 3) > 0;
      suggest(i, [delta(i - 1) < 0 || ascScaleInto ? 4 : 3, 1, 2, 3]);
      i += 3;
      continue;
    }
    if (
      a === 1 &&
      b === -1 &&
      c === 2 &&
      rapidGroup(i, 7) &&
      delta(i + 3) === 1 &&
      delta(i + 4) === 1 &&
      delta(i + 5) === -1
    ) {
      suggest(
        i,
        midiIsBlack(n.midi) !== 0
          ? [3, 1, 2, 3]
          : midiIsBlack(pitch(i + 1)) !== 0
            ? [2, 3, 1, 2]
            : [1, 2, 1, 3],
      );
      i += 3;
      continue;
    }
    if (
      a === -1 &&
      b <= -2 &&
      b >= -4 &&
      c <= -3 &&
      c >= -4 &&
      rapidGroup(i, 6) &&
      delta(i + 3) === 1 &&
      delta(i + 4) === -1
    ) {
      suggest(i, [4, 3, 2, 1, 4, 3]);
      i += 5;
      continue;
    }
    if (
      a === 1 &&
      b >= 2 &&
      b <= 4 &&
      c >= 3 &&
      c <= 4 &&
      rapidGroup(i, 6) &&
      delta(i + 3) === -1 &&
      delta(i + 4) === 1
    ) {
      suggest(i, [delta(i - 1) === -1 ? 3 : 2, 1, 2, 4]);
      i += 3;
    }
  }
}

const EMPTY_PLAN_OPTIONS: {
  forbiddenAssignments?: ReadonlyMap<string, ReadonlySet<FingerNumber>>;
  penaltyOverrides?: ReadonlyMap<string, ReadonlyMap<FingerNumber, number>>;
  skipPreprocess?: boolean;
} = {
  forbiddenAssignments: undefined,
  penaltyOverrides: undefined,
  skipPreprocess: false,
};

function betweenMidi(p: number, a: number, b: number): boolean {
  return Number.isFinite(p) && (p - a) * (p - b) < 0;
}

function phraseFingers(
  poses: HandPose[],
  attackIndex: number[],
  sign: number,
  bpm: number,
): Map<string, FingerNumber> {
  const effBpm = safeBpm(bpm);
  const hints = new Map<string, FingerNumber>();
  const attacks: Contact[] = new Array(poses.length);
  for (let i = 0; i < poses.length; i++) {
    attacks[i] = poses[i].notes[attackIndex[i]];
  }
  const { pitch, step } = attackIntervals(attacks);
  const rapid = (i: number) =>
    i + 1 < poses.length && (poses[i + 1].beat - poses[i].beat) * 60 <= 0.18 * effBpm;
  const fast = (i: number) => rapid(i) && poses[i + 1].beat - poses[i].beat <= 0.28;
  const suggest = (i: number, digits: FingerNumber[]) => {
    for (let j = 0; j < digits.length; j++) {
      hints.set(attacks[i + j]!.id, digits[j]);
    }
  };
  for (let i = 0; i < poses.length; i++) {
    const n = attacks[i];
    if (!n) continue;
    if (
      Math.abs(step(i)) >= 7 &&
      step(i) === -step(i + 1) &&
      poses[i].notes.length === 1 &&
      poses[i + 1].notes.length === 1 &&
      poses[i + 2].beat - poses[i].beat <= 1.05
    ) {
      const anchorInFiveFinger =
        Math.abs(step(i)) < 9 &&
        (betweenMidi(pitch(i - 1), pitch(i), pitch(i + 1)) ||
          betweenMidi(pitch(i + 3), pitch(i), pitch(i + 1)));
      const inner = Math.abs(step(i)) < 8 && !anchorInFiveFinger ? 2 : 1;
      const outerFinger: FingerNumber = 5;
      const edgeFinger: FingerNumber = inner;
      const prevSameDirOuterHint =
        i > 0 &&
        step(i - 1) * step(i) > 0 &&
        rapid(i - 1) &&
        hints.get(attacks[i - 1]!.id) === outerFinger;
      if (prevSameDirOuterHint) {
        if (step(i) * sign > 0) {
          hints.set(attacks[i + 1]!.id, outerFinger);
          hints.set(attacks[i + 2]!.id, edgeFinger);
        }
      } else {
        suggest(i, step(i) * sign > 0 ? [edgeFinger, outerFinger, edgeFinger] : [outerFinger, edgeFinger, outerFinger]);
      }
    }
    if (
      sign < 0 &&
      i + 3 < poses.length &&
      poses[i].notes.length === 1 &&
      poses[i + 1].notes.length === 1 &&
      poses[i + 2].notes.length === 1 &&
      poses[i + 3].notes.length === 1 &&
      attacks[i] &&
      attacks[i + 1] &&
      attacks[i + 2] &&
      attacks[i + 3] &&
      poses[i + 1].beat - poses[i].beat <= 0.55 &&
      poses[i + 2].beat - poses[i + 1].beat <= 0.55 &&
      poses[i + 3].beat - poses[i + 2].beat <= 0.55 &&
      pitch(i + 1) === pitch(i + 3) &&
      pitch(i) < pitch(i + 2) &&
      pitch(i + 2) < pitch(i + 1) &&
      pitch(i + 1) - pitch(i) >= 5 &&
      pitch(i + 1) - pitch(i) <= 12
    ) {
      const p1 = pitch(i + 1);
      const p2 = pitch(i + 2);
      const p4 = i + 4 < poses.length ? pitch(i + 4) : Number.NaN;
      const p1Black = midiIsBlack(p1) !== 0;
      const upperGap = p1 - p2;
      const avoidEndBlackThumb =
        p1Black &&
        upperGap <= 5 &&
        Number.isFinite(p4) &&
        Math.abs(p4 - p1) <= 5 &&
        (midiIsBlack(p2) === 0 || midiIsBlack(p4) === 0);
      const nextAfterBlackWhite =
        !rapid(i) &&
        Number.isFinite(p4) &&
        p1Black &&
        midiIsBlack(p4) === 0 &&
        Math.abs(p4 - p1) <= 3;
      const firstTopFinger: FingerNumber = p1Black && p1 - pitch(i) <= 5 ? 2 : 1;
      const midFinger: FingerNumber =
        firstTopFinger === 2 ? (upperGap <= 2 ? 3 : 4) : upperGap <= 2 ? 2 : 3;
      const lastTopFinger: FingerNumber =
        avoidEndBlackThumb || nextAfterBlackWhite ? 2 : 1;
      suggest(i, [5, firstTopFinger, midFinger, lastTopFinger]);
      i += 3;
      continue;
    }
    if (step(i) === 0 && rapid(i)) {
      let end = i + 1;
      while (step(end) === 0 && rapid(end)) end++;
      const count = end - i + 1;
      if (count >= 3) {
        const grouped =
          poses[i].notes.length > 1 ||
          (step(i - 1) === 0 && poses[i].beat - poses[i - 1].beat <= 0.55) ||
          (step(end) === 0 && poses[end + 1].beat - poses[end].beat <= 0.55);
        let hasCloseWhiteForBlackRepeat = false;
        if (((0x54a >> (n.midi % 12)) & 1) !== 0) {
          if (i > 0) {
            const pns = poses[i - 1].notes;
            for (let k = 0; k < pns.length; k++) {
              const xm = pns[k].midi;
              if (((0x54a >> (xm % 12)) & 1) === 0 && Math.abs(xm - n.midi) <= 4) {
                hasCloseWhiteForBlackRepeat = true;
                break;
              }
            }
          }
          if (!hasCloseWhiteForBlackRepeat && end + 1 < poses.length) {
            const nns = poses[end + 1].notes;
            for (let k = 0; k < nns.length; k++) {
              const xm = nns[k].midi;
              if (((0x54a >> (xm % 12)) & 1) === 0 && Math.abs(xm - n.midi) <= 4) {
                hasCloseWhiteForBlackRepeat = true;
                break;
              }
            }
          }
        }
        const rotation: FingerNumber[] = hasCloseWhiteForBlackRepeat
          ? [4, 3, 2]
          : count % 3 === 0 && !grouped
            ? [3, 2, 1]
            : [4, 3, 2, 1];
        let index = 0;
        for (let k = i; k <= end; k++) {
          if (rotation[index] === 1) {
            const kns = poses[k].notes;
            for (let j = 0; j < kns.length; j++) {
              if ((n.midi - kns[j].midi) * sign > 0) {
                index = 0;
                break;
              }
            }
          }
          hints.set(attacks[k].id, rotation[index]);
          index = (index + 1) % rotation.length;
        }
        i = end;
        continue;
      }
    }
    if (!fast(i)) continue;
    if (
      sign === 1 &&
      pitch(i) - pitch(i + 2) === 1 &&
      pitch(i + 2) - pitch(i + 4) === 1
    ) {
      let end = i;
      while (
        fast(end) &&
        step(end) <= -3 &&
        step(end) >= -12 &&
        (end === i || (fast(end - 1) && pitch(end - 2) - pitch(end) === 1))
      ) {
        end += 2;
      }
      if (end - i >= 6) {
        let outer: FingerNumber = 5;
        for (let k = i; k < end; k += 2) {
          const span = -step(k);
          if (pitch(k + 1) === pitch(k - 1) && span >= 7) outer = 5;
          suggest(k, [
            outer,
            span >= 8 || (span >= 6 && pitch(k + 1) < pitch(k - 1)) ? 1 : 2,
          ]);
          outer = outer === 5 ? 4 : outer === 4 && -step(k + 2) <= 3 ? 3 : 5;
        }
        i = end - 1;
        continue;
      }
    }
    const direction = Math.sign(step(i));
    if (!direction || !fast(i + 1)) continue;
    const outward = direction * sign > 0;
    const gap0 = direction * step(i);
    const gap1 = direction * step(i + 1);
    if (
      gap0 >= 3 &&
      gap1 >= 3 &&
      Math.abs(gap0 + gap1 - 12) <= 1 &&
      (step(i - 1) === 0 || step(i + 2) === 0 || gap0 + gap1 === 12)
    ) {
      const thumbPos = outward ? i : i + 2;
      const thumbMidi = attacks[thumbPos]!.midi;
      const thumbIsBlack = midiIsBlack(thumbMidi) !== 0;
      const nextAfterThumb = poses[thumbPos + 1];
      let continuesPastBlackThumb = false;
      if (thumbIsBlack && !outward && nextAfterThumb) {
        const qns = nextAfterThumb.notes;
        for (let qi = 0; qi < qns.length; qi++) {
          const qm = qns[qi].midi;
          if (
            midiIsBlack(qm) === 0 &&
            Math.abs(qm - thumbMidi) <= 4 &&
            (qm - thumbMidi) * direction > 0
          ) {
            continuesPastBlackThumb = true;
            break;
          }
        }
      }
      const middle = (outward ? gap0 : gap1) >= 6 ? 3 : 2;
      suggest(i, outward ? [1, middle, 5] : [5, middle, continuesPastBlackThumb ? 2 : 1]);
      i++;
      continue;
    }
    if (i + 3 >= poses.length || !fast(i + 2)) continue;
    const gap2 = direction * step(i + 2);
    const span = gap0 + gap1 + gap2;
    if (
      span >= 12 &&
      span <= 24 &&
      gap0 >= 3 && gap0 <= 9 &&
      gap1 >= 3 && gap1 <= 9 &&
      gap2 >= 3 && gap2 <= 9
    ) {
      if (outward) {
        const f0 = attacks[i]?.finger;
        const f1 = attacks[i + 1]?.finger;
        const f2 = attacks[i + 2]?.finger;
        const f3 = attacks[i + 3]?.finger;
        if (f0 === 1 && f1 === 2 && (f2 === 3 || f2 === 4) && f3 === 5) {
          suggest(i, [f0, f1, f2, f3]);
        } else {
          suggest(i, [1, 2, gap2 <= 3 ? 4 : 3, 5]);
        }
      } else {
        const f0 = attacks[i]?.finger;
        const f1 = attacks[i + 1]?.finger;
        const f2 = attacks[i + 2]?.finger;
        const f3 = attacks[i + 3]?.finger;
        if (f0 === 5 && (f1 === 3 || f1 === 4) && f2 === 2 && f3 === 1) {
          suggest(i, [f0, f1, f2, f3]);
        } else {
          suggest(i, [5, gap0 <= 3 ? 4 : 3, 2, 1]);
        }
      }
      i += 3;
      continue;
    }
    if (
      i + 7 < poses.length &&
      gap0 >= 1 && gap0 <= 4 &&
      gap1 >= 1 && gap1 <= 4 &&
      gap2 >= 1 && gap2 <= 4 &&
      direction * step(i + 3) >= 1 && direction * step(i + 3) <= 4 &&
      pitch(i + 5) === pitch(i + 3) &&
      pitch(i + 6) === pitch(i + 2) &&
      pitch(i + 7) === pitch(i + 1) &&
      fast(i + 3) && fast(i + 4) && fast(i + 5) && fast(i + 6) &&
      direction * (pitch(i + 4) - n.midi) <= 10
    ) {
      const thumbIdx = outward ? i : i + 4;
      const thumbIsBlack = midiIsBlack(attacks[thumbIdx]!.midi) !== 0;
      if (!thumbIsBlack) {
        suggest(i, outward ? [1, 2, 3, 4, 5, 4, 3, 2] : [5, 4, 3, 2, 1, 2, 3, 4]);
        if (i + 9 === poses.length && Math.abs(step(i + 7)) <= 5) {
          suggest(i + 8, [step(i + 7) * sign > 0 ? 5 : 1]);
        }
        i += 7;
      }
    }
  }
  if (sign === 1) markChromaticVoice(poses, effBpm, hints);
  markPositionChanges(poses, attacks, sign, fast, suggest, hints);
  return hints;
}

export function repositionHolds(
  poses: HandPose[],
  other: HandPose[],
  sign: number,
  bpm: number,
): void {
  const effBpm = safeBpm(bpm);
  let cursor = 0;
  for (let i = 0; i < poses.length; i++) {
    const p = poses[i];
    if (p.notes.length < 2) continue;
    let held = p.notes[0];
    for (let k = 1; k < p.notes.length; k++) {
      if (p.notes[k].release > held.release) held = p.notes[k];
    }
    if (held.finger < 3 || held.isCrossover) continue;
    let free = -Infinity;
    for (let k = 0; k < p.notes.length; k++) {
      if (p.notes[k] !== held && p.notes[k].release > free) free = p.notes[k].release;
    }
    const next = poses[i + 1];
    const end = Math.min(held.release, next?.beat ?? Infinity);
    let nextHasHeldId = false;
    if (next) {
      for (let k = 0; k < next.notes.length; k++) {
        if (next.notes[k].id === held.id && next.beat < free + 0.15) {
          nextHasHeldId = true;
          break;
        }
      }
    }
    if (
      !Number.isFinite(free) ||
      !Number.isFinite(held.release) ||
      held.release <= free + BEAT_EPS ||
      end - free <= BEAT_EPS ||
      end - free < (effBpm * 0.035) / 60 ||
      free <= p.beat + BEAT_EPS ||
      nextHasHeldId
    ) {
      continue;
    }
    while (cursor < other.length && other[cursor].beat < free) cursor++;
    let gap = Infinity;
    for (let j = Math.max(0, cursor - 1); j < other.length && other[j].beat < end; j++) {
      const ons = other[j].notes;
      for (let k = 0; k < ons.length; k++) {
        const n = ons[k];
        if (n.release > free && (held.midi - n.midi) * sign >= 0) {
          gap = Math.min(gap, (held.midi - n.midi) * sign);
        }
      }
    }
    if (gap > 6) continue;
    const isB = midiIsBlack(held.midi) !== 0;
    const finger: FingerNumber = isB ? 2 : 1;
    const x = midiKeyX(held.midi) - sign * FINGER_SPREAD_X[finger];
    if (free - p.beat <= ROLLED_CHORD_MAX_STEP_BEATS && end - free < 0.5) continue;
    const baseTravel = Number.isFinite(p.travel) ? p.travel : 0;
    const travel = Math.min(baseTravel, (end - free) * 0.5);
    p.travel =
      end - free >= 0.25 ? Math.min((free - p.beat) * 0.35, (effBpm * 0.07) / 60) : 0;
    poses.splice(++i, 0, {
      beat: free,
      notes: [{ ...held, finger }],
      x,
      spread: 1,
      blackShift: isB ? -0.18 : 0,
      travel,
    });
  }
}

export function clearInterleavedChords(
  poses: HandPose[],
  other: HandPose[],
  sign: number,
): void {
  let cursor = 0;
  for (let i = 0; i < poses.length; i++) {
    const p = poses[i];
    while (cursor < other.length && other[cursor].beat < p.beat) cursor++;
    if (p.notes.length === 1) {
      const n = p.notes[0];
      const isB = midiIsBlack(n.midi) !== 0;
      if (isB && n.finger === 5) {
        for (let j = Math.max(0, cursor - 1); j <= cursor && j < other.length; j++) {
          const q = other[j];
          const low = q.notes[0];
          const high = q.notes[q.notes.length - 1];
          if (
            q.beat <= p.beat &&
            low.release > p.beat &&
            high.release > p.beat &&
            low.midi < n.midi &&
            high.midi > n.midi
          ) {
            p.x += sign * WHITE_KEY_PITCH * 0.36;
            p.blackShift = -0.3;
            break;
          }
        }
      }
      // Trim tiny <= 0.015-beat triplet rounding slivers when a single note trails into an interleaved opposite-hand chord.
      const nextP = poses[i + 1];
      let heldIntoNext = false;
      if (nextP) {
        const nns = nextP.notes;
        for (let k = 0; k < nns.length; k++) {
          if (nns[k].id === n.id) {
            heldIntoNext = true;
            break;
          }
        }
      }
      if (!heldIntoNext) {
        for (let j = cursor; j < other.length && other[j].beat < n.release; j++) {
          const q = other[j];
          if (
            q.beat > p.beat + 0.05 &&
            n.release - q.beat <= 0.015 &&
            q.notes.length >= 2 &&
            q.notes[0].midi < n.midi &&
            n.midi < q.notes[q.notes.length - 1].midi
          ) {
            n.release = q.beat - 0.002;
            break;
          }
        }
      }
      if (n.finger !== 2 || isB) continue;
      const nx = midiKeyX(n.midi);
      for (let j = Math.max(0, cursor - 1); j <= cursor && j < other.length; j++) {
        if (other[j].beat <= p.beat) {
          const qns = other[j].notes;
          let hit = false;
          for (let qk = 0; qk < qns.length; qk++) {
            const m = qns[qk];
            if (m.release > p.beat && Math.abs(m.midi - n.midi) <= 2) {
              hit = true;
              break;
            }
          }
          if (hit) p.x = nx + sign * WHITE_KEY_PITCH * 0.28;
        }
      }
      continue;
    }
    let sharesNextId = false;
    const nextPose = poses[i + 1];
    if (nextPose) {
      const nextNotes = nextPose.notes;
      for (let a = 0; a < nextNotes.length && !sharesNextId; a++) {
        const mid = nextNotes[a].id;
        for (let b = 0; b < p.notes.length; b++) {
          if (p.notes[b].id === mid) {
            sharesNextId = true;
            break;
          }
        }
      }
    }
    if (sharesNextId) continue;
    let end = -Infinity;
    for (let k = 0; k < p.notes.length; k++) {
      if (p.notes[k].release > end) end = p.notes[k].release;
    }
    for (let j = cursor; j < other.length && other[j].beat < end; j++) {
      const q = other[j];
      const low = q.notes[0].midi;
      const high = q.notes[q.notes.length - 1].midi;
      let hasInside = false;
      for (let k = 0; k < p.notes.length; k++) {
        if (p.notes[k].midi > low && p.notes[k].midi < high) {
          hasInside = true;
          break;
        }
      }
      if (!hasInside) continue;
      let allShort = true;
      for (let k = 0; k < p.notes.length; k++) {
        if (p.notes[k].durationBeats > 0.15) {
          allShort = false;
          break;
        }
      }
      if (q.beat === p.beat && allShort) {
        for (const n of p.notes) {
          n.release = Math.min(n.release, p.beat + n.durationBeats * 0.70);
        }
      } else if (q.beat >= p.beat + 0.12 && end <= q.beat + 0.25 && high - low >= 10) {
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
      if (step < 0.1 || (pose.x - arrival.x) * sign > 4 * WHITE_KEY_PITCH) continue;
      let end = -Infinity;
      for (let k = 0; k < pose.notes.length; k++) {
        if (pose.notes[k].release > end) end = pose.notes[k].release;
      }
      if (Math.abs(end - arrival.beat) > 0.061) continue;
      pose.clearBy = arrival.beat;
      pose.travel = Math.min(step * 0.76, pose.travel);
      for (const n of pose.notes) {
        n.release = Math.min(n.release, arrival.beat - pose.travel);
      }
      break;
    }
  }
}

export function planTransfers(
  poses: HandPose[],
  sign: number,
  song: Pick<SongDefinition, 'id' | 'bpm' | 'pedalEvents'>,
): void {
  const effBpm = safeBpm(song.bpm);
  const signOverPitch = sign / WHITE_KEY_PITCH;
  const concertFingering = hasConcertFingering(song);
  if (concertFingering) {
    for (let i = 0; i + 1 < poses.length; i++) {
      const pose = poses[i];
      const next = poses[i + 1];
      if (pose.notes.length !== 1 || next.beat - pose.beat > 0.26) continue;
      const n = pose.notes[0];
      const f = n.finger;
      if (Math.abs(n.midi - next.notes[0].midi) < 7) continue;
      const x = (sign * pose.x) / WHITE_KEY_PITCH;
      const dx = (sign * next.x) / WHITE_KEY_PITCH - x;
      const bias = clampNumber(dx * 0.32, -0.75, 0.75);
      const min = f === 1 && midiIsBlack(n.midi) ? -3 : REACH_MIN[f];
      pose.x =
        sign *
        WHITE_KEY_PITCH *
        clampNumber(x + bias, midiKeyX(n.midi) * signOverPitch - REACH_MAX[f], midiKeyX(n.midi) * signOverPitch - min);
    }
  }
  let pedal = 0;
  const reattackLiftById = new Set<string>();
  for (let i = 0; i < poses.length - 1; i++) {
    const pose = poses[i];
    const next = poses[i + 1];
    reattackLiftById.clear();
    for (let ni = 0; ni < pose.notes.length; ni++) {
      const n = pose.notes[ni];
      let nextSameBeat = Infinity;
      const searchEndBeat = n.startBeat + n.durationBeats + 0.5;
      for (let k = i + 1; k < poses.length; k++) {
        const pk = poses[k];
        if (pk.beat > searchEndBeat) break;
        if (pk.beat <= n.startBeat + BEAT_EPS) continue;
        for (let m = 0; m < pk.notes.length; m++) {
          const mn = pk.notes[m];
          if (mn.midi === n.midi && mn.id !== n.id && Math.abs(mn.startBeat - pk.beat) < 1e-4) {
            nextSameBeat = pk.beat;
            break;
          }
        }
        if (Number.isFinite(nextSameBeat)) break;
      }
      if (Number.isFinite(nextSameBeat)) {
        reattackLiftById.add(n.id);
        const stepBeats = Math.max(0.05, nextSameBeat - n.startBeat);
        const liftBeats = Math.min((0.075 * effBpm) / 60, stepBeats * 0.38);
        n.release = Math.min(n.release, nextSameBeat - liftBeats);
      }
    }
    let end = -Infinity;
    for (let ni = 0; ni < pose.notes.length; ni++) {
      if (pose.notes[ni].release > end) end = pose.notes[ni].release;
    }
    const gap = next.beat - end;
    const pedalEvents = song.pedalEvents ?? [];
    while (pedal < pedalEvents.length && pedalEvents[pedal].endBeat < next.beat) {
      pedal++;
    }
    if (gap > BEAT_EPS && gap <= 0.5 && pedalEvents[pedal]?.startBeat <= end) {
      for (let ni = 0; ni < pose.notes.length; ni++) {
        const n = pose.notes[ni];
        if (reattackLiftById.has(n.id)) continue;
        if (n.release < end - BEAT_EPS) continue;
        if (gap <= 0.055) {
          n.release = next.beat;
        }
      }
    }
    const x = (next.x * sign) / WHITE_KEY_PITCH;
    _tmpHeld.length = 0;
    for (let ni = 0; ni < pose.notes.length; ni++) {
      const n = pose.notes[ni];
      if (n.release < next.beat - BEAT_EPS) continue;
      let orderOk = true;
      for (let mi = 0; mi < next.notes.length; mi++) {
        const m = next.notes[mi];
        if (Math.sign(m.midi - n.midi) !== Math.sign(m.finger - n.finger) * sign) {
          orderOk = false;
          break;
        }
      }
      if (orderOk) _tmpHeld.push(n);
    }
    if (_tmpHeld.length > 0) {
      if (_tmpHeld.length > 1) {
        _tmpHeld.sort((a, b) => Math.abs(midiKeyX(a.midi) * signOverPitch - x) - Math.abs(midiKeyX(b.midi) * signOverPitch - x));
      }
      _tmpShared.length = 0;
      for (let ni = 0; ni < next.notes.length; ni++) _tmpShared.push(next.notes[ni]);
      _tmpShared.push(_tmpHeld[0]);
      const preferred = x * 0.65 + ((pose.x * sign) / WHITE_KEY_PITCH) * 0.35;
      for (let step = 0; step <= 6; step++) {
        const scale = Math.min(MAX_PALM_SPREAD_X, next.spread + step * 0.04);
        let lo = -Infinity;
        let hi = Infinity;
        for (let si = 0; si < _tmpShared.length; si++) {
          const sn = _tmpShared[si];
          const kVal = midiKeyX(sn.midi) * signOverPitch;
          const loJ = kVal - REACH_MAX[sn.finger] * scale;
          const hiJ = kVal - REACH_MIN[sn.finger] * scale;
          if (loJ > lo) lo = loJ;
          if (hiJ < hi) hi = hiJ;
        }
        if (lo <= hi) {
          next.spread = scale;
          next.x = clampNumber(preferred, lo, hi) * sign * WHITE_KEY_PITCH;
          break;
        }
        if (scale >= MAX_PALM_SPREAD_X - BEAT_EPS) break;
      }
    }
    const dist = Math.abs(next.x - pose.x) / WHITE_KEY_PITCH;
    const travelSeconds = 0.095 + Math.min(0.14, dist * 0.012);
    pose.travel = Math.min((next.beat - pose.beat) * 0.85, (travelSeconds * effBpm) / 60);
    for (let ni = 0; ni < pose.notes.length; ni++) {
      const n = pose.notes[ni];
      let dest: Contact | undefined;
      for (let mi = 0; mi < next.notes.length; mi++) {
        if (next.notes[mi].finger === n.finger) {
          dest = next.notes[mi];
          break;
        }
      }
      if (dest?.midi === n.midi) continue;
      let sameIdInNext = false;
      for (let mi = 0; mi < next.notes.length; mi++) {
        if (next.notes[mi].id === n.id) {
          sameIdInNext = true;
          break;
        }
      }
      if (sameIdInNext) continue;
      const reach = (midiKeyX(n.midi) * signOverPitch - (next.x * sign) / WHITE_KEY_PITCH) / next.spread;
      const overflow = Math.max(REACH_MIN[n.finger] - reach, reach - REACH_MAX[n.finger]);
      const blackBackout = midiIsBlack(n.midi) === 1 && next.blackShift - pose.blackShift > 0.14;
      const lift = Math.max(
        dest ? 0.65 : 0,
        overflow > 0.001 ? Math.min(0.92, 0.55 + overflow * 0.25) : 0,
        dist > 1.2 ? 0.72 : 0,
        blackBackout ? 0.80 : 0,
      );
      if (lift > 0) {
        const contact =
          concertFingering && next.beat - pose.beat <= 0.061
            ? Math.min((next.beat - pose.beat) / 2, effBpm / 3600)
            : 0;
        n.release = Math.min(
          n.release,
          Math.max(pose.beat + contact, next.beat - pose.travel * lift),
        );
      }
    }
  }
}

const ALLEY_FRACS_4 = [0.5, -0.5, 1, -1] as const;
const ALLEY_FRACS_3 = [0, 0.5, -0.5] as const;
const TAN_ACTIVE_MAX_SPLAY = new Float64Array([
  0,
  Math.tan(ACTIVE_MAX_SPLAY_RAD[1]),
  Math.tan(ACTIVE_MAX_SPLAY_RAD[2]),
  Math.tan(ACTIVE_MAX_SPLAY_RAD[3]),
  Math.tan(ACTIVE_MAX_SPLAY_RAD[4]),
  Math.tan(ACTIVE_MAX_SPLAY_RAD[5]),
]);
const _tmpSidePen: BlackKeySidePenResult = { pen: 0, targetX: 0, hasBothWalls: false };

function computePoseBlackShiftScalar(
  notes: readonly Contact[],
  fingers: readonly FingerNumber[],
): number {
  let needsBlackReach = false;
  let thumbNeedsBlack = false;
  let pinkyNeedsBlack = false;
  for (let i = 0; i < notes.length; i++) {
    if (!midiIsBlack(notes[i].midi)) continue;
    needsBlackReach = true;
    if (fingers[i] === 1) thumbNeedsBlack = true;
    else if (fingers[i] === 5) pinkyNeedsBlack = true;
  }
  if (!needsBlackReach) return 0;
  if (thumbNeedsBlack) return -0.50;
  const activeSpanX = midiKeyX(notes[notes.length - 1].midi) - midiKeyX(notes[0].midi);
  if (activeSpanX >= WHITE_KEY_PITCH * 4.2) return -0.24;
  if (!pinkyNeedsBlack && notes.length >= 2) {
    for (let k = 1; k < notes.length; k++) {
      const mA = notes[k - 1].midi;
      const mB = notes[k].midi;
      const bA = midiIsBlack(mA);
      const bB = midiIsBlack(mB);
      if (
        bA !== bB &&
        Math.abs(midiKeyX(mB) - midiKeyX(mA)) < 0.17 &&
        Math.abs(fingers[k] - fingers[k - 1]) === 1
      ) {
        return -0.04;
      }
    }
  }
  return -0.18;
}

const _tmpHeld: Contact[] = [];
const _tmpShared: Contact[] = [];
const DP_STRIDE = 16;
let _dpParentBuf = new Int8Array(4096 * DP_STRIDE);
let _dpXBuf = new Float64Array(4096 * DP_STRIDE);
const _dpPrevCostA = new Float64Array(DP_STRIDE);
const _dpCurCostA = new Float64Array(DP_STRIDE);
const _dpPrevXA = new Float64Array(DP_STRIDE);
const _dpCurXA = new Float64Array(DP_STRIDE);
const _dpSidePenCache = new Float64Array(30);
const _pairMidiSign = new Int8Array(25);
const _pairGapKeys = new Float64Array(25);
const _pairRelOk = new Uint8Array(5);
const _pairSameKeyFlag = new Uint8Array(25);
const _pairSameKeyDiffFPen = new Float64Array(25);
const _pairDiffKeySameFPen = new Float64Array(25);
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

function hasPedalCoveringRange(
  pedalEvents: SongDefinition['pedalEvents'] | undefined,
  startBeat: number,
  endBeat: number,
): boolean {
  if (!pedalEvents) return false;
  for (let i = 0; i < pedalEvents.length; i++) {
    const p = pedalEvents[i];
    if (p.startBeat <= startBeat && p.endBeat >= endBeat) return true;
  }
  return false;
}

function findContactIndexById(notes: readonly Contact[], id: string): number {
  for (let i = 0; i < notes.length; i++) {
    if (notes[i].id === id) return i;
  }
  return -1;
}

function findContactById(notes: readonly Contact[], id: string): Contact | undefined {
  for (let i = 0; i < notes.length; i++) {
    if (notes[i].id === id) return notes[i];
  }
  return undefined;
}

function allNotesExceptIn(notes: readonly Contact[], skip: Contact, target: readonly Contact[]): boolean {
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    if (n === skip) continue;
    let found = false;
    for (let j = 0; j < target.length; j++) {
      if (target[j].id === n.id) {
        found = true;
        break;
      }
    }
    if (!found) return false;
  }
  return true;
}

function isStoredFingerLocallySaneAt(
  poses: readonly HandPose[],
  attackIndex: readonly number[],
  sign: 1 | -1,
  pi: number,
): boolean {
  const ns = poses[pi].notes;
  for (let k = 0; k < ns.length; k++) {
    const f = ns[k].finger;
    if (!f || f < 1 || f > 5) return false;
  }
  if (ns.length >= 2) {
    let hasThumb = false;
    let hasPinky = false;
    for (let k = 0; k < ns.length; k++) {
      if (ns[k].finger === 1) hasThumb = true;
      else if (ns[k].finger === 5) hasPinky = true;
      if (k > 0 && sign * (ns[k].finger - ns[k - 1].finger) <= 0) return false;
    }
    const chordSpan = ns[ns.length - 1].midi - ns[0].midi;
    const chordSpanKeys = (midiKeyX(ns[ns.length - 1].midi) - midiKeyX(ns[0].midi)) * INV_WHITE_KEY_PITCH;
    if (ns.length < 5) {
      if (chordSpanKeys >= 5.0 && !hasThumb) return false;
      if (chordSpan >= 10 && (!hasThumb || !hasPinky)) return false;
    }
    if (ns.length === 2) {
      const span = chordSpan;
      const loF = ns[0].finger < ns[1].finger ? ns[0].finger : ns[1].finger;
      const hiF = ns[0].finger > ns[1].finger ? ns[0].finger : ns[1].finger;
      if (span >= 2 && span <= 5 && loF === 1 && hiF === 5) return false;
      if (span >= 3 && span <= 5 && ((loF === 3 && hiF === 4) || (loF === 4 && hiF === 5))) {
        return false;
      }
      if (span >= 5 && loF === 1 && hiF === 2) return false;
      if (span <= 4) {
        for (let k = 0; k < 2; k++) {
          if (midiIsBlack(ns[k].midi) && (ns[k].finger === 1 || ns[k].finger === 5)) {
            return false;
          }
        }
      }
    }
    const edgeIdx = sign === 1 ? ns.length - 1 : 0;
    const innerIdx = sign === 1 ? 0 : ns.length - 1;
    if (pi > 0 && attackIndex[pi - 1] >= 0 && poses[pi].beat - poses[pi - 1].beat <= 0.65) {
      const p = poses[pi - 1].notes[attackIndex[pi - 1]];
      const pF = p.finger;
      const edge = ns[edgeIdx];
      if (pF >= 2 && edge.finger >= 2 && p.midi !== edge.midi) {
        const dm = edge.midi - p.midi;
        const dir = Math.sign(dm) * sign;
        if (Math.abs(dm) <= 4 && Math.sign(edge.finger - pF) === -dir) return false;
      }
      const inner = ns[innerIdx];
      if (pF >= 1 && inner.finger >= 1 && p.midi !== inner.midi) {
        const dm = inner.midi - p.midi;
        const dir = Math.sign(dm) * sign;
        if (pF >= 2 && inner.finger >= 2 && Math.abs(dm) <= 4 && Math.sign(inner.finger - pF) === -dir) {
          return false;
        }
      }
    }
    return true;
  }
  const curIdx = attackIndex[pi];
  if (curIdx < 0) return true;
  const cur = ns[curIdx];
  const fCur = cur.finger;
  const curBlack = midiIsBlack(cur.midi) !== 0;
  if (curBlack && fCur === 1) {
    const prevSingle =
      pi > 0 && attackIndex[pi - 1] >= 0
        ? poses[pi - 1].notes[attackIndex[pi - 1]]
        : undefined;
    const nextSingle =
      pi + 1 < poses.length && attackIndex[pi + 1] >= 0
        ? poses[pi + 1].notes[attackIndex[pi + 1]]
        : undefined;
    const allBlackCtx =
      (!prevSingle || midiIsBlack(prevSingle.midi) !== 0) &&
      (!nextSingle || midiIsBlack(nextSingle.midi) !== 0);
    const wideCtx =
      allBlackCtx &&
      ((prevSingle && Math.abs(cur.midi - prevSingle.midi) >= 12) ||
        (nextSingle && Math.abs(nextSingle.midi - cur.midi) >= 12));
    if (!wideCtx) return false;
  }
  if (curBlack && fCur === 5) {
    const prevSingle =
      pi > 0 && attackIndex[pi - 1] >= 0
        ? poses[pi - 1].notes[attackIndex[pi - 1]]
        : undefined;
    const nextSingle =
      pi + 1 < poses.length && attackIndex[pi + 1] >= 0
        ? poses[pi + 1].notes[attackIndex[pi + 1]]
        : undefined;
    const wideLeap8 =
      (prevSingle && Math.abs(cur.midi - prevSingle.midi) >= 8) ||
      (nextSingle && Math.abs(nextSingle.midi - cur.midi) >= 8);
    if (!wideLeap8) return false;
  }
  if (
    pi + 1 < poses.length &&
    poses[pi + 1].notes.length >= 2 &&
    poses[pi + 1].beat - poses[pi].beat <= 0.65
  ) {
    const nxt = poses[pi + 1].notes;
    const inner = nxt[sign === 1 ? 0 : nxt.length - 1];
    if (fCur >= 2 && inner.finger >= 2 && inner.midi !== cur.midi) {
      const dm = inner.midi - cur.midi;
      const dir = Math.sign(dm) * sign;
      if (Math.abs(dm) <= 4 && Math.sign(inner.finger - fCur) === -dir) return false;
    }
  }
  if (pi > 0 && attackIndex[pi - 1] >= 0) {
    const a = poses[pi - 1].notes[attackIndex[pi - 1]];
    const dtP = poses[pi].beat - poses[pi - 1].beat;
    if (dtP > 0.02 && dtP <= 0.65 && a.midi !== cur.midi) {
      const fA = a.finger;
      const fB = cur.finger;
      if (fA && fB && fA >= 1 && fA <= 5 && fB >= 1 && fB <= 5) {
        if (fA === fB) return false;
        const dm = cur.midi - a.midi;
        const dir = Math.sign(dm) * sign;
        if (Math.sign(fB - fA) === -dir) {
          if (Math.abs(dm) >= 5) {
            if (fA !== 1 && fB !== 1) return false;
          } else if (fA >= 2 && fB >= 2) {
            if (!(Math.abs(dm) === 1 && midiIsBlack(a.midi) !== midiIsBlack(cur.midi))) {
              return false;
            }
          }
        }
      }
    }
  }
  if (pi + 1 < poses.length && attackIndex[pi + 1] >= 0) {
    const nxt = poses[pi + 1].notes[attackIndex[pi + 1]];
    const dtN = poses[pi + 1].beat - poses[pi].beat;
    if (dtN > 0.02 && dtN <= 0.65 && cur.midi !== nxt.midi && cur.finger && nxt.finger) {
      if (cur.finger === nxt.finger) return false;
      const dmN = nxt.midi - cur.midi;
      if (
        Math.abs(dmN) >= 5 &&
        Math.sign(nxt.finger - cur.finger) === -Math.sign(dmN) * sign &&
        cur.finger !== 1 &&
        nxt.finger !== 1
      ) {
        return false;
      }
    }
  }
  return true;
}

const _poseBlackFlags = new Int32Array(12);

function computePoseBlackFlags(
  poses: HandPose[],
  pi: number,
  dirSign: 1 | -1,
  concertFingering: boolean,
  allBlackCtxPose: boolean,
  anyWhite: boolean,
  prevMaxRel: number,
  isBlackBuf: Uint8Array,
  hintBuf: Int8Array,
  octaveLink: Uint8Array,
): void {
  const isRight = dirSign === 1;
  _poseBlackFlags[0] = 0;
  _poseBlackFlags[1] = 0;
  _poseBlackFlags[2] = 0;
  _poseBlackFlags[3] = 0;
  _poseBlackFlags[4] = 0;
  _poseBlackFlags[5] = 0;
  _poseBlackFlags[6] = 0;
  _poseBlackFlags[7] = 0;
  _poseBlackFlags[8] = 0;
  _poseBlackFlags[9] = 0;
  _poseBlackFlags[10] = 0;
  _poseBlackFlags[11] = 0;
  const pose = poses[pi];
  const notes = pose.notes;
  const nLen = notes.length;
  const spanSemitones = nLen === 2 ? notes[1].midi - notes[0].midi : 0;
  const prev = pi > 0 ? poses[pi - 1] : undefined;
  const nextPose = pi + 1 < poses.length ? poses[pi + 1] : undefined;

  let prevMax = -Infinity;
  let prevMin = Infinity;
  let nextMax = -Infinity;
  let nextMin = Infinity;
  let prevWhite = false;
  let nextWhite = false;
  if (prev) {
    const pns = prev.notes;
    for (let k = 0; k < pns.length; k++) {
      const pm = pns[k].midi;
      if (pm > prevMax) prevMax = pm;
      if (pm < prevMin) prevMin = pm;
      if (midiIsBlack(pm) === 0) prevWhite = true;
    }
  }
  if (nextPose) {
    const nns = nextPose.notes;
    for (let k = 0; k < nns.length; k++) {
      const qm = nns[k].midi;
      if (qm > nextMax) nextMax = qm;
      if (qm < nextMin) nextMin = qm;
      if (midiIsBlack(qm) === 0) nextWhite = true;
    }
  }
  let isOuterPeak5Pose = false;
  if (nLen === 1) {
    const nm = notes[0].midi;
    isOuterPeak5Pose = isRight
      ? nm >= prevMax &&
        nm >= nextMax &&
        (nm > prevMax ||
          nm > nextMax ||
          (!!prev && prevMin < nm) ||
          (!!nextPose && nextMin < nm))
      : nm <= prevMin &&
        nm <= nextMin &&
        (nm < prevMin ||
          nm < nextMin ||
          (!!prev && prevMax > nm) ||
          (!!nextPose && nextMax > nm));
  }
  const hasPrevOrNextWhitePose = prevWhite || nextWhite;
  const hasWhiteCtx5Pose = anyWhite || hasPrevOrNextWhitePose;
  _poseBlackFlags[0] = isOuterPeak5Pose ? 1 : 0;
  _poseBlackFlags[1] = hasWhiteCtx5Pose ? 1 : 0;
  _poseBlackFlags[2] = hasPrevOrNextWhitePose ? 1 : 0;

  if (
    concertFingering ||
    allBlackCtxPose ||
    !hasWhiteCtx5Pose ||
    !(nLen === 1 || (nLen === 2 && spanSemitones <= 4))
  ) {
    return;
  }

  const prev2Pose = pi > 1 ? poses[pi - 2] : undefined;
  const prev3Pose = pi > 2 ? poses[pi - 3] : undefined;
  const next2Pose = pi + 2 < poses.length ? poses[pi + 2] : undefined;
  const next3Pose = pi + 3 < poses.length ? poses[pi + 3] : undefined;
  const next4Pose = pi + 4 < poses.length ? poses[pi + 4] : undefined;
  const next5Pose = pi + 5 < poses.length ? poses[pi + 5] : undefined;
  const prevNotes = prev ? prev.notes : null;
  const nextNotes = nextPose ? nextPose.notes : null;
  const prevLenA = prevNotes ? prevNotes.length : 0;
  const nextLenA = nextNotes ? nextNotes.length : 0;
  const prevSpanGE5 = prevLenA >= 2 && prevNotes![prevLenA - 1].midi - prevNotes![0].midi >= 5;
  const nextSpanGE5 = nextLenA >= 2 && nextNotes![nextLenA - 1].midi - nextNotes![0].midi >= 5;
  const hasAnyHeld2 =
    nLen === 2 &&
    !!prevNotes &&
    (notes[0].startBeat < pose.beat - BEAT_EPS || notes[1].startBeat < pose.beat - BEAT_EPS);

  let thumbBlockMask = 0;
  let pinkyBlockMask = 0;
  let prevAnchorMask = 0;
  let prevLeap8ThumbMask = 0;
  let prevLeap8PinkyMask = 0;
  let prevTritoneApexMask = 0;
  let prevArpFlags = 0;
  let prevArpPassMask = 0;
  let prevChromPassMask = 0;

  for (let j = 0; j < nLen; j++) {
    if (!isBlackBuf[j]) continue;
    const n = notes[j];
    if (hasAnyHeld2 || (!!prevNotes && n.startBeat < pose.beat - BEAT_EPS)) continue;
    const nm = n.midi;
    let prevMinD = 0;
    let nextMinD = 0;
    let prevMaxD = 0;
    let nextMaxD = 0;
    let prevOpp10Thumb = false;
    let nextOpp10Thumb = false;
    let prevOpp10Pinky = false;
    let nextOpp10Pinky = false;
    let prevOpp8Thumb = false;
    let prevOpp8Pinky = false;
    let nextOpp8Thumb = false;
    let nextOpp8Pinky = false;
    let prevSameMidi = false;
    let nextWideSameThumb = false;
    let nextWideSamePinky = false;
    if (prevNotes) {
      prevMinD = Infinity;
      for (let pk = 0; pk < prevLenA; pk++) {
        const pm = prevNotes[pk].midi;
        if (prevSpanGE5 && pm === nm && prevNotes[pk].release >= prevMaxRel - 0.05) {
          prevSameMidi = true;
        }
        const d = nm > pm ? nm - pm : pm - nm;
        if (d < prevMinD) prevMinD = d;
        if (d > prevMaxD) prevMaxD = d;
        if (isRight ? pm >= nm + 10 : pm <= nm - 10) prevOpp10Thumb = true;
        if (isRight ? pm <= nm - 10 : pm >= nm + 10) prevOpp10Pinky = true;
        if (isRight ? pm >= nm + 8 : pm <= nm - 8) prevOpp8Thumb = true;
        if (isRight ? pm <= nm - 8 : pm >= nm + 8) prevOpp8Pinky = true;
      }
    }
    if (nextNotes) {
      nextMinD = Infinity;
      const nextThumbEdge = isRight ? 0 : nextLenA - 1;
      const nextPinkyEdge = isRight ? nextLenA - 1 : 0;
      const nextSpan = nextLenA >= 2 ? nextNotes[nextLenA - 1].midi - nextNotes[0].midi : 0;
      let heldInNext = false;
      for (let nk = 0; nk < nextLenA; nk++) {
        const q = nextNotes[nk];
        const qm = q.midi;
        if (q.id === n.id) heldInNext = true;
        if (nextSpanGE5 && (q.id === n.id || qm === nm)) {
          if (nk === nextThumbEdge && (q.id === n.id || nextSpan >= 8 || nextLenA >= 4)) {
            nextWideSameThumb = true;
          }
          if (nk === nextPinkyEdge && (q.id === n.id || nextSpan >= 8 || nextLenA >= 4)) {
            nextWideSamePinky = true;
          }
        }
        const d = qm > nm ? qm - nm : nm - qm;
        if (d < nextMinD) nextMinD = d;
        if (d > nextMaxD) nextMaxD = d;
        if (isRight ? qm >= nm + 10 : qm <= nm - 10) nextOpp10Thumb = true;
        if (isRight ? qm <= nm - 10 : qm >= nm + 10) nextOpp10Pinky = true;
        if (isRight ? qm >= nm + 8 : qm <= nm - 8) nextOpp8Thumb = true;
        if (isRight ? qm <= nm - 8 : qm >= nm + 8) nextOpp8Pinky = true;
      }
      if (heldInNext) {
        for (let look = 2; look <= 4 && pi + look < poses.length; look++) {
          const lp = poses[pi + look];
          const lns = lp.notes;
          const lIdx = findContactIndexById(lns, n.id);
          if (lIdx < 0) break;
          if (lns.length >= 2 && lns[lns.length - 1].midi - lns[0].midi >= 5) {
            if (lIdx === (isRight ? 0 : lns.length - 1)) nextWideSameThumb = true;
            if (lIdx === (isRight ? lns.length - 1 : 0)) nextWideSamePinky = true;
            break;
          }
        }
      }
    }

    if (prevSameMidi) prevAnchorMask |= 1 << j;

    const wideLeap12 = prevMinD >= 12 || nextMinD >= 12;
    const wideOpp10Thumb =
      (prevMinD >= 5 && prevOpp10Thumb) || (nextMinD >= 5 && nextOpp10Thumb);
    const wideOpp10Pinky =
      (prevMinD >= 5 && prevOpp10Pinky) || (nextMinD >= 5 && nextOpp10Pinky);

    let wideArpThumb = false;
    let wideArpPinky = false;
    if (nLen === 1) {
      const prevSameInward =
        !!prev &&
        prev.notes.length === 1 &&
        pose.beat - prev.beat <= 0.65 + BEAT_EPS &&
        (nm - prev.notes[0].midi) * dirSign < 0;
      const isThumbTurnaround =
        !!prev &&
        pose.beat - prev.beat <= 0.65 + BEAT_EPS &&
        (isRight ? nm < prevMin : nm > prevMax);
      if (
        nextPose &&
        next2Pose &&
        nextPose.notes.length === 1 &&
        next2Pose.notes.length === 1 &&
        nextPose.beat - pose.beat <= 0.65 + BEAT_EPS &&
        next2Pose.beat - nextPose.beat <= 0.65 + BEAT_EPS
      ) {
        const bM = nextPose.notes[0].midi;
        const cM = next2Pose.notes[0].midi;
        const g1 = (bM - nm) * dirSign;
        const g2 = (cM - bM) * dirSign;
        const n4OuterM = next4Pose
          ? next4Pose.notes[isRight ? next4Pose.notes.length - 1 : 0].midi
          : 0;
        const n4InnerM = next4Pose
          ? next4Pose.notes[isRight ? 0 : next4Pose.notes.length - 1].midi
          : 0;
        const cont2OutAfterC =
          !!next3Pose &&
          !!next4Pose &&
          next3Pose.notes.length === 1 &&
          next3Pose.beat - next2Pose.beat <= 0.65 + BEAT_EPS &&
          next4Pose.beat - next3Pose.beat <= 0.65 + BEAT_EPS &&
          (next3Pose.notes[0].midi - cM) * dirSign > 0 &&
          (n4OuterM - next3Pose.notes[0].midi) * dirSign > 0;
        const cont2InAfterC =
          !!next3Pose &&
          !!next4Pose &&
          next3Pose.notes.length === 1 &&
          next3Pose.beat - next2Pose.beat <= 0.65 + BEAT_EPS &&
          next4Pose.beat - next3Pose.beat <= 0.65 + BEAT_EPS &&
          (next3Pose.notes[0].midi - cM) * dirSign < 0 &&
          (n4InnerM - next3Pose.notes[0].midi) * dirSign < 0;
        if (
          g1 >= 2 &&
          g2 >= 2 &&
          g1 <= 9 &&
          g2 <= 9 &&
          g1 + g2 >= 9 &&
          !cont2OutAfterC &&
          (octaveLink[pi] === 1 || hintBuf[j] === 1 || g1 + g2 >= 11)
        ) {
          wideArpThumb = true;
        }
        if (
          !prevSameInward &&
          g1 <= -2 &&
          g2 <= -2 &&
          g1 >= -9 &&
          g2 >= -9 &&
          -(g1 + g2) >= 9 &&
          !cont2InAfterC &&
          (octaveLink[pi] === 1 || hintBuf[j] === 5 || -(g1 + g2) >= 11)
        ) {
          wideArpPinky = true;
        }
        if (
          next3Pose &&
          next3Pose.notes.length === 1 &&
          next3Pose.beat - next2Pose.beat <= 0.65 + BEAT_EPS
        ) {
          const dM = next3Pose.notes[0].midi;
          const g3 = (dM - cM) * dirSign;
          const n5OuterM = next5Pose
            ? next5Pose.notes[isRight ? next5Pose.notes.length - 1 : 0].midi
            : 0;
          const n5InnerM = next5Pose
            ? next5Pose.notes[isRight ? 0 : next5Pose.notes.length - 1].midi
            : 0;
          const cont2OutAfterD =
            !!next4Pose &&
            !!next5Pose &&
            next4Pose.notes.length === 1 &&
            next4Pose.beat - next3Pose.beat <= 0.65 + BEAT_EPS &&
            next5Pose.beat - next4Pose.beat <= 0.65 + BEAT_EPS &&
            (next4Pose.notes[0].midi - dM) * dirSign > 0 &&
            (n5OuterM - next4Pose.notes[0].midi) * dirSign > 0;
          const cont2InAfterD =
            !!next4Pose &&
            !!next5Pose &&
            next4Pose.notes.length === 1 &&
            next4Pose.beat - next3Pose.beat <= 0.65 + BEAT_EPS &&
            next5Pose.beat - next4Pose.beat <= 0.65 + BEAT_EPS &&
            (next4Pose.notes[0].midi - dM) * dirSign < 0 &&
            (n5InnerM - next4Pose.notes[0].midi) * dirSign < 0;
          const canPassWhiteAfterD =
            cont2OutAfterD &&
            isThumbTurnaround &&
            midiIsBlack(next4Pose!.notes[0].midi) === 0;
          if (
            g1 >= 2 &&
            g2 >= 2 &&
            g3 >= 2 &&
            g1 <= 9 &&
            g2 <= 9 &&
            g3 <= 9 &&
            g1 + g2 + g3 >= 11 &&
            (!cont2OutAfterD || canPassWhiteAfterD)
          ) {
            wideArpThumb = true;
          }
          if (
            !prevSameInward &&
            g1 <= -2 &&
            g2 <= -2 &&
            g3 <= -2 &&
            g1 >= -9 &&
            g2 >= -9 &&
            g3 >= -9 &&
            -(g1 + g2 + g3) >= 11 &&
            !cont2InAfterD
          ) {
            wideArpPinky = true;
          }
        }
      }
      if (
        prev &&
        prev2Pose &&
        prev.notes.length === 1 &&
        prev2Pose.notes.length === 1 &&
        pose.beat - prev.beat <= 0.65 + BEAT_EPS &&
        prev.beat - prev2Pose.beat <= 0.65 + BEAT_EPS
      ) {
        const aM = prev2Pose.notes[0].midi;
        const bM = prev.notes[0].midi;
        const g1 = (bM - aM) * dirSign;
        const g2 = (nm - bM) * dirSign;
        if (g1 >= 1 && g2 >= 1 && g1 + g2 >= 9) prevArpFlags |= 4;
        if (g1 <= -1 && g2 <= -1 && -(g1 + g2) >= 9) prevArpFlags |= 1;
        if (
          prev3Pose &&
          prev3Pose.notes.length === 1 &&
          prev2Pose.beat - prev3Pose.beat <= 0.65 + BEAT_EPS
        ) {
          const zM = prev3Pose.notes[0].midi;
          const g0 = (aM - zM) * dirSign;
          if (g0 >= 1 && g1 >= 1 && g2 >= 1 && g0 + g1 + g2 >= 11) prevArpFlags |= 8;
          if (g0 <= -1 && g1 <= -1 && g2 <= -1 && -(g0 + g1 + g2) >= 11) prevArpFlags |= 2;
        }
      }
    }

    const isConnectedPair =
      !!prev &&
      !!nextPose &&
      pose.beat - prev.beat <= 0.65 + BEAT_EPS &&
      nextPose.beat - pose.beat <= 0.65 + BEAT_EPS;
    const isThumbOuterApex =
      nLen === 1 &&
      isConnectedPair &&
      (isRight ? nm < prevMin && nm < nextMin : nm > prevMax && nm > nextMax);
    const brokenChordApexPure =
      isThumbOuterApex &&
      (prevMaxD >= 7 || nextMaxD >= 7 || (prevMinD >= 6 && nextMinD >= 6));
    if (isThumbOuterApex && !brokenChordApexPure && prevMaxD >= 6) {
      prevTritoneApexMask |= 1 << j;
    }
    if (prevNotes && prevMinD >= 8 && prevOpp8Thumb) prevLeap8ThumbMask |= 1 << j;
    if (prevNotes && prevMinD >= 8 && prevOpp8Pinky) prevLeap8PinkyMask |= 1 << j;
    const wideNextLeap8Thumb =
      nLen === 1 && !!nextNotes && nextMinD >= 8 && nextOpp8Thumb && nextLenA >= 2;
    const wideNextLeap8Pinky =
      nLen === 1 && !!nextNotes && nextMinD >= 8 && nextOpp8Pinky && nextLenA >= 2;

    const chromGeom =
      nLen === 1 &&
      !!prev &&
      !!nextPose &&
      prev.notes.length === 1 &&
      nextPose.notes.length === 1 &&
      pose.beat - prev.beat <= 0.55 + BEAT_EPS &&
      nextPose.beat - pose.beat <= 0.55 + BEAT_EPS &&
      (nm - prev.notes[0].midi) * dirSign >= 1 &&
      (nm - prev.notes[0].midi) * dirSign <= 4 &&
      (nextPose.notes[0].midi - nm) * dirSign >= 1 &&
      (nextPose.notes[0].midi - nm) * dirSign <= 4;
    if (chromGeom) prevChromPassMask |= 1 << j;

    // Monotone wide arpeggio thumb pass: outward requires span >= 10st (each step >= 3st);
    // inward requires span >= 10st and a wide >= 6st inward step so next crosses with f3+.
    if (nLen === 1 && isConnectedPair && prev!.notes.length === 1 && nextPose!.notes.length === 1) {
      const s1 = (nm - prev!.notes[0].midi) * dirSign;
      const s2 = (nextPose!.notes[0].midi - nm) * dirSign;
      if ((s1 >= 3 && s2 >= 3 && s1 + s2 >= 10) || (s1 <= -3 && s2 <= -6 && -(s1 + s2) >= 10)) {
        prevArpPassMask |= 1 << j;
      }
    }

    const thumbUnderIntoWideChordGeom =
      nLen === 1 &&
      !!prev2Pose &&
      !!prev &&
      !!nextPose &&
      prev2Pose.notes.length === 1 &&
      prev.notes.length === 1 &&
      nextPose.notes.length >= 2 &&
      prev.beat - prev2Pose.beat <= 0.55 + BEAT_EPS &&
      pose.beat - prev.beat <= 0.55 + BEAT_EPS &&
      nextPose.beat - pose.beat <= 0.75 + BEAT_EPS &&
      (prev.notes[0].midi - prev2Pose.notes[0].midi) * dirSign >= 1 &&
      (prev.notes[0].midi - prev2Pose.notes[0].midi) * dirSign <= 5 &&
      (nm - prev.notes[0].midi) * dirSign >= 1 &&
      (nm - prev.notes[0].midi) * dirSign <= 2 &&
      nextPose.notes[nextPose.notes.length - 1].midi - nextPose.notes[0].midi >= 8;

    const thumbAllowed =
      wideLeap12 ||
      wideOpp10Thumb ||
      nextWideSameThumb ||
      wideArpThumb ||
      brokenChordApexPure ||
      wideNextLeap8Thumb ||
      (thumbUnderIntoWideChordGeom && (hintBuf[j] === 1 || notes[j].finger === 1));
    if (!thumbAllowed) thumbBlockMask |= 1 << j;

    const pinkyAllowed =
      wideLeap12 ||
      wideOpp10Pinky ||
      nextWideSamePinky ||
      wideArpPinky ||
      wideNextLeap8Pinky ||
      isOuterPeak5Pose;
    if (!pinkyAllowed) pinkyBlockMask |= 1 << j;
  }

  _poseBlackFlags[3] = thumbBlockMask;
  _poseBlackFlags[4] = pinkyBlockMask;
  _poseBlackFlags[5] = prevAnchorMask;
  _poseBlackFlags[6] = prevLeap8ThumbMask;
  _poseBlackFlags[7] = prevLeap8PinkyMask;
  _poseBlackFlags[8] = prevTritoneApexMask;
  _poseBlackFlags[9] = prevArpFlags;
  _poseBlackFlags[10] = prevArpPassMask;
  _poseBlackFlags[11] = prevChromPassMask;
}

export function planFingersForRig(
  rig: { hand: Hand; sign: 1 | -1; poses: HandPose[] },
  song: Pick<SongDefinition, 'id' | 'bpm' | 'pedalEvents'>,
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
    if (!concertFingering && rig.hand === 'left' && otherPoses?.length && poses.length) {
      separateInnerVoices(poses, otherPoses);
    }
    if (concertFingering) {
      for (let i = 2; i < poses.length; i++) {
        const grace = poses[i - 2];
        const prevP = poses[i - 1];
        const pose = poses[i];
        if (
          grace.notes.length !== 1 ||
          prevP.notes.length !== 1 ||
          pose.notes.length !== 2 ||
          prevP.beat - grace.beat > 0.061 ||
          pose.beat - prevP.beat < 0.2
        ) {
          continue;
        }
        const held = prevP.notes[0];
        if (
          Math.abs(held.midi - grace.notes[0].midi) < 12 ||
          pose.notes[1].midi - pose.notes[0].midi < 10 ||
          held.release - pose.beat > 0.061 ||
          !hasPedalCoveringRange(song.pedalEvents, prevP.beat, pose.beat)
        ) {
          continue;
        }
        const index = findContactIndexById(pose.notes, held.id);
        if (index >= 0) {
          held.release = pose.beat;
          pose.notes.splice(index, 1);
        }
      }
    }
    const ROLL_STEP_MAX = ROLLED_CHORD_MAX_STEP_BEATS + BEAT_EPS;
    for (let i = 1; i + 1 < poses.length; i++) {
      const prevPose = poses[i - 1];
      const pose = poses[i];
      const next = poses[i + 1];
      if (
        pose.notes.length < 3 ||
        pose.beat - prevPose.beat > ROLL_STEP_MAX ||
        next.beat - pose.beat > ROLL_STEP_MAX
      ) {
        continue;
      }
      const ascending =
        next.notes[next.notes.length - 1].midi > pose.notes[pose.notes.length - 1].midi;
      const edge = ascending ? 0 : pose.notes.length - 1;
      const first = pose.notes[edge];
      const last = next.notes[ascending ? next.notes.length - 1 : 0];
      if (
        Math.abs(last.midi - first.midi) <= MAX_HAND_SPAN_SEMITONES ||
        next.beat - first.startBeat > ROLLED_CHORD_MAX_SPREAD_BEATS + BEAT_EPS ||
        first.startBeat + first.durationBeats - next.beat < ROLLED_CHORD_MIN_OVERLAP_BEATS ||
        !allNotesExceptIn(pose.notes, first, next.notes)
      ) {
        continue;
      }
      const held = findContactById(prevPose.notes, first.id);
      if (
        held &&
        hasPedalCoveringRange(song.pedalEvents, prevPose.beat, next.beat)
      ) {
        held.release = Math.min(held.release, pose.beat);
        pose.notes.splice(edge, 1);
      }
    }

    // Release an over-wide rolled-arpeggio bass/top anchor before its partner when a peak chord
    // within the roll spread drops that anchor anyway (> MAX_HAND_SPAN_SEMITONES) and keeping
    // both across the intermediate poses would create an unplayable >= 8-semitone stretch into an octave peak.
    for (let i = 1; i + 2 < poses.length; i++) {
      const prevPose = poses[i - 1];
      const pose = poses[i];
      if (pose.notes.length < 2 || pose.beat - prevPose.beat > ROLL_STEP_MAX) continue;
      let peakIdx = -1;
      for (let k = i + 1; k < poses.length && k <= i + 2; k++) {
        if (poses[k].beat - poses[k - 1].beat > ROLL_STEP_MAX) break;
        if (poses[k].notes.length >= 3) {
          peakIdx = k;
        }
      }
      if (peakIdx < 0) continue;
      const peak = poses[peakIdx];
      const ascending = peak.notes[peak.notes.length - 1].midi > prevPose.notes[prevPose.notes.length - 1].midi;
      const first = ascending ? pose.notes[0] : pose.notes[pose.notes.length - 1];
      if (first.startBeat >= pose.beat - BEAT_EPS) continue;
      const peakEdge = ascending ? peak.notes[peak.notes.length - 1] : peak.notes[0];
      if (
        Math.abs(peakEdge.midi - first.midi) <= MAX_HAND_SPAN_SEMITONES ||
        peak.beat - first.startBeat > ROLLED_CHORD_MAX_SPREAD_BEATS + BEAT_EPS ||
        findContactIndexById(peak.notes, first.id) >= 0
      ) {
        continue;
      }
      const partner = ascending ? pose.notes[1] : pose.notes[pose.notes.length - 2];
      const peakSpan = peak.notes[peak.notes.length - 1].midi - peak.notes[0].midi;
      if (
        Math.abs(partner.midi - first.midi) !== 8 ||
        midiIsBlack(partner.midi) !== 0 ||
        peakSpan < 11 ||
        !allNotesExceptIn(pose.notes, first, peak.notes)
      ) {
        continue;
      }
      const held = findContactById(prevPose.notes, first.id);
      if (!held) continue;
      held.release = Math.min(held.release, pose.beat);
      trimmedRollPose[i] = 1;
      for (let k = i; k < peakIdx; k++) {
        const idx = findContactIndexById(poses[k].notes, first.id);
        if (idx >= 0) poses[k].notes.splice(idx, 1);
      }
    }

    for (let i = 1; i < poses.length; i++) {
      const p = poses[i];
      const prior = poses[i - 1];
      if (p.notes.length !== 2 || p.beat - prior.beat < 0.12 || p.beat - prior.beat > 0.3) {
        continue;
      }
      let held = -1;
      for (let k = 0; k < 2; k++) {
        const n = p.notes[k];
        if (
          n.startBeat === prior.beat &&
          n.durationBeats <= 0.33 &&
          n.release - p.beat <= 0.055 &&
          (n.release - p.beat) * 60 <= effBpm * 0.025
        ) {
          held = k;
          break;
        }
      }
      if (
        held < 0 ||
        p.notes[1 - held].startBeat !== p.beat ||
        p.notes[1 - held].durationBeats > 0.33
      ) {
        continue;
      }
      const contact = findContactById(prior.notes, p.notes[held].id);
      if (contact && (!poses[i + 1] || findContactIndexById(poses[i + 1].notes, contact.id) < 0)) {
        contact.release = p.beat;
        p.notes.splice(held, 1);
      }
    }

    // Release rapid legatissimo cadenza/scalar overlaps (dur <= 0.058, step <= 0.025)
    // when a fresh single note strikes within <= 0.025 beats of the prior pose,
    // preventing rapid runs (e.g., Chopin Op.25 No.7) from stacking as fake rolled chords.
    for (let i = 1; i < poses.length; i++) {
      const p = poses[i];
      const prior = poses[i - 1];
      if (p.notes.length < 2 || p.beat - prior.beat > 0.025) {
        continue;
      }
      let freshCount = 0;
      for (let k = 0; k < p.notes.length; k++) {
        if (Math.abs(p.notes[k].startBeat - p.beat) < BEAT_EPS) freshCount++;
      }
      if (freshCount !== 1) continue;
      let allRapidShort = true;
      for (let k = 0; k < p.notes.length; k++) {
        if (p.notes[k].durationBeats > 0.058) {
          allRapidShort = false;
          break;
        }
      }
      if (!allRapidShort) continue;
      for (let k = p.notes.length - 1; k >= 0; k--) {
        const n = p.notes[k];
        if (n.startBeat < p.beat - BEAT_EPS && n.release - p.beat <= 0.055) {
          for (let j = i - 1; j >= 0 && poses[j].beat >= n.startBeat - BEAT_EPS; j--) {
            const pc = findContactById(poses[j].notes, n.id);
            if (pc && pc.release > p.beat) pc.release = p.beat;
          }
          for (let j = i + 1; j < poses.length && poses[j].beat <= n.release + BEAT_EPS; j++) {
            const idx = findContactIndexById(poses[j].notes, n.id);
            if (idx >= 0) poses[j].notes.splice(idx, 1);
          }
          p.notes.splice(k, 1);
        }
      }
    }
  }

  const ROLL_STEP_MAX = ROLLED_CHORD_MAX_STEP_BEATS + BEAT_EPS;
  const BROKEN_STEP_MAX = BROKEN_CHORD_MAX_STEP_BEATS + BEAT_EPS;
  const isRollBuildup = new Uint8Array(poses.length);
  const isRollBridge = new Uint8Array(poses.length);
  const isBrokenBuildup = new Uint8Array(poses.length);
  for (let i = 0; i < poses.length - 1; i++) {
    const a = poses[i];
    const b = poses[i + 1];
    if (b.beat - a.beat <= ROLL_STEP_MAX) {
      let shared = 0;
      for (let ia = 0; ia < a.notes.length; ia++) {
        const aid = a.notes[ia].id;
        for (let ib = 0; ib < b.notes.length; ib++) {
          if (b.notes[ib].id === aid) {
            shared++;
            break;
          }
        }
      }
      if (shared > 0) {
        isRollBridge[i] = 1;
        isRollBridge[i + 1] = 1;
        if (shared === a.notes.length && b.notes.length > a.notes.length) {
          isRollBuildup[i] = 1;
        }
      }
    }
  }
  // Mark monotonic slow broken-chord / arpeggio buildup chains (matching computeUnifiedAnchorCutoff)
  // so every held note keeps its chord finger without mid-sustain swaps across buildup steps.
  for (let end = 2; end < poses.length; end++) {
    const peak = poses[end];
    const pns = peak.notes;
    if (pns.length < 3 || pns.length > 5) continue;
    if (pns[pns.length - 1].midi - pns[0].midi > BROKEN_CHORD_MAX_SPAN_SEMITONES) continue;
    let minStart = Infinity;
    let maxStart = -Infinity;
    let minEnd = Infinity;
    let maxEnd = -Infinity;
    for (let k = 0; k < pns.length; k++) {
      const n = pns[k];
      if (n.startBeat < minStart) minStart = n.startBeat;
      if (n.startBeat > maxStart) maxStart = n.startBeat;
      const e = n.startBeat + n.durationBeats;
      if (e < minEnd) minEnd = e;
      if (e > maxEnd) maxEnd = e;
    }
    if (
      Math.abs(maxStart - peak.beat) > BEAT_EPS ||
      maxStart - minStart > BROKEN_CHORD_MAX_SPREAD_BEATS + BEAT_EPS ||
      maxEnd - minEnd > ROLLED_CHORD_MAX_END_DIFF_BEATS + BEAT_EPS ||
      minEnd - peak.beat < ROLLED_CHORD_MIN_OVERLAP_BEATS - BEAT_EPS
    ) {
      continue;
    }
    let start = end;
    let dir: -1 | 0 | 1 = 0;
    let maxStep = 0;
    while (start > 0) {
      const prevP = poses[start - 1];
      const curP = poses[start];
      const dt = curP.beat - prevP.beat;
      if (dt > BROKEN_STEP_MAX || peak.beat - prevP.beat > BROKEN_CHORD_MAX_SPREAD_BEATS + BEAT_EPS) {
        break;
      }
      if (curP.notes.length <= prevP.notes.length) break;
      let allShared = true;
      for (let ia = 0; ia < prevP.notes.length; ia++) {
        if (findContactIndexById(curP.notes, prevP.notes[ia].id) < 0) {
          allShared = false;
          break;
        }
      }
      if (!allShared) break;
      const prevMin = prevP.notes[0].midi;
      const prevMax = prevP.notes[prevP.notes.length - 1].midi;
      let newMin = Infinity;
      let newMax = -Infinity;
      for (let ib = 0; ib < curP.notes.length; ib++) {
        if (findContactIndexById(prevP.notes, curP.notes[ib].id) < 0) {
          const m = curP.notes[ib].midi;
          if (m < newMin) newMin = m;
          if (m > newMax) newMax = m;
        }
      }
      if (newMin > prevMax && (dir === 0 || dir === 1)) {
        dir = 1;
      } else if (newMax < prevMin && (dir === 0 || dir === -1)) {
        dir = -1;
      } else {
        break;
      }
      if (dt > maxStep) maxStep = dt;
      start--;
    }
    if (
      end - start >= 2 &&
      minEnd - peak.beat >= Math.max(ROLLED_CHORD_MIN_OVERLAP_BEATS, maxStep * 1.15) - BEAT_EPS
    ) {
      for (let k = start; k < end; k++) {
        isBrokenBuildup[k] = 1;
      }
    }
  }

  const attackIndex = new Array<number>(poses.length);
  for (let i = 0; i < poses.length; i++) {
    const ns = poses[i].notes;
    const b = poses[i].beat;
    let firstIdx = -1;
    let multi = false;
    for (let j = 0; j < ns.length; j++) {
      if (Math.abs(ns[j].startBeat - b) < BEAT_EPS) {
        if (firstIdx < 0) firstIdx = j;
        else {
          multi = true;
          break;
        }
      }
    }
    attackIndex[i] = multi ? -1 : firstIdx;
  }
  const hints = phraseFingers(poses, attackIndex, rig.sign, effBpm);

  const octaveLink = new Uint8Array(poses.length);
  for (let i = 0; i < poses.length; i++) {
    if (attackIndex[i] < 0) continue;
    let span = 0;
    for (let k = i + 1; k < poses.length && k <= i + 3; k++) {
      if (attackIndex[k] < 0 || poses[k].beat - poses[k - 1].beat > 0.3) break;
      const gap =
        poses[k].notes[attackIndex[k]].midi - poses[k - 1].notes[attackIndex[k - 1]].midi;
      if (gap * span < 0 || Math.abs(gap) < 3 || Math.abs(gap) > 9) break;
      span += gap;
      if (Math.abs(span) === 12) octaveLink.fill(1, i, k + 1);
    }
  }

  let otherCursor = 0;
  let prevBestOi = 0;
  const hasOverrides = Boolean(options?.forbiddenAssignments || options?.penaltyOverrides);
  const xsBuf = new Float64Array(5);
  const isBlackBuf = new Uint8Array(5);
  const isFreshBuf = new Uint8Array(5);
  const hintBuf = new Int8Array(5);
  const prevXsBuf = new Float64Array(5);
  const prevIsBlackBuf = new Uint8Array(5);
  const gapKeysBuf = new Float64Array(5);

  for (let pi = 0; pi < poses.length; pi++) {
    const pose = poses[pi];
    const notes = pose.notes;
    const nLen = notes.length;
    let phrase = false;
    let maxRelease = -Infinity;
    let allBlack = nLen > 0;
    let anyBlack = false;
    let anyWhite = false;
    let hasEarlierStart = false;
    for (let j = 0; j < nLen; j++) {
      const n = notes[j];
      const nm = n.midi;
      const blk = midiIsBlack(nm);
      xsBuf[j] = midiKeyX(nm);
      isBlackBuf[j] = blk;
      if (blk) anyBlack = true;
      else {
        allBlack = false;
        anyWhite = true;
      }
      if (n.startBeat < pose.beat) hasEarlierStart = true;
      const fresh = Math.abs(n.startBeat - pose.beat) < BEAT_EPS;
      isFreshBuf[j] = fresh ? 1 : 0;
      const h = fresh ? hints.get(n.id) ?? 0 : 0;
      hintBuf[j] = h;
      if (h > 0) phrase = true;
      if (n.release > maxRelease) maxRelease = n.release;
    }

    let otherHandMaxMidi = -Infinity;
    let otherHandMinMidi = Infinity;
    let hasOtherHandNear = false;
    let crossedHold = false;
    let across = false;
    let adjacentInnerOtherHand = false;
    let insideFinger = 0;
    let adjacentToCrossing = false;
    if (otherPoses && otherPoses.length > 0) {
      while (otherCursor < otherPoses.length && otherPoses[otherCursor].beat + 4 < pose.beat) {
        const ocNotes = otherPoses[otherCursor].notes;
        let allReleased = true;
        for (let k = 0; k < ocNotes.length; k++) {
          if (ocNotes[k].release >= pose.beat) {
            allReleased = false;
            break;
          }
        }
        if (!allReleased) break;
        otherCursor++;
      }
      for (let oi = otherCursor; oi < otherPoses.length; oi++) {
        const op = otherPoses[oi];
        if (op.beat >= maxRelease - BEAT_EPS && op.beat > pose.beat + BEAT_EPS) break;
        if (op.beat > pose.beat + BEAT_EPS) {
          for (let k = 0; k < op.notes.length; k++) {
            const on = op.notes[k];
            if (on.midi > otherHandMaxMidi) otherHandMaxMidi = on.midi;
            if (on.midi < otherHandMinMidi) otherHandMinMidi = on.midi;
            hasOtherHandNear = true;
            if (
              nLen === 1 &&
              notes[0].durationBeats >= 1 &&
              (on.midi - notes[0].midi) * rig.sign > 0
            ) {
              crossedHold = true;
            }
          }
          continue;
        }
        const low = op.notes[0];
        const high = op.notes[op.notes.length - 1];
        if (nLen === 1 && low !== high && low.release > pose.beat && high.release > pose.beat) {
          const prevP = poses[pi - 1];
          const nextP = poses[pi + 1];
          const prevIn =
            prevP?.notes.length === 1 &&
            low.midi < prevP.notes[0].midi &&
            prevP.notes[0].midi < high.midi;
          const nextIn =
            nextP?.notes.length === 1 &&
            low.midi < nextP.notes[0].midi &&
            nextP.notes[0].midi < high.midi;
          if (prevIn || nextIn) adjacentToCrossing = true;
          if (low.midi < notes[0].midi && notes[0].midi < high.midi) {
            const edgeGap = Math.min(notes[0].midi - low.midi, high.midi - notes[0].midi);
            insideFinger = op.notes.length < 4 && edgeGap < 5 ? 4 : 3;
          }
        }
        for (let k = 0; k < op.notes.length; k++) {
          const on = op.notes[k];
          if (
            on.release > pose.beat &&
            nLen === 1 &&
            (on.midi - notes[0].midi) * rig.sign >= 2
          ) {
            across = true;
          } else if (
            on.release > pose.beat + BEAT_EPS &&
            nLen === 1 &&
            (notes[0].midi - on.midi) * rig.sign >= 0 &&
            (notes[0].midi - on.midi) * rig.sign <= 3
          ) {
            adjacentInnerOtherHand = true;
          }
          if (phrase ? on.release > pose.beat : on.release >= pose.beat - 0.15) {
            if (on.midi > otherHandMaxMidi) otherHandMaxMidi = on.midi;
            if (on.midi < otherHandMinMidi) otherHandMinMidi = on.midi;
            hasOtherHandNear = true;
          }
        }
      }
    }

    const activeSpanX = xsBuf[nLen - 1] - xsBuf[0];
    const activeSpanKeys = activeSpanX * INV_WHITE_KEY_PITCH;
    const spanSemitones = nLen > 1 ? notes[nLen - 1].midi - notes[0].midi : 0;
    const wideT = Math.max(0, Math.min(1, (activeSpanKeys - 4.0) / 3.5));
    const targetPalmSpreadX = 1.0 + wideT * 0.22;
    pose.spread = insideFinger
      ? isBlackBuf[0]
        ? 1.08
        : 1.12
      : targetPalmSpreadX;
    let prevMaxRel = -Infinity;
    if (prev) {
      for (let k = 0; k < prev.notes.length; k++) {
        if (prev.notes[k].release > prevMaxRel) prevMaxRel = prev.notes[k].release;
      }
    }
    const rest = prev ? pose.beat - prevMaxRel : Infinity;
    const connected = 1 - smoothstepNumber(rest, 0.5, 1.5);
    const isTightRollStep = !!prev && pose.beat - prev.beat <= ROLL_STEP_MAX;
    const isBuildupTransition =
      (isTightRollStep && pi > 0 && isRollBuildup[pi - 1] === 1) ||
      (!!prev && pi > 0 && isBrokenBuildup[pi - 1] === 1);
    const allowFlexibleBridge = isRollBridge[pi] === 1;
    let rolledTriad = false;
    if (isBuildupTransition && !isRollBuildup[pi] && nLen === 3) {
      rolledTriad = true;
      for (let k = 0; k < 3; k++) {
        const n = notes[k];
        if (
          pose.beat - n.startBeat > ROLLED_CHORD_MAX_SPREAD_BEATS + BEAT_EPS ||
          n.release - pose.beat < ROLLED_CHORD_MIN_OVERLAP_BEATS ||
          (k > 0 && (n.midi - notes[k - 1].midi < 3 || n.midi - notes[k - 1].midi > 4))
        ) {
          rolledTriad = false;
          break;
        }
      }
    }
    const single = nLen === 1 && prev?.notes.length === 1;
    const from = prev ? attackIndex[pi - 1] : -1;
    const to = attackIndex[pi];
    const jump =
      from >= 0 && to >= 0 ? (notes[to].midi - prev!.notes[from].midi) * rig.sign : 0;
    const prevSingleLeap =
      single && Math.abs(jump) >= 7;
    const nextPose = poses[pi + 1];
    const nextSingleLeap =
      nLen === 1 &&
      nextPose?.notes.length === 1 &&
      Math.abs(nextPose.notes[0].midi - notes[0].midi) >= 7;
    const leap = prevSingleLeap || nextSingleLeap;
    const isWideLeap8 =
      nLen === 1 &&
      ((!!prev && prev.notes.length === 1 && Math.abs(notes[0].midi - prev.notes[0].midi) >= 8) ||
        (!!nextPose && nextPose.notes.length === 1 && Math.abs(nextPose.notes[0].midi - notes[0].midi) >= 8));
    const isAllBlackOctaveJump =
      nLen === 1 &&
      allBlack &&
      ((!!prev &&
        prev.notes.length === 1 &&
        prevIsBlackBuf[0] === 1 &&
        Math.abs(notes[0].midi - prev.notes[0].midi) >= 12) ||
        (!!nextPose &&
          nextPose.notes.length === 1 &&
          midiIsBlack(nextPose.notes[0].midi) === 1 &&
          Math.abs(nextPose.notes[0].midi - notes[0].midi) >= 12));
    const isAllBlackWideLeap =
      nLen === 1 &&
      allBlack &&
      ((!!prev &&
        prev.notes.length === 1 &&
        prevIsBlackBuf[0] === 1 &&
        Math.abs(notes[0].midi - prev.notes[0].midi) >= 7) &&
        (!nextPose ||
          nextPose.notes.length > 1 ||
          midiIsBlack(nextPose.notes[0].midi) === 1));
    let hasAnyMarked = false;
    for (let j = 0; j < nLen; j++) {
      if (notes[j].finger) {
        hasAnyMarked = true;
        break;
      }
    }
    const storedSane = hasAnyMarked
      ? isStoredFingerLocallySaneAt(poses, attackIndex, rig.sign, pi)
      : false;
    const hasWhiteNextToBlack = anyBlack && anyWhite;
    if (hasWhiteNextToBlack && nLen >= 2) {
      _dpSidePenCache.fill(-1, 0, nLen * 6);
    }
    const dtPose = prev ? pose.beat - prev.beat : Infinity;
    const nextBeatDeltaPose = nextPose ? nextPose.beat - pose.beat : Infinity;
    const isConnectedStep =
      dtPose <= 0.65 || (dtPose <= 1.05 && rest <= 0.15 && prev?.notes.length === 1);

    const prevSingleMidi = prev && prev.notes.length === 1 ? prev.notes[0].midi : -1;
    const nextSingleMidi = nextPose && nextPose.notes.length === 1 ? nextPose.notes[0].midi : -1;
    const prevDeltaSingle = prevSingleMidi >= 0 ? Math.abs(notes[0].midi - prevSingleMidi) : 99;
    const nextDeltaSingle = nextSingleMidi >= 0 ? Math.abs(nextSingleMidi - notes[0].midi) : 99;
    const prevBlackSingle = prevSingleMidi >= 0 && prevIsBlackBuf[0] === 1;
    const nextBlackSingle = nextSingleMidi >= 0 && midiIsBlack(nextSingleMidi) === 1;
    const adjWhiteHalfStep =
      (prevSingleMidi >= 0 && prevDeltaSingle === 1 && !prevBlackSingle) ||
      (nextSingleMidi >= 0 && nextDeltaSingle === 1 && !nextBlackSingle);
    const isRepeatedCyclePose =
      nLen === 1 &&
      ((prevSingleMidi >= 0 && prevDeltaSingle === 0) ||
        (nextSingleMidi >= 0 && nextDeltaSingle === 0));
    const isRapidRepeatedCyclePose =
      nLen === 1 &&
      ((prevSingleMidi >= 0 && prevDeltaSingle === 0 && dtPose <= 0.4) ||
        (nextSingleMidi >= 0 && nextDeltaSingle === 0 && !!nextPose && nextPose.beat - pose.beat <= 0.4));
    const isArpOrLeapPose =
      octaveLink[pi] === 1 ||
      (nLen === 1 &&
        !adjWhiteHalfStep &&
        ((prevSingleMidi >= 0 && prevDeltaSingle >= 5) ||
          (nextSingleMidi >= 0 && nextDeltaSingle >= 5)));
    let allBlackCtxPose = allBlack;
    if (allBlackCtxPose && prev) {
      const pns = prev.notes;
      for (let k = 0; k < pns.length; k++) {
        if (midiIsBlack(pns[k].midi) === 0) {
          allBlackCtxPose = false;
          break;
        }
      }
    }
    if (allBlackCtxPose && nextPose) {
      const nns = nextPose.notes;
      for (let k = 0; k < nns.length; k++) {
        if (midiIsBlack(nns[k].midi) === 0) {
          allBlackCtxPose = false;
          break;
        }
      }
    }
    let _auditThumbMask = 0;
    let _auditPinkyMiddleMask = 0;
    let _blackThumbBlockMask = 0;
    let _blackPinkyBlockMask = 0;
    let _blackPrevAnchorMask = 0;
    let _blackPrevLeap8ThumbMask = 0;
    let _blackPrevLeap8PinkyMask = 0;
    let _blackPrevTritoneApexMask = 0;
    let _blackPrevArpFlags = 0;
    let _blackPrevArpPassMask = 0;
    let _blackPrevChromPassMask = 0;
    let isOuterPeak5Pose = false;
    let hasWhiteCtx5Pose = anyWhite;
    let hasPrevOrNextWhitePose = false;
    if (anyBlack && nLen <= 2) {
      computePoseBlackFlags(
        poses,
        pi,
        rig.sign,
        concertFingering,
        allBlackCtxPose,
        anyWhite,
        prevMaxRel,
        isBlackBuf,
        hintBuf,
        octaveLink,
      );
      isOuterPeak5Pose = _poseBlackFlags[0] !== 0;
      hasWhiteCtx5Pose = _poseBlackFlags[1] !== 0;
      hasPrevOrNextWhitePose = _poseBlackFlags[2] !== 0;
      _blackThumbBlockMask = _poseBlackFlags[3];
      _blackPinkyBlockMask = _poseBlackFlags[4];
      _blackPrevAnchorMask = _poseBlackFlags[5];
      _blackPrevLeap8ThumbMask = _poseBlackFlags[6];
      _blackPrevLeap8PinkyMask = _poseBlackFlags[7];
      _blackPrevTritoneApexMask = _poseBlackFlags[8];
      _blackPrevArpFlags = _poseBlackFlags[9];
      _blackPrevArpPassMask = _poseBlackFlags[10];
      _blackPrevChromPassMask = _poseBlackFlags[11];
    }
    if (
      !concertFingering &&
      anyBlack &&
      !allBlackCtxPose &&
      (nLen === 1 || (nLen === 2 && spanSemitones <= 4 && isFreshBuf[0] === 1 && isFreshBuf[1] === 1))
    ) {
      if (nLen === 1 && isFreshBuf[0] === 1 && prevSingleMidi >= 0 && nextSingleMidi >= 0) {
        const nm = notes[0].midi;
        const hasWhiteAdj = !prevBlackSingle || !nextBlackSingle;
        if (hasWhiteAdj) {
          if (prevDeltaSingle > 0 && nextDeltaSingle > 0) {
            const minD = prevDeltaSingle < nextDeltaSingle ? prevDeltaSingle : nextDeltaSingle;
            const maxD = prevDeltaSingle > nextDeltaSingle ? prevDeltaSingle : nextDeltaSingle;
            const isThumbOuterApex =
              rig.hand === 'right'
                ? nm < prevSingleMidi && nm < nextSingleMidi
                : nm > prevSingleMidi && nm > nextSingleMidi;
            if (
              (maxD <= 6 && minD <= 4) ||
              (maxD <= 5 && minD <= 5 && (dtPose > 0.65 || nextBeatDeltaPose > 0.65)) ||
              (!isThumbOuterApex && minD <= 4 && maxD >= 5 && maxD <= 8)
            ) {
              _auditThumbMask = 1;
            }
          } else if (
            notes[0].finger &&
            notes[0].finger >= 2 &&
            notes[0].finger <= 4 &&
            ((prevDeltaSingle === 0 && nextDeltaSingle > 0 && nextDeltaSingle <= 5 && !nextBlackSingle) ||
              (nextDeltaSingle === 0 && prevDeltaSingle > 0 && prevDeltaSingle <= 5 && !prevBlackSingle))
          ) {
            _auditThumbMask = 1;
          }
        }
        if (
          prevDeltaSingle < 8 &&
          nextDeltaSingle < 8 &&
          hasWhiteAdj &&
          ((prevSingleMidi < nm && nm < nextSingleMidi) ||
            (prevSingleMidi > nm && nm > nextSingleMidi))
        ) {
          _auditPinkyMiddleMask = 1;
        }
      } else {
        const prevNotes = prev ? prev.notes : null;
        const nextNotes = nextPose ? nextPose.notes : null;
        const prevLenA = prevNotes ? prevNotes.length : 0;
        const nextLenA = nextNotes ? nextNotes.length : 0;
        const prevSpanGE5 =
          prevLenA >= 2 && prevNotes![prevLenA - 1].midi - prevNotes![0].midi >= 5;
        const nextSpanGE5 =
          nextLenA >= 2 && nextNotes![nextLenA - 1].midi - nextNotes![0].midi >= 5;
        for (let j = 0; j < nLen; j++) {
          if (!isBlackBuf[j] || !isFreshBuf[j]) continue;
          const nm = notes[j].midi;
          let prevMinDist = 0;
          let nextMinDist = 0;
          let whiteCloseCtx = anyWhite;
          let anchored = false;
          if (prevNotes) {
            prevMinDist = Infinity;
            for (let pk = 0; pk < prevLenA; pk++) {
              const pm = prevNotes[pk].midi;
              if (prevSpanGE5 && pm === nm) {
                anchored = true;
                break;
              }
              const d = nm > pm ? nm - pm : pm - nm;
              if (d < prevMinDist) prevMinDist = d;
              if (prevIsBlackBuf[pk] === 0 && d <= 4) whiteCloseCtx = true;
            }
          }
          if (!anchored && nextNotes) {
            nextMinDist = Infinity;
            const nid = notes[j].id;
            for (let nk = 0; nk < nextLenA; nk++) {
              const q = nextNotes[nk];
              if (nextSpanGE5 && (q.id === nid || q.midi === nm)) {
                anchored = true;
                break;
              }
              const qm = q.midi;
              const d = qm > nm ? qm - nm : nm - qm;
              if (d < nextMinDist) nextMinDist = d;
              if (((0x54a >> (qm % 12)) & 1) === 0 && d <= 4) whiteCloseCtx = true;
            }
          }
          if (
            !anchored &&
            prevMinDist < 8 &&
            nextMinDist < 8 &&
            whiteCloseCtx &&
            (nLen === 2 || (prevMinDist <= 5 && nextMinDist <= 5 && Math.min(prevMinDist, nextMinDist) <= 4))
          ) {
            _auditThumbMask |= 1 << j;
          }
        }
      }
    }

    let prevMinBeat = 0;
    let absJumpPose = 0;
    let hasOctaveOrWideFastPose = false;
    let hasConnectedStepRulePose = false;
    let hasAnySameKeyPose = false;
    let prevHasRelOkPose = false;
    if (prev) {
      const prevLen = prev.notes.length;
      const prevNotes = prev.notes;
      absJumpPose = Math.abs(jump);
      prevMinBeat = pose.beat - Math.max(0, rest) - BEAT_EPS;
      hasOctaveOrWideFastPose =
        octaveLink[pi] === 1 || (absJumpPose >= 5 && dtPose <= 0.600001);
      hasConnectedStepRulePose =
        !concertFingering &&
        from >= 0 &&
        to >= 0 &&
        isConnectedStep &&
        absJumpPose >= 1 &&
        absJumpPose <= 4;
      if (nLen > 1 || prevLen > 1) {
        let sharedHeldCount = 0;
        if (prevLen >= 2) {
          for (let k = 0; k < prevLen; k++) {
            const pkId = prevNotes[k].id;
            for (let j = 0; j < nLen; j++) {
              if (notes[j].id === pkId) {
                sharedHeldCount++;
                break;
              }
            }
          }
        }
        const allPrevHeldIntoLarger = prevLen >= 2 && sharedHeldCount === prevLen && nLen > prevLen;
        for (let k = 0; k < prevLen; k++) {
          const ok = prevNotes[k].release >= prevMinBeat;
          _pairRelOk[k] = ok ? 1 : 0;
          if (ok) prevHasRelOkPose = true;
        }
        for (let j = 0; j < nLen; j++) {
          const nj = notes[j];
          const xj = xsBuf[j];
          const base = j * 5;
          for (let k = 0; k < prevLen; k++) {
            const pk = prevNotes[k];
            const idx = base + k;
            const dm = nj.midi - pk.midi;
            _pairMidiSign[idx] = dm > 0 ? 1 : dm < 0 ? -1 : 0;
            _pairGapKeys[idx] = ((xj - prevXsBuf[k]) * rig.sign) / WHITE_KEY_PITCH;
            const sameKey = nj.midi === pk.midi;
            _pairSameKeyFlag[idx] = sameKey ? 1 : 0;
            if (sameKey) {
              hasAnySameKeyPose = true;
              if (nj.id === pk.id) {
                _pairSameKeyDiffFPen[idx] = isBuildupTransition
                  ? 50000
                  : isTightRollStep
                    ? nLen === 2 && spanSemitones >= 8 && pose.beat - prev.beat < 0.06
                      ? 4000
                      : nj.release - pose.beat > 0.14
                        ? 8500
                        : 8000
                    : dtPose <= 0.18 && prevLen === 1 && nj.release - pose.beat > 0.05
                      ? 2400
                      : allPrevHeldIntoLarger && nj.startBeat < pose.beat - BEAT_EPS && nj.release - pose.beat > 0.05
                        ? 650
                        : prevLen >= 2 && nj.startBeat < pose.beat - BEAT_EPS && nj.release - pose.beat > 0.05
                          ? 360
                          : 240;
              } else {
                _pairSameKeyDiffFPen[idx] = hintBuf[j] > 0 ? 0 : 6;
              }
              _pairDiffKeySameFPen[idx] = 0;
            } else {
              _pairSameKeyDiffFPen[idx] = 0;
              const isEdgeFollow =
                !concertFingering &&
                nLen === 1 &&
                prevLen >= 2 &&
                to >= 0 &&
                ((rig.sign === 1 && k === prevLen - 1 && nj.midi < pk.midi) ||
                  (rig.sign === -1 && k === 0 && nj.midi > pk.midi)) &&
                Math.abs(dm) <= 4;
              const blackSlide =
                nLen === 1 &&
                Math.abs(dm) === 1 &&
                rig.sign * dm < 0 &&
                prevIsBlackBuf[k] === 1 &&
                !isBlackBuf[j];
              if (
                !concertFingering &&
                ((j === to && k === from) || isEdgeFollow) &&
                isConnectedStep &&
                !blackSlide
              ) {
                _pairDiffKeySameFPen[idx] = 28;
              } else {
                _pairDiffKeySameFPen[idx] = 5;
              }
            }
          }
        }
      }
    }

    const hasBlackThumbOrPinkyPose = nLen === 1 || (nLen === 2 && spanSemitones <= 4);
    if (nLen > 1) {
      for (let k = 1; k < nLen; k++) {
        gapKeysBuf[k] = (xsBuf[k] - xsBuf[k - 1]) / WHITE_KEY_PITCH;
      }
    }
    const blackThumbSidePose = isBlackBuf[rig.sign === 1 ? 0 : nLen - 1] === 1;
    const midRollHeld3 =
      nLen === 3 &&
      notes[1].release < Math.min(notes[0].release, notes[2].release) - BEAT_EPS;
    const whiteInside2 = nLen === 2 && !isBlackBuf[rig.sign === 1 ? 0 : 1];
    const freshPair2 = nLen === 2 && isFreshBuf[0] === 1 && isFreshBuf[1] === 1;
    const isPeakOrDropOctavePose =
      hasBlackThumbOrPinkyPose &&
      anyBlack &&
      ((prevSingleMidi >= 0 &&
        nextSingleMidi >= 0 &&
        notes[0].midi > prevSingleMidi &&
        notes[0].midi > nextSingleMidi &&
        prevDeltaSingle >= 10 &&
        nextDeltaSingle >= 7) ||
        (prevDeltaSingle === 0 && nextDeltaSingle >= 5 && nextDeltaSingle <= 12));
    const slowOctaveBassBlackPose =
      !concertFingering &&
      nLen === 1 &&
      anyBlack &&
      rig.hand === 'left' &&
      dtPose >= 0.48 &&
      !!nextPose &&
      nextBeatDeltaPose >= 0.48 &&
      isPeakOrDropOctavePose &&
      prevDeltaSingle <= 12 &&
      nextDeltaSingle <= 12;
    const maxStepSinglePose = Math.max(prevDeltaSingle >= 0 ? prevDeltaSingle : 0, nextDeltaSingle >= 0 ? nextDeltaSingle : 0);
    const adjWhiteHalfStepInward =
      !!nextPose &&
      nextPose.notes.length === 1 &&
      !nextBlackSingle &&
      (nextSingleMidi - notes[0].midi) * rig.sign === -1;
    const isSlowDetachedBlack1Pose =
      !concertFingering &&
      nLen === 1 &&
      anyBlack &&
      !allBlackCtxPose &&
      dtPose >= 0.75 &&
      !prevBlackSingle &&
      prevDeltaSingle <= 11 &&
      !!nextPose &&
      !nextBlackSingle &&
      nextDeltaSingle <= 5;
    const slowMelodicBlack1Pose =
      nLen === 1 &&
      anyBlack &&
      !allBlackCtxPose &&
      (isSlowDetachedBlack1Pose ||
        ((!prevBlackSingle || !nextBlackSingle) &&
          ((dtPose >= 0.3 && (!nextPose || nextBeatDeltaPose >= 0.3)) ||
            (maxStepSinglePose <= 5 &&
              (dtPose >= 0.45 || (!!nextPose && nextBeatDeltaPose >= 0.45))))));
    const canUseArpLeapPose = isArpOrLeapPose && !slowMelodicBlack1Pose;
    const slowRepeat5Pose =
      rig.hand === 'left' &&
      prevDeltaSingle >= 5 &&
      nextDeltaSingle === 0 &&
      !!nextPose &&
      nextBeatDeltaPose >= 0.45;
    const adjChordAnchor5Pose =
      !concertFingering &&
      nLen === 1 &&
      !isWideLeap8 &&
      (((prev?.notes.length ?? 0) >= 2 && (prev?.notes[0].midi ?? -1) === notes[0].midi) ||
        ((nextPose?.notes.length ?? 0) >= 2 && (nextPose?.notes[0].midi ?? -1) === notes[0].midi));
    const isSlowTurn5Pose = dtPose >= 0.75 && (!nextPose || nextBeatDeltaPose >= 0.45);
    let prevStep5 = prevDeltaSingle;
    let nextStep5 = nextDeltaSingle;
    if (nLen === 1 && anyBlack && !concertFingering && !isOuterPeak5Pose && hasWhiteCtx5Pose) {
      if (prevSingleMidi < 0 && prev) {
        prevStep5 = 99;
        for (let k = 0; k < prev.notes.length; k++) {
          const d = Math.abs(notes[0].midi - prev.notes[k].midi);
          if (d < prevStep5) prevStep5 = d;
        }
      }
      if (nextSingleMidi < 0 && nextPose) {
        nextStep5 = 99;
        for (let k = 0; k < nextPose.notes.length; k++) {
          const d = Math.abs(nextPose.notes[k].midi - notes[0].midi);
          if (d < nextStep5) nextStep5 = d;
        }
      }
    }
    const maxStep5Any = Math.max(prevStep5, nextStep5);
    const blockedNonPeak5Pose =
      !concertFingering &&
      nLen === 1 &&
      anyBlack &&
      !isOuterPeak5Pose &&
      hasWhiteCtx5Pose &&
      (isSlowTurn5Pose ||
        (prevStep5 <= 5 &&
          nextStep5 <= 5 &&
          maxStep5Any <= 5 &&
          dtPose >= 0.2 &&
          (!nextPose || nextBeatDeltaPose >= 0.2)));
    const saneEditorialBasePose =
      storedSane && !phrase && !leap && !across && (to < 0 || jump !== 0) && nLen <= 3;
    const isRightPose = rig.hand === 'right';
    const otherInnerNotePose = isRightPose ? notes[0] : notes[nLen - 1];
    const otherGapSemiPose = hasOtherHandNear
      ? isRightPose
        ? otherInnerNotePose.midi - otherHandMaxMidi
        : otherHandMinMidi - otherInnerNotePose.midi
      : 999;
    const otherCheckRangePose =
      hasOtherHandNear &&
      ((otherGapSemiPose >= -1 && otherGapSemiPose <= 6) ||
        (otherGapSemiPose < -1 && nLen === 1 && isBlackBuf[0] === 1));
    const otherProxPose = otherCheckRangePose ? Math.max(0, (10 - otherGapSemiPose) / 10) : 0;
    const otherTwoWhiteFreshPose =
      otherCheckRangePose &&
      otherGapSemiPose <= 2 &&
      nLen === 2 &&
      spanSemitones <= 2 &&
      notes[0].startBeat === pose.beat &&
      notes[1].startBeat === pose.beat &&
      !isBlackBuf[0] &&
      !isBlackBuf[1];
    const otherInnerNotBlackPose = !isBlackBuf[isRightPose ? 0 : nLen - 1];
    const otherHeavySingleBasePose =
      !concertFingering && nLen === 1 && (!leap || otherInnerNotePose.durationBeats >= 1);

    const candidateList = FINGERINGS[rig.hand][nLen] ?? [];
    const candidateMasks = FINGERINGS_MASK[rig.hand][nLen] ?? FINGERINGS_MASK[rig.hand][0];
    const unitPose = pose.spread * WHITE_KEY_PITCH;
    const signed09Pose = rig.sign * 0.9;
    const signedSpreadPose = rig.sign * pose.spread;
    const deliberateBasePose = saneEditorialBasePose && effBpm <= 120;
    const singleHalfStepOneBlackPose = absJumpPose === 1 && nLen === 1 && !!prev && isBlackBuf[0] !== prevIsBlackBuf[0];
    const fastSameKeyCheckPose = !hasAnySameKeyPose && (from < 0 || to < 0);
    for (let ci = 0; ci < candidateList.length; ci++) {
      const fingers = candidateList[ci];
      const candMask = candidateMasks[ci];
      let spanSoftPenalty = crossedHold && fingers[0] === 1 ? 38 : 0;

      if (hasOverrides) {
        let forbidden = false;
        for (let j = 0; j < nLen; j++) {
          const nid = notes[j].id;
          const fj = fingers[j];
          if (options!.forbiddenAssignments?.get(nid)?.has(fj)) {
            forbidden = true;
            break;
          }
          const ov = options!.penaltyOverrides?.get(nid)?.get(fj);
          if (ov !== undefined) spanSoftPenalty += ov;
        }
        if (forbidden && candidateList.length > 1) {
          spanSoftPenalty += 100000;
        }
      }

      if (nLen >= 2) {
        if (nLen >= 3 && spanSemitones <= 4) {
          for (let k = 0; k < nLen; k++) {
            if (fingers[k] === 1 && isBlackBuf[k]) {
              spanSoftPenalty += 550;
              break;
            }
          }
        }
        if ((across || insideFinger) && isFreshBuf[0] && !concertFingering) {
          const finger = fingers[0];
          if (isBlackBuf[0]) {
            if (across && finger === 1 && jump !== 0) spanSoftPenalty += 470;
            if (insideFinger && jump === 0 && finger === 2) spanSoftPenalty += 70;
          } else if (insideFinger) {
            if (finger !== insideFinger) spanSoftPenalty += 265;
          } else if (finger < (notes[0].durationBeats <= 0.15 ? 4 : 3)) {
            spanSoftPenalty += 65;
          }
        }
        if (
          nLen === 3 &&
          spanSemitones >= 7 &&
          spanSemitones <= 9 &&
          notes[0].durationBeats >= 1 &&
          notes[1].durationBeats >= 1 &&
          notes[2].durationBeats >= 1 &&
          isFreshBuf[0] &&
          isFreshBuf[1] &&
          isFreshBuf[2] &&
          fingers[1] !== 3
        ) {
          spanSoftPenalty += 35;
        }
        if (rolledTriad) {
          spanSoftPenalty += 20 * (4 - Math.abs(fingers[2] - fingers[0]));
          if (fingers[1] !== 3) spanSoftPenalty += 6;
        }

        let hasThumb = false;
        let hasPinky = false;
        let hasRing = false;
        for (let j = 0; j < nLen; j++) {
          if (fingers[j] === 1) hasThumb = true;
          else if (fingers[j] === 5) hasPinky = true;
          else if (fingers[j] === 4) hasRing = true;
        }
        const blackThumbSide = blackThumbSidePose;
        const missingThumbWide = activeSpanKeys >= 5.0 && !hasThumb;
        const missingOctaveAnchors = spanSemitones >= 10 && (!hasThumb || !hasPinky);
        const missingPinkyWide3 =
          nLen >= 3 && (spanSemitones >= 8 || activeSpanKeys >= 4.5) && !hasPinky;
        const missingWideAnchors =
          spanSemitones >= 8 &&
          ((!hasThumb &&
            !(activeSpanKeys < 5.0 && nLen >= 4 && hasPinky && (rig.hand === 'right' ? fingers[0] === 2 : fingers[nLen - 1] === 2) && spanSemitones <= 9) &&
            !(nLen === 2 && spanSemitones === 8 && hasPinky && blackThumbSide && !concertFingering && (notes[0].finger === 5 || notes[1].finger === 5))) ||
            (!hasRing && !hasPinky));

        let impossibleAdjacent = false;
        let crowdedSkipPenalty = 0;
        for (let k = 1; k < nLen; k++) {
          const fA = fingers[k - 1];
          const fB = fingers[k];
          const loF = fA < fB ? fA : fB;
          const hiF = fA > fB ? fA : fB;
          const slots = hiF - loF;
          const gapKeys = gapKeysBuf[k];
          if (slots === 2 && nLen === 3 && spanSemitones <= 3 && hiF === 5) {
            crowdedSkipPenalty += 180;
          }
          if (slots === 1) {
            if (
              (loF === 4 && gapKeys > 2.55) ||
              (loF === 3 && gapKeys > 3.15) ||
              (loF === 2 && gapKeys > 3.55) ||
              (loF === 1 && nLen <= 3 && gapKeys > 3.65)
            ) {
              impossibleAdjacent = true;
            }
          } else if (slots >= 3) {
            const minNeed = slots >= 4 ? 3.2 : 2.65;
            if (gapKeys < minNeed) {
              const short = minNeed - gapKeys;
              const extreme = gapKeys <= 2.52;
              crowdedSkipPenalty +=
                (extreme ? 2800 : allowFlexibleBridge ? 90 : 320) * short * short +
                (extreme ? 1200 : 0);
            }
          } else if (slots === 2) {
            // 3D physical crowding check: prevent 2-4 / 3-5 squeezing idle middle finger when keys are < 0.85 white-keys apart (e.g. half-step)
            const minNeed2 = 0.78;
            if (gapKeys < minNeed2) {
              if (
                isTightRollStep &&
                loF === 1 &&
                notes[k].midi - notes[k - 1].midi === 1 &&
                hasEarlierStart
              ) {
                crowdedSkipPenalty += 120;
              }
              const short = minNeed2 - gapKeys;
              crowdedSkipPenalty +=
                (loF >= 2 ? 320 : allowFlexibleBridge ? 120 : 220) * short * short +
                (loF >= 2 && gapKeys < 0.65 ? 600 : 0);
            }
          }
        }
        if (midRollHeld3) {
          const outerSlots = Math.abs(fingers[2] - fingers[0]);
          if (outerSlots >= 3 && activeSpanKeys < 2.65) {
            const short = 2.65 - activeSpanKeys;
            const extreme = activeSpanKeys <= 2.52;
            crowdedSkipPenalty +=
              (extreme ? 2800 : allowFlexibleBridge ? 90 : 320) * short * short +
              (extreme ? 1200 : 0);
          }
        }

        if (nLen === 2) {
          const loF = fingers[0] < fingers[1] ? fingers[0] : fingers[1];
          const hiF = fingers[0] > fingers[1] ? fingers[0] : fingers[1];
          const whiteInside = whiteInside2;
          if (
            spanSemitones === 1 &&
            whiteInside &&
            isBlackBuf[rig.sign === 1 ? 1 : 0] &&
            (loF === 2 || loF === 3)
          ) {
            spanSoftPenalty += 260;
          }
          if (
            spanSemitones === 2 &&
            whiteInside &&
            isTightRollStep &&
            notes[0].durationBeats <= 0.08 &&
            notes[1].durationBeats <= 0.08 &&
            hiF === 3
          ) {
            spanSoftPenalty += 55;
          }
          if (
            !concertFingering &&
            !whiteInside &&
            !isBlackBuf[rig.sign === 1 ? 1 : 0] &&
            spanSemitones >= 4 &&
            loF === 2 &&
            hiF === 3
          ) {
            spanSoftPenalty += 48;
          }
          const freshPair = freshPair2;
          if (spanSemitones >= 2 && spanSemitones <= 5 && loF === 1 && hiF === 5) {
            spanSoftPenalty += freshPair && !concertFingering ? 240 : allowFlexibleBridge ? 60 : 180;
          }
          if (
            spanSemitones >= 3 &&
            spanSemitones <= 5 &&
            ((loF === 3 && hiF === 4) || (loF === 4 && hiF === 5))
          ) {
            spanSoftPenalty +=
              freshPair && !concertFingering
                ? 1400
                : allowFlexibleBridge
                  ? 36
                  : 115;
          }
          if (
            !concertFingering &&
            spanSemitones === 4 &&
            loF === 1 &&
            hiF === 2 &&
            Math.abs(notes[0].startBeat - notes[1].startBeat) <= 0.05 &&
            !isBlackBuf[0] &&
            !isBlackBuf[1]
          ) {
            spanSoftPenalty += allowFlexibleBridge ? 8 : 22;
          }
          if (
            !concertFingering &&
            !phrase &&
            spanSemitones >= 5 &&
            loF === 1 &&
            hiF === 2 &&
            activeSpanKeys >= 2.35
          ) {
            spanSoftPenalty += allowFlexibleBridge ? 14 : 34;
          }
        }
        spanSoftPenalty += crowdedSkipPenalty;
        const trill =
          concertFingering &&
          rig.hand === 'right' &&
          nLen === 2 &&
          notes[0].durationBeats <= 0.125 &&
          notes[1].startBeat < pose.beat &&
          fingers[0] === 2 &&
          fingers[1] === 5 &&
          spanSemitones < 10;
        if (
          isTightRollStep &&
          missingOctaveAnchors &&
          ((nLen === 2 && spanSemitones === 11) ||
            (spanSemitones >= 12 && Math.abs(fingers[0] - fingers[nLen - 1]) <= 2))
        ) {
          spanSoftPenalty += 4200;
        }
        if (nLen < 5 && !trill) {
          if (!allowFlexibleBridge) {
            if (missingThumbWide || missingOctaveAnchors) {
              spanSoftPenalty += 2400;
            } else if (missingPinkyWide3 || missingWideAnchors) {
              spanSoftPenalty += 1200;
            }
            if (impossibleAdjacent) spanSoftPenalty += 2200;
          } else if (isRollBuildup[pi] === 0) {
            const isTightChain =
              (!!prev && pose.beat - prev.beat <= 0.14 + BEAT_EPS) ||
              (!!nextPose && nextPose.beat - pose.beat <= 0.14 + BEAT_EPS);
            if (missingOctaveAnchors) spanSoftPenalty += 1200;
            else if (missingPinkyWide3) spanSoftPenalty += 950;
            else if (missingWideAnchors) spanSoftPenalty += 950;
            if (missingThumbWide) spanSoftPenalty += 950;
            if (impossibleAdjacent) spanSoftPenalty += isTightChain ? 950 : 2200;
          } else {
            if (missingThumbWide || missingWideAnchors || missingOctaveAnchors) {
              spanSoftPenalty += 650;
            }
            if (impossibleAdjacent) spanSoftPenalty += 750;
          }
        }
      } else {
        if ((across || insideFinger) && isFreshBuf[0] && !concertFingering) {
          const finger = fingers[0];
          if (isBlackBuf[0]) {
            if (across && finger === 1 && jump !== 0) spanSoftPenalty += 470;
            if (insideFinger && jump === 0 && finger === 2) spanSoftPenalty += 70;
          } else if (insideFinger) {
            if (finger !== insideFinger) spanSoftPenalty += 265;
          } else if (finger < (notes[0].durationBeats <= 0.15 ? 4 : 3)) {
            spanSoftPenalty += 65;
          }
        } else if (
          adjacentInnerOtherHand &&
          isFreshBuf[0] &&
          !concertFingering &&
          fingers[0] >= 3 &&
          Math.abs(jump) >= 10
        ) {
          spanSoftPenalty += 22;
        }
      }

      // 3D Black-key thumb & fifth-finger discipline: penalize f=1 and f=5 on black keys
      // whenever 2/3/4 fits cleanly in white+black melodies/chords; permit f=1/f=5 in all-black passages,
      // wide leaps/arpeggios, broken-octave patterns, outer peaks, or explicit concert fingerings.
      let _candBlackThumbPen = 0;
      let _candBlackPinkyPen = 0;
      if (anyBlack && hasBlackThumbOrPinkyPose) {
        const isArpOrLeap = isArpOrLeapPose;
        const allBlackCtx = allBlackCtxPose;
        for (let j = 0; j < nLen; j++) {
          if (!isBlackBuf[j] || !isFreshBuf[j]) continue;
          const fj = fingers[j];
          if (fj === 1) {
            const bit = 1 << j;
            const strictBlocked = (_blackThumbBlockMask & bit) !== 0;
            const slowOctaveBassBlack = slowOctaveBassBlackPose;
            const auditThumbBlocked = !concertFingering && (_auditThumbMask & bit) !== 0;
            const canUseArpLeap = canUseArpLeapPose;
            if (strictBlocked) {
              const p =
                hintBuf[j] === 1 && (_blackPrevChromPassMask & bit) !== 0
                  ? 2
                  : 950;
              spanSoftPenalty += p;
              if (p >= 900) _candBlackThumbPen |= bit;
            } else if (
              (concertFingering && notes[j].finger === 1) ||
              (hintBuf[j] === 1 && !slowOctaveBassBlack)
            ) {
              spanSoftPenalty += 2;
            } else if (
              !slowOctaveBassBlack &&
              !auditThumbBlocked &&
              (isRapidRepeatedCyclePose ||
                isAllBlackOctaveJump ||
                (isAllBlackWideLeap && notes[j].finger === 1) ||
                (isWideLeap8 && !adjWhiteHalfStepInward && !isSlowDetachedBlack1Pose) ||
                canUseArpLeap)
            ) {
              spanSoftPenalty += 2;
            } else if (nLen === 2) {
              spanSoftPenalty += hasWhiteNextToBlack ? 260 : auditThumbBlocked ? 220 : !allBlackCtx && !concertFingering ? 120 : 28;
            } else {
              spanSoftPenalty += slowOctaveBassBlack ? 180 : auditThumbBlocked ? 320 : 140;
            }
          } else if (fj === 5) {
            const bit = 1 << j;
            const strictBlocked = (_blackPinkyBlockMask & bit) !== 0;
            const auditPinkyMiddle = (_auditPinkyMiddleMask & bit) !== 0;
            const slowRepeat5 = slowRepeat5Pose;
            const adjChordAnchor5 = adjChordAnchor5Pose;
            const hasWhiteCtx5 = hasWhiteCtx5Pose;
            const blockedNonPeak5 = blockedNonPeak5Pose;
            if (strictBlocked) {
              spanSoftPenalty += 950;
              _candBlackPinkyPen |= bit;
            } else if (
              (concertFingering && notes[j].finger === 5) ||
              (hintBuf[j] === 5 && !(auditPinkyMiddle && prevDeltaSingle <= 4 && nextDeltaSingle <= 4) && !blockedNonPeak5)
            ) {
              spanSoftPenalty += 2;
            } else if (
              ((nLen === 1 && isWideLeap8) ||
                isArpOrLeap ||
                (allBlackCtx && (prevDeltaSingle > 0 || nextDeltaSingle > 0))) &&
              !slowRepeat5 &&
              !adjChordAnchor5 &&
              !blockedNonPeak5
            ) {
              spanSoftPenalty += 2;
            } else if (nLen === 2) {
              spanSoftPenalty += !allBlackCtx && hasWhiteCtx5 && !concertFingering ? 120 : hasWhiteNextToBlack ? 160 : 8;
            } else {
              spanSoftPenalty +=
                slowRepeat5 || adjChordAnchor5
                  ? 120
                  : auditPinkyMiddle
                    ? 240
                    : isRepeatedCyclePose
                      ? 65
                      : 18;
            }
          }
        }
      } else if (nLen >= 2 && hasWhiteNextToBlack && (spanSemitones <= 7 || (spanSemitones === 8 && (notes[0].finger || notes[1].finger)))) {
        for (let j = 0; j < nLen; j++) {
          if (isBlackBuf[j] && fingers[j] === 1 && !concertFingering && hintBuf[j] !== 1) {
            spanSoftPenalty += 220;
          }
        }
      }

      if (otherCheckRangePose) {
        const innerFinger = isRightPose ? fingers[0] : fingers[nLen - 1];
        const gapSemi = otherGapSemiPose;
        if (gapSemi < -1) {
          if (innerFinger === 1) spanSoftPenalty += 18;
        } else {
          if (otherTwoWhiteFreshPose && Math.abs(fingers[1] - fingers[0]) === 2) {
            spanSoftPenalty += 160;
          }
          const heavyInnerLimit =
            innerFinger === 5 ? 6 : innerFinger === 4 ? 5 : innerFinger === 3 ? 3 : -99;
          if (
            gapSemi <= heavyInnerLimit &&
            (otherHeavySingleBasePose || (!concertFingering && nLen === 1 && gapSemi >= 5 && innerFinger === 5))
          ) {
            spanSoftPenalty += 420;
          }
          const prox = otherProxPose;
          const innerIdle = innerFinger - 1;
          const isSingle = nLen === 1;
          if (innerIdle >= 2 && gapSemi <= (innerIdle >= 3 ? 6 : isSingle ? 4 : 5)) {
            spanSoftPenalty +=
              prox * prox * (innerIdle - 0.5) * (adjacentToCrossing ? 4 : 240);
          } else if (
            innerIdle === 1 &&
            gapSemi <= (isSingle ? 3 : 5) &&
            otherInnerNotBlackPose
          ) {
            spanSoftPenalty += prox * 26;
          }
        }
      }
      let x = 0;
      let shape = spanSoftPenalty;
      if (nLen === 1) {
        const fj = fingers[0];
        x = xsBuf[0] - FINGER_SPREAD_X[fj] * signed09Pose;
        const kx = rig.sign * xsBuf[0];
        const lo0 = kx - REACH_MAX[fj] * unitPose;
        const hi0 = kx - REACH_MIN[fj] * unitPose;
        const sx0 = rig.sign * x;
        x = rig.sign * (sx0 < lo0 ? lo0 : sx0 > hi0 ? hi0 : sx0);
        const dx = xsBuf[0] - (x + FINGER_SPREAD_X[fj] * signedSpreadPose);
        const reach = dx * INV_WHITE_KEY_PITCH;
        shape += reach * reach;
        const approxDz = isBlackBuf[0] ? 0.65 : 0.98;
        const absDx = dx < 0 ? -dx : dx;
        const maxSplayDx = TAN_ACTIVE_MAX_SPLAY[fj] * approxDz;
        if (absDx > maxSplayDx * 1.02) {
          const over = absDx / maxSplayDx - 1.02;
          shape += over * over * 320;
        }
        const h = hintBuf[0];
        if (h > 0 && fj !== h) shape += 64;
        const marked = notes[0].finger;
        if (marked && fj !== marked) {
          const supported =
            h === marked || (!phrase && leap && (marked === 1 || marked === 5));
          shape += concertFingering
            ? 480
            : supported
              ? 16
              : deliberateBasePose
                ? 10
                : saneEditorialBasePose
                  ? 4.5
                  : 0.65;
        }
      } else {
        let weightedPalmX = 0;
        let loSigned = -Infinity;
        let hiSigned = Infinity;
        for (let j = 0; j < nLen; j++) {
          const fj = fingers[j];
          const xj = xsBuf[j];
          weightedPalmX += xj - FINGER_SPREAD_X[fj] * signed09Pose;
          const kx = rig.sign * xj;
          const loJ = kx - REACH_MAX[fj] * unitPose;
          const hiJ = kx - REACH_MIN[fj] * unitPose;
          if (loJ > loSigned) loSigned = loJ;
          if (hiJ < hiSigned) hiSigned = hiJ;
        }
        if (activeSpanX > WHITE_KEY_PITCH * 4.0) {
          const midpointX =
            (xsBuf[0] + xsBuf[nLen - 1]) * 0.5 + 0.42 * WHITE_KEY_PITCH * rig.sign;
          weightedPalmX = weightedPalmX * 0.35 + midpointX * nLen * 0.65;
        }
        x = weightedPalmX / nLen;
        if (loSigned <= hiSigned) {
          const sx = rig.sign * x;
          x = rig.sign * (sx < loSigned ? loSigned : sx > hiSigned ? hiSigned : sx);
        } else {
          x = rig.sign * 0.5 * (loSigned + hiSigned);
          const excessKeys = (loSigned - hiSigned) * INV_WHITE_KEY_PITCH;
          shape += excessKeys * excessKeys * 2400;
        }
        for (let j = 0; j < nLen; j++) {
          const fj = fingers[j];
          const dx = xsBuf[j] - (x + FINGER_SPREAD_X[fj] * signedSpreadPose);
          const reach = dx * INV_WHITE_KEY_PITCH;
          shape += reach * reach;
          const approxDz = isBlackBuf[j] ? 0.65 : 0.98;
          const absDx = dx < 0 ? -dx : dx;
          const maxSplayDx = TAN_ACTIVE_MAX_SPLAY[fj] * approxDz;
          if (absDx > maxSplayDx * 1.02) {
            const over = absDx / maxSplayDx - 1.02;
            shape += over * over * 320;
          }
          const h = hintBuf[j];
          if (h > 0 && fj !== h) shape += 64;
          const marked = notes[j].finger;
          if (marked && fj !== marked) {
            const supported =
              h === marked || (!phrase && leap && (marked === 1 || marked === 5));
            const saneEditorial =
              saneEditorialBasePose &&
              (notes[j].durationBeats > 0.15 || spanSemitones >= 7);
            const deliberate = saneEditorial && effBpm <= 120;
            shape += concertFingering
              ? 480
              : supported
                ? 16
                : deliberate
                  ? 10
                  : saneEditorial
                    ? 4.5
                    : 0.65;
          }
        }
      }
      let bestOptCost = prev ? Infinity : shape;
      let bestParent = -1;
      if (prev) {
        const prevLen = prev.notes.length;
        const prevNotes = prev.notes;
        const absJump = absJumpPose;
        const hasOctaveOrWideFast = hasOctaveOrWideFastPose;
        const hasConnectedStepRule = hasConnectedStepRulePose;
        const maxBlackRebate =
          (_candBlackThumbPen !== 0 || _candBlackPinkyPen !== 0) &&
          (_blackPrevAnchorMask !== 0 ||
            _blackPrevLeap8ThumbMask !== 0 ||
            _blackPrevLeap8PinkyMask !== 0 ||
            _blackPrevTritoneApexMask !== 0 ||
            _blackPrevArpFlags !== 0 ||
            _blackPrevArpPassMask !== 0 ||
            _blackPrevChromPassMask !== 0)
            ? 948
            : 0;
        if (nLen === 1 && prevLen === 1) {
          const nj = notes[0];
          const pk = prevNotes[0];
          const fj = fingers[0];
          const sameKey = nj.midi === pk.midi;
          const mRelOk = pk.release >= prevMinBeat;
          const gapSingle = ((xsBuf[0] - prevXsBuf[0]) * rig.sign) / WHITE_KEY_PITCH;
          const midiSignSingle = Math.sign(nj.midi - pk.midi);
          const sameKeyPen = nj.id === pk.id
            ? isBuildupTransition
              ? 50000
              : isTightRollStep
                ? 8000
                : dtPose <= 0.18 && nj.release - pose.beat > 0.05
                  ? 2400
                  : 240
            : hintBuf[0] > 0
              ? 0
              : 6;
          const blackSlideSingle =
            Math.abs(nj.midi - pk.midi) === 1 &&
            rig.sign * (nj.midi - pk.midi) < 0 &&
            prevIsBlackBuf[0] === 1 &&
            !isBlackBuf[0];
          const sameFingerPen =
            !concertFingering && from >= 0 && to >= 0 && isConnectedStep && !blackSlideSingle
              ? 28
              : 5;
          const midiOrderReq = midiSignSingle * rig.sign;
          const thumbCrossOkSingle = mRelOk && pk.release <= pose.beat + BEAT_EPS && absJump <= 5;
          const tightRollLeapPen =
            trimmedRollPose[pi] === 1 && absJump >= 5 ? 1400 : 380;
          const blackThumbOppositeActive =
            !concertFingering &&
            dtPose >= 0.75 &&
            (!nextPose || nextPose.beat - pose.beat >= 0.75) &&
            absJump >= 8 &&
            absJump < 12;
          const isNonPeakBlack5Base =
            fj === 5 &&
            isBlackBuf[0] === 1 &&
            hasPrevOrNextWhitePose &&
            !isOuterPeak5Pose;
          const curBlackPinkyCross =
            !concertFingering &&
            fj === 5 &&
            ((_auditPinkyMiddleMask & 1) !== 0 || isNonPeakBlack5Base);
          const isConnectedF5Pen = fj === 5 && isConnectedStep && !concertFingering;
          for (let stepIdx = -1; stepIdx < prevCandCount; stepIdx++) {
            const oi = stepIdx < 0 ? prevBestOi : stepIdx;
            if (stepIdx === prevBestOi) continue;
            const oldCost = prevCost[oi];
            const costLB = oldCost + shape;
            if (costLB - maxBlackRebate > bestOptCost) continue;
            const fPrev = prevCandidateList[oi][0];
            let blackRebate = 0;
            if (maxBlackRebate > 0) {
              if ((_candBlackThumbPen & 1) !== 0) {
                let okThumb =
                  ((_blackPrevLeap8ThumbMask & 1) !== 0 && fPrev >= 4) ||
                  ((_blackPrevTritoneApexMask & 1) !== 0 && fPrev >= 4) ||
                  ((_blackPrevArpPassMask & 1) !== 0 &&
                    (rig.sign === 1
                      ? (pk.midi < nj.midi ? fPrev >= 3 : fPrev >= 2)
                      : pk.midi < nj.midi
                        ? fPrev >= 2
                        : fPrev >= 3)) ||
                  ((_blackPrevChromPassMask & 1) !== 0 && fPrev >= 3 && hintBuf[0] === 1);
                if (!okThumb && (_blackPrevArpFlags & 3) !== 0 && fPrev >= 2) {
                  const oi2 = pi >= 2 ? parentBuf[((pi - 1) << 4) | oi] : -1;
                  const f2Prev = oi2 >= 0 ? oi2 + 1 : 0;
                  if ((_blackPrevArpFlags & 1) !== 0 && fPrev <= 3 && f2Prev >= 4) {
                    okThumb = true;
                  } else if ((_blackPrevArpFlags & 2) !== 0 && f2Prev > fPrev && oi2 >= 0 && pi >= 3) {
                    const oi3 = parentBuf[((pi - 2) << 4) | oi2];
                    const f3Prev = oi3 >= 0 ? oi3 + 1 : 0;
                    if (f3Prev > f2Prev && f3Prev >= 4) okThumb = true;
                  }
                }
                if (okThumb) blackRebate = 948;
              } else if ((_candBlackPinkyPen & 1) !== 0) {
                let okPinky = (_blackPrevLeap8PinkyMask & 1) !== 0 && fPrev <= 2;
                if (!okPinky && (_blackPrevArpFlags & 12) !== 0 && fPrev >= 2) {
                  const oi2 = pi >= 2 ? parentBuf[((pi - 1) << 4) | oi] : -1;
                  const f2Prev = oi2 >= 0 ? oi2 + 1 : 0;
                  if ((_blackPrevArpFlags & 4) !== 0 && fPrev <= 3 && f2Prev === 1) {
                    okPinky = true;
                  } else if ((_blackPrevArpFlags & 8) !== 0 && fPrev <= 4 && f2Prev >= 2 && fPrev > f2Prev && oi2 >= 0 && pi >= 3) {
                    const oi3 = parentBuf[((pi - 2) << 4) | oi2];
                    const f3Prev = oi3 >= 0 ? oi3 + 1 : 0;
                    if (f3Prev === 1) okPinky = true;
                  }
                }
                if (okPinky) blackRebate = 948;
              }
            }
            const dx = (x - prevX[oi]) * INV_WHITE_KEY_PITCH;
            let penalty = dx * dx * 0.36;
            let legato = false;
            if (mRelOk) {
              if (
                thumbCrossOkSingle &&
                ((jump > 0 && fj === 1 && (fPrev === 3 || fPrev === 4)) ||
                  (jump < 0 && fPrev === 1 && (fj === 3 || fj === 4)) ||
                  (jump < 0 && absJump <= 4 && fPrev === 1 && fj === 2))
              ) {
                legato = true;
              } else {
                const fPair = fj * 6 + fPrev;
                if (
                  _fingerOrderSign[fPair] === midiOrderReq &&
                  gapSingle <= _reachDiffMax[fPair] &&
                  gapSingle >= _reachDiffMin[fPair]
                ) {
                  legato = true;
                }
              }
            }
            if (!legato) penalty += 8;
            if (hasOctaveOrWideFast) {
              const inner = jump > 0 ? fPrev : fj;
              const outer = jump > 0 ? fj : fPrev;
              if (inner > outer) {
                penalty += absJump >= 12 && outer >= 2 ? Math.max(460, tightRollLeapPen) : absJump >= 5 ? tightRollLeapPen : 85;
              } else if (inner === outer) {
                penalty += absJump >= 5 ? tightRollLeapPen : 85;
              }
              if (!concertFingering && absJump >= 6 && outer === 5 && inner === 4) {
                penalty += 14;
              }
              if (absJump >= 7) {
                penalty += 4 * ((inner > 2 ? inner - 2 : 0) + (outer < 4 ? 4 - outer : 0));
                if (absJump >= 12) penalty += (inner - 1 + 5 - outer) * 6;
              }
            } else if (hasConnectedStepRule) {
              const reversed = jump > 0 ? fj < fPrev : fj > fPrev;
              const invalidPair =
                (fPrev >= 2 && fj >= 2) ||
                (fPrev === 1 && fj === 5) ||
                (fPrev === 5 && fj === 1);
              if (reversed && invalidPair) {
                const blackPinkyCross =
                  curBlackPinkyCross ||
                  (!concertFingering && fPrev === 5 && prevIsBlackBuf[0] === 1);
                if (hintBuf[0] !== fj || blackPinkyCross) {
                  const classicChromaticCross =
                    singleHalfStepOneBlackPose &&
                    Math.abs(fPrev - fj) === 1 &&
                    ((jump > 0 && !prevIsBlackBuf[0] && isBlackBuf[0] && fPrev >= 4 && fj <= 4) ||
                      (jump < 0 && prevIsBlackBuf[0] && !isBlackBuf[0] && fPrev <= 4 && fj >= 4));
                  if (!classicChromaticCross) {
                    penalty += (absJump >= 2 ? 115 : 85) + (blackPinkyCross ? 360 : 0);
                  }
                }
              }
            }
            if (sameKey && fj !== fPrev) penalty += sameKeyPen;
            else if (!sameKey && fj === fPrev) {
              penalty += isConnectedF5Pen ? 28 : sameFingerPen;
            }
            const blackThumbOppositeMid =
              blackThumbOppositeActive &&
              ((jump < 0 && fj === 1 && isBlackBuf[0] && fPrev < 4) ||
                (jump > 0 && fPrev === 1 && prevIsBlackBuf[0] === 1 && fj < 4))
                ? 260
                : 0;
            const cost = costLB - blackRebate + penalty * connected + blackThumbOppositeMid;
            if (cost < bestOptCost || (cost === bestOptCost && oi < bestParent)) {
              bestOptCost = cost;
              bestParent = oi;
            }
          }
        } else {
        for (let stepIdx = -1; stepIdx < prevCandCount; stepIdx++) {
          const oi = stepIdx < 0 ? prevBestOi : stepIdx;
          if (stepIdx === prevBestOi) continue;
          const oldCost = prevCost[oi];
          const costLB = oldCost + shape;
          if (costLB - maxBlackRebate > bestOptCost) continue;
          const oldFingers = prevCandidateList[oi];
          let blackRebate = 0;
          if (maxBlackRebate > 0) {
            for (let j = 0; j < nLen; j++) {
              const bit = 1 << j;
              const nm = notes[j].midi;
              if ((_candBlackThumbPen & bit) !== 0) {
                let ok = false;
                for (let k = 0; k < prevLen; k++) {
                  const pm = prevNotes[k].midi;
                  const pf = oldFingers[k];
                  if ((_blackPrevAnchorMask & bit) !== 0 && pm === nm && pf === 1) {
                    ok = true;
                    break;
                  }
                  if (
                    (_blackPrevLeap8ThumbMask & bit) !== 0 &&
                    pf >= 4 &&
                    (isRightPose ? pm >= nm + 8 : pm <= nm - 8)
                  ) {
                    ok = true;
                    break;
                  }
                  if (
                    (_blackPrevTritoneApexMask & bit) !== 0 &&
                    pf >= 4 &&
                    Math.abs(pm - nm) >= 6
                  ) {
                    ok = true;
                    break;
                  }
                }
                if (ok) blackRebate += 948;
              } else if ((_candBlackPinkyPen & bit) !== 0) {
                let ok = false;
                for (let k = 0; k < prevLen; k++) {
                  const pm = prevNotes[k].midi;
                  const pf = oldFingers[k];
                  if ((_blackPrevAnchorMask & bit) !== 0 && pm === nm && pf === 5) {
                    ok = true;
                    break;
                  }
                  if (
                    (_blackPrevLeap8PinkyMask & bit) !== 0 &&
                    pf <= 2 &&
                    (isRightPose ? pm <= nm - 8 : pm >= nm + 8)
                  ) {
                    ok = true;
                    break;
                  }
                }
                if (ok) blackRebate += 948;
              }
            }
          }
          const oldX = prevX[oi];
          const dx = (x - oldX) * INV_WHITE_KEY_PITCH;
          let penalty = dx * dx * 0.36;
          let legato = false;
          if (prevHasRelOkPose) {
            for (let k = 0; k < prevLen; k++) {
              if (_pairRelOk[k] === 0) continue;
              const f = oldFingers[k];
              let allMatch = true;
              for (let j = 0; j < nLen; j++) {
                const fj = fingers[j];
                const idx = j * 5 + k;
                const gap = _pairGapKeys[idx];
                const fPair = fj * 6 + f;
                if (
                  _pairMidiSign[idx] !== _fingerOrderSign[fPair] * rig.sign ||
                  gap > _reachDiffMax[fPair] ||
                  gap < _reachDiffMin[fPair]
                ) {
                  allMatch = false;
                  break;
                }
              }
              if (allMatch) {
                legato = true;
                break;
              }
            }
          }
          if (!legato) penalty += 8;
          if (hasOctaveOrWideFast) {
            const inner = jump > 0 ? oldFingers[from] : fingers[to];
            const outer = jump > 0 ? fingers[to] : oldFingers[from];
            const tightRollLeapPen =
              trimmedRollPose[pi] === 1 && absJump >= 5 ? 1400 : 380;
            if (inner > outer) {
              penalty +=
                absJump >= 12 && outer >= 2 ? Math.max(460, tightRollLeapPen) : absJump >= 5 ? tightRollLeapPen : 85;
            } else if (inner === outer) {
              penalty += absJump >= 5 ? tightRollLeapPen : 85;
            }
            if (absJump >= 7) {
              penalty += 4 * (Math.max(0, inner - 2) + Math.max(0, 4 - outer));
              if (absJump >= 12) penalty += (inner - 1 + 5 - outer) * 6;
            }
          } else if (hasConnectedStepRule) {
            const fPrev = oldFingers[from];
            const fCur = fingers[to];
            const reversed = jump > 0 ? fCur < fPrev : fCur > fPrev;
            const invalidPair =
              (fPrev >= 2 && fCur >= 2) ||
              (fPrev === 1 && fCur === 5) ||
              (fPrev === 5 && fCur === 1);
            if (reversed && invalidPair && hintBuf[to] !== fCur) {
              const oneBlack = isBlackBuf[to] !== prevIsBlackBuf[from];
              const classicChromaticCross =
                absJump === 1 &&
                oneBlack &&
                Math.abs(fPrev - fCur) === 1 &&
                ((jump > 0 && !prevIsBlackBuf[from] && isBlackBuf[to] && fPrev >= 4 && fCur <= 4) ||
                  (jump < 0 && prevIsBlackBuf[from] && !isBlackBuf[to] && fPrev <= 4 && fCur >= 4));
              if (!classicChromaticCross) {
                penalty += absJump >= 2 ? 115 : 85;
              }
            }
          } else if (nLen === 2 && prevLen === 2 && isConnectedStep && !concertFingering) {
            const d0 = (notes[0].midi - prevNotes[0].midi) * rig.sign;
            const d1 = (notes[1].midi - prevNotes[1].midi) * rig.sign;
            if (d0 !== 0 && d0 * d1 > 0 && Math.abs(d0) <= 4 && Math.abs(d1) <= 4) {
              const rev0 = d0 > 0 ? fingers[0] < oldFingers[0] : fingers[0] > oldFingers[0];
              const rev1 = d1 > 0 ? fingers[1] < oldFingers[1] : fingers[1] > oldFingers[1];
              if (rev0 && rev1) {
                penalty += 115;
              }
            }
          }
          const sharedMask = candMask & prevCandidateMasks[oi];
          if (fastSameKeyCheckPose) {
            if (sharedMask !== 0) {
              penalty +=
                POPCOUNT64[sharedMask] * 5 +
                ((sharedMask & 32) !== 0 && isConnectedStep && !concertFingering ? 23 : 0);
            }
          } else if (hasAnySameKeyPose || sharedMask !== 0) {
            for (let j = 0; j < nLen; j++) {
              const fj = fingers[j];
              const base = j * 5;
              for (let k = 0; k < prevLen; k++) {
                const idx = base + k;
                const sameKey = _pairSameKeyFlag[idx] === 1;
                const sameFinger = fj === oldFingers[k];
                if (sameKey && !sameFinger) {
                  penalty += _pairSameKeyDiffFPen[idx];
                } else if (!sameKey && sameFinger) {
                  penalty +=
                    fj === 5 && isConnectedStep && !concertFingering
                      ? Math.max(28, _pairDiffKeySameFPen[idx])
                      : _pairDiffKeySameFPen[idx];
                }
              }
            }
          }
          const cost = costLB - blackRebate + penalty * connected;
          if (cost < bestOptCost || (cost === bestOptCost && oi < bestParent)) {
            bestOptCost = cost;
            bestParent = oi;
          }
        }
        }
      }
      curCost[ci] = bestOptCost;
      curX[ci] = x;
      const slot = (pi << 4) | ci;
      parentBuf[slot] = bestParent;
      xBuf[slot] = x;
    }
    const tmpCost = prevCost;
    prevCost = curCost;
    curCost = tmpCost;
    const tmpX = prevX;
    prevX = curX;
    curX = tmpX;
    prevCandCount = candidateList.length;
    prevBestOi = 0;
    for (let bi = 1; bi < prevCandCount; bi++) {
      if (prevCost[bi] < prevCost[prevBestOi]) prevBestOi = bi;
    }
    prevCandidateList = candidateList;
    prevCandidateMasks = candidateMasks;
    prev = pose;
    for (let j = 0; j < nLen; j++) {
      prevXsBuf[j] = xsBuf[j];
      prevIsBlackBuf[j] = isBlackBuf[j];
    }
  }
  if (prevCandCount === 0) return;
  let bestCi = 0;
  for (let i = 1; i < prevCandCount; i++) {
    if (prevCost[i] < prevCost[bestCi]) bestCi = i;
  }
  let curCi = bestCi;
  for (let i = poses.length - 1; i >= 0 && curCi >= 0; i--) {
    const pose = poses[i];
    const slot = (i << 4) | curCi;
    pose.x = xBuf[slot];
    const bestFingers = FINGERINGS[rig.hand][pose.notes.length][curCi];
    for (let j = 0; j < pose.notes.length; j++) {
      pose.notes[j].finger = bestFingers[j];
    }
    pose.blackShift = computePoseBlackShiftScalar(pose.notes, bestFingers);
    curCi = parentBuf[slot];
  }

  if (!options?.skipPreprocess) {
    planTransfers(poses, rig.sign, song);
    if (otherPoses && !concertFingering) {
      clearInterleavedChords(poses, otherPoses, rig.sign);
      repositionHolds(poses, otherPoses, rig.sign, effBpm);
    }
  }
}

export function finalizeDisplaySongNotes(
  song: SongDefinition,
  leftPoses: readonly HandPose[],
  rightPoses: readonly HandPose[],
): SongDefinition {
  const attacks = new Map<string, FingerNumber>();
  const assignedHands = new Map<string, Hand>();
  const rigs: Array<{ hand: Hand; poses: readonly HandPose[] }> = [
    { hand: 'left', poses: leftPoses },
    { hand: 'right', poses: rightPoses },
  ];
  for (const rig of rigs) {
    for (let pi = 0; pi < rig.poses.length; pi++) {
      const pose = rig.poses[pi];
      for (let ni = 0; ni < pose.notes.length; ni++) {
        const n = pose.notes[ni];
        if (Math.abs(n.startBeat - pose.beat) < BEAT_EPS) {
          attacks.set(n.id, n.finger);
          assignedHands.set(n.id, rig.hand);
        }
      }
    }
    for (let pi = 0; pi < rig.poses.length; pi++) {
      const pose = rig.poses[pi];
      if (pose.notes.length < 3) continue;
      const ns = pose.notes;
      if (ns[ns.length - 1].midi - ns[0].midi > 14) continue;
      let minStart = Infinity;
      let maxStart = -Infinity;
      let minEnd = Infinity;
      let maxEnd = -Infinity;
      for (let ni = 0; ni < ns.length; ni++) {
        const n = ns[ni];
        if (n.startBeat < minStart) minStart = n.startBeat;
        if (n.startBeat > maxStart) maxStart = n.startBeat;
        const e = n.startBeat + n.durationBeats;
        if (e < minEnd) minEnd = e;
        if (e > maxEnd) maxEnd = e;
      }
      const spread = maxStart - minStart;
      let freshAtPose = 0;
      for (let ni = 0; ni < ns.length; ni++) {
        if (Math.abs(ns[ni].startBeat - pose.beat) < BEAT_EPS) freshAtPose++;
      }
      if (
        freshAtPose === 1 &&
        spread >= 0.015 - BEAT_EPS &&
        spread <= 0.32 + BEAT_EPS &&
        maxEnd - minEnd <= 0.30 + BEAT_EPS &&
        Math.abs(maxStart - pose.beat) < BEAT_EPS
      ) {
        const isRight = rig.hand === 'right';
        let alreadyMonotonic = true;
        for (let m = 1; m < ns.length; m++) {
          const fPrev = attacks.get(ns[m - 1].id) ?? ns[m - 1].finger;
          const fCur = attacks.get(ns[m].id) ?? ns[m].finger;
          if (isRight ? fCur <= fPrev : fCur >= fPrev) {
            alreadyMonotonic = false;
            break;
          }
        }
        if (!alreadyMonotonic) {
          const prevPose = pi > 0 ? rig.poses[pi - 1] : null;
          const droppedPrev = prevPose
            ? prevPose.notes.filter((pn) => !ns.some((cn) => cn.id === pn.id))
            : [];
          if (droppedPrev.length === 0) {
            for (const n of ns) attacks.set(n.id, n.finger);
          } else {
            const boundF = isRight
              ? Math.max(...droppedPrev.map((d) => attacks.get(d.id) ?? d.finger))
              : Math.min(...droppedPrev.map((d) => attacks.get(d.id) ?? d.finger));
            const fitsAfterDropped = isRight
              ? boundF + ns.length <= 5
              : boundF - ns.length >= 1;
            if (fitsAfterDropped) {
              for (let m = 0; m < ns.length; m++) {
                const fAssign = (isRight ? boundF + 1 + m : boundF - 1 - m) as FingerNumber;
                attacks.set(ns[m].id, fAssign);
              }
            } else if (prevPose) {
              const unionMap = new Map<string, NoteEvent>();
              for (const pn of prevPose.notes) unionMap.set(pn.id, pn);
              for (const cn of ns) unionMap.set(cn.id, cn);
              const union = Array.from(unionMap.values()).sort((a, b) => a.midi - b.midi);
              if (union.length <= 5) {
                for (let m = 0; m < union.length; m++) {
                  const fAssign = (isRight ? 1 + m : 5 - m) as FingerNumber;
                  attacks.set(union[m].id, fAssign);
                }
              } else {
                for (const n of ns) {
                  if (Math.abs(n.startBeat - pose.beat) < BEAT_EPS) {
                    attacks.set(n.id, n.finger);
                  }
                }
              }
            } else {
              for (const n of ns) {
                if (Math.abs(n.startBeat - pose.beat) < BEAT_EPS) {
                  attacks.set(n.id, n.finger);
                }
              }
            }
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

function makeZeroChain(finger: FingerNumber): FingerWorldChain {
  return {
    finger,
    isActive: false,
    isThumb: finger === 1,
    j0World: { x: 0, y: 0, z: 0 },
    j1World: { x: 0, y: 0, z: 0 },
    j2World: { x: 0, y: 0, z: 0 },
    tipWorld: { x: 0, y: 0, z: 0 },
    lastActiveMidi: null,
    lastStrikeY: 0,
    lastKeyX: 0,
    lastKeyZ: 0,
    lastIsBlack: false,
  };
}

const _verifyChainsL: FingerWorldChain[] = [1, 2, 3, 4, 5].map((f) =>
  makeZeroChain(f as FingerNumber),
);
const _verifyChainsR: FingerWorldChain[] = [1, 2, 3, 4, 5].map((f) =>
  makeZeroChain(f as FingerNumber),
);
const _ikScratchQuatL: QuatLike = { x: 0, y: 0, z: 0, w: 1 };
const _ikScratchQuatR: QuatLike = { x: 0, y: 0, z: 0, w: 1 };
const _ikScratchInvQuat: QuatLike = { x: 0, y: 0, z: 0, w: 1 };
const _ikScratchTargetWorld: Vec3Like = { x: 0, y: 0, z: 0 };
const _ikScratchTargetAligned: Vec3Like = { x: 0, y: 0, z: 0 };
const _ikScratchSolved: FingerIKSolveResult = {
  j1Aligned: { x: 0, y: 0, z: 0 },
  j2Aligned: { x: 0, y: 0, z: 0 },
  tipAligned: { x: 0, y: 0, z: 0 },
  theta0Deg: 0,
  theta1Deg: 0,
  theta2Deg: 0,
  pipBendDeg: 0,
  dipBendDeg: 0,
  splayUsedDeg: 0,
  deltaYawDeg: 0,
};
const _ikActiveX = new Float64Array(5);
const _ikActiveY = new Float64Array(5);
const _ikActiveZ = new Float64Array(5);
const _ikActiveKeyX = new Float64Array(5);
const _ikActiveIsB = new Uint8Array(5);
const _ikNoteByFinger: Array<PlannedNote | null> = [null, null, null, null, null, null];
const _ikZCands = new Float64Array(11);
const _ikDzPalmCands = [0.16, 0.28, 0.38] as const;
const _ikSegTmpA: Vec3Like = { x: 0, y: 0, z: 0 };
const _ikSegTmpB: Vec3Like = { x: 0, y: 0, z: 0 };
const _ikMeasureTmp = { pen: 0, targetX: 0, refX: 0, hasBothWalls: false };

function strikeZForFingerPure(f: FingerNumber, isBlack: boolean, anyWhiteActive: boolean): number {
  if (!isBlack) return KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
  if (f === 1) return KEY_BACK_Z + BLACK_KEY_DEPTH - 0.08;
  return anyWhiteActive ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.14 : KEY_BACK_Z + BLACK_KEY_DEPTH * 0.56;
}

function solveCorridorFingerAtWorld(
  specs: (typeof DEFAULT_HAND_FINGER_SPECS)['left'],
  outChains: FingerWorldChain[],
  outPalm: Vec3Like,
  quat: QuatLike,
  spreadX: number,
  invScaleX: number,
  sign: 1 | -1,
  fi: number,
  tx: number,
  ty: number,
  tz: number,
  active: boolean,
  maxSplay?: number,
): void {
  const f = (fi + 1) as FingerNumber;
  const ch = outChains[fi];
  const spec = specs[f];
  _ikScratchTargetWorld.x = tx;
  _ikScratchTargetWorld.y = ty;
  _ikScratchTargetWorld.z = tz;
  worldToLocalAligned(_ikScratchTargetWorld, outPalm, _ikScratchInvQuat, invScaleX, _ikScratchTargetAligned);
  solveFingerIK3Joint(spec, _ikScratchTargetAligned, active, sign, maxSplay, _ikScratchSolved);
  localAlignedToWorld(spec.j0Aligned, outPalm, quat, spreadX, ch.j0World);
  localAlignedToWorld(_ikScratchSolved.j1Aligned, outPalm, quat, spreadX, ch.j1World);
  localAlignedToWorld(_ikScratchSolved.j2Aligned, outPalm, quat, spreadX, ch.j2World);
  localAlignedToWorld(_ikScratchSolved.tipAligned, outPalm, quat, spreadX, ch.tipWorld);
}

function measureAlleySidePenInto(
  ch: FingerWorldChain,
  f: FingerNumber,
  keyX: number,
  yStrike: number,
  rX: number,
  rZ: number,
) {
  const valid =
    Math.abs(ch.tipWorld.x - keyX) <= WHITE_KEY_PITCH * 0.27 &&
    Math.abs(ch.tipWorld.y - yStrike) <= 0.015 &&
    ch.tipWorld.z >= KEY_BACK_Z + 0.145 &&
    ch.tipWorld.z <= KEY_FRONT_Z - 0.03;
  if (!valid) {
    _ikMeasureTmp.pen = 9.9;
    _ikMeasureTmp.targetX = keyX;
    _ikMeasureTmp.refX = ch.tipWorld.x;
    _ikMeasureTmp.hasBothWalls = false;
    return _ikMeasureTmp;
  }
  measureBlackKeySidePen(ch.tipWorld.x, ch.tipWorld.y, ch.tipWorld.z, rX, FINGER_TIP_SKIN_RADIUS[f] * 0.85, rZ, _tmpSidePen);
  const pT = _tmpSidePen.pen;
  const tX = _tmpSidePen.targetX;
  const bW = _tmpSidePen.hasBothWalls;
  measureBlackKeySidePen(ch.j2World.x, ch.j2World.y, ch.j2World.z, rX, FINGER_J2_SKIN_RADIUS[f] * 0.85, rZ * 0.85, _tmpSidePen);
  const p2 = _tmpSidePen.pen;
  const j2X = _tmpSidePen.targetX;
  const bW2 = _tmpSidePen.hasBothWalls;
  measureBlackKeySidePen(ch.j1World.x, ch.j1World.y, ch.j1World.z, rX * 1.1, FINGER_J1_SKIN_RADIUS[f] * 0.85, rZ * 0.85, _tmpSidePen);
  const p1 = _tmpSidePen.pen;
  const worst = pT >= p2 && pT >= p1 ? pT : p2 >= p1 ? p2 : p1;
  _ikMeasureTmp.pen = worst;
  _ikMeasureTmp.targetX = p2 > pT && p2 >= p1 ? j2X : pT >= p1 ? tX : _tmpSidePen.targetX;
  _ikMeasureTmp.refX = p2 > pT && p2 >= p1 ? ch.j2World.x : pT >= p1 ? ch.tipWorld.x : ch.j1World.x;
  _ikMeasureTmp.hasBothWalls = bW || bW2;
  return _ikMeasureTmp;
}

function solveWorldChainsFromCorridor(
  hand: Hand,
  box: HandCorridorBox | undefined,
  pose: HandPose | undefined,
  outChains: FingerWorldChain[],
  outPalm: Vec3Like,
  outRot: { pitch: number; yaw: number; roll: number },
): { spreadX: number; activeNotes: readonly PlannedNote[] } {
  if (!box && !pose) {
    outPalm.x = hand === 'right' ? 12 : -12;
    outPalm.y = WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET;
    outPalm.z = KEY_FRONT_Z + PALM_BASE_Z_OFFSET;
    outRot.pitch = PALM_BASE_PITCH;
    outRot.yaw = 0;
    outRot.roll = -(hand === 'right' ? 1 : -1) * PALM_BASE_ROLL;
    for (let fi = 0; fi < 5; fi++) outChains[fi].isActive = false;
    return { spreadX: 1, activeNotes: [] };
  }
  const sign: 1 | -1 = hand === 'right' ? 1 : -1;
  const activeNotes = box ? box.activeNotes : (pose?.notes ?? []);
  const palmX = box ? box.preferredX : (pose?.x ?? (hand === 'right' ? 0.55 : -1.4));
  let palmY = box
    ? box.preferredY
    : Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET);
  let palmZ = box ? box.preferredZ : KEY_FRONT_Z + PALM_BASE_Z_OFFSET + (pose?.blackShift ?? 0);
  const spreadX = box ? box.preferredSpreadX : (pose?.spread ?? 1);
  const pitch = box ? box.preferredPitch : PALM_BASE_PITCH;
  const yaw = box ? box.preferredYaw : 0;
  const roll = box ? box.preferredRoll : -sign * PALM_BASE_ROLL;

  const quat = hand === 'left' ? _ikScratchQuatL : _ikScratchQuatR;
  eulerYXZToQuat(pitch, yaw, roll, quat);
  invertUnitQuat(quat, _ikScratchInvQuat);
  const scaleX = HAND_SCALE * spreadX;
  const invScaleX = 1 / scaleX;

  for (let f = 1; f <= 5; f++) _ikNoteByFinger[f] = null;
  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i];
    if (n.finger >= 1 && n.finger <= 5) _ikNoteByFinger[n.finger] = n;
  }

  const specs = DEFAULT_HAND_FINGER_SPECS[hand];

  // Match HandRenderer3D safe palm Z reach & computeMaxSafePalmY so short fingers on black keys never false-float
  let maxSafeY = Infinity;
  let needFwdZ = 0;
  let needBackZ = 0;
  let anyWhiteActive = false;
  let anyBlackActive = false;
  for (let fi = 0; fi < 5; fi++) {
    const an = _ikNoteByFinger[fi + 1];
    if (!an) continue;
    if (midiIsBlack(an.midi)) anyBlackActive = true;
    else anyWhiteActive = true;
  }
  outPalm.x = palmX;
  outPalm.y = palmY;
  outPalm.z = palmZ;
  for (let fi = 0; fi < 5; fi++) {
    const f = (fi + 1) as FingerNumber;
    const an = _ikNoteByFinger[f];
    if (!an) continue;
    const spec = specs[f];
    const isB = midiIsBlack(an.midi) !== 0;
    const kx = midiKeyX(an.midi);
    const zStrike = strikeZForFingerPure(f, isB, anyWhiteActive);
    const xStrike = kx + (isB ? 0 : getWhiteKeySlotOffsetX(an.midi, zStrike));
    const yStrike = getActivePadTargetY(an.midi, f);
    _ikActiveIsB[fi] = isB ? 1 : 0;
    _ikActiveKeyX[fi] = kx;
    _ikActiveX[fi] = xStrike;
    _ikActiveY[fi] = yStrike;
    _ikActiveZ[fi] = zStrike;
    localAlignedToWorld(spec.j0Aligned, outPalm, quat, spreadX, outChains[fi].j0World);
    const j0W = outChains[fi].j0World;
    const totalScene = (spec.lengths[0] + spec.lengths[1] + spec.lengths[2]) * HAND_SCALE;
    const maxR = totalScene * 0.99;
    const dy = yStrike - j0W.y;
    const dx = xStrike - j0W.x;
    const dz = zStrike - j0W.z;
    const maxHorizSq = Math.max(0.04, maxR * maxR - dy * dy);
    if (dx * dx + dz * dz >= maxHorizSq) {
      const allowDz = Math.sqrt(Math.max(1e-4, maxHorizSq * 0.98 - dx * dx));
      const reqFwd = Math.max(0, (j0W.z - zStrike) - allowDz);
      if (reqFwd > needFwdZ) needFwdZ = reqFwd;
    }
    const minR = totalScene * (f === 1 ? 0.72 : 0.64);
    const minDzHard = isB ? 0.30 : 0.24;
    const minDzReach = Math.max(minDzHard, Math.sqrt(Math.max(0.04, minR * minR - dy * dy)));
    const keyBackLim = isB ? KEY_BACK_Z + 0.13 : KEY_BACK_Z + 0.24;
    const reqBack = Math.max(0, keyBackLim + minDzReach - j0W.z);
    if (reqBack > needBackZ) needBackZ = reqBack;
  }
  const palmZChanged = needFwdZ > 0 || needBackZ > needFwdZ;
  if (needFwdZ > 0) {
    palmZ -= needFwdZ;
    outPalm.z = palmZ;
  }
  if (needBackZ > 0 && needBackZ > needFwdZ) {
    palmZ += needBackZ - needFwdZ;
    outPalm.z = palmZ;
  }
  for (let fi = 0; fi < 5; fi++) {
    const f = (fi + 1) as FingerNumber;
    const an = _ikNoteByFinger[f];
    if (!an) continue;
    const spec = specs[f];
    if (palmZChanged) {
      localAlignedToWorld(spec.j0Aligned, outPalm, quat, spreadX, outChains[fi].j0World);
    }
    const j0W = outChains[fi].j0World;
    const maxR = (spec.lengths[0] + spec.lengths[1] + spec.lengths[2]) * HAND_SCALE * 0.992;
    const dx = _ikActiveX[fi] - j0W.x;
    const dz = _ikActiveZ[fi] - j0W.z;
    const horizSq = dx * dx + dz * dz;
    if (horizSq < maxR * maxR) {
      const allowDy = Math.sqrt(maxR * maxR - horizSq);
      const capY = _ikActiveY[fi] + allowDy - spec.j0Aligned.y * HAND_SCALE;
      if (capY < maxSafeY) maxSafeY = capY;
    }
  }
  if (Number.isFinite(maxSafeY)) {
    palmY = Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, Math.min(palmY, maxSafeY));
    outPalm.y = palmY;
  }

  outRot.pitch = pitch;
  outRot.yaw = yaw;
  outRot.roll = roll;

  for (let fi = 0; fi < 5; fi++) {
    const f = (fi + 1) as FingerNumber;
    const ch = outChains[fi];
    const spec = specs[f];
    const an = _ikNoteByFinger[f];
    if (an) {
      const isBlackKey = _ikActiveIsB[fi] !== 0;
      const keyX = _ikActiveKeyX[fi];
      const zStrike = _ikActiveZ[fi];
      const xStrike = _ikActiveX[fi];
      const yStrike = _ikActiveY[fi];
      solveCorridorFingerAtWorld(specs, outChains, outPalm, quat, spreadX, invScaleX, sign, fi, xStrike, yStrike, zStrike, true);
      if (isBlackKey && anyWhiteActive && ch.tipWorld.z > BLACK_KEY_FRONT_Z - 0.01) {
        solveCorridorFingerAtWorld(specs, outChains, outPalm, quat, spreadX, invScaleX, sign, fi, xStrike, yStrike, BLACK_KEY_FRONT_Z - 0.035, true);
      }
      ch.isActive = true;
      ch.lastActiveMidi = an.midi;
      ch.lastKeyX = keyX;
      ch.lastKeyZ = ch.tipWorld.z;
      ch.lastStrikeY = yStrike - FINGER_TIP_SKIN_RADIUS[f];
      ch.lastIsBlack = isBlackKey;

      // Mirror HandRenderer3D.refineActiveWhiteKeyAlley for white keys
      if (!isBlackKey) {
        const rX = SIDE_CLIP_RX[f];
        const rZ = SIDE_CLIP_RZ[f];
        let cur = measureAlleySidePenInto(ch, f, keyX, yStrike, rX, rZ);
        if (cur.pen > 0.0114) {
          let bestPen = cur.pen;
          let bestX = xStrike;
          let bestZ = zStrike;
          const maxShift = WHITE_KEY_PITCH * 0.25;
          const maxFwdZ = KEY_FRONT_Z - 0.05;
          _ikZCands[0] = BLACK_KEY_FRONT_Z + rZ + 0.015;
          _ikZCands[1] = BLACK_KEY_FRONT_Z + rZ + 0.06;
          _ikZCands[2] = WHITE_APRON_MIN_Z + 0.05;
          _ikZCands[3] = zStrike;
          _ikZCands[4] = Math.min(maxFwdZ, zStrike + 0.08);
          _ikZCands[5] = Math.min(maxFwdZ, zStrike + 0.16);
          _ikZCands[6] = Math.min(maxFwdZ, zStrike + 0.26);
          _ikZCands[7] = Math.min(maxFwdZ, zStrike + 0.36);
          _ikZCands[8] = Math.max(KEY_BACK_Z + 0.24, zStrike - 0.05);
          _ikZCands[9] = Math.max(KEY_BACK_Z + 0.24, zStrike - 0.14);
          _ikZCands[10] = Math.max(KEY_BACK_Z + 0.24, zStrike - 0.24);
          for (let zi = 0; zi < 11 && bestPen > 0.0114; zi++) {
            const zTry = _ikZCands[zi];
            let xTry = xStrike;
            solveCorridorFingerAtWorld(specs, outChains, outPalm, quat, spreadX, invScaleX, sign, fi, xTry, yStrike, zTry, true);
            cur = measureAlleySidePenInto(ch, f, keyX, yStrike, rX, rZ);
            if (cur.pen < bestPen) {
              bestPen = cur.pen;
              bestX = xTry;
              bestZ = zTry;
              if (bestPen <= 0.0114) break;
            }
            if (cur.pen > 5.0) continue;
            for (let sub = 0; sub < 5; sub++) {
              const errX = cur.targetX - cur.refX;
              if (Math.abs(errX) < 1e-4) break;
              xTry = clampNumber(xTry + errX, keyX - maxShift, keyX + maxShift);
              solveCorridorFingerAtWorld(specs, outChains, outPalm, quat, spreadX, invScaleX, sign, fi, xTry, yStrike, zTry, true);
              cur = measureAlleySidePenInto(ch, f, keyX, yStrike, rX, rZ);
              if (cur.pen < bestPen) {
                bestPen = cur.pen;
                bestX = xTry;
                bestZ = zTry;
                if (bestPen <= 0.0114) break;
              }
              if (cur.pen > 5.0) break;
            }
          }
          if (bestPen > 0.0114) {
            const zLim = box ? 5 : 3;
            for (let zi = 0; zi < zLim && bestPen > 0.0114; zi++) {
              const zTry = _ikZCands[zi];
              for (let fi2 = 0; fi2 < ALLEY_FRACS_4.length; fi2++) {
                const frac = ALLEY_FRACS_4[fi2];
                const xTry = keyX + frac * maxShift;
                solveCorridorFingerAtWorld(specs, outChains, outPalm, quat, spreadX, invScaleX, sign, fi, xTry, yStrike, zTry, true);
                cur = measureAlleySidePenInto(ch, f, keyX, yStrike, rX, rZ);
                if (cur.pen < bestPen) {
                  bestPen = cur.pen;
                  bestX = xTry;
                  bestZ = zTry;
                  if (bestPen <= 0.0114) break;
                }
              }
            }
          }
          if (bestPen > 0.0114 && !anyBlackActive) {
            // Allow palmZ to ease back onto the white apron when no black keys constrain reach
            const savedPalmZ = outPalm.z;
            const zApron = BLACK_KEY_FRONT_Z + rZ + 0.035;
            for (let dzi = 0; dzi < 3; dzi++) {
              outPalm.z = Math.min(KEY_FRONT_Z + PALM_BASE_Z_OFFSET + 0.12, savedPalmZ + _ikDzPalmCands[dzi]);
              for (let fi2 = 0; fi2 < ALLEY_FRACS_3.length; fi2++) {
                const frac = ALLEY_FRACS_3[fi2];
                const xTry = keyX + frac * maxShift;
                solveCorridorFingerAtWorld(specs, outChains, outPalm, quat, spreadX, invScaleX, sign, fi, xTry, yStrike, zApron, true);
                cur = measureAlleySidePenInto(ch, f, keyX, yStrike, rX, rZ);
                if (cur.pen < bestPen) {
                  bestPen = cur.pen;
                  bestX = xTry;
                  bestZ = zApron;
                  if (bestPen <= 0.0114) break;
                }
              }
              if (bestPen <= 0.0114) break;
            }
            if (bestPen > 0.0114) outPalm.z = savedPalmZ;
          }
          solveCorridorFingerAtWorld(specs, outChains, outPalm, quat, spreadX, invScaleX, sign, fi, bestX, yStrike, bestZ, true);
          ch.lastKeyZ = ch.tipWorld.z;
        }
      }
    } else {
      const curve = idleFingerCurve(f, activeNotes);
      _ikScratchTargetAligned.x = spec.j0Aligned.x + curve.dx * -sign;
      _ikScratchTargetAligned.y = spec.j0Aligned.y + curve.dy;
      _ikScratchTargetAligned.z = spec.j0Aligned.z + curve.dz;
      solveFingerIK3Joint(spec, _ikScratchTargetAligned, false, sign, undefined, _ikScratchSolved);
      localAlignedToWorld(spec.j0Aligned, outPalm, quat, spreadX, ch.j0World);
      localAlignedToWorld(_ikScratchSolved.j1Aligned, outPalm, quat, spreadX, ch.j1World);
      localAlignedToWorld(_ikScratchSolved.j2Aligned, outPalm, quat, spreadX, ch.j2World);
      localAlignedToWorld(_ikScratchSolved.tipAligned, outPalm, quat, spreadX, ch.tipWorld);
      ch.isActive = false;
      ch.lastActiveMidi = null;
    }
  }

  // Mirror HandRenderer3D.enforceInterFingerSeparation: push idle fingers out of splayed active neighbors
  for (let fi = 0; fi < 5; fi++) {
    const ch = outChains[fi];
    if (ch.isActive) continue;
    const f = ch.finger;
    let loBound = -Infinity;
    let hiBound = Infinity;
    for (let k = fi - 1; k >= 0; k--) {
      if (outChains[k].isActive) {
        const bx = outChains[k].tipWorld.x + sign * MIN_ADJ_TIP_GAP_X;
        if (sign === 1) {
          if (bx > loBound) loBound = bx;
        } else if (bx < hiBound) hiBound = bx;
        break;
      }
    }
    for (let k = fi + 1; k < 5; k++) {
      if (outChains[k].isActive) {
        const bx = outChains[k].tipWorld.x - sign * MIN_ADJ_TIP_GAP_X;
        if (sign === 1) {
          if (bx < hiBound) hiBound = bx;
        } else if (bx > loBound) loBound = bx;
        break;
      }
    }
    let clampedX = ch.tipWorld.x;
    if (loBound <= hiBound) {
      clampedX = clampNumber(clampedX, loBound, hiBound);
    } else if (Number.isFinite(loBound) && Number.isFinite(hiBound)) {
      clampedX = 0.5 * (loBound + hiBound);
    }
    let liftY = ch.tipWorld.y;
    if (f !== 1) {
      for (let k = 0; k < 5; k++) {
        if (k === fi || !outChains[k].isActive) continue;
        if (Math.abs(clampedX - outChains[k].tipWorld.x) < 0.28) {
          const minLift = Math.max(outChains[k].tipWorld.y, outChains[k].j2World.y) + 0.19;
          if (minLift > liftY) liftY = minLift;
        }
      }
    }
    if (f === 1 || Math.abs(clampedX - ch.tipWorld.x) > 1e-4 || Math.abs(liftY - ch.tipWorld.y) > 1e-4) {
      const idleMaxSplay = f === 1 ? Math.min(ACTIVE_MAX_SPLAY_RAD[f], 0.5585) : ACTIVE_MAX_SPLAY_RAD[f];
      solveCorridorFingerAtWorld(specs, outChains, outPalm, quat, spreadX, invScaleX, sign, fi, clampedX, liftY, ch.tipWorld.z, false, idleMaxSplay);
    }
    // Enforce idle-vs-active 3D capsule clearance using exact segSegDist3D matching checkSelfCapsuleCollisions
    const rIdle = PHALANX_CAPSULE_R[f];
    let raisedCount = 0;
    while (raisedCount < 6) {
      let maxPen = 0;
      let worstK = -1;
      for (let k = 0; k < 5; k++) {
        if (k === fi || !outChains[k].isActive) continue;
        const ok = outChains[k];
        const rAct = PHALANX_CAPSULE_R[ok.finger];
        const adj = Math.abs(k - fi) === 1;
        for (let sA = 0; sA < 3; sA++) {
          for (let sB = 0; sB < 3; sB++) {
            if (adj && sA === 0 && sB === 0) continue;
            if ((f === 1 && ok.finger === 2 && sA === 0) || (ok.finger === 1 && f === 2 && sB === 0)) continue;
            let a0 = sA === 0 ? ch.j0World : sA === 1 ? ch.j1World : ch.j2World;
            const a1 = sA === 0 ? ch.j1World : sA === 1 ? ch.j2World : ch.tipWorld;
            let b0 = sB === 0 ? ok.j0World : sB === 1 ? ok.j1World : ok.j2World;
            const b1 = sB === 0 ? ok.j1World : sB === 1 ? ok.j2World : ok.tipWorld;
            if (adj && sA === 0) {
              _ikSegTmpA.x = a0.x + (a1.x - a0.x) * 0.45;
              _ikSegTmpA.y = a0.y + (a1.y - a0.y) * 0.45;
              _ikSegTmpA.z = a0.z + (a1.z - a0.z) * 0.45;
              a0 = _ikSegTmpA;
            }
            if (adj && sB === 0) {
              _ikSegTmpB.x = b0.x + (b1.x - b0.x) * 0.45;
              _ikSegTmpB.y = b0.y + (b1.y - b0.y) * 0.45;
              _ikSegTmpB.z = b0.z + (b1.z - b0.z) * 0.45;
              b0 = _ikSegTmpB;
            }
            const pen = rIdle[sA] + rAct[sB] - segSegDist3D(a0, a1, b0, b1);
            if (pen > maxPen) {
              maxPen = pen;
              worstK = k;
            }
          }
        }
      }
      if (maxPen <= 0.004) break;
      const nextY = ch.tipWorld.y + maxPen + 0.08;
      const outDir = worstK >= 0 && fi < worstK ? -sign : sign;
      solveCorridorFingerAtWorld(specs, outChains, outPalm, quat, spreadX, invScaleX, sign, fi, ch.tipWorld.x + outDir * 0.06, nextY, ch.tipWorld.z - 0.04, false, ACTIVE_MAX_SPLAY_RAD[f]);
      raisedCount++;
    }
    const sT = getKeySurfaceHeightAt(ch.tipWorld.x, ch.tipWorld.z, 0.08, 0.08);
    if (sT > 0) {
      const minTipY = sT + FINGER_TIP_SKIN_RADIUS[f] + IDLE_HOVER_MARGIN;
      if (ch.tipWorld.y < minTipY) ch.tipWorld.y = minTipY;
    }
    const s2 = getKeySurfaceHeightAt(ch.j2World.x, ch.j2World.z, 0.07, 0.07);
    if (s2 > 0 && ch.j2World.y < s2 + FINGER_J2_SKIN_RADIUS[f] + 0.018) {
      ch.j2World.y = s2 + FINGER_J2_SKIN_RADIUS[f] + 0.018;
    }
    const s1 = getKeySurfaceHeightAt(ch.j1World.x, ch.j1World.z, 0.07, 0.07);
    if (s1 > 0 && ch.j1World.y < s1 + FINGER_J1_SKIN_RADIUS[f] + 0.018) {
      ch.j1World.y = s1 + FINGER_J1_SKIN_RADIUS[f] + 0.018;
    }
  }

  // Pass 2: separate adjacent idle fingers from each other so adjacent idle capsules never collide
  for (let fi = 1; fi < 5; fi++) {
    const prevC = outChains[fi - 1];
    const curC = outChains[fi];
    if (prevC.isActive && curC.isActive) continue;
    const gap = (curC.tipWorld.x - prevC.tipWorld.x) * sign;
    const minGap = !prevC.isActive && !curC.isActive ? MIN_ADJ_TIP_GAP_X * 1.15 : MIN_ADJ_TIP_GAP_X;
    if (gap < minGap) {
      if (!curC.isActive) {
        const nextX = prevC.tipWorld.x + sign * minGap;
        const nextY = Math.max(curC.tipWorld.y, prevC.tipWorld.y + (!prevC.isActive ? 0.06 : 0.14));
        solveCorridorFingerAtWorld(specs, outChains, outPalm, quat, spreadX, invScaleX, sign, fi, nextX, nextY, curC.tipWorld.z, false, ACTIVE_MAX_SPLAY_RAD[curC.finger]);
      } else if (!prevC.isActive) {
        const nextX = curC.tipWorld.x - sign * minGap;
        const nextY = Math.max(prevC.tipWorld.y, curC.tipWorld.y + 0.14);
        solveCorridorFingerAtWorld(specs, outChains, outPalm, quat, spreadX, invScaleX, sign, fi - 1, nextX, nextY, prevC.tipWorld.z, false, ACTIVE_MAX_SPLAY_RAD[prevC.finger]);
      }
    }
  }

  return { spreadX, activeNotes };
}

function findPoseForBeatAndIds(
  poses: readonly PoseSegment[],
  beat: number,
  noteIds: readonly string[],
): PoseSegment | undefined {
  if (poses.length === 0) return undefined;
  let lo = 0;
  let hi = poses.length - 1;
  let best = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (poses[mid].beat <= beat + BEAT_EPS) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (noteIds.length > 0) {
    const pBest = poses[best];
    let bestHasAll = true;
    for (let k = 0; k < noteIds.length; k++) {
      const id = noteIds[k];
      let found = false;
      for (let j = 0; j < pBest.notes.length; j++) {
        if (pBest.notes[j].id === id) {
          found = true;
          break;
        }
      }
      if (!found) {
        bestHasAll = false;
        break;
      }
    }
    if (bestHasAll) return pBest;
    const targetId = noteIds[0];
    for (let i = best; i >= 0 && poses[i].beat >= beat - 8; i--) {
      const p = poses[i];
      for (let j = 0; j < p.notes.length; j++) {
        if (p.notes[j].id === targetId && Math.abs(p.notes[j].startBeat - p.beat) <= BEAT_EPS) {
          return p;
        }
      }
    }
  }
  return poses[best];
}

function isActiveNotesHazard(notes: readonly PlannedNote[], isRight: boolean): boolean {
  const nLen = notes.length;
  if (nLen === 0) return false;
  if (nLen === 1) {
    return midiIsBlack(notes[0].midi) === 1 && notes[0].finger === 1;
  }
  let hasWhite = false;
  let thumbOnBlack = false;
  let prevIsBlack = 0;
  for (let i = 0; i < nLen; i++) {
    const n = notes[i];
    const isB = midiIsBlack(n.midi);
    if (isB) {
      if (n.finger === 1) thumbOnBlack = true;
    } else {
      hasWhite = true;
    }
    if (i > 0) {
      const prev = notes[i - 1];
      if (isRight ? n.finger <= prev.finger : n.finger >= prev.finger) return true;
      const df = Math.abs(n.finger - prev.finger);
      const dm = n.midi - prev.midi;
      if ((df >= 2 && dm <= 1) || (df >= 3 && dm <= 3)) return true;
      if (dm <= 1 && isB !== prevIsBlack) return true;
    }
    prevIsBlack = isB;
  }
  const span = notes[nLen - 1].midi - notes[0].midi;
  if (thumbOnBlack && hasWhite && span <= 7) return true;
  return false;
}

function isHazardKnot(
  leftNotes: readonly PlannedNote[],
  rightNotes: readonly PlannedNote[],
): boolean {
  if (isActiveNotesHazard(leftNotes, false)) return true;
  if (isActiveNotesHazard(rightNotes, true)) return true;
  if (leftNotes.length > 0 && rightNotes.length > 0) {
    const lMin = leftNotes[0].midi;
    const lMax = leftNotes[leftNotes.length - 1].midi;
    const rMin = rightNotes[0].midi;
    const rMax = rightNotes[rightNotes.length - 1].midi;
    if (
      rMin - lMax <= 3 &&
      rMax >= lMin &&
      (rightNotes[0].finger >= 3 || leftNotes[leftNotes.length - 1].finger >= 3)
    ) {
      return true;
    }
  }
  return false;
}

function hasActionableIKDefect(
  defects: readonly IKDefectReport[],
  lp: PoseSegment | undefined,
  rp: PoseSegment | undefined,
): boolean {
  for (let i = 0; i < defects.length; i++) {
    if (isActionableIKDefect(defects[i], lp, rp)) return true;
  }
  return false;
}

function beatInWindows(beat: number, windows?: readonly [number, number][]): boolean {
  if (!windows || windows.length === 0) return true;
  for (let w = 0; w < windows.length; w++) {
    if (beat >= windows[w][0] - BEAT_EPS && beat <= windows[w][1] + BEAT_EPS) return true;
  }
  return false;
}

const _verifyPalmL: Vec3Like = { x: 0, y: 0, z: 0 };
const _verifyPalmR: Vec3Like = { x: 0, y: 0, z: 0 };
const _verifyRotL = { pitch: 0, yaw: 0, roll: 0 };
const _verifyRotR = { pitch: 0, yaw: 0, roll: 0 };

function verifyPlanIK(
  plan: TwoHandTrajectoryPlan,
  leftPoses: readonly PoseSegment[],
  rightPoses: readonly PoseSegment[],
  windows?: readonly [number, number][],
): IKDefectReport[] {
  const defects: IKDefectReport[] = [];
  const knots = plan.left.knots.length > 0 ? plan.left.knots : plan.right.knots;
  const palmL = _verifyPalmL;
  const palmR = _verifyPalmR;
  const rotL = _verifyRotL;
  const rotR = _verifyRotR;

  if (knots.length > 0) {
    let lastCheckedBeat = -Infinity;
    let lastLCnt = -1;
    let lastRCnt = -1;
    const seenPassing = new Set<string>();
    for (let ki = 0; ki < knots.length; ki++) {
      const k = knots[ki];
      if (!beatInWindows(k.beat, windows)) continue;
      const lCnt = k.left.activeNotes.length;
      const rCnt = k.right.activeNotes.length;
      if (lCnt === 0 && rCnt === 0) continue;
      if (k.beat - lastCheckedBeat < 0.08 && lCnt === lastLCnt && rCnt === lastRCnt) continue;
      if (!isHazardKnot(k.left.activeNotes, k.right.activeNotes)) continue;
      let passKey = '';
      if (lCnt + rCnt <= 8) {
        for (let i = 0; i < lCnt; i++) {
          const n = k.left.activeNotes[i];
          passKey += 'L' + n.midi + '@' + n.finger;
        }
        passKey += ':' + Math.round(k.left.preferredX * 10) + ',' + Math.round(k.left.preferredZ * 10) + '|';
        for (let i = 0; i < rCnt; i++) {
          const n = k.right.activeNotes[i];
          passKey += 'R' + n.midi + '@' + n.finger;
        }
        passKey += ':' + Math.round(k.right.preferredX * 10) + ',' + Math.round(k.right.preferredZ * 10);
        if (seenPassing.has(passKey)) continue;
      }
      lastCheckedBeat = k.beat;
      lastLCnt = lCnt;
      lastRCnt = rCnt;
      const lRes = solveWorldChainsFromCorridor('left', k.left, undefined, _verifyChainsL, palmL, rotL);
      const rRes = solveWorldChainsFromCorridor('right', k.right, undefined, _verifyChainsR, palmR, rotR);
      const res = verifyTwoHandPoseIK(
        k.beat,
        _verifyChainsL,
        _verifyChainsR,
        lRes.activeNotes,
        rRes.activeNotes,
        palmL,
        palmR,
        rotL,
        rotR,
        lRes.spreadX,
        rRes.spreadX,
      );
      if (res.defects.length === 0 && passKey) {
        seenPassing.add(passKey);
      } else {
        for (let d = 0; d < res.defects.length; d++) {
          defects.push(res.defects[d]);
        }
      }
    }
  } else {
    const beats: number[] = [];
    for (let i = 0; i < leftPoses.length; i++) beats.push(leftPoses[i].beat);
    for (let i = 0; i < rightPoses.length; i++) beats.push(rightPoses[i].beat);
    beats.sort((a, b) => a - b);
    let li = 0;
    let ri = 0;
    for (let bi = 0; bi < beats.length; bi++) {
      const beat = beats[bi];
      if (bi > 0 && Math.abs(beat - beats[bi - 1]) <= BEAT_EPS) continue;
      if (!beatInWindows(beat, windows)) continue;
      while (li + 1 < leftPoses.length && leftPoses[li + 1].beat <= beat + BEAT_EPS) li++;
      while (ri + 1 < rightPoses.length && rightPoses[ri + 1].beat <= beat + BEAT_EPS) ri++;
      const lp = leftPoses[li] && Math.abs(leftPoses[li].beat - beat) <= BEAT_EPS ? leftPoses[li] : undefined;
      const rp = rightPoses[ri] && Math.abs(rightPoses[ri].beat - beat) <= BEAT_EPS ? rightPoses[ri] : undefined;
      if (!isHazardKnot(lp?.notes ?? [], rp?.notes ?? [])) continue;
      const lRes = solveWorldChainsFromCorridor('left', undefined, lp, _verifyChainsL, palmL, rotL);
      const rRes = solveWorldChainsFromCorridor('right', undefined, rp, _verifyChainsR, palmR, rotR);
      const res = verifyTwoHandPoseIK(
        beat,
        _verifyChainsL,
        _verifyChainsR,
        lRes.activeNotes,
        rRes.activeNotes,
        palmL,
        palmR,
        rotL,
        rotR,
        lRes.spreadX,
        rRes.spreadX,
      );
      for (let d = 0; d < res.defects.length; d++) {
        defects.push(res.defects[d]);
      }
    }
  }
  return defects;
}

function mergeBeatWindows(defects: readonly IKDefectReport[]): [number, number][] {
  if (defects.length === 0) return [];
  const raw: [number, number][] = [];
  for (let i = 0; i < defects.length; i++) {
    const b = defects[i].beat;
    raw.push([Math.max(0, b - LOCAL_WINDOW_BEATS), b + LOCAL_WINDOW_BEATS]);
  }
  raw.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [raw[0]];
  for (let i = 1; i < raw.length; i++) {
    const last = merged[merged.length - 1];
    if (raw[i][0] <= last[1] + 1) {
      if (raw[i][1] > last[1]) last[1] = raw[i][1];
    } else {
      merged.push(raw[i]);
    }
  }
  return merged;
}

function recordDefectOverrides(
  defects: readonly IKDefectReport[],
  leftPoses: readonly PoseSegment[],
  rightPoses: readonly PoseSegment[],
  feedback: ClosedLoopIKFeedback,
): boolean {
  let added = false;
  const forbid = (noteId: string, finger: FingerNumber) => {
    let set = feedback.forbiddenAssignments.get(noteId);
    if (!set) {
      set = new Set<FingerNumber>();
      feedback.forbiddenAssignments.set(noteId, set);
    }
    if (!set.has(finger) && set.size < 2) {
      set.add(finger);
      added = true;
    } else if (!set.has(finger)) {
      penalize(noteId, finger, 900);
    }
  };
  const penalize = (noteId: string, finger: FingerNumber, amount: number) => {
    let map = feedback.penaltyOverrides.get(noteId);
    if (!map) {
      map = new Map<FingerNumber, number>();
      feedback.penaltyOverrides.set(noteId, map);
    }
    const prev = map.get(finger) ?? 0;
    if (amount > prev) {
      map.set(finger, amount);
      added = true;
    }
  };

  const noteRequiresWideAnchor = (
    poses: readonly PoseSegment[],
    noteId: string,
    hand: Hand,
    finger: FingerNumber,
  ): boolean => {
    if (finger !== 1 && finger !== 5) return false;
    for (let pi = 0; pi < poses.length; pi++) {
      const p = poses[pi];
      const nLen = p.notes.length;
      if (nLen < 2 || nLen >= 5) continue;
      const lo = p.notes[0];
      const hi = p.notes[nLen - 1];
      const anchor =
        finger === 1 ? (hand === 'right' ? lo : hi) : hand === 'right' ? hi : lo;
      if (anchor.id !== noteId) continue;
      const spanSt = hi.midi - lo.midi;
      if (spanSt >= 10) return true;
      const spanKeys =
        (getCachedKeySpecPure(hi.midi).x - getCachedKeySpecPure(lo.midi).x) * INV_WHITE_KEY_PITCH;
      if (finger === 1 ? spanKeys >= 5.0 : nLen >= 3 && (spanSt >= 8 || spanKeys >= 4.5)) {
        return true;
      }
    }
    return false;
  };

  const seenBlackSideOverrides = new Set<string>();
  for (let i = 0; i < defects.length; i++) {
    const d = defects[i];
    const poses = d.hand === 'left' ? leftPoses : rightPoses;
    const pose = findPoseForBeatAndIds(poses, d.beat, d.conflictingNoteIds);
    if (!pose) continue;

    const poseSpan =
      pose.notes.length >= 2
        ? pose.notes[pose.notes.length - 1].midi - pose.notes[0].midi
        : 0;
    if (d.defectKind === 'activeBlackKeySideClip' || d.defectKind === 'outOfBoundsZ') {
      for (let k = 0; k < d.conflictingNoteIds.length; k++) {
        const nid = d.conflictingNoteIds[k];
        const note = pose.notes.find((n) => n.id === nid);
        if (!note) continue;
        const isBlack = getCachedKeySpecPure(note.midi).isBlack;
        const isOuterWideAnchor =
          (pose.notes.length >= 3 && poseSpan >= 8 && (note.finger === 1 || note.finger === 5) && !isBlack) ||
          noteRequiresWideAnchor(poses, nid, d.hand, note.finger);
        if (!isOuterWideAnchor) {
          const sk = `${nid}:${note.finger}`;
          if (!seenBlackSideOverrides.has(sk)) {
            seenBlackSideOverrides.add(sk);
            const prevPen = feedback.penaltyOverrides.get(nid)?.get(note.finger) ?? 0;
            if (prevPen >= 240) forbid(nid, note.finger);
            else penalize(nid, note.finger, 520);
          }
        }
      }
      // If a black-key f=1 pulled the whole chord deep into black-key alleys, penalize f=1 on black keys in pose
      // unless that note anchors a wide chord where the thumb is required.
      for (let k = 0; k < pose.notes.length; k++) {
        const n = pose.notes[k];
        if (
          n.finger === 1 &&
          getCachedKeySpecPure(n.midi).isBlack &&
          !noteRequiresWideAnchor(poses, n.id, d.hand, 1)
        ) {
          const prevPen = feedback.penaltyOverrides.get(n.id)?.get(1) ?? 0;
          penalize(n.id, 1, prevPen >= 1400 ? 2600 : 1400);
        }
      }
    } else if (d.defectKind === 'activeFloat') {
      for (let k = 0; k < d.conflictingNoteIds.length; k++) {
        const nid = d.conflictingNoteIds[k];
        const note = pose.notes.find((n) => n.id === nid);
        if (note) penalize(nid, note.finger, 320);
      }
    } else if (
      d.defectKind === 'fingerCapsuleSelfIntersect' ||
      d.defectKind === 'tipLateralCrowding' ||
      d.defectKind === 'sameKeyMultiFinger' ||
      d.defectKind === 'thumbFingerIllegalCross' ||
      d.defectKind === 'nonThumbOrderInversion' ||
      d.defectKind === 'upcomingPrepCross'
    ) {
      const hardConflict =
        d.defectKind === 'sameKeyMultiFinger' ||
        d.defectKind === 'thumbFingerIllegalCross' ||
        d.defectKind === 'nonThumbOrderInversion' ||
        (d.defectKind === 'fingerCapsuleSelfIntersect' && d.conflictingNoteIds.length >= 2);
      if (hardConflict && d.conflictingNoteIds.length > 0) {
        let tightChordSecond = false;
        if (
          d.defectKind === 'fingerCapsuleSelfIntersect' &&
          pose.notes.length >= 4 &&
          poseSpan >= 10 &&
          d.conflictingNoteIds.length === 2
        ) {
          const nA = pose.notes.find((n) => n.id === d.conflictingNoteIds[0]);
          const nB = pose.notes.find((n) => n.id === d.conflictingNoteIds[1]);
          if (nA && nB && Math.abs(nA.midi - nB.midi) <= 2 && Math.abs(nA.finger - nB.finger) === 1) {
            tightChordSecond = true;
          }
        }
        for (let k = 0; k < d.conflictingNoteIds.length; k++) {
          const nid = d.conflictingNoteIds[k];
          const note = pose.notes.find((n) => n.id === nid);
          if (!note) continue;
          const isOuterWideAnchor =
            (pose.notes.length >= 3 && poseSpan >= 8 && (note.finger === 1 || note.finger === 5)) ||
            noteRequiresWideAnchor(poses, nid, d.hand, note.finger);
          if (!isOuterWideAnchor) {
            if (tightChordSecond) penalize(nid, note.finger, 180);
            else forbid(nid, note.finger);
          }
        }
        if (d.defectKind === 'nonThumbOrderInversion' && d.conflictingNoteIds.length < 2 && pose.notes.length >= 2) {
          for (let k = 0; k < pose.notes.length; k++) {
            const note = pose.notes[k];
            if (note.finger !== 1 && !d.conflictingNoteIds.includes(note.id)) {
              penalize(note.id, note.finger, 240);
            }
          }
        }
      } else if (d.conflictingNoteIds.length > 0) {
        for (let k = 0; k < d.conflictingNoteIds.length; k++) {
          const nid = d.conflictingNoteIds[k];
          const note = pose.notes.find((n) => n.id === nid);
          if (note) {
            if (
              d.defectKind === 'tipLateralCrowding' &&
              note.finger === 1 &&
              ((0x54a >> (note.midi % 12)) & 1) !== 0 &&
              !noteRequiresWideAnchor(poses, nid, d.hand, 1)
            ) {
              forbid(nid, 1);
            } else if (!noteRequiresWideAnchor(poses, nid, d.hand, note.finger)) {
              penalize(nid, note.finger, 240);
            }
          }
        }
      } else if (d.conflictingNoteIds.length === 0 && d.defectKind !== 'fingerCapsuleSelfIntersect' && d.defectKind !== 'tipLateralCrowding') {
        // Idle-active clash: nudge active notes in the pose to alternative fingers
        for (let k = 0; k < pose.notes.length; k++) {
          const n = pose.notes[k];
          if (d.conflictingFingers.includes(n.finger)) {
            penalize(n.id, n.finger, 260);
          } else if (d.defectKind === 'thumbFingerIllegalCross' && n.finger === 2) {
            forbid(n.id, 2);
          }
        }
      }
    } else if (d.defectKind === 'twoHandCollision') {
      const innerIdx = d.hand === 'right' ? 0 : pose.notes.length - 1;
      const innerNote = pose.notes[innerIdx];
      if (innerNote && innerNote.finger >= 2) {
        if (pose.notes.length === 1) {
          const prevPen = feedback.penaltyOverrides.get(innerNote.id)?.get(innerNote.finger) ?? 0;
          const pen =
            prevPen >= 1200
              ? 3200
              : prevPen >= 480
                ? 1400
                : d.severity > 0.045
                  ? 600
                  : 420;
          const innerIsBlack = midiIsBlack(innerNote.midi) !== 0;
          if (innerNote.finger === 2 && !innerIsBlack) {
            penalize(innerNote.id, 2, pen);
          }
          penalize(innerNote.id, 3, pen);
          penalize(innerNote.id, 4, pen);
          penalize(innerNote.id, 5, pen);
          // Prevent moving onto f=1 from creating a reversed leap across an adjacent >=5st jump:
          // steer to f=2 while nudging the adjacent leap partner toward f=1 (or f=2 on black keys within <10st).
          const pi = poses.indexOf(pose);
          const handSign = d.hand === 'right' ? 1 : -1;
          if (pi > 0) {
            const prevP = poses[pi - 1];
            if (pose.beat - prevP.beat <= 0.600001 && prevP.notes.length === 1) {
              const step = (innerNote.midi - prevP.notes[0].midi) * handSign;
              if (step >= 5) {
                penalize(innerNote.id, 1, pen);
                const prevMinF = (midiIsBlack(prevP.notes[0].midi) !== 0 && step < 10 ? 3 : 2) as FingerNumber;
                if (prevP.notes[0].finger >= prevMinF) {
                  for (let pf = prevMinF; pf <= 5; pf = (pf + 1) as FingerNumber) {
                    penalize(prevP.notes[0].id, pf, pen);
                  }
                }
              }
            }
          }
          if (pi + 1 < poses.length) {
            const nextP = poses[pi + 1];
            if (nextP.beat - pose.beat <= 0.600001 && nextP.notes.length === 1) {
              const stepN = (nextP.notes[0].midi - innerNote.midi) * handSign;
              if (stepN <= -5) {
                penalize(innerNote.id, 1, pen);
                const nextMinF = (midiIsBlack(nextP.notes[0].midi) !== 0 && -stepN < 10 ? 3 : 2) as FingerNumber;
                if (nextP.notes[0].finger >= nextMinF) {
                  for (let nf = nextMinF; nf <= 5; nf = (nf + 1) as FingerNumber) {
                    penalize(nextP.notes[0].id, nf, pen);
                  }
                }
              }
            }
          }
        } else if (innerNote.finger >= 3) {
          const prevPen = feedback.penaltyOverrides.get(innerNote.id)?.get(innerNote.finger) ?? 0;
          const pen =
            prevPen >= 1400
              ? 3200
              : prevPen >= 640
                ? 1500
                : d.severity > 0.10
                  ? 650
                  : 320;
          penalize(innerNote.id, innerNote.finger, pen);
        }
      }
    }
  }
  return added;
}

function reSolveLocalPhraseWindow(
  hand: Hand,
  poses: PoseSegment[],
  otherPoses: readonly PoseSegment[],
  winStart: number,
  winEnd: number,
  songLike: Pick<SongDefinition, 'id' | 'bpm' | 'pedalEvents'>,
  feedback: ClosedLoopIKFeedback,
): boolean {
  if (poses.length === 0) return false;
  let lo = 0;
  let hi = poses.length - 1;
  const startTarget = winStart - 2;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (poses[mid].beat < startTarget) lo = mid + 1;
    else hi = mid - 1;
  }
  lo = Math.max(0, lo - 1);
  let loPad = 0;
  while (lo > 0 && loPad < 16 && poses[lo].notes.some((n) => n.startBeat < poses[lo].beat - BEAT_EPS)) {
    lo--;
    loPad++;
  }
  hi = lo;
  while (hi + 1 < poses.length && poses[hi + 1].beat <= winEnd + 2) hi++;
  hi = Math.min(poses.length - 1, hi + 1);
  let hiPad = 0;
  while (hi + 1 < poses.length && hiPad < 16 && poses[hi + 1].notes.some((n) => n.startBeat < poses[hi + 1].beat - BEAT_EPS)) {
    hi++;
    hiPad++;
  }
  if (hi < lo) return false;

  const slice = poses.slice(lo, hi + 1);
  const prevFingers: FingerNumber[] = [];
  for (let i = 0; i < slice.length; i++) {
    const ns = slice[i].notes;
    for (let j = 0; j < ns.length; j++) prevFingers.push(ns[j].finger);
  }
  let localForbidden: Map<string, Set<FingerNumber>> | ReadonlyMap<string, ReadonlySet<FingerNumber>> =
    feedback.forbiddenAssignments;
  if (slice.length > 0) {
    const entryNotes = slice[0].notes;
    const entryBeat = slice[0].beat;
    let copiedForbidden: Map<string, Set<FingerNumber>> | null = null;
    for (let i = 0; i < entryNotes.length; i++) {
      const n = entryNotes[i];
      if (n.startBeat < entryBeat - BEAT_EPS && n.finger >= 1 && n.finger <= 5) {
        if (feedback.forbiddenAssignments.get(n.id)?.has(n.finger)) continue;
        if (!copiedForbidden) {
          copiedForbidden = new Map<string, Set<FingerNumber>>();
          feedback.forbiddenAssignments.forEach((set, id) => copiedForbidden!.set(id, new Set(set)));
        }
        let lockedSet = copiedForbidden.get(n.id);
        if (!lockedSet) {
          lockedSet = new Set<FingerNumber>();
          copiedForbidden.set(n.id, lockedSet);
        }
        for (let f = 1 as FingerNumber; f <= 5; f = (f + 1) as FingerNumber) {
          if (f !== n.finger) lockedSet.add(f);
        }
      }
    }
    if (copiedForbidden) localForbidden = copiedForbidden;
  }
  const otherWin = slicePosesByRange(otherPoses, Math.max(0, winStart - 6), winEnd + 6);
  const sign: 1 | -1 = hand === 'right' ? 1 : -1;
  planFingersForRig(
    { hand, sign, poses: slice },
    songLike,
    otherWin as HandPose[],
    {
      forbiddenAssignments: localForbidden,
      penaltyOverrides: feedback.penaltyOverrides,
      skipPreprocess: true,
    },
  );
  // Propagate solved fingers back into full pose stream for any held notes extending past hi without breaking order
  const solvedById = new Map<string, FingerNumber>();
  for (let i = 0; i < slice.length; i++) {
    for (let j = 0; j < slice[i].notes.length; j++) {
      const n = slice[i].notes[j];
      if (Math.abs(n.startBeat - slice[i].beat) < BEAT_EPS) {
        solvedById.set(n.id, n.finger);
      }
    }
  }
  for (let i = hi + 1; i < poses.length; i++) {
    const ns = poses[i].notes;
    let touched = false;
    for (let j = 0; j < ns.length; j++) {
      const f = solvedById.get(ns[j].id);
      if (f && ns[j].startBeat < poses[i].beat - BEAT_EPS) {
        const loOk = j === 0 || (sign === 1 ? f > ns[j - 1].finger : f < ns[j - 1].finger);
        const hiOk = j + 1 >= ns.length || (sign === 1 ? f < ns[j + 1].finger : f > ns[j + 1].finger);
        if (loOk && hiOk) {
          ns[j].finger = f;
        }
        touched = true;
      }
    }
    if (!touched) break;
  }
  let pIdx = 0;
  for (let i = 0; i < slice.length; i++) {
    const ns = slice[i].notes;
    for (let j = 0; j < ns.length; j++) {
      if (ns[j].finger !== prevFingers[pIdx++]) return true;
    }
  }
  return false;
}

function slicePosesByRange(
  poses: readonly PoseSegment[],
  startBeat: number,
  endBeat: number,
): PoseSegment[] {
  if (poses.length === 0) return [];
  const out: PoseSegment[] = [];
  let lo = 0;
  let hi = poses.length - 1;
  const firstStart = startBeat - BEAT_EPS;
  const lastEnd = endBeat + BEAT_EPS;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (poses[mid].beat < firstStart) lo = mid + 1;
    else hi = mid - 1;
  }
  for (let i = lo; i < poses.length; i++) {
    const p = poses[i];
    if (p.beat > lastEnd) break;
    if (p.beat >= firstStart) out.push(p);
  }
  return out;
}

function slicePosesByWindows(
  poses: readonly PoseSegment[],
  windows: readonly [number, number][],
): PoseSegment[] {
  if (windows.length === 0 || poses.length === 0) return [];
  const out: PoseSegment[] = [];
  let wi = 0;
  let lo = 0;
  let hi = poses.length - 1;
  const firstStart = windows[0][0] - BEAT_EPS;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (poses[mid].beat < firstStart) lo = mid + 1;
    else hi = mid - 1;
  }
  for (let i = lo; i < poses.length && wi < windows.length; i++) {
    const p = poses[i];
    while (wi < windows.length && p.beat > windows[wi][1] + BEAT_EPS) wi++;
    if (wi < windows.length && p.beat >= windows[wi][0] - BEAT_EPS) {
      out.push(p);
    }
  }
  return out;
}

function isActionableIKDefect(
  d: IKDefectReport,
  lp: PoseSegment | undefined,
  rp: PoseSegment | undefined,
): boolean {
  if (
    d.defectKind === 'sameKeyMultiFinger' ||
    d.defectKind === 'thumbFingerIllegalCross' ||
    d.defectKind === 'nonThumbOrderInversion' ||
    d.defectKind === 'upcomingPrepCross'
  ) {
    return true;
  }
  const pose = d.hand === 'left' ? lp : rp;
  if (d.defectKind === 'tipLateralCrowding' || d.defectKind === 'fingerCapsuleSelfIntersect') {
    const thresh = d.defectKind === 'tipLateralCrowding' ? 0 : 0.008;
    if (d.severity <= thresh || d.conflictingNoteIds.length < 2) return false;
    if (pose && pose.notes.length >= 5) {
      let mono = true;
      for (let i = 1; i < pose.notes.length; i++) {
        if (d.hand === 'right' ? pose.notes[i].finger <= pose.notes[i - 1].finger : pose.notes[i].finger >= pose.notes[i - 1].finger) {
          mono = false;
          break;
        }
      }
      if (mono) return false;
    }
    if (pose && d.conflictingNoteIds.length === 2) {
      const a = pose.notes.find((n) => n.id === d.conflictingNoteIds[0]);
      const b = pose.notes.find((n) => n.id === d.conflictingNoteIds[1]);
      if (a && b && Math.abs(a.midi - b.midi) === 1) {
        const adjNonThumb =
          Math.abs(a.finger - b.finger) === 1 && a.finger >= 2 && b.finger >= 2;
        if (adjNonThumb && d.severity <= 0.085) return false;
        if (
          d.severity <= 0.035 &&
          Math.min(a.startBeat, b.startBeat) < Math.max(a.startBeat, b.startBeat) - BEAT_EPS
        ) {
          return false;
        }
      }
    }
    return true;
  }
  if (d.defectKind === 'activeFloat') {
    return d.severity > 0.045;
  }
  if (d.defectKind === 'outOfBoundsZ') {
    if (pose && pose.notes.length >= 5) return false;
    return d.conflictingNoteIds.length > 0;
  }
  if (d.defectKind === 'activeBlackKeySideClip') {
    if (d.severity <= 0.012) return false;
    if (d.severity > 0.075 && d.conflictingNoteIds.length > 0) return true;
    if (
      pose &&
      pose.notes.length >= 2 &&
      pose.notes[pose.notes.length - 1].midi - pose.notes[0].midi <= 7 &&
      !pose.notes.some((n) => n.reassigned) &&
      !(pose.notes[0].startBeat < pose.beat - BEAT_EPS && pose.beat - pose.notes[0].startBeat <= 0.08) &&
      pose.notes.some((n) => n.finger === 1 && ((0x54a >> (n.midi % 12)) & 1) !== 0)
    ) {
      return true;
    }
    return false;
  }
  if (d.defectKind === 'twoHandCollision') {
    if (
      d.severity <= 0.015 ||
      !lp ||
      !rp ||
      !hasActiveNotesAtBeat(lp, d.beat) ||
      !hasActiveNotesAtBeat(rp, d.beat)
    ) {
      return false;
    }
    const pose2 = d.hand === 'left' ? lp : rp;
    const inner = d.hand === 'right' ? pose2.notes[0] : pose2.notes[pose2.notes.length - 1];
    if (!inner || inner.finger < 3) return false;
    const lMin = lp.notes[0]?.midi ?? 999;
    const lMax = lp.notes[lp.notes.length - 1]?.midi ?? -999;
    const rMin = rp.notes[0]?.midi ?? 999;
    const rMax = rp.notes[rp.notes.length - 1]?.midi ?? -999;
    const twoHandShallowCross =
      d.hand === 'right' &&
      pose2.notes.length === 1 &&
      rMax < lMin &&
      lMin - rMax <= 2 &&
      inner.finger >= 2;
    if (rMax < lMin && !twoHandShallowCross) return false;
    if (!twoHandShallowCross && rMin < lMax - 1 && (lMin <= rMin || pose2.notes.length === 1)) return false;
    return twoHandShallowCross || rMin - lMax <= 3;
  }
  return false;
}

function hasActiveNotesAtBeat(pose: PoseSegment, beat: number): boolean {
  for (let i = 0; i < pose.notes.length; i++) {
    if (pose.notes[i].release > beat + BEAT_EPS) return true;
  }
  return false;
}

function collectFailingHazardWindows(
  leftPoses: readonly PoseSegment[],
  rightPoses: readonly PoseSegment[],
  maxRawWindows = Infinity,
): [number, number][] {
  const raw: [number, number][] = [];
  const palmL = _verifyPalmL;
  const palmR = _verifyPalmR;
  const rotL = _verifyRotL;
  const rotR = _verifyRotR;
  const singleMemoL = new Map<number, boolean>();
  const singleMemoR = new Map<number, boolean>();
  const multiMemoL = new Map<string, boolean>();
  const multiMemoR = new Map<string, boolean>();
  let ri = 0;
  let lastBeatL = -Infinity;
  for (let li = 0; li < leftPoses.length; li++) {
    if (raw.length >= maxRawWindows) break;
    const lp = leftPoses[li];
    if (lp.beat <= lastBeatL + 4) continue;
    while (ri + 1 < rightPoses.length && rightPoses[ri + 1].beat <= lp.beat + BEAT_EPS) ri++;
    const rp =
      rightPoses[ri] &&
      rightPoses[ri].beat <= lp.beat + BEAT_EPS &&
      hasActiveNotesAtBeat(rightPoses[ri], lp.beat)
        ? rightPoses[ri]
        : undefined;
    const lHaz = isActiveNotesHazard(lp.notes, false);
    const twoHandNear =
      rp !== undefined &&
      rp.notes.length > 0 &&
      lp.notes.length > 0 &&
      rp.notes[0].midi - lp.notes[lp.notes.length - 1].midi <= 3 &&
      ((rp.notes[rp.notes.length - 1].midi >= lp.notes[0].midi &&
        ((rp.notes[0].finger >= 3 && !(rp.notes[0].midi < lp.notes[lp.notes.length - 1].midi - 1 && (lp.notes[0].midi <= rp.notes[0].midi || rp.notes.length === 1))) ||
          (lp.notes[lp.notes.length - 1].finger >= 3 && !(rp.notes[0].midi < lp.notes[lp.notes.length - 1].midi - 1 && (lp.notes[0].midi <= rp.notes[0].midi || lp.notes.length === 1))))) ||
        (rp.notes.length === 1 &&
          rp.notes[0].midi < lp.notes[0].midi &&
          lp.notes[0].midi - rp.notes[0].midi <= 2 &&
          rp.notes[0].finger >= 2));
    if (!lHaz && !twoHandNear) continue;
    let fails = false;
    if (!twoHandNear && lp.notes.length === 1) {
      const n0 = lp.notes[0];
      const memoKey =
        ((n0.midi & 127) << 20) |
        ((n0.finger & 7) << 17) |
        ((Math.round(lp.spread * 20) & 63) << 11) |
        ((Math.round((lp.blackShift + 1) * 20) & 63) << 5);
      const cached = singleMemoL.get(memoKey);
      if (cached !== undefined) {
        fails = cached;
      } else {
        const lRes = solveWorldChainsFromCorridor('left', undefined, lp, _verifyChainsL, palmL, rotL);
        const res = verifyTwoHandPoseIK(
          lp.beat,
          _verifyChainsL,
          _verifyChainsR,
          lRes.activeNotes,
          [],
          palmL,
          palmR,
          rotL,
          rotR,
          lRes.spreadX,
          1,
        );
        fails = hasActionableIKDefect(res.defects, lp, undefined);
        singleMemoL.set(memoKey, fails);
      }
    } else if (!twoHandNear) {
      let multiKey = Math.round(lp.x * 20) + ':' + Math.round(lp.spread * 20) + ':' + Math.round((lp.blackShift + 1) * 20);
      for (let k = 0; k < lp.notes.length; k++) {
        multiKey += ',' + lp.notes[k].midi + '@' + lp.notes[k].finger;
      }
      const cachedMulti = multiMemoL.get(multiKey);
      if (cachedMulti !== undefined) {
        fails = cachedMulti;
      } else {
        const lRes = solveWorldChainsFromCorridor('left', undefined, lp, _verifyChainsL, palmL, rotL);
        const res = verifyTwoHandPoseIK(
          lp.beat,
          _verifyChainsL,
          _verifyChainsR,
          lRes.activeNotes,
          [],
          palmL,
          palmR,
          rotL,
          rotR,
          lRes.spreadX,
          1,
        );
        fails = res.defects.length > 0 && hasActionableIKDefect(res.defects, lp, undefined);
        multiMemoL.set(multiKey, fails);
      }
    } else {
      const lRes = solveWorldChainsFromCorridor('left', undefined, lp, _verifyChainsL, palmL, rotL);
      const rRes = solveWorldChainsFromCorridor('right', undefined, rp, _verifyChainsR, palmR, rotR);
      const res = verifyTwoHandPoseIK(
        lp.beat,
        _verifyChainsL,
        _verifyChainsR,
        lRes.activeNotes,
        rRes.activeNotes,
        palmL,
        palmR,
        rotL,
        rotR,
        lRes.spreadX,
        rRes.spreadX,
      );
      fails = hasActionableIKDefect(res.defects, lp, rp);
    }
    if (fails) {
      lastBeatL = lp.beat;
      raw.push([Math.max(0, lp.beat - 3.0), lp.beat + 3.0]);
    }
  }
  let li = 0;
  let lastBeatR = -Infinity;
  for (let i = 0; i < rightPoses.length; i++) {
    if (raw.length >= maxRawWindows) break;
    const rp = rightPoses[i];
    if (rp.beat <= lastBeatR + 4) continue;
    while (li + 1 < leftPoses.length && leftPoses[li + 1].beat <= rp.beat + BEAT_EPS) li++;
    if (leftPoses[li] && Math.abs(leftPoses[li].beat - rp.beat) <= BEAT_EPS) continue;
    const lp =
      leftPoses[li] &&
      leftPoses[li].beat <= rp.beat + BEAT_EPS &&
      hasActiveNotesAtBeat(leftPoses[li], rp.beat)
        ? leftPoses[li]
        : undefined;
    const rHaz = isActiveNotesHazard(rp.notes, true);
    const twoHandNear =
      lp !== undefined &&
      lp.notes.length > 0 &&
      rp.notes.length > 0 &&
      rp.notes[0].midi - lp.notes[lp.notes.length - 1].midi <= 3 &&
      ((rp.notes[rp.notes.length - 1].midi >= lp.notes[0].midi &&
        ((rp.notes[0].finger >= 3 && !(rp.notes[0].midi < lp.notes[lp.notes.length - 1].midi - 1 && (lp.notes[0].midi <= rp.notes[0].midi || rp.notes.length === 1))) ||
          (lp.notes[lp.notes.length - 1].finger >= 3 && !(rp.notes[0].midi < lp.notes[lp.notes.length - 1].midi - 1 && (lp.notes[0].midi <= rp.notes[0].midi || lp.notes.length === 1))))) ||
        (rp.notes.length === 1 &&
          rp.notes[0].midi < lp.notes[0].midi &&
          lp.notes[0].midi - rp.notes[0].midi <= 2 &&
          rp.notes[0].finger >= 2));
    if (!rHaz && !twoHandNear) continue;
    let fails = false;
    if (!twoHandNear && rp.notes.length === 1) {
      const n0 = rp.notes[0];
      const memoKey =
        ((n0.midi & 127) << 20) |
        ((n0.finger & 7) << 17) |
        ((Math.round(rp.spread * 20) & 63) << 11) |
        ((Math.round((rp.blackShift + 1) * 20) & 63) << 5);
      const cached = singleMemoR.get(memoKey);
      if (cached !== undefined) {
        fails = cached;
      } else {
        const rRes = solveWorldChainsFromCorridor('right', undefined, rp, _verifyChainsR, palmR, rotR);
        const res = verifyTwoHandPoseIK(
          rp.beat,
          _verifyChainsL,
          _verifyChainsR,
          [],
          rRes.activeNotes,
          palmL,
          palmR,
          rotL,
          rotR,
          1,
          rRes.spreadX,
        );
        fails = hasActionableIKDefect(res.defects, undefined, rp);
        singleMemoR.set(memoKey, fails);
      }
    } else if (!twoHandNear) {
      let multiKey = Math.round(rp.x * 20) + ':' + Math.round(rp.spread * 20) + ':' + Math.round((rp.blackShift + 1) * 20);
      for (let k = 0; k < rp.notes.length; k++) {
        multiKey += ',' + rp.notes[k].midi + '@' + rp.notes[k].finger;
      }
      const cachedMulti = multiMemoR.get(multiKey);
      if (cachedMulti !== undefined) {
        fails = cachedMulti;
      } else {
        const rRes = solveWorldChainsFromCorridor('right', undefined, rp, _verifyChainsR, palmR, rotR);
        const res = verifyTwoHandPoseIK(
          rp.beat,
          _verifyChainsL,
          _verifyChainsR,
          [],
          rRes.activeNotes,
          palmL,
          palmR,
          rotL,
          rotR,
          1,
          rRes.spreadX,
        );
        fails = res.defects.length > 0 && hasActionableIKDefect(res.defects, undefined, rp);
        multiMemoR.set(multiKey, fails);
      }
    } else {
      const lRes = solveWorldChainsFromCorridor('left', undefined, lp, _verifyChainsL, palmL, rotL);
      const rRes = solveWorldChainsFromCorridor('right', undefined, rp, _verifyChainsR, palmR, rotR);
      const res = verifyTwoHandPoseIK(
        rp.beat,
        _verifyChainsL,
        _verifyChainsR,
        lRes.activeNotes,
        rRes.activeNotes,
        palmL,
        palmR,
        rotL,
        rotR,
        lRes.spreadX,
        rRes.spreadX,
      );
      fails = hasActionableIKDefect(res.defects, lp, rp);
    }
    if (fails) {
      lastBeatR = rp.beat;
      raw.push([Math.max(0, rp.beat - 3.0), rp.beat + 3.0]);
    }
  }
  if (raw.length === 0) return [];
  raw.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [raw[0]];
  for (let i = 1; i < raw.length; i++) {
    const last = merged[merged.length - 1];
    if (raw[i][0] <= last[1] + 1) {
      if (raw[i][1] > last[1]) last[1] = raw[i][1];
    } else {
      merged.push(raw[i]);
    }
  }
  return merged;
}

function shiftPosesForWindow(poses: readonly PoseSegment[], shift: number): PoseSegment[] {
  const out: PoseSegment[] = new Array(poses.length);
  for (let i = 0; i < poses.length; i++) {
    const p = poses[i];
    const ns: Contact[] = new Array(p.notes.length);
    for (let j = 0; j < p.notes.length; j++) {
      const n = p.notes[j];
      ns[j] = {
        ...n,
        startBeat: n.startBeat - shift,
        release: n.release - shift,
      };
    }
    out[i] = { ...p, beat: p.beat - shift, notes: ns };
  }
  return out;
}

export class FingeringEngine {
  public lastIKDefects: IKDefectReport[] = [];
  public lastResolveIterations = 0;
  private readonly localPlanner = new TrajectoryPlanner();

  public solveHand(problem: FingeringProblem): FingeringSolution {
    const sign: 1 | -1 = problem.hand === 'right' ? 1 : -1;
    let poses: HandPose[];
    if (problem.poses) {
      poses = problem.poses;
    } else {
      const built = buildTwoHandPosesForSong(problem.notes, problem.hand);
      poses = problem.hand === 'left' ? built.leftPoses : built.rightPoses;
    }
    const songLike: Pick<SongDefinition, 'id' | 'bpm' | 'pedalEvents'> = problem.song ?? {
      id: '',
      bpm: problem.bpm,
      pedalEvents: [],
    };
    planFingersForRig(
      { hand: problem.hand, sign, poses },
      songLike,
      problem.otherPoses,
      {
        forbiddenAssignments: problem.forbiddenAssignments,
        penaltyOverrides: problem.penaltyOverrides,
        skipPreprocess: false,
      },
    );
    const fingerById = new Map<string, FingerNumber>();
    for (let pi = 0; pi < poses.length; pi++) {
      const p = poses[pi];
      for (let ni = 0; ni < p.notes.length; ni++) {
        const n = p.notes[ni];
        if (Math.abs(n.startBeat - p.beat) < BEAT_EPS) {
          fingerById.set(n.id, n.finger);
        }
      }
    }
    const notes: PlannedNote[] = problem.notes.map((n) => {
      const f = fingerById.get(n.id);
      return f && f !== n.finger ? { ...n, finger: f } : n;
    });
    return { notes, poses, unnaturalFlags: 0 };
  }

  public solveTwoHands(
    leftNotes: PlannedNote[],
    rightNotes: PlannedNote[],
    bpm: number,
    feedback?: ClosedLoopIKFeedback | null,
    song?: Pick<SongDefinition, 'id' | 'bpm' | 'pedalEvents'>,
  ): { leftPoses: PoseSegment[]; rightPoses: PoseSegment[] } {
    const combined = [...leftNotes, ...rightNotes].sort((a, b) => a.startBeat - b.startBeat);
    const { leftPoses, rightPoses } = buildTwoHandPosesForSong(combined, 'both');
    const songLike = song ?? { id: '', bpm, pedalEvents: [] };
    const opts = feedback
      ? {
          forbiddenAssignments: feedback.forbiddenAssignments,
          penaltyOverrides: feedback.penaltyOverrides,
          skipPreprocess: false,
        }
      : EMPTY_PLAN_OPTIONS;
    planFingersForRig({ hand: 'left', sign: -1, poses: leftPoses }, songLike, rightPoses, opts);
    planFingersForRig({ hand: 'right', sign: 1, poses: rightPoses }, songLike, leftPoses, opts);
    if (song && hasConcertFingering(song)) {
      planHandOffs(leftPoses, rightPoses, -1);
      planHandOffs(rightPoses, leftPoses, 1);
    }
    return { leftPoses, rightPoses };
  }

  public solveTwoHandsWithIKFeedback(
    assignment: HandAssignmentResult,
    bpm: number,
    _totalBeats: number,
    _dynamics: readonly DynamicEvent[],
    buildTrajectory: (l: PoseSegment[], r: PoseSegment[]) => TwoHandTrajectoryPlan,
    song?: Pick<SongDefinition, 'id' | 'bpm' | 'pedalEvents'>,
  ): { leftPoses: PoseSegment[]; rightPoses: PoseSegment[]; plan: TwoHandTrajectoryPlan } {
    const { leftPoses, rightPoses } = this.solveTwoHands(
      assignment.leftNotes,
      assignment.rightNotes,
      bpm,
      null,
      song,
    );
    return this.runClosedLoopIKFeedback(leftPoses, rightPoses, bpm, buildTrajectory, song);
  }

  private runClosedLoopIKFeedback(
    leftPoses: PoseSegment[],
    rightPoses: PoseSegment[],
    bpm: number,
    buildTrajectory: (l: PoseSegment[], r: PoseSegment[]) => TwoHandTrajectoryPlan,
    song?: Pick<SongDefinition, 'id' | 'bpm' | 'pedalEvents'>,
  ): { leftPoses: PoseSegment[]; rightPoses: PoseSegment[]; plan: TwoHandTrajectoryPlan } {
    const songLike = song ?? { id: '', bpm, pedalEvents: [] };
    const feedback: ClosedLoopIKFeedback = {
      iteration: 0,
      defects: [],
      forbiddenAssignments: new Map(),
      penaltyOverrides: new Map(),
    };

    let plan = buildTrajectory(leftPoses, rightPoses);
    let activeWindows: [number, number][] | undefined;

    for (let iter = 0; iter < MAX_RESOLVE_ITERS; iter++) {
      feedback.iteration = iter;
      const defects = verifyPlanIK(plan, leftPoses, rightPoses, activeWindows);
      feedback.defects = defects;
      if (defects.length === 0 || iter + 1 >= MAX_RESOLVE_ITERS) {
        break;
      }
      const added = recordDefectOverrides(defects, leftPoses, rightPoses, feedback);
      if (!added) break;

      activeWindows = mergeBeatWindows(defects);
      for (let w = 0; w < activeWindows.length; w++) {
        const [ws, we] = activeWindows[w];
        reSolveLocalPhraseWindow('left', leftPoses, rightPoses, ws, we, songLike, feedback);
        reSolveLocalPhraseWindow('right', rightPoses, leftPoses, ws, we, songLike, feedback);
      }
      const lSlice = slicePosesByWindows(leftPoses, activeWindows);
      const rSlice = slicePosesByWindows(rightPoses, activeWindows);
      plan = buildTrajectory(lSlice, rSlice);
    }

    if (activeWindows && activeWindows.length > 0) {
      plan = buildTrajectory(leftPoses, rightPoses);
    }
    return { leftPoses, rightPoses, plan };
  }

  public solveForSong(
    song: SongDefinition,
    mode: VisualizerSettings['handMode'],
  ): { leftPoses: HandPose[]; rightPoses: HandPose[]; displaySong: SongDefinition } {
    const { leftPoses, rightPoses } = buildTwoHandPosesForSong(song.notes, mode);

    planFingersForRig({ hand: 'left', sign: -1, poses: leftPoses }, song, rightPoses, EMPTY_PLAN_OPTIONS);
    planFingersForRig({ hand: 'right', sign: 1, poses: rightPoses }, song, leftPoses, EMPTY_PLAN_OPTIONS);
    if (hasConcertFingering(song) && mode === 'both') {
      planHandOffs(leftPoses, rightPoses, -1);
      planHandOffs(rightPoses, leftPoses, 1);
    }

    const dynamics = song.dynamics ?? [];
    const localPlanner = this.localPlanner;

    const isConcert = hasConcertFingering(song);
    const totalPoses = leftPoses.length + rightPoses.length;
    if (totalPoses > 0 && !isConcert) {
      const songLike: Pick<SongDefinition, 'id' | 'bpm' | 'pedalEvents'> = song;
      const feedback: ClosedLoopIKFeedback = {
        iteration: 0,
        defects: [],
        forbiddenAssignments: new Map(),
        penaltyOverrides: new Map(),
      };
      // Pre-screen hazard poses in <1ms and run shifted TrajectoryPlanner + verifyPlanIK closed-loop on all failing ±8-beat windows.
      let evalWindows = collectFailingHazardWindows(leftPoses, rightPoses);
      this.lastIKDefects = [];
      this.lastResolveIterations = 0;
      for (let iter = 0; iter < MAX_RESOLVE_ITERS && evalWindows.length > 0; iter++) {
        this.lastResolveIterations = iter + 1;
        const iterDefects: IKDefectReport[] = [];
        for (let w = 0; w < evalWindows.length; w++) {
          const win: [number, number] = evalWindows[w];
          const trajStart =
            iter === 0
              ? win[0]
              : win[0] <= 0.5
                ? 0
                : Math.max(0, win[0] + LOCAL_WINDOW_BEATS - 2.5);
          const trajEnd =
            iter === 0
              ? win[1]
              : Math.max(trajStart + 4, win[1] - LOCAL_WINDOW_BEATS + 2.5);
          const lWin = slicePosesByRange(leftPoses, trajStart, trajEnd);
          const rWin = slicePosesByRange(rightPoses, trajStart, trajEnd);
          if (lWin.length === 0 && rWin.length === 0) continue;
          const shift = Math.max(0, trajStart - 1);
          const lShifted = shift > 0 ? shiftPosesForWindow(lWin, shift) : lWin;
          const rShifted = shift > 0 ? shiftPosesForWindow(rWin, shift) : rWin;
          const localEnd = Math.max(2, trajEnd - shift + 2);
          const localDyn =
            dynamics.length > 0 && shift > 0
              ? dynamics
                  .filter((d) => d.beat >= shift - 2 && d.beat <= trajEnd + 2)
                  .map((d) => ({ ...d, beat: d.beat - shift }))
              : dynamics;
          const plan = localPlanner.buildPlan(lShifted, rShifted, safeBpm(song.bpm), localEnd, localDyn);
          const localWin: [number, number][] = [[Math.max(0, trajStart - shift), trajEnd - shift]];
          const defects = verifyPlanIK(plan, lShifted, rShifted, localWin);
          for (let di = 0; di < defects.length; di++) {
            const d = defects[di];
            const lp = findPoseForBeatAndIds(lShifted, d.beat, d.hand === 'left' ? d.conflictingNoteIds : []);
            const rp = findPoseForBeatAndIds(rShifted, d.beat, d.hand === 'right' ? d.conflictingNoteIds : []);
            if (isActionableIKDefect(d, lp, rp)) {
              iterDefects.push({
                ...d,
                beat: d.beat + shift,
                beatWindow: [d.beatWindow[0] + shift, d.beatWindow[1] + shift],
              });
            }
          }
        }
        this.lastIKDefects = iterDefects;
        if (iterDefects.length === 0) break;
        const added = recordDefectOverrides(iterDefects, leftPoses, rightPoses, feedback);
        if (!added || iter + 1 >= MAX_RESOLVE_ITERS) {
          this.lastIKDefects = iterDefects;
          break;
        }
        let solveLeft = false;
        let solveRight = false;
        for (let di = 0; di < iterDefects.length; di++) {
          if (iterDefects[di].hand === 'left') solveLeft = true;
          else solveRight = true;
        }
        const mergedWindows = mergeBeatWindows(iterDefects);
        const nextWindows: [number, number][] = [];
        for (let w = 0; w < mergedWindows.length; w++) {
          const [ws, we] = mergedWindows[w];
          let changed = false;
          if (solveLeft && reSolveLocalPhraseWindow('left', leftPoses, rightPoses, ws, we, songLike, feedback)) {
            changed = true;
          }
          if (solveRight && reSolveLocalPhraseWindow('right', rightPoses, leftPoses, ws, we, songLike, feedback)) {
            changed = true;
          }
          if (changed) nextWindows.push([ws, we]);
        }
        if (nextWindows.length === 0) {
          this.lastIKDefects = iterDefects;
          break;
        }
        evalWindows = nextWindows;
      }
    }

    const displaySong = finalizeDisplaySongNotes(song, leftPoses, rightPoses);
    return { leftPoses, rightPoses, displaySong };
  }
}
