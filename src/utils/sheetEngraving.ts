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

export const FINGER_LINE_GAP = 9.5;
export const FINGERING_FONT_FAMILY =
  "'Times New Roman', Times, 'Liberation Serif', 'Noto Serif', 'Songti SC', serif";
export const FINGERING_CENTER_RATIO = 0.335;

export function shiftFingerBadgeGeometry(
  hand: Hand, lines: readonly string[], fontSize: number, lineGap: number,
  obstacleY: number, circleRadius: number, capsuleRadius: number,
): { anchorY: number; visualTop: number; visualBottom: number } {
  const outerRadius = (lines.length === 1 && lines[0].length <= 1 ? circleRadius : capsuleRadius) + 1.15 / 2;
  const centerOffset = fontSize * FINGERING_CENTER_RATIO;
  const span = Math.max(0, lines.length - 1) * lineGap;
  const centerY = obstacleY + (hand === 'right' ? -1 : 1) * (5 + outerRadius);
  return {
    anchorY: centerY + centerOffset,
    visualTop: centerY - outerRadius - (hand === 'right' ? span : 0),
    visualBottom: centerY + outerRadius + (hand === 'left' ? span : 0),
  };
}

export function fingerBadgeLines(segments: readonly { note: NoteEvent; isContinuation: boolean }[]): string[] {
  const attacks = segments.filter(s => !s.isContinuation && s.note.finger > 0);
  attacks.sort((a, b) => b.note.midi - a.note.midi);
  return [...new Set(attacks.map(s => String(s.note.finger)))];
}

export const STAFF_STEP_PX = 5; // 5px per diatonic step -> 10px between adjacent staff lines

// Standard circle-of-fifths letter indices (0=C, 1=D, 2=E, 3=F, 4=G, 5=A, 6=B)
export const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6] as const; // F C G D A E B
export const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3] as const; // B E A D G C F

// Standard key-signature diatonic steps relative to middle C (C4 = 0)
export const TREBLE_SHARP_STEPS = [10, 7, 11, 8, 5, 9, 6] as const; // F5 C5 G5 D5 A4 E5 B4
export const BASS_SHARP_STEPS = [-4, -7, -3, -6, -9, -5, -8] as const; // F3 C3 G3 D3 A2 E3 B2
export const TREBLE_FLAT_STEPS = [6, 9, 5, 8, 4, 7, 3] as const; // B4 E5 A4 D5 G4 C5 F4
export const BASS_FLAT_STEPS = [-8, -5, -9, -6, -10, -7, -11] as const; // B2 E3 A2 D3 G2 C3 F2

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

function validMeter(ts: TimeSignature | null | undefined): ts is TimeSignature {
  return !!ts && Number.isSafeInteger(ts.numerator) && ts.numerator > 0 &&
    Number.isSafeInteger(ts.denominator) && ts.denominator > 0 && getBeatsPerMeasure(ts) > 0.02;
}

export function sheetMeter(ts: TimeSignature | null | undefined): TimeSignature {
  return validMeter(ts) ? ts : { numerator: 4, denominator: 4 };
}

export function normalizeTimeSignatureChanges(
  base: TimeSignature,
  changes: TimeSignatureChange[] | undefined,
  totalBeats: number,
): {
  startTimeSignature: TimeSignature;
  inlineChanges: { beat: number; numerator: number; denominator: number }[];
} {
  let startTimeSignature = sheetMeter(base);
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
        validMeter(c),
    )
    .sort((a, b) => a.beat - b.beat);

  let current = startTimeSignature;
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

export const PIANO_BEAM = {
  primary: 4.3, secondary: 3.6, tertiary: 3, gap: 6.2,
  stem: 26, tripleStem: 33, minStem: 23, minTripleStem: 29,
} as const;

export interface BeamGroupChordInput {
  x: number;
  stemDir: 1 | -1;
  flags: 0 | 1 | 2 | 3;
  noteYs: readonly number[];
}

export interface BeamSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stub?: 'left' | 'right';
}

export interface ComputedBeamGroupGeometry {
  stemDir: 1 | -1;
  stemXs: number[];
  stemBaseYs: number[];
  stemTipYs: number[];
  primary: BeamSegment;
  secondary: BeamSegment[];
  tertiary: BeamSegment[];
}

export function computeBeamQuad(
  seg: BeamSegment,
  thickness: number,
  halfStemWidth: number,
): [[number, number], [number, number], [number, number], [number, number]] {
  const swap = seg.x1 > seg.x2;
  const ax = swap ? seg.x2 : seg.x1;
  const ay = swap ? seg.y2 : seg.y1;
  const bx = swap ? seg.x1 : seg.x2;
  const by = swap ? seg.y1 : seg.y2;
  const dx = bx - ax;
  const slope = Math.abs(dx) > 1e-6 ? (by - ay) / dx : 0;
  const extL = seg.stub === 'left' ? 0 : halfStemWidth;
  const extR = seg.stub === 'right' ? 0 : halfStemWidth;
  const lx = ax - extL;
  const rx = bx + extR;
  const ly = ay + slope * (lx - ax);
  const ry = by + slope * (rx - bx);
  const halfT = thickness * 0.5;
  return [
    [lx, ly - halfT],
    [rx, ry - halfT],
    [rx, ry + halfT],
    [lx, ly + halfT],
  ];
}

export function buildBeamPolygonPath(
  seg: BeamSegment,
  thickness: number,
  halfStemWidth: number,
): string {
  const q = computeBeamQuad(seg, thickness, halfStemWidth);
  return `M ${q[0].join(' ')} L ${q[1].join(' ')} L ${q[2].join(' ')} L ${q[3].join(' ')} Z`;
}

export function fillBeamQuad(
  ctx: CanvasRenderingContext2D,
  seg: BeamSegment,
  thickness: number,
  halfStemWidth: number,
): void {
  const q = computeBeamQuad(seg, thickness, halfStemWidth);
  ctx.beginPath();
  ctx.moveTo(...q[0]);
  ctx.lineTo(...q[1]);
  ctx.lineTo(...q[2]);
  ctx.lineTo(...q[3]);
  ctx.closePath();
  ctx.fill();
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
  const triple = group.some(c => c.flags === 3);
  const stemLength = opts?.stemLength ?? (triple ? PIANO_BEAM.tripleStem : PIANO_BEAM.stem);
  const minStemLength = opts?.minStemLength ?? (triple ? PIANO_BEAM.minTripleStem : PIANO_BEAM.minStem);
  const stemOffsetX = opts?.stemOffsetX ?? 5.15;
  const maxSlope = opts?.maxSlope ?? 0.175;
  const secondaryGap = opts?.secondaryGap ?? PIANO_BEAM.gap;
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

  function beamLevel(level: 2 | 3) {
    const segments: BeamSegment[] = [];
    const offset = -stemDir * secondaryGap * (level - 1);
    for (let i = 0; i < group.length; i++) {
      if (group.length < 2 || group[i].flags < level) continue;
      if (i + 1 < group.length && group[i + 1].flags >= level) {
        segments.push({
          x1: stemXs[i],
          y1: stemTipYs[i] + offset,
          x2: stemXs[i + 1],
          y2: stemTipYs[i + 1] + offset,
        });
      } else if (i === 0 || group[i - 1].flags < level) {
        const dir = i + 1 < group.length ? 1 : -1;
        const x1 = stemXs[i];
        const x2 = x1 + dir * Math.min(stubLength, Math.abs(stemXs[i + dir] - x1) / 2);
        segments.push({
          x1,
          y1: stemTipYs[i] + offset,
          x2,
          y2: stemTipYs[i] + offset + slope * (x2 - x1),
          stub: dir > 0 ? 'right' : 'left',
        });
      }
    }
    return segments;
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
    secondary: beamLevel(2),
    tertiary: triple ? beamLevel(3) : [],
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

const dynamicLevels = ['pp', 'p', 'mp', 'mf', 'f', 'ff'];

// Filter only the display sequence. Compare with the source as well as the
// last visible mark so a short, large contrast survives a hidden neighbour.
export function simplifyDisplayDynamics<T extends { beat: number; marking: string }>(
  dynamics: readonly T[],
  beatsPerMeasure = 4,
): T[] {
  if (dynamics.length < 2) return [...dynamics];
  const sorted = [...dynamics].sort((a, b) => a.beat - b.beat);
  const bar = Number.isFinite(beatsPerMeasure) && beatsPerMeasure > 0 ? beatsPerMeasure : 4;
  const gap = Math.max(4, Math.min(6, 2 * bar));
  const hold = Math.max(2.5, Math.min(4, 1.5 * bar));
  if (sorted.every((d, i) => !i || d.beat - sorted[i - 1].beat >= hold)) return sorted;
  const levels = sorted.map(d => dynamicLevels.indexOf(d.marking.trim().toLowerCase()));
  let last = 0;
  return sorted.filter((d, i) => {
    if (!i) return true;
    const level = levels[i];
    const prev = levels[last];
    const source = levels[i - 1];
    const next = levels[i + 1];
    if (d.beat === sorted[last].beat) {
      if (level >= 0 && prev >= 0) return false;
      if (d.marking.trim() === sorted[last].marking.trim()) return false;
    }
    if (level >= 0 && prev >= 0 && source >= 0 && Math.abs(level - source) < 3) {
      const step = Math.abs(level - prev);
      const close = d.beat - sorted[last].beat < gap;
      if (step === 0 && (close || source !== level)) return false;
      if (step === 1 && close) return false;
      if (step < 3 && next >= 0 && sorted[i + 1].beat - d.beat < hold && Math.abs(next - prev) < step) return false;
    }
    last = i;
    return true;
  });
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
