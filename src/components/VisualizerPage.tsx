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
import { formatComposerForLang } from '../data/songMetaEnLoader';
import {
  DynamicMarking,
  FingerNumber,
  KeySignature,
  NoteBadgeMode,
  NoteEvent,
  PlaybackSnapshot,
  SongDefinition,
  VisualizerSettings,
} from '../types/piano';
import { PlaybackEngine } from '../engine/playbackEngine';
import { pianoAudio } from '../audio/pianoAudio';
import { metronomeAudio } from '../audio/metronomeAudio';
import { solfegeVoiceAudio } from '../audio/solfegeVoiceAudio';
import { LeadMelodyNote } from '../utils/leadMelody';
import { PianoStage3D } from './PianoStage3D';
import { SheetMusicView } from './SheetMusicView';
import { ControlBar } from './ControlBar';
import { SettingsDrawer } from './SettingsDrawer';
import { SongInfoDrawer } from './SongInfoDrawer';
import { LyricsSolfegeBar } from './LyricsSolfegeBar';
import { FpsMonitorBadge } from './FpsMonitorBadge';
import {
  dynamicToLabelZh,
  formatKeySignatureBilingual,
  formatNoteBadgeText,
  formatTempoMarkingBilingual,
  MUSIC_TERM_LABELS,
  PEDAL_LABELS,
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
  currentDynamic: DynamicMarking;
  effectiveBpm: number;
  scorePedalActive: boolean;
  totalBeats: number;
  totalTimeSec: number;
}

interface StripItem {
  midi: number;
  finger: FingerNumber;
}

interface StripState {
  rh: StripItem[];
  lh: StripItem[];
  lingeringRh: boolean;
  lingeringLh: boolean;
}

function sameStripItems(a: StripItem[], b: StripItem[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].midi !== b[i].midi || a[i].finger !== b[i].finger) return false;
  }
  return true;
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

interface LiveNoteStripProps {
  song: SongDefinition;
  noteBadgeMode: NoteBadgeMode;
  keySignature: KeySignature;
  solfegeSystem: 'fixed' | 'movable';
  updaterRef: React.MutableRefObject<((activeNotes: NoteEvent[]) => void) | null>;
}

const LiveNoteStripInner: React.FC<LiveNoteStripProps> = ({
  song,
  noteBadgeMode,
  keySignature,
  solfegeSystem,
  updaterRef,
}) => {
  const [stripState, setStripState] = useState<StripState>({
    rh: [],
    lh: [],
    lingeringRh: false,
    lingeringLh: false,
  });
  const rhLingerRef = useRef<number | null>(null);
  const lhLingerRef = useRef<number | null>(null);
  const lastEmitTsRef = useRef<number>(0);

  useEffect(() => {
    if (rhLingerRef.current !== null) {
      window.clearTimeout(rhLingerRef.current);
      rhLingerRef.current = null;
    }
    if (lhLingerRef.current !== null) {
      window.clearTimeout(lhLingerRef.current);
      lhLingerRef.current = null;
    }
    lastEmitTsRef.current = 0;
    setStripState({ rh: [], lh: [], lingeringRh: false, lingeringLh: false });
  }, [song]);

  useEffect(() => {
    return () => {
      if (rhLingerRef.current !== null) window.clearTimeout(rhLingerRef.current);
      if (lhLingerRef.current !== null) window.clearTimeout(lhLingerRef.current);
    };
  }, []);

  useEffect(() => {
    const updateNotes = (activeNotes: NoteEvent[]) => {
      const now = performance.now();
      if (activeNotes.length > 0 && now - lastEmitTsRef.current < 75) {
        return;
      }

      const rhMap = new Map<number, FingerNumber>();
      const lhMap = new Map<number, FingerNumber>();
      for (let i = 0; i < activeNotes.length; i++) {
        const n = activeNotes[i];
        if (n.hand === 'right') {
          if (!rhMap.has(n.midi)) rhMap.set(n.midi, n.finger);
        } else {
          if (!lhMap.has(n.midi)) lhMap.set(n.midi, n.finger);
        }
      }
      const nextRh = [...rhMap.entries()]
        .sort((a, b) => a[0] - b[0])
        .slice(-5)
        .map(([midi, finger]) => ({ midi, finger }));
      const nextLh = [...lhMap.entries()]
        .sort((a, b) => a[0] - b[0])
        .slice(0, 5)
        .map(([midi, finger]) => ({ midi, finger }));

      let rhChanged = false;
      let lhChanged = false;

      if (nextRh.length > 0) {
        if (rhLingerRef.current !== null) {
          window.clearTimeout(rhLingerRef.current);
          rhLingerRef.current = null;
        }
        rhChanged = true;
      } else if (rhLingerRef.current === null) {
        rhLingerRef.current = window.setTimeout(() => {
          rhLingerRef.current = null;
          setStripState((prev) =>
            prev.rh.length === 0 && !prev.lingeringRh
              ? prev
              : { ...prev, rh: [], lingeringRh: false },
          );
        }, 220);
        rhChanged = true;
      }

      if (nextLh.length > 0) {
        if (lhLingerRef.current !== null) {
          window.clearTimeout(lhLingerRef.current);
          lhLingerRef.current = null;
        }
        lhChanged = true;
      } else if (lhLingerRef.current === null) {
        lhLingerRef.current = window.setTimeout(() => {
          lhLingerRef.current = null;
          setStripState((prev) =>
            prev.lh.length === 0 && !prev.lingeringLh
              ? prev
              : { ...prev, lh: [], lingeringLh: false },
          );
        }, 220);
        lhChanged = true;
      }

      if (!rhChanged && !lhChanged) return;

      lastEmitTsRef.current = now;
      setStripState((prev) => {
        let outRh = prev.rh;
        let outLingeringRh = prev.lingeringRh;
        let outLh = prev.lh;
        let outLingeringLh = prev.lingeringLh;
        let mutated = false;

        if (nextRh.length > 0) {
          if (!sameStripItems(prev.rh, nextRh) || prev.lingeringRh) {
            outRh = nextRh;
            outLingeringRh = false;
            mutated = true;
          }
        } else if (prev.rh.length > 0 && !prev.lingeringRh) {
          outLingeringRh = true;
          mutated = true;
        }

        if (nextLh.length > 0) {
          if (!sameStripItems(prev.lh, nextLh) || prev.lingeringLh) {
            outLh = nextLh;
            outLingeringLh = false;
            mutated = true;
          }
        } else if (prev.lh.length > 0 && !prev.lingeringLh) {
          outLingeringLh = true;
          mutated = true;
        }

        return mutated
          ? {
              rh: outRh,
              lh: outLh,
              lingeringRh: outLingeringRh,
              lingeringLh: outLingeringLh,
            }
          : prev;
      });
    };

    updaterRef.current = updateNotes;
    return () => {
      if (updaterRef.current === updateNotes) {
        updaterRef.current = null;
      }
    };
  }, [updaterRef]);

  const liveRhLabels = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (let i = 0; i < stripState.rh.length; i++) {
      const item = stripState.rh[i];
      const label = formatNoteBadgeText(
        item.midi,
        item.finger,
        noteBadgeMode,
        keySignature,
        solfegeSystem,
      );
      if (label && !seen.has(label)) {
        seen.add(label);
        out.push(label);
      }
    }
    return out;
  }, [stripState.rh, noteBadgeMode, keySignature, solfegeSystem]);

  const liveLhLabels = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (let i = 0; i < stripState.lh.length; i++) {
      const item = stripState.lh[i];
      const label = formatNoteBadgeText(
        item.midi,
        item.finger,
        noteBadgeMode,
        keySignature,
        solfegeSystem,
      );
      if (label && !seen.has(label)) {
        seen.add(label);
        out.push(label);
      }
    }
    return out;
  }, [stripState.lh, noteBadgeMode, keySignature, solfegeSystem]);

  if (liveRhLabels.length === 0 && liveLhLabels.length === 0) {
    return null;
  }

  return (
    <div className="live-note-strip" aria-live="off" aria-hidden="true">
      {liveLhLabels.length > 0 && (
        <div
          className={`live-note-group ${stripState.lingeringLh ? 'is-lingering' : ''}`}
        >
          {liveLhLabels.map((label) => (
            <span key={`lh-${label}`} className="live-note-pill is-lh">
              {label}
            </span>
          ))}
        </div>
      )}
      {liveLhLabels.length > 0 && liveRhLabels.length > 0 && (
        <span className="live-note-divider" />
      )}
      {liveRhLabels.length > 0 && (
        <div
          className={`live-note-group ${stripState.lingeringRh ? 'is-lingering' : ''}`}
        >
          {liveRhLabels.map((label) => (
            <span key={`rh-${label}`} className="live-note-pill is-rh">
              {label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

const LiveNoteStrip = React.memo(LiveNoteStripInner);

export const VisualizerPage: React.FC<VisualizerPageProps> = ({
  song,
  settings,
  onBackHome,
  onUpdateSettings,
}) => {
  const { lang, toggleLang, theme, toggleTheme } = useAppPreferences();
  const t = getUiText(lang);
  const langRef = useRef<AppLanguage>(lang);
  langRef.current = lang;
  const engineRef = useRef<PlaybackEngine | null>(null);
  const settingsRef = useRef<VisualizerSettings>(settings);
  settingsRef.current = settings;

  const heldKeysRef = useRef<Map<string, number>>(new Map());
  const autoPlayTimerRef = useRef<number | null>(null);
  const [manualActiveNotes, setManualActiveNotes] = useState<number[]>([]);
  const [shiftPedal, setShiftPedal] = useState(false);
  const [pointerPedal, setPointerPedal] = useState(false);
  const manualPedal = shiftPedal || pointerPedal;
  const manualPedalRef = useRef(manualPedal);
  manualPedalRef.current = manualPedal;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [cameraAdjusted, setCameraAdjusted] = useState(false);
  const [leadMelody, setLeadMelody] = useState<readonly LeadMelodyNote[]>([]);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(() =>
    pianoAudio.isAudioRunning(),
  );
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);
  const needsAudioUnlockRef = useRef(false);
  needsAudioUnlockRef.current = needsAudioUnlock;
  const autoStartCheckTimerRef = useRef<number | null>(null);
  const autoStartedByGestureTsRef = useRef<number>(0);

  const clearAutoStartCheckTimer = useCallback(() => {
    if (autoStartCheckTimerRef.current !== null) {
      window.clearTimeout(autoStartCheckTimerRef.current);
      autoStartCheckTimerRef.current = null;
    }
  }, []);

  const startPlaybackAfterUnlock = useCallback((engine: PlaybackEngine) => {
    if (engineRef.current !== engine) return;
    if (!needsAudioUnlockRef.current) return;
    needsAudioUnlockRef.current = false;
    setNeedsAudioUnlock(false);
    const snap = engine.getSnapshot();
    if (!snap.isPlaying) {
      autoStartedByGestureTsRef.current = performance.now();
      if (snap.currentBeat >= snap.totalBeats - 0.05) {
        engine.seekBeat(0);
      }
      engine.play();
    }
  }, []);

  const unlockAudioFromGesture = useCallback(
    (autoStartIfWaiting = true) => {
      const p = pianoAudio.ensureStarted();
      const ctx = pianoAudio.getAudioContext();
      metronomeAudio.ensureStarted(ctx ?? undefined);
      solfegeVoiceAudio.ensureStarted(ctx ?? undefined);

      const finish = () => {
        if (pianoAudio.isAudioRunning()) {
          setAudioUnlocked(true);
          if (autoStartIfWaiting && engineRef.current) {
            startPlaybackAfterUnlock(engineRef.current);
          }
        }
      };

      if (pianoAudio.isAudioRunning()) {
        finish();
      } else {
        void p.then(finish);
      }
    },
    [startPlaybackAfterUnlock],
  );

  const handleResetCamera = useCallback(() => {
    setCameraResetNonce((n) => n + 1);
  }, []);

  const initialSnapshot = useMemo(
    () => createInitialSnapshot(song, settings),
    // Rebuild initial fallback only when song changes; live frames flow via snapshotRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [song],
  );
  const snapshotRef = useRef<PlaybackSnapshot>(initialSnapshot);

  // Truly discrete UI state (updates only on play/pause, tempo, dynamic, pedal flip).
  const [uiState, setUiState] = useState<DiscreteUiState>(() => ({
    isPlaying: initialSnapshot.isPlaying,
    currentDynamic: initialSnapshot.currentDynamic,
    effectiveBpm: Math.round(initialSnapshot.effectiveBpm),
    scorePedalActive: initialSnapshot.pedalActive,
    totalBeats: initialSnapshot.totalBeats,
    totalTimeSec: initialSnapshot.totalTimeSec,
  }));

  // Separate throttled snapshot state used ONLY when sheet music view is mounted.
  const [sheetSnapshot, setSheetSnapshot] = useState<PlaybackSnapshot>(initialSnapshot);
  const lastSheetEmitTsRef = useRef<number>(0);
  const lastSheetActiveKeyRef = useRef<string>('');

  // Imperative DOM/child updaters to keep steady 60–120fps playback at near-zero React renders.
  const progressUpdaterRef = useRef<
    ((beat: number, timeSec: number, totalBeats: number) => void) | null
  >(null);
  const noteStripUpdaterRef = useRef<((activeNotes: NoteEvent[]) => void) | null>(null);
  const leadBeatUpdaterRef = useRef<((beat: number, timeSec: number) => void) | null>(null);
  const measureBadgeRef = useRef<HTMLSpanElement | null>(null);
  const velocityFillRef = useRef<HTMLDivElement | null>(null);
  const lastMeasureTextRef = useRef<string>('');
  const lastVelocityPctRef = useRef<number>(-1);

  const effectivePedalActive = uiState.scorePedalActive || manualPedal;
  const beatUnitFactor = song.timeSignature.denominator === 8 ? 2 : 1;
  const beatUnitFactorRef = useRef(beatUnitFactor);
  beatUnitFactorRef.current = beatUnitFactor;

  // Ensure snapshotRef always reflects manual sustain pedal state immediately
  useEffect(() => {
    const cur = snapshotRef.current;
    const mergedPedal = cur.pedalActive || manualPedal;
    if (mergedPedal !== cur.pedalActive) {
      snapshotRef.current = { ...cur, pedalActive: mergedPedal };
    }
  }, [manualPedal]);

  const clearAutoPlayTimer = useCallback(() => {
    if (autoPlayTimerRef.current !== null) {
      window.clearTimeout(autoPlayTimerRef.current);
      autoPlayTimerRef.current = null;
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

    const measureEl = measureBadgeRef.current;
    if (measureEl) {
      const text = formatMeasureBeat(
        next.currentMeasure,
        next.currentBeatInMeasure,
        beatUnitFactorRef.current,
        langRef.current,
      );
      if (text !== lastMeasureTextRef.current) {
        lastMeasureTextRef.current = text;
        measureEl.textContent = text;
      }
    }

    const velEl = velocityFillRef.current;
    if (velEl) {
      let peak = 0;
      const notes = next.activeNotes;
      for (let i = 0; i < notes.length; i++) {
        if (notes[i].velocity > peak) peak = notes[i].velocity;
      }
      const pct = notes.length === 0 ? 0 : Math.round(Math.min(1, peak) * 100);
      if (pct !== lastVelocityPctRef.current) {
        lastVelocityPctRef.current = pct;
        velEl.style.transform = `scaleX(${pct / 100})`;
      }
    }
  }, []);

  // Initialize PlaybackEngine and bind audio callbacks
  useEffect(() => {
    const engine = new PlaybackEngine();
    engineRef.current = engine;

    pianoAudio.setVolume(settingsRef.current.volume);
    solfegeVoiceAudio.setVolume(settingsRef.current.vocalSolfegeVolume);
    // Attempt immediate unlock & start progressive sample loads on mount (non-blocking even if suspended).
    void pianoAudio.ensureStarted();
    if (settingsRef.current.vocalSolfegeMode !== 'off') {
      solfegeVoiceAudio.ensureStarted(pianoAudio.getAudioContext() ?? undefined);
    }
    engine.setClockSource({
      getCurrentTime: () => pianoAudio.getClockTime(),
      getOutputLatencySec: () => pianoAudio.getOutputLatencySec(),
      isRunning: () => pianoAudio.getAudioContext()?.state === 'running',
    });
    engine.loadSong(song);
    engine.setSettings(settingsRef.current);
    setLeadMelody(engine.getLeadMelody());

    lastMeasureTextRef.current = '';
    lastVelocityPctRef.current = -1;
    lastSheetEmitTsRef.current = 0;
    lastSheetActiveKeyRef.current = '';

    const handleSnapshot = (next: PlaybackSnapshot) => {
      const merged = manualPedalRef.current
        ? { ...next, pedalActive: true }
        : next;
      snapshotRef.current = merged;

      // Fast imperative DOM updates (zero React re-renders)
      syncDomFromSnapshot(next);
      leadBeatUpdaterRef.current?.(next.currentBeat, next.currentTimeSec);

      // Update live note strip only when visible (isolated React.memo subtree)
      const badgeMode = settingsRef.current.noteBadgeMode;
      if (
        badgeMode === 'solfege' ||
        badgeMode === 'note' ||
        badgeMode === 'jianpu'
      ) {
        noteStripUpdaterRef.current?.(next.activeNotes);
      }

      // Discrete HUD / ControlBar React state (changes rarely)
      const roundedBpm = Math.round(next.effectiveBpm);
      setUiState((prev) =>
        prev.isPlaying === next.isPlaying &&
        prev.currentDynamic === next.currentDynamic &&
        prev.effectiveBpm === roundedBpm &&
        prev.scorePedalActive === next.pedalActive &&
        prev.totalBeats === next.totalBeats &&
        prev.totalTimeSec === next.totalTimeSec
          ? prev
          : {
              isPlaying: next.isPlaying,
              currentDynamic: next.currentDynamic,
              effectiveBpm: roundedBpm,
              scorePedalActive: next.pedalActive,
              totalBeats: next.totalBeats,
              totalTimeSec: next.totalTimeSec,
            },
      );

      // Only push throttled snapshots to SheetMusicView when sheet mode is active
      if (settingsRef.current.mode === 'sheet') {
        const now = performance.now();
        let activeKey = '';
        const notes = next.activeNotes;
        for (let i = 0; i < notes.length; i++) {
          activeKey += i === 0 ? notes[i].id : `,${notes[i].id}`;
        }
        if (
          activeKey !== lastSheetActiveKeyRef.current ||
          now - lastSheetEmitTsRef.current >= 100
        ) {
          lastSheetActiveKeyRef.current = activeKey;
          lastSheetEmitTsRef.current = now;
          startTransition(() => {
            setSheetSnapshot(next);
          });
        }
      }
    };

    const unsubSnapshot = engine.subscribe(handleSnapshot);
    const unsubNoteOn = engine.onNoteOn((note, when) => {
      pianoAudio.noteOn(note.midi, note.velocity, note.id, when);
    });
    const unsubNoteOff = engine.onNoteOff((note, when) => {
      pianoAudio.noteOff(note.midi, note.id, when);
    });
    const unsubPedal = engine.onPedalChange((active, when) => {
      pianoAudio.setPedal(active || manualPedalRef.current, when);
    });
    const unsubMetro = engine.onMetronomeBeat((isAccent, _beatNumber, when) => {
      metronomeAudio.playBeat(isAccent, Math.min(1, settingsRef.current.volume * 0.72), when);
    });
    const unsubLeadOn = engine.onLeadNoteOn((lead, when) => {
      const mode = settingsRef.current.vocalSolfegeMode;
      if (mode === 'off') return;
      const effectiveBpm = Math.max(1, song.bpm * settingsRef.current.tempoScale);
      const durationSec = (Math.max(0.08, lead.durationBeats) / effectiveBpm) * 60;
      const syllable = mode === 'fixed' ? lead.syllableFixed : lead.syllableMovable;
      solfegeVoiceAudio.singNote(
        lead.midi,
        syllable,
        durationSec,
        lead.velocity,
        when,
        lead.id,
      );
    });
    const unsubLeadOff = engine.onLeadNoteOff((lead, when) => {
      solfegeVoiceAudio.stopNote(lead.id, when);
    });
    const unsubCancel = engine.onCancelScheduled(() => {
      pianoAudio.stopAll();
      metronomeAudio.stopAll();
      solfegeVoiceAudio.stopAll();
    });

    const initialSnap = engine.getSnapshot();
    snapshotRef.current = manualPedalRef.current
      ? { ...initialSnap, pedalActive: true }
      : initialSnap;
    setSheetSnapshot(initialSnap);
    syncDomFromSnapshot(initialSnap);

    clearAutoPlayTimer();
    clearAutoStartCheckTimer();
    needsAudioUnlockRef.current = false;
    setNeedsAudioUnlock(false);
    autoPlayTimerRef.current = window.setTimeout(() => {
      autoPlayTimerRef.current = null;
      if (engineRef.current !== engine) return;
      void pianoAudio.ensureStarted();
      if (settingsRef.current.vocalSolfegeMode !== 'off') {
        solfegeVoiceAudio.ensureStarted(pianoAudio.getAudioContext() ?? undefined);
      }
      if (pianoAudio.isAudioRunning()) {
        setAudioUnlocked(true);
        engine.play();
        return;
      }
      // Give browsers up to 120ms to resolve resume() before parking cleanly at beat 0.
      autoStartCheckTimerRef.current = window.setTimeout(() => {
        autoStartCheckTimerRef.current = null;
        if (engineRef.current !== engine) return;
        if (pianoAudio.isAudioRunning()) {
          setAudioUnlocked(true);
          needsAudioUnlockRef.current = false;
          setNeedsAudioUnlock(false);
          engine.play();
        } else {
          // Do NOT waste playback silently on a suspended AudioContext!
          needsAudioUnlockRef.current = true;
          setNeedsAudioUnlock(true);
        }
      }, 120);
    }, 500);

    return () => {
      clearAutoPlayTimer();
      clearAutoStartCheckTimer();
      unsubSnapshot();
      unsubNoteOn();
      unsubNoteOff();
      unsubPedal();
      unsubMetro();
      unsubLeadOn();
      unsubLeadOff();
      unsubCancel();
      engine.setClockSource(null);
      engine.dispose();
      engineRef.current = null;
      pianoAudio.stopAll();
      metronomeAudio.stopAll();
      solfegeVoiceAudio.stopAll();
      heldKeysRef.current.clear();
      setManualActiveNotes([]);
    };
  }, [song, clearAutoPlayTimer, clearAutoStartCheckTimer, syncDomFromSnapshot]);

  // Keep engine settings and audio volume synchronized
  useEffect(() => {
    engineRef.current?.setSettings(settings);
    pianoAudio.setVolume(settings.volume);
    solfegeVoiceAudio.setVolume(settings.vocalSolfegeVolume);
    if (settings.vocalSolfegeMode === 'off') {
      solfegeVoiceAudio.stopAll();
    } else {
      solfegeVoiceAudio.ensureStarted(pianoAudio.getAudioContext() ?? undefined);
    }
    if (settings.mode === 'sheet') {
      setSheetSnapshot(snapshotRef.current);
    } else if (settings.showDynamics) {
      lastVelocityPctRef.current = -1;
      syncDomFromSnapshot(snapshotRef.current);
    }
  }, [settings, syncDomFromSnapshot]);

  // Forward manual sustain pedal changes immediately without clobbering
  // lookahead score pedal transitions scheduled by PlaybackEngine.
  const prevManualPedalRef = useRef<boolean>(manualPedal);
  useEffect(() => {
    if (prevManualPedalRef.current === manualPedal) return;
    prevManualPedalRef.current = manualPedal;
    pianoAudio.setPedal(manualPedal || snapshotRef.current.pedalActive);
  }, [manualPedal]);

  const handleTogglePlay = useCallback(() => {
    clearAutoPlayTimer();
    clearAutoStartCheckTimer();
    const engine = engineRef.current;
    if (!engine) return;
    const wasAudioRunning = pianoAudio.isAudioRunning();
    unlockAudioFromGesture(false);
    const snap = engine.getSnapshot();
    if (snap.isPlaying) {
      // Never accidentally pause when the user's click was unlocking a suspended context
      // or immediately follows gesture-triggered auto-start on the same click cycle.
      if (!wasAudioRunning || performance.now() - autoStartedByGestureTsRef.current < 350) {
        return;
      }
      engine.pause();
      solfegeVoiceAudio.stopAll();
    } else {
      needsAudioUnlockRef.current = false;
      setNeedsAudioUnlock(false);
      if (snap.currentBeat >= snap.totalBeats - 0.05) {
        engine.seekBeat(0);
      }
      engine.play();
    }
  }, [clearAutoPlayTimer, clearAutoStartCheckTimer, unlockAudioFromGesture]);

  const handleRestart = useCallback(() => {
    clearAutoPlayTimer();
    clearAutoStartCheckTimer();
    const engine = engineRef.current;
    if (!engine) return;
    needsAudioUnlockRef.current = false;
    setNeedsAudioUnlock(false);
    unlockAudioFromGesture(false);
    pianoAudio.stopAll();
    metronomeAudio.stopAll();
    solfegeVoiceAudio.stopAll();
    engine.seekBeat(0);
    engine.play();
  }, [clearAutoPlayTimer, clearAutoStartCheckTimer, unlockAudioFromGesture]);

  const handleSeekBeat = useCallback((beat: number) => {
    clearAutoPlayTimer();
    engineRef.current?.seekBeat(beat);
  }, [clearAutoPlayTimer]);

  const handleBackHome = useCallback(() => {
    clearAutoPlayTimer();
    onBackHome();
  }, [clearAutoPlayTimer, onBackHome]);

  const handleUserNoteOn = useCallback(
    (midi: number, velocity: number) => {
      void pianoAudio.ensureStarted();
      pianoAudio.noteOn(midi, velocity, `user-ptr-${midi}`);
      syncManualSet((prev) => (prev.includes(midi) ? prev : [...prev, midi]));
    },
    [syncManualSet],
  );

  const handleUserNoteOff = useCallback(
    (midi: number) => {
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

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Escape' && (drawerOpen || infoOpen)) {
        startTransition(() => {
          setDrawerOpen(false);
          setInfoOpen(false);
        });
        return;
      }

      if (isEditableTarget(e.target)) return;

      if (e.key === 'Shift') {
        if (!e.repeat) {
          void pianoAudio.ensureStarted();
          setShiftPedal(true);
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
        void pianoAudio.ensureStarted();
        pianoAudio.noteOn(midi, 0.78, `user-kbd-${midi}`);
        syncManualSet((prev) => (prev.includes(midi) ? prev : [...prev, midi]));
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        setShiftPedal(false);
        return;
      }
      const key = e.key.toLowerCase();
      const midi = heldKeysRef.current.get(key);
      if (midi !== undefined) {
        heldKeysRef.current.delete(key);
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
      setShiftPedal(false);
      setPointerPedal(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [drawerOpen, infoOpen, handleRestart, handleTogglePlay, syncManualSet]);

  // Subscribe to AudioContext state transitions and unlock + auto-start on first user gesture.
  useEffect(() => {
    const syncState = (state: AudioContextState) => {
      const running = state === 'running';
      setAudioUnlocked(running);
      if (running) {
        solfegeVoiceAudio.ensureStarted(pianoAudio.getAudioContext() ?? undefined);
        if (needsAudioUnlockRef.current && engineRef.current) {
          startPlaybackAfterUnlock(engineRef.current);
        }
      }
    };
    syncState(pianoAudio.isAudioRunning() ? 'running' : (pianoAudio.getAudioContext()?.state ?? 'suspended'));
    return pianoAudio.onAudioStateChange(syncState);
  }, [startPlaybackAfterUnlock]);

  useEffect(() => {
    if (audioUnlocked && !needsAudioUnlock) return;
    const onFirstGesture = (e: Event) => {
      const target = e.target;
      const isBackBtn =
        target instanceof Element && target.closest('.btn-back') !== null;
      unlockAudioFromGesture(!isBackBtn);
    };
    const opts: AddEventListenerOptions = { capture: true, passive: true };
    window.addEventListener('pointerdown', onFirstGesture, opts);
    window.addEventListener('keydown', onFirstGesture, opts);
    window.addEventListener('touchstart', onFirstGesture, opts);
    window.addEventListener('click', onFirstGesture, opts);
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture, opts);
      window.removeEventListener('keydown', onFirstGesture, opts);
      window.removeEventListener('touchstart', onFirstGesture, opts);
      window.removeEventListener('click', onFirstGesture, opts);
    };
  }, [audioUnlocked, needsAudioUnlock, unlockAudioFromGesture]);

  // Show live singing / active note strip only in note-label modes
  const showLiveNoteStrip =
    settings.noteBadgeMode === 'solfege' ||
    settings.noteBadgeMode === 'note' ||
    settings.noteBadgeMode === 'jianpu';
  const showAudioUnlockBanner = !audioUnlocked && (needsAudioUnlock || uiState.isPlaying);

  const controlBarSnapshot = useMemo<PlaybackSnapshot>(
    () => ({
      ...initialSnapshot,
      isPlaying: uiState.isPlaying,
      effectiveBpm: uiState.effectiveBpm,
      totalBeats: uiState.totalBeats,
      totalTimeSec: uiState.totalTimeSec,
      pedalActive: effectivePedalActive,
      currentDynamic: uiState.currentDynamic,
    }),
    [initialSnapshot, uiState, effectivePedalActive],
  );

  const initialMeasureText = formatMeasureBeat(
    initialSnapshot.currentMeasure,
    initialSnapshot.currentBeatInMeasure,
    beatUnitFactor,
    lang,
  );
  useEffect(() => {
    lastMeasureTextRef.current = '';
    syncDomFromSnapshot(snapshotRef.current);
  }, [lang, syncDomFromSnapshot]);
  const tempoMarkingBilingual = useMemo(
    () => formatTempoMarkingBilingual(song.tempoMarking),
    [song.tempoMarking],
  );
  const keySignatureBilingual = useMemo(
    () => formatKeySignatureBilingual(song.keySignature),
    [song.keySignature],
  );

  const handleCloseInfo = useCallback(() => {
    startTransition(() => setInfoOpen(false));
  }, []);
  const handleCloseDrawer = useCallback(() => {
    startTransition(() => setDrawerOpen(false));
  }, []);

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

  const handleUiUpdateSettings = useCallback(
    (patch: Partial<VisualizerSettings>) => {
      const isHeavyVisualToggle =
        patch.mode !== undefined ||
        patch.noteBadgeMode !== undefined ||
        patch.showFingering !== undefined ||
        patch.keyLabelMode !== undefined ||
        patch.showHands !== undefined ||
        patch.showLyricsBar !== undefined;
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

  const displaySongTitle = lang === 'en' ? song.titleEn || song.titleZh : song.titleZh;
  const displayComposer = formatComposerForLang(song.composer, lang);
  const keyBadgeText = lang === 'en' ? song.keySignature.labelEn : song.keySignature.labelZh;
  const dynamicBadgeText =
    lang === 'en' ? uiState.currentDynamic : dynamicToLabelZh(uiState.currentDynamic);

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

        {/* Piano Standard Metadata Badges */}
        <div className="hud-badges" aria-label={lang === 'en' ? 'Music theory status' : '乐曲乐理与演奏状态'}>
          <span
            className="hud-badge"
            title={`${MUSIC_TERM_LABELS.keySignature} · ${keySignatureBilingual}`}
          >
            {lang === 'en' ? 'Key' : '调号'} <strong>{keyBadgeText}</strong>
          </span>
          <span className="hud-badge" title={MUSIC_TERM_LABELS.timeSignature}>
            {lang === 'en' ? 'Time' : '拍号'}{' '}
            <strong>
              {song.timeSignature.numerator}/{song.timeSignature.denominator}
            </strong>
          </span>
          <span
            className="hud-badge hud-badge-tempo"
            title={`${MUSIC_TERM_LABELS.tempo} · ${MUSIC_TERM_LABELS.bpm} · ${tempoMarkingBilingual}`}
          >
            <strong>{uiState.effectiveBpm}</strong> BPM ·{' '}
            {lang === 'en' ? song.tempoMarking : tempoMarkingBilingual}
          </span>
          <span
            ref={measureBadgeRef}
            className="hud-badge hud-badge-measure"
            title={`${MUSIC_TERM_LABELS.measure} · ${MUSIC_TERM_LABELS.beat}`}
          >
            {initialMeasureText}
          </span>
          <span
            className={`hud-badge hud-badge-dynamic dyn-${uiState.currentDynamic}`}
            title={`${MUSIC_TERM_LABELS.dynamic} · ${dynamicToLabelZh(uiState.currentDynamic)}`}
          >
            {dynamicBadgeText}
          </span>
          {settings.showPedal && (
            <span
              className={`hud-badge hud-badge-pedal ${effectivePedalActive ? 'active' : ''}`}
              title={
                lang === 'en'
                  ? 'Sustain Pedal (hold Shift)'
                  : `${PEDAL_LABELS.sustain.bilingual}（可按住 Shift 手动踩下）`
              }
            >
              <Footprints size={13} />
              {lang === 'en' ? 'Sustain' : PEDAL_LABELS.sustain.shortBilingual}
            </span>
          )}
        </div>

        {/* Right: Mode Toggle, FPS, Language, Theme, GitHub & Settings */}
        <div className="hud-right">
          <div className="mode-toggle" role="tablist" aria-label={lang === 'en' ? 'View mode' : '可视化模式切换'}>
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
          <section className="stage-sheet-pane" aria-label="五线谱视图">
            <SheetMusicView
              song={song}
              snapshot={sheetSnapshot}
              snapshotRef={snapshotRef}
              settings={settings}
              onSeekBeat={handleSeekBeat}
            />
          </section>
        )}

        <section className="stage-3d-pane" aria-label="3D 钢琴舞台">
          {(showAudioUnlockBanner || (settings.mode === 'waterfall' && settings.showLyricsBar) || showLiveNoteStrip) && (
            <div className="stage-top-center-stack">
              {showAudioUnlockBanner && (
                <button
                  type="button"
                  className="audio-unlock-banner"
                  onClick={() => unlockAudioFromGesture(true)}
                >
                  <Volume2 size={14} />
                  <span>{t.visualizer.audioUnlockHint}</span>
                </button>
              )}
              {settings.mode === 'waterfall' && settings.showLyricsBar && (
                <LyricsSolfegeBar
                  song={song}
                  leadMelody={leadMelody}
                  vocalSolfegeMode={settings.vocalSolfegeMode}
                  beatUpdaterRef={leadBeatUpdaterRef}
                />
              )}
              {showLiveNoteStrip && (
                <LiveNoteStrip
                  song={song}
                  noteBadgeMode={settings.noteBadgeMode}
                  keySignature={song.keySignature}
                  solfegeSystem={
                    settings.vocalSolfegeMode === 'movable' ? 'movable' : 'fixed'
                  }
                  updaterRef={noteStripUpdaterRef}
                />
              )}
            </div>
          )}

          {(settings.mode === 'waterfall' || cameraAdjusted) && (
            <div className="stage-top-left-stack">
              {settings.mode === 'waterfall' && (
                <div className="stage-legend" aria-hidden="true">
                  <div className="stage-legend-row">
                    <span className="legend-item">
                      <span className="dot dot-lh" />
                      {t.common.leftHand}
                    </span>
                    <span className="legend-item">
                      <span className="dot dot-rh" />
                      {t.common.rightHand}
                    </span>
                    <span className="legend-item">
                      <span className="dot dot-crossover" />
                      {t.common.crossover}
                    </span>
                  </div>
                  {settings.showDynamics && (
                    <div className="velocity-meter">
                      <span>{lang === 'en' ? 'Velocity' : '触键力度'}</span>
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
                  title={
                    lang === 'en'
                      ? 'Reset to default preset view (or double-click canvas)'
                      : '恢复当前预设默认视角（也可双击空白处或再点下方视角预设）'
                  }
                  aria-label={t.common.resetView}
                >
                  <RotateCcw size={12} />
                  <span>{t.common.resetView}</span>
                </button>
              )}
            </div>
          )}

          <PianoStage3D
            snapshot={initialSnapshot}
            snapshotRef={snapshotRef}
            song={song}
            settings={settings}
            theme={theme}
            manualActiveNotes={manualActiveNotes}
            cameraResetNonce={cameraResetNonce}
            onCameraAdjusted={setCameraAdjusted}
            onUserNoteOn={handleUserNoteOn}
            onUserNoteOff={handleUserNoteOff}
          />
        </section>
      </main>

      {/* Bottom Console Control Bar */}
      <ControlBar
        song={song}
        snapshot={controlBarSnapshot}
        snapshotRef={snapshotRef}
        progressUpdaterRef={progressUpdaterRef}
        settings={settings}
        showPedal={settings.showPedal}
        pedalActive={effectivePedalActive}
        onManualPedalChange={setPointerPedal}
        onTogglePlay={handleTogglePlay}
        onRestart={handleRestart}
        onSeekBeat={handleSeekBeat}
        onResetCamera={handleResetCamera}
        onUpdateSettings={handleUiUpdateSettings}
      />

      {/* Slide-Over Song Info Drawer */}
      <SongInfoDrawer
        open={infoOpen}
        song={song}
        onClose={handleCloseInfo}
      />

      {/* Slide-Over Settings Drawer */}
      <SettingsDrawer
        open={drawerOpen}
        settings={settings}
        onClose={handleCloseDrawer}
        onUpdateSettings={handleUiUpdateSettings}
      />
    </div>
  );
};
