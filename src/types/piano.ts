export type Hand = 'left' | 'right';
export type FingerNumber = 1 | 2 | 3 | 4 | 5;
export type DynamicMarking = 'pp' | 'p' | 'mp' | 'mf' | 'f' | 'ff';
export type VisualMode = 'waterfall' | 'sheet';
export type HandPracticeMode = 'both' | 'right' | 'left';
export type CameraPreset = 'classic' | 'performer' | 'cinematic';
export type KeyLabelMode = 'none' | 'note' | 'solfege';
export type NoteBadgeMode = 'finger' | 'solfege' | 'note' | 'jianpu' | 'none';
export type AudioEngineMode = 'synth' | 'loading' | 'salamander';
export type VocalSolfegeMode = 'off' | 'fixed' | 'movable';
export type SongCategory = 'beginner' | 'etude' | 'classical' | 'modern' | 'ost' | 'pop';
export type DifficultyGrade = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export type DifficultyTier = 'beginner' | 'intermediate' | 'advanced' | 'virtuoso';

export interface PreviewNote {
  /** Normalized start position along song timeline `[0..1]`. */
  s: number;
  /** Normalized duration along song timeline `[0..1]`. */
  d: number;
  /** MIDI pitch number. */
  m: number;
  /** Hand indicator: `1` = right, `0` = left. */
  h: 0 | 1;
}

export interface SongNames {
  popular?: string[];
  officialZh?: string;
  officialEn?: string;
  original?: string;
  originalLang?: string;
  catalogOpus?: string;
}

export interface SongDetailedMeta {
  names: SongNames;
  year?: string;
  eraOrStyle?: string;
  detailedIntro: string;
  practiceTips: string[];
}

export interface SongCatalogEntry {
  id: string;
  slug?: string;
  titleZh: string;
  titleEn: string;
  composer: string;
  category: SongCategory;
  difficulty: DifficultyGrade;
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
  techniqueFocus: string[];
  accentColor: string;
  previewNotes?: PreviewNote[];
  scoreUrl?: string;
  names?: SongNames;
  year?: string;
  eraOrStyle?: string;
  detailedIntro?: string;
  practiceTips?: string[];
}

/**
 * Single note event in a song score.
 *
 * Universal timing invariant: `startBeat` and `durationBeats` are ALWAYS in
 * quarter-note beats: 1.0 = quarter, 0.5 = eighth, 0.25 = sixteenth,
 * 2.0 = half, 3.0 = dotted half, 4.0 = whole.
 */
export interface NoteEvent {
  id: string;
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
  hand: Hand;
  finger: FingerNumber;
  accidental?: 'sharp' | 'flat' | 'natural';
  isCrossover?: boolean;
  /** Optional microtonal pitch offset in cents (e.g. -50 for a quarter-flat). */
  detuneCents?: number;
  /** Optional score-authored violin bow direction (`down` = frog->tip, `up` = tip->frog). */
  bowDirection?: 'down' | 'up';
  /** Optional score-authored slur group identifier shared across notes in the same slur. */
  slurGroupId?: number;
  /** Optional score-authored articulation marking (e.g. staccato, spiccato, tenuto, accent, marcato, pizzicato, tremolo). */
  articulation?: string;
}

export interface PedalEvent {
  startBeat: number;
  endBeat: number;
}

export interface DynamicEvent {
  beat: number;
  marking: DynamicMarking;
}

/**
 * Key signature descriptor.
 * `sharps > 0` for sharps, `< 0` for flats, `0` for C major / A minor.
 */
export interface KeySignature {
  tonic: string;
  mode: 'major' | 'minor';
  sharps: number;
  labelZh: string;
  labelEn: string;
}

export interface TimeSignature {
  numerator: number;
  denominator: number;
}

export interface TimeSignatureChange extends TimeSignature {
  beat: number;
}

export interface TempoChange {
  beat: number;
  bpm: number;
  label?: string;
}

export interface FermataEvent {
  beat: number;
  hand?: Hand | 'both';
}

export interface SongDefinition {
  id: string;
  slug?: string;
  titleZh: string;
  titleEn: string;
  composer: string;
  category?: SongCategory;
  difficulty: DifficultyGrade;
  difficultyLabel: string;
  bpm: number;
  tempoMarking: string;
  timeSignature: TimeSignature;
  timeSignatureChanges?: TimeSignatureChange[];
  tempoChanges?: TempoChange[];
  fermatas?: FermataEvent[];
  keySignature: KeySignature;
  pickupBeats?: number;
  totalBeats: number;
  description: string;
  techniqueFocus: string[];
  accentColor: string;
  notes: NoteEvent[];
  pedalEvents: PedalEvent[];
  dynamics: DynamicEvent[];
  names?: SongNames;
  year?: string;
  eraOrStyle?: string;
  detailedIntro?: string;
  practiceTips?: string[];
}

export interface VisualizerSettings {
  mode: VisualMode;
  tempoScale: number;
  handMode: HandPracticeMode;
  showHands: boolean;
  showFingering: boolean;
  noteBadgeMode: NoteBadgeMode;
  showDynamics: boolean;
  showPedal: boolean;
  keyLabelMode: KeyLabelMode;
  metronomeEnabled: boolean;
  solfegeSystem: 'fixed' | 'movable';
  vocalSolfegeMode: VocalSolfegeMode;
  vocalSolfegeVolume: number;
  showLyricsBar: boolean;
  cameraPreset: CameraPreset;
  waterfallSpeed: number;
  volume: number;
}

export interface PlaybackSnapshot {
  isPlaying: boolean;
  currentBeat: number;
  totalBeats: number;
  currentTimeSec: number;
  totalTimeSec: number;
  currentMeasure: number;
  currentBeatInMeasure: number;
  activeNotes: NoteEvent[];
  upcomingNotes: NoteEvent[];
  pedalActive: boolean;
  currentDynamic: DynamicMarking;
  effectiveBpm: number;
}

export const DEFAULT_SETTINGS: VisualizerSettings = {
  mode: 'waterfall',
  tempoScale: 1,
  handMode: 'both',
  showHands: true,
  showFingering: true,
  noteBadgeMode: 'finger',
  showDynamics: true,
  showPedal: true,
  keyLabelMode: 'note',
  metronomeEnabled: false,
  solfegeSystem: 'fixed',
  vocalSolfegeMode: 'off',
  vocalSolfegeVolume: 0.72,
  showLyricsBar: true,
  cameraPreset: 'classic',
  waterfallSpeed: 1.0,
  volume: 0.85,
};
