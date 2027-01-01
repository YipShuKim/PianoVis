export interface NativeModuleInfo {
  moduleName: string;
  apiVersion: number;
  modules: string[];
}

export interface NativeAudioNoteEvent {
  startBeat: number;
  durationBeats: number;
  midi: number;
  hand: number;
  velocity: number;
  detuneCents?: number;
}

export interface NativeAudioPedalEvent {
  beat: number;
  active: boolean;
}

export interface NativeAudioLeadEvent {
  startBeat: number;
  durationBeats: number;
  midi: number;
  hand: number;
  fixedSyllable: number;
  movableSyllable: number;
  velocity: number;
}

export interface NativeAudioMetronomeEvent {
  beat: number;
  isAccent: boolean;
}

export interface NativeAudioTimeline {
  baseBpm: number;
  totalBeats: number;
  notes: NativeAudioNoteEvent[];
  pedals?: NativeAudioPedalEvent[];
  leads?: NativeAudioLeadEvent[];
  metronomes?: NativeAudioMetronomeEvent[];
}

export interface NativeAudioOfflineRenderResult {
  sampleRate: number;
  channels: number;
  frames: number;
  peak: number;
  rms: number;
  buffer?: Float32Array;
}

export type NativeStage3DCameraPreset = 'classic' | 'performer' | 'cinematic';

export interface NativeStage3DNote {
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
  hand: 'left' | 'right';
  finger: number;
  isActive: boolean;
  isShifted?: boolean;
}

export interface NativeStage3DHandPose {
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

export interface NativeStage3DSnapshot {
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
  notes: NativeStage3DNote[];
  manualActiveNotes: number[];
  leftHand?: NativeStage3DHandPose;
  rightHand?: NativeStage3DHandPose;
}

export interface NativeStage3DSettings {
  mode: 'waterfall' | 'sheet';
  cameraPreset: 'classic' | 'performer' | 'cinematic';
  handMode: 'both' | 'left' | 'right';
  showHands: boolean;
  showPedal: boolean;
  showDynamics: boolean;
  keyLabelMode: 'none' | 'note' | 'solfege';
  noteBadgeMode: 'finger' | 'solfege' | 'note' | 'jianpu' | 'none';
  solfegeSystem: 'fixed' | 'movable';
  waterfallSpeed: number;
}

export interface NativeStage3DEvent {
  type: 'keyDown' | 'keyUp' | 'cameraAdjusted' | 'fps';
  midi?: number;
  velocity?: number;
  adjusted?: boolean;
  fps?: number;
}

export const getNativeInfo: () => NativeModuleInfo;

// zlib raw-deflate bridge
export const inflateRaw: (data: ArrayBuffer) => ArrayBuffer;
export const deflateRaw: (data: ArrayBuffer) => ArrayBuffer;

// OHAudio engine bridge
export const audioInit: (sampleRate?: number) => boolean;
export const audioLoadSamplesFromRawfile: (resMgr: Object) => boolean;
export const audioScheduleScore: (
  timeline: NativeAudioTimeline,
  startBeat?: number,
  autoPlay?: boolean,
  tempoScale?: number
) => boolean;
export const audioUpdatePedals: (sustain: boolean, sostenuto: boolean, unaCorda: boolean) => void;
export const audioTriggerNote: (midi: number, velocity?: number, durationSec?: number, detuneCents?: number) => void;
export const audioReleaseNote: (midi: number) => void;
export const audioStop: (smoothFade?: boolean) => void;
export const audioPause: () => void;
export const audioResume: () => void;
export const audioSeek: (beatOrSec: number, isSeconds?: boolean) => void;
export const audioSetVolume: (volume: number) => void;
export const audioSetEngineMode: (mode: string) => void;
export const audioSetTestMuted: (muted: boolean) => void;
export const audioGetCurrentTime: () => number;
export const audioGetCurrentBeat: () => number;
export const audioGetLoadedSampleCount: () => number;
export const audioGetEngineMode: () => string;
export const audioSetMetronome: (enabled: boolean, volume?: number) => void;
export const audioSetVocalSolfege: (mode: string | number, volume?: number) => void;
export const audioSetPlaybackConfig: (
  tempoScale: number,
  handMode: number,
  showPedal: boolean,
  metronomeEnabled: boolean,
  vocalMode: number
) => void;
export const audioSetPracticeLoop: (startBeat: number, endBeat: number, enabled: boolean) => void;
export const audioRenderOfflineForTest: (durationSec: number, sampleRate?: number) => NativeAudioOfflineRenderResult;

// Stage3D XComponent GLES3 bridge
export const stage3dInitResources: (resMgr: Object) => boolean;
export const stage3dUpdateSnapshot: (snapshot: NativeStage3DSnapshot) => void;
export const stage3dSetCameraPreset: (preset: NativeStage3DCameraPreset) => void;
export const stage3dResetCamera: () => void;
export const stage3dSetTheme: (isDark: boolean) => void;
export const stage3dSetRenderActive: (active: boolean) => void;
export const stage3dSetSettings: (settings: NativeStage3DSettings) => void;
export const stage3dSetCallback: (cb?: (event: NativeStage3DEvent) => void) => void;
export const stage3dSetAtlasPixels: (kind: string, width: number, height: number, pixels: ArrayBuffer) => boolean;
export const stage3dSetViewportSize: (width: number, height: number) => void;
