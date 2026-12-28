import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ListMusic,
  Mic,
  Minus,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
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
import type { VisualizerPlaylistControls } from '../utils/playlistQueue';
import { getUiText, useAppPreferences } from '../i18n';
import {
  resolveLocalizedSongTitle,
  useLocalizedCatalog,
} from '../data/localizedCatalogLoader';
import { FavoriteButton, useFavorites } from './FavoriteButton';
import { PedalLyreWidget } from './PedalLyreWidget';
import {
  beatToMeasureInfo,
  formatTime,
  getBeatsPerMeasure,
  MUSIC_TERM_LABELS,
} from '../utils/musicTheory';
import {
  computePlaybackProgressRatio,
  createControlBarProgressSyncState,
  syncControlBarProgressDom,
} from '../utils/playbackDomSync';
import { beatToBaseSec, createTempoMap } from '../utils/tempoMap';

const WAVEFORM_BARS = 120;
const WAVEFORM_SVG_W = 1000;
const WAVEFORM_SVG_H = 30;
const WAVEFORM_BAR_PITCH = WAVEFORM_SVG_W / WAVEFORM_BARS;
const WAVEFORM_BAR_W = Math.max(3.6, WAVEFORM_BAR_PITCH * 0.56);
const WAVEFORM_MAX_H = 22;

export interface ControlBarCameraOption {
  value: string;
  label: string;
  title: string;
}

export interface ControlBarProps {
  song: SongDefinition;
  snapshot: PlaybackSnapshot;
  snapshotRef?: React.MutableRefObject<PlaybackSnapshot>;
  progressUpdaterRef?: React.MutableRefObject<
    ((beat: number, timeSec: number, totalBeats: number) => void) | null
  >;
  settings: VisualizerSettings;
  instrument?: 'piano' | 'violin' | 'guitar' | 'drums';
  customCameraOptions?: readonly ControlBarCameraOption[];
  activeCameraValue?: string;
  onSelectCamera?: (value: string) => void;
  loopA?: number | null;
  loopB?: number | null;
  onToggleLoop?: () => void;
  loopTitle?: string;
  loopAriaLabel?: string;
  onTogglePlay: () => void;
  onRestart: () => void;
  onSeekBeat: (beat: number) => void;
  onResetCamera?: () => void;
  onUpdateSettings: (patch: Partial<VisualizerSettings>) => void;
  showPedal?: boolean;
  pedalActive?: boolean;
  pedalUpdaterRef?: React.MutableRefObject<((active: boolean) => void) | null>;
  onManualPedalChange?: (active: boolean) => void;
  playlist?: VisualizerPlaylistControls;
  playlistOpen?: boolean;
  onTogglePlaylist?: () => void;
}

const ControlBarInner: React.FC<ControlBarProps> = ({
  song,
  snapshot,
  snapshotRef,
  progressUpdaterRef,
  settings,
  instrument = 'piano',
  customCameraOptions,
  activeCameraValue,
  onSelectCamera,
  loopA = null,
  loopB = null,
  onToggleLoop,
  loopTitle,
  loopAriaLabel,
  onTogglePlay,
  onRestart,
  onSeekBeat,
  onResetCamera,
  onUpdateSettings,
  showPedal = false,
  pedalActive = false,
  pedalUpdaterRef,
  onManualPedalChange,
  playlist,
  playlistOpen = false,
  onTogglePlaylist,
}) => {
  const isNonPiano = instrument === 'violin' || instrument === 'guitar' || instrument === 'drums';
  const { lang } = useAppPreferences();
  const text = getUiText(lang);
  const cb = text.controlBar;
  const { isFavorite, onToggleFavorite } = useFavorites(instrument);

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
      { value: 'left', label: text.common.leftHand, title: cb.handLeftTitle, activeClass: 'active-lh' },
      { value: 'both', label: text.common.bothHands, title: cb.handBothTitle, activeClass: 'active' },
      { value: 'right', label: text.common.rightHand, title: cb.handRightTitle, activeClass: 'active-rh' },
    ],
    [text, cb],
  );

  const noteBadgeOptions = useMemo<{ value: NoteBadgeMode; label: string; title: string }[]>(
    () => [
      { value: 'finger', label: cb.badgeFinger, title: cb.badgeFingerTitle },
      { value: 'solfege', label: cb.badgeSolfege, title: cb.badgeSolfegeTitle },
      { value: 'note', label: cb.badgeNote, title: cb.badgeNoteTitle },
      { value: 'jianpu', label: cb.badgeJianpu, title: cb.badgeJianpuTitle },
      { value: 'none', label: cb.badgeOff, title: cb.badgeOffTitle },
    ],
    [cb],
  );

  const trackRef = useRef<HTMLDivElement | null>(null);
  const trackRectRef = useRef({ left: 0, width: 0, pixels: 0 });
  const fillRef = useRef<HTMLDivElement | null>(null);
  const fillInnerRef = useRef<SVGSVGElement | null>(null);
  const thumbCarrierRef = useRef<HTMLDivElement | null>(null);
  const hoverTipRef = useRef<HTMLDivElement | null>(null);
  const currentTimeRef = useRef<HTMLSpanElement | null>(null);
  const lastVolumeRef = useRef<number>(settings.volume > 0 ? settings.volume : 0.85);
  const draggingRef = useRef(false);
  const [dragging, setDragging] = useState(false);

  const refreshTrackRect = () => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    trackRectRef.current = {
      left: rect.left,
      width: rect.width,
      pixels: Math.round(rect.width * (window.devicePixelRatio || 1)),
    };
  };

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    refreshTrackRect();
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            refreshTrackRect();
          })
        : null;
    ro?.observe(el);
    window.addEventListener('resize', refreshTrackRect);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', refreshTrackRect);
    };
  }, []);

  const initialRatio = computePlaybackProgressRatio(
    snapshot.currentBeat,
    snapshot.totalBeats,
  );
  const initialPct = initialRatio * 100;

  useEffect(() => {
    if (!progressUpdaterRef) return;
    const syncState = createControlBarProgressSyncState();

    const applyProgress = (beat: number, timeSec: number, totalBeats: number) => {
      syncControlBarProgressDom(
        {
          fillEl: fillRef.current,
          fillInnerEl: fillInnerRef.current,
          thumbCarrierEl: thumbCarrierRef.current,
          currentTimeEl: currentTimeRef.current,
          trackEl: trackRef.current,
          trackPixels: snapshotRef?.current.isPlaying && !draggingRef.current
            ? trackRectRef.current.pixels
            : undefined,
        },
        syncState,
        beat,
        timeSec,
        totalBeats,
        formatTime,
      );
    };

    progressUpdaterRef.current = applyProgress;
    const live = snapshotRef?.current ?? snapshot;
    applyProgress(live.currentBeat, live.currentTimeSec, live.totalBeats);

    return () => {
      if (progressUpdaterRef.current === applyProgress) {
        progressUpdaterRef.current = null;
      }
    };
    // Keep updater stable across unrelated re-renders; live frames flow via snapshotRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progressUpdaterRef, snapshotRef]);

  const timelineSvgData = useMemo(() => {
    const total = Math.max(1, song.totalBeats);
    const beatsPerMeasure = getBeatsPerMeasure(song.timeSignature);
    const pickup = song.pickupBeats ?? 0;

    // Build 120-bar note density + velocity waveform profile once per song.
    const rawEnergy = new Float32Array(WAVEFORM_BARS);
    const rhEnergy = new Float32Array(WAVEFORM_BARS);
    const lhEnergy = new Float32Array(WAVEFORM_BARS);
    for (let i = 0; i < song.notes.length; i++) {
      const n = song.notes[i];
      const start = Math.max(0, n.startBeat);
      const end = Math.min(total, n.startBeat + Math.max(0.18, n.durationBeats));
      const b0 = Math.max(0, Math.min(WAVEFORM_BARS - 1, Math.floor((start / total) * WAVEFORM_BARS)));
      const b1 = Math.max(b0, Math.min(WAVEFORM_BARS - 1, Math.floor((end / total) * WAVEFORM_BARS)));
      const vel = Math.max(0.2, Math.min(1, n.velocity));
      const span = b1 - b0 + 1;
      const contrib = vel / Math.pow(span, 0.45);
      for (let b = b0; b <= b1; b++) {
        rawEnergy[b] += contrib;
        if (n.hand === 'right') rhEnergy[b] += contrib;
        else lhEnergy[b] += contrib;
      }
    }

    // Light 3-tap smoothing so sparse passages look musical and organic.
    const smoothed = new Float32Array(WAVEFORM_BARS);
    let maxVal = 0.001;
    for (let i = 0; i < WAVEFORM_BARS; i++) {
      const prev = i > 0 ? rawEnergy[i - 1] : rawEnergy[i];
      const next = i < WAVEFORM_BARS - 1 ? rawEnergy[i + 1] : rawEnergy[i];
      const val = prev * 0.2 + rawEnergy[i] * 0.6 + next * 0.2;
      smoothed[i] = val;
      if (val > maxVal) maxVal = val;
    }

    const bars: { x: number; y: number; w: number; h: number; bias: number }[] = [];
    for (let i = 0; i < WAVEFORM_BARS; i++) {
      const norm = smoothed[i] <= 0 ? 0 : Math.pow(smoothed[i] / maxVal, 0.68);
      const heightRatio = Math.max(0.15, Math.min(1, 0.15 + norm * 0.85));
      const h = heightRatio * WAVEFORM_MAX_H;
      const y = (WAVEFORM_SVG_H - 3 - h) * 0.5 + 1.5;
      const totalHand = rhEnergy[i] + lhEnergy[i];
      const bias = totalHand > 0 ? (rhEnergy[i] - lhEnergy[i]) / totalHand : 0;
      bars.push({
        x: Number((i * WAVEFORM_BAR_PITCH + (WAVEFORM_BAR_PITCH - WAVEFORM_BAR_W) * 0.5).toFixed(2)),
        y: Number(y.toFixed(2)),
        w: Number(WAVEFORM_BAR_W.toFixed(2)),
        h: Number(h.toFixed(2)),
        bias: Number(bias.toFixed(2)),
      });
    }

    // 4- or 8-bar structural section ticks along the bottom rail.
    const totalMeasures = Math.max(1, Math.ceil((total - pickup) / Math.max(0.5, beatsPerMeasure)));
    const tickStride = totalMeasures > 64 ? 8 : 4;
    const ticks: { x: number; major: boolean }[] = [];
    let barIdx = 0;
    for (let b = pickup; b < total; b += beatsPerMeasure) {
      if (b > 0.01 && barIdx % tickStride === 0) {
        ticks.push({
          x: Number(((b / total) * WAVEFORM_SVG_W).toFixed(2)),
          major: barIdx % (tickStride * 2) === 0,
        });
      }
      barIdx++;
    }

    const pedals = song.pedalEvents.map((p) => ({
      x: Number(((p.startBeat / total) * WAVEFORM_SVG_W).toFixed(2)),
      w: Number(Math.max(3, ((p.endBeat - p.startBeat) / total) * WAVEFORM_SVG_W).toFixed(2)),
    }));
    return { bars, ticks, pedals };
  }, [song]);

  const tempoMap = useMemo(
    () => createTempoMap(song.bpm, song.tempoChanges),
    [song.bpm, song.tempoChanges],
  );

  const updateHoverPreview = (clientX: number) => {
    const el = trackRef.current;
    const tip = hoverTipRef.current;
    if (!el || !tip || song.totalBeats <= 0) return;
    if (trackRectRef.current.width <= 0) {
      refreshTrackRect();
    }
    const rect = trackRectRef.current;
    const width = Math.max(1, rect.width);
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / width));
    const beat = ratio * song.totalBeats;
    const timeSec = beatToBaseSec(tempoMap, beat) / Math.max(0.1, settings.tempoScale || 1);
    const { measure, isPickup } = beatToMeasureInfo(beat, song.timeSignature, song.pickupBeats ?? 0);
    const barLabel = isPickup
      ? text.visualizer.pickupLabel
      : text.visualizer.measureOnly(measure);
    const nextText = `${formatTime(timeSec)} · ${barLabel}`;
    if (tip.textContent !== nextText) {
      tip.textContent = nextText;
    }
    const clampedPx = Math.max(width * 0.06, Math.min(width * 0.94, ratio * width));
    tip.style.transform = `translate3d(${clampedPx.toFixed(1)}px, 0, 0) translateX(-50%)`;
    tip.style.opacity = '1';
  };

  const hideHoverPreview = () => {
    if (hoverTipRef.current) {
      hoverTipRef.current.style.opacity = '0';
    }
  };

  const seekFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el || song.totalBeats <= 0) return;
    if (trackRectRef.current.width <= 0) {
      refreshTrackRect();
    }
    const rect = trackRectRef.current;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    onSeekBeat(ratio * song.totalBeats);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    refreshTrackRect();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic or unsupported pointer capture
    }
    draggingRef.current = true;
    setDragging(true);
    updateHoverPreview(e.clientX);
    seekFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    updateHoverPreview(e.clientX);
    const active = draggingRef.current || (e.pointerType === 'mouse' && (e.buttons & 1) === 1);
    if (!active) return;
    seekFromClientX(e.clientX);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current && !dragging) return;
    draggingRef.current = false;
    setDragging(false);
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    finishDrag(e);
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

  const localizedCatalog = useLocalizedCatalog(lang, instrument);
  const prevTitle = playlist?.prevTrack
    ? resolveLocalizedSongTitle(playlist.prevTrack, lang, localizedCatalog)
    : undefined;
  const nextTitle = playlist?.nextTrack
    ? resolveLocalizedSongTitle(playlist.nextTrack, lang, localizedCatalog)
    : undefined;
  const playlistTotal = playlist?.state.orderedItems.length ?? 0;
  const playlistPos =
    playlistTotal > 0 ? Math.max(1, Math.min(playlistTotal, (playlist?.state.currentIndex ?? 0) + 1)) : 0;
  const playMode = playlist?.state.mode ?? 'list-loop';
  const isSingleLoop = playMode === 'single-loop';
  const playModeTooltip = playlist
    ? cb.playModeButtonTitle(playMode, nextTitle)
    : undefined;
  const playModeAria =
    playMode === 'single-loop'
      ? cb.playModeSingleLoop
      : playMode === 'shuffle'
        ? cb.playModeShuffle
        : cb.playModeListLoop;

  return (
    <footer className="control-bar" aria-label={cb.ariaLabel}>
      {/* Concert-Console Waveform Timeline Scrubber */}
      <div className="timeline-row">
        <span ref={currentTimeRef} className="time-readout current time-pill">
          {formatTime(snapshot.currentTimeSec)}
        </span>

        <div
          ref={trackRef}
          className={`timeline-track progress-waveform-well${dragging ? ' is-dragging' : ''}`}
          role="slider"
          aria-label={cb.progressAria}
          aria-valuemin={0}
          aria-valuemax={Math.round(snapshot.totalBeats)}
          aria-valuenow={Math.round(snapshot.currentBeat * 10) / 10}
          tabIndex={0}
          onPointerEnter={refreshTrackRect}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onLostPointerCapture={handlePointerUp}
          onPointerLeave={() => {
            if (!draggingRef.current) hideHoverPreview();
          }}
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
          <div ref={hoverTipRef} className="progress-hover-tip" aria-hidden="true" />

          <div className="timeline-rail">
            {/* Optional A-B Loop Highlight Region */}
            {loopA !== null && song.totalBeats > 0 && (
              <div
                className="violin-loop-region"
                style={{
                  left: `${((loopA / song.totalBeats) * 100).toFixed(2)}%`,
                  width:
                    loopB !== null
                      ? `${Math.max(0.6, ((loopB - loopA) / song.totalBeats) * 100).toFixed(2)}%`
                      : '3px',
                }}
                aria-hidden="true"
              />
            )}

            {/* Unplayed muted waveform + 4/8-bar ticks + pedal track */}
            <svg
              className="progress-waveform-svg is-base"
              viewBox={`0 0 ${WAVEFORM_SVG_W} ${WAVEFORM_SVG_H}`}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {timelineSvgData.bars.map((bar, idx) => (
                <rect
                  key={idx}
                  className={bar.bias < -0.25 ? 'wf-bar wf-bar-lh' : bar.bias > 0.25 ? 'wf-bar wf-bar-rh' : 'wf-bar'}
                  x={bar.x}
                  y={bar.y}
                  width={bar.w}
                  height={bar.h}
                  rx={1.8}
                />
              ))}
              {timelineSvgData.ticks.map((t, idx) => (
                <line
                  key={`t-${idx}`}
                  className={t.major ? 'wf-tick is-major' : 'wf-tick'}
                  x1={t.x}
                  x2={t.x}
                  y1={t.major ? 22 : 24}
                  y2={WAVEFORM_SVG_H - 2}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              {settings.showPedal &&
                timelineSvgData.pedals.map((p, idx) => (
                  <rect
                    key={`p-${idx}`}
                    className="wf-pedal"
                    x={p.x}
                    y={WAVEFORM_SVG_H - 2.2}
                    width={p.w}
                    height="2"
                    rx="1"
                  />
                ))}
            </svg>

            {/* Played amber-gold waveform mask via pure-compositor inverse translate3d (zero React renders, zero clipPath repaint) */}
            <div
              ref={fillRef}
              className="progress-waveform-played"
              style={{ transform: `translate3d(-${(100 - initialPct).toFixed(2)}%, 0, 0)` }}
              aria-hidden="true"
            >
              <svg
                ref={fillInnerRef}
                className="progress-waveform-svg is-played progress-waveform-played-inner"
                style={{ transform: `translate3d(${(100 - initialPct).toFixed(2)}%, 0, 0)` }}
                viewBox={`0 0 ${WAVEFORM_SVG_W} ${WAVEFORM_SVG_H}`}
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="pv-wf-gold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fde68a" />
                    <stop offset="52%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#b45309" />
                  </linearGradient>
                </defs>
                {timelineSvgData.bars.map((bar, idx) => (
                  <rect
                    key={idx}
                    className="wf-bar-played"
                    x={bar.x}
                    y={bar.y}
                    width={bar.w}
                    height={bar.h}
                    rx={1.8}
                    fill="url(#pv-wf-gold)"
                  />
                ))}
              </svg>
            </div>

            <div
              ref={thumbCarrierRef}
              className="timeline-thumb-carrier"
              style={{ transform: `translate3d(${initialPct.toFixed(2)}%, 0, 0)` }}
            >
              <div className="progress-playhead-needle" />
              <div className="timeline-thumb" />
            </div>
          </div>
        </div>

        <span className="time-readout time-pill">{formatTime(snapshot.totalTimeSec)}</span>
      </div>

      {/* Main Controls Row */}
      <div className="controls-row">
        {/* Transport + Speed */}
        <div className="controls-group controls-group-transport">
          {playlist && (
            <button
              type="button"
              className="btn-icon btn-icon-compact btn-track-step"
              onClick={playlist.onPrev}
              disabled={!playlist.canStep}
              title={cb.prevTrackTitle(prevTitle)}
              aria-label={cb.prevTrack}
            >
              <SkipBack size={15} fill="currentColor" />
            </button>
          )}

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

          {playlist && (
            <button
              type="button"
              className="btn-icon btn-icon-compact btn-track-step"
              onClick={playlist.onNext}
              disabled={!playlist.canStep}
              title={cb.nextTrackTitle(nextTitle)}
              aria-label={cb.nextTrack}
            >
              <SkipForward size={15} fill="currentColor" />
            </button>
          )}

          <button
            type="button"
            className="btn-icon btn-icon-compact"
            onClick={onRestart}
            title={cb.restartTitle}
            aria-label={cb.restart}
          >
            <RotateCcw size={15} />
          </button>

          <FavoriteButton active={isFavorite(song.id)} onToggle={() => onToggleFavorite(song.id)} />

          {playlist && (
            <>
              <button
                type="button"
                className={`btn-icon btn-icon-compact btn-play-mode${playMode !== 'list-loop' ? ' active is-special-mode' : ''}`}
                onClick={playlist.onCycleMode}
                title={playModeTooltip}
                aria-label={playModeAria}
                aria-pressed={playMode !== 'list-loop'}
                data-play-mode={playMode}
              >
                {playMode === 'single-loop' ? (
                  <Repeat1 size={15} />
                ) : playMode === 'shuffle' ? (
                  <Shuffle size={14} />
                ) : (
                  <Repeat size={14} />
                )}
              </button>

              {onTogglePlaylist && (
                <button
                  type="button"
                  className={`btn-playlist-toggle${playlistOpen ? ' active' : ''}`}
                  onClick={onTogglePlaylist}
                  title={cb.playlistToggleTitle(playlistPos, playlistTotal, nextTitle, isSingleLoop)}
                  aria-label={cb.playlistToggle}
                  aria-pressed={playlistOpen}
                >
                  <ListMusic size={14} />
                  {playlistTotal > 0 && (
                    <span className="btn-playlist-count">
                      {playlistPos}/{playlistTotal}
                    </span>
                  )}
                </button>
              )}
            </>
          )}

          {onToggleLoop && (
            <button
              type="button"
              className={`btn-vocal-toggle ${loopA !== null ? 'active' : ''}`}
              onClick={onToggleLoop}
              title={loopTitle}
              aria-label={loopAriaLabel ?? 'A-B Loop'}
              aria-pressed={loopA !== null && loopB !== null}
            >
              <Repeat size={13} />
              <span>
                {loopA === null
                  ? 'A–B'
                  : loopB === null
                    ? 'A → ?'
                    : 'A–B ✓'}
              </span>
            </button>
          )}

          <div className="control-sep" aria-hidden="true" />

          <div className="speed-control" title={cb.speedTitle}>
            <button
              type="button"
              className="segmented-btn speed-step-btn speed-step-down"
              onClick={() => stepTempo(-0.1)}
              aria-label={cb.speedDown}
            >
              <Minus size={13} />
            </button>
            <input
              type="range"
              className="pv-slider compact speed-slider"
              min={0.25}
              max={1.5}
              step={0.05}
              value={settings.tempoScale}
              onChange={(e) => onUpdateSettings({ tempoScale: Number(e.target.value) })}
              aria-label={cb.speedSlider}
            />
            <button
              type="button"
              className="segmented-btn speed-step-btn speed-step-up"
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

        <div className="controls-secondary-scroll">
          {/* Practice Hand + Note Badge Mode + Metronome + Camera */}
          <div className="controls-group controls-group-center">
          {!isNonPiano && (
            <>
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

              <div className="control-sep" aria-hidden="true" />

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
                        showLyricsBar: opt.value !== 'none',
                      })
                    }
                    aria-pressed={settings.noteBadgeMode === opt.value}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="control-sep" aria-hidden="true" />
            </>
          )}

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

          {!isNonPiano && (
            <button
              type="button"
              className={`btn-vocal-toggle ${settings.vocalSolfegeMode !== 'off' ? 'active' : ''}`}
              onClick={() =>
                onUpdateSettings({
                  vocalSolfegeMode:
                    settings.vocalSolfegeMode === 'off' ? settings.solfegeSystem : 'off',
                })
              }
              title={
                settings.vocalSolfegeMode !== 'off' ? cb.vocalSolfegeOn : cb.vocalSolfegeOff
              }
              aria-label={cb.vocalSolfege}
              aria-pressed={settings.vocalSolfegeMode !== 'off'}
            >
              <Mic size={14} />
              <span>{cb.vocalSolfege}</span>
            </button>
          )}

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
            {customCameraOptions && onSelectCamera
              ? customCameraOptions.map((cam) => (
                  <button
                    key={cam.value}
                    type="button"
                    className={`segmented-btn ${activeCameraValue === cam.value ? 'active-gold' : ''}`}
                    title={cam.title}
                    onClick={() => {
                      onSelectCamera(cam.value);
                      onResetCamera?.();
                    }}
                  >
                    {cam.label}
                  </button>
                ))
              : cameraOptions.map((cam) => (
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

        {/* Docked Pedal Lyre + Volume */}
        <div className="controls-group">
          {showPedal && (
            <>
              <div className="control-sep" aria-hidden="true" />
              <PedalLyreWidget
                active={Boolean(pedalActive)}
                pedalUpdaterRef={pedalUpdaterRef}
                onManualPedalChange={onManualPedalChange}
                variant="dock"
              />
            </>
          )}
          <div className="control-sep" aria-hidden="true" />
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
      </div>
    </footer>
  );
};

export const ControlBar = React.memo(ControlBarInner);
