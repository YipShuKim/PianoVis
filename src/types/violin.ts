import type {
  DifficultyGrade,
  KeySignature,
  PreviewNote,
  SongCategory,
  SongDefinition,
  SongNames,
  TimeSignature,
  TimeSignatureChange,
} from './piano';

/** Open violin strings ordered lowest to highest: G3(55), D4(62), A4(69), E5(76). */
export type ViolinStringIndex = 0 | 1 | 2 | 3;
export type ViolinStringName = 'G' | 'D' | 'A' | 'E';
/** Left-hand finger: 0 = open string, 1 = index, 2 = middle, 3 = ring, 4 = pinky. */
export type ViolinFinger = 0 | 1 | 2 | 3 | 4;
export type BowDirection = 'down' | 'up';
export type BowStrokeType = 'normal' | 'slur' | 'hooked' | 'retake';
export type ViolinBowingSource = 'score' | 'repaired' | 'algorithm';
export type ViolinScoreBowingTrust = 'authoritative' | 'unverified' | 'none';
export type ViolinArticulation =
  | 'legato'
  | 'detache'
  | 'staccato'
  | 'spiccato'
  | 'pizzicato'
  | 'marcato'
  | 'tremolo';
export type ViolinCameraPreset =
  | 'third-person'
  | 'first-person'
  | 'fingerboard'
  | 'bowing';
export type ViolinVisualMode = 'stage' | 'sheet';
export type ViolinCategory = SongCategory;

export interface ViolinNotePlan {
  noteId: string;
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
  stringIndex: ViolinStringIndex;
  stringName: ViolinStringName;
  finger: ViolinFinger;
  /** Hand position along the fingerboard (1..7). */
  position: number;
  /** Semitones above the open string pitch (>= 0). */
  semitoneOffset: number;
  bowDirection: BowDirection;
  slurGroupId?: number;
  articulation: ViolinArticulation;
  /** Deterministic sequential bow-stroke ID shared across all notes in a continuous stroke/slur/chord. */
  bowStrokeId: number;
  /** Beat where this bow stroke begins. */
  bowStrokeStartBeat: number;
  /** Beat where this bow stroke ends. */
  bowStrokeEndBeat: number;
  /** Kind of bow stroke: normal alternating, continuous slur, hooked bow, or post-retake stroke. */
  bowStrokeType?: BowStrokeType;
  /** True when the bow must lift off the string and circular-retake before this stroke begins. */
  bowRetakeBefore?: boolean;
  /** Origin of bowing decisions for this note. */
  bowingSource?: ViolinBowingSource;
  /** Normalized expressive vibrato depth [0..1]. */
  vibratoDepth: number;
  isDoubleStop?: boolean;
  /** Number of simultaneous notes in this chord onset (1 = single, 2 = double stop, 3/4 = chord). */
  chordSize?: number;
  /** Subtle low-to-high roll delay (ms) for 3/4-note violin chords across the curved bridge. */
  chordRollOffsetMs?: number;
}

export interface ViolinSongCatalogEntry {
  id: string;
  slug: string;
  instrument: 'violin';
  titleZh: string;
  titleEn: string;
  composer: string;
  category: ViolinCategory;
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
  previewNotes: PreviewNote[];
  scoreUrl?: string;
  maxPolyphony?: number;
  chordCount?: number;
  sourceRepo?: string;
  bowingSource?: ViolinScoreBowingTrust;
  popularityScore?: number;
  names?: SongNames;
  year?: string;
  eraOrStyle?: string;
  detailedIntro: string;
  detailedIntroEn?: string;
  practiceTips: string[];
  practiceTipsEn?: string[];
}

export interface ViolinSongDefinition extends SongDefinition {
  instrument: 'violin';
  violinCategory: ViolinCategory;
  detailedIntroEn?: string;
  practiceTipsEn?: string[];
  sourceRepo?: string;
  bowingSource?: ViolinScoreBowingTrust;
  violinPlans?: ViolinNotePlan[];
}

export interface ViolinVisualizerSettings {
  mode: ViolinVisualMode;
  tempoScale: number;
  showBow: boolean;
  showHands: boolean;
  showFingerMarkers: boolean;
  showNoteHighway: boolean;
  showStringLabels: boolean;
  showPositionGuide: boolean;
  showBowingMarks: boolean;
  showDynamics: boolean;
  metronomeEnabled: boolean;
  solfegeSystem: 'fixed' | 'movable';
  cameraPreset: ViolinCameraPreset;
  highwaySpeed: number;
  volume: number;
  reverbMix: number;
}

export const DEFAULT_VIOLIN_SETTINGS: ViolinVisualizerSettings = {
  mode: 'stage',
  tempoScale: 1,
  showBow: true,
  showHands: true,
  showFingerMarkers: true,
  showNoteHighway: true,
  showStringLabels: true,
  showPositionGuide: true,
  showBowingMarks: true,
  showDynamics: true,
  metronomeEnabled: false,
  solfegeSystem: 'fixed',
  cameraPreset: 'third-person',
  highwaySpeed: 1.0,
  volume: 0.85,
  reverbMix: 0.30,
};

export interface ManualViolinNote {
  midi: number;
  stringIndex: ViolinStringIndex;
}

export interface ViolinSceneCallbacks {
  onUserNoteOn?: (midi: number, stringIndex: ViolinStringIndex, velocity: number) => void;
  onUserNoteOff?: (midi: number) => void;
  onCameraAdjusted?: (adjusted: boolean) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}
