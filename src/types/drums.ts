import type {
  DifficultyGrade,
  KeySignature,
  NoteEvent,
  PedalEvent,
  PreviewNote,
  SongCategory,
  SongDefinition,
  SongNames,
  TimeSignature,
  TimeSignatureChange,
} from './piano';

/**
 * Standard General MIDI percussion drum kit piece identifiers used across
 * the audio engine, sticking planner, 3D stage, and drum sheet renderer.
 */
export type DrumPieceId =
  | 'kick'
  | 'snare'
  | 'rimshot'
  | 'hihat-closed'
  | 'hihat-open'
  | 'hihat-pedal'
  | 'tom-high'
  | 'tom-mid'
  | 'tom-floor'
  | 'crash-left'
  | 'crash-right'
  | 'ride'
  | 'ride-bell';

/** Performer limb responsible for a drum stroke or pedal motion. */
export type DrumLimb = 'RH' | 'LH' | 'RF' | 'LF';

/** Articulation / playing technique annotation for a drum event. */
export type DrumArticulation =
  | 'normal'
  | 'accent'
  | 'ghost'
  | 'flam'
  | 'rimshot'
  | 'cross-stick'
  | 'bell'
  | 'open'
  | 'choke'
  | 'roll';

/** 3D camera viewpoint preset for the acoustic drum kit stage. */
export type DrumCameraPreset =
  | 'third-person'
  | 'first-person'
  | 'overhead'
  | 'pedals'
  | 'side-profile';

/** Primary visual workspace mode for the drums player. */
export type DrumVisualMode = 'stage' | 'sheet';

/** Song category shared with the multi-instrument home catalog. */
export type DrumCategory = SongCategory;

/** Stick/beater contact zone on a drum head or cymbal. */
export type DrumStickZone = 'center' | 'edge' | 'bell' | 'rim';

/** Fully planned performance event produced by `planDrumPerformance`. */
export interface DrumNotePlan {
  noteId: string;
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
  piece: DrumPieceId;
  limb: DrumLimb;
  articulation: DrumArticulation;
  /** Hi-hat clutch openness in `[0..1]` (`0` = tightly closed, `1` = wide open). */
  hihatOpenness: number;
  stickZone: DrumStickZone;
  isGhost?: boolean;
  isAccent?: boolean;
}

/** Lightweight catalog record for the drums home page (zero inline preview notes). */
export interface DrumSongCatalogEntry {
  id: string;
  slug: string;
  instrument: 'drums';
  titleZh: string;
  titleEn: string;
  composer: string;
  category: DrumCategory;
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
  /** Always empty `[]` in catalog modules; covers load from binary preview pack. */
  previewNotes: PreviewNote[];
  scoreUrl?: string;
  backingPianoSongId?: string;
  backingPianoScoreUrl?: string;
  hasBackingTrack?: boolean;
  grooveStyle?: string;
  kitPieces?: DrumPieceId[];
  sourceRepo?: string;
  sourceFile?: string;
  popularityScore?: number;
  names?: SongNames;
  year?: string;
  eraOrStyle?: string;
  detailedIntro: string;
  detailedIntroEn?: string;
  practiceTips: string[];
  practiceTipsEn?: string[];
}

/** Full loaded drum score definition passed to playback, 3D stage, and sheet music views. */
export interface DrumSongDefinition extends SongDefinition {
  instrument: 'drums';
  drumCategory: DrumCategory;
  backingPianoSongId?: string;
  backingPianoScoreUrl?: string;
  backingNotes?: NoteEvent[];
  backingPedalEvents?: PedalEvent[];
  hasBackingTrack?: boolean;
  grooveStyle?: string;
  sourceRepo?: string;
  sourceFile?: string;
  detailedIntroEn?: string;
  practiceTipsEn?: string[];
  drumPlans?: DrumNotePlan[];
}

/** Persisted user preferences for the drums visualizer page. */
export interface DrumVisualizerSettings {
  mode: DrumVisualMode;
  tempoScale: number;
  showHands: boolean;
  showFeet: boolean;
  showSticks: boolean;
  showNoteHighway: boolean;
  showPieceLabels: boolean;
  showSticking: boolean;
  showDynamics: boolean;
  backingEnabled: boolean;
  backingVolume: number;
  metronomeEnabled: boolean;
  cameraPreset: DrumCameraPreset;
  highwaySpeed: number;
  volume: number;
  reverbMix: number;
}

export const DEFAULT_DRUM_SETTINGS: DrumVisualizerSettings = {
  mode: 'stage',
  tempoScale: 1,
  showHands: true,
  showFeet: true,
  showSticks: true,
  showNoteHighway: true,
  showPieceLabels: true,
  showSticking: true,
  showDynamics: true,
  backingEnabled: true,
  backingVolume: 0.55,
  metronomeEnabled: false,
  cameraPreset: 'third-person',
  highwaySpeed: 1.0,
  volume: 0.85,
  reverbMix: 0.24,
};

/** Interactive user-triggered hit forwarded to the 3D stage and audio feedback layer. */
export interface ManualDrumHit {
  midi: number;
  piece: DrumPieceId;
  limb: DrumLimb;
  velocity: number;
  triggeredAtMs: number;
}

/** Callbacks emitted by the 3D drum stage component. */
export interface DrumSceneCallbacks {
  onUserDrumHit?: (midi: number, piece: DrumPieceId, velocity: number) => void;
  onCameraAdjusted?: (adjusted: boolean) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}
