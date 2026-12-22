import {
  DEFAULT_VIOLIN_SETTINGS,
  type ViolinCameraPreset,
  type ViolinVisualMode,
  type ViolinVisualizerSettings,
} from '../types/violin';

export const VIOLIN_SETTINGS_STORAGE_KEY = 'pianovis.violin.settings.v1';

const VALID_MODES = new Set<ViolinVisualMode>(['stage', 'sheet']);
const VALID_CAMERA_PRESETS = new Set<ViolinCameraPreset>([
  'third-person',
  'first-person',
  'fingerboard',
  'bowing',
]);

function normalizeCameraPreset(
  raw: unknown,
  fallback: ViolinCameraPreset,
): ViolinCameraPreset {
  if (typeof raw !== 'string') return fallback;
  if (raw === 'stage') return 'third-person';
  if (raw === 'overhead') return 'fingerboard';
  if (VALID_CAMERA_PRESETS.has(raw as ViolinCameraPreset)) {
    return raw as ViolinCameraPreset;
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

export function applyViolinSettingsPatch(
  prev: ViolinVisualizerSettings,
  patch: Partial<ViolinVisualizerSettings>,
): ViolinVisualizerSettings {
  const next: ViolinVisualizerSettings = { ...prev, ...patch };

  if (patch.mode !== undefined) {
    next.mode = VALID_MODES.has(patch.mode) ? patch.mode : prev.mode;
  }
  if (patch.cameraPreset !== undefined) {
    next.cameraPreset = normalizeCameraPreset(
      patch.cameraPreset,
      prev.cameraPreset,
    );
  }
  if (patch.solfegeSystem !== undefined) {
    next.solfegeSystem =
      patch.solfegeSystem === 'movable' ? 'movable' : 'fixed';
  }

  next.tempoScale = clampNumber(next.tempoScale, 0.25, 1.5, prev.tempoScale);
  next.highwaySpeed = clampNumber(
    next.highwaySpeed,
    0.5,
    2.0,
    prev.highwaySpeed,
  );
  next.volume = clampNumber(next.volume, 0, 1, prev.volume);
  next.reverbMix = clampNumber(next.reverbMix, 0, 1, prev.reverbMix);

  next.showBow = asBoolean(next.showBow, prev.showBow);
  next.showHands = asBoolean(next.showHands, prev.showHands);
  next.showFingerMarkers = asBoolean(
    next.showFingerMarkers,
    prev.showFingerMarkers,
  );
  next.showNoteHighway = asBoolean(next.showNoteHighway, prev.showNoteHighway);
  next.showStringLabels = asBoolean(
    next.showStringLabels,
    prev.showStringLabels,
  );
  next.showPositionGuide = asBoolean(
    next.showPositionGuide,
    prev.showPositionGuide,
  );
  next.showBowingMarks = asBoolean(next.showBowingMarks, prev.showBowingMarks);
  next.showDynamics = asBoolean(next.showDynamics, prev.showDynamics);
  next.metronomeEnabled = asBoolean(
    next.metronomeEnabled,
    prev.metronomeEnabled,
  );

  return next;
}

export function loadViolinSettings(): ViolinVisualizerSettings {
  try {
    const raw = window.localStorage.getItem(VIOLIN_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_VIOLIN_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ViolinVisualizerSettings> | null;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_VIOLIN_SETTINGS;

    const mode: ViolinVisualMode =
      parsed.mode && VALID_MODES.has(parsed.mode)
        ? parsed.mode
        : DEFAULT_VIOLIN_SETTINGS.mode;
    const cameraPreset: ViolinCameraPreset = normalizeCameraPreset(
      parsed.cameraPreset,
      DEFAULT_VIOLIN_SETTINGS.cameraPreset,
    );
    const solfegeSystem: 'fixed' | 'movable' =
      parsed.solfegeSystem === 'movable' ? 'movable' : 'fixed';

    return {
      mode,
      tempoScale: clampNumber(
        parsed.tempoScale,
        0.25,
        1.5,
        DEFAULT_VIOLIN_SETTINGS.tempoScale,
      ),
      showBow: asBoolean(parsed.showBow, DEFAULT_VIOLIN_SETTINGS.showBow),
      showHands: asBoolean(parsed.showHands, DEFAULT_VIOLIN_SETTINGS.showHands),
      showFingerMarkers: asBoolean(
        parsed.showFingerMarkers,
        DEFAULT_VIOLIN_SETTINGS.showFingerMarkers,
      ),
      showNoteHighway: asBoolean(
        parsed.showNoteHighway,
        DEFAULT_VIOLIN_SETTINGS.showNoteHighway,
      ),
      showStringLabels: asBoolean(
        parsed.showStringLabels,
        DEFAULT_VIOLIN_SETTINGS.showStringLabels,
      ),
      showPositionGuide: asBoolean(
        parsed.showPositionGuide,
        DEFAULT_VIOLIN_SETTINGS.showPositionGuide,
      ),
      showBowingMarks: asBoolean(
        parsed.showBowingMarks,
        DEFAULT_VIOLIN_SETTINGS.showBowingMarks,
      ),
      showDynamics: asBoolean(
        parsed.showDynamics,
        DEFAULT_VIOLIN_SETTINGS.showDynamics,
      ),
      metronomeEnabled: asBoolean(
        parsed.metronomeEnabled,
        DEFAULT_VIOLIN_SETTINGS.metronomeEnabled,
      ),
      solfegeSystem,
      cameraPreset,
      highwaySpeed: clampNumber(
        parsed.highwaySpeed,
        0.5,
        2.0,
        DEFAULT_VIOLIN_SETTINGS.highwaySpeed,
      ),
      volume: clampNumber(
        parsed.volume,
        0,
        1,
        DEFAULT_VIOLIN_SETTINGS.volume,
      ),
      reverbMix: clampNumber(
        parsed.reverbMix,
        0,
        1,
        DEFAULT_VIOLIN_SETTINGS.reverbMix,
      ),
    };
  } catch {
    return DEFAULT_VIOLIN_SETTINGS;
  }
}

export function saveViolinSettings(settings: ViolinVisualizerSettings): void {
  try {
    window.localStorage.setItem(
      VIOLIN_SETTINGS_STORAGE_KEY,
      JSON.stringify(settings),
    );
  } catch {
    // Ignore storage quota errors in restricted browsing modes.
  }
}

export function getViolinResetPatch(): Partial<ViolinVisualizerSettings> {
  return {
    showBow: DEFAULT_VIOLIN_SETTINGS.showBow,
    showHands: DEFAULT_VIOLIN_SETTINGS.showHands,
    showFingerMarkers: DEFAULT_VIOLIN_SETTINGS.showFingerMarkers,
    showNoteHighway: DEFAULT_VIOLIN_SETTINGS.showNoteHighway,
    showStringLabels: DEFAULT_VIOLIN_SETTINGS.showStringLabels,
    showPositionGuide: DEFAULT_VIOLIN_SETTINGS.showPositionGuide,
    showBowingMarks: DEFAULT_VIOLIN_SETTINGS.showBowingMarks,
    showDynamics: DEFAULT_VIOLIN_SETTINGS.showDynamics,
    metronomeEnabled: DEFAULT_VIOLIN_SETTINGS.metronomeEnabled,
    solfegeSystem: DEFAULT_VIOLIN_SETTINGS.solfegeSystem,
    cameraPreset: DEFAULT_VIOLIN_SETTINGS.cameraPreset,
    highwaySpeed: DEFAULT_VIOLIN_SETTINGS.highwaySpeed,
    volume: DEFAULT_VIOLIN_SETTINGS.volume,
    reverbMix: DEFAULT_VIOLIN_SETTINGS.reverbMix,
  };
}

export function isViolinSettingsModified(
  settings: ViolinVisualizerSettings,
): boolean {
  const defaults = getViolinResetPatch();
  return (Object.keys(defaults) as (keyof ViolinVisualizerSettings)[]).some(
    (key) => {
      const expected = defaults[key];
      if (
        key === 'highwaySpeed' ||
        key === 'volume' ||
        key === 'reverbMix'
      ) {
        return (
          typeof expected === 'number' &&
          Math.abs(Number(settings[key]) - expected) >= 0.005
        );
      }
      return settings[key] !== expected;
    },
  );
}
