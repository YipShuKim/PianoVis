import type {
  Hand,
  KeySignature,
  NoteEvent,
  TimeSignature,
  TimeSignatureChange,
} from '../types/piano';
import { groupSameHandRolledOnsets } from './leadMelody';
import { getBeatsPerMeasure, midiToStaffPosition } from './musicTheory';

export type StaffClef = 'treble' | 'bass';
export type AccidentalSymbol = '♯' | '♭' | '♮' | null;

export const ACCIDENTAL_GLYPHS = {
  sharp: '♯',
  flat: '♭',
  natural: '♮',
} as const;

export const STAFF_STEP_PX = 5; // 5px per diatonic step -> 10px between adjacent staff lines

// Standard circle-of-fifths letter indices (0=C, 1=D, 2=E, 3=F, 4=G, 5=A, 6=B)
export const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6] as const; // F C G D A E B
export const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3] as const; // B E A D G C F

// Standard key-signature diatonic steps relative to middle C (C4 = 0)
export const TREBLE_SHARP_STEPS = [10, 7, 11, 8, 5, 9, 6] as const; // F5 C5 G5 D5 A4 E5 B4
export const BASS_SHARP_STEPS = [-4, -7, -3, -6, -9, -5, -8] as const; // F3 C3 G3 D3 A2 E3 B2
export const TREBLE_FLAT_STEPS = [6, 9, 5, 8, 4, 7, 3] as const; // B4 E5 A4 D5 G4 C5 F4
export const BASS_FLAT_STEPS = [-8, -5, -9, -6, -10, -7, -11] as const; // B2 E3 A2 D3 G2 C3 F2

// Shared SVG clef & brace vector paths
export const TREBLE_CLEF_PATHS = {
  spiral:
    'M21 56 C13 56 8 49 9 41 C10 32 19 25 27 25 C34 25 38 30 38 36 C38 43 32 48 25 48 C19 48 16 44 16 39 C16 35 19 32 23 32 C26 32 28 34 28 37',
  spine:
    'M25 63 C25 63 23 14 23 7 C23 -2 29 -7 33 -5 C37 -2 35 9 25 18 C16 26 9 33 9 43 C9 52 16 58 24 57 C32 56 38 48 38 39',
  tail: 'M25 57 L25 68 C25 73 21 76 16 75 C12 74 11 70 13 68',
  dotCx: 13.5,
  dotCy: 69,
} as const;

export const TREBLE_CLEF_PATH = TREBLE_CLEF_PATHS.spine;
export const BASS_CLEF_PATH = 'M9 9 C11 2 22 0 26 8 C30 16 24 29 10 35';

export function buildGrandBracePath(x: number, topY: number, bottomY: number): string {
  const mid = (topY + bottomY) / 2;
  return `M ${x + 12} ${topY}
          C ${x + 2} ${topY + 4}, ${x + 2} ${topY + 26}, ${x + 6} ${mid - 18}
          C ${x + 8} ${mid - 8}, ${x + 3} ${mid - 2}, ${x} ${mid}
          C ${x + 3} ${mid + 2}, ${x + 8} ${mid + 8}, ${x + 6} ${mid + 18}
          C ${x + 2} ${bottomY - 26}, ${x + 2} ${bottomY - 4}, ${x + 12} ${bottomY}
          C ${x + 6} ${bottomY - 6}, ${x + 7} ${bottomY - 26}, ${x + 10} ${mid + 18}
          C ${x + 12} ${mid + 6}, ${x + 7} ${mid + 1}, ${x + 3} ${mid}
          C ${x + 7} ${mid - 1}, ${x + 12} ${mid - 6}, ${x + 10} ${mid - 18}
          C ${x + 7} ${topY + 26}, ${x + 6} ${topY + 6}, ${x + 12} ${topY} Z`;
}

// Piano flags have a thick root at the stem tip and taper to an open end.
// Both directions extend to the right. Mirror only the vertical coordinates.
export function buildPianoFlagPath(
  stemX: number,
  stemTipY: number,
  stemDir: 1 | -1,
  flagIndex: 1 | 2,
): string {
  const y = stemTipY - stemDir * (flagIndex === 1 ? 0 : 7);
  const d = -stemDir;
  return `M ${stemX - 0.6} ${y} h 1.2
    c 1 ${7 * d} 13 ${8 * d} 7 ${21 * d}
    c 2 ${-11 * d} -4 ${-11 * d} -8.2 ${-15 * d} Z`;
}

export function buildStemFlagPath(
  stemX: number,
  stemTipY: number,
  stemDir: 1 | -1,
  flagIndex: 1 | 2,
): string {
  if (flagIndex === 1) {
    return stemDir === -1
      ? `M ${stemX} ${stemTipY} C ${stemX + 8} ${stemTipY + 5}, ${stemX + 9.8} ${stemTipY + 13.8}, ${stemX + 3.9} ${stemTipY + 20.5}`
      : `M ${stemX} ${stemTipY} C ${stemX + 8} ${stemTipY - 5}, ${stemX + 9.8} ${stemTipY - 13.8}, ${stemX + 3.9} ${stemTipY - 20.5}`;
  }
  return stemDir === -1
    ? `M ${stemX} ${stemTipY + 6} C ${stemX + 8} ${stemTipY + 11}, ${stemX + 9.8} ${stemTipY + 18.8}, ${stemX + 3.9} ${stemTipY + 25.5}`
    : `M ${stemX} ${stemTipY - 6} C ${stemX + 8} ${stemTipY - 11}, ${stemX + 9.8} ${stemTipY - 18.8}, ${stemX + 3.9} ${stemTipY - 25.5}`;
}

/**
 * Returns a map from diatonic letter index (0=C .. 6=B) to the active key-signature accidental.
 */
export function getKeySignatureMap(sharps: number): Map<number, '♯' | '♭'> {
  const map = new Map<number, '♯' | '♭'>();
  if (sharps > 0) {
    const count = Math.min(7, sharps);
    for (let i = 0; i < count; i++) {
      map.set(SHARP_ORDER[i], '♯');
    }
  } else if (sharps < 0) {
    const count = Math.min(7, -sharps);
    for (let i = 0; i < count; i++) {
      map.set(FLAT_ORDER[i], '♭');
    }
  }
  return map;
}

export function getKeyAlterationGlyph(
  diatonicStep: number,
  sharps: number,
): '♯' | '♭' | '♮' {
  const letterIndex = ((diatonicStep % 7) + 7) % 7;
  return getKeySignatureMap(sharps).get(letterIndex) ?? '♮';
}

export function staffStepToY(
  diatonicStep: number,
  staffTopY: number,
  clef: StaffClef = 'treble',
  stepPx = STAFF_STEP_PX,
): number {
  const topLineStep = clef === 'treble' ? 10 : -2; // F5 = 10, A3 = -2
  return staffTopY + (topLineStep - diatonicStep) * stepPx;
}

export function computeLedgerLines(
  diatonicStep: number,
  clef: StaffClef = 'treble',
): number[] {
  const lines: number[] = [];
  if (clef === 'treble') {
    if (diatonicStep <= 0) {
      for (let s = 0; s >= diatonicStep; s -= 2) lines.push(s);
    } else if (diatonicStep >= 12) {
      for (let s = 12; s <= diatonicStep; s += 2) lines.push(s);
    }
  } else {
    if (diatonicStep >= 0) {
      for (let s = 0; s <= diatonicStep; s += 2) lines.push(s);
    } else if (diatonicStep <= -12) {
      for (let s = -12; s >= diatonicStep; s -= 2) lines.push(s);
    }
  }
  return lines;
}

export function midiToDiatonicStaffStep(
  midi: number,
  keySignature: KeySignature,
  explicitAccidental?: NoteEvent['accidental'],
): { diatonicStep: number; accidentalSymbol: AccidentalSymbol } {
  const pos = midiToStaffPosition(midi, keySignature, explicitAccidental);
  return {
    diatonicStep: pos.diatonicStep,
    accidentalSymbol: pos.accidentalSymbol,
  };
}

/**
 * Stateful per-measure accidental resolver: suppresses redundant repeated accidentals
 * on the same diatonic staff step within a measure and emits courtesy/key-restoring
 * cancellation symbols when reverting to the key signature.
 */
export function resolveMeasureAccidental(params: {
  midi: number;
  diatonicStep: number;
  rawSymbol: AccidentalSymbol;
  isContinuation: boolean;
  keySignature: KeySignature;
  measureMemory: Map<number, AccidentalSymbol>;
}): AccidentalSymbol {
  const { midi, diatonicStep, rawSymbol, isContinuation, keySignature, measureMemory } = params;
  if (isContinuation) {
    return null;
  }
  const prevState = measureMemory.get(diatonicStep);
  if (prevState === undefined) {
    if (rawSymbol !== null) {
      measureMemory.set(diatonicStep, rawSymbol);
    }
    return rawSymbol;
  }
  if (rawSymbol === prevState) {
    return null;
  }
  if (rawSymbol === null && prevState !== null) {
    const keyDefault = midiToStaffPosition(midi, keySignature);
    const cancelSym: '♯' | '♭' | '♮' =
      keySignature.sharps !== 0 && keyDefault.accidentalSymbol === null
        ? getKeyAlterationGlyph(diatonicStep, keySignature.sharps)
        : '♮';
    measureMemory.set(diatonicStep, null);
    return cancelSym === prevState ? null : cancelSym;
  }
  measureMemory.set(diatonicStep, rawSymbol);
  return rawSymbol;
}

export interface DurationGlyphSpec {
  isHollow: boolean;
  hasStem: boolean;
  hasDot: boolean;
  flags: 0 | 1 | 2;
}

export function classifyDurationBeats(durationBeats: number): DurationGlyphSpec {
  if (durationBeats >= 3.6) return { isHollow: true, hasStem: false, hasDot: false, flags: 0 };
  if (durationBeats >= 2.6) return { isHollow: true, hasStem: true, hasDot: true, flags: 0 };
  if (durationBeats >= 1.75) return { isHollow: true, hasStem: true, hasDot: false, flags: 0 };
  if (durationBeats >= 1.3) return { isHollow: false, hasStem: true, hasDot: true, flags: 0 };
  if (durationBeats >= 0.85) return { isHollow: false, hasStem: true, hasDot: false, flags: 0 };
  if (durationBeats >= 0.68) return { isHollow: false, hasStem: true, hasDot: true, flags: 1 };
  if (durationBeats >= 0.36) return { isHollow: false, hasStem: true, hasDot: false, flags: 1 };
  return { isHollow: false, hasStem: true, hasDot: false, flags: 2 };
}

export function sameTimeSignature(a: TimeSignature, b: TimeSignature): boolean {
  return a.numerator === b.numerator && a.denominator === b.denominator;
}

export function normalizeTimeSignatureChanges(
  base: TimeSignature,
  changes: TimeSignatureChange[] | undefined,
  totalBeats: number,
): {
  startTimeSignature: TimeSignature;
  inlineChanges: { beat: number; numerator: number; denominator: number }[];
} {
  let startTimeSignature: TimeSignature = base;
  const inlineChanges: { beat: number; numerator: number; denominator: number }[] = [];
  if (!changes || changes.length === 0) {
    return { startTimeSignature, inlineChanges };
  }

  const sorted = [...changes]
    .filter(
      (c) =>
        Number.isFinite(c.beat) &&
        c.beat >= -1e-6 &&
        c.beat < totalBeats - 0.02 &&
        c.numerator > 0 &&
        c.denominator > 0,
    )
    .sort((a, b) => a.beat - b.beat);

  let current: TimeSignature = base;
  for (const ch of sorted) {
    const nextTs: TimeSignature = { numerator: ch.numerator, denominator: ch.denominator };
    if (ch.beat <= 1e-6) {
      startTimeSignature = nextTs;
      current = nextTs;
      continue;
    }
    if (
      inlineChanges.length > 0 &&
      Math.abs(inlineChanges[inlineChanges.length - 1].beat - ch.beat) <= 1e-6
    ) {
      inlineChanges[inlineChanges.length - 1] = { beat: ch.beat, ...nextTs };
      current = nextTs;
      continue;
    }
    if (sameTimeSignature(current, nextTs)) continue;
    inlineChanges.push({ beat: ch.beat, ...nextTs });
    current = nextTs;
  }

  return { startTimeSignature, inlineChanges };
}

export function getMeasureBeamUnit(
  ts: TimeSignature,
  compoundDottedQuarter = true,
): number {
  if (ts.denominator === 8) {
    return compoundDottedQuarter && ts.numerator % 3 === 0 && ts.numerator >= 6
      ? 1.5
      : getBeatsPerMeasure(ts);
  }
  return 1.0;
}

/**
 * Computes horizontal notehead offsets for second-interval clusters in a sorted
 * (ascending `diatonicStep`) chord.
 * - Up-stem (`stemDir === -1`): stem sits on the right of primary heads, so upper
 *   second-interval neighbors displace right (`+displacementPx`).
 * - Down-stem (`stemDir === 1`): stem sits on the left of primary heads, so lower
 *   second-interval neighbors displace left (`-displacementPx`).
 */
export function computeChordNoteheadOffsets(
  diatonicSteps: readonly number[],
  stemDir: 1 | -1,
  displacementPx = 9.6,
  topDownForDownStem = true,
): number[] {
  const offsets = new Array<number>(diatonicSteps.length).fill(0);
  if (diatonicSteps.length <= 1) return offsets;

  if (stemDir === -1 || !topDownForDownStem) {
    const delta = stemDir === -1 ? displacementPx : -displacementPx;
    for (let i = 1; i < diatonicSteps.length; i++) {
      if (
        Math.abs(diatonicSteps[i] - diatonicSteps[i - 1]) === 1 &&
        offsets[i - 1] === 0
      ) {
        offsets[i] = delta;
      }
    }
  } else {
    for (let i = diatonicSteps.length - 2; i >= 0; i--) {
      if (
        Math.abs(diatonicSteps[i + 1] - diatonicSteps[i]) === 1 &&
        offsets[i + 1] === 0
      ) {
        offsets[i] = -displacementPx;
      }
    }
  }

  return offsets;
}

/**
 * Greedy multi-column 2D vertical interval packing for chord accidentals (top-to-bottom)
 * so stacked sharps/flats/naturals on 2-, 3-, and 4-note chords never overlap.
 */
export function packChordAccidentals2D(
  items: readonly { baseY: number; headOffsetX: number; hasAccidental: boolean }[],
  opts?: {
    defaultOffset?: number;
    columnSpacing?: number;
    glyphHalfHeight?: number;
  },
): { accidentalOffsets: number[]; maxLeftAccReach: number } {
  const defaultOffset = opts?.defaultOffset ?? -12.5;
  const columnSpacing = opts?.columnSpacing ?? 9.2;
  const glyphHalfHeight = opts?.glyphHalfHeight ?? 7.8;

  const accidentalOffsets = new Array<number>(items.length).fill(defaultOffset);
  if (items.length === 0) {
    return { accidentalOffsets, maxLeftAccReach: 6 };
  }

  const minHeadX = Math.min(0, ...items.map((it) => it.headOffsetX));
  const accColumns: [number, number][][] = [];
  let maxLeftAccReach = minHeadX < 0 ? -minHeadX + 6 : 6;

  for (let i = items.length - 1; i >= 0; i--) {
    if (!items[i].hasAccidental) continue;
    const yCenter = items[i].baseY;
    const yTop = yCenter - glyphHalfHeight;
    const yBot = yCenter + glyphHalfHeight;
    let chosenCol = 0;
    while (chosenCol < accColumns.length) {
      const overlaps = accColumns[chosenCol].some(
        ([ot, ob]) => Math.min(yBot, ob) - Math.max(yTop, ot) > 0,
      );
      if (!overlaps) break;
      chosenCol++;
    }
    if (!accColumns[chosenCol]) accColumns[chosenCol] = [];
    accColumns[chosenCol].push([yTop, yBot]);
    const targetRelChordX = minHeadX + defaultOffset - chosenCol * columnSpacing;
    accidentalOffsets[i] = targetRelChordX - items[i].headOffsetX;
    maxLeftAccReach = Math.max(maxLeftAccReach, -targetRelChordX + 5);
  }

  return { accidentalOffsets, maxLeftAccReach };
}

export interface BeamGroupChordInput {
  x: number;
  stemDir: 1 | -1;
  flags: 0 | 1 | 2;
  noteYs: readonly number[];
}

export interface ComputedBeamGroupGeometry {
  stemDir: 1 | -1;
  stemXs: number[];
  stemBaseYs: number[];
  stemTipYs: number[];
  primary: { x1: number; y1: number; x2: number; y2: number };
  secondary: { x1: number; y1: number; x2: number; y2: number }[];
}

export function computeBeamGroupGeometry(
  group: readonly BeamGroupChordInput[],
  opts?: {
    stemLength?: number;
    minStemLength?: number;
    stemOffsetX?: number;
    maxSlope?: number;
    secondaryGap?: number;
    stubLength?: number;
  },
): ComputedBeamGroupGeometry {
  const stemLength = opts?.stemLength ?? 25;
  const minStemLength = opts?.minStemLength ?? 21;
  const stemOffsetX = opts?.stemOffsetX ?? 5.15;
  const maxSlope = opts?.maxSlope ?? 0.175;
  const secondaryGap = opts?.secondaryGap ?? 5.2;
  const stubLength = opts?.stubLength ?? 9.8;

  const avgDirScore = group.reduce((acc, c) => acc + c.stemDir, 0);
  const stemDir: 1 | -1 = avgDirScore > 0 ? 1 : -1;

  const first = group[0];
  const last = group[group.length - 1];
  const rawTips = group.map((c) =>
    stemDir === -1 ? Math.min(...c.noteYs) - stemLength : Math.max(...c.noteYs) + stemLength,
  );
  const rawSlope =
    (rawTips[rawTips.length - 1] - rawTips[0]) / Math.max(1, last.x - first.x);
  const slope = Math.max(-maxSlope, Math.min(maxSlope, rawSlope));

  let baseAtFirst = rawTips[0];
  for (let i = 0; i < group.length; i++) {
    const c = group[i];
    const expected = baseAtFirst + slope * (c.x - first.x);
    const minTip =
      stemDir === -1
        ? Math.min(...c.noteYs) - minStemLength
        : Math.max(...c.noteYs) + minStemLength;
    if (stemDir === -1 && expected > minTip) {
      baseAtFirst -= expected - minTip;
    } else if (stemDir === 1 && expected < minTip) {
      baseAtFirst += minTip - expected;
    }
  }

  const stemXs: number[] = [];
  const stemBaseYs: number[] = [];
  const stemTipYs: number[] = [];
  for (const c of group) {
    stemXs.push(stemDir === -1 ? c.x + stemOffsetX : c.x - stemOffsetX);
    stemBaseYs.push(stemDir === -1 ? Math.max(...c.noteYs) : Math.min(...c.noteYs));
    stemTipYs.push(baseAtFirst + slope * (c.x - first.x));
  }

  const secondary: { x1: number; y1: number; x2: number; y2: number }[] = [];
  const secOffset = stemDir === -1 ? secondaryGap : -secondaryGap;
  for (let i = 0; i < group.length; i++) {
    if (group[i].flags < 2) continue;
    if (i + 1 < group.length && group[i + 1].flags >= 2) {
      secondary.push({
        x1: stemXs[i],
        y1: stemTipYs[i] + secOffset,
        x2: stemXs[i + 1],
        y2: stemTipYs[i + 1] + secOffset,
      });
    } else if (i === 0 || group[i - 1].flags < 2) {
      const dir = i + 1 < group.length ? 1 : -1;
      const x1 = stemXs[i];
      const x2 = x1 + dir * stubLength;
      secondary.push({
        x1,
        y1: stemTipYs[i] + secOffset,
        x2,
        y2: stemTipYs[i] + secOffset + slope * (x2 - x1),
      });
    }
  }

  return {
    stemDir,
    stemXs,
    stemBaseYs,
    stemTipYs,
    primary: {
      x1: stemXs[0],
      y1: stemTipYs[0],
      x2: stemXs[stemXs.length - 1],
      y2: stemTipYs[stemTipYs.length - 1],
    },
    secondary,
  };
}

export interface CubicSlurControlPoints {
  x1: number;
  y1: number;
  cx1: number;
  cy1: number;
  cx2: number;
  cy2: number;
  x2: number;
  y2: number;
}

export function buildSlurPath(arc: CubicSlurControlPoints): string {
  return `M ${arc.x1} ${arc.y1} C ${arc.cx1} ${arc.cy1}, ${arc.cx2} ${arc.cy2}, ${arc.x2} ${arc.y2}`;
}

export function evalCubicBezierY(arc: CubicSlurControlPoints, x: number): number {
  const span = Math.max(1, arc.x2 - arc.x1);
  const t = Math.max(0, Math.min(1, (x - arc.x1) / span));
  const mt = 1 - t;
  return (
    mt * mt * mt * arc.y1 +
    3 * mt * mt * t * arc.cy1 +
    3 * mt * t * t * arc.cy2 +
    t * t * t * arc.y2
  );
}

/**
 * Detects genuine single-hand rolled (arpeggiated) chords that share a measure
 * and release window, mapping each member note's id to the rolled chord's
 * anchor onset (`minStart`) so the staff engraves them as a vertically aligned
 * chord with a wavy arpeggio sign instead of staggered note columns.
 */
export function detectRolledChordAnchors(
  notes: readonly NoteEvent[],
  getMeasureIndex: (beat: number) => number,
): Map<string, number> {
  const anchorMap = new Map<string, number>();
  for (const hand of ['left', 'right'] as const) {
    const handNotes = notes
      .filter((n) => n.hand === hand)
      .sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
    const clusters = groupSameHandRolledOnsets(handNotes);
    for (const cluster of clusters) {
      if (cluster.notes.length < 2) continue;
      if (cluster.maxStart - cluster.minStart <= 0.025) continue;
      const firstMeasure = getMeasureIndex(cluster.notes[0].startBeat);
      let sameMeasure = true;
      let minEnd = Infinity;
      let maxEnd = -Infinity;
      for (const n of cluster.notes) {
        if (getMeasureIndex(n.startBeat) !== firstMeasure) {
          sameMeasure = false;
          break;
        }
        const e = n.startBeat + n.durationBeats;
        if (e < minEnd) minEnd = e;
        if (e > maxEnd) maxEnd = e;
      }
      if (!sameMeasure || maxEnd - minEnd > 0.35 + 1e-6) continue;
      for (const n of cluster.notes) {
        anchorMap.set(n.id, cluster.minStart);
      }
    }
  }
  return anchorMap;
}

/**
 * Builds a vertical wavy arpeggio SVG path spanning `[topY - 4, bottomY + 4]`
 * placed to the left of a rolled chord.
 */
export function buildArpeggioPath(
  x: number,
  topY: number,
  bottomY: number,
): string {
  const yStart = topY - 4;
  const yEnd = bottomY + 4;
  const span = Math.max(16.5, yEnd - yStart);
  const halfWaves = Math.max(3, Math.round(span / 5.5));
  const stepY = span / halfWaves;
  const amp = 2.1;
  let d = `M ${x.toFixed(2)} ${yStart.toFixed(2)}`;
  for (let i = 0; i < halfWaves; i++) {
    const dir = i % 2 === 0 ? -1 : 1;
    const cy = yStart + (i + 0.5) * stepY;
    const ny = yStart + (i + 1) * stepY;
    d += ` Q ${(x + dir * amp).toFixed(2)} ${cy.toFixed(2)}, ${x.toFixed(2)} ${ny.toFixed(2)}`;
  }
  return d;
}

/**
 * Determines tie arc direction (`-1` = upward, `1` = downward) following
 * standard grand-staff engraving rules:
 * - Single bass note arches up to clear bass badges and pedal lines.
 * - Multi-note chord outer voices arch outward (top up, bottom down);
 *   inner voices arch toward the wider adjacent interval gap.
 */
export function computeTieCurveDirection(
  segIdxInChord: number,
  chordSegYs: readonly number[],
  stemDir: 1 | -1,
  hand: Hand,
  diatonicStep: number,
): 1 | -1 {
  const n = chordSegYs.length;
  if (n <= 1) {
    if (hand === 'left') return -1;
    if (diatonicStep >= 6) return -1;
    return stemDir === -1 ? 1 : -1;
  }
  if (segIdxInChord === n - 1) return -1;
  if (segIdxInChord === 0) return 1;
  const gapUp = chordSegYs[segIdxInChord] - chordSegYs[segIdxInChord + 1];
  const gapDown = chordSegYs[segIdxInChord - 1] - chordSegYs[segIdxInChord];
  if (gapUp > gapDown) return -1;
  if (gapDown > gapUp) return 1;
  return segIdxInChord >= n / 2 ? -1 : 1;
}

export function buildTiePath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  curveDir: 1 | -1,
  verticalOffset = 3.8,
  archDepth?: number,
): string {
  const startY = y1 + curveDir * verticalOffset;
  const endY = y2 + curveDir * verticalOffset;
  if (archDepth !== undefined) {
    const midX = (x1 + x2) / 2;
    const arcY = (y1 + y2) / 2 + curveDir * archDepth;
    return `M ${x1} ${startY} Q ${midX} ${arcY} ${x2} ${endY}`;
  }
  const span = Math.max(1, Math.abs(x2 - x1));
  const bulge = Math.min(18, Math.max(7.5, 5.5 + span * 0.032));
  const cx1 = x1 + (x2 - x1) * 0.25;
  const cx2 = x1 + (x2 - x1) * 0.75;
  return `M ${x1} ${startY} C ${cx1} ${startY + curveDir * bulge}, ${cx2} ${endY + curveDir * bulge}, ${x2} ${endY}`;
}
