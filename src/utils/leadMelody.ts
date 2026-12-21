import type { Hand, KeySignature, NoteEvent, SongDefinition } from '../types/piano';

export type SolfegeSyllable = 'do' | 're' | 'mi' | 'fa' | 'sol' | 'la' | 'si';

export interface LeadMelodyNote {
  id: string;
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
  hand: Hand;
  solfegeFixed: string;
  solfegeMovable: string;
  syllableFixed: SolfegeSyllable;
  syllableMovable: SolfegeSyllable;
  degreeNumber: number;
  detuneCents?: number;
}

const SOLFEGE_SHARP_LABELS: readonly string[] = [
  'Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si',
];
const SOLFEGE_FLAT_LABELS: readonly string[] = [
  'Do', 'Re♭', 'Re', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si',
];
const SOLFEGE_SYLLABLE_SHARP: readonly SolfegeSyllable[] = [
  'do', 'do', 're', 're', 'mi', 'fa', 'fa', 'sol', 'sol', 'la', 'la', 'si',
];
const SOLFEGE_SYLLABLE_FLAT: readonly SolfegeSyllable[] = [
  'do', 're', 're', 'mi', 'mi', 'fa', 'sol', 'sol', 'la', 'la', 'si', 'si',
];
const DEGREE_NUMBERS_SHARP: readonly number[] = [
  1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6, 7,
];
const DEGREE_NUMBERS_FLAT: readonly number[] = [
  1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7, 7,
];

const TONIC_PC_MAP: Readonly<Record<string, number>> = {
  C: 0, 'B#': 0,
  'C#': 1, Db: 1, 'D♭': 1,
  D: 2,
  'D#': 3, Eb: 3, 'E♭': 3,
  E: 4, Fb: 4,
  F: 5, 'E#': 5,
  'F#': 6, Gb: 6, 'G♭': 6,
  G: 7,
  'G#': 8, Ab: 8, 'A♭': 8,
  A: 9,
  'A#': 10, Bb: 10, 'B♭': 10,
  B: 11, Cb: 11,
};

function positiveMod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function getMovableDoRootPc(keySignature: KeySignature): number {
  const raw = (keySignature?.tonic ?? 'C').trim();
  const normalized = raw.charAt(0).toUpperCase() + raw.slice(1);
  const tonicPc = TONIC_PC_MAP[normalized] ?? 0;
  // Standard la-based movable-Do for minor keys (relative major = tonic + 3 semitones)
  return keySignature?.mode === 'minor' ? positiveMod(tonicPc + 3, 12) : tonicPc;
}

/**
 * Formats a MIDI pitch into fixed-Do or movable-Do solfège label, base vocal syllable,
 * and scale degree (`1..7`).
 */
export function formatSolfegeSyllable(
  midi: number,
  keySignature: KeySignature,
  system: 'fixed' | 'movable',
): { label: string; syllable: SolfegeSyllable; degreeNumber: number } {
  const rounded = Math.round(midi);
  const preferFlats = (keySignature?.sharps ?? 0) < 0;
  const pc =
    system === 'fixed'
      ? positiveMod(rounded, 12)
      : positiveMod(rounded - getMovableDoRootPc(keySignature), 12);

  const label = preferFlats ? SOLFEGE_FLAT_LABELS[pc] : SOLFEGE_SHARP_LABELS[pc];
  const syllable = preferFlats ? SOLFEGE_SYLLABLE_FLAT[pc] : SOLFEGE_SYLLABLE_SHARP[pc];
  const degreeNumber = preferFlats ? DEGREE_NUMBERS_FLAT[pc] : DEGREE_NUMBERS_SHARP[pc];

  return { label, syllable, degreeNumber };
}

interface Onset {
  note: NoteEvent;
  right: NoteEvent[];
}

export interface HandOnsetCluster {
  hand: Hand;
  notes: NoteEvent[];
  minStart: number;
  maxStart: number;
}

const ONSET_WINDOW = 0.06;
const RELEASE_TOLERANCE = 0.04;
const ROLLED_MAX_STEP = 0.14;
const ROLLED_MAX_SPREAD = 0.32;
const ROLLED_MAX_END_DIFF = 0.35;
const ROLLED_MAX_SPAN = 14;
const ROLLED_WIDE_MAX_SPAN = 24;
const ROLLED_MIN_SHARED = 0.12;
const ROLLED_TWO_NOTE_MIN_SHARED = 0.18;
const BEAT_EPS = 1e-6;

function endBeat(note: NoteEvent): number {
  return note.startBeat + note.durationBeats;
}

/**
 * Groups sorted single-hand notes into simultaneous `<= 0.06`-beat buckets, then
 * merges consecutive buckets belonging to a sustained rolled (arpeggiated) chord
 * (`step <= 0.14`, `spread <= 0.32`, overlapping chord sustain + matching release
 * `<= 0.35`, distinct pitches, `span <= 14` or `<= 24` for 3+ note tightly released
 * wide arpeggios). Protects fast single-line runs, trills, and stepwise slurs.
 */
export function groupSameHandRolledOnsets(
  sortedHandNotes: readonly NoteEvent[],
): HandOnsetCluster[] {
  if (sortedHandNotes.length === 0) return [];

  const buckets: NoteEvent[][] = [];
  for (let i = 0; i < sortedHandNotes.length;) {
    const start = sortedHandNotes[i].startBeat;
    const bucket: NoteEvent[] = [];
    while (
      i < sortedHandNotes.length &&
      sortedHandNotes[i].startBeat - start <= ONSET_WINDOW + BEAT_EPS
    ) {
      bucket.push(sortedHandNotes[i++]);
    }
    buckets.push(bucket);
  }

  const clusters: HandOnsetCluster[] = [];
  for (let i = 0; i < buckets.length;) {
    const first = buckets[i];
    let notes = first.slice();
    const minStart = first[0].startBeat;
    let maxStart = first[first.length - 1].startBeat;
    let minMidi = Infinity;
    let maxMidi = -Infinity;
    let minEnd = Infinity;
    let maxEnd = -Infinity;
    for (const n of first) {
      if (n.midi < minMidi) minMidi = n.midi;
      if (n.midi > maxMidi) maxMidi = n.midi;
      const e = endBeat(n);
      if (e < minEnd) minEnd = e;
      if (e > maxEnd) maxEnd = e;
    }

    let j = i + 1;
    let usedInnerVoice = false;
    while (j < buckets.length) {
      const b = buckets[j];
      const bMinStart = b[0].startBeat;
      const bMaxStart = b[b.length - 1].startBeat;
      const step = bMinStart - maxStart;
      const spread = bMaxStart - minStart;
      if (step > ROLLED_MAX_STEP + BEAT_EPS || spread > ROLLED_MAX_SPREAD + BEAT_EPS) break;

      // Never merge a pitch re-articulation into a rolled chord.
      let repeatedPitch = false;
      for (const bn of b) {
        if (notes.some((gn) => gn.midi === bn.midi)) {
          repeatedPitch = true;
          break;
        }
      }
      if (repeatedPitch) break;

      let bMinMidi = Infinity;
      let bMaxMidi = -Infinity;
      let bMinEnd = Infinity;
      let bMaxEnd = -Infinity;
      for (const n of b) {
        if (n.midi < bMinMidi) bMinMidi = n.midi;
        if (n.midi > bMaxMidi) bMaxMidi = n.midi;
        const e = endBeat(n);
        if (e < bMinEnd) bMinEnd = e;
        if (e > bMaxEnd) bMaxEnd = e;
      }

      const nextMinMidi = Math.min(minMidi, bMinMidi);
      const nextMaxMidi = Math.max(maxMidi, bMaxMidi);
      const nextSpan = nextMaxMidi - nextMinMidi;
      const nextMinEnd = Math.min(minEnd, bMinEnd);
      const nextMaxEnd = Math.max(maxEnd, bMaxEnd);
      const nextCount = notes.length + b.length;
      const shared = nextMinEnd - bMaxStart;
      const endDiff = nextMaxEnd - nextMinEnd;

      const wholeSpanOk =
        nextSpan <= ROLLED_MAX_SPAN ||
        (nextCount >= 3 &&
          nextSpan <= ROLLED_WIDE_MAX_SPAN &&
          endDiff <= 0.12 + BEAT_EPS &&
          shared >= 0.2 - BEAT_EPS);
      const wholeOk =
        !usedInnerVoice &&
        wholeSpanOk &&
        shared >= ROLLED_MIN_SHARED - BEAT_EPS &&
        endDiff <= ROLLED_MAX_END_DIFF + BEAT_EPS &&
        endDiff <= shared * 0.65 + BEAT_EPS;

      // Also catch rolled inner accompaniment tones chaining off a lower sustained
      // voice beneath an already-struck shorter top melody note.
      let innerOk = false;
      if (!wholeOk && notes.length >= 2 && bMaxMidi < maxMidi) {
        const lowerAnchor = notes.filter(
          (gn) => gn.midi < maxMidi && Math.abs(endBeat(gn) - bMaxEnd) <= 0.15 + BEAT_EPS,
        );
        if (lowerAnchor.length > 0) {
          let lMinMidi = bMinMidi;
          let lMaxMidi = bMaxMidi;
          let lMinEnd = bMinEnd;
          let lMaxEnd = bMaxEnd;
          for (const ln of lowerAnchor) {
            if (ln.midi < lMinMidi) lMinMidi = ln.midi;
            if (ln.midi > lMaxMidi) lMaxMidi = ln.midi;
            const e = endBeat(ln);
            if (e < lMinEnd) lMinEnd = e;
            if (e > lMaxEnd) lMaxEnd = e;
          }
          const lShared = lMinEnd - bMaxStart;
          const lEndDiff = lMaxEnd - lMinEnd;
          if (
            lMaxMidi - lMinMidi <= ROLLED_MAX_SPAN &&
            lShared >= ROLLED_TWO_NOTE_MIN_SHARED - BEAT_EPS &&
            lEndDiff <= 0.15 + BEAT_EPS &&
            lEndDiff <= lShared * 0.65 + BEAT_EPS
          ) {
            innerOk = true;
            usedInnerVoice = true;
          }
        }
      }

      if (!wholeOk && !innerOk) break;

      notes = notes.concat(b);
      maxStart = bMaxStart;
      minMidi = nextMinMidi;
      maxMidi = nextMaxMidi;
      minEnd = nextMinEnd;
      maxEnd = nextMaxEnd;
      j++;
    }

    const hand = first[0].hand;
    if (j > i + 1 && notes.length === 2) {
      const spread = maxStart - minStart;
      const shared = minEnd - maxStart;
      const span = maxMidi - minMidi;
      // Protect 2-note 16th-note pairs and stepwise RH slurs/grace notes.
      if (
        shared < ROLLED_TWO_NOTE_MIN_SHARED - BEAT_EPS ||
        shared < 1.5 * spread - BEAT_EPS ||
        (hand === 'right' && span < 3)
      ) {
        clusters.push({
          hand,
          notes: first,
          minStart: first[0].startBeat,
          maxStart: first[first.length - 1].startBeat,
        });
        i++;
        continue;
      }
    }

    clusters.push({ hand, notes, minStart, maxStart });
    i = j;
  }

  return clusters;
}

/** Keep the top voice unless another voice has a clear accent. */
function collectOnsets(sorted: NoteEvent[], leftSolo: boolean): Onset[] {
  const rightNotes: NoteEvent[] = [];
  const leftNotes: NoteEvent[] = [];
  for (const n of sorted) {
    if (n.hand === 'right') rightNotes.push(n);
    else leftNotes.push(n);
  }

  const rightClusters = groupSameHandRolledOnsets(rightNotes);
  const leftClusters = groupSameHandRolledOnsets(leftNotes);
  const onsets: Onset[] = [];

  for (const rc of rightClusters) {
    const right = rc.notes;
    const top = right.reduce((a, b) =>
      b.midi > a.midi || (b.midi === a.midi && b.velocity > a.velocity) ? b : a,
    );
    if (right.length >= 3 && top.midi < 55) continue;
    const loudest = right.reduce((a, b) =>
      b.velocity > a.velocity || (b.velocity === a.velocity && b.midi > a.midi) ? b : a,
    );
    const note = loudest.midi >= 55 && loudest.velocity >= top.velocity + 0.12 ? loudest : top;
    onsets.push({ note, right });
  }

  let rIdx = 0;
  for (const lc of leftClusters) {
    const leftGroup = lc.notes;
    if (leftSolo) {
      const topLeft = leftGroup.reduce((a, b) =>
        b.midi > a.midi || (b.midi === a.midi && b.velocity > a.velocity) ? b : a,
      );
      onsets.push({ note: topLeft, right: [] });
      continue;
    }
    // Simultaneous or rolled LH multi-note accompaniment chords never carry the lead melody.
    if (leftGroup.length !== 1) continue;
    const left = leftGroup[0];
    if (left.midi < 48) continue;

    while (
      rIdx < rightClusters.length &&
      rightClusters[rIdx].maxStart < left.startBeat - ONSET_WINDOW - BEAT_EPS
    ) {
      rIdx++;
    }
    if (
      rIdx < rightClusters.length &&
      rightClusters[rIdx].minStart <= left.startBeat + ONSET_WINDOW + BEAT_EPS
    ) {
      continue;
    }
    onsets.push({ note: left, right: [] });
  }

  onsets.sort(
    (a, b) =>
      a.note.startBeat - b.note.startBeat ||
      (a.right.length ? 0 : 1) - (b.right.length ? 0 : 1) ||
      a.note.midi - b.note.midi,
  );
  return onsets;
}

function percentile(values: number[], fraction: number): number {
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length * fraction)];
}

/** Distinguish a single moving line from bass pulses and broken chords. */
function isMelodicLine(notes: NoteEvent[]): boolean {
  if (notes.length < 4) return false;
  let steps = 0;
  for (let i = 1; i < notes.length; i++) {
    const prev = notes[i - 1];
    const gap = notes[i].startBeat - prev.startBeat;
    if (gap <= ONSET_WINDOW || gap > prev.durationBeats + 1 + RELEASE_TOLERANCE) return false;
    const interval = Math.abs(notes[i].midi - prev.midi);
    if (interval > 0 && interval <= 2) steps++;
  }
  return steps * 3 >= notes.length - 1;
}

/** A prominent lower line can carry the tune under a repeated upper part.
 * Require it to span the piece, so a solo introduction cannot switch hands
 * for a later repeated melody. Include notes coinciding with upper chords. */
function findLeftMelody(sorted: NoteEvent[], onsets: Onset[]): NoteEvent[] | undefined {
  const upper = onsets.filter(o => o.right.length);
  let repeats = 0;
  for (let i = 1; i < upper.length; i++) {
    if (upper[i].note.midi === upper[i - 1].note.midi) repeats++;
  }
  if (upper.length < 8 || repeats < upper.length * 0.6) return;

  const left = sorted.filter(n => n.hand === 'left');
  if (left.length < upper.length / 2 || !isMelodicLine(left)) return;
  const last = left[left.length - 1];
  if (left[0].startBeat > upper[0].note.startBeat + 1 ||
      endBeat(last) < upper[upper.length - 1].note.startBeat - 1) return;
  if (percentile(left.map(n => n.velocity), 0.75) >=
      percentile(upper.map(o => o.note.velocity), 0.75) + 0.05) return left;
}

/** Measure a breath from the release of the last surviving melody note.
 * A sustained lead may have started several beats before the bass enters. */
function removeBassFills(notes: NoteEvent[]): NoteEvent[] {
  const result: NoteEvent[] = [];
  for (let i = 0; i < notes.length;) {
    if (notes[i].hand === 'right') {
      result.push(notes[i++]);
      continue;
    }
    const first = i;
    while (i < notes.length && notes[i].hand === 'left') i++;
    const before = notes[first - 1];
    const after = notes[i];
    if (before && after) {
      const rest = after.startBeat - endBeat(before);
      const ceiling = Math.min(before.midi, after.midi) - 12;
      const accent = Math.min(before.velocity, after.velocity);
      // Shorter gaps are often rapid hand alternation. Keep moving lines
      // spanning more than four attacks, accents and crossings intact.
      if (rest >= 0.5 - RELEASE_TOLERANCE && rest <= 2 + RELEASE_TOLERANCE && i - first <= 4) {
        const bassFill = notes.slice(first, i).every(n => {
          // Require an extra fifth of separation for a long bass note
          // whose sung duration would be clipped by the next attack.
          const short = n.durationBeats <= 1 ||
            (n.midi <= ceiling - 7 && after.startBeat - n.startBeat <= 1);
          return short && n.midi <= ceiling && n.velocity <= accent + 0.06;
        });
        if (bassFill) continue;
      }
    }
    for (let k = first; k < i; k++) result.push(notes[k]);
  }
  return result;
}

/** The left hand can take the upper voice over a held right-hand note. */
function masksLeft(held: NoteEvent | undefined, note: NoteEvent): boolean {
  if (!held || endBeat(held) <= note.startBeat + RELEASE_TOLERANCE) return false;
  return note.midi <= held.midi || note.velocity < held.velocity + 0.06;
}

/** A regular weak beat can sit 0.16 below the accent. Ignore sparse extra
 * dynamics, but don't treat a separate, much softer voice as a beat level. */
function metricWeakBeat(
  counts: Map<number, number>, total: number, onsets: Onset[],
): number | undefined {
  const levels = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3);
  let covered = 0;
  let low = Infinity;
  let high = -Infinity;
  for (const [level, count] of levels) {
    covered += count;
    low = Math.min(low, level);
    high = Math.max(high, level);
    const weakCount = counts.get(low)!;
    const frequent = weakCount >= total * 0.1 && counts.get(high)! >= total * 0.1;
    const metricRange = high - low >= 14 && low >= high * 0.75;
    if (covered < total * 0.85 || !frequent || !metricRange) continue;

    // A level mostly played underneath louder attacks belongs to an inner voice.
    let inner = 0;
    for (const { note, right } of onsets) {
      if (note.velocity < low / 100 + 0.12) continue;
      for (const n of right) if (Math.round(n.velocity * 100) === low) inner++;
    }
    if (inner * 2 < weakCount) return low / 100;
  }
}

/**
 * Compare each attack with the same unfiltered phrase. A run of quiet chords
 * must not become its own reference just because the lead rests for a beat.
 */
function selectByDynamics(
  onsets: Onset[], register: number, songAccent: number, weakBeat?: number,
): NoteEvent[] {
  const selected: NoteEvent[] = [];
  let start = 0;
  let end = 0;
  let held: NoteEvent | undefined;
  for (let i = 0; i < onsets.length; i++) {
    const { note, right } = onsets[i];
    const beat = note.startBeat;
    // Even a discarded chord occupies the right hand. Don't fill the gap
    // with the left-hand arpeggio underneath it.
    if (right.length) {
      if (!held || endBeat(note) > endBeat(held)) held = note;
    } else if (masksLeft(held, note)) continue;

    while (onsets[start].note.startBeat < beat - 4) start++;
    while (end < onsets.length && onsets[end].note.startBeat <= beat + 4) end++;
    const nearby = onsets.slice(start, end).map(entry => entry.note);
    const phrase = nearby.filter(n => n.hand === 'right');
    if (phrase.length < 3) {
      // During an extended rest, reject quiet repeated bass pulses, but
      // allow an independent line to pass to the left hand.
      const bassPulse = !right.length && note.midi <= register - 12 &&
        note.velocity <= songAccent - 0.06 && note.durationBeats <= 1 &&
        nearby.some(n => n !== note && n.hand === 'left' && n.midi === note.midi &&
          Math.abs(n.startBeat - beat) <= 0.75);
      if (!bassPulse) selected.push(note);
      continue;
    }

    const accent = percentile(phrase.map(n => n.velocity), 0.75);
    const prominent = phrase.filter(n => n.velocity >= accent - 0.06);
    const center = percentile(prominent.map(n => n.midi), 0.5);
    const deficit = accent - note.velocity;
    const drop = center - note.midi;
    if (!right.length) {
      // In crossed-hand passages the left hand can be the upper voice.
      const prev = onsets[i - 1]?.note;
      if (prev?.hand === 'right' && prev.midi < note.midi && beat - prev.startBeat <= 0.5) {
        selected.push(note);
        continue;
      }
      // A long arpeggio note may only get a fraction of a beat before
      // the next right-hand attack cuts it off in the monophonic line.
      const next = onsets[i + 1]?.note;
      const gap = next?.hand === 'right' ? next.startBeat - beat : Infinity;
      if (Math.min(note.durationBeats, gap) <= 1 && drop >= 10 && deficit >= 0.06) continue;
    }

    const softPad = weakBeat === undefined || note.velocity <= weakBeat - 0.06 ||
      (drop >= 5 && note.velocity < weakBeat - 0.01);
    if (right.length > 1 && note.durationBeats >= 0.75 && deficit >= 0.14 && softPad) {
      // A soft sustained pad can hide a quieter rearticulation of the melody.
      // Recover that voice only if its pitch continues on both sides.
      const continuation = right.find(n => n.durationBeats < 0.75 &&
        prominent.some(p => p.midi === n.midi && p.startBeat < beat && beat - p.startBeat <= 0.6) &&
        prominent.some(p => p.midi === n.midi && p.startBeat > beat && p.startBeat - beat <= 0.6));
      if (continuation) selected.push(continuation);
      continue;
    }

    // A full octave below the phrase needs less dynamic contrast than a fifth.
    const minDeficit = drop >= 12 ? 0.05 : 0.12;
    if (note.durationBeats <= 0.6 && drop >= 7 && deficit >= minDeficit) {
      const higher = prominent.filter(n => n.midi >= note.midi + 7 && Math.abs(n.startBeat - beat) <= 2);
      if (higher.some(n => n.startBeat < beat) && higher.some(n => n.startBeat > beat)) continue;
      // At a score boundary only one side is available. Require a larger
      // leap, a clear dynamic gap and several nearby attacks as evidence.
      const atEdge = i === 0 || i === onsets.length - 1;
      if (atEdge && drop >= 12 && deficit >= 0.12 && higher.length >= 3) continue;
    }
    selected.push(note);
  }
  return selected;
}

/** Extract one non-overlapping vocal line, retaining original note identities. */
export function extractLeadMelody(song: SongDefinition): LeadMelodyNote[] {
  if (!song.notes?.length) return [];
  const sorted = song.notes.slice().sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
  const right = sorted.filter(n => n.hand === 'right');
  const onsets = collectOnsets(sorted, !right.length);
  if (!right.length) return toLeadNotes(onsets.map(o => o.note), song.keySignature);
  const leftMelody = findLeftMelody(sorted, onsets);
  if (leftMelody) return toLeadNotes(leftMelody, song.keySignature);
  const velocities = right.map(n => n.velocity).sort((a, b) => a - b);
  // Equal-velocity scores have no evidence for separating voices by dynamics.
  const hasContrast = right.length >= 8 &&
    velocities[Math.floor(right.length * 0.9)] - velocities[Math.floor(right.length * 0.25)] >= 0.12;
  const songAccent = velocities[Math.floor(right.length * 0.80)];
  const velocityCounts = new Map<number, number>();
  for (const velocity of velocities) {
    const level = Math.round(velocity * 100);
    velocityCounts.set(level, (velocityCounts.get(level) ?? 0) + 1);
  }
  const weakBeat = hasContrast ? metricWeakBeat(velocityCounts, right.length, onsets) : undefined;
  const register = hasContrast ? percentile(right.map(n => n.midi), 0.5) : 0;
  const voices = hasContrast
    ? selectByDynamics(onsets, register, songAccent, weakBeat)
    : onsets.map(entry => entry.note);

  // Drop contiguous quiet RH instrumental interlude runs (>=2 notes, >=1.5 beats)
  // sandwiched between clearly louder RH vocal phrases on both sides.
  // Skips metric-accented scores with very few distinct velocity levels.
  const voicesAfterInterludes: NoteEvent[] = [];
  if (hasContrast && velocityCounts.size >= 5) {
    const softThreshold = songAccent - 0.14;
    let idx = 0;
    while (idx < voices.length) {
      const cur = voices[idx];
      if (cur.hand !== 'right' || cur.velocity > softThreshold) {
        voicesAfterInterludes.push(cur);
        idx++;
        continue;
      }
      // Gather contiguous soft RH run (skipping nothing)
      let endIdx = idx;
      let maxRunVel = cur.velocity;
      while (
        endIdx < voices.length &&
        voices[endIdx].hand === 'right' &&
        voices[endIdx].velocity <= softThreshold
      ) {
        if (voices[endIdx].velocity > maxRunVel) maxRunVel = voices[endIdx].velocity;
        endIdx++;
      }
      const runLen = endIdx - idx;
      const runFirst = voices[idx];
      const runLast = voices[endIdx - 1];
      const runSpan = endBeat(runLast) - runFirst.startBeat;

      // Find nearest preceding & following RH notes in `voices`
      let prevRh: NoteEvent | null = null;
      for (let p = idx - 1; p >= 0; p--) {
        if (voices[p].hand === 'right') {
          prevRh = voices[p];
          break;
        }
      }
      let nextRh: NoteEvent | null = null;
      for (let q = endIdx; q < voices.length; q++) {
        if (voices[q].hand === 'right') {
          nextRh = voices[q];
          break;
        }
      }

      const surroundingVel =
        prevRh && nextRh ? Math.min(prevRh.velocity, nextRh.velocity) : 0;
      let maxRunMidi = -Infinity;
      for (let k = idx; k < endIdx; k++) {
        if (voices[k].midi > maxRunMidi) maxRunMidi = voices[k].midi;
      }
      const surroundingMaxMidi =
        prevRh && nextRh ? Math.max(prevRh.midi, nextRh.midi) : -Infinity;
      // Require a genuine SHORT quiet interlude (<=6.5 beats, <=8 notes) tucked
      // between two immediately adjacent loud RH phrase edges — never delete
      // real classical `p` dynamic sections or running 16th-note melodies.
      const totalGap =
        prevRh && nextRh ? nextRh.startBeat - prevRh.startBeat : Infinity;
      const sandwichedByAccents =
        runLen >= 2 &&
        runLen <= 8 &&
        runSpan >= 1.5 &&
        totalGap <= 6.5 &&
        prevRh !== null &&
        nextRh !== null &&
        maxRunMidi <= surroundingMaxMidi &&
        maxRunVel <= surroundingVel - 0.14;

      // A quiet scale connecting both accents is still part of the line.
      const connectsAccents = sandwichedByAccents && prevRh && nextRh &&
        Math.abs(nextRh.midi - prevRh.midi) >= 3 &&
        [prevRh, ...voices.slice(idx, endIdx), nextRh].every((n, i, line) => {
          if (i === 0) return true;
          const step = n.midi - line[i - 1].midi;
          return Math.abs(step) <= 2 && step * (nextRh.midi - prevRh.midi) >= 0 &&
            n.startBeat - endBeat(line[i - 1]) <= 0.5;
        });
      const interlude = sandwichedByAccents && !connectsAccents;
      for (let k = idx; k < endIdx; k++) {
        const note = voices[k];
        if (interlude) {
          if (weakBeat === undefined) continue;
          // A run can mix ordinary weak beats with actual low accompaniment.
          const lowInPhrase = note.midi <= register || note.midi <= surroundingMaxMidi - 5;
          if (lowInPhrase && note.velocity <= weakBeat - 0.03) continue;

          // Check isolated bass doublings separately from the run's dynamics.
          const isolatedBass = note.durationBeats <= 1 && note.midi <= register - 7 &&
            Math.min(voices[k - 1].midi, voices[k + 1].midi) - note.midi >= 12;
          if (isolatedBass) continue;
        }
        voicesAfterInterludes.push(note);
      }
      idx = endIdx;
    }
  } else {
    voicesAfterInterludes.push(...voices);
  }

  // Only a selected voice may mask subsequent inner notes during its sustain.
  const sounding: NoteEvent[] = [];
  let active: NoteEvent | undefined;
  let held: NoteEvent | undefined;
  for (const note of voicesAfterInterludes) {
    if (note.hand === 'left') {
      if (masksLeft(held, note)) continue;
    } else {
      if (active) {
        const activeEnd = endBeat(active);
        const noteEnd = endBeat(note);
        if (activeEnd > note.startBeat + RELEASE_TOLERANCE && note.midi < active.midi - 2) {
          const shortInner = note.durationBeats <= 0.6 && note.velocity <= active.velocity + 0.06;
          const enclosedSoftInner =
            note.midi <= active.midi - 4 &&
            note.velocity <= active.velocity - 0.10 &&
            noteEnd <= activeEnd + 0.12;
          const enclosedBass = note.midi <= active.midi - 12 &&
            note.durationBeats <= 1 && note.velocity <= active.velocity &&
            noteEnd <= activeEnd + RELEASE_TOLERANCE;
          if (shortInner || enclosedSoftInner || enclosedBass) continue;
        }
      }
      active = note;
      if (!held || endBeat(note) > endBeat(held)) held = note;
    }
    sounding.push(note);
  }

  // Register and timing remain informative even without velocity contrast.
  const sustained = removeBassFills(sounding);

  // Drop isolated low accompaniment dips between two neighboring higher melody notes
  const candidates: NoteEvent[] = [];
  for (let k = 0; k < sustained.length; k++) {
    const cur = sustained[k];
    const prev = k > 0 ? sustained[k - 1] : null;
    const next = k + 1 < sustained.length ? sustained[k + 1] : null;
    if (
      prev &&
      next &&
      cur.durationBeats <= 0.5 &&
      cur.startBeat - prev.startBeat <= 0.6 &&
      next.startBeat - cur.startBeat <= 0.6 &&
      prev.midi - cur.midi >= 7 &&
      next.midi - cur.midi >= 7 &&
      Math.abs(prev.midi - next.midi) <= 5 &&
      cur.velocity <= Math.min(prev.velocity, next.velocity) - 0.06
    ) {
      continue;
    }
    candidates.push(cur);
  }

  // Filter ultra-short grace/arpeggio ornaments followed quickly by a higher or louder lead note
  const filtered: NoteEvent[] = [];
  for (let k = 0; k < candidates.length; k++) {
    const cur = candidates[k];
    const prev = candidates[k - 1];
    const next = k + 1 < candidates.length ? candidates[k + 1] : null;
    // Keep a stepwise turn in a fast line, even if its last step rises.
    const turn = prev && next && next.durationBeats >= 0.25 &&
      prev.hand === cur.hand && next.hand === cur.hand &&
      cur.startBeat - prev.startBeat <= 0.3 && prev.durationBeats < 0.14 &&
      prev.midi === next.midi && prev.midi > cur.midi && prev.midi - cur.midi <= 2 &&
      cur.velocity >= Math.max(prev.velocity, next.velocity) - 0.05;
    if (
      next && !turn &&
      cur.durationBeats < 0.14 &&
      next.startBeat - cur.startBeat < 0.16 &&
      (next.midi > cur.midi || next.velocity > cur.velocity + 0.05)
    ) {
      continue;
    }
    filtered.push(cur);
  }

  // A monophonic introduction is independent of the register and dynamics
  // of the right-hand phrase that follows it.
  const entry = right[0].startBeat - ONSET_WINDOW;
  const intro = sorted.slice(0, sorted.findIndex(n => n.startBeat >= entry));
  if (isMelodicLine(intro)) {
    return toLeadNotes(intro.concat(filtered.filter(n => n.startBeat >= entry)), song.keySignature);
  }
  return toLeadNotes(filtered, song.keySignature);
}

// Enforce strict monophonic non-overlapping durations and attach solfège metadata
function toLeadNotes(filtered: NoteEvent[], ks: KeySignature): LeadMelodyNote[] {
  const result: LeadMelodyNote[] = [];
  for (let k = 0; k < filtered.length; k++) {
    const cur = filtered[k];
    const next = k + 1 < filtered.length ? filtered[k + 1] : null;
    const rawDur = Math.max(0.05, cur.durationBeats);
    const durationBeats = next ? Math.min(rawDur, next.startBeat - cur.startBeat) : rawDur;

    const fixed = formatSolfegeSyllable(cur.midi, ks, 'fixed');
    const movable = formatSolfegeSyllable(cur.midi, ks, 'movable');

    const lead: LeadMelodyNote = {
      id: cur.id,
      midi: cur.midi,
      startBeat: cur.startBeat,
      durationBeats,
      velocity: cur.velocity,
      hand: cur.hand,
      solfegeFixed: fixed.label,
      solfegeMovable: movable.label,
      syllableFixed: fixed.syllable,
      syllableMovable: movable.syllable,
      degreeNumber: movable.degreeNumber,
    };
    if (cur.detuneCents && Number.isFinite(cur.detuneCents)) {
      lead.detuneCents = cur.detuneCents;
    }
    result.push(lead);
  }

  return result;
}
