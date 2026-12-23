import React from 'react';
import { RotateCcw, X } from 'lucide-react';
import type { GuitarVisualizerSettings } from '../types/guitar';
import {
  getGuitarResetPatch,
  isGuitarSettingsModified,
} from '../utils/guitarSettings';
import { getUiText, useAppPreferences } from '../i18n';
import { CreditsSection } from './CreditsSection';
import { FrameRateSettingSection } from './FrameRateSettingSection';

export interface GuitarSettingsDrawerProps {
  open: boolean;
  settings: GuitarVisualizerSettings;
  cameraAdjusted?: boolean;
  onClose: () => void;
  onResetCamera: () => void;
  onUpdateSettings: (patch: Partial<GuitarVisualizerSettings>) => void;
}

interface GuitarToggleRowProps {
  label: string;
  desc: string;
  checked: boolean;
  onToggle: () => void;
}

const GuitarToggleRow: React.FC<GuitarToggleRowProps> = ({
  label,
  desc,
  checked,
  onToggle,
}) => (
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

export const GuitarSettingsDrawer: React.FC<GuitarSettingsDrawerProps> = React.memo(
  ({
    open,
    settings,
    cameraAdjusted = false,
    onClose,
    onResetCamera,
    onUpdateSettings,
  }) => {
    const { lang } = useAppPreferences();
    const t = getUiText(lang);
    const gt = t.guitar;
    const settingsModified = isGuitarSettingsModified(settings);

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
          aria-label={gt.settingsTitle}
        >
          <div className="drawer-header">
            <h2 className="drawer-title">{gt.settingsTitle}</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {settingsModified && (
                <button
                  type="button"
                  className="drawer-reset-all-btn is-modified"
                  onClick={() => onUpdateSettings(getGuitarResetPatch())}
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
            {/* 3D Stage & Camera */}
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
                    {gt.cameraChoices.map((cam) => {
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

                <GuitarToggleRow
                  label={gt.showHands}
                  desc={gt.showHandsDesc}
                  checked={settings.showHands}
                  onToggle={() =>
                    onUpdateSettings({
                      showHands: !settings.showHands,
                    })
                  }
                />
                <GuitarToggleRow
                  label={gt.showPluckIndicator}
                  desc={gt.showPluckIndicatorDesc}
                  checked={settings.showPluckIndicator}
                  onToggle={() =>
                    onUpdateSettings({
                      showPluckIndicator: !settings.showPluckIndicator,
                    })
                  }
                />
                <GuitarToggleRow
                  label={gt.showFingerMarkers}
                  desc={gt.showFingerMarkersDesc}
                  checked={settings.showFingerMarkers}
                  onToggle={() =>
                    onUpdateSettings({
                      showFingerMarkers: !settings.showFingerMarkers,
                    })
                  }
                />
                <GuitarToggleRow
                  label={gt.showNoteHighway}
                  desc={gt.showNoteHighwayDesc}
                  checked={settings.showNoteHighway}
                  onToggle={() =>
                    onUpdateSettings({
                      showNoteHighway: !settings.showNoteHighway,
                    })
                  }
                />
                <GuitarToggleRow
                  label={gt.showStringLabels}
                  desc={gt.showStringLabelsDesc}
                  checked={settings.showStringLabels}
                  onToggle={() =>
                    onUpdateSettings({
                      showStringLabels: !settings.showStringLabels,
                    })
                  }
                />
                <GuitarToggleRow
                  label={gt.showFretGuide}
                  desc={gt.showFretGuideDesc}
                  checked={settings.showFretGuide}
                  onToggle={() =>
                    onUpdateSettings({
                      showFretGuide: !settings.showFretGuide,
                    })
                  }
                />

                <div className="drawer-slider-row">
                  <div className="drawer-slider-top">
                    <span className="drawer-row-label">{gt.highwaySpeed}</span>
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

            {/* Sheet & Technique Display */}
            <section className="drawer-section">
              <div className="drawer-section-head">
                <h3 className="drawer-section-title">
                  {gt.notationSectionTitle}
                </h3>
              </div>
              <div className="drawer-card">
                <div className="drawer-block">
                  <div className="drawer-row-head">
                    <span className="drawer-row-label">
                      {gt.sheetModeLabel}
                    </span>
                  </div>
                  <div
                    className="drawer-segmented drawer-segmented-3"
                    role="group"
                    aria-label={gt.sheetModeLabel}
                  >
                    {gt.sheetModeChoices.map((choice) => {
                      const active = settings.sheetMode === choice.value;
                      return (
                        <button
                          key={choice.value}
                          type="button"
                          className={`drawer-choice ${active ? 'active' : ''}`}
                          aria-pressed={active}
                          onClick={() =>
                            onUpdateSettings({ sheetMode: choice.value })
                          }
                        >
                          {choice.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <GuitarToggleRow
                  label={gt.showRightHandMarks}
                  desc={gt.showRightHandMarksDesc}
                  checked={settings.showRightHandMarks}
                  onToggle={() =>
                    onUpdateSettings({
                      showRightHandMarks: !settings.showRightHandMarks,
                    })
                  }
                />
                <GuitarToggleRow
                  label={gt.showDynamics}
                  desc={gt.showDynamicsDesc}
                  checked={settings.showDynamics}
                  onToggle={() =>
                    onUpdateSettings({ showDynamics: !settings.showDynamics })
                  }
                />
              </div>
            </section>

            {/* Audio */}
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
                      {t.settingsDrawer.masterVolumeLabel}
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
                    <span className="drawer-row-label">{gt.reverbMix}</span>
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

                <GuitarToggleRow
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

            <CreditsSection />
          </div>
        </aside>
      </>
    );
  },
);

GuitarSettingsDrawer.displayName = 'GuitarSettingsDrawer';

export default GuitarSettingsDrawer;
