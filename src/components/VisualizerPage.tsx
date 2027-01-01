import React, { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Footprints,
  Layers,
  Moon,
  Music,
  RotateCcw,
  Settings,
  Sun,
  Volume2,
} from 'lucide-react';
import { AppLanguage, getUiText, useAppPreferences } from '../i18n';
import {
  getCachedLocalizedCatalog,
  resolveLocalizedSongComposer,
  resolveLocalizedSongTitle,
  useLocalizedCatalog,
} from '../data/localizedCatalogLoader';
import {
  DynamicMarking,
  PlaybackSnapshot,
  SongDefinition,
  VisualizerSettings,
} from '../types/piano';
import { PlaybackEngine, type PracticeLoop } from '../engine/playbackEngine';
import { pianoAudio } from '../audio/pianoAudio';
import { metronomeAudio } from '../audio/metronomeAudio';
import { solfegeVoiceAudio } from '../audio/solfegeVoiceAudio';
import { LeadMelodyNote } from '../utils/leadMelody';
import { webMediaSession } from '../utils/mediaSessionBridge';
import { createPlaybackProgressTracker } from '../utils/playHistory';
import { reportClientEvent } from '../utils/clientErrorLogger';
import { PianoStage3D } from './PianoStage3D';
import { SheetMusicView } from './SheetMusicView';
import { planDisplaySongForHands } from '../scene/TranslucentHands3D';
import { detectHandPositionShifts } from '../utils/handPositionShift';
import { ControlBar } from './ControlBar';
import {
  MidiPracticeDock,
  type MidiPracticeExternalActions,
} from '../midiPractice/MidiPracticeDock';
import { SettingsDrawer } from './SettingsDrawer';
import { useFavorites } from './FavoriteButton';
import { SongInfoDrawer } from './SongInfoDrawer';
import { PlaylistDrawer } from './PlaylistDrawer';

const LazySheetExportModal = React.lazy(() =>
  import('./SheetExportModal').then((m) => ({ default: m.SheetExportModal })),
);
import { LyricsSolfegeBar } from './LyricsSolfegeBar';
import { FpsMonitorBadge } from './FpsMonitorBadge';
import { LanguageSelector } from './LanguageSelector';
import type { VisualizerPlaylistControls } from '../utils/playlistQueue';
import {
  dynamicToLabel,
  formatKeySignature,
  formatKeySignatureShort,
  formatTempoMarking,
  getPedalLabel,
} from '../utils/musicTheory';

const GITHUB_REPO_URL = 'https://github.com/ypwhs/PianoVis';

const GitHubOctocatIcon: React.FC<{ size?: number }> = ({ size = 17 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M12 0.297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385 0.6 0.113 0.82-0.258 0.82-0.577 0-0.285-0.01-1.04-0.015-2.04-3.338 0.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-0.744 0.084-0.729 0.084-0.729 1.205 0.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495 0.998 0.108-0.776 0.417-1.305 0.76-1.605-2.665-0.3-5.466-1.332-5.466-5.93 0-1.31 0.465-2.38 1.235-3.22-0.135-0.303-0.54-1.523 0.105-3.176 0 0 1.005-0.322 3.3 1.23 0.96-0.267 1.98-0.399 3-0.405 1.02 0.006 2.04 0.138 3 0.405 2.28-1.552 3.285-1.23 3.285-1.23 0.645 1.653 0.24 2.873 0.12 3.176 0.765 0.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92 0.42 0.36 0.81 1.096 0.81 2.22 0 1.606-0.015 2.896-0.015 3.286 0 0.315 0.21 0.69 0.825 0.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
  </svg>
);

export interface VisualizerPageProps {
  song: SongDefinition;
  settings: VisualizerSettings;
  onBackHome: () => void;
  onUpdateSettings: (patch: Partial<VisualizerSettings>) => void;
  playlist?: VisualizerPlaylistControls;
}

const KEYBOARD_MIDI_MAP: Readonly<Record<string, number>> = {
  a: 60, // C4
  w: 61, // C#4
  s: 62, // D4
  e: 63, // D#4
  d: 64, // E4
  f: 65, // F4
  t: 66, // F#4
  g: 67, // G4
  y: 68, // G#4
  h: 69, // A4
  u: 70, // A#4
  j: 71, // B4
  k: 72, // C5
  o: 73, // C#5
  l: 74, // D5
  p: 75, // D#5
  ';': 76, // E5
};

function createInitialSnapshot(song: SongDefinition, settings: VisualizerSettings): PlaybackSnapshot {
  const effectiveBpm = song.bpm * settings.tempoScale;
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

interface DiscreteUiState {
  isPlaying: boolean;
  effectiveBpm: number;
  totalBeats: number;
  totalTimeSec: number;
}

function formatMeasureBeat(
  measure: number,
  beatInMeasure: number,
  beatUnitFactor: number,
  lang: AppLanguage,
): string {
  const displayBeatNum = Math.floor(beatInMeasure * beatUnitFactor) + 1;
  const vis = getUiText(lang).visualizer;
  return measure === 0
    ? vis.pickupBeat(displayBeatNum)
    : vis.measureBeat(measure, displayBeatNum);
}

function bindSharedAudio(ctx: AudioContext): void {
  const limiter = pianoAudio.getMasterLimiterInput();
  metronomeAudio.ensureStarted(ctx, limiter);
  solfegeVoiceAudio.ensureStarted(ctx, limiter);
}

export const VisualizerPage: React.FC<VisualizerPageProps> = ({
  song,
  settings,
  onBackHome,
  onUpdateSettings,
  playlist,
}) => {
  const { lang, theme, toggleTheme } = useAppPreferences();
  const t = getUiText(lang);
  const langRef = useRef<AppLanguage>(lang);
  langRef.current = lang;
  const engineRef = useRef<PlaybackEngine | null>(null);
  const [loop, setLoop] = useState<PracticeLoop>(null);
  const settingsRef = useRef<VisualizerSettings>(settings);
  settingsRef.current = settings;
  const playlistRef = useRef<VisualizerPlaylistControls | undefined>(playlist);
  const autoAdvanceTimerRef = useRef<number | null>(null);

  const heldKeysRef = useRef<Map<string, number>>(new Map());
  const autoPlayRef = useRef<{
    startup: Promise<void>;
    timer?: number;
  } | null>(null);
  const [manualActiveNotes, setManualActiveNotes] = useState<number[]>([]);
  const [manualPedal, setManualPedal] = useState(false);
  const manualPedalRef = useRef(false);
  const scorePedalRef = useRef<boolean>(false);
  const heldShiftCodesRef = useRef(new Set<string>());
  const pointerPedalRef = useRef(false);
  const midiPedalRef = useRef(false);
  const midiPracticeActiveRef = useRef(false);
  const midiPracticeActionsRef = useRef<MidiPracticeExternalActions | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [infoView, setInfoView] = useState<'info' | 'composer'>('info');
  const [exportOpen, setExportOpen] = useState(false);
  const { isFavorite, onToggleFavorite } = useFavorites('piano');
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [cameraAdjusted, setCameraAdjusted] = useState(false);
  const [leadMelody, setLeadMelody] = useState<readonly LeadMelodyNote[]>([]);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);
  const [mountStage, setMountStage] = useState(false);
  const stageMountedRef = useRef(false);
  const pendingPlayRef = useRef(false);
  const coldLoadRef = useRef(!pianoAudio.getAudioContext());
  const manualPlayStartRef = useRef<{ startedAt: number; songId: string } | null>(null);
  const playLagRafRef = useRef<number | null>(null);
  const hiddenAtRef = useRef<number>(0);
  const preserveTailOnLeaveRef = useRef(false);

  const cancelPlayLagMeasure = useCallback(() => {
    manualPlayStartRef.current = null;
    if (playLagRafRef.current !== null) {
      cancelAnimationFrame(playLagRafRef.current);
      playLagRafRef.current = null;
    }
  }, []);

  // All transport paths share this gate. Never run the score on a fallback
  // performance clock while WebKit is still deciding whether audio can start.
  const startPlaybackIfReady = useCallback((engine: PlaybackEngine) => {
    const ctx = pianoAudio.getAudioContext();
    if (engineRef.current !== engine || !ctx || !pianoAudio.isAudioRunning()) return;
    coldLoadRef.current = false;
    setNeedsAudioUnlock(false);
    if (!pendingPlayRef.current || !stageMountedRef.current) return;

    pendingPlayRef.current = false;
    bindSharedAudio(ctx);
    engine.resetClockTracker();
    const snap = engine.getSnapshot();
    if (snap.currentBeat >= snap.totalBeats - 0.05) engine.seekBeat(0);
    engine.play();

    const marker = manualPlayStartRef.current;
    if (marker) {
      manualPlayStartRef.current = null;
      if (playLagRafRef.current !== null) {
        cancelAnimationFrame(playLagRafRef.current);
      }
      playLagRafRef.current = requestAnimationFrame(() => {
        playLagRafRef.current = null;
        if (engineRef.current !== engine || !engine.getSnapshot().isPlaying) return;
        const elapsedMs = performance.now() - marker.startedAt;
        if (elapsedMs > 280) {
          const audioSnap = pianoAudio.getDiagSnapshot();
          reportClientEvent('play_start_lag', {
            songId: marker.songId,
            message: 'manual_play_lag',
            meta: {
              ms: Math.round(elapsedMs),
              audioState: audioSnap.state,
              rawLatencyMs: audioSnap.rawLatencyMs,
            },
          });
        }
      });
    }
  }, []);

  // Let the controls paint and sample loading start before the cold WebGL work.
  // A gesture still unlocks audio synchronously. Start the score only after the
  // stage's mount effect, so a slow graphics driver can't swallow the first beat.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMountStage(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!mountStage) return;
    stageMountedRef.current = true;
    const engine = engineRef.current;
    if (engine && pendingPlayRef.current) startPlaybackIfReady(engine);
    return () => { stageMountedRef.current = false; };
  }, [mountStage, startPlaybackIfReady]);

  const requestPlayback = useCallback((engine: PlaybackEngine, ready: Promise<unknown>) => {
    pendingPlayRef.current = true;
    if (pianoAudio.isAudioRunning()) {
      startPlaybackIfReady(engine);
    } else {
      void ready.then(() => startPlaybackIfReady(engine));
    }
  }, [startPlaybackIfReady]);

  const handleResetCamera = useCallback(() => {
    setCameraResetNonce((n) => n + 1);
  }, []);

  const initialSnapshot = useMemo(
    () => createInitialSnapshot(song, settings),
    // Rebuild initial fallback only when song changes; live frames flow via snapshotRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [song],
  );
  const sheetDisplaySong = useMemo(
    () => planDisplaySongForHands(song, settings.handMode),
    [song, settings.handMode],
  );
  const exportDisplaySong = useMemo(
    () => (exportOpen ? planDisplaySongForHands(song, 'both') : null),
    [exportOpen, song],
  );
  const hasHandShifts = useMemo(
    () => detectHandPositionShifts(sheetDisplaySong.notes, settings.handMode).totalCount > 0,
    [sheetDisplaySong, settings.handMode],
  );
  const snapshotRef = useRef<PlaybackSnapshot>(initialSnapshot);

  // Truly discrete UI state (updates only on play/pause, tempo, song length change).
  const [uiState, setUiState] = useState<DiscreteUiState>(() => ({
    isPlaying: initialSnapshot.isPlaying,
    effectiveBpm: Math.round(initialSnapshot.effectiveBpm),
    totalBeats: initialSnapshot.totalBeats,
    totalTimeSec: initialSnapshot.totalTimeSec,
  }));
  const lastUiStateRef = useRef<DiscreteUiState>(uiState);

  // Initial snapshot passed ONLY when sheet music view mounts or song changes;
  // live active notes, pedals, dynamics, and meter updates flow directly via sheetActiveUpdaterRef.
  const [sheetSnapshot, setSheetSnapshot] = useState<PlaybackSnapshot>(initialSnapshot);
  const sheetActiveUpdaterRef = useRef<((snapshot: PlaybackSnapshot) => void) | null>(null);

  // Imperative DOM/child updaters to keep steady 60–165fps playback at zero React renders.
  const progressUpdaterRef = useRef<
    ((beat: number, timeSec: number, totalBeats: number) => void) | null
  >(null);
  const pedalUpdaterRef = useRef<((active: boolean) => void) | null>(null);
  const leadBeatUpdaterRef = useRef<((beat: number, timeSec: number) => void) | null>(null);
  const sceneWakeRef = useRef<(() => void) | null>(null);
  const sheetWakeRef = useRef<(() => void) | null>(null);
  const measureBadgeRef = useRef<HTMLSpanElement | null>(null);
  const dynamicBadgeRef = useRef<HTMLSpanElement | null>(null);
  const pedalBadgeRef = useRef<HTMLSpanElement | null>(null);
  const velocityFillRef = useRef<HTMLDivElement | null>(null);
  const lastMeasureNumRef = useRef<number>(-1);
  const lastBeatNumRef = useRef<number>(-1);
  const lastMeasureLangRef = useRef<AppLanguage>(lang);
  const lastDynamicRef = useRef<DynamicMarking | null>(null);
  const lastDynamicLangRef = useRef<AppLanguage>(lang);
  const lastVelocityPctRef = useRef<number>(-1);
  const lastVelocityEmitTsRef = useRef<number>(0);
  const velocitySmoothedRef = useRef<number>(0);
  const velocityHoldUntilMsRef = useRef<number>(0);
  const velocityLastMsRef = useRef<number>(0);
  const velocityLastWrittenRef = useRef<number>(-1);

  const beatUnitFactor = song.timeSignature.denominator === 8 ? 2 : 1;
  const beatUnitFactorRef = useRef(beatUnitFactor);
  beatUnitFactorRef.current = beatUnitFactor;

  const syncEffectivePedal = useCallback((next?: PlaybackSnapshot) => {
    const effective = scorePedalRef.current || manualPedalRef.current;
    const pedalChanged = snapshotRef.current.pedalActive !== effective;
    const snapshot = next ?? snapshotRef.current;
    if (next || snapshot.pedalActive !== effective) {
      snapshotRef.current = snapshot.pedalActive === effective
        ? snapshot
        : { ...snapshot, pedalActive: effective };
      sceneWakeRef.current?.();
    }
    if (!next || pedalChanged) {
      pedalBadgeRef.current?.classList.toggle('active', effective);
      pedalUpdaterRef.current?.(effective);
    }
  }, []);

  useEffect(() => {
    syncEffectivePedal();
  }, [manualPedal, settings.showPedal, syncEffectivePedal]);

  const updateManualPedal = useCallback((nextShift: boolean, nextPointer: boolean) => {
    pointerPedalRef.current = nextPointer;
    const nextManual = nextShift || nextPointer || midiPedalRef.current;
    manualPedalRef.current = nextManual;
    pianoAudio.setManualPedal(nextManual);
    syncEffectivePedal();
    setManualPedal(nextManual);
  }, [syncEffectivePedal]);

  const handlePointerPedal = useCallback((pressed: boolean) => {
    updateManualPedal(heldShiftCodesRef.current.size > 0, pressed);
  }, [updateManualPedal]);

  const clearManualPedal = useCallback(() => {
    heldShiftCodesRef.current.clear();
    updateManualPedal(false, false);
  }, [updateManualPedal]);

  const clearAutoPlayTimer = useCallback(() => {
    window.clearTimeout(autoPlayRef.current?.timer);
    autoPlayRef.current = null;
  }, []);

  const clearAutoAdvanceTimer = useCallback(() => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }, []);

  const syncManualSet = useCallback((updater: (prev: number[]) => number[]) => {
    setManualActiveNotes((prev) => updater(prev));
  }, []);

  const syncDomFromSnapshot = useCallback((next: PlaybackSnapshot) => {
    progressUpdaterRef.current?.(
      next.currentBeat,
      next.currentTimeSec,
      next.totalBeats,
    );

    const curLang = langRef.current;
    const measureEl = measureBadgeRef.current;
    if (measureEl) {
      const displayBeatNum = Math.floor(next.currentBeatInMeasure * beatUnitFactorRef.current) + 1;
      if (
        next.currentMeasure !== lastMeasureNumRef.current ||
        displayBeatNum !== lastBeatNumRef.current ||
        curLang !== lastMeasureLangRef.current
      ) {
        lastMeasureNumRef.current = next.currentMeasure;
        lastBeatNumRef.current = displayBeatNum;
        lastMeasureLangRef.current = curLang;
        measureEl.textContent = formatMeasureBeat(
          next.currentMeasure,
          next.currentBeatInMeasure,
          beatUnitFactorRef.current,
          curLang,
        );
      }
    }

    const dynEl = dynamicBadgeRef.current;
    if (dynEl) {
      const dyn = next.currentDynamic;
      if (dyn !== lastDynamicRef.current || curLang !== lastDynamicLangRef.current) {
        lastDynamicRef.current = dyn;
        lastDynamicLangRef.current = curLang;
        dynEl.className = `hud-badge hud-badge-dynamic dyn-${dyn}`;
        const dynLabel = dynamicToLabel(dyn, curLang);
        dynEl.textContent = dynLabel;
        dynEl.title = dynLabel;
      }
    }

    const velEl = velocityFillRef.current;
    if (velEl) {
      if (!next.isPlaying) {
        velocitySmoothedRef.current = 0;
        velocityHoldUntilMsRef.current = 0;
        velocityLastMsRef.current = 0;
        if (velocityLastWrittenRef.current !== 0) {
          velocityLastWrittenRef.current = 0;
          lastVelocityPctRef.current = 0;
          velEl.style.transform = 'scaleX(0)';
        }
      } else {
        const now = performance.now();
        const dtSec =
          velocityLastMsRef.current > 0
            ? Math.min(0.1, Math.max(0.001, (now - velocityLastMsRef.current) / 1000))
            : 1 / 60;
        velocityLastMsRef.current = now;

        const notes = next.activeNotes;
        let peak = 0;
        for (let i = 0; i < notes.length; i++) {
          if (notes[i].velocity > peak) peak = notes[i].velocity;
        }
        peak = Math.min(1, Math.max(0, peak));

        let cur = velocitySmoothedRef.current;
        if (peak >= cur) {
          cur += (peak - cur) * (1 - Math.exp(-dtSec / 0.07));
          if (peak > 0.02) {
            velocityHoldUntilMsRef.current = now + 120;
          }
        } else if (now >= velocityHoldUntilMsRef.current) {
          cur += (peak - cur) * (1 - Math.exp(-dtSec / 0.36));
        }
        if (peak === 0 && cur < 0.004) {
          cur = 0;
        }
        velocitySmoothedRef.current = cur;

        if (
          (now - lastVelocityEmitTsRef.current >= 32 &&
            Math.abs(cur - velocityLastWrittenRef.current) >= 0.012) ||
          (cur === 0 && velocityLastWrittenRef.current !== 0)
        ) {
          velocityLastWrittenRef.current = cur;
          lastVelocityPctRef.current = Math.round(cur * 100);
          lastVelocityEmitTsRef.current = now;
          velEl.style.transform = `scaleX(${cur.toFixed(3)})`;
        }
      }
    }
  }, []);

  // Initialize PlaybackEngine and bind audio callbacks
  useEffect(() => {
    preserveTailOnLeaveRef.current = false;
    const engine = new PlaybackEngine();
    engineRef.current = engine;

    pianoAudio.setVolume(settingsRef.current.volume);
    solfegeVoiceAudio.setVolume(settingsRef.current.vocalSolfegeVolume);
    const startup = pianoAudio.ensureStarted();
    engine.setClockSource({
      getCurrentTime: () => pianoAudio.getClockTime(),
      getOutputLatencySec: () => pianoAudio.getOutputLatencySec(),
      isRunning: () => pianoAudio.getAudioContext()?.state === 'running',
    });
    engine.loadSong(song);
    setLoop(null);
    engine.setSettings(settingsRef.current);
    const loadedLeadMelody = engine.getLeadMelody();
    solfegeVoiceAudio.setSongOctaveShift(loadedLeadMelody, song.timeSignature);
    setLeadMelody(loadedLeadMelody);

    lastMeasureNumRef.current = -1;
    lastBeatNumRef.current = -1;
    lastDynamicRef.current = null;
    scorePedalRef.current = false;
    lastVelocityPctRef.current = -1;
    lastVelocityEmitTsRef.current = 0;
    velocitySmoothedRef.current = 0;
    velocityHoldUntilMsRef.current = 0;
    velocityLastMsRef.current = 0;
    velocityLastWrittenRef.current = -1;

    let lastMediaLang: AppLanguage | null = null;
    let cachedMediaTitle = '';
    let cachedMediaArtist = '';
    let lastMediaPlaying: boolean | null = null;
    let lastMediaCanStep: boolean | null = null;
    let lastMediaDuration = -1;
    let lastMediaTimeSec = -1;
    let lastMediaPushMs = -1;
    const playTracker = createPlaybackProgressTracker(
      song.id,
      (song.totalBeats / Math.max(1, song.bpm)) * 60,
    );
    const baseMediaHandlers = {
      onPlay: () => {
        clearAutoPlayTimer();
        clearAutoAdvanceTimer();
        const curEngine = engineRef.current;
        if (!curEngine) return;
        requestPlayback(curEngine, pianoAudio.recoverAfterBackground({ fromGesture: true }));
      },
      onPause: () => {
        clearAutoPlayTimer();
        clearAutoAdvanceTimer();
        pendingPlayRef.current = false;
        engineRef.current?.pause();
      },
      onSeekTo: (seconds: number) => {
        clearAutoPlayTimer();
        clearAutoAdvanceTimer();
        engineRef.current?.seekTimeSec(seconds);
      },
    };
    const mediaHandlersNoStep = { ...baseMediaHandlers };
    const mediaHandlersWithStep = {
      ...baseMediaHandlers,
      onPrev: () => playlistRef.current?.onPrev(),
      onNext: () => playlistRef.current?.onNext(),
    };

    const handleSnapshot = (next: PlaybackSnapshot) => {
      // A frozen WebKit clock can keep reporting running without a statechange.
      if (next.isPlaying && !pianoAudio.isAudioRunning()) {
        pendingPlayRef.current = true;
        engine.pause();
        return;
      }
      scorePedalRef.current = midiPracticeActiveRef.current ? false : next.pedalActive;
      syncEffectivePedal(next);
      playTracker.tick(next.isPlaying, next.currentTimeSec, next.totalTimeSec, performance.now() / 1000);

      // Fast imperative DOM updates (zero React re-renders)
      syncDomFromSnapshot(next);
      leadBeatUpdaterRef.current?.(next.currentBeat, next.currentTimeSec);
      sheetWakeRef.current?.();

      // Discrete HUD / ControlBar React state (guarded to avoid per-frame closure allocations)
      const roundedBpm = Math.round(next.effectiveBpm);
      const prevUi = lastUiStateRef.current;
      if (
        prevUi.isPlaying !== next.isPlaying ||
        prevUi.effectiveBpm !== roundedBpm ||
        prevUi.totalBeats !== next.totalBeats ||
        prevUi.totalTimeSec !== next.totalTimeSec
      ) {
        const nextUi: DiscreteUiState = {
          isPlaying: next.isPlaying,
          effectiveBpm: roundedBpm,
          totalBeats: next.totalBeats,
          totalTimeSec: next.totalTimeSec,
        };
        lastUiStateRef.current = nextUi;
        setUiState(nextUi);
      }

      // Imperatively highlight active SVG notes/pedals/dynamics in sheet mode (zero React re-renders)
      if (settingsRef.current.mode === 'sheet') {
        sheetActiveUpdaterRef.current?.(next);
      }

      const activeLang = langRef.current;
      const canStep = Boolean(playlistRef.current?.canStep);
      const nowMs = performance.now();
      const elapsedSec =
        lastMediaPushMs >= 0 ? Math.max(0, (nowMs - lastMediaPushMs) / 1000) : 0;
      const expectedTimeSec =
        lastMediaPlaying && next.isPlaying
          ? lastMediaTimeSec + elapsedSec
          : lastMediaTimeSec;
      const mediaJumped =
        lastMediaPushMs >= 0 &&
        (Math.abs(next.currentTimeSec - expectedTimeSec) > 1.2 ||
          next.currentTimeSec < lastMediaTimeSec - 0.1);
      const shouldPushMedia =
        lastMediaPushMs < 0 ||
        next.isPlaying !== lastMediaPlaying ||
        activeLang !== lastMediaLang ||
        canStep !== lastMediaCanStep ||
        Math.abs(next.totalTimeSec - lastMediaDuration) > 0.05 ||
        mediaJumped ||
        (next.isPlaying && nowMs - lastMediaPushMs >= 10000);
      if (shouldPushMedia) {
        const cachedLoc = getCachedLocalizedCatalog(activeLang, 'piano');
        lastMediaLang = activeLang;
        cachedMediaTitle = resolveLocalizedSongTitle(song, activeLang, cachedLoc);
        cachedMediaArtist = resolveLocalizedSongComposer(song.id, song.composer, activeLang, cachedLoc);
        lastMediaPlaying = next.isPlaying;
        lastMediaCanStep = canStep;
        lastMediaDuration = next.totalTimeSec;
        lastMediaTimeSec = next.currentTimeSec;
        lastMediaPushMs = nowMs;
        webMediaSession.update(
          {
            title: cachedMediaTitle,
            artist: cachedMediaArtist,
            album: 'PianoVis',
            isPlaying: next.isPlaying,
            currentTimeSec: next.currentTimeSec,
            totalTimeSec: next.totalTimeSec,
            canStep,
          },
          canStep ? mediaHandlersWithStep : mediaHandlersNoStep,
        );
      }
    };

    const unsubSnapshot = engine.subscribe(handleSnapshot);
    const unsubNoteOn = engine.onNoteOn((note, when) => {
      if (note.detuneCents) {
        pianoAudio.noteOn(note.midi, note.velocity, note.id, when, note.detuneCents);
      } else {
        pianoAudio.noteOn(note.midi, note.velocity, note.id, when);
      }
    });
    const unsubNoteOff = engine.onNoteOff((note, when) => {
      pianoAudio.noteOff(note.midi, note.id, when);
    });
    const unsubPedal = engine.onPedalChange((active, when) => {
      pianoAudio.setScorePedal(active, when);
    });
    const unsubMetro = engine.onMetronomeBeat((isAccent, _beatNumber, when) => {
      metronomeAudio.playBeat(isAccent, Math.min(1, settingsRef.current.volume * 0.72), when);
    });
    const unsubLeadOn = engine.onLeadNoteOn((lead, when) => {
      const mode = settingsRef.current.vocalSolfegeMode;
      if (mode === 'off') return;
      const effectiveBpm = Math.max(1, song.bpm * settingsRef.current.tempoScale);
      const durationSec = (Math.max(0.08, lead.durationBeats) / effectiveBpm) * 60;
      const sys = settingsRef.current.solfegeSystem;
      const syllable = sys === 'fixed' ? lead.syllableFixed : lead.syllableMovable;
      if (lead.detuneCents) {
        solfegeVoiceAudio.singNote(
          lead.midi,
          syllable,
          durationSec,
          lead.velocity,
          when,
          lead.id,
          lead.detuneCents,
        );
      } else {
        solfegeVoiceAudio.singNote(
          lead.midi,
          syllable,
          durationSec,
          lead.velocity,
          when,
          lead.id,
        );
      }
    });
    const unsubLeadOff = engine.onLeadNoteOff((lead, when) => {
      solfegeVoiceAudio.stopNote(lead.id, when);
    });
    const unsubCancel = engine.onCancelScheduled(() => {
      if (preserveTailOnLeaveRef.current) {
        pianoAudio.releaseAllWithTail();
      } else {
        pianoAudio.stopAll();
      }
      metronomeAudio.stopAll();
      solfegeVoiceAudio.stopAll();
    });
    const unsubEnded = engine.onEnded(() => {
      clearAutoAdvanceTimer();
      const p = playlistRef.current;
      if (!p) return;
      const shouldReplay = p.state.mode === 'single-loop' || !p.canStep;
      const delayMs = shouldReplay ? 650 : 800;
      autoAdvanceTimerRef.current = window.setTimeout(() => {
        autoAdvanceTimerRef.current = null;
        if (engineRef.current !== engine) return;
        const latest = playlistRef.current;
        if (!latest) return;
        if (latest.state.mode === 'single-loop' || !latest.canStep) {
          engine.seekBeat(0);
          requestPlayback(engine, pianoAudio.recoverAfterBackground({ fromGesture: false }));
        } else {
          latest.onSongEnded();
        }
      }, delayMs);
    });

    const initialSnap = engine.getSnapshot();
    scorePedalRef.current = initialSnap.pedalActive;
    syncEffectivePedal(initialSnap);
    setSheetSnapshot(initialSnap);
    syncDomFromSnapshot(initialSnap);
    sheetWakeRef.current?.();

    clearAutoPlayTimer();
    clearAutoAdvanceTimer();
    pendingPlayRef.current = false;
    setNeedsAudioUnlock(false);
    autoPlayRef.current = { startup };

    return () => {
      clearAutoPlayTimer();
      clearAutoAdvanceTimer();
      cancelPlayLagMeasure();
      pendingPlayRef.current = false;
      unsubSnapshot();
      unsubNoteOn();
      unsubNoteOff();
      unsubPedal();
      unsubMetro();
      unsubLeadOn();
      unsubLeadOff();
      unsubCancel();
      unsubEnded();
      engine.setClockSource(null);
      engine.dispose();
      engineRef.current = null;
      scorePedalRef.current = false;
      if (preserveTailOnLeaveRef.current) {
        pianoAudio.releaseAllWithTail();
      } else {
        pianoAudio.stopAll();
      }
      clearManualPedal();
      metronomeAudio.stopAll();
      solfegeVoiceAudio.stopAll();
      heldKeysRef.current.clear();
      setManualActiveNotes([]);
      playTracker.dispose(performance.now() / 1000);
      webMediaSession.clear();
    };
  }, [song, clearAutoPlayTimer, clearAutoAdvanceTimer, cancelPlayLagMeasure, requestPlayback, syncDomFromSnapshot, syncEffectivePedal, clearManualPedal]);

  // Give each song a quiet lead-in, even when graphics and samples are cached.
  // Explicit transport actions can still cancel the timer and play immediately.
  useEffect(() => {
    const engine = engineRef.current;
    const autoPlay = autoPlayRef.current;
    if (!mountStage || !engine || !autoPlay) return;
    autoPlay.timer = window.setTimeout(() => {
      clearAutoPlayTimer();
      if (engineRef.current !== engine) return;
      requestPlayback(engine, autoPlay.startup);
      // A pending home gesture may take longer than the initial render. Only
      // prompt for a blocked cold start, once the bounded attempt has settled.
      if (coldLoadRef.current) {
        void autoPlay.startup.then(() => {
          if (engineRef.current === engine && pendingPlayRef.current && !pianoAudio.isAudioRunning()) {
            setNeedsAudioUnlock(true);
          }
        });
      }
    }, 500);
  }, [mountStage, song, requestPlayback, clearAutoPlayTimer]);

  // Keep engine settings and audio volume synchronized
  useEffect(() => {
    engineRef.current?.setSettings(settings);
    pianoAudio.setVolume(settings.volume);
    solfegeVoiceAudio.setVolume(settings.vocalSolfegeVolume);
    if (settings.vocalSolfegeMode === 'off') {
      solfegeVoiceAudio.stopAll();
    } else {
      const ctx = pianoAudio.getAudioContext();
      if (ctx && ctx.state !== 'closed') bindSharedAudio(ctx);
    }
    if (settings.mode === 'sheet') {
      setSheetSnapshot(snapshotRef.current);
    } else {
      if (settings.showDynamics) {
        lastVelocityPctRef.current = -1;
      }
      syncDomFromSnapshot(snapshotRef.current);
    }
  }, [settings, syncDomFromSnapshot]);

  const unlockAudioFromGesture = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const ready = pianoAudio.recoverAfterBackground({ fromGesture: true });
    // An incidental gesture may unlock audio, but must not skip the lead-in.
    if (pendingPlayRef.current) requestPlayback(engine, ready);
  }, [requestPlayback]);

  const handleTogglePlay = useCallback(() => {
    if (midiPracticeActiveRef.current) {
      midiPracticeActionsRef.current?.skipStep();
      return;
    }
    clearAutoPlayTimer();
    clearAutoAdvanceTimer();
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.getSnapshot().isPlaying) {
      const wasRunning = pianoAudio.isAudioRunning();
      pendingPlayRef.current = false;
      cancelPlayLagMeasure();
      engine.pause();
      if (wasRunning) return;
    }
    manualPlayStartRef.current = { startedAt: performance.now(), songId: song.id };
    requestPlayback(engine, pianoAudio.recoverAfterBackground({ fromGesture: true }));
  }, [clearAutoPlayTimer, clearAutoAdvanceTimer, cancelPlayLagMeasure, requestPlayback, song.id]);

  const handleToggleLoop = useCallback(() => {
    clearAutoAdvanceTimer();
    setLoop(engineRef.current?.togglePracticeLoop() ?? null);
  }, [clearAutoAdvanceTimer]);

  const handleRestart = useCallback(() => {
    if (midiPracticeActiveRef.current) {
      midiPracticeActionsRef.current?.resetSteps();
      return;
    }
    clearAutoPlayTimer();
    clearAutoAdvanceTimer();
    const engine = engineRef.current;
    if (!engine) return;
    engine.pause();
    engine.seekBeat(0);
    manualPlayStartRef.current = { startedAt: performance.now(), songId: song.id };
    requestPlayback(engine, pianoAudio.recoverAfterBackground({ fromGesture: true }));
  }, [clearAutoPlayTimer, clearAutoAdvanceTimer, requestPlayback, song.id]);

  const handleSeekBeat = useCallback((beat: number) => {
    if (midiPracticeActiveRef.current) {
      midiPracticeActionsRef.current?.seekBeat(beat);
      return;
    }
    clearAutoPlayTimer();
    clearAutoAdvanceTimer();
    engineRef.current?.seekBeat(beat);
  }, [clearAutoPlayTimer, clearAutoAdvanceTimer]);

  const handleBackHome = useCallback(() => {
    clearAutoPlayTimer();
    clearAutoAdvanceTimer();
    cancelPlayLagMeasure();
    pendingPlayRef.current = false;
    preserveTailOnLeaveRef.current = true;
    engineRef.current?.pause();
    pianoAudio.releaseAllWithTail();
    metronomeAudio.stopAll();
    solfegeVoiceAudio.stopAll();
    webMediaSession.clear();
    onBackHome();
  }, [clearAutoPlayTimer, clearAutoAdvanceTimer, cancelPlayLagMeasure, onBackHome]);

  const handleUserNoteOn = useCallback(
    (midi: number, velocity: number) => {
      if (midiPracticeActionsRef.current) {
        midiPracticeActionsRef.current.noteOn(midi, velocity);
        return;
      }
      pianoAudio.noteOn(midi, velocity, `user-ptr-${midi}`);
      syncManualSet((prev) => (prev.includes(midi) ? prev : [...prev, midi]));
    },
    [syncManualSet],
  );

  const handleUserNoteOff = useCallback(
    (midi: number) => {
      if (midiPracticeActionsRef.current) {
        midiPracticeActionsRef.current.noteOff(midi);
        return;
      }
      pianoAudio.noteOff(midi, `user-ptr-${midi}`);
      syncManualSet((prev) => prev.filter((m) => m !== midi));
    },
    [syncManualSet],
  );

  // Computer keyboard shortcuts & free-play
  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target.isContentEditable
      );
    };

    const isShift = (e: KeyboardEvent) =>
      e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Escape' && (drawerOpen || infoOpen || playlistOpen)) {
        startTransition(() => {
          setDrawerOpen(false);
          setInfoOpen(false);
          setPlaylistOpen(false);
        });
        return;
      }

      if (isEditableTarget(e.target)) return;

      if ((e.code === 'BracketLeft' || e.code === 'BracketRight') && !e.repeat) {
        const p = playlistRef.current;
        if (p?.canStep) {
          e.preventDefault();
          if (e.code === 'BracketLeft') p.onPrev();
          else p.onNext();
        }
        return;
      }

      if (isShift(e)) {
        if (!e.repeat) {
          heldShiftCodesRef.current.add(e.code || e.key);
          updateManualPedal(true, pointerPedalRef.current);
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) handleTogglePlay();
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'r' && !e.repeat) {
        e.preventDefault();
        handleRestart();
        return;
      }

      const midi = KEYBOARD_MIDI_MAP[key];
      if (midi !== undefined && !e.repeat && !heldKeysRef.current.has(key)) {
        heldKeysRef.current.set(key, midi);
        if (midiPracticeActionsRef.current) {
          midiPracticeActionsRef.current.noteOn(midi, 0.78);
          return;
        }
        pianoAudio.noteOn(midi, 0.78, `user-kbd-${midi}`);
        syncManualSet((prev) => (prev.includes(midi) ? prev : [...prev, midi]));
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const held = heldShiftCodesRef.current;
      if (isShift(e) || (!e.shiftKey && held.size > 0)) {
        held.delete(e.code || e.key);
        if (!e.shiftKey) held.clear();
        updateManualPedal(held.size > 0, pointerPedalRef.current);
        if (isShift(e)) return;
      }
      const key = e.key.toLowerCase();
      const midi = heldKeysRef.current.get(key);
      if (midi !== undefined) {
        heldKeysRef.current.delete(key);
        if (midiPracticeActionsRef.current) {
          midiPracticeActionsRef.current.noteOff(midi);
          return;
        }
        pianoAudio.noteOff(midi, `user-kbd-${midi}`);
        syncManualSet((prev) => prev.filter((m) => m !== midi));
      }
    };

    const handleBlur = () => {
      heldKeysRef.current.forEach((midi) => {
        pianoAudio.noteOff(midi, `user-kbd-${midi}`);
      });
      heldKeysRef.current.clear();
      setManualActiveNotes([]);
      clearManualPedal();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [drawerOpen, infoOpen, playlistOpen, handleRestart, handleTogglePlay, syncManualSet, updateManualPedal, clearManualPedal]);

  // State changes can arrive either side of the resume promise on WebKit.
  useEffect(() => {
    const syncState = (state: AudioContextState) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (state === 'running') {
        startPlaybackIfReady(engine);
      } else if (engine.getSnapshot().isPlaying) {
        pendingPlayRef.current = true;
        engine.pause();
      }
    };
    syncState(pianoAudio.getAudioContext()?.state ?? 'suspended');
    const unsubState = pianoAudio.onAudioStateChange(syncState);
    const unsubRecreated = pianoAudio.onContextRecreated((ctx) => {
      bindSharedAudio(ctx);
      engineRef.current?.resetClockTracker();
    });
    return () => {
      unsubState();
      unsubRecreated();
    };
  }, [startPlaybackIfReady]);

  useEffect(() => {
    let hidden = false;
    let wasRunningBeforeHide = false;

    const handlePageHide = () => {
      if (hidden) return;
      hidden = true;
      clearAutoAdvanceTimer();
      preserveTailOnLeaveRef.current = false;
      clearManualPedal();
      hiddenAtRef.current = performance.now();
      wasRunningBeforeHide = pianoAudio.isAudioRunning();
      cancelPlayLagMeasure();
      const engine = engineRef.current;
      if (engine?.getSnapshot().isPlaying) {
        pendingPlayRef.current = true;
        engine.pause();
      }
      pianoAudio.stopAll();
      metronomeAudio.stopAll();
      solfegeVoiceAudio.stopAll();
    };

    const handleBackgroundHidden = () => {
      hidden = true;
      hiddenAtRef.current = performance.now();
      wasRunningBeforeHide =
        Boolean(engineRef.current?.getSnapshot().isPlaying) || pianoAudio.isAudioRunning();
      heldKeysRef.current.forEach((midi) => {
        pianoAudio.noteOff(midi, `user-kbd-${midi}`);
      });
      heldKeysRef.current.clear();
      setManualActiveNotes([]);
      clearManualPedal();
    };

    const handleShow = (fromBfcache = false) => {
      if (document.hidden) return;
      hidden = false;
      const hiddenDurationMs = hiddenAtRef.current > 0 ? performance.now() - hiddenAtRef.current : 0;
      hiddenAtRef.current = 0;
      if (fromBfcache || hiddenDurationMs >= 5000) {
        pianoAudio.maybeHealHighLatency('background-return', { fromGesture: false });
      }
      const engine = engineRef.current;
      if (!engine) return;
      if (engine.getSnapshot().isPlaying) {
        engine.resumeVisualLoop();
      }
      if (pianoAudio.isAudioRunning()) {
        startPlaybackIfReady(engine);
      } else if (wasRunningBeforeHide) {
        const ready = pianoAudio.recoverAfterBackground();
        if (pendingPlayRef.current) requestPlayback(engine, ready);
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        handleBackgroundHidden();
      } else {
        handleShow(false);
      }
    };

    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        handleShow(true);
      }
    };

    const onFocus = () => {
      if (wasRunningBeforeHide && !pianoAudio.isAudioRunning()) handleShow(false);
    };

    const onPopState = () => {
      clearAutoPlayTimer();
      cancelPlayLagMeasure();
      pendingPlayRef.current = false;
      preserveTailOnLeaveRef.current = true;
      engineRef.current?.pause();
      pianoAudio.releaseAllWithTail();
      metronomeAudio.stopAll();
      solfegeVoiceAudio.stopAll();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('focus', onFocus);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('popstate', onPopState);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('popstate', onPopState);
    };
  }, [clearAutoPlayTimer, clearAutoAdvanceTimer, cancelPlayLagMeasure, requestPlayback, startPlaybackIfReady, clearManualPedal]);

  useEffect(() => {
    const onGesture = (e: Event) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest('.btn-play')) {
        // Reserve this press for the button's click, even across the autoplay delay.
        if (e.type === 'pointerdown') {
          clearAutoPlayTimer();
          pendingPlayRef.current = false;
        }
        return;
      }
      if (target?.closest('.btn-back, .audio-unlock-banner') || pianoAudio.isAudioRunning()) return;
      if (e instanceof KeyboardEvent && (e.code === 'Space' || e.code === 'KeyR')) return;
      unlockAudioFromGesture();
    };
    const opts: AddEventListenerOptions = { capture: true, passive: true };
    const events = ['pointerdown', 'keydown', 'touchstart', 'touchend', 'click'];
    for (const event of events) window.addEventListener(event, onGesture, opts);
    return () => {
      for (const event of events) window.removeEventListener(event, onGesture, opts);
    };
  }, [clearAutoPlayTimer, unlockAudioFromGesture]);

  const controlBarSnapshot = useMemo<PlaybackSnapshot>(
    () => ({
      ...initialSnapshot,
      isPlaying: uiState.isPlaying,
      effectiveBpm: uiState.effectiveBpm,
      totalBeats: uiState.totalBeats,
      totalTimeSec: uiState.totalTimeSec,
      pedalActive: manualPedal,
    }),
    [initialSnapshot, uiState, manualPedal],
  );

  const initialMeasureText = formatMeasureBeat(
    initialSnapshot.currentMeasure,
    initialSnapshot.currentBeatInMeasure,
    beatUnitFactor,
    lang,
  );
  useEffect(() => {
    lastMeasureNumRef.current = -1;
    lastDynamicRef.current = null;
    syncDomFromSnapshot(snapshotRef.current);
  }, [lang, syncDomFromSnapshot]);
  const tempoMarkingText = useMemo(
    () => formatTempoMarking(song.tempoMarking, lang),
    [song.tempoMarking, lang],
  );
  const keySignatureText = useMemo(
    () => formatKeySignature(song.keySignature, lang),
    [song.keySignature, lang],
  );

  const handleCloseInfo = useCallback(() => {
    startTransition(() => setInfoOpen(false));
  }, []);
  const handleCloseDrawer = useCallback(() => {
    startTransition(() => setDrawerOpen(false));
  }, []);
  const handleClosePlaylist = useCallback(() => {
    startTransition(() => setPlaylistOpen(false));
  }, []);
  const handleOpenExport = useCallback(() => {
    startTransition(() => {
      setInfoOpen(false);
      setDrawerOpen(false);
      setPlaylistOpen(false);
      setExportOpen(true);
    });
  }, []);
  const handleCloseExport = useCallback(() => {
    startTransition(() => setExportOpen(false));
  }, []);

  const handleToggleInfo = useCallback((view: 'info' | 'composer' = 'info') => {
    setInfoView(view);
    startTransition(() => {
      setInfoOpen((v) => {
        const next = !v;
        if (next) {
          setDrawerOpen(false);
          setPlaylistOpen(false);
        }
        return next;
      });
    });
  }, []);

  const handleToggleDrawer = useCallback(() => {
    startTransition(() => {
      setDrawerOpen((v) => {
        const next = !v;
        if (next) {
          setInfoOpen(false);
          setPlaylistOpen(false);
        }
        return next;
      });
    });
  }, []);

  const handleTogglePlaylist = useCallback(() => {
    startTransition(() => {
      setPlaylistOpen((v) => {
        const next = !v;
        if (next) {
          setInfoOpen(false);
          setDrawerOpen(false);
        }
        return next;
      });
    });
  }, []);

  const guardedPlaylist = useMemo<VisualizerPlaylistControls | undefined>(() => {
    if (!playlist) return undefined;
    // The old engine stays mounted while the next score is downloading.
    const stopCurrent = () => {
      clearAutoPlayTimer();
      clearAutoAdvanceTimer();
      pendingPlayRef.current = false;
      engineRef.current?.pause();
    };
    return {
      ...playlist,
      onPrev: () => {
        if (!playlist.canStep) return;
        stopCurrent();
        playlist.onPrev();
      },
      onNext: () => {
        if (!playlist.canStep) return;
        stopCurrent();
        playlist.onNext();
      },
      onSelectComposerSong: (item) => {
        if (item.id === song.id || !playlist.onSelectComposerSong) return;
        stopCurrent();
        playlist.onSelectComposerSong(item);
      },
      onSelectIndex: (idx: number) => {
        if (idx === playlist.state.currentIndex || !playlist.state.orderedItems[idx]) return;
        stopCurrent();
        playlist.onSelectIndex(idx);
      },
    };
  }, [playlist, song.id, clearAutoPlayTimer, clearAutoAdvanceTimer]);
  playlistRef.current = guardedPlaylist;

  const handleUiUpdateSettings = useCallback(
    (patch: Partial<VisualizerSettings>) => {
      const isHeavyVisualToggle =
        patch.mode !== undefined ||
        patch.noteBadgeMode !== undefined ||
        patch.showFingering !== undefined ||
        patch.keyLabelMode !== undefined ||
        patch.showHands !== undefined ||
        patch.showLyricsBar !== undefined ||
        patch.solfegeSystem !== undefined;
      if (isHeavyVisualToggle) {
        startTransition(() => {
          onUpdateSettings(patch);
        });
      } else {
        onUpdateSettings(patch);
      }
    },
    [onUpdateSettings],
  );

  const handleChangeSolfegeSystem = useCallback(
    (system: 'fixed' | 'movable') => {
      handleUiUpdateSettings({ solfegeSystem: system });
    },
    [handleUiUpdateSettings],
  );

  const handleMidiPedalChange = useCallback(
    (active: boolean) => {
      midiPedalRef.current = active;
      updateManualPedal(heldShiftCodesRef.current.size > 0, pointerPedalRef.current);
    },
    [updateManualPedal],
  );

  const handleMidiPracticeActiveChange = useCallback(
    (active: boolean) => {
      midiPracticeActiveRef.current = active;
      if (active) {
        scorePedalRef.current = false;
        syncEffectivePedal();
      }
    },
    [syncEffectivePedal],
  );

  const handlePracticeScorePause = useCallback(() => {
    clearAutoPlayTimer();
    clearAutoAdvanceTimer();
    pendingPlayRef.current = false;
    cancelPlayLagMeasure();
    engineRef.current?.pause();
  }, [clearAutoPlayTimer, clearAutoAdvanceTimer, cancelPlayLagMeasure]);

  const handleHideLyricsBar = useCallback(() => {
    handleUiUpdateSettings({ showLyricsBar: false });
  }, [handleUiUpdateSettings]);

  const localizedCatalog = useLocalizedCatalog(lang, 'piano');
  const displaySongTitle = resolveLocalizedSongTitle(song, lang, localizedCatalog);
  const displayComposer = resolveLocalizedSongComposer(song.id, song.composer, lang, localizedCatalog);
  const keyBadgeText = formatKeySignatureShort(song.keySignature, lang);
  const initialDynamic = initialSnapshot.currentDynamic;
  const dynamicBadgeText = dynamicToLabel(initialDynamic, lang);

  return (
    <div className="visualizer-page">
      {/* Top Concert HUD Bar */}
      <header className="hud-bar">
        <div className="hud-left">
          <button
            type="button"
            className="btn-back"
            onClick={handleBackHome}
            title={t.visualizer.backToLibrary}
          >
            <ArrowLeft size={16} />
            <span>{t.visualizer.backToLibrary}</span>
          </button>

          <div className="hud-title-block">
            <span className="hud-song-title" title={displaySongTitle}>
              {displaySongTitle}
            </span>
            <button type="button" className="hud-song-composer" title={displayComposer}
              onClick={() => handleToggleInfo('composer')}>
              {displayComposer}
            </button>
          </div>

          <button
            type="button"
            className={`btn-hud-info ${infoOpen ? 'active' : ''}`}
            onClick={() => handleToggleInfo('info')}
            title={t.visualizer.songInfo}
            aria-label={t.visualizer.songInfo}
            aria-pressed={infoOpen}
          >
            <BookOpen size={15} />
            <span>{t.visualizer.songInfo}</span>
          </button>
        </div>

        {/* Piano Standard Metadata Badges */}
        <div className="hud-badges" aria-label={t.visualizer.musicTheoryAria}>
          <span
            className="hud-badge hud-badge-key"
            title={`${t.songInfoDrawer.keyLabel} · ${keySignatureText}`}
          >
            {t.visualizer.keyShort} <strong>{keyBadgeText}</strong>
          </span>
          <span
            className="hud-badge hud-badge-time"
            title={t.songInfoDrawer.timeLabel}
          >
            {t.visualizer.timeShort}{' '}
            <strong>
              {song.timeSignature.numerator}/{song.timeSignature.denominator}
            </strong>
          </span>
          <span
            className="hud-badge hud-badge-tempo"
            title={`${t.songInfoDrawer.tempoLabel} · ${tempoMarkingText}`}
          >
            <strong>{uiState.effectiveBpm}</strong> BPM
            <span className="hud-tempo-marking">
              {' '}· {tempoMarkingText}
            </span>
          </span>
          <span
            ref={measureBadgeRef}
            className="hud-badge hud-badge-measure"
            title={t.visualizer.rhythmStatusAria}
          >
            {initialMeasureText}
          </span>
          <span
            ref={dynamicBadgeRef}
            className={`hud-badge hud-badge-dynamic dyn-${initialDynamic}`}
            title={dynamicBadgeText}
          >
            {dynamicBadgeText}
          </span>
          {settings.showPedal && (
            <span
              ref={pedalBadgeRef}
              className="hud-badge hud-badge-pedal"
              title={t.visualizer.sustainTitleWithShift}
            >
              <Footprints size={13} />
              {getPedalLabel('sustain', lang)}
            </span>
          )}
        </div>

        {/* Right: Mode Toggle, FPS, Language, Theme, GitHub & Settings */}
        <div className="hud-right">
          <div className="mode-toggle" role="tablist" aria-label={t.visualizer.viewModeAria}>
            <button
              type="button"
              role="tab"
              aria-selected={settings.mode === 'waterfall'}
              className={`mode-btn ${settings.mode === 'waterfall' ? 'active' : ''}`}
              onClick={() => handleUiUpdateSettings({ mode: 'waterfall' })}
            >
              <Layers size={14} />
              <span>{t.visualizer.modeWaterfall}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={settings.mode === 'sheet'}
              className={`mode-btn ${settings.mode === 'sheet' ? 'active' : ''}`}
              onClick={() => handleUiUpdateSettings({ mode: 'sheet' })}
            >
              <Music size={14} />
              <span>{t.visualizer.modeSheet}</span>
            </button>
          </div>

          <FpsMonitorBadge />

          <LanguageSelector variant="hud" />

          <button
            type="button"
            className="btn-icon"
            onClick={toggleTheme}
            title={theme === 'dark' ? t.common.themeToLight : t.common.themeToDark}
            aria-label={theme === 'dark' ? t.common.themeToLight : t.common.themeToDark}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          <a
            className="btn-icon btn-github-hud"
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            title={t.common.github}
            aria-label={t.common.github}
          >
            <GitHubOctocatIcon size={17} />
          </a>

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

      {/* Main Concert Stage */}
      <main className="stage-workspace">
        {settings.mode === 'sheet' && (
          <section className="stage-sheet-pane" aria-label={t.visualizer.modeSheet}>
            <SheetMusicView
              song={sheetDisplaySong}
              snapshot={sheetSnapshot}
              snapshotRef={snapshotRef}
              wakeRef={sheetWakeRef}
              activeUpdaterRef={sheetActiveUpdaterRef}
              settings={settings}
              onSeekBeat={handleSeekBeat}
            />
          </section>
        )}

        <section className="stage-3d-pane" aria-label={t.visualizer.stageAriaPiano}>
          {(needsAudioUnlock || (settings.mode === 'waterfall' && settings.showLyricsBar)) && (
            <div className="stage-top-center-stack">
              {needsAudioUnlock && (
                <button
                  type="button"
                  className="audio-unlock-banner"
                  onClick={unlockAudioFromGesture}
                >
                  <Volume2 size={14} />
                  <span>{t.visualizer.audioUnlockHint}</span>
                </button>
              )}
              {settings.mode === 'waterfall' && settings.showLyricsBar && (
                <LyricsSolfegeBar
                  song={song}
                  leadMelody={leadMelody}
                  solfegeSystem={settings.solfegeSystem}
                  onChangeSolfegeSystem={handleChangeSolfegeSystem}
                  onHideBar={handleHideLyricsBar}
                  beatUpdaterRef={leadBeatUpdaterRef}
                />
              )}
            </div>
          )}

          {(settings.mode === 'waterfall' || cameraAdjusted) && (
            <div className="stage-top-left-stack">
              {settings.mode === 'waterfall' && (
                <div className="stage-legend">
                  <div className="stage-legend-row">
                    <span className="legend-item">
                      <span className="dot dot-lh" />
                      {t.common.leftHand}
                    </span>
                    <span className="legend-item">
                      <span className="dot dot-rh" />
                      {t.common.rightHand}
                    </span>
                    {settings.noteBadgeMode === 'finger' && hasHandShifts && (
                      <span className="legend-item legend-item-shift" title={t.common.handShiftTitle}>
                        <span className="dot dot-shift" aria-hidden="true" />
                        {t.common.handShift}
                      </span>
                    )}
                  </div>
                  {settings.showDynamics && (
                    <div className="velocity-meter">
                      <span>{t.visualizer.velocityLabel}</span>
                      <div className="velocity-track">
                        <div
                          ref={velocityFillRef}
                          className="velocity-fill"
                          style={{ transform: 'scaleX(0)' }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {cameraAdjusted && (
                <button
                  type="button"
                  className="btn-reset-camera"
                  onClick={handleResetCamera}
                  title={t.common.resetView}
                  aria-label={t.common.resetView}
                >
                  <RotateCcw size={12} />
                  <span>{t.common.resetView}</span>
                </button>
              )}
            </div>
          )}

          {mountStage && (
            <PianoStage3D
              snapshot={initialSnapshot}
              snapshotRef={snapshotRef}
              wakeRef={sceneWakeRef}
              song={song}
              settings={settings}
              theme={theme}
              manualActiveNotes={manualActiveNotes}
              cameraResetNonce={cameraResetNonce}
              onCameraAdjusted={setCameraAdjusted}
              onUserNoteOn={handleUserNoteOn}
              onUserNoteOff={handleUserNoteOff}
            />
          )}
        </section>

        <MidiPracticeDock
          song={song}
          handMode={settings.handMode}
          engineRef={engineRef}
          actionsRef={midiPracticeActionsRef}
          theme={theme}
          onManualActiveNotesChange={setManualActiveNotes}
          onPedalChange={handleMidiPedalChange}
          onPracticeActiveChange={handleMidiPracticeActiveChange}
          onUpdateHandMode={(mode) => handleUiUpdateSettings({ handMode: mode })}
          onRequestScorePause={handlePracticeScorePause}
        />
      </main>

      {/* Bottom Console Control Bar */}
      <ControlBar
        song={song}
        snapshot={controlBarSnapshot}
        snapshotRef={snapshotRef}
        progressUpdaterRef={progressUpdaterRef}
        pedalUpdaterRef={pedalUpdaterRef}
        settings={settings}
        showPedal={settings.showPedal}
        pedalActive={manualPedal}
        onManualPedalChange={handlePointerPedal}
        onTogglePlay={handleTogglePlay}
        onRestart={handleRestart}
        loopA={loop?.a}
        loopB={loop?.b}
        onToggleLoop={handleToggleLoop}
        loopTitle={!loop ? t.violin.loopSetA : loop.b === null ? t.violin.loopSetB : t.violin.loopClear}
        loopAriaLabel={t.violin.loopLabel}
        onSeekBeat={handleSeekBeat}
        onResetCamera={handleResetCamera}
        onUpdateSettings={handleUiUpdateSettings}
        playlist={guardedPlaylist}
        playlistOpen={playlistOpen}
        onTogglePlaylist={guardedPlaylist ? handleTogglePlaylist : undefined}
      />

      {/* Slide-Over Playlist Drawer */}
      {guardedPlaylist && (
        <PlaylistDrawer
          open={playlistOpen}
          playlist={guardedPlaylist}
          onClose={handleClosePlaylist}
        />
      )}

      {/* Slide-Over Song Info Drawer */}
      <SongInfoDrawer
        open={infoOpen}
        initialView={infoView}
        currentSongId={song.id}
        composerSongs={guardedPlaylist?.composerSongs}
        onSelectComposerSong={guardedPlaylist?.onSelectComposerSong}
        isFavorite={isFavorite}
        onToggleFavorite={onToggleFavorite}
        song={song}
        onClose={handleCloseInfo}
        onExportA4Sheet={handleOpenExport}
      />

      {/* Lazy A4 Sheet Export Preview Modal */}
      {exportOpen && exportDisplaySong && (
        <React.Suspense fallback={null}>
          <LazySheetExportModal
            open={exportOpen}
            song={exportDisplaySong}
            initialSettings={{
              noteBadgeMode: settings.noteBadgeMode,
              solfegeSystem: settings.solfegeSystem,
              showPedal: settings.showPedal,
              showDynamics: settings.showDynamics,
            }}
            displayTitle={displaySongTitle}
            displaySubtitle={
              song.titleEn && song.titleEn !== displaySongTitle
                ? song.titleEn
                : song.titleZh && song.titleZh !== displaySongTitle
                  ? song.titleZh
                  : undefined
            }
            displayComposer={displayComposer}
            onClose={handleCloseExport}
          />
        </React.Suspense>
      )}

      {/* Slide-Over Settings Drawer */}
      <SettingsDrawer
        open={drawerOpen}
        settings={settings}
        cameraAdjusted={cameraAdjusted}
        onClose={handleCloseDrawer}
        onResetCamera={handleResetCamera}
        onUpdateSettings={handleUiUpdateSettings}
      />
    </div>
  );
};
