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
  type A4RestKind,
  type A4ScoreDocument,
  type A4SystemLayout,
} from './sheetA4Layout';
import {
  BRAVURA_GLYPHS,
  TIME_SIG_DEN_OFFSET_Y,
  TIME_SIG_INITIAL_SCALE,
  TIME_SIG_INLINE_SCALE,
  TIME_SIG_NUM_OFFSET_Y,
  escapeXml,
  renderBravuraDefs,
  renderBravuraDynamicSvg,
  renderBravuraGlyphSvg,
  renderBravuraGrandBraceSvg,
  renderBravuraTimeSigSvg,
  smuflTupletGlyph,
  arpeggioTransforms,
  accidentalGlyph,
  flagGlyph,
  noteheadGlyph,
  PEDAL_FONT_FAMILY,
  type SmuflGlyphName,
} from './bravuraSmufl';
import {
  BASS_FLAT_STEPS,
  PIANO_BEAM,
  BASS_SHARP_STEPS,
  TREBLE_FLAT_STEPS,
  TREBLE_SHARP_STEPS,
  buildBeamPolygonPath,
  buildTiePath,
  FINGER_LINE_GAP,
  FINGERING_CENTER_RATIO,
  FINGERING_FONT_FAMILY,
  staffStepToY,
} from './sheetEngraving';
import { formatChordSymbolDisplay } from './chordSymbol';

export { escapeXml };

export const DEFAULT_A4_SERIF_FONT = "'HarmonyOS Sans SC', Georgia, 'Songti SC', serif";
export const DEFAULT_A4_SANS_FONT =
  "'HarmonyOS Sans SC', 'HarmonyOS Sans', -apple-system, BlinkMacSystemFont, 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif";
export const A4_TITLE_LETTER_SPACING_PX = 0;

export const A4_QUARTER_REST_PATH = BRAVURA_GLYPHS.restQuarter.d;

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '');
}

function renderAccidentalVectorSvg(
  symbol: '♯' | '♭' | '♮',
  x: number,
  y: number,
  prefix: string,
  usedDefs: Set<SmuflGlyphName>,
): string {
  const glyph = accidentalGlyph(symbol);
  return renderBravuraGlyphSvg(
    glyph,
    x,
    y,
    { scale: 0.82, centerX: true, fill: '#111111', useDefsPrefix: prefix },
    usedDefs,
  );
}

function renderRestSvg(
  kind: A4RestKind,
  x: number,
  y: number,
  hasDot: boolean,
  prefix: string,
  usedDefs: Set<SmuflGlyphName>,
): string {
  const glyph: SmuflGlyphName = kind === 'whole' ? 'restWhole' : kind === 'half' ? 'restHalf'
    : kind === 'quarter' ? 'restQuarter' : kind === 'eighth' ? 'rest8th' : 'rest16th';
  const opts = { centerX: true, useDefsPrefix: prefix };
  const rest = renderBravuraGlyphSvg(glyph, x, kind === 'whole' ? y - 10 : y, opts, usedDefs);
  return hasDot ? rest + renderBravuraGlyphSvg('augmentationDot', x + 9.2, y - 4.5, { ...opts, scale: 0.95 }, usedDefs) : rest;
}

function renderSystemSvg(
  sys: A4SystemLayout,
  doc: A4ScoreDocument,
  serifFont: string,
  sansFont: string,
  prefix: string,
  usedDefs: Set<SmuflGlyphName>,
): string {
  const out: string[] = [];
  const sharps = doc.keySignature.sharps;
  const lineEnd = sys.localWidth;
  const badgeFontSize =
    doc.noteBadgeMode === 'finger' ? 9.8 : doc.noteBadgeMode === 'jianpu' ? 9.0 : 8.2;
  const badgeLineGap = doc.noteBadgeMode === 'jianpu' ? 9.8 : doc.noteBadgeMode === 'finger' ? FINGER_LINE_GAP : 9.0;
  const badgeFont = doc.noteBadgeMode === 'finger' ? FINGERING_FONT_FAMILY : sansFont;

  out.push(
    `<g transform="translate(${fmt(sys.pageX)}, ${fmt(sys.pageY)}) scale(${fmt(sys.scale)})">`,
    `<g transform="translate(0, ${fmt(sys.topPad)})">`,
  );

  // Grand brace (Bravura SMuFL) + left joining barline
  out.push(
    renderBravuraGrandBraceSvg(-3.5, sys.trebleTopY, sys.bassBottomY, '#111111', prefix, usedDefs),
    `<line x1="0" x2="0" y1="${fmt(sys.trebleTopY)}" y2="${fmt(sys.bassBottomY)}" stroke="#111111" stroke-width="1.3"/>`,
  );

  // Continuous staff lines
  for (let i = 0; i < 5; i++) {
    const ty = sys.trebleTopY + i * 10;
    const by = sys.bassTopY + i * 10;
    out.push(
      `<line x1="0" x2="${fmt(lineEnd)}" y1="${fmt(ty)}" y2="${fmt(ty)}" stroke="#262626" stroke-width="0.95"/>`,
      `<line x1="0" x2="${fmt(lineEnd)}" y1="${fmt(by)}" y2="${fmt(by)}" stroke="#262626" stroke-width="0.95"/>`,
    );
  }

  // Treble & Bass clefs (Bravura SMuFL anchored directly on G4 / F3 lines)
  out.push(
    renderBravuraGlyphSvg('gClef', sys.clefX + 3, sys.trebleTopY + 30, { scale: 1, fill: '#111111', useDefsPrefix: prefix }, usedDefs),
    renderBravuraGlyphSvg('fClef', sys.clefX + 3, sys.bassTopY + 10, { scale: 1, fill: '#111111', useDefsPrefix: prefix }, usedDefs),
  );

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
      out.push(
        renderAccidentalVectorSvg(glyph, kx, ty, prefix, usedDefs),
        renderAccidentalVectorSvg(glyph, kx, by, prefix, usedDefs),
      );
    }
  }

  // Initial time signature (Bravura SMuFL digits)
  if (sys.showInitialTimeSig) {
    const tx = sys.initialTimeSigX;
    out.push(
      renderBravuraTimeSigSvg(sys.initialTimeSig.numerator, tx, sys.trebleTopY + TIME_SIG_NUM_OFFSET_Y, TIME_SIG_INITIAL_SCALE, '#111111', prefix, usedDefs),
      renderBravuraTimeSigSvg(sys.initialTimeSig.denominator, tx, sys.trebleTopY + TIME_SIG_DEN_OFFSET_Y, TIME_SIG_INITIAL_SCALE, '#111111', prefix, usedDefs),
      renderBravuraTimeSigSvg(sys.initialTimeSig.numerator, tx, sys.bassTopY + TIME_SIG_NUM_OFFSET_Y, TIME_SIG_INITIAL_SCALE, '#111111', prefix, usedDefs),
      renderBravuraTimeSigSvg(sys.initialTimeSig.denominator, tx, sys.bassTopY + TIME_SIG_DEN_OFFSET_Y, TIME_SIG_INITIAL_SCALE, '#111111', prefix, usedDefs),
    );
  }

  // Barlines, inline meter changes, measure numbers
  for (const m of sys.measures) {
    if (m.showMeasureNumber) {
      out.push(
        `<text x="${fmt(m.measureNumberX)}" y="${fmt(sys.measureNumberY)}" font-family="${escapeXml(serifFont)}" font-size="10.5" font-style="italic" font-weight="600" fill="#444444">${m.measureNumber}</text>`,
      );
    }
    if (m.isFinalMeasure) {
      out.push(
        `<line data-measure="${m.measureNumber}" x1="${fmt(m.endX - 5)}" x2="${fmt(m.endX - 5)}" y1="${fmt(sys.trebleTopY)}" y2="${fmt(sys.bassBottomY)}" stroke="#111111" stroke-width="1.2"/>`,
        `<line x1="${fmt(m.endX - 1.5)}" x2="${fmt(m.endX - 1.5)}" y1="${fmt(sys.trebleTopY)}" y2="${fmt(sys.bassBottomY)}" stroke="#111111" stroke-width="3.4"/>`,
      );
    } else {
      out.push(
        `<line data-measure="${m.measureNumber}" x1="${fmt(m.endX)}" x2="${fmt(m.endX)}" y1="${fmt(sys.trebleTopY)}" y2="${fmt(sys.bassBottomY)}" stroke="#1e1e1e" stroke-width="1.15"/>`,
      );
    }
    if (m.timeSignatureChange && m.inlineSigX !== undefined) {
      const ts = m.timeSignatureChange;
      const sx = m.inlineSigX;
      const hw = Math.max(ts.numerator, ts.denominator) >= 10 ? 14 : 9.5;
      out.push(
        `<rect x="${fmt(sx - hw)}" y="${fmt(sys.trebleTopY - 1)}" width="${fmt(hw * 2)}" height="${fmt(A4_STAFF_HEIGHT + 2)}" fill="#ffffff"/>`,
        `<rect x="${fmt(sx - hw)}" y="${fmt(sys.bassTopY - 1)}" width="${fmt(hw * 2)}" height="${fmt(A4_STAFF_HEIGHT + 2)}" fill="#ffffff"/>`,
        renderBravuraTimeSigSvg(ts.numerator, sx, sys.trebleTopY + TIME_SIG_NUM_OFFSET_Y, TIME_SIG_INLINE_SCALE, '#111111', prefix, usedDefs),
        renderBravuraTimeSigSvg(ts.denominator, sx, sys.trebleTopY + TIME_SIG_DEN_OFFSET_Y, TIME_SIG_INLINE_SCALE, '#111111', prefix, usedDefs),
        renderBravuraTimeSigSvg(ts.numerator, sx, sys.bassTopY + TIME_SIG_NUM_OFFSET_Y, TIME_SIG_INLINE_SCALE, '#111111', prefix, usedDefs),
        renderBravuraTimeSigSvg(ts.denominator, sx, sys.bassTopY + TIME_SIG_DEN_OFFSET_Y, TIME_SIG_INLINE_SCALE, '#111111', prefix, usedDefs),
      );
    }
  }

  // Chord symbols above treble (pure borderless editorial text with ♯/♭)
  for (const s of sys.chordSymbols) {
    out.push(
      `<g transform="translate(${fmt(s.x)}, ${fmt(s.y)})">`,
      `<text y="${fmt(s.fontSize * 0.35)}" text-anchor="middle" font-family="${escapeXml(sansFont)}" font-size="${fmt(s.fontSize)}" font-weight="700" fill="#1a1a1a">${escapeXml(formatChordSymbolDisplay(s.symbol))}</text>`,
      `</g>`,
    );
  }

  // Tempo labels
  for (const t of sys.tempoLabels) {
    out.push(
      `<text x="${fmt(t.x)}" y="${fmt(t.y)}" font-family="${escapeXml(serifFont)}" font-style="italic" font-weight="700" font-size="11.5" fill="#1f1f1f">${escapeXml(t.label)}</text>`,
    );
  }

  // Fermatas (Bravura SMuFL)
  for (const f of sys.fermatas) {
    out.push(
      renderBravuraGlyphSvg(
        f.inverted ? 'fermataBelow' : 'fermataAbove',
        f.x,
        f.y,
        { scale: 0.78, centerX: true, fill: '#111111', useDefsPrefix: prefix },
        usedDefs,
      ),
    );
  }

  // Dynamics (Bravura SMuFL with subtle white knockout so barlines never cut through glyphs)
  for (const d of sys.dynamics) {
    const dynSvg = renderBravuraDynamicSvg(
      d.marking,
      d.x,
      d.y,
      { scale: 0.62, fill: '#111111', haloColor: '#ffffff', haloWidth: 4.8, useDefsPrefix: prefix },
      usedDefs,
    );
    if (dynSvg) {
      out.push(dynSvg);
    } else {
      out.push(
        `<text x="${fmt(d.x)}" y="${fmt(d.y)}" font-family="${escapeXml(serifFont)}" font-style="italic" font-weight="700" font-size="13.5" text-anchor="middle" fill="#111111" stroke="#ffffff" stroke-width="3" stroke-linejoin="round" style="paint-order:stroke fill">${escapeXml(d.marking)}</text>`,
      );
    }
  }

  // Sustain pedals
  for (const p of sys.pedals) {
    if (p.isCompactBracket) {
      out.push(
        `<path d="M ${fmt(p.x1)} ${fmt(p.y - 5)} L ${fmt(p.x1)} ${fmt(p.y + 2)} L ${fmt(p.x2)} ${fmt(p.y + 2)}${p.hasReleaseHook ? ` L ${fmt(p.x2)} ${fmt(p.y - 5)}` : ''}" fill="none" stroke="#222222" stroke-width="1.05" stroke-linejoin="miter"/>`,
      );
      continue;
    }
    const lineStart = p.showLabel ? p.x1 + A4_PEDAL_LABEL_WIDTH : p.x1;
    if (p.showLabel) {
      out.push(
        `<text x="${fmt(p.x1 + 1)}" y="${fmt(p.y + 1.5)}" font-family="${escapeXml(PEDAL_FONT_FAMILY)}" font-style="italic" font-weight="700" font-size="11.5" fill="#222222">Ped.</text>`,
      );
    }
    if (p.x2 > lineStart + 1) {
      out.push(
        `<path d="M ${fmt(lineStart)} ${fmt(p.y + 2)} L ${fmt(p.x2)} ${fmt(p.y + 2)}${p.hasReleaseHook ? ` L ${fmt(p.x2)} ${fmt(p.y - 5)}` : ''}" fill="none" stroke="#222222" stroke-width="1.05" stroke-linejoin="miter"/>`,
      );
    } else if (p.hasReleaseHook) {
      out.push(
        `<line x1="${fmt(p.x2)}" x2="${fmt(p.x2)}" y1="${fmt(p.y + 2)}" y2="${fmt(p.y - 5)}" stroke="#222222" stroke-width="1.05"/>`,
      );
    }
  }

  // Crossover handoff curves
  for (const cx of sys.crossovers) {
    const midX = (cx.x1 + cx.x2) * 0.5;
    const midY = (cx.y1 + cx.y2) * 0.5;
    out.push(
      `<path d="M ${fmt(cx.x1)} ${fmt(cx.y1)} Q ${fmt(midX + 10)} ${fmt(midY)} ${fmt(cx.x2)} ${fmt(cx.y2)}" fill="none" stroke="#6d28d9" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.78"/>`,
    );
  }

  // Rests (Bravura SMuFL)
  for (const r of sys.rests) {
    out.push(renderRestSvg(r.kind, r.x, r.y, r.hasDot, prefix, usedDefs));
  }

  // Ties
  for (const tie of sys.ties) {
    out.push(
      `<path d="${buildTiePath(tie.x1, tie.y1, tie.x2, tie.y2, tie.curveDir, 3.8)}" fill="none" stroke="#111111" stroke-width="1.25"/>`,
    );
  }

  // Beams (primary, secondary, tertiary for 32nd notes, plus SMuFL tuplet labels)
  for (const b of sys.beams) {
    out.push(
      `<path d="${buildBeamPolygonPath(b.primary, PIANO_BEAM.primary, 0.625)}" fill="#111111"/>`,
    );
    for (const sec of b.secondary) {
      out.push(
        `<path d="${buildBeamPolygonPath(sec, PIANO_BEAM.secondary, 0.625)}" fill="#111111"/>`,
      );
    }
    for (const tert of b.tertiary) {
      out.push(
        `<path d="${buildBeamPolygonPath(tert, PIANO_BEAM.tertiary, 0.625)}" fill="#111111"/>`,
      );
    }
    if (b.tupletLabel) {
      const tupGlyph = smuflTupletGlyph(b.tupletLabel.text);
      if (tupGlyph) {
        out.push(
          renderBravuraGlyphSvg(
            tupGlyph,
            b.tupletLabel.x,
            b.tupletLabel.y,
            { scale: 0.68, centerX: true, fill: '#111111', useDefsPrefix: prefix },
            usedDefs,
          ),
        );
      } else {
        out.push(
          `<text x="${fmt(b.tupletLabel.x)}" y="${fmt(b.tupletLabel.y)}" font-family="${escapeXml(serifFont)}" font-style="italic" font-weight="700" font-size="10.5" text-anchor="middle" fill="#111111">${escapeXml(b.tupletLabel.text)}</text>`,
        );
      }
    }
  }

  // Chords, stems, flags, arpeggios, ledger lines, accidentals, noteheads, dots, badges
  for (const c of sys.chords) {
    if (c.hasStem) {
      out.push(
        `<line x1="${c.stemX}" x2="${c.stemX}" y1="${fmt(c.stemBaseY)}" y2="${fmt(c.stemTipY)}" stroke="#111111" stroke-width="1.25"/>`,
      );
    }
    if (!c.isBeamed && c.flags >= 1) {
      out.push(
        renderBravuraGlyphSvg(
          flagGlyph(c.flags, c.stemDir),
          c.stemX - 0.6,
          c.stemTipY,
          { scale: 1, fill: '#111111', useDefsPrefix: prefix },
          usedDefs,
        ),
      );
    }
    if (c.isRolled && c.arpeggioX !== undefined && c.segments.length >= 2) {
      const ys = c.segments.map((s) => s.y);
      usedDefs.add('wiggleArpeggiatoUp');
      for (const transform of arpeggioTransforms(c.arpeggioX, Math.min(...ys), Math.max(...ys))) {
        out.push(`<use href="#${prefix}wiggleArpeggiatoUp" transform="${transform}" fill="#111111"/>`);
      }
    }
    for (const led of c.mergedLedgers) {
      out.push(
        `<line x1="${fmt(led.x1)}" x2="${fmt(led.x2)}" y1="${fmt(led.y)}" y2="${fmt(led.y)}" stroke="#1c1c1c" stroke-width="1.1"/>`,
      );
    }
    for (const seg of c.segments) {
      const nx = c.x + seg.headOffsetX;
      const ny = seg.y;
      if (seg.accidentalSymbol) {
        out.push(renderAccidentalVectorSvg(seg.accidentalSymbol, nx + seg.accidentalOffsetX, ny, prefix, usedDefs));
      }
      const headGlyph = noteheadGlyph(c.isHollow, c.hasStem);
      const headScale = headGlyph === 'noteheadWhole' ? 0.92 : 1;
      out.push(
        renderBravuraGlyphSvg(
          headGlyph,
          nx,
          ny,
          { scale: headScale, centerX: true, fill: '#111111', useDefsPrefix: prefix },
          usedDefs,
        ),
      );
    }
    for (const dot of c.dots) {
      out.push(
        renderBravuraGlyphSvg(
          'augmentationDot',
          dot.x,
          dot.y,
          { scale: 0.95, centerX: true, fill: '#111111', useDefsPrefix: prefix },
          usedDefs,
        ),
      );
    }

    if (c.hasCrossover) {
      out.push(
        `<g transform="translate(${fmt(c.x)}, ${fmt(c.crossoverY)})">`,
        `<rect x="-11.5" y="-6.2" width="23" height="11.6" rx="5.8" fill="#f5f3ff" stroke="#6d28d9" stroke-width="0.9"/>`,
        `<text y="2.2" font-family="${escapeXml(sansFont)}" font-size="7.3" font-weight="700" text-anchor="middle" fill="#5b21b6">${escapeXml(doc.crossoverTag)}</text>`,
        `</g>`,
      );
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
        if (c.badgeLines.length === 1 && c.badgeLines[0].length <= 1) {
          out.push(
            `<circle cx="${fmt(c.x)}" cy="${fmt(topCenterY)}" r="7" fill="#f0fdfa" stroke="#0f766e" stroke-width="1.15"/>`,
          );
        } else {
          const capR = 6.5;
          const capH = (botCenterY - topCenterY) + capR * 2;
          out.push(
            `<rect x="${fmt(c.x - capR)}" y="${fmt(topCenterY - capR)}" width="${fmt(capR * 2)}" height="${fmt(capH)}" rx="${fmt(capR)}" fill="#f0fdfa" stroke="#0f766e" stroke-width="1.15"/>`,
          );
        }
      }
      const fill = isShiftFinger ? '#115e59' : '#2f2f2f';
      const numericAttr = doc.noteBadgeMode === 'finger' ? ' style="font-variant-numeric: lining-nums tabular-nums"' : '';
      out.push(
        `<text x="${fmt(c.x)}" y="${fmt(baseY)}" font-family="${escapeXml(badgeFont)}" font-size="${fmt(badgeFontSize)}" font-weight="700"${numericAttr} text-anchor="middle" fill="${fill}">`,
      );
      for (let li = 0; li < c.badgeLines.length; li++) {
        out.push(
          `<tspan x="${fmt(c.x)}" dy="${li === 0 ? '0' : fmt(badgeLineGap)}">${escapeXml(c.badgeLines[li])}</tspan>`,
        );
      }
      out.push(`</text>`);
    }
  }

  out.push(`</g></g>`);
  return out.join('');
}

export function renderA4PageToSvgMarkup(
  doc: A4ScoreDocument,
  page: A4PageLayout,
  fonts?: { serif: string; sans: string },
): string {
  const serifFont = fonts?.serif ?? DEFAULT_A4_SERIF_FONT;
  const sansFont = fonts?.sans ?? DEFAULT_A4_SANS_FONT;
  const prefix = `sm-${Number(page.pageNumber)}-`;
  const usedDefs = new Set<SmuflGlyphName>();
  const systemParts: string[] = [];
  for (const sys of page.systems) {
    systemParts.push(renderSystemSvg(sys, doc, serifFont, sansFont, prefix, usedDefs));
  }

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${A4_PAGE_WIDTH} ${A4_PAGE_HEIGHT}" width="${A4_PAGE_WIDTH}" height="${A4_PAGE_HEIGHT}" shape-rendering="geometricPrecision">`,
    renderBravuraDefs(usedDefs, prefix),
    `<rect x="0" y="0" width="${A4_PAGE_WIDTH}" height="${A4_PAGE_HEIGHT}" fill="#ffffff"/>`,
  ];

  // Page 1 concert title block
  if (page.titleBlock) {
    const tb = page.titleBlock;
    const centerX = A4_PAGE_WIDTH * 0.5;
    const letterSpacingAttr =
      A4_TITLE_LETTER_SPACING_PX > 0 ? ` letter-spacing="${A4_TITLE_LETTER_SPACING_PX}px"` : '';
    parts.push(
      `<text x="${centerX}" y="${fmt(tb.topY + 24)}" font-family="${escapeXml(serifFont)}" font-size="25" font-weight="700" text-anchor="middle" fill="#111111"${letterSpacingAttr}>${escapeXml(tb.title)}</text>`,
    );
    let subOffset = 0;
    if (tb.subtitle) {
      parts.push(
        `<text x="${centerX}" y="${fmt(tb.topY + 45)}" font-family="${escapeXml(serifFont)}" font-size="12" font-style="italic" text-anchor="middle" fill="#4b4b4b">${escapeXml(tb.subtitle)}</text>`,
      );
      subOffset = 18;
    }
    const metaY = tb.topY + 48 + subOffset;
    const measure = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
    if (measure) measure.font = `600 10.5px ${sansFont}`;
    const runs = a4MetaRuns(tb.metaLine, t => measure?.measureText?.(t)?.width);
    for (const { text, x, glyph } of runs) {
      parts.push(glyph
        ? renderBravuraGlyphSvg(glyph, x, metaY - 1.5, { scale: A4_METRONOME_SCALE, fill: '#3a3a3a' })
        : `<text x="${fmt(x)}" y="${fmt(metaY)}" xml:space="preserve" font-family="${escapeXml(sansFont)}" font-size="10.5" font-weight="600" fill="#3a3a3a">${escapeXml(text)}</text>`);
    }
    parts.push(
      `<text x="${A4_PAGE_WIDTH - A4_MARGIN_X}" y="${fmt(metaY)}" font-family="${escapeXml(serifFont)}" font-size="12.5" font-weight="600" text-anchor="end" fill="#111111">${escapeXml(tb.composer)}</text>`,
      `<line x1="${A4_MARGIN_X}" x2="${A4_PAGE_WIDTH - A4_MARGIN_X}" y1="${fmt(tb.ruleY)}" y2="${fmt(tb.ruleY)}" stroke="#d4d4d4" stroke-width="0.9"/>`,
    );
  }

  // Pages 2+ running header
  if (page.runningHeader) {
    const rh = page.runningHeader;
    parts.push(
      `<text x="${A4_MARGIN_X}" y="${fmt(rh.y)}" font-family="${escapeXml(serifFont)}" font-size="10.5" font-weight="600" fill="#4b4b4b">${escapeXml(rh.title)}</text>`,
      `<text x="${A4_PAGE_WIDTH - A4_MARGIN_X}" y="${fmt(rh.y)}" font-family="${escapeXml(sansFont)}" font-size="10" fill="#5b5b5b" text-anchor="end">${escapeXml(rh.pageLabel)}</text>`,
      `<line x1="${A4_MARGIN_X}" x2="${A4_PAGE_WIDTH - A4_MARGIN_X}" y1="${fmt(rh.y + 6)}" y2="${fmt(rh.y + 6)}" stroke="#e5e5e5" stroke-width="0.7"/>`,
    );
  }

  // Systems
  parts.push(...systemParts);

  // Footer
  parts.push(
    `<line x1="${A4_MARGIN_X}" x2="${A4_PAGE_WIDTH - A4_MARGIN_X}" y1="${fmt(page.footer.y - 12)}" y2="${fmt(page.footer.y - 12)}" stroke="#ebebeb" stroke-width="0.7"/>`,
    `<text x="${A4_MARGIN_X}" y="${fmt(page.footer.y)}" font-family="${escapeXml(sansFont)}" font-size="9" fill="#6b6b6b">${escapeXml(page.footer.left)}</text>`,
    `<text x="${A4_PAGE_WIDTH - A4_MARGIN_X}" y="${fmt(page.footer.y)}" font-family="${escapeXml(sansFont)}" font-size="9" fill="#4b4b4b" text-anchor="end">${escapeXml(page.footer.right)}</text>`,
    `</svg>`,
  );

  return parts.join('');
}

export function buildA4PrintHtmlDocument(
  doc: A4ScoreDocument,
  documentTitle: string,
  fonts?: { serif: string; sans: string },
  headStylesHtml = '',
): string {
  const pageBlocks = doc.pages
    .map(
      (page) =>
        `<section class="a4-print-page">${renderA4PageToSvgMarkup(doc, page, fonts)}</section>`,
    )
    .join('\n');

  return `<!doctype html>
<html lang="${escapeXml(doc.options.lang)}">
<head>
<meta charset="utf-8" />
<title>${escapeXml(documentTitle)}</title>
${headStylesHtml}
<style>
  @page { size: A4 portrait; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #ffffff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .a4-print-page { width: 210mm; height: 297mm; page-break-after: always; break-after: page; overflow: hidden; }
  .a4-print-page:last-child { page-break-after: auto; break-after: auto; }
  .a4-print-page svg { display: block; width: 210mm; height: 297mm; }
</style>
</head>
<body>
${pageBlocks}
</body>
</html>`;
}

export async function printA4ScoreDocument(
  doc: A4ScoreDocument,
  documentTitle: string,
  fonts?: { serif: string; sans: string },
): Promise<void> {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const fontLinks: string[] = [];
  document.head.querySelectorAll('link[rel="stylesheet"]').forEach((el) => {
    const href = el.getAttribute('href');
    if (href && /font|harmonyos/i.test(href)) {
      fontLinks.push(`<link rel="stylesheet" href="${escapeXml(href)}" />`);
    }
  });
  const html = buildA4PrintHtmlDocument(doc, documentTitle, fonts, fontLinks.join('\n'));
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);

  const cleanup = () => {
    window.setTimeout(() => {
      iframe.remove();
    }, 1000);
  };

  try {
    const win = iframe.contentWindow;
    const frameDoc = iframe.contentDocument;
    if (!win || !frameDoc) {
      cleanup();
      return;
    }
    frameDoc.open();
    frameDoc.write(html);
    frameDoc.close();

    if (frameDoc.fonts && frameDoc.fonts.status !== 'loaded') {
      await Promise.race([
        frameDoc.fonts.ready,
        new Promise<void>((resolve) => window.setTimeout(resolve, 1500)),
      ]);
    }

    win.addEventListener('afterprint', cleanup, { once: true });
    win.focus();
    win.print();
    // Fallback cleanup in case the browser suppresses afterprint events.
    window.setTimeout(() => iframe.remove(), 60_000);
  } catch {
    iframe.remove();
    throw new Error('Print failed');
  }
}
