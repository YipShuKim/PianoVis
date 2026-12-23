import React, { useSyncExternalStore } from 'react';
import { getUiText, useAppPreferences } from '../i18n';
import {
  FrameRateMode,
  getFrameRateMode,
  setFrameRateMode,
  subscribeFrameRateMode,
} from '../utils/framePacer';

/**
 * Shared "Frame Rate" segmented setting section rendered in all four instrument
 * settings drawers (Piano, Violin, Guitar, Drums). Subscribes directly to the
 * global frame-pacer store so mode switches apply immediately across all loops
 * without reloading the page.
 */
export const FrameRateSettingSection: React.FC = React.memo(() => {
  const { lang } = useAppPreferences();
  const text = getUiText(lang).settingsDrawer;
  const mode = useSyncExternalStore(
    subscribeFrameRateMode,
    getFrameRateMode,
    () => 'native' as FrameRateMode,
  );

  const options: ReadonlyArray<{ value: FrameRateMode; label: string }> = [
    { value: 'native', label: text.frameRateNativeOption },
    { value: '60', label: text.frameRate60Option },
  ];

  return (
    <section className="drawer-section" data-testid="frame-rate-setting">
      <div className="drawer-section-head">
        <h3 className="drawer-section-title">{text.sectionPerformance}</h3>
      </div>
      <div className="drawer-card">
        <div className="drawer-block">
          <div className="drawer-row-head">
            <span className="drawer-row-label">{text.frameRateLabel}</span>
          </div>
          <div
            className="drawer-segmented drawer-segmented-2"
            role="group"
            aria-label={text.frameRateLabel}
          >
            {options.map((opt) => {
              const active = mode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  className={`drawer-choice ${active ? 'active' : ''}`}
                  aria-pressed={active}
                  data-frame-rate-mode={opt.value}
                  onClick={() => setFrameRateMode(opt.value)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <span className="toggle-desc">{text.frameRateDesc}</span>
        </div>
      </div>
    </section>
  );
});

FrameRateSettingSection.displayName = 'FrameRateSettingSection';
