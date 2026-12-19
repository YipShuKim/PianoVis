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

/**
 * Extracts a strictly monophonic lead melody line from a piano score.
 * Rule: "Chords are never sung in harmony — if there is a lead tone, sing only the lead."
 *
 * 1. Buckets simultaneous onsets within 0.06 beats.
 * 2. When `right` has notes in the bucket: picks the highest (top-voice) lead note
 *    (skipping low `>=3`-note accompaniment clusters with `maxMidi < 55`).
 * 3. When `right` is empty: picks `left` only when no RH lead is sustaining and LH
 *    plays a single melodic note with `midi >= 48`.
 * 4. Drops ultra-short grace/arpeggio passing notes (`durationBeats < 0.14` followed
 *    within `< 0.16` beats by a higher or louder lead note).
 * 5. Enforces strict monophony (non-overlapping durations).
 */
export function extractLeadMelody(song: SongDefinition): LeadMelodyNote[] {
  const src = song.notes;
  if (!src || src.length === 0) return [];

  const sorted = src.slice().sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

  // Detect whether the right hand carries real dynamic velocity contrast so
  // equal-velocity beginner/urtext scores remain 100% untouched.
  const rhVels: number[] = [];
  for (let k = 0; k < sorted.length; k++) {
    if (sorted[k].hand === 'right') rhVels.push(sorted[k].velocity);
  }
  rhVels.sort((a, b) => a - b);
  const hasDynamicContrast =
    rhVels.length >= 8 &&
    rhVels[Math.floor(rhVels.length * 0.9)] - rhVels[Math.floor(rhVels.length * 0.25)] >= 0.12;

  const rawCandidates: Array<{ note: NoteEvent; rhCount: number }> = [];

  let i = 0;
  let lastRhEnd = -Infinity;
  let activeRhTopMidi = -Infinity;
  let activeRhTopEnd = -Infinity;
  let activeRhTopVel = -Infinity;

  while (i < sorted.length) {
    const bucketStart = sorted[i].startBeat;
    let j = i + 1;
    while (j < sorted.length && sorted[j].startBeat - bucketStart <= 0.06) {
      j++;
    }

    let rhCount = 0;
    let rhTop: NoteEvent | null = null;
    let rhLoudest: NoteEvent | null = null;
    let lhCount = 0;
    let lhSingle: NoteEvent | null = null;

    for (let k = i; k < j; k++) {
      const n = sorted[k];
      if (n.hand === 'right') {
        rhCount++;
        if (
          !rhTop ||
          n.midi > rhTop.midi ||
          (n.midi === rhTop.midi && n.velocity > rhTop.velocity)
        ) {
          rhTop = n;
        }
        if (
          !rhLoudest ||
          n.velocity > rhLoudest.velocity ||
          (n.velocity === rhLoudest.velocity && n.midi > rhLoudest.midi)
        ) {
          rhLoudest = n;
        }
      } else {
        lhCount++;
        lhSingle = n;
      }
    }

    if (rhCount > 0 && rhTop && rhLoudest) {
      // Skip dense low-register accompaniment clusters on RH
      if (!(rhCount >= 3 && rhTop.midi < 55)) {
        // Prefer a clearly accented lower-voice melody note over a soft high chord pad
        const chosen =
          rhCount > 1 &&
          rhLoudest.midi >= 55 &&
          rhLoudest.velocity >= rhTop.velocity + 0.12
            ? rhLoudest
            : rhTop;

        // Skip short inner-voice accompaniment fills unless clearly louder than active lead
        const isInnerAccompFill =
          activeRhTopEnd > bucketStart + 0.04 &&
          chosen.midi < activeRhTopMidi - 2 &&
          chosen.durationBeats <= 0.6 &&
          chosen.velocity <= activeRhTopVel + 0.06;
        if (!isInnerAccompFill) {
          rawCandidates.push({ note: chosen, rhCount });
          const rhEnd = chosen.startBeat + chosen.durationBeats;
          if (rhEnd > lastRhEnd) lastRhEnd = rhEnd;
          activeRhTopMidi = chosen.midi;
          activeRhTopEnd = rhEnd;
          activeRhTopVel = chosen.velocity;
        }
      }
    } else if (
      lhCount === 1 &&
      lhSingle &&
      lhSingle.midi >= 48 &&
      lastRhEnd <= bucketStart + 0.04
    ) {
      rawCandidates.push({ note: lhSingle, rhCount: 0 });
    }

    i = j;
  }

  // Pass 2a: drop soft sustained RH chord-pad entries when the piece has dynamic contrast
  const afterPads: NoteEvent[] = [];
  for (let k = 0; k < rawCandidates.length; k++) {
    const entry = rawCandidates[k];
    const cur = entry.note;
    if (hasDynamicContrast && entry.rhCount >= 2 && cur.durationBeats >= 0.75) {
      const localRhVels: number[] = [];
      for (let m = 0; m < rawCandidates.length; m++) {
        const other = rawCandidates[m];
        if (other.rhCount > 0 && Math.abs(other.note.startBeat - cur.startBeat) <= 4.0) {
          localRhVels.push(other.note.velocity);
        }
      }
      if (localRhVels.length > 0) {
        localRhVels.sort((a, b) => a - b);
        const p75Idx = Math.min(
          localRhVels.length - 1,
          Math.floor(localRhVels.length * 0.75),
        );
        if (cur.velocity <= localRhVels[p75Idx] - 0.14) {
          continue;
        }
      }
    }
    afterPads.push(cur);
  }

  // Pass 2b: drop isolated low accompaniment dips between two neighboring higher melody notes
  const candidates: NoteEvent[] = [];
  for (let k = 0; k < afterPads.length; k++) {
    const cur = afterPads[k];
    const prev = k > 0 ? afterPads[k - 1] : null;
    const next = k + 1 < afterPads.length ? afterPads[k + 1] : null;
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
    const next = k + 1 < candidates.length ? candidates[k + 1] : null;
    if (
      next &&
      cur.durationBeats < 0.14 &&
      next.startBeat - cur.startBeat < 0.16 &&
      (next.midi > cur.midi || next.velocity > cur.velocity + 0.05)
    ) {
      continue;
    }
    filtered.push(cur);
  }

  // Enforce strict monophonic non-overlapping durations and attach solfège metadata
  const result: LeadMelodyNote[] = [];
  const ks = song.keySignature;
  for (let k = 0; k < filtered.length; k++) {
    const cur = filtered[k];
    const next = k + 1 < filtered.length ? filtered[k + 1] : null;
    const rawDur = Math.max(0.05, cur.durationBeats);
    const maxAllowed = next ? Math.max(0.05, next.startBeat - cur.startBeat) : rawDur;
    const durationBeats = Math.min(rawDur, maxAllowed);

    const fixed = formatSolfegeSyllable(cur.midi, ks, 'fixed');
    const movable = formatSolfegeSyllable(cur.midi, ks, 'movable');

    result.push({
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
    });
  }

  return result;
}
