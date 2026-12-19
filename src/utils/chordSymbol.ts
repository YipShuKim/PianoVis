import type { KeySignature } from '../types/piano';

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

interface ChordTemplate {
  suffix: string;
  intervals: readonly number[];
  priority: number;
}

const CHORD_TEMPLATES: readonly ChordTemplate[] = [
  // Triads & suspended chords
  { suffix: '', intervals: [0, 4, 7], priority: 100 },
  { suffix: 'm', intervals: [0, 3, 7], priority: 98 },
  { suffix: 'dim', intervals: [0, 3, 6], priority: 82 },
  { suffix: 'aug', intervals: [0, 4, 8], priority: 80 },
  { suffix: 'sus4', intervals: [0, 5, 7], priority: 78 },
  { suffix: 'sus2', intervals: [0, 2, 7], priority: 76 },
  // Seventh, sixth & add9 chords
  { suffix: '7', intervals: [0, 4, 7, 10], priority: 96 },
  { suffix: 'maj7', intervals: [0, 4, 7, 11], priority: 95 },
  { suffix: 'm7', intervals: [0, 3, 7, 10], priority: 94 },
  { suffix: 'm7b5', intervals: [0, 3, 6, 10], priority: 88 },
  { suffix: 'dim7', intervals: [0, 3, 6, 9], priority: 86 },
  { suffix: 'add9', intervals: [0, 2, 4, 7], priority: 85 },
  { suffix: '6', intervals: [0, 4, 7, 9], priority: 84 },
  { suffix: 'm6', intervals: [0, 3, 7, 9], priority: 83 },
];

function toPitchClass(midi: number): number {
  return ((midi % 12) + 12) % 12;
}

function buildMask(root: number, intervals: readonly number[]): number {
  let mask = 0;
  for (let i = 0; i < intervals.length; i++) {
    mask |= 1 << ((root + intervals[i]) % 12);
  }
  return mask;
}

/**
 * Detects a concise standard chord symbol (including slash inversions such as
 * `C/G` or `G/B`) from a chord's MIDI pitches. Returns `null` when fewer than
 * 3 distinct pitch classes are present or no standard template matches.
 */
export function detectChordSymbol(
  midis: readonly number[],
  keySignature: KeySignature,
): string | null {
  if (midis.length < 3) return null;

  let inputMask = 0;
  let uniqueCount = 0;
  let bassMidi = Infinity;

  for (let i = 0; i < midis.length; i++) {
    const m = midis[i];
    if (m < bassMidi) bassMidi = m;
    const bit = 1 << toPitchClass(m);
    if ((inputMask & bit) === 0) {
      inputMask |= bit;
      uniqueCount++;
    }
  }

  if (uniqueCount < 3) return null;

  const bassPc = toPitchClass(bassMidi);
  const names = keySignature.sharps < 0 ? FLAT_PITCH_NAMES : SHARP_PITCH_NAMES;

  let bestScore = -1;
  let bestRoot = -1;
  let bestSuffix = '';

  for (let i = 0; i < CHORD_TEMPLATES.length; i++) {
    const tmpl = CHORD_TEMPLATES[i];
    if (tmpl.intervals.length !== uniqueCount) continue;

    for (let root = 0; root < 12; root++) {
      if (buildMask(root, tmpl.intervals) !== inputMask) continue;
      // Strongly prefer root position over inversions, and complete triads over sus/6th aliases.
      const score = tmpl.priority + (root === bassPc ? 30 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestRoot = root;
        bestSuffix = tmpl.suffix;
      }
    }
  }

  if (bestRoot < 0) return null;

  const rootName = names[bestRoot];
  if (bassPc !== bestRoot) {
    return `${rootName}${bestSuffix}/${names[bassPc]}`;
  }
  return `${rootName}${bestSuffix}`;
}
