/**
 * Shared frame-rate preference, optional high-refresh frame pacer, and
 * render-activity state bus.
 *
 * Frame rate modes:
 * - `'native'` (default): `shouldRenderFrame(now)` always returns `true` with
 *   zero dropped frames so 60Hz / 120Hz / 144Hz / 165Hz / 240Hz displays run
 *   at their full native refresh rate across WebGL stages, PlaybackEngine,
 *   SheetMusicView, SightReadRibbons, and FpsMonitorBadge.
 * - `'60'`: On standard 60Hz / 75Hz displays (or synthetic fast unit-test
 *   ticks), `shouldRenderFrame(now)` runs in passthrough mode with zero
 *   dropped frames. On high-refresh displays (> 75Hz, such as 120Hz / 144Hz /
 *   165Hz / 240Hz), it smoothly paces visual updates to ~60 FPS (`16.67ms`
 *   step with `2.5ms` vertical-sync jitter tolerance) and deduplicates
 *   decisions by `rAF` timestamp so all visual loops stay in lockstep on the
 *   exact same vsync and let the browser skip SwapBuffers on paced-out frames.
 */

export type FrameRateMode = 'native' | '60';
export type FrameRateModeListener = (mode: FrameRateMode) => void;

export const FRAME_RATE_MODE_STORAGE_KEY = 'pianovis_frame_rate_mode_v1';
const DEFAULT_FRAME_RATE_MODE: FrameRateMode = 'native';

const TARGET_FRAME_MS = 1000 / 60;
const VSYNC_JITTER_TOLERANCE_MS = 2.5;
/** Intervals inside [1.5ms, 13.0ms] correspond to real > 75Hz displays (~77Hz..667Hz). */
const HIGH_REFRESH_DT_MIN_MS = 1.5;
const HIGH_REFRESH_DT_MAX_MS = 13.0;
/** Intervals >= 13.8ms (~<= 72Hz) return cleanly to passthrough mode (zero 60Hz frame drops). */
const NORMAL_REFRESH_DT_MIN_MS = 13.8;
const MODE_SWITCH_STREAK = 3;
const SAME_FRAME_EPS_MS = 0.5;

let frameRateMode: FrameRateMode = DEFAULT_FRAME_RATE_MODE;
let frameRateModeInitialized = false;
const frameRateListeners = new Set<FrameRateModeListener>();

let lastEvaluatedNow = -1;
let lastDecision = true;
let nextDueMs = 0;
let isHighRefresh = false;
let highRefreshStreak = 0;
let normalRefreshStreak = 0;

let latestRenderActive: boolean | null = null;
let storageSyncBound = false;

function getStorageSafe(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    const globalStorage = (globalThis as { localStorage?: Storage }).localStorage;
    if (globalStorage && typeof globalStorage.getItem === 'function') {
      return globalStorage;
    }
  } catch {
    // Ignore restricted storage environments (private browsing / sandboxed iframes).
  }
  return null;
}

function normalizeFrameRateMode(raw: unknown): FrameRateMode {
  return raw === '60' ? '60' : 'native';
}

function resetPacingCadence(): void {
  lastEvaluatedNow = -1;
  lastDecision = true;
  nextDueMs = 0;
  isHighRefresh = false;
  highRefreshStreak = 0;
  normalRefreshStreak = 0;
}

function notifyFrameRateListeners(mode: FrameRateMode): void {
  for (const listener of Array.from(frameRateListeners)) {
    try {
      listener(mode);
    } catch {
      // Isolate subscriber errors so remaining listeners still receive updates.
    }
  }
}

function ensureStorageSyncBound(): void {
  if (
    storageSyncBound ||
    typeof window === 'undefined' ||
    typeof window.addEventListener !== 'function'
  ) {
    return;
  }
  storageSyncBound = true;
  window.addEventListener('storage', (event: StorageEvent) => {
    if (event.key !== FRAME_RATE_MODE_STORAGE_KEY) return;
    const nextMode = normalizeFrameRateMode(event.newValue);
    frameRateModeInitialized = true;
    if (nextMode !== frameRateMode) {
      frameRateMode = nextMode;
      resetPacingCadence();
      notifyFrameRateListeners(nextMode);
    }
  });
}

function ensureFrameRateModeLoaded(): FrameRateMode {
  if (!frameRateModeInitialized) {
    frameRateModeInitialized = true;
    const storage = getStorageSafe();
    if (storage) {
      try {
        frameRateMode = normalizeFrameRateMode(storage.getItem(FRAME_RATE_MODE_STORAGE_KEY));
      } catch {
        frameRateMode = DEFAULT_FRAME_RATE_MODE;
      }
    } else {
      frameRateMode = DEFAULT_FRAME_RATE_MODE;
    }
    ensureStorageSyncBound();
  }
  return frameRateMode;
}

/** Returns the active global rendering frame-rate mode (`'native'` by default). */
export function getFrameRateMode(): FrameRateMode {
  return ensureFrameRateModeLoaded();
}

/**
 * Updates the global rendering frame-rate mode immediately (no page reload
 * required), persists it to `localStorage`, and notifies all subscribers.
 */
export function setFrameRateMode(mode: FrameRateMode): void {
  const nextMode = normalizeFrameRateMode(mode);
  const prevMode = ensureFrameRateModeLoaded();
  frameRateMode = nextMode;
  frameRateModeInitialized = true;

  const storage = getStorageSafe();
  if (storage) {
    try {
      storage.setItem(FRAME_RATE_MODE_STORAGE_KEY, nextMode);
    } catch {
      // Ignore quota or restricted-storage failures.
    }
  }

  if (prevMode !== nextMode) {
    resetPacingCadence();
    notifyFrameRateListeners(nextMode);
  }
}

/** Subscribes to global frame-rate mode changes. Returns an unsubscribe callback. */
export function subscribeFrameRateMode(listener: FrameRateModeListener): () => void {
  ensureFrameRateModeLoaded();
  frameRateListeners.add(listener);
  return () => {
    frameRateListeners.delete(listener);
  };
}

/**
 * Evaluates whether the current `requestAnimationFrame` timestamp `now` should
 * execute visual rendering/DOM updates.
 * - In `'native'` mode (default), always returns `true` (0 dropped frames).
 * - In `'60'` mode, smoothly paces > 75Hz displays to ~60 FPS while keeping
 *   60Hz / 75Hz passthrough at 0 dropped frames and synchronizing all loops on
 *   the same animation frame timestamp.
 */
export function shouldRenderFrame(now: number): boolean {
  if (ensureFrameRateModeLoaded() === 'native') {
    lastDecision = true;
    return true;
  }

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

/** Resets internal pacer and cached mode state (intended for deterministic unit tests). */
export function resetFramePacerForTest(): void {
  frameRateMode = DEFAULT_FRAME_RATE_MODE;
  frameRateModeInitialized = false;
  frameRateListeners.clear();
  resetPacingCadence();
  latestRenderActive = null;
}
