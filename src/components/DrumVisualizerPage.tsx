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
  Music2,
  RotateCcw,
  Settings,
  Sun,
  Volume2,
} from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  type DynamicMarking,
  type PlaybackSnapshot,
  type SongDefinition,
  type VisualizerSettings,
} from '../types/piano';
import type {
  DrumCameraPreset,
  DrumLimb,
  DrumNotePlan,
  DrumPieceId,
  DrumSongDefinition,
  DrumVisualizerSettings,
  ManualDrumHit,
} from '../types/drums';
import { PlaybackEngine } from '../engine/playbackEngine';
import { webMediaSession } from '../utils/mediaSessionBridge';
import { createPlaybackProgressTracker } from '../utils/playHistory';
import { drumAudio } from '../audio/drumAudio';
import { pianoAudio } from '../audio/pianoAudio';
import { metronomeAudio } from '../audio/metronomeAudio';
import {
  DRUM_PIECE_META,
  midiToDrumPiece,
  planDrumPerformance,
} from '../utils/drumSticking';
import {
  type AppLanguage,
  getUiText,
  isChineseLanguage,
  useAppPreferences,
} from '../i18n';
import {
  getCachedLocalizedCatalog,
  resolveLocalizedSongComposer,
  resolveLocalizedSongTitle,
  useLocalizedCatalog,
} from '../data/localizedCatalogLoader';
import { useDrumMetaEn } from '../data/drums/drumMetaEnLoader';
import {
  dynamicToLabel,
  formatTempoMarking,
} from '../utils/musicTheory';
import { DrumStage3D, type DrumStage3DHandle } from './DrumStage3D';
import { DrumSheetMusicView } from './DrumSheetMusicView';
import { DrumSightReadRibbon } from './DrumSightReadRibbon';
import { DrumSettingsDrawer } from './DrumSettingsDrawer';
import { ControlBar } from './ControlBar';
import { useFavorites } from './FavoriteButton';
import { SongInfoDrawer } from './SongInfoDrawer';
import { PlaylistDrawer } from './PlaylistDrawer';
import { FpsMonitorBadge } from './FpsMonitorBadge';
import { LanguageSelector } from './LanguageSelector';
import type { VisualizerPlaylistControls } from '../utils/playlistQueue';

export interface DrumVisualizerPageProps {
  song: DrumSongDefinition;
  settings: DrumVisualizerSettings;
  onBackHome: () => void;
  onUpdateSettings: (patch: Partial<DrumVisualizerSettings>) => void;
  playlist?: VisualizerPlaylistControls;
}

// Physical keyboard free-play kit map (using e.code for CJK IME safety)
const DRUM_KEYCODE_MAP: Readonly<Record<string, { midi: number; limb: DrumLimb }>> = {
  KeyB: { midi: 36, limb: 'RF' }, // Kick
  KeyV: { midi: 36, limb: 'RF' }, // Kick
  KeyF: { midi: 38, limb: 'LH' }, // Snare
  KeyJ: { midi: 38, limb: 'RH' }, // Snare
  KeyH: { midi: 37, limb: 'LH' }, // Cross-stick / rimshot
  KeyD: { midi: 42, limb: 'LH' }, // Closed hi-hat
  KeyK: { midi: 42, limb: 'RH' }, // Closed hi-hat
  KeyE: { midi: 46, limb: 'RH' }, // Open hi-hat
  KeyC: { midi: 44, limb: 'LF' }, // Pedal hi-hat
  KeyR: { midi: 48, limb: 'RH' }, // High tom
  KeyT: { midi: 45, limb: 'RH' }, // Mid tom
  KeyG: { midi: 43, limb: 'RH' }, // Floor tom
  KeyQ: { midi: 49, limb: 'LH' }, // Left crash
  KeyU: { midi: 57, limb: 'RH' }, // Right crash
  KeyI: { midi: 51, limb: 'RH' }, // Ride bow
  KeyO: { midi: 53, limb: 'RH' }, // Ride bell
};

const CAMERA_PRESET_KEYS: readonly DrumCameraPreset[] = [
  'third-person',
  'first-person',
  'overhead',
  'pedals',
  'side-profile',
];

const BACKING_SCORE_CACHE = new Map<string, SongDefinition>();

function normalizeBackingScore(
  raw: unknown,
  fallbackSong: DrumSongDefinition,
): SongDefinition | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<SongDefinition>;
  if (!Array.isArray(obj.notes) || obj.notes.length === 0) return null;
  return {
    id: obj.id ?? `${fallbackSong.id}-backing`,
    titleZh: obj.titleZh ?? fallbackSong.titleZh,
    titleEn: obj.titleEn ?? fallbackSong.titleEn,
    composer: obj.composer ?? fallbackSong.composer,
    category: obj.category ?? fallbackSong.category,
    difficulty: obj.difficulty ?? fallbackSong.difficulty,
    difficultyLabel: obj.difficultyLabel ?? fallbackSong.difficultyLabel,
    bpm:
      typeof obj.bpm === 'number' && Number.isFinite(obj.bpm) && obj.bpm > 0
        ? obj.bpm
        : fallbackSong.bpm,
    tempoMarking: obj.tempoMarking ?? fallbackSong.tempoMarking,
    timeSignature: obj.timeSignature ?? fallbackSong.timeSignature,
    timeSignatureChanges: obj.timeSignatureChanges ?? fallbackSong.timeSignatureChanges,
    keySignature: obj.keySignature ?? fallbackSong.keySignature,
    pickupBeats: obj.pickupBeats ?? fallbackSong.pickupBeats,
    totalBeats:
      typeof obj.totalBeats === 'number' && obj.totalBeats > 0
        ? obj.totalBeats
        : fallbackSong.totalBeats,
    description: obj.description ?? '',
    techniqueFocus: obj.techniqueFocus ?? [],
    accentColor: obj.accentColor ?? fallbackSong.accentColor,
    notes: obj.notes,
    pedalEvents: Array.isArray(obj.pedalEvents) ? obj.pedalEvents : [],
    dynamics: Array.isArray(obj.dynamics) ? obj.dynamics : [],
  };
}

function toEngineSettings(d: DrumVisualizerSettings): VisualizerSettings {
  return {
    ...DEFAULT_SETTINGS,
    mode: d.mode === 'sheet' ? 'sheet' : 'waterfall',
    tempoScale: d.tempoScale,
    handMode: 'both',
    showDynamics: d.showDynamics,
    metronomeEnabled: d.metronomeEnabled,
    volume: d.volume,
  };
}

function createInitialSnapshot(
  song: DrumSongDefinition,
  settings: DrumVisualizerSettings,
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
  const vis = getUiText(lang).visualizer;
  return measure === 0
    ? vis.pickupBeat(displayBeatNum)
    : vis.measureBeat(measure, displayBeatNum);
}

interface DiscreteUiState {
  isPlaying: boolean;
  effectiveBpm: number;
  totalBeats: number;
  totalTimeSec: number;
}

interface ActiveDrumHudInfo {
  piecesText: string;
  stickingText: string;
  badgeText: string;
  isAccent: boolean;
  isGhost: boolean;
}

export const DrumVisualizerPage: React.FC<DrumVisualizerPageProps> = ({
  song,
  settings,
  onBackHome,
  onUpdateSettings,
  playlist,
}) => {
  const { lang, theme, toggleTheme } = useAppPreferences();
  const drumMetaEn = useDrumMetaEn(lang);
  const t = getUiText(lang);
  const dt = t.drums;
  const isZh = isChineseLanguage(lang);
  const langRef = useRef<AppLanguage>(lang);
  langRef.current = lang;

  const engineRef = useRef<PlaybackEngine | null>(null);
  const backingEngineRef = useRef<PlaybackEngine | null>(null);
  const stageRef = useRef<DrumStage3DHandle | null>(null);
  const settingsRef = useRef<DrumVisualizerSettings>(settings);
  settingsRef.current = settings;
  const playlistRef = useRef<VisualizerPlaylistControls | undefined>(playlist);
  playlistRef.current = playlist;
  const autoAdvanceTimerRef = useRef<number | null>(null);

  const hasBackingTrack = Boolean(
    song.hasBackingTrack !== false &&
      ((song.backingNotes && song.backingNotes.length > 0) || song.backingPianoScoreUrl),
  );

  const plans = useMemo<DrumNotePlan[]>(
    () =>
      song.drumPlans && song.drumPlans.length > 0
        ? song.drumPlans
        : planDrumPerformance(song),
    [song],
  );

  const planByNoteId = useMemo(() => {
    const map = new Map<string, DrumNotePlan>();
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
  const [activeHud, setActiveHud] = useState<ActiveDrumHudInfo | null>(null);
  const lastHudKeyRef = useRef('');

  const [manualActiveHits, setManualActiveHits] = useState<ManualDrumHit[]>([]);
  const manualHitTimersRef = useRef<number[]>([]);

  const [backingStatus, setBackingStatus] = useState<'none' | 'loading' | 'ready' | 'error'>(
    hasBackingTrack ? 'loading' : 'none',
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [infoView, setInfoView] = useState<'info' | 'composer'>('info');
  const { isFavorite, onToggleFavorite } = useFavorites('drums');
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [cameraAdjusted, setCameraAdjusted] = useState(false);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);
  const [mountStage, setMountStage] = useState(false);
  const pendingPlayRef = useRef(false);
  const autoPlayTimerRef = useRef<number | null>(null);
  const autoPlayCancelledRef = useRef(false);

  // A-B loop state
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const loopARef = useRef<number | null>(null);
  const loopBRef = useRef<number | null>(null);
  loopARef.current = loopA;
  loopBRef.current = loopB;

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

  const clearAutoPlayTimer = useCallback(() => {
    if (autoPlayTimerRef.current !== null) {
      window.clearTimeout(autoPlayTimerRef.current);
      autoPlayTimerRef.current = null;
    }
  }, []);

  const clearAutoAdvanceTimer = useCallback(() => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }, []);

  const stopBackingAudio = useCallback(() => {
    backingEngineRef.current?.pause();
    try {
      pianoAudio.stopAll();
    } catch {
      // Ignore cleanup errors
    }
  }, []);

  // Defer 3D stage mount by 1 frame for instant HUD paint
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMountStage(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  // Audio volume / reverb sync
  useEffect(() => {
    drumAudio.setVolume(settings.volume);
  }, [settings.volume]);

  useEffect(() => {
    drumAudio.setReverbMix(settings.reverbMix);
  }, [settings.reverbMix]);

  useEffect(() => {
    if (hasBackingTrack) {
      pianoAudio.setVolume(settings.backingVolume);
    }
  }, [hasBackingTrack, settings.backingVolume]);

  // Synchronized Backing Track loader (prefer inline same-source multi-track backingNotes, fallback to external URL)
  useEffect(() => {
    const inlineBackingNotes =
      Array.isArray(song.backingNotes) && song.backingNotes.length > 0
        ? song.backingNotes
        : null;
    const scoreUrl = song.backingPianoScoreUrl;
    if (
      song.hasBackingTrack === false ||
      !settings.backingEnabled ||
      (!inlineBackingNotes && !scoreUrl)
    ) {
      backingEngineRef.current?.dispose();
      backingEngineRef.current = null;
      try {
        pianoAudio.stopAll();
      } catch {
        // ignore
      }
      setBackingStatus('none');
      return;
    }

    let cancelled = false;
    const ac = new AbortController();

    const attachBackingEngine = (backingSong: SongDefinition) => {
      if (cancelled) return;
      backingEngineRef.current?.dispose();

      const bgEngine = new PlaybackEngine();
      bgEngine.setSettings({
        ...DEFAULT_SETTINGS,
        mode: 'waterfall',
        tempoScale: settingsRef.current.tempoScale,
        handMode: 'both',
        showDynamics: true,
        metronomeEnabled: false,
        volume: settingsRef.current.backingVolume,
      });
      bgEngine.setClockSource({
        getCurrentTime: () => drumAudio.getCurrentTime(),
        getOutputLatencySec: () => drumAudio.getOutputLatencySec(),
        isRunning: () => drumAudio.isRunning(),
      });
      bgEngine.loadSong(backingSong);

      const unsubOn = bgEngine.onNoteOn((note, when) => {
        if (!settingsRef.current.backingEnabled) return;
        const pCtx = pianoAudio.getAudioContext();
        if (!pCtx || pCtx.state !== 'running') return;
        const dNow = drumAudio.getCurrentTime();
        const offset =
          when !== undefined && Number.isFinite(when) ? Math.max(0, when - dNow) : 0;
        pianoAudio.noteOn(
          note.midi,
          note.velocity,
          `drum-bg:${note.id}`,
          pCtx.currentTime + offset,
        );
      });

      const unsubOff = bgEngine.onNoteOff((note, when) => {
        const pCtx = pianoAudio.getAudioContext();
        if (!pCtx || pCtx.state !== 'running') return;
        const dNow = drumAudio.getCurrentTime();
        const offset =
          when !== undefined && Number.isFinite(when) ? Math.max(0, when - dNow) : 0;
        pianoAudio.noteOff(note.midi, `drum-bg:${note.id}`, pCtx.currentTime + offset);
      });

      const unsubPedal = bgEngine.onPedalChange((active, when) => {
        const pCtx = pianoAudio.getAudioContext();
        if (!pCtx || pCtx.state !== 'running') return;
        const dNow = drumAudio.getCurrentTime();
        const offset =
          when !== undefined && Number.isFinite(when) ? Math.max(0, when - dNow) : 0;
        pianoAudio.setScorePedal(active, pCtx.currentTime + offset);
      });

      const unsubCancel = bgEngine.onCancelScheduled(() => {
        try {
          pianoAudio.stopAll();
        } catch {
          // ignore
        }
      });

      backingEngineRef.current = bgEngine;
      setBackingStatus('ready');

      // If drum engine is already playing when backing finishes loading, sync seamlessly
      const mainSnap = engineRef.current?.getSnapshot();
      if (mainSnap?.isPlaying && settingsRef.current.backingEnabled) {
        pianoAudio.setVolume(settingsRef.current.backingVolume);
        void pianoAudio.recoverAfterBackground({ fromGesture: false }).then(() => {
          if (cancelled || backingEngineRef.current !== bgEngine) return;
          const liveSnap = engineRef.current?.getSnapshot();
          if (liveSnap?.isPlaying && settingsRef.current.backingEnabled) {
            bgEngine.seekBeat(liveSnap.currentBeat);
            bgEngine.play();
          }
        });
      }

      // Attach cleanup onto instance via closure returned below
      return () => {
        unsubOn();
        unsubOff();
        unsubPedal();
        unsubCancel();
        bgEngine.dispose();
        if (backingEngineRef.current === bgEngine) {
          backingEngineRef.current = null;
        }
      };
    };

    let cleanupEngine: (() => void) | undefined;
    if (inlineBackingNotes) {
      const normalized = normalizeBackingScore(
        {
          id: `${song.id}-backing`,
          notes: inlineBackingNotes,
          pedalEvents: Array.isArray(song.backingPedalEvents) ? song.backingPedalEvents : [],
          totalBeats: song.totalBeats,
        },
        song,
      );
      if (normalized) {
        cleanupEngine = attachBackingEngine(normalized);
      } else {
        setBackingStatus('error');
      }
    } else if (scoreUrl) {
      const cached = BACKING_SCORE_CACHE.get(scoreUrl);
      if (cached) {
        cleanupEngine = attachBackingEngine(cached);
      } else {
        setBackingStatus('loading');
        fetch(scoreUrl, { signal: ac.signal })
          .then((res) => {
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res.json();
          })
          .then((json) => {
            if (cancelled) return;
            const normalized = normalizeBackingScore(json, song);
            if (!normalized) {
              setBackingStatus('error');
              return;
            }
            BACKING_SCORE_CACHE.set(scoreUrl, normalized);
            cleanupEngine = attachBackingEngine(normalized);
          })
          .catch(() => {
            if (!cancelled) {
              setBackingStatus('error');
            }
          });
      }
    }

    return () => {
      cancelled = true;
      ac.abort();
      cleanupEngine?.();
      backingEngineRef.current?.dispose();
      backingEngineRef.current = null;
      try {
        pianoAudio.stopAll();
      } catch {
        // ignore
      }
    };
  }, [song, settings.backingEnabled]);

  const lastHudMeasureRef = useRef<string>('');
  const lastHudDynTextRef = useRef<string>('');
  const lastHudDynClassRef = useRef<string>('');

  const syncDomFromSnapshot = useCallback((snap: PlaybackSnapshot) => {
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
    if (measureText !== lastHudMeasureRef.current) {
      lastHudMeasureRef.current = measureText;
      if (measureBadgeRef.current) {
        measureBadgeRef.current.textContent = measureText;
      }
      if (hudMeasureRef.current) {
        hudMeasureRef.current.textContent = measureText;
      }
    }
    if (dynamicBadgeRef.current) {
      const dyn: DynamicMarking = snap.currentDynamic;
      const dynText = dynamicToLabel(dyn, langRef.current);
      const dynClass = `hud-badge hud-badge-dynamic dyn-${dyn}`;
      if (dynText !== lastHudDynTextRef.current) {
        lastHudDynTextRef.current = dynText;
        dynamicBadgeRef.current.textContent = dynText;
      }
      if (dynClass !== lastHudDynClassRef.current) {
        lastHudDynClassRef.current = dynClass;
        dynamicBadgeRef.current.className = dynClass;
      }
    }

    if (snap.activeNotes.length === 0) {
      if (lastHudKeyRef.current !== '') {
        lastHudKeyRef.current = '';
        setActiveHud(null);
      }
      return;
    }

    const key = snap.activeNotes.map((n) => n.id).join(',');
    if (key === lastHudKeyRef.current) return;
    lastHudKeyRef.current = key;

    const activeIsZh = isChineseLanguage(langRef.current);
    const activeDt = getUiText(langRef.current).drums;
    const activePlans = snap.activeNotes
      .map((n) => planByNoteIdRef.current.get(n.id))
      .filter((p): p is DrumNotePlan => Boolean(p));

    if (activePlans.length === 0) {
      const labels = snap.activeNotes
        .slice(0, 3)
        .map((n) => {
          const meta = DRUM_PIECE_META[midiToDrumPiece(n.midi)];
          return activeIsZh ? meta.labelZh : meta.shortLabel;
        })
        .join(' + ');
      setActiveHud({
        piecesText: labels,
        stickingText: '—',
        badgeText: '',
        isAccent: false,
        isGhost: false,
      });
      return;
    }

    const uniquePieces = Array.from(new Set(activePlans.map((p) => p.piece)));
    const piecesText = uniquePieces
      .slice(0, 3)
      .map((piece) => {
        const meta = DRUM_PIECE_META[piece];
        return activeIsZh ? meta.labelZh : meta.shortLabel;
      })
      .join(' + ');
    const suffix = uniquePieces.length > 3 ? ` +${uniquePieces.length - 3}` : '';
    const stickingText = Array.from(new Set(activePlans.map((p) => p.limb))).join('·');
    const isAccent = activePlans.some((p) => p.isAccent || p.articulation === 'accent');
    const isGhost = activePlans.every((p) => p.isGhost || p.articulation === 'ghost');
    const hasOpenHat = activePlans.some((p) => p.piece === 'hihat-open');
    const badgeText = isAccent
      ? activeDt.accentTag
      : isGhost
        ? activeDt.ghostTag
        : hasOpenHat
          ? activeDt.openHatTag
          : '';

    setActiveHud({
      piecesText: `${piecesText}${suffix}`,
      stickingText,
      badgeText,
      isAccent,
      isGhost,
    });
  }, []);

  // Main Drum PlaybackEngine lifecycle
  useEffect(() => {
    const engine = new PlaybackEngine();
    engineRef.current = engine;
    engine.setSettings(toEngineSettings(settingsRef.current));
    engine.setClockSource({
      getCurrentTime: () => drumAudio.getCurrentTime(),
      getOutputLatencySec: () => drumAudio.getOutputLatencySec(),
      isRunning: () => drumAudio.isRunning(),
    });
    engine.loadSong(song);

    clearAutoPlayTimer();
    clearAutoAdvanceTimer();
    autoPlayCancelledRef.current = false;
    setNeedsAudioUnlock(false);
    setLoopA(null);
    setLoopB(null);
    lastHudKeyRef.current = '';
    setActiveHud(null);

    void drumAudio.ensureReady();

    let lastSheetUpdateMs = 0;
    let lastMediaLang: AppLanguage | null = null;
    let cachedMediaTitle = '';
    let cachedMediaArtist = '';
    let cachedMediaAlbum = '';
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
        autoPlayCancelledRef.current = true;
        void drumAudio.ensureReady().then(() => {
          const cur = engineRef.current;
          if (!cur || cur.getSnapshot().isPlaying) return;
          cur.resetClockTracker();
          cur.play();
          const bg = backingEngineRef.current;
          if (bg && settingsRef.current.backingEnabled) {
            bg.resetClockTracker();
            bg.seekBeat(cur.getSnapshot().currentBeat);
            bg.play();
          }
        });
      },
      onPause: () => {
        clearAutoPlayTimer();
        clearAutoAdvanceTimer();
        pendingPlayRef.current = false;
        engineRef.current?.pause();
        stopBackingAudio();
        drumAudio.stopAll();
        metronomeAudio.stopAll();
      },
      onSeekTo: (seconds: number) => {
        clearAutoPlayTimer();
        clearAutoAdvanceTimer();
        autoPlayCancelledRef.current = true;
        engineRef.current?.seekTimeSec(seconds);
        backingEngineRef.current?.seekTimeSec(seconds);
      },
    };
    const mediaHandlersNoStep = { ...baseMediaHandlers };
    const mediaHandlersWithStep = {
      ...baseMediaHandlers,
      onPrev: () => playlistRef.current?.onPrev(),
      onNext: () => playlistRef.current?.onNext(),
    };

    const unsubSnap = engine.subscribe((snap) => {
      snapshotRef.current = snap;
      sceneWakeRef.current?.();
      ribbonWakeRef.current?.();
      syncDomFromSnapshot(snap);
      playTracker.tick(snap.isPlaying, snap.currentTimeSec, snap.totalTimeSec, performance.now() / 1000);

      const a = loopARef.current;
      const b = loopBRef.current;
      if (snap.isPlaying && a !== null && b !== null && b > a + 0.1) {
        if (snap.currentBeat >= b - 0.02) {
          engine.seekBeat(a);
          backingEngineRef.current?.seekBeat(a);
          return;
        }
      }

      // Stop backing engine cleanly when drum song finishes
      if (!snap.isPlaying && backingEngineRef.current?.getSnapshot().isPlaying) {
        backingEngineRef.current.pause();
        try {
          pianoAudio.stopAll();
        } catch {
          // ignore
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

      const activeLang = langRef.current;
      const canStep = Boolean(playlistRef.current?.canStep);
      const nowMs = performance.now();
      const elapsedSec =
        lastMediaPushMs >= 0 ? Math.max(0, (nowMs - lastMediaPushMs) / 1000) : 0;
      const expectedTimeSec =
        lastMediaPlaying && snap.isPlaying
          ? lastMediaTimeSec + elapsedSec
          : lastMediaTimeSec;
      const mediaJumped =
        lastMediaPushMs >= 0 &&
        (Math.abs(snap.currentTimeSec - expectedTimeSec) > 1.2 ||
          snap.currentTimeSec < lastMediaTimeSec - 0.1);
      const shouldPushMedia =
        lastMediaPushMs < 0 ||
        snap.isPlaying !== lastMediaPlaying ||
        activeLang !== lastMediaLang ||
        canStep !== lastMediaCanStep ||
        Math.abs(snap.totalTimeSec - lastMediaDuration) > 0.05 ||
        mediaJumped ||
        (snap.isPlaying && nowMs - lastMediaPushMs >= 10000);
      if (shouldPushMedia) {
        const cachedLoc = getCachedLocalizedCatalog(activeLang, 'drums');
        if (activeLang !== lastMediaLang) {
          lastMediaLang = activeLang;
          const activeDt = getUiText(activeLang).drums;
          cachedMediaAlbum = `PianoVis · ${activeDt.instrumentDrums}`;
        }
        cachedMediaTitle = resolveLocalizedSongTitle(song, activeLang, cachedLoc);
        cachedMediaArtist = resolveLocalizedSongComposer(song.id, song.composer, activeLang, cachedLoc);
        lastMediaPlaying = snap.isPlaying;
        lastMediaCanStep = canStep;
        lastMediaDuration = snap.totalTimeSec;
        lastMediaTimeSec = snap.currentTimeSec;
        lastMediaPushMs = nowMs;
        webMediaSession.update(
          {
            title: cachedMediaTitle,
            artist: cachedMediaArtist,
            album: cachedMediaAlbum,
            isPlaying: snap.isPlaying,
            currentTimeSec: snap.currentTimeSec,
            totalTimeSec: snap.totalTimeSec,
            canStep,
          },
          canStep ? mediaHandlersWithStep : mediaHandlersNoStep,
        );
      }
    });

    const unsubNoteOn = engine.onNoteOn((note, when) => {
      const plan = planByNoteIdRef.current.get(note.id);
      const piece = plan?.piece ?? midiToDrumPiece(note.midi);
      drumAudio.noteOn(note.midi, note.velocity, note.id, when, {
        piece,
        limb: plan?.limb,
        articulation: plan?.articulation,
        hihatOpenness: plan?.hihatOpenness,
      });
    });

    const unsubNoteOff = engine.onNoteOff((note, when) => {
      drumAudio.noteOff(note.midi, note.id, when);
    });

    const unsubCancel = engine.onCancelScheduled(() => {
      drumAudio.stopAll();
      metronomeAudio.stopAll();
      try {
        pianoAudio.stopAll();
      } catch {
        // ignore
      }
    });

    const unsubMetro = engine.onMetronomeBeat((isAccent, _beatNum, when) => {
      if (!settingsRef.current.metronomeEnabled) return;
      metronomeAudio.playBeat(
        isAccent,
        Math.max(0.2, settingsRef.current.volume * 0.72),
        when,
      );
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
          engine.resetClockTracker();
          engine.play();
          const bg = backingEngineRef.current;
          if (bg && settingsRef.current.backingEnabled) {
            bg.resetClockTracker();
            bg.seekBeat(0);
            bg.play();
          }
        } else {
          latest.onSongEnded();
        }
      }, delayMs);
    });

    return () => {
      clearAutoPlayTimer();
      clearAutoAdvanceTimer();
      playTracker.dispose(performance.now() / 1000);
      webMediaSession.clear();
      pendingPlayRef.current = false;
      for (const id of manualHitTimersRef.current) window.clearTimeout(id);
      manualHitTimersRef.current = [];
      unsubSnap();
      unsubNoteOn();
      unsubNoteOff();
      unsubCancel();
      unsubMetro();
      unsubEnded();
      engine.dispose();
      engineRef.current = null;
      backingEngineRef.current?.dispose();
      backingEngineRef.current = null;
      try {
        drumAudio.stopAll();
      } catch {
        // ignore
      }
      try {
        pianoAudio.stopAll();
      } catch {
        // ignore
      }
      try {
        metronomeAudio.stopAll();
      } catch {
        // ignore
      }
    };
  }, [song, syncDomFromSnapshot, clearAutoPlayTimer, clearAutoAdvanceTimer]);

  // Sync settings to both main and backing engines
  useEffect(() => {
    const engSettings = toEngineSettings(settings);
    engineRef.current?.setSettings(engSettings);
    backingEngineRef.current?.setSettings({
      ...engSettings,
      metronomeEnabled: false,
      volume: settings.backingVolume,
    });
    if (settings.mode === 'sheet') {
      setSheetSnapshot(snapshotRef.current);
    }
  }, [settings]);

  useEffect(() => {
    syncDomFromSnapshot(snapshotRef.current);
  }, [lang, syncDomFromSnapshot]);

  // Keep drum & backing audio playing seamlessly in background tabs; resync visual rAF on return.
  useEffect(() => {
    const handleVisibility = () => {
      if (!document.hidden) {
        engineRef.current?.resumeVisualLoop();
        backingEngineRef.current?.resumeVisualLoop();
        if (!drumAudio.isRunning()) {
          void drumAudio.ensureReady().then(() => {
            engineRef.current?.resetClockTracker();
            backingEngineRef.current?.resetClockTracker();
          });
        }
        if (hasBackingTrack && settingsRef.current.backingEnabled && !pianoAudio.isAudioRunning()) {
          void pianoAudio.recoverAfterBackground({ fromGesture: false });
        }
      }
    };
    const handlePageShow = () => {
      engineRef.current?.resumeVisualLoop();
      backingEngineRef.current?.resumeVisualLoop();
      void drumAudio.ensureReady().then(() => {
        engineRef.current?.resetClockTracker();
        backingEngineRef.current?.resetClockTracker();
      });
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pageshow', handlePageShow);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [hasBackingTrack]);

  const ensureAudioAndPlay = useCallback(
    async (opts?: { isAutoPlay?: boolean }) => {
      const engine = engineRef.current;
      if (!engine) return;
      pendingPlayRef.current = true;
      try {
        await drumAudio.ensureReady();
        await drumAudio.awaitSamplesReady(700);
        const sharedCtx = drumAudio.getAudioContext();
        const sharedDest = drumAudio.getMasterDestination();
        if (sharedCtx) {
          metronomeAudio.ensureStarted(sharedCtx, sharedDest ?? null);
        } else {
          metronomeAudio.ensureStarted();
        }
        if (hasBackingTrack && settingsRef.current.backingEnabled) {
          pianoAudio.setVolume(settingsRef.current.backingVolume);
          void pianoAudio.recoverAfterBackground({ fromGesture: !opts?.isAutoPlay });
        }
      } catch {
        // ignore
      }
      if (!pendingPlayRef.current || engineRef.current !== engine) return;
      pendingPlayRef.current = false;
      if (!drumAudio.isRunning()) {
        setNeedsAudioUnlock(true);
        if (opts?.isAutoPlay) {
          return;
        }
      } else {
        setNeedsAudioUnlock(false);
      }
      engine.resetClockTracker();
      const snap = engine.getSnapshot();
      const targetBeat = snap.currentBeat >= snap.totalBeats - 0.05 ? 0 : snap.currentBeat;
      if (targetBeat === 0 && snap.currentBeat > 0) {
        engine.seekBeat(0);
      }
      engine.play();

      const bg = backingEngineRef.current;
      if (bg && settingsRef.current.backingEnabled) {
        bg.resetClockTracker();
        bg.seekBeat(targetBeat);
        bg.play();
      }
    },
    [hasBackingTrack],
  );

  // Auto-play 500ms after stage mounts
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
    clearAutoAdvanceTimer();
    autoPlayCancelledRef.current = true;
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.getSnapshot().isPlaying) {
      pendingPlayRef.current = false;
      engine.pause();
      stopBackingAudio();
      drumAudio.stopAll();
      metronomeAudio.stopAll();
    } else {
      void ensureAudioAndPlay();
    }
  }, [clearAutoPlayTimer, clearAutoAdvanceTimer, ensureAudioAndPlay, stopBackingAudio]);

  const handleRestart = useCallback(() => {
    clearAutoPlayTimer();
    clearAutoAdvanceTimer();
    autoPlayCancelledRef.current = true;
    const engine = engineRef.current;
    if (!engine) return;
    const wasPlaying = engine.getSnapshot().isPlaying;
    const targetBeat =
      loopARef.current !== null && loopBRef.current !== null ? loopARef.current : 0;
    engine.seekBeat(targetBeat);
    backingEngineRef.current?.seekBeat(targetBeat);
    if (!wasPlaying) {
      void ensureAudioAndPlay();
    }
  }, [clearAutoPlayTimer, clearAutoAdvanceTimer, ensureAudioAndPlay]);

  const handleSeekBeat = useCallback(
    (beat: number) => {
      clearAutoPlayTimer();
      clearAutoAdvanceTimer();
      autoPlayCancelledRef.current = true;
      engineRef.current?.seekBeat(beat);
      backingEngineRef.current?.seekBeat(beat);
      if (settingsRef.current.mode === 'sheet') {
        setSheetSnapshot(snapshotRef.current);
      }
    },
    [clearAutoPlayTimer, clearAutoAdvanceTimer],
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
      const endBeat = curBeat > loopA + 0.25 ? curBeat : Math.min(song.totalBeats, loopA + 8);
      setLoopB(endBeat);
      engineRef.current?.seekBeat(loopA);
      backingEngineRef.current?.seekBeat(loopA);
    } else {
      setLoopA(null);
      setLoopB(null);
    }
  }, [loopA, loopB, song.totalBeats]);

  const handleBack = useCallback(() => {
    clearAutoPlayTimer();
    clearAutoAdvanceTimer();
    autoPlayCancelledRef.current = true;
    pendingPlayRef.current = false;
    engineRef.current?.pause();
    stopBackingAudio();
    try {
      drumAudio.stopAll();
      metronomeAudio.stopAll();
    } catch {
      // ignore
    }
    onBackHome();
  }, [clearAutoPlayTimer, clearAutoAdvanceTimer, onBackHome, stopBackingAudio]);

  const triggerManualHit = useCallback(
    (midi: number, piece: DrumPieceId, velocity: number, limb?: DrumLimb) => {
      const resolvedLimb = limb ?? DRUM_PIECE_META[piece]?.defaultLimb ?? 'RH';
      void drumAudio.ensureReady();
      drumAudio.noteOn(midi, velocity, `manual-${piece}-${Date.now()}`, undefined, {
        piece,
        limb: resolvedLimb,
      });
      stageRef.current?.triggerHit(piece, velocity, resolvedLimb);

      const hit: ManualDrumHit = {
        midi,
        piece,
        limb: resolvedLimb,
        velocity,
        triggeredAtMs: performance.now(),
      };
      setManualActiveHits((prev) => [...prev.slice(-7), hit]);
      const timerId = window.setTimeout(() => {
        setManualActiveHits((prev) => prev.filter((item) => item !== hit));
      }, 240);
      manualHitTimersRef.current.push(timerId);
    },
    [],
  );

  const handleUserDrumHit = useCallback(
    (midi: number, piece: DrumPieceId, velocity: number) => {
      triggerManualHit(midi, piece, velocity);
    },
    [triggerManualHit],
  );

  // Keyboard shortcuts (e.code for CJK IME compatibility)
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
      if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.keyCode === 229) return;
      if (isInputFocused(e.target)) return;

      if (e.key === 'Escape') {
        if (drawerOpen) setDrawerOpen(false);
        if (infoOpen) setInfoOpen(false);
        if (playlistOpen) setPlaylistOpen(false);
        return;
      }

      if ((e.code === 'BracketLeft' || e.code === 'BracketRight') && !e.repeat) {
        const p = playlistRef.current;
        if (p?.canStep) {
          e.preventDefault();
          clearAutoAdvanceTimer();
          if (e.code === 'BracketLeft') p.onPrev();
          else p.onNext();
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const step = e.shiftKey ? 4 : 2;
        const delta = e.key === 'ArrowRight' ? step : -step;
        handleSeekBeat(
          Math.max(0, Math.min(song.totalBeats, snapshotRef.current.currentBeat + delta)),
        );
        return;
      }

      if (e.key >= '1' && e.key <= '5' && !e.shiftKey) {
        const preset = CAMERA_PRESET_KEYS[Number(e.key) - 1];
        if (preset) {
          e.preventDefault();
          onUpdateSettings({ cameraPreset: preset });
          handleResetCamera();
        }
        return;
      }

      const mapped = DRUM_KEYCODE_MAP[e.code];
      if (mapped && !e.repeat) {
        const piece = midiToDrumPiece(mapped.midi);
        const velocity = e.shiftKey ? 0.96 : 0.82;
        triggerManualHit(mapped.midi, piece, velocity, mapped.limb);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    drawerOpen,
    infoOpen,
    playlistOpen,
    clearAutoAdvanceTimer,
    song.totalBeats,
    handleTogglePlay,
    handleSeekBeat,
    handleResetCamera,
    onUpdateSettings,
    triggerManualHit,
  ]);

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

  const handleCloseInfo = useCallback(() => {
    startTransition(() => setInfoOpen(false));
  }, []);

  const handleCloseDrawer = useCallback(() => {
    startTransition(() => setDrawerOpen(false));
  }, []);

  const handleClosePlaylist = useCallback(() => {
    startTransition(() => setPlaylistOpen(false));
  }, []);

  const guardedPlaylist = useMemo<VisualizerPlaylistControls | undefined>(() => {
    if (!playlist) return undefined;
    return {
      ...playlist,
      onPrev: () => {
        clearAutoAdvanceTimer();
        playlist.onPrev();
      },
      onNext: () => {
        clearAutoAdvanceTimer();
        playlist.onNext();
      },
      onSelectComposerSong: (item) => {
        if (item.id === song.id || !playlist.onSelectComposerSong) return;
        clearAutoPlayTimer();
        clearAutoAdvanceTimer();
        engineRef.current?.pause();
        playlist.onSelectComposerSong(item);
      },
      onSelectIndex: (idx: number) => {
        clearAutoAdvanceTimer();
        playlist.onSelectIndex(idx);
      },
    };
  }, [playlist, song.id, clearAutoPlayTimer, clearAutoAdvanceTimer]);

  const enMetaOverride = useMemo(() => {
    const entry = drumMetaEn?.[song.id];
    if (!entry) return undefined;
    return {
      detailedIntro: entry.detailedIntroEn,
      practiceTips: entry.practiceTipsEn,
    };
  }, [drumMetaEn, song.id]);

  const handleControlBarUpdateSettings = useCallback(
    (patch: Partial<VisualizerSettings>) => {
      const drumPatch: Partial<DrumVisualizerSettings> = {};
      if (patch.tempoScale !== undefined) drumPatch.tempoScale = patch.tempoScale;
      if (patch.metronomeEnabled !== undefined) {
        drumPatch.metronomeEnabled = patch.metronomeEnabled;
      }
      if (patch.volume !== undefined) drumPatch.volume = patch.volume;
      if (Object.keys(drumPatch).length > 0) {
        onUpdateSettings(drumPatch);
      }
    },
    [onUpdateSettings],
  );

  const handleSelectCamera = useCallback(
    (value: string) => {
      onUpdateSettings({ cameraPreset: value as DrumCameraPreset });
    },
    [onUpdateSettings],
  );

  const controlBarSettings = useMemo(() => toEngineSettings(settings), [settings]);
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
    (midi: number) => {
      const meta = DRUM_PIECE_META[midiToDrumPiece(midi)];
      return isZh ? meta.labelZh : meta.shortLabel;
    },
    [isZh],
  );

  const backingBadgeText = useMemo(() => {
    if (!hasBackingTrack) return undefined;
    if (backingStatus === 'loading') {
      return dt.backingLoading;
    }
    return settings.backingEnabled ? dt.backingOn : dt.backingOff;
  }, [hasBackingTrack, backingStatus, settings.backingEnabled, dt]);

  const localizedCatalog = useLocalizedCatalog(lang, 'drums');
  const displaySongTitle = resolveLocalizedSongTitle(song, lang, localizedCatalog);
  const displayComposer = resolveLocalizedSongComposer(song.id, song.composer, lang, localizedCatalog);
  const tempoMarkingText = useMemo(
    () => formatTempoMarking(song.tempoMarking, lang),
    [song.tempoMarking, lang],
  );
  const initialMeasureText = formatMeasureBeat(
    initialSnapshot.currentMeasure,
    initialSnapshot.currentBeatInMeasure,
    beatUnitFactor,
    lang,
  );
  const initialDynamic = initialSnapshot.currentDynamic;
  const initialDynamicLabel = dynamicToLabel(initialDynamic, lang);

  return (
    <div className="visualizer-page drum-visualizer-page">
      {/* Top Concert HUD Bar */}
      <header className="hud-bar">
        <div className="hud-left">
          <button
            type="button"
            className="btn-back"
            onClick={handleBack}
            title={dt.backToDrumLibrary}
          >
            <ArrowLeft size={16} />
            <span>{dt.backToDrumLibrary}</span>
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

        <div
          className="hud-badges"
          aria-label={t.visualizer.rhythmStatusAria}
        >
          <span
            className="hud-badge hud-badge-key"
            title={t.visualizer.percussionTitle}
          >
            {t.visualizer.clefShort} <strong>{t.visualizer.percussionLabel}</strong>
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
              {' '}
              · {tempoMarkingText}
            </span>
          </span>
          <span
            ref={measureBadgeRef}
            className="hud-badge hud-badge-measure"
            title={initialMeasureText}
          >
            {initialMeasureText}
          </span>
          <span
            ref={dynamicBadgeRef}
            className={`hud-badge hud-badge-dynamic dyn-${initialDynamic}`}
            title={initialDynamicLabel}
          >
            {initialDynamicLabel}
          </span>
          {hasBackingTrack && (
            <button
              type="button"
              onClick={() => {
                const nextEnabled = !settings.backingEnabled;
                if (nextEnabled) {
                  void pianoAudio.recoverAfterBackground({ fromGesture: true });
                }
                onUpdateSettings({ backingEnabled: nextEnabled });
              }}
              className="hud-badge"
              title={
                settings.backingEnabled
                  ? dt.backingToggleMuteTitle
                  : dt.backingToggleEnableTitle
              }
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                cursor: 'pointer',
                border: settings.backingEnabled
                  ? '1px solid rgba(245, 158, 11, 0.48)'
                  : '1px solid rgba(148, 163, 184, 0.25)',
                background: settings.backingEnabled
                  ? 'rgba(245, 158, 11, 0.16)'
                  : 'rgba(148, 163, 184, 0.08)',
                color: settings.backingEnabled ? '#f59e0b' : 'inherit',
                fontWeight: 700,
              }}
            >
              <Music2 size={11} />
              <span>
                {settings.backingEnabled ? dt.backingShort : dt.drumsOnlyShort}
              </span>
            </button>
          )}
        </div>

        <div className="hud-right">
          <div
            className="mode-toggle"
            role="tablist"
            aria-label={t.visualizer.viewModeAria}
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
              <span>{dt.modeStage}</span>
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
              <span>{dt.modeSheet}</span>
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
            style={{ height: '58%', minHeight: 280, maxHeight: '68vh', padding: '8px 14px 6px' }}
            aria-label={t.sheet.drumSheetAria(displaySongTitle)}
          >
            <DrumSheetMusicView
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
          aria-label={t.visualizer.stageAriaDrums}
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

          {/* Live Drum HUD Pill */}
          <div className="stage-top-left-stack">
            {settings.mode === 'stage' && (
              <div
                className="guitar-live-hud-pill drum-live-hud-pill"
                aria-live="polite"
                aria-label={t.visualizer.liveStatusAria}
              >
                <span className="guitar-hud-note">
                  {activeHud ? activeHud.piecesText : '—'}
                </span>
                {activeHud && activeHud.badgeText && (
                  <span
                    className={`guitar-hud-rh ${activeHud.isAccent ? 'is-strum' : ''}`}
                    style={
                      activeHud.isGhost ? { opacity: 0.78 } : undefined
                    }
                  >
                    {activeHud.badgeText}
                  </span>
                )}
                <span className="guitar-hud-sep" aria-hidden="true" />
                <span className="guitar-hud-chip">
                  <strong>{activeHud ? activeHud.stickingText : 'R/L/RF/LF'}</strong>
                </span>
                <span className="guitar-hud-sep" aria-hidden="true" />
                <span ref={hudMeasureRef} className="guitar-hud-measure">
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

          {/* Top-Right POV Quick Switcher */}
          {settings.mode === 'stage' && (
            <div
              className="violin-pov-switcher"
              role="group"
              aria-label={t.visualizer.cameraPerspectiveAria}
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
                {dt.cameraChoices.find((c) => c.value === 'third-person')?.label ?? 'Stage'}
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
                {dt.cameraChoices.find((c) => c.value === 'first-person')?.label ?? 'POV'}
              </button>
            </div>
          )}

          {mountStage && (
            <DrumStage3D
              ref={stageRef}
              snapshot={initialSnapshot}
              snapshotRef={snapshotRef}
              wakeRef={sceneWakeRef}
              song={song}
              plans={plans}
              settings={settings}
              manualActiveHits={manualActiveHits}
              theme={theme}
              cameraResetNonce={cameraResetNonce}
              onCameraAdjusted={setCameraAdjusted}
              onUserDrumHit={handleUserDrumHit}
            />
          )}

          {settings.mode === 'stage' && settings.showNoteHighway && (
            <DrumSightReadRibbon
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
        instrument="drums"
        customCameraOptions={dt.cameraChoices}
        activeCameraValue={settings.cameraPreset}
        onSelectCamera={handleSelectCamera}
        loopA={loopA}
        loopB={loopB}
        onToggleLoop={handleToggleLoop}
        loopTitle={
          loopA === null
            ? dt.loopSetA
            : loopB === null
              ? dt.loopSetB
              : dt.loopClear
        }
        loopAriaLabel={dt.loopLabel}
        onTogglePlay={handleTogglePlay}
        onRestart={handleRestart}
        onSeekBeat={handleSeekBeat}
        onResetCamera={handleResetCamera}
        onUpdateSettings={handleControlBarUpdateSettings}
        playlist={guardedPlaylist}
        playlistOpen={playlistOpen}
        onTogglePlaylist={guardedPlaylist ? handleTogglePlaylist : undefined}
      />

      {/* Shared Slide-Over Playlist Drawer */}
      {guardedPlaylist && (
        <PlaylistDrawer
          open={playlistOpen}
          playlist={guardedPlaylist}
          onClose={handleClosePlaylist}
        />
      )}

      {/* Shared Song Info Drawer */}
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
        pitchRangeFormatter={pitchRangeFormatter}
        extraBadge={backingBadgeText}
        enMetaOverride={enMetaOverride}
      />

      {/* Drum Settings Drawer */}
      <DrumSettingsDrawer
        open={drawerOpen}
        settings={settings}
        hasBackingTrack={hasBackingTrack}
        cameraAdjusted={cameraAdjusted}
        onClose={handleCloseDrawer}
        onResetCamera={handleResetCamera}
        onUpdateSettings={onUpdateSettings}
      />
    </div>
  );
};

export default DrumVisualizerPage;
