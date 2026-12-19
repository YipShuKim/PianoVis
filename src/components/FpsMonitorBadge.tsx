import React, { useEffect, useRef, useState } from 'react';

interface FpsStats {
  fps: number;
  avgMs: number;
  maxMs: number;
  hitchActive: boolean;
}

const INITIAL_STATS: FpsStats = {
  fps: 60,
  avgMs: 16.7,
  maxMs: 16.7,
  hitchActive: false,
};

/**
 * Minimal live FPS badge (`● 60 FPS`) driven by `requestAnimationFrame`.
 * Fixed compact width with zero text churn: green >= 45, amber 30-44,
 * red < 30 or briefly (1.2s) after a severe hitch (> 80ms).
 * Detailed frame timings stay quietly inside the hover tooltip.
 */
export const FpsMonitorBadge: React.FC = () => {
  const [stats, setStats] = useState<FpsStats>(INITIAL_STATS);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const WINDOW_SIZE = 30;
    const samples = new Float64Array(WINDOW_SIZE);
    let sampleIdx = 0;
    let sampleCount = 0;
    let lastTs = performance.now();
    let lastEmitTs = lastTs;
    let maxFrameMs = 0;
    let lastHitchTs = -Infinity;

    const tick = (now: number) => {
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
        const hitchActive = now - lastHitchTs <= 1200;

        setStats({
          fps,
          avgMs,
          maxMs: maxFrameMs,
          hitchActive,
        });
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const toneClass =
    stats.fps < 30 || stats.hitchActive
      ? 'fps-bad'
      : stats.fps < 45
        ? 'fps-warn'
        : 'fps-good';
  const tooltip = `平均帧耗时 ${stats.avgMs.toFixed(1)}ms / 最大帧耗时 ${stats.maxMs.toFixed(1)}ms`;

  return (
    <div
      className={`fps-badge ${toneClass}`}
      title={tooltip}
      aria-label={`当前帧率 ${stats.fps} FPS`}
    >
      <span className="fps-dot" aria-hidden="true" />
      <span className="fps-value">{stats.fps} FPS</span>
    </div>
  );
};
