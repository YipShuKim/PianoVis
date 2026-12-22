import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  NoteEvent,
  PlaybackSnapshot,
  TimeSignature,
  TimeSignatureChange,
} from '../types/piano';
import type {
  BowDirection,
  ViolinFinger,
  ViolinNotePlan,
  ViolinSongDefinition,
  ViolinStringName,
  ViolinVisualizerSettings,
} from '../types/violin';
import { useAppPreferences } from '../i18n';
import {
  dynamicToLabel,
  formatKeySignature,
  formatTempoMarking,
  getBeatsPerMeasure,
  midiToStaffPosition,
} from '../utils/musicTheory';

export interface ViolinSheetMusicViewProps {
  song: ViolinSongDefinition;
  plans: ViolinNotePlan[];
  snapshot: PlaybackSnapshot;
  settings: ViolinVisualizerSettings;
  theme?: 'dark' | 'light';
  language?: 'zh' | 'en';
  onSeekBeat?: (beat: number) => void;
}

const STEP = 5; // 5px per diatonic step -> 10px between adjacent treble staff lines
const BASE_STAFF_TOP_Y = 58; // F5 (diatonicStep = 10)
const STEM_LEN = 26;

// Standard treble-clef key signature diatonic steps (C4 = 0)
const TREBLE_SHARP_STEPS = [10, 7, 11, 8, 5, 9, 6] as const; // F5 C5 G5 D5 A4 E5 B4
const TREBLE_FLAT_STEPS = [6, 9, 5, 8, 4, 7, 3] as const; // B4 E5 A4 D5 G4 C5 F4

const ROMAN_POSITIONS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'] as const;

const OPEN_STRING_MIDIS: readonly [number, ViolinStringName][] = [
  [76, 'E'],
  [69, 'A'],
  [62, 'D'],
  [55, 'G'],
];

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
  barLine: string;
  ink: string;
  hollowFill: string;
  activeInk: string;
  activeHalo: string;
  activeMeasureFill: string;
  measureNum: string;
  measureNumActive: string;
  slurStroke: string;
  bowInk: string;
  fingerInk: string;
  positionInk: string;
  positionBg: string;
  positionBorder: string;
  dynamicInk: string;
  dynamicActiveInk: string;
  playheadColor: string;
  playheadGlow: string;
  strings: Record<ViolinStringName, { text: string; bg: string; border: string }>;
}

const DARK_PALETTE: ThemePalette = {
  cardBg: 'linear-gradient(180deg, #0d1320 0%, #090e18 100%)',
  cardBorder: 'rgba(212, 175, 55, 0.30)',
  cardShadow: '0 16px 40px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
  toolbarBg: 'rgba(17, 25, 40, 0.88)',
  toolbarBorder: 'rgba(212, 175, 55, 0.18)',
  titleInk: '#f4efe4',
  mutedInk: '#9aa7bd',
  pageBg: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(212, 175, 55, 0.06), transparent 70%)',
  staffLine: 'rgba(226, 216, 196, 0.38)',
  barLine: 'rgba(232, 223, 204, 0.56)',
  ink: '#f1ece1',
  hollowFill: '#0c121e',
  activeInk: '#fbbf24',
  activeHalo: '#f59e0b',
  activeMeasureFill: 'rgba(245, 158, 11, 0.065)',
  measureNum: '#8b97ad',
  measureNumActive: '#fbbf24',
  slurStroke: 'rgba(241, 236, 225, 0.78)',
  bowInk: '#e5dec9',
  fingerInk: '#cbd5e1',
  positionInk: '#fde68a',
  positionBg: 'rgba(245, 158, 11, 0.14)',
  positionBorder: 'rgba(245, 158, 11, 0.36)',
  dynamicInk: '#e2d6bc',
  dynamicActiveInk: '#fbbf24',
  playheadColor: '#fbbf24',
  playheadGlow: 'rgba(251, 191, 36, 0.55)',
  strings: {
    G: { text: '#fcd34d', bg: 'rgba(245, 158, 11, 0.18)', border: 'rgba(251, 191, 36, 0.44)' },
    D: { text: '#6ee7b7', bg: 'rgba(16, 185, 129, 0.18)', border: 'rgba(52, 211, 153, 0.44)' },
    A: { text: '#7dd3fc', bg: 'rgba(56, 189, 248, 0.18)', border: 'rgba(56, 189, 248, 0.44)' },
    E: { text: '#d8b4fe', bg: 'rgba(192, 132, 252, 0.18)', border: 'rgba(192, 132, 252, 0.44)' },
  },
};

const LIGHT_PALETTE: ThemePalette = {
  cardBg: 'linear-gradient(180deg, #fdfbf6 0%, #f5efe2 100%)',
  cardBorder: 'rgba(180, 125, 18, 0.34)',
  cardShadow: '0 12px 32px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.92)',
  toolbarBg: 'rgba(238, 230, 213, 0.78)',
  toolbarBorder: 'rgba(28, 29, 34, 0.10)',
  titleInk: '#231f18',
  mutedInk: '#6b6355',
  pageBg: 'radial-gradient(ellipse 80% 70% at 50% 0%, rgba(255, 255, 255, 0.65), transparent 72%)',
  staffLine: 'rgba(59, 56, 50, 0.56)',
  barLine: 'rgba(43, 40, 35, 0.68)',
  ink: '#1c1d22',
  hollowFill: '#fbf8f1',
  activeInk: '#d97706',
  activeHalo: '#f59e0b',
  activeMeasureFill: 'rgba(217, 119, 6, 0.065)',
  measureNum: '#786f5e',
  measureNumActive: '#b45309',
  slurStroke: 'rgba(28, 29, 34, 0.78)',
  bowInk: '#2b2823',
  fingerInk: '#453f36',
  positionInk: '#854d0e',
  positionBg: 'rgba(245, 158, 11, 0.14)',
  positionBorder: 'rgba(180, 125, 18, 0.38)',
  dynamicInk: '#2f2d28',
  dynamicActiveInk: '#b45309',
  playheadColor: '#d97706',
  playheadGlow: 'rgba(217, 119, 6, 0.45)',
  strings: {
    G: { text: '#b45309', bg: 'rgba(217, 119, 6, 0.12)', border: 'rgba(217, 119, 6, 0.36)' },
    D: { text: '#047857', bg: 'rgba(5, 150, 105, 0.11)', border: 'rgba(5, 150, 105, 0.34)' },
    A: { text: '#0369a1', bg: 'rgba(2, 132, 199, 0.11)', border: 'rgba(2, 132, 199, 0.34)' },
    E: { text: '#7e22ce', bg: 'rgba(147, 51, 234, 0.11)', border: 'rgba(147, 51, 234, 0.34)' },
  },
};

function stepToBaseY(diatonicStep: number): number {
  return BASE_STAFF_TOP_Y + (10 - diatonicStep) * STEP;
}

function getTrebleLedgerSteps(diatonicStep: number): number[] {
  const lines: number[] = [];
  if (diatonicStep <= 0) {
    for (let s = 0; s >= diatonicStep; s -= 2) lines.push(s);
  } else if (diatonicStep >= 12) {
    for (let s = 12; s <= diatonicStep; s += 2) lines.push(s);
  }
  return lines;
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

function inferFallbackStringAndFinger(note: NoteEvent): {
  stringName: ViolinStringName;
  finger: ViolinFinger;
  position: number;
  bowDirection: BowDirection;
} {
  for (const [openMidi, sName] of OPEN_STRING_MIDIS) {
    if (note.midi >= openMidi) {
      const semi = note.midi - openMidi;
      if (semi === 0) {
        return { stringName: sName, finger: 0, position: 1, bowDirection: 'down' };
      }
      const pos = semi <= 7 ? 1 : Math.min(7, Math.ceil((semi - 4) / 2));
      const f = Math.max(1, Math.min(4, note.finger)) as ViolinFinger;
      return { stringName: sName, finger: f, position: pos, bowDirection: 'down' };
    }
  }
  return { stringName: 'G', finger: 0, position: 1, bowDirection: 'down' };
}

export interface ViolinMeasureSpec {
  measureIndex: number;
  measureNumber: number;
  isPickup?: boolean;
  beat: number;
  endBeat: number;
  timeSignature: TimeSignature;
  timeSignatureChange?: TimeSignature;
}

function sameTs(a: TimeSignature, b: TimeSignature): boolean {
  return a.numerator === b.numerator && a.denominator === b.denominator;
}

export function buildViolinMeasures(
  baseTs: TimeSignature,
  changes: TimeSignatureChange[] | undefined,
  pickupBeats: number | undefined,
  totalBeats: number,
): ViolinMeasureSpec[] {
  let startTs = baseTs;
  const inline: TimeSignatureChange[] = [];
  if (changes && changes.length > 0) {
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
    let cur = baseTs;
    for (const ch of sorted) {
      const next: TimeSignature = { numerator: ch.numerator, denominator: ch.denominator };
      if (ch.beat <= 1e-6) {
        startTs = next;
        cur = next;
        continue;
      }
      if (inline.length > 0 && Math.abs(inline[inline.length - 1].beat - ch.beat) <= 1e-6) {
        inline[inline.length - 1] = { beat: ch.beat, ...next };
        cur = next;
        continue;
      }
      if (sameTs(cur, next)) continue;
      inline.push({ beat: ch.beat, ...next });
      cur = next;
    }
  }

  const measures: ViolinMeasureSpec[] = [];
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

interface SplitViolinSegment {
  segId: string;
  note: NoteEvent;
  plan?: ViolinNotePlan;
  startBeat: number;
  durationBeats: number;
  measureIndex: number;
  isContinuation: boolean;
  tieToNext: boolean;
  tieFromPrev: boolean;
  tieToSegId?: string;
  diatonicStep: number;
  accidentalSymbol: '♯' | '♭' | '♮' | null;
  baseY: number;
}

export interface ViolinChordItem {
  key: string;
  measureIndex: number;
  startBeat: number;
  durationBeats: number;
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
  maxLeftAccReach: number;
  segments: (SplitViolinSegment & { headOffsetX: number; accidentalOffsetX: number })[];
  primaryPlan: {
    stringName: ViolinStringName;
    finger: ViolinFinger;
    position: number;
    bowDirection: BowDirection;
    slurGroupId?: number;
  };
  fingerLines: string[];
  fingerLineGap: number;
  fingerHalfWidth: number;
  fingerTopY: number;
  stringLabel: string;
  stringPillWidth: number;
  showBowMark: boolean;
  showFinger: boolean;
  showStringBadge: boolean;
  showPositionBadge: boolean;
  bowY: number;
  fingerY: number;
  positionY: number;
  stringY: number;
}

interface ViolinBeamSpan {
  key: string;
  stemDir: 1 | -1;
  primary: { x1: number; y1: number; x2: number; y2: number };
  secondary: { x1: number; y1: number; x2: number; y2: number }[];
}

export interface ViolinSlurArc {
  id: string;
  above: boolean;
  x1: number;
  y1: number;
  cx1: number;
  cy1: number;
  cx2: number;
  cy2: number;
  x2: number;
  y2: number;
}

export function evalSlurBezierY(sl: ViolinSlurArc, x: number): number {
  const span = Math.max(1, sl.x2 - sl.x1);
  const t = Math.max(0, Math.min(1, (x - sl.x1) / span));
  const mt = 1 - t;
  return (
    mt * mt * mt * sl.y1 +
    3 * mt * mt * t * sl.cy1 +
    3 * mt * t * t * sl.cy2 +
    t * t * t * sl.y2
  );
}

interface ViolinTieArc {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  dir: 1 | -1;
}

export interface SystemMeasureLayout {
  spec: ViolinMeasureSpec;
  barStartX: number;
  barEndX: number;
  noteStartX: number;
  noteEndX: number;
  numX: number;
  numAnchor: 'start' | 'middle';
  numBaseY: number;
  sigX?: number;
}

export interface EngravedViolinSystem {
  systemIndex: number;
  logicalWidth: number;
  svgHeight: number;
  topShift: number;
  headerEndX: number;
  startBeat: number;
  endBeat: number;
  isFinalSystem: boolean;
  measures: SystemMeasureLayout[];
  chords: ViolinChordItem[];
  beamedKeys: Set<string>;
  beams: ViolinBeamSpan[];
  ties: ViolinTieArc[];
  slurs: ViolinSlurArc[];
  dynamics: { beat: number; x: number; marking: SongDynamicMarking; nextBeat: number; y: number }[];
  beatToX: (beat: number) => number;
  xToBeat: (x: number) => number;
}

type SongDynamicMarking = ViolinSongDefinition['dynamics'][number]['marking'];

const TrebleClefGlyph: React.FC<{ x: number; topY: number; color: string }> = ({
  x,
  topY,
  color,
}) => (
  <g transform={`translate(${x}, ${topY - 7}) scale(0.90)`} fill="none">
    <path
      d="M21 56 C13 56 8 49 9 41 C10 32 19 25 27 25 C34 25 38 30 38 36 C38 43 32 48 25 48 C19 48 16 44 16 39 C16 35 19 32 23 32 C26 32 28 34 28 37"
      stroke={color}
      strokeWidth="3.0"
      strokeLinecap="round"
    />
    <path
      d="M25 63 C25 63 23 14 23 7 C23 -2 29 -7 33 -5 C37 -2 35 9 25 18 C16 26 9 33 9 43 C9 52 16 58 24 57 C32 56 38 48 38 39"
      stroke={color}
      strokeWidth="2.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M25 57 L25 68 C25 73 21 76 16 75 C12 74 11 70 13 68"
      stroke={color}
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <circle cx="13.5" cy="69" r="3.2" fill={color} />
  </g>
);

const DownBowGlyph: React.FC<{ x: number; y: number; color: string }> = ({ x, y, color }) => (
  <g transform={`translate(${x}, ${y})`} aria-label="Down-bow">
    <rect x="-4.1" y="-4.4" width="8.2" height="2.3" fill={color} rx="0.4" />
    <line x1="-3.5" y1="-3.2" x2="-3.5" y2="3.8" stroke={color} strokeWidth="1.35" />
    <line x1="3.5" y1="-3.2" x2="3.5" y2="3.8" stroke={color} strokeWidth="1.35" />
  </g>
);

const UpBowGlyph: React.FC<{ x: number; y: number; color: string }> = ({ x, y, color }) => (
  <path
    d={`M ${x - 3.6} ${y - 4.2} L ${x} ${y + 3.8} L ${x + 3.6} ${y - 4.2}`}
    fill="none"
    stroke={color}
    strokeWidth="1.45"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-label="Up-bow"
  />
);

export function engraveViolinSystems(
  song: ViolinSongDefinition,
  planByNoteId: ReadonlyMap<string, ViolinNotePlan>,
  settings: Pick<
    ViolinVisualizerSettings,
    | 'showFingerMarkers'
    | 'showBowingMarks'
    | 'showPositionGuide'
    | 'showStringLabels'
    | 'showDynamics'
  >,
  containerWidth: number,
): EngravedViolinSystem[] {
  const measures = buildViolinMeasures(
    song.timeSignature,
    song.timeSignatureChanges,
    song.pickupBeats,
    song.totalBeats,
  );
  const sortedNotes = [...song.notes].sort(
    (a, b) => a.startBeat - b.startBeat || a.midi - b.midi,
  );

  // 1. Split notes across measure boundaries with per-measure accidental tracking
  const segmentsByMeasure: SplitViolinSegment[][] = measures.map(() => []);
  const segById = new Map<string, SplitViolinSegment>();

  for (const note of sortedNotes) {
    const start = note.startBeat;
    const end = note.startBeat + note.durationBeats;
    let cursor = start;
    let partIdx = 0;
    let prevSeg: SplitViolinSegment | null = null;
    const plan = planByNoteId.get(note.id);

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

      const baseStaffPos = midiToStaffPosition(
        note.midi,
        song.keySignature,
        note.accidental,
      );
      const segId = `${note.id}__${partIdx}`;
      const seg: SplitViolinSegment = {
        segId,
        note,
        plan,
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
    const activeStepSymbol = new Map<number, '♯' | '♭' | '♮' | null>();
    const mSegs = segmentsByMeasure[mIdx].sort(
      (a, b) => a.startBeat - b.startBeat || a.diatonicStep - b.diatonicStep,
    );
    for (const seg of mSegs) {
      if (seg.isContinuation) {
        seg.accidentalSymbol = null;
        continue;
      }
      const rawSym = seg.accidentalSymbol;
      const prevState = activeStepSymbol.get(seg.diatonicStep);
      if (prevState === undefined) {
        if (rawSym !== null) {
          activeStepSymbol.set(seg.diatonicStep, rawSym);
        }
      } else if (rawSym === prevState) {
        seg.accidentalSymbol = null;
      } else if (rawSym === null && (prevState === '♯' || prevState === '♭')) {
        const keyDefault = midiToStaffPosition(seg.note.midi, song.keySignature);
        const cancelSym: '♯' | '♭' | '♮' =
          song.keySignature.sharps > 0 && keyDefault.accidentalSymbol === null
            ? thisKeyAlterationGlyph(seg.diatonicStep, song.keySignature.sharps)
            : song.keySignature.sharps < 0 && keyDefault.accidentalSymbol === null
              ? thisKeyAlterationGlyph(seg.diatonicStep, song.keySignature.sharps)
              : '♮';
        seg.accidentalSymbol = cancelSym;
        activeStepSymbol.set(seg.diatonicStep, null);
      } else {
        activeStepSymbol.set(seg.diatonicStep, rawSym);
      }
    }
  }

  // 2. Estimate horizontal weight per measure for responsive system wrapping
  const sigCount = Math.abs(song.keySignature.sharps);
  const firstHeaderW = 90 + sigCount * 11.5;
  const otherHeaderW = 60 + sigCount * 11.5;
  const targetCardWidth = Math.max(320, containerWidth - 28);
  const maxBarsPerRow = containerWidth < 540 ? 2 : containerWidth < 880 ? 3 : 4;

  const measureWeights = measures.map((m, mIdx) => {
    const segs = segmentsByMeasure[mIdx];
    const onsetMap = new Map<number, number>();
    let accCount = 0;
    for (const s of segs) {
      const bk = Math.round(s.startBeat * 100);
      onsetMap.set(bk, (onsetMap.get(bk) ?? 0) + 1);
      if (s.accidentalSymbol !== null) accCount++;
    }
    const multiStopCount = [...onsetMap.values()].filter((c) => c >= 2).length;
    const durBeats = Math.max(0.5, m.endBeat - m.beat);
    const tsExtra = m.timeSignatureChange ? 32 : 0;
    const digitExtra = m.measureNumber >= 100 ? 10 : m.measureNumber >= 10 ? 5 : 0;
    return Math.max(
      durBeats * 46 + 40 + tsExtra + digitExtra + multiStopCount * 8,
      onsetMap.size * 22.5 + accCount * 9.5 + multiStopCount * 9 + 48 + tsExtra + digitExtra,
    );
  });

  const measureGroups: number[][] = [];
  let curGroup: number[] = [];
  let curWeight = 0;

  for (let mIdx = 0; mIdx < measures.length; mIdx++) {
    const isFirstSys = measureGroups.length === 0;
    const headerW = isFirstSys ? firstHeaderW : otherHeaderW;
    const budget = Math.max(200, targetCardWidth - headerW - 18);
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
  if (curGroup.length > 0) {
    measureGroups.push(curGroup);
  }

  // 3. Engrave each wrapped system row
  let runningPosition = -1;
  const outSystems: EngravedViolinSystem[] = [];

  for (let sysIdx = 0; sysIdx < measureGroups.length; sysIdx++) {
    const mIndices = measureGroups[sysIdx];
    const isFirstSystem = sysIdx === 0;
    const isFinalSystem = sysIdx === measureGroups.length - 1;
    const headerEndX = (isFirstSystem ? firstHeaderW : otherHeaderW) + 8;
    const minContentWidth = mIndices.reduce((acc, idx) => acc + measureWeights[idx], 0);
    const logicalWidth = Math.max(targetCardWidth, Math.ceil(headerEndX + minContentWidth + 16));
    const usableWidth = logicalWidth - headerEndX - 14;
    const weightSum = Math.max(1, minContentWidth);

    const sysMeasures: SystemMeasureLayout[] = [];
    const measureLayoutByGlobalIdx = new Map<number, SystemMeasureLayout>();
    let xCursor = headerEndX;

    for (let localIdx = 0; localIdx < mIndices.length; localIdx++) {
      const mIdx = mIndices[localIdx];
      const spec = measures[mIdx];
      const barW = (measureWeights[mIdx] / weightSum) * usableWidth;
      const barStartX = xCursor;
      const barEndX = xCursor + barW;
      const tsExtra = spec.timeSignatureChange ? 28 : 0;
      const segs = segmentsByMeasure[mIdx];
      const firstBeatSegs = segs.filter((s) => Math.abs(s.startBeat - spec.beat) < 0.01);
      const firstBeatAccCount = firstBeatSegs.filter((s) => s.accidentalSymbol !== null).length;
      const firstBeatHasSecond = firstBeatSegs.some((s, idx) =>
        idx > 0 && Math.abs(s.diatonicStep - firstBeatSegs[idx - 1].diatonicStep) === 1,
      );
      const mDigits = spec.measureNumber >= 100 ? 3 : spec.measureNumber >= 10 ? 2 : 1;
      const accPad = firstBeatAccCount > 0 ? 9 + Math.min(2, firstBeatAccCount - 1) * 8.5 : 0;
      const secondPad = firstBeatHasSecond ? 6 : 0;
      const padLeft = 24 + (mDigits - 1) * 5 + tsExtra + accPad + secondPad;
      const padRight = isFinalSystem && mIdx === mIndices[mIndices.length - 1] ? 20 : 14;
      const noteStartX = Math.min(barEndX - 10, barStartX + padLeft);
      const noteEndX = Math.max(noteStartX + 8, barEndX - padRight);

      const layout: SystemMeasureLayout = {
        spec,
        barStartX,
        barEndX,
        noteStartX,
        noteEndX,
        numX: barStartX,
        numAnchor: localIdx === 0 ? 'start' : 'middle',
        numBaseY: BASE_STAFF_TOP_Y - 9,
        sigX: spec.timeSignatureChange ? barStartX + 15 : undefined,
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
          return ml.noteStartX + t * (ml.barEndX - 8 - ml.noteStartX);
        }
      }
      return headerEndX;
    };

    const noteBeatToX = (beat: number, mLayout: SystemMeasureLayout): number => {
      const dur = Math.max(0.01, mLayout.spec.endBeat - mLayout.spec.beat);
      const span = Math.max(12, mLayout.barEndX - 8 - mLayout.noteStartX);
      const t = Math.max(0, Math.min(0.98, (beat - mLayout.spec.beat) / dur));
      return Math.min(mLayout.noteEndX + 4, mLayout.noteStartX + t * span);
    };

    const xToBeat = (x: number): number => {
      if (x <= sysMeasures[0].barStartX) return sysStartBeat;
      for (let i = 0; i < sysMeasures.length; i++) {
        const ml = sysMeasures[i];
        if (x <= ml.barEndX || i === sysMeasures.length - 1) {
          const span = Math.max(1, ml.barEndX - 8 - ml.noteStartX);
          const t = Math.max(0, Math.min(1, (x - ml.noteStartX) / span));
          return ml.spec.beat + t * (ml.spec.endBeat - ml.spec.beat);
        }
      }
      return sysEndBeat;
    };

    // Build chords inside this system
    const chords: ViolinChordItem[] = [];
    for (const mIdx of mIndices) {
      const mLayout = measureLayoutByGlobalIdx.get(mIdx)!;
      const mSegs = segmentsByMeasure[mIdx];
      const byBeat = new Map<number, SplitViolinSegment[]>();
      for (const seg of mSegs) {
        const bk = Math.round(seg.startBeat * 100);
        const list = byBeat.get(bk);
        if (list) list.push(seg);
        else byBeat.set(bk, [seg]);
      }

      const ts = mLayout.spec.timeSignature;
      const beamUnit =
        ts.denominator === 8
          ? ts.numerator % 3 === 0 && ts.numerator >= 6
            ? 1.5
            : getBeatsPerMeasure(ts)
          : 1.0;

      for (const [bk, segs] of [...byBeat.entries()].sort((a, b) => a[0] - b[0])) {
        segs.sort((a, b) => a.diatonicStep - b.diatonicStep);
        const startBeat = segs[0].startBeat;
        const minDur = Math.min(...segs.map((s) => s.durationBeats));
        const { isHollow, hasStem, hasDot, flags } = classifyDuration(minDur);
        const avgStep = segs.reduce((acc, s) => acc + s.diatonicStep, 0) / segs.length;
        const stemDir: 1 | -1 = avgStep >= 6 ? 1 : -1;
        const x = noteBeatToX(startBeat, mLayout);

        const arranged = segs.map((s) => ({
          ...s,
          headOffsetX: 0,
          accidentalOffsetX: -12.5,
        }));
        if (stemDir === -1) {
          // Up-stem on right of main noteheads: displace upper note of 2nd interval to right (+9.6)
          for (let i = 1; i < arranged.length; i++) {
            if (
              Math.abs(arranged[i].diatonicStep - arranged[i - 1].diatonicStep) === 1 &&
              arranged[i - 1].headOffsetX === 0
            ) {
              arranged[i].headOffsetX = 9.6;
            }
          }
        } else {
          // Down-stem on left of main noteheads: walk top-down and displace lower note of 2nd to left (-9.6)
          for (let i = arranged.length - 2; i >= 0; i--) {
            if (
              Math.abs(arranged[i + 1].diatonicStep - arranged[i].diatonicStep) === 1 &&
              arranged[i + 1].headOffsetX === 0
            ) {
              arranged[i].headOffsetX = -9.6;
            }
          }
        }

        // Greedy multi-column 2D vertical interval packing for chord accidentals (top-to-bottom)
        const minHeadX = Math.min(0, ...arranged.map((a) => a.headOffsetX));
        const accColumns: [number, number][][] = [];
        let maxLeftAccReach = minHeadX < 0 ? -minHeadX + 6 : 6;
        for (let i = arranged.length - 1; i >= 0; i--) {
          if (!arranged[i].accidentalSymbol) continue;
          const yCenter = arranged[i].baseY;
          const yTop = yCenter - 7.8;
          const yBot = yCenter + 7.8;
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
          const targetRelChordX = minHeadX - 12.5 - chosenCol * 9.2;
          // Render uses `nx + seg.accidentalOffsetX` where `nx = chord.x + seg.headOffsetX`
          arranged[i].accidentalOffsetX = targetRelChordX - arranged[i].headOffsetX;
          maxLeftAccReach = Math.max(maxLeftAccReach, -targetRelChordX + 5);
        }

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

        // Collect per-voice plans from highest pitch down to lowest pitch for polyphonic chords
        const voicePlansDesc = [...arranged].reverse().map((s) => {
          if (s.plan) {
            return {
              stringName: s.plan.stringName,
              finger: s.plan.finger,
              position: s.plan.position,
              bowDirection: s.plan.bowDirection,
              slurGroupId: s.plan.slurGroupId,
            };
          }
          return inferFallbackStringAndFinger(s.note);
        });
        const primaryPlan = voicePlansDesc[0];

        // Format compact polyphonic finger stack (1..2 lines max so vertical height stays tidy)
        const fingersDesc = voicePlansDesc.map((vp) => String(vp.finger));
        let fingerLines: string[];
        if (fingersDesc.length <= 2) {
          fingerLines = fingersDesc;
        } else if (fingersDesc.length === 3) {
          fingerLines = [`${fingersDesc[0]}/${fingersDesc[1]}`, fingersDesc[2]];
        } else {
          fingerLines = [
            `${fingersDesc[0]}/${fingersDesc[1]}`,
            `${fingersDesc[2]}/${fingersDesc[3]}`,
          ];
        }
        const fingerLineGap = fingerLines.length >= 2 ? 9.4 : 10.0;
        const fingerHalfWidth = fingerLines.some((l) => l.includes('/')) ? 9.5 : 4.2;

        // Format polyphonic string pill label (e.g. "A", "E/A", "E/A/D", "E/A/D/G")
        const distinctStrings: ViolinStringName[] = [];
        for (const vp of voicePlansDesc) {
          if (!distinctStrings.includes(vp.stringName)) {
            distinctStrings.push(vp.stringName);
          }
        }
        const stringLabel = distinctStrings.join('/');
        const stringPillWidth =
          distinctStrings.length <= 1 ? 15 : 10 + stringLabel.length * 4.9;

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
          primaryPlan,
          fingerLines,
          fingerLineGap,
          fingerHalfWidth,
          fingerTopY: BASE_STAFF_TOP_Y - 19,
          stringLabel,
          stringPillWidth,
          showBowMark: false,
          showFinger: false,
          showStringBadge: false,
          showPositionBadge: false,
          bowY: BASE_STAFF_TOP_Y - 16,
          fingerY: BASE_STAFF_TOP_Y - 10,
          positionY: BASE_STAFF_TOP_Y - 28,
          stringY: BASE_STAFF_TOP_Y + 56,
        });
      }
    }

    // Build beams
    const beamBuckets = new Map<string, ViolinChordItem[]>();
    for (const c of chords) {
      if (!c.beamGroupKey) continue;
      const list = beamBuckets.get(c.beamGroupKey);
      if (list) list.push(c);
      else beamBuckets.set(c.beamGroupKey, [c]);
    }

    const beams: ViolinBeamSpan[] = [];
    const beamedKeys = new Set<string>();
    for (const [bKey, group] of beamBuckets.entries()) {
      if (group.length < 2) continue;
      const avgDir = group.reduce((acc, c) => acc + c.stemDir, 0);
      const stemDir: 1 | -1 = avgDir > 0 ? 1 : -1;
      const first = group[0];
      const last = group[group.length - 1];
      const rawTips = group.map((c) => {
        const ys = c.segments.map((s) => s.baseY);
        return stemDir === -1 ? Math.min(...ys) - STEM_LEN : Math.max(...ys) + STEM_LEN;
      });
      const rawSlope =
        (rawTips[rawTips.length - 1] - rawTips[0]) / Math.max(1, last.x - first.x);
      const slope = Math.max(-0.17, Math.min(0.17, rawSlope));

      let baseAtFirst = rawTips[0];
      for (let i = 0; i < group.length; i++) {
        const c = group[i];
        const expected = baseAtFirst + slope * (c.x - first.x);
        const minTip =
          stemDir === -1
            ? Math.min(...c.segments.map((s) => s.baseY)) - 21
            : Math.max(...c.segments.map((s) => s.baseY)) + 21;
        if (stemDir === -1 && expected > minTip) {
          baseAtFirst -= expected - minTip;
        } else if (stemDir === 1 && expected < minTip) {
          baseAtFirst += minTip - expected;
        }
      }

      for (const c of group) {
        c.stemDir = stemDir;
        c.stemX = stemDir === -1 ? c.x + 5.1 : c.x - 5.1;
        const ys = c.segments.map((s) => s.baseY);
        c.stemBaseY = stemDir === -1 ? Math.max(...ys) : Math.min(...ys);
        c.stemTipY = baseAtFirst + slope * (c.x - first.x);
        beamedKeys.add(c.key);
      }

      const secondary: { x1: number; y1: number; x2: number; y2: number }[] = [];
      const secOffset = stemDir === -1 ? 5.2 : -5.2;
      for (let i = 0; i < group.length; i++) {
        if (group[i].flags < 2) continue;
        if (i + 1 < group.length && group[i + 1].flags >= 2) {
          secondary.push({
            x1: group[i].stemX,
            y1: group[i].stemTipY + secOffset,
            x2: group[i + 1].stemX,
            y2: group[i + 1].stemTipY + secOffset,
          });
        } else if (i === 0 || group[i - 1].flags < 2) {
          const dir = i + 1 < group.length ? 1 : -1;
          const x1 = group[i].stemX;
          const x2 = x1 + dir * 9.5;
          secondary.push({
            x1,
            y1: group[i].stemTipY + secOffset,
            x2,
            y2: group[i].stemTipY + secOffset + slope * (x2 - x1),
          });
        }
      }

      beams.push({
        key: bKey,
        stemDir,
        primary: {
          x1: first.stemX,
          y1: first.stemTipY,
          x2: last.stemX,
          y2: last.stemTipY,
        },
        secondary,
      });
    }

    // Build ties (including cross-system incoming/outgoing stubs)
    const ties: ViolinTieArc[] = [];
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
              x2: Math.min(logicalWidth - 10, c.x + 26),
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

    // Helper functions for full notehead + stem ink envelope
    const chordInkTop = (g: ViolinChordItem): number => {
      const topHead = Math.min(...g.segments.map((s) => s.baseY)) - 5.5;
      return g.hasStem && g.stemDir === -1 ? Math.min(topHead, g.stemTipY - 3.5) : topHead;
    };
    const chordInkBot = (g: ViolinChordItem): number => {
      const botHead = Math.max(...g.segments.map((s) => s.baseY)) + 5.5;
      return g.hasStem && g.stemDir === 1 ? Math.max(botHead, g.stemTipY + 3.5) : botHead;
    };

    // Build phrase slurs from consecutive chords sharing plan.slurGroupId,
    // clearing both noteheads AND stems across mixed-stem groups.
    const slurs: ViolinSlurArc[] = [];
    let sIdx = 0;
    while (sIdx < chords.length) {
      const gid = chords[sIdx].primaryPlan.slurGroupId;
      if (gid === undefined || gid === null) {
        sIdx++;
        continue;
      }
      let eIdx = sIdx;
      while (
        eIdx + 1 < chords.length &&
        chords[eIdx + 1].primaryPlan.slurGroupId === gid
      ) {
        eIdx++;
      }
      if (eIdx > sIdx) {
        const group = chords.slice(sIdx, eIdx + 1);
        const first = group[0];
        const last = group[group.length - 1];
        const upStemCount = group.filter((g) => g.hasStem && g.stemDir === -1).length;
        const downStemCount = group.filter((g) => g.hasStem && g.stemDir === 1).length;
        // Prefer arching on the stem-free side; on mixed stems, prefer below when up-stems >= down-stems
        // so upper finger numbers and bow marks remain uncluttered.
        const slurAbove = upStemCount === 0 ? true : downStemCount === 0 ? false : downStemCount > upStemCount;
        const spanX = Math.max(12, last.x - first.x);
        const x1 = first.x + 1;
        const x2 = Math.max(x1 + 8, last.x - 1);

        const minGroupTop = Math.min(...group.map(chordInkTop));
        const maxGroupBot = Math.max(...group.map(chordInkBot));

        let y1 = slurAbove
          ? Math.min(chordInkTop(first) - 5.0, minGroupTop + 14)
          : Math.max(chordInkBot(first) + 5.0, maxGroupBot - 14);
        let y2 = slurAbove
          ? Math.min(chordInkTop(last) - 5.0, minGroupTop + 14)
          : Math.max(chordInkBot(last) + 5.0, maxGroupBot - 14);
        const liftMag = Math.min(19, 9 + spanX * 0.045);
        let ctrlY = slurAbove
          ? Math.min(minGroupTop - 8.5, (y1 + y2) / 2 - liftMag)
          : Math.max(maxGroupBot + 8.5, (y1 + y2) / 2 + liftMag);

        const arc: ViolinSlurArc = {
          id: `slur-${sysIdx}-${gid}-${sIdx}`,
          above: slurAbove,
          x1,
          y1,
          cx1: first.x + spanX * 0.28,
          cy1: ctrlY,
          cx2: first.x + spanX * 0.72,
          cy2: ctrlY,
          x2,
          y2,
        };

        // Enforce strict clearance against every chord in or adjacent to the slur span [x1 - 5 .. x2 + 5]
        const spanObstacles = chords.filter((c) => c.x >= arc.x1 - 5 && c.x <= arc.x2 + 5);
        for (let pass = 0; pass < 3; pass++) {
          for (const g of spanObstacles) {
            const t = Math.max(0, Math.min(1, (g.x - arc.x1) / Math.max(1, arc.x2 - arc.x1)));
            const curY = evalSlurBezierY(arc, g.x);
            if (slurAbove) {
              const targetMaxY = chordInkTop(g) - 4.8;
              if (curY > targetMaxY) {
                const deficit = curY - targetMaxY + 0.4;
                const weightMid = 3 * t * (1 - t);
                if (weightMid >= 0.36) {
                  ctrlY -= deficit / weightMid;
                } else {
                  if (t <= 0.5) {
                    const wLeft = Math.max(0.5, (1 - t) ** 3 + weightMid);
                    const shift = deficit / wLeft;
                    y1 -= shift;
                    ctrlY -= shift;
                  } else {
                    const wRight = Math.max(0.5, t ** 3 + weightMid);
                    const shift = deficit / wRight;
                    y2 -= shift;
                    ctrlY -= shift;
                  }
                }
                arc.y1 = y1;
                arc.y2 = y2;
                arc.cy1 = ctrlY;
                arc.cy2 = ctrlY;
              }
            } else {
              const targetMinY = chordInkBot(g) + 4.8;
              if (curY < targetMinY) {
                const deficit = targetMinY - curY + 0.4;
                const weightMid = 3 * t * (1 - t);
                if (weightMid >= 0.36) {
                  ctrlY += deficit / weightMid;
                } else {
                  if (t <= 0.5) {
                    const wLeft = Math.max(0.5, (1 - t) ** 3 + weightMid);
                    const shift = deficit / wLeft;
                    y1 += shift;
                    ctrlY += shift;
                  } else {
                    const wRight = Math.max(0.5, t ** 3 + weightMid);
                    const shift = deficit / wRight;
                    y2 += shift;
                    ctrlY += shift;
                  }
                }
                arc.y1 = y1;
                arc.y2 = y2;
                arc.cy1 = ctrlY;
                arc.cy2 = ctrlY;
              }
            }
          }
        }

        slurs.push(arc);
      }
      sIdx = eIdx + 1;
    }

    // 4. Position violin annotations cleanly above/below slurs, ties, noteheads, and stems
    let minTopY = BASE_STAFF_TOP_Y - 16;
    let maxBotY = BASE_STAFF_TOP_Y + 40 + 14;

    for (const sl of slurs) {
      minTopY = Math.min(minTopY, sl.y1 - 4, sl.y2 - 4, sl.cy1 - 4);
      maxBotY = Math.max(maxBotY, sl.y1 + 4, sl.y2 + 4, sl.cy1 + 4);
    }

    let lastBowX = -999;
    let lastFingerRightX = -999;
    let lastStringRightX = -999;
    let lastPosX = -999;
    let prevSlurId: number | undefined;
    let prevStringLabel: string | null = null;

    for (let i = 0; i < chords.length; i++) {
      const c = chords[i];
      const isCont = c.segments.every((s) => s.isContinuation);
      const chordTopY = chordInkTop(c);
      const chordBotY = chordInkBot(c);

      minTopY = Math.min(minTopY, chordTopY - 4);
      maxBotY = Math.max(maxBotY, chordBotY + 4);

      if (isCont) continue;

      const { slurGroupId, position } = c.primaryPlan;
      const isSlurContinuation =
        slurGroupId !== undefined && slurGroupId === prevSlurId;
      prevSlurId = slurGroupId;

      const reachX = Math.max(5, c.fingerHalfWidth);
      let slurTopClearY = Infinity;
      let slurBotClearY = -Infinity;
      for (const sl of slurs) {
        if (c.x >= sl.x1 - (reachX + 3) && c.x <= sl.x2 + (reachX + 3)) {
          const sy0 = evalSlurBezierY(sl, c.x - reachX);
          const sy1 = evalSlurBezierY(sl, c.x);
          const sy2 = evalSlurBezierY(sl, c.x + reachX);
          if (sl.above) {
            slurTopClearY = Math.min(slurTopClearY, Math.min(sy0, sy1, sy2) - 6.5);
          } else {
            slurBotClearY = Math.max(slurBotClearY, Math.max(sy0, sy1, sy2) + 11.5);
          }
        }
      }
      for (const tie of ties) {
        if (c.x >= tie.x1 - 6 && c.x <= tie.x2 + 6) {
          if (tie.dir === -1) {
            slurTopClearY = Math.min(slurTopClearY, Math.min(tie.y1, tie.y2) - 13);
          } else {
            slurBotClearY = Math.max(slurBotClearY, Math.max(tie.y1, tie.y2) + 16);
          }
        }
      }

      let upperCursorY = Math.min(BASE_STAFF_TOP_Y - 8, chordTopY - 5.5, slurTopClearY);

      // Finger marker (single digit or stacked polyphonic chord fingers):
      // c.fingerY is the BOTTOM line baseline; c.fingerTopY is the visual top of the entire stack.
      if (settings.showFingerMarkers && c.x - c.fingerHalfWidth - lastFingerRightX >= 3.5) {
        c.showFinger = true;
        c.fingerY = upperCursorY;
        const extraStackH = (c.fingerLines.length - 1) * c.fingerLineGap;
        c.fingerTopY = c.fingerY - extraStackH - 8.5;
        upperCursorY = c.fingerTopY - 4.5;
        lastFingerRightX = c.x + c.fingerHalfWidth;
        minTopY = Math.min(minTopY, c.fingerTopY - 2);
      }

      // Bowing mark (⊓ / ∨): center at bowY, visual box [bowY - 4.4 .. bowY + 3.8]
      if (
        settings.showBowingMarks &&
        !isSlurContinuation &&
        (c.x - lastBowX >= 14.5 || i === 0 || c.durationBeats >= 0.5 || c.segments.length >= 2)
      ) {
        if (c.x - lastBowX >= 11) {
          c.showBowMark = true;
          c.bowY = upperCursorY - 4.2;
          upperCursorY = c.bowY - 7.5;
          lastBowX = c.x;
          minTopY = Math.min(minTopY, c.bowY - 7);
        }
      }

      // Position guide (Roman numerals I..VII): center at positionY, box [positionY - 9 .. positionY + 3.5]
      if (
        settings.showPositionGuide &&
        position >= 1 &&
        position !== runningPosition &&
        c.x - lastPosX >= 22
      ) {
        c.showPositionBadge = true;
        c.positionY = Math.min(upperCursorY - 4.5, BASE_STAFF_TOP_Y - 25);
        runningPosition = position;
        lastPosX = c.x;
        minTopY = Math.min(minTopY, c.positionY - 11);
      } else if (position >= 1 && runningPosition < 1) {
        runningPosition = position;
      }

      // String label (G / D / A / E or polyphonic E/A, E/A/D, E/A/D/G pill below staff)
      const pillHalfW = c.stringPillWidth / 2;
      if (
        settings.showStringLabels &&
        (prevStringLabel === null || c.stringLabel !== prevStringLabel) &&
        c.x - pillHalfW - lastStringRightX >= 4
      ) {
        c.showStringBadge = true;
        c.stringY = Math.max(BASE_STAFF_TOP_Y + 55, chordBotY + 12.5, slurBotClearY);
        prevStringLabel = c.stringLabel;
        lastStringRightX = c.x + pillHalfW;
        maxBotY = Math.max(maxBotY, c.stringY + 9);
      } else {
        prevStringLabel = c.stringLabel;
      }
    }

    // 5. Ensure measure numbers have dedicated clearance from nearby finger/bow/position/slur marks
    for (const ml of sysMeasures) {
      if (ml.spec.measureNumber <= 0) continue;
      const digits = String(ml.spec.measureNumber).length;
      const numW = digits * 6.2;
      const numLeft = ml.numAnchor === 'start' ? ml.numX - 1 : ml.numX - numW / 2 - 1;
      const numRight = ml.numAnchor === 'start' ? ml.numX + numW + 1 : ml.numX + numW / 2 + 1;

      let localTopObstacle = BASE_STAFF_TOP_Y - 9;
      for (const c of chords) {
        if (c.x < numLeft - 16 || c.x > numRight + 16) continue;
        localTopObstacle = Math.min(localTopObstacle, chordInkTop(c) - 4);
        if (
          c.showFinger &&
          Math.abs(c.x - (numLeft + numRight) / 2) < numW / 2 + c.fingerHalfWidth + 5
        ) {
          localTopObstacle = Math.min(localTopObstacle, c.fingerTopY - 3);
        }
        if (c.showBowMark && Math.abs(c.x - (numLeft + numRight) / 2) < numW / 2 + 10) {
          localTopObstacle = Math.min(localTopObstacle, c.bowY - 7.5);
        }
        if (c.showPositionBadge && Math.abs(c.x - (numLeft + numRight) / 2) < numW / 2 + 15) {
          localTopObstacle = Math.min(localTopObstacle, c.positionY - 12);
        }
      }
      for (const sl of slurs) {
        if (!sl.above) continue;
        if (numRight >= sl.x1 - 5 && numLeft <= sl.x2 + 5) {
          const sampleX = Math.max(sl.x1, Math.min(sl.x2, (numLeft + numRight) / 2));
          localTopObstacle = Math.min(localTopObstacle, evalSlurBezierY(sl, sampleX) - 5.5);
        }
      }

      ml.numBaseY = Math.min(BASE_STAFF_TOP_Y - 9, localTopObstacle);
      minTopY = Math.min(minTopY, ml.numBaseY - 10);
    }

    // Dynamic markings in this system
    const sysDynamics: EngravedViolinSystem['dynamics'] = [];
    if (settings.showDynamics && song.dynamics.length > 0) {
      const dynBaseY = Math.max(BASE_STAFF_TOP_Y + 58, maxBotY + 10);
      for (let dIdx = 0; dIdx < song.dynamics.length; dIdx++) {
        const d = song.dynamics[dIdx];
        const inSys =
          d.beat >= sysStartBeat - 1e-6 &&
          (isFinalSystem ? d.beat <= sysEndBeat + 1e-6 : d.beat < sysEndBeat - 1e-6);
        if (!inSys) continue;
        const nextBeat = song.dynamics[dIdx + 1]?.beat ?? song.totalBeats + 1;
        sysDynamics.push({
          beat: d.beat,
          x: beatToX(d.beat),
          marking: d.marking,
          nextBeat,
          y: dynBaseY,
        });
      }
      if (sysDynamics.length > 0) {
        maxBotY = Math.max(maxBotY, dynBaseY + 6);
      }
    }

    const topShift = Math.max(0, Math.ceil(14 - minTopY));
    const svgHeight = Math.ceil(maxBotY + topShift + 12);

    outSystems.push({
      systemIndex: sysIdx,
      logicalWidth,
      svgHeight,
      topShift,
      headerEndX,
      startBeat: sysStartBeat,
      endBeat: sysEndBeat,
      isFinalSystem,
      measures: sysMeasures,
      chords,
      beamedKeys,
      beams,
      ties,
      slurs,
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

interface ViolinSystemSvgProps {
  sys: EngravedViolinSystem;
  isCurrentSystem: boolean;
  activeBeat: number;
  playheadX: number | null;
  activeNoteIdsKey: string;
  palette: ThemePalette;
  sigCount: number;
  sigSymbol: '♯' | '♭';
  trebleSigSteps: readonly number[];
  lang: 'zh' | 'en';
  canSeek: boolean;
  onSystemClick: (e: React.MouseEvent<SVGSVGElement>, sys: EngravedViolinSystem) => void;
}

const ViolinSystemSvg = React.memo(function ViolinSystemSvg({
  sys,
  isCurrentSystem,
  activeBeat,
  playheadX,
  activeNoteIdsKey,
  palette,
  sigCount,
  sigSymbol,
  trebleSigSteps,
  lang,
  canSeek,
  onSystemClick,
}: ViolinSystemSvgProps) {
  const activeNoteIds = useMemo(
    () => (activeNoteIdsKey ? new Set(activeNoteIdsKey.split(',')) : new Set<string>()),
    [activeNoteIdsKey],
  );
  const staffTop = BASE_STAFF_TOP_Y + sys.topShift;
  const staffBottom = staffTop + 40;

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
        overflow: 'visible',
      }}
      onClick={(e) => onSystemClick(e, sys)}
    >
      <defs>
        <filter
          id={`vln-glow-${sys.systemIndex}`}
          x="-60%"
          y="-60%"
          width="220%"
          height="220%"
        >
          <feGaussianBlur stdDeviation="2.5" result="blur" />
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
              y={Math.max(4, staffTop - 22)}
              width={Math.max(4, ml.barEndX - ml.barStartX)}
              height={Math.min(sys.svgHeight - 8, 84)}
              rx="6"
              fill={palette.activeMeasureFill}
            />
          );
        })}

      {/* Five Treble Staff Lines */}
      {[0, 1, 2, 3, 4].map((lineIdx) => (
        <line
          key={lineIdx}
          x1={10}
          x2={sys.measures[sys.measures.length - 1].barEndX}
          y1={staffTop + lineIdx * 10}
          y2={staffTop + lineIdx * 10}
          stroke={palette.staffLine}
          strokeWidth="1.05"
        />
      ))}

      {/* Left System Opening Barline, Treble Clef, Key Signature & Opening Time Signature */}
      <line
        x1={10}
        x2={10}
        y1={staffTop}
        y2={staffBottom}
        stroke={palette.ink}
        strokeWidth="1.5"
      />
      <TrebleClefGlyph x={13} topY={staffTop} color={palette.ink} />

      {Array.from({ length: sigCount }).map((_, idx) => {
        const ax = 52 + idx * 11.2;
        const ay = stepToBaseY(trebleSigSteps[idx]) + sys.topShift + 6.2;
        return (
          <text
            key={`ks-${idx}`}
            x={ax}
            y={ay}
            fontSize="17.5"
            fontWeight="700"
            fill={palette.ink}
            textAnchor="middle"
          >
            {sigSymbol}
          </text>
        );
      })}

      {sys.systemIndex === 0 && (
        <g
          fill={palette.ink}
          fontFamily="var(--font-serif, Georgia, serif)"
          fontWeight="700"
          fontSize="22"
          textAnchor="middle"
        >
          <text x={69 + sigCount * 11.2} y={staffTop + 17.5}>
            {sys.measures[0].spec.timeSignature.numerator}
          </text>
          <text x={69 + sigCount * 11.2} y={staffTop + 37.5}>
            {sys.measures[0].spec.timeSignature.denominator}
          </text>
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

        return (
          <g key={`bar-${ml.spec.measureIndex}`}>
            {idx > 0 && (
              <line
                x1={ml.barStartX}
                x2={ml.barStartX}
                y1={staffTop}
                y2={staffBottom}
                stroke={palette.barLine}
                strokeWidth="1.2"
              />
            )}

            {ml.spec.measureNumber > 0 && (
              <text
                x={ml.numX}
                y={ml.numBaseY + sys.topShift}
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

            {ts && ml.sigX !== undefined && (
              <g
                fill={palette.ink}
                fontFamily="var(--font-serif, Georgia, serif)"
                fontWeight="700"
                fontSize="21"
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
              <line
                x1={ml.barEndX}
                x2={ml.barEndX}
                y1={staffTop}
                y2={staffBottom}
                stroke={palette.barLine}
                strokeWidth="1.25"
              />
            )}

            {showFinalDouble && (
              <g>
                <line
                  x1={ml.barEndX - 5}
                  x2={ml.barEndX - 5}
                  y1={staffTop}
                  y2={staffBottom}
                  stroke={palette.ink}
                  strokeWidth="1.2"
                />
                <line
                  x1={ml.barEndX - 1.2}
                  x2={ml.barEndX - 1.2}
                  y1={staffTop}
                  y2={staffBottom}
                  stroke={palette.ink}
                  strokeWidth="3.4"
                />
              </g>
            )}
          </g>
        );
      })}

      {/* Engraved Note Layer (shifted by sys.topShift) */}
      <g transform={`translate(0, ${sys.topShift})`}>
        {/* Slurs / Phrase Arcs */}
        {sys.slurs.map((sl) => (
          <path
            key={sl.id}
            d={`M ${sl.x1} ${sl.y1} C ${sl.cx1} ${sl.cy1}, ${sl.cx2} ${sl.cy2}, ${sl.x2} ${sl.y2}`}
            fill="none"
            stroke={palette.slurStroke}
            strokeWidth="1.45"
            strokeLinecap="round"
          />
        ))}

        {/* Cross-Barline Ties */}
        {sys.ties.map((tie) => {
          const midX = (tie.x1 + tie.x2) / 2;
          const arcY = (tie.y1 + tie.y2) / 2 + tie.dir * 10;
          return (
            <path
              key={tie.id}
              d={`M ${tie.x1} ${tie.y1 + tie.dir * 3.5} Q ${midX} ${arcY} ${tie.x2} ${tie.y2 + tie.dir * 3.5}`}
              fill="none"
              stroke={palette.slurStroke}
              strokeWidth="1.35"
              strokeLinecap="round"
            />
          );
        })}

        {/* Eighth & Sixteenth Beams */}
        {sys.beams.map((beam) => (
          <g key={beam.key}>
            <line
              x1={beam.primary.x1}
              y1={beam.primary.y1}
              x2={beam.primary.x2}
              y2={beam.primary.y2}
              stroke={palette.ink}
              strokeWidth="3.7"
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
                strokeWidth="2.9"
                strokeLinecap="butt"
              />
            ))}
          </g>
        ))}

        {/* Chords: Stems, Flags, Ledger Lines, Accidentals, Noteheads, Violin Annotations */}
        {sys.chords.map((chord) => {
          const isChordActive =
            isCurrentSystem &&
            chord.segments.some((s) => activeNoteIds.has(s.note.id));
          const strokeColor = isChordActive ? palette.activeInk : palette.ink;
          const isBeamed = sys.beamedKeys.has(chord.key);
          const strStyle = palette.strings[chord.primaryPlan.stringName];

          return (
            <g key={chord.key}>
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
                  d={
                    chord.stemDir === -1
                      ? `M ${chord.stemX} ${chord.stemTipY} C ${chord.stemX + 8} ${chord.stemTipY + 5}, ${chord.stemX + 9.5} ${chord.stemTipY + 13.5}, ${chord.stemX + 3.8} ${chord.stemTipY + 20}`
                      : `M ${chord.stemX} ${chord.stemTipY} C ${chord.stemX + 8} ${chord.stemTipY - 5}, ${chord.stemX + 9.5} ${chord.stemTipY - 13.5}, ${chord.stemX + 3.8} ${chord.stemTipY - 20}`
                  }
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="1.85"
                  strokeLinecap="round"
                />
              )}

              {!isBeamed && chord.flags >= 2 && (
                <path
                  d={
                    chord.stemDir === -1
                      ? `M ${chord.stemX} ${chord.stemTipY + 6} C ${chord.stemX + 8} ${chord.stemTipY + 11}, ${chord.stemX + 9.5} ${chord.stemTipY + 18.5}, ${chord.stemX + 3.8} ${chord.stemTipY + 25}`
                      : `M ${chord.stemX} ${chord.stemTipY - 6} C ${chord.stemX + 8} ${chord.stemTipY - 11}, ${chord.stemX + 9.5} ${chord.stemTipY - 18.5}, ${chord.stemX + 3.8} ${chord.stemTipY - 25}`
                  }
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
                const ledgers = getTrebleLedgerSteps(seg.diatonicStep);

                return (
                  <g
                    key={seg.segId}
                    filter={segActive ? `url(#vln-glow-${sys.systemIndex})` : undefined}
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
                        rx={8.6}
                        ry={6.3}
                        transform={`rotate(-18 ${nx} ${ny})`}
                        fill={palette.activeHalo}
                        opacity="0.34"
                      />
                    )}

                    {seg.accidentalSymbol && (
                      <text
                        x={nx + seg.accidentalOffsetX}
                        y={ny + 4.7}
                        fontSize="14.2"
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
                      rx={5.5}
                      ry={4.0}
                      transform={`rotate(-18 ${nx} ${ny})`}
                      fill={
                        chord.isHollow
                          ? palette.hollowFill
                          : segActive
                            ? palette.activeInk
                            : palette.ink
                      }
                      stroke={segActive ? palette.activeInk : palette.ink}
                      strokeWidth={chord.isHollow ? 1.85 : 1}
                    />

                    {chord.hasDot && (
                      <circle
                        cx={nx + 9.4}
                        cy={seg.diatonicStep % 2 === 0 ? ny - 2.8 : ny}
                        r="1.85"
                        fill={segActive ? palette.activeInk : palette.ink}
                      />
                    )}
                  </g>
                );
              })}

              {/* Finger Number(s) (0..4, stacked high-to-low on polyphonic chords) */}
              {chord.showFinger && (
                <text
                  x={chord.x}
                  y={chord.fingerY - (chord.fingerLines.length - 1) * chord.fingerLineGap}
                  fontSize={chord.fingerLines.length >= 2 ? '9.3' : '10.2'}
                  fontFamily="var(--font-serif, Georgia, serif)"
                  fontWeight="700"
                  fill={isChordActive ? palette.activeInk : palette.fingerInk}
                  textAnchor="middle"
                >
                  {chord.fingerLines.map((line, lIdx) => (
                    <tspan
                      key={lIdx}
                      x={chord.x}
                      dy={lIdx === 0 ? 0 : chord.fingerLineGap}
                    >
                      {line}
                    </tspan>
                  ))}
                </text>
              )}

              {/* Down-Bow (⊓) / Up-Bow (∨) Mark */}
              {chord.showBowMark &&
                (chord.primaryPlan.bowDirection === 'down' ? (
                  <DownBowGlyph
                    x={chord.x}
                    y={chord.bowY}
                    color={isChordActive ? palette.activeInk : palette.bowInk}
                  />
                ) : (
                  <UpBowGlyph
                    x={chord.x}
                    y={chord.bowY}
                    color={isChordActive ? palette.activeInk : palette.bowInk}
                  />
                ))}

              {/* Hand Position Roman Numeral Badge (I..VII) */}
              {chord.showPositionBadge && (
                <g transform={`translate(${chord.x}, ${chord.positionY})`}>
                  <rect
                    x="-10"
                    y="-9"
                    width="20"
                    height="12.5"
                    rx="4"
                    fill={palette.positionBg}
                    stroke={palette.positionBorder}
                    strokeWidth="0.85"
                  />
                  <text
                    x="0"
                    y="0.5"
                    fontSize="8.6"
                    fontFamily="var(--font-serif, Georgia, serif)"
                    fontWeight="700"
                    fill={palette.positionInk}
                    textAnchor="middle"
                  >
                    {ROMAN_POSITIONS[chord.primaryPlan.position] ??
                      `${chord.primaryPlan.position} pos`}
                  </text>
                </g>
              )}

              {/* String Pill (G / D / A / E or polyphonic E/A, E/A/D, E/A/D/G) */}
              {chord.showStringBadge && (
                <g transform={`translate(${chord.x}, ${chord.stringY})`}>
                  <rect
                    x={-chord.stringPillWidth / 2}
                    y="-7.5"
                    width={chord.stringPillWidth}
                    height="13"
                    rx="6.5"
                    fill={strStyle.bg}
                    stroke={strStyle.border}
                    strokeWidth="0.9"
                  />
                  <text
                    x="0"
                    y="2.1"
                    fontSize={chord.stringLabel.length > 1 ? '8.1' : '8.8'}
                    fontWeight="700"
                    fill={strStyle.text}
                    textAnchor="middle"
                  >
                    {chord.stringLabel}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Dynamic Markings (pp..ff) */}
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
              fontSize={isCurrentDyn ? '15.2' : '13.4'}
              fill={isCurrentDyn ? palette.dynamicActiveInk : palette.dynamicInk}
              textAnchor="middle"
            >
              <title>{dynamicToLabel(d.marking, lang)}</title>
              {d.marking}
            </text>
          );
        })}
      </g>

      {/* Live Playhead Cursor */}
      {playheadX !== null && (
        <g pointerEvents="none">
          <line
            x1={playheadX}
            x2={playheadX}
            y1={Math.max(4, staffTop - 20)}
            y2={Math.min(sys.svgHeight - 4, staffBottom + 24)}
            stroke={palette.playheadColor}
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.92"
          />
          <circle
            cx={playheadX}
            cy={Math.max(6, staffTop - 20)}
            r="4.2"
            fill={palette.playheadColor}
            stroke={palette.hollowFill}
            strokeWidth="1.4"
          />
        </g>
      )}
    </svg>
  );
});

const ViolinSheetMusicViewInner: React.FC<ViolinSheetMusicViewProps> = ({
  song,
  plans,
  snapshot,
  settings,
  theme,
  language,
  onSeekBeat,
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
    const map = new Map<string, ViolinNotePlan>();
    for (const p of plans) {
      map.set(p.noteId, p);
    }
    return map;
  }, [plans]);

  const systems = useMemo(
    () => engraveViolinSystems(song, planByNoteId, settings, containerWidth),
    [
      song,
      planByNoteId,
      containerWidth,
      settings.showFingerMarkers,
      settings.showBowingMarks,
      settings.showPositionGuide,
      settings.showStringLabels,
      settings.showDynamics,
    ],
  );

  // Precompute vertical offsets & heights for 60 FPS virtualization on 1,500-3,500+ note scores
  const systemGeometry = useMemo(() => {
    const drawWidth = Math.max(280, containerWidth - 28);
    const tops: number[] = [];
    const heights: number[] = [];
    let y = 10;
    for (const sys of systems) {
      const h = Math.max(72, (drawWidth / Math.max(1, sys.logicalWidth)) * sys.svgHeight);
      tops.push(y);
      heights.push(h);
      y += h + 6;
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

  // Smooth auto-scroll keeping the active system row comfortably visible
  useEffect(() => {
    const vp = scrollRef.current;
    if (!vp) return;
    if (Date.now() - lastManualScrollRef.current < 1800) return;

    const rowEl = systemRefs.current[activeSystemIndex];
    let rowTopInVp = systemGeometry.tops[activeSystemIndex] ?? 0;
    let rowH = systemGeometry.heights[activeSystemIndex] ?? 140;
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

  // Reset scroll to top when switching songs
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
      setScrollWindow((prev) => ({ ...prev, bucket: 0 }));
    }
  }, [song.id]);

  const handleSystemClick = useCallback(
    (e: React.MouseEvent<SVGSVGElement>, sys: EngravedViolinSystem) => {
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
  const sigSymbol: '♯' | '♭' = sharpsCount >= 0 ? '♯' : '♭';
  const sigCount = Math.abs(sharpsCount);
  const trebleSigSteps = sharpsCount >= 0 ? TREBLE_SHARP_STEPS : TREBLE_FLAT_STEPS;

  const seekHint =
    lang === 'en' ? 'Click any measure to seek' : '点击任意小节或音符即可跳转播放';

  const shouldVirtualize = systems.length > VIRTUALIZE_MIN_SYSTEMS;
  const winMinY = scrollWindow.bucket * SCROLL_BUCKET_PX - WINDOW_OVERSCAN_PX;
  const winMaxY =
    scrollWindow.bucket * SCROLL_BUCKET_PX + scrollWindow.vpHeight + WINDOW_OVERSCAN_PX;

  return (
    <div
      className="violin-sheet-card"
      data-theme={activeTheme}
      style={{
        position: 'relative',
        flex: 1,
        width: '100%',
        height: '100%',
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        borderRadius: 14,
        background: palette.cardBg,
        border: `1px solid ${palette.cardBorder}`,
        boxShadow: palette.cardShadow,
        overflow: 'hidden',
        color: palette.titleInk,
      }}
    >
      {/* Top Engraving Metadata & String Color Legend Bar */}
      <div
        className="violin-sheet-toolbar"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          padding: '6px 14px',
          minHeight: 32,
          background: palette.toolbarBg,
          borderBottom: `1px solid ${palette.toolbarBorder}`,
          fontSize: '0.74rem',
          color: palette.mutedInk,
          flexShrink: 0,
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            minWidth: 0,
            flex: 1,
            overflow: 'hidden',
          }}
        >
          <span
            style={{
              fontWeight: 700,
              color: palette.titleInk,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {lang === 'en' ? song.titleEn || song.titleZh : song.titleZh} ·{' '}
            {formatKeySignature(song.keySignature, lang)} · {song.timeSignature.numerator}/
            {song.timeSignature.denominator} · {song.bpm} BPM ·{' '}
            {formatTempoMarking(song.tempoMarking, lang)}
          </span>
          <span style={{ opacity: 0.82, whiteSpace: 'nowrap' }}>{seekHint}</span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexShrink: 0,
            fontSize: '0.70rem',
          }}
        >
          {settings.showBowingMarks && (
            <span style={{ color: palette.mutedInk, whiteSpace: 'nowrap' }}>
              <strong style={{ color: palette.titleInk }}>⊓</strong>{' '}
              {lang === 'en' ? 'Down' : '下弓'} ·{' '}
              <strong style={{ color: palette.titleInk }}>∨</strong>{' '}
              {lang === 'en' ? 'Up' : '上弓'}
            </span>
          )}
          {(['G', 'D', 'A', 'E'] as const).map((sName) => {
            const sc = palette.strings[sName];
            return (
              <span
                key={sName}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '1px 6px',
                  borderRadius: 999,
                  fontWeight: 700,
                  color: sc.text,
                  background: sc.bg,
                  border: `1px solid ${sc.border}`,
                  lineHeight: 1.35,
                }}
              >
                {sName}
              </span>
            );
          })}
        </div>
      </div>

      {/* Responsive Wrapped Multi-System Scrollable Engraving Canvas */}
      <div
        ref={scrollRef}
        className="violin-sheet-scroll"
        tabIndex={0}
        role="region"
        aria-label={
          lang === 'en'
            ? `${song.titleEn} violin treble staff sheet music`
            : `${song.titleZh} 小提琴高音谱表五线谱`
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
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          overflowX: 'hidden',
          padding: '10px 14px 18px',
          background: palette.pageBg,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          outline: 'none',
        }}
      >
        {systems.map((sys, idx) => {
          const isCurrentSystem = sys.systemIndex === activeSystemIndex;
          const sysTop = systemGeometry.tops[idx] ?? 0;
          const sysHeight = systemGeometry.heights[idx] ?? 140;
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
              className="violin-sheet-system"
              style={{
                width: '100%',
                flexShrink: 0,
                minHeight: isMounted ? undefined : `${Math.round(sysHeight)}px`,
              }}
              onClick={
                !isMounted && onSeekBeat
                  ? () => onSeekBeat(Math.max(0, Math.min(song.totalBeats, sys.startBeat)))
                  : undefined
              }
            >
              {isMounted && (
                <ViolinSystemSvg
                  sys={sys}
                  isCurrentSystem={isCurrentSystem}
                  activeBeat={isCurrentSystem ? clampedBeat : -1}
                  playheadX={isCurrentSystem ? sys.beatToX(clampedBeat) : null}
                  activeNoteIdsKey={isCurrentSystem ? activeNoteIdsKey : ''}
                  palette={palette}
                  sigCount={sigCount}
                  sigSymbol={sigSymbol}
                  trebleSigSteps={trebleSigSteps}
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

function thisKeyAlterationGlyph(
  diatonicStep: number,
  sharps: number,
): '♯' | '♭' | '♮' {
  const letterIndex = ((diatonicStep % 7) + 7) % 7; // 0=C,1=D,2=E,3=F,4=G,5=A,6=B
  const sharpOrder = [3, 0, 4, 1, 5, 2, 6];
  const flatOrder = [6, 2, 5, 1, 4, 0, 3];
  if (sharps > 0) {
    for (let i = 0; i < Math.min(7, sharps); i++) {
      if (sharpOrder[i] === letterIndex) return '♯';
    }
  } else if (sharps < 0) {
    for (let i = 0; i < Math.min(7, -sharps); i++) {
      if (flatOrder[i] === letterIndex) return '♭';
    }
  }
  return '♮';
}

export const ViolinSheetMusicView = React.memo(ViolinSheetMusicViewInner);
export default ViolinSheetMusicView;
