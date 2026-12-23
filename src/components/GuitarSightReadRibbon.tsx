import React, { useEffect, useRef } from 'react';
import type { PlaybackSnapshot } from '../types/piano';
import type {
  GuitarNotePlan,
  GuitarSongDefinition,
  GuitarStringIndex,
  GuitarVisualizerSettings,
} from '../types/guitar';
import type { AppLanguage } from '../i18n';
import { getBeatsPerMeasure } from '../utils/musicTheory';

// Standard guitar TAB orientation: 1e (highest pitch, stringIndex 5) on top -> 6E (lowest, stringIndex 0) on bottom.
const TAB_STRING_ORDER: readonly GuitarStringIndex[] = [5, 4, 3, 2, 1, 0];
const TAB_STRING_LABELS: Readonly<Record<GuitarStringIndex, string>> = {
  5: '1e',
  4: '2B',
  3: '3G',
  2: '4D',
  1: '5A',
  0: '6E',
};

const RIBBON_COLORS_DARK: Readonly<
  Record<GuitarStringIndex, { fill: string; active: string; border: string; text: string }>
> = {
  5: { fill: 'rgba(192, 132, 252, 0.34)', active: '#c084fc', border: '#d8b4fe', text: '#f3e8ff' },
  4: { fill: 'rgba(56, 189, 248, 0.34)', active: '#38bdf8', border: '#7dd3fc', text: '#e0f2fe' },
  3: { fill: 'rgba(45, 212, 191, 0.34)', active: '#2dd4bf', border: '#5eead4', text: '#ccfbf1' },
  2: { fill: 'rgba(52, 211, 153, 0.34)', active: '#34d399', border: '#6ee7b7', text: '#d1fae5' },
  1: { fill: 'rgba(251, 191, 36, 0.34)', active: '#fbbf24', border: '#fde68a', text: '#fef3c7' },
  0: { fill: 'rgba(251, 146, 60, 0.34)', active: '#fb923c', border: '#fdba74', text: '#ffedd5' },
};

const RIBBON_COLORS_LIGHT: Readonly<
  Record<GuitarStringIndex, { fill: string; active: string; border: string; text: string }>
> = {
  5: { fill: 'rgba(147, 51, 234, 0.22)', active: '#9333ea', border: '#7e22ce', text: '#581c87' },
  4: { fill: 'rgba(2, 132, 199, 0.22)', active: '#0284c7', border: '#0369a1', text: '#0c4a6e' },
  3: { fill: 'rgba(13, 148, 136, 0.22)', active: '#0d9488', border: '#0f766e', text: '#134e4a' },
  2: { fill: 'rgba(5, 150, 105, 0.22)', active: '#059669', border: '#047857', text: '#064e3b' },
  1: { fill: 'rgba(217, 119, 6, 0.22)', active: '#d97706', border: '#b45309', text: '#78350f' },
  0: { fill: 'rgba(234, 88, 12, 0.22)', active: '#ea580c', border: '#c2410c', text: '#7c2d12' },
};

const ROMAN_FRETS = [
  '',
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
  'XIII',
  'XIV',
  'XV',
  'XVI',
  'XVII',
  'XVIII',
  'XIX',
] as const;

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

function formatRightHandShort(rh: GuitarNotePlan['rightHandFinger'], strumDir?: 'down' | 'up'): string {
  if (strumDir === 'down' || rh === 'strum-down') return '↓';
  if (strumDir === 'up' || rh === 'strum-up') return '↑';
  return rh;
}

export interface GuitarSightReadRibbonProps {
  song: GuitarSongDefinition;
  plans: GuitarNotePlan[];
  snapshotRef: React.MutableRefObject<PlaybackSnapshot>;
  wakeRef: React.MutableRefObject<(() => void) | null>;
  settings: GuitarVisualizerSettings;
  theme: 'dark' | 'light';
  lang: AppLanguage;
  onSeekBeat: (beat: number) => void;
}

export const GuitarSightReadRibbon: React.FC<GuitarSightReadRibbonProps> = React.memo(
  ({ song, plans, snapshotRef, wakeRef, settings, theme, lang, onSeekBeat }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const layoutRef = useRef<{
      gutterW: number;
      playheadX: number;
      pxPerBeat: number;
    }>({ gutterW: 40, playheadX: 160, pxPerBeat: 120 });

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
      let cachedPlansRef: GuitarNotePlan[] | null = null;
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

        const gutterW = 40;
        const innerW = Math.max(80, width - gutterW);
        const playheadX = gutterW + Math.round(innerW * 0.17);
        const speed = Math.max(0.5, Math.min(2.0, curSettings.highwaySpeed || 1));
        const lookaheadBeats = 5.4 / speed;
        const pxPerBeat = Math.max(24, (width - playheadX - 8) / lookaheadBeats);
        const pastBeats = (playheadX - gutterW + 12) / pxPerBeat;
        layoutRef.current = { gutterW, playheadX, pxPerBeat };

        const topRailH = 18;
        const bottomRailH = curSettings.showRightHandMarks ? 15 : 4;
        const lanesTop = topRailH + 2;
        const lanesH = Math.max(54, height - lanesTop - bottomRailH);
        const laneH = lanesH / 6;
        const laneY = (strIdx: GuitarStringIndex) => {
          const row = 5 - strIdx; // 1e(5)->0 ... 6E(0)->5
          return lanesTop + (row + 0.5) * laneH;
        };

        // Measure grid lines & bar numbers
        const beatsPerBar = Math.max(0.5, getBeatsPerMeasure(curSong.timeSignature));
        const pickup = curSong.pickupBeats ?? 0;
        const minBeat = curBeat - pastBeats;
        const maxBeat = curBeat + lookaheadBeats + 0.4;
        const firstBarIdx = Math.max(0, Math.floor((minBeat - pickup) / beatsPerBar));

        ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const barLabelBoxes: { x0: number; x1: number }[] = [];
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
          ctx.lineTo(bx, height - bottomRailH + 2);
          ctx.stroke();

          const barLabel = String(barIdx + 1);
          ctx.fillStyle = isLight
            ? 'rgba(51, 65, 85, 0.72)'
            : 'rgba(148, 163, 184, 0.78)';
          ctx.fillText(barLabel, bx + 4, topRailH * 0.5);
          barLabelBoxes.push({
            x0: bx + 2,
            x1: bx + 4 + ctx.measureText(barLabel).width + 4,
          });
        }

        // 6 horizontal TAB string lines (thinner treble 1e -> thicker wound bass 6E)
        for (let r = 0; r < 6; r++) {
          const strIdx = TAB_STRING_ORDER[r];
          const cy = laneY(strIdx);
          ctx.strokeStyle = isLight
            ? 'rgba(15, 23, 42, 0.12)'
            : 'rgba(255, 255, 255, 0.10)';
          ctx.lineWidth = 0.75 + (5 - strIdx) * 0.16;
          ctx.beginPath();
          ctx.moveTo(gutterW, cy);
          ctx.lineTo(width, cy);
          ctx.stroke();
        }

        // Collect visible note plans via O(log N) binary search
        const visible: { plan: GuitarNotePlan; x0: number; x1: number; cy: number }[] = [];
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
          const endB = p.startBeat + Math.max(0.14, p.durationBeats);
          if (endB < minBeat) continue;
          const x0 = playheadX + (p.startBeat - curBeat) * pxPerBeat;
          const x1 = playheadX + (endB - curBeat) * pxPerBeat;
          visible.push({ plan: p, x0, x1, cy: laneY(p.stringIndex) });
        }

        // Clip note area to right of left string gutter
        ctx.save();
        ctx.beginPath();
        ctx.rect(gutterW, 0, width - gutterW, height);
        ctx.clip();

        // Group simultaneous chord onsets for vertical connectors, barre brackets & strum arrows
        const pillH = Math.min(13.5, Math.max(10.5, laneH - 2.5));
        for (let i = 0; i < visible.length; ) {
          let j = i + 1;
          while (
            j < visible.length &&
            Math.abs(visible[j].plan.startBeat - visible[i].plan.startBeat) < 0.025
          ) {
            j++;
          }
          const group = visible.slice(i, j);
          const gx = group[0].x0 + 8;

          if (group.length >= 2) {
            let minCy = Infinity;
            let maxCy = -Infinity;
            let barreFret = 0;
            let barreMinCy = Infinity;
            let barreMaxCy = -Infinity;
            for (let k = 0; k < group.length; k++) {
              const g = group[k];
              if (g.cy < minCy) minCy = g.cy;
              if (g.cy > maxCy) maxCy = g.cy;
              if (g.plan.barreFret && g.plan.barreFret > 0) {
                barreFret = g.plan.barreFret;
                if (g.cy < barreMinCy) barreMinCy = g.cy;
                if (g.cy > barreMaxCy) barreMaxCy = g.cy;
              }
            }

            // Chord vertical connector stem
            ctx.strokeStyle = isLight
              ? 'rgba(180, 125, 18, 0.36)'
              : 'rgba(252, 211, 77, 0.34)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(gx, minCy);
            ctx.lineTo(gx, maxCy);
            ctx.stroke();

            // Barre bracket spanning affected strings
            if (curSettings.showFretGuide && barreFret > 0 && barreMaxCy > barreMinCy) {
              ctx.strokeStyle = isLight
                ? 'rgba(217, 119, 6, 0.85)'
                : 'rgba(251, 191, 36, 0.90)';
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.moveTo(group[0].x0 - 3, barreMinCy - pillH * 0.42);
              ctx.lineTo(group[0].x0 - 5.5, barreMinCy - pillH * 0.42);
              ctx.lineTo(group[0].x0 - 5.5, barreMaxCy + pillH * 0.42);
              ctx.lineTo(group[0].x0 - 3, barreMaxCy + pillH * 0.42);
              ctx.stroke();

              const roman = ROMAN_FRETS[barreFret] ?? String(barreFret);
              const barreText = `C${roman}`;
              ctx.font = '700 8.5px ui-monospace, SFMono-Regular, Menlo, monospace';
              const barreW = ctx.measureText(barreText).width;
              let labelX = group[0].x0;
              // Shift right past any bar number when the barre lands near a barline (e.g. "25  CVII")
              for (let bIdx = 0; bIdx < barLabelBoxes.length; bIdx++) {
                const box = barLabelBoxes[bIdx];
                if (labelX + barreW + 2 > box.x0 && labelX < box.x1 + 2) {
                  labelX = box.x1 + 5;
                }
              }
              ctx.textAlign = 'left';
              ctx.textBaseline = 'middle';
              ctx.fillStyle = isLight ? '#92400e' : '#fde68a';
              ctx.fillText(barreText, labelX, topRailH * 0.5);
              barLabelBoxes.push({ x0: labelX - 2, x1: labelX + barreW + 4 });
            }
          }

          // Right-hand mark along bottom lane (p/i/m/a or strum arrow)
          if (curSettings.showRightHandMarks) {
            const strumItem = group.find(
              (g) =>
                g.plan.strumDirection ||
                g.plan.rightHandFinger === 'strum-down' ||
                g.plan.rightHandFinger === 'strum-up',
            );
            const rhText = strumItem
              ? formatRightHandShort(strumItem.plan.rightHandFinger, strumItem.plan.strumDirection)
              : group.length === 1
                ? formatRightHandShort(group[0].plan.rightHandFinger)
                : group
                    .slice()
                    .sort((a, b) => a.plan.stringIndex - b.plan.stringIndex)
                    .slice(0, 3)
                    .map((g) => formatRightHandShort(g.plan.rightHandFinger))
                    .join('');
            const isStrum = rhText === '↓' || rhText === '↑';
            ctx.font = isStrum
              ? '700 10.5px -apple-system, BlinkMacSystemFont, sans-serif'
              : '700 9px ui-monospace, SFMono-Regular, Menlo, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = isStrum
              ? isLight
                ? '#b45309'
                : '#fcd34d'
              : isLight
                ? 'rgba(51, 65, 85, 0.85)'
                : 'rgba(203, 213, 225, 0.88)';
            ctx.fillText(rhText, gx, height - bottomRailH * 0.5);
          }

          i = j;
        }

        // Draw fret pills with optional left-hand finger badge
        for (let i = 0; i < visible.length; i++) {
          const { plan, x0, x1, cy } = visible[i];
          const col = palette[plan.stringIndex];
          const endB = plan.startBeat + plan.durationBeats;
          const isActive =
            curBeat >= plan.startBeat - 0.02 && curBeat <= endB + 0.02;
          const isPast = endB < curBeat - 0.02;
          const showFingerInline =
            curSettings.showFingerMarkers && plan.finger > 0 && x1 - x0 >= 32;
          const minW = plan.fret >= 10 ? 18 : 15;
          const rawW = Math.max(minW, x1 - x0 - 2);
          const y0 = cy - pillH * 0.5;

          ctx.save();
          if (isPast) ctx.globalAlpha = 0.38;

          if (isActive) {
            // Crisp lightweight halo replacing expensive Canvas 2D shadowBlur Gaussian pass
            drawRoundedRectPath(ctx, x0 - 2.2, y0 - 2.2, rawW + 4.4, pillH + 4.4, pillH * 0.5 + 2);
            ctx.fillStyle = col.active;
            ctx.globalAlpha = isLight ? 0.22 : 0.28;
            ctx.fill();
            ctx.globalAlpha = 1;
          }

          drawRoundedRectPath(ctx, x0, y0, rawW, pillH, pillH * 0.45);
          ctx.fillStyle = isActive ? col.active : col.fill;
          ctx.fill();
          ctx.lineWidth = isActive ? 1.35 : 0.9;
          ctx.strokeStyle = col.border;
          ctx.stroke();

          if (!isActive && !isPast) {
            ctx.fillStyle = col.border;
            ctx.fillRect(x0 + 1.5, y0 + 2, 2.0, pillH - 4);
          }

          const fretLabel = String(plan.fret);
          const textLabel = showFingerInline ? `${fretLabel} (${plan.finger})` : fretLabel;
          ctx.font = '700 9.2px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = isActive ? '#0b0e16' : col.text;
          ctx.fillText(textLabel, x0 + (plan.fret >= 10 ? 4.5 : 5.5), cy + 0.4);

          ctx.restore();
        }
        ctx.restore();

        // Luminous playhead line & chevron (cached gradient)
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

        ctx.fillStyle = isLight ? '#d97706' : '#fcd34d';
        ctx.beginPath();
        ctx.moveTo(playheadX - 4.5, 4);
        ctx.lineTo(playheadX + 4.5, 4);
        ctx.lineTo(playheadX, 11);
        ctx.closePath();
        ctx.fill();

        // Left TAB String Gutter (1e top -> 6E bottom)
        ctx.fillStyle = isLight
          ? 'rgba(248, 245, 238, 0.94)'
          : 'rgba(11, 14, 22, 0.92)';
        ctx.fillRect(0, 0, gutterW, height);
        ctx.strokeStyle = isLight
          ? 'rgba(15, 23, 42, 0.12)'
          : 'rgba(255, 255, 255, 0.10)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(gutterW - 0.5, 0);
        ctx.lineTo(gutterW - 0.5, height);
        ctx.stroke();

        ctx.font = '700 8.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isLight ? 'rgba(100, 116, 139, 0.85)' : 'rgba(148, 163, 184, 0.8)';
        ctx.fillText('TAB', gutterW * 0.5, topRailH * 0.5);

        ctx.font = '700 9.2px ui-monospace, SFMono-Regular, Menlo, monospace';
        for (let r = 0; r < 6; r++) {
          const strIdx = TAB_STRING_ORDER[r];
          const cy = laneY(strIdx);
          const col = palette[strIdx];
          drawRoundedRectPath(ctx, 5, cy - 6.2, 30, 12.4, 4.5);
          ctx.fillStyle = col.fill;
          ctx.fill();
          ctx.strokeStyle = col.border;
          ctx.lineWidth = 0.85;
          ctx.stroke();
          ctx.fillStyle = col.text;
          ctx.fillText(TAB_STRING_LABELS[strIdx], 20, cy + 0.4);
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
        // Natural left/right drag matching iOS SheetMusicView (drag left -> forward)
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
        className="guitar-sight-ribbon"
        role="region"
        aria-label={
          lang === 'en'
            ? 'Six-string guitar TAB sight-reading ribbon; drag horizontally or click to seek'
            : '六线吉他视奏引导带，可左右无极拖动或点击跳转播放'
        }
      >
        <canvas
          ref={canvasRef}
          className="guitar-sight-ribbon-canvas"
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

GuitarSightReadRibbon.displayName = 'GuitarSightReadRibbon';

export default GuitarSightReadRibbon;
