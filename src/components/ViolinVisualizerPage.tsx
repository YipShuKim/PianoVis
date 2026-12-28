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
  type ManualViolinNote,
  type ViolinCameraPreset,
  type ViolinNotePlan,
  type ViolinSongDefinition,
  type ViolinStringIndex,
  type ViolinVisualizerSettings,
} from '../types/violin';
import { PlaybackEngine } from '../engine/playbackEngine';
import { webMediaSession } from '../utils/mediaSessionBridge';
import { createPlaybackProgressTracker } from '../utils/playHistory';
import { violinAudio } from '../audio/violinAudio';
import { metronomeAudio } from '../audio/metronomeAudio';
import {
  midiToViolinCandidates,
  planViolinPerformance,
} from '../utils/violinFingering';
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
import { useViolinMetaEn } from '../data/violin/violinMetaEnLoader';
import {
  dynamicToLabel,
  formatKeySignature,
  formatKeySignatureShort,
  formatTempoMarking,
  midiToNoteName,
} from '../utils/musicTheory';
import { ViolinStage3D } from './ViolinStage3D';
import { ViolinSheetMusicView } from './ViolinSheetMusicView';
import { ViolinSightReadRibbon } from './ViolinSightReadRibbon';
import { ViolinSettingsDrawer } from './ViolinSettingsDrawer';
import { ControlBar } from './ControlBar';
import { useFavorites } from './FavoriteButton';
import { SongInfoDrawer } from './SongInfoDrawer';
import { PlaylistDrawer } from './PlaylistDrawer';
import { FpsMonitorBadge } from './FpsMonitorBadge';
import { LanguageSelector } from './LanguageSelector';
import type { VisualizerPlaylistControls } from '../utils/playlistQueue';

export interface ViolinVisualizerPageProps {
  song: ViolinSongDefinition;
  settings: ViolinVisualizerSettings;
  onBackHome: () => void;
  onUpdateSettings: (patch: Partial<ViolinVisualizerSettings>) => void;
  playlist?: VisualizerPlaylistControls;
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
  const vis = getUiText(lang).visualizer;
  return measure === 0
    ? vis.pickupBeat(displayBeatNum)
    : vis.measureBeat(measure, displayBeatNum);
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
  playlist,
}) => {
  const { lang, theme, toggleTheme } = useAppPreferences();
  const violinMetaEn = useViolinMetaEn(lang);
  const t = getUiText(lang);
  const vt = t.violin;
  const langRef = useRef<AppLanguage>(lang);
  langRef.current = lang;

  const engineRef = useRef<PlaybackEngine | null>(null);
  const settingsRef = useRef<ViolinVisualizerSettings>(settings);
  settingsRef.current = settings;
  const playlistRef = useRef<VisualizerPlaylistControls | undefined>(playlist);
  playlistRef.current = playlist;
  const autoAdvanceTimerRef = useRef<number | null>(null);

  const plans = useMemo<ViolinNotePlan[]>(
    () =>
      song.violinPlans && song.violinPlans.length > 0
        ? song.violinPlans
        : planViolinPerformance(song.notes, {
            tempoBpm: song.bpm,
            category: song.violinCategory,
            timeSignature: song.timeSignature,
            timeSignatureChanges: song.timeSignatureChanges,
            pickupBeats: song.pickupBeats,
            sourceRepo: song.sourceRepo,
            bowingSource: song.bowingSource,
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
  const [infoView, setInfoView] = useState<'info' | 'composer'>('info');
  const { isFavorite, onToggleFavorite } = useFavorites('violin');
  const [playlistOpen, setPlaylistOpen] = useState(false);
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

  const lastHudMeasureRef = useRef<string>('');
  const lastHudDynTextRef = useRef<string>('');
  const lastHudDynClassRef = useRef<string>('');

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
          const vtNow = getUiText(langRef.current).violin;
          if (primaryPlan) {
            const isChord = activePlans.length >= 2;
            const stringText = isChord
              ? uniqueStrings.join('·')
              : `${primaryPlan.stringName} ${vtNow.stringLabel}`;
            const fingerText = isChord
              ? activePlans.map((p) => String(p.finger)).join('/')
              : primaryPlan.finger === 0
                ? vtNow.openString
                : `${primaryPlan.finger} ${vtNow.fingerLabel}`;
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
              stringText: `A ${vtNow.stringLabel}`,
              fingerText: vtNow.openString,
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
    clearAutoAdvanceTimer();
    autoPlayCancelledRef.current = false;
    setNeedsAudioUnlock(false);
    setLoopA(null);
    setLoopB(null);
    lastHudKeyRef.current = '';
    setActiveHud(null);

    // Warm violin samples & audio context during the 500 ms settle window
    void violinAudio.ensureReady();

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
        void violinAudio.ensureReady().then(() => {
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
        violinAudio.stopAll();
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
        const cachedLoc = getCachedLocalizedCatalog(activeLang, 'violin');
        if (activeLang !== lastMediaLang) {
          lastMediaLang = activeLang;
          const activeVt = getUiText(activeLang).violin;
          cachedMediaAlbum = `PianoVis · ${activeVt.instrumentViolin}`;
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
      const isSlurContinuation = Boolean(
        plan &&
          plan.slurGroupId !== undefined &&
          plan.bowStrokeStartBeat < note.startBeat - 1e-4,
      );
      violinAudio.noteOn(note.midi, note.velocity, scheduledWhen, {
        articulation: plan?.articulation,
        vibratoDepth: plan?.vibratoDepth,
        bowDirection: plan?.bowDirection,
        stringIndex: plan?.stringIndex,
        durationSec,
        chordSize: plan?.chordSize,
        isSlurContinuation,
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
  }, [song, syncDomFromSnapshot, clearAutoPlayTimer, clearAutoAdvanceTimer]);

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

  // Keep audio playing seamlessly in background tabs; resync visual rAF on return.
  useEffect(() => {
    const handleVisibility = () => {
      if (!document.hidden) {
        engineRef.current?.resumeVisualLoop();
        if (!violinAudio.isRunning()) {
          void violinAudio.ensureReady().then(() => {
            engineRef.current?.resetClockTracker();
          });
        }
      }
    };

    const handlePageShow = () => {
      engineRef.current?.resumeVisualLoop();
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
    clearAutoAdvanceTimer();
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
  }, [clearAutoPlayTimer, clearAutoAdvanceTimer, ensureAudioAndPlay]);

  const handleRestart = useCallback(() => {
    clearAutoPlayTimer();
    clearAutoAdvanceTimer();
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
    clearAutoAdvanceTimer();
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
  }, [clearAutoPlayTimer, clearAutoAdvanceTimer, onBackHome]);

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

  const enMetaOverride = useMemo(() => {
    const entry = violinMetaEn?.[song.id];
    if (!entry) return undefined;
    return {
      detailedIntro: entry.detailedIntroEn,
      practiceTips: entry.practiceTipsEn,
    };
  }, [violinMetaEn, song.id]);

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
    return t.guitar.chordBadgeCount(chordOnsets);
  }, [plans, t]);

  const localizedCatalog = useLocalizedCatalog(lang, 'violin');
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

          <LanguageSelector variant="hud" />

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
            aria-label={t.sheet.violinSheetAria(displaySongTitle)}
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
          aria-label={t.visualizer.stageAriaViolin}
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
                aria-label={t.visualizer.liveStatusAria}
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
                {vt.cameraChoices.find((c) => c.value === 'third-person')?.label ?? '3rd Person'}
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
                {vt.cameraChoices.find((c) => c.value === 'first-person')?.label ?? '1st Person'}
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

      {/* Slide-Over Violin Settings Drawer */}
      <ViolinSettingsDrawer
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

export default ViolinVisualizerPage;
