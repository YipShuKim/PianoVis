import {
  CameraPreset,
  DEFAULT_SETTINGS,
  HandPracticeMode,
  KeyLabelMode,
  NoteBadgeMode,
  VisualMode,
  VisualizerSettings,
  VocalSolfegeMode,
} from '../types/piano';

export const SETTINGS_STORAGE_KEY = 'pianovis.settings.v1';

export type SettingsPresetId = 'practice' | 'sightRead' | 'concert';

export const SETTINGS_PRESETS: Readonly<Record<SettingsPresetId, Partial<VisualizerSettings>>> = {
  practice: {
    showHands: true,
    noteBadgeMode: 'finger',
    showFingering: true,
    keyLabelMode: 'note',
    showDynamics: true,
    showPedal: true,
    showLyricsBar: true,
    cameraPreset: 'classic',
    waterfallSpeed: 1.0,
  },
  sightRead: {
    showHands: false,
    noteBadgeMode: 'note',
    showFingering: true,
    keyLabelMode: 'note',
    showDynamics: true,
    showPedal: true,
    showLyricsBar: false,
    cameraPreset: 'performer',
    waterfallSpeed: 0.9,
  },
  concert: {
    showHands: true,
    noteBadgeMode: 'none',
    showFingering: false,
    keyLabelMode: 'none',
    showDynamics: true,
    showPedal: true,
    showLyricsBar: false,
    cameraPreset: 'cinematic',
    waterfallSpeed: 1.0,
  },
};

export const SETTINGS_PRESET_ORDER: readonly SettingsPresetId[] = [
  'practice',
  'sightRead',
  'concert',
];

const VALID_MODES = new Set<VisualMode>(['waterfall', 'sheet']);
const VALID_HAND_MODES = new Set<HandPracticeMode>(['both', 'right', 'left']);
const VALID_CAMERA_PRESETS = new Set<CameraPreset>(['classic', 'performer', 'cinematic']);
const VALID_KEY_LABEL_MODES = new Set<KeyLabelMode>(['none', 'note', 'solfege']);
const VALID_NOTE_BADGE_MODES = new Set<NoteBadgeMode>([
  'finger',
  'solfege',
  'note',
  'jianpu',
  'none',
]);
const VALID_VOCAL_MODES = new Set<VocalSolfegeMode>(['off', 'fixed', 'movable']);

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function applyVisualizerSettingsPatch(
  prev: VisualizerSettings,
  patch: Partial<VisualizerSettings>,
): VisualizerSettings {
  const next: VisualizerSettings = { ...prev, ...patch };

  if (patch.noteBadgeMode !== undefined) {
    next.noteBadgeMode = VALID_NOTE_BADGE_MODES.has(patch.noteBadgeMode)
      ? patch.noteBadgeMode
      : prev.noteBadgeMode;
    next.showFingering = next.noteBadgeMode !== 'none';
  } else if (patch.showFingering === false) {
    next.noteBadgeMode = 'none';
    next.showFingering = false;
  } else if (patch.showFingering === true && prev.noteBadgeMode === 'none') {
    next.noteBadgeMode = 'finger';
    next.showFingering = true;
  }

  if (patch.solfegeSystem !== undefined && patch.vocalSolfegeMode === undefined) {
    if (prev.vocalSolfegeMode !== 'off') {
      next.vocalSolfegeMode = patch.solfegeSystem;
    }
  } else if (
    (patch.vocalSolfegeMode === 'fixed' || patch.vocalSolfegeMode === 'movable') &&
    patch.solfegeSystem === undefined
  ) {
    next.solfegeSystem = patch.vocalSolfegeMode;
  }

  next.waterfallSpeed = clampNumber(
    next.waterfallSpeed,
    0.6,
    1.8,
    prev.waterfallSpeed,
  );
  next.volume = clampNumber(next.volume, 0, 1, prev.volume);
  next.vocalSolfegeVolume = clampNumber(
    next.vocalSolfegeVolume,
    0,
    1,
    prev.vocalSolfegeVolume,
  );
  next.tempoScale = clampNumber(next.tempoScale, 0.25, 1.5, prev.tempoScale);

  return next;
}

export function loadVisualizerSettings(): VisualizerSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<VisualizerSettings> | null;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_SETTINGS;

    const noteBadgeMode: NoteBadgeMode =
      parsed.noteBadgeMode && VALID_NOTE_BADGE_MODES.has(parsed.noteBadgeMode)
        ? parsed.noteBadgeMode
        : parsed.showFingering === false
          ? 'none'
          : 'finger';

    const vocalSolfegeMode: VocalSolfegeMode =
      parsed.vocalSolfegeMode && VALID_VOCAL_MODES.has(parsed.vocalSolfegeMode)
        ? parsed.vocalSolfegeMode
        : DEFAULT_SETTINGS.vocalSolfegeMode;

    const solfegeSystem: 'fixed' | 'movable' =
      parsed.solfegeSystem === 'fixed' || parsed.solfegeSystem === 'movable'
        ? parsed.solfegeSystem
        : vocalSolfegeMode === 'movable'
          ? 'movable'
          : 'fixed';

    const mode: VisualMode =
      parsed.mode && VALID_MODES.has(parsed.mode) ? parsed.mode : DEFAULT_SETTINGS.mode;
    const handMode: HandPracticeMode =
      parsed.handMode && VALID_HAND_MODES.has(parsed.handMode)
        ? parsed.handMode
        : DEFAULT_SETTINGS.handMode;
    const cameraPreset: CameraPreset =
      parsed.cameraPreset && VALID_CAMERA_PRESETS.has(parsed.cameraPreset)
        ? parsed.cameraPreset
        : DEFAULT_SETTINGS.cameraPreset;
    const keyLabelMode: KeyLabelMode =
      parsed.keyLabelMode && VALID_KEY_LABEL_MODES.has(parsed.keyLabelMode)
        ? parsed.keyLabelMode
        : DEFAULT_SETTINGS.keyLabelMode;

    return {
      mode,
      tempoScale: clampNumber(parsed.tempoScale, 0.25, 1.5, DEFAULT_SETTINGS.tempoScale),
      handMode,
      showHands: asBoolean(parsed.showHands, DEFAULT_SETTINGS.showHands),
      showFingering: noteBadgeMode !== 'none',
      noteBadgeMode,
      showDynamics: asBoolean(parsed.showDynamics, DEFAULT_SETTINGS.showDynamics),
      showPedal: asBoolean(parsed.showPedal, DEFAULT_SETTINGS.showPedal),
      keyLabelMode,
      metronomeEnabled: asBoolean(parsed.metronomeEnabled, DEFAULT_SETTINGS.metronomeEnabled),
      solfegeSystem,
      vocalSolfegeMode,
      vocalSolfegeVolume: clampNumber(
        parsed.vocalSolfegeVolume,
        0,
        1,
        DEFAULT_SETTINGS.vocalSolfegeVolume,
      ),
      showLyricsBar: asBoolean(parsed.showLyricsBar, DEFAULT_SETTINGS.showLyricsBar),
      cameraPreset,
      waterfallSpeed: clampNumber(
        parsed.waterfallSpeed,
        0.6,
        1.8,
        DEFAULT_SETTINGS.waterfallSpeed,
      ),
      volume: clampNumber(parsed.volume, 0, 1, DEFAULT_SETTINGS.volume),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveVisualizerSettings(settings: VisualizerSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors in restricted browsing modes.
  }
}

export function matchSettingsPreset(settings: VisualizerSettings): SettingsPresetId | null {
  for (const id of SETTINGS_PRESET_ORDER) {
    const preset = SETTINGS_PRESETS[id];
    const matches = (Object.keys(preset) as (keyof VisualizerSettings)[]).every((key) => {
      if (key === 'waterfallSpeed') {
        const target = preset[key];
        return typeof target === 'number' && Math.abs(settings.waterfallSpeed - target) < 0.01;
      }
      return settings[key] === preset[key];
    });
    if (matches) return id;
  }
  return null;
}

export function getDrawerResetPatch(): Partial<VisualizerSettings> {
  return {
    showHands: DEFAULT_SETTINGS.showHands,
    noteBadgeMode: DEFAULT_SETTINGS.noteBadgeMode,
    showFingering: DEFAULT_SETTINGS.showFingering,
    keyLabelMode: DEFAULT_SETTINGS.keyLabelMode,
    showDynamics: DEFAULT_SETTINGS.showDynamics,
    showPedal: DEFAULT_SETTINGS.showPedal,
    showLyricsBar: DEFAULT_SETTINGS.showLyricsBar,
    solfegeSystem: DEFAULT_SETTINGS.solfegeSystem,
    vocalSolfegeMode: DEFAULT_SETTINGS.vocalSolfegeMode,
    vocalSolfegeVolume: DEFAULT_SETTINGS.vocalSolfegeVolume,
    cameraPreset: DEFAULT_SETTINGS.cameraPreset,
    waterfallSpeed: DEFAULT_SETTINGS.waterfallSpeed,
    metronomeEnabled: DEFAULT_SETTINGS.metronomeEnabled,
    volume: DEFAULT_SETTINGS.volume,
  };
}

export function isDrawerSettingsModified(settings: VisualizerSettings): boolean {
  const defaults = getDrawerResetPatch();
  return (Object.keys(defaults) as (keyof VisualizerSettings)[]).some((key) => {
    const expected = defaults[key];
    if (key === 'waterfallSpeed' || key === 'vocalSolfegeVolume' || key === 'volume') {
      return typeof expected === 'number' && Math.abs(Number(settings[key]) - expected) >= 0.005;
    }
    return settings[key] !== expected;
  });
}
