import React, { useEffect, useState } from 'react';
import { ChevronDown, Keyboard, RotateCcw, X } from 'lucide-react';
import { AudioEngineMode, VisualizerSettings } from '../types/piano';
import { pianoAudio, SALAMANDER_SAMPLE_NOTES } from '../audio/pianoAudio';
import { getUiText, useAppPreferences } from '../i18n';
import { getPedalLabel } from '../utils/musicTheory';
import { APP_VERSION, getVersionTagUrl } from '../utils/appVersion';
import {
  getDrawerResetPatch,
  isDrawerSettingsModified,
  matchSettingsPreset,
  SETTINGS_PRESETS,
} from '../utils/visualizerSettings';

export interface SettingsDrawerProps {
  open: boolean;
  settings: VisualizerSettings;
  cameraAdjusted?: boolean;
  onClose: () => void;
  onResetCamera?: () => void;
  onUpdateSettings: (patch: Partial<VisualizerSettings>) => void;
}

const WHITE_KEYS_GUIDE = [
  { key: 'A', note: 'C4' },
  { key: 'S', note: 'D4' },
  { key: 'D', note: 'E4' },
  { key: 'F', note: 'F4' },
  { key: 'G', note: 'G4' },
  { key: 'H', note: 'A4' },
  { key: 'J', note: 'B4' },
  { key: 'K', note: 'C5' },
  { key: 'L', note: 'D5' },
  { key: ';', note: 'E5' },
];

const BLACK_KEYS_GUIDE = [
  { key: 'W', leftPct: 10 },
  { key: 'E', leftPct: 20 },
  { key: 'T', leftPct: 40 },
  { key: 'Y', leftPct: 50 },
  { key: 'U', leftPct: 60 },
  { key: 'O', leftPct: 80 },
  { key: 'P', leftPct: 90 },
];

interface SettingCardProps {
  title: string;
  badge?: string;
  dimmed?: boolean;
  action?: React.ReactNode;
  children: React.ReactNode;
}

const SettingCard: React.FC<SettingCardProps> = ({
  title,
  badge,
  dimmed = false,
  action,
  children,
}) => (
  <section className="drawer-section">
    <div className="drawer-section-head">
      <h3 className="drawer-section-title">{title}</h3>
      {badge && <span className="drawer-mode-pill">{badge}</span>}
      {action}
    </div>
    <div className={`drawer-card ${dimmed ? 'is-dimmed' : ''}`}>{children}</div>
  </section>
);

interface SettingToggleProps {
  label: string;
  desc: string;
  checked: boolean;
  onToggle: () => void;
}

const SettingToggle: React.FC<SettingToggleProps> = ({ label, desc, checked, onToggle }) => (
  <button
    type="button"
    className="toggle-row"
    role="switch"
    aria-checked={checked}
    onClick={onToggle}
  >
    <span className="toggle-info">
      <span className="toggle-label">{label}</span>
      <span className="toggle-desc">{desc}</span>
    </span>
    <span className={`switch ${checked ? 'on' : ''}`} aria-hidden="true" />
  </button>
);

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SettingSegmentedProps<T extends string> {
  label: string;
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T | null;
  onSelect: (value: T) => void;
  columns?: 2 | 3;
  wrap?: boolean;
  hint?: string;
  action?: React.ReactNode;
}

function SettingSegmented<T extends string>({
  label,
  options,
  value,
  onSelect,
  columns = 3,
  wrap = false,
  hint,
  action,
}: SettingSegmentedProps<T>): React.ReactElement {
  const layoutClass = wrap
    ? 'drawer-segmented drawer-segmented-wrap'
    : columns === 2
      ? 'drawer-segmented drawer-segmented-2'
      : 'drawer-segmented';

  return (
    <div className="drawer-block">
      <div className="drawer-row-head">
        <span className="drawer-row-label">{label}</span>
        {action}
      </div>
      <div className={layoutClass} role="group" aria-label={label}>
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              className={`drawer-choice ${active ? 'active' : ''}`}
              aria-pressed={active}
              onClick={() => onSelect(opt.value)}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
      {hint && <span className="toggle-desc">{hint}</span>}
    </div>
  );
}

interface SettingSliderProps {
  label: string;
  valueText: string;
  value: number;
  min: number;
  max: number;
  step: number;
  mutedLabel?: boolean;
  onChange: (value: number) => void;
}

const SettingSlider: React.FC<SettingSliderProps> = ({
  label,
  valueText,
  value,
  min,
  max,
  step,
  mutedLabel = false,
  onChange,
}) => (
  <div className="drawer-slider-row">
    <div className="drawer-slider-top">
      <span className={`drawer-row-label ${mutedLabel ? 'drawer-row-label-muted' : ''}`}>
        {label}
      </span>
      <span className="drawer-value-readout">{valueText}</span>
    </div>
    <input
      type="range"
      className="pv-slider"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      aria-label={label}
    />
  </div>
);

interface EngineStatus {
  mode: AudioEngineMode;
  loadedCount: number;
  totalCount: number;
}

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  settings,
  cameraAdjusted = false,
  onClose,
  onResetCamera,
  onUpdateSettings,
}) => {
  const { lang } = useAppPreferences();
  const uiText = getUiText(lang);
  const text = uiText.settingsDrawer;
  const [keyboardGuideOpen, setKeyboardGuideOpen] = useState(false);
  const [engineStatus, setEngineStatus] = useState<EngineStatus>(() => ({
    mode: pianoAudio.getEngineMode(),
    loadedCount: pianoAudio.getLoadedSampleCount(),
    totalCount: SALAMANDER_SAMPLE_NOTES.length,
  }));

  useEffect(() => {
    if (!open) return;
    setEngineStatus({
      mode: pianoAudio.getEngineMode(),
      loadedCount: pianoAudio.getLoadedSampleCount(),
      totalCount: SALAMANDER_SAMPLE_NOTES.length,
    });
    return pianoAudio.onStatusChange((mode, loadedCount, totalCount) => {
      setEngineStatus({ mode, loadedCount, totalCount });
    });
  }, [open]);

  const activePreset = matchSettingsPreset(settings);
  const modified = isDrawerSettingsModified(settings);
  const canResetAll = modified || cameraAdjusted;
  const isSheetMode = settings.mode === 'sheet';
  const vocalEnabled = settings.vocalSolfegeMode !== 'off';

  const engineBadgeText =
    engineStatus.mode === 'salamander'
      ? text.engineSalamander
      : engineStatus.mode === 'loading'
        ? text.engineLoading(engineStatus.loadedCount, engineStatus.totalCount)
        : text.engineSynth;

  const handleResetDefaults = () => {
    onUpdateSettings(getDrawerResetPatch());
    onResetCamera?.();
  };

  return (
    <>
      <div
        className={`drawer-backdrop drawer-backdrop-live ${open ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`settings-drawer ${open ? 'open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={text.title}
      >
        <div className="drawer-header">
          <h2 className="drawer-title">{text.title}</h2>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label={text.closeAria}
          >
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {/* Quick Scene Presets & Reset */}
          <div className="drawer-preset-bar">
            <div className="drawer-section-head">
              <span className="drawer-section-title">{text.sectionPresets}</span>
              <button
                type="button"
                className={`drawer-reset-all-btn ${canResetAll ? 'is-modified' : ''}`}
                onClick={handleResetDefaults}
                disabled={!canResetAll}
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span>{text.resetDefaultsBtn}</span>
              </button>
            </div>
            <div className="drawer-segmented" role="group" aria-label={text.sectionPresets}>
              {text.presetChoices.map((preset) => {
                const active = activePreset === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    className={`drawer-choice ${active ? 'active' : ''}`}
                    aria-pressed={active}
                    onClick={() => {
                      onUpdateSettings(SETTINGS_PRESETS[preset.value]);
                      onResetCamera?.();
                    }}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 1. 3D Stage & Camera */}
          <SettingCard
            title={text.sectionStage}
            badge={isSheetMode ? text.waterfallOnlyBadge : undefined}
            dimmed={isSheetMode}
          >
            <SettingSegmented
              label={text.cameraLabel}
              options={text.cameraChoices}
              value={settings.cameraPreset}
              hint={text.cameraResetHint}
              action={
                onResetCamera ? (
                  <button
                    type="button"
                    className={`drawer-reset-cam-btn ${cameraAdjusted ? 'is-adjusted' : ''}`}
                    onClick={onResetCamera}
                  >
                    <RotateCcw size={12} aria-hidden="true" />
                    <span>{text.cameraResetBtn}</span>
                  </button>
                ) : undefined
              }
              onSelect={(cameraPreset) => {
                onUpdateSettings({ cameraPreset });
                onResetCamera?.();
              }}
            />

            <div className="drawer-divider" aria-hidden="true" />

            <SettingToggle
              label={text.handsLabel}
              desc={text.handsDesc}
              checked={settings.showHands}
              onToggle={() => onUpdateSettings({ showHands: !settings.showHands })}
            />

            <div className="drawer-divider" aria-hidden="true" />

            <SettingSlider
              label={text.fallRate}
              valueText={`${settings.waterfallSpeed.toFixed(1)}x`}
              value={settings.waterfallSpeed}
              min={0.6}
              max={1.8}
              step={0.1}
              onChange={(waterfallSpeed) => onUpdateSettings({ waterfallSpeed })}
            />
          </SettingCard>

          {/* 2. Keyboard & Notation */}
          <SettingCard title={text.sectionNotation}>
            <SettingSegmented
              label={text.sectionKeyLabels}
              options={text.keyLabelChoices}
              value={settings.keyLabelMode}
              onSelect={(keyLabelMode) => onUpdateSettings({ keyLabelMode })}
            />

            <div className="drawer-divider" aria-hidden="true" />

            <SettingSegmented
              label={text.sectionBadge}
              options={text.badgeChoices}
              value={settings.noteBadgeMode}
              wrap
              hint={text.badgeHint}
              onSelect={(noteBadgeMode) => onUpdateSettings({ noteBadgeMode })}
            />

            <div className="drawer-divider" aria-hidden="true" />

            <SettingToggle
              label={text.dynamicsLabel}
              desc={text.dynamicsDesc}
              checked={settings.showDynamics}
              onToggle={() => onUpdateSettings({ showDynamics: !settings.showDynamics })}
            />

            <div className="drawer-divider" aria-hidden="true" />

            <SettingToggle
              label={getPedalLabel('sustain', lang, true)}
              desc={text.pedalDesc}
              checked={settings.showPedal}
              onToggle={() => onUpdateSettings({ showPedal: !settings.showPedal })}
            />

            <div className="drawer-divider" aria-hidden="true" />

            <SettingToggle
              label={text.showLyricsBarLabel}
              desc={text.showLyricsBarDesc}
              checked={settings.showLyricsBar}
              onToggle={() => onUpdateSettings({ showLyricsBar: !settings.showLyricsBar })}
            />
          </SettingCard>

          {/* 3. Solfege & Vocal Guide (single source of truth for Fixed / Movable Do) */}
          <SettingCard title={text.sectionVocalLyrics}>
            <SettingSegmented
              label={text.solfegeSystemLabel}
              columns={2}
              value={settings.solfegeSystem}
              options={[
                { value: 'fixed', label: text.fixedDoOption },
                { value: 'movable', label: text.movableDoOption },
              ]}
              onSelect={(solfegeSystem) => onUpdateSettings({ solfegeSystem })}
            />

            <div className="drawer-divider" aria-hidden="true" />

            <SettingToggle
              label={text.vocalModeLabel}
              desc={text.vocalModeDesc(settings.solfegeSystem)}
              checked={vocalEnabled}
              onToggle={() =>
                onUpdateSettings({
                  vocalSolfegeMode: vocalEnabled ? 'off' : settings.solfegeSystem,
                })
              }
            />

            {vocalEnabled && (
              <>
                <div className="drawer-divider" aria-hidden="true" />
                <SettingSlider
                  label={text.vocalVolumeLabel}
                  mutedLabel
                  valueText={`${Math.round(settings.vocalSolfegeVolume * 100)}%`}
                  value={settings.vocalSolfegeVolume}
                  min={0}
                  max={1}
                  step={0.01}
                  onChange={(vocalSolfegeVolume) => onUpdateSettings({ vocalSolfegeVolume })}
                />
              </>
            )}
          </SettingCard>

          {/* 4. Audio Engine */}
          <SettingCard title={text.sectionAudio}>
            <SettingSlider
              label={text.masterVolumeLabel}
              valueText={`${Math.round(settings.volume * 100)}%`}
              value={settings.volume}
              min={0}
              max={1}
              step={0.01}
              onChange={(volume) => onUpdateSettings({ volume })}
            />

            <div className="drawer-divider" aria-hidden="true" />

            <SettingToggle
              label={text.metronomeLabel}
              desc={text.metronomeDesc}
              checked={settings.metronomeEnabled}
              onToggle={() =>
                onUpdateSettings({ metronomeEnabled: !settings.metronomeEnabled })
              }
            />

            <div className="drawer-divider" aria-hidden="true" />

            <div className="drawer-engine-row">
              <span className="drawer-row-label drawer-row-label-muted">
                {text.engineModeLabel}
              </span>
              <span className="drawer-engine-badge">
                <span className={`audio-dot ${engineStatus.mode}`} aria-hidden="true" />
                <span>{engineBadgeText}</span>
              </span>
            </div>
          </SettingCard>

          {/* 5. Keyboard Free Play (collapsed by default to shorten scroll length) */}
          <section className="drawer-section">
            <div className="drawer-card">
              <button
                type="button"
                className="drawer-accordion-trigger"
                aria-expanded={keyboardGuideOpen}
                onClick={() => setKeyboardGuideOpen((prev) => !prev)}
              >
                <span className="drawer-accordion-left">
                  <Keyboard size={14} className="drawer-accordion-icon" aria-hidden="true" />
                  <span className="drawer-accordion-title">{text.sectionKeyboardGuide}</span>
                </span>
                <span className="drawer-accordion-right">
                  {!keyboardGuideOpen && (
                    <span className="drawer-accordion-summary">{text.keyboardGuideSummary}</span>
                  )}
                  <ChevronDown
                    size={15}
                    className={`drawer-accordion-chevron ${keyboardGuideOpen ? 'is-open' : ''}`}
                    aria-hidden="true"
                  />
                </span>
              </button>

              {keyboardGuideOpen && (
                <>
                  <div className="drawer-divider" aria-hidden="true" />
                  <div className="drawer-block">
                    <div className="mini-keyboard-guide" aria-label={text.keyboardGuideAria}>
                      <div className="mini-keyboard-keys">
                        {WHITE_KEYS_GUIDE.map((wk) => (
                          <div key={wk.key} className="mini-white-key">
                            <span>{wk.key}</span>
                            <span className="note">{wk.note}</span>
                          </div>
                        ))}
                        {BLACK_KEYS_GUIDE.map((bk) => (
                          <div
                            key={bk.key}
                            className="mini-black-key"
                            style={{ left: `${bk.leftPct}%` }}
                          >
                            {bk.key}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="toggle-desc" style={{ lineHeight: 1.55 }}>
                      {text.keyboardGuideNote}
                    </div>

                    <div className="shortcut-list">
                      <div className="shortcut-item">
                        <span>{text.shortcutPlayPause}</span>
                        <span className="kbd">Space</span>
                      </div>
                      <div className="shortcut-item">
                        <span>{text.shortcutRestart}</span>
                        <span className="kbd">R</span>
                      </div>
                      <div className="shortcut-item">
                        <span>{text.shortcutPedal}</span>
                        <span className="kbd">Shift</span>
                      </div>
                      <div className="shortcut-item">
                        <span>{text.shortcutClose}</span>
                        <span className="kbd">Esc</span>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>

          <SettingCard title={text.sectionCredits}>
            <div className="drawer-credits-list">
              <div className="drawer-credit-row">
                <div className="drawer-credit-main">
                  <span className="drawer-credit-name">Salamander Grand Piano</span>
                  <span className="drawer-credit-desc">{text.creditSalamanderDesc}</span>
                </div>
                <a
                  className="drawer-credit-badge"
                  href="https://creativecommons.org/licenses/by/3.0/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  CC-BY-3.0
                </a>
              </div>
              <div className="drawer-credit-row">
                <div className="drawer-credit-main">
                  <span className="drawer-credit-name">SolfeSinger</span>
                  <span className="drawer-credit-desc">{text.creditSolfegeDesc}</span>
                </div>
                <span className="drawer-credit-badge is-static">MIT</span>
              </div>
              <div className="drawer-credit-row">
                <div className="drawer-credit-main">
                  <span className="drawer-credit-name">3D Hand Models</span>
                  <span className="drawer-credit-desc">{text.creditHandsDesc}</span>
                </div>
                <span className="drawer-credit-badge is-static">MIT</span>
              </div>
              <div className="drawer-credit-row">
                <div className="drawer-credit-main">
                  <span className="drawer-credit-name">PianoVis</span>
                  <span className="drawer-credit-desc">{text.creditAppDesc}</span>
                </div>
                <a
                  className="drawer-credit-badge"
                  href="https://github.com/ypwhs/PianoVis"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  MIT
                </a>
              </div>
            </div>
          </SettingCard>

          <div className="drawer-version-row">
            <span>{uiText.common.versionLabel}</span>
            <a
              className="app-version-tag"
              href={getVersionTagUrl(APP_VERSION)}
              target="_blank"
              rel="noopener noreferrer"
              title={uiText.common.versionTitle(APP_VERSION)}
            >
              {APP_VERSION}
            </a>
          </div>
        </div>
      </aside>
    </>
  );
};
