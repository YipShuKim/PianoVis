import type { FingerNumber, Hand, NoteEvent, VisualizerSettings } from '../../types/piano';
import {
  MAX_HAND_POLYPHONY,
  MAX_HAND_SPAN_SEMITONES,
  ROLLED_CHORD_MAX_SPREAD_BEATS,
  ROLLED_CHORD_MAX_STEP_BEATS,
  ROLLED_CHORD_MIN_OVERLAP_BEATS,
  resolvePhysicalTwoHandNotes,
} from '../../utils/handReach';
import type {
  Contact,
  HandAssignmentResult,
  HandPose,
  PlannedNote,
  RolledChordGroup,
} from './handTypes';

const BEAT_EPS = 1e-6;
const MIN_CLAMPED_DURATION = 0.05;

function normalizeFinger(f: unknown): FingerNumber {
  return (f === 1 || f === 2 || f === 3 || f === 4 || f === 5 ? f : undefined) as FingerNumber;
}

/**
 * Defensive non-mutating normalization for unsorted, unannotated (`finger === 0 | undefined`),
 * or degenerate (`durationBeats <= 0`) score note arrays.
 */
export function normalizeNotesForPlanning(
  rawNotes: readonly NoteEvent[],
  mode: VisualizerSettings['handMode'],
): NoteEvent[] {
  const out: NoteEvent[] = [];
  let sorted = true;
  let prevBeat = -Infinity;

  for (let i = 0; i < rawNotes.length; i++) {
    const n = rawNotes[i];
    if (!n || !Number.isFinite(n.startBeat) || !Number.isFinite(n.midi)) continue;
    if (mode !== 'both' && n.hand !== mode) continue;

    const validDur = Number.isFinite(n.durationBeats) && n.durationBeats > 0;
    const validFinger =
      n.finger === undefined ||
      n.finger === 1 ||
      n.finger === 2 ||
      n.finger === 3 ||
      n.finger === 4 ||
      n.finger === 5;
    const validVel = Number.isFinite(n.velocity);

    const item =
      validDur && validFinger && validVel
        ? n
        : {
            ...n,
            durationBeats: validDur ? n.durationBeats : MIN_CLAMPED_DURATION,
            finger: normalizeFinger(n.finger),
            velocity: validVel ? n.velocity : 0.65,
          };

    if (item.startBeat < prevBeat - BEAT_EPS) {
      sorted = false;
    }
    prevBeat = item.startBeat;
    out.push(item);
  }

  if (!sorted) {
    out.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
  }
  return out;
}

function addPose(
  poses: HandPose[],
  hand: Hand,
  notes: readonly NoteEvent[],
  beat: number,
): void {
  const last = poses[poses.length - 1];
  if (last) {
    const lastNotes = last.notes;
    for (let i = 0; i < lastNotes.length; i++) {
      const ln = lastNotes[i];
      let stillActive = false;
      for (let j = 0; j < notes.length; j++) {
        if (notes[j].id === ln.id) {
          stillActive = true;
          break;
        }
      }
      if (!stillActive && beat < ln.release) {
        ln.release = beat;
      }
    }
    if (notes.length > 0) {
      let allHeldFromLast = true;
      for (let i = 0; i < notes.length; i++) {
        const cur = notes[i];
        let matched = false;
        for (let j = 0; j < lastNotes.length; j++) {
          const old = lastNotes[j];
          if (old.id === cur.id && old.release > beat + BEAT_EPS) {
            matched = true;
            break;
          }
        }
        if (!matched) {
          allHeldFromLast = false;
          break;
        }
      }
      if (allHeldFromLast) return;
    }
  }
  if (notes.length === 0) return;

  const poseNotes: Contact[] = new Array(notes.length);
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const dur = n.durationBeats > 0 ? n.durationBeats : MIN_CLAMPED_DURATION;
    poseNotes[i] = {
      id: n.id,
      midi: n.midi,
      startBeat: n.startBeat,
      durationBeats: dur,
      velocity: n.velocity,
      hand,
      finger: n.finger,
      accidental: n.accidental,
      isCrossover: n.isCrossover,
      release: n.startBeat + Math.max(0.01, dur),
    };
  }
  poses.push({
    beat,
    notes: poseNotes,
    x: 0,
    spread: 1,
    blackShift: 0,
    travel: 0,
  });
}

/**
 * Sweep the score once across all strike & release beats, applying physical reach
 * and cross-hand rescue while pruning released sustains so notes never resurrect.
 */
export function buildTwoHandPosesForSong(
  rawNotes: readonly NoteEvent[],
  mode: VisualizerSettings['handMode'],
): {
  leftPoses: HandPose[];
  rightPoses: HandPose[];
  reassignedById: Map<string, Hand>;
} {
  const notes = normalizeNotesForPlanning(rawNotes, mode);

  const beatsArr = new Float64Array(notes.length * 2);
  let biCount = 0;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const dur = n.durationBeats > 0 ? n.durationBeats : MIN_CLAMPED_DURATION;
    beatsArr[biCount++] = n.startBeat;
    beatsArr[biCount++] = n.startBeat + dur;
  }
  beatsArr.sort();

  const leftPoses: HandPose[] = [];
  const rightPoses: HandPose[] = [];
  const resolvedLeft: NoteEvent[] = [];
  const resolvedRight: NoteEvent[] = [];
  const active: NoteEvent[] = [];
  const keptActive = new Set<string>();
  const rescuedHandById = new Map<string, Hand>();
  const reassignedById = new Map<string, Hand>();
  const effectiveActive: NoteEvent[] = [];
  let cursor = 0;
  let lastBeat = -Infinity;

  for (let bi = 0; bi < beatsArr.length; bi++) {
    const beat = beatsArr[bi];
    if (beat - lastBeat <= BEAT_EPS) continue;
    lastBeat = beat;

    while (cursor < notes.length && notes[cursor].startBeat <= beat + BEAT_EPS) {
      active.push(notes[cursor++]);
    }
    for (let i = active.length - 1; i >= 0; i--) {
      if (active[i].startBeat + active[i].durationBeats <= beat + BEAT_EPS) {
        rescuedHandById.delete(active[i].id);
        active.splice(i, 1);
      }
    }

    if (mode === 'both') {
      if (rescuedHandById.size === 0) {
        resolvePhysicalTwoHandNotes(active, resolvedLeft, resolvedRight);
      } else {
        effectiveActive.length = 0;
        for (let i = 0; i < active.length; i++) {
          const n = active[i];
          const overrideHand = rescuedHandById.get(n.id);
          effectiveActive.push(
            overrideHand && overrideHand !== n.hand ? { ...n, hand: overrideHand } : n,
          );
        }
        resolvePhysicalTwoHandNotes(effectiveActive, resolvedLeft, resolvedRight);
      }
    } else if (mode === 'left') {
      resolvePhysicalTwoHandNotes(active, resolvedLeft, resolvedRight);
      resolvedRight.length = 0;
    } else {
      resolvePhysicalTwoHandNotes(active, resolvedLeft, resolvedRight);
      resolvedLeft.length = 0;
    }

    for (let i = 0; i < resolvedLeft.length; i++) {
      const n = resolvedLeft[i];
      if (n.hand !== 'left') {
        rescuedHandById.set(n.id, 'left');
        reassignedById.set(n.id, 'left');
      }
    }
    for (let i = 0; i < resolvedRight.length; i++) {
      const n = resolvedRight[i];
      if (n.hand !== 'right') {
        rescuedHandById.set(n.id, 'right');
        reassignedById.set(n.id, 'right');
      }
    }
    // Once a sustained note is physically released (sustain pedal holds its audio),
    // prune it from `active` so it never resurrects on a later rest beat.
    if (resolvedLeft.length + resolvedRight.length < active.length) {
      keptActive.clear();
      for (let i = 0; i < resolvedLeft.length; i++) keptActive.add(resolvedLeft[i].id);
      for (let i = 0; i < resolvedRight.length; i++) keptActive.add(resolvedRight[i].id);
      for (let i = active.length - 1; i >= 0; i--) {
        if (!keptActive.has(active[i].id)) {
          rescuedHandById.delete(active[i].id);
          active.splice(i, 1);
        }
      }
    }
    addPose(leftPoses, 'left', resolvedLeft, beat);
    addPose(rightPoses, 'right', resolvedRight, beat);
  }

  return { leftPoses, rightPoses, reassignedById };
}

export function detectRolledChordGroups(poses: readonly HandPose[], hand: Hand): RolledChordGroup[] {
  const groups: RolledChordGroup[] = [];
  for (let i = 0; i < poses.length; i++) {
    const pose = poses[i];
    if (pose.notes.length < 3) continue;
    const ns = pose.notes;
    if (ns[ns.length - 1].midi - ns[0].midi > MAX_HAND_SPAN_SEMITONES + 1) continue;
    let minStart = Infinity;
    let maxStart = -Infinity;
    let minEnd = Infinity;
    let maxEnd = -Infinity;
    for (let k = 0; k < ns.length; k++) {
      const n = ns[k];
      if (n.startBeat < minStart) minStart = n.startBeat;
      if (n.startBeat > maxStart) maxStart = n.startBeat;
      const e = n.startBeat + n.durationBeats;
      if (e < minEnd) minEnd = e;
      if (e > maxEnd) maxEnd = e;
    }
    const spread = maxStart - minStart;
    if (
      spread >= 0.015 - BEAT_EPS &&
      spread <= ROLLED_CHORD_MAX_SPREAD_BEATS + 0.02 + BEAT_EPS &&
      maxEnd - minEnd <= ROLLED_CHORD_MAX_STEP_BEATS + 0.16 + BEAT_EPS &&
      minEnd - maxStart >= ROLLED_CHORD_MIN_OVERLAP_BEATS - BEAT_EPS &&
      Math.abs(maxStart - pose.beat) < BEAT_EPS
    ) {
      const sortedByStart = ns.slice().sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
      let maxStep = 0;
      let monoAsc = true;
      let monoDesc = true;
      for (let k = 1; k < sortedByStart.length; k++) {
        const dt = sortedByStart[k].startBeat - sortedByStart[k - 1].startBeat;
        if (dt > maxStep) maxStep = dt;
        if (sortedByStart[k].midi < sortedByStart[k - 1].midi) monoAsc = false;
        if (sortedByStart[k].midi > sortedByStart[k - 1].midi) monoDesc = false;
      }
      if (maxStep <= ROLLED_CHORD_MAX_STEP_BEATS + 0.04 + BEAT_EPS && (monoAsc || monoDesc)) {
        const ascending = sortedByStart[sortedByStart.length - 1].midi >= sortedByStart[0].midi;
        groups.push({
          hand,
          startBeat: minStart,
          endBeat: maxEnd,
          noteIds: ns.map((n) => n.id),
          ascending,
        });
      }
    }
  }
  return groups;
}

/**
 * Layer 1 deterministic two-hand assignment & voice separation entrypoint.
 */
export function assignHandsForSong(
  notes: readonly NoteEvent[],
  mode: VisualizerSettings['handMode'],
): HandAssignmentResult {
  const { leftPoses, rightPoses, reassignedById } = buildTwoHandPosesForSong(notes, mode);
  const leftById = new Map<string, PlannedNote>();
  const rightById = new Map<string, PlannedNote>();

  for (let i = 0; i < leftPoses.length; i++) {
    const ns = leftPoses[i].notes;
    for (let j = 0; j < ns.length; j++) {
      const n = ns[j];
      const prev = leftById.get(n.id);
      if (!prev || n.release > prev.release) leftById.set(n.id, n);
    }
  }
  for (let i = 0; i < rightPoses.length; i++) {
    const ns = rightPoses[i].notes;
    for (let j = 0; j < ns.length; j++) {
      const n = ns[j];
      const prev = rightById.get(n.id);
      if (!prev || n.release > prev.release) rightById.set(n.id, n);
    }
  }

  const leftNotes = Array.from(leftById.values()).sort((a, b) => a.startBeat - b.startBeat);
  const rightNotes = Array.from(rightById.values()).sort((a, b) => a.startBeat - b.startBeat);
  const displayNotes = notes.map((n) => {
    const newHand = reassignedById.get(n.id);
    return newHand && newHand !== n.hand ? { ...n, hand: newHand } : n;
  });

  const rolledGroups = [
    ...detectRolledChordGroups(leftPoses, 'left'),
    ...detectRolledChordGroups(rightPoses, 'right'),
  ];

  return {
    leftNotes,
    rightNotes,
    displayNotes,
    reassignedById,
    rolledGroups,
  };
}

export function pruneExceedingPolyphony(notes: PlannedNote[]): PlannedNote[] {
  if (notes.length <= MAX_HAND_POLYPHONY) return notes;
  const sorted = notes.slice().sort((a, b) => a.midi - b.midi);
  const kept: PlannedNote[] = [];
  if (sorted.length > 0) kept.push(sorted[0]);
  if (sorted.length > 1) kept.push(sorted[sorted.length - 1]);
  for (let i = 1; i < sorted.length - 1 && kept.length < MAX_HAND_POLYPHONY; i++) {
    kept.push(sorted[i]);
  }
  return kept.sort((a, b) => a.midi - b.midi);
}

export function separateInterleavedChords(left: PlannedNote[], right: PlannedNote[]): void {
  const leftPose: HandPose = {
    beat: left[0]?.startBeat ?? 0,
    notes: left,
    x: 0,
    spread: 1,
    blackShift: 0,
    travel: 0,
  };
  const rightPose: HandPose = {
    beat: right[0]?.startBeat ?? 0,
    notes: right,
    x: 0,
    spread: 1,
    blackShift: 0,
    travel: 0,
  };
  if (left.length > 0 && right.length > 0) {
    separateInnerVoices([leftPose], [rightPose]);
  }
}

export function rescueUnreachableSpan(
  left: PlannedNote[],
  right: PlannedNote[],
): { rescuedById: Map<string, Hand> } {
  const combined = [...left, ...right];
  const outLeft: NoteEvent[] = [];
  const outRight: NoteEvent[] = [];
  resolvePhysicalTwoHandNotes(combined, outLeft, outRight);
  const rescuedById = new Map<string, Hand>();
  const origHand = new Map<string, Hand>();
  for (const n of left) origHand.set(n.id, 'left');
  for (const n of right) origHand.set(n.id, 'right');
  for (const n of outLeft) {
    if (origHand.get(n.id) !== 'left') rescuedById.set(n.id, 'left');
  }
  for (const n of outRight) {
    if (origHand.get(n.id) !== 'right') rescuedById.set(n.id, 'right');
  }
  return { rescuedById };
}

const _adjLeft = { prevBeat: -Infinity, prevMid: Number.NaN, nextBeat: Infinity, nextMid: Number.NaN };
const _adjRight = { prevBeat: -Infinity, prevMid: Number.NaN, nextBeat: Infinity, nextMid: Number.NaN };

function fillAdjacentPoseMid(
  poses: readonly HandPose[],
  targetBeat: number,
  out: { prevBeat: number; prevMid: number; nextBeat: number; nextMid: number },
): void {
  let lo = 0;
  let hi = poses.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (poses[mid].beat < targetBeat - BEAT_EPS) lo = mid + 1;
    else hi = mid - 1;
  }
  const prevIdx = lo - 1;
  let nextIdx = lo;
  while (nextIdx < poses.length && poses[nextIdx].beat <= targetBeat + BEAT_EPS) nextIdx++;
  if (prevIdx >= 0 && poses[prevIdx].notes.length > 0) {
    const ns = poses[prevIdx].notes;
    out.prevBeat = poses[prevIdx].beat;
    out.prevMid = 0.5 * (ns[0].midi + ns[ns.length - 1].midi);
  } else {
    out.prevBeat = -Infinity;
    out.prevMid = Number.NaN;
  }
  if (nextIdx < poses.length && poses[nextIdx].notes.length > 0) {
    const ns = poses[nextIdx].notes;
    out.nextBeat = poses[nextIdx].beat;
    out.nextMid = 0.5 * (ns[0].midi + ns[ns.length - 1].midi);
  } else {
    out.nextBeat = Infinity;
    out.nextMid = Number.NaN;
  }
}

function causesRapidJumpOrBoomerang(
  beat: number,
  dstMid: number,
  ownMid: number,
  adj: { prevBeat: number; prevMid: number; nextBeat: number; nextMid: number },
): boolean {
  const dtPrev = beat - adj.prevBeat;
  const dtNext = adj.nextBeat - beat;
  if (dtPrev <= 0.55 && Number.isFinite(adj.prevMid)) {
    const jump = Math.abs(dstMid - adj.prevMid);
    const ownJump = Number.isFinite(ownMid) ? Math.abs(ownMid - adj.prevMid) : 0;
    if (jump >= 12 && (!Number.isFinite(ownMid) || jump - ownJump >= 3.5)) return true;
  }
  if (dtNext <= 0.55 && Number.isFinite(adj.nextMid)) {
    const jump = Math.abs(adj.nextMid - dstMid);
    const ownJump = Number.isFinite(ownMid) ? Math.abs(adj.nextMid - ownMid) : 0;
    if (jump >= 12 && (!Number.isFinite(ownMid) || jump - ownJump >= 3.5)) return true;
  }
  if (
    adj.nextBeat - adj.prevBeat <= 1.25 &&
    Number.isFinite(adj.prevMid) &&
    Number.isFinite(adj.nextMid)
  ) {
    const d1 = dstMid - adj.prevMid;
    const d2 = adj.nextMid - dstMid;
    if (
      Math.abs(d1) >= 12 &&
      Math.abs(d2) >= 12 &&
      Math.sign(d1) === -Math.sign(d2) &&
      Math.abs(adj.nextMid - adj.prevMid) <= 6
    ) {
      const ownBoom =
        Number.isFinite(ownMid) &&
        Math.abs(ownMid - adj.prevMid) >= 12 &&
        Math.abs(adj.nextMid - ownMid) >= 12;
      if (!ownBoom) return true;
    }
  }
  return false;
}

/**
 * A close crossing can be a chord divided by voice instead of by reach.
 * Plan on actual contacts (pedal tails have already been filtered out).
 * Choose the split before attack and never transfer a key while it is held.
 */
export function separateInnerVoices(left: HandPose[], right: HandPose[]): void {
  if (left.length === 0 || right.length === 0) return;

  // Fast O(L + R) two-pointer check: skip building the contact graph when hands never cross within active intervals.
  let hasPotentialOverlap = false;
  let liFast = 0;
  let riFast = 0;
  let lCurMax = -Infinity;
  let lCurRel = -Infinity;
  let rCurMin = Infinity;
  let rCurRel = -Infinity;
  while (liFast < left.length || riFast < right.length) {
    const lBeat = liFast < left.length ? left[liFast].beat : Infinity;
    const rBeat = riFast < right.length ? right[riFast].beat : Infinity;
    if (lBeat <= rBeat) {
      const lp = left[liFast++];
      let maxM = -Infinity;
      let maxR = -Infinity;
      for (let j = 0; j < lp.notes.length; j++) {
        const n = lp.notes[j];
        if (n.midi > maxM) maxM = n.midi;
        if (n.release > maxR) maxR = n.release;
      }
      if (rCurRel > lp.beat + BEAT_EPS && maxM > rCurMin) {
        hasPotentialOverlap = true;
        break;
      }
      lCurMax = maxM;
      lCurRel = maxR;
    } else {
      const rp = right[riFast++];
      let minM = Infinity;
      let maxR = -Infinity;
      for (let j = 0; j < rp.notes.length; j++) {
        const n = rp.notes[j];
        if (n.midi < minM) minM = n.midi;
        if (n.release > maxR) maxR = n.release;
      }
      if (lCurRel > rp.beat + BEAT_EPS && lCurMax > minM) {
        hasPotentialOverlap = true;
        break;
      }
      rCurMin = minM;
      rCurRel = maxR;
    }
  }
  if (!hasPotentialOverlap) return;

  const notes: Contact[] = [];
  let needsSort = false;
  let lastPushedBeat = -Infinity;
  const heldL: { id: string; idx: number }[] = [];
  const heldR: { id: string; idx: number }[] = [];
  let fallbackById: Map<string, number> | undefined;
  const pushPoseContacts = (p: HandPose, isFirstPose: boolean, held: { id: string; idx: number }[]) => {
    const ns = p.notes;
    for (let j = 0; j < ns.length; j++) {
      const n = ns[j];
      if (!isFirstPose && n.startBeat < p.beat - BEAT_EPS) {
        let updated = false;
        for (let hi = 0; hi < held.length; hi++) {
          if (held[hi].id === n.id) {
            notes[held[hi].idx] = n;
            updated = true;
            break;
          }
        }
        if (updated) continue;
        if (fallbackById) {
          const existing = fallbackById.get(n.id);
          if (existing !== undefined) {
            notes[existing] = n;
            continue;
          }
        }
      }
      const idx = notes.length;
      notes.push(n);
      if (n.startBeat < lastPushedBeat - BEAT_EPS) needsSort = true;
      else lastPushedBeat = n.startBeat;
      if (n.release > p.beat + BEAT_EPS) {
        held.push({ id: n.id, idx });
      }
      if (!isFirstPose && n.startBeat < p.beat - BEAT_EPS) {
        if (!fallbackById) fallbackById = new Map();
        fallbackById.set(n.id, idx);
      }
    }
    for (let hi = held.length - 1; hi >= 0; hi--) {
      if (notes[held[hi].idx].release <= p.beat + BEAT_EPS) {
        held[hi] = held[held.length - 1];
        held.pop();
      }
    }
  };
  let liMerge = 0;
  let riMerge = 0;
  while (liMerge < left.length || riMerge < right.length) {
    const lb = liMerge < left.length ? left[liMerge].beat : Infinity;
    const rb = riMerge < right.length ? right[riMerge].beat : Infinity;
    if (lb <= rb) {
      pushPoseContacts(left[liMerge], liMerge === 0, heldL);
      liMerge++;
    } else {
      pushPoseContacts(right[riMerge], riMerge === 0, heldR);
      riMerge++;
    }
  }
  if (needsSort) {
    notes.sort((a, b) => a.startBeat - b.startBeat);
  }
  const candidates = new Set<Contact>();
  const activeL: Contact[] = [];
  const activeR: Contact[] = [];
  for (let ni = 0; ni < notes.length; ni++) {
    const n = notes[ni];
    const sb = n.startBeat + BEAT_EPS;
    if (!n.isCrossover) {
      if (n.hand === 'left') {
        for (let k = activeR.length - 1; k >= 0; k--) {
          const m = activeR[k];
          if (m.release <= sb) {
            activeR[k] = activeR[activeR.length - 1];
            activeR.pop();
            continue;
          }
          if (!m.isCrossover) {
            const overlap = n.midi - m.midi;
            const overlapBeats =
              Math.min(n.release, m.release) - Math.max(n.startBeat, m.startBeat);
            if (overlapBeats > 0.025 && overlap > 0 && overlap <= MAX_HAND_SPAN_SEMITONES) {
              candidates.add(n);
              candidates.add(m);
            }
          }
        }
        activeL.push(n);
      } else {
        for (let k = activeL.length - 1; k >= 0; k--) {
          const m = activeL[k];
          if (m.release <= sb) {
            activeL[k] = activeL[activeL.length - 1];
            activeL.pop();
            continue;
          }
          if (!m.isCrossover) {
            const overlap = m.midi - n.midi;
            const overlapBeats =
              Math.min(n.release, m.release) - Math.max(n.startBeat, m.startBeat);
            if (overlapBeats > 0.025 && overlap > 0 && overlap <= MAX_HAND_SPAN_SEMITONES) {
              candidates.add(n);
              candidates.add(m);
            }
          }
        }
        activeR.push(n);
      }
    } else {
      if (n.hand === 'left') activeL.push(n);
      else activeR.push(n);
    }
  }
  if (!candidates.size) return;
  for (const poses of [left, right]) {
    const single: Array<Contact | undefined> = new Array(poses.length);
    for (let pi = 0; pi < poses.length; pi++) {
      const p = poses[pi];
      let freshCount = 0;
      let freshNote: Contact | undefined;
      for (let j = 0; j < p.notes.length; j++) {
        if (p.notes[j].startBeat === p.beat) {
          freshCount++;
          freshNote = p.notes[j];
        }
      }
      single[pi] = freshCount === 1 ? freshNote : undefined;
    }
    for (let i = 0; i < single.length; i++) {
      const n = single[i];
      if (!n || n.durationBeats < 0.08 || n.durationBeats > 0.5 || !candidates.has(n)) continue;
      const prev = single[i - 1];
      if (!prev || n.startBeat - prev.startBeat > 0.2) continue;
      const nextS = single[i + 1];
      const leapPrev =
        Math.abs(prev.startBeat - n.startBeat) <= 0.3 && Math.abs(prev.midi - n.midi) >= 5;
      const leapNext =
        !!nextS &&
        Math.abs(nextS.startBeat - n.startBeat) <= 0.3 &&
        Math.abs(nextS.midi - n.midi) >= 5;
      if (leapPrev || leapNext) {
        candidates.delete(n);
      }
    }
  }
  if (!candidates.size) return;

  type Split = { left: Contact[]; cost: number; moved: Contact[]; prev?: Split };
  let paths: Split[] = [{ left: [], cost: 0, moved: [] }];
  const active: Contact[] = [];
  let isCand = new Uint8Array(32);
  let isOrigL = new Uint8Array(32);
  const heldList: Contact[] = [];

  for (let i = 0; i < notes.length; ) {
    const beat = notes[i].startBeat;
    for (let k = active.length - 1; k >= 0; k--) {
      if (active[k].release <= beat + BEAT_EPS) active.splice(k, 1);
    }
    while (i < notes.length && notes[i].startBeat <= beat + BEAT_EPS) active.push(notes[i++]);
    let hasCand = false;
    for (let k = 0; k < active.length; k++) {
      if (candidates.has(active[k])) {
        hasCand = true;
        break;
      }
    }
    if (!hasCand) continue;
    active.sort((a, b) => a.midi - b.midi);
    const aLen = active.length;
    if (isCand.length < aLen) {
      isCand = new Uint8Array(aLen);
      isOrigL = new Uint8Array(aLen);
    } else {
      isCand.fill(0, 0, aLen);
      isOrigL.fill(0, 0, aLen);
    }
    let origLeftCount = 0;
    let firstRightMidi = Infinity;
    let lastRightMidi = -Infinity;
    let firstOrigLeftMidi = Infinity;
    let lastOrigLeftMidi = -Infinity;
    let sustained = false;
    heldList.length = 0;
    for (let k = 0; k < aLen; k++) {
      const n = active[k];
      if (candidates.has(n)) {
        isCand[k] = 1;
        if (n.startBeat < beat - BEAT_EPS) heldList.push(n);
      }
      if (n.hand === 'left') {
        isOrigL[k] = 1;
        origLeftCount++;
        if (n.midi < firstOrigLeftMidi) firstOrigLeftMidi = n.midi;
        if (n.midi > lastOrigLeftMidi) lastOrigLeftMidi = n.midi;
      } else {
        if (n.midi < firstRightMidi) firstRightMidi = n.midi;
        if (n.midi > lastRightMidi) lastRightMidi = n.midi;
      }
      if (n.durationBeats >= 0.25) sustained = true;
    }

    fillAdjacentPoseMid(left, beat, _adjLeft);
    fillAdjacentPoseMid(right, beat, _adjRight);
    const origLeftMid = origLeftCount > 0 ? 0.5 * (firstOrigLeftMidi + lastOrigLeftMidi) : Number.NaN;
    const origRightMid =
      aLen - origLeftCount > 0 ? 0.5 * (firstRightMidi + lastRightMidi) : Number.NaN;

    const next: Split[] = [];
    const considerCut = (useOriginal: boolean, cut: number, penalty: number) => {
      let movedCount = 0;
      let movedFreshToLeft = 0;
      let movedFreshToRight = 0;
      let leftCount = 0;
      let rightCount = 0;
      let prevLeftMidi = -1;
      let prevRightMidi = -1;
      let hasDupOrOver5 = false;
      let firstLeftMidi = Infinity;
      let lastLeftMidi = -Infinity;
      let firstRightGroupMidi = Infinity;
      let lastRightGroupMidi = -Infinity;
      for (let k = 0; k < aLen; k++) {
        const inLeft = useOriginal ? isOrigL[k] === 1 : k < cut;
        if (inLeft !== (isOrigL[k] === 1)) {
          if (isCand[k] === 0) return;
          movedCount++;
          if (active[k].startBeat >= beat - BEAT_EPS) {
            if (inLeft) movedFreshToLeft++;
            else movedFreshToRight++;
          }
        }
        const m = active[k].midi;
        if (inLeft) {
          leftCount++;
          if (leftCount > 5 || m === prevLeftMidi) hasDupOrOver5 = true;
          prevLeftMidi = m;
          if (m < firstLeftMidi) firstLeftMidi = m;
          if (m > lastLeftMidi) lastLeftMidi = m;
        } else {
          rightCount++;
          if (rightCount > 5 || m === prevRightMidi) hasDupOrOver5 = true;
          prevRightMidi = m;
          if (m < firstRightGroupMidi) firstRightGroupMidi = m;
          if (m > lastRightGroupMidi) lastRightGroupMidi = m;
        }
      }
      if (movedCount > 0) {
        if (hasDupOrOver5) return;
        if (movedFreshToLeft > 0 && leftCount > 0) {
          const dstMidL = 0.5 * (firstLeftMidi + lastLeftMidi);
          if (causesRapidJumpOrBoomerang(beat, dstMidL, origLeftMid, _adjLeft)) return;
        }
        if (movedFreshToRight > 0 && rightCount > 0) {
          const dstMidR = 0.5 * (firstRightGroupMidi + lastRightGroupMidi);
          if (causesRapidJumpOrBoomerang(beat, dstMidR, origRightMid, _adjRight)) return;
        }
        if (leftCount >= 2) {
          const spanL = lastLeftMidi - firstLeftMidi;
          if (spanL > MAX_HAND_SPAN_SEMITONES) return;
          penalty += 0.025 * spanL * spanL;
          if (
            leftCount >= 3 &&
            spanL >= 11 &&
            ((0x54a >> (lastLeftMidi % 12)) & 1) !== 0
          ) {
            for (let k = 0; k < aLen; k++) {
              if (
                !useOriginal &&
                k < cut &&
                isOrigL[k] === 0 &&
                ((0x54a >> (active[k].midi % 12)) & 1) === 0 &&
                lastLeftMidi - active[k].midi <= 2
              ) {
                penalty += 80;
                break;
              }
            }
          }
        }
        if (rightCount >= 2) {
          const spanR = lastRightGroupMidi - firstRightGroupMidi;
          if (spanR > MAX_HAND_SPAN_SEMITONES) return;
          penalty += 0.025 * spanR * spanR;
          if (
            rightCount >= 3 &&
            spanR >= 11 &&
            ((0x54a >> (firstRightGroupMidi % 12)) & 1) !== 0
          ) {
            for (let k = 0; k < aLen; k++) {
              if (
                !useOriginal &&
                !(k < cut) &&
                isOrigL[k] === 1 &&
                ((0x54a >> (active[k].midi % 12)) & 1) === 0 &&
                active[k].midi - firstRightGroupMidi <= 2
              ) {
                penalty += 80;
                break;
              }
            }
          }
        }
      }
      let prevMatch: Split | undefined;
      for (let pi = 0; pi < paths.length; pi++) {
        const p = paths[pi];
        let ok = true;
        for (let hi = 0; hi < heldList.length; hi++) {
          const hn = heldList[hi];
          const idx = active.indexOf(hn);
          const curInLeft = useOriginal ? isOrigL[idx] === 1 : idx < cut;
          if (p.left.includes(hn) !== curInLeft) {
            ok = false;
            break;
          }
        }
        if (ok) {
          prevMatch = p;
          break;
        }
      }
      if (!prevMatch) return;
      const subsetLeft: Contact[] = [];
      const freshMoved: Contact[] = [];
      for (let k = 0; k < aLen; k++) {
        const n = active[k];
        const inLeft = useOriginal ? isOrigL[k] === 1 : k < cut;
        if (inLeft) subsetLeft.push(n);
        if (inLeft !== (isOrigL[k] === 1) && n.startBeat >= beat - BEAT_EPS) {
          freshMoved.push(n);
        }
      }
      next.push({
        left: subsetLeft,
        cost: prevMatch.cost + penalty + freshMoved.length * 4,
        moved: freshMoved,
        prev: prevMatch,
      });
    };

    const edge = origLeftCount > 0 ? lastOrigLeftMidi : -Infinity;
    const gap = firstRightMidi - edge;
    const passingOctave =
      aLen >= 4 &&
      active[0].hand === active[aLen - 1].hand &&
      active[aLen - 1].midi - active[0].midi === 12 &&
      active[0].durationBeats <= 0.14 &&
      active[aLen - 1].durationBeats <= 0.14;
    const innerGap = firstOrigLeftMidi - lastRightMidi;
    const crowded =
      gap < 0 &&
      !passingOctave &&
      sustained &&
      (innerGap <= 0 || (aLen >= 4 && innerGap <= 2) || (innerGap <= 3 && heldList.length > 0));
    considerCut(true, 0, crowded ? 60 : 0);
    for (let cut = 0; cut <= aLen; cut++) {
      if (cut === origLeftCount) {
        let sameAsOrig = true;
        for (let k = 0; k < cut; k++) {
          if (isOrigL[k] === 0) {
            sameAsOrig = false;
            break;
          }
        }
        if (sameAsOrig) continue;
      }
      const merge = (!cut || cut === aLen) && origLeftCount > 0 && origLeftCount < aLen;
      considerCut(false, cut, merge ? 18 : 0);
    }
    paths = next.length > 1 ? next.sort((a, b) => a.cost - b.cost) : next;
  }
  const moved = new Set<Contact>();
  for (let p: Split | undefined = paths[0]; p; p = p.prev) {
    for (const n of p.moved) moved.add(n);
  }
  if (!moved.size) return;
  for (const poses of [left, right]) {
    const onsets = new Map(poses.map((p) => [p.beat, p]));
    const hand: Hand = poses === left ? 'left' : 'right';
    const part = notes.filter((n) => (n.hand === hand) !== moved.has(n));
    poses.length = 0;
    active.length = 0;
    for (let i = 0; i < part.length; ) {
      const beat = part[i].startBeat;
      for (let k = active.length - 1; k >= 0; k--) {
        if (active[k].release <= beat + BEAT_EPS) active.splice(k, 1);
      }
      while (i < part.length && part[i].startBeat <= beat + BEAT_EPS) active.push(part[i++]);
      active.sort((a, b) => a.midi - b.midi);
      poses.push({
        x: 0,
        spread: 1,
        blackShift: 0,
        travel: 0,
        ...onsets.get(beat),
        beat,
        notes: active.map((n) => ({ ...n, hand, reassigned: moved.has(n) })),
      });
    }
  }
}
