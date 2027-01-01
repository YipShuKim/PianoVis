import {
  A4_MARGIN_X,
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
  BASS_CLEF_PATH,
  BASS_FLAT_STEPS,
  BASS_SHARP_STEPS,
  TREBLE_CLEF_PATHS,
  TREBLE_FLAT_STEPS,
  TREBLE_SHARP_STEPS,
  buildArpeggioPath,
  buildGrandBracePath,
  buildPianoFlagPath,
  buildTiePath,
  staffStepToY,
} from './sheetEngraving';

export const DEFAULT_A4_SERIF_FONT = "'HarmonyOS Sans SC', Georgia, 'Songti SC', serif";
export const DEFAULT_A4_SANS_FONT =
  "'HarmonyOS Sans SC', 'HarmonyOS Sans', -apple-system, BlinkMacSystemFont, 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif";
export const A4_TITLE_LETTER_SPACING_PX = 0;

// Shared vector accidental glyphs centered at (0, 0) for consistent SVG & Canvas rendering.
export const A4_ACCIDENTAL_PATHS = {
  sharp:
    'M -2.25 -7.6 L -1.15 -7.6 L -1.15 8.8 L -2.25 8.8 Z M 1.15 -8.8 L 2.25 -8.8 L 2.25 7.6 L 1.15 7.6 Z M -4.1 -2.1 L 4.1 -4.4 L 4.1 -2.1 L -4.1 0.2 Z M -4.1 2.1 L 4.1 -0.2 L 4.1 2.1 L -4.1 4.4 Z',
  flat:
    'M -3.4 -13.2 L -2.1 -13.2 L -2.1 -1.8 C -0.4 -4.1 2.6 -4.5 3.7 -2.4 C 4.7 -0.5 3.6 2.8 -3.4 4.8 Z M -2.1 -0.3 C -0.6 -2.3 1.4 -2.3 1.8 -0.8 C 2.1 0.5 1.1 2.2 -2.1 3.4 Z',
  natural:
    'M -2.95 -10.5 L -1.75 -10.5 L -1.75 5.2 L -2.95 5.2 Z M 1.75 -5.2 L 2.95 -5.2 L 2.95 10.5 L 1.75 10.5 Z M -2.95 -2.6 L 2.95 -5.2 L 2.95 -2.9 L -2.95 -0.3 Z M -2.95 2.9 L 2.95 0.3 L 2.95 2.6 L -2.95 5.2 Z',
} as const;

// Strictly non-self-intersecting closed engraving silhouette for quarter rest.
export const A4_QUARTER_REST_PATH =
  'M -2.0 -13.2 L 4.2 -5.8 L -0.4 0.2 L 4.2 6.2 C 1.2 4.6 -2.0 5.6 -2.6 8.2 C -3.0 10.4 -1.8 12.6 0.3 14.0 L -0.8 14.8 C -4.4 12.8 -5.6 8.4 -3.6 4.8 C -2.6 3.2 -0.6 3.0 0.8 4.0 L -4.2 -1.4 L 0.6 -7.0 L -2.8 -12.5 Z';

export const A4_EIGHTH_REST_PATH =
  'M -3.5 -3.6 C -3.5 -5.8 -1.2 -6.5 0.0 -5.1 C 0.7 -4.2 0.3 -2.9 -0.7 -2.4 C 1.2 -2.2 2.8 -3.1 4.1 -5.2 L 4.8 -5.0 L -0.3 9.2 L -2.3 9.2 L 2.2 -2.6 C 0.5 -1.4 -3.5 -1.0 -3.5 -3.6 Z';

// Sixteenth rest with clearly separated upper (y ≈ -7.8) and lower (y ≈ +2.2) hooks (10px gap).
export const A4_SIXTEENTH_REST_PATH =
  'M -1.8 -8.0 C -1.8 -9.9 0.4 -10.5 1.5 -9.3 C 2.1 -8.6 1.8 -7.3 0.9 -6.8 C 2.5 -6.5 3.9 -7.2 5.0 -9.0 L 5.8 -8.8 L 0.5 12.2 L -1.5 12.2 L 1.1 2.0 C -0.4 3.4 -4.6 3.8 -4.6 1.4 C -4.6 -0.5 -2.4 -1.1 -1.3 0.1 C -0.7 0.8 -1.0 2.0 -1.9 2.4 C -0.2 2.4 0.8 1.7 1.6 0.4 L 3.3 -5.6 C 1.6 -4.0 -1.8 -5.4 -1.8 -8.0 Z';

export function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '');
}

function renderAccidentalVectorSvg(
  symbol: '♯' | '♭' | '♮',
  x: number,
  y: number,
): string {
  const path =
    symbol === '♯'
      ? A4_ACCIDENTAL_PATHS.sharp
      : symbol === '♭'
        ? A4_ACCIDENTAL_PATHS.flat
        : A4_ACCIDENTAL_PATHS.natural;
  const fillRule = symbol === '♭' ? ' fill-rule="evenodd"' : '';
  return `<path d="${path}" transform="translate(${fmt(x)}, ${fmt(y)})" fill="#111111"${fillRule}/>`;
}

function renderRestSvg(kind: A4RestKind, x: number, y: number, hasDot: boolean): string {
  const parts: string[] = [];
  if (kind === 'whole') {
    parts.push(`<rect x="${fmt(x - 6.5)}" y="${fmt(y - 10)}" width="13" height="5" fill="#111111"/>`);
  } else if (kind === 'half') {
    parts.push(`<rect x="${fmt(x - 6.5)}" y="${fmt(y - 5)}" width="13" height="5" fill="#111111"/>`);
  } else if (kind === 'quarter') {
    parts.push(`<path d="${A4_QUARTER_REST_PATH}" transform="translate(${fmt(x)}, ${fmt(y)})" fill="#111111"/>`);
  } else if (kind === 'eighth') {
    parts.push(`<path d="${A4_EIGHTH_REST_PATH}" transform="translate(${fmt(x)}, ${fmt(y)})" fill="#111111"/>`);
  } else {
    parts.push(`<path d="${A4_SIXTEENTH_REST_PATH}" transform="translate(${fmt(x)}, ${fmt(y)})" fill="#111111"/>`);
  }
  if (hasDot) {
    parts.push(`<circle cx="${fmt(x + 9.2)}" cy="${fmt(y - 4.5)}" r="1.9" fill="#111111"/>`);
  }
  return parts.join('');
}

function renderSystemSvg(
  sys: A4SystemLayout,
  doc: A4ScoreDocument,
  serifFont: string,
  sansFont: string,
): string {
  const out: string[] = [];
  const sharps = doc.keySignature.sharps;
  const lineEnd = sys.localWidth;
  const badgeFontSize =
    doc.noteBadgeMode === 'finger' ? 9.8 : doc.noteBadgeMode === 'jianpu' ? 9.0 : 8.2;
  const badgeLineGap = doc.noteBadgeMode === 'jianpu' ? 9.8 : 9.0;
  const badgeFont = doc.noteBadgeMode === 'finger' ? serifFont : sansFont;

  out.push(
    `<g transform="translate(${fmt(sys.pageX)}, ${fmt(sys.pageY)}) scale(${fmt(sys.scale)})">`,
    `<g transform="translate(0, ${fmt(sys.topPad)})">`,
  );

  // Grand brace + left joining barline
  out.push(
    `<path d="${buildGrandBracePath(-14, sys.trebleTopY, sys.bassBottomY)}" fill="#111111"/>`,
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

  // Treble & Bass clefs
  out.push(
    `<g transform="translate(${fmt(sys.clefX - 4)}, ${fmt(sys.trebleTopY - 7)}) scale(0.92)" fill="none">`,
    `<path d="${TREBLE_CLEF_PATHS.spiral}" stroke="#111111" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="${TREBLE_CLEF_PATHS.spine}" stroke="#111111" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="${TREBLE_CLEF_PATHS.tail}" stroke="#111111" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<circle cx="${TREBLE_CLEF_PATHS.dotCx}" cy="${TREBLE_CLEF_PATHS.dotCy}" r="3.4" fill="#111111"/>`,
    `</g>`,
    `<g transform="translate(${fmt(sys.clefX - 2)}, ${fmt(sys.bassTopY - 1)})" fill="#111111">`,
    `<circle cx="10" cy="11" r="4.5"/>`,
    `<path d="${BASS_CLEF_PATH}" fill="none" stroke="#111111" stroke-width="3.2" stroke-linecap="round"/>`,
    `<circle cx="33.5" cy="6.2" r="2.2"/><circle cx="33.5" cy="15.8" r="2.2"/>`,
    `</g>`,
  );

  // Key signature (vector accidental paths)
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
        renderAccidentalVectorSvg(glyph, kx, ty),
        renderAccidentalVectorSvg(glyph, kx, by),
      );
    }
  }

  // Initial time signature (first system, or when first measure of a line changes meter)
  if (sys.showInitialTimeSig) {
    const tx = sys.initialTimeSigX;
    const num = String(sys.initialTimeSig.numerator);
    const den = String(sys.initialTimeSig.denominator);
    out.push(
      `<g fill="#111111" font-family="${escapeXml(serifFont)}" font-weight="700" font-size="24" text-anchor="middle">`,
      `<text x="${fmt(tx)}" y="${fmt(sys.trebleTopY + 18)}">${num}</text>`,
      `<text x="${fmt(tx)}" y="${fmt(sys.trebleTopY + 38)}">${den}</text>`,
      `<text x="${fmt(tx)}" y="${fmt(sys.bassTopY + 18)}">${num}</text>`,
      `<text x="${fmt(tx)}" y="${fmt(sys.bassTopY + 38)}">${den}</text>`,
      `</g>`,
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
        `<g fill="#111111" font-family="${escapeXml(serifFont)}" font-weight="700" font-size="22" text-anchor="middle">`,
        `<text x="${fmt(sx)}" y="${fmt(sys.trebleTopY + 17)}">${ts.numerator}</text>`,
        `<text x="${fmt(sx)}" y="${fmt(sys.trebleTopY + 37)}">${ts.denominator}</text>`,
        `<text x="${fmt(sx)}" y="${fmt(sys.bassTopY + 17)}">${ts.numerator}</text>`,
        `<text x="${fmt(sx)}" y="${fmt(sys.bassTopY + 37)}">${ts.denominator}</text>`,
        `</g>`,
      );
    }
  }

  // Chord symbols above treble
  for (const s of sys.chordSymbols) {
    const h = s.fontSize + 5;
    out.push(
      `<g transform="translate(${fmt(s.x)}, ${fmt(s.y)})">`,
      `<rect x="${fmt(-s.width * 0.5)}" y="${fmt(-h * 0.5)}" width="${fmt(s.width)}" height="${fmt(h)}" rx="4" fill="#faf6ee" stroke="#9b7b44" stroke-width="0.9"/>`,
      `<text y="${fmt(s.fontSize * 0.35)}" text-anchor="middle" font-family="${escapeXml(sansFont)}" font-size="${fmt(s.fontSize)}" font-weight="700" fill="#4f2c07">${escapeXml(s.symbol)}</text>`,
      `</g>`,
    );
  }

  // Tempo labels
  for (const t of sys.tempoLabels) {
    out.push(
      `<text x="${fmt(t.x)}" y="${fmt(t.y)}" font-family="${escapeXml(serifFont)}" font-style="italic" font-weight="700" font-size="11.5" fill="#1f1f1f">${escapeXml(t.label)}</text>`,
    );
  }

  // Fermatas
  for (const f of sys.fermatas) {
    out.push(
      `<g transform="translate(${fmt(f.x)}, ${fmt(f.y)})">`,
      `<path d="${f.inverted ? 'M -8.5 0 Q 0 10.5 8.5 0' : 'M -8.5 0 Q 0 -10.5 8.5 0'}" fill="none" stroke="#111111" stroke-width="1.75" stroke-linecap="round"/>`,
      `<circle cx="0" cy="${f.inverted ? '2.2' : '-2.2'}" r="1.55" fill="#111111"/>`,
      `</g>`,
    );
  }

  // Dynamics (with subtle white knockout so barlines never cut through glyphs)
  for (const d of sys.dynamics) {
    out.push(
      `<text x="${fmt(d.x)}" y="${fmt(d.y)}" font-family="${escapeXml(serifFont)}" font-style="italic" font-weight="700" font-size="13.5" text-anchor="middle" fill="#111111" stroke="#ffffff" stroke-width="3" stroke-linejoin="round" style="paint-order:stroke fill">${escapeXml(d.marking)}</text>`,
    );
  }

  // Sustain pedals
  for (const p of sys.pedals) {
    if (p.isCompactBracket) {
      out.push(
        `<path d="M ${fmt(p.x1)} ${fmt(p.y - 5)} L ${fmt(p.x1)} ${fmt(p.y + 2)} L ${fmt(p.x2)} ${fmt(p.y + 2)}${p.hasReleaseHook ? ` L ${fmt(p.x2)} ${fmt(p.y - 5)}` : ''}" fill="none" stroke="#222222" stroke-width="1.05"/>`,
      );
      continue;
    }
    const lineStart = p.showLabel ? p.x1 + A4_PEDAL_LABEL_WIDTH : p.x1;
    if (p.showLabel) {
      out.push(
        `<text x="${fmt(p.x1)}" y="${fmt(p.y + 4)}" font-family="${escapeXml(serifFont)}" font-style="italic" font-weight="700" font-size="11.2" fill="#222222">Ped.</text>`,
      );
    }
    if (p.x2 > lineStart + 1) {
      out.push(
        `<line x1="${fmt(lineStart)}" x2="${fmt(p.x2)}" y1="${fmt(p.y + 2)}" y2="${fmt(p.y + 2)}" stroke="#222222" stroke-width="1.05"/>`,
      );
    }
    if (p.hasReleaseHook) {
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

  // Rests
  for (const r of sys.rests) {
    out.push(renderRestSvg(r.kind, r.x, r.y, r.hasDot));
  }

  // Ties
  for (const tie of sys.ties) {
    out.push(
      `<path d="${buildTiePath(tie.x1, tie.y1, tie.x2, tie.y2, tie.curveDir, 3.8)}" fill="none" stroke="#111111" stroke-width="1.25"/>`,
    );
  }

  // Beams (primary, secondary, tertiary for 32nd notes, plus tuplet labels)
  for (const b of sys.beams) {
    out.push(
      `<line x1="${fmt(b.primary.x1)}" y1="${fmt(b.primary.y1)}" x2="${fmt(b.primary.x2)}" y2="${fmt(b.primary.y2)}" stroke="#111111" stroke-width="3.6" stroke-linecap="butt"/>`,
    );
    for (const sec of b.secondary) {
      out.push(
        `<line x1="${fmt(sec.x1)}" y1="${fmt(sec.y1)}" x2="${fmt(sec.x2)}" y2="${fmt(sec.y2)}" stroke="#111111" stroke-width="2.9" stroke-linecap="butt"/>`,
      );
    }
    for (const tert of b.tertiary) {
      out.push(
        `<line x1="${fmt(tert.x1)}" y1="${fmt(tert.y1)}" x2="${fmt(tert.x2)}" y2="${fmt(tert.y2)}" stroke="#111111" stroke-width="2.5" stroke-linecap="butt"/>`,
      );
    }
    if (b.tupletLabel) {
      out.push(
        `<text x="${fmt(b.tupletLabel.x)}" y="${fmt(b.tupletLabel.y)}" font-family="${escapeXml(serifFont)}" font-style="italic" font-weight="700" font-size="10.5" text-anchor="middle" fill="#111111">${escapeXml(b.tupletLabel.text)}</text>`,
      );
    }
  }

  // Chords, stems, flags, arpeggios, ledger lines, accidentals, noteheads, dots, badges
  for (const c of sys.chords) {
    if (c.hasStem) {
      out.push(
        `<line x1="${fmt(c.stemX)}" x2="${fmt(c.stemX)}" y1="${fmt(c.stemBaseY)}" y2="${fmt(c.stemTipY)}" stroke="#111111" stroke-width="1.25"/>`,
      );
    }
    if (!c.isBeamed && c.flags >= 1) {
      out.push(`<path d="${buildPianoFlagPath(c.stemX, c.stemTipY, c.stemDir, 1)}" fill="#111111"/>`);
      if (c.flags >= 2) {
        out.push(`<path d="${buildPianoFlagPath(c.stemX, c.stemTipY, c.stemDir, 2)}" fill="#111111"/>`);
      }
      if (c.flags >= 3) {
        const yOff = -c.stemDir * 14;
        out.push(
          `<path d="${buildPianoFlagPath(c.stemX, c.stemTipY + yOff, c.stemDir, 1)}" fill="#111111"/>`,
        );
      }
    }
    if (c.isRolled && c.arpeggioX !== undefined && c.segments.length >= 2) {
      const ys = c.segments.map((s) => s.y);
      out.push(
        `<path d="${buildArpeggioPath(c.arpeggioX, Math.min(...ys), Math.max(...ys))}" fill="none" stroke="#111111" stroke-width="1.4" stroke-linecap="round"/>`,
      );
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
        out.push(renderAccidentalVectorSvg(seg.accidentalSymbol, nx + seg.accidentalOffsetX, ny));
      }
      out.push(
        `<ellipse cx="${fmt(nx)}" cy="${fmt(ny)}" rx="5.6" ry="4.0" transform="rotate(-18 ${fmt(nx)} ${fmt(ny)})" fill="${c.isHollow ? '#ffffff' : '#111111'}" stroke="#111111" stroke-width="${c.isHollow ? '1.8' : '0.9'}"/>`,
      );
    }
    for (const dot of c.dots) {
      out.push(`<circle cx="${fmt(dot.x)}" cy="${fmt(dot.y)}" r="1.85" fill="#111111"/>`);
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
      if (isShiftFinger) {
        const label = c.badgeLines[0];
        const ringY = c.badgeAnchorY - badgeFontSize * 0.34;
        if (label.length <= 1) {
          out.push(
            `<circle cx="${fmt(c.x)}" cy="${fmt(ringY)}" r="7.2" fill="#f0fdfa" stroke="#0f766e" stroke-width="1.15"/>`,
          );
        } else {
          const pillW = Math.max(15.0, label.length * 5.8 + 7.2);
          out.push(
            `<rect x="${fmt(c.x - pillW * 0.5)}" y="${fmt(ringY - 6.9)}" width="${fmt(pillW)}" height="13.8" rx="6.9" fill="#f0fdfa" stroke="#0f766e" stroke-width="1.15"/>`,
          );
        }
      }
      const baseY =
        c.hand === 'right'
          ? c.badgeAnchorY - (c.badgeLines.length - 1) * badgeLineGap
          : c.badgeAnchorY;
      const fill = isShiftFinger ? '#115e59' : '#2f2f2f';
      out.push(
        `<text x="${fmt(c.x)}" y="${fmt(baseY)}" font-family="${escapeXml(badgeFont)}" font-size="${fmt(badgeFontSize)}" font-weight="700" text-anchor="middle" fill="${fill}">`,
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
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${A4_PAGE_WIDTH} ${A4_PAGE_HEIGHT}" width="${A4_PAGE_WIDTH}" height="${A4_PAGE_HEIGHT}" shape-rendering="geometricPrecision">`,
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
    parts.push(
      `<text x="${A4_MARGIN_X}" y="${fmt(metaY)}" font-family="${escapeXml(sansFont)}" font-size="10.5" font-weight="600" text-anchor="start" fill="#3a3a3a">${escapeXml(tb.metaLine)}</text>`,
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
  for (const sys of page.systems) {
    parts.push(renderSystemSvg(sys, doc, serifFont, sansFont));
  }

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
