import { AppLanguage, AppLanguageStore } from '../app/AppLanguage';

// ==================== Core Enums ====================

export enum Hand {
  Left = 'left',
  Right = 'right'
}

export enum SongCategory {
  Beginner = 'beginner',
  Etude = 'etude',
  Classical = 'classical',
  Modern = 'modern',
  Ost = 'ost',
  Pop = 'pop'
}

export const ALL_SONG_CATEGORIES: ReadonlyArray<SongCategory> = [
  SongCategory.Beginner,
  SongCategory.Etude,
  SongCategory.Classical,
  SongCategory.Modern,
  SongCategory.Ost,
  SongCategory.Pop
];

export enum DynamicMarking {
  PP = 'pp',
  P = 'p',
  MP = 'mp',
  MF = 'mf',
  F = 'f',
  FF = 'ff'
}

export enum VisualMode {
  Waterfall = 'waterfall',
  Sheet = 'sheet'
}

export enum HandPracticeMode {
  Left = 'left',
  Both = 'both',
  Right = 'right'
}

export enum CameraPreset {
  Classic = 'classic',
  Performer = 'performer',
  Cinematic = 'cinematic'
}

export enum NoteBadgeMode {
  Finger = 'finger',
  Solfege = 'solfege',
  Note = 'note',
  Jianpu = 'jianpu',
  None = 'none'
}

export enum KeyLabelMode {
  None = 'none',
  Note = 'note',
  Solfege = 'solfege'
}

export enum SolfegeSystem {
  Fixed = 'fixed',
  Movable = 'movable'
}

export enum VocalSolfegeMode {
  Off = 'off',
  Fixed = 'fixed',
  Movable = 'movable'
}

export enum PedalType {
  Sustain = 'sustain',
  Sostenuto = 'sostenuto',
  UnaCorda = 'unaCorda'
}

export enum SettingsPreset {
  Concert = 'concert',
  Practice = 'practice',
  SightRead = 'sightRead'
}

export const ALL_SETTINGS_PRESETS: ReadonlyArray<SettingsPreset> = [
  SettingsPreset.Concert,
  SettingsPreset.Practice,
  SettingsPreset.SightRead
];

export enum HomeGroupBy {
  None = 'none',
  Category = 'category',
  Difficulty = 'difficulty',
  Key = 'key',
  Artist = 'artist'
}

export const ALL_HOME_GROUP_BY: ReadonlyArray<HomeGroupBy> = [
  HomeGroupBy.None,
  HomeGroupBy.Category,
  HomeGroupBy.Difficulty,
  HomeGroupBy.Key,
  HomeGroupBy.Artist
];

export enum HomeKeyFilter {
  All = 'all',
  Natural = 'natural',
  Sharp = 'sharp',
  Flat = 'flat'
}

export const ALL_HOME_KEY_FILTERS: ReadonlyArray<HomeKeyFilter> = [
  HomeKeyFilter.All,
  HomeKeyFilter.Natural,
  HomeKeyFilter.Sharp,
  HomeKeyFilter.Flat
];

export enum HomeSortBy {
  Popular = 'popular',
  DifficultyAsc = 'difficultyAsc',
  DifficultyDesc = 'difficultyDesc',
  DurationAsc = 'durationAsc',
  DurationDesc = 'durationDesc',
  BpmDesc = 'bpmDesc',
  Title = 'title'
}

export const ALL_HOME_SORT_BY: ReadonlyArray<HomeSortBy> = [
  HomeSortBy.Popular,
  HomeSortBy.DifficultyAsc,
  HomeSortBy.DifficultyDesc,
  HomeSortBy.DurationAsc,
  HomeSortBy.DurationDesc,
  HomeSortBy.BpmDesc,
  HomeSortBy.Title
];

export function parseDynamicMarking(raw: string | undefined | null): DynamicMarking {
  if (!raw) {
    return DynamicMarking.MF;
  }
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'pppp' || normalized === 'ppp' || normalized === 'pp') {
    return DynamicMarking.PP;
  }
  if (normalized === 'p') {
    return DynamicMarking.P;
  }
  if (normalized === 'mp') {
    return DynamicMarking.MP;
  }
  if (normalized === 'mf') {
    return DynamicMarking.MF;
  }
  if (normalized === 'f' || normalized === 'sf' || normalized === 'sfz' || normalized === 'fp' || normalized === 'rfz') {
    return DynamicMarking.F;
  }
  if (normalized === 'ff' || normalized === 'fff' || normalized === 'ffff') {
    return DynamicMarking.FF;
  }
  return DynamicMarking.MF;
}

export function getSongCategoryLabel(category: SongCategory, langStore: AppLanguageStore, language: AppLanguage): string {
  return langStore.text(language, `categories.piano.labels.${category}`);
}

export function getSongCategoryShortLabel(category: SongCategory, langStore: AppLanguageStore, language: AppLanguage): string {
  return langStore.text(language, `categories.piano.badges.${category}`);
}

export function getHomeSortByLabel(sortBy: HomeSortBy, langStore: AppLanguageStore, language: AppLanguage): string {
  let key = 'popular';
  switch (sortBy) {
    case HomeSortBy.Popular:
      key = 'popular';
      break;
    case HomeSortBy.DifficultyAsc:
      key = 'difficulty-asc';
      break;
    case HomeSortBy.DifficultyDesc:
      key = 'difficulty-desc';
      break;
    case HomeSortBy.DurationAsc:
      key = 'duration-asc';
      break;
    case HomeSortBy.DurationDesc:
      key = 'duration-desc';
      break;
    case HomeSortBy.BpmDesc:
      key = 'bpm-desc';
      break;
    case HomeSortBy.Title:
      key = 'title';
      break;
  }
  return langStore.text(language, `ui.home.sortModes.${key}`);
}

export function getHomeGroupByLabel(groupBy: HomeGroupBy, langStore: AppLanguageStore, language: AppLanguage): string {
  return langStore.text(language, `ui.home.groupModes.${groupBy}`);
}

export function getHomeKeyFilterLabel(keyFilter: HomeKeyFilter, langStore: AppLanguageStore, language: AppLanguage): string {
  return langStore.text(language, `ui.home.keyFilters.${keyFilter}`);
}

export function getSettingsPresetLabel(preset: SettingsPreset, langStore: AppLanguageStore, language: AppLanguage): string {
  return langStore.text(language, `ui.settingsDrawer.presetChoices.${preset}.label`);
}

export function getHandPracticeCompactLabel(mode: HandPracticeMode, langStore: AppLanguageStore, language: AppLanguage): string {
  return langStore.text(language, `native.controlBar.hand.${mode}`);
}

// ==================== Music Structure Interfaces ====================

export interface KeySignature {
  tonic: string;
  mode: string;
  sharps: number;
  labelZh: string;
  labelEn: string;
}

export interface KeySignatureEvent extends KeySignature {
  beat: number;
}

export const C_MAJOR_KEY: KeySignature = {
  tonic: 'C',
  mode: 'major',
  sharps: 0,
  labelZh: 'C 大调',
  labelEn: 'C Major'
};

export interface TimeSignature {
  numerator: number;
  denominator: number;
}

export const COMMON_TIME_SIGNATURE: TimeSignature = {
  numerator: 4,
  denominator: 4
};

export interface TimeSignatureChange {
  beat: number;
  numerator: number;
  denominator: number;
}

export type TimeSignatureEvent = TimeSignatureChange;

export interface TempoEvent {
  beat: number;
  bpm: number;
}

export interface NoteEvent {
  id: string;
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
  hand: Hand;
  finger: number;
  accidental?: string;
  isCrossover?: boolean;
  detuneCents?: number;
}

export function noteEndBeat(note: NoteEvent): number {
  return note.startBeat + note.durationBeats;
}

export function cloneNoteWithHand(note: NoteEvent, newHand: Hand): NoteEvent {
  return {
    id: note.id,
    midi: note.midi,
    startBeat: note.startBeat,
    durationBeats: note.durationBeats,
    velocity: note.velocity,
    hand: newHand,
    finger: note.finger,
    accidental: note.accidental,
    isCrossover: note.isCrossover,
    detuneCents: note.detuneCents
  };
}

export function cloneNoteWithHandAndFinger(note: NoteEvent, newHand: Hand, newFinger: number): NoteEvent {
  return {
    id: note.id,
    midi: note.midi,
    startBeat: note.startBeat,
    durationBeats: note.durationBeats,
    velocity: note.velocity,
    hand: newHand,
    finger: newFinger,
    accidental: note.accidental,
    isCrossover: note.isCrossover,
    detuneCents: note.detuneCents
  };
}

export interface PedalEvent {
  startBeat: number;
  endBeat: number;
  type?: PedalType;
}

export interface DynamicEvent {
  beat: number;
  marking: DynamicMarking;
}

export interface SongNames {
  popular?: string[];
  officialZh?: string;
  officialEn?: string;
  original?: string;
  originalLang?: string;
  originalLangEn?: string;
  catalogOpus?: string;
}

export interface SongLocalizationRecord {
  songId: string;
  locale: string;
  title: string;
  composer: string;
  catalogOpus: string;
  description: string;
  techniqueFocus: string[];
  eraOrStyle: string;
  originalLang: string;
  detailedIntro: string;
  practiceTips: string[];
  aliases: string[];
}

// ==================== Catalog & Score Models ====================

export interface SongCatalogEntry {
  id: string;
  slug?: string;
  titleZh: string;
  titleEn: string;
  composer: string;
  composerEn?: string;
  artistZh?: string;
  category: SongCategory;
  difficulty: number;
  difficultyLabel: string;
  bpm: number;
  tempoMarking: string;
  timeSignature: TimeSignature;
  timeSignatureChanges?: TimeSignatureChange[];
  keySignature: KeySignature;
  pickupBeats?: number;
  totalBeats: number;
  noteCount: number;
  description: string;
  descriptionEn?: string;
  techniqueFocus: string[];
  techniqueFocusEn?: string[];
  accentColor: string;
  scoreFile: string;
  popularityRank: number;
  popularityScore?: number;
  names?: SongNames;
  year?: string;
  eraOrStyle?: string;
  eraOrStyleEn?: string;
  detailedIntro?: string;
  detailedIntroEn?: string;
  practiceTips?: string[];
  practiceTipsEn?: string[];
  localizations?: Map<string, SongLocalizationRecord>;
}

export const IMPORTED_SONG_ID_PREFIX: string = 'local-midi-';

export function isImportedSongId(id: string): boolean {
  return id.startsWith(IMPORTED_SONG_ID_PREFIX);
}

function firstNonEmptyText(candidates: ReadonlyArray<string | undefined>): string {
  for (let i = 0; i < candidates.length; i++) {
    const raw = candidates[i];
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (trimmed.length > 0) {
        return trimmed;
      }
    }
  }
  return '';
}

function firstNonEmptyList(candidates: ReadonlyArray<ReadonlyArray<string> | undefined>): string[] {
  for (let i = 0; i < candidates.length; i++) {
    const list = candidates[i];
    if (list !== undefined && list !== null) {
      const filtered: string[] = [];
      for (let j = 0; j < list.length; j++) {
        const item = list[j];
        if (typeof item === 'string') {
          const trimmed = item.trim();
          if (trimmed.length > 0) {
            filtered.push(trimmed);
          }
        }
      }
      if (filtered.length > 0) {
        return filtered;
      }
    }
  }
  return [];
}

function containsCjkUnified(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0x4E00 && code <= 0x9FFF) {
      return true;
    }
  }
  return false;
}

export function getEntryLocalization(entry: SongCatalogEntry, language: AppLanguage): SongLocalizationRecord | undefined {
  if (entry.localizations === undefined) {
    return undefined;
  }
  return entry.localizations.get(language);
}

export function getSongDisplayTitle(entry: SongCatalogEntry, language: AppLanguage): string {
  const loc = getEntryLocalization(entry, language);
  const base = language === AppLanguage.SimplifiedChinese
    ? firstNonEmptyText([entry.titleZh, entry.titleEn])
    : firstNonEmptyText([entry.titleEn, entry.titleZh]);
  return firstNonEmptyText([loc?.title, base, entry.id]);
}

export function getSongDisplaySubtitle(entry: SongCatalogEntry, language: AppLanguage): string {
  const alternate = language === AppLanguage.English ? '' : entry.titleEn;
  return alternate === getSongDisplayTitle(entry, language) ? '' : alternate;
}

export function getSongDisplayComposer(
  entry: SongCatalogEntry,
  language: AppLanguage,
  langStore?: AppLanguageStore
): string {
  if (isImportedSongId(entry.id)) {
    return langStore !== undefined ? langStore.text(language, 'music.imported.composer') : 'Local MIDI';
  }
  const loc = getEntryLocalization(entry, language);
  const base = language === AppLanguage.SimplifiedChinese
    ? firstNonEmptyText([entry.composer, entry.composerEn])
    : firstNonEmptyText([entry.composerEn, entry.composer]);
  return firstNonEmptyText([loc?.composer, base]);
}

export function getSongDisplayArtist(
  entry: SongCatalogEntry,
  language: AppLanguage,
  langStore?: AppLanguageStore
): string {
  if (language === AppLanguage.SimplifiedChinese) {
    return firstNonEmptyText([entry.artistZh, getSongDisplayComposer(entry, language, langStore)]);
  }
  return getSongDisplayComposer(entry, language, langStore);
}

export function getSongDisplayDescription(
  entry: SongCatalogEntry,
  language: AppLanguage,
  langStore?: AppLanguageStore
): string {
  if (isImportedSongId(entry.id)) {
    return langStore !== undefined ? langStore.text(language, 'music.imported.description') : entry.description;
  }
  const loc = getEntryLocalization(entry, language);
  const base = language === AppLanguage.SimplifiedChinese
    ? firstNonEmptyText([entry.description, entry.descriptionEn])
    : firstNonEmptyText([entry.descriptionEn, entry.description]);
  return firstNonEmptyText([loc?.description, base]);
}

export function getSongDisplayDetailedIntro(
  entry: SongCatalogEntry,
  language: AppLanguage,
  langStore?: AppLanguageStore
): string {
  if (isImportedSongId(entry.id)) {
    return getSongDisplayDescription(entry, language, langStore);
  }
  const loc = getEntryLocalization(entry, language);
  const base = language === AppLanguage.SimplifiedChinese
    ? firstNonEmptyText([entry.detailedIntro, entry.detailedIntroEn])
    : firstNonEmptyText([entry.detailedIntroEn, entry.detailedIntro]);
  return firstNonEmptyText([loc?.detailedIntro, base, getSongDisplayDescription(entry, language, langStore)]);
}

export function getSongDisplayTechniqueFocus(
  entry: SongCatalogEntry,
  language: AppLanguage,
  langStore?: AppLanguageStore
): string[] {
  if (isImportedSongId(entry.id)) {
    const label = langStore !== undefined ? langStore.text(language, 'playlist.source.imported') : 'Imported MIDI';
    return [label];
  }
  const loc = getEntryLocalization(entry, language);
  if (language === AppLanguage.SimplifiedChinese) {
    return firstNonEmptyList([loc?.techniqueFocus, entry.techniqueFocus, entry.techniqueFocusEn]);
  }
  return firstNonEmptyList([loc?.techniqueFocus, entry.techniqueFocusEn, entry.techniqueFocus]);
}

export function getSongDisplayPracticeTips(entry: SongCatalogEntry, language: AppLanguage): string[] {
  if (isImportedSongId(entry.id)) {
    return [];
  }
  const loc = getEntryLocalization(entry, language);
  if (language === AppLanguage.SimplifiedChinese) {
    return firstNonEmptyList([loc?.practiceTips, entry.practiceTips, entry.practiceTipsEn]);
  }
  return firstNonEmptyList([loc?.practiceTips, entry.practiceTipsEn, entry.practiceTips]);
}

export function getSongDisplayEraOrStyle(
  entry: SongCatalogEntry,
  language: AppLanguage,
  langStore?: AppLanguageStore
): string | undefined {
  if (isImportedSongId(entry.id)) {
    return langStore !== undefined ? langStore.text(language, 'playlist.source.imported') : 'Imported MIDI';
  }
  const loc = getEntryLocalization(entry, language);
  const base = language === AppLanguage.SimplifiedChinese
    ? firstNonEmptyText([entry.eraOrStyle, entry.eraOrStyleEn])
    : firstNonEmptyText([entry.eraOrStyleEn, entry.eraOrStyle]);
  const value = firstNonEmptyText([loc?.eraOrStyle, base]);
  return value.length > 0 ? value : undefined;
}

export function getSongDisplayCatalogOpus(entry: SongCatalogEntry, language: AppLanguage): string {
  const loc = getEntryLocalization(entry, language);
  const translated = firstNonEmptyText([loc?.catalogOpus]);
  if (translated.length > 0) {
    return translated;
  }
  const original = firstNonEmptyText([entry.names?.catalogOpus]);
  if (language === AppLanguage.SimplifiedChinese) {
    return original;
  }
  return containsCjkUnified(original) ? '' : original;
}

export function getSongDisplayOriginalTitle(entry: SongCatalogEntry, language: AppLanguage): string {
  const original = firstNonEmptyText([entry.names?.original]);
  if (language === AppLanguage.SimplifiedChinese) {
    return original;
  }
  if (language === AppLanguage.TraditionalChinese || language === AppLanguage.Japanese) {
    const forbidden = language === AppLanguage.TraditionalChinese
      ? '钢谱练节选设隐简键响声击扫转换关乐启复随单库'
      : '钢谱练节选设隐简键响击扫转换关乐启复单库';
    for (let i = 0; i < original.length; i++) {
      if (forbidden.indexOf(original.charAt(i)) >= 0) {
        return getSongDisplayTitle(entry, language);
      }
    }
    return original;
  }
  return containsCjkUnified(original) ? getSongDisplayTitle(entry, language) : original;
}

export function getSongDisplayOriginalLang(entry: SongCatalogEntry, language: AppLanguage): string {
  const loc = getEntryLocalization(entry, language);
  const base = language === AppLanguage.SimplifiedChinese
    ? firstNonEmptyText([entry.names?.originalLang, entry.names?.originalLangEn])
    : firstNonEmptyText([entry.names?.originalLangEn, entry.names?.originalLang]);
  return firstNonEmptyText([loc?.originalLang, base]);
}

export function getSongDisplayAliases(entry: SongCatalogEntry, language: AppLanguage): string[] {
  const loc = getEntryLocalization(entry, language);
  const translated = firstNonEmptyList([loc?.aliases]);
  if (translated.length > 0) {
    return translated;
  }
  const aliases = firstNonEmptyList([entry.names?.popular]);
  if (language === AppLanguage.SimplifiedChinese) {
    return aliases;
  }
  const result: string[] = [];
  for (let i = 0; i < aliases.length; i++) {
    if (!containsCjkUnified(aliases[i])) {
      result.push(aliases[i]);
    }
  }
  return result;
}

export function getSongDurationSec(entry: SongCatalogEntry): number {
  const safeBpm = Math.max(1.0, entry.bpm);
  return Math.max(0.0, (entry.totalBeats * 60.0) / safeBpm);
}

export function formatSongDuration(entry: SongCatalogEntry): string {
  const totalSeconds = Math.round(getSongDurationSec(entry));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
}

export interface PianoScore {
  notes: NoteEvent[];
  pedalEvents: PedalEvent[];
  dynamics: DynamicEvent[];
  totalBeats: number;
  pickupBeats?: number;
  timeSignatureChanges?: TimeSignatureChange[];
  tempoEvents?: TempoEvent[];
  keySignatureChanges?: KeySignatureEvent[];
}

export interface SongDefinition {
  meta: SongCatalogEntry;
  score: PianoScore;
}

// ==================== Preview Models ====================

export interface PreviewNote {
  xNorm: number;
  widthNorm: number;
  midi: number;
  isRightHand: boolean;
  isLead: boolean;
  velocityTier: number;
}

export interface PreviewChord {
  xNorm: number;
  symbol: string;
}

export interface SongPreview {
  songId: string;
  startSec: number;
  endSec: number;
  totalSec: number;
  beatsPerMeasure: number;
  startBeat: number;
  endBeat: number;
  pickupBeats: number;
  minMidi: number;
  maxMidi: number;
  notes: PreviewNote[];
  chords: PreviewChord[];
}

// ==================== Playback & Practice Loop ====================

export enum PracticeLoopState {
  Off = 'off',
  Start = 'start',
  Active = 'active'
}

export interface PracticeLoop {
  state: PracticeLoopState;
  startBeat: number;
  endBeat: number;
}

export function createPracticeLoopOff(): PracticeLoop {
  return { state: PracticeLoopState.Off, startBeat: 0, endBeat: 0 };
}

export function wrapBeatInPracticeLoop(loop: PracticeLoop, beat: number): number {
  if (loop.state !== PracticeLoopState.Active || beat < loop.endBeat) {
    return beat;
  }
  const length = loop.endBeat - loop.startBeat;
  if (length <= 1e-6) {
    return loop.startBeat;
  }
  return loop.startBeat + ((beat - loop.endBeat) % length);
}

export interface PlaybackSnapshot {
  isPlaying: boolean;
  currentBeat: number;
  totalBeats: number;
  currentTimeSec: number;
  totalTimeSec: number;
  currentTimeSignature?: TimeSignature; // [2] Active meter for the HUD
  currentMeasure: number;
  currentBeatInMeasure: number;
  activeNotes: NoteEvent[];
  upcomingNotes: NoteEvent[];
  pedalActive: boolean;
  currentDynamic: DynamicMarking;
  effectiveBpm: number;
}

export function createEmptyPlaybackSnapshot(): PlaybackSnapshot {
  return {
    isPlaying: false,
    currentBeat: 0,
    totalBeats: 0,
    currentTimeSec: 0,
    totalTimeSec: 0,
    currentMeasure: 1,
    currentBeatInMeasure: 0,
    activeNotes: [],
    upcomingNotes: [],
    pedalActive: false,
    currentDynamic: DynamicMarking.MF,
    effectiveBpm: 120
  };
}

// ==================== Visualizer Settings ====================

export class VisualizerSettings {
  mode: VisualMode = VisualMode.Waterfall;
  tempoScale: number = 1.0;
  handMode: HandPracticeMode = HandPracticeMode.Both;
  showHands: boolean = true;
  showFingering: boolean = true;
  noteBadgeMode: NoteBadgeMode = NoteBadgeMode.Finger;
  showDynamics: boolean = true;
  showPedal: boolean = true;
  keyLabelMode: KeyLabelMode = KeyLabelMode.Note;
  metronomeEnabled: boolean = false;
  solfegeSystem: SolfegeSystem = SolfegeSystem.Fixed;
  vocalSolfegeMode: VocalSolfegeMode = VocalSolfegeMode.Off;
  vocalSolfegeVolume: number = 0.72;
  showLyricsBar: boolean = true;
  cameraPreset: CameraPreset = CameraPreset.Classic;
  waterfallSpeed: number = 1.0;
  volume: number = 0.85;

  static defaultSettings(): VisualizerSettings {
    return new VisualizerSettings();
  }

  clone(): VisualizerSettings {
    const copy = new VisualizerSettings();
    copy.mode = this.mode;
    copy.tempoScale = this.tempoScale;
    copy.handMode = this.handMode;
    copy.showHands = this.showHands;
    copy.showFingering = this.showFingering;
    copy.noteBadgeMode = this.noteBadgeMode;
    copy.showDynamics = this.showDynamics;
    copy.showPedal = this.showPedal;
    copy.keyLabelMode = this.keyLabelMode;
    copy.metronomeEnabled = this.metronomeEnabled;
    copy.solfegeSystem = this.solfegeSystem;
    copy.vocalSolfegeMode = this.vocalSolfegeMode;
    copy.vocalSolfegeVolume = this.vocalSolfegeVolume;
    copy.showLyricsBar = this.showLyricsBar;
    copy.cameraPreset = this.cameraPreset;
    copy.waterfallSpeed = this.waterfallSpeed;
    copy.volume = this.volume;
    return copy;
  }

  equals(other: VisualizerSettings): boolean {
    return this.mode === other.mode
      && this.tempoScale === other.tempoScale
      && this.handMode === other.handMode
      && this.showHands === other.showHands
      && this.showFingering === other.showFingering
      && this.noteBadgeMode === other.noteBadgeMode
      && this.showDynamics === other.showDynamics
      && this.showPedal === other.showPedal
      && this.keyLabelMode === other.keyLabelMode
      && this.metronomeEnabled === other.metronomeEnabled
      && this.solfegeSystem === other.solfegeSystem
      && this.vocalSolfegeMode === other.vocalSolfegeMode
      && this.vocalSolfegeVolume === other.vocalSolfegeVolume
      && this.showLyricsBar === other.showLyricsBar
      && this.cameraPreset === other.cameraPreset
      && this.waterfallSpeed === other.waterfallSpeed
      && this.volume === other.volume;
  }

  // Presets only alter visuals; keep tempo, handMode, volume and vocal solfege intact.
  applyPreset(preset: SettingsPreset): void {
    this.showHands = preset !== SettingsPreset.SightRead;
    this.showFingering = preset !== SettingsPreset.Concert;
    this.keyLabelMode = preset === SettingsPreset.Concert ? KeyLabelMode.None : KeyLabelMode.Note;
    this.showLyricsBar = preset === SettingsPreset.Practice;
    this.showDynamics = true;
    this.showPedal = true;
    this.waterfallSpeed = preset === SettingsPreset.SightRead ? 0.9 : 1.0;
    switch (preset) {
      case SettingsPreset.Concert:
        this.cameraPreset = CameraPreset.Cinematic;
        this.noteBadgeMode = NoteBadgeMode.None;
        break;
      case SettingsPreset.Practice:
        this.cameraPreset = CameraPreset.Classic;
        this.noteBadgeMode = NoteBadgeMode.Finger;
        break;
      case SettingsPreset.SightRead:
        this.cameraPreset = CameraPreset.Performer;
        this.noteBadgeMode = NoteBadgeMode.Note;
        break;
    }
  }

  activePreset(): SettingsPreset | undefined {
    for (let i = 0; i < ALL_SETTINGS_PRESETS.length; i++) {
      const preset = ALL_SETTINGS_PRESETS[i];
      const candidate = this.clone();
      candidate.applyPreset(preset);
      if (Math.abs(candidate.waterfallSpeed - this.waterfallSpeed) < 0.01) {
        candidate.waterfallSpeed = this.waterfallSpeed;
      }
      if (this.equals(candidate)) {
        return preset;
      }
    }
    return undefined;
  }

  drawerDefaults(): VisualizerSettings {
    const defaults = new VisualizerSettings();
    defaults.mode = this.mode;
    defaults.tempoScale = this.tempoScale;
    defaults.handMode = this.handMode;
    return defaults;
  }

  canResetDrawer(): boolean {
    const defaults = this.drawerDefaults();
    if (Math.abs(this.waterfallSpeed - defaults.waterfallSpeed) < 0.005) {
      defaults.waterfallSpeed = this.waterfallSpeed;
    }
    if (Math.abs(this.volume - defaults.volume) < 0.005) {
      defaults.volume = this.volume;
    }
    if (Math.abs(this.vocalSolfegeVolume - defaults.vocalSolfegeVolume) < 0.005) {
      defaults.vocalSolfegeVolume = this.vocalSolfegeVolume;
    }
    return !this.equals(defaults);
  }
}

// ==================== Hand Planning Models ====================

export interface PlannedNote {
  id: string;
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
  hand: Hand;
  finger: number;
  accidental?: string;
  isCrossover?: boolean;
  detuneCents?: number;
  release: number;
  reassigned: boolean;
}

export interface HandPoseFrame {
  beat: number;
  notes: PlannedNote[];
  x: number;
  spread: number;
  blackShift: number;
  travel: number;
  clearBy?: number;
  isPedalRelaxed: boolean;
  isShift: boolean;
  isCrossHand: boolean;
}

export interface PlannedSongHands {
  leftPoses: HandPoseFrame[];
  rightPoses: HandPoseFrame[];
  displayNotes: NoteEvent[];
  shiftedNoteIds: Set<string>;
}

// ==================== Stats & Library Models ====================

export interface SongPlayStats {
  songId: string;
  playCount: number;
  playedSeconds: number;
  lastPlayedAt: number;
}

export interface LibraryPackInfo {
  packId: string;
  edition: string;
  nameZh: string;
  nameEn: string;
  version: string;
  sourceUrl?: string;
  songCount: number;
  installedAtMs: number;
}

export interface LibrarySourceInfo {
  repoName: string;
  url?: string;
  stars?: number;
  license: string;
  songCount: number;
  snapshotDate: string;
}

export interface LibraryInfo {
  schemaVersion: number;
  edition: string;
  packId: string;
  nameZh: string;
  nameEn: string;
  version: string;
  songCount: number;
  fileSizeBytes: number;
  isExternalLibrary: boolean;
  contentDigest: string;
  builtAt: string;
  packs: LibraryPackInfo[];
  sources: LibrarySourceInfo[];
}

export enum LibraryImportMode {
  Auto = 'auto',
  Replace = 'replace',
  Merge = 'merge'
}

export interface LibraryImportResult {
  appliedMode: LibraryImportMode;
  packNameZh: string;
  packNameEn: string;
  addedCount: number;
  updatedCount: number;
  skippedDuplicateCount: number;
  totalSongCount: number;
}

export interface HomeSectionGroup {
  id: string;
  title: string;
  subtitle?: string;
  entries: SongCatalogEntry[];
}

export interface FavoriteRecord {
  isFavorite: boolean;
  updatedAtMs: number;
}
