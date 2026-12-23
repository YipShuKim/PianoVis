import React, { useEffect, useRef } from 'react';
import type { PlaybackSnapshot } from '../types/piano';
import type {
  ViolinNotePlan,
  ViolinSongDefinition,
  ViolinStringIndex,
  ViolinVisualizerSettings,
} from '../types/violin';
import type { AppLanguage } from '../i18n';
import { getBeatsPerMeasure } from '../utils/musicTheory';

const RIBBON_STRING_ORDER: readonly ViolinStringIndex[] = [3, 2, 1, 0]; // E (top) -> A -> D -> G (bottom)
const RIBBON_STRING_LABELS: Readonly<Record<ViolinStringIndex, string>> = {
  0: 'G',
  1: 'D',
  2: 'A',
  3: 'E',
};
const RIBBON_COLORS_DARK: Readonly<
  Record<ViolinStringIndex, { fill: string; active: string; border: string; text: string }>
> = {
  0: { fill: 'rgba(245, 158, 11, 0.34)', active: '#f59e0b', border: '#fcd34d', text: '#fef3c7' },
  1: { fill: 'rgba(16, 185, 129, 0.34)', active: '#10b981', border: '#6ee7b7', text: '#d1fae5' },
  2: { fill: 'rgba(56, 189, 248, 0.34)', active: '#38bdf8', border: '#7dd3fc', text: '#e0f2fe' },
  3: { fill: 'rgba(192, 132, 252, 0.34)', active: '#c084fc', border: '#d8b4fe', text: '#f3e8ff' },
};
const RIBBON_COLORS_LIGHT: Readonly<
  Record<ViolinStringIndex, { fill: string; active: string; border: string; text: string }>
> = {
  0: { fill: 'rgba(217, 119, 6, 0.24)', active: '#d97706', border: '#b45309', text: '#78350f' },
  1: { fill: 'rgba(5, 150, 105, 0.24)', active: '#059669', border: '#047857', text: '#064e3b' },
  2: { fill: 'rgba(2, 132, 199, 0.24)', active: '#0284c7', border: '#0369a1', text: '#0c4a6e' },
  3: { fill: 'rgba(147, 51, 234, 0.24)', active: '#9333ea', border: '#7e22ce', text: '#581c87' },
};

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

export interface ViolinSightReadRibbonProps {
  song: ViolinSongDefinition;
  plans: ViolinNotePlan[];
  snapshotRef: React.MutableRefObject<PlaybackSnapshot>;
  wakeRef: React.MutableRefObject<(() => void) | null>;
  settings: ViolinVisualizerSettings;
  theme: 'dark' | 'light';
  lang: AppLanguage;
  onSeekBeat: (beat: number) => void;
}

export const ViolinSightReadRibbon: React.FC<ViolinSightReadRibbonProps> = React.memo(
  ({ song, plans, snapshotRef, wakeRef, settings, theme, lang, onSeekBeat }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const layoutRef = useRef<{
      gutterW: number;
      playheadX: number;
      pxPerBeat: number;
    }>({ gutterW: 36, playheadX: 160, pxPerBeat: 120 });

    const plansRef = useRef(plans);
    plansRef.current = plans;
    const settingsRef = useRef(settings);
    settingsRef.current = settings;
    const themeRef = useRef(theme);
    themeRef.current = theme;
    const songRef = useRef(song);
    songRef.current = song;

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      let rafId = 0;
      let disposed = false;
      let cachedPlansRef: ViolinNotePlan[] | null = null;
      let maxPlanDuration = 4;
      let cachedGradX = -1;
      let cachedGradLight = false;
      let cachedPlayheadGrad: CanvasGradient | null = null;
      let cachedWidth = canvas.clientWidth;
      let cachedHeight = canvas.clientHeight;

      const draw = () => {
        rafId = 0;
        if (disposed) return;
        const width = cachedWidth;
        const height = cachedHeight;
        if (width <= 0 || height <= 0) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const pw = Math.round(width * dpr);
        const ph = Math.round(height * dpr);
        if (canvas.width !== pw || canvas.height !== ph) {
          canvas.width = pw;
          canvas.height = ph;
        }

        ctx.setTransform(pw / width, 0, 0, ph / height, 0, 0);
        ctx.clearRect(0, 0, width, height);

        const isLight = themeRef.current === 'light';
        const palette = isLight ? RIBBON_COLORS_LIGHT : RIBBON_COLORS_DARK;
        const curSong = songRef.current;
        const curSettings = settingsRef.current;
        const curPlans = plansRef.current;
        if (curPlans !== cachedPlansRef) {
          cachedPlansRef = curPlans;
          let maxD = 1;
          for (let i = 0; i < curPlans.length; i++) {
            if (curPlans[i].durationBeats > maxD) maxD = curPlans[i].durationBeats;
          }
          maxPlanDuration = maxD;
        }
        const snap = snapshotRef.current;
        const curBeat = snap.currentBeat;

        const gutterW = 36;
        const innerW = Math.max(80, width - gutterW);
        const playheadX = gutterW + Math.round(innerW * 0.18);
        const speed = Math.max(0.5, Math.min(2.0, curSettings.highwaySpeed || 1));
        const lookaheadBeats = 5.2 / speed;
        const pxPerBeat = Math.max(24, (width - playheadX - 8) / lookaheadBeats);
        const pastBeats = (playheadX - gutterW + 12) / pxPerBeat;
        layoutRef.current = { gutterW, playheadX, pxPerBeat };

        const topRailH = 16;
        const lanesTop = topRailH + 2;
        const lanesH = Math.max(40, height - lanesTop - 4);
        const laneH = lanesH / 4;
        const laneY = (strIdx: ViolinStringIndex) => {
          const row = 3 - strIdx; // E(3)->0, A(2)->1, D(1)->2, G(0)->3
          return lanesTop + (row + 0.5) * laneH;
        };

        // Subtle measure barlines & numbers
        const beatsPerBar = Math.max(0.5, getBeatsPerMeasure(curSong.timeSignature));
        const pickup = curSong.pickupBeats ?? 0;
        const minBeat = curBeat - pastBeats;
        const maxBeat = curBeat + lookaheadBeats + 0.4;
        const firstBarIdx = Math.max(
          0,
          Math.floor((minBeat - pickup) / beatsPerBar),
        );
        ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        for (let barIdx = firstBarIdx; ; barIdx++) {
          const barBeat = pickup + barIdx * beatsPerBar;
          if (barBeat > maxBeat) break;
          if (barBeat < -0.01 || barBeat > curSong.totalBeats + 0.01) continue;
          const bx = playheadX + (barBeat - curBeat) * pxPerBeat;
          if (bx < gutterW + 2 || bx > width - 2) continue;

          ctx.strokeStyle = isLight
            ? 'rgba(15, 23, 42, 0.14)'
            : 'rgba(226, 232, 240, 0.13)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(bx, topRailH - 2);
          ctx.lineTo(bx, height - 4);
          ctx.stroke();

          ctx.fillStyle = isLight
            ? 'rgba(51, 65, 85, 0.72)'
            : 'rgba(148, 163, 184, 0.78)';
          ctx.fillText(String(barIdx + 1), bx + 4, topRailH * 0.52);
        }

        // 4 horizontal string guide lines
        for (let r = 0; r < 4; r++) {
          const strIdx = RIBBON_STRING_ORDER[r];
          const cy = laneY(strIdx);
          ctx.strokeStyle = isLight
            ? 'rgba(15, 23, 42, 0.10)'
            : 'rgba(255, 255, 255, 0.09)';
          ctx.lineWidth = strIdx === 0 ? 1.5 : strIdx === 1 ? 1.25 : strIdx === 2 ? 1.0 : 0.8;
          ctx.beginPath();
          ctx.moveTo(gutterW, cy);
          ctx.lineTo(width, cy);
          ctx.stroke();
        }

        // Collect visible notes via O(log N) binary search
        const visible: { plan: ViolinNotePlan; x0: number; x1: number; cy: number }[] = [];
        const searchStartBeat = minBeat - maxPlanDuration - 0.2;
        let lo = 0;
        let hi = curPlans.length;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (curPlans[mid].startBeat < searchStartBeat) lo = mid + 1;
          else hi = mid;
        }
        for (let i = lo; i < curPlans.length; i++) {
          const p = curPlans[i];
          if (p.startBeat > maxBeat) break;
          const endB = p.startBeat + Math.max(0.12, p.durationBeats);
          if (endB < minBeat) continue;
          const x0 = playheadX + (p.startBeat - curBeat) * pxPerBeat;
          const x1 = playheadX + (endB - curBeat) * pxPerBeat;
          visible.push({ plan: p, x0, x1, cy: laneY(p.stringIndex) });
        }

        // Clip note area strictly to the right of the gutter
        ctx.save();
        ctx.beginPath();
        ctx.rect(gutterW, 0, width - gutterW, height);
        ctx.clip();

        // Subtle slur connectors between consecutive notes with same slurGroupId
        ctx.strokeStyle = isLight
          ? 'rgba(180, 125, 18, 0.55)'
          : 'rgba(252, 211, 77, 0.52)';
        ctx.lineWidth = 1.35;
        for (let i = 0; i < visible.length - 1; i++) {
          const a = visible[i];
          const b = visible[i + 1];
          if (
            a.plan.slurGroupId !== undefined &&
            a.plan.slurGroupId === b.plan.slurGroupId
          ) {
            const sx = a.x0 + Math.min(12, Math.max(4, (a.x1 - a.x0) * 0.5));
            const ex = b.x0 + 4;
            if (ex > sx + 4) {
              const midX = (sx + ex) * 0.5;
              const peakY = Math.min(a.cy, b.cy) - 9.5;
              ctx.beginPath();
              ctx.moveTo(sx, a.cy - 6.5);
              ctx.quadraticCurveTo(midX, peakY, ex, b.cy - 6.5);
              ctx.stroke();
            }
          }
        }

        // Subtle chord vertical connector linking simultaneous multi-string notes
        ctx.strokeStyle = isLight
          ? 'rgba(126, 34, 206, 0.45)'
          : 'rgba(216, 180, 254, 0.52)';
        ctx.lineWidth = 1.6;
        for (let i = 0; i < visible.length; ) {
          let j = i + 1;
          while (
            j < visible.length &&
            Math.abs(visible[j].plan.startBeat - visible[i].plan.startBeat) < 0.025
          ) {
            j++;
          }
          if (j - i >= 2) {
            let minCy = Infinity;
            let maxCy = -Infinity;
            for (let k = i; k < j; k++) {
              if (visible[k].cy < minCy) minCy = visible[k].cy;
              if (visible[k].cy > maxCy) maxCy = visible[k].cy;
            }
            if (maxCy > minCy + 4) {
              const cx = visible[i].x0 + 3;
              ctx.beginPath();
              ctx.moveTo(cx, minCy);
              ctx.lineTo(cx, maxCy);
              ctx.stroke();
            }
          }
          i = j;
        }

        // Draw note duration pills + finger & bow labels
        const barH = Math.min(14, Math.max(11, laneH - 4));
        for (let i = 0; i < visible.length; i++) {
          const { plan, x0, x1, cy } = visible[i];
          const col = palette[plan.stringIndex];
          const endB = plan.startBeat + plan.durationBeats;
          const isActive =
            curBeat >= plan.startBeat - 0.02 && curBeat <= endB + 0.02;
          const isPast = endB < curBeat - 0.02;
          const rawW = Math.max(14, x1 - x0 - 2);
          const y0 = cy - barH * 0.5;

          ctx.save();
          if (isPast) ctx.globalAlpha = 0.42;

          if (isActive) {
            // Crisp lightweight halo replacing expensive Canvas 2D shadowBlur Gaussian pass
            drawRoundedRectPath(ctx, x0 - 2.5, y0 - 2.5, rawW + 5, barH + 5, barH * 0.5 + 2);
            ctx.fillStyle = col.active;
            ctx.globalAlpha = isLight ? 0.24 : 0.30;
            ctx.fill();
            ctx.globalAlpha = 1;
          }

          drawRoundedRectPath(ctx, x0, y0, rawW, barH, barH * 0.46);
          ctx.fillStyle = isActive ? col.active : col.fill;
          ctx.fill();
          ctx.lineWidth = isActive ? 1.4 : 1;
          ctx.strokeStyle = col.border;
          ctx.stroke();

          // Bright leading attack cap for upcoming notes
          if (!isActive && !isPast) {
            ctx.fillStyle = col.border;
            ctx.fillRect(x0 + 1.5, y0 + 2, 2.2, barH - 4);
          }

          // Finger number & bow mark inside pill
          const fingerText = String(plan.finger);
          const bowGlyph =
            curSettings.showBowingMarks && rawW >= 28
              ? plan.bowDirection === 'up'
                ? ' ∨'
                : ' ⊓'
              : '';
          const label = `${fingerText}${bowGlyph}`;
          ctx.font = '700 9.5px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = isActive ? '#0b0e16' : col.text;
          ctx.fillText(label, x0 + 6, cy + 0.5);

          ctx.restore();
        }
        ctx.restore();

        // Luminous Playhead Line (cached gradient)
        if (!cachedPlayheadGrad || cachedGradX !== playheadX || cachedGradLight !== isLight) {
          cachedGradX = playheadX;
          cachedGradLight = isLight;
          const g = ctx.createLinearGradient(playheadX - 10, 0, playheadX + 10, 0);
          g.addColorStop(0, 'rgba(245, 200, 91, 0)');
          g.addColorStop(
            0.5,
            isLight ? 'rgba(217, 119, 6, 0.24)' : 'rgba(245, 200, 91, 0.28)',
          );
          g.addColorStop(1, 'rgba(245, 200, 91, 0)');
          cachedPlayheadGrad = g;
        }
        ctx.fillStyle = cachedPlayheadGrad;
        ctx.fillRect(playheadX - 10, topRailH - 2, 20, height - topRailH);

        ctx.strokeStyle = isLight ? '#d97706' : '#fcd34d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(playheadX, topRailH - 4);
        ctx.lineTo(playheadX, height - 2);
        ctx.stroke();

        // Playhead top chevron
        ctx.fillStyle = isLight ? '#d97706' : '#fcd34d';
        ctx.beginPath();
        ctx.moveTo(playheadX - 4.5, 4);
        ctx.lineTo(playheadX + 4.5, 4);
        ctx.lineTo(playheadX, 11);
        ctx.closePath();
        ctx.fill();

        // Left String Gutter (E, A, D, G)
        ctx.fillStyle = isLight
          ? 'rgba(248, 245, 238, 0.92)'
          : 'rgba(11, 14, 22, 0.90)';
        ctx.fillRect(0, 0, gutterW, height);
        ctx.strokeStyle = isLight
          ? 'rgba(15, 23, 42, 0.12)'
          : 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(gutterW - 0.5, 0);
        ctx.lineTo(gutterW - 0.5, height);
        ctx.stroke();

        ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let r = 0; r < 4; r++) {
          const strIdx = RIBBON_STRING_ORDER[r];
          const cy = laneY(strIdx);
          const col = palette[strIdx];
          drawRoundedRectPath(ctx, 7, cy - 7, 21, 14, 5);
          ctx.fillStyle = col.fill;
          ctx.fill();
          ctx.strokeStyle = col.border;
          ctx.lineWidth = 0.9;
          ctx.stroke();
          ctx.fillStyle = col.text;
          ctx.fillText(RIBBON_STRING_LABELS[strIdx], 17.5, cy + 0.5);
        }

        if (snap.isPlaying && !document.hidden) {
          rafId = requestAnimationFrame(draw);
        } else {
          rafId = 0;
        }
      };

      const scheduleDraw = () => {
        if (disposed || rafId) return;
        rafId = requestAnimationFrame(draw);
      };

      wakeRef.current = scheduleDraw;
      scheduleDraw();

      const ro = new ResizeObserver((entries) => {
        const entry = entries[entries.length - 1];
        if (entry) {
          cachedWidth = Math.round(entry.contentRect.width);
          cachedHeight = Math.round(entry.contentRect.height);
        }
        scheduleDraw();
      });
      ro.observe(canvas);
      const onVisibility = () => {
        if (!document.hidden) scheduleDraw();
      };
      document.addEventListener('visibilitychange', onVisibility);

      return () => {
        disposed = true;
        if (wakeRef.current === scheduleDraw) wakeRef.current = null;
        if (rafId) cancelAnimationFrame(rafId);
        ro.disconnect();
        document.removeEventListener('visibilitychange', onVisibility);
      };
    }, [snapshotRef, wakeRef]);

    // Trigger redraw when theme, settings, or plans change while paused
    useEffect(() => {
      wakeRef.current?.();
    }, [theme, settings, plans, wakeRef]);

    const dragRef = useRef<{
      active: boolean;
      pointerId: number;
      startX: number;
      startBeat: number;
      exceeded: boolean;
    }>({ active: false, pointerId: -1, startX: 0, startBeat: 0, exceeded: false });

    const clampSeek = (beat: number) => {
      onSeekBeat(Math.max(0, Math.min(song.totalBeats, beat)));
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      dragRef.current = {
        active: true,
        pointerId: e.pointerId,
        startX: e.clientX,
        startBeat: snapshotRef.current.currentBeat,
        exceeded: false,
      };
      e.currentTarget.classList.add('is-dragging');
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const drag = dragRef.current;
      if (!drag.active || drag.pointerId !== e.pointerId) return;
      const { pxPerBeat } = layoutRef.current;
      if (pxPerBeat <= 0) return;
      const dx = e.clientX - drag.startX;
      if (Math.abs(dx) > 3 || drag.exceeded) {
        drag.exceeded = true;
        clampSeek(drag.startBeat - dx / pxPerBeat);
      }
    };

    const finishDrag = (e: React.PointerEvent<HTMLCanvasElement>, allowClickSeek: boolean) => {
      const drag = dragRef.current;
      if (!drag.active || drag.pointerId !== e.pointerId) return;
      const exceeded = drag.exceeded;
      drag.active = false;
      drag.pointerId = -1;
      drag.exceeded = false;
      e.currentTarget.classList.remove('is-dragging');
      try {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
      if (!exceeded && allowClickSeek) {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const { gutterW, playheadX, pxPerBeat } = layoutRef.current;
        if (x >= gutterW && pxPerBeat > 0) {
          clampSeek(snapshotRef.current.currentBeat + (x - playheadX) / pxPerBeat);
        }
      }
    };

    const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
      const { pxPerBeat } = layoutRef.current;
      if (pxPerBeat <= 0) return;
      const delta = Math.abs(e.deltaX) >= Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 0.1) return;
      e.preventDefault();
      clampSeek(snapshotRef.current.currentBeat + delta / pxPerBeat);
    };

    return (
      <div
        className="violin-sight-ribbon"
        role="region"
        aria-label={
          lang === 'en'
            ? 'Four-string violin sight-reading guide; drag horizontally or click to seek'
            : '四弦小提琴视奏引导带，可左右无极拖动或点击跳转播放'
        }
      >
        <canvas
          ref={canvasRef}
          className="violin-sight-ribbon-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(e) => finishDrag(e, true)}
          onPointerCancel={(e) => finishDrag(e, false)}
          onLostPointerCapture={(e) => finishDrag(e, false)}
          onWheel={handleWheel}
        />
      </div>
    );
  },
);

ViolinSightReadRibbon.displayName = 'ViolinSightReadRibbon';

export default ViolinSightReadRibbon;
