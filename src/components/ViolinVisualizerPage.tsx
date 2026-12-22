import React, {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArrowLeft,
  BookOpen,
  Layers,
  Moon,
  Music,
  RotateCcw,
  Settings,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  type DynamicMarking,
  type KeySignature,
  type PlaybackSnapshot,
  type VisualizerSettings,
} from '../types/piano';
import {
  type ManualViolinNote,
  type ViolinCameraPreset,
  type ViolinNotePlan,
  type ViolinSongDefinition,
  type ViolinStringIndex,
  type ViolinVisualizerSettings,
} from '../types/violin';
import { PlaybackEngine } from '../engine/playbackEngine';
import { violinAudio } from '../audio/violinAudio';
import { metronomeAudio } from '../audio/metronomeAudio';
import {
  midiToViolinCandidates,
  planViolinPerformance,
} from '../utils/violinFingering';
import {
  getViolinResetPatch,
  isViolinSettingsModified,
} from '../utils/violinSettings';
import {
  AppLanguage,
  getUiText,
  useAppPreferences,
} from '../i18n';
import { formatComposerForLang } from '../data/songMetaEnLoader';
import {
  dynamicToLabelZh,
  formatKeySignatureBilingual,
  formatTempoMarkingBilingual,
  getBeatsPerMeasure,
  midiToNoteName,
  MUSIC_TERM_LABELS,
} from '../utils/musicTheory';
import { ViolinStage3D } from './ViolinStage3D';
import { ViolinSheetMusicView } from './ViolinSheetMusicView';
import { ControlBar } from './ControlBar';
import { SongInfoDrawer } from './SongInfoDrawer';
import { FpsMonitorBadge } from './FpsMonitorBadge';

export interface ViolinVisualizerPageProps {
  song: ViolinSongDefinition;
  settings: ViolinVisualizerSettings;
  onBackHome: () => void;
  onUpdateSettings: (patch: Partial<ViolinVisualizerSettings>) => void;
}

const VIOLIN_KEYBOARD_MAP: Readonly<Record<string, number>> = {
  a: 55, // G3
  w: 56, // G#3
  s: 57, // A3
  e: 58, // A#3
  d: 59, // B3
  f: 60, // C4
  t: 61, // C#4
  g: 62, // D4
  y: 63, // D#4
  h: 64, // E4
  u: 65, // F4
  j: 66, // F#4
  k: 67, // G4
  o: 68, // G#4
  l: 69, // A4
  p: 70, // A#4
  ';': 71, // B4
};

const CAMERA_PRESET_KEYS: readonly ViolinCameraPreset[] = [
  'third-person',
  'first-person',
  'fingerboard',
  'bowing',
];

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

interface ViolinSightReadRibbonProps {
  song: ViolinSongDefinition;
  plans: ViolinNotePlan[];
  snapshotRef: React.MutableRefObject<PlaybackSnapshot>;
  wakeRef: React.MutableRefObject<(() => void) | null>;
  settings: ViolinVisualizerSettings;
  theme: 'dark' | 'light';
  lang: AppLanguage;
  onSeekBeat: (beat: number) => void;
}

const ViolinSightReadRibbon: React.FC<ViolinSightReadRibbonProps> = React.memo(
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
      let rafId = 0;
      let disposed = false;

      const draw = () => {
        if (disposed) return;
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        if (width <= 0 || height <= 0) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const pw = Math.round(width * dpr);
        const ph = Math.round(height * dpr);
        if (canvas.width !== pw || canvas.height !== ph) {
          canvas.width = pw;
          canvas.height = ph;
        }
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.setTransform(pw / width, 0, 0, ph / height, 0, 0);
        ctx.clearRect(0, 0, width, height);

        const isLight = themeRef.current === 'light';
        const palette = isLight ? RIBBON_COLORS_LIGHT : RIBBON_COLORS_DARK;
        const curSong = songRef.current;
        const curSettings = settingsRef.current;
        const curPlans = plansRef.current;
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

        // Collect visible notes & draw slur arcs first
        const visible: { plan: ViolinNotePlan; x0: number; x1: number; cy: number }[] = [];
        for (let i = 0; i < curPlans.length; i++) {
          const p = curPlans[i];
          const endB = p.startBeat + Math.max(0.12, p.durationBeats);
          if (endB < minBeat) continue;
          if (p.startBeat > maxBeat) break;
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
            ctx.shadowColor = col.active;
            ctx.shadowBlur = isLight ? 7 : 11;
          }

          drawRoundedRectPath(ctx, x0, y0, rawW, barH, barH * 0.46);
          ctx.fillStyle = isActive ? col.active : col.fill;
          ctx.fill();
          ctx.lineWidth = isActive ? 1.4 : 1;
          ctx.strokeStyle = col.border;
          ctx.stroke();
          ctx.shadowBlur = 0;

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

        // Luminous Playhead Line
        const playheadGlow = ctx.createLinearGradient(
          playheadX - 10,
          0,
          playheadX + 10,
          0,
        );
        playheadGlow.addColorStop(0, 'rgba(245, 200, 91, 0)');
        playheadGlow.addColorStop(0.5, isLight ? 'rgba(217, 119, 6, 0.24)' : 'rgba(245, 200, 91, 0.28)');
        playheadGlow.addColorStop(1, 'rgba(245, 200, 91, 0)');
        ctx.fillStyle = playheadGlow;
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

      const ro = new ResizeObserver(scheduleDraw);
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

    const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const { gutterW, playheadX, pxPerBeat } = layoutRef.current;
      if (x < gutterW || pxPerBeat <= 0) return;
      const deltaBeats = (x - playheadX) / pxPerBeat;
      const nextBeat = Math.max(
        0,
        Math.min(song.totalBeats, snapshotRef.current.currentBeat + deltaBeats),
      );
      onSeekBeat(nextBeat);
    };

    return (
      <div
        className="violin-sight-ribbon"
        role="region"
        aria-label={
          lang === 'en'
            ? 'Four-string violin sight-reading guide; click to seek'
            : '四弦小提琴视奏引导带，点击可跳转播放'
        }
      >
        <canvas
          ref={canvasRef}
          className="violin-sight-ribbon-canvas"
          onClick={handleClick}
        />
      </div>
    );
  },
);

ViolinSightReadRibbon.displayName = 'ViolinSightReadRibbon';

function toEngineSettings(v: ViolinVisualizerSettings): VisualizerSettings {
  return {
    ...DEFAULT_SETTINGS,
    mode: v.mode === 'sheet' ? 'sheet' : 'waterfall',
    tempoScale: v.tempoScale,
    handMode: 'both',
    showDynamics: v.showDynamics,
    metronomeEnabled: v.metronomeEnabled,
    solfegeSystem: v.solfegeSystem,
    volume: v.volume,
  };
}

function createInitialSnapshot(
  song: ViolinSongDefinition,
  settings: ViolinVisualizerSettings,
): PlaybackSnapshot {
  const effectiveBpm = Math.round(song.bpm * settings.tempoScale);
  return {
    isPlaying: false,
    currentBeat: 0,
    totalBeats: song.totalBeats,
    currentTimeSec: 0,
    totalTimeSec: (song.totalBeats / Math.max(1, effectiveBpm)) * 60,
    currentMeasure: (song.pickupBeats ?? 0) > 0 ? 0 : 1,
    currentBeatInMeasure: 0,
    activeNotes: [],
    upcomingNotes: [],
    pedalActive: false,
    currentDynamic: song.dynamics[0]?.marking ?? 'mf',
    effectiveBpm,
  };
}

function formatMeasureBeat(
  measure: number,
  beatInMeasure: number,
  beatUnitFactor: number,
  lang: AppLanguage,
): string {
  const displayBeatNum = Math.floor(beatInMeasure * beatUnitFactor) + 1;
  if (lang === 'en') {
    return measure === 0
      ? `Pickup · Beat ${displayBeatNum}`
      : `Bar ${measure} · Beat ${displayBeatNum}`;
  }
  const measureDisplay = measure === 0 ? '弱起' : `第 ${measure} 小节`;
  return `${measureDisplay} · ${displayBeatNum} 拍`;
}

function formatViolinPitchForKey(midi: number, keySig: KeySignature): string {
  let preferFlats = keySig.sharps < 0;
  if (preferFlats && keySig.mode === 'minor') {
    const tonicPc = (((keySig.sharps * 7 + 9) % 12) + 12) % 12;
    const relPc = (((midi % 12) - tonicPc) % 12 + 12) % 12;
    // Spell raised leading tone (7th) and raised 4th with sharps in minor keys (e.g. C#, G# in D minor)
    if (relPc === 11 || relPc === 6) {
      preferFlats = false;
    }
  }
  return midiToNoteName(midi, preferFlats);
}

interface DiscreteUiState {
  isPlaying: boolean;
  effectiveBpm: number;
  totalBeats: number;
  totalTimeSec: number;
}

interface ActiveNoteHudInfo {
  notesText: string;
  stringText: string;
  fingerText: string;
  position: number;
  bowDirection: 'down' | 'up';
  articulation: string;
  chordCount: number;
}

export const ViolinVisualizerPage: React.FC<ViolinVisualizerPageProps> = ({
  song,
  settings,
  onBackHome,
  onUpdateSettings,
}) => {
  const { lang, toggleLang, theme, toggleTheme } = useAppPreferences();
  const t = getUiText(lang);
  const vt = t.violin;
  const isEn = lang === 'en';
  const langRef = useRef<AppLanguage>(lang);
  langRef.current = lang;

  const engineRef = useRef<PlaybackEngine | null>(null);
  const settingsRef = useRef<ViolinVisualizerSettings>(settings);
  settingsRef.current = settings;

  const plans = useMemo<ViolinNotePlan[]>(
    () =>
      song.violinPlans && song.violinPlans.length > 0
        ? song.violinPlans
        : planViolinPerformance(song.notes, {
            tempoBpm: song.bpm,
            category: song.violinCategory,
          }),
    [song],
  );

  const planByNoteId = useMemo(() => {
    const map = new Map<string, ViolinNotePlan>();
    for (let i = 0; i < plans.length; i++) {
      map.set(plans[i].noteId, plans[i]);
    }
    return map;
  }, [plans]);
  const planByNoteIdRef = useRef(planByNoteId);
  planByNoteIdRef.current = planByNoteId;

  const initialSnapshot = useMemo(
    () => createInitialSnapshot(song, settings),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [song],
  );
  const snapshotRef = useRef<PlaybackSnapshot>(initialSnapshot);
  const sceneWakeRef = useRef<(() => void) | null>(null);
  const ribbonWakeRef = useRef<(() => void) | null>(null);

  const [uiState, setUiState] = useState<DiscreteUiState>(() => ({
    isPlaying: false,
    effectiveBpm: initialSnapshot.effectiveBpm,
    totalBeats: initialSnapshot.totalBeats,
    totalTimeSec: initialSnapshot.totalTimeSec,
  }));
  const [sheetSnapshot, setSheetSnapshot] =
    useState<PlaybackSnapshot>(initialSnapshot);
  const [activeHud, setActiveHud] = useState<ActiveNoteHudInfo | null>(null);
  const lastHudKeyRef = useRef<string>('');

  const [manualActiveNotes, setManualActiveNotes] = useState<
    ManualViolinNote[]
  >([]);
  const heldKeysRef = useRef<Map<string, ManualViolinNote>>(new Map());

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [cameraAdjusted, setCameraAdjusted] = useState(false);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);
  const [mountStage, setMountStage] = useState(false);
  const pendingPlayRef = useRef(false);
  const autoPlayTimerRef = useRef<number | null>(null);
  const autoPlayCancelledRef = useRef(false);

  const clearAutoPlayTimer = useCallback(() => {
    if (autoPlayTimerRef.current !== null) {
      window.clearTimeout(autoPlayTimerRef.current);
      autoPlayTimerRef.current = null;
    }
  }, []);

  // A-B Loop state
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const loopARef = useRef<number | null>(null);
  const loopBRef = useRef<number | null>(null);
  loopARef.current = loopA;
  loopBRef.current = loopB;

  // Live DOM refs for zero-React-render 60fps HUD & ControlBar progress updates
  const progressUpdaterRef = useRef<
    ((beat: number, timeSec: number, totalBeats: number) => void) | null
  >(null);
  const measureBadgeRef = useRef<HTMLSpanElement | null>(null);
  const hudMeasureRef = useRef<HTMLSpanElement | null>(null);
  const dynamicBadgeRef = useRef<HTMLSpanElement | null>(null);

  const beatUnitFactor = useMemo(
    () => song.timeSignature.denominator / 4,
    [song.timeSignature.denominator],
  );
  const beatUnitFactorRef = useRef(beatUnitFactor);
  beatUnitFactorRef.current = beatUnitFactor;

  const keySigRef = useRef<KeySignature>(song.keySignature);
  keySigRef.current = song.keySignature;

  // Defer 3D stage mount by 1 animation frame so HUD paints immediately
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMountStage(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  // Sync volume & reverb mix to violinAudio
  useEffect(() => {
    violinAudio.setMasterVolume(settings.volume);
  }, [settings.volume]);

  useEffect(() => {
    violinAudio.setReverbMix(settings.reverbMix);
  }, [settings.reverbMix]);

  const syncDomFromSnapshot = useCallback(
    (snap: PlaybackSnapshot) => {
      progressUpdaterRef.current?.(
        snap.currentBeat,
        snap.currentTimeSec,
        snap.totalBeats,
      );
      const measureText = formatMeasureBeat(
        snap.currentMeasure,
        snap.currentBeatInMeasure,
        beatUnitFactorRef.current,
        langRef.current,
      );
      if (measureBadgeRef.current) {
        measureBadgeRef.current.textContent = measureText;
      }
      if (hudMeasureRef.current) {
        hudMeasureRef.current.textContent = measureText;
      }
      if (dynamicBadgeRef.current) {
        const dyn: DynamicMarking = snap.currentDynamic;
        dynamicBadgeRef.current.textContent =
          langRef.current === 'en' ? dyn : dynamicToLabelZh(dyn);
        dynamicBadgeRef.current.className = `hud-badge hud-badge-dynamic dyn-${dyn}`;
      }

      // Update live active-note HUD pill only when active note set changes
      if (snap.activeNotes.length === 0) {
        if (lastHudKeyRef.current !== '') {
          lastHudKeyRef.current = '';
          setActiveHud(null);
        }
      } else {
        const key = snap.activeNotes.map((n) => n.id).join(',');
        if (key !== lastHudKeyRef.current) {
          lastHudKeyRef.current = key;
          const sortedNotes = snap.activeNotes
            .slice()
            .sort((a, b) => a.midi - b.midi);
          const activePlans = sortedNotes
            .map((n) => planByNoteIdRef.current.get(n.id))
            .filter((p): p is ViolinNotePlan => Boolean(p));
          const primaryPlan = activePlans[activePlans.length - 1];
          const names = sortedNotes
            .slice(0, 4)
            .map((n) => formatViolinPitchForKey(n.midi, keySigRef.current))
            .join(' + ');
          const uniqueStrings = Array.from(
            new Set(activePlans.map((p) => p.stringName)),
          );
          const chordCount = Math.max(
            sortedNotes.length,
            primaryPlan?.chordSize ?? 1,
          );
          if (primaryPlan) {
            const isChord = activePlans.length >= 2;
            const stringText = isChord
              ? uniqueStrings.join('·')
              : `${primaryPlan.stringName} ${langRef.current === 'en' ? 'Str' : '弦'}`;
            const fingerText = isChord
              ? activePlans.map((p) => String(p.finger)).join('/')
              : primaryPlan.finger === 0
                ? langRef.current === 'en'
                  ? 'Open'
                  : '空弦'
                : `${primaryPlan.finger} ${langRef.current === 'en' ? 'Fing' : '指'}`;
            setActiveHud({
              notesText: names,
              stringText,
              fingerText,
              position: primaryPlan.position,
              bowDirection: primaryPlan.bowDirection,
              articulation: primaryPlan.articulation,
              chordCount,
            });
          } else {
            setActiveHud({
              notesText: names,
              stringText: langRef.current === 'en' ? 'A Str' : 'A 弦',
              fingerText: langRef.current === 'en' ? 'Open' : '空弦',
              position: 1,
              bowDirection: 'down',
              articulation: 'detache',
              chordCount: sortedNotes.length,
            });
          }
        }
      }
    },
    [],
  );

  // Create & wire PlaybackEngine for this song
  useEffect(() => {
    const engine = new PlaybackEngine();
    engineRef.current = engine;
    engine.setSettings(toEngineSettings(settingsRef.current));
    engine.setClockSource({
      getCurrentTime: () => violinAudio.getCurrentTime(),
      getOutputLatencySec: () => violinAudio.getOutputLatencySec(),
      isRunning: () => violinAudio.isRunning(),
    });
    engine.loadSong(song);

    // Reset A-B loop & auto-play state when switching songs
    clearAutoPlayTimer();
    autoPlayCancelledRef.current = false;
    setNeedsAudioUnlock(false);
    setLoopA(null);
    setLoopB(null);
    lastHudKeyRef.current = '';
    setActiveHud(null);

    // Warm violin samples & audio context during the 500 ms settle window
    void violinAudio.ensureReady();

    let lastSheetUpdateMs = 0;

    const unsubSnap = engine.subscribe((snap) => {
      snapshotRef.current = snap;
      sceneWakeRef.current?.();
      ribbonWakeRef.current?.();
      syncDomFromSnapshot(snap);

      // Enforce A-B loop during active playback
      const a = loopARef.current;
      const b = loopBRef.current;
      if (snap.isPlaying && a !== null && b !== null && b > a + 0.1) {
        if (snap.currentBeat >= b - 0.02) {
          engine.seekBeat(a);
          return;
        }
      }

      setUiState((prev) => {
        if (
          prev.isPlaying === snap.isPlaying &&
          prev.effectiveBpm === snap.effectiveBpm &&
          prev.totalBeats === snap.totalBeats &&
          Math.abs(prev.totalTimeSec - snap.totalTimeSec) < 0.05
        ) {
          return prev;
        }
        return {
          isPlaying: snap.isPlaying,
          effectiveBpm: snap.effectiveBpm,
          totalBeats: snap.totalBeats,
          totalTimeSec: snap.totalTimeSec,
        };
      });

      if (settingsRef.current.mode === 'sheet') {
        const now = performance.now();
        if (!snap.isPlaying || now - lastSheetUpdateMs >= 33) {
          lastSheetUpdateMs = now;
          setSheetSnapshot(snap);
        }
      }
    });

    const unsubNoteOn = engine.onNoteOn((note, when) => {
      const plan = planByNoteIdRef.current.get(note.id);
      const effectiveBpm = Math.max(
        1,
        song.bpm * (settingsRef.current.tempoScale || 1),
      );
      const durationSec = (note.durationBeats / effectiveBpm) * 60;
      const rollOffsetSec = Math.max(0, (plan?.chordRollOffsetMs ?? 0) / 1000);
      const scheduledWhen =
        when !== undefined
          ? when + rollOffsetSec
          : rollOffsetSec > 0
            ? violinAudio.getCurrentTime() + rollOffsetSec
            : undefined;
      violinAudio.noteOn(note.midi, note.velocity, scheduledWhen, {
        articulation: plan?.articulation,
        vibratoDepth: plan?.vibratoDepth,
        bowDirection: plan?.bowDirection,
        stringIndex: plan?.stringIndex,
        durationSec,
        chordSize: plan?.chordSize,
      });
    });

    const unsubNoteOff = engine.onNoteOff((note, when) => {
      violinAudio.noteOff(note.midi, when);
    });

    const unsubCancel = engine.onCancelScheduled(() => {
      violinAudio.cancelScheduled();
      metronomeAudio.stopAll();
    });

    const unsubMetro = engine.onMetronomeBeat((isAccent, _beatNum, when) => {
      if (!settingsRef.current.metronomeEnabled) return;
      metronomeAudio.playBeat(
        isAccent,
        Math.max(0.2, settingsRef.current.volume * 0.72),
        when,
      );
    });

    return () => {
      clearAutoPlayTimer();
      pendingPlayRef.current = false;
      unsubSnap();
      unsubNoteOn();
      unsubNoteOff();
      unsubCancel();
      unsubMetro();
      engine.dispose();
      engineRef.current = null;
      try {
        violinAudio.stopAll();
      } catch {
        // Ignore cleanup errors
      }
      try {
        metronomeAudio.stopAll();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [song, syncDomFromSnapshot, clearAutoPlayTimer]);

  // Propagate settings changes to PlaybackEngine
  useEffect(() => {
    engineRef.current?.setSettings(toEngineSettings(settings));
    if (settings.mode === 'sheet') {
      setSheetSnapshot(snapshotRef.current);
    }
  }, [settings]);

  // Re-sync localized labels when language toggles
  useEffect(() => {
    syncDomFromSnapshot(snapshotRef.current);
  }, [lang, syncDomFromSnapshot]);

  // Safari / iOS foreground recovery
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        const eng = engineRef.current;
        if (eng && eng.getSnapshot().isPlaying) {
          eng.pause();
        }
        try {
          violinAudio.stopAll();
        } catch {
          // ignore
        }
      } else {
        void violinAudio.ensureReady().then(() => {
          engineRef.current?.resetClockTracker();
        });
      }
    };

    const handlePageShow = () => {
      void violinAudio.ensureReady().then(() => {
        engineRef.current?.resetClockTracker();
      });
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pageshow', handlePageShow);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, []);

  const ensureAudioAndPlay = useCallback(
    async (opts?: { isAutoPlay?: boolean }) => {
      const engine = engineRef.current;
      if (!engine) return;
      pendingPlayRef.current = true;
      try {
        await violinAudio.ensureReady();
        await violinAudio.awaitSamplesReady(700);
        const sharedCtx = violinAudio.getAudioContext?.();
        const sharedLimiter = violinAudio.getMasterLimiterInput?.();
        if (sharedCtx) {
          metronomeAudio.ensureStarted(sharedCtx, sharedLimiter ?? null);
        } else {
          metronomeAudio.ensureStarted();
        }
      } catch {
        // ignore
      }
      if (!pendingPlayRef.current || engineRef.current !== engine) return;
      pendingPlayRef.current = false;
      if (!violinAudio.isRunning()) {
        setNeedsAudioUnlock(true);
        if (opts?.isAutoPlay) {
          // Respect browser autoplay policy on cold direct URL loads:
          // never silently advance the playhead while audio is suspended.
          return;
        }
      } else {
        setNeedsAudioUnlock(false);
      }
      engine.resetClockTracker();
      const snap = engine.getSnapshot();
      if (snap.currentBeat >= snap.totalBeats - 0.05) {
        engine.seekBeat(0);
      }
      engine.play();
    },
    [],
  );

  // Auto-play 500 ms after stage mounts (matching PianoVis VisualizerPage)
  useEffect(() => {
    const engine = engineRef.current;
    if (!mountStage || !engine || autoPlayCancelledRef.current) return;
    clearAutoPlayTimer();
    autoPlayTimerRef.current = window.setTimeout(() => {
      autoPlayTimerRef.current = null;
      if (
        document.hidden ||
        autoPlayCancelledRef.current ||
        engineRef.current !== engine
      ) {
        return;
      }
      if (engine.getSnapshot().isPlaying) return;
      void ensureAudioAndPlay({ isAutoPlay: true });
    }, 500);
    return clearAutoPlayTimer;
  }, [mountStage, song, ensureAudioAndPlay, clearAutoPlayTimer]);

  const handleTogglePlay = useCallback(() => {
    clearAutoPlayTimer();
    autoPlayCancelledRef.current = true;
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.getSnapshot().isPlaying) {
      pendingPlayRef.current = false;
      engine.pause();
      violinAudio.stopAll();
      metronomeAudio.stopAll();
    } else {
      void ensureAudioAndPlay();
    }
  }, [clearAutoPlayTimer, ensureAudioAndPlay]);

  const handleRestart = useCallback(() => {
    clearAutoPlayTimer();
    autoPlayCancelledRef.current = true;
    const engine = engineRef.current;
    if (!engine) return;
    const wasPlaying = engine.getSnapshot().isPlaying;
    const targetBeat =
      loopARef.current !== null && loopBRef.current !== null
        ? loopARef.current
        : 0;
    engine.seekBeat(targetBeat);
    if (!wasPlaying) {
      void ensureAudioAndPlay();
    }
  }, [clearAutoPlayTimer, ensureAudioAndPlay]);

  const handleSeekBeat = useCallback(
    (beat: number) => {
      clearAutoPlayTimer();
      autoPlayCancelledRef.current = true;
      engineRef.current?.seekBeat(beat);
      if (settingsRef.current.mode === 'sheet') {
        setSheetSnapshot(snapshotRef.current);
      }
    },
    [clearAutoPlayTimer],
  );

  const handleResetCamera = useCallback(() => {
    setCameraResetNonce((n) => n + 1);
  }, []);

  const handleToggleLoop = useCallback(() => {
    const curBeat = snapshotRef.current.currentBeat;
    if (loopA === null) {
      setLoopA(curBeat);
      setLoopB(null);
    } else if (loopB === null) {
      if (curBeat > loopA + 0.25) {
        setLoopB(curBeat);
        engineRef.current?.seekBeat(loopA);
      } else {
        const nextB = Math.min(song.totalBeats, loopA + 8);
        setLoopB(nextB);
        engineRef.current?.seekBeat(loopA);
      }
    } else {
      setLoopA(null);
      setLoopB(null);
    }
  }, [loopA, loopB, song.totalBeats]);

  const handleBack = useCallback(() => {
    clearAutoPlayTimer();
    autoPlayCancelledRef.current = true;
    pendingPlayRef.current = false;
    engineRef.current?.pause();
    try {
      violinAudio.stopAll();
      metronomeAudio.stopAll();
    } catch {
      // ignore
    }
    onBackHome();
  }, [clearAutoPlayTimer, onBackHome]);

  // Interactive fingerboard play
  const handleUserNoteOn = useCallback(
    (midi: number, stringIndex: ViolinStringIndex, velocity: number) => {
      void violinAudio.ensureReady();
      violinAudio.noteOn(midi, velocity, undefined, {
        articulation: 'detache',
        stringIndex,
        vibratoDepth: 0.35,
        durationSec: 1.5,
      });
      setManualActiveNotes((prev) => {
        if (prev.some((n) => n.midi === midi && n.stringIndex === stringIndex)) {
          return prev;
        }
        return [...prev, { midi, stringIndex }];
      });
    },
    [],
  );

  const handleUserNoteOff = useCallback((midi: number) => {
    violinAudio.noteOff(midi);
    setManualActiveNotes((prev) => prev.filter((n) => n.midi !== midi));
  }, []);

  // Keyboard shortcuts (Space, R, Arrows, 1–4 cameras, A–; free play, Esc)
  useEffect(() => {
    const isInputFocused = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target.isContentEditable
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isInputFocused(e.target)) return;

      if (e.key === 'Escape') {
        if (drawerOpen) setDrawerOpen(false);
        if (infoOpen) setInfoOpen(false);
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
        return;
      }

      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleRestart();
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const step = e.shiftKey ? 4 : 2;
        const delta = e.key === 'ArrowRight' ? step : -step;
        const nextBeat = Math.max(
          0,
          Math.min(song.totalBeats, snapshotRef.current.currentBeat + delta),
        );
        handleSeekBeat(nextBeat);
        return;
      }

      if (e.key >= '1' && e.key <= '4') {
        const preset = CAMERA_PRESET_KEYS[Number(e.key) - 1];
        if (preset) {
          e.preventDefault();
          onUpdateSettings({ cameraPreset: preset });
          handleResetCamera();
        }
        return;
      }

      const lower = e.key.toLowerCase();
      const mappedMidi = VIOLIN_KEYBOARD_MAP[lower];
      if (mappedMidi !== undefined && !e.repeat && !heldKeysRef.current.has(lower)) {
        const candidates = midiToViolinCandidates(mappedMidi);
        const stringIndex: ViolinStringIndex =
          candidates.length > 0 ? candidates[0].stringIndex : 0;
        heldKeysRef.current.set(lower, { midi: mappedMidi, stringIndex });
        handleUserNoteOn(mappedMidi, stringIndex, 0.78);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const lower = e.key.toLowerCase();
      const held = heldKeysRef.current.get(lower);
      if (held) {
        heldKeysRef.current.delete(lower);
        handleUserNoteOff(held.midi);
      }
    };

    const handleBlur = () => {
      for (const held of heldKeysRef.current.values()) {
        violinAudio.noteOff(held.midi);
      }
      heldKeysRef.current.clear();
      setManualActiveNotes([]);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [
    drawerOpen,
    infoOpen,
    song.totalBeats,
    handleTogglePlay,
    handleRestart,
    handleSeekBeat,
    handleResetCamera,
    onUpdateSettings,
    handleUserNoteOn,
    handleUserNoteOff,
  ]);

  const handleToggleInfo = useCallback(() => {
    startTransition(() => {
      setInfoOpen((v) => {
        const next = !v;
        if (next) setDrawerOpen(false);
        return next;
      });
    });
  }, []);

  const handleToggleDrawer = useCallback(() => {
    startTransition(() => {
      setDrawerOpen((v) => {
        const next = !v;
        if (next) setInfoOpen(false);
        return next;
      });
    });
  }, []);

  const handleCloseInfo = useCallback(() => {
    startTransition(() => setInfoOpen(false));
  }, []);

  const handleControlBarUpdateSettings = useCallback(
    (patch: Partial<VisualizerSettings>) => {
      const violinPatch: Partial<ViolinVisualizerSettings> = {};
      if (patch.tempoScale !== undefined) violinPatch.tempoScale = patch.tempoScale;
      if (patch.metronomeEnabled !== undefined) {
        violinPatch.metronomeEnabled = patch.metronomeEnabled;
      }
      if (patch.volume !== undefined) violinPatch.volume = patch.volume;
      if (Object.keys(violinPatch).length > 0) {
        onUpdateSettings(violinPatch);
      }
    },
    [onUpdateSettings],
  );

  const handleSelectCamera = useCallback(
    (value: string) => {
      onUpdateSettings({ cameraPreset: value as ViolinCameraPreset });
    },
    [onUpdateSettings],
  );

  const controlBarSettings = useMemo(
    () => toEngineSettings(settings),
    [settings],
  );

  const controlBarSnapshot = useMemo<PlaybackSnapshot>(
    () => ({
      ...initialSnapshot,
      isPlaying: uiState.isPlaying,
      effectiveBpm: uiState.effectiveBpm,
      totalBeats: uiState.totalBeats,
      totalTimeSec: uiState.totalTimeSec,
    }),
    [initialSnapshot, uiState],
  );

  const pitchRangeFormatter = useCallback(
    (midi: number) => formatViolinPitchForKey(midi, song.keySignature),
    [song.keySignature],
  );

  const chordCountBadge = useMemo(() => {
    let chordOnsets = 0;
    let lastBeat = -1;
    let countAtBeat = 0;
    for (let i = 0; i < plans.length; i++) {
      const b = plans[i].startBeat;
      if (Math.abs(b - lastBeat) < 0.025) {
        countAtBeat++;
        if (countAtBeat === 2) chordOnsets++;
      } else {
        lastBeat = b;
        countAtBeat = 1;
      }
    }
    if (chordOnsets <= 0) return undefined;
    return isEn ? `${chordOnsets} Chords` : `${chordOnsets} 处和弦`;
  }, [plans, isEn]);

  const displaySongTitle = isEn ? song.titleEn || song.titleZh : song.titleZh;
  const displayComposer = formatComposerForLang(song.composer, lang);
  const keyBadgeText = isEn
    ? song.keySignature.labelEn
    : song.keySignature.labelZh;
  const tempoMarkingBilingual = useMemo(
    () => formatTempoMarkingBilingual(song.tempoMarking),
    [song.tempoMarking],
  );
  const keySignatureBilingual = useMemo(
    () => formatKeySignatureBilingual(song.keySignature),
    [song.keySignature],
  );
  const initialMeasureText = formatMeasureBeat(
    initialSnapshot.currentMeasure,
    initialSnapshot.currentBeatInMeasure,
    beatUnitFactor,
    lang,
  );
  const initialDynamic = initialSnapshot.currentDynamic;
  const settingsModified = isViolinSettingsModified(settings);

  return (
    <div className="visualizer-page violin-visualizer-page">
      {/* Top Concert HUD Bar */}
      <header className="hud-bar">
        <div className="hud-left">
          <button
            type="button"
            className="btn-back"
            onClick={handleBack}
            title={vt.backToViolinLibrary}
          >
            <ArrowLeft size={16} />
            <span>{vt.backToViolinLibrary}</span>
          </button>

          <div className="hud-title-block">
            <span className="hud-song-title" title={displaySongTitle}>
              {displaySongTitle}
            </span>
            <span className="hud-song-composer" title={displayComposer}>
              {displayComposer}
            </span>
          </div>

          <button
            type="button"
            className={`btn-hud-info ${infoOpen ? 'active' : ''}`}
            onClick={handleToggleInfo}
            title={t.visualizer.songInfo}
            aria-label={t.visualizer.songInfo}
            aria-pressed={infoOpen}
          >
            <BookOpen size={15} />
            <span>{t.visualizer.songInfo}</span>
          </button>
        </div>

        <div
          className="hud-badges"
          aria-label={isEn ? 'Music theory status' : '乐曲乐理与演奏状态'}
        >
          <span
            className="hud-badge hud-badge-key"
            title={`${MUSIC_TERM_LABELS.keySignature} · ${keySignatureBilingual}`}
          >
            {isEn ? 'Key' : '调号'} <strong>{keyBadgeText}</strong>
          </span>
          <span
            className="hud-badge hud-badge-time"
            title={MUSIC_TERM_LABELS.timeSignature}
          >
            {isEn ? 'Time' : '拍号'}{' '}
            <strong>
              {song.timeSignature.numerator}/{song.timeSignature.denominator}
            </strong>
          </span>
          <span
            className="hud-badge hud-badge-tempo"
            title={`${MUSIC_TERM_LABELS.tempo} · ${tempoMarkingBilingual}`}
          >
            <strong>{uiState.effectiveBpm}</strong> BPM
            <span className="hud-tempo-marking">
              {' '}
              · {isEn ? song.tempoMarking : tempoMarkingBilingual}
            </span>
          </span>
          <span
            ref={measureBadgeRef}
            className="hud-badge hud-badge-measure"
            title={`${MUSIC_TERM_LABELS.measure} · ${MUSIC_TERM_LABELS.beat}`}
          >
            {initialMeasureText}
          </span>
          <span
            ref={dynamicBadgeRef}
            className={`hud-badge hud-badge-dynamic dyn-${initialDynamic}`}
            title={`${MUSIC_TERM_LABELS.dynamic} · ${dynamicToLabelZh(initialDynamic)}`}
          >
            {isEn ? initialDynamic : dynamicToLabelZh(initialDynamic)}
          </span>
        </div>

        <div className="hud-right">
          <div
            className="mode-toggle"
            role="tablist"
            aria-label={isEn ? 'View mode' : '可视化模式切换'}
          >
            <button
              type="button"
              role="tab"
              aria-selected={settings.mode === 'stage'}
              className={`mode-btn ${settings.mode === 'stage' ? 'active' : ''}`}
              onClick={() =>
                startTransition(() => onUpdateSettings({ mode: 'stage' }))
              }
            >
              <Layers size={14} />
              <span>{vt.modeStage}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={settings.mode === 'sheet'}
              className={`mode-btn ${settings.mode === 'sheet' ? 'active' : ''}`}
              onClick={() =>
                startTransition(() => onUpdateSettings({ mode: 'sheet' }))
              }
            >
              <Music size={14} />
              <span>{vt.modeSheet}</span>
            </button>
          </div>

          <FpsMonitorBadge />

          <button
            type="button"
            className="btn-icon hud-pref-btn"
            onClick={toggleLang}
            title={t.common.langToggleTitle}
            aria-label={t.common.langToggleTitle}
          >
            {t.common.langSwitchLabel}
          </button>

          <button
            type="button"
            className="btn-icon"
            onClick={toggleTheme}
            title={
              theme === 'dark' ? t.common.themeToLight : t.common.themeToDark
            }
            aria-label={
              theme === 'dark' ? t.common.themeToLight : t.common.themeToDark
            }
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          <button
            type="button"
            className={`btn-icon ${drawerOpen ? 'active' : ''}`}
            onClick={handleToggleDrawer}
            title={t.visualizer.settings}
            aria-label={t.visualizer.settings}
          >
            <Settings size={18} />
          </button>
        </div>
      </header>

      {/* Main Stage Workspace */}
      <main className="stage-workspace">
        {settings.mode === 'sheet' && (
          <section
            className="stage-sheet-pane"
            aria-label={isEn ? 'Violin sheet music' : '小提琴五线谱视图'}
          >
            <ViolinSheetMusicView
              song={song}
              plans={plans}
              snapshot={sheetSnapshot}
              settings={settings}
              theme={theme}
              language={lang}
              onSeekBeat={handleSeekBeat}
            />
          </section>
        )}

        <section
          className="stage-3d-pane"
          aria-label={isEn ? '3D Violin Stage' : '3D 小提琴舞台'}
        >
          {needsAudioUnlock && (
            <div className="stage-top-center-stack">
              <button
                type="button"
                className="audio-unlock-banner"
                onClick={() => void ensureAudioAndPlay()}
              >
                <Volume2 size={14} />
                <span>{t.visualizer.audioUnlockHint}</span>
              </button>
            </div>
          )}

          {/* Clean Live Violin HUD Pill */}
          <div className="stage-top-left-stack">
            {settings.mode === 'stage' && (
              <div
                className="violin-live-hud-pill"
                aria-live="polite"
                aria-label={isEn ? 'Live violin status' : '实时演奏状态'}
              >
                <span className="violin-hud-note">
                  {activeHud ? activeHud.notesText : '—'}
                </span>
                {activeHud && activeHud.chordCount >= 2 && (
                  <span className="violin-hud-chord-badge">
                    {activeHud.chordCount >= 4
                      ? vt.quadrupleStop
                      : activeHud.chordCount === 3
                        ? vt.tripleStop
                        : vt.doubleStop}
                  </span>
                )}
                <span className="violin-hud-sep" aria-hidden="true" />
                <span className="violin-hud-chip">
                  <strong>
                    {activeHud ? activeHud.stringText : 'G·D·A·E'}
                  </strong>
                </span>
                <span className="violin-hud-chip">
                  {activeHud ? activeHud.fingerText : '—'}
                </span>
                <span className="violin-hud-chip">
                  {activeHud ? vt.positionLabel(activeHud.position) : vt.positionLabel(1)}
                </span>
                <span
                  className={`violin-hud-bow ${activeHud?.bowDirection === 'up' ? 'is-up' : 'is-down'}`}
                  title={
                    activeHud?.bowDirection === 'up' ? vt.upBow : vt.downBow
                  }
                >
                  {activeHud?.bowDirection === 'up' ? '∨' : '⊓'}
                  <span>
                    {activeHud?.bowDirection === 'up' ? vt.upBow : vt.downBow}
                  </span>
                </span>
                <span className="violin-hud-sep" aria-hidden="true" />
                <span ref={hudMeasureRef} className="violin-hud-measure">
                  {initialMeasureText}
                </span>
              </div>
            )}

            {cameraAdjusted && (
              <button
                type="button"
                className="btn-reset-camera"
                onClick={handleResetCamera}
                aria-label={t.common.resetView}
              >
                <RotateCcw size={12} />
                <span>{t.common.resetView}</span>
              </button>
            )}
          </div>

          {/* Subtle Top-Right POV Quick Toggle (3rd Person / 1st Person) */}
          {settings.mode === 'stage' && (
            <div
              className="violin-pov-switcher"
              role="group"
              aria-label={isEn ? 'Camera perspective' : '观演与演奏视角切换'}
            >
              <button
                type="button"
                className={`violin-pov-btn ${settings.cameraPreset === 'third-person' ? 'active' : ''}`}
                aria-pressed={settings.cameraPreset === 'third-person'}
                onClick={() => {
                  onUpdateSettings({ cameraPreset: 'third-person' });
                  handleResetCamera();
                }}
              >
                {isEn ? '3rd Person' : '第三视角'}
              </button>
              <button
                type="button"
                className={`violin-pov-btn ${settings.cameraPreset === 'first-person' ? 'active' : ''}`}
                aria-pressed={settings.cameraPreset === 'first-person'}
                onClick={() => {
                  onUpdateSettings({ cameraPreset: 'first-person' });
                  handleResetCamera();
                }}
              >
                {isEn ? '1st Person' : '第一视角'}
              </button>
            </div>
          )}

          {mountStage && (
            <ViolinStage3D
              snapshot={initialSnapshot}
              snapshotRef={snapshotRef}
              wakeRef={sceneWakeRef}
              song={song}
              plans={plans}
              settings={settings}
              manualActiveNotes={manualActiveNotes}
              theme={theme}
              cameraResetNonce={cameraResetNonce}
              onCameraAdjusted={setCameraAdjusted}
              onUserNoteOn={handleUserNoteOn}
              onUserNoteOff={handleUserNoteOff}
            />
          )}

          {settings.mode === 'stage' && settings.showNoteHighway && (
            <ViolinSightReadRibbon
              song={song}
              plans={plans}
              snapshotRef={snapshotRef}
              wakeRef={ribbonWakeRef}
              settings={settings}
              theme={theme}
              lang={lang}
              onSeekBeat={handleSeekBeat}
            />
          )}
        </section>
      </main>

      {/* Shared Bottom Transport Control Bar */}
      <ControlBar
        song={song}
        snapshot={controlBarSnapshot}
        snapshotRef={snapshotRef}
        progressUpdaterRef={progressUpdaterRef}
        settings={controlBarSettings}
        instrument="violin"
        customCameraOptions={vt.cameraChoices}
        activeCameraValue={settings.cameraPreset}
        onSelectCamera={handleSelectCamera}
        loopA={loopA}
        loopB={loopB}
        onToggleLoop={handleToggleLoop}
        loopTitle={
          loopA === null
            ? vt.loopSetA
            : loopB === null
              ? vt.loopSetB
              : vt.loopClear
        }
        loopAriaLabel={vt.loopLabel}
        onTogglePlay={handleTogglePlay}
        onRestart={handleRestart}
        onSeekBeat={handleSeekBeat}
        onResetCamera={handleResetCamera}
        onUpdateSettings={handleControlBarUpdateSettings}
      />

      {/* Shared Slide-Over Song Info Drawer */}
      <SongInfoDrawer
        open={infoOpen}
        song={song}
        onClose={handleCloseInfo}
        pitchRangeFormatter={pitchRangeFormatter}
        extraBadge={chordCountBadge}
      />

      {/* Slide-Over Violin Settings Drawer */}
      <div
        className={`drawer-backdrop ${drawerOpen ? 'open' : ''}`}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />
      <aside
        className={`settings-drawer ${drawerOpen ? 'open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={vt.settingsTitle}
      >
        <div className="drawer-header">
          <h2 className="drawer-title">{vt.settingsTitle}</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {settingsModified && (
              <button
                type="button"
                className="drawer-reset-btn"
                onClick={() => onUpdateSettings(getViolinResetPatch())}
              >
                <RotateCcw size={12} />
                <span>{t.settingsDrawer.resetDefaultsBtn}</span>
              </button>
            )}
            <button
              type="button"
              className="btn-icon"
              onClick={() => setDrawerOpen(false)}
              aria-label={t.settingsDrawer.closeAria}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="drawer-body">
          {/* 3D Stage & Camera */}
          <section className="drawer-section">
            <div className="drawer-section-head">
              <h3 className="drawer-section-title">
                {t.settingsDrawer.sectionStage}
              </h3>
            </div>
            <div className="drawer-card">
              <div className="drawer-control-block">
                <div className="drawer-control-head">
                  <span className="toggle-label">
                    {t.settingsDrawer.cameraLabel}
                  </span>
                  {cameraAdjusted && (
                    <button
                      type="button"
                      className="drawer-inline-btn"
                      onClick={handleResetCamera}
                    >
                      <RotateCcw size={11} />
                      <span>{t.settingsDrawer.cameraResetBtn}</span>
                    </button>
                  )}
                </div>
                <div className="drawer-segmented">
                  {vt.cameraChoices.map((cam) => (
                    <button
                      key={cam.value}
                      type="button"
                      className={`drawer-seg-btn ${settings.cameraPreset === cam.value ? 'active' : ''}`}
                      onClick={() => {
                        onUpdateSettings({ cameraPreset: cam.value });
                        handleResetCamera();
                      }}
                    >
                      {cam.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                className="toggle-row"
                role="switch"
                aria-checked={settings.showBow}
                onClick={() => onUpdateSettings({ showBow: !settings.showBow })}
              >
                <span className="toggle-info">
                  <span className="toggle-label">{vt.showBow}</span>
                  <span className="toggle-desc">{vt.showBowDesc}</span>
                </span>
                <span
                  className={`switch ${settings.showBow ? 'on' : ''}`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                className="toggle-row"
                role="switch"
                aria-checked={settings.showFingerMarkers}
                onClick={() =>
                  onUpdateSettings({
                    showFingerMarkers: !settings.showFingerMarkers,
                  })
                }
              >
                <span className="toggle-info">
                  <span className="toggle-label">{vt.showFingerMarkers}</span>
                  <span className="toggle-desc">
                    {vt.showFingerMarkersDesc}
                  </span>
                </span>
                <span
                  className={`switch ${settings.showFingerMarkers ? 'on' : ''}`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                className="toggle-row"
                role="switch"
                aria-checked={settings.showNoteHighway}
                onClick={() =>
                  onUpdateSettings({
                    showNoteHighway: !settings.showNoteHighway,
                  })
                }
              >
                <span className="toggle-info">
                  <span className="toggle-label">{vt.showNoteHighway}</span>
                  <span className="toggle-desc">{vt.showNoteHighwayDesc}</span>
                </span>
                <span
                  className={`switch ${settings.showNoteHighway ? 'on' : ''}`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                className="toggle-row"
                role="switch"
                aria-checked={settings.showStringLabels}
                onClick={() =>
                  onUpdateSettings({
                    showStringLabels: !settings.showStringLabels,
                  })
                }
              >
                <span className="toggle-info">
                  <span className="toggle-label">{vt.showStringLabels}</span>
                  <span className="toggle-desc">{vt.showStringLabelsDesc}</span>
                </span>
                <span
                  className={`switch ${settings.showStringLabels ? 'on' : ''}`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                className="toggle-row"
                role="switch"
                aria-checked={settings.showPositionGuide}
                onClick={() =>
                  onUpdateSettings({
                    showPositionGuide: !settings.showPositionGuide,
                  })
                }
              >
                <span className="toggle-info">
                  <span className="toggle-label">{vt.showPositionGuide}</span>
                  <span className="toggle-desc">
                    {vt.showPositionGuideDesc}
                  </span>
                </span>
                <span
                  className={`switch ${settings.showPositionGuide ? 'on' : ''}`}
                  aria-hidden="true"
                />
              </button>

              <div className="drawer-slider-row">
                <div className="drawer-slider-head">
                  <span className="toggle-label">{vt.highwaySpeed}</span>
                  <span className="drawer-slider-val">
                    {settings.highwaySpeed.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  className="pv-slider"
                  min={0.5}
                  max={2.0}
                  step={0.05}
                  value={settings.highwaySpeed}
                  onChange={(e) =>
                    onUpdateSettings({ highwaySpeed: Number(e.target.value) })
                  }
                />
              </div>
            </div>
          </section>

          {/* Notation & Expression */}
          <section className="drawer-section">
            <div className="drawer-section-head">
              <h3 className="drawer-section-title">
                {t.settingsDrawer.sectionNotation}
              </h3>
            </div>
            <div className="drawer-card">
              <button
                type="button"
                className="toggle-row"
                role="switch"
                aria-checked={settings.showBowingMarks}
                onClick={() =>
                  onUpdateSettings({
                    showBowingMarks: !settings.showBowingMarks,
                  })
                }
              >
                <span className="toggle-info">
                  <span className="toggle-label">{vt.showBowingMarks}</span>
                  <span className="toggle-desc">{vt.showBowingMarksDesc}</span>
                </span>
                <span
                  className={`switch ${settings.showBowingMarks ? 'on' : ''}`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                className="toggle-row"
                role="switch"
                aria-checked={settings.showDynamics}
                onClick={() =>
                  onUpdateSettings({ showDynamics: !settings.showDynamics })
                }
              >
                <span className="toggle-info">
                  <span className="toggle-label">{vt.showDynamics}</span>
                  <span className="toggle-desc">{vt.showDynamicsDesc}</span>
                </span>
                <span
                  className={`switch ${settings.showDynamics ? 'on' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </section>

          {/* Audio */}
          <section className="drawer-section">
            <div className="drawer-section-head">
              <h3 className="drawer-section-title">
                {t.settingsDrawer.sectionAudio}
              </h3>
            </div>
            <div className="drawer-card">
              <div className="drawer-slider-row">
                <div className="drawer-slider-head">
                  <span className="toggle-label">
                    {t.settingsDrawer.masterVolumeLabel}
                  </span>
                  <span className="drawer-slider-val">
                    {Math.round(settings.volume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  className="pv-slider"
                  min={0}
                  max={1}
                  step={0.01}
                  value={settings.volume}
                  onChange={(e) =>
                    onUpdateSettings({ volume: Number(e.target.value) })
                  }
                />
              </div>

              <div className="drawer-slider-row">
                <div className="drawer-slider-head">
                  <span className="toggle-label">{vt.reverbMix}</span>
                  <span className="drawer-slider-val">
                    {Math.round(settings.reverbMix * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  className="pv-slider"
                  min={0}
                  max={1}
                  step={0.02}
                  value={settings.reverbMix}
                  onChange={(e) =>
                    onUpdateSettings({ reverbMix: Number(e.target.value) })
                  }
                />
              </div>

              <button
                type="button"
                className="toggle-row"
                role="switch"
                aria-checked={settings.metronomeEnabled}
                onClick={() =>
                  onUpdateSettings({
                    metronomeEnabled: !settings.metronomeEnabled,
                  })
                }
              >
                <span className="toggle-info">
                  <span className="toggle-label">
                    {t.settingsDrawer.metronomeLabel}
                  </span>
                  <span className="toggle-desc">
                    {t.settingsDrawer.metronomeDesc}
                  </span>
                </span>
                <span
                  className={`switch ${settings.metronomeEnabled ? 'on' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
};

export default ViolinVisualizerPage;
