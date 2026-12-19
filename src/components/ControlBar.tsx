import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CameraPreset,
  HandPracticeMode,
  NoteBadgeMode,
  PlaybackSnapshot,
  SongDefinition,
  VisualizerSettings,
} from '../types/piano';
import { getUiText, useAppPreferences } from '../i18n';
import {
  formatTime,
  getBeatsPerMeasure,
  MUSIC_TERM_LABELS,
} from '../utils/musicTheory';

export interface ControlBarProps {
  song: SongDefinition;
  snapshot: PlaybackSnapshot;
  snapshotRef?: React.MutableRefObject<PlaybackSnapshot>;
  progressUpdaterRef?: React.MutableRefObject<
    ((beat: number, timeSec: number, totalBeats: number) => void) | null
  >;
  settings: VisualizerSettings;
  onTogglePlay: () => void;
  onRestart: () => void;
  onSeekBeat: (beat: number) => void;
  onResetCamera?: () => void;
  onUpdateSettings: (patch: Partial<VisualizerSettings>) => void;
}

const ControlBarInner: React.FC<ControlBarProps> = ({
  song,
  snapshot,
  snapshotRef,
  progressUpdaterRef,
  settings,
  onTogglePlay,
  onRestart,
  onSeekBeat,
  onResetCamera,
  onUpdateSettings,
}) => {
  const { lang } = useAppPreferences();
  const text = getUiText(lang);
  const cb = text.controlBar;

  const cameraOptions = useMemo<{ value: CameraPreset; label: string; title: string }[]>(
    () => [
      { value: 'classic', label: cb.cameraClassic, title: cb.cameraClassicTitle },
      { value: 'performer', label: cb.cameraPerformer, title: cb.cameraPerformerTitle },
      { value: 'cinematic', label: cb.cameraCinematic, title: cb.cameraCinematicTitle },
    ],
    [cb],
  );

  const handOptions = useMemo<{ value: HandPracticeMode; label: string; title: string; activeClass: string }[]>(
    () => [
      { value: 'both', label: text.common.bothHands, title: cb.handBothTitle, activeClass: 'active' },
      { value: 'right', label: text.common.rightHand, title: cb.handRightTitle, activeClass: 'active-rh' },
      { value: 'left', label: text.common.leftHand, title: cb.handLeftTitle, activeClass: 'active-lh' },
    ],
    [text, cb],
  );

  const noteBadgeOptions = useMemo<{ value: NoteBadgeMode; label: string; title: string }[]>(
    () => [
      { value: 'finger', label: cb.badgeFinger, title: lang === 'en' ? 'Fingering' : MUSIC_TERM_LABELS.fingering },
      { value: 'solfege', label: cb.badgeSolfege, title: lang === 'en' ? 'Solfège' : MUSIC_TERM_LABELS.solfege },
      { value: 'note', label: cb.badgeNote, title: lang === 'en' ? 'Pitch Name' : MUSIC_TERM_LABELS.pitchName },
      { value: 'jianpu', label: cb.badgeJianpu, title: lang === 'en' ? 'Numbered Notation' : MUSIC_TERM_LABELS.jianpu },
      { value: 'none', label: cb.badgeOff, title: cb.badgeOffTitle },
    ],
    [cb, lang],
  );

  const trackRef = useRef<HTMLDivElement | null>(null);
  const fillRef = useRef<HTMLDivElement | null>(null);
  const thumbCarrierRef = useRef<HTMLDivElement | null>(null);
  const currentTimeRef = useRef<HTMLSpanElement | null>(null);
  const lastVolumeRef = useRef<number>(settings.volume > 0 ? settings.volume : 0.85);
  const [dragging, setDragging] = useState(false);

  const initialRatio =
    snapshot.totalBeats > 0
      ? Math.max(0, Math.min(1, snapshot.currentBeat / snapshot.totalBeats))
      : 0;
  const initialPct = initialRatio * 100;

  useEffect(() => {
    if (!progressUpdaterRef) return;
    let lastPctKey = -1;
    let lastTimeSecInt = -1;
    let lastAriaVal = -1;

    const applyProgress = (beat: number, timeSec: number, totalBeats: number) => {
      const ratio =
        totalBeats > 0 ? Math.max(0, Math.min(1, beat / totalBeats)) : 0;
      const pctKey = Math.round(ratio * 10000);
      if (pctKey !== lastPctKey) {
        lastPctKey = pctKey;
        const clampedRatio = pctKey / 10000;
        if (fillRef.current) {
          fillRef.current.style.transform = `scaleX(${clampedRatio})`;
        }
        if (thumbCarrierRef.current) {
          thumbCarrierRef.current.style.transform = `translate3d(${(clampedRatio * 100).toFixed(2)}%, 0, 0)`;
        }
      }

      const secInt = Math.max(0, Math.floor(timeSec));
      if (secInt !== lastTimeSecInt) {
        lastTimeSecInt = secInt;
        if (currentTimeRef.current) {
          currentTimeRef.current.textContent = formatTime(timeSec);
        }
      }

      const ariaVal = Math.round(beat * 10) / 10;
      if (ariaVal !== lastAriaVal) {
        lastAriaVal = ariaVal;
        if (trackRef.current) {
          trackRef.current.setAttribute('aria-valuenow', String(ariaVal));
        }
      }
    };

    progressUpdaterRef.current = applyProgress;
    const live = snapshotRef?.current ?? snapshot;
    applyProgress(live.currentBeat, live.currentTimeSec, live.totalBeats);

    return () => {
      if (progressUpdaterRef.current === applyProgress) {
        progressUpdaterRef.current = null;
      }
    };
  }, [progressUpdaterRef, snapshotRef, snapshot]);

  const timelineSvgData = useMemo(() => {
    const total = Math.max(1, song.totalBeats);
    const beatsPerMeasure = getBeatsPerMeasure(song.timeSignature);
    const pickup = song.pickupBeats ?? 0;
    const ticks: number[] = [];
    for (let b = pickup; b < total; b += beatsPerMeasure) {
      if (b > 0.01) {
        ticks.push((b / total) * 1000);
      }
    }
    const pedals = song.pedalEvents.map((p) => ({
      x: (p.startBeat / total) * 1000,
      w: Math.max(3, ((p.endBeat - p.startBeat) / total) * 1000),
    }));
    return { ticks, pedals };
  }, [song]);

  const seekFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el || song.totalBeats <= 0) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    onSeekBeat(ratio * song.totalBeats);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    seekFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    seekFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      setDragging(false);
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const stepTempo = (delta: number) => {
    const next = Math.max(0.25, Math.min(1.5, Math.round((settings.tempoScale + delta) * 20) / 20));
    onUpdateSettings({ tempoScale: next });
  };

  const handleToggleMute = () => {
    if (settings.volume > 0.01) {
      lastVolumeRef.current = settings.volume;
      onUpdateSettings({ volume: 0 });
    } else {
      onUpdateSettings({ volume: lastVolumeRef.current || 0.85 });
    }
  };

  const isDefaultTempo = Math.abs(settings.tempoScale - 1) < 0.005;

  return (
    <footer className="control-bar" aria-label={cb.ariaLabel}>
      {/* Timeline Scrubber */}
      <div className="timeline-row">
        <span ref={currentTimeRef} className="time-readout current">
          {formatTime(snapshot.currentTimeSec)}
        </span>

        <div
          ref={trackRef}
          className="timeline-track"
          role="slider"
          aria-label={cb.progressAria}
          aria-valuemin={0}
          aria-valuemax={Math.round(snapshot.totalBeats)}
          aria-valuenow={Math.round(snapshot.currentBeat * 10) / 10}
          tabIndex={0}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={(e) => {
            const curBeat = snapshotRef?.current.currentBeat ?? snapshot.currentBeat;
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              onSeekBeat(Math.min(song.totalBeats, curBeat + 1));
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              onSeekBeat(Math.max(0, curBeat - 1));
            }
          }}
        >
          <div className="timeline-rail">
            <svg
              className="timeline-overlay-svg"
              viewBox="0 0 1000 12"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {timelineSvgData.ticks.map((tx, idx) => (
                <line
                  key={`t-${idx}`}
                  x1={tx}
                  x2={tx}
                  y1="0"
                  y2="8"
                  stroke="rgba(255,255,255,0.2)"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              {settings.showPedal &&
                timelineSvgData.pedals.map((p, idx) => (
                  <rect
                    key={`p-${idx}`}
                    x={p.x}
                    y="10"
                    width={p.w}
                    height="2"
                    rx="1"
                    fill="rgba(212,175,55,0.58)"
                  />
                ))}
            </svg>

            <div
              ref={fillRef}
              className="timeline-fill"
              style={{ transform: `scaleX(${initialRatio})` }}
            />
            <div
              ref={thumbCarrierRef}
              className="timeline-thumb-carrier"
              style={{ transform: `translate3d(${initialPct}%, 0, 0)` }}
            >
              <div className="timeline-thumb" />
            </div>
          </div>
        </div>

        <span className="time-readout">{formatTime(snapshot.totalTimeSec)}</span>
      </div>

      {/* Main Controls Row */}
      <div className="controls-row">
        {/* Transport + Speed */}
        <div className="controls-group">
          <button
            type="button"
            className="btn-play"
            onClick={onTogglePlay}
            title={snapshot.isPlaying ? cb.pauseTitle : cb.playTitle}
            aria-label={snapshot.isPlaying ? cb.pause : cb.play}
          >
            {snapshot.isPlaying ? (
              <Pause size={19} fill="currentColor" />
            ) : (
              <Play size={19} fill="currentColor" style={{ marginLeft: 2 }} />
            )}
          </button>

          <button
            type="button"
            className="btn-icon"
            onClick={onRestart}
            title={cb.restartTitle}
            aria-label={cb.restart}
          >
            <RotateCcw size={16} />
          </button>

          <div className="control-divider" aria-hidden="true" />

          <div className="speed-control" title={cb.speedTitle}>
            <button
              type="button"
              className="segmented-btn"
              style={{ width: 22, padding: 0, height: 22 }}
              onClick={() => stepTempo(-0.1)}
              aria-label={cb.speedDown}
            >
              <Minus size={13} />
            </button>
            <input
              type="range"
              className="pv-slider compact"
              min={0.25}
              max={1.5}
              step={0.05}
              value={settings.tempoScale}
              onChange={(e) => onUpdateSettings({ tempoScale: Number(e.target.value) })}
              aria-label={cb.speedSlider}
            />
            <button
              type="button"
              className="segmented-btn"
              style={{ width: 22, padding: 0, height: 22 }}
              onClick={() => stepTempo(0.1)}
              aria-label={cb.speedUp}
            >
              <Plus size={13} />
            </button>
            <span className="speed-label">{settings.tempoScale.toFixed(2)}x</span>
            <button
              type="button"
              className={`speed-reset-btn ${isDefaultTempo ? 'is-default' : 'is-modified'}`}
              onClick={() => onUpdateSettings({ tempoScale: 1.0 })}
              disabled={isDefaultTempo}
              title={cb.originalSpeedTitle}
              aria-label={cb.originalSpeedTitle}
            >
              {cb.originalSpeed}
            </button>
            <span className="bpm-pill" title={MUSIC_TERM_LABELS.bpm}>
              {snapshot.effectiveBpm} BPM
            </span>
          </div>
        </div>

        {/* Practice Hand + Note Badge Mode + Metronome + Camera */}
        <div className="controls-group controls-group-center">
          <div className="segmented" role="group" aria-label={cb.handsAria}>
            {handOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`segmented-btn ${settings.handMode === opt.value ? opt.activeClass : ''}`}
                title={opt.title}
                onClick={() => onUpdateSettings({ handMode: opt.value })}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="segmented note-badge-segmented" role="group" aria-label={cb.badgeModeAria}>
            {noteBadgeOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`segmented-btn ${settings.noteBadgeMode === opt.value ? 'active-gold' : ''}`}
                title={opt.title}
                onClick={() =>
                  onUpdateSettings({
                    noteBadgeMode: opt.value,
                    showFingering: opt.value !== 'none',
                  })
                }
                aria-pressed={settings.noteBadgeMode === opt.value}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`btn-icon btn-icon-compact ${settings.metronomeEnabled ? 'active' : ''}`}
            onClick={() =>
              onUpdateSettings({ metronomeEnabled: !settings.metronomeEnabled })
            }
            title={settings.metronomeEnabled ? cb.metronomeOn : cb.metronomeOff}
            aria-label={cb.metronomeAria}
            aria-pressed={settings.metronomeEnabled}
          >
            <Timer size={16} />
          </button>

          <div
            className="segmented"
            role="group"
            aria-label={cb.cameraAria}
            title={cb.cameraHint}
          >
            <span
              className="segmented-icon"
              aria-hidden="true"
            >
              <Camera size={13} />
            </span>
            {cameraOptions.map((cam) => (
              <button
                key={cam.value}
                type="button"
                className={`segmented-btn ${settings.cameraPreset === cam.value ? 'active-gold' : ''}`}
                title={`${cam.title} — ${cb.cameraHint}`}
                onClick={() => {
                  onUpdateSettings({ cameraPreset: cam.value });
                  onResetCamera?.();
                }}
              >
                {cam.label}
              </button>
            ))}
          </div>
        </div>

        {/* Volume */}
        <div className="controls-group">
          <div className="volume-control">
            <button
              type="button"
              className="btn-icon btn-icon-compact"
              onClick={handleToggleMute}
              aria-label={settings.volume > 0 ? cb.mute : cb.unmute}
            >
              {settings.volume > 0.01 ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>
            <input
              type="range"
              className="pv-slider compact"
              min={0}
              max={1}
              step={0.01}
              value={settings.volume}
              onChange={(e) => onUpdateSettings({ volume: Number(e.target.value) })}
              aria-label={cb.volumeAria}
            />
          </div>
        </div>
      </div>
    </footer>
  );
};

export const ControlBar = React.memo(ControlBarInner);
