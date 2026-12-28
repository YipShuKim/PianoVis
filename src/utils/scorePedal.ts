import type { NoteEvent, PedalEvent, TimeSignature } from '../types/piano';
import { getBeatsPerMeasure } from './musicTheory';

const EPS = 1e-6;
const MIN_HOLD_BEATS = 0.35;
const BASS_OVERLAP_SEC = 0.2;
const LIFT = 0.04; // quarter-note beats on either side of a change

/** A shared endpoint denotes a pedal change. Only overlapping holds form a union. */
export function separatePedalChanges(events: readonly PedalEvent[]): PedalEvent[] {
  const holds: PedalEvent[] = [];
  for (const { startBeat, endBeat } of [...events].sort((a, b) => a.startBeat - b.startBeat)) {
    if (!(endBeat > startBeat + EPS)) continue;
    const prev = holds[holds.length - 1];
    if (prev && startBeat < prev.endBeat - EPS) {
      prev.endBeat = Math.max(prev.endBeat, endBeat);
    } else {
      holds.push({ startBeat, endBeat });
    }
  }
  // Leave room for key-ups exactly on the boundary. Equal-time automation coalesces.
  for (let i = 1; i < holds.length; i++) {
    const prev = holds[i - 1], next = holds[i];
    if (next.startBeat - prev.endBeat > EPS) continue;
    prev.endBeat -= Math.min(LIFT, (prev.endBeat - prev.startBeat) / 4);
    next.startBeat += Math.min(LIFT, (next.endBeat - next.startBeat) / 4);
  }
  return holds;
}

// An isolated short fragment can be omitted. A run of them must not erase
// an entire written hold or a bar of pedal from the middle of a longer hold.
function retainFastPedals(
  fragments: PedalEvent[], hold: PedalEvent, bar: number, bpm: number, result: PedalEvent[],
): void {
  const first = fragments[0].startBeat, last = fragments[fragments.length - 1].endBeat;
  const entireHold = first === hold.startBeat && last === hold.endBeat;
  if (!entireHold && last - first + EPS < bar - 2 * LIFT) return;

  // Group nearby lifts only if the next one still damps the first clash in time.
  for (let i = 0; i < fragments.length;) {
    const { startBeat, endBeat: firstLift } = fragments[i++];
    let endBeat = firstLift;
    while (i < fragments.length && (fragments[i].endBeat - firstLift) * 60 / bpm < BASS_OVERLAP_SEC) {
      endBeat = fragments[i++].endBeat;
    }
    if (endBeat > startBeat + EPS) result.push({ startBeat, endBeat });
  }
}

/** Resolve library performance markings once, before playback or native export. */
export function resolveScorePedals(
  notes: readonly NoteEvent[], events: readonly PedalEvent[], meter: TimeSignature, bpm: number,
): PedalEvent[] {
  const holds = separatePedalChanges(events);
  if (!holds.length) return holds;
  const bar = getBeatsPerMeasure(meter);
  // Identify repeating accompaniment patterns on the original markings, before
  // the small lifts above can make adjacent, hand-played events look regular.
  const isTemplate = (p: PedalEvent) => {
    const length = p.endBeat - p.startBeat;
    const offset = (p.startBeat - events[0].startBeat) * 8;
    if (Math.abs(offset - Math.round(offset)) > EPS) return false;
    const unit = length < bar / 4 ? bar / 4 : length < bar / 2 ? bar / 2 : bar;
    const gap = unit - length;
    return gap >= 0.04 - EPS && gap <= 0.15 + EPS;
  };
  const regular = events.length >= 4 && events.filter(isTemplate).length >= 0.9 * events.length;

  const ordered = [...notes].sort((a, b) => a.startBeat - b.startBeat);
  const releases = ordered.filter(n => n.midi <= 53)
    .map(n => ({ midi: n.midi, beat: n.startBeat + n.durationBeats }))
    .sort((a, b) => a.beat - b.beat);
  const result: PedalEvent[] = [];
  let onset = 0, off = 0;
  for (const hold of holds) {
    const { startBeat, endBeat } = hold;
    while (onset < ordered.length && ordered[onset].startBeat < startBeat) onset++;
    const first = onset;
    while (onset < ordered.length && ordered[onset].startBeat < endBeat) onset++;
    const template = regular && isTemplate(hold);
    const dense = onset - first >= 48;
    if (!template && !dense) {
      result.push(hold);
      continue;
    }
    const bass = new Set<number>();
    const pitches = new Set<number>();
    const classes = new Set<number>();
    let down = startBeat;
    const short: PedalEvent[] = [];
    const finish = (beat: number, last = false) => {
      const end = last ? beat : beat - LIFT;
      const keep = beat - down >= MIN_HOLD_BEATS || (last && down === startBeat);
      if (!keep) short.push({ startBeat: down, endBeat: end });
      if (keep || last) {
        if (short.length) retainFastPedals(short, hold, bar, bpm, result);
        short.length = 0;
      }
      if (keep) result.push({ startBeat: down, endBeat: end });
    };
    for (let i = first; i < onset;) {
      const beat = ordered[i].startBeat;
      while (off < releases.length && releases[off].beat <= beat + EPS) {
        const r = releases[off++];
        if (r.beat >= down) bass.add(r.midi);
      }
      // Assess an entire chord together. Re-strikes clear the old strings, and
      // adjacent notes played together are not a reason to lift the pedal.
      let next = i;
      while (next < onset && ordered[next].startBeat <= beat + EPS) bass.delete(ordered[next++].midi);
      let clash = false;
      for (let j = i; j < next && !clash; j++) {
        const midi = ordered[j].midi;
        clash = midi <= 53 && (bass.has(midi - 2) || bass.has(midi - 1)
          || bass.has(midi + 1) || bass.has(midi + 2));
      }
      // Some imports have one continuous pedal across multiple changes of harmony.
      // A repeated chord, even a very long one, does not need an artificial lift.
      const crowded = dense && classes.size >= 6 && pitches.size >= 12 && beat - down >= 1;
      if (beat >= down && (crowded || (clash && (endBeat - beat) * 60 / bpm >= BASS_OVERLAP_SEC))) {
        finish(beat);
        down = beat + LIFT;
        bass.clear();
        pitches.clear();
        classes.clear();
      }
      for (; i < next; i++) {
        pitches.add(ordered[i].midi);
        classes.add(ordered[i].midi % 12);
      }
    }
    finish(endBeat, true);
  }
  return result;
}
