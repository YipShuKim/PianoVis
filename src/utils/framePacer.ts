/**
 * Shared high-refresh frame pacer and render-activity state bus.
 *
 * On standard 60Hz / 75Hz displays (or synthetic fast unit-test ticks),
 * `shouldRenderFrame(now)` runs in passthrough mode with zero dropped frames.
 * On high-refresh displays (> 75Hz, such as 120Hz / 144Hz / 165Hz / 240Hz),
 * it smoothly paces visual updates to ~60 FPS (`16.67ms` step with `2.5ms`
 * vertical-sync jitter tolerance) and deduplicates decisions by `rAF` timestamp
 * so all visual loops (WebGL stages, PlaybackEngine, SheetMusicView,
 * SightReadRibbons, and FpsMonitorBadge) stay in lockstep on the exact same
 * vsync and let the browser skip SwapBuffers on paced-out frames.
 */

const TARGET_FRAME_MS = 1000 / 60;
const VSYNC_JITTER_TOLERANCE_MS = 2.5;
/** Intervals inside [1.5ms, 13.0ms] correspond to real > 75Hz displays (~77Hz..667Hz). */
const HIGH_REFRESH_DT_MIN_MS = 1.5;
const HIGH_REFRESH_DT_MAX_MS = 13.0;
/** Intervals >= 13.8ms (~<= 72Hz) return cleanly to passthrough mode (zero 60Hz frame drops). */
const NORMAL_REFRESH_DT_MIN_MS = 13.8;
const MODE_SWITCH_STREAK = 3;
const SAME_FRAME_EPS_MS = 0.5;

let lastEvaluatedNow = -1;
let lastDecision = true;
let nextDueMs = 0;
let isHighRefresh = false;
let highRefreshStreak = 0;
let normalRefreshStreak = 0;

let latestRenderActive: boolean | null = null;

/**
 * Evaluates whether the current `requestAnimationFrame` timestamp `now` should
 * execute visual rendering/DOM updates. Multiple callers invoked during the
 * same browser animation frame receive the exact same boolean decision.
 */
export function shouldRenderFrame(now: number): boolean {
  if (!Number.isFinite(now)) {
    return true;
  }

  // Same animation frame: return cached decision so all visual loops stay synchronized.
  if (lastEvaluatedNow >= 0 && Math.abs(now - lastEvaluatedNow) <= SAME_FRAME_EPS_MS) {
    return lastDecision;
  }

  const rawDt = lastEvaluatedNow >= 0 ? now - lastEvaluatedNow : 0;
  lastEvaluatedNow = now;

  // Long pause, tab resume, or backwards jump: always render immediately and re-anchor.
  if (rawDt <= 0 || rawDt > 250) {
    highRefreshStreak = 0;
    normalRefreshStreak = 0;
    nextDueMs = now + TARGET_FRAME_MS;
    lastDecision = true;
    return true;
  }

  if (rawDt >= HIGH_REFRESH_DT_MIN_MS && rawDt <= HIGH_REFRESH_DT_MAX_MS) {
    highRefreshStreak = Math.min(8, highRefreshStreak + 1);
    normalRefreshStreak = 0;
    if (highRefreshStreak >= MODE_SWITCH_STREAK) {
      isHighRefresh = true;
    }
  } else if (rawDt >= NORMAL_REFRESH_DT_MIN_MS && rawDt <= 120) {
    normalRefreshStreak = Math.min(8, normalRefreshStreak + 1);
    highRefreshStreak = 0;
    if (normalRefreshStreak >= MODE_SWITCH_STREAK) {
      isHighRefresh = false;
    }
  }

  if (!isHighRefresh) {
    nextDueMs = now + TARGET_FRAME_MS;
    lastDecision = true;
    return true;
  }

  if (nextDueMs <= 0 || now + VSYNC_JITTER_TOLERANCE_MS >= nextDueMs) {
    if (nextDueMs <= 0) {
      nextDueMs = now + TARGET_FRAME_MS;
    } else {
      nextDueMs += TARGET_FRAME_MS;
      if (nextDueMs < now - TARGET_FRAME_MS * 0.5) {
        nextDueMs = now + TARGET_FRAME_MS;
      }
    }
    lastDecision = true;
    return true;
  }

  lastDecision = false;
  return false;
}

/** Records and broadcasts the current 3D stage render-activity state. */
export function broadcastRenderActivity(active: boolean): void {
  latestRenderActive = active;
  if (typeof window !== 'undefined') {
    (window as unknown as { __PIANOVIS_RENDER_ACTIVE__?: boolean }).__PIANOVIS_RENDER_ACTIVE__ =
      active;
    window.dispatchEvent(
      new CustomEvent('pianovis:render-activity', { detail: { active } }),
    );
  }
}

/** Returns the most recently broadcast render-activity state, or `null` if unknown. */
export function getLatestRenderActivity(): boolean | null {
  if (latestRenderActive !== null) {
    return latestRenderActive;
  }
  if (typeof window !== 'undefined') {
    const val = (window as unknown as { __PIANOVIS_RENDER_ACTIVE__?: unknown })
      .__PIANOVIS_RENDER_ACTIVE__;
    if (typeof val === 'boolean') {
      return val;
    }
  }
  return null;
}

/** Resets internal pacer state (intended for deterministic unit tests). */
export function resetFramePacerForTest(): void {
  lastEvaluatedNow = -1;
  lastDecision = true;
  nextDueMs = 0;
  isHighRefresh = false;
  highRefreshStreak = 0;
  normalRefreshStreak = 0;
  latestRenderActive = null;
}
