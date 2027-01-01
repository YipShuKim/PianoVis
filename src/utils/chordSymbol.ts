import type { Hand, KeySignature, NoteEvent, PedalEvent } from '../types/piano';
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
  // Seventh shells without the fifth (non-dominant shells only match in root position
  // so an open fifth plus melodic sixth like C-G-A is not misread as Am7/C).
  ['7', [0, 4, 10]],
  ['maj7', [0, 4, 11]],
  ['m7', [0, 3, 10]],
  ['mMaj7', [0, 3, 11]],
];

const ROOT_POSITION_ONLY_SHELL_MASKS = new Set<number>();
for (const [, intervals] of CHORD_TEMPLATES.slice(21)) {
  for (let root = 0; root < 12; root++) {
    let mask = 0;
    for (const interval of intervals) mask |= 1 << ((root + interval) % 12);
    ROOT_POSITION_ONLY_SHELL_MASKS.add(mask);
  }
}

const TRANSIENT_COLOR_SUFFIXES = new Set([
  'sus2',
  'sus4',
  '7sus4',
  'add9',
  'madd9',
  '6',
  'm6',
  'aug',
  'dim',
]);

const BEAT_EPS = 1e-6;
const SHORT_PASSING_MAX_BEATS = 0.5;
const SUSTAINED_COLOR_MIN_BEATS = 0.75;
const OFFBEAT_TOLERANCE = 0.08;
const SYNCOPATED_PEDAL_MAX_LAG = 0.65;
const PEDAL_DIRECT_TOUCH_TOLERANCE = 0.025;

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

function extractChordSuffix(symbol: string): string {
  const base = symbol.split('/')[0];
  return base.replace(/^[A-G][#b]?/, '');
}

function isTransientColorSymbol(symbol: string): boolean {
  return TRANSIENT_COLOR_SUFFIXES.has(extractChordSuffix(symbol));
}

function isOffbeat(beat: number): boolean {
  return Math.abs(beat - Math.round(beat)) > OFFBEAT_TOLERANCE;
}

function normalizePedals(pedalEvents?: readonly PedalEvent[]): PedalEvent[] {
  if (!pedalEvents || pedalEvents.length === 0) return [];
  const valid = pedalEvents
    .filter((p) => Number.isFinite(p.startBeat) && Number.isFinite(p.endBeat) && p.endBeat > p.startBeat + BEAT_EPS)
    .map((p) => ({ startBeat: p.startBeat, endBeat: p.endBeat }))
    .sort((a, b) => a.startBeat - b.startBeat || a.endBeat - b.endBeat);
  if (valid.length <= 1) return valid;
  const merged: PedalEvent[] = [valid[0]];
  for (let i = 1; i < valid.length; i++) {
    const prev = merged[merged.length - 1];
    const cur = valid[i];
    if (cur.startBeat <= prev.endBeat + BEAT_EPS) {
      prev.endBeat = Math.max(prev.endBeat, cur.endBeat);
    } else {
      merged.push(cur);
    }
  }
  return merged;
}

/**
 * Match a complete voicing, including octave doublings and an unsorted bass.
 * When `bassMidiOverride` is provided (e.g. a lower held/pedaled bass in two-hand mode),
 * it participates in the pitch-class set and determines the effective sounding bass.
 */
export function detectChordSymbol(
  midis: readonly number[],
  keySignature?: KeySignature,
  bassMidiOverride?: number,
): string | null {
  const hasBassOverride = bassMidiOverride !== undefined && Number.isFinite(bassMidiOverride);
  if (midis.length + (hasBassOverride ? 1 : 0) < 3) return null;
  let mask = 0;
  let bass = Infinity;
  for (const midi of midis) {
    mask |= 1 << toPitchClass(midi);
    bass = Math.min(bass, midi);
  }
  if (hasBassOverride) {
    mask |= 1 << toPitchClass(bassMidiOverride);
    bass = Math.min(bass, bassMidiOverride);
  }
  const matches = candidates.get(mask);
  if (!matches) return null;

  const bassPc = toPitchClass(bass);
  const names = (keySignature?.sharps ?? 0) < 0 ? FLAT_PITCH_NAMES : SHARP_PITCH_NAMES;
  for (const match of matches) {
    if (match.root === bassPc) return names[bassPc] + match.suffix;
  }
  if (ROOT_POSITION_ONLY_SHELL_MASKS.has(mask)) return null;
  const { root, suffix } = matches[0];
  // A minor triad over its minor seventh is conventionally written Am/G.
  const quality = suffix === 'm7' && (root + 10) % 12 === bassPc ? 'm' : suffix;
  return `${names[root]}${quality}/${names[bassPc]}`;
}

/**
 * Formats a canonical chord symbol (ASCII `#`/`b`) for sheet music display using
 * typographic accidentals (`♯`/`♭`), keeping lookup keys and preview packs unchanged.
 */
export function formatChordSymbolDisplay(symbol: string): string {
  return symbol
    .replace(/(^[A-G]|\/[A-G])([#b])/g, (_, prefix: string, acc: string) => prefix + (acc === '#' ? '♯' : '♭'))
    .replace(/([#b])(?=\d)/g, (acc: string) => (acc === '#' ? '♯' : '♭'));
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
  /** Per-hand chord groups named with two-hand + sustain pedal true bass context. */
  byNoteId: ReadonlyMap<string, ChordSymbolGroup>;
  /** Single-hand chord groups without cross-hand bass overrides (for single-hand practice). */
  singleHandByNoteId: ReadonlyMap<string, ChordSymbolGroup>;
  /** A sustained or pedaled bass can participate in harmonies without changing its own badge. */
  combined: readonly ChordSymbolGroup[];
}

interface TrackedSoundingNote {
  note: NoteEvent;
  physicalEnd: number;
  pedalEnd: number;
  pedalEligible: boolean;
}

function makeGroup(
  notes: NoteEvent[],
  anchor: NoteEvent,
  hand: ChordSymbolGroup['hand'],
  symbol: string,
): ChordSymbolGroup {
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

function recognize(
  notes: NoteEvent[],
  anchor: NoteEvent,
  hand: ChordSymbolGroup['hand'],
  keySignature: KeySignature,
  bassMidiOverride?: number,
): ChordSymbolGroup | null {
  const hasBassOverride = bassMidiOverride !== undefined && Number.isFinite(bassMidiOverride);
  if (notes.length + (hasBassOverride ? 1 : 0) < 3) return null;
  const symbol = detectChordSymbol(notes.map((note) => note.midi), keySignature, bassMidiOverride);
  if (!symbol) return null;
  return makeGroup(notes, anchor, hand, symbol);
}

/**
 * Compute pedal-extended sounding end for each note, accounting for both direct
 * damper overlap and syncopated bass launches immediately preceding a pedal press.
 */
function computePedalEnds(
  sortedNotes: readonly NoteEvent[],
  pedals: readonly PedalEvent[],
): Map<string, number> {
  const pedalEndById = new Map<string, number>();
  if (pedals.length === 0) return pedalEndById;

  const leftNotes = sortedNotes.filter((n) => n.hand === 'left');
  let pedalCursor = 0;

  for (const note of sortedNotes) {
    const start = note.startBeat;
    const end = start + note.durationBeats;
    while (pedalCursor < pedals.length && pedals[pedalCursor].endBeat <= start + BEAT_EPS) {
      pedalCursor++;
    }

    let extendedEnd = end;
    let directlyCaptured = false;
    for (let j = pedalCursor; j < pedals.length; j++) {
      const p = pedals[j];
      if (p.startBeat > end + PEDAL_DIRECT_TOUCH_TOLERANCE) break;
      if (p.endBeat > start + BEAT_EPS) {
        extendedEnd = Math.max(extendedEnd, p.endBeat);
        directlyCaptured = true;
      }
    }

    // Legato / syncopated pedaling often lifts on the downbeat and depresses 0.25-0.63 beats
    // after a leaping low bass strike (e.g. F#2 -> C#3 -> A3). Catch the fresh bass launch
    // when no lower left-hand note intervenes before the pedal engages.
    if (!directlyCaptured && note.hand === 'left' && pedalCursor < pedals.length) {
      const nextPedal = pedals[pedalCursor];
      const prevPedalEnd = pedalCursor > 0 ? pedals[pedalCursor - 1].endBeat : -Infinity;
      const lag = nextPedal.startBeat - start;
      if (
        lag > 0 &&
        lag <= SYNCOPATED_PEDAL_MAX_LAG + BEAT_EPS &&
        prevPedalEnd <= start + 0.05 + BEAT_EPS
      ) {
        let supersededByLowerBass = false;
        for (const other of leftNotes) {
          if (other.startBeat <= start + BEAT_EPS) continue;
          if (other.startBeat > nextPedal.startBeat + BEAT_EPS) break;
          if (other.midi <= note.midi) {
            supersededByLowerBass = true;
            break;
          }
        }
        if (!supersededByLowerBass) {
          extendedEnd = Math.max(extendedEnd, nextPedal.endBeat);
        }
      }
    }

    if (extendedEnd > end + BEAT_EPS) {
      pedalEndById.set(note.id, extendedEnd);
    }
  }
  return pedalEndById;
}

/**
 * Find the lowest sounding bass MIDI (physically held or sustained by an active pedal)
 * at `beat` for two-hand harmony naming (used by the 3D hand chord badge).
 */
export function findTrueBassMidiAtBeat(
  notes: readonly NoteEvent[],
  pedalEvents: readonly PedalEvent[] | undefined,
  beat: number,
  activeMidis?: readonly number[],
): number | undefined {
  let lowest = Infinity;
  if (activeMidis) {
    for (const m of activeMidis) {
      if (m < lowest) lowest = m;
    }
  }
  const pedals = normalizePedals(pedalEvents);
  let activePedal: PedalEvent | null = null;
  let activePedalIndex = -1;
  for (let i = 0; i < pedals.length; i++) {
    const p = pedals[i];
    if (p.startBeat <= beat + BEAT_EPS && p.endBeat > beat + BEAT_EPS) {
      activePedal = p;
      activePedalIndex = i;
      break;
    }
  }
  if (!activePedal) {
    return Number.isFinite(lowest) ? lowest : undefined;
  }

  const prevPedalEnd = activePedalIndex > 0 ? pedals[activePedalIndex - 1].endBeat : -Infinity;
  const windowStart = Math.max(prevPedalEnd - 0.05, activePedal.startBeat - SYNCOPATED_PEDAL_MAX_LAG);
  let pedaledBass = Infinity;

  for (const n of notes) {
    if (n.startBeat > beat + BEAT_EPS) break;
    if (n.hand !== 'left') continue;
    const end = n.startBeat + n.durationBeats;
    if (end > beat + BEAT_EPS) {
      if (n.midi < lowest) lowest = n.midi;
      continue;
    }
    const direct = end >= activePedal.startBeat - PEDAL_DIRECT_TOUCH_TOLERANCE;
    const syncopatedLaunch =
      !direct &&
      n.startBeat >= windowStart - BEAT_EPS &&
      n.startBeat < activePedal.startBeat &&
      prevPedalEnd <= n.startBeat + 0.05 + BEAT_EPS;
    if (direct || syncopatedLaunch) {
      if (n.midi < pedaledBass) {
        pedaledBass = n.midi;
      }
    }
  }

  const combined = Math.min(lowest, pedaledBass);
  return Number.isFinite(combined) ? combined : undefined;
}

function getMinMidi(notes: readonly NoteEvent[]): number {
  let min = Infinity;
  for (const n of notes) {
    if (n.midi < min) min = n.midi;
  }
  return min;
}

function isSubstantialColorAttack(
  beat: number,
  fresh: readonly NoteEvent[],
  simultaneous: boolean,
  symbol: string,
): boolean {
  const maxDur = fresh.reduce((best, n) => Math.max(best, n.durationBeats), 0);
  const minDur = fresh.reduce((best, n) => Math.min(best, n.durationBeats), Infinity);
  const isSlash = symbol.includes('/');
  // Deliberate root-position 3+ note simultaneous chord attacks (e.g. Gsus4 block chord)
  // are preserved unless driven by fleeting < 0.45-beat passing notes.
  if (!isSlash && fresh.length >= 3 && minDur >= 0.45 - BEAT_EPS && maxDur >= 0.5 - BEAT_EPS) {
    return true;
  }
  // Authentic suspensions / color harmonies over sustained accompaniment sustain
  // meaningfully (>= 0.75 beats) in the melody / upper voice (e.g. Gsus4 -> G, Csus4 -> C).
  const rightFresh = fresh.filter((n) => n.hand === 'right');
  const melodySustained =
    rightFresh.length > 0
      ? rightFresh.some((n) => n.durationBeats >= SUSTAINED_COLOR_MIN_BEATS - BEAT_EPS)
      : maxDur >= SUSTAINED_COLOR_MIN_BEATS - BEAT_EPS;
  if (melodySustained && (!isOffbeat(beat) || fresh.length >= 3)) {
    return true;
  }
  // Two-hand simultaneous attack on a strong beat where both hands sustain meaningfully.
  if (simultaneous && !isOffbeat(beat) && minDur >= SUSTAINED_COLOR_MIN_BEATS - BEAT_EPS) {
    return true;
  }
  return false;
}

/**
 * Anchor each hand independently and keep sustained rolled chords intact so
 * short-interval arpeggios keep their unified chord symbol. Merge the two
 * timelines with sustain pedal resonance for the combined harmony layer and
 * true two-hand bass naming.
 */
export function buildChordSymbolLookup(
  notes: readonly NoteEvent[],
  keySignature: KeySignature,
  pedalEvents?: readonly PedalEvent[],
): ChordSymbolLookup {
  const byNoteId = new Map<string, ChordSymbolGroup>();
  const singleHandByNoteId = new Map<string, ChordSymbolGroup>();
  const combined: ChordSymbolGroup[] = [];
  const windowBeats = HAND_ANCHOR_WINDOW_BEATS + 1e-9;
  const sorted = [...notes].sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
  const pedals = normalizePedals(pedalEvents);
  const pedalEndById = computePedalEnds(sorted, pedals);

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

  let tracked: TrackedSoundingNote[] = [];
  let lastHarmonizedBassPc = -1;
  let lastHarmonizedBassMidi = Infinity;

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

    // Keep notes that are still physically held OR sustained under an active damper pedal.
    tracked = tracked.filter((t) => {
      if (t.physicalEnd > beat + 1e-9) return true;
      return t.pedalEligible && t.pedalEnd > beat + 1e-9;
    });

    const freshNotes = simultaneous ? first.concat(next) : first;

    // When a new left-hand bass drops strictly below released pedal-only echoes from
    // an earlier harmony inside a long pedal span, clear those stale pedal-only echoes.
    const freshLeftNotes = freshNotes.filter((n) => n.hand === 'left');
    if (freshLeftNotes.length > 0) {
      const freshLeftMin = getMinMidi(freshLeftNotes);
      let pedaledOnlyLeftMin = Infinity;
      for (const t of tracked) {
        if (t.note.hand === 'left' && t.physicalEnd <= beat + 1e-9 && t.note.midi < pedaledOnlyLeftMin) {
          pedaledOnlyLeftMin = t.note.midi;
        }
      }
      if (freshLeftMin < pedaledOnlyLeftMin) {
        tracked = tracked.filter((t) => t.physicalEnd > beat + 1e-9);
      }
    }

    const soundingContextNotes = tracked.map((t) => t.note);
    const allSoundingNotes = soundingContextNotes.concat(freshNotes);
    const trueBassMidi = getMinMidi(allSoundingNotes);
    const trueBassPc = toPitchClass(trueBassMidi);
    const bassChanged =
      trueBassMidi !== lastHarmonizedBassMidi ||
      trueBassPc !== lastHarmonizedBassPc ||
      freshLeftNotes.some((n) => n.midi <= trueBassMidi);

    let recognized = false;
    for (const attack of attacks) {
      const singleGroup = recognize(attack, attack[0], attack[0].hand, keySignature);
      if (singleGroup) {
        for (const id of singleGroup.memberIds) singleHandByNoteId.set(id, singleGroup);

        const attackMinMidi = getMinMidi(attack);
        let twoHandGroup: ChordSymbolGroup | null = singleGroup;
        if (trueBassMidi < attackMinMidi) {
          // Name the chord with the true lowest sounding bass (two-hand + pedal).
          twoHandGroup = recognize(attack, attack[0], attack[0].hand, keySignature, trueBassMidi);
          if (!twoHandGroup) {
            const fullSymbol = detectChordSymbol(
              allSoundingNotes.map((n) => n.midi),
              keySignature,
            );
            if (fullSymbol) {
              twoHandGroup = makeGroup(attack, attack[0], attack[0].hand, fullSymbol);
            }
          }
          if (
            twoHandGroup &&
            isTransientColorSymbol(twoHandGroup.symbol) &&
            !isSubstantialColorAttack(beat, freshNotes, simultaneous, twoHandGroup.symbol)
          ) {
            twoHandGroup = null;
          }
        }
        if (twoHandGroup) {
          for (const id of twoHandGroup.memberIds) byNoteId.set(id, twoHandGroup);
          recognized = true;
          lastHarmonizedBassMidi = trueBassMidi;
          lastHarmonizedBassPc = trueBassPc;
        }
      }
    }

    const hasContext = soundingContextNotes.length > 0;
    if (!recognized && (simultaneous || hasContext)) {
      const isShortSingleRightPassing =
        !simultaneous &&
        freshNotes.length === 1 &&
        freshNotes[0].hand === 'right' &&
        freshNotes[0].durationBeats <= SHORT_PASSING_MAX_BEATS + BEAT_EPS;

      // Do not flicker an already-established harmony on a single short right-hand passing tone
      // while the bass and accompaniment stay static.
      const suppressStaticMelodyFlicker =
        isShortSingleRightPassing && !bassChanged && lastHarmonizedBassPc === trueBassPc;

      if (!suppressStaticMelodyFlicker) {
        const freshMinMidi = getMinMidi(freshNotes);
        const bassOverride = trueBassMidi < freshMinMidi ? trueBassMidi : undefined;
        let joint: ChordSymbolGroup | null = null;

        // Prefer a complete fresh simultaneous attack when it establishes the true bass
        // (no lower held/pedaled bass) so earlier upper-voice sustains do not cloud it.
        // When a lower bass is already held/pedaled from earlier in the harmony, evaluate
        // the full sounding context first so pedaled fifths/thirds are not discarded.
        if (simultaneous && bassOverride === undefined && freshNotes.length >= 3) {
          const sym = detectChordSymbol(
            freshNotes.map((n) => n.midi),
            keySignature,
          );
          if (sym) {
            joint = makeGroup(freshNotes, anchor, 'both', sym);
          }
        }

        if (!joint && hasContext) {
          const combinedNotes = allSoundingNotes;
          let sym = detectChordSymbol(combinedNotes.map((n) => n.midi), keySignature);
          let memberNotes = combinedNotes;

          // If an unrelated sustained treble melody note breaks or colors a clean left-hand
          // pedaled arpeggio (e.g. G2 -> D3 -> Bb3 under a moving melody), check left + fresh.
          if (!sym || isTransientColorSymbol(sym)) {
            const leftAndFresh = soundingContextNotes
              .filter((n) => n.hand === 'left')
              .concat(freshNotes);
            if (leftAndFresh.length >= 3) {
              const cleanSym = detectChordSymbol(leftAndFresh.map((n) => n.midi), keySignature);
              if (cleanSym && (!sym || !isTransientColorSymbol(cleanSym))) {
                sym = cleanSym;
                memberNotes = leftAndFresh;
              }
            }
          }

          // Also check pure left-hand pedaled arpeggio if fresh right-hand note is a short passing tone.
          if ((!sym || isTransientColorSymbol(sym)) && freshLeftNotes.length > 0) {
            const leftOnly = soundingContextNotes
              .filter((n) => n.hand === 'left')
              .concat(freshLeftNotes);
            if (leftOnly.length >= 3) {
              const leftSym = detectChordSymbol(leftOnly.map((n) => n.midi), keySignature);
              if (leftSym && (!sym || !isTransientColorSymbol(leftSym))) {
                sym = leftSym;
                memberNotes = leftOnly;
              }
            }
          }

          if (sym) {
            const allSameHand = memberNotes.every((n) => n.hand === memberNotes[0].hand);
            const groupHand: ChordSymbolGroup['hand'] = allSameHand ? memberNotes[0].hand : 'both';
            joint = makeGroup(memberNotes, anchor, groupHand, sym);
          }
        }

        if (
          joint &&
          isTransientColorSymbol(joint.symbol) &&
          !isSubstantialColorAttack(beat, freshNotes, simultaneous, joint.symbol)
        ) {
          joint = null;
        }

        if (joint) {
          combined.push(joint);
          lastHarmonizedBassMidi = trueBassMidi;
          lastHarmonizedBassPc = trueBassPc;
        }
      }
    }

    for (const attack of attacks) {
      const isMultiNoteRight = attack[0].hand === 'right' && attack.length >= 2;
      for (const note of attack) {
        const physicalEnd = note.startBeat + note.durationBeats;
        const pedalEnd = pedalEndById.get(note.id) ?? physicalEnd;
        const pedalEligible =
          note.hand === 'left' ||
          isMultiNoteRight ||
          note.durationBeats >= SUSTAINED_COLOR_MIN_BEATS - BEAT_EPS;
        tracked.push({ note, physicalEnd, pedalEnd, pedalEligible });
      }
    }
  }

  return { byNoteId, singleHandByNoteId, combined };
}
