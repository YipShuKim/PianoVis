/**
 * Standalone types, enums, and WCAG-verified dual-theme contrast palette
 * for the PianoVis HarmonyOS grand staff sheet music module.
 *
 * Intentionally contains zero ArkUI / @kit imports so host Node unit tests
 * can import and verify layout math and contrast ratios directly.
 */

export type SheetHand = 'left' | 'right';
export type SheetHandMode = 'both' | 'left' | 'right';
export type SheetBadgeMode = 'none' | 'finger' | 'solfege' | 'pitch' | 'jianpu';
export type SheetSolfegeSystem = 'fixed' | 'movable';
export type SheetAccidental = 'sharp' | 'flat' | 'natural' | 'double-sharp' | 'double-flat';
export type SheetMarkerType = 'handShift' | 'crossHand' | 'dynamic' | 'pedal' | 'chord' | 'rehearsal';

export interface SheetTimeSignature {
  numerator: number;
  denominator: number;
}

export interface SheetTimeSignatureChange {
  beat: number;
  timeSignature: SheetTimeSignature;
}

export interface SheetKeySignature {
  sharps: number;
  tonic?: string;
  mode?: string;
  label?: string;
}

export interface SheetNoteItem {
  id: string;
  midi: number;
  hand: SheetHand;
  startBeat: number;
  endBeat: number;
  startTimeSec?: number;
  endTimeSec?: number;
  velocity?: number;
  finger?: number;
  accidental?: SheetAccidental | string;
  isCrossover?: boolean;
  isHandShift?: boolean;
  isRolled?: boolean;
  chordSymbol?: string;
  labelOverride?: string;
}

export interface SheetMeasureItem {
  index: number;
  startBeat: number;
  endBeat?: number;
  startTimeSec?: number;
  endTimeSec?: number;
  timeSignature?: SheetTimeSignature;
  chordSymbol?: string;
}

export interface SheetPedalEvent {
  startBeat: number;
  endBeat: number;
  startTimeSec?: number;
  endTimeSec?: number;
  label?: string;
}

export interface SheetDynamicEvent {
  beat: number;
  timeSec?: number;
  marking: string;
}

export interface SheetChordSymbol {
  beat: number;
  timeSec?: number;
  symbol: string;
}

export interface SheetMarker {
  type: SheetMarkerType;
  beat: number;
  endBeat?: number;
  timeSec?: number;
  endTimeSec?: number;
  hand?: SheetHand;
  noteId?: string;
  label?: string;
}

export interface SheetScoreData {
  id: string;
  title?: string;
  bpm: number;
  totalBeats: number;
  totalDurationSec?: number;
  pickupBeats?: number;
  keySignature: SheetKeySignature;
  timeSignature: SheetTimeSignature;
  timeSignatureChanges?: ReadonlyArray<SheetTimeSignatureChange>;
  notes: ReadonlyArray<SheetNoteItem>;
  measures?: ReadonlyArray<SheetMeasureItem>;
  pedalEvents?: ReadonlyArray<SheetPedalEvent>;
  dynamics?: ReadonlyArray<SheetDynamicEvent>;
  chordSymbols?: ReadonlyArray<SheetChordSymbol>;
  markers?: ReadonlyArray<SheetMarker>;
}

export interface SheetOverlayState {
  currentTimeSec: number;
  currentBeat?: number;
  isPlaying?: boolean;
  isActive: boolean;
  handMode?: SheetHandMode;
  badgeMode?: SheetBadgeMode;
  solfegeSystem?: SheetSolfegeSystem;
  showPedal?: boolean;
  showDynamics?: boolean;
  showChordSymbols?: boolean;
  showFingering?: boolean;
  showHandMarkers?: boolean;
  tempoScale?: number;
  handShiftLabel?: string;
  crossHandLabel?: string;
  seekHintLabel?: string;
  activeNoteIds?: ReadonlyArray<string>;
}

export interface SheetContrastPalette {
  isDark: boolean;

  // Paper & chrome
  paperHex: string;
  paperBottomHex: string;
  paperGlowColor: string;
  headerMidColor: string;
  headerClearColor: string;
  borderColor: string;
  vignetteTop: string;
  vignetteBottom: string;
  hollowFillHex: string;

  // Primary & secondary ink (guaranteed >= 4.5:1 against paperHex)
  inkHex: string;
  inkColor: string;
  inkMutedHex: string;
  inkDimColor: string;

  // Staff lines & structural ink
  staffLineHex: string;
  staffLineDimColor: string;
  barLineColor: string;
  endBarThinColor: string;
  endBarThickColor: string;
  leftBarColor: string;
  braceColor: string;
  clefColor: string;
  keySigColor: string;
  timeSigColor: string;
  barNumberHex: string;
  beamColor: string;
  restColor: string;

  // Hand highlight & active colors (guaranteed >= 4.5:1 against paperHex)
  leftHandHex: string;
  leftHandGlowInner: string;
  leftHandGlowOuter: string;
  rightHandHex: string;
  rightHandGlowInner: string;
  rightHandGlowOuter: string;

  // Playhead cursor
  playheadLineColor: string;
  playheadHaloEdge: string;
  playheadHaloMid: string;
  playheadDotColor: string;
  playheadDotGlow: string;

  // Annotations
  chordSymbolHex: string;
  dynamicHex: string;
  pedalHex: string;
  pedalActiveHex: string;

  // Hand position shift (#10B981 teal) & cross-hand (#A855F7 purple)
  shiftAccentHex: string;
  shiftBadgeBgHex: string;
  shiftBadgeTextHex: string;
  crossAccentHex: string;
  crossLineColor: string;
  crossBadgeBgHex: string;
  crossBadgeTextHex: string;

  // Legend & hint chips
  legendBgColor: string;
  legendTextHex: string;
  legendBorderColor: string;
  seekHintBgColor: string;
  seekHintTextHex: string;
  seekHintBorderColor: string;

  // Past-playhead subtle veil
  pastFadeSolid: string;
  pastFadeMid: string;
  pastFadeClear: string;
}

export const LIGHT_SHEET_PALETTE: SheetContrastPalette = {
  isDark: false,
  paperHex: '#FAF7F0',
  paperBottomHex: '#F7F3EA',
  paperGlowColor: 'rgba(255, 255, 255, 0.56)',
  headerMidColor: 'rgba(250, 247, 240, 0.96)',
  headerClearColor: 'rgba(250, 247, 240, 0.0)',
  borderColor: 'rgba(212, 175, 90, 0.36)',
  vignetteTop: 'rgba(28, 25, 23, 0.05)',
  vignetteBottom: 'rgba(28, 25, 23, 0.06)',
  hollowFillHex: '#FAF7F0',

  inkHex: '#1C1917',
  inkColor: 'rgba(28, 25, 23, 0.94)',
  inkMutedHex: '#57534E',
  inkDimColor: 'rgba(28, 25, 23, 0.20)',

  staffLineHex: '#817A74', // [2] Maintain line contrast on both ends of the paper gradient.
  staffLineDimColor: 'rgba(168, 162, 158, 0.34)',
  barLineColor: 'rgba(28, 25, 23, 0.36)',
  endBarThinColor: 'rgba(28, 25, 23, 0.70)',
  endBarThickColor: 'rgba(28, 25, 23, 0.90)',
  leftBarColor: 'rgba(28, 25, 23, 0.82)',
  braceColor: 'rgba(28, 25, 23, 0.88)',
  clefColor: '#1C1917',
  keySigColor: '#1C1917',
  timeSigColor: '#1C1917',
  barNumberHex: '#57534E',
  beamColor: '#1C1917',
  restColor: '#1C1917',

  leftHandHex: '#1D4ED8',
  leftHandGlowInner: 'rgba(29, 78, 216, 0.44)',
  leftHandGlowOuter: 'rgba(29, 78, 216, 0.0)',
  rightHandHex: '#B45309',
  rightHandGlowInner: 'rgba(180, 83, 9, 0.44)',
  rightHandGlowOuter: 'rgba(180, 83, 9, 0.0)',

  playheadLineColor: 'rgba(180, 83, 9, 0.92)',
  playheadHaloEdge: 'rgba(217, 119, 6, 0.0)',
  playheadHaloMid: 'rgba(245, 158, 11, 0.22)',
  playheadDotColor: '#B45309',
  playheadDotGlow: 'rgba(245, 158, 11, 0.36)',

  chordSymbolHex: '#44403C',
  dynamicHex: '#1C1917',
  pedalHex: '#57534E',
  pedalActiveHex: '#92400E',

  shiftAccentHex: '#10B981',
  shiftBadgeBgHex: '#ECFDF5',
  shiftBadgeTextHex: '#065F46',
  crossAccentHex: '#A855F7',
  crossLineColor: 'rgba(168, 85, 247, 0.82)',
  crossBadgeBgHex: '#F5F3FF',
  crossBadgeTextHex: '#6B21A8',

  legendBgColor: 'rgba(250, 247, 240, 0.88)',
  legendTextHex: '#292524',
  legendBorderColor: 'rgba(28, 25, 23, 0.12)',
  seekHintBgColor: 'rgba(255, 255, 255, 0.82)',
  seekHintTextHex: '#44403C',
  seekHintBorderColor: 'rgba(28, 25, 23, 0.12)',

  pastFadeSolid: 'rgba(247, 243, 234, 0.94)',
  pastFadeMid: 'rgba(247, 243, 234, 0.50)',
  pastFadeClear: 'rgba(247, 243, 234, 0.0)'
};

export const DARK_SHEET_PALETTE: SheetContrastPalette = {
  isDark: true,
  paperHex: '#121622',
  paperBottomHex: '#0F131E',
  paperGlowColor: 'rgba(56, 72, 108, 0.16)',
  headerMidColor: 'rgba(18, 22, 34, 0.97)',
  headerClearColor: 'rgba(18, 22, 34, 0.0)',
  borderColor: 'rgba(212, 175, 90, 0.42)',
  vignetteTop: 'rgba(0, 0, 0, 0.24)',
  vignetteBottom: 'rgba(0, 0, 0, 0.28)',
  hollowFillHex: '#121622',

  inkHex: '#F3F4F6',
  inkColor: 'rgba(243, 244, 246, 0.96)',
  inkMutedHex: '#CBD5E1',
  inkDimColor: 'rgba(243, 244, 246, 0.26)',

  staffLineHex: '#73849C', // [2] Match the light palette's minimum contrast.
  staffLineDimColor: 'rgba(71, 85, 105, 0.42)',
  barLineColor: 'rgba(148, 163, 184, 0.45)',
  endBarThinColor: 'rgba(243, 244, 246, 0.72)',
  endBarThickColor: 'rgba(243, 244, 246, 0.92)',
  leftBarColor: 'rgba(243, 244, 246, 0.85)',
  braceColor: 'rgba(243, 244, 246, 0.92)',
  clefColor: '#F3F4F6',
  keySigColor: '#F3F4F6',
  timeSigColor: '#F3F4F6',
  barNumberHex: '#CBD5E1',
  beamColor: '#F3F4F6',
  restColor: '#F3F4F6',

  leftHandHex: '#7DD3FC',
  leftHandGlowInner: 'rgba(125, 211, 252, 0.48)',
  leftHandGlowOuter: 'rgba(125, 211, 252, 0.0)',
  rightHandHex: '#FBBF24',
  rightHandGlowInner: 'rgba(251, 191, 36, 0.48)',
  rightHandGlowOuter: 'rgba(251, 191, 36, 0.0)',

  playheadLineColor: 'rgba(251, 191, 36, 0.95)',
  playheadHaloEdge: 'rgba(251, 191, 36, 0.0)',
  playheadHaloMid: 'rgba(251, 191, 36, 0.22)',
  playheadDotColor: '#FBBF24',
  playheadDotGlow: 'rgba(251, 191, 36, 0.42)',

  chordSymbolHex: '#E2E8F0',
  dynamicHex: '#F3F4F6',
  pedalHex: '#CBD5E1',
  pedalActiveHex: '#FCD34D',

  shiftAccentHex: '#10B981',
  shiftBadgeBgHex: '#064E3B',
  shiftBadgeTextHex: '#6EE7B7',
  crossAccentHex: '#A855F7',
  crossLineColor: 'rgba(192, 132, 252, 0.88)',
  crossBadgeBgHex: '#3B0764',
  crossBadgeTextHex: '#E9D5FF',

  legendBgColor: 'rgba(18, 22, 34, 0.88)',
  legendTextHex: '#F3F4F6',
  legendBorderColor: 'rgba(148, 163, 184, 0.28)',
  seekHintBgColor: 'rgba(30, 41, 59, 0.86)',
  seekHintTextHex: '#E2E8F0',
  seekHintBorderColor: 'rgba(148, 163, 184, 0.28)',

  pastFadeSolid: 'rgba(18, 22, 34, 0.88)',
  pastFadeMid: 'rgba(18, 22, 34, 0.44)',
  pastFadeClear: 'rgba(18, 22, 34, 0.0)'
};

export function resolveSheetContrastPalette(isDark: boolean): SheetContrastPalette {
  return isDark ? DARK_SHEET_PALETTE : LIGHT_SHEET_PALETTE;
}

function srgbChannelToLinear(channel: number): number {
  const normalized = channel / 255.0;
  if (normalized <= 0.03928) {
    return normalized / 12.92;
  }
  return Math.pow((normalized + 0.055) / 1.055, 2.4);
}

/**
 * Computes WCAG 2.1 relative luminance for a `#RRGGBB` hex color.
 */
export function hexRelativeLuminance(hex: string): number {
  const clean = hex.trim().replace('#', '');
  if (clean.length !== 6) {
    return 0;
  }
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return 0;
  }
  return 0.2126 * srgbChannelToLinear(r) +
    0.7152 * srgbChannelToLinear(g) +
    0.0722 * srgbChannelToLinear(b);
}

/**
 * Computes WCAG 2.1 contrast ratio (1.0 .. 21.0) between two `#RRGGBB` colors.
 */
export function computeContrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = hexRelativeLuminance(foregroundHex);
  const l2 = hexRelativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function createEmptySheetScore(id: string = 'empty'): SheetScoreData {
  return {
    id: id,
    title: '',
    bpm: 120,
    totalBeats: 16,
    pickupBeats: 0,
    keySignature: { sharps: 0, tonic: 'C', mode: 'major' },
    timeSignature: { numerator: 4, denominator: 4 },
    notes: [],
    measures: [],
    pedalEvents: [],
    dynamics: [],
    chordSymbols: [],
    markers: []
  };
}
