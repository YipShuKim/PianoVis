import { resourceManager } from '@kit.LocalizationKit';
import {
  AudioNativeBridge,
  AudioOfflineRenderResult,
  AudioTimelinePayload,
  getAudioNativeBridge
} from './AudioNativeBridge';

export type AudioEngineModePref = 'auto' | 'salamander' | 'synth';
export type AudioVocalMode = 'off' | 'fixed' | 'movable';
export type AudioHandMode = 'both' | 'right' | 'left';

export interface PedalStateInput {
  sustain: boolean;
  sostenuto: boolean;
  unaCorda: boolean;
}

/**
 * Strict ArkTS controller wrapping the native C++ OHAudio 64-voice piano engine.
 * Safe no-op fallback when test-muted or executing outside a native runtime.
 */
export class PianoAudioController {
  private static instance: PianoAudioController | null = null;
  private bridge: AudioNativeBridge | null = null;
  private initialized: boolean = false;
  private samplesRequested: boolean = false;
  private testMuted: boolean = false;
  private sampleRate: number = 48000;

  static getShared(): PianoAudioController {
    if (PianoAudioController.instance === null) {
      PianoAudioController.instance = new PianoAudioController();
    }
    return PianoAudioController.instance;
  }

  constructor() {
    try {
      this.bridge = getAudioNativeBridge();
    } catch (_err) {
      this.bridge = null;
    }
  }

  setTestMuted(muted: boolean): void {
    this.testMuted = muted;
    if (this.bridge !== null) {
      this.bridge.audioSetTestMuted(muted);
    }
  }

  isTestMuted(): boolean {
    return this.testMuted;
  }

  isAvailable(): boolean {
    return this.bridge !== null;
  }

  init(sampleRate: number = 48000): boolean {
    this.sampleRate = sampleRate > 8000 ? sampleRate : 48000;
    if (this.bridge === null) {
      return false;
    }
    this.bridge.audioSetTestMuted(this.testMuted);
    const ok = this.bridge.audioInit(this.sampleRate);
    this.initialized = true;
    return ok;
  }

  loadSamplesFromRawfile(resMgr: resourceManager.ResourceManager): boolean {
    if (this.bridge === null || this.samplesRequested) {
      return this.samplesRequested;
    }
    this.samplesRequested = true;
    return this.bridge.audioLoadSamplesFromRawfile(resMgr);
  }

  scheduleScore(
    timeline: AudioTimelinePayload,
    startBeat: number = 0,
    autoPlay: boolean = true,
    tempoScale: number = 1.0
  ): boolean {
    if (this.bridge === null) {
      return false;
    }
    if (!this.initialized) {
      this.init(this.sampleRate);
    }
    return this.bridge.audioScheduleScore(timeline, startBeat, autoPlay, tempoScale);
  }

  updatePedals(pedals: PedalStateInput): void {
    if (this.bridge !== null) {
      this.bridge.audioUpdatePedals(pedals.sustain, pedals.sostenuto, pedals.unaCorda);
    }
  }

  setPedals(sustain: boolean, sostenuto: boolean, unaCorda: boolean): void {
    if (this.bridge !== null) {
      this.bridge.audioUpdatePedals(sustain, sostenuto, unaCorda);
    }
  }

  triggerNote(midi: number, velocity: number = 0.72, durationSec: number = 0, detuneCents: number = 0): void {
    if (this.bridge !== null) {
      this.bridge.audioTriggerNote(midi, velocity, durationSec, detuneCents);
    }
  }

  releaseNote(midi: number): void {
    if (this.bridge !== null) {
      this.bridge.audioReleaseNote(midi);
    }
  }

  stop(smoothFade: boolean = true): void {
    if (this.bridge !== null) {
      this.bridge.audioStop(smoothFade);
    }
  }

  pause(): void {
    if (this.bridge !== null) {
      this.bridge.audioPause();
    }
  }

  resume(): void {
    if (this.bridge !== null) {
      this.bridge.audioResume();
    }
  }

  seek(beatOrSec: number, isSeconds: boolean = false): void {
    if (this.bridge !== null) {
      this.bridge.audioSeek(beatOrSec, isSeconds);
    }
  }

  setVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    if (this.bridge !== null) {
      this.bridge.audioSetVolume(clamped);
    }
  }

  setEngineMode(mode: AudioEngineModePref): void {
    if (this.bridge !== null) {
      this.bridge.audioSetEngineMode(mode);
    }
  }

  setMetronome(enabled: boolean, volume: number = 0.78): void {
    if (this.bridge !== null) {
      this.bridge.audioSetMetronome(enabled, Math.max(0, Math.min(1, volume)));
    }
  }

  setVocalSolfege(mode: AudioVocalMode, volume: number = 0.85): void {
    if (this.bridge !== null) {
      const code = mode === 'fixed' ? 1 : (mode === 'movable' ? 2 : 0);
      this.bridge.audioSetVocalSolfege(code, Math.max(0, Math.min(1, volume)));
    }
  }

  setPlaybackConfig(
    tempoScale: number,
    handMode: AudioHandMode,
    showPedal: boolean,
    metronomeEnabled: boolean,
    vocalMode: AudioVocalMode
  ): void {
    if (this.bridge !== null) {
      const handCode = handMode === 'right' ? 1 : (handMode === 'left' ? 2 : 0);
      const vocalCode = vocalMode === 'fixed' ? 1 : (vocalMode === 'movable' ? 2 : 0);
      this.bridge.audioSetPlaybackConfig(tempoScale, handCode, showPedal, metronomeEnabled, vocalCode);
    }
  }

  setPracticeLoop(startBeat: number, endBeat: number, enabled: boolean): void {
    if (this.bridge !== null) {
      this.bridge.audioSetPracticeLoop(startBeat, endBeat, enabled);
    }
  }

  getCurrentTime(): number {
    if (this.bridge === null) {
      return 0;
    }
    return this.bridge.audioGetCurrentTime();
  }

  getCurrentBeat(): number {
    if (this.bridge === null) {
      return 0;
    }
    return this.bridge.audioGetCurrentBeat();
  }

  getLoadedSampleCount(): number {
    if (this.bridge === null) {
      return 0;
    }
    return this.bridge.audioGetLoadedSampleCount();
  }

  getEngineMode(): string {
    if (this.bridge === null) {
      return 'synth';
    }
    return this.bridge.audioGetEngineMode();
  }

  renderOfflineForTest(durationSec: number, sampleRate: number = 48000): AudioOfflineRenderResult {
    if (this.bridge === null) {
      return {
        sampleRate: sampleRate,
        channels: 2,
        frames: 0,
        peak: 0,
        rms: 0
      };
    }
    return this.bridge.audioRenderOfflineForTest(durationSec, sampleRate);
  }
}
