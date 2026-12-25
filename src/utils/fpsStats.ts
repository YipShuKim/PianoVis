/**
 * Zero-allocation ring buffers and 1% Low FPS telemetry helpers for FpsMonitorBadge.
 *
 * Frame times are recorded every rAF frame into fixed typed arrays (O(1), zero heap
 * allocation). Expensive sorting for 1% Low FPS is only triggered when the caller
 * explicitly requests a detailed snapshot (i.e. while the popover is open).
 */

export const SHORT_WINDOW_SIZE = 30;
export const LONG_WINDOW_CAPACITY = 600;
export const CURVE_HISTORY_CAPACITY = 60;
export const CURVE_WINDOW_SECONDS = 20;
export const RAW_VSYNC_CAPACITY = 120;
export const MAX_DISPLAY_FPS = 360;

export type FpsTone = 'fps-good' | 'fps-warn' | 'fps-bad';

const CHART_CEILING_PRESETS = [80, 140, 200, 260, 360] as const;
const STANDARD_REFRESH_RATES = [60, 75, 90, 100, 120, 144, 165, 180, 200, 240, 300, 360] as const;

export interface FpsTelemetryState {
  shortDts: Float64Array;
  shortIdx: number;
  shortCount: number;
  longDts: Float64Array;
  longIdx: number;
  longCount: number;
  scratchSorted: Float64Array;
  rawVsyncDts: Float64Array;
  rawVsyncIdx: number;
  rawVsyncCount: number;
  rawVsyncScratch: Float64Array;
  curveFps: Float32Array;
  curveIdx: number;
  curveCount: number;
  maxFrameMs: number;
  resetLongOnNextFrame: boolean;
}

export interface ShortWindowMetrics {
  fps: number;
  avgMs: number;
  maxMs: number;
}

export interface DetailedFpsSnapshot {
  currentFps: number;
  avgFps: number;
  low1PctFps: number;
  browserRefreshHz: number;
  avgMs: number;
  maxMs: number;
  sampleCount: number;
  curveCount: number;
}

export function createFpsTelemetryState(): FpsTelemetryState {
  return {
    shortDts: new Float64Array(SHORT_WINDOW_SIZE),
    shortIdx: 0,
    shortCount: 0,
    longDts: new Float64Array(LONG_WINDOW_CAPACITY),
    longIdx: 0,
    longCount: 0,
    scratchSorted: new Float64Array(LONG_WINDOW_CAPACITY),
    rawVsyncDts: new Float64Array(RAW_VSYNC_CAPACITY),
    rawVsyncIdx: 0,
    rawVsyncCount: 0,
    rawVsyncScratch: new Float64Array(RAW_VSYNC_CAPACITY),
    curveFps: new Float32Array(CURVE_HISTORY_CAPACITY),
    curveIdx: 0,
    curveCount: 0,
    maxFrameMs: 0,
    resetLongOnNextFrame: false,
  };
}

/**
 * Records raw rAF VSync interval (ms) before frame-rate capping so the browser's
 * native monitor refresh rate (e.g. 60Hz, 120Hz, 165Hz) can be estimated accurately.
 */
export function recordRawVsyncDt(state: FpsTelemetryState, dtMs: number): boolean {
  if (!(dtMs >= 2.2 && dtMs <= 50)) return false;
  state.rawVsyncDts[state.rawVsyncIdx] = dtMs;
  state.rawVsyncIdx = (state.rawVsyncIdx + 1) % RAW_VSYNC_CAPACITY;
  if (state.rawVsyncCount < RAW_VSYNC_CAPACITY) state.rawVsyncCount++;
  return true;
}

/**
 * Estimates the browser/monitor native refresh rate (Hz) from raw rAF intervals.
 * Uses the 8th percentile interval so occasional GPU frame drops do not mask 165Hz.
 */
export function estimateBrowserRefreshHz(
  rawDts: ArrayLike<number>,
  count: number,
  scratch?: Float64Array,
): number {
  const safeCount = Math.min(count, rawDts.length);
  if (safeCount < 8) return 0;

  const buf =
    scratch && scratch.length >= safeCount
      ? scratch.subarray(0, safeCount)
      : new Float64Array(safeCount);
  for (let i = 0; i < safeCount; i++) {
    buf[i] = rawDts[i];
  }
  buf.sort();

  const idx = Math.min(safeCount - 1, Math.floor(safeCount * 0.08));
  const fastDt = buf[idx];
  if (!(fastDt > 0)) return 0;
  const rawHz = 1000 / fastDt;
  for (const rate of STANDARD_REFRESH_RATES) {
    if (Math.abs(rawHz - rate) / rate <= 0.06) return rate;
  }
  return Math.min(MAX_DISPLAY_FPS, Math.max(30, Math.round(rawHz)));
}

/**
 * Records a single frame duration (ms) in both short and long ring buffers.
 * Ignores non-positive or >= 500ms background-throttled / occlusion pauses. Zero allocations.
 */
export function recordFrameDt(state: FpsTelemetryState, dtMs: number): boolean {
  if (!(dtMs > 0 && dtMs < 500)) return false;

  if (state.resetLongOnNextFrame) {
    state.longIdx = 0;
    state.longCount = 0;
    state.maxFrameMs = 0;
    state.resetLongOnNextFrame = false;
  }

  state.shortDts[state.shortIdx] = dtMs;
  state.shortIdx = (state.shortIdx + 1) % SHORT_WINDOW_SIZE;
  if (state.shortCount < SHORT_WINDOW_SIZE) state.shortCount++;

  state.longDts[state.longIdx] = dtMs;
  state.longIdx = (state.longIdx + 1) % LONG_WINDOW_CAPACITY;
  if (state.longCount < LONG_WINDOW_CAPACITY) state.longCount++;

  if (dtMs > state.maxFrameMs) state.maxFrameMs = dtMs;
  return true;
}

/**
 * Resets the short window immediately when playback resumes while preserving the
 * last recorded long window and curve history until the next real frame arrives.
 */
export function resetShortWindowOnResume(state: FpsTelemetryState): void {
  state.shortIdx = 0;
  state.shortCount = 0;
  state.resetLongOnNextFrame = true;
}

/**
 * Clears all short, long, and curve buffers (e.g. when frame-rate cap changes).
 */
export function resetAllFpsTelemetry(state: FpsTelemetryState): void {
  state.shortIdx = 0;
  state.shortCount = 0;
  state.longIdx = 0;
  state.longCount = 0;
  state.curveIdx = 0;
  state.curveCount = 0;
  state.maxFrameMs = 0;
  state.resetLongOnNextFrame = false;
}

export function computeShortWindowMetrics(state: FpsTelemetryState): ShortWindowMetrics {
  const count = state.shortCount;
  if (count <= 0) {
    return { fps: 60, avgMs: 16.6667, maxMs: 16.6667 };
  }
  let sum = 0;
  for (let i = 0; i < count; i++) {
    sum += state.shortDts[i];
  }
  const avgMs = sum / count;
  const fps = avgMs > 0 ? Math.min(MAX_DISPLAY_FPS, Math.max(1, Math.round(1000 / avgMs))) : 60;
  return { fps, avgMs, maxMs: state.maxFrameMs > 0 ? state.maxFrameMs : avgMs };
}

export function recordCurvePoint(state: FpsTelemetryState, fps: number): void {
  if (!Number.isFinite(fps) || fps <= 0) return;
  const clamped = Math.min(MAX_DISPLAY_FPS, Math.max(1, fps));
  state.curveFps[state.curveIdx] = clamped;
  state.curveIdx = (state.curveIdx + 1) % CURVE_HISTORY_CAPACITY;
  if (state.curveCount < CURVE_HISTORY_CAPACITY) state.curveCount++;
}

/**
 * Standard 1% Low FPS (PresentMon / CapFrameX / RTSS definition):
 * 1000 / average(slowest ceil(n * 0.01) frame durations in ms).
 */
export function computeOnePercentLowFps(
  frameDts: ArrayLike<number>,
  count: number,
  scratch?: Float64Array,
): number {
  if (count <= 0) return 0;
  const safeCount = Math.min(count, frameDts.length);
  if (safeCount <= 0) return 0;

  const buf =
    scratch && scratch.length >= safeCount
      ? scratch.subarray(0, safeCount)
      : new Float64Array(safeCount);
  for (let i = 0; i < safeCount; i++) {
    buf[i] = frameDts[i];
  }
  buf.sort();

  const slowCount = Math.max(1, Math.ceil(safeCount * 0.01));
  let slowSum = 0;
  for (let i = safeCount - slowCount; i < safeCount; i++) {
    slowSum += buf[i];
  }
  const slowAvgMs = slowSum / slowCount;
  if (!(slowAvgMs > 0)) return 0;
  return Math.min(MAX_DISPLAY_FPS, Math.max(1, Math.round(1000 / slowAvgMs)));
}

/**
 * Computes full stats (avg FPS, 1% Low FPS, rolling peak frame time) for the popover.
 * Only invoke when the popover is open.
 */
export function computeDetailedFpsSnapshot(
  state: FpsTelemetryState,
  fallbackCurrentFps: number,
): DetailedFpsSnapshot {
  const safeFallback =
    Number.isFinite(fallbackCurrentFps) && fallbackCurrentFps > 0
      ? Math.min(MAX_DISPLAY_FPS, Math.max(1, Math.round(fallbackCurrentFps)))
      : 60;

  const longCount = state.longCount;
  const browserRefreshHz = estimateBrowserRefreshHz(
    state.rawVsyncDts,
    state.rawVsyncCount,
    state.rawVsyncScratch,
  );
  if (longCount <= 0) {
    const fallbackMs = 1000 / safeFallback;
    return {
      currentFps: safeFallback,
      avgFps: safeFallback,
      low1PctFps: safeFallback,
      browserRefreshHz,
      avgMs: fallbackMs,
      maxMs: fallbackMs,
      sampleCount: 0,
      curveCount: state.curveCount,
    };
  }

  let sum = 0;
  let maxMs = 0;
  for (let i = 0; i < longCount; i++) {
    const dt = state.longDts[i];
    sum += dt;
    if (dt > maxMs) maxMs = dt;
  }
  const avgMs = sum / longCount;
  const avgFps =
    avgMs > 0 ? Math.min(MAX_DISPLAY_FPS, Math.max(1, Math.round(1000 / avgMs))) : safeFallback;
  const low1PctFps =
    computeOnePercentLowFps(state.longDts, longCount, state.scratchSorted) || avgFps;

  return {
    currentFps: safeFallback,
    avgFps,
    low1PctFps,
    browserRefreshHz,
    avgMs,
    maxMs: maxMs > 0 ? maxMs : state.maxFrameMs,
    sampleCount: longCount,
    curveCount: state.curveCount,
  };
}

/**
 * Copies FPS curve points chronologically (oldest -> newest) into `out` and returns count.
 */
export function readCurveHistory(state: FpsTelemetryState, out: Float32Array): number {
  const count = Math.min(state.curveCount, out.length, CURVE_HISTORY_CAPACITY);
  if (count <= 0) return 0;
  const startIdx =
    state.curveCount < CURVE_HISTORY_CAPACITY
      ? state.curveCount - count
      : (state.curveIdx + CURVE_HISTORY_CAPACITY - count) % CURVE_HISTORY_CAPACITY;
  for (let i = 0; i < count; i++) {
    out[i] = state.curveFps[(startIdx + i) % CURVE_HISTORY_CAPACITY];
  }
  return count;
}

export function getFpsTone(fps: number, hitchActive = false): FpsTone {
  if (fps < 30 || hitchActive) return 'fps-bad';
  if (fps < 45) return 'fps-warn';
  return 'fps-good';
}

export function chooseChartCeilingFps(maxObservedFps: number): number {
  const target = Number.isFinite(maxObservedFps) && maxObservedFps > 0 ? maxObservedFps * 1.08 : 60;
  for (const preset of CHART_CEILING_PRESETS) {
    if (preset >= target) return preset;
  }
  return MAX_DISPLAY_FPS;
}
