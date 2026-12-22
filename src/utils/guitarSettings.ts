import {
  DEFAULT_GUITAR_SETTINGS,
  type GuitarCameraPreset,
  type GuitarSheetMode,
  type GuitarVisualMode,
  type GuitarVisualizerSettings,
} from '../types/guitar';

export const GUITAR_SETTINGS_STORAGE_KEY = 'pianovis.guitar.settings.v1';

const VALID_MODES = new Set<GuitarVisualMode>(['stage', 'sheet']);
const VALID_SHEET_MODES = new Set<GuitarSheetMode>(['both', 'tab', 'staff']);
const VALID_CAMERA_PRESETS = new Set<GuitarCameraPreset>([
  'third-person',
  'first-person',
  'fretboard',
  'picking',
]);

function normalizeCameraPreset(
  raw: unknown,
  fallback: GuitarCameraPreset,
): GuitarCameraPreset {
  if (typeof raw !== 'string') return fallback;
  if (raw === 'stage') return 'third-person';
  if (raw === 'overhead') return 'fretboard';
  if (VALID_CAMERA_PRESETS.has(raw as GuitarCameraPreset)) {
    return raw as GuitarCameraPreset;
  }
  return fallback;
}

function normalizeSheetMode(
  raw: unknown,
  fallback: GuitarSheetMode,
): GuitarSheetMode {
  if (typeof raw !== 'string') return fallback;
  if (VALID_SHEET_MODES.has(raw as GuitarSheetMode)) {
    return raw as GuitarSheetMode;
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

export function applyGuitarSettingsPatch(
  prev: GuitarVisualizerSettings,
  patch: Partial<GuitarVisualizerSettings>,
): GuitarVisualizerSettings {
  const next: GuitarVisualizerSettings = { ...prev, ...patch };

  if (patch.mode !== undefined) {
    next.mode = VALID_MODES.has(patch.mode) ? patch.mode : prev.mode;
  }
  if (patch.sheetMode !== undefined) {
    next.sheetMode = normalizeSheetMode(patch.sheetMode, prev.sheetMode);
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

  next.showHands = asBoolean(next.showHands, prev.showHands);
  next.showPluckIndicator = asBoolean(
    next.showPluckIndicator,
    prev.showPluckIndicator,
  );
  next.showFingerMarkers = asBoolean(
    next.showFingerMarkers,
    prev.showFingerMarkers,
  );
  next.showNoteHighway = asBoolean(next.showNoteHighway, prev.showNoteHighway);
  next.showStringLabels = asBoolean(
    next.showStringLabels,
    prev.showStringLabels,
  );
  next.showFretGuide = asBoolean(next.showFretGuide, prev.showFretGuide);
  next.showRightHandMarks = asBoolean(
    next.showRightHandMarks,
    prev.showRightHandMarks,
  );
  next.showDynamics = asBoolean(next.showDynamics, prev.showDynamics);
  next.metronomeEnabled = asBoolean(
    next.metronomeEnabled,
    prev.metronomeEnabled,
  );

  return next;
}

export function loadGuitarSettings(): GuitarVisualizerSettings {
  try {
    const raw = window.localStorage.getItem(GUITAR_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_GUITAR_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GuitarVisualizerSettings> | null;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_GUITAR_SETTINGS;

    const mode: GuitarVisualMode =
      parsed.mode && VALID_MODES.has(parsed.mode)
        ? parsed.mode
        : DEFAULT_GUITAR_SETTINGS.mode;
    const sheetMode: GuitarSheetMode = normalizeSheetMode(
      parsed.sheetMode,
      DEFAULT_GUITAR_SETTINGS.sheetMode,
    );
    const cameraPreset: GuitarCameraPreset = normalizeCameraPreset(
      parsed.cameraPreset,
      DEFAULT_GUITAR_SETTINGS.cameraPreset,
    );
    const solfegeSystem: 'fixed' | 'movable' =
      parsed.solfegeSystem === 'movable' ? 'movable' : 'fixed';

    return {
      mode,
      sheetMode,
      tempoScale: clampNumber(
        parsed.tempoScale,
        0.25,
        1.5,
        DEFAULT_GUITAR_SETTINGS.tempoScale,
      ),
      showHands: asBoolean(
        parsed.showHands,
        DEFAULT_GUITAR_SETTINGS.showHands,
      ),
      showPluckIndicator: asBoolean(
        parsed.showPluckIndicator,
        DEFAULT_GUITAR_SETTINGS.showPluckIndicator,
      ),
      showFingerMarkers: asBoolean(
        parsed.showFingerMarkers,
        DEFAULT_GUITAR_SETTINGS.showFingerMarkers,
      ),
      showNoteHighway: asBoolean(
        parsed.showNoteHighway,
        DEFAULT_GUITAR_SETTINGS.showNoteHighway,
      ),
      showStringLabels: asBoolean(
        parsed.showStringLabels,
        DEFAULT_GUITAR_SETTINGS.showStringLabels,
      ),
      showFretGuide: asBoolean(
        parsed.showFretGuide,
        DEFAULT_GUITAR_SETTINGS.showFretGuide,
      ),
      showRightHandMarks: asBoolean(
        parsed.showRightHandMarks,
        DEFAULT_GUITAR_SETTINGS.showRightHandMarks,
      ),
      showDynamics: asBoolean(
        parsed.showDynamics,
        DEFAULT_GUITAR_SETTINGS.showDynamics,
      ),
      metronomeEnabled: asBoolean(
        parsed.metronomeEnabled,
        DEFAULT_GUITAR_SETTINGS.metronomeEnabled,
      ),
      solfegeSystem,
      cameraPreset,
      highwaySpeed: clampNumber(
        parsed.highwaySpeed,
        0.5,
        2.0,
        DEFAULT_GUITAR_SETTINGS.highwaySpeed,
      ),
      volume: clampNumber(
        parsed.volume,
        0,
        1,
        DEFAULT_GUITAR_SETTINGS.volume,
      ),
      reverbMix: clampNumber(
        parsed.reverbMix,
        0,
        1,
        DEFAULT_GUITAR_SETTINGS.reverbMix,
      ),
    };
  } catch {
    return DEFAULT_GUITAR_SETTINGS;
  }
}

export function saveGuitarSettings(settings: GuitarVisualizerSettings): void {
  try {
    window.localStorage.setItem(
      GUITAR_SETTINGS_STORAGE_KEY,
      JSON.stringify(settings),
    );
  } catch {
    // Ignore storage quota errors in restricted browsing modes.
  }
}

export function getGuitarResetPatch(): Partial<GuitarVisualizerSettings> {
  return {
    sheetMode: DEFAULT_GUITAR_SETTINGS.sheetMode,
    showHands: DEFAULT_GUITAR_SETTINGS.showHands,
    showPluckIndicator: DEFAULT_GUITAR_SETTINGS.showPluckIndicator,
    showFingerMarkers: DEFAULT_GUITAR_SETTINGS.showFingerMarkers,
    showNoteHighway: DEFAULT_GUITAR_SETTINGS.showNoteHighway,
    showStringLabels: DEFAULT_GUITAR_SETTINGS.showStringLabels,
    showFretGuide: DEFAULT_GUITAR_SETTINGS.showFretGuide,
    showRightHandMarks: DEFAULT_GUITAR_SETTINGS.showRightHandMarks,
    showDynamics: DEFAULT_GUITAR_SETTINGS.showDynamics,
    metronomeEnabled: DEFAULT_GUITAR_SETTINGS.metronomeEnabled,
    solfegeSystem: DEFAULT_GUITAR_SETTINGS.solfegeSystem,
    cameraPreset: DEFAULT_GUITAR_SETTINGS.cameraPreset,
    highwaySpeed: DEFAULT_GUITAR_SETTINGS.highwaySpeed,
    volume: DEFAULT_GUITAR_SETTINGS.volume,
    reverbMix: DEFAULT_GUITAR_SETTINGS.reverbMix,
  };
}

export function isGuitarSettingsModified(
  settings: GuitarVisualizerSettings,
): boolean {
  const defaults = getGuitarResetPatch();
  return (Object.keys(defaults) as (keyof GuitarVisualizerSettings)[]).some(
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
