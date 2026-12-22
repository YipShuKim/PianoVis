import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import type {
  PlaybackSnapshot,
  TimeSignature,
  TimeSignatureChange,
} from '../types/piano';
import type {
  DrumNotePlan,
  DrumPieceId,
  DrumSongDefinition,
  DrumVisualizerSettings,
} from '../types/drums';
import { useAppPreferences } from '../i18n';
import { DRUM_PIECE_META } from '../utils/drumSticking';
import {
  formatTempoMarking,
  getBeatsPerMeasure,
} from '../utils/musicTheory';
import {
  STAFF_STEP_PX,
  buildStemFlagPath,
  classifyDurationBeats,
  computeBeamGroupGeometry,
  getMeasureBeamUnit,
  normalizeTimeSignatureChanges,
  sameTimeSignature,
} from '../utils/sheetEngraving';

export interface DrumSheetMusicViewProps {
  song: DrumSongDefinition;
  plans: DrumNotePlan[];
  snapshot: PlaybackSnapshot;
  settings: DrumVisualizerSettings;
  theme?: 'dark' | 'light';
  language?: 'zh' | 'en';
  onSeekBeat?: (beat: number) => void;
}

type DrumVoice = 'hands' | 'feet';
type NoteheadKind = 'oval' | 'x' | 'circled-x' | 'diamond' | 'crossed-circle';

interface DrumNotationSpec {
  step: number; // diatonic step (treble F5 = 10, E5 = 9, D5 = 8, C5 = 7, B4 = 6, A4 = 5, G4 = 4, F4 = 3, D4 = 1)
  head: NoteheadKind;
  voice: DrumVoice;
  ledgerSteps?: readonly number[];
  openCircleAbove?: boolean;
}

const STEP = STAFF_STEP_PX; // 5px per diatonic step -> 10px between adjacent staff lines
const BASE_STAFF_TOP_Y = 42; // 5th line (F5 = step 10)
const STAFF_HEIGHT = 40; // 4 spaces * 10px
const HANDS_STEM_LEN = 25;
const FEET_STEM_LEN = 24;

// Standard PAS 5-Line Drumset Notation Mapping
const DRUM_PAS_MAP: Readonly<Record<DrumPieceId, DrumNotationSpec>> = {
  'crash-right': {
    step: 13, // Space above ledger line A5 (B5)
    head: 'circled-x',
    voice: 'hands',
    ledgerSteps: [12],
  },
  'crash-left': {
    step: 12, // First ledger line above staff (A5)
    head: 'circled-x',
    voice: 'hands',
    ledgerSteps: [12],
  },
  'hihat-closed': {
    step: 11, // Space above 5th line (G5)
    head: 'x',
    voice: 'hands',
  },
  'hihat-open': {
    step: 11, // Space above 5th line (G5)
    head: 'x',
    voice: 'hands',
    openCircleAbove: true,
  },
  ride: {
    step: 10, // 5th line (F5)
    head: 'x',
    voice: 'hands',
  },
  'ride-bell': {
    step: 10, // 5th line (F5)
    head: 'diamond',
    voice: 'hands',
  },
  'tom-high': {
    step: 9, // 4th space (E5)
    head: 'oval',
    voice: 'hands',
  },
  'tom-mid': {
    step: 8, // 4th line (D5)
    head: 'oval',
    voice: 'hands',
  },
  snare: {
    step: 7, // 3rd space (C5)
    head: 'oval',
    voice: 'hands',
  },
  rimshot: {
    step: 7, // 3rd space (C5)
    head: 'crossed-circle',
    voice: 'hands',
  },
  'tom-floor': {
    step: 5, // 2nd space (A4)
    head: 'oval',
    voice: 'hands',
  },
  kick: {
    step: 3, // 1st space (F4)
    head: 'oval',
    voice: 'feet',
  },
  'hihat-pedal': {
    step: 1, // Space below 1st line (D4)
    head: 'x',
    voice: 'feet',
  },
};

function stepToBaseY(diatonicStep: number): number {
  return BASE_STAFF_TOP_Y + (10 - diatonicStep) * STEP;
}

interface DrumPalette {
  cardBg: string;
  cardBorder: string;
  cardShadow: string;
  toolbarBg: string;
  toolbarBorder: string;
  legendBg: string;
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
  handR: string;
  handL: string;
  footInk: string;
  accentInk: string;
  ghostInk: string;
  playheadColor: string;
  pillBg: string;
  pillBorder: string;
}

const DARK_PALETTE: DrumPalette = {
  cardBg: 'linear-gradient(180deg, #0d1320 0%, #090e18 100%)',
  cardBorder: 'rgba(245, 158, 11, 0.30)',
  cardShadow: '0 16px 40px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
  toolbarBg: 'rgba(17, 25, 40, 0.92)',
  toolbarBorder: 'rgba(245, 158, 11, 0.18)',
  legendBg: 'rgba(12, 18, 30, 0.92)',
  titleInk: '#f4efe4',
  mutedInk: '#9aa7bd',
  pageBg: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(245, 158, 11, 0.06), transparent 70%)',
  staffLine: 'rgba(226, 216, 196, 0.40)',
  barLine: 'rgba(232, 223, 204, 0.58)',
  ink: '#f1ece1',
  hollowFill: '#0c121e',
  activeInk: '#fbbf24',
  activeHalo: '#f59e0b',
  activeMeasureFill: 'rgba(245, 158, 11, 0.07)',
  measureNum: '#8b97ad',
  measureNumActive: '#fbbf24',
  handR: '#fcd34d',
  handL: '#7dd3fc',
  footInk: '#5eead4',
  accentInk: '#fb923c',
  ghostInk: '#94a3b8',
  playheadColor: '#fbbf24',
  pillBg: 'rgba(255, 255, 255, 0.06)',
  pillBorder: 'rgba(255, 255, 255, 0.12)',
};

const LIGHT_PALETTE: DrumPalette = {
  cardBg: 'linear-gradient(180deg, #fdfbf6 0%, #f5efe2 100%)',
  cardBorder: 'rgba(180, 125, 18, 0.34)',
  cardShadow: '0 12px 32px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.92)',
  toolbarBg: 'rgba(238, 230, 213, 0.85)',
  toolbarBorder: 'rgba(28, 29, 34, 0.12)',
  legendBg: 'rgba(246, 240, 228, 0.95)',
  titleInk: '#231f18',
  mutedInk: '#6b6355',
  pageBg: 'radial-gradient(ellipse 80% 70% at 50% 0%, rgba(255, 255, 255, 0.65), transparent 72%)',
  staffLine: 'rgba(59, 56, 50, 0.54)',
  barLine: 'rgba(43, 40, 35, 0.70)',
  ink: '#1c1d22',
  hollowFill: '#fbf8f1',
  activeInk: '#d97706',
  activeHalo: '#f59e0b',
  activeMeasureFill: 'rgba(217, 119, 6, 0.075)',
  measureNum: '#786f5e',
  measureNumActive: '#b45309',
  handR: '#b45309',
  handL: '#0369a1',
  footInk: '#0f766e',
  accentInk: '#c2410c',
  ghostInk: '#64748b',
  playheadColor: '#d97706',
  pillBg: 'rgba(15, 23, 42, 0.05)',
  pillBorder: 'rgba(15, 23, 42, 0.14)',
};

export interface DrumMeasureSpec {
  measureIndex: number;
  measureNumber: number;
  isPickup?: boolean;
  beat: number;
  endBeat: number;
  timeSignature: TimeSignature;
  timeSignatureChange?: TimeSignature;
}

export function buildDrumMeasures(
  baseTs: TimeSignature,
  changes: TimeSignatureChange[] | undefined,
  pickupBeats: number | undefined,
  totalBeats: number,
): DrumMeasureSpec[] {
  const { startTimeSignature: startTs, inlineChanges: inline } =
    normalizeTimeSignatureChanges(baseTs, changes, totalBeats);

  const measures: DrumMeasureSpec[] = [];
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
      const nextTs: TimeSignature = { numerator: ch.numerator, denominator: ch.denominator };
      if (!sameTimeSignature(currentTs, nextTs)) {
        tsChange = nextTs;
      }
      currentTs = nextTs;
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

interface PositionedDrumHit {
  plan: DrumNotePlan;
  spec: DrumNotationSpec;
  baseY: number;
  showClosedPlus: boolean;
  isGhost: boolean;
  isAccent: boolean;
}

interface DrumVoiceChord {
  key: string;
  voice: DrumVoice;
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
  hits: PositionedDrumHit[];
  stickingLabel: string;
  hasAccent: boolean;
  hasOpenHat: boolean;
  hasClosedPlus: boolean;
}

interface DrumBeamSpan {
  key: string;
  voice: DrumVoice;
  primary: { x1: number; y1: number; x2: number; y2: number };
  secondary: { x1: number; y1: number; x2: number; y2: number }[];
}

interface DrumSystemMeasureLayout {
  spec: DrumMeasureSpec;
  barStartX: number;
  barEndX: number;
  noteStartX: number;
  noteEndX: number;
  numX: number;
  numAnchor: 'start' | 'middle';
  sigX?: number;
  handsEmpty: boolean;
  feetEmpty: boolean;
}

interface EngravedDrumSystem {
  systemIndex: number;
  logicalWidth: number;
  svgHeight: number;
  topShift: number;
  headerEndX: number;
  startBeat: number;
  endBeat: number;
  isFinalSystem: boolean;
  measures: DrumSystemMeasureLayout[];
  chords: DrumVoiceChord[];
  beamedKeys: Set<string>;
  beams: DrumBeamSpan[];
  beatToX: (beat: number) => number;
  xToBeat: (x: number) => number;
}

function estimateHitDurationBeats(
  voiceHits: readonly DrumNotePlan[],
  index: number,
  measureEndBeat: number,
): number {
  const cur = voiceHits[index];
  // Find next distinct onset in the same voice inside this measure
  for (let i = index + 1; i < voiceHits.length; i++) {
    const gap = voiceHits[i].startBeat - cur.startBeat;
    if (gap > 0.03) {
      return Math.min(4, Math.max(0.2, Math.min(gap, measureEndBeat - cur.startBeat)));
    }
  }
  const rem = measureEndBeat - cur.startBeat;
  // Cap trailing single drum stroke nicely to beat/half-beat multiples
  if (rem >= 1.8) return Math.min(2, rem);
  if (rem >= 0.85) return Math.min(1, rem);
  return Math.max(0.25, rem);
}

function engraveDrumSystems(
  song: DrumSongDefinition,
  plans: readonly DrumNotePlan[],
  showSticking: boolean,
  showDynamics: boolean,
  containerWidth: number,
): EngravedDrumSystem[] {
  const measures = buildDrumMeasures(
    song.timeSignature,
    song.timeSignatureChanges,
    song.pickupBeats,
    song.totalBeats,
  );

  // Sort plans chronologically and split into per-measure lists
  const sorted = [...plans].sort(
    (a, b) => a.startBeat - b.startBeat || a.midi - b.midi,
  );

  // Track open -> closed hi-hat transitions to emit subtle '+' closed cue
  const closedAfterOpenIds = new Set<string>();
  let hatWasOpen = false;
  for (const p of sorted) {
    if (p.piece === 'hihat-open') {
      hatWasOpen = true;
    } else if (p.piece === 'hihat-closed' || p.piece === 'hihat-pedal') {
      if (hatWasOpen && p.piece === 'hihat-closed') {
        closedAfterOpenIds.add(p.noteId);
      }
      hatWasOpen = false;
    }
  }

  const plansByMeasure: DrumNotePlan[][] = measures.map(() => []);
  for (const p of sorted) {
    let mIdx = measures.length - 1;
    for (let i = 0; i < measures.length; i++) {
      if (p.startBeat >= measures[i].beat - 1e-6 && p.startBeat < measures[i].endBeat - 1e-6) {
        mIdx = i;
        break;
      }
    }
    plansByMeasure[mIdx].push(p);
  }

  // Responsive system wrapping
  const firstHeaderW = 74;
  const otherHeaderW = 46;
  const targetCardWidth = Math.max(320, containerWidth - 28);
  const maxBarsPerRow = containerWidth < 540 ? 2 : containerWidth < 880 ? 3 : 4;

  const measureWeights = measures.map((m, mIdx) => {
    const mPlans = plansByMeasure[mIdx];
    const onsets = new Set<number>();
    for (const p of mPlans) {
      onsets.add(Math.round(p.startBeat * 100));
    }
    const durBeats = Math.max(0.5, m.endBeat - m.beat);
    const tsExtra = m.timeSignatureChange ? 28 : 0;
    const digitExtra = m.measureNumber >= 100 ? 10 : m.measureNumber >= 10 ? 5 : 0;
    return Math.max(
      durBeats * 48 + 44 + tsExtra + digitExtra,
      onsets.size * 24 + 52 + tsExtra + digitExtra,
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

  const outSystems: EngravedDrumSystem[] = [];
  for (let sysIdx = 0; sysIdx < measureGroups.length; sysIdx++) {
    const mIndices = measureGroups[sysIdx];
    const isFirstSystem = sysIdx === 0;
    const isFinalSystem = sysIdx === measureGroups.length - 1;
    const headerEndX = (isFirstSystem ? firstHeaderW : otherHeaderW) + 6;
    const minContentWidth = mIndices.reduce((acc, idx) => acc + measureWeights[idx], 0);
    const logicalWidth = Math.max(targetCardWidth, Math.ceil(headerEndX + minContentWidth + 18));
    const usableWidth = logicalWidth - headerEndX - 18;
    const weightSum = Math.max(1, minContentWidth);

    const sysMeasures: DrumSystemMeasureLayout[] = [];
    const layoutByIdx = new Map<number, DrumSystemMeasureLayout>();
    let xCursor = headerEndX;

    for (let localIdx = 0; localIdx < mIndices.length; localIdx++) {
      const mIdx = mIndices[localIdx];
      const spec = measures[mIdx];
      const barW = (measureWeights[mIdx] / weightSum) * usableWidth;
      const barStartX = xCursor;
      const barEndX = xCursor + barW;
      const tsExtra = spec.timeSignatureChange ? 26 : 0;
      const mDigits = spec.measureNumber >= 100 ? 3 : spec.measureNumber >= 10 ? 2 : 1;
      const padLeft = 20 + (mDigits - 1) * 5 + tsExtra;
      const padRight = isFinalSystem && mIdx === mIndices[mIndices.length - 1] ? 22 : 14;
      const noteStartX = Math.min(barEndX - 14, barStartX + padLeft);
      const noteEndX = Math.max(noteStartX + 8, barEndX - padRight);

      const mPlans = plansByMeasure[mIdx];
      const handsEmpty = !mPlans.some((p) => (DRUM_PAS_MAP[p.piece]?.voice ?? 'hands') === 'hands');
      const feetEmpty = !mPlans.some((p) => DRUM_PAS_MAP[p.piece]?.voice === 'feet');

      const layout: DrumSystemMeasureLayout = {
        spec,
        barStartX,
        barEndX,
        noteStartX,
        noteEndX,
        numX: barStartX + 2,
        numAnchor: localIdx === 0 ? 'start' : 'middle',
        sigX: spec.timeSignatureChange ? barStartX + 14 : undefined,
        handsEmpty,
        feetEmpty,
      };
      sysMeasures.push(layout);
      layoutByIdx.set(mIdx, layout);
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

    const noteBeatToX = (beat: number, ml: DrumSystemMeasureLayout): number => {
      const dur = Math.max(0.01, ml.spec.endBeat - ml.spec.beat);
      const span = Math.max(12, ml.barEndX - 10 - ml.noteStartX);
      const t = Math.max(0, Math.min(0.96, (beat - ml.spec.beat) / dur));
      return Math.min(ml.noteEndX + 2, ml.noteStartX + t * span);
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

    const chords: DrumVoiceChord[] = [];
    const beams: DrumBeamSpan[] = [];
    const beamedKeys = new Set<string>();

    const buildVoiceForMeasure = (
      mIdx: number,
      ml: DrumSystemMeasureLayout,
      voice: DrumVoice,
      voicePlans: DrumNotePlan[],
    ) => {
      if (voicePlans.length === 0) return;
      const byBeat = new Map<number, { plan: DrumNotePlan; dur: number }[]>();
      for (let i = 0; i < voicePlans.length; i++) {
        const p = voicePlans[i];
        const bk = Math.round(p.startBeat * 100);
        const dur = estimateHitDurationBeats(voicePlans, i, ml.spec.endBeat);
        const list = byBeat.get(bk);
        if (list) list.push({ plan: p, dur });
        else byBeat.set(bk, [{ plan: p, dur }]);
      }

      const stemDir: 1 | -1 = voice === 'hands' ? -1 : 1;
      const beamUnit = getMeasureBeamUnit(ml.spec.timeSignature, true);
      const voiceChords: DrumVoiceChord[] = [];

      for (const [bk, items] of [...byBeat.entries()].sort((a, b) => a[0] - b[0])) {
        const hits: PositionedDrumHit[] = items
          .map(({ plan }) => {
            const spec = DRUM_PAS_MAP[plan.piece] ?? DRUM_PAS_MAP.snare;
            return {
              plan,
              spec,
              baseY: stepToBaseY(spec.step),
              showClosedPlus: closedAfterOpenIds.has(plan.noteId),
              isGhost: Boolean(plan.isGhost || plan.articulation === 'ghost'),
              isAccent: Boolean(plan.isAccent || plan.articulation === 'accent'),
            };
          })
          .sort((a, b) => a.spec.step - b.spec.step);

        const startBeat = hits[0].plan.startBeat;
        const durBeats = Math.min(...items.map((it) => it.dur));
        const { isHollow, hasStem, hasDot, flags } = classifyDurationBeats(durBeats);
        const x = noteBeatToX(startBeat, ml);

        const ys = hits.map((h) => h.baseY);
        const topY = Math.min(...ys);
        const botY = Math.max(...ys);
        const stemX = stemDir === -1 ? x + 5.1 : x - 5.1;
        const stemBaseY = stemDir === -1 ? botY : topY;
        const stemTipY =
          stemDir === -1
            ? Math.min(topY - HANDS_STEM_LEN, BASE_STAFF_TOP_Y - 12)
            : Math.max(botY + FEET_STEM_LEN, BASE_STAFF_TOP_Y + STAFF_HEIGHT + 16);

        const relBeat = Math.max(0, startBeat - ml.spec.beat);
        const beatBucket = Math.floor((relBeat + 1e-6) / beamUnit);
        const beamGroupKey = flags > 0 ? `${voice}:${mIdx}:${beatBucket}` : null;

        // Compact sticking badge: prefer hand R/L or combined R/L, feet RF/LF
        const limbs = Array.from(new Set(hits.map((h) => h.plan.limb)));
        const hasRH = limbs.includes('RH');
        const hasLH = limbs.includes('LH');
        const stickingLabel =
          voice === 'hands'
            ? hasRH && hasLH
              ? 'R/L'
              : hasRH
                ? 'R'
                : 'L'
            : hits[0].plan.limb;

        const chord: DrumVoiceChord = {
          key: `${voice}:${mIdx}:${bk}`,
          voice,
          measureIndex: mIdx,
          startBeat,
          durationBeats: durBeats,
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
          hits,
          stickingLabel,
          hasAccent: hits.some((h) => h.isAccent),
          hasOpenHat: hits.some((h) => h.spec.openCircleAbove),
          hasClosedPlus: hits.some((h) => h.showClosedPlus),
        };
        voiceChords.push(chord);
        chords.push(chord);
      }

      // Compute independent beams per beat bucket for this voice
      const beamGroups = new Map<string, DrumVoiceChord[]>();
      for (const ch of voiceChords) {
        if (!ch.beamGroupKey) continue;
        const list = beamGroups.get(ch.beamGroupKey);
        if (list) list.push(ch);
        else beamGroups.set(ch.beamGroupKey, [ch]);
      }

      for (const [bKey, grp] of beamGroups.entries()) {
        if (grp.length < 2) continue;
        const geom = computeBeamGroupGeometry(
          grp.map((ch) => ({
            x: ch.x,
            stemDir,
            flags: ch.flags,
            noteYs: ch.hits.map((h) => h.baseY),
          })),
          {
            stemLength: voice === 'hands' ? HANDS_STEM_LEN : FEET_STEM_LEN,
            minStemLength: voice === 'hands' ? 20 : 19,
            stemOffsetX: 5.1,
            maxSlope: voice === 'hands' ? 0.08 : 0.04,
            secondaryGap: 4.8,
            stubLength: 8.8,
          },
        );
        // Keep hands beams uniformly high & feet beams uniformly low for PAS legibility
        const extremeTip =
          voice === 'hands'
            ? Math.min(geom.primary.y1, geom.primary.y2, BASE_STAFF_TOP_Y - 14)
            : Math.max(geom.primary.y1, geom.primary.y2, BASE_STAFF_TOP_Y + STAFF_HEIGHT + 18);
        const shiftY =
          voice === 'hands'
            ? extremeTip - Math.min(geom.primary.y1, geom.primary.y2)
            : extremeTip - Math.max(geom.primary.y1, geom.primary.y2);

        for (let i = 0; i < grp.length; i++) {
          grp[i].stemX = geom.stemXs[i];
          grp[i].stemBaseY = geom.stemBaseYs[i];
          grp[i].stemTipY = geom.stemTipYs[i] + shiftY;
          beamedKeys.add(grp[i].key);
        }
        beams.push({
          key: bKey,
          voice,
          primary: {
            x1: geom.primary.x1,
            y1: geom.primary.y1 + shiftY,
            x2: geom.primary.x2,
            y2: geom.primary.y2 + shiftY,
          },
          secondary: geom.secondary.map((sec) => ({
            x1: sec.x1,
            y1: sec.y1 + shiftY,
            x2: sec.x2,
            y2: sec.y2 + shiftY,
          })),
        });
      }
    };

    for (const mIdx of mIndices) {
      const ml = layoutByIdx.get(mIdx)!;
      const mPlans = plansByMeasure[mIdx];
      const handPlans = mPlans.filter((p) => (DRUM_PAS_MAP[p.piece]?.voice ?? 'hands') === 'hands');
      const footPlans = mPlans.filter((p) => DRUM_PAS_MAP[p.piece]?.voice === 'feet');
      buildVoiceForMeasure(mIdx, ml, 'hands', handPlans);
      buildVoiceForMeasure(mIdx, ml, 'feet', footPlans);
    }

    // Dynamic vertical padding so ledger lines, 'o'/'+', '>', and R/L never clip
    let minTopY = BASE_STAFF_TOP_Y - 18;
    let maxBotY = BASE_STAFF_TOP_Y + STAFF_HEIGHT + 24;
    for (const ch of chords) {
      if (ch.voice === 'hands') {
        const extra =
          (showDynamics && ch.hasAccent ? 12 : 0) +
          (ch.hasOpenHat || ch.hasClosedPlus ? 11 : 0) +
          (showSticking ? 13 : 0);
        const topReach = Math.min(ch.stemTipY, ...ch.hits.map((h) => h.baseY)) - extra - 10;
        if (topReach < minTopY) minTopY = topReach;
      } else {
        const extra = (showDynamics && ch.hasAccent ? 11 : 0) + (showSticking ? 13 : 0);
        const botReach = Math.max(ch.stemTipY, ...ch.hits.map((h) => h.baseY)) + extra + 10;
        if (botReach > maxBotY) maxBotY = botReach;
      }
    }

    const topShift = Math.max(12, Math.ceil(16 - minTopY));
    const svgHeight = Math.ceil(maxBotY + topShift + 10);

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
      beatToX,
      xToBeat,
    });
  }

  return outSystems;
}

const NeutralPercussionClef: React.FC<{ x: number; staffTopY: number; color: string }> = ({
  x,
  staffTopY,
  color,
}) => (
  <g>
    <rect x={x} y={staffTopY + 10} width={3.6} height={20} rx={0.6} fill={color} />
    <rect x={x + 6.8} y={staffTopY + 10} width={3.6} height={20} rx={0.6} fill={color} />
  </g>
);

const DrumNoteheadGlyph: React.FC<{
  kind: NoteheadKind;
  cx: number;
  cy: number;
  color: string;
  hollowFill: string;
  isHollow: boolean;
  isGhost: boolean;
}> = ({ kind, cx, cy, color, hollowFill, isHollow, isGhost }) => {
  const scale = isGhost ? 0.8 : 1;

  if (kind === 'x') {
    const r = 4.3 * scale;
    return (
      <g stroke={color} strokeWidth={1.75} strokeLinecap="round">
        <line x1={cx - r} y1={cy - r} x2={cx + r} y2={cy + r} />
        <line x1={cx + r} y1={cy - r} x2={cx - r} y2={cy + r} />
      </g>
    );
  }

  if (kind === 'circled-x') {
    const r = 4.0 * scale;
    return (
      <g>
        <circle cx={cx} cy={cy} r={6.1 * scale} fill={hollowFill} stroke={color} strokeWidth={1.2} />
        <line x1={cx - r} y1={cy - r} x2={cx + r} y2={cy + r} stroke={color} strokeWidth={1.55} strokeLinecap="round" />
        <line x1={cx + r} y1={cy - r} x2={cx - r} y2={cy + r} stroke={color} strokeWidth={1.55} strokeLinecap="round" />
      </g>
    );
  }

  if (kind === 'crossed-circle') {
    const r = 4.3 * scale;
    return (
      <g>
        <circle cx={cx} cy={cy} r={4.6 * scale} fill={hollowFill} stroke={color} strokeWidth={1.45} />
        <line x1={cx - r * 0.72} y1={cy - r * 0.72} x2={cx + r * 0.72} y2={cy + r * 0.72} stroke={color} strokeWidth={1.3} strokeLinecap="round" />
        <line x1={cx + r * 0.72} y1={cy - r * 0.72} x2={cx - r * 0.72} y2={cy + r * 0.72} stroke={color} strokeWidth={1.3} strokeLinecap="round" />
      </g>
    );
  }

  if (kind === 'diamond') {
    const rx = 5.2 * scale;
    const ry = 4.5 * scale;
    return (
      <polygon
        points={`${cx},${cy - ry} ${cx + rx},${cy} ${cx},${cy + ry} ${cx - rx},${cy}`}
        fill={isHollow ? hollowFill : color}
        stroke={color}
        strokeWidth={1.35}
        strokeLinejoin="round"
      />
    );
  }

  return (
    <ellipse
      cx={cx}
      cy={cy}
      rx={5.1 * scale}
      ry={3.8 * scale}
      transform={`rotate(-18 ${cx} ${cy})`}
      fill={isHollow ? hollowFill : color}
      stroke={color}
      strokeWidth={isHollow ? 1.7 : 0.9}
    />
  );
};

interface DrumSystemSvgProps {
  sys: EngravedDrumSystem;
  firstTimeSig: TimeSignature;
  isCurrentSystem: boolean;
  activeBeat: number;
  playheadX: number | null;
  activeIdsKey: string;
  palette: DrumPalette;
  showSticking: boolean;
  showDynamics: boolean;
  lang: 'zh' | 'en';
  canSeek: boolean;
  onSystemClick: (e: React.MouseEvent<SVGSVGElement>, sys: EngravedDrumSystem) => void;
}

const DrumSystemSvg: React.FC<DrumSystemSvgProps> = React.memo(
  ({
    sys,
    firstTimeSig,
    isCurrentSystem,
    activeBeat,
    playheadX,
    activeIdsKey,
    palette,
    showSticking,
    showDynamics,
    lang,
    canSeek,
    onSystemClick,
  }) => {
    const activeIds = useMemo(
      () => new Set(activeIdsKey ? activeIdsKey.split(',') : []),
      [activeIdsKey],
    );

    const staffTop = BASE_STAFF_TOP_Y + sys.topShift;
    const staffBottom = staffTop + STAFF_HEIGHT;
    const endBarX = sys.measures[sys.measures.length - 1]?.barEndX ?? sys.logicalWidth - 18;
    const showInitialTs = sys.systemIndex === 0;

    return (
      <svg
        width="100%"
        viewBox={`0 0 ${sys.logicalWidth} ${sys.svgHeight}`}
        preserveAspectRatio="xMidYMid meet"
        className="drum-sheet-svg"
        role="img"
        aria-label={
          lang === 'en'
            ? `Drum notation system ${sys.systemIndex + 1}`
            : `架子鼓五线谱第 ${sys.systemIndex + 1} 行`
        }
        onClick={(e) => onSystemClick(e, sys)}
        style={{
          display: 'block',
          width: '100%',
          height: 'auto',
          cursor: canSeek ? 'pointer' : 'default',
        }}
      >
        <defs>
          <filter id={`drm-glow-${sys.systemIndex}`} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Active Measure Highlight */}
        {isCurrentSystem &&
          sys.measures.map((ml) => {
            const isActive =
              activeBeat >= ml.spec.beat - 1e-6 && activeBeat < ml.spec.endBeat - 1e-6;
            if (!isActive) return null;
            return (
              <rect
                key={`hl-${ml.spec.measureIndex}`}
                x={ml.barStartX}
                y={staffTop - 16}
                width={Math.max(0, ml.barEndX - ml.barStartX)}
                height={STAFF_HEIGHT + 34}
                rx={4}
                fill={palette.activeMeasureFill}
              />
            );
          })}

        {/* Five Staff Lines */}
        {[0, 1, 2, 3, 4].map((lineIdx) => {
          const ly = staffTop + lineIdx * 10;
          return (
            <line
              key={`sl-${lineIdx}`}
              x1={10}
              x2={endBarX}
              y1={ly}
              y2={ly}
              stroke={palette.staffLine}
              strokeWidth="1.05"
            />
          );
        })}

        {/* Opening Barline & Neutral Percussion Clef */}
        <line
          x1={10}
          x2={10}
          y1={staffTop}
          y2={staffBottom}
          stroke={palette.barLine}
          strokeWidth="1.8"
        />
        <NeutralPercussionClef x={20} staffTopY={staffTop} color={palette.ink} />

        {/* Initial Time Signature (System 0 only, NO key signature per PAS standard) */}
        {showInitialTs && (
          <g
            fill={palette.ink}
            fontFamily="var(--font-serif, Georgia, serif)"
            fontWeight="700"
            fontSize="20"
            textAnchor="middle"
          >
            <text x={50} y={staffTop + 17}>
              {firstTimeSig.numerator}
            </text>
            <text x={50} y={staffTop + 37}>
              {firstTimeSig.denominator}
            </text>
          </g>
        )}

        {/* Barlines, Measure Numbers, Whole Rests & Time Signature Changes */}
        {sys.measures.map((ml, idx) => {
          const isLastInSys = idx === sys.measures.length - 1;
          const showFinalDouble = sys.isFinalSystem && isLastInSys;
          const isBarActive =
            isCurrentSystem &&
            activeBeat >= ml.spec.beat - 1e-6 &&
            activeBeat < ml.spec.endBeat - 1e-6;
          const ts = ml.spec.timeSignatureChange;
          const midX = (ml.noteStartX + ml.noteEndX) * 0.5;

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
                  y={Math.max(12, staffTop - 22)}
                  fontSize="9.6"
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
                  fontSize="19"
                  textAnchor="middle"
                >
                  <text x={ml.sigX} y={staffTop + 17}>
                    {ts.numerator}
                  </text>
                  <text x={ml.sigX} y={staffTop + 37}>
                    {ts.denominator}
                  </text>
                </g>
              )}

              {/* Subtle whole-bar rest if hands or feet voice is silent */}
              {ml.handsEmpty && ml.feetEmpty ? (
                <rect
                  x={midX - 6}
                  y={staffTop + 10}
                  width={12}
                  height={4.8}
                  fill={palette.mutedInk}
                  opacity={0.78}
                />
              ) : ml.handsEmpty ? (
                <rect
                  x={midX - 4.5}
                  y={staffTop + 10}
                  width={9}
                  height={3.6}
                  fill={palette.mutedInk}
                  opacity={0.45}
                />
              ) : null}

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
                    x1={ml.barEndX - 1.5}
                    x2={ml.barEndX - 1.5}
                    y1={staffTop}
                    y2={staffBottom}
                    stroke={palette.ink}
                    strokeWidth="3.2"
                  />
                </g>
              )}
            </g>
          );
        })}

        {/* Dual-Voice Beams & Chords */}
        <g transform={`translate(0, ${sys.topShift})`}>
          {sys.beams.map((beam) => (
            <g key={beam.key}>
              <line
                x1={beam.primary.x1}
                y1={beam.primary.y1}
                x2={beam.primary.x2}
                y2={beam.primary.y2}
                stroke={palette.ink}
                strokeWidth="3.4"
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
                  strokeWidth="2.6"
                  strokeLinecap="butt"
                />
              ))}
            </g>
          ))}

          {sys.chords.map((chord) => {
            const isChordActive =
              isCurrentSystem && chord.hits.some((h) => activeIds.has(h.plan.noteId));
            const strokeColor = isChordActive ? palette.activeInk : palette.ink;
            const isBeamed = sys.beamedKeys.has(chord.key);

            // Compute vertical label stack above beam tip (hands) or below beam tip (feet)
            const topAnchor = Math.min(chord.stemTipY, ...chord.hits.map((h) => h.baseY));
            const botAnchor = Math.max(chord.stemTipY, ...chord.hits.map((h) => h.baseY));
            let upCursor = topAnchor - 5;
            let openHatY: number | null = null;
            let closedPlusY: number | null = null;
            let accentY: number | null = null;
            let stickY: number | null = null;

            if (chord.voice === 'hands') {
              if (chord.hasOpenHat) {
                openHatY = upCursor - 2;
                upCursor -= 10;
              } else if (chord.hasClosedPlus) {
                closedPlusY = upCursor;
                upCursor -= 9.5;
              }
              if (showDynamics && chord.hasAccent) {
                accentY = upCursor - 1;
                upCursor -= 9.5;
              }
              if (showSticking) {
                stickY = upCursor - 1;
              }
            } else {
              let downCursor = botAnchor + 9;
              if (showDynamics && chord.hasAccent) {
                accentY = downCursor;
                downCursor += 9.5;
              }
              if (showSticking) {
                stickY = downCursor;
              }
            }

            return (
              <g key={chord.key}>
                {chord.hasStem && (
                  <line
                    x1={chord.stemX}
                    x2={chord.stemX}
                    y1={chord.stemBaseY}
                    y2={chord.stemTipY}
                    stroke={strokeColor}
                    strokeWidth={isChordActive ? 1.8 : 1.25}
                  />
                )}
                {!isBeamed && chord.flags >= 1 && (
                  <path
                    d={buildStemFlagPath(chord.stemX, chord.stemTipY, chord.stemDir, 1)}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                )}
                {!isBeamed && chord.flags >= 2 && (
                  <path
                    d={buildStemFlagPath(chord.stemX, chord.stemTipY, chord.stemDir, 2)}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="1.7"
                    strokeLinecap="round"
                  />
                )}

                {chord.hits.map((hit) => {
                  const isActive = isCurrentSystem && activeIds.has(hit.plan.noteId);
                  const ny = hit.baseY;
                  const noteColor = isActive
                    ? palette.activeInk
                    : hit.isGhost && showDynamics
                      ? palette.ghostInk
                      : palette.ink;

                  return (
                    <g
                      key={hit.plan.noteId}
                      filter={isActive ? `url(#drm-glow-${sys.systemIndex})` : undefined}
                    >
                      {hit.spec.ledgerSteps?.map((ls) => {
                        const ly = stepToBaseY(ls);
                        return (
                          <line
                            key={ls}
                            x1={chord.x - 9}
                            x2={chord.x + 9}
                            y1={ly}
                            y2={ly}
                            stroke={palette.barLine}
                            strokeWidth="1.1"
                          />
                        );
                      })}
                      {isActive && (
                        <circle
                          cx={chord.x}
                          cy={ny}
                          r={8.2}
                          fill={palette.activeHalo}
                          opacity="0.30"
                        />
                      )}
                      {hit.isGhost && showDynamics && (
                        <g fill={noteColor} fontSize="11" fontWeight="500" textAnchor="middle">
                          <text x={chord.stemDir === 1 ? chord.x - 10.4 : chord.x - 8.2} y={ny + 3.4}>(</text>
                          <text x={chord.stemDir === -1 ? chord.x + 10.6 : chord.x + 8.2} y={ny + 3.4}>)</text>
                        </g>
                      )}
                      <DrumNoteheadGlyph
                        kind={hit.spec.head}
                        cx={chord.x}
                        cy={ny}
                        color={noteColor}
                        hollowFill={palette.hollowFill}
                        isHollow={chord.isHollow && hit.spec.head === 'oval'}
                        isGhost={hit.isGhost && showDynamics}
                      />
                      {chord.hasDot && hit.spec.head !== 'x' && (
                        <circle
                          cx={chord.x + 8.5}
                          cy={hit.spec.step % 2 === 0 ? ny - 2.4 : ny}
                          r={1.7}
                          fill={noteColor}
                        />
                      )}
                    </g>
                  );
                })}

                {/* Open Hi-Hat 'o' & Closed '+' */}
                {openHatY !== null && (
                  <circle
                    cx={chord.x}
                    cy={openHatY}
                    r={2.8}
                    fill="none"
                    stroke={isChordActive ? palette.activeInk : palette.ink}
                    strokeWidth={1.2}
                  />
                )}
                {closedPlusY !== null && (
                  <text
                    x={chord.x}
                    y={closedPlusY + 2}
                    fontSize="10.5"
                    fontWeight="700"
                    fill={palette.mutedInk}
                    textAnchor="middle"
                  >
                    +
                  </text>
                )}

                {/* Accent '>' */}
                {accentY !== null && (
                  <path
                    d={`M ${chord.x - 4} ${accentY - 2.6} L ${chord.x + 4} ${accentY} L ${chord.x - 4} ${accentY + 2.6}`}
                    fill="none"
                    stroke={isChordActive ? palette.activeInk : palette.accentInk}
                    strokeWidth={1.35}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Sticking Label ('R' / 'L' / 'RF' / 'LF') */}
                {stickY !== null && (
                  <text
                    x={chord.x}
                    y={stickY + 2.5}
                    fontSize={chord.voice === 'hands' ? '8.8' : '7.8'}
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    fontWeight="700"
                    fill={
                      chord.voice === 'feet'
                        ? palette.footInk
                        : chord.stickingLabel === 'L'
                          ? palette.handL
                          : palette.handR
                    }
                    textAnchor="middle"
                  >
                    {chord.stickingLabel}
                  </text>
                )}
              </g>
            );
          })}
        </g>

        {/* Live Playhead Cursor */}
        {isCurrentSystem && playheadX !== null && (
          <g pointerEvents="none">
            <line
              x1={playheadX}
              x2={playheadX}
              y1={Math.max(4, staffTop - 20)}
              y2={Math.min(sys.svgHeight - 4, staffBottom + 24)}
              stroke={palette.playheadColor}
              strokeWidth="2.1"
              opacity="0.92"
            />
            <polygon
              points={`${playheadX - 4.5},${Math.max(2, staffTop - 22)} ${playheadX + 4.5},${Math.max(2, staffTop - 22)} ${playheadX},${Math.max(8, staffTop - 15)}`}
              fill={palette.playheadColor}
            />
          </g>
        )}
      </svg>
    );
  },
);

DrumSystemSvg.displayName = 'DrumSystemSvg';

const LEGEND_ITEMS: readonly {
  piece: DrumPieceId;
  head: NoteheadKind;
  extra?: string;
  zh: string;
  en: string;
}[] = [
  { piece: 'crash-left', head: 'circled-x', zh: '吊镲', en: 'Crash' },
  { piece: 'hihat-closed', head: 'x', extra: '+', zh: '闭镲', en: 'Closed HH' },
  { piece: 'hihat-open', head: 'x', extra: 'o', zh: '开镲', en: 'Open HH' },
  { piece: 'ride', head: 'x', zh: '叮叮', en: 'Ride' },
  { piece: 'ride-bell', head: 'diamond', zh: '镲帽', en: 'Bell' },
  { piece: 'tom-high', head: 'oval', zh: '高通', en: 'Hi Tom' },
  { piece: 'tom-mid', head: 'oval', zh: '中通', en: 'Mid Tom' },
  { piece: 'snare', head: 'oval', zh: '军鼓', en: 'Snare' },
  { piece: 'rimshot', head: 'crossed-circle', zh: '鼓边', en: 'Cross-Stick' },
  { piece: 'tom-floor', head: 'oval', zh: '落通', en: 'Floor Tom' },
  { piece: 'kick', head: 'oval', zh: '底鼓', en: 'Kick' },
  { piece: 'hihat-pedal', head: 'x', zh: '踩镲踏板', en: 'HH Pedal' },
];

const SCROLL_BUCKET_PX = 200;
const WINDOW_OVERSCAN_PX = 420;
const VIRTUALIZE_MIN_SYSTEMS = 14;

const DrumSheetMusicViewInner: React.FC<DrumSheetMusicViewProps> = ({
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
  const isEn = lang === 'en';
  const palette = activeTheme === 'light' ? LIGHT_PALETTE : DARK_PALETTE;

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const systemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const lastManualScrollRef = useRef(0);
  const [containerWidth, setContainerWidth] = useState(960);
  const [legendOpen, setLegendOpen] = useState(false);
  const [scrollWindow, setScrollWindow] = useState({ bucket: 0, vpHeight: 820 });

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.floor(el.clientWidth);
      if (w > 120) {
        setContainerWidth((prev) => (Math.abs(prev - w) >= 12 ? w : prev));
      }
      const h = Math.floor(el.clientHeight);
      if (h > 100) {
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

  const systems = useMemo(
    () =>
      engraveDrumSystems(
        song,
        plans,
        settings.showSticking,
        settings.showDynamics,
        containerWidth,
      ),
    [song, plans, settings.showSticking, settings.showDynamics, containerWidth],
  );

  const systemGeometry = useMemo(() => {
    const drawWidth = Math.max(280, containerWidth - 28);
    const tops: number[] = [];
    const heights: number[] = [];
    let y = 10;
    for (const sys of systems) {
      const h = Math.max(88, (drawWidth / Math.max(1, sys.logicalWidth)) * sys.svgHeight);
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

  const activeIdsKey = useMemo(() => {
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
    let rowH = systemGeometry.heights[activeSystemIndex] ?? 150;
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
    (e: React.MouseEvent<SVGSVGElement>, sys: EngravedDrumSystem) => {
      if (!onSeekBeat) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0) return;
      const svgX = ((e.clientX - rect.left) / rect.width) * sys.logicalWidth;
      const beat = sys.xToBeat(svgX);
      onSeekBeat(Math.max(0, Math.min(song.totalBeats, beat)));
    },
    [onSeekBeat, song.totalBeats],
  );

  const shouldVirtualize = systems.length > VIRTUALIZE_MIN_SYSTEMS;
  const winMinY = scrollWindow.bucket * SCROLL_BUCKET_PX - WINDOW_OVERSCAN_PX;
  const winMaxY =
    scrollWindow.bucket * SCROLL_BUCKET_PX + scrollWindow.vpHeight + WINDOW_OVERSCAN_PX;

  return (
    <div
      className="guitar-sheet-card drum-sheet-card"
      data-theme={activeTheme}
      style={{
        background: palette.cardBg,
        borderColor: palette.cardBorder,
        boxShadow: palette.cardShadow,
        color: palette.titleInk,
      }}
    >
      {/* Top Toolbar with Metadata & Collapsible PAS Drum Legend Toggle */}
      <div
        className="guitar-sheet-toolbar drum-sheet-toolbar"
        style={{
          background: palette.toolbarBg,
          borderBottomColor: palette.toolbarBorder,
          color: palette.mutedInk,
        }}
      >
        <div className="guitar-sheet-meta">
          <span className="guitar-sheet-title" style={{ color: palette.titleInk }}>
            {isEn ? song.titleEn || song.titleZh : song.titleZh} ·{' '}
            {isEn ? 'PAS Percussion' : 'PAS 架子鼓谱'} ·{' '}
            {song.timeSignature.numerator}/{song.timeSignature.denominator} ·{' '}
            {song.bpm} BPM · {formatTempoMarking(song.tempoMarking, lang)}
          </span>
          <span className="guitar-sheet-hint">
            {isEn ? 'Click any measure to seek' : '点击任意小节跳转播放'}
          </span>
        </div>

        <div className="guitar-sheet-controls">
          <button
            type="button"
            onClick={() => setLegendOpen((v) => !v)}
            aria-expanded={legendOpen}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '3px 10px',
              borderRadius: 999,
              border: `1px solid ${palette.pillBorder}`,
              background: legendOpen ? 'rgba(245, 158, 11, 0.16)' : palette.pillBg,
              color: legendOpen ? palette.activeInk : palette.titleInk,
              fontSize: '0.72rem',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            <BookOpen size={12} />
            <span>{isEn ? 'Key Legend' : '鼓谱图例'}</span>
            {legendOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
        </div>
      </div>

      {/* Collapsible PAS Drum Notation Legend */}
      {legendOpen && (
        <div
          className="drum-sheet-legend"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '6px 10px',
            padding: '7px 14px',
            background: palette.legendBg,
            borderBottom: `1px solid ${palette.toolbarBorder}`,
            fontSize: '0.68rem',
            flexShrink: 0,
          }}
        >
          {LEGEND_ITEMS.map((item) => {
            const meta = DRUM_PIECE_META[item.piece];
            const spec = DRUM_PAS_MAP[item.piece];
            const miniY = 10 - (spec.step - 7) * 0.9;
            return (
              <span
                key={item.piece}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '2px 7px',
                  borderRadius: 999,
                  background: palette.pillBg,
                  border: `1px solid ${palette.pillBorder}`,
                  color: palette.titleInk,
                  whiteSpace: 'nowrap',
                }}
              >
                <svg width={18} height={20} viewBox="0 0 18 20" aria-hidden="true">
                  <line x1={1} x2={17} y1={5} y2={5} stroke={palette.staffLine} strokeWidth={0.7} />
                  <line x1={1} x2={17} y1={9} y2={9} stroke={palette.staffLine} strokeWidth={0.7} />
                  <line x1={1} x2={17} y1={13} y2={13} stroke={palette.staffLine} strokeWidth={0.7} />
                  <DrumNoteheadGlyph
                    kind={item.head}
                    cx={9}
                    cy={Math.max(4, Math.min(16, miniY))}
                    color={meta?.color ?? palette.ink}
                    hollowFill={palette.hollowFill}
                    isHollow={false}
                    isGhost={false}
                  />
                  {item.extra === 'o' && (
                    <circle cx={9} cy={2} r={1.6} fill="none" stroke={palette.titleInk} strokeWidth={0.8} />
                  )}
                </svg>
                <span>{isEn ? item.en : item.zh}</span>
              </span>
            );
          })}
          <span style={{ color: palette.mutedInk, marginLeft: 'auto' }}>
            {isEn ? 'Stems up: Hands · Stems down: Feet · (●) Ghost · > Accent' : '上符干：双手 · 下符干：双脚 · (●) 鬼音 · > 重音'}
          </span>
        </div>
      )}

      {/* Scrollable Multi-System PAS Drum Staff */}
      <div
        ref={scrollRef}
        className="guitar-sheet-scroll drum-sheet-scroll"
        tabIndex={0}
        role="region"
        aria-label={
          isEn
            ? `${song.titleEn} PAS 5-line drum sheet music`
            : `${song.titleZh} 标准 PAS 五线架子鼓谱`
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
          const sysHeight = systemGeometry.heights[idx] ?? 150;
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
              className="guitar-sheet-system drum-sheet-system"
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
                <DrumSystemSvg
                  sys={sys}
                  firstTimeSig={song.timeSignature}
                  isCurrentSystem={isCurrentSystem}
                  activeBeat={isCurrentSystem ? clampedBeat : -1}
                  playheadX={isCurrentSystem ? sys.beatToX(clampedBeat) : null}
                  activeIdsKey={isCurrentSystem ? activeIdsKey : ''}
                  palette={palette}
                  showSticking={settings.showSticking}
                  showDynamics={settings.showDynamics}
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

export const DrumSheetMusicView = React.memo(DrumSheetMusicViewInner);
export default DrumSheetMusicView;
