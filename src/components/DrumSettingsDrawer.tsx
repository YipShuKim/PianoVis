import React from 'react';
import { Keyboard, Music2, RotateCcw, X } from 'lucide-react';
import {
  DEFAULT_DRUM_SETTINGS,
  type DrumCameraPreset,
  type DrumVisualizerSettings,
} from '../types/drums';
import { getUiText, useAppPreferences } from '../i18n';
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

const DRUM_CAMERA_CHOICES: readonly {
  value: DrumCameraPreset;
  labelZh: string;
  labelEn: string;
}[] = [
  { value: 'third-person', labelZh: '第三视角', labelEn: '3rd Person' },
  { value: 'first-person', labelZh: '鼓手视角', labelEn: 'Drummer POV' },
  { value: 'overhead', labelZh: '俯拍全景', labelEn: 'Overhead' },
  { value: 'pedals', labelZh: '双脚踏板', labelEn: 'Pedals' },
  { value: 'side-profile', labelZh: '侧拍视角', labelEn: 'Side View' },
];

const KEYBOARD_HINTS: readonly {
  keys: string;
  zh: string;
  en: string;
}[] = [
  { keys: 'B / V', zh: '底鼓', en: 'Kick' },
  { keys: 'F / J', zh: '军鼓', en: 'Snare' },
  { keys: 'H', zh: '敲鼓边', en: 'Cross-Stick' },
  { keys: 'D / K', zh: '闭镲', en: 'Closed HH' },
  { keys: 'E', zh: '开镲', en: 'Open HH' },
  { keys: 'C', zh: '踩镲踏板', en: 'HH Pedal' },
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
    const isEn = lang === 'en';
    const t = getUiText(lang);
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
          aria-label={isEn ? 'Drum Settings' : '架子鼓设置'}
        >
          <div className="drawer-header">
            <h2 className="drawer-title">
              {isEn ? 'Drum Settings' : '架子鼓设置'}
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
                      {isEn ? 'View Mode' : '视图模式'}
                    </span>
                  </div>
                  <div
                    className="drawer-segmented drawer-segmented-2"
                    role="group"
                    aria-label={isEn ? 'View Mode' : '视图模式'}
                  >
                    <button
                      type="button"
                      className={`drawer-choice ${settings.mode === 'stage' ? 'active' : ''}`}
                      aria-pressed={settings.mode === 'stage'}
                      onClick={() => onUpdateSettings({ mode: 'stage' })}
                    >
                      {isEn ? '3D Stage' : '3D 舞台'}
                    </button>
                    <button
                      type="button"
                      className={`drawer-choice ${settings.mode === 'sheet' ? 'active' : ''}`}
                      aria-pressed={settings.mode === 'sheet'}
                      onClick={() => onUpdateSettings({ mode: 'sheet' })}
                    >
                      {isEn ? 'Drum Sheet' : '架子鼓谱'}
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
                    {DRUM_CAMERA_CHOICES.map((cam) => {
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
                          {isEn ? cam.labelEn : cam.labelZh}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <DrumToggleRow
                  label={isEn ? 'Show Hands' : '显示双手'}
                  desc={
                    isEn
                      ? 'Translucent matched-grip drummer hands'
                      : '显示半透明对称式握棒双手'
                  }
                  checked={settings.showHands}
                  onToggle={() =>
                    onUpdateSettings({ showHands: !settings.showHands })
                  }
                />
                <DrumToggleRow
                  label={isEn ? 'Show Feet' : '显示双脚'}
                  desc={
                    isEn
                      ? 'Kick drum and hi-hat pedal footwork'
                      : '显示底鼓与踩镲踏板双脚联动'
                  }
                  checked={settings.showFeet}
                  onToggle={() =>
                    onUpdateSettings({ showFeet: !settings.showFeet })
                  }
                />
                <DrumToggleRow
                  label={isEn ? 'Show Drumsticks' : '显示鼓棒'}
                  desc={
                    isEn
                      ? '5A hickory sticks with rebound arcs'
                      : '显示 5A 胡桃木鼓棒击打与回弹轨迹'
                  }
                  checked={settings.showSticks}
                  onToggle={() =>
                    onUpdateSettings({ showSticks: !settings.showSticks })
                  }
                />
                <DrumToggleRow
                  label={isEn ? 'Kit Piece Labels' : '鼓件标签'}
                  desc={
                    isEn
                      ? 'Display subtle labels on drums and cymbals'
                      : '在鼓面与镲片上方显示轻量标签'
                  }
                  checked={settings.showPieceLabels}
                  onToggle={() =>
                    onUpdateSettings({ showPieceLabels: !settings.showPieceLabels })
                  }
                />
                <DrumToggleRow
                  label={isEn ? 'Note Guide Ribbon' : '音符引导'}
                  desc={
                    isEn
                      ? 'Show 4-lane limb sight-reading ribbon & 3D cues'
                      : '显示四行肢体视奏带与 3D 击打预判引导'
                  }
                  checked={settings.showNoteHighway}
                  onToggle={() =>
                    onUpdateSettings({ showNoteHighway: !settings.showNoteHighway })
                  }
                />

                <div className="drawer-slider-row">
                  <div className="drawer-slider-top">
                    <span className="drawer-row-label">
                      {isEn ? 'Guide Scroll Speed' : '引导流速'}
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
                  {isEn ? 'Notation & Expression' : '鼓谱与记号'}
                </h3>
              </div>
              <div className="drawer-card">
                <DrumToggleRow
                  label={isEn ? 'Sticking Marks (R/L)' : '棒法标注 (R/L)'}
                  desc={
                    isEn
                      ? 'Show hand and foot sticking above notes and ribbon'
                      : '在鼓谱与视奏带上标注 R/L 与脚法'
                  }
                  checked={settings.showSticking}
                  onToggle={() =>
                    onUpdateSettings({ showSticking: !settings.showSticking })
                  }
                />
                <DrumToggleRow
                  label={isEn ? 'Dynamics & Ghost Notes' : '力度与鬼音'}
                  desc={
                    isEn
                      ? 'Highlight accents (>) and parenthesized ghost strokes'
                      : '区分重音记号 (>) 与括号鬼音弱击'
                  }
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
                  <span>{isEn ? 'Backing Track' : '同步原曲伴奏'}</span>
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
                  {hasBackingTrack
                    ? isEn
                      ? 'Available'
                      : '支持伴奏'
                    : isEn
                      ? 'Drums Only'
                      : '纯鼓曲目'}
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
                  label={isEn ? 'Enable Backing Track' : '原曲伴奏开关'}
                  desc={
                    hasBackingTrack
                      ? isEn
                        ? 'Synchronize real Salamander piano accompaniment'
                        : '同步演奏同源原曲伴奏（共享时钟）'
                      : isEn
                        ? 'This piece is a pure solo drum track'
                        : '纯鼓曲目，不含同步原曲伴奏轨道'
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
                      {isEn ? 'Backing Volume' : '伴奏音量'}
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
                      {isEn ? 'Drum Kit Volume' : '架子鼓音量'}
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
                      {isEn ? 'Hall Reverb' : '混响'}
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
                  <span>{isEn ? 'Keyboard Kit Shortcuts' : '键盘打鼓按键提示'}</span>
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
                  {KEYBOARD_HINTS.map((item) => (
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
                      <span style={{ opacity: 0.86 }}>
                        {isEn ? item.en : item.zh}
                      </span>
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
                  ))}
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
