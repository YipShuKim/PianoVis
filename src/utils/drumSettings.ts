import {
  DEFAULT_DRUM_SETTINGS,
  type DrumCameraPreset,
  type DrumVisualMode,
  type DrumVisualizerSettings,
} from '../types/drums';

export const DRUM_SETTINGS_STORAGE_KEY = 'pianovis.drumSettings.v1';

const VALID_MODES = new Set<DrumVisualMode>(['stage', 'sheet']);
const VALID_CAMERA_PRESETS = new Set<DrumCameraPreset>([
  'third-person',
  'first-person',
  'overhead',
  'pedals',
  'side-profile',
]);

function normalizeMode(raw: unknown, fallback: DrumVisualMode): DrumVisualMode {
  if (typeof raw === 'string' && VALID_MODES.has(raw as DrumVisualMode)) {
    return raw as DrumVisualMode;
  }
  return fallback;
}

function normalizeCameraPreset(
  raw: unknown,
  fallback: DrumCameraPreset,
): DrumCameraPreset {
  if (typeof raw !== 'string') return fallback;
  if (raw === 'stage') return 'third-person';
  if (raw === 'drummer') return 'first-person';
  if (raw === 'feet') return 'pedals';
  if (raw === 'side') return 'side-profile';
  if (VALID_CAMERA_PRESETS.has(raw as DrumCameraPreset)) {
    return raw as DrumCameraPreset;
  }
  return fallback;
}

function clampNumber(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function applyDrumSettingsPatch(
  current: DrumVisualizerSettings,
  patch: Partial<DrumVisualizerSettings>,
): DrumVisualizerSettings {
  const next: DrumVisualizerSettings = { ...current, ...patch };

  if (patch.mode !== undefined) {
    next.mode = normalizeMode(patch.mode, current.mode);
  }
  if (patch.cameraPreset !== undefined) {
    next.cameraPreset = normalizeCameraPreset(
      patch.cameraPreset,
      current.cameraPreset,
    );
  }

  next.tempoScale = clampNumber(next.tempoScale, 0.25, 1.5, current.tempoScale);
  next.highwaySpeed = clampNumber(
    next.highwaySpeed,
    0.5,
    2.0,
    current.highwaySpeed,
  );
  next.backingVolume = clampNumber(
    next.backingVolume,
    0,
    1,
    current.backingVolume,
  );
  next.volume = clampNumber(next.volume, 0, 1, current.volume);
  next.reverbMix = clampNumber(next.reverbMix, 0, 1, current.reverbMix);

  next.showHands = asBoolean(next.showHands, current.showHands);
  next.showFeet = asBoolean(next.showFeet, current.showFeet);
  next.showSticks = asBoolean(next.showSticks, current.showSticks);
  next.showNoteHighway = asBoolean(
    next.showNoteHighway,
    current.showNoteHighway,
  );
  next.showPieceLabels = asBoolean(
    next.showPieceLabels,
    current.showPieceLabels,
  );
  next.showSticking = asBoolean(next.showSticking, current.showSticking);
  next.showDynamics = asBoolean(next.showDynamics, current.showDynamics);
  next.backingEnabled = asBoolean(next.backingEnabled, current.backingEnabled);
  next.metronomeEnabled = asBoolean(
    next.metronomeEnabled,
    current.metronomeEnabled,
  );

  return next;
}

export function loadDrumSettings(): DrumVisualizerSettings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_DRUM_SETTINGS };
    }
    const raw = window.localStorage.getItem(DRUM_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DRUM_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<DrumVisualizerSettings> | null;
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_DRUM_SETTINGS };
    }
    return applyDrumSettingsPatch(DEFAULT_DRUM_SETTINGS, parsed);
  } catch {
    return { ...DEFAULT_DRUM_SETTINGS };
  }
}

export function saveDrumSettings(settings: DrumVisualizerSettings): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      DRUM_SETTINGS_STORAGE_KEY,
      JSON.stringify(settings),
    );
  } catch {
    // Ignore storage quota errors in restricted browsing modes.
  }
}
