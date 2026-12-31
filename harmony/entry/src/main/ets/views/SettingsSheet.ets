import { AppLanguage, AppLanguageStore, getLanguageNativeName } from '../app/AppLanguage';
import { PianoTheme, resolvePianoTheme, SELECTION_GRADIENT_START } from '../app/Theme';
import { LanguageMenu } from './LanguageMenu';
import {
  UiCameraPreset,
  UiFrameRateMode,
  UiKeyLabelMode,
  UiLibraryInfo,
  UiNoteBadgeMode,
  UiSettingsPreset,
  UiSolfegeSystem,
  UiSourceRecord,
  UiVisualizerSettings,
  UiVocalMode,
  formatFileSize,
  makeSingleArgMap,
  makeTwoArgMap
} from './UiContracts';
import { UiIcon } from './UiIcons';

@Component
export struct SettingsSheet {
  @Prop isDarkMode: boolean = true;
  @Prop language: AppLanguage = AppLanguage.SimplifiedChinese;
  @Prop appVersion: string = '1.0.0';
  @Prop cameraAdjusted: boolean = false;
  @Prop samplesLoaded: number = 30;
  @Prop samplesTotal: number = 30;
  @Prop dynamicSongCount: number = 0;
  languageStore: AppLanguageStore = new AppLanguageStore();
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
  @Prop libraryInfo: UiLibraryInfo | undefined = undefined;

  onDismiss: () => void = () => {};
  onChangeLanguage: (lang: AppLanguage) => void = () => {};
  onApplyPreset: (preset: UiSettingsPreset) => void = () => {};
  onResetDefaults: () => void = () => {};
  onChangeCameraPreset: (preset: UiCameraPreset) => void = () => {};
  onResetCamera: () => void = () => {};
  onChangeShowHands: (enabled: boolean) => void = () => {};
  onChangeShowPedal: (enabled: boolean) => void = () => {};
  onChangeShowDynamics: (enabled: boolean) => void = () => {};
  onChangeFallSpeed: (speed: number) => void = () => {};
  onChangeNoteBadgeMode: (mode: UiNoteBadgeMode) => void = () => {};
  onChangeKeyLabelMode: (mode: UiKeyLabelMode) => void = () => {};
  onChangeFrameRateMode: (mode: UiFrameRateMode) => void = () => {};
  onChangeShowLyricsBar: (enabled: boolean) => void = () => {};
  onChangeSolfegeSystem: (system: UiSolfegeSystem) => void = () => {};
  onChangeVocalMode: (mode: UiVocalMode) => void = () => {};
  onChangeVocalVolume: (vol: number) => void = () => {};
  onChangeMasterVolume: (vol: number) => void = () => {};
  onChangeMetronome: (enabled: boolean) => void = () => {};
  onOpenLibraryManager: () => void = () => {};

  @State private showCredits: boolean = false;

  private theme(): PianoTheme {
    return resolvePianoTheme(this.isDarkMode);
  }

  private canReset(): boolean {
    return this.cameraAdjusted || this.settings.canResetDefaults;
  }

  private sourceRecords(): UiSourceRecord[] {
    return this.libraryInfo?.sources ?? [];
  }

  private displaySongCount(): number {
    return this.libraryInfo !== undefined ? this.libraryInfo.songCount : this.dynamicSongCount;
  }

  @Builder
  private sectionHeader(title: string) {
    Text(title)
      .fontSize(12)
      .fontWeight(FontWeight.Bold)
      .fontColor(this.theme().gold)
      .width('100%')
  }

  @Builder
  private toggleRow(title: string, subtitle: string, checked: boolean, id: string, onChange: (v: boolean) => void) {
    Row({ space: 10 }) {
      Column({ space: 2 }) {
        Text(title)
          .fontSize(13.5)
          .fontWeight(FontWeight.Medium)
          .fontColor(this.theme().textPrimary)
        if (subtitle.length > 0) {
          Text(subtitle)
            .fontSize(11)
            .fontColor(this.theme().textMuted)
        }
      }
      .alignItems(HorizontalAlign.Start)
      .layoutWeight(1)

      Toggle({ type: ToggleType.Switch, isOn: checked })
        .selectedColor(this.theme().gold)
        .switchPointColor('#FFFFFF')
        .id(id)
        .onChange((isOn: boolean) => onChange(isOn))
    }
    .width('100%')
    .alignItems(VerticalAlign.Center)
  }

  @Builder
  private sliderRow(
    title: string,
    valueText: string,
    value: number,
    min: number,
    max: number,
    step: number,
    id: string,
    onChange: (v: number) => void
  ) {
    Column({ space: 4 }) {
      Row() {
        Text(title)
          .fontSize(13)
          .fontWeight(FontWeight.Medium)
          .fontColor(this.theme().textPrimary)
          .layoutWeight(1)
        Text(valueText)
          .fontSize(12)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.theme().goldBright)
      }
      .width('100%')

      Slider({ value: value, min: min, max: max, step: step, style: SliderStyle.OutSet })
        .width('100%')
        .blockColor(this.theme().goldBright)
        .selectedColor(this.theme().gold)
        .trackColor(this.theme().borderHairline)
        .id(id)
        .onChange((v: number) => onChange(v))
    }
    .width('100%')
  }

  build() {
    Column({ space: 0 }) {
      // Header bar
      Row({ space: 10 }) {
        Button({ type: ButtonType.Normal }) {
          UiIcon({ iconName: 'close', iconSize: 16, iconColor: this.theme().textSecondary, strokeWidth: 2 })
        }
        .width(32)
        .height(32)
        .padding(0)
        .backgroundColor(this.theme().surface)
        .border({ width: 0.8, color: this.theme().borderHairline, radius: 16 })
        .id('settings.closeBtn')
        .accessibilityText(this.languageStore.text(this.language, 'ui.settingsDrawer.closeAria'))
        .onClick(() => this.onDismiss())

        Text(this.languageStore.text(this.language, 'ui.settingsDrawer.title'))
          .fontSize(17)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.theme().textPrimary)
          .layoutWeight(1)
      }
      .width('100%')
      .padding({ left: 16, right: 16, top: 14, bottom: 10 })
      .border({ width: { bottom: 0.8 }, color: this.theme().borderHairline })

      Scroll() {
        Column({ space: 14 }) {
          // Clean inline language row matching iOS
          Row({ space: 10 }) {
            Text(this.languageStore.text(this.language, 'ui.common.langSelectLabel'))
              .fontSize(13.5)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.theme().textPrimary)
              .layoutWeight(1)
            Text(getLanguageNativeName(this.language))
              .fontSize(12.5)
              .fontColor(this.theme().textSecondary)
            LanguageMenu({
              isDarkMode: this.isDarkMode,
              language: this.language,
              buttonSize: 30,
              controlId: 'settings.languageMenu',
              languageStore: this.languageStore,
              onSelectLanguage: (lang: AppLanguage) => this.onChangeLanguage(lang)
            })
          }
          .width('100%')
          .padding({ left: 2, right: 2, top: 2, bottom: 2 })

          // 3 Presets + Reset defaults
          Column({ space: 8 }) {
            Row() {
              Text(this.languageStore.text(this.language, 'ui.settingsDrawer.sectionPresets'))
                .fontSize(12)
                .fontWeight(FontWeight.Bold)
                .fontColor(this.theme().gold)
                .layoutWeight(1)
              Button({ type: ButtonType.Normal }) {
                Row({ space: 4 }) {
                  UiIcon({
                    iconName: 'restart',
                    iconSize: 12,
                    iconColor: this.canReset() ? this.theme().goldBright : this.theme().textMuted
                  })
                  Text(this.languageStore.text(this.language, 'ui.settingsDrawer.resetDefaultsBtn'))
                    .fontSize(11.5)
                    .fontWeight(FontWeight.Bold)
                    .fontColor(this.canReset() ? this.theme().goldBright : this.theme().textMuted)
                }
              }
              .height(28)
              .padding({ left: 10, right: 10 })
              .backgroundColor(this.canReset() ? this.theme().goldSoft : Color.Transparent)
              .borderRadius(999)
              .enabled(this.canReset())
              .id('settings.resetDefaultsBtn')
              .onClick(() => {
                this.onResetDefaults();
                this.onResetCamera();
              })
            }
            .width('100%')

            // [3] Wrap choices at button boundaries to preserve their translated text.
            Flex({ wrap: FlexWrap.Wrap }) {
              ForEach(['concert', 'practice', 'sightRead'] as UiSettingsPreset[], (preset: UiSettingsPreset) => {
                Button({ type: ButtonType.Normal }) {
                  Text(this.languageStore.text(this.language, `ui.settingsDrawer.presetChoices.${preset}.label`))
                    .fontSize(13)
                    .fontWeight(this.settings.activePreset === preset ? FontWeight.Bold : FontWeight.Medium)
                    .fontColor(this.settings.activePreset === preset ? '#0A0C12' : this.theme().textSecondary)
                    .maxLines(1)
                }
                .flexGrow(1)
                .flexShrink(0)
                .margin(2)
                .padding({ left: 7, right: 7 })
                .height(34)
                .backgroundColor(this.settings.activePreset === preset ? SELECTION_GRADIENT_START : Color.Transparent)
                .borderRadius(9)
                .id(`settings.preset.${preset}`)
                .onClick(() => {
                  this.onApplyPreset(preset);
                  this.onResetCamera();
                })
              }, (preset: UiSettingsPreset) => preset)
            }
            .width('100%')
            .padding(4)
            .backgroundColor(this.theme().surface)
            .border({ width: 0.8, color: this.theme().borderHairline, radius: 12 })
          }
          .width('100%')

          // Stage & Camera section
          Column({ space: 11 }) {
            this.sectionHeader(this.languageStore.text(this.language, 'ui.settingsDrawer.sectionStage'))

            Flex({ wrap: FlexWrap.Wrap }) {
              ForEach(['classic', 'performer', 'cinematic'] as UiCameraPreset[], (preset: UiCameraPreset) => {
                Button({ type: ButtonType.Normal }) {
                  Text(this.languageStore.text(this.language, `ui.settingsDrawer.cameraChoices.${preset}.label`))
                    .fontSize(12.5)
                    .fontWeight(this.settings.cameraPreset === preset ? FontWeight.Bold : FontWeight.Medium)
                    .fontColor(this.settings.cameraPreset === preset ? '#0A0C12' : this.theme().textSecondary)
                    .maxLines(1)
                }
                .flexGrow(1)
                .flexShrink(0)
                .margin(2)
                .padding({ left: 7, right: 7 })
                .height(32)
                .backgroundColor(this.settings.cameraPreset === preset ? SELECTION_GRADIENT_START : Color.Transparent)
                .borderRadius(8)
                .id(`settings.camera.${preset}`)
                .onClick(() => {
                  this.onChangeCameraPreset(preset);
                  this.onResetCamera();
                })
              }, (preset: UiCameraPreset) => preset)
            }
            .width('100%')
            .padding(3)
            .backgroundColor(this.theme().isDark ? '#5C000000' : '#0F000000')
            .border({ width: 0.8, color: this.theme().borderHairline, radius: 10 })

            this.toggleRow(
              this.languageStore.text(this.language, 'ui.settingsDrawer.handsLabel'),
              this.languageStore.text(this.language, 'ui.settingsDrawer.handsDesc'),
              this.settings.showHands,
              'settings.showHands',
              (v: boolean) => this.onChangeShowHands(v)
            )
            this.sliderRow(
              this.languageStore.text(this.language, 'ui.settingsDrawer.fallRate'),
              `${this.settings.fallSpeed.toFixed(1)}×`,
              this.settings.fallSpeed,
              0.5,
              2.0,
              0.1,
              'settings.fallSpeed',
              (v: number) => this.onChangeFallSpeed(v)
            )

            // Reset Camera button inside Stage card matching iOS
            Button({ type: ButtonType.Normal }) {
              Row({ space: 6 }) {
                UiIcon({ iconName: 'restart', iconSize: 13, iconColor: this.theme().goldBright })
                Text(this.languageStore.text(this.language, 'ui.settingsDrawer.cameraResetBtn'))
                  .fontSize(12.5)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().goldBright)
                  .maxLines(1)
              }
            }
            .width('100%')
            .height(34)
            .backgroundColor(this.theme().goldSoft)
            .border({ width: 0.8, color: this.theme().borderGold, radius: 10 })
            .id('settings.resetCameraBtn')
            .onClick(() => this.onResetCamera())
          }
          .width('100%')
          .padding(14)
          .backgroundColor(this.theme().surface)
          .border({ width: 0.8, color: this.theme().borderHairline, radius: 14 })

          // Notation & display section (with wrapping segmented badges + Pedal & Dynamics)
          Column({ space: 10 }) {
            this.sectionHeader(this.languageStore.text(this.language, 'ui.settingsDrawer.sectionNotation'))

            Flex({ wrap: FlexWrap.Wrap }) {
              ForEach(['finger', 'solfege', 'note', 'jianpu', 'none'] as UiNoteBadgeMode[], (mode: UiNoteBadgeMode) => {
                Button({ type: ButtonType.Normal }) {
                  Text(
                    mode === 'finger'
                      ? this.languageStore.text(this.language, 'ui.controlBar.badgeFinger')
                      : (mode === 'solfege'
                        ? this.languageStore.text(this.language, 'ui.controlBar.badgeSolfege')
                        : (mode === 'note'
                          ? this.languageStore.text(this.language, 'ui.controlBar.badgeNote')
                          : (mode === 'jianpu'
                            ? this.languageStore.text(this.language, 'ui.controlBar.badgeJianpu')
                            : this.languageStore.text(this.language, 'ui.controlBar.badgeOff'))))
                  )
                    .fontSize(11)
                    .fontWeight(this.settings.noteBadgeMode === mode ? FontWeight.Bold : FontWeight.Medium)
                    .fontColor(this.settings.noteBadgeMode === mode ? '#0A0C12' : this.theme().textSecondary)
                    .maxLines(1)
                }
                .flexGrow(1)
                .flexShrink(0)
                .margin(2)
                .height(30)
                .padding({ left: 3, right: 3 })
                .backgroundColor(this.settings.noteBadgeMode === mode ? SELECTION_GRADIENT_START : Color.Transparent)
                .borderRadius(8)
                .id(`settings.badge.${mode}`)
                .onClick(() => this.onChangeNoteBadgeMode(mode))
              }, (mode: UiNoteBadgeMode) => mode)
            }
            .width('100%')
            .padding(3)
            .backgroundColor(this.theme().isDark ? '#5C000000' : '#0F000000')
            .border({ width: 0.8, color: this.theme().borderHairline, radius: 10 })

            Flex({ wrap: FlexWrap.Wrap }) {
              ForEach(['note', 'solfege', 'none'] as UiKeyLabelMode[], (mode: UiKeyLabelMode) => {
                Button({ type: ButtonType.Normal }) {
                  Text(this.languageStore.text(this.language, `ui.settingsDrawer.keyLabelChoices.${mode}.label`))
                    .fontSize(11.5)
                    .fontWeight(this.settings.keyLabelMode === mode ? FontWeight.Bold : FontWeight.Medium)
                    .fontColor(this.settings.keyLabelMode === mode ? '#0A0C12' : this.theme().textSecondary)
                    .maxLines(1)
                }
                .flexGrow(1)
                .flexShrink(0)
                .margin(2)
                .padding({ left: 7, right: 7 })
                .height(30)
                .backgroundColor(this.settings.keyLabelMode === mode ? SELECTION_GRADIENT_START : Color.Transparent)
                .borderRadius(8)
                .id(`settings.keyLabel.${mode}`)
                .onClick(() => this.onChangeKeyLabelMode(mode))
              }, (mode: UiKeyLabelMode) => mode)
            }
            .width('100%')
            .padding(3)
            .backgroundColor(this.theme().isDark ? '#5C000000' : '#0F000000')
            .border({ width: 0.8, color: this.theme().borderHairline, radius: 10 })

            this.toggleRow(
              this.languageStore.text(this.language, 'ui.common.sustainPedal'),
              this.languageStore.text(this.language, 'ui.settingsDrawer.pedalDesc'),
              this.settings.showPedal,
              'settings.showPedal',
              (v: boolean) => this.onChangeShowPedal(v)
            )
            this.toggleRow(
              this.languageStore.text(this.language, 'ui.settingsDrawer.dynamicsLabel'),
              this.languageStore.text(this.language, 'ui.settingsDrawer.dynamicsDesc'),
              this.settings.showDynamics,
              'settings.showDynamics',
              (v: boolean) => this.onChangeShowDynamics(v)
            )
          }
          .width('100%')
          .padding(14)
          .backgroundColor(this.theme().surface)
          .border({ width: 0.8, color: this.theme().borderHairline, radius: 14 })

          // Solfège & vocal section
          Column({ space: 10 }) {
            this.sectionHeader(this.languageStore.text(this.language, 'ui.settingsDrawer.sectionVocalLyrics'))

            this.toggleRow(
              this.languageStore.text(this.language, 'ui.settingsDrawer.showLyricsBarLabel'),
              this.languageStore.text(this.language, 'ui.settingsDrawer.showLyricsBarDesc'),
              this.settings.showLyricsBar,
              'settings.showLyricsBar',
              (v: boolean) => this.onChangeShowLyricsBar(v)
            )

            Flex({ wrap: FlexWrap.Wrap }) {
              ForEach(['fixed', 'movable'] as UiSolfegeSystem[], (sys: UiSolfegeSystem) => {
                Button({ type: ButtonType.Normal }) {
                  Text(
                    sys === 'fixed'
                      ? this.languageStore.text(this.language, 'ui.settingsDrawer.fixedDoOption')
                      : this.languageStore.text(this.language, 'ui.settingsDrawer.movableDoOption')
                  )
                    .fontSize(12)
                    .fontWeight(this.settings.solfegeSystem === sys ? FontWeight.Bold : FontWeight.Medium)
                    .fontColor(this.settings.solfegeSystem === sys ? '#0A0C12' : this.theme().textSecondary)
                }
                .flexGrow(1)
                .flexShrink(0)
                .margin(2)
                .padding({ left: 7, right: 7 })
                .height(30)
                .backgroundColor(this.settings.solfegeSystem === sys ? SELECTION_GRADIENT_START : Color.Transparent)
                .borderRadius(8)
                .onClick(() => this.onChangeSolfegeSystem(sys))
              }, (sys: UiSolfegeSystem) => sys)
            }
            .width('100%')
            .padding(3)
            .backgroundColor(this.theme().isDark ? '#5C000000' : '#0F000000')
            .border({ width: 0.8, color: this.theme().borderHairline, radius: 10 })

            Flex({ wrap: FlexWrap.Wrap }) {
              ForEach(['off', 'fixed', 'movable'] as UiVocalMode[], (mode: UiVocalMode) => {
                Button({ type: ButtonType.Normal }) {
                  Text(
                    mode === 'off'
                      ? this.languageStore.text(this.language, 'ui.common.off')
                      : (mode === 'fixed'
                        ? this.languageStore.text(this.language, 'ui.settingsDrawer.fixedDoOption')
                        : this.languageStore.text(this.language, 'ui.settingsDrawer.movableDoOption'))
                  )
                    .fontSize(12)
                    .fontWeight(this.settings.vocalMode === mode ? FontWeight.Bold : FontWeight.Medium)
                    .fontColor(this.settings.vocalMode === mode ? '#0A0C12' : this.theme().textSecondary)
                }
                .flexGrow(1)
                .flexShrink(0)
                .margin(2)
                .padding({ left: 7, right: 7 })
                .height(30)
                .backgroundColor(this.settings.vocalMode === mode ? SELECTION_GRADIENT_START : Color.Transparent)
                .borderRadius(8)
                .onClick(() => this.onChangeVocalMode(mode))
              }, (mode: UiVocalMode) => mode)
            }
            .width('100%')
            .padding(3)
            .backgroundColor(this.theme().isDark ? '#5C000000' : '#0F000000')
            .border({ width: 0.8, color: this.theme().borderHairline, radius: 10 })

            if (this.settings.vocalMode !== 'off') {
              this.sliderRow(
                this.languageStore.text(this.language, 'ui.settingsDrawer.vocalVolumeLabel'),
                `${Math.round(this.settings.vocalVolume * 100)}%`,
                this.settings.vocalVolume,
                0,
                1,
                0.05,
                'settings.vocalVolume',
                (v: number) => this.onChangeVocalVolume(v)
              )
            }
          }
          .width('100%')
          .padding(14)
          .backgroundColor(this.theme().surface)
          .border({ width: 0.8, color: this.theme().borderHairline, radius: 14 })

          // Audio engine section
          Column({ space: 10 }) {
            this.sectionHeader(this.languageStore.text(this.language, 'ui.settingsDrawer.sectionAudio'))

            Row() {
              Text(this.languageStore.text(this.language, 'ui.settingsDrawer.engineModeLabel'))
                .fontSize(13)
                .fontColor(this.theme().textPrimary)
                .layoutWeight(1)
              Text(
                this.samplesLoaded >= this.samplesTotal
                  ? this.languageStore.text(this.language, 'ui.settingsDrawer.engineSalamander')
                  : this.languageStore.text(
                    this.language,
                    'ui.settingsDrawer.engineLoading',
                    makeTwoArgMap('loaded', `${this.samplesLoaded}`, 'total', `${this.samplesTotal}`)
                  )
              )
                .fontSize(12)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.theme().emerald)
                .layoutWeight(1)
                .textAlign(TextAlign.End)
            }
            .width('100%')

            this.sliderRow(
              this.languageStore.text(this.language, 'ui.settingsDrawer.masterVolumeLabel'),
              `${Math.round(this.settings.masterVolume * 100)}%`,
              this.settings.masterVolume,
              0,
              1,
              0.02,
              'settings.masterVolume',
              (v: number) => this.onChangeMasterVolume(v)
            )

            this.toggleRow(
              this.languageStore.text(this.language, 'ui.settingsDrawer.metronomeLabel'),
              this.languageStore.text(this.language, 'ui.settingsDrawer.metronomeDesc'),
              this.settings.metronomeEnabled,
              'settings.metronome',
              (v: boolean) => this.onChangeMetronome(v)
            )
          }
          .width('100%')
          .padding(14)
          .backgroundColor(this.theme().surface)
          .border({ width: 0.8, color: this.theme().borderHairline, radius: 14 })

          // Library Manager card with live badge / name / size matching iOS
          Column({ space: 10 }) {
            Row({ space: 8 }) {
              Text(
                (this.libraryInfo?.isExternalLibrary ?? false)
                  ? this.languageStore.text(this.language, 'native.externalLibrary')
                  : this.languageStore.text(this.language, 'native.builtInLibrary')
              )
                .fontSize(10.5)
                .fontWeight(FontWeight.Bold)
                .fontColor((this.libraryInfo?.isExternalLibrary ?? false) ? this.theme().goldBright : this.theme().emerald)
                .padding({ left: 8, right: 8, top: 2.5, bottom: 2.5 })
                .backgroundColor((this.libraryInfo?.isExternalLibrary ?? false) ? this.theme().goldSoft : '#2434D399')
                .border({
                  width: 0.7,
                  color: (this.libraryInfo?.isExternalLibrary ?? false) ? this.theme().borderGold : this.theme().emerald,
                  radius: 999
                })

              Text(
                this.libraryInfo !== undefined && this.libraryInfo.name.length > 0
                  ? this.libraryInfo.name
                  : this.languageStore.text(this.language, 'native.builtInLibrary')
              )
                .fontSize(13.5)
                .fontWeight(FontWeight.Bold)
                .fontColor(this.theme().textPrimary)
                .maxLines(1)
                .textOverflow({ overflow: TextOverflow.Ellipsis })
                .layoutWeight(1)
            }
            .width('100%')
            .alignItems(VerticalAlign.Center)

            Row({ space: 8 }) {
              Text(
                this.languageStore.text(
                  this.language,
                  'ui.home.songCountSuffix',
                  makeSingleArgMap('count', `${this.displaySongCount()}`)
                )
              )
                .fontSize(11.5)
                .fontColor(this.theme().textSecondary)

              if (this.libraryInfo !== undefined && this.libraryInfo.fileSizeBytes > 0) {
                Text('·').fontSize(11.5).fontColor(this.theme().textMuted)
                Text(formatFileSize(this.libraryInfo.fileSizeBytes))
                  .fontSize(11.5)
                  .fontColor(this.theme().textMuted)
              }
              Blank()
            }
            .width('100%')

            Button({ type: ButtonType.Normal }) {
              Row({ space: 6 }) {
                UiIcon({ iconName: 'library', iconSize: 14, iconColor: this.theme().goldBright })
                Text(this.languageStore.text(this.language, 'native.manageLibrary'))
                  .fontSize(13)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().goldBright)
                  .layoutWeight(1)
                UiIcon({ iconName: 'chevronRight', iconSize: 13, iconColor: this.theme().goldBright })
              }
              .width('100%')
            }
            .width('100%')
            .constraintSize({ minHeight: 36 })
            .padding({ left: 12, right: 12, top: 6, bottom: 6 })
            .backgroundColor(this.theme().goldSoft)
            .border({ width: 0.8, color: this.theme().borderGold, radius: 10 })
            .id('settings.openLibraryManagerBtn')
            .onClick(() => this.onOpenLibraryManager())
          }
          .width('100%')
          .padding(14)
          .backgroundColor(this.theme().surface)
          .border({ width: 0.8, color: this.theme().borderHairline, radius: 14 })

          // Collapsible open-source & attribution credits (dynamic from active library sources table)
          Column({ space: 10 }) {
            Row({ space: 8 }) {
              Column({ space: 2 }) {
                Text(this.languageStore.text(this.language, 'ui.credits.sectionTitle'))
                  .fontSize(13)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().gold)
                Text(
                  this.sourceRecords().length > 0
                    ? this.languageStore.text(
                      this.language,
                      'native.creditSourcesSummary',
                      makeSingleArgMap('p0', `${this.sourceRecords().length}`)
                    )
                    : this.languageStore.text(this.language, 'ui.credits.thirdPartySummary')
                )
                  .fontSize(11)
                  .fontColor(this.theme().textMuted)
              }
              .alignItems(HorizontalAlign.Start)
              .layoutWeight(1)

              UiIcon({
                iconName: this.showCredits ? 'chevronDown' : 'chevronRight',
                iconSize: 14,
                iconColor: this.theme().goldBright
              })
            }
            .width('100%')
            .id('settings.creditsToggle')
            .onClick(() => {
              this.showCredits = !this.showCredits;
            })

            if (this.showCredits) {
              Column({ space: 8 }) {
                Text(this.languageStore.text(this.language, 'ui.settingsDrawer.creditAppDesc'))
                  .fontSize(11.5)
                  .fontColor(this.theme().textSecondary)
                Text(this.languageStore.text(this.language, 'ui.settingsDrawer.creditSalamanderDesc'))
                  .fontSize(11.5)
                  .fontColor(this.theme().textSecondary)
                Text(this.languageStore.text(this.language, 'ui.settingsDrawer.creditSolfegeDesc'))
                  .fontSize(11.5)
                  .fontColor(this.theme().textSecondary)
                Text(this.languageStore.text(this.language, 'ui.settingsDrawer.creditHandsDesc'))
                  .fontSize(11.5)
                  .fontColor(this.theme().textSecondary)

                if (this.sourceRecords().length > 0) {
                  Divider().color(this.theme().borderHairline)
                  Text(this.languageStore.text(this.language, 'native.scoreSourcesHeading'))
                    .fontSize(11.5)
                    .fontWeight(FontWeight.Bold)
                    .fontColor(this.theme().textPrimary)

                  ForEach(this.sourceRecords(), (src: UiSourceRecord) => {
                    Row({ space: 8 }) {
                      Column({ space: 1 }) {
                        Text(src.label.length > 0 ? src.label : src.repo)
                          .fontSize(11.5)
                          .fontWeight(FontWeight.Medium)
                          .fontColor(this.theme().textPrimary)
                        if (src.license.length > 0) {
                          Text(src.license)
                            .fontSize(10)
                            .fontColor(this.theme().textMuted)
                        }
                      }
                      .alignItems(HorizontalAlign.Start)
                      .layoutWeight(1)

                      Text(
                        this.languageStore.text(
                          this.language,
                          'ui.credits.songCountChip',
                          makeSingleArgMap('count', `${src.songCount}`)
                        )
                      )
                        .fontSize(10.5)
                        .fontWeight(FontWeight.Bold)
                        .fontColor(this.theme().goldBright)
                    }
                    .width('100%')
                  }, (src: UiSourceRecord) => src.repo)
                } else {
                  Text(this.languageStore.text(this.language, 'native.missingAttribution'))
                    .fontSize(11.5)
                    .fontColor(this.theme().textMuted)
                }
              }
              .width('100%')
              .alignItems(HorizontalAlign.Start)
            }
          }
          .width('100%')
          .padding(14)
          .backgroundColor(this.theme().surface)
          .border({ width: 0.8, color: this.theme().borderHairline, radius: 14 })

          // App version always visible outside collapsed credits
          Text(
            this.languageStore.text(
              this.language,
              'ui.common.versionTitle',
              makeSingleArgMap('version', this.appVersion.startsWith('v') ? this.appVersion : `v${this.appVersion}`)
            )
          )
            .fontSize(11)
            .fontColor(this.theme().textMuted)
            .width('100%')
            .textAlign(TextAlign.Center)
            .padding({ top: 2 })
        }
        .width('100%')
        .padding({ left: 16, right: 16, top: 14, bottom: 28 })
      }
      .layoutWeight(1)
      .scrollBar(BarState.Off)
    }
    .width('100%')
    .height('100%')
    .backgroundColor(this.theme().background)
    .id('settingsSheet')
  }
}
