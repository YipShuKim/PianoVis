import { preferences } from '@kit.ArkData';
import { common } from '@kit.AbilityKit';
import { AppLanguage, normalizeAppLanguage } from '../app/AppLanguage';
import {
  CameraPreset,
  HandPracticeMode,
  KeyLabelMode,
  NoteBadgeMode,
  SolfegeSystem,
  SongPlayStats,
  VisualizerSettings,
  VisualMode,
  VocalSolfegeMode
} from '../model/PianoModels';
import { parsePlayOrderMode, PLAY_ORDER_STORAGE_KEY, PlayOrderMode } from '../model/PlaylistQueue';

const PREFS_NAME: string = 'pianovis_state';
const SETTINGS_KEY: string = 'pianovis.settings.v1';
const LANG_KEY: string = 'pianovis.lang.v1';
const THEME_KEY: string = 'pianovis.theme.v1';
const PLAY_COUNTS_KEY: string = 'pianovis.playCounts.v1';
const PLAY_SECONDS_KEY: string = 'pianovis.playSeconds.v1';
const LAST_PLAYED_AT_KEY: string = 'pianovis.playLastPlayedAt.v1';

interface NumberEntry {
  key: string;
  value: number;
}

interface SerializedSettings {
  mode: string;
  tempoScale: number;
  handMode: string;
  showHands: boolean;
  showFingering: boolean;
  noteBadgeMode: string;
  showDynamics: boolean;
  showPedal: boolean;
  keyLabelMode: string;
  metronomeEnabled: boolean;
  solfegeSystem: string;
  vocalSolfegeMode: string;
  vocalSolfegeVolume: number;
  showLyricsBar: boolean;
  cameraPreset: string;
  waterfallSpeed: number;
  volume: number;
}

function parseNumberMap(raw: string): Map<string, number> {
  const map = new Map<string, number>();
  if (raw.length === 0) {
    return map;
  }
  try {
    const parsed: Object | null = JSON.parse(raw) as Object | null;
    if (Array.isArray(parsed)) {
      for (let i = 0; i < parsed.length; i++) {
        const entry = parsed[i] as NumberEntry;
        if (entry !== null && typeof entry === 'object'
          && typeof entry.key === 'string'
          && typeof entry.value === 'number'
          && Number.isFinite(entry.value)) {
          map.set(entry.key, entry.value);
        }
      }
    }
  } catch {
    return map;
  }
  return map;
}

function serializeNumberMap(map: Map<string, number>): string {
  const list: NumberEntry[] = [];
  map.forEach((value: number, key: string) => {
    list.push({ key, value });
  });
  return JSON.stringify(list);
}

export class PlayHistoryStore {
  private prefs?: preferences.Preferences = undefined;
  private playCounts: Map<string, number> = new Map<string, number>();
  private playSeconds: Map<string, number> = new Map<string, number>();
  private lastPlayedAt: Map<string, number> = new Map<string, number>();
  private initialized: boolean = false;

  async init(context?: common.Context): Promise<void> {
    if (this.initialized) {
      return;
    }
    this.initialized = true;
    if (context === undefined) {
      return;
    }
    try {
      this.prefs = await preferences.getPreferences(context, PREFS_NAME);
      this.playCounts = parseNumberMap(this.prefs.getSync(PLAY_COUNTS_KEY, '') as string);
      this.playSeconds = parseNumberMap(this.prefs.getSync(PLAY_SECONDS_KEY, '') as string);
      this.lastPlayedAt = parseNumberMap(this.prefs.getSync(LAST_PLAYED_AT_KEY, '') as string);
    } catch {
      this.prefs = undefined;
    }
  }

  getPlayCounts(): Map<string, number> {
    return new Map<string, number>(this.playCounts);
  }

  getPlaySeconds(): Map<string, number> {
    return new Map<string, number>(this.playSeconds);
  }

  getLastPlayedAt(): Map<string, number> {
    return new Map<string, number>(this.lastPlayedAt);
  }

  getStats(songId: string): SongPlayStats {
    return {
      songId,
      playCount: this.playCounts.get(songId) ?? 0,
      playedSeconds: this.playSeconds.get(songId) ?? 0,
      lastPlayedAt: this.lastPlayedAt.get(songId) ?? 0
    };
  }

  recordProgress(songId: string, deltaSec: number, creditedPlay: boolean): void {
    const safeDelta = Number.isFinite(deltaSec) && deltaSec > 0 ? deltaSec : 0;
    if (safeDelta > 0) {
      this.playSeconds.set(songId, (this.playSeconds.get(songId) ?? 0) + safeDelta);
    }
    if (creditedPlay) {
      this.playCounts.set(songId, (this.playCounts.get(songId) ?? 0) + 1);
      this.lastPlayedAt.set(songId, Date.now());
    } else if (safeDelta > 0 && !this.lastPlayedAt.has(songId)) {
      this.lastPlayedAt.set(songId, Date.now());
    }
    this.flushHistory();
  }

  private flushHistory(): void {
    if (this.prefs === undefined) {
      return;
    }
    try {
      this.prefs.putSync(PLAY_COUNTS_KEY, serializeNumberMap(this.playCounts));
      this.prefs.putSync(PLAY_SECONDS_KEY, serializeNumberMap(this.playSeconds));
      this.prefs.putSync(LAST_PLAYED_AT_KEY, serializeNumberMap(this.lastPlayedAt));
      this.prefs.flush().catch(() => {
        // Ignore flush failures.
      });
    } catch {
      // Keep in-memory copy intact.
    }
  }

  loadSettings(): VisualizerSettings {
    const defaults = VisualizerSettings.defaultSettings();
    if (this.prefs === undefined) {
      return defaults;
    }
    try {
      const raw = this.prefs.getSync(SETTINGS_KEY, '') as string;
      if (raw.length === 0) {
        return defaults;
      }
      const parsed = JSON.parse(raw) as SerializedSettings;
      if (parsed === null || typeof parsed !== 'object') {
        return defaults;
      }
      if (parsed.mode === VisualMode.Sheet || parsed.mode === VisualMode.Waterfall) {
        defaults.mode = parsed.mode as VisualMode;
      }
      if (typeof parsed.tempoScale === 'number' && Number.isFinite(parsed.tempoScale)) {
        defaults.tempoScale = Math.max(0.25, Math.min(2.0, parsed.tempoScale));
      }
      if (parsed.handMode === HandPracticeMode.Left || parsed.handMode === HandPracticeMode.Both || parsed.handMode === HandPracticeMode.Right) {
        defaults.handMode = parsed.handMode as HandPracticeMode;
      }
      if (typeof parsed.showHands === 'boolean') {
        defaults.showHands = parsed.showHands;
      }
      if (typeof parsed.showFingering === 'boolean') {
        defaults.showFingering = parsed.showFingering;
      }
      if (parsed.noteBadgeMode === NoteBadgeMode.Finger
        || parsed.noteBadgeMode === NoteBadgeMode.Solfege
        || parsed.noteBadgeMode === NoteBadgeMode.Note
        || parsed.noteBadgeMode === NoteBadgeMode.Jianpu
        || parsed.noteBadgeMode === NoteBadgeMode.None) {
        defaults.noteBadgeMode = parsed.noteBadgeMode as NoteBadgeMode;
      }
      if (typeof parsed.showDynamics === 'boolean') {
        defaults.showDynamics = parsed.showDynamics;
      }
      if (typeof parsed.showPedal === 'boolean') {
        defaults.showPedal = parsed.showPedal;
      }
      if (parsed.keyLabelMode === KeyLabelMode.None
        || parsed.keyLabelMode === KeyLabelMode.Note
        || parsed.keyLabelMode === KeyLabelMode.Solfege) {
        defaults.keyLabelMode = parsed.keyLabelMode as KeyLabelMode;
      }
      if (typeof parsed.metronomeEnabled === 'boolean') {
        defaults.metronomeEnabled = parsed.metronomeEnabled;
      }
      if (parsed.solfegeSystem === SolfegeSystem.Fixed || parsed.solfegeSystem === SolfegeSystem.Movable) {
        defaults.solfegeSystem = parsed.solfegeSystem as SolfegeSystem;
      }
      if (parsed.vocalSolfegeMode === VocalSolfegeMode.Off
        || parsed.vocalSolfegeMode === VocalSolfegeMode.Fixed
        || parsed.vocalSolfegeMode === VocalSolfegeMode.Movable) {
        defaults.vocalSolfegeMode = parsed.vocalSolfegeMode as VocalSolfegeMode;
      }
      if (typeof parsed.vocalSolfegeVolume === 'number' && Number.isFinite(parsed.vocalSolfegeVolume)) {
        defaults.vocalSolfegeVolume = Math.max(0.0, Math.min(1.0, parsed.vocalSolfegeVolume));
      }
      if (typeof parsed.showLyricsBar === 'boolean') {
        defaults.showLyricsBar = parsed.showLyricsBar;
      }
      if (parsed.cameraPreset === CameraPreset.Classic
        || parsed.cameraPreset === CameraPreset.Performer
        || parsed.cameraPreset === CameraPreset.Cinematic) {
        defaults.cameraPreset = parsed.cameraPreset as CameraPreset;
      }
      if (typeof parsed.waterfallSpeed === 'number' && Number.isFinite(parsed.waterfallSpeed)) {
        defaults.waterfallSpeed = Math.max(0.4, Math.min(2.0, parsed.waterfallSpeed));
      }
      if (typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)) {
        defaults.volume = Math.max(0.0, Math.min(1.0, parsed.volume));
      }
    } catch {
      return defaults;
    }
    return defaults;
  }

  saveSettings(settings: VisualizerSettings): void {
    if (this.prefs === undefined) {
      return;
    }
    const payload: SerializedSettings = {
      mode: settings.mode,
      tempoScale: settings.tempoScale,
      handMode: settings.handMode,
      showHands: settings.showHands,
      showFingering: settings.showFingering,
      noteBadgeMode: settings.noteBadgeMode,
      showDynamics: settings.showDynamics,
      showPedal: settings.showPedal,
      keyLabelMode: settings.keyLabelMode,
      metronomeEnabled: settings.metronomeEnabled,
      solfegeSystem: settings.solfegeSystem,
      vocalSolfegeMode: settings.vocalSolfegeMode,
      vocalSolfegeVolume: settings.vocalSolfegeVolume,
      showLyricsBar: settings.showLyricsBar,
      cameraPreset: settings.cameraPreset,
      waterfallSpeed: settings.waterfallSpeed,
      volume: settings.volume
    };
    try {
      this.prefs.putSync(SETTINGS_KEY, JSON.stringify(payload));
      this.prefs.flush().catch(() => {
        // Ignore flush failures.
      });
    } catch {
      // Ignore write failures.
    }
  }

  loadLanguage(): AppLanguage | undefined {
    if (this.prefs === undefined) {
      return undefined;
    }
    try {
      const raw = this.prefs.getSync(LANG_KEY, '') as string;
      return normalizeAppLanguage(raw);
    } catch {
      return undefined;
    }
  }

  saveLanguage(language: AppLanguage): void {
    if (this.prefs === undefined) {
      return;
    }
    try {
      this.prefs.putSync(LANG_KEY, language);
      this.prefs.flush().catch(() => {
        // Ignore.
      });
    } catch {
      // Ignore.
    }
  }

  loadIsDarkTheme(): boolean {
    if (this.prefs === undefined) {
      return true;
    }
    try {
      const raw = this.prefs.getSync(THEME_KEY, 'dark') as string;
      return raw !== 'light';
    } catch {
      return true;
    }
  }

  saveIsDarkTheme(isDark: boolean): void {
    if (this.prefs === undefined) {
      return;
    }
    try {
      this.prefs.putSync(THEME_KEY, isDark ? 'dark' : 'light');
      this.prefs.flush().catch(() => {
        // Ignore.
      });
    } catch {
      // Ignore.
    }
  }

  loadPlayOrderMode(): PlayOrderMode {
    if (this.prefs === undefined) {
      return PlayOrderMode.ListLoop;
    }
    try {
      const raw = this.prefs.getSync(PLAY_ORDER_STORAGE_KEY, PlayOrderMode.ListLoop) as string;
      return parsePlayOrderMode(raw);
    } catch {
      return PlayOrderMode.ListLoop;
    }
  }

  savePlayOrderMode(mode: PlayOrderMode): void {
    if (this.prefs === undefined) {
      return;
    }
    try {
      this.prefs.putSync(PLAY_ORDER_STORAGE_KEY, mode);
      this.prefs.flush().catch(() => {
        // Ignore.
      });
    } catch {
      // Ignore.
    }
  }
}
