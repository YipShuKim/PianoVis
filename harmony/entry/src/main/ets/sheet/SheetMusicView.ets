/**
 * High-contrast ArkUI Canvas grand staff sheet music view.
 *
 * - Light mode: warm parchment #FAF7F0 paper, #1C1917 ink, LH #1D4ED8, RH #B45309, staff #817A74.
 * - Dark mode: high-contrast dark slate #121622 paper, #F3F4F6 ink, LH #7DD3FC, RH #FBBF24, staff #73849C.
 * - Pauses all redraws when overlayState.isActive === false (backgrounded / hidden).
 * - Vector-drawn clefs, brace, accidentals, flags, and rests avoid missing-glyph tofu across devices.
 * - Full tap & drag-to-seek using SheetEngravingEngine.hitTestTime.
 */

import {
  BASS_BOTTOM_STEP,
  beatToTimeSec,
  beatToViewportX,
  computeStaffMetrics,
  detectChordSymbol,
  FLAT_ORDER_BASS,
  FLAT_ORDER_TREBLE,
  formatNoteBadgeText,
  getVisibleSlice,
  lowerBound,
  resolvePlayheadX,
  SHARP_ORDER_BASS,
  SHARP_ORDER_TREBLE,
  SheetEngravingEngine,
  SheetLayoutResult,
  SheetPages,
  SheetRestItem,
  SheetSegment,
  SheetStaffMetrics,
  tieDirectionForSegment,
  timeSecToBeat,
  TREBLE_BOTTOM_STEP,
  yForDiatonicStep
} from './SheetEngravingEngine';
import {
  createEmptySheetScore,
  resolveSheetContrastPalette,
  SheetAccidental,
  SheetBadgeMode,
  SheetContrastPalette,
  SheetHand,
  SheetHandMode,
  SheetOverlayState,
  SheetScoreData,
  SheetSolfegeSystem
} from './SheetTypes';

const NOTE_TILT_RADIANS: number = (-18.0 * Math.PI) / 180.0;
const DRAG_THRESHOLD_VP: number = 3.5;

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawTrebleClef(
  ctx: CanvasRenderingContext2D,
  cx: number,
  trebleBottom: number,
  lineSpacing: number,
  color: string
): void {
  const gLineY = trebleBottom - lineSpacing; // G4 line (2nd from bottom)
  const s = lineSpacing;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Inner G-line curl
  ctx.lineWidth = Math.max(1.1, s * 0.22);
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.10, gLineY + s * 0.16);
  ctx.bezierCurveTo(
    cx - s * 0.55, gLineY - s * 0.05,
    cx - s * 0.48, gLineY - s * 0.92,
    cx + s * 0.16, gLineY - s * 0.85
  );
  ctx.bezierCurveTo(
    cx + s * 0.86, gLineY - s * 0.78,
    cx + s * 0.94, gLineY + s * 0.45,
    cx + s * 0.08, gLineY + s * 0.88
  );
  ctx.bezierCurveTo(
    cx - s * 0.88, gLineY + s * 1.15,
    cx - s * 1.12, gLineY - s * 0.45,
    cx - s * 0.18, gLineY - s * 1.55
  );
  // Ascending spine to top loop
  ctx.bezierCurveTo(
    cx + s * 0.56, gLineY - s * 2.40,
    cx + s * 0.72, gLineY - s * 3.40,
    cx + s * 0.24, gLineY - s * 3.95
  );
  ctx.bezierCurveTo(
    cx - s * 0.12, gLineY - s * 4.30,
    cx - s * 0.42, gLineY - s * 3.55,
    cx - s * 0.12, gLineY - s * 2.25
  );
  // Main vertical stem descending below treble staff
  ctx.lineTo(cx + s * 0.26, trebleBottom + s * 1.10);
  ctx.bezierCurveTo(
    cx + s * 0.34, trebleBottom + s * 1.66,
    cx - s * 0.34, trebleBottom + s * 1.85,
    cx - s * 0.50, trebleBottom + s * 1.38
  );
  ctx.stroke();

  // Bottom tail finial dot
  ctx.beginPath();
  ctx.arc(cx - s * 0.44, trebleBottom + s * 1.28, Math.max(1.2, s * 0.24), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBassClef(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bassTop: number,
  lineSpacing: number,
  color: string
): void {
  const fLineY = bassTop + lineSpacing; // F3 line (4th from bottom)
  const s = lineSpacing;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';

  // F3 starting bulb
  ctx.beginPath();
  ctx.arc(cx - s * 0.36, fLineY + s * 0.06, Math.max(1.4, s * 0.34), 0, Math.PI * 2);
  ctx.fill();

  // Sweeping comma body
  ctx.lineWidth = Math.max(1.3, s * 0.32);
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.36, fLineY - s * 0.10);
  ctx.bezierCurveTo(
    cx - s * 0.30, bassTop - s * 0.16,
    cx + s * 0.78, bassTop - s * 0.06,
    cx + s * 0.72, bassTop + s * 1.15
  );
  ctx.bezierCurveTo(
    cx + s * 0.66, bassTop + s * 2.22,
    cx - s * 0.12, bassTop + s * 2.95,
    cx - s * 0.80, bassTop + s * 3.25
  );
  ctx.stroke();

  // Two dots straddling F3 line
  const dotR = Math.max(1.0, s * 0.19);
  ctx.beginPath();
  ctx.arc(cx + s * 1.10, fLineY - s * 0.44, dotR, 0, Math.PI * 2);
  ctx.arc(cx + s * 1.10, fLineY + s * 0.48, dotR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAccidentalGlyph(
  ctx: CanvasRenderingContext2D,
  acc: SheetAccidental,
  x: number,
  y: number,
  lineSpacing: number,
  color: string
): void {
  const s = Math.max(3.6, lineSpacing);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (acc === 'sharp') {
    const dx = s * 0.22;
    const h = s * 0.92;
    const bw = s * 0.42;
    ctx.lineWidth = Math.max(0.8, s * 0.11);
    ctx.beginPath();
    ctx.moveTo(x - dx, y - h);
    ctx.lineTo(x - dx, y + h);
    ctx.moveTo(x + dx, y - h * 1.08);
    ctx.lineTo(x + dx, y + h * 0.92);
    ctx.stroke();

    ctx.lineWidth = Math.max(1.2, s * 0.20);
    ctx.beginPath();
    ctx.moveTo(x - bw, y - s * 0.18);
    ctx.lineTo(x + bw, y - s * 0.34);
    ctx.moveTo(x - bw, y + s * 0.36);
    ctx.lineTo(x + bw, y + s * 0.20);
    ctx.stroke();
  } else if (acc === 'flat') {
    const stemX = x - s * 0.18;
    ctx.lineWidth = Math.max(0.85, s * 0.13);
    ctx.beginPath();
    ctx.moveTo(stemX, y - s * 1.10);
    ctx.lineTo(stemX, y + s * 0.42);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(stemX, y - s * 0.08);
    ctx.bezierCurveTo(
      stemX + s * 0.52, y - s * 0.42,
      stemX + s * 0.62, y + s * 0.18,
      stemX, y + s * 0.42
    );
    ctx.stroke();
  } else if (acc === 'natural') {
    const dx = s * 0.20;
    ctx.lineWidth = Math.max(0.8, s * 0.11);
    ctx.beginPath();
    ctx.moveTo(x - dx, y - s * 0.95);
    ctx.lineTo(x - dx, y + s * 0.34);
    ctx.moveTo(x + dx, y - s * 0.34);
    ctx.lineTo(x + dx, y + s * 0.95);
    ctx.stroke();

    ctx.lineWidth = Math.max(1.2, s * 0.20);
    ctx.beginPath();
    ctx.moveTo(x - dx, y - s * 0.20);
    ctx.lineTo(x + dx, y - s * 0.34);
    ctx.moveTo(x - dx, y + s * 0.34);
    ctx.lineTo(x + dx, y + s * 0.20);
    ctx.stroke();
  } else if (acc === 'double-sharp') {
    const r = s * 0.32;
    ctx.lineWidth = Math.max(0.8, s * 0.13);
    ctx.beginPath();
    ctx.moveTo(x - r, y - r);
    ctx.lineTo(x + r, y + r);
    ctx.moveTo(x - r, y + r);
    ctx.lineTo(x + r, y - r);
    ctx.stroke();
    const corner = s * 0.12;
    ctx.fillRect(x - r - corner * 0.5, y - r - corner * 0.5, corner, corner);
    ctx.fillRect(x + r - corner * 0.5, y - r - corner * 0.5, corner, corner);
    ctx.fillRect(x - r - corner * 0.5, y + r - corner * 0.5, corner, corner);
    ctx.fillRect(x + r - corner * 0.5, y + r - corner * 0.5, corner, corner);
  } else {
    drawAccidentalGlyph(ctx, 'flat', x - s * 0.26, y, lineSpacing, color);
    drawAccidentalGlyph(ctx, 'flat', x + s * 0.22, y, lineSpacing, color);
  }
  ctx.restore();
}

function drawRestGlyph(
  ctx: CanvasRenderingContext2D,
  rest: SheetRestItem,
  x: number,
  metrics: SheetStaffMetrics,
  color: string
): void {
  const s = metrics.lineSpacing;
  const staffTop = rest.hand === 'right' ? metrics.trebleTop : metrics.bassTop;
  const midY = staffTop + s * 2.0;

  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (rest.kind === 'whole') {
    // Hangs below 4th line (2nd line from top)
    ctx.fillRect(x - s * 0.52, staffTop + s * 1.0, s * 1.04, s * 0.48);
  } else if (rest.kind === 'half') {
    // Sits on 3rd line (middle line)
    ctx.fillRect(x - s * 0.52, midY - s * 0.48, s * 1.04, s * 0.48);
  } else if (rest.kind === 'quarter') {
    ctx.lineWidth = Math.max(1.15, s * 0.22);
    ctx.beginPath();
    ctx.moveTo(x - s * 0.16, midY - s * 1.10);
    ctx.lineTo(x + s * 0.30, midY - s * 0.48);
    ctx.lineTo(x - s * 0.22, midY + s * 0.08);
    ctx.lineTo(x + s * 0.28, midY + s * 0.68);
    ctx.bezierCurveTo(
      x - s * 0.12, midY + s * 0.48,
      x - s * 0.38, midY + s * 0.90,
      x + s * 0.05, midY + s * 1.24
    );
    ctx.stroke();
  } else {
    // Eighth / sixteenth rest
    const count = rest.kind === 'sixteenth' ? 2 : 1;
    ctx.lineWidth = Math.max(0.95, s * 0.14);
    ctx.beginPath();
    ctx.moveTo(x + s * 0.24, midY - s * 0.62);
    ctx.lineTo(x - s * 0.16, midY + s * (count === 2 ? 1.22 : 0.85));
    ctx.stroke();
    for (let i = 0; i < count; i++) {
      const oy = i * s * 0.62;
      ctx.beginPath();
      ctx.arc(x - s * 0.14 - i * s * 0.12, midY - s * 0.56 + oy, Math.max(1.2, s * 0.22), 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - s * 0.06 - i * s * 0.12, midY - s * 0.44 + oy);
      ctx.quadraticCurveTo(x + s * 0.14, midY - s * 0.28 + oy, x + s * 0.24 - i * s * 0.08, midY - s * 0.62 + oy);
      ctx.stroke();
    }
  }

  if (rest.dots > 0) {
    const dotR = Math.max(0.9, s * 0.14);
    for (let d = 0; d < rest.dots; d++) {
      ctx.beginPath();
      ctx.arc(x + s * (0.78 + d * 0.42), staffTop + s * 1.5, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawNoteFlag(
  ctx: CanvasRenderingContext2D,
  stemX: number,
  stemEndY: number,
  stemUp: boolean,
  flagCount: number,
  lineSpacing: number,
  color: string
): void {
  const unit = lineSpacing / 10.0;
  ctx.save();
  ctx.translate(stemX, stemEndY);
  ctx.scale(unit, stemUp ? unit : -unit);
  ctx.fillStyle = color;
  for (let i = 0; i < flagCount; i++) {
    ctx.beginPath();
    ctx.moveTo(-0.6, 0);
    ctx.lineTo(0.6, 0);
    ctx.bezierCurveTo(1.6, 7, 13.6, 8, 7.6, 21);
    ctx.bezierCurveTo(9.6, 10, 3.6, 10, -0.6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.translate(0, 7.0);
  }
  ctx.restore();
}

@Component
export struct SheetMusicView {
  @Prop @Watch('onScoreChanged') score: SheetScoreData = createEmptySheetScore();
  @Prop @Watch('onOverlayChanged') overlayState: SheetOverlayState = {
    currentTimeSec: 0,
    isActive: true
  };
  @Prop @Watch('onThemeChanged') isDark: boolean = true;

  onSeekTime?: (timeSec: number) => void;
  onSeekBeat?: (beat: number) => void;

  private readonly renderSettings: RenderingContextSettings = new RenderingContextSettings(true);
  private readonly ctx: CanvasRenderingContext2D = new CanvasRenderingContext2D(this.renderSettings);

  private canvasReady: boolean = false;
  @State private viewWidth: number = 0;
  @State private viewHeight: number = 0;
  private layout: SheetLayoutResult | null = null;
  private layoutSignature: string = '';
  private metrics: SheetStaffMetrics | null = null;
  private pages: SheetPages | null = null;

  private pendingRedraw: boolean = false;
  private lastDrawBeat: number = NaN;
  private lastDrawDark: boolean | null = null;
  private lastDrawSig: string = '';
  private lastActiveState: boolean = true;

  // Touch seek tracking
  private isTouchDown: boolean = false;
  private touchStartX: number = 0;
  private touchStartY: number = 0;
  private dragStartBeat: number = 0;
  private tapTargetBeat: number = 0;
  private didExceedDrag: boolean = false;

  aboutToAppear(): void {
    this.ensureLayout();
  }

  aboutToDisappear(): void {
    this.pendingRedraw = false;
    this.canvasReady = false;
  }

  private onScoreChanged(): void {
    this.layoutSignature = '';
    this.ensureLayout();
    this.requestRedraw(true);
  }

  private onThemeChanged(): void {
    this.requestRedraw(true);
  }

  private onOverlayChanged(): void {
    const active = this.overlayState.isActive !== false;
    if (!active) {
      this.pendingRedraw = false;
      this.lastActiveState = false;
      return;
    }
    const resumed = !this.lastActiveState && active;
    this.lastActiveState = true;
    const prevSig = this.layoutSignature;
    this.ensureLayout();
    this.requestRedraw(resumed || prevSig !== this.layoutSignature);
  }

  private getHandMode(): SheetHandMode {
    return this.overlayState.handMode ?? 'both';
  }

  private getBadgeMode(): SheetBadgeMode {
    if (this.overlayState.showFingering === false && this.overlayState.badgeMode === 'finger') {
      return 'none';
    }
    return this.overlayState.badgeMode ?? 'finger';
  }

  private getSolfegeSystem(): SheetSolfegeSystem {
    return this.overlayState.solfegeSystem ?? 'fixed';
  }

  private getTempoScale(): number {
    const t = this.overlayState.tempoScale ?? 1.0;
    return Number.isFinite(t) && t > 0 ? t : 1.0;
  }

  private ensureLayout(): void {
    const hm = this.getHandMode();
    const ts = this.getTempoScale();
    const notesLen = this.score.notes ? this.score.notes.length : 0;
    const sig = `${this.score.id}|n${notesLen}|b${this.score.totalBeats}|hm${hm}|ts${ts.toFixed(2)}|ks${this.score.keySignature.sharps}`;
    if (this.layout !== null && this.layoutSignature === sig) {
      return;
    }
    this.layout = SheetEngravingEngine.buildLayout(this.score, hm, ts);
    this.layoutSignature = sig;
    this.rebuildMetrics();
  }

  private rebuildMetrics(): void {
    if (this.layout === null || this.viewWidth <= 2 || this.viewHeight <= 2) {
      this.metrics = null;
      this.pages = null;
      return;
    }
    const paged = SheetPages.enabled(this.layout.bpm, this.layout.effectiveTempoScale);
    const m = computeStaffMetrics(this.viewWidth, this.viewHeight, this.layout, paged);
    this.metrics = m;
    this.pages = paged
      ? new SheetPages(
          this.layout.measureBarBeats,
          this.layout.totalBeats,
          Math.max(2.0, (m.width - m.headerWidth) / m.beatScale)
        )
      : null;
  }

  private resolveCurrentBeat(): number {
    if (this.layout === null) {
      return 0;
    }
    const explicitBeat = this.overlayState.currentBeat;
    if (explicitBeat !== undefined && Number.isFinite(explicitBeat)) {
      return Math.max(0, Math.min(this.layout.totalBeats, explicitBeat));
    }
    const timeSec = Number.isFinite(this.overlayState.currentTimeSec)
      ? Math.max(0, this.overlayState.currentTimeSec)
      : 0;
    return timeSecToBeat(timeSec, this.layout);
  }

  private requestRedraw(force: boolean): void {
    if (!this.canvasReady || this.overlayState.isActive === false) {
      return;
    }
    const beat = this.resolveCurrentBeat();
    const stateSig = `${this.layoutSignature}|bm${this.getBadgeMode()}|ss${this.getSolfegeSystem()}|p${this.overlayState.showPedal === false ? 0 : 1}|d${this.overlayState.showDynamics === false ? 0 : 1}|c${this.overlayState.showChordSymbols === false ? 0 : 1}|m${this.overlayState.showHandMarkers === false ? 0 : 1}|w${Math.round(this.viewWidth)}|h${Math.round(this.viewHeight)}`;
    if (!force &&
      this.lastDrawDark === this.isDark &&
      this.lastDrawSig === stateSig &&
      Math.abs(beat - this.lastDrawBeat) < 1e-4) {
      return;
    }
    if (this.pendingRedraw && !force) {
      return;
    }
    this.pendingRedraw = true;
    this.drawFrame(beat, stateSig);
    this.pendingRedraw = false;
  }

  private drawFrame(currentBeat: number, stateSig: string): void {
    if (this.viewWidth <= 2 || this.viewHeight <= 2) {
      return;
    }
    this.ensureLayout();
    if (this.metrics === null) {
      this.rebuildMetrics();
    }
    const layout = this.layout;
    const metrics = this.metrics;
    if (layout === null || metrics === null) {
      return;
    }
    const palette = resolveSheetContrastPalette(this.isDark);
    const ctx = this.ctx;
    const width = metrics.width;
    const height = metrics.height;

    this.lastDrawBeat = currentBeat;
    this.lastDrawDark = this.isDark;
    this.lastDrawSig = stateSig;

    ctx.save();
    ctx.clearRect(0, 0, width, height);

    // 1. Paper background gradient (warm parchment light / dark slate dark)
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0.0, palette.paperHex);
    bgGrad.addColorStop(1.0, palette.paperBottomHex);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Soft center glow
    const glowR = Math.max(width, height) * 0.56;
    const centerGlow = ctx.createRadialGradient(
      width * 0.5, height * 0.5, 10,
      width * 0.5, height * 0.5, glowR
    );
    centerGlow.addColorStop(0.0, palette.paperGlowColor);
    centerGlow.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, width, height);

    // 2. Full-width grand staff lines (5 treble + 5 bass)
    ctx.strokeStyle = palette.staffLineHex;
    ctx.lineWidth = metrics.lineSpacing < 5.0 ? 0.9 : 1.0;
    ctx.beginPath();
    const staffLeftX = 12;
    const staffRightX = width - 8;
    for (let i = 0; i < 5; i++) {
      const ty = metrics.trebleTop + i * metrics.lineSpacing;
      ctx.moveTo(staffLeftX, ty);
      ctx.lineTo(staffRightX, ty);
      const by = metrics.bassTop + i * metrics.lineSpacing;
      ctx.moveTo(staffLeftX, by);
      ctx.lineTo(staffRightX, by);
    }
    ctx.stroke();

    // 3. Scrolling music region clipped right of the sticky clef header
    const playheadX = resolvePlayheadX(currentBeat, metrics, this.pages);
    const clipX = metrics.headerWidth - 4;
    const slice = getVisibleSlice(layout, metrics, currentBeat, playheadX);
    const handMode = this.getHandMode();
    const badgeMode = this.getBadgeMode();
    const solfegeSystem = this.getSolfegeSystem();
    const showPedal = this.overlayState.showPedal !== false && metrics.showPedalLane;
    const showDynamics = this.overlayState.showDynamics !== false;
    const showChords = this.overlayState.showChordSymbols !== false && metrics.showChordLane;
    const showHandMarkers = this.overlayState.showHandMarkers !== false;
    const activeIds = new Set<string>();
    const rawActiveIds = this.overlayState.activeNoteIds;
    if (rawActiveIds !== undefined) {
      for (let i = 0; i < rawActiveIds.length; i++) {
        activeIds.add(rawActiveIds[i]);
      }
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(clipX, 0, Math.max(0, width - clipX), height);
    ctx.clip();

    // 3a. Measure barlines, mid-score time signatures & measure numbers
    this.drawMeasures(ctx, layout, metrics, palette, currentBeat, playheadX, slice.firstMeasureIdx, slice.lastMeasureIdx);

    // 3b. End double barline
    const endBarX = beatToViewportX(layout.totalBeats, currentBeat, playheadX, metrics);
    if (endBarX >= clipX - 12 && endBarX <= width + 12) {
      ctx.strokeStyle = palette.endBarThinColor;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(endBarX - 5, metrics.trebleTop);
      ctx.lineTo(endBarX - 5, metrics.bassBottom);
      ctx.stroke();

      ctx.strokeStyle = palette.endBarThickColor;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(endBarX, metrics.trebleTop);
      ctx.lineTo(endBarX, metrics.bassBottom);
      ctx.stroke();
    }

    // 3c. Chord symbols above treble staff
    if (showChords && slice.lastChordIdx >= slice.firstChordIdx) {
      ctx.font = `bold ${metrics.fontSizeChord.toFixed(1)}vp sans-serif`;
      ctx.fillStyle = palette.chordSymbolHex;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let lastChordRightX = -999;
      for (let i = slice.firstChordIdx; i <= slice.lastChordIdx; i++) {
        const ch = layout.chordSymbols[i];
        const x = beatToViewportX(ch.beat, currentBeat, playheadX, metrics);
        if (x < clipX - 24 || x > width + 24) {
          continue;
        }
        const halfW = ctx.measureText(ch.symbol).width * 0.5;
        if (x - halfW < lastChordRightX + 4) {
          continue;
        }
        ctx.fillText(ch.symbol, x, metrics.chordY);
        lastChordRightX = x + halfW;
      }
    }

    // 3d. Sustain pedal brackets & active highlight
    if (showPedal && slice.lastPedalIdx >= slice.firstPedalIdx) {
      this.drawPedalLane(ctx, layout, metrics, palette, currentBeat, playheadX, slice.firstPedalIdx, slice.lastPedalIdx);
    }

    // 3e. Dynamics markings in inter-staff gutter
    if (showDynamics && slice.lastDynamicIdx >= slice.firstDynamicIdx) {
      ctx.font = `italic bold ${metrics.fontSizeDynamic.toFixed(1)}vp serif`;
      ctx.fillStyle = palette.dynamicHex;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = slice.firstDynamicIdx; i <= slice.lastDynamicIdx; i++) {
        const dyn = layout.dynamics[i];
        const x = beatToViewportX(dyn.beat, currentBeat, playheadX, metrics);
        if (x >= clipX - 24 && x <= width + 24) {
          ctx.fillText(dyn.marking, x, metrics.dynY);
        }
      }
    }

    // 3f. Rests
    if (slice.lastRestIdx >= slice.firstRestIdx) {
      for (let i = slice.firstRestIdx; i <= slice.lastRestIdx; i++) {
        const rest = layout.rests[i];
        const matchesHand = handMode === 'both' || handMode === rest.hand;
        if (!matchesHand) {
          continue;
        }
        const displayBeat = rest.kind === 'whole' ? (rest.beat + rest.endBeat) * 0.5 : rest.beat;
        const rx = beatToViewportX(displayBeat, currentBeat, playheadX, metrics);
        if (rx < clipX - 18 || rx > width + 18) {
          continue;
        }
        drawRestGlyph(ctx, rest, rx, metrics, palette.restColor);
      }
    }

    // 3g. Notes: ties, cross-hand dashed lines, ledger lines, accidentals, noteheads, stems, flags, annotations
    const labelEndMap = new Map<SheetHand, number>();
    if (slice.lastSegmentIdx >= slice.firstSegmentIdx) {
      this.drawNotes(
        ctx, layout, metrics, palette, currentBeat, playheadX,
        slice.firstSegmentIdx, slice.lastSegmentIdx,
        handMode, badgeMode, solfegeSystem, showHandMarkers, showPedal, activeIds, labelEndMap
      );
    }

    // 3h. Beams
    if (slice.lastBeamIdx >= slice.firstBeamIdx) {
      this.drawBeams(ctx, layout, metrics, palette, currentBeat, playheadX, slice.firstBeamIdx, slice.lastBeamIdx, handMode);
    }

    // 3i. Subtle veil behind playhead when scrolling
    if (this.pages === null && playheadX > clipX + 2) {
      const fadeGrad = ctx.createLinearGradient(clipX, 0, playheadX, 0);
      fadeGrad.addColorStop(0.0, palette.pastFadeSolid);
      fadeGrad.addColorStop(0.18, palette.pastFadeMid);
      fadeGrad.addColorStop(0.92, palette.pastFadeMid);
      fadeGrad.addColorStop(1.0, palette.pastFadeClear);
      ctx.fillStyle = fadeGrad;
      ctx.fillRect(clipX, 0, playheadX - clipX, height);
    }

    ctx.restore(); // End scrolling clip

    // 4. Playback cursor / playhead halo & bead
    this.drawPlayhead(ctx, playheadX, metrics, palette);

    // 5. Sticky grand-staff header (brace, left bar, clefs, key signature, time signature)
    this.drawHeader(ctx, layout, metrics, palette, currentBeat);

    // 6. Subtle top & bottom paper vignettes
    const topVig = ctx.createLinearGradient(0, 0, 0, 7);
    topVig.addColorStop(0.0, palette.vignetteTop);
    topVig.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = topVig;
    ctx.fillRect(0, 0, width, 7);

    const botVig = ctx.createLinearGradient(0, height - 9, 0, height);
    botVig.addColorStop(0.0, 'rgba(0,0,0,0)');
    botVig.addColorStop(1.0, palette.vignetteBottom);
    ctx.fillStyle = botVig;
    ctx.fillRect(0, height - 9, width, 9);

    ctx.restore();
  }

  private drawMeasures(
    ctx: CanvasRenderingContext2D,
    layout: SheetLayoutResult,
    metrics: SheetStaffMetrics,
    palette: SheetContrastPalette,
    currentBeat: number,
    playheadX: number,
    firstIdx: number,
    lastIdx: number
  ): void {
    const clipX = metrics.headerWidth - 4;
    ctx.font = `600 ${metrics.fontSizeBarNum.toFixed(1)}vp monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    let lastBarNumRightX = -9999;

    for (let i = firstIdx; i <= lastIdx; i++) {
      if (i < 0 || i >= layout.measures.length) {
        continue;
      }
      const measure = layout.measures[i];
      const barInfo = SheetEngravingEngine.resolveBarlineX(
        measure.barlineBeat, layout, metrics, currentBeat, playheadX
      );
      if (barInfo.x >= clipX - 4 && barInfo.x <= metrics.width + 4) {
        ctx.strokeStyle = palette.barLineColor;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        const topY = barInfo.crowded ? metrics.trebleBottom : metrics.trebleTop;
        const botY = barInfo.crowded ? metrics.bassTop : metrics.bassBottom;
        ctx.moveTo(barInfo.x, topY);
        ctx.lineTo(barInfo.x, botY);
        ctx.stroke();

        const barLabel = `${measure.index}`;
        const labelX = barInfo.x + 3.0;
        if (labelX >= clipX + 1.0 && labelX + ctx.measureText(barLabel).width <= metrics.width - 3 && labelX >= lastBarNumRightX + 4.0) {
          ctx.fillStyle = palette.barNumberHex;
          ctx.fillText(barLabel, labelX, metrics.barNumY);
          lastBarNumRightX = labelX + ctx.measureText(barLabel).width;
        }

        if (measure.showTimeSignature) {
          const tsX = barInfo.x + metrics.lineSpacing * 1.3;
          ctx.save();
          ctx.font = `bold ${metrics.fontSizeTimeSig.toFixed(1)}vp serif`;
          ctx.fillStyle = palette.timeSigColor;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const numText = `${measure.timeSignature.numerator}`;
          const denText = `${measure.timeSignature.denominator}`;
          ctx.fillText(numText, tsX, metrics.trebleTop + metrics.lineSpacing * 1.0);
          ctx.fillText(denText, tsX, metrics.trebleTop + metrics.lineSpacing * 3.0);
          ctx.fillText(numText, tsX, metrics.bassTop + metrics.lineSpacing * 1.0);
          ctx.fillText(denText, tsX, metrics.bassTop + metrics.lineSpacing * 3.0);
          ctx.restore();
        }
      }
    }
  }

  private drawPedalLane(
    ctx: CanvasRenderingContext2D,
    layout: SheetLayoutResult,
    metrics: SheetStaffMetrics,
    palette: SheetContrastPalette,
    currentBeat: number,
    playheadX: number,
    firstIdx: number,
    lastIdx: number
  ): void {
    const labelW = metrics.isTight ? 21 : 25;
    ctx.font = `italic bold ${metrics.fontSizePedal.toFixed(1)}vp serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    for (let i = firstIdx; i <= lastIdx; i++) {
      const pedal = layout.pedalEvents[i];
      const x1 = beatToViewportX(pedal.startBeat, currentBeat, playheadX, metrics);
      const x2 = beatToViewportX(pedal.endBeat, currentBeat, playheadX, metrics);
      if (x2 - x1 < 8) {
        continue;
      }
      const isActive = currentBeat >= pedal.startBeat && currentBeat <= pedal.endBeat;
      const color = isActive ? palette.pedalActiveHex : palette.pedalHex;
      const labelText = pedal.label && pedal.label.length > 0 ? pedal.label : 'Ped.';

      ctx.fillStyle = color;
      const labelX = Math.max(metrics.headerWidth + 2, x1 + 1);
      if (x1 >= metrics.headerWidth - 40 && x1 <= metrics.width + 8) {
        ctx.fillText(labelText, labelX, metrics.pedY);
      } else if (isActive && x2 > metrics.headerWidth + labelW + 4) {
        ctx.fillText(labelText, metrics.headerWidth + 2, metrics.pedY);
      }

      const bStart = Math.min(x2 - 4, (x1 < metrics.headerWidth && isActive ? metrics.headerWidth + 2 : x1) + labelW);
      if (x2 > bStart + 4) {
        ctx.strokeStyle = color;
        ctx.lineWidth = isActive ? 1.55 : 1.0;
        ctx.beginPath();
        ctx.moveTo(bStart, metrics.pedY + 2);
        ctx.lineTo(x2, metrics.pedY + 2);
        ctx.lineTo(x2, metrics.pedY - 3.5);
        ctx.stroke();
      }
    }
  }

  private drawNotes(
    ctx: CanvasRenderingContext2D,
    layout: SheetLayoutResult,
    metrics: SheetStaffMetrics,
    palette: SheetContrastPalette,
    currentBeat: number,
    playheadX: number,
    firstIdx: number,
    lastIdx: number,
    handMode: SheetHandMode,
    badgeMode: SheetBadgeMode,
    solfegeSystem: SheetSolfegeSystem,
    showHandMarkers: boolean,
    showPedal: boolean,
    activeIds: Set<string>,
    labelEndMap: Map<SheetHand, number>
  ): void {
    const rx = metrics.noteRx;
    const ry = metrics.noteRy;
    const unit = metrics.lineSpacing / 10.0;
    const bottomLimit = showPedal ? metrics.pedY - metrics.fontSizePedal * 0.55 - 2.0 : metrics.height - 2.5;
    const crossLabel = this.overlayState.crossHandLabel ?? '跨手';

    for (let idx = firstIdx; idx <= lastIdx; idx++) {
      if (idx < 0 || idx >= layout.segments.length) {
        continue;
      }
      const seg: SheetSegment = layout.segments[idx];
      const note = seg.note;
      const handMatches = handMode === 'both' || handMode === note.hand;
      const isSounding = handMatches &&
        (activeIds.has(note.id) || (currentBeat >= note.startBeat && currentBeat < seg.endBeat && currentBeat >= seg.beat));

      const centerX = beatToViewportX(seg.beat, currentBeat, playheadX, metrics);
      const x = centerX + seg.headOffset * metrics.lineSpacing;
      const y = yForDiatonicStep(seg.step, note.hand, metrics);

      const baseColor = !handMatches
        ? palette.inkDimColor
        : isSounding
          ? (note.hand === 'right' ? palette.rightHandHex : palette.leftHandHex)
          : palette.inkColor;

      // Ties
      if (seg.nextTie >= 0 && seg.nextTie < layout.segments.length) {
        const nextSeg = layout.segments[seg.nextTie];
        const dir = tieDirectionForSegment(idx, layout.segments);
        const x1 = x + 5.5 * unit;
        const x2 = beatToViewportX(nextSeg.beat, currentBeat, playheadX, metrics) + (nextSeg.headOffset * 10 - 5.5) * unit;
        const arcY = y + dir * 4.0 * unit;
        const depth = Math.min(18.0 * unit, Math.max(7.0 * unit, 5.5 * unit + Math.abs(x2 - x1) * 0.032));
        const ctrlY = arcY + dir * depth;
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = Math.max(0.95, 1.35 * unit);
        ctx.beginPath();
        ctx.moveTo(x1, arcY);
        ctx.bezierCurveTo(
          x1 + (x2 - x1) * 0.25, ctrlY,
          x1 + (x2 - x1) * 0.75, ctrlY,
          x2, arcY
        );
        ctx.stroke();
      }

      // Cross-hand dashed curve
      if (showHandMarkers && handMode === 'both' && seg.nextCross >= 0 && seg.nextCross < layout.segments.length) {
        const target = layout.segments[seg.nextCross];
        const x2 = beatToViewportX(target.beat, currentBeat, playheadX, metrics) + target.headOffset * metrics.lineSpacing;
        const y2 = yForDiatonicStep(target.step, target.note.hand, metrics);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = palette.crossLineColor;
        ctx.lineWidth = Math.max(1.0, 1.35 * unit);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo((x + x2) * 0.5 + 10 * unit, (y + y2) * 0.5, x2, y2);
        ctx.stroke();
        ctx.restore();
      }

      // Ledger lines
      if (seg.ledgerSteps.length > 0) {
        ctx.strokeStyle = handMatches ? palette.staffLineHex : palette.staffLineDimColor;
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        for (let l = 0; l < seg.ledgerSteps.length; l++) {
          const ly = yForDiatonicStep(seg.ledgerSteps[l], note.hand, metrics);
          ctx.moveTo(x - rx * 1.48, ly);
          ctx.lineTo(x + rx * 1.48, ly);
        }
        ctx.stroke();
      }

      // Accidental glyph
      if (!seg.continuation && seg.accidentalToDraw !== null) {
        drawAccidentalGlyph(
          ctx,
          seg.accidentalToDraw as SheetAccidental,
          centerX + seg.accidentalOffset * metrics.lineSpacing,
          y,
          metrics.lineSpacing,
          baseColor
        );
      }

      // Active sounding glow halo
      if (isSounding) {
        const glowR = metrics.lineSpacing * 1.35;
        const glow = ctx.createRadialGradient(x, y, 0, x, y, glowR);
        glow.addColorStop(0.0, note.hand === 'right' ? palette.rightHandGlowInner : palette.leftHandGlowInner);
        glow.addColorStop(1.0, note.hand === 'right' ? palette.rightHandGlowOuter : palette.leftHandGlowOuter);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, glowR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Tilted notehead (hollow for whole/half, solid for quarter+)
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(NOTE_TILT_RADIANS);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      if (seg.isHollow) {
        ctx.fillStyle = palette.hollowFillHex;
        ctx.fill();
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = Math.max(1.3, metrics.lineSpacing * 0.19);
        ctx.stroke();
      } else {
        ctx.fillStyle = baseColor;
        ctx.fill();
      }
      ctx.restore();

      // Augmentation dots
      if (seg.dotCount > 0) {
        const isOnLine = (note.hand === 'right' ? seg.step - TREBLE_BOTTOM_STEP : seg.step - BASS_BOTTOM_STEP) % 2 === 0;
        const dotY = isOnLine ? y - metrics.lineSpacing * 0.35 : y;
        ctx.fillStyle = baseColor;
        for (let d = 0; d < seg.dotCount; d++) {
          ctx.beginPath();
          ctx.arc(x + rx * 1.55 + d * metrics.lineSpacing * 0.42, dotY, Math.max(1.0, metrics.lineSpacing * 0.16), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Chord-level decorations (rolled wave, stem, flag, annotations) drawn once per chord
      if (idx !== seg.chordStart) {
        continue;
      }

      const chordTopSeg = layout.segments[seg.chordEnd - 1];
      const bottomY = y;
      const topY = yForDiatonicStep(chordTopSeg.step, note.hand, metrics);

      // Rolled arpeggio wave
      let hasRoll = false;
      let leftEdge = 0;
      for (let c = seg.chordStart; c < seg.chordEnd; c++) {
        const cs = layout.segments[c];
        if (cs.rolled) {
          hasRoll = true;
        }
        leftEdge = Math.min(leftEdge, cs.headOffset - 0.95, cs.accidentalOffset - 0.6);
      }
      if (hasRoll) {
        const waveX = centerX + (leftEdge - 0.45) * metrics.lineSpacing;
        const waveY = topY - 4 * unit;
        const span = Math.max(16 * unit, bottomY - topY + 8 * unit);
        const halfWaves = Math.max(3, Math.round(span / (5.5 * unit)));
        const stepY = span / halfWaves;
        ctx.save();
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = Math.max(0.95, 1.45 * unit);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(waveX, waveY);
        for (let w = 0; w < halfWaves; w++) {
          const dx = w % 2 === 0 ? -2.2 * unit : 2.2 * unit;
          ctx.quadraticCurveTo(waveX + dx, waveY + (w + 0.5) * stepY, waveX, waveY + (w + 1) * stepY);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Standalone stem & flags (when not beamed)
      const isWhole = seg.durationKind === 'whole';
      const beamIdx = layout.segmentBeamIndex[idx];
      const standaloneH = seg.flagCount > 0 ? metrics.lineSpacing * 3.35 : metrics.stemHeight;
      if (!isWhole && beamIdx < 0) {
        const stemX = centerX + (seg.stemUp ? rx : -rx) * 0.88;
        const stemEndY = seg.stemUp ? topY - standaloneH : bottomY + standaloneH;
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = Math.max(1.0, metrics.lineSpacing * 0.14);
        ctx.beginPath();
        ctx.moveTo(stemX, seg.stemUp ? bottomY : topY);
        ctx.lineTo(stemX, stemEndY);
        ctx.stroke();

        if (seg.flagCount > 0) {
          drawNoteFlag(ctx, stemX, stemEndY, seg.stemUp, seg.flagCount, metrics.lineSpacing, baseColor);
        }
      }

      // Annotations: fingering / badge, hand shift ring (#10B981), cross-hand pill (#A855F7)
      if (!handMatches) {
        continue;
      }
      let hasShift = false;
      let hasCross = false;
      const attackMidis: number[] = [];
      const labels: string[] = [];
      for (let c = seg.chordStart; c < seg.chordEnd; c++) {
        const cs = layout.segments[c];
        if (cs.continuation) {
          continue;
        }
        attackMidis.push(cs.note.midi);
        if (showHandMarkers && cs.isHandShift) {
          hasShift = true;
        }
        if (showHandMarkers && cs.isCrossover) {
          hasCross = true;
        }
      }
      if (attackMidis.length === 0) {
        continue;
      }
      if (badgeMode !== 'none') {
        if (badgeMode !== 'finger' && attackMidis.length >= 3) {
          const detected = detectChordSymbol(attackMidis, layout.keySharps);
          if (detected !== null) {
            labels.push(detected);
          }
        }
        if (labels.length === 0) {
          for (let c = seg.chordStart; c < seg.chordEnd; c++) {
            const cs = layout.segments[c];
            if (cs.continuation) {
              continue;
            }
            const label = formatNoteBadgeText(cs.note, badgeMode, layout.keySignature, solfegeSystem);
            if (label.length > 0 && labels.indexOf(label) < 0) {
              labels.push(label);
            }
          }
        }
      }
      const badgeText = labels.join('·');
      if (badgeText.length === 0 && !hasShift && !hasCross) {
        continue;
      }

      const beam = beamIdx >= 0 ? layout.beams[beamIdx] : null;
      const stemUp = beam !== null ? beam.stemUp : seg.stemUp;
      const spanTop = beam !== null ? yForDiatonicStep(beam.maxStep, note.hand, metrics) : topY;
      const spanBottom = beam !== null ? yForDiatonicStep(beam.minStep, note.hand, metrics) : bottomY;
      const sH = beam === null ? standaloneH : metrics.stemHeight;
      const outerY = note.hand === 'right'
        ? Math.min(metrics.trebleTop, spanTop - (!isWhole && stemUp ? sH : 0))
        : Math.max(metrics.bassBottom, spanBottom + (!isWhole && !stemUp ? sH : 0));

      const sign = note.hand === 'right' ? -1 : 1;
      const fontSize = metrics.fontSizeBadge;
      ctx.font = `bold ${fontSize.toFixed(1)}vp sans-serif`;
      const textW = badgeText.length > 0 ? ctx.measureText(badgeText).width : 0;
      const radius = fontSize * 0.72;
      const half = hasShift ? Math.max(radius, textW * 0.5 + 3.5) : textW * 0.5;
      // [2] Keep a crossover beside its fingering when there is no second badge lane.
      const badgeSpace = note.hand === 'right'
        ? metrics.trebleTop - metrics.fingeringTopY : bottomLimit - metrics.bassBottom;
      const inlineCross = hasCross && badgeSpace < 21 + radius;
      const crossFont = `bold ${Math.max(7.5, fontSize * 0.80).toFixed(1)}vp sans-serif`;
      let cw = 0;
      if (hasCross) {
        const badgeFont = ctx.font;
        ctx.font = crossFont;
        cw = Math.max(24, ctx.measureText(crossLabel).width + 8);
        ctx.font = badgeFont;
      }
      const extent = inlineCross ? half + cw * 0.5 + 1 : Math.max(cw * 0.5, half);
      const prevEnd = labelEndMap.get(note.hand) ?? -9999;
      if (centerX < metrics.headerWidth || centerX > metrics.width) continue;
      const groupX = Math.max(centerX, metrics.headerWidth + extent, prevEnd + extent + 1.5);
      if (groupX + extent > metrics.width - 2 || groupX - centerX > extent + 4) continue;
      labelEndMap.set(note.hand, groupX + extent);
      const drawX = inlineCross ? groupX - cw * 0.5 - 1 : groupX;

      const extraCrossOffset = hasCross && !inlineCross && (badgeText.length > 0 || hasShift) ? 13 : 0;
      const verticalExtent = hasCross ? Math.max(radius, extraCrossOffset + 6.25) : radius;
      const rawY = outerY + sign * (radius + (hasShift ? 5 : 3.5));
      const rhMinCenterY = metrics.fingeringTopY + verticalExtent;
      const rhMaxCenterY = Math.max(rhMinCenterY, metrics.trebleTop - radius - 1.0);
      const lhMaxCenterY = bottomLimit - verticalExtent - 1.0;
      const lhMinCenterY = Math.min(lhMaxCenterY, metrics.bassBottom + radius + 1.0);
      const drawY = note.hand === 'right'
        ? Math.max(rhMinCenterY, Math.min(rawY, rhMaxCenterY))
        : Math.min(lhMaxCenterY, Math.max(rawY, lhMinCenterY));

      if (badgeText.length > 0) {
        if (hasShift) {
          drawRoundedRectPath(ctx, drawX - half, drawY - radius, half * 2, radius * 2, radius);
          ctx.fillStyle = palette.shiftBadgeBgHex;
          ctx.fill();
          ctx.strokeStyle = palette.shiftAccentHex;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }
        ctx.fillStyle = hasShift ? palette.shiftBadgeTextHex : palette.inkHex;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, drawX, drawY);
      } else if (hasShift) {
        // Standalone shift ring when badge text is hidden
        ctx.strokeStyle = palette.shiftAccentHex;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(drawX, drawY, Math.max(3.6, radius * 0.65), 0, Math.PI * 2);
        ctx.stroke();
      }

      if (hasCross) {
        const cy = drawY + sign * extraCrossOffset;
        const cx = inlineCross ? groupX + half + 1 : drawX;
        ctx.font = crossFont;
        drawRoundedRectPath(ctx, cx - cw * 0.5, cy - 6.25, cw, 12.5, 6.25);
        ctx.fillStyle = palette.crossBadgeBgHex;
        ctx.fill();
        ctx.strokeStyle = palette.crossAccentHex;
        ctx.lineWidth = 1.05;
        ctx.stroke();
        ctx.fillStyle = palette.crossBadgeTextHex;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(crossLabel, cx, cy);
      }
    }
  }

  private drawBeams(
    ctx: CanvasRenderingContext2D,
    layout: SheetLayoutResult,
    metrics: SheetStaffMetrics,
    palette: SheetContrastPalette,
    currentBeat: number,
    playheadX: number,
    firstIdx: number,
    lastIdx: number,
    handMode: SheetHandMode
  ): void {
    const rx = metrics.noteRx;
    const stemOffsetX = rx * 0.88;
    const beamThick = Math.max(2.2, metrics.lineSpacing * 0.34);

    for (let i = firstIdx; i <= lastIdx; i++) {
      if (i < 0 || i >= layout.beams.length) {
        continue;
      }
      const beam = layout.beams[i];
      const matches = handMode === 'both' || handMode === beam.hand;
      const color = matches ? palette.beamColor : palette.inkDimColor;
      const extremeY = beam.stemUp
        ? yForDiatonicStep(beam.maxStep, beam.hand, metrics) - metrics.stemHeight
        : yForDiatonicStep(beam.minStep, beam.hand, metrics) + metrics.stemHeight;

      let firstX = 0;
      let lastX = 0;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.0, metrics.lineSpacing * 0.14);
      ctx.beginPath();
      for (let k = 0; k < beam.noteIndices.length; k++) {
        const segIdx = beam.noteIndices[k];
        const seg = layout.segments[segIdx];
        const anchorIdx = beam.stemUp ? seg.chordStart : seg.chordEnd - 1;
        const ny = yForDiatonicStep(layout.segments[anchorIdx].step, beam.hand, metrics);
        const sx = beatToViewportX(layout.segmentStartBeats[segIdx], currentBeat, playheadX, metrics) +
          (beam.stemUp ? stemOffsetX : -stemOffsetX);
        if (k === 0) {
          firstX = sx;
        }
        if (k === beam.noteIndices.length - 1) {
          lastX = sx;
        }
        ctx.moveTo(sx, ny);
        ctx.lineTo(sx, extremeY);
      }
      ctx.stroke();

      // Primary, secondary, tertiary beams
      for (let b = 0; b < beam.beamCount; b++) {
        const offset = (beam.stemUp ? 1 : -1) * b * (beamThick * 1.45);
        ctx.lineWidth = b === 0 ? beamThick : beamThick * 0.78;
        ctx.beginPath();
        ctx.moveTo(firstX, extremeY + offset);
        ctx.lineTo(lastX, extremeY + offset);
        ctx.stroke();
      }
    }
  }

  private drawPlayhead(
    ctx: CanvasRenderingContext2D,
    playheadX: number,
    metrics: SheetStaffMetrics,
    palette: SheetContrastPalette
  ): void {
    const dotY = metrics.playheadDotY;
    const haloTop = Math.max(2, dotY - 4.0);
    const haloBottom = Math.min(
      metrics.showPedalLane ? metrics.pedY - metrics.fontSizePedal * 0.55 - 2.0 : metrics.height - 2,
      metrics.bassBottom + metrics.lineSpacing * 2.2
    );
    const haloGrad = ctx.createLinearGradient(playheadX - 18, 0, playheadX + 18, 0);
    haloGrad.addColorStop(0.0, palette.playheadHaloEdge);
    haloGrad.addColorStop(0.5, palette.playheadHaloMid);
    haloGrad.addColorStop(1.0, palette.playheadHaloEdge);
    ctx.fillStyle = haloGrad;
    ctx.fillRect(playheadX - 18, haloTop, 36, Math.max(8, haloBottom - haloTop));

    ctx.strokeStyle = palette.playheadLineColor;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(playheadX, dotY);
    ctx.lineTo(playheadX, haloBottom - 2);
    ctx.stroke();

    const dotGlow = ctx.createRadialGradient(playheadX, dotY, 0, playheadX, dotY, 6.0);
    dotGlow.addColorStop(0.0, palette.playheadDotGlow);
    dotGlow.addColorStop(1.0, palette.playheadHaloEdge);
    ctx.fillStyle = dotGlow;
    ctx.beginPath();
    ctx.arc(playheadX, dotY, 6.0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = palette.playheadDotColor;
    ctx.beginPath();
    ctx.arc(playheadX, dotY, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawHeader(
    ctx: CanvasRenderingContext2D,
    layout: SheetLayoutResult,
    metrics: SheetStaffMetrics,
    palette: SheetContrastPalette,
    currentBeat: number
  ): void {
    const hw = metrics.headerWidth;
    const headerGrad = ctx.createLinearGradient(0, 0, hw, 0);
    headerGrad.addColorStop(0.0, palette.paperHex);
    headerGrad.addColorStop(0.80, palette.headerMidColor);
    headerGrad.addColorStop(1.0, palette.headerClearColor);
    ctx.fillStyle = headerGrad;
    ctx.fillRect(0, 0, hw, metrics.height);

    // Header staff lines
    ctx.strokeStyle = palette.staffLineHex;
    ctx.lineWidth = metrics.lineSpacing < 5.0 ? 0.9 : 1.0;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const ty = metrics.trebleTop + i * metrics.lineSpacing;
      ctx.moveTo(12, ty);
      ctx.lineTo(hw - 6, ty);
      const by = metrics.bassTop + i * metrics.lineSpacing;
      ctx.moveTo(12, by);
      ctx.lineTo(hw - 6, by);
    }
    ctx.stroke();

    // Left vertical bar
    ctx.strokeStyle = palette.leftBarColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(12, metrics.trebleTop);
    ctx.lineTo(12, metrics.bassBottom);
    ctx.stroke();

    // Curly grand-staff brace
    const midY = (metrics.trebleTop + metrics.bassBottom) * 0.5;
    ctx.strokeStyle = palette.braceColor;
    ctx.lineWidth = 1.85;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(9.5, metrics.trebleTop + 1);
    ctx.bezierCurveTo(
      3.5, metrics.trebleTop + metrics.totalStaffHeight * 0.20,
      9.5, midY - metrics.totalStaffHeight * 0.08,
      4.5, midY
    );
    ctx.bezierCurveTo(
      9.5, midY + metrics.totalStaffHeight * 0.08,
      3.5, metrics.bassBottom - metrics.totalStaffHeight * 0.20,
      9.5, metrics.bassBottom - 1
    );
    ctx.stroke();

    // Vector Treble & Bass clefs
    const clefX = hw < 86 ? 25 : 27;
    drawTrebleClef(ctx, clefX, metrics.trebleBottom, metrics.lineSpacing, palette.clefColor);
    drawBassClef(ctx, clefX, metrics.bassTop, metrics.lineSpacing, palette.clefColor);

    // Key signature sharps / flats
    const sharps = layout.keySharps;
    if (sharps !== 0) {
      const count = Math.min(7, Math.abs(sharps));
      const accType: SheetAccidental = sharps > 0 ? 'sharp' : 'flat';
      const tOrder = sharps > 0 ? SHARP_ORDER_TREBLE : FLAT_ORDER_TREBLE;
      const bOrder = sharps > 0 ? SHARP_ORDER_BASS : FLAT_ORDER_BASS;
      for (let i = 0; i < count; i++) {
        const kx = metrics.keySigStartX + i * metrics.keySigSpacing;
        drawAccidentalGlyph(ctx, accType, kx, yForDiatonicStep(tOrder[i], 'right', metrics), metrics.lineSpacing * 0.92, palette.keySigColor);
        drawAccidentalGlyph(ctx, accType, kx, yForDiatonicStep(bOrder[i], 'left', metrics), metrics.lineSpacing * 0.92, palette.keySigColor);
      }
    }

    // [2] The fixed header follows the meter at the playhead, including backward seeks.
    const measureIndex = lowerBound(layout.measureBarBeats, currentBeat + 1e-6) - 1;
    const meter = measureIndex >= 0 ? layout.measures[measureIndex].timeSignature : layout.timeSignature;
    const numStr = `${meter.numerator}`;
    const denStr = `${meter.denominator}`;
    ctx.font = `bold ${metrics.fontSizeTimeSig.toFixed(1)}vp serif`;
    ctx.fillStyle = palette.timeSigColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(numStr, metrics.timeSigX, metrics.trebleTop + metrics.lineSpacing * 1.0);
    ctx.fillText(denStr, metrics.timeSigX, metrics.trebleTop + metrics.lineSpacing * 3.0);
    ctx.fillText(numStr, metrics.timeSigX, metrics.bassTop + metrics.lineSpacing * 1.0);
    ctx.fillText(denStr, metrics.timeSigX, metrics.bassTop + metrics.lineSpacing * 3.0);
  }

  private handleTouchEvent(event: TouchEvent): void {
    if (this.layout === null || this.metrics === null) {
      return;
    }
    const touch = event.changedTouches[0] ?? event.touches[0];
    if (event.type === TouchType.Down && touch !== undefined) {
      this.isTouchDown = true;
      this.touchStartX = touch.x;
      this.touchStartY = touch.y;
      this.dragStartBeat = this.resolveCurrentBeat();
      const target = SheetEngravingEngine.hitTestBeat(
        touch.x, touch.y, this.layout, this.metrics, this.dragStartBeat, this.pages
      );
      this.tapTargetBeat = target !== null ? target : this.dragStartBeat;
      this.didExceedDrag = false;
    } else if (event.type === TouchType.Move && touch !== undefined && this.isTouchDown) {
      const dx = touch.x - this.touchStartX;
      const dy = touch.y - this.touchStartY;
      if (Math.abs(dx) > DRAG_THRESHOLD_VP || Math.abs(dy) > DRAG_THRESHOLD_VP || this.didExceedDrag) {
        this.didExceedDrag = true;
        const deltaBeats = -dx / this.metrics.beatScale;
        const targetBeat = Math.max(0, Math.min(this.layout.totalBeats, this.dragStartBeat + deltaBeats));
        this.emitSeek(targetBeat);
      }
    } else if (event.type === TouchType.Up && this.isTouchDown) {
      const wasDrag = this.didExceedDrag;
      const tapBeat = this.tapTargetBeat;
      this.isTouchDown = false;
      this.didExceedDrag = false;
      if (!wasDrag) {
        const hit = SheetEngravingEngine.hitTestBeat(
          this.touchStartX, this.touchStartY, this.layout, this.metrics, this.dragStartBeat, this.pages
        );
        if (hit !== null) {
          this.emitSeek(tapBeat);
        }
      }
    } else if (event.type === TouchType.Cancel) {
      this.isTouchDown = false;
      this.didExceedDrag = false;
    }
  }

  private emitSeek(targetBeat: number): void {
    if (this.layout === null) {
      return;
    }
    const clampedBeat = Math.max(0, Math.min(this.layout.totalBeats, targetBeat));
    const targetTime = beatToTimeSec(clampedBeat, this.layout);
    if (this.onSeekBeat !== undefined) {
      this.onSeekBeat(clampedBeat);
    }
    if (this.onSeekTime !== undefined) {
      this.onSeekTime(targetTime);
    }
    if (this.overlayState.isActive !== false) {
      const sig = this.lastDrawSig;
      this.drawFrame(clampedBeat, sig);
    }
  }

  build() {
    Stack({ alignContent: Alignment.TopStart }) {
      Canvas(this.ctx)
        .width('100%')
        .height('100%')
        .id('sheet-music-canvas')
        .onReady(() => {
          this.canvasReady = true;
          this.ensureLayout();
          this.rebuildMetrics();
          this.requestRedraw(true);
        })
        .onAreaChange((_oldArea: Area, newArea: Area) => {
          const nw = Number(newArea.width);
          const nh = Number(newArea.height);
          if (Math.abs(nw - this.viewWidth) > 0.5 || Math.abs(nh - this.viewHeight) > 0.5) {
            this.viewWidth = nw;
            this.viewHeight = nh;
            this.rebuildMetrics();
            this.requestRedraw(true);
          }
        })
        .onTouch((event: TouchEvent) => {
          this.handleTouchEvent(event);
        })

      // Top overlay row: localized legend chip (left) + optional seek hint pill (right)
      Row() {
        Row({ space: 6 }) {
          Row({ space: 3 }) {
            Row()
              .width(7)
              .height(7)
              .borderRadius(3.5)
              .backgroundColor(Color.Transparent)
              .borderWidth(1.4)
              .borderColor(resolveSheetContrastPalette(this.isDark).shiftAccentHex)
            Text(this.overlayState.handShiftLabel ?? '移位')
              .fontSize(this.viewHeight > 0 && this.viewHeight < 170 ? 8 : 9)
              .fontWeight(FontWeight.Medium)
              .fontColor(resolveSheetContrastPalette(this.isDark).legendTextHex)
              .maxLines(1)
          }
          .alignItems(VerticalAlign.Center)

          Text('/')
            .fontSize(this.viewHeight > 0 && this.viewHeight < 170 ? 8 : 9)
            .fontColor(resolveSheetContrastPalette(this.isDark).inkMutedHex)

          Row({ space: 3 }) {
            Row()
              .width(6)
              .height(6)
              .borderRadius(3)
              .backgroundColor(resolveSheetContrastPalette(this.isDark).crossAccentHex)
            Text(this.overlayState.crossHandLabel ?? '跨手')
              .fontSize(this.viewHeight > 0 && this.viewHeight < 170 ? 8 : 9)
              .fontWeight(FontWeight.Medium)
              .fontColor(resolveSheetContrastPalette(this.isDark).legendTextHex)
              .maxLines(1)
          }
          .alignItems(VerticalAlign.Center)
        }
        .padding({
          left: this.viewHeight > 0 && this.viewHeight < 170 ? 6 : 7,
          right: this.viewHeight > 0 && this.viewHeight < 170 ? 6 : 7,
          top: this.viewHeight > 0 && this.viewHeight < 170 ? 1.5 : 2.5,
          bottom: this.viewHeight > 0 && this.viewHeight < 170 ? 1.5 : 2.5
        })
        .backgroundColor(resolveSheetContrastPalette(this.isDark).legendBgColor)
        .borderRadius(8)
        .borderWidth(0.7)
        .borderColor(resolveSheetContrastPalette(this.isDark).legendBorderColor)
        .id('sheet-music-legend')

        Blank()

        if (this.viewHeight >= 170 && this.viewWidth >= 420 && (this.overlayState.seekHintLabel ?? '').length > 0) {
          Row() {
            Text(this.overlayState.seekHintLabel ?? '')
              .minFontSize(7.5)
              .maxFontSize(9)
              .fontWeight(FontWeight.Medium)
              .fontColor(resolveSheetContrastPalette(this.isDark).seekHintTextHex)
              .maxLines(1)
              .textOverflow({ overflow: TextOverflow.Ellipsis })
          }
          .padding({ left: 8, right: 8, top: 2.5, bottom: 2.5 })
          .backgroundColor(resolveSheetContrastPalette(this.isDark).seekHintBgColor)
          .borderRadius(10)
          .borderWidth(0.7)
          .borderColor(resolveSheetContrastPalette(this.isDark).seekHintBorderColor)
          .constraintSize({ maxWidth: this.viewWidth - 176 })
          .id('sheet-music-seek-hint')
        }
      }
      .width('100%')
      .padding({ left: 8, right: 8, top: this.viewHeight > 0 && this.viewHeight < 170 ? 3 : 5 })
      .visibility(this.viewHeight < 100 ? Visibility.None : Visibility.Visible)
      .hitTestBehavior(HitTestMode.None)
    }
    .width('100%')
    .height('100%')
    .backgroundColor(resolveSheetContrastPalette(this.isDark).paperHex)
    .borderRadius(12)
    .borderWidth(1)
    .borderColor(resolveSheetContrastPalette(this.isDark).borderColor)
    .clip(true)
    .id('sheet-music-root')
  }
}
