import { Hand, KeySignature, NoteEvent } from '../model/PianoModels';

interface AttackGroup {
  beat: number;
  ends: Map<number, number>;
}

interface DensityEvent {
  time: number;
  weight: number;
}

/**
 * 1:1 port of iOS `PianoDifficultyEstimator.swift` / web `pianoDifficulty.ts`.
 */
export class PianoDifficultyEstimator {
  private static readonly TOGETHER: number = 0.04 + 1e-8;
  private static readonly THRESHOLDS: ReadonlyArray<number> = [1.5, 2.7, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5, 10.0];

  private static groupHand(notes: ReadonlyArray<NoteEvent>, hand: Hand): AttackGroup[] {
    const filtered: NoteEvent[] = [];
    for (let i = 0; i < notes.length; i++) {
      if (notes[i].hand === hand) {
        filtered.push(notes[i]);
      }
    }
    filtered.sort((a, b) => a.startBeat - b.startBeat);

    const groups: AttackGroup[] = [];
    for (let i = 0; i < filtered.length; i++) {
      const note = filtered[i];
      if (groups.length === 0 || note.startBeat - groups[groups.length - 1].beat > PianoDifficultyEstimator.TOGETHER) {
        groups.push({ beat: note.startBeat, ends: new Map<number, number>() });
      }
      groups[groups.length - 1].ends.set(note.midi, note.startBeat + note.durationBeats);
    }
    return groups;
  }

  private static accidentalRate(notes: ReadonlyArray<NoteEvent>, key?: KeySignature): number {
    const histogram: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < notes.length; i++) {
      const pc = ((notes[i].midi % 12) + 12) % 12;
      histogram[pc]++;
    }
    const degrees: ReadonlyArray<number> = [0, 2, 4, 5, 7, 9, 11];
    const covered = (root: number): number => {
      let total = 0;
      for (let i = 0; i < degrees.length; i++) {
        total += histogram[(root + degrees[i]) % 12];
      }
      return total;
    };

    let inside = 0;
    if (key !== undefined) {
      inside = covered((key.sharps * 7 + 84) % 12);
    } else {
      for (let root = 0; root < 12; root++) {
        const c = covered(root);
        if (c > inside) {
          inside = c;
        }
      }
    }
    return (notes.length - inside) / Math.max(1, notes.length);
  }

  private static keysEqual(a: ReadonlyArray<number>, b: ReadonlyArray<number>): boolean {
    if (a.length !== b.length) {
      return false;
    }
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) {
        return false;
      }
    }
    return true;
  }

  private static cap(x: number): number {
    return Math.min(1.0, Math.max(0.0, x));
  }

  private static squared(x: number): number {
    return x * x;
  }

  static estimate(
    notes: ReadonlyArray<NoteEvent>,
    totalBeats: number,
    bpm: number,
    keySignature?: KeySignature
  ): number {
    const safeBpm = bpm > 0 && Number.isFinite(bpm) ? bpm : 120.0;
    const seconds = 60.0 / safeBpm;
    const duration = Math.max(1.0, Number.isFinite(totalBeats) ? totalBeats * seconds : 0.0);
    const left = PianoDifficultyEstimator.groupHand(notes, Hand.Left);
    const right = PianoDifficultyEstimator.groupHand(notes, Hand.Right);
    const attacks = left.length + right.length;

    let paired = 0.0;
    let l = 0;
    let r = 0;
    while (l < left.length && r < right.length) {
      const diff = left[l].beat - right[r].beat;
      if (Math.abs(diff) <= PianoDifficultyEstimator.TOGETHER) {
        paired += 1.0;
        l++;
        r++;
      } else if (diff < 0) {
        l++;
      } else {
        r++;
      }
    }

    const events: DensityEvent[] = [];
    let repeats = 0.0;
    let held = 0.0;
    let quick7 = 0.0;
    let quick12 = 0.0;
    let shiftSpeed = 0.0;
    let leaps = 0.0;
    let chordLeaps = 0.0;
    let fast = 0.0;
    let rapid = 0.0;
    let repeatedFast = 0.0;
    let longestRun = 0.0;
    let movingOctaves = 0.0;
    let octaveSeconds = 0.0;
    let doubles = 0.0;
    let chords = 0.0;
    let movingChords = 0.0;
    let wide = 0.0;
    let shapes = 0.0;

    const handGroups: ReadonlyArray<AttackGroup[]> = [left, right];
    for (let h = 0; h < handGroups.length; h++) {
      const groups = handGroups[h];
      const positions = new Set<string>();
      const active = new Map<number, number>();
      let last: number[] = [];
      let center = 0.0;
      let previousTime = -Infinity;
      let run = 0.0;
      let octaveStart = 0.0;
      let lastOctave = -Infinity;

      for (let gi = 0; gi < groups.length; gi++) {
        const g = groups[gi];
        const time = g.beat * seconds;
        const dt = time - previousTime;
        const keys: number[] = [];
        g.ends.forEach((_endVal: number, midiKey: number) => {
          keys.push(midiKey);
        });
        keys.sort((a, b) => a - b);
        positions.add(keys.join(','));

        const repeated = PianoDifficultyEstimator.keysEqual(keys, last);
        if (repeated) {
          repeats += 1.0;
        }
        const span = keys[keys.length - 1] - keys[0];
        const newCenter = keys[0] + span / 2.0;
        const gap = Math.abs(newCenter - center);

        if (gap >= 7 && dt <= 0.8 + 1e-8) {
          if (gap >= 15) {
            leaps += 1.0;
          }
          if (gap >= 12 && (keys.length > 1 || last.length > 1)) {
            chordLeaps += 1.0;
          }
          shiftSpeed += Math.min(120.0, gap / dt);
          if (dt <= 0.36 + 1e-8) {
            quick7 += 1.0;
            if (gap >= 12) {
              quick12 += 1.0;
            }
          }
        }
        if (dt <= 0.18 + 1e-8 && repeated) {
          repeatedFast += 1.0;
        }
        if (dt <= 0.25 + 1e-8 && !repeated) {
          fast += 1.0;
        }
        if (dt <= 0.18 + 1e-8 && !repeated) {
          rapid += 1.0;
        }

        const toRemove: number[] = [];
        active.forEach((endBeat: number, midiKey: number) => {
          if ((endBeat - g.beat) * seconds <= 0.08 + 1e-8 || g.ends.has(midiKey)) {
            toRemove.push(midiKey);
          }
        });
        for (let k = 0; k < toRemove.length; k++) {
          active.delete(toRemove[k]);
        }
        if (active.size > 0) {
          held += 1.0;
        }
        g.ends.forEach((endBeat: number, midiKey: number) => {
          active.set(midiKey, endBeat);
        });

        if (keys.length > 1) {
          chords += 1.0;
          if (last.length > 0 && !repeated && span < 12 && keys.length === 2) {
            doubles += 1.0;
          }
          if (last.length > 0 && !repeated && keys.length >= 3) {
            movingChords += keys.length - 2;
          }
        }
        if (span >= 12) {
          if (last.length > 0 && gap > 0) {
            movingOctaves += 1.0;
          }
          if (time - lastOctave > 1.2 + 1e-8) {
            octaveStart = time;
          }
          octaveSeconds = Math.max(octaveSeconds, time - octaveStart);
          lastOctave = time;
        }
        if (span > 12) {
          wide += 1.0;
        }
        run = keys.length > 1 ? 0.0 : (dt <= 0.18 + 1e-8 && !repeated ? run + 1.0 : 1.0);
        longestRun = Math.max(longestRun, run);
        events.push({ time, weight: repeated ? 0.25 : 1.0 });
        previousTime = time;
        last = keys;
        center = newCenter;
      }
      shapes += positions.size;
    }

    events.sort((a, b) => a.time - b.time);
    let peak = 0.0;
    let sum = 0.0;
    let start = 0;
    for (let i = 0; i < events.length; i++) {
      const event = events[i];
      sum += event.weight;
      while (event.time - events[start].time >= 4.0 - 1e-8) {
        sum -= events[start].weight;
        start++;
      }
      peak = Math.max(peak, sum / 4.0);
    }

    const effective = (attacks - 0.75 * repeats) / duration;
    const sync = paired / Math.max(1.0, attacks - paired);
    const balance = (2.0 * Math.min(left.length, right.length)) / Math.max(1.0, attacks);
    const hold = held / Math.max(1.0, attacks);
    const chromatic = PianoDifficultyEstimator.accidentalRate(notes, keySignature);
    const cap = PianoDifficultyEstimator.cap;
    const sq = PianoDifficultyEstimator.squared;

    const variety = cap(shapes / 150.0);
    const speed = 0.9 * cap(effective / 8.0)
      + 0.5 * cap(peak / 12.0)
      + 0.75 * cap((peak - 10.0) / 10.0)
      + 0.25 * cap((longestRun - 4.0) / 60.0)
      + (1.25 + 1.35 * variety) * sq(cap(rapid / duration / 5.5))
      + cap(repeatedFast / duration / 1.5);
    const movement = 0.35 * cap(((quick7 + quick12) / 3.0 + shiftSpeed / 100.0) / duration / 2.0)
      + 1.5 * cap((quick12 / duration - 0.75) / 2.0)
      + 2.4 * variety * sq(cap((chordLeaps + leaps) / duration / 1.3));
    const coordination = 1.7 * balance * (1.0 - sync) + 2.15 * (0.3 + 0.7 * variety) * sq(cap(hold / 0.25));
    const texture = 0.85 * cap(chords / duration / 3.0)
      + 1.2 * sq(cap((movingOctaves + wide) / duration))
      + 0.8 * cap(movingChords / duration / 1.5)
      + 0.35 * sq(cap(octaveSeconds / 40.0))
      + 2.0 * cap((doubles / duration - 1.0) / 4.0) * cap(doubles / 200.0);
    const reading = 0.45 * variety + 0.35 * cap(chromatic / 0.08);
    const stamina = 1.4 * cap((duration - 60.0) / 150.0) * cap(effective / 3.0);
    const ease = 2.2 * cap(1.0 - fast / duration / 0.25)
      * cap(1.0 - chromatic / 0.02)
      * cap((7.5 - peak) / 2.5)
      * cap((180.0 - duration) / 80.0)
      * cap((0.2 - hold) / 0.1)
      * cap(1.0 - octaveSeconds / 40.0);
    const score = 0.8 + speed + movement + coordination + texture + reading + stamina - ease;

    let grade = 1;
    for (let i = 0; i < PianoDifficultyEstimator.THRESHOLDS.length; i++) {
      if (score >= PianoDifficultyEstimator.THRESHOLDS[i]) {
        grade++;
      }
    }
    return grade;
  }
}
