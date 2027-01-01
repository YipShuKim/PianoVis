import { AppLanguage, AppLanguageStore } from '../app/AppLanguage';
import { PianoTheme, resolvePianoTheme } from '../app/Theme';
import {
  UiSongItem,
  categoryLabelI18nKey,
  formatDurationSec,
  makeSingleArgMap
} from './UiContracts';
import { UiIcon } from './UiIcons';

@Component
export struct SongInfoSheet {
  @Prop isDarkMode: boolean = true;
  @Prop language: AppLanguage = AppLanguage.SimplifiedChinese;
  @Prop composerSongCount: number = 0;
  languageStore: AppLanguageStore = new AppLanguageStore();
  @Prop song: UiSongItem | undefined = undefined;
  onDismiss: () => void = () => {};
  onToggleFavorite: () => void = () => {};
  onOpenComposerSongs: (song: UiSongItem) => void = () => {};

  private theme(): PianoTheme {
    return resolvePianoTheme(this.isDarkMode);
  }

  private hasNamesBlock(): boolean {
    if (this.song === undefined) {
      return false;
    }
    return (
      this.song.aliases.length > 0 ||
      this.song.originalTitle.length > 0 ||
      this.song.originalLang.length > 0 ||
      this.song.officialEn.length > 0 ||
      (this.language === AppLanguage.SimplifiedChinese && this.song.officialZh.length > 0)
    );
  }

  // [3] Stats, including the pickup suffix, can span several lines.
  @Builder
  private statCell(label: string, value: string) {
    Column({ space: 4 }) {
      Text(label)
        .fontSize(10)
        .fontWeight(FontWeight.Medium)
        .fontColor(this.theme().textMuted)
      Text(value.length > 0 ? value : '—')
        .fontSize(12.5)
        .fontWeight(FontWeight.Bold)
        .fontColor(this.theme().textPrimary)
    }
    .layoutWeight(1)
    .alignItems(HorizontalAlign.Start)
    .padding(10)
    .backgroundColor(this.theme().surface)
    .border({ width: 0.8, color: this.theme().borderHairline, radius: 12 })
  }

  @Builder
  private nameRow(label: string, value: string) {
    Row({ space: 8 }) {
      Text(label)
        .fontSize(12)
        .fontWeight(FontWeight.Medium)
        .fontColor(this.theme().textMuted)
        .width(86)
      Text(value)
        .fontSize(12.5)
        .fontColor(this.theme().textPrimary)
        .layoutWeight(1)
    }
    .width('100%')
    .alignItems(VerticalAlign.Top)
  }

  build() {
    Column({ space: 0 }) {
      // Sheet header
      Row({ space: 10 }) {
        Button({ type: ButtonType.Normal }) {
          UiIcon({ iconName: 'close', iconSize: 16, iconColor: this.theme().textSecondary, strokeWidth: 2 })
        }
        .width(32)
        .height(32)
        .padding(0)
        .backgroundColor(this.theme().surface)
        .border({ width: 0.8, color: this.theme().borderHairline, radius: 16 })
        .id('songInfo.closeBtn')
        .accessibilityText(this.languageStore.text(this.language, 'ui.songInfoDrawer.closeAria'))
        .onClick(() => this.onDismiss())

        Text(this.languageStore.text(this.language, 'ui.songInfoDrawer.title'))
          .fontSize(17)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.theme().textPrimary)
          .layoutWeight(1)
      }
      .width('100%')
      .padding({ left: 16, right: 16, top: 14, bottom: 10 })
      .border({ width: { bottom: 0.8 }, color: this.theme().borderHairline })

      if (this.song !== undefined) {
        Scroll() {
          Column({ space: 16 }) {
            // Header card
            Column({ space: 8 }) {
              Flex({ wrap: FlexWrap.Wrap, alignItems: ItemAlign.Center }) {
                Text(this.languageStore.text(this.language, categoryLabelI18nKey(this.song.category)))
                  .fontSize(11)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().goldBright)
                  .padding({ left: 9, right: 9, top: 3, bottom: 3 })
                  .backgroundColor(this.theme().goldSoft)
                  .borderRadius(999)
                  .margin({ right: 6 })

                Text(
                  this.languageStore.text(
                    this.language,
                    'ui.home.gradeLabel',
                    makeSingleArgMap('grade', `${this.song.difficulty}`)
                  )
                )
                  .fontSize(11)
                  .fontWeight(FontWeight.Medium)
                  .fontColor(this.theme().textSecondary)
                  .padding({ left: 9, right: 9, top: 3, bottom: 3 })
                  .backgroundColor(this.theme().surfaceHover)
                  .borderRadius(999)

                Blank().flexGrow(1)
                if (this.song.year.length > 0) {
                  Text(this.song.year)
                    .fontSize(11)
                    .fontColor(this.theme().textMuted)
                }

                Button({ type: ButtonType.Normal }) {
                  UiIcon({
                    iconName: this.song.isFavorite ? 'heartFill' : 'heart',
                    iconSize: 18,
                    iconColor: this.song.isFavorite ? this.theme().rose : this.theme().textMuted
                  })
                }
                .width(36)
                .height(36)
                .padding(0)
                .backgroundColor(Color.Transparent)
                .id('songInfo.favoriteBtn')
                .onClick(() => this.onToggleFavorite())
              }
              .width('100%')

              Text(this.song.title)
                .fontSize(22)
                .fontWeight(FontWeight.Bold)
                .fontColor(this.theme().textPrimary)
                .width('100%')

              if (this.song.subtitle.length > 0 && this.song.subtitle !== this.song.title) {
                Text(this.song.subtitle)
                  .fontSize(14)
                  .fontColor(this.theme().textSecondary)
                  .width('100%')
              }

              // Clickable composer pill -> ComposerSongsView
              Button({ type: ButtonType.Normal }) {
                Row({ space: 6 }) {
                  Text(this.song.composer)
                    .fontSize(13.5)
                    .fontWeight(FontWeight.Bold)
                    .fontColor(this.theme().goldBright)
                    .layoutWeight(1)
                  if (this.composerSongCount > 0) {
                    Text(
                      this.languageStore.text(
                        this.language,
                        'ui.home.songCountSuffix',
                        makeSingleArgMap('count', `${this.composerSongCount}`)
                      )
                    )
                      .fontSize(11.5)
                      .fontColor(this.theme().goldBright)
                  }
                  UiIcon({ iconName: 'chevronRight', iconSize: 12, iconColor: this.theme().goldBright })
                }
              }
              .width('100%')
              .constraintSize({ minHeight: 34 })
              .padding({ left: 13, right: 11, top: 7, bottom: 7 })
              .backgroundColor(this.theme().goldSoft)
              .border({ width: 0.9, color: this.theme().borderGold, radius: 999 })
              .id('songInfo.openComposerSongs')
              .enabled(this.composerSongCount > 0)
              .onClick(() => {
                if (this.song !== undefined) {
                  this.onOpenComposerSongs(this.song);
                }
              })

              if (this.song.eraOrStyle.length > 0) {
                Text(this.song.eraOrStyle)
                  .fontSize(12.5)
                  .fontColor(this.theme().textMuted)
              }
            }
            .width('100%')
            .alignItems(HorizontalAlign.Start)
            .padding(16)
            .backgroundColor(this.theme().surface)
            .border({ width: 1, color: this.theme().borderGold, radius: 16 })

            // 3x3 Stats grid
            Column({ space: 8 }) {
              Row({ space: 8 }) {
                this.statCell(this.languageStore.text(this.language, 'ui.home.keyLabel'), this.song.keySignatureLabel)
                this.statCell(this.languageStore.text(this.language, 'ui.visualizer.timeShort'), this.song.timeSignatureLabel)
                this.statCell(this.languageStore.text(this.language, 'ui.songInfoDrawer.tempoLabel'), `${Math.round(this.song.bpm)} BPM`)
              }.width('100%')

              Row({ space: 8 }) {
                this.statCell(this.languageStore.text(this.language, 'ui.songInfoDrawer.durationLabel'), formatDurationSec(this.song.durationSec))
                this.statCell(this.languageStore.text(this.language, 'ui.songInfoDrawer.measuresLabel'), `${this.song.measureCount}` +
                  (this.song.pickupBeats > 0 ? ' ' + this.languageStore.text(this.language, 'ui.songInfoDrawer.pickupNote') : ''))
                this.statCell(this.languageStore.text(this.language, 'ui.songInfoDrawer.notesLabel'), `${this.song.noteCount}`)
              }.width('100%')

              Row({ space: 8 }) {
                this.statCell(this.languageStore.text(this.language, 'ui.songInfoDrawer.rangeLabel'), this.song.pitchRangeLabel)
                this.statCell(this.languageStore.text(this.language, 'ui.songInfoDrawer.tempoMarkingLabel'), this.song.tempoMarking)
                this.statCell(this.languageStore.text(this.language, 'ui.songInfoDrawer.opusLabel'), this.song.catalogOpus)
              }.width('100%')
            }
            .width('100%')

            // Names archive card
            if (this.hasNamesBlock()) {
              Column({ space: 8 }) {
                Text(this.languageStore.text(this.language, 'ui.songInfoDrawer.sectionNames'))
                  .fontSize(11)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().gold)

                Column({ space: 6 }) {
                  if (this.language === AppLanguage.SimplifiedChinese && this.song.officialZh.length > 0) {
                    this.nameRow(this.languageStore.text(this.language, 'ui.songInfoDrawer.officialZhLabel'), this.song.officialZh)
                  }
                  if (this.song.officialEn.length > 0) {
                    this.nameRow(this.languageStore.text(this.language, 'ui.songInfoDrawer.officialEnLabel'), this.song.officialEn)
                  }
                  if (this.song.originalTitle.length > 0) {
                    this.nameRow(this.languageStore.text(this.language, 'ui.songInfoDrawer.originalLabel'), this.song.originalTitle)
                  }
                  if (this.song.originalLang.length > 0) {
                    this.nameRow(this.languageStore.text(this.language, 'native.originalLanguage'), this.song.originalLang)
                  }
                  if (this.song.aliases.length > 0) {
                    this.nameRow(this.languageStore.text(this.language, 'ui.songInfoDrawer.popularLabel'), this.song.aliases.join(' / '))
                  }
                }
                .width('100%')
                .padding(14)
                .backgroundColor(this.theme().surface)
                .border({ width: 0.8, color: this.theme().borderHairline, radius: 14 })
              }
              .width('100%')
              .alignItems(HorizontalAlign.Start)
            }

            // Technique focus tags
            if (this.song.techniqueFocus.length > 0) {
              Column({ space: 8 }) {
                Text(this.languageStore.text(this.language, 'ui.songInfoDrawer.techniqueFocus'))
                  .fontSize(11)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().gold)

                Flex({ wrap: FlexWrap.Wrap }) {
                  ForEach(this.song.techniqueFocus, (tag: string) => {
                    Text(tag)
                      .fontSize(12)
                      .fontWeight(FontWeight.Medium)
                      .fontColor(this.theme().goldBright)
                      .padding({ left: 10, right: 10, top: 5, bottom: 5 })
                      .backgroundColor(this.theme().goldSoft)
                      .border({ width: 0.8, color: this.theme().borderGold, radius: 999 })
                      .margin({ right: 6, bottom: 6 })
                  }, (tag: string) => tag)
                }
              }
              .width('100%')
              .alignItems(HorizontalAlign.Start)
            }

            // Detailed introduction (single source of truth)
            if (this.song.detailedIntro.length > 0) {
              Column({ space: 8 }) {
                Text(this.languageStore.text(this.language, 'ui.songInfoDrawer.sectionIntro'))
                  .fontSize(11)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().gold)

                Text(this.song.detailedIntro)
                  .fontSize(14)
                  .lineHeight(22)
                  .fontColor(this.theme().textSecondary)
                  .width('100%')
                  .padding(14)
                  .backgroundColor(this.theme().surface)
                  .border({ width: 0.8, color: this.theme().borderHairline, radius: 14 })
              }
              .width('100%')
              .alignItems(HorizontalAlign.Start)
            }

            // Practice tips
            if (this.song.practiceTips.length > 0) {
              Column({ space: 8 }) {
                Text(this.languageStore.text(this.language, 'ui.songInfoDrawer.sectionTips'))
                  .fontSize(11)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().gold)

                Column({ space: 10 }) {
                  ForEach(this.song.practiceTips, (tip: string, idx: number) => {
                    Row({ space: 10 }) {
                      Text(`${idx + 1}`)
                        .fontSize(11)
                        .fontWeight(FontWeight.Bold)
                        .fontColor(this.theme().goldBright)
                        .width(20)
                        .height(20)
                        .textAlign(TextAlign.Center)
                        .backgroundColor(this.theme().goldSoft)
                        .borderRadius(10)
                      Text(tip)
                        .fontSize(13.5)
                        .lineHeight(20)
                        .fontColor(this.theme().textSecondary)
                        .layoutWeight(1)
                    }
                    .width('100%')
                    .alignItems(VerticalAlign.Top)
                  }, (tip: string, idx: number) => `tip-${idx}-${tip}`)
                }
                .width('100%')
                .padding(14)
                .backgroundColor(this.theme().surface)
                .border({ width: 0.8, color: this.theme().borderHairline, radius: 14 })
              }
              .width('100%')
              .alignItems(HorizontalAlign.Start)
            }
          }
          .width('100%')
          .padding({ left: 16, right: 16, top: 14, bottom: 28 })
        }
        .layoutWeight(1)
        .scrollBar(BarState.Off)
      }
    }
    .width('100%')
    .height('100%')
    .backgroundColor(this.theme().background)
    .id('songInfoSheet')
  }
}
