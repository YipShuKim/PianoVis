import type { DifficultyGrade, KeySignature, NoteEvent } from '../types/piano';

type Note = Pick<NoteEvent, 'midi' | 'hand' | 'startBeat' | 'durationBeats'>;
type Signature = Pick<KeySignature, 'sharps'>;

// Anchor the window to the first attack, so a roll cannot chain into one chord.
const together = 0.04 + 1e-8;
function groupHand(notes: readonly Note[], hand: Note['hand']) {
  const groups: { beat: number; ends: Map<number, number> }[] = [];
  const sorted = notes.filter(n => n.hand === hand).sort((a, b) => a.startBeat - b.startBeat);
  for (const n of sorted) {
    let g = groups[groups.length - 1];
    if (!g || n.startBeat - g.beat > together) {
      g = { beat: n.startBeat, ends: new Map() };
      groups.push(g);
    }
    g.ends.set(n.midi, n.startBeat + n.durationBeats);
  }
  return groups;
}

// Relative minor uses the same seven pitch classes. Without a signature,
// choose the diatonic collection covering the most attacks.
function accidentalRate(notes: readonly Note[], key?: Signature) {
  const histogram = Array<number>(12).fill(0);
  for (const n of notes) histogram[n.midi % 12]++;
  const covered = (root: number) => [0, 2, 4, 5, 7, 9, 11].reduce((sum, i) => sum + histogram[(root + i) % 12], 0);
  const inside = key ? covered((key.sharps * 7 + 84) % 12) : Math.max(...histogram.map((_, i) => covered(i)));
  return (notes.length - inside) / Math.max(1, notes.length);
}

/** Rates are per second, ratios are in [0, 1], repeatRates is [left, right].
 * rate excludes repeated attacks, effective retains a quarter of their weight. */
export function analyzePianoDifficulty(notes: readonly Note[], totalBeats: number, bpm: number, keySignature?: Signature) {
  const seconds = 60 / (bpm > 0 && Number.isFinite(bpm) ? bpm : 120);
  const duration = Math.max(1, Number.isFinite(totalBeats) ? totalBeats * seconds : 0);
  const left = groupHand(notes, 'left');
  const right = groupHand(notes, 'right');
  const attacks = left.length + right.length;
  let paired = 0;
  for (let l = 0, r = 0; l < left.length && r < right.length;) {
    const diff = left[l].beat - right[r].beat;
    if (Math.abs(diff) <= together) { paired++; l++; r++; }
    else if (diff < 0) l++;
    else r++;
  }

  const events: { time: number; weight: number }[] = [];
  let repeats = 0, held = 0, quick7 = 0, quick12 = 0, shiftSpeed = 0, leaps = 0, fast = 0, rapid = 0, chordLeaps = 0;
  let longestRun = 0, octaves = 0, movingOctaves = 0, octaveSeconds = 0;
  let doubles = 0, repeatedFast = 0, chords = 0, movingChords = 0, wide = 0, shapes = 0;
  const repeatRates: number[] = [];
  for (const groups of [left, right]) {
    const positions = new Set<string>();
    const active = new Map<number, number>();
    let last = '', lastSize = 0, center = 0, previousTime = -Infinity, handRepeats = 0;
    let run = 0, octaveStart = 0, lastOctave = -Infinity;
    for (const g of groups) {
      const time = g.beat * seconds;
      const dt = time - previousTime;
      const keys = [...g.ends.keys()].sort((a, b) => a - b);
      const shape = keys.join(',');
      positions.add(shape);
      const repeated = shape === last;
      if (repeated) handRepeats++;
      const span = keys[keys.length - 1] - keys[0];
      const newCenter = keys[0] + span / 2;
      const gap = Math.abs(newCenter - center);
      if (gap >= 7 && dt <= 0.8 + 1e-8) {
        if (gap >= 15) leaps++;
        if (gap >= 12 && (keys.length > 1 || lastSize > 1)) chordLeaps++;
        shiftSpeed += Math.min(120, gap / dt);
        if (dt <= 0.36 + 1e-8) {
          quick7++;
          if (gap >= 12) quick12++;
        }
      }
      if (dt <= 0.18 + 1e-8 && repeated) repeatedFast++;
      if (dt <= 0.25 + 1e-8 && !repeated) fast++;
      if (dt <= 0.18 + 1e-8 && !repeated) rapid++;
      // Ignore legato overlap and reattacks of the same keys.
      for (const [midi, end] of active) {
        if ((end - g.beat) * seconds <= 0.08 + 1e-8 || g.ends.has(midi)) active.delete(midi);
      }
      if (active.size) held++;
      for (const [midi, end] of g.ends) active.set(midi, end);

      if (keys.length > 1) {
        chords++;
        if (lastSize > 0 && !repeated && span < 12 && keys.length === 2) doubles++;
        if (lastSize > 0 && !repeated && keys.length >= 3) movingChords += keys.length - 2;
      }
      if (span >= 12) {
        octaves++;
        if (lastSize > 0 && gap > 0) movingOctaves++;
        if (time - lastOctave > 1.2 + 1e-8) octaveStart = time;
        octaveSeconds = Math.max(octaveSeconds, time - octaveStart);
        lastOctave = time;
      }
      if (span > 12) wide++;
      run = keys.length > 1 ? 0 : dt <= 0.18 + 1e-8 && !repeated ? run + 1 : 1;
      longestRun = Math.max(longestRun, run);
      events.push({ time, weight: repeated ? 0.25 : 1 });
      previousTime = time;
      last = shape;
      lastSize = keys.length;
      center = newCenter;
    }
    shapes += positions.size;
    repeats += handRepeats;
    repeatRates.push(handRepeats / Math.max(1, groups.length - 1));
  }

  // Sliding, half-open four-second window, independent of bar boundaries.
  events.sort((a, b) => a.time - b.time);
  let peak = 0, sum = 0, start = 0;
  for (const e of events) {
    sum += e.weight;
    while (e.time - events[start].time >= 4 - 1e-8) sum -= events[start++].weight;
    peak = Math.max(peak, sum / 4);
  }
  const rate = (attacks - repeats) / duration;
  const effective = (attacks - 0.75 * repeats) / duration;
  const sync = paired / Math.max(1, attacks - paired);
  const balance = 2 * Math.min(left.length, right.length) / Math.max(1, attacks);
  const hold = held / Math.max(1, attacks);
  const chromatic = accidentalRate(notes, keySignature);
  // Each term saturates. A fast ostinato should not dominate a whole piece.
  const cap = (x: number) => Math.min(1, Math.max(0, x));
  const variety = cap(shapes / 150);
  const speed = 0.9 * cap(effective / 8) + 0.5 * cap(peak / 12) + 0.75 * cap((peak - 10) / 10)
    + 0.25 * cap((longestRun - 4) / 60) + (1.25 + 1.35 * variety) * cap(rapid / duration / 5.5) ** 2
    + cap(repeatedFast / duration / 1.5);
  // Count a leap twice if it involves both a wide relocation and a chord landing.
  const movement = 0.35 * cap(((quick7 + quick12) / 3 + shiftSpeed / 100) / duration / 2)
    + 1.5 * cap((quick12 / duration - 0.75) / 2)
    + 2.4 * variety * cap((chordLeaps + leaps) / duration / 1.3) ** 2;
  const coordination = 1.7 * balance * (1 - sync) + 2.15 * (0.3 + 0.7 * variety) * cap(hold / 0.25) ** 2;
  const texture = 0.85 * cap(chords / duration / 3) + 1.2 * cap((movingOctaves + wide) / duration) ** 2
    + 0.8 * cap(movingChords / duration / 1.5) + 0.35 * cap(octaveSeconds / 40) ** 2
    + 2 * cap((doubles / duration - 1) / 4) * cap(doubles / 200);
  const reading = 0.45 * variety + 0.35 * cap(chromatic / 0.08);
  const stamina = 1.4 * cap((duration - 60) / 150) * cap(effective / 3);
  // Short, diatonic pieces with no fast passages need less coordination practice.
  const ease = 2.2 * cap(1 - fast / duration / 0.25) * cap(1 - chromatic / 0.02)
    * cap((7.5 - peak) / 2.5) * cap((180 - duration) / 80) * cap((0.2 - hold) / 0.1) * cap(1 - octaveSeconds / 40);
  const score = 0.8 + speed + movement + coordination + texture + reading + stamina - ease;
  // Calibrated lower bounds for grades 2–10. Reserve 10 for sustained extremes.
  const thresholds = [1.5, 2.7, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5, 10];
  const grade = (1 + thresholds.filter(min => score >= min).length) as DifficultyGrade;
  return { grade, score, speed, movement, coordination, texture, reading, stamina, ease,
    duration, attacks, repeatRates, rate, effective, peak, sync, balance, hold,
    quick7, quick12, shiftSpeed, leaps, fast, rapid, chordLeaps, longestRun, octaves, movingOctaves, octaveSeconds,
    doubles, repeatedFast, chords, movingChords, wide, shapes, chromatic };
}

export function estimatePianoDifficulty(notes: readonly Note[], totalBeats: number, bpm: number, keySignature?: Signature): DifficultyGrade {
  return analyzePianoDifficulty(notes, totalBeats, bpm, keySignature).grade;
}
