import { HandPositionShift } from '../model/HandPositionShift';
import { MusicTheory } from '../model/MusicTheory';
import {
  cloneNoteWithHandAndFinger,
  Hand,
  HandPoseFrame,
  HandPracticeMode,
  noteEndBeat,
  NoteEvent,
  PedalEvent,
  PlannedNote,
  PlannedSongHands
} from '../model/PianoModels';

interface FingeringCandidate {
  fingers: number[];
  x: number;
  spread: number;
  blackShift: number;
  cost: number;
}

interface DpNode {
  candidate: FingeringCandidate;
  totalCost: number;
  prevIdx: number;
}

interface PlanCacheEntry {
  key: string;
  plan: PlannedSongHands;
}

const MAX_PLAN_CACHE: number = 48;
const BEAT_EPS: number = 1e-6;
const MAX_HAND_SPAN_SEMITONES: number = 13;
const MAX_HAND_POLYPHONY: number = 5;

function plannedNoteEndBeat(note: PlannedNote): number {
  return note.startBeat + note.durationBeats;
}

function signInt(value: number): number {
  return value > 0 ? 1 : (value < 0 ? -1 : 0);
}

function clampNum(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value));
}

function buildFingeringsByCount(hand: Hand): number[][][] {
  const groups: number[][][] = [[], [], [], [], [], []];
  for (let mask = 1; mask < 32; mask++) {
    const fingers: number[] = [];
    for (let f = 1; f <= 5; f++) {
      if ((mask & (1 << (f - 1))) !== 0) {
        fingers.push(f);
      }
    }
    if (hand === Hand.Left) {
      fingers.reverse();
    }
    groups[fingers.length].push(fingers);
  }
  return groups;
}

/**
 * Score-level fingering and hand trajectory planner matching iOS `HandPlanner`:
 * - Non-crossing anatomical reach windows for fingers 1–5
 * - Thumb-under & wide-chord DP optimization
 * - Sustain-pedal natural hold relaxation (`isPedalRelaxed`)
 * - Leap pre-shift & zero-overlap two-hand separation
 * - Hand position shift & cross-hand markers
 */
export class HandPlanner {
  static readonly REACH_MIN: ReadonlyArray<number> = [0, -3.55, -1.55, -0.65, 0.35, 1.35];
  static readonly REACH_MAX: ReadonlyArray<number> = [0, -0.85, 0.15, 1.05, 2.15, 3.15];
  static readonly MAX_PALM_SPREAD_X: number = 1.24;

  private static readonly LEFT_FINGERINGS: number[][][] = buildFingeringsByCount(Hand.Left);
  private static readonly RIGHT_FINGERINGS: number[][][] = buildFingeringsByCount(Hand.Right);
  private static planCache: PlanCacheEntry[] = [];

  static hasConcertFingering(notes: ReadonlyArray<NoteEvent>): boolean {
    if (notes.length < 400) {
      return false;
    }
    let steps = 0;
    let leaps = 0;
    let returns = 0;
    let previous: NoteEvent | undefined = undefined;
    let priorMidi: number | undefined = undefined;
    for (let i = 0; i < notes.length; i++) {
      const note = notes[i];
      if (note.hand !== Hand.Right) {
        continue;
      }
      if (previous !== undefined) {
        const gap = note.startBeat - previous.startBeat;
        if (gap > 0.005) {
          steps++;
          if (gap <= 0.35 && Math.abs(note.midi - previous.midi) >= 12) {
            leaps++;
            if (priorMidi === note.midi) {
              returns++;
            }
          }
        }
      }
      priorMidi = previous?.midi;
      previous = note;
    }
    return steps >= 100 && leaps * 10 >= steps * 3 && returns >= 180;
  }

  static computeAndCachePlan(
    songId: string,
    bpm: number,
    notes: ReadonlyArray<NoteEvent>,
    pedalEvents: ReadonlyArray<PedalEvent>,
    mode: HandPracticeMode
  ): PlannedSongHands {
    const key = `${songId}|${mode}`;
    for (let i = 0; i < HandPlanner.planCache.length; i++) {
      if (HandPlanner.planCache[i].key === key) {
        return HandPlanner.planCache[i].plan;
      }
    }
    const plan = HandPlanner.computePlannedHands(songId, bpm, notes, pedalEvents, mode);
    HandPlanner.planCache.push({ key, plan });
    if (HandPlanner.planCache.length > MAX_PLAN_CACHE) {
      HandPlanner.planCache.shift();
    }
    return plan;
  }

  static clearCache(): void {
    HandPlanner.planCache = [];
  }

  static computePlannedHands(
    _songId: string,
    bpm: number,
    allNotes: ReadonlyArray<NoteEvent>,
    pedalEvents: ReadonlyArray<PedalEvent>,
    mode: HandPracticeMode
  ): PlannedSongHands {
    const filtered: NoteEvent[] = [];
    for (let i = 0; i < allNotes.length; i++) {
      const n = allNotes[i];
      if (mode === HandPracticeMode.Both || n.hand === (mode === HandPracticeMode.Left ? Hand.Left : Hand.Right)) {
        filtered.push(n);
      }
    }
    filtered.sort((a, b) => {
      if (a.startBeat !== b.startBeat) {
        return a.startBeat - b.startBeat;
      }
      return a.midi - b.midi;
    });

    // Collect distinct onset & release event beats.
    const beatSet = new Set<number>();
    for (let i = 0; i < filtered.length; i++) {
      beatSet.add(filtered[i].startBeat);
      beatSet.add(noteEndBeat(filtered[i]));
    }
    const sortedBeats: number[] = [];
    beatSet.forEach((b: number) => {
      sortedBeats.push(b);
    });
    sortedBeats.sort((a, b) => a - b);

    const leftPoses: HandPoseFrame[] = [];
    const rightPoses: HandPoseFrame[] = [];
    const active: NoteEvent[] = [];
    let cursor = 0;
    let lastBeat = -Infinity;

    for (let bi = 0; bi < sortedBeats.length; bi++) {
      const beat = sortedBeats[bi];
      if (beat - lastBeat <= BEAT_EPS) {
        continue;
      }
      lastBeat = beat;

      while (cursor < filtered.length && filtered[cursor].startBeat <= beat + BEAT_EPS) {
        active.push(filtered[cursor]);
        cursor++;
      }
      for (let i = active.length - 1; i >= 0; i--) {
        if (noteEndBeat(active[i]) <= beat + BEAT_EPS) {
          active.splice(i, 1);
        }
      }

      const rawLeft: NoteEvent[] = [];
      const rawRight: NoteEvent[] = [];
      for (let i = 0; i < active.length; i++) {
        if (active[i].hand === Hand.Left) {
          rawLeft.push(active[i]);
        } else {
          rawRight.push(active[i]);
        }
      }

      rawLeft.sort((a, b) => a.midi - b.midi);
      rawRight.sort((a, b) => a.midi - b.midi);

      // Zero hand overlap: enforce max polyphony and span bounds per hand.
      const resolvedLeft = HandPlanner.trimPhysicallyUnreachable(rawLeft, Hand.Left);
      const resolvedRight = HandPlanner.trimPhysicallyUnreachable(rawRight, Hand.Right);

      // Prevent simultaneous same-key ownership collision.
      if (mode === HandPracticeMode.Both && resolvedLeft.length > 0 && resolvedRight.length > 0) {
        const rightMidis = new Set<number>();
        for (let i = 0; i < resolvedRight.length; i++) {
          rightMidis.add(resolvedRight[i].midi);
        }
        const dedupedLeft: NoteEvent[] = [];
        for (let i = 0; i < resolvedLeft.length; i++) {
          const ln = resolvedLeft[i];
          if (!rightMidis.has(ln.midi)) {
            dedupedLeft.push(ln);
          } else {
            let rightStart = -Infinity;
            for (let r = 0; r < resolvedRight.length; r++) {
              if (resolvedRight[r].midi === ln.midi) {
                rightStart = resolvedRight[r].startBeat;
                break;
              }
            }
            if (ln.startBeat > rightStart) {
              dedupedLeft.push(ln);
            }
          }
        }
        HandPlanner.addPose(leftPoses, Hand.Left, dedupedLeft, beat);
      } else {
        HandPlanner.addPose(leftPoses, Hand.Left, resolvedLeft, beat);
      }
      HandPlanner.addPose(rightPoses, Hand.Right, resolvedRight, beat);
    }

    const concertFingering = HandPlanner.hasConcertFingering(allNotes);
    HandPlanner.planFingers(leftPoses, Hand.Left, -1, bpm);
    HandPlanner.planFingers(rightPoses, Hand.Right, 1, bpm);

    HandPlanner.planTransfers(leftPoses, -1, concertFingering, bpm, pedalEvents);
    HandPlanner.planTransfers(rightPoses, 1, concertFingering, bpm, pedalEvents);

    HandPlanner.smoothDepth(leftPoses, bpm);
    HandPlanner.smoothDepth(rightPoses, bpm);

    HandPlanner.relaxPedalledHolds(leftPoses, bpm, pedalEvents);
    HandPlanner.relaxPedalledHolds(rightPoses, bpm, pedalEvents);

    const assignedFinger = new Map<string, number>();
    const assignedHand = new Map<string, Hand>();
    const allRigPoses: ReadonlyArray<HandPoseFrame[]> = [leftPoses, rightPoses];
    for (let r = 0; r < allRigPoses.length; r++) {
      const rigHand = r === 0 ? Hand.Left : Hand.Right;
      const rigPoses = allRigPoses[r];
      for (let i = 0; i < rigPoses.length; i++) {
        const pose = rigPoses[i];
        for (let k = 0; k < pose.notes.length; k++) {
          const n = pose.notes[k];
          if (Math.abs(n.startBeat - pose.beat) < BEAT_EPS) {
            assignedFinger.set(n.id, n.finger);
            assignedHand.set(n.id, rigHand);
          }
        }
      }
    }

    const displayNotes: NoteEvent[] = [];
    for (let i = 0; i < allNotes.length; i++) {
      const note = allNotes[i];
      const f = assignedFinger.get(note.id) ?? note.finger;
      const h = assignedHand.get(note.id) ?? note.hand;
      if (f !== note.finger || h !== note.hand) {
        displayNotes.push(cloneNoteWithHandAndFinger(note, h, f));
      } else {
        displayNotes.push(note);
      }
    }

    const shiftResult = HandPositionShift.detect(displayNotes, mode);
    HandPlanner.annotatePoses(leftPoses, rightPoses, shiftResult.shiftedNoteIds);
    HandPlanner.annotatePoses(rightPoses, leftPoses, shiftResult.shiftedNoteIds);

    return {
      leftPoses,
      rightPoses,
      displayNotes,
      shiftedNoteIds: shiftResult.shiftedNoteIds
    };
  }

  private static trimPhysicallyUnreachable(sortedNotes: ReadonlyArray<NoteEvent>, _hand: Hand): NoteEvent[] {
    if (sortedNotes.length <= 1) {
      return sortedNotes.slice();
    }
    const kept: NoteEvent[] = [];
    for (let i = 0; i < sortedNotes.length; i++) {
      kept.push(sortedNotes[i]);
    }
    while (kept.length > MAX_HAND_POLYPHONY) {
      let oldestIdx = 0;
      for (let i = 1; i < kept.length; i++) {
        if (kept[i].startBeat < kept[oldestIdx].startBeat) {
          oldestIdx = i;
        }
      }
      kept.splice(oldestIdx, 1);
    }
    while (kept.length >= 2 && kept[kept.length - 1].midi - kept[0].midi > MAX_HAND_SPAN_SEMITONES) {
      if (kept[0].startBeat <= kept[kept.length - 1].startBeat) {
        kept.shift();
      } else {
        kept.pop();
      }
    }
    return kept;
  }

  private static addPose(
    poses: HandPoseFrame[],
    hand: Hand,
    notes: ReadonlyArray<NoteEvent>,
    beat: number
  ): void {
    if (poses.length > 0) {
      const last = poses[poses.length - 1];
      for (let i = 0; i < last.notes.length; i++) {
        const existingId = last.notes[i].id;
        let stillActive = false;
        for (let k = 0; k < notes.length; k++) {
          if (notes[k].id === existingId) {
            stillActive = true;
            break;
          }
        }
        if (!stillActive) {
          last.notes[i].release = Math.min(last.notes[i].release, beat);
        }
      }

      let allRetained = true;
      for (let k = 0; k < notes.length; k++) {
        const n = notes[k];
        let retained = false;
        for (let i = 0; i < last.notes.length; i++) {
          if (last.notes[i].id === n.id && last.notes[i].release > beat + BEAT_EPS) {
            retained = true;
            break;
          }
        }
        if (!retained) {
          allRetained = false;
          break;
        }
      }
      if (allRetained) {
        return;
      }
    }

    if (notes.length === 0) {
      return;
    }

    const planned: PlannedNote[] = [];
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      planned.push({
        id: n.id,
        midi: n.midi,
        startBeat: n.startBeat,
        durationBeats: n.durationBeats,
        velocity: n.velocity,
        hand,
        finger: n.finger >= 1 && n.finger <= 5 ? n.finger : 3,
        accidental: n.accidental,
        isCrossover: n.isCrossover,
        detuneCents: n.detuneCents,
        release: noteEndBeat(n),
        reassigned: false
      });
    }

    poses.push({
      beat,
      notes: planned,
      x: 0,
      spread: 1.0,
      blackShift: 0,
      travel: 0,
      isPedalRelaxed: false,
      isShift: false,
      isCrossHand: false
    });
  }

  private static planFingers(poses: HandPoseFrame[], hand: Hand, sign: number, _bpm: number): void {
    if (poses.length === 0) {
      return;
    }
    const pitch = MusicTheory.WHITE_KEY_PITCH;
    const table = hand === Hand.Left ? HandPlanner.LEFT_FINGERINGS : HandPlanner.RIGHT_FINGERINGS;

    let prevLayer: DpNode[] = [];
    const allLayers: DpNode[][] = [];

    for (let pi = 0; pi < poses.length; pi++) {
      const pose = poses[pi];
      const ns = pose.notes;
      const count = Math.min(5, ns.length);
      const combos = table[count];
      const candidates: FingeringCandidate[] = [];

      for (let ci = 0; ci < combos.length; ci++) {
        const fingers = combos[ci];
        let lo = -Infinity;
        let hi = Infinity;
        let hasBlackThumbOrPinky = false;
        let blackCount = 0;
        let baseCost = 0.0;

        for (let k = 0; k < count; k++) {
          const note = ns[k];
          const f = fingers[k];
          const kp = (MusicTheory.keyCenterX(note.midi) * sign) / pitch;
          const isBlack = MusicTheory.isBlackKey(note.midi);
          if (isBlack) {
            blackCount++;
            if (f === 1 || f === 5) {
              hasBlackThumbOrPinky = true;
              baseCost += f === 1 ? 1.8 : 0.9;
            }
          }
          const minR = (f === 1 && isBlack) ? -3.0 : HandPlanner.REACH_MIN[f];
          lo = Math.max(lo, kp - HandPlanner.REACH_MAX[f]);
          hi = Math.min(hi, kp - minR);
          if (note.finger === f) {
            baseCost -= 0.45;
          }
        }

        let spread = 1.0;
        if (lo > hi) {
          spread = HandPlanner.MAX_PALM_SPREAD_X;
          lo = -Infinity;
          hi = Infinity;
          for (let k = 0; k < count; k++) {
            const note = ns[k];
            const f = fingers[k];
            const kp = (MusicTheory.keyCenterX(note.midi) * sign) / pitch;
            lo = Math.max(lo, kp - HandPlanner.REACH_MAX[f] * spread);
            hi = Math.min(hi, kp - HandPlanner.REACH_MIN[f] * spread);
          }
          if (lo > hi) {
            if (combos.length > 1) {
              baseCost += 12.0;
            }
            const mid = (lo + hi) * 0.5;
            lo = mid;
            hi = mid;
          } else {
            baseCost += 1.6;
          }
        }

        const wristKeyPos = (lo + hi) * 0.5;
        const blackShift = blackCount > 0
          ? (hasBlackThumbOrPinky ? -0.45 : -0.25)
          : 0.0;

        candidates.push({
          fingers,
          x: wristKeyPos * sign * pitch,
          spread,
          blackShift,
          cost: baseCost
        });
      }

      const layer: DpNode[] = [];
      for (let ci = 0; ci < candidates.length; ci++) {
        const cand = candidates[ci];
        if (prevLayer.length === 0) {
          layer.push({ candidate: cand, totalCost: cand.cost, prevIdx: -1 });
          continue;
        }
        const prevPose = poses[pi - 1];
        const dtBeats = Math.max(0.01, pose.beat - prevPose.beat);
        let bestCost = Infinity;
        let bestPrevIdx = 0;

        for (let pIdx = 0; pIdx < prevLayer.length; pIdx++) {
          const prevNode = prevLayer[pIdx];
          const prevCand = prevNode.candidate;
          const distKeys = Math.abs(cand.x - prevCand.x) / pitch;
          let transCost = distKeys * (dtBeats < 0.35 ? 1.15 : 0.65);

          // Encourage thumb-under smoothness on stepwise scale passages.
          if (prevPose.notes.length === 1 && ns.length === 1) {
            const pNote = prevPose.notes[0];
            const cNote = ns[0];
            const dm = cNote.midi - pNote.midi;
            const dir = signInt(dm) * sign;
            const pF = prevCand.fingers[0];
            const cF = cand.fingers[0];
            if (pNote.midi === cNote.midi && pF === cF && dtBeats <= 0.35) {
              transCost += 0.35;
            }
            if (dm !== 0 && pF === cF) {
              transCost += dtBeats <= 0.5 ? 2.4 : 0.8;
            }
            if (dir !== 0 && Math.abs(dm) <= 2 && signInt(cF - pF) === -dir) {
              const thumbPass = pF === 1 || cF === 1;
              transCost += thumbPass ? 0.35 : 3.2;
            }
          }

          // Preserve held note finger identity across consecutive frames.
          for (let k = 0; k < ns.length; k++) {
            const cn = ns[k];
            for (let pk = 0; pk < prevPose.notes.length; pk++) {
              if (prevPose.notes[pk].id === cn.id && prevCand.fingers[pk] !== cand.fingers[k]) {
                transCost += 5.5;
              }
            }
          }

          const total = prevNode.totalCost + transCost + cand.cost;
          if (total < bestCost) {
            bestCost = total;
            bestPrevIdx = pIdx;
          }
        }
        layer.push({ candidate: cand, totalCost: bestCost, prevIdx: bestPrevIdx });
      }

      allLayers.push(layer);
      prevLayer = layer;
    }

    // Backtrack optimal fingering & wrist trajectory.
    let bestLastIdx = 0;
    for (let i = 1; i < prevLayer.length; i++) {
      if (prevLayer[i].totalCost < prevLayer[bestLastIdx].totalCost) {
        bestLastIdx = i;
      }
    }

    let walkIdx = bestLastIdx;
    for (let pi = poses.length - 1; pi >= 0; pi--) {
      const node = allLayers[pi][walkIdx];
      const pose = poses[pi];
      pose.x = node.candidate.x;
      pose.spread = node.candidate.spread;
      pose.blackShift = node.candidate.blackShift;
      for (let k = 0; k < pose.notes.length && k < node.candidate.fingers.length; k++) {
        pose.notes[k].finger = node.candidate.fingers[k];
      }
      walkIdx = node.prevIdx >= 0 ? node.prevIdx : 0;
    }
  }

  static planTransfers(
    poses: HandPoseFrame[],
    sign: number,
    concertFingering: boolean,
    bpm: number,
    pedalEvents: ReadonlyArray<PedalEvent>
  ): void {
    if (poses.length < 2) {
      return;
    }
    const pitch = MusicTheory.WHITE_KEY_PITCH;
    const keyPos = (note: PlannedNote): number => (MusicTheory.keyCenterX(note.midi) * sign) / pitch;

    // Leap pre-shift bias for rapid concert jumps.
    if (concertFingering) {
      for (let i = 0; i < poses.length - 1; i++) {
        const pose = poses[i];
        const next = poses[i + 1];
        if (pose.notes.length !== 1 || next.beat - pose.beat > 0.26 || next.notes.length === 0) {
          continue;
        }
        const n = pose.notes[0];
        const f = clampNum(n.finger, 1, 5);
        if (Math.abs(n.midi - next.notes[0].midi) < 7) {
          continue;
        }
        const x = (sign * pose.x) / pitch;
        const dx = (sign * next.x) / pitch - x;
        const bias = clampNum(dx * 0.32, -0.75, 0.75);
        const minR = (f === 1 && MusicTheory.isBlackKey(n.midi)) ? -3.0 : HandPlanner.REACH_MIN[f];
        const lo = keyPos(n) - HandPlanner.REACH_MAX[f];
        const hi = keyPos(n) - minR;
        pose.x = sign * pitch * clampNum(x + bias, lo, hi);
      }
    }

    let pedalIdx = 0;
    for (let i = 0; i < poses.length - 1; i++) {
      const pose = poses[i];
      const next = poses[i + 1];
      const poseBeat = pose.beat;
      const nextBeat = next.beat;
      const travelWindow = (nextBeat - poseBeat) * 0.85;

      // Same-key reattack lift.
      for (let k = 0; k < pose.notes.length; k++) {
        const n = pose.notes[k];
        let nextSameBeat = Infinity;
        for (let pkIdx = i + 1; pkIdx < poses.length; pkIdx++) {
          const pk = poses[pkIdx];
          if (pk.beat > plannedNoteEndBeat(n) + 0.5) {
            break;
          }
          if (pk.beat <= n.startBeat + BEAT_EPS) {
            continue;
          }
          for (let j = 0; j < pk.notes.length; j++) {
            const cand = pk.notes[j];
            if (cand.midi === n.midi && cand.id !== n.id && Math.abs(cand.startBeat - pk.beat) < 1e-4) {
              nextSameBeat = pk.beat;
              break;
            }
          }
          if (Number.isFinite(nextSameBeat)) {
            break;
          }
        }
        if (Number.isFinite(nextSameBeat)) {
          const stepBeats = Math.max(0.05, nextSameBeat - n.startBeat);
          const liftBeats = Math.min((0.075 * bpm) / 60.0, stepBeats * 0.38);
          n.release = Math.min(n.release, nextSameBeat - liftBeats);
        }
      }

      let maxEnd = poseBeat;
      for (let k = 0; k < pose.notes.length; k++) {
        if (pose.notes[k].release > maxEnd) {
          maxEnd = pose.notes[k].release;
        }
      }
      const gap = nextBeat - maxEnd;
      while (pedalIdx < pedalEvents.length && pedalEvents[pedalIdx].endBeat < nextBeat) {
        pedalIdx++;
      }
      if (gap > BEAT_EPS && gap <= 0.055 && pedalIdx < pedalEvents.length && pedalEvents[pedalIdx].startBeat <= maxEnd) {
        for (let k = 0; k < pose.notes.length; k++) {
          if (pose.notes[k].release >= maxEnd - BEAT_EPS) {
            pose.notes[k].release = nextBeat;
          }
        }
      }

      const dist = Math.abs(next.x - pose.x) / pitch;
      const travelSeconds = 0.095 + Math.min(0.14, dist * 0.012);
      const travel = Math.min(travelWindow, (travelSeconds * bpm) / 60.0);
      pose.travel = travel;

      const nextXAfter = next.x;
      const nextSpreadAfter = next.spread;
      const nextBlackShift = next.blackShift;
      const poseBlackShift = pose.blackShift;

      for (let k = 0; k < pose.notes.length; k++) {
        const n = pose.notes[k];
        let dest: PlannedNote | undefined = undefined;
        let keptSameId = false;
        for (let j = 0; j < next.notes.length; j++) {
          if (next.notes[j].finger === n.finger) {
            dest = next.notes[j];
          }
          if (next.notes[j].id === n.id) {
            keptSameId = true;
          }
        }
        if ((dest !== undefined && dest.midi === n.midi) || keptSameId) {
          continue;
        }
        const f = clampNum(n.finger, 1, 5);
        const reach = (keyPos(n) - (nextXAfter * sign) / pitch) / Math.max(0.5, nextSpreadAfter);
        const overflow = Math.max(HandPlanner.REACH_MIN[f] - reach, reach - HandPlanner.REACH_MAX[f]);
        const blackBackout = MusicTheory.isBlackKey(n.midi) && nextBlackShift - poseBlackShift > 0.14;
        const lift = Math.max(
          dest !== undefined ? 0.65 : 0.0,
          overflow > 0.001 ? Math.min(0.92, 0.55 + overflow * 0.25) : 0.0,
          dist > 1.2 ? 0.72 : 0.0,
          blackBackout ? 0.80 : 0.0
        );
        if (lift > 0.0) {
          const contact = (concertFingering && nextBeat - poseBeat <= 0.061)
            ? Math.min((nextBeat - poseBeat) * 0.5, bpm / 3600.0)
            : 0.0;
          n.release = Math.min(n.release, Math.max(poseBeat + contact, nextBeat - travel * lift));
        }
      }
    }
  }

  static smoothDepth(poses: HandPoseFrame[], bpm: number): void {
    for (let i = 1; i < poses.length - 1; i++) {
      const prev = poses[i - 1];
      const cur = poses[i];
      const next = poses[i + 1];
      if (cur.notes.length !== 1) {
        continue;
      }
      const n = cur.notes[0];
      const pc = n.midi % 12;
      if (n.finger === 1 || MusicTheory.isBlackKey(n.midi)) {
        continue;
      }
      if (n.finger !== 5 && (pc === 2 || pc === 7 || pc === 9)) {
        continue;
      }
      let prevHasBlack = false;
      let prevMaxRelease = prev.beat;
      for (let k = 0; k < prev.notes.length; k++) {
        if (MusicTheory.isBlackKey(prev.notes[k].midi)) {
          prevHasBlack = true;
        }
        prevMaxRelease = Math.max(prevMaxRelease, prev.notes[k].release);
      }
      let nextHasBlack = false;
      for (let k = 0; k < next.notes.length; k++) {
        if (MusicTheory.isBlackKey(next.notes[k].midi)) {
          nextHasBlack = true;
        }
      }
      if (!prevHasBlack || !nextHasBlack) {
        continue;
      }
      if (cur.beat - prevMaxRelease > (0.65 * bpm) / 60.0 || next.beat - n.release > (0.65 * bpm) / 60.0) {
        continue;
      }
      const depth = Math.max(prev.blackShift, next.blackShift);
      cur.blackShift = Math.max(n.finger === 5 ? -0.24 : -0.16, depth);
    }
  }

  /**
   * Shortens physical finger hold when sustain pedal cleanly holds the written tail,
   * allowing the hand to relax naturally ahead of leaps or long held chords.
   */
  static relaxPedalledHolds(
    poses: HandPoseFrame[],
    bpm: number,
    pedalEvents: ReadonlyArray<PedalEvent>
  ): void {
    if (pedalEvents.length === 0) {
      return;
    }
    const q = (Number.isFinite(bpm) && bpm > 0 ? bpm : 120.0) / 60.0;
    for (let i = 0; i < poses.length; i++) {
      const pose = poses[i];
      const next = i + 1 < poses.length ? poses[i + 1] : undefined;
      const notes = pose.notes;
      if (notes.length === 0) {
        continue;
      }
      let hasFreshAttack = false;
      for (let k = 0; k < notes.length; k++) {
        if (Math.abs(notes[k].startBeat - pose.beat) < BEAT_EPS) {
          hasFreshAttack = true;
          break;
        }
      }
      if (!hasFreshAttack) {
        continue;
      }
      if (next !== undefined) {
        let carriesForward = false;
        for (let nk = 0; nk < next.notes.length && !carriesForward; nk++) {
          for (let k = 0; k < notes.length; k++) {
            if (next.notes[nk].id === notes[k].id) {
              carriesForward = true;
              break;
            }
          }
        }
        if (carriesForward) {
          continue;
        }
      }

      let lastAttack = notes[0].startBeat;
      let writtenEnd = plannedNoteEndBeat(notes[0]);
      let minRelease = notes[0].release;
      let maxVel = clampNum(notes[0].velocity, 0, 1);
      for (let k = 1; k < notes.length; k++) {
        const n = notes[k];
        if (n.startBeat > lastAttack) {
          lastAttack = n.startBeat;
        }
        const e = plannedNoteEndBeat(n);
        if (e > writtenEnd) {
          writtenEnd = e;
        }
        if (n.release < minRelease) {
          minRelease = n.release;
        }
        const v = clampNum(n.velocity, 0, 1);
        if (v > maxVel) {
          maxVel = v;
        }
      }

      const availableEnd = Math.min(minRelease, next !== undefined ? next.beat : Infinity);
      const span = notes[notes.length - 1].midi - notes[0].midi;
      const leap = next !== undefined ? Math.abs(next.x - pose.x) / MusicTheory.WHITE_KEY_PITCH : 0;
      const wide = span >= 9;
      const moving = leap >= 4;

      if (next !== undefined
        && notes.length === 1
        && next.notes.length === 1
        && !moving
        && (notes[0].midi > 53 || Math.abs(next.notes[0].midi - notes[0].midi) <= 4)
        && (next.beat - writtenEnd) / q < 0.65) {
        continue;
      }

      if ((availableEnd - lastAttack) / q < (moving ? 0.7 : (wide ? 0.85 : 1.2))) {
        continue;
      }

      const dwellSec = moving
        ? clampNum(0.32 + 0.14 * maxVel + 0.12 / q, 0.38, 0.60)
        : (wide
          ? clampNum(0.36 + 0.14 * maxVel + 0.10 / q, 0.44, 0.58)
          : clampNum(0.66 + 0.16 * maxVel + 0.16 / q, 0.78, 0.96));
      const naturalRelease = Math.max(pose.beat, lastAttack + dwellSec * q);
      const barlineClearance = Math.min(0.16, 0.12 * q);
      const tailThreshold = (next !== undefined && next.beat <= writtenEnd + BEAT_EPS)
        ? writtenEnd - barlineClearance
        : writtenEnd;

      let matchedPedal: PedalEvent | undefined = undefined;
      for (let pi = 0; pi < pedalEvents.length; pi++) {
        const p = pedalEvents[pi];
        const candidate = Math.max(naturalRelease, p.startBeat + 0.04 * q);
        if (p.endBeat >= tailThreshold - BEAT_EPS
          && candidate <= availableEnd - 0.18 * q
          && candidate <= p.endBeat - 0.06 * q) {
          matchedPedal = p;
          break;
        }
      }
      if (matchedPedal === undefined) {
        continue;
      }

      const release = Math.max(naturalRelease, matchedPedal.startBeat + 0.04 * q);
      const freeSec = next !== undefined ? (next.beat - release) / q : Infinity;
      const minFreeSec = moving ? clampNum(0.24 + leap * 0.025, 0.34, 0.60) : (wide ? 0.56 : 0.65);
      if (freeSec < minFreeSec) {
        continue;
      }
      for (let k = 0; k < notes.length; k++) {
        notes[k].release = Math.min(notes[k].release, release);
      }
      pose.isPedalRelaxed = true;
      if (next !== undefined && moving) {
        const clearTarget = pose.clearBy ?? next.beat;
        pose.travel = Math.max(pose.travel, clearTarget - release);
      }
    }
  }

  private static annotatePoses(
    poses: HandPoseFrame[],
    otherPoses: ReadonlyArray<HandPoseFrame>,
    shiftedNoteIds: Set<string>
  ): void {
    let otherCursor = 0;
    for (let i = 0; i < poses.length; i++) {
      const pose = poses[i];
      let isShift = false;
      let isCrossHand = false;
      for (let k = 0; k < pose.notes.length; k++) {
        if (shiftedNoteIds.has(pose.notes[k].id)) {
          isShift = true;
        }
        if (pose.notes[k].isCrossover === true) {
          isCrossHand = true;
        }
      }

      if (!isCrossHand && otherPoses.length > 0 && pose.notes.length > 0) {
        while (otherCursor < otherPoses.length && otherPoses[otherCursor].beat + 0.5 < pose.beat) {
          otherCursor++;
        }
        for (let oi = otherCursor; oi < otherPoses.length; oi++) {
          const op = otherPoses[oi];
          if (op.beat > pose.beat + BEAT_EPS) {
            break;
          }
          if (Math.abs(op.beat - pose.beat) <= 0.12 && op.notes.length > 0) {
            const pHand = pose.notes[0].hand;
            if (pHand === Hand.Left && pose.notes[pose.notes.length - 1].midi > op.notes[0].midi) {
              isCrossHand = true;
              break;
            }
            if (pHand === Hand.Right && pose.notes[0].midi < op.notes[op.notes.length - 1].midi) {
              isCrossHand = true;
              break;
            }
          }
        }
      }

      pose.isShift = isShift;
      pose.isCrossHand = isCrossHand;
    }
  }
}
