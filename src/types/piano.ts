export type Hand = 'left' | 'right';
export type FingerNumber = 1 | 2 | 3 | 4 | 5;
export type DynamicMarking = 'pp' | 'p' | 'mp' | 'mf' | 'f' | 'ff';
export type VisualMode = 'waterfall' | 'sheet';
export type HandPracticeMode = 'both' | 'right' | 'left';
export type CameraPreset = 'classic' | 'performer' | 'cinematic';
export type KeyLabelMode = 'none' | 'note' | 'solfege';
export type AudioEngineMode = 'synth' | 'loading' | 'salamander';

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

export interface SongDefinition {
  id: string;
  titleZh: string;
  titleEn: string;
  composer: string;
  difficulty: 1 | 2 | 3;
  difficultyLabel: string;
  bpm: number;
  tempoMarking: string;
  timeSignature: TimeSignature;
  keySignature: KeySignature;
  pickupBeats?: number;
  totalBeats: number;
  description: string;
  techniqueFocus: string[];
  accentColor: string;
  notes: NoteEvent[];
  pedalEvents: PedalEvent[];
  dynamics: DynamicEvent[];
}

export interface VisualizerSettings {
  mode: VisualMode;
  tempoScale: number;
  handMode: HandPracticeMode;
  showHands: boolean;
  showFingering: boolean;
  showDynamics: boolean;
  showPedal: boolean;
  keyLabelMode: KeyLabelMode;
  metronomeEnabled: boolean;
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
  showDynamics: true,
  showPedal: true,
  keyLabelMode: 'note',
  metronomeEnabled: false,
  cameraPreset: 'classic',
  waterfallSpeed: 1.0,
  volume: 0.85,
};
