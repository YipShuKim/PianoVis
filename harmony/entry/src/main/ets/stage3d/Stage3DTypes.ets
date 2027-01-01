export type Stage3DCameraPreset = 'classic' | 'performer' | 'cinematic';
export type Stage3DVisualMode = 'waterfall' | 'sheet';
export type Stage3DHandMode = 'both' | 'left' | 'right';
export type Stage3DKeyLabelMode = 'none' | 'note' | 'solfege';
export type Stage3DNoteBadgeMode = 'finger' | 'solfege' | 'note' | 'jianpu' | 'none';
export type Stage3DSolfegeSystem = 'fixed' | 'movable';

export interface Stage3DNoteInput {
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
  hand: 'left' | 'right';
  finger: number;
  isActive: boolean;
  isShifted?: boolean;
}

export interface Stage3DHandPoseInput {
  present: boolean;
  wristX: number;
  wristY: number;
  wristZ: number;
  spread: number;
  blackShift: number;
  pedalRelaxed: boolean;
  fingerMidis: number[];
  fingerPress: number[];
}

export interface Stage3DSnapshot {
  songId: string;
  currentBeat: number;
  isPlaying: boolean;
  pedalActive: boolean;
  songCenterX: number;
  songSpanWidth: number;
  beatsPerMeasure: number;
  beatStep: number;
  pickupBeats: number;
  totalBeats: number;
  keySharps: number;
  movableRootPc: number;
  notes: Stage3DNoteInput[];
  manualActiveNotes: number[];
  leftHand?: Stage3DHandPoseInput;
  rightHand?: Stage3DHandPoseInput;
}

export interface Stage3DSettings {
  mode: Stage3DVisualMode;
  cameraPreset: Stage3DCameraPreset;
  handMode: Stage3DHandMode;
  showHands: boolean;
  showPedal: boolean;
  showDynamics: boolean;
  keyLabelMode: Stage3DKeyLabelMode;
  noteBadgeMode: Stage3DNoteBadgeMode;
  solfegeSystem: Stage3DSolfegeSystem;
  waterfallSpeed: number;
}

export interface Stage3DEvent {
  type: 'keyDown' | 'keyUp' | 'cameraAdjusted' | 'fps';
  midi?: number;
  velocity?: number;
  adjusted?: boolean;
  fps?: number;
}

export const DEFAULT_STAGE3D_SETTINGS: Stage3DSettings = {
  mode: 'waterfall',
  cameraPreset: 'classic',
  handMode: 'both',
  showHands: true,
  showPedal: true,
  showDynamics: true,
  keyLabelMode: 'note',
  noteBadgeMode: 'finger',
  solfegeSystem: 'fixed',
  waterfallSpeed: 1.0
};

export function createEmptyStage3DSnapshot(): Stage3DSnapshot {
  return {
    songId: '',
    currentBeat: 0,
    isPlaying: false,
    pedalActive: false,
    songCenterX: -0.3,
    songSpanWidth: 7.2,
    beatsPerMeasure: 4,
    beatStep: 1,
    pickupBeats: 0,
    totalBeats: 64,
    keySharps: 0,
    movableRootPc: 0,
    notes: [],
    manualActiveNotes: []
  };
}
