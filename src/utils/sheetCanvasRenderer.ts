/**
 * HiDPI 2D Canvas renderer for static 640px SheetMusicView tiles.
 *
 * Replaces ~3,000+ live SVG DOM nodes inside `.sheet-motion-layer` with 6–7
 * static GPU-cached Canvas bitmaps so Chrome Blink skips per-frame SVG DOM
 * Layerize (~1.14ms/frame -> ~0.1–0.2ms/frame) and Paint on dense scores like
 * Liszt's *La Campanella*.
 *
 * Automatically falls back to `SheetSvgTile` when Canvas 2D / `Path2D` is
 * unavailable (e.g. Node fake-DOM tests).
 */

import type {
  DynamicEvent,
  Hand,
  HandPracticeMode,
  NoteBadgeMode,
  NoteEvent,
  SongDefinition,
  TimeSignature,
} from '../types/piano';
import {
  drawBravuraDynamicCanvas,
  drawBravuraTimeSigCanvas,
  TIME_SIG_DEN_OFFSET_Y,
  TIME_SIG_INLINE_SCALE,
  TIME_SIG_NUM_OFFSET_Y,
  drawBravuraGlyphCanvas,
  drawArpeggioCanvas,
  accidentalGlyph,
  flagGlyph,
  noteheadGlyph,
  PEDAL_FONT_FAMILY,
  livePedalBracket,
} from './bravuraSmufl';
import { formatChordSymbolDisplay } from './chordSymbol';
import { getBeatsPerMeasure } from './musicTheory';
import {
  buildTiePath,
  fillBeamQuad,
  computeLedgerLines,
  FINGERING_CENTER_RATIO,
  FINGERING_FONT_FAMILY,
  simplifyDisplayDynamics,
  sheetMeter,
  PIANO_BEAM,
  staffStepToY,
  STAFF_STEP_PX,
  type AccidentalSymbol,
  type BeamSegment,
} from './sheetEngraving';

export const SHEET_TREBLE_TOP_Y = 62;
export const SHEET_BASS_TOP_Y = 154;
export const SHEET_BASS_BOTTOM_Y = SHEET_BASS_TOP_Y + 40;
export const SHEET_DYNAMICS_Y = 130;
export const SHEET_RIGHT_PAD = 56;
export const SHEET_TIME_SIG_OFFSET_X = 20;

export interface SheetRenderMeasure {
  beat: number;
  endBeat: number;
  measureNumber: number;
  isPickupStart?: boolean;
  timeSignature: TimeSignature;
  timeSignatureChange?: TimeSignature;
  barX: number;
  ruleX?: number | null;
  sigX?: number;
}

export interface SheetRenderSegment {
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
  headOffsetX: number;
  accidentalOffsetX: number;
}

export interface SheetRenderChord {
  key: string;
  hand: Hand;
  startBeat: number;
  durationBeats: number;
  measureIndex: number;
  beamGroupKey: string | null;
  x: number;
  stemDir: 1 | -1;
  stemX: number;
  stemBaseY: number;
  stemTipY: number;
  hasStem: boolean;
  isHollow: boolean;
  hasDot: boolean;
  flags: 0 | 1 | 2 | 3;
  segments: SheetRenderSegment[];
  hasCrossover: boolean;
  hasShift: boolean;
  isRolled?: boolean;
  arpeggioX?: number;
}

export interface SheetRenderBeam {
  key: string;
  hand: Hand;
  stemDir: 1 | -1;
  primary: BeamSegment;
  secondary: BeamSegment[];
  tertiary?: BeamSegment[];
  chordKeys: Set<string>;
}

export interface SheetRenderSymbol {
  anchorId: string;
  hand: Hand | 'both';
  symbol: string;
  x: number;
  y: number;
  width: number;
}

export interface SheetRenderTempoLabel {
  beat: number;
  label: string;
  x: number;
  y: number;
}

export interface SheetRenderFermata {
  beat: number;
  hand: Hand;
  x: number;
  y: number;
  inverted: boolean;
}

export interface SheetRenderEngravedData {
  displayDynamics?: readonly DynamicEvent[];
  harmony: {
    symbols: SheetRenderSymbol[];
    fontSize: number;
    bottom: number;
  };
  measures: SheetRenderMeasure[];
  beatToX: (beat: number) => number;
  totalWidth: number;
  chords: SheetRenderChord[];
  beams: SheetRenderBeam[];
  beamedChordKeys: Set<string>;
  ties: { id: string; x1: number; y1: number; x2: number; y2: number; hand: Hand; curveDir: 1 | -1 }[];
  crossovers: { id: string; x1: number; y1: number; x2: number; y2: number }[];
  tempoLabels?: SheetRenderTempoLabel[];
  fermatas?: SheetRenderFermata[];
  dynamicYForBeat?: (beat: number) => number;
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

export interface SheetTileCanvasParams {
  song: SongDefinition;
  engraved: SheetRenderEngravedData;
  winMinX: number;
  winMaxX: number;
  tileCssW: number;
  tileCssH: number;
  sheetScale: number;
  handMode: HandPracticeMode;
  noteBadgeMode: NoteBadgeMode;
  showPedal: boolean;
  showDynamics: boolean;
  crossoverTag: string;
  skipHarmonySymbols?: boolean;
  dpr?: number;
  serifFont?: string;
  sansFont?: string;
}

const DEFAULT_SERIF_FONT =
  "'HarmonyOS Sans SC', Georgia, 'Songti SC', serif";
const DEFAULT_SANS_FONT =
  "'HarmonyOS Sans SC', 'HarmonyOS Sans', -apple-system, BlinkMacSystemFont, 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif";
const DASH_BEAT: number[] = [2, 5];
const DASH_CROSSOVER: number[] = [3, 3];
const DASH_EMPTY: number[] = [];

let cachedCanvasSupport: boolean | null = null;
let cachedSerifFont: string | null = null;
let cachedSansFont: string | null = null;

/**
 * Checks whether the current runtime supports HiDPI Canvas 2D + `Path2D` for
 * static sheet music tiles. Returns `false` in Node fake-DOM test harnesses so
 * `SheetMusicView` cleanly falls back to `SheetSvgTile`.
 */
export function canUseSheetCanvasTiles(): boolean {
  if (cachedCanvasSupport !== null) return cachedCanvasSupport;
  if (
    typeof document === 'undefined' ||
    typeof HTMLCanvasElement === 'undefined' ||
    typeof CanvasRenderingContext2D === 'undefined' ||
    typeof Path2D !== 'function'
  ) {
    cachedCanvasSupport = false;
    return false;
  }
  const proto = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>;
  const hasMethods =
    typeof proto.ellipse === 'function' &&
    typeof proto.setLineDash === 'function' &&
    typeof proto.scale === 'function' &&
    typeof proto.setTransform === 'function' &&
    typeof proto.quadraticCurveTo === 'function' &&
    typeof proto.fillText === 'function';
  if (!hasMethods) {
    cachedCanvasSupport = false;
    return false;
  }
  try {
    const probe = document.createElement('canvas');
    cachedCanvasSupport = Boolean(probe && typeof probe.getContext === 'function' && probe.getContext('2d'));
  } catch {
    cachedCanvasSupport = false;
  }
  return cachedCanvasSupport;
}

/**
 * Resolves CSS custom properties `--font-serif` / `--font-sans` because Canvas
 * `ctx.font` cannot parse `var(...)` expressions.
 */
export function resolveSheetFontStacks(): { serif: string; sans: string } {
  if (cachedSerifFont && cachedSansFont) {
    return { serif: cachedSerifFont, sans: cachedSansFont };
  }
  if (typeof window !== 'undefined' && typeof getComputedStyle === 'function' && typeof document !== 'undefined') {
    const cs = getComputedStyle(document.documentElement);
    const s = cs.getPropertyValue('--font-serif').trim();
    const n = cs.getPropertyValue('--font-sans').trim();
    cachedSerifFont = s || DEFAULT_SERIF_FONT;
    cachedSansFont = n || DEFAULT_SANS_FONT;
  } else {
    cachedSerifFont = DEFAULT_SERIF_FONT;
    cachedSansFont = DEFAULT_SANS_FONT;
  }
  return { serif: cachedSerifFont, sans: cachedSansFont };
}

function stepToY(diatonicStep: number, hand: Hand): number {
  return hand === 'right'
    ? staffStepToY(diatonicStep, SHEET_TREBLE_TOP_Y, 'treble', STAFF_STEP_PX)
    : staffStepToY(diatonicStep, SHEET_BASS_TOP_Y, 'bass', STAFF_STEP_PX);
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Renders one static `640px` sheet music tile onto a HiDPI `<canvas>` matching
 * the exact geometry, colors, typography, and painter's order of `SheetSvgTile`.
 */
export function renderSheetTileToCanvas(
  canvas: HTMLCanvasElement,
  params: SheetTileCanvasParams,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof Path2D !== 'function') return;

  const {
    song,
    engraved,
    winMinX,
    winMaxX,
    tileCssW,
    tileCssH,
    sheetScale,
    handMode,
    noteBadgeMode,
    showPedal,
    showDynamics,
    crossoverTag,
  } = params;

  const safeScale = sheetScale > 0 ? sheetScale : 1;
  const rawDpr =
    params.dpr ??
    (typeof window !== 'undefined' && window.devicePixelRatio ? window.devicePixelRatio : 1);
  const dpr = Math.min(Math.max(1, rawDpr), 3);
  const backingW = Math.max(1, Math.round(tileCssW * dpr));
  const backingH = Math.max(1, Math.round(tileCssH * dpr));

  if (canvas.width !== backingW) canvas.width = backingW;
  if (canvas.height !== backingH) canvas.height = backingH;
  if (canvas.style) {
    const wStr = `${tileCssW}px`;
    const hStr = `${tileCssH}px`;
    if (canvas.style.width !== wStr) canvas.style.width = wStr;
    if (canvas.style.height !== hStr) canvas.style.height = hStr;
  }

  const fonts =
    params.serifFont && params.sansFont
      ? { serif: params.serifFont, sans: params.sansFont }
      : resolveSheetFontStacks();

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // 各切片共用整行谱面的纵向渐变，按实际像素铺满，避免缩放后边缘透底。
  const paper = ctx.createLinearGradient(0, 0, 0, backingH);
  paper.addColorStop(0, '#faf7f0');
  paper.addColorStop(1, '#f4ede0');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, backingW, backingH);
  ctx.setTransform(dpr * safeScale, 0, 0, dpr * safeScale, -winMinX * dpr * safeScale, 0);

  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'butt';
  ctx.setLineDash(DASH_EMPTY);

  // 1. Harmony chord symbols (pure borderless editorial text with ♯/♭)
  const { symbols, fontSize: symFontSize } = engraved.harmony;
  if (!params.skipHarmonySymbols && symbols.length > 0) {
    ctx.font = `700 ${symFontSize}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#2b2117';
    for (let i = 0; i < symbols.length; i++) {
      const s = symbols[i];
      const halfW = s.width * 0.5;
      if (s.x + halfW < winMinX - 4 || s.x - halfW > winMaxX + 4) continue;
      ctx.fillText(formatChordSymbolDisplay(s.symbol), s.x, s.y + symFontSize * 0.35);
    }
  }

  ctx.translate(0, engraved.topShift);

  // 2. Continuous grand staff lines (window-clipped)
  const staffEndX = Math.min(winMaxX, engraved.totalWidth - SHEET_RIGHT_PAD + 14);
  const staffStartX = Math.max(0, winMinX);
  if (staffEndX > staffStartX) {
    ctx.strokeStyle = '#3b3832';
    ctx.globalAlpha = 0.68;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const ty = SHEET_TREBLE_TOP_Y + i * 10;
      const by = SHEET_BASS_TOP_Y + i * 10;
      ctx.moveTo(staffStartX, ty);
      ctx.lineTo(staffEndX, ty);
      ctx.moveTo(staffStartX, by);
      ctx.lineTo(staffEndX, by);
    }
    ctx.stroke();
  }

  // 3. Subtle beat guide ticks
  const ticks = engraved.beatTicks;
  ctx.strokeStyle = '#8b8373';
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = 0.6;
  ctx.setLineDash(DASH_BEAT);
  ctx.beginPath();
  for (let i = 0; i < ticks.length; i++) {
    const tx = ticks[i];
    if (tx < winMinX - 2 || tx > winMaxX + 2) continue;
    ctx.moveTo(tx, SHEET_TREBLE_TOP_Y);
    ctx.lineTo(tx, SHEET_BASS_BOTTOM_Y);
  }
  ctx.stroke();
  ctx.setLineDash(DASH_EMPTY);

  // 4. Barlines, measure numbers, and inline time signature changes
  const numY = 14 - engraved.topShift;
  const measures = engraved.measures;
  for (let i = 0; i < measures.length; i++) {
    const m = measures[i];
    const rightEdge = (m.sigX ?? m.barX) + (m.timeSignatureChange ? 36 : 0);
    if (rightEdge < winMinX - 40 || m.barX > winMaxX + 40) continue;
    const bx = m.ruleX ?? m.barX;

    if (m.beat === 0) {
      if (m.measureNumber > 0) {
        ctx.globalAlpha = 1;
        ctx.font = `600 10.5px ${fonts.serif}`;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#786f5e';
        ctx.fillText(String(m.measureNumber), bx + 2, numY);
      }
      continue;
    }

    ctx.strokeStyle = '#2b2823';
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(bx, m.ruleX === null ? SHEET_TREBLE_TOP_Y + 40 : SHEET_TREBLE_TOP_Y);
    ctx.lineTo(bx, m.ruleX === null ? SHEET_BASS_TOP_Y : SHEET_BASS_BOTTOM_Y);
    ctx.stroke();

    const ts = m.timeSignatureChange;
    if (ts) {
      const sigX = m.sigX ?? bx + SHEET_TIME_SIG_OFFSET_X;
      const sigHalfW = Math.max(ts.numerator, ts.denominator) >= 10 ? 15 : 10;
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = '#faf7f0';
      traceRoundedRect(ctx, sigX - sigHalfW, SHEET_TREBLE_TOP_Y - 1, sigHalfW * 2, 42, 2);
      ctx.fill();
      traceRoundedRect(ctx, sigX - sigHalfW, SHEET_BASS_TOP_Y - 1, sigHalfW * 2, 42, 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      for (const top of [SHEET_TREBLE_TOP_Y, SHEET_BASS_TOP_Y]) {
        drawBravuraTimeSigCanvas(ctx, ts.numerator, sigX, top + TIME_SIG_NUM_OFFSET_Y, TIME_SIG_INLINE_SCALE, '#1c1d22');
        drawBravuraTimeSigCanvas(ctx, ts.denominator, sigX, top + TIME_SIG_DEN_OFFSET_Y, TIME_SIG_INLINE_SCALE, '#1c1d22');
      }
    }

    if (m.measureNumber > 0) {
      ctx.globalAlpha = 1;
      ctx.font = `600 10.5px ${fonts.serif}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#786f5e';
      ctx.fillText(String(m.measureNumber), bx + 4, numY);
    }
  }

  // 5. Final double barline
  const finalBarX = engraved.beatToX(song.totalBeats);
  if (finalBarX >= winMinX - 20 && finalBarX <= winMaxX + 20) {
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#1c1d22';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(finalBarX - 5, SHEET_TREBLE_TOP_Y);
    ctx.lineTo(finalBarX - 5, SHEET_BASS_BOTTOM_Y);
    ctx.stroke();

    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(finalBarX, SHEET_TREBLE_TOP_Y);
    ctx.lineTo(finalBarX, SHEET_BASS_BOTTOM_Y);
    ctx.stroke();
  }

  // 6. Sustain pedal markings
  if (showPedal && song.pedalEvents.length > 0) {
    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = '#70695c';
    ctx.lineWidth = 1.1;
    const py = engraved.pedalY;
    for (let i = 0; i < song.pedalEvents.length; i++) {
      const p = song.pedalEvents[i];
      const x1 = engraved.beatToX(p.startBeat);
      const x2 = engraved.beatToX(p.endBeat);
      if (x2 < winMinX - 8 || x1 > winMaxX + 8) continue;
      const { showLabel, start, end: lineEnd } = livePedalBracket(x1, x2);
      if (showLabel) {
        ctx.font = `italic 700 11px ${PEDAL_FONT_FAMILY}`;
        ctx.fillStyle = '#70695c';
        ctx.textAlign = 'left';
        ctx.fillText('Ped.', x1 + 1, py + 1.5);
      }
      ctx.beginPath();
      ctx.moveTo(start, py + 2);
      ctx.lineTo(lineEnd, py + 2);
      ctx.lineTo(lineEnd, py - 5);
      ctx.stroke();
    }
  }

  // 7. Dynamic markings (Bravura SMuFL)
  if (showDynamics && song.dynamics.length > 0) {
    const displayDynamics = engraved.displayDynamics ?? simplifyDisplayDynamics(
      song.dynamics,
      getBeatsPerMeasure(sheetMeter(song.timeSignature)),
    );
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#2f2d28';
    ctx.font = `italic 700 14px ${fonts.serif}`;
    ctx.textAlign = 'center';
    for (let i = 0; i < displayDynamics.length; i++) {
      const d = displayDynamics[i];
      const dx = engraved.beatToX(d.beat);
      if (dx < winMinX - 40 || dx > winMaxX + 40) continue;
      const dy = engraved.dynamicYForBeat?.(d.beat) ?? SHEET_DYNAMICS_Y;
      if (!drawBravuraDynamicCanvas(ctx, d.marking, dx, dy, { scale: 0.62, fill: '#2f2d28' })) {
        ctx.fillText(d.marking, dx, dy);
      }
    }
  }

  // 7b. Expressive tempo labels (rit., a tempo, Presto, ...)
  if (engraved.tempoLabels && engraved.tempoLabels.length > 0) {
    ctx.globalAlpha = 0.94;
    ctx.fillStyle = '#7c4314';
    ctx.font = `italic 700 11.5px ${fonts.serif}`;
    ctx.textAlign = 'left';
    for (let i = 0; i < engraved.tempoLabels.length; i++) {
      const t = engraved.tempoLabels[i];
      if (t.x < winMinX - 80 || t.x > winMaxX + 40) continue;
      ctx.fillText(t.label, t.x, t.y);
    }
  }

  // 7c. Fermata glyphs (Bravura SMuFL)
  if (engraved.fermatas && engraved.fermatas.length > 0) {
    for (let i = 0; i < engraved.fermatas.length; i++) {
      const f = engraved.fermatas[i];
      if (f.x < winMinX - 24 || f.x > winMaxX + 24) continue;
      ctx.globalAlpha = handMode !== 'both' && handMode !== f.hand ? 0.25 : 0.92;
      drawBravuraGlyphCanvas(ctx, f.inverted ? 'fermataBelow' : 'fermataAbove', f.x, f.y, {
        scale: 0.78,
        centerX: true,
        fill: '#1c1d22',
      });
    }
  }

  // 8. Crossover handoff connectors
  if (engraved.crossovers.length > 0) {
    ctx.strokeStyle = '#9333ea';
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = 1.3;
    ctx.setLineDash(DASH_CROSSOVER);
    ctx.beginPath();
    for (let i = 0; i < engraved.crossovers.length; i++) {
      const cx = engraved.crossovers[i];
      if (Math.max(cx.x1, cx.x2) < winMinX - 16 || Math.min(cx.x1, cx.x2) > winMaxX + 16) continue;
      const midX = (cx.x1 + cx.x2) * 0.5;
      const midY = (cx.y1 + cx.y2) * 0.5;
      ctx.moveTo(cx.x1, cx.y1);
      ctx.quadraticCurveTo(midX + 10, midY, cx.x2, cx.y2);
    }
    ctx.stroke();
    ctx.setLineDash(DASH_EMPTY);
  }

  // 9. Tie arcs across barlines
  if (engraved.ties.length > 0) {
    ctx.strokeStyle = '#1c1d22';
    ctx.globalAlpha = 0.82;
    ctx.lineWidth = 1.35;
    for (let i = 0; i < engraved.ties.length; i++) {
      const tie = engraved.ties[i];
      if (Math.max(tie.x1, tie.x2) < winMinX - 8 || Math.min(tie.x1, tie.x2) > winMaxX + 8) continue;
      ctx.stroke(new Path2D(buildTiePath(tie.x1, tie.y1, tie.x2, tie.y2, tie.curveDir, 4)));
    }
  }

  // 10. Beams (vertical-edged parallelograms matching stem width)
  const beams = engraved.beams;
  if (beams.length > 0) {
    ctx.fillStyle = '#1d1f26';
    for (let i = 0; i < beams.length; i++) {
      const b = beams[i];
      if (b.primary.x2 < winMinX - 24 || b.primary.x1 > winMaxX + 24) continue;
      ctx.globalAlpha = handMode !== 'both' && handMode !== b.hand ? 0.25 : 0.96;
      fillBeamQuad(ctx, b.primary, PIANO_BEAM.primary, 0.65);

      for (let j = 0; j < b.secondary.length; j++) {
        fillBeamQuad(ctx, b.secondary[j], PIANO_BEAM.secondary, 0.65);
      }
      for (const third of b.tertiary ?? []) fillBeamQuad(ctx, third, PIANO_BEAM.tertiary, 0.65);
    }
  }

  // 11. Note chords, stems, flags, ledger lines, accidentals, dots, crossover pills, shift rings, badges
  const chords = engraved.chords;
  const beamedChordKeys = engraved.beamedChordKeys;
  const badgeFontFamily = noteBadgeMode === 'finger' ? FINGERING_FONT_FAMILY : fonts.sans;

  for (let i = 0; i < chords.length; i++) {
    const chord = chords[i];
    if (chord.x < winMinX - 48 || chord.x > winMaxX + 48) continue;

    const isMuted = handMode !== 'both' && handMode !== chord.hand;
    const isBeamed = beamedChordKeys.has(chord.key);
    ctx.globalAlpha = isMuted ? 0.24 : 1;

    // Stem
    if (chord.hasStem) {
      ctx.strokeStyle = '#1d1f26';
      ctx.lineWidth = 1.3;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(chord.stemX, chord.stemBaseY);
      ctx.lineTo(chord.stemX, chord.stemTipY);
      ctx.stroke();
    }

    // Un-beamed flags (Bravura SMuFL)
    if (!isBeamed && chord.flags >= 1) {
      const flagName = flagGlyph(chord.flags, chord.stemDir);
      drawBravuraGlyphCanvas(ctx, flagName, chord.stemX - 0.6, chord.stemTipY, { scale: 1, fill: '#1d1f26' });
    }

    // Vertical wavy arpeggio sign for rolled chords
    if (chord.isRolled && chord.arpeggioX !== undefined && chord.segments.length >= 2) {
      let minY = Infinity;
      let maxY = -Infinity;
      for (let sIdx = 0; sIdx < chord.segments.length; sIdx++) {
        const sy = chord.segments[sIdx].y;
        if (sy < minY) minY = sy;
        if (sy > maxY) maxY = sy;
      }
      drawArpeggioCanvas(ctx, chord.arpeggioX, minY, maxY, '#1d1f26');
    }

    // Noteheads, ledger lines, accidentals, dots
    const clef = chord.hand === 'right' ? 'treble' : 'bass';
    for (let sIdx = 0; sIdx < chord.segments.length; sIdx++) {
      const seg = chord.segments[sIdx];
      const nx = chord.x + seg.headOffsetX;
      const ny = seg.y;

      const ledgers = computeLedgerLines(seg.diatonicStep, clef);
      if (ledgers.length > 0) {
        ctx.strokeStyle = '#2b2823';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        for (let li = 0; li < ledgers.length; li++) {
          const ly = stepToY(ledgers[li], chord.hand);
          ctx.moveTo(nx - 9.5, ly);
          ctx.lineTo(nx + 9.5, ly);
        }
        ctx.stroke();
      }

      if (seg.accidentalSymbol) {
        const accGlyph = accidentalGlyph(seg.accidentalSymbol);
        drawBravuraGlyphCanvas(ctx, accGlyph, nx + seg.accidentalOffsetX, ny, {
          scale: 0.82,
          centerX: true,
          fill: '#1c1d22',
        });
      }

      const headGlyph = noteheadGlyph(chord.isHollow, chord.hasStem);
      drawBravuraGlyphCanvas(ctx, headGlyph, nx, ny, {
        scale: headGlyph === 'noteheadWhole' ? 0.92 : 1,
        centerX: true,
        fill: '#1c1d22',
      });

      if (chord.hasDot) {
        const dotY = ny % 10 === 8 || ny % 10 === 2 ? ny - 3 : ny;
        drawBravuraGlyphCanvas(ctx, 'augmentationDot', nx + 9.5, dotY, {
          scale: 0.95,
          centerX: true,
          fill: '#1c1d22',
        });
      }
    }

    const layout = engraved.chordLayouts.get(chord.key) ?? {
      badgeLines: [],
      badgeAnchorY: chord.hand === 'right' ? SHEET_TREBLE_TOP_Y - 12 : SHEET_BASS_BOTTOM_Y + 15,
      crossoverY: chord.hand === 'right' ? SHEET_TREBLE_TOP_Y - 30 : SHEET_BASS_BOTTOM_Y + 30,
    };

    // Crossover pill
    if (chord.hasCrossover && !isMuted) {
      traceRoundedRect(ctx, chord.x - 11.5, layout.crossoverY - 6.5, 23, 12, 6);
      ctx.fillStyle = '#f5f3ff';
      ctx.fill();
      ctx.strokeStyle = 'rgba(147, 51, 234, 0.58)';
      ctx.lineWidth = 0.95;
      ctx.stroke();
      ctx.fillStyle = '#7e22ce';
      ctx.font = `700 7.5px ${fonts.sans}`;
      ctx.textAlign = 'center';
      ctx.fillText(crossoverTag, chord.x, layout.crossoverY + 2.2);
    }

    // Note / finger / solfege / jianpu badge + shift ring
    const { badgeLines, badgeAnchorY } = layout;
    if (noteBadgeMode !== 'none' && badgeLines.length > 0) {
      const isShiftFinger = noteBadgeMode === 'finger' && chord.hasShift;
      const baseY =
        chord.hand === 'right'
          ? badgeAnchorY - (badgeLines.length - 1) * engraved.badgeLineGap
          : badgeAnchorY;
      if (isShiftFinger) {
        const topCenterY = baseY - engraved.badgeFontSize * FINGERING_CENTER_RATIO;
        const botCenterY = baseY + (badgeLines.length - 1) * engraved.badgeLineGap - engraved.badgeFontSize * FINGERING_CENTER_RATIO;
        ctx.fillStyle = '#f0fdfa';
        ctx.strokeStyle = '#0d9488';
        ctx.lineWidth = 1.15;
        if (badgeLines.length === 1 && badgeLines[0].length <= 1) {
          ctx.beginPath();
          ctx.arc(chord.x, topCenterY, 7.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          const capR = 6.7;
          const capH = (botCenterY - topCenterY) + capR * 2;
          traceRoundedRect(ctx, chord.x - capR, topCenterY - capR, capR * 2, capH, capR);
          ctx.fill();
          ctx.stroke();
        }
      }

      ctx.fillStyle = isShiftFinger ? '#115e59' : '#4b463d';
      ctx.font = `700 ${engraved.badgeFontSize}px ${badgeFontFamily}`;
      ctx.textAlign = 'center';
      for (let li = 0; li < badgeLines.length; li++) {
        ctx.fillText(badgeLines[li], chord.x, baseY + li * engraved.badgeLineGap);
      }
    }
  }

  ctx.globalAlpha = 1;
}

export interface ActiveOverlayRangeItem {
  x1: number;
  x2: number;
}

/**
 * Computes a tight clamped horizontal bounding box `[bx0, bx1]` covering all
 * active chords, pedals, and dynamics within `[clampMinX, clampMaxX]` so the
 * dynamic SVG active-note overlay stays tiny instead of spanning the full score.
 */
export function computeActiveOverlayBounds(
  activeChords: ReadonlyArray<{ x: number }>,
  activePedals: ReadonlyArray<ActiveOverlayRangeItem>,
  activeDynamics: ReadonlyArray<{ dx: number }>,
  clampMinX: number,
  clampMaxX: number,
): { bx0: number; bx1: number } | null {
  let minX = Infinity;
  let maxX = -Infinity;

  for (let i = 0; i < activeChords.length; i++) {
    const cx = activeChords[i].x;
    if (cx - 48 < minX) minX = cx - 48;
    if (cx + 48 > maxX) maxX = cx + 48;
  }
  for (let i = 0; i < activePedals.length; i++) {
    const p = activePedals[i];
    if (p.x1 - 8 < minX) minX = p.x1 - 8;
    if (p.x2 + 8 > maxX) maxX = p.x2 + 8;
  }
  for (let i = 0; i < activeDynamics.length; i++) {
    const dx = activeDynamics[i].dx;
    if (dx - 24 < minX) minX = dx - 24;
    if (dx + 24 > maxX) maxX = dx + 24;
  }

  if (!Number.isFinite(minX) || !Number.isFinite(maxX)) return null;
  const bx0 = Math.max(clampMinX, Math.floor(minX));
  const bx1 = Math.min(clampMaxX, Math.ceil(maxX));
  if (bx1 <= bx0) return null;
  return { bx0, bx1 };
}
