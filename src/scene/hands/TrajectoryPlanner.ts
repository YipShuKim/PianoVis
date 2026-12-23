import type {
  DynamicEvent,
  DynamicMarking,
  FingerNumber,
  Hand,
  NoteEvent,
} from '../../types/piano';
import {
  BLACK_KEY_DEPTH,
  BLACK_KEY_HEIGHT,
  KEY_BACK_Z,
  KEY_FRONT_Z,
  WHITE_KEY_PITCH,
  WHITE_KEY_TOP_Y,
} from '../../utils/musicTheory';
import {
  ACTIVE_MAX_SPLAY_RAD,
  ACTIVE_TIP_Y_PAD,
  BLACK_KEY_FRONT_Z,
  BLACK_LIFT_SHIFT_MIN,
  BLACK_LIFT_SHIFT_SPAN,
  BLACK_LIFT_Y_FACTOR,
  BLACK_SHIFT_INNER_PAIR_Z,
  BLACK_SHIFT_THUMB_Z,
  BLACK_SHIFT_WIDE_Z,
  BLACK_SHIFT_Z,
  BOTH_IDLE_PALM_SEPARATION_X,
  CROSSING_LIFT_Y,
  CROSSING_LOWER_SHIFT_Z,
  CROSSING_UPPER_SHIFT_Z,
  DEFAULT_HAND_FINGER_SPECS,
  FINGER_SPREAD_X,
  HAND_SCALE,
  IDLE_YIELD_PALM_SEPARATION_X,
  KEY_MAX_X,
  KEY_MIN_X,
  MAX_COLLISION_YAW_RAD,
  MAX_PALM_SPREAD_X,
  MAX_PUSH_REACH_OFFSET_X,
  MIN_PALM_SEPARATION_X,
  PALM_BASE_PITCH,
  PALM_BASE_ROLL,
  PALM_BASE_Y_OFFSET,
  PALM_BASE_Z_OFFSET,
  PALM_CLEARANCE_MARGIN,
  PALM_FINGER_OFFSET_WEIGHT,
  PALM_MIN_Y_OFFSET,
  REACH_MAX,
  REACH_MIN,
  REST_CURVE_LOCAL,
  SIDE_CLIP_RZ,
  WHITE_STRIKE_Z_OFFSET,
  WIDE_ARCH_DROP_Y,
  WIDE_BLACK_SPAN_KEYS,
  WIDE_MID_PINKY_BIAS,
  WIDE_MID_TRIGGER_KEYS,
  WIDE_MID_W_MID,
  WIDE_MID_W_OLD,
  WIDE_SHIFT_Z,
  WIDE_SPAN_RANGE,
  WIDE_SPAN_START,
  WIDE_SPREAD_GAIN,
  getCachedKeySpecPure,
} from './handConstants';
import {
  clampNumber,
  computePalmUndersideDeficit,
  eulerYXZToQuat,
  evaluateTwoHand3DClearance,
  lerpNumber,
  localAlignedToWorld,
  smoothstepNumber,
  solveFingerIK3Joint,
} from './handIK';
import type {
  AxisBounds,
  FeasibleCorridorKnot,
  FingerIKSolveResult,
  FingerWorldChain,
  HandCorridorBox,
  HandPose,
  HandRig,
  PlannedNote,
  PoseSegment,
  SingleHandTrajectory,
  SplineChannel8,
  TrajectoryRegime,
  TrajectorySegment,
  TrajectoryState,
  TwoHandTrajectoryPlan,
} from './handTypes';

const BEAT_EPS = 1e-6;
const PAUSE_TAU_SEC = 0.012;
const PAUSE_SNAP_EPS = 1e-4;
const SUSTAIN_LOCK_MIN_SEC = 0.25;
const REATTACK_MAX_STEP_SEC = 0.45;
const IDLE_MIN_GAP_SEC = 0.52;
const IDLE_SETTLE_SEC = 0.25;
const IDLE_PREP_MAX_SEC = 0.20;
const END_TAIL_SEC = 1.5;

const MARKING_INTENSITY: Record<string, number> = {
  pppp: 0.04,
  ppp: 0.06,
  pp: 0.1,
  p: 0.25,
  mp: 0.45,
  mf: 0.62,
  f: 0.82,
  ff: 0.98,
  fff: 1.0,
  ffff: 1.0,
  fp: 0.72,
  sf: 0.9,
  sfp: 0.75,
  sfz: 0.92,
  fz: 0.9,
  rfz: 0.88,
};

function normalizeVel(v: number): number {
  if (!Number.isFinite(v)) return 0.65;
  return v > 1 ? clampNumber(v / 127, 0.05, 1) : clampNumber(v, 0.05, 1);
}

function mapDynIntensity(velocity: number): number {
  const v = normalizeVel(velocity);
  const x = clampNumber((v - 0.15) / 0.85, 0, 1);
  const s = x * x * (3 - 2 * x);
  return 0.35 * x + 0.65 * s;
}

export function getThumbMinReachForNotes(notes: readonly NoteEvent[]): number {
  let minX = Infinity;
  let maxX = -Infinity;
  let thumbX: number | null = null;
  let indexX: number | null = null;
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
    if (d12Keys > 2.25) {
      thumbMin = Math.max(REACH_MIN[1], Math.min(thumbMin, -0.45 - d12Keys));
    }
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
    const f = n.finger;
    const spec = getCachedKeySpecPure(n.midi);
    const minReach =
      f === 1 ? (spec.isBlack ? Math.max(-2.65, thumbMin) : thumbMin) : REACH_MIN[f];
    const hiSigned = rig.sign * spec.x - minReach * unit;
    const allow = Math.max(0, hiSigned - rig.sign * rawX);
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
  if (
    !upcoming ||
    upcoming === rig.poses[rig.poseIndex] ||
    upcoming.notes.length <= rig.activeNotes.length
  ) {
    return rig.activeNotes;
  }
  const secToAttack = ((upcoming.beat - currentBeat) * 60) / Math.max(1, effectiveBpm);
  if (secToAttack < 0 || secToAttack > 0.16) return rig.activeNotes;
  if (rig.activeNotes.some((an) => upcoming.notes.some((un) => un.id === an.id))) {
    return upcoming.notes;
  }
  return rig.activeNotes;
}

export function getMaxOutwardPushForRig(
  rig: Pick<HandRig, 'hasActive' | 'activeNotes' | 'poses' | 'poseIndex' | 'sign' | 'targetPalmSpreadX'>,
  rawX: number,
  isPlaying = false,
  currentBeat = 0,
  effectiveBpm = 120,
): number {
  if (!rig.hasActive || rig.activeNotes.length === 0) return MAX_PUSH_REACH_OFFSET_X;
  const spanNotes = getActiveSpanNotes(rig, isPlaying, currentBeat, effectiveBpm);
  return getMaxOutwardPushForNotes(rig, rig.activeNotes, rawX, spanNotes);
}

interface ReattackWindow {
  startBeat: number;
  endBeat: number;
  midi: number;
  finger: FingerNumber;
  expressGain: number;
}

interface OnsetMarker {
  beat: number;
  endBeat: number;
  expressGain: number;
  hasActiveBlack: boolean;
  hasThumbWhite: boolean;
  hasInnerSemitonePair: boolean;
  isReattack: boolean;
}

interface PrepWindow {
  prepStartBeat: number;
  attackBeat: number;
  gapSec: number;
  expressGain: number;
  isReattack: boolean;
}

interface HandIntervalMeta {
  startBeat: number;
  endBeat: number;
  regime: TrajectoryRegime;
  pose: HandPose | undefined;
  nextPose: HandPose | undefined;
  activeNotes: readonly PlannedNote[];
  holdGroupId: number;
  reattackGroupId: number;
  idleHoldGroupId: number;
  prepFromX: number;
  expressGain: number;
  parkX: number;
  isEndTailHold: boolean;
  isSubRelease: boolean;
  subAnchorX: number;
  subSpread: number;
}

function makeIntervalMeta(
  startBeat: number,
  endBeat: number,
  regime: TrajectoryRegime,
  pose: HandPose | undefined,
  nextPose: HandPose | undefined,
  activeNotes: readonly PlannedNote[],
  holdGroupId: number,
  reattackGroupId: number,
  idleHoldGroupId: number,
  prepFromX: number,
  expressGain: number,
  parkX: number,
  isEndTailHold: boolean,
  isSubRelease: boolean,
  subAnchorX: number,
  subSpread = NaN,
): HandIntervalMeta {
  return {
    startBeat,
    endBeat,
    regime,
    pose,
    nextPose,
    activeNotes,
    holdGroupId,
    reattackGroupId,
    idleHoldGroupId,
    prepFromX,
    expressGain,
    parkX,
    isEndTailHold,
    isSubRelease,
    subAnchorX,
    subSpread,
  };
}

interface HandPlanExtra {
  reattacks: ReattackWindow[];
  onsets: OnsetMarker[];
  preps: PrepWindow[];
  hasPoses: boolean;
  finalEndBeat: number;
}

interface PlanExtra {
  secPerBeat: number;
  left: HandPlanExtra;
  right: HandPlanExtra;
  twoHandCoupled: boolean;
}

const planExtraCache = new WeakMap<TwoHandTrajectoryPlan, PlanExtra>();

function lookupDynamicMarkingAtBeat(
  dynamics: readonly DynamicEvent[],
  beat: number,
): DynamicMarking | undefined {
  let found: DynamicMarking | undefined;
  for (let i = 0; i < dynamics.length; i++) {
    if (dynamics[i].beat <= beat + BEAT_EPS) found = dynamics[i].marking;
    else break;
  }
  return found;
}

function computeNotesExpressGain(
  notes: readonly PlannedNote[],
  dynamics: readonly DynamicEvent[],
  beat: number,
): number {
  if (notes.length === 0) return 0;
  let maxVel = 0;
  for (let i = 0; i < notes.length; i++) {
    const nv = normalizeVel(notes[i].velocity);
    if (nv > maxVel) maxVel = nv;
  }
  const noteInt = mapDynIntensity(maxVel);
  if (!dynamics.length) return noteInt;
  const mark = lookupDynamicMarkingAtBeat(dynamics, beat);
  if (!mark) return noteInt;
  const markVal = MARKING_INTENSITY[mark];
  if (typeof markVal !== 'number' || !Number.isFinite(markVal)) return noteInt;
  return 0.72 * noteInt + 0.28 * markVal;
}

const CONST_EMPTY_NOTES: readonly PlannedNote[] = [];

interface ReattackCheckResult {
  isReattack: boolean;
  repeatedMidi: number;
  nextFinger: FingerNumber;
  nextVelocity: number;
}

const scratchReattackOut: ReattackCheckResult = {
  isReattack: false,
  repeatedMidi: 0,
  nextFinger: 2,
  nextVelocity: 0.65,
};

function isSameKeyReattackTransition(
  hand: Hand,
  pose: HandPose,
  activeEnd: number,
  nextPose: HandPose,
  secPerBeat: number,
  out: ReattackCheckResult = scratchReattackOut,
): ReattackCheckResult {
  out.isReattack = false;
  out.repeatedMidi = 0;
  out.nextFinger = 2;
  out.nextVelocity = 0.65;
  const stepSec = (nextPose.beat - pose.beat) * secPerBeat;
  const gapSec = (nextPose.beat - activeEnd) * secPerBeat;
  if (stepSec > Math.max(REATTACK_MAX_STEP_SEC, 0.52) || gapSec > 0.35) {
    return out;
  }
  if (pose.notes.length === 0 || nextPose.notes.length === 0) {
    return out;
  }
  let poseHasBlack = false;
  for (let k = 0; k < pose.notes.length; k++) {
    if (getCachedKeySpecPure(pose.notes[k].midi).isBlack) {
      poseHasBlack = true;
      break;
    }
  }
  let nextHasBlack = false;
  for (let k = 0; k < nextPose.notes.length; k++) {
    if (getCachedKeySpecPure(nextPose.notes[k].midi).isBlack) {
      nextHasBlack = true;
      break;
    }
  }
  let sameSet = pose.notes.length === nextPose.notes.length;
  if (sameSet) {
    for (let x = 0; x < nextPose.notes.length; x++) {
      const xm = nextPose.notes[x].midi;
      let found = false;
      for (let y = 0; y < pose.notes.length; y++) {
        if (pose.notes[y].midi === xm) {
          found = true;
          break;
        }
      }
      if (!found) {
        sameSet = false;
        break;
      }
    }
  }
  const sameSizeSmallShift =
    pose.notes.length === nextPose.notes.length &&
    Math.abs(nextPose.x - pose.x) <= WHITE_KEY_PITCH * 0.45 &&
    poseHasBlack === nextHasBlack;
  if (!sameSet && !sameSizeSmallShift) {
    return out;
  }
  for (let i = 0; i < pose.notes.length; i++) {
    const pn = pose.notes[i];
    if (pn.release >= nextPose.beat - BEAT_EPS) continue;
    for (let j = 0; j < nextPose.notes.length; j++) {
      const mn = nextPose.notes[j];
      if (mn.midi === pn.midi && mn.id !== pn.id) {
        if (mn.finger !== pn.finger) {
          if (Math.abs(mn.finger - pn.finger) > 2) continue;
          const zProbe = poseHasBlack || nextHasBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH * 0.52 + 0.92 : KEY_FRONT_Z + 0.46;
          const yProbe = WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET;
          const cA = computePureSplayConeInterval(hand, pose.notes, MAX_PALM_SPREAD_X, 0, zProbe, yProbe);
          const cB = computePureSplayConeInterval(hand, nextPose.notes, MAX_PALM_SPREAD_X, 0, zProbe, yProbe);
          if (Math.max(cA.loX, cB.loX) > Math.min(cA.hiX, cB.hiX)) {
            continue;
          }
        }
        out.isReattack = true;
        out.repeatedMidi = mn.midi;
        out.nextFinger = mn.finger;
        out.nextVelocity = mn.velocity;
        return out;
      }
    }
  }
  return out;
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
      continue;
    }
    for (let j = 0; j < p.notes.length; j++) {
      const n = p.notes[j];
      if (
        !(n.durationBeats > 0) ||
        !(Number.isFinite(n.release) && n.release > n.startBeat) ||
        n.finger < 1 ||
        n.finger > 5
      ) {
        allValid = false;
        break;
      }
    }
    if (!allValid && !sorted) break;
  }
  if (sorted && allValid) return rawPoses as readonly HandPose[];
  const list = sorted ? rawPoses : rawPoses.slice().sort((a, b) => a.beat - b.beat);
  const out: HandPose[] = [];
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    const notes: PlannedNote[] = [];
    for (let j = 0; j < p.notes.length; j++) {
      const n = p.notes[j];
      const dur = n.durationBeats > 0 ? n.durationBeats : 0.05;
      const rel = Number.isFinite(n.release) && n.release > n.startBeat ? n.release : n.startBeat + dur;
      const f = (n.finger >= 1 && n.finger <= 5 ? n.finger : 3) as FingerNumber;
      notes.push(
        n.finger === f && n.release === rel && n.durationBeats === dur
          ? n
          : { ...n, finger: f, durationBeats: dur, release: rel },
      );
    }
    if (notes.length === 0) continue;
    out.push({ ...p, notes });
  }
  return out;
}

function computePoseWeightedX(hand: Hand, pose: HandPose): number {
  const sign: 1 | -1 = hand === 'right' ? 1 : -1;
  const notes = pose.notes;
  if (notes.length === 0) return pose.x;
  let minKeyX = Infinity;
  let maxKeyX = -Infinity;
  let weightedPalmX = 0;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const kx = getCachedKeySpecPure(n.midi).x;
    if (kx < minKeyX) minKeyX = kx;
    if (kx > maxKeyX) maxKeyX = kx;
    weightedPalmX += kx - FINGER_SPREAD_X[n.finger] * sign * PALM_FINGER_OFFSET_WEIGHT;
  }
  const spanKeys = (maxKeyX - minKeyX) / WHITE_KEY_PITCH;
  if (spanKeys > WIDE_MID_TRIGGER_KEYS && notes.length > 1) {
    const midpointX = 0.5 * (minKeyX + maxKeyX) + WIDE_MID_PINKY_BIAS * WHITE_KEY_PITCH * sign;
    weightedPalmX =
      weightedPalmX * WIDE_MID_W_OLD + midpointX * notes.length * WIDE_MID_W_MID;
  }
  return weightedPalmX / notes.length;
}

function poseHasFreshOnsetVsPrev(
  prevPose: HandPose | undefined,
  pose: HandPose,
): boolean {
  if (!prevPose) return true;
  for (let i = 0; i < pose.notes.length; i++) {
    const id = pose.notes[i].id;
    let found = false;
    for (let j = 0; j < prevPose.notes.length; j++) {
      if (prevPose.notes[j].id === id) {
        found = true;
        break;
      }
    }
    if (!found) return true;
  }
  return false;
}

function poseNeedsPreReleaseSplit(
  hand: Hand,
  pose: HandPose,
  nextPose: HandPose,
  hasActiveBlack: boolean,
): boolean {
  if (!poseHasFreshOnsetVsPrev(pose, nextPose)) return false;
  if (Math.abs(nextPose.x - pose.x) > 0.04) return true;
  if (
    Math.abs(computePoseWeightedX(hand, nextPose) - computePoseWeightedX(hand, pose)) >
    WHITE_KEY_PITCH * 0.8
  ) {
    return true;
  }
  let nextBlack = false;
  let nextThumbBlack = false;
  let curThumbBlack = false;
  for (let q = 0; q < pose.notes.length; q++) {
    const pn = pose.notes[q];
    if (pn.finger === 1 && getCachedKeySpecPure(pn.midi).isBlack) {
      curThumbBlack = true;
      break;
    }
  }
  for (let q = 0; q < nextPose.notes.length; q++) {
    const nn = nextPose.notes[q];
    if (getCachedKeySpecPure(nn.midi).isBlack) {
      nextBlack = true;
      if (nn.finger === 1) nextThumbBlack = true;
    }
  }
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
  // Collapse <45ms trailing release slivers (no fresh attacks) before a fresh attack so
  // large jumps reserve physical transition time instead of jumping in 1-2ms.
  const poses: HandPose[] = [];
  for (let i = 0; i < rawPoses.length; i++) {
    const p = rawPoses[i];
    if (i > 0 && i + 1 < rawPoses.length && poses.length > 0) {
      const prev = poses[poses.length - 1];
      const next = rawPoses[i + 1];
      const sliverSec = (next.beat - p.beat) * secPerBeat;
      if (sliverSec < 0.012) {
        let fresh = false;
        const prevNotes = prev.notes;
        for (let j = 0; j < p.notes.length; j++) {
          const nid = p.notes[j].id;
          let found = false;
          for (let q = 0; q < prevNotes.length; q++) {
            if (prevNotes[q].id === nid) {
              found = true;
              break;
            }
          }
          if (!found) {
            fresh = true;
            break;
          }
        }
        if (!fresh) continue;
      }
    }
    poses.push(p);
  }
  const intervals: HandIntervalMeta[] = [];
  const reattacks: ReattackWindow[] = [];
  const onsets: OnsetMarker[] = [];
  const preps: PrepWindow[] = [];

  if (poses.length === 0) {
    intervals.push(
      makeIntervalMeta(0, tailEndBeat, 'END_TAIL', undefined, undefined, CONST_EMPTY_NOTES, -1, -1, -1, NaN, 0, NaN, true, false, NaN),
    );
    return { intervals, extra: { reattacks, onsets, preps, hasPoses: false, finalEndBeat: 0 } };
  }

  let finalEndBeat = 0;

  let nextHoldGroup = 1;
  let nextReattackGroup = 1;
  let nextIdleHoldGroup = 1;
  let activeReattackGroup = -1;

  // Initial entry interval before poses[0].beat
  if (poses[0].beat > BEAT_EPS) {
    const firstGapSec = poses[0].beat * secPerBeat;
    const firstGain = computeNotesExpressGain(poses[0].notes, dynamics, poses[0].beat);
    if (firstGapSec > IDLE_MIN_GAP_SEC) {
      const prepBeats = Math.min(IDLE_PREP_MAX_SEC, firstGapSec * 0.55) / secPerBeat;
      const prepStart = Math.max(0, poses[0].beat - prepBeats);
      if (prepStart > BEAT_EPS) {
        intervals.push(
          makeIntervalMeta(
            0,
            prepStart,
            'IDLE_PARK',
            undefined,
            poses[0],
            CONST_EMPTY_NOTES,
            -1,
            -1,
            nextIdleHoldGroup++,
            NaN,
            0,
            poses[0].x || (hand === 'left' ? -1.4 : 0.55),
            false,
            false,
            NaN,
          ),
        );
      }
      intervals.push(
        makeIntervalMeta(
          prepStart,
          poses[0].beat,
          'ACTIVE_TRANSITION',
          undefined,
          poses[0],
          CONST_EMPTY_NOTES,
          -1,
          -1,
          -1,
          NaN,
          firstGain,
          NaN,
          false,
          false,
          NaN,
        ),
      );
      preps.push({
        prepStartBeat: prepStart,
        attackBeat: poses[0].beat,
        gapSec: firstGapSec,
        expressGain: firstGain,
        isReattack: false,
      });
    } else {
      intervals.push(
        makeIntervalMeta(
          0,
          poses[0].beat,
          'ACTIVE_TRANSITION',
          undefined,
          poses[0],
          CONST_EMPTY_NOTES,
          -1,
          -1,
          -1,
          NaN,
          firstGain,
          NaN,
          false,
          false,
          NaN,
        ),
      );
      preps.push({
        prepStartBeat: 0,
        attackBeat: poses[0].beat,
        gapSec: firstGapSec,
        expressGain: firstGain,
        isReattack: false,
      });
    }
  }

  for (let i = 0; i < poses.length; i++) {
    const pose = poses[i];
    const nextPose = i + 1 < poses.length ? poses[i + 1] : undefined;
    const nextBeat = nextPose ? nextPose.beat : Infinity;

    let activeEnd = pose.beat;
    for (let j = 0; j < pose.notes.length; j++) {
      if (pose.notes[j].release > activeEnd) activeEnd = pose.notes[j].release;
    }
    activeEnd = Math.min(activeEnd, nextBeat);
    if (activeEnd <= pose.beat + BEAT_EPS) {
      activeEnd = Math.min(nextBeat, pose.beat + 0.05);
    }

    const rawGapSec = nextPose ? Math.max(0, (nextPose.beat - activeEnd) * secPerBeat) : Infinity;
    const nextReattack = nextPose
      ? isSameKeyReattackTransition(hand, pose, activeEnd, nextPose, secPerBeat, scratchReattackOut)
      : (() => {
          scratchReattackOut.isReattack = false;
          scratchReattackOut.repeatedMidi = 0;
          scratchReattackOut.nextFinger = 2;
          scratchReattackOut.nextVelocity = 0.65;
          return scratchReattackOut;
        })();

    if (nextPose && !nextReattack.isReattack) {
      const curWX0 = computePoseWeightedX(hand, pose);
      const nxtWX0 = computePoseWeightedX(hand, nextPose);
      const jumpX = Math.max(Math.abs(nextPose.x - pose.x), Math.abs(nxtWX0 - curWX0));
      // Never shorten activeEnd earlier than real note release (contactSnapshot holds keys until n.release,
      // so emitting an early empty flight causes HandRenderer3D splay-cone clamping & post-release snaps).
      // Only absorb tiny <= 48ms empty slivers when the palm doesn't shift.
      if (jumpX <= 0.025 && rawGapSec > 0 && rawGapSec < 0.048) {
        activeEnd = nextPose.beat;
      }
    }

    const activeDurSec = (activeEnd - pose.beat) * secPerBeat;
    const expressGain = computeNotesExpressGain(pose.notes, dynamics, pose.beat);

    let hasActiveBlack = false;
    let hasThumbWhite = false;
    let hasInnerSemitonePair = false;
    for (let j = 0; j < pose.notes.length; j++) {
      const n = pose.notes[j];
      const spec = getCachedKeySpecPure(n.midi);
      if (spec.isBlack) hasActiveBlack = true;
      else if (n.finger === 1) hasThumbWhite = true;
    }
    if (hasActiveBlack && pose.notes.length >= 2) {
      for (let a = 0; a < pose.notes.length && !hasInnerSemitonePair; a++) {
        const sA = getCachedKeySpecPure(pose.notes[a].midi);
        for (let b = a + 1; b < pose.notes.length; b++) {
          const sB = getCachedKeySpecPure(pose.notes[b].midi);
          if (
            Math.abs(sB.x - sA.x) < 0.17 &&
            sA.isBlack !== sB.isBlack &&
            Math.abs(pose.notes[b].finger - pose.notes[a].finger) === 1
          ) {
            hasInnerSemitonePair = true;
            break;
          }
        }
      }
    }

    // Reattack check already computed above; enter/continue SAME_KEY_REATTACK burst
    const startsReattackGroup = nextReattack.isReattack && activeReattackGroup < 0;
    if (startsReattackGroup) {
      activeReattackGroup = nextReattackGroup++;
    }
    const curReattackGroup = activeReattackGroup;

    // Check if this is a fresh attack vs continuation of held notes
    const prevPose = i > 0 ? poses[i - 1] : undefined;
    let hasFreshAttack = false;
    let anyHeld = false;
    let freshVel = 0;
    const prevNotes = prevPose?.notes;
    for (let j = 0; j < pose.notes.length; j++) {
      const n = pose.notes[j];
      let held = false;
      if (prevNotes) {
        for (let q = 0; q < prevNotes.length; q++) {
          if (prevNotes[q].id === n.id) {
            held = true;
            break;
          }
        }
      }
      if (held) {
        anyHeld = true;
      } else {
        hasFreshAttack = true;
        const nv = normalizeVel(n.velocity);
        if (nv > freshVel) freshVel = nv;
      }
    }
    if (hasFreshAttack) {
      const onsetGain =
        freshVel > 0 && prevNotes && anyHeld
          ? computeNotesExpressGain(
              pose.notes.filter((n) => {
                for (let q = 0; q < prevNotes.length; q++) if (prevNotes[q].id === n.id) return false;
                return true;
              }),
              dynamics,
              pose.beat,
            )
          : expressGain;
      onsets.push({
        beat: pose.beat,
        endBeat: activeEnd,
        expressGain: onsetGain,
        hasActiveBlack,
        hasThumbWhite,
        hasInnerSemitonePair,
        isReattack: curReattackGroup >= 0,
      });
    }

    let splitBeats: number[] | null = null;
    if (pose.notes.length > 1 && curReattackGroup < 0) {
      const minSubBeats = 0.04 / secPerBeat;
      const minFinalSubBeats = !nextPose ? 0.25 / secPerBeat : minSubBeats;
      for (let j = 0; j < pose.notes.length; j++) {
        const r = pose.notes[j].release;
        if (r > pose.beat + minSubBeats && r < activeEnd - minFinalSubBeats) {
          if (!splitBeats) splitBeats = [r];
          else if (!splitBeats.some((b) => Math.abs(b - r) <= BEAT_EPS)) splitBeats.push(r);
        }
      }
      if (splitBeats && splitBeats.length > 1) splitBeats.sort((a, b) => a - b);
    }

    if (!splitBeats) {
      const isSustain = activeDurSec >= SUSTAIN_LOCK_MIN_SEC && curReattackGroup < 0;
      const gapAfterActiveSec = nextPose ? Math.max(0, (nextPose.beat - activeEnd) * secPerBeat) : Infinity;
      const curWXSplit = nextPose ? computePoseWeightedX(hand, pose) : pose.x;
      const nxtWXSplit = nextPose ? computePoseWeightedX(hand, nextPose) : pose.x;
      const jumpXSplit = nextPose
        ? Math.max(Math.abs(nextPose.x - pose.x), Math.abs(nxtWXSplit - curWXSplit))
        : 0;
      const jumpKeysSplit = jumpXSplit / WHITE_KEY_PITCH;
      const desiredTotalMoveSec = clampNumber((1.25 * jumpKeysSplit) / 46, 0.058, 0.12);
      const nextStartsSoon =
        !!nextPose &&
        (nextPose.beat <= activeEnd + BEAT_EPS ||
          (gapAfterActiveSec < 0.045 && jumpKeysSplit > 2.2));

      // Check if this SUSTAIN_LOCK starts directly after a disjoint or finger-substituted chord (0..35ms gap);
      // reserve a brief monotone landing transition (<= 0.055s) so HandRenderer3D's splay-cone
      // offset glides out smoothly instead of snapping in 1 frame when SUSTAIN_LOCK engages.
      let arrivalEndBeat = pose.beat;
      if (isSustain && prevPose && activeDurSec >= SUSTAIN_LOCK_MIN_SEC + 0.06) {
        let prevEnd = prevPose.beat;
        for (let q = 0; q < prevPose.notes.length; q++) {
          if (prevPose.notes[q].release > prevEnd) prevEnd = prevPose.notes[q].release;
        }
        const prevGapSec = Math.max(0, (pose.beat - Math.min(prevEnd, pose.beat)) * secPerBeat);
        const prevJumpX = Math.max(
          Math.abs(pose.x - prevPose.x),
          Math.abs(computePoseWeightedX(hand, pose) - computePoseWeightedX(hand, prevPose)),
        );
        let hasFingerSubst = !anyHeld;
        if (!hasFingerSubst) {
          for (let q = 0; q < pose.notes.length && !hasFingerSubst; q++) {
            const pn = pose.notes[q];
            for (let p2 = 0; p2 < prevPose.notes.length; p2++) {
              if (prevPose.notes[p2].midi === pn.midi && prevPose.notes[p2].finger !== pn.finger) {
                hasFingerSubst = true;
                break;
              }
            }
          }
        }
        if (hasFingerSubst && prevGapSec < 0.035 && prevJumpX > WHITE_KEY_PITCH * 0.9) {
          const arrivalSec = Math.min(
            0.055,
            activeDurSec - SUSTAIN_LOCK_MIN_SEC,
            clampNumber((prevJumpX / WHITE_KEY_PITCH) * 0.022, 0.042, 0.055),
          );
          if (arrivalSec >= 0.036) {
            arrivalEndBeat = pose.beat + arrivalSec / secPerBeat;
          }
        }
      }

      const effHoldStart = arrivalEndBeat;
      const effActiveDurSec = (activeEnd - effHoldStart) * secPerBeat;
      const doPreSplit =
        isSustain &&
        nextStartsSoon &&
        effActiveDurSec >= 0.30 &&
        !nextReattack.isReattack &&
        nextPose !== undefined &&
        poseNeedsPreReleaseSplit(hand, pose, nextPose, hasActiveBlack);

      if (arrivalEndBeat > pose.beat + BEAT_EPS) {
        intervals.push(
          makeIntervalMeta(
            pose.beat,
            arrivalEndBeat,
            'ACTIVE_TRANSITION',
            pose,
            nextPose,
            pose.notes,
            -1,
            -1,
            -1,
            NaN,
            expressGain,
            NaN,
            false,
            false,
            NaN,
          ),
        );
      }

      if (doPreSplit && nextPose) {
        const neededPreSec = Math.max(0.045, desiredTotalMoveSec - gapAfterActiveSec);
        const maxAllowedPre = Math.max(0, effActiveDurSec - SUSTAIN_LOCK_MIN_SEC);
        // Strictly <= 0.085s (< 0.10s chord-hold pre-release window) so pre-splits never cause hold jitter
        const preTransSec = Math.min(
          0.085,
          maxAllowedPre,
          Math.max(neededPreSec, Math.min(0.082, effActiveDurSec * 0.22)),
        );
        const holdEndBeat = activeEnd - preTransSec / secPerBeat;
        if (holdEndBeat > effHoldStart + BEAT_EPS && holdEndBeat < activeEnd - BEAT_EPS) {
          const holdGroupId = nextHoldGroup++;
          intervals.push(
            makeIntervalMeta(
              effHoldStart,
              holdEndBeat,
              'SUSTAIN_LOCK',
              pose,
              nextPose,
              pose.notes,
              holdGroupId,
              -1,
              -1,
              NaN,
              expressGain,
              NaN,
              false,
              false,
              NaN,
            ),
          );
          intervals.push(
            makeIntervalMeta(
              holdEndBeat,
              activeEnd,
              'ACTIVE_TRANSITION',
              pose,
              nextPose,
              pose.notes,
              -1,
              -1,
              -1,
              NaN,
              expressGain,
              NaN,
              false,
              false,
              NaN,
            ),
          );
        } else {
          intervals.push(
            makeIntervalMeta(
              effHoldStart,
              activeEnd,
              'SUSTAIN_LOCK',
              pose,
              nextPose,
              pose.notes,
              nextHoldGroup++,
              -1,
              -1,
              NaN,
              expressGain,
              NaN,
              false,
              false,
              NaN,
            ),
          );
        }
      } else {
        const holdGroupId = isSustain ? nextHoldGroup++ : -1;
        const activeRegime: TrajectoryRegime =
          curReattackGroup >= 0
            ? 'SAME_KEY_REATTACK'
            : isSustain
              ? 'SUSTAIN_LOCK'
              : 'ACTIVE_TRANSITION';

        intervals.push(
          makeIntervalMeta(
            effHoldStart,
            activeEnd,
            activeRegime,
            pose,
            nextPose,
            pose.notes,
            holdGroupId,
            curReattackGroup,
            -1,
            NaN,
            expressGain,
            NaN,
            false,
            false,
            NaN,
          ),
        );
      }
    } else {
      let curStart = pose.beat;
      for (let s = 0; s <= splitBeats.length; s++) {
        const curEnd = s < splitBeats.length ? splitBeats[s] : activeEnd;
        if (curEnd <= curStart + BEAT_EPS) continue;
        const subNotes =
          s === 0 ? pose.notes : pose.notes.filter((n) => n.release > curStart + BEAT_EPS);
        if (subNotes.length === 0) break;
        const subDurSec = (curEnd - curStart) * secPerBeat;
        const subSustain = subDurSec >= SUSTAIN_LOCK_MIN_SEC;
        const fullChord = subNotes.length === pose.notes.length;
        const subGain = fullChord ? expressGain : computeNotesExpressGain(subNotes, dynamics, curStart);
        // Preserve parent chord palm anchor & spread across ALL partial sub-releases (including single held note)
        // so lifting one finger never yanks the palm laterally while other fingers remain depressed.
        let subAnchorX = !fullChord ? pose.x : NaN;
        const subSpread = !fullChord && Number.isFinite(pose.spread) ? pose.spread : NaN;
        if (!fullChord && !subSustain && subDurSec < 0.14 && nextPose && nextPose.beat - curEnd <= 0.08 / secPerBeat) {
          let sharesWithNext = false;
          for (let q = 0; q < subNotes.length && !sharesWithNext; q++) {
            const sid = subNotes[q].id;
            for (let p2 = 0; p2 < nextPose.notes.length; p2++) {
              if (nextPose.notes[p2].id === sid) { sharesWithNext = true; break; }
            }
          }
          if (sharesWithNext) {
            subAnchorX = lerpNumber(pose.x, nextPose.x, 0.55);
          }
        }
        const nextSubNeedsSplit =
          s + 1 <= splitBeats.length && curEnd < activeEnd - BEAT_EPS
            ? false
            : !!nextPose &&
              !nextReattack.isReattack &&
              nextPose.beat <= activeEnd + BEAT_EPS &&
              poseNeedsPreReleaseSplit(hand, pose, nextPose, hasActiveBlack);
        const subRemainingSec = subDurSec;
        const subRemainingSustain = subSustain;
        if (subRemainingSustain && subRemainingSec >= 0.32 && nextSubNeedsSplit) {
          const preTransSec = Math.min(0.085, Math.max(0.055, subRemainingSec * 0.2), Math.max(0, subRemainingSec - SUSTAIN_LOCK_MIN_SEC));
          const holdEndBeat = curEnd - preTransSec / secPerBeat;
          if (holdEndBeat > curStart + BEAT_EPS && holdEndBeat < curEnd - BEAT_EPS) {
            intervals.push(
              makeIntervalMeta(
                curStart,
                holdEndBeat,
                'SUSTAIN_LOCK',
                fullChord ? pose : undefined,
                nextPose,
                subNotes,
                nextHoldGroup++,
                -1,
                -1,
                NaN,
                subGain,
                NaN,
                false,
                !fullChord,
                subAnchorX,
                subSpread,
              ),
            );
            intervals.push(
              makeIntervalMeta(
                holdEndBeat,
                curEnd,
                'ACTIVE_TRANSITION',
                fullChord ? pose : undefined,
                nextPose,
                subNotes,
                -1,
                -1,
                -1,
                NaN,
                subGain,
                NaN,
                false,
                !fullChord,
                subAnchorX,
                subSpread,
              ),
            );
            curStart = curEnd;
            continue;
          }
        }
        intervals.push(
          makeIntervalMeta(
            curStart,
            curEnd,
            subRemainingSustain ? 'SUSTAIN_LOCK' : 'ACTIVE_TRANSITION',
            fullChord ? pose : undefined,
            nextPose,
            subNotes,
            subRemainingSustain ? nextHoldGroup++ : -1,
            -1,
            -1,
            NaN,
            subGain,
            NaN,
            false,
            !fullChord,
            subAnchorX,
            subSpread,
          ),
        );
        curStart = curEnd;
      }
    }

    if (nextPose) {
      if (nextPose.beat > activeEnd + BEAT_EPS) {
        const gapBeats = nextPose.beat - activeEnd;
        const gapSec = gapBeats * secPerBeat;
        const nextGain = computeNotesExpressGain(nextPose.notes, dynamics, nextPose.beat);

        if (nextReattack.isReattack) {
          reattacks.push({
            startBeat: activeEnd,
            endBeat: nextPose.beat,
            midi: nextReattack.repeatedMidi,
            finger: nextReattack.nextFinger,
            expressGain: mapDynIntensity(nextReattack.nextVelocity),
          });
          intervals.push(
            makeIntervalMeta(
              activeEnd,
              nextPose.beat,
              'SAME_KEY_REATTACK',
              pose,
              nextPose,
              CONST_EMPTY_NOTES,
              -1,
              curReattackGroup,
              -1,
              NaN,
              mapDynIntensity(nextReattack.nextVelocity),
              NaN,
              false,
              false,
              NaN,
            ),
          );
          preps.push({
            prepStartBeat: activeEnd,
            attackBeat: nextPose.beat,
            gapSec,
            expressGain: nextGain,
            isReattack: true,
          });
        } else {
          activeReattackGroup = -1;
          const leapKeysGap =
            Math.max(
              Math.abs(nextPose.x - pose.x),
              Math.abs(computePoseWeightedX(hand, nextPose) - computePoseWeightedX(hand, pose)),
            ) / WHITE_KEY_PITCH;
          // Skip IDLE_PARK split on medium 0.52..0.78s gaps with large leaps so the hand glides smoothly in one arc
          const useIdlePark = gapSec > IDLE_MIN_GAP_SEC && !(gapSec < 0.78 && leapKeysGap > 4.0);
          if (useIdlePark) {
            const prepCapSec =
              leapKeysGap > 4.5
                ? clampNumber((1.25 * leapKeysGap) / 46, IDLE_PREP_MAX_SEC, 0.42)
                : IDLE_PREP_MAX_SEC;
            const prepSec = Math.min(prepCapSec, 0.55 * gapSec);
            const prepBeats = prepSec / secPerBeat;
            const settleCapSec = IDLE_SETTLE_SEC;
            const settleSec = Math.min(settleCapSec, gapSec * 0.36);
            const settleBeats = Math.min(settleSec / secPerBeat, Math.max(1e-4, gapBeats - prepBeats - 1e-4));
            const settleEnd = activeEnd + settleBeats;
            const prepStart = Math.max(settleEnd, nextPose.beat - prepBeats);

            intervals.push(
              makeIntervalMeta(
                activeEnd,
                settleEnd,
                'IDLE_PARK',
                pose,
                nextPose,
                CONST_EMPTY_NOTES,
                -1,
                -1,
                -1,
                NaN,
                0,
                NaN,
                false,
                false,
                NaN,
              ),
            );
            if (prepStart > settleEnd + BEAT_EPS) {
              intervals.push(
                makeIntervalMeta(
                  settleEnd,
                  prepStart,
                  'IDLE_PARK',
                  pose,
                  nextPose,
                  CONST_EMPTY_NOTES,
                  -1,
                  -1,
                  nextIdleHoldGroup++,
                  NaN,
                  0,
                  NaN,
                  false,
                  false,
                  NaN,
                ),
              );
            }
            intervals.push(
              makeIntervalMeta(
                prepStart,
                nextPose.beat,
                'ACTIVE_TRANSITION',
                pose,
                nextPose,
                CONST_EMPTY_NOTES,
                -1,
                -1,
                -1,
                NaN,
                nextGain,
                NaN,
                false,
                false,
                NaN,
              ),
            );
            preps.push({
              prepStartBeat: prepStart,
              attackBeat: nextPose.beat,
              gapSec,
              expressGain: nextGain,
              isReattack: false,
            });
          } else {
            intervals.push(
              makeIntervalMeta(
                activeEnd,
                nextPose.beat,
                'ACTIVE_TRANSITION',
                pose,
                nextPose,
                CONST_EMPTY_NOTES,
                -1,
                -1,
                -1,
                NaN,
                nextGain,
                NaN,
                false,
                false,
                NaN,
              ),
            );
            preps.push({
              prepStartBeat: activeEnd,
              attackBeat: nextPose.beat,
              gapSec,
              expressGain: nextGain,
              isReattack: false,
            });
          }
        }
      } else {
        if (!nextReattack.isReattack) {
          activeReattackGroup = -1;
        }
      }
    } else {
      activeReattackGroup = -1;
      // Last pose -> settle cleanly as IDLE_PARK only if the opposite hand keeps playing well beyond lastReleaseBeat, else END_TAIL
      const tailStart = activeEnd;
      finalEndBeat = tailStart;
      const earlyGapSec = (Math.max(tailStart, lastReleaseBeat) - tailStart) * secPerBeat;
      if (earlyGapSec > 1.2) {
        const settleEnd = Math.min(songEndBeat, tailStart + IDLE_SETTLE_SEC / secPerBeat);
        if (settleEnd > tailStart + BEAT_EPS) {
          intervals.push(
            makeIntervalMeta(
              tailStart,
              settleEnd,
              'IDLE_PARK',
              pose,
              undefined,
              CONST_EMPTY_NOTES,
              -1,
              -1,
              -1,
              NaN,
              0,
              NaN,
              false,
              false,
              NaN,
            ),
          );
        }
        if (songEndBeat > settleEnd + BEAT_EPS) {
          intervals.push(
            makeIntervalMeta(
              settleEnd,
              songEndBeat,
              'IDLE_PARK',
              pose,
              undefined,
              CONST_EMPTY_NOTES,
              -1,
              -1,
              nextIdleHoldGroup++,
              NaN,
              0,
              NaN,
              false,
              false,
              NaN,
            ),
          );
        }
        if (tailEndBeat > songEndBeat + BEAT_EPS) {
          intervals.push(
            makeIntervalMeta(
              songEndBeat,
              tailEndBeat,
              'END_TAIL',
              pose,
              undefined,
              CONST_EMPTY_NOTES,
              -1,
              -1,
              -1,
              NaN,
              0,
              NaN,
              false,
              false,
              NaN,
            ),
          );
        }
      } else {
        const tailSpanBeats = Math.max(END_TAIL_SEC / secPerBeat, tailEndBeat - tailStart);
        const easeBeats = Math.min(tailSpanBeats, Math.max(0.65 / secPerBeat, END_TAIL_SEC / secPerBeat));
        const settleEnd = Math.min(tailEndBeat, tailStart + easeBeats);
        if (settleEnd > tailStart + BEAT_EPS) {
          intervals.push(
            makeIntervalMeta(
              tailStart,
              settleEnd,
              'END_TAIL',
              pose,
              undefined,
              CONST_EMPTY_NOTES,
              -1,
              -1,
              -1,
              NaN,
              0,
              NaN,
              false,
              false,
              NaN,
            ),
          );
        }
        if (tailEndBeat > settleEnd + BEAT_EPS) {
          intervals.push(
            makeIntervalMeta(
              settleEnd,
              tailEndBeat,
              'END_TAIL',
              pose,
              undefined,
              CONST_EMPTY_NOTES,
              -1,
              -1,
              -1,
              NaN,
              0,
              NaN,
              true,
              false,
              NaN,
            ),
          );
        }
      }
    }
  }

  return { intervals, extra: { reattacks, onsets, preps, hasPoses: true, finalEndBeat } };
}

const CONST_EMPTY_X_BOUNDS: [number, number] = [KEY_MIN_X - 0.6, KEY_MAX_X + 0.6];
const CONST_IDLE_TRANS_X_BOUNDS: [number, number] = [KEY_MIN_X - 0.35, KEY_MAX_X + 0.35];
const CONST_EMPTY_Y_BOUNDS: [number, number] = [WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, WHITE_KEY_TOP_Y + 1.25];
const CONST_EMPTY_Z_BOUNDS: [number, number] = [KEY_BACK_Z + 0.85, KEY_FRONT_Z + 1.45];
const CONST_SPREAD_BOUNDS: [number, number] = [1.0, MAX_PALM_SPREAD_X];
const CONST_YAW_BOUNDS: [number, number] = [-MAX_COLLISION_YAW_RAD, MAX_COLLISION_YAW_RAD];
const CONST_PITCH_BOUNDS: [number, number] = [-0.08, 0.08];
const CONST_ROLL_BOUNDS: [number, number] = [-0.1, 0.1];
const ZERO_CHANNEL_CONST: SplineChannel8 = (() => {
  const a: SplineChannel8 = [0.5, 0, 0, 0, 0, 0, 0, 0];
  a[0] = 0;
  return a;
})();

let thomasCap = 0;
let thomasSub = new Float64Array(0);
let thomasDiag = new Float64Array(0);
let thomasSup = new Float64Array(0);
let thomasRhs = new Float64Array(0);
let thomasSol = new Float64Array(0);

function ensureThomasScratch(n: number): void {
  if (n <= thomasCap) return;
  thomasCap = Math.max(n, 256);
  thomasSub = new Float64Array(thomasCap);
  thomasDiag = new Float64Array(thomasCap);
  thomasSup = new Float64Array(thomasCap);
  thomasRhs = new Float64Array(thomasCap);
  thomasSol = new Float64Array(thomasCap);
}

const SPLAY_TAN_LO: Record<Hand, Float64Array> = {
  left: new Float64Array(12),
  right: new Float64Array(12),
};
const SPLAY_TAN_HI: Record<Hand, Float64Array> = {
  left: new Float64Array(12),
  right: new Float64Array(12),
};
for (const h of ['left', 'right'] as const) {
  const specs = DEFAULT_HAND_FINGER_SPECS[h];
  for (let f = 1 as FingerNumber; f <= 5; f = (f + 1) as FingerNumber) {
    for (let blk = 0; blk <= 1; blk++) {
      const cap = ACTIVE_MAX_SPLAY_RAD[f] - (blk ? 0.025 : 0.042);
      const yLo = Math.max(-1.26, specs[f].restYaw - cap);
      const yHi = Math.min(1.26, specs[f].restYaw + cap);
      SPLAY_TAN_LO[h][f * 2 + blk] = Math.tan(yLo);
      SPLAY_TAN_HI[h][f * 2 + blk] = Math.tan(yHi);
    }
  }
}

const scratchConeOut = { loX: 0, hiX: 0 };
const scratchBoundsOut = { loX: 0, hiX: 0 };

function computeActiveXBounds(
  sign: 1 | -1,
  activeNotes: readonly PlannedNote[],
  curSpread: number,
  out: { loX: number; hiX: number },
): void {
  const unit = curSpread * WHITE_KEY_PITCH;
  const thumbMin = getThumbMinReachForNotes(activeNotes);
  let loSigned = -Infinity;
  let hiSigned = Infinity;
  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i];
    const f = n.finger;
    const spec = getCachedKeySpecPure(n.midi);
    const minReach =
      f === 1 ? (spec.isBlack ? Math.max(-2.65, thumbMin) : thumbMin) : REACH_MIN[f];
    const kx = sign * spec.x;
    const loN = kx - REACH_MAX[f] * unit;
    const hiN = kx - minReach * unit;
    if (loN > loSigned) loSigned = loN;
    if (hiN < hiSigned) hiSigned = hiN;
  }
  if (sign === 1) {
    out.loX = loSigned;
    out.hiX = hiSigned;
  } else {
    out.loX = -hiSigned;
    out.hiX = -loSigned;
  }
}

function computePureSplayConeInterval(
  hand: Hand,
  activeNotes: readonly PlannedNote[],
  spreadX: number,
  yaw: number,
  palmZ: number,
  palmY: number,
  out: { loX: number; hiX: number } = { loX: 0, hiX: 0 },
): { loX: number; hiX: number } {
  const specs = DEFAULT_HAND_FINGER_SPECS[hand];
  let loX = -Infinity;
  let hiX = Infinity;
  const cosY = yaw === 0 ? 1 : Math.cos(yaw);
  const sinY = yaw === 0 ? 0 : Math.sin(yaw);
  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i];
    const f = n.finger;
    const fSpec = specs[f];
    const kSpec = getCachedKeySpecPure(n.midi);
    const pc = ((n.midi % 12) + 12) % 12;
    const thumbCanGoDeep = pc === 0 || pc === 4 || pc === 5 || pc === 11;
    const strikeY =
      (kSpec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) - 0.06 + ACTIVE_TIP_Y_PAD[f];
    const keyFrontLim = kSpec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.055 : KEY_FRONT_Z - 0.05;
    const keyBackLim = kSpec.isBlack
      ? KEY_BACK_Z + 0.08
      : f === 1 && !thumbCanGoDeep
        ? BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.015
        : KEY_BACK_Z + 0.24;
    const strikeZ = kSpec.isBlack
      ? f === 1
        ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.06
        : KEY_BACK_Z + BLACK_KEY_DEPTH * 0.52
      : KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
    const j0xW = fSpec.j0Aligned.x * HAND_SCALE * spreadX;
    const j0yW = fSpec.j0Aligned.y * HAND_SCALE;
    const j0zW = fSpec.j0Aligned.z * HAND_SCALE;
    const totalScene = (fSpec.lengths[0] + fSpec.lengths[1] + fSpec.lengths[2]) * HAND_SCALE;
    const dy = strikeY - (palmY + j0yW);
    const maxHoriz = Math.sqrt(Math.max(0.06, totalScene * 0.94 * (totalScene * 0.94) - dy * dy));
    const j0zWorld = palmZ + j0zW * cosY - j0xW * sinY;
    const dzFront = Math.max(0.20, j0zWorld - keyFrontLim);
    const dzBack = Math.max(0.26, j0zWorld - keyBackLim);
    const dzNominal = clampNumber(j0zWorld - strikeZ, dzFront, Math.min(dzBack, maxHoriz * 0.94));
    const dzForLen = Math.min(dzNominal, maxHoriz * 0.90);
    const maxLatLen = Math.sqrt(Math.max(0.04, maxHoriz * maxHoriz - dzForLen * dzForLen));
    const blkIdx = kSpec.isBlack ? 1 : 0;
    const tanLo = SPLAY_TAN_LO[hand][f * 2 + blkIdx];
    const tanHi = SPLAY_TAN_HI[hand][f * 2 + blkIdx];
    const minDx = Math.max(-maxLatLen, dzNominal * tanLo) * spreadX;
    const maxDx = Math.min(maxLatLen, dzNominal * tanHi) * spreadX;
    const localZ = j0zW - dzNominal;
    const relMinX = (j0xW + minDx) * cosY + localZ * sinY;
    const relMaxX = (j0xW + maxDx) * cosY + localZ * sinY;
    const loN = kSpec.x - Math.max(relMinX, relMaxX);
    const hiN = kSpec.x - Math.min(relMinX, relMaxX);
    if (loN > loX) loX = loN;
    if (hiN < hiX) hiX = hiN;
  }
  out.loX = loX;
  out.hiX = hiX;
  return out;
}

function makeCorridorBox(
  x: AxisBounds,
  y: AxisBounds,
  z: AxisBounds,
  spreadX: AxisBounds,
  yaw: AxisBounds,
  pitch: AxisBounds,
  roll: AxisBounds,
  plannedX: number,
  preferredX: number,
  preferredY: number,
  preferredZ: number,
  preferredSpreadX: number,
  preferredYaw: number,
  preferredPitch: number,
  preferredRoll: number,
  activeNotes: readonly PlannedNote[],
  regime: TrajectoryRegime,
  holdLock: boolean,
): HandCorridorBox {
  return {
    x,
    y,
    z,
    spreadX,
    yaw,
    pitch,
    roll,
    plannedX,
    preferredX,
    preferredY,
    preferredZ,
    preferredSpreadX,
    preferredYaw,
    preferredPitch,
    preferredRoll,
    activeNotes,
    regime,
    holdLock,
  };
}

function cloneCorridorBox(b: HandCorridorBox): HandCorridorBox {
  return makeCorridorBox(
    b.x,
    b.y,
    b.z,
    b.spreadX,
    b.yaw,
    b.pitch,
    b.roll,
    b.plannedX,
    b.preferredX,
    b.preferredY,
    b.preferredZ,
    b.preferredSpreadX,
    b.preferredYaw,
    b.preferredPitch,
    b.preferredRoll,
    b.activeNotes,
    b.regime,
    b.holdLock,
  );
}

const scratchSplaySearchOut = new Float64Array(4); // [coneLo, coneHi, spreadX, prefYaw]

function searchActiveYawConeTop(
  hand: Hand,
  activeNotes: readonly PlannedNote[],
  initSpreadX: number,
  preferredZ: number,
  preferredY: number,
): void {
  let spreadX = initSpreadX;
  let prefYaw = 0;
  computePureSplayConeInterval(hand, activeNotes, spreadX, prefYaw, preferredZ, preferredY, scratchConeOut);
  let coneLo = scratchConeOut.loX;
  let coneHi = scratchConeOut.hiX;
  if (coneLo > coneHi && spreadX < MAX_PALM_SPREAD_X) {
    computePureSplayConeInterval(
      hand,
      activeNotes,
      MAX_PALM_SPREAD_X,
      prefYaw,
      preferredZ,
      preferredY,
      scratchConeOut,
    );
    if (scratchConeOut.loX - scratchConeOut.hiX < coneLo - coneHi) {
      spreadX = MAX_PALM_SPREAD_X;
      coneLo = scratchConeOut.loX;
      coneHi = scratchConeOut.hiX;
    }
  }
  if (coneLo > coneHi && activeNotes.length >= 2) {
    let bestGap = coneLo - coneHi;
    let bestYaw = prefYaw;
    let bestLo = coneLo;
    let bestHi = coneHi;
    for (let k = -12; k <= 12; k++) {
      const candYaw = k * 0.02;
      computePureSplayConeInterval(hand, activeNotes, spreadX, candYaw, preferredZ, preferredY, scratchConeOut);
      const gap = Math.max(0, scratchConeOut.loX - scratchConeOut.hiX);
      if (
        gap < bestGap - 1e-4 ||
        (gap <= 1e-4 && bestGap <= 1e-4 && Math.abs(candYaw) < Math.abs(bestYaw))
      ) {
        bestGap = gap;
        bestYaw = candYaw;
        bestLo = scratchConeOut.loX;
        bestHi = scratchConeOut.hiX;
      }
    }
    if (bestGap <= 1e-4 && Math.abs(bestYaw) > 1e-4) {
      let loY = 0;
      let hiY = bestYaw;
      for (let b = 0; b < 6; b++) {
        const midY = 0.5 * (loY + hiY);
        computePureSplayConeInterval(hand, activeNotes, spreadX, midY, preferredZ, preferredY, scratchConeOut);
        if (scratchConeOut.loX <= scratchConeOut.hiX) {
          hiY = midY;
          bestYaw = midY;
          bestLo = scratchConeOut.loX;
          bestHi = scratchConeOut.hiX;
        } else {
          loY = midY;
        }
      }
    }
    prefYaw = bestYaw;
    coneLo = bestLo;
    coneHi = bestHi;
  }
  scratchSplaySearchOut[0] = coneLo;
  scratchSplaySearchOut[1] = coneHi;
  scratchSplaySearchOut[2] = spreadX;
  scratchSplaySearchOut[3] = prefYaw;
}

function computeEmptyCorridorBox(
  hand: Hand,
  beat: number,
  iv: HandIntervalMeta,
  secPerBeat: number,
): HandCorridorBox {
  const sign: 1 | -1 = hand === 'right' ? 1 : -1;
  const isEndTail = iv.regime === 'END_TAIL';
  const isIdleHold = iv.idleHoldGroupId > 0;
  const span = Math.max(1e-5, iv.endBeat - iv.startBeat);
  const u = clampNumber((beat - iv.startBeat) / span, 0, 1);
  const s = smoothstepNumber(u, 0, 1);
  const defaultRestX = hand === 'left' ? -1.4 : 0.55;
  const baseNeutral =
    hand === 'left' ? -BOTH_IDLE_PALM_SEPARATION_X * 0.5 : BOTH_IDLE_PALM_SEPARATION_X * 0.5;
  const neutralTailX = iv.pose
    ? clampNumber(baseNeutral, iv.pose.x - WHITE_KEY_PITCH * 7.5, iv.pose.x + WHITE_KEY_PITCH * 7.5)
    : baseNeutral;
  let restX: number;
  let xBounds: [number, number] = CONST_EMPTY_X_BOUNDS;
  if (isEndTail) {
    restX = !iv.isEndTailHold && iv.pose ? lerpNumber(iv.pose.x, neutralTailX, s) : neutralTailX;
  } else if (iv.regime === 'IDLE_PARK') {
    const parkTargetX = Number.isFinite(iv.parkX) ? iv.parkX : iv.pose?.x ?? iv.nextPose?.x ?? defaultRestX;
    const settleStartX = Number.isFinite(iv.prepFromX) ? iv.prepFromX : iv.pose?.x ?? parkTargetX;
    restX = !isIdleHold && iv.pose ? lerpNumber(settleStartX, parkTargetX, s) : parkTargetX;
  } else if (iv.regime === 'SAME_KEY_REATTACK') {
    const startX = Number.isFinite(iv.prepFromX) ? iv.prepFromX : iv.pose?.x ?? iv.nextPose?.x ?? defaultRestX;
    const targetX = iv.nextPose?.x ?? startX;
    restX = lerpNumber(startX, targetX, s);
    xBounds = CONST_IDLE_TRANS_X_BOUNDS;
  } else if (iv.startBeat === 0 && !iv.pose) {
    restX = iv.nextPose?.x ?? defaultRestX;
    xBounds = CONST_EMPTY_X_BOUNDS;
  } else {
    const startX = Number.isFinite(iv.prepFromX) ? iv.prepFromX : iv.pose?.x ?? iv.nextPose?.x ?? defaultRestX;
    const targetX = iv.nextPose?.x ?? startX;
    restX = lerpNumber(startX, targetX, s);
    const tWin = Math.min(Math.max(0, beat - iv.startBeat), Math.max(0, iv.endBeat - beat)) * secPerBeat;
    const maxDev = 40 * WHITE_KEY_PITCH * tWin + 0.02;
    const envLo = Math.max(Math.min(startX, targetX) - 0.10, restX - maxDev);
    const envHi = Math.min(Math.max(startX, targetX) + 0.10, restX + maxDev);
    const clampedLo = clampNumber(Math.min(envLo, restX), KEY_MIN_X - 0.35, KEY_MAX_X + 0.35);
    const clampedHi = clampNumber(Math.max(envHi, restX), KEY_MIN_X - 0.35, KEY_MAX_X + 0.35);
    if (clampedLo === KEY_MIN_X - 0.35 && clampedHi === KEY_MAX_X + 0.35) {
      xBounds = CONST_IDLE_TRANS_X_BOUNDS;
    } else {
      xBounds = [clampedLo, clampedHi];
    }
  }
  const clampedX = clampNumber(restX, KEY_MIN_X - 0.35, KEY_MAX_X + 0.35);
  const basePrefZ = KEY_FRONT_Z + PALM_BASE_Z_OFFSET;
  const estimatePosePrefZ = (pose?: HandPose): number => {
    if (!pose || pose.notes.length === 0) return basePrefZ;
    let hasBlack = false;
    let hasThumbBlack = false;
    for (let i = 0; i < pose.notes.length; i++) {
      const n = pose.notes[i];
      if (getCachedKeySpecPure(n.midi).isBlack) {
        hasBlack = true;
        if (n.finger === 1) hasThumbBlack = true;
      }
    }
    if (hasThumbBlack) return basePrefZ + BLACK_SHIFT_THUMB_Z - 0.10;
    if (hasBlack) return basePrefZ - Math.abs(BLACK_SHIFT_Z);
    return basePrefZ;
  };
  let prefZ = basePrefZ;
  if (iv.regime === 'ACTIVE_TRANSITION' && !isEndTail && !isIdleHold) {
    const startZ = estimatePosePrefZ(iv.pose);
    const targetZ = estimatePosePrefZ(iv.nextPose);
    prefZ = lerpNumber(startZ, targetZ, s);
  } else if (isEndTail && !iv.isEndTailHold && iv.pose) {
    prefZ = lerpNumber(estimatePosePrefZ(iv.pose), basePrefZ, s);
  } else if (iv.regime === 'IDLE_PARK' && !isIdleHold && iv.pose) {
    prefZ = lerpNumber(estimatePosePrefZ(iv.pose), basePrefZ, s);
  }
  const prefY = WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET + 0.1;
  return makeCorridorBox(
    xBounds,
    CONST_EMPTY_Y_BOUNDS,
    CONST_EMPTY_Z_BOUNDS,
    CONST_SPREAD_BOUNDS,
    CONST_YAW_BOUNDS,
    CONST_PITCH_BOUNDS,
    CONST_ROLL_BOUNDS,
    clampedX,
    clampedX,
    prefY,
    prefZ,
    1.0,
    0,
    isEndTail ? 0 : PALM_BASE_PITCH + 0.02,
    isEndTail ? 0 : -sign * PALM_BASE_ROLL,
    CONST_EMPTY_NOTES,
    iv.regime,
    isIdleHold || (isEndTail && !!iv.isEndTailHold),
  );
}

function computeActiveCorridorBox(hand: Hand, iv: HandIntervalMeta): HandCorridorBox {
  const sign: 1 | -1 = hand === 'right' ? 1 : -1;
  const activeNotes = iv.activeNotes;

  // Active chord/note corridor from activeNotes
  let minKeyX = Infinity;
  let maxKeyX = -Infinity;
  let anyBlack = false;
  let thumbBlack = false;
  let pinkyBlack = false;
  let thumbWhite = false;

  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i];
    const spec = getCachedKeySpecPure(n.midi);
    if (spec.x < minKeyX) minKeyX = spec.x;
    if (spec.x > maxKeyX) maxKeyX = spec.x;
    if (spec.isBlack) {
      anyBlack = true;
      if (n.finger === 1) thumbBlack = true;
      if (n.finger === 5) pinkyBlack = true;
    } else if (n.finger === 1) {
      thumbWhite = true;
    }
  }

  const spanKeys = (maxKeyX - minKeyX) / WHITE_KEY_PITCH;
  const wideT = clampNumber((spanKeys - WIDE_SPAN_START) / WIDE_SPAN_RANGE, 0, 1);
  let spreadX = clampNumber(
    iv.pose?.spread ?? (Number.isFinite(iv.subSpread) ? iv.subSpread : 1.0 + wideT * WIDE_SPREAD_GAIN),
    1.0,
    MAX_PALM_SPREAD_X,
  );

  let hasInnerSemitonePair = false;
  if (anyBlack && !thumbBlack && !pinkyBlack && activeNotes.length >= 2) {
    for (let a = 0; a < activeNotes.length && !hasInnerSemitonePair; a++) {
      const sA = getCachedKeySpecPure(activeNotes[a].midi);
      for (let b = a + 1; b < activeNotes.length; b++) {
        const sB = getCachedKeySpecPure(activeNotes[b].midi);
        if (
          Math.abs(sB.x - sA.x) < 0.17 &&
          sA.isBlack !== sB.isBlack &&
          Math.abs(activeNotes[b].finger - activeNotes[a].finger) === 1
        ) {
          hasInnerSemitonePair = true;
          break;
        }
      }
    }
  }

  computeActiveXBounds(sign, activeNotes, spreadX, scratchBoundsOut);
  let bLoX = scratchBoundsOut.loX;
  let bHiX = scratchBoundsOut.hiX;
  if (bLoX > bHiX && spreadX < MAX_PALM_SPREAD_X) {
    computeActiveXBounds(sign, activeNotes, MAX_PALM_SPREAD_X, scratchBoundsOut);
    if (scratchBoundsOut.loX - scratchBoundsOut.hiX < bLoX - bHiX) {
      spreadX = MAX_PALM_SPREAD_X;
      bLoX = scratchBoundsOut.loX;
      bHiX = scratchBoundsOut.hiX;
    }
  }
  if (bLoX > bHiX) {
    const mid = 0.5 * (bLoX + bHiX);
    bLoX = mid;
    bHiX = mid;
  }

  let weightedPalmX = 0;
  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i];
    const kx = getCachedKeySpecPure(n.midi).x;
    weightedPalmX += kx - FINGER_SPREAD_X[n.finger] * sign * PALM_FINGER_OFFSET_WEIGHT;
  }
  if (spanKeys > WIDE_MID_TRIGGER_KEYS && activeNotes.length > 1) {
    const midpointX = 0.5 * (minKeyX + maxKeyX) + WIDE_MID_PINKY_BIAS * WHITE_KEY_PITCH * sign;
    weightedPalmX =
      weightedPalmX * WIDE_MID_W_OLD + midpointX * activeNotes.length * WIDE_MID_W_MID;
  }
  const weightedAvgX = weightedPalmX / activeNotes.length;
  const nominalX =
    iv.subAnchorX !== undefined && Number.isFinite(iv.subAnchorX)
      ? iv.subAnchorX
      : iv.pose && Number.isFinite(iv.pose.x) && iv.pose.x !== 0
        ? iv.pose.x
        : weightedAvgX;
  const preferredX = clampNumber(nominalX, bLoX, bHiX);

  const blackShiftZ = thumbBlack
    ? BLACK_SHIFT_THUMB_Z
    : anyBlack
      ? maxKeyX - minKeyX >= WHITE_KEY_PITCH * WIDE_BLACK_SPAN_KEYS
        ? BLACK_SHIFT_WIDE_Z
        : hasInnerSemitonePair
          ? BLACK_SHIFT_INNER_PAIR_Z
          : BLACK_SHIFT_Z
      : 0;
  let preferredZ = KEY_FRONT_Z + PALM_BASE_Z_OFFSET - wideT * WIDE_SHIFT_Z + blackShiftZ;
  if (thumbBlack) {
    preferredZ = Math.min(preferredZ, KEY_FRONT_Z + PALM_BASE_Z_OFFSET + BLACK_SHIFT_THUMB_Z);
  } else if (anyBlack) {
    const shiftZ =
      maxKeyX - minKeyX >= WHITE_KEY_PITCH * WIDE_BLACK_SPAN_KEYS
        ? BLACK_SHIFT_WIDE_Z
        : hasInnerSemitonePair
          ? BLACK_SHIFT_INNER_PAIR_Z
          : BLACK_SHIFT_Z;
    preferredZ = Math.min(preferredZ, KEY_FRONT_Z + PALM_BASE_Z_OFFSET - Math.abs(shiftZ));
  } else if (thumbWhite) {
    preferredZ = Math.min(preferredZ, KEY_FRONT_Z + PALM_BASE_Z_OFFSET);
  }

  // Z & Y physical reach bounds from GLB bone lengths
  const specs = DEFAULT_HAND_FINGER_SPECS[hand];
  let zMin = KEY_BACK_Z + 0.85;
  let zMax = KEY_FRONT_Z + 1.38;
  let yMax = WHITE_KEY_TOP_Y + 1.15;
  const floorY = WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET;

  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i];
    const f = n.finger;
    const fSpec = specs[f];
    const kSpec = getCachedKeySpecPure(n.midi);
    const totalScene = (fSpec.lengths[0] + fSpec.lengths[1] + fSpec.lengths[2]) * HAND_SCALE;
    const strikeY = (kSpec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) - 0.085 + ACTIVE_TIP_Y_PAD[f];
    const j0xW = preferredX + fSpec.j0Aligned.x * HAND_SCALE * spreadX;
    const j0yOff = fSpec.j0Aligned.y * HAND_SCALE;
    const j0zOff = fSpec.j0Aligned.z * HAND_SCALE;

    const dx = (kSpec.x - j0xW) / spreadX;
    const estEstY = WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET;
    const dyEst = strikeY - (estEstY + j0yOff);
    const maxR = totalScene * 0.975;
    const minR = Math.max(
      fSpec.minReachable * HAND_SCALE,
      totalScene * (fSpec.isThumb ? 0.80 : 0.72),
    );
    const keyFrontLim = kSpec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.065 : KEY_FRONT_Z - 0.055;
    const pc = ((n.midi % 12) + 12) % 12;
    const thumbCanGoDeep = pc === 0 || pc === 4 || pc === 5 || pc === 11;
    const mustClearNarrowAlley = !anyBlack && !kSpec.isBlack && (pc === 2 || pc === 7 || pc === 9) && f >= 2 && f <= 4;
    const keyBackLim = kSpec.isBlack
      ? KEY_BACK_Z + 0.13
      : f === 1 && !thumbCanGoDeep
        ? BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.015
        : mustClearNarrowAlley
          ? BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[f] + 0.022
          : KEY_BACK_Z + 0.24;

    const maxDz = Math.sqrt(Math.max(0.04, maxR * maxR - dx * dx - dyEst * dyEst));
    const zUpper = keyFrontLim - j0zOff + maxDz;
    if (zUpper < zMax) zMax = zUpper;

    const minDz = Math.max(
      kSpec.isBlack ? 0.36 : 0.28,
      Math.sqrt(Math.max(0.04, minR * minR - (mustClearNarrowAlley ? dx * dx : 0) - dyEst * dyEst)),
    );
    const zLower = keyBackLim - j0zOff + minDz;
    if (zLower > zMin) zMin = zLower;
  }

  if (zMin > zMax) {
    const midZ = thumbWhite && !thumbBlack ? lerpNumber(zMin, zMax, 0.35) : 0.5 * (zMin + zMax);
    zMin = midZ;
    zMax = midZ;
  }
  preferredZ = clampNumber(preferredZ, zMin, zMax);

  // Compute physical reach ceiling yMax AFTER finalizing preferredZ so wide white+black chords
  // never exceed HandRenderer3D's computeMaxSafePalmY ceiling (eliminates vertical reattack bounce).
  yMax = computeSafeActiveYMaxTop(hand, activeNotes, preferredX, preferredZ, spreadX, 0);

  const actualBlackShiftZ = Math.max(0, KEY_FRONT_Z + PALM_BASE_Z_OFFSET - preferredZ);
  const blackLiftY = anyBlack
    ? clampNumber((actualBlackShiftZ - BLACK_LIFT_SHIFT_MIN) / BLACK_LIFT_SHIFT_SPAN, 0, 1) *
      BLACK_KEY_HEIGHT *
      BLACK_LIFT_Y_FACTOR
    : 0;
  const wideArchDropY = wideT * WIDE_ARCH_DROP_Y;
  // Neutral base Y (expressive arch bias is added in sample() so showDynamics=false is strictly neutral)
  let preferredY = WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET - wideArchDropY + blackLiftY;

  const prefPitch = PALM_BASE_PITCH;
  const prefRoll = -sign * PALM_BASE_ROLL;
  const basePrefY = Math.min(preferredY, yMax);
  let undersideDef = 0;
  if (anyBlack || basePrefY < WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET - 0.015) {
    const palmQuat = eulerYXZToQuat(prefPitch, 0, prefRoll, scratchQuat);
    scratchTargetLocal.x = preferredX;
    scratchTargetLocal.y = basePrefY;
    scratchTargetLocal.z = preferredZ;
    undersideDef = computePalmUndersideDeficit(
      sign,
      palmQuat,
      scratchTargetLocal,
      spreadX,
      PALM_CLEARANCE_MARGIN * (anyBlack ? 0.82 : 0.65),
    );
  }
  const yMin = Math.max(floorY, basePrefY + undersideDef);
  yMax = Math.max(yMin, yMax);
  preferredY = clampNumber(basePrefY + undersideDef, yMin, yMax);

  // Enforce exact GLB splay-cone bounds in the planner so HandRenderer3D doesn't snap on release
  searchActiveYawConeTop(hand, activeNotes, spreadX, preferredZ, preferredY);
  const coneLo = scratchSplaySearchOut[0];
  const coneHi = scratchSplaySearchOut[1];
  spreadX = scratchSplaySearchOut[2];
  const prefYaw = scratchSplaySearchOut[3];
  let finLoX = bLoX;
  let finHiX = bHiX;
  if (coneLo <= coneHi) {
    const interLo = Math.max(finLoX, coneLo);
    const interHi = Math.min(finHiX, coneHi);
    if (interLo <= interHi) {
      finLoX = interLo;
      finHiX = interHi;
    } else {
      finLoX = coneLo;
      finHiX = coneHi;
    }
  } else {
    const midC = 0.5 * (coneLo + coneHi);
    finLoX = midC;
    finHiX = midC;
  }
  const finalPrefX = clampNumber(preferredX, finLoX, finHiX);
  // Re-verify yMax at final (finalPrefX, preferredZ, spreadX, prefYaw) so active preferredY
  // never sits above HandRenderer3D's computeMaxSafePalmY cap.
  const finalYMax = computeSafeActiveYMaxTop(hand, activeNotes, finalPrefX, preferredZ, spreadX, prefYaw);
  const clampedYMin = Math.max(floorY, Math.min(yMin, finalYMax));
  yMax = Math.max(clampedYMin, finalYMax);
  preferredY = clampNumber(preferredY, clampedYMin, yMax);

  const activeBox = makeCorridorBox(
    [finLoX, finHiX],
    [clampedYMin, yMax],
    [zMin, zMax],
    CONST_SPREAD_BOUNDS,
    prefYaw < CONST_YAW_BOUNDS[0] || prefYaw > CONST_YAW_BOUNDS[1]
      ? [Math.min(CONST_YAW_BOUNDS[0], prefYaw), Math.max(CONST_YAW_BOUNDS[1], prefYaw)]
      : CONST_YAW_BOUNDS,
    CONST_PITCH_BOUNDS,
    CONST_ROLL_BOUNDS,
    finalPrefX,
    finalPrefX,
    preferredY,
    preferredZ,
    spreadX,
    prefYaw,
    prefPitch,
    prefRoll,
    activeNotes,
    iv.regime,
    iv.holdGroupId > 0 || iv.reattackGroupId > 0,
  );
  return activeBox;
}

function computeSafeActiveYMaxTop(
  hand: Hand,
  activeNotes: readonly PlannedNote[],
  palmX: number,
  palmZ: number,
  spX: number,
  yawVal: number,
): number {
  const floorY = WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET;
  if (activeNotes.length === 0) return WHITE_KEY_TOP_Y + 1.15;
  const specs = DEFAULT_HAND_FINGER_SPECS[hand];
  let cap = WHITE_KEY_TOP_Y + 1.15;
  const cosY = Math.cos(yawVal);
  const sinY = Math.sin(yawVal);
  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i];
    const f = n.finger;
    const fSpec = specs[f];
    const kSpec = getCachedKeySpecPure(n.midi);
    const pc = ((n.midi % 12) + 12) % 12;
    const thumbCanGoDeep = pc === 0 || pc === 4 || pc === 5 || pc === 11;
    const j0x = palmX + fSpec.j0Aligned.x * HAND_SCALE * spX * cosY + fSpec.j0Aligned.z * HAND_SCALE * sinY;
    const j0z = palmZ - fSpec.j0Aligned.x * HAND_SCALE * spX * sinY + fSpec.j0Aligned.z * HAND_SCALE * cosY;
    const keyFrontLim = kSpec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.075 : KEY_FRONT_Z - 0.05;
    const keyBackLim = kSpec.isBlack
      ? KEY_BACK_Z + 0.13
      : f === 1 && !thumbCanGoDeep
        ? BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[1] + 0.055
        : KEY_BACK_Z + 0.24;
    const nominalZ = kSpec.isBlack
      ? f === 1
        ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.07
        : KEY_BACK_Z + BLACK_KEY_DEPTH * 0.52
      : KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
    const estTipZ = clampNumber(nominalZ, keyBackLim, keyFrontLim);
    const dWx = kSpec.x - j0x;
    const dWz = estTipZ - j0z;
    const dx = (dWx * cosY - dWz * sinY) / spX;
    const dz = dWx * sinY + dWz * cosY;
    const horizSq = dx * dx + dz * dz;
    const totalScene = (fSpec.lengths[0] + fSpec.lengths[1] + fSpec.lengths[2]) * HAND_SCALE;
    const maxR = totalScene * 0.965;
    const strikeY = (kSpec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) - 0.085 + ACTIVE_TIP_Y_PAD[f];
    const minCapFloor = floorY + (kSpec.isBlack ? 0.062 : 0);
    if (horizSq >= maxR * maxR - 0.01) {
      cap = Math.min(cap, minCapFloor);
    } else {
      const allowDy = Math.sqrt(maxR * maxR - horizSq);
      const capY = Math.max(minCapFloor, strikeY + allowDy - fSpec.j0Aligned.y * HAND_SCALE);
      if (capY < cap) cap = capY;
    }
  }
  return Math.max(floorY, cap);
}

function computeSingleHandCorridorBox(
  hand: Hand,
  beat: number,
  iv: HandIntervalMeta,
  secPerBeat = 0.5,
): HandCorridorBox {
  if (iv.activeNotes.length === 0) {
    return computeEmptyCorridorBox(hand, beat, iv, secPerBeat);
  }
  return computeActiveCorridorBox(hand, iv);
}

// Reusable scratch structures for zero-alloc IK clearance checks inside buildPlan()
const scratchChainL: FingerWorldChain[] = ([1, 2, 3, 4, 5] as FingerNumber[]).map((f) => ({
  finger: f,
  isActive: false,
  isThumb: f === 1,
  j0World: { x: 0, y: 0, z: 0 },
  j1World: { x: 0, y: 0, z: 0 },
  j2World: { x: 0, y: 0, z: 0 },
  tipWorld: { x: 0, y: 0, z: 0 },
  lastActiveMidi: null,
  lastStrikeY: WHITE_KEY_TOP_Y,
  lastKeyX: 0,
  lastKeyZ: 0,
  lastIsBlack: false,
}));

const scratchChainR: FingerWorldChain[] = ([1, 2, 3, 4, 5] as FingerNumber[]).map((f) => ({
  finger: f,
  isActive: false,
  isThumb: f === 1,
  j0World: { x: 0, y: 0, z: 0 },
  j1World: { x: 0, y: 0, z: 0 },
  j2World: { x: 0, y: 0, z: 0 },
  tipWorld: { x: 0, y: 0, z: 0 },
  lastActiveMidi: null,
  lastStrikeY: WHITE_KEY_TOP_Y,
  lastKeyX: 0,
  lastKeyZ: 0,
  lastIsBlack: false,
}));

const scratchIKRes: FingerIKSolveResult = {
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

const scratchQuat = { x: 0, y: 0, z: 0, w: 1 };
const scratchInvQuat = { x: 0, y: 0, z: 0, w: 1 };
const scratchTargetLocal = { x: 0, y: 0, z: 0 };
const scratchChainPalmCenter = { x: 0, y: 0, z: 0 };
const scratchChainByFinger: (PlannedNote | null)[] = [null, null, null, null, null];
const scratchCheckLPalm = { x: 0, y: 0, z: 0 };
const scratchCheckRPalm = { x: 0, y: 0, z: 0 };
const scratchCheckLEuler = { pitch: 0, yaw: 0, roll: 0 };
const scratchCheckREuler = { pitch: 0, yaw: 0, roll: 0 };

function populateScratchWorldChains(
  hand: Hand,
  box: HandCorridorBox,
  outChains: FingerWorldChain[],
): void {
  const sign: 1 | -1 = hand === 'right' ? 1 : -1;
  const specs = DEFAULT_HAND_FINGER_SPECS[hand];
  scratchChainPalmCenter.x = box.preferredX;
  scratchChainPalmCenter.y = box.preferredY;
  scratchChainPalmCenter.z = box.preferredZ;
  const palmCenter = scratchChainPalmCenter;
  const spreadX = box.preferredSpreadX;
  const invScaleX = 1 / (HAND_SCALE * spreadX);
  const invScale = 1 / HAND_SCALE;
  eulerYXZToQuat(box.preferredPitch, box.preferredYaw, box.preferredRoll, scratchQuat);
  scratchInvQuat.x = -scratchQuat.x;
  scratchInvQuat.y = -scratchQuat.y;
  scratchInvQuat.z = -scratchQuat.z;
  scratchInvQuat.w = scratchQuat.w;

  const byFinger = scratchChainByFinger;
  byFinger[0] = null;
  byFinger[1] = null;
  byFinger[2] = null;
  byFinger[3] = null;
  byFinger[4] = null;
  for (let i = 0; i < box.activeNotes.length; i++) {
    const n = box.activeNotes[i];
    byFinger[n.finger - 1] = n;
  }

  for (let i = 0; i < 5; i++) {
    const f = (i + 1) as FingerNumber;
    const ch = outChains[i];
    const spec = specs[f];
    const note = byFinger[i];
    if (note) {
      const kSpec = getCachedKeySpecPure(note.midi);
      const strikeY =
        (kSpec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y) -
        0.085 +
        ACTIVE_TIP_Y_PAD[f];
      const strikeZ = kSpec.isBlack
        ? f === 1
          ? KEY_BACK_Z + BLACK_KEY_DEPTH - 0.07
          : KEY_BACK_Z + BLACK_KEY_DEPTH * 0.52
        : KEY_FRONT_Z + WHITE_STRIKE_Z_OFFSET[f];
      const rx = kSpec.x - palmCenter.x;
      const ry = strikeY - palmCenter.y;
      const rz = strikeZ - palmCenter.z;
      const qx = scratchInvQuat.x,
        qy = scratchInvQuat.y,
        qz = scratchInvQuat.z,
        qw = scratchInvQuat.w;
      const ix = qw * rx + qy * rz - qz * ry;
      const iy = qw * ry + qz * rx - qx * rz;
      const iz = qw * rz + qx * ry - qy * rx;
      const iw = -qx * rx - qy * ry - qz * rz;
      scratchTargetLocal.x = (ix * qw + iw * -qx + iy * -qz - iz * -qy) * invScaleX;
      scratchTargetLocal.y = (iy * qw + iw * -qy + iz * -qx - ix * -qz) * invScale;
      scratchTargetLocal.z = (iz * qw + iw * -qz + ix * -qy - iy * -qx) * invScale;
      ch.isActive = true;
      ch.lastActiveMidi = note.midi;
      ch.lastKeyX = kSpec.x;
      ch.lastKeyZ = strikeZ;
      ch.lastStrikeY = strikeY - ACTIVE_TIP_Y_PAD[f];
      ch.lastIsBlack = kSpec.isBlack;
    } else {
      const rc = REST_CURVE_LOCAL[f];
      scratchTargetLocal.x = spec.j0Aligned.x + rc.dx * -sign;
      scratchTargetLocal.y = spec.j0Aligned.y + rc.dy;
      scratchTargetLocal.z = spec.j0Aligned.z + rc.dz;
      ch.isActive = false;
      ch.lastActiveMidi = null;
    }

    solveFingerIK3Joint(spec, scratchTargetLocal, ch.isActive, sign, undefined, scratchIKRes);
    localAlignedToWorld(spec.j0Aligned, palmCenter, scratchQuat, spreadX, ch.j0World);
    localAlignedToWorld(scratchIKRes.j1Aligned, palmCenter, scratchQuat, spreadX, ch.j1World);
    localAlignedToWorld(scratchIKRes.j2Aligned, palmCenter, scratchQuat, spreadX, ch.j2World);
    localAlignedToWorld(scratchIKRes.tipAligned, palmCenter, scratchQuat, spreadX, ch.tipWorld);
  }
}

function projectTwoHandCorridorKnot(L: HandCorridorBox, R: HandCorridorBox): void {
  const lAct = L.activeNotes.length > 0;
  const rAct = R.activeNotes.length > 0;

  let lMeanX = L.preferredX;
  let lInnerX = L.preferredX + (lAct ? 0.8 : 0.74) * L.preferredSpreadX;
  let lExtKeyX = L.preferredX;
  let lCross = false;
  if (lAct) {
    let sum = 0;
    let maxKx = -Infinity;
    const lNotes = L.activeNotes;
    for (let i = 0; i < lNotes.length; i++) {
      const n = lNotes[i];
      if (n.isCrossover) lCross = true;
      const kx = getCachedKeySpecPure(n.midi).x;
      sum += kx;
      if (kx > maxKx) maxKx = kx;
      if (kx + 0.14 > lInnerX) lInnerX = kx + 0.14;
    }
    lMeanX = sum / lNotes.length;
    lExtKeyX = maxKx;
  }

  let rMeanX = R.preferredX;
  let rInnerX = R.preferredX - (rAct ? 0.8 : 0.74) * R.preferredSpreadX;
  let rExtKeyX = R.preferredX;
  let rCross = false;
  if (rAct) {
    let sum = 0;
    let minKx = Infinity;
    const rNotes = R.activeNotes;
    for (let i = 0; i < rNotes.length; i++) {
      const n = rNotes[i];
      if (n.isCrossover) rCross = true;
      const kx = getCachedKeySpecPure(n.midi).x;
      sum += kx;
      if (kx < minKx) minKx = kx;
      if (kx - 0.14 < rInnerX) rInnerX = kx - 0.14;
    }
    rMeanX = sum / rNotes.length;
    rExtKeyX = minKx;
  }

  const isTrueCrossing =
    lAct &&
    rAct &&
    (lMeanX > rMeanX + 0.08 || ((lCross || rCross) && lMeanX > rMeanX - 0.05));
  if (isTrueCrossing) {
    const upper = rCross && !lCross ? R : L;
    const lower = upper === L ? R : L;
    // Strictly respect active finger-length ceiling upper.y[1] so HandRenderer3D never clamps Y back down
    const upperReachCapY = Math.min(upper.y[1], WHITE_KEY_TOP_Y + 1.15);
    const baseLift = Math.max(upper.preferredY + CROSSING_LIFT_Y + 0.08, lower.preferredY + 0.38);
    const liftedY = clampNumber(baseLift, upper.y[0], upperReachCapY);
    upper.preferredY = liftedY;
    upper.preferredZ = clampNumber(upper.preferredZ + CROSSING_UPPER_SHIFT_Z, upper.z[0], upper.z[1]);
    lower.preferredZ = clampNumber(lower.preferredZ + CROSSING_LOWER_SHIFT_Z, lower.z[0], lower.z[1]);
    upper.preferredYaw = 0;
    lower.preferredYaw = 0;
    // Verify 3D clearance within physical reach bounds (prefer Z/X separation once Y hits reach ceiling)
    for (let iter = 0; iter < 5; iter++) {
      populateScratchWorldChains('left', L, scratchChainL);
      populateScratchWorldChains('right', R, scratchChainR);
      scratchCheckLPalm.x = L.preferredX;
      scratchCheckLPalm.y = L.preferredY;
      scratchCheckLPalm.z = L.preferredZ;
      scratchCheckRPalm.x = R.preferredX;
      scratchCheckRPalm.y = R.preferredY;
      scratchCheckRPalm.z = R.preferredZ;
      scratchCheckLEuler.pitch = L.preferredPitch;
      scratchCheckLEuler.yaw = L.preferredYaw;
      scratchCheckLEuler.roll = L.preferredRoll;
      scratchCheckREuler.pitch = R.preferredPitch;
      scratchCheckREuler.yaw = R.preferredYaw;
      scratchCheckREuler.roll = R.preferredRoll;
      const hit = evaluateTwoHand3DClearance(
        scratchChainL,
        scratchChainR,
        scratchCheckLPalm,
        scratchCheckRPalm,
        scratchCheckLEuler,
        scratchCheckREuler,
        L.preferredSpreadX,
        R.preferredSpreadX,
      );
      if (hit.worstPen <= 0.003) break;
      const step = Math.min(0.22, hit.worstPen + 0.04);
      const nextY = clampNumber(upper.preferredY + step * 0.8, upper.y[0], upperReachCapY);
      upper.preferredY = nextY;
      upper.preferredZ = clampNumber(upper.preferredZ - step * 0.65, upper.z[0], upper.z[1]);
      if (!lower.holdLock) {
        lower.preferredZ = clampNumber(lower.preferredZ + step * 0.65, lower.z[0], lower.z[1]);
        lower.preferredY = clampNumber(lower.preferredY - step * 0.35, lower.y[0], lower.y[1]);
      }
      // On true crossing L is right of R, so separating L right / R left within corridors opens space
      if (!L.holdLock) L.preferredX = clampNumber(L.preferredX + step * 0.45, L.x[0], L.x[1]);
      if (!R.holdLock) R.preferredX = clampNumber(R.preferredX - step * 0.45, R.x[0], R.x[1]);
    }
    return;
  }

  // Half-active true crossing / uncrossing transition: ONLY when the empty hand is genuinely
  // on the crossed side (R < L - 0.05 or L > R + 0.05), lift the empty hand cleanly over the
  // active hand instead of shoving it 6-20 keys sideways through the opposite hand.
  if (
    lAct &&
    !rAct &&
    R.regime === 'ACTIVE_TRANSITION' &&
    R.preferredX < L.preferredX - 0.05
  ) {
    const liftedY = Math.max(R.preferredY, L.preferredY + CROSSING_LIFT_Y + 0.28);
    if (liftedY > R.y[1]) R.y = [R.y[0], liftedY];
    R.preferredY = liftedY;
    R.preferredZ = clampNumber(R.preferredZ + CROSSING_UPPER_SHIFT_Z, R.z[0], R.z[1]);
    R.preferredYaw = 0;
    return;
  }
  if (
    !lAct &&
    rAct &&
    L.regime === 'ACTIVE_TRANSITION' &&
    L.preferredX > R.preferredX + 0.05
  ) {
    const liftedY = Math.max(L.preferredY, R.preferredY + CROSSING_LIFT_Y + 0.28);
    if (liftedY > L.y[1]) L.y = [L.y[0], liftedY];
    L.preferredY = liftedY;
    L.preferredZ = clampNumber(L.preferredZ + CROSSING_UPPER_SHIFT_Z, L.z[0], L.z[1]);
    L.preferredYaw = 0;
    return;
  }

  const lIdleOrTail = !lAct && (L.regime === 'IDLE_PARK' || L.regime === 'END_TAIL');
  const rIdleOrTail = !rAct && (R.regime === 'IDLE_PARK' || R.regime === 'END_TAIL');
  const singleIdle = (lAct && rIdleOrTail) || (!lAct && rAct && lIdleOrTail);
  const bothIdle = lIdleOrTail && rIdleOrTail;
  const minSepX = singleIdle
    ? IDLE_YIELD_PALM_SEPARATION_X
    : bothIdle
      ? BOTH_IDLE_PALM_SEPARATION_X
      : MIN_PALM_SEPARATION_X;
  const gap = R.preferredX - L.preferredX;
  const innerPad = singleIdle ? 0.36 : bothIdle ? 0.32 : gap < WHITE_KEY_PITCH * 6.0 ? 0.36 : 0.28;
  const deficit = Math.max(minSepX - gap, lInnerX - rInnerX + innerPad);

  if (deficit > 0) {
    const roomL = Math.max(0, L.preferredX - L.x[0]);
    const roomR = Math.max(0, R.x[1] - R.preferredX);
    let pushL = 0;
    let pushR = 0;

    if (singleIdle) {
      if (!lAct) {
        pushL = Math.min(deficit, roomL);
        pushR = Math.min(Math.max(0, deficit - pushL), roomR);
      } else {
        pushR = Math.min(deficit, roomR);
        pushL = Math.min(Math.max(0, deficit - pushR), roomL);
      }
    } else if (L.holdLock && !R.holdLock) {
      pushR = Math.min(deficit, roomR);
      pushL = Math.min(Math.max(0, deficit - pushR), roomL);
    } else if (R.holdLock && !L.holdLock) {
      pushL = Math.min(deficit, roomL);
      pushR = Math.min(Math.max(0, deficit - pushL), roomR);
    } else {
      const totalRoom = roomL + roomR;
      if (totalRoom > 1e-6) {
        pushL = Math.min(roomL, deficit * (roomL / totalRoom));
        pushR = Math.min(roomR, deficit - pushL);
        if (pushL + pushR < deficit) {
          const rem = deficit - pushL - pushR;
          if (roomL - pushL > 1e-6) pushL += Math.min(roomL - pushL, rem);
          else if (roomR - pushR > 1e-6) pushR += Math.min(roomR - pushR, rem);
        }
      }
    }

    L.preferredX = clampNumber(L.preferredX - pushL, L.x[0], L.x[1]);
    R.preferredX = clampNumber(R.preferredX + pushR, R.x[0], R.x[1]);
    if (lAct) {
      lInnerX -= pushL;
      lExtKeyX = Math.max(lExtKeyX, L.preferredX);
    }
    if (rAct) {
      rInnerX += pushR;
      rExtKeyX = Math.min(rExtKeyX, R.preferredX);
    }

    if (lAct && pushL > 1e-4) {
      L.preferredYaw = clampNumber(
        -(pushL / (WHITE_KEY_PITCH * 2.2)) * 0.24,
        -MAX_COLLISION_YAW_RAD,
        MAX_COLLISION_YAW_RAD,
      );
    }
    if (rAct && pushR > 1e-4) {
      R.preferredYaw = clampNumber(
        (pushR / (WHITE_KEY_PITCH * 2.2)) * 0.24,
        -MAX_COLLISION_YAW_RAD,
        MAX_COLLISION_YAW_RAD,
      );
    }
  }

  // Verify 3D palm + finger capsule clearance via handIK.ts when palms or keys are near
  if (R.preferredX - L.preferredX < 1.50 || rExtKeyX - lExtKeyX < 0.30) {
    const lAct = L.activeNotes.length > 0;
    const rAct = R.activeNotes.length > 0;
    const bothLocked = L.holdLock && R.holdLock;
    const fixedUpper: HandCorridorBox | null =
      !lAct && rAct
        ? L
        : !rAct && lAct
          ? R
          : !lAct && !rAct
            ? null
            : L.holdLock && !R.holdLock
              ? R
              : R.holdLock && !L.holdLock
                ? L
                : (() => {
                    const lRoomY = L.y[1] - L.preferredY;
                    const rRoomY = R.y[1] - R.preferredY;
                    if (Math.abs(lRoomY - rRoomY) > 0.06) return rRoomY > lRoomY ? R : L;
                    if (L.activeNotes.length !== R.activeNotes.length) {
                      return R.activeNotes.length < L.activeNotes.length ? R : L;
                    }
                    return L.preferredZ < R.preferredZ ? L : R;
                  })();
    const maxIter = 5;
    for (let iter = 0; iter < maxIter; iter++) {
      populateScratchWorldChains('left', L, scratchChainL);
      populateScratchWorldChains('right', R, scratchChainR);
      scratchCheckLPalm.x = L.preferredX;
      scratchCheckLPalm.y = L.preferredY;
      scratchCheckLPalm.z = L.preferredZ;
      scratchCheckRPalm.x = R.preferredX;
      scratchCheckRPalm.y = R.preferredY;
      scratchCheckRPalm.z = R.preferredZ;
      scratchCheckLEuler.pitch = L.preferredPitch;
      scratchCheckLEuler.yaw = L.preferredYaw;
      scratchCheckLEuler.roll = L.preferredRoll;
      scratchCheckREuler.pitch = R.preferredPitch;
      scratchCheckREuler.yaw = R.preferredYaw;
      scratchCheckREuler.roll = R.preferredRoll;
      const hit = evaluateTwoHand3DClearance(
        scratchChainL,
        scratchChainR,
        scratchCheckLPalm,
        scratchCheckRPalm,
        scratchCheckLEuler,
        scratchCheckREuler,
        L.preferredSpreadX,
        R.preferredSpreadX,
      );
      if (hit.worstPen <= 0.003) break;

      const step = Math.min(0.24, hit.worstPen + 0.04);
      if (!lAct && rAct) {
        L.preferredX = clampNumber(L.preferredX - step * 1.4, L.x[0], L.x[1]);
        const newLY = clampNumber(L.preferredY + step * 1.35, L.y[0], L.y[1] + 0.22);
        if (newLY > L.y[1]) L.y = [L.y[0], newLY];
        L.preferredY = newLY;
        if (L.preferredX > R.preferredX - 0.85) {
          L.preferredZ = clampNumber(L.preferredZ - step * 0.65, L.z[0], L.z[1]);
        }
      } else if (!rAct && lAct) {
        R.preferredX = clampNumber(R.preferredX + step * 1.4, R.x[0], R.x[1]);
        const newRY = clampNumber(R.preferredY + step * 1.35, R.y[0], R.y[1] + 0.22);
        if (newRY > R.y[1]) R.y = [R.y[0], newRY];
        R.preferredY = newRY;
        if (R.preferredX < L.preferredX + 0.85) {
          R.preferredZ = clampNumber(R.preferredZ - step * 0.65, R.z[0], R.z[1]);
        }
      } else if (!lAct && !rAct) {
        L.preferredX = clampNumber(L.preferredX - step, L.x[0], L.x[1]);
        R.preferredX = clampNumber(R.preferredX + step, R.x[0], R.x[1]);
      } else {
        const upper = fixedUpper ?? L;
        const lower = upper === L ? R : L;
        const upperHand: Hand = upper === L ? 'left' : 'right';
        upper.preferredZ = clampNumber(upper.preferredZ - step * 0.65, upper.z[0], upper.z[1]);
        if (!lower.holdLock || bothLocked) {
          lower.preferredZ = clampNumber(lower.preferredZ + step * 0.55, lower.z[0], lower.z[1]);
        }
        if (!L.holdLock || bothLocked) L.preferredX = clampNumber(L.preferredX - step * 0.5, L.x[0], L.x[1]);
        if (!R.holdLock || bothLocked) R.preferredX = clampNumber(R.preferredX + step * 0.5, R.x[0], R.x[1]);
        // Re-verify active hand's physical finger reach ceiling at the updated (X, Z)
        const dynUpperYMax = Math.min(
          upper.y[1],
          computeSafeActiveYMaxTop(
            upperHand,
            upper.activeNotes,
            upper.preferredX,
            upper.preferredZ,
            upper.preferredSpreadX,
            upper.preferredYaw,
          ),
        );
        const upperYCap = Math.max(upper.y[0], dynUpperYMax);
        upper.preferredY = clampNumber(upper.preferredY + step * 0.95, upper.y[0], upperYCap);
      }
    }
  }
}

let splineVFlat = new Float64Array(4096 * 8);
let splineAFlat = new Float64Array(4096 * 8);
let splineOrigX = new Float64Array(4096);
let splineOrigY = new Float64Array(4096);

let splinePFlat = new Float64Array(0);
let splineAnchored = new Uint8Array(0);
let splineGains = new Float64Array(0);

function ensureSplineScratch(nKnots: number): void {
  const need8 = nKnots * 8;
  if (splinePFlat.length < need8 || splineVFlat.length < need8 || splineAFlat.length < need8) {
    splinePFlat = new Float64Array(need8 * 2);
    splineVFlat = new Float64Array(need8 * 2);
    splineAFlat = new Float64Array(need8 * 2);
  }
  splineVFlat.fill(0, 0, need8);
  splineAFlat.fill(0, 0, need8);
  if (splineOrigX.length < nKnots || splineAnchored.length < nKnots || splineGains.length < nKnots) {
    splineOrigX = new Float64Array(nKnots * 2);
    splineOrigY = new Float64Array(nKnots * 2);
    splineAnchored = new Uint8Array(nKnots * 2);
    splineGains = new Float64Array(nKnots * 2);
  }
  splineAnchored.fill(0, 0, nKnots);
}

function flatChannelOrZero(flat: Float64Array, off: number): SplineChannel8 {
  if (
    flat[off] === 0 &&
    flat[off + 1] === 0 &&
    flat[off + 2] === 0 &&
    flat[off + 3] === 0 &&
    flat[off + 4] === 0 &&
    flat[off + 5] === 0 &&
    flat[off + 6] === 0
  ) {
    return ZERO_CHANNEL_CONST;
  }
  return [
    flat[off],
    flat[off + 1],
    flat[off + 2],
    flat[off + 3],
    flat[off + 4],
    flat[off + 5],
    flat[off + 6],
    0,
  ];
}

function evalSmoothCruiseX(
  p0: number,
  p1: number,
  v0: number,
  v1: number,
  T: number,
  s: number,
  r: number,
): number {
  const delta = p1 - p0;
  const u0 = T * v0;
  const u1 = T * v1;
  const vc = (delta - 0.5 * r * (u0 + u1)) / (1 - r);
  if (s <= r) {
    const t = s / r;
    const t3 = t * t * t;
    return p0 + r * (u0 * t + (vc - u0) * (t3 - 0.5 * t3 * t));
  }
  if (s >= 1 - r) {
    const t = (1 - s) / r;
    const t3 = t * t * t;
    return p1 - r * (u1 * t + (vc - u1) * (t3 - 0.5 * t3 * t));
  }
  return p0 + 0.5 * r * (u0 + vc) + (s - r) * vc;
}

function evalQuinticHermiteChannel(
  p0: number,
  p1: number,
  v0: number,
  v1: number,
  a0: number,
  a1: number,
  T: number,
  s: number,
): number {
  const s2 = s * s;
  const s3 = s2 * s;
  const s4 = s3 * s;
  const s5 = s4 * s;
  const h00 = 1 - 10 * s3 + 15 * s4 - 6 * s5;
  const h10 = s - 6 * s3 + 8 * s4 - 3 * s5;
  const h20 = 0.5 * s2 - 1.5 * s3 + 1.5 * s4 - 0.5 * s5;
  const h01 = 10 * s3 - 15 * s4 + 6 * s5;
  const h11 = -4 * s3 + 7 * s4 - 3 * s5;
  const h21 = 0.5 * s3 - s4 + 0.5 * s5;
  return h00 * p0 + h10 * T * v0 + h20 * T * T * a0 + h01 * p1 + h11 * T * v1 + h21 * T * T * a1;
}

function solveSplineRunForChannel(
  knots: readonly FeasibleCorridorKnot[],
  runStart: number,
  runEnd: number,
  ch: number,
): void {
  const m = runEnd - runStart + 1;
  if (m < 3) return;
  const pFlat = splinePFlat;
  const vFlat = splineVFlat;
  const aFlat = splineAFlat;
  const pFirst = pFlat[runStart * 8 + ch];
  let isConst = true;
  for (let k = runStart + 1; k <= runEnd; k++) {
    if (pFlat[k * 8 + ch] !== pFirst) {
      isConst = false;
      break;
    }
  }
  if (isConst) return;
  const interior = m - 2;
  ensureThomasScratch(interior);
  const sub = thomasSub;
  const diag = thomasDiag;
  const sup = thomasSup;
  const rhs = thomasRhs;

  for (let j = 0; j < interior; j++) {
    const k = runStart + 1 + j;
    const T0 = Math.max(1e-4, knots[k].timeSec - knots[k - 1].timeSec);
    const T1 = Math.max(1e-4, knots[k + 1].timeSec - knots[k].timeSec);
    const pk = pFlat[k * 8 + ch];
    const s0 = (pk - pFlat[(k - 1) * 8 + ch]) / T0;
    const s1 = (pFlat[(k + 1) * 8 + ch] - pk) / T1;
    sub[j] = T1;
    diag[j] = 2 * (T0 + T1);
    sup[j] = T0;
    rhs[j] = 3 * (T1 * s0 + T0 * s1);
  }

  for (let j = 1; j < interior; j++) {
    const w = sub[j] / diag[j - 1];
    diag[j] -= w * sup[j - 1];
    rhs[j] -= w * rhs[j - 1];
  }
  const sol = thomasSol;
  sol[interior - 1] = rhs[interior - 1] / diag[interior - 1];
  for (let j = interior - 2; j >= 0; j--) {
    sol[j] = (rhs[j] - sup[j] * sol[j + 1]) / diag[j];
  }

  for (let j = 0; j < interior; j++) {
    const k = runStart + 1 + j;
    const T0 = Math.max(1e-4, knots[k].timeSec - knots[k - 1].timeSec);
    const T1 = Math.max(1e-4, knots[k + 1].timeSec - knots[k].timeSec);
    const pk = pFlat[k * 8 + ch];
    const s0 = (pk - pFlat[(k - 1) * 8 + ch]) / T0;
    const s1 = (pFlat[(k + 1) * 8 + ch] - pk) / T1;
    if (s0 * s1 <= 0) {
      vFlat[k * 8 + ch] = 0;
    } else {
      // Fritsch-Carlson weighted harmonic mean (PCHIP) prevents sliver tangent spikes
      const w1 = 2 * T1 + T0;
      const w2 = T1 + 2 * T0;
      const vPchip = (w1 + w2) / (w1 / s0 + w2 / s1);
      const absMinS = Math.min(Math.abs(s0), Math.abs(s1));
      const absMaxS = Math.max(Math.abs(s0), Math.abs(s1));
      const capMult = ch === 0 && absMaxS > WHITE_KEY_PITCH * 28 ? 1.25 : 1.55;
      const cap = Math.min(absMinS * capMult, Math.abs(vPchip) * 1.15);
      const sv = sol[j];
      vFlat[k * 8 + ch] = sv < -cap ? -cap : sv > cap ? cap : sv;
    }
  }

  for (let j = 0; j < interior; j++) {
    const k = runStart + 1 + j;
    const vk = vFlat[k * 8 + ch];
    if (vk === 0) {
      aFlat[k * 8 + ch] = 0;
      continue;
    }
    const T0 = Math.max(1e-4, knots[k].timeSec - knots[k - 1].timeSec);
    const T1 = Math.max(1e-4, knots[k + 1].timeSec - knots[k].timeSec);
    const aEst = (vFlat[(k + 1) * 8 + ch] - vFlat[(k - 1) * 8 + ch]) / (T0 + T1);
    const maxA = (2.0 * Math.abs(vk)) / Math.min(T0, T1);
    aFlat[k * 8 + ch] = aEst < -maxA ? -maxA : aEst > maxA ? maxA : aEst;
  }
}

function buildOptimizedHandSegments(
  hand: Hand,
  knots: readonly FeasibleCorridorKnot[],
  intervals: readonly HandIntervalMeta[],
  bothHandsPresent = true,
): TrajectorySegment[] {
  const nKnots = knots.length;
  if (nKnots < 2) return [];

  ensureSplineScratch(nKnots);
  const boxes: HandCorridorBox[] = new Array(nKnots);
  const segRegimes: TrajectoryRegime[] = new Array(nKnots - 1);
  const segHasActive = new Uint8Array(nKnots - 1);
  const segGains = splineGains;
  const knotAnchored = splineAnchored;

  for (let k = 0; k < nKnots; k++) {
    boxes[k] = hand === 'left' ? knots[k].left : knots[k].right;
  }

  let ivPtr = 0;
  for (let i = 0; i + 1 < nKnots; i++) {
    const midBeat = 0.5 * (knots[i].beat + knots[i + 1].beat);
    while (ivPtr + 1 < intervals.length && midBeat >= intervals[ivPtr].endBeat - BEAT_EPS) {
      ivPtr++;
    }
    const iv = intervals[ivPtr];
    segRegimes[i] = iv.regime;
    segHasActive[i] = iv.activeNotes.length > 0 ? 1 : 0;
    segGains[i] = iv.expressGain;
    const isMovingTailArch =
      iv.regime === 'END_TAIL' &&
      (Math.abs(boxes[i].preferredX - boxes[i + 1].preferredX) > 1e-5 ||
        Math.abs(boxes[i].preferredY - boxes[i + 1].preferredY) > 1e-5);
    if (
      iv.regime === 'SUSTAIN_LOCK' ||
      iv.regime === 'SAME_KEY_REATTACK' ||
      ((iv.idleHoldGroupId ?? -1) > 0 && boxes[i].preferredX === boxes[i + 1].preferredX) ||
      (iv.regime === 'END_TAIL' && !isMovingTailArch)
    ) {
      knotAnchored[i] = 1;
      knotAnchored[i + 1] = 1;
    }
    if (iv.regime === 'END_TAIL' && i > 0 && segRegimes[i - 1] !== 'END_TAIL') {
      knotAnchored[i] = 1;
      if (segHasActive[i - 1] === 1 && knots[i].timeSec - knots[i - 1].timeSec <= 0.12) {
        knotAnchored[i - 1] = 1;
      }
    }
  }
  knotAnchored[0] = 1;
  knotAnchored[nKnots - 1] = 1;

  const pFlat = splinePFlat;
  const vFlat = splineVFlat;
  const aFlat = splineAFlat;
  for (let k = 0; k < nKnots; k++) {
    const bx = boxes[k];
    const off = k * 8;
    pFlat[off] = bx.preferredX;
    pFlat[off + 1] = bx.preferredY;
    pFlat[off + 2] = bx.preferredZ;
    pFlat[off + 3] = bx.preferredSpreadX;
    pFlat[off + 4] = bx.preferredYaw;
    pFlat[off + 5] = bx.preferredPitch;
    pFlat[off + 6] = bx.preferredRoll;
    pFlat[off + 7] = k + 1 < nKnots ? segGains[k] : segGains[k - 1] ?? 0;
  }

  // Keep SUSTAIN_LOCK end knots anchored to the hold start pose ONLY when knot i+1 is empty
  // (entering IDLE_PARK, END_TAIL, or an empty flight) OR holds a subset of the exact same note IDs
  // (e.g. a pre-split or partial release). NEVER overwrite a fresh-onset active chord knot i+1
  // with the previous chord's X (which places tp.x outside the new chord's splay cone and causes 1-frame snaps).
  for (let i = 0; i + 1 < nKnots; i++) {
    if (segRegimes[i] !== 'SUSTAIN_LOCK') continue;
    const nextRegime = i + 1 < nKnots - 1 ? segRegimes[i + 1] : 'END_TAIL';
    const isTransitionAfter =
      nextRegime === 'ACTIVE_TRANSITION' || nextRegime === 'IDLE_PARK' || nextRegime === 'END_TAIL';
    if (!isTransitionAfter) continue;
    const curNotes = boxes[i].activeNotes;
    const nextNotes = boxes[i + 1].activeNotes;
    if (nextNotes.length > 0 && curNotes.length > 0) {
      let allSubset = true;
      for (let q = 0; q < nextNotes.length; q++) {
        const nid = nextNotes[q].id;
        let found = false;
        for (let p = 0; p < curNotes.length; p++) {
          if (curNotes[p].id === nid && curNotes[p].finger === nextNotes[q].finger) {
            found = true;
            break;
          }
        }
        if (!found) {
          allSubset = false;
          break;
        }
      }
      if (!allSubset) continue;
    }
    const prevOff = i * 8;
    const endOff = (i + 1) * 8;
    for (let ch = 0; ch < 7; ch++) {
      pFlat[endOff + ch] = pFlat[prevOff + ch];
    }
    boxes[i + 1].preferredX = pFlat[endOff];
    boxes[i + 1].preferredY = pFlat[endOff + 1];
    boxes[i + 1].preferredZ = pFlat[endOff + 2];
    boxes[i + 1].preferredSpreadX = pFlat[endOff + 3];
    boxes[i + 1].preferredYaw = pFlat[endOff + 4];
    boxes[i + 1].preferredPitch = pFlat[endOff + 5];
    boxes[i + 1].preferredRoll = pFlat[endOff + 6];
    boxes[i + 1].x = [Math.min(boxes[i + 1].x[0], pFlat[endOff]), Math.max(boxes[i + 1].x[1], pFlat[endOff])];
    boxes[i + 1].y = [Math.min(boxes[i + 1].y[0], pFlat[endOff + 1]), Math.max(boxes[i + 1].y[1], pFlat[endOff + 1])];
    boxes[i + 1].z = [Math.min(boxes[i + 1].z[0], pFlat[endOff + 2]), Math.max(boxes[i + 1].z[1], pFlat[endOff + 2])];
  }

  // Prevent an active chord with black keys from drifting palm Z forward into white-only territory
  // BEFORE the black keys actually release into a white-only partial sub-release (e.g., Sym5 b=189.1).
  for (let i = 0; i + 2 < nKnots; i++) {
    if (segHasActive[i] === 0) continue;
    const curNotes = boxes[i].activeNotes;
    const nextNotes = boxes[i + 1].activeNotes;
    if (curNotes.length <= nextNotes.length || nextNotes.length === 0) continue;
    let curHasBlack = false;
    for (let q = 0; q < curNotes.length; q++) {
      if (getCachedKeySpecPure(curNotes[q].midi).isBlack) { curHasBlack = true; break; }
    }
    if (!curHasBlack) continue;
    let nextHasBlack = false;
    let nextIsSubset = true;
    for (let q = 0; q < nextNotes.length; q++) {
      if (getCachedKeySpecPure(nextNotes[q].midi).isBlack) nextHasBlack = true;
      const nid = nextNotes[q].id;
      let found = false;
      for (let p = 0; p < curNotes.length; p++) {
        if (curNotes[p].id === nid) { found = true; break; }
      }
      if (!found) { nextIsSubset = false; break; }
    }
    if (nextHasBlack || !nextIsSubset) continue;
    const zCur = pFlat[i * 8 + 2];
    const zNext = pFlat[(i + 1) * 8 + 2];
    if (zNext - zCur > 0.15) {
      const zSafe = clampNumber(boxes[i].z[1], Math.min(zCur, zNext), Math.max(zCur, zNext));
      if (i + 1 < nKnots - 1 && segRegimes[i + 1] === 'SUSTAIN_LOCK') {
        let gEnd = i + 1;
        while (
          gEnd + 1 < nKnots &&
          segRegimes[gEnd] === 'SUSTAIN_LOCK' &&
          Math.abs(pFlat[(gEnd + 1) * 8] - pFlat[(i + 1) * 8]) < 1e-6 &&
          Math.abs(pFlat[(gEnd + 1) * 8 + 2] - zNext) < 1e-6
        ) {
          gEnd++;
        }
        let allSafe = true;
        for (let q = i + 1; q <= gEnd; q++) {
          if (zSafe < boxes[q].z[0] - 1e-4 || zSafe > boxes[q].z[1] + 1e-4) {
            allSafe = false;
            break;
          }
        }
        if (allSafe) {
          for (let q = i + 1; q <= gEnd; q++) {
            pFlat[q * 8 + 2] = zSafe;
            boxes[q].preferredZ = zSafe;
            boxes[q].z = [Math.min(boxes[q].z[0], zSafe), Math.max(boxes[q].z[1], zSafe)];
          }
        }
      } else {
        pFlat[(i + 1) * 8 + 2] = zSafe;
        boxes[i + 1].preferredZ = zSafe;
        boxes[i + 1].z = [Math.min(boxes[i + 1].z[0], zSafe), Math.max(boxes[i + 1].z[1], zSafe)];
      }
    }
  }

  // Uniformly shift locked spans (SUSTAIN_LOCK and SAME_KEY_REATTACK) within their feasible
  // splay-cone intersection whenever entry/exit velocity > 36 k/s OR a true 0ms abutting active
  // chord's splay cone sits > 0.25 keys away (preventing 1-frame snaps when locked regime engages).
  // Never splits an abutting locked group of another regime at gStart or gEnd.
  {
    let gStart = 0;
    while (gStart < nKnots - 1) {
      const regG = segRegimes[gStart];
      if (regG !== 'SUSTAIN_LOCK' && regG !== 'SAME_KEY_REATTACK') {
        gStart++;
        continue;
      }
      const lockX0 = pFlat[gStart * 8];
      let gEnd = gStart;
      while (
        gEnd + 1 < nKnots &&
        segRegimes[gEnd] === regG &&
        Math.abs(pFlat[(gEnd + 1) * 8] - lockX0) < 1e-6
      ) {
        gEnd++;
      }
      // Do not independently shift a boundary knot that is shared with another abutting locked span
      const touchesPrevLocked =
        gStart > 0 &&
        (segRegimes[gStart - 1] === 'SUSTAIN_LOCK' || segRegimes[gStart - 1] === 'SAME_KEY_REATTACK') &&
        Math.abs(pFlat[(gStart - 1) * 8] - lockX0) < 1e-6;
      const touchesNextLocked =
        gEnd < nKnots - 1 &&
        (segRegimes[gEnd] === 'SUSTAIN_LOCK' || segRegimes[gEnd] === 'SAME_KEY_REATTACK') &&
        Math.abs(pFlat[(gEnd + 1) * 8] - lockX0) < 1e-6;
      if (touchesPrevLocked || touchesNextLocked) {
        gStart = gEnd + 1;
        continue;
      }
      const hasPrev = gStart > 0;
      const hasNext = gEnd + 1 < nKnots;
      const prevX = hasPrev ? pFlat[(gStart - 1) * 8] : lockX0;
      const nextX = hasNext ? pFlat[(gEnd + 1) * 8] : lockX0;
      const vIn = hasPrev
        ? Math.abs(lockX0 - prevX) /
          (Math.max(1e-4, knots[gStart].timeSec - knots[gStart - 1].timeSec) * WHITE_KEY_PITCH)
        : 0;
      const vOut = hasNext
        ? Math.abs(nextX - lockX0) /
          (Math.max(1e-4, knots[gEnd + 1].timeSec - knots[gEnd].timeSec) * WHITE_KEY_PITCH)
        : 0;
      // True 0ms active-to-active seam ONLY when the abutting segment itself has active notes
      // (segHasActive === 1), NOT when an empty flight happens to land on an active knot!
      let gapInKeys = 0;
      const prevIsDirectActive = hasPrev && segHasActive[gStart - 1] === 1 && boxes[gStart - 1].activeNotes.length > 0;
      if (prevIsDirectActive) {
        const pb = boxes[gStart - 1];
        const coneTargetIn = clampNumber(lockX0, pb.x[0], pb.x[1]);
        gapInKeys = Math.abs(lockX0 - coneTargetIn) / WHITE_KEY_PITCH;
      }
      let gapOutKeys = 0;
      const nextIsDirectActive = hasNext && segHasActive[gEnd] === 1 && boxes[gEnd + 1].activeNotes.length > 0;
      if (nextIsDirectActive) {
        const nb = boxes[gEnd + 1];
        const coneTargetOut = clampNumber(lockX0, nb.x[0], nb.x[1]);
        gapOutKeys = Math.abs(coneTargetOut - lockX0) / WHITE_KEY_PITCH;
      }
      const effIn = Math.max(vIn, gapInKeys > 0.25 ? gapInKeys * 60 : 0);
      const effOut = Math.max(vOut, gapOutKeys > 0.25 ? gapOutKeys * 60 : 0);
      if (effIn > 32 || effOut > 32) {
        let lo = -Infinity;
        let hi = Infinity;
        let hasReattackBlackWhite = false;
        for (let j = gStart; j <= gEnd; j++) {
          const bx = boxes[j];
          if (bx.activeNotes.length > 0) {
            if (bx.x[0] > lo) lo = bx.x[0];
            if (bx.x[1] < hi) hi = bx.x[1];
            if (regG === 'SAME_KEY_REATTACK') {
              let hasB = false;
              let hasW = false;
              for (let q = 0; q < bx.activeNotes.length; q++) {
                if (getCachedKeySpecPure(bx.activeNotes[q].midi).isBlack) hasB = true;
                else hasW = true;
              }
              if (hasB && hasW) hasReattackBlackWhite = true;
              const sc = computePureSplayConeInterval(
                hand,
                bx.activeNotes,
                bx.preferredSpreadX,
                bx.preferredYaw,
                bx.preferredZ,
                bx.preferredY,
                scratchConeOut,
              );
              if (sc.loX <= sc.hiX) {
                if (sc.loX > lo) lo = sc.loX;
                if (sc.hiX < hi) hi = sc.hiX;
              } else {
                lo = 1;
                hi = -1;
              }
            }
          }
          if (bothHandsPresent) {
            const oBx = hand === 'left' ? knots[j].right : knots[j].left;
            if (oBx.activeNotes.length > 0) {
              let crossing = false;
              for (let q = 0; q < bx.activeNotes.length; q++) {
                if (bx.activeNotes[q].isCrossover) { crossing = true; break; }
              }
              if (!crossing) {
                for (let q = 0; q < oBx.activeNotes.length; q++) {
                  if (oBx.activeNotes[q].isCrossover) { crossing = true; break; }
                }
              }
              if (!crossing) {
                const curGap = hand === 'left' ? oBx.preferredX - lockX0 : lockX0 - oBx.preferredX;
                const effSep = Math.min(MIN_PALM_SEPARATION_X, Math.max(0.85, curGap));
                if (hand === 'left') {
                  const maxL = Math.max(lockX0, oBx.preferredX - effSep);
                  if (maxL < hi) hi = maxL;
                } else {
                  const minR = Math.min(lockX0, oBx.preferredX + effSep);
                  if (minR > lo) lo = minR;
                }
              }
            }
          }
        }
        if (hasReattackBlackWhite) {
          lo += 0.02;
          hi -= 0.02;
        }
        if (lo <= hi && hi - lo > 1e-4) {
          const dtIn = hasPrev ? Math.max(1e-4, knots[gStart].timeSec - knots[gStart - 1].timeSec) : Infinity;
          const dtOut = hasNext ? Math.max(1e-4, knots[gEnd + 1].timeSec - knots[gEnd].timeSec) : Infinity;
          const evalWorstCost = (candX: number): number => {
            let worst = 0;
            if (hasPrev) {
              const v = Math.abs(candX - prevX) / (dtIn * WHITE_KEY_PITCH);
              if (v > worst) worst = v;
              if (prevIsDirectActive) {
                const pb = boxes[gStart - 1];
                const g = Math.abs(candX - clampNumber(candX, pb.x[0], pb.x[1])) / WHITE_KEY_PITCH;
                const snapV = g * 60;
                if (snapV > worst) worst = snapV;
              }
            }
            if (hasNext) {
              const v = Math.abs(nextX - candX) / (dtOut * WHITE_KEY_PITCH);
              if (v > worst) worst = v;
              if (nextIsDirectActive) {
                const nb = boxes[gEnd + 1];
                const g = Math.abs(clampNumber(candX, nb.x[0], nb.x[1]) - candX) / WHITE_KEY_PITCH;
                const snapV = g * 60;
                if (snapV > worst) worst = snapV;
              }
            }
            return worst;
          };
          const origCost = evalWorstCost(lockX0);
          // Golden-section / ternary search on unimodal convex max-cost over [lo, hi] (8 iters -> < 1% err)
          let a = lo;
          let b = hi;
          for (let it = 0; it < 8; it++) {
            const m1 = a + (b - a) * 0.381966;
            const m2 = b - (b - a) * 0.381966;
            if (evalWorstCost(m1) <= evalWorstCost(m2)) b = m2;
            else a = m1;
          }
          const bestX = clampNumber(0.5 * (a + b), lo, hi);
          const bestCost = evalWorstCost(bestX);
          if (bestCost < origCost - 1.5 && Math.abs(bestX - lockX0) > 1e-4) {
            for (let j = gStart; j <= gEnd; j++) {
              pFlat[j * 8] = bestX;
              boxes[j].preferredX = bestX;
              if (boxes[j].x[0] > bestX || boxes[j].x[1] < bestX) {
                boxes[j].x = [Math.min(boxes[j].x[0], bestX), Math.max(boxes[j].x[1], bestX)];
              }
            }
          }
        }
      }
      gStart = gEnd + 1;
    }
  }

  // Smooth < 65ms opposite-hand slivers at the trailing edge of a SUSTAIN_LOCK or SAME_KEY_REATTACK
  // before a shifted pose or fresh chord (e.g., Jiangnan b=370.34, cls-liz-et5, cls-pd-schub-d935-1).
  // Never splits a multi-knot SUSTAIN_LOCK starting at j by mutating only knot j.
  for (let j = 2; j < nKnots; j++) {
    const regPrev = segRegimes[j - 1];
    if (regPrev !== 'SUSTAIN_LOCK' && regPrev !== 'SAME_KEY_REATTACK') continue;
    if (segRegimes[j - 2] !== regPrev) continue;
    const xPrev = pFlat[(j - 1) * 8];
    const xCur = pFlat[j * 8];
    const dxKeys = Math.abs(xCur - xPrev) / WHITE_KEY_PITCH;
    if (dxKeys < 0.08) continue;
    if (Math.abs(pFlat[(j - 2) * 8] - xPrev) > 1e-6) continue;
    const tSliver = knots[j].timeSec - knots[j - 1].timeSec;
    if (tSliver >= 0.065) continue;
    if (dxKeys / Math.max(1e-4, tSliver) <= 42) continue;

    const bxPrev = boxes[j - 1];
    const bxCur = boxes[j];
    const hasNextSeg = j + 1 < nKnots;
    const tNext = hasNextSeg ? knots[j + 1].timeSec - knots[j].timeSec : 0;
    let curIsStrictSubset =
      regPrev === 'SUSTAIN_LOCK' &&
      hasNextSeg &&
      (segRegimes[j] === 'SUSTAIN_LOCK' || segRegimes[j] === 'SAME_KEY_REATTACK') &&
      bxCur.activeNotes.length > 0 &&
      bxCur.activeNotes.length < bxPrev.activeNotes.length;
    if (curIsStrictSubset) {
      for (let q = 0; q < bxCur.activeNotes.length; q++) {
        const nid = bxCur.activeNotes[q].id;
        let found = false;
        for (let p = 0; p < bxPrev.activeNotes.length; p++) {
          if (bxPrev.activeNotes[p].id === nid && bxPrev.activeNotes[p].finger === bxCur.activeNotes[q].finger) {
            found = true;
            break;
          }
        }
        if (!found) { curIsStrictSubset = false; break; }
      }
    }
    if (curIsStrictSubset && tNext >= 0.055 && tNext <= 0.20) {
      // Shift happens across [j..j+1] (inside the 0.22s hold-start settle window) instead of [j-1..j]
      for (let ch = 0; ch < 7; ch++) pFlat[j * 8 + ch] = pFlat[(j - 1) * 8 + ch];
      bxCur.preferredX = pFlat[j * 8];
      bxCur.preferredY = pFlat[j * 8 + 1];
      bxCur.preferredZ = pFlat[j * 8 + 2];
      bxCur.x = [Math.min(bxCur.x[0], bxCur.preferredX), Math.max(bxCur.x[1], bxCur.preferredX)];
      bxCur.y = [Math.min(bxCur.y[0], bxCur.preferredY), Math.max(bxCur.y[1], bxCur.preferredY)];
      bxCur.z = [Math.min(bxCur.z[0], bxCur.preferredZ), Math.max(bxCur.z[1], bxCur.preferredZ)];
      continue;
    }

    // Find start of this constant-X locked span so we never shift the span's entry knot
    let spanStart = j - 2;
    while (
      spanStart > 0 &&
      segRegimes[spanStart - 1] === regPrev &&
      Math.abs(pFlat[(spanStart - 1) * 8] - xPrev) < 1e-6
    ) {
      spanStart--;
    }
    const tAvail = knots[j].timeSec - knots[spanStart].timeSec;
    const needSec = clampNumber((1.5 * dxKeys) / 45, 0.065, 0.085);
    const glideSpan = Math.min(needSec, tAvail * 0.45, 0.085);
    if (glideSpan > tSliver + 0.004) {
      for (let m = j - 1; m > spanStart; m--) {
        const dtBack = knots[j].timeSec - knots[m].timeSec;
        if (dtBack >= glideSpan) break;
        const bxM = boxes[m];
        const uM = clampNumber(1 - dtBack / glideSpan, 0, 1);
        const sM = smoothstepNumber(uM, 0, 1);
        const interpX = lerpNumber(xPrev, xCur, sM);
        const interpY = lerpNumber(pFlat[m * 8 + 1], pFlat[j * 8 + 1], sM);
        const interpZ = lerpNumber(pFlat[m * 8 + 2], pFlat[j * 8 + 2], sM);
        const safeX = bxM.activeNotes.length > 0 ? clampNumber(interpX, bxM.x[0], bxM.x[1]) : interpX;
        pFlat[m * 8] = safeX;
        pFlat[m * 8 + 1] = clampNumber(interpY, bxM.y[0], bxM.y[1]);
        pFlat[m * 8 + 2] = clampNumber(interpZ, bxM.z[0], bxM.z[1]);
        bxM.preferredX = pFlat[m * 8];
        bxM.preferredY = pFlat[m * 8 + 1];
        bxM.preferredZ = pFlat[m * 8 + 2];
      }
    }
  }

  // Solve tridiagonal C2 velocities per channel on unanchored interior runs [runStart .. runEnd]
  // (using module-level solveSplineRunForChannel to keep function size small for JIT)

  // Corridor minimum-jerk X & Y relaxation inside [box.x, box.y] & safe two-hand clearance
  const origX = splineOrigX;
  const origY = splineOrigY;
  for (let k = 0; k < nKnots; k++) {
    origX[k] = pFlat[k * 8];
    origY[k] = pFlat[k * 8 + 1];
  }
  for (let sweep = 0; sweep < 12; sweep++) {
    const forward = (sweep & 1) === 0;
    const kStart = forward ? 1 : nKnots - 2;
    const kEnd = forward ? nKnots - 1 : 0;
    const kStep = forward ? 1 : -1;
    for (let k = kStart; k !== kEnd; k += kStep) {
      if (knotAnchored[k]) continue;
      const prevBx = boxes[k - 1];
      const curBx = boxes[k];
      const nextBx = boxes[k + 1];
      const T0 = Math.max(1e-4, knots[k].timeSec - knots[k - 1].timeSec);
      const T1 = Math.max(1e-4, knots[k + 1].timeSec - knots[k].timeSec);
      const off = k * 8;
      const pxPrev = pFlat[(k - 1) * 8];
      const pxCur = pFlat[off];
      const pxNext = pFlat[(k + 1) * 8];
      const fast0 = Math.abs(pxCur - pxPrev) / (T0 * WHITE_KEY_PITCH);
      const fast1 = Math.abs(pxNext - pxCur) / (T1 * WHITE_KEY_PITCH);
      if (curBx.activeNotes.length === 0) {
        if (curBx.regime === 'END_TAIL') continue;
        const isIdleSettle = curBx.regime === 'IDLE_PARK';
        const isFastOrBridge =
          (curBx.regime === 'ACTIVE_TRANSITION' && (T0 < 0.22 || T1 < 0.22 || fast0 > 24 || fast1 > 24)) ||
          isIdleSettle;
        if (!isFastOrBridge) continue;
      }
      let sameActiveAsPrev =
        curBx.regime === 'ACTIVE_TRANSITION' &&
        curBx.activeNotes.length > 0 &&
        curBx.activeNotes.length === prevBx.activeNotes.length;
      if (sameActiveAsPrev) {
        for (let q = 0; q < curBx.activeNotes.length; q++) {
          if (curBx.activeNotes[q].id !== prevBx.activeNotes[q].id) {
            sameActiveAsPrev = false;
            break;
          }
        }
      }
      const isActiveMicro = sameActiveAsPrev && (T0 < 0.095 || T1 < 0.095);
      const maxFast = fast0 > fast1 ? fast0 : fast1;
      if (curBx.x[1] - curBx.x[0] >= 0.01 || curBx.activeNotes.length === 0) {
        const midX = (T1 * pxPrev + T0 * pxNext) / (T0 + T1);
        const relaxW =
          curBx.activeNotes.length === 0
            ? 1.0
            : maxFast > 34
              ? 1.0
              : maxFast > 24
                ? lerpNumber(0.84, 1.0, (maxFast - 24) / 10)
                : isActiveMicro
                  ? 0.94
                  : 0.72;
        const blended = origX[k] + (midX - origX[k]) * relaxW;
        const otherBx = hand === 'left' ? knots[k].right : knots[k].left;
        let crossing = false;
        for (let q = 0; q < curBx.activeNotes.length; q++) {
          if (curBx.activeNotes[q].isCrossover) {
            crossing = true;
            break;
          }
        }
        if (!crossing) {
          for (let q = 0; q < otherBx.activeNotes.length; q++) {
            if (otherBx.activeNotes[q].isCrossover) {
              crossing = true;
              break;
            }
          }
        }
        if (!crossing && curBx.activeNotes.length === 0) {
          for (let q = 0; q < nextBx.activeNotes.length; q++) {
            if (nextBx.activeNotes[q].isCrossover) {
              crossing = true;
              break;
            }
          }
          if (!crossing) {
            const otherNext = hand === 'left' ? knots[k + 1].right : knots[k + 1].left;
            if (hand === 'left' ? pxNext > otherNext.preferredX - 0.5 : pxNext < otherNext.preferredX + 0.5) {
              crossing = true;
            }
          }
        }
        const spanLo = pxPrev < pxNext ? pxPrev : pxNext;
        const spanHi = pxPrev > pxNext ? pxPrev : pxNext;
        // NEVER widen active knots outside their GLB splay cone [curBx.x[0], curBx.x[1]]
        const widenFlight =
          curBx.activeNotes.length === 0 &&
          (curBx.regime === 'IDLE_PARK' ||
            (curBx.regime === 'ACTIVE_TRANSITION' && (crossing || T0 < 0.22 || T1 < 0.22 || maxFast > 24)));
        let safeLo = widenFlight ? Math.min(curBx.x[0], spanLo) : curBx.x[0];
        let safeHi = widenFlight ? Math.max(curBx.x[1], spanHi) : curBx.x[1];
        // Do not relax a crossed release knot sideways into the opposite hand's palm (e.g. tonghua b=71.76)
        const prevWasCrossedOver =
          bothHandsPresent &&
          curBx.activeNotes.length === 0 &&
          prevBx.activeNotes.length > 0 &&
          (hand === 'left'
            ? pxPrev > knots[k - 1].right.preferredX + 0.05
            : pxPrev < knots[k - 1].left.preferredX - 0.05);
        if (prevWasCrossedOver) {
          continue;
        }
        if (curBx.activeNotes.length === 0 && (T0 < 0.04 || T1 < 0.04)) {
          safeLo = spanLo;
          safeHi = spanHi;
        }
        if (!crossing && bothHandsPresent) {
          const otherPrev = hand === 'left' ? knots[k - 1].right : knots[k - 1].left;
          const otherNext = hand === 'left' ? knots[k + 1].right : knots[k + 1].left;
          const gapPrev = hand === 'left' ? otherPrev.preferredX - pxPrev : pxPrev - otherPrev.preferredX;
          const gapNext = hand === 'left' ? otherNext.preferredX - pxNext : pxNext - otherNext.preferredX;
          const effSep = isActiveMicro
            ? Math.min(MIN_PALM_SEPARATION_X, Math.max(1.0, Math.min(gapPrev, gapNext)))
            : Math.min(MIN_PALM_SEPARATION_X, Math.max(0.85, Math.min(gapPrev, gapNext)));
          if (hand === 'left') {
            safeHi = Math.min(safeHi, Math.max(origX[k], otherBx.preferredX - effSep));
          } else {
            safeLo = Math.max(safeLo, Math.min(origX[k], otherBx.preferredX + effSep));
          }
        }
        if (
          safeLo <= safeHi &&
          (prevBx.preferredX !== curBx.preferredX ||
            nextBx.preferredX !== curBx.preferredX ||
            ((isActiveMicro || curBx.activeNotes.length === 0) && (pxPrev !== pxCur || pxNext !== pxCur)))
        ) {
          pFlat[off] = blended < safeLo ? safeLo : blended > safeHi ? safeHi : blended;
        }
      }
      if (curBx.y[1] - curBx.y[0] >= 0.02 && !(curBx.activeNotes.length === 0 && curBx.preferredY > WHITE_KEY_TOP_Y + 1.05)) {
        const midY = (T1 * pFlat[(k - 1) * 8 + 1] + T0 * pFlat[(k + 1) * 8 + 1]) / (T0 + T1);
        const blendedY = origY[k] + (midY - origY[k]) * 0.72;
        if (prevBx.preferredY !== curBx.preferredY || nextBx.preferredY !== curBx.preferredY) {
          const yLo = curBx.y[0];
          const yHi = curBx.y[1];
          pFlat[off + 1] = blendedY < yLo ? yLo : blendedY > yHi ? yHi : blendedY;
        }
      }
      if (curBx.activeNotes.length === 0 && (T0 < 0.14 || T1 < 0.14)) {
        const pzPrev = pFlat[(k - 1) * 8 + 2];
        const pzCur = pFlat[off + 2];
        const pzNext = pFlat[(k + 1) * 8 + 2];
        if (pzPrev !== pzCur || pzNext !== pzCur) {
          const midZ = (T1 * pzPrev + T0 * pzNext) / (T0 + T1);
          const blendedZ = pzCur + (midZ - pzCur) * 0.90;
          const zLo = Math.min(curBx.z[0], pzPrev, pzNext);
          const zHi = Math.max(curBx.z[1], pzPrev, pzNext);
          if (zLo <= zHi) {
            pFlat[off + 2] = blendedZ < zLo ? zLo : blendedZ > zHi ? zHi : blendedZ;
          }
        }
      }
    }
  }

  // Align < 22ms active-to-active micro-arpeggio slivers inside their shared splay-cone
  // intersection so tiny unquantized chord-roll onsets (e.g. cls-rav-ondi 2-6ms) don't spike X velocity.
  for (let pass = 0; pass < 2; pass++) {
    for (let k = 0; k + 1 < nKnots; k++) {
      if (segHasActive[k] === 0 || segRegimes[k] !== 'ACTIVE_TRANSITION') continue;
      const T = knots[k + 1].timeSec - knots[k].timeSec;
      if (T >= 0.022 || T <= 0) continue;
      const x0 = pFlat[k * 8];
      const x1 = pFlat[(k + 1) * 8];
      const avgK = Math.abs(x1 - x0) / (T * WHITE_KEY_PITCH);
      if (avgK <= 55) continue;
      const b0 = boxes[k];
      const b1 = boxes[k + 1];
      if (b0.activeNotes.length === 0 || b1.activeNotes.length === 0) continue;
      const interLo = Math.max(b0.x[0], b1.x[0]);
      const interHi = Math.min(b0.x[1], b1.x[1]);
      if (interLo > interHi) continue;
      let targetX = clampNumber(0.5 * (x0 + x1), interLo, interHi);
      if (!knotAnchored[k] && knotAnchored[k + 1]) {
        targetX = clampNumber(x1, b0.x[0], b0.x[1]);
      } else if (knotAnchored[k] && !knotAnchored[k + 1]) {
        targetX = clampNumber(x0, b1.x[0], b1.x[1]);
      } else if (knotAnchored[k] && knotAnchored[k + 1]) {
        continue;
      }
      if (bothHandsPresent) {
        const o0 = hand === 'left' ? knots[k].right : knots[k].left;
        const o1 = hand === 'left' ? knots[k + 1].right : knots[k + 1].left;
        const gap0 = hand === 'left' ? o0.preferredX - x0 : x0 - o0.preferredX;
        const gap1 = hand === 'left' ? o1.preferredX - x1 : x1 - o1.preferredX;
        const effSep = Math.min(MIN_PALM_SEPARATION_X, Math.max(0.85, Math.min(gap0, gap1)));
        if (hand === 'left') {
          const maxL = Math.max(Math.min(x0, x1), Math.min(o0.preferredX, o1.preferredX) - effSep);
          if (targetX > maxL) targetX = clampNumber(maxL, interLo, interHi);
        } else {
          const minR = Math.min(Math.max(x0, x1), Math.max(o0.preferredX, o1.preferredX) + effSep);
          if (targetX < minR) targetX = clampNumber(minR, interLo, interHi);
        }
      }
      if (!knotAnchored[k]) pFlat[k * 8] = clampNumber(targetX, b0.x[0], b0.x[1]);
      if (!knotAnchored[k + 1]) pFlat[(k + 1) * 8] = clampNumber(targetX, b1.x[0], b1.x[1]);
    }
  }

  let idx = 0;
  while (idx < nKnots - 1) {
    if (knotAnchored[idx] && knotAnchored[idx + 1]) {
      idx++;
      continue;
    }
    const runStart = idx;
    let runEnd = idx + 1;
    while (runEnd < nKnots - 1 && !knotAnchored[runEnd]) {
      runEnd++;
    }
    if (runEnd - runStart >= 2) {
      for (let ch = 0; ch < 7; ch++) {
        solveSplineRunForChannel(knots, runStart, runEnd, ch);
      }
    }
    idx = runEnd;
  }

  return assembleHandSegmentsTop(knots, boxes, segRegimes, pFlat, vFlat, aFlat, nKnots);
}

const clampOut = new Float64Array(4);

function clampChannelTangentOvershoot(
  pc0: number,
  pc1: number,
  vc0Init: number,
  vc1Init: number,
  ac0Init: number,
  ac1Init: number,
  b0: AxisBounds,
  b1: AxisBounds,
  T: number,
  T2: number,
): boolean {
  let vc0 = vc0Init;
  let vc1 = vc1Init;
  let ac0 = ac0Init;
  let ac1 = ac1Init;
  const segMin = pc0 < pc1 ? pc0 : pc1;
  const segMax = pc0 > pc1 ? pc0 : pc1;
  const bMin = b0[0] < b1[0] ? b0[0] : b1[0];
  const bMax = b0[1] > b1[1] ? b0[1] : b1[1];
  const loEnv = bMin < segMin ? bMin : segMin;
  const hiEnv = bMax > segMax ? bMax : segMax;
  const loLim = loEnv - 1e-4 > segMin - 0.04 ? loEnv - 1e-4 : segMin - 0.04;
  const hiLim = hiEnv + 1e-4 < segMax + 0.04 ? hiEnv + 1e-4 : segMax + 0.04;
  let changed = false;
  for (let halve = 0; halve < 4; halve++) {
    const val25 =
      0.896484375 * pc0 +
      0.103515625 * pc1 +
      T * (0.1845703125 * vc0 - 0.0380859375 * vc1) +
      T2 * (0.01318359375 * ac0 + 0.00439453125 * ac1);
    const val50 = 0.5 * (pc0 + pc1) + 0.15625 * T * (vc0 - vc1) + 0.015625 * T2 * (ac0 + ac1);
    const val75 =
      0.103515625 * pc0 +
      0.896484375 * pc1 +
      T * (0.0380859375 * vc0 - 0.1845703125 * vc1) +
      T2 * (0.00439453125 * ac0 + 0.01318359375 * ac1);
    const minV = val25 < val50 ? (val25 < val75 ? val25 : val75) : val50 < val75 ? val50 : val75;
    const maxV = val25 > val50 ? (val25 > val75 ? val25 : val75) : val50 > val75 ? val50 : val75;
    if (minV >= loLim && maxV <= hiLim) {
      clampOut[0] = vc0;
      clampOut[1] = vc1;
      clampOut[2] = ac0;
      clampOut[3] = ac1;
      return changed;
    }
    changed = true;
    if (halve === 3) {
      clampOut[0] = 0;
      clampOut[1] = 0;
      clampOut[2] = 0;
      clampOut[3] = 0;
      return true;
    }
    vc0 *= 0.5;
    vc1 *= 0.5;
    ac0 *= 0.25;
    ac1 *= 0.25;
  }
  clampOut[0] = vc0;
  clampOut[1] = vc1;
  clampOut[2] = ac0;
  clampOut[3] = ac1;
  return changed;
}

function assembleHandSegmentsTop(
  knots: readonly FeasibleCorridorKnot[],
  boxes: readonly HandCorridorBox[],
  segRegimes: readonly TrajectoryRegime[],
  pFlat: Float64Array,
  vFlat: Float64Array,
  aFlat: Float64Array,
  nKnots: number,
): TrajectorySegment[] {
  const pArr: SplineChannel8[] = [];
  const vArr: SplineChannel8[] = [];
  const aArr: SplineChannel8[] = [];
  for (let k = 0; k < nKnots; k++) {
    const off = k * 8;
    const x = pFlat[off];
    const y = pFlat[off + 1];
    const z = pFlat[off + 2];
    const sx = pFlat[off + 3];
    const yaw = pFlat[off + 4];
    const pitch = pFlat[off + 5];
    const roll = pFlat[off + 6];
    const gain = pFlat[off + 7];
    if (
      k > 0 &&
      pArr[k - 1][0] === x &&
      pArr[k - 1][1] === y &&
      pArr[k - 1][2] === z &&
      pArr[k - 1][3] === sx &&
      pArr[k - 1][4] === yaw &&
      pArr[k - 1][5] === pitch &&
      pArr[k - 1][6] === roll &&
      pArr[k - 1][7] === gain
    ) {
      pArr.push(pArr[k - 1]);
    } else {
      pArr.push([x, y, z, sx, yaw, pitch, roll, gain]);
    }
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
    let v0 = vArr[i];
    let v1 = vArr[i + 1];
    let a0 = aArr[i];
    let a1 = aArr[i + 1];

    if (p0 === p1) {
      segments.push({
        startBeat: k0.beat,
        endBeat: k1.beat,
        startSec: k0.timeSec,
        endSec: k1.timeSec,
        regime: reg,
        p0,
        p1,
        v0: ZERO_CHANNEL_CONST,
        v1: ZERO_CHANNEL_CONST,
        a0: ZERO_CHANNEL_CONST,
        a1: ZERO_CHANNEL_CONST,
      });
      continue;
    }

    const T = Math.max(1e-4, k1.timeSec - k0.timeSec);
    const T2 = T * T;
    if (reg === 'SUSTAIN_LOCK' || reg === 'SAME_KEY_REATTACK') {
      let a0Lock = ZERO_CHANNEL_CONST;
      let a1Lock = ZERO_CHANNEL_CONST;
      const dxLock = p1[0] - p0[0];
      const avgLockK = Math.abs(dxLock) / (T * WHITE_KEY_PITCH);
      if (avgLockK > 20) {
        const cLock =
          avgLockK > 46
            ? clampNumber(10 + ((avgLockK - 46) / 10) * 2, 10, 12)
            : clampNumber((avgLockK - 20) / 14, 0, 1) * 10;
        if (cLock > 1e-4) {
          a0Lock = [0, 0, 0, 0, 0, 0, 0, 0];
          a1Lock = [0, 0, 0, 0, 0, 0, 0, 0];
          for (let ch = 0; ch < 3; ch++) {
            const dCh = p1[ch] - p0[ch];
            if (Math.abs(dCh) > 1e-7) {
              const accMag = (cLock * dCh) / T2;
              a0Lock[ch] = accMag;
              a1Lock[ch] = -accMag;
            }
          }
        }
      }
      segments.push({
        startBeat: k0.beat,
        endBeat: k1.beat,
        startSec: k0.timeSec,
        endSec: k1.timeSec,
        regime: reg,
        p0,
        p1,
        v0: ZERO_CHANNEL_CONST,
        v1: ZERO_CHANNEL_CONST,
        a0: a0Lock,
        a1: a1Lock,
      });
      continue;
    }

    let clonedV0 = false;
    let clonedV1 = false;
    let clonedA0 = false;
    let clonedA1 = false;
    const bx0 = boxes[i];
    const bx1 = boxes[i + 1];
    for (let ch = 0; ch < 7; ch++) {
      const vc0Init = v0[ch];
      const vc1Init = v1[ch];
      const ac0Init = a0[ch];
      const ac1Init = a1[ch];
      if (vc0Init === 0 && vc1Init === 0 && ac0Init === 0 && ac1Init === 0) continue;
      const b0 =
        ch === 0
          ? bx0.x
          : ch === 1
            ? bx0.y
            : ch === 2
              ? bx0.z
              : ch === 3
                ? bx0.spreadX
                : ch === 4
                  ? bx0.yaw
                  : ch === 5
                    ? bx0.pitch
                    : bx0.roll;
      const b1 =
        ch === 0
          ? bx1.x
          : ch === 1
            ? bx1.y
            : ch === 2
              ? bx1.z
              : ch === 3
                ? bx1.spreadX
                : ch === 4
                  ? bx1.yaw
                  : ch === 5
                    ? bx1.pitch
                    : bx1.roll;
      if (
        clampChannelTangentOvershoot(
          p0[ch],
          p1[ch],
          vc0Init,
          vc1Init,
          ac0Init,
          ac1Init,
          b0,
          b1,
          T,
          T2,
        )
      ) {
        const vc0 = clampOut[0];
        const vc1 = clampOut[1];
        const ac0 = clampOut[2];
        const ac1 = clampOut[3];
        if (vc0 !== vc0Init) {
          if (!clonedV0) { v0 = [...v0]; clonedV0 = true; }
          v0[ch] = vc0;
        }
        if (vc1 !== vc1Init) {
          if (!clonedV1) { v1 = [...v1]; clonedV1 = true; }
          v1[ch] = vc1;
        }
        if (ac0 !== ac0Init) {
          if (!clonedA0) { a0 = [...a0]; clonedA0 = true; }
          a0[ch] = ac0;
        }
        if (ac1 !== ac1Init) {
          if (!clonedA1) { a1 = [...a1]; clonedA1 = true; }
          a1[ch] = ac1;
        }
      }
    }

    // Flat-top quintic velocity shaping for fast zero-tangent segments:
    // Setting a0 = +c*d/T^2, a1 = -c*d/T^2 with c in [0, 12] gives strictly monotone
    // v(s) = (d/T) * (c*u + (30 - 5*c)*u^2), u = s(1-s), lowering peak velocity from
    // 1.875*avgVel (c=0) down to 1.250*avgVel (c=10) / 1.200*avgVel (c=12) with zero overshoot.
    const dxSeg = p1[0] - p0[0];
    const avgVelKeys = Math.abs(dxSeg) / (T * WHITE_KEY_PITCH);
    if (v0[0] === 0 && v1[0] === 0 && a0[0] === 0 && a1[0] === 0) {
      const cShape =
        reg === 'END_TAIL'
          ? clampNumber((avgVelKeys - 6.5) / 4.5, 0, 1) * 10
          : avgVelKeys > 46
            ? clampNumber(10 + ((avgVelKeys - 46) / 10) * 2, 10, 12)
            : clampNumber((avgVelKeys - 18) / 14, 0, 1) * 10;
      if (cShape > 1e-4) {
        for (let ch = 0; ch < 3; ch++) {
          if (v0[ch] === 0 && v1[ch] === 0 && a0[ch] === 0 && a1[ch] === 0) {
            const dCh = p1[ch] - p0[ch];
            if (Math.abs(dCh) > 1e-7) {
              const accMag = (cShape * dCh) / T2;
              if (!clonedA0) { a0 = [...a0]; clonedA0 = true; }
              if (!clonedA1) { a1 = [...a1]; clonedA1 = true; }
              a0[ch] = accMag;
              a1[ch] = -accMag;
            }
          }
        }
      }
    } else if (avgVelKeys > 28) {
      // Guard fast spline-coupled X segments against peak velocity overshoot across s = 0.25, 0.50, 0.75
      const invT = 1 / T;
      const vc0 = v0[0];
      const vc1 = v1[0];
      const ac0 = a0[0];
      const ac1 = a1[0];
      const evalVelX = (s: number): number => {
        const s2 = s * s;
        const s3 = s2 * s;
        const s4 = s3 * s;
        const dh01 = 30 * s2 - 60 * s3 + 30 * s4;
        const dh10 = 1 - 18 * s2 + 32 * s3 - 15 * s4;
        const dh11 = -12 * s2 + 28 * s3 - 15 * s4;
        const dh20 = s - 4.5 * s2 + 6 * s3 - 2.5 * s4;
        const dh21 = 1.5 * s2 - 4 * s3 + 2.5 * s4;
        return Math.abs(dh01 * dxSeg * invT + dh10 * vc0 + dh11 * vc1 + T * (dh20 * ac0 + dh21 * ac1));
      };
      const vPeak = Math.max(evalVelX(0.25), evalVelX(0.5), evalVelX(0.75));
      const vLim = Math.max(WHITE_KEY_PITCH * 62, Math.abs(dxSeg) * invT * 1.32);
      if (vPeak > vLim) {
        const avgV = dxSeg * invT;
        const dir = avgV >= 0 ? 1 : -1;
        const maxEndV = Math.min(Math.abs(avgV) * 1.15, WHITE_KEY_PITCH * 58);
        if (!clonedV0) { v0 = [...v0]; clonedV0 = true; }
        if (!clonedV1) { v1 = [...v1]; clonedV1 = true; }
        if (!clonedA0) { a0 = [...a0]; clonedA0 = true; }
        if (!clonedA1) { a1 = [...a1]; clonedA1 = true; }
        v0[0] = vc0 * dir > 0 ? dir * Math.min(Math.abs(vc0), maxEndV) : 0;
        v1[0] = vc1 * dir > 0 ? dir * Math.min(Math.abs(vc1), maxEndV) : 0;
        a0[0] = 0;
        a1[0] = 0;
      }
    }

    segments.push({
      startBeat: k0.beat,
      endBeat: k1.beat,
      startSec: k0.timeSec,
      endSec: k1.timeSec,
      regime: reg,
      p0,
      p1,
      v0,
      v1,
      a0,
      a1,
    });
  }

  // Unify multi-segment empty flight runs (sliced by opposite-hand knots) into a single exact
  // flat-top quintic polynomial in X so opposite-hand knot splits never introduce double-hump
  // velocity spikes (1.48x -> 1.20x-1.25x peak velocity, exact C^infinity across the flight).
  let rStart = 0;
  while (rStart < segments.length) {
    const regS = segRegimes[rStart];
    if (
      (regS !== 'ACTIVE_TRANSITION' && regS !== 'IDLE_PARK') ||
      Math.abs(segments[rStart].v0[0]) > WHITE_KEY_PITCH * 4
    ) {
      rStart++;
      continue;
    }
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
      const pStartX = segments[rStart].p0[0];
      const pEndX = segments[rEnd].p1[0];
      const deltaX = pEndX - pStartX;
      const t0 = knots[rStart].timeSec;
      const Ttot = Math.max(1e-4, knots[rEnd + 1].timeSec - t0);
      const avgK = Math.abs(deltaX) / (Ttot * WHITE_KEY_PITCH);
      if (avgK > 16) {
        const xLo = Math.min(pStartX, pEndX) - 1e-3;
        const xHi = Math.max(pStartX, pEndX) + 1e-3;
        let mono = true;
        for (let i = rStart; i < rEnd; i++) {
          const xi = segments[i].p1[0];
          if (xi < xLo || xi > xHi) {
            mono = false;
            break;
          }
        }
        // Only unify if every interior knot stays within safe corridor bounds (never pull through opposite hand)
        const c =
          avgK > 46
            ? clampNumber(10 + ((avgK - 46) / 10) * 2, 10, 12)
            : clampNumber((avgK - 16) / 14, 0, 1) * 10;
        if (mono) {
          const invT = 1 / Ttot;
          let interiorSafe = true;
          for (let i = rStart; i < rEnd; i++) {
            const sB = clampNumber((knots[i + 1].timeSec - t0) * invT, 0, 1);
            const sB2 = sB * sB, sB3 = sB2 * sB, sB4 = sB3 * sB, sB5 = sB4 * sB;
            const candX = pStartX + deltaX * (10 * sB3 - 15 * sB4 + 6 * sB5 + c * (0.5 * sB2 - 2 * sB3 + 2.5 * sB4 - sB5));
            const kBx = boxes[i + 1];
            const oBx = kBx === knots[i + 1].left ? knots[i + 1].right : knots[i + 1].left;
            const isLeftSide = kBx === knots[i + 1].left;
            if (oBx.activeNotes.length > 0 && kBx.preferredY < WHITE_KEY_TOP_Y + 1.00) {
              const curGap = isLeftSide ? oBx.preferredX - kBx.preferredX : kBx.preferredX - oBx.preferredX;
              const newGap = isLeftSide ? oBx.preferredX - candX : candX - oBx.preferredX;
              if (curGap >= 0.35 && newGap < Math.min(curGap - 0.05, MIN_PALM_SEPARATION_X)) {
                interiorSafe = false;
                break;
              }
            }
          }
          if (!interiorSafe) mono = false;
        }
        if (mono) {
          const invT = 1 / Ttot;
          const invT2 = invT * invT;
          for (let i = rStart; i <= rEnd; i++) {
            const seg = segments[i];
            const sA = clampNumber((knots[i].timeSec - t0) * invT, 0, 1);
            const sB = clampNumber((knots[i + 1].timeSec - t0) * invT, 0, 1);
            const uA = sA * (1 - sA);
            const uB = sB * (1 - sB);
            const sA2 = sA * sA, sA3 = sA2 * sA, sA4 = sA3 * sA, sA5 = sA4 * sA;
            const sB2 = sB * sB, sB3 = sB2 * sB, sB4 = sB3 * sB, sB5 = sB4 * sB;
            const posA =
              i === rStart
                ? pStartX
                : pStartX + deltaX * (10 * sA3 - 15 * sA4 + 6 * sA5 + c * (0.5 * sA2 - 2 * sA3 + 2.5 * sA4 - sA5));
            const posB =
              i === rEnd
                ? pEndX
                : pStartX + deltaX * (10 * sB3 - 15 * sB4 + 6 * sB5 + c * (0.5 * sB2 - 2 * sB3 + 2.5 * sB4 - sB5));
            const velA = i === rStart ? 0 : deltaX * invT * (c * uA + (30 - 5 * c) * uA * uA);
            const velB = i === rEnd ? 0 : deltaX * invT * (c * uB + (30 - 5 * c) * uB * uB);
            const accA = deltaX * invT2 * (1 - 2 * sA) * (c + (60 - 10 * c) * uA);
            const accB = deltaX * invT2 * (1 - 2 * sB) * (c + (60 - 10 * c) * uB);
            const np0: SplineChannel8 = [...seg.p0];
            const np1: SplineChannel8 = [...seg.p1];
            const nv0: SplineChannel8 = [...seg.v0];
            const nv1: SplineChannel8 = [...seg.v1];
            const na0: SplineChannel8 = [...seg.a0];
            const na1: SplineChannel8 = [...seg.a1];
            np0[0] = posA;
            np1[0] = posB;
            nv0[0] = velA;
            nv1[0] = velB;
            na0[0] = accA;
            na1[0] = accB;
            segments[i] = { ...seg, p0: np0, p1: np1, v0: nv0, v1: nv1, a0: na0, a1: na1 };
          }
        }
      }
    }
    rStart = rEnd + 1;
  }

  return segments;
}

function findSegmentAtBeat(segments: readonly TrajectorySegment[], beat: number): TrajectorySegment {
  let lo = 0;
  let hi = segments.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (beat <= segments[mid].endBeat) hi = mid;
    else lo = mid + 1;
  }
  return segments[lo];
}

function findNextPrepWindow(preps: readonly PrepWindow[], beat: number): PrepWindow | undefined {
  if (preps.length === 0) return undefined;
  let lo = 0;
  let hi = preps.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (preps[mid].attackBeat <= beat + BEAT_EPS) lo = mid + 1;
    else hi = mid;
  }
  return lo < preps.length ? preps[lo] : undefined;
}

function findCurrentOnset(onsets: readonly OnsetMarker[], beat: number): OnsetMarker | undefined {
  if (onsets.length === 0) return undefined;
  let lo = 0;
  let hi = onsets.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (onsets[mid].beat <= beat + BEAT_EPS) lo = mid + 1;
    else hi = mid;
  }
  const idx = lo - 1;
  return idx >= 0 && beat < onsets[idx].endBeat + BEAT_EPS ? onsets[idx] : undefined;
}

function findReattackAtBeat(
  reattacks: readonly ReattackWindow[],
  beat: number,
): ReattackWindow | undefined {
  if (reattacks.length === 0) return undefined;
  let lo = 0;
  let hi = reattacks.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (reattacks[mid].endBeat < beat - BEAT_EPS) lo = mid + 1;
    else hi = mid;
  }
  if (lo < reattacks.length) {
    const r = reattacks[lo];
    if (beat >= r.startBeat - BEAT_EPS && beat <= r.endBeat + BEAT_EPS) {
      return r;
    }
  }
  return undefined;
}

let knotScratchCap = 0;
let knotLeftHold = new Int32Array(0);
let knotRightHold = new Int32Array(0);
let knotLeftReattack = new Int32Array(0);
let knotRightReattack = new Int32Array(0);
let knotLeftIdleHold = new Int32Array(0);
let knotRightIdleHold = new Int32Array(0);
let knotLeftSubRelease = new Uint8Array(0);
let knotRightSubRelease = new Uint8Array(0);

function ensureKnotScratch(n: number): void {
  if (n <= knotScratchCap) return;
  const next = Math.max(n, knotScratchCap * 2, 256);
  knotScratchCap = next;
  knotLeftHold = new Int32Array(next);
  knotRightHold = new Int32Array(next);
  knotLeftReattack = new Int32Array(next);
  knotRightReattack = new Int32Array(next);
  knotLeftIdleHold = new Int32Array(next);
  knotRightIdleHold = new Int32Array(next);
  knotLeftSubRelease = new Uint8Array(next);
  knotRightSubRelease = new Uint8Array(next);
}

function computeIdleParkAnchorsTop(
  hand: Hand,
  ownIntervals: readonly HandIntervalMeta[],
  otherIntervals: readonly HandIntervalMeta[],
  otherHasPoses: boolean,
  secPerBeat: number,
): void {
  const defaultRestX = hand === 'left' ? -1.4 : 0.55;
  let i = 0;
  let oiStart = 0;
  while (i < ownIntervals.length) {
    if (ownIntervals[i].regime !== 'IDLE_PARK') {
      i++;
      continue;
    }
    const winStart = i;
    let winEnd = i;
    while (winEnd + 1 < ownIntervals.length && ownIntervals[winEnd + 1].regime === 'IDLE_PARK') {
      winEnd++;
    }
    const startBeat = ownIntervals[winStart].startBeat;
    const endBeat = ownIntervals[winEnd].endBeat;
    const hasRelease = !!ownIntervals[winStart].pose;
    const hasNext = !!ownIntervals[winEnd].nextPose;

    // Use exact active corridor preferredX at release & next attack so settle/prep match splay-cone X
    let releaseX = ownIntervals[winStart].pose?.x ?? ownIntervals[winStart].nextPose?.x ?? defaultRestX;
    if (winStart > 0 && ownIntervals[winStart - 1].activeNotes.length > 0) {
      releaseX = computeActiveCorridorBox(hand, ownIntervals[winStart - 1]).preferredX;
    }
    let nextX = ownIntervals[winEnd].nextPose?.x ?? releaseX;
    if (
      winEnd + 2 < ownIntervals.length &&
      ownIntervals[winEnd + 1].regime === 'ACTIVE_TRANSITION' &&
      ownIntervals[winEnd + 1].activeNotes.length === 0 &&
      ownIntervals[winEnd + 2].activeNotes.length > 0
    ) {
      nextX = computeActiveCorridorBox(hand, ownIntervals[winEnd + 2]).preferredX;
    } else if (winEnd + 1 < ownIntervals.length && ownIntervals[winEnd + 1].activeNotes.length > 0) {
      nextX = computeActiveCorridorBox(hand, ownIntervals[winEnd + 1]).preferredX;
    }

    let safeBound = hand === 'left' ? Infinity : -Infinity;
    let crossedSafeBound = hand === 'left' ? -Infinity : Infinity;
    if (otherIntervals.length > 0 && otherHasPoses) {
      while (oiStart < otherIntervals.length && otherIntervals[oiStart].endBeat < startBeat - BEAT_EPS) {
        oiStart++;
      }
      for (let oi = oiStart; oi < otherIntervals.length; oi++) {
        const oiv = otherIntervals[oi];
        if (oiv.startBeat > endBeat + BEAT_EPS) break;
        if (oiv.activeNotes.length > 0) {
          const oBox = computeSingleHandCorridorBox(hand === 'left' ? 'right' : 'left', oiv.startBeat, oiv);
          let otherHasCross = false;
          let minOtherKeyX = Infinity;
          let maxOtherKeyX = -Infinity;
          for (let k = 0; k < oiv.activeNotes.length; k++) {
            const on = oiv.activeNotes[k];
            if (on.isCrossover) otherHasCross = true;
            const kx = getCachedKeySpecPure(on.midi).x;
            if (kx < minOtherKeyX) minOtherKeyX = kx;
            if (kx > maxOtherKeyX) maxOtherKeyX = kx;
          }
          if (hand === 'left') {
            const csRight = Math.max(oBox.preferredX + IDLE_YIELD_PALM_SEPARATION_X, maxOtherKeyX + 0.44 + 0.74 + 0.36);
            if (csRight > crossedSafeBound) crossedSafeBound = csRight;
            // If active RH crossed far past idle LH to the left, LH is already clear on the right side
            if (
              otherHasCross &&
              maxOtherKeyX < Math.min(releaseX, nextX) - IDLE_YIELD_PALM_SEPARATION_X &&
              oBox.preferredX < Math.min(releaseX, nextX) - IDLE_YIELD_PALM_SEPARATION_X
            ) {
              continue;
            }
            const sPalm = oBox.preferredX - IDLE_YIELD_PALM_SEPARATION_X;
            const sKey = minOtherKeyX - 0.44 - 0.74 - 0.36;
            const s = Math.min(sPalm, sKey);
            if (s < safeBound) safeBound = s;
          } else {
            const csLeft = Math.min(oBox.preferredX - IDLE_YIELD_PALM_SEPARATION_X, minOtherKeyX - 0.44 - 0.74 - 0.36);
            if (csLeft < crossedSafeBound) crossedSafeBound = csLeft;
            // If active LH crossed far past idle RH to the right, RH is already clear on the left side
            if (
              otherHasCross &&
              minOtherKeyX > Math.max(releaseX, nextX) + IDLE_YIELD_PALM_SEPARATION_X &&
              oBox.preferredX > Math.max(releaseX, nextX) + IDLE_YIELD_PALM_SEPARATION_X
            ) {
              continue;
            }
            const sPalm = oBox.preferredX + IDLE_YIELD_PALM_SEPARATION_X;
            const sKey = maxOtherKeyX + 0.44 + 0.74 + 0.36;
            const s = Math.max(sPalm, sKey);
            if (s > safeBound) safeBound = s;
          }
        }
      }
    }

    let desiredX = hasNext ? nextX : releaseX;
    let useCrossedPark = false;
    if (hasRelease && Number.isFinite(safeBound) && Number.isFinite(crossedSafeBound)) {
      const normalNeedKeys =
        (hand === 'left' ? Math.max(0, releaseX - safeBound) : Math.max(0, safeBound - releaseX)) / WHITE_KEY_PITCH;
      if (normalNeedKeys > 11.5) {
        const crossedValid =
          crossedSafeBound >= KEY_MIN_X - 0.35 && crossedSafeBound <= KEY_MAX_X + 0.35;
        const startsOnCrossedSide =
          hand === 'left' ? releaseX >= crossedSafeBound - 0.35 : releaseX <= crossedSafeBound + 0.35;
        if (crossedValid && startsOnCrossedSide) {
          useCrossedPark = true;
        }
      }
    }
    if (useCrossedPark) {
      desiredX = hand === 'left' ? Math.max(desiredX, crossedSafeBound) : Math.min(desiredX, crossedSafeBound);
    } else if (Number.isFinite(safeBound)) {
      desiredX = hand === 'left' ? Math.min(desiredX, safeBound) : Math.max(desiredX, safeBound);
    }

    let parkX = desiredX;
    const settleIv = ownIntervals[winStart];
    const hasSettlePhase = hasRelease && (settleIv.idleHoldGroupId ?? -1) <= 0;
    if (hasSettlePhase) {
      settleIv.prepFromX = releaseX;
      let settleSec = Math.max(0.05, (settleIv.endBeat - settleIv.startBeat) * secPerBeat);
      // With flat-top quintic (1.25x peak), keep settle peak velocity <= 46 k/s.
      // ALWAYS cap progress toward nextX by maxSettleTravel first, and only move further
      // if safeBound itself requires yielding past maxSettleTravel.
      const maxSettleTravel = (46 / 1.25) * settleSec * WHITE_KEY_PITCH;
      let boundedX = clampNumber(desiredX, releaseX - maxSettleTravel, releaseX + maxSettleTravel);
      if (useCrossedPark) {
        boundedX = hand === 'left' ? Math.max(boundedX, crossedSafeBound) : Math.min(boundedX, crossedSafeBound);
      } else if (Number.isFinite(safeBound)) {
        boundedX = hand === 'left' ? Math.min(boundedX, safeBound) : Math.max(boundedX, safeBound);
      }
      parkX = boundedX;
      const actualSettleDist = Math.abs(parkX - releaseX);
      if (actualSettleDist > maxSettleTravel + 1e-4 && winEnd > winStart) {
        // Forced yield > maxSettleTravel: stretch settle up to 0.275s (< 0.30s idleDrift settle),
        // or up to 0.45s ONLY when the opposite hand stays actively within oppCloseYield range
        // across the extra settle window (so massive >14-key forced yields stay <= 58 k/s with zero idleDrift).
        const holdIv = ownIntervals[winStart + 1];
        const availHoldSec = Math.max(0, (holdIv.endBeat - holdIv.startBeat) * secPerBeat - 0.02);
        const actualSettleKeys = actualSettleDist / WHITE_KEY_PITCH;
        let maxSettleCap = 0.275;
        if (actualSettleKeys > 13.5 && otherIntervals.length > 0 && otherHasPoses) {
          const candStretch = Math.min(0.45, settleSec + availHoldSec, (1.12 * actualSettleKeys) / 56);
          if (candStretch > 0.285) {
            const otherHand: Hand = hand === 'left' ? 'right' : 'left';
            let allProbesClose = true;
            for (const frac of [0.28 / candStretch, 0.5 * (0.28 / candStretch + 1), 0.98]) {
              const probeBeat = settleIv.startBeat + (candStretch * frac) / secPerBeat;
              const oivProbe = findIntervalAtBeatTop(otherIntervals, probeBeat);
              if (!oivProbe || oivProbe.activeNotes.length === 0) {
                allProbesClose = false;
                break;
              }
              const oBoxProbe = computeSingleHandCorridorBox(otherHand, probeBeat, oivProbe);
              const estSelfX = lerpNumber(releaseX, parkX, frac);
              if (Math.abs(oBoxProbe.preferredX - estSelfX) > IDLE_YIELD_PALM_SEPARATION_X + 0.12) {
                allProbesClose = false;
                break;
              }
            }
            if (allProbesClose) {
              maxSettleCap = candStretch;
            }
          }
        }
        const wantSettleSec = Math.min(
          maxSettleCap,
          settleSec + availHoldSec,
          Math.max(settleSec, (1.12 * actualSettleKeys) / 54),
        );
        if (wantSettleSec > settleSec + 1e-4) {
          const newSettleEnd = settleIv.startBeat + wantSettleSec / secPerBeat;
          settleIv.endBeat = newSettleEnd;
          holdIv.startBeat = newSettleEnd;
          settleSec = wantSettleSec;
        }
      }
    }

    parkX = clampNumber(parkX, KEY_MIN_X - 0.35, KEY_MAX_X + 0.35);
    for (let k = winStart; k <= winEnd; k++) {
      ownIntervals[k].parkX = parkX;
    }

    // Resize prepStart AFTER parkX is known so returning from parkX to nextX stays <= 46 k/s
    // while strictly staying inside the 0.45s pre-attack prep window (<= 0.435s) for zero idleDrift.
    if (
      winEnd + 1 < ownIntervals.length &&
      ownIntervals[winEnd + 1].regime === 'ACTIVE_TRANSITION' &&
      ownIntervals[winEnd + 1].activeNotes.length === 0
    ) {
      const prepIv = ownIntervals[winEnd + 1];
      prepIv.prepFromX = parkX;
      const holdIv = ownIntervals[winEnd];
      if ((holdIv.idleHoldGroupId ?? -1) > 0) {
        const actualPrepKeys = Math.abs(nextX - parkX) / WHITE_KEY_PITCH;
        const needPrepSec = clampNumber((1.25 * actualPrepKeys) / 46, IDLE_PREP_MAX_SEC, 0.435);
        const curPrepSec = (prepIv.endBeat - prepIv.startBeat) * secPerBeat;
        if (needPrepSec > curPrepSec + 1e-4) {
          const minHoldEnd = holdIv.startBeat + 0.02 / secPerBeat;
          const newPrepStart = Math.max(minHoldEnd, prepIv.endBeat - needPrepSec / secPerBeat);
          if (newPrepStart < prepIv.startBeat - BEAT_EPS) {
            holdIv.endBeat = newPrepStart;
            prepIv.startBeat = newPrepStart;
          }
        }
      }
    }
    i = winEnd + 1;
  }
}

function advancePtrForKnotTop(
  intervals: readonly HandIntervalMeta[],
  ptr: number,
  beat: number,
  probeBeat: number,
  secPerBeat: number,
): number {
  let curPtr = ptr;
  while (curPtr + 1 < intervals.length && intervals[curPtr].endBeat <= probeBeat + BEAT_EPS) {
    const cur = intervals[curPtr];
    const nxt = intervals[curPtr + 1];
    const curDurSec = (cur.endBeat - cur.startBeat) * secPerBeat;
    const pinRelease =
      cur.activeNotes.length > 0 &&
      Math.abs(cur.endBeat - beat) <= 1.5e-3 &&
      nxt.activeNotes.length === 0 &&
      (nxt.endBeat - nxt.startBeat) * secPerBeat > 0.004 &&
      (cur.holdGroupId > 0 ||
        cur.reattackGroupId > 0 ||
        nxt.regime === 'IDLE_PARK' ||
        nxt.regime === 'END_TAIL' ||
        curDurSec >= 0.14);
    if (pinRelease) break;
    curPtr++;
  }
  return curPtr;
}

function unifyLockedSpansPassATop(
  side: 'left' | 'right',
  knots: readonly FeasibleCorridorKnot[],
  bothHandsPresent: boolean,
  holdGroupIds: Int32Array,
  reattackGroupIds: Int32Array,
  idleHoldGroupIds: Int32Array,
  subReleaseAfterHoldAtKnot: Uint8Array,
): void {
  const isLeft = side === 'left';
  const sign: 1 | -1 = isLeft ? -1 : 1;

  // 1. SUSTAIN_LOCK spans (including trailing release/pre-split boundary knot end+1)
  let k = 0;
  while (k < knots.length) {
    const g = holdGroupIds[k];
    if (g <= 0) {
      k++;
      continue;
    }
    let end = k;
    while (end + 1 < knots.length && holdGroupIds[end + 1] === g) end++;
    const bFirst = isLeft ? knots[k].left : knots[k].right;
    let lockX = bFirst.preferredX;
    let lockY = bFirst.preferredY;
    let lockZ = bFirst.preferredZ;
    let lockSpread = bFirst.preferredSpreadX;
    let lockYaw = bFirst.preferredYaw;
    for (let j = k + 1; j <= end; j++) {
      const b = isLeft ? knots[j].left : knots[j].right;
      if (isLeft ? b.preferredX < lockX : b.preferredX > lockX) lockX = b.preferredX;
      if (b.preferredY > lockY) lockY = b.preferredY;
      if (b.preferredZ < lockZ) lockZ = b.preferredZ;
      if (b.preferredSpreadX > lockSpread) lockSpread = b.preferredSpreadX;
      if (Math.abs(b.preferredYaw) > Math.abs(lockYaw)) lockYaw = b.preferredYaw;
    }
    let lockEnd = end;
    if (end + 1 < knots.length) {
      const bEnd = isLeft ? knots[end].left : knots[end].right;
      const bNext = isLeft ? knots[end + 1].left : knots[end + 1].right;
      let sameNotes = bNext.activeNotes.length === bEnd.activeNotes.length;
      if (sameNotes && bNext.activeNotes.length > 0) {
        for (let q = 0; q < bNext.activeNotes.length; q++) {
          if (bNext.activeNotes[q].id !== bEnd.activeNotes[q].id) {
            sameNotes = false;
            break;
          }
        }
      }
      if (sameNotes && holdGroupIds[end + 1] <= 0 && bNext.regime === 'ACTIVE_TRANSITION') {
        bNext.x = [Math.min(bNext.x[0], lockX), Math.max(bNext.x[1], lockX)];
        bNext.y = [Math.min(bNext.y[0], lockY), Math.max(bNext.y[1], lockY)];
        bNext.z = [Math.min(bNext.z[0], lockZ), Math.max(bNext.z[1], lockZ)];
        lockEnd = end + 1;
      }
    }
    for (let j = k; j <= lockEnd; j++) {
      const b = isLeft ? knots[j].left : knots[j].right;
      // Preserve lifted 3D collision clearance Y uniformly across the entire SUSTAIN_LOCK span
      if (lockY > b.y[1]) b.y = [b.y[0], lockY];
      if (lockY < b.y[0]) b.y = [lockY, b.y[1]];
      b.preferredX = clampNumber(lockX, b.x[0], b.x[1]);
      b.preferredY = lockY;
      b.preferredZ = clampNumber(lockZ, b.z[0], b.z[1]);
      b.preferredSpreadX = lockSpread;
      b.preferredYaw = lockYaw;
    }
    if (end + 1 < knots.length && subReleaseAfterHoldAtKnot[end + 1] === 1) {
      const bEnd = isLeft ? knots[end].left : knots[end].right;
      const bNext = isLeft ? knots[end + 1].left : knots[end + 1].right;
      if (bNext.regime !== 'IDLE_PARK' && bNext.regime !== 'END_TAIL') {
        const nextHoldG = holdGroupIds[end + 1];
        let subEnd = end + 1;
        if (nextHoldG > 0) {
          while (subEnd + 1 < knots.length && holdGroupIds[subEnd + 1] === nextHoldG) subEnd++;
        }
        let allowSubHold = true;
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
          if (sc.loX > sc.hiX || bEnd.preferredX < sc.loX - 0.015 || bEnd.preferredX > sc.hiX + 0.015) {
            allowSubHold = false;
          }
        }
        if (allowSubHold && bothHandsPresent) {
          for (let q = end + 1; q <= subEnd; q++) {
            const bQ = isLeft ? knots[q].left : knots[q].right;
            const bOther = isLeft ? knots[q].right : knots[q].left;
            const curGap = Math.abs(bQ.preferredX - bOther.preferredX);
            const lockedGap = isLeft
              ? bOther.preferredX - bEnd.preferredX
              : bEnd.preferredX - bOther.preferredX;
            if (
              lockedGap < MIN_PALM_SEPARATION_X ||
              (lockedGap < curGap - 0.04 && lockedGap < MIN_PALM_SEPARATION_X + 0.25)
            ) {
              allowSubHold = false;
              break;
            }
          }
        }
        if (allowSubHold) {
          const sp = clampNumber(bEnd.preferredSpreadX, 1.0, MAX_PALM_SPREAD_X);
          for (let q = end + 1; q <= subEnd; q++) {
            const bQ = isLeft ? knots[q].left : knots[q].right;
            bQ.x = [Math.min(bQ.x[0], bEnd.preferredX), Math.max(bQ.x[1], bEnd.preferredX)];
            bQ.y = [Math.min(bQ.y[0], bEnd.preferredY), Math.max(bQ.y[1], bEnd.preferredY)];
            bQ.z = [Math.min(bQ.z[0], bEnd.preferredZ), Math.max(bQ.z[1], bEnd.preferredZ)];
            bQ.preferredX = bEnd.preferredX;
            bQ.preferredY = bEnd.preferredY;
            bQ.preferredZ = bEnd.preferredZ;
            bQ.preferredSpreadX = sp;
            bQ.preferredYaw = clampNumber(bEnd.preferredYaw, bQ.yaw[0], bQ.yaw[1]);
          }
          if (nextHoldG > 0) {
            // Skip normal Section-1 re-processing of this already-unified sub-release hold group
            end = subEnd;
          }
        }
      }
    }
    k = end + 1;
  }

  // 2. SAME_KEY_REATTACK spans
  k = 0;
  while (k < knots.length) {
    const rg = reattackGroupIds[k];
    if (rg <= 0) {
      k++;
      continue;
    }
    let end = k;
    while (end + 1 < knots.length && reattackGroupIds[end + 1] === rg) end++;
    if (end > k) {
      let loIntersect = -Infinity;
      let hiIntersect = Infinity;
      let yLoIntersect = -Infinity;
      let yHiIntersect = Infinity;
      let zLoIntersect = -Infinity;
      let zHiIntersect = Infinity;
      let maxPrefY = -Infinity;
      let minPrefZ = Infinity;
      let anchorYaw = 0;
      let anchorSpread = 1.0;
      let outerX = sign === -1 ? Infinity : -Infinity;
      let activeCount = 0;
      for (let j = k; j <= end; j++) {
        const b = isLeft ? knots[j].left : knots[j].right;
        if (b.activeNotes.length > 0) {
          if (b.x[0] > loIntersect) loIntersect = b.x[0];
          if (b.x[1] < hiIntersect) hiIntersect = b.x[1];
          if (b.y[0] > yLoIntersect) yLoIntersect = b.y[0];
          if (b.y[1] < yHiIntersect) yHiIntersect = b.y[1];
          if (b.z[0] > zLoIntersect) zLoIntersect = b.z[0];
          if (b.z[1] < zHiIntersect) zHiIntersect = b.z[1];
          if (isLeft ? b.preferredX < outerX : b.preferredX > outerX) outerX = b.preferredX;
          activeCount++;
          if (b.preferredY > maxPrefY) maxPrefY = b.preferredY;
          if (b.preferredZ < minPrefZ) minPrefZ = b.preferredZ;
          if (Math.abs(b.preferredYaw) > Math.abs(anchorYaw)) anchorYaw = b.preferredYaw;
          if (b.preferredSpreadX > anchorSpread) anchorSpread = b.preferredSpreadX;

          // If a narrow-alley white key in this reattack chord outlasts all black keys in the chord,
          // enforce its white-only alley zMin so HandRenderer3D doesn't oscillate Z on sub-release.
          if (b.activeNotes.length >= 2) {
            let maxBlackRel = -Infinity;
            for (let q = 0; q < b.activeNotes.length; q++) {
              const an = b.activeNotes[q];
              if (getCachedKeySpecPure(an.midi).isBlack && an.release > maxBlackRel) {
                maxBlackRel = an.release;
              }
            }
            if (Number.isFinite(maxBlackRel)) {
              const specsSide = DEFAULT_HAND_FINGER_SPECS[side];
              for (let q = 0; q < b.activeNotes.length; q++) {
                const an = b.activeNotes[q];
                const ks = getCachedKeySpecPure(an.midi);
                if (ks.isBlack || an.release <= maxBlackRel + BEAT_EPS) continue;
                const pc = ((an.midi % 12) + 12) % 12;
                const f = an.finger;
                const thumbCanGoDeep = pc === 0 || pc === 4 || pc === 5 || pc === 11;
                const isNarrowAlley = (pc === 2 || pc === 7 || pc === 9) && f >= 2 && f <= 4;
                if (!isNarrowAlley && !(f === 1 && !thumbCanGoDeep)) continue;
                const fSpec = specsSide[f];
                const totalScene = (fSpec.lengths[0] + fSpec.lengths[1] + fSpec.lengths[2]) * HAND_SCALE;
                const minR = Math.max(
                  fSpec.minReachable * HAND_SCALE,
                  totalScene * (fSpec.isThumb ? 0.80 : 0.72),
                );
                const strikeY = WHITE_KEY_TOP_Y - 0.085 + ACTIVE_TIP_Y_PAD[f];
                const dyEst = strikeY - (WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET + fSpec.j0Aligned.y * HAND_SCALE);
                const dx = (ks.x - (b.preferredX + fSpec.j0Aligned.x * HAND_SCALE * b.preferredSpreadX)) / b.preferredSpreadX;
                const keyBackLim = BLACK_KEY_FRONT_Z + SIDE_CLIP_RZ[f] + (isNarrowAlley ? 0.022 : 0.015);
                const minDz = Math.max(
                  0.28,
                  Math.sqrt(Math.max(0.04, minR * minR - (isNarrowAlley ? dx * dx : 0) - dyEst * dyEst)),
                );
                const zAlleyMin = keyBackLim - fSpec.j0Aligned.z * HAND_SCALE + minDz;
                // Only raise zLoIntersect within black-key zHiIntersect so black keys stay reachable
                const cappedAlleyMin = Math.min(zAlleyMin, zHiIntersect);
                if (cappedAlleyMin > zLoIntersect) zLoIntersect = cappedAlleyMin;
              }
            }
          }
        }
      }
      // Intersect [zLo, zHi] and [yLo, yHi] across the burst so white+black reattacks don't violate narrow-alley zMin
      let anchorZ =
        zLoIntersect <= zHiIntersect
          ? clampNumber(minPrefZ, zLoIntersect, zHiIntersect)
          : 0.5 * (zLoIntersect + zHiIntersect);
      // If narrow-alley white keys force the reattack burst forward in front of the black keys
      // (z >= 1.90), strip blackLiftY so anchorY matches HandRenderer3D's active palm height
      // instead of hovering +0.14..0.17m during empty gaps (eliminates beg-calabash/wtc1-p22 bounce).
      const actualBurstShiftZ = Math.max(0, KEY_FRONT_Z + PALM_BASE_Z_OFFSET - anchorZ);
      let effectivePrefY = maxPrefY;
      if (actualBurstShiftZ < BLACK_LIFT_SHIFT_MIN) {
        const neutralFloorY = WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET;
        const neutralBaseY = WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET;
        if (effectivePrefY > neutralBaseY + 0.04) {
          effectivePrefY = yLoIntersect <= neutralFloorY + 0.02 ? neutralFloorY : neutralBaseY;
          if (effectivePrefY < yLoIntersect) yLoIntersect = effectivePrefY;
        }
      }
      let anchorY =
        yLoIntersect <= yHiIntersect
          ? clampNumber(effectivePrefY, yLoIntersect, yHiIntersect)
          : effectivePrefY;

      if (k > 0 && holdGroupIds[k - 1] > 0) {
        const bPrev = isLeft ? knots[k - 1].left : knots[k - 1].right;
        const bFirstR = isLeft ? knots[k].left : knots[k].right;
        if (
          bFirstR.activeNotes.length > 0 &&
          bFirstR.activeNotes.every((n) =>
            bPrev.activeNotes.some((pn) => pn.midi === n.midi && pn.finger === n.finger),
          )
        ) {
          if (Math.abs(bPrev.preferredX - clampNumber(bPrev.preferredX, loIntersect, hiIntersect)) <= 0.06) {
            outerX = bPrev.preferredX;
            loIntersect = Math.min(loIntersect, bPrev.preferredX);
            hiIntersect = Math.max(hiIntersect, bPrev.preferredX);
          }
          if (bPrev.preferredZ >= zLoIntersect - 0.04 && bPrev.preferredZ <= zHiIntersect + 0.04) {
            anchorZ = zLoIntersect <= zHiIntersect
              ? clampNumber(bPrev.preferredZ, zLoIntersect, zHiIntersect)
              : bPrev.preferredZ;
          }
          if (bPrev.preferredY >= yLoIntersect - 0.04 && bPrev.preferredY <= yHiIntersect + 0.04) {
            anchorY = yLoIntersect <= yHiIntersect
              ? clampNumber(bPrev.preferredY, yLoIntersect, yHiIntersect)
              : bPrev.preferredY;
          }
        }
      }
      if (activeCount > 0) {
        let yawConeLo = -Infinity;
        let yawConeHi = Infinity;
        for (let j = k; j <= end; j++) {
          const b = isLeft ? knots[j].left : knots[j].right;
          if (b.activeNotes.length > 0) {
            const c = computePureSplayConeInterval(
              side,
              b.activeNotes,
              anchorSpread,
              anchorYaw,
              anchorZ,
              anchorY,
            );
            if (c.loX > yawConeLo) yawConeLo = c.loX;
            if (c.hiX < yawConeHi) yawConeHi = c.hiX;
          }
        }
        if (loIntersect <= hiIntersect && yawConeLo <= yawConeHi) {
          let anchorX = clampNumber(outerX, loIntersect, hiIntersect);
          anchorX = clampNumber(anchorX, yawConeLo, yawConeHi);
          let yCapBurst = WHITE_KEY_TOP_Y + 1.15;
          for (let j = k; j <= end; j++) {
            const b = isLeft ? knots[j].left : knots[j].right;
            if (b.activeNotes.length > 0) {
              const cY = computeSafeActiveYMaxTop(side, b.activeNotes, anchorX, anchorZ, anchorSpread, anchorYaw);
              if (cY < yCapBurst) yCapBurst = cY;
            }
          }
          if (anchorY > yCapBurst) anchorY = Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, yCapBurst);
          for (let j = k; j <= end; j++) {
            const b = isLeft ? knots[j].left : knots[j].right;
            if (b.x[0] > anchorX || b.x[1] < anchorX) {
              b.x = [b.x[0] < anchorX ? b.x[0] : anchorX, b.x[1] > anchorX ? b.x[1] : anchorX];
            }
            if (b.y[0] > anchorY || b.y[1] < anchorY) {
              b.y = [b.y[0] < anchorY ? b.y[0] : anchorY, b.y[1] > anchorY ? b.y[1] : anchorY];
            }
            if (b.z[0] > anchorZ || b.z[1] < anchorZ) {
              b.z = [b.z[0] < anchorZ ? b.z[0] : anchorZ, b.z[1] > anchorZ ? b.z[1] : anchorZ];
            }
            b.preferredX = anchorX;
            b.preferredY = anchorY;
            b.preferredZ = anchorZ;
            b.preferredYaw = anchorYaw;
            b.preferredSpreadX = anchorSpread;
          }
        } else {
          let coneLo = -Infinity;
          let coneHi = Infinity;
          for (let j = k; j <= end; j++) {
            const b = isLeft ? knots[j].left : knots[j].right;
            if (b.activeNotes.length > 0) {
              const c = computePureSplayConeInterval(
                side,
                b.activeNotes,
                anchorSpread,
                0,
                anchorZ,
                anchorY,
              );
              if (c.loX > coneLo) coneLo = c.loX;
              if (c.hiX < coneHi) coneHi = c.hiX;
            }
          }
          if (coneLo <= coneHi) {
            const anchorX = clampNumber(outerX, coneLo, coneHi);
            let yCapBurst = WHITE_KEY_TOP_Y + 1.15;
            for (let j = k; j <= end; j++) {
              const b = isLeft ? knots[j].left : knots[j].right;
              if (b.activeNotes.length > 0) {
                const cY = computeSafeActiveYMaxTop(side, b.activeNotes, anchorX, anchorZ, anchorSpread, 0);
                if (cY < yCapBurst) yCapBurst = cY;
              }
            }
            if (anchorY > yCapBurst) anchorY = Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, yCapBurst);
            for (let j = k; j <= end; j++) {
              const b = isLeft ? knots[j].left : knots[j].right;
              if (b.x[0] > anchorX || b.x[1] < anchorX) {
                b.x = [b.x[0] < anchorX ? b.x[0] : anchorX, b.x[1] > anchorX ? b.x[1] : anchorX];
              }
              if (b.y[0] > anchorY || b.y[1] < anchorY) {
                b.y = [b.y[0] < anchorY ? b.y[0] : anchorY, b.y[1] > anchorY ? b.y[1] : anchorY];
              }
              if (b.z[0] > anchorZ || b.z[1] < anchorZ) {
                b.z = [b.z[0] < anchorZ ? b.z[0] : anchorZ, b.z[1] > anchorZ ? b.z[1] : anchorZ];
              }
              b.preferredX = anchorX;
              b.preferredY = anchorY;
              b.preferredZ = anchorZ;
              b.preferredYaw = 0;
              b.preferredSpreadX = anchorSpread;
            }
          } else {
            for (let j = k; j <= end; j++) {
              const b = isLeft ? knots[j].left : knots[j].right;
              if (b.activeNotes.length > 0) {
                b.preferredX = clampNumber(outerX, b.x[0], b.x[1]);
              }
            }
            for (let j = k; j <= end; j++) {
              const b = isLeft ? knots[j].left : knots[j].right;
              if (b.activeNotes.length === 0) {
                let prevActX = NaN;
                let nextActX = NaN;
                for (let p = j - 1; p >= k; p--) {
                  const bp = isLeft ? knots[p].left : knots[p].right;
                  if (bp.activeNotes.length > 0) { prevActX = bp.preferredX; break; }
                }
                for (let p = j + 1; p <= end; p++) {
                  const bn = isLeft ? knots[p].left : knots[p].right;
                  if (bn.activeNotes.length > 0) { nextActX = bn.preferredX; break; }
                }
                const targetEmptyX =
                  Number.isFinite(prevActX) && Number.isFinite(nextActX)
                    ? 0.5 * (prevActX + nextActX)
                    : Number.isFinite(prevActX)
                      ? prevActX
                      : Number.isFinite(nextActX)
                        ? nextActX
                        : outerX;
                if (b.x[0] > targetEmptyX || b.x[1] < targetEmptyX) {
                  b.x = [Math.min(b.x[0], targetEmptyX), Math.max(b.x[1], targetEmptyX)];
                }
                if (b.y[0] > anchorY || b.y[1] < anchorY) {
                  b.y = [Math.min(b.y[0], anchorY), Math.max(b.y[1], anchorY)];
                }
                if (b.z[0] > anchorZ || b.z[1] < anchorZ) {
                  b.z = [Math.min(b.z[0], anchorZ), Math.max(b.z[1], anchorZ)];
                }
                b.preferredX = targetEmptyX;
                b.preferredY = anchorY;
                b.preferredZ = anchorZ;
                b.preferredYaw = 0;
              }
            }
          }
        }
      }
    }
    k = end + 1;
  }

  // 3. IDLE_PARK hold spans (unify X, Y, and Z cleanly including exit boundary knot end+1)
  k = 0;
  while (k < knots.length) {
    const ig = idleHoldGroupIds[k];
    if (ig <= 0) {
      k++;
      continue;
    }
    let end = k;
    while (end + 1 < knots.length && idleHoldGroupIds[end + 1] === ig) end++;
    if (end >= k) {
      const bFirst = isLeft ? knots[k].left : knots[k].right;
      let idleX = bFirst.preferredX;
      let idleY = bFirst.preferredY;
      let idleZ = bFirst.preferredZ;
      for (let j = k + 1; j <= end; j++) {
        const b = isLeft ? knots[j].left : knots[j].right;
        if (isLeft ? b.preferredX < idleX : b.preferredX > idleX) idleX = b.preferredX;
        if (b.preferredY > idleY) idleY = b.preferredY;
        if (b.preferredZ > idleZ) idleZ = b.preferredZ;
      }
      let idleEnd = end;
      if (end + 1 < knots.length) {
        const bNext = isLeft ? knots[end + 1].left : knots[end + 1].right;
        if (bNext.activeNotes.length === 0 && (bNext.regime === 'ACTIVE_TRANSITION' || bNext.regime === 'END_TAIL')) {
          idleEnd = end + 1;
        }
      }
      for (let j = k; j <= idleEnd; j++) {
        const b = isLeft ? knots[j].left : knots[j].right;
        if (b.x[0] > idleX || b.x[1] < idleX) {
          b.x = [Math.min(b.x[0], idleX), Math.max(b.x[1], idleX)];
        }
        if (b.y[0] > idleY || b.y[1] < idleY) {
          b.y = [Math.min(b.y[0], idleY), Math.max(b.y[1], idleY)];
        }
        if (b.z[0] > idleZ || b.z[1] < idleZ) {
          b.z = [Math.min(b.z[0], idleZ), Math.max(b.z[1], idleZ)];
        }
        b.preferredX = idleX;
        b.preferredY = idleY;
        b.preferredZ = idleZ;
        b.preferredYaw = 0;
      }
    }
    k = end + 1;
  }
}

function projectLockedHandsPassBTop(
  knots: readonly FeasibleCorridorKnot[],
  bothHandsPresent: boolean,
  leftHoldIds: Int32Array,
  rightHoldIds: Int32Array,
  leftReattackIds: Int32Array,
  rightReattackIds: Int32Array,
  leftIdleHoldIds: Int32Array,
  rightIdleHoldIds: Int32Array,
): void {
  if (!bothHandsPresent) return;

  // Track group-wide uniform adjustments needed for IDLE_PARK holds so projecting against a locked
  // active hand NEVER mutates a single knot inside an IDLE_PARK hold and introduces drift.
  let idleAdjL: Map<number, { x: number; y: number; z: number }> | null = null;
  let idleAdjR: Map<number, { x: number; y: number; z: number }> | null = null;

  const projectSideAgainstLocked = (lockedSide: 'left' | 'right', j: number): void => {
    const isLeft = lockedSide === 'left';
    const lB = knots[j].left;
    const rB = knots[j].right;
    const otherIdleId = isLeft ? rightIdleHoldIds[j] : leftIdleHoldIds[j];
    const lockedBox = isLeft ? lB : rB;
    const otherBox = isLeft ? rB : lB;

    if (otherIdleId > 0) {
      // Check on a clone so we never mutate a single idle-hold knot in isolation
      const testOther = cloneCorridorBox(otherBox);
      const testLocked = cloneCorridorBox(lockedBox);
      testLocked.holdLock = true;
      testOther.holdLock = false;
      if (isLeft) projectTwoHandCorridorKnot(testLocked, testOther);
      else projectTwoHandCorridorKnot(testOther, testLocked);
      if (
        Math.abs(testOther.preferredX - otherBox.preferredX) > 1e-4 ||
        Math.abs(testOther.preferredY - otherBox.preferredY) > 1e-4 ||
        Math.abs(testOther.preferredZ - otherBox.preferredZ) > 1e-4
      ) {
        if (isLeft) {
          if (!idleAdjR) idleAdjR = new Map();
          const cur = idleAdjR.get(otherIdleId);
          if (!cur) {
            idleAdjR.set(otherIdleId, {
              x: testOther.preferredX,
              y: testOther.preferredY,
              z: testOther.preferredZ,
            });
          } else {
            if (testOther.preferredX > cur.x) cur.x = testOther.preferredX;
            if (testOther.preferredY > cur.y) cur.y = testOther.preferredY;
            if (testOther.preferredZ > cur.z) cur.z = testOther.preferredZ;
          }
        } else {
          if (!idleAdjL) idleAdjL = new Map();
          const cur = idleAdjL.get(otherIdleId);
          if (!cur) {
            idleAdjL.set(otherIdleId, {
              x: testOther.preferredX,
              y: testOther.preferredY,
              z: testOther.preferredZ,
            });
          } else {
            if (testOther.preferredX < cur.x) cur.x = testOther.preferredX;
            if (testOther.preferredY > cur.y) cur.y = testOther.preferredY;
            if (testOther.preferredZ > cur.z) cur.z = testOther.preferredZ;
          }
        }
      }
      return;
    }

    const snapX = lockedBox.preferredX;
    const snapY = lockedBox.preferredY;
    const snapZ = lockedBox.preferredZ;
    const snapSpread = lockedBox.preferredSpreadX;
    const snapYaw = lockedBox.preferredYaw;
    const savedHoldL = lB.holdLock;
    const savedHoldR = rB.holdLock;
    if (isLeft) lB.holdLock = true;
    else rB.holdLock = true;
    projectTwoHandCorridorKnot(lB, rB);
    lB.holdLock = savedHoldL;
    rB.holdLock = savedHoldR;
    lockedBox.preferredX = snapX;
    lockedBox.preferredY = snapY;
    lockedBox.preferredZ = snapZ;
    lockedBox.preferredSpreadX = snapSpread;
    lockedBox.preferredYaw = snapYaw;
  };

  for (let j = 0; j < knots.length; j++) {
    const lLocked = leftHoldIds[j] > 0 || leftReattackIds[j] > 0;
    const rLocked = rightHoldIds[j] > 0 || rightReattackIds[j] > 0;

    if (lLocked && !rLocked) {
      const rIsTrailingPreSplit =
        j > 0 && rightHoldIds[j - 1] > 0 && knots[j].right.regime === 'ACTIVE_TRANSITION';
      if (!rIsTrailingPreSplit) {
        projectSideAgainstLocked('left', j);
      }
    } else if (rLocked && !lLocked) {
      const lIsTrailingPreSplit =
        j > 0 && leftHoldIds[j - 1] > 0 && knots[j].left.regime === 'ACTIVE_TRANSITION';
      if (!lIsTrailingPreSplit) {
        projectSideAgainstLocked('right', j);
      }
    } else if (lLocked && rLocked) {
      const lB = knots[j].left;
      const rB = knots[j].right;
      const lIds = leftHoldIds[j] > 0 ? leftHoldIds : leftReattackIds;
      const rIds = rightHoldIds[j] > 0 ? rightHoldIds : rightReattackIds;
      const gL = lIds[j];
      const gR = rIds[j];
      if (
        leftHoldIds[j] > 0 &&
        rightHoldIds[j] > 0 &&
        Math.abs(lB.preferredY - rB.preferredY) < 0.24 &&
        rB.preferredX - lB.preferredX < MIN_PALM_SEPARATION_X &&
        lB.preferredY > WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET + 0.22
      ) {
        const dropY = Math.max(rB.y[0], WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET);
        const dropZ = clampNumber(rB.z[1], rB.z[0], rB.z[1]);
        for (let q = j; q >= 0 && rIds[q] === gR; q--) {
          knots[q].right.preferredY = clampNumber(dropY, knots[q].right.y[0], knots[q].right.y[1]);
          knots[q].right.preferredZ = clampNumber(dropZ, knots[q].right.z[0], knots[q].right.z[1]);
        }
        for (let q = j + 1; q < knots.length && rIds[q] === gR; q++) {
          knots[q].right.preferredY = clampNumber(dropY, knots[q].right.y[0], knots[q].right.y[1]);
          knots[q].right.preferredZ = clampNumber(dropZ, knots[q].right.z[0], knots[q].right.z[1]);
        }
      } else if (rB.preferredX - lB.preferredX < 1.50 && (lB.activeNotes.length > 0 || rB.activeNotes.length > 0)) {
        // Verify 3D clearance between any two simultaneous locked spans (SUSTAIN_LOCK or SAME_KEY_REATTACK)
        // and lift the upper locked group uniformly within its physical finger reach ceiling.
        populateScratchWorldChains('left', lB, scratchChainL);
        populateScratchWorldChains('right', rB, scratchChainR);
        scratchCheckLPalm.x = lB.preferredX;
        scratchCheckLPalm.y = lB.preferredY;
        scratchCheckLPalm.z = lB.preferredZ;
        scratchCheckRPalm.x = rB.preferredX;
        scratchCheckRPalm.y = rB.preferredY;
        scratchCheckRPalm.z = rB.preferredZ;
        scratchCheckLEuler.pitch = lB.preferredPitch;
        scratchCheckLEuler.yaw = lB.preferredYaw;
        scratchCheckLEuler.roll = lB.preferredRoll;
        scratchCheckREuler.pitch = rB.preferredPitch;
        scratchCheckREuler.yaw = rB.preferredYaw;
        scratchCheckREuler.roll = rB.preferredRoll;
        const hit = evaluateTwoHand3DClearance(
          scratchChainL,
          scratchChainR,
          scratchCheckLPalm,
          scratchCheckRPalm,
          scratchCheckLEuler,
          scratchCheckREuler,
          lB.preferredSpreadX,
          rB.preferredSpreadX,
        );
        if (hit.worstPen > 0.003) {
          const lRoom = lB.y[1] - lB.preferredY;
          const rRoom = rB.y[1] - rB.preferredY;
          const liftR =
            Math.abs(rRoom - lRoom) > 0.08
              ? rRoom > lRoom
              : Math.abs(rB.preferredZ - lB.preferredZ) > 0.12
                ? rB.preferredZ < lB.preferredZ
                : rB.preferredY >= lB.preferredY;
          const liftStep = Math.min(0.28, hit.worstPen + 0.06);
          const liftSide: Hand = liftR ? 'right' : 'left';
          const liftIds = liftR ? rIds : lIds;
          const gLift = liftR ? gR : gL;
          const liftB = liftR ? rB : lB;
          let groupZLo = -Infinity;
          let groupZHi = Infinity;
          for (let q = j; q >= 0 && liftIds[q] === gLift; q--) {
            const b = liftR ? knots[q].right : knots[q].left;
            if (b.activeNotes.length > 0) {
              if (b.z[0] > groupZLo) groupZLo = b.z[0];
              if (b.z[1] < groupZHi) groupZHi = b.z[1];
            }
          }
          for (let q = j + 1; q < knots.length && liftIds[q] === gLift; q++) {
            const b = liftR ? knots[q].right : knots[q].left;
            if (b.activeNotes.length > 0) {
              if (b.z[0] > groupZLo) groupZLo = b.z[0];
              if (b.z[1] < groupZHi) groupZHi = b.z[1];
            }
          }
          const targetZ =
            groupZLo <= groupZHi
              ? clampNumber(liftB.preferredZ - liftStep * 0.45, groupZLo, groupZHi)
              : liftB.preferredZ;
          let groupCapY = WHITE_KEY_TOP_Y + 1.15;
          for (let q = j; q >= 0 && liftIds[q] === gLift; q--) {
            const b = liftR ? knots[q].right : knots[q].left;
            if (b.activeNotes.length > 0) {
              const cY = Math.min(
                b.y[1],
                computeSafeActiveYMaxTop(liftSide, b.activeNotes, b.preferredX, targetZ, b.preferredSpreadX, b.preferredYaw),
              );
              if (cY < groupCapY) groupCapY = cY;
            }
          }
          for (let q = j + 1; q < knots.length && liftIds[q] === gLift; q++) {
            const b = liftR ? knots[q].right : knots[q].left;
            if (b.activeNotes.length > 0) {
              const cY = Math.min(
                b.y[1],
                computeSafeActiveYMaxTop(liftSide, b.activeNotes, b.preferredX, targetZ, b.preferredSpreadX, b.preferredYaw),
              );
              if (cY < groupCapY) groupCapY = cY;
            }
          }
          const targetY = Math.max(liftB.preferredY, Math.min(liftB.preferredY + liftStep, groupCapY));
          if (targetY > liftB.preferredY + 1e-4 || targetZ < liftB.preferredZ - 1e-4) {
            for (let q = j; q >= 0 && liftIds[q] === gLift; q--) {
              const b = liftR ? knots[q].right : knots[q].left;
              b.preferredY = Math.max(b.preferredY, targetY);
              if (b.preferredY > b.y[1]) b.y = [b.y[0], b.preferredY];
              b.preferredZ = Math.min(b.preferredZ, targetZ);
              if (b.preferredZ < b.z[0]) b.z = [b.preferredZ, b.z[1]];
            }
            for (let q = j + 1; q < knots.length && liftIds[q] === gLift; q++) {
              const b = liftR ? knots[q].right : knots[q].left;
              b.preferredY = Math.max(b.preferredY, targetY);
              if (b.preferredY > b.y[1]) b.y = [b.y[0], b.preferredY];
              b.preferredZ = Math.min(b.preferredZ, targetZ);
              if (b.preferredZ < b.z[0]) b.z = [b.preferredZ, b.z[1]];
            }
          }
        }
      }
    }
  }

  // Apply any uniform IDLE_PARK group adjustments cleanly across each full hold + trailing exit knot
  const applyIdleAdjustments = (
    side: 'left' | 'right',
    idleIds: Int32Array,
    adjMap: Map<number, { x: number; y: number; z: number }> | null,
  ): void => {
    if (!adjMap || adjMap.size === 0) return;
    const isLeft = side === 'left';
    let k = 0;
    while (k < knots.length) {
      const ig = idleIds[k];
      if (ig <= 0) {
        k++;
        continue;
      }
      let end = k;
      while (end + 1 < knots.length && idleIds[end + 1] === ig) end++;
      const adj = adjMap.get(ig);
      if (adj) {
        let idleEnd = end;
        if (end + 1 < knots.length) {
          const bNext = isLeft ? knots[end + 1].left : knots[end + 1].right;
          if (bNext.activeNotes.length === 0 && (bNext.regime === 'ACTIVE_TRANSITION' || bNext.regime === 'END_TAIL')) {
            idleEnd = end + 1;
          }
        }
        const bFirst = isLeft ? knots[k].left : knots[k].right;
        const finX = isLeft ? Math.min(bFirst.preferredX, adj.x) : Math.max(bFirst.preferredX, adj.x);
        const finY = Math.max(bFirst.preferredY, adj.y);
        const finZ = Math.max(bFirst.preferredZ, adj.z);
        for (let j = k; j <= idleEnd; j++) {
          const b = isLeft ? knots[j].left : knots[j].right;
          if (b.x[0] > finX || b.x[1] < finX) b.x = [Math.min(b.x[0], finX), Math.max(b.x[1], finX)];
          if (b.y[0] > finY || b.y[1] < finY) b.y = [Math.min(b.y[0], finY), Math.max(b.y[1], finY)];
          if (b.z[0] > finZ || b.z[1] < finZ) b.z = [Math.min(b.z[0], finZ), Math.max(b.z[1], finZ)];
          b.preferredX = finX;
          b.preferredY = finY;
          b.preferredZ = finZ;
          b.preferredYaw = 0;
        }
      }
      k = end + 1;
    }
  };
  applyIdleAdjustments('left', leftIdleHoldIds, idleAdjL);
  applyIdleAdjustments('right', rightIdleHoldIds, idleAdjR);
}

function findIntervalAtBeatTop(intervals: readonly HandIntervalMeta[], beat: number): HandIntervalMeta | null {
  if (intervals.length === 0) return null;
  let lo = 0;
  let hi = intervals.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >>> 1;
    if (intervals[mid].startBeat <= beat + BEAT_EPS) lo = mid;
    else hi = mid - 1;
  }
  return intervals[lo];
}

function spliceInterKnotTop(
  knots: FeasibleCorridorKnot[],
  eb: number,
  secPerBeat: number,
  leftIntervals: readonly HandIntervalMeta[],
  rightIntervals: readonly HandIntervalMeta[],
): number {
  let ins = 1;
  while (ins < knots.length && knots[ins].beat < eb) ins++;
  const prevK = knots[Math.max(0, ins - 1)];
  const nextK = knots[Math.min(knots.length - 1, ins)];
  const alpha = clampNumber((eb - prevK.beat) / Math.max(1e-5, nextK.beat - prevK.beat), 0, 1);
  const buildSideClone = (
    a: HandCorridorBox,
    b: HandCorridorBox,
    iv: HandIntervalMeta | null,
  ): HandCorridorBox => {
    const dst = cloneCorridorBox(a);
    const isLocked =
      iv !== null &&
      (iv.regime === 'SUSTAIN_LOCK' ||
        iv.regime === 'SAME_KEY_REATTACK' ||
        (iv.idleHoldGroupId ?? -1) > 0 ||
        (iv.regime === 'IDLE_PARK' && a.preferredX === b.preferredX));
    if (iv !== null) {
      dst.activeNotes = iv.activeNotes;
      dst.regime = iv.regime;
      dst.holdLock = iv.regime === 'SUSTAIN_LOCK' || iv.regime === 'SAME_KEY_REATTACK';
    }
    if (isLocked) {
      // Preserve locked/stationary pose verbatim so splicing never disturbs a held or parked hand
      return dst;
    }
    const px = lerpNumber(a.preferredX, b.preferredX, alpha);
    const py = lerpNumber(a.preferredY, b.preferredY, alpha);
    const pz = lerpNumber(a.preferredZ, b.preferredZ, alpha);
    if (iv !== null && iv.activeNotes.length > 0) {
      dst.preferredX = clampNumber(px, a.x[0], a.x[1]);
      dst.plannedX = dst.preferredX;
      dst.preferredY = clampNumber(py, a.y[0], a.y[1]);
      dst.preferredZ = clampNumber(pz, a.z[0], a.z[1]);
      dst.preferredSpreadX = clampNumber(lerpNumber(a.preferredSpreadX, b.preferredSpreadX, alpha), a.spreadX[0], a.spreadX[1]);
      dst.preferredYaw = clampNumber(lerpNumber(a.preferredYaw, b.preferredYaw, alpha), a.yaw[0], a.yaw[1]);
      dst.preferredPitch = lerpNumber(a.preferredPitch, b.preferredPitch, alpha);
      dst.preferredRoll = lerpNumber(a.preferredRoll, b.preferredRoll, alpha);
    } else {
      dst.preferredX = px;
      dst.plannedX = px;
      dst.preferredY = py;
      dst.preferredZ = pz;
      dst.preferredSpreadX = lerpNumber(a.preferredSpreadX, b.preferredSpreadX, alpha);
      dst.preferredYaw = lerpNumber(a.preferredYaw, b.preferredYaw, alpha);
      dst.preferredPitch = lerpNumber(a.preferredPitch, b.preferredPitch, alpha);
      dst.preferredRoll = lerpNumber(a.preferredRoll, b.preferredRoll, alpha);
      dst.x = [Math.min(dst.x[0], px), Math.max(dst.x[1], px)];
      dst.y = [Math.min(dst.y[0], py), Math.max(dst.y[1], py)];
      dst.z = [Math.min(dst.z[0], pz), Math.max(dst.z[1], pz)];
    }
    return dst;
  };
  const lClone = buildSideClone(prevK.left, nextK.left, findIntervalAtBeatTop(leftIntervals, eb));
  const rClone = buildSideClone(prevK.right, nextK.right, findIntervalAtBeatTop(rightIntervals, eb));
  knots.splice(ins, 0, {
    beat: eb,
    timeSec: eb * secPerBeat,
    left: lClone,
    right: rClone,
  });
  return ins;
}

function archUncrossingFlightsTop(
  knots: FeasibleCorridorKnot[],
  leftIntervals: readonly HandIntervalMeta[],
  rightIntervals: readonly HandIntervalMeta[],
  bothHandsPresent: boolean,
  secPerBeat: number,
): void {
  if (!bothHandsPresent || knots.length < 3) return;

  const processSide = (side: 'left' | 'right', intervals: readonly HandIntervalMeta[]): void => {
    const isLeft = side === 'left';
    let kSearch = 0;
    for (let i = 0; i < intervals.length; i++) {
      const iv = intervals[i];
      if (iv.activeNotes.length > 0) continue;
      if (iv.regime === 'END_TAIL' || (iv.idleHoldGroupId ?? -1) > 0) continue;
      if (iv.regime !== 'IDLE_PARK' && iv.regime !== 'ACTIVE_TRANSITION') continue;
      const spanSec = (iv.endBeat - iv.startBeat) * secPerBeat;
      if (spanSec < 0.035) continue;

      while (kSearch + 1 < knots.length && knots[kSearch].beat < iv.startBeat - 1.5e-3) kSearch++;
      let kStart = kSearch;
      while (kStart > 0 && knots[kStart].beat > iv.startBeat + 1.5e-3) kStart--;
      while (kStart + 1 < knots.length && knots[kStart].beat < iv.startBeat - 1.5e-3) kStart++;
      let kEnd = kStart;
      while (kEnd + 1 < knots.length && knots[kEnd].beat < iv.endBeat - 1.5e-3) kEnd++;
      if (kEnd <= kStart) continue;

      const b0 = isLeft ? knots[kStart].left : knots[kStart].right;
      const b1 = isLeft ? knots[kEnd].left : knots[kEnd].right;
      const o0 = isLeft ? knots[kStart].right : knots[kStart].left;
      const o1 = isLeft ? knots[kEnd].right : knots[kEnd].left;

      // Detect flight crossing past the opposite hand (uncrossing, crossing over, or sweeping across)
      const gap0 = isLeft ? o0.preferredX - b0.preferredX : b0.preferredX - o0.preferredX;
      const gap1 = isLeft ? o1.preferredX - b1.preferredX : b1.preferredX - o1.preferredX;
      const flightDist = Math.abs(b1.preferredX - b0.preferredX);
      let crossesOpposite =
        (gap0 <= 0.38 && gap1 > 0.38) ||
        (gap0 > 0.38 && gap1 <= 0.38) ||
        (gap0 <= 0.38 && gap1 <= 0.38 && flightDist > WHITE_KEY_PITCH * 2.0) ||
        (Math.min(gap0, gap1) < 0.20 && flightDist > WHITE_KEY_PITCH * 1.5);
      if (!crossesOpposite && flightDist > WHITE_KEY_PITCH * 2.0 && Math.min(gap0, gap1) < 0.65) {
        const minFX = Math.min(b0.preferredX, b1.preferredX) - 0.35;
        const maxFX = Math.max(b0.preferredX, b1.preferredX) + 0.35;
        for (let k = kStart + 1; k < kEnd; k++) {
          const ok = isLeft ? knots[k].right : knots[k].left;
          if (ok.preferredX >= minFX && ok.preferredX <= maxFX) {
            crossesOpposite = true;
            break;
          }
        }
      }
      if (!crossesOpposite) continue;

      // Ensure interior sample knots so the vertical clearing arch resolves smoothly
      const startBeat = knots[kStart].beat;
      const endBeat = knots[kEnd].beat;
      const span = Math.max(1e-4, endBeat - startBeat);
      const fracs = spanSec >= 0.07 ? [0.25, 0.5, 0.75] : [0.5];
      for (const frac of fracs) {
        const eb = lerpNumber(startBeat, endBeat, frac);
        let exists = false;
        for (let k = kStart; k <= kEnd; k++) {
          if (Math.abs(knots[k].beat - eb) < 2e-3) {
            exists = true;
            break;
          }
        }
        if (!exists) {
          spliceInterKnotTop(knots, eb, secPerBeat, leftIntervals, rightIntervals);
          kEnd++;
        }
      }

      const x0 = b0.preferredX;
      const x1 = b1.preferredX;
      const y0 = b0.preferredY;
      const y1 = b1.preferredY;
      const z0 = b0.preferredZ;
      const z1 = b1.preferredZ;
      // Slide underneath ONLY if the opposite hand genuinely stays elevated (>= 1.03m) across the
      // crossing OR is also flying empty and already arched overhead (prevents plowing into a
      // keyboard-level opposite hand like cls-liz-et4 b=1.0..1.25 while preserving tonghua b=71.76).
      const kMid = (kStart + kEnd) >> 1;
      const oMid = isLeft ? knots[kMid].right : knots[kMid].left;
      const oppAlreadyArchedOver =
        oMid.activeNotes.length === 0 &&
        oMid.preferredY > Math.max(o0.preferredY, o1.preferredY) + 0.18;
      let minOppY = Infinity;
      for (let k = kStart + 1; k < kEnd; k++) {
        const o = isLeft ? knots[k].right : knots[k].left;
        if (o.preferredY < minOppY) minOppY = o.preferredY;
      }
      const oppStaysHigh = minOppY >= WHITE_KEY_TOP_Y + 0.82;
      const goUnder = (y0 < o0.preferredY - 0.15 && oppStaysHigh) || oppAlreadyArchedOver;
      for (let k = kStart + 1; k < kEnd; k++) {
        if (knots[k].beat <= startBeat + 1e-4 || knots[k].beat >= endBeat - 1e-4) continue;
        const b = isLeft ? knots[k].left : knots[k].right;
        if (b.activeNotes.length > 0) continue;
        const o = isLeft ? knots[k].right : knots[k].left;
        const u = clampNumber((knots[k].beat - startBeat) / span, 0, 1);
        const s = smoothstepNumber(u, 0, 1);
        const arch = Math.sin(Math.PI * u);
        const smoothX = lerpNumber(x0, x1, s);
        const baseY = lerpNumber(y0, y1, s);
        const clearY = goUnder
          ? Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, Math.min(baseY, o.preferredY - 0.35))
          : Math.min(Math.max(baseY + 0.80 * arch, o.preferredY + 0.72 * arch), WHITE_KEY_TOP_Y + 1.48);
        const clearZ = goUnder
          ? lerpNumber(z0, z1, s) + 0.28 * arch
          : lerpNumber(z0, z1, s) - 0.22 * arch;
        b.preferredX = smoothX;
        b.plannedX = smoothX;
        b.x = [Math.min(b.x[0], smoothX), Math.max(b.x[1], smoothX)];
        b.preferredY = clearY;
        b.y = [Math.min(b.y[0], clearY), Math.max(b.y[1], clearY)];
        b.preferredZ = clampNumber(clearZ, KEY_BACK_Z + 0.85, KEY_FRONT_Z + 1.45);
        b.z = [Math.min(b.z[0], b.preferredZ), Math.max(b.z[1], b.preferredZ)];
        b.preferredYaw = 0;
      }
      kSearch = kEnd;
    }
  };

  processSide('left', leftIntervals);
  processSide('right', rightIntervals);
}

function smoothEndTailKnotsPairTop(
  knots: FeasibleCorridorKnot[],
  leftIntervals: readonly HandIntervalMeta[],
  rightIntervals: readonly HandIntervalMeta[],
  bothHandsPresent: boolean,
  songEndBeat: number,
  lastReleaseBeat: number,
  tailEndBeat: number,
  secPerBeat: number,
): void {
  const findTailStart = (intervals: readonly HandIntervalMeta[]): { startBeat: number; isHold: boolean } => {
    for (let i = 0; i < intervals.length; i++) {
      if (intervals[i].regime === 'END_TAIL') {
        return { startBeat: intervals[i].startBeat, isHold: !!intervals[i].isEndTailHold };
      }
    }
    return { startBeat: NaN, isHold: false };
  };
  const findAnchorIdx = (startBeat: number): number => {
    if (!Number.isFinite(startBeat)) return -1;
    for (let k = 0; k < knots.length; k++) {
      if (knots[k].beat >= startBeat - 1.5e-3) return k;
    }
    return -1;
  };
  const snapAnchorToPrev = (side: 'left' | 'right', anchorIdx: number, isHold: boolean): void => {
    if (anchorIdx <= 0 || isHold) return;
    const isLeft = side === 'left';
    const anchor = isLeft ? knots[anchorIdx].left : knots[anchorIdx].right;
    const prevBox = isLeft ? knots[anchorIdx - 1].left : knots[anchorIdx - 1].right;
    if (prevBox.activeNotes.length > 0 || prevBox.regime === 'IDLE_PARK') {
      anchor.preferredX = prevBox.preferredX;
      anchor.plannedX = prevBox.plannedX;
      anchor.x = [prevBox.preferredX, prevBox.preferredX];
      anchor.preferredY = prevBox.preferredY;
      anchor.preferredZ = prevBox.preferredZ;
      anchor.preferredSpreadX = prevBox.preferredSpreadX;
      anchor.preferredYaw = prevBox.preferredYaw;
      anchor.preferredPitch = prevBox.preferredPitch;
      anchor.preferredRoll = prevBox.preferredRoll;
    }
  };

  const tailL = findTailStart(leftIntervals);
  const tailR = findTailStart(rightIntervals);
  let anchorIdxL = findAnchorIdx(tailL.startBeat);
  let anchorIdxR = findAnchorIdx(tailR.startBeat);
  snapAnchorToPrev('left', anchorIdxL, tailL.isHold);
  snapAnchorToPrev('right', anchorIdxR, tailR.isHold);

  const hasL = anchorIdxL > 0;
  const hasR = anchorIdxR > 0;
  if (!hasL && !hasR) return;

  // If a hand finishes early (>= 0.35s before endRefBeat) while the opposite hand keeps playing:
  // - If the opposite hand never encroaches directionally, stay rock-solid frozen at rawAnchor until endRefBeat.
  // - If the opposite hand encroaches, smoothly park once inside the initial 0.30s settle window into a
  //   cleared spot parkX, then remain rock-solid frozen at parkX until endRefBeat (zero idleDrift, zero 2H hit).
  const endRefBeat = Math.max(songEndBeat, lastReleaseBeat);
  const computeStartBeat = (anchorIdx: number): number => {
    if (anchorIdx <= 0) return endRefBeat;
    const rawStart = knots[anchorIdx].beat;
    const earlyFinishSec = (endRefBeat - rawStart) * secPerBeat;
    return earlyFinishSec >= 0.35 ? Math.max(rawStart, endRefBeat) : rawStart;
  };
  const startBeatL = computeStartBeat(anchorIdxL);
  const startBeatR = computeStartBeat(anchorIdxR);

  const computeEarlyYield = (
    side: 'left' | 'right',
    anchorIdx: number,
    startBeat: number,
  ): { active: boolean; settleBeat: number; parkX: number; crossed: boolean } => {
    if (anchorIdx <= 0 || !bothHandsPresent) {
      return { active: false, settleBeat: NaN, parkX: NaN, crossed: false };
    }
    const rawStart = knots[anchorIdx].beat;
    if ((startBeat - rawStart) * secPerBeat < 0.35) {
      return { active: false, settleBeat: NaN, parkX: NaN, crossed: false };
    }
    const isLeft = side === 'left';
    const baseAnchorX = (isLeft ? knots[anchorIdx].left : knots[anchorIdx].right).preferredX;
    let oppMinX = Infinity;
    let oppMaxX = -Infinity;
    for (let k = anchorIdx + 1; k < knots.length && knots[k].beat <= startBeat + BEAT_EPS; k++) {
      const o = isLeft ? knots[k].right : knots[k].left;
      if (o.activeNotes.length > 0) {
        if (o.preferredX < oppMinX) oppMinX = o.preferredX;
        if (o.preferredX > oppMaxX) oppMaxX = o.preferredX;
      }
    }
    if (!Number.isFinite(oppMinX)) {
      return { active: false, settleBeat: NaN, parkX: NaN, crossed: false };
    }
    const clearMargin = MIN_PALM_SEPARATION_X + 0.25;
    // Already clear on either the normal side OR the crossed side (e.g., wo-zhen-de-shou-shang-le LH at +2.99)
    if (baseAnchorX <= oppMinX - clearMargin || baseAnchorX >= oppMaxX + clearMargin) {
      return { active: false, settleBeat: NaN, parkX: NaN, crossed: false };
    }
    const leftCandX = Math.max(KEY_MIN_X - 0.35, oppMinX - MIN_PALM_SEPARATION_X - 0.08);
    const rightCandX = Math.min(KEY_MAX_X + 0.35, oppMaxX + MIN_PALM_SEPARATION_X + 0.08);
    const normalCandX = isLeft ? Math.min(baseAnchorX, leftCandX) : Math.max(baseAnchorX, rightCandX);
    const crossedCandX = isLeft ? Math.max(baseAnchorX, rightCandX) : Math.min(baseAnchorX, leftCandX);
    const parkX =
      Math.abs(crossedCandX - baseAnchorX) < Math.abs(normalCandX - baseAnchorX) - 0.4
        ? crossedCandX
        : normalCandX;
    if (Math.abs(parkX - baseAnchorX) < 0.05) {
      return { active: false, settleBeat: NaN, parkX: NaN, crossed: false };
    }
    const yieldKeys = Math.abs(parkX - baseAnchorX) / WHITE_KEY_PITCH;
    const settleSec =
      yieldKeys > 5
        ? clampNumber((1.25 * yieldKeys) / 48, 0.09, 0.15)
        : clampNumber((1.25 * yieldKeys) / 50, 0.055, 0.085);
    const settleBeat = Math.min(startBeat, rawStart + settleSec / secPerBeat);
    const o0 = isLeft ? knots[anchorIdx].right : knots[anchorIdx].left;
    const crossed = isLeft ? o0.preferredX < baseAnchorX + 0.20 : o0.preferredX > baseAnchorX - 0.20;
    return { active: true, settleBeat, parkX, crossed };
  };

  const yieldL = computeEarlyYield('left', anchorIdxL, startBeatL);
  const yieldR = computeEarlyYield('right', anchorIdxR, startBeatR);
  if (yieldL.active || yieldR.active) {
    const anchorBeatL = hasL ? knots[anchorIdxL].beat : NaN;
    const anchorBeatR = hasR ? knots[anchorIdxR].beat : NaN;
    const spliceIfMissing = (eb: number): void => {
      if (!Number.isFinite(eb) || eb <= 0 || eb >= tailEndBeat - 1e-3) return;
      for (let k = 0; k < knots.length; k++) {
        if (Math.abs(knots[k].beat - eb) < 1e-3) return;
      }
      spliceInterKnotTop(knots, eb, secPerBeat, leftIntervals, rightIntervals);
    };
    if (yieldL.active) {
      spliceIfMissing(yieldL.settleBeat);
      if (yieldL.crossed) spliceIfMissing(0.5 * (anchorBeatL + yieldL.settleBeat));
    }
    if (yieldR.active) {
      spliceIfMissing(yieldR.settleBeat);
      if (yieldR.crossed) spliceIfMissing(0.5 * (anchorBeatR + yieldR.settleBeat));
    }
    if (hasL) anchorIdxL = findAnchorIdx(anchorBeatL);
    if (hasR) anchorIdxR = findAnchorIdx(anchorBeatR);
  }

  const anchorL = hasL ? knots[anchorIdxL].left : knots[knots.length - 1].left;
  const anchorR = hasR ? knots[anchorIdxR].right : knots[knots.length - 1].right;
  const preTailXL = yieldL.active ? yieldL.parkX : anchorL.preferredX;
  const preTailXR = yieldR.active ? yieldR.parkX : anchorR.preferredX;
  const startGap = preTailXR - preTailXL;
  const needsUncrossOrSep = bothHandsPresent && hasL && hasR && startGap < BOTH_IDLE_PALM_SEPARATION_X - 0.05;
  const settleEndBeatL = Math.min(
    tailEndBeat,
    Math.max(startBeatL + END_TAIL_SEC / secPerBeat, endRefBeat + END_TAIL_SEC / secPerBeat),
  );
  const settleEndBeatR = Math.min(
    tailEndBeat,
    Math.max(startBeatR + END_TAIL_SEC / secPerBeat, endRefBeat + END_TAIL_SEC / secPerBeat),
  );

  // Paired neutral targets satisfying R - L >= BOTH_IDLE_PALM_SEPARATION_X with velocity-bounded travel
  // (<= 5.2 keys over 1.5s keeps peak 3D velocity comfortably < 10 k/s, well under 15 k/s tail cap).
  const baseL = -BOTH_IDLE_PALM_SEPARATION_X * 0.5;
  const baseR = BOTH_IDLE_PALM_SEPARATION_X * 0.5;
  const maxTravel = WHITE_KEY_PITCH * 5.2;
  let targetXL = hasL
    ? clampNumber(baseL, preTailXL - maxTravel, preTailXL + maxTravel)
    : knots[knots.length - 1].left.preferredX;
  let targetXR = hasR
    ? clampNumber(baseR, preTailXR - maxTravel, preTailXR + maxTravel)
    : knots[knots.length - 1].right.preferredX;

  if (bothHandsPresent && targetXR - targetXL < BOTH_IDLE_PALM_SEPARATION_X) {
    if (hasL && hasR) {
      const midStart = 0.5 * (preTailXL + preTailXR);
      const halfSep = BOTH_IDLE_PALM_SEPARATION_X * 0.5 + 0.02;
      const centerTarget = clampNumber(
        0,
        midStart - WHITE_KEY_PITCH * 2.4,
        midStart + WHITE_KEY_PITCH * 2.4,
      );
      targetXL = clampNumber(centerTarget - halfSep, KEY_MIN_X - 0.35, KEY_MAX_X + 0.35 - BOTH_IDLE_PALM_SEPARATION_X);
      targetXR = targetXL + BOTH_IDLE_PALM_SEPARATION_X + 0.04;
    } else if (hasL) {
      targetXL = Math.min(targetXL, targetXR - BOTH_IDLE_PALM_SEPARATION_X);
    } else if (hasR) {
      targetXR = Math.max(targetXR, targetXL + BOTH_IDLE_PALM_SEPARATION_X);
    }
  }

  // Insert explicit start/arch knots strictly AFTER both hands have entered END_TAIL so neither
  // hand's active notes or IDLE_PARK hold are ever overwritten by an END_TAIL template box.
  const useArch = needsUncrossOrSep;
  const upperIsLeft = anchorL.preferredY >= anchorR.preferredY - 0.02;
  const archHeight = startGap < 0.20 ? 0.92 : 0.64;
  const sharedStartBeat = Math.max(startBeatL, startBeatR);
  const sharedEndBeat = Math.max(settleEndBeatL, settleEndBeatR);
  const minSpliceBeat = Math.max(
    hasL ? knots[anchorIdxL].beat : 0,
    hasR ? knots[anchorIdxR].beat : 0,
  );
  {
    const templateL = knots[knots.length - 1].left;
    const templateR = knots[knots.length - 1].right;
    const extraBeats: number[] = [];
    const pushIfMissing = (b: number): void => {
      if (!Number.isFinite(b) || b <= minSpliceBeat + 1e-3 || b >= tailEndBeat - 1e-3) return;
      for (let k = 0; k < knots.length; k++) {
        if (Math.abs(knots[k].beat - b) < 1e-3) return;
      }
      for (let e = 0; e < extraBeats.length; e++) {
        if (Math.abs(extraBeats[e] - b) < 1e-3) return;
      }
      extraBeats.push(b);
    };
    if (hasL && startBeatL > minSpliceBeat + 1e-3) pushIfMissing(startBeatL);
    if (hasR && startBeatR > minSpliceBeat + 1e-3) pushIfMissing(startBeatR);
    if (useArch && sharedEndBeat - sharedStartBeat > 0.05 / secPerBeat) {
      for (const frac of [0.15, 0.30, 0.50, 0.70, 0.85]) {
        pushIfMissing(lerpNumber(sharedStartBeat, sharedEndBeat, frac));
      }
    }
    if (extraBeats.length > 0) {
      const anchorBeatL = hasL ? knots[anchorIdxL].beat : NaN;
      const anchorBeatR = hasR ? knots[anchorIdxR].beat : NaN;
      for (let e = 0; e < extraBeats.length; e++) {
        const eb = extraBeats[e];
        let ins = knots.length;
        while (ins > 0 && knots[ins - 1].beat > eb) ins--;
        knots.splice(ins, 0, {
          beat: eb,
          timeSec: eb * secPerBeat,
          left: cloneCorridorBox(templateL),
          right: cloneCorridorBox(templateR),
        });
      }
      if (hasL) anchorIdxL = findAnchorIdx(anchorBeatL);
      if (hasR) anchorIdxR = findAnchorIdx(anchorBeatR);
    }
  }

  const applySideTail = (
    side: 'left' | 'right',
    anchorIdx: number,
    anchor: HandCorridorBox,
    startBeat: number,
    settleEndBeat: number,
    targetX: number,
    yld: { active: boolean; settleBeat: number; parkX: number; crossed: boolean },
  ): void => {
    if (anchorIdx <= 0) return;
    const isLeft = side === 'left';
    const rawStartBeat = knots[anchorIdx].beat;
    const finalBx = isLeft ? knots[knots.length - 1].left : knots[knots.length - 1].right;
    const targetY = finalBx.preferredY;
    const targetZ = finalBx.preferredZ;
    const parkX = yld.active ? yld.parkX : anchor.preferredX;
    const parkY = yld.active ? targetY : anchor.preferredY;
    const parkZ = yld.active ? targetZ : anchor.preferredZ;
    const parkSpread = yld.active ? 1.0 : anchor.preferredSpreadX;
    const parkYaw = yld.active ? 0 : anchor.preferredYaw;
    const parkPitch = yld.active ? 0 : anchor.preferredPitch;
    const parkRoll = yld.active ? 0 : anchor.preferredRoll;
    const yldSpan = yld.active ? Math.max(1e-4, yld.settleBeat - rawStartBeat) : 1;
    const span = Math.max(1e-4, settleEndBeat - startBeat);
    const isUpper = useArch && (isLeft ? upperIsLeft : !upperIsLeft);
    const isLower = useArch && !isUpper;
    for (let k = anchorIdx + 1; k < knots.length; k++) {
      const b = isLeft ? knots[k].left : knots[k].right;
      const kb = knots[k].beat;
      if (kb <= startBeat + BEAT_EPS) {
        if (yld.active && kb < yld.settleBeat - BEAT_EPS) {
          const uY = clampNumber((kb - rawStartBeat) / yldSpan, 0, 1);
          const sY = smoothstepNumber(uY, 0, 1);
          const xY = lerpNumber(anchor.preferredX, parkX, sY);
          const archY = yld.crossed ? 0.55 * Math.sin(Math.PI * uY) : 0;
          const yY = lerpNumber(anchor.preferredY, parkY, sY) + archY;
          const zY = lerpNumber(anchor.preferredZ, parkZ, sY);
          b.preferredX = xY;
          b.plannedX = xY;
          b.x = [xY, xY];
          b.y = [Math.min(b.y[0], yY), Math.max(b.y[1], yY)];
          b.z = [Math.min(b.z[0], zY), Math.max(b.z[1], zY)];
          b.preferredY = yY;
          b.preferredZ = zY;
          b.preferredSpreadX = lerpNumber(anchor.preferredSpreadX, parkSpread, sY);
          b.preferredYaw = lerpNumber(anchor.preferredYaw, parkYaw, sY);
          b.preferredPitch = lerpNumber(anchor.preferredPitch, parkPitch, sY);
          b.preferredRoll = lerpNumber(anchor.preferredRoll, parkRoll, sY);
        } else {
          b.preferredX = parkX;
          b.plannedX = parkX;
          b.x = [parkX, parkX];
          b.y = [Math.min(b.y[0], parkY), Math.max(b.y[1], parkY)];
          b.z = [Math.min(b.z[0], parkZ), Math.max(b.z[1], parkZ)];
          b.preferredY = parkY;
          b.preferredZ = parkZ;
          b.preferredSpreadX = parkSpread;
          b.preferredYaw = parkYaw;
          b.preferredPitch = parkPitch;
          b.preferredRoll = parkRoll;
        }
        continue;
      }
      const u = clampNumber((kb - startBeat) / span, 0, 1);
      const s = smoothstepNumber(u, 0, 1);
      // When crossed, lift upper hand early before X moves across the lower hand
      const xS = useArch && startGap < 0.20 ? smoothstepNumber(u, 0.16, 0.90) : s;
      const x = lerpNumber(parkX, targetX, xS);
      const archRaw = useArch ? Math.sin(Math.PI * u) : 0;
      const arch = useArch && startGap < 0.20 ? Math.pow(Math.max(0, archRaw), 0.55) : archRaw;
      const y = lerpNumber(parkY, targetY, s) + (isUpper ? archHeight * arch : 0);
      const z =
        lerpNumber(parkZ, targetZ, s) +
        (isUpper ? -0.24 * arch : isLower ? 0.12 * arch : 0);
      b.preferredX = x;
      b.plannedX = x;
      b.x = [x, x];
      b.y = [Math.min(b.y[0], y), Math.max(b.y[1], y)];
      b.z = [Math.min(b.z[0], z), Math.max(b.z[1], z)];
      b.preferredY = y;
      b.preferredZ = z;
      b.preferredSpreadX = lerpNumber(parkSpread, 1.0, s);
      b.preferredYaw = lerpNumber(parkYaw, 0, s);
      b.preferredPitch = lerpNumber(parkPitch, 0, s);
      b.preferredRoll = lerpNumber(parkRoll, 0, s);
    }
  };

  applySideTail('left', anchorIdxL, anchorL, startBeatL, settleEndBeatL, targetXL, yieldL);
  applySideTail('right', anchorIdxR, anchorR, startBeatR, settleEndBeatR, targetXR, yieldR);
}

function mergeKnotBeatsTop(
  lIvs: readonly HandIntervalMeta[],
  rIvs: readonly HandIntervalMeta[],
  tailEndBeat: number,
): number[] {
  const beats: number[] = [];
  beats.push(0);
  let li = 0;
  let lPhase = 0;
  let ri = 0;
  let rPhase = 0;
  while (li < lIvs.length || ri < rIvs.length) {
    const lb = li < lIvs.length ? (lPhase === 0 ? lIvs[li].startBeat : lIvs[li].endBeat) : Infinity;
    const rb = ri < rIvs.length ? (rPhase === 0 ? rIvs[ri].startBeat : rIvs[ri].endBeat) : Infinity;
    if (lb <= rb) {
      if (lb - beats[beats.length - 1] > 1e-5) beats.push(lb);
      if (lPhase === 0) lPhase = 1;
      else {
        lPhase = 0;
        li++;
      }
    } else {
      if (rb - beats[beats.length - 1] > 1e-5) beats.push(rb);
      if (rPhase === 0) rPhase = 1;
      else {
        rPhase = 0;
        ri++;
      }
    }
  }
  if (tailEndBeat - beats[beats.length - 1] > 1e-5) beats.push(tailEndBeat);
  return beats;
}

function buildCorridorKnotsTop(
  beats: readonly number[],
  leftBuilt: ReturnType<typeof buildHandIntervals>,
  rightBuilt: ReturnType<typeof buildHandIntervals>,
  bothHandsPresent: boolean,
  secPerBeat: number,
): FeasibleCorridorKnot[] {
  const knots: FeasibleCorridorKnot[] = [];
  ensureKnotScratch(beats.length);
  const leftHoldGroupAtKnot = knotLeftHold;
  const rightHoldGroupAtKnot = knotRightHold;
  const leftReattackGroupAtKnot = knotLeftReattack;
  const rightReattackGroupAtKnot = knotRightReattack;
  const leftIdleHoldGroupAtKnot = knotLeftIdleHold;
  const rightIdleHoldGroupAtKnot = knotRightIdleHold;
  const leftSubReleaseAfterHoldAtKnot = knotLeftSubRelease;
  const rightSubReleaseAfterHoldAtKnot = knotRightSubRelease;
  leftSubReleaseAfterHoldAtKnot.fill(0, 0, beats.length);
  rightSubReleaseAfterHoldAtKnot.fill(0, 0, beats.length);

  let lPtr = 0;
  let rPtr = 0;
  let prevLPtr = -1;
  let prevRPtr = -1;
  let prevLeftBox: HandCorridorBox | null = null;
  let prevRightBox: HandCorridorBox | null = null;
  for (let k = 0; k < beats.length; k++) {
    const beat = beats[k];
    const probeBeat = k + 1 < beats.length ? Math.min(beat + 1e-4, 0.5 * (beat + beats[k + 1])) : beat;
    lPtr = advancePtrForKnotTop(leftBuilt.intervals, lPtr, beat, probeBeat, secPerBeat);
    rPtr = advancePtrForKnotTop(rightBuilt.intervals, rPtr, beat, probeBeat, secPerBeat);
    const lIv = leftBuilt.intervals[lPtr];
    const rIv = rightBuilt.intervals[rPtr];
    leftHoldGroupAtKnot[k] = lIv.holdGroupId;
    rightHoldGroupAtKnot[k] = rIv.holdGroupId;
    leftReattackGroupAtKnot[k] = lIv.reattackGroupId;
    rightReattackGroupAtKnot[k] = rIv.reattackGroupId;
    leftIdleHoldGroupAtKnot[k] = lIv.idleHoldGroupId ?? -1;
    rightIdleHoldGroupAtKnot[k] = rIv.idleHoldGroupId ?? -1;
    if (
      lIv.isSubRelease &&
      lPtr > 0 &&
      leftBuilt.intervals[lPtr - 1].holdGroupId > 0 &&
      Math.abs(leftBuilt.intervals[lPtr - 1].endBeat - beat) <= 1.5e-3
    ) {
      leftSubReleaseAfterHoldAtKnot[k] = 1;
    }
    if (
      rIv.isSubRelease &&
      rPtr > 0 &&
      rightBuilt.intervals[rPtr - 1].holdGroupId > 0 &&
      Math.abs(rightBuilt.intervals[rPtr - 1].endBeat - beat) <= 1.5e-3
    ) {
      rightSubReleaseAfterHoldAtKnot[k] = 1;
    }

    let leftBox: HandCorridorBox;
    if (lPtr === prevLPtr && prevLeftBox !== null) {
      leftBox = cloneCorridorBox(prevLeftBox);
    } else {
      const rawL = computeSingleHandCorridorBox('left', beat, lIv, secPerBeat);
      const lStatic =
        lIv.activeNotes.length > 0 ||
        (lIv.idleHoldGroupId ?? -1) > 0 ||
        (lIv.regime === 'END_TAIL' && !!lIv.isEndTailHold);
      if (lStatic && k + 1 < beats.length && beats[k + 1] < lIv.endBeat - 1e-4) {
        prevLeftBox = rawL;
        prevLPtr = lPtr;
        leftBox = cloneCorridorBox(rawL);
      } else {
        prevLeftBox = null;
        prevLPtr = -1;
        leftBox = rawL;
      }
    }

    let rightBox: HandCorridorBox;
    if (rPtr === prevRPtr && prevRightBox !== null) {
      rightBox = cloneCorridorBox(prevRightBox);
    } else {
      const rawR = computeSingleHandCorridorBox('right', beat, rIv, secPerBeat);
      const rStatic =
        rIv.activeNotes.length > 0 ||
        (rIv.idleHoldGroupId ?? -1) > 0 ||
        (rIv.regime === 'END_TAIL' && !!rIv.isEndTailHold);
      if (rStatic && k + 1 < beats.length && beats[k + 1] < rIv.endBeat - 1e-4) {
        prevRightBox = rawR;
        prevRPtr = rPtr;
        rightBox = cloneCorridorBox(rawR);
      } else {
        prevRightBox = null;
        prevRPtr = -1;
        rightBox = rawR;
      }
    }

    if (bothHandsPresent) {
      projectTwoHandCorridorKnot(leftBox, rightBox);
    }

    knots.push({
      beat,
      timeSec: beat * secPerBeat,
      left: leftBox,
      right: rightBox,
    });
  }

  // Keep zero-pose unplayed hand stably parked without ever chasing the active hand frame-by-frame
  if (!leftBuilt.extra.hasPoses && rightBuilt.extra.hasPoses) {
    let minRightX = Infinity;
    for (let k = 0; k < knots.length; k++) {
      if (knots[k].right.regime !== 'END_TAIL' && knots[k].right.preferredX < minRightX) {
        minRightX = knots[k].right.preferredX;
      }
    }
    const baseParkL = -BOTH_IDLE_PALM_SEPARATION_X * 0.5;
    const safeParkL = Number.isFinite(minRightX)
      ? clampNumber(Math.min(baseParkL, minRightX - BOTH_IDLE_PALM_SEPARATION_X), KEY_MIN_X - 0.35, baseParkL)
      : baseParkL;
    for (let k = 0; k < knots.length; k++) {
      const lb = knots[k].left;
      lb.preferredX = safeParkL;
      lb.plannedX = safeParkL;
      lb.x = [safeParkL, safeParkL];
    }
  } else if (!rightBuilt.extra.hasPoses && leftBuilt.extra.hasPoses) {
    let maxLeftX = -Infinity;
    for (let k = 0; k < knots.length; k++) {
      if (knots[k].left.regime !== 'END_TAIL' && knots[k].left.preferredX > maxLeftX) {
        maxLeftX = knots[k].left.preferredX;
      }
    }
    const baseParkR = BOTH_IDLE_PALM_SEPARATION_X * 0.5;
    const safeParkR = Number.isFinite(maxLeftX)
      ? clampNumber(Math.max(baseParkR, maxLeftX + BOTH_IDLE_PALM_SEPARATION_X), baseParkR, KEY_MAX_X + 0.35)
      : baseParkR;
    for (let k = 0; k < knots.length; k++) {
      const rb = knots[k].right;
      rb.preferredX = safeParkR;
      rb.plannedX = safeParkR;
      rb.x = [safeParkR, safeParkR];
    }
  }

  return knots;
}

export class TrajectoryPlanner {
  public buildPlan(
    leftPoses: readonly PoseSegment[],
    rightPoses: readonly PoseSegment[],
    bpm: number,
    totalBeats: number,
    dynamics: readonly DynamicEvent[],
  ): TwoHandTrajectoryPlan {
    const safeBpm = Math.max(20, Number.isFinite(bpm) ? bpm : 120);
    const secPerBeat = 60 / safeBpm;

    const cleanLeft = sanitizePoses(leftPoses);
    const cleanRight = sanitizePoses(rightPoses);

    let lastReleaseBeat = 0;
    for (let i = 0; i < cleanLeft.length; i++) {
      for (let j = 0; j < cleanLeft[i].notes.length; j++) {
        if (cleanLeft[i].notes[j].release > lastReleaseBeat) {
          lastReleaseBeat = cleanLeft[i].notes[j].release;
        }
      }
    }
    for (let i = 0; i < cleanRight.length; i++) {
      for (let j = 0; j < cleanRight[i].notes.length; j++) {
        if (cleanRight[i].notes[j].release > lastReleaseBeat) {
          lastReleaseBeat = cleanRight[i].notes[j].release;
        }
      }
    }

    const songEndBeat = Math.max(1, Number.isFinite(totalBeats) ? totalBeats : 1, lastReleaseBeat);
    const tailEndBeat = songEndBeat + END_TAIL_SEC / secPerBeat;

    const leftBuilt = buildHandIntervals('left', cleanLeft, secPerBeat, songEndBeat, lastReleaseBeat, tailEndBeat, dynamics);
    const rightBuilt = buildHandIntervals('right', cleanRight, secPerBeat, songEndBeat, lastReleaseBeat, tailEndBeat, dynamics);

    computeIdleParkAnchorsTop('left', leftBuilt.intervals, rightBuilt.intervals, rightBuilt.extra.hasPoses, secPerBeat);
    computeIdleParkAnchorsTop('right', rightBuilt.intervals, leftBuilt.intervals, leftBuilt.extra.hasPoses, secPerBeat);

    const beats = mergeKnotBeatsTop(leftBuilt.intervals, rightBuilt.intervals, tailEndBeat);
    const bothHandsPresent = leftBuilt.extra.hasPoses && rightBuilt.extra.hasPoses;
    const knots = buildCorridorKnotsTop(beats, leftBuilt, rightBuilt, bothHandsPresent, secPerBeat);

    unifyLockedSpansPassATop(
      'left',
      knots,
      bothHandsPresent,
      knotLeftHold,
      knotLeftReattack,
      knotLeftIdleHold,
      knotLeftSubRelease,
    );
    unifyLockedSpansPassATop(
      'right',
      knots,
      bothHandsPresent,
      knotRightHold,
      knotRightReattack,
      knotRightIdleHold,
      knotRightSubRelease,
    );
    projectLockedHandsPassBTop(
      knots,
      bothHandsPresent,
      knotLeftHold,
      knotRightHold,
      knotLeftReattack,
      knotRightReattack,
      knotLeftIdleHold,
      knotRightIdleHold,
    );
    archUncrossingFlightsTop(
      knots,
      leftBuilt.intervals,
      rightBuilt.intervals,
      bothHandsPresent,
      secPerBeat,
    );
    smoothEndTailKnotsPairTop(
      knots,
      leftBuilt.intervals,
      rightBuilt.intervals,
      bothHandsPresent,
      songEndBeat,
      lastReleaseBeat,
      tailEndBeat,
      secPerBeat,
    );

    const leftSegments = buildOptimizedHandSegments('left', knots, leftBuilt.intervals, bothHandsPresent);
    const rightSegments = buildOptimizedHandSegments('right', knots, rightBuilt.intervals, bothHandsPresent);

    const leftTraj: SingleHandTrajectory = { hand: 'left', segments: leftSegments, knots };
    const rightTraj: SingleHandTrajectory = { hand: 'right', segments: rightSegments, knots };

    const plan: TwoHandTrajectoryPlan = {
      bpm: safeBpm,
      totalBeats: songEndBeat,
      leftPoses: cleanLeft as HandPose[],
      rightPoses: cleanRight as HandPose[],
      left: leftTraj,
      right: rightTraj,
      dynamics,
    };

    planExtraCache.set(plan, {
      secPerBeat,
      left: leftBuilt.extra,
      right: rightBuilt.extra,
      twoHandCoupled: bothHandsPresent,
    });

    return plan;
  }

  public sample(
    plan: TwoHandTrajectoryPlan,
    hand: Hand,
    beat: number,
    isPlaying: boolean,
    dt: number,
    prevState?: TrajectoryState,
    showDynamics = true,
  ): TrajectoryState {
    const sign: 1 | -1 = hand === 'right' ? 1 : -1;
    const traj = hand === 'left' ? plan.left : plan.right;
    const poses = hand === 'left' ? plan.leftPoses : plan.rightPoses;
    const segs = traj.segments;
    const extra = planExtraCache.get(plan);
    const secPerBeat = extra?.secPerBeat ?? 60 / Math.max(20, plan.bpm);
    const handExtra = extra ? (hand === 'left' ? extra.left : extra.right) : undefined;

    // Active & upcoming notes at exact beat (binary search) — computed first so segment evaluation
    // knows whether an all-white chord is still held before a deep black-key Z plunge.
    let activeNotes: readonly PlannedNote[] = [];
    let upcomingNotes: readonly PlannedNote[] = [];
    let activePoseIdx = -1;
    let activeHasBlack = false;
    if (poses.length > 0) {
      let lo = 0;
      let hi = poses.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (poses[mid].beat <= beat + BEAT_EPS) lo = mid + 1;
        else hi = mid;
      }
      activePoseIdx = lo - 1;
      if (activePoseIdx >= 0) {
        const pNotes = poses[activePoseIdx].notes;
        const filtered: PlannedNote[] = [];
        for (let i = 0; i < pNotes.length; i++) {
          if (pNotes[i].release > beat + BEAT_EPS) {
            filtered.push(pNotes[i]);
            if (getCachedKeySpecPure(pNotes[i].midi).isBlack) activeHasBlack = true;
          }
        }
        activeNotes = filtered;
        if (activePoseIdx + 1 < poses.length) {
          upcomingNotes = poses[activePoseIdx + 1].notes;
        }
      } else {
        upcomingNotes = poses[0].notes;
      }
    }
    const hasActive = activeNotes.length > 0;

    let x = hand === 'left' ? -BOTH_IDLE_PALM_SEPARATION_X * 0.5 : BOTH_IDLE_PALM_SEPARATION_X * 0.5;
    let y = WHITE_KEY_TOP_Y + PALM_BASE_Y_OFFSET + 0.1;
    let z = KEY_FRONT_Z + PALM_BASE_Z_OFFSET;
    let spreadX = 1.0;
    let yaw = 0;
    let pitch = PALM_BASE_PITCH;
    let roll = -sign * PALM_BASE_ROLL;
    let expressGain = 0;
    let segRegime: TrajectoryRegime = 'END_TAIL';

    if (segs.length > 0) {
      const clampedBeat = clampNumber(beat, segs[0].startBeat, segs[segs.length - 1].endBeat);
      const seg = findSegmentAtBeat(segs, clampedBeat);
      segRegime = seg.regime;
      const spanBeats = Math.max(1e-6, seg.endBeat - seg.startBeat);
      let s = clampNumber((clampedBeat - seg.startBeat) / spanBeats, 0, 1);
      const T = Math.max(1e-4, seg.endSec - seg.startSec);
      let effT = T;
      let usedHoldTail = false;
      if ((seg.regime === 'SUSTAIN_LOCK' || seg.regime === 'SAME_KEY_REATTACK') && T >= 0.105) {
        const dp =
          Math.abs(seg.p1[0] - seg.p0[0]) +
          Math.abs(seg.p1[1] - seg.p0[1]) +
          Math.abs(seg.p1[2] - seg.p0[2]) +
          Math.abs(seg.p1[4] - seg.p0[4]);
        if (dp > 1e-6) {
          const dxKeys = Math.abs(seg.p1[0] - seg.p0[0]) / WHITE_KEY_PITCH;
          const needTail = clampNumber((1.20 * dxKeys) / 48, 0.06, 0.092);
          const tailSec = Math.min(needTail, T * 0.72, 0.092);
          const tailStartU = Math.max(0, 1 - tailSec / T);
          // Linear remap inside [tailStartU..1] so evalQuinticHermite / evalSmoothCruiseX applies
          // exactly ONE smooth ease (fixes 2.81x double-easing spike from smoothstep-into-quintic).
          s = s <= tailStartU ? 0 : clampNumber((s - tailStartU) / Math.max(1e-6, 1 - tailStartU), 0, 1);
          effT = tailSec;
          usedHoldTail = true;
        }
      }

      // Exact C^2 smooth-ramp / constant-cruise / smooth-ramp profile for fast X flights
      // (peak velocity = 1/(1-r) = 1.087x avgVel vs 1.20x flat-top quintic / 1.875x default quintic),
      // preserving exact C^1 endpoint velocities v0 and v1 when same-direction and bounded.
      const deltaXSeg = seg.p1[0] - seg.p0[0];
      const absDeltaXSeg = Math.abs(deltaXSeg);
      const avgVelXKeys = absDeltaXSeg / (effT * WHITE_KEY_PITCH);
      const v0Seg = usedHoldTail ? 0 : seg.v0[0];
      const v1Seg = usedHoldTail ? 0 : seg.v1[0];
      const sameDirTangents =
        v0Seg * deltaXSeg >= -1e-9 &&
        v1Seg * deltaXSeg >= -1e-9 &&
        Math.abs(effT * v0Seg) <= 0.60 * absDeltaXSeg + 1e-9 &&
        Math.abs(effT * v1Seg) <= 0.60 * absDeltaXSeg + 1e-9;
      if (
        (usedHoldTail
          ? avgVelXKeys > 38
          : (seg.regime === 'ACTIVE_TRANSITION' || seg.regime === 'IDLE_PARK') && avgVelXKeys > 42) &&
        sameDirTangents
      ) {
        const r = usedHoldTail
          ? lerpNumber(0.22, 0.10, clampNumber((avgVelXKeys - 38) / 16, 0, 1))
          : lerpNumber(0.24, 0.08, clampNumber((avgVelXKeys - 42) / 14, 0, 1));
        x = evalSmoothCruiseX(seg.p0[0], seg.p1[0], v0Seg, v1Seg, effT, s, r);
      } else {
        x = evalQuinticHermiteChannel(seg.p0[0], seg.p1[0], seg.v0[0], seg.v1[0], seg.a0[0], seg.a1[0], T, s);
      }
      y = evalQuinticHermiteChannel(seg.p0[1], seg.p1[1], seg.v0[1], seg.v1[1], seg.a0[1], seg.a1[1], T, s);
      // When holding an all-white chord before plunging deep into a black key, keep palm Z in front
      // of the black-key alleys until the final 10% of the transition so white-key fingers never clip.
      const sZ = hasActive && !activeHasBlack && seg.p1[2] < seg.p0[2] - 0.14 ? smoothstepNumber(s, 0.90, 1.0) : s;
      z = evalQuinticHermiteChannel(seg.p0[2], seg.p1[2], seg.v0[2], seg.v1[2], seg.a0[2], seg.a1[2], T, sZ);
      spreadX = clampNumber(
        evalQuinticHermiteChannel(seg.p0[3], seg.p1[3], seg.v0[3], seg.v1[3], seg.a0[3], seg.a1[3], T, s),
        1.0,
        MAX_PALM_SPREAD_X,
      );
      yaw = evalQuinticHermiteChannel(seg.p0[4], seg.p1[4], seg.v0[4], seg.v1[4], seg.a0[4], seg.a1[4], T, s);
      pitch = evalQuinticHermiteChannel(seg.p0[5], seg.p1[5], seg.v0[5], seg.v1[5], seg.a0[5], seg.a1[5], T, s);
      roll = evalQuinticHermiteChannel(seg.p0[6], seg.p1[6], seg.v0[6], seg.v1[6], seg.a0[6], seg.a1[6], T, s);
      expressGain = clampNumber(lerpNumber(seg.p0[7], seg.p1[7], s), 0, 1);
    }

    const isEndTail =
      poses.length === 0 ||
      (beat >= plan.totalBeats - BEAT_EPS && !hasActive) ||
      segRegime === 'END_TAIL';

    // Reattack finger-tip lift (smooth sin^2(pi * tau) without bouncing the wrist)
    let reattackLiftY = 0;
    const reattackWin = handExtra ? findReattackAtBeat(handExtra.reattacks, beat) : undefined;
    if (reattackWin) {
      const span = Math.max(1e-5, reattackWin.endBeat - reattackWin.startBeat);
      const tau = clampNumber((beat - reattackWin.startBeat) / span, 0, 1);
      const hReattack = showDynamics ? lerpNumber(0.08, 0.22, reattackWin.expressGain) : 0.15;
      const sinPi = Math.sin(Math.PI * tau);
      reattackLiftY = hReattack * sinPi * sinPi;
    }

    // Expressive dynamics modulation (zeroed/neutralized when showDynamics=false)
    let weightImpulse = hasActive ? 0.45 : 0;
    if (showDynamics && !isEndTail) {
      const curOnset = handExtra ? findCurrentOnset(handExtra.onsets, beat) : undefined;
      const nextPrep = handExtra ? findNextPrepWindow(handExtra.preps, beat) : undefined;

      // 1. Pre-attack wrist lift anticipation on non-reattack attacks
      if (isPlaying && !hasActive && nextPrep && !nextPrep.isReattack) {
        const secToAttack = Math.max(0, (nextPrep.attackBeat - beat) * secPerBeat);
        const prepSpanSec = Math.min(0.28, nextPrep.gapSec);
        if (secToAttack > 0 && secToAttack <= prepSpanSec && nextPrep.gapSec >= 0.22) {
          const gapRamp = smoothstepNumber(nextPrep.gapSec, 0.22, 0.30);
          const env = Math.sin(Math.PI * Math.pow(secToAttack / prepSpanSec, 0.42));
          const preAmpY =
            nextPrep.expressGain > 0.65
              ? 0.08 + 0.14 * nextPrep.expressGain
              : 0.02 + 0.03 * nextPrep.expressGain;
          y += preAmpY * env * gapRamp;
          pitch -= lerpNumber(0.0, 0.034, nextPrep.expressGain) * env * gapRamp;
        }
      }

      // 2. Strike arch & weight drop impulse (analytic in beat, 100% 60Hz/165Hz invariant)
      if (hasActive && curOnset) {
        const gain = curOnset.expressGain;
        const tailArchFade =
          handExtra && handExtra.finalEndBeat > 0
            ? smoothstepNumber(((handExtra.finalEndBeat - beat) * secPerBeat) / 0.08, 0, 1)
            : 1;
        const reattackDamp = curOnset.isReattack ? 0.15 : 1;
        const archBiasY = lerpNumber(-0.014, 0.036, gain) * tailArchFade * reattackDamp;
        y += archBiasY;

        if (!curOnset.hasActiveBlack && !curOnset.isReattack) {
          const rawArchZ = lerpNumber(0.04, -0.045, gain) * tailArchFade;
          const safeArchZ = curOnset.hasThumbWhite || curOnset.hasInnerSemitonePair ? Math.max(0, rawArchZ) : rawArchZ;
          z = clampNumber(z + safeArchZ, KEY_BACK_Z + 0.9, KEY_FRONT_Z + 1.38);
        }

        if (isPlaying) {
          const ageSec = Math.max(0, (beat - curOnset.beat) * secPerBeat);
          const onsetTau = lerpNumber(0.024, 0.015, gain);
          const u = ageSec / onsetTau;
          const env = u >= 0 && u <= 10 ? u * Math.exp(1 - u) : 0;
          const onsetDipY = lerpNumber(0.004, 0.052, gain) * env * reattackDamp;
          const onsetDipPitch = lerpNumber(0.005, 0.048, gain) * env * reattackDamp;
          y -= onsetDipY;
          pitch += onsetDipPitch;
          weightImpulse = clampNumber(lerpNumber(0.12, 0.85, gain) * (0.28 + 0.72 * env), 0.12, 1.0);
        } else {
          weightImpulse = lerpNumber(0.12, 0.85, gain);
        }
      } else {
        const safeGain = Number.isFinite(expressGain) ? expressGain : 0;
        weightImpulse = lerpNumber(0.0, 0.25, safeGain);
      }
    }
    if (!Number.isFinite(weightImpulse)) weightImpulse = hasActive ? 0.45 : 0;

    y = Math.max(WHITE_KEY_TOP_Y + PALM_MIN_Y_OFFSET, y);

    let settled = !isPlaying;
    if (!isPlaying && prevState) {
      const rate = 1 - Math.exp(-Math.max(0, dt) / PAUSE_TAU_SEC);
      const nextX = lerpNumber(prevState.x, x, rate);
      const nextY = lerpNumber(prevState.y, y, rate);
      const nextZ = lerpNumber(prevState.z, z, rate);
      const nextSpread = lerpNumber(prevState.spreadX, spreadX, rate);
      const nextYaw = lerpNumber(prevState.yaw, yaw, rate);
      const nextPitch = lerpNumber(prevState.pitch, pitch, rate);
      const nextRoll = lerpNumber(prevState.roll, roll, rate);
      const nextWeight = lerpNumber(prevState.weightImpulse, weightImpulse, rate);

      const dx = Math.abs(x - nextX);
      const dy = Math.abs(y - nextY);
      const dz = Math.abs(z - nextZ);
      const dSpread = Math.abs(spreadX - nextSpread);
      const dYaw = Math.abs(yaw - nextYaw);
      const dPitch = Math.abs(pitch - nextPitch);
      const dRoll = Math.abs(roll - nextRoll);

      const isClose =
        dx < PAUSE_SNAP_EPS &&
        dy < PAUSE_SNAP_EPS &&
        dz < PAUSE_SNAP_EPS &&
        dSpread < PAUSE_SNAP_EPS &&
        dYaw < PAUSE_SNAP_EPS &&
        dPitch < PAUSE_SNAP_EPS &&
        dRoll < PAUSE_SNAP_EPS;

      if (isClose) {
        settled = true;
      } else {
        x = nextX;
        y = nextY;
        z = nextZ;
        spreadX = nextSpread;
        yaw = nextYaw;
        pitch = nextPitch;
        roll = nextRoll;
        weightImpulse = nextWeight;
        settled = false;
      }
    }

    const regime: TrajectoryRegime = isEndTail
      ? 'END_TAIL'
      : reattackWin
        ? 'SAME_KEY_REATTACK'
        : hasActive
          ? segRegime
          : 'IDLE_PARK';

    return {
      hand,
      beat,
      regime,
      x,
      y,
      z,
      spreadX,
      yaw,
      pitch,
      roll,
      expressGain,
      reattackLiftY,
      weightImpulse,
      settled,
      activeNotes,
      upcomingNotes,
    };
  }
}
