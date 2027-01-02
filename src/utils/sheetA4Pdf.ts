import {
  A4_MARGIN_X,
  A4_METRONOME_SCALE,
  a4MetaRuns,
  A4_PAGE_HEIGHT,
  A4_PAGE_WIDTH,
  A4_PEDAL_LABEL_WIDTH,
  A4_STAFF_HEIGHT,
  A4_STEP_PX,
  type A4PageLayout,
  type A4ScoreDocument,
  type A4SystemLayout,
} from './sheetA4Layout';
import {
  drawBravuraDynamicCanvas,
  drawBravuraGlyphCanvas,
  drawBravuraGrandBraceCanvas,
  drawBravuraTimeSigCanvas,
  TIME_SIG_DEN_OFFSET_Y,
  TIME_SIG_INITIAL_SCALE,
  TIME_SIG_INLINE_SCALE,
  TIME_SIG_NUM_OFFSET_Y,
  smuflTupletGlyph,
  drawArpeggioCanvas,
  accidentalGlyph,
  flagGlyph,
  noteheadGlyph,
  PEDAL_FONT_FAMILY,
  type SmuflGlyphName,
} from './bravuraSmufl';
import {
  A4_TITLE_LETTER_SPACING_PX,
  DEFAULT_A4_SANS_FONT,
  DEFAULT_A4_SERIF_FONT,
} from './sheetA4Svg';
import { resolveSheetFontStacks } from './sheetCanvasRenderer';
import { formatChordSymbolDisplay } from './chordSymbol';
import {
  BASS_FLAT_STEPS,
  PIANO_BEAM,
  BASS_SHARP_STEPS,
  TREBLE_FLAT_STEPS,
  TREBLE_SHARP_STEPS,
  buildTiePath,
  fillBeamQuad,
  FINGER_LINE_GAP,
  FINGERING_CENTER_RATIO,
  FINGERING_FONT_FAMILY,
  staffStepToY,
} from './sheetEngraving';

function drawAccidentalVectorCanvas(
  ctx: CanvasRenderingContext2D,
  symbol: '♯' | '♭' | '♮',
  x: number,
  y: number,
): void {
  const glyph = accidentalGlyph(symbol);
  drawBravuraGlyphCanvas(ctx, glyph, x, y, { scale: 0.82, centerX: true, fill: '#111111' });
}

// ISO 216 A4 portrait dimensions in PDF points (72 pt/in)
export const PDF_A4_WIDTH_PT = 595.28;
export const PDF_A4_HEIGHT_PT = 841.89;

const DASH_CROSSOVER = [3, 3];
const DASH_EMPTY: number[] = [];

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

function drawSystemOnCanvas(
  ctx: CanvasRenderingContext2D,
  sys: A4SystemLayout,
  doc: A4ScoreDocument,
  serifFont: string,
  sansFont: string,
): void {
  ctx.save();
  ctx.translate(sys.pageX, sys.pageY);
  ctx.scale(sys.scale, sys.scale);
  ctx.translate(0, sys.topPad);

  const sharps = doc.keySignature.sharps;
  const lineEnd = sys.localWidth;
  const badgeFontSize =
    doc.noteBadgeMode === 'finger' ? 9.8 : doc.noteBadgeMode === 'jianpu' ? 9.0 : 8.2;
  const badgeLineGap = doc.noteBadgeMode === 'jianpu' ? 9.8 : doc.noteBadgeMode === 'finger' ? FINGER_LINE_GAP : 9.0;
  const badgeFont = doc.noteBadgeMode === 'finger' ? FINGERING_FONT_FAMILY : sansFont;

  // Grand brace (Bravura SMuFL) + left barline
  drawBravuraGrandBraceCanvas(ctx, -3.5, sys.trebleTopY, sys.bassBottomY, '#111111');
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, sys.trebleTopY);
  ctx.lineTo(0, sys.bassBottomY);
  ctx.stroke();

  // Continuous staff lines
  ctx.strokeStyle = '#262626';
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const ty = sys.trebleTopY + i * 10;
    const by = sys.bassTopY + i * 10;
    ctx.moveTo(0, ty);
    ctx.lineTo(lineEnd, ty);
    ctx.moveTo(0, by);
    ctx.lineTo(lineEnd, by);
  }
  ctx.stroke();

  // Treble & Bass clefs (Bravura SMuFL)
  drawBravuraGlyphCanvas(ctx, 'gClef', sys.clefX + 3, sys.trebleTopY + 30, { scale: 1, fill: '#111111' });
  drawBravuraGlyphCanvas(ctx, 'fClef', sys.clefX + 3, sys.bassTopY + 10, { scale: 1, fill: '#111111' });

  // Key signature (Bravura SMuFL accidentals)
  if (sharps !== 0) {
    const isSharp = sharps > 0;
    const count = Math.min(7, Math.abs(sharps));
    const glyph: '♯' | '♭' = isSharp ? '♯' : '♭';
    const tSteps = isSharp ? TREBLE_SHARP_STEPS : TREBLE_FLAT_STEPS;
    const bSteps = isSharp ? BASS_SHARP_STEPS : BASS_FLAT_STEPS;
    for (let i = 0; i < count; i++) {
      const kx = sys.keySigX + i * 10.5;
      const ty = staffStepToY(tSteps[i], sys.trebleTopY, 'treble', A4_STEP_PX);
      const by = staffStepToY(bSteps[i], sys.bassTopY, 'bass', A4_STEP_PX);
      drawAccidentalVectorCanvas(ctx, glyph, kx, ty);
      drawAccidentalVectorCanvas(ctx, glyph, kx, by);
    }
  }

  // Initial time signature (Bravura SMuFL digits)
  if (sys.showInitialTimeSig) {
    const tx = sys.initialTimeSigX;
    drawBravuraTimeSigCanvas(ctx, sys.initialTimeSig.numerator, tx, sys.trebleTopY + TIME_SIG_NUM_OFFSET_Y, TIME_SIG_INITIAL_SCALE, '#111111');
    drawBravuraTimeSigCanvas(ctx, sys.initialTimeSig.denominator, tx, sys.trebleTopY + TIME_SIG_DEN_OFFSET_Y, TIME_SIG_INITIAL_SCALE, '#111111');
    drawBravuraTimeSigCanvas(ctx, sys.initialTimeSig.numerator, tx, sys.bassTopY + TIME_SIG_NUM_OFFSET_Y, TIME_SIG_INITIAL_SCALE, '#111111');
    drawBravuraTimeSigCanvas(ctx, sys.initialTimeSig.denominator, tx, sys.bassTopY + TIME_SIG_DEN_OFFSET_Y, TIME_SIG_INITIAL_SCALE, '#111111');
  }

  // Barlines, measure numbers, inline time signatures
  for (const m of sys.measures) {
    if (m.showMeasureNumber) {
      ctx.font = `italic 600 10.5px ${serifFont}`;
      ctx.fillStyle = '#444444';
      ctx.textAlign = 'left';
      ctx.fillText(String(m.measureNumber), m.measureNumberX, sys.measureNumberY);
    }
    if (m.isFinalMeasure) {
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(m.endX - 5, sys.trebleTopY);
      ctx.lineTo(m.endX - 5, sys.bassBottomY);
      ctx.stroke();
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(m.endX - 1.5, sys.trebleTopY);
      ctx.lineTo(m.endX - 1.5, sys.bassBottomY);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#1e1e1e';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(m.endX, sys.trebleTopY);
      ctx.lineTo(m.endX, sys.bassBottomY);
      ctx.stroke();
    }
    if (m.timeSignatureChange && m.inlineSigX !== undefined) {
      const ts = m.timeSignatureChange;
      const sx = m.inlineSigX;
      const hw = Math.max(ts.numerator, ts.denominator) >= 10 ? 14 : 9.5;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - hw, sys.trebleTopY - 1, hw * 2, A4_STAFF_HEIGHT + 2);
      ctx.fillRect(sx - hw, sys.bassTopY - 1, hw * 2, A4_STAFF_HEIGHT + 2);
      drawBravuraTimeSigCanvas(ctx, ts.numerator, sx, sys.trebleTopY + TIME_SIG_NUM_OFFSET_Y, TIME_SIG_INLINE_SCALE, '#111111');
      drawBravuraTimeSigCanvas(ctx, ts.denominator, sx, sys.trebleTopY + TIME_SIG_DEN_OFFSET_Y, TIME_SIG_INLINE_SCALE, '#111111');
      drawBravuraTimeSigCanvas(ctx, ts.numerator, sx, sys.bassTopY + TIME_SIG_NUM_OFFSET_Y, TIME_SIG_INLINE_SCALE, '#111111');
      drawBravuraTimeSigCanvas(ctx, ts.denominator, sx, sys.bassTopY + TIME_SIG_DEN_OFFSET_Y, TIME_SIG_INLINE_SCALE, '#111111');
    }
  }

  // Chord symbols (pure borderless editorial text with ♯/♭)
  for (const s of sys.chordSymbols) {
    ctx.font = `700 ${s.fontSize}px ${sansFont}`;
    ctx.fillStyle = '#1a1a1a';
    ctx.textAlign = 'center';
    ctx.fillText(formatChordSymbolDisplay(s.symbol), s.x, s.y + s.fontSize * 0.35);
  }

  // Tempo labels
  if (sys.tempoLabels.length > 0) {
    ctx.font = `italic 700 11.5px ${serifFont}`;
    ctx.fillStyle = '#1f1f1f';
    ctx.textAlign = 'left';
    for (const t of sys.tempoLabels) {
      ctx.fillText(t.label, t.x, t.y);
    }
  }

  // Fermatas (Bravura SMuFL)
  for (const f of sys.fermatas) {
    drawBravuraGlyphCanvas(ctx, f.inverted ? 'fermataBelow' : 'fermataAbove', f.x, f.y, {
      scale: 0.78,
      centerX: true,
      fill: '#111111',
    });
  }

  // Dynamics (Bravura SMuFL with white knockout halo)
  if (sys.dynamics.length > 0) {
    ctx.font = `italic 700 13.5px ${serifFont}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#111111';
    for (const d of sys.dynamics) {
      if (!drawBravuraDynamicCanvas(ctx, d.marking, d.x, d.y, { scale: 0.62, fill: '#111111', haloColor: '#ffffff', haloWidth: 4.8 })) {
        ctx.strokeText(d.marking, d.x, d.y);
        ctx.fillText(d.marking, d.x, d.y);
      }
    }
    ctx.lineJoin = 'miter';
  }

  // Sustain pedals
  if (sys.pedals.length > 0) {
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.05;
    ctx.lineJoin = 'miter';
    for (const p of sys.pedals) {
      if (p.isCompactBracket) {
        ctx.beginPath();
        ctx.moveTo(p.x1, p.y - 5);
        ctx.lineTo(p.x1, p.y + 2);
        ctx.lineTo(p.x2, p.y + 2);
        if (p.hasReleaseHook) ctx.lineTo(p.x2, p.y - 5);
        ctx.stroke();
        continue;
      }
      const lineStart = p.showLabel ? p.x1 + A4_PEDAL_LABEL_WIDTH : p.x1;
      if (p.showLabel) {
        ctx.font = `italic 700 11.5px ${PEDAL_FONT_FAMILY}`;
        ctx.fillStyle = '#222222';
        ctx.textAlign = 'left';
        ctx.fillText('Ped.', p.x1 + 1, p.y + 1.5);
      }
      if (p.x2 > lineStart + 1) {
        ctx.beginPath();
        ctx.moveTo(lineStart, p.y + 2);
        ctx.lineTo(p.x2, p.y + 2);
        if (p.hasReleaseHook) ctx.lineTo(p.x2, p.y - 5);
        ctx.stroke();
      } else if (p.hasReleaseHook) {
        ctx.beginPath();
        ctx.moveTo(p.x2, p.y + 2);
        ctx.lineTo(p.x2, p.y - 5);
        ctx.stroke();
      }
    }
  }

  // Crossovers
  if (sys.crossovers.length > 0) {
    ctx.save();
    ctx.strokeStyle = '#6d28d9';
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = 1.2;
    ctx.setLineDash(DASH_CROSSOVER);
    ctx.beginPath();
    for (const cx of sys.crossovers) {
      const midX = (cx.x1 + cx.x2) * 0.5;
      const midY = (cx.y1 + cx.y2) * 0.5;
      ctx.moveTo(cx.x1, cx.y1);
      ctx.quadraticCurveTo(midX + 10, midY, cx.x2, cx.y2);
    }
    ctx.stroke();
    ctx.setLineDash(DASH_EMPTY);
    ctx.restore();
  }

  // Rests (Bravura SMuFL)
  for (const r of sys.rests) {
    if (r.kind === 'whole') {
      drawBravuraGlyphCanvas(ctx, 'restWhole', r.x, r.y - 10, { scale: 1, centerX: true, fill: '#111111' });
    } else if (r.kind === 'half') {
      drawBravuraGlyphCanvas(ctx, 'restHalf', r.x, r.y, { scale: 1, centerX: true, fill: '#111111' });
    } else {
      const restGlyph: SmuflGlyphName =
        r.kind === 'quarter' ? 'restQuarter' : r.kind === 'eighth' ? 'rest8th' : 'rest16th';
      drawBravuraGlyphCanvas(ctx, restGlyph, r.x, r.y, { scale: 1, centerX: true, fill: '#111111' });
    }
    if (r.hasDot) {
      drawBravuraGlyphCanvas(ctx, 'augmentationDot', r.x + 9.2, r.y - 4.5, { scale: 0.95, centerX: true, fill: '#111111' });
    }
  }

  // Ties
  if (sys.ties.length > 0) {
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1.25;
    for (const tie of sys.ties) {
      ctx.stroke(new Path2D(buildTiePath(tie.x1, tie.y1, tie.x2, tie.y2, tie.curveDir, 3.8)));
    }
  }

  // Beams (vertical-edged parallelograms matching stem width)
  ctx.fillStyle = '#111111';
  for (const b of sys.beams) {
    fillBeamQuad(ctx, b.primary, PIANO_BEAM.primary, 0.625);
    for (const sec of b.secondary) {
      fillBeamQuad(ctx, sec, PIANO_BEAM.secondary, 0.625);
    }
    for (const tert of b.tertiary) {
      fillBeamQuad(ctx, tert, PIANO_BEAM.tertiary, 0.625);
    }
    if (b.tupletLabel) {
      const tupGlyph = smuflTupletGlyph(b.tupletLabel.text);
      if (tupGlyph) {
        drawBravuraGlyphCanvas(ctx, tupGlyph, b.tupletLabel.x, b.tupletLabel.y, { scale: 0.68, centerX: true, fill: '#111111' });
      } else {
        ctx.font = `italic 700 10.5px ${serifFont}`;
        ctx.fillStyle = '#111111';
        ctx.textAlign = 'center';
        ctx.fillText(b.tupletLabel.text, b.tupletLabel.x, b.tupletLabel.y);
      }
    }
  }

  // Chords
  for (const c of sys.chords) {
    if (c.hasStem) {
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(c.stemX, c.stemBaseY);
      ctx.lineTo(c.stemX, c.stemTipY);
      ctx.stroke();
    }
    if (!c.isBeamed && c.flags >= 1) {
      drawBravuraGlyphCanvas(ctx, flagGlyph(c.flags, c.stemDir), c.stemX - 0.6, c.stemTipY, { scale: 1, fill: '#111111' });
    }
    if (c.isRolled && c.arpeggioX !== undefined && c.segments.length >= 2) {
      const ys = c.segments.map((s) => s.y);
      drawArpeggioCanvas(ctx, c.arpeggioX, Math.min(...ys), Math.max(...ys), '#111111');
    }
    if (c.mergedLedgers.length > 0) {
      ctx.strokeStyle = '#1c1c1c';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (const led of c.mergedLedgers) {
        ctx.moveTo(led.x1, led.y);
        ctx.lineTo(led.x2, led.y);
      }
      ctx.stroke();
    }
    for (const seg of c.segments) {
      const nx = c.x + seg.headOffsetX;
      const ny = seg.y;
      if (seg.accidentalSymbol) {
        drawAccidentalVectorCanvas(ctx, seg.accidentalSymbol, nx + seg.accidentalOffsetX, ny);
      }
      const headGlyph = noteheadGlyph(c.isHollow, c.hasStem);
      drawBravuraGlyphCanvas(ctx, headGlyph, nx, ny, {
        scale: headGlyph === 'noteheadWhole' ? 0.92 : 1,
        centerX: true,
        fill: '#111111',
      });
    }
    for (const dot of c.dots) {
      drawBravuraGlyphCanvas(ctx, 'augmentationDot', dot.x, dot.y, { scale: 0.95, centerX: true, fill: '#111111' });
    }

    if (c.hasCrossover) {
      traceRoundedRect(ctx, c.x - 11.5, c.crossoverY - 6.2, 23, 11.6, 5.8);
      ctx.fillStyle = '#f5f3ff';
      ctx.fill();
      ctx.strokeStyle = '#6d28d9';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.font = `700 7.3px ${sansFont}`;
      ctx.fillStyle = '#5b21b6';
      ctx.textAlign = 'center';
      ctx.fillText(doc.crossoverTag, c.x, c.crossoverY + 2.2);
    }

    if (doc.noteBadgeMode !== 'none' && c.badgeLines.length > 0) {
      const isShiftFinger = doc.noteBadgeMode === 'finger' && c.hasShift;
      const baseY =
        c.hand === 'right'
          ? c.badgeAnchorY - (c.badgeLines.length - 1) * badgeLineGap
          : c.badgeAnchorY;
      if (isShiftFinger) {
        const topCenterY = baseY - badgeFontSize * FINGERING_CENTER_RATIO;
        const botCenterY = baseY + (c.badgeLines.length - 1) * badgeLineGap - badgeFontSize * FINGERING_CENTER_RATIO;
        ctx.fillStyle = '#f0fdfa';
        ctx.strokeStyle = '#0f766e';
        ctx.lineWidth = 1.15;
        if (c.badgeLines.length === 1 && c.badgeLines[0].length <= 1) {
          ctx.beginPath();
          ctx.arc(c.x, topCenterY, 7.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          const capR = 6.5;
          const capH = (botCenterY - topCenterY) + capR * 2;
          traceRoundedRect(ctx, c.x - capR, topCenterY - capR, capR * 2, capH, capR);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.font = `700 ${badgeFontSize}px ${badgeFont}`;
      ctx.fillStyle = isShiftFinger ? '#115e59' : '#2f2f2f';
      ctx.textAlign = 'center';
      for (let li = 0; li < c.badgeLines.length; li++) {
        ctx.fillText(c.badgeLines[li], c.x, baseY + li * badgeLineGap);
      }
    }
  }

  ctx.restore();
}

export function renderA4PageToCanvas(
  canvas: HTMLCanvasElement,
  doc: A4ScoreDocument,
  page: A4PageLayout,
  opts?: { dpi?: number; serifFont?: string; sansFont?: string },
): void {
  const dpi = opts?.dpi ?? 280;
  const scale = dpi / 96;
  const wPx = Math.round(A4_PAGE_WIDTH * scale);
  const hPx = Math.round(A4_PAGE_HEIGHT * scale);
  canvas.width = wPx;
  canvas.height = hPx;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const resolved = resolveSheetFontStacks();
  const serifFont = opts?.serifFont ?? resolved.serif ?? DEFAULT_A4_SERIF_FONT;
  const sansFont = opts?.sansFont ?? resolved.sans ?? DEFAULT_A4_SANS_FONT;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, wPx, hPx);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.textBaseline = 'alphabetic';

  // Page 1 title block
  if (page.titleBlock) {
    const tb = page.titleBlock;
    const centerX = A4_PAGE_WIDTH * 0.5;
    ctx.font = `700 25px ${serifFont}`;
    ctx.fillStyle = '#111111';
    ctx.textAlign = 'center';
    if ('letterSpacing' in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
        `${A4_TITLE_LETTER_SPACING_PX}px`;
    }
    ctx.fillText(tb.title, centerX, tb.topY + 24);
    if ('letterSpacing' in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
    }
    let subOffset = 0;
    if (tb.subtitle) {
      ctx.font = `italic 400 12px ${serifFont}`;
      ctx.fillStyle = '#4b4b4b';
      ctx.fillText(tb.subtitle, centerX, tb.topY + 45);
      subOffset = 18;
    }
    const metaY = tb.topY + 48 + subOffset;
    ctx.font = `600 10.5px ${sansFont}`;
    ctx.fillStyle = '#3a3a3a';
    ctx.textAlign = 'left';
    for (const { text, x, glyph } of a4MetaRuns(tb.metaLine, t => ctx.measureText?.(t)?.width)) {
      if (glyph) drawBravuraGlyphCanvas(ctx, glyph, x, metaY - 1.5, { scale: A4_METRONOME_SCALE, fill: '#3a3a3a' });
      else ctx.fillText(text, x, metaY);
    }
    ctx.font = `600 12.5px ${serifFont}`;
    ctx.fillStyle = '#111111';
    ctx.textAlign = 'right';
    ctx.fillText(tb.composer, A4_PAGE_WIDTH - A4_MARGIN_X, metaY);
    ctx.strokeStyle = '#d4d4d4';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(A4_MARGIN_X, tb.ruleY);
    ctx.lineTo(A4_PAGE_WIDTH - A4_MARGIN_X, tb.ruleY);
    ctx.stroke();
  }

  // Running header
  if (page.runningHeader) {
    const rh = page.runningHeader;
    ctx.font = `600 10.5px ${serifFont}`;
    ctx.fillStyle = '#4b4b4b';
    ctx.textAlign = 'left';
    ctx.fillText(rh.title, A4_MARGIN_X, rh.y);
    ctx.font = `400 10px ${sansFont}`;
    ctx.fillStyle = '#5b5b5b';
    ctx.textAlign = 'right';
    ctx.fillText(rh.pageLabel, A4_PAGE_WIDTH - A4_MARGIN_X, rh.y);
    ctx.strokeStyle = '#e5e5e5';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(A4_MARGIN_X, rh.y + 6);
    ctx.lineTo(A4_PAGE_WIDTH - A4_MARGIN_X, rh.y + 6);
    ctx.stroke();
  }

  for (const sys of page.systems) {
    drawSystemOnCanvas(ctx, sys, doc, serifFont, sansFont);
  }

  // Footer
  ctx.strokeStyle = '#ebebeb';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(A4_MARGIN_X, page.footer.y - 12);
  ctx.lineTo(A4_PAGE_WIDTH - A4_MARGIN_X, page.footer.y - 12);
  ctx.stroke();
  ctx.font = `400 9px ${sansFont}`;
  ctx.fillStyle = '#6b6b6b';
  ctx.textAlign = 'left';
  ctx.fillText(page.footer.left, A4_MARGIN_X, page.footer.y);
  ctx.fillStyle = '#4b4b4b';
  ctx.textAlign = 'right';
  ctx.fillText(page.footer.right, A4_PAGE_WIDTH - A4_MARGIN_X, page.footer.y);
}

export interface PdfJpegPageInput {
  bytes: Uint8Array;
  widthPx: number;
  heightPx: number;
}

const ASCII_ENCODER = new TextEncoder();

function encodePdfUtf16BeHex(str: string): string {
  let hex = 'FEFF';
  for (let i = 0; i < str.length; i++) {
    hex += str.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0');
  }
  return `<${hex}>`;
}

/**
 * Pure zero-dependency PDF 1.4 multi-page A4 assembler using byte-accurate xref offsets.
 */
export function assembleA4PdfFromJpegs(
  pages: readonly PdfJpegPageInput[],
  meta?: { title?: string; author?: string; creator?: string },
): Uint8Array {
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    offset += b.length;
  };
  const pushAscii = (s: string) => pushBytes(ASCII_ENCODER.encode(s));

  // Raw 4-byte binary marker (> 0x7F) per PDF 1.4 spec §3.4.1
  pushBytes(
    new Uint8Array([
      0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a,
      0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a,
    ]),
  );

  const n = pages.length;
  const catalogId = 1;
  const pagesId = 2;
  const infoId = 3;
  const firstPageObjId = 4;
  // Each page uses 3 objects: Page, Content stream, Image XObject
  const pageObjIds = pages.map((_, i) => firstPageObjId + i * 3);
  const totalObjects = firstPageObjId + n * 3 - 1;
  const offsets = new Array<number>(totalObjects + 1).fill(0);

  const writeObj = (id: number, body: () => void) => {
    offsets[id] = offset;
    pushAscii(`${id} 0 obj\n`);
    body();
    pushAscii('\nendobj\n');
  };

  writeObj(catalogId, () => {
    pushAscii(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  });

  writeObj(pagesId, () => {
    const kids = pageObjIds.map((id) => `${id} 0 R`).join(' ');
    pushAscii(`<< /Type /Pages /Count ${n} /Kids [${kids}] >>`);
  });

  writeObj(infoId, () => {
    const fields: string[] = [];
    if (meta?.title) fields.push(`/Title ${encodePdfUtf16BeHex(meta.title)}`);
    if (meta?.author) fields.push(`/Author ${encodePdfUtf16BeHex(meta.author)}`);
    fields.push(`/Creator ${encodePdfUtf16BeHex(meta?.creator ?? 'PianoVis')}`);
    fields.push(`/Producer ${encodePdfUtf16BeHex('PianoVis A4 Sheet Exporter')}`);
    pushAscii(`<< ${fields.join(' ')} >>`);
  });

  for (let i = 0; i < n; i++) {
    const p = pages[i];
    const pageId = firstPageObjId + i * 3;
    const contentId = pageId + 1;
    const imageId = pageId + 2;

    writeObj(pageId, () => {
      pushAscii(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PDF_A4_WIDTH_PT} ${PDF_A4_HEIGHT_PT}] /Resources << /XObject << /Im1 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`,
      );
    });

    const contentStream = ASCII_ENCODER.encode(
      `q\n${PDF_A4_WIDTH_PT} 0 0 ${PDF_A4_HEIGHT_PT} 0 0 cm\n/Im1 Do\nQ\n`,
    );
    writeObj(contentId, () => {
      pushAscii(`<< /Length ${contentStream.length} >>\nstream\n`);
      pushBytes(contentStream);
      pushAscii('endstream');
    });

    writeObj(imageId, () => {
      pushAscii(
        `<< /Type /XObject /Subtype /Image /Width ${p.widthPx} /Height ${p.heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`,
      );
      pushBytes(p.bytes);
      pushAscii('\nendstream');
    });
  }

  const xrefOffset = offset;
  pushAscii(`xref\n0 ${totalObjects + 1}\n`);
  pushAscii('0000000000 65535 f \n');
  for (let id = 1; id <= totalObjects; id++) {
    pushAscii(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }

  pushAscii(
    `trailer\n<< /Size ${totalObjects + 1} /Root ${catalogId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  );

  const out = new Uint8Array(offset);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}

export function buildSafeExportFilename(
  title: string,
  suffix: string,
  ext = 'pdf',
): string {
  const cleanTitle = title
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64) || 'PianoVis';
  const cleanSuffix = suffix
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();
  const base = cleanSuffix ? `${cleanTitle}-${cleanSuffix}` : cleanTitle;
  return `${base}.${ext.replace(/^\.+/, '')}`;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 5000);
}

async function canvasToJpegBytes(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', quality);
  });
  if (!blob) throw new Error('Failed to encode A4 PDF page image');
  return new Uint8Array(await blob.arrayBuffer());
}

export async function exportA4ScoreToPdfBlob(
  doc: A4ScoreDocument,
  opts?: {
    dpi?: number;
    jpegQuality?: number;
    fonts?: { serif: string; sans: string };
    onProgress?: (current: number, total: number) => void;
  },
): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts && document.fonts.status !== 'loaded') {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((resolve) => window.setTimeout(resolve, 1500)),
    ]);
  }

  const dpi = opts?.dpi ?? 280;
  const quality = opts?.jpegQuality ?? 0.94;
  const canvas = document.createElement('canvas');
  const jpegPages: PdfJpegPageInput[] = [];
  const total = doc.pages.length;

  for (let i = 0; i < total; i++) {
    opts?.onProgress?.(i + 1, total);
    renderA4PageToCanvas(canvas, doc, doc.pages[i], {
      dpi,
      serifFont: opts?.fonts?.serif,
      sansFont: opts?.fonts?.sans,
    });
    const bytes = await canvasToJpegBytes(canvas, quality);
    jpegPages.push({ bytes, widthPx: canvas.width, heightPx: canvas.height });
    if (i < total - 1) {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
    }
  }

  const pdfBytes = assembleA4PdfFromJpegs(jpegPages, {
    title: doc.options.title,
    author: doc.options.composer,
    creator: 'PianoVis',
  });
  const pdfCopy = new ArrayBuffer(pdfBytes.byteLength);
  new Uint8Array(pdfCopy).set(pdfBytes);
  return new Blob([pdfCopy], { type: 'application/pdf' });
}
