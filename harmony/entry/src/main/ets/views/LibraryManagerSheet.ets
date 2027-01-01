import { AppLanguage, AppLanguageStore } from '../app/AppLanguage';
import { PianoTheme, resolvePianoTheme, SELECTION_GRADIENT_START } from '../app/Theme';
import {
  UiCategoryItem,
  UiLibraryImportMode,
  UiLibraryInfo,
  UiPackRecord,
  UiSongItem,
  formatFileSize,
  makeSingleArgMap
} from './UiContracts';
import { UiIcon } from './UiIcons';

@Component
export struct LibraryManagerSheet {
  @Prop isDarkMode: boolean = true;
  @Prop language: AppLanguage = AppLanguage.SimplifiedChinese;
  @Prop isBusy: boolean = false;
  @Prop errorBanner: string = '';
  @Prop statusBanner: string = '';
  @Prop fallbackSongCount: number = 0;
  languageStore: AppLanguageStore = new AppLanguageStore();
  @Prop libraryInfo: UiLibraryInfo | undefined = undefined;
  @Prop categories: UiCategoryItem[] = [];
  @Prop importedEntries: UiSongItem[] = [];

  onDismiss: () => void = () => {};
  onDismissBanner: (isError: boolean) => void = () => {};
  onImportLibrary: (mode: UiLibraryImportMode) => void = () => {};
  onExportLibrary: () => void = () => {};
  onImportMidi: () => void = () => {};
  onDeleteImportedMidi: (songId: string) => void = () => {};
  onResetToBuiltIn: () => void = () => {};

  @State private selectedMode: UiLibraryImportMode = 'auto';
  @State private showImportGuide: boolean = false;
  @State private showResetConfirm: boolean = false;

  private theme(): PianoTheme {
    return resolvePianoTheme(this.isDarkMode);
  }

  private songCount(): number {
    return this.libraryInfo !== undefined ? this.libraryInfo.songCount : this.fallbackSongCount;
  }

  private isExternal(): boolean {
    return this.libraryInfo?.isExternalLibrary ?? false;
  }

  private nonZeroCategories(): UiCategoryItem[] {
    const out: UiCategoryItem[] = [];
    for (let i = 0; i < this.categories.length; i++) {
      const cat = this.categories[i];
      if (cat.id !== 'all' && cat.count > 0) {
        out.push(cat);
      }
    }
    return out;
  }

  private formatVersion(raw: string): string {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return '';
    }
    return (trimmed.startsWith('v') || trimmed.startsWith('V')) ? trimmed : `v${trimmed}`;
  }

  private formatBuiltAtDate(raw: string): string {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return '';
    }
    const isoMatch = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
    if (isoMatch !== null) {
      return isoMatch[1];
    }
    const parsed = Date.parse(trimmed);
    if (Number.isFinite(parsed)) {
      const d = new Date(parsed);
      const y = d.getFullYear();
      const m = `${d.getMonth() + 1}`.padStart(2, '0');
      const day = `${d.getDate()}`.padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
    return trimmed;
  }

  private installedPacks(): UiPackRecord[] {
    return this.libraryInfo?.packs ?? [];
  }

  @Builder
  private statTile(label: string, value: string) {
    Column({ space: 4 }) {
      Text(label)
        .fontSize(10.5)
        .fontWeight(FontWeight.Medium)
        .fontColor(this.theme().textMuted)
      Text(value)
        .fontSize(14)
        .fontWeight(FontWeight.Bold)
        .fontColor(this.theme().textPrimary)
        .wordBreak(WordBreak.BREAK_ALL)
    }
    .layoutWeight(1)
    .alignItems(HorizontalAlign.Start)
    .padding(10)
    .backgroundColor(this.theme().surfaceHover)
    .border({ width: 0.7, color: this.theme().borderHairline, radius: 10 })
  }

  private modeLabel(mode: UiLibraryImportMode): string {
    if (mode === 'merge') {
      return this.languageStore.text(this.language, 'native.mergeLibrary');
    }
    if (mode === 'replace') {
      return this.languageStore.text(this.language, 'native.replaceLibrary');
    }
    return this.languageStore.text(this.language, 'native.autoImport');
  }

  private modeHint(mode: UiLibraryImportMode): string {
    if (mode === 'merge') {
      return this.languageStore.text(this.language, 'native.mergeLibraryHint');
    }
    if (mode === 'replace') {
      return this.languageStore.text(this.language, 'native.replaceLibraryHint');
    }
    return this.languageStore.text(this.language, 'native.autoImportHint');
  }

  build() {
    Stack({ alignContent: Alignment.Center }) {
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
          .id('libraryManager.closeBtn')
          .accessibilityText(this.languageStore.text(this.language, 'ui.common.dismiss'))
          .onClick(() => this.onDismiss())

          Text(this.languageStore.text(this.language, 'native.scoreLibrary'))
            .fontSize(17)
            .fontWeight(FontWeight.Bold)
            .fontColor(this.theme().textPrimary)
            .layoutWeight(1)

          if (this.isBusy) {
            LoadingProgress()
              .width(20)
              .height(20)
              .color(this.theme().goldBright)
          }
        }
        .width('100%')
        .padding({ left: 16, right: 16, top: 14, bottom: 10 })
        .border({ width: { bottom: 0.8 }, color: this.theme().borderHairline })

        Scroll() {
          Column({ space: 14 }) {
            if (this.errorBanner.length > 0) {
              Row({ space: 8 }) {
                UiIcon({ iconName: 'warning', iconSize: 14, iconColor: this.theme().rose })
                Text(this.errorBanner).fontSize(12).fontColor(this.theme().textPrimary).layoutWeight(1)
                Button({ type: ButtonType.Normal }) {
                  UiIcon({ iconName: 'close', iconSize: 11, iconColor: this.theme().textMuted })
                }
                .width(24)
                .height(24)
                .padding(0)
                .backgroundColor(Color.Transparent)
                .onClick(() => this.onDismissBanner(true))
              }
              .width('100%')
              .padding(12)
              .backgroundColor(this.theme().surface)
              .border({ width: 0.9, color: this.theme().rose, radius: 12 })
            }

            if (this.statusBanner.length > 0) {
              Row({ space: 8 }) {
                UiIcon({ iconName: 'check', iconSize: 14, iconColor: this.theme().emerald })
                Text(this.statusBanner).fontSize(12).fontColor(this.theme().textPrimary).layoutWeight(1)
                Button({ type: ButtonType.Normal }) {
                  UiIcon({ iconName: 'close', iconSize: 11, iconColor: this.theme().textMuted })
                }
                .width(24)
                .height(24)
                .padding(0)
                .backgroundColor(Color.Transparent)
                .onClick(() => this.onDismissBanner(false))
              }
              .width('100%')
              .padding(12)
              .backgroundColor(this.theme().surface)
              .border({ width: 0.9, color: this.theme().emerald, radius: 12 })
            }

            // Section 1: Current library status
            Column({ space: 10 }) {
              Text(this.languageStore.text(this.language, 'native.currentLibrary'))
                .fontSize(12)
                .fontWeight(FontWeight.Bold)
                .fontColor(this.theme().gold)

              Row() {
                Text(
                  this.isExternal()
                    ? this.languageStore.text(this.language, 'native.externalLibrary')
                    : this.languageStore.text(this.language, 'native.builtInLibrary')
                )
                  .fontSize(11)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.isExternal() ? this.theme().goldBright : this.theme().emerald)
                  .padding({ left: 9, right: 9, top: 3.5, bottom: 3.5 })
                  .backgroundColor(this.isExternal() ? this.theme().goldSoft : '#2434D399')
                  .border({
                    width: 0.8,
                    color: this.isExternal() ? this.theme().borderGold : this.theme().emerald,
                    radius: 999
                  })
                if (this.libraryInfo !== undefined && this.libraryInfo.version.length > 0) {
                  Text(this.formatVersion(this.libraryInfo.version))
                    .fontSize(11)
                    .fontColor(this.theme().textMuted)
                    .layoutWeight(1)
                    .textAlign(TextAlign.End)
                }
              }
              .width('100%')

              Text(
                this.libraryInfo !== undefined && this.libraryInfo.name.length > 0
                  ? this.libraryInfo.name
                  : this.languageStore.text(this.language, 'native.builtInLibrary')
              )
                .fontSize(18)
                .fontWeight(FontWeight.Bold)
                .fontColor(this.theme().textPrimary)

              if (this.libraryInfo !== undefined && this.libraryInfo.builtAt.length > 0) {
                Text(
                  this.languageStore.text(
                    this.language,
                    'native.libraryBuiltAt',
                    makeSingleArgMap('p0', this.formatBuiltAtDate(this.libraryInfo.builtAt))
                  )
                )
                  .fontSize(11)
                  .fontColor(this.theme().textMuted)
              }

              Row({ space: 8 }) {
                this.statTile(this.languageStore.text(this.language, 'native.pieces'), `${this.songCount()}`)
                this.statTile(
                  this.languageStore.text(this.language, 'native.librarySize'),
                  formatFileSize(this.libraryInfo?.fileSizeBytes ?? 0)
                )
                this.statTile(
                  this.languageStore.text(this.language, 'native.librarySchema'),
                  `V${this.libraryInfo?.schemaVersion ?? 2}`
                )
              }
              .width('100%')

              if (this.nonZeroCategories().length > 0) {
                Divider().color(this.theme().borderSubtle)
                Flex({ wrap: FlexWrap.Wrap }) {
                  ForEach(this.nonZeroCategories(), (cat: UiCategoryItem) => {
                    Row({ space: 4 }) {
                      Text(cat.badgeLabel)
                        .fontSize(11)
                        .fontColor(this.theme().textPrimary)
                      Text(`${cat.count}`)
                        .fontSize(10.5)
                        .fontWeight(FontWeight.Bold)
                        .fontColor(this.theme().goldBright)
                    }
                    .padding({ left: 8, right: 8, top: 4, bottom: 4 })
                    .margin({ right: 6, bottom: 6 })
                    .backgroundColor(this.theme().surfaceHover)
                    .borderRadius(999)
                  }, (cat: UiCategoryItem) => cat.id)
                }
              }

              if (this.installedPacks().length > 0) {
                Divider().color(this.theme().borderSubtle)
                Text(
                  this.languageStore.text(
                    this.language,
                    'native.installedPacks',
                    makeSingleArgMap('p0', `${this.installedPacks().length}`)
                  )
                )
                  .fontSize(11.5)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().gold)

                Column({ space: 5 }) {
                  ForEach(this.installedPacks(), (pack: UiPackRecord) => {
                    Row({ space: 8 }) {
                      Text(pack.name.length > 0 ? pack.name : pack.packId)
                        .fontSize(12)
                        .fontWeight(FontWeight.Medium)
                        .fontColor(this.theme().textPrimary)
                        .maxLines(1)
                        .textOverflow({ overflow: TextOverflow.Ellipsis })
                        .layoutWeight(1)
                      Text(`${pack.songCount}`)
                        .fontSize(11)
                        .fontWeight(FontWeight.Bold)
                        .fontColor(this.theme().goldBright)
                    }
                    .width('100%')
                  }, (pack: UiPackRecord) => pack.packId)
                }
                .width('100%')
              }
            }
            .width('100%')
            .alignItems(HorizontalAlign.Start)
            .padding(14)
            .backgroundColor(this.theme().surface)
            .border({ width: 0.9, color: this.theme().borderGold, radius: 14 })

            // Section 2: Import / Export .pianodb / .sqlite / .db
            Column({ space: 10 }) {
              Text(this.languageStore.text(this.language, 'native.importLibrary'))
                .fontSize(12)
                .fontWeight(FontWeight.Bold)
                .fontColor(this.theme().gold)

              Flex({ wrap: FlexWrap.Wrap }) {
                ForEach(['auto', 'merge', 'replace'] as UiLibraryImportMode[], (mode: UiLibraryImportMode) => {
                  Button({ type: ButtonType.Normal }) {
                    Text(this.modeLabel(mode))
                      .fontSize(12)
                      .fontWeight(this.selectedMode === mode ? FontWeight.Bold : FontWeight.Medium)
                      .fontColor(this.selectedMode === mode ? '#0A0C12' : this.theme().textSecondary)
                      .maxLines(1)
                  }
                  .flexGrow(1)
                  .flexShrink(0)
                  .margin(2)
                  .padding({ left: 7, right: 7 })
                  .height(32)
                  .backgroundColor(this.selectedMode === mode ? SELECTION_GRADIENT_START : Color.Transparent)
                  .borderRadius(8)
                  .id(`libraryManager.mode.${mode}`)
                  .onClick(() => {
                    this.selectedMode = mode;
                  })
                }, (mode: UiLibraryImportMode) => mode)
              }
              .width('100%')
              .padding(3)
              .backgroundColor(this.theme().isDark ? '#5C000000' : '#0F000000')
              .border({ width: 0.8, color: this.theme().borderHairline, radius: 10 })

              Text(this.modeHint(this.selectedMode))
                .fontSize(11.5)
                .fontColor(this.theme().textMuted)

              Button({ type: ButtonType.Normal }) {
                Row({ space: 6 }) {
                  UiIcon({ iconName: 'upload', iconSize: 14, iconColor: '#0A0C12' })
                  Text(this.languageStore.text(this.language, 'native.chooseLibrary'))
                    .fontSize(13)
                    .fontWeight(FontWeight.Bold)
                    .fontColor('#0A0C12')
                    .layoutWeight(1)
                    .textAlign(TextAlign.Center)
                }
              }
              .width('100%')
              .constraintSize({ minHeight: 40 })
              .padding({ left: 10, right: 10, top: 8, bottom: 8 })
              .backgroundColor(SELECTION_GRADIENT_START)
              .borderRadius(11)
              .enabled(!this.isBusy)
              .id('libraryManager.importLibraryBtn')
              .onClick(() => this.onImportLibrary(this.selectedMode))

              Button({ type: ButtonType.Normal }) {
                Row({ space: 6 }) {
                  UiIcon({ iconName: 'download', iconSize: 14, iconColor: this.theme().goldBright })
                  Text(this.languageStore.text(this.language, 'native.exportLibrary'))
                    .fontSize(13)
                    .fontWeight(FontWeight.Bold)
                    .fontColor(this.theme().goldBright)
                    .layoutWeight(1)
                    .textAlign(TextAlign.Center)
                }
              }
              .width('100%')
              .constraintSize({ minHeight: 38 })
              .padding({ left: 10, right: 10, top: 8, bottom: 8 })
              .backgroundColor(this.theme().goldSoft)
              .border({ width: 0.8, color: this.theme().borderGold, radius: 11 })
              .enabled(!this.isBusy)
              .id('libraryManager.exportLibraryBtn')
              .onClick(() => this.onExportLibrary())
            }
            .width('100%')
            .alignItems(HorizontalAlign.Start)
            .padding(14)
            .backgroundColor(this.theme().surface)
            .border({ width: 0.8, color: this.theme().borderHairline, radius: 14 })

            // Section 3: Collapsible import guide
            Column({ space: 8 }) {
              Row() {
                Text(this.languageStore.text(this.language, 'native.importGuide'))
                  .fontSize(12.5)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().textPrimary)
                  .layoutWeight(1)
                UiIcon({
                  iconName: this.showImportGuide ? 'chevronDown' : 'chevronRight',
                  iconSize: 14,
                  iconColor: this.theme().goldBright
                })
              }
              .width('100%')
              .onClick(() => {
                this.showImportGuide = !this.showImportGuide;
              })

              if (this.showImportGuide) {
                Text(this.languageStore.text(this.language, 'native.pianodbFormatGuide'))
                  .fontSize(11.5)
                  .lineHeight(18)
                  .fontColor(this.theme().textSecondary)
                Text(this.languageStore.text(this.language, 'native.midiFormatGuide'))
                  .fontSize(11.5)
                  .lineHeight(18)
                  .fontColor(this.theme().textSecondary)

                Divider().color(this.theme().borderSubtle)
                Text(this.languageStore.text(this.language, 'native.threeImportWays'))
                  .fontSize(11.5)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().gold)
                Text(this.languageStore.text(this.language, 'native.importWayOpen'))
                  .fontSize(11.5)
                  .lineHeight(18)
                  .fontColor(this.theme().textSecondary)
                Text(this.languageStore.text(this.language, 'native.importWayPicker'))
                  .fontSize(11.5)
                  .lineHeight(18)
                  .fontColor(this.theme().textSecondary)

                Divider().color(this.theme().borderSubtle)
                Text(this.languageStore.text(this.language, 'native.importSafety'))
                  .fontSize(11.5)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().gold)
                Text(this.languageStore.text(this.language, 'native.exportLibraryGuide'))
                  .fontSize(11.5)
                  .lineHeight(18)
                  .fontColor(this.theme().textSecondary)
                Text(this.languageStore.text(this.language, 'native.resetLibraryGuide'))
                  .fontSize(11.5)
                  .lineHeight(18)
                  .fontColor(this.theme().textSecondary)
              }
            }
            .width('100%')
            .padding(14)
            .backgroundColor(this.theme().surface)
            .border({ width: 0.8, color: this.theme().borderHairline, radius: 14 })

            // Section 4: Local MIDI import & management
            Column({ space: 10 }) {
              Text(this.languageStore.text(this.language, 'native.importSingleMIDI'))
                .fontSize(12)
                .fontWeight(FontWeight.Bold)
                .fontColor(this.theme().gold)

              Text(this.languageStore.text(this.language, 'native.importMIDILocalHint'))
                .fontSize(11.5)
                .lineHeight(17)
                .fontColor(this.theme().textMuted)

              Button({ type: ButtonType.Normal }) {
                Row({ space: 6 }) {
                  UiIcon({ iconName: 'midi', iconSize: 15, iconColor: this.theme().leftHandBright })
                  Text(this.languageStore.text(this.language, 'native.chooseMIDI'))
                    .fontSize(13)
                    .fontWeight(FontWeight.Bold)
                    .fontColor(this.theme().leftHandBright)
                    .layoutWeight(1)
                    .textAlign(TextAlign.Center)
                }
              }
              .width('100%')
              .constraintSize({ minHeight: 38 })
              .padding({ left: 10, right: 10, top: 8, bottom: 8 })
              .backgroundColor(this.theme().leftHandSoft)
              .border({ width: 0.8, color: this.theme().leftHand, radius: 11 })
              .enabled(!this.isBusy)
              .id('libraryManager.importMidiBtn')
              .onClick(() => this.onImportMidi())

              if (this.importedEntries.length > 0) {
                Divider().color(this.theme().borderSubtle)
                ForEach(this.importedEntries, (entry: UiSongItem) => {
                  Row({ space: 8 }) {
                    Text(entry.title)
                      .fontSize(13)
                      .fontColor(this.theme().textPrimary)
                      .layoutWeight(1)
                      .maxLines(1)
                      .textOverflow({ overflow: TextOverflow.Ellipsis })
                    Button({ type: ButtonType.Normal }) {
                      UiIcon({ iconName: 'trash', iconSize: 14, iconColor: this.theme().rose })
                    }
                    .width(30)
                    .height(30)
                    .padding(0)
                    .backgroundColor(this.theme().surfaceHover)
                    .borderRadius(8)
                    .id(`libraryManager.deleteMidi.${entry.id}`)
                    .onClick(() => this.onDeleteImportedMidi(entry.id))
                  }
                  .width('100%')
                }, (entry: UiSongItem) => entry.id)
              }
            }
            .width('100%')
            .alignItems(HorizontalAlign.Start)
            .padding(14)
            .backgroundColor(this.theme().surface)
            .border({ width: 0.8, color: this.theme().borderHairline, radius: 14 })

            // Section 5: Reset to built-in (only when external library is active)
            if (this.isExternal()) {
              Column({ space: 8 }) {
                Text(this.languageStore.text(this.language, 'native.resetLibraryExplanation'))
                  .fontSize(11.5)
                  .lineHeight(17)
                  .fontColor(this.theme().textMuted)

                Button({ type: ButtonType.Normal }) {
                  Row({ space: 6 }) {
                    UiIcon({ iconName: 'refresh', iconSize: 14, iconColor: this.theme().rose })
                    Text(this.languageStore.text(this.language, 'native.resetLibrary'))
                      .fontSize(13)
                      .fontWeight(FontWeight.Bold)
                      .fontColor(this.theme().rose)
                      .layoutWeight(1)
                      .textAlign(TextAlign.Center)
                  }
                }
                .width('100%')
                .constraintSize({ minHeight: 38 })
                .padding({ left: 10, right: 10, top: 8, bottom: 8 })
                .backgroundColor('#24FB7185')
                .border({ width: 0.9, color: this.theme().rose, radius: 11 })
                .enabled(!this.isBusy)
                .id('libraryManager.resetBtn')
                .onClick(() => {
                  this.showResetConfirm = true;
                })
              }
              .width('100%')
              .padding(14)
              .backgroundColor(this.theme().surface)
              .border({ width: 0.8, color: this.theme().rose, radius: 14 })
            }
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

      // In-sheet reset confirmation dialog
      if (this.showResetConfirm) {
        // [3] Both reset actions remain reachable in a short landscape sheet.
        Scroll() {
          Column({ space: 14 }) {
            Text(this.languageStore.text(this.language, 'native.resetLibraryQuestion'))
              .fontSize(16)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.theme().textPrimary)
            Text(this.languageStore.text(this.language, 'native.resetLibraryExplanation'))
              .fontSize(13)
              .lineHeight(20)
              .fontColor(this.theme().textSecondary)
            Column({ space: 10 }) {
              Button({ type: ButtonType.Normal }) {
                Text(this.languageStore.text(this.language, 'native.cancel'))
                  .fontSize(13)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().textPrimary)
              }
              .width('100%')
              .constraintSize({ minHeight: 38 })
              .padding(8)
              .backgroundColor(this.theme().surfaceHover)
              .borderRadius(10)
              .onClick(() => {
                this.showResetConfirm = false;
              })

              Button({ type: ButtonType.Normal }) {
                Text(this.languageStore.text(this.language, 'native.resetLibrary'))
                  .fontSize(13)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.isDarkMode ? '#0A0C12' : '#FFFFFF')
                  .textAlign(TextAlign.Center)
              }
              .width('100%')
              .constraintSize({ minHeight: 38 })
              .padding(8)
              .backgroundColor(this.theme().rose)
              .borderRadius(10)
              .id('libraryManager.confirmResetBtn')
              .onClick(() => {
                this.showResetConfirm = false;
                this.onResetToBuiltIn();
              })
            }
            .width('100%')
          }
          .width('86%')
          .constraintSize({ maxWidth: 380 })
          .padding(18)
          .backgroundColor(this.theme().backgroundElevated)
          .border({ width: 1, color: this.theme().borderHairline, radius: 16 })
          .shadow({ radius: 24, color: '#80000000', offsetX: 0, offsetY: 10 })
        }
        .width('100%')
        .height('100%')
        .align(Alignment.Center)
        .backgroundColor('#99000000')
      }
    }
    .width('100%')
    .height('100%')
    .id('libraryManagerSheet')
  }
}
