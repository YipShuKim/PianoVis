import React, { useEffect, useRef } from 'react';
import type { PlaybackSnapshot } from '../types/piano';
import type {
  DrumNotePlan,
  DrumPieceId,
  DrumSongDefinition,
  DrumVisualizerSettings,
} from '../types/drums';
import type { AppLanguage } from '../i18n';
import { getBeatsPerMeasure } from '../utils/musicTheory';

type RibbonLaneIndex = 0 | 1 | 2 | 3;

const LANE_ORDER: readonly RibbonLaneIndex[] = [0, 1, 2, 3];

const LANE_LABELS: Readonly<Record<RibbonLaneIndex, string>> = {
  0: 'HH/CYM',
  1: 'SD/TOM',
  2: 'BD',
  3: 'HH-P',
};

const PIECE_TO_LANE: Readonly<Record<DrumPieceId, RibbonLaneIndex>> = {
  'hihat-closed': 0,
  'hihat-open': 0,
  'crash-left': 0,
  'crash-right': 0,
  ride: 0,
  'ride-bell': 0,
  snare: 1,
  rimshot: 1,
  'tom-high': 1,
  'tom-mid': 1,
  'tom-floor': 1,
  kick: 2,
  'hihat-pedal': 3,
};

const PIECE_SHORT: Readonly<Record<DrumPieceId, string>> = {
  'hihat-closed': 'CH',
  'hihat-open': 'OH',
  'crash-left': 'C1',
  'crash-right': 'C2',
  ride: 'RD',
  'ride-bell': 'RB',
  snare: 'SD',
  rimshot: 'RS',
  'tom-high': 'HT',
  'tom-mid': 'MT',
  'tom-floor': 'FT',
  kick: 'BD',
  'hihat-pedal': 'HP',
};

interface LanePalette {
  fill: string;
  active: string;
  border: string;
  text: string;
  glow: string;
}

const LANE_COLORS_DARK: Readonly<Record<RibbonLaneIndex, LanePalette>> = {
  0: {
    fill: 'rgba(251, 191, 36, 0.28)',
    active: '#fbbf24',
    border: '#fde68a',
    text: '#fef3c7',
    glow: 'rgba(251, 191, 36, 0.75)',
  },
  1: {
    fill: 'rgba(56, 189, 248, 0.28)',
    active: '#38bdf8',
    border: '#7dd3fc',
    text: '#e0f2fe',
    glow: 'rgba(56, 189, 248, 0.75)',
  },
  2: {
    fill: 'rgba(249, 115, 22, 0.30)',
    active: '#fb923c',
    border: '#fdba74',
    text: '#ffedd5',
    glow: 'rgba(251, 146, 60, 0.78)',
  },
  3: {
    fill: 'rgba(45, 212, 191, 0.28)',
    active: '#2dd4bf',
    border: '#5eead4',
    text: '#ccfbf1',
    glow: 'rgba(45, 212, 191, 0.75)',
  },
};

const LANE_COLORS_LIGHT: Readonly<Record<RibbonLaneIndex, LanePalette>> = {
  0: {
    fill: 'rgba(217, 119, 6, 0.18)',
    active: '#d97706',
    border: '#b45309',
    text: '#78350f',
    glow: 'rgba(217, 119, 6, 0.45)',
  },
  1: {
    fill: 'rgba(2, 132, 199, 0.18)',
    active: '#0284c7',
    border: '#0369a1',
    text: '#0c4a6e',
    glow: 'rgba(2, 132, 199, 0.42)',
  },
  2: {
    fill: 'rgba(234, 88, 12, 0.20)',
    active: '#ea580c',
    border: '#c2410c',
    text: '#7c2d12',
    glow: 'rgba(234, 88, 12, 0.46)',
  },
  3: {
    fill: 'rgba(13, 148, 136, 0.18)',
    active: '#0d9488',
    border: '#0f766e',
    text: '#134e4a',
    glow: 'rgba(13, 148, 136, 0.42)',
  },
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

function getLimbBadge(plan: DrumNotePlan): string {
  if (plan.limb === 'RF') return 'RF';
  if (plan.limb === 'LF') return 'LF';
  return plan.limb;
}

export interface DrumSightReadRibbonProps {
  song: DrumSongDefinition;
  plans: DrumNotePlan[];
  snapshotRef: React.MutableRefObject<PlaybackSnapshot>;
  wakeRef: React.MutableRefObject<(() => void) | null>;
  settings: DrumVisualizerSettings;
  theme: 'dark' | 'light';
  lang: AppLanguage;
  onSeekBeat: (beat: number) => void;
}

export const DrumSightReadRibbon: React.FC<DrumSightReadRibbonProps> = React.memo(
  ({ song, plans, snapshotRef, wakeRef, settings, theme, lang, onSeekBeat }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const layoutRef = useRef<{
      gutterW: number;
      playheadX: number;
      pxPerBeat: number;
    }>({ gutterW: 54, playheadX: 170, pxPerBeat: 120 });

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
      let cachedGradX = -1;
      let cachedGradLight = false;
      let cachedPlayheadGrad: CanvasGradient | null = null;
      const labelWidthCache = new Map<string, number>();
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
        const palette = isLight ? LANE_COLORS_LIGHT : LANE_COLORS_DARK;
        const curSong = songRef.current;
        const curSettings = settingsRef.current;
        const curPlans = plansRef.current;
        const snap = snapshotRef.current;
        const curBeat = snap.currentBeat;

        const gutterW = 56;
        const innerW = Math.max(80, width - gutterW);
        const playheadX = gutterW + Math.round(innerW * 0.16);
        const speed = Math.max(0.5, Math.min(2.0, curSettings.highwaySpeed || 1));
        const lookaheadBeats = 5.4 / speed;
        const pxPerBeat = Math.max(24, (width - playheadX - 8) / lookaheadBeats);
        const pastBeats = (playheadX - gutterW + 12) / pxPerBeat;
        layoutRef.current = { gutterW, playheadX, pxPerBeat };

        const topRailH = 18;
        const bottomPad = 4;
        const lanesTop = topRailH + 2;
        const lanesH = Math.max(48, height - lanesTop - bottomPad);
        const laneH = lanesH / 4;
        const laneY = (lane: RibbonLaneIndex) => lanesTop + (lane + 0.5) * laneH;

        // Measure & beat grid lines
        const beatsPerBar = Math.max(0.5, getBeatsPerMeasure(curSong.timeSignature));
        const pickup = curSong.pickupBeats ?? 0;
        const minBeat = curBeat - pastBeats;
        const maxBeat = curBeat + lookaheadBeats + 0.5;
        const firstBarIdx = Math.max(0, Math.floor((minBeat - pickup) / beatsPerBar));

        ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        for (let barIdx = firstBarIdx; ; barIdx++) {
          const barBeat = pickup + barIdx * beatsPerBar;
          if (barBeat > maxBeat) break;
          if (barBeat < -0.01 || barBeat > curSong.totalBeats + 0.01) continue;

          // Subtle sub-beat ticks
          const stepCount = Math.max(1, Math.round(beatsPerBar));
          for (let sub = 1; sub < stepCount; sub++) {
            const subBeat = barBeat + sub;
            if (subBeat > maxBeat || subBeat > curSong.totalBeats) break;
            const sx = playheadX + (subBeat - curBeat) * pxPerBeat;
            if (sx < gutterW + 2 || sx > width - 2) continue;
            ctx.strokeStyle = isLight
              ? 'rgba(15, 23, 42, 0.055)'
              : 'rgba(226, 232, 240, 0.055)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(sx, lanesTop);
            ctx.lineTo(sx, height - bottomPad);
            ctx.stroke();
          }

          const bx = playheadX + (barBeat - curBeat) * pxPerBeat;
          if (bx < gutterW + 2 || bx > width - 2) continue;

          ctx.strokeStyle = isLight
            ? 'rgba(15, 23, 42, 0.16)'
            : 'rgba(226, 232, 240, 0.14)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(bx, topRailH - 2);
          ctx.lineTo(bx, height - bottomPad);
          ctx.stroke();

          ctx.fillStyle = isLight
            ? 'rgba(51, 65, 85, 0.72)'
            : 'rgba(148, 163, 184, 0.80)';
          ctx.fillText(String(barIdx + 1), bx + 4, topRailH * 0.5);
        }

        // 4 horizontal lane guide lines
        for (let r = 0; r < 4; r++) {
          const lane = LANE_ORDER[r];
          const cy = laneY(lane);
          ctx.strokeStyle = isLight
            ? 'rgba(15, 23, 42, 0.10)'
            : 'rgba(255, 255, 255, 0.09)';
          ctx.lineWidth = lane === 2 ? 1.4 : 0.9;
          ctx.beginPath();
          ctx.moveTo(gutterW, cy);
          ctx.lineTo(width, cy);
          ctx.stroke();
        }

        // Track active flash intensity per lane (O(log N) binary search)
        const laneFlash: number[] = [0, 0, 0, 0];
        const visible: { plan: DrumNotePlan; lane: RibbonLaneIndex; x: number; cy: number }[] = [];
        const searchStartBeat = minBeat - 0.18;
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
          const lane = PIECE_TO_LANE[p.piece] ?? 1;
          const x = playheadX + (p.startBeat - curBeat) * pxPerBeat;
          visible.push({ plan: p, lane, x, cy: laneY(lane) });

          const dist = Math.abs(p.startBeat - curBeat);
          if (dist < 0.14 && snap.isPlaying) {
            const pulse = 1 - dist / 0.14;
            if (pulse > laneFlash[lane]) laneFlash[lane] = pulse;
          } else if (dist < 0.05) {
            if (0.75 > laneFlash[lane]) laneFlash[lane] = 0.75;
          }
        }

        // Subtle flash strip on active lanes at playhead
        for (let r = 0; r < 4; r++) {
          const flash = laneFlash[r];
          if (flash <= 0.01) continue;
          const cy = laneY(r as RibbonLaneIndex);
          const col = palette[r as RibbonLaneIndex];
          const grad = ctx.createRadialGradient(
            playheadX,
            cy,
            2,
            playheadX,
            cy,
            Math.max(24, laneH * 1.45),
          );
          grad.addColorStop(0, col.glow);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.save();
          ctx.globalAlpha = flash * (isLight ? 0.34 : 0.42);
          ctx.fillStyle = grad;
          ctx.fillRect(
            playheadX - laneH * 1.5,
            cy - laneH * 0.55,
            laneH * 3.0,
            laneH * 1.1,
          );
          ctx.restore();
        }

        // Clip marker area to right of left gutter
        ctx.save();
        ctx.beginPath();
        ctx.rect(gutterW, 0, width - gutterW, height);
        ctx.clip();

        // Draw subtle vertical stem connectors for simultaneous multi-limb hits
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
            ctx.strokeStyle = isLight
              ? 'rgba(180, 125, 18, 0.28)'
              : 'rgba(252, 211, 77, 0.24)';
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.moveTo(visible[i].x, minCy);
            ctx.lineTo(visible[i].x, maxCy);
            ctx.stroke();
          }
          i = j;
        }

        // Render individual drum hit pills
        const pillH = Math.min(16.5, Math.max(12.5, laneH - 4.5));
        for (let i = 0; i < visible.length; i++) {
          const { plan, lane, x, cy } = visible[i];
          const col = palette[lane];
          const isGhost = Boolean(plan.isGhost || plan.articulation === 'ghost');
          const isAccent = Boolean(plan.isAccent || plan.articulation === 'accent');
          const dist = curBeat - plan.startBeat;
          const isHit = Math.abs(dist) <= 0.085;
          const isPast = dist > 0.085;

          const shortCode = PIECE_SHORT[plan.piece] ?? 'DR';
          const stickingText = curSettings.showSticking ? getLimbBadge(plan) : '';
          const label = stickingText
            ? lane >= 2
              ? stickingText
              : `${shortCode}·${stickingText}`
            : shortCode;

          ctx.save();
          if (isPast) ctx.globalAlpha = 0.34;
          else if (isGhost && curSettings.showDynamics) ctx.globalAlpha = 0.68;

          const labelFont = isGhost
            ? '600 8.2px ui-monospace, SFMono-Regular, Menlo, monospace'
            : '700 8.8px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.font = labelFont;
          const cacheKey = `${isGhost ? 'g' : 'n'}:${label}`;
          let measuredW = labelWidthCache.get(cacheKey);
          if (measuredW === undefined) {
            measuredW = ctx.measureText(label).width;
            labelWidthCache.set(cacheKey, measuredW);
          }
          const hScale = isAccent && curSettings.showDynamics ? 1.12 : isGhost && curSettings.showDynamics ? 0.88 : 1;
          const drawH = pillH * hScale;
          const drawW = Math.max(stickingText ? (lane >= 2 ? 22 : 31) : 21, measuredW + 9);
          const x0 = x - drawW * 0.5;
          const y0 = cy - drawH * 0.5;

          if (isHit) {
            // Crisp lightweight halo replacing expensive Canvas 2D shadowBlur Gaussian pass
            drawRoundedRectPath(ctx, x0 - 2.5, y0 - 2.5, drawW + 5, drawH + 5, drawH * 0.45 + 2);
            ctx.fillStyle = col.active;
            ctx.globalAlpha = isLight ? 0.24 : 0.30;
            ctx.fill();
            ctx.globalAlpha = 1;
          }

          drawRoundedRectPath(ctx, x0, y0, drawW, drawH, drawH * 0.42);
          ctx.fillStyle = isHit ? col.active : col.fill;
          ctx.fill();

          if (isGhost && curSettings.showDynamics) {
            ctx.setLineDash([2.5, 2]);
          }
          ctx.lineWidth = isHit ? 1.5 : isAccent ? 1.35 : 0.9;
          ctx.strokeStyle = col.border;
          ctx.stroke();
          ctx.setLineDash([]);

          // Accent chevron mark above marker
          if (isAccent && curSettings.showDynamics && !isPast) {
            ctx.strokeStyle = isLight ? '#b45309' : '#fde68a';
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.moveTo(x - 3.5, y0 - 4.2);
            ctx.lineTo(x + 3.5, y0 - 2.6);
            ctx.lineTo(x - 3.5, y0 - 1.0);
            ctx.stroke();
          }

          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = isHit ? '#0b0e16' : col.text;
          ctx.fillText(label, x, cy + 0.4);
          ctx.restore();
        }
        ctx.restore();

        // Luminous playhead line & chevron (cached gradient)
        if (!cachedPlayheadGrad || cachedGradX !== playheadX || cachedGradLight !== isLight) {
          cachedGradX = playheadX;
          cachedGradLight = isLight;
          const g = ctx.createLinearGradient(playheadX - 10, 0, playheadX + 10, 0);
          g.addColorStop(0, 'rgba(245, 158, 11, 0)');
          g.addColorStop(
            0.5,
            isLight ? 'rgba(217, 119, 6, 0.24)' : 'rgba(251, 191, 36, 0.28)',
          );
          g.addColorStop(1, 'rgba(245, 158, 11, 0)');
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

        // Left lane gutter (HH/CYM, SD/TOM, BD, HH-P)
        ctx.fillStyle = isLight
          ? 'rgba(248, 245, 238, 0.95)'
          : 'rgba(11, 14, 22, 0.93)';
        ctx.fillRect(0, 0, gutterW, height);
        ctx.strokeStyle = isLight
          ? 'rgba(15, 23, 42, 0.12)'
          : 'rgba(255, 255, 255, 0.10)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(gutterW - 0.5, 0);
        ctx.lineTo(gutterW - 0.5, height);
        ctx.stroke();

        ctx.font = '700 8.2px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isLight ? 'rgba(100, 116, 139, 0.85)' : 'rgba(148, 163, 184, 0.82)';
        ctx.fillText(lang === 'en' ? 'LIMBS' : '肢体', gutterW * 0.5, topRailH * 0.5);

        ctx.font = '700 8.4px ui-monospace, SFMono-Regular, Menlo, monospace';
        for (let r = 0; r < 4; r++) {
          const lane = LANE_ORDER[r];
          const cy = laneY(lane);
          const col = palette[lane];
          drawRoundedRectPath(ctx, 5, cy - 7.5, gutterW - 10, 15, 4.5);
          ctx.fillStyle = laneFlash[r] > 0.08 ? col.active : col.fill;
          ctx.fill();
          ctx.strokeStyle = col.border;
          ctx.lineWidth = laneFlash[r] > 0.08 ? 1.25 : 0.85;
          ctx.stroke();
          ctx.fillStyle = laneFlash[r] > 0.08 ? '#0b0e16' : col.text;
          ctx.fillText(LANE_LABELS[lane], gutterW * 0.5, cy + 0.4);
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
    }, [snapshotRef, wakeRef, lang]);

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
        className="guitar-sight-ribbon drum-sight-ribbon"
        style={{ height: 108 }}
        role="region"
        aria-label={
          lang === 'en'
            ? 'Four-lane drum limb sight-reading ribbon; drag horizontally or click to seek'
            : '四行架子鼓肢体视奏引导带，可左右无极拖动或点击跳转播放'
        }
      >
        <canvas
          ref={canvasRef}
          className="guitar-sight-ribbon-canvas drum-sight-ribbon-canvas"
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

DrumSightReadRibbon.displayName = 'DrumSightReadRibbon';

export default DrumSightReadRibbon;
