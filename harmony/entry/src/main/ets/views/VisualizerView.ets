import { AdaptiveLayoutMetrics, CreaseRectVp } from '../app/AdaptiveLayoutMetrics';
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
struct VelocityMeterView {
  @Prop isDarkMode: boolean = true;
  @Prop language: AppLanguage = AppLanguage.SimplifiedChinese;
  @Prop velocity: number = 0;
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

  build() {
    Row({ space: 5 }) {
      Text(this.languageStore.text(this.language, 'ui.visualizer.velocityLabel'))
        .fontSize(this.compact ? 8.5 : 9.5)
        .fontWeight(FontWeight.Medium)
        .fontColor(this.theme().textMuted)
        .maxLines(1)

      Row({ space: 2 }) {
        ForEach([0.16, 0.34, 0.52, 0.70, 0.86], (threshold: number) => {
          Column()
            .width(this.compact ? 4 : 5)
            .height(this.compact ? 8 : 10)
            .borderRadius(2)
            .backgroundColor(
              this.normalized() >= threshold
                ? (threshold >= 0.8 ? this.theme().rose : (threshold >= 0.5 ? this.theme().goldBright : this.theme().emerald))
                : (this.theme().isDark ? '#1FFFFFFF' : '#1A000000')
            )
        }, (t: number) => `${t}`)
      }
    }
    .padding({ left: 7, right: 7, top: 3.5, bottom: 3.5 })
    .backgroundColor(this.theme().surfaceStrong)
    .border({ width: 0.8, color: this.theme().borderHairline, radius: 999 })
    .id('visualizer.velocityMeter')
  }
}

@Component
export struct VisualizerView {
  @Prop isDarkMode: boolean = true;
  @Prop language: AppLanguage = AppLanguage.SimplifiedChinese;
  @Prop metrics: AdaptiveLayoutMetrics = new AdaptiveLayoutMetrics(390, 844);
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

  private measureBadgeText(): string {
    if (this.playback.isPickup) {
      return this.languageStore.text(
        this.language,
        'native.pickupBeat',
        makeThreeArgMap('p0', `${this.playback.beatInMeasure}`, 'p1', `${this.playback.beatsPerMeasure}`, 'p2', '')
      );
    }
    return this.languageStore.text(
      this.language,
      'native.compactMeasureBeat',
      makeThreeArgMap(
        'p0',
        `${this.playback.measureNumber}`,
        'p1',
        `${this.playback.beatInMeasure}`,
        'p2',
        `${this.playback.beatsPerMeasure}`
      )
    );
  }

  private primaryCrease(): CreaseRectVp | undefined {
    return this.metrics.creaseRects.length > 0 ? this.metrics.creaseRects[0] : undefined;
  }

  private tabletopGapHeight(): number {
    if (!this.metrics.isHalfFoldedTabletop) {
      return 0;
    }
    const crease = this.primaryCrease();
    if (crease === undefined) {
      return 0;
    }
    return Math.max(0, Math.min(48, crease.height));
  }

  private upperStageHeight(): number | undefined {
    const splitY = this.metrics.tabletopSplitY;
    if (this.metrics.isHalfFoldedTabletop && splitY !== undefined) {
      const gap = this.tabletopGapHeight();
      const maxUpper = this.stageHeightVp - gap - 96;
      if (maxUpper >= 76) {
        const relative = splitY - this.hudHeightVp;
        if (relative >= 76) {
          return Math.min(relative, maxUpper);
        }
      }
    }
    if (this.settings.mode === 'sheet') {
      const preferredSheet = this.metrics.sheetPaneHeight(this.stageHeightVp);
      const minUpper = this.metrics.isCompactHeight ? 72 : 112;
      const minSheet = this.metrics.isCompactHeight ? 112 : 160;
      const clampedMinSheet = Math.min(minSheet, Math.max(72, this.stageHeightVp - minUpper));
      const targetUpper = this.stageHeightVp - preferredSheet;
      return Math.max(minUpper, Math.min(this.stageHeightVp - clampedMinSheet, targetUpper));
    }
    return undefined;
  }

  private computedSheetHeight(): number {
    const upper = this.upperStageHeight();
    if (upper !== undefined) {
      const gap = this.metrics.isHalfFoldedTabletop ? this.tabletopGapHeight() : 0;
      return Math.max(72, this.stageHeightVp - upper - gap);
    }
    return this.metrics.sheetPaneHeight(this.stageHeightVp);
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
          if (this.metrics.widthVp >= 430) {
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
      .onClick(() => this.onChangeViewMode('waterfall'))

      Button({ type: ButtonType.Normal }) {
        Row({ space: 3 }) {
          UiIcon({
            iconName: 'sheet',
            iconSize: 11,
            iconColor: this.settings.mode === 'sheet' ? '#0A0C12' : this.theme().textSecondary
          })
          if (this.metrics.widthVp >= 430) {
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
    .border({ width: 0.8, color: this.theme().borderHairline, radius: 999 })
    .id('visualizer.themeToggleBtn')
    .accessibilityText(this.languageStore.text(this.language, 'native.toggleTheme'))
    .onClick(() => this.onToggleTheme())
  }

  @Builder
  private resetCameraPill(compact: boolean) {
    Button({ type: ButtonType.Normal }) {
      Row({ space: compact ? 3 : 3.5 }) {
        UiIcon({ iconName: 'restart', iconSize: compact ? 10.5 : 11.5, iconColor: this.theme().goldBright })
        Text(this.languageStore.text(this.language, 'ui.common.resetView'))
          .fontSize(compact ? 9.5 : 10.5)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.theme().goldBright)
      }
    }
    .height(compact ? 24 : 26)
    .padding({ left: compact ? 8 : 10, right: compact ? 8 : 10 })
    .backgroundColor(this.theme().surfaceStrong)
    .border({ width: 0.8, color: this.theme().borderGold, radius: 999 })
    .id('visualizer.resetCameraPill')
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
      .border({ width: 0.8, color: this.theme().borderHairline, radius: 999 })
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
      .layoutWeight(1)
      .onClick(() => this.onOpenSongInfo())

      // Song Info button
      Button({ type: ButtonType.Normal }) {
        Row({ space: 3 }) {
          UiIcon({ iconName: 'info', iconSize: 14, iconColor: this.theme().goldBright })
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
      .padding({ left: 7, right: this.metrics.showInfoButtonLabel ? 9 : 7 })
      .backgroundColor(this.theme().surface)
      .border({ width: 0.8, color: this.theme().borderHairline, radius: 999 })
      .id('visualizer.songInfoBtn')
      .accessibilityText(this.languageStore.text(this.language, 'ui.visualizer.songInfo'))
      .onClick(() => this.onOpenSongInfo())

      // Inline badges for single-row wide HUD
      if (this.metrics.isHudSingleRow && this.song !== undefined) {
        MetaPillView({ isDarkMode: this.isDarkMode, text: this.song.keySignatureLabel, accent: this.theme().textSecondary })
        MetaPillView({ isDarkMode: this.isDarkMode, text: this.song.timeSignatureLabel, accent: this.theme().textSecondary })
        MetaPillView({ isDarkMode: this.isDarkMode, text: `${Math.round(this.song.bpm * this.settings.tempoScale)} BPM`, accent: this.theme().goldBright })
        if (!this.metrics.isTightSingleRowHud) {
          MetaPillView({ isDarkMode: this.isDarkMode, text: this.measureBadgeText(), accent: this.theme().goldBright })
        }
        if (this.playback.dynamicLabel.length > 0 && !this.metrics.isTightSingleRowHud) {
          MetaPillView({ isDarkMode: this.isDarkMode, text: this.playback.dynamicLabel, accent: this.theme().rightHandBright })
        }
      }

      this.modeToggle()

      if (this.playback.showFpsBadge && this.metrics.widthVp >= 520) {
        MetaPillView({ isDarkMode: this.isDarkMode, text: `${Math.round(this.playback.fps)} FPS`, accent: this.theme().emerald, pillId: 'visualizer.fpsBadge' })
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

      Button({ type: ButtonType.Normal }) {
        UiIcon({ iconName: 'settings', iconSize: 14, iconColor: this.theme().textPrimary })
      }
      .width(30)
      .height(30)
      .padding(0)
      .backgroundColor(this.theme().surface)
      .border({ width: 0.8, color: this.theme().borderHairline, radius: 999 })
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
      Scroll() {
        Row({ space: 5 }) {
          if (this.song !== undefined) {
            MetaPillView({ isDarkMode: this.isDarkMode, text: this.song.keySignatureLabel, accent: this.theme().textSecondary })
            MetaPillView({ isDarkMode: this.isDarkMode, text: this.song.timeSignatureLabel, accent: this.theme().textSecondary })
            MetaPillView({ isDarkMode: this.isDarkMode, text: `${Math.round(this.song.bpm * this.settings.tempoScale)} BPM`, accent: this.theme().goldBright })
          }
          MetaPillView({ isDarkMode: this.isDarkMode, text: this.measureBadgeText(), accent: this.theme().goldBright })
          if (this.playback.dynamicLabel.length > 0) {
            MetaPillView({ isDarkMode: this.isDarkMode, text: this.playback.dynamicLabel, accent: this.theme().rightHandBright })
          }
          if (this.playback.pedalActive || this.playback.manualPedal) {
            MetaPillView({
              isDarkMode: this.isDarkMode,
              text: this.languageStore.text(this.language, 'ui.visualizer.sustainShort'),
              accent: this.theme().goldBright
            })
          }
          if (this.playback.showFpsBadge && this.metrics.widthVp < 520) {
            MetaPillView({ isDarkMode: this.isDarkMode, text: `${Math.round(this.playback.fps)} FPS`, accent: this.theme().emerald, pillId: 'visualizer.fpsBadge' })
          }
        }
      }
      .scrollable(ScrollDirection.Horizontal)
      .scrollBar(BarState.Off)
      .align(Alignment.Start)
      .layoutWeight(1)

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
    Column({ space: 6 }) {
      // Top floating row: Solfège ribbon + Velocity meter / Reset Camera pill
      if (this.metrics.stageOverlayUsesSeparateRows) {
        if (this.settings.showLyricsBar && this.playback.leadMelodyNotes.length > 0 && this.song !== undefined) {
          SolfegeRibbonView({
            isDarkMode: this.isDarkMode,
            language: this.language,
            songId: this.song.id,
            currentBeat: this.playback.currentBeat,
            beatsPerMeasure: this.playback.beatsPerMeasure,
            pickupBeats: this.song.pickupBeats,
            solfegeSystem: this.settings.solfegeSystem,
            compact: true,
            leadMelodyNotes: this.playback.leadMelodyNotes,
            languageStore: this.languageStore,
            onChangeSolfegeSystem: (s: UiSolfegeSystem) => this.onChangeSolfegeSystem(s),
            onHideBar: () => this.onChangeShowLyricsBar(false)
          })
        }

        Row({ space: 6 }) {
          if (this.settings.showDynamics) {
            VelocityMeterView({
              isDarkMode: this.isDarkMode,
              language: this.language,
              velocity: this.playback.activeVelocity,
              compact: true,
              languageStore: this.languageStore
            })
          }

          Blank()

          if (!this.settings.showLyricsBar && this.playback.leadMelodyNotes.length > 0) {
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
          }

          if (this.playback.cameraAdjusted) {
            this.resetCameraPill(true)
          }
        }
        .width('100%')
      } else {
        Row({ space: 8 }) {
          if (this.settings.showDynamics && !(this.metrics.isCompactHeight && this.settings.mode === 'sheet')) {
            VelocityMeterView({
              isDarkMode: this.isDarkMode,
              language: this.language,
              velocity: this.playback.activeVelocity,
              compact: this.metrics.isCompactHeight,
              languageStore: this.languageStore
            })
          }

          Blank()

          if (this.settings.showLyricsBar && this.playback.leadMelodyNotes.length > 0 && this.song !== undefined) {
            SolfegeRibbonView({
              isDarkMode: this.isDarkMode,
              language: this.language,
              songId: this.song.id,
              currentBeat: this.playback.currentBeat,
              beatsPerMeasure: this.playback.beatsPerMeasure,
              pickupBeats: this.song.pickupBeats,
              solfegeSystem: this.settings.solfegeSystem,
              compact: this.metrics.isCompactHeight,
              leadMelodyNotes: this.playback.leadMelodyNotes,
              languageStore: this.languageStore,
              onChangeSolfegeSystem: (s: UiSolfegeSystem) => this.onChangeSolfegeSystem(s),
              onHideBar: () => this.onChangeShowLyricsBar(false)
            })
          } else if (!this.settings.showLyricsBar && this.playback.leadMelodyNotes.length > 0) {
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

          Blank()

          if (this.playback.cameraAdjusted) {
            this.resetCameraPill(false)
          }
        }
        .width('100%')
        .alignItems(VerticalAlign.Center)
      }
    }
    .width('100%')
    .padding({
      left: this.metrics.safeAreaInsets.left + this.metrics.hudLeadingPadding,
      right: this.metrics.safeAreaInsets.right + this.metrics.hudTrailingPadding,
      top: this.metrics.isCompactHeight ? 2 : 8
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

      // 2. Stage Workspace (supports full Waterfall, Sheet split-screen, and Foldable Tabletop hinge split)
      Column({ space: 0 }) {
        // Upper pane: 3D stage (full screen in Waterfall, upper pane in Sheet split / tabletop)
        Stack({ alignContent: Alignment.Top }) {
          this.stage3dBuilder()
          this.stageOverlays()
        }
        .width('100%')
        .layoutWeight(this.upperStageHeight() === undefined ? 1 : 0)
        .height(this.upperStageHeight() === undefined ? undefined : this.upperStageHeight())
        .clip(true)
        .id('visualizer.stage3dPane')

        // Hinge/crease spacer when device is half-folded in tabletop posture
        if (this.metrics.isHalfFoldedTabletop && this.tabletopGapHeight() > 0) {
          Row()
            .width('100%')
            .height(this.tabletopGapHeight())
            .backgroundColor(this.theme().background)
            .id('visualizer.tabletopHingeGap')
        }

        // Lower pane: Sheet music (snaps cleanly below tabletop hinge split when half-folded)
        if (this.settings.mode === 'sheet' || (this.metrics.isHalfFoldedTabletop && this.upperStageHeight() !== undefined)) {
          Column() {
            this.sheetMusicBuilder()
          }
          .width('100%')
          .height(this.computedSheetHeight())
          .backgroundColor(this.theme().isDark ? '#11151E' : this.theme().paperBackground)
          .border({
            width: { top: 1 },
            color: this.theme().isDark ? '#47D4AF5A' : '#57D4AF5A'
          })
          .clip(true)
          .id('visualizer.sheetPane')
        }
      }
      .width('100%')
      .layoutWeight(1)
      .backgroundColor(this.theme().isDark ? '#090C14' : '#E6EAF2')
      .onAreaChange((_oldVal, newVal) => {
        this.stageHeightVp = Math.max(120, Number(newVal.height));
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
        onChangeCameraPreset: (preset: UiCameraPreset) => this.onChangeCameraPreset(preset)
      })
    }
    .width('100%')
    .height('100%')
    .backgroundColor(this.theme().background)
    .id('visualizerView')
  }
}
