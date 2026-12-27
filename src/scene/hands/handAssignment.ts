import type { FingerNumber, Hand, NoteEvent, PedalEvent, VisualizerSettings } from '../../types/piano';
import {
  HAND_ANCHOR_WINDOW_BEATS,
  MAX_HAND_POLYPHONY,
  MAX_HAND_SPAN_SEMITONES,
  ROLLED_CHORD_MAX_SPREAD_BEATS,
  ROLLED_CHORD_MAX_STEP_BEATS,
  ROLLED_CHORD_MIN_OVERLAP_BEATS,
  resolvePhysicalTwoHandNotes,
} from '../../utils/handReach';
import type { Contact, HandAssignmentResult, HandPose, PlannedNote, RolledChordGroup } from './handTypes';

const BEAT_EPS = 1e-6;
const MIN_CLAMPED_DURATION = 0.05;
const isBlackMidi = (m: number): boolean => ((0x54a >> (m % 12)) & 1) !== 0;

/** Non-mutating normalization for unsorted, unannotated, or degenerate note arrays. */
export function normalizeNotesForPlanning(rawNotes: readonly NoteEvent[], mode: VisualizerSettings['handMode']): NoteEvent[] {
  const out: NoteEvent[] = [];
  let sorted = true;
  let prevBeat = -Infinity;
  for (let i = 0; i < rawNotes.length; i++) {
    const n = rawNotes[i];
    if (!n || !Number.isFinite(n.startBeat) || !Number.isFinite(n.midi) || (mode !== 'both' && n.hand !== mode)) continue;
    const validDur = Number.isFinite(n.durationBeats) && n.durationBeats > 0;
    const validFinger = n.finger === undefined || (n.finger >= 1 && n.finger <= 5 && Number.isInteger(n.finger));
    const validVel = Number.isFinite(n.velocity);
    const item = validDur && validFinger && validVel ? n : {
      ...n,
      durationBeats: validDur ? n.durationBeats : MIN_CLAMPED_DURATION,
      finger: (validFinger ? n.finger : undefined) as FingerNumber,
      velocity: validVel ? n.velocity : 0.65,
    };
    if (item.startBeat < prevBeat - BEAT_EPS) sorted = false;
    prevBeat = item.startBeat;
    out.push(item);
  }
  if (!sorted) out.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
  return out;
}

function addPose(poses: HandPose[], hand: Hand, notes: readonly NoteEvent[], beat: number): void {
  const last = poses[poses.length - 1];
  if (last) {
    for (const ln of last.notes) {
      if (!notes.some((cur) => cur.id === ln.id) && beat < ln.release) ln.release = beat;
    }
    if (notes.length > 0 && notes.every((cur) => last.notes.some((old) => old.id === cur.id && old.release > beat + BEAT_EPS))) return;
  }
  if (notes.length === 0) return;
  poses.push({
    beat,
    notes: notes.map((n): Contact => {
      const dur = n.durationBeats > 0 ? n.durationBeats : MIN_CLAMPED_DURATION;
      return { id: n.id, midi: n.midi, startBeat: n.startBeat, durationBeats: dur, velocity: n.velocity, hand, finger: n.finger, accidental: n.accidental, isCrossover: n.isCrossover, release: n.startBeat + Math.max(0.01, dur) };
    }),
    x: 0, spread: 1, blackShift: 0, travel: 0,
  });
}

/** Sweep strike & release beats once, applying physical reach & cross-hand rescue. */
export function buildTwoHandPosesForSong(
  rawNotes: readonly NoteEvent[],
  mode: VisualizerSettings['handMode'],
  pedals: readonly PedalEvent[] = [],
): { leftPoses: HandPose[]; rightPoses: HandPose[]; reassignedById: Map<string, Hand> } {
  const notes = normalizeNotesForPlanning(rawNotes, mode);
  const beatsArr = new Float64Array(notes.length * 2);
  for (let i = 0; i < notes.length; i++) {
    const dur = notes[i].durationBeats > 0 ? notes[i].durationBeats : MIN_CLAMPED_DURATION;
    beatsArr[i * 2] = notes[i].startBeat;
    beatsArr[i * 2 + 1] = notes[i].startBeat + dur;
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
  let cursor = 0, pedalCursor = 0;
  let lastBeat = -Infinity;

  const markRescued = (list: readonly NoteEvent[], hand: Hand) => {
    for (const n of list) if (n.hand !== hand) { rescuedHandById.set(n.id, hand); reassignedById.set(n.id, hand); }
  };

  const pedalCovers = (held: NoteEvent) => {
    const lift = pedals[pedalCursor].endBeat;
    if (held.startBeat + held.durationBeats <= lift + BEAT_EPS) return true;
    // A re-strike or a leap beyond an octave forces this finger off before the lift.
    for (let j = cursor; j < notes.length && notes[j].startBeat < lift - BEAT_EPS; j++) {
      const n = notes[j];
      if (n.hand === held.hand && (n.midi === held.midi || Math.abs(n.midi - held.midi) > 12)) return true;
    }
    return false;
  };

  // A key between two strikes by the opposite hand may be an inner
  // voice. Keep it there if switching hands would cross the chord or
  // displace a sustained voice. Only borrow an entirely free hand.
  const keepShortRepeat = (beat: number, first: number) => {
    if (cursor - first > 2) return;
    const hand = notes[first].hand === 'left' ? 'right' : 'left';
    const dest = hand === 'left' ? leftPoses : rightPoses;
    const last = dest[dest.length - 1];
    if (!last || active.some(n => n.isCrossover || (rescuedHandById.get(n.id) ?? n.hand) === hand)) return;
    const sign = hand === 'right' ? 1 : -1;
    const fresh = notes.slice(first, cursor).sort((a, b) => a.midi - b.midi);
    const held = active.filter(n => n.startBeat < beat - BEAT_EPS && n.startBeat + n.durationBeats >= beat + 0.15 - BEAT_EPS);
    const recent = last.notes.filter(m => !m.isCrossover && beat - m.release <= HAND_ANCHOR_WINDOW_BEATS);
    if (!recent.length) return;
    // Even a short release tail still occupies its side of the keyboard.
    const crosses = (n: NoteEvent) => active.some(m => m.startBeat < beat - BEAT_EPS && (n.midi - m.midi) * sign <= 0);
    // A repeated key can stay under the same hand when its new partner
    // is out of reach. The following chord may itself need reassigning.
    const tooWide = fresh.length === 2 && fresh[1].midi - fresh[0].midi > MAX_HAND_SPAN_SEMITONES;
    // Two neighbouring dyads can move as a unit, even with one step changed.
    const pair = fresh.length === 2 && last.notes.length === 2 && fresh[0].durationBeats === fresh[1].durationBeats &&
      fresh[1].midi - fresh[0].midi <= 5 &&
      fresh.every((n, i) => !crosses(n) && !last.notes[i].isCrossover && Math.abs(n.midi - last.notes[i].midi) <= 2);
    for (const n of fresh) {
      if (n.durationBeats > 0.5 || (!pair && fresh.some(m => (m.midi - n.midi) * sign > 0))) continue;
      if (!pair && crosses(n)) continue;
      const repeated = recent.some(m => m.midi === n.midi);
      const far = held.some(m => (n.midi - m.midi) * sign >= 12);
      const near = held.length >= 2 && recent.some(m => Math.abs(n.midi - m.midi) <= 2);
      const across = fresh.length === 2 || last.notes.some(m => !m.isCrossover && (n.midi - m.midi) * sign >= 5);
      let returns = false;
      for (let j = cursor; j < notes.length && notes[j].startBeat <= beat + 0.5 + BEAT_EPS; j++) {
        const a = notes[j];
        if (a.hand !== hand) continue;
        if (a.startBeat < beat + n.durationBeats - BEAT_EPS) return;
        if (a.midi === n.midi && !a.isCrossover) returns = true;
      }
      if ((repeated && (tooWide || (returns && (held.length || across)))) || (far && (repeated || near))) {
        markRescued(pair ? fresh : [n], hand);
        return;
      }
    }
  };

  for (let bi = 0; bi < beatsArr.length; bi++) {
    const beat = beatsArr[bi];
    if (beat - lastBeat <= BEAT_EPS) continue;
    lastBeat = beat;
    while (pedalCursor < pedals.length && pedals[pedalCursor].endBeat <= beat) pedalCursor++;
    const pedal = pedals[pedalCursor]?.startBeat <= beat ? pedalCovers : false;
    const first = cursor;
    while (cursor < notes.length && notes[cursor].startBeat <= beat + BEAT_EPS) active.push(notes[cursor++]);
    for (let i = active.length - 1; i >= 0; i--) {
      if (active[i].startBeat + active[i].durationBeats <= beat + BEAT_EPS) { rescuedHandById.delete(active[i].id); active.splice(i, 1); }
    }
    if (mode === 'both' && first < cursor) keepShortRepeat(beat, first);
    if (mode === 'both' && rescuedHandById.size > 0) {
      effectiveActive.length = 0;
      for (const n of active) { const ov = rescuedHandById.get(n.id); effectiveActive.push(ov && ov !== n.hand ? { ...n, hand: ov } : n); }
      resolvePhysicalTwoHandNotes(effectiveActive, resolvedLeft, resolvedRight, pedal);
    } else {
      resolvePhysicalTwoHandNotes(active, resolvedLeft, resolvedRight, pedal);
      if (mode === 'left') resolvedRight.length = 0;
      else if (mode === 'right') resolvedLeft.length = 0;
    }
    markRescued(resolvedLeft, 'left');
    markRescued(resolvedRight, 'right');
    if (resolvedLeft.length + resolvedRight.length < active.length) {
      keptActive.clear();
      for (const n of resolvedLeft) keptActive.add(n.id);
      for (const n of resolvedRight) keptActive.add(n.id);
      for (let i = active.length - 1; i >= 0; i--) {
        if (!keptActive.has(active[i].id)) { rescuedHandById.delete(active[i].id); active.splice(i, 1); }
      }
    }
    addPose(leftPoses, 'left', resolvedLeft, beat);
    addPose(rightPoses, 'right', resolvedRight, beat);
  }
  return { leftPoses, rightPoses, reassignedById };
}

export function detectRolledChordGroups(poses: readonly HandPose[], hand: Hand): RolledChordGroup[] {
  const groups: RolledChordGroup[] = [];
  for (const pose of poses) {
    const ns = pose.notes;
    if (ns.length < 3 || ns[ns.length - 1].midi - ns[0].midi > MAX_HAND_SPAN_SEMITONES + 1) continue;
    let minStart = Infinity; let maxStart = -Infinity; let minEnd = Infinity; let maxEnd = -Infinity;
    for (const n of ns) {
      minStart = Math.min(minStart, n.startBeat); maxStart = Math.max(maxStart, n.startBeat);
      const e = n.startBeat + n.durationBeats; minEnd = Math.min(minEnd, e); maxEnd = Math.max(maxEnd, e);
    }
    const spread = maxStart - minStart;
    if (spread < 0.015 - BEAT_EPS || spread > ROLLED_CHORD_MAX_SPREAD_BEATS + 0.02 + BEAT_EPS || maxEnd - minEnd > ROLLED_CHORD_MAX_STEP_BEATS + 0.16 + BEAT_EPS || minEnd - maxStart < ROLLED_CHORD_MIN_OVERLAP_BEATS - BEAT_EPS || Math.abs(maxStart - pose.beat) >= BEAT_EPS) continue;
    const byStart = ns.slice().sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
    let maxStep = 0; let monoAsc = true; let monoDesc = true;
    for (let k = 1; k < byStart.length; k++) {
      maxStep = Math.max(maxStep, byStart[k].startBeat - byStart[k - 1].startBeat);
      if (byStart[k].midi < byStart[k - 1].midi) monoAsc = false;
      if (byStart[k].midi > byStart[k - 1].midi) monoDesc = false;
    }
    if (maxStep <= ROLLED_CHORD_MAX_STEP_BEATS + 0.04 + BEAT_EPS && (monoAsc || monoDesc)) {
      groups.push({ hand, startBeat: minStart, endBeat: maxEnd, noteIds: ns.map((n) => n.id), ascending: byStart[byStart.length - 1].midi >= byStart[0].midi });
    }
  }
  return groups;
}

function collectPlannedNotes(poses: readonly HandPose[]): PlannedNote[] {
  const byId = new Map<string, PlannedNote>();
  for (const p of poses) for (const n of p.notes) { const prev = byId.get(n.id); if (!prev || n.release > prev.release) byId.set(n.id, n); }
  return Array.from(byId.values()).sort((a, b) => a.startBeat - b.startBeat);
}

/** Layer 1 deterministic two-hand assignment & voice separation entrypoint. */
export function assignHandsForSong(notes: readonly NoteEvent[], mode: VisualizerSettings['handMode']): HandAssignmentResult {
  const { leftPoses, rightPoses, reassignedById } = buildTwoHandPosesForSong(notes, mode);
  return {
    leftNotes: collectPlannedNotes(leftPoses),
    rightNotes: collectPlannedNotes(rightPoses),
    displayNotes: notes.map((n) => { const h = reassignedById.get(n.id); return h && h !== n.hand ? { ...n, hand: h } : n; }),
    reassignedById,
    rolledGroups: [...detectRolledChordGroups(leftPoses, 'left'), ...detectRolledChordGroups(rightPoses, 'right')],
  };
}

export function pruneExceedingPolyphony(notes: PlannedNote[]): PlannedNote[] {
  if (notes.length <= MAX_HAND_POLYPHONY) return notes;
  const sorted = notes.slice().sort((a, b) => a.midi - b.midi);
  const kept: PlannedNote[] = [sorted[0], sorted[sorted.length - 1]];
  for (let i = 1; i < sorted.length - 1 && kept.length < MAX_HAND_POLYPHONY; i++) kept.push(sorted[i]);
  return kept.sort((a, b) => a.midi - b.midi);
}

export function separateInterleavedChords(left: PlannedNote[], right: PlannedNote[]): void {
  if (!left.length || !right.length) return;
  const mk = (notes: PlannedNote[]): HandPose => ({ beat: notes[0].startBeat, notes, x: 0, spread: 1, blackShift: 0, travel: 0 });
  separateInnerVoices([mk(left)], [mk(right)]);
}

export function rescueUnreachableSpan(left: PlannedNote[], right: PlannedNote[]): { rescuedById: Map<string, Hand> } {
  const outLeft: NoteEvent[] = [];
  const outRight: NoteEvent[] = [];
  resolvePhysicalTwoHandNotes([...left, ...right], outLeft, outRight);
  const origHand = new Map<string, Hand>();
  for (const n of left) origHand.set(n.id, 'left');
  for (const n of right) origHand.set(n.id, 'right');
  const rescuedById = new Map<string, Hand>();
  for (const n of outLeft) if (origHand.get(n.id) !== 'left') rescuedById.set(n.id, 'left');
  for (const n of outRight) if (origHand.get(n.id) !== 'right') rescuedById.set(n.id, 'right');
  return { rescuedById };
}

interface AdjMid { prevBeat: number; prevMid: number; nextBeat: number; nextMid: number; }
const _adjLeft: AdjMid = { prevBeat: -Infinity, prevMid: Number.NaN, nextBeat: Infinity, nextMid: Number.NaN };
const _adjRight: AdjMid = { prevBeat: -Infinity, prevMid: Number.NaN, nextBeat: Infinity, nextMid: Number.NaN };

function fillAdjacentPoseMid(poses: readonly HandPose[], targetBeat: number, out: AdjMid): void {
  let lo = 0; let hi = poses.length - 1;
  while (lo <= hi) { const mid = (lo + hi) >>> 1; if (poses[mid].beat < targetBeat - BEAT_EPS) lo = mid + 1; else hi = mid - 1; }
  const prevIdx = lo - 1;
  let nextIdx = lo;
  while (nextIdx < poses.length && poses[nextIdx].beat <= targetBeat + BEAT_EPS) nextIdx++;
  const edge = (idx: number) => idx >= 0 && idx < poses.length && poses[idx].notes.length > 0 ? poses[idx] : null;
  const p = edge(prevIdx);
  const n = edge(nextIdx);
  out.prevBeat = p ? p.beat : -Infinity;
  out.prevMid = p ? 0.5 * (p.notes[0].midi + p.notes[p.notes.length - 1].midi) : Number.NaN;
  out.nextBeat = n ? n.beat : Infinity;
  out.nextMid = n ? 0.5 * (n.notes[0].midi + n.notes[n.notes.length - 1].midi) : Number.NaN;
}

function causesRapidJumpOrBoomerang(beat: number, dstMid: number, ownMid: number, adj: AdjMid): boolean {
  const bigJump = (dt: number, edgeMid: number) => {
    if (dt > 0.55 || !Number.isFinite(edgeMid)) return false;
    const jump = Math.abs(dstMid - edgeMid);
    return jump >= 12 && (!Number.isFinite(ownMid) || jump - Math.abs(ownMid - edgeMid) >= 3.5);
  };
  if (bigJump(beat - adj.prevBeat, adj.prevMid) || bigJump(adj.nextBeat - beat, adj.nextMid)) return true;
  if (adj.nextBeat - adj.prevBeat <= 1.25 && Number.isFinite(adj.prevMid) && Number.isFinite(adj.nextMid)) {
    const [d1, d2] = [dstMid - adj.prevMid, adj.nextMid - dstMid];
    if (Math.abs(d1) >= 12 && Math.abs(d2) >= 12 && Math.sign(d1) === -Math.sign(d2) && Math.abs(adj.nextMid - adj.prevMid) <= 6) {
      if (!(Number.isFinite(ownMid) && Math.abs(ownMid - adj.prevMid) >= 12 && Math.abs(adj.nextMid - ownMid) >= 12)) return true;
    }
  }
  return false;
}

function hasPotentialCrossOverlap(left: readonly HandPose[], right: readonly HandPose[]): boolean {
  let li = 0; let ri = 0; let lMax = -Infinity; let lRel = -Infinity; let rMin = Infinity; let rRel = -Infinity;
  while (li < left.length || ri < right.length) {
    const lb = li < left.length ? left[li].beat : Infinity;
    const rb = ri < right.length ? right[ri].beat : Infinity;
    if (lb <= rb) {
      const lp = left[li++];
      let maxM = -Infinity; let maxR = -Infinity;
      for (const n of lp.notes) { maxM = Math.max(maxM, n.midi); maxR = Math.max(maxR, n.release); }
      if (rRel > lp.beat + BEAT_EPS && maxM > rMin) return true;
      lMax = maxM; lRel = maxR;
    } else {
      const rp = right[ri++];
      let minM = Infinity; let maxR = -Infinity;
      for (const n of rp.notes) { minM = Math.min(minM, n.midi); maxR = Math.max(maxR, n.release); }
      if (lRel > rp.beat + BEAT_EPS && lMax > minM) return true;
      rMin = minM; rRel = maxR;
    }
  }
  return false;
}

function mergeTwoHandContacts(left: readonly HandPose[], right: readonly HandPose[]): Contact[] {
  const notes: Contact[] = [];
  let needsSort = false;
  let lastBeat = -Infinity;
  const heldL: Array<{ id: string; idx: number }> = [];
  const heldR: Array<{ id: string; idx: number }> = [];
  let fallbackById: Map<string, number> | undefined;

  const pushPose = (p: HandPose, isFirst: boolean, held: Array<{ id: string; idx: number }>) => {
    for (const n of p.notes) {
      if (!isFirst && n.startBeat < p.beat - BEAT_EPS) {
        const hit = held.find((h) => h.id === n.id);
        if (hit) { notes[hit.idx] = n; continue; }
        const existing = fallbackById?.get(n.id);
        if (existing !== undefined) { notes[existing] = n; continue; }
      }
      const idx = notes.length;
      notes.push(n);
      if (n.startBeat < lastBeat - BEAT_EPS) needsSort = true;
      else lastBeat = n.startBeat;
      if (n.release > p.beat + BEAT_EPS) held.push({ id: n.id, idx });
      if (!isFirst && n.startBeat < p.beat - BEAT_EPS) (fallbackById ??= new Map()).set(n.id, idx);
    }
    for (let hi = held.length - 1; hi >= 0; hi--) {
      if (notes[held[hi].idx].release <= p.beat + BEAT_EPS) { held[hi] = held[held.length - 1]; held.pop(); }
    }
  };
  for (let li = 0, ri = 0; li < left.length || ri < right.length; ) {
    if ((li < left.length ? left[li].beat : Infinity) <= (ri < right.length ? right[ri].beat : Infinity)) pushPose(left[li], li++ === 0, heldL);
    else pushPose(right[ri], ri++ === 0, heldR);
  }
  if (needsSort) notes.sort((a, b) => a.startBeat - b.startBeat);
  return notes;
}

function collectCrossingCandidates(notes: readonly Contact[], left: readonly HandPose[], right: readonly HandPose[]): Set<Contact> {
  const candidates = new Set<Contact>();
  const activeL: Contact[] = [];
  const activeR: Contact[] = [];
  for (const n of notes) {
    const isLeft = n.hand === 'left';
    const [own, opp] = isLeft ? [activeL, activeR] : [activeR, activeL];
    if (!n.isCrossover) {
      const sb = n.startBeat + BEAT_EPS;
      for (let k = opp.length - 1; k >= 0; k--) {
        const m = opp[k];
        if (m.release <= sb) { opp[k] = opp[opp.length - 1]; opp.pop(); continue; }
        if (m.isCrossover) continue;
        const overlap = isLeft ? n.midi - m.midi : m.midi - n.midi;
        if (Math.min(n.release, m.release) - Math.max(n.startBeat, m.startBeat) > 0.025 && overlap > 0 && overlap <= MAX_HAND_SPAN_SEMITONES) {
          candidates.add(n); candidates.add(m);
        }
      }
    }
    own.push(n);
  }
  if (!candidates.size) return candidates;
  for (const poses of [left, right]) {
    const single = poses.map((p) => {
      let fresh: Contact | undefined;
      for (const n of p.notes) { if (n.startBeat === p.beat) { if (fresh) return undefined; fresh = n; } }
      return fresh;
    });
    for (let i = 0; i < single.length; i++) {
      const n = single[i];
      const prev = single[i - 1];
      if (!n || n.durationBeats < 0.08 || n.durationBeats > 0.5 || !candidates.has(n) || !prev || n.startBeat - prev.startBeat > 0.2) continue;
      const nextS = single[i + 1];
      if ((Math.abs(prev.startBeat - n.startBeat) <= 0.3 && Math.abs(prev.midi - n.midi) >= 5) ||
          (!!nextS && Math.abs(nextS.startBeat - n.startBeat) <= 0.3 && Math.abs(nextS.midi - n.midi) >= 5)) {
        candidates.delete(n);
      }
    }
  }
  return candidates;
}

function blackEdgeSpanPenalty(
  active: readonly Contact[], aLen: number, useOriginal: boolean, cut: number, isOrigL: Uint8Array,
  isLeftGroup: boolean, count: number, firstMidi: number, lastMidi: number,
): number {
  const span = lastMidi - firstMidi;
  if (span > MAX_HAND_SPAN_SEMITONES) return Infinity;
  let pen = 0.025 * span * span;
  const edgeMidi = isLeftGroup ? lastMidi : firstMidi;
  if (!useOriginal && count >= 3 && span >= 11 && isBlackMidi(edgeMidi)) {
    for (let k = 0; k < aLen; k++) {
      const inGroup = isLeftGroup ? k < cut : k >= cut;
      const fromOther = isLeftGroup ? isOrigL[k] === 0 : isOrigL[k] === 1;
      const dist = isLeftGroup ? edgeMidi - active[k].midi : active[k].midi - edgeMidi;
      if (inGroup && fromOther && !isBlackMidi(active[k].midi) && dist <= 2) { pen += 80; break; }
    }
  }
  return pen;
}

type SplitPath = { left: Contact[]; cost: number; moved: Contact[]; prev?: SplitPath };

function evaluateSplitCut(
  active: readonly Contact[], aLen: number, beat: number, isCand: Uint8Array, isOrigL: Uint8Array,
  heldList: readonly Contact[], paths: readonly SplitPath[], origLeftMid: number, origRightMid: number,
  useOriginal: boolean, cut: number, basePenalty: number, outNext: SplitPath[],
): void {
  let movedCount = 0; let movedFreshL = 0; let movedFreshR = 0;
  let leftCount = 0; let rightCount = 0; let prevLM = -1; let prevRM = -1; let dupOrOver5 = false;
  let loL = Infinity; let hiL = -Infinity; let loR = Infinity; let hiR = -Infinity;
  for (let k = 0; k < aLen; k++) {
    const inLeft = useOriginal ? isOrigL[k] === 1 : k < cut;
    if (inLeft !== (isOrigL[k] === 1)) {
      if (isCand[k] === 0) return;
      movedCount++;
      if (active[k].startBeat >= beat - BEAT_EPS) { if (inLeft) movedFreshL++; else movedFreshR++; }
    }
    const m = active[k].midi;
    if (inLeft) {
      if (++leftCount > 5 || m === prevLM) dupOrOver5 = true;
      prevLM = m; loL = Math.min(loL, m); hiL = Math.max(hiL, m);
    } else {
      if (++rightCount > 5 || m === prevRM) dupOrOver5 = true;
      prevRM = m; loR = Math.min(loR, m); hiR = Math.max(hiR, m);
    }
  }
  let penalty = basePenalty;
  if (movedCount > 0) {
    if (dupOrOver5) return;
    if (movedFreshL > 0 && leftCount > 0 && causesRapidJumpOrBoomerang(beat, 0.5 * (loL + hiL), origLeftMid, _adjLeft)) return;
    if (movedFreshR > 0 && rightCount > 0 && causesRapidJumpOrBoomerang(beat, 0.5 * (loR + hiR), origRightMid, _adjRight)) return;
    if (leftCount >= 2) {
      const p = blackEdgeSpanPenalty(active, aLen, useOriginal, cut, isOrigL, true, leftCount, loL, hiL);
      if (!Number.isFinite(p)) return;
      penalty += p;
    }
    if (rightCount >= 2) {
      const p = blackEdgeSpanPenalty(active, aLen, useOriginal, cut, isOrigL, false, rightCount, loR, hiR);
      if (!Number.isFinite(p)) return;
      penalty += p;
    }
  }
  const prevMatch = paths.find((p) => heldList.every((hn) => {
    const idx = active.indexOf(hn);
    return p.left.includes(hn) === (useOriginal ? isOrigL[idx] === 1 : idx < cut);
  }));
  if (!prevMatch) return;

  const subsetLeft: Contact[] = [];
  const freshMoved: Contact[] = [];
  for (let k = 0; k < aLen; k++) {
    const inLeft = useOriginal ? isOrigL[k] === 1 : k < cut;
    if (inLeft) subsetLeft.push(active[k]);
    if (inLeft !== (isOrigL[k] === 1) && active[k].startBeat >= beat - BEAT_EPS) freshMoved.push(active[k]);
  }
  outNext.push({ left: subsetLeft, cost: prevMatch.cost + penalty + freshMoved.length * 4, moved: freshMoved, prev: prevMatch });
}

/** Re-split voice-divided close crossings by physical reach before attack without mid-hold hand transfer. */
export function separateInnerVoices(left: HandPose[], right: HandPose[]): void {
  if (!left.length || !right.length || !hasPotentialCrossOverlap(left, right)) return;
  const notes = mergeTwoHandContacts(left, right);
  const candidates = collectCrossingCandidates(notes, left, right);
  if (!candidates.size) return;

  let paths: SplitPath[] = [{ left: [], cost: 0, moved: [] }];
  const active: Contact[] = [];
  let isCand = new Uint8Array(32);
  let isOrigL = new Uint8Array(32);
  const heldList: Contact[] = [];

  for (let i = 0; i < notes.length; ) {
    const beat = notes[i].startBeat;
    for (let k = active.length - 1; k >= 0; k--) if (active[k].release <= beat + BEAT_EPS) active.splice(k, 1);
    while (i < notes.length && notes[i].startBeat <= beat + BEAT_EPS) active.push(notes[i++]);
    if (!active.some((n) => candidates.has(n))) continue;

    active.sort((a, b) => a.midi - b.midi);
    const aLen = active.length;
    if (isCand.length < aLen) { isCand = new Uint8Array(aLen); isOrigL = new Uint8Array(aLen); }
    else { isCand.fill(0, 0, aLen); isOrigL.fill(0, 0, aLen); }

    let origLeftCount = 0; let firstR = Infinity; let lastR = -Infinity; let firstL = Infinity; let lastL = -Infinity;
    let sustained = false;
    heldList.length = 0;
    for (let k = 0; k < aLen; k++) {
      const n = active[k];
      if (candidates.has(n)) { isCand[k] = 1; if (n.startBeat < beat - BEAT_EPS) heldList.push(n); }
      if (n.hand === 'left') { isOrigL[k] = 1; origLeftCount++; firstL = Math.min(firstL, n.midi); lastL = Math.max(lastL, n.midi); }
      else { firstR = Math.min(firstR, n.midi); lastR = Math.max(lastR, n.midi); }
      if (n.durationBeats >= 0.25) sustained = true;
    }

    fillAdjacentPoseMid(left, beat, _adjLeft);
    fillAdjacentPoseMid(right, beat, _adjRight);
    const origLeftMid = origLeftCount > 0 ? 0.5 * (firstL + lastL) : Number.NaN;
    const origRightMid = aLen - origLeftCount > 0 ? 0.5 * (firstR + lastR) : Number.NaN;

    const next: SplitPath[] = [];
    const passingOctave = aLen >= 4 && active[0].hand === active[aLen - 1].hand && active[aLen - 1].midi - active[0].midi === 12 && active[0].durationBeats <= 0.14 && active[aLen - 1].durationBeats <= 0.14;
    const innerGap = firstL - lastR;
    const crowded = firstR - (origLeftCount > 0 ? lastL : -Infinity) < 0 && !passingOctave && sustained && (innerGap <= 0 || (aLen >= 4 && innerGap <= 2) || (innerGap <= 3 && heldList.length > 0));
    evaluateSplitCut(active, aLen, beat, isCand, isOrigL, heldList, paths, origLeftMid, origRightMid, true, 0, crowded ? 60 : 0, next);

    for (let cut = 0; cut <= aLen; cut++) {
      if (cut === origLeftCount && isOrigL.subarray(0, cut).every((v) => v === 1)) continue;
      const merge = (!cut || cut === aLen) && origLeftCount > 0 && origLeftCount < aLen;
      evaluateSplitCut(active, aLen, beat, isCand, isOrigL, heldList, paths, origLeftMid, origRightMid, false, cut, merge ? 18 : 0, next);
    }
    paths = next.length > 1 ? next.sort((a, b) => a.cost - b.cost) : next;
  }

  const moved = new Set<Contact>();
  for (let p: SplitPath | undefined = paths[0]; p; p = p.prev) for (const n of p.moved) moved.add(n);
  if (!moved.size) return;

  for (const poses of [left, right]) {
    const onsets = new Map(poses.map((p) => [p.beat, p]));
    const hand: Hand = poses === left ? 'left' : 'right';
    const part = notes.filter((n) => (n.hand === hand) !== moved.has(n));
    poses.length = 0; active.length = 0;
    for (let i = 0; i < part.length; ) {
      const beat = part[i].startBeat;
      for (let k = active.length - 1; k >= 0; k--) if (active[k].release <= beat + BEAT_EPS) active.splice(k, 1);
      while (i < part.length && part[i].startBeat <= beat + BEAT_EPS) active.push(part[i++]);
      active.sort((a, b) => a.midi - b.midi);
      poses.push({ x: 0, spread: 1, blackShift: 0, travel: 0, ...onsets.get(beat), beat, notes: active.map((n) => ({ ...n, hand, reassigned: moved.has(n) })) });
    }
  }
}
