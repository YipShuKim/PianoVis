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

/** Open guitar strings ordered lowest to highest: E2(40), A2(45), D3(50), G3(55), B3(59), E4(64). */
export type GuitarStringIndex = 0 | 1 | 2 | 3 | 4 | 5;
export type GuitarStringName = 'E6' | 'A5' | 'D4' | 'G3' | 'B2' | 'e1';
/** Standard guitar string numbering: 6 (lowest E2) through 1 (highest E4). */
export type GuitarStringNumber = 6 | 5 | 4 | 3 | 2 | 1;
/** Left-hand finger: 0 = open string, 1 = index, 2 = middle, 3 = ring, 4 = pinky. */
export type GuitarFinger = 0 | 1 | 2 | 3 | 4;
/** Right-hand plucking/strumming assignment. */
export type RightHandFinger = 'p' | 'i' | 'm' | 'a' | 'strum-down' | 'strum-up';
export type GuitarTechnique =
  | 'free-stroke'
  | 'rest-stroke'
  | 'strum'
  | 'arpeggio'
  | 'tremolo'
  | 'barre'
  | 'harmonic'
  | 'hammer-on'
  | 'pull-off'
  | 'slide';
export type GuitarCameraPreset =
  | 'third-person'
  | 'first-person'
  | 'fretboard'
  | 'picking';
export type GuitarVisualMode = 'stage' | 'sheet';
export type GuitarSheetMode = 'both' | 'tab' | 'staff';
export type GuitarCategory = SongCategory;

export interface GuitarNotePlan {
  noteId: string;
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
  stringIndex: GuitarStringIndex;
  stringName: GuitarStringName;
  /** Standard guitar string number: 6 (low E6) .. 1 (high e1). */
  stringNumber: GuitarStringNumber;
  /** Fret index along the neck (0 = open, 1..19 standard; up to 24 on e1 for MIDI 84..88). */
  fret: number;
  /** Left-hand finger (0 = open, 1 = index, 2 = middle, 3 = ring, 4 = pinky). */
  finger: GuitarFinger;
  rightHandFinger: RightHandFinger;
  /** Left-hand position along the fretboard (1..15). */
  position: number;
  /** Barred fret index (1..15) when this note is fretted by a barre. */
  barreFret?: number;
  technique: GuitarTechnique;
  /** Number of simultaneous notes in this chord onset (1 = single, 2..6 = chord). */
  chordSize?: number;
  /** Hardware-clock roll delay (ms) within a strummed or rolled chord onset. */
  chordRollOffsetMs?: number;
  strumDirection?: 'down' | 'up';
  /** Normalized expressive vibrato depth [0..1]. */
  vibratoDepth?: number;
}

export interface GuitarSongCatalogEntry {
  id: string;
  slug: string;
  instrument: 'guitar';
  titleZh: string;
  titleEn: string;
  composer: string;
  category: GuitarCategory;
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
  popularityScore?: number;
  names?: SongNames;
  year?: string;
  eraOrStyle?: string;
  detailedIntro: string;
  detailedIntroEn?: string;
  practiceTips: string[];
  practiceTipsEn?: string[];
}

export interface GuitarSongDefinition extends SongDefinition {
  instrument: 'guitar';
  guitarCategory: GuitarCategory;
  detailedIntroEn?: string;
  practiceTipsEn?: string[];
  guitarPlans?: GuitarNotePlan[];
}

export interface GuitarVisualizerSettings {
  mode: GuitarVisualMode;
  sheetMode: GuitarSheetMode;
  tempoScale: number;
  showHands: boolean;
  showPluckIndicator: boolean;
  showFingerMarkers: boolean;
  showNoteHighway: boolean;
  showStringLabels: boolean;
  showFretGuide: boolean;
  showRightHandMarks: boolean;
  showDynamics: boolean;
  metronomeEnabled: boolean;
  solfegeSystem: 'fixed' | 'movable';
  cameraPreset: GuitarCameraPreset;
  highwaySpeed: number;
  volume: number;
  reverbMix: number;
}

export const DEFAULT_GUITAR_SETTINGS: GuitarVisualizerSettings = {
  mode: 'stage',
  sheetMode: 'both',
  tempoScale: 1,
  showHands: true,
  showPluckIndicator: true,
  showFingerMarkers: true,
  showNoteHighway: true,
  showStringLabels: true,
  showFretGuide: true,
  showRightHandMarks: true,
  showDynamics: true,
  metronomeEnabled: false,
  solfegeSystem: 'fixed',
  cameraPreset: 'third-person',
  highwaySpeed: 1.0,
  volume: 0.85,
  reverbMix: 0.26,
};

export interface ManualGuitarNote {
  midi: number;
  stringIndex: GuitarStringIndex;
  fret?: number;
}

export interface GuitarSceneCallbacks {
  onUserNoteOn?: (
    midi: number,
    stringIndex: GuitarStringIndex,
    velocity: number,
    fret?: number,
  ) => void;
  onUserNoteOff?: (midi: number, stringIndex?: GuitarStringIndex) => void;
  onCameraAdjusted?: (adjusted: boolean) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}
