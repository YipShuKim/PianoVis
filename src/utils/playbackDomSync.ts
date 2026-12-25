/**
 * Pure DOM synchronization helpers for playback indicators:
 * - SheetMusicView playhead transform
 * - ControlBar waveform fill / thumb / time / ARIA progress
 * - FpsMonitorBadge render-activity & visibility state machine
 *
 * Extracted as thin, zero-behavior-change helpers so L2 unit tests can verify
 * both pure state transitions and real mounted component DOM synchronization.
 */

export interface SheetPlayheadElementLike {
  style: {
    transform: string;
  };
}

export interface SheetPlayheadSyncState {
  lastAppliedPx: number;
}

export function createSheetPlayheadSyncState(): SheetPlayheadSyncState {
  return {
    lastAppliedPx: Number.NaN,
  };
}

export function computeSheetPlayheadPx(
  currentBeat: number,
  totalBeats: number,
  beatToX: (beat: number) => number,
  scale: number,
): number {
  const safeTotal = Number.isFinite(totalBeats) && totalBeats > 0 ? totalBeats : 0;
  const clampedBeat = Number.isFinite(currentBeat)
    ? Math.max(0, Math.min(safeTotal, currentBeat))
    : 0;
  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  return beatToX(clampedBeat) * safeScale;
}

export function formatSheetPlayheadTransform(scaledPx: number): string {
  return `translate3d(${scaledPx}px, 0, 0)`;
}

/**
 * Synchronizes the sheet playhead DOM element transform to the target pixel offset.
 * Always writes unconditionally so cold start (NaN), micro-steps, seeks, and
 * React re-renders after container resize never leave the playhead stale.
 */
export function syncSheetPlayheadDom(
  playheadEl: SheetPlayheadElementLike | null,
  scaledPx: number,
  state?: SheetPlayheadSyncState,
): boolean {
  if (!playheadEl || !Number.isFinite(scaledPx)) return false;
  playheadEl.style.transform = formatSheetPlayheadTransform(scaledPx);
  if (state) {
    state.lastAppliedPx = scaledPx;
  }
  return true;
}

export interface ControlBarProgressSyncState {
  lastPctStep: number;
  lastTimeSecInt: number;
  lastAriaSec: number;
}

export interface ControlBarProgressElements {
  trackPixels?: number;
  fillEl: { style: { clipPath?: string; transform?: string } } | null;
  fillInnerEl?: { style: { transform: string } } | null;
  thumbCarrierEl: { style: { transform: string } } | null;
  currentTimeEl: { textContent: string | null } | null;
  trackEl: { setAttribute: (name: string, value: string) => void } | null;
}

export function createControlBarProgressSyncState(): ControlBarProgressSyncState {
  return {
    lastPctStep: -1,
    lastTimeSecInt: -1,
    lastAriaSec: -1,
  };
}

export function computePlaybackProgressRatio(beat: number, totalBeats: number): number {
  if (!Number.isFinite(totalBeats) || totalBeats <= 0) return 0;
  if (!Number.isFinite(beat)) return 0;
  return Math.max(0, Math.min(1, beat / totalBeats));
}

export function syncControlBarProgressDom(
  elements: ControlBarProgressElements,
  state: ControlBarProgressSyncState,
  beat: number,
  timeSec: number,
  totalBeats: number,
  formatTimeFn: (sec: number) => string,
): { ratio: number; pct: number; updatedBar: boolean } {
  const ratio = computePlaybackProgressRatio(beat, totalBeats);
  // All three transforms share the same physical pixel. Keep full precision for scrubbing.
  const pixels = elements.trackPixels;
  const displayed = pixels && pixels > 0 && pixels < 10000
    ? Math.round(ratio * pixels) / pixels
    : ratio;
  const pctStep = Math.round(displayed * 10000);
  const pct = pctStep / 100;
  let updatedBar = false;

  if (pctStep !== state.lastPctStep) {
    state.lastPctStep = pctStep;
    updatedBar = true;
    const hiddenPct = (100 - pct).toFixed(2);
    if (elements.fillEl && elements.fillInnerEl) {
      elements.fillEl.style.transform = `translate3d(-${hiddenPct}%, 0, 0)`;
      elements.fillInnerEl.style.transform = `translate3d(${hiddenPct}%, 0, 0)`;
    } else if (elements.fillEl) {
      elements.fillEl.style.clipPath = `inset(0 ${hiddenPct}% 0 0)`;
    }
    if (elements.thumbCarrierEl) {
      elements.thumbCarrierEl.style.transform = `translate3d(${pct.toFixed(2)}%, 0, 0)`;
    }
  }

  const secInt = Math.max(0, Math.floor(timeSec));
  if (secInt !== state.lastTimeSecInt) {
    state.lastTimeSecInt = secInt;
    if (elements.currentTimeEl) {
      elements.currentTimeEl.textContent = formatTimeFn(timeSec);
    }
  }

  if (secInt !== state.lastAriaSec) {
    state.lastAriaSec = secInt;
    if (elements.trackEl) {
      elements.trackEl.setAttribute('aria-valuenow', String(Math.round(beat * 10) / 10));
    }
  }

  return { ratio, pct, updatedBar };
}

export interface FpsMonitorActivityState {
  renderActive: boolean;
  documentHidden: boolean;
  disposed: boolean;
}

export function createFpsMonitorActivityState(
  initialDocumentHidden = false,
): FpsMonitorActivityState {
  return {
    // Default active so mounting after a 3D stage already emitted active:true
    // immediately tracks live FPS instead of stalling in power-saving idle state.
    renderActive: true,
    documentHidden: Boolean(initialDocumentHidden),
    disposed: false,
  };
}

export function shouldRunFpsMonitorLoop(state: FpsMonitorActivityState): boolean {
  return !state.disposed && state.renderActive && !state.documentHidden;
}

export function applyFpsRenderActivityEvent(
  state: FpsMonitorActivityState,
  active: boolean,
): 'start' | 'idle' | 'noop' {
  if (state.disposed) return 'noop';
  const nextActive = Boolean(active);
  state.renderActive = nextActive;
  if (!nextActive) return 'idle';
  return shouldRunFpsMonitorLoop(state) ? 'start' : 'noop';
}

export function applyFpsVisibilityChange(
  state: FpsMonitorActivityState,
  documentHidden: boolean,
): 'start' | 'stop' | 'noop' {
  state.documentHidden = Boolean(documentHidden);
  if (state.documentHidden) return 'stop';
  return shouldRunFpsMonitorLoop(state) ? 'start' : 'noop';
}
