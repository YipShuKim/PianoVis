import type {
  DynamicEvent,
  FingerNumber,
  NoteEvent,
  PreviewNote,
} from '../../types/piano';

export type CompactViolinNote = readonly [
  midi: number,
  startBeat: number,
  durationBeats: number,
  velocity?: number,
  finger?: FingerNumber,
  accidental?: 'sharp' | 'flat' | 'natural',
];

const OPEN_STRINGS = [76, 69, 62, 55] as const;

/**
 * Fallback 1..4 finger estimate for NoteEvent compatibility (`FingerNumber = 1..5`).
 * Exact open-string (`0`) and shifted fingerings are computed by `planViolinPerformance`.
 */
export function inferFallbackFinger(midi: number): FingerNumber {
  for (const open of OPEN_STRINGS) {
    if (midi >= open) {
      const semi = midi - open;
      if (semi <= 2) return 1;
      if (semi <= 4) return 2;
      if (semi <= 6) return 3;
      return 4;
    }
  }
  return 1;
}

export function buildViolinNotes(
  idPrefix: string,
  rows: readonly CompactViolinNote[],
): NoteEvent[] {
  return rows.map(([midi, startBeat, durationBeats, velocity = 0.76, finger, accidental], idx) => {
    const clampedMidi = Math.max(55, Math.min(100, Math.round(midi)));
    const ev: NoteEvent = {
      id: `${idPrefix}-${idx}`,
      midi: clampedMidi,
      startBeat: Number(startBeat.toFixed(4)),
      durationBeats: Number(durationBeats.toFixed(4)),
      velocity: Math.max(0.15, Math.min(0.98, Number(velocity.toFixed(3)))),
      hand: 'right',
      finger: finger ?? inferFallbackFinger(clampedMidi),
    };
    if (accidental) {
      ev.accidental = accidental;
    }
    return ev;
  });
}

/**
 * Extracts 36..72 horizontal waterfall preview notes from a representative
 * 30..60 second excerpt of the score (`h: 1`, normalized `[0..1]`).
 */
export function buildViolinPreviewNotes(
  notes: readonly NoteEvent[],
  totalBeats: number,
  bpm: number,
  targetCount = 56,
): PreviewNote[] {
  if (notes.length === 0 || totalBeats <= 0) return [];
  const sorted = [...notes].sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
  const beatsPerSec = Math.max(0.5, bpm / 60);
  const maxExcerptBeats = Math.min(totalBeats, Math.round(48 * beatsPerSec));
  const minExcerptBeats = Math.min(totalBeats, Math.round(30 * beatsPerSec));
  const windowBeats = Math.max(minExcerptBeats, Math.min(totalBeats, maxExcerptBeats));

  // Pick the most musically active window across the opening / main body
  let bestStart = 0;
  let bestScore = -1;
  const maxStart = Math.max(0, totalBeats - windowBeats);
  const stepBeats = Math.max(2, Math.floor(windowBeats / 8));
  for (let ws = 0; ws <= maxStart + 1e-6; ws += stepBeats) {
    const we = ws + windowBeats;
    const inWin = sorted.filter((n) => n.startBeat >= ws - 1e-6 && n.startBeat < we - 1e-6);
    if (inWin.length < 16) continue;
    let minM = 127;
    let maxM = 0;
    for (const n of inWin) {
      if (n.midi < minM) minM = n.midi;
      if (n.midi > maxM) maxM = n.midi;
    }
    const pitchSpan = maxM - minM;
    const score = inWin.length + pitchSpan * 2.5 - ws * 0.05;
    if (score > bestScore) {
      bestScore = score;
      bestStart = ws;
    }
  }

  const winEnd = bestStart + windowBeats;
  const excerpt = sorted.filter(
    (n) => n.startBeat >= bestStart - 1e-6 && n.startBeat < winEnd - 1e-6,
  );
  const source = excerpt.length >= 16 ? excerpt : sorted;
  const spanStart = excerpt.length >= 16 ? bestStart : 0;
  const spanBeats = Math.max(1, excerpt.length >= 16 ? windowBeats : totalBeats);

  const count = Math.min(source.length, Math.max(32, Math.min(72, targetCount)));
  const stride = source.length > count ? source.length / count : 1;
  const preview: PreviewNote[] = [];

  for (let i = 0; i < count; i++) {
    const idx = Math.min(source.length - 1, Math.floor(i * stride));
    const n = source[idx];
    const rawS = (n.startBeat - spanStart) / spanBeats;
    const s = Math.max(0, Math.min(0.99, Number(rawS.toFixed(4))));
    const rawD = n.durationBeats / spanBeats;
    const d = Math.max(0.008, Math.min(Number((1 - s).toFixed(4)), Number(rawD.toFixed(4))));
    preview.push({
      s,
      d,
      m: n.midi,
      h: 1,
    });
  }

  return preview;
}

export type { DynamicEvent };
