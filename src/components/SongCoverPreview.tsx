import { memo, useEffect, useRef } from 'react';
import type { AppLanguage } from '../i18n';
import type { SongCatalogEntry } from '../types/piano';
import { formatTime, getBeatsPerMeasure, isBlackKey } from '../utils/musicTheory';
import {
  loadSongPreviewPack,
  type PreviewChord,
  type SongPreviewExcerpt,
  type SongPreviewNote,
} from '../utils/songPreviewPack';

interface CoverProps {
  entry: SongCatalogEntry;
  lang: AppLanguage;
}

function drawCaption(
  ctx: CanvasRenderingContext2D, width: number, height: number,
  chords: PreviewChord[], time: string,
) {
  const y = height - 10;
  ctx.fillStyle = 'rgba(4, 9, 20, 0.55)';
  ctx.fillRect(0, height - 20, width, 20);
  ctx.fillStyle = 'rgba(194, 212, 243, 0.13)';
  ctx.fillRect(0, height - 20, width, 0.7);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.font = '10.5px Consolas, "Microsoft YaHei", monospace';
  ctx.fillStyle = '#c8d6ed';
  ctx.fillText(time, width - 9, y + 0.5);
  const end = width - 18 - ctx.measureText(time).width;
  if (!chords.length || end <= 20) return;

  // Keep whole symbols, including inversions. Narrow cards thin the sequence evenly.
  ctx.font = '600 11px "Segoe UI", sans-serif';
  const available = end - 17;
  const all = chords.map(c => ({ ...c, width: ctx.measureText(c.text).width }));
  let labels = all;
  const labelWidth = () => labels.reduce((sum, c) => sum + c.width + 10, -10);
  for (let count = labels.length - 1; count >= 0; count--) {
    if (labelWidth() <= available) break;
    labels = Array.from(Array(count).keys(), i =>
      all[Math.round(i * (all.length - 1) / Math.max(1, count - 1))]);
  }
  if (!labels.length) return;
  ctx.fillStyle = 'rgba(194, 212, 243, 0.22)';
  ctx.fillRect(end, y - 5, 1, 10);
  ctx.textAlign = 'left';
  let next = 10;
  let remaining = labelWidth();
  for (const [i, label] of labels.entries()) {
    const target = 10 + available * (0.55 * label.x + 0.45 * (i + 0.5) / labels.length);
    const x = Math.max(next, Math.min(target - label.width / 2, end - 7 - remaining));
    if (i > 0) {
      ctx.fillStyle = 'rgba(254, 222, 144, 0.48)';
      ctx.fillRect((next - 10 + x) / 2 - 0.8, y - 0.6, 1.6, 1.6);
    }
    ctx.fillStyle = '#ffe6a7';
    ctx.fillText(label.text, x, y + 0.5);
    remaining -= label.width + 10;
    next = x + label.width + 10;
  }
}

function drawBackdrop(ctx: CanvasRenderingContext2D, width: number, height: number, accent: string) {
  const midnight = ctx.createLinearGradient(0, 0, 0, height);
  midnight.addColorStop(0, '#080e20');
  midnight.addColorStop(0.53, '#142138');
  midnight.addColorStop(1, '#080f20');
  ctx.fillStyle = midnight;
  ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(width * 0.46, 15, 0, width * 0.46, 15, width * 0.57);
  glow.addColorStop(0, accent);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.globalAlpha = 0.2;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;
}

interface Plot {
  top: number;
  bottom: number;
  left: number;
  span: number;
  pitchY: (midi: number) => number;
}

function drawNotes(
  ctx: CanvasRenderingContext2D, plot: Plot, notes: SongPreviewNote[], duration: number,
) {
  const { top, bottom, left, span, pitchY } = plot;
  const curve = new Path2D();
  const area = new Path2D();
  const layers = Array.from({ length: 12 }, () => new Path2D());
  let lastX = 0, lastY = 0, release = -Infinity;
  for (const n of notes) {
    const x = left + span * n.x;
    const y = pitchY(n.midi);
    const layer = layers[(n.isLead ? 8 : n.hand * 4) + n.velTier];
    const r = n.isLead ? 1.4 : 1;
    const w = Math.max(r * 2 + 0.8, Math.min(1 - n.x, n.w) * span);
    layer.moveTo(x + r, y);
    layer.lineTo(x + w - r, y);
    if (!n.isLead) continue;

    const cx = x + w * 0.32;
    if ((n.x - release) * duration > 2.5) {
      if (lastX) area.lineTo(lastX, bottom + 2);
      area.moveTo(cx, bottom + 2);
      area.lineTo(cx, y);
      curve.moveTo(cx, y);
    } else {
      const mid = (lastX + cx) / 2;
      curve.bezierCurveTo(mid, lastY, mid, y, cx, y);
      area.bezierCurveTo(mid, lastY, mid, y, cx, y);
    }
    lastX = cx;
    lastY = y;
    release = n.x + n.w;
  }
  ctx.lineCap = 'round';
  if (lastX) {
    area.lineTo(lastX, bottom + 2);
    const wash = ctx.createLinearGradient(0, top, 0, bottom);
    wash.addColorStop(0, 'rgba(255, 205, 75, 0.24)');
    wash.addColorStop(1, 'rgba(255, 199, 74, 0)');
    ctx.fillStyle = wash;
    ctx.fill(area);
    ctx.strokeStyle = 'rgba(255, 201, 73, 0.14)';
    ctx.lineWidth = 4;
    ctx.stroke(curve);
    ctx.strokeStyle = 'rgba(255, 232, 145, 0.83)';
    ctx.lineWidth = 1;
    ctx.stroke(curve);
  }

  const colors = [['#0ea5e9', '#7dd3fc'], ['#d97706', '#fbbf24'], ['#fcd34d', '#fef08a']];
  colors.forEach(([from, to], voice) => {
    const tint = ctx.createLinearGradient(0, bottom, 0, top);
    tint.addColorStop(0, from);
    tint.addColorStop(1, to);
    ctx.strokeStyle = tint;
    ctx.lineWidth = voice === 2 ? 2.8 : 2;
    for (let tier = 0; tier < 4; tier++) {
      ctx.globalAlpha = (voice === 2 ? 0.85 : 0.56) + tier * (voice === 2 ? 0.05 : 0.1);
      ctx.stroke(layers[voice * 4 + tier]);
    }
  });
  ctx.globalAlpha = 1;
}

function drawCover(
  ctx: CanvasRenderingContext2D, width: number, height: number,
  entry: SongCatalogEntry, lang: AppLanguage, preview?: SongPreviewExcerpt,
) {
  const top = 34, bottom = height - (preview ? 24 : 6);
  const left = 9, span = width - left - 6;
  const notes: SongPreviewNote[] = preview?.notes ?? entry.previewNotes.map(n => ({
    x: n.s, w: n.d, midi: n.m, hand: n.h, isLead: false, velTier: 2,
  }));
  const pitches = preview ? [] : notes.map(n => n.midi);
  const low = preview?.minMidi ?? Math.min(60, ...pitches) - 2;
  const high = preview?.maxMidi ?? Math.max(72, ...pitches) + 2;
  const step = (bottom - top) / (high - low);
  const pitchY = (midi: number) => top + (high - Math.max(low, Math.min(high, midi))) * step;
  drawBackdrop(ctx, width, height, entry.accentColor);

  // Pitch ruler and concert-C octave lines, aligned with the note centers.
  for (let m = low; m <= high; m++) {
    const y = pitchY(m);
    ctx.fillStyle = isBlackKey(m) ? '#182137' : '#a9b8cc';
    ctx.fillRect(0, y - step / 2, 4, step);
    if (m % 12 === 0) {
      ctx.fillStyle = 'rgba(206, 228, 255, 0.125)';
      ctx.fillRect(4, y, width - 4, 0.7);
    }
  }
  const bar = preview?.beatsPerMeasure ?? getBeatsPerMeasure(entry.timeSignature);
  const pickup = preview?.pickupBeats ?? entry.pickupBeats ?? 0;
  const start = preview?.startBeat ?? 0;
  const end = preview?.endBeat ?? entry.totalBeats;
  const first = Math.max(0, Math.ceil((start - pickup) / bar - 1e-5));
  for (let i = first; pickup + i * bar < end; i++) {
    const x = left + span * (pickup + i * bar - start) / (end - start);
    ctx.fillStyle = i % 4 === 0 ? 'rgba(217, 231, 255, 0.18)' : 'rgba(217, 231, 255, 0.08)';
    ctx.fillRect(x, top - 3, 0.8, bottom - top + 6);
  }

  const duration = preview ? preview.endSec - preview.startSec : 0;
  drawNotes(ctx, { top, bottom, left, span, pitchY }, notes, duration);
  if (preview) {
    const time = (sec: number) => formatTime(sec).replace(/^0/, '');
    const whole = preview.startSec === 0 && preview.endSec === preview.totalSec;
    const tag = whole ? (lang === 'en' ? 'Full' : '全曲')
      : `${time(preview.startSec)}–${time(preview.endSec)}`;
    drawCaption(ctx, width, height, preview.chords, tag);
  }
}

export const SongCoverPreview = memo(function SongCoverPreview({ entry, lang }: CoverProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let visible = false, disposed = false, frame = 0;
    let preview: SongPreviewExcerpt | undefined;
    let drawn: SongPreviewExcerpt | undefined;
    let pixelWidth = 0, pixelHeight = 0;

    function schedule() {
      if (!visible || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!visible || !canvas) return;
        const ratio = Math.min(window.devicePixelRatio || 1, 3);
        const width = canvas.clientWidth, height = canvas.clientHeight;
        const w = Math.round(width * ratio), h = Math.round(height * ratio);
        if (!w || !h || (w === pixelWidth && h === pixelHeight && preview === drawn)) return;
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;
        canvas.width = pixelWidth = w;
        canvas.height = pixelHeight = h;
        ctx.setTransform(w / width, 0, 0, h / height, 0, 0);
        drawCover(ctx, width, height, entry, lang, preview);
        drawn = preview;
      });
    }

    const resize = new ResizeObserver(schedule);
    const observer = new IntersectionObserver(([item]) => {
      visible = item.isIntersecting;
      if (visible) schedule();
    }, { root: canvas.closest('.home-page'), rootMargin: '360px 0px' });
    observer.observe(canvas);
    resize.observe(canvas);
    loadSongPreviewPack().then(pack => {
      if (disposed) return;
      preview = pack.get(entry.id);
      schedule();
    });
    return () => {
      disposed = true;
      observer.disconnect();
      resize.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [entry, lang]);

  return <canvas ref={ref} aria-hidden="true" />;
});
