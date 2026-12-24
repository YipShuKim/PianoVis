import React, { useEffect, useId, useRef, useState } from 'react';
import { getUiText, useAppPreferences } from '../i18n';
import {
  CURVE_HISTORY_CAPACITY,
  CURVE_WINDOW_SECONDS,
  chooseChartCeilingFps,
  computeDetailedFpsSnapshot,
  computeShortWindowMetrics,
  createFpsTelemetryState,
  getFpsTone,
  readCurveHistory,
  recordCurvePoint,
  recordFrameDt,
  recordRawVsyncDt,
  resetAllFpsTelemetry,
  resetShortWindowOnResume,
  type FpsTone,
} from '../utils/fpsStats';
import {
  getLatestRenderActivity,
  shouldRenderFrame,
  subscribeFrameRateMode,
} from '../utils/framePacer';
import {
  applyFpsRenderActivityEvent,
  applyFpsVisibilityChange,
  createFpsMonitorActivityState,
  shouldRunFpsMonitorLoop,
} from '../utils/playbackDomSync';

const INITIAL_FPS = 60;
const EMIT_INTERVAL_MS = 333;
const CHART_FALLBACK_WIDTH = 264;
const CHART_FALLBACK_HEIGHT = 96;

interface ChartPalette {
  grid: string;
  axisText: string;
  curve: string;
  fillTop: string;
  fillBottom: string;
  lowLine: string;
  lowPillBg: string;
  lowPillText: string;
  dotHalo: string;
}

function getToneStrokeColor(tone: FpsTone, isLight: boolean): string {
  if (tone === 'fps-bad') return isLight ? '#e11d48' : '#fb7185';
  if (tone === 'fps-warn') return isLight ? '#d97706' : '#f5c85b';
  return isLight ? '#059669' : '#34d399';
}

function getToneFillRgb(tone: FpsTone, isLight: boolean): string {
  if (tone === 'fps-bad') return isLight ? '225, 29, 72' : '251, 113, 133';
  if (tone === 'fps-warn') return isLight ? '217, 119, 6' : '245, 200, 91';
  return isLight ? '5, 150, 105' : '52, 211, 153';
}

function getChartPalette(
  curveTone: FpsTone,
  lowTone: FpsTone,
  isLight: boolean,
): ChartPalette {
  const curveRgb = getToneFillRgb(curveTone, isLight);
  const lowStroke = getToneStrokeColor(lowTone, isLight);
  return {
    grid: isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.075)',
    axisText: isLight ? '#64748b' : 'rgba(203, 213, 225, 0.62)',
    curve: getToneStrokeColor(curveTone, isLight),
    fillTop: `rgba(${curveRgb}, ${isLight ? '0.24' : '0.28'})`,
    fillBottom: `rgba(${curveRgb}, 0.02)`,
    lowLine: lowStroke,
    lowPillBg: isLight ? 'rgba(255, 255, 255, 0.9)' : 'rgba(10, 14, 22, 0.86)',
    lowPillText: lowStroke,
    dotHalo: isLight ? 'rgba(255, 255, 255, 0.95)' : 'rgba(14, 18, 28, 0.95)',
  };
}

function applyToneClass(el: HTMLElement | null, tone: FpsTone): void {
  if (!el) return;
  if (el.classList && !el.classList.contains(tone)) {
    el.classList.remove('fps-good', 'fps-warn', 'fps-bad');
    el.classList.add(tone);
  }
}

function updateText(el: HTMLElement | null, text: string): void {
  if (el && el.textContent !== text) el.textContent = text;
}

function drawFpsChart(
  canvas: HTMLCanvasElement,
  size: { width: number; height: number },
  points: Float32Array,
  count: number,
  currentFps: number,
  low1PctFps: number,
  browserRefreshHz: number,
  curveTone: FpsTone,
  lowTone: FpsTone,
  isLight: boolean,
): void {
  if (typeof canvas.getContext !== 'function') return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const cssW = Math.max(160, Math.round(size.width));
  const cssH = Math.max(72, Math.round(size.height));
  const dpr = Math.min(
    2,
    typeof window !== 'undefined' && window.devicePixelRatio ? window.devicePixelRatio : 1,
  );
  const backingW = Math.round(cssW * dpr);
  const backingH = Math.round(cssH * dpr);
  if (canvas.width !== backingW || canvas.height !== backingH) {
    canvas.width = backingW;
    canvas.height = backingH;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  let maxObserved = Math.max(currentFps, low1PctFps, browserRefreshHz);
  for (let i = 0; i < count; i++) {
    if (points[i] > maxObserved) maxObserved = points[i];
  }
  const ceiling = chooseChartCeilingFps(maxObserved);
  const palette = getChartPalette(curveTone, lowTone, isLight);

  const padL = 28;
  const padR = 8;
  const padT = 8;
  const padB = 10;
  const plotW = Math.max(10, cssW - padL - padR);
  const plotH = Math.max(10, cssH - padT - padB);
  const yForFps = (fps: number) => {
    const ratio = Math.max(0, Math.min(1, fps / ceiling));
    return padT + plotH * (1 - ratio);
  };

  // Horizontal gridlines & Y-axis ticks (0 / mid / ceiling)
  ctx.font = '500 9px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  const ticks = [0, Math.round(ceiling / 2), ceiling];
  ctx.setLineDash([]);
  ctx.lineWidth = 1;
  for (const tickVal of ticks) {
    const y = Math.round(yForFps(tickVal)) + 0.5;
    ctx.strokeStyle = palette.grid;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(cssW - padR, y);
    ctx.stroke();

    ctx.fillStyle = palette.axisText;
    ctx.fillText(String(tickVal), padL - 5, y);
  }

  // FPS curve + translucent area fill
  if (count > 0) {
    const safeCount = Math.min(count, points.length);
    const xAt = (idx: number) =>
      safeCount <= 1 ? padL + plotW : padL + (idx / (safeCount - 1)) * plotW;

    const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
    grad.addColorStop(0, palette.fillTop);
    grad.addColorStop(1, palette.fillBottom);

    ctx.beginPath();
    if (safeCount === 1) {
      const y0 = yForFps(points[0]);
      ctx.moveTo(padL, y0);
      ctx.lineTo(padL + plotW, y0);
    } else {
      ctx.moveTo(xAt(0), yForFps(points[0]));
      for (let i = 1; i < safeCount; i++) {
        ctx.lineTo(xAt(i), yForFps(points[i]));
      }
    }
    const lineEndX = padL + plotW;
    ctx.lineTo(lineEndX, padT + plotH);
    ctx.lineTo(padL, padT + plotH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    if (safeCount === 1) {
      const y0 = yForFps(points[0]);
      ctx.moveTo(padL, y0);
      ctx.lineTo(lineEndX, y0);
    } else {
      ctx.moveTo(xAt(0), yForFps(points[0]));
      for (let i = 1; i < safeCount; i++) {
        ctx.lineTo(xAt(i), yForFps(points[i]));
      }
    }
    ctx.strokeStyle = palette.curve;
    ctx.lineWidth = 1.75;
    ctx.stroke();

    // Live endpoint dot
    const lastY = yForFps(points[safeCount - 1]);
    ctx.beginPath();
    ctx.arc(lineEndX, lastY, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = palette.dotHalo;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(lineEndX, lastY, 2.25, 0, Math.PI * 2);
    ctx.fillStyle = palette.curve;
    ctx.fill();
  }

  // Dashed horizontal browser native refresh-rate line (e.g. 165 Hz) + right-aligned pill
  if (browserRefreshHz > 0) {
    const yRefresh = Math.max(padT + 1, Math.min(padT + plotH - 1, yForFps(browserRefreshHz)));
    const refreshColor = isLight ? 'rgba(2, 132, 199, 0.72)' : 'rgba(125, 211, 252, 0.74)';
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = refreshColor;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(padL, yRefresh);
    ctx.lineTo(cssW - padR, yRefresh);
    ctx.stroke();
    ctx.restore();

    const rLabel = `${browserRefreshHz} Hz`;
    ctx.font = '600 9px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    const rTextW = ctx.measureText ? ctx.measureText(rLabel).width : rLabel.length * 5.6;
    const rPillW = Math.ceil(rTextW + 8);
    const rPillH = 13;
    const rPillX = cssW - padR - rPillW - 3;
    const rPillY = Math.max(
      padT,
      Math.min(
        padT + plotH - rPillH,
        yRefresh <= padT + rPillH + 2 ? yRefresh + 2 : yRefresh - rPillH - 2,
      ),
    );
    ctx.fillStyle = palette.lowPillBg;
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(rPillX, rPillY, rPillW, rPillH, 3);
      ctx.fill();
    } else {
      ctx.fillRect(rPillX, rPillY, rPillW, rPillH);
    }
    ctx.fillStyle = isLight ? '#0369a1' : '#7dd3fc';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(rLabel, rPillX + 4, rPillY + rPillH / 2 + 0.5);
  }

  // Dashed horizontal 1% Low reference line + left-aligned label pill
  if (low1PctFps > 0) {
    const yLow = Math.max(padT + 1, Math.min(padT + plotH - 1, yForFps(low1PctFps)));
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = palette.lowLine;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(padL, yLow);
    ctx.lineTo(cssW - padR, yLow);
    ctx.stroke();
    ctx.restore();

    const label = `1% Low ${low1PctFps}`;
    ctx.font = '600 9px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    const textWidth = ctx.measureText ? ctx.measureText(label).width : label.length * 5.6;
    const pillW = Math.ceil(textWidth + 8);
    const pillH = 13;
    const pillX = padL + 3;
    const pillY = Math.max(
      padT,
      Math.min(padT + plotH - pillH, yLow > padT + pillH + 2 ? yLow - pillH - 2 : yLow + 2),
    );
    ctx.fillStyle = palette.lowPillBg;
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 3);
      ctx.fill();
    } else {
      ctx.fillRect(pillX, pillY, pillW, pillH);
    }
    ctx.fillStyle = palette.lowPillText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, pillX + 4, pillY + pillH / 2 + 0.5);
  }
}

/**
 * Clickable live FPS badge (`● 60 FPS`) driven by `requestAnimationFrame`.
 * Updates DOM refs directly so it triggers zero React re-renders during playback.
 * When closed, frame times are recorded into zero-allocation ring buffers with no
 * sorting or canvas drawing. Clicking opens a popover showing the live FPS curve
 * and 1% Low telemetry across Piano, Violin, Guitar, and Drums.
 */
const FpsMonitorBadgeInner: React.FC = () => {
  const { lang, theme } = useAppPreferences();
  const [open, setOpen] = useState(false);
  const panelId = useId();

  const langRef = useRef(lang);
  langRef.current = lang;
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const openRef = useRef(open);
  openRef.current = open;
  const toneRef = useRef<FpsTone>('fps-good');

  const containerRef = useRef<HTMLDivElement | null>(null);
  const badgeRef = useRef<HTMLButtonElement | null>(null);
  const valueRef = useRef<HTMLSpanElement | null>(null);
  const statusRef = useRef<HTMLSpanElement | null>(null);
  const currentStatRef = useRef<HTMLElement | null>(null);
  const low1PctStatRef = useRef<HTMLElement | null>(null);
  const avgStatRef = useRef<HTMLElement | null>(null);
  const frameTimeRef = useRef<HTMLSpanElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartSizeRef = useRef({ width: CHART_FALLBACK_WIDTH, height: CHART_FALLBACK_HEIGHT });
  const rafRef = useRef<number | null>(null);
  const refreshPopoverRef = useRef<(() => void) | null>(null);

  const fpsText = getUiText(lang).fpsBadge;
  const initialTooltip = `${fpsText.avgMaxTooltip('16.7', '16.7')} · ${fpsText.clickHint}`;
  const initialAria = fpsText.ariaRate(INITIAL_FPS);

  useEffect(() => {
    const telemetry = createFpsTelemetryState();
    const curveScratch = new Float32Array(CURVE_HISTORY_CAPACITY);

    let lastTs = performance.now();
    let lastRawTs = lastTs;
    let lastEmitTs = lastTs;
    let lastHitchTs = -Infinity;
    let isIdle = false;

    let lastMeasuredFps = INITIAL_FPS;
    let lastFps = INITIAL_FPS;
    let lastTone: FpsTone = 'fps-good';
    let lastTooltip = '';
    let latestTooltip = '';
    let tooltipDirty = false;

    const activityState = createFpsMonitorActivityState(
      typeof document !== 'undefined' && document.hidden,
    );
    const initialActivity = getLatestRenderActivity();
    if (initialActivity !== null) {
      activityState.renderActive = initialActivity;
    }

    const cancelFrame = () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };

    const refreshPopover = () => {
      if (!openRef.current) return;

      const text = getUiText(langRef.current).fpsBadge;
      const snap = computeDetailedFpsSnapshot(telemetry, lastMeasuredFps);
      const curveTone = getFpsTone(snap.currentFps);
      const lowTone = getFpsTone(snap.low1PctFps);

      const statusEl = statusRef.current;
      if (statusEl) {
        updateText(statusEl, isIdle ? text.statusIdle : text.statusLive);
        if (statusEl.classList) {
          statusEl.classList.toggle('is-idle', isIdle);
        }
      }

      const currentEl = currentStatRef.current;
      if (currentEl) {
        updateText(currentEl, String(snap.currentFps));
        applyToneClass(currentEl, curveTone);
      }

      const lowEl = low1PctStatRef.current;
      if (lowEl) {
        updateText(lowEl, String(snap.low1PctFps));
        applyToneClass(lowEl, lowTone);
      }

      updateText(avgStatRef.current, String(snap.avgFps));
      updateText(frameTimeRef.current, text.frameTimeSummary(
        snap.avgMs.toFixed(1),
        snap.maxMs.toFixed(1),
      ));

      const canvas = canvasRef.current;
      if (canvas) {
        let count = readCurveHistory(telemetry, curveScratch);
        if (count === 0 && snap.currentFps > 0) {
          curveScratch[0] = snap.currentFps;
          count = 1;
        }
        drawFpsChart(
          canvas,
          chartSizeRef.current,
          curveScratch,
          count,
          snap.currentFps,
          snap.low1PctFps,
          snap.browserRefreshHz,
          curveTone,
          lowTone,
          themeRef.current === 'light',
        );
      }
    };
    refreshPopoverRef.current = refreshPopover;

    const showIdleState = () => {
      isIdle = true;
      const badgeEl = badgeRef.current;
      if (badgeEl) {
        if (lastTone !== 'fps-good') {
          lastTone = 'fps-good';
          toneRef.current = 'fps-good';
          applyToneClass(badgeEl, 'fps-good');
        }
        const idleFpsText = getUiText(langRef.current).fpsBadge;
        const tooltip = `${idleFpsText.idleTooltip(lastMeasuredFps)} · ${idleFpsText.clickHint}`;
        latestTooltip = tooltip;
        tooltipDirty = false;
        if (tooltip !== lastTooltip) {
          lastTooltip = tooltip;
          badgeEl.title = tooltip;
        }
        badgeEl.setAttribute(
          'aria-label',
          idleFpsText.ariaRateIdle(lastMeasuredFps),
        );
      }
      updateText(valueRef.current, `${lastMeasuredFps} FPS`);
      lastFps = -1;
      if (openRef.current) {
        refreshPopover();
      }
    };

    const startLoop = () => {
      if (typeof document !== 'undefined') {
        activityState.documentHidden = document.hidden;
      }
      if (!shouldRunFpsMonitorLoop(activityState)) return;
      if (rafRef.current !== null) return;
      isIdle = false;
      resetShortWindowOnResume(telemetry);
      lastHitchTs = -Infinity;
      lastTs = performance.now();
      lastRawTs = lastTs;
      lastEmitTs = lastTs;
      rafRef.current = window.requestAnimationFrame(tick);
      if (openRef.current) {
        refreshPopover();
      }
    };

    const tick = (now: number) => {
      rafRef.current = null;
      if (typeof document !== 'undefined') {
        activityState.documentHidden = document.hidden;
      }
      if (!shouldRunFpsMonitorLoop(activityState)) return;

      const rawDt = now - lastRawTs;
      lastRawTs = now;
      recordRawVsyncDt(telemetry, rawDt);

      if (!shouldRenderFrame(now)) {
        rafRef.current = window.requestAnimationFrame(tick);
        return;
      }

      const dt = now - lastTs;
      lastTs = now;

      if (recordFrameDt(telemetry, dt) && dt > 80) {
        lastHitchTs = now;
      }

      if (now - lastEmitTs >= EMIT_INTERVAL_MS && telemetry.shortCount > 0) {
        lastEmitTs = now;

        const { fps, avgMs, maxMs } = computeShortWindowMetrics(telemetry);
        lastMeasuredFps = fps;
        recordCurvePoint(telemetry, fps);

        const hitchActive = now - lastHitchTs <= 1200;
        const tone = getFpsTone(fps, hitchActive);

        const liveFpsText = getUiText(langRef.current).fpsBadge;
        const badgeEl = badgeRef.current;
        const toneChanged = tone !== lastTone;
        const fpsChanged = fps !== lastFps;
        const nextTooltip = `${liveFpsText.avgMaxTooltip(
          avgMs.toFixed(1),
          maxMs.toFixed(1),
        )} · ${liveFpsText.clickHint}`;
        latestTooltip = nextTooltip;
        if (badgeEl) {
          if (toneChanged) {
            lastTone = tone;
            toneRef.current = tone;
            applyToneClass(badgeEl, tone);
          }
          if (fpsChanged || toneChanged) {
            tooltipDirty = false;
            if (nextTooltip !== lastTooltip) {
              lastTooltip = nextTooltip;
              badgeEl.title = nextTooltip;
            }
          } else {
            tooltipDirty = true;
          }
        }

        if (fpsChanged) {
          lastFps = fps;
          updateText(valueRef.current, `${fps} FPS`);
          if (badgeEl) {
            badgeEl.setAttribute('aria-label', liveFpsText.ariaRate(fps));
          }
        }

        if (openRef.current) {
          refreshPopover();
        }
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    const handleRenderActivity = (event: Event) => {
      const detail = (event as CustomEvent<{ active?: boolean }>).detail;
      const action = applyFpsRenderActivityEvent(activityState, Boolean(detail?.active));
      if (action === 'idle') {
        cancelFrame();
        showIdleState();
      } else if (action === 'start') {
        startLoop();
      }
    };

    const handleVisibilityChange = () => {
      const action = applyFpsVisibilityChange(activityState, document.hidden);
      if (action === 'stop') {
        cancelFrame();
      } else if (action === 'start') {
        startLoop();
      }
    };

    const unsubscribeFrameRate = subscribeFrameRateMode(() => {
      resetAllFpsTelemetry(telemetry);
      lastHitchTs = -Infinity;
      lastTs = performance.now();
      lastEmitTs = lastTs;
      if (openRef.current) {
        refreshPopover();
      }
    });

    const handleTooltipReveal = () => {
      const badgeEl = badgeRef.current;
      if (!badgeEl || !tooltipDirty || latestTooltip === lastTooltip) return;
      tooltipDirty = false;
      lastTooltip = latestTooltip;
      badgeEl.title = latestTooltip;
    };

    const badgeEl = badgeRef.current;
    if (badgeEl && typeof badgeEl.addEventListener === 'function') {
      badgeEl.addEventListener('pointerenter', handleTooltipReveal);
      badgeEl.addEventListener('focus', handleTooltipReveal);
    }

    window.addEventListener('pianovis:render-activity', handleRenderActivity);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    if (shouldRunFpsMonitorLoop(activityState)) {
      startLoop();
    } else if (!activityState.renderActive) {
      showIdleState();
    }
    return () => {
      activityState.disposed = true;
      refreshPopoverRef.current = null;
      unsubscribeFrameRate();
      if (badgeEl && typeof badgeEl.removeEventListener === 'function') {
        badgeEl.removeEventListener('pointerenter', handleTooltipReveal);
        badgeEl.removeEventListener('focus', handleTooltipReveal);
      }
      window.removeEventListener('pianovis:render-activity', handleRenderActivity);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      cancelFrame();
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    // Avoid flushing layout by measuring the canvas immediately after updating stats.
    const canvas = canvasRef.current;
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (!width || !height) return;
      chartSizeRef.current = { width, height };
      refreshPopoverRef.current?.();
    });
    if (canvas) observer?.observe(canvas);

    const handlePointerDown = (event: Event) => {
      const target = (event as PointerEvent).target as Node | null;
      if (target && containerRef.current?.contains?.(target)) return;
      setOpen(false);
    };

    const handleKeyDown = (event: Event) => {
      const keyEvent = event as KeyboardEvent;
      if (keyEvent.key === 'Escape') {
        keyEvent.preventDefault?.();
        keyEvent.stopPropagation?.();
        setOpen(false);
        badgeRef.current?.focus?.();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      observer?.disconnect();
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      refreshPopoverRef.current?.();
    }
  }, [open, theme, lang]);

  return (
    <div ref={containerRef} className="fps-monitor">
      <button
        ref={badgeRef}
        type="button"
        className={`fps-badge ${toneRef.current}${open ? ' is-open' : ''}`}
        title={initialTooltip}
        aria-label={initialAria}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        data-testid="fps-badge-trigger"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="fps-dot" aria-hidden="true" />
        <span ref={valueRef} className="fps-value">
          {INITIAL_FPS} FPS
        </span>
      </button>

      {open && (
        <div
          id={panelId}
          className="fps-popover"
          role="region"
          aria-label={fpsText.panelAria}
          data-testid="fps-popover"
        >
          <div className="fps-popover-header">
            <span className="fps-popover-title">{fpsText.panelTitle}</span>
            <span
              ref={statusRef}
              className="fps-popover-status"
              data-testid="fps-popover-status"
            >
              {fpsText.statusLive}
            </span>
          </div>
          <div className="fps-popover-stats">
            <div className="fps-stat-card">
              <span className="fps-stat-label">{fpsText.currentLabel}</span>
              <span className="fps-stat-num">
                <strong
                  ref={currentStatRef}
                  className="fps-good"
                  data-testid="fps-stat-current"
                >
                  {INITIAL_FPS}
                </strong>
                <small>FPS</small>
              </span>
            </div>
            <div className="fps-stat-card fps-stat-card-low">
              <span className="fps-stat-label">{fpsText.low1PctLabel}</span>
              <span className="fps-stat-num">
                <strong
                  ref={low1PctStatRef}
                  className="fps-good"
                  data-testid="fps-stat-low1pct"
                >
                  {INITIAL_FPS}
                </strong>
                <small>FPS</small>
              </span>
            </div>
            <div className="fps-stat-card">
              <span className="fps-stat-label">{fpsText.avgLabel}</span>
              <span className="fps-stat-num">
                <strong ref={avgStatRef} data-testid="fps-stat-avg">
                  {INITIAL_FPS}
                </strong>
                <small>FPS</small>
              </span>
            </div>
          </div>
          <div className="fps-chart-wrap">
            <canvas
              ref={canvasRef}
              className="fps-chart-canvas"
              width={CHART_FALLBACK_WIDTH}
              height={CHART_FALLBACK_HEIGHT}
              aria-hidden="true"
            />
          </div>
          <div className="fps-popover-footer">
            <span
              ref={frameTimeRef}
              className="fps-popover-frametime"
              data-testid="fps-stat-frametime"
            >
              {fpsText.frameTimeSummary('16.7', '16.7')}
            </span>
            <span className="fps-popover-window">
              {fpsText.windowLabel(CURVE_WINDOW_SECONDS)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export const FpsMonitorBadge = React.memo(FpsMonitorBadgeInner);
