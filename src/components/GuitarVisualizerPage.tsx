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
} from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  type DynamicMarking,
  type KeySignature,
  type PlaybackSnapshot,
  type VisualizerSettings,
} from '../types/piano';
import {
  type GuitarCameraPreset,
  type GuitarNotePlan,
  type GuitarSheetMode,
  type GuitarSongDefinition,
  type GuitarStringIndex,
  type GuitarVisualizerSettings,
  type ManualGuitarNote,
} from '../types/guitar';
import { PlaybackEngine } from '../engine/playbackEngine';
import { webMediaSession } from '../utils/mediaSessionBridge';
import { createPlaybackProgressTracker } from '../utils/playHistory';
import { guitarAudio } from '../audio/guitarAudio';
import { metronomeAudio } from '../audio/metronomeAudio';
import {
  midiToGuitarCandidates,
  planGuitarPerformance,
} from '../utils/guitarFingering';
import {
  AppLanguage,
  getUiText,
  useAppPreferences,
} from '../i18n';
import {
  getCachedLocalizedCatalog,
  resolveLocalizedSongComposer,
  resolveLocalizedSongTitle,
  useLocalizedCatalog,
} from '../data/localizedCatalogLoader';
import { useGuitarMetaEn } from '../data/guitar/guitarMetaEnLoader';
import {
  dynamicToLabel,
  formatKeySignature,
  formatKeySignatureShort,
  formatTempoMarking,
  midiToNoteName,
} from '../utils/musicTheory';
import { GuitarStage3D } from './GuitarStage3D';
import { GuitarSheetMusicView } from './GuitarSheetMusicView';
import { GuitarSightReadRibbon } from './GuitarSightReadRibbon';
import { GuitarSettingsDrawer } from './GuitarSettingsDrawer';
import { ControlBar } from './ControlBar';
import { useFavorites } from './FavoriteButton';
import { SongInfoDrawer } from './SongInfoDrawer';
import { PlaylistDrawer } from './PlaylistDrawer';
import { FpsMonitorBadge } from './FpsMonitorBadge';
import { LanguageSelector } from './LanguageSelector';
import type { VisualizerPlaylistControls } from '../utils/playlistQueue';

export interface GuitarVisualizerPageProps {
  song: GuitarSongDefinition;
  settings: GuitarVisualizerSettings;
  onBackHome: () => void;
  onUpdateSettings: (patch: Partial<GuitarVisualizerSettings>) => void;
  playlist?: VisualizerPlaylistControls;
}

// Physical key codes -> E3 (52) .. G#4 (68); holding Shift drops one octave to E2 (40) .. G#3 (56).
const GUITAR_KEYCODE_MAP: Readonly<Record<string, number>> = {
  KeyA: 52, // E3
  KeyW: 53, // F3
  KeyS: 54, // F#3
  KeyE: 55, // G3
  KeyD: 56, // G#3
  KeyF: 57, // A3
  KeyT: 58, // A#3
  KeyG: 59, // B3
  KeyY: 60, // C4
  KeyH: 61, // C#4
  KeyU: 62, // D4
  KeyJ: 63, // D#4
  KeyK: 64, // E4
  KeyO: 65, // F4
  KeyL: 66, // F#4
  KeyP: 67, // G4
  Semicolon: 68, // G#4
};

const CAMERA_PRESET_KEYS: readonly GuitarCameraPreset[] = [
  'third-person',
  'first-person',
  'fretboard',
  'picking',
];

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
  'XX',
] as const;

function toEngineSettings(g: GuitarVisualizerSettings): VisualizerSettings {
  return {
    ...DEFAULT_SETTINGS,
    mode: g.mode === 'sheet' ? 'sheet' : 'waterfall',
    tempoScale: g.tempoScale,
    handMode: 'both',
    showDynamics: g.showDynamics,
    metronomeEnabled: g.metronomeEnabled,
    solfegeSystem: g.solfegeSystem,
    volume: g.volume,
  };
}

function createInitialSnapshot(
  song: GuitarSongDefinition,
  settings: GuitarVisualizerSettings,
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

function formatGuitarPitchForKey(midi: number, keySig: KeySignature): string {
  let preferFlats = keySig.sharps < 0;
  if (preferFlats && keySig.mode === 'minor') {
    const tonicPc = (((keySig.sharps * 7 + 9) % 12) + 12) % 12;
    const relPc = (((midi % 12) - tonicPc) % 12 + 12) % 12;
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

interface ActiveGuitarHudInfo {
  notesText: string;
  stringText: string;
  fretText: string;
  fingerText: string;
  rhLabel: string;
  isStrum: boolean;
  barreFret: number;
  chordCount: number;
}

export const GuitarVisualizerPage: React.FC<GuitarVisualizerPageProps> = ({
  song,
  settings,
  onBackHome,
  onUpdateSettings,
  playlist,
}) => {
  const { lang, theme, toggleTheme } = useAppPreferences();
  const guitarMetaEn = useGuitarMetaEn(lang);
  const t = getUiText(lang);
  const gt = t.guitar;
  const langRef = useRef<AppLanguage>(lang);
  langRef.current = lang;

  const engineRef = useRef<PlaybackEngine | null>(null);
  const settingsRef = useRef<GuitarVisualizerSettings>(settings);
  settingsRef.current = settings;
  const playlistRef = useRef<VisualizerPlaylistControls | undefined>(playlist);
  playlistRef.current = playlist;
  const autoAdvanceTimerRef = useRef<number | null>(null);

  const plans = useMemo<GuitarNotePlan[]>(
    () =>
      song.guitarPlans && song.guitarPlans.length > 0
        ? song.guitarPlans
        : planGuitarPerformance(song.notes, {
            tempoBpm: song.bpm,
            category: song.guitarCategory,
          }),
    [song],
  );

  const planByNoteId = useMemo(() => {
    const map = new Map<string, GuitarNotePlan>();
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
  const [activeHud, setActiveHud] = useState<ActiveGuitarHudInfo | null>(null);
  const lastHudKeyRef = useRef<string>('');

  const [manualActiveNotes, setManualActiveNotes] = useState<ManualGuitarNote[]>([]);
  const heldKeysRef = useRef<Map<string, ManualGuitarNote>>(new Map());

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [infoView, setInfoView] = useState<'info' | 'composer'>('info');
  const { isFavorite, onToggleFavorite } = useFavorites('guitar');
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [cameraAdjusted, setCameraAdjusted] = useState(false);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);
  const [mountStage, setMountStage] = useState(false);
  const pendingPlayRef = useRef(false);
  const autoPlayTimerRef = useRef<number | null>(null);
  const autoPlayCancelledRef = useRef(false);
  const preserveTailOnLeaveRef = useRef(false);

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

  // A-B Loop state
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const loopARef = useRef<number | null>(null);
  const loopBRef = useRef<number | null>(null);
  loopARef.current = loopA;
  loopBRef.current = loopB;

  // Live DOM refs for zero-re-render 60fps HUD & progress updates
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

  useEffect(() => {
    guitarAudio.setMasterVolume(settings.volume);
  }, [settings.volume]);

  useEffect(() => {
    guitarAudio.setReverbMix(settings.reverbMix);
  }, [settings.reverbMix]);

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

    const sortedNotes = snap.activeNotes.slice().sort((a, b) => a.midi - b.midi);
    const activePlans = sortedNotes
      .map((n) => planByNoteIdRef.current.get(n.id))
      .filter((p): p is GuitarNotePlan => Boolean(p));
    const names = sortedNotes
      .slice(0, 4)
      .map((n) => formatGuitarPitchForKey(n.midi, keySigRef.current))
      .join(' + ');
    const suffix = sortedNotes.length > 4 ? ` +${sortedNotes.length - 4}` : '';
    const gtNow = getUiText(langRef.current).guitar;

    if (activePlans.length === 0) {
      setActiveHud({
        notesText: `${names}${suffix}`,
        stringText: 'E6–e1',
        fretText: '—',
        fingerText: '—',
        rhLabel: 'p',
        isStrum: false,
        barreFret: 0,
        chordCount: sortedNotes.length,
      });
      return;
    }

    const byString = activePlans.slice().sort((a, b) => a.stringIndex - b.stringIndex);
    const isChord = byString.length >= 2;
    const barreFret = byString.reduce((acc, p) => Math.max(acc, p.barreFret ?? 0), 0);
    const strumPlan = byString.find(
      (p) =>
        p.strumDirection ||
        p.rightHandFinger === 'strum-down' ||
        p.rightHandFinger === 'strum-up',
    );
    const isStrum = Boolean(strumPlan);
    const rhLabel = strumPlan
      ? (strumPlan.strumDirection === 'up' || strumPlan.rightHandFinger === 'strum-up')
        ? `↑ ${gtNow.strumUp}`
        : `↓ ${gtNow.strumDown}`
      : byString
          .slice(0, 4)
          .map((p) => p.rightHandFinger)
          .join('');
    const primary = byString[byString.length - 1];
    const stringText = isChord
      ? byString.map((p) => p.stringName).join('·')
      : `${primary.stringName}`;
    const fretText = isChord
      ? `${byString.map((p) => p.fret).join('/')}`
      : gtNow.fretLabel(primary.fret);
    const fingerText = isChord
      ? byString.map((p) => p.finger).join('/')
      : primary.finger === 0
        ? gtNow.openString
        : `${primary.finger} ${gtNow.fingerLabel}`;

    setActiveHud({
      notesText: `${names}${suffix}`,
      stringText,
      fretText,
      fingerText,
      rhLabel,
      isStrum,
      barreFret,
      chordCount: Math.max(sortedNotes.length, primary.chordSize ?? 1),
    });
  }, []);

  // Create & wire PlaybackEngine for this song
  useEffect(() => {
    const engine = new PlaybackEngine();
    engineRef.current = engine;
    engine.setSettings(toEngineSettings(settingsRef.current));
    engine.setClockSource({
      getCurrentTime: () => guitarAudio.getCurrentTime(),
      getOutputLatencySec: () => guitarAudio.getOutputLatencySec(),
      isRunning: () => guitarAudio.isRunning(),
    });
    engine.loadSong(song);

    clearAutoPlayTimer();
    clearAutoAdvanceTimer();
    autoPlayCancelledRef.current = false;
    preserveTailOnLeaveRef.current = false;
    setNeedsAudioUnlock(false);
    setLoopA(null);
    setLoopB(null);
    lastHudKeyRef.current = '';
    setActiveHud(null);

    void guitarAudio.ensureReady();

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
        void guitarAudio.ensureReady().then(() => {
          const cur = engineRef.current;
          if (!cur || cur.getSnapshot().isPlaying) return;
          cur.resetClockTracker();
          cur.play();
        });
      },
      onPause: () => {
        clearAutoPlayTimer();
        clearAutoAdvanceTimer();
        pendingPlayRef.current = false;
        engineRef.current?.pause();
        guitarAudio.stopAll();
        metronomeAudio.stopAll();
      },
      onSeekTo: (seconds: number) => {
        clearAutoPlayTimer();
        clearAutoAdvanceTimer();
        autoPlayCancelledRef.current = true;
        engineRef.current?.seekTimeSec(seconds);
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
        const cachedLoc = getCachedLocalizedCatalog(activeLang, 'guitar');
        if (activeLang !== lastMediaLang) {
          lastMediaLang = activeLang;
          const activeGt = getUiText(activeLang).guitar;
          cachedMediaAlbum = `PianoVis · ${activeGt.instrumentGuitar}`;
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
      const tempoScale = settingsRef.current.tempoScale || 1;
      const effectiveBpm = Math.max(1, song.bpm * tempoScale);
      const durationSec = (note.durationBeats / effectiveBpm) * 60;
      guitarAudio.noteOn(note.midi, note.velocity, when, {
        stringIndex: plan?.stringIndex,
        fret: plan?.fret,
        finger: plan?.finger,
        rightHandFinger: plan?.rightHandFinger,
        technique: plan?.technique,
        durationSec,
        durationBeats: note.durationBeats,
        bpm: song.bpm,
        tempoScale,
        chordSize: plan?.chordSize,
        chordRollOffsetMs: plan?.chordRollOffsetMs,
        strumDirection: plan?.strumDirection,
        vibratoDepth: plan?.vibratoDepth,
        plan,
      });
    });

    const unsubNoteOff = engine.onNoteOff((note, when) => {
      const plan = planByNoteIdRef.current.get(note.id);
      guitarAudio.noteOff(note.midi, when, plan?.stringIndex);
    });

    const unsubCancel = engine.onCancelScheduled(() => {
      if (preserveTailOnLeaveRef.current) {
        guitarAudio.releaseAllWithTail();
      } else {
        guitarAudio.cancelScheduled();
      }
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
      unsubSnap();
      unsubNoteOn();
      unsubNoteOff();
      unsubCancel();
      unsubMetro();
      unsubEnded();
      engine.dispose();
      engineRef.current = null;
      try {
        if (preserveTailOnLeaveRef.current) {
          guitarAudio.releaseAllWithTail();
        } else {
          guitarAudio.stopAll();
        }
      } catch {
        // Ignore cleanup errors
      }
      try {
        metronomeAudio.stopAll();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [song, syncDomFromSnapshot, clearAutoPlayTimer, clearAutoAdvanceTimer]);

  useEffect(() => {
    engineRef.current?.setSettings(toEngineSettings(settings));
    if (settings.mode === 'sheet') {
      setSheetSnapshot(snapshotRef.current);
    }
  }, [settings]);

  useEffect(() => {
    syncDomFromSnapshot(snapshotRef.current);
  }, [lang, syncDomFromSnapshot]);

  // Keep audio playing seamlessly in background tabs; resync visual rAF on return.
  useEffect(() => {
    const handleVisibility = () => {
      if (!document.hidden) {
        engineRef.current?.resumeVisualLoop();
        if (!guitarAudio.isRunning()) {
          void guitarAudio.ensureReady().then(() => {
            engineRef.current?.resetClockTracker();
          });
        }
      }
    };
    const handlePageShow = () => {
      engineRef.current?.resumeVisualLoop();
      void guitarAudio.ensureReady().then(() => {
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

  const ensureAudioAndPlay = useCallback(async (opts?: { isAutoPlay?: boolean }) => {
    const engine = engineRef.current;
    if (!engine) return;
    pendingPlayRef.current = true;
    try {
      await guitarAudio.ensureReady();
      await guitarAudio.awaitSamplesReady(700);
      const sharedCtx = guitarAudio.getAudioContext?.();
      const sharedLimiter = guitarAudio.getMasterLimiterInput?.();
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
    if (!guitarAudio.isRunning()) {
      setNeedsAudioUnlock(true);
      if (opts?.isAutoPlay) {
        return;
      }
    } else {
      preserveTailOnLeaveRef.current = false;
      setNeedsAudioUnlock(false);
    }
    engine.resetClockTracker();
    const snap = engine.getSnapshot();
    if (snap.currentBeat >= snap.totalBeats - 0.05) {
      engine.seekBeat(0);
    }
    engine.play();
  }, []);

  // Auto-play 500 ms after stage mounts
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
      guitarAudio.stopAll();
      metronomeAudio.stopAll();
    } else {
      void ensureAudioAndPlay();
    }
  }, [clearAutoPlayTimer, clearAutoAdvanceTimer, ensureAudioAndPlay]);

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
      if (curBeat > loopA + 0.25) {
        setLoopB(curBeat);
        engineRef.current?.seekBeat(loopA);
      } else {
        setLoopB(Math.min(song.totalBeats, loopA + 8));
        engineRef.current?.seekBeat(loopA);
      }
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
    preserveTailOnLeaveRef.current = true;
    engineRef.current?.pause();
    try {
      guitarAudio.releaseAllWithTail();
      metronomeAudio.stopAll();
    } catch {
      // ignore
    }
    onBackHome();
  }, [clearAutoPlayTimer, clearAutoAdvanceTimer, onBackHome]);

  // Direct 3D string/fret click-to-pluck & free-play callbacks
  const handleUserNoteOn = useCallback(
    (midi: number, stringIndex: GuitarStringIndex, velocity: number, fret?: number) => {
      void guitarAudio.ensureReady();
      guitarAudio.noteOn(midi, velocity, undefined, {
        stringIndex,
        fret,
        technique: 'free-stroke',
        durationSec: 2.2,
        dampOnRelease: true,
      });
      setManualActiveNotes((prev) => {
        if (prev.some((n) => n.midi === midi && n.stringIndex === stringIndex)) {
          return prev;
        }
        return [...prev, { midi, stringIndex, fret }];
      });
    },
    [],
  );

  const handleUserNoteOff = useCallback(
    (midi: number, stringIndex?: GuitarStringIndex) => {
      guitarAudio.noteOff(midi, undefined, stringIndex);
      setManualActiveNotes((prev) =>
        prev.filter((n) =>
          stringIndex !== undefined
            ? !(n.midi === midi && n.stringIndex === stringIndex)
            : n.midi !== midi,
        ),
      );
    },
    [],
  );

  // Keyboard shortcuts: Space, R, Arrows (2 beats / Shift: 4), 1-4 cameras, Esc, A-; free-play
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

      if (e.code === 'KeyR' && !e.shiftKey) {
        e.preventDefault();
        handleRestart();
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

      if (e.key >= '1' && e.key <= '4' && !e.shiftKey) {
        const preset = CAMERA_PRESET_KEYS[Number(e.key) - 1];
        if (preset) {
          e.preventDefault();
          onUpdateSettings({ cameraPreset: preset });
          handleResetCamera();
        }
        return;
      }

      const baseMidi = GUITAR_KEYCODE_MAP[e.code];
      if (baseMidi !== undefined && !e.repeat && !heldKeysRef.current.has(e.code)) {
        const mappedMidi = e.shiftKey ? baseMidi - 12 : baseMidi;
        const candidates = midiToGuitarCandidates(mappedMidi);
        const picked = candidates[0];
        const stringIndex: GuitarStringIndex = picked ? picked.stringIndex : 0;
        const fret = picked ? picked.fret : 0;
        heldKeysRef.current.set(e.code, { midi: mappedMidi, stringIndex, fret });
        handleUserNoteOn(mappedMidi, stringIndex, 0.78, fret);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const held = heldKeysRef.current.get(e.code);
      if (held) {
        heldKeysRef.current.delete(e.code);
        handleUserNoteOff(held.midi, held.stringIndex);
      }
    };

    const handleBlur = () => {
      for (const held of heldKeysRef.current.values()) {
        guitarAudio.noteOff(held.midi, undefined, held.stringIndex);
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
    playlistOpen,
    clearAutoAdvanceTimer,
    song.totalBeats,
    handleTogglePlay,
    handleRestart,
    handleSeekBeat,
    handleResetCamera,
    onUpdateSettings,
    handleUserNoteOn,
    handleUserNoteOff,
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

  const handleChangeSheetMode = useCallback(
    (sheetMode: GuitarSheetMode) => {
      onUpdateSettings({ sheetMode });
    },
    [onUpdateSettings],
  );

  const enMetaOverride = useMemo(() => {
    const entry = guitarMetaEn?.[song.id];
    if (!entry) return undefined;
    return {
      detailedIntro: entry.detailedIntroEn,
      practiceTips: entry.practiceTipsEn,
    };
  }, [guitarMetaEn, song.id]);

  const handleControlBarUpdateSettings = useCallback(
    (patch: Partial<VisualizerSettings>) => {
      const guitarPatch: Partial<GuitarVisualizerSettings> = {};
      if (patch.tempoScale !== undefined) guitarPatch.tempoScale = patch.tempoScale;
      if (patch.metronomeEnabled !== undefined) {
        guitarPatch.metronomeEnabled = patch.metronomeEnabled;
      }
      if (patch.volume !== undefined) guitarPatch.volume = patch.volume;
      if (Object.keys(guitarPatch).length > 0) {
        onUpdateSettings(guitarPatch);
      }
    },
    [onUpdateSettings],
  );

  const handleSelectCamera = useCallback(
    (value: string) => {
      onUpdateSettings({ cameraPreset: value as GuitarCameraPreset });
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
    (midi: number) => formatGuitarPitchForKey(midi, song.keySignature),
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
    return gt.chordBadgeCount(chordOnsets);
  }, [plans, gt]);

  const localizedCatalog = useLocalizedCatalog(lang, 'guitar');
  const displaySongTitle = resolveLocalizedSongTitle(song, lang, localizedCatalog);
  const displayComposer = resolveLocalizedSongComposer(song.id, song.composer, lang, localizedCatalog);
  const keyBadgeText = formatKeySignatureShort(song.keySignature, lang);
  const tempoMarkingText = useMemo(
    () => formatTempoMarking(song.tempoMarking, lang),
    [song.tempoMarking, lang],
  );
  const keySignatureFull = useMemo(
    () => formatKeySignature(song.keySignature, lang),
    [song.keySignature, lang],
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
    <div className="visualizer-page guitar-visualizer-page">
      {/* Top Concert HUD Bar */}
      <header className="hud-bar">
        <div className="hud-left">
          <button
            type="button"
            className="btn-back"
            onClick={handleBack}
            title={gt.backToGuitarLibrary}
          >
            <ArrowLeft size={16} />
            <span>{gt.backToGuitarLibrary}</span>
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
          aria-label={t.visualizer.musicTheoryAria}
        >
          <span
            className="hud-badge hud-badge-key"
            title={`${t.visualizer.keyShort} · ${keySignatureFull}`}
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
              <span>{gt.modeStage}</span>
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
              <span>{gt.modeSheet}</span>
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
            aria-label={t.sheet.guitarSheetAria(displaySongTitle)}
          >
            <GuitarSheetMusicView
              song={song}
              plans={plans}
              snapshot={sheetSnapshot}
              settings={settings}
              theme={theme}
              language={lang}
              onSeekBeat={handleSeekBeat}
              onChangeSheetMode={handleChangeSheetMode}
            />
          </section>
        )}

        <section
          className="stage-3d-pane"
          aria-label={t.visualizer.stageAriaGuitar}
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

          {/* Clean Live Guitar HUD Pill */}
          <div className="stage-top-left-stack">
            {settings.mode === 'stage' && (
              <div
                className="guitar-live-hud-pill"
                aria-live="polite"
                aria-label={t.visualizer.liveStatusAria}
              >
                <span className="guitar-hud-note">
                  {activeHud ? activeHud.notesText : '—'}
                </span>
                {activeHud && activeHud.barreFret > 0 && (
                  <span className="guitar-hud-chord-badge">
                    {gt.barreLabel(ROMAN_FRETS[activeHud.barreFret] ?? String(activeHud.barreFret))}
                  </span>
                )}
                {activeHud && activeHud.chordCount >= 3 && activeHud.barreFret === 0 && (
                  <span className="guitar-hud-chord-badge">
                    {gt.chordStrBadge(activeHud.chordCount)}
                  </span>
                )}
                <span className="guitar-hud-sep" aria-hidden="true" />
                <span className="guitar-hud-chip">
                  <strong>{activeHud ? activeHud.stringText : 'E6–e1'}</strong>
                </span>
                <span className="guitar-hud-chip">
                  {activeHud ? activeHud.fretText : '—'}
                </span>
                <span className="guitar-hud-chip">
                  {activeHud ? activeHud.fingerText : '—'}
                </span>
                <span
                  className={`guitar-hud-rh ${activeHud?.isStrum ? 'is-strum' : ''}`}
                >
                  {activeHud ? activeHud.rhLabel : 'p/i/m/a'}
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

          {/* Subtle Top-Right POV Quick Toggle (3rd Person / 1st Person) */}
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
                {gt.cameraChoices.find((c) => c.value === 'third-person')?.label ?? '3rd Person'}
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
                {gt.cameraChoices.find((c) => c.value === 'first-person')?.label ?? '1st Person'}
              </button>
            </div>
          )}

          {mountStage && (
            <GuitarStage3D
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
            <GuitarSightReadRibbon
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
        instrument="guitar"
        customCameraOptions={gt.cameraChoices}
        activeCameraValue={settings.cameraPreset}
        onSelectCamera={handleSelectCamera}
        loopA={loopA}
        loopB={loopB}
        onToggleLoop={handleToggleLoop}
        loopTitle={
          loopA === null ? gt.loopSetA : loopB === null ? gt.loopSetB : gt.loopClear
        }
        loopAriaLabel={gt.loopLabel}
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

      {/* Shared Slide-Over Song Info Drawer */}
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
        extraBadge={chordCountBadge}
        enMetaOverride={enMetaOverride}
      />

      {/* Slide-Over Guitar Settings Drawer */}
      <GuitarSettingsDrawer
        open={drawerOpen}
        settings={settings}
        cameraAdjusted={cameraAdjusted}
        onClose={handleCloseDrawer}
        onResetCamera={handleResetCamera}
        onUpdateSettings={onUpdateSettings}
      />
    </div>
  );
};

export default GuitarVisualizerPage;
