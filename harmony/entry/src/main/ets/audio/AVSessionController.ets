import { avSession } from '@kit.AVSessionKit';
import { backgroundTaskManager } from '@kit.BackgroundTasksKit';
import { common, wantAgent, WantAgent } from '@kit.AbilityKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

const LOG_DOMAIN: number = 0x0002;
const LOG_TAG: string = 'PianoVisAVSession';

export interface MediaMetadataInfo {
  assetId: string;
  title: string;
  composer: string;
  durationSec: number;
  queueName?: string;
}

export interface MediaPlaybackStateInfo {
  isPlaying: boolean;
  positionSec: number;
  speed?: number;
  isFavorite?: boolean;
  loopMode?: 'list-loop' | 'single-loop' | 'shuffle';
}

export interface AVSessionCommandHandlers {
  onPlay: () => void;
  onPause: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onSeek: (positionSec: number) => void;
}

/**
 * Manages HarmonyOS system AVSession lock-screen metadata, remote playback controls,
 * and continuous AUDIO_PLAYBACK background running task.
 * Complete no-op when testMuted is true so automated tests never touch system media center.
 */
export class AVSessionController {
  private static instance: AVSessionController | null = null;
  private session: avSession.AVSession | null = null;
  private context: common.UIAbilityContext | null = null;
  private handlers: AVSessionCommandHandlers | null = null;
  private testMuted: boolean = false;
  private backgroundRunning: boolean = false;
  private activating: boolean = false;

  static getShared(): AVSessionController {
    if (AVSessionController.instance === null) {
      AVSessionController.instance = new AVSessionController();
    }
    return AVSessionController.instance;
  }

  setTestMuted(muted: boolean): void {
    this.testMuted = muted;
    if (muted) {
      this.release();
    }
  }

  isTestMuted(): boolean {
    return this.testMuted;
  }

  async initialize(
    context: common.UIAbilityContext,
    handlers: AVSessionCommandHandlers
  ): Promise<boolean> {
    this.context = context;
    this.handlers = handlers;
    if (this.testMuted) {
      return false;
    }
    if (this.session !== null || this.activating) {
      return this.session !== null;
    }

    this.activating = true;
    try {
      const created = await avSession.createAVSession(context, 'PianoVisAudio', 'audio');
      this.session = created;
      this.bindCallbacks(created);
      await created.activate();
      hilog.info(LOG_DOMAIN, LOG_TAG, 'AVSession created and activated.');
      return true;
    } catch (err) {
      const bErr = err as BusinessError;
      hilog.warn(LOG_DOMAIN, LOG_TAG, 'AVSession init failed: %{public}d %{public}s', bErr.code, bErr.message);
      this.session = null;
      return false;
    } finally {
      this.activating = false;
    }
  }

  private bindCallbacks(session: avSession.AVSession): void {
    session.on('play', () => {
      if (this.handlers !== null) {
        this.handlers.onPlay();
      }
    });
    session.on('pause', () => {
      if (this.handlers !== null) {
        this.handlers.onPause();
      }
    });
    session.on('playNext', () => {
      if (this.handlers !== null) {
        this.handlers.onNext();
      }
    });
    session.on('playPrevious', () => {
      if (this.handlers !== null) {
        this.handlers.onPrevious();
      }
    });
    session.on('seek', (timeMs: number) => {
      if (this.handlers !== null) {
        const clampedSec = Math.max(0, timeMs / 1000.0);
        this.handlers.onSeek(clampedSec);
      }
    });
  }

  async updateMetadata(info: MediaMetadataInfo): Promise<void> {
    if (this.testMuted || this.session === null) {
      return;
    }
    const metadata: avSession.AVMetadata = {
      assetId: info.assetId,
      title: info.title,
      artist: info.composer,
      album: info.queueName !== undefined && info.queueName.length > 0
        ? `PianoVis · ${info.queueName}`
        : 'PianoVis',
      duration: Math.max(0, Math.round(info.durationSec * 1000))
    };
    try {
      await this.session.setAVMetadata(metadata);
    } catch (err) {
      const bErr = err as BusinessError;
      hilog.warn(LOG_DOMAIN, LOG_TAG, 'setAVMetadata failed: %{public}d %{public}s', bErr.code, bErr.message);
    }
  }

  async updatePlaybackState(state: MediaPlaybackStateInfo): Promise<void> {
    if (this.testMuted || this.session === null) {
      return;
    }
    let loopMode: avSession.LoopMode = avSession.LoopMode.LOOP_MODE_SEQUENCE;
    if (state.loopMode === 'single-loop') {
      loopMode = avSession.LoopMode.LOOP_MODE_SINGLE;
    } else if (state.loopMode === 'shuffle') {
      loopMode = avSession.LoopMode.LOOP_MODE_SHUFFLE;
    }

    const avState: avSession.AVPlaybackState = {
      state: state.isPlaying
        ? avSession.PlaybackState.PLAYBACK_STATE_PLAY
        : avSession.PlaybackState.PLAYBACK_STATE_PAUSE,
      speed: state.speed !== undefined ? state.speed : (state.isPlaying ? 1.0 : 0.0),
      position: {
        elapsedTime: Math.max(0, Math.round(state.positionSec * 1000)),
        updateTime: Date.now()
      },
      loopMode: loopMode,
      isFavorite: state.isFavorite === true
    };
    try {
      await this.session.setAVPlaybackState(avState);
    } catch (err) {
      const bErr = err as BusinessError;
      hilog.warn(LOG_DOMAIN, LOG_TAG, 'setAVPlaybackState failed: %{public}d %{public}s', bErr.code, bErr.message);
    }

    if (state.isPlaying) {
      await this.startBackgroundPlayback();
    } else {
      await this.stopBackgroundPlayback();
    }
  }

  async startBackgroundPlayback(): Promise<void> {
    if (this.testMuted || this.backgroundRunning || this.context === null) {
      return;
    }
    const wantAgentInfo: wantAgent.WantAgentInfo = {
      wants: [
        {
          bundleName: this.context.abilityInfo.bundleName,
          abilityName: this.context.abilityInfo.name
        }
      ],
      actionType: wantAgent.OperationType.START_ABILITY,
      requestCode: 0,
      actionFlags: [wantAgent.WantAgentFlags.UPDATE_PRESENT_FLAG]
    };
    try {
      const agent: WantAgent = await wantAgent.getWantAgent(wantAgentInfo);
      await backgroundTaskManager.startBackgroundRunning(
        this.context,
        backgroundTaskManager.BackgroundMode.AUDIO_PLAYBACK,
        agent
      );
      this.backgroundRunning = true;
      hilog.info(LOG_DOMAIN, LOG_TAG, 'Background AUDIO_PLAYBACK task started.');
    } catch (err) {
      const bErr = err as BusinessError;
      hilog.warn(LOG_DOMAIN, LOG_TAG, 'startBackgroundRunning failed: %{public}d %{public}s', bErr.code, bErr.message);
    }
  }

  async stopBackgroundPlayback(): Promise<void> {
    if (!this.backgroundRunning || this.context === null) {
      return;
    }
    try {
      await backgroundTaskManager.stopBackgroundRunning(this.context);
      hilog.info(LOG_DOMAIN, LOG_TAG, 'Background AUDIO_PLAYBACK task stopped.');
    } catch (err) {
      const bErr = err as BusinessError;
      hilog.warn(LOG_DOMAIN, LOG_TAG, 'stopBackgroundRunning failed: %{public}d %{public}s', bErr.code, bErr.message);
    } finally {
      this.backgroundRunning = false;
    }
  }

  async release(): Promise<void> {
    await this.stopBackgroundPlayback();
    if (this.session !== null) {
      const toDestroy = this.session;
      this.session = null;
      try {
        toDestroy.off('play');
        toDestroy.off('pause');
        toDestroy.off('playNext');
        toDestroy.off('playPrevious');
        toDestroy.off('seek');
        await toDestroy.deactivate();
        await toDestroy.destroy();
      } catch (err) {
        const bErr = err as BusinessError;
        hilog.warn(LOG_DOMAIN, LOG_TAG, 'AVSession destroy failed: %{public}d %{public}s', bErr.code, bErr.message);
      }
    }
  }
}
