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
import { AppLanguage, getUiText, isChineseLanguage, useAppPreferences } from '../i18n';
import { shouldRenderFrame } from '../utils/framePacer';
import {
  dynamicToLabel,
  formatKeySignature,
  formatNoteBadgeText,
  formatTempoMarking,
  getBeatsPerMeasure,
  getPedalLabel,
} from '../utils/musicTheory';
import { StaffMeter } from './StaffGlyph';
import {
  BRAVURA_GLYPHS,
  smuflDynamicGlyph,
  arpeggioTransforms,
  accidentalGlyph,
  flagGlyph,
  noteheadGlyph,
  PEDAL_FONT_FAMILY,
  TIME_SIG_INLINE_SCALE,
  livePedalBracket,
} from '../utils/bravuraSmufl';
import {
  BASS_FLAT_STEPS,
  BASS_SHARP_STEPS,
  STAFF_STEP_PX,
  PIANO_BEAM,
  sheetMeter,
  simplifyDisplayDynamics,
  TREBLE_FLAT_STEPS,
  TREBLE_SHARP_STEPS,
  buildTiePath,
  buildBeamPolygonPath,
  type BeamSegment,
  classifyDurationBeats,
  computeBeamGroupGeometry,
  computeChordNoteheadOffsets,
  computeLedgerLines,
  computeTieCurveDirection,
  detectRolledChordAnchors,
  getMeasureBeamUnit,
  midiToDiatonicStaffStep,
  normalizeTimeSignatureChanges,
  resolveMeasureAccidental,
  fingerBadgeLines,
  FINGER_LINE_GAP,
  FINGERING_CENTER_RATIO,
  shiftFingerBadgeGeometry,
  FINGERING_FONT_FAMILY,
  staffStepToY,
  type AccidentalSymbol,
} from '../utils/sheetEngraving';
import {
  buildChordSymbolLookup,
  formatChordSymbolDisplay,
  type ChordSymbolLookup,
} from '../utils/chordSymbol';
import { detectHandPositionShifts } from '../utils/handPositionShift';
import {
  computeSheetPlayheadPx,
  formatSheetPlayheadTransform,
  syncSheetPlayheadDom,
} from '../utils/playbackDomSync';
import {
  type SheetRenderMeasure,
  canUseSheetCanvasTiles,
  computeActiveOverlayBounds,
  renderSheetTileToCanvas,
  resolveSheetFontStacks,
} from '../utils/sheetCanvasRenderer';

export { normalizeTimeSignatureChanges };

export interface SheetMusicViewProps {
  song: SongDefinition;
  snapshot: PlaybackSnapshot;
  snapshotRef?: React.MutableRefObject<PlaybackSnapshot>;
  wakeRef?: React.MutableRefObject<(() => void) | null>;
  activeUpdaterRef?: React.MutableRefObject<((snapshot: PlaybackSnapshot) => void) | null>;
  settings: VisualizerSettings;
  onSeekBeat: (beat: number) => void;
}

const WINDOW_BUCKET_PX = 640;
const WINDOW_PAD_LEFT = 640;
const WINDOW_PAD_RIGHT = 1120;
const SCROLL_ANCHOR_STEP = 512;

const STEP = STAFF_STEP_PX; // px per diatonic step (line spacing = 10px)
const TREBLE_TOP_Y = 62; // F5 (step 10)
const BASS_TOP_Y = 154; // A3 (step -2)
const BASS_BOTTOM_Y = BASS_TOP_Y + 40; // G2 (step -10) = 194
const DYNAMICS_Y = 130;
const LEFT_PAD = 24;
const RIGHT_PAD = 56;
const STEM_LEN = 25;
const TIME_SIG_GUTTER = 56;
const TIME_SIG_OFFSET_X = 20;

function stepToY(diatonicStep: number, hand: Hand): number {
  return hand === 'right'
    ? staffStepToY(diatonicStep, TREBLE_TOP_Y, 'treble', STEP)
    : staffStepToY(diatonicStep, BASS_TOP_Y, 'bass', STEP);
}

function getLedgerSteps(diatonicStep: number, hand: Hand): number[] {
  return computeLedgerLines(diatonicStep, hand === 'right' ? 'treble' : 'bass');
}

export type MeasureBoundary = SheetRenderMeasure;

const FAST_SHEET_BPM = 150;
const PAGE_SPAN = 0.76;

// Fit whole bars between turns, keeping the next entrance visible on the right.
// Only subdivide a bar when it cannot fit by itself (e.g. on a narrow phone).
export function buildSheetPages(measures: MeasureBoundary[], endX: number, width: number) {
  const starts = [0];
  const inset = width * 0.08;
  const span = Math.max(1, width * PAGE_SPAN);
  let start = LEFT_PAD;
  for (let i = 0; i < measures.length && endX - start > width - 2 * inset; i++) {
    const bar = measures[i].barX;
    const length = (measures[i + 1]?.barX ?? endX) - bar;
    const parts = Math.ceil(length / span - 1e-6);
    for (let part = 0; part < parts; part++) {
      if (bar + length * (part + 1) / parts > start + span + 1e-6) {
        start = bar + length * part / parts;
        starts.push(start);
      }
    }
  }
  return (x: number) => {
    let lo = 0, hi = starts.length;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >>> 1;
      if (starts[mid] <= x) lo = mid;
      else hi = mid;
    }
    return Math.max(0, starts[lo] - inset);
  };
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
  flags: 0 | 1 | 2 | 3;
  segments: (SplitSegment & { headOffsetX: number; accidentalOffsetX: number })[];
  hasCrossover: boolean;
  hasShift: boolean;
  isRolled: boolean;
  arpeggioX?: number;
}

// Keep the beat grid intact. If the glyphs leave no clear column, print the
// barline only between the staves instead of drawing through a note.
export function layoutPianoBarlines(measures: MeasureBoundary[], chords: ChordGroup[]) {
  let first = 0;
  for (const m of measures) {
    if (!m.beat || m.timeSignatureChange) continue;
    const x = m.barX;
    while (first < chords.length && chords[first].x < x - 72) first++;
    let left = x - 48;
    let right = x - 10;
    for (let i = first; i < chords.length && chords[i].x < x + 48; i++) {
      const c = chords[i];
      for (const seg of c.segments) {
        const head = c.x + seg.headOffsetX;
        if (c.x < x - 1e-6) left = Math.max(left, head + 9);
        else right = Math.min(right, head + (seg.accidentalSymbol ? seg.accidentalOffsetX - 7 : -9));
      }
      if (c.x < x && c.flags && c.stemDir === -1) left = Math.max(left, c.stemX + 11);
      if (c.x >= x && c.arpeggioX !== undefined) right = Math.min(right, c.arpeggioX - 3);
    }
    m.ruleX = left <= right ? right : null;
  }
}

interface BeamSpan {
  key: string;
  hand: Hand;
  stemDir: 1 | -1;
  primary: BeamSegment;
  secondary: BeamSegment[];
  tertiary: BeamSegment[];
  chordKeys: Set<string>;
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
  <path
    d={BRAVURA_GLYPHS.gClef.d}
    transform={`translate(${x + 4}, ${topY + 30})`}
    fill="#1c1d22"
  />
);

const BassClefGlyph: React.FC<{ x: number; topY: number }> = ({ x, topY }) => (
  <path
    d={BRAVURA_GLYPHS.fClef.d}
    transform={`translate(${x + 2}, ${topY + 10})`}
    fill="#1c1d22"
  />
);

const GrandBraceGlyph: React.FC<{ x: number; topY: number; bottomY: number }> = ({
  x,
  topY,
  bottomY,
}) => {
  const g = BRAVURA_GLYPHS.brace;
  const sy = Math.max(10, bottomY - topY) / (g.y1 - g.y0);
  const sx = Math.min(2.8, sy);
  const tx = (x + 12) - g.x1 * sx;
  const ty = bottomY - g.y1 * sy;
  return (
    <path
      d={g.d}
      transform={`translate(${tx}, ${ty}) scale(${sx}, ${sy})`}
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
    const width = Math.ceil(ctx?.measureText(formatChordSymbolDisplay(symbol)).width ?? symbol.length * fontSize) + 14;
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
  displayDynamics: SongDefinition['dynamics'];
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
  ties: { id: string; x1: number; y1: number; x2: number; y2: number; hand: Hand; curveDir: 1 | -1 }[];
  crossovers: { id: string; x1: number; y1: number; x2: number; y2: number }[];
  tempoLabels: { beat: number; label: string; x: number; y: number }[];
  fermatas: { beat: number; hand: Hand; x: number; y: number; inverted: boolean }[];
  dynamicYForBeat: (beat: number) => number;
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
  hasAnyShift: boolean;
  hasAnyCrossover: boolean;
}

interface SheetSvgTileProps {
  tileIdx: number;
  song: SongDefinition;
  engraved: SheetEngravedData;
  sheetScale: number;
  handMode: HandPracticeMode;
  noteBadgeMode: NoteBadgeMode;
  showPedal: boolean;
  showDynamics: boolean;
  lang: AppLanguage;
  onMountTile: (tileIdx: number, el: SVGSVGElement | null) => void;
}

function SheetPaper({ x = 0, width, height }: { x?: number; width: number; height: number }) {
  const id = React.useId();
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#faf7f0" />
          <stop offset="1" stopColor="#f4ede0" />
        </linearGradient>
      </defs>
      <rect x={x} width={width} height={height} fill={`url(#${id})`} />
    </>
  );
}

const SheetSvgTile: React.FC<SheetSvgTileProps> = React.memo(
  ({
    tileIdx,
    song,
    engraved,
    sheetScale,
    handMode,
    noteBadgeMode,
    showPedal,
    showDynamics,
    lang,
    onMountTile,
  }) => {
    const crossoverTag = getUiText(lang).sheet.crossoverTag;
    const svgRef = useCallback(
      (el: SVGSVGElement | null) => {
        onMountTile(tileIdx, el);
      },
      [tileIdx, onMountTile],
    );

    const safeScale = sheetScale > 0 ? sheetScale : 1;
    const px0 = Math.round(tileIdx * WINDOW_BUCKET_PX * safeScale);
    const px1 = Math.round(
      Math.min(engraved.totalWidth, (tileIdx + 1) * WINDOW_BUCKET_PX) * safeScale,
    );
    const tileCssW = Math.max(1, px1 - px0);
    const winMinX = px0 / safeScale;
    const winMaxX = px1 / safeScale;
    const winWidth = Math.max(1e-3, winMaxX - winMinX);
    const staffEndX = Math.min(winMaxX, engraved.totalWidth - RIGHT_PAD + 14);
    const staffStartX = Math.max(0, winMinX);

    const visibleBeatTicks = useMemo(
      () => engraved.beatTicks.filter((tx) => tx >= winMinX - 2 && tx <= winMaxX + 2),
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
        return x2 >= winMinX - 8 && x1 <= winMaxX + 8;
      });
    }, [showPedal, song.pedalEvents, engraved, winMinX, winMaxX]);

    const visibleDynamics = useMemo(() => {
      if (!showDynamics) return [];
      const out: { d: SongDefinition['dynamics'][number]; idx: number; dx: number; nextBeat: number }[] = [];
      for (let idx = 0; idx < engraved.displayDynamics.length; idx++) {
        const d = engraved.displayDynamics[idx];
        const dx = engraved.beatToX(d.beat);
        if (dx >= winMinX - 40 && dx <= winMaxX + 40) {
          const nextBeat = engraved.displayDynamics[idx + 1]?.beat ?? song.totalBeats + 1;
          out.push({ d, idx, dx, nextBeat });
        }
      }
      return out;
    }, [showDynamics, song.totalBeats, engraved, winMinX, winMaxX]);

    const visibleCrossovers = useMemo(
      () =>
        engraved.crossovers.filter(
          (cx) => Math.max(cx.x1, cx.x2) >= winMinX - 16 && Math.min(cx.x1, cx.x2) <= winMaxX + 16,
        ),
      [engraved.crossovers, winMinX, winMaxX],
    );

    const visibleTempoLabels = useMemo(
      () =>
        engraved.tempoLabels.filter((t) => t.x >= winMinX - 80 && t.x <= winMaxX + 40),
      [engraved.tempoLabels, winMinX, winMaxX],
    );

    const visibleFermatas = useMemo(
      () =>
        engraved.fermatas.filter((f) => f.x >= winMinX - 24 && f.x <= winMaxX + 24),
      [engraved.fermatas, winMinX, winMaxX],
    );

    const visibleTies = useMemo(
      () =>
        engraved.ties.filter(
          (tie) => Math.max(tie.x1, tie.x2) >= winMinX - 8 && Math.min(tie.x1, tie.x2) <= winMaxX + 8,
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
      () => symbols.filter((s) => s.x + s.width / 2 >= winMinX - 4 && s.x - s.width / 2 <= winMaxX + 4),
      [symbols, winMinX, winMaxX],
    );

    const finalBarX = engraved.beatToX(song.totalBeats);
    const showFinalBar = finalBarX >= winMinX - 20 && finalBarX <= winMaxX + 20;

    return (
      <svg
        ref={svgRef}
        className="sheet-svg-tile"
        width={tileCssW}
        height={engraved.svgHeight * safeScale}
        viewBox={`${winMinX} 0 ${winWidth} ${engraved.svgHeight}`}
        style={{ left: `${px0}px` }}
      >
        <SheetPaper x={winMinX} width={winWidth} height={engraved.svgHeight} />
        {visibleSymbols.map(({ anchorId, hand, symbol, x, y }) => (
          <g
            key={anchorId}
            className="sheet-chord-symbol"
            data-hand={hand}
            transform={`translate(${x}, ${y})`}
          >
            <text
              y={fontSize * 0.35}
              textAnchor="middle"
              fontFamily="Arial, sans-serif"
              fontSize={fontSize}
              fontWeight="700"
              fill="#2b2117"
            >
              {formatChordSymbolDisplay(symbol)}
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
            const bx = m.ruleX ?? m.barX;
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
                  y1={m.ruleX === null ? TREBLE_TOP_Y + 40 : TREBLE_TOP_Y}
                  y2={m.ruleX === null ? BASS_TOP_Y : BASS_BOTTOM_Y}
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
                    <StaffMeter meter={ts} x={sigX} top={TREBLE_TOP_Y} scale={TIME_SIG_INLINE_SCALE} />
                    <StaffMeter meter={ts} x={sigX} top={BASS_TOP_Y} scale={TIME_SIG_INLINE_SCALE} />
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
            const bracket = livePedalBracket(x1, x2);
            return (
              <g
                key={`ped-${p.startBeat}-${idx}`}
                className="sheet-pedal-group"
                data-start={p.startBeat}
                data-end={p.endBeat}
              >
                <title>{getPedalLabel('sustain', lang, true)}</title>
                {bracket.showLabel && (
                  <text
                    x={x1 + 1}
                    y={engraved.pedalY + 1.5}
                    fontFamily={PEDAL_FONT_FAMILY}
                    fontStyle="italic"
                    fontWeight="700"
                    fontSize="11"
                  >
                    Ped.
                  </text>
                )}
                <path
                  className="sheet-pedal-bracket"
                  d={`M ${bracket.start} ${engraved.pedalY + 2} L ${bracket.end} ${engraved.pedalY + 2} L ${bracket.end} ${engraved.pedalY - 5}`}
                  fill="none"
                  strokeLinejoin="miter"
                />
              </g>
            );
          })}

          {/* Dynamic Markings (Bravura SMuFL) */}
          {visibleDynamics.map(({ d, idx, dx, nextBeat }) => {
            const dg = smuflDynamicGlyph(d.marking);
            const dy = engraved.dynamicYForBeat(d.beat);
            if (dg) {
              const gm = BRAVURA_GLYPHS[dg];
              return (
                <path
                  key={`${d.beat}-${idx}`}
                  className="sheet-dynamic-mark"
                  data-start={d.beat}
                  data-end={nextBeat}
                  d={gm.d}
                  transform={`translate(${dx - gm.cx * 0.62}, ${dy}) scale(0.62)`}
                >
                  <title>{dynamicToLabel(d.marking, lang)}</title>
                </path>
              );
            }
            return (
              <text
                key={`${d.beat}-${idx}`}
                className="sheet-dynamic-mark"
                data-start={d.beat}
                data-end={nextBeat}
                x={dx}
                y={dy}
                fontFamily="var(--font-serif)"
                fontStyle="italic"
                fontWeight="700"
                textAnchor="middle"
              >
                <title>{dynamicToLabel(d.marking, lang)}</title>
                {d.marking}
              </text>
            );
          })}

          {/* Expressive Tempo Markings (rit., a tempo, Presto, ...) */}
          {visibleTempoLabels.map((t, idx) => (
            <text
              key={`tempo-${t.beat}-${idx}`}
              className="sheet-tempo-mark"
              data-beat={t.beat}
              x={t.x}
              y={t.y}
              fontFamily="var(--font-serif)"
              fontStyle="italic"
              fontWeight="700"
              fontSize="11.5"
              fill="#7c4314"
              textAnchor="start"
            >
              {t.label}
            </text>
          ))}

          {/* Fermata Glyphs (Bravura SMuFL) */}
          {visibleFermatas.map((f, idx) => {
            const muted = handMode !== 'both' && handMode !== f.hand;
            const fg = BRAVURA_GLYPHS[f.inverted ? 'fermataBelow' : 'fermataAbove'];
            return (
              <path
                key={`fermata-${f.beat}-${f.hand}-${idx}`}
                className="sheet-fermata-mark"
                data-beat={f.beat}
                data-hand={f.hand}
                data-orientation={f.inverted ? 'below' : 'above'}
                d={fg.d}
                transform={`translate(${f.x - fg.cx * 0.78}, ${f.y}) scale(0.78)`}
                fill="#1c1d22"
                opacity={muted ? 0.25 : 0.92}
              />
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
                stroke="#9333ea"
                strokeWidth="1.3"
                strokeDasharray="3 3"
                opacity="0.78"
              />
            );
          })}

          {/* Tie Arcs across barlines */}
          {visibleTies.map((tie) => (
            <path
              key={tie.id}
              d={buildTiePath(tie.x1, tie.y1, tie.x2, tie.y2, tie.curveDir, 4)}
              fill="none"
              stroke="#1c1d22"
              strokeWidth="1.35"
              opacity="0.82"
            />
          ))}

          {/* Beams */}
          {visibleBeams.map((beam) => {
            const mutedHand = handMode !== 'both' && handMode !== beam.hand;
            const beamColor = '#1d1f26';
            return (
              <g key={beam.key} opacity={mutedHand ? 0.25 : 0.96}>
                <path
                  className="sheet-beam-primary"
                  data-hand={beam.hand}
                  d={buildBeamPolygonPath(beam.primary, PIANO_BEAM.primary, 0.65)}
                  fill={beamColor}
                />
                {beam.secondary.map((sec, sIdx) => (
                  <path
                    key={sIdx}
                    d={buildBeamPolygonPath(sec, PIANO_BEAM.secondary, 0.65)}
                    fill={beamColor}
                  />
                ))}
                {beam.tertiary.map((sec, sIdx) => (
                  <path
                    key={`third-${sIdx}`}
                    d={buildBeamPolygonPath(sec, PIANO_BEAM.tertiary, 0.65)}
                    fill={beamColor}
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
            />
          ))}
        </g>
      </svg>
    );
  },
);

// Active note highlights are toggled directly via DOM classes (.is-active) during playback
// so React never re-renders SVG chords when the playhead crosses notes.
interface SheetChordProps {
  chord: ChordGroup;
  engraved: SheetEngravedData;
  handMode: HandPracticeMode;
  noteBadgeMode: NoteBadgeMode;
  crossoverTag: string;
}

const SheetChord = React.memo(
  ({ chord, engraved, handMode, noteBadgeMode, crossoverTag }: SheetChordProps) => {
    const isMuted = handMode !== 'both' && handMode !== chord.hand;
    const isBeamed = engraved.beamedChordKeys.has(chord.key);
    const noteIdsAttr = chord.segments.map((s) => s.note.id).join(' ');

    const layout = engraved.chordLayouts.get(chord.key) ?? {
      badgeLines: [],
      badgeAnchorY: chord.hand === 'right' ? TREBLE_TOP_Y - 12 : BASS_BOTTOM_Y + 15,
      crossoverY: chord.hand === 'right' ? TREBLE_TOP_Y - 30 : BASS_BOTTOM_Y + 30,
    };
    const { badgeLines, badgeAnchorY, crossoverY } = layout;

    return (
      <g
        className="sheet-chord-group"
        data-hand={chord.hand}
        data-note-ids={noteIdsAttr}
        opacity={isMuted ? 0.24 : 1}
      >
        {chord.hasStem && (
          <line
            className="sheet-chord-stem"
            data-beamed={isBeamed || undefined}
            x1={chord.stemX}
            x2={chord.stemX}
            y1={chord.stemBaseY}
            y2={chord.stemTipY}
          />
        )}

        {!isBeamed && chord.flags >= 1 && (() => {
          const flagName = flagGlyph(chord.flags, chord.stemDir);
          return (
            <path
              className="sheet-chord-flag"
              d={BRAVURA_GLYPHS[flagName].d}
              transform={`translate(${chord.stemX - 0.6}, ${chord.stemTipY})`}
            />
          );
        })()}

        {chord.isRolled && chord.arpeggioX !== undefined && chord.segments.length >= 2 && (
          <g className="sheet-chord-arpeggio">
            {arpeggioTransforms(
              chord.arpeggioX,
              Math.min(...chord.segments.map((s) => s.y)),
              Math.max(...chord.segments.map((s) => s.y)),
            ).map((transform, i) => (
              <path key={i} d={BRAVURA_GLYPHS.wiggleArpeggiatoUp.d} transform={transform} />
            ))}
          </g>
        )}

        {chord.segments.map((seg) => {
          const nx = chord.x + seg.headOffsetX;
          const ny = seg.y;
          const ledgers = getLedgerSteps(seg.diatonicStep, chord.hand);

          return (
            <g
              key={seg.segId}
              className="sheet-note-seg"
              data-note-id={seg.note.id}
              data-hand={chord.hand}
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

              <ellipse
                className="sheet-note-halo"
                cx={nx}
                cy={ny}
                rx={8.5}
                ry={6.4}
                transform={`rotate(-18 ${nx} ${ny})`}
              />

              {seg.accidentalSymbol && (() => {
                const ag = BRAVURA_GLYPHS[accidentalGlyph(seg.accidentalSymbol)];
                return (
                  <path
                    className="sheet-note-accidental"
                    data-accidental={seg.accidentalSymbol}
                    d={ag.d}
                    transform={`translate(${nx + seg.accidentalOffsetX - ag.cx * 0.82}, ${ny}) scale(0.82)`}
                  />
                );
              })()}

              {(() => {
                const headName = noteheadGlyph(chord.isHollow, chord.hasStem);
                const hg = BRAVURA_GLYPHS[headName];
                const hScale = headName === 'noteheadWhole' ? 0.92 : 1;
                return (
                  <path
                    className="sheet-note-head"
                    data-cx={nx}
                    d={hg.d}
                    transform={`translate(${nx - hg.cx * hScale}, ${ny}) scale(${hScale})`}
                  />
                );
              })()}

              {chord.hasDot && (() => {
                const dg = BRAVURA_GLYPHS.augmentationDot;
                const dotY = ny % 10 === 8 || ny % 10 === 2 ? ny - 3 : ny;
                return (
                  <path
                    className="sheet-note-dot"
                    d={dg.d}
                    transform={`translate(${nx + 9.5 - dg.cx * 0.95}, ${dotY}) scale(0.95)`}
                  />
                );
              })()}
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
              fill="#f5f3ff"
              stroke="rgba(147, 51, 234, 0.58)"
              strokeWidth="0.95"
            />
            <text
              x="0"
              y="2.2"
              fontSize="7.5"
              fontWeight="700"
              fill="#7e22ce"
              textAnchor="middle"
            >
              {crossoverTag}
            </text>
          </g>
        )}

        {noteBadgeMode !== 'none' &&
          badgeLines.length > 0 && (
            <g className={noteBadgeMode === 'finger' && chord.hasShift ? 'sheet-shift-badge-group' : undefined}>
              {noteBadgeMode === 'finger' && chord.hasShift && (() => {
                const baseY =
                  chord.hand === 'right'
                    ? badgeAnchorY - (badgeLines.length - 1) * engraved.badgeLineGap
                    : badgeAnchorY;
                const topCenterY = baseY - engraved.badgeFontSize * FINGERING_CENTER_RATIO;
                const botCenterY = baseY + (badgeLines.length - 1) * engraved.badgeLineGap - engraved.badgeFontSize * FINGERING_CENTER_RATIO;
                if (badgeLines.length === 1 && badgeLines[0].length <= 1) {
                  return (
                    <circle
                      className="sheet-shift-ring"
                      cx={chord.x}
                      cy={topCenterY}
                      r={7.2}
                    />
                  );
                }
                const capR = 6.7;
                const capH = (botCenterY - topCenterY) + capR * 2;
                return (
                  <rect
                    className="sheet-shift-ring"
                    x={chord.x - capR}
                    y={topCenterY - capR}
                    width={capR * 2}
                    height={capH}
                    rx={capR}
                  />
                );
              })()}
              <text
                className={`sheet-chord-badge${noteBadgeMode === 'finger' ? ' sheet-finger-badge' : ''}`}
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
                    ? FINGERING_FONT_FAMILY
                    : 'var(--font-sans)'
                }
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
            </g>
          )}
      </g>
    );
  },
);

interface SheetCanvasTileProps {
  tileIdx: number;
  song: SongDefinition;
  engraved: SheetEngravedData;
  sheetScale: number;
  handMode: HandPracticeMode;
  noteBadgeMode: NoteBadgeMode;
  showPedal: boolean;
  showDynamics: boolean;
  crossoverTag: string;
  fontReadyTick: number;
}

const SheetCanvasTile: React.FC<SheetCanvasTileProps> = React.memo(
  ({
    tileIdx,
    song,
    engraved,
    sheetScale,
    handMode,
    noteBadgeMode,
    showPedal,
    showDynamics,
    crossoverTag,
    fontReadyTick,
  }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const safeScale = sheetScale > 0 ? sheetScale : 1;
    const px0 = Math.round(tileIdx * WINDOW_BUCKET_PX * safeScale);
    const px1 = Math.round(
      Math.min(engraved.totalWidth, (tileIdx + 1) * WINDOW_BUCKET_PX) * safeScale,
    );
    const tileCssW = Math.max(1, px1 - px0);
    const tileCssH = Math.max(1, Math.round(engraved.svgHeight * safeScale));
    const winMinX = px0 / safeScale;
    const winMaxX = px1 / safeScale;

    useLayoutEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      renderSheetTileToCanvas(canvas, {
        song,
        engraved,
        winMinX,
        winMaxX,
        tileCssW,
        tileCssH,
        sheetScale: safeScale,
        handMode,
        noteBadgeMode,
        showPedal,
        showDynamics,
        crossoverTag,
        skipHarmonySymbols: true,
      });
    }, [
      song,
      engraved,
      winMinX,
      winMaxX,
      tileCssW,
      tileCssH,
      safeScale,
      handMode,
      noteBadgeMode,
      showPedal,
      showDynamics,
      crossoverTag,
      fontReadyTick,
    ]);

    return (
      <canvas
        ref={canvasRef}
        className="sheet-canvas-tile"
        style={{ left: `${px0}px`, width: `${tileCssW}px`, height: `${tileCssH}px` }}
        aria-hidden="true"
      />
    );
  },
);

const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvgEl(tag: string): SVGElement {
  return document.createElementNS(SVG_NS, tag);
}

const SheetMusicViewInner: React.FC<SheetMusicViewProps> = ({
  song,
  snapshot,
  snapshotRef,
  wakeRef,
  activeUpdaterRef,
  settings,
  onSeekBeat,
}) => {
  const { lang } = useAppPreferences();
  const sheetText = getUiText(lang).sheet;
  const useCanvasTiles = useMemo(() => canUseSheetCanvasTiles(), []);
  const [fontReadyTick, setFontReadyTick] = useState(0);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const motionLayerRef = useRef<HTMLDivElement | null>(null);
  const harmonyOverlayRef = useRef<SVGSVGElement | null>(null);
  const activeOverlayRef = useRef<SVGSVGElement | null>(null);
  const playheadRef = useRef<HTMLDivElement | null>(null);
  const timeSigTextRef = useRef<HTMLSpanElement | null>(null);
  const lastOverlayKeyRef = useRef<string>('');
  const lastOverlayBoundsKeyRef = useRef<string>('');
  const lastOverlayBeatQuarterRef = useRef<number>(-1);
  const activeChordsScratchRef = useRef<ChordGroup[]>([]);
  const activeChordSeenRef = useRef<Set<ChordGroup>>(new Set());
  const activePedalsScratchRef = useRef<Array<{ startBeat: number; endBeat: number; x1: number; x2: number }>>([]);
  const activeDynamicsScratchRef = useRef<Array<{ startBeat: number; endBeat: number; dx: number; dy: number; marking: string }>>([]);

  useEffect(() => {
    if (!useCanvasTiles || typeof document === 'undefined' || !document.fonts) return;
    if (document.fonts.status === 'loaded') return;
    let cancelled = false;
    void document.fonts.ready.then(() => {
      if (!cancelled) setFontReadyTick((n) => n + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [useCanvasTiles]);
  const lastManualScrollRef = useRef<number>(0);
  const manualPausedBrowseRef = useRef<boolean>(false);
  const lastPausedBeatRef = useRef<number>(snapshot.currentBeat);
  const wasPlayingRef = useRef<boolean>(snapshot.isPlaying);
  const scheduleLoopRef = useRef<(() => void) | null>(null);
  const snapshotLatestRef = useRef<PlaybackSnapshot>(snapshot);
  snapshotLatestRef.current = snapshot;

  // Cached layout dimensions to avoid forcing synchronous reflow inside rAF
  const vpClientWidthRef = useRef<number>(1280);
  const vpScrollWidthRef = useRef<number>(0);
  const scrollLeftRef = useRef<number>(0);
  const scrollAnchorRef = useRef<number>(0);
  const programmaticScrollRef = useRef<number>(-1);
  const lastSubOffsetRef = useRef<number>(0);

  // Imperative SVG active-note highlight lookup tables (incrementally indexed per mounted tile)
  const tileElsRef = useRef<Map<number, SVGSVGElement>>(new Map());
  const tileIndexMapRef = useRef<
    Map<
      number,
      {
        segEntries: Array<[string, Element]>;
        chordEntries: Array<[string, Element]>;
        pedals: Array<{ el: Element; start: number; end: number; active: boolean }>;
        dynamics: Array<{ el: Element; start: number; end: number; active: boolean }>;
        harmonySymbols: Element[];
      }
    >
  >(new Map());
  const lastIndexSignatureRef = useRef<unknown>(null);
  const noteSegMapRef = useRef<Map<string, Element[]>>(new Map());
  const noteChordMapRef = useRef<Map<string, Element[]>>(new Map());
  const activeSegBufRef = useRef<[Set<Element>, Set<Element>]>([new Set(), new Set()]);
  const activeChordBufRef = useRef<[Set<Element>, Set<Element>]>([new Set(), new Set()]);
  const activeIdsBufRef = useRef<[Set<string>, Set<string>]>([new Set(), new Set()]);
  const activeBufIdxRef = useRef<0 | 1>(0);
  const pedalItemsRef = useRef<Array<{ el: Element; start: number; end: number; active: boolean }>>([]);
  const dynamicItemsRef = useRef<Array<{ el: Element; start: number; end: number; active: boolean }>>([]);
  const lastTimeSigLabelRef = useRef<string>('');
  const lastBeatQuarterRef = useRef<number>(-1);
  const hasPlayheadPxRef = useRef<boolean>(false);
  const lastPlayheadPxRef = useRef<number>(0);

  const handleMountTile = useCallback((tileIdx: number, el: SVGSVGElement | null) => {
    if (el) tileElsRef.current.set(tileIdx, el);
    else tileElsRef.current.delete(tileIdx);
  }, []);

  const [viewportWidth, setViewportWidth] = useState(1280);
  const [viewportHeight, setViewportHeight] = useState<number>(280);
  const sheetScaleRef = useRef<number>(1);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const readMetrics = () => {
      const rect = vp.getBoundingClientRect();
      if (rect.height > 0) setViewportHeight(rect.height);
      if (vp.clientWidth > 0) {
        vpClientWidthRef.current = vp.clientWidth;
        setViewportWidth(vp.clientWidth);
      }
      if (vp.scrollWidth > 0) vpScrollWidthRef.current = vp.scrollWidth;
    };
    readMetrics();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(readMetrics);
    ro.observe(vp);
    return () => ro.disconnect();
  }, []);

  const [windowState, setWindowState] = useState<{ bucket: number; widthBucket: number }>({
    bucket: 0,
    widthBucket: 4,
  });
  const lastBucketRef = useRef<number>(0);
  const lastWidthBucketRef = useRef<number>(4);

  const syncWindowFromScrollLeft = useCallback((scrollLeft: number) => {
    const scale = sheetScaleRef.current;
    const bucket = Math.floor(Math.max(0, scrollLeft / scale) / WINDOW_BUCKET_PX);
    const widthBucket = Math.max(
      2,
      Math.ceil(((vpClientWidthRef.current || 1280) / scale) / WINDOW_BUCKET_PX),
    );
    if (bucket !== lastBucketRef.current || widthBucket !== lastWidthBucketRef.current) {
      lastBucketRef.current = bucket;
      lastWidthBucketRef.current = widthBucket;
      setWindowState({ bucket, widthBucket });
    }
  }, []);

  const syncWindow = useCallback((vp: HTMLDivElement | null) => {
    if (!vp) return;
    scrollLeftRef.current = vp.scrollLeft;
    syncWindowFromScrollLeft(scrollLeftRef.current);
  }, [syncWindowFromScrollLeft]);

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
  const meter = sheetMeter(song.timeSignature);
  const normalSpacing = Math.max(
    meter.denominator === 8 ? 116 : 78,
    showSymbols ? symbolFontSize * 6 : 0,
  );
  // Keep a four-beat bar together on phones without scaling down the glyphs.
  const compactSpacing = Math.max(52, Math.floor((viewportWidth - headerWidth) * PAGE_SPAN / 4));
  const pxPerBeat = song.bpm * settings.tempoScale >= FAST_SHEET_BPM && viewportHeight >= 200
    ? Math.min(normalSpacing, compactSpacing)
    : normalSpacing;
  const engraved = useMemo(() => {
    const timeline = buildMeasureTimeline(song, pxPerBeat);
    const { boundaries, measures, beatToX, xToBeat, timeSignatureAtBeat, measureAtBeat, totalWidth, hasMeterChanges } = timeline;
    const pickup = song.pickupBeats ?? 0;

    // Split notes across measure boundaries (and compound 6/8 dotted-quarter + quarter ties)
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
        let segEnd = Math.min(end, barEnd);
        const mSpec = measures[mIdx];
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

    // Resolve accidentals per (hand, measure) so repeated sharps/flats inside a bar are suppressed
    // and reverts emit courtesy/key-restoring cancellation symbols.
    const segsByHandMeasure = new Map<string, SplitSegment[]>();
    for (const seg of segments) {
      const hmKey = `${seg.note.hand}:${seg.measureIndex}`;
      const list = segsByHandMeasure.get(hmKey);
      if (list) list.push(seg);
      else segsByHandMeasure.set(hmKey, [seg]);
    }
    for (const mSegs of segsByHandMeasure.values()) {
      const measureMemory = new Map<number, AccidentalSymbol>();
      mSegs.sort((a, b) => a.startBeat - b.startBeat || a.diatonicStep - b.diatonicStep);
      for (const seg of mSegs) {
        seg.accidentalSymbol = resolveMeasureAccidental({
          midi: seg.note.midi,
          diatonicStep: seg.diatonicStep,
          rawSymbol: seg.accidentalSymbol,
          isContinuation: seg.isContinuation,
          keySignature: song.keySignature,
          measureMemory,
        });
      }
    }

    // Group into chords by (hand, quantized anchorBeat), aligning genuine rolled chords
    const measureIndexOfBeat = (beat: number): number => {
      for (let i = 0; i < boundaries.length - 1; i++) {
        if (beat >= boundaries[i] - 1e-6 && beat < boundaries[i + 1] - 1e-6) {
          return i;
        }
      }
      return Math.max(0, boundaries.length - 2);
    };
    const rolledAnchorByNoteId = detectRolledChordAnchors(song.notes, measureIndexOfBeat);
    const groupMap = new Map<string, SplitSegment[]>();
    const rolledGroupKeys = new Set<string>();
    for (const seg of segments) {
      const rolledAnchor = !seg.isContinuation ? rolledAnchorByNoteId.get(seg.note.id) : undefined;
      const groupBeat = rolledAnchor ?? seg.startBeat;
      const beatKey = Math.round(groupBeat * 100);
      const key = `${seg.note.hand}:${beatKey}`;
      if (rolledAnchor !== undefined) rolledGroupKeys.add(key);
      const list = groupMap.get(key);
      if (list) list.push(seg);
      else groupMap.set(key, [seg]);
    }

    const defaultBeamUnit = getMeasureBeamUnit(timeSignatureAtBeat(0), true);

    const shiftResult = detectHandPositionShifts(song.notes, settings.handMode);
    const chords: ChordGroup[] = [];
    const segRenderInfoById = new Map<
      string,
      { nx: number; segIdx: number; chordSegYs: number[]; stemDir: 1 | -1; diatonicStep: number }
    >();
    for (const [key, segs] of groupMap.entries()) {
      segs.sort((a, b) => a.diatonicStep - b.diatonicStep);
      const hand = segs[0].note.hand;
      const startBeat = Math.min(...segs.map((s) => s.startBeat));
      const maxOrigStart = Math.max(...segs.map((s) => s.startBeat));
      const isRolled =
        rolledGroupKeys.has(key) && segs.length >= 2 && maxOrigStart - startBeat > 0.025;
      const measureIndex = segs[0].measureIndex;
      const minDur = Math.min(
        ...segs.map((s) => s.durationBeats + (s.startBeat - startBeat)),
      );
      const { isHollow, hasStem, hasDot, flags: baseFlags } = classifyDurationBeats(minDur);
      const flags = minDur <= 0.15 ? 3 : baseFlags;

      const midStep = hand === 'right' ? 6 : -6; // B4 / D3
      const avgStep =
        segs.reduce((acc, s) => acc + s.diatonicStep, 0) / segs.length;
      const stemDir: 1 | -1 = avgStep >= midStep ? 1 : -1;

      const x = beatToX(startBeat);

      // Second-interval horizontal offset
      const headOffsets = computeChordNoteheadOffsets(
        segs.map((s) => s.diatonicStep),
        stemDir,
        9.6,
        false,
      );
      const arrangedSegs = segs.map((s, idx) => ({
        ...s,
        headOffsetX: headOffsets[idx],
        accidentalOffsetX: -12,
      }));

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
      let arpeggioX: number | undefined;
      if (isRolled) {
        let minLeft = 0;
        for (const s of arrangedSegs) {
          minLeft = Math.min(minLeft, s.headOffsetX - 6.5);
          if (getLedgerSteps(s.diatonicStep, hand).length > 0) {
            minLeft = Math.min(minLeft, s.headOffsetX - 9.5);
          }
          if (s.accidentalSymbol) {
            minLeft = Math.min(minLeft, s.headOffsetX + s.accidentalOffsetX - 6);
          }
        }
        arpeggioX = x + minLeft - 4.5;
      }
      for (let i = 0; i < arrangedSegs.length; i++) {
        const s = arrangedSegs[i];
        segRenderInfoById.set(s.segId, {
          nx: x + s.headOffsetX,
          segIdx: i,
          chordSegYs: ys,
          stemDir,
          diatonicStep: s.diatonicStep,
        });
      }
      const stemX = stemDir === -1 ? x + 5.2 : x - 5.2;
      const stemBaseY = stemDir === -1 ? bottomY : topY;
      // Leave clearance between the innermost flag and the notehead.
      const stemLength = flags === 3 ? 8 * STEP : flags ? 7 * STEP : STEM_LEN;
      const stemTipY =
        stemDir === -1
          ? Math.min(topY - stemLength, hand === 'right' ? TREBLE_TOP_Y + 20 : BASS_TOP_Y + 20)
          : Math.max(bottomY + stemLength, hand === 'right' ? TREBLE_TOP_Y + 20 : BASS_TOP_Y + 20);

      const measure = measures[measureIndex];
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
        hasShift: arrangedSegs.some((s) => !s.isContinuation && shiftResult.shiftedNoteIds.has(s.note.id)),
        isRolled,
        arpeggioX,
      });
    }

    chords.sort((a, b) => a.startBeat - b.startBeat);

    // Build beams across contiguous flagged runs per (hand, measure, beam bucket),
    // splitting whenever a non-beamed note intervenes or a rest gap (>= 0.45 beat) appears.
    const chordsByHandMeasure = new Map<string, ChordGroup[]>();
    for (const c of chords) {
      const hmKey = `${c.hand}:${c.measureIndex}`;
      const list = chordsByHandMeasure.get(hmKey);
      if (list) list.push(c);
      else chordsByHandMeasure.set(hmKey, [c]);
    }

    const beamRuns: Array<{ key: string; group: ChordGroup[] }> = [];
    for (const hmChords of chordsByHandMeasure.values()) {
      let activeKey: string | null = null;
      let activeRun: ChordGroup[] = [];
      let prevEnd = -Infinity;
      let runIdx = 0;

      const flushRun = () => {
        if (activeKey && activeRun.length >= 2) {
          beamRuns.push({ key: `${activeKey}:${runIdx++}`, group: activeRun });
        }
        activeKey = null;
        activeRun = [];
      };

      for (const c of hmChords) {
        if (!c.beamGroupKey || c.flags === 0) {
          flushRun();
          prevEnd = -Infinity;
          continue;
        }
        const gap = c.startBeat - prevEnd;
        if (activeKey === c.beamGroupKey && gap < 0.45) {
          activeRun.push(c);
        } else {
          flushRun();
          activeKey = c.beamGroupKey;
          activeRun = [c];
        }
        const maxDur = Math.max(...c.segments.map((s) => s.durationBeats));
        prevEnd = Math.max(prevEnd, c.startBeat + maxDur);
      }
      flushRun();
    }

    const beams: BeamSpan[] = [];
    const beamedChordKeys = new Set<string>();

    for (const { key: bKey, group } of beamRuns) {
      const hand = group[0].hand;
      const geom = computeBeamGroupGeometry(
        group.map((c) => ({
          x: c.x,
          stemDir: c.stemDir,
          flags: c.flags,
          noteYs: c.segments.map((s) => s.y),
        })),
        {
          stemOffsetX: 5.2,
          maxSlope: 0.18,
          stubLength: 10,
        },
      );

      for (let i = 0; i < group.length; i++) {
        const c = group[i];
        c.stemDir = geom.stemDir;
        c.stemX = geom.stemXs[i];
        c.stemBaseY = geom.stemBaseYs[i];
        c.stemTipY = geom.stemTipYs[i];
        beamedChordKeys.add(c.key);
      }

      beams.push({
        key: bKey,
        hand,
        stemDir: geom.stemDir,
        primary: geom.primary,
        secondary: geom.secondary,
        tertiary: geom.tertiary,
        chordKeys: new Set(group.map((g) => g.key)),
      });
    }

    // Build tie arcs
    const ties: { id: string; x1: number; y1: number; x2: number; y2: number; hand: Hand; curveDir: 1 | -1 }[] = [];
    for (const seg of segments) {
      if (!seg.tieToNext || !seg.tieToSegId) continue;
      const target = segById.get(seg.tieToSegId);
      if (!target) continue;
      const fromInfo = segRenderInfoById.get(seg.segId);
      const toInfo = segRenderInfoById.get(target.segId);
      const curveDir: 1 | -1 = fromInfo
        ? computeTieCurveDirection(
            fromInfo.segIdx,
            fromInfo.chordSegYs,
            fromInfo.stemDir,
            seg.note.hand,
            fromInfo.diatonicStep,
          )
        : seg.note.hand === 'right'
          ? 1
          : -1;
      ties.push({
        id: `${seg.segId}->${target.segId}`,
        x1: (fromInfo ? fromInfo.nx : beatToX(seg.startBeat)) + 5.5,
        y1: seg.y,
        x2: (toInfo ? toInfo.nx : beatToX(target.startBeat)) - 5.5,
        y2: target.y,
        hand: seg.note.hand,
        curveDir,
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
          midiToDiatonicStaffStep(a.midi, song.keySignature, a.accidental).diatonicStep,
          a.hand,
        );
        const yb = stepToY(
          midiToDiatonicStaffStep(b.midi, song.keySignature, b.accidental).diatonicStep,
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
      const tickStep = meter.denominator === 8 ? 0.5 : 1;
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
    const badgeLineGap = badgeMode === 'jianpu' ? 10.2 : badgeMode === 'finger' ? FINGER_LINE_GAP : 9.4;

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
        if (badgeMode === 'finger') return fingerBadgeLines(chord.segments);
        if (chord.segments[0].isContinuation) return [];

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
            highestSeg.note.accidental,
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
            note.midi, note.finger, badgeMode, song.keySignature, solfegeSystem, note.accidental,
          );
          if (label && !labels.includes(label)) labels.push(label);
        }
        return labels;
      })();

      const extraStackHeight =
        badgeLines.length > 1 ? (badgeLines.length - 1) * badgeLineGap : 0;
      const isShiftFinger = showBadge && badgeMode === 'finger' && chord.hasShift;

      if (chord.hand === 'right') {
        const stemTop = chord.hasStem && chord.stemDir === -1 ? chord.stemTipY : topMostY;
        const obstacleTop = Math.min(TREBLE_TOP_Y, topMostY - 4.5, stemTop);
        const shift = shiftFingerBadgeGeometry(chord.hand, badgeLines, badgeFontSize, badgeLineGap, obstacleTop, 7.2, 6.7);
        const badgeAnchorY = isShiftFinger
          ? shift.anchorY
          : Math.min(TREBLE_TOP_Y - 10, stemTop - 9);
        const topBadgeY = badgeAnchorY - extraStackHeight;
        const visualTop =
          showBadge && badgeLines.length > 0
            ? (isShiftFinger
              ? shift.visualTop
              : topBadgeY - badgeFontSize * 0.85)
            : Math.min(TREBLE_TOP_Y - 7, stemTop - 5);
        const crossoverY = visualTop - 9;
        // Always reserve vertical space for extreme high notes, stems, and badges
        minTrebleClearY = Math.min(minTrebleClearY, topMostY - 12, stemTop - 10);
        if (chord.hasCrossover) {
          minTrebleClearY = Math.min(minTrebleClearY, crossoverY - 8);
        } else if (showBadge && badgeLines.length > 0) {
          minTrebleClearY = Math.min(minTrebleClearY, isShiftFinger ? visualTop - 4 : topBadgeY - 11);
        }
        chordLayouts.set(chord.key, { badgeLines, badgeAnchorY, crossoverY });
      } else {
        const stemBot = chord.hasStem && chord.stemDir === 1 ? chord.stemTipY : bottomMostY;
        const obstacleBot = Math.max(BASS_BOTTOM_Y, bottomMostY + 4.5, stemBot);
        const shift = shiftFingerBadgeGeometry(chord.hand, badgeLines, badgeFontSize, badgeLineGap, obstacleBot, 7.2, 6.7);
        const badgeAnchorY = isShiftFinger
          ? shift.anchorY
          : Math.max(BASS_BOTTOM_Y + 13, stemBot + 12);
        const bottomBadgeY = badgeAnchorY + extraStackHeight;
        const visualBot =
          showBadge && badgeLines.length > 0
            ? (isShiftFinger
              ? shift.visualBottom
              : bottomBadgeY + 4)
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

    layoutPianoBarlines(measures, chords);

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

    const chordTopClear = (chord: ChordGroup): number => {
      const topMostY = Math.min(...chord.segments.map((s) => s.y));
      const stemTop = chord.hasStem && chord.stemDir === -1 ? chord.stemTipY : topMostY;
      const layout = chordLayouts.get(chord.key);
      if (layout && chord.hasCrossover && badgeMode === 'finger') return layout.crossoverY - 7;
      if (layout && showBadge && layout.badgeLines.length > 0) {
        const extraStackHeight =
          layout.badgeLines.length > 1 ? (layout.badgeLines.length - 1) * badgeLineGap : 0;
        const topBadgeY = layout.badgeAnchorY - extraStackHeight;
        if (badgeMode === 'finger' && chord.hasShift) {
          const radius = layout.badgeLines.length === 1 && layout.badgeLines[0].length <= 1 ? 7.2 : 6.7;
          return topBadgeY - badgeFontSize * FINGERING_CENTER_RATIO - radius - 1.15 / 2;
        }
        return topBadgeY - badgeFontSize;
      }
      return Math.min(TREBLE_TOP_Y - 7, stemTop - 5);
    };

    // Layout upright fermatas above treble and/or bass staves
    const fermatas: { beat: number; hand: Hand; x: number; y: number; inverted: boolean }[] = [];
    for (const f of song.fermatas ?? []) {
      const fx = beatToX(f.beat);
      const targetHand = f.hand ?? 'both';
      if (targetHand === 'right' || targetHand === 'both') {
        let topClear = TREBLE_TOP_Y - 7;
        for (const c of chords) {
          if (c.hand === 'right' && Math.abs(c.startBeat - f.beat) < 0.06) {
            topClear = Math.min(topClear, chordTopClear(c));
          }
        }
        const fy = Math.min(TREBLE_TOP_Y - 12, topClear - 5);
        fermatas.push({ beat: f.beat, hand: 'right', x: fx, y: fy, inverted: false });
        minTrebleClearY = Math.min(minTrebleClearY, fy - 12);
      }
      if (targetHand === 'left' || targetHand === 'both') {
        let bassTopY = BASS_TOP_Y;
        for (const c of chords) {
          if (c.hand === 'left' && Math.abs(c.startBeat - f.beat) < 0.06) {
            const topMostY = Math.min(...c.segments.map((s) => s.y));
            const stemTop = c.hasStem && c.stemDir === -1 ? c.stemTipY : topMostY;
            bassTopY = Math.min(bassTopY, topMostY - 4, stemTop);
          }
        }
        const fy = Math.min(BASS_TOP_Y - 6, bassTopY - 4);
        fermatas.push({ beat: f.beat, hand: 'left', x: fx, y: fy, inverted: false });
      }
    }

    const dynamicYForBeat = (beat: number): number => {
      let y = DYNAMICS_Y;
      for (const f of fermatas) {
        if (f.hand === 'left' && !f.inverted && Math.abs(f.beat - beat) < 0.06 && f.y - 6 < y + 4) {
          y = Math.min(y, Math.max(TREBLE_TOP_Y + 46, f.y - 11));
        }
      }
      return y;
    };

    // Layout labeled tempo markings (rit., a tempo, Presto, ...)
    const tempoLabels: { beat: number; label: string; x: number; y: number }[] = [];
    for (const tc of song.tempoChanges ?? []) {
      const label = tc.label?.trim();
      if (!label) continue;
      let localTop = TREBLE_TOP_Y - 16;
      for (const c of chords) {
        if (c.hand === 'right' && c.startBeat >= tc.beat - 0.5 && c.startBeat <= tc.beat + 1.8) {
          localTop = Math.min(localTop, chordTopClear(c));
        }
      }
      for (const f of fermatas) {
        if (f.hand === 'right' && f.beat >= tc.beat - 0.5 && f.beat <= tc.beat + 1.8) {
          localTop = Math.min(localTop, f.y - 11);
        }
      }
      const ty = Math.min(TREBLE_TOP_Y - 22, localTop - 6);
      tempoLabels.push({ beat: tc.beat, label, x: beatToX(tc.beat), y: ty });
      minTrebleClearY = Math.min(minTrebleClearY, ty - 12);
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
      tempoLabels,
      fermatas,
      dynamicYForBeat,
      beatTicks,
      chordLayouts,
      harmony,
      displayDynamics: simplifyDisplayDynamics(song.dynamics, getBeatsPerMeasure(timeSignatureAtBeat(0))),
      badgeFontSize,
      badgeLineGap,
      topShift,
      pedalY,
      svgHeight,
      hasAnyShift: chords.some((c) => c.hasShift),
      hasAnyCrossover: crossovers.length > 0 || chords.some((c) => c.hasCrossover),
    };
  }, [
    song, meter.numerator, meter.denominator, chordLookup, showSymbols, symbolFontSize, pxPerBeat,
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

  const pageLeft = useMemo(() => buildSheetPages(
    engraved.measures,
    engraved.beatToX(song.totalBeats),
    Math.max(120, viewportWidth - scaledHeaderWidth) / sheetScale,
  ), [engraved, song.totalBeats, viewportWidth, scaledHeaderWidth, sheetScale]);

  // Changing badge modes can change both the beat spacing and the fit scale.
  // Re-anchor immediately instead of leaving a paused cursor behind the clefs.
  useLayoutEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    vpClientWidthRef.current = vp.clientWidth || vpClientWidthRef.current;
    vpScrollWidthRef.current = scaledHeaderWidth + scaledTotalWidth;
    const snap = snapshotRef?.current ?? snapshotLatestRef.current;
    const x = engraved.beatToX(snap.currentBeat);
    const visibleWidth = Math.max(120, vpClientWidthRef.current - scaledHeaderWidth);
    const nextScrollLeft = snap.effectiveBpm >= FAST_SHEET_BPM
      ? Math.min(Math.max(0, scaledTotalWidth - visibleWidth), pageLeft(x) * sheetScale)
      : Math.max(0, x * sheetScale - visibleWidth * 0.28);
    const anchored = Math.floor(nextScrollLeft);
    programmaticScrollRef.current = anchored;
    scrollAnchorRef.current = anchored;
    lastSubOffsetRef.current = 0;
    if (motionLayerRef.current) {
      motionLayerRef.current.style.transform = 'translate3d(0px, 0, 0)';
    }
    vp.scrollLeft = anchored;
    scrollLeftRef.current = anchored;
    hasPlayheadPxRef.current = false;
    syncWindowFromScrollLeft(anchored);
  }, [engraved, pageLeft, scaledHeaderWidth, scaledTotalWidth, sheetScale, snapshotRef, syncWindowFromScrollLeft]);

  // Pre-indexed JS-memory lookup tables for tight Canvas-mode SVG active overlay
  const overlayIndex = useMemo(() => {
    const chordsByNoteId = new Map<string, ChordGroup[]>();
    for (let i = 0; i < engraved.chords.length; i++) {
      const chord = engraved.chords[i];
      for (let j = 0; j < chord.segments.length; j++) {
        const noteId = chord.segments[j].note.id;
        const list = chordsByNoteId.get(noteId);
        if (list) {
          if (list[list.length - 1] !== chord) list.push(chord);
        } else {
          chordsByNoteId.set(noteId, [chord]);
        }
      }
    }
    const pedalRanges: Array<{ startBeat: number; endBeat: number; x1: number; x2: number }> = [];
    if (settings.showPedal) {
      for (let i = 0; i < song.pedalEvents.length; i++) {
        const p = song.pedalEvents[i];
        pedalRanges.push({
          startBeat: p.startBeat,
          endBeat: p.endBeat,
          x1: engraved.beatToX(p.startBeat),
          x2: engraved.beatToX(p.endBeat),
        });
      }
    }
    const dynamicRanges: Array<{ startBeat: number; endBeat: number; dx: number; dy: number; marking: string }> = [];
    if (settings.showDynamics) {
      for (let i = 0; i < engraved.displayDynamics.length; i++) {
        const d = engraved.displayDynamics[i];
        dynamicRanges.push({
          startBeat: d.beat,
          endBeat: engraved.displayDynamics[i + 1]?.beat ?? song.totalBeats + 1,
          dx: engraved.beatToX(d.beat),
          dy: engraved.dynamicYForBeat(d.beat),
          marking: d.marking,
        });
      }
    }
    return { chordsByNoteId, pedalRanges, dynamicRanges };
  }, [engraved, song.pedalEvents, song.totalBeats, settings.showPedal, settings.showDynamics]);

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
    if (useCanvasTiles) {
      harmonyOverlayRef.current?.querySelectorAll('.sheet-chord-symbol').forEach((node) => {
        observer.observe(node);
      });
    } else {
      for (const tileIdx of tileIndexMapRef.current.values()) {
        for (let i = 0; i < tileIdx.harmonySymbols.length; i++) {
          observer.observe(tileIdx.harmonySymbols[i]);
        }
      }
    }
    return () => observer.disconnect();
  }, [useCanvasTiles, engraved.harmony, windowState, scaledHeaderWidth]);

  // Imperatively render ONLY the 1-8 active chords/notes + active pedal/dynamic into a tiny
  // clamped SVG overlay above static Canvas tiles (short-circuits with zero DOM work when unchanged).
  const applyCanvasActiveOverlay = useCallback(
    (snap: PlaybackSnapshot) => {
      const overlayEl = activeOverlayRef.current;
      if (!overlayEl) return;

      const curIdx = activeBufIdxRef.current;
      const nextIdx: 0 | 1 = curIdx === 0 ? 1 : 0;
      const prevIds = activeIdsBufRef.current[curIdx];
      const nextIds = activeIdsBufRef.current[nextIdx];
      const notes = snap.activeNotes;

      let idsChanged = notes.length !== prevIds.size;
      if (!idsChanged) {
        for (let i = 0; i < notes.length; i++) {
          if (!prevIds.has(notes[i].id)) {
            idsChanged = true;
            break;
          }
        }
      }

      if (idsChanged) {
        nextIds.clear();
        for (let i = 0; i < notes.length; i++) nextIds.add(notes[i].id);
        let trulyChanged = nextIds.size !== prevIds.size;
        if (!trulyChanged) {
          for (const id of nextIds) {
            if (!prevIds.has(id)) {
              trulyChanged = true;
              break;
            }
          }
        }
        if (trulyChanged) {
          activeBufIdxRef.current = nextIdx;
        } else {
          idsChanged = false;
        }
      }

      const beatQuarter = Math.floor(snap.currentBeat * 4);
      const beatQuarterChanged = beatQuarter !== lastOverlayBeatQuarterRef.current;
      if (beatQuarterChanged) {
        lastOverlayBeatQuarterRef.current = beatQuarter;
        const tsEl = timeSigTextRef.current;
        if (tsEl) {
          const ts = engraved.timeSignatureAtBeat(beatQuarter / 4);
          const label = `${ts.numerator}/${ts.denominator}`;
          if (label !== lastTimeSigLabelRef.current) {
            lastTimeSigLabelRef.current = label;
            tsEl.textContent = label;
          }
        }
      }

      const activeIds = activeIdsBufRef.current[activeBufIdxRef.current];
      const safeScale = sheetScaleRef.current > 0 ? sheetScaleRef.current : 1;
      const curWinMinX = Math.max(0, lastBucketRef.current * WINDOW_BUCKET_PX - WINDOW_PAD_LEFT);
      const curWinMaxX = Math.min(
        engraved.totalWidth,
        (lastBucketRef.current + lastWidthBucketRef.current) * WINDOW_BUCKET_PX + WINDOW_PAD_RIGHT,
      );
      const boundsKey = `${Math.floor(curWinMinX)}|${Math.ceil(curWinMaxX)}|${safeScale.toFixed(4)}`;

      // Zero DOM work when active notes, quarter-beat pedal/dynamic state, and window bounds are unchanged.
      if (!idsChanged && !beatQuarterChanged && boundsKey === lastOverlayBoundsKeyRef.current) {
        return;
      }

      const beatRounded = beatQuarter / 4;
      const activePedals = activePedalsScratchRef.current;
      activePedals.length = 0;
      const pedalRanges = overlayIndex.pedalRanges;
      for (let i = 0; i < pedalRanges.length; i++) {
        const p = pedalRanges[i];
        if (beatRounded >= p.startBeat && beatRounded < p.endBeat && p.x2 >= curWinMinX - 8 && p.x1 <= curWinMaxX + 8) {
          activePedals.push(p);
        }
      }

      const activeDynamics = activeDynamicsScratchRef.current;
      activeDynamics.length = 0;
      const dynamicRanges = overlayIndex.dynamicRanges;
      for (let i = 0; i < dynamicRanges.length; i++) {
        const d = dynamicRanges[i];
        if (beatRounded >= d.startBeat && beatRounded < d.endBeat && d.dx >= curWinMinX - 40 && d.dx <= curWinMaxX + 40) {
          activeDynamics.push(d);
        }
      }

      const activeChords = activeChordsScratchRef.current;
      const seenChords = activeChordSeenRef.current;
      activeChords.length = 0;
      seenChords.clear();
      const chordsByNoteId = overlayIndex.chordsByNoteId;
      for (const id of activeIds) {
        const list = chordsByNoteId.get(id);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const c = list[i];
          if (seenChords.has(c) || c.x < curWinMinX - 48 || c.x > curWinMaxX + 48) continue;
          seenChords.add(c);
          activeChords.push(c);
        }
      }

      let stateKey = '';
      for (const id of activeIds) stateKey += `${id},`;
      stateKey += '|P';
      for (let i = 0; i < activePedals.length; i++) stateKey += `${activePedals[i].startBeat},`;
      stateKey += '|D';
      for (let i = 0; i < activeDynamics.length; i++) stateKey += `${activeDynamics[i].startBeat},`;
      stateKey += `|${boundsKey}`;

      if (stateKey === lastOverlayKeyRef.current) return;
      lastOverlayKeyRef.current = stateKey;
      lastOverlayBoundsKeyRef.current = boundsKey;

      const bounds = computeActiveOverlayBounds(
        activeChords,
        activePedals,
        activeDynamics,
        curWinMinX,
        curWinMaxX,
      );
      if (!bounds) {
        if (overlayEl.firstChild) overlayEl.textContent = '';
        return;
      }

      const { bx0, bx1 } = bounds;
      const viewW = Math.max(1, bx1 - bx0);
      const cssLeft = Math.round(bx0 * safeScale);
      const cssW = Math.max(1, Math.round(viewW * safeScale));
      const cssH = Math.max(1, Math.round(engraved.svgHeight * safeScale));

      overlayEl.style.left = `${cssLeft}px`;
      overlayEl.setAttribute('width', String(cssW));
      overlayEl.setAttribute('height', String(cssH));
      overlayEl.setAttribute('viewBox', `${bx0} 0 ${viewW} ${engraved.svgHeight}`);

      const fonts = resolveSheetFontStacks();
      const rootG = createSvgEl('g');
      rootG.setAttribute('transform', `translate(0, ${engraved.topShift})`);

      const applyTextBacking = (el: SVGElement) => {
        el.setAttribute('stroke', '#faf7f0');
        el.setAttribute('stroke-width', '2.6');
        el.setAttribute('stroke-linejoin', 'round');
        el.style.paintOrder = 'stroke fill';
      };

      // Active sustain pedal brackets
      for (let i = 0; i < activePedals.length; i++) {
        const p = activePedals[i];
        const g = createSvgEl('g');
        g.setAttribute('class', 'sheet-pedal-group is-active');
        const { showLabel, start, end: rawEnd } = livePedalBracket(p.x1, p.x2);
        if (showLabel && p.x1 >= bx0 - 4 && p.x1 <= bx1 + 4) {
          const ped = createSvgEl('text');
          ped.setAttribute('x', String(p.x1 + 1));
          ped.setAttribute('y', String(engraved.pedalY + 1.5));
          ped.setAttribute('font-family', PEDAL_FONT_FAMILY);
          ped.setAttribute('font-style', 'italic');
          ped.setAttribute('font-weight', '700');
          ped.setAttribute('font-size', '11');
          ped.textContent = 'Ped.';
          g.appendChild(ped);
        }
        const segStart = Math.max(bx0, start);
        const segEnd = Math.min(bx1, rawEnd);
        const showHook = rawEnd >= bx0 && rawEnd <= bx1;
        if (segEnd > segStart && showHook) {
          const br = createSvgEl('path');
          br.setAttribute('class', 'sheet-pedal-bracket');
          br.setAttribute(
            'd',
            `M ${segStart} ${engraved.pedalY + 2} L ${segEnd} ${engraved.pedalY + 2} L ${segEnd} ${engraved.pedalY - 5}`,
          );
          br.setAttribute('fill', 'none');
          br.setAttribute('stroke-linejoin', 'miter');
          g.appendChild(br);
        } else if (segEnd > segStart) {
          const hLine = createSvgEl('line');
          hLine.setAttribute('x1', String(segStart));
          hLine.setAttribute('x2', String(segEnd));
          hLine.setAttribute('y1', String(engraved.pedalY + 2));
          hLine.setAttribute('y2', String(engraved.pedalY + 2));
          g.appendChild(hLine);
        } else if (showHook) {
          const vLine = createSvgEl('line');
          vLine.setAttribute('x1', String(rawEnd));
          vLine.setAttribute('x2', String(rawEnd));
          vLine.setAttribute('y1', String(engraved.pedalY + 2));
          vLine.setAttribute('y2', String(engraved.pedalY - 5));
          g.appendChild(vLine);
        }
        rootG.appendChild(g);
      }

      // Active dynamic markings (Bravura SMuFL)
      for (let i = 0; i < activeDynamics.length; i++) {
        const d = activeDynamics[i];
        const dgName = smuflDynamicGlyph(d.marking);
        if (dgName) {
          const dg = BRAVURA_GLYPHS[dgName];
          const pathEl = createSvgEl('path');
          pathEl.setAttribute('class', 'sheet-dynamic-mark is-active');
          pathEl.setAttribute('d', dg.d);
          pathEl.setAttribute('transform', `translate(${d.dx - dg.cx * 0.62}, ${d.dy}) scale(0.62)`);
          rootG.appendChild(pathEl);
        } else {
          const txt = createSvgEl('text');
          txt.setAttribute('class', 'sheet-dynamic-mark is-active');
          txt.setAttribute('x', String(d.dx));
          txt.setAttribute('y', String(d.dy));
          txt.setAttribute('font-family', fonts.serif);
          txt.setAttribute('font-style', 'italic');
          txt.setAttribute('font-weight', '700');
          txt.setAttribute('text-anchor', 'middle');
          txt.textContent = d.marking;
          applyTextBacking(txt);
          rootG.appendChild(txt);
        }
      }

      // Active chords & notes
      const noteBadgeMode = settings.noteBadgeMode;
      const handMode = settings.handMode;
      const badgeFontFamily = noteBadgeMode === 'finger' ? FINGERING_FONT_FAMILY : fonts.sans;
      for (let i = 0; i < activeChords.length; i++) {
        const chord = activeChords[i];
        const isMuted = handMode !== 'both' && handMode !== chord.hand;
        const isBeamed = engraved.beamedChordKeys.has(chord.key);
        const cg = createSvgEl('g');
        cg.setAttribute('class', 'sheet-chord-group is-active');
        cg.setAttribute('data-hand', chord.hand);
        cg.setAttribute('data-note-ids', chord.segments.map((s) => s.note.id).join(' '));
        if (isMuted) cg.setAttribute('opacity', '0.24');

        if (chord.hasStem) {
          const stem = createSvgEl('line');
          stem.setAttribute('class', 'sheet-chord-stem');
          if (isBeamed) stem.setAttribute('data-beamed', 'true');
          stem.setAttribute('x1', String(chord.stemX));
          stem.setAttribute('x2', String(chord.stemX));
          stem.setAttribute('y1', String(chord.stemBaseY));
          stem.setAttribute('y2', String(chord.stemTipY));
          cg.appendChild(stem);
        }

        if (!isBeamed && chord.flags >= 1) {
          const flagName = flagGlyph(chord.flags, chord.stemDir);
          const f1 = createSvgEl('path');
          f1.setAttribute('class', 'sheet-chord-flag');
          f1.setAttribute('d', BRAVURA_GLYPHS[flagName].d);
          f1.setAttribute('transform', `translate(${chord.stemX - 0.6}, ${chord.stemTipY})`);
          cg.appendChild(f1);
        }

        if (chord.isRolled && chord.arpeggioX !== undefined && chord.segments.length >= 2) {
          let minY = Infinity;
          let maxY = -Infinity;
          for (let sIdx = 0; sIdx < chord.segments.length; sIdx++) {
            const sy = chord.segments[sIdx].y;
            if (sy < minY) minY = sy;
            if (sy > maxY) maxY = sy;
          }
          for (const transform of arpeggioTransforms(chord.arpeggioX, minY, maxY)) {
            const arp = createSvgEl('path');
            arp.setAttribute('class', 'sheet-chord-arpeggio');
            arp.setAttribute('d', BRAVURA_GLYPHS.wiggleArpeggiatoUp.d);
            arp.setAttribute('transform', transform);
            cg.appendChild(arp);
          }
        }

        for (let sIdx = 0; sIdx < chord.segments.length; sIdx++) {
          const seg = chord.segments[sIdx];
          if (!activeIds.has(seg.note.id)) continue;
          const nx = chord.x + seg.headOffsetX;
          const ny = seg.y;
          const ng = createSvgEl('g');
          ng.setAttribute('class', 'sheet-note-seg is-active');
          ng.setAttribute('data-note-id', seg.note.id);
          ng.setAttribute('data-hand', chord.hand);

          const halo = createSvgEl('ellipse');
          halo.setAttribute('class', 'sheet-note-halo');
          halo.setAttribute('cx', String(nx));
          halo.setAttribute('cy', String(ny));
          halo.setAttribute('rx', '8.5');
          halo.setAttribute('ry', '6.4');
          halo.setAttribute('transform', `rotate(-18 ${nx} ${ny})`);
          ng.appendChild(halo);

          if (seg.accidentalSymbol) {
            const ag = BRAVURA_GLYPHS[accidentalGlyph(seg.accidentalSymbol)];
            const acc = createSvgEl('path');
            acc.setAttribute('class', 'sheet-note-accidental');
            acc.setAttribute('d', ag.d);
            acc.setAttribute('transform', `translate(${nx + seg.accidentalOffsetX - ag.cx * 0.82}, ${ny}) scale(0.82)`);
            ng.appendChild(acc);
          }

          const headName = noteheadGlyph(chord.isHollow, chord.hasStem);
          const hg = BRAVURA_GLYPHS[headName];
          const hScale = headName === 'noteheadWhole' ? 0.92 : 1;
          const head = createSvgEl('path');
          head.setAttribute('class', 'sheet-note-head');
          head.setAttribute('d', hg.d);
          head.setAttribute('transform', `translate(${nx - hg.cx * hScale}, ${ny}) scale(${hScale})`);
          ng.appendChild(head);

          if (chord.hasDot) {
            const dg = BRAVURA_GLYPHS.augmentationDot;
            const dotY = ny % 10 === 8 || ny % 10 === 2 ? ny - 3 : ny;
            const dot = createSvgEl('path');
            dot.setAttribute('class', 'sheet-note-dot');
            dot.setAttribute('d', dg.d);
            dot.setAttribute('transform', `translate(${nx + 9.5 - dg.cx * 0.95}, ${dotY}) scale(0.95)`);
            ng.appendChild(dot);
          }

          cg.appendChild(ng);
        }

        const layout = engraved.chordLayouts.get(chord.key);
        if (noteBadgeMode !== 'none' && layout && layout.badgeLines.length > 0) {
          const isShift = noteBadgeMode === 'finger' && chord.hasShift;
          const baseY =
            chord.hand === 'right'
              ? layout.badgeAnchorY - (layout.badgeLines.length - 1) * engraved.badgeLineGap
              : layout.badgeAnchorY;
          const bg = createSvgEl('g');
          if (isShift) {
            bg.setAttribute('class', 'sheet-shift-badge-group');
            const topCenterY = baseY - engraved.badgeFontSize * FINGERING_CENTER_RATIO;
            const botCenterY = baseY + (layout.badgeLines.length - 1) * engraved.badgeLineGap - engraved.badgeFontSize * FINGERING_CENTER_RATIO;
            if (layout.badgeLines.length === 1 && layout.badgeLines[0].length <= 1) {
              const circ = createSvgEl('circle');
              circ.setAttribute('class', 'sheet-shift-ring');
              circ.setAttribute('cx', String(chord.x));
              circ.setAttribute('cy', String(topCenterY));
              circ.setAttribute('r', '7.2');
              bg.appendChild(circ);
            } else {
              const capR = 6.7;
              const capH = (botCenterY - topCenterY) + capR * 2;
              const rect = createSvgEl('rect');
              rect.setAttribute('class', 'sheet-shift-ring');
              rect.setAttribute('x', String(chord.x - capR));
              rect.setAttribute('y', String(topCenterY - capR));
              rect.setAttribute('width', String(capR * 2));
              rect.setAttribute('height', String(capH));
              rect.setAttribute('rx', String(capR));
              bg.appendChild(rect);
            }
          }
          const badge = createSvgEl('text');
          badge.setAttribute('class', `sheet-chord-badge${noteBadgeMode === 'finger' ? ' sheet-finger-badge' : ''}`);
          badge.setAttribute('x', String(chord.x));
          badge.setAttribute('y', String(baseY));
          badge.setAttribute('font-size', String(engraved.badgeFontSize));
          badge.setAttribute('font-weight', '700');
          badge.setAttribute('font-family', badgeFontFamily);
          badge.setAttribute('text-anchor', 'middle');
          if (!isShift) applyTextBacking(badge);
          for (let li = 0; li < layout.badgeLines.length; li++) {
            const tspan = createSvgEl('tspan');
            tspan.setAttribute('x', String(chord.x));
            tspan.setAttribute('dy', li === 0 ? '0' : String(engraved.badgeLineGap));
            tspan.textContent = layout.badgeLines[li];
            badge.appendChild(tspan);
          }
          bg.appendChild(badge);
          cg.appendChild(bg);
        }

        rootG.appendChild(cg);
      }

      overlayEl.replaceChildren(rootG);
    },
    [engraved, overlayIndex, settings.handMode, settings.noteBadgeMode],
  );

  // Imperatively apply active note, pedal, dynamic, and inline time signature updates
  // directly onto SVG DOM nodes (or the tight Canvas-mode SVG active overlay).
  const applyActiveSnapshot = useCallback((snap: PlaybackSnapshot) => {
    if (useCanvasTiles) {
      applyCanvasActiveOverlay(snap);
      return;
    }
    const segMap = noteSegMapRef.current;
    const chordMap = noteChordMapRef.current;
    const curIdx = activeBufIdxRef.current;
    const nextIdx: 0 | 1 = curIdx === 0 ? 1 : 0;
    const prevIds = activeIdsBufRef.current[curIdx];
    const nextIds = activeIdsBufRef.current[nextIdx];
    const prevSegs = activeSegBufRef.current[curIdx];
    const nextSegs = activeSegBufRef.current[nextIdx];
    const prevChords = activeChordBufRef.current[curIdx];
    const nextChords = activeChordBufRef.current[nextIdx];

    const notes = snap.activeNotes;
    let idsChanged = notes.length !== prevIds.size;
    if (!idsChanged) {
      for (let i = 0; i < notes.length; i++) {
        if (!prevIds.has(notes[i].id)) {
          idsChanged = true;
          break;
        }
      }
    }

    if (idsChanged) {
      nextIds.clear();
      for (let i = 0; i < notes.length; i++) {
        nextIds.add(notes[i].id);
      }
      // Handle duplicate note IDs cleanly when array length differed only by duplicates
      let trulyChanged = nextIds.size !== prevIds.size;
      if (!trulyChanged) {
        for (const id of nextIds) {
          if (!prevIds.has(id)) {
            trulyChanged = true;
            break;
          }
        }
      }
      if (trulyChanged) {
        nextSegs.clear();
        nextChords.clear();
        for (const id of nextIds) {
          const segs = segMap.get(id);
          if (segs) {
            for (let i = 0; i < segs.length; i++) nextSegs.add(segs[i]);
          }
          const chords = chordMap.get(id);
          if (chords) {
            for (let i = 0; i < chords.length; i++) nextChords.add(chords[i]);
          }
        }

        for (const el of prevSegs) {
          if (!nextSegs.has(el)) el.classList.remove('is-active');
        }
        for (const el of nextSegs) {
          if (!prevSegs.has(el)) el.classList.add('is-active');
        }
        for (const el of prevChords) {
          if (!nextChords.has(el)) el.classList.remove('is-active');
        }
        for (const el of nextChords) {
          if (!prevChords.has(el)) el.classList.add('is-active');
        }

        activeBufIdxRef.current = nextIdx;
      }
    }

    const beatQuarter = Math.floor(snap.currentBeat * 4);
    if (beatQuarter !== lastBeatQuarterRef.current) {
      lastBeatQuarterRef.current = beatQuarter;
      const beatRounded = beatQuarter / 4;
      const pedals = pedalItemsRef.current;
      for (let i = 0; i < pedals.length; i++) {
        const item = pedals[i];
        const active = beatRounded >= item.start && beatRounded < item.end;
        if (active !== item.active) {
          item.active = active;
          item.el.classList.toggle('is-active', active);
        }
      }

      const dynamics = dynamicItemsRef.current;
      for (let i = 0; i < dynamics.length; i++) {
        const item = dynamics[i];
        const active = beatRounded >= item.start && beatRounded < item.end;
        if (active !== item.active) {
          item.active = active;
          item.el.classList.toggle('is-active', active);
        }
      }

      const tsEl = timeSigTextRef.current;
      if (tsEl) {
        const ts = engraved.timeSignatureAtBeat(beatRounded);
        const label = `${ts.numerator}/${ts.denominator}`;
        if (label !== lastTimeSigLabelRef.current) {
          lastTimeSigLabelRef.current = label;
          tsEl.textContent = label;
        }
      }
    }
  }, [useCanvasTiles, applyCanvasActiveOverlay, engraved]);

  // Incrementally index ONLY newly mounted SVG tiles (skipped when static Canvas tiles are active)
  useLayoutEffect(() => {
    if (useCanvasTiles) {
      lastOverlayKeyRef.current = '';
      lastOverlayBoundsKeyRef.current = '';
      lastOverlayBeatQuarterRef.current = -1;
      applyCanvasActiveOverlay(snapshotRef?.current ?? snapshotLatestRef.current);
      return;
    }
    const sigKey = `${sheetScale}|${settings.showPedal ? 1 : 0}|${settings.showDynamics ? 1 : 0}|${settings.handMode}|${settings.noteBadgeMode}`;
    const cache = tileIndexMapRef.current;
    const mounted = tileElsRef.current;
    const segMap = noteSegMapRef.current;
    const chordMap = noteChordMapRef.current;

    const fullReset =
      lastIndexSignatureRef.current !== null &&
      (lastIndexSignatureRef.current as { engraved: unknown; sigKey: string }).engraved === engraved
        ? (lastIndexSignatureRef.current as { engraved: unknown; sigKey: string }).sigKey !== sigKey
        : lastIndexSignatureRef.current !== null;
    lastIndexSignatureRef.current = { engraved, sigKey };

    let changed = fullReset;
    if (fullReset) {
      cache.clear();
      segMap.clear();
      chordMap.clear();
      activeSegBufRef.current[0].clear();
      activeSegBufRef.current[1].clear();
      activeChordBufRef.current[0].clear();
      activeChordBufRef.current[1].clear();
      activeIdsBufRef.current[0].clear();
      activeIdsBufRef.current[1].clear();
      lastBeatQuarterRef.current = -1;
    } else {
      const curIdx = activeBufIdxRef.current;
      const curSegs = activeSegBufRef.current[curIdx];
      const curChords = activeChordBufRef.current[curIdx];
      for (const [tileIdx, info] of cache) {
        if (mounted.has(tileIdx)) continue;
        changed = true;
        for (let i = 0; i < info.segEntries.length; i++) {
          const [id, el] = info.segEntries[i];
          curSegs.delete(el);
          const list = segMap.get(id);
          if (list) {
            const idx = list.indexOf(el);
            if (idx >= 0) list.splice(idx, 1);
            if (list.length === 0) segMap.delete(id);
          }
        }
        for (let i = 0; i < info.chordEntries.length; i++) {
          const [id, el] = info.chordEntries[i];
          curChords.delete(el);
          const list = chordMap.get(id);
          if (list) {
            const idx = list.indexOf(el);
            if (idx >= 0) list.splice(idx, 1);
            if (list.length === 0) chordMap.delete(id);
          }
        }
        cache.delete(tileIdx);
      }
    }

    for (const [tileIdx, svgEl] of mounted) {
      if (cache.has(tileIdx)) continue;
      changed = true;
      const segEntries: Array<[string, Element]> = [];
      const chordEntries: Array<[string, Element]> = [];
      const pedals: Array<{ el: Element; start: number; end: number; active: boolean }> = [];
      const dynamics: Array<{ el: Element; start: number; end: number; active: boolean }> = [];
      const harmonySymbols: Element[] = [];

      if (typeof svgEl.querySelectorAll === 'function') {
        svgEl.querySelectorAll('.sheet-note-seg').forEach((el) => {
          const id = el.getAttribute('data-note-id');
          if (!id) return;
          segEntries.push([id, el]);
          const list = segMap.get(id);
          if (list) list.push(el);
          else segMap.set(id, [el]);
        });

        svgEl.querySelectorAll('.sheet-chord-group').forEach((el) => {
          const raw = el.getAttribute('data-note-ids');
          if (!raw) return;
          const parts = raw.split(' ');
          for (let i = 0; i < parts.length; i++) {
            const id = parts[i];
            if (!id) continue;
            chordEntries.push([id, el]);
            const list = chordMap.get(id);
            if (list) list.push(el);
            else chordMap.set(id, [el]);
          }
        });

        if (settings.showPedal) {
          svgEl.querySelectorAll('.sheet-pedal-group').forEach((el) => {
            pedals.push({
              el,
              start: Number(el.getAttribute('data-start') || 0),
              end: Number(el.getAttribute('data-end') || 0),
              active: false,
            });
          });
        }

        if (settings.showDynamics) {
          svgEl.querySelectorAll('.sheet-dynamic-mark').forEach((el) => {
            dynamics.push({
              el,
              start: Number(el.getAttribute('data-start') || 0),
              end: Number(el.getAttribute('data-end') || 0),
              active: false,
            });
          });
        }

        if (engraved.harmony.bottom) {
          svgEl.querySelectorAll('.sheet-chord-symbol').forEach((el) => {
            harmonySymbols.push(el);
          });
        }
      }

      cache.set(tileIdx, { segEntries, chordEntries, pedals, dynamics, harmonySymbols });
    }

    if (changed) {
      const nextPedals: Array<{ el: Element; start: number; end: number; active: boolean }> = [];
      const nextDynamics: Array<{ el: Element; start: number; end: number; active: boolean }> = [];
      for (const info of cache.values()) {
        for (let i = 0; i < info.pedals.length; i++) nextPedals.push(info.pedals[i]);
        for (let i = 0; i < info.dynamics.length; i++) nextDynamics.push(info.dynamics[i]);
      }
      pedalItemsRef.current = nextPedals;
      dynamicItemsRef.current = nextDynamics;

      // Immediately sync active classes onto newly mounted elements without tearing down existing highlights
      const liveSnap = snapshotRef?.current ?? snapshotLatestRef.current;
      const curIdx = activeBufIdxRef.current;
      const curSegs = activeSegBufRef.current[curIdx];
      const curChords = activeChordBufRef.current[curIdx];
      const notes = liveSnap.activeNotes;
      for (let i = 0; i < notes.length; i++) {
        const id = notes[i].id;
        const segs = segMap.get(id);
        if (segs) {
          for (let j = 0; j < segs.length; j++) {
            const el = segs[j];
            if (!curSegs.has(el)) {
              curSegs.add(el);
              el.classList.add('is-active');
            }
          }
        }
        const chords = chordMap.get(id);
        if (chords) {
          for (let j = 0; j < chords.length; j++) {
            const el = chords[j];
            if (!curChords.has(el)) {
              curChords.add(el);
              el.classList.add('is-active');
            }
          }
        }
      }
      lastBeatQuarterRef.current = -1;
      applyActiveSnapshot(liveSnap);
    }
  }, [useCanvasTiles, applyCanvasActiveOverlay, engraved, windowState, sheetScale, settings.showPedal, settings.showDynamics, settings.handMode, settings.noteBadgeMode, applyActiveSnapshot, snapshotRef]);

  useEffect(() => {
    if (!activeUpdaterRef) return;
    activeUpdaterRef.current = applyActiveSnapshot;
    applyActiveSnapshot(snapshotRef?.current ?? snapshotLatestRef.current);
    return () => {
      if (activeUpdaterRef.current === applyActiveSnapshot) {
        activeUpdaterRef.current = null;
      }
    };
  }, [activeUpdaterRef, applyActiveSnapshot, snapshotRef]);

  // Reset scroll window on song change
  useEffect(() => {
    const vp = viewportRef.current;
    manualPausedBrowseRef.current = false;
    lastManualScrollRef.current = 0;
    lastPausedBeatRef.current = (snapshotRef?.current ?? snapshotLatestRef.current).currentBeat;
    if (vp) {
      programmaticScrollRef.current = 0;
      scrollAnchorRef.current = 0;
      lastSubOffsetRef.current = 0;
      if (motionLayerRef.current) {
        motionLayerRef.current.style.transform = 'translate3d(0px, 0, 0)';
      }
      vp.scrollLeft = 0;
      scrollLeftRef.current = 0;
      lastBucketRef.current = 0;
      setWindowState((prev) => ({ ...prev, bucket: 0 }));
      syncWindowFromScrollLeft(0);
    }
  }, [song, snapshotRef, syncWindowFromScrollLeft]);

  // Native non-passive wheel listener converts vertical mouse-wheel deltas into horizontal
  // staff scrolling while paused or playing without waking idle rAF loops.
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const handleNativeWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return;
      const absY = Math.abs(e.deltaY);
      const absX = Math.abs(e.deltaX);
      if (absY >= absX && absY > 0.01) {
        const unit =
          e.deltaMode === 1
            ? 28
            : e.deltaMode === 2
              ? Math.max(120, (vp.clientWidth || vpClientWidthRef.current || 1280) * 0.85)
              : 1;
        const deltaPx = e.deltaY * unit;
        const clientW = vp.clientWidth || vpClientWidthRef.current || 0;
        const scrollW = vp.scrollWidth || vpScrollWidthRef.current || 0;
        const maxScroll = Math.max(0, scrollW - clientW);
        if (maxScroll <= 0) return;

        e.preventDefault();
        lastManualScrollRef.current = Date.now();
        manualPausedBrowseRef.current = true;
        if (motionLayerRef.current) {
          motionLayerRef.current.style.transform = 'translate3d(0px, 0, 0)';
        }
        lastSubOffsetRef.current = 0;

        const nextLeft = Math.max(0, Math.min(maxScroll, vp.scrollLeft + deltaPx));
        vpClientWidthRef.current = clientW;
        vpScrollWidthRef.current = scrollW;
        programmaticScrollRef.current = nextLeft;
        scrollAnchorRef.current = nextLeft;
        scrollLeftRef.current = nextLeft;
        vp.scrollLeft = nextLeft;
        syncWindowFromScrollLeft(nextLeft);
      } else if (absX > 0.01) {
        lastManualScrollRef.current = Date.now();
        manualPausedBrowseRef.current = true;
      }
    };
    vp.addEventListener('wheel', handleNativeWheel, { passive: false });
    return () => {
      vp.removeEventListener('wheel', handleNativeWheel);
    };
  }, [syncWindowFromScrollLeft]);

  // Direct DOM 60fps playhead & smooth auto-scroll reading snapshotRef without React re-renders.
  // Sleeps completely when paused and settled (or tab hidden), waking on playback/seek/scroll/resize.
  useEffect(() => {
    let rafId: number | null = null;
    let cooldownTimerId: number | null = null;
    let disposed = false;
    let forceNextDraw = true;
    let lastLoopNow = -1;

    const applySheetScroll = (
      vp: HTMLDivElement,
      motionEl: HTMLDivElement | null,
      nextLeft: number,
      forceCommitScrollLeft: boolean,
    ) => {
      if (
        forceCommitScrollLeft ||
        nextLeft < scrollAnchorRef.current ||
        nextLeft - scrollAnchorRef.current >= SCROLL_ANCHOR_STEP
      ) {
        const nextAnchor = Math.max(0, Math.floor(nextLeft));
        if (nextAnchor !== programmaticScrollRef.current) {
          programmaticScrollRef.current = nextAnchor;
          vp.scrollLeft = nextAnchor;
        }
        scrollAnchorRef.current = nextAnchor;
      }
      const subOffset = Math.max(0, nextLeft - scrollAnchorRef.current);
      if (
        motionEl &&
        (Math.abs(subOffset - lastSubOffsetRef.current) > 0.002 ||
          (subOffset === 0 && lastSubOffsetRef.current !== 0))
      ) {
        lastSubOffsetRef.current = subOffset;
        motionEl.style.transform =
          subOffset > 0.001
            ? `translate3d(${(-subOffset).toFixed(3)}px, 0, 0)`
            : 'translate3d(0px, 0, 0)';
      }
    };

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

    const scheduleNext = () => {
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

    const schedule = () => {
      forceNextDraw = true;
      scheduleNext();
    };

    const loop = (now: number) => {
      rafId = null;
      if (disposed) return;
      if (typeof document !== 'undefined' && document.hidden) {
        clearCooldownTimer();
        return;
      }

      if (!forceNextDraw && !shouldRenderFrame(now)) {
        scheduleNext();
        return;
      }
      forceNextDraw = false;
      const dtSec =
        lastLoopNow > 0
          ? Math.min(0.05, Math.max(0.001, (now - lastLoopNow) / 1000))
          : 1 / 60;
      lastLoopNow = now;

      const snap = snapshotRef?.current ?? snapshotLatestRef.current;
      const playheadEl = playheadRef.current;
      const vp = viewportRef.current;
      const scale = sheetScaleRef.current;
      const scaledPx = computeSheetPlayheadPx(
        snap.currentBeat,
        song.totalBeats,
        engraved.beatToX,
        scale,
      );

      if (!hasPlayheadPxRef.current || Math.abs(scaledPx - lastPlayheadPxRef.current) > 0.001) {
        if (syncSheetPlayheadDom(playheadEl, scaledPx)) {
          hasPlayheadPxRef.current = true;
          lastPlayheadPxRef.current = scaledPx;
        }
      }

      let keepAnimating = snap.isPlaying;

      if (vp) {
        const justStartedPlaying = snap.isPlaying && !wasPlayingRef.current;
        wasPlayingRef.current = snap.isPlaying;
        if (justStartedPlaying) {
          manualPausedBrowseRef.current = false;
          lastManualScrollRef.current = 0;
        } else if (!snap.isPlaying) {
          if (Math.abs(snap.currentBeat - lastPausedBeatRef.current) > 1e-4) {
            lastPausedBeatRef.current = snap.currentBeat;
            manualPausedBrowseRef.current = false;
            lastManualScrollRef.current = 0;
          }
        } else {
          lastPausedBeatRef.current = snap.currentBeat;
        }

        const elapsedSinceManual = Date.now() - lastManualScrollRef.current;
        const allowScroll = snap.isPlaying
          ? elapsedSinceManual >= 2000
          : !manualPausedBrowseRef.current;
        const clientW = vpClientWidthRef.current || 1280;
        const totalScrollW = vpScrollWidthRef.current || (scaledHeaderWidth + scaledTotalWidth);
        if (allowScroll) {
          clearCooldownTimer();
          const curScaledHeader = Math.round(headerWidth * scale);
          const visibleWidth = Math.max(120, clientW - curScaledHeader);
          const paged = snap.effectiveBpm >= FAST_SHEET_BPM;
          const targetScrollLeft = paged
            ? Math.round(pageLeft(scaledPx / scale) * scale)
            : scaledPx - visibleWidth * 0.28;
          const maxScroll = Math.max(0, totalScrollW - clientW);
          const clamped = Math.max(0, Math.min(maxScroll, targetScrollLeft));

          if (paged) {
            scrollLeftRef.current = clamped;
            applySheetScroll(vp, motionLayerRef.current, clamped, true);
          } else if (snap.isPlaying) {
            const diff = clamped - scrollLeftRef.current;
            const nextLeft =
              Math.abs(diff) <= 0.75
                ? clamped
                : Math.max(
                    0,
                    Math.min(
                      maxScroll,
                      scrollLeftRef.current + diff * (1 - Math.exp(-dtSec / 0.10)),
                    ),
                  );
            scrollLeftRef.current = nextLeft;
            applySheetScroll(vp, motionLayerRef.current, nextLeft, Math.abs(diff) >= 48);
          } else if (Math.abs(clamped - scrollLeftRef.current) > visibleWidth * 0.42) {
            const prevScrollLeft = scrollLeftRef.current;
            const nextLeft = Math.max(0, Math.min(maxScroll, prevScrollLeft + (clamped - prevScrollLeft) * 0.2));
            scrollLeftRef.current = nextLeft;
            applySheetScroll(vp, motionLayerRef.current, nextLeft, true);
            if (Math.abs(nextLeft - prevScrollLeft) > 0.25) {
              keepAnimating = true;
            }
          } else if (lastSubOffsetRef.current > 0.001) {
            const settled = Math.max(0, Math.min(maxScroll, Math.round(scrollLeftRef.current)));
            scrollLeftRef.current = settled;
            applySheetScroll(vp, motionLayerRef.current, settled, true);
          }
        } else {
          clearCooldownTimer();
        }
        syncWindowFromScrollLeft(scrollLeftRef.current);
      }

      if (keepAnimating) {
        scheduleNext();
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
  }, [snapshotRef, wakeRef, song.totalBeats, engraved, pageLeft, headerWidth, scaledHeaderWidth, scaledTotalWidth, syncWindowFromScrollLeft]);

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
  const firstTileIdx = Math.max(0, Math.floor(winMinX / WINDOW_BUCKET_PX));
  const lastTileIdx = Math.max(
    firstTileIdx,
    Math.ceil(winMaxX / WINDOW_BUCKET_PX) - 1,
  );
  const visibleTileIndices: number[] = [];
  for (let i = firstTileIdx; i <= lastTileIdx; i++) {
    visibleTileIndices.push(i);
  }

  const initialPlayheadX = computeSheetPlayheadPx(
    snapshot.currentBeat,
    song.totalBeats,
    engraved.beatToX,
    sheetScale,
  );

  const sheetDragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startBeatX: number;
    exceeded: boolean;
  }>({ active: false, pointerId: -1, startX: 0, startBeatX: 0, exceeded: false });
  const suppressSheetClickRef = useRef(false);

  // Capture the beat under the pointer before a page can turn mid-tap.
  const pressedBeat = useRef<number | null>(null);
  const beatAtPointer = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return engraved.xToBeat((e.clientX - rect.left + lastSubOffsetRef.current) / sheetScaleRef.current);
  };
  const handleSvgClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const beat = pressedBeat.current ?? beatAtPointer(e);
    pressedBeat.current = null;
    if (suppressSheetClickRef.current) {
      suppressSheetClickRef.current = false;
      return;
    }
    const clamped = Math.max(0, Math.min(song.totalBeats, beat));
    manualPausedBrowseRef.current = false;
    lastManualScrollRef.current = 0;
    onSeekBeat(clamped);
  };

  const handleSheetPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    suppressSheetClickRef.current = false;
    pressedBeat.current = beatAtPointer(e);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const liveBeat = (snapshotRef?.current ?? snapshotLatestRef.current).currentBeat;
    sheetDragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startBeatX: engraved.beatToX(Math.max(0, Math.min(song.totalBeats, liveBeat))),
      exceeded: false,
    };
    e.currentTarget.classList.add('is-dragging');
  };

  const handleSheetPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = sheetDragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    if (Math.abs(dx) > 3 || drag.exceeded) {
      drag.exceeded = true;
      suppressSheetClickRef.current = true;
      const targetX = drag.startBeatX - dx / Math.max(0.05, sheetScaleRef.current);
      const nextBeat = Math.max(0, Math.min(song.totalBeats, engraved.xToBeat(targetX)));
      manualPausedBrowseRef.current = false;
      lastManualScrollRef.current = 0;
      onSeekBeat(nextBeat);
      scheduleLoopRef.current?.();
    }
  };

  const handleSheetPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = sheetDragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    if (e.type !== 'pointerup') pressedBeat.current = null;
    drag.active = false;
    drag.pointerId = -1;
    e.currentTarget.classList.remove('is-dragging');
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  };

  const initialTimeSigLabel = (() => {
    const ts = engraved.timeSignatureAtBeat(Math.floor(snapshot.currentBeat * 4) / 4);
    return `${ts.numerator}/${ts.denominator}`;
  })();

  const sharpsCount = song.keySignature.sharps;
  const sigCount = Math.abs(sharpsCount);
  const trebleSigSteps = sharpsCount >= 0 ? TREBLE_SHARP_STEPS : TREBLE_FLAT_STEPS;
  const bassSigSteps = sharpsCount >= 0 ? BASS_SHARP_STEPS : BASS_FLAT_STEPS;

  return (
    <div className="sheet-card">
      <div className="sheet-toolbar">
        <div className="sheet-toolbar-left">
          <span className="sheet-key-tag">
            {isChineseLanguage(lang)
              ? song.titleZh || song.titleEn
              : song.titleEn || song.titleZh}{' '}
            ·{' '}
            {formatKeySignature(song.keySignature, lang)} ·{' '}
            <span ref={timeSigTextRef}>{initialTimeSigLabel}</span> ·{' '}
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
          {settings.noteBadgeMode === 'finger' && engraved.hasAnyShift && (
            <span title={sheetText.handShiftTitle}>
              <span className="sheet-legend-ring" aria-hidden="true" />
              {sheetText.handShift}
            </span>
          )}
          {engraved.hasAnyCrossover && (
            <span title={sheetText.crossoverTitle}>
              <span className="sheet-legend-dot" style={{ background: '#9333ea' }} />
              {sheetText.crossover}
            </span>
          )}
        </div>
      </div>

      <div
        ref={viewportRef}
        className="sheet-scroll-viewport"
        onScroll={(e) => {
          const vp = e.currentTarget;
          if (Math.abs(vp.scrollLeft - programmaticScrollRef.current) <= 1) {
            return;
          }
          lastManualScrollRef.current = Date.now();
          manualPausedBrowseRef.current = true;
          if (motionLayerRef.current) {
            motionLayerRef.current.style.transform = 'translate3d(0px, 0, 0)';
          }
          lastSubOffsetRef.current = 0;
          scrollLeftRef.current = vp.scrollLeft;
          scrollAnchorRef.current = vp.scrollLeft;
          programmaticScrollRef.current = vp.scrollLeft;
          syncWindow(vp);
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
            <SheetPaper width={headerWidth} height={engraved.svgHeight} />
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

            {/* Key Signature Accidentals (Bravura SMuFL) */}
            {Array.from({ length: sigCount }).map((_, idx) => {
              const ax = 56 + idx * 11.5;
              const ty = stepToY(trebleSigSteps[idx], 'right');
              const by = stepToY(bassSigSteps[idx], 'left');
              const ag = BRAVURA_GLYPHS[sharpsCount >= 0 ? 'accidentalSharp' : 'accidentalFlat'];
              return (
                <React.Fragment key={idx}>
                  <path
                    d={ag.d}
                    transform={`translate(${ax - ag.cx * 0.82}, ${ty}) scale(0.82)`}
                    fill="#1c1d22"
                  />
                  <path
                    d={ag.d}
                    transform={`translate(${ax - ag.cx * 0.82}, ${by}) scale(0.82)`}
                    fill="#1c1d22"
                  />
                </React.Fragment>
              );
            })}

            {/* Stacked Time Signature (Bravura SMuFL) */}
            {(() => {
              const tsX = 72 + sigCount * 11.5;
              return (
                <g>
                  <StaffMeter meter={meter} x={tsX} top={TREBLE_TOP_Y} />
                  <StaffMeter meter={meter} x={tsX} top={BASS_TOP_Y} />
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
          onPointerDown={handleSheetPointerDown}
          onPointerMove={handleSheetPointerMove}
          onPointerUp={handleSheetPointerEnd}
          onPointerCancel={handleSheetPointerEnd}
          onLostPointerCapture={handleSheetPointerEnd}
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
          <div
            ref={motionLayerRef}
            className="sheet-motion-layer"
            style={{ transform: 'translate3d(0px, 0, 0)' }}
          >
            {/* Playhead cursor (driven directly by rAF transform3d) */}
            <div
              ref={playheadRef}
              className="sheet-playhead"
              style={{
                transform: formatSheetPlayheadTransform(initialPlayheadX),
                top: engraved.harmony.bottom ? engraved.harmony.bottom * sheetScale + 3 : undefined,
              }}
              aria-hidden="true"
            />

            {useCanvasTiles ? (
              <>
                {visibleTileIndices.map((tileIdx) => (
                  <SheetCanvasTile
                    key={tileIdx}
                    tileIdx={tileIdx}
                    song={song}
                    engraved={engraved}
                    sheetScale={sheetScale}
                    handMode={settings.handMode}
                    noteBadgeMode={settings.noteBadgeMode}
                    showPedal={settings.showPedal}
                    showDynamics={settings.showDynamics}
                    crossoverTag={sheetText.crossoverTag}
                    fontReadyTick={fontReadyTick}
                  />
                ))}
                {engraved.harmony.symbols.length > 0 && (() => {
                  const safeScale = sheetScale > 0 ? sheetScale : 1;
                  const winW = Math.max(1, winMaxX - winMinX);
                  const bandH = Math.ceil(engraved.harmony.bottom + 8);
                  const { symbols, fontSize } = engraved.harmony;
                  const visibleSyms = symbols.filter(
                    (s) => s.x + s.width / 2 >= winMinX - 4 && s.x - s.width / 2 <= winMaxX + 4,
                  );
                  if (visibleSyms.length === 0) return null;
                  return (
                    <svg
                      ref={harmonyOverlayRef}
                      className="sheet-active-overlay"
                      width={Math.max(1, Math.round(winW * safeScale))}
                      height={Math.max(1, Math.round(bandH * safeScale))}
                      viewBox={`${winMinX} 0 ${winW} ${bandH}`}
                      style={{ left: `${Math.round(winMinX * safeScale)}px` }}
                      aria-hidden="true"
                    >
                      {visibleSyms.map(({ anchorId, hand, symbol, x, y }) => (
                        <g
                          key={anchorId}
                          className="sheet-chord-symbol"
                          data-hand={hand}
                          transform={`translate(${x}, ${y})`}
                        >
                          <text
                            y={fontSize * 0.35}
                            textAnchor="middle"
                            fontFamily="Arial, sans-serif"
                            fontSize={fontSize}
                            fontWeight="700"
                            fill="#2b2117"
                          >
                            {formatChordSymbolDisplay(symbol)}
                          </text>
                        </g>
                      ))}
                    </svg>
                  );
                })()}
                <svg
                  ref={activeOverlayRef}
                  className="sheet-active-overlay"
                  aria-hidden="true"
                />
              </>
            ) : (
              visibleTileIndices.map((tileIdx) => (
                <SheetSvgTile
                  key={tileIdx}
                  tileIdx={tileIdx}
                  song={song}
                  engraved={engraved}
                  sheetScale={sheetScale}
                  handMode={settings.handMode}
                  noteBadgeMode={settings.noteBadgeMode}
                  showPedal={settings.showPedal}
                  showDynamics={settings.showDynamics}
                  lang={lang}
                  onMountTile={handleMountTile}
                />
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const SheetMusicView = React.memo(SheetMusicViewInner);
