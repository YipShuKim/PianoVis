import { AdaptiveLayoutMetrics } from '../app/AdaptiveLayoutMetrics';
import { AppLanguage, AppLanguageStore } from '../app/AppLanguage';
import { PianoTheme, resolvePianoTheme, SELECTION_GRADIENT_END, SELECTION_GRADIENT_START } from '../app/Theme';
import { PedalLyreView } from './PedalLyreView';
import {
  UiCameraPreset,
  UiHandMode,
  UiNoteBadgeMode,
  UiPlayOrderMode,
  UiPlaybackState,
  UiPlaylistState,
  UiVisualizerSettings,
  formatDurationSec,
  makeSingleArgMap,
  makeThreeArgMap
} from './UiContracts';
import { UiIcon, UiIconName } from './UiIcons';

@Component
struct WaveformScrubberCanvas {
  @Prop @Watch('onStateChanged') isDarkMode: boolean = true;
  @Prop @Watch('onStateChanged') progressRatio: number = 0;
  @Prop @Watch('onStateChanged') showPedal: boolean = true;
  @Prop @Watch('onStateChanged') loopState: string = 'off';
  @Prop @Watch('onStateChanged') loopStartRatio: number = 0;
  @Prop @Watch('onStateChanged') loopEndRatio: number = 0;
  @Prop @Watch('onStateChanged') waveformHeight: number = 24;
  @Prop @Watch('onStateChanged') barCountKey: number = 0;
  @Prop @Watch('onStateChanged') waveformBars: number[] = [];
  @Prop @Watch('onStateChanged') waveformPedal: number[] = [];

  private settings: RenderingContextSettings = new RenderingContextSettings(true);
  private ctx: CanvasRenderingContext2D = new CanvasRenderingContext2D(this.settings);
  private canvasW: number = 240;
  private canvasH: number = 24;

  private onStateChanged(): void {
    this.redraw();
  }

  private redraw(): void {
    const w = this.canvasW;
    const h = this.canvasH;
    if (w <= 4 || h <= 4) {
      return;
    }
    const c = this.ctx;
    c.clearRect(0, 0, w, h);

    // Track background
    const bg = c.createLinearGradient(0, 0, 0, h);
    if (this.isDarkMode) {
      bg.addColorStop(0.0, '#E606080E');
      bg.addColorStop(1.0, '#F00D111B');
    } else {
      bg.addColorStop(0.0, '#E6E6DFD0');
      bg.addColorStop(1.0, '#F5EFE9DC');
    }
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);

    // Optional sustain pedal strip along bottom edge
    if (this.showPedal && this.waveformPedal.length > 0) {
      const segW = w / this.waveformPedal.length;
      c.fillStyle = this.isDarkMode ? '#DEF59E0B' : '#D5805813';
      for (let i = 0; i < this.waveformPedal.length; i++) {
        if (this.waveformPedal[i] > 0.25) {
          c.fillRect(i * segW, h - 2.5, segW, 2.5);
        }
      }
    }

    // [2] Preserve the final beat even when there are more bins than pixels.
    const bars = this.waveformBars;
    const playX = Math.max(0, Math.min(w, this.progressRatio * w));
    if (bars.length > 0) {
      const step = w / bars.length;
      const barW = Math.min(step, Math.max(1, step * 0.56));
      const midY = h * 0.5;
      for (let i = 0; i < bars.length; i++) {
        const amp = Math.max(0.12, Math.min(1.0, bars[i]));
        const bh = amp * (h - 6);
        const x = i * step;
        const played = x + barW * 0.5 <= playX;
        c.fillStyle = played
          ? (this.isDarkMode ? '#F5C85B' : '#805813')
          : (this.isDarkMode ? '#AD94A3B8' : '#CE45566C');
        c.fillRect(x, midY - bh * 0.5, barW, bh);
      }
    } else {
      // Minimalist hairline progress track fallback when waveform profile is absent
      c.fillStyle = this.isDarkMode ? '#70798A' : '#817A74';
      c.fillRect(0, h * 0.5 - 1.5, w, 3);
      c.fillStyle = this.isDarkMode ? '#F5C85B' : '#805813';
      c.fillRect(0, h * 0.5 - 1.5, playX, 3);
    }

    // A-B loop range highlight
    if (this.loopState === 'start') {
      const ax = Math.max(0, Math.min(w - 2, this.loopStartRatio * w));
      c.fillStyle = this.isDarkMode ? '#7DD3FC' : '#005682';
      c.fillRect(ax, 0, 2, h);
    } else if (this.loopState === 'active') {
      const ax = Math.max(0, Math.min(w - 2, this.loopStartRatio * w));
      const bx = Math.max(ax + 2, Math.min(w, this.loopEndRatio * w));
      c.fillStyle = '#3338BDF8';
      c.fillRect(ax, 0, bx - ax, h);
      c.fillStyle = this.isDarkMode ? '#7DD3FC' : '#005682';
      c.fillRect(ax, 0, 1.5, h);
      c.fillRect(bx - 1.5, 0, 1.5, h);
    }

    // Playhead needle with gold-rimmed white center bead matching iOS
    const needleX = Math.max(0, Math.min(w - 2, playX - 1));
    const needleGrad = c.createLinearGradient(0, 0, 0, h);
    needleGrad.addColorStop(0.0, '#FEF08A');
    needleGrad.addColorStop(0.5, '#F59E0B');
    needleGrad.addColorStop(1.0, '#D97706');
    c.fillStyle = needleGrad;
    c.fillRect(needleX, 0, 2, h);

    const beadX = Math.max(6, Math.min(w - 6, playX));
    c.beginPath();
    c.arc(beadX, h * 0.5, 5, 0, Math.PI * 2);
    c.fillStyle = '#FFFBEB';
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = '#D97706';
    c.stroke();
  }

  build() {
    Canvas(this.ctx)
      .width('100%')
      .height(this.waveformHeight)
      .onReady(() => {
        this.redraw();
      })
      .onAreaChange((_oldVal, newVal) => {
        this.canvasW = Number(newVal.width);
        this.canvasH = Number(newVal.height);
        this.redraw();
      })
  }
}

@Component
export struct ControlBarView {
  @Prop isDarkMode: boolean = true;
  @Prop language: AppLanguage = AppLanguage.SimplifiedChinese;
  @Prop baseBpm: number = 120;
  @Prop isFavorite: boolean = false;
  @Prop metrics: AdaptiveLayoutMetrics = new AdaptiveLayoutMetrics(390, 844);
  languageStore: AppLanguageStore = new AppLanguageStore();
  @Prop playback: UiPlaybackState = {
    isPlaying: false,
    isLoading: false,
    currentBeat: 0,
    totalBeats: 16,
    currentTimeSec: 0,
    totalTimeSec: 0,
    measureNumber: 1,
    beatInMeasure: 1,
    beatsPerMeasure: 4,
    isPickup: false,
    dynamicLabel: '',
    activeVelocity: 0,
    pedalActive: false,
    manualPedal: false,
    practiceLoopState: 'off',
    loopStartBeat: 0,
    loopEndBeat: 0,
    hasHandShifts: false,
    cameraAdjusted: false,
    fps: 60,
    showFpsBadge: true,
    audioEngineReady: true,
    samplesLoaded: 30,
    samplesTotal: 30,
    waveformBars: [],
    waveformPedal: [],
    leadMelodyNotes: []
  };
  @Prop settings: UiVisualizerSettings = {
    mode: 'waterfall',
    handMode: 'both',
    noteBadgeMode: 'finger',
    keyLabelMode: 'note',
    cameraPreset: 'classic',
    solfegeSystem: 'fixed',
    vocalMode: 'off',
    showHands: true,
    showPedal: true,
    showDynamics: true,
    showLyricsBar: true,
    metronomeEnabled: false,
    fallSpeed: 1.0,
    tempoScale: 1.0,
    masterVolume: 0.85,
    vocalVolume: 0.72,
    frameRateMode: 'native',
    activePreset: 'practice',
    canResetDefaults: false
  };
  @Prop playlist: UiPlaylistState = {
    sourceLabel: '',
    mode: 'list-loop',
    currentIndex: -1,
    totalCount: 0,
    nextTrackTitle: '',
    prevTrackTitle: '',
    canStep: false,
    entries: []
  };

  onTogglePlay: () => void = () => {};
  onRestart: () => void = () => {};
  onSeekBeat: (beat: number) => void = () => {};
  onToggleLoop: () => void = () => {};
  onToggleFavorite: () => void = () => {};
  onPrevTrack: () => void = () => {};
  onNextTrack: () => void = () => {};
  onCyclePlayOrderMode: () => void = () => {};
  onOpenPlaylist: () => void = () => {};
  onManualPedalChange: (active: boolean) => void = () => {};
  onChangeTempoScale: (scale: number) => void = () => {};
  onChangeMasterVolume: (vol: number) => void = () => {};
  onChangeHandMode: (mode: UiHandMode) => void = () => {};
  onChangeNoteBadgeMode: (mode: UiNoteBadgeMode) => void = () => {};
  onChangeMetronome: (enabled: boolean) => void = () => {};
  onChangeVocalMode: () => void = () => {};
  onChangeCameraPreset: (preset: UiCameraPreset) => void = () => {};
  onResetCamera: () => void = () => {};

  @State private isScrubbing: boolean = false;
  @State private scrubRatio: number = 0;
  @State private scrubTrackWidth: number = 240;
  @State private lastNonZeroVolume: number = 0.85;

  private useSingleRowLayout(): boolean {
    return this.metrics.isWideSingleRowConsole && this.metrics.consoleWidth >= 1140;
  }

  private theme(): PianoTheme {
    return resolvePianoTheme(this.isDarkMode);
  }

  private safeTotalBeats(): number {
    return Math.max(1.0, this.playback.totalBeats);
  }

  private activeRatio(): number {
    if (this.isScrubbing) {
      return Math.max(0, Math.min(1, this.scrubRatio));
    }
    return Math.max(0, Math.min(1, this.playback.currentBeat / this.safeTotalBeats()));
  }

  private activeTimeSec(): number {
    if (this.playback.totalTimeSec > 0) {
      return this.activeRatio() * this.playback.totalTimeSec;
    }
    return this.playback.currentTimeSec;
  }

  private effectiveBpm(): number {
    return Math.max(1, Math.round(this.baseBpm * this.settings.tempoScale));
  }

  private playOrderIcon(): UiIconName {
    switch (this.playlist.mode) {
      case 'single-loop':
        return 'repeatOne';
      case 'shuffle':
        return 'shuffle';
      default:
        return 'repeat';
    }
  }

  private isCompactDensity(): boolean {
    return this.metrics.compactConsole;
  }

  private controlHeight(): number {
    return this.isCompactDensity() ? 24 : 28;
  }

  private playButtonSize(): number {
    return this.isCompactDensity() ? 28 : 38;
  }

  private transportIconBtnSize(): number {
    return this.isCompactDensity() ? 23 : 32;
  }

  private toggleMute(): void {
    if (this.settings.masterVolume > 0.01) {
      this.lastNonZeroVolume = this.settings.masterVolume;
      this.onChangeMasterVolume(0);
    } else {
      this.onChangeMasterVolume(Math.max(0.2, this.lastNonZeroVolume));
    }
  }

  private handAccent(mode: UiHandMode): string {
    if (mode === 'right') {
      return this.theme().rightHandBright;
    }
    if (mode === 'left') {
      return this.theme().leftHandBright;
    }
    return this.theme().goldBright;
  }

  private handBg(mode: UiHandMode): string {
    if (mode === 'right') {
      return this.theme().rightHandSoft;
    }
    if (mode === 'left') {
      return this.theme().leftHandSoft;
    }
    return this.theme().goldSoft;
  }

  private noteBadgeLabel(mode: UiNoteBadgeMode): string {
    switch (mode) {
      case 'finger':
        return this.languageStore.text(this.language, 'ui.controlBar.badgeFinger');
      case 'solfege':
        return this.languageStore.text(this.language, 'ui.controlBar.badgeSolfege');
      case 'note':
        return this.languageStore.text(this.language, 'ui.controlBar.badgeNote');
      case 'jianpu':
        return this.languageStore.text(this.language, 'ui.controlBar.badgeJianpu');
      case 'none':
        return this.languageStore.text(this.language, 'ui.controlBar.badgeOff');
    }
  }

  private cameraLabel(preset: UiCameraPreset): string {
    switch (preset) {
      case 'classic':
        return this.languageStore.text(this.language, 'ui.controlBar.cameraClassic');
      case 'performer':
        return this.languageStore.text(this.language, 'ui.controlBar.cameraPerformer');
      case 'cinematic':
        return this.languageStore.text(this.language, 'ui.controlBar.cameraCinematic');
    }
  }

  private handLabel(mode: UiHandMode): string {
    switch (mode) {
      case 'left':
        return this.languageStore.text(this.language, 'native.controlBar.hand.left');
      case 'both':
        return this.languageStore.text(this.language, 'native.controlBar.hand.both');
      case 'right':
        return this.languageStore.text(this.language, 'native.controlBar.hand.right');
    }
  }

  // [2] The final point may exist only in changedTouches.
  private handleScrubTouch(event: TouchEvent): void {
    if (event.type === TouchType.Cancel || event.type === TouchType.Up) {
      this.isScrubbing = false;
    }
    const point = event.changedTouches[0] ?? event.touches[0];
    if (event.type === TouchType.Cancel || point === undefined) return;
    const localX = point.x;
    const ratio = Math.max(0, Math.min(1, localX / Math.max(1, this.scrubTrackWidth)));
    const targetBeat = ratio * this.safeTotalBeats();
    if (event.type === TouchType.Down || event.type === TouchType.Move) {
      this.isScrubbing = true;
      this.scrubRatio = ratio;
      this.onSeekBeat(targetBeat);
    } else if (event.type === TouchType.Up) {
      this.onSeekBeat(targetBeat);
    }
  }

  @Builder
  private transportGroup() {
    Row({ space: this.isCompactDensity() ? 3.5 : 5 }) {
      // Previous track
      Button({ type: ButtonType.Normal }) {
        UiIcon({
          iconName: 'prev',
          iconSize: this.transportIconBtnSize() * 0.48,
          iconColor: this.playlist.canStep ? this.theme().textPrimary : this.theme().textMuted
        })
      }
      .width(this.transportIconBtnSize())
      .height(this.transportIconBtnSize())
      .padding(0)
      .backgroundColor(this.theme().surfaceHover)
      .border({ width: 0.8, color: this.theme().borderHairline, radius: 999 })
      .enabled(this.playlist.canStep)
      .opacity(this.playlist.canStep ? 1.0 : 0.45)
      .id('controlBar.prev')
      .accessibilityText(this.languageStore.text(this.language, 'ui.controlBar.prevTrack'))
      .onClick(() => this.onPrevTrack())

      // Play / Pause
      Button({ type: ButtonType.Normal }) {
        UiIcon({
          iconName: this.playback.isPlaying ? 'pause' : 'play',
          iconSize: this.playButtonSize() * 0.46,
          iconColor: '#0B0D14'
        })
      }
      .width(this.playButtonSize())
      .height(this.playButtonSize())
      .padding(0)
      .linearGradient({
        direction: GradientDirection.Bottom,
        colors: [['#FBE08C', 0.0], [SELECTION_GRADIENT_START, 0.5], [SELECTION_GRADIENT_END, 1.0]]
      })
      .border({ width: 1, color: '#6BFFF0BE', radius: 999 })
      .shadow({ radius: 8, color: '#5CD4AF5A', offsetX: 0, offsetY: 2 })
      .id('controlBar.playPause')
      .accessibilityText(
        this.languageStore.text(
          this.language,
          this.playback.isPlaying ? 'ui.controlBar.pause' : 'ui.controlBar.play'
        )
      )
      .onClick(() => this.onTogglePlay())

      // Next track
      Button({ type: ButtonType.Normal }) {
        UiIcon({
          iconName: 'next',
          iconSize: this.transportIconBtnSize() * 0.48,
          iconColor: this.playlist.canStep ? this.theme().textPrimary : this.theme().textMuted
        })
      }
      .width(this.transportIconBtnSize())
      .height(this.transportIconBtnSize())
      .padding(0)
      .backgroundColor(this.theme().surfaceHover)
      .border({ width: 0.8, color: this.theme().borderHairline, radius: 999 })
      .enabled(this.playlist.canStep)
      .opacity(this.playlist.canStep ? 1.0 : 0.45)
      .id('controlBar.next')
      .accessibilityText(this.languageStore.text(this.language, 'ui.controlBar.nextTrack'))
      .onClick(() => this.onNextTrack())

      // Restart
      Button({ type: ButtonType.Normal }) {
        UiIcon({
          iconName: 'restart',
          iconSize: this.transportIconBtnSize() * 0.48,
          iconColor: this.theme().textSecondary
        })
      }
      .width(this.transportIconBtnSize())
      .height(this.transportIconBtnSize())
      .padding(0)
      .backgroundColor(this.theme().surfaceHover)
      .border({ width: 0.8, color: this.theme().borderHairline, radius: 999 })
      .id('controlBar.restart')
      .accessibilityText(this.languageStore.text(this.language, 'ui.controlBar.restart'))
      .onClick(() => this.onRestart())
    }
    .alignItems(VerticalAlign.Center)
  }

  @Builder
  private favoriteButton() {
    Button({ type: ButtonType.Normal }) {
      UiIcon({
        iconName: this.isFavorite ? 'heartFill' : 'heart',
        iconSize: this.isCompactDensity() ? 12 : 13.5,
        iconColor: this.isFavorite ? this.theme().rose : this.theme().textSecondary
      })
    }
    .width(this.controlHeight())
    .height(this.controlHeight())
    .padding(0)
    .backgroundColor(this.isFavorite ? '#29FB7185' : this.theme().surfaceHover)
    .border({
      width: 0.8,
      color: this.isFavorite ? '#73FB7185' : this.theme().borderHairline,
      radius: 7
    })
    .id('controlBar.favorite')
    .accessibilityText(
      this.languageStore.text(
        this.language,
        this.isFavorite ? 'ui.home.removeFavorite' : 'ui.home.addFavorite'
      )
    )
    .onClick(() => this.onToggleFavorite())
  }

  @Builder
  private practiceLoopPill() {
    Button({ type: ButtonType.Normal }) {
      Row({ space: 2.5 }) {
        UiIcon({
          iconName: 'repeat',
          iconSize: 10.5,
          iconColor: this.playback.practiceLoopState === 'off' ? this.theme().textSecondary : this.theme().goldBright
        })
        Text(this.playback.practiceLoopState === 'start' ? 'A…' : 'A–B')
          .fontSize(9.5)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.playback.practiceLoopState === 'off' ? this.theme().textSecondary : this.theme().goldBright)
          .maxLines(1)
      }
    }
    .height(this.metrics.waveformHeight)
    .padding({ left: 7, right: 7 })
    .backgroundColor(this.playback.practiceLoopState === 'off' ? this.theme().surfaceHover : this.theme().goldSoft)
    .border({
      width: 0.8,
      color: this.playback.practiceLoopState === 'off' ? this.theme().borderHairline : this.theme().borderGold,
      radius: 999
    })
    .id('controlBar.practiceLoop')
    .accessibilityText(this.languageStore.text(this.language, this.playback.practiceLoopState === 'off'
      ? 'ui.violin.loopSetA' : (this.playback.practiceLoopState === 'start' ? 'ui.violin.loopSetB' : 'ui.violin.loopClear')))
    .onClick(() => this.onToggleLoop())
  }

  @Builder
  private playlistGroup() {
    Row({ space: 3.5 }) {
      Button({ type: ButtonType.Normal }) {
        UiIcon({
          iconName: this.playOrderIcon(),
          iconSize: 12,
          iconColor: this.playlist.mode === 'list-loop' ? this.theme().textSecondary : this.theme().goldBright
        })
      }
      .width(this.controlHeight())
      .height(this.controlHeight())
      .padding(0)
      .backgroundColor(this.playlist.mode === 'list-loop' ? this.theme().surfaceHover : this.theme().goldSoft)
      .border({
        width: 0.8,
        color: this.playlist.mode === 'list-loop' ? this.theme().borderHairline : this.theme().borderGold,
        radius: 7
      })
      .id('controlBar.playOrderMode')
      .accessibilityText(this.languageStore.text(this.language, this.playlist.mode === 'shuffle'
        ? 'ui.controlBar.playModeShuffle' : (this.playlist.mode === 'single-loop'
          ? 'ui.controlBar.playModeSingleLoop' : 'ui.controlBar.playModeListLoop')))
      .onClick(() => this.onCyclePlayOrderMode())

      Button({ type: ButtonType.Normal }) {
        Row({ space: 3 }) {
          UiIcon({ iconName: 'list', iconSize: 11.5, iconColor: this.theme().textPrimary })
          if (this.playlist.totalCount > 0 && this.metrics.showPlaylistCount) {
            Text(`${Math.max(1, this.playlist.currentIndex + 1)}/${this.playlist.totalCount}`)
              .fontSize(9.5)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.theme().textPrimary)
              .maxLines(1)
          }
        }
      }
      .height(this.controlHeight())
      .padding({ left: 6.5, right: 6.5 })
      .backgroundColor(this.theme().surfaceHover)
      .border({ width: 0.8, color: this.theme().borderHairline, radius: 7 })
      .id('controlBar.playlistBtn')
      .accessibilityText(this.languageStore.text(this.language, 'ui.controlBar.playlistToggle'))
      .onClick(() => this.onOpenPlaylist())
    }
    .alignItems(VerticalAlign.Center)
  }

  @Builder
  private increaseTempoButton() {
    Button({ type: ButtonType.Normal }) {
      UiIcon({ iconName: 'plus', iconSize: this.isCompactDensity() ? 9 : 10.5, iconColor: this.theme().textSecondary, strokeWidth: 2.4 })
    }
    .width(this.metrics.tempoSliderWidth === 0 ? 17 : (this.isCompactDensity() ? 19 : 22))
    .height(this.metrics.tempoSliderWidth === 0 ? 17 : (this.isCompactDensity() ? 19 : 22))
    .padding(0)
    .backgroundColor(this.theme().surfaceHover)
    .borderRadius(999)
    .id('controlBar.tempoUp')
    .accessibilityText(this.languageStore.text(this.language, 'ui.controlBar.speedUp'))
    .onClick(() => {
      const next = Math.min(1.5, Math.round((this.settings.tempoScale + 0.05) * 20) / 20);
      this.onChangeTempoScale(next);
    })
  }

  @Builder
  private tempoGroup() {
    Row({ space: this.metrics.tempoSliderWidth === 0 ? 2 : (this.isCompactDensity() ? 3.5 : 5) }) {
      // Decrease tempo button [-]
      Button({ type: ButtonType.Normal }) {
        UiIcon({ iconName: 'minus', iconSize: this.isCompactDensity() ? 9 : 10.5, iconColor: this.theme().textSecondary, strokeWidth: 2.4 })
      }
      .width(this.metrics.tempoSliderWidth === 0 ? 17 : (this.isCompactDensity() ? 19 : 22))
      .height(this.metrics.tempoSliderWidth === 0 ? 17 : (this.isCompactDensity() ? 19 : 22))
      .padding(0)
      .backgroundColor(this.theme().surfaceHover)
      .borderRadius(999)
      .id('controlBar.tempoDown')
      .accessibilityText(this.languageStore.text(this.language, 'ui.controlBar.speedDown'))
      .onClick(() => {
        const next = Math.max(0.25, Math.round((this.settings.tempoScale - 0.05) * 20) / 20);
        this.onChangeTempoScale(next);
      })

      if (this.metrics.tempoSliderWidth > 0) {
        Slider({
          value: Math.max(0.25, Math.min(1.5, this.settings.tempoScale)),
          min: 0.25,
          max: 1.5,
          step: 0.05,
          style: SliderStyle.OutSet
        })
          .width(this.metrics.tempoSliderWidth)
          .height(20)
          .trackThickness(3)
          .blockSize({ width: 12, height: 12 })
          .blockColor('#FFFBEB')
          .blockBorderColor('#D97706')
          .blockBorderWidth(2)
          .selectedColor(this.theme().gold)
          .trackColor(this.theme().isDark ? '#70798A' : '#817A74')
          .id('controlBar.tempoSlider')
          .accessibilityText(this.languageStore.text(this.language, 'ui.controlBar.speedSlider'))
          .onChange((value: number) => {
            const snapped = Math.round(value * 20) / 20;
            this.onChangeTempoScale(Math.max(0.25, Math.min(1.5, snapped)));
          })
        this.increaseTempoButton()
      }

      // Stacked 1.00x / 60 BPM reset trigger
      Button({ type: ButtonType.Normal }) {
        Column({ space: 0 }) {
          Text(`${this.settings.tempoScale.toFixed(2)}×`)
            .fontSize(this.isCompactDensity() ? 9 : 10)
            .fontWeight(FontWeight.Bold)
            .fontColor(Math.abs(this.settings.tempoScale - 1.0) < 0.01 ? this.theme().textPrimary : this.theme().goldBright)
            .maxLines(1)
          if (this.metrics.tempoSliderWidth > 0) {
            Text(`${this.effectiveBpm()} BPM`)
              .fontSize(this.isCompactDensity() ? 7.5 : 8.5)
              .fontWeight(FontWeight.Medium)
              .fontColor(this.theme().textSecondary)
              .maxLines(1)
          }
        }
        .alignItems(HorizontalAlign.Center)
      }
      .height(this.controlHeight())
      .padding({ left: 4, right: 4 })
      .backgroundColor(Color.Transparent)
      .constraintSize({ minWidth: this.metrics.tempoSliderWidth === 0 ? 30 : (this.isCompactDensity() ? 40 : 48) })
      .id('controlBar.tempoReset')
      .accessibilityText(this.languageStore.text(this.language, 'ui.controlBar.originalSpeedTitle'))
      .onClick(() => this.onChangeTempoScale(1.0))
      if (this.metrics.tempoSliderWidth === 0) {
        this.increaseTempoButton()
      }
    }
    .height(this.controlHeight() + 4)
    .padding({ left: this.isCompactDensity() ? 4 : 6, right: this.isCompactDensity() ? 4 : 6 })
    .backgroundColor(Math.abs(this.settings.tempoScale - 1.0) < 0.01 ? (this.theme().isDark ? '#8C1E2330' : '#8CECE6D8') : this.theme().goldSoft)
    .border({
      width: 0.8,
      color: Math.abs(this.settings.tempoScale - 1.0) < 0.01 ? this.theme().borderHairline : this.theme().borderGold,
      radius: 8.5
    })
    .alignItems(VerticalAlign.Center)
  }

  @Builder
  private volumeGroup() {
    Row({ space: this.isCompactDensity() ? 3 : 4 }) {
      Button({ type: ButtonType.Normal }) {
        UiIcon({
          iconName: this.settings.masterVolume <= 0.01 ? 'volumeMute' : 'volume',
          iconSize: 12.5,
          iconColor: this.settings.masterVolume <= 0.01 ? this.theme().rose : this.theme().textSecondary
        })
      }
      .width(this.isCompactDensity() ? 22 : 26)
      .height(this.isCompactDensity() ? 22 : 26)
      .padding(0)
      .backgroundColor(this.theme().surfaceHover)
      .borderRadius(7)
      .id('controlBar.muteBtn')
      .accessibilityText(this.languageStore.text(this.language,
        this.settings.masterVolume <= 0.01 ? 'ui.controlBar.unmute' : 'ui.controlBar.mute'))
      .onClick(() => this.toggleMute())

      Slider({
        value: Math.max(0, Math.min(1, this.settings.masterVolume)),
        min: 0,
        max: 1,
        step: 0.02,
        style: SliderStyle.OutSet
      })
        .width(this.metrics.volumeSliderWidth)
        .height(20)
        .trackThickness(3)
        .blockSize({ width: 12, height: 12 })
        .blockColor('#FFFBEB')
        .blockBorderColor('#D97706')
        .blockBorderWidth(2)
        .selectedColor(this.theme().gold)
        .trackColor(this.theme().isDark ? '#70798A' : '#817A74')
        .id('controlBar.volumeSlider')
        .accessibilityText(this.languageStore.text(this.language, 'ui.controlBar.volumeAria'))
        .onChange((value: number) => {
          const clamped = Math.max(0, Math.min(1, value));
          if (clamped > 0.02) {
            this.lastNonZeroVolume = clamped;
          }
          this.onChangeMasterVolume(clamped);
        })
    }
    .height(this.controlHeight() + 4)
    .padding({ left: this.isCompactDensity() ? 4 : 5, right: this.isCompactDensity() ? 4 : 5 })
    .backgroundColor(this.theme().isDark ? '#731E2330' : '#73ECE6D8')
    .border({ width: 0.8, color: this.theme().borderHairline, radius: 9 })
    .alignItems(VerticalAlign.Center)
  }

  @Builder
  private handModeGroup() {
    Row({ space: 1.5 }) {
      ForEach(['left', 'both', 'right'] as UiHandMode[], (mode: UiHandMode) => {
        Button({ type: ButtonType.Normal }) {
          Text(this.handLabel(mode))
            .fontSize(this.isCompactDensity() ? 10 : 10.5)
            .fontWeight(this.settings.handMode === mode ? FontWeight.Bold : FontWeight.Medium)
            .fontColor(this.settings.handMode === mode ? this.handAccent(mode) : this.theme().textSecondary)
            .maxLines(1)
        }
        .height(this.controlHeight() - 6)
        .padding({ left: this.isCompactDensity() ? 4.5 : 8, right: this.isCompactDensity() ? 4.5 : 8 })
        .backgroundColor(this.settings.handMode === mode ? this.handBg(mode) : Color.Transparent)
        .border({
          width: this.settings.handMode === mode ? 0.8 : 0,
          color: this.handAccent(mode),
          radius: 6
        })
        .id(`controlBar.hand.${mode}`)
        .onClick(() => this.onChangeHandMode(mode))
      }, (mode: UiHandMode) => mode)
    }
    .padding(2)
    .height(this.controlHeight())
    .backgroundColor(this.theme().isDark ? '#5C000000' : '#0D000000')
    .border({ width: 0.8, color: this.theme().borderHairline, radius: 8 })
  }

  @Builder
  private noteBadgeGroup() {
    Row({ space: 1.5 }) {
      ForEach(['finger', 'solfege', 'note', 'jianpu', 'none'] as UiNoteBadgeMode[], (mode: UiNoteBadgeMode) => {
        Button({ type: ButtonType.Normal }) {
          Text(this.noteBadgeLabel(mode))
            .fontSize(this.isCompactDensity() ? 10 : 10.5)
            .fontWeight(this.settings.noteBadgeMode === mode ? FontWeight.Bold : FontWeight.Medium)
            .fontColor(this.settings.noteBadgeMode === mode ? '#0A0C12' : this.theme().textSecondary)
            .maxLines(1)
        }
        .height(this.controlHeight() - 6)
        .padding({ left: this.isCompactDensity() ? 4 : 7, right: this.isCompactDensity() ? 4 : 7 })
        .backgroundColor(this.settings.noteBadgeMode === mode ? SELECTION_GRADIENT_START : Color.Transparent)
        .borderRadius(6)
        .id(`controlBar.badge.${mode}`)
        .onClick(() => this.onChangeNoteBadgeMode(mode))
      }, (mode: UiNoteBadgeMode) => mode)
    }
    .padding(2)
    .height(this.controlHeight())
    .backgroundColor(this.theme().isDark ? '#5C000000' : '#0D000000')
    .border({ width: 0.8, color: this.theme().borderHairline, radius: 8 })
  }

  @Builder
  private metronomeAndVocalGroup() {
    Row({ space: 4 }) {
      Button({ type: ButtonType.Normal }) {
        UiIcon({
          iconName: 'metronome',
          iconSize: 12.5,
          iconColor: this.settings.metronomeEnabled ? this.theme().goldBright : this.theme().textSecondary
        })
      }
      .width(this.controlHeight())
      .height(this.controlHeight())
      .padding(0)
      .backgroundColor(this.settings.metronomeEnabled ? this.theme().goldSoft : this.theme().surfaceHover)
      .border({
        width: 0.8,
        color: this.settings.metronomeEnabled ? this.theme().borderGold : this.theme().borderHairline,
        radius: 7
      })
      .id('controlBar.metronome')
      .accessibilityText(this.languageStore.text(this.language, 'ui.controlBar.metronomeAria'))
      .onClick(() => this.onChangeMetronome(!this.settings.metronomeEnabled))

      Button({ type: ButtonType.Normal }) {
        Row({ space: 2.5 }) {
          UiIcon({
            iconName: 'vocal',
            iconSize: 11.5,
            iconColor: this.settings.vocalMode === 'off' ? this.theme().textSecondary : this.theme().goldBright
          })
          if (!this.isCompactDensity() || this.settings.vocalMode !== 'off') {
            Text(
              this.settings.vocalMode === 'movable'
                ? this.languageStore.text(this.language, 'ui.settingsDrawer.movableDoOption')
                : this.languageStore.text(this.language, 'native.controlBar.vocal')
            )
              .fontSize(9.5)
              .fontWeight(FontWeight.Medium)
              .fontColor(this.settings.vocalMode === 'off' ? this.theme().textSecondary : this.theme().goldBright)
              .maxLines(1)
          }
        }
      }
      .height(this.controlHeight())
      .padding({ left: 6, right: 6 })
      .backgroundColor(this.settings.vocalMode === 'off' ? this.theme().surfaceHover : this.theme().goldSoft)
      .border({
        width: 0.8,
        color: this.settings.vocalMode === 'off' ? this.theme().borderHairline : this.theme().borderGold,
        radius: 7
      })
      .id('controlBar.vocal')
      .accessibilityText(this.languageStore.text(this.language, 'ui.controlBar.vocalSolfege'))
      .onClick(() => this.onChangeVocalMode())
    }
    .alignItems(VerticalAlign.Center)
  }

  @Builder
  private cameraGroup() {
    Row({ space: 1.5 }) {
      Button({ type: ButtonType.Normal }) {
        UiIcon({
          iconName: 'video',
          iconSize: this.isCompactDensity() ? 10 : 11.5,
          iconColor: this.theme().textMuted,
          strokeWidth: 1.9
        })
      }
      .width(this.isCompactDensity() ? 19 : 23)
      .height(this.controlHeight() - 6)
      .padding(0)
      .backgroundColor(Color.Transparent)
      .id('controlBar.camera.reset')
      .accessibilityText(this.languageStore.text(this.language, 'ui.settingsDrawer.cameraResetBtn'))
      .onClick(() => this.onResetCamera())

      ForEach(['classic', 'performer', 'cinematic'] as UiCameraPreset[], (preset: UiCameraPreset) => {
        Button({ type: ButtonType.Normal }) {
          Text(this.cameraLabel(preset))
            .fontSize(this.isCompactDensity() ? 10 : 10.5)
            .fontWeight(this.settings.cameraPreset === preset ? FontWeight.Bold : FontWeight.Medium)
            .fontColor(this.settings.cameraPreset === preset ? '#0A0C12' : this.theme().textSecondary)
            .maxLines(1)
        }
        .height(this.controlHeight() - 6)
        .padding({ left: this.isCompactDensity() ? 4.5 : 7.5, right: this.isCompactDensity() ? 4.5 : 7.5 })
        .backgroundColor(this.settings.cameraPreset === preset ? SELECTION_GRADIENT_START : Color.Transparent)
        .borderRadius(6)
        .id(`controlBar.camera.${preset}`)
        .onClick(() => this.onChangeCameraPreset(preset))
      }, (preset: UiCameraPreset) => preset)
    }
    .padding(2)
    .height(this.controlHeight())
    .backgroundColor(this.theme().isDark ? '#5C000000' : '#0D000000')
    .border({ width: 0.8, color: this.theme().borderHairline, radius: 8 })
  }

  @Builder
  private playbackRowContent() {
    Row({ space: this.isCompactDensity() ? 5 : 10 }) {
      this.transportGroup()
      this.favoriteButton()
      this.playlistGroup()
      this.tempoGroup()
      this.volumeGroup()
    }
    .alignItems(VerticalAlign.Center)
    .padding({ left: 2, right: 2 })
  }

  @Builder
  private practiceRowContent() {
    Row({ space: this.isCompactDensity() ? 5 : 10 }) {
      this.handModeGroup()
      this.noteBadgeGroup()
      this.metronomeAndVocalGroup()
      this.cameraGroup()
      if (this.settings.showPedal) {
        PedalLyreView({
          isDarkMode: this.isDarkMode,
          language: this.language,
          pedalActive: this.playback.pedalActive,
          manualPedal: this.playback.manualPedal,
          compact: this.isCompactDensity() || !this.metrics.isWideSingleRowConsole,
          languageStore: this.languageStore,
          onManualPedalChange: (active: boolean) => this.onManualPedalChange(active)
        })
      }
    }
    .alignItems(VerticalAlign.Center)
    .padding({ left: 2, right: 2 })
  }

  @Builder
  private waveformRow() {
    Row({ space: 8 }) {
      // Current time pill
      Text(formatDurationSec(this.activeTimeSec()))
        .fontSize(this.metrics.isCompactHeight ? 9.5 : 10.5)
        .fontWeight(FontWeight.Bold)
        .fontColor(this.theme().goldBright)
        .maxLines(1)
        .constraintSize({ minWidth: 38 })
        .textAlign(TextAlign.Center)
        .height(this.metrics.isCompactHeight ? 20 : 22)
        .padding({ left: 6, right: 6 })
        .backgroundColor(this.theme().goldSoft)
        .border({ width: 0.8, color: this.theme().borderGold, radius: 999 })

      // Interactive waveform scrubber
      Stack({ alignContent: Alignment.Top }) {
        WaveformScrubberCanvas({
          isDarkMode: this.isDarkMode,
          progressRatio: this.activeRatio(),
          showPedal: this.settings.showPedal,
          loopState: this.playback.practiceLoopState,
          loopStartRatio: Math.max(0, Math.min(1, this.playback.loopStartBeat / this.safeTotalBeats())),
          loopEndRatio: Math.max(0, Math.min(1, this.playback.loopEndBeat / this.safeTotalBeats())),
          waveformHeight: this.metrics.waveformHeight,
          barCountKey: this.playback.waveformBars.length,
          waveformBars: this.playback.waveformBars,
          waveformPedal: this.playback.waveformPedal
        })
          .border({
            width: 1,
            color: this.isScrubbing ? this.theme().borderGold : this.theme().borderHairline,
            radius: 8
          })
          .clip(true)

        if (this.isScrubbing) {
          Text(
            `${this.playback.isPickup
              ? this.languageStore.text(this.language, 'native.pickupBeat',
                makeThreeArgMap('p0', `${this.playback.beatInMeasure}`, 'p1', `${Math.ceil(this.playback.beatsPerMeasure)}`, 'p2', ''))
              : this.languageStore.text(this.language, 'ui.visualizer.measureOnly',
                makeSingleArgMap('measure', `${this.playback.measureNumber}`))} · ${formatDurationSec(this.activeTimeSec())}`
          )
            .fontSize(10)
            .fontWeight(FontWeight.Bold)
            .fontColor('#FDE68A')
            .maxLines(1)
            .minFontSize(8)
            .maxFontSize(10)
            .padding({ left: 5, right: 5, top: 2, bottom: 2 })
            .backgroundColor('#F50C1018')
            .border({ width: 1, color: '#85D4AF5A', radius: 999 })
            .hitTestBehavior(HitTestMode.None)
        }
      }
      .layoutWeight(1)
      .height(this.metrics.waveformHeight)
      .onAreaChange((_oldVal, newVal) => {
        this.scrubTrackWidth = Math.max(1, Number(newVal.width));
      })
      .id('controlBar.waveform')
      .accessibilityText(this.languageStore.text(this.language, 'ui.controlBar.progressAria'))
      .onTouch((event: TouchEvent) => this.handleScrubTouch(event))

      // Total duration pill
      Text(formatDurationSec(this.playback.totalTimeSec))
        .fontSize(this.metrics.isCompactHeight ? 9.5 : 10.5)
        .fontWeight(FontWeight.Medium)
        .fontColor(this.theme().textMuted)
        .maxLines(1)
        .constraintSize({ minWidth: 38 })
        .textAlign(TextAlign.Center)
        .height(this.metrics.isCompactHeight ? 20 : 22)
        .padding({ left: 6, right: 6 })
        .backgroundColor(this.theme().surfaceHover)
        .border({ width: 0.8, color: this.theme().borderHairline, radius: 999 })

      // A-B Loop pill at right end of waveform row matching iOS
      this.practiceLoopPill()
    }
    .width('100%')
    .alignItems(VerticalAlign.Center)
  }

  build() {
    Column({ space: this.metrics.isCompactHeight ? 4 : 6 }) {
      if (this.useSingleRowLayout()) {
        // Wide tablet / tri-fold single centered console row
        Scroll() {
          Row({ space: 8 }) {
            this.playbackRowContent()
            Row()
              .width(1)
              .height(20)
              .backgroundColor(this.theme().borderHairline)
            this.practiceRowContent()
          }
          .alignItems(VerticalAlign.Center)
          .justifyContent(FlexAlign.Center)
        }
        .scrollable(ScrollDirection.Horizontal)
        .scrollBar(BarState.Off)
        .width('100%')
        .align(Alignment.Center)
      } else {
        // [2] Center each fitting row. Long translations remain scrollable to both ends.
        Column({ space: this.metrics.isCompactHeight ? 2 : 6 }) {
          Scroll() {
            this.playbackRowContent()
          }
          .scrollable(ScrollDirection.Horizontal)
          .scrollBar(BarState.Off)
          .width('100%')
          .align(Alignment.Center)

          Scroll() {
            this.practiceRowContent()
          }
          .scrollable(ScrollDirection.Horizontal)
          .scrollBar(BarState.Off)
          .width('100%')
          .align(Alignment.Center)
        }
        .width('100%')
        .alignItems(HorizontalAlign.Center)
      }

      this.waveformRow()
    }
    .width('100%')
    .padding({
      left: this.metrics.safeAreaInsets.left + this.metrics.controlBarLeadingPadding,
      right: this.metrics.safeAreaInsets.right + this.metrics.controlBarTrailingPadding,
      top: this.metrics.controlBarTopPadding,
      bottom: this.metrics.controlBarBottomPadding
    })
    .linearGradient({
      direction: GradientDirection.Bottom,
      colors: this.theme().isDark
        ? [['#FF10141E', 0.0], ['#FF090C12', 1.0]]
        : [['#FFFAF6EE', 0.0], ['#FFEFE8DA', 1.0]]
    })
    .border({
      width: { top: 1 },
      color: this.theme().isDark ? '#47D4AF5A' : '#57D4AF5A'
    })
    .id('controlBar')
  }
}
