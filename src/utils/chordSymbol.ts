import type { Hand, KeySignature, NoteEvent } from '../types/piano';
import { HAND_ANCHOR_WINDOW_BEATS } from './handReach';
import { groupSameHandRolledOnsets } from './leadMelody';
import { getSongMidiBounds } from './musicTheory';

const SHARP_PITCH_NAMES = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const;

const FLAT_PITCH_NAMES = [
  'C',
  'Db',
  'D',
  'Eb',
  'E',
  'F',
  'Gb',
  'G',
  'Ab',
  'A',
  'Bb',
  'B',
] as const;

// In ambiguous inversions prefer sevenths over sixths. Root position always wins
// (e.g. C-E-G-A = C6, A-C-E-G = Am7). Never infer missing thirds or roots.
const CHORD_TEMPLATES: [string, number[]][] = [
  ['', [0, 4, 7]],
  ['m', [0, 3, 7]],
  ['dim', [0, 3, 6]],
  ['aug', [0, 4, 8]],
  ['sus4', [0, 5, 7]],
  ['sus2', [0, 2, 7]],
  ['7', [0, 4, 7, 10]],
  ['maj7', [0, 4, 7, 11]],
  ['m7', [0, 3, 7, 10]],
  ['m7b5', [0, 3, 6, 10]],
  ['dim7', [0, 3, 6, 9]],
  ['mMaj7', [0, 3, 7, 11]],
  ['7sus4', [0, 5, 7, 10]],
  ['6', [0, 4, 7, 9]],
  ['m6', [0, 3, 7, 9]],
  ['add9', [0, 2, 4, 7]],
  ['madd9', [0, 2, 3, 7]],
  ['9', [0, 2, 4, 7, 10]],
  ['maj9', [0, 2, 4, 7, 11]],
  ['m9', [0, 2, 3, 7, 10]],
  // Seventh shells without the fifth
  ['7', [0, 4, 10]],
  ['maj7', [0, 4, 11]],
  ['m7', [0, 3, 10]],
  ['mMaj7', [0, 3, 11]],
];

// Every key is an exact mask with at least three distinct pitch classes.
const candidates = new Map<number, { root: number; suffix: string }[]>();
for (const [suffix, intervals] of CHORD_TEMPLATES) {
  for (let root = 0; root < 12; root++) {
    let mask = 0;
    for (const interval of intervals) mask |= 1 << ((root + interval) % 12);
    const list = candidates.get(mask) ?? [];
    list.push({ root, suffix });
    candidates.set(mask, list);
  }
}

function toPitchClass(midi: number): number {
  return ((midi % 12) + 12) % 12;
}

/** Match a complete voicing, including octave doublings and an unsorted bass. */
export function detectChordSymbol(
  midis: readonly number[],
  keySignature?: KeySignature,
): string | null {
  if (midis.length < 3) return null;
  let mask = 0;
  let bass = Infinity;
  for (const midi of midis) {
    mask |= 1 << toPitchClass(midi);
    bass = Math.min(bass, midi);
  }
  const matches = candidates.get(mask);
  if (!matches) return null;

  const bassPc = toPitchClass(bass);
  const names = (keySignature?.sharps ?? 0) < 0 ? FLAT_PITCH_NAMES : SHARP_PITCH_NAMES;
  for (const match of matches) {
    if (match.root === bassPc) return names[bassPc] + match.suffix;
  }
  const { root, suffix } = matches[0];
  // A minor triad over its minor seventh is conventionally written Am/G.
  const quality = suffix === 'm7' && (root + 10) % 12 === bassPc ? 'm' : suffix;
  return `${names[root]}${quality}/${names[bassPc]}`;
}

export interface ChordSymbolGroup {
  hand: Hand | 'both';
  startBeat: number;
  anchorId: string;
  memberIds: ReadonlySet<string>;
  symbol: string;
  centerX: number;
  width: number;
}

export interface ChordSymbolLookup {
  byNoteId: ReadonlyMap<string, ChordSymbolGroup>;
  // A sustained bass can participate in several harmonies without changing its own badge.
  combined: readonly ChordSymbolGroup[];
}

function recognize(
  notes: NoteEvent[],
  anchor: NoteEvent,
  hand: ChordSymbolGroup['hand'],
  keySignature: KeySignature,
): ChordSymbolGroup | null {
  if (notes.length < 3) return null;
  const symbol = detectChordSymbol(notes.map((note) => note.midi), keySignature);
  if (!symbol) return null;
  const { centerX, width } = getSongMidiBounds(notes);
  return {
    hand,
    startBeat: anchor.startBeat,
    anchorId: anchor.id,
    memberIds: new Set(notes.map((note) => note.id)),
    symbol,
    centerX,
    width,
  };
}

/** Anchor each hand independently and keep sustained rolled chords intact so
 * short-interval arpeggios keep their unified chord symbol. Merge the two
 * timelines only for the combined harmony layer. */
export function buildChordSymbolLookup(
  notes: readonly NoteEvent[],
  keySignature: KeySignature,
): ChordSymbolLookup {
  const byNoteId = new Map<string, ChordSymbolGroup>();
  const combined: ChordSymbolGroup[] = [];
  const windowBeats = HAND_ANCHOR_WINDOW_BEATS + 1e-9;
  const sorted = [...notes].sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
  const leftNotes: NoteEvent[] = [];
  const rightNotes: NoteEvent[] = [];
  for (const note of sorted) {
    if (note.hand === 'left') leftNotes.push(note);
    else rightNotes.push(note);
  }
  const onsets = [
    ...groupSameHandRolledOnsets(leftNotes),
    ...groupSameHandRolledOnsets(rightNotes),
  ]
    .sort((a, b) => a.minStart - b.minStart || (a.hand === 'left' ? 0 : 1) - (b.hand === 'left' ? 0 : 1))
    .map((cluster) => cluster.notes);

  let held: NoteEvent[] = [];
  for (let i = 0; i < onsets.length; i++) {
    const first = onsets[i];
    const anchor = first[0];
    const beat = anchor.startBeat;
    const firstMaxStart = first[first.length - 1].startBeat;
    const next = onsets[i + 1];
    const nextMaxStart = next ? next[next.length - 1].startBeat : Infinity;
    const eitherRolled =
      firstMaxStart > beat + windowBeats ||
      (next !== undefined && nextMaxStart > next[0].startBeat + windowBeats);
    const simultaneous = Boolean(
      next &&
        (nextMaxStart <= beat + windowBeats ||
          (eitherRolled &&
            next[0].hand !== anchor.hand &&
            next[0].startBeat <= firstMaxStart + windowBeats &&
            nextMaxStart <= beat + 0.32 + 1e-9)),
    );
    const attacks = simultaneous ? [first, next] : [first];
    if (simultaneous) i++;
    held = held.filter((n) => n.startBeat + n.durationBeats > beat + 1e-9);

    let recognized = false;
    for (const attack of attacks) {
      const group = recognize(attack, attack[0], attack[0].hand, keySignature);
      if (group) {
        for (const id of group.memberIds) byNoteId.set(id, group);
        recognized = true;
      }
    }
    if (!recognized && (simultaneous || held.some((n) => n.hand !== anchor.hand))) {
      // Prefer a complete simultaneous attack over incidental earlier sustains.
      const fresh = simultaneous ? first.concat(next) : first;
      let joint = simultaneous ? recognize(fresh, anchor, 'both', keySignature) : null;
      if (!joint && held.length > 0) {
        joint = recognize(held.concat(fresh), anchor, 'both', keySignature);
      }
      if (joint) combined.push(joint);
    }
    for (const attack of attacks) held.push(...attack);
  }
  return { byNoteId, combined };
}
