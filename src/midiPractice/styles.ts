export const MIDI_PRACTICE_CSS = `
.mp-dock-root {
  position: absolute;
  left: 16px;
  bottom: 14px;
  z-index: 32;
  max-width: calc(100% - 32px);
  pointer-events: none;
  font-family: inherit;
}

.mp-dock-root > * {
  pointer-events: auto;
}

.mp-dock-launcher {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 13px;
  border-radius: 999px;
  border: 1px solid rgba(212, 175, 55, 0.42);
  background: rgba(14, 18, 26, 0.88);
  color: #f3dfa2;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  backdrop-filter: blur(10px);
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.35);
  transition: border-color 0.15s ease, background 0.15s ease;
}

.mp-dock-launcher:hover {
  border-color: rgba(245, 200, 91, 0.75);
  background: rgba(26, 31, 44, 0.94);
}

.mp-dock-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #64748b;
  flex-shrink: 0;
}

.mp-dock-dot-connected {
  background: #34d399;
  box-shadow: 0 0 8px rgba(52, 211, 153, 0.7);
}

.mp-dock-dot-practice {
  background: #a78bfa;
  box-shadow: 0 0 8px rgba(167, 139, 250, 0.7);
}

.mp-dock-panel {
  width: min(380px, calc(100vw - 32px));
  max-height: min(540px, calc(100vh - 190px));
  overflow-y: auto;
  border-radius: 14px;
  border: 1px solid rgba(212, 175, 55, 0.34);
  background: rgba(13, 17, 25, 0.95);
  color: #e2e8f0;
  box-shadow: 0 16px 44px rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(16px);
  padding: 12px 14px;
  font-size: 0.8rem;
  line-height: 1.45;
}

.mp-dock-panel.mp-flash-wrong {
  border-color: rgba(248, 113, 113, 0.85);
}

.mp-dock-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 9px;
}

.mp-dock-title {
  font-size: 0.88rem;
  font-weight: 700;
  color: #f3dfa2;
  margin: 0;
}

.mp-dock-close {
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 1.15rem;
  line-height: 1;
  padding: 2px 6px;
  cursor: pointer;
  border-radius: 6px;
}

.mp-dock-close:hover {
  color: #f8fafc;
  background: rgba(255, 255, 255, 0.08);
}

.mp-dock-status {
  font-size: 0.74rem;
  color: #cbd5e1;
  margin-bottom: 8px;
  word-break: break-word;
}

.mp-dock-status-error {
  color: #fca5a5;
}

.mp-dock-btn-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
}

.mp-dock-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 30px;
  padding: 4px 10px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(30, 41, 59, 0.65);
  color: #e2e8f0;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.mp-dock-btn:hover {
  background: rgba(51, 65, 85, 0.85);
  border-color: rgba(212, 175, 55, 0.5);
}

.mp-dock-btn:disabled {
  opacity: 0.55;
  cursor: default;
}

.mp-dock-btn-primary {
  background: linear-gradient(135deg, rgba(212, 175, 55, 0.95), rgba(161, 124, 31, 0.95));
  border-color: rgba(245, 200, 91, 0.75);
  color: #111827;
}

.mp-dock-btn-primary:hover {
  background: linear-gradient(135deg, rgba(235, 198, 78, 1), rgba(184, 142, 40, 1));
}

.mp-dock-btn-active {
  border-color: rgba(167, 139, 250, 0.8);
  background: rgba(109, 40, 217, 0.42);
  color: #f5f3ff;
}

.mp-dock-select {
  flex: 1;
  min-width: 120px;
  height: 30px;
  padding: 0 8px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.3);
  background: rgba(15, 23, 42, 0.95);
  color: #e2e8f0;
  font-size: 0.75rem;
}

.mp-dock-hint {
  font-size: 0.72rem;
  color: #94a3b8;
  margin: 6px 0;
}

.mp-dock-hint-box {
  border: 1px solid rgba(56, 189, 248, 0.28);
  background: rgba(8, 47, 73, 0.32);
  border-radius: 9px;
  padding: 8px 9px;
  margin: 6px 0 8px;
  font-size: 0.72rem;
  color: #dbeafe;
}

.mp-dock-hint-box p {
  margin: 0 0 5px;
}

.mp-dock-hint-box p:last-child {
  margin-bottom: 0;
}

.mp-dock-link {
  color: #fcd34d;
  text-decoration: underline;
  text-underline-offset: 2px;
  display: inline-block;
  margin-top: 3px;
}

.mp-dock-seg {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  padding-top: 4px;
  border-top: 1px solid rgba(148, 163, 184, 0.14);
  margin-bottom: 8px;
}

.mp-dock-hands {
  display: inline-flex;
  gap: 4px;
  margin-bottom: 8px;
}

.mp-dock-hands .mp-dock-btn {
  min-height: 26px;
  padding: 2px 9px;
  font-size: 0.72rem;
}

.mp-follow-stats {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 0.74rem;
  color: #cbd5e1;
  margin-bottom: 8px;
}

.mp-follow-stats strong {
  color: #f8fafc;
}

.mp-target-notes {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 6px 0 10px;
}

.mp-note-chip {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  padding: 5px 8px 4px;
  border-radius: 9px;
  border: 1.5px solid rgba(167, 139, 250, 0.85);
  background: rgba(109, 40, 217, 0.34);
  color: #ede9fe;
  font-weight: 700;
  font-size: 0.88rem;
  line-height: 1.15;
}

.mp-note-chip-finger {
  font-size: 0.62rem;
  font-weight: 500;
  opacity: 0.85;
  margin-top: 1px;
}

.mp-note-chip-matched {
  border-color: rgba(52, 211, 153, 0.85);
  background: rgba(5, 150, 105, 0.35);
  color: #d1fae5;
}

.mp-done-banner {
  border: 1px solid rgba(52, 211, 153, 0.55);
  background: rgba(6, 78, 59, 0.4);
  color: #d1fae5;
  border-radius: 10px;
  padding: 10px;
  text-align: center;
  font-weight: 600;
  margin: 6px 0 10px;
}

.mp-pedal-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.3);
  font-size: 0.68rem;
  color: #94a3b8;
}

.mp-pedal-pill-active {
  border-color: rgba(56, 189, 248, 0.7);
  background: rgba(14, 116, 144, 0.35);
  color: #e0f2fe;
}

.mp-mini-keyboard {
  display: block;
  width: 100%;
  height: 54px;
  margin-top: 8px;
  border-radius: 5px;
  overflow: hidden;
}

.mp-mini-key {
  stroke: #0f172a;
  stroke-width: 0.8;
}

.mp-mini-key-white {
  fill: #e2e8f0;
}

.mp-mini-key-black {
  fill: #1e293b;
}

.mp-mini-key-target {
  fill: #a78bfa;
}

.mp-mini-key-matched {
  fill: #6ee7b7;
}

.mp-mini-key-pressed {
  fill: #10b981;
}

.mp-dock-root.mp-theme-light .mp-dock-panel,
.mp-dock-root.mp-theme-light .mp-dock-launcher {
  background: rgba(255, 255, 255, 0.96);
  color: #1e293b;
  border-color: rgba(161, 124, 31, 0.4);
}

.mp-dock-root.mp-theme-light .mp-dock-launcher,
.mp-dock-root.mp-theme-light .mp-dock-title {
  color: #8a6414;
}

.mp-dock-root.mp-theme-light .mp-dock-status,
.mp-dock-root.mp-theme-light .mp-follow-stats {
  color: #334155;
}

.mp-dock-root.mp-theme-light .mp-dock-btn {
  background: #f1f5f9;
  color: #1e293b;
  border-color: rgba(100, 116, 139, 0.35);
}

.mp-dock-root.mp-theme-light .mp-dock-btn-primary {
  background: #e0b83c;
  color: #111827;
}

.mp-dock-root.mp-theme-light .mp-dock-select {
  background: #ffffff;
  color: #1e293b;
}

.mp-dock-root.mp-theme-light .mp-dock-btn-active {
  background: #ede9fe;
  border-color: #8b5cf6;
  color: #5b21b6;
}

@media (max-width: 720px) {
  .mp-dock-root {
    left: 10px;
    bottom: 10px;
    max-width: calc(100% - 20px);
  }

  .mp-dock-panel {
    max-height: min(430px, calc(100vh - 210px));
  }

  .mp-mini-keyboard {
    height: 42px;
  }
}
`;
