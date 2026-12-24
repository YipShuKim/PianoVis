import React from 'react';
import { Keyboard, Music2, RotateCcw, X } from 'lucide-react';
import {
  DEFAULT_DRUM_SETTINGS,
  type DrumPieceId,
  type DrumVisualizerSettings,
} from '../types/drums';
import { getUiText, isChineseLanguage, useAppPreferences } from '../i18n';
import { CreditsSection } from './CreditsSection';
import { FrameRateSettingSection } from './FrameRateSettingSection';

export interface DrumSettingsDrawerProps {
  open: boolean;
  settings: DrumVisualizerSettings;
  hasBackingTrack?: boolean;
  cameraAdjusted?: boolean;
  onClose: () => void;
  onResetCamera: () => void;
  onUpdateSettings: (patch: Partial<DrumVisualizerSettings>) => void;
}

interface DrumToggleRowProps {
  label: string;
  desc: string;
  checked: boolean;
  disabled?: boolean;
  onToggle: () => void;
}

const DrumToggleRow: React.FC<DrumToggleRowProps> = ({
  label,
  desc,
  checked,
  disabled = false,
  onToggle,
}) => (
  <button
    type="button"
    className="toggle-row"
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    style={disabled ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}
    onClick={onToggle}
  >
    <span className="toggle-info">
      <span className="toggle-label">{label}</span>
      <span className="toggle-desc">{desc}</span>
    </span>
    <span className={`switch ${checked ? 'on' : ''}`} aria-hidden="true" />
  </button>
);

const KEYBOARD_HINTS: readonly {
  keys: string;
  piece?: DrumPieceId;
  zh: string;
  en: string;
}[] = [
  { keys: 'B / V', piece: 'kick', zh: '底鼓', en: 'Kick' },
  { keys: 'F / J', piece: 'snare', zh: '军鼓', en: 'Snare' },
  { keys: 'H', piece: 'rimshot', zh: '敲鼓边', en: 'Cross-Stick' },
  { keys: 'D / K', piece: 'hihat-closed', zh: '闭镲', en: 'Closed HH' },
  { keys: 'E', piece: 'hihat-open', zh: '开镲', en: 'Open HH' },
  { keys: 'C', piece: 'hihat-pedal', zh: '踩镲踏板', en: 'HH Pedal' },
  { keys: 'R / T / G', zh: '高/中/落通', en: 'Hi/Mid/Flr Tom' },
  { keys: 'Q / U', zh: '左/右吊镲', en: 'Crash 1 / 2' },
  { keys: 'I / O', zh: '叮叮/镲帽', en: 'Ride / Bell' },
  { keys: 'Space', zh: '播放/暂停', en: 'Play / Pause' },
];

function getDrumResetPatch(): Partial<DrumVisualizerSettings> {
  return {
    showHands: DEFAULT_DRUM_SETTINGS.showHands,
    showFeet: DEFAULT_DRUM_SETTINGS.showFeet,
    showSticks: DEFAULT_DRUM_SETTINGS.showSticks,
    showNoteHighway: DEFAULT_DRUM_SETTINGS.showNoteHighway,
    showPieceLabels: DEFAULT_DRUM_SETTINGS.showPieceLabels,
    showSticking: DEFAULT_DRUM_SETTINGS.showSticking,
    showDynamics: DEFAULT_DRUM_SETTINGS.showDynamics,
    backingEnabled: DEFAULT_DRUM_SETTINGS.backingEnabled,
    backingVolume: DEFAULT_DRUM_SETTINGS.backingVolume,
    metronomeEnabled: DEFAULT_DRUM_SETTINGS.metronomeEnabled,
    cameraPreset: DEFAULT_DRUM_SETTINGS.cameraPreset,
    highwaySpeed: DEFAULT_DRUM_SETTINGS.highwaySpeed,
    volume: DEFAULT_DRUM_SETTINGS.volume,
    reverbMix: DEFAULT_DRUM_SETTINGS.reverbMix,
  };
}

function isDrumSettingsModified(settings: DrumVisualizerSettings): boolean {
  const defaults = getDrumResetPatch();
  return (Object.keys(defaults) as (keyof DrumVisualizerSettings)[]).some((key) => {
    const expected = defaults[key];
    if (
      key === 'highwaySpeed' ||
      key === 'volume' ||
      key === 'reverbMix' ||
      key === 'backingVolume'
    ) {
      return (
        typeof expected === 'number' &&
        Math.abs(Number(settings[key]) - expected) >= 0.005
      );
    }
    return settings[key] !== expected;
  });
}

export const DrumSettingsDrawer: React.FC<DrumSettingsDrawerProps> = React.memo(
  ({
    open,
    settings,
    hasBackingTrack = false,
    cameraAdjusted = false,
    onClose,
    onResetCamera,
    onUpdateSettings,
  }) => {
    const { lang } = useAppPreferences();
    const isZh = isChineseLanguage(lang);
    const t = getUiText(lang);
    const dt = t.drums;
    const modified = isDrumSettingsModified(settings);

    return (
      <>
        <div
          className={`drawer-backdrop ${open ? 'open' : ''}`}
          onClick={onClose}
          aria-hidden="true"
        />
        <aside
          className={`settings-drawer drum-settings-drawer ${open ? 'open' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={dt.settingsTitle}
        >
          <div className="drawer-header">
            <h2 className="drawer-title">
              {dt.settingsTitle}
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {modified && (
                <button
                  type="button"
                  className="drawer-reset-all-btn is-modified"
                  onClick={() => onUpdateSettings(getDrumResetPatch())}
                >
                  <RotateCcw size={12} />
                  <span>{t.settingsDrawer.resetDefaultsBtn}</span>
                </button>
              )}
              <button
                type="button"
                className="btn-icon"
                onClick={onClose}
                aria-label={t.settingsDrawer.closeAria}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="drawer-body">
            {/* View Mode & 3D Stage */}
            <section className="drawer-section">
              <div className="drawer-section-head">
                <h3 className="drawer-section-title">
                  {t.settingsDrawer.sectionStage}
                </h3>
              </div>
              <div className="drawer-card">
                <div className="drawer-block">
                  <div className="drawer-row-head">
                    <span className="drawer-row-label">
                      {dt.viewModeLabel}
                    </span>
                  </div>
                  <div
                    className="drawer-segmented drawer-segmented-2"
                    role="group"
                    aria-label={dt.viewModeLabel}
                  >
                    <button
                      type="button"
                      className={`drawer-choice ${settings.mode === 'stage' ? 'active' : ''}`}
                      aria-pressed={settings.mode === 'stage'}
                      onClick={() => onUpdateSettings({ mode: 'stage' })}
                    >
                      {dt.modeStage}
                    </button>
                    <button
                      type="button"
                      className={`drawer-choice ${settings.mode === 'sheet' ? 'active' : ''}`}
                      aria-pressed={settings.mode === 'sheet'}
                      onClick={() => onUpdateSettings({ mode: 'sheet' })}
                    >
                      {dt.modeSheet}
                    </button>
                  </div>
                </div>

                <div className="drawer-block">
                  <div className="drawer-row-head">
                    <span className="drawer-row-label">
                      {t.settingsDrawer.cameraLabel}
                    </span>
                    {cameraAdjusted && (
                      <button
                        type="button"
                        className="drawer-inline-action"
                        onClick={onResetCamera}
                      >
                        <RotateCcw size={11} />
                        <span>{t.settingsDrawer.cameraResetBtn}</span>
                      </button>
                    )}
                  </div>
                  <div
                    className="drawer-segmented drawer-segmented-2"
                    role="group"
                    aria-label={t.settingsDrawer.cameraLabel}
                  >
                    {dt.cameraChoices.map((cam) => {
                      const active = settings.cameraPreset === cam.value;
                      return (
                        <button
                          key={cam.value}
                          type="button"
                          className={`drawer-choice ${active ? 'active' : ''}`}
                          aria-pressed={active}
                          onClick={() => {
                            onUpdateSettings({ cameraPreset: cam.value });
                            onResetCamera();
                          }}
                        >
                          {cam.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <DrumToggleRow
                  label={dt.showHands}
                  desc={dt.showHandsDesc}
                  checked={settings.showHands}
                  onToggle={() =>
                    onUpdateSettings({ showHands: !settings.showHands })
                  }
                />
                <DrumToggleRow
                  label={dt.showFeet}
                  desc={dt.showFeetDesc}
                  checked={settings.showFeet}
                  onToggle={() =>
                    onUpdateSettings({ showFeet: !settings.showFeet })
                  }
                />
                <DrumToggleRow
                  label={dt.showSticks}
                  desc={dt.showSticksDesc}
                  checked={settings.showSticks}
                  onToggle={() =>
                    onUpdateSettings({ showSticks: !settings.showSticks })
                  }
                />
                <DrumToggleRow
                  label={dt.showPieceLabels}
                  desc={dt.showPieceLabelsDesc}
                  checked={settings.showPieceLabels}
                  onToggle={() =>
                    onUpdateSettings({ showPieceLabels: !settings.showPieceLabels })
                  }
                />
                <DrumToggleRow
                  label={dt.showNoteHighway}
                  desc={dt.showNoteHighwayDesc}
                  checked={settings.showNoteHighway}
                  onToggle={() =>
                    onUpdateSettings({ showNoteHighway: !settings.showNoteHighway })
                  }
                />

                <div className="drawer-slider-row">
                  <div className="drawer-slider-top">
                    <span className="drawer-row-label">
                      {dt.highwaySpeed}
                    </span>
                    <span className="drawer-value-readout">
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

            <FrameRateSettingSection />

            {/* Notation & Dynamics */}
            <section className="drawer-section">
              <div className="drawer-section-head">
                <h3 className="drawer-section-title">
                  {dt.notationSectionTitle}
                </h3>
              </div>
              <div className="drawer-card">
                <DrumToggleRow
                  label={dt.showSticking}
                  desc={dt.showStickingDesc}
                  checked={settings.showSticking}
                  onToggle={() =>
                    onUpdateSettings({ showSticking: !settings.showSticking })
                  }
                />
                <DrumToggleRow
                  label={dt.showDynamics}
                  desc={dt.showDynamicsDesc}
                  checked={settings.showDynamics}
                  onToggle={() =>
                    onUpdateSettings({ showDynamics: !settings.showDynamics })
                  }
                />
              </div>
            </section>

            {/* Synchronized Piano Backing Track */}
            <section className="drawer-section">
              <div
                className="drawer-section-head"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <h3
                  className="drawer-section-title"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <Music2 size={13} />
                  <span>{dt.backingTrackBadge}</span>
                </h3>
                <span
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: hasBackingTrack
                      ? 'rgba(245, 158, 11, 0.16)'
                      : 'rgba(148, 163, 184, 0.12)',
                    color: hasBackingTrack ? '#f59e0b' : 'inherit',
                    opacity: hasBackingTrack ? 1 : 0.72,
                    border: hasBackingTrack
                      ? '1px solid rgba(245, 158, 11, 0.36)'
                      : '1px solid rgba(148, 163, 184, 0.22)',
                  }}
                >
                  {hasBackingTrack ? dt.backingAvailable : dt.pureDrumBadge}
                </span>
              </div>
              <div
                className="drawer-card"
                style={
                  hasBackingTrack
                    ? {
                        borderColor: 'rgba(245, 158, 11, 0.30)',
                      }
                    : { opacity: 0.78 }
                }
              >
                <DrumToggleRow
                  label={dt.backingEnabled}
                  desc={
                    hasBackingTrack ? dt.backingEnabledDesc : dt.pureDrumHint
                  }
                  checked={hasBackingTrack ? settings.backingEnabled : false}
                  disabled={!hasBackingTrack}
                  onToggle={() => {
                    if (!hasBackingTrack) return;
                    onUpdateSettings({ backingEnabled: !settings.backingEnabled });
                  }}
                />
                <div
                  className="drawer-slider-row"
                  style={
                    !hasBackingTrack || !settings.backingEnabled
                      ? { opacity: 0.48 }
                      : undefined
                  }
                >
                  <div className="drawer-slider-top">
                    <span className="drawer-row-label">
                      {dt.backingVolume}
                    </span>
                    <span className="drawer-value-readout">
                      {Math.round(settings.backingVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    className="pv-slider"
                    min={0}
                    max={1}
                    step={0.01}
                    disabled={!hasBackingTrack || !settings.backingEnabled}
                    value={settings.backingVolume}
                    onChange={(e) =>
                      onUpdateSettings({ backingVolume: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
            </section>

            {/* Audio & Rhythm */}
            <section className="drawer-section">
              <div className="drawer-section-head">
                <h3 className="drawer-section-title">
                  {t.settingsDrawer.sectionAudio}
                </h3>
              </div>
              <div className="drawer-card">
                <div className="drawer-slider-row">
                  <div className="drawer-slider-top">
                    <span className="drawer-row-label">
                      {dt.drumVolume}
                    </span>
                    <span className="drawer-value-readout">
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
                  <div className="drawer-slider-top">
                    <span className="drawer-row-label">
                      {dt.reverbMix}
                    </span>
                    <span className="drawer-value-readout">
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

                <DrumToggleRow
                  label={t.settingsDrawer.metronomeLabel}
                  desc={t.settingsDrawer.metronomeDesc}
                  checked={settings.metronomeEnabled}
                  onToggle={() =>
                    onUpdateSettings({
                      metronomeEnabled: !settings.metronomeEnabled,
                    })
                  }
                />
              </div>
            </section>

            {/* Keyboard Drum Shortcuts */}
            <section className="drawer-section">
              <div className="drawer-section-head">
                <h3
                  className="drawer-section-title"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <Keyboard size={13} />
                  <span>{dt.keyboardShortcutsTitle}</span>
                </h3>
              </div>
              <div className="drawer-card" style={{ padding: '10px 12px' }}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: '6px 10px',
                    fontSize: '0.73rem',
                  }}
                >
                  {KEYBOARD_HINTS.map((item) => {
                    const label = item.piece
                      ? (t.sheet.drumLegendItems?.[item.piece] ?? (isZh ? item.zh : item.en))
                      : item.keys === 'Space'
                        ? t.settingsDrawer.shortcutPlayPause
                        : isZh
                          ? item.zh
                          : item.en;
                    return (
                      <div
                        key={item.keys}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                          padding: '3px 0',
                        }}
                      >
                        <span style={{ opacity: 0.86 }}>{label}</span>
                        <kbd
                          style={{
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                            fontSize: '0.67rem',
                            fontWeight: 700,
                            padding: '2px 5px',
                            borderRadius: 5,
                            background: 'rgba(148, 163, 184, 0.16)',
                            border: '1px solid rgba(148, 163, 184, 0.28)',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {item.keys}
                        </kbd>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            <CreditsSection />
          </div>
        </aside>
      </>
    );
  },
);

DrumSettingsDrawer.displayName = 'DrumSettingsDrawer';

export default DrumSettingsDrawer;
