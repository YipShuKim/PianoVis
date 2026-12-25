import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Music } from 'lucide-react';
import type { PlaybackEngine } from '../engine/playbackEngine';
import { pianoAudio } from '../audio/pianoAudio';
import type { HandPracticeMode, SongDefinition } from '../types/piano';
import { midiToNoteName } from '../utils/musicTheory';
import { useAppPreferences } from '../i18n';
import {
  MIDI_ALL_INPUTS_ID,
  WebMidiController,
  isWebMidiSupported,
  type WebMidiStateSnapshot,
} from './webMidi';
import {
  buildPracticeSteps,
  FollowAlongSession,
  type FollowAlongProgress,
  type PracticeStep,
} from './followAlong';
import { MIDI_PRACTICE_MESSAGES } from './messages';
import { MiniKeyboard } from './MiniKeyboard';
import { MIDI_PRACTICE_CSS } from './styles';

type InputSource = 'midi' | 'ext';

export interface MidiPracticeExternalActions {
  noteOn: (midi: number, velocity?: number) => void;
  noteOff: (midi: number) => void;
  skipStep: () => void;
  resetSteps: () => void;
  seekBeat: (beat: number) => void;
}

export interface MidiPracticeDockProps {
  song: SongDefinition;
  handMode: HandPracticeMode;
  engineRef: React.MutableRefObject<PlaybackEngine | null>;
  actionsRef?: React.MutableRefObject<MidiPracticeExternalActions | null>;
  theme: 'dark' | 'light';
  onManualActiveNotesChange: (midis: number[]) => void;
  onPedalChange: (active: boolean) => void;
  onPracticeActiveChange: (active: boolean) => void;
  onUpdateHandMode: (handMode: HandPracticeMode) => void;
  onRequestScorePause: () => void;
}

const INITIAL_MIDI_STATE: WebMidiStateSnapshot = {
  supported: true,
  status: 'idle',
  inputs: [],
  selectedInputId: MIDI_ALL_INPUTS_ID,
  boundInputCount: 0,
  error: null,
};

function unionSizeChanged(prev: readonly number[], nextSet: Set<number>): boolean {
  if (prev.length !== nextSet.size) return true;
  for (const m of prev) {
    if (!nextSet.has(m)) return true;
  }
  return false;
}

export const MidiPracticeDock: React.FC<MidiPracticeDockProps> = ({
  song,
  handMode,
  engineRef,
  actionsRef,
  theme,
  onManualActiveNotesChange,
  onPedalChange,
  onPracticeActiveChange,
  onUpdateHandMode,
  onRequestScorePause,
}) => {
  const { lang } = useAppPreferences();
  const t = MIDI_PRACTICE_MESSAGES[lang] ?? MIDI_PRACTICE_MESSAGES.en;

  const [open, setOpen] = useState(false);
  const [practiceEnabled, setPracticeEnabled] = useState(false);
  const [practiceSteps, setPracticeSteps] = useState<PracticeStep[]>(() =>
    buildPracticeSteps(song.notes, handMode),
  );
  const [progress, setProgress] = useState<FollowAlongProgress | null>(null);
  const [activeMidis, setActiveMidis] = useState<number[]>([]);
  const [midiState, setMidiState] = useState<WebMidiStateSnapshot>(INITIAL_MIDI_STATE);
  const [midiPedalUi, setMidiPedalUi] = useState(false);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [showHelp, setShowHelp] = useState(() => !isWebMidiSupported());

  const controllerRef = useRef<WebMidiController | null>(null);
  const sessionRef = useRef<FollowAlongSession | null>(null);
  const practiceRef = useRef(false);
  const wrongTimerRef = useRef<number | null>(null);

  const midiHeldRef = useRef(new Set<number>());
  const extHeldRef = useRef(new Set<number>());
  const displayHeldRef = useRef(new Set<number>());

  const syncHeldDisplay = useCallback(() => {
    const union = new Set<number>([...midiHeldRef.current, ...extHeldRef.current]);
    if (unionSizeChanged(Array.from(displayHeldRef.current), union)) {
      displayHeldRef.current = union;
      const arr = Array.from(union).sort((a, b) => a - b);
      setActiveMidis(arr);
      onManualActiveNotesChange(arr);
    }
  }, [onManualActiveNotesChange]);

  const releaseAllHeld = useCallback(() => {
    for (const midi of Array.from(displayHeldRef.current)) {
      pianoAudio.noteOff(midi, `user-dock-${midi}`);
    }
    midiHeldRef.current.clear();
    extHeldRef.current.clear();
    displayHeldRef.current.clear();
    setActiveMidis([]);
    onManualActiveNotesChange([]);
    setMidiPedalUi(false);
    onPedalChange(false);
  }, [onManualActiveNotesChange, onPedalChange]);

  const handleInternalNoteOn = useCallback(
    (midi: number, velocity: number, source: InputSource) => {
      if (!Number.isFinite(midi) || midi < 0 || midi > 127) return;
      const srcSet = source === 'midi' ? midiHeldRef.current : extHeldRef.current;
      const fresh = !srcSet.has(midi);
      srcSet.add(midi);

      if (!displayHeldRef.current.has(midi)) {
        if (!pianoAudio.isAudioRunning()) {
          void pianoAudio.recoverAfterBackground({ fromGesture: false });
        }
        pianoAudio.noteOn(midi, velocity, `user-dock-${midi}`);
        syncHeldDisplay();
      }

      if (fresh && practiceRef.current && sessionRef.current) {
        const p = sessionRef.current.noteOn(midi);
        setProgress(p);
        if (p.lastNoteCorrect === false) {
          setWrongFlash(true);
          if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
          wrongTimerRef.current = window.setTimeout(() => setWrongFlash(false), 420);
        }
        if (p.advanced) {
          const target = p.playheadBeat ?? song.totalBeats;
          const engine = engineRef.current;
          if (engine) {
            if (engine.getSnapshot().isPlaying) engine.pause();
            engine.seekBeat(target);
          }
        }
      }
    },
    [engineRef, song.totalBeats, syncHeldDisplay],
  );

  const handleInternalNoteOff = useCallback(
    (midi: number, source: InputSource) => {
      const srcSet = source === 'midi' ? midiHeldRef.current : extHeldRef.current;
      srcSet.delete(midi);
      if (!midiHeldRef.current.has(midi) && !extHeldRef.current.has(midi)) {
        if (displayHeldRef.current.has(midi)) {
          pianoAudio.noteOff(midi, `user-dock-${midi}`);
          syncHeldDisplay();
        }
      }
    },
    [syncHeldDisplay],
  );

  const handlePedal = useCallback(
    (active: boolean) => {
      setMidiPedalUi(active);
      onPedalChange(active);
    },
    [onPedalChange],
  );

  const handleExternalReleaseSource = useCallback(
    (source: InputSource) => {
      const srcSet = source === 'midi' ? midiHeldRef.current : extHeldRef.current;
      srcSet.clear();
      for (const midi of Array.from(displayHeldRef.current)) {
        if (!midiHeldRef.current.has(midi) && !extHeldRef.current.has(midi)) {
          pianoAudio.noteOff(midi, `user-dock-${midi}`);
        }
      }
      syncHeldDisplay();
    },
    [syncHeldDisplay],
  );

  const skipStep = useCallback(() => {
    const session = sessionRef.current;
    if (!session || !practiceRef.current) return;
    const p = session.skip();
    setProgress(p);
    const engine = engineRef.current;
    if (engine) {
      if (engine.getSnapshot().isPlaying) engine.pause();
      engine.seekBeat(p.playheadBeat ?? song.totalBeats);
    }
  }, [engineRef, song.totalBeats]);

  const resetSteps = useCallback(() => {
    const session = sessionRef.current;
    if (!session || !practiceRef.current) return;
    const p = session.reset();
    setProgress(p);
    const engine = engineRef.current;
    if (engine) {
      if (engine.getSnapshot().isPlaying) engine.pause();
      engine.seekBeat(p.playheadBeat ?? 0);
    }
  }, [engineRef]);

  const seekPracticeBeat = useCallback(
    (beat: number) => {
      const session = sessionRef.current;
      const engine = engineRef.current;
      if (!session || !engine || !practiceRef.current) return;
      const p = session.seekToBeat(beat);
      setProgress(p);
      if (engine.getSnapshot().isPlaying) engine.pause();
      engine.seekBeat(p.playheadBeat ?? Math.max(0, Math.min(song.totalBeats, beat)));
    },
    [engineRef, song.totalBeats],
  );

  const handlersRef = useRef({
    noteOn: handleInternalNoteOn,
    noteOff: handleInternalNoteOff,
    pedal: handlePedal,
    releaseSource: handleExternalReleaseSource,
    skipStep,
    resetSteps,
    seekBeat: seekPracticeBeat,
    releaseAllHeld,
  });
  handlersRef.current = {
    noteOn: handleInternalNoteOn,
    noteOff: handleInternalNoteOff,
    pedal: handlePedal,
    releaseSource: handleExternalReleaseSource,
    skipStep,
    resetSteps,
    seekBeat: seekPracticeBeat,
    releaseAllHeld,
  };

  useEffect(() => {
    const controller = new WebMidiController();
    controllerRef.current = controller;
    const unsubState = controller.subscribe((snap) => setMidiState(snap));
    const unsubMsg = controller.onMessage((msg) => {
      if (msg.type === 'noteOn') handlersRef.current.noteOn(msg.midi, msg.velocity, 'midi');
      else if (msg.type === 'noteOff') handlersRef.current.noteOff(msg.midi, 'midi');
      else if (msg.type === 'pedal') handlersRef.current.pedal(msg.active);
      else if (msg.type === 'allNotesOff') {
        handlersRef.current.releaseSource('midi');
        handlersRef.current.pedal(false);
      }
    });

    const handleWindowBlur = () => {
      handlersRef.current.releaseAllHeld();
    };
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      window.removeEventListener('blur', handleWindowBlur);
      unsubState();
      unsubMsg();
      handlersRef.current.releaseAllHeld();
      controller.dispose();
      controllerRef.current = null;
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = null;
      }
    };
  }, []);

  const externalActions = useMemo<MidiPracticeExternalActions>(
    () => ({
      noteOn: (midi, velocity = 0.78) => handlersRef.current.noteOn(midi, velocity, 'ext'),
      noteOff: (midi) => handlersRef.current.noteOff(midi, 'ext'),
      skipStep: () => handlersRef.current.skipStep(),
      resetSteps: () => handlersRef.current.resetSteps(),
      seekBeat: (beat) => handlersRef.current.seekBeat(beat),
    }),
    [],
  );

  useEffect(() => {
    if (!actionsRef) return;
    actionsRef.current = externalActions;
    return () => {
      if (actionsRef.current === externalActions) actionsRef.current = null;
    };
  }, [actionsRef, externalActions]);

  useEffect(() => {
    const built = buildPracticeSteps(song.notes, handMode);
    setPracticeSteps(built);
    if (!practiceRef.current) return;

    const session = new FollowAlongSession(built);
    sessionRef.current = session;
    const engine = engineRef.current;
    const curBeat = engine?.getSnapshot().currentBeat ?? 0;
    const p = session.seekToBeat(curBeat);
    setProgress(p);
    if (engine) {
      if (engine.getSnapshot().isPlaying) engine.pause();
      engine.seekBeat(p.playheadBeat ?? Math.min(song.totalBeats, curBeat));
    }
  }, [song, handMode, engineRef]);

  useEffect(() => {
    return () => {
      onPracticeActiveChange(false);
      onPedalChange(false);
    };
  }, [onPracticeActiveChange, onPedalChange]);

  const setPracticeMode = useCallback(
    (next: boolean) => {
      practiceRef.current = next;
      setPracticeEnabled(next);
      onPracticeActiveChange(next);
    },
    [onPracticeActiveChange],
  );

  const enablePractice = useCallback(() => {
    onRequestScorePause();
    void pianoAudio.recoverAfterBackground({ fromGesture: true });
    const built = buildPracticeSteps(song.notes, handMode);
    const session = new FollowAlongSession(built);
    sessionRef.current = session;
    const engine = engineRef.current;
    let curBeat = engine?.getSnapshot().currentBeat ?? 0;
    if (built.length > 0 && curBeat >= built[built.length - 1].startBeat) curBeat = 0;
    const p = session.seekToBeat(curBeat);
    setPracticeSteps(built);
    setProgress(p);
    setPracticeMode(true);
    if (engine) {
      if (engine.getSnapshot().isPlaying) engine.pause();
      engine.seekBeat(p.playheadBeat ?? 0);
    }
  }, [engineRef, handMode, onRequestScorePause, setPracticeMode, song.notes]);

  const disablePractice = useCallback(() => {
    sessionRef.current = null;
    setProgress(null);
    setPracticeMode(false);
  }, [setPracticeMode]);

  const handleConnect = useCallback(() => {
    onRequestScorePause();
    void pianoAudio.recoverAfterBackground({ fromGesture: true });
    void controllerRef.current?.connect();
  }, [onRequestScorePause]);

  const handleDisconnect = useCallback(() => {
    controllerRef.current?.disconnect();
  }, []);

  const handleSelectInput = useCallback((id: string) => {
    controllerRef.current?.selectInput(id);
  }, []);

  const handleHandModeClick = useCallback(
    (mode: HandPracticeMode) => {
      onRequestScorePause();
      onUpdateHandMode(mode);
    },
    [onRequestScorePause, onUpdateHandMode],
  );

  const statusDotClass = practiceEnabled
    ? 'mp-dock-dot mp-dock-dot-practice'
    : midiState.status === 'connected'
      ? 'mp-dock-dot mp-dock-dot-connected'
      : 'mp-dock-dot';

  const currentStep =
    progress && !progress.finished && progress.stepIndex >= 0 && progress.stepIndex < practiceSteps.length
      ? practiceSteps[progress.stepIndex]
      : null;
  const preferFlats = (song.keySignature?.sharps ?? 0) < 0;
  const panelClass = `mp-dock-panel${wrongFlash ? ' mp-flash-wrong' : ''}`;

  return (
    <div className={`mp-dock-root${theme === 'light' ? ' mp-theme-light' : ''}`}>
      <style>{MIDI_PRACTICE_CSS}</style>
      {!open && (
        <button
          type="button"
          className="mp-dock-launcher"
          onClick={() => {
            onRequestScorePause();
            setOpen(true);
          }}
        >
          <span className={statusDotClass} aria-hidden="true" />
          <Music size={14} aria-hidden="true" />
          <span>{t.openDock}</span>
        </button>
      )}

      {open && (
        <section className={panelClass} aria-label={t.title}>
          <div className="mp-dock-header">
            <h3 className="mp-dock-title">{t.title}</h3>
            <button
              type="button"
              className="mp-dock-close"
              aria-label={t.closeAria}
              title={t.closeAria}
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </div>

          <div
            className={`mp-dock-status${midiState.status === 'error' ? ' mp-dock-status-error' : ''}`}
          >
            {midiState.status === 'connecting' && t.connecting}
            {midiState.status === 'connected' &&
              (midiState.inputs.length > 0
                ? t.statusConnected(midiState.inputs.length)
                : t.noInputDevices)}
            {(midiState.status === 'idle' || midiState.status === 'unsupported') && t.statusIdle}
            {midiState.status === 'error' &&
              `${t.errorLabel}${midiState.error ? `: ${midiState.error}` : ''}`}
          </div>

          {midiState.supported && (
            <div className="mp-dock-btn-row">
              {midiState.status !== 'connected' ? (
                <button
                  type="button"
                  className="mp-dock-btn mp-dock-btn-primary"
                  disabled={midiState.status === 'connecting'}
                  onClick={handleConnect}
                >
                  {midiState.status === 'error' ? t.reconnectBtn : t.connectBtn}
                </button>
              ) : (
                <button type="button" className="mp-dock-btn" onClick={handleDisconnect}>
                  {t.disconnectBtn}
                </button>
              )}
              {midiState.status !== 'connected' && (
                <button
                  type="button"
                  className="mp-dock-btn"
                  disabled={midiState.status === 'connecting'}
                  onClick={handleConnect}
                >
                  {t.reconnectBtn}
                </button>
              )}
            </div>
          )}

          <div className="mp-dock-btn-row">
            <button type="button" className="mp-dock-btn" onClick={() => setShowHelp((v) => !v)}>
              {t.helpToggle}
            </button>
          </div>

          {showHelp && (
            <>
              <div className="mp-dock-hint-box">
                <p>{t.ipadHint}</p>
                <p>{t.desktopHint}</p>
                <p>{t.permissionHint}</p>
                <a
                  className="mp-dock-link"
                  href="https://apps.apple.com/app/midiweb-browser/id6757226617"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t.midiwebLink}
                </a>
              </div>
            </>
          )}

          {midiState.status === 'connected' && midiState.inputs.length > 0 && (
            <div className="mp-dock-btn-row">
              <select
                className="mp-dock-select"
                aria-label={t.inputSelectAria}
                value={midiState.selectedInputId}
                onChange={(e) => handleSelectInput(e.target.value)}
              >
                <option value={MIDI_ALL_INPUTS_ID}>{t.allInputs}</option>
                {midiState.inputs.map((input) => (
                  <option key={input.id} value={input.id}>
                    {input.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="mp-dock-seg">
            <button
              type="button"
              className={`mp-dock-btn${!practiceEnabled ? ' mp-dock-btn-active' : ''}`}
              onClick={disablePractice}
            >
              {t.freeMode}
            </button>
            <button
              type="button"
              className={`mp-dock-btn${practiceEnabled ? ' mp-dock-btn-active' : ''}`}
              onClick={enablePractice}
            >
              {t.followMode}
            </button>
          </div>

          {practiceEnabled && (
            <>
              <div className="mp-dock-hands">
                {(
                  [
                    ['both', t.handBoth],
                    ['left', t.handLeft],
                    ['right', t.handRight],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    className={`mp-dock-btn${handMode === mode ? ' mp-dock-btn-active' : ''}`}
                    onClick={() => handleHandModeClick(mode)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {practiceSteps.length === 0 && <p className="mp-dock-hint">{t.emptySteps}</p>}

              {progress && practiceSteps.length > 0 && (
                <>
                  <div className="mp-follow-stats">
                    <span>
                      {t.stepOf(
                        progress.finished
                          ? progress.totalSteps
                          : Math.max(1, progress.stepIndex + 1),
                        progress.totalSteps,
                      )}
                    </span>
                    <span>
                      {t.accuracyLabel} <strong>{progress.accuracy}%</strong>
                    </span>
                    <span>
                      {t.wrongLabel} <strong>{progress.wrongCount}</strong>
                    </span>
                    <span className={`mp-pedal-pill${midiPedalUi ? ' mp-pedal-pill-active' : ''}`}>
                      {t.pedalLabel}
                    </span>
                  </div>

                  {progress.finished ? (
                    <div className="mp-done-banner">{t.doneTitle}</div>
                  ) : (
                    <>
                      <div className="mp-target-notes">
                        {progress.targetMidis.map((midi) => {
                          const matched = progress.matchedMidis.includes(midi);
                          const finger = currentStep?.notes.find((n) => n.midi === midi)?.finger;
                          return (
                            <div
                              key={midi}
                              className={`mp-note-chip${matched ? ' mp-note-chip-matched' : ''}`}
                            >
                              <span>{midiToNoteName(midi, preferFlats)}</span>
                              {finger !== undefined && (
                                <span className="mp-note-chip-finger">{finger}</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      <p className="mp-dock-hint">{t.followHint}</p>
                    </>
                  )}

                  <div className="mp-dock-btn-row">
                    {progress.finished ? (
                      <button
                        type="button"
                        className="mp-dock-btn mp-dock-btn-primary"
                        onClick={resetSteps}
                      >
                        {t.practiceAgain}
                      </button>
                    ) : (
                      <>
                        <button type="button" className="mp-dock-btn" onClick={skipStep}>
                          {t.skipStep}
                        </button>
                        <button type="button" className="mp-dock-btn" onClick={resetSteps}>
                          {t.restartSteps}
                        </button>
                      </>
                    )}
                    <button type="button" className="mp-dock-btn" onClick={disablePractice}>
                      {t.exitFollow}
                    </button>
                  </div>
                </>
              )}
            </>
          )}

          {!practiceEnabled && (
            <p className="mp-dock-hint">
              {midiState.status === 'connected' ? t.midiFreePlayActive : t.freeHint}
            </p>
          )}

          <MiniKeyboard
            targetMidis={practiceEnabled && progress ? progress.targetMidis : []}
            remainingMidis={practiceEnabled && progress ? progress.remainingMidis : []}
            pressedMidis={activeMidis}
            ariaLabel={t.title}
          />
          <p className="mp-dock-hint">{t.sap200Tip}</p>
        </section>
      )}
    </div>
  );
};
