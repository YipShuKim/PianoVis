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

interface Onset {
  note: NoteEvent;
  right: NoteEvent[];
}

/** Keep the top voice unless another voice has a clear accent. */
function collectOnsets(sorted: NoteEvent[]): Onset[] {
  const onsets: Onset[] = [];
  for (let i = 0; i < sorted.length;) {
    const start = sorted[i].startBeat;
    const right: NoteEvent[] = [];
    let left: NoteEvent | undefined;
    let leftCount = 0;
    while (i < sorted.length && sorted[i].startBeat - start <= 0.06) {
      const note = sorted[i++];
      if (note.hand === 'right') right.push(note);
      else {
        left = note;
        leftCount++;
      }
    }

    if (!right.length) {
      if (leftCount === 1 && left && left.midi >= 48) onsets.push({ note: left, right });
      continue;
    }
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
  return onsets;
}

function percentile(values: number[], fraction: number): number {
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length * fraction)];
}

/**
 * Compare each attack with the same unfiltered phrase. A run of quiet chords
 * must not become its own reference just because the lead rests for a beat.
 */
function selectVoices(onsets: Onset[], register: number, songAccent: number): NoteEvent[] {
  const selected: NoteEvent[] = [];
  let start = 0;
  let end = 0;
  let rightEnd = -Infinity;
  for (let i = 0; i < onsets.length; i++) {
    const { note, right } = onsets[i];
    const beat = note.startBeat;
    // Even a discarded chord occupies the right hand. Don't fill the gap
    // with the left-hand arpeggio underneath it.
    if (right.length) rightEnd = Math.max(rightEnd, beat + note.durationBeats);
    else if (rightEnd > beat + 0.04) continue;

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

    if (right.length > 1 && note.durationBeats >= 0.75 && deficit >= 0.14) {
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
  const velocities = right.map(n => n.velocity).sort((a, b) => a - b);
  // Equal-velocity scores have no evidence for separating voices by dynamics.
  const hasContrast = right.length >= 8 &&
    velocities[Math.floor(right.length * 0.9)] - velocities[Math.floor(right.length * 0.25)] >= 0.12;
  const onsets = collectOnsets(sorted);
  const voices = hasContrast
    ? selectVoices(
        onsets,
        percentile(right.map(n => n.midi), 0.5),
        velocities[Math.floor(right.length * 0.80)],
      )
    : onsets.map(entry => entry.note);

  // Drop contiguous quiet RH instrumental interlude runs (>=2 notes, >=1.5 beats)
  // sandwiched between clearly louder RH vocal phrases on both sides.
  // Skips metric-accented scores with very few distinct velocity levels.
  const distinctRhVels = new Set<number>();
  for (let k = 0; k < right.length; k++) {
    distinctRhVels.add(Math.round(right[k].velocity * 100));
  }
  const songAccent = hasContrast ? velocities[Math.floor(right.length * 0.80)] : 1;
  const voicesAfterInterludes: NoteEvent[] = [];
  if (hasContrast && distinctRhVels.size >= 5) {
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
      const runSpan = runLast.startBeat + runLast.durationBeats - runFirst.startBeat;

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

      if (!sandwichedByAccents) {
        for (let k = idx; k < endIdx; k++) {
          voicesAfterInterludes.push(voices[k]);
        }
      }
      idx = endIdx;
    }
  } else {
    voicesAfterInterludes.push(...voices);
  }

  // Only a selected voice may mask subsequent inner notes during its sustain.
  const sustained: NoteEvent[] = [];
  let active: NoteEvent | undefined;
  let lastRhEnd = -Infinity;
  for (const note of voicesAfterInterludes) {
    if (note.hand === 'left') {
      if (lastRhEnd > note.startBeat + 0.04) continue;
    } else {
      if (active) {
        const activeEnd = active.startBeat + active.durationBeats;
        const noteEnd = note.startBeat + note.durationBeats;
        if (activeEnd > note.startBeat + 0.04 && note.midi < active.midi - 2) {
          const shortInner = note.durationBeats <= 0.6 && note.velocity <= active.velocity + 0.06;
          const enclosedSoftInner =
            note.midi <= active.midi - 4 &&
            note.velocity <= active.velocity - 0.10 &&
            noteEnd <= activeEnd + 0.12;
          if (shortInner || enclosedSoftInner) continue;
        }
      }
      active = note;
      lastRhEnd = Math.max(lastRhEnd, note.startBeat + note.durationBeats);
    }
    sustained.push(note);
  }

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
    const durationBeats = next ? Math.min(rawDur, next.startBeat - cur.startBeat) : rawDur;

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
