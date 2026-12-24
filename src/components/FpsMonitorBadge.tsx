import React, { useEffect, useRef } from 'react';
import { getUiText, useAppPreferences } from '../i18n';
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

/**
 * Minimal live FPS badge (`● 60 FPS`) driven by `requestAnimationFrame`.
 * Updates DOM refs directly so it triggers zero React re-renders during playback.
 * Fixed compact width with zero text churn: green >= 45, amber 30-44,
 * red < 30 or briefly (1.2s) after a severe hitch (> 80ms).
 * Detailed frame timings stay quietly inside the hover tooltip.
 */
const FpsMonitorBadgeInner: React.FC = () => {
  const { lang } = useAppPreferences();
  const langRef = useRef(lang);
  langRef.current = lang;
  const badgeRef = useRef<HTMLDivElement | null>(null);
  const valueRef = useRef<HTMLSpanElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const fpsText = getUiText(lang).fpsBadge;
  const initialTooltip = fpsText.avgMaxTooltip('16.7', '16.7');
  const initialAria = fpsText.ariaRate(INITIAL_FPS);

  useEffect(() => {
    const WINDOW_SIZE = 30;
    const samples = new Float64Array(WINDOW_SIZE);
    let sampleIdx = 0;
    let sampleCount = 0;
    let lastTs = performance.now();
    let lastEmitTs = lastTs;
    let maxFrameMs = 0;
    let lastHitchTs = -Infinity;

    let lastMeasuredFps = INITIAL_FPS;
    let lastFps = INITIAL_FPS;
    let lastTone = 'fps-good';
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

    const showIdleState = () => {
      const badgeEl = badgeRef.current;
      if (badgeEl) {
        if (lastTone !== 'fps-good') {
          lastTone = 'fps-good';
          badgeEl.className = 'fps-badge fps-good';
        }
        const idleFpsText = getUiText(langRef.current).fpsBadge;
        const tooltip = idleFpsText.idleTooltip(lastMeasuredFps);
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
      if (valueRef.current) {
        valueRef.current.textContent = `${lastMeasuredFps} FPS`;
      }
      lastFps = -1;
    };

    const startLoop = () => {
      if (typeof document !== 'undefined') {
        activityState.documentHidden = document.hidden;
      }
      if (!shouldRunFpsMonitorLoop(activityState)) return;
      if (rafRef.current !== null) return;
      sampleIdx = 0;
      sampleCount = 0;
      maxFrameMs = 0;
      lastHitchTs = -Infinity;
      lastTs = performance.now();
      lastEmitTs = lastTs;
      rafRef.current = window.requestAnimationFrame(tick);
    };

    const tick = (now: number) => {
      rafRef.current = null;
      if (typeof document !== 'undefined') {
        activityState.documentHidden = document.hidden;
      }
      if (!shouldRunFpsMonitorLoop(activityState)) return;

      if (!shouldRenderFrame(now)) {
        rafRef.current = window.requestAnimationFrame(tick);
        return;
      }

      const dt = now - lastTs;
      lastTs = now;

      // Ignore huge pauses when tab was backgrounded (> 2s)
      if (dt > 0 && dt < 2000) {
        samples[sampleIdx] = dt;
        sampleIdx = (sampleIdx + 1) % WINDOW_SIZE;
        if (sampleCount < WINDOW_SIZE) sampleCount++;
        if (dt > maxFrameMs) maxFrameMs = dt;

        if (dt > 80) {
          lastHitchTs = now;
        }
      }

      if (now - lastEmitTs >= 333 && sampleCount > 0) {
        lastEmitTs = now;

        let sum = 0;
        for (let i = 0; i < sampleCount; i++) {
          sum += samples[i];
        }
        const avgMs = sum / sampleCount;
        const fps = avgMs > 0 ? Math.min(240, Math.round(1000 / avgMs)) : 60;
        lastMeasuredFps = fps;
        const hitchActive = now - lastHitchTs <= 1200;
        const tone =
          fps < 30 || hitchActive
            ? 'fps-bad'
            : fps < 45
              ? 'fps-warn'
              : 'fps-good';

        const liveFpsText = getUiText(langRef.current).fpsBadge;
        const badgeEl = badgeRef.current;
        const toneChanged = tone !== lastTone;
        const fpsChanged = fps !== lastFps;
        const nextTooltip = liveFpsText.avgMaxTooltip(
          avgMs.toFixed(1),
          maxFrameMs.toFixed(1),
        );
        latestTooltip = nextTooltip;
        if (badgeEl) {
          if (toneChanged) {
            lastTone = tone;
            badgeEl.className = `fps-badge ${tone}`;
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
          if (valueRef.current) {
            valueRef.current.textContent = `${fps} FPS`;
          }
          if (badgeEl) {
            badgeEl.setAttribute('aria-label', liveFpsText.ariaRate(fps));
          }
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
      sampleIdx = 0;
      sampleCount = 0;
      maxFrameMs = 0;
      lastHitchTs = -Infinity;
      lastTs = performance.now();
      lastEmitTs = lastTs;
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

  return (
    <div
      ref={badgeRef}
      className="fps-badge fps-good"
      title={initialTooltip}
      aria-label={initialAria}
    >
      <span className="fps-dot" aria-hidden="true" />
      <span ref={valueRef} className="fps-value">
        {INITIAL_FPS} FPS
      </span>
    </div>
  );
};

export const FpsMonitorBadge = React.memo(FpsMonitorBadgeInner);
