import { window } from '@kit.ArkUI';
import { deviceInfo } from '@kit.BasicServicesKit';
import { AdaptiveLayoutMetrics } from '../app/AdaptiveLayoutMetrics';
import { AppLanguage, AppLanguageStore } from '../app/AppLanguage';
import { PianoTheme, resolvePianoTheme, SELECTION_GRADIENT_START } from '../app/Theme';
import { ControlBarView } from './ControlBarView';
import { LanguageMenu } from './LanguageMenu';
import { SolfegeRibbonView } from './SolfegeRibbonView';
import {
  UiCameraPreset,
  UiHandMode,
  UiNoteBadgeMode,
  UiPlaybackState,
  UiPlaylistState,
  UiSolfegeSystem,
  UiSongItem,
  UiViewMode,
  UiVisualizerSettings,
  makeThreeArgMap
} from './UiContracts';
import { UiIcon } from './UiIcons';

@Component
struct MetaPillView {
  @Prop isDarkMode: boolean = true;
  @Prop text: string = '';
  @Prop accent: string = '#D4AF5A';
  @Prop pillId: string = '';

  private theme(): PianoTheme {
    return resolvePianoTheme(this.isDarkMode);
  }

  build() {
    Text(this.text)
      .fontSize(9.5)
      .fontWeight(FontWeight.Bold)
      .fontColor(this.accent)
      .maxLines(1)
      .padding({ left: 6, right: 6, top: 2.5, bottom: 2.5 })
      .backgroundColor(this.theme().surfaceHover)
      .border({ width: 0.7, color: this.theme().borderHairline, radius: 999 })
      .id(this.pillId)
  }
}

@Component
struct WaterfallHudCardView {
  @Prop isDarkMode: boolean = true;
  @Prop language: AppLanguage = AppLanguage.SimplifiedChinese;
  @Prop velocity: number = 0;
  @Prop showDynamics: boolean = true;
  @Prop showShiftLegend: boolean = false;
  @Prop compact: boolean = false;
  languageStore: AppLanguageStore = new AppLanguageStore();

  private theme(): PianoTheme {
    return resolvePianoTheme(this.isDarkMode);
  }

  private normalized(): number {
    if (this.velocity <= 1) {
      return Math.max(0, Math.min(1, this.velocity));
    }
    return Math.max(0, Math.min(1, this.velocity / 127.0));
  }

  private barWidthVp(): number {
    return this.compact ? 76 : 96;
  }

  build() {
    Column({ space: this.compact ? 5 : 6 }) {
      Row({ space: this.compact ? 8 : 11 }) {
        // Left hand dot legend
        Row({ space: 4 }) {
          Column()
            .width(this.compact ? 6 : 7)
            .height(this.compact ? 6 : 7)
            .borderRadius(999)
            .backgroundColor(this.theme().leftHand)
            .shadow({ radius: 3, color: '#9938BDF8', offsetX: 0, offsetY: 0 })
          Text(this.languageStore.text(this.language, 'ui.common.leftHand'))
            .fontSize(this.compact ? 10 : 11)
            .fontWeight(FontWeight.Medium)
            .fontColor(this.theme().textSecondary)
            .maxLines(1)
        }

        // Right hand dot legend
        Row({ space: 4 }) {
          Column()
            .width(this.compact ? 6 : 7)
            .height(this.compact ? 6 : 7)
            .borderRadius(999)
            .backgroundColor(this.theme().rightHand)
            .shadow({ radius: 3, color: '#99F59E0B', offsetX: 0, offsetY: 0 })
          Text(this.languageStore.text(this.language, 'ui.common.rightHand'))
            .fontSize(this.compact ? 10 : 11)
            .fontWeight(FontWeight.Medium)
            .fontColor(this.theme().textSecondary)
            .maxLines(1)
        }

        // Conditional hand-shift ring legend
        if (this.showShiftLegend) {
          Row({ space: 4 }) {
            Column()
              .width(9)
              .height(9)
              .borderRadius(999)
              .border({
                width: 1.5,
                color: this.theme().isDark ? '#2DD4BF' : '#0F766E'
              })
            Text(this.languageStore.text(this.language, 'ui.common.handShift'))
              .fontSize(this.compact ? 10 : 11)
              .fontWeight(FontWeight.Medium)
              .fontColor(this.theme().textSecondary)
              .maxLines(1)
          }
        }
      }
      .alignItems(VerticalAlign.Center)

      if (this.showDynamics) {
        Row({ space: 6 }) {
          Text(this.languageStore.text(this.language, 'ui.visualizer.velocityLabel'))
            .fontSize(this.compact ? 9.5 : 10.5)
            .fontWeight(FontWeight.Medium)
            .fontColor(this.theme().textMuted)
            .maxLines(1)

          Stack({ alignContent: Alignment.Start }) {
            Row()
              .width(this.barWidthVp())
              .height(5)
              .borderRadius(999)
              .backgroundColor(this.theme().isDark ? '#1AFFFFFF' : '#17000000')

            Row()
              .width(Math.max(0, this.barWidthVp() * this.normalized()))
              .height(5)
              .borderRadius(999)
              .linearGradient({
                direction: GradientDirection.Right,
                colors: [
                  [this.theme().leftHand, 0.0],
                  [this.theme().goldBright, 0.5],
                  [this.theme().rightHand, 1.0]
                ]
              })
          }
          .width(this.barWidthVp())
          .height(5)
        }
        .alignItems(VerticalAlign.Center)
      }
    }
    .alignItems(HorizontalAlign.Start)
    .padding({
      left: this.compact ? 9 : 11,
      right: this.compact ? 9 : 11,
      top: this.compact ? 6 : 8,
      bottom: this.compact ? 6 : 8
    })
    .backgroundColor(this.theme().isDark ? '#D6090C12' : '#E6FAF7F0')
    .border({ width: 0.8, color: this.theme().borderHairline, radius: 11 })
    .shadow({ radius: 8, color: this.theme().isDark ? '#57000000' : '#14000000', offsetX: 0, offsetY: 3 })
    .hitTestBehavior(HitTestMode.None)
    .id('visualizer.velocityMeter')
  }
}

@Component
export struct VisualizerView {
  @Prop isDarkMode: boolean = true;
  @Prop language: AppLanguage = AppLanguage.SimplifiedChinese;
  @Prop @Watch('onMetricsChanged') metrics: AdaptiveLayoutMetrics = new AdaptiveLayoutMetrics(390, 844);
  languageStore: AppLanguageStore = new AppLanguageStore();
  @Prop song: UiSongItem | undefined = undefined;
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

  @BuilderParam stage3dBuilder: () => void = this.defaultEmptyBuilder;
  @BuilderParam sheetMusicBuilder: () => void = this.defaultEmptyBuilder;

  onBack: () => void = () => {};
  onToggleTheme: () => void = () => {};
  onChangeLanguage: (lang: AppLanguage) => void = () => {};
  onOpenSongInfo: () => void = () => {};
  onOpenSettings: () => void = () => {};
  onOpenPlaylist: () => void = () => {};
  onChangeViewMode: (mode: UiViewMode) => void = () => {};
  onChangeSolfegeSystem: (system: UiSolfegeSystem) => void = () => {};
  onChangeShowLyricsBar: (visible: boolean) => void = () => {};
  onResetCamera: () => void = () => {};
  onTogglePlay: () => void = () => {};
  onRestart: () => void = () => {};
  onSeekBeat: (beat: number) => void = () => {};
  onToggleLoop: () => void = () => {};
  onToggleFavorite: () => void = () => {};
  onPrevTrack: () => void = () => {};
  onNextTrack: () => void = () => {};
  onCyclePlayOrderMode: () => void = () => {};
  onManualPedalChange: (active: boolean) => void = () => {};
  onChangeTempoScale: (scale: number) => void = () => {};
  onChangeMasterVolume: (vol: number) => void = () => {};
  onChangeHandMode: (mode: UiHandMode) => void = () => {};
  onChangeNoteBadgeMode: (mode: UiNoteBadgeMode) => void = () => {};
  onChangeMetronome: (enabled: boolean) => void = () => {};
  onChangeVocalMode: () => void = () => {};
  onChangeCameraPreset: (preset: UiCameraPreset) => void = () => {};

  @State private stageHeightVp: number = 480;
  @State private hudHeightVp: number = 56;

  @Builder
  private defaultEmptyBuilder() {
  }

  private theme(): PianoTheme {
    return resolvePianoTheme(this.isDarkMode);
  }

  // [2] Leave room for the position badge on compact screens.
  private dynamicsText(): string {
    return this.metrics.isCompactHeight || this.metrics.isCompactWidth ? this.playback.dynamicLabel
      : this.languageStore.text(this.language, `music.dynamic.${this.playback.dynamicLabel}`);
  }

  private measureBadgeText(): string {
    const beatDen = Math.max(1, Math.ceil(this.playback.beatsPerMeasure));
    const beatNum = Math.max(1, Math.min(beatDen, Math.round(this.playback.beatInMeasure)));
    if (this.playback.isPickup) {
      return this.languageStore.text(
        this.language,
        'native.pickupBeat',
        makeThreeArgMap('p0', `${beatNum}`, 'p1', `${beatDen}`, 'p2', '')
      );
    }
    return this.languageStore.text(
      this.language,
      this.metrics.isCompactHeight || this.metrics.isCompactWidth ? 'native.compactMeasureBeat' : 'native.measureBeat',
      makeThreeArgMap(
        'p0',
        `${this.playback.measureNumber}`,
        'p1',
        `${beatNum}`,
        'p2',
        `${beatDen}`
      )
    );
  }

  // [2] Lock only the player window. Release after returning to portrait or leaving the player.
  private orientationWindow?: window.Window;
  private returningToPortrait: boolean = false;
  private orientationRequest: number = 0;

  private onMetricsChanged(): void {
    if (this.returningToPortrait && !this.metrics.isLandscape) {
      this.releaseOrientation();
    }
  }

  private async toggleOrientation(): Promise<void> {
    const ctx = this.getUIContext().getHostContext();
    if (ctx === undefined) return;
    try {
      const request = ++this.orientationRequest;
      const win = await window.getLastWindow(ctx);
      if (request !== this.orientationRequest) return;
      this.returningToPortrait = this.metrics.isLandscape;
      this.orientationWindow = win;
      await win.setPreferredOrientation(this.returningToPortrait
        ? window.Orientation.PORTRAIT : window.Orientation.AUTO_ROTATION_LANDSCAPE);
    } catch {
      // Floating windows may not support rotation.
    }
  }

  private releaseOrientation(): void {
    ++this.orientationRequest;
    this.returningToPortrait = false;
    this.orientationWindow?.setPreferredOrientation(window.Orientation.AUTO_ROTATION_RESTRICTED).catch(() => {});
    this.orientationWindow = undefined;
  }

  aboutToDisappear(): void {
    this.releaseOrientation();
  }

  private showSheetPane(): boolean {
    return this.settings.mode === 'sheet';
  }

  private tabletopGapHeight(): number {
    return this.metrics.tabletopGap(this.stageHeightVp, this.hudHeightVp);
  }

  private sheetPaneHeightVp(): number {
    return this.metrics.splitSheetHeight(this.stageHeightVp, this.hudHeightVp);
  }

  private fpsBadgeColor(): string {
    if (this.playback.fps >= 50) {
      return this.theme().emerald;
    }
    if (this.playback.fps >= 30) {
      return this.theme().goldBright;
    }
    return this.theme().rose;
  }

  private sustainPillColor(): string {
    const active = this.playback.pedalActive || this.playback.manualPedal;
    return active ? this.theme().goldBright : this.theme().textMuted;
  }

  @Builder
  private metaPill(text: string, accent: string, id?: string) {
    MetaPillView({
      isDarkMode: this.isDarkMode,
      text: text,
      accent: accent,
      pillId: id ?? ''
    })
  }

  @Builder
  private modeToggle() {
    Row({ space: 2 }) {
      Button({ type: ButtonType.Normal }) {
        Row({ space: 3 }) {
          UiIcon({
            iconName: 'waterfall',
            iconSize: 11,
            iconColor: this.settings.mode === 'waterfall' ? '#0A0C12' : this.theme().textSecondary
          })
          if (this.metrics.showModeLabels) {
            Text(this.languageStore.text(this.language, 'ui.visualizer.modeWaterfall'))
              .fontSize(10)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.settings.mode === 'waterfall' ? '#0A0C12' : this.theme().textSecondary)
              .maxLines(1)
          }
        }
      }
      .height(24)
      .padding({ left: 7, right: 7 })
      .backgroundColor(this.settings.mode === 'waterfall' ? SELECTION_GRADIENT_START : Color.Transparent)
      .borderRadius(999)
      .id('visualizer.mode.waterfall')
      .accessibilityText(this.languageStore.text(this.language, 'ui.visualizer.modeWaterfall'))
      .onClick(() => this.onChangeViewMode('waterfall'))

      Button({ type: ButtonType.Normal }) {
        Row({ space: 3 }) {
          UiIcon({
            iconName: 'sheet',
            iconSize: 11,
            iconColor: this.settings.mode === 'sheet' ? '#0A0C12' : this.theme().textSecondary
          })
          if (this.metrics.showModeLabels) {
            Text(this.languageStore.text(this.language, 'ui.visualizer.modeSheet'))
              .fontSize(10)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.settings.mode === 'sheet' ? '#0A0C12' : this.theme().textSecondary)
              .maxLines(1)
          }
        }
      }
      .height(24)
      .padding({ left: 7, right: 7 })
      .backgroundColor(this.settings.mode === 'sheet' ? SELECTION_GRADIENT_START : Color.Transparent)
      .borderRadius(999)
      .id('visualizer.mode.sheet')
      .accessibilityText(this.languageStore.text(this.language, 'ui.visualizer.modeSheet'))
      .onClick(() => this.onChangeViewMode('sheet'))
    }
    .padding(2)
    .height(28)
    .backgroundColor(this.theme().surface)
    .border({ width: 0.8, color: this.theme().borderHairline, radius: 999 })
    .id('visualizer.modeToggle')
  }

  @Builder
  private themeToggleButton(size: number, iconSize: number) {
    Button({ type: ButtonType.Normal }) {
      UiIcon({
        iconName: this.isDarkMode ? 'sun' : 'moon',
        iconSize: iconSize,
        iconColor: this.theme().goldBright
      })
    }
    .width(size)
    .height(size)
    .padding(0)
    .backgroundColor(this.theme().surface)
    .border({ width: 0.8, color: this.theme().borderHairline, radius: 8 })
    .id('visualizer.themeToggleBtn')
    .accessibilityText(this.languageStore.text(this.language, 'native.toggleTheme'))
    .onClick(() => this.onToggleTheme())
  }

  @Builder
  private resetCameraPill(compact: boolean) {
    Button({ type: ButtonType.Normal }) {
      Row({ space: compact ? 3 : 3.5 }) {
        UiIcon({ iconName: 'restart', iconSize: compact ? 10.5 : 11.5, iconColor: this.theme().goldBright })
        if (this.metrics.hudWidth >= 440) {
          Text(this.languageStore.text(this.language, 'ui.common.resetView'))
            .fontSize(compact ? 9.5 : 10.5)
            .fontWeight(FontWeight.Bold)
            .fontColor(this.theme().goldBright)
        }
      }
    }
    .height(compact ? 24 : 26)
    .padding({ left: compact ? 8 : 10, right: compact ? 8 : 10 })
    .backgroundColor(this.theme().surfaceStrong)
    .border({ width: 0.8, color: this.theme().borderGold, radius: 999 })
    .id('visualizer.resetCameraPill')
    .accessibilityText(this.languageStore.text(this.language, 'ui.common.resetView'))
    .onClick(() => this.onResetCamera())
  }

  @Builder
  private topHudPrimaryRow() {
    Row({ space: 6 }) {
      // Back button
      Button({ type: ButtonType.Normal }) {
        Row({ space: 3 }) {
          UiIcon({ iconName: 'back', iconSize: 16, iconColor: this.theme().goldBright, strokeWidth: 2.2 })
          if (this.metrics.showBackButtonLabel) {
            Text(this.languageStore.text(this.language, 'ui.visualizer.backToLibrary'))
              .fontSize(11.5)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.theme().goldBright)
              .maxLines(1)
          }
        }
      }
      .height(30)
      .padding({ left: 7, right: this.metrics.showBackButtonLabel ? 10 : 7 })
      .backgroundColor(this.theme().surface)
      .border({ width: 0.8, color: this.theme().borderHairline, radius: 8 })
      .id('visualizer.backBtn')
      .accessibilityText(this.languageStore.text(this.language, 'native.back'))
      .onClick(() => this.onBack())

      // Song title & composer
      Column({ space: 0.5 }) {
        Text(this.song?.title ?? '')
          .fontSize(this.metrics.isTightSingleRowHud ? 13 : 14.5)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.theme().textPrimary)
          .maxLines(1)
          .textOverflow({ overflow: TextOverflow.Ellipsis })
        if (this.song !== undefined && this.song.composer.length > 0) {
          Text(this.song.composer)
            .fontSize(10.5)
            .fontWeight(FontWeight.Medium)
            .fontColor(this.theme().gold)
            .maxLines(1)
            .textOverflow({ overflow: TextOverflow.Ellipsis })
        }
      }
      .alignItems(HorizontalAlign.Start)
      .constraintSize({ maxWidth: this.metrics.hudTitleLimit })
      .layoutWeight(this.metrics.isHudSingleRow ? 0 : 1)
      .onClick(() => this.onOpenSongInfo())

      // Song Info button (book icon matching iOS)
      Button({ type: ButtonType.Normal }) {
        Row({ space: 3 }) {
          UiIcon({ iconName: 'book', iconSize: 13.5, iconColor: this.theme().goldBright, strokeWidth: 1.8 })
          if (this.metrics.showInfoButtonLabel) {
            Text(this.languageStore.text(this.language, 'ui.visualizer.songInfo'))
              .fontSize(11)
              .fontWeight(FontWeight.Medium)
              .fontColor(this.theme().goldBright)
              .maxLines(1)
          }
        }
      }
      .height(30)
      .padding({ left: 8, right: this.metrics.showInfoButtonLabel ? 9 : 8 })
      .backgroundColor(this.theme().surface)
      .border({ width: 0.8, color: this.theme().borderHairline, radius: 8 })
      .id('visualizer.songInfoBtn')
      .accessibilityText(this.languageStore.text(this.language, 'ui.visualizer.songInfo'))
      .onClick(() => this.onOpenSongInfo())

      // Scrollable theory badges for single-row wide/landscape HUD with right fade mask
      if (this.metrics.isHudSingleRow && this.song !== undefined) {
        Stack({ alignContent: Alignment.End }) {
          Scroll() {
            Row({ space: 5 }) {
              MetaPillView({ isDarkMode: this.isDarkMode, text: this.song.keySignatureLabel, accent: this.theme().textSecondary })
              MetaPillView({ isDarkMode: this.isDarkMode, text: this.playback.meterLabel ?? this.song.timeSignatureLabel, accent: this.theme().textSecondary })
              MetaPillView({ isDarkMode: this.isDarkMode, text: `${Math.round(this.song.bpm * this.settings.tempoScale)} BPM`, accent: this.theme().goldBright })
              MetaPillView({ isDarkMode: this.isDarkMode, text: this.measureBadgeText(), accent: this.theme().goldBright })
              if (this.settings.showDynamics && this.playback.dynamicLabel.length > 0) {
                MetaPillView({ isDarkMode: this.isDarkMode, text: this.dynamicsText(), accent: this.theme().rightHandBright })
              }
              if (this.settings.showPedal) {
                MetaPillView({
                  isDarkMode: this.isDarkMode,
                  text: this.languageStore.text(this.language, 'ui.visualizer.sustainShort'),
                  accent: this.sustainPillColor()
                })
              }
            }
            .padding({ right: 16 })
          }
          .scrollable(ScrollDirection.Horizontal)
          .scrollBar(BarState.Off)
          .align(Alignment.Start)
          .width('100%')

          Row()
            .width(16)
            .height(22)
            .linearGradient({
              direction: GradientDirection.Right,
              colors: [
                [this.theme().isDark ? '#0010141E' : '#00FAF6EE', 0.0],
                [this.theme().surfaceStrong, 1.0]
              ]
            })
            .hitTestBehavior(HitTestMode.None)
        }
        .layoutWeight(1)
        .constraintSize({ minWidth: 64 })
      }

      this.modeToggle()

      if (this.playback.showFpsBadge && this.metrics.isHudSingleRow) {
        MetaPillView({ isDarkMode: this.isDarkMode, text: `${Math.round(this.playback.fps)} FPS`, accent: this.fpsBadgeColor(), pillId: 'visualizer.fpsBadge' })
      }

      if (this.metrics.isHudSingleRow) {
        LanguageMenu({
          isDarkMode: this.isDarkMode,
          language: this.language,
          buttonSize: 30,
          controlId: 'visualizer.languageMenu',
          languageStore: this.languageStore,
          onSelectLanguage: (lang: AppLanguage) => this.onChangeLanguage(lang)
        })

        this.themeToggleButton(30, 13.5)
      }

      if (deviceInfo.deviceType !== '2in1') {
        Button({ type: ButtonType.Normal }) {
          UiIcon({ iconName: 'rotateScreen', iconSize: 16, iconColor: this.theme().goldBright })
        }
        .width(30)
        .height(30)
        .padding(0)
        .backgroundColor(this.metrics.isLandscape ? this.theme().goldSoft : this.theme().surface)
        .border({ width: 0.8, color: this.theme().borderHairline, radius: 8 })
        .id('visualizer.orientation')
        .accessibilityText(this.languageStore.text(this.language, 'native.toggleOrientation'))
        .onClick(() => this.toggleOrientation())
      }

      Button({ type: ButtonType.Normal }) {
        UiIcon({ iconName: 'settings', iconSize: 14, iconColor: this.theme().textPrimary })
      }
      .width(30)
      .height(30)
      .padding(0)
      .backgroundColor(this.theme().surface)
      .border({ width: 0.8, color: this.theme().borderHairline, radius: 8 })
      .id('visualizer.settingsBtn')
      .accessibilityText(this.languageStore.text(this.language, 'ui.visualizer.settings'))
      .onClick(() => this.onOpenSettings())
    }
    .width('100%')
    .alignItems(VerticalAlign.Center)
  }

  @Builder
  private topHudSecondaryRow() {
    Row({ space: 5 }) {
      Stack({ alignContent: Alignment.End }) {
        Scroll() {
          Row({ space: 5 }) {
            if (this.song !== undefined) {
              MetaPillView({ isDarkMode: this.isDarkMode, text: this.song.keySignatureLabel, accent: this.theme().textSecondary })
              MetaPillView({ isDarkMode: this.isDarkMode, text: this.playback.meterLabel ?? this.song.timeSignatureLabel, accent: this.theme().textSecondary })
              MetaPillView({ isDarkMode: this.isDarkMode, text: `${Math.round(this.song.bpm * this.settings.tempoScale)} BPM`, accent: this.theme().goldBright })
            }
            MetaPillView({ isDarkMode: this.isDarkMode, text: this.measureBadgeText(), accent: this.theme().goldBright })
            if (this.settings.showDynamics && this.playback.dynamicLabel.length > 0) {
              MetaPillView({ isDarkMode: this.isDarkMode, text: this.dynamicsText(), accent: this.theme().rightHandBright })
            }
            if (this.settings.showPedal) {
              MetaPillView({
                isDarkMode: this.isDarkMode,
                text: this.languageStore.text(this.language, 'ui.visualizer.sustainShort'),
                accent: this.sustainPillColor()
              })
            }
          }
          .padding({ right: 16 })
        }
        .scrollable(ScrollDirection.Horizontal)
        .scrollBar(BarState.Off)
        .align(Alignment.Start)
        .width('100%')

        Row()
          .width(16)
          .height(22)
          .linearGradient({
            direction: GradientDirection.Right,
            colors: [
              [this.theme().isDark ? '#0010141E' : '#00FAF6EE', 0.0],
              [this.theme().surfaceStrong, 1.0]
            ]
          })
          .hitTestBehavior(HitTestMode.None)
      }
      .layoutWeight(1)

      if (this.playback.showFpsBadge) {
        MetaPillView({ isDarkMode: this.isDarkMode, text: `${Math.round(this.playback.fps)} FPS`, accent: this.fpsBadgeColor(), pillId: 'visualizer.fpsBadge' })
      }

      LanguageMenu({
        isDarkMode: this.isDarkMode,
        language: this.language,
        buttonSize: 26,
        controlId: 'visualizer.languageMenu',
        languageStore: this.languageStore,
        onSelectLanguage: (lang: AppLanguage) => this.onChangeLanguage(lang)
      })

      this.themeToggleButton(26, 12.5)
    }
    .width('100%')
    .alignItems(VerticalAlign.Center)
  }

  @Builder
  private stageOverlays() {
    Column({ space: 7 }) {
      // STRICT mode gate matching iOS VisualizerView.swift:1203-1260:
      // Sheet Mode hides BOTH SolfegeRibbon (incl. restore pill) AND Waterfall Legend/Velocity card.
      if (this.metrics.stageOverlayUsesSeparateRows) {
        Row({ space: 8 }) {
          if (this.settings.mode === 'waterfall') {
            WaterfallHudCardView({
              isDarkMode: this.isDarkMode,
              language: this.language,
              velocity: this.playback.activeVelocity,
              showDynamics: this.settings.showDynamics,
              showShiftLegend: this.settings.noteBadgeMode === 'finger' && this.playback.hasHandShifts,
              compact: true,
              languageStore: this.languageStore
            })
          }

          Blank()

          if (this.playback.cameraAdjusted) {
            this.resetCameraPill(true)
          }
        }
        .width('100%')
        .alignItems(VerticalAlign.Top)

        if (
          this.settings.mode === 'waterfall' &&
          this.settings.showLyricsBar &&
          this.playback.leadMelodyNotes.length > 0 &&
          this.song !== undefined
        ) {
          Row() {
            Blank()
            SolfegeRibbonView({
              isDarkMode: this.isDarkMode,
              language: this.language,
              songId: this.song.id,
              currentBeat: this.playback.currentBeat,
              beatsPerMeasure: this.playback.beatsPerMeasure,
              pickupBeats: this.song.pickupBeats,
              solfegeSystem: this.settings.solfegeSystem,
              compact: true,
              maxRibbonWidth: Math.min(490, this.metrics.hudWidth),
              leadMelodyNotes: this.playback.leadMelodyNotes,
              languageStore: this.languageStore,
              onChangeSolfegeSystem: (s: UiSolfegeSystem) => this.onChangeSolfegeSystem(s),
              onHideBar: () => this.onChangeShowLyricsBar(false)
            })
            Blank()
          }
          .width('100%')
        } else if (
          this.settings.mode === 'waterfall' &&
          !this.settings.showLyricsBar &&
          this.playback.leadMelodyNotes.length > 0
        ) {
          Row() {
            Blank()
            Button({ type: ButtonType.Normal }) {
              Text(this.languageStore.text(this.language, 'ui.lyricsBar.showBarBtn'))
                .fontSize(9.5)
                .fontWeight(FontWeight.Bold)
                .fontColor(this.theme().goldBright)
            }
            .height(24)
            .padding({ left: 8, right: 8 })
            .backgroundColor(this.theme().surfaceStrong)
            .border({ width: 0.8, color: this.theme().borderGold, radius: 999 })
            .onClick(() => this.onChangeShowLyricsBar(true))
            Blank()
          }
          .width('100%')
        }
      } else {
        Stack({ alignContent: Alignment.Top }) {
          Row() {
            Column({ space: 7 }) {
              if (this.settings.mode === 'waterfall') {
                WaterfallHudCardView({
                  isDarkMode: this.isDarkMode,
                  language: this.language,
                  velocity: this.playback.activeVelocity,
                  showDynamics: this.settings.showDynamics,
                  showShiftLegend: this.settings.noteBadgeMode === 'finger' && this.playback.hasHandShifts,
                  compact: this.metrics.isCompactHeight,
                  languageStore: this.languageStore
                })
              }

              if (this.playback.cameraAdjusted) {
                this.resetCameraPill(this.metrics.isCompactHeight)
              }
            }
            .alignItems(HorizontalAlign.Start)

            Blank()
          }
          .width('100%')

          if (
            this.settings.mode === 'waterfall' &&
            this.settings.showLyricsBar &&
            this.playback.leadMelodyNotes.length > 0 &&
            this.song !== undefined
          ) {
            SolfegeRibbonView({
              isDarkMode: this.isDarkMode,
              language: this.language,
              songId: this.song.id,
              currentBeat: this.playback.currentBeat,
              beatsPerMeasure: this.playback.beatsPerMeasure,
              pickupBeats: this.song.pickupBeats,
              solfegeSystem: this.settings.solfegeSystem,
              compact: this.metrics.isCompactHeight || this.metrics.widthVp < 840,
              maxRibbonWidth: Math.min(490, this.metrics.hudWidth - 460),
              leadMelodyNotes: this.playback.leadMelodyNotes,
              languageStore: this.languageStore,
              onChangeSolfegeSystem: (s: UiSolfegeSystem) => this.onChangeSolfegeSystem(s),
              onHideBar: () => this.onChangeShowLyricsBar(false)
            })
          } else if (
            this.settings.mode === 'waterfall' &&
            !this.settings.showLyricsBar &&
            this.playback.leadMelodyNotes.length > 0
          ) {
            Button({ type: ButtonType.Normal }) {
              Text(this.languageStore.text(this.language, 'ui.lyricsBar.showBarBtn'))
                .fontSize(10)
                .fontWeight(FontWeight.Bold)
                .fontColor(this.theme().goldBright)
            }
            .height(26)
            .padding({ left: 10, right: 10 })
            .backgroundColor(this.theme().surfaceStrong)
            .border({ width: 0.8, color: this.theme().borderGold, radius: 999 })
            .onClick(() => this.onChangeShowLyricsBar(true))
          }
        }
        .width('100%')
      }
    }
    .width('100%')
    .padding({
      left: this.metrics.safeAreaInsets.left + this.metrics.hudLeadingPadding,
      right: this.metrics.safeAreaInsets.right + this.metrics.hudTrailingPadding,
      top: this.metrics.isCompactHeight ? 6 : 10
    })
  }

  build() {
    Column({ space: 0 }) {
      // 1. Top Concert HUD (with safe-area cutout breathing padding)
      Column({ space: this.metrics.isCompactHeight ? 3 : 5 }) {
        this.topHudPrimaryRow()
        if (!this.metrics.isHudSingleRow) {
          this.topHudSecondaryRow()
        }
      }
      .width('100%')
      .padding({
        left: this.metrics.safeAreaInsets.left + this.metrics.hudLeadingPadding,
        right: this.metrics.safeAreaInsets.right + this.metrics.hudTrailingPadding,
        top: this.metrics.safeAreaInsets.top + this.metrics.hudTopPadding,
        bottom: this.metrics.isCompactHeight ? 3 : 6
      })
      .backgroundColor(this.theme().surfaceStrong)
      .border({ width: { bottom: 0.8 }, color: this.theme().borderHairline })
      .onAreaChange((_oldVal, newVal) => {
        this.hudHeightVp = Number(newVal.height);
      })
      .id('visualizer.topHud')

      // 2. Stage Workspace: Sheet Music ON TOP, 3D Piano ON BOTTOM in ALL modes (matching iOS)
      Column({ space: 0 }) {
        // Top pane: Sheet music (split-screen Sheet mode & half-folded tabletop)
        if (this.showSheetPane()) {
          Stack({ alignContent: Alignment.Top }) {
            // Subtle warm gold top halo matching iOS .stage-sheet-pane
            Column()
              .width('100%')
              .height('100%')
              .radialGradient({
                center: ['50%', '0%'],
                radius: Math.max(180, this.sheetPaneHeightVp() * 1.1),
                colors: [
                  [this.theme().isDark ? '#1AD4AF5A' : '#14D4AF5A', 0.0],
                  ['#00D4AF5A', 1.0]
                ]
              })

            Column() {
              this.sheetMusicBuilder()
            }
            .width('100%')
            .height('100%')
            .padding({
              left: this.metrics.safeAreaInsets.left + (this.metrics.isCompactHeight ? 4 : (this.metrics.isCompactWidth ? 8 : 14)),
              right: this.metrics.safeAreaInsets.right + (this.metrics.isCompactHeight ? 4 : (this.metrics.isCompactWidth ? 8 : 14)),
              top: this.metrics.isCompactHeight ? 1 : 8,
              bottom: this.metrics.isCompactHeight ? 1 : 6
            })
          }
          .width('100%')
          .height(this.sheetPaneHeightVp())
          .backgroundColor(this.theme().isDark ? '#080B11' : '#DCE1EB')
          .border({
            width: { bottom: 1 },
            color: '#47D4AF5A'
          })
          .clip(true)
          .id('visualizer.sheetPane')
        }

        // Hinge/crease spacer when device is half-folded in tabletop posture
        if (this.showSheetPane() && this.tabletopGapHeight() > 0) {
          Row()
            .width('100%')
            .height(this.tabletopGapHeight())
            .backgroundColor(this.theme().background)
            .id('visualizer.tabletopHingeGap')
        }

        // Bottom pane: 3D Piano stage (full screen in Waterfall, lower pane in Sheet split / tabletop)
        Stack({ alignContent: Alignment.Top }) {
          Row() {
            this.stage3dBuilder()
          }
          .width('100%')
          .height('100%')
          .padding({ left: this.metrics.safeAreaInsets.left, right: this.metrics.safeAreaInsets.right })
          this.stageOverlays()
        }
        .width('100%')
        .layoutWeight(1)
        .clip(true)
        .id('visualizer.stage3dPane')
      }
      .width('100%')
      .layoutWeight(1)
      .backgroundColor(this.theme().isDark ? '#06080E' : '#E6EAF2')
      .onAreaChange((_oldVal, newVal) => {
        this.stageHeightVp = Math.max(0, Number(newVal.height));
      })

      // 3. Bottom Centered Console Control Bar
      ControlBarView({
        isDarkMode: this.isDarkMode,
        language: this.language,
        baseBpm: this.song?.bpm ?? 120,
        isFavorite: this.song?.isFavorite ?? false,
        metrics: this.metrics,
        languageStore: this.languageStore,
        playback: this.playback,
        settings: this.settings,
        playlist: this.playlist,
        onTogglePlay: () => this.onTogglePlay(),
        onRestart: () => this.onRestart(),
        onSeekBeat: (beat: number) => this.onSeekBeat(beat),
        onToggleLoop: () => this.onToggleLoop(),
        onToggleFavorite: () => this.onToggleFavorite(),
        onPrevTrack: () => this.onPrevTrack(),
        onNextTrack: () => this.onNextTrack(),
        onCyclePlayOrderMode: () => this.onCyclePlayOrderMode(),
        onOpenPlaylist: () => this.onOpenPlaylist(),
        onManualPedalChange: (active: boolean) => this.onManualPedalChange(active),
        onChangeTempoScale: (scale: number) => this.onChangeTempoScale(scale),
        onChangeMasterVolume: (vol: number) => this.onChangeMasterVolume(vol),
        onChangeHandMode: (mode: UiHandMode) => this.onChangeHandMode(mode),
        onChangeNoteBadgeMode: (mode: UiNoteBadgeMode) => this.onChangeNoteBadgeMode(mode),
        onChangeMetronome: (enabled: boolean) => this.onChangeMetronome(enabled),
        onChangeVocalMode: () => this.onChangeVocalMode(),
        onChangeCameraPreset: (preset: UiCameraPreset) => this.onChangeCameraPreset(preset),
        onResetCamera: () => this.onResetCamera()
      })
    }
    .width('100%')
    .height('100%')
    .backgroundColor(this.theme().background)
    .id('visualizerView')
  }
}
