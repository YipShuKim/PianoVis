import { BRAVURA_GLYPHS } from './bravuraSmufl';
import type {
  Hand,
  HandPracticeMode,
  KeySignature,
  NoteBadgeMode,
  NoteEvent,
  SongDefinition,
  TimeSignature,
} from '../types/piano';
import type { AppLanguage } from '../i18n/config';
import { buildChordSymbolLookup, type ChordSymbolLookup } from './chordSymbol';
import { detectHandPositionShifts } from './handPositionShift';
import { formatNoteBadgeText, getBeatsPerMeasure } from './musicTheory';
import {
  STAFF_STEP_PX,
  PIANO_BEAM,
  classifyDurationBeats,
  computeBeamGroupGeometry,
  type BeamSegment,
  computeChordNoteheadOffsets,
  computeLedgerLines,
  computeTieCurveDirection,
  detectRolledChordAnchors,
  getMeasureBeamUnit,
  midiToDiatonicStaffStep,
  normalizeTimeSignatureChanges,
  packChordAccidentals2D,
  resolveMeasureAccidental,
  fingerBadgeLines,
  FINGER_LINE_GAP,
  shiftFingerBadgeGeometry,
  simplifyDisplayDynamics,
  staffStepToY,
  type AccidentalSymbol,
} from './sheetEngraving';

export const A4_PAGE_WIDTH = 794; // 210mm @ 96dpi
export const A4_PAGE_HEIGHT = 1123; // 297mm @ 96dpi
export const A4_MARGIN_X = 48;
export const A4_MARGIN_TOP = 46;
export const A4_MARGIN_BOTTOM = 44;
export const A4_CONTENT_WIDTH = A4_PAGE_WIDTH - A4_MARGIN_X * 2; // 698

export const A4_TREBLE_TOP_Y = 0; // local treble staff top (F5 = 0, bottom E4 = 40)
export const A4_STAFF_HEIGHT = 40;
export const A4_STEP_PX = STAFF_STEP_PX; // 5px per diatonic step
export const A4_NOTEHEAD_SECOND_OFFSET_PX = 11.0; // rotated-ellipse + stroke zero-overlap separation
export const A4_METRONOME_SCALE = 0.3;

// Approximate 600 10.5px sans-serif advances when no Canvas measurement is available.
// The metronome notes themselves always use the Bravura glyph advance.
function estimateMetaTextWidth(text: string): number {
  let width = 0;
  for (const ch of text) {
    if (/[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]/.test(ch)) width += 10.5;
    else if (/[ ilI]/.test(ch)) width += 3;
    else if (/[·().,:;/]/.test(ch)) width += 3.6;
    else if (/[MmWw]/.test(ch)) width += 9.5;
    else if (ch === '=') width += 8.3;
    else if (ch === '1') width += 5.3;
    else if (/[A-Z]/.test(ch)) width += 7.5;
    else if (/[0-9]/.test(ch)) width += 6.5;
    else width += 5.7;
  }
  return width;
}

export function a4MetaRuns(line: string, measure: (text: string) => number | undefined) {
  let x = A4_MARGIN_X;
  return line.split(/([♩♪])/).filter(Boolean).map((text) => {
    const glyph = text === '♩' ? 'metNoteQuarterUp' as const : text === '♪' ? 'metNote8thUp' as const : null;
    const run = { x, text, glyph };
    const width = glyph ? BRAVURA_GLYPHS[glyph].adv * A4_METRONOME_SCALE : measure(text);
    x += width && Number.isFinite(width) && width > 0 ? width : estimateMetaTextWidth(text);
    return run;
  });
}

export const A4_PEDAL_LABEL_WIDTH = 29; // 1px inset, 26px for Ped., 2px gap
export const A4_PEDAL_MIN_LABEL_SLICE_WIDTH = A4_PEDAL_LABEL_WIDTH + 7;

export type A4SheetDensity = 'compact' | 'standard' | 'large';

export interface A4DensityPreset {
  staffScale: number;
  minSystemGap: number;
  maxSystemGap: number;
  springUnit: number;
}

export const A4_DENSITY_PRESETS: Readonly<Record<A4SheetDensity, A4DensityPreset>> = {
  compact: { staffScale: 0.64, minSystemGap: 16, maxSystemGap: 30, springUnit: 29 },
  standard: { staffScale: 0.72, minSystemGap: 20, maxSystemGap: 36, springUnit: 34 },
  large: { staffScale: 0.84, minSystemGap: 24, maxSystemGap: 40, springUnit: 40 },
};

export interface A4ExportOptions {
  handMode: HandPracticeMode;
  noteBadgeMode: NoteBadgeMode;
  solfegeSystem: 'fixed' | 'movable';
  showPedal: boolean;
  showDynamics: boolean;
  showChords: boolean;
  showRests: boolean;
  showShiftAndCrossover: boolean;
  showMeasureNumbers?: boolean;
  density: A4SheetDensity;
  lang: AppLanguage;
  title: string;
  subtitle?: string;
  composer: string;
  metaLine: string;
  pageFooterLeft: string;
  pageNumberFormatter: (page: number, total: number) => string;
  crossoverTag: string;
}

export type A4RestKind =
  | 'whole'
  | 'half'
  | 'quarter'
  | 'eighth'
  | 'sixteenth';

export interface A4RestLayout {
  id: string;
  hand: Hand;
  measureIndex: number;
  startBeat: number;
  durationBeats: number;
  kind: A4RestKind;
  hasDot: boolean;
  centeredInMeasure: boolean;
  x: number; // local system X
  y: number; // local system Y (staff center line reference)
}

export interface A4NoteHeadLayout {
  segId: string;
  noteId: string;
  diatonicStep: number;
  accidentalSymbol: AccidentalSymbol;
  headOffsetX: number;
  accidentalOffsetX: number;
  y: number; // local system Y
  ledgersY: number[];
  isContinuation: boolean;
}

export interface A4DotLayout {
  x: number;
  y: number;
}

export interface A4MergedLedgerLayout {
  y: number;
  x1: number;
  x2: number;
}

export interface A4TupletLabelLayout {
  text: string;
  x: number;
  y: number;
  stemDir: 1 | -1;
}

export interface A4ChordLayout {
  key: string;
  hand: Hand;
  startBeat: number;
  measureIndex: number;
  x: number; // local system X
  stemDir: 1 | -1;
  stemX: number;
  stemBaseY: number;
  stemTipY: number;
  hasStem: boolean;
  isHollow: boolean;
  hasDot: boolean;
  dots: A4DotLayout[];
  mergedLedgers: A4MergedLedgerLayout[];
  tuplet?: 3;
  flags: 0 | 1 | 2 | 3;
  isBeamed: boolean;
  segments: A4NoteHeadLayout[];
  isRolled: boolean;
  arpeggioX?: number;
  hasCrossover: boolean;
  hasShift: boolean;
  badgeLines: string[];
  badgeAnchorY: number;
  crossoverY: number;
}

export interface A4BeamLayout {
  key: string;
  hand: Hand;
  stemDir: 1 | -1;
  primary: BeamSegment;
  secondary: BeamSegment[];
  tertiary: BeamSegment[];
  tupletLabel?: A4TupletLabelLayout;
}

export interface A4TieLayout {
  id: string;
  hand: Hand;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  curveDir: 1 | -1;
}

export interface A4CrossoverLayout {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface A4PedalSliceLayout {
  id: string;
  x1: number;
  x2: number;
  y: number;
  showLabel: boolean;
  hasReleaseHook: boolean;
  isCompactBracket: boolean;
}

export interface A4DynamicLayout {
  id: string;
  marking: string;
  x: number;
  y: number;
}

export interface A4TempoLabelLayout {
  id: string;
  label: string;
  x: number;
  y: number;
}

export interface A4FermataLayout {
  id: string;
  hand: Hand;
  x: number;
  y: number;
  inverted: boolean;
}

export interface A4ChordSymbolLayout {
  id: string;
  symbol: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
}

export interface A4SystemMeasureLayout {
  measureIndex: number;
  measureNumber: number;
  isPickupStart: boolean;
  startBeat: number;
  endBeat: number;
  startX: number; // local system X of bar start (after system header for first bar)
  endX: number; // local system X of bar end barline
  timeSignature: TimeSignature;
  timeSignatureChange?: TimeSignature;
  inlineSigX?: number;
  showMeasureNumber: boolean;
  measureNumberX: number;
  isFinalMeasure: boolean;
}

export interface A4SystemLayout {
  systemIndex: number;
  indent: number; // in page coordinates (unscaled)
  pageX: number;
  pageY: number;
  pageWidth: number;
  pageHeight: number;
  scale: number;
  localWidth: number; // unscaled SVG units inside system group
  localHeight: number; // unscaled SVG units from topPad down to bottomPad
  topPad: number; // distance from system local Y=0 to trebleTopY
  trebleTopY: number; // always A4_TREBLE_TOP_Y (0)
  bassTopY: number;
  bassBottomY: number;
  headerEndX: number; // right edge of clef+key+meter header
  showInitialTimeSig: boolean;
  initialTimeSig: TimeSignature;
  initialTimeSigX: number;
  keySigX: number;
  clefX: number;
  pedalY: number;
  measureNumberY: number;
  measures: A4SystemMeasureLayout[];
  chords: A4ChordLayout[];
  beams: A4BeamLayout[];
  rests: A4RestLayout[];
  ties: A4TieLayout[];
  crossovers: A4CrossoverLayout[];
  pedals: A4PedalSliceLayout[];
  dynamics: A4DynamicLayout[];
  tempoLabels: A4TempoLabelLayout[];
  fermatas: A4FermataLayout[];
  chordSymbols: A4ChordSymbolLayout[];
}

export interface A4PageLayout {
  pageNumber: number; // 1-indexed
  totalPages: number;
  isFirstPage: boolean;
  titleBlock?: {
    title: string;
    subtitle?: string;
    composer: string;
    metaLine: string;
    topY: number;
    ruleY: number;
  };
  runningHeader?: {
    title: string;
    pageLabel: string;
    y: number;
  };
  footer: {
    left: string;
    right: string;
    y: number;
  };
  systems: A4SystemLayout[];
}

export interface A4ScoreDocument {
  pageWidth: number;
  pageHeight: number;
  marginX: number;
  keySignature: KeySignature;
  totalMeasures: number;
  pickupBeats: number;
  totalPages: number;
  density: A4SheetDensity;
  noteBadgeMode: NoteBadgeMode;
  handMode: HandPracticeMode;
  crossoverTag: string;
  options: A4ExportOptions;
  pages: A4PageLayout[];
}

interface MeasureSpec {
  measureIndex: number;
  measureNumber: number;
  isPickupStart: boolean;
  beat: number;
  endBeat: number;
  timeSignature: TimeSignature;
  timeSignatureChange?: TimeSignature;
}

interface SplitSegment {
  segId: string;
  note: NoteEvent;
  startBeat: number;
  durationBeats: number;
  measureIndex: number;
  isContinuation: boolean;
  tieToNext: boolean;
  tieToSegId?: string;
  diatonicStep: number;
  accidentalSymbol: AccidentalSymbol;
}

interface RawRestSpec {
  id: string;
  hand: Hand;
  measureIndex: number;
  startBeat: number;
  durationBeats: number;
  kind: A4RestKind;
  hasDot: boolean;
  centeredInMeasure: boolean;
}

interface RawChordSpec {
  key: string;
  hand: Hand;
  startBeat: number;
  durationBeats: number;
  measureIndex: number;
  beamGroupKey: string | null;
  stemDir: 1 | -1;
  hasStem: boolean;
  isHollow: boolean;
  hasDot: boolean;
  tuplet?: 3;
  flags: 0 | 1 | 2 | 3;
  isRolled: boolean;
  hasCrossover: boolean;
  hasShift: boolean;
  hasLedger: boolean;
  hasAnyAccidental: boolean;
  segments: (SplitSegment & {
    headOffsetX: number;
    accidentalOffsetX: number;
  })[];
  badgeLines: string[];
  leftExtent: number;
  rightExtent: number;
  arpeggioOffset?: number;
}

interface RawChordSymbolSpec {
  id: string;
  measureIndex: number;
  startBeat: number;
  symbol: string;
  width: number;
}

interface MeasureColumn {
  beatKey: number;
  beat: number;
  leftExtent: number;
  rightExtent: number;
  localX: number;
}

interface PreparedMeasure {
  spec: MeasureSpec;
  chords: RawChordSpec[];
  rests: RawRestSpec[];
  symbols: RawChordSymbolSpec[];
  columns: MeasureColumn[];
  leadPad: number;
  trailPad: number;
  minWidth: number;
  beatToLocalX: (beat: number, scaleX?: number) => number;
}

export function classifyA4DurationBeats(
  durationBeats: number,
  opts?: { isTriplet16?: boolean },
): {
  isHollow: boolean;
  hasStem: boolean;
  hasDot: boolean;
  flags: 0 | 1 | 2 | 3;
} {
  if (opts?.isTriplet16) {
    return { isHollow: false, hasStem: true, hasDot: false, flags: 2 };
  }
  if (durationBeats < 0.19) {
    return { isHollow: false, hasStem: true, hasDot: false, flags: 3 };
  }
  if (durationBeats >= 0.32 && durationBeats < 0.44) {
    return { isHollow: false, hasStem: true, hasDot: true, flags: 2 };
  }
  return classifyDurationBeats(durationBeats);
}

function computeChordDots(
  segments: readonly { diatonicStep: number; headOffsetX: number; y: number }[],
  chordX: number,
  hasDot: boolean,
): A4DotLayout[] {
  if (!hasDot || segments.length === 0) return [];
  const maxHeadX = Math.max(...segments.map((s) => chordX + s.headOffsetX));
  const dotX = maxHeadX + 9.4;
  // Sort highest pitch (smallest Y) first so dots claim spaces cleanly downward when crowded.
  const ordered = [...segments].sort((a, b) => a.y - b.y);
  const usedYs: number[] = [];
  const dots: A4DotLayout[] = [];
  const isOccupied = (y: number) => usedYs.some((uy) => Math.abs(uy - y) < 2.0);
  for (const seg of ordered) {
    // Both treble (E4=2..F5=10) and bass (G2=-10..A3=-2) staff/ledger lines sit on even diatonic steps.
    const onLine = ((seg.diatonicStep % 2) + 2) % 2 === 0;
    const preferred = onLine ? seg.y - A4_STEP_PX : seg.y;
    let dotY = preferred;
    if (isOccupied(dotY)) {
      if (onLine && !isOccupied(seg.y + A4_STEP_PX)) {
        dotY = seg.y + A4_STEP_PX;
      } else {
        for (let k = 1; k <= 4; k++) {
          const down = preferred + k * 2 * A4_STEP_PX;
          if (!isOccupied(down)) {
            dotY = down;
            break;
          }
          const up = preferred - k * 2 * A4_STEP_PX;
          if (!isOccupied(up)) {
            dotY = up;
            break;
          }
        }
      }
    }
    usedYs.push(dotY);
    dots.push({ x: dotX, y: dotY });
  }
  return dots;
}

function computeMergedLedgers(
  segments: readonly { headOffsetX: number; ledgersY: readonly number[] }[],
  chordX: number,
): A4MergedLedgerLayout[] {
  const ranges = new Map<number, { x1: number; x2: number }>();
  for (const seg of segments) {
    const nx = chordX + seg.headOffsetX;
    for (const ly of seg.ledgersY) {
      const key = Math.round(ly * 100);
      const cur = ranges.get(key);
      if (cur) {
        cur.x1 = Math.min(cur.x1, nx - 9.2);
        cur.x2 = Math.max(cur.x2, nx + 9.2);
      } else {
        ranges.set(key, { x1: nx - 9.2, x2: nx + 9.2 });
      }
    }
  }
  return [...ranges.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([key, r]) => ({ y: key / 100, x1: r.x1, x2: r.x2 }));
}

function computeBeamWithLedgerClearance(
  run: readonly {
    x: number;
    stemDir: 1 | -1;
    flags: 0 | 1 | 2 | 3;
    noteYs: readonly number[];
    ledgersY: readonly number[];
    diatonicSteps: readonly number[];
    startBeat: number;
  }[],
  staffTopY: number,
  measureStartBeat: number,
  forceStemDir?: 1 | -1,
  maxSlope = 0.165,
): {
  stemDir: 1 | -1;
  stemXs: number[];
  stemBaseYs: number[];
  stemTipYs: number[];
  primary: BeamSegment;
  secondary: BeamSegment[];
  tertiary: BeamSegment[];
  maxStemLen: number;
} {
  const hasTriple = run.some((r) => r.flags >= 3);
  const secondaryGap = PIANO_BEAM.gap;
  const geom = computeBeamGroupGeometry(
    run.map((r) => ({
      x: r.x,
      stemDir: forceStemDir ?? r.stemDir,
      flags: (r.flags >= 2 ? 2 : r.flags) as 0 | 1 | 2,
      noteYs: r.noteYs,
    })),
    {
      stemLength: hasTriple ? PIANO_BEAM.tripleStem : PIANO_BEAM.stem,
      minStemLength: hasTriple ? PIANO_BEAM.minTripleStem : PIANO_BEAM.minStem,
      stemOffsetX: 5.15,
      maxSlope,
      secondaryGap,
      stubLength: 9.2,
    },
  );

  // Push beams clear of extreme upper/lower ledger-line regions (e.g. Bars 81-82 high E7 runs).
  const staffBottomY = staffTopY + A4_STAFF_HEIGHT;
  const hasSecondary = run.some((r) => r.flags >= 2);
  const beamClearance = hasTriple ? 20.5 : hasSecondary ? 14.5 : 9.0;
  let shiftY = 0;
  if (geom.stemDir === 1) {
    const hasHighAbove = run.some((r) => Math.min(...r.noteYs) < staffTopY - 10);
    if (hasHighAbove) {
      let maxLedgerY = -Infinity;
      for (const r of run) {
        for (const ly of r.ledgersY) {
          if (ly < staffTopY - 1) maxLedgerY = Math.max(maxLedgerY, ly);
        }
      }
      if (Number.isFinite(maxLedgerY)) {
        const minAllowedTipY = maxLedgerY + beamClearance;
        for (const tipY of geom.stemTipYs) {
          if (tipY < minAllowedTipY) {
            shiftY = Math.max(shiftY, minAllowedTipY - tipY);
          }
        }
      }
    }
  } else {
    const hasLowBelow = run.some((r) => Math.max(...r.noteYs) > staffBottomY + 10);
    if (hasLowBelow) {
      let minLedgerY = Infinity;
      for (const r of run) {
        for (const ly of r.ledgersY) {
          if (ly > staffBottomY + 1) minLedgerY = Math.min(minLedgerY, ly);
        }
      }
      if (Number.isFinite(minLedgerY)) {
        const maxAllowedTipY = minLedgerY - beamClearance;
        for (const tipY of geom.stemTipYs) {
          if (tipY > maxAllowedTipY) {
            shiftY = Math.min(shiftY, maxAllowedTipY - tipY);
          }
        }
      }
    }
  }

  const stemTipYs = geom.stemTipYs.map((y) => y + shiftY);
  const primary = {
    x1: geom.primary.x1,
    y1: geom.primary.y1 + shiftY,
    x2: geom.primary.x2,
    y2: geom.primary.y2 + shiftY,
  };
  const dx = primary.x2 - primary.x1;
  const slope = Math.abs(dx) > 1e-6 ? (primary.y2 - primary.y1) / dx : 0;
  const secOffset = geom.stemDir === -1 ? secondaryGap : -secondaryGap;
  const tertOffset = geom.stemDir === -1 ? secondaryGap * 2 : -secondaryGap * 2;
  const subBeatOf = (beat: number) => Math.floor(((beat - measureStartBeat) + 1e-4) / 0.5);

  // Build secondary/tertiary beams, breaking sub-beams at 0.5-beat boundaries for 32nd-note runs
  // while keeping the primary beam continuous across the measure.
  const secondary: BeamSegment[] = [];
  const tertiary: BeamSegment[] = [];
  const buildLevel = (
    level: 2 | 3,
    offset: number,
    out: BeamSegment[],
    stubLen: number,
  ) => {
    for (let i = 0; i < run.length; i++) {
      if (run[i].flags < level) continue;
      const bCur = subBeatOf(run[i].startBeat);
      const canJoinNext =
        i + 1 < run.length &&
        run[i + 1].flags >= level &&
        (!hasTriple || subBeatOf(run[i + 1].startBeat) === bCur);
      const joinedPrev =
        i > 0 &&
        run[i - 1].flags >= level &&
        (!hasTriple || subBeatOf(run[i - 1].startBeat) === bCur);
      if (canJoinNext) {
        out.push({
          x1: geom.stemXs[i],
          y1: stemTipYs[i] + offset,
          x2: geom.stemXs[i + 1],
          y2: stemTipYs[i + 1] + offset,
        });
      } else if (!joinedPrev) {
        const hasNextInSub = i + 1 < run.length && (!hasTriple || subBeatOf(run[i + 1].startBeat) === bCur);
        const dir = i === 0 || hasNextInSub ? 1 : -1;
        const x1 = geom.stemXs[i];
        const x2 = x1 + dir * Math.min(stubLen, Math.abs(geom.stemXs[i + dir] - x1) / 2);
        out.push({
          x1,
          y1: stemTipYs[i] + offset,
          x2,
          y2: stemTipYs[i] + offset + slope * (x2 - x1),
          stub: dir > 0 ? 'right' : 'left',
        });
      }
    }
  };
  buildLevel(2, secOffset, secondary, 9.2);
  if (hasTriple) {
    buildLevel(3, tertOffset, tertiary, 9.0);
  }

  let maxStemLen = 0;
  for (let i = 0; i < run.length; i++) {
    maxStemLen = Math.max(maxStemLen, Math.abs(stemTipYs[i] - geom.stemBaseYs[i]));
  }
  return {
    stemDir: geom.stemDir,
    stemXs: geom.stemXs,
    stemBaseYs: geom.stemBaseYs,
    stemTipYs,
    primary,
    secondary,
    tertiary,
    maxStemLen,
  };
}

function solveBeamGroupGeometry(
  run: readonly {
    x: number;
    stemDir: 1 | -1;
    flags: 0 | 1 | 2 | 3;
    noteYs: readonly number[];
    ledgersY: readonly number[];
    diatonicSteps: readonly number[];
    startBeat: number;
  }[],
  staffTopY: number,
  measureStartBeat: number,
) {
  let minStep = Infinity;
  let maxStep = -Infinity;
  for (const r of run) {
    for (const st of r.diatonicSteps) {
      if (st < minStep) minStep = st;
      if (st > maxStep) maxStep = st;
    }
  }
  if (maxStep - minStep > 10) {
    // Allow a slightly steeper slope on wide (> 10-step) arpeggiated beams to avoid overly tall stems.
    const up = computeBeamWithLedgerClearance(run, staffTopY, measureStartBeat, -1, 0.32);
    const down = computeBeamWithLedgerClearance(run, staffTopY, measureStartBeat, 1, 0.32);
    if (Math.abs(up.maxStemLen - down.maxStemLen) > 0.5) {
      return up.maxStemLen < down.maxStemLen ? up : down;
    }
    const center = staffTopY + 20;
    const upDist = Math.abs((up.primary.y1 + up.primary.y2) * 0.5 - center);
    const downDist = Math.abs((down.primary.y1 + down.primary.y2) * 0.5 - center);
    return upDist <= downDist ? up : down;
  }
  return computeBeamWithLedgerClearance(run, staffTopY, measureStartBeat);
}

function snapPedalBeat(
  beat: number,
  measureBoundaries: readonly number[],
  noteOnsets: readonly number[],
  tolerance = 0.06,
): number {
  let best = beat;
  let bestDist = tolerance + 1e-6;
  for (const b of measureBoundaries) {
    const d = Math.abs(b - beat);
    if (d <= tolerance && d < bestDist) {
      bestDist = d;
      best = b;
    }
  }
  // Measure boundaries win ties; note onsets only override if strictly closer.
  for (const t of noteOnsets) {
    const d = Math.abs(t - beat);
    if (d <= tolerance && d + 1e-5 < bestDist) {
      bestDist = d;
      best = t;
    }
  }
  return best;
}

function estimateBadgeWidth(lines: readonly string[], fontSize: number): number {
  if (lines.length === 0) return 0;
  let maxW = 0;
  for (const line of lines) {
    let w = 0;
    for (let i = 0; i < line.length; i++) {
      const code = line.charCodeAt(i);
      if (code >= 0x2e80) w += fontSize * 0.95;
      else if (line[i] === '♯' || line[i] === '♭' || line[i] === '♮') w += fontSize * 0.65;
      else if (line[i] === '·' || line[i] === '.') w += fontSize * 0.34;
      else w += fontSize * 0.58;
    }
    if (w > maxW) maxW = w;
  }
  return maxW;
}

function estimateChordSymbolWidth(symbol: string, fontSize: number): number {
  return Math.ceil(symbol.length * fontSize * 0.64) + 12;
}

function buildMeasureSpecs(song: SongDefinition): {
  specs: MeasureSpec[];
  boundaries: number[];
  startTimeSignature: TimeSignature;
  hasMeterChanges: boolean;
} {
  const { startTimeSignature, inlineChanges } = normalizeTimeSignatureChanges(
    song.timeSignature,
    song.timeSignatureChanges,
    song.totalBeats,
  );
  const pickup = song.pickupBeats ?? 0;
  const boundaries: number[] = [];
  const specs: MeasureSpec[] = [];
  let cursor = 0;
  let changeIdx = 0;
  let currentTs: TimeSignature = startTimeSignature;
  let nextNumber = 1;

  if (pickup > 0) {
    boundaries.push(0);
    specs.push({
      measureIndex: 0,
      measureNumber: 0,
      isPickupStart: true,
      beat: 0,
      endBeat: Math.min(pickup, song.totalBeats),
      timeSignature: currentTs,
    });
    cursor = pickup;
  }

  while (cursor < song.totalBeats - 0.02) {
    let timeSignatureChange: TimeSignature | undefined;
    while (changeIdx < inlineChanges.length && inlineChanges[changeIdx].beat <= cursor + 1e-6) {
      const ch = inlineChanges[changeIdx];
      currentTs = { numerator: ch.numerator, denominator: ch.denominator };
      timeSignatureChange = currentTs;
      changeIdx++;
    }

    const barLen = getBeatsPerMeasure(currentTs);
    let endBeat = Math.min(song.totalBeats, cursor + barLen);
    if (
      changeIdx < inlineChanges.length &&
      inlineChanges[changeIdx].beat < endBeat - 0.02 &&
      inlineChanges[changeIdx].beat > cursor + 0.02
    ) {
      endBeat = inlineChanges[changeIdx].beat;
    }

    boundaries.push(cursor);
    specs.push({
      measureIndex: specs.length,
      measureNumber: nextNumber++,
      isPickupStart: false,
      beat: cursor,
      endBeat,
      timeSignature: currentTs,
      timeSignatureChange,
    });
    cursor = endBeat;
  }

  boundaries.push(song.totalBeats);
  return {
    specs,
    boundaries,
    startTimeSignature,
    hasMeterChanges: inlineChanges.length > 0,
  };
}

function measureIndexOfBeat(beat: number, boundaries: readonly number[]): number {
  for (let i = 0; i < boundaries.length - 1; i++) {
    if (beat >= boundaries[i] - 1e-6 && beat < boundaries[i + 1] - 1e-6) return i;
  }
  return Math.max(0, boundaries.length - 2);
}

function emitRestsForGap(
  out: RawRestSpec[],
  hand: Hand,
  measure: MeasureSpec,
  start: number,
  end: number,
): void {
  const { measureIndex, timeSignature: ts } = measure;
  // A pickup occupies the end of its nominal measure.
  const origin = measure.isPickupStart ? measure.endBeat - getBeatsPerMeasure(ts) : measure.beat;
  const eighths = ts.denominator === 8 && [3, 6, 9, 12].includes(ts.numerator);
  const quarters = ts.denominator === 4 && [2, 3, 4].includes(ts.numerator);
  const eps = 1e-4;
  let cursor = start;
  let idx = 0;
  while (end - cursor >= 0.24) {
    const rel = cursor - origin;
    const remaining = end - cursor;
    let chunk = remaining;
    if (eighths || quarters) {
      // Combine only complete compound beats or a complete half of 4/4.
      const group = eighths ? 1.5 : 2;
      const aligned = Math.abs(rel - Math.round(rel / group) * group) <= eps;
      const combine = (eighths ? ts.numerator > 3 : ts.numerator === 4) && aligned && remaining >= group - eps;
      const unit = combine ? group : eighths ? 0.5 : 1;
      const boundary = origin + (Math.floor((rel + eps) / unit) + 1) * unit;
      chunk = Math.min(remaining, boundary - cursor);
      if (chunk < 0.24) {
        // An unnotatable fragment must not move the following rest off its beat.
        if (boundary <= cursor) break;
        cursor = boundary;
        continue;
      }
    }
    let kind: A4RestKind;
    let dur: number;
    let hasDot = false;
    if (chunk >= 3.8) {
      kind = 'whole';
      dur = 4.0;
    } else if (chunk >= 2.85) {
      kind = 'half';
      dur = 3.0;
      hasDot = true;
    } else if (chunk >= 1.9) {
      kind = 'half';
      dur = 2.0;
    } else if (chunk >= 1.4) {
      kind = 'quarter';
      dur = 1.5;
      hasDot = true;
    } else if (chunk >= 0.9) {
      kind = 'quarter';
      dur = 1.0;
    } else if (chunk >= 0.7) {
      kind = 'eighth';
      dur = 0.75;
      hasDot = true;
    } else if (chunk >= 0.45) {
      kind = 'eighth';
      dur = 0.5;
    } else {
      kind = 'sixteenth';
      dur = 0.25;
    }
    const actual = Math.min(dur, chunk);
    if (cursor + actual <= cursor) break;
    out.push({
      id: `r-${hand}-${measureIndex}-${Math.round(cursor * 100)}-${idx++}`,
      hand,
      measureIndex,
      startBeat: cursor,
      durationBeats: actual,
      kind,
      hasDot,
      centeredInMeasure: false,
    });
    cursor += actual;
  }
}

function buildRestsForMeasures(
  specs: readonly MeasureSpec[],
  activeNotes: readonly NoteEvent[],
  handMode: HandPracticeMode,
): RawRestSpec[] {
  const hands: Hand[] = handMode === 'both' ? ['right', 'left'] : [handMode];
  const rests: RawRestSpec[] = [];

  for (const hand of hands) {
    const byMeasure = new Map<number, [number, number][]>();
    for (const n of activeNotes) {
      if (n.hand !== hand) continue;
      const ns = n.startBeat;
      const ne = n.startBeat + n.durationBeats;
      for (let i = 0; i < specs.length; i++) {
        const m = specs[i];
        if (ne <= m.beat + 1e-4) break;
        if (ns >= m.endBeat - 1e-4) continue;
        const cs = Math.max(m.beat, ns);
        const ce = Math.min(m.endBeat, ne);
        if (ce - cs <= 1e-4) continue;
        const arr = byMeasure.get(m.measureIndex);
        if (arr) arr.push([cs, ce]);
        else byMeasure.set(m.measureIndex, [[cs, ce]]);
      }
    }

    for (const m of specs) {
      const intervals = byMeasure.get(m.measureIndex);
      if (!intervals || intervals.length === 0) {
        if (m.isPickupStart) {
          emitRestsForGap(rests, hand, m, m.beat, m.endBeat);
        } else {
          rests.push({
            id: `rw-${hand}-${m.measureIndex}`,
            hand,
            measureIndex: m.measureIndex,
            startBeat: (m.beat + m.endBeat) * 0.5,
            durationBeats: m.endBeat - m.beat,
            kind: 'whole',
            hasDot: false,
            centeredInMeasure: true,
          });
        }
        continue;
      }

      intervals.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const merged: [number, number][] = [intervals[0]];
      for (let i = 1; i < intervals.length; i++) {
        const prev = merged[merged.length - 1];
        const cur = intervals[i];
        if (cur[0] <= prev[1] + 0.08) {
          prev[1] = Math.max(prev[1], cur[1]);
        } else {
          merged.push([cur[0], cur[1]]);
        }
      }

      let cursor = m.beat;
      for (const [s, e] of merged) {
        emitRestsForGap(rests, hand, m, cursor, s);
        cursor = Math.max(cursor, e);
      }
      emitRestsForGap(rests, hand, m, cursor, m.endBeat);
    }
  }

  return rests;
}

interface ParsedChordSymbol {
  root: string;
  triad: string;
  isSus: boolean;
  bass: string;
}

function parseChordSymbol(symbol: string): ParsedChordSymbol {
  const [base, slashBass] = symbol.split('/');
  const match = base.match(/^([A-G][#b]?)(.*)$/);
  const root = match ? match[1] : base;
  const suffix = match ? match[2] : '';
  const isSus = suffix.includes('sus');
  const triad = isSus
    ? 'sus'
    : suffix.startsWith('dim')
      ? 'dim'
      : suffix.startsWith('aug')
        ? 'aug'
        : suffix.startsWith('m') && !suffix.startsWith('maj')
          ? 'm'
          : '';
  return { root, triad, isSus, bass: slashBass ?? root };
}

function collectChordSymbols(
  lookup: ChordSymbolLookup,
  boundaries: readonly number[],
  handMode: HandPracticeMode,
  fontSize: number,
): RawChordSymbolSpec[] {
  const groups =
    handMode === 'both'
      ? [...lookup.combined]
      : lookup.combined.filter((g) => g.hand === handMode);
  const sourceByNote = handMode === 'both' ? lookup.byNoteId : lookup.singleHandByNoteId;
  for (const [id, group] of sourceByNote) {
    if (id === group.anchorId && (handMode === 'both' || group.hand === handMode)) {
      groups.push(group);
    }
  }
  groups.sort(
    (a, b) =>
      a.startBeat - b.startBeat || (a.hand === 'both' ? 1 : 0) - (b.hand === 'both' ? 1 : 0),
  );

  const out: RawChordSymbolSpec[] = [];
  const seen = new Set<string>();
  let lastMeasure = -1;
  let lastSymbol = '';
  let lastBeat = -Infinity;
  let lastParsed: ParsedChordSymbol | null = null;

  for (const { startBeat, anchorId, symbol } of groups) {
    const mIdx = measureIndexOfBeat(startBeat, boundaries);
    if (mIdx !== lastMeasure) {
      seen.clear();
      lastMeasure = mIdx;
      lastSymbol = '';
      lastBeat = -Infinity;
      lastParsed = null;
    }
    if (symbol === lastSymbol) continue;
    if (seen.has(symbol) && !lastParsed?.isSus) continue;
    if (startBeat - lastBeat < 0.25 - 1e-6) continue;
    const parsed = parseChordSymbol(symbol);
    if (
      lastParsed &&
      !lastParsed.isSus &&
      !parsed.isSus &&
      startBeat - lastBeat < 2 - 1e-6 &&
      parsed.root === lastParsed.root &&
      parsed.triad === lastParsed.triad &&
      parsed.bass === lastParsed.bass
    ) {
      continue;
    }
    seen.add(symbol);
    lastSymbol = symbol;
    lastBeat = startBeat;
    lastParsed = parsed;
    out.push({
      id: `sym-${anchorId}`,
      measureIndex: mIdx,
      startBeat,
      symbol,
      width: estimateChordSymbolWidth(symbol, fontSize),
    });
  }

  return out;
}

function buildBalancedSystemLines(
  prepared: readonly PreparedMeasure[],
  firstSystemHeaderW: number,
  subSystemHeaderW: number,
  firstIndent: number,
  targetSystemLocalWidth: number,
): number[][] {
  const n = prepared.length;
  if (n === 0) return [];
  if (n === 1) return [[0]];

  const inlineSigExtra = 26;
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    prefix[i + 1] = prefix[i] + prepared[i].minWidth;
  }

  const dp = new Float64Array(n + 1);
  const next = new Int32Array(n + 1);
  dp.fill(Infinity);
  dp[n] = 0;

  for (let i = n - 1; i >= 0; i--) {
    const isFirstCandidate = i === 0;
    const availForFirst = targetSystemLocalWidth - firstIndent - firstSystemHeaderW;
    const availForSub = targetSystemLocalWidth - subSystemHeaderW;

    for (let j = i + 1; j <= n; j++) {
      const mFirst = prepared[i].spec;
      const firstBarHasChange = !isFirstCandidate && Boolean(mFirst.timeSignatureChange);
      const avail = isFirstCandidate
        ? availForFirst
        : availForSub - (firstBarHasChange ? inlineSigExtra : 0);
      const used = prefix[j] - prefix[i];
      if (j > i + 1 && used > avail) break;

      const fill = Math.min(1, used / Math.max(1, avail));
      const isLastLine = j === n;
      let cost: number;
      if (isLastLine) {
        // Allow relaxed final system, gently discouraging lonely 1-bar stubs.
        const stubPenalty = fill < 0.28 ? (0.28 - fill) * 2.2 : 0;
        cost = (1 - fill) * (1 - fill) * 0.24 + stubPenalty;
      } else {
        const slack = 1 - fill;
        cost = slack * slack + 0.015;
      }

      const totalCost = cost + dp[j];
      if (totalCost < dp[i]) {
        dp[i] = totalCost;
        next[i] = j;
      }
    }
  }

  // Reconstruct while ensuring system 0 uses first-line header budget accurately.
  // Run a forward-safe check if index 0 had slightly narrower/wider header than later lines.
  const lines: number[][] = [];
  let cursor = 0;
  while (cursor < n) {
    const end = next[cursor] > cursor ? next[cursor] : cursor + 1;
    const line: number[] = [];
    for (let k = cursor; k < end; k++) line.push(k);
    lines.push(line);
    cursor = end;
  }
  return lines;
}

function buildPageSystems(
  song: SongDefinition,
  options: A4ExportOptions,
): {
  systems: A4SystemLayout[];
  totalMeasures: number;
} {
  const preset = A4_DENSITY_PRESETS[options.density];
  const scale = preset.staffScale;
  const targetSystemLocalWidth = A4_CONTENT_WIDTH / scale;
  const activeNotes =
    options.handMode === 'both'
      ? song.notes
      : song.notes.filter((n) => n.hand === options.handMode);
  const { specs, boundaries, hasMeterChanges, startTimeSignature } = buildMeasureSpecs(song);
  const totalMeasures = specs.filter((m) => !m.isPickupStart).length;

  const badgeMode = options.noteBadgeMode;
  const showBadge = badgeMode !== 'none';
  const badgeFontSize = badgeMode === 'finger' ? 9.8 : badgeMode === 'jianpu' ? 9.0 : 8.2;
  const badgeLineGap = badgeMode === 'jianpu' ? 9.8 : badgeMode === 'finger' ? FINGER_LINE_GAP : 9.0;
  const chordSymFontSize = 11.5;

  const chordLookup = buildChordSymbolLookup(song.notes, song.keySignature, song.pedalEvents);
  const rawChordSymbols = options.showChords
    ? collectChordSymbols(chordLookup, boundaries, options.handMode, chordSymFontSize)
    : [];

  // Split notes across measure boundaries (and 6/8 dotted-quarter + quarter ties)
  const segments: SplitSegment[] = [];
  const segById = new Map<string, SplitSegment>();

  for (const note of activeNotes) {
    const start = note.startBeat;
    const end = note.startBeat + note.durationBeats;
    let cursor = start;
    let partIdx = 0;
    let prevSeg: SplitSegment | null = null;

    while (cursor < end - 0.005) {
      const mIdx = measureIndexOfBeat(cursor, boundaries);
      const barEnd = boundaries[mIdx + 1] ?? end;
      let segEnd = Math.min(end, barEnd);
      const mSpec = specs[mIdx];
      if (
        mSpec &&
        mSpec.timeSignature.denominator === 8 &&
        mSpec.timeSignature.numerator === 6
      ) {
        const relStart = cursor - mSpec.beat;
        const rawDur = segEnd - cursor;
        if (relStart <= 0.02 && rawDur >= 2.35 && rawDur <= 2.65) {
          segEnd = Math.min(segEnd, mSpec.beat + 1.5);
        }
      }
      const dur = segEnd - cursor;
      if (dur <= 0.005) break;

      const { diatonicStep, accidentalSymbol } = midiToDiatonicStaffStep(
        note.midi,
        song.keySignature,
        note.accidental,
      );
      const segId = `${note.id}__${partIdx}`;
      const seg: SplitSegment = {
        segId,
        note,
        startBeat: cursor,
        durationBeats: dur,
        measureIndex: mIdx,
        isContinuation: partIdx > 0,
        tieToNext: false,
        diatonicStep,
        accidentalSymbol: partIdx > 0 ? null : accidentalSymbol,
      };
      if (prevSeg) {
        prevSeg.tieToNext = true;
        prevSeg.tieToSegId = segId;
      }
      segments.push(seg);
      segById.set(segId, seg);
      prevSeg = seg;
      cursor = segEnd;
      partIdx++;
    }
  }

  // Per-(hand, measure) accidental memory
  const segsByHM = new Map<string, SplitSegment[]>();
  for (const seg of segments) {
    const k = `${seg.note.hand}:${seg.measureIndex}`;
    const arr = segsByHM.get(k);
    if (arr) arr.push(seg);
    else segsByHM.set(k, [seg]);
  }
  for (const mSegs of segsByHM.values()) {
    const memory = new Map<number, AccidentalSymbol>();
    mSegs.sort((a, b) => a.startBeat - b.startBeat || a.diatonicStep - b.diatonicStep);
    for (const seg of mSegs) {
      seg.accidentalSymbol = resolveMeasureAccidental({
        midi: seg.note.midi,
        diatonicStep: seg.diatonicStep,
        rawSymbol: seg.accidentalSymbol,
        isContinuation: seg.isContinuation,
        keySignature: song.keySignature,
        measureMemory: memory,
      });
    }
  }

  // Group into chords (honoring rolled chords)
  const rolledAnchorByNoteId = detectRolledChordAnchors(
    activeNotes,
    (b) => measureIndexOfBeat(b, boundaries),
  );
  const groupMap = new Map<string, SplitSegment[]>();
  const rolledGroupKeys = new Set<string>();
  for (const seg of segments) {
    const rolledAnchor = !seg.isContinuation ? rolledAnchorByNoteId.get(seg.note.id) : undefined;
    const groupBeat = rolledAnchor ?? seg.startBeat;
    const beatKey = Math.round(groupBeat * 100);
    const key = `${seg.note.hand}:${beatKey}`;
    if (rolledAnchor !== undefined) rolledGroupKeys.add(key);
    const arr = groupMap.get(key);
    if (arr) arr.push(seg);
    else groupMap.set(key, [seg]);
  }

  const defaultBeamUnit = getMeasureBeamUnit(startTimeSignature, true);
  const pickup = song.pickupBeats ?? 0;
  const shiftResult = options.showShiftAndCrossover
    ? detectHandPositionShifts(activeNotes, options.handMode)
    : null;

  const rawChords: RawChordSpec[] = [];
  for (const [key, segs] of groupMap.entries()) {
    segs.sort((a, b) => a.diatonicStep - b.diatonicStep);
    const hand = segs[0].note.hand;
    const startBeat = Math.min(...segs.map((s) => s.startBeat));
    const maxOrigStart = Math.max(...segs.map((s) => s.startBeat));
    const isRolled =
      rolledGroupKeys.has(key) && segs.length >= 2 && maxOrigStart - startBeat > 0.025;
    const mIdx = segs[0].measureIndex;
    const minDur = Math.min(
      ...segs.map((s) => s.durationBeats + (s.startBeat - startBeat)),
    );
    const { isHollow, hasStem, hasDot, flags } = classifyA4DurationBeats(minDur);
    const midStep = hand === 'right' ? 6 : -6;
    const avgStep = segs.reduce((acc, s) => acc + s.diatonicStep, 0) / segs.length;
    const stemDir: 1 | -1 = avgStep >= midStep ? 1 : -1;

    const headOffsets = computeChordNoteheadOffsets(
      segs.map((s) => s.diatonicStep),
      stemDir,
      A4_NOTEHEAD_SECOND_OFFSET_PX,
      true,
    );
    const clefForAcc = hand === 'right' ? 'treble' : 'bass';
    const hasLedger = segs.some((s) => computeLedgerLines(s.diatonicStep, clefForAcc).length > 0);
    const hasAnyAccidental = segs.some((s) => Boolean(s.accidentalSymbol));
    const tempBaseYs = segs.map((s) =>
      staffStepToY(s.diatonicStep, 0, clefForAcc, A4_STEP_PX),
    );
    const { accidentalOffsets, maxLeftAccReach } = packChordAccidentals2D(
      segs.map((s, idx) => ({
        baseY: tempBaseYs[idx],
        headOffsetX: headOffsets[idx],
        hasAccidental: Boolean(s.accidentalSymbol),
      })),
      {
        defaultOffset: hasLedger ? -15.5 : -13.2,
        columnSpacing: 9.8,
        glyphHalfHeight: 7.8,
      },
    );
    const arrangedSegs = segs.map((s, idx) => ({
      ...s,
      headOffsetX: headOffsets[idx],
      accidentalOffsetX: accidentalOffsets[idx],
    }));

    const hasCrossover =
      options.showShiftAndCrossover && arrangedSegs.some((s) => Boolean(s.note.isCrossover));
    const hasShift =
      Boolean(shiftResult) &&
      arrangedSegs.some((s) => !s.isContinuation && shiftResult!.shiftedNoteIds.has(s.note.id));

    const badgeLines: string[] = (() => {
      if (!showBadge) return [];
      if (badgeMode === 'finger') return fingerBadgeLines(arrangedSegs);
      if (arrangedSegs[0].isContinuation) return [];
      if (options.showChords) {
        const activeChordMap =
          options.handMode === 'both' ? chordLookup.byNoteId : chordLookup.singleHandByNoteId;
        if (arrangedSegs.some((s) => !s.isContinuation && activeChordMap.has(s.note.id))) {
          return [];
        }
      }
      const uniquePcs = new Set(arrangedSegs.map((s) => s.note.midi % 12));
      if (uniquePcs.size >= 3) {
        const highestSeg = arrangedSegs.reduce((best, cur) =>
          cur.note.midi > best.note.midi ? cur : best,
        );
        const topLabel = formatNoteBadgeText(
          highestSeg.note.midi,
          highestSeg.note.finger,
          badgeMode,
          song.keySignature,
          options.solfegeSystem,
          highestSeg.note.accidental,
        );
        return topLabel ? [topLabel] : [];
      }
      const labels: string[] = [];
      for (let i = arrangedSegs.length - 1; i >= 0; i--) {
        const { note } = arrangedSegs[i];
        if (arrangedSegs.length > 2 && !uniquePcs.delete(note.midi % 12)) continue;
        const label = formatNoteBadgeText(
          note.midi,
          note.finger,
          badgeMode,
          song.keySignature,
          options.solfegeSystem,
          note.accidental,
        );
        if (label && !labels.includes(label)) labels.push(label);
      }
      return labels;
    })();

    let minHeadX = -6.0;
    let maxHeadX = 6.0;
    const clef = hand === 'right' ? 'treble' : 'bass';
    for (const s of arrangedSegs) {
      const segHasLedger = computeLedgerLines(s.diatonicStep, clef).length > 0;
      minHeadX = Math.min(minHeadX, s.headOffsetX - (segHasLedger ? 9.5 : 6.2));
      maxHeadX = Math.max(maxHeadX, s.headOffsetX + (segHasLedger ? 9.5 : 6.2));
    }
    // Account for potential stemDir flip during beaming shifting a second-interval head left/right.
    const maxHeadCenterX = Math.max(...arrangedSegs.map((s) => s.headOffsetX));
    const hasSecondInterval = arrangedSegs.some(
      (s, i) => i > 0 && Math.abs(s.diatonicStep - arrangedSegs[i - 1].diatonicStep) === 1,
    );
    const worstLeftHeadX = hasSecondInterval
      ? Math.min(minHeadX, -A4_NOTEHEAD_SECOND_OFFSET_PX - (hasLedger ? 9.5 : 6.2))
      : minHeadX;
    const arpeggioOffset = isRolled
      ? Math.min(minHeadX, -maxLeftAccReach) - 4.5
      : undefined;
    const badgeHalfW = estimateBadgeWidth(badgeLines, badgeFontSize) * 0.5;
    const shiftHalfW = hasShift && badgeMode === 'finger' ? 7.5 : 0;
    const crossHalfW = hasCrossover ? 12.0 : 0;
    const accLeft = hasAnyAccidental ? maxLeftAccReach + 2 : maxLeftAccReach;
    const leftExtent = Math.max(
      -worstLeftHeadX,
      accLeft,
      arpeggioOffset !== undefined ? -arpeggioOffset + 3.5 : 0,
      badgeHalfW + (shiftHalfW ? 2 : 0),
      shiftHalfW,
      crossHalfW,
    );
    const worstRightHeadX = hasSecondInterval
      ? Math.max(maxHeadCenterX, A4_NOTEHEAD_SECOND_OFFSET_PX)
      : maxHeadCenterX;
    const rightExtent = Math.max(
      maxHeadX,
      hasDot ? worstRightHeadX + 13.0 : 0,
      badgeHalfW + (shiftHalfW ? 2 : 0),
      shiftHalfW,
      crossHalfW,
    );

    const measure = specs[mIdx];
    const beamUnit =
      !hasMeterChanges || !measure
        ? defaultBeamUnit
        : getMeasureBeamUnit(measure.timeSignature, true);
    const relBeat =
      hasMeterChanges && measure
        ? Math.max(0, startBeat - measure.beat)
        : pickup > 0 && startBeat >= pickup
          ? startBeat - pickup
          : startBeat;
    const beatBucket = Math.floor((relBeat + 1e-6) / beamUnit);
    const beamGroupKey = flags > 0 ? `${hand}:${mIdx}:${beatBucket}` : null;

    rawChords.push({
      key,
      hand,
      startBeat,
      durationBeats: minDur,
      measureIndex: mIdx,
      beamGroupKey,
      stemDir,
      hasStem,
      isHollow,
      hasDot,
      flags,
      isRolled,
      hasCrossover,
      hasShift,
      hasLedger,
      hasAnyAccidental,
      segments: arrangedSegs,
      badgeLines,
      leftExtent,
      rightExtent,
      arpeggioOffset,
    });
  }

  rawChords.sort((a, b) => a.startBeat - b.startBeat || (a.hand === 'right' ? -1 : 1));

  // Detect 16th-note triplets (3 equal notes inside a 0.5-beat window with 0.145..0.188 step spacing).
  const rawByHM = new Map<string, RawChordSpec[]>();
  for (const c of rawChords) {
    const k = `${c.hand}:${c.measureIndex}`;
    const arr = rawByHM.get(k);
    if (arr) arr.push(c);
    else rawByHM.set(k, [c]);
  }
  for (const hmChords of rawByHM.values()) {
    const mSpec = specs[hmChords[0].measureIndex];
    if (!mSpec) continue;
    const windowCount = Math.floor((mSpec.endBeat - mSpec.beat + 1e-4) / 0.5);
    for (let w = 0; w < windowCount; w++) {
      const ws = mSpec.beat + w * 0.5;
      const we = ws + 0.5;
      const winChords = hmChords.filter(
        (c) => c.startBeat >= ws - 0.025 && c.startBeat < we - 0.025,
      );
      if (winChords.length !== 3) continue;
      if (Math.abs(winChords[0].startBeat - ws) > 0.04) continue;
      const step1 = winChords[1].startBeat - winChords[0].startBeat;
      const step2 = winChords[2].startBeat - winChords[1].startBeat;
      if (
        step1 >= 0.145 &&
        step1 <= 0.188 &&
        step2 >= 0.145 &&
        step2 <= 0.188 &&
        winChords.every((c) => c.durationBeats < 0.21 && !c.isHollow)
      ) {
        const tKey = `${winChords[0].hand}:${mSpec.measureIndex}:t16:${w}`;
        for (const c of winChords) {
          c.tuplet = 3;
          c.flags = 2;
          c.hasDot = false;
          c.hasStem = true;
          c.beamGroupKey = tKey;
        }
      }
    }
  }

  // Build rests
  const rawRests = options.showRests
    ? buildRestsForMeasures(specs, activeNotes, options.handMode)
    : [];

  // Bucket per measure & compute spring-rod spacing
  const chordsByMeasure = new Map<number, RawChordSpec[]>();
  for (const c of rawChords) {
    const arr = chordsByMeasure.get(c.measureIndex);
    if (arr) arr.push(c);
    else chordsByMeasure.set(c.measureIndex, [c]);
  }
  const restsByMeasure = new Map<number, RawRestSpec[]>();
  for (const r of rawRests) {
    const arr = restsByMeasure.get(r.measureIndex);
    if (arr) arr.push(r);
    else restsByMeasure.set(r.measureIndex, [r]);
  }
  const symbolsByMeasure = new Map<number, RawChordSymbolSpec[]>();
  for (const s of rawChordSymbols) {
    const arr = symbolsByMeasure.get(s.measureIndex);
    if (arr) arr.push(s);
    else symbolsByMeasure.set(s.measureIndex, [s]);
  }

  // Track which chords will be beamed so unbeamed up-stem flags get right-side clearance
  const beamedKeysPreview = new Set<string>();
  const chordsByHM = new Map<string, RawChordSpec[]>();
  for (const c of rawChords) {
    const k = `${c.hand}:${c.measureIndex}`;
    const arr = chordsByHM.get(k);
    if (arr) arr.push(c);
    else chordsByHM.set(k, [c]);
  }
  for (const hmChords of chordsByHM.values()) {
    let activeKey: string | null = null;
    let activeRun: RawChordSpec[] = [];
    let prevEnd = -Infinity;
    const flush = () => {
      if (activeKey && activeRun.length >= 2) {
        for (const r of activeRun) beamedKeysPreview.add(r.key);
      }
      activeKey = null;
      activeRun = [];
    };
    for (const c of hmChords) {
      if (!c.beamGroupKey || c.flags === 0) {
        flush();
        prevEnd = -Infinity;
        continue;
      }
      if (activeKey === c.beamGroupKey && c.startBeat - prevEnd < (options.showRests ? 0.24 : 0.45)) {
        activeRun.push(c);
      } else {
        flush();
        activeKey = c.beamGroupKey;
        activeRun = [c];
      }
      const maxDur = Math.max(...c.segments.map((s) => s.durationBeats));
      prevEnd = Math.max(prevEnd, c.startBeat + maxDur);
    }
    flush();
  }

  const prepared: PreparedMeasure[] = specs.map((spec) => {
    const mChords = chordsByMeasure.get(spec.measureIndex) ?? [];
    const mRests = restsByMeasure.get(spec.measureIndex) ?? [];
    const mSymbols = symbolsByMeasure.get(spec.measureIndex) ?? [];
    const colMap = new Map<number, MeasureColumn>();

    const ensureCol = (beat: number): MeasureColumn => {
      const beatKey = Math.round(beat * 100);
      let col = colMap.get(beatKey);
      if (!col) {
        col = { beatKey, beat, leftExtent: 6, rightExtent: 6, localX: 0 };
        colMap.set(beatKey, col);
      }
      return col;
    };

    for (const c of mChords) {
      const col = ensureCol(c.startBeat);
      const isBeamed = beamedKeysPreview.has(c.key);
      const flagExtra = !isBeamed && c.flags > 0 && c.stemDir === -1 ? 9.5 : 0;
      col.leftExtent = Math.max(col.leftExtent, c.leftExtent);
      col.rightExtent = Math.max(col.rightExtent, c.rightExtent, 6 + flagExtra);
    }
    for (const r of mRests) {
      if (r.centeredInMeasure) continue;
      const col = ensureCol(r.startBeat);
      col.leftExtent = Math.max(col.leftExtent, 7);
      col.rightExtent = Math.max(col.rightExtent, r.hasDot ? 13 : 8);
    }

    const columns = [...colMap.values()].sort((a, b) => a.beat - b.beat);
    const sigPad = spec.timeSignatureChange ? 34 : 0;
    const firstLeft = columns.length > 0 ? columns[0].leftExtent : 8;
    const lastRight = columns.length > 0 ? columns[columns.length - 1].rightExtent : 8;
    const leadPad = Math.max(16, firstLeft + 10) + sigPad;
    const trailPad = Math.max(15, lastRight + 9);

    let minWidth: number;
    if (columns.length === 0) {
      minWidth = Math.max(58, (spec.endBeat - spec.beat) * 26) + sigPad;
    } else {
      let x = leadPad;
      columns[0].localX = x;
      for (let i = 1; i < columns.length; i++) {
        const prev = columns[i - 1];
        const cur = columns[i];
        const dt = Math.max(0.06, cur.beat - prev.beat);
        const opticalGap = Math.max(
          prev.rightExtent + cur.leftExtent + 4.8,
          Math.sqrt(dt) * preset.springUnit,
        );
        x += opticalGap;
        cur.localX = x;
      }
      const trailingGap = Math.max(
        trailPad,
        Math.sqrt(Math.max(0.06, spec.endBeat - columns[columns.length - 1].beat)) *
          preset.springUnit *
          0.62,
      );
      minWidth = Math.max(58 + sigPad, x + trailingGap);
    }

    const beatToLocalX = (beat: number, scaleX = 1): number => {
      const clampedBeat = Math.max(spec.beat, Math.min(spec.endBeat, beat));
      if (columns.length === 0) {
        const ratio =
          (clampedBeat - spec.beat) / Math.max(1e-4, spec.endBeat - spec.beat);
        return (sigPad + ratio * (minWidth - sigPad)) * scaleX;
      }
      if (clampedBeat <= columns[0].beat + 1e-6) {
        if (columns[0].beat <= spec.beat + 1e-6) {
          return columns[0].localX * scaleX;
        }
        const span = Math.max(1e-4, columns[0].beat - spec.beat);
        const t = Math.max(0, (clampedBeat - spec.beat) / span);
        const startAnchor = sigPad + 6;
        return (startAnchor + t * (columns[0].localX - startAnchor)) * scaleX;
      }
      for (let i = 0; i < columns.length - 1; i++) {
        const a = columns[i];
        const b = columns[i + 1];
        if (clampedBeat <= b.beat + 1e-6) {
          const t = (clampedBeat - a.beat) / Math.max(1e-4, b.beat - a.beat);
          return (a.localX + t * (b.localX - a.localX)) * scaleX;
        }
      }
      const last = columns[columns.length - 1];
      const span = Math.max(1e-4, spec.endBeat - last.beat);
      const t = Math.min(1, (clampedBeat - last.beat) / span);
      return (last.localX + t * (minWidth - last.localX)) * scaleX;
    };

    return {
      spec,
      chords: mChords,
      rests: mRests,
      symbols: mSymbols,
      columns,
      leadPad,
      trailPad,
      minWidth,
      beatToLocalX,
    };
  });

  // Key signature & header dimensions
  const keyAccCount = Math.abs(song.keySignature.sharps);
  const subSystemHeaderW = 46 + keyAccCount * 10.5 + 14;
  const firstSystemHeaderW = subSystemHeaderW + 24;
  const firstIndent = 16;

  const lineIndices = buildBalancedSystemLines(
    prepared,
    firstSystemHeaderW,
    subSystemHeaderW,
    firstIndent,
    targetSystemLocalWidth,
  );

  const measureToSystem = new Map<number, number>();
  const systemMeasureStartX = new Map<number, number>();
  const systemMeasureScaleX = new Map<number, number>();
  const systemMeasureBeatToX = new Map<number, (beat: number) => number>();
  const systemHeaderEndX: number[] = [];
  const systemLocalWidths: number[] = [];

  for (let sysIdx = 0; sysIdx < lineIndices.length; sysIdx++) {
    const line = lineIndices[sysIdx];
    const isFirst = sysIdx === 0;
    const indent = isFirst ? firstIndent : 0;
    const availTotal = targetSystemLocalWidth - indent;
    const baseHeaderW = isFirst ? firstSystemHeaderW : subSystemHeaderW;
    const firstBarHasInlineChange =
      !isFirst && Boolean(prepared[line[0]].spec.timeSignatureChange);
    const headerW = baseHeaderW + (firstBarHasInlineChange ? 26 : 0);
    const availBarsW = Math.max(120, availTotal - headerW);
    const sumMinW = line.reduce((acc, idx) => acc + prepared[idx].minWidth, 0);
    const isLast = sysIdx === lineIndices.length - 1;
    const rawRatio = availBarsW / Math.max(1, sumMinW);
    const scaleX = isLast ? Math.min(1.42, Math.max(0.5, rawRatio)) : Math.max(0.45, rawRatio);
    // Keep very extreme single bars inside the right margin
    const clampedScaleX = sumMinW * scaleX > availBarsW + 0.5 ? availBarsW / sumMinW : scaleX;

    let x = headerW;
    for (const mArrIdx of line) {
      const pm = prepared[mArrIdx];
      const mStartX = x;
      measureToSystem.set(pm.spec.measureIndex, sysIdx);
      systemMeasureStartX.set(pm.spec.measureIndex, mStartX);
      systemMeasureScaleX.set(pm.spec.measureIndex, clampedScaleX);
      systemMeasureBeatToX.set(
        pm.spec.measureIndex,
        (beat: number) => mStartX + pm.beatToLocalX(beat, clampedScaleX),
      );
      x += pm.minWidth * clampedScaleX;
    }

    systemHeaderEndX.push(headerW);
    systemLocalWidths.push(
      isLast ? Math.min(availTotal, x) : availTotal,
    );
  }

  // Global chord position lookup for ties/crossovers
  const chordRenderByKey = new Map<
    string,
    { sysIdx: number; chord: A4ChordLayout }
  >();
  const segPosById = new Map<
    string,
    { sysIdx: number; nx: number; segIdx: number; chordSegYs: number[]; stemDir: 1 | -1; diatonicStep: number; hand: Hand; localRelY: number }
  >();

  // Simplify dense performance-derived dynamics once for sheet display
  const displayDynamics = options.showDynamics
    ? simplifyDisplayDynamics(song.dynamics, getBeatsPerMeasure(startTimeSignature))
    : [];

  // First pass per system: determine bassTopY dynamically from treble descent + bass ascent
  const systems: A4SystemLayout[] = [];
  for (let sysIdx = 0; sysIdx < lineIndices.length; sysIdx++) {
    const line = lineIndices[sysIdx];
    const isFirst = sysIdx === 0;
    const indent = isFirst ? firstIndent : 0;
    const headerEndX = systemHeaderEndX[sysIdx];
    const localWidth = systemLocalWidths[sysIdx];
    const firstPm = prepared[line[0]];
    const showInitialTimeSig = isFirst || Boolean(firstPm.spec.timeSignatureChange);
    const initialTimeSig = firstPm.spec.timeSignature;
    const keySigX = 44;
    const clefX = 12;
    const initialTimeSigX = isFirst
      ? headerEndX - 18
      : headerEndX - 16;

    // Collect measures' chords/rests/symbols in this system
    const sysChordsRaw: RawChordSpec[] = [];
    const sysRestsRaw: RawRestSpec[] = [];
    const sysSymbolsRaw: RawChordSymbolSpec[] = [];
    let sysStartBeat = Infinity;
    let sysEndBeat = -Infinity;
    for (const mArrIdx of line) {
      const pm = prepared[mArrIdx];
      sysStartBeat = Math.min(sysStartBeat, pm.spec.beat);
      sysEndBeat = Math.max(sysEndBeat, pm.spec.endBeat);
      sysChordsRaw.push(...pm.chords);
      sysRestsRaw.push(...pm.rests);
      sysSymbolsRaw.push(...pm.symbols);
    }

    const sysHasDynamics =
      options.showDynamics &&
      displayDynamics.some((d) => d.beat >= sysStartBeat - 0.02 && d.beat < sysEndBeat - 0.001);

    // Precompute beam tip extremes in each hand's own staff-local coordinates (staffTopY = 0)
    // so inter-staff clearance and dynamics centering always clear actual beams and stems.
    const preBeamsByHM = new Map<string, RawChordSpec[]>();
    for (const c of sysChordsRaw) {
      const k = `${c.hand}:${c.measureIndex}`;
      const arr = preBeamsByHM.get(k);
      if (arr) arr.push(c);
      else preBeamsByHM.set(k, [c]);
    }
    const splitBeamGap = options.showRests ? 0.24 : 0.45;
    let trebleMaxRelY = 42;
    let bassMinRelY = -2;
    for (const c of sysChordsRaw) {
      const clef = c.hand === 'right' ? 'treble' : 'bass';
      const relYs = c.segments.map((s) => staffStepToY(s.diatonicStep, 0, clef, A4_STEP_PX));
      const stemLen = beamedKeysPreview.has(c.key)
        ? (c.flags >= 3 ? PIANO_BEAM.tripleStem : PIANO_BEAM.stem)
        : (c.flags >= 3 ? 40 : c.flags > 0 ? 35 : 25);
      if (c.hand === 'right') {
        const bottom = Math.max(...relYs);
        trebleMaxRelY = Math.max(
          trebleMaxRelY,
          bottom + (c.hasStem && c.stemDir === 1 ? stemLen + 2 : 8),
        );
      } else {
        const top = Math.min(...relYs);
        bassMinRelY = Math.min(
          bassMinRelY,
          top - (c.hasStem && c.stemDir === -1 ? stemLen + 2 : 8),
        );
      }
    }
    // Refine with actual beamed stem tips in staff-local coordinates
    for (const hmList of preBeamsByHM.values()) {
      const hand = hmList[0].hand;
      const clef = hand === 'right' ? 'treble' : 'bass';
      const mStartBeat = specs[hmList[0].measureIndex]?.beat ?? 0;
      let activeKey: string | null = null;
      let activeRun: RawChordSpec[] = [];
      let prevEnd = -Infinity;
      const flushPre = () => {
        if (activeKey && activeRun.length >= 2) {
          const geom = solveBeamGroupGeometry(
            activeRun.map((r) => ({
              x: systemMeasureBeatToX.get(r.measureIndex)!(r.startBeat),
              stemDir: r.stemDir,
              flags: r.flags,
              noteYs: r.segments.map((s) => staffStepToY(s.diatonicStep, 0, clef, A4_STEP_PX)),
              ledgersY: r.segments.flatMap((s) =>
                computeLedgerLines(s.diatonicStep, clef).map((ls) =>
                  staffStepToY(ls, 0, clef, A4_STEP_PX),
                ),
              ),
              diatonicSteps: r.segments.map((s) => s.diatonicStep),
              startBeat: r.startBeat,
            })),
            0,
            mStartBeat,
          );
          const hasTupletLabel = activeRun.every((r) => r.tuplet === 3);
          const tupletExtra = hasTupletLabel ? 14 : 0;
          const extra = Math.ceil(PIANO_BEAM.gap * (geom.tertiary.length ? 2 : geom.secondary.length ? 1 : 0));
          if (hand === 'right' && geom.stemDir === 1) {
            trebleMaxRelY = Math.max(
              trebleMaxRelY,
              Math.max(geom.primary.y1, geom.primary.y2) + extra + tupletExtra + 4,
            );
          } else if (hand === 'left' && geom.stemDir === -1) {
            bassMinRelY = Math.min(
              bassMinRelY,
              Math.min(geom.primary.y1, geom.primary.y2) - extra - tupletExtra - 4,
            );
          }
        }
        activeKey = null;
        activeRun = [];
      };
      for (const item of hmList) {
        if (!item.beamGroupKey || item.flags === 0) {
          flushPre();
          prevEnd = -Infinity;
          continue;
        }
        if (activeKey === item.beamGroupKey && item.startBeat - prevEnd < splitBeamGap) {
          activeRun.push(item);
        } else {
          flushPre();
          activeKey = item.beamGroupKey;
          activeRun = [item];
        }
        const maxDur = Math.max(...item.segments.map((s) => s.durationBeats));
        prevEnd = Math.max(prevEnd, item.startBeat + maxDur);
      }
      flushPre();
    }

    const interStaffGap = sysHasDynamics ? 24 : 14;
    const bassTopY = Math.max(88, Math.ceil(trebleMaxRelY - bassMinRelY + interStaffGap));
    const bassBottomY = bassTopY + A4_STAFF_HEIGHT;
    const dynamicsMidY = Math.round((trebleMaxRelY + (bassTopY + bassMinRelY)) * 0.5 + 4);

    // Build chords with exact local X & Y
    const chords: A4ChordLayout[] = [];
    const chordByKey = new Map<string, A4ChordLayout>();
    for (const c of sysChordsRaw) {
      const beatToX = systemMeasureBeatToX.get(c.measureIndex)!;
      const x = beatToX(c.startBeat);
      const staffTop = c.hand === 'right' ? A4_TREBLE_TOP_Y : bassTopY;
      const clef = c.hand === 'right' ? 'treble' : 'bass';
      const segs: A4NoteHeadLayout[] = c.segments.map((s) => {
        const y = staffStepToY(s.diatonicStep, staffTop, clef, A4_STEP_PX);
        const ledgersY = computeLedgerLines(s.diatonicStep, clef).map((ls) =>
          staffStepToY(ls, staffTop, clef, A4_STEP_PX),
        );
        return {
          segId: s.segId,
          noteId: s.note.id,
          diatonicStep: s.diatonicStep,
          accidentalSymbol: s.accidentalSymbol,
          headOffsetX: s.headOffsetX,
          accidentalOffsetX: s.accidentalOffsetX,
          y,
          ledgersY,
          isContinuation: s.isContinuation,
        };
      });
      const ys = segs.map((s) => s.y);
      const topY = Math.min(...ys);
      const bottomY = Math.max(...ys);
      const stemX = c.stemDir === -1 ? x + 5.15 : x - 5.15;
      const stemBaseY = c.stemDir === -1 ? bottomY : topY;
      const stemLen = beamedKeysPreview.has(c.key)
        ? (c.flags >= 3 ? PIANO_BEAM.tripleStem : PIANO_BEAM.stem)
        : (c.flags >= 3 ? 40 : c.flags > 0 ? 35 : 25);
      const stemTipY =
        c.stemDir === -1
          ? Math.min(topY - stemLen, staffTop + 20)
          : Math.max(bottomY + stemLen, staffTop + 20);
      const arpeggioX =
        c.isRolled && c.arpeggioOffset !== undefined ? x + c.arpeggioOffset : undefined;

      const chordLayout: A4ChordLayout = {
        key: c.key,
        hand: c.hand,
        startBeat: c.startBeat,
        measureIndex: c.measureIndex,
        x,
        stemDir: c.stemDir,
        stemX,
        stemBaseY,
        stemTipY,
        hasStem: c.hasStem,
        isHollow: c.isHollow,
        hasDot: c.hasDot,
        dots: computeChordDots(segs, x, c.hasDot),
        mergedLedgers: computeMergedLedgers(segs, x),
        tuplet: c.tuplet,
        flags: c.flags,
        isBeamed: false,
        segments: segs,
        isRolled: c.isRolled,
        arpeggioX,
        hasCrossover: c.hasCrossover,
        hasShift: c.hasShift,
        badgeLines: c.badgeLines,
        badgeAnchorY: 0,
        crossoverY: 0,
      };
      chords.push(chordLayout);
      chordByKey.set(c.key, chordLayout);
      chordRenderByKey.set(c.key, { sysIdx, chord: chordLayout });
    }

    // Build beam groups per (hand, measure) inside this system
    const sysChordsByHM = new Map<string, { raw: RawChordSpec; layout: A4ChordLayout }[]>();
    for (let i = 0; i < sysChordsRaw.length; i++) {
      const raw = sysChordsRaw[i];
      const layout = chords[i];
      const k = `${raw.hand}:${raw.measureIndex}`;
      const arr = sysChordsByHM.get(k);
      if (arr) arr.push({ raw, layout });
      else sysChordsByHM.set(k, [{ raw, layout }]);
    }

    const beams: A4BeamLayout[] = [];
    for (const items of sysChordsByHM.values()) {
      let activeKey: string | null = null;
      let activeRun: { raw: RawChordSpec; layout: A4ChordLayout }[] = [];
      let prevEnd = -Infinity;
      let runIdx = 0;

      const flush = () => {
        if (activeKey && activeRun.length >= 2) {
          const staffTop = activeRun[0].layout.hand === 'right' ? A4_TREBLE_TOP_Y : bassTopY;
          const mStartBeat = specs[activeRun[0].raw.measureIndex]?.beat ?? 0;
          const geom = solveBeamGroupGeometry(
            activeRun.map((it) => ({
              x: it.layout.x,
              stemDir: it.layout.stemDir,
              flags: it.layout.flags,
              noteYs: it.layout.segments.map((s) => s.y),
              ledgersY: it.layout.segments.flatMap((s) => s.ledgersY),
              diatonicSteps: it.layout.segments.map((s) => s.diatonicStep),
              startBeat: it.raw.startBeat,
            })),
            staffTop,
            mStartBeat,
          );

          for (let i = 0; i < activeRun.length; i++) {
            const { raw, layout: cl } = activeRun[i];
            const stemDirChanged = cl.stemDir !== geom.stemDir;
            cl.stemDir = geom.stemDir;
            cl.stemX = geom.stemXs[i];
            cl.stemBaseY = geom.stemBaseYs[i];
            cl.stemTipY = geom.stemTipYs[i];
            cl.isBeamed = true;
            if (stemDirChanged && cl.segments.length > 1) {
              const newHeadOffsets = computeChordNoteheadOffsets(
                cl.segments.map((s) => s.diatonicStep),
                geom.stemDir,
                A4_NOTEHEAD_SECOND_OFFSET_PX,
                true,
              );
              const { accidentalOffsets, maxLeftAccReach } = packChordAccidentals2D(
                cl.segments.map((s, idx) => ({
                  baseY: s.y,
                  headOffsetX: newHeadOffsets[idx],
                  hasAccidental: Boolean(s.accidentalSymbol),
                })),
                {
                  defaultOffset: raw.hasLedger ? -15.5 : -13.2,
                  columnSpacing: 9.8,
                  glyphHalfHeight: 7.8,
                },
              );
              let minHeadX = -6.0;
              for (let idx = 0; idx < cl.segments.length; idx++) {
                cl.segments[idx].headOffsetX = newHeadOffsets[idx];
                cl.segments[idx].accidentalOffsetX = accidentalOffsets[idx];
                minHeadX = Math.min(
                  minHeadX,
                  newHeadOffsets[idx] - (cl.segments[idx].ledgersY.length > 0 ? 9.5 : 6.2),
                );
              }
              cl.dots = computeChordDots(cl.segments, cl.x, cl.hasDot);
              cl.mergedLedgers = computeMergedLedgers(cl.segments, cl.x);
              if (cl.isRolled) {
                cl.arpeggioX = cl.x + Math.min(minHeadX, -maxLeftAccReach) - 4.5;
              }
            }
          }

          let tupletLabel: A4TupletLabelLayout | undefined;
          if (activeRun.length === 3 && activeRun.every((it) => it.layout.tuplet === 3)) {
            const midX = (geom.primary.x1 + geom.primary.x2) * 0.5;
            const midY = (geom.primary.y1 + geom.primary.y2) * 0.5;
            tupletLabel = {
              text: '3',
              x: midX,
              y: geom.stemDir === -1 ? midY - 6 : midY + 12.5,
              stemDir: geom.stemDir,
            };
          }

          beams.push({
            key: `${activeKey}:${runIdx++}`,
            hand: activeRun[0].layout.hand,
            stemDir: geom.stemDir,
            primary: geom.primary,
            secondary: geom.secondary,
            tertiary: geom.tertiary,
            tupletLabel,
          });
        }
        activeKey = null;
        activeRun = [];
      };

      for (const item of items) {
        if (!item.raw.beamGroupKey || item.layout.flags === 0) {
          flush();
          prevEnd = -Infinity;
          continue;
        }
        if (
          activeKey === item.raw.beamGroupKey &&
          item.raw.startBeat - prevEnd < splitBeamGap
        ) {
          activeRun.push(item);
        } else {
          flush();
          activeKey = item.raw.beamGroupKey;
          activeRun = [item];
        }
        const maxDur = Math.max(...item.raw.segments.map((s) => s.durationBeats));
        prevEnd = Math.max(prevEnd, item.raw.startBeat + maxDur);
      }
      flush();
    }

    // Record segment coordinates for ties after beaming stabilizes stem directions
    for (const c of chords) {
      const ys = c.segments.map((s) => s.y);
      for (let i = 0; i < c.segments.length; i++) {
        const s = c.segments[i];
        segPosById.set(s.segId, {
          sysIdx,
          nx: c.x + s.headOffsetX,
          segIdx: i,
          chordSegYs: ys,
          stemDir: c.stemDir,
          diatonicStep: s.diatonicStep,
          hand: c.hand,
          localRelY: s.y,
        });
      }
    }

    // Compute badge & crossover anchors and vertical bounds
    let minTopY = A4_TREBLE_TOP_Y - 12;
    let maxBotY = bassBottomY + 14;
    for (const c of chords) {
      const topMostY = Math.min(...c.segments.map((s) => s.y));
      const botMostY = Math.max(...c.segments.map((s) => s.y));
      const extraStack = c.badgeLines.length > 1 ? (c.badgeLines.length - 1) * badgeLineGap : 0;
      const isShiftFinger = showBadge && badgeMode === 'finger' && c.hasShift;

      if (c.hand === 'right') {
        const stemTop = c.hasStem && c.stemDir === -1 ? c.stemTipY : topMostY;
        const obstacleTop = Math.min(A4_TREBLE_TOP_Y, topMostY - 4.5, stemTop);
        const shift = shiftFingerBadgeGeometry(c.hand, c.badgeLines, badgeFontSize, badgeLineGap, obstacleTop, 7, 6.5);
        const badgeAnchorY = isShiftFinger
          ? shift.anchorY
          : Math.min(A4_TREBLE_TOP_Y - 9, stemTop - 8);
        const topBadgeY = badgeAnchorY - extraStack;
        const visualTop =
          c.badgeLines.length > 0
            ? (isShiftFinger
              ? shift.visualTop
              : topBadgeY - badgeFontSize * 0.9)
            : Math.min(A4_TREBLE_TOP_Y - 6, stemTop - 4);
        const crossoverY = visualTop - 9;
        c.badgeAnchorY = badgeAnchorY;
        c.crossoverY = crossoverY;
        minTopY = Math.min(minTopY, topMostY - 9, stemTop - 7);
        if (c.hasCrossover) minTopY = Math.min(minTopY, crossoverY - 8);
        else if (c.badgeLines.length > 0) minTopY = Math.min(minTopY, visualTop - 5);
      } else {
        const stemBot = c.hasStem && c.stemDir === 1 ? c.stemTipY : botMostY;
        const obstacleBot = Math.max(bassBottomY, botMostY + 4.5, stemBot);
        const shift = shiftFingerBadgeGeometry(c.hand, c.badgeLines, badgeFontSize, badgeLineGap, obstacleBot, 7, 6.5);
        const badgeAnchorY = isShiftFinger
          ? shift.anchorY
          : Math.max(bassBottomY + 13, stemBot + 12);
        const botBadgeY = badgeAnchorY + extraStack;
        const visualBot =
          c.badgeLines.length > 0
            ? (isShiftFinger
              ? shift.visualBottom
              : botBadgeY + 4.5)
            : Math.max(bassBottomY + 6, stemBot + 5);
        const crossoverY = visualBot + 9.5;
        c.badgeAnchorY = badgeAnchorY;
        c.crossoverY = crossoverY;
        maxBotY = Math.max(maxBotY, botMostY + 10, stemBot + 8);
        if (c.hasCrossover) maxBotY = Math.max(maxBotY, crossoverY + 7);
        else if (c.badgeLines.length > 0) maxBotY = Math.max(maxBotY, visualBot + 4);
      }
    }

    for (const b of beams) {
      if (b.hand === 'right' && b.stemDir === -1) {
        minTopY = Math.min(minTopY, Math.min(b.primary.y1, b.primary.y2) - 8);
        if (b.tupletLabel) minTopY = Math.min(minTopY, b.tupletLabel.y - 10);
      } else if (b.hand === 'left' && b.stemDir === 1) {
        maxBotY = Math.max(maxBotY, Math.max(b.primary.y1, b.primary.y2) + 8);
        if (b.tupletLabel) maxBotY = Math.max(maxBotY, b.tupletLabel.y + 6);
      }
    }

    // Rests
    const rests: A4RestLayout[] = [];
    for (const r of sysRestsRaw) {
      const mStartX = systemMeasureStartX.get(r.measureIndex)!;
      const mScale = systemMeasureScaleX.get(r.measureIndex)!;
      const pm = prepared.find((p) => p.spec.measureIndex === r.measureIndex)!;
      const beatToX = systemMeasureBeatToX.get(r.measureIndex)!;
      const x = r.centeredInMeasure
        ? mStartX + (pm.minWidth * mScale) * 0.5
        : beatToX(r.startBeat);
      const y = (r.hand === 'right' ? A4_TREBLE_TOP_Y : bassTopY) + 20;
      rests.push({
        id: r.id,
        hand: r.hand,
        measureIndex: r.measureIndex,
        startBeat: r.startBeat,
        durationBeats: r.durationBeats,
        kind: r.kind,
        hasDot: r.hasDot,
        centeredInMeasure: r.centeredInMeasure,
        x,
        y,
      });
    }

    // Fermatas
    const fermatas: A4FermataLayout[] = [];
    for (let fi = 0; fi < (song.fermatas?.length ?? 0); fi++) {
      const f = song.fermatas![fi];
      if (f.beat < sysStartBeat - 0.02 || f.beat >= sysEndBeat - 0.001) continue;
      const mIdx = measureIndexOfBeat(f.beat, boundaries);
      const beatToX = systemMeasureBeatToX.get(mIdx);
      if (!beatToX) continue;
      const fx = beatToX(f.beat);
      const targetHand = f.hand ?? 'both';
      if (targetHand === 'right' || targetHand === 'both') {
        let topClear = A4_TREBLE_TOP_Y - 6;
        for (const c of chords) {
          if (c.hand === 'right' && Math.abs(c.startBeat - f.beat) < 0.06) {
            const topY = Math.min(...c.segments.map((s) => s.y));
            const stemTop = c.hasStem && c.stemDir === -1 ? c.stemTipY : topY;
            topClear = Math.min(topClear, stemTop - 6);
            if (c.hasCrossover) topClear = Math.min(topClear, c.crossoverY - 7);
            if (c.badgeLines.length) {
              const firstLine = c.badgeAnchorY - (c.badgeLines.length - 1) * badgeLineGap;
              topClear = Math.min(topClear, firstLine - badgeFontSize - 4);
            }
          }
        }
        const fy = Math.min(A4_TREBLE_TOP_Y - 12, topClear - 5);
        fermatas.push({ id: `fm-${sysIdx}-${fi}-r`, hand: 'right', x: fx, y: fy, inverted: false });
        minTopY = Math.min(minTopY, fy - 12);
      }
      if (targetHand === 'left' || targetHand === 'both') {
        let bassTop = bassTopY;
        for (const c of chords) {
          if (c.hand === 'left' && Math.abs(c.startBeat - f.beat) < 0.06) {
            const topY = Math.min(...c.segments.map((s) => s.y));
            const stemTop = c.hasStem && c.stemDir === -1 ? c.stemTipY : topY;
            bassTop = Math.min(bassTop, topY - 4, stemTop);
          }
        }
        fermatas.push({ id: `fm-${sysIdx}-${fi}-l`, hand: 'left', x: fx, y: Math.min(bassTopY - 5, bassTop - 4), inverted: false });
      }
    }

    // Dynamics (clamped away from barlines and spaced >= 18px apart)
    const dynamics: A4DynamicLayout[] = [];
    if (options.showDynamics) {
      for (let di = 0; di < displayDynamics.length; di++) {
        const d = displayDynamics[di];
        if (d.beat < sysStartBeat - 0.02 || d.beat >= sysEndBeat - 0.001) continue;
        const mIdx = measureIndexOfBeat(d.beat, boundaries);
        const beatToX = systemMeasureBeatToX.get(mIdx);
        if (!beatToX) continue;
        const mStartX = systemMeasureStartX.get(mIdx) ?? headerEndX;
        const dx = Math.max(mStartX + 12, Math.min(localWidth - 10, beatToX(d.beat)));
        let dy = dynamicsMidY;
        for (const fm of fermatas) {
          if (fm.hand === 'left' && Math.abs(fm.x - dx) < 16 && fm.y - 6 < dy + 4) {
            dy = Math.min(dy, fm.y - 10);
          }
        }
        dynamics.push({
          id: `dyn-${sysIdx}-${di}`,
          marking: d.marking,
          x: dx,
          y: Math.max(trebleMaxRelY + 11, Math.min(bassTopY + bassMinRelY - 5, dy)),
        });
      }
      dynamics.sort((a, b) => a.x - b.x);
      for (let i = 1; i < dynamics.length; i++) {
        if (dynamics[i].x < dynamics[i - 1].x + 18) {
          dynamics[i].x = Math.min(localWidth - 10, dynamics[i - 1].x + 18);
        }
      }
    }

    // Tempo labels
    const tempoLabels: A4TempoLabelLayout[] = [];
    for (let ti = 0; ti < (song.tempoChanges?.length ?? 0); ti++) {
      const tc = song.tempoChanges![ti];
      const label = tc.label?.trim();
      if (!label || tc.beat < sysStartBeat - 0.02 || tc.beat >= sysEndBeat - 0.001) continue;
      const mIdx = measureIndexOfBeat(tc.beat, boundaries);
      const beatToX = systemMeasureBeatToX.get(mIdx);
      if (!beatToX) continue;
      const tx = beatToX(tc.beat);
      const ty = minTopY - 6;
      tempoLabels.push({ id: `tmp-${sysIdx}-${ti}`, label, x: tx, y: ty });
      minTopY = Math.min(minTopY, ty - 12);
    }

    // Chord symbol rows above treble
    const chordSymbols: A4ChordSymbolLayout[] = [];
    if (sysSymbolsRaw.length > 0) {
      const rowEnds: number[] = [];
      const rowHeight = chordSymFontSize + 7;
      for (const s of sysSymbolsRaw) {
        const beatToX = systemMeasureBeatToX.get(s.measureIndex);
        if (!beatToX) continue;
        const half = s.width * 0.5;
        const x = Math.max(headerEndX + half, Math.min(localWidth - half - 2, beatToX(s.startBeat)));
        let row = 0;
        while (row < rowEnds.length && rowEnds[row] + 4 > x - half) row++;
        rowEnds[row] = x + half;
        chordSymbols.push({
          id: s.id,
          symbol: s.symbol,
          x,
          y: minTopY - 9 - row * rowHeight,
          width: s.width,
          fontSize: chordSymFontSize,
        });
      }
      if (rowEnds.length > 0) {
        minTopY = minTopY - 9 - (rowEnds.length - 1) * rowHeight - 12;
      }
    }

    // Editorial system-start measure numbers (on by default; anchored near the left edge above treble staff)
    const showMeasureNumbers = options.showMeasureNumbers !== false;
    const sysHasMeasureNumber =
      showMeasureNumbers && sysIdx > 0 && prepared[line[0]].spec.measureNumber > 0;
    let measureNumberY = A4_TREBLE_TOP_Y - 12;
    if (sysHasMeasureNumber) {
      for (const tl of tempoLabels) {
        if (tl.x < 42) {
          measureNumberY = Math.min(measureNumberY, tl.y - 12);
        }
      }
      for (const cs of chordSymbols) {
        if (cs.x - cs.width * 0.5 < 42) {
          measureNumberY = Math.min(measureNumberY, cs.y - cs.fontSize * 0.5 - 8);
        }
      }
      minTopY = Math.min(minTopY, measureNumberY - 10);
    }

    // Pedal slices for this system (snap written marks to nearby barlines/onsets without altering audio data)
    const pedals: A4PedalSliceLayout[] = [];
    const pedalY = maxBotY + 14;
    if (options.showPedal && song.pedalEvents.length > 0) {
      const onsetSet = new Set<number>();
      for (const c of sysChordsRaw) onsetSet.add(Math.round(c.startBeat * 1000) / 1000);
      const sysOnsets = [...onsetSet].sort((a, b) => a - b);

      const sysRawPedals: {
        pi: number;
        x1: number;
        x2Raw: number;
        isFirstSlice: boolean;
        isLastSlice: boolean;
      }[] = [];
      for (let pi = 0; pi < song.pedalEvents.length; pi++) {
        const p = song.pedalEvents[pi];
        const snappedStart = snapPedalBeat(p.startBeat, boundaries, sysOnsets, 0.06);
        const snappedEnd = snapPedalBeat(p.endBeat, boundaries, sysOnsets, 0.06);
        const dispStart = snappedEnd > snappedStart + 0.05 ? snappedStart : p.startBeat;
        const dispEnd = snappedEnd > snappedStart + 0.05 ? snappedEnd : p.endBeat;
        if (dispEnd <= sysStartBeat + 0.01 || dispStart >= sysEndBeat - 0.01) continue;
        const clampedStart = Math.max(sysStartBeat, dispStart);
        const clampedEnd = Math.min(sysEndBeat, dispEnd);
        const isFirstSlice = dispStart >= sysStartBeat - 0.01;
        const isLastSlice = dispEnd <= sysEndBeat + 0.01;
        const mStart = measureIndexOfBeat(clampedStart, boundaries);
        const mEnd = measureIndexOfBeat(Math.max(clampedStart, clampedEnd - 0.005), boundaries);
        const x1Raw = systemMeasureBeatToX.get(mStart)?.(clampedStart) ?? headerEndX + 4;
        const x1 = Math.max(headerEndX + 2, x1Raw);
        const x2Raw =
          clampedEnd >= sysEndBeat - 0.005
            ? localWidth - 2
            : (systemMeasureBeatToX.get(mEnd)?.(clampedEnd) ?? localWidth - 2);
        sysRawPedals.push({ pi, x1, x2Raw, isFirstSlice, isLastSlice });
      }

      for (let idx = 0; idx < sysRawPedals.length; idx++) {
        const cur = sysRawPedals[idx];
        const next = idx + 1 < sysRawPedals.length ? sysRawPedals[idx + 1] : null;
        let x2Limit = localWidth - 2;
        if (cur.isLastSlice) x2Limit = cur.x2Raw - 3;
        if (next && next.x1 - 3 < x2Limit) x2Limit = next.x1 - 3;
        const x2 = Math.max(cur.x1 + 6, Math.min(localWidth - 2, x2Limit));
        const width = x2 - cur.x1;
        const isCompactBracket = cur.isFirstSlice && width < A4_PEDAL_MIN_LABEL_SLICE_WIDTH;
        const showLabel = cur.isFirstSlice && !isCompactBracket;

        pedals.push({
          id: `ped-${sysIdx}-${cur.pi}`,
          x1: cur.x1,
          x2,
          y: pedalY,
          showLabel,
          hasReleaseHook: cur.isLastSlice,
          isCompactBracket,
        });
      }
      if (pedals.length > 0) maxBotY = pedalY + 12;
    }

    // Measures geometry
    const sysMeasures: A4SystemMeasureLayout[] = line.map((mArrIdx, posIdx) => {
      const pm = prepared[mArrIdx];
      const startX = systemMeasureStartX.get(pm.spec.measureIndex)!;
      const mScale = systemMeasureScaleX.get(pm.spec.measureIndex)!;
      const endX = startX + pm.minWidth * mScale;
      const isFinalMeasure = pm.spec.measureIndex === specs.length - 1;
      const showMeasureNumber =
        showMeasureNumbers && posIdx === 0 && pm.spec.measureNumber > 0 && sysIdx > 0;
      return {
        measureIndex: pm.spec.measureIndex,
        measureNumber: pm.spec.measureNumber,
        isPickupStart: pm.spec.isPickupStart,
        startBeat: pm.spec.beat,
        endBeat: pm.spec.endBeat,
        startX,
        endX,
        timeSignature: pm.spec.timeSignature,
        timeSignatureChange: posIdx === 0 && !isFirst ? undefined : pm.spec.timeSignatureChange,
        inlineSigX:
          posIdx > 0 && pm.spec.timeSignatureChange ? startX + 16 : undefined,
        showMeasureNumber,
        measureNumberX: posIdx === 0 && !isFirst ? 2 : startX + 3,
        isFinalMeasure,
      };
    });

    // Crossovers within this system
    const crossovers: A4CrossoverLayout[] = [];
    if (options.showShiftAndCrossover) {
      const crossNotes = activeNotes.filter(
        (n) => n.isCrossover && n.startBeat >= sysStartBeat - 0.02 && n.startBeat < sysEndBeat - 0.001,
      );
      for (let i = 0; i < crossNotes.length - 1; i++) {
        const a = crossNotes[i];
        const b = crossNotes[i + 1];
        if (a.hand === b.hand || b.startBeat - a.startBeat > 1.6) continue;
        const ma = measureIndexOfBeat(a.startBeat, boundaries);
        const mb = measureIndexOfBeat(b.startBeat, boundaries);
        const bta = systemMeasureBeatToX.get(ma);
        const btb = systemMeasureBeatToX.get(mb);
        if (!bta || !btb) continue;
        const ya = staffStepToY(
          midiToDiatonicStaffStep(a.midi, song.keySignature, a.accidental).diatonicStep,
          a.hand === 'right' ? A4_TREBLE_TOP_Y : bassTopY,
          a.hand === 'right' ? 'treble' : 'bass',
          A4_STEP_PX,
        );
        const yb = staffStepToY(
          midiToDiatonicStaffStep(b.midi, song.keySignature, b.accidental).diatonicStep,
          b.hand === 'right' ? A4_TREBLE_TOP_Y : bassTopY,
          b.hand === 'right' ? 'treble' : 'bass',
          A4_STEP_PX,
        );
        crossovers.push({
          id: `cx-${sysIdx}-${a.id}-${b.id}`,
          x1: bta(a.startBeat),
          y1: ya,
          x2: btb(b.startBeat),
          y2: yb,
        });
      }
    }

    const topPad = Math.max(24, Math.ceil(-minTopY));
    const localHeight = topPad + Math.ceil(maxBotY + 6);
    const pageHeight = localHeight * scale;

    systems.push({
      systemIndex: sysIdx,
      indent,
      pageX: A4_MARGIN_X + indent * scale,
      pageY: 0,
      pageWidth: localWidth * scale,
      pageHeight,
      scale,
      localWidth,
      localHeight,
      topPad,
      trebleTopY: A4_TREBLE_TOP_Y,
      bassTopY,
      bassBottomY,
      headerEndX,
      showInitialTimeSig,
      initialTimeSig,
      initialTimeSigX,
      keySigX,
      clefX,
      pedalY,
      measureNumberY,
      measures: sysMeasures,
      chords,
      beams,
      rests,
      ties: [],
      crossovers,
      pedals,
      dynamics,
      tempoLabels,
      fermatas,
      chordSymbols,
    });
  }

  // Assign ties (splitting cleanly across system breaks!)
  for (const seg of segments) {
    if (!seg.tieToNext || !seg.tieToSegId) continue;
    const fromPos = segPosById.get(seg.segId);
    const toPos = segPosById.get(seg.tieToSegId);
    if (!fromPos || !toPos) continue;
    const curveDir: 1 | -1 = computeTieCurveDirection(
      fromPos.segIdx,
      fromPos.chordSegYs,
      fromPos.stemDir,
      fromPos.hand,
      fromPos.diatonicStep,
    );
    if (fromPos.sysIdx === toPos.sysIdx) {
      systems[fromPos.sysIdx].ties.push({
        id: `t-${seg.segId}-${seg.tieToSegId}`,
        hand: fromPos.hand,
        x1: fromPos.nx + 5.2,
        y1: fromPos.localRelY,
        x2: toPos.nx - 5.2,
        y2: toPos.localRelY,
        curveDir,
      });
    } else {
      const fromSys = systems[fromPos.sysIdx];
      const toSys = systems[toPos.sysIdx];
      fromSys.ties.push({
        id: `t-out-${seg.segId}`,
        hand: fromPos.hand,
        x1: fromPos.nx + 5.2,
        y1: fromPos.localRelY,
        x2: Math.min(fromSys.localWidth - 1, fromPos.nx + 28),
        y2: fromPos.localRelY,
        curveDir,
      });
      toSys.ties.push({
        id: `t-in-${seg.tieToSegId}`,
        hand: toPos.hand,
        x1: Math.max(toSys.headerEndX + 2, toPos.nx - 22),
        y1: toPos.localRelY,
        x2: toPos.nx - 5.2,
        y2: toPos.localRelY,
        curveDir,
      });
    }
  }

  void chordRenderByKey;
  return { systems, totalMeasures };
}

function paginateSystems(
  systems: readonly A4SystemLayout[],
  options: A4ExportOptions,
): A4PageLayout[] {
  const preset = A4_DENSITY_PRESETS[options.density];
  const firstPageTop = A4_MARGIN_TOP + (options.subtitle ? 96 : 78);
  const nextPageTop = A4_MARGIN_TOP + 26;
  const contentBottom = A4_PAGE_HEIGHT - A4_MARGIN_BOTTOM - 22;

  // Exact DP pagination minimizing total pages first, then fill-rate variance + orphan final-page penalty.
  const n = systems.length;
  const pageBuckets: A4SystemLayout[][] = [];
  if (n > 0) {
    const dp = new Float64Array(n + 1);
    const nextIdx = new Int32Array(n + 1);
    dp.fill(Infinity);
    dp[n] = 0;

    for (let i = n - 1; i >= 0; i--) {
      const availH = contentBottom - (i === 0 ? firstPageTop : nextPageTop);
      let usedH = 0;
      for (let j = i; j < n; j++) {
        const gap = j > i ? preset.minSystemGap : 0;
        const nextUsed = usedH + gap + systems[j].pageHeight;
        if (j > i && nextUsed > availH) break;
        usedH = nextUsed;
        const fill = Math.min(1, usedH / Math.max(1, availH));
        const isFinalPage = j + 1 === n;
        const count = j - i + 1;
        const orphanPenalty = isFinalPage && i > 0 && count < 2 ? 500 : 0;
        const cost = 10000 + (1 - fill) * (1 - fill) * 100 + orphanPenalty + dp[j + 1];
        if (cost < dp[i]) {
          dp[i] = cost;
          nextIdx[i] = j + 1;
        }
      }
    }

    let cur = 0;
    while (cur < n) {
      const end = nextIdx[cur] > cur ? nextIdx[cur] : cur + 1;
      pageBuckets.push(systems.slice(cur, end));
      cur = end;
    }
  }
  if (pageBuckets.length === 0) pageBuckets.push([]);

  const totalPages = pageBuckets.length;
  return pageBuckets.map((bucket, idx) => {
    const pageNumber = idx + 1;
    const isFirstPage = idx === 0;
    const isLastPage = idx === totalPages - 1;
    const topY = isFirstPage ? firstPageTop : nextPageTop;
    const availH = contentBottom - topY;
    const sumSysH = bucket.reduce((acc, s) => acc + s.pageHeight, 0);
    const minTotalH = sumSysH + Math.max(0, bucket.length - 1) * preset.minSystemGap;
    const fillRatio = minTotalH / Math.max(1, availH);

    let gap = preset.minSystemGap;
    if (bucket.length >= 2) {
      const idealGap = (availH - sumSysH) / (bucket.length - 1);
      if (isLastPage && fillRatio < 0.65) {
        gap = Math.min(preset.maxSystemGap, preset.minSystemGap + 8);
      } else {
        gap = Math.max(preset.minSystemGap, Math.min(preset.maxSystemGap, idealGap));
      }
    }

    let cursorY = topY;
    const placedSystems = bucket.map((s) => {
      const placed: A4SystemLayout = { ...s, pageY: cursorY };
      cursorY += s.pageHeight + gap;
      return placed;
    });

    const pageLabel = options.pageNumberFormatter(pageNumber, totalPages);
    return {
      pageNumber,
      totalPages,
      isFirstPage,
      titleBlock: isFirstPage
        ? {
            title: options.title,
            subtitle: options.subtitle,
            composer: options.composer,
            metaLine: options.metaLine,
            topY: A4_MARGIN_TOP,
            ruleY: firstPageTop - 16,
          }
        : undefined,
      runningHeader: !isFirstPage
        ? {
            title: options.title,
            pageLabel,
            y: A4_MARGIN_TOP + 6,
          }
        : undefined,
      footer: {
        left: options.pageFooterLeft,
        right: pageLabel,
        y: A4_PAGE_HEIGHT - A4_MARGIN_BOTTOM + 6,
      },
      systems: placedSystems,
    };
  });
}

export function buildA4ScoreDocument(
  song: SongDefinition,
  options: A4ExportOptions,
): A4ScoreDocument {
  const { systems, totalMeasures } = buildPageSystems(song, options);
  const pages = paginateSystems(systems, options);
  return {
    pageWidth: A4_PAGE_WIDTH,
    pageHeight: A4_PAGE_HEIGHT,
    marginX: A4_MARGIN_X,
    keySignature: song.keySignature,
    totalMeasures,
    pickupBeats: song.pickupBeats ?? 0,
    totalPages: pages.length,
    density: options.density,
    noteBadgeMode: options.noteBadgeMode,
    handMode: options.handMode,
    crossoverTag: options.crossoverTag,
    options,
    pages,
  };
}
