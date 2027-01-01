/**
 * Pure ArkTS / TypeScript grand staff engraving and layout engine.
 * Zero ArkUI dependency so host Node unit tests can verify exact layout math,
 * key/time signatures, chord stacking, beaming, ties, rests, annotations,
 * measure-to-X mapping, and hitTestTime accuracy.
 */

import {
  SheetAccidental,
  SheetBadgeMode,
  SheetChordSymbol,
  SheetDynamicEvent,
  SheetHand,
  SheetHandMode,
  SheetKeySignature,
  SheetMarker,
  SheetMeasureItem,
  SheetNoteItem,
  SheetPedalEvent,
  SheetScoreData,
  SheetSolfegeSystem,
  SheetTimeSignature,
  SheetTimeSignatureChange
} from './SheetTypes';

const PITCH_CLASS_TO_DIATONIC: ReadonlyArray<number> = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const BLACK_KEY_PCS: ReadonlyArray<boolean> = [
  false, true, false, true, false, false, true, false, true, false, true, false
];
const NOTE_NAMES_SHARP: ReadonlyArray<string> = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'
];
const NOTE_NAMES_FLAT: ReadonlyArray<string> = [
  'C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'
];
const SOLFEGE_SHARP: ReadonlyArray<string> = [
  'Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'
];
const SOLFEGE_FLAT: ReadonlyArray<string> = [
  'Do', 'Re♭', 'Re', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si'
];
const JIANPU_SHARP: ReadonlyArray<string> = [
  '1', '♯1', '2', '♯2', '3', '4', '♯4', '5', '♯5', '6', '♯6', '7'
];
const JIANPU_FLAT: ReadonlyArray<string> = [
  '1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7'
];

// Letter pitch classes: C=0, D=1, E=2, F=3, G=4, A=5, B=6
const SHARP_LETTER_ORDER: ReadonlyArray<number> = [3, 0, 4, 1, 5, 2, 6]; // F C G D A E B
const FLAT_LETTER_ORDER: ReadonlyArray<number> = [6, 2, 5, 1, 4, 0, 3];  // B E A D G C F

// Treble staff lines: E4=30, G4=32, B4=34, D5=36, F5=38
// Bass staff lines:   G2=18, B2=20, D3=22, F3=24, A3=26
export const TREBLE_BOTTOM_STEP: number = 30;
export const TREBLE_TOP_STEP: number = 38;
export const TREBLE_CENTER_STEP: number = 34;
export const BASS_BOTTOM_STEP: number = 18;
export const BASS_TOP_STEP: number = 26;
export const BASS_CENTER_STEP: number = 22;

export const SHARP_ORDER_TREBLE: ReadonlyArray<number> = [38, 35, 39, 36, 33, 37, 34];
export const SHARP_ORDER_BASS: ReadonlyArray<number> = [24, 21, 25, 22, 19, 23, 20];
export const FLAT_ORDER_TREBLE: ReadonlyArray<number> = [34, 37, 33, 36, 32, 35, 31];
export const FLAT_ORDER_BASS: ReadonlyArray<number> = [20, 23, 19, 22, 18, 21, 17];

const WHITE_KEY_PITCH_RATIO_TABLE: ReadonlyArray<number> = [
  0, 0.43, 1, 1.57, 2, 3, 3.42, 4, 4.5, 5, 5.58, 6
];

export type SheetNoteDurationKind =
  | 'whole'
  | 'half'
  | 'quarter'
  | 'eighth'
  | 'sixteenth'
  | 'thirtySecond';

export type SheetRestKind = 'whole' | 'half' | 'quarter' | 'eighth' | 'sixteenth';

export interface SheetSegment {
  note: SheetNoteItem;
  beat: number;
  endBeat: number;
  step: number;
  rolled: boolean;
  continuation: boolean;
  chordStart: number;
  chordEnd: number;
  stemUp: boolean;
  duration: number;
  durationKind: SheetNoteDurationKind;
  isHollow: boolean;
  dotCount: number;
  flagCount: number;
  headOffset: number;
  accidentalToDraw: SheetAccidental | null;
  accidentalOffset: number;
  ledgerSteps: ReadonlyArray<number>;
  nextTie: number;
  nextCross: number;
  isHandShift: boolean;
  isCrossover: boolean;
}

export interface SheetBeamGroup {
  hand: SheetHand;
  noteIndices: ReadonlyArray<number>;
  firstStartBeat: number;
  lastStartBeat: number;
  minStep: number;
  maxStep: number;
  stemUp: boolean;
  beamCount: number; // 1 = eighth, 2 = sixteenth, 3 = thirty-second
}

export interface SheetRestItem {
  hand: SheetHand;
  beat: number;
  endBeat: number;
  duration: number;
  kind: SheetRestKind;
  dots: number;
  measureIndex: number;
}

export interface SheetMeasureLayout {
  index: number; // 1-based measure number
  startBeat: number;
  endBeat: number;
  startTimeSec: number;
  endTimeSec: number;
  barlineBeat: number;
  timeSignature: SheetTimeSignature;
  showTimeSignature: boolean;
  chordSymbol: string;
}

export interface SheetHandShiftResult {
  shiftedNoteIds: Set<string>;
  leftCount: number;
  rightCount: number;
}

export interface SheetChordAnnotation {
  beat: number;
  timeSec: number;
  symbol: string;
}

export interface SheetResolvedMarker {
  type: 'handShift' | 'crossHand' | 'dynamic' | 'pedal' | 'chord' | 'rehearsal';
  beat: number;
  endBeat: number;
  timeSec: number;
  hand: SheetHand;
  noteId: string;
  label: string;
}

export interface SheetAnnotationPlacement {
  chordStart: number;
  hand: SheetHand;
  centerBeat: number;
  x: number;
  y: number;
  badgeText: string;
  badgeHalfWidth: number;
  badgeRadius: number;
  isShift: boolean;
  isCross: boolean;
  crossY: number;
  crossLabel: string;
}

export interface SheetStaffMetrics {
  width: number;
  height: number;
  isTight: boolean;
  isCompactWidth: boolean;
  headerWidth: number;
  beatScale: number;
  playheadX: number;
  lineSpacing: number;
  staffHeight: number;
  gapBetweenStaves: number;
  totalStaffHeight: number;
  trebleTop: number;
  trebleBottom: number;
  bassTop: number;
  bassBottom: number;
  chordY: number;
  barNumY: number;
  legendBottomY: number;
  fingeringTopY: number;
  playheadDotY: number;
  dynY: number;
  pedY: number;
  showPedalLane: boolean;
  showChordLane: boolean;
  noteRx: number;
  noteRy: number;
  stemHeight: number;
  fontSizeBarNum: number;
  fontSizeChord: number;
  fontSizeBadge: number;
  fontSizeDynamic: number;
  fontSizePedal: number;
  fontSizeTimeSig: number;
  keySigStartX: number;
  keySigSpacing: number;
  timeSigX: number;
}

export interface SheetLayoutResult {
  scoreId: string;
  bpm: number;
  effectiveTempoScale: number;
  keySignature: SheetKeySignature;
  keySharps: number;
  timeSignature: SheetTimeSignature;
  timeSignatureChanges: ReadonlyArray<SheetTimeSignatureChange>;
  pickupBeats: number;
  totalBeats: number;
  totalDurationSec: number;
  segments: ReadonlyArray<SheetSegment>;
  segmentStartBeats: ReadonlyArray<number>;
  segmentBeamIndex: ReadonlyArray<number>;
  maxSegmentDuration: number;
  beams: ReadonlyArray<SheetBeamGroup>;
  beamFirstBeats: ReadonlyArray<number>;
  maxBeamSpanBeats: number;
  rests: ReadonlyArray<SheetRestItem>;
  restStartBeats: ReadonlyArray<number>;
  measures: ReadonlyArray<SheetMeasureLayout>;
  measureBarBeats: ReadonlyArray<number>;
  measureBarNumbers: ReadonlyArray<number>;
  pedalEvents: ReadonlyArray<SheetPedalEvent>;
  pedalStartBeats: ReadonlyArray<number>;
  maxPedalDuration: number;
  dynamics: ReadonlyArray<SheetDynamicEvent>;
  dynamicBeats: ReadonlyArray<number>;
  chordSymbols: ReadonlyArray<SheetChordAnnotation>;
  chordSymbolBeats: ReadonlyArray<number>;
  markers: ReadonlyArray<SheetResolvedMarker>;
  shifts: SheetHandShiftResult;
  crossedHands: Set<SheetHand>;
  trebleExtension: number;
  bassExtension: number;
  hasChords: boolean;
  hasPedals: boolean;
  timeAnchorBeats: ReadonlyArray<number>;
  timeAnchorSecs: ReadonlyArray<number>;
}

export interface SheetVisibleSlice {
  leftBeat: number;
  rightBeat: number;
  firstMeasureIdx: number;
  lastMeasureIdx: number;
  firstSegmentIdx: number;
  lastSegmentIdx: number;
  firstBeamIdx: number;
  lastBeamIdx: number;
  firstRestIdx: number;
  lastRestIdx: number;
  firstPedalIdx: number;
  lastPedalIdx: number;
  firstDynamicIdx: number;
  lastDynamicIdx: number;
  firstChordIdx: number;
  lastChordIdx: number;
}

export function positiveMod(value: number, modulus: number): number {
  return ((value % modulus) + modulus) % modulus;
}

export function isBlackMidiKey(midi: number): boolean {
  return BLACK_KEY_PCS[positiveMod(Math.round(midi), 12)];
}

export function beatsPerMeasure(ts: SheetTimeSignature): number {
  const num = Math.max(1, ts.numerator);
  const den = Math.max(1, ts.denominator);
  return num * (4.0 / den);
}

export function lowerBound(values: ReadonlyArray<number>, target: number): number {
  let low = 0;
  let high = values.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (values[mid] < target) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  return low;
}

export function resolveKeySignatureSharps(keySig: SheetKeySignature): number {
  if (Number.isFinite(keySig.sharps) && keySig.sharps !== 0) {
    return Math.max(-7, Math.min(7, Math.round(keySig.sharps)));
  }
  const tonicRaw = (keySig.tonic ?? '').trim();
  if (tonicRaw.length === 0 && (keySig.label ?? '').trim().length === 0) {
    return 0;
  }
  const source = tonicRaw.length > 0 ? tonicRaw : (keySig.label ?? '').trim();
  const normalized = source.replace(/♯/g, '#').replace(/♭/g, 'b');
  const parts = normalized.split(/\s+/);
  let root = parts[0];
  let isMinor = (keySig.mode ?? '').toLowerCase() === 'minor';
  if (parts.length > 1 && parts[1].toLowerCase().startsWith('min')) {
    isMinor = true;
  }
  if (root.length > 1 && root.endsWith('m') && !root.endsWith('maj')) {
    isMinor = true;
    root = root.substring(0, root.length - 1);
  }
  if (root.length > 0) {
    root = root.charAt(0).toUpperCase() + root.substring(1);
  }

  const majorMap = new Map<string, number>([
    ['Cb', -7], ['Gb', -6], ['Db', -5], ['Ab', -4], ['Eb', -3], ['Bb', -2], ['F', -1],
    ['C', 0],
    ['G', 1], ['D', 2], ['A', 3], ['E', 4], ['B', 5], ['F#', 6], ['C#', 7]
  ]);
  const minorMap = new Map<string, number>([
    ['Ab', -7], ['Eb', -6], ['Bb', -5], ['F', -4], ['C', -3], ['G', -2], ['D', -1],
    ['A', 0],
    ['E', 1], ['B', 2], ['F#', 3], ['C#', 4], ['G#', 5], ['D#', 6], ['A#', 7]
  ]);
  const table = isMinor ? minorMap : majorMap;
  const found = table.get(root);
  return found !== undefined ? found : 0;
}

export function diatonicStepForMidi(
  midi: number,
  accidental: string | undefined | null,
  usesFlats: boolean
): number {
  const m = Math.round(midi);
  const octave = Math.floor(m / 12) - 1;
  const pc = positiveMod(m, 12);
  let base = PITCH_CLASS_TO_DIATONIC[pc];
  if (accidental === 'flat' || accidental === 'double-flat') {
    if (BLACK_KEY_PCS[pc]) {
      base += 1;
    } else if (pc === 4) {
      // Fb spelled as F with flat
      base = 3;
    } else if (pc === 11) {
      // Cb spelled as C with flat
      base = 7;
    }
  } else if (accidental === 'sharp' || accidental === 'double-sharp') {
    if (pc === 5) {
      // E# spelled as E with sharp
      base = 2;
    } else if (pc === 0) {
      // B# spelled as B with sharp
      base = -1;
    }
  } else if ((accidental === undefined || accidental === null) && usesFlats && BLACK_KEY_PCS[pc]) {
    base += 1;
  }
  return octave * 7 + base;
}

export function defaultKeyAccidentalForLetter(letterIndex: number, keySharps: number): number {
  if (keySharps > 0) {
    const count = Math.min(7, keySharps);
    for (let i = 0; i < count; i++) {
      if (SHARP_LETTER_ORDER[i] === letterIndex) {
        return 1;
      }
    }
  } else if (keySharps < 0) {
    const count = Math.min(7, -keySharps);
    for (let i = 0; i < count; i++) {
      if (FLAT_LETTER_ORDER[i] === letterIndex) {
        return -1;
      }
    }
  }
  return 0;
}

export function normalizeAccidental(raw: string | undefined | null): SheetAccidental | null {
  if (!raw) {
    return null;
  }
  const lowered = raw.trim().toLowerCase();
  if (lowered === 'sharp' || lowered === '#' || lowered === '♯') {
    return 'sharp';
  }
  if (lowered === 'flat' || lowered === 'b' || lowered === '♭') {
    return 'flat';
  }
  if (lowered === 'natural' || lowered === 'n' || lowered === '♮') {
    return 'natural';
  }
  if (lowered === 'double-sharp' || lowered === 'x' || lowered === '𝄪') {
    return 'double-sharp';
  }
  if (lowered === 'double-flat' || lowered === 'bb' || lowered === '𝄫') {
    return 'double-flat';
  }
  return null;
}

export interface DurationInfo {
  kind: SheetNoteDurationKind;
  isHollow: boolean;
  dotCount: number;
  flagCount: number;
}

export interface BarlinePlacement {
  x: number;
  crowded: boolean;
}

function classifyDuration(duration: number): DurationInfo {
  if (duration >= 3.75) {
    return { kind: 'whole', isHollow: true, dotCount: 0, flagCount: 0 };
  }
  if (duration >= 2.75) {
    return { kind: 'half', isHollow: true, dotCount: 1, flagCount: 0 };
  }
  if (duration >= 1.75) {
    return { kind: 'half', isHollow: true, dotCount: 0, flagCount: 0 };
  }
  if (duration >= 1.35) {
    return { kind: 'quarter', isHollow: false, dotCount: 1, flagCount: 0 };
  }
  if (duration >= 0.85) {
    return { kind: 'quarter', isHollow: false, dotCount: 0, flagCount: 0 };
  }
  if (duration >= 0.65) {
    return { kind: 'eighth', isHollow: false, dotCount: 1, flagCount: 1 };
  }
  if (duration >= 0.38) {
    return { kind: 'eighth', isHollow: false, dotCount: 0, flagCount: 1 };
  }
  if (duration >= 0.19) {
    return { kind: 'sixteenth', isHollow: false, dotCount: 0, flagCount: 2 };
  }
  return { kind: 'thirtySecond', isHollow: false, dotCount: 0, flagCount: 3 };
}

function computeLedgerSteps(step: number, hand: SheetHand): number[] {
  const bottomLine = hand === 'right' ? TREBLE_BOTTOM_STEP : BASS_BOTTOM_STEP;
  const topLine = bottomLine + 8;
  const steps: number[] = [];
  if (step < bottomLine) {
    for (let l = bottomLine - 2; l >= step; l -= 2) {
      steps.push(l);
    }
  } else if (step > topLine) {
    for (let l = topLine + 2; l <= step; l += 2) {
      steps.push(l);
    }
  }
  return steps;
}

function getMovableDoRootPc(keySig: SheetKeySignature): number {
  const raw = (keySig.tonic ?? '').trim();
  const map = new Map<string, number>([
    ['C', 0], ['B#', 0], ['C#', 1], ['Db', 1], ['D', 2], ['D#', 3], ['Eb', 3],
    ['E', 4], ['Fb', 4], ['F', 5], ['E#', 5], ['F#', 6], ['Gb', 6], ['G', 7],
    ['G#', 8], ['Ab', 8], ['A', 9], ['A#', 10], ['Bb', 10], ['B', 11], ['Cb', 11]
  ]);
  if (raw.length > 0) {
    const clean = raw.replace(/♯/g, '#').replace(/♭/g, 'b');
    const key = clean.charAt(0).toUpperCase() + clean.substring(1);
    const tonic = map.get(key) ?? 0;
    return (keySig.mode ?? '').toLowerCase() === 'minor' ? positiveMod(tonic + 3, 12) : tonic;
  }
  // Derive major root pitch class from circle of fifths
  const sharps = resolveKeySignatureSharps(keySig);
  return positiveMod(sharps * 7, 12);
}

export function formatNoteBadgeText(
  note: SheetNoteItem,
  mode: SheetBadgeMode,
  keySig: SheetKeySignature,
  solfegeSystem: SheetSolfegeSystem
): string {
  if (mode === 'none') {
    return '';
  }
  if (note.labelOverride && note.labelOverride.length > 0) {
    return note.labelOverride;
  }
  if (mode === 'finger') {
    const f = note.finger ?? 0;
    return f >= 1 && f <= 5 ? `${f}` : '';
  }
  const sharps = resolveKeySignatureSharps(keySig);
  const preferFlats = sharps < 0;
  const pc = positiveMod(Math.round(note.midi), 12);
  if (mode === 'pitch') {
    return preferFlats ? NOTE_NAMES_FLAT[pc] : NOTE_NAMES_SHARP[pc];
  }
  const rootPc = solfegeSystem === 'movable' ? getMovableDoRootPc(keySig) : 0;
  const relPc = positiveMod(Math.round(note.midi) - rootPc, 12);
  if (mode === 'solfege') {
    return preferFlats ? SOLFEGE_FLAT[relPc] : SOLFEGE_SHARP[relPc];
  }
  return preferFlats ? JIANPU_FLAT[relPc] : JIANPU_SHARP[relPc];
}

export function detectChordSymbol(midis: ReadonlyArray<number>, keySharps: number): string | null {
  if (midis.length < 3) {
    return null;
  }
  const uniqueSet = new Set<number>();
  for (let i = 0; i < midis.length; i++) {
    uniqueSet.add(positiveMod(Math.round(midis[i]), 12));
  }
  if (uniqueSet.size < 3) {
    return null;
  }
  const pcs: number[] = Array.from(uniqueSet);
  const names = keySharps < 0 ? NOTE_NAMES_FLAT : NOTE_NAMES_SHARP;

  const patterns: ReadonlyArray<[string, ReadonlyArray<number>]> = [
    ['maj7', [0, 4, 7, 11]],
    ['m7', [0, 3, 7, 10]],
    ['7', [0, 4, 7, 10]],
    ['add9', [0, 2, 4, 7]],
    ['madd9', [0, 2, 3, 7]],
    ['6', [0, 4, 7, 9]],
    ['m6', [0, 3, 7, 9]],
    ['dim7', [0, 3, 6, 9]],
    ['m7b5', [0, 3, 6, 10]],
    ['', [0, 4, 7]],
    ['m', [0, 3, 7]],
    ['dim', [0, 3, 6]],
    ['aug', [0, 4, 8]],
    ['sus4', [0, 5, 7]],
    ['sus2', [0, 2, 7]]
  ];

  // Try bass note first as root candidate, then remaining pitch classes
  let lowestMidi = midis[0];
  for (let i = 1; i < midis.length; i++) {
    if (midis[i] < lowestMidi) {
      lowestMidi = midis[i];
    }
  }
  const bassPc = positiveMod(Math.round(lowestMidi), 12);
  const orderedRoots: number[] = [bassPc];
  for (let i = 0; i < pcs.length; i++) {
    if (pcs[i] !== bassPc) {
      orderedRoots.push(pcs[i]);
    }
  }

  for (let p = 0; p < patterns.length; p++) {
    const suffix = patterns[p][0];
    const intervals = patterns[p][1];
    if (pcs.length !== intervals.length) {
      continue;
    }
    for (let r = 0; r < orderedRoots.length; r++) {
      const root = orderedRoots[r];
      let matched = true;
      for (let k = 0; k < intervals.length; k++) {
        if (!uniqueSet.has(positiveMod(root + intervals[k], 12))) {
          matched = false;
          break;
        }
      }
      if (matched) {
        return names[root] + suffix;
      }
    }
  }
  return null;
}

function keyCenterWhiteUnits(midi: number): number {
  const m = Math.round(midi);
  const octave = Math.floor(m / 12) - 1;
  const pc = positiveMod(m, 12);
  return octave * 7 + WHITE_KEY_PITCH_RATIO_TABLE[pc];
}

interface ShiftClusterEvent {
  notes: SheetNoteItem[];
  beat: number;
  thumb: number;
}

export function detectHandPositionShifts(
  notes: ReadonlyArray<SheetNoteItem>,
  handMode: SheetHandMode = 'both'
): SheetHandShiftResult {
  const shiftedNoteIds = new Set<string>();
  let leftCount = 0;
  let rightCount = 0;

  // Explicit flags take effect immediately
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    if (n.isHandShift === true) {
      if ((handMode === 'left' && n.hand === 'right') || (handMode === 'right' && n.hand === 'left')) {
        continue;
      }
      shiftedNoteIds.add(n.id);
      if (n.hand === 'left') {
        leftCount += 1;
      } else {
        rightCount += 1;
      }
    }
  }

  const detectForHand = (hand: SheetHand): number => {
    const filtered: SheetNoteItem[] = [];
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      const f = n.finger ?? 0;
      if (n.hand === hand && Number.isFinite(n.startBeat) && f >= 1 && f <= 5) {
        filtered.push(n);
      }
    }
    filtered.sort((a: SheetNoteItem, b: SheetNoteItem) => {
      if (a.startBeat !== b.startBeat) {
        return a.startBeat - b.startBeat;
      }
      return a.midi - b.midi;
    });

    const direction = hand === 'right' ? 1.0 : -1.0;
    const events: ShiftClusterEvent[] = [];
    let start = 0;
    while (start < filtered.length) {
      const beat = filtered[start].startBeat;
      let end = start;
      let sum = 0.0;
      const cluster: SheetNoteItem[] = [];
      while (end < filtered.length && filtered[end].startBeat - beat <= 0.03) {
        const note = filtered[end];
        const pos = keyCenterWhiteUnits(note.midi);
        sum += pos - direction * ((note.finger ?? 1) - 1);
        cluster.push(note);
        end += 1;
      }
      events.push({
        notes: cluster,
        beat: beat,
        thumb: sum / cluster.length
      });
      start = end;
    }

    if (events.length === 0) {
      return 0;
    }
    let thumb = events[0].thumb;
    let lastShiftIdx = -1;
    let count = 0;
    for (let idx = 1; idx < events.length; idx++) {
      const curr = events[idx];
      const prev = events[idx - 1];
      const distance = Math.abs(curr.thumb - thumb);
      const substitution = prev.notes.length === 1 &&
        curr.notes.length === 1 &&
        prev.notes[0].midi === curr.notes[0].midi &&
        prev.notes[0].finger !== curr.notes[0].finger &&
        distance >= 2.0;
      if (!substitution && distance < 2.5) {
        continue;
      }
      if (!substitution && curr.notes.length === 1 && idx + 1 < events.length) {
        const next = events[idx + 1];
        if (next.beat - curr.beat <= 0.6 && Math.abs(next.thumb - thumb) <= 1.2) {
          continue;
        }
      }
      if (lastShiftIdx >= 0 &&
        idx - lastShiftIdx < 2 &&
        curr.beat - events[lastShiftIdx].beat < 1.0 &&
        distance < 5.0) {
        continue;
      }
      let addedAny = false;
      for (let j = 0; j < curr.notes.length; j++) {
        if (!shiftedNoteIds.has(curr.notes[j].id)) {
          shiftedNoteIds.add(curr.notes[j].id);
          addedAny = true;
        }
      }
      thumb = curr.thumb;
      lastShiftIdx = idx;
      if (addedAny) {
        count += 1;
      }
    }
    return count;
  };

  if (handMode !== 'right') {
    leftCount += detectForHand('left');
  }
  if (handMode !== 'left') {
    rightCount += detectForHand('right');
  }

  return {
    shiftedNoteIds: shiftedNoteIds,
    leftCount: leftCount,
    rightCount: rightCount
  };
}

/**
 * Page-turn planner for fast passages (matches iOS SheetPages parity).
 */
export class SheetPages {
  private readonly starts: number[] = [0.0];

  static enabled(bpm: number, tempoScale: number): boolean {
    return bpm * tempoScale >= 150.0;
  }

  constructor(bars: ReadonlyArray<number>, total: number, visibleBeats: number) {
    const span = Math.max(0.5, visibleBeats * 0.76);
    let start = 0.0;
    let bar = 0.0;
    const allEnds: number[] = [];
    for (let i = 0; i < bars.length; i++) {
      allEnds.push(bars[i]);
    }
    allEnds.push(total);
    for (let i = 0; i < allEnds.length; i++) {
      const end = allEnds[i];
      if (end <= bar) {
        continue;
      }
      if (total - start <= visibleBeats * 0.84) {
        break;
      }
      const parts = Math.max(1, Math.ceil((end - bar) / span - 1e-6));
      const step = (end - bar) / parts;
      for (let part = 0; part < parts; part++) {
        if (bar + (part + 1) * step > start + span + 1e-6) {
          start = bar + part * step;
          this.starts.push(start);
        }
      }
      bar = end;
    }
  }

  startAt(beat: number): number {
    const upper = lowerBound(this.starts, beat + 1e-9);
    return this.starts[Math.max(0, upper - 1)];
  }
}

function buildRestEvents(
  segments: ReadonlyArray<SheetSegment>,
  measures: ReadonlyArray<SheetMeasureLayout>
): SheetRestItem[] {
  const rests: SheetRestItem[] = [];
  if (measures.length === 0) {
    return rests;
  }

  const decomposeGap = (
    hand: SheetHand,
    gapStart: number,
    gapEnd: number,
    measureIndex: number,
    measureLen: number
  ): void => {
    const total = gapEnd - gapStart;
    if (total < 0.23) {
      return;
    }
    // Whole measure rest
    if (total >= measureLen - 0.05) {
      rests.push({
        hand: hand,
        beat: gapStart,
        endBeat: gapEnd,
        duration: total,
        kind: 'whole',
        dots: 0,
        measureIndex: measureIndex
      });
      return;
    }
    let cursor = gapStart;
    const candidates: ReadonlyArray<[number, SheetRestKind, number]> = [
      [3.0, 'half', 1],
      [2.0, 'half', 0],
      [1.5, 'quarter', 1],
      [1.0, 'quarter', 0],
      [0.75, 'eighth', 1],
      [0.5, 'eighth', 0],
      [0.25, 'sixteenth', 0]
    ];
    let safety = 0;
    while (gapEnd - cursor >= 0.23 && safety < 16) {
      safety += 1;
      const rem = gapEnd - cursor;
      let picked = false;
      for (let c = 0; c < candidates.length; c++) {
        const len = candidates[c][0];
        if (rem >= len - 0.04) {
          rests.push({
            hand: hand,
            beat: cursor,
            endBeat: cursor + len,
            duration: len,
            kind: candidates[c][1],
            dots: candidates[c][2],
            measureIndex: measureIndex
          });
          cursor += len;
          picked = true;
          break;
        }
      }
      if (!picked) {
        break;
      }
    }
  };

  const hands: ReadonlyArray<SheetHand> = ['right', 'left'];
  for (let m = 0; m < measures.length; m++) {
    const measure = measures[m];
    const mLen = Math.max(0.25, measure.endBeat - measure.startBeat);
    for (let h = 0; h < hands.length; h++) {
      const hand = hands[h];
      // Find active intervals within this measure for this hand
      const spans: Array<[number, number]> = [];
      for (let s = 0; s < segments.length; s++) {
        const seg = segments[s];
        if (seg.note.hand !== hand) {
          continue;
        }
        if (seg.beat >= measure.endBeat - 0.01) {
          break;
        }
        if (seg.endBeat <= measure.startBeat + 0.01) {
          continue;
        }
        const a = Math.max(measure.startBeat, seg.beat);
        const b = Math.min(measure.endBeat, seg.endBeat);
        if (spans.length > 0 && a <= spans[spans.length - 1][1] + 0.05) {
          if (b > spans[spans.length - 1][1]) {
            spans[spans.length - 1][1] = b;
          }
        } else {
          spans.push([a, b]);
        }
      }
      if (spans.length === 0) {
        // Place centered whole measure rest
        decomposeGap(hand, measure.startBeat, measure.endBeat, measure.index, mLen);
      } else {
        let cursor = measure.startBeat;
        for (let i = 0; i < spans.length; i++) {
          if (spans[i][0] - cursor >= 0.45) {
            decomposeGap(hand, cursor, spans[i][0], measure.index, mLen);
          }
          cursor = Math.max(cursor, spans[i][1]);
        }
        if (measure.endBeat - cursor >= 0.45) {
          decomposeGap(hand, cursor, measure.endBeat, measure.index, mLen);
        }
      }
    }
  }

  rests.sort((a: SheetRestItem, b: SheetRestItem) => {
    if (a.beat !== b.beat) {
      return a.beat - b.beat;
    }
    return a.hand === b.hand ? 0 : (a.hand === 'left' ? -1 : 1);
  });
  return rests;
}

export function tieDirectionForSegment(index: number, segments: ReadonlyArray<SheetSegment>): number {
  const seg = segments[index];
  const chordLen = seg.chordEnd - seg.chordStart;
  if (chordLen <= 1) {
    return seg.note.hand === 'left' || seg.step >= TREBLE_CENTER_STEP || !seg.stemUp ? -1 : 1;
  }
  if (index === seg.chordStart) {
    return 1;
  }
  if (index + 1 === seg.chordEnd) {
    return -1;
  }
  const above = segments[index + 1].step - seg.step;
  const below = seg.step - segments[index - 1].step;
  if (above !== below) {
    return above > below ? -1 : 1;
  }
  return 2 * (index - seg.chordStart) >= chordLen ? -1 : 1;
}

export function computeStaffMetrics(
  viewportWidth: number,
  viewportHeight: number,
  layout: SheetLayoutResult,
  paged: boolean = false
): SheetStaffMetrics {
  const width = Math.max(120, viewportWidth);
  // [2] Use actual canvas space after borders and padding, even on a short landscape split.
  const height = Math.max(1, viewportHeight);
  const density = Math.min(1, height / 82);
  const isTight = height < 210;
  const isUltraTight = height < 170;
  const isCompactWidth = width < 460;

  const keyCount = Math.min(7, Math.abs(layout.keySharps));
  const headerBase = isCompactWidth ? 78 : 94;
  const headerWidth = Math.min(
    Math.max(headerBase, 68 + keyCount * 6.0),
    Math.min(108, width * 0.28)
  );

  const normalScale = isUltraTight ? 62 : (isTight ? 72 : 82);
  const compactScale = Math.floor(((width - headerWidth) * 0.76) / 4.0);
  const beatScale = paged ? Math.min(normalScale, Math.max(46, compactScale)) : normalScale;

  const showChordLane = layout.hasChords && height >= 128;
  const showPedalLane = layout.hasPedals && height >= 110;

  const fontSizeBarNum = isUltraTight ? 8.0 * density : (isTight ? 9.0 : 10.0);
  const fontSizeChord = isUltraTight ? 8.5 : (isTight ? 10.0 : 11.0);
  const fontSizePedal = isUltraTight ? 8.0 : (isTight ? 9.0 : 10.0);

  // Strict top-to-bottom lane reservation above treble staff:
  // legendBottomY -> (playheadDotY) -> barNumY -> chordY (optional) -> fingeringTopY -> trebleTop
  const legendBottomY = height < 100 ? 0 : (isUltraTight ? 17 : 21);
  const minDotSpace = height < 100 ? 8 * density : (isUltraTight ? 0 : 7);
  const barNumHalfH = fontSizeBarNum * 0.55;
  const barToNextGap = isUltraTight ? 2.0 : 3.0;
  const chordHalfH = fontSizeChord * 0.55;
  const chordToFingGap = isUltraTight ? 2.0 : 3.0;

  const upperReserve = Math.min(isUltraTight ? 0.5 : (isTight ? 1.2 : 2.0), layout.trebleExtension);
  const lowerReserve = Math.min(isUltraTight ? 0.5 : (isTight ? 1.0 : 1.8), layout.bassExtension);

  const pedalReserve = showPedalLane ? (isUltraTight ? 11.5 : 15.0) : 0;
  const bottomPad = isUltraTight ? 3.0 * density : 6.0;

  const barBand = (isUltraTight ? 2.0 : 3.0) + barNumHalfH * 2.0 + barToNextGap;
  const chordBand = showChordLane ? (chordHalfH * 2.0 + chordToFingGap) : 0;

  const estBadgeFont = isUltraTight ? 7.5 * density : (isTight ? 8.5 : 10.5);
  const estBadgeH = estBadgeFont * 1.44 + (isUltraTight ? 2.5 : 5.0);
  const estLhBadgeH = estBadgeFont * 1.44 + (isUltraTight ? 2.5 : 5.5);

  const targetSpacing = Math.min(Math.max(height * (isTight ? 0.038 : 0.041), 5.6), 12.2);
  const availStaff = Math.max(
    1,
    height - (legendBottomY + minDotSpace + barBand + chordBand + estBadgeH) - (estLhBadgeH + pedalReserve + bottomPad)
  );
  const denominator = 10.2 + upperReserve + lowerReserve;
  const lineSpacing = Math.min(targetSpacing, availStaff / denominator);

  const fontSizeBadge = Math.max(7.5 * density, Math.min(11.5, lineSpacing * 0.90));
  const badgeRadius = fontSizeBadge * 0.72;
  const badgeBandH = badgeRadius * 2.0 + (isUltraTight ? 2.5 : 5.5);
  const lhBadgeBandH = badgeRadius * 2.0 + (isUltraTight ? 2.5 : 5.5);

  const staffHeight = lineSpacing * 4.0;
  const ledgerPadTop = upperReserve * lineSpacing;
  const ledgerPadBot = lowerReserve * lineSpacing;
  const totalFixedTop = legendBottomY + minDotSpace + barBand + chordBand + badgeBandH;
  const totalFixedBot = lhBadgeBandH + pedalReserve + bottomPad;

  const maxGapForSpace = Math.max(
    lineSpacing * 2.0,
    height - totalFixedTop - totalFixedBot - ledgerPadTop - ledgerPadBot - staffHeight * 2.0
  );
  const desiredGap = Math.min(height * (isTight ? 0.13 : 0.15), lineSpacing * 5.6);
  const gapBetweenStaves = Math.max(lineSpacing * 2.0, Math.min(desiredGap, maxGapForSpace));
  const totalStaffHeight = staffHeight * 2.0 + gapBetweenStaves;

  const minTrebleTop = totalFixedTop + ledgerPadTop;
  const maxTrebleTop = Math.max(
    minTrebleTop,
    height - totalFixedBot - ledgerPadBot - totalStaffHeight
  );
  const idealTrebleTop = (height - totalStaffHeight) * 0.5 + (totalFixedTop - totalFixedBot) * 0.35;
  const trebleTop = Math.max(minTrebleTop, Math.min(idealTrebleTop, maxTrebleTop));
  const trebleBottom = trebleTop + staffHeight;
  const bassTop = trebleBottom + gapBetweenStaves;
  const bassBottom = bassTop + staffHeight;

  const rhVisualTop = trebleTop - ledgerPadTop;
  const fingeringTopY = rhVisualTop - badgeBandH;
  const chordY = showChordLane ? fingeringTopY - chordToFingGap - chordHalfH : fingeringTopY;
  const barNumY = showChordLane
    ? chordY - chordHalfH - barToNextGap - barNumHalfH
    : fingeringTopY - barToNextGap - barNumHalfH;
  const barNumTop = barNumY - barNumHalfH;
  const playheadDotY = Math.max(4.5, barNumTop - 6.0);
  const dynY = (trebleBottom + bassTop) * 0.5;
  const pedY = height - Math.max(5.5, bottomPad + fontSizePedal * 0.45);

  const playheadFraction = isCompactWidth ? 0.31 : 0.26;
  const playheadX = Math.max(headerWidth + 24, Math.min(width - 28, width * playheadFraction));

  const keySigStartX = headerWidth < 86 ? 38 : 44;
  const maxKeyWidth = Math.max(12, headerWidth - keySigStartX - 22);
  const keySigSpacing = keyCount > 0
    ? Math.min(6.4, Math.max(3.8, maxKeyWidth / keyCount))
    : 0;
  const timeSigX = Math.min(
    headerWidth - 13,
    Math.max(keySigStartX + (keyCount > 0 ? keyCount * keySigSpacing + 6 : 8), headerWidth - 18)
  );

  return {
    width: width,
    height: height,
    isTight: isTight,
    isCompactWidth: isCompactWidth,
    headerWidth: headerWidth,
    beatScale: beatScale,
    playheadX: playheadX,
    lineSpacing: lineSpacing,
    staffHeight: staffHeight,
    gapBetweenStaves: gapBetweenStaves,
    totalStaffHeight: totalStaffHeight,
    trebleTop: trebleTop,
    trebleBottom: trebleBottom,
    bassTop: bassTop,
    bassBottom: bassBottom,
    chordY: chordY,
    barNumY: barNumY,
    legendBottomY: legendBottomY,
    fingeringTopY: fingeringTopY,
    playheadDotY: playheadDotY,
    dynY: dynY,
    pedY: pedY,
    showPedalLane: showPedalLane && pedY > bassBottom + lineSpacing * 1.1,
    showChordLane: showChordLane,
    noteRx: lineSpacing * 0.60,
    noteRy: lineSpacing * 0.44,
    stemHeight: isUltraTight ? lineSpacing * 2.45 : lineSpacing * 2.95,
    fontSizeBarNum: fontSizeBarNum,
    fontSizeChord: fontSizeChord,
    fontSizeBadge: fontSizeBadge,
    fontSizeDynamic: Math.min(gapBetweenStaves * 0.93, Math.max(10.0, Math.min(15.0, lineSpacing * 1.28))),
    fontSizePedal: fontSizePedal,
    fontSizeTimeSig: lineSpacing * 1.85,
    keySigStartX: keySigStartX,
    keySigSpacing: keySigSpacing,
    timeSigX: timeSigX
  };
}

export function yForDiatonicStep(step: number, hand: SheetHand, metrics: SheetStaffMetrics): number {
  if (hand === 'right') {
    return metrics.trebleBottom - (step - TREBLE_BOTTOM_STEP) * (metrics.lineSpacing * 0.5);
  }
  return metrics.bassBottom - (step - BASS_BOTTOM_STEP) * (metrics.lineSpacing * 0.5);
}

export function beatToTimeSec(beat: number, layout: SheetLayoutResult): number {
  const anchorsB = layout.timeAnchorBeats;
  const anchorsT = layout.timeAnchorSecs;
  if (anchorsB.length >= 2 && anchorsB.length === anchorsT.length) {
    if (beat <= anchorsB[0]) {
      const effectiveBpm = Math.max(10, layout.bpm * layout.effectiveTempoScale);
      return Math.max(0, anchorsT[0] + ((beat - anchorsB[0]) * 60.0) / effectiveBpm);
    }
    const lastIdx = anchorsB.length - 1;
    if (beat >= anchorsB[lastIdx]) {
      const effectiveBpm = Math.max(10, layout.bpm * layout.effectiveTempoScale);
      return Math.max(0, anchorsT[lastIdx] + ((beat - anchorsB[lastIdx]) * 60.0) / effectiveBpm);
    }
    const idx = lowerBound(anchorsB, beat);
    if (idx < anchorsB.length && Math.abs(anchorsB[idx] - beat) < 1e-6) {
      return anchorsT[idx];
    }
    const i0 = Math.max(0, idx - 1);
    const i1 = Math.min(lastIdx, i0 + 1);
    const db = anchorsB[i1] - anchorsB[i0];
    if (db > 1e-6) {
      const ratio = (beat - anchorsB[i0]) / db;
      return anchorsT[i0] + ratio * (anchorsT[i1] - anchorsT[i0]);
    }
    return anchorsT[i0];
  }
  const effectiveBpm = Math.max(10, layout.bpm * layout.effectiveTempoScale);
  return Math.max(0, (beat * 60.0) / effectiveBpm);
}

export function timeSecToBeat(timeSec: number, layout: SheetLayoutResult): number {
  const t = Math.max(0, timeSec);
  const anchorsB = layout.timeAnchorBeats;
  const anchorsT = layout.timeAnchorSecs;
  if (anchorsT.length >= 2 && anchorsB.length === anchorsT.length) {
    if (t <= anchorsT[0]) {
      return 0;
    }
    const lastIdx = anchorsT.length - 1;
    if (t >= anchorsT[lastIdx]) {
      const effectiveBpm = Math.max(10, layout.bpm * layout.effectiveTempoScale);
      return Math.min(layout.totalBeats, anchorsB[lastIdx] + ((t - anchorsT[lastIdx]) * effectiveBpm) / 60.0);
    }
    const idx = lowerBound(anchorsT, t);
    if (idx < anchorsT.length && Math.abs(anchorsT[idx] - t) < 1e-6) {
      return anchorsB[idx];
    }
    const i0 = Math.max(0, idx - 1);
    const i1 = Math.min(lastIdx, i0 + 1);
    const dt = anchorsT[i1] - anchorsT[i0];
    if (dt > 1e-6) {
      const ratio = (t - anchorsT[i0]) / dt;
      return Math.max(0, Math.min(layout.totalBeats, anchorsB[i0] + ratio * (anchorsB[i1] - anchorsB[i0])));
    }
    return anchorsB[i0];
  }
  const effectiveBpm = Math.max(10, layout.bpm * layout.effectiveTempoScale);
  return Math.max(0, Math.min(layout.totalBeats, (t * effectiveBpm) / 60.0));
}

export function resolvePlayheadX(
  currentBeat: number,
  metrics: SheetStaffMetrics,
  pages: SheetPages | null
): number {
  if (pages !== null) {
    const inset = (metrics.width - metrics.headerWidth) * 0.08;
    return metrics.headerWidth + inset + (currentBeat - pages.startAt(currentBeat)) * metrics.beatScale;
  }
  return metrics.playheadX;
}

export function beatToWorldX(beat: number, metrics: SheetStaffMetrics): number {
  return beat * metrics.beatScale;
}

export function worldXForMeasure(measureIndex: number, layout: SheetLayoutResult, metrics: SheetStaffMetrics): number {
  if (layout.measures.length === 0) {
    return 0;
  }
  const clamped = Math.max(0, Math.min(layout.measures.length - 1, measureIndex - 1));
  return layout.measures[clamped].startBeat * metrics.beatScale;
}

export function beatToViewportX(
  beat: number,
  currentBeat: number,
  playheadX: number,
  metrics: SheetStaffMetrics
): number {
  return playheadX + (beat - currentBeat) * metrics.beatScale;
}

export function getVisibleSlice(
  layout: SheetLayoutResult,
  metrics: SheetStaffMetrics,
  currentBeat: number,
  playheadX: number
): SheetVisibleSlice {
  const clipMinX = metrics.headerWidth - 4;
  const edgeMarginBeats = 1.6;
  const leftBeat = currentBeat - (playheadX - clipMinX) / metrics.beatScale;
  const rightBeat = currentBeat + (metrics.width - playheadX) / metrics.beatScale;

  const firstMeasureIdx = Math.max(0, lowerBound(layout.measureBarBeats, leftBeat - edgeMarginBeats) - 1);
  const lastMeasureIdx = Math.min(
    layout.measures.length - 1,
    lowerBound(layout.measureBarBeats, rightBeat + edgeMarginBeats)
  );

  const segSearchStart = leftBeat - Math.max(edgeMarginBeats, layout.maxSegmentDuration, 1.8);
  const firstSegmentIdx = lowerBound(layout.segmentStartBeats, segSearchStart);
  const lastSegmentIdx = Math.min(
    layout.segments.length - 1,
    lowerBound(layout.segmentStartBeats, rightBeat + edgeMarginBeats) - 1
  );

  const beamSearchStart = leftBeat - edgeMarginBeats - layout.maxBeamSpanBeats;
  const firstBeamIdx = lowerBound(layout.beamFirstBeats, beamSearchStart);
  const lastBeamIdx = Math.min(
    layout.beams.length - 1,
    lowerBound(layout.beamFirstBeats, rightBeat + edgeMarginBeats) - 1
  );

  const firstRestIdx = lowerBound(layout.restStartBeats, leftBeat - edgeMarginBeats);
  const lastRestIdx = Math.min(
    layout.rests.length - 1,
    lowerBound(layout.restStartBeats, rightBeat + edgeMarginBeats) - 1
  );

  const pedalSearchStart = leftBeat - edgeMarginBeats - layout.maxPedalDuration;
  const firstPedalIdx = lowerBound(layout.pedalStartBeats, pedalSearchStart);
  const lastPedalIdx = Math.min(
    layout.pedalEvents.length - 1,
    lowerBound(layout.pedalStartBeats, rightBeat + edgeMarginBeats) - 1
  );

  const firstDynamicIdx = lowerBound(layout.dynamicBeats, leftBeat - edgeMarginBeats);
  const lastDynamicIdx = Math.min(
    layout.dynamics.length - 1,
    lowerBound(layout.dynamicBeats, rightBeat + edgeMarginBeats) - 1
  );

  const firstChordIdx = lowerBound(layout.chordSymbolBeats, leftBeat - edgeMarginBeats);
  const lastChordIdx = Math.min(
    layout.chordSymbols.length - 1,
    lowerBound(layout.chordSymbolBeats, rightBeat + edgeMarginBeats) - 1
  );

  return {
    leftBeat: leftBeat,
    rightBeat: rightBeat,
    firstMeasureIdx: firstMeasureIdx,
    lastMeasureIdx: lastMeasureIdx,
    firstSegmentIdx: firstSegmentIdx,
    lastSegmentIdx: lastSegmentIdx,
    firstBeamIdx: firstBeamIdx,
    lastBeamIdx: lastBeamIdx,
    firstRestIdx: firstRestIdx,
    lastRestIdx: lastRestIdx,
    firstPedalIdx: firstPedalIdx,
    lastPedalIdx: lastPedalIdx,
    firstDynamicIdx: firstDynamicIdx,
    lastDynamicIdx: lastDynamicIdx,
    firstChordIdx: firstChordIdx,
    lastChordIdx: lastChordIdx
  };
}

/**
 * Pure engraving engine holding precomputed layout state and coordinate hit-testing.
 */
export class SheetEngravingEngine {
  static buildLayout(
    score: SheetScoreData,
    handMode: SheetHandMode = 'both',
    tempoScale: number = 1.0
  ): SheetLayoutResult {
    const safeBpm = Number.isFinite(score.bpm) && score.bpm > 0 ? score.bpm : 120.0;
    const safeTempoScale = Number.isFinite(tempoScale) && tempoScale > 0 ? tempoScale : 1.0;
    const keySharps = resolveKeySignatureSharps(score.keySignature);
    const usesFlats = keySharps < 0;
    const pickup = Math.max(0, score.pickupBeats ?? 0);
    const initialMeter: SheetTimeSignature = {
      numerator: Math.max(1, score.timeSignature.numerator || 4),
      denominator: Math.max(1, score.timeSignature.denominator || 4)
    };
    const changes: SheetTimeSignatureChange[] = (score.timeSignatureChanges ?? []).slice().sort(
      (a: SheetTimeSignatureChange, b: SheetTimeSignatureChange) => a.beat - b.beat
    );

    // Determine totalBeats safely from score or notes
    let maxNoteEnd = 0;
    const sortedNotes: SheetNoteItem[] = score.notes.slice().sort((a: SheetNoteItem, b: SheetNoteItem) => {
      if (a.startBeat !== b.startBeat) {
        return a.startBeat - b.startBeat;
      }
      if (a.hand !== b.hand) {
        return a.hand === 'left' ? -1 : 1;
      }
      return a.midi - b.midi;
    });
    for (let i = 0; i < sortedNotes.length; i++) {
      if (sortedNotes[i].endBeat > maxNoteEnd) {
        maxNoteEnd = sortedNotes[i].endBeat;
      }
    }
    const totalBeats = Math.max(1.0, score.totalBeats || 0, maxNoteEnd);

    // Build time-sync anchors from explicit timestamps on notes/measures when provided
    const anchorMap = new Map<number, number>();
    anchorMap.set(0, 0);
    if (score.measures) {
      for (let i = 0; i < score.measures.length; i++) {
        const m = score.measures[i];
        if (m.startTimeSec !== undefined && Number.isFinite(m.startTimeSec)) {
          anchorMap.set(m.startBeat, m.startTimeSec / safeTempoScale);
        }
        if (m.endBeat !== undefined && m.endTimeSec !== undefined && Number.isFinite(m.endTimeSec)) {
          anchorMap.set(m.endBeat, m.endTimeSec / safeTempoScale);
        }
      }
    }
    for (let i = 0; i < sortedNotes.length; i++) {
      const n = sortedNotes[i];
      if (n.startTimeSec !== undefined && Number.isFinite(n.startTimeSec) && !anchorMap.has(n.startBeat)) {
        anchorMap.set(n.startBeat, n.startTimeSec / safeTempoScale);
      }
    }
    if (score.totalDurationSec !== undefined && Number.isFinite(score.totalDurationSec) && score.totalDurationSec > 0) {
      anchorMap.set(totalBeats, score.totalDurationSec / safeTempoScale);
    }
    const rawAnchorBeats = Array.from(anchorMap.keys()).sort((a: number, b: number) => a - b);
    const timeAnchorBeats: number[] = [];
    const timeAnchorSecs: number[] = [];
    let prevSec = -1;
    for (let i = 0; i < rawAnchorBeats.length; i++) {
      const b = rawAnchorBeats[i];
      const s = anchorMap.get(b) ?? 0;
      if (s >= prevSec) {
        timeAnchorBeats.push(b);
        timeAnchorSecs.push(s);
        prevSec = s;
      }
    }
    const effectiveBpm = Math.max(10, safeBpm * safeTempoScale);
    const totalDurationSec = score.totalDurationSec !== undefined && score.totalDurationSec > 0
      ? score.totalDurationSec / safeTempoScale
      : (totalBeats * 60.0) / effectiveBpm;

    const toTime = (beat: number): number => {
      if (timeAnchorBeats.length >= 2) {
        if (beat <= timeAnchorBeats[0]) {
          return Math.max(0, timeAnchorSecs[0] + ((beat - timeAnchorBeats[0]) * 60.0) / effectiveBpm);
        }
        const last = timeAnchorBeats.length - 1;
        if (beat >= timeAnchorBeats[last]) {
          return Math.max(0, timeAnchorSecs[last] + ((beat - timeAnchorBeats[last]) * 60.0) / effectiveBpm);
        }
        const idx = lowerBound(timeAnchorBeats, beat);
        const i0 = Math.max(0, idx - 1);
        const i1 = Math.min(last, i0 + 1);
        const db = timeAnchorBeats[i1] - timeAnchorBeats[i0];
        if (db > 1e-6) {
          return timeAnchorSecs[i0] + ((beat - timeAnchorBeats[i0]) / db) * (timeAnchorSecs[i1] - timeAnchorSecs[i0]);
        }
        return timeAnchorSecs[i0];
      }
      return Math.max(0, (beat * 60.0) / effectiveBpm);
    };

    // Build measures (preferring explicit score.measures when supplied)
    const measures: SheetMeasureLayout[] = [];
    const measureBarBeats: number[] = [];
    const measureBarNumbers: number[] = [];
    if (score.measures && score.measures.length > 0) {
      const sortedMeasures = score.measures.slice().sort((a: SheetMeasureItem, b: SheetMeasureItem) => a.startBeat - b.startBeat);
      for (let i = 0; i < sortedMeasures.length; i++) {
        const m = sortedMeasures[i];
        const nextBeat = i + 1 < sortedMeasures.length ? sortedMeasures[i + 1].startBeat : totalBeats;
        const endBeat = m.endBeat !== undefined ? m.endBeat : nextBeat;
        const meter = m.timeSignature ?? initialMeter;
        const prevMeter = i > 0 ? measures[i - 1].timeSignature : initialMeter;
        const showTs = i > 0 &&
          (meter.numerator !== prevMeter.numerator || meter.denominator !== prevMeter.denominator);
        measures.push({
          index: m.index > 0 ? m.index : i + 1,
          startBeat: m.startBeat,
          endBeat: Math.max(m.startBeat + 0.25, endBeat),
          startTimeSec: m.startTimeSec !== undefined ? m.startTimeSec / safeTempoScale : toTime(m.startBeat),
          endTimeSec: m.endTimeSec !== undefined ? m.endTimeSec / safeTempoScale : toTime(endBeat),
          barlineBeat: m.startBeat,
          timeSignature: meter,
          showTimeSignature: showTs,
          chordSymbol: m.chordSymbol ?? ''
        });
        measureBarBeats.push(m.startBeat);
        measureBarNumbers.push(measures[measures.length - 1].index);
      }
    } else {
      let changeIdx = 0;
      let beat = pickup;
      let currentMeter: SheetTimeSignature = initialMeter;
      let barLength = beatsPerMeasure(currentMeter);
      let mNum = 1;
      while (beat < totalBeats - 1e-6) {
        let changedHere = false;
        while (changeIdx < changes.length && changes[changeIdx].beat <= beat + 1e-6) {
          currentMeter = changes[changeIdx].timeSignature;
          barLength = Math.max(0.25, beatsPerMeasure(currentMeter));
          changedHere = mNum > 1;
          changeIdx += 1;
        }
        const nextChangeBeat = changeIdx < changes.length ? changes[changeIdx].beat : totalBeats;
        const endBeat = Math.min(beat + barLength, nextChangeBeat, totalBeats);
        measures.push({
          index: mNum,
          startBeat: beat,
          endBeat: Math.max(beat + 0.25, endBeat),
          startTimeSec: toTime(beat),
          endTimeSec: toTime(endBeat),
          barlineBeat: beat,
          timeSignature: currentMeter,
          showTimeSignature: changedHere,
          chordSymbol: ''
        });
        measureBarBeats.push(beat);
        measureBarNumbers.push(mNum);
        mNum += 1;
        beat = endBeat;
        if (beat >= totalBeats - 1e-6) {
          break;
        }
      }
    }

    // Explicit markers map
    const shiftMarkerIds = new Set<string>();
    const crossMarkerIds = new Set<string>();
    const resolvedMarkers: SheetResolvedMarker[] = [];
    const inputMarkers: ReadonlyArray<SheetMarker> = score.markers ?? [];
    for (let i = 0; i < inputMarkers.length; i++) {
      const mk = inputMarkers[i];
      if (mk.noteId) {
        if (mk.type === 'handShift') {
          shiftMarkerIds.add(mk.noteId);
        } else if (mk.type === 'crossHand') {
          crossMarkerIds.add(mk.noteId);
        }
      }
      resolvedMarkers.push({
        type: mk.type,
        beat: mk.beat,
        endBeat: mk.endBeat ?? mk.beat,
        timeSec: mk.timeSec !== undefined ? mk.timeSec / safeTempoScale : toTime(mk.beat),
        hand: mk.hand ?? 'right',
        noteId: mk.noteId ?? '',
        label: mk.label ?? ''
      });
    }

    // Hand position shift detection
    const shifts = detectHandPositionShifts(sortedNotes, handMode);
    shiftMarkerIds.forEach((id: string) => {
      shifts.shiftedNoteIds.add(id);
    });

    // Rolled onset anchor grouping (same hand, rapid arpeggiated cluster within 0.22 beats)
    const rollAnchors = new Map<string, number>();
    const handsArr: ReadonlyArray<SheetHand> = ['left', 'right'];
    for (let h = 0; h < handsArr.length; h++) {
      const hand = handsArr[h];
      const handNotes: SheetNoteItem[] = [];
      for (let i = 0; i < sortedNotes.length; i++) {
        if (sortedNotes[i].hand === hand) {
          handNotes.push(sortedNotes[i]);
        }
      }
      let clusterStart = 0;
      while (clusterStart < handNotes.length) {
        let clusterEnd = clusterStart + 1;
        while (clusterEnd < handNotes.length &&
          handNotes[clusterEnd].startBeat - handNotes[clusterEnd - 1].startBeat <= 0.08 &&
          handNotes[clusterEnd].startBeat - handNotes[clusterStart].startBeat <= 0.22) {
          clusterEnd += 1;
        }
        const count = clusterEnd - clusterStart;
        if (count >= 2) {
          const minStart = handNotes[clusterStart].startBeat;
          const maxStart = handNotes[clusterEnd - 1].startBeat;
          let hasRoll = false;
          for (let k = clusterStart; k < clusterEnd; k++) {
            if (handNotes[k].isRolled === true) {
              hasRoll = true;
              break;
            }
          }
          if (hasRoll || maxStart - minStart > 0.025) {
            const firstBar = lowerBound(measureBarBeats, minStart + 1e-6);
            const lastBar = lowerBound(measureBarBeats, maxStart + 1e-6);
            let minEnd = handNotes[clusterStart].endBeat;
            for (let k = clusterStart + 1; k < clusterEnd; k++) {
              if (handNotes[k].endBeat < minEnd) {
                minEnd = handNotes[k].endBeat;
              }
            }
            let alignedEnd = true;
            for (let k = clusterStart; k < clusterEnd; k++) {
              if (handNotes[k].endBeat - minEnd > 0.35 + 1e-6) {
                alignedEnd = false;
                break;
              }
            }
            if (firstBar === lastBar && alignedEnd) {
              for (let k = clusterStart; k < clusterEnd; k++) {
                rollAnchors.set(handNotes[k].id, minStart);
              }
            }
          }
        }
        clusterStart = clusterEnd;
      }
    }

    // Split notes across barlines & 6/8 mid-bar rule
    const segments: SheetSegment[] = [];
    const crossedHands = new Set<SheetHand>();
    let maxSegmentDuration = 0;

    for (let i = 0; i < sortedNotes.length; i++) {
      const note = sortedNotes[i];
      const safeStart = Math.max(0, note.startBeat);
      const safeEnd = Math.max(safeStart + 0.06, note.endBeat);
      const step = diatonicStepForMidi(note.midi, note.accidental, usesFlats);
      const explicitAcc = normalizeAccidental(note.accidental);
      const isCross = note.isCrossover === true || crossMarkerIds.has(note.id);
      if (isCross) {
        crossedHands.add(note.hand);
      }
      const isShift = shifts.shiftedNoteIds.has(note.id);

      let cursor = safeStart;
      let splitSafety = 0;
      while (cursor < safeEnd - 0.005 && splitSafety < 32) {
        splitSafety += 1;
        const barIdx = lowerBound(measureBarBeats, cursor + 1e-6);
        const barStart = barIdx > 0 ? measureBarBeats[barIdx - 1] : 0;
        let segEnd = barIdx < measureBarBeats.length ? Math.min(measureBarBeats[barIdx], safeEnd) : safeEnd;
        if (cursor - barStart <= 0.02 && segEnd - cursor >= 2.35 && segEnd - cursor <= 2.65) {
          const meterIdx = Math.max(0, barIdx - 1);
          const meter = meterIdx < measures.length ? measures[meterIdx].timeSignature : initialMeter;
          if (meter.numerator === 6 && meter.denominator === 8) {
            segEnd = barStart + 1.5;
          }
        }
        const continuation = cursor > safeStart + 1e-6;
        const rollAnchor = !continuation ? rollAnchors.get(note.id) : undefined;
        const beat = rollAnchor !== undefined ? rollAnchor : cursor;
        const dur = Math.max(0.06, segEnd - cursor);
        const info = classifyDuration(dur);

        segments.push({
          note: note,
          beat: beat,
          endBeat: segEnd,
          step: step,
          rolled: rollAnchor !== undefined,
          continuation: continuation,
          chordStart: 0,
          chordEnd: 0,
          stemUp: false,
          duration: dur,
          durationKind: info.kind,
          isHollow: info.isHollow,
          dotCount: info.dotCount,
          flagCount: info.flagCount,
          headOffset: 0,
          accidentalToDraw: continuation ? null : explicitAcc,
          accidentalOffset: 0,
          ledgerSteps: computeLedgerSteps(step, note.hand),
          nextTie: -1,
          nextCross: -1,
          isHandShift: !continuation && isShift,
          isCrossover: !continuation && isCross
        });
        if (segEnd - beat > maxSegmentDuration) {
          maxSegmentDuration = segEnd - beat;
        }
        cursor = segEnd;
      }
    }

    segments.sort((a: SheetSegment, b: SheetSegment) => {
      if (a.beat !== b.beat) {
        return a.beat - b.beat;
      }
      if (a.note.hand !== b.note.hand) {
        return a.note.hand === 'left' ? -1 : 1;
      }
      return a.step - b.step;
    });

    // Infer accidentals against key signature + active measure state when omitted
    const measureAccState = new Map<string, number>();
    let lastAccBarIdx = -1;
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      if (seg.continuation) {
        continue;
      }
      const barIdx = lowerBound(measureBarBeats, seg.beat + 1e-6);
      if (barIdx !== lastAccBarIdx) {
        measureAccState.clear();
        lastAccBarIdx = barIdx;
      }
      if (seg.accidentalToDraw !== null) {
        const key = `${seg.step}`;
        if (seg.accidentalToDraw === 'sharp') {
          measureAccState.set(key, 1);
        } else if (seg.accidentalToDraw === 'flat') {
          measureAccState.set(key, -1);
        } else if (seg.accidentalToDraw === 'natural') {
          measureAccState.set(key, 0);
        }
        continue;
      }
      const letterIdx = positiveMod(seg.step, 7);
      const expectedByKey = defaultKeyAccidentalForLetter(letterIdx, keySharps);
      const letterBasePcs: ReadonlyArray<number> = [0, 2, 4, 5, 7, 9, 11];
      const expectedMidiPc = positiveMod(letterBasePcs[letterIdx] + expectedByKey, 12);
      const actualPc = positiveMod(Math.round(seg.note.midi), 12);
      let actualAlter = actualPc - expectedMidiPc;
      if (actualAlter > 6) {
        actualAlter -= 12;
      } else if (actualAlter < -6) {
        actualAlter += 12;
      }
      const totalAlter = expectedByKey + actualAlter;
      const stateKey = `${seg.step}`;
      const currentAlter = measureAccState.has(stateKey) ? (measureAccState.get(stateKey) ?? 0) : expectedByKey;
      if (totalAlter !== currentAlter) {
        if (totalAlter === 0) {
          seg.accidentalToDraw = 'natural';
        } else if (totalAlter === 1) {
          seg.accidentalToDraw = 'sharp';
        } else if (totalAlter === -1) {
          seg.accidentalToDraw = 'flat';
        }
        measureAccState.set(stateKey, totalAlter);
      }
    }

    // Chord stacking, stem direction, second-interval head offset, accidental lane staggering
    let start = 0;
    while (start < segments.length) {
      const first = segments[start];
      let end = start + 1;
      while (end < segments.length &&
        Math.abs(segments[end].beat - first.beat) < 1e-6 &&
        segments[end].note.hand === first.note.hand) {
        end += 1;
      }
      let stepSum = 0;
      let minDur = first.endBeat - first.beat;
      for (let i = start; i < end; i++) {
        stepSum += segments[i].step;
        const d = segments[i].endBeat - segments[i].beat;
        if (d < minDur) {
          minDur = d;
        }
      }
      const centerStep = first.note.hand === 'right' ? TREBLE_CENTER_STEP : BASS_CENTER_STEP;
      const stemUp = stepSum < centerStep * (end - start);
      const durInfo = classifyDuration(minDur);
      let lane = 0;
      for (let i = start; i < end; i++) {
        const seg = segments[i];
        seg.chordStart = start;
        seg.chordEnd = end;
        seg.stemUp = stemUp;
        seg.duration = minDur;
        seg.durationKind = durInfo.kind;
        seg.isHollow = durInfo.isHollow;
        seg.dotCount = durInfo.dotCount;
        seg.flagCount = durInfo.flagCount;
        if (i > start && seg.step - segments[i - 1].step === 1 && segments[i - 1].headOffset === 0) {
          seg.headOffset = stemUp ? 0.96 : -0.96;
        }
        if (!seg.continuation && seg.accidentalToDraw !== null) {
          seg.accidentalOffset = Math.min(0, seg.headOffset) - 1.25 - (lane % 3) * 0.9;
          lane += 1;
        }
      }
      start = end;
    }

    // Ties & cross-hand connector links
    const continuations = new Map<string, number>();
    let lastCrossIdx = -1;
    for (let i = segments.length - 1; i >= 0; i--) {
      const seg = segments[i];
      const targetTie = continuations.get(seg.note.id);
      if (targetTie !== undefined) {
        seg.nextTie = targetTie;
        continuations.delete(seg.note.id);
      }
      if (seg.continuation) {
        continuations.set(seg.note.id, i);
      } else if (seg.isCrossover) {
        if (lastCrossIdx >= 0 &&
          segments[lastCrossIdx].note.hand !== seg.note.hand &&
          segments[lastCrossIdx].beat - seg.beat <= 1.6) {
          seg.nextCross = lastCrossIdx;
        }
        lastCrossIdx = i;
      }
    }

    // Treble/bass vertical extension for ledger lines
    let maxTrebleStep = TREBLE_TOP_STEP;
    let minBassStep = BASS_BOTTOM_STEP;
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      if (seg.note.hand === 'right' && seg.step > maxTrebleStep) {
        maxTrebleStep = seg.step;
      }
      if (seg.note.hand === 'left' && seg.step < minBassStep) {
        minBassStep = seg.step;
      }
    }
    const trebleExtension = Math.max(0, maxTrebleStep - TREBLE_TOP_STEP) * 0.5;
    const bassExtension = Math.max(0, BASS_BOTTOM_STEP - minBassStep) * 0.5;

    // Build beam groups (eighth / 16th / 32nd grouped per hand per beat)
    const beamBuckets = new Map<string, number[]>();
    const segmentStartBeats: number[] = [];
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      segmentStartBeats.push(seg.beat);
      if (seg.duration <= 0.62 && i === seg.chordStart) {
        const beatBucket = Math.floor(seg.beat * 1.0001);
        const key = `${seg.note.hand}-${beatBucket}`;
        let list = beamBuckets.get(key);
        if (list === undefined) {
          list = [];
          beamBuckets.set(key, list);
        }
        list.push(i);
      }
    }

    const beams: SheetBeamGroup[] = [];
    beamBuckets.forEach((indices: number[]) => {
      if (indices.length < 2) {
        return;
      }
      const reps: number[] = [];
      let lastBeat = -999;
      for (let i = 0; i < indices.length; i++) {
        const idx = indices[i];
        const b = segmentStartBeats[idx];
        if (b - lastBeat > 0.06) {
          reps.push(idx);
          lastBeat = b;
        }
      }
      if (reps.length < 2) {
        return;
      }
      const hand = segments[reps[0]].note.hand;
      let stepSum = 0;
      let minStep = 999;
      let maxStep = -999;
      let maxFlags = 3;
      for (let i = 0; i < reps.length; i++) {
        const rep = segments[reps[i]];
        const low = segments[rep.chordStart].step;
        const high = segments[rep.chordEnd - 1].step;
        stepSum += (low + high) * 0.5;
        if (low < minStep) {
          minStep = low;
        }
        if (high > maxStep) {
          maxStep = high;
        }
        if (rep.flagCount < maxFlags) {
          maxFlags = rep.flagCount;
        }
      }
      const avgStep = stepSum / reps.length;
      const centerStep = hand === 'right' ? TREBLE_CENTER_STEP : BASS_CENTER_STEP;
      beams.push({
        hand: hand,
        noteIndices: reps,
        firstStartBeat: segmentStartBeats[reps[0]],
        lastStartBeat: segmentStartBeats[reps[reps.length - 1]],
        minStep: minStep,
        maxStep: maxStep,
        stemUp: avgStep < centerStep,
        beamCount: Math.max(1, Math.min(3, maxFlags))
      });
    });

    beams.sort((a: SheetBeamGroup, b: SheetBeamGroup) => {
      if (a.firstStartBeat !== b.firstStartBeat) {
        return a.firstStartBeat - b.firstStartBeat;
      }
      if (a.hand !== b.hand) {
        return a.hand === 'left' ? -1 : 1;
      }
      return a.lastStartBeat - b.lastStartBeat;
    });

    const segmentBeamIndex: number[] = new Array<number>(segments.length).fill(-1);
    const beamFirstBeats: number[] = [];
    let maxBeamSpanBeats = 0;
    for (let bIdx = 0; bIdx < beams.length; bIdx++) {
      const beam = beams[bIdx];
      beamFirstBeats.push(beam.firstStartBeat);
      const span = Math.max(0, beam.lastStartBeat - beam.firstStartBeat);
      if (span > maxBeamSpanBeats) {
        maxBeamSpanBeats = span;
      }
      for (let k = 0; k < beam.noteIndices.length; k++) {
        segmentBeamIndex[beam.noteIndices[k]] = bIdx;
      }
    }

    // Rests
    const rests = buildRestEvents(segments, measures);
    const restStartBeats: number[] = rests.map((r: SheetRestItem) => r.beat);

    // Pedal events
    const pedalEvents: SheetPedalEvent[] = (score.pedalEvents ?? []).slice().sort(
      (a: SheetPedalEvent, b: SheetPedalEvent) => a.startBeat - b.startBeat
    );
    const pedalStartBeats: number[] = [];
    let maxPedalDuration = 0;
    for (let i = 0; i < pedalEvents.length; i++) {
      pedalStartBeats.push(pedalEvents[i].startBeat);
      const span = Math.max(0, pedalEvents[i].endBeat - pedalEvents[i].startBeat);
      if (span > maxPedalDuration) {
        maxPedalDuration = span;
      }
    }

    // Dynamics
    const dynamics: SheetDynamicEvent[] = (score.dynamics ?? []).slice().sort(
      (a: SheetDynamicEvent, b: SheetDynamicEvent) => a.beat - b.beat
    );
    const dynamicBeats: number[] = dynamics.map((d: SheetDynamicEvent) => d.beat);

    // Chord symbols above treble staff (explicit -> measure -> note -> auto-detected)
    const chordMap = new Map<number, SheetChordAnnotation>();
    const rawChords: ReadonlyArray<SheetChordSymbol> = score.chordSymbols ?? [];
    for (let i = 0; i < rawChords.length; i++) {
      const c = rawChords[i];
      if (c.symbol.trim().length > 0) {
        chordMap.set(Math.round(c.beat * 100) / 100, {
          beat: c.beat,
          timeSec: c.timeSec !== undefined ? c.timeSec / safeTempoScale : toTime(c.beat),
          symbol: c.symbol.trim()
        });
      }
    }
    for (let i = 0; i < measures.length; i++) {
      const m = measures[i];
      const key = Math.round(m.startBeat * 100) / 100;
      if (m.chordSymbol.trim().length > 0 && !chordMap.has(key)) {
        chordMap.set(key, {
          beat: m.startBeat,
          timeSec: m.startTimeSec,
          symbol: m.chordSymbol.trim()
        });
      }
    }
    for (let i = 0; i < sortedNotes.length; i++) {
      const n = sortedNotes[i];
      if (n.chordSymbol && n.chordSymbol.trim().length > 0) {
        const key = Math.round(n.startBeat * 100) / 100;
        if (!chordMap.has(key)) {
          chordMap.set(key, {
            beat: n.startBeat,
            timeSec: toTime(n.startBeat),
            symbol: n.chordSymbol.trim()
          });
        }
      }
    }
    // Auto-detect chords at simultaneous >= 3-note attacks when no explicit chord symbols supplied
    if (chordMap.size === 0 && sortedNotes.length >= 3) {
      let s = 0;
      let lastAutoBeat = -10;
      while (s < sortedNotes.length) {
        const beat = sortedNotes[s].startBeat;
        let e = s + 1;
        const midis: number[] = [sortedNotes[s].midi];
        while (e < sortedNotes.length && Math.abs(sortedNotes[e].startBeat - beat) <= 0.08) {
          midis.push(sortedNotes[e].midi);
          e += 1;
        }
        if (midis.length >= 3 && beat - lastAutoBeat >= 0.95) {
          const detected = detectChordSymbol(midis, keySharps);
          if (detected !== null) {
            chordMap.set(Math.round(beat * 100) / 100, {
              beat: beat,
              timeSec: toTime(beat),
              symbol: detected
            });
            lastAutoBeat = beat;
          }
        }
        s = e;
      }
    }

    const chordSymbols: SheetChordAnnotation[] = Array.from(chordMap.values()).sort(
      (a: SheetChordAnnotation, b: SheetChordAnnotation) => a.beat - b.beat
    );
    const chordSymbolBeats: number[] = chordSymbols.map((c: SheetChordAnnotation) => c.beat);

    return {
      scoreId: score.id,
      bpm: safeBpm,
      effectiveTempoScale: safeTempoScale,
      keySignature: score.keySignature,
      keySharps: keySharps,
      timeSignature: initialMeter,
      timeSignatureChanges: changes,
      pickupBeats: pickup,
      totalBeats: totalBeats,
      totalDurationSec: totalDurationSec,
      segments: segments,
      segmentStartBeats: segmentStartBeats,
      segmentBeamIndex: segmentBeamIndex,
      maxSegmentDuration: maxSegmentDuration,
      beams: beams,
      beamFirstBeats: beamFirstBeats,
      maxBeamSpanBeats: maxBeamSpanBeats,
      rests: rests,
      restStartBeats: restStartBeats,
      measures: measures,
      measureBarBeats: measureBarBeats,
      measureBarNumbers: measureBarNumbers,
      pedalEvents: pedalEvents,
      pedalStartBeats: pedalStartBeats,
      maxPedalDuration: maxPedalDuration,
      dynamics: dynamics,
      dynamicBeats: dynamicBeats,
      chordSymbols: chordSymbols,
      chordSymbolBeats: chordSymbolBeats,
      markers: resolvedMarkers,
      shifts: shifts,
      crossedHands: crossedHands,
      trebleExtension: trebleExtension,
      bassExtension: bassExtension,
      hasChords: chordSymbols.length > 0,
      hasPedals: pedalEvents.length > 0,
      timeAnchorBeats: timeAnchorBeats,
      timeAnchorSecs: timeAnchorSecs
    };
  }

  /**
   * Computes exact barline X position avoiding collisions with downbeat notes,
   * accidentals, and rolled arpeggio waves.
   */
  static resolveBarlineX(
    measureBarBeat: number,
    layout: SheetLayoutResult,
    metrics: SheetStaffMetrics,
    currentBeat: number,
    playheadX: number
  ): BarlinePlacement {
    const downbeat = beatToViewportX(measureBarBeat, currentBeat, playheadX, metrics);
    let right = downbeat - metrics.lineSpacing;
    let left = right - 3.0 * metrics.lineSpacing;
    let idx = lowerBound(layout.segmentStartBeats, measureBarBeat - 1.0);
    while (idx < layout.segments.length && layout.segmentStartBeats[idx] < measureBarBeat + 0.5) {
      const seg = layout.segments[idx];
      const noteX = beatToViewportX(seg.beat, currentBeat, playheadX, metrics);
      if (noteX < downbeat - 0.001) {
        left = Math.max(left, noteX + metrics.noteRx + 2.0);
      } else {
        const leftEdge = Math.min(seg.headOffset - 0.95, seg.accidentalOffset - 0.6);
        const inset = seg.rolled ? leftEdge - 0.9 : leftEdge - 0.1;
        right = Math.min(right, noteX + inset * metrics.lineSpacing);
      }
      idx += 1;
    }
    const crowded = left > right;
    return {
      x: crowded ? downbeat : right,
      crowded: crowded
    };
  }

  /**
   * Maps a viewport tap coordinate (x, y) to playback beat, or null if outside
   * the interactive grand staff region.
   */
  static hitTestBeat(
    x: number,
    y: number,
    layout: SheetLayoutResult,
    metrics: SheetStaffMetrics,
    currentBeat: number,
    pages: SheetPages | null = null
  ): number | null {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return null;
    }
    if (x < 0 || x > metrics.width || y < 0 || y > metrics.height) {
      return null;
    }
    // Reject taps directly inside the sticky clef header gutter
    if (x < metrics.headerWidth * 0.85) {
      return null;
    }
    const playheadX = resolvePlayheadX(currentBeat, metrics, pages);
    const beat = currentBeat + (x - playheadX) / metrics.beatScale;
    return Math.max(0, Math.min(layout.totalBeats, beat));
  }

  /**
   * Maps a viewport tap coordinate (x, y) directly to playback time in seconds,
   * or null if outside the interactive grand staff area.
   */
  static hitTestTime(
    x: number,
    y: number,
    layout: SheetLayoutResult,
    metrics: SheetStaffMetrics,
    currentTimeSec: number,
    pages: SheetPages | null = null
  ): number | null {
    const currentBeat = timeSecToBeat(currentTimeSec, layout);
    const targetBeat = SheetEngravingEngine.hitTestBeat(x, y, layout, metrics, currentBeat, pages);
    if (targetBeat === null) {
      return null;
    }
    return beatToTimeSec(targetBeat, layout);
  }
}
