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
import { shouldRenderFrame } from '../utils/framePacer';
import {
  dynamicToLabel,
  formatKeySignature,
  formatNoteBadgeText,
  formatTempoMarking,
  getBeatsPerMeasure,
  getPedalLabel,
} from '../utils/musicTheory';
import {
  ACCIDENTAL_GLYPHS,
  BASS_CLEF_PATH,
  BASS_FLAT_STEPS,
  BASS_SHARP_STEPS,
  STAFF_STEP_PX,
  TREBLE_CLEF_PATHS,
  TREBLE_FLAT_STEPS,
  TREBLE_SHARP_STEPS,
  buildGrandBracePath,
  buildStemFlagPath,
  buildTiePath,
  classifyDurationBeats,
  computeBeamGroupGeometry,
  computeChordNoteheadOffsets,
  computeLedgerLines,
  getMeasureBeamUnit,
  midiToDiatonicStaffStep,
  normalizeTimeSignatureChanges,
  staffStepToY,
  type AccidentalSymbol,
} from '../utils/sheetEngraving';
import { buildChordSymbolLookup, type ChordSymbolLookup } from '../utils/chordSymbol';
import { detectHandPositionShifts } from '../utils/handPositionShift';
import {
  computeSheetPlayheadPx,
  formatSheetPlayheadTransform,
  syncSheetPlayheadDom,
} from '../utils/playbackDomSync';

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

const WINDOW_BUCKET_PX = 320;
const WINDOW_PAD_LEFT = 700;
const WINDOW_PAD_RIGHT = 1200;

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
  flags: 0 | 1 | 2;
  segments: (SplitSegment & { headOffsetX: number; accidentalOffsetX: number })[];
  hasCrossover: boolean;
  hasShift: boolean;
}

interface BeamSpan {
  key: string;
  hand: Hand;
  stemDir: 1 | -1;
  primary: { x1: number; y1: number; x2: number; y2: number };
  secondary: { x1: number; y1: number; x2: number; y2: number }[];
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
  <g transform={`translate(${x}, ${topY - 7}) scale(0.92)`} fill="none">
    <path
      d={TREBLE_CLEF_PATHS.spiral}
      stroke="#1c1d22"
      strokeWidth="3.1"
      strokeLinecap="round"
    />
    <path
      d={TREBLE_CLEF_PATHS.spine}
      stroke="#1c1d22"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d={TREBLE_CLEF_PATHS.tail}
      stroke="#1c1d22"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
    <circle cx={TREBLE_CLEF_PATHS.dotCx} cy={TREBLE_CLEF_PATHS.dotCy} r="3.4" fill="#1c1d22" />
  </g>
);

const BassClefGlyph: React.FC<{ x: number; topY: number }> = ({ x, topY }) => (
  <g transform={`translate(${x}, ${topY - 1})`} fill="#1c1d22">
    <circle cx="10" cy="11" r="4.5" />
    <path
      d={BASS_CLEF_PATH}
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
}) => <path d={buildGrandBracePath(x, topY, bottomY)} fill="#1c1d22" />;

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
  hasAnyShift: boolean;
  hasAnyCrossover: boolean;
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
    lang,
  }) => {
    const crossoverTag = getUiText(lang).sheet.crossoverTag;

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
      <>
      <svg
        className="sheet-svg-window"
        width={winWidth * sheetScale}
        height={engraved.svgHeight * sheetScale}
        viewBox={`${winMinX} 0 ${winWidth} ${engraved.svgHeight}`}
        style={{ left: `${winMinX * sheetScale}px` }}
      >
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
            return (
              <g
                key={`ped-${p.startBeat}-${idx}`}
                className="sheet-pedal-group"
                data-start={p.startBeat}
                data-end={p.endBeat}
              >
                <title>{getPedalLabel('sustain', lang, true)}</title>
                <text
                  x={x1}
                  y={engraved.pedalY + 4}
                  fontFamily="var(--font-serif)"
                  fontStyle="italic"
                  fontWeight="700"
                  fontSize="12"
                >
                  Ped.
                </text>
                <line
                  x1={x1 + 26}
                  x2={Math.max(x1 + 30, x2 - 4)}
                  y1={engraved.pedalY + 2}
                  y2={engraved.pedalY + 2}
                />
                <line
                  x1={Math.max(x1 + 30, x2 - 4)}
                  x2={Math.max(x1 + 30, x2 - 4)}
                  y1={engraved.pedalY + 2}
                  y2={engraved.pedalY - 5}
                />
              </g>
            );
          })}

          {/* Dynamic Markings */}
          {visibleDynamics.map(({ d, idx, dx, nextBeat }) => (
            <text
              key={`${d.beat}-${idx}`}
              className="sheet-dynamic-mark"
              data-start={d.beat}
              data-end={nextBeat}
              x={dx}
              y={DYNAMICS_Y}
              fontFamily="var(--font-serif)"
              fontStyle="italic"
              fontWeight="700"
              textAnchor="middle"
            >
              <title>{dynamicToLabel(d.marking, lang)}</title>
              {d.marking}
            </text>
          ))}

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
          {visibleTies.map((tie) => {
            const curveDir = tie.hand === 'right' ? 1 : -1;
            return (
              <path
                key={tie.id}
                d={buildTiePath(tie.x1, tie.y1, tie.x2, tie.y2, curveDir, 4, 12)}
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
            />
          ))}
        </g>
      </svg>
      {visibleSymbols.length > 0 && (
        <svg
          className="sheet-harmony-window"
          width={winWidth * sheetScale}
          height={Math.max(1, (engraved.harmony.bottom + 8) * sheetScale)}
          viewBox={`${winMinX} 0 ${winWidth} ${Math.max(1, engraved.harmony.bottom + 8)}`}
          style={{ left: `${winMinX * sheetScale}px` }}
        >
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
        </svg>
      )}
      </>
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
            x1={chord.stemX}
            x2={chord.stemX}
            y1={chord.stemBaseY}
            y2={chord.stemTipY}
          />
        )}

        {!isBeamed && chord.flags >= 1 && (
          <path
            className="sheet-chord-flag"
            d={buildStemFlagPath(chord.stemX, chord.stemTipY, chord.stemDir, 1)}
            fill="none"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        )}
        {!isBeamed && chord.flags >= 2 && (
          <path
            className="sheet-chord-flag"
            d={buildStemFlagPath(chord.stemX, chord.stemTipY, chord.stemDir, 2)}
            fill="none"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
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
              data-hollow={chord.isHollow ? '1' : '0'}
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

              {seg.accidentalSymbol && (
                <text
                  className="sheet-note-accidental"
                  x={nx + seg.accidentalOffsetX}
                  y={ny + 4.8}
                  fontSize="14.5"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {seg.accidentalSymbol}
                </text>
              )}

              <ellipse
                className="sheet-note-head"
                cx={nx}
                cy={ny}
                rx={5.7}
                ry={4.1}
                transform={`rotate(-18 ${nx} ${ny})`}
                strokeWidth={chord.isHollow ? 1.85 : 1}
              />

              {chord.hasDot && (
                <circle
                  className="sheet-note-dot"
                  cx={nx + 9.5}
                  cy={ny % 10 === 8 || ny % 10 === 2 ? ny - 3 : ny}
                  r="1.9"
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
          badgeLines.length > 0 &&
          !chord.segments[0].isContinuation && (
            <g className={noteBadgeMode === 'finger' && chord.hasShift ? 'sheet-shift-badge-group' : undefined}>
              {noteBadgeMode === 'finger' && chord.hasShift && (() => {
                const label = badgeLines[0];
                const ringCenterY = badgeAnchorY - engraved.badgeFontSize * 0.34;
                if (label.length <= 1) {
                  return (
                    <circle
                      className="sheet-shift-ring"
                      cx={chord.x}
                      cy={ringCenterY}
                      r={7.4}
                    />
                  );
                }
                const pillW = Math.max(15.2, label.length * 6.0 + 7.5);
                return (
                  <rect
                    className="sheet-shift-ring"
                    x={chord.x - pillW / 2}
                    y={ringCenterY - 7.1}
                    width={pillW}
                    height={14.2}
                    rx={7.1}
                  />
                );
              })()}
              <text
                className="sheet-chord-badge"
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
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const playheadRef = useRef<HTMLDivElement | null>(null);
  const timeSigTextRef = useRef<HTMLSpanElement | null>(null);
  const lastManualScrollRef = useRef<number>(0);
  const scheduleLoopRef = useRef<(() => void) | null>(null);
  const snapshotLatestRef = useRef<PlaybackSnapshot>(snapshot);
  snapshotLatestRef.current = snapshot;

  // Cached layout dimensions to avoid forcing synchronous reflow inside rAF
  const vpClientWidthRef = useRef<number>(1280);
  const vpScrollWidthRef = useRef<number>(0);
  const scrollLeftRef = useRef<number>(0);

  // Isolated lightweight active overlays (static score SVG is never mutated during playback):
  // - activeOverlayRef: tightly bounded around currently active notes (~80–220px wide)
  // - activeMarkOverlayRef: updates only on pedal/dynamic transitions (1–2 Hz)
  const activeOverlayRef = useRef<SVGSVGElement | null>(null);
  const activeOverlayGroupRef = useRef<SVGGElement | null>(null);
  const activeMarkOverlayRef = useRef<SVGSVGElement | null>(null);
  const activeMarkOverlayGroupRef = useRef<SVGGElement | null>(null);
  const lastActiveNotesKeyRef = useRef<string>('');
  const lastActiveMarksKeyRef = useRef<string>('');
  const lastTimeSigLabelRef = useRef<string>('');

  const [viewportHeight, setViewportHeight] = useState<number>(280);
  const sheetScaleRef = useRef<number>(1);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const readMetrics = () => {
      const rect = vp.getBoundingClientRect();
      if (rect.height > 0) setViewportHeight(rect.height);
      if (vp.clientWidth > 0) vpClientWidthRef.current = vp.clientWidth;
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

    const shiftResult = detectHandPositionShifts(song.notes, settings.handMode);
    const chords: ChordGroup[] = [];
    for (const [key, segs] of groupMap.entries()) {
      segs.sort((a, b) => a.diatonicStep - b.diatonicStep);
      const hand = segs[0].note.hand;
      const startBeat = segs[0].startBeat;
      const measureIndex = segs[0].measureIndex;
      const minDur = Math.min(...segs.map((s) => s.durationBeats));
      const { isHollow, hasStem, hasDot, flags } = classifyDurationBeats(minDur);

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
      const stemX = stemDir === -1 ? x + 5.2 : x - 5.2;
      const stemBaseY = stemDir === -1 ? bottomY : topY;
      const stemTipY =
        stemDir === -1
          ? Math.min(topY - STEM_LEN, hand === 'right' ? TREBLE_TOP_Y + 20 : BASS_TOP_Y + 20)
          : Math.max(bottomY + STEM_LEN, hand === 'right' ? TREBLE_TOP_Y + 20 : BASS_TOP_Y + 20);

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
      const geom = computeBeamGroupGeometry(
        group.map((c) => ({
          x: c.x,
          stemDir: c.stemDir,
          flags: c.flags,
          noteYs: c.segments.map((s) => s.y),
        })),
        {
          stemLength: STEM_LEN,
          minStemLength: 22,
          stemOffsetX: 5.2,
          maxSlope: 0.18,
          secondaryGap: 5.2,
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
        const badgeAnchorY = Math.min(TREBLE_TOP_Y - 10, stemTop - 9) - (showBadge && badgeMode === 'finger' && chord.hasShift ? 2 : 0);
        const topBadgeY = badgeAnchorY - extraStackHeight;
        const visualTop =
          showBadge && badgeLines.length > 0 && !chord.segments[0].isContinuation
            ? topBadgeY - (badgeFontSize * 0.85) - (badgeMode === 'finger' && chord.hasShift ? 2 : 0)
            : Math.min(TREBLE_TOP_Y - 7, stemTop - 5);
        const crossoverY = visualTop - 9;
        // Always reserve vertical space for extreme high notes, stems, and badges
        minTrebleClearY = Math.min(minTrebleClearY, topMostY - 12, stemTop - 10);
        if (chord.hasCrossover) {
          minTrebleClearY = Math.min(minTrebleClearY, crossoverY - 8);
        } else if (showBadge && badgeLines.length > 0 && !chord.segments[0].isContinuation) {
          minTrebleClearY = Math.min(minTrebleClearY, topBadgeY - (badgeMode === 'finger' && chord.hasShift ? 13 : 11));
        }
        chordLayouts.set(chord.key, { badgeLines, badgeAnchorY, crossoverY });
      } else {
        const stemBot = chord.hasStem && chord.stemDir === 1 ? chord.stemTipY : bottomMostY;
        const badgeAnchorY = Math.max(BASS_BOTTOM_Y + 13, stemBot + 12) + (showBadge && badgeMode === 'finger' && chord.hasShift ? 2 : 0);
        const bottomBadgeY = badgeAnchorY + extraStackHeight;
        const visualBot =
          showBadge && badgeLines.length > 0 && !chord.segments[0].isContinuation
            ? bottomBadgeY + (badgeMode === 'finger' && chord.hasShift ? 6 : 4)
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
      hasAnyShift: chords.some((c) => c.hasShift),
      hasAnyCrossover: crossovers.length > 0 || chords.some((c) => c.hasCrossover),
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
    vpClientWidthRef.current = vp.clientWidth || vpClientWidthRef.current;
    vpScrollWidthRef.current = scaledHeaderWidth + scaledTotalWidth;
    const beat = (snapshotRef?.current ?? snapshotLatestRef.current).currentBeat;
    const visibleWidth = Math.max(120, vpClientWidthRef.current - scaledHeaderWidth);
    const nextScrollLeft = Math.max(0, engraved.beatToX(beat) * sheetScale - visibleWidth * 0.28);
    vp.scrollLeft = nextScrollLeft;
    scrollLeftRef.current = nextScrollLeft;
    syncWindowFromScrollLeft(nextScrollLeft);
  }, [engraved, scaledHeaderWidth, scaledTotalWidth, sheetScale, snapshotRef, syncWindowFromScrollLeft]);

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

  // Pure-data lookup tables for the isolated active highlight overlay (zero DOM scanning)
  const activeLookup = useMemo(() => {
    const noteToEntries = new Map<
      string,
      Array<{ chord: ChordGroup; seg: ChordGroup['segments'][number] }>
    >();
    for (let i = 0; i < engraved.chords.length; i++) {
      const chord = engraved.chords[i];
      for (let j = 0; j < chord.segments.length; j++) {
        const seg = chord.segments[j];
        const list = noteToEntries.get(seg.note.id);
        if (list) list.push({ chord, seg });
        else noteToEntries.set(seg.note.id, [{ chord, seg }]);
      }
    }
    const pedals = song.pedalEvents.map((p) => ({
      start: p.startBeat,
      end: p.endBeat,
      x1: engraved.beatToX(p.startBeat),
      x2: engraved.beatToX(p.endBeat),
    }));
    const dynamics = song.dynamics.map((d, idx) => ({
      start: d.beat,
      end: song.dynamics[idx + 1]?.beat ?? song.totalBeats + 1,
      dx: engraved.beatToX(d.beat),
      marking: d.marking,
    }));
    return { noteToEntries, pedals, dynamics };
  }, [engraved, song.pedalEvents, song.dynamics, song.totalBeats]);

  // Imperatively render ONLY the active notes/pedals/dynamics into a tightly bounded
  // composited overlay SVG so the 1,800+ node static score SVG never repaints during playback.
  const applyActiveSnapshot = useCallback(
    (snap: PlaybackSnapshot, forceRedraw = false) => {
      const beatRounded = Math.floor(snap.currentBeat * 4) / 4;

      const tsEl = timeSigTextRef.current;
      if (tsEl) {
        const ts = engraved.timeSignatureAtBeat(beatRounded);
        const label = `${ts.numerator}/${ts.denominator}`;
        if (label !== lastTimeSigLabelRef.current) {
          lastTimeSigLabelRef.current = label;
          tsEl.textContent = label;
        }
      }

      const overlayEl = activeOverlayRef.current;
      const groupEl = activeOverlayGroupRef.current;
      const markOverlayEl = activeMarkOverlayRef.current;
      const markGroupEl = activeMarkOverlayGroupRef.current;
      if (!overlayEl || !groupEl) return;

      const scale = sheetScaleRef.current;
      const doc = overlayEl.ownerDocument || document;
      const SVG_NS = 'http://www.w3.org/2000/svg';
      const mk = (tag: string, attrs?: Record<string, string | number>) => {
        const el = doc.createElementNS(SVG_NS, tag);
        if (attrs) {
          for (const k in attrs) {
            el.setAttribute(k, String(attrs[k]));
          }
        }
        return el;
      };

      // 1. Update slow-changing pedal & dynamic overlay only on pedal/dynamic transitions
      if (markOverlayEl && markGroupEl) {
        let activePedalIdx = -1;
        if (settings.showPedal) {
          const pedals = activeLookup.pedals;
          for (let i = 0; i < pedals.length; i++) {
            if (beatRounded >= pedals[i].start && beatRounded < pedals[i].end) {
              activePedalIdx = i;
              break;
            }
          }
        }

        let activeDynIdx = -1;
        if (settings.showDynamics) {
          const dynamics = activeLookup.dynamics;
          for (let i = 0; i < dynamics.length; i++) {
            if (beatRounded >= dynamics[i].start && beatRounded < dynamics[i].end) {
              activeDynIdx = i;
              break;
            }
          }
        }

        const marksKey = `p:${activePedalIdx}|d:${activeDynIdx}|s:${scale.toFixed(4)}`;
        if (forceRedraw || marksKey !== lastActiveMarksKeyRef.current) {
          lastActiveMarksKeyRef.current = marksKey;
          while (markGroupEl.firstChild) {
            markGroupEl.removeChild(markGroupEl.firstChild);
          }

          const activePedal = activePedalIdx >= 0 ? activeLookup.pedals[activePedalIdx] : null;
          const activeDyn = activeDynIdx >= 0 ? activeLookup.dynamics[activeDynIdx] : null;
          const viewMin = Math.max(0, scrollLeftRef.current / Math.max(0.05, scale) - 240);
          const viewMax = viewMin + (vpClientWidthRef.current || 1280) / Math.max(0.05, scale) + 480;

          let mMinX = Infinity;
          let mMaxX = -Infinity;
          const showActivePedal = activePedal && activePedal.x2 >= viewMin && activePedal.x1 <= viewMax;
          const showActiveDyn = activeDyn && activeDyn.dx >= viewMin && activeDyn.dx <= viewMax;

          if (showActivePedal) {
            const pEnd = Math.max(activePedal.x1 + 30, activePedal.x2 - 4);
            mMinX = Math.min(mMinX, activePedal.x1);
            mMaxX = Math.max(mMaxX, pEnd);
          }
          if (showActiveDyn) {
            mMinX = Math.min(mMinX, activeDyn.dx - 24);
            mMaxX = Math.max(mMaxX, activeDyn.dx + 24);
          }

          if (!Number.isFinite(mMinX) || !Number.isFinite(mMaxX)) {
            markOverlayEl.style.display = 'none';
          } else {
            const mBoxMinX = Math.max(0, Math.floor(mMinX - 16));
            const mBoxMaxX = Math.min(engraved.totalWidth, Math.ceil(mMaxX + 16));
            const mBoxW = Math.max(48, mBoxMaxX - mBoxMinX);
            markOverlayEl.style.display = '';
            markOverlayEl.setAttribute('width', String(mBoxW * scale));
            markOverlayEl.setAttribute('height', String(engraved.svgHeight * scale));
            markOverlayEl.setAttribute('viewBox', `${mBoxMinX} 0 ${mBoxW} ${engraved.svgHeight}`);
            markOverlayEl.style.transform = `translate3d(${mBoxMinX * scale}px, 0, 0)`;
            markGroupEl.setAttribute('transform', `translate(0, ${engraved.topShift})`);

            if (showActivePedal) {
              const pg = mk('g', {
                class: 'sheet-pedal-group is-active',
                'data-start': activePedal.start,
                'data-end': activePedal.end,
              });
              const pedText = mk('text', {
                x: activePedal.x1,
                y: engraved.pedalY + 4,
                'font-family': 'var(--font-serif)',
                'font-style': 'italic',
                'font-weight': '700',
                'font-size': '12',
              });
              pedText.textContent = 'Ped.';
              pg.appendChild(pedText);
              const lineEnd = Math.max(activePedal.x1 + 30, activePedal.x2 - 4);
              pg.appendChild(
                mk('line', {
                  x1: activePedal.x1 + 26,
                  x2: lineEnd,
                  y1: engraved.pedalY + 2,
                  y2: engraved.pedalY + 2,
                }),
              );
              pg.appendChild(
                mk('line', {
                  x1: lineEnd,
                  x2: lineEnd,
                  y1: engraved.pedalY + 2,
                  y2: engraved.pedalY - 5,
                }),
              );
              markGroupEl.appendChild(pg);
            }

            if (showActiveDyn) {
              const dt = mk('text', {
                class: 'sheet-dynamic-mark is-active',
                'data-start': activeDyn.start,
                'data-end': activeDyn.end,
                x: activeDyn.dx,
                y: DYNAMICS_Y,
                'font-family': 'var(--font-serif)',
                'font-style': 'italic',
                'font-weight': '700',
                'text-anchor': 'middle',
              });
              dt.textContent = activeDyn.marking;
              markGroupEl.appendChild(dt);
            }
          }
        }
      }

      // 2. Update tightly bounded active-notes overlay (~80–220px wide)
      const notes = snap.activeNotes;
      let notesKey = '';
      for (let i = 0; i < notes.length; i++) {
        notesKey += notes[i].id;
        notesKey += ',';
      }
      notesKey += `|s:${scale.toFixed(4)}`;
      if (!forceRedraw && notesKey === lastActiveNotesKeyRef.current) {
        return;
      }
      lastActiveNotesKeyRef.current = notesKey;

      const activeChords = new Map<string, ChordGroup>();
      const activeSegs: Array<{ chord: ChordGroup; seg: ChordGroup['segments'][number] }> = [];
      let minX = Infinity;
      let maxX = -Infinity;

      for (let i = 0; i < notes.length; i++) {
        const entries = activeLookup.noteToEntries.get(notes[i].id);
        if (!entries) continue;
        for (let j = 0; j < entries.length; j++) {
          const entry = entries[j];
          activeSegs.push(entry);
          activeChords.set(entry.chord.key, entry.chord);
          const nx = entry.chord.x + entry.seg.headOffsetX;
          if (nx < minX) minX = nx;
          if (nx > maxX) maxX = nx;
        }
      }

      while (groupEl.firstChild) {
        groupEl.removeChild(groupEl.firstChild);
      }

      if (!Number.isFinite(minX) || !Number.isFinite(maxX)) {
        overlayEl.style.display = 'none';
        return;
      }

      const boxMinX = Math.max(0, Math.floor(minX - 42));
      const boxMaxX = Math.min(engraved.totalWidth, Math.ceil(maxX + 42));
      const boxW = Math.max(48, boxMaxX - boxMinX);

      overlayEl.style.display = '';
      overlayEl.setAttribute('width', String(boxW * scale));
      overlayEl.setAttribute('height', String(engraved.svgHeight * scale));
      overlayEl.setAttribute('viewBox', `${boxMinX} 0 ${boxW} ${engraved.svgHeight}`);
      overlayEl.style.transform = `translate3d(${boxMinX * scale}px, 0, 0)`;
      groupEl.setAttribute('transform', `translate(0, ${engraved.topShift})`);

      const handMode = settings.handMode;
      const noteBadgeMode = settings.noteBadgeMode;

      for (const chord of activeChords.values()) {
        const isMuted = handMode !== 'both' && handMode !== chord.hand;
        const isBeamed = engraved.beamedChordKeys.has(chord.key);
        const cg = mk('g', {
          class: 'sheet-chord-group is-active',
          'data-hand': chord.hand,
          opacity: isMuted ? 0.24 : 1,
        });

        if (chord.hasStem) {
          cg.appendChild(
            mk('line', {
              class: 'sheet-chord-stem',
              x1: chord.stemX,
              x2: chord.stemX,
              y1: chord.stemBaseY,
              y2: chord.stemTipY,
            }),
          );
        }

        if (!isBeamed && chord.flags >= 1) {
          cg.appendChild(
            mk('path', {
              class: 'sheet-chord-flag',
              d: buildStemFlagPath(chord.stemX, chord.stemTipY, chord.stemDir, 1),
              fill: 'none',
              'stroke-width': '1.9',
              'stroke-linecap': 'round',
            }),
          );
        }
        if (!isBeamed && chord.flags >= 2) {
          cg.appendChild(
            mk('path', {
              class: 'sheet-chord-flag',
              d: buildStemFlagPath(chord.stemX, chord.stemTipY, chord.stemDir, 2),
              fill: 'none',
              'stroke-width': '1.8',
              'stroke-linecap': 'round',
            }),
          );
        }

        const layout = engraved.chordLayouts.get(chord.key);
        if (
          noteBadgeMode !== 'none' &&
          layout &&
          layout.badgeLines.length > 0 &&
          !chord.segments[0].isContinuation
        ) {
          const { badgeLines, badgeAnchorY } = layout;
          const badgeParent =
            noteBadgeMode === 'finger' && chord.hasShift
              ? mk('g', { class: 'sheet-shift-badge-group' })
              : cg;

          if (noteBadgeMode === 'finger' && chord.hasShift) {
            const label = badgeLines[0];
            const ringCenterY = badgeAnchorY - engraved.badgeFontSize * 0.34;
            if (label.length <= 1) {
              badgeParent.appendChild(
                mk('circle', {
                  class: 'sheet-shift-ring',
                  cx: chord.x,
                  cy: ringCenterY,
                  r: 7.4,
                }),
              );
            } else {
              const pillW = Math.max(15.2, label.length * 6.0 + 7.5);
              badgeParent.appendChild(
                mk('rect', {
                  class: 'sheet-shift-ring',
                  x: chord.x - pillW / 2,
                  y: ringCenterY - 7.1,
                  width: pillW,
                  height: 14.2,
                  rx: 7.1,
                }),
              );
            }
          }

          const bt = mk('text', {
            class: 'sheet-chord-badge',
            x: chord.x,
            y:
              chord.hand === 'right'
                ? badgeAnchorY - (badgeLines.length - 1) * engraved.badgeLineGap
                : badgeAnchorY,
            'font-size': engraved.badgeFontSize,
            'font-weight': '700',
            'font-family': noteBadgeMode === 'finger' ? 'var(--font-serif)' : 'var(--font-sans)',
            'text-anchor': 'middle',
          });
          for (let li = 0; li < badgeLines.length; li++) {
            const ts = mk('tspan', {
              x: chord.x,
              dy: li === 0 ? 0 : engraved.badgeLineGap,
            });
            ts.textContent = badgeLines[li];
            bt.appendChild(ts);
          }
          badgeParent.appendChild(bt);
          if (badgeParent !== cg) {
            cg.appendChild(badgeParent);
          }
        }

        groupEl.appendChild(cg);
      }

      for (let i = 0; i < activeSegs.length; i++) {
        const { chord, seg } = activeSegs[i];
        const isMuted = handMode !== 'both' && handMode !== chord.hand;
        const nx = chord.x + seg.headOffsetX;
        const ny = seg.y;
        const sg = mk('g', {
          class: 'sheet-note-seg is-active',
          'data-note-id': seg.note.id,
          'data-hand': chord.hand,
          'data-hollow': chord.isHollow ? '1' : '0',
          opacity: isMuted ? 0.24 : 1,
        });

        sg.appendChild(
          mk('ellipse', {
            class: 'sheet-note-halo',
            cx: nx,
            cy: ny,
            rx: 8.5,
            ry: 6.4,
            transform: `rotate(-18 ${nx} ${ny})`,
          }),
        );

        if (seg.accidentalSymbol) {
          const acc = mk('text', {
            class: 'sheet-note-accidental',
            x: nx + seg.accidentalOffsetX,
            y: ny + 4.8,
            'font-size': '14.5',
            'font-weight': '700',
            'text-anchor': 'middle',
          });
          acc.textContent = seg.accidentalSymbol;
          sg.appendChild(acc);
        }

        sg.appendChild(
          mk('ellipse', {
            class: 'sheet-note-head',
            cx: nx,
            cy: ny,
            rx: 5.7,
            ry: 4.1,
            transform: `rotate(-18 ${nx} ${ny})`,
            'stroke-width': chord.isHollow ? 1.85 : 1,
          }),
        );

        if (chord.hasDot) {
          sg.appendChild(
            mk('circle', {
              class: 'sheet-note-dot',
              cx: nx + 9.5,
              cy: ny % 10 === 8 || ny % 10 === 2 ? ny - 3 : ny,
              r: '1.9',
            }),
          );
        }

        groupEl.appendChild(sg);
      }
    },
    [engraved, activeLookup, settings.showPedal, settings.showDynamics, settings.handMode, settings.noteBadgeMode],
  );

  // Sync isolated active overlay when engraving, scale, or display settings change
  useLayoutEffect(() => {
    applyActiveSnapshot(snapshotRef?.current ?? snapshotLatestRef.current, true);
  }, [engraved, sheetScale, settings.showPedal, settings.showDynamics, settings.handMode, settings.noteBadgeMode, applyActiveSnapshot, snapshotRef]);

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
    if (vp) {
      vp.scrollLeft = 0;
      scrollLeftRef.current = 0;
      lastBucketRef.current = 0;
      setWindowState((prev) => ({ ...prev, bucket: 0 }));
      syncWindowFromScrollLeft(0);
    }
  }, [song, syncWindowFromScrollLeft]);

  // Direct DOM 60fps playhead & smooth auto-scroll reading snapshotRef without React re-renders.
  // Sleeps completely when paused and settled (or tab hidden), waking on playback/seek/scroll/resize.
  useEffect(() => {
    let rafId: number | null = null;
    let cooldownTimerId: number | null = null;
    let disposed = false;
    let forceNextDraw = true;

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

      syncSheetPlayheadDom(playheadEl, scaledPx);

      let keepAnimating = snap.isPlaying;

      if (vp) {
        const elapsedSinceManual = Date.now() - lastManualScrollRef.current;
        const allowScroll = snap.isPlaying || elapsedSinceManual >= 1600;
        const clientW = vpClientWidthRef.current || 1280;
        const totalScrollW = vpScrollWidthRef.current || (scaledHeaderWidth + scaledTotalWidth);
        if (allowScroll) {
          clearCooldownTimer();
          const curScaledHeader = Math.round(headerWidth * scale);
          const visibleWidth = Math.max(120, clientW - curScaledHeader);
          const targetScrollLeft = scaledPx - visibleWidth * 0.28;
          const maxScroll = Math.max(0, totalScrollW - clientW);
          const clamped = Math.max(0, Math.min(maxScroll, targetScrollLeft));

          if (snap.isPlaying) {
            const diff = clamped - scrollLeftRef.current;
            if (Math.abs(diff) > 1.5) {
              const nextLeft = Math.max(0, Math.min(maxScroll, scrollLeftRef.current + diff * 0.16));
              scrollLeftRef.current = nextLeft;
              vp.scrollLeft = nextLeft;
            }
          } else if (Math.abs(clamped - scrollLeftRef.current) > visibleWidth * 0.42) {
            const prevScrollLeft = scrollLeftRef.current;
            const nextLeft = Math.max(0, Math.min(maxScroll, prevScrollLeft + (clamped - prevScrollLeft) * 0.2));
            scrollLeftRef.current = nextLeft;
            vp.scrollLeft = nextLeft;
            if (Math.abs(nextLeft - prevScrollLeft) > 0.25) {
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
  }, [snapshotRef, wakeRef, song.totalBeats, engraved, headerWidth, scaledHeaderWidth, scaledTotalWidth, syncWindowFromScrollLeft]);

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

  const handleSvgClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressSheetClickRef.current) {
      suppressSheetClickRef.current = false;
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = (e.clientX - rect.left) / sheetScaleRef.current;
    const beat = engraved.xToBeat(clickX);
    const clamped = Math.max(0, Math.min(song.totalBeats, beat));
    onSeekBeat(clamped);
  };

  const handleSheetPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    suppressSheetClickRef.current = false;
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
      lastManualScrollRef.current = 0;
      onSeekBeat(nextBeat);
      scheduleLoopRef.current?.();
    }
  };

  const handleSheetPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = sheetDragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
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
  const sigSymbol = sharpsCount >= 0 ? ACCIDENTAL_GLYPHS.sharp : ACCIDENTAL_GLYPHS.flat;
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
            lang={lang}
          />

          {/* Tightly bounded composited overlays: slow pedal/dynamic marks + fast active notes */}
          <svg
            ref={activeMarkOverlayRef}
            className="sheet-active-overlay"
            style={{ display: 'none' }}
            aria-hidden="true"
          >
            <g ref={activeMarkOverlayGroupRef} />
          </svg>
          <svg
            ref={activeOverlayRef}
            className="sheet-active-overlay"
            style={{ display: 'none' }}
            aria-hidden="true"
          >
            <g ref={activeOverlayGroupRef} />
          </svg>
        </div>
      </div>
    </div>
  );
};

export const SheetMusicView = React.memo(SheetMusicViewInner);
