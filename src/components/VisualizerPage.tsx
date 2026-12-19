import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Footprints,
  Layers,
  Music,
  Settings,
} from 'lucide-react';
import {
  FingerNumber,
  PlaybackSnapshot,
  SongDefinition,
  VisualizerSettings,
} from '../types/piano';
import { PlaybackEngine } from '../engine/playbackEngine';
import { pianoAudio } from '../audio/pianoAudio';
import { metronomeAudio } from '../audio/metronomeAudio';
import { PianoStage3D } from './PianoStage3D';
import { SheetMusicView } from './SheetMusicView';
import { ControlBar } from './ControlBar';
import { SettingsDrawer } from './SettingsDrawer';
import { SongInfoDrawer } from './SongInfoDrawer';
import { PedalLyreWidget } from './PedalLyreWidget';
import { FpsMonitorBadge } from './FpsMonitorBadge';
import { dynamicToLabelZh, formatNoteBadgeText } from '../utils/musicTheory';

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

export const VisualizerPage: React.FC<VisualizerPageProps> = ({
  song,
  settings,
  onBackHome,
  onUpdateSettings,
}) => {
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
  const [snapshot, setSnapshot] = useState<PlaybackSnapshot>(() =>
    createInitialSnapshot(song, settings),
  );
  const snapshotRef = useRef<PlaybackSnapshot>(snapshot);
  const lastUiEmitTsRef = useRef<number>(0);
  const lastUiKeyRef = useRef<string>('');

  const effectivePedalActive = snapshot.pedalActive || manualPedal;
  const snapshotWithPedal = useMemo(
    () =>
      effectivePedalActive === snapshot.pedalActive
        ? snapshot
        : { ...snapshot, pedalActive: effectivePedalActive },
    [snapshot, effectivePedalActive],
  );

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

  // Initialize PlaybackEngine and bind audio callbacks
  useEffect(() => {
    const engine = new PlaybackEngine();
    engineRef.current = engine;

    pianoAudio.setVolume(settingsRef.current.volume);
    engine.loadSong(song);
    engine.setSettings(settingsRef.current);

    const unsubSnapshot = engine.subscribe((next) => {
      const merged = manualPedalRef.current
        ? { ...next, pedalActive: true }
        : next;
      snapshotRef.current = merged;

      const now = performance.now();
      const beatWhole = Math.floor(next.currentBeatInMeasure);
      const activeKey = next.activeNotes.map((n) => n.id).join(',');
      const discreteKey = `${next.isPlaying ? 1 : 0}|${next.currentMeasure}|${beatWhole}|${merged.pedalActive ? 1 : 0}|${next.currentDynamic}|${Math.round(next.effectiveBpm)}|${activeKey}`;

      if (discreteKey !== lastUiKeyRef.current || now - lastUiEmitTsRef.current >= 80) {
        lastUiKeyRef.current = discreteKey;
        lastUiEmitTsRef.current = now;
        setSnapshot(next);
      }
    });
    const unsubNoteOn = engine.onNoteOn((note) => {
      pianoAudio.noteOn(note.midi, note.velocity, note.id);
    });
    const unsubNoteOff = engine.onNoteOff((note) => {
      pianoAudio.noteOff(note.midi, note.id);
    });
    const unsubPedal = engine.onPedalChange((active) => {
      pianoAudio.setPedal(active || manualPedalRef.current);
    });
    const unsubMetro = engine.onMetronomeBeat((isAccent) => {
      metronomeAudio.playBeat(isAccent, Math.min(1, settingsRef.current.volume * 0.72));
    });

    const initialSnap = engine.getSnapshot();
    snapshotRef.current = manualPedalRef.current
      ? { ...initialSnap, pedalActive: true }
      : initialSnap;
    lastUiEmitTsRef.current = performance.now();
    lastUiKeyRef.current = '';
    setSnapshot(initialSnap);
    clearAutoPlayTimer();
    autoPlayTimerRef.current = window.setTimeout(() => {
      autoPlayTimerRef.current = null;
      if (engineRef.current === engine) {
        engine.play();
      }
    }, 500);

    return () => {
      clearAutoPlayTimer();
      unsubSnapshot();
      unsubNoteOn();
      unsubNoteOff();
      unsubPedal();
      unsubMetro();
      engine.dispose();
      engineRef.current = null;
      pianoAudio.stopAll();
      heldKeysRef.current.clear();
      setManualActiveNotes([]);
    };
  }, [song, clearAutoPlayTimer]);

  // Keep engine settings and audio volume synchronized
  useEffect(() => {
    engineRef.current?.setSettings(settings);
    pianoAudio.setVolume(settings.volume);
  }, [settings]);

  // Forward combined score + manual sustain pedal to audio engine
  useEffect(() => {
    pianoAudio.setPedal(effectivePedalActive);
  }, [effectivePedalActive]);

  const handleTogglePlay = useCallback(() => {
    clearAutoPlayTimer();
    const engine = engineRef.current;
    if (!engine) return;
    void pianoAudio.ensureStarted();
    metronomeAudio.ensureStarted();
    const snap = engine.getSnapshot();
    if (snap.isPlaying) {
      engine.pause();
    } else {
      if (snap.currentBeat >= snap.totalBeats - 0.05) {
        engine.seekBeat(0);
      }
      engine.play();
    }
  }, [clearAutoPlayTimer]);

  const handleRestart = useCallback(() => {
    clearAutoPlayTimer();
    const engine = engineRef.current;
    if (!engine) return;
    void pianoAudio.ensureStarted();
    pianoAudio.stopAll();
    engine.seekBeat(0);
    engine.play();
  }, [clearAutoPlayTimer]);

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
        setDrawerOpen(false);
        setInfoOpen(false);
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

  // Compute live peak velocity for floating dynamics bar in waterfall mode
  const peakVelocityPct = useMemo(() => {
    if (snapshot.activeNotes.length === 0) return 0;
    let peak = 0;
    for (const n of snapshot.activeNotes) {
      if (n.velocity > peak) peak = n.velocity;
    }
    return Math.round(Math.min(1, peak) * 100);
  }, [snapshot.activeNotes]);

  // Live Singing / Active Note Strip with smooth ~220ms persistence
  const showLiveNoteStrip =
    settings.noteBadgeMode === 'solfege' ||
    settings.noteBadgeMode === 'note' ||
    settings.noteBadgeMode === 'jianpu';

  const [stripState, setStripState] = useState<{
    rh: { midi: number; finger: FingerNumber }[];
    lh: { midi: number; finger: FingerNumber }[];
    lingeringRh: boolean;
    lingeringLh: boolean;
  }>({ rh: [], lh: [], lingeringRh: false, lingeringLh: false });

  const rhLingerRef = useRef<number | null>(null);
  const lhLingerRef = useRef<number | null>(null);

  useEffect(() => {
    if (rhLingerRef.current !== null) {
      window.clearTimeout(rhLingerRef.current);
      rhLingerRef.current = null;
    }
    if (lhLingerRef.current !== null) {
      window.clearTimeout(lhLingerRef.current);
      lhLingerRef.current = null;
    }
    setStripState({ rh: [], lh: [], lingeringRh: false, lingeringLh: false });
  }, [song]);

  useEffect(() => {
    return () => {
      if (rhLingerRef.current !== null) window.clearTimeout(rhLingerRef.current);
      if (lhLingerRef.current !== null) window.clearTimeout(lhLingerRef.current);
    };
  }, []);

  useEffect(() => {
    const rhMap = new Map<number, FingerNumber>();
    const lhMap = new Map<number, FingerNumber>();
    for (const n of snapshot.activeNotes) {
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

    if (nextRh.length > 0) {
      if (rhLingerRef.current !== null) {
        window.clearTimeout(rhLingerRef.current);
        rhLingerRef.current = null;
      }
      setStripState((prev) => ({ ...prev, rh: nextRh, lingeringRh: false }));
    } else if (rhLingerRef.current === null) {
      setStripState((prev) =>
        prev.rh.length > 0 ? { ...prev, lingeringRh: true } : prev,
      );
      rhLingerRef.current = window.setTimeout(() => {
        rhLingerRef.current = null;
        setStripState((prev) => ({ ...prev, rh: [], lingeringRh: false }));
      }, 220);
    }

    if (nextLh.length > 0) {
      if (lhLingerRef.current !== null) {
        window.clearTimeout(lhLingerRef.current);
        lhLingerRef.current = null;
      }
      setStripState((prev) => ({ ...prev, lh: nextLh, lingeringLh: false }));
    } else if (lhLingerRef.current === null) {
      setStripState((prev) =>
        prev.lh.length > 0 ? { ...prev, lingeringLh: true } : prev,
      );
      lhLingerRef.current = window.setTimeout(() => {
        lhLingerRef.current = null;
        setStripState((prev) => ({ ...prev, lh: [], lingeringLh: false }));
      }, 220);
    }
  }, [snapshot.activeNotes]);

  const liveRhLabels = useMemo(() => {
    if (!showLiveNoteStrip) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of stripState.rh) {
      const label = formatNoteBadgeText(
        item.midi,
        item.finger,
        settings.noteBadgeMode,
        song.keySignature,
      );
      if (label && !seen.has(label)) {
        seen.add(label);
        out.push(label);
      }
    }
    return out;
  }, [showLiveNoteStrip, stripState.rh, settings.noteBadgeMode, song.keySignature]);

  const liveLhLabels = useMemo(() => {
    if (!showLiveNoteStrip) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of stripState.lh) {
      const label = formatNoteBadgeText(
        item.midi,
        item.finger,
        settings.noteBadgeMode,
        song.keySignature,
      );
      if (label && !seen.has(label)) {
        seen.add(label);
        out.push(label);
      }
    }
    return out;
  }, [showLiveNoteStrip, stripState.lh, settings.noteBadgeMode, song.keySignature]);

  const measureDisplay =
    snapshot.currentMeasure === 0 ? '弱起' : `第 ${snapshot.currentMeasure} 小节`;
  const beatUnitFactor = song.timeSignature.denominator === 8 ? 2 : 1;
  const displayBeatNum = Math.floor(snapshot.currentBeatInMeasure * beatUnitFactor) + 1;

  return (
    <div className="visualizer-page">
      {/* Top Concert HUD Bar */}
      <header className="hud-bar">
        <div className="hud-left">
          <button
            type="button"
            className="btn-back"
            onClick={handleBackHome}
            title="返回曲库首页"
          >
            <ArrowLeft size={16} />
            <span>返回曲库</span>
          </button>

          <div className="hud-title-block">
            <span className="hud-song-title">{song.titleZh}</span>
            <span className="hud-song-composer">{song.composer}</span>
          </div>

          <button
            type="button"
            className={`btn-hud-info ${infoOpen ? 'active' : ''}`}
            onClick={() => {
              setInfoOpen((v) => {
                const next = !v;
                if (next) setDrawerOpen(false);
                return next;
              });
            }}
            title="曲目介绍"
            aria-label="曲目介绍"
            aria-pressed={infoOpen}
          >
            <BookOpen size={15} />
            <span>曲目介绍</span>
          </button>
        </div>

        {/* Piano Standard Metadata Badges */}
        <div className="hud-badges" aria-label="乐曲乐理与演奏状态">
          <span className="hud-badge">
            调号 <strong>{song.keySignature.labelZh}</strong>
          </span>
          <span className="hud-badge">
            拍号{' '}
            <strong>
              {song.timeSignature.numerator}/{song.timeSignature.denominator}
            </strong>
          </span>
          <span className="hud-badge">
            <strong>{Math.round(snapshot.effectiveBpm)}</strong> BPM ·{' '}
            {song.tempoMarking}
          </span>
          <span className="hud-badge hud-badge-measure">
            {measureDisplay} · {displayBeatNum} 拍
          </span>
          <span
            className={`hud-badge hud-badge-dynamic dyn-${snapshot.currentDynamic}`}
            title="当前力度记号"
          >
            {dynamicToLabelZh(snapshot.currentDynamic)}
          </span>
          {settings.showPedal && (
            <span
              className={`hud-badge hud-badge-pedal ${effectivePedalActive ? 'active' : ''}`}
              title="延音踏板状态（可按住 Shift 手动踩下）"
            >
              <Footprints size={13} />
              延音踏板
            </span>
          )}
        </div>

        {/* Right: Mode Toggle & Settings */}
        <div className="hud-right">
          <div className="mode-toggle" role="tablist" aria-label="可视化模式切换">
            <button
              type="button"
              role="tab"
              aria-selected={settings.mode === 'waterfall'}
              className={`mode-btn ${settings.mode === 'waterfall' ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ mode: 'waterfall' })}
            >
              <Layers size={14} />
              <span>琴键落下</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={settings.mode === 'sheet'}
              className={`mode-btn ${settings.mode === 'sheet' ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ mode: 'sheet' })}
            >
              <Music size={14} />
              <span>五线谱</span>
            </button>
          </div>

          <FpsMonitorBadge />

          <button
            type="button"
            className={`btn-icon ${drawerOpen ? 'active' : ''}`}
            onClick={() => {
              setDrawerOpen((v) => {
                const next = !v;
                if (next) setInfoOpen(false);
                return next;
              });
            }}
            title="打开设置"
            aria-label="打开设置"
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
              snapshot={snapshot}
              snapshotRef={snapshotRef}
              settings={settings}
              onSeekBeat={handleSeekBeat}
            />
          </section>
        )}

        <section className="stage-3d-pane" aria-label="3D 钢琴舞台">
          {showLiveNoteStrip && (liveRhLabels.length > 0 || liveLhLabels.length > 0) && (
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
          )}

          {settings.mode === 'waterfall' && (
            <div className="stage-legend" aria-hidden="true">
              <div className="stage-legend-row">
                <span className="legend-item">
                  <span className="dot dot-rh" />
                  右手
                </span>
                <span className="legend-item">
                  <span className="dot dot-lh" />
                  左手
                </span>
                <span className="legend-item">
                  <span className="dot dot-crossover" />
                  换手
                </span>
              </div>
              {settings.showDynamics && (
                <div className="velocity-meter">
                  <span>触键力度</span>
                  <div className="velocity-track">
                    <div
                      className="velocity-fill"
                      style={{ width: `${peakVelocityPct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <PianoStage3D
            snapshot={snapshotWithPedal}
            snapshotRef={snapshotRef}
            song={song}
            settings={settings}
            manualActiveNotes={manualActiveNotes}
            onUserNoteOn={handleUserNoteOn}
            onUserNoteOff={handleUserNoteOff}
          />

          {settings.showPedal && (
            <PedalLyreWidget
              active={effectivePedalActive}
              onManualPedalChange={setPointerPedal}
            />
          )}
        </section>
      </main>

      {/* Bottom Glass Control Bar */}
      <ControlBar
        song={song}
        snapshot={snapshotWithPedal}
        settings={settings}
        onTogglePlay={handleTogglePlay}
        onRestart={handleRestart}
        onSeekBeat={handleSeekBeat}
        onUpdateSettings={onUpdateSettings}
      />

      {/* Slide-Over Song Info Drawer */}
      <SongInfoDrawer
        open={infoOpen}
        song={song}
        onClose={() => setInfoOpen(false)}
      />

      {/* Slide-Over Settings Drawer */}
      <SettingsDrawer
        open={drawerOpen}
        settings={settings}
        onClose={() => setDrawerOpen(false)}
        onUpdateSettings={onUpdateSettings}
      />
    </div>
  );
};
