import { AdaptiveLayoutMetrics, CreaseRectVp } from '../app/AdaptiveLayoutMetrics';
import { AppLanguage } from '../app/AppLanguage';
import { PianoTheme } from '../app/Theme';

export type UiRoute = 'home' | 'favorites' | 'composer' | 'visualizer';
export type UiActiveSheet = 'none' | 'songInfo' | 'playlist' | 'settings' | 'libraryManager';
export type UiSongCategory = 'beginner' | 'etude' | 'classical' | 'modern' | 'ost' | 'pop';
export type UiSortMode =
  | 'popular'
  | 'difficulty-asc'
  | 'difficulty-desc'
  | 'duration-asc'
  | 'duration-desc'
  | 'bpm-desc'
  | 'title';
export type UiGroupMode = 'none' | 'category' | 'artist' | 'difficulty' | 'key';
export type UiKeyFilter = 'all' | 'natural' | 'sharp' | 'flat';
export type UiDifficultyFilter =
  | 'all'
  | 'beginner'
  | 'intermediate'
  | 'advanced'
  | 'virtuoso'
  | 'exact';
export type UiViewMode = 'waterfall' | 'sheet';
export type UiHandMode = 'both' | 'right' | 'left';
export type UiNoteBadgeMode = 'finger' | 'solfege' | 'note' | 'jianpu' | 'none';
export type UiKeyLabelMode = 'note' | 'solfege' | 'none';
export type UiCameraPreset = 'classic' | 'performer' | 'cinematic';
export type UiSolfegeSystem = 'fixed' | 'movable';
export type UiVocalMode = 'off' | 'fixed' | 'movable';
export type UiPlayOrderMode = 'list-loop' | 'single-loop' | 'shuffle';
export type UiSettingsPreset = 'concert' | 'practice' | 'sightRead';
export type UiLibraryImportMode = 'auto' | 'merge' | 'replace';
export type UiPracticeLoopState = 'off' | 'start' | 'active';
export type UiFrameRateMode = 'native' | '60';

export interface UiPreviewNote {
  xNorm: number;
  widthNorm: number;
  midi: number;
  isRightHand: boolean;
  isLead: boolean;
  velocityLevel: number;
}

export interface UiPreviewChord {
  xNorm: number;
  label: string;
}

export interface UiPreviewData {
  minMidi: number;
  maxMidi: number;
  startBeat: number;
  endBeat: number;
  startSec: number;
  endSec: number;
  totalSec: number;
  beatsPerMeasure: number;
  pickupBeats: number;
  notes: UiPreviewNote[];
  chords: UiPreviewChord[];
}

export interface UiSongItem {
  id: string;
  title: string;
  subtitle: string;
  composer: string;
  composerKey: string;
  category: UiSongCategory;
  difficulty: number;
  bpm: number;
  durationSec: number;
  totalBeats: number;
  timeSignatureLabel: string;
  beatsPerMeasure: number;
  pickupBeats: number;
  keySignatureLabel: string;
  keySharps: number;
  accentColor: string;
  year: string;
  eraOrStyle: string;
  catalogOpus: string;
  tempoMarking: string;
  officialZh: string;
  officialEn: string;
  originalTitle: string;
  originalLang: string;
  aliases: string[];
  techniqueFocus: string[];
  detailedIntro: string;
  practiceTips: string[];
  noteCount: number;
  measureCount: number;
  pitchRangeLabel: string;
  playCount: number;
  isFavorite: boolean;
  isImported: boolean;
  preview?: UiPreviewData;
}

export interface UiCategoryItem {
  id: 'all' | UiSongCategory;
  label: string;
  badgeLabel: string;
  count: number;
}

export interface UiComposerFacet {
  key: string;
  displayName: string;
  count: number;
}

export interface UiSectionGroup {
  id: string;
  title: string;
  subtitle: string;
  entries: UiSongItem[];
}

export interface UiSolfegeNote {
  id: string;
  startBeat: number;
  durationBeats: number;
  midi: number;
  isLeftHand: boolean;
  fixedLabel: string;
  movableLabel: string;
}

export interface UiSourceRecord {
  repo: string;
  label: string;
  license: string;
  songCount: number;
  snapshotDate: string;
}

export interface UiPackRecord {
  packId: string;
  name: string;
  songCount: number;
}

export interface UiLibraryInfo {
  name: string;
  version: string;
  builtAt: string;
  schemaVersion: number;
  songCount: number;
  fileSizeBytes: number;
  isExternalLibrary: boolean;
  sources: UiSourceRecord[];
  packs: UiPackRecord[];
}

export interface UiVisualizerSettings {
  mode: UiViewMode;
  handMode: UiHandMode;
  noteBadgeMode: UiNoteBadgeMode;
  keyLabelMode: UiKeyLabelMode;
  cameraPreset: UiCameraPreset;
  solfegeSystem: UiSolfegeSystem;
  vocalMode: UiVocalMode;
  showHands: boolean;
  showPedal: boolean;
  showDynamics: boolean;
  showLyricsBar: boolean;
  metronomeEnabled: boolean;
  fallSpeed: number;
  tempoScale: number;
  masterVolume: number;
  vocalVolume: number;
  frameRateMode: UiFrameRateMode;
  activePreset: UiSettingsPreset | '';
  canResetDefaults: boolean;
}

export interface UiPlaybackState {
  isPlaying: boolean;
  isLoading: boolean;
  currentBeat: number;
  totalBeats: number;
  currentTimeSec: number;
  totalTimeSec: number;
  measureNumber: number;
  meterLabel?: string; // [2] Active time signature
  beatInMeasure: number;
  beatsPerMeasure: number;
  isPickup: boolean;
  dynamicLabel: string;
  activeVelocity: number;
  pedalActive: boolean;
  manualPedal: boolean;
  practiceLoopState: UiPracticeLoopState;
  loopStartBeat: number;
  loopEndBeat: number;
  hasHandShifts: boolean;
  cameraAdjusted: boolean;
  fps: number;
  showFpsBadge: boolean;
  audioEngineReady: boolean;
  samplesLoaded: number;
  samplesTotal: number;
  waveformBars: number[];
  waveformPedal: number[];
  leadMelodyNotes: UiSolfegeNote[];
}

export interface UiPlaylistState {
  sourceLabel: string;
  mode: UiPlayOrderMode;
  currentIndex: number;
  totalCount: number;
  nextTrackTitle: string;
  prevTrackTitle: string;
  canStep: boolean;
  entries: UiSongItem[];
}

export interface UiHomeFilterState {
  searchQuery: string;
  selectedCategory: 'all' | UiSongCategory;
  selectedComposerKey: string;
  sortMode: UiSortMode;
  groupMode: UiGroupMode;
  keyFilter: UiKeyFilter;
  difficultyFilter: UiDifficultyFilter;
  exactGrade: number;
  isCrossCategoryFallback: boolean;
  crossCategoryCount: number;
}

export interface PianoVisUiState {
  isDarkMode: boolean;
  language: AppLanguage;
  route: UiRoute;
  activeSheet: UiActiveSheet;
  appVersion: string;
  isBusy: boolean;
  isCatalogLoaded?: boolean;
  previewRevision?: number;
  errorBanner: string;
  statusBanner: string;
  loadingSongId: string;

  categories: UiCategoryItem[];
  composerFacets: UiComposerFacet[];
  favoriteComposerFacets: UiComposerFacet[];
  homeSections: UiSectionGroup[];
  favoriteEntries: UiSongItem[];
  importedEntries: UiSongItem[];
  composerName: string;
  composerEntries: UiSongItem[];
  totalCatalogCount: number;
  shownCatalogCount: number;

  filter: UiHomeFilterState;
  currentSong?: UiSongItem;
  playback: UiPlaybackState;
  settings: UiVisualizerSettings;
  playlist: UiPlaylistState;
  libraryInfo?: UiLibraryInfo;
}

export interface PianoVisUiCallbacks {
  onToggleTheme?: () => void;
  onChangeLanguage?: (lang: AppLanguage) => void;
  onNavigate?: (route: UiRoute) => void;
  onOpenSheet?: (sheet: UiActiveSheet) => void;
  onDismissBanner?: (isError: boolean) => void;

  // Library filtering & search
  onSearchQueryChange?: (query: string) => void;
  onSelectCategory?: (category: 'all' | UiSongCategory) => void;
  onSelectComposerKey?: (key: string) => void;
  onChangeSortMode?: (mode: UiSortMode) => void;
  onChangeGroupMode?: (mode: UiGroupMode) => void;
  onChangeKeyFilter?: (filter: UiKeyFilter) => void;
  onChangeDifficultyFilter?: (filter: UiDifficultyFilter, exactGrade: number) => void;
  onResetFilters?: () => void;

  // Song selection & favorites
  onSelectSong?: (song: UiSongItem, source: UiRoute, contextEntries?: UiSongItem[]) => void;
  onOpenComposer?: (song: UiSongItem) => void;
  onToggleFavorite?: (songId: string) => void;
  onDeleteImportedMidi?: (songId: string) => void;
  onRequestPreview?: (songId: string) => void;

  // Playback & controls
  onTogglePlay?: () => void;
  onRestart?: () => void;
  onSeekBeat?: (beat: number) => void;
  onTogglePracticeLoop?: () => void;
  onPrevTrack?: () => void;
  onNextTrack?: () => void;
  onCyclePlayOrderMode?: () => void;
  onSetPlayOrderMode?: (mode: UiPlayOrderMode) => void;
  onReshufflePlaylist?: () => void;
  onManualPedalChange?: (active: boolean) => void;
  onResetCamera?: () => void;

  // Settings
  onChangeViewMode?: (mode: UiViewMode) => void;
  onChangeHandMode?: (mode: UiHandMode) => void;
  onChangeNoteBadgeMode?: (mode: UiNoteBadgeMode) => void;
  onChangeKeyLabelMode?: (mode: UiKeyLabelMode) => void;
  onChangeCameraPreset?: (preset: UiCameraPreset) => void;
  onChangeSolfegeSystem?: (system: UiSolfegeSystem) => void;
  onChangeVocalMode?: (mode: UiVocalMode) => void;
  onChangeShowHands?: (enabled: boolean) => void;
  onChangeShowPedal?: (enabled: boolean) => void;
  onChangeShowDynamics?: (enabled: boolean) => void;
  onChangeShowLyricsBar?: (enabled: boolean) => void;
  onChangeMetronome?: (enabled: boolean) => void;
  onChangeFallSpeed?: (speed: number) => void;
  onChangeTempoScale?: (scale: number) => void;
  onChangeMasterVolume?: (volume: number) => void;
  onChangeVocalVolume?: (volume: number) => void;
  onChangeFrameRateMode?: (mode: UiFrameRateMode) => void;
  onApplyPreset?: (preset: UiSettingsPreset) => void;
  onResetSettingsDefaults?: () => void;

  // Library management
  onImportLibrary?: (mode: UiLibraryImportMode) => void;
  onExportLibrary?: () => void;
  onImportMidi?: () => void;
  onResetToBuiltInLibrary?: () => void;
}

export function createDefaultUiVisualizerSettings(): UiVisualizerSettings {
  return {
    mode: 'waterfall',
    handMode: 'both',
    noteBadgeMode: 'finger',
    keyLabelMode: 'note',
    cameraPreset: 'classic',
    solfegeSystem: 'fixed',
    vocalMode: 'off',
    showHands: true,
    showPedal: true,
    showDynamics: true,
    showLyricsBar: true,
    metronomeEnabled: false,
    fallSpeed: 1.0,
    tempoScale: 1.0,
    masterVolume: 0.85,
    vocalVolume: 0.72,
    frameRateMode: 'native',
    activePreset: 'practice',
    canResetDefaults: false
  };
}

export function createDefaultUiPlaybackState(): UiPlaybackState {
  return {
    isPlaying: false,
    isLoading: false,
    currentBeat: 0,
    totalBeats: 16,
    currentTimeSec: 0,
    totalTimeSec: 0,
    measureNumber: 1,
    beatInMeasure: 1,
    beatsPerMeasure: 4,
    isPickup: false,
    dynamicLabel: '',
    activeVelocity: 0,
    pedalActive: false,
    manualPedal: false,
    practiceLoopState: 'off',
    loopStartBeat: 0,
    loopEndBeat: 0,
    hasHandShifts: false,
    cameraAdjusted: false,
    fps: 60,
    showFpsBadge: true,
    audioEngineReady: true,
    samplesLoaded: 30,
    samplesTotal: 30,
    waveformBars: [],
    waveformPedal: [],
    leadMelodyNotes: []
  };
}

export function createDefaultUiPlaylistState(): UiPlaylistState {
  return {
    sourceLabel: '',
    mode: 'list-loop',
    currentIndex: -1,
    totalCount: 0,
    nextTrackTitle: '',
    prevTrackTitle: '',
    canStep: false,
    entries: []
  };
}

export function createDefaultUiFilterState(): UiHomeFilterState {
  return {
    searchQuery: '',
    selectedCategory: 'all',
    selectedComposerKey: '',
    sortMode: 'popular',
    groupMode: 'none',
    keyFilter: 'all',
    difficultyFilter: 'all',
    exactGrade: 0,
    isCrossCategoryFallback: false,
    crossCategoryCount: 0
  };
}

export function createEmptyPianoVisUiState(): PianoVisUiState {
  return {
    isDarkMode: true,
    language: AppLanguage.SimplifiedChinese,
    route: 'home',
    activeSheet: 'none',
    appVersion: '1.0.0',
    isBusy: false,
    isCatalogLoaded: true,
    errorBanner: '',
    statusBanner: '',
    loadingSongId: '',
    categories: [],
    composerFacets: [],
    favoriteComposerFacets: [],
    homeSections: [],
    favoriteEntries: [],
    importedEntries: [],
    composerName: '',
    composerEntries: [],
    totalCatalogCount: 0,
    shownCatalogCount: 0,
    filter: createDefaultUiFilterState(),
    playback: createDefaultUiPlaybackState(),
    settings: createDefaultUiVisualizerSettings(),
    playlist: createDefaultUiPlaylistState()
  };
}

export function formatDurationSec(seconds: number): string {
  const clamped = Math.max(0, Math.round(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes <= 0) {
    return '0 KB';
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb.toFixed(0)} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

export function gradeColorHex(grade: number): string {
  if (grade <= 2) {
    return '#34D399';
  }
  if (grade <= 5) {
    return '#38BDF8';
  }
  if (grade <= 8) {
    return '#FBBF24';
  }
  return '#FB7185';
}

export function categoryBadgeI18nKey(category: UiSongCategory): string {
  return `categories.piano.badges.${category}`;
}

export function categoryLabelI18nKey(category: UiSongCategory): string {
  return `categories.piano.labels.${category}`;
}

export function isBlackMidiKey(midi: number): boolean {
  const mod = ((midi % 12) + 12) % 12;
  return mod === 1 || mod === 3 || mod === 6 || mod === 8 || mod === 10;
}

export function parseColorWithAlpha(hex: string, alpha: number): string {
  const clean = hex.trim().replace('#', '');
  const a = Math.max(0, Math.min(255, Math.round(alpha * 255)));
  const aHex = a.toString(16).padStart(2, '0');
  if (clean.length === 6) {
    return `#${aHex}${clean}`;
  }
  if (clean.length === 8) {
    return `#${aHex}${clean.substring(2)}`;
  }
  return `#${aHex}D4AF5A`;
}

export function selectedSegmentForeground(theme: PianoTheme): string {
  return theme.isDark ? '#0A0C12' : '#0A0C12';
}

export function normalizeSearchQuery(raw: string): string {
  return raw.trim().toLowerCase();
}

export function songMatchesQuery(song: UiSongItem, query: string): boolean {
  const normalized = normalizeSearchQuery(query);
  if (normalized.length === 0) {
    return true;
  }
  const tokens = normalized.split(/\s+/);
  const haystack = [
    song.title,
    song.subtitle,
    song.composer,
    song.originalTitle,
    song.officialZh,
    song.officialEn,
    song.keySignatureLabel,
    song.catalogOpus,
    song.aliases.join(' ')
  ].join(' ').toLowerCase();
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].length > 0 && haystack.indexOf(tokens[i]) < 0) {
      return false;
    }
  }
  return true;
}

export function makeSingleArgMap(key: string, value: string): Map<string, string> {
  const map = new Map<string, string>();
  map.set(key, value);
  return map;
}

export function makeTwoArgMap(k1: string, v1: string, k2: string, v2: string): Map<string, string> {
  const map = new Map<string, string>();
  map.set(k1, v1);
  map.set(k2, v2);
  return map;
}

export function makeThreeArgMap(
  k1: string,
  v1: string,
  k2: string,
  v2: string,
  k3: string,
  v3: string
): Map<string, string> {
  const map = new Map<string, string>();
  map.set(k1, v1);
  map.set(k2, v2);
  map.set(k3, v3);
  return map;
}

export function findPrimaryVerticalCrease(metrics: AdaptiveLayoutMetrics): CreaseRectVp | undefined {
  for (let i = 0; i < metrics.creaseRects.length; i++) {
    const c = metrics.creaseRects[i];
    if (c.height > c.width && c.width > 0 && c.left > 80 && c.left < metrics.widthVp - 80) {
      return c;
    }
  }
  return undefined;
}

export function resolveGridColumnCount(metrics: AdaptiveLayoutMetrics): number {
  if (metrics.widthVp >= 1280) {
    return 4;
  }
  const crease = findPrimaryVerticalCrease(metrics);
  if (crease !== undefined && metrics.homeColumnCount === 3) {
    return 2;
  }
  return metrics.homeColumnCount;
}

export function resolveGridColumnSpacing(metrics: AdaptiveLayoutMetrics): number {
  const crease = findPrimaryVerticalCrease(metrics);
  if (crease !== undefined) {
    return Math.max(metrics.homeGridSpacing, crease.width + 12);
  }
  return metrics.homeGridSpacing;
}
