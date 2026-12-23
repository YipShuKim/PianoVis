import React from 'react';
import { RotateCcw, X } from 'lucide-react';
import type { ViolinVisualizerSettings } from '../types/violin';
import {
  getViolinResetPatch,
  isViolinSettingsModified,
} from '../utils/violinSettings';
import { getUiText, useAppPreferences } from '../i18n';
import { CreditsSection } from './CreditsSection';
import { FrameRateSettingSection } from './FrameRateSettingSection';

export interface ViolinSettingsDrawerProps {
  open: boolean;
  settings: ViolinVisualizerSettings;
  cameraAdjusted?: boolean;
  onClose: () => void;
  onResetCamera: () => void;
  onUpdateSettings: (patch: Partial<ViolinVisualizerSettings>) => void;
}

interface ViolinToggleRowProps {
  label: string;
  desc: string;
  checked: boolean;
  onToggle: () => void;
}

const ViolinToggleRow: React.FC<ViolinToggleRowProps> = ({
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

export const ViolinSettingsDrawer: React.FC<ViolinSettingsDrawerProps> = React.memo(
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
    const vt = t.violin;
    const settingsModified = isViolinSettingsModified(settings);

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
          aria-label={vt.settingsTitle}
        >
          <div className="drawer-header">
            <h2 className="drawer-title">{vt.settingsTitle}</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {settingsModified && (
                <button
                  type="button"
                  className="drawer-reset-all-btn is-modified"
                  onClick={() => onUpdateSettings(getViolinResetPatch())}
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
                    {vt.cameraChoices.map((cam) => {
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

                <ViolinToggleRow
                  label={vt.showBow}
                  desc={vt.showBowDesc}
                  checked={settings.showBow}
                  onToggle={() => onUpdateSettings({ showBow: !settings.showBow })}
                />
                <ViolinToggleRow
                  label={vt.showHands}
                  desc={vt.showHandsDesc}
                  checked={settings.showHands}
                  onToggle={() => onUpdateSettings({ showHands: !settings.showHands })}
                />
                <ViolinToggleRow
                  label={vt.showFingerMarkers}
                  desc={vt.showFingerMarkersDesc}
                  checked={settings.showFingerMarkers}
                  onToggle={() =>
                    onUpdateSettings({
                      showFingerMarkers: !settings.showFingerMarkers,
                    })
                  }
                />
                <ViolinToggleRow
                  label={vt.showNoteHighway}
                  desc={vt.showNoteHighwayDesc}
                  checked={settings.showNoteHighway}
                  onToggle={() =>
                    onUpdateSettings({
                      showNoteHighway: !settings.showNoteHighway,
                    })
                  }
                />
                <ViolinToggleRow
                  label={vt.showStringLabels}
                  desc={vt.showStringLabelsDesc}
                  checked={settings.showStringLabels}
                  onToggle={() =>
                    onUpdateSettings({
                      showStringLabels: !settings.showStringLabels,
                    })
                  }
                />
                <ViolinToggleRow
                  label={vt.showPositionGuide}
                  desc={vt.showPositionGuideDesc}
                  checked={settings.showPositionGuide}
                  onToggle={() =>
                    onUpdateSettings({
                      showPositionGuide: !settings.showPositionGuide,
                    })
                  }
                />

                <div className="drawer-slider-row">
                  <div className="drawer-slider-top">
                    <span className="drawer-row-label">{vt.highwaySpeed}</span>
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

            {/* Notation & Expression */}
            <section className="drawer-section">
              <div className="drawer-section-head">
                <h3 className="drawer-section-title">
                  {lang === 'en' ? 'Notation & Expression' : '谱面与表现'}
                </h3>
              </div>
              <div className="drawer-card">
                <ViolinToggleRow
                  label={vt.showBowingMarks}
                  desc={vt.showBowingMarksDesc}
                  checked={settings.showBowingMarks}
                  onToggle={() =>
                    onUpdateSettings({
                      showBowingMarks: !settings.showBowingMarks,
                    })
                  }
                />
                <ViolinToggleRow
                  label={vt.showDynamics}
                  desc={vt.showDynamicsDesc}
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
                    <span className="drawer-row-label">{vt.reverbMix}</span>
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

                <ViolinToggleRow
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

ViolinSettingsDrawer.displayName = 'ViolinSettingsDrawer';

export default ViolinSettingsDrawer;
