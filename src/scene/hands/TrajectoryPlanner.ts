import type { DynamicEvent, DynamicMarking, FingerNumber, Hand, NoteEvent } from '../../types/piano';
import {
  BLACK_KEY_DEPTH, BLACK_KEY_HEIGHT, KEY_BACK_Z, KEY_FRONT_Z, WHITE_KEY_PITCH, WHITE_KEY_TOP_Y,
} from '../../utils/musicTheory';
import {
  ACTIVE_TIP_Y_PAD, BLACK_KEY_FRONT_Z, BLACK_LIFT_SHIFT_MIN, BLACK_LIFT_SHIFT_SPAN, BLACK_LIFT_Y_FACTOR,
  BLACK_SHIFT_INNER_PAIR_Z, BLACK_SHIFT_THUMB_Z, BLACK_SHIFT_WIDE_Z, BLACK_SHIFT_Z, BOTH_IDLE_PALM_SEPARATION_X,
  CROSSING_LIFT_Y, CROSSING_LOWER_SHIFT_Z, CROSSING_UPPER_SHIFT_Z, DEFAULT_HAND_FINGER_SPECS, FINGER_SPREAD_X,
  HAND_SCALE, IDLE_YIELD_PALM_SEPARATION_X, KEY_MAX_X, KEY_MIN_X, MAX_COLLISION_YAW_RAD, MAX_PALM_SPREAD_X,
  MAX_PUSH_REACH_OFFSET_X, MIN_PALM_SEPARATION_X, PALM_BASE_PITCH, PALM_BASE_ROLL, PALM_BASE_Y_OFFSET,
  PALM_BASE_Z_OFFSET, PALM_CLEARANCE_MARGIN, PALM_FINGER_OFFSET_WEIGHT, PALM_MIN_Y_OFFSET, REACH_MAX, REACH_MIN,
  SIDE_CLIP_RZ, WHITE_STRIKE_Z_OFFSET, WIDE_ARCH_DROP_Y, WIDE_BLACK_SPAN_KEYS, WIDE_MID_PINKY_BIAS, WIDE_MID_TRIGGER_KEYS,
  WIDE_MID_W_MID, WIDE_MID_W_OLD, WIDE_SHIFT_Z, WIDE_SPAN_RANGE, WIDE_SPAN_START, WIDE_SPREAD_GAIN,
  getCachedKeySpecPure, isClearCrossedRest,
} from './handConstants';
import {
  checkBlackKeySideClip, clampNumber, computePalmUndersideDeficit, computePureSplayConeInterval, computeSafeActiveYMax, eulerYXZToQuat,
  evaluateTwoHand3DClearance, invertUnitQuat, lerpNumber, makeZeroHandChains, populateCorridorWorldChains, searchActiveYawCone,
  smoothstepNumber, solveCorridorFingerAtWorld, worldToLocalAligned,
} from './handIK';
import type {
  AxisBounds, FeasibleCorridorKnot, FingerBoneSpec, HandCorridorBox, HandPose, HandRig, PlannedNote,
  PoseSegment, SingleHandTrajectory, SplayConeBounds, SplayConeSearchResult, SplineChannel8,
  TrajectoryRegime, TrajectorySegment, TrajectoryState, TwoHandTrajectoryPlan,
} from './handTypes';

const BEAT_EPS = 1e-6;
const PAUSE_TAU_SEC = 0.012;
const PAUSE_SNAP_EPS = 1e-4;
const SUSTAIN_LOCK_MIN_SEC = 0.25;
const REATTACK_MAX_STEP_SEC = 0.45;
export const REATTACK_MAX_GAP_SEC = 0.35;
const IDLE_MIN_GAP_SEC = 0.52;
const IDLE_SETTLE_SEC = 0.25;
const IDLE_PREP_MAX_SEC = 0.20;
const END_TAIL_SEC = 1.5;

const MARKING_INTENSITY: Record<string, number> = {
  pppp: 0.04, ppp: 0.06, pp: 0.1, p: 0.25, mp: 0.45, mf: 0.62,
  f: 0.82, ff: 0.98, fff: 1.0, ffff: 1.0, fp: 0.72, sf: 0.9,
  sfp: 0.75, sfz: 0.92, fz: 0.9, rfz: 0.88,
};

const CONST_EMPTY_NOTES: readonly PlannedNote[] = [];
const CONST_EMPTY_X_BOUNDS: AxisBounds = [KEY_MIN_X - 0.6, KEY_MAX_X + 0.6];
const CONST_IDLE_TRANS_X_BOUNDS: AxisBounds = [KEY_MIN_X - 0.35, KEY_MAX_X + 0.35];
const CONST_EMPTY_Y_BOUNDS: AxisBounds = [WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, WHITE_KEY_TOP_Y + 1.25];
const CONST_EMPTY_Z_BOUNDS: AxisBounds = [KEY_BACK_Z + 0.85, KEY_FRONT_Z + 1.45];
const CONST_SPREAD_BOUNDS: AxisBounds = [1.0, MAX_PALM_SPREAD_X];
const CONST_YAW_BOUNDS: AxisBounds = [-MAX_COLLISION_YAW_RAD, MAX_COLLISION_YAW_RAD];
const CONST_PITCH_BOUNDS: AxisBounds = [-0.08, 0.08];
const CONST_ROLL_BOUNDS: AxisBounds = [-0.1, 0.1];
const ZERO_CHANNEL_CONST: SplineChannel8 = [0, 0, 0, 0, 0, 0, 0, 0];

function normalizeVel(v: number): number {
  if (!Number.isFinite(v)) return 0.65;
  return v > 1 ? clampNumber(v / 127, 0.05, 1) : clampNumber(v, 0.05, 1);
}

function mapDynIntensity(velocity: number): number {
  const x = clampNumber((normalizeVel(velocity) - 0.15) / 0.85, 0, 1);
  return 0.35 * x + 0.65 * x * x * (3 - 2 * x);
}

export function getThumbMinReachForNotes(notes: readonly NoteEvent[]): number {
  let minX = Infinity, maxX = -Infinity;
  let thumbX: number | null = null, indexX: number | null = null;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const x = getCachedKeySpecPure(n.midi).x;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (n.finger === 1) thumbX = x;
    else if (n.finger === 2) indexX = x;
  }
  const spanKeys = notes.length >= 2 ? (maxX - minX) / WHITE_KEY_PITCH : 0;
  let thumbMin = lerpNumber(-2.65, REACH_MIN[1], smoothstepNumber(spanKeys, 3.5, 5.5));
  if (thumbX !== null && indexX !== null) {
    const d12Keys = Math.abs(indexX - thumbX) / WHITE_KEY_PITCH;
    if (d12Keys > 2.25) thumbMin = Math.max(REACH_MIN[1], Math.min(thumbMin, -0.45 - d12Keys));
  }
  return thumbMin;
}

export function getMaxOutwardPushForNotes(
  rig: Pick<HandRig, 'sign' | 'targetPalmSpreadX'>,
  notes: readonly NoteEvent[],
  rawX: number,
  spanNotes?: readonly NoteEvent[],
): number {
  if (notes.length === 0) return MAX_PUSH_REACH_OFFSET_X;
  const unit = rig.targetPalmSpreadX * WHITE_KEY_PITCH;
  const thumbMin = getThumbMinReachForNotes(spanNotes ?? notes);
  let maxPush = MAX_PUSH_REACH_OFFSET_X;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const spec = getCachedKeySpecPure(n.midi);
    const minReach = n.finger === 1 ? (spec.isBlack ? Math.max(-2.65, thumbMin) : thumbMin) : REACH_MIN[n.finger];
    const allow = Math.max(0, rig.sign * spec.x - minReach * unit - rig.sign * rawX);
    if (allow < maxPush) maxPush = allow;
  }
  return maxPush;
}

export function getActiveSpanNotes(
  rig: Pick<HandRig, 'activeNotes' | 'poses' | 'poseIndex'>,
  isPlaying: boolean,
  currentBeat: number,
  effectiveBpm: number,
): readonly NoteEvent[] {
  if (!isPlaying || rig.activeNotes.length === 0) return rig.activeNotes;
  const upcoming = rig.poses?.[rig.poseIndex + 1];
  if (!upcoming || upcoming === rig.poses[rig.poseIndex] || upcoming.notes.length <= rig.activeNotes.length) {
    return rig.activeNotes;
  }
  const secToAttack = ((upcoming.beat - currentBeat) * 60) / Math.max(1, effectiveBpm);
  if (secToAttack < 0 || secToAttack > 0.16) return rig.activeNotes;
  return rig.activeNotes.some((an) => upcoming.notes.some((un) => un.id === an.id)) ? upcoming.notes : rig.activeNotes;
}

export function getMaxOutwardPushForRig(
  rig: Pick<HandRig, 'hasActive' | 'activeNotes' | 'poses' | 'poseIndex' | 'sign' | 'targetPalmSpreadX'>,
  rawX: number,
  isPlaying = false,
  currentBeat = 0,
  effectiveBpm = 120,
): number {
  if (!rig.hasActive || rig.activeNotes.length === 0) return MAX_PUSH_REACH_OFFSET_X;
  return getMaxOutwardPushForNotes(rig, rig.activeNotes, rawX, getActiveSpanNotes(rig, isPlaying, currentBeat, effectiveBpm));
}

// ---------------------------------------------------------------------------
// Internal metadata types & small shared geometry / search / group helpers
// ---------------------------------------------------------------------------

interface ReattackWindow { startBeat: number; endBeat: number; midi: number; finger: FingerNumber; expressGain: number; }
interface OnsetMarker {
  beat: number; endBeat: number; expressGain: number;
  hasActiveBlack: boolean; hasThumbWhite: boolean; hasInnerSemitonePair: boolean; isReattack: boolean;
}
interface PrepWindow { prepStartBeat: number; attackBeat: number; gapSec: number; expressGain: number; isReattack: boolean; }
interface HandIntervalMeta {
  startBeat: number; endBeat: number; regime: TrajectoryRegime;
  pose: HandPose | undefined; nextPose: HandPose | undefined; activeNotes: readonly PlannedNote[];
  holdGroupId: number; reattackGroupId: number; idleHoldGroupId: number;
  prepFromX: number; expressGain: number; parkX: number;
  isEndTailHold: boolean; isSubRelease: boolean; subAnchorX: number; subSpread: number;
}
interface HandPlanExtra { reattacks: ReattackWindow[]; onsets: OnsetMarker[]; preps: PrepWindow[]; hasPoses: boolean; finalEndBeat: number; }
interface PlanExtra { secPerBeat: number; left: HandPlanExtra; right: HandPlanExtra; twoHandCoupled: boolean; }

const planExtraCache = new WeakMap<TwoHandTrajectoryPlan, PlanExtra>();

const knotBox = (k: FeasibleCorridorKnot, side: Hand): HandCorridorBox => (side === 'left' ? k.left : k.right);
const otherKnotBox = (k: FeasibleCorridorKnot, side: Hand): HandCorridorBox => (side === 'left' ? k.right : k.left);
const expandBounds = (bounds: AxisBounds, v: number): AxisBounds =>
  v < bounds[0] || v > bounds[1] ? [Math.min(bounds[0], v), Math.max(bounds[1], v)] : bounds;

function includeXYZBounds(b: HandCorridorBox, x: number, y: number, z: number): void {
  b.x = expandBounds(b.x, x);
  b.y = expandBounds(b.y, y);
  b.z = expandBounds(b.z, z);
}

function getAxisBounds(b: HandCorridorBox, ch: number): AxisBounds {
  return ch === 0 ? b.x : ch === 1 ? b.y : ch === 2 ? b.z : ch === 3 ? b.spreadX : ch === 4 ? b.yaw : ch === 5 ? b.pitch : b.roll;
}

function forEachGroup(ids: Int32Array, len: number, fn: (start: number, end: number, id: number) => number | void): void {
  for (let k = 0; k < len; ) {
    const g = ids[k];
    if (g <= 0) { k++; continue; }
    let end = k;
    while (end + 1 < len && ids[end + 1] === g) end++;
    const nextEnd = fn(k, end, g);
    k = (typeof nextEnd === 'number' ? nextEnd : end) + 1;
  }
}

function findGroupRange(ids: Int32Array, len: number, idx: number): [number, number] {
  const g = ids[idx];
  let lo = idx, hi = idx;
  while (lo > 0 && ids[lo - 1] === g) lo--;
  while (hi + 1 < len && ids[hi + 1] === g) hi++;
  return [lo, hi];
}

function hasNoteId(notes: readonly PlannedNote[], id: string): boolean {
  for (let i = 0; i < notes.length; i++) if (notes[i].id === id) return true;
  return false;
}

function isNoteSubset(sub: readonly PlannedNote[], sup: readonly PlannedNote[], matchFinger = false): boolean {
  for (let i = 0; i < sub.length; i++) {
    const sn = sub[i];
    let found = false;
    for (let j = 0; j < sup.length; j++) {
      if (sup[j].id === sn.id && (!matchFinger || sup[j].finger === sn.finger)) { found = true; break; }
    }
    if (!found) return false;
  }
  return true;
}

function hasBlackNote(notes: readonly PlannedNote[]): boolean {
  for (let i = 0; i < notes.length; i++) if (getCachedKeySpecPure(notes[i].midi).isBlack) return true;
  return false;
}

function hasCrossoverNote(notes: readonly PlannedNote[]): boolean {
  for (let i = 0; i < notes.length; i++) if (notes[i].isCrossover) return true;
  return false;
}

function hasSameNoteIds(a: readonly PlannedNote[], b: readonly PlannedNote[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i].id !== b[i].id) return false;
  return true;
}

function hasInnerSemitonePairInNotes(notes: readonly PlannedNote[]): boolean {
  for (let a = 0; a < notes.length; a++) {
    const sA = getCachedKeySpecPure(notes[a].midi);
    for (let b = a + 1; b < notes.length; b++) {
      const sB = getCachedKeySpecPure(notes[b].midi);
      if (Math.abs(sB.x - sA.x) < 0.17 && sA.isBlack !== sB.isBlack && Math.abs(notes[b].finger - notes[a].finger) === 1) return true;
    }
  }
  return false;
}

function maxNotesRelease(notes: readonly PlannedNote[], fallback: number): number {
  let end = fallback;
  for (let i = 0; i < notes.length; i++) if (notes[i].release > end) end = notes[i].release;
  return end;
}

function computeNotesWeightedX(sign: 1 | -1, notes: readonly PlannedNote[]): number {
  let minKeyX = Infinity, maxKeyX = -Infinity, weightedPalmX = 0;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const kx = getCachedKeySpecPure(n.midi).x;
    if (kx < minKeyX) minKeyX = kx;
    if (kx > maxKeyX) maxKeyX = kx;
    weightedPalmX += kx - FINGER_SPREAD_X[n.finger] * sign * PALM_FINGER_OFFSET_WEIGHT;
  }
  if ((maxKeyX - minKeyX) / WHITE_KEY_PITCH > WIDE_MID_TRIGGER_KEYS && notes.length > 1) {
    const midpointX = 0.5 * (minKeyX + maxKeyX) + WIDE_MID_PINKY_BIAS * WHITE_KEY_PITCH * sign;
    weightedPalmX = weightedPalmX * WIDE_MID_W_OLD + midpointX * notes.length * WIDE_MID_W_MID;
  }
  return weightedPalmX / notes.length;
}

const computePoseWeightedX = (hand: Hand, pose: HandPose): number =>
  pose.notes.length === 0 ? pose.x : computeNotesWeightedX(hand === 'right' ? 1 : -1, pose.notes);

const poseJumpX = (hand: Hand, a: HandPose, b: HandPose): number =>
  Math.max(Math.abs(b.x - a.x), Math.abs(computePoseWeightedX(hand, b) - computePoseWeightedX(hand, a)));

function computeNotesExpressGain(notes: readonly PlannedNote[], dynamics: readonly DynamicEvent[], beat: number): number {
  if (notes.length === 0) return 0;
  let maxVel = 0;
  for (let i = 0; i < notes.length; i++) {
    const nv = normalizeVel(notes[i].velocity);
    if (nv > maxVel) maxVel = nv;
  }
  const noteInt = mapDynIntensity(maxVel);
  if (!dynamics.length) return noteInt;
  let mark: DynamicMarking | undefined;
  for (let i = 0; i < dynamics.length; i++) {
    if (dynamics[i].beat <= beat + BEAT_EPS) mark = dynamics[i].marking;
    else break;
  }
  const markVal = mark ? MARKING_INTENSITY[mark] : undefined;
  return typeof markVal === 'number' && Number.isFinite(markVal) ? 0.72 * noteInt + 0.28 * markVal : noteInt;
}

function binarySearchFirst<T>(arr: readonly T[], target: number, keyOf: (item: T) => number): number {
  let lo = 0, hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (keyOf(arr[mid]) <= target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
const keySegEnd = (s: TrajectorySegment) => s.endBeat;
const keyPrepAttack = (p: PrepWindow) => p.attackBeat;
const keyOnsetBeat = (o: OnsetMarker) => o.beat;
const keyIntervalStart = (iv: HandIntervalMeta) => iv.startBeat;
const keyPoseBeat = (p: HandPose) => p.beat;

function findSegmentAtBeat(segments: readonly TrajectorySegment[], beat: number): TrajectorySegment {
  let lo = 0, hi = segments.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (beat <= keySegEnd(segments[mid])) hi = mid;
    else lo = mid + 1;
  }
  return segments[lo];
}

function findIntervalAtBeatTop(intervals: readonly HandIntervalMeta[], beat: number): HandIntervalMeta | null {
  if (intervals.length === 0) return null;
  const idx = binarySearchFirst(intervals, beat + BEAT_EPS, keyIntervalStart) - 1;
  return intervals[Math.max(0, idx)];
}

// ---------------------------------------------------------------------------
// Zero-allocation scratch buffers for shared ./handIK corridor & 3D clearance
// ---------------------------------------------------------------------------

const scratchConeOut: SplayConeBounds = { loX: 0, hiX: 0 };
const scratchBoundsOut: SplayConeBounds = { loX: 0, hiX: 0 };
const scratchYawSearchOut: SplayConeSearchResult = { loX: 0, hiX: 0, spreadX: 1, yaw: 0 };
const scratchChainL = makeZeroHandChains();
const scratchChainR = makeZeroHandChains();
const scratchQuat = { x: 0, y: 0, z: 0, w: 1 };
const scratchInvQuat = { x: 0, y: 0, z: 0, w: 1 };
const scratchTargetLocal = { x: 0, y: 0, z: 0 };
const scratchLocalOut = { x: 0, y: 0, z: 0 };
const scratchTipWorld = { x: 0, y: 0, z: 0 };
const scratchCheckLPalm = { x: 0, y: 0, z: 0 };
const scratchCheckRPalm = { x: 0, y: 0, z: 0 };
const scratchCheckLEuler = { pitch: 0, yaw: 0, roll: 0 };
const scratchCheckREuler = { pitch: 0, yaw: 0, roll: 0 };

function evalPairClearance(L: HandCorridorBox, R: HandCorridorBox) {
  populateCorridorWorldChains('left', L, scratchChainL);
  populateCorridorWorldChains('right', R, scratchChainR);
  scratchCheckLPalm.x = L.preferredX; scratchCheckLPalm.y = L.preferredY; scratchCheckLPalm.z = L.preferredZ;
  scratchCheckRPalm.x = R.preferredX; scratchCheckRPalm.y = R.preferredY; scratchCheckRPalm.z = R.preferredZ;
  scratchCheckLEuler.pitch = L.preferredPitch; scratchCheckLEuler.yaw = L.preferredYaw; scratchCheckLEuler.roll = L.preferredRoll;
  scratchCheckREuler.pitch = R.preferredPitch; scratchCheckREuler.yaw = R.preferredYaw; scratchCheckREuler.roll = R.preferredRoll;
  return evaluateTwoHand3DClearance(
    scratchChainL, scratchChainR, scratchCheckLPalm, scratchCheckRPalm,
    scratchCheckLEuler, scratchCheckREuler, L.preferredSpreadX, R.preferredSpreadX,
  );
}

// ---------------------------------------------------------------------------
// Pose sanitization & per-hand interval partitioning
// ---------------------------------------------------------------------------

const scratchReattackOut = { isReattack: false, repeatedMidi: 0, nextFinger: 2 as FingerNumber, nextVelocity: 0.65 };

function isSameKeyReattackTransition(
  hand: Hand,
  pose: HandPose,
  activeEnd: number,
  nextPose: HandPose,
  secPerBeat: number,
): boolean {
  scratchReattackOut.isReattack = false;
  if (
    (nextPose.beat - pose.beat) * secPerBeat > Math.max(REATTACK_MAX_STEP_SEC, 0.52) ||
    (nextPose.beat - activeEnd) * secPerBeat > REATTACK_MAX_GAP_SEC ||
    pose.notes.length === 0 ||
    pose.notes.length !== nextPose.notes.length
  ) {
    return false;
  }
  const poseHasBlack = hasBlackNote(pose.notes);
  const nextHasBlack = hasBlackNote(nextPose.notes);
  const sameSet = nextPose.notes.every((mn) => pose.notes.some((pn) => pn.midi === mn.midi));
  if (!sameSet && !(Math.abs(nextPose.x - pose.x) <= WHITE_KEY_PITCH * 0.45 && poseHasBlack === nextHasBlack)) {
    return false;
  }
  for (let i = 0; i < pose.notes.length; i++) {
    const pn = pose.notes[i];
    if (pn.release >= nextPose.beat - BEAT_EPS) continue;
    for (let j = 0; j < nextPose.notes.length; j++) {
      const mn = nextPose.notes[j];
      if (mn.midi !== pn.midi || mn.id === pn.id) continue;
      if (mn.finger !== pn.finger) {
        if (Math.abs(mn.finger - pn.finger) > 2) continue;
        const zProbe = poseHasBlack || nextHasBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH * 0.52 + 0.92 : KEY_FRONT_Z + 0.46;
        const yProbe = WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET;
        const cA = computePureSplayConeInterval(hand, pose.notes, MAX_PALM_SPREAD_X, 0, zProbe, yProbe);
        const cB = computePureSplayConeInterval(hand, nextPose.notes, MAX_PALM_SPREAD_X, 0, zProbe, yProbe);
        if (Math.max(cA.loX, cB.loX) > Math.min(cA.hiX, cB.hiX)) continue;
      }
      scratchReattackOut.isReattack = true;
      scratchReattackOut.repeatedMidi = mn.midi;
      scratchReattackOut.nextFinger = mn.finger;
      scratchReattackOut.nextVelocity = mn.velocity;
      return true;
    }
  }
  return false;
}

function sanitizePoses(rawPoses: readonly PoseSegment[]): readonly HandPose[] {
  if (rawPoses.length === 0) return rawPoses;
  let sorted = true;
  let allValid = true;
  for (let i = 0; i < rawPoses.length; i++) {
    const p = rawPoses[i];
    if (i > 0 && p.beat < rawPoses[i - 1].beat - BEAT_EPS) sorted = false;
    if (p.notes.length === 0) {
      allValid = false;
    } else {
      for (let j = 0; j < p.notes.length; j++) {
        const n = p.notes[j];
        if (!(n.durationBeats > 0) || !(Number.isFinite(n.release) && n.release > n.startBeat) || n.finger < 1 || n.finger > 5) {
          allValid = false;
          break;
        }
      }
    }
    if (!allValid && !sorted) break;
  }
  if (sorted && allValid) return rawPoses as readonly HandPose[];
  const list = sorted ? rawPoses : rawPoses.slice().sort((a, b) => a.beat - b.beat);
  const out: HandPose[] = [];
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    const notes = p.notes.map((n) => {
      const dur = n.durationBeats > 0 ? n.durationBeats : 0.05;
      const rel = Number.isFinite(n.release) && n.release > n.startBeat ? n.release : n.startBeat + dur;
      const f = (n.finger >= 1 && n.finger <= 5 ? n.finger : 3) as FingerNumber;
      return n.finger === f && n.release === rel && n.durationBeats === dur ? n : { ...n, finger: f, durationBeats: dur, release: rel };
    });
    if (notes.length > 0) out.push({ ...p, notes });
  }
  return out;
}

const poseHasFreshOnsetVsPrev = (prevPose: HandPose | undefined, pose: HandPose): boolean =>
  !prevPose || pose.notes.some((n) => !hasNoteId(prevPose.notes, n.id));

function poseNeedsPreReleaseSplit(hand: Hand, pose: HandPose, nextPose: HandPose, hasActiveBlack: boolean): boolean {
  if (!poseHasFreshOnsetVsPrev(pose, nextPose)) return false;
  if (Math.abs(nextPose.x - pose.x) > 0.04) return true;
  if (Math.abs(computePoseWeightedX(hand, nextPose) - computePoseWeightedX(hand, pose)) > WHITE_KEY_PITCH * 0.8) return true;
  const curThumbBlack = pose.notes.some((pn) => pn.finger === 1 && getCachedKeySpecPure(pn.midi).isBlack);
  const nextBlack = hasBlackNote(nextPose.notes);
  const nextThumbBlack = nextPose.notes.some((nn) => nn.finger === 1 && getCachedKeySpecPure(nn.midi).isBlack);
  return nextBlack !== hasActiveBlack || nextThumbBlack !== curThumbBlack;
}

function buildHandIntervals(
  hand: Hand,
  rawPoses: readonly HandPose[],
  secPerBeat: number,
  songEndBeat: number,
  lastReleaseBeat: number,
  tailEndBeat: number,
  dynamics: readonly DynamicEvent[],
): { intervals: HandIntervalMeta[]; extra: HandPlanExtra } {
  const poses: HandPose[] = [];
  for (let i = 0; i < rawPoses.length; i++) {
    const p = rawPoses[i];
    if (i > 0 && i + 1 < rawPoses.length && poses.length > 0 && (rawPoses[i + 1].beat - p.beat) * secPerBeat < 0.012 && !poseHasFreshOnsetVsPrev(poses[poses.length - 1], p)) {
      continue;
    }
    poses.push(p);
  }

  const intervals: HandIntervalMeta[] = [];
  const reattacks: ReattackWindow[] = [];
  const onsets: OnsetMarker[] = [];
  const preps: PrepWindow[] = [];

  type IvOpts = Partial<Omit<HandIntervalMeta, 'startBeat' | 'endBeat' | 'regime'>>;
  const pushIv = (startBeat: number, endBeat: number, regime: TrajectoryRegime, opts?: IvOpts): void => {
    intervals.push({
      startBeat, endBeat, regime,
      pose: opts?.pose, nextPose: opts?.nextPose, activeNotes: opts?.activeNotes ?? CONST_EMPTY_NOTES,
      holdGroupId: opts?.holdGroupId ?? -1, reattackGroupId: opts?.reattackGroupId ?? -1, idleHoldGroupId: opts?.idleHoldGroupId ?? -1,
      prepFromX: opts?.prepFromX ?? NaN, expressGain: opts?.expressGain ?? 0, parkX: opts?.parkX ?? NaN,
      isEndTailHold: opts?.isEndTailHold ?? false, isSubRelease: opts?.isSubRelease ?? false,
      subAnchorX: opts?.subAnchorX ?? NaN, subSpread: opts?.subSpread ?? NaN,
    });
  };

  if (poses.length === 0) {
    pushIv(0, tailEndBeat, 'END_TAIL', { isEndTailHold: true });
    return { intervals, extra: { reattacks, onsets, preps, hasPoses: false, finalEndBeat: 0 } };
  }

  let finalEndBeat = 0, nextHoldGroup = 1, nextReattackGroup = 1, nextIdleHoldGroup = 1, activeReattackGroup = -1;

  const pushSustainWithPreSplit = (startBeat: number, endBeat: number, preTransSec: number, base: IvOpts): void => {
    const holdEndBeat = endBeat - preTransSec / secPerBeat;
    if (preTransSec > 0 && holdEndBeat > startBeat + BEAT_EPS && holdEndBeat < endBeat - BEAT_EPS) {
      pushIv(startBeat, holdEndBeat, 'SUSTAIN_LOCK', { ...base, holdGroupId: nextHoldGroup++ });
      pushIv(holdEndBeat, endBeat, 'ACTIVE_TRANSITION', base);
    } else {
      pushIv(startBeat, endBeat, 'SUSTAIN_LOCK', { ...base, holdGroupId: nextHoldGroup++ });
    }
  };

  if (poses[0].beat > BEAT_EPS) {
    const firstGapSec = poses[0].beat * secPerBeat;
    const firstGain = computeNotesExpressGain(poses[0].notes, dynamics, poses[0].beat);
    const useInitialIdle = firstGapSec > IDLE_MIN_GAP_SEC;
    const prepStart = useInitialIdle ? Math.max(0, poses[0].beat - Math.min(IDLE_PREP_MAX_SEC, firstGapSec * 0.55) / secPerBeat) : 0;
    if (useInitialIdle && prepStart > BEAT_EPS) {
      pushIv(0, prepStart, 'IDLE_PARK', { nextPose: poses[0], idleHoldGroupId: nextIdleHoldGroup++, parkX: poses[0].x || (hand === 'left' ? -1.4 : 0.55) });
    }
    pushIv(prepStart, poses[0].beat, 'ACTIVE_TRANSITION', { nextPose: poses[0], expressGain: firstGain });
    preps.push({ prepStartBeat: prepStart, attackBeat: poses[0].beat, gapSec: firstGapSec, expressGain: firstGain, isReattack: false });
  }

  for (let i = 0; i < poses.length; i++) {
    const pose = poses[i];
    const nextPose = i + 1 < poses.length ? poses[i + 1] : undefined;
    const nextBeat = nextPose ? nextPose.beat : Infinity;

    let activeEnd = Math.min(maxNotesRelease(pose.notes, pose.beat), nextBeat);
    if (activeEnd <= pose.beat + BEAT_EPS) activeEnd = Math.min(nextBeat, pose.beat + 0.05);

    const rawGapSec = nextPose ? Math.max(0, (nextPose.beat - activeEnd) * secPerBeat) : Infinity;
    const hasNextReattack = nextPose ? isSameKeyReattackTransition(hand, pose, activeEnd, nextPose, secPerBeat) : false;
    if (nextPose && !hasNextReattack && poseJumpX(hand, pose, nextPose) <= 0.025 && rawGapSec > 0 && rawGapSec < 0.048) {
      activeEnd = nextPose.beat;
    }

    const activeDurSec = (activeEnd - pose.beat) * secPerBeat;
    const expressGain = computeNotesExpressGain(pose.notes, dynamics, pose.beat);
    const hasActiveBlack = hasBlackNote(pose.notes);
    const hasThumbWhite = pose.notes.some((n) => n.finger === 1 && !getCachedKeySpecPure(n.midi).isBlack);
    const hasInnerSemitonePair = hasActiveBlack && hasInnerSemitonePairInNotes(pose.notes);

    if (hasNextReattack && activeReattackGroup < 0) activeReattackGroup = nextReattackGroup++;
    const curReattackGroup = activeReattackGroup;

    const prevPose = i > 0 ? poses[i - 1] : undefined;
    const prevNotes = prevPose?.notes;
    let anyHeld = false, hasFreshAttack = false;
    for (let j = 0; j < pose.notes.length; j++) {
      if (prevNotes && hasNoteId(prevNotes, pose.notes[j].id)) anyHeld = true;
      else hasFreshAttack = true;
    }
    if (hasFreshAttack) {
      const onsetGain = prevNotes && anyHeld
        ? computeNotesExpressGain(pose.notes.filter((n) => !hasNoteId(prevNotes, n.id)), dynamics, pose.beat)
        : expressGain;
      onsets.push({ beat: pose.beat, endBeat: activeEnd, expressGain: onsetGain, hasActiveBlack, hasThumbWhite, hasInnerSemitonePair, isReattack: curReattackGroup >= 0 });
    }

    const splitBeats: number[] = [];
    if (pose.notes.length > 1 && curReattackGroup < 0) {
      const minSub = 0.04 / secPerBeat;
      const minFinalSub = !nextPose ? 0.25 / secPerBeat : minSub;
      for (let j = 0; j < pose.notes.length; j++) {
        const r = pose.notes[j].release;
        if (r > pose.beat + minSub && r < activeEnd - minFinalSub && !splitBeats.some((b) => Math.abs(b - r) <= BEAT_EPS)) {
          splitBeats.push(r);
        }
      }
      if (splitBeats.length > 1) splitBeats.sort((a, b) => a - b);
    }

    if (splitBeats.length === 0) {
      const isSustain = activeDurSec >= SUSTAIN_LOCK_MIN_SEC && curReattackGroup < 0;
      const gapAfterActiveSec = nextPose ? Math.max(0, (nextPose.beat - activeEnd) * secPerBeat) : Infinity;
      const jumpKeysSplit = nextPose ? poseJumpX(hand, pose, nextPose) / WHITE_KEY_PITCH : 0;
      const nextStartsSoon = !!nextPose && (nextPose.beat <= activeEnd + BEAT_EPS || (gapAfterActiveSec < 0.045 && jumpKeysSplit > 2.2));

      let effHoldStart = pose.beat;
      if (isSustain && prevPose && activeDurSec >= SUSTAIN_LOCK_MIN_SEC + 0.06) {
        const prevGapSec = Math.max(0, (pose.beat - Math.min(maxNotesRelease(prevPose.notes, prevPose.beat), pose.beat)) * secPerBeat);
        const prevJumpX = poseJumpX(hand, prevPose, pose);
        const hasFingerSubst = !anyHeld || pose.notes.some((pn) => prevPose.notes.some((p) => p.midi === pn.midi && p.finger !== pn.finger));
        if (hasFingerSubst && prevGapSec < 0.035 && prevJumpX > WHITE_KEY_PITCH * 0.9) {
          const arrivalSec = Math.min(0.055, activeDurSec - SUSTAIN_LOCK_MIN_SEC, clampNumber((prevJumpX / WHITE_KEY_PITCH) * 0.022, 0.042, 0.055));
          if (arrivalSec >= 0.036) effHoldStart = pose.beat + arrivalSec / secPerBeat;
        }
      }

      const effDurSec = (activeEnd - effHoldStart) * secPerBeat;
      const baseOpts: IvOpts = { pose, nextPose, activeNotes: pose.notes, expressGain };
      if (effHoldStart > pose.beat + BEAT_EPS) pushIv(pose.beat, effHoldStart, 'ACTIVE_TRANSITION', baseOpts);

      if (isSustain && nextStartsSoon && effDurSec >= 0.30 && !hasNextReattack && nextPose && poseNeedsPreReleaseSplit(hand, pose, nextPose, hasActiveBlack)) {
        const neededPreSec = Math.max(0.045, clampNumber((1.25 * jumpKeysSplit) / 46, 0.058, 0.12) - gapAfterActiveSec);
        const preTransSec = Math.min(0.085, Math.max(0, effDurSec - SUSTAIN_LOCK_MIN_SEC), Math.max(neededPreSec, Math.min(0.082, effDurSec * 0.22)));
        pushSustainWithPreSplit(effHoldStart, activeEnd, preTransSec, baseOpts);
      } else {
        const reg: TrajectoryRegime = curReattackGroup >= 0 ? 'SAME_KEY_REATTACK' : isSustain ? 'SUSTAIN_LOCK' : 'ACTIVE_TRANSITION';
        pushIv(effHoldStart, activeEnd, reg, { ...baseOpts, holdGroupId: isSustain ? nextHoldGroup++ : -1, reattackGroupId: curReattackGroup });
      }
    } else {
      let curStart = pose.beat;
      for (let s = 0; s <= splitBeats.length; s++) {
        const curEnd = s < splitBeats.length ? splitBeats[s] : activeEnd;
        if (curEnd <= curStart + BEAT_EPS) continue;
        const subNotes = s === 0 ? pose.notes : pose.notes.filter((n) => n.release > curStart + BEAT_EPS);
        if (subNotes.length === 0) break;
        const subDurSec = (curEnd - curStart) * secPerBeat;
        const subSustain = subDurSec >= SUSTAIN_LOCK_MIN_SEC;
        const fullChord = subNotes.length === pose.notes.length;
        let subAnchorX = !fullChord ? pose.x : NaN;
        if (!fullChord && !subSustain && subDurSec < 0.14 && nextPose && nextPose.beat - curEnd <= 0.08 / secPerBeat && subNotes.some((sn) => hasNoteId(nextPose.notes, sn.id))) {
          subAnchorX = lerpNumber(pose.x, nextPose.x, 0.55);
        }
        const subOpts: IvOpts = {
          pose: fullChord ? pose : undefined, nextPose, activeNotes: subNotes,
          expressGain: fullChord ? expressGain : computeNotesExpressGain(subNotes, dynamics, curStart),
          isSubRelease: !fullChord, subAnchorX, subSpread: !fullChord && Number.isFinite(pose.spread) ? pose.spread : NaN,
        };
        const isLastSub = !(s < splitBeats.length && curEnd < activeEnd - BEAT_EPS);
        if (
          subSustain && subDurSec >= 0.32 && isLastSub && nextPose && !hasNextReattack &&
          nextPose.beat <= activeEnd + BEAT_EPS && poseNeedsPreReleaseSplit(hand, pose, nextPose, hasActiveBlack)
        ) {
          pushSustainWithPreSplit(curStart, curEnd, Math.min(0.085, Math.max(0.055, subDurSec * 0.2), Math.max(0, subDurSec - SUSTAIN_LOCK_MIN_SEC)), subOpts);
        } else {
          pushIv(curStart, curEnd, subSustain ? 'SUSTAIN_LOCK' : 'ACTIVE_TRANSITION', { ...subOpts, holdGroupId: subSustain ? nextHoldGroup++ : -1 });
        }
        curStart = curEnd;
      }
    }

    if (nextPose) {
      if (nextPose.beat > activeEnd + BEAT_EPS) {
        const gapBeats = nextPose.beat - activeEnd;
        const gapSec = gapBeats * secPerBeat;
        const nextGain = computeNotesExpressGain(nextPose.notes, dynamics, nextPose.beat);
        if (hasNextReattack) {
          const rGain = mapDynIntensity(scratchReattackOut.nextVelocity);
          reattacks.push({ startBeat: activeEnd, endBeat: nextPose.beat, midi: scratchReattackOut.repeatedMidi, finger: scratchReattackOut.nextFinger, expressGain: rGain });
          pushIv(activeEnd, nextPose.beat, 'SAME_KEY_REATTACK', { pose, nextPose, reattackGroupId: curReattackGroup, expressGain: rGain });
          preps.push({ prepStartBeat: activeEnd, attackBeat: nextPose.beat, gapSec, expressGain: nextGain, isReattack: true });
        } else {
          activeReattackGroup = -1;
          const leapKeysGap = poseJumpX(hand, pose, nextPose) / WHITE_KEY_PITCH;
          if (gapSec > IDLE_MIN_GAP_SEC && !(gapSec < 0.78 && leapKeysGap > 4.0)) {
            const prepCapSec = leapKeysGap > 4.5 ? clampNumber((1.25 * leapKeysGap) / 46, IDLE_PREP_MAX_SEC, 0.42) : IDLE_PREP_MAX_SEC;
            const prepBeats = Math.min(prepCapSec, 0.55 * gapSec) / secPerBeat;
            const settleEnd = activeEnd + Math.min(Math.min(IDLE_SETTLE_SEC, gapSec * 0.36) / secPerBeat, Math.max(1e-4, gapBeats - prepBeats - 1e-4));
            const prepStart = Math.max(settleEnd, nextPose.beat - prepBeats);
            pushIv(activeEnd, settleEnd, 'IDLE_PARK', { pose, nextPose });
            if (prepStart > settleEnd + BEAT_EPS) pushIv(settleEnd, prepStart, 'IDLE_PARK', { pose, nextPose, idleHoldGroupId: nextIdleHoldGroup++ });
            pushIv(prepStart, nextPose.beat, 'ACTIVE_TRANSITION', { pose, nextPose, expressGain: nextGain });
            preps.push({ prepStartBeat: prepStart, attackBeat: nextPose.beat, gapSec, expressGain: nextGain, isReattack: false });
          } else {
            pushIv(activeEnd, nextPose.beat, 'ACTIVE_TRANSITION', { pose, nextPose, expressGain: nextGain });
            preps.push({ prepStartBeat: activeEnd, attackBeat: nextPose.beat, gapSec, expressGain: nextGain, isReattack: false });
          }
        }
      } else if (!hasNextReattack) {
        activeReattackGroup = -1;
      }
    } else {
      activeReattackGroup = -1;
      finalEndBeat = activeEnd;
      if (pose.pedalRelaxed || (Math.max(activeEnd, lastReleaseBeat) - activeEnd) * secPerBeat > 1.2) {
        const settleEnd = Math.min(songEndBeat, activeEnd + IDLE_SETTLE_SEC / secPerBeat);
        if (settleEnd > activeEnd + BEAT_EPS) pushIv(activeEnd, settleEnd, 'IDLE_PARK', { pose });
        if (songEndBeat > settleEnd + BEAT_EPS) pushIv(settleEnd, songEndBeat, 'IDLE_PARK', { pose, idleHoldGroupId: nextIdleHoldGroup++ });
        if (tailEndBeat > songEndBeat + BEAT_EPS) pushIv(songEndBeat, tailEndBeat, 'END_TAIL', { pose });
      } else {
        const settleEnd = Math.min(tailEndBeat, activeEnd + Math.min(Math.max(END_TAIL_SEC / secPerBeat, tailEndBeat - activeEnd), END_TAIL_SEC / secPerBeat));
        if (settleEnd > activeEnd + BEAT_EPS) pushIv(activeEnd, settleEnd, 'END_TAIL', { pose });
        if (tailEndBeat > settleEnd + BEAT_EPS) pushIv(settleEnd, tailEndBeat, 'END_TAIL', { pose, isEndTailHold: true });
      }
    }
  }

  return { intervals, extra: { reattacks, onsets, preps, hasPoses: true, finalEndBeat } };
}

// ---------------------------------------------------------------------------
// Single-hand & two-hand corridor boxes
// ---------------------------------------------------------------------------

function computeActiveXBounds(sign: 1 | -1, activeNotes: readonly PlannedNote[], curSpread: number, out: SplayConeBounds): void {
  const unit = curSpread * WHITE_KEY_PITCH;
  const thumbMin = getThumbMinReachForNotes(activeNotes);
  let loSigned = -Infinity, hiSigned = Infinity;
  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i];
    const spec = getCachedKeySpecPure(n.midi);
    const minReach = n.finger === 1 ? (spec.isBlack ? Math.max(-2.65, thumbMin) : thumbMin) : REACH_MIN[n.finger];
    const kx = sign * spec.x;
    loSigned = Math.max(loSigned, kx - REACH_MAX[n.finger] * unit);
    hiSigned = Math.min(hiSigned, kx - minReach * unit);
  }
  out.loX = sign === 1 ? loSigned : -hiSigned;
  out.hiX = sign === 1 ? hiSigned : -loSigned;
}

function computeFingerMinPalmZ(
  fSpec: FingerBoneSpec, midi: number, f: FingerNumber, palmX: number, spreadX: number, clearAlley: boolean,
): number {
  const kSpec = getCachedKeySpecPure(midi);
  const totalScene = (fSpec.lengths[0] + fSpec.lengths[1] + fSpec.lengths[2]) * HAND_SCALE;
  const strikeY = (kSpec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) - 0.085 + ACTIVE_TIP_Y_PAD[f];
  const dx = (kSpec.x - (palmX + fSpec.j0Aligned.x * HAND_SCALE * spreadX)) / spreadX;
  const dyEst = strikeY - (WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET + fSpec.j0Aligned.y * HAND_SCALE);
  const minR = Math.max(fSpec.minReachable * HAND_SCALE, totalScene * (fSpec.isThumb ? 0.80 : 0.72));
  const pc = ((midi % 12) + 12) % 12;
  const thumbCanGoDeep = pc === 0 || pc === 4 || pc === 5 || pc === 11;
  const keyBackLim = kSpec.isBlack
    ? KEY_BACK_Z + 0.13
    : f === 1 && !thumbCanGoDeep ? BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.015
    : clearAlley ? BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[f] + 0.022
    : KEY_BACK_Z + 0.24;
  const minDz = Math.max(kSpec.isBlack ? 0.36 : 0.28, Math.sqrt(Math.max(0.04, minR * minR - (clearAlley ? dx * dx : 0) - dyEst * dyEst)));
  return keyBackLim - fSpec.j0Aligned.z * HAND_SCALE + minDz;
}

function estimatePosePrefZ(pose?: HandPose): number {
  const basePrefZ = KEY_FRONT_Z + PALM_BASE_Z_OFFSET;
  if (!pose || pose.notes.length === 0) return basePrefZ;
  let hasBlack = false, hasThumbBlack = false;
  for (let i = 0; i < pose.notes.length; i++) {
    if (getCachedKeySpecPure(pose.notes[i].midi).isBlack) {
      hasBlack = true;
      if (pose.notes[i].finger === 1) hasThumbBlack = true;
    }
  }
  return hasThumbBlack ? basePrefZ + BLACK_SHIFT_THUMB_Z - 0.10 : hasBlack ? basePrefZ - Math.abs(BLACK_SHIFT_Z) : basePrefZ;
}

function computeEmptyCorridorBox(hand: Hand, beat: number, iv: HandIntervalMeta, secPerBeat: number): HandCorridorBox {
  const sign: 1 | -1 = hand === 'right' ? 1 : -1;
  const isEndTail = iv.regime === 'END_TAIL';
  const isIdleHold = iv.idleHoldGroupId > 0;
  const s = smoothstepNumber(clampNumber((beat - iv.startBeat) / Math.max(1e-5, iv.endBeat - iv.startBeat), 0, 1), 0, 1);
  const defaultRestX = hand === 'left' ? -1.4 : 0.55;
  const baseNeutral = sign * BOTH_IDLE_PALM_SEPARATION_X * 0.5;
  const neutralTailX = iv.pose ? clampNumber(baseNeutral, iv.pose.x - WHITE_KEY_PITCH * 7.5, iv.pose.x + WHITE_KEY_PITCH * 7.5) : baseNeutral;

  let restX: number;
  let xBounds: AxisBounds = CONST_EMPTY_X_BOUNDS;
  if (isEndTail) {
    restX = !iv.isEndTailHold && iv.pose ? lerpNumber(iv.pose.x, neutralTailX, s) : neutralTailX;
  } else if (iv.regime === 'IDLE_PARK') {
    const parkTargetX = Number.isFinite(iv.parkX) ? iv.parkX : iv.pose?.x ?? iv.nextPose?.x ?? defaultRestX;
    const settleStartX = Number.isFinite(iv.prepFromX) ? iv.prepFromX : iv.pose?.x ?? parkTargetX;
    restX = !isIdleHold && iv.pose ? lerpNumber(settleStartX, parkTargetX, s) : parkTargetX;
  } else if (iv.regime === 'SAME_KEY_REATTACK') {
    const startX = Number.isFinite(iv.prepFromX) ? iv.prepFromX : iv.pose?.x ?? iv.nextPose?.x ?? defaultRestX;
    restX = lerpNumber(startX, iv.nextPose?.x ?? startX, s);
    xBounds = CONST_IDLE_TRANS_X_BOUNDS;
  } else if (iv.startBeat === 0 && !iv.pose) {
    restX = iv.nextPose?.x ?? defaultRestX;
  } else {
    const startX = Number.isFinite(iv.prepFromX) ? iv.prepFromX : iv.pose?.x ?? iv.nextPose?.x ?? defaultRestX;
    const targetX = iv.nextPose?.x ?? startX;
    restX = lerpNumber(startX, targetX, s);
    const maxDev = 40 * WHITE_KEY_PITCH * Math.min(Math.max(0, beat - iv.startBeat), Math.max(0, iv.endBeat - beat)) * secPerBeat + 0.02;
    const lo = clampNumber(Math.min(Math.max(Math.min(startX, targetX) - 0.10, restX - maxDev), restX), KEY_MIN_X - 0.35, KEY_MAX_X + 0.35);
    const hi = clampNumber(Math.max(Math.min(Math.max(startX, targetX) + 0.10, restX + maxDev), restX), KEY_MIN_X - 0.35, KEY_MAX_X + 0.35);
    xBounds = lo === KEY_MIN_X - 0.35 && hi === KEY_MAX_X + 0.35 ? CONST_IDLE_TRANS_X_BOUNDS : [lo, hi];
  }

  const clampedX = clampNumber(restX, KEY_MIN_X - 0.35, KEY_MAX_X + 0.35);
  const basePrefZ = KEY_FRONT_Z + PALM_BASE_Z_OFFSET;
  const prefZ =
    iv.regime === 'ACTIVE_TRANSITION' && !isEndTail && !isIdleHold ? lerpNumber(estimatePosePrefZ(iv.pose), estimatePosePrefZ(iv.nextPose), s)
    : ((isEndTail && !iv.isEndTailHold) || (iv.regime === 'IDLE_PARK' && !isIdleHold)) && iv.pose ? lerpNumber(estimatePosePrefZ(iv.pose), basePrefZ, s)
    : basePrefZ;

  return {
    x: xBounds, y: CONST_EMPTY_Y_BOUNDS, z: CONST_EMPTY_Z_BOUNDS,
    spreadX: CONST_SPREAD_BOUNDS, yaw: CONST_YAW_BOUNDS, pitch: CONST_PITCH_BOUNDS, roll: CONST_ROLL_BOUNDS,
    plannedX: clampedX, preferredX: clampedX, preferredY: WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET + 0.1, preferredZ: prefZ,
    preferredSpreadX: 1.0, preferredYaw: 0, preferredPitch: isEndTail ? 0 : PALM_BASE_PITCH + 0.02, preferredRoll: isEndTail ? 0 : -sign * PALM_BASE_ROLL,
    activeNotes: CONST_EMPTY_NOTES, regime: iv.regime, holdLock: isIdleHold || (isEndTail && !!iv.isEndTailHold),
  };
}

function computeActiveCorridorBox(hand: Hand, iv: HandIntervalMeta): HandCorridorBox {
  const sign: 1 | -1 = hand === 'right' ? 1 : -1;
  const activeNotes = iv.activeNotes;
  let minKeyX = Infinity, maxKeyX = -Infinity;
  let anyBlack = false, thumbBlack = false, pinkyBlack = false, thumbWhite = false;
  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i], spec = getCachedKeySpecPure(n.midi);
    if (spec.x < minKeyX) minKeyX = spec.x;
    if (spec.x > maxKeyX) maxKeyX = spec.x;
    if (spec.isBlack) { anyBlack = true; if (n.finger === 1) thumbBlack = true; if (n.finger === 5) pinkyBlack = true; }
    else if (n.finger === 1) thumbWhite = true;
  }

  const wideT = clampNumber(((maxKeyX - minKeyX) / WHITE_KEY_PITCH - WIDE_SPAN_START) / WIDE_SPAN_RANGE, 0, 1);
  let spreadX = clampNumber(iv.pose?.spread ?? (Number.isFinite(iv.subSpread) ? iv.subSpread : 1.0 + wideT * WIDE_SPREAD_GAIN), 1.0, MAX_PALM_SPREAD_X);
  const hasInnerSemitonePair = anyBlack && !thumbBlack && !pinkyBlack && hasInnerSemitonePairInNotes(activeNotes);

  computeActiveXBounds(sign, activeNotes, spreadX, scratchBoundsOut);
  let bLoX = scratchBoundsOut.loX, bHiX = scratchBoundsOut.hiX;
  if (bLoX > bHiX && spreadX < MAX_PALM_SPREAD_X) {
    computeActiveXBounds(sign, activeNotes, MAX_PALM_SPREAD_X, scratchBoundsOut);
    if (scratchBoundsOut.loX - scratchBoundsOut.hiX < bLoX - bHiX) { spreadX = MAX_PALM_SPREAD_X; bLoX = scratchBoundsOut.loX; bHiX = scratchBoundsOut.hiX; }
  }
  if (bLoX > bHiX) bLoX = bHiX = 0.5 * (bLoX + bHiX);

  const nominalX = Number.isFinite(iv.subAnchorX) ? iv.subAnchorX
    : iv.pose && Number.isFinite(iv.pose.x) && iv.pose.x !== 0 ? iv.pose.x
    : computeNotesWeightedX(sign, activeNotes);
  const preferredX = clampNumber(nominalX, bLoX, bHiX);

  const baseZ = KEY_FRONT_Z + PALM_BASE_Z_OFFSET;
  const blackShiftZ = thumbBlack ? BLACK_SHIFT_THUMB_Z
    : anyBlack ? (maxKeyX - minKeyX >= WHITE_KEY_PITCH * WIDE_BLACK_SPAN_KEYS ? BLACK_SHIFT_WIDE_Z : hasInnerSemitonePair ? BLACK_SHIFT_INNER_PAIR_Z : BLACK_SHIFT_Z)
    : 0;
  let preferredZ = baseZ - wideT * WIDE_SHIFT_Z + blackShiftZ;
  if (thumbBlack) preferredZ = Math.min(preferredZ, baseZ + BLACK_SHIFT_THUMB_Z);
  else if (anyBlack) preferredZ = Math.min(preferredZ, baseZ - Math.abs(blackShiftZ));
  else if (thumbWhite) preferredZ = Math.min(preferredZ, baseZ);

  const specs = DEFAULT_HAND_FINGER_SPECS[hand];
  let zMin = KEY_BACK_Z + 0.85, zMax = KEY_FRONT_Z + 1.38;
  const floorY = WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET;
  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i], f = n.finger, fSpec = specs[f], kSpec = getCachedKeySpecPure(n.midi);
    const totalScene = (fSpec.lengths[0] + fSpec.lengths[1] + fSpec.lengths[2]) * HAND_SCALE;
    const strikeY = (kSpec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) - 0.085 + ACTIVE_TIP_Y_PAD[f];
    const dx = (kSpec.x - (preferredX + fSpec.j0Aligned.x * HAND_SCALE * spreadX)) / spreadX;
    const dyEst = strikeY - (WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET + fSpec.j0Aligned.y * HAND_SCALE);
    const maxR = totalScene * 0.975;
    const keyFrontLim = kSpec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.065 : KEY_FRONT_Z - 0.055;
    zMax = Math.min(zMax, keyFrontLim - fSpec.j0Aligned.z * HAND_SCALE + Math.sqrt(Math.max(0.04, maxR * maxR - dx * dx - dyEst * dyEst)));
    const pc = ((n.midi % 12) + 12) % 12;
    const clearAlley = !anyBlack && !kSpec.isBlack && (pc === 2 || pc === 7 || pc === 9) && f >= 2 && f <= 4;
    zMin = Math.max(zMin, computeFingerMinPalmZ(fSpec, n.midi, f, preferredX, spreadX, clearAlley));
  }
  if (zMin > zMax) zMin = zMax = thumbWhite && !thumbBlack ? lerpNumber(zMin, zMax, 0.35) : 0.5 * (zMin + zMax);
  preferredZ = clampNumber(preferredZ, zMin, zMax);

  let yMax = computeSafeActiveYMax(hand, activeNotes, preferredX, preferredZ, spreadX, 0);
  const blackLiftY = anyBlack
    ? clampNumber((Math.max(0, baseZ - preferredZ) - BLACK_LIFT_SHIFT_MIN) / BLACK_LIFT_SHIFT_SPAN, 0, 1) * BLACK_KEY_HEIGHT * BLACK_LIFT_Y_FACTOR
    : 0;
  let preferredY = WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET - wideT * WIDE_ARCH_DROP_Y + blackLiftY;

  const prefPitch = PALM_BASE_PITCH, prefRoll = -sign * PALM_BASE_ROLL;
  const basePrefY = Math.min(preferredY, yMax);
  let undersideDef = 0;
  if (anyBlack || basePrefY < WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET - 0.015) {
    eulerYXZToQuat(prefPitch, 0, prefRoll, scratchQuat);
    scratchTargetLocal.x = preferredX; scratchTargetLocal.y = basePrefY; scratchTargetLocal.z = preferredZ;
    undersideDef = computePalmUndersideDeficit(sign, scratchQuat, scratchTargetLocal, spreadX, PALM_CLEARANCE_MARGIN * (anyBlack ? 0.82 : 0.65));
  }
  const yMin = Math.max(floorY, basePrefY + undersideDef);
  preferredY = clampNumber(basePrefY + undersideDef, yMin, Math.max(yMin, yMax));

  searchActiveYawCone(hand, activeNotes, spreadX, preferredZ, preferredY, scratchYawSearchOut);
  const coneLo = scratchYawSearchOut.loX, coneHi = scratchYawSearchOut.hiX;
  spreadX = scratchYawSearchOut.spreadX;
  const prefYaw = scratchYawSearchOut.yaw;
  let finLoX = bLoX, finHiX = bHiX;
  if (coneLo <= coneHi) {
    const iLo = Math.max(finLoX, coneLo), iHi = Math.min(finHiX, coneHi);
    finLoX = iLo <= iHi ? iLo : coneLo;
    finHiX = iLo <= iHi ? iHi : coneHi;
  } else {
    finLoX = finHiX = 0.5 * (coneLo + coneHi);
  }
  const finalPrefX = clampNumber(preferredX, finLoX, finHiX);
  const finalYMax = computeSafeActiveYMax(hand, activeNotes, finalPrefX, preferredZ, spreadX, prefYaw);
  const clampedYMin = Math.max(floorY, Math.min(yMin, finalYMax));
  yMax = Math.max(clampedYMin, finalYMax);
  preferredY = clampNumber(preferredY, clampedYMin, yMax);

  return {
    x: [finLoX, finHiX], y: [clampedYMin, yMax], z: [zMin, zMax],
    spreadX: CONST_SPREAD_BOUNDS, yaw: expandBounds(CONST_YAW_BOUNDS, prefYaw),
    pitch: CONST_PITCH_BOUNDS, roll: CONST_ROLL_BOUNDS,
    plannedX: finalPrefX, preferredX: finalPrefX, preferredY, preferredZ,
    preferredSpreadX: spreadX, preferredYaw: prefYaw, preferredPitch: prefPitch, preferredRoll: prefRoll,
    activeNotes, regime: iv.regime, holdLock: iv.holdGroupId > 0 || iv.reattackGroupId > 0,
  };
}

const computeSingleHandCorridorBox = (hand: Hand, beat: number, iv: HandIntervalMeta, secPerBeat = 0.5): HandCorridorBox =>
  iv.activeNotes.length === 0 ? computeEmptyCorridorBox(hand, beat, iv, secPerBeat) : computeActiveCorridorBox(hand, iv);

function measureHandCorridorFootprint(box: HandCorridorBox, isLeft: boolean) {
  const act = box.activeNotes.length > 0, inward = isLeft ? 1 : -1;
  let meanX = box.preferredX, innerX = box.preferredX + inward * (act ? 0.8 : 0.74) * box.preferredSpreadX, extKeyX = box.preferredX, hasCross = false;
  if (act) {
    let sum = 0, ext = isLeft ? -Infinity : Infinity;
    for (let i = 0; i < box.activeNotes.length; i++) {
      const n = box.activeNotes[i], kx = getCachedKeySpecPure(n.midi).x;
      if (n.isCrossover) hasCross = true;
      sum += kx;
      if (isLeft ? kx > ext : kx < ext) ext = kx;
      const edge = kx + inward * 0.14;
      if (isLeft ? edge > innerX : edge < innerX) innerX = edge;
    }
    meanX = sum / box.activeNotes.length;
    extKeyX = ext;
  }
  return { act, meanX, innerX, extKeyX, hasCross };
}

function projectTwoHandCorridorKnot(L: HandCorridorBox, R: HandCorridorBox): void {
  const lf = measureHandCorridorFootprint(L, true), rf = measureHandCorridorFootprint(R, false);
  const lAct = lf.act, rAct = rf.act;
  // Preserve a safe crossed rest. Projecting to the usual side here can
  // undo the parking choice and force two extra crossings in a single rest.
  if ((!lAct || !rAct) && isClearCrossedRest(L.preferredX - R.preferredX, L.preferredSpreadX, R.preferredSpreadX)) return;

  if (lAct && rAct && (lf.meanX > rf.meanX + 0.08 || ((lf.hasCross || rf.hasCross) && lf.meanX > rf.meanX - 0.05))) {
    const upper = rf.hasCross && !lf.hasCross ? R : L, lower = upper === L ? R : L;
    const upperCapY = Math.min(upper.y[1], WHITE_KEY_TOP_Y + 1.15);
    upper.preferredY = clampNumber(Math.max(upper.preferredY + CROSSING_LIFT_Y + 0.08, lower.preferredY + 0.38), upper.y[0], upperCapY);
    upper.preferredZ = clampNumber(upper.preferredZ + CROSSING_UPPER_SHIFT_Z, upper.z[0], upper.z[1]);
    lower.preferredZ = clampNumber(lower.preferredZ + CROSSING_LOWER_SHIFT_Z, lower.z[0], lower.z[1]);
    upper.preferredYaw = lower.preferredYaw = 0;
    for (let iter = 0; iter < 5; iter++) {
      const hit = evalPairClearance(L, R);
      if (hit.worstPen <= 0.003) break;
      const step = Math.min(0.22, hit.worstPen + 0.04);
      upper.preferredY = clampNumber(upper.preferredY + step * 0.8, upper.y[0], upperCapY);
      upper.preferredZ = clampNumber(upper.preferredZ - step * 0.65, upper.z[0], upper.z[1]);
      if (!lower.holdLock) {
        lower.preferredZ = clampNumber(lower.preferredZ + step * 0.65, lower.z[0], lower.z[1]);
        lower.preferredY = clampNumber(lower.preferredY - step * 0.35, lower.y[0], lower.y[1]);
      }
      if (!L.holdLock) L.preferredX = clampNumber(L.preferredX + step * 0.45, L.x[0], L.x[1]);
      if (!R.holdLock) R.preferredX = clampNumber(R.preferredX - step * 0.45, R.x[0], R.x[1]);
    }
    return;
  }

  if (lAct !== rAct) {
    const empty = lAct ? R : L, active = lAct ? L : R;
    if (empty.regime === 'ACTIVE_TRANSITION' && (lAct ? empty.preferredX < active.preferredX - 0.05 : empty.preferredX > active.preferredX + 0.05)) {
      const liftedY = Math.max(empty.preferredY, active.preferredY + CROSSING_LIFT_Y + 0.28);
      empty.y = expandBounds(empty.y, liftedY);
      empty.preferredY = liftedY;
      empty.preferredZ = clampNumber(empty.preferredZ + CROSSING_UPPER_SHIFT_Z, empty.z[0], empty.z[1]);
      empty.preferredYaw = 0;
      return;
    }
  }

  const lIdleOrTail = !lAct && (L.regime === 'IDLE_PARK' || L.regime === 'END_TAIL');
  const rIdleOrTail = !rAct && (R.regime === 'IDLE_PARK' || R.regime === 'END_TAIL');
  const singleIdle = (lAct && rIdleOrTail) || (!lAct && rAct && lIdleOrTail);
  const bothIdle = lIdleOrTail && rIdleOrTail;
  const minSepX = singleIdle ? IDLE_YIELD_PALM_SEPARATION_X : bothIdle ? BOTH_IDLE_PALM_SEPARATION_X : MIN_PALM_SEPARATION_X;
  const gap = R.preferredX - L.preferredX;
  const deficit = Math.max(minSepX - gap, lf.innerX - rf.innerX + (singleIdle ? 0.36 : bothIdle ? 0.32 : gap < WHITE_KEY_PITCH * 6.0 ? 0.36 : 0.28));

  let lExtKeyX = lf.extKeyX, rExtKeyX = rf.extKeyX;
  if (deficit > 0) {
    const roomL = Math.max(0, L.preferredX - L.x[0]), roomR = Math.max(0, R.x[1] - R.preferredX);
    let pushL = 0, pushR = 0;
    if ((singleIdle && !lAct) || (!singleIdle && R.holdLock && !L.holdLock)) {
      pushL = Math.min(deficit, roomL); pushR = Math.min(Math.max(0, deficit - pushL), roomR);
    } else if ((singleIdle && lAct) || (!singleIdle && L.holdLock && !R.holdLock)) {
      pushR = Math.min(deficit, roomR); pushL = Math.min(Math.max(0, deficit - pushR), roomL);
    } else if (roomL + roomR > 1e-6) {
      pushL = Math.min(roomL, deficit * (roomL / (roomL + roomR)));
      pushR = Math.min(roomR, deficit - pushL);
      const rem = deficit - pushL - pushR;
      if (rem > 0) {
        if (roomL - pushL > 1e-6) pushL += Math.min(roomL - pushL, rem);
        else if (roomR - pushR > 1e-6) pushR += Math.min(roomR - pushR, rem);
      }
    }
    L.preferredX = clampNumber(L.preferredX - pushL, L.x[0], L.x[1]);
    R.preferredX = clampNumber(R.preferredX + pushR, R.x[0], R.x[1]);
    if (lAct) {
      lExtKeyX = Math.max(lExtKeyX, L.preferredX);
      if (pushL > 1e-4) L.preferredYaw = clampNumber(-(pushL / (WHITE_KEY_PITCH * 2.2)) * 0.24, -MAX_COLLISION_YAW_RAD, MAX_COLLISION_YAW_RAD);
    }
    if (rAct) {
      rExtKeyX = Math.min(rExtKeyX, R.preferredX);
      if (pushR > 1e-4) R.preferredYaw = clampNumber((pushR / (WHITE_KEY_PITCH * 2.2)) * 0.24, -MAX_COLLISION_YAW_RAD, MAX_COLLISION_YAW_RAD);
    }
  }

  if (R.preferredX - L.preferredX < 1.50 || rExtKeyX - lExtKeyX < 0.30) {
    const bothLocked = L.holdLock && R.holdLock;
    const fixedUpper: HandCorridorBox | null =
      !lAct && rAct ? L : !rAct && lAct ? R : !lAct && !rAct ? null
      : L.holdLock && !R.holdLock ? R : R.holdLock && !L.holdLock ? L
      : Math.abs((L.y[1] - L.preferredY) - (R.y[1] - R.preferredY)) > 0.06 ? (R.y[1] - R.preferredY > L.y[1] - L.preferredY ? R : L)
      : L.activeNotes.length !== R.activeNotes.length ? (R.activeNotes.length < L.activeNotes.length ? R : L)
      : L.preferredZ < R.preferredZ ? L : R;

    for (let iter = 0; iter < 5; iter++) {
      const hit = evalPairClearance(L, R);
      if (hit.worstPen <= 0.003) break;
      const step = Math.min(0.24, hit.worstPen + 0.04);
      if (lAct !== rAct) {
        const empty = lAct ? R : L, active = lAct ? L : R, outSign = lAct ? 1 : -1;
        empty.preferredX = clampNumber(empty.preferredX + outSign * step * 1.4, empty.x[0], empty.x[1]);
        const newY = clampNumber(empty.preferredY + step * 1.35, empty.y[0], empty.y[1] + 0.22);
        empty.y = expandBounds(empty.y, newY);
        empty.preferredY = newY;
        if (outSign * (empty.preferredX - active.preferredX) < 0.85) empty.preferredZ = clampNumber(empty.preferredZ - step * 0.65, empty.z[0], empty.z[1]);
      } else if (!lAct && !rAct) {
        L.preferredX = clampNumber(L.preferredX - step, L.x[0], L.x[1]);
        R.preferredX = clampNumber(R.preferredX + step, R.x[0], R.x[1]);
      } else {
        const upper = fixedUpper ?? L, lower = upper === L ? R : L, upperHand: Hand = upper === L ? 'left' : 'right';
        upper.preferredZ = clampNumber(upper.preferredZ - step * 0.65, upper.z[0], upper.z[1]);
        if (!lower.holdLock || bothLocked) lower.preferredZ = clampNumber(lower.preferredZ + step * 0.55, lower.z[0], lower.z[1]);
        if (!L.holdLock || bothLocked) L.preferredX = clampNumber(L.preferredX - step * 0.5, L.x[0], L.x[1]);
        if (!R.holdLock || bothLocked) R.preferredX = clampNumber(R.preferredX + step * 0.5, R.x[0], R.x[1]);
        const dynUpperYMax = Math.min(
          upper.y[1],
          computeSafeActiveYMax(upperHand, upper.activeNotes, upper.preferredX, upper.preferredZ, upper.preferredSpreadX, upper.preferredYaw),
        );
        upper.preferredY = clampNumber(upper.preferredY + step * 0.95, upper.y[0], Math.max(upper.y[0], dynUpperYMax));
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Spline optimization, corridor relaxation & segment assembly
// ---------------------------------------------------------------------------

let thomasCap = 0;
let thomasSub = new Float64Array(0), thomasDiag = new Float64Array(0), thomasSup = new Float64Array(0), thomasRhs = new Float64Array(0), thomasSol = new Float64Array(0);
let splinePFlat = new Float64Array(0), splineVFlat = new Float64Array(4096 * 8), splineAFlat = new Float64Array(4096 * 8);
let splineOrigX = new Float64Array(4096), splineOrigY = new Float64Array(4096), splineAnchored = new Uint8Array(0), splineGains = new Float64Array(0);
const clampOut = new Float64Array(4);

function ensureThomasScratch(n: number): void {
  if (n <= thomasCap) return;
  thomasCap = Math.max(n, 256);
  thomasSub = new Float64Array(thomasCap); thomasDiag = new Float64Array(thomasCap);
  thomasSup = new Float64Array(thomasCap); thomasRhs = new Float64Array(thomasCap); thomasSol = new Float64Array(thomasCap);
}

function ensureSplineScratch(nKnots: number): void {
  const need8 = nKnots * 8;
  if (splinePFlat.length < need8 || splineVFlat.length < need8 || splineAFlat.length < need8) {
    splinePFlat = new Float64Array(need8 * 2); splineVFlat = new Float64Array(need8 * 2); splineAFlat = new Float64Array(need8 * 2);
  }
  splineVFlat.fill(0, 0, need8);
  splineAFlat.fill(0, 0, need8);
  if (splineOrigX.length < nKnots || splineAnchored.length < nKnots || splineGains.length < nKnots) {
    splineOrigX = new Float64Array(nKnots * 2); splineOrigY = new Float64Array(nKnots * 2);
    splineAnchored = new Uint8Array(nKnots * 2); splineGains = new Float64Array(nKnots * 2);
  }
  splineAnchored.fill(0, 0, nKnots);
}

function flatChannelOrZero(flat: Float64Array, off: number): SplineChannel8 {
  for (let c = 0; c < 7; c++) {
    if (flat[off + c] !== 0) return [flat[off], flat[off + 1], flat[off + 2], flat[off + 3], flat[off + 4], flat[off + 5], flat[off + 6], 0];
  }
  return ZERO_CHANNEL_CONST;
}

const flatTopC = (avgVelKeys: number, minVel: number): number =>
  avgVelKeys > 46 ? clampNumber(10 + ((avgVelKeys - 46) / 10) * 2, 10, 12) : clampNumber((avgVelKeys - minVel) / 14, 0, 1) * 10;

function evalSmoothCruiseX(p0: number, p1: number, v0: number, v1: number, T: number, s: number, r: number): number {
  const u0 = T * v0, u1 = T * v1, vc = (p1 - p0 - 0.5 * r * (u0 + u1)) / (1 - r);
  if (s <= r) { const t = s / r, t3 = t * t * t; return p0 + r * (u0 * t + (vc - u0) * (t3 - 0.5 * t3 * t)); }
  if (s >= 1 - r) { const t = (1 - s) / r, t3 = t * t * t; return p1 - r * (u1 * t + (vc - u1) * (t3 - 0.5 * t3 * t)); }
  return p0 + 0.5 * r * (u0 + vc) + (s - r) * vc;
}

function evalQuinticHermiteChannel(p0: number, p1: number, v0: number, v1: number, a0: number, a1: number, T: number, s: number): number {
  const s2 = s * s, s3 = s2 * s, s4 = s3 * s, s5 = s4 * s;
  return (
    (1 - 10 * s3 + 15 * s4 - 6 * s5) * p0 + (s - 6 * s3 + 8 * s4 - 3 * s5) * T * v0 +
    (0.5 * s2 - 1.5 * s3 + 1.5 * s4 - 0.5 * s5) * T * T * a0 + (10 * s3 - 15 * s4 + 6 * s5) * p1 +
    (-4 * s3 + 7 * s4 - 3 * s5) * T * v1 + (0.5 * s3 - s4 + 0.5 * s5) * T * T * a1
  );
}

function solveSplineRunForChannel(knots: readonly FeasibleCorridorKnot[], runStart: number, runEnd: number, ch: number): void {
  const m = runEnd - runStart + 1;
  if (m < 3) return;
  const pFirst = splinePFlat[runStart * 8 + ch];
  let isConst = true;
  for (let k = runStart + 1; k <= runEnd; k++) if (splinePFlat[k * 8 + ch] !== pFirst) { isConst = false; break; }
  if (isConst) return;
  const interior = m - 2;
  ensureThomasScratch(interior);
  for (let j = 0; j < interior; j++) {
    const k = runStart + 1 + j;
    const T0 = Math.max(1e-4, knots[k].timeSec - knots[k - 1].timeSec);
    const T1 = Math.max(1e-4, knots[k + 1].timeSec - knots[k].timeSec);
    const pk = splinePFlat[k * 8 + ch];
    thomasSub[j] = T1; thomasDiag[j] = 2 * (T0 + T1); thomasSup[j] = T0;
    thomasRhs[j] = 3 * (T1 * ((pk - splinePFlat[(k - 1) * 8 + ch]) / T0) + T0 * ((splinePFlat[(k + 1) * 8 + ch] - pk) / T1));
  }
  for (let j = 1; j < interior; j++) {
    const w = thomasSub[j] / thomasDiag[j - 1];
    thomasDiag[j] -= w * thomasSup[j - 1]; thomasRhs[j] -= w * thomasRhs[j - 1];
  }
  thomasSol[interior - 1] = thomasRhs[interior - 1] / thomasDiag[interior - 1];
  for (let j = interior - 2; j >= 0; j--) thomasSol[j] = (thomasRhs[j] - thomasSup[j] * thomasSol[j + 1]) / thomasDiag[j];
  for (let j = 0; j < interior; j++) {
    const k = runStart + 1 + j;
    const T0 = Math.max(1e-4, knots[k].timeSec - knots[k - 1].timeSec);
    const T1 = Math.max(1e-4, knots[k + 1].timeSec - knots[k].timeSec);
    const pk = splinePFlat[k * 8 + ch];
    const s0 = (pk - splinePFlat[(k - 1) * 8 + ch]) / T0, s1 = (splinePFlat[(k + 1) * 8 + ch] - pk) / T1;
    if (s0 * s1 <= 0) {
      splineVFlat[k * 8 + ch] = 0;
    } else {
      const vPchip = (3 * (T0 + T1)) / ((2 * T1 + T0) / s0 + (T1 + 2 * T0) / s1);
      const capMult = ch === 0 && Math.max(Math.abs(s0), Math.abs(s1)) > WHITE_KEY_PITCH * 28 ? 1.25 : 1.55;
      const cap = Math.min(Math.min(Math.abs(s0), Math.abs(s1)) * capMult, Math.abs(vPchip) * 1.15);
      splineVFlat[k * 8 + ch] = clampNumber(thomasSol[j], -cap, cap);
    }
  }
  for (let j = 0; j < interior; j++) {
    const k = runStart + 1 + j, vk = splineVFlat[k * 8 + ch];
    if (vk === 0) { splineAFlat[k * 8 + ch] = 0; continue; }
    const T0 = Math.max(1e-4, knots[k].timeSec - knots[k - 1].timeSec);
    const T1 = Math.max(1e-4, knots[k + 1].timeSec - knots[k].timeSec);
    const maxA = (2.0 * Math.abs(vk)) / Math.min(T0, T1);
    splineAFlat[k * 8 + ch] = clampNumber((splineVFlat[(k + 1) * 8 + ch] - splineVFlat[(k - 1) * 8 + ch]) / (T0 + T1), -maxA, maxA);
  }
}

function syncBoxFromPFlat(box: HandCorridorBox, pFlat: Float64Array, off: number, includeAll = true): void {
  box.preferredX = pFlat[off]; box.preferredY = pFlat[off + 1]; box.preferredZ = pFlat[off + 2];
  if (includeAll) {
    box.preferredSpreadX = pFlat[off + 3]; box.preferredYaw = pFlat[off + 4];
    box.preferredPitch = pFlat[off + 5]; box.preferredRoll = pFlat[off + 6];
  }
  includeXYZBounds(box, pFlat[off], pFlat[off + 1], pFlat[off + 2]);
}

function anchorSustainEndKnots(boxes: HandCorridorBox[], segRegimes: readonly TrajectoryRegime[], pFlat: Float64Array, nKnots: number): void {
  for (let i = 0; i + 1 < nKnots; i++) {
    if (segRegimes[i] !== 'SUSTAIN_LOCK') continue;
    const nextReg = i + 1 < nKnots - 1 ? segRegimes[i + 1] : 'END_TAIL';
    if (nextReg !== 'ACTIVE_TRANSITION' && nextReg !== 'IDLE_PARK' && nextReg !== 'END_TAIL') continue;
    if (boxes[i + 1].activeNotes.length > 0 && boxes[i].activeNotes.length > 0 && !isNoteSubset(boxes[i + 1].activeNotes, boxes[i].activeNotes, true)) continue;
    const prevOff = i * 8, endOff = (i + 1) * 8;
    for (let ch = 0; ch < 7; ch++) pFlat[endOff + ch] = pFlat[prevOff + ch];
    syncBoxFromPFlat(boxes[i + 1], pFlat, endOff, true);
  }
}

function guardBlackToWhiteSubReleaseZ(boxes: HandCorridorBox[], segRegimes: readonly TrajectoryRegime[], segHasActive: Uint8Array, pFlat: Float64Array, nKnots: number): void {
  for (let i = 0; i + 2 < nKnots; i++) {
    if (segHasActive[i] === 0) continue;
    const curNotes = boxes[i].activeNotes, nextNotes = boxes[i + 1].activeNotes;
    if (curNotes.length <= nextNotes.length || nextNotes.length === 0 || !hasBlackNote(curNotes) || hasBlackNote(nextNotes) || !isNoteSubset(nextNotes, curNotes)) continue;
    const zCur = pFlat[i * 8 + 2], zNext = pFlat[(i + 1) * 8 + 2];
    if (zNext - zCur <= 0.15) continue;
    const zSafe = clampNumber(boxes[i].z[1], Math.min(zCur, zNext), Math.max(zCur, zNext));
    let gEnd = i + 1;
    const isLocked = i + 1 < nKnots - 1 && segRegimes[i + 1] === 'SUSTAIN_LOCK';
    if (isLocked) {
      while (
        gEnd + 1 < nKnots &&
        segRegimes[gEnd] === 'SUSTAIN_LOCK' &&
        Math.abs(pFlat[(gEnd + 1) * 8] - pFlat[(i + 1) * 8]) < 1e-6 &&
        Math.abs(pFlat[(gEnd + 1) * 8 + 2] - zNext) < 1e-6
      ) {
        gEnd++;
      }
      let allSafe = true;
      for (let q = i + 1; q <= gEnd; q++) if (zSafe < boxes[q].z[0] - 1e-4 || zSafe > boxes[q].z[1] + 1e-4) { allSafe = false; break; }
      if (!allSafe) continue;
    }
    for (let q = i + 1; q <= gEnd; q++) {
      pFlat[q * 8 + 2] = zSafe;
      boxes[q].preferredZ = zSafe;
      boxes[q].z = expandBounds(boxes[q].z, zSafe);
    }
  }
}

function optimizeLockedSpanPositions(
  hand: Hand, knots: readonly FeasibleCorridorKnot[], boxes: HandCorridorBox[], segRegimes: readonly TrajectoryRegime[],
  segHasActive: Uint8Array, pFlat: Float64Array, nKnots: number, bothHandsPresent: boolean,
): void {
  const isLockedReg = (r: TrajectoryRegime) => r === 'SUSTAIN_LOCK' || r === 'SAME_KEY_REATTACK';
  const isLeft = hand === 'left';
  for (let gStart = 0; gStart < nKnots - 1; ) {
    const regG = segRegimes[gStart];
    if (!isLockedReg(regG)) { gStart++; continue; }
    const lockX0 = pFlat[gStart * 8];
    let gEnd = gStart;
    while (gEnd + 1 < nKnots && segRegimes[gEnd] === regG && Math.abs(pFlat[(gEnd + 1) * 8] - lockX0) < 1e-6) gEnd++;
    const touchesNeighbor =
      (gStart > 0 && isLockedReg(segRegimes[gStart - 1]) && Math.abs(pFlat[(gStart - 1) * 8] - lockX0) < 1e-6) ||
      (gEnd < nKnots - 1 && isLockedReg(segRegimes[gEnd]) && Math.abs(pFlat[(gEnd + 1) * 8] - lockX0) < 1e-6);
    if (touchesNeighbor) { gStart = gEnd + 1; continue; }

    const hasPrev = gStart > 0, hasNext = gEnd + 1 < nKnots;
    const prevX = hasPrev ? pFlat[(gStart - 1) * 8] : lockX0, nextX = hasNext ? pFlat[(gEnd + 1) * 8] : lockX0;
    const dtIn = hasPrev ? Math.max(1e-4, knots[gStart].timeSec - knots[gStart - 1].timeSec) : Infinity;
    const dtOut = hasNext ? Math.max(1e-4, knots[gEnd + 1].timeSec - knots[gEnd].timeSec) : Infinity;
    const prevDirect = hasPrev && segHasActive[gStart - 1] === 1 && boxes[gStart - 1].activeNotes.length > 0;
    const nextDirect = hasNext && segHasActive[gEnd] === 1 && boxes[gEnd + 1].activeNotes.length > 0;
    const gapIn = prevDirect ? Math.abs(lockX0 - clampNumber(lockX0, boxes[gStart - 1].x[0], boxes[gStart - 1].x[1])) / WHITE_KEY_PITCH : 0;
    const gapOut = nextDirect ? Math.abs(clampNumber(lockX0, boxes[gEnd + 1].x[0], boxes[gEnd + 1].x[1]) - lockX0) / WHITE_KEY_PITCH : 0;
    if (
      Math.max(hasPrev ? Math.abs(lockX0 - prevX) / (dtIn * WHITE_KEY_PITCH) : 0, gapIn > 0.25 ? gapIn * 60 : 0) > 32 ||
      Math.max(hasNext ? Math.abs(nextX - lockX0) / (dtOut * WHITE_KEY_PITCH) : 0, gapOut > 0.25 ? gapOut * 60 : 0) > 32
    ) {
      let lo = -Infinity, hi = Infinity, hasReattackBW = false;
      for (let j = gStart; j <= gEnd; j++) {
        const bx = boxes[j];
        if (bx.activeNotes.length > 0) {
          lo = Math.max(lo, bx.x[0]); hi = Math.min(hi, bx.x[1]);
          if (regG === 'SAME_KEY_REATTACK') {
            if (hasBlackNote(bx.activeNotes) && bx.activeNotes.some((n) => !getCachedKeySpecPure(n.midi).isBlack)) hasReattackBW = true;
            const sc = computePureSplayConeInterval(hand, bx.activeNotes, bx.preferredSpreadX, bx.preferredYaw, bx.preferredZ, bx.preferredY, scratchConeOut);
            if (sc.loX <= sc.hiX) { lo = Math.max(lo, sc.loX); hi = Math.min(hi, sc.hiX); } else { lo = 1; hi = -1; }
          }
        }
        if (bothHandsPresent) {
          const oBx = otherKnotBox(knots[j], hand);
          if (oBx.activeNotes.length > 0 && !hasCrossoverNote(bx.activeNotes) && !hasCrossoverNote(oBx.activeNotes)) {
            const effSep = Math.min(MIN_PALM_SEPARATION_X, Math.max(0.85, isLeft ? oBx.preferredX - lockX0 : lockX0 - oBx.preferredX));
            if (isLeft) hi = Math.min(hi, Math.max(lockX0, oBx.preferredX - effSep));
            else lo = Math.max(lo, Math.min(lockX0, oBx.preferredX + effSep));
          }
        }
      }
      if (hasReattackBW) { lo += 0.02; hi -= 0.02; }
      if (lo <= hi && hi - lo > 1e-4) {
        const evalCost = (cx: number): number => {
          let w = 0;
          if (hasPrev) {
            w = Math.max(w, Math.abs(cx - prevX) / (dtIn * WHITE_KEY_PITCH));
            if (prevDirect) w = Math.max(w, (Math.abs(cx - clampNumber(cx, boxes[gStart - 1].x[0], boxes[gStart - 1].x[1])) / WHITE_KEY_PITCH) * 60);
          }
          if (hasNext) {
            w = Math.max(w, Math.abs(nextX - cx) / (dtOut * WHITE_KEY_PITCH));
            if (nextDirect) w = Math.max(w, (Math.abs(clampNumber(cx, boxes[gEnd + 1].x[0], boxes[gEnd + 1].x[1]) - cx) / WHITE_KEY_PITCH) * 60);
          }
          return w;
        };
        let a = lo, b = hi;
        for (let it = 0; it < 8; it++) {
          const m1 = a + (b - a) * 0.381966, m2 = b - (b - a) * 0.381966;
          if (evalCost(m1) <= evalCost(m2)) b = m2; else a = m1;
        }
        const bestX = clampNumber(0.5 * (a + b), lo, hi);
        if (evalCost(bestX) < evalCost(lockX0) - 1.5 && Math.abs(bestX - lockX0) > 1e-4) {
          for (let j = gStart; j <= gEnd; j++) { pFlat[j * 8] = bestX; boxes[j].preferredX = bestX; boxes[j].x = expandBounds(boxes[j].x, bestX); }
        }
      }
    }
    gStart = gEnd + 1;
  }
}

function calmSandwichedBlackPlaneZ(
  hand: Hand, knots: readonly FeasibleCorridorKnot[], boxes: HandCorridorBox[], segRegimes: readonly TrajectoryRegime[],
  knotAnchored: Uint8Array, pFlat: Float64Array, nKnots: number, bothHandsPresent: boolean,
): void {
  const sign: 1 | -1 = hand === 'right' ? 1 : -1;
  const specs = DEFAULT_HAND_FINGER_SPECS[hand];
  const baseZ = KEY_FRONT_Z + PALM_BASE_Z_OFFSET;
  const floorY = WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET;

  for (let gStart = 0; gStart < nKnots - 1; ) {
    if (segRegimes[gStart] !== 'SUSTAIN_LOCK') { gStart++; continue; }
    const startNotes = boxes[gStart].activeNotes;
    const zCur = pFlat[gStart * 8 + 2];
    const xCur = pFlat[gStart * 8];
    let gEnd = gStart;
    while (
      gEnd + 1 < nKnots &&
      segRegimes[gEnd] === 'SUSTAIN_LOCK' &&
      Math.abs(pFlat[(gEnd + 1) * 8] - xCur) < 1e-6 &&
      Math.abs(pFlat[(gEnd + 1) * 8 + 2] - zCur) < 1e-6
    ) {
      gEnd++;
    }
    if (startNotes.length === 1) {
      const n = startNotes[0];
      const f = n.finger;
      const kSpec = getCachedKeySpecPure(n.midi);
      const pc = ((n.midi % 12) + 12) % 12;
      const wideInNarrowAlley = (pc === 2 || pc === 7 || pc === 9) && f >= 2 && f <= 4;
      if (!kSpec.isBlack && f >= 2 && f <= 5 && !wideInNarrowAlley) {
        let spanEnd = gEnd;
        while (
          spanEnd + 1 < nKnots &&
          boxes[spanEnd + 1].activeNotes.length === 1 &&
          boxes[spanEnd + 1].activeNotes[0].id === n.id &&
          boxes[spanEnd + 1].activeNotes[0].finger === f
        ) {
          spanEnd++;
        }
        let pIdx = gStart - 1;
        while (pIdx >= 0 && boxes[pIdx].activeNotes.length === 0) pIdx--;
        let nIdx = spanEnd + 1;
        while (nIdx < nKnots && boxes[nIdx].activeNotes.length === 0) nIdx++;
        if (
          pIdx >= 0 && nIdx < nKnots &&
          knots[gStart].timeSec - knots[pIdx].timeSec <= 0.65 &&
          knots[nIdx].timeSec - knots[spanEnd].timeSec <= 0.65 &&
          hasBlackNote(boxes[pIdx].activeNotes) &&
          hasBlackNote(boxes[nIdx].activeNotes)
        ) {
          const zPrev = pFlat[pIdx * 8 + 2];
          const zNext = pFlat[nIdx * 8 + 2];
          if (zPrev < zCur - 0.20 && zNext < zCur - 0.20) {
            let zLo = -Infinity, zHi = Infinity;
            let sameSingleNote = true;
            for (let j = gStart; j <= spanEnd; j++) {
              const bx = boxes[j];
              if (bx.activeNotes.length !== 1 || bx.activeNotes[0].id !== n.id || bx.activeNotes[0].finger !== f) {
                sameSingleNote = false; break;
              }
              zLo = Math.max(zLo, bx.z[0]);
              zHi = Math.min(zHi, bx.z[1]);
            }
            if (sameSingleNote && zLo + 0.02 <= zHi) {
              const targetZ = clampNumber(Math.max(zPrev, zNext), zLo + 0.02, zHi);
              if (targetZ < zCur - 0.08 && targetZ >= zLo - 1e-4 && targetZ <= zHi + 1e-4) {
                const blackLiftY =
                  clampNumber((Math.max(0, baseZ - targetZ) - BLACK_LIFT_SHIFT_MIN) / BLACK_LIFT_SHIFT_SPAN, 0, 1) *
                  BLACK_KEY_HEIGHT * BLACK_LIFT_Y_FACTOR;
                const basePrefY = WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET + blackLiftY;
                const strikeY = WHITE_KEY_TOP_Y - 0.085 + ACTIVE_TIP_Y_PAD[f];
                const baseZTip = KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
                const fSpec = specs[f];
                const totalL = fSpec.lengths[0] + fSpec.lengths[1] + fSpec.lengths[2];
                const targetYs = new Float64Array(spanEnd - gStart + 1);
                const ownChains = hand === 'left' ? scratchChainL : scratchChainR;
                let safe = true;

                for (let j = gStart; j <= spanEnd; j++) {
                  const off = j * 8;
                  const bx = boxes[j];
                  const px = pFlat[off];
                  const spr = pFlat[off + 3];
                  const yaw = pFlat[off + 4];
                  const pitch = pFlat[off + 5];
                  const roll = pFlat[off + 6];
                  eulerYXZToQuat(pitch, yaw, roll, scratchQuat);
                  invertUnitQuat(scratchQuat, scratchInvQuat);
                  scratchTargetLocal.x = px; scratchTargetLocal.y = basePrefY; scratchTargetLocal.z = targetZ;
                  const underDef = computePalmUndersideDeficit(sign, scratchQuat, scratchTargetLocal, spr, PALM_CLEARANCE_MARGIN * 0.82);
                  const yMax = computeSafeActiveYMax(hand, bx.activeNotes, px, targetZ, spr, yaw);
                  const minY = Math.max(floorY, basePrefY + underDef);
                  if (minY > yMax + 1e-4 || minY > WHITE_KEY_TOP_Y + 1.15) { safe = false; break; }
                  const targetY = minY;
                  const cone = computePureSplayConeInterval(hand, bx.activeNotes, spr, yaw, targetZ, targetY, scratchConeOut);
                  if (cone.loX > cone.hiX || px < cone.loX - 1e-3 || px > cone.hiX + 1e-3) { safe = false; break; }

                  scratchTargetLocal.y = targetY;
                  const invScaleX = 1 / (HAND_SCALE * spr);
                  scratchTipWorld.x = kSpec.x; scratchTipWorld.y = strikeY; scratchTipWorld.z = baseZTip;
                  worldToLocalAligned(scratchTipWorld, scratchTargetLocal, scratchInvQuat, invScaleX, scratchLocalOut);
                  const dxL = scratchLocalOut.x - fSpec.j0Aligned.x;
                  const dyL = scratchLocalOut.y - fSpec.j0Aligned.y;
                  const dzL = scratchLocalOut.z - fSpec.j0Aligned.z;
                  const latSq = dxL * dxL + dyL * dyL;
                  const maxD = Math.sqrt(Math.max(0, (totalL * 0.985) ** 2 - latSq));
                  const minComf = Math.sqrt(Math.max(0, (totalL * 0.72) ** 2 - latSq));
                  const curD = -dzL;
                  const desD = curD > maxD ? maxD : curD < minComf ? Math.min(maxD, minComf) : curD;
                  const shiftZ = clampNumber((curD - desD) * HAND_SCALE, KEY_BACK_Z + 0.24 - baseZTip, KEY_FRONT_Z - 0.05 - baseZTip);
                  solveCorridorFingerAtWorld(specs, ownChains, scratchTargetLocal, scratchQuat, scratchInvQuat, spr, invScaleX, sign, f - 1, kSpec.x, strikeY, baseZTip + shiftZ, true);
                  const ch = ownChains[f - 1];
                  if (checkBlackKeySideClip(ch.tipWorld, ch.j2World, ch.j1World, f) > 0.010) { safe = false; break; }

                  if (bothHandsPresent) {
                    const oBx = otherKnotBox(knots[j], hand);
                    const testBx: HandCorridorBox = {
                      ...bx, preferredX: px, preferredY: targetY, preferredZ: targetZ,
                      preferredSpreadX: spr, preferredYaw: yaw, preferredPitch: pitch, preferredRoll: roll,
                    };
                    const hit = hand === 'left' ? evalPairClearance(testBx, oBx) : evalPairClearance(oBx, testBx);
                    if (hit.worstPen > 0.003) { safe = false; break; }
                  }
                  targetYs[j - gStart] = targetY;
                }

                const nextRegAfterSpan = spanEnd + 1 < nKnots - 1 ? segRegimes[spanEnd + 1] : 'END_TAIL';
                const hasAnchoredRelease =
                  spanEnd + 1 < nKnots &&
                  segRegimes[spanEnd] === 'SUSTAIN_LOCK' &&
                  boxes[spanEnd + 1].activeNotes.length === 0 &&
                  (nextRegAfterSpan === 'ACTIVE_TRANSITION' || nextRegAfterSpan === 'IDLE_PARK' || nextRegAfterSpan === 'END_TAIL');
                if (safe && hasAnchoredRelease && bothHandsPresent) {
                  const relIdx = spanEnd + 1;
                  const bxRel = boxes[relIdx];
                  const relY = targetYs[spanEnd - gStart];
                  const oBx = otherKnotBox(knots[relIdx], hand);
                  const origBx: HandCorridorBox = {
                    ...bxRel, preferredX: pFlat[relIdx * 8], preferredY: pFlat[relIdx * 8 + 1], preferredZ: pFlat[relIdx * 8 + 2],
                    preferredSpreadX: pFlat[relIdx * 8 + 3], preferredYaw: pFlat[relIdx * 8 + 4], preferredPitch: pFlat[relIdx * 8 + 5], preferredRoll: pFlat[relIdx * 8 + 6],
                  };
                  const origPen = (hand === 'left' ? evalPairClearance(origBx, oBx) : evalPairClearance(oBx, origBx)).worstPen;
                  const testBx: HandCorridorBox = { ...origBx, preferredY: relY, preferredZ: targetZ };
                  const newPen = (hand === 'left' ? evalPairClearance(testBx, oBx) : evalPairClearance(oBx, testBx)).worstPen;
                  if (newPen > Math.max(0.003, origPen + 0.001)) safe = false;
                }

                if (safe) {
                  for (let j = gStart; j <= spanEnd; j++) {
                    const off = j * 8;
                    const ty = targetYs[j - gStart];
                    pFlat[off + 1] = ty;
                    pFlat[off + 2] = targetZ;
                    boxes[j].preferredY = ty;
                    boxes[j].preferredZ = targetZ;
                    boxes[j].y = expandBounds(boxes[j].y, ty);
                    boxes[j].z = expandBounds(boxes[j].z, targetZ);
                  }
                  if (hasAnchoredRelease) {
                    const relIdx = spanEnd + 1;
                    const relY = targetYs[spanEnd - gStart];
                    pFlat[relIdx * 8 + 1] = relY;
                    pFlat[relIdx * 8 + 2] = targetZ;
                    boxes[relIdx].preferredY = relY;
                    boxes[relIdx].preferredZ = targetZ;
                    boxes[relIdx].y = expandBounds(boxes[relIdx].y, relY);
                    boxes[relIdx].z = expandBounds(boxes[relIdx].z, targetZ);
                  }
                  const interpGap = (aIdx: number, bIdx: number) => {
                    if (bIdx - aIdx <= 1) return;
                    const tA = knots[aIdx].timeSec, tB = knots[bIdx].timeSec;
                    const yA = pFlat[aIdx * 8 + 1], yB = pFlat[bIdx * 8 + 1];
                    const zA = pFlat[aIdx * 8 + 2], zB = pFlat[bIdx * 8 + 2];
                    const spanT = Math.max(1e-4, tB - tA);
                    for (let k = aIdx + 1; k < bIdx; k++) {
                      const bxK = boxes[k];
                      if (bxK.activeNotes.length > 0 || knotAnchored[k] || bxK.regime === 'END_TAIL' || bxK.regime === 'IDLE_PARK') continue;
                      const alpha = clampNumber((knots[k].timeSec - tA) / spanT, 0, 1);
                      const ny = lerpNumber(yA, yB, alpha);
                      const nz = lerpNumber(zA, zB, alpha);
                      if (bothHandsPresent) {
                        const oBx = otherKnotBox(knots[k], hand);
                        const origBx: HandCorridorBox = {
                          ...bxK, preferredX: pFlat[k * 8], preferredY: pFlat[k * 8 + 1], preferredZ: pFlat[k * 8 + 2],
                          preferredSpreadX: pFlat[k * 8 + 3], preferredYaw: pFlat[k * 8 + 4], preferredPitch: pFlat[k * 8 + 5], preferredRoll: pFlat[k * 8 + 6],
                        };
                        const origPen = (hand === 'left' ? evalPairClearance(origBx, oBx) : evalPairClearance(oBx, origBx)).worstPen;
                        const testBx: HandCorridorBox = { ...origBx, preferredY: ny, preferredZ: nz };
                        const newPen = (hand === 'left' ? evalPairClearance(testBx, oBx) : evalPairClearance(oBx, testBx)).worstPen;
                        if (newPen > Math.max(0.003, origPen + 0.001)) continue;
                      }
                      pFlat[k * 8 + 1] = ny;
                      pFlat[k * 8 + 2] = nz;
                      bxK.preferredY = ny;
                      bxK.preferredZ = nz;
                      bxK.y = expandBounds(bxK.y, ny);
                      bxK.z = expandBounds(bxK.z, nz);
                    }
                  };
                  interpGap(pIdx, gStart);
                  interpGap(hasAnchoredRelease ? spanEnd + 1 : spanEnd, nIdx);
                  gEnd = spanEnd;
                }
              }
            }
          }
        }
      }
    }
    gStart = gEnd + 1;
  }
}

function smoothLockedTrailingSlivers(
  knots: readonly FeasibleCorridorKnot[], boxes: HandCorridorBox[], segRegimes: readonly TrajectoryRegime[], pFlat: Float64Array, nKnots: number,
): void {
  for (let j = 2; j < nKnots; j++) {
    const regPrev = segRegimes[j - 1];
    if ((regPrev !== 'SUSTAIN_LOCK' && regPrev !== 'SAME_KEY_REATTACK') || segRegimes[j - 2] !== regPrev) continue;
    const xPrev = pFlat[(j - 1) * 8], xCur = pFlat[j * 8], dxKeys = Math.abs(xCur - xPrev) / WHITE_KEY_PITCH;
    const tSliver = knots[j].timeSec - knots[j - 1].timeSec;
    if (dxKeys < 0.08 || Math.abs(pFlat[(j - 2) * 8] - xPrev) > 1e-6 || tSliver >= 0.065 || dxKeys / Math.max(1e-4, tSliver) <= 42) continue;

    const bxPrev = boxes[j - 1], bxCur = boxes[j];
    const tNext = j + 1 < nKnots ? knots[j + 1].timeSec - knots[j].timeSec : 0;
    if (
      regPrev === 'SUSTAIN_LOCK' && j + 1 < nKnots && (segRegimes[j] === 'SUSTAIN_LOCK' || segRegimes[j] === 'SAME_KEY_REATTACK') &&
      bxCur.activeNotes.length > 0 && bxCur.activeNotes.length < bxPrev.activeNotes.length &&
      isNoteSubset(bxCur.activeNotes, bxPrev.activeNotes, true) && tNext >= 0.055 && tNext <= 0.20
    ) {
      for (let ch = 0; ch < 7; ch++) pFlat[j * 8 + ch] = pFlat[(j - 1) * 8 + ch];
      syncBoxFromPFlat(bxCur, pFlat, j * 8, false);
      continue;
    }

    let spanStart = j - 2;
    while (spanStart > 0 && segRegimes[spanStart - 1] === regPrev && Math.abs(pFlat[(spanStart - 1) * 8] - xPrev) < 1e-6) spanStart--;
    const glideSpan = Math.min(clampNumber((1.5 * dxKeys) / 45, 0.065, 0.085), (knots[j].timeSec - knots[spanStart].timeSec) * 0.45, 0.085);
    if (glideSpan <= tSliver + 0.004) continue;
    for (let m = j - 1; m > spanStart; m--) {
      const dtBack = knots[j].timeSec - knots[m].timeSec;
      if (dtBack >= glideSpan) break;
      const bxM = boxes[m], sM = smoothstepNumber(clampNumber(1 - dtBack / glideSpan, 0, 1), 0, 1);
      const interpX = lerpNumber(xPrev, xCur, sM);
      pFlat[m * 8] = bxM.activeNotes.length > 0 ? clampNumber(interpX, bxM.x[0], bxM.x[1]) : interpX;
      pFlat[m * 8 + 1] = clampNumber(lerpNumber(pFlat[m * 8 + 1], pFlat[j * 8 + 1], sM), bxM.y[0], bxM.y[1]);
      pFlat[m * 8 + 2] = clampNumber(lerpNumber(pFlat[m * 8 + 2], pFlat[j * 8 + 2], sM), bxM.z[0], bxM.z[1]);
      bxM.preferredX = pFlat[m * 8]; bxM.preferredY = pFlat[m * 8 + 1]; bxM.preferredZ = pFlat[m * 8 + 2];
    }
  }
}

function relaxCorridorKnots(
  hand: Hand, knots: readonly FeasibleCorridorKnot[], boxes: readonly HandCorridorBox[],
  knotAnchored: Uint8Array, pFlat: Float64Array, nKnots: number, bothHandsPresent: boolean,
): void {
  const isLeft = hand === 'left';
  for (let k = 0; k < nKnots; k++) { splineOrigX[k] = pFlat[k * 8]; splineOrigY[k] = pFlat[k * 8 + 1]; }
  for (let sweep = 0; sweep < 12; sweep++) {
    const forward = (sweep & 1) === 0;
    for (let k = forward ? 1 : nKnots - 2; k !== (forward ? nKnots - 1 : 0); k += forward ? 1 : -1) {
      if (knotAnchored[k]) continue;
      const prevBx = boxes[k - 1], curBx = boxes[k], nextBx = boxes[k + 1];
      const T0 = Math.max(1e-4, knots[k].timeSec - knots[k - 1].timeSec);
      const T1 = Math.max(1e-4, knots[k + 1].timeSec - knots[k].timeSec);
      const off = k * 8, pxPrev = pFlat[(k - 1) * 8], pxCur = pFlat[off], pxNext = pFlat[(k + 1) * 8];
      const maxFast = Math.max(Math.abs(pxCur - pxPrev) / (T0 * WHITE_KEY_PITCH), Math.abs(pxNext - pxCur) / (T1 * WHITE_KEY_PITCH));
      if (
        curBx.activeNotes.length === 0 &&
        (curBx.regime === 'END_TAIL' ||
          (curBx.regime !== 'IDLE_PARK' && !(curBx.regime === 'ACTIVE_TRANSITION' && (T0 < 0.22 || T1 < 0.22 || maxFast > 24))))
      ) {
        continue;
      }
      const isActiveMicro =
        curBx.regime === 'ACTIVE_TRANSITION' &&
        curBx.activeNotes.length > 0 &&
        (T0 < 0.095 || T1 < 0.095) &&
        hasSameNoteIds(curBx.activeNotes, prevBx.activeNotes);

      if (curBx.x[1] - curBx.x[0] >= 0.01 || curBx.activeNotes.length === 0) {
        const otherPrev = otherKnotBox(knots[k - 1], hand);
        if (
          bothHandsPresent &&
          curBx.activeNotes.length === 0 &&
          prevBx.activeNotes.length > 0 &&
          (isLeft ? pxPrev > otherPrev.preferredX + 0.05 : pxPrev < otherPrev.preferredX - 0.05)
        ) {
          continue;
        }
        const midX = (T1 * pxPrev + T0 * pxNext) / (T0 + T1);
        const relaxW =
          curBx.activeNotes.length === 0 || maxFast > 34 ? 1.0
          : maxFast > 24 ? lerpNumber(0.84, 1.0, (maxFast - 24) / 10)
          : isActiveMicro ? 0.94 : 0.72;
        const blended = splineOrigX[k] + (midX - splineOrigX[k]) * relaxW;
        const otherBx = otherKnotBox(knots[k], hand);
        const otherNext = otherKnotBox(knots[k + 1], hand);
        const crossing =
          hasCrossoverNote(curBx.activeNotes) ||
          hasCrossoverNote(otherBx.activeNotes) ||
          (curBx.activeNotes.length === 0 &&
            (hasCrossoverNote(nextBx.activeNotes) ||
              (isLeft ? pxNext > otherNext.preferredX - 0.5 : pxNext < otherNext.preferredX + 0.5)));
        const spanLo = Math.min(pxPrev, pxNext);
        const spanHi = Math.max(pxPrev, pxNext);
        const widenFlight =
          curBx.activeNotes.length === 0 &&
          (curBx.regime === 'IDLE_PARK' ||
            (curBx.regime === 'ACTIVE_TRANSITION' && (crossing || T0 < 0.22 || T1 < 0.22 || maxFast > 24)));
        let safeLo = curBx.activeNotes.length === 0 && (T0 < 0.04 || T1 < 0.04) ? spanLo : widenFlight ? Math.min(curBx.x[0], spanLo) : curBx.x[0];
        let safeHi = curBx.activeNotes.length === 0 && (T0 < 0.04 || T1 < 0.04) ? spanHi : widenFlight ? Math.max(curBx.x[1], spanHi) : curBx.x[1];
        if (!crossing && bothHandsPresent) {
          const gapPrev = isLeft ? otherPrev.preferredX - pxPrev : pxPrev - otherPrev.preferredX;
          const gapNext = isLeft ? otherNext.preferredX - pxNext : pxNext - otherNext.preferredX;
          const effSep = Math.min(MIN_PALM_SEPARATION_X, Math.max(isActiveMicro ? 1.0 : 0.85, Math.min(gapPrev, gapNext)));
          if (isLeft) safeHi = Math.min(safeHi, Math.max(splineOrigX[k], otherBx.preferredX - effSep));
          else safeLo = Math.max(safeLo, Math.min(splineOrigX[k], otherBx.preferredX + effSep));
        }
        if (
          safeLo <= safeHi &&
          (prevBx.preferredX !== curBx.preferredX ||
            nextBx.preferredX !== curBx.preferredX ||
            ((isActiveMicro || curBx.activeNotes.length === 0) && (pxPrev !== pxCur || pxNext !== pxCur)))
        ) {
          pFlat[off] = clampNumber(blended, safeLo, safeHi);
        }
      }

      if (
        curBx.y[1] - curBx.y[0] >= 0.02 &&
        !(curBx.activeNotes.length === 0 && curBx.preferredY > WHITE_KEY_TOP_Y + 1.05) &&
        (prevBx.preferredY !== curBx.preferredY || nextBx.preferredY !== curBx.preferredY)
      ) {
        const midY = (T1 * pFlat[(k - 1) * 8 + 1] + T0 * pFlat[(k + 1) * 8 + 1]) / (T0 + T1);
        pFlat[off + 1] = clampNumber(splineOrigY[k] + (midY - splineOrigY[k]) * 0.72, curBx.y[0], curBx.y[1]);
      }

      if (curBx.activeNotes.length === 0 && (T0 < 0.14 || T1 < 0.14)) {
        const pzPrev = pFlat[(k - 1) * 8 + 2], pzCur = pFlat[off + 2], pzNext = pFlat[(k + 1) * 8 + 2];
        if (pzPrev !== pzCur || pzNext !== pzCur) {
          const zLo = Math.min(curBx.z[0], pzPrev, pzNext), zHi = Math.max(curBx.z[1], pzPrev, pzNext);
          if (zLo <= zHi) pFlat[off + 2] = clampNumber(pzCur + ((T1 * pzPrev + T0 * pzNext) / (T0 + T1) - pzCur) * 0.90, zLo, zHi);
        }
      }
    }
  }
}

function alignMicroArpeggioSlivers(
  hand: Hand, knots: readonly FeasibleCorridorKnot[], boxes: readonly HandCorridorBox[], segRegimes: readonly TrajectoryRegime[],
  segHasActive: Uint8Array, knotAnchored: Uint8Array, pFlat: Float64Array, nKnots: number, bothHandsPresent: boolean,
): void {
  const isLeft = hand === 'left';
  for (let pass = 0; pass < 2; pass++) {
    for (let k = 0; k + 1 < nKnots; k++) {
      if (segHasActive[k] === 0 || segRegimes[k] !== 'ACTIVE_TRANSITION') continue;
      const T = knots[k + 1].timeSec - knots[k].timeSec;
      const x0 = pFlat[k * 8], x1 = pFlat[(k + 1) * 8];
      if (T >= 0.022 || T <= 0 || Math.abs(x1 - x0) / (T * WHITE_KEY_PITCH) <= 55) continue;
      const b0 = boxes[k], b1 = boxes[k + 1];
      if (b0.activeNotes.length === 0 || b1.activeNotes.length === 0 || (knotAnchored[k] && knotAnchored[k + 1])) continue;
      const interLo = Math.max(b0.x[0], b1.x[0]), interHi = Math.min(b0.x[1], b1.x[1]);
      if (interLo > interHi) continue;
      let targetX = !knotAnchored[k] && knotAnchored[k + 1] ? clampNumber(x1, b0.x[0], b0.x[1])
        : knotAnchored[k] && !knotAnchored[k + 1] ? clampNumber(x0, b1.x[0], b1.x[1])
        : clampNumber(0.5 * (x0 + x1), interLo, interHi);
      if (bothHandsPresent) {
        const o0 = otherKnotBox(knots[k], hand), o1 = otherKnotBox(knots[k + 1], hand);
        const g0 = isLeft ? o0.preferredX - x0 : x0 - o0.preferredX;
        const g1 = isLeft ? o1.preferredX - x1 : x1 - o1.preferredX;
        const effSep = Math.min(MIN_PALM_SEPARATION_X, Math.max(0.85, Math.min(g0, g1)));
        if (isLeft) targetX = clampNumber(Math.min(targetX, Math.max(Math.min(x0, x1), Math.min(o0.preferredX, o1.preferredX) - effSep)), interLo, interHi);
        else targetX = clampNumber(Math.max(targetX, Math.min(Math.max(x0, x1), Math.max(o0.preferredX, o1.preferredX) + effSep)), interLo, interHi);
      }
      if (!knotAnchored[k]) pFlat[k * 8] = clampNumber(targetX, b0.x[0], b0.x[1]);
      if (!knotAnchored[k + 1]) pFlat[(k + 1) * 8] = clampNumber(targetX, b1.x[0], b1.x[1]);
    }
  }
}

function buildOptimizedHandSegments(
  hand: Hand, knots: readonly FeasibleCorridorKnot[], intervals: readonly HandIntervalMeta[], bothHandsPresent = true,
): TrajectorySegment[] {
  const nKnots = knots.length;
  if (nKnots < 2) return [];
  ensureSplineScratch(nKnots);
  const boxes: HandCorridorBox[] = new Array(nKnots);
  const segRegimes: TrajectoryRegime[] = new Array(nKnots - 1);
  const segHasActive = new Uint8Array(nKnots - 1);
  for (let k = 0; k < nKnots; k++) boxes[k] = knotBox(knots[k], hand);

  let ivPtr = 0;
  for (let i = 0; i + 1 < nKnots; i++) {
    const midBeat = 0.5 * (knots[i].beat + knots[i + 1].beat);
    while (ivPtr + 1 < intervals.length && midBeat >= intervals[ivPtr].endBeat - BEAT_EPS) ivPtr++;
    const iv = intervals[ivPtr];
    segRegimes[i] = iv.regime;
    segHasActive[i] = iv.activeNotes.length > 0 ? 1 : 0;
    splineGains[i] = iv.expressGain;
    const isMovingTail =
      iv.regime === 'END_TAIL' &&
      (Math.abs(boxes[i].preferredX - boxes[i + 1].preferredX) > 1e-5 ||
        Math.abs(boxes[i].preferredY - boxes[i + 1].preferredY) > 1e-5);
    if (
      iv.regime === 'SUSTAIN_LOCK' ||
      iv.regime === 'SAME_KEY_REATTACK' ||
      ((iv.idleHoldGroupId ?? -1) > 0 && boxes[i].preferredX === boxes[i + 1].preferredX) ||
      (iv.regime === 'END_TAIL' && !isMovingTail)
    ) {
      splineAnchored[i] = splineAnchored[i + 1] = 1;
    }
    if (iv.regime === 'END_TAIL' && i > 0 && segRegimes[i - 1] !== 'END_TAIL') {
      splineAnchored[i] = 1;
      if (segHasActive[i - 1] === 1 && knots[i].timeSec - knots[i - 1].timeSec <= 0.12) splineAnchored[i - 1] = 1;
    }
  }
  splineAnchored[0] = splineAnchored[nKnots - 1] = 1;

  for (let k = 0; k < nKnots; k++) {
    const bx = boxes[k], off = k * 8;
    splinePFlat[off] = bx.preferredX; splinePFlat[off + 1] = bx.preferredY; splinePFlat[off + 2] = bx.preferredZ;
    splinePFlat[off + 3] = bx.preferredSpreadX; splinePFlat[off + 4] = bx.preferredYaw;
    splinePFlat[off + 5] = bx.preferredPitch; splinePFlat[off + 6] = bx.preferredRoll;
    splinePFlat[off + 7] = k + 1 < nKnots ? splineGains[k] : splineGains[k - 1] ?? 0;
  }

  anchorSustainEndKnots(boxes, segRegimes, splinePFlat, nKnots);
  guardBlackToWhiteSubReleaseZ(boxes, segRegimes, segHasActive, splinePFlat, nKnots);
  optimizeLockedSpanPositions(hand, knots, boxes, segRegimes, segHasActive, splinePFlat, nKnots, bothHandsPresent);
  calmSandwichedBlackPlaneZ(hand, knots, boxes, segRegimes, splineAnchored, splinePFlat, nKnots, bothHandsPresent);
  smoothLockedTrailingSlivers(knots, boxes, segRegimes, splinePFlat, nKnots);
  relaxCorridorKnots(hand, knots, boxes, splineAnchored, splinePFlat, nKnots, bothHandsPresent);
  alignMicroArpeggioSlivers(hand, knots, boxes, segRegimes, segHasActive, splineAnchored, splinePFlat, nKnots, bothHandsPresent);

  for (let idx = 0; idx < nKnots - 1; ) {
    if (splineAnchored[idx] && splineAnchored[idx + 1]) { idx++; continue; }
    let runEnd = idx + 1;
    while (runEnd < nKnots - 1 && !splineAnchored[runEnd]) runEnd++;
    if (runEnd - idx >= 2) for (let ch = 0; ch < 7; ch++) solveSplineRunForChannel(knots, idx, runEnd, ch);
    idx = runEnd;
  }
  return assembleHandSegmentsTop(knots, boxes, segRegimes, splinePFlat, splineVFlat, splineAFlat, nKnots);
}

function clampChannelTangentOvershoot(
  pc0: number, pc1: number, vc0Init: number, vc1Init: number, ac0Init: number, ac1Init: number,
  b0: AxisBounds, b1: AxisBounds, T: number, T2: number,
): boolean {
  let vc0 = vc0Init, vc1 = vc1Init, ac0 = ac0Init, ac1 = ac1Init, changed = false;
  const segMin = Math.min(pc0, pc1), segMax = Math.max(pc0, pc1);
  const loLim = Math.max(Math.min(b0[0], b1[0], segMin) - 1e-4, segMin - 0.04);
  const hiLim = Math.min(Math.max(b0[1], b1[1], segMax) + 1e-4, segMax + 0.04);
  for (let halve = 0; halve < 4; halve++) {
    const val25 = 0.896484375 * pc0 + 0.103515625 * pc1 + T * (0.1845703125 * vc0 - 0.0380859375 * vc1) + T2 * (0.01318359375 * ac0 + 0.00439453125 * ac1);
    const val50 = 0.5 * (pc0 + pc1) + 0.15625 * T * (vc0 - vc1) + 0.015625 * T2 * (ac0 + ac1);
    const val75 = 0.103515625 * pc0 + 0.896484375 * pc1 + T * (0.0380859375 * vc0 - 0.1845703125 * vc1) + T2 * (0.00439453125 * ac0 + 0.01318359375 * ac1);
    if (Math.min(val25, val50, val75) >= loLim && Math.max(val25, val50, val75) <= hiLim) {
      clampOut[0] = vc0; clampOut[1] = vc1; clampOut[2] = ac0; clampOut[3] = ac1;
      return changed;
    }
    changed = true;
    if (halve === 3) { clampOut.fill(0); return true; }
    vc0 *= 0.5; vc1 *= 0.5; ac0 *= 0.25; ac1 *= 0.25;
  }
  clampOut[0] = vc0; clampOut[1] = vc1; clampOut[2] = ac0; clampOut[3] = ac1;
  return changed;
}

function unifyEmptyFlightRuns(
  segments: TrajectorySegment[], knots: readonly FeasibleCorridorKnot[], boxes: readonly HandCorridorBox[], segRegimes: readonly TrajectoryRegime[],
): void {
  for (let rStart = 0; rStart < segments.length; ) {
    const regS = segRegimes[rStart];
    if ((regS !== 'ACTIVE_TRANSITION' && regS !== 'IDLE_PARK') || Math.abs(segments[rStart].v0[0]) > WHITE_KEY_PITCH * 4) { rStart++; continue; }
    let rEnd = rStart;
    while (
      rEnd + 1 < segments.length &&
      boxes[rEnd + 1].activeNotes.length === 0 &&
      (segRegimes[rEnd + 1] === 'ACTIVE_TRANSITION' || segRegimes[rEnd + 1] === 'IDLE_PARK') &&
      segments[rEnd].v1[0] !== 0
    ) {
      rEnd++;
    }
    if (rEnd > rStart && Math.abs(segments[rEnd].v1[0]) <= WHITE_KEY_PITCH * 4) {
      const pStartX = segments[rStart].p0[0], pEndX = segments[rEnd].p1[0], deltaX = pEndX - pStartX;
      const t0 = knots[rStart].timeSec, Ttot = Math.max(1e-4, knots[rEnd + 1].timeSec - t0);
      const avgK = Math.abs(deltaX) / (Ttot * WHITE_KEY_PITCH);
      if (avgK > 16) {
        const xLo = Math.min(pStartX, pEndX) - 1e-3, xHi = Math.max(pStartX, pEndX) + 1e-3;
        const c = flatTopC(avgK, 16), invT = 1 / Ttot, invT2 = invT * invT;
        const evalPos = (s: number): number => {
          const s2 = s * s, s3 = s2 * s, s4 = s3 * s, s5 = s4 * s;
          return pStartX + deltaX * (10 * s3 - 15 * s4 + 6 * s5 + c * (0.5 * s2 - 2 * s3 + 2.5 * s4 - s5));
        };
        let safe = true;
        for (let i = rStart; i < rEnd; i++) {
          const xi = segments[i].p1[0];
          if (xi < xLo || xi > xHi) { safe = false; break; }
          const candX = evalPos(clampNumber((knots[i + 1].timeSec - t0) * invT, 0, 1));
          const kBx = boxes[i + 1], isLeftSide = kBx === knots[i + 1].left, oBx = isLeftSide ? knots[i + 1].right : knots[i + 1].left;
          if (oBx.activeNotes.length > 0 && kBx.preferredY < WHITE_KEY_TOP_Y + 1.00) {
            const curGap = isLeftSide ? oBx.preferredX - kBx.preferredX : kBx.preferredX - oBx.preferredX;
            const newGap = isLeftSide ? oBx.preferredX - candX : candX - oBx.preferredX;
            if (curGap >= 0.35 && newGap < Math.min(curGap - 0.05, MIN_PALM_SEPARATION_X)) { safe = false; break; }
          }
        }
        if (safe) {
          for (let i = rStart; i <= rEnd; i++) {
            const seg = segments[i];
            const sA = clampNumber((knots[i].timeSec - t0) * invT, 0, 1), sB = clampNumber((knots[i + 1].timeSec - t0) * invT, 0, 1);
            const uA = sA * (1 - sA), uB = sB * (1 - sB);
            const np0: SplineChannel8 = [...seg.p0], np1: SplineChannel8 = [...seg.p1];
            const nv0: SplineChannel8 = [...seg.v0], nv1: SplineChannel8 = [...seg.v1];
            const na0: SplineChannel8 = [...seg.a0], na1: SplineChannel8 = [...seg.a1];
            np0[0] = i === rStart ? pStartX : evalPos(sA); np1[0] = i === rEnd ? pEndX : evalPos(sB);
            nv0[0] = i === rStart ? 0 : deltaX * invT * (c * uA + (30 - 5 * c) * uA * uA);
            nv1[0] = i === rEnd ? 0 : deltaX * invT * (c * uB + (30 - 5 * c) * uB * uB);
            na0[0] = deltaX * invT2 * (1 - 2 * sA) * (c + (60 - 10 * c) * uA);
            na1[0] = deltaX * invT2 * (1 - 2 * sB) * (c + (60 - 10 * c) * uB);
            segments[i] = { ...seg, p0: np0, p1: np1, v0: nv0, v1: nv1, a0: na0, a1: na1 };
          }
        }
      }
    }
    rStart = rEnd + 1;
  }
}

function assembleHandSegmentsTop(
  knots: readonly FeasibleCorridorKnot[], boxes: readonly HandCorridorBox[], segRegimes: readonly TrajectoryRegime[],
  pFlat: Float64Array, vFlat: Float64Array, aFlat: Float64Array, nKnots: number,
): TrajectorySegment[] {
  const pArr: SplineChannel8[] = [];
  const vArr: SplineChannel8[] = [];
  const aArr: SplineChannel8[] = [];
  for (let k = 0; k < nKnots; k++) {
    const off = k * 8;
    const prev = k > 0 ? pArr[k - 1] : null;
    let same = prev !== null;
    if (same) {
      for (let c = 0; c < 8; c++) {
        if (prev![c] !== pFlat[off + c]) { same = false; break; }
      }
    }
    pArr.push(
      same
        ? prev!
        : [pFlat[off], pFlat[off + 1], pFlat[off + 2], pFlat[off + 3], pFlat[off + 4], pFlat[off + 5], pFlat[off + 6], pFlat[off + 7]],
    );
    vArr.push(flatChannelOrZero(vFlat, off));
    aArr.push(flatChannelOrZero(aFlat, off));
  }

  const segments: TrajectorySegment[] = [];
  for (let i = 0; i + 1 < nKnots; i++) {
    const k0 = knots[i];
    const k1 = knots[i + 1];
    const p0 = pArr[i];
    const p1 = pArr[i + 1];
    const reg = segRegimes[i];
    if (p0 === p1) {
      segments.push({
        startBeat: k0.beat, endBeat: k1.beat, startSec: k0.timeSec, endSec: k1.timeSec, regime: reg,
        p0, p1, v0: ZERO_CHANNEL_CONST, v1: ZERO_CHANNEL_CONST, a0: ZERO_CHANNEL_CONST, a1: ZERO_CHANNEL_CONST,
      });
      continue;
    }

    const T = Math.max(1e-4, k1.timeSec - k0.timeSec), T2 = T * T, dxSeg = p1[0] - p0[0], avgVelKeys = Math.abs(dxSeg) / (T * WHITE_KEY_PITCH);
    let v0 = reg === 'SUSTAIN_LOCK' || reg === 'SAME_KEY_REATTACK' ? ZERO_CHANNEL_CONST : vArr[i];
    let v1 = reg === 'SUSTAIN_LOCK' || reg === 'SAME_KEY_REATTACK' ? ZERO_CHANNEL_CONST : vArr[i + 1];
    let a0 = reg === 'SUSTAIN_LOCK' || reg === 'SAME_KEY_REATTACK' ? ZERO_CHANNEL_CONST : aArr[i];
    let a1 = reg === 'SUSTAIN_LOCK' || reg === 'SAME_KEY_REATTACK' ? ZERO_CHANNEL_CONST : aArr[i + 1];
    let cV0 = false, cV1 = false, cA0 = false, cA1 = false;
    const setV0 = (ch: number, val: number) => { if (!cV0) { v0 = [...v0]; cV0 = true; } v0[ch] = val; };
    const setV1 = (ch: number, val: number) => { if (!cV1) { v1 = [...v1]; cV1 = true; } v1[ch] = val; };
    const setA0 = (ch: number, val: number) => { if (!cA0) { a0 = [...a0]; cA0 = true; } a0[ch] = val; };
    const setA1 = (ch: number, val: number) => { if (!cA1) { a1 = [...a1]; cA1 = true; } a1[ch] = val; };

    if (reg !== 'SUSTAIN_LOCK' && reg !== 'SAME_KEY_REATTACK') {
      for (let ch = 0; ch < 7; ch++) {
        const vc0 = v0[ch], vc1 = v1[ch], ac0 = a0[ch], ac1 = a1[ch];
        if (
          (vc0 !== 0 || vc1 !== 0 || ac0 !== 0 || ac1 !== 0) &&
          clampChannelTangentOvershoot(p0[ch], p1[ch], vc0, vc1, ac0, ac1, getAxisBounds(boxes[i], ch), getAxisBounds(boxes[i + 1], ch), T, T2)
        ) {
          if (clampOut[0] !== vc0) setV0(ch, clampOut[0]);
          if (clampOut[1] !== vc1) setV1(ch, clampOut[1]);
          if (clampOut[2] !== ac0) setA0(ch, clampOut[2]);
          if (clampOut[3] !== ac1) setA1(ch, clampOut[3]);
        }
      }
    }

    if (v0[0] === 0 && v1[0] === 0 && a0[0] === 0 && a1[0] === 0) {
      const cShape =
        reg === 'SUSTAIN_LOCK' || reg === 'SAME_KEY_REATTACK' ? (avgVelKeys > 20 ? flatTopC(avgVelKeys, 20) : 0)
        : reg === 'END_TAIL' ? clampNumber((avgVelKeys - 6.5) / 4.5, 0, 1) * 10
        : flatTopC(avgVelKeys, 18);
      if (cShape > 1e-4) {
        for (let ch = 0; ch < 3; ch++) {
          if (v0[ch] === 0 && v1[ch] === 0 && a0[ch] === 0 && a1[ch] === 0 && Math.abs(p1[ch] - p0[ch]) > 1e-7) {
            const acc = (cShape * (p1[ch] - p0[ch])) / T2;
            setA0(ch, acc); setA1(ch, -acc);
          }
        }
      }
    } else if (avgVelKeys > 28) {
      const invT = 1 / T, vc0 = v0[0], vc1 = v1[0], ac0 = a0[0], ac1 = a1[0];
      const evalVelX = (s: number): number => {
        const s2 = s * s, s3 = s2 * s, s4 = s3 * s;
        return Math.abs(
          (30 * s2 - 60 * s3 + 30 * s4) * dxSeg * invT + (1 - 18 * s2 + 32 * s3 - 15 * s4) * vc0 +
          (-12 * s2 + 28 * s3 - 15 * s4) * vc1 + T * ((s - 4.5 * s2 + 6 * s3 - 2.5 * s4) * ac0 + (1.5 * s2 - 4 * s3 + 2.5 * s4) * ac1),
        );
      };
      if (Math.max(evalVelX(0.25), evalVelX(0.5), evalVelX(0.75)) > Math.max(WHITE_KEY_PITCH * 62, Math.abs(dxSeg) * invT * 1.32)) {
        const dir = dxSeg >= 0 ? 1 : -1, maxEndV = Math.min(Math.abs(dxSeg * invT) * 1.15, WHITE_KEY_PITCH * 58);
        setV0(0, vc0 * dir > 0 ? dir * Math.min(Math.abs(vc0), maxEndV) : 0);
        setV1(0, vc1 * dir > 0 ? dir * Math.min(Math.abs(vc1), maxEndV) : 0);
        setA0(0, 0); setA1(0, 0);
      }
    }
    segments.push({ startBeat: k0.beat, endBeat: k1.beat, startSec: k0.timeSec, endSec: k1.timeSec, regime: reg, p0, p1, v0, v1, a0, a1 });
  }

  unifyEmptyFlightRuns(segments, knots, boxes, segRegimes);
  return segments;
}

// ---------------------------------------------------------------------------
// Idle parking, locked-span unification, crossing arches & end-tail smoothing
// ---------------------------------------------------------------------------

let knotScratchCap = 0;
let knotLeftHold = new Int32Array(0), knotRightHold = new Int32Array(0);
let knotLeftReattack = new Int32Array(0), knotRightReattack = new Int32Array(0);
let knotLeftIdleHold = new Int32Array(0), knotRightIdleHold = new Int32Array(0);
let knotLeftSubRelease = new Uint8Array(0), knotRightSubRelease = new Uint8Array(0);

function ensureKnotScratch(n: number): void {
  if (n <= knotScratchCap) return;
  knotScratchCap = Math.max(n, knotScratchCap * 2, 256);
  knotLeftHold = new Int32Array(knotScratchCap); knotRightHold = new Int32Array(knotScratchCap);
  knotLeftReattack = new Int32Array(knotScratchCap); knotRightReattack = new Int32Array(knotScratchCap);
  knotLeftIdleHold = new Int32Array(knotScratchCap); knotRightIdleHold = new Int32Array(knotScratchCap);
  knotLeftSubRelease = new Uint8Array(knotScratchCap); knotRightSubRelease = new Uint8Array(knotScratchCap);
}

function computeIdleParkAnchorsTop(
  hand: Hand, ownIntervals: readonly HandIntervalMeta[], otherIntervals: readonly HandIntervalMeta[], otherHasPoses: boolean, secPerBeat: number,
): void {
  const isLeft = hand === 'left', outSign: 1 | -1 = isLeft ? -1 : 1, otherHand: Hand = isLeft ? 'right' : 'left';
  const clampOut = (v: number, b: number) => (isLeft ? Math.min(v, b) : Math.max(v, b));
  const clampIn = (v: number, b: number) => (isLeft ? Math.max(v, b) : Math.min(v, b));

  for (let i = 0, oiStart = 0; i < ownIntervals.length; ) {
    if (ownIntervals[i].regime !== 'IDLE_PARK') { i++; continue; }
    const winStart = i;
    let winEnd = i;
    while (winEnd + 1 < ownIntervals.length && ownIntervals[winEnd + 1].regime === 'IDLE_PARK') winEnd++;
    const startBeat = ownIntervals[winStart].startBeat, endBeat = ownIntervals[winEnd].endBeat;
    const hasRelease = !!ownIntervals[winStart].pose, hasNext = !!ownIntervals[winEnd].nextPose;

    const releaseX = winStart > 0 && ownIntervals[winStart - 1].activeNotes.length > 0
      ? computeActiveCorridorBox(hand, ownIntervals[winStart - 1]).preferredX
      : ownIntervals[winStart].pose?.x ?? ownIntervals[winStart].nextPose?.x ?? (isLeft ? -1.4 : 0.55);
    const nextX =
      winEnd + 2 < ownIntervals.length &&
      ownIntervals[winEnd + 1].regime === 'ACTIVE_TRANSITION' &&
      ownIntervals[winEnd + 1].activeNotes.length === 0 &&
      ownIntervals[winEnd + 2].activeNotes.length > 0
        ? computeActiveCorridorBox(hand, ownIntervals[winEnd + 2]).preferredX
        : winEnd + 1 < ownIntervals.length && ownIntervals[winEnd + 1].activeNotes.length > 0
          ? computeActiveCorridorBox(hand, ownIntervals[winEnd + 1]).preferredX
          : ownIntervals[winEnd].nextPose?.x ?? releaseX;

    let safeBound = -outSign * Infinity, crossedSafeBound = outSign * Infinity;
    if (otherIntervals.length > 0 && otherHasPoses) {
      while (oiStart < otherIntervals.length && otherIntervals[oiStart].endBeat < startBeat - BEAT_EPS) oiStart++;
      const inwardRef = isLeft ? Math.min(releaseX, nextX) : Math.max(releaseX, nextX);
      for (let oi = oiStart; oi < otherIntervals.length && otherIntervals[oi].startBeat <= endBeat + BEAT_EPS; oi++) {
        const oiv = otherIntervals[oi];
        if (oiv.activeNotes.length === 0) continue;
        const oBox = computeSingleHandCorridorBox(otherHand, oiv.startBeat, oiv);
        let otherHasCross = false, minOtherKeyX = Infinity, maxOtherKeyX = -Infinity;
        for (let k = 0; k < oiv.activeNotes.length; k++) {
          const on = oiv.activeNotes[k], kx = getCachedKeySpecPure(on.midi).x;
          if (on.isCrossover) otherHasCross = true;
          if (kx < minOtherKeyX) minOtherKeyX = kx;
          if (kx > maxOtherKeyX) maxOtherKeyX = kx;
        }
        const oppNearKeyX = isLeft ? minOtherKeyX : maxOtherKeyX, oppFarKeyX = isLeft ? maxOtherKeyX : minOtherKeyX;
        crossedSafeBound = clampIn(crossedSafeBound, clampIn(oBox.preferredX - outSign * IDLE_YIELD_PALM_SEPARATION_X, oppFarKeyX - outSign * 1.54));
        if (otherHasCross && outSign * (oppFarKeyX - inwardRef) > IDLE_YIELD_PALM_SEPARATION_X && outSign * (oBox.preferredX - inwardRef) > IDLE_YIELD_PALM_SEPARATION_X) {
          continue;
        }
        safeBound = clampOut(safeBound, clampOut(oBox.preferredX + outSign * IDLE_YIELD_PALM_SEPARATION_X, oppNearKeyX + outSign * 1.54));
      }
    }

    const useCrossedPark =
      hasRelease && Number.isFinite(safeBound) && Number.isFinite(crossedSafeBound) &&
      Math.max(0, outSign * (safeBound - releaseX)) / WHITE_KEY_PITCH > 11.5 &&
      crossedSafeBound >= KEY_MIN_X - 0.35 && crossedSafeBound <= KEY_MAX_X + 0.35 &&
      outSign * (crossedSafeBound - releaseX) >= -0.35;
    const clampSafety = (x: number) => useCrossedPark ? clampIn(x, crossedSafeBound) : Number.isFinite(safeBound) ? clampOut(x, safeBound) : x;
    let parkX = clampSafety(hasNext ? nextX : releaseX);

    const settleIv = ownIntervals[winStart];
    if (hasRelease && (settleIv.idleHoldGroupId ?? -1) <= 0) {
      settleIv.prepFromX = releaseX;
      const settleSec = Math.max(0.05, (settleIv.endBeat - settleIv.startBeat) * secPerBeat);
      const maxSettleTravel = (46 / 1.25) * settleSec * WHITE_KEY_PITCH;
      parkX = clampSafety(clampNumber(parkX, releaseX - maxSettleTravel, releaseX + maxSettleTravel));
      const actualSettleDist = Math.abs(parkX - releaseX);
      if (actualSettleDist > maxSettleTravel + 1e-4 && winEnd > winStart) {
        const holdIv = ownIntervals[winStart + 1];
        const availHoldSec = Math.max(0, (holdIv.endBeat - holdIv.startBeat) * secPerBeat - 0.02);
        const actualSettleKeys = actualSettleDist / WHITE_KEY_PITCH;
        let maxSettleCap = 0.293;
        if (actualSettleKeys > 13.5 && otherIntervals.length > 0 && otherHasPoses) {
          const candStretch = Math.min(0.45, settleSec + availHoldSec, (1.12 * actualSettleKeys) / 56);
          if (candStretch > 0.285 && [0.28 / candStretch, 0.5 * (0.28 / candStretch + 1), 0.98].every((frac) => {
            const pb = settleIv.startBeat + (candStretch * frac) / secPerBeat;
            const oivP = findIntervalAtBeatTop(otherIntervals, pb);
            return (
              !!oivP &&
              oivP.activeNotes.length > 0 &&
              Math.abs(computeSingleHandCorridorBox(otherHand, pb, oivP).preferredX - lerpNumber(releaseX, parkX, frac)) <=
                IDLE_YIELD_PALM_SEPARATION_X + 0.12
            );
          })) {
            maxSettleCap = candStretch;
          }
        }
        const wantSettleSec = Math.min(maxSettleCap, settleSec + availHoldSec, Math.max(settleSec, (1.12 * actualSettleKeys) / 54));
        if (wantSettleSec > settleSec + 1e-4) settleIv.endBeat = holdIv.startBeat = settleIv.startBeat + wantSettleSec / secPerBeat;
      }
    }

    parkX = clampNumber(parkX, KEY_MIN_X - 0.35, KEY_MAX_X + 0.35);
    for (let k = winStart; k <= winEnd; k++) ownIntervals[k].parkX = parkX;

    if (winEnd + 1 < ownIntervals.length && ownIntervals[winEnd + 1].regime === 'ACTIVE_TRANSITION' && ownIntervals[winEnd + 1].activeNotes.length === 0) {
      const prepIv = ownIntervals[winEnd + 1], holdIv = ownIntervals[winEnd];
      prepIv.prepFromX = parkX;
      if ((holdIv.idleHoldGroupId ?? -1) > 0) {
        const needPrepSec = clampNumber((1.25 * (Math.abs(nextX - parkX) / WHITE_KEY_PITCH)) / 46, IDLE_PREP_MAX_SEC, 0.435);
        if (needPrepSec > (prepIv.endBeat - prepIv.startBeat) * secPerBeat + 1e-4) {
          const newPrepStart = Math.max(holdIv.startBeat + 0.02 / secPerBeat, prepIv.endBeat - needPrepSec / secPerBeat);
          if (newPrepStart < prepIv.startBeat - BEAT_EPS) holdIv.endBeat = prepIv.startBeat = newPrepStart;
        }
      }
    }
    i = winEnd + 1;
  }
}

function advancePtrForKnotTop(intervals: readonly HandIntervalMeta[], ptr: number, beat: number, probeBeat: number, secPerBeat: number): number {
  let curPtr = ptr;
  while (curPtr + 1 < intervals.length && intervals[curPtr].endBeat <= probeBeat + BEAT_EPS) {
    const cur = intervals[curPtr], nxt = intervals[curPtr + 1];
    if (
      cur.activeNotes.length > 0 && Math.abs(cur.endBeat - beat) <= 1.5e-3 && nxt.activeNotes.length === 0 &&
      (nxt.endBeat - nxt.startBeat) * secPerBeat > 0.004 &&
      (cur.holdGroupId > 0 || cur.reattackGroupId > 0 || nxt.regime === 'IDLE_PARK' || nxt.regime === 'END_TAIL' || (cur.endBeat - cur.startBeat) * secPerBeat >= 0.14)
    ) break;
    curPtr++;
  }
  return curPtr;
}

function unifyLockedSpansPassATop(
  side: Hand, knots: readonly FeasibleCorridorKnot[], bothHandsPresent: boolean,
  holdGroupIds: Int32Array, reattackGroupIds: Int32Array, idleHoldGroupIds: Int32Array, subReleaseAfterHoldAtKnot: Uint8Array,
): void {
  const isLeft = side === 'left', n = knots.length;

  // 1. SUSTAIN_LOCK spans (+ trailing pre-split boundary & sub-release hold)
  forEachGroup(holdGroupIds, n, (k, end) => {
    const bFirst = knotBox(knots[k], side);
    let lockX = bFirst.preferredX, lockY = bFirst.preferredY, lockZ = bFirst.preferredZ, lockSpread = bFirst.preferredSpreadX, lockYaw = bFirst.preferredYaw;
    for (let j = k + 1; j <= end; j++) {
      const b = knotBox(knots[j], side);
      if (isLeft ? b.preferredX < lockX : b.preferredX > lockX) lockX = b.preferredX;
      if (b.preferredY > lockY) lockY = b.preferredY;
      if (b.preferredZ < lockZ) lockZ = b.preferredZ;
      if (b.preferredSpreadX > lockSpread) lockSpread = b.preferredSpreadX;
      if (Math.abs(b.preferredYaw) > Math.abs(lockYaw)) lockYaw = b.preferredYaw;
    }
    let lockEnd = end;
    if (end + 1 < n) {
      const bEnd = knotBox(knots[end], side), bNext = knotBox(knots[end + 1], side);
      if (
        hasSameNoteIds(bNext.activeNotes, bEnd.activeNotes) &&
        holdGroupIds[end + 1] <= 0 &&
        bNext.regime === 'ACTIVE_TRANSITION'
      ) {
        includeXYZBounds(bNext, lockX, lockY, lockZ);
        lockEnd = end + 1;
      }
    }
    for (let j = k; j <= lockEnd; j++) {
      const b = knotBox(knots[j], side);
      b.y = expandBounds(b.y, lockY);
      b.preferredX = clampNumber(lockX, b.x[0], b.x[1]); b.preferredY = lockY; b.preferredZ = clampNumber(lockZ, b.z[0], b.z[1]);
      b.preferredSpreadX = lockSpread; b.preferredYaw = lockYaw;
    }
    if (end + 1 < n && subReleaseAfterHoldAtKnot[end + 1] === 1) {
      const bEnd = knotBox(knots[end], side), bNext = knotBox(knots[end + 1], side);
      if (bNext.regime !== 'IDLE_PARK' && bNext.regime !== 'END_TAIL') {
        const nextHoldG = holdGroupIds[end + 1];
        const subEnd = nextHoldG > 0 ? findGroupRange(holdGroupIds, n, end + 1)[1] : end + 1;
        let allow = true;
        if (bNext.activeNotes.length > 0) {
          const sc = computePureSplayConeInterval(
            side,
            bNext.activeNotes,
            clampNumber(bEnd.preferredSpreadX, 1.0, MAX_PALM_SPREAD_X),
            clampNumber(bEnd.preferredYaw, bNext.yaw[0], bNext.yaw[1]),
            bEnd.preferredZ,
            bEnd.preferredY,
            scratchConeOut,
          );
          if (sc.loX > sc.hiX || bEnd.preferredX < sc.loX - 0.015 || bEnd.preferredX > sc.hiX + 0.015) allow = false;
        }
        if (allow && bothHandsPresent) {
          for (let q = end + 1; q <= subEnd; q++) {
            const bQ = knotBox(knots[q], side), bO = otherKnotBox(knots[q], side);
            const lockedGap = isLeft ? bO.preferredX - bEnd.preferredX : bEnd.preferredX - bO.preferredX;
            if (
              lockedGap < MIN_PALM_SEPARATION_X ||
              (lockedGap < Math.abs(bQ.preferredX - bO.preferredX) - 0.04 && lockedGap < MIN_PALM_SEPARATION_X + 0.25)
            ) {
              allow = false;
              break;
            }
          }
        }
        if (allow) {
          const sp = clampNumber(bEnd.preferredSpreadX, 1.0, MAX_PALM_SPREAD_X);
          for (let q = end + 1; q <= subEnd; q++) {
            const bQ = knotBox(knots[q], side);
            includeXYZBounds(bQ, bEnd.preferredX, bEnd.preferredY, bEnd.preferredZ);
            bQ.preferredX = bEnd.preferredX; bQ.preferredY = bEnd.preferredY; bQ.preferredZ = bEnd.preferredZ;
            bQ.preferredSpreadX = sp; bQ.preferredYaw = clampNumber(bEnd.preferredYaw, bQ.yaw[0], bQ.yaw[1]);
          }
          if (nextHoldG > 0) return subEnd;
        }
      }
    }
  });

  // 2. SAME_KEY_REATTACK spans
  const specsSide = DEFAULT_HAND_FINGER_SPECS[side];
  forEachGroup(reattackGroupIds, n, (k, end) => {
    if (end <= k) return;
    let loInt = -Infinity, hiInt = Infinity, yLoInt = -Infinity, yHiInt = Infinity, zLoInt = -Infinity, zHiInt = Infinity;
    let maxPrefY = -Infinity, minPrefZ = Infinity, anchorYaw = 0, anchorSpread = 1.0, outerX = isLeft ? Infinity : -Infinity, activeCount = 0;

    for (let j = k; j <= end; j++) {
      const b = knotBox(knots[j], side);
      if (b.activeNotes.length === 0) continue;
      loInt = Math.max(loInt, b.x[0]); hiInt = Math.min(hiInt, b.x[1]);
      yLoInt = Math.max(yLoInt, b.y[0]); yHiInt = Math.min(yHiInt, b.y[1]);
      zLoInt = Math.max(zLoInt, b.z[0]); zHiInt = Math.min(zHiInt, b.z[1]);
      if (isLeft ? b.preferredX < outerX : b.preferredX > outerX) outerX = b.preferredX;
      activeCount++;
      maxPrefY = Math.max(maxPrefY, b.preferredY); minPrefZ = Math.min(minPrefZ, b.preferredZ);
      if (Math.abs(b.preferredYaw) > Math.abs(anchorYaw)) anchorYaw = b.preferredYaw;
      anchorSpread = Math.max(anchorSpread, b.preferredSpreadX);

      if (b.activeNotes.length >= 2) {
        let maxBlackRel = -Infinity;
        for (let q = 0; q < b.activeNotes.length; q++) if (getCachedKeySpecPure(b.activeNotes[q].midi).isBlack) maxBlackRel = Math.max(maxBlackRel, b.activeNotes[q].release);
        if (Number.isFinite(maxBlackRel)) {
          for (let q = 0; q < b.activeNotes.length; q++) {
            const an = b.activeNotes[q];
            if (getCachedKeySpecPure(an.midi).isBlack || an.release <= maxBlackRel + BEAT_EPS) continue;
            const pc = ((an.midi % 12) + 12) % 12, f = an.finger;
            const narrowAlley = (pc === 2 || pc === 7 || pc === 9) && f >= 2 && f <= 4;
            if (!narrowAlley && !(f === 1 && pc !== 0 && pc !== 4 && pc !== 5 && pc !== 11)) continue;
            zLoInt = Math.max(zLoInt, Math.min(computeFingerMinPalmZ(specsSide[f], an.midi, f, b.preferredX, b.preferredSpreadX, narrowAlley), zHiInt));
          }
        }
      }
    }
    if (activeCount === 0) return;

    let anchorZ = zLoInt <= zHiInt ? clampNumber(minPrefZ, zLoInt, zHiInt) : 0.5 * (zLoInt + zHiInt);
    let effPrefY = maxPrefY;
    if (Math.max(0, KEY_FRONT_Z + PALM_BASE_Z_OFFSET - anchorZ) < BLACK_LIFT_SHIFT_MIN) {
      const neutralFloorY = WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, neutralBaseY = WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET;
      if (effPrefY > neutralBaseY + 0.04) {
        effPrefY = yLoInt <= neutralFloorY + 0.02 ? neutralFloorY : neutralBaseY;
        yLoInt = Math.min(yLoInt, effPrefY);
      }
    }
    let anchorY = yLoInt <= yHiInt ? clampNumber(effPrefY, yLoInt, yHiInt) : effPrefY;

    if (k > 0 && holdGroupIds[k - 1] > 0) {
      const bPrev = knotBox(knots[k - 1], side), bFirstR = knotBox(knots[k], side);
      if (bFirstR.activeNotes.length > 0 && bFirstR.activeNotes.every((nt) => bPrev.activeNotes.some((pn) => pn.midi === nt.midi && pn.finger === nt.finger))) {
        if (Math.abs(bPrev.preferredX - clampNumber(bPrev.preferredX, loInt, hiInt)) <= 0.06) {
          outerX = bPrev.preferredX; loInt = Math.min(loInt, outerX); hiInt = Math.max(hiInt, outerX);
        }
        if (bPrev.preferredZ >= zLoInt - 0.04 && bPrev.preferredZ <= zHiInt + 0.04) anchorZ = zLoInt <= zHiInt ? clampNumber(bPrev.preferredZ, zLoInt, zHiInt) : bPrev.preferredZ;
        if (bPrev.preferredY >= yLoInt - 0.04 && bPrev.preferredY <= yHiInt + 0.04) anchorY = yLoInt <= yHiInt ? clampNumber(bPrev.preferredY, yLoInt, yHiInt) : bPrev.preferredY;
      }
    }

    const tryLockBurst = (yawVal: number, useBoxIntersect: boolean): boolean => {
      if (useBoxIntersect && loInt > hiInt) return false;
      let coneLo = -Infinity, coneHi = Infinity;
      for (let j = k; j <= end; j++) {
        const b = knotBox(knots[j], side);
        if (b.activeNotes.length > 0) {
          const c = computePureSplayConeInterval(side, b.activeNotes, anchorSpread, yawVal, anchorZ, anchorY, scratchConeOut);
          coneLo = Math.max(coneLo, c.loX); coneHi = Math.min(coneHi, c.hiX);
        }
      }
      if (coneLo > coneHi) return false;
      const anchorX = clampNumber(useBoxIntersect ? clampNumber(outerX, loInt, hiInt) : outerX, coneLo, coneHi);
      let yCapBurst = WHITE_KEY_TOP_Y + 1.15;
      for (let j = k; j <= end; j++) {
        const b = knotBox(knots[j], side);
        if (b.activeNotes.length > 0) yCapBurst = Math.min(yCapBurst, computeSafeActiveYMax(side, b.activeNotes, anchorX, anchorZ, anchorSpread, yawVal));
      }
      if (anchorY > yCapBurst) anchorY = Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, yCapBurst);
      for (let j = k; j <= end; j++) {
        const b = knotBox(knots[j], side);
        includeXYZBounds(b, anchorX, anchorY, anchorZ);
        b.preferredX = anchorX; b.preferredY = anchorY; b.preferredZ = anchorZ; b.preferredYaw = yawVal; b.preferredSpreadX = anchorSpread;
      }
      return true;
    };

    if (!tryLockBurst(anchorYaw, true) && !tryLockBurst(0, false)) {
      for (let j = k; j <= end; j++) {
        const b = knotBox(knots[j], side);
        if (b.activeNotes.length > 0) b.preferredX = clampNumber(outerX, b.x[0], b.x[1]);
      }
      for (let j = k; j <= end; j++) {
        const b = knotBox(knots[j], side);
        if (b.activeNotes.length > 0) continue;
        let prevActX = NaN, nextActX = NaN;
        for (let p = j - 1; p >= k; p--) if (knotBox(knots[p], side).activeNotes.length > 0) { prevActX = knotBox(knots[p], side).preferredX; break; }
        for (let p = j + 1; p <= end; p++) if (knotBox(knots[p], side).activeNotes.length > 0) { nextActX = knotBox(knots[p], side).preferredX; break; }
        const targetEmptyX =
          Number.isFinite(prevActX) && Number.isFinite(nextActX) ? 0.5 * (prevActX + nextActX)
          : Number.isFinite(prevActX) ? prevActX
          : Number.isFinite(nextActX) ? nextActX : outerX;
        includeXYZBounds(b, targetEmptyX, anchorY, anchorZ);
        b.preferredX = targetEmptyX; b.preferredY = anchorY; b.preferredZ = anchorZ; b.preferredYaw = 0;
      }
    }
  });

  // 3. IDLE_PARK hold spans (+ trailing exit boundary knot)
  forEachGroup(idleHoldGroupIds, n, (k, end) => {
    const bFirst = knotBox(knots[k], side);
    let idleX = bFirst.preferredX, idleY = bFirst.preferredY, idleZ = bFirst.preferredZ;
    for (let j = k + 1; j <= end; j++) {
      const b = knotBox(knots[j], side);
      if (isLeft ? b.preferredX < idleX : b.preferredX > idleX) idleX = b.preferredX;
      idleY = Math.max(idleY, b.preferredY); idleZ = Math.max(idleZ, b.preferredZ);
    }
    const bAfter = end + 1 < n ? knotBox(knots[end + 1], side) : null;
    const idleEnd =
      bAfter && bAfter.activeNotes.length === 0 && (bAfter.regime === 'ACTIVE_TRANSITION' || bAfter.regime === 'END_TAIL')
        ? end + 1
        : end;
    for (let j = k; j <= idleEnd; j++) {
      const b = knotBox(knots[j], side);
      includeXYZBounds(b, idleX, idleY, idleZ);
      b.preferredX = idleX; b.preferredY = idleY; b.preferredZ = idleZ; b.preferredYaw = 0;
    }
  });
}

function projectLockedHandsPassBTop(
  knots: readonly FeasibleCorridorKnot[], bothHandsPresent: boolean,
  leftHoldIds: Int32Array, rightHoldIds: Int32Array, leftReattackIds: Int32Array, rightReattackIds: Int32Array,
  leftIdleHoldIds: Int32Array, rightIdleHoldIds: Int32Array,
): void {
  if (!bothHandsPresent) return;
  const n = knots.length;
  type IdleAdj = { x: number; y: number; z: number };
  const idleAdj: [Map<number, IdleAdj> | null, Map<number, IdleAdj> | null] = [null, null];

  const projectSideAgainstLocked = (lockedSide: Hand, j: number): void => {
    const isLeft = lockedSide === 'left', lB = knots[j].left, rB = knots[j].right;
    const otherIdleId = isLeft ? rightIdleHoldIds[j] : leftIdleHoldIds[j];
    const lockedBox = isLeft ? lB : rB, otherBox = isLeft ? rB : lB;
    if (otherIdleId > 0) {
      const testOther: HandCorridorBox = { ...otherBox, holdLock: false };
      const testLocked: HandCorridorBox = { ...lockedBox, holdLock: true };
      if (isLeft) projectTwoHandCorridorKnot(testLocked, testOther);
      else projectTwoHandCorridorKnot(testOther, testLocked);
      if (
        Math.abs(testOther.preferredX - otherBox.preferredX) > 1e-4 ||
        Math.abs(testOther.preferredY - otherBox.preferredY) > 1e-4 ||
        Math.abs(testOther.preferredZ - otherBox.preferredZ) > 1e-4
      ) {
        const slot = isLeft ? 1 : 0;
        const map = (idleAdj[slot] ??= new Map());
        const cur = map.get(otherIdleId);
        if (!cur) {
          map.set(otherIdleId, { x: testOther.preferredX, y: testOther.preferredY, z: testOther.preferredZ });
        } else {
          cur.x = isLeft ? Math.max(cur.x, testOther.preferredX) : Math.min(cur.x, testOther.preferredX);
          cur.y = Math.max(cur.y, testOther.preferredY);
          cur.z = Math.max(cur.z, testOther.preferredZ);
        }
      }
      return;
    }
    const { preferredX, preferredY, preferredZ, preferredSpreadX, preferredYaw } = lockedBox;
    const savedL = lB.holdLock, savedR = rB.holdLock;
    lockedBox.holdLock = true;
    projectTwoHandCorridorKnot(lB, rB);
    lB.holdLock = savedL; rB.holdLock = savedR;
    lockedBox.preferredX = preferredX; lockedBox.preferredY = preferredY; lockedBox.preferredZ = preferredZ;
    lockedBox.preferredSpreadX = preferredSpreadX; lockedBox.preferredYaw = preferredYaw;
  };

  for (let j = 0; j < n; j++) {
    const lLocked = leftHoldIds[j] > 0 || leftReattackIds[j] > 0;
    const rLocked = rightHoldIds[j] > 0 || rightReattackIds[j] > 0;
    if (lLocked !== rLocked) {
      const otherHolds = lLocked ? rightHoldIds : leftHoldIds;
      const otherBox = lLocked ? knots[j].right : knots[j].left;
      if (!(j > 0 && otherHolds[j - 1] > 0 && otherBox.regime === 'ACTIVE_TRANSITION')) projectSideAgainstLocked(lLocked ? 'left' : 'right', j);
    } else if (lLocked && rLocked) {
      const lB = knots[j].left, rB = knots[j].right;
      const lIds = leftHoldIds[j] > 0 ? leftHoldIds : leftReattackIds;
      const rIds = rightHoldIds[j] > 0 ? rightHoldIds : rightReattackIds;
      if (
        leftHoldIds[j] > 0 && rightHoldIds[j] > 0 &&
        Math.abs(lB.preferredY - rB.preferredY) < 0.24 &&
        rB.preferredX - lB.preferredX < MIN_PALM_SEPARATION_X &&
        lB.preferredY > WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET + 0.22
      ) {
        const [qStart, qEnd] = findGroupRange(rIds, n, j);
        const dropY = Math.max(rB.y[0], WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET), dropZ = clampNumber(rB.z[1], rB.z[0], rB.z[1]);
        for (let q = qStart; q <= qEnd; q++) {
          knots[q].right.preferredY = clampNumber(dropY, knots[q].right.y[0], knots[q].right.y[1]);
          knots[q].right.preferredZ = clampNumber(dropZ, knots[q].right.z[0], knots[q].right.z[1]);
        }
      } else if (rB.preferredX - lB.preferredX < 1.50 && (lB.activeNotes.length > 0 || rB.activeNotes.length > 0)) {
        const hit = evalPairClearance(lB, rB);
        if (hit.worstPen > 0.003) {
          const lRoom = lB.y[1] - lB.preferredY, rRoom = rB.y[1] - rB.preferredY;
          const liftR =
            Math.abs(rRoom - lRoom) > 0.08 ? rRoom > lRoom
            : Math.abs(rB.preferredZ - lB.preferredZ) > 0.12 ? rB.preferredZ < lB.preferredZ
            : rB.preferredY >= lB.preferredY;
          const liftStep = Math.min(0.28, hit.worstPen + 0.06);
          const liftSide: Hand = liftR ? 'right' : 'left', liftB = liftR ? rB : lB;
          const [qStart, qEnd] = findGroupRange(liftR ? rIds : lIds, n, j);
          let groupZLo = -Infinity, groupZHi = Infinity;
          for (let q = qStart; q <= qEnd; q++) {
            const b = knotBox(knots[q], liftSide);
            if (b.activeNotes.length > 0) { groupZLo = Math.max(groupZLo, b.z[0]); groupZHi = Math.min(groupZHi, b.z[1]); }
          }
          const targetZ = groupZLo <= groupZHi ? clampNumber(liftB.preferredZ - liftStep * 0.45, groupZLo, groupZHi) : liftB.preferredZ;
          let groupCapY = WHITE_KEY_TOP_Y + 1.15;
          for (let q = qStart; q <= qEnd; q++) {
            const b = knotBox(knots[q], liftSide);
            if (b.activeNotes.length > 0) {
              groupCapY = Math.min(groupCapY, b.y[1], computeSafeActiveYMax(liftSide, b.activeNotes, b.preferredX, targetZ, b.preferredSpreadX, b.preferredYaw));
            }
          }
          const targetY = Math.max(liftB.preferredY, Math.min(liftB.preferredY + liftStep, groupCapY));
          if (targetY > liftB.preferredY + 1e-4 || targetZ < liftB.preferredZ - 1e-4) {
            for (let q = qStart; q <= qEnd; q++) {
              const b = knotBox(knots[q], liftSide);
              b.preferredY = Math.max(b.preferredY, targetY); b.y = expandBounds(b.y, b.preferredY);
              b.preferredZ = Math.min(b.preferredZ, targetZ); b.z = expandBounds(b.z, b.preferredZ);
            }
          }
        }
      }
    }
  }

  for (const side of ['left', 'right'] as const) {
    const isLeft = side === 'left', adjMap = idleAdj[isLeft ? 0 : 1];
    if (!adjMap || adjMap.size === 0) continue;
    forEachGroup(isLeft ? leftIdleHoldIds : rightIdleHoldIds, n, (k, end, ig) => {
      const adj = adjMap.get(ig);
      if (!adj) return;
      const bNext = end + 1 < n ? knotBox(knots[end + 1], side) : null;
      const idleEnd = bNext && bNext.activeNotes.length === 0 && (bNext.regime === 'ACTIVE_TRANSITION' || bNext.regime === 'END_TAIL') ? end + 1 : end;
      const bFirst = knotBox(knots[k], side);
      const finX = isLeft ? Math.min(bFirst.preferredX, adj.x) : Math.max(bFirst.preferredX, adj.x);
      const finY = Math.max(bFirst.preferredY, adj.y), finZ = Math.max(bFirst.preferredZ, adj.z);
      for (let j = k; j <= idleEnd; j++) {
        const b = knotBox(knots[j], side);
        includeXYZBounds(b, finX, finY, finZ);
        b.preferredX = finX; b.preferredY = finY; b.preferredZ = finZ; b.preferredYaw = 0;
      }
    });
  }
}

function spliceInterKnotTop(
  knots: FeasibleCorridorKnot[], eb: number, secPerBeat: number, leftIntervals: readonly HandIntervalMeta[], rightIntervals: readonly HandIntervalMeta[],
): number {
  let ins = 1;
  while (ins < knots.length && knots[ins].beat < eb) ins++;
  const prevK = knots[Math.max(0, ins - 1)], nextK = knots[Math.min(knots.length - 1, ins)];
  const alpha = clampNumber((eb - prevK.beat) / Math.max(1e-5, nextK.beat - prevK.beat), 0, 1);
  const buildClone = (a: HandCorridorBox, b: HandCorridorBox, iv: HandIntervalMeta | null): HandCorridorBox => {
    const dst: HandCorridorBox = { ...a };
    const isLocked =
      iv !== null &&
      (iv.regime === 'SUSTAIN_LOCK' ||
        iv.regime === 'SAME_KEY_REATTACK' ||
        (iv.idleHoldGroupId ?? -1) > 0 ||
        (iv.regime === 'IDLE_PARK' && a.preferredX === b.preferredX));
    if (iv !== null) { dst.activeNotes = iv.activeNotes; dst.regime = iv.regime; dst.holdLock = iv.regime === 'SUSTAIN_LOCK' || iv.regime === 'SAME_KEY_REATTACK'; }
    if (isLocked) return dst;
    const px = lerpNumber(a.preferredX, b.preferredX, alpha), py = lerpNumber(a.preferredY, b.preferredY, alpha), pz = lerpNumber(a.preferredZ, b.preferredZ, alpha);
    const active = iv !== null && iv.activeNotes.length > 0;
    dst.preferredX = dst.plannedX = active ? clampNumber(px, a.x[0], a.x[1]) : px;
    dst.preferredY = active ? clampNumber(py, a.y[0], a.y[1]) : py;
    dst.preferredZ = active ? clampNumber(pz, a.z[0], a.z[1]) : pz;
    const rawSp = lerpNumber(a.preferredSpreadX, b.preferredSpreadX, alpha);
    const rawYaw = lerpNumber(a.preferredYaw, b.preferredYaw, alpha);
    dst.preferredSpreadX = active ? clampNumber(rawSp, a.spreadX[0], a.spreadX[1]) : rawSp;
    dst.preferredYaw = active ? clampNumber(rawYaw, a.yaw[0], a.yaw[1]) : rawYaw;
    dst.preferredPitch = lerpNumber(a.preferredPitch, b.preferredPitch, alpha);
    dst.preferredRoll = lerpNumber(a.preferredRoll, b.preferredRoll, alpha);
    if (!active) includeXYZBounds(dst, px, py, pz);
    return dst;
  };
  knots.splice(ins, 0, {
    beat: eb,
    timeSec: eb * secPerBeat,
    left: buildClone(prevK.left, nextK.left, findIntervalAtBeatTop(leftIntervals, eb)),
    right: buildClone(prevK.right, nextK.right, findIntervalAtBeatTop(rightIntervals, eb)),
  });
  return ins;
}

function archUncrossingFlightsTop(
  knots: FeasibleCorridorKnot[], leftIntervals: readonly HandIntervalMeta[], rightIntervals: readonly HandIntervalMeta[], bothHandsPresent: boolean, secPerBeat: number,
): void {
  if (!bothHandsPresent || knots.length < 3) return;
  for (const [side, intervals] of [['left', leftIntervals], ['right', rightIntervals]] as const) {
    const isLeft = side === 'left';
    let kSearch = 0;
    for (let i = 0; i < intervals.length; i++) {
      const iv = intervals[i];
      if (iv.activeNotes.length > 0 || (iv.regime !== 'IDLE_PARK' && iv.regime !== 'ACTIVE_TRANSITION') || (iv.idleHoldGroupId ?? -1) > 0) continue;
      const spanSec = (iv.endBeat - iv.startBeat) * secPerBeat;
      if (spanSec < 0.035) continue;

      while (kSearch + 1 < knots.length && knots[kSearch].beat < iv.startBeat - 1.5e-3) kSearch++;
      let kStart = kSearch;
      while (kStart > 0 && knots[kStart].beat > iv.startBeat + 1.5e-3) kStart--;
      while (kStart + 1 < knots.length && knots[kStart].beat < iv.startBeat - 1.5e-3) kStart++;
      let kEnd = kStart;
      while (kEnd + 1 < knots.length && knots[kEnd].beat < iv.endBeat - 1.5e-3) kEnd++;
      if (kEnd <= kStart) continue;

      const b0 = knotBox(knots[kStart], side), b1 = knotBox(knots[kEnd], side);
      const o0 = otherKnotBox(knots[kStart], side), o1 = otherKnotBox(knots[kEnd], side);
      const gap0 = isLeft ? o0.preferredX - b0.preferredX : b0.preferredX - o0.preferredX;
      const gap1 = isLeft ? o1.preferredX - b1.preferredX : b1.preferredX - o1.preferredX;
      const flightDist = Math.abs(b1.preferredX - b0.preferredX);
      let crossesOpp =
        (gap0 <= 0.38) !== (gap1 <= 0.38) ||
        (gap0 <= 0.38 && gap1 <= 0.38 && flightDist > WHITE_KEY_PITCH * 2.0) ||
        (Math.min(gap0, gap1) < 0.20 && flightDist > WHITE_KEY_PITCH * 1.5);
      if (!crossesOpp && flightDist > WHITE_KEY_PITCH * 2.0 && Math.min(gap0, gap1) < 0.65) {
        const minFX = Math.min(b0.preferredX, b1.preferredX) - 0.35, maxFX = Math.max(b0.preferredX, b1.preferredX) + 0.35;
        for (let k = kStart + 1; k < kEnd; k++) {
          const ox = otherKnotBox(knots[k], side).preferredX;
          if (ox >= minFX && ox <= maxFX) { crossesOpp = true; break; }
        }
      }
      if (!crossesOpp) continue;

      const startBeat = knots[kStart].beat, endBeat = knots[kEnd].beat, span = Math.max(1e-4, endBeat - startBeat);
      for (const frac of spanSec >= 0.07 ? [0.25, 0.5, 0.75] : [0.5]) {
        const eb = lerpNumber(startBeat, endBeat, frac);
        let exists = false;
        for (let k = kStart; k <= kEnd; k++) {
          if (Math.abs(knots[k].beat - eb) < 2e-3) { exists = true; break; }
        }
        if (!exists) {
          spliceInterKnotTop(knots, eb, secPerBeat, leftIntervals, rightIntervals);
          kEnd++;
        }
      }

      const oMid = otherKnotBox(knots[(kStart + kEnd) >> 1], side);
      let minNearOppY = Infinity;
      for (let k = kStart + 1; k < kEnd; k++) {
        const uk = clampNumber((knots[k].beat - startBeat) / span, 0, 1);
        const smoothXk = lerpNumber(b0.preferredX, b1.preferredX, smoothstepNumber(uk, 0, 1));
        const ok = otherKnotBox(knots[k], side);
        if (Math.abs(ok.preferredX - smoothXk) < 1.35) {
          minNearOppY = Math.min(minNearOppY, ok.preferredY);
        }
      }
      if (!Number.isFinite(minNearOppY)) minNearOppY = o0.preferredY;
      const isDepartingLower =
        b0.preferredY < o0.preferredY - 0.12 &&
        gap1 > gap0 + 0.45 &&
        o0.preferredY >= WHITE_KEY_TOP_Y + 0.68;
      const goUnder =
        (b0.preferredY < o0.preferredY - 0.15 && minNearOppY >= WHITE_KEY_TOP_Y + 0.78) ||
        isDepartingLower ||
        (oMid.activeNotes.length === 0 && oMid.preferredY > Math.max(o0.preferredY, o1.preferredY) + 0.18);
      const isDelayedApproach = !goUnder && gap0 > 0.50 && gap1 <= 0.38 && spanSec >= 0.35;
      const maxUpperY = isDelayedApproach ? WHITE_KEY_TOP_Y + 1.18 : WHITE_KEY_TOP_Y + 1.48;

      for (let k = kStart + 1; k < kEnd; k++) {
        if (knots[k].beat <= startBeat + 1e-4 || knots[k].beat >= endBeat - 1e-4) continue;
        const b = knotBox(knots[k], side);
        if (b.activeNotes.length > 0) continue;
        const o = otherKnotBox(knots[k], side);
        const u = clampNumber((knots[k].beat - startBeat) / span, 0, 1);
        const uEff = isDelayedApproach ? clampNumber((u - 0.30) / 0.70, 0, 1) : u;
        const s = smoothstepNumber(uEff, 0, 1);
        const arch = Math.sin(Math.PI * uEff);
        const smoothX = lerpNumber(b0.preferredX, b1.preferredX, s), baseY = lerpNumber(b0.preferredY, b1.preferredY, s);
        const clearY = goUnder
          ? Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, Math.min(baseY, o.preferredY - 0.35))
          : Math.min(Math.max(baseY + 0.80 * arch, o.preferredY + 0.72 * arch), maxUpperY);
        const clearZ = clampNumber(lerpNumber(b0.preferredZ, b1.preferredZ, s) + (goUnder ? 0.28 : -0.22) * arch, KEY_BACK_Z + 0.85, KEY_FRONT_Z + 1.45);
        b.preferredX = b.plannedX = smoothX; b.preferredY = clearY; b.preferredZ = clearZ; b.preferredYaw = 0;
        includeXYZBounds(b, smoothX, clearY, clearZ);
      }
      kSearch = kEnd;
    }
  }
}

function setTailKnotPose(
  b: HandCorridorBox, x: number, y: number, z: number, spreadX: number, yaw: number, pitch: number, roll: number,
): void {
  b.preferredX = b.plannedX = x; b.x = [x, x];
  b.preferredY = y; b.y = expandBounds(b.y, y);
  b.preferredZ = z; b.z = expandBounds(b.z, z);
  b.preferredSpreadX = spreadX; b.preferredYaw = yaw; b.preferredPitch = pitch; b.preferredRoll = roll;
}

function smoothEndTailKnotsPairTop(
  knots: FeasibleCorridorKnot[], leftIntervals: readonly HandIntervalMeta[], rightIntervals: readonly HandIntervalMeta[],
  bothHandsPresent: boolean, songEndBeat: number, lastReleaseBeat: number, tailEndBeat: number, secPerBeat: number,
): void {
  const sides: readonly Hand[] = ['left', 'right'];
  const ivLists = [leftIntervals, rightIntervals] as const;
  const findAnchorIdx = (startBeat: number): number => (Number.isFinite(startBeat) ? knots.findIndex((k) => k.beat >= startBeat - 1.5e-3) : -1);

  const anchorIdx = [-1, -1];
  for (let s = 0; s < 2; s++) {
    const tailIv = ivLists[s].find((iv) => iv.regime === 'END_TAIL');
    anchorIdx[s] = tailIv ? findAnchorIdx(tailIv.startBeat) : -1;
    if (anchorIdx[s] > 0 && !tailIv?.isEndTailHold) {
      const anchor = knotBox(knots[anchorIdx[s]], sides[s]), prev = knotBox(knots[anchorIdx[s] - 1], sides[s]);
      if (prev.activeNotes.length > 0 || prev.regime === 'IDLE_PARK') {
        anchor.preferredX = prev.preferredX; anchor.plannedX = prev.plannedX; anchor.x = [prev.preferredX, prev.preferredX];
        anchor.preferredY = prev.preferredY; anchor.preferredZ = prev.preferredZ;
        anchor.preferredSpreadX = prev.preferredSpreadX; anchor.preferredYaw = prev.preferredYaw;
        anchor.preferredPitch = prev.preferredPitch; anchor.preferredRoll = prev.preferredRoll;
      }
    }
  }
  const hasL = anchorIdx[0] > 0, hasR = anchorIdx[1] > 0;
  if (!hasL && !hasR) return;

  const endRefBeat = Math.max(songEndBeat, lastReleaseBeat);
  const startBeats = anchorIdx.map((idx) =>
    idx <= 0 ? endRefBeat : (endRefBeat - knots[idx].beat) * secPerBeat >= 0.35 ? Math.max(knots[idx].beat, endRefBeat) : knots[idx].beat,
  );

  type EarlyYield = { active: boolean; settleBeat: number; parkX: number; crossed: boolean };
  const yields: EarlyYield[] = [0, 1].map((s) => {
    const idx = anchorIdx[s], startBeat = startBeats[s], side = sides[s], isLeft = s === 0;
    const none: EarlyYield = { active: false, settleBeat: NaN, parkX: NaN, crossed: false };
    if (idx <= 0 || !bothHandsPresent || (startBeat - knots[idx].beat) * secPerBeat < 0.35) return none;
    const rawStart = knots[idx].beat, baseAnchorX = knotBox(knots[idx], side).preferredX;
    let oppMinX = Infinity, oppMaxX = -Infinity;
    for (let k = idx + 1; k < knots.length && knots[k].beat <= startBeat + BEAT_EPS; k++) {
      const o = otherKnotBox(knots[k], side);
      if (o.activeNotes.length > 0) { oppMinX = Math.min(oppMinX, o.preferredX); oppMaxX = Math.max(oppMaxX, o.preferredX); }
    }
    if (!Number.isFinite(oppMinX) || baseAnchorX <= oppMinX - (MIN_PALM_SEPARATION_X + 0.25) || baseAnchorX >= oppMaxX + (MIN_PALM_SEPARATION_X + 0.25)) return none;
    const leftCandX = Math.max(KEY_MIN_X - 0.35, oppMinX - MIN_PALM_SEPARATION_X - 0.08);
    const rightCandX = Math.min(KEY_MAX_X + 0.35, oppMaxX + MIN_PALM_SEPARATION_X + 0.08);
    const normalCandX = isLeft ? Math.min(baseAnchorX, leftCandX) : Math.max(baseAnchorX, rightCandX);
    const crossedCandX = isLeft ? Math.max(baseAnchorX, rightCandX) : Math.min(baseAnchorX, leftCandX);
    const parkX = Math.abs(crossedCandX - baseAnchorX) < Math.abs(normalCandX - baseAnchorX) - 0.4 ? crossedCandX : normalCandX;
    if (Math.abs(parkX - baseAnchorX) < 0.05) return none;
    const yieldKeys = Math.abs(parkX - baseAnchorX) / WHITE_KEY_PITCH;
    const settleSec = yieldKeys > 5 ? clampNumber((1.25 * yieldKeys) / 48, 0.09, 0.15) : clampNumber((1.25 * yieldKeys) / 50, 0.055, 0.085);
    const o0 = otherKnotBox(knots[idx], side);
    return {
      active: true,
      settleBeat: Math.min(startBeat, rawStart + settleSec / secPerBeat),
      parkX,
      crossed: isLeft ? o0.preferredX < baseAnchorX + 0.20 : o0.preferredX > baseAnchorX - 0.20,
    };
  });

  if (yields[0].active || yields[1].active) {
    const anchorBeats = [hasL ? knots[anchorIdx[0]].beat : NaN, hasR ? knots[anchorIdx[1]].beat : NaN];
    const spliceIfMissing = (eb: number): void => {
      if (Number.isFinite(eb) && eb > 0 && eb < tailEndBeat - 1e-3 && !knots.some((k) => Math.abs(k.beat - eb) < 1e-3)) {
        spliceInterKnotTop(knots, eb, secPerBeat, leftIntervals, rightIntervals);
      }
    };
    for (let s = 0; s < 2; s++) {
      if (yields[s].active) {
        spliceIfMissing(yields[s].settleBeat);
        if (yields[s].crossed) spliceIfMissing(0.5 * (anchorBeats[s] + yields[s].settleBeat));
      }
    }
    for (let s = 0; s < 2; s++) if (anchorIdx[s] > 0) anchorIdx[s] = findAnchorIdx(anchorBeats[s]);
  }

  const anchors = [hasL ? knots[anchorIdx[0]].left : knots[knots.length - 1].left, hasR ? knots[anchorIdx[1]].right : knots[knots.length - 1].right];
  const preTailX = [yields[0].active ? yields[0].parkX : anchors[0].preferredX, yields[1].active ? yields[1].parkX : anchors[1].preferredX];
  const startGap = preTailX[1] - preTailX[0];
  const useArch = bothHandsPresent && hasL && hasR && startGap < BOTH_IDLE_PALM_SEPARATION_X - 0.05;
  const settleEndBeats = startBeats.map((sb) => Math.min(tailEndBeat, Math.max(sb + END_TAIL_SEC / secPerBeat, endRefBeat + END_TAIL_SEC / secPerBeat)));

  const maxTravel = WHITE_KEY_PITCH * 5.2;
  const targetX = [
    hasL ? clampNumber(-BOTH_IDLE_PALM_SEPARATION_X * 0.5, preTailX[0] - maxTravel, preTailX[0] + maxTravel) : knots[knots.length - 1].left.preferredX,
    hasR ? clampNumber(BOTH_IDLE_PALM_SEPARATION_X * 0.5, preTailX[1] - maxTravel, preTailX[1] + maxTravel) : knots[knots.length - 1].right.preferredX,
  ];
  if (bothHandsPresent && targetX[1] - targetX[0] < BOTH_IDLE_PALM_SEPARATION_X) {
    if (hasL && hasR) {
      const midStart = 0.5 * (preTailX[0] + preTailX[1]);
      const centerTarget = clampNumber(0, midStart - WHITE_KEY_PITCH * 2.4, midStart + WHITE_KEY_PITCH * 2.4);
      targetX[0] = clampNumber(centerTarget - (BOTH_IDLE_PALM_SEPARATION_X * 0.5 + 0.02), KEY_MIN_X - 0.35, KEY_MAX_X + 0.35 - BOTH_IDLE_PALM_SEPARATION_X);
      targetX[1] = targetX[0] + BOTH_IDLE_PALM_SEPARATION_X + 0.04;
    } else if (hasL) targetX[0] = Math.min(targetX[0], targetX[1] - BOTH_IDLE_PALM_SEPARATION_X);
    else if (hasR) targetX[1] = Math.max(targetX[1], targetX[0] + BOTH_IDLE_PALM_SEPARATION_X);
  }

  const upperIsLeft = anchors[0].preferredY >= anchors[1].preferredY - 0.02;
  const archHeight = startGap < 0.20 ? 0.92 : 0.64;
  const sharedStartBeat = Math.max(startBeats[0], startBeats[1]), sharedEndBeat = Math.max(settleEndBeats[0], settleEndBeats[1]);
  const minSpliceBeat = Math.max(hasL ? knots[anchorIdx[0]].beat : 0, hasR ? knots[anchorIdx[1]].beat : 0);

  const templateL = knots[knots.length - 1].left, templateR = knots[knots.length - 1].right;
  const extraBeats: number[] = [];
  const pushIfMissing = (b: number): void => {
    if (
      Number.isFinite(b) && b > minSpliceBeat + 1e-3 && b < tailEndBeat - 1e-3 &&
      !knots.some((k) => Math.abs(k.beat - b) < 1e-3) &&
      !extraBeats.some((e) => Math.abs(e - b) < 1e-3)
    ) {
      extraBeats.push(b);
    }
  };
  if (hasL) pushIfMissing(startBeats[0]);
  if (hasR) pushIfMissing(startBeats[1]);
  if (useArch && sharedEndBeat - sharedStartBeat > 0.05 / secPerBeat) {
    for (const frac of [0.15, 0.30, 0.50, 0.70, 0.85]) pushIfMissing(lerpNumber(sharedStartBeat, sharedEndBeat, frac));
  }
  if (extraBeats.length > 0) {
    const anchorBeats = [hasL ? knots[anchorIdx[0]].beat : NaN, hasR ? knots[anchorIdx[1]].beat : NaN];
    for (const eb of extraBeats) {
      let ins = knots.length;
      while (ins > 0 && knots[ins - 1].beat > eb) ins--;
      knots.splice(ins, 0, { beat: eb, timeSec: eb * secPerBeat, left: { ...templateL }, right: { ...templateR } });
    }
    for (let s = 0; s < 2; s++) if (anchorIdx[s] > 0) anchorIdx[s] = findAnchorIdx(anchorBeats[s]);
  }

  for (let sIdx = 0; sIdx < 2; sIdx++) {
    const aIdx = anchorIdx[sIdx];
    if (aIdx <= 0) continue;
    const side = sides[sIdx], anchor = anchors[sIdx], startBeat = startBeats[sIdx], yld = yields[sIdx];
    const rawStartBeat = knots[aIdx].beat, finalBx = knotBox(knots[knots.length - 1], side);
    const targetY = finalBx.preferredY, targetZ = finalBx.preferredZ;
    const parkX = yld.active ? yld.parkX : anchor.preferredX;
    const parkY = yld.active ? targetY : anchor.preferredY, parkZ = yld.active ? targetZ : anchor.preferredZ;
    const parkSpread = yld.active ? 1.0 : anchor.preferredSpreadX, parkYaw = yld.active ? 0 : anchor.preferredYaw;
    const parkPitch = yld.active ? 0 : anchor.preferredPitch, parkRoll = yld.active ? 0 : anchor.preferredRoll;
    const yldSpan = yld.active ? Math.max(1e-4, yld.settleBeat - rawStartBeat) : 1;
    const span = Math.max(1e-4, settleEndBeats[sIdx] - startBeat);
    const isUpper = useArch && (sIdx === 0 ? upperIsLeft : !upperIsLeft), isLower = useArch && !isUpper;

    for (let k = aIdx + 1; k < knots.length; k++) {
      const b = knotBox(knots[k], side), kb = knots[k].beat;
      if (kb <= startBeat + BEAT_EPS) {
        if (yld.active && kb < yld.settleBeat - BEAT_EPS) {
          const uY = clampNumber((kb - rawStartBeat) / yldSpan, 0, 1), sY = smoothstepNumber(uY, 0, 1);
          setTailKnotPose(
            b, lerpNumber(anchor.preferredX, parkX, sY), lerpNumber(anchor.preferredY, parkY, sY) + (yld.crossed ? 0.55 * Math.sin(Math.PI * uY) : 0),
            lerpNumber(anchor.preferredZ, parkZ, sY), lerpNumber(anchor.preferredSpreadX, parkSpread, sY), lerpNumber(anchor.preferredYaw, parkYaw, sY),
            lerpNumber(anchor.preferredPitch, parkPitch, sY), lerpNumber(anchor.preferredRoll, parkRoll, sY),
          );
        } else {
          setTailKnotPose(b, parkX, parkY, parkZ, parkSpread, parkYaw, parkPitch, parkRoll);
        }
        continue;
      }
      const u = clampNumber((kb - startBeat) / span, 0, 1), s = smoothstepNumber(u, 0, 1);
      const xS = useArch && startGap < 0.20 ? smoothstepNumber(u, 0.16, 0.90) : s;
      const archRaw = useArch ? Math.sin(Math.PI * u) : 0;
      const arch = useArch && startGap < 0.20 ? Math.pow(Math.max(0, archRaw), 0.55) : archRaw;
      setTailKnotPose(
        b, lerpNumber(parkX, targetX[sIdx], xS), lerpNumber(parkY, targetY, s) + (isUpper ? archHeight * arch : 0),
        lerpNumber(parkZ, targetZ, s) + (isUpper ? -0.24 * arch : isLower ? 0.12 * arch : 0),
        lerpNumber(parkSpread, 1.0, s), lerpNumber(parkYaw, 0, s), lerpNumber(parkPitch, 0, s), lerpNumber(parkRoll, 0, s),
      );
    }
  }
}

function mergeKnotBeatsTop(lIvs: readonly HandIntervalMeta[], rIvs: readonly HandIntervalMeta[], tailEndBeat: number): number[] {
  const beats: number[] = [0];
  let li = 0, lPhase = 0, ri = 0, rPhase = 0;
  while (li < lIvs.length || ri < rIvs.length) {
    const lb = li < lIvs.length ? (lPhase === 0 ? lIvs[li].startBeat : lIvs[li].endBeat) : Infinity;
    const rb = ri < rIvs.length ? (rPhase === 0 ? rIvs[ri].startBeat : rIvs[ri].endBeat) : Infinity;
    if (lb <= rb) {
      if (lb - beats[beats.length - 1] > 1e-5) beats.push(lb);
      if (lPhase === 0) lPhase = 1; else { lPhase = 0; li++; }
    } else {
      if (rb - beats[beats.length - 1] > 1e-5) beats.push(rb);
      if (rPhase === 0) rPhase = 1; else { rPhase = 0; ri++; }
    }
  }
  if (tailEndBeat - beats[beats.length - 1] > 1e-5) beats.push(tailEndBeat);
  return beats;
}

function buildCorridorKnotsTop(
  beats: readonly number[], leftBuilt: ReturnType<typeof buildHandIntervals>, rightBuilt: ReturnType<typeof buildHandIntervals>,
  bothHandsPresent: boolean, secPerBeat: number,
): FeasibleCorridorKnot[] {
  const knots: FeasibleCorridorKnot[] = [];
  ensureKnotScratch(beats.length);
  knotLeftSubRelease.fill(0, 0, beats.length);
  knotRightSubRelease.fill(0, 0, beats.length);

  const ptrs = [0, 0], prevPtrs = [-1, -1];
  const prevBoxes: [HandCorridorBox | null, HandCorridorBox | null] = [null, null];
  const ivLists = [leftBuilt.intervals, rightBuilt.intervals] as const;
  const holdArrs = [knotLeftHold, knotRightHold] as const;
  const reattArrs = [knotLeftReattack, knotRightReattack] as const;
  const idleArrs = [knotLeftIdleHold, knotRightIdleHold] as const;
  const subArrs = [knotLeftSubRelease, knotRightSubRelease] as const;
  const sides: readonly Hand[] = ['left', 'right'];

  for (let k = 0; k < beats.length; k++) {
    const beat = beats[k], probeBeat = k + 1 < beats.length ? Math.min(beat + 1e-4, 0.5 * (beat + beats[k + 1])) : beat;
    const pairBoxes: [HandCorridorBox, HandCorridorBox] = [null!, null!];
    for (let s = 0; s < 2; s++) {
      const ivs = ivLists[s], p = (ptrs[s] = advancePtrForKnotTop(ivs, ptrs[s], beat, probeBeat, secPerBeat)), iv = ivs[p];
      holdArrs[s][k] = iv.holdGroupId; reattArrs[s][k] = iv.reattackGroupId; idleArrs[s][k] = iv.idleHoldGroupId ?? -1;
      if (iv.isSubRelease && p > 0 && ivs[p - 1].holdGroupId > 0 && Math.abs(ivs[p - 1].endBeat - beat) <= 1.5e-3) subArrs[s][k] = 1;
      if (p === prevPtrs[s] && prevBoxes[s] !== null) {
        pairBoxes[s] = { ...prevBoxes[s]! };
      } else {
        const raw = computeSingleHandCorridorBox(sides[s], beat, iv, secPerBeat);
        const isStatic = iv.activeNotes.length > 0 || (iv.idleHoldGroupId ?? -1) > 0 || (iv.regime === 'END_TAIL' && !!iv.isEndTailHold);
        if (isStatic && k + 1 < beats.length && beats[k + 1] < iv.endBeat - 1e-4) { prevBoxes[s] = raw; prevPtrs[s] = p; pairBoxes[s] = { ...raw }; }
        else { prevBoxes[s] = null; prevPtrs[s] = -1; pairBoxes[s] = raw; }
      }
    }
    if (bothHandsPresent) projectTwoHandCorridorKnot(pairBoxes[0], pairBoxes[1]);
    knots.push({ beat, timeSec: beat * secPerBeat, left: pairBoxes[0], right: pairBoxes[1] });
  }

  if (leftBuilt.extra.hasPoses !== rightBuilt.extra.hasPoses) {
    const unplayedSide: Hand = leftBuilt.extra.hasPoses ? 'right' : 'left', isLeftU = unplayedSide === 'left';
    let extOtherX = isLeftU ? Infinity : -Infinity;
    for (let k = 0; k < knots.length; k++) {
      const ob = otherKnotBox(knots[k], unplayedSide);
      if (ob.regime !== 'END_TAIL' && (isLeftU ? ob.preferredX < extOtherX : ob.preferredX > extOtherX)) extOtherX = ob.preferredX;
    }
    const basePark = (isLeftU ? -1 : 1) * BOTH_IDLE_PALM_SEPARATION_X * 0.5;
    const safePark = Number.isFinite(extOtherX)
      ? isLeftU
        ? clampNumber(Math.min(basePark, extOtherX - BOTH_IDLE_PALM_SEPARATION_X), KEY_MIN_X - 0.35, basePark)
        : clampNumber(Math.max(basePark, extOtherX + BOTH_IDLE_PALM_SEPARATION_X), basePark, KEY_MAX_X + 0.35)
      : basePark;
    for (let k = 0; k < knots.length; k++) { const ub = knotBox(knots[k], unplayedSide); ub.preferredX = ub.plannedX = safePark; ub.x = [safePark, safePark]; }
  }
  return knots;
}

// ---------------------------------------------------------------------------
// Public TrajectoryPlanner class
// ---------------------------------------------------------------------------

export class TrajectoryPlanner {
  public buildPlan(
    leftPoses: readonly PoseSegment[], rightPoses: readonly PoseSegment[], bpm: number, totalBeats: number, dynamics: readonly DynamicEvent[],
  ): TwoHandTrajectoryPlan {
    const safeBpm = Math.max(20, Number.isFinite(bpm) ? bpm : 120), secPerBeat = 60 / safeBpm;
    const cleanLeft = sanitizePoses(leftPoses), cleanRight = sanitizePoses(rightPoses);
    let lastReleaseBeat = 0;
    for (const poses of [cleanLeft, cleanRight]) for (let i = 0; i < poses.length; i++) lastReleaseBeat = maxNotesRelease(poses[i].notes, lastReleaseBeat);
    const songEndBeat = Math.max(1, Number.isFinite(totalBeats) ? totalBeats : 1, lastReleaseBeat);
    const tailEndBeat = songEndBeat + END_TAIL_SEC / secPerBeat;

    const leftBuilt = buildHandIntervals('left', cleanLeft, secPerBeat, songEndBeat, lastReleaseBeat, tailEndBeat, dynamics);
    const rightBuilt = buildHandIntervals('right', cleanRight, secPerBeat, songEndBeat, lastReleaseBeat, tailEndBeat, dynamics);
    computeIdleParkAnchorsTop('left', leftBuilt.intervals, rightBuilt.intervals, rightBuilt.extra.hasPoses, secPerBeat);
    computeIdleParkAnchorsTop('right', rightBuilt.intervals, leftBuilt.intervals, leftBuilt.extra.hasPoses, secPerBeat);

    const bothHandsPresent = leftBuilt.extra.hasPoses && rightBuilt.extra.hasPoses;
    const knots = buildCorridorKnotsTop(mergeKnotBeatsTop(leftBuilt.intervals, rightBuilt.intervals, tailEndBeat), leftBuilt, rightBuilt, bothHandsPresent, secPerBeat);

    unifyLockedSpansPassATop('left', knots, bothHandsPresent, knotLeftHold, knotLeftReattack, knotLeftIdleHold, knotLeftSubRelease);
    unifyLockedSpansPassATop('right', knots, bothHandsPresent, knotRightHold, knotRightReattack, knotRightIdleHold, knotRightSubRelease);
    projectLockedHandsPassBTop(knots, bothHandsPresent, knotLeftHold, knotRightHold, knotLeftReattack, knotRightReattack, knotLeftIdleHold, knotRightIdleHold);
    archUncrossingFlightsTop(knots, leftBuilt.intervals, rightBuilt.intervals, bothHandsPresent, secPerBeat);
    smoothEndTailKnotsPairTop(knots, leftBuilt.intervals, rightBuilt.intervals, bothHandsPresent, songEndBeat, lastReleaseBeat, tailEndBeat, secPerBeat);

    const leftTraj: SingleHandTrajectory = { hand: 'left', segments: buildOptimizedHandSegments('left', knots, leftBuilt.intervals, bothHandsPresent), knots };
    const rightTraj: SingleHandTrajectory = { hand: 'right', segments: buildOptimizedHandSegments('right', knots, rightBuilt.intervals, bothHandsPresent), knots };
    const plan: TwoHandTrajectoryPlan = {
      bpm: safeBpm, totalBeats: songEndBeat, leftPoses: cleanLeft as HandPose[], rightPoses: cleanRight as HandPose[],
      left: leftTraj, right: rightTraj, dynamics,
    };
    planExtraCache.set(plan, { secPerBeat, left: leftBuilt.extra, right: rightBuilt.extra, twoHandCoupled: bothHandsPresent });
    return plan;
  }

  public sample(
    plan: TwoHandTrajectoryPlan, hand: Hand, beat: number, isPlaying: boolean, dt: number, prevState?: TrajectoryState, showDynamics = true,
  ): TrajectoryState {
    const sign: 1 | -1 = hand === 'right' ? 1 : -1;
    const segs = (hand === 'left' ? plan.left : plan.right).segments;
    const poses = hand === 'left' ? plan.leftPoses : plan.rightPoses;
    const extra = planExtraCache.get(plan);
    const secPerBeat = extra?.secPerBeat ?? 60 / Math.max(20, plan.bpm);
    const handExtra = extra ? (hand === 'left' ? extra.left : extra.right) : undefined;

    let activeNotes: readonly PlannedNote[] = [], upcomingNotes: readonly PlannedNote[] = [];
    if (poses.length > 0) {
      const activePoseIdx = binarySearchFirst(poses, beat + BEAT_EPS, keyPoseBeat) - 1;
      if (activePoseIdx >= 0) {
        const pNotes = poses[activePoseIdx].notes, filtered: PlannedNote[] = [];
        for (let i = 0; i < pNotes.length; i++) {
          if (pNotes[i].release > beat + BEAT_EPS) {
            filtered.push(pNotes[i]);
          }
        }
        activeNotes = filtered;
        if (activePoseIdx + 1 < poses.length) upcomingNotes = poses[activePoseIdx + 1].notes;
      } else {
        upcomingNotes = poses[0].notes;
      }
    }
    const hasActive = activeNotes.length > 0;

    let x = sign * BOTH_IDLE_PALM_SEPARATION_X * 0.5, y = WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET + 0.1, z = KEY_FRONT_Z + PALM_BASE_Z_OFFSET;
    let spreadX = 1.0, yaw = 0, pitch = PALM_BASE_PITCH, roll = -sign * PALM_BASE_ROLL, expressGain = 0;
    let segRegime: TrajectoryRegime = 'END_TAIL';

    if (segs.length > 0) {
      const clampedBeat = clampNumber(beat, segs[0].startBeat, segs[segs.length - 1].endBeat);
      const seg = findSegmentAtBeat(segs, clampedBeat);
      segRegime = seg.regime;
      let s = clampNumber((clampedBeat - seg.startBeat) / Math.max(1e-6, seg.endBeat - seg.startBeat), 0, 1);
      const T = Math.max(1e-4, seg.endSec - seg.startSec);
      let effT = T, usedHoldTail = false;
      if ((seg.regime === 'SUSTAIN_LOCK' || seg.regime === 'SAME_KEY_REATTACK') && T >= 0.105 &&
          Math.abs(seg.p1[0] - seg.p0[0]) + Math.abs(seg.p1[1] - seg.p0[1]) + Math.abs(seg.p1[2] - seg.p0[2]) + Math.abs(seg.p1[4] - seg.p0[4]) > 1e-6) {
        const tailSec = Math.min(clampNumber((1.20 * (Math.abs(seg.p1[0] - seg.p0[0]) / WHITE_KEY_PITCH)) / 48, 0.06, 0.092), T * 0.72, 0.092);
        const tailStartU = Math.max(0, 1 - tailSec / T);
        s = s <= tailStartU ? 0 : clampNumber((s - tailStartU) / Math.max(1e-6, 1 - tailStartU), 0, 1);
        effT = tailSec; usedHoldTail = true;
      }
      const evalCh = (c: number) => evalQuinticHermiteChannel(seg.p0[c], seg.p1[c], seg.v0[c], seg.v1[c], seg.a0[c], seg.a1[c], T, s);
      const deltaX = seg.p1[0] - seg.p0[0], absDX = Math.abs(deltaX), avgVelX = absDX / (effT * WHITE_KEY_PITCH);
      const v0S = usedHoldTail ? 0 : seg.v0[0], v1S = usedHoldTail ? 0 : seg.v1[0];
      const sameDir = v0S * deltaX >= -1e-9 && v1S * deltaX >= -1e-9 && Math.abs(effT * v0S) <= 0.60 * absDX + 1e-9 && Math.abs(effT * v1S) <= 0.60 * absDX + 1e-9;
      if ((usedHoldTail ? avgVelX > 38 : (seg.regime === 'ACTIVE_TRANSITION' || seg.regime === 'IDLE_PARK') && avgVelX > 42) && sameDir) {
        const r = usedHoldTail ? lerpNumber(0.22, 0.10, clampNumber((avgVelX - 38) / 16, 0, 1)) : lerpNumber(0.24, 0.08, clampNumber((avgVelX - 42) / 14, 0, 1));
        x = evalSmoothCruiseX(seg.p0[0], seg.p1[0], v0S, v1S, effT, s, r);
      } else {
        x = evalCh(0);
      }
      y = evalCh(1);
      z = evalCh(2);
      spreadX = clampNumber(evalCh(3), 1.0, MAX_PALM_SPREAD_X);
      yaw = evalCh(4); pitch = evalCh(5); roll = evalCh(6);
      expressGain = clampNumber(lerpNumber(seg.p0[7], seg.p1[7], s), 0, 1);
    }

    const isEndTail = poses.length === 0 || (beat >= plan.totalBeats - BEAT_EPS && !hasActive) || segRegime === 'END_TAIL';

    let reattackLiftY = 0;
    let reattackWin: ReattackWindow | undefined;
    if (handExtra && handExtra.reattacks.length > 0) {
      let lo = 0, hi = handExtra.reattacks.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (handExtra.reattacks[mid].endBeat < beat - BEAT_EPS) lo = mid + 1;
        else hi = mid;
      }
      const cand = lo < handExtra.reattacks.length ? handExtra.reattacks[lo] : undefined;
      if (cand && beat >= cand.startBeat - BEAT_EPS && beat <= cand.endBeat + BEAT_EPS) {
        reattackWin = cand;
        const sinPi = Math.sin(Math.PI * clampNumber((beat - cand.startBeat) / Math.max(1e-5, cand.endBeat - cand.startBeat), 0, 1));
        reattackLiftY = (showDynamics ? lerpNumber(0.08, 0.22, cand.expressGain) : 0.15) * sinPi * sinPi;
      }
    }

    let weightImpulse = hasActive ? 0.45 : 0;
    if (showDynamics && !isEndTail) {
      const oIdx = handExtra ? binarySearchFirst(handExtra.onsets, beat + BEAT_EPS, keyOnsetBeat) - 1 : -1;
      const curOnset = handExtra && oIdx >= 0 && beat < handExtra.onsets[oIdx].endBeat + BEAT_EPS ? handExtra.onsets[oIdx] : undefined;
      const pIdx = handExtra ? binarySearchFirst(handExtra.preps, beat + BEAT_EPS, keyPrepAttack) : 0;
      const nextPrep = handExtra && pIdx < handExtra.preps.length ? handExtra.preps[pIdx] : undefined;

      if (isPlaying && !hasActive && nextPrep && !nextPrep.isReattack && nextPrep.gapSec >= 0.22) {
        const secToAttack = Math.max(0, (nextPrep.attackBeat - beat) * secPerBeat), prepSpanSec = Math.min(0.28, nextPrep.gapSec);
        if (secToAttack > 0 && secToAttack <= prepSpanSec) {
          const factor = Math.sin(Math.PI * Math.pow(secToAttack / prepSpanSec, 0.42)) * smoothstepNumber(nextPrep.gapSec, 0.22, 0.30);
          y += (nextPrep.expressGain > 0.65 ? 0.08 + 0.14 * nextPrep.expressGain : 0.02 + 0.03 * nextPrep.expressGain) * factor;
          pitch -= lerpNumber(0.0, 0.034, nextPrep.expressGain) * factor;
        }
      }
      if (hasActive && curOnset) {
        const gain = curOnset.expressGain, reattackDamp = curOnset.isReattack ? 0.15 : 1;
        const tailArchFade = handExtra && handExtra.finalEndBeat > 0 ? smoothstepNumber(((handExtra.finalEndBeat - beat) * secPerBeat) / 0.08, 0, 1) : 1;
        y += lerpNumber(-0.014, 0.036, gain) * tailArchFade * reattackDamp;
        if (!curOnset.hasActiveBlack && !curOnset.isReattack) {
          const rawArchZ = lerpNumber(0.04, -0.045, gain) * tailArchFade;
          z = clampNumber(z + (curOnset.hasThumbWhite || curOnset.hasInnerSemitonePair ? Math.max(0, rawArchZ) : rawArchZ), KEY_BACK_Z + 0.9, KEY_FRONT_Z + 1.38);
        }
        if (isPlaying) {
          const u = Math.max(0, (beat - curOnset.beat) * secPerBeat) / lerpNumber(0.024, 0.015, gain);
          const env = u >= 0 && u <= 10 ? u * Math.exp(1 - u) : 0;
          y -= lerpNumber(0.004, 0.052, gain) * env * reattackDamp;
          pitch += lerpNumber(0.005, 0.048, gain) * env * reattackDamp;
          weightImpulse = clampNumber(lerpNumber(0.12, 0.85, gain) * (0.28 + 0.72 * env), 0.12, 1.0);
        } else {
          weightImpulse = lerpNumber(0.12, 0.85, gain);
        }
      } else {
        weightImpulse = lerpNumber(0.0, 0.25, Number.isFinite(expressGain) ? expressGain : 0);
      }
    }
    if (!Number.isFinite(weightImpulse)) weightImpulse = hasActive ? 0.45 : 0;
    y = Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, y);

    let settled = !isPlaying;
    if (!isPlaying && prevState) {
      const rate = 1 - Math.exp(-Math.max(0, dt) / PAUSE_TAU_SEC);
      const nx = lerpNumber(prevState.x, x, rate), ny = lerpNumber(prevState.y, y, rate), nz = lerpNumber(prevState.z, z, rate);
      const ns = lerpNumber(prevState.spreadX, spreadX, rate), nyaw = lerpNumber(prevState.yaw, yaw, rate);
      const np = lerpNumber(prevState.pitch, pitch, rate), nr = lerpNumber(prevState.roll, roll, rate);
      if (
        Math.abs(x - nx) < PAUSE_SNAP_EPS && Math.abs(y - ny) < PAUSE_SNAP_EPS && Math.abs(z - nz) < PAUSE_SNAP_EPS &&
        Math.abs(spreadX - ns) < PAUSE_SNAP_EPS && Math.abs(yaw - nyaw) < PAUSE_SNAP_EPS &&
        Math.abs(pitch - np) < PAUSE_SNAP_EPS && Math.abs(roll - nr) < PAUSE_SNAP_EPS
      ) {
        settled = true;
      } else {
        x = nx; y = ny; z = nz; spreadX = ns; yaw = nyaw; pitch = np; roll = nr;
        weightImpulse = lerpNumber(prevState.weightImpulse, weightImpulse, rate);
        settled = false;
      }
    }

    const regime: TrajectoryRegime = isEndTail ? 'END_TAIL' : reattackWin ? 'SAME_KEY_REATTACK' : hasActive ? segRegime : 'IDLE_PARK';
    return { hand, beat, regime, x, y, z, spreadX, yaw, pitch, roll, expressGain, reattackLiftY, weightImpulse, settled, activeNotes, upcomingNotes };
  }
}
