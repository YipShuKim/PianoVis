import { MusicTheory } from '../model/MusicTheory';
import {
  Hand,
  KeySignature,
  noteEndBeat,
  NoteEvent,
  SolfegeSystem,
  SongDefinition,
  VocalSolfegeMode
} from '../model/PianoModels';

export interface LeadMelodyNote {
  id: string;
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
  hand: Hand;
  solfegeFixed: string;
  solfegeMovable: string;
  syllableFixed: string;
  syllableMovable: string;
  degreeNumber: number;
  detuneCents?: number;
}

export interface SolfegeRibbonSegment {
  id: string;
  startBeat: number;
  endBeat: number;
  notes: LeadMelodyNote[];
}

export function leadNoteEndBeat(note: LeadMelodyNote): number {
  return note.startBeat + note.durationBeats;
}

export function leadNoteDisplayLabel(note: LeadMelodyNote, system: SolfegeSystem): string {
  return system === SolfegeSystem.Movable ? note.solfegeMovable : note.solfegeFixed;
}

export function leadNoteVocalSyllable(note: LeadMelodyNote, mode: VocalSolfegeMode): string {
  return mode === VocalSolfegeMode.Movable ? note.syllableMovable : note.syllableFixed;
}

interface HandOnsetCluster {
  hand: Hand;
  notes: NoteEvent[];
  minStart: number;
  maxStart: number;
}

interface MelodyOnset {
  note: NoteEvent;
  right: NoteEvent[];
}

interface VelocityCountPair {
  level: number;
  count: number;
}

export class LeadMelodyExtractor {
  private static readonly ONSET_WINDOW: number = 0.06;
  private static readonly RELEASE_TOLERANCE: number = 0.04;
  private static readonly ROLLED_MAX_STEP: number = 0.14;
  private static readonly ROLLED_MAX_SPREAD: number = 0.32;
  private static readonly ROLLED_MAX_END_DIFF: number = 0.35;
  private static readonly ROLLED_MAX_SPAN: number = 14;
  private static readonly ROLLED_WIDE_MAX_SPAN: number = 24;
  private static readonly ROLLED_MIN_SHARED: number = 0.12;
  private static readonly ROLLED_TWO_NOTE_MIN_SHARED: number = 0.18;
  private static readonly BEAT_EPS: number = 1e-6;

  static extractFromSong(song: SongDefinition): LeadMelodyNote[] {
    return LeadMelodyExtractor.extract(song.score.notes, song.meta.keySignature);
  }

  static buildRibbonSegments(notes: ReadonlyArray<LeadMelodyNote>, gapThresholdBeats: number = 1.5): SolfegeRibbonSegment[] {
    if (notes.length === 0) {
      return [];
    }
    const segments: SolfegeRibbonSegment[] = [];
    let current: LeadMelodyNote[] = [notes[0]];
    let segIndex = 1;
    for (let i = 1; i < notes.length; i++) {
      const prev = notes[i - 1];
      const cur = notes[i];
      const gap = cur.startBeat - leadNoteEndBeat(prev);
      if (gap > gapThresholdBeats || current.length >= 16) {
        segments.push({
          id: `seg-${segIndex++}`,
          startBeat: current[0].startBeat,
          endBeat: leadNoteEndBeat(current[current.length - 1]),
          notes: current
        });
        current = [cur];
      } else {
        current.push(cur);
      }
    }
    segments.push({
      id: `seg-${segIndex}`,
      startBeat: current[0].startBeat,
      endBeat: leadNoteEndBeat(current[current.length - 1]),
      notes: current
    });
    return segments;
  }

  static extract(notes: ReadonlyArray<NoteEvent>, keySignature: KeySignature): LeadMelodyNote[] {
    if (notes.length === 0) {
      return [];
    }

    const sorted = notes.slice().sort((a, b) => {
      if (a.startBeat !== b.startBeat) {
        return a.startBeat - b.startBeat;
      }
      return a.midi - b.midi;
    });

    const rightNotes: NoteEvent[] = [];
    for (let i = 0; i < sorted.length; i++) {
      if (sorted[i].hand === Hand.Right) {
        rightNotes.push(sorted[i]);
      }
    }

    const onsets = LeadMelodyExtractor.collectOnsets(sorted, rightNotes.length === 0);
    if (rightNotes.length === 0) {
      const rawList = onsets.map((o: MelodyOnset): NoteEvent => o.note);
      return LeadMelodyExtractor.toLeadNotes(rawList, keySignature);
    }

    const leftMelody = LeadMelodyExtractor.findLeftMelody(sorted, onsets);
    if (leftMelody !== undefined) {
      return LeadMelodyExtractor.toLeadNotes(leftMelody, keySignature);
    }

    const velocities = rightNotes.map((n: NoteEvent): number => n.velocity).sort((a, b) => a - b);
    const hasContrast = rightNotes.length >= 8
      && (velocities[Math.floor(rightNotes.length * 0.90)]
        - velocities[Math.floor(rightNotes.length * 0.25)] >= 0.12);
    const songAccent = velocities[Math.floor(rightNotes.length * 0.80)];

    const velocityCounts = new Map<number, number>();
    for (let i = 0; i < velocities.length; i++) {
      const level = Math.round(velocities[i] * 100.0);
      velocityCounts.set(level, (velocityCounts.get(level) ?? 0) + 1);
    }

    const weakBeat = hasContrast
      ? LeadMelodyExtractor.metricWeakBeat(velocityCounts, rightNotes.length, onsets)
      : undefined;
    const register = hasContrast
      ? LeadMelodyExtractor.percentile(rightNotes.map((n: NoteEvent): number => n.midi), 0.5)
      : 0.0;

    const voices = hasContrast
      ? LeadMelodyExtractor.selectByDynamics(onsets, register, songAccent, weakBeat)
      : onsets.map((o: MelodyOnset): NoteEvent => o.note);

    const voicesAfterInterludes = LeadMelodyExtractor.filterQuietInterludes(
      voices,
      hasContrast,
      velocityCounts.size,
      songAccent,
      register,
      weakBeat
    );

    const sounding: NoteEvent[] = [];
    let activeRight: NoteEvent | undefined = undefined;
    let heldRight: NoteEvent | undefined = undefined;

    for (let i = 0; i < voicesAfterInterludes.length; i++) {
      const note = voicesAfterInterludes[i];
      if (note.hand === Hand.Left) {
        if (LeadMelodyExtractor.masksLeft(heldRight, note)) {
          continue;
        }
      } else {
        if (activeRight !== undefined) {
          const activeEnd = noteEndBeat(activeRight);
          const noteEnd = noteEndBeat(note);
          if (activeEnd > note.startBeat + LeadMelodyExtractor.RELEASE_TOLERANCE && note.midi < activeRight.midi - 2) {
            const shortInner = note.durationBeats <= 0.6 && note.velocity <= activeRight.velocity + 0.06;
            const enclosedSoftInner = note.midi <= activeRight.midi - 4
              && note.velocity <= activeRight.velocity - 0.10
              && noteEnd <= activeEnd + 0.12;
            const enclosedBass = note.midi <= activeRight.midi - 12
              && note.durationBeats <= 1.0
              && note.velocity <= activeRight.velocity
              && noteEnd <= activeEnd + LeadMelodyExtractor.RELEASE_TOLERANCE;
            if (shortInner || enclosedSoftInner || enclosedBass) {
              continue;
            }
          }
        }
        activeRight = note;
        if (heldRight === undefined || noteEndBeat(note) > noteEndBeat(heldRight)) {
          heldRight = note;
        }
      }
      sounding.push(note);
    }

    const sustained = LeadMelodyExtractor.removeBassFills(sounding);

    const candidates: NoteEvent[] = [];
    for (let i = 0; i < sustained.length; i++) {
      const cur = sustained[i];
      if (i > 0 && i + 1 < sustained.length) {
        const prev = sustained[i - 1];
        const next = sustained[i + 1];
        if (cur.durationBeats <= 0.5
          && cur.startBeat - prev.startBeat <= 0.6
          && next.startBeat - cur.startBeat <= 0.6
          && prev.midi - cur.midi >= 7
          && next.midi - cur.midi >= 7
          && Math.abs(prev.midi - next.midi) <= 5
          && cur.velocity <= Math.min(prev.velocity, next.velocity) - 0.06) {
          continue;
        }
      }
      candidates.push(cur);
    }

    const filtered: NoteEvent[] = [];
    for (let i = 0; i < candidates.length; i++) {
      const cur = candidates[i];
      const prev = i > 0 ? candidates[i - 1] : undefined;
      const next = i + 1 < candidates.length ? candidates[i + 1] : undefined;

      let isTurn = false;
      if (prev !== undefined && next !== undefined) {
        isTurn = next.durationBeats >= 0.25
          && prev.hand === cur.hand
          && next.hand === cur.hand
          && cur.startBeat - prev.startBeat <= 0.3
          && prev.durationBeats < 0.14
          && prev.midi === next.midi
          && prev.midi > cur.midi
          && prev.midi - cur.midi <= 2
          && cur.velocity >= Math.max(prev.velocity, next.velocity) - 0.05;
      }

      if (next !== undefined
        && !isTurn
        && cur.durationBeats < 0.14
        && next.startBeat - cur.startBeat < 0.16
        && (next.midi > cur.midi || next.velocity > cur.velocity + 0.05)) {
        continue;
      }
      filtered.push(cur);
    }

    const entryBeat = rightNotes[0].startBeat - LeadMelodyExtractor.ONSET_WINDOW;
    let entryIdx = -1;
    for (let i = 0; i < sorted.length; i++) {
      if (sorted[i].startBeat >= entryBeat) {
        entryIdx = i;
        break;
      }
    }
    if (entryIdx > 0) {
      const intro = sorted.slice(0, entryIdx);
      if (LeadMelodyExtractor.isMelodicLine(intro)) {
        const combined = intro.slice();
        for (let i = 0; i < filtered.length; i++) {
          if (filtered[i].startBeat >= entryBeat) {
            combined.push(filtered[i]);
          }
        }
        return LeadMelodyExtractor.toLeadNotes(combined, keySignature);
      }
    }

    return LeadMelodyExtractor.toLeadNotes(filtered, keySignature);
  }

  private static toLeadNotes(notes: ReadonlyArray<NoteEvent>, keySignature: KeySignature): LeadMelodyNote[] {
    const out: LeadMelodyNote[] = [];
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      const fixed = MusicTheory.solfegeDetails(n.midi, keySignature, SolfegeSystem.Fixed);
      const movable = MusicTheory.solfegeDetails(n.midi, keySignature, SolfegeSystem.Movable);
      out.push({
        id: n.id,
        midi: n.midi,
        startBeat: n.startBeat,
        durationBeats: n.durationBeats,
        velocity: n.velocity,
        hand: n.hand,
        solfegeFixed: fixed.label,
        solfegeMovable: movable.label,
        syllableFixed: fixed.syllable,
        syllableMovable: movable.syllable,
        degreeNumber: fixed.degreeNumber,
        detuneCents: n.detuneCents
      });
    }
    return out;
  }

  private static groupSameHandRolledOnsets(sortedHandNotes: ReadonlyArray<NoteEvent>): HandOnsetCluster[] {
    if (sortedHandNotes.length === 0) {
      return [];
    }
    const buckets: NoteEvent[][] = [];
    let idx = 0;
    while (idx < sortedHandNotes.length) {
      const start = sortedHandNotes[idx].startBeat;
      const bucket: NoteEvent[] = [];
      while (idx < sortedHandNotes.length
        && sortedHandNotes[idx].startBeat - start <= LeadMelodyExtractor.ONSET_WINDOW + LeadMelodyExtractor.BEAT_EPS) {
        bucket.push(sortedHandNotes[idx]);
        idx++;
      }
      buckets.push(bucket);
    }

    const clusters: HandOnsetCluster[] = [];
    let bIdx = 0;
    while (bIdx < buckets.length) {
      const first = buckets[bIdx];
      const notes = first.slice();
      const minStart = first[0].startBeat;
      let maxStart = first[first.length - 1].startBeat;
      let minMidi = Number.MAX_SAFE_INTEGER;
      let maxMidi = Number.MIN_SAFE_INTEGER;
      let minEnd = Infinity;
      let maxEnd = -Infinity;
      for (let i = 0; i < first.length; i++) {
        const n = first[i];
        minMidi = Math.min(minMidi, n.midi);
        maxMidi = Math.max(maxMidi, n.midi);
        minEnd = Math.min(minEnd, noteEndBeat(n));
        maxEnd = Math.max(maxEnd, noteEndBeat(n));
      }

      let nextIdx = bIdx + 1;
      let usedInnerVoice = false;
      while (nextIdx < buckets.length) {
        const candidate = buckets[nextIdx];
        const bMinStart = candidate[0].startBeat;
        const bMaxStart = candidate[candidate.length - 1].startBeat;
        const step = bMinStart - maxStart;
        const spread = bMaxStart - minStart;
        if (step > LeadMelodyExtractor.ROLLED_MAX_STEP + LeadMelodyExtractor.BEAT_EPS
          || spread > LeadMelodyExtractor.ROLLED_MAX_SPREAD + LeadMelodyExtractor.BEAT_EPS) {
          break;
        }

        let repeated = false;
        for (let ci = 0; ci < candidate.length && !repeated; ci++) {
          for (let ni = 0; ni < notes.length; ni++) {
            if (notes[ni].midi === candidate[ci].midi) {
              repeated = true;
              break;
            }
          }
        }
        if (repeated) {
          break;
        }

        let bMinMidi = Number.MAX_SAFE_INTEGER;
        let bMaxMidi = Number.MIN_SAFE_INTEGER;
        let bMinEnd = Infinity;
        let bMaxEnd = -Infinity;
        for (let i = 0; i < candidate.length; i++) {
          const n = candidate[i];
          bMinMidi = Math.min(bMinMidi, n.midi);
          bMaxMidi = Math.max(bMaxMidi, n.midi);
          bMinEnd = Math.min(bMinEnd, noteEndBeat(n));
          bMaxEnd = Math.max(bMaxEnd, noteEndBeat(n));
        }

        const nextMinMidi = Math.min(minMidi, bMinMidi);
        const nextMaxMidi = Math.max(maxMidi, bMaxMidi);
        const nextSpan = nextMaxMidi - nextMinMidi;
        const nextMinEnd = Math.min(minEnd, bMinEnd);
        const nextMaxEnd = Math.max(maxEnd, bMaxEnd);
        const nextCount = notes.length + candidate.length;
        const shared = nextMinEnd - bMaxStart;
        const endDiff = nextMaxEnd - nextMinEnd;

        const wholeSpanOk = nextSpan <= LeadMelodyExtractor.ROLLED_MAX_SPAN
          || (nextCount >= 3
            && nextSpan <= LeadMelodyExtractor.ROLLED_WIDE_MAX_SPAN
            && endDiff <= 0.12 + LeadMelodyExtractor.BEAT_EPS
            && shared >= 0.20 - LeadMelodyExtractor.BEAT_EPS);

        const wholeOk = !usedInnerVoice
          && wholeSpanOk
          && shared >= LeadMelodyExtractor.ROLLED_MIN_SHARED - LeadMelodyExtractor.BEAT_EPS
          && endDiff <= LeadMelodyExtractor.ROLLED_MAX_END_DIFF + LeadMelodyExtractor.BEAT_EPS
          && endDiff <= shared * 0.65 + LeadMelodyExtractor.BEAT_EPS;

        let innerOk = false;
        if (!wholeOk && notes.length >= 2 && bMaxMidi < maxMidi) {
          const lowerAnchor: NoteEvent[] = [];
          for (let i = 0; i < notes.length; i++) {
            const an = notes[i];
            if (an.midi < maxMidi && Math.abs(noteEndBeat(an) - bMaxEnd) <= 0.15 + LeadMelodyExtractor.BEAT_EPS) {
              lowerAnchor.push(an);
            }
          }
          if (lowerAnchor.length > 0) {
            let lMinMidi = bMinMidi;
            let lMaxMidi = bMaxMidi;
            let lMinEnd = bMinEnd;
            let lMaxEnd = bMaxEnd;
            for (let i = 0; i < lowerAnchor.length; i++) {
              const an = lowerAnchor[i];
              lMinMidi = Math.min(lMinMidi, an.midi);
              lMaxMidi = Math.max(lMaxMidi, an.midi);
              lMinEnd = Math.min(lMinEnd, noteEndBeat(an));
              lMaxEnd = Math.max(lMaxEnd, noteEndBeat(an));
            }
            const lShared = lMinEnd - bMaxStart;
            const lEndDiff = lMaxEnd - lMinEnd;
            if (lMaxMidi - lMinMidi <= LeadMelodyExtractor.ROLLED_MAX_SPAN
              && lShared >= LeadMelodyExtractor.ROLLED_TWO_NOTE_MIN_SHARED - LeadMelodyExtractor.BEAT_EPS
              && lEndDiff <= 0.15 + LeadMelodyExtractor.BEAT_EPS
              && lEndDiff <= lShared * 0.65 + LeadMelodyExtractor.BEAT_EPS) {
              innerOk = true;
              usedInnerVoice = true;
            }
          }
        }

        if (!wholeOk && !innerOk) {
          break;
        }

        for (let i = 0; i < candidate.length; i++) {
          notes.push(candidate[i]);
        }
        maxStart = bMaxStart;
        minMidi = nextMinMidi;
        maxMidi = nextMaxMidi;
        minEnd = nextMinEnd;
        maxEnd = nextMaxEnd;
        nextIdx++;
      }

      const hand = first[0].hand;
      if (nextIdx > bIdx + 1 && notes.length === 2) {
        const spread = maxStart - minStart;
        const shared = minEnd - maxStart;
        const span = maxMidi - minMidi;
        if (shared < LeadMelodyExtractor.ROLLED_TWO_NOTE_MIN_SHARED - LeadMelodyExtractor.BEAT_EPS
          || shared < 1.5 * spread - LeadMelodyExtractor.BEAT_EPS
          || (hand === Hand.Right && span < 3)) {
          clusters.push({
            hand,
            notes: first,
            minStart: first[0].startBeat,
            maxStart: first[first.length - 1].startBeat
          });
          bIdx++;
          continue;
        }
      }

      clusters.push({ hand, notes, minStart, maxStart });
      bIdx = nextIdx;
    }
    return clusters;
  }

  private static collectOnsets(sorted: ReadonlyArray<NoteEvent>, leftSolo: boolean): MelodyOnset[] {
    const rightNotes: NoteEvent[] = [];
    const leftNotes: NoteEvent[] = [];
    for (let i = 0; i < sorted.length; i++) {
      if (sorted[i].hand === Hand.Right) {
        rightNotes.push(sorted[i]);
      } else {
        leftNotes.push(sorted[i]);
      }
    }

    const rightClusters = LeadMelodyExtractor.groupSameHandRolledOnsets(rightNotes);
    const leftClusters = LeadMelodyExtractor.groupSameHandRolledOnsets(leftNotes);
    const onsets: MelodyOnset[] = [];

    for (let i = 0; i < rightClusters.length; i++) {
      const group = rightClusters[i].notes;
      let top = group[0];
      let loudest = group[0];
      for (let k = 1; k < group.length; k++) {
        const g = group[k];
        if (g.midi > top.midi || (g.midi === top.midi && g.velocity > top.velocity)) {
          top = g;
        }
        if (g.velocity > loudest.velocity || (g.velocity === loudest.velocity && g.midi > loudest.midi)) {
          loudest = g;
        }
      }
      if (group.length >= 3 && top.midi < 55) {
        continue;
      }
      const chosen = (loudest.midi >= 55 && loudest.velocity >= top.velocity + 0.12) ? loudest : top;
      onsets.push({ note: chosen, right: group });
    }

    let rightIdx = 0;
    for (let i = 0; i < leftClusters.length; i++) {
      const leftGroup = leftClusters[i].notes;
      if (leftSolo) {
        let topLeft = leftGroup[0];
        for (let k = 1; k < leftGroup.length; k++) {
          const g = leftGroup[k];
          if (g.midi > topLeft.midi || (g.midi === topLeft.midi && g.velocity > topLeft.velocity)) {
            topLeft = g;
          }
        }
        onsets.push({ note: topLeft, right: [] });
        continue;
      }
      if (leftGroup.length !== 1) {
        continue;
      }
      const leftNote = leftGroup[0];
      if (leftNote.midi < 48) {
        continue;
      }
      while (rightIdx < rightClusters.length
        && rightClusters[rightIdx].maxStart < leftNote.startBeat - LeadMelodyExtractor.ONSET_WINDOW - LeadMelodyExtractor.BEAT_EPS) {
        rightIdx++;
      }
      if (rightIdx < rightClusters.length
        && rightClusters[rightIdx].minStart <= leftNote.startBeat + LeadMelodyExtractor.ONSET_WINDOW + LeadMelodyExtractor.BEAT_EPS) {
        continue;
      }
      onsets.push({ note: leftNote, right: [] });
    }

    onsets.sort((a, b) => {
      if (a.note.startBeat !== b.note.startBeat) {
        return a.note.startBeat - b.note.startBeat;
      }
      const ra = a.right.length === 0 ? 1 : 0;
      const rb = b.right.length === 0 ? 1 : 0;
      if (ra !== rb) {
        return ra - rb;
      }
      return a.note.midi - b.note.midi;
    });
    return onsets;
  }

  private static percentile(values: ReadonlyArray<number>, fraction: number): number {
    if (values.length === 0) {
      return 0;
    }
    const sorted = values.slice().sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * fraction)));
    return sorted[idx];
  }

  private static isMelodicLine(notes: ReadonlyArray<NoteEvent>): boolean {
    if (notes.length < 4) {
      return false;
    }
    let steps = 0;
    for (let i = 1; i < notes.length; i++) {
      const prev = notes[i - 1];
      const gap = notes[i].startBeat - prev.startBeat;
      if (gap <= LeadMelodyExtractor.ONSET_WINDOW
        || gap > prev.durationBeats + 1.0 + LeadMelodyExtractor.RELEASE_TOLERANCE) {
        return false;
      }
      const interval = Math.abs(notes[i].midi - prev.midi);
      if (interval > 0 && interval <= 2) {
        steps++;
      }
    }
    return steps * 3 >= notes.length - 1;
  }

  private static findLeftMelody(
    sorted: ReadonlyArray<NoteEvent>,
    onsets: ReadonlyArray<MelodyOnset>
  ): NoteEvent[] | undefined {
    const upper: MelodyOnset[] = [];
    for (let i = 0; i < onsets.length; i++) {
      if (onsets[i].right.length > 0) {
        upper.push(onsets[i]);
      }
    }
    if (upper.length < 8) {
      return undefined;
    }
    let repeats = 0;
    for (let i = 1; i < upper.length; i++) {
      if (upper[i].note.midi === upper[i - 1].note.midi) {
        repeats++;
      }
    }
    if (repeats < upper.length * 0.6) {
      return undefined;
    }

    const left: NoteEvent[] = [];
    for (let i = 0; i < sorted.length; i++) {
      if (sorted[i].hand === Hand.Left) {
        left.push(sorted[i]);
      }
    }
    if (left.length * 2 < upper.length || !LeadMelodyExtractor.isMelodicLine(left)) {
      return undefined;
    }
    const firstLeft = left[0];
    const lastLeft = left[left.length - 1];
    const firstUpper = upper[0];
    const lastUpper = upper[upper.length - 1];
    if (firstLeft.startBeat > firstUpper.note.startBeat + 1.0
      || noteEndBeat(lastLeft) < firstUpper.note.startBeat - 1.0
      || noteEndBeat(lastLeft) < lastUpper.note.startBeat - 1.0) {
      return undefined;
    }

    const leftVel = LeadMelodyExtractor.percentile(left.map((n: NoteEvent): number => n.velocity), 0.75);
    const upperVel = LeadMelodyExtractor.percentile(upper.map((o: MelodyOnset): number => o.note.velocity), 0.75);
    return leftVel >= upperVel + 0.05 ? left : undefined;
  }

  private static masksLeft(held: NoteEvent | undefined, note: NoteEvent): boolean {
    if (held === undefined) {
      return false;
    }
    if (noteEndBeat(held) <= note.startBeat + LeadMelodyExtractor.RELEASE_TOLERANCE) {
      return false;
    }
    return note.midi <= held.midi || note.velocity < held.velocity + 0.06;
  }

  private static metricWeakBeat(
    counts: Map<number, number>,
    total: number,
    onsets: ReadonlyArray<MelodyOnset>
  ): number | undefined {
    const pairs: VelocityCountPair[] = [];
    counts.forEach((count: number, level: number) => {
      pairs.push({ level, count });
    });
    pairs.sort((a, b) => b.count - a.count);

    let covered = 0;
    let low = Number.MAX_SAFE_INTEGER;
    let high = Number.MIN_SAFE_INTEGER;
    const limit = Math.min(3, pairs.length);
    for (let i = 0; i < limit; i++) {
      covered += pairs[i].count;
      low = Math.min(low, pairs[i].level);
      high = Math.max(high, pairs[i].level);
      const weakCount = counts.get(low);
      const strongCount = counts.get(high);
      if (weakCount === undefined || strongCount === undefined) {
        continue;
      }
      const frequent = weakCount >= total * 0.1 && strongCount >= total * 0.1;
      const metricRange = high - low >= 14 && low >= high * 0.75;
      if (covered < total * 0.85 || !frequent || !metricRange) {
        continue;
      }
      let inner = 0;
      for (let oi = 0; oi < onsets.length; oi++) {
        const onset = onsets[oi];
        if (onset.note.velocity < low / 100.0 + 0.12) {
          continue;
        }
        for (let r = 0; r < onset.right.length; r++) {
          if (Math.round(onset.right[r].velocity * 100.0) === low) {
            inner++;
          }
        }
      }
      if (inner * 2 < weakCount) {
        return low / 100.0;
      }
    }
    return undefined;
  }

  private static selectByDynamics(
    onsets: ReadonlyArray<MelodyOnset>,
    register: number,
    songAccent: number,
    weakBeat?: number
  ): NoteEvent[] {
    const selected: NoteEvent[] = [];
    let startIdx = 0;
    let endIdx = 0;
    let held: NoteEvent | undefined = undefined;

    for (let idx = 0; idx < onsets.length; idx++) {
      const onset = onsets[idx];
      const note = onset.note;
      const beat = note.startBeat;

      if (onset.right.length > 0) {
        if (held === undefined || noteEndBeat(note) > noteEndBeat(held)) {
          held = note;
        }
      } else if (LeadMelodyExtractor.masksLeft(held, note)) {
        continue;
      }

      while (startIdx < onsets.length && onsets[startIdx].note.startBeat < beat - 4.0) {
        startIdx++;
      }
      while (endIdx < onsets.length && onsets[endIdx].note.startBeat <= beat + 4.0) {
        endIdx++;
      }

      const nearby: NoteEvent[] = [];
      const phrase: NoteEvent[] = [];
      for (let k = startIdx; k < endIdx; k++) {
        const n = onsets[k].note;
        nearby.push(n);
        if (n.hand === Hand.Right) {
          phrase.push(n);
        }
      }

      if (phrase.length < 3) {
        let hasNearbySameBass = false;
        for (let k = 0; k < nearby.length; k++) {
          const other = nearby[k];
          if (other.id !== note.id && other.hand === Hand.Left && other.midi === note.midi && Math.abs(other.startBeat - beat) <= 0.75) {
            hasNearbySameBass = true;
            break;
          }
        }
        const bassPulse = onset.right.length === 0
          && note.midi <= register - 12.0
          && note.velocity <= songAccent - 0.06
          && note.durationBeats <= 1.0
          && hasNearbySameBass;
        if (!bassPulse) {
          selected.push(note);
        }
        continue;
      }

      const accent = LeadMelodyExtractor.percentile(phrase.map((n: NoteEvent): number => n.velocity), 0.75);
      const prominent: NoteEvent[] = [];
      for (let k = 0; k < phrase.length; k++) {
        if (phrase[k].velocity >= accent - 0.06) {
          prominent.push(phrase[k]);
        }
      }
      const center = LeadMelodyExtractor.percentile(prominent.map((n: NoteEvent): number => n.midi), 0.5);
      const deficit = accent - note.velocity;
      const drop = center - note.midi;

      if (onset.right.length === 0) {
        if (idx > 0) {
          const prev = onsets[idx - 1].note;
          if (prev.hand === Hand.Right && prev.midi < note.midi && beat - prev.startBeat <= 0.5) {
            selected.push(note);
            continue;
          }
        }
        const next = idx + 1 < onsets.length ? onsets[idx + 1].note : undefined;
        const gap = (next !== undefined && next.hand === Hand.Right) ? (next.startBeat - beat) : Infinity;
        if (Math.min(note.durationBeats, gap) <= 1.0 && drop >= 10.0 && deficit >= 0.06) {
          continue;
        }
      }

      const softPad = weakBeat !== undefined
        ? (note.velocity <= weakBeat - 0.06 || (drop >= 5.0 && note.velocity < weakBeat - 0.01))
        : true;

      if (onset.right.length > 1 && note.durationBeats >= 0.75 && deficit >= 0.14 && softPad) {
        let cont: NoteEvent | undefined = undefined;
        for (let r = 0; r < onset.right.length; r++) {
          const candidate = onset.right[r];
          if (candidate.durationBeats >= 0.75) {
            continue;
          }
          let hasBefore = false;
          let hasAfter = false;
          for (let p = 0; p < prominent.length; p++) {
            const pn = prominent[p];
            if (pn.midi === candidate.midi) {
              if (pn.startBeat < beat && beat - pn.startBeat <= 0.6) {
                hasBefore = true;
              }
              if (pn.startBeat > beat && pn.startBeat - beat <= 0.6) {
                hasAfter = true;
              }
            }
          }
          if (hasBefore && hasAfter) {
            cont = candidate;
            break;
          }
        }
        if (cont !== undefined) {
          selected.push(cont);
        }
        continue;
      }

      const minDeficit = drop >= 12.0 ? 0.05 : 0.12;
      if (note.durationBeats <= 0.6 && drop >= 7.0 && deficit >= minDeficit) {
        let higherBefore = false;
        let higherAfter = false;
        let higherCount = 0;
        for (let p = 0; p < prominent.length; p++) {
          const pn = prominent[p];
          if (pn.midi >= note.midi + 7 && Math.abs(pn.startBeat - beat) <= 2.0) {
            higherCount++;
            if (pn.startBeat < beat) {
              higherBefore = true;
            }
            if (pn.startBeat > beat) {
              higherAfter = true;
            }
          }
        }
        if (higherBefore && higherAfter) {
          continue;
        }
        const atEdge = idx === 0 || idx === onsets.length - 1;
        if (atEdge && drop >= 12.0 && deficit >= 0.12 && higherCount >= 3) {
          continue;
        }
      }

      selected.push(note);
    }

    return selected;
  }

  private static filterQuietInterludes(
    voices: ReadonlyArray<NoteEvent>,
    hasContrast: boolean,
    distinctVelocityLevels: number,
    songAccent: number,
    register: number,
    weakBeat?: number
  ): NoteEvent[] {
    if (!hasContrast || distinctVelocityLevels < 5) {
      return voices.slice();
    }

    const softThreshold = songAccent - 0.14;
    const output: NoteEvent[] = [];
    let idx = 0;
    while (idx < voices.length) {
      const cur = voices[idx];
      if (cur.hand !== Hand.Right || cur.velocity > softThreshold) {
        output.push(cur);
        idx++;
        continue;
      }

      let endIdx = idx;
      let maxRunVel = cur.velocity;
      let maxRunMidi = Number.MIN_SAFE_INTEGER;
      while (endIdx < voices.length && voices[endIdx].hand === Hand.Right && voices[endIdx].velocity <= softThreshold) {
        maxRunVel = Math.max(maxRunVel, voices[endIdx].velocity);
        maxRunMidi = Math.max(maxRunMidi, voices[endIdx].midi);
        endIdx++;
      }

      const runLen = endIdx - idx;
      const runSpan = noteEndBeat(voices[endIdx - 1]) - voices[idx].startBeat;

      let prevRh: NoteEvent | undefined = undefined;
      for (let b = idx - 1; b >= 0; b--) {
        if (voices[b].hand === Hand.Right) {
          prevRh = voices[b];
          break;
        }
      }
      let nextRh: NoteEvent | undefined = undefined;
      for (let f = endIdx; f < voices.length; f++) {
        if (voices[f].hand === Hand.Right) {
          nextRh = voices[f];
          break;
        }
      }

      let isInterlude = false;
      let surroundingMaxMidi = Number.MIN_SAFE_INTEGER;
      if (prevRh !== undefined && nextRh !== undefined) {
        const surroundingVel = Math.min(prevRh.velocity, nextRh.velocity);
        surroundingMaxMidi = Math.max(prevRh.midi, nextRh.midi);
        const totalGap = nextRh.startBeat - prevRh.startBeat;
        const sandwiched = runLen >= 2
          && runLen <= 8
          && runSpan >= 1.5
          && totalGap <= 6.5
          && maxRunMidi <= surroundingMaxMidi
          && maxRunVel <= surroundingVel - 0.14;

        if (sandwiched) {
          const direction = nextRh.midi - prevRh.midi;
          let connects = Math.abs(direction) >= 3;
          if (connects) {
            const line: NoteEvent[] = [prevRh];
            for (let k = idx; k < endIdx; k++) {
              line.push(voices[k]);
            }
            line.push(nextRh);
            for (let s = 1; s < line.length; s++) {
              const step = line[s].midi - line[s - 1].midi;
              if (Math.abs(step) > 2
                || step * direction < 0
                || line[s].startBeat - noteEndBeat(line[s - 1]) > 0.5) {
                connects = false;
                break;
              }
            }
          }
          isInterlude = !connects;
        }
      }

      for (let runIdx = idx; runIdx < endIdx; runIdx++) {
        const note = voices[runIdx];
        if (isInterlude) {
          if (weakBeat === undefined) {
            continue;
          }
          const lowInPhrase = note.midi <= register || note.midi <= surroundingMaxMidi - 5;
          if (lowInPhrase && note.velocity <= weakBeat - 0.03) {
            continue;
          }
          if (runIdx > 0 && runIdx + 1 < voices.length) {
            const isolatedBass = note.durationBeats <= 1.0
              && note.midi <= register - 7.0
              && Math.min(voices[runIdx - 1].midi, voices[runIdx + 1].midi) - note.midi >= 12;
            if (isolatedBass) {
              continue;
            }
          }
        }
        output.push(note);
      }
      idx = endIdx;
    }

    return output;
  }

  private static removeBassFills(notes: ReadonlyArray<NoteEvent>): NoteEvent[] {
    const result: NoteEvent[] = [];
    let idx = 0;
    while (idx < notes.length) {
      if (notes[idx].hand === Hand.Right) {
        result.push(notes[idx]);
        idx++;
        continue;
      }
      const first = idx;
      while (idx < notes.length && notes[idx].hand === Hand.Left) {
        idx++;
      }
      let dropped = false;
      if (first > 0 && idx < notes.length) {
        const before = notes[first - 1];
        const after = notes[idx];
        const rest = after.startBeat - noteEndBeat(before);
        const ceiling = Math.min(before.midi, after.midi) - 12;
        const accent = Math.min(before.velocity, after.velocity);
        if (rest >= 0.5 - LeadMelodyExtractor.RELEASE_TOLERANCE
          && rest <= 2.0 + LeadMelodyExtractor.RELEASE_TOLERANCE
          && idx - first <= 4) {
          let allFill = true;
          for (let k = first; k < idx; k++) {
            const item = notes[k];
            if (item.durationBeats > 1.0 || item.midi > ceiling || item.velocity > accent - 0.04) {
              allFill = false;
              break;
            }
          }
          dropped = allFill;
        }
      }
      if (!dropped) {
        for (let k = first; k < idx; k++) {
          result.push(notes[k]);
        }
      }
    }
    return result;
  }
}
