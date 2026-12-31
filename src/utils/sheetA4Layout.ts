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
  classifyDurationBeats,
  computeBeamGroupGeometry,
  computeChordNoteheadOffsets,
  computeLedgerLines,
  computeTieCurveDirection,
  detectRolledChordAnchors,
  getMeasureBeamUnit,
  midiToDiatonicStaffStep,
  normalizeTimeSignatureChanges,
  packChordAccidentals2D,
  resolveMeasureAccidental,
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
  primary: { x1: number; y1: number; x2: number; y2: number };
  secondary: { x1: number; y1: number; x2: number; y2: number }[];
  tertiary: { x1: number; y1: number; x2: number; y2: number }[];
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
  flags: 0 | 1 | 2 | 3;
  isRolled: boolean;
  hasCrossover: boolean;
  hasShift: boolean;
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

export function classifyA4DurationBeats(durationBeats: number): {
  isHollow: boolean;
  hasStem: boolean;
  hasDot: boolean;
  flags: 0 | 1 | 2 | 3;
} {
  if (durationBeats < 0.19) {
    return { isHollow: false, hasStem: true, hasDot: false, flags: 3 };
  }
  return classifyDurationBeats(durationBeats);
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
  measureIndex: number,
  start: number,
  end: number,
): void {
  let cursor = start;
  let remaining = end - start;
  let idx = 0;
  while (remaining >= 0.24) {
    let kind: A4RestKind;
    let dur: number;
    let hasDot = false;
    if (remaining >= 3.8) {
      kind = 'whole';
      dur = 4.0;
    } else if (remaining >= 2.85) {
      kind = 'half';
      dur = 3.0;
      hasDot = true;
    } else if (remaining >= 1.9) {
      kind = 'half';
      dur = 2.0;
    } else if (remaining >= 1.4) {
      kind = 'quarter';
      dur = 1.5;
      hasDot = true;
    } else if (remaining >= 0.9) {
      kind = 'quarter';
      dur = 1.0;
    } else if (remaining >= 0.7) {
      kind = 'eighth';
      dur = 0.75;
      hasDot = true;
    } else if (remaining >= 0.45) {
      kind = 'eighth';
      dur = 0.5;
    } else {
      kind = 'sixteenth';
      dur = 0.25;
    }
    const actual = Math.min(dur, remaining);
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
    remaining = end - cursor;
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
          emitRestsForGap(rests, hand, m.measureIndex, m.beat, m.endBeat);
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
        emitRestsForGap(rests, hand, m.measureIndex, cursor, s);
        cursor = Math.max(cursor, e);
      }
      emitRestsForGap(rests, hand, m.measureIndex, cursor, m.endBeat);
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
  const { specs, boundaries, hasMeterChanges } = buildMeasureSpecs(song);
  const totalMeasures = specs.filter((m) => !m.isPickupStart).length;

  const badgeMode = options.noteBadgeMode;
  const showBadge = badgeMode !== 'none';
  const badgeFontSize = badgeMode === 'finger' ? 9.8 : badgeMode === 'jianpu' ? 9.0 : 8.2;
  const badgeLineGap = badgeMode === 'jianpu' ? 9.8 : 9.0;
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

  const defaultBeamUnit = getMeasureBeamUnit(song.timeSignature, true);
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
      9.6,
      false,
    );
    const tempBaseYs = segs.map((s) =>
      staffStepToY(s.diatonicStep, 0, hand === 'right' ? 'treble' : 'bass', A4_STEP_PX),
    );
    const { accidentalOffsets, maxLeftAccReach } = packChordAccidentals2D(
      segs.map((s, idx) => ({
        baseY: tempBaseYs[idx],
        headOffsetX: headOffsets[idx],
        hasAccidental: Boolean(s.accidentalSymbol),
      })),
      { defaultOffset: -12.2, columnSpacing: 9.0, glyphHalfHeight: 7.4 },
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
      if (!showBadge || arrangedSegs[0].isContinuation) return [];
      if (badgeMode === 'finger') {
        const joined = arrangedSegs
          .map((s) =>
            formatNoteBadgeText(s.note.midi, s.note.finger, 'finger', song.keySignature),
          )
          .filter((v, idx, arr) => v !== '' && arr.indexOf(v) === idx)
          .join('·');
        return joined ? [joined] : [];
      }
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
      const hasLedger = computeLedgerLines(s.diatonicStep, clef).length > 0;
      minHeadX = Math.min(minHeadX, s.headOffsetX - (hasLedger ? 9.5 : 6.2));
      maxHeadX = Math.max(maxHeadX, s.headOffsetX + (hasLedger ? 9.5 : 6.2));
    }
    const arpeggioOffset = isRolled
      ? Math.min(minHeadX, -maxLeftAccReach) - 4.5
      : undefined;
    const badgeHalfW = estimateBadgeWidth(badgeLines, badgeFontSize) * 0.5;
    const shiftHalfW = hasShift && badgeMode === 'finger' ? 7.5 : 0;
    const crossHalfW = hasCrossover ? 12.0 : 0;
    const leftExtent = Math.max(
      -minHeadX,
      maxLeftAccReach,
      arpeggioOffset !== undefined ? -arpeggioOffset + 3.5 : 0,
      badgeHalfW + (shiftHalfW ? 2 : 0),
      shiftHalfW,
      crossHalfW,
    );
    const rightExtent = Math.max(
      maxHeadX,
      hasDot ? maxHeadX + 6.5 : 0,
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
      segments: arrangedSegs,
      badgeLines,
      leftExtent,
      rightExtent,
      arpeggioOffset,
    });
  }

  rawChords.sort((a, b) => a.startBeat - b.startBeat || (a.hand === 'right' ? -1 : 1));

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
    const leadPad = Math.max(12, firstLeft + 6) + sigPad;
    const trailPad = Math.max(14, lastRight + 8);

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
        const span = Math.max(1e-4, columns[0].beat - spec.beat);
        const t = Math.max(0, (clampedBeat - spec.beat) / span);
        const startAnchor = sigPad + 2;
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
      song.dynamics.some((d) => d.beat >= sysStartBeat - 0.02 && d.beat < sysEndBeat + 0.02);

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
      const stemLen = c.flags >= 3 ? 33 : c.flags > 0 ? 29 : 25;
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
      let activeKey: string | null = null;
      let activeRun: RawChordSpec[] = [];
      let prevEnd = -Infinity;
      const flushPre = () => {
        if (activeKey && activeRun.length >= 2) {
          const hasTriple = activeRun.some((r) => r.flags >= 3);
          const geom = computeBeamGroupGeometry(
            activeRun.map((r) => ({
              x: systemMeasureBeatToX.get(r.measureIndex)!(r.startBeat),
              stemDir: r.stemDir,
              flags: (r.flags >= 2 ? 2 : r.flags) as 0 | 1 | 2,
              noteYs: r.segments.map((s) => staffStepToY(s.diatonicStep, 0, clef, A4_STEP_PX)),
            })),
            {
              stemLength: hasTriple ? 30 : 25,
              minStemLength: hasTriple ? 27 : 22,
              stemOffsetX: 5.15,
              maxSlope: 0.165,
              secondaryGap: 4.9,
              stubLength: 9.2,
            },
          );
          if (hand === 'right' && geom.stemDir === 1) {
            const extra = hasTriple ? 10 : geom.secondary.length > 0 ? 5 : 0;
            trebleMaxRelY = Math.max(trebleMaxRelY, Math.max(geom.primary.y1, geom.primary.y2) + extra + 4);
          } else if (hand === 'left' && geom.stemDir === -1) {
            const extra = hasTriple ? 10 : geom.secondary.length > 0 ? 5 : 0;
            bassMinRelY = Math.min(bassMinRelY, Math.min(geom.primary.y1, geom.primary.y2) - extra - 4);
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
      const stemLen = c.flags >= 3 ? 33 : c.flags > 0 ? 29 : 25;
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
          const hasTriple = activeRun.some((it) => it.layout.flags >= 3);
          const secondaryGap = 4.9;
          const geom = computeBeamGroupGeometry(
            activeRun.map((it) => ({
              x: it.layout.x,
              stemDir: it.layout.stemDir,
              flags: (it.layout.flags >= 2 ? 2 : it.layout.flags) as 0 | 1 | 2,
              noteYs: it.layout.segments.map((s) => s.y),
            })),
            {
              stemLength: hasTriple ? 30 : 25,
              minStemLength: hasTriple ? 27 : 22,
              stemOffsetX: 5.15,
              maxSlope: 0.165,
              secondaryGap,
              stubLength: 9.2,
            },
          );

          const tertiary: { x1: number; y1: number; x2: number; y2: number }[] = [];
          if (hasTriple) {
            const slope =
              (geom.primary.y2 - geom.primary.y1) /
              Math.max(1, geom.primary.x2 - geom.primary.x1);
            const tertOffset = geom.stemDir === -1 ? secondaryGap * 2 : -secondaryGap * 2;
            for (let i = 0; i < activeRun.length; i++) {
              if (activeRun[i].layout.flags < 3) continue;
              if (i + 1 < activeRun.length && activeRun[i + 1].layout.flags >= 3) {
                tertiary.push({
                  x1: geom.stemXs[i],
                  y1: geom.stemTipYs[i] + tertOffset,
                  x2: geom.stemXs[i + 1],
                  y2: geom.stemTipYs[i + 1] + tertOffset,
                });
              } else if (i === 0 || activeRun[i - 1].layout.flags < 3) {
                const dir = i + 1 < activeRun.length ? 1 : -1;
                const x1 = geom.stemXs[i];
                const x2 = x1 + dir * 9.0;
                tertiary.push({
                  x1,
                  y1: geom.stemTipYs[i] + tertOffset,
                  x2,
                  y2: geom.stemTipYs[i] + tertOffset + slope * (x2 - x1),
                });
              }
            }
          }

          for (let i = 0; i < activeRun.length; i++) {
            const cl = activeRun[i].layout;
            cl.stemDir = geom.stemDir;
            cl.stemX = geom.stemXs[i];
            cl.stemBaseY = geom.stemBaseYs[i];
            cl.stemTipY = geom.stemTipYs[i];
            cl.isBeamed = true;
          }
          beams.push({
            key: `${activeKey}:${runIdx++}`,
            hand: activeRun[0].layout.hand,
            stemDir: geom.stemDir,
            primary: geom.primary,
            secondary: geom.secondary,
            tertiary,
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
      if (c.hand === 'right') {
        const stemTop = c.hasStem && c.stemDir === -1 ? c.stemTipY : topMostY;
        const shiftExtra = showBadge && badgeMode === 'finger' && c.hasShift ? 2.5 : 0;
        const badgeAnchorY = Math.min(A4_TREBLE_TOP_Y - 9, stemTop - 8) - shiftExtra;
        const topBadgeY = badgeAnchorY - extraStack;
        const visualTop =
          c.badgeLines.length > 0
            ? topBadgeY - badgeFontSize * 0.9 - shiftExtra
            : Math.min(A4_TREBLE_TOP_Y - 6, stemTop - 4);
        const crossoverY = visualTop - 9;
        c.badgeAnchorY = badgeAnchorY;
        c.crossoverY = crossoverY;
        minTopY = Math.min(minTopY, topMostY - 9, stemTop - 7);
        if (c.hasCrossover) minTopY = Math.min(minTopY, crossoverY - 8);
        else if (c.badgeLines.length > 0) minTopY = Math.min(minTopY, visualTop - 5);
      } else {
        const stemBot = c.hasStem && c.stemDir === 1 ? c.stemTipY : botMostY;
        const shiftExtra = showBadge && badgeMode === 'finger' && c.hasShift ? 2.5 : 0;
        const badgeAnchorY = Math.max(bassBottomY + 13, stemBot + 12) + shiftExtra;
        const botBadgeY = badgeAnchorY + extraStack;
        const visualBot =
          c.badgeLines.length > 0
            ? botBadgeY + (badgeMode === 'finger' && c.hasShift ? 6.5 : 4.5)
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
      } else if (b.hand === 'left' && b.stemDir === 1) {
        maxBotY = Math.max(maxBotY, Math.max(b.primary.y1, b.primary.y2) + 8);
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
            topClear = Math.min(topClear, stemTop - 6, c.badgeLines.length > 0 ? c.badgeAnchorY - badgeFontSize - 4 : topClear);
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

    // Dynamics
    const dynamics: A4DynamicLayout[] = [];
    if (options.showDynamics) {
      for (let di = 0; di < song.dynamics.length; di++) {
        const d = song.dynamics[di];
        if (d.beat < sysStartBeat - 0.02 || d.beat >= sysEndBeat - 0.001) continue;
        const mIdx = measureIndexOfBeat(d.beat, boundaries);
        const beatToX = systemMeasureBeatToX.get(mIdx);
        if (!beatToX) continue;
        const dx = beatToX(d.beat);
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

    // Optional editorial system-start measure numbers (never stamp 1, 2, 3, 4 on every bar)
    const showMeasureNumbers = options.showMeasureNumbers === true;
    const measureNumberY = showMeasureNumbers ? minTopY - 5 : minTopY;
    if (showMeasureNumbers) {
      minTopY = measureNumberY - 12;
    }

    // Pedal slices for this system
    const pedals: A4PedalSliceLayout[] = [];
    const pedalY = maxBotY + 14;
    if (options.showPedal && song.pedalEvents.length > 0) {
      let lastLabelRightX = -Infinity;
      for (let pi = 0; pi < song.pedalEvents.length; pi++) {
        const p = song.pedalEvents[pi];
        if (p.endBeat <= sysStartBeat + 0.01 || p.startBeat >= sysEndBeat - 0.01) continue;
        const clampedStart = Math.max(sysStartBeat, p.startBeat);
        const clampedEnd = Math.min(sysEndBeat, p.endBeat);
        const isFirstSlice = p.startBeat >= sysStartBeat - 0.01;
        const isLastSlice = p.endBeat <= sysEndBeat + 0.01;

        const mStart = measureIndexOfBeat(clampedStart, boundaries);
        const mEnd = measureIndexOfBeat(Math.max(clampedStart, clampedEnd - 0.005), boundaries);
        const x1Raw = systemMeasureBeatToX.get(mStart)?.(clampedStart) ?? headerEndX + 4;
        const x1 = Math.max(headerEndX + 2, x1Raw);
        const x2Raw =
          clampedEnd >= sysEndBeat - 0.005
            ? localWidth - 2
            : (systemMeasureBeatToX.get(mEnd)?.(clampedEnd) ?? localWidth - 2);
        const x2 = Math.max(x1 + 14, Math.min(localWidth - 2, x2Raw - (isLastSlice ? 3 : 0)));

        let showLabel = isFirstSlice;
        if (showLabel && x1 < lastLabelRightX + 4) {
          showLabel = false;
        }
        if (showLabel) lastLabelRightX = x1 + 26;

        pedals.push({
          id: `ped-${sysIdx}-${pi}`,
          x1,
          x2,
          y: pedalY,
          showLabel,
          hasReleaseHook: isLastSlice,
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
        measureNumberX: posIdx === 0 && !isFirst ? 4 : startX + 3,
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

  const pageBuckets: A4SystemLayout[][] = [];
  let current: A4SystemLayout[] = [];
  let usedH = 0;

  for (let i = 0; i < systems.length; i++) {
    const sys = systems[i];
    const isFirstPage = pageBuckets.length === 0;
    const availH = contentBottom - (isFirstPage ? firstPageTop : nextPageTop);
    const gap = current.length > 0 ? preset.minSystemGap : 0;
    if (current.length > 0 && usedH + gap + sys.pageHeight > availH) {
      pageBuckets.push(current);
      current = [sys];
      usedH = sys.pageHeight;
    } else {
      current.push(sys);
      usedH += gap + sys.pageHeight;
    }
  }
  if (current.length > 0) pageBuckets.push(current);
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
