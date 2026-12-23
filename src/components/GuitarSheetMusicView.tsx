import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  NoteEvent,
  PlaybackSnapshot,
  TimeSignature,
  TimeSignatureChange,
} from '../types/piano';
import type {
  GuitarFinger,
  GuitarNotePlan,
  GuitarSheetMode,
  GuitarSongDefinition,
  GuitarStringIndex,
  GuitarVisualizerSettings,
  RightHandFinger,
} from '../types/guitar';
import { useAppPreferences } from '../i18n';
import {
  dynamicToLabel,
  formatKeySignature,
  formatTempoMarking,
  getBeatsPerMeasure,
} from '../utils/musicTheory';
import {
  ACCIDENTAL_GLYPHS,
  STAFF_STEP_PX,
  TREBLE_CLEF_PATHS,
  TREBLE_FLAT_STEPS,
  TREBLE_SHARP_STEPS,
  buildStemFlagPath,
  buildTiePath,
  classifyDurationBeats,
  computeBeamGroupGeometry,
  computeChordNoteheadOffsets,
  computeLedgerLines,
  getMeasureBeamUnit,
  midiToDiatonicStaffStep,
  normalizeTimeSignatureChanges,
  packChordAccidentals2D,
  resolveMeasureAccidental,
  staffStepToY,
  type AccidentalSymbol,
} from '../utils/sheetEngraving';

export interface GuitarSheetMusicViewProps {
  song: GuitarSongDefinition;
  plans: GuitarNotePlan[];
  snapshot: PlaybackSnapshot;
  settings: GuitarVisualizerSettings;
  theme?: 'dark' | 'light';
  language?: 'zh' | 'en';
  onSeekBeat?: (beat: number) => void;
  onChangeSheetMode?: (mode: GuitarSheetMode) => void;
}

const STEP = STAFF_STEP_PX; // 5px per diatonic step -> 10px between adjacent treble staff lines
const BASE_STAFF_TOP_Y = 44; // F5 (diatonicStep = 10)
const STEM_LEN = 23;
const TAB_LINE_GAP = 11.5; // 6 lines = 57.5px total height

const GUITAR_OPEN_MIDI_BY_STRING: readonly number[] = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4
const ROMAN_FRETS = [
  '',
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
  'XIII',
  'XIV',
  'XV',
  'XVI',
  'XVII',
  'XVIII',
  'XIX',
  'XX',
] as const;

interface ThemePalette {
  cardBg: string;
  cardBorder: string;
  cardShadow: string;
  toolbarBg: string;
  toolbarBorder: string;
  titleInk: string;
  mutedInk: string;
  pageBg: string;
  staffLine: string;
  tabLine: string;
  barLine: string;
  ink: string;
  hollowFill: string;
  tabCutoutBg: string;
  activeInk: string;
  activeHalo: string;
  activeMeasureFill: string;
  measureNum: string;
  measureNumActive: string;
  slurStroke: string;
  fingerInk: string;
  rhInk: string;
  barreInk: string;
  barreBg: string;
  barreBorder: string;
  dynamicInk: string;
  dynamicActiveInk: string;
  playheadColor: string;
  strings: Readonly<Record<GuitarStringIndex, { text: string; bg: string; border: string }>>;
}

const DARK_PALETTE: ThemePalette = {
  cardBg: 'linear-gradient(180deg, #0d1320 0%, #090e18 100%)',
  cardBorder: 'rgba(212, 175, 55, 0.30)',
  cardShadow: '0 16px 40px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
  toolbarBg: 'rgba(17, 25, 40, 0.90)',
  toolbarBorder: 'rgba(212, 175, 55, 0.18)',
  titleInk: '#f4efe4',
  mutedInk: '#9aa7bd',
  pageBg: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(212, 175, 55, 0.06), transparent 70%)',
  staffLine: 'rgba(226, 216, 196, 0.38)',
  tabLine: 'rgba(203, 213, 225, 0.28)',
  barLine: 'rgba(232, 223, 204, 0.56)',
  ink: '#f1ece1',
  hollowFill: '#0c121e',
  tabCutoutBg: '#0b101b',
  activeInk: '#fbbf24',
  activeHalo: '#f59e0b',
  activeMeasureFill: 'rgba(245, 158, 11, 0.065)',
  measureNum: '#8b97ad',
  measureNumActive: '#fbbf24',
  slurStroke: 'rgba(241, 236, 225, 0.78)',
  fingerInk: '#cbd5e1',
  rhInk: '#e2d6bc',
  barreInk: '#fde68a',
  barreBg: 'rgba(245, 158, 11, 0.16)',
  barreBorder: 'rgba(251, 191, 36, 0.48)',
  dynamicInk: '#e2d6bc',
  dynamicActiveInk: '#fbbf24',
  playheadColor: '#fbbf24',
  strings: {
    5: { text: '#d8b4fe', bg: 'rgba(192, 132, 252, 0.18)', border: 'rgba(192, 132, 252, 0.44)' },
    4: { text: '#7dd3fc', bg: 'rgba(56, 189, 248, 0.18)', border: 'rgba(56, 189, 248, 0.44)' },
    3: { text: '#5eead4', bg: 'rgba(45, 212, 191, 0.18)', border: 'rgba(45, 212, 191, 0.44)' },
    2: { text: '#6ee7b7', bg: 'rgba(16, 185, 129, 0.18)', border: 'rgba(52, 211, 153, 0.44)' },
    1: { text: '#fcd34d', bg: 'rgba(245, 158, 11, 0.18)', border: 'rgba(251, 191, 36, 0.44)' },
    0: { text: '#fdba74', bg: 'rgba(251, 146, 60, 0.18)', border: 'rgba(251, 146, 60, 0.44)' },
  },
};

const LIGHT_PALETTE: ThemePalette = {
  cardBg: 'linear-gradient(180deg, #fdfbf6 0%, #f5efe2 100%)',
  cardBorder: 'rgba(180, 125, 18, 0.34)',
  cardShadow: '0 12px 32px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.92)',
  toolbarBg: 'rgba(238, 230, 213, 0.80)',
  toolbarBorder: 'rgba(28, 29, 34, 0.10)',
  titleInk: '#231f18',
  mutedInk: '#6b6355',
  pageBg: 'radial-gradient(ellipse 80% 70% at 50% 0%, rgba(255, 255, 255, 0.65), transparent 72%)',
  staffLine: 'rgba(59, 56, 50, 0.56)',
  tabLine: 'rgba(71, 65, 55, 0.36)',
  barLine: 'rgba(43, 40, 35, 0.68)',
  ink: '#1c1d22',
  hollowFill: '#fbf8f1',
  tabCutoutBg: '#f9f5eb',
  activeInk: '#d97706',
  activeHalo: '#f59e0b',
  activeMeasureFill: 'rgba(217, 119, 6, 0.065)',
  measureNum: '#786f5e',
  measureNumActive: '#b45309',
  slurStroke: 'rgba(28, 29, 34, 0.78)',
  fingerInk: '#453f36',
  rhInk: '#3b352c',
  barreInk: '#854d0e',
  barreBg: 'rgba(245, 158, 11, 0.14)',
  barreBorder: 'rgba(180, 125, 18, 0.44)',
  dynamicInk: '#2f2d28',
  dynamicActiveInk: '#b45309',
  playheadColor: '#d97706',
  strings: {
    5: { text: '#7e22ce', bg: 'rgba(147, 51, 234, 0.11)', border: 'rgba(147, 51, 234, 0.34)' },
    4: { text: '#0369a1', bg: 'rgba(2, 132, 199, 0.11)', border: 'rgba(2, 132, 199, 0.34)' },
    3: { text: '#0f766e', bg: 'rgba(13, 148, 136, 0.11)', border: 'rgba(13, 148, 136, 0.34)' },
    2: { text: '#047857', bg: 'rgba(5, 150, 105, 0.11)', border: 'rgba(5, 150, 105, 0.34)' },
    1: { text: '#b45309', bg: 'rgba(217, 119, 6, 0.12)', border: 'rgba(217, 119, 6, 0.36)' },
    0: { text: '#c2410c', bg: 'rgba(234, 88, 12, 0.11)', border: 'rgba(234, 88, 12, 0.34)' },
  },
};

const TAB_STRING_SHORT = ['6E', '5A', '4D', '3G', '2B', '1e'] as const;

function stepToBaseY(diatonicStep: number): number {
  return staffStepToY(diatonicStep, BASE_STAFF_TOP_Y, 'treble', STEP);
}

function inferFallbackTab(note: NoteEvent): {
  stringIndex: GuitarStringIndex;
  fret: number;
  finger: GuitarFinger;
  rightHandFinger: RightHandFinger;
  position: number;
  barreFret?: number;
  strumDirection?: 'down' | 'up';
} {
  for (let s = 5; s >= 0; s--) {
    const open = GUITAR_OPEN_MIDI_BY_STRING[s];
    if (note.midi >= open && note.midi <= open + (s === 5 ? 24 : 19)) {
      const fret = note.midi - open;
      return {
        stringIndex: s as GuitarStringIndex,
        fret,
        finger: fret === 0 ? 0 : (Math.max(1, Math.min(4, fret)) as GuitarFinger),
        rightHandFinger: s <= 2 ? 'p' : s === 3 ? 'i' : s === 4 ? 'm' : 'a',
        position: Math.max(1, fret),
      };
    }
  }
  return {
    stringIndex: 0,
    fret: Math.max(0, Math.min(19, note.midi - 40)),
    finger: 0,
    rightHandFinger: 'p',
    position: 1,
  };
}

export interface GuitarMeasureSpec {
  measureIndex: number;
  measureNumber: number;
  isPickup?: boolean;
  beat: number;
  endBeat: number;
  timeSignature: TimeSignature;
  timeSignatureChange?: TimeSignature;
}

export function buildGuitarMeasures(
  baseTs: TimeSignature,
  changes: TimeSignatureChange[] | undefined,
  pickupBeats: number | undefined,
  totalBeats: number,
): GuitarMeasureSpec[] {
  const { startTimeSignature: startTs, inlineChanges: inline } =
    normalizeTimeSignatureChanges(baseTs, changes, totalBeats);

  const measures: GuitarMeasureSpec[] = [];
  let cursor = 0;
  let changeIdx = 0;
  let currentTs = startTs;
  let nextNum = 1;
  const pickup = pickupBeats && pickupBeats > 0 ? Math.min(pickupBeats, totalBeats) : 0;

  if (pickup > 0) {
    measures.push({
      measureIndex: 0,
      measureNumber: 0,
      isPickup: true,
      beat: 0,
      endBeat: pickup,
      timeSignature: currentTs,
    });
    cursor = pickup;
  }

  while (cursor < totalBeats - 0.02) {
    let tsChange: TimeSignature | undefined;
    while (changeIdx < inline.length && inline[changeIdx].beat <= cursor + 1e-6) {
      const ch = inline[changeIdx];
      currentTs = { numerator: ch.numerator, denominator: ch.denominator };
      tsChange = currentTs;
      changeIdx++;
    }
    const barLen = getBeatsPerMeasure(currentTs);
    let endBeat = Math.min(totalBeats, cursor + barLen);
    if (
      changeIdx < inline.length &&
      inline[changeIdx].beat < endBeat - 0.02 &&
      inline[changeIdx].beat > cursor + 0.02
    ) {
      endBeat = inline[changeIdx].beat;
    }
    measures.push({
      measureIndex: measures.length,
      measureNumber: nextNum++,
      beat: cursor,
      endBeat,
      timeSignature: currentTs,
      timeSignatureChange: tsChange,
    });
    cursor = endBeat;
  }

  if (measures.length === 0) {
    measures.push({
      measureIndex: 0,
      measureNumber: 1,
      beat: 0,
      endBeat: Math.max(1, totalBeats),
      timeSignature: startTs,
    });
  }

  return measures;
}

interface SplitGuitarSegment {
  segId: string;
  note: NoteEvent;
  stringIndex: GuitarStringIndex;
  fret: number;
  finger: GuitarFinger;
  rightHandFinger: RightHandFinger;
  position: number;
  barreFret?: number;
  strumDirection?: 'down' | 'up';
  startBeat: number;
  durationBeats: number;
  measureIndex: number;
  isContinuation: boolean;
  tieToNext: boolean;
  tieFromPrev: boolean;
  tieToSegId?: string;
  diatonicStep: number;
  accidentalSymbol: AccidentalSymbol;
  baseY: number;
}

export interface GuitarChordItem {
  key: string;
  measureIndex: number;
  startBeat: number;
  durationBeats: number;
  beamGroupKey: string | null;
  x: number;
  stemDir: 1 | -1;
  stemX: number;
  stemBaseY: number;
  stemTipY: number;
  hasStem: boolean;
  isHollow: boolean;
  hasDot: boolean;
  flags: 0 | 1 | 2;
  maxLeftAccReach: number;
  segments: (SplitGuitarSegment & { headOffsetX: number; accidentalOffsetX: number })[];
  isContinuation: boolean;
  barreFret?: number;
  barreMinString?: GuitarStringIndex;
  barreMaxString?: GuitarStringIndex;
  strumDirection?: 'down' | 'up';
  rhMarkLabel: string;
  showRhMark: boolean;
  showBarreBadge: boolean;
}

interface GuitarBeamSpan {
  key: string;
  stemDir: 1 | -1;
  primary: { x1: number; y1: number; x2: number; y2: number };
  secondary: { x1: number; y1: number; x2: number; y2: number }[];
}

interface GuitarTieArc {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  dir: 1 | -1;
}

export interface GuitarSystemMeasureLayout {
  spec: GuitarMeasureSpec;
  barStartX: number;
  barEndX: number;
  noteStartX: number;
  noteEndX: number;
  numX: number;
  numAnchor: 'start' | 'middle';
  numBaseY: number;
  sigX?: number;
}

export interface EngravedGuitarSystem {
  systemIndex: number;
  logicalWidth: number;
  svgHeight: number;
  topShift: number;
  staffTopY: number;
  tabTopY: number;
  headerEndX: number;
  startBeat: number;
  endBeat: number;
  isFinalSystem: boolean;
  measures: GuitarSystemMeasureLayout[];
  chords: GuitarChordItem[];
  beamedKeys: Set<string>;
  beams: GuitarBeamSpan[];
  ties: GuitarTieArc[];
  dynamics: {
    beat: number;
    x: number;
    marking: GuitarSongDefinition['dynamics'][number]['marking'];
    nextBeat: number;
    y: number;
  }[];
  beatToX: (beat: number) => number;
  xToBeat: (x: number) => number;
}

const Treble8vbClefGlyph: React.FC<{ x: number; topY: number; color: string }> = ({
  x,
  topY,
  color,
}) => (
  <g>
    <g transform={`translate(${x}, ${topY - 7}) scale(0.88)`} fill="none">
      <path
        d={TREBLE_CLEF_PATHS.spiral}
        stroke={color}
        strokeWidth="3.0"
        strokeLinecap="round"
      />
      <path
        d={TREBLE_CLEF_PATHS.spine}
        stroke={color}
        strokeWidth="2.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={TREBLE_CLEF_PATHS.tail}
        stroke={color}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx={TREBLE_CLEF_PATHS.dotCx} cy={TREBLE_CLEF_PATHS.dotCy} r="3.2" fill={color} />
    </g>
    {/* Sub-octave '8' marking for authentic classical guitar treble-8vb notation */}
    <text
      x={x + 17.5}
      y={topY + 63}
      fontSize="10.2"
      fontFamily="var(--font-serif, Georgia, serif)"
      fontStyle="italic"
      fontWeight="700"
      fill={color}
      textAnchor="middle"
    >
      8
    </text>
  </g>
);

const TabClefGlyph: React.FC<{ x: number; tabTopY: number; color: string }> = ({
  x,
  tabTopY,
  color,
}) => (
  <g
    fill={color}
    fontFamily="ui-sans-serif, -apple-system, BlinkMacSystemFont, sans-serif"
    fontWeight="800"
    fontSize="14.5"
    textAnchor="middle"
    letterSpacing="0.04em"
  >
    <text x={x} y={tabTopY + 15.5}>T</text>
    <text x={x} y={tabTopY + 33.5}>A</text>
    <text x={x} y={tabTopY + 51.5}>B</text>
  </g>
);

export function engraveGuitarSystems(
  song: GuitarSongDefinition,
  planByNoteId: ReadonlyMap<string, GuitarNotePlan>,
  settings: Pick<
    GuitarVisualizerSettings,
    'sheetMode' | 'showFingerMarkers' | 'showFretGuide' | 'showRightHandMarks' | 'showDynamics'
  >,
  containerWidth: number,
): EngravedGuitarSystem[] {
  const showStaff = settings.sheetMode === 'both' || settings.sheetMode === 'staff';
  const showTab = settings.sheetMode === 'both' || settings.sheetMode === 'tab';

  const measures = buildGuitarMeasures(
    song.timeSignature,
    song.timeSignatureChanges,
    song.pickupBeats,
    song.totalBeats,
  );
  const sortedNotes = [...song.notes].sort(
    (a, b) => a.startBeat - b.startBeat || a.midi - b.midi,
  );

  // 1. Split notes across measure boundaries. Guitar standard notation writes one octave HIGHER
  // (treble-8vb: midi + 12) so E2..E4 sit naturally inside and just below the treble staff.
  const segmentsByMeasure: SplitGuitarSegment[][] = measures.map(() => []);
  const segById = new Map<string, SplitGuitarSegment>();

  for (const note of sortedNotes) {
    const start = note.startBeat;
    const end = note.startBeat + note.durationBeats;
    let cursor = start;
    let partIdx = 0;
    let prevSeg: SplitGuitarSegment | null = null;
    const plan = planByNoteId.get(note.id);
    const tab = plan ?? inferFallbackTab(note);
    const writtenMidi = note.midi + 12;

    while (cursor < end - 0.005) {
      let mIdx = measures.length - 1;
      for (let i = 0; i < measures.length; i++) {
        if (cursor >= measures[i].beat - 1e-6 && cursor < measures[i].endBeat - 1e-6) {
          mIdx = i;
          break;
        }
      }
      const mSpec = measures[mIdx];
      const segEnd = Math.min(end, mSpec.endBeat);
      const dur = segEnd - cursor;
      if (dur <= 0.005) break;

      const baseStaffPos = midiToDiatonicStaffStep(
        writtenMidi,
        song.keySignature,
        note.accidental,
      );
      const segId = `${note.id}__${partIdx}`;
      const seg: SplitGuitarSegment = {
        segId,
        note,
        stringIndex: tab.stringIndex,
        fret: tab.fret,
        finger: tab.finger,
        rightHandFinger: tab.rightHandFinger,
        position: tab.position,
        barreFret: tab.barreFret,
        strumDirection: tab.strumDirection,
        startBeat: cursor,
        durationBeats: dur,
        measureIndex: mIdx,
        isContinuation: partIdx > 0,
        tieToNext: false,
        tieFromPrev: partIdx > 0,
        diatonicStep: baseStaffPos.diatonicStep,
        accidentalSymbol: partIdx > 0 ? null : baseStaffPos.accidentalSymbol,
        baseY: stepToBaseY(baseStaffPos.diatonicStep),
      };

      if (prevSeg) {
        prevSeg.tieToNext = true;
        prevSeg.tieToSegId = segId;
      }
      segmentsByMeasure[mIdx].push(seg);
      segById.set(segId, seg);
      prevSeg = seg;
      cursor = segEnd;
      partIdx++;
    }
  }

  for (let mIdx = 0; mIdx < segmentsByMeasure.length; mIdx++) {
    const activeStepSymbol = new Map<number, AccidentalSymbol>();
    const mSegs = segmentsByMeasure[mIdx].sort(
      (a, b) => a.startBeat - b.startBeat || a.diatonicStep - b.diatonicStep,
    );
    for (const seg of mSegs) {
      seg.accidentalSymbol = resolveMeasureAccidental({
        midi: seg.note.midi + 12,
        diatonicStep: seg.diatonicStep,
        rawSymbol: seg.accidentalSymbol,
        isContinuation: seg.isContinuation,
        keySignature: song.keySignature,
        measureMemory: activeStepSymbol,
      });
    }
  }

  // 2. Horizontal measure weights for responsive system wrapping
  const sigCount = showStaff ? Math.abs(song.keySignature.sharps) : 0;
  const firstHeaderW = showStaff ? 88 + sigCount * 11 : 58;
  const otherHeaderW = showStaff ? 58 + sigCount * 11 : 42;
  const targetCardWidth = Math.max(320, containerWidth - 28);
  const maxBarsPerRow = containerWidth < 540 ? 2 : containerWidth < 880 ? 3 : 4;

  const measureWeights = measures.map((m, mIdx) => {
    const segs = segmentsByMeasure[mIdx];
    const onsetMap = new Map<number, number>();
    let accCount = 0;
    for (const s of segs) {
      const bk = Math.round(s.startBeat * 100);
      onsetMap.set(bk, (onsetMap.get(bk) ?? 0) + 1);
      if (showStaff && s.accidentalSymbol !== null) accCount++;
    }
    const chordCount = [...onsetMap.values()].filter((c) => c >= 2).length;
    const durBeats = Math.max(0.5, m.endBeat - m.beat);
    const tsExtra = showStaff && m.timeSignatureChange ? 30 : 0;
    const digitExtra = m.measureNumber >= 100 ? 10 : m.measureNumber >= 10 ? 5 : 0;
    return Math.max(
      durBeats * 48 + 44 + tsExtra + digitExtra + chordCount * 8,
      onsetMap.size * 24 + accCount * 9.5 + chordCount * 8 + 52 + tsExtra + digitExtra,
    );
  });

  const measureGroups: number[][] = [];
  let curGroup: number[] = [];
  let curWeight = 0;
  for (let mIdx = 0; mIdx < measures.length; mIdx++) {
    const isFirstSys = measureGroups.length === 0;
    const headerW = isFirstSys ? firstHeaderW : otherHeaderW;
    const budget = Math.max(200, targetCardWidth - headerW - 20);
    const w = measureWeights[mIdx];
    const isPickupPair = curGroup.length === 1 && measures[curGroup[0]].isPickup;
    const effectiveMaxBars = measures[curGroup[0] ?? mIdx]?.isPickup
      ? maxBarsPerRow + 1
      : maxBarsPerRow;

    if (
      curGroup.length > 0 &&
      !isPickupPair &&
      (curGroup.length >= effectiveMaxBars || curWeight + w > budget * 1.08)
    ) {
      measureGroups.push(curGroup);
      curGroup = [mIdx];
      curWeight = w;
    } else {
      curGroup.push(mIdx);
      curWeight += w;
    }
  }
  if (curGroup.length > 0) measureGroups.push(curGroup);

  // 3. Engrave each wrapped system row
  const outSystems: EngravedGuitarSystem[] = [];
  for (let sysIdx = 0; sysIdx < measureGroups.length; sysIdx++) {
    const mIndices = measureGroups[sysIdx];
    const isFirstSystem = sysIdx === 0;
    const isFinalSystem = sysIdx === measureGroups.length - 1;
    const headerEndX = (isFirstSystem ? firstHeaderW : otherHeaderW) + 8;
    const minContentWidth = mIndices.reduce((acc, idx) => acc + measureWeights[idx], 0);
    const logicalWidth = Math.max(targetCardWidth, Math.ceil(headerEndX + minContentWidth + 18));
    const usableWidth = logicalWidth - headerEndX - 18;
    const weightSum = Math.max(1, minContentWidth);

    const sysMeasures: GuitarSystemMeasureLayout[] = [];
    const measureLayoutByGlobalIdx = new Map<number, GuitarSystemMeasureLayout>();
    let xCursor = headerEndX;

    for (let localIdx = 0; localIdx < mIndices.length; localIdx++) {
      const mIdx = mIndices[localIdx];
      const spec = measures[mIdx];
      const barW = (measureWeights[mIdx] / weightSum) * usableWidth;
      const barStartX = xCursor;
      const barEndX = xCursor + barW;
      const tsExtra = showStaff && spec.timeSignatureChange ? 26 : 0;
      const segs = segmentsByMeasure[mIdx];
      const firstBeatSegs = segs.filter((s) => Math.abs(s.startBeat - spec.beat) < 0.01);
      const firstBeatAccCount = showStaff
        ? firstBeatSegs.filter((s) => s.accidentalSymbol !== null).length
        : 0;
      const mDigits = spec.measureNumber >= 100 ? 3 : spec.measureNumber >= 10 ? 2 : 1;
      const accPad = firstBeatAccCount > 0 ? 10 + Math.min(2, firstBeatAccCount - 1) * 8.5 : 0;
      const padLeft = 22 + (mDigits - 1) * 5 + tsExtra + accPad;
      const padRight = isFinalSystem && mIdx === mIndices[mIndices.length - 1] ? 20 : 14;
      const noteStartX = Math.min(barEndX - 12, barStartX + padLeft);
      const noteEndX = Math.max(noteStartX + 8, barEndX - padRight);

      const layout: GuitarSystemMeasureLayout = {
        spec,
        barStartX,
        barEndX,
        noteStartX,
        noteEndX,
        numX: barStartX + 2,
        numAnchor: localIdx === 0 ? 'start' : 'middle',
        numBaseY: BASE_STAFF_TOP_Y - 12,
        sigX: showStaff && spec.timeSignatureChange ? barStartX + 15 : undefined,
      };
      sysMeasures.push(layout);
      measureLayoutByGlobalIdx.set(mIdx, layout);
      xCursor = barEndX;
    }

    const sysStartBeat = sysMeasures[0].spec.beat;
    const sysEndBeat = sysMeasures[sysMeasures.length - 1].spec.endBeat;

    const beatToX = (beat: number): number => {
      const clamped = Math.max(sysStartBeat, Math.min(sysEndBeat, beat));
      for (let i = 0; i < sysMeasures.length; i++) {
        const ml = sysMeasures[i];
        if (clamped <= ml.spec.endBeat + 1e-6 || i === sysMeasures.length - 1) {
          const dur = Math.max(0.01, ml.spec.endBeat - ml.spec.beat);
          const t = Math.max(0, Math.min(1, (clamped - ml.spec.beat) / dur));
          return ml.noteStartX + t * (ml.barEndX - 10 - ml.noteStartX);
        }
      }
      return headerEndX;
    };

    const noteBeatToX = (beat: number, mLayout: GuitarSystemMeasureLayout): number => {
      const dur = Math.max(0.01, mLayout.spec.endBeat - mLayout.spec.beat);
      const span = Math.max(12, mLayout.barEndX - 10 - mLayout.noteStartX);
      const t = Math.max(0, Math.min(0.98, (beat - mLayout.spec.beat) / dur));
      return Math.min(mLayout.noteEndX + 2, mLayout.noteStartX + t * span);
    };

    const xToBeat = (x: number): number => {
      if (x <= sysMeasures[0].barStartX) return sysStartBeat;
      for (let i = 0; i < sysMeasures.length; i++) {
        const ml = sysMeasures[i];
        if (x <= ml.barEndX || i === sysMeasures.length - 1) {
          const span = Math.max(1, ml.barEndX - 10 - ml.noteStartX);
          const t = Math.max(0, Math.min(1, (x - ml.noteStartX) / span));
          return ml.spec.beat + t * (ml.spec.endBeat - ml.spec.beat);
        }
      }
      return sysEndBeat;
    };

    // Build chords inside this system
    const chords: GuitarChordItem[] = [];
    for (const mIdx of mIndices) {
      const mLayout = measureLayoutByGlobalIdx.get(mIdx)!;
      const mSegs = segmentsByMeasure[mIdx];
      const byBeat = new Map<number, SplitGuitarSegment[]>();
      for (const seg of mSegs) {
        const bk = Math.round(seg.startBeat * 100);
        const list = byBeat.get(bk);
        if (list) list.push(seg);
        else byBeat.set(bk, [seg]);
      }

      const beamUnit = getMeasureBeamUnit(mLayout.spec.timeSignature, true);
      let lastRhX = -999;

      for (const [bk, segs] of [...byBeat.entries()].sort((a, b) => a[0] - b[0])) {
        segs.sort((a, b) => a.diatonicStep - b.diatonicStep);
        const startBeat = segs[0].startBeat;
        const minDur = Math.min(...segs.map((s) => s.durationBeats));
        const { isHollow, hasStem, hasDot, flags } = classifyDurationBeats(minDur);
        const avgStep = segs.reduce((acc, s) => acc + s.diatonicStep, 0) / segs.length;
        const stemDir: 1 | -1 = avgStep >= 6 ? 1 : -1;
        const x = noteBeatToX(startBeat, mLayout);

        const headOffsets = computeChordNoteheadOffsets(
          segs.map((s) => s.diatonicStep),
          stemDir,
          9.6,
          true,
        );
        const { accidentalOffsets, maxLeftAccReach } = packChordAccidentals2D(
          segs.map((s, idx) => ({
            baseY: s.baseY,
            headOffsetX: headOffsets[idx],
            hasAccidental: Boolean(s.accidentalSymbol),
          })),
        );
        const arranged = segs.map((s, idx) => ({
          ...s,
          headOffsetX: headOffsets[idx],
          accidentalOffsetX: accidentalOffsets[idx],
        }));

        const ys = arranged.map((s) => s.baseY);
        const topY = Math.min(...ys);
        const botY = Math.max(...ys);
        const stemX = stemDir === -1 ? x + 5.1 : x - 5.1;
        const stemBaseY = stemDir === -1 ? botY : topY;
        const staffMidY = BASE_STAFF_TOP_Y + 20;
        const stemTipY =
          stemDir === -1
            ? Math.min(topY - STEM_LEN, staffMidY)
            : Math.max(botY + STEM_LEN, staffMidY);

        const relBeat = Math.max(0, startBeat - mLayout.spec.beat);
        const beatBucket = Math.floor((relBeat + 1e-6) / beamUnit);
        const beamGroupKey = flags > 0 ? `${mIdx}:${beatBucket}` : null;
        const isCont = arranged.every((s) => s.isContinuation);

        // Barre span detection
        let barreFret: number | undefined;
        let barreMinString: GuitarStringIndex | undefined;
        let barreMaxString: GuitarStringIndex | undefined;
        for (const s of arranged) {
          if (s.barreFret && s.barreFret > 0) {
            barreFret = s.barreFret;
            if (barreMinString === undefined || s.stringIndex < barreMinString) {
              barreMinString = s.stringIndex;
            }
            if (barreMaxString === undefined || s.stringIndex > barreMaxString) {
              barreMaxString = s.stringIndex;
            }
          }
        }

        // Right-hand mark (p/i/m/a or strum arrow)
        const strumSeg = arranged.find(
          (s) =>
            s.strumDirection ||
            s.rightHandFinger === 'strum-down' ||
            s.rightHandFinger === 'strum-up',
        );
        const strumDirection =
          strumSeg?.strumDirection ??
          (strumSeg?.rightHandFinger === 'strum-down'
            ? 'down'
            : strumSeg?.rightHandFinger === 'strum-up'
              ? 'up'
              : undefined);
        const rhMarkLabel = strumDirection === 'down'
          ? '↓'
          : strumDirection === 'up'
            ? '↑'
            : arranged.length === 1
              ? arranged[0].rightHandFinger
              : arranged
                  .slice()
                  .sort((a, b) => a.stringIndex - b.stringIndex)
                  .slice(0, 3)
                  .map((s) => s.rightHandFinger)
                  .join('');

        const showRhMark = !isCont && settings.showRightHandMarks && x - lastRhX >= 14;
        if (showRhMark) lastRhX = x;

        chords.push({
          key: `${mIdx}:${bk}`,
          measureIndex: mIdx,
          startBeat,
          durationBeats: minDur,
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
          maxLeftAccReach,
          segments: arranged,
          isContinuation: isCont,
          barreFret,
          barreMinString,
          barreMaxString,
          strumDirection,
          rhMarkLabel,
          showRhMark,
          showBarreBadge: Boolean(
            !isCont &&
              settings.showFretGuide &&
              barreFret &&
              barreMinString !== undefined &&
              barreMaxString !== undefined &&
              barreMaxString > barreMinString,
          ),
        });
      }
    }

    // Build beams for standard staff
    const beamBuckets = new Map<string, GuitarChordItem[]>();
    for (const c of chords) {
      if (!c.beamGroupKey) continue;
      const list = beamBuckets.get(c.beamGroupKey);
      if (list) list.push(c);
      else beamBuckets.set(c.beamGroupKey, [c]);
    }
    const beams: GuitarBeamSpan[] = [];
    const beamedKeys = new Set<string>();
    if (showStaff) {
      for (const [bKey, group] of beamBuckets.entries()) {
        if (group.length < 2) continue;
        const geom = computeBeamGroupGeometry(
          group.map((c) => ({
            x: c.x,
            stemDir: c.stemDir,
            flags: c.flags,
            noteYs: c.segments.map((s) => s.baseY),
          })),
          {
            stemLength: STEM_LEN,
            minStemLength: 21,
            stemOffsetX: 5.1,
            maxSlope: 0.16,
            secondaryGap: 5.2,
            stubLength: 9.2,
          },
        );
        for (let i = 0; i < group.length; i++) {
          const c = group[i];
          c.stemDir = geom.stemDir;
          c.stemX = geom.stemXs[i];
          c.stemBaseY = geom.stemBaseYs[i];
          c.stemTipY = geom.stemTipYs[i];
          beamedKeys.add(c.key);
        }
        beams.push({
          key: bKey,
          stemDir: geom.stemDir,
          primary: geom.primary,
          secondary: geom.secondary,
        });
      }
    }

    // Build ties for standard staff
    const ties: GuitarTieArc[] = [];
    if (showStaff) {
      for (const c of chords) {
        const dir: 1 | -1 = c.stemDir === -1 ? 1 : -1;
        for (const seg of c.segments) {
          if (seg.tieToNext && seg.tieToSegId) {
            const target = segById.get(seg.tieToSegId);
            if (target && measureLayoutByGlobalIdx.has(target.measureIndex)) {
              const targetLayout = measureLayoutByGlobalIdx.get(target.measureIndex)!;
              const tx = noteBeatToX(target.startBeat, targetLayout);
              ties.push({
                id: `${seg.segId}->${target.segId}`,
                x1: c.x + 5.5,
                y1: seg.baseY,
                x2: tx - 5.5,
                y2: target.baseY,
                dir,
              });
            } else if (target) {
              ties.push({
                id: `${seg.segId}->edge`,
                x1: c.x + 5.5,
                y1: seg.baseY,
                x2: Math.min(logicalWidth - 12, c.x + 24),
                y2: seg.baseY,
                dir,
              });
            }
          }
          if (seg.tieFromPrev && c.measureIndex === mIndices[0]) {
            const mLayout = measureLayoutByGlobalIdx.get(c.measureIndex)!;
            ties.push({
              id: `edge->${seg.segId}`,
              x1: Math.max(headerEndX + 2, mLayout.barStartX + 4),
              y1: seg.baseY,
              x2: c.x - 5.5,
              y2: seg.baseY,
              dir,
            });
          }
        }
      }
    }

    // Compute exact vertical envelope so zero glyphs ever clip outside viewBox
    let minTopY = BASE_STAFF_TOP_Y - 18;
    let maxStaffBotY = BASE_STAFF_TOP_Y + 40 + 24; // accommodates '8' below treble clef
    if (showStaff) {
      for (const c of chords) {
        const topHead = Math.min(...c.segments.map((s) => s.baseY)) - 7;
        const botHead = Math.max(...c.segments.map((s) => s.baseY)) + 7;
        const topInk = c.hasStem && c.stemDir === -1 ? Math.min(topHead, c.stemTipY - 7) : topHead;
        const botInk = c.hasStem && c.stemDir === 1 ? Math.max(botHead, c.stemTipY + 7) : botHead;
        minTopY = Math.min(minTopY, topInk - 8);
        maxStaffBotY = Math.max(maxStaffBotY, botInk + 6);
      }
    }

    const topShift = showStaff ? Math.max(6, Math.ceil(22 - minTopY)) : 0;
    const staffTopY = BASE_STAFF_TOP_Y + topShift;
    const hasBarreInSystem = chords.some((c) => c.showBarreBadge);
    const hasRhInSystem = chords.some((c) => c.showRhMark);

    const tabTopY = showStaff
      ? Math.ceil(maxStaffBotY + topShift + (hasBarreInSystem ? 20 : 10))
      : hasBarreInSystem
        ? 44
        : 28;
    const tabBottomY = tabTopY + 5 * TAB_LINE_GAP;
    let bottomContentY = showTab ? tabBottomY + (hasRhInSystem ? 18 : 10) : maxStaffBotY + topShift + 10;

    // Dynamics
    const sysDynamics: EngravedGuitarSystem['dynamics'] = [];
    if (settings.showDynamics && song.dynamics.length > 0) {
      const dynY = bottomContentY + 10;
      for (let dIdx = 0; dIdx < song.dynamics.length; dIdx++) {
        const d = song.dynamics[dIdx];
        const inSys =
          d.beat >= sysStartBeat - 1e-6 &&
          (isFinalSystem ? d.beat <= sysEndBeat + 1e-6 : d.beat < sysEndBeat - 1e-6);
        if (!inSys) continue;
        sysDynamics.push({
          beat: d.beat,
          x: beatToX(d.beat),
          marking: d.marking,
          nextBeat: song.dynamics[dIdx + 1]?.beat ?? song.totalBeats + 1,
          y: dynY,
        });
      }
      if (sysDynamics.length > 0) {
        bottomContentY = dynY + 10;
      }
    }

    // Measure numbers sit cleanly above whichever topmost staff or barre badge is visible
    for (const ml of sysMeasures) {
      ml.numBaseY = showStaff
        ? Math.min(BASE_STAFF_TOP_Y - 13, minTopY - 5)
        : 14;
    }

    const svgHeight = Math.ceil(bottomContentY + 6);

    outSystems.push({
      systemIndex: sysIdx,
      logicalWidth,
      svgHeight,
      topShift,
      staffTopY,
      tabTopY,
      headerEndX,
      startBeat: sysStartBeat,
      endBeat: sysEndBeat,
      isFinalSystem,
      measures: sysMeasures,
      chords,
      beamedKeys,
      beams,
      ties,
      dynamics: sysDynamics,
      beatToX,
      xToBeat,
    });
  }

  return outSystems;
}

const VIRTUALIZE_MIN_SYSTEMS = 18;
const SCROLL_BUCKET_PX = 180;
const WINDOW_OVERSCAN_PX = 950;

interface GuitarSystemSvgProps {
  sys: EngravedGuitarSystem;
  sheetMode: GuitarSheetMode;
  isCurrentSystem: boolean;
  activeBeat: number;
  playheadX: number | null;
  activeNoteIdsKey: string;
  palette: ThemePalette;
  sigCount: number;
  sigSymbol: '♯' | '♭';
  trebleSigSteps: readonly number[];
  showFingerMarkers: boolean;
  showRightHandMarks: boolean;
  lang: 'zh' | 'en';
  canSeek: boolean;
  onSystemClick: (e: React.MouseEvent<SVGSVGElement>, sys: EngravedGuitarSystem) => void;
}

const GuitarSystemSvg = React.memo(function GuitarSystemSvg({
  sys,
  sheetMode,
  isCurrentSystem,
  activeBeat,
  playheadX,
  activeNoteIdsKey,
  palette,
  sigCount,
  sigSymbol,
  trebleSigSteps,
  showFingerMarkers,
  showRightHandMarks,
  lang,
  canSeek,
  onSystemClick,
}: GuitarSystemSvgProps) {
  const showStaff = sheetMode === 'both' || sheetMode === 'staff';
  const showTab = sheetMode === 'both' || sheetMode === 'tab';
  const activeNoteIds = useMemo(
    () => (activeNoteIdsKey ? new Set(activeNoteIdsKey.split(',')) : new Set<string>()),
    [activeNoteIdsKey],
  );
  const staffTop = sys.staffTopY;
  const staffBottom = staffTop + 40;
  const tabTop = sys.tabTopY;
  const tabBottom = tabTop + 5 * TAB_LINE_GAP;
  const endBarX = sys.measures[sys.measures.length - 1].barEndX;
  const bandTop = showStaff ? staffTop : tabTop;
  const bandBottom = showTab ? tabBottom : staffBottom;

  return (
    <svg
      viewBox={`0 0 ${sys.logicalWidth} ${sys.svgHeight}`}
      width="100%"
      style={{
        display: 'block',
        width: '100%',
        height: 'auto',
        cursor: canSeek ? 'pointer' : 'default',
        userSelect: 'none',
        overflow: 'hidden',
      }}
      onClick={(e) => onSystemClick(e, sys)}
    >
      <defs>
        <filter
          id={`gtr-glow-${sys.systemIndex}`}
          x="-60%"
          y="-60%"
          width="220%"
          height="220%"
        >
          <feGaussianBlur stdDeviation="2.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Active Measure Subtle Highlight */}
      {isCurrentSystem &&
        sys.measures.map((ml) => {
          const activeBar =
            activeBeat >= ml.spec.beat - 1e-6 &&
            (activeBeat < ml.spec.endBeat - 1e-6 ||
              (sys.isFinalSystem &&
                ml === sys.measures[sys.measures.length - 1] &&
                activeBeat <= ml.spec.endBeat + 1e-6));
          if (!activeBar) return null;
          return (
            <rect
              key={`hl-${ml.spec.measureIndex}`}
              x={ml.barStartX}
              y={Math.max(4, bandTop - 16)}
              width={Math.max(4, ml.barEndX - ml.barStartX)}
              height={Math.min(sys.svgHeight - 8, bandBottom - bandTop + 32)}
              rx="6"
              fill={palette.activeMeasureFill}
            />
          );
        })}

      {/* System Left Joining Barline */}
      <line
        x1={10}
        x2={10}
        y1={bandTop}
        y2={bandBottom}
        stroke={palette.ink}
        strokeWidth="1.6"
      />

      {/* Standard Treble-8vb Staff Lines & Clef */}
      {showStaff && (
        <g>
          {[0, 1, 2, 3, 4].map((lineIdx) => (
            <line
              key={`sl-${lineIdx}`}
              x1={10}
              x2={endBarX}
              y1={staffTop + lineIdx * 10}
              y2={staffTop + lineIdx * 10}
              stroke={palette.staffLine}
              strokeWidth="1.05"
            />
          ))}
          <Treble8vbClefGlyph x={13} topY={staffTop} color={palette.ink} />
          {Array.from({ length: sigCount }).map((_, idx) => (
            <text
              key={`ks-${idx}`}
              x={51 + idx * 10.8}
              y={stepToBaseY(trebleSigSteps[idx]) + sys.topShift + 6.2}
              fontSize="17"
              fontWeight="700"
              fill={palette.ink}
              textAnchor="middle"
            >
              {sigSymbol}
            </text>
          ))}
          {sys.systemIndex === 0 && (
            <g
              fill={palette.ink}
              fontFamily="var(--font-serif, Georgia, serif)"
              fontWeight="700"
              fontSize="21.5"
              textAnchor="middle"
            >
              <text x={68 + sigCount * 10.8} y={staffTop + 17.5}>
                {sys.measures[0].spec.timeSignature.numerator}
              </text>
              <text x={68 + sigCount * 10.8} y={staffTop + 37.5}>
                {sys.measures[0].spec.timeSignature.denominator}
              </text>
            </g>
          )}
        </g>
      )}

      {/* 6-Line Guitar TAB Staff (1e top -> 6E bottom) & T/A/B Clef */}
      {showTab && (
        <g>
          {[0, 1, 2, 3, 4, 5].map((rowIdx) => {
            const stringIdx = (5 - rowIdx) as GuitarStringIndex;
            const ly = tabTop + rowIdx * TAB_LINE_GAP;
            return (
              <line
                key={`tl-${rowIdx}`}
                x1={10}
                x2={endBarX}
                y1={ly}
                y2={ly}
                stroke={palette.tabLine}
                strokeWidth={0.85 + (5 - stringIdx) * 0.14}
              />
            );
          })}
          <TabClefGlyph x={24} tabTopY={tabTop} color={palette.ink} />
        </g>
      )}

      {/* Barlines, Measure Numbers & Inline Time Signature Changes */}
      {sys.measures.map((ml, idx) => {
        const isLastInSys = idx === sys.measures.length - 1;
        const showFinalDouble = sys.isFinalSystem && isLastInSys;
        const isBarActive =
          isCurrentSystem &&
          activeBeat >= ml.spec.beat - 1e-6 &&
          activeBeat < ml.spec.endBeat - 1e-6;
        const ts = ml.spec.timeSignatureChange;
        const mNumY = showStaff ? Math.max(13, ml.numBaseY + sys.topShift) : 16;

        return (
          <g key={`bar-${ml.spec.measureIndex}`}>
            {idx > 0 && (
              <>
                {showStaff && (
                  <line
                    x1={ml.barStartX}
                    x2={ml.barStartX}
                    y1={staffTop}
                    y2={staffBottom}
                    stroke={palette.barLine}
                    strokeWidth="1.2"
                  />
                )}
                {showTab && (
                  <line
                    x1={ml.barStartX}
                    x2={ml.barStartX}
                    y1={tabTop}
                    y2={tabBottom}
                    stroke={palette.barLine}
                    strokeWidth="1.2"
                  />
                )}
              </>
            )}

            {ml.spec.measureNumber > 0 && (
              <text
                x={ml.numX}
                y={mNumY}
                fontSize="9.8"
                fontFamily="var(--font-serif, Georgia, serif)"
                fontStyle="italic"
                fontWeight={isBarActive ? '700' : '600'}
                fill={isBarActive ? palette.measureNumActive : palette.measureNum}
                textAnchor={ml.numAnchor}
              >
                {ml.spec.measureNumber}
              </text>
            )}

            {showStaff && ts && ml.sigX !== undefined && (
              <g
                fill={palette.ink}
                fontFamily="var(--font-serif, Georgia, serif)"
                fontWeight="700"
                fontSize="20.5"
                textAnchor="middle"
              >
                <text x={ml.sigX} y={staffTop + 17.5}>
                  {ts.numerator}
                </text>
                <text x={ml.sigX} y={staffTop + 37.5}>
                  {ts.denominator}
                </text>
              </g>
            )}

            {isLastInSys && !showFinalDouble && (
              <>
                {showStaff && (
                  <line
                    x1={ml.barEndX}
                    x2={ml.barEndX}
                    y1={staffTop}
                    y2={staffBottom}
                    stroke={palette.barLine}
                    strokeWidth="1.25"
                  />
                )}
                {showTab && (
                  <line
                    x1={ml.barEndX}
                    x2={ml.barEndX}
                    y1={tabTop}
                    y2={tabBottom}
                    stroke={palette.barLine}
                    strokeWidth="1.25"
                  />
                )}
              </>
            )}

            {showFinalDouble && (
              <g>
                {showStaff && (
                  <>
                    <line
                      x1={ml.barEndX - 5}
                      x2={ml.barEndX - 5}
                      y1={staffTop}
                      y2={staffBottom}
                      stroke={palette.ink}
                      strokeWidth="1.2"
                    />
                    <line
                      x1={ml.barEndX - 1.5}
                      x2={ml.barEndX - 1.5}
                      y1={staffTop}
                      y2={staffBottom}
                      stroke={palette.ink}
                      strokeWidth="3.2"
                    />
                  </>
                )}
                {showTab && (
                  <>
                    <line
                      x1={ml.barEndX - 5}
                      x2={ml.barEndX - 5}
                      y1={tabTop}
                      y2={tabBottom}
                      stroke={palette.ink}
                      strokeWidth="1.2"
                    />
                    <line
                      x1={ml.barEndX - 1.5}
                      x2={ml.barEndX - 1.5}
                      y1={tabTop}
                      y2={tabBottom}
                      stroke={palette.ink}
                      strokeWidth="3.2"
                    />
                  </>
                )}
              </g>
            )}
          </g>
        );
      })}

      {/* Treble-8vb Standard Notation Layer */}
      {showStaff && (
        <g transform={`translate(0, ${sys.topShift})`}>
          {sys.ties.map((tie) => (
            <path
              key={tie.id}
              d={buildTiePath(tie.x1, tie.y1, tie.x2, tie.y2, tie.dir, 3.5, 10)}
              fill="none"
              stroke={palette.slurStroke}
              strokeWidth="1.35"
              strokeLinecap="round"
            />
          ))}

          {sys.beams.map((beam) => (
            <g key={beam.key}>
              <line
                x1={beam.primary.x1}
                y1={beam.primary.y1}
                x2={beam.primary.x2}
                y2={beam.primary.y2}
                stroke={palette.ink}
                strokeWidth="3.6"
                strokeLinecap="butt"
              />
              {beam.secondary.map((sec, sIdx) => (
                <line
                  key={sIdx}
                  x1={sec.x1}
                  y1={sec.y1}
                  x2={sec.x2}
                  y2={sec.y2}
                  stroke={palette.ink}
                  strokeWidth="2.8"
                  strokeLinecap="butt"
                />
              ))}
            </g>
          ))}

          {sys.chords.map((chord) => {
            const isChordActive =
              isCurrentSystem && chord.segments.some((s) => activeNoteIds.has(s.note.id));
            const strokeColor = isChordActive ? palette.activeInk : palette.ink;
            const isBeamed = sys.beamedKeys.has(chord.key);

            return (
              <g key={`st-${chord.key}`}>
                {chord.hasStem && (
                  <line
                    x1={chord.stemX}
                    x2={chord.stemX}
                    y1={chord.stemBaseY}
                    y2={chord.stemTipY}
                    stroke={strokeColor}
                    strokeWidth={isChordActive ? 1.85 : 1.3}
                  />
                )}
                {!isBeamed && chord.flags >= 1 && (
                  <path
                    d={buildStemFlagPath(chord.stemX, chord.stemTipY, chord.stemDir, 1)}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="1.85"
                    strokeLinecap="round"
                  />
                )}
                {!isBeamed && chord.flags >= 2 && (
                  <path
                    d={buildStemFlagPath(chord.stemX, chord.stemTipY, chord.stemDir, 2)}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="1.75"
                    strokeLinecap="round"
                  />
                )}
                {chord.segments.map((seg) => {
                  const segActive = isCurrentSystem && activeNoteIds.has(seg.note.id);
                  const nx = chord.x + seg.headOffsetX;
                  const ny = seg.baseY;
                  const ledgers = computeLedgerLines(seg.diatonicStep, 'treble');

                  return (
                    <g
                      key={seg.segId}
                      filter={segActive ? `url(#gtr-glow-${sys.systemIndex})` : undefined}
                    >
                      {ledgers.map((ls) => {
                        const ly = stepToBaseY(ls);
                        return (
                          <line
                            key={ls}
                            x1={nx - 9.2}
                            x2={nx + 9.2}
                            y1={ly}
                            y2={ly}
                            stroke={palette.barLine}
                            strokeWidth="1.15"
                          />
                        );
                      })}
                      {segActive && (
                        <ellipse
                          cx={nx}
                          cy={ny}
                          rx={8.4}
                          ry={6.1}
                          transform={`rotate(-18 ${nx} ${ny})`}
                          fill={palette.activeHalo}
                          opacity="0.34"
                        />
                      )}
                      {seg.accidentalSymbol && (
                        <text
                          x={nx + seg.accidentalOffsetX}
                          y={ny + 4.6}
                          fontSize="14"
                          fontWeight="700"
                          fill={segActive ? palette.activeInk : palette.ink}
                          textAnchor="middle"
                        >
                          {seg.accidentalSymbol}
                        </text>
                      )}
                      <ellipse
                        cx={nx}
                        cy={ny}
                        rx={5.3}
                        ry={3.9}
                        transform={`rotate(-18 ${nx} ${ny})`}
                        fill={
                          chord.isHollow
                            ? palette.hollowFill
                            : segActive
                              ? palette.activeInk
                              : palette.ink
                        }
                        stroke={segActive ? palette.activeInk : palette.ink}
                        strokeWidth={chord.isHollow ? 1.8 : 1}
                      />
                      {chord.hasDot && (
                        <circle
                          cx={nx + 9.2}
                          cy={seg.diatonicStep % 2 === 0 ? ny - 2.6 : ny}
                          r="1.8"
                          fill={segActive ? palette.activeInk : palette.ink}
                        />
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}
        </g>
      )}

      {/* 6-Line Guitar TAB Layer: Fret Numbers, Barre Brackets, Strum Arrows & p/i/m/a */}
      {showTab && (
        <g>
          {sys.chords.map((chord) => {
            if (chord.isContinuation) return null;
            const isChordActive =
              isCurrentSystem && chord.segments.some((s) => activeNoteIds.has(s.note.id));
            const barreFret = chord.barreFret;
            const roman = barreFret ? (ROMAN_FRETS[barreFret] ?? String(barreFret)) : '';

            return (
              <g key={`tb-${chord.key}`}>
                {/* Barre Bracket (C II / C V) above the TAB staff */}
                {chord.showBarreBadge &&
                  chord.barreMinString !== undefined &&
                  chord.barreMaxString !== undefined && (
                    <g>
                      <rect
                        x={chord.x - 13}
                        y={tabTop - 17}
                        width={26}
                        height={12.5}
                        rx="4"
                        fill={palette.barreBg}
                        stroke={palette.barreBorder}
                        strokeWidth="0.9"
                      />
                      <text
                        x={chord.x}
                        y={tabTop - 7.8}
                        fontSize="8.4"
                        fontWeight="700"
                        fontFamily="var(--font-serif, Georgia, serif)"
                        fill={palette.barreInk}
                        textAnchor="middle"
                      >
                        C {roman}
                      </text>
                      <line
                        x1={chord.x - 8}
                        x2={chord.x - 8}
                        y1={tabTop + (5 - chord.barreMaxString) * TAB_LINE_GAP - 3}
                        y2={tabTop + (5 - chord.barreMinString) * TAB_LINE_GAP + 3}
                        stroke={palette.barreBorder}
                        strokeWidth="2.1"
                        strokeLinecap="round"
                      />
                    </g>
                  )}

                {/* Strum Arrow beside multi-string chords */}
                {chord.strumDirection && chord.segments.length >= 3 && (
                  (() => {
                    const topRow = Math.min(...chord.segments.map((s) => 5 - s.stringIndex));
                    const botRow = Math.max(...chord.segments.map((s) => 5 - s.stringIndex));
                    const ax = chord.x - 11.5;
                    const y1 = tabTop + topRow * TAB_LINE_GAP - 1;
                    const y2 = tabTop + botRow * TAB_LINE_GAP + 1;
                    const tipY = chord.strumDirection === 'down' ? y2 + 2 : y1 - 2;
                    const arrowDir = chord.strumDirection === 'down' ? -1 : 1;
                    return (
                      <g stroke={isChordActive ? palette.activeInk : palette.barreInk} strokeWidth="1.25">
                        <line x1={ax} x2={ax} y1={y1} y2={y2} />
                        <path
                          d={`M ${ax - 2.6} ${tipY + arrowDir * 3.8} L ${ax} ${tipY} L ${ax + 2.6} ${tipY + arrowDir * 3.8}`}
                          fill="none"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </g>
                    );
                  })()
                )}

                {/* Fret numbers per string with crisp background cutouts */}
                {chord.segments.map((seg) => {
                  const row = 5 - seg.stringIndex;
                  const ty = tabTop + row * TAB_LINE_GAP;
                  const segActive = isCurrentSystem && activeNoteIds.has(seg.note.id);
                  const sc = palette.strings[seg.stringIndex];
                  const isTwoDigit = seg.fret >= 10;
                  const boxW = isTwoDigit ? 14.5 : 11;

                  return (
                    <g key={`tf-${seg.segId}`}>
                      <rect
                        x={chord.x - boxW * 0.5}
                        y={ty - 5.2}
                        width={boxW}
                        height={10.4}
                        rx="2.6"
                        fill={segActive ? palette.activeInk : palette.tabCutoutBg}
                        stroke={segActive ? palette.activeInk : sc.border}
                        strokeWidth={segActive ? 1.05 : 0.72}
                      />
                      <text
                        x={chord.x}
                        y={ty + 3.2}
                        fontSize="9.4"
                        fontWeight="700"
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        fill={segActive ? '#0b0e16' : sc.text}
                        textAnchor="middle"
                      >
                        {seg.fret}
                      </text>
                      {showFingerMarkers &&
                        seg.finger > 0 &&
                        chord.segments.length === 1 && (
                          <text
                            x={chord.x + boxW * 0.5 + 4.5}
                            y={ty + 3.1}
                            fontSize="7.4"
                            fontWeight="600"
                            fill={palette.fingerInk}
                            textAnchor="start"
                          >
                            {seg.finger}
                          </text>
                        )}
                    </g>
                  );
                })}

                {/* Right-hand p/i/m/a or strum indicator below the TAB staff */}
                {showRightHandMarks && chord.showRhMark && (
                  <text
                    x={chord.x}
                    y={tabBottom + 13}
                    fontSize={chord.strumDirection ? '10.8' : '9.2'}
                    fontWeight="700"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    fill={
                      isChordActive
                        ? palette.activeInk
                        : chord.strumDirection
                          ? palette.barreInk
                          : palette.rhInk
                    }
                    textAnchor="middle"
                  >
                    {chord.rhMarkLabel}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      )}

      {/* Dynamic Markings */}
      {sys.dynamics.map((d, dIdx) => {
        const isCurrentDyn =
          isCurrentSystem && activeBeat >= d.beat - 1e-6 && activeBeat < d.nextBeat - 1e-6;
        return (
          <text
            key={`dyn-${d.beat}-${dIdx}`}
            x={d.x}
            y={d.y}
            fontFamily="var(--font-serif, Georgia, serif)"
            fontStyle="italic"
            fontWeight="700"
            fontSize={isCurrentDyn ? '14.5' : '12.8'}
            fill={isCurrentDyn ? palette.dynamicActiveInk : palette.dynamicInk}
            textAnchor="middle"
          >
            <title>{dynamicToLabel(d.marking, lang)}</title>
            {d.marking}
          </text>
        );
      })}

      {/* Live Synchronized Playhead Cursor across Staff & TAB */}
      {playheadX !== null && (
        <g pointerEvents="none">
          <line
            x1={playheadX}
            x2={playheadX}
            y1={Math.max(4, bandTop - 16)}
            y2={Math.min(sys.svgHeight - 4, bandBottom + 16)}
            stroke={palette.playheadColor}
            strokeWidth="2.3"
            strokeLinecap="round"
            opacity="0.92"
          />
          <circle
            cx={playheadX}
            cy={Math.max(6, bandTop - 16)}
            r="4.0"
            fill={palette.playheadColor}
            stroke={palette.hollowFill}
            strokeWidth="1.3"
          />
        </g>
      )}
    </svg>
  );
});

const GuitarSheetMusicViewInner: React.FC<GuitarSheetMusicViewProps> = ({
  song,
  plans,
  snapshot,
  settings,
  theme,
  language,
  onSeekBeat,
  onChangeSheetMode,
}) => {
  const prefs = useAppPreferences();
  const activeTheme = theme ?? prefs.theme;
  const lang = language ?? prefs.lang;
  const palette = activeTheme === 'light' ? LIGHT_PALETTE : DARK_PALETTE;

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const systemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const lastManualScrollRef = useRef<number>(0);
  const [containerWidth, setContainerWidth] = useState<number>(1020);
  const [scrollWindow, setScrollWindow] = useState<{ bucket: number; vpHeight: number }>({
    bucket: 0,
    vpHeight: 820,
  });

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 120) {
        setContainerWidth((prev) => (Math.abs(prev - w) >= 6 ? w : prev));
      }
      if (h > 60) {
        setScrollWindow((prev) =>
          Math.abs(prev.vpHeight - h) >= 24 ? { ...prev, vpHeight: h } : prev,
        );
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const bucket = Math.floor(Math.max(0, el.scrollTop) / SCROLL_BUCKET_PX);
    const vpHeight = el.clientHeight || 820;
    setScrollWindow((prev) =>
      prev.bucket !== bucket || Math.abs(prev.vpHeight - vpHeight) >= 32
        ? { bucket, vpHeight }
        : prev,
    );
  }, []);

  const planByNoteId = useMemo(() => {
    const map = new Map<string, GuitarNotePlan>();
    for (const p of plans) map.set(p.noteId, p);
    return map;
  }, [plans]);

  const systems = useMemo(
    () => engraveGuitarSystems(song, planByNoteId, settings, containerWidth),
    [
      song,
      planByNoteId,
      containerWidth,
      settings.sheetMode,
      settings.showFingerMarkers,
      settings.showFretGuide,
      settings.showRightHandMarks,
      settings.showDynamics,
    ],
  );

  const systemGeometry = useMemo(() => {
    const drawWidth = Math.max(280, containerWidth - 28);
    const tops: number[] = [];
    const heights: number[] = [];
    let y = 10;
    for (const sys of systems) {
      const h = Math.max(90, (drawWidth / Math.max(1, sys.logicalWidth)) * sys.svgHeight);
      tops.push(y);
      heights.push(h);
      y += h + 8;
    }
    return { tops, heights };
  }, [systems, containerWidth]);

  const clampedBeat = Math.max(0, Math.min(song.totalBeats, snapshot.currentBeat));

  const activeSystemIndex = useMemo(() => {
    for (let i = 0; i < systems.length; i++) {
      if (clampedBeat < systems[i].endBeat - 1e-6 || i === systems.length - 1) {
        return i;
      }
    }
    return 0;
  }, [systems, clampedBeat]);

  const activeNoteIdsKey = useMemo(() => {
    if (snapshot.activeNotes.length === 0) return '';
    return snapshot.activeNotes
      .map((n) => n.id)
      .sort()
      .join(',');
  }, [snapshot.activeNotes]);

  useEffect(() => {
    const vp = scrollRef.current;
    if (!vp) return;
    if (Date.now() - lastManualScrollRef.current < 1800) return;

    const rowEl = systemRefs.current[activeSystemIndex];
    let rowTopInVp = systemGeometry.tops[activeSystemIndex] ?? 0;
    let rowH = systemGeometry.heights[activeSystemIndex] ?? 180;
    if (rowEl) {
      const vpRect = vp.getBoundingClientRect();
      const rowRect = rowEl.getBoundingClientRect();
      rowTopInVp = rowRect.top - vpRect.top + vp.scrollTop;
      rowH = rowRect.height;
    }
    const targetTop = Math.max(0, rowTopInVp - Math.max(16, (vp.clientHeight - rowH) * 0.34));
    if (Math.abs(vp.scrollTop - targetTop) > 18) {
      vp.scrollTo({
        top: targetTop,
        behavior: snapshot.isPlaying ? 'smooth' : 'auto',
      });
    }
  }, [activeSystemIndex, snapshot.isPlaying, song.id, systemGeometry]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
      setScrollWindow((prev) => ({ ...prev, bucket: 0 }));
    }
  }, [song.id]);

  const handleSystemClick = useCallback(
    (e: React.MouseEvent<SVGSVGElement>, sys: EngravedGuitarSystem) => {
      if (!onSeekBeat) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0) return;
      const svgX = ((e.clientX - rect.left) / rect.width) * sys.logicalWidth;
      const beat = sys.xToBeat(svgX);
      onSeekBeat(Math.max(0, Math.min(song.totalBeats, beat)));
    },
    [onSeekBeat, song.totalBeats],
  );

  const sharpsCount = song.keySignature.sharps;
  const sigSymbol: '♯' | '♭' = sharpsCount >= 0 ? ACCIDENTAL_GLYPHS.sharp : ACCIDENTAL_GLYPHS.flat;
  const sigCount = Math.abs(sharpsCount);
  const trebleSigSteps = sharpsCount >= 0 ? TREBLE_SHARP_STEPS : TREBLE_FLAT_STEPS;

  const seekHint =
    lang === 'en' ? 'Click any measure to seek' : '点击任意小节即可跳转播放';

  const modeChoices: { value: GuitarSheetMode; label: string }[] =
    lang === 'en'
      ? [
          { value: 'both', label: 'Staff + TAB' },
          { value: 'tab', label: 'TAB' },
          { value: 'staff', label: 'Staff' },
        ]
      : [
          { value: 'both', label: '双谱' },
          { value: 'tab', label: '六线谱' },
          { value: 'staff', label: '五线谱' },
        ];

  const shouldVirtualize = systems.length > VIRTUALIZE_MIN_SYSTEMS;
  const winMinY = scrollWindow.bucket * SCROLL_BUCKET_PX - WINDOW_OVERSCAN_PX;
  const winMaxY =
    scrollWindow.bucket * SCROLL_BUCKET_PX + scrollWindow.vpHeight + WINDOW_OVERSCAN_PX;

  return (
    <div
      className="guitar-sheet-card"
      data-theme={activeTheme}
      style={{
        background: palette.cardBg,
        borderColor: palette.cardBorder,
        boxShadow: palette.cardShadow,
        color: palette.titleInk,
      }}
    >
      {/* Top Engraving Metadata, Display Mode Switcher & String Color Legend */}
      <div
        className="guitar-sheet-toolbar"
        style={{
          background: palette.toolbarBg,
          borderBottomColor: palette.toolbarBorder,
          color: palette.mutedInk,
        }}
      >
        <div className="guitar-sheet-meta">
          <span className="guitar-sheet-title" style={{ color: palette.titleInk }}>
            {lang === 'en' ? song.titleEn || song.titleZh : song.titleZh} ·{' '}
            {formatKeySignature(song.keySignature, lang)} · {song.timeSignature.numerator}/
            {song.timeSignature.denominator} · {song.bpm} BPM ·{' '}
            {formatTempoMarking(song.tempoMarking, lang)}
          </span>
          <span className="guitar-sheet-hint">{seekHint}</span>
        </div>

        <div className="guitar-sheet-controls">
          {onChangeSheetMode && (
            <div
              className="guitar-sheet-mode-pills"
              role="group"
              aria-label={lang === 'en' ? 'Sheet display mode' : '谱面显示模式'}
            >
              {modeChoices.map((choice) => (
                <button
                  key={choice.value}
                  type="button"
                  className={`guitar-sheet-mode-btn ${settings.sheetMode === choice.value ? 'active' : ''}`}
                  aria-pressed={settings.sheetMode === choice.value}
                  onClick={() => onChangeSheetMode(choice.value)}
                >
                  {choice.label}
                </button>
              ))}
            </div>
          )}

          <div className="guitar-sheet-legend">
            {([5, 4, 3, 2, 1, 0] as GuitarStringIndex[]).map((strIdx) => {
              const sc = palette.strings[strIdx];
              return (
                <span
                  key={strIdx}
                  className="guitar-sheet-str-pill"
                  style={{
                    color: sc.text,
                    background: sc.bg,
                    borderColor: sc.border,
                  }}
                >
                  {TAB_STRING_SHORT[strIdx]}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Scrollable Multi-System Treble-8vb + TAB Container */}
      <div
        ref={scrollRef}
        className="guitar-sheet-scroll"
        tabIndex={0}
        role="region"
        aria-label={
          lang === 'en'
            ? `${song.titleEn} guitar treble-8vb staff and TAB sheet music`
            : `${song.titleZh} 吉他高音谱表（低八度记谱）与六线谱`
        }
        onScroll={handleScroll}
        onWheel={() => {
          lastManualScrollRef.current = Date.now();
        }}
        onTouchMove={() => {
          lastManualScrollRef.current = Date.now();
        }}
        onKeyDown={(e) => {
          if (!onSeekBeat) return;
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            onSeekBeat(Math.min(song.totalBeats, clampedBeat + 1));
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            onSeekBeat(Math.max(0, clampedBeat - 1));
          }
        }}
        style={{ background: palette.pageBg }}
      >
        {systems.map((sys, idx) => {
          const isCurrentSystem = sys.systemIndex === activeSystemIndex;
          const sysTop = systemGeometry.tops[idx] ?? 0;
          const sysHeight = systemGeometry.heights[idx] ?? 180;
          const isMounted =
            !shouldVirtualize ||
            Math.abs(idx - activeSystemIndex) <= 2 ||
            (sysTop + sysHeight >= winMinY && sysTop <= winMaxY);

          return (
            <div
              key={sys.systemIndex}
              ref={(el) => {
                systemRefs.current[sys.systemIndex] = el;
              }}
              className="guitar-sheet-system"
              style={{
                minHeight: isMounted ? undefined : `${Math.round(sysHeight)}px`,
              }}
              onClick={
                !isMounted && onSeekBeat
                  ? () => onSeekBeat(Math.max(0, Math.min(song.totalBeats, sys.startBeat)))
                  : undefined
              }
            >
              {isMounted && (
                <GuitarSystemSvg
                  sys={sys}
                  sheetMode={settings.sheetMode}
                  isCurrentSystem={isCurrentSystem}
                  activeBeat={isCurrentSystem ? clampedBeat : -1}
                  playheadX={isCurrentSystem ? sys.beatToX(clampedBeat) : null}
                  activeNoteIdsKey={isCurrentSystem ? activeNoteIdsKey : ''}
                  palette={palette}
                  sigCount={sigCount}
                  sigSymbol={sigSymbol}
                  trebleSigSteps={trebleSigSteps}
                  showFingerMarkers={settings.showFingerMarkers}
                  showRightHandMarks={settings.showRightHandMarks}
                  lang={lang}
                  canSeek={Boolean(onSeekBeat)}
                  onSystemClick={handleSystemClick}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const GuitarSheetMusicView = React.memo(GuitarSheetMusicViewInner);
export default GuitarSheetMusicView;
