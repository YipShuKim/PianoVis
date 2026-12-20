import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Hand,
  HandPracticeMode,
  NoteBadgeMode,
  NoteEvent,
  PlaybackSnapshot,
  SongDefinition,
  TimeSignature,
  VisualizerSettings,
} from '../types/piano';
import { AppLanguage, getUiText, useAppPreferences } from '../i18n';
import {
  dynamicToLabel,
  formatKeySignature,
  formatNoteBadgeText,
  formatTempoMarking,
  getBeatsPerMeasure,
  getPedalLabel,
  midiToStaffPosition,
} from '../utils/musicTheory';
import { buildChordSymbolLookup, type ChordSymbolLookup } from '../utils/chordSymbol';

export interface SheetMusicViewProps {
  song: SongDefinition;
  snapshot: PlaybackSnapshot;
  snapshotRef?: React.MutableRefObject<PlaybackSnapshot>;
  wakeRef?: React.MutableRefObject<(() => void) | null>;
  settings: VisualizerSettings;
  onSeekBeat: (beat: number) => void;
}

const WINDOW_BUCKET_PX = 320;
const WINDOW_PAD_LEFT = 700;
const WINDOW_PAD_RIGHT = 1200;

const STEP = 5; // px per diatonic step (line spacing = 10px)
const TREBLE_TOP_Y = 62; // F5 (step 10)
const BASS_TOP_Y = 154; // A3 (step -2)
const BASS_BOTTOM_Y = BASS_TOP_Y + 40; // G2 (step -10) = 194
const DYNAMICS_Y = 130;
const LEFT_PAD = 24;
const RIGHT_PAD = 56;
const STEM_LEN = 25;
const TIME_SIG_GUTTER = 56;
const TIME_SIG_OFFSET_X = 20;

// Standard key signature diatonic steps (C4 = 0)
const TREBLE_SHARP_STEPS = [10, 7, 11, 8, 5, 9, 6]; // F5 C5 G5 D5 A4 E5 B4
const BASS_SHARP_STEPS = [-4, -7, -3, -6, -9, -5, -8]; // F3 C3 G3 D3 A2 E3 B2
const TREBLE_FLAT_STEPS = [6, 9, 5, 8, 4, 7, 3]; // B4 E5 A4 D5 G4 C5 F4
const BASS_FLAT_STEPS = [-8, -5, -9, -6, -10, -7, -11]; // B2 E3 A2 D3 G2 C3 F2

function stepToY(diatonicStep: number, hand: Hand): number {
  if (hand === 'right') {
    return TREBLE_TOP_Y + (10 - diatonicStep) * STEP;
  }
  return BASS_TOP_Y + (-2 - diatonicStep) * STEP;
}

function getLedgerSteps(diatonicStep: number, hand: Hand): number[] {
  const lines: number[] = [];
  if (hand === 'right') {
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

export interface MeasureBoundary {
  beat: number;
  endBeat: number;
  measureNumber: number;
  isPickupStart?: boolean;
  timeSignature: TimeSignature;
  timeSignatureChange?: TimeSignature;
  barX: number;
  sigX?: number;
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
  accidentalSymbol: '♯' | '♭' | '♮' | null;
  y: number;
}

interface ChordGroup {
  key: string;
  hand: Hand;
  startBeat: number;
  durationBeats: number;
  measureIndex: number;
  beamGroupKey: string | null;
  x: number;
  stemDir: 1 | -1; // -1 = up, +1 = down
  stemX: number;
  stemBaseY: number;
  stemTipY: number;
  hasStem: boolean;
  isHollow: boolean;
  hasDot: boolean;
  flags: 0 | 1 | 2;
  segments: (SplitSegment & { headOffsetX: number; accidentalOffsetX: number })[];
  hasCrossover: boolean;
}

interface BeamSpan {
  key: string;
  hand: Hand;
  stemDir: 1 | -1;
  primary: { x1: number; y1: number; x2: number; y2: number };
  secondary: { x1: number; y1: number; x2: number; y2: number }[];
  chordKeys: Set<string>;
}

function classifyDuration(d: number): {
  isHollow: boolean;
  hasStem: boolean;
  hasDot: boolean;
  flags: 0 | 1 | 2;
} {
  if (d >= 3.6) return { isHollow: true, hasStem: false, hasDot: false, flags: 0 };
  if (d >= 2.6) return { isHollow: true, hasStem: true, hasDot: true, flags: 0 };
  if (d >= 1.75) return { isHollow: true, hasStem: true, hasDot: false, flags: 0 };
  if (d >= 1.3) return { isHollow: false, hasStem: true, hasDot: true, flags: 0 };
  if (d >= 0.85) return { isHollow: false, hasStem: true, hasDot: false, flags: 0 };
  if (d >= 0.68) return { isHollow: false, hasStem: true, hasDot: true, flags: 1 };
  if (d >= 0.36) return { isHollow: false, hasStem: true, hasDot: false, flags: 1 };
  return { isHollow: false, hasStem: true, hasDot: false, flags: 2 };
}

function sameTimeSignature(a: TimeSignature, b: TimeSignature): boolean {
  return a.numerator === b.numerator && a.denominator === b.denominator;
}

export function normalizeTimeSignatureChanges(
  base: TimeSignature,
  changes: SongDefinition['timeSignatureChanges'],
  totalBeats: number,
): { startTimeSignature: TimeSignature; inlineChanges: { beat: number; numerator: number; denominator: number }[] } {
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

export function buildMeasureTimeline(
  song: Pick<SongDefinition, 'timeSignature' | 'timeSignatureChanges' | 'pickupBeats' | 'totalBeats'>,
  pxPerBeat: number,
) {
  const { startTimeSignature, inlineChanges } = normalizeTimeSignatureChanges(
    song.timeSignature,
    song.timeSignatureChanges,
    song.totalBeats,
  );
  const pickup = song.pickupBeats ?? 0;
  const hasMeterChanges = inlineChanges.length > 0;

  // Each inline meter change reserves a clean horizontal gutter right after its barline
  // so stacked numerals never collide with downbeat noteheads or accidentals.
  const changeBeats = inlineChanges.map((c) => c.beat);
  const barXForChangeBeat = changeBeats.map(
    (cb, idx) => LEFT_PAD + cb * pxPerBeat + idx * TIME_SIG_GUTTER,
  );

  const beatToX = (beat: number): number => {
    if (!hasMeterChanges) return LEFT_PAD + beat * pxPerBeat;
    let extra = 0;
    for (let i = 0; i < changeBeats.length; i++) {
      if (beat + 1e-6 >= changeBeats[i]) extra += TIME_SIG_GUTTER;
      else break;
    }
    return LEFT_PAD + beat * pxPerBeat + extra;
  };

  const xToBeat = (x: number): number => {
    if (!hasMeterChanges) return (x - LEFT_PAD) / pxPerBeat;
    let extra = 0;
    for (let i = 0; i < changeBeats.length; i++) {
      const gx = barXForChangeBeat[i];
      if (x < gx) break;
      if (x <= gx + TIME_SIG_GUTTER) return changeBeats[i];
      extra += TIME_SIG_GUTTER;
    }
    return (x - LEFT_PAD - extra) / pxPerBeat;
  };

  const boundaries: number[] = [];
  const measures: MeasureBoundary[] = [];
  let cursor = 0;
  let changeIdx = 0;
  let currentTs: TimeSignature = startTimeSignature;
  let nextNumber = 1;

  if (pickup > 0) {
    boundaries.push(0);
    measures.push({
      beat: 0,
      endBeat: Math.min(pickup, song.totalBeats),
      measureNumber: 0,
      isPickupStart: true,
      timeSignature: currentTs,
      barX: LEFT_PAD,
    });
    cursor = pickup;
  }

  while (cursor < song.totalBeats - 0.02) {
    let timeSignatureChange: TimeSignature | undefined;
    let gutterBarX: number | undefined;
    while (changeIdx < inlineChanges.length && inlineChanges[changeIdx].beat <= cursor + 1e-6) {
      const ch = inlineChanges[changeIdx];
      currentTs = { numerator: ch.numerator, denominator: ch.denominator };
      timeSignatureChange = currentTs;
      gutterBarX = barXForChangeBeat[changeIdx];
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

    const barX = gutterBarX ?? beatToX(cursor);
    boundaries.push(cursor);
    measures.push({
      beat: cursor,
      endBeat,
      measureNumber: nextNumber++,
      timeSignature: currentTs,
      timeSignatureChange,
      barX,
      sigX: timeSignatureChange ? barX + TIME_SIG_OFFSET_X : undefined,
    });
    cursor = endBeat;
  }

  boundaries.push(song.totalBeats);
  const totalWidth =
    LEFT_PAD + song.totalBeats * pxPerBeat + inlineChanges.length * TIME_SIG_GUTTER + RIGHT_PAD;

  const timeSignatureAtBeat = (beat: number): TimeSignature => {
    let ts = startTimeSignature;
    for (let i = 0; i < inlineChanges.length; i++) {
      if (beat + 1e-6 >= inlineChanges[i].beat) {
        ts = { numerator: inlineChanges[i].numerator, denominator: inlineChanges[i].denominator };
      } else {
        break;
      }
    }
    return ts;
  };

  const measureAtBeat = (beat: number): number => {
    for (let i = 0; i < measures.length; i++) {
      if (beat < measures[i].endBeat - 1e-6) return measures[i].measureNumber;
    }
    return measures[measures.length - 1]?.measureNumber ?? 1;
  };

  return {
    boundaries,
    measures,
    beatToX,
    xToBeat,
    timeSignatureAtBeat,
    measureAtBeat,
    totalWidth,
    hasMeterChanges,
  };
}

const TrebleClefGlyph: React.FC<{ x: number; topY: number }> = ({ x, topY }) => (
  <g transform={`translate(${x}, ${topY - 7}) scale(0.92)`} fill="none">
    <path
      d="M21 56 C13 56 8 49 9 41 C10 32 19 25 27 25 C34 25 38 30 38 36 C38 43 32 48 25 48 C19 48 16 44 16 39 C16 35 19 32 23 32 C26 32 28 34 28 37"
      stroke="#1c1d22"
      strokeWidth="3.1"
      strokeLinecap="round"
    />
    <path
      d="M25 63 C25 63 23 14 23 7 C23 -2 29 -7 33 -5 C37 -2 35 9 25 18 C16 26 9 33 9 43 C9 52 16 58 24 57 C32 56 38 48 38 39"
      stroke="#1c1d22"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M25 57 L25 68 C25 73 21 76 16 75 C12 74 11 70 13 68"
      stroke="#1c1d22"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
    <circle cx="13.5" cy="69" r="3.4" fill="#1c1d22" />
  </g>
);

const BassClefGlyph: React.FC<{ x: number; topY: number }> = ({ x, topY }) => (
  <g transform={`translate(${x}, ${topY - 1})`} fill="#1c1d22">
    <circle cx="10" cy="11" r="4.5" />
    <path
      d="M9 9 C11 2 22 0 26 8 C30 16 24 29 10 35"
      fill="none"
      stroke="#1c1d22"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <circle cx="33.5" cy="6.2" r="2.2" />
    <circle cx="33.5" cy="15.8" r="2.2" />
  </g>
);

const GrandBraceGlyph: React.FC<{ x: number; topY: number; bottomY: number }> = ({
  x,
  topY,
  bottomY,
}) => {
  const mid = (topY + bottomY) / 2;
  return (
    <path
      d={`M ${x + 12} ${topY}
          C ${x + 2} ${topY + 4}, ${x + 2} ${topY + 26}, ${x + 6} ${mid - 18}
          C ${x + 8} ${mid - 8}, ${x + 3} ${mid - 2}, ${x} ${mid}
          C ${x + 3} ${mid + 2}, ${x + 8} ${mid + 8}, ${x + 6} ${mid + 18}
          C ${x + 2} ${bottomY - 26}, ${x + 2} ${bottomY - 4}, ${x + 12} ${bottomY}
          C ${x + 6} ${bottomY - 6}, ${x + 7} ${bottomY - 26}, ${x + 10} ${mid + 18}
          C ${x + 12} ${mid + 6}, ${x + 7} ${mid + 1}, ${x + 3} ${mid}
          C ${x + 7} ${mid - 1}, ${x + 12} ${mid - 6}, ${x + 10} ${mid - 18}
          C ${x + 7} ${topY + 26}, ${x + 6} ${topY + 6}, ${x + 12} ${topY} Z`}
      fill="#1c1d22"
    />
  );
};

interface SheetSymbol {
  anchorId: string;
  hand: Hand | 'both';
  symbol: string;
  x: number;
  y: number;
  width: number;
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

// Keep harmony above the treble staff in a separate band, below measure numbers.
// Measure long inversions before placing them so neighboring beats can share a row.
function layoutSymbols(
  measureAtBeat: (beat: number) => number,
  beatToX: (beat: number) => number,
  lookup: ChordSymbolLookup,
  handMode: HandPracticeMode,
  totalWidth: number,
  fontSize: number,
) {
  const groups =
    handMode === 'both'
      ? [...lookup.combined]
      : lookup.combined.filter((group) => group.hand === handMode);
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
  const ctx = document.createElement('canvas').getContext('2d');
  if (ctx) ctx.font = `700 ${fontSize}px Arial, sans-serif`;
  const symbols: SheetSymbol[] = [];
  const seen = new Set<string>();
  const rowEnds: number[] = [];
  const rowHeight = fontSize + 9;
  let lastMeasure = -1;
  let lastSymbol = '';
  let lastBeat = -Infinity;
  let lastParsed: ParsedChordSymbol | null = null;
  for (const { startBeat, anchorId, hand, symbol } of groups) {
    const measure = measureAtBeat(startBeat);
    if (measure !== lastMeasure) {
      seen.clear();
      lastMeasure = measure;
      lastSymbol = '';
      lastBeat = -Infinity;
      lastParsed = null;
    }
    if (symbol === lastSymbol) continue;
    if (seen.has(symbol) && !lastParsed?.isSus) continue;
    if (startBeat - lastBeat < 0.25 - 1e-6) continue;
    const parsed = parseChordSymbol(symbol);
    // Avoid stacking redundant same-root/same-bass extension variants (e.g. Em -> Em7,
    // F -> Fmaj7 -> Fmaj9) within the same half-measure while keeping sus4 -> triad resolutions.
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
    const width = Math.ceil(ctx?.measureText(symbol).width ?? symbol.length * fontSize) + 14;
    const half = width / 2;
    const x = Math.max(half + 2, Math.min(totalWidth - half - 2, beatToX(startBeat)));
    let row = 0;
    while (row < rowEnds.length && rowEnds[row] + 4 > x - half) row++;
    rowEnds[row] = x + half;
    const y = 19 + (row + 0.5) * rowHeight;
    symbols.push({ anchorId, hand, symbol, x, y, width });
  }
  return { symbols, fontSize, bottom: rowEnds.length ? 19 + rowEnds.length * rowHeight : 0 };
}

interface SheetEngravedData {
  harmony: ReturnType<typeof layoutSymbols>;
  boundaries: number[];
  measures: MeasureBoundary[];
  beatToX: (beat: number) => number;
  xToBeat: (x: number) => number;
  timeSignatureAtBeat: (beat: number) => TimeSignature;
  totalWidth: number;
  chords: ChordGroup[];
  beams: BeamSpan[];
  beamedChordKeys: Set<string>;
  ties: { id: string; x1: number; y1: number; x2: number; y2: number; hand: Hand }[];
  crossovers: { id: string; x1: number; y1: number; x2: number; y2: number }[];
  beatTicks: number[];
  chordLayouts: Map<
    string,
    {
      badgeLines: string[];
      badgeAnchorY: number;
      crossoverY: number;
    }
  >;
  badgeFontSize: number;
  badgeLineGap: number;
  topShift: number;
  pedalY: number;
  svgHeight: number;
}

interface SheetSvgContentProps {
  song: SongDefinition;
  engraved: SheetEngravedData;
  winMinX: number;
  winMaxX: number;
  sheetScale: number;
  handMode: HandPracticeMode;
  noteBadgeMode: NoteBadgeMode;
  showPedal: boolean;
  showDynamics: boolean;
  currentBeatRounded: number;
  activeNoteIdsKey: string;
  lang: AppLanguage;
}

const SheetSvgContent: React.FC<SheetSvgContentProps> = React.memo(
  ({
    song,
    engraved,
    winMinX,
    winMaxX,
    sheetScale,
    handMode,
    noteBadgeMode,
    showPedal,
    showDynamics,
    currentBeatRounded,
    activeNoteIdsKey,
    lang,
  }) => {
    const crossoverTag = getUiText(lang).sheet.crossoverTag;
    const activeNoteIds = useMemo(
      () => new Set(activeNoteIdsKey ? activeNoteIdsKey.split(',') : []),
      [activeNoteIdsKey],
    );

    const winWidth = Math.max(1, winMaxX - winMinX);
    const staffEndX = Math.min(winMaxX, engraved.totalWidth - RIGHT_PAD + 14);
    const staffStartX = Math.max(0, winMinX);

    const visibleBeatTicks = useMemo(
      () => engraved.beatTicks.filter((tx) => tx >= winMinX && tx <= winMaxX),
      [engraved.beatTicks, winMinX, winMaxX],
    );

    const visibleMeasures = useMemo(
      () =>
        engraved.measures.filter((m) => {
          const rightEdge = (m.sigX ?? m.barX) + (m.timeSignatureChange ? 36 : 0);
          return rightEdge >= winMinX - 40 && m.barX <= winMaxX + 40;
        }),
      [engraved.measures, winMinX, winMaxX],
    );

    const visiblePedals = useMemo(() => {
      if (!showPedal) return [];
      return song.pedalEvents.filter((p) => {
        const x1 = engraved.beatToX(p.startBeat);
        const x2 = engraved.beatToX(p.endBeat);
        return x2 >= winMinX && x1 <= winMaxX;
      });
    }, [showPedal, song.pedalEvents, engraved, winMinX, winMaxX]);

    const visibleDynamics = useMemo(() => {
      if (!showDynamics) return [];
      const out: { d: SongDefinition['dynamics'][number]; idx: number; dx: number; nextBeat: number }[] = [];
      for (let idx = 0; idx < song.dynamics.length; idx++) {
        const d = song.dynamics[idx];
        const dx = engraved.beatToX(d.beat);
        if (dx >= winMinX - 40 && dx <= winMaxX + 40) {
          const nextBeat = song.dynamics[idx + 1]?.beat ?? song.totalBeats + 1;
          out.push({ d, idx, dx, nextBeat });
        }
      }
      return out;
    }, [showDynamics, song.dynamics, song.totalBeats, engraved, winMinX, winMaxX]);

    const visibleCrossovers = useMemo(
      () =>
        engraved.crossovers.filter(
          (cx) => Math.max(cx.x1, cx.x2) >= winMinX && Math.min(cx.x1, cx.x2) <= winMaxX,
        ),
      [engraved.crossovers, winMinX, winMaxX],
    );

    const visibleTies = useMemo(
      () =>
        engraved.ties.filter(
          (tie) => Math.max(tie.x1, tie.x2) >= winMinX && Math.min(tie.x1, tie.x2) <= winMaxX,
        ),
      [engraved.ties, winMinX, winMaxX],
    );

    const visibleBeams = useMemo(
      () =>
        engraved.beams.filter(
          (b) => b.primary.x2 >= winMinX - 24 && b.primary.x1 <= winMaxX + 24,
        ),
      [engraved.beams, winMinX, winMaxX],
    );

    const visibleChords = useMemo(
      () => engraved.chords.filter((c) => c.x >= winMinX - 48 && c.x <= winMaxX + 48),
      [engraved.chords, winMinX, winMaxX],
    );

    const { symbols, fontSize } = engraved.harmony;
    const visibleSymbols = useMemo(
      () => symbols.filter((s) => s.x + s.width / 2 >= winMinX && s.x - s.width / 2 <= winMaxX),
      [symbols, winMinX, winMaxX],
    );

    const finalBarX = engraved.beatToX(song.totalBeats);
    const showFinalBar = finalBarX >= winMinX - 20 && finalBarX <= winMaxX + 20;

    return (
      <svg
        className="sheet-svg-window"
        width={winWidth * sheetScale}
        height={engraved.svgHeight * sheetScale}
        viewBox={`${winMinX} 0 ${winWidth} ${engraved.svgHeight}`}
        style={{ left: `${winMinX * sheetScale}px` }}
      >
        <defs>
          <filter id="active-glow-rh" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="active-glow-lh" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {visibleSymbols.map(({ anchorId, hand, symbol, x, y, width }) => (
          <g
            key={anchorId}
            className="sheet-chord-symbol"
            data-hand={hand}
            transform={`translate(${x}, ${y})`}
          >
            <rect
              x={-width / 2}
              y={-(fontSize + 5) / 2}
              width={width}
              height={fontSize + 5}
              rx="6"
              fill="#ffedc4"
              stroke="#d9a34a"
            />
            <text
              y={fontSize * 0.35}
              textAnchor="middle"
              fontFamily="Arial, sans-serif"
              fontSize={fontSize}
              fontWeight="700"
              fill="#844007"
            >
              {symbol}
            </text>
          </g>
        ))}

        <g transform={`translate(0, ${engraved.topShift})`}>
          {/* Continuous Grand Staff Lines (window-clipped) */}
          {staffEndX > staffStartX &&
            [0, 1, 2, 3, 4].map((i) => (
              <React.Fragment key={i}>
                <line
                  x1={staffStartX}
                  x2={staffEndX}
                  y1={TREBLE_TOP_Y + i * 10}
                  y2={TREBLE_TOP_Y + i * 10}
                  stroke="#3b3832"
                  strokeWidth="1"
                  opacity="0.68"
                />
                <line
                  x1={staffStartX}
                  x2={staffEndX}
                  y1={BASS_TOP_Y + i * 10}
                  y2={BASS_TOP_Y + i * 10}
                  stroke="#3b3832"
                  strokeWidth="1"
                  opacity="0.68"
                />
              </React.Fragment>
            ))}

          {/* Subtle Beat Guide Ticks */}
          {visibleBeatTicks.map((tx, idx) => (
            <line
              key={idx}
              x1={tx}
              x2={tx}
              y1={TREBLE_TOP_Y}
              y2={BASS_BOTTOM_Y}
              stroke="#8b8373"
              strokeWidth="0.6"
              strokeDasharray="2 5"
              opacity="0.16"
            />
          ))}

          {/* Barlines, Measure Numbers & Inline Time Signature Changes */}
          {visibleMeasures.map((m, idx) => {
            const bx = m.barX;
            const numY = 14 - engraved.topShift;
            if (m.beat === 0) {
              return m.measureNumber > 0 ? (
                <text
                  key={`m-${m.measureNumber}-${idx}`}
                  x={bx + 2}
                  y={numY}
                  fontSize="10.5"
                  fontFamily="var(--font-serif)"
                  fontWeight="600"
                  fill="#786f5e"
                >
                  {m.measureNumber}
                </text>
              ) : null;
            }
            const ts = m.timeSignatureChange;
            const sigX = m.sigX ?? bx + TIME_SIG_OFFSET_X;
            const sigHalfW = ts && Math.max(ts.numerator, ts.denominator) >= 10 ? 15 : 10;
            return (
              <g key={`m-${m.measureNumber}-${idx}`}>
                <line
                  x1={bx}
                  x2={bx}
                  y1={TREBLE_TOP_Y}
                  y2={BASS_BOTTOM_Y}
                  stroke="#2b2823"
                  strokeWidth="1.25"
                  opacity="0.72"
                />
                {ts && (
                  <g className="sheet-inline-time-sig" aria-label={`${ts.numerator}/${ts.denominator}`}>
                    <rect
                      x={sigX - sigHalfW}
                      y={TREBLE_TOP_Y - 1}
                      width={sigHalfW * 2}
                      height={42}
                      rx="2"
                      fill="#faf7f0"
                      opacity="0.92"
                    />
                    <rect
                      x={sigX - sigHalfW}
                      y={BASS_TOP_Y - 1}
                      width={sigHalfW * 2}
                      height={42}
                      rx="2"
                      fill="#faf7f0"
                      opacity="0.92"
                    />
                    <g
                      fill="#1c1d22"
                      fontFamily="var(--font-serif)"
                      fontWeight="700"
                      fontSize="24"
                      textAnchor="middle"
                    >
                      <text x={sigX} y={TREBLE_TOP_Y + 18}>
                        {ts.numerator}
                      </text>
                      <text x={sigX} y={TREBLE_TOP_Y + 38}>
                        {ts.denominator}
                      </text>
                      <text x={sigX} y={BASS_TOP_Y + 18}>
                        {ts.numerator}
                      </text>
                      <text x={sigX} y={BASS_TOP_Y + 38}>
                        {ts.denominator}
                      </text>
                    </g>
                  </g>
                )}
                {m.measureNumber > 0 && (
                  <text
                    x={bx + 4}
                    y={numY}
                    fontSize="10.5"
                    fontFamily="var(--font-serif)"
                    fontWeight="600"
                    fill="#786f5e"
                  >
                    {m.measureNumber}
                  </text>
                )}
              </g>
            );
          })}

          {/* Final Double Barline */}
          {showFinalBar && (
            <g>
              <line
                x1={finalBarX - 5}
                x2={finalBarX - 5}
                y1={TREBLE_TOP_Y}
                y2={BASS_BOTTOM_Y}
                stroke="#1c1d22"
                strokeWidth="1.2"
              />
              <line
                x1={finalBarX}
                x2={finalBarX}
                y1={TREBLE_TOP_Y}
                y2={BASS_BOTTOM_Y}
                stroke="#1c1d22"
                strokeWidth="3.6"
              />
            </g>
          )}

          {/* Sustain Pedal Markings */}
          {visiblePedals.map((p, idx) => {
            const x1 = engraved.beatToX(p.startBeat);
            const x2 = engraved.beatToX(p.endBeat);
            const isActive =
              currentBeatRounded >= p.startBeat && currentBeatRounded < p.endBeat;
            const stroke = isActive ? '#b48216' : '#70695c';
            return (
              <g key={`ped-${p.startBeat}-${idx}`} opacity={isActive ? 1 : 0.72}>
                <title>{getPedalLabel('sustain', lang, true)}</title>
                <text
                  x={x1}
                  y={engraved.pedalY + 4}
                  fontFamily="var(--font-serif)"
                  fontStyle="italic"
                  fontWeight="700"
                  fontSize="12"
                  fill={stroke}
                >
                  Ped.
                </text>
                <line
                  x1={x1 + 26}
                  x2={Math.max(x1 + 30, x2 - 4)}
                  y1={engraved.pedalY + 2}
                  y2={engraved.pedalY + 2}
                  stroke={stroke}
                  strokeWidth={isActive ? 1.8 : 1.1}
                />
                <line
                  x1={Math.max(x1 + 30, x2 - 4)}
                  x2={Math.max(x1 + 30, x2 - 4)}
                  y1={engraved.pedalY + 2}
                  y2={engraved.pedalY - 5}
                  stroke={stroke}
                  strokeWidth={isActive ? 1.8 : 1.1}
                />
              </g>
            );
          })}

          {/* Dynamic Markings */}
          {visibleDynamics.map(({ d, idx, dx, nextBeat }) => {
            const isCurrent = currentBeatRounded >= d.beat && currentBeatRounded < nextBeat;
            return (
              <text
                key={`${d.beat}-${idx}`}
                x={dx}
                y={DYNAMICS_Y}
                fontFamily="var(--font-serif)"
                fontStyle="italic"
                fontWeight="700"
                fontSize={isCurrent ? 15.5 : 13.5}
                fill={isCurrent ? '#b45309' : '#2f2d28'}
                textAnchor="middle"
              >
                <title>{dynamicToLabel(d.marking, lang)}</title>
                {d.marking}
              </text>
            );
          })}

          {/* Crossover Handoff Connectors */}
          {visibleCrossovers.map((cx) => {
            const midX = (cx.x1 + cx.x2) / 2;
            const midY = (cx.y1 + cx.y2) / 2;
            return (
              <path
                key={cx.id}
                d={`M ${cx.x1} ${cx.y1} Q ${midX + 10} ${midY} ${cx.x2} ${cx.y2}`}
                fill="none"
                stroke="#b48216"
                strokeWidth="1.25"
                strokeDasharray="3 3"
                opacity="0.72"
              />
            );
          })}

          {/* Tie Arcs across barlines */}
          {visibleTies.map((tie) => {
            const curveDir = tie.hand === 'right' ? 1 : -1;
            const midX = (tie.x1 + tie.x2) / 2;
            const arcY = (tie.y1 + tie.y2) / 2 + curveDir * 12;
            return (
              <path
                key={tie.id}
                d={`M ${tie.x1} ${tie.y1 + curveDir * 4} Q ${midX} ${arcY} ${tie.x2} ${tie.y2 + curveDir * 4}`}
                fill="none"
                stroke="#1c1d22"
                strokeWidth="1.35"
                opacity="0.82"
              />
            );
          })}

          {/* Beams */}
          {visibleBeams.map((beam) => {
            const mutedHand = handMode !== 'both' && handMode !== beam.hand;
            const beamColor = '#1d1f26';
            return (
              <g key={beam.key} opacity={mutedHand ? 0.25 : 0.96}>
                <line
                  x1={beam.primary.x1}
                  y1={beam.primary.y1}
                  x2={beam.primary.x2}
                  y2={beam.primary.y2}
                  stroke={beamColor}
                  strokeWidth="3.8"
                  strokeLinecap="butt"
                />
                {beam.secondary.map((sec, sIdx) => (
                  <line
                    key={sIdx}
                    x1={sec.x1}
                    y1={sec.y1}
                    x2={sec.x2}
                    y2={sec.y2}
                    stroke={beamColor}
                    strokeWidth="3"
                    strokeLinecap="butt"
                  />
                ))}
              </g>
            );
          })}

          {/* Note Chords, Stems, Flags, Ledger Lines, Accidentals, Note Badges */}
          {visibleChords.map((chord) => (
            <SheetChord
              key={chord.key}
              chord={chord}
              engraved={engraved}
              handMode={handMode}
              noteBadgeMode={noteBadgeMode}
              crossoverTag={crossoverTag}
              activeNoteIds={
                chord.segments.some((s) => activeNoteIds.has(s.note.id)) ? activeNoteIds : null
              }
            />
          ))}
        </g>
      </svg>
    );
  },
);

// Inactive chords receive the same null prop while the playhead crosses other notes.
interface SheetChordProps {
  chord: ChordGroup;
  engraved: SheetEngravedData;
  handMode: HandPracticeMode;
  noteBadgeMode: NoteBadgeMode;
  crossoverTag: string;
  activeNoteIds: ReadonlySet<string> | null;
}

const SheetChord = React.memo(
  ({ chord, engraved, handMode, noteBadgeMode, crossoverTag, activeNoteIds }: SheetChordProps) => {
    const isMuted = handMode !== 'both' && handMode !== chord.hand;
    const isActive = activeNoteIds !== null;
    const activeColor = chord.hand === 'right' ? '#d97706' : '#0284c7';
    const haloColor = chord.hand === 'right' ? '#f59e0b' : '#38bdf8';
    const inkColor = isActive ? activeColor : '#1d1f26';
    const isBeamed = engraved.beamedChordKeys.has(chord.key);

    const layout = engraved.chordLayouts.get(chord.key) ?? {
      badgeLines: [],
      badgeAnchorY: chord.hand === 'right' ? TREBLE_TOP_Y - 12 : BASS_BOTTOM_Y + 15,
      crossoverY: chord.hand === 'right' ? TREBLE_TOP_Y - 30 : BASS_BOTTOM_Y + 30,
    };
    const { badgeLines, badgeAnchorY, crossoverY } = layout;

    return (
      <g opacity={isMuted ? 0.24 : 1}>
        {chord.hasStem && (
          <line
            x1={chord.stemX}
            x2={chord.stemX}
            y1={chord.stemBaseY}
            y2={chord.stemTipY}
            stroke={inkColor}
            strokeWidth={isActive ? 1.85 : 1.3}
          />
        )}

        {!isBeamed && chord.flags >= 1 && (
          <path
            d={
              chord.stemDir === -1
                ? `M ${chord.stemX} ${chord.stemTipY} C ${chord.stemX + 8} ${chord.stemTipY + 5}, ${chord.stemX + 10} ${chord.stemTipY + 14}, ${chord.stemX + 4} ${chord.stemTipY + 21}`
                : `M ${chord.stemX} ${chord.stemTipY} C ${chord.stemX + 8} ${chord.stemTipY - 5}, ${chord.stemX + 10} ${chord.stemTipY - 14}, ${chord.stemX + 4} ${chord.stemTipY - 21}`
            }
            fill="none"
            stroke={inkColor}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        )}
        {!isBeamed && chord.flags >= 2 && (
          <path
            d={
              chord.stemDir === -1
                ? `M ${chord.stemX} ${chord.stemTipY + 6} C ${chord.stemX + 8} ${chord.stemTipY + 11}, ${chord.stemX + 10} ${chord.stemTipY + 19}, ${chord.stemX + 4} ${chord.stemTipY + 26}`
                : `M ${chord.stemX} ${chord.stemTipY - 6} C ${chord.stemX + 8} ${chord.stemTipY - 11}, ${chord.stemX + 10} ${chord.stemTipY - 19}, ${chord.stemX + 4} ${chord.stemTipY - 26}`
            }
            fill="none"
            stroke={inkColor}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        )}

        {chord.segments.map((seg) => {
          const segActive = activeNoteIds?.has(seg.note.id);
          const nx = chord.x + seg.headOffsetX;
          const ny = seg.y;
          const ledgers = getLedgerSteps(seg.diatonicStep, chord.hand);

          return (
            <g
              key={seg.segId}
              filter={
                segActive
                  ? chord.hand === 'right'
                    ? 'url(#active-glow-rh)'
                    : 'url(#active-glow-lh)'
                  : undefined
              }
            >
              {ledgers.map((ls) => {
                const ly = stepToY(ls, chord.hand);
                return (
                  <line
                    key={ls}
                    x1={nx - 9.5}
                    x2={nx + 9.5}
                    y1={ly}
                    y2={ly}
                    stroke="#2b2823"
                    strokeWidth="1.15"
                  />
                );
              })}

              {segActive && (
                <ellipse
                  cx={nx}
                  cy={ny}
                  rx={8.5}
                  ry={6.4}
                  transform={`rotate(-18 ${nx} ${ny})`}
                  fill={haloColor}
                  opacity="0.34"
                />
              )}

              {seg.accidentalSymbol && (
                <text
                  x={nx + seg.accidentalOffsetX}
                  y={ny + 4.8}
                  fontSize="14.5"
                  fontWeight="700"
                  fill={segActive ? activeColor : '#1c1d22'}
                  textAnchor="middle"
                >
                  {seg.accidentalSymbol}
                </text>
              )}

              <ellipse
                cx={nx}
                cy={ny}
                rx={5.7}
                ry={4.1}
                transform={`rotate(-18 ${nx} ${ny})`}
                fill={
                  chord.isHollow
                    ? segActive
                      ? '#fef3c7'
                      : '#faf7f0'
                    : segActive
                      ? activeColor
                      : '#1c1d22'
                }
                stroke={segActive ? activeColor : '#1c1d22'}
                strokeWidth={chord.isHollow ? 1.85 : 1}
              />

              {chord.hasDot && (
                <circle
                  cx={nx + 9.5}
                  cy={ny % 10 === 8 || ny % 10 === 2 ? ny - 3 : ny}
                  r="1.9"
                  fill={segActive ? activeColor : '#1c1d22'}
                />
              )}
            </g>
          );
        })}

        {chord.hasCrossover && !isMuted && (
          <g transform={`translate(${chord.x}, ${crossoverY})`}>
            <rect
              x="-11.5"
              y="-6.5"
              width="23"
              height="12"
              rx="6"
              fill="#f9f2df"
              stroke="rgba(180, 130, 22, 0.65)"
              strokeWidth="0.9"
            />
            <text
              x="0"
              y="2.2"
              fontSize="7.5"
              fontWeight="700"
              fill="#8c5f08"
              textAnchor="middle"
            >
              {crossoverTag}
            </text>
          </g>
        )}

        {noteBadgeMode !== 'none' &&
          badgeLines.length > 0 &&
          !chord.segments[0].isContinuation && (
            <text
              x={chord.x}
              y={
                chord.hand === 'right'
                  ? badgeAnchorY - (badgeLines.length - 1) * engraved.badgeLineGap
                  : badgeAnchorY
              }
              fontSize={engraved.badgeFontSize}
              fontWeight="700"
              fontFamily={
                noteBadgeMode === 'finger'
                  ? 'var(--font-serif)'
                  : 'var(--font-sans)'
              }
              fill={isActive ? activeColor : '#4b463d'}
              textAnchor="middle"
            >
              {badgeLines.map((line, lineIdx) => (
                <tspan
                  key={lineIdx}
                  x={chord.x}
                  dy={lineIdx === 0 ? 0 : engraved.badgeLineGap}
                >
                  {line}
                </tspan>
              ))}
            </text>
          )}
      </g>
    );
  },
);

const SheetMusicViewInner: React.FC<SheetMusicViewProps> = ({
  song,
  snapshot,
  snapshotRef,
  wakeRef,
  settings,
  onSeekBeat,
}) => {
  const { lang } = useAppPreferences();
  const sheetText = getUiText(lang).sheet;
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const playheadRef = useRef<HTMLDivElement | null>(null);
  const lastManualScrollRef = useRef<number>(0);
  const scheduleLoopRef = useRef<(() => void) | null>(null);
  const snapshotLatestRef = useRef<PlaybackSnapshot>(snapshot);
  snapshotLatestRef.current = snapshot;

  const [viewportHeight, setViewportHeight] = useState<number>(280);
  const sheetScaleRef = useRef<number>(1);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const readHeight = () => {
      const h = vp.getBoundingClientRect().height;
      if (h > 0) setViewportHeight(h);
    };
    readHeight();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(readHeight);
    ro.observe(vp);
    return () => ro.disconnect();
  }, []);

  const [windowState, setWindowState] = useState<{ bucket: number; widthBucket: number }>({
    bucket: 0,
    widthBucket: 4,
  });
  const lastBucketRef = useRef<number>(0);
  const lastWidthBucketRef = useRef<number>(4);

  const syncWindow = useCallback((vp: HTMLDivElement | null) => {
    if (!vp) return;
    const scale = sheetScaleRef.current;
    const bucket = Math.floor(Math.max(0, vp.scrollLeft / scale) / WINDOW_BUCKET_PX);
    const widthBucket = Math.max(
      2,
      Math.ceil(((vp.clientWidth || 1280) / scale) / WINDOW_BUCKET_PX),
    );
    if (bucket !== lastBucketRef.current || widthBucket !== lastWidthBucketRef.current) {
      lastBucketRef.current = bucket;
      lastWidthBucketRef.current = widthBucket;
      setWindowState({ bucket, widthBucket });
    }
  }, []);

  const headerWidth = useMemo(() => {
    const accCount = Math.abs(song.keySignature.sharps);
    return 98 + accCount * 12;
  }, [song.keySignature.sharps]);

  const chordLookup = useMemo(
    () => buildChordSymbolLookup(song.notes, song.keySignature, song.pedalEvents),
    [song],
  );
  const showSymbols = settings.noteBadgeMode !== 'finger' && settings.noteBadgeMode !== 'none' &&
    (chordLookup.byNoteId.size > 0 || chordLookup.singleHandByNoteId.size > 0 || chordLookup.combined.length > 0);
  // More horizontal room on short screens keeps inversions legible after scaling.
  const symbolFontSize = viewportHeight < 160 ? 32 : 19;
  const pxPerBeat = Math.max(
    song.timeSignature.denominator === 8 ? 116 : 78,
    showSymbols ? symbolFontSize * 6 : 0,
  );
  const engraved = useMemo(() => {
    const timeline = buildMeasureTimeline(song, pxPerBeat);
    const { boundaries, measures, beatToX, xToBeat, timeSignatureAtBeat, measureAtBeat, totalWidth, hasMeterChanges } = timeline;
    const beatsPerMeasure = getBeatsPerMeasure(song.timeSignature);
    const pickup = song.pickupBeats ?? 0;

    // Split notes across measure boundaries for ties
    const segments: SplitSegment[] = [];
    const segById = new Map<string, SplitSegment>();

    for (const note of song.notes) {
      const start = note.startBeat;
      const end = note.startBeat + note.durationBeats;
      let cursor = start;
      let partIdx = 0;
      let prevSeg: SplitSegment | null = null;

      while (cursor < end - 0.005) {
        let mIdx = 0;
        for (let i = 0; i < boundaries.length - 1; i++) {
          if (cursor >= boundaries[i] - 1e-6 && cursor < boundaries[i + 1] - 1e-6) {
            mIdx = i;
            break;
          }
          if (i === boundaries.length - 2) {
            mIdx = i;
          }
        }
        const barEnd = boundaries[mIdx + 1] ?? end;
        const segEnd = Math.min(end, barEnd);
        const dur = segEnd - cursor;
        if (dur <= 0.005) break;

        const { diatonicStep, accidentalSymbol } = midiToStaffPosition(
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
          y: stepToY(diatonicStep, note.hand),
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

    // Group into chords by (hand, quantized startBeat)
    const groupMap = new Map<string, SplitSegment[]>();
    for (const seg of segments) {
      const beatKey = Math.round(seg.startBeat * 100);
      const key = `${seg.note.hand}:${beatKey}`;
      const list = groupMap.get(key);
      if (list) list.push(seg);
      else groupMap.set(key, [seg]);
    }

    const defaultBeamUnit = song.timeSignature.denominator === 8 ? beatsPerMeasure : 1.0;

    const chords: ChordGroup[] = [];
    for (const [key, segs] of groupMap.entries()) {
      segs.sort((a, b) => a.diatonicStep - b.diatonicStep);
      const hand = segs[0].note.hand;
      const startBeat = segs[0].startBeat;
      const measureIndex = segs[0].measureIndex;
      const minDur = Math.min(...segs.map((s) => s.durationBeats));
      const { isHollow, hasStem, hasDot, flags } = classifyDuration(minDur);

      const midStep = hand === 'right' ? 6 : -6; // B4 / D3
      const avgStep =
        segs.reduce((acc, s) => acc + s.diatonicStep, 0) / segs.length;
      const stemDir: 1 | -1 = avgStep >= midStep ? 1 : -1;

      const x = beatToX(startBeat);

      // Second-interval horizontal offset
      const arrangedSegs = segs.map((s) => ({
        ...s,
        headOffsetX: 0,
        accidentalOffsetX: -12,
      }));
      for (let i = 1; i < arrangedSegs.length; i++) {
        if (
          Math.abs(arrangedSegs[i].diatonicStep - arrangedSegs[i - 1].diatonicStep) === 1 &&
          arrangedSegs[i - 1].headOffsetX === 0
        ) {
          arrangedSegs[i].headOffsetX = stemDir === -1 ? 9.6 : -9.6;
        }
      }

      // Stagger accidentals if multiple appear in the same chord
      let accLane = 0;
      for (let i = arrangedSegs.length - 1; i >= 0; i--) {
        if (arrangedSegs[i].accidentalSymbol) {
          const base = arrangedSegs[i].headOffsetX < 0 ? -21 : -12;
          arrangedSegs[i].accidentalOffsetX = base - (accLane % 2) * 9.5;
          accLane++;
        }
      }

      const ys = arrangedSegs.map((s) => s.y);
      const topY = Math.min(...ys);
      const bottomY = Math.max(...ys);
      const stemX = stemDir === -1 ? x + 5.2 : x - 5.2;
      const stemBaseY = stemDir === -1 ? bottomY : topY;
      const stemTipY =
        stemDir === -1
          ? Math.min(topY - STEM_LEN, hand === 'right' ? TREBLE_TOP_Y + 20 : BASS_TOP_Y + 20)
          : Math.max(bottomY + STEM_LEN, hand === 'right' ? TREBLE_TOP_Y + 20 : BASS_TOP_Y + 20);

      const measure = measures[measureIndex];
      const beamUnit = (() => {
        if (!hasMeterChanges || !measure) return defaultBeamUnit;
        const ts = measure.timeSignature;
        if (ts.denominator === 8) {
          return ts.numerator % 3 === 0 && ts.numerator >= 6 ? 1.5 : getBeatsPerMeasure(ts);
        }
        return 1.0;
      })();
      const relBeat =
        hasMeterChanges && measure
          ? Math.max(0, startBeat - measure.beat)
          : pickup > 0 && startBeat >= pickup
            ? startBeat - pickup
            : startBeat;
      const beatBucket = Math.floor((relBeat + 1e-6) / beamUnit);
      const beamGroupKey =
        flags > 0 ? `${hand}:${measureIndex}:${beatBucket}` : null;

      chords.push({
        key,
        hand,
        startBeat,
        durationBeats: minDur,
        measureIndex,
        beamGroupKey,
        x,
        stemDir,
        stemX,
        stemBaseY,
        stemTipY,
        hasStem,
        isHollow,
        hasDot,
        flags,
        segments: arrangedSegs,
        hasCrossover: arrangedSegs.some((s) => s.note.isCrossover),
      });
    }

    chords.sort((a, b) => a.startBeat - b.startBeat);

    // Build beams
    const beamBuckets = new Map<string, ChordGroup[]>();
    for (const c of chords) {
      if (!c.beamGroupKey) continue;
      const list = beamBuckets.get(c.beamGroupKey);
      if (list) list.push(c);
      else beamBuckets.set(c.beamGroupKey, [c]);
    }

    const beams: BeamSpan[] = [];
    const beamedChordKeys = new Set<string>();

    for (const [bKey, group] of beamBuckets.entries()) {
      if (group.length < 2) continue;
      const hand = group[0].hand;
      const avgDirScore = group.reduce((acc, c) => acc + c.stemDir, 0);
      const stemDir: 1 | -1 = avgDirScore > 0 ? 1 : -1;

      // Align stems and compute gentle beam slope
      const first = group[0];
      const last = group[group.length - 1];
      const rawTips = group.map((c) => {
        const ys = c.segments.map((s) => s.y);
        return stemDir === -1 ? Math.min(...ys) - STEM_LEN : Math.max(...ys) + STEM_LEN;
      });

      const rawSlope = (rawTips[rawTips.length - 1] - rawTips[0]) / Math.max(1, last.x - first.x);
      const slope = Math.max(-0.18, Math.min(0.18, rawSlope));

      let baseLineAtFirst = rawTips[0];
      // Ensure every stem has at least 20px length
      for (let i = 0; i < group.length; i++) {
        const c = group[i];
        const expectedY = baseLineAtFirst + slope * (c.x - first.x);
        const minTip = stemDir === -1
          ? Math.min(...c.segments.map((s) => s.y)) - 22
          : Math.max(...c.segments.map((s) => s.y)) + 22;
        if (stemDir === -1 && expectedY > minTip) {
          baseLineAtFirst -= expectedY - minTip;
        } else if (stemDir === 1 && expectedY < minTip) {
          baseLineAtFirst += minTip - expectedY;
        }
      }

      const tipAt = (chord: ChordGroup) =>
        baseLineAtFirst + slope * (chord.x - first.x);

      for (const c of group) {
        c.stemDir = stemDir;
        c.stemX = stemDir === -1 ? c.x + 5.2 : c.x - 5.2;
        const ys = c.segments.map((s) => s.y);
        c.stemBaseY = stemDir === -1 ? Math.max(...ys) : Math.min(...ys);
        c.stemTipY = tipAt(c);
        beamedChordKeys.add(c.key);
      }

      const secondary: { x1: number; y1: number; x2: number; y2: number }[] = [];
      const offset = stemDir === -1 ? 5.2 : -5.2;
      for (let i = 0; i < group.length; i++) {
        if (group[i].flags < 2) continue;
        if (i + 1 < group.length && group[i + 1].flags >= 2) {
          secondary.push({
            x1: group[i].stemX,
            y1: group[i].stemTipY + offset,
            x2: group[i + 1].stemX,
            y2: group[i + 1].stemTipY + offset,
          });
        } else if (i === 0 || group[i - 1].flags < 2) {
          const dir = i + 1 < group.length ? 1 : -1;
          const x1 = group[i].stemX;
          const x2 = x1 + dir * 10;
          secondary.push({
            x1,
            y1: group[i].stemTipY + offset,
            x2,
            y2: group[i].stemTipY + offset + slope * (x2 - x1),
          });
        }
      }

      beams.push({
        key: bKey,
        hand,
        stemDir,
        primary: {
          x1: first.stemX,
          y1: first.stemTipY,
          x2: last.stemX,
          y2: last.stemTipY,
        },
        secondary,
        chordKeys: new Set(group.map((g) => g.key)),
      });
    }

    // Build tie arcs
    const ties: { id: string; x1: number; y1: number; x2: number; y2: number; hand: Hand }[] = [];
    for (const seg of segments) {
      if (!seg.tieToNext || !seg.tieToSegId) continue;
      const target = segById.get(seg.tieToSegId);
      if (!target) continue;
      ties.push({
        id: `${seg.segId}->${target.segId}`,
        x1: beatToX(seg.startBeat) + 5,
        y1: seg.y,
        x2: beatToX(target.startBeat) - 5,
        y2: target.y,
        hand: seg.note.hand,
      });
    }

    // Build subtle crossover handoff connectors between alternating hands
    const crossovers: { id: string; x1: number; y1: number; x2: number; y2: number }[] = [];
    const crossNotes = song.notes.filter((n) => n.isCrossover);
    for (let i = 0; i < crossNotes.length - 1; i++) {
      const a = crossNotes[i];
      const b = crossNotes[i + 1];
      if (a.hand !== b.hand && b.startBeat - a.startBeat <= 1.6) {
        const ya = stepToY(
          midiToStaffPosition(a.midi, song.keySignature, a.accidental).diatonicStep,
          a.hand,
        );
        const yb = stepToY(
          midiToStaffPosition(b.midi, song.keySignature, b.accidental).diatonicStep,
          b.hand,
        );
        crossovers.push({
          id: `${a.id}-${b.id}`,
          x1: beatToX(a.startBeat),
          y1: ya,
          x2: beatToX(b.startBeat),
          y2: yb,
        });
      }
    }

    // Build beat grid ticks inside measures
    const beatTicks: number[] = [];
    if (hasMeterChanges) {
      for (const m of measures) {
        const tickStep = m.timeSignature.denominator === 8 ? 0.5 : 1;
        for (let b = m.beat; b < m.endBeat - 1e-6; b += tickStep) {
          beatTicks.push(beatToX(b));
        }
      }
    } else {
      const tickStep = song.timeSignature.denominator === 8 ? 0.5 : 1;
      for (let b = 0; b < song.totalBeats; b += tickStep) {
        beatTicks.push(beatToX(b));
      }
    }

    // Compute dynamic vertical layout clearances so note badges, crossover badges, and Ped. never overlap
    const badgeMode = settings.noteBadgeMode;
    const solfegeSystem: 'fixed' | 'movable' = settings.solfegeSystem;
    const showBadge = badgeMode !== 'none';
    const badgeFontSize =
      badgeMode === 'finger' ? 10.2 : badgeMode === 'jianpu' ? 9.4 : 8.4;
    const badgeLineGap = badgeMode === 'jianpu' ? 10.2 : 9.4;

    let maxBassClearY = BASS_BOTTOM_Y + 24;
    let minTrebleClearY = showSymbols ? TREBLE_TOP_Y - 10 : 22;
    const harmony = showSymbols
      ? layoutSymbols(measureAtBeat, beatToX, chordLookup, settings.handMode, totalWidth, symbolFontSize)
      : { symbols: [], bottom: 0, fontSize: symbolFontSize };
    const chordLayouts = new Map<
      string,
      {
        badgeLines: string[];
        badgeAnchorY: number;
        crossoverY: number;
      }
    >();

    for (const chord of chords) {
      const topMostY = Math.min(...chord.segments.map((s) => s.y));
      const bottomMostY = Math.max(...chord.segments.map((s) => s.y));

      const badgeLines: string[] = (() => {
        if (!showBadge) return [];
        if (badgeMode === 'finger') {
          const joined = chord.segments
            .map((s) =>
              formatNoteBadgeText(s.note.midi, s.note.finger, 'finger', song.keySignature),
            )
            .filter((v, idx, arr) => v !== '' && arr.indexOf(v) === idx)
            .join('·');
          return joined ? [joined] : [];
        }

        // Engraving still uses exact attacks for stems and ties. Suppress badges
        // across the whole onset window, even when it spans several stem groups.
        const activeChordMap =
          settings.handMode === 'both' ? chordLookup.byNoteId : chordLookup.singleHandByNoteId;
        if (chord.segments.some((s) => !s.isContinuation && activeChordMap.has(s.note.id))) {
          return [];
        }
        const uniquePcs = new Set(chord.segments.map((s) => s.note.midi % 12));
        if (uniquePcs.size >= 3) {
          const highestSeg = chord.segments.reduce((best, cur) =>
            cur.note.midi > best.note.midi ? cur : best,
          );
          const topLabel = formatNoteBadgeText(
            highestSeg.note.midi,
            highestSeg.note.finger,
            badgeMode,
            song.keySignature,
            solfegeSystem,
          );
          return topLabel ? [topLabel] : [];
        }

        // Preserve both notes of an interval. With extra octave doublings,
        // keep the highest representative of each pitch class.
        const labels: string[] = [];
        for (let i = chord.segments.length - 1; i >= 0; i--) {
          const { note } = chord.segments[i];
          if (chord.segments.length > 2 && !uniquePcs.delete(note.midi % 12)) continue;
          const label = formatNoteBadgeText(
            note.midi, note.finger, badgeMode, song.keySignature, solfegeSystem,
          );
          if (label && !labels.includes(label)) labels.push(label);
        }
        return labels;
      })();

      const extraStackHeight =
        badgeLines.length > 1 ? (badgeLines.length - 1) * badgeLineGap : 0;

      if (chord.hand === 'right') {
        const stemTop = chord.hasStem && chord.stemDir === -1 ? chord.stemTipY : topMostY;
        const badgeAnchorY = Math.min(TREBLE_TOP_Y - 10, stemTop - 9);
        const topBadgeY = badgeAnchorY - extraStackHeight;
        const visualTop =
          showBadge && badgeLines.length > 0 && !chord.segments[0].isContinuation
            ? topBadgeY - (badgeFontSize * 0.85)
            : Math.min(TREBLE_TOP_Y - 7, stemTop - 5);
        const crossoverY = visualTop - 9;
        // Always reserve vertical space for extreme high notes, stems, and badges
        minTrebleClearY = Math.min(minTrebleClearY, topMostY - 12, stemTop - 10);
        if (chord.hasCrossover) {
          minTrebleClearY = Math.min(minTrebleClearY, crossoverY - 8);
        } else if (showBadge && badgeLines.length > 0 && !chord.segments[0].isContinuation) {
          minTrebleClearY = Math.min(minTrebleClearY, topBadgeY - 11);
        }
        chordLayouts.set(chord.key, { badgeLines, badgeAnchorY, crossoverY });
      } else {
        const stemBot = chord.hasStem && chord.stemDir === 1 ? chord.stemTipY : bottomMostY;
        const badgeAnchorY = Math.max(BASS_BOTTOM_Y + 13, stemBot + 12);
        const bottomBadgeY = badgeAnchorY + extraStackHeight;
        const visualBot =
          showBadge && badgeLines.length > 0 && !chord.segments[0].isContinuation
            ? bottomBadgeY + 4
            : Math.max(BASS_BOTTOM_Y + 7, stemBot + 6);
        const crossoverY = visualBot + 10;
        const chordClearBottom = Math.max(
          bottomMostY + 12,
          stemBot + 10,
          chord.hasCrossover ? crossoverY + 8 : visualBot + 2,
        );
        if (chordClearBottom > maxBassClearY) {
          maxBassClearY = chordClearBottom;
        }
        chordLayouts.set(chord.key, { badgeLines, badgeAnchorY, crossoverY });
      }
    }

    // Reserve clearance for beamed stem tips as well
    for (const beam of beams) {
      if (beam.hand === 'right' && beam.stemDir === -1) {
        minTrebleClearY = Math.min(
          minTrebleClearY,
          Math.min(beam.primary.y1, beam.primary.y2) - 10,
        );
      } else if (beam.hand === 'left' && beam.stemDir === 1) {
        maxBassClearY = Math.max(
          maxBassClearY,
          Math.max(beam.primary.y1, beam.primary.y2) + 10,
        );
      }
    }

    const topShift = Math.max(0, Math.max(24, harmony.bottom + 4) - minTrebleClearY);
    const pedalY = Math.max(BASS_BOTTOM_Y + 34, maxBassClearY + 14);
    const svgHeight = Math.max(256, pedalY + 20) + topShift;

    return {
      boundaries,
      measures,
      beatToX,
      xToBeat,
      timeSignatureAtBeat,
      totalWidth,
      chords,
      beams,
      beamedChordKeys,
      ties,
      crossovers,
      beatTicks,
      chordLayouts,
      harmony,
      badgeFontSize,
      badgeLineGap,
      topShift,
      pedalY,
      svgHeight,
    };
  }, [
    song, chordLookup, showSymbols, symbolFontSize, pxPerBeat,
    settings.handMode, settings.noteBadgeMode, settings.solfegeSystem,
  ]);

  const sheetScale = Math.min(
    1,
    Math.max(showSymbols ? 0.1 : 0.28, (viewportHeight - 10) / engraved.svgHeight),
  );
  sheetScaleRef.current = sheetScale;
  const scaledHeaderWidth = Math.round(headerWidth * sheetScale);
  const scaledTotalWidth = Math.round(engraved.totalWidth * sheetScale);
  const scaledSvgHeight = Math.round(engraved.svgHeight * sheetScale);

  // Changing badge modes can change both the beat spacing and the fit scale.
  // Re-anchor immediately instead of leaving a paused cursor behind the clefs.
  useLayoutEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const beat = (snapshotRef?.current ?? snapshotLatestRef.current).currentBeat;
    const visibleWidth = Math.max(120, vp.clientWidth - scaledHeaderWidth);
    vp.scrollLeft = engraved.beatToX(beat) * sheetScale - visibleWidth * 0.28;
    syncWindow(vp);
  }, [engraved, scaledHeaderWidth, sheetScale, snapshotRef, syncWindow]);

  // A slash chord must enter the viewport as a unit, never as a lone bass or
  // root peeking out from under the sticky clefs. Only observe the virtual window.
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp || !engraved.harmony.bottom || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        (entry.target as SVGGElement).style.visibility =
          entry.intersectionRatio >= 0.999 ? 'visible' : 'hidden';
      }
    }, {
      root: vp,
      rootMargin: `0px -1px 0px -${scaledHeaderWidth + 1}px`,
      threshold: 0.999,
    });
    vp.querySelectorAll('.sheet-chord-symbol').forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [engraved.harmony, windowState, scaledHeaderWidth]);

  const activeNoteIdsKey = useMemo(() => {
    if (snapshot.activeNotes.length === 0) return '';
    return snapshot.activeNotes
      .map((n) => n.id)
      .sort()
      .join(',');
  }, [snapshot.activeNotes]);

  const currentBeatRounded = Math.floor(snapshot.currentBeat * 4) / 4;

  // Reset scroll window on song change
  useEffect(() => {
    const vp = viewportRef.current;
    if (vp) {
      vp.scrollLeft = 0;
      lastBucketRef.current = 0;
      setWindowState((prev) => ({ ...prev, bucket: 0 }));
      syncWindow(vp);
    }
  }, [song, syncWindow]);

  // Direct DOM 60fps playhead & smooth auto-scroll reading snapshotRef without React re-renders.
  // Sleeps completely when paused and settled (or tab hidden), waking on playback/seek/scroll/resize.
  useEffect(() => {
    let rafId: number | null = null;
    let cooldownTimerId: number | null = null;
    let disposed = false;

    const clearCooldownTimer = () => {
      if (cooldownTimerId !== null) {
        window.clearTimeout(cooldownTimerId);
        cooldownTimerId = null;
      }
    };

    const cancelFrame = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const schedule = () => {
      if (disposed) return;
      if (typeof document !== 'undefined' && document.hidden) {
        cancelFrame();
        clearCooldownTimer();
        return;
      }
      if (rafId === null) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    const loop = () => {
      rafId = null;
      if (disposed) return;
      if (typeof document !== 'undefined' && document.hidden) {
        clearCooldownTimer();
        return;
      }

      const snap = snapshotRef?.current ?? snapshotLatestRef.current;
      const playheadEl = playheadRef.current;
      const vp = viewportRef.current;
      const scale = sheetScaleRef.current;
      const px = engraved.beatToX(Math.max(0, Math.min(song.totalBeats, snap.currentBeat)));
      const scaledPx = px * scale;

      if (playheadEl) {
        playheadEl.style.transform = `translate3d(${scaledPx}px, 0, 0)`;
      }

      let keepAnimating = snap.isPlaying;

      if (vp) {
        const elapsedSinceManual = Date.now() - lastManualScrollRef.current;
        const allowScroll = snap.isPlaying || elapsedSinceManual >= 1600;
        if (allowScroll) {
          clearCooldownTimer();
          const curScaledHeader = Math.round(headerWidth * scale);
          const visibleWidth = Math.max(120, vp.clientWidth - curScaledHeader);
          const targetScrollLeft = scaledPx - visibleWidth * 0.28;
          const maxScroll = Math.max(0, vp.scrollWidth - vp.clientWidth);
          const clamped = Math.max(0, Math.min(maxScroll, targetScrollLeft));

          if (snap.isPlaying) {
            const diff = clamped - vp.scrollLeft;
            if (Math.abs(diff) > 1.5) {
              vp.scrollLeft += diff * 0.16;
            }
          } else if (Math.abs(clamped - vp.scrollLeft) > visibleWidth * 0.42) {
            const prevScrollLeft = vp.scrollLeft;
            vp.scrollLeft += (clamped - vp.scrollLeft) * 0.2;
            if (Math.abs(vp.scrollLeft - prevScrollLeft) > 0.25) {
              keepAnimating = true;
            }
          }
        } else if (!snap.isPlaying) {
          clearCooldownTimer();
          const remainingMs = Math.max(16, 1600 - elapsedSinceManual + 16);
          cooldownTimerId = window.setTimeout(() => {
            cooldownTimerId = null;
            schedule();
          }, remainingMs);
        }
        syncWindow(vp);
      }

      if (keepAnimating) {
        schedule();
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        cancelFrame();
        clearCooldownTimer();
      } else {
        schedule();
      }
    };

    scheduleLoopRef.current = schedule;
    if (wakeRef) {
      wakeRef.current = schedule;
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    schedule();
    return () => {
      disposed = true;
      scheduleLoopRef.current = null;
      if (wakeRef) {
        wakeRef.current = null;
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      cancelFrame();
      clearCooldownTimer();
    };
  }, [snapshotRef, wakeRef, song.totalBeats, engraved, headerWidth, syncWindow]);

  useEffect(() => {
    scheduleLoopRef.current?.();
  }, [snapshot.isPlaying, snapshot.currentBeat, viewportHeight, song]);

  const winMinX = Math.max(0, windowState.bucket * WINDOW_BUCKET_PX - WINDOW_PAD_LEFT);
  const winMaxX = Math.min(
    engraved.totalWidth,
    windowState.bucket * WINDOW_BUCKET_PX +
      windowState.widthBucket * WINDOW_BUCKET_PX +
      WINDOW_PAD_RIGHT,
  );

  const initialPlayheadX =
    engraved.beatToX(Math.max(0, Math.min(song.totalBeats, snapshot.currentBeat))) *
    sheetScale;

  const handleSvgClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = (e.clientX - rect.left) / sheetScaleRef.current;
    const beat = engraved.xToBeat(clickX);
    const clamped = Math.max(0, Math.min(song.totalBeats, beat));
    onSeekBeat(clamped);
  };

  const activeTimeSignature = engraved.timeSignatureAtBeat(currentBeatRounded);

  const sharpsCount = song.keySignature.sharps;
  const sigSymbol = sharpsCount >= 0 ? '♯' : '♭';
  const sigCount = Math.abs(sharpsCount);
  const trebleSigSteps = sharpsCount >= 0 ? TREBLE_SHARP_STEPS : TREBLE_FLAT_STEPS;
  const bassSigSteps = sharpsCount >= 0 ? BASS_SHARP_STEPS : BASS_FLAT_STEPS;

  return (
    <div className="sheet-card">
      <div className="sheet-toolbar">
        <div className="sheet-toolbar-left">
          <span className="sheet-key-tag">
            {lang === 'en' ? song.titleEn || song.titleZh : song.titleZh} ·{' '}
            {formatKeySignature(song.keySignature, lang)} ·{' '}
            {activeTimeSignature.numerator}/{activeTimeSignature.denominator} ·{' '}
            {song.bpm} BPM · {formatTempoMarking(song.tempoMarking, lang)}
          </span>
          <span className="sheet-seek-hint">{sheetText.seekHint}</span>
        </div>
        <div className="sheet-toolbar-right">
          <span>
            <span className="sheet-legend-dot" style={{ background: '#0284c7' }} />
            {sheetText.lh}
          </span>
          <span>
            <span className="sheet-legend-dot" style={{ background: '#d97706' }} />
            {sheetText.rh}
          </span>
          <span>
            <span className="sheet-legend-dot" style={{ background: '#b48216' }} />
            {sheetText.crossover}
          </span>
        </div>
      </div>

      <div
        ref={viewportRef}
        className="sheet-scroll-viewport"
        onScroll={(e) => {
          syncWindow(e.currentTarget);
          scheduleLoopRef.current?.();
        }}
        onWheel={() => {
          lastManualScrollRef.current = Date.now();
          scheduleLoopRef.current?.();
        }}
      >
        {/* Sticky Clef + Key Sig + Time Sig Header */}
        <div className="sheet-sticky-header" style={{ width: scaledHeaderWidth }}>
          <svg
            width={scaledHeaderWidth}
            height={scaledSvgHeight}
            viewBox={`0 0 ${headerWidth} ${engraved.svgHeight}`}
            aria-hidden="true"
          >
            <g transform={`translate(0, ${engraved.topShift})`}>
            {/* Staff lines */}
            {[0, 1, 2, 3, 4].map((i) => (
              <React.Fragment key={i}>
                <line
                  x1="14"
                  x2={headerWidth}
                  y1={TREBLE_TOP_Y + i * 10}
                  y2={TREBLE_TOP_Y + i * 10}
                  stroke="#3b3832"
                  strokeWidth="1"
                  opacity="0.72"
                />
                <line
                  x1="14"
                  x2={headerWidth}
                  y1={BASS_TOP_Y + i * 10}
                  y2={BASS_TOP_Y + i * 10}
                  stroke="#3b3832"
                  strokeWidth="1"
                  opacity="0.72"
                />
              </React.Fragment>
            ))}

            {/* Grand staff connecting line & curly brace */}
            <line
              x1="15"
              x2="15"
              y1={TREBLE_TOP_Y}
              y2={BASS_BOTTOM_Y}
              stroke="#1c1d22"
              strokeWidth="1.6"
            />
            <GrandBraceGlyph x={3} topY={TREBLE_TOP_Y} bottomY={BASS_BOTTOM_Y} />

            {/* Clefs */}
            <TrebleClefGlyph x={17} topY={TREBLE_TOP_Y} />
            <BassClefGlyph x={20} topY={BASS_TOP_Y} />

            {/* Key Signature Accidentals */}
            {Array.from({ length: sigCount }).map((_, idx) => {
              const ax = 56 + idx * 11.5;
              const ty = stepToY(trebleSigSteps[idx], 'right') + 6.4;
              const by = stepToY(bassSigSteps[idx], 'left') + 6.4;
              return (
                <React.Fragment key={idx}>
                  <text
                    x={ax}
                    y={ty}
                    fontSize="18.5"
                    fontWeight="700"
                    fill="#1c1d22"
                    textAnchor="middle"
                  >
                    {sigSymbol}
                  </text>
                  <text
                    x={ax}
                    y={by}
                    fontSize="18.5"
                    fontWeight="700"
                    fill="#1c1d22"
                    textAnchor="middle"
                  >
                    {sigSymbol}
                  </text>
                </React.Fragment>
              );
            })}

            {/* Stacked Time Signature */}
            {(() => {
              const tsX = 72 + sigCount * 11.5;
              return (
                <g
                  fill="#1c1d22"
                  fontFamily="var(--font-serif)"
                  fontWeight="700"
                  fontSize="24"
                  textAnchor="middle"
                >
                  <text x={tsX} y={TREBLE_TOP_Y + 18}>
                    {song.timeSignature.numerator}
                  </text>
                  <text x={tsX} y={TREBLE_TOP_Y + 38}>
                    {song.timeSignature.denominator}
                  </text>
                  <text x={tsX} y={BASS_TOP_Y + 18}>
                    {song.timeSignature.numerator}
                  </text>
                  <text x={tsX} y={BASS_TOP_Y + 38}>
                    {song.timeSignature.denominator}
                  </text>
                </g>
              );
            })()}
            </g>
          </svg>
        </div>

        {/* Scrollable Grand Staff Track */}
        <div
          className="sheet-track"
          style={{ width: scaledTotalWidth, height: scaledSvgHeight }}
          onClick={handleSvgClick}
          role="button"
          tabIndex={0}
          aria-label={sheetText.ariaLabel}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              onSeekBeat(Math.min(song.totalBeats, snapshot.currentBeat + 1));
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              onSeekBeat(Math.max(0, snapshot.currentBeat - 1));
            }
          }}
        >
          {/* Playhead cursor (driven directly by rAF transform3d) */}
          <div
            ref={playheadRef}
            className="sheet-playhead"
            style={{
              transform: `translate3d(${initialPlayheadX}px, 0, 0)`,
              top: engraved.harmony.bottom ? engraved.harmony.bottom * sheetScale + 3 : undefined,
            }}
            aria-hidden="true"
          />

          <SheetSvgContent
            song={song}
            engraved={engraved}
            winMinX={winMinX}
            winMaxX={winMaxX}
            sheetScale={sheetScale}
            handMode={settings.handMode}
            noteBadgeMode={settings.noteBadgeMode}
            showPedal={settings.showPedal}
            showDynamics={settings.showDynamics}
            currentBeatRounded={currentBeatRounded}
            activeNoteIdsKey={activeNoteIdsKey}
            lang={lang}
          />
        </div>
      </div>
    </div>
  );
};

export const SheetMusicView = React.memo(SheetMusicViewInner);
