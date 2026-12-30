import * as nativeModule from 'libpianovis_native.so';

export interface AudioNoteEventPayload {
  startBeat: number;
  durationBeats: number;
  midi: number;
  hand: number;
  velocity: number;
  detuneCents?: number;
}

export interface AudioPedalEventPayload {
  beat: number;
  active: boolean;
}

export interface AudioLeadEventPayload {
  startBeat: number;
  durationBeats: number;
  midi: number;
  hand: number;
  fixedSyllable: number;
  movableSyllable: number;
  velocity: number;
}

export interface AudioMetronomeEventPayload {
  beat: number;
  isAccent: boolean;
}

export interface AudioTimelinePayload {
  baseBpm: number;
  totalBeats: number;
  notes: AudioNoteEventPayload[];
  pedals?: AudioPedalEventPayload[];
  leads?: AudioLeadEventPayload[];
  metronomes?: AudioMetronomeEventPayload[];
}

export interface AudioOfflineRenderResult {
  sampleRate: number;
  channels: number;
  frames: number;
  peak: number;
  rms: number;
  buffer?: Float32Array;
}

export interface AudioNativeBridge {
  audioInit(sampleRate?: number): boolean;
  audioLoadSamplesFromRawfile(resMgr: Object): boolean;
  audioScheduleScore(
    timeline: AudioTimelinePayload,
    startBeat?: number,
    autoPlay?: boolean,
    tempoScale?: number
  ): boolean;
  audioUpdatePedals(sustain: boolean, sostenuto: boolean, unaCorda: boolean): void;
  audioTriggerNote(midi: number, velocity?: number, durationSec?: number, detuneCents?: number): void;
  audioReleaseNote(midi: number): void;
  audioStop(smoothFade?: boolean): void;
  audioPause(): void;
  audioResume(): void;
  audioSeek(beatOrSec: number, isSeconds?: boolean): void;
  audioSetVolume(volume: number): void;
  audioSetEngineMode(mode: string): void;
  audioSetTestMuted(muted: boolean): void;
  audioGetCurrentTime(): number;
  audioGetCurrentBeat(): number;
  audioGetLoadedSampleCount(): number;
  audioGetEngineMode(): string;
  audioSetMetronome(enabled: boolean, volume?: number): void;
  audioSetVocalSolfege(mode: string | number, volume?: number): void;
  audioSetPlaybackConfig(
    tempoScale: number,
    handMode: number,
    showPedal: boolean,
    metronomeEnabled: boolean,
    vocalMode: number
  ): void;
  audioSetPracticeLoop(startBeat: number, endBeat: number, enabled: boolean): void;
  audioRenderOfflineForTest(durationSec: number, sampleRate?: number): AudioOfflineRenderResult;
}

export function getAudioNativeBridge(): AudioNativeBridge | null {
  const candidate = nativeModule as unknown as Partial<AudioNativeBridge>;
  if (typeof candidate.audioInit !== 'function') {
    return null;
  }
  return candidate as AudioNativeBridge;
}
