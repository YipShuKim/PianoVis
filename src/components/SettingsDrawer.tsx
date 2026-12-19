import React from 'react';
import { Keyboard, X } from 'lucide-react';
import { VisualizerSettings } from '../types/piano';
import { getUiText, useAppPreferences } from '../i18n';
import { getPedalLabel } from '../utils/musicTheory';

export interface SettingsDrawerProps {
  open: boolean;
  settings: VisualizerSettings;
  onClose: () => void;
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

interface ToggleRowProps {
  label: string;
  desc: string;
  checked: boolean;
  onToggle: () => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ label, desc, checked, onToggle }) => (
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

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  settings,
  onClose,
  onUpdateSettings,
}) => {
  const { lang } = useAppPreferences();
  const text = getUiText(lang).settingsDrawer;

  return (
    <>
      <div
        className={`drawer-backdrop ${open ? 'open' : ''}`}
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
          {/* Visual Toggles */}
          <section className="drawer-section">
            <h3 className="drawer-section-title">{text.sectionVisual}</h3>

            <ToggleRow
              label={text.handsLabel}
              desc={text.handsDesc}
              checked={settings.showHands}
              onToggle={() => onUpdateSettings({ showHands: !settings.showHands })}
            />
            <ToggleRow
              label={text.dynamicsLabel}
              desc={text.dynamicsDesc}
              checked={settings.showDynamics}
              onToggle={() => onUpdateSettings({ showDynamics: !settings.showDynamics })}
            />
            <ToggleRow
              label={getPedalLabel('sustain', lang, true)}
              desc={text.pedalDesc}
              checked={settings.showPedal}
              onToggle={() => onUpdateSettings({ showPedal: !settings.showPedal })}
            />
            <ToggleRow
              label={text.metronomeLabel}
              desc={text.metronomeDesc}
              checked={settings.metronomeEnabled}
              onToggle={() =>
                onUpdateSettings({ metronomeEnabled: !settings.metronomeEnabled })
              }
            />
          </section>

          {/* Vocal Solfège */}
          <section className="drawer-section">
            <h3 className="drawer-section-title">{text.sectionVocalLyrics}</h3>
            <span className="toggle-desc">{text.solfegeSystemLabel}</span>
            <div className="drawer-segmented" role="group" aria-label={text.solfegeSystemLabel}>
              <button
                type="button"
                className={`drawer-choice ${settings.solfegeSystem === 'fixed' ? 'active' : ''}`}
                onClick={() => onUpdateSettings({ solfegeSystem: 'fixed' })}
              >
                {text.fixedDoOption}
              </button>
              <button
                type="button"
                className={`drawer-choice ${settings.solfegeSystem === 'movable' ? 'active' : ''}`}
                onClick={() => onUpdateSettings({ solfegeSystem: 'movable' })}
              >
                {text.movableDoOption}
              </button>
            </div>

            <ToggleRow
              label={text.vocalSingToggle}
              desc={text.vocalModeHint}
              checked={settings.vocalSolfegeMode !== 'off'}
              onToggle={() =>
                onUpdateSettings({
                  vocalSolfegeMode:
                    settings.vocalSolfegeMode === 'off' ? settings.solfegeSystem : 'off',
                })
              }
            />

            <div className="drawer-slider-row">
              <div className="drawer-slider-top">
                <span>{text.vocalVolumeLabel}</span>
                <span style={{ color: 'var(--gold-bright)', fontFamily: 'var(--font-mono)' }}>
                  {Math.round(settings.vocalSolfegeVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                className="pv-slider"
                min={0}
                max={1}
                step={0.01}
                value={settings.vocalSolfegeVolume}
                onChange={(e) =>
                  onUpdateSettings({ vocalSolfegeVolume: Number(e.target.value) })
                }
                aria-label={text.vocalVolumeLabel}
              />
            </div>

            <ToggleRow
              label={text.showLyricsBarLabel}
              desc={text.showLyricsBarDesc}
              checked={settings.showLyricsBar}
              onToggle={() => onUpdateSettings({ showLyricsBar: !settings.showLyricsBar })}
            />
          </section>

          {/* Note Badge Mode */}
          <section className="drawer-section">
            <h3 className="drawer-section-title">{text.sectionBadge}</h3>
            <div className="drawer-segmented drawer-segmented-wrap" role="group" aria-label={text.sectionBadge}>
              {text.badgeChoices.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`drawer-choice ${settings.noteBadgeMode === opt.value ? 'active' : ''}`}
                  onClick={() =>
                    onUpdateSettings({
                      noteBadgeMode: opt.value,
                      showFingering: opt.value !== 'none',
                    })
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <span className="toggle-desc">{text.badgeHint}</span>
          </section>

          {/* Key Labels */}
          <section className="drawer-section">
            <h3 className="drawer-section-title">{text.sectionKeyLabels}</h3>
            <div className="drawer-segmented" role="group" aria-label={text.sectionKeyLabels}>
              {text.keyLabelChoices.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`drawer-choice ${settings.keyLabelMode === opt.value ? 'active' : ''}`}
                  onClick={() => onUpdateSettings({ keyLabelMode: opt.value })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>

          {/* Waterfall Speed */}
          <section className="drawer-section">
            <h3 className="drawer-section-title">{text.sectionWaterfallSpeed}</h3>
            <div className="drawer-slider-row">
              <div className="drawer-slider-top">
                <span>{text.fallRate}</span>
                <span style={{ color: 'var(--gold-bright)', fontFamily: 'var(--font-mono)' }}>
                  {settings.waterfallSpeed.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                className="pv-slider"
                min={0.6}
                max={1.8}
                step={0.1}
                value={settings.waterfallSpeed}
                onChange={(e) =>
                  onUpdateSettings({ waterfallSpeed: Number(e.target.value) })
                }
                aria-label={text.sectionWaterfallSpeed}
              />
            </div>
          </section>

          {/* Camera Preset */}
          <section className="drawer-section">
            <h3 className="drawer-section-title">{text.sectionCamera}</h3>
            <div className="drawer-segmented" role="group" aria-label={text.sectionCamera}>
              {text.cameraChoices.map((cam) => (
                <button
                  key={cam.value}
                  type="button"
                  className={`drawer-choice ${settings.cameraPreset === cam.value ? 'active' : ''}`}
                  onClick={() => onUpdateSettings({ cameraPreset: cam.value })}
                >
                  {cam.label}
                </button>
              ))}
            </div>
          </section>

          {/* Keyboard Guide */}
          <section className="drawer-section">
            <h3
              className="drawer-section-title"
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <Keyboard size={14} />
              {text.sectionKeyboardGuide}
            </h3>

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
          </section>
        </div>
      </aside>
    </>
  );
};
