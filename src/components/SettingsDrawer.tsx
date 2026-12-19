import React from 'react';
import { Keyboard, X } from 'lucide-react';
import {
  CameraPreset,
  KeyLabelMode,
  NoteBadgeMode,
  VisualizerSettings,
} from '../types/piano';
import { MUSIC_TERM_LABELS, PEDAL_LABELS } from '../utils/musicTheory';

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

const NOTE_BADGE_CHOICES: { value: NoteBadgeMode; label: string }[] = [
  { value: 'finger', label: '指法 Fingering (1–5)' },
  { value: 'solfege', label: '唱名 Solfège (Do Re)' },
  { value: 'note', label: '音名 Pitch (C4)' },
  { value: 'jianpu', label: '简谱 Jianpu (1 2 3)' },
  { value: 'none', label: '关闭 Off' },
];

const KEY_LABEL_OPTIONS: { value: KeyLabelMode; label: string }[] = [
  { value: 'none', label: '关闭 Off' },
  { value: 'note', label: '音名 Pitch' },
  { value: 'solfege', label: '唱名 Solfège' },
];

const CAMERA_PRESETS: { value: CameraPreset; label: string }[] = [
  { value: 'classic', label: '经典视角' },
  { value: 'performer', label: '演奏者视角' },
  { value: 'cinematic', label: '电影视角' },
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
        aria-label="演奏与视觉设置"
      >
        <div className="drawer-header">
          <h2 className="drawer-title">演奏与视觉设置</h2>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="关闭设置"
          >
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {/* Visual Toggles */}
          <section className="drawer-section">
            <h3 className="drawer-section-title">视觉与指法教学</h3>

            <ToggleRow
              label="半透明手势"
              desc="显示 3D 左右手掌与关节按压、换手抬腕动作"
              checked={settings.showHands}
              onToggle={() => onUpdateSettings({ showHands: !settings.showHands })}
            />
            <ToggleRow
              label="力度与波纹 Dynamics"
              desc="按触键轻重（pp–ff）呈现发光与波纹"
              checked={settings.showDynamics}
              onToggle={() => onUpdateSettings({ showDynamics: !settings.showDynamics })}
            />
            <ToggleRow
              label={PEDAL_LABELS.sustain.bilingual}
              desc={`显示乐谱 ${MUSIC_TERM_LABELS.sustainMark} 记号、3D 踏板机构与实时状态`}
              checked={settings.showPedal}
              onToggle={() => onUpdateSettings({ showPedal: !settings.showPedal })}
            />
            <ToggleRow
              label={MUSIC_TERM_LABELS.metronome}
              desc="播放时以木质敲击声提示每小节强弱拍"
              checked={settings.metronomeEnabled}
              onToggle={() =>
                onUpdateSettings({ metronomeEnabled: !settings.metronomeEnabled })
              }
            />
          </section>

          {/* Note Badge Mode */}
          <section className="drawer-section">
            <h3 className="drawer-section-title">音符提示显示</h3>
            <div className="drawer-segmented drawer-segmented-wrap" role="group" aria-label="音符提示显示模式">
              {NOTE_BADGE_CHOICES.map((opt) => (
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
            <span className="toggle-desc">
              同步切换瀑布流音符条、半透明指尖与五线谱上方的提示标记
            </span>
          </section>

          {/* Key Labels */}
          <section className="drawer-section">
            <h3 className="drawer-section-title">琴键标注</h3>
            <div className="drawer-segmented" role="group" aria-label="琴键标注模式">
              {KEY_LABEL_OPTIONS.map((opt) => (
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
            <h3 className="drawer-section-title">瀑布流下落速度</h3>
            <div className="drawer-slider-row">
              <div className="drawer-slider-top">
                <span>下落速率</span>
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
                aria-label="瀑布流下落速度"
              />
            </div>
          </section>

          {/* Camera Preset */}
          <section className="drawer-section">
            <h3 className="drawer-section-title">演奏视角</h3>
            <div className="drawer-segmented" role="group" aria-label="3D 相机视角">
              {CAMERA_PRESETS.map((cam) => (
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
              键盘自由弹奏
            </h3>

            <div className="mini-keyboard-guide" aria-label="电脑键盘对应琴键示意图">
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
              除使用电脑键盘 <span className="kbd">A</span>–<span className="kbd">L</span> /{' '}
              <span className="kbd">;</span> 与黑键 <span className="kbd">W</span>{' '}
              <span className="kbd">E</span> <span className="kbd">T</span>{' '}
              <span className="kbd">Y</span> <span className="kbd">U</span>{' '}
              <span className="kbd">O</span> <span className="kbd">P</span> 自由演奏外，您也可以直接用鼠标点击或滑奏下方{' '}
              3D 钢琴琴键。
            </div>

            <div className="shortcut-list">
              <div className="shortcut-item">
                <span>播放 / 暂停</span>
                <span className="kbd">Space</span>
              </div>
              <div className="shortcut-item">
                <span>重头开始演奏</span>
                <span className="kbd">R</span>
              </div>
              <div className="shortcut-item">
                <span>按住延音踏板</span>
                <span className="kbd">Shift</span>
              </div>
              <div className="shortcut-item">
                <span>关闭设置面板</span>
                <span className="kbd">Esc</span>
              </div>
            </div>
          </section>
        </div>
      </aside>
    </>
  );
};
