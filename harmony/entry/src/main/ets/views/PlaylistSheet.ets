import { AppLanguage, AppLanguageStore } from '../app/AppLanguage';
import { PianoTheme, resolvePianoTheme, SELECTION_GRADIENT_START } from '../app/Theme';
import { SongSearchController, SongSearchField } from './SongSearchField';
import {
  UiPlayOrderMode,
  UiPlaylistState,
  UiSongItem,
  formatDurationSec,
  makeSingleArgMap,
  songMatchesQuery
} from './UiContracts';
import { UiIcon, UiIconName } from './UiIcons';

@Component
export struct PlaylistSheet {
  @Prop isDarkMode: boolean = true;
  @Prop language: AppLanguage = AppLanguage.SimplifiedChinese;
  languageStore: AppLanguageStore = new AppLanguageStore();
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
  onDismiss: () => void = () => {};
  onSetPlayOrderMode: (mode: UiPlayOrderMode) => void = () => {};
  onReshuffle: () => void = () => {};
  onSelectTrack: (song: UiSongItem) => void = () => {};

  @State private query: string = '';
  private searchController: SongSearchController = new SongSearchController();
  private scroller: Scroller = new Scroller();

  private theme(): PianoTheme {
    return resolvePianoTheme(this.isDarkMode);
  }

  private filteredEntries(): UiSongItem[] {
    if (this.query.trim().length === 0) {
      return this.playlist.entries;
    }
    const out: UiSongItem[] = [];
    for (let i = 0; i < this.playlist.entries.length; i++) {
      if (songMatchesQuery(this.playlist.entries[i], this.query)) {
        out.push(this.playlist.entries[i]);
      }
    }
    return out;
  }

  private modeIcon(mode: UiPlayOrderMode): UiIconName {
    if (mode === 'single-loop') {
      return 'repeatOne';
    }
    if (mode === 'shuffle') {
      return 'shuffle';
    }
    return 'repeat';
  }

  private modeLabel(mode: UiPlayOrderMode): string {
    if (mode === 'single-loop') {
      return this.languageStore.text(this.language, 'ui.playlist.modeSingleLoop');
    }
    if (mode === 'shuffle') {
      return this.languageStore.text(this.language, 'ui.playlist.modeShuffle');
    }
    return this.languageStore.text(this.language, 'ui.playlist.modeListLoop');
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
        .id('playlist.closeBtn')
        .accessibilityText(this.languageStore.text(this.language, 'ui.playlist.closeAria'))
        .onClick(() => {
          this.searchController.endEditing();
          this.onDismiss();
        })

        Text(this.languageStore.text(this.language, 'ui.playlist.title'))
          .fontSize(17)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.theme().textPrimary)
          .layoutWeight(1)

        if (this.playlist.totalCount > 0) {
          Text(`${Math.max(1, this.playlist.currentIndex + 1)}/${this.playlist.totalCount}`)
            .fontSize(11.5)
            .fontWeight(FontWeight.Bold)
            .fontColor(this.theme().goldBright)
            .padding({ left: 8, right: 8, top: 3, bottom: 3 })
            .backgroundColor(this.theme().goldSoft)
            .border({ width: 0.7, color: this.theme().borderGold, radius: 999 })
        }
      }
      .width('100%')
      .padding({ left: 16, right: 16, top: 14, bottom: 10 })

      // Controls block
      Column({ space: 10 }) {
        if (this.playlist.sourceLabel.length > 0) {
          Row({ space: 6 }) {
            UiIcon({ iconName: 'filter', iconSize: 12, iconColor: this.theme().gold })
            Text(`${this.languageStore.text(this.language, 'ui.playlist.sourcePrefix')}${this.playlist.sourceLabel}`)
              .fontSize(11.5)
              .fontColor(this.theme().textSecondary)
              .maxLines(1)
              .textOverflow({ overflow: TextOverflow.Ellipsis })
              .layoutWeight(1)
          }
          .width('100%')
        }

        // Play order mode picker + reshuffle
        Row({ space: 8 }) {
          Row({ space: 3 }) {
            ForEach(['list-loop', 'single-loop', 'shuffle'] as UiPlayOrderMode[], (mode: UiPlayOrderMode) => {
              Button({ type: ButtonType.Normal }) {
                Row({ space: 4 }) {
                  UiIcon({
                    iconName: this.modeIcon(mode),
                    iconSize: 12,
                    iconColor: this.playlist.mode === mode ? '#0A0C12' : this.theme().textSecondary
                  })
                  Text(this.modeLabel(mode))
                    .fontSize(11.5)
                    .fontWeight(this.playlist.mode === mode ? FontWeight.Bold : FontWeight.Medium)
                    .fontColor(this.playlist.mode === mode ? '#0A0C12' : this.theme().textSecondary)
                    .maxLines(1)
                }
              }
              .layoutWeight(1)
              .height(32)
              .padding({ left: 4, right: 4 })
              .backgroundColor(this.playlist.mode === mode ? SELECTION_GRADIENT_START : Color.Transparent)
              .borderRadius(8)
              .id(`playlist.mode.${mode}`)
              .onClick(() => this.onSetPlayOrderMode(mode))
            }, (mode: UiPlayOrderMode) => mode)
          }
          .layoutWeight(1)
          .padding(3)
          .backgroundColor(this.theme().surface)
          .border({ width: 0.8, color: this.theme().borderHairline, radius: 10 })

          if (this.playlist.mode === 'shuffle' && this.playlist.totalCount > 1) {
            Button({ type: ButtonType.Normal }) {
              UiIcon({ iconName: 'dice', iconSize: 15, iconColor: this.theme().goldBright })
            }
            .width(38)
            .height(38)
            .padding(0)
            .backgroundColor(this.theme().goldSoft)
            .border({ width: 0.8, color: this.theme().borderGold, radius: 10 })
            .id('playlist.reshuffleBtn')
            .accessibilityText(this.languageStore.text(this.language, 'ui.playlist.reshuffle'))
            .onClick(() => this.onReshuffle())
          }
        }
        .width('100%')

        // Up next / single loop banner
        if (this.playlist.mode === 'single-loop') {
          Row({ space: 8 }) {
            UiIcon({ iconName: 'repeatOne', iconSize: 14, iconColor: this.theme().goldBright })
            Column({ space: 2 }) {
              Text(this.languageStore.text(this.language, 'ui.playlist.singleLoopBannerTitle'))
                .fontSize(12)
                .fontWeight(FontWeight.Bold)
                .fontColor(this.theme().goldBright)
              if (this.playlist.nextTrackTitle.length > 0) {
                Text(
                  this.languageStore.text(
                    this.language,
                    'ui.playlist.singleLoopBannerDesc',
                    makeSingleArgMap('manualNextTitle', this.playlist.nextTrackTitle)
                  )
                )
                  .fontSize(11)
                  .fontColor(this.theme().textMuted)
                  .maxLines(1)
                  .textOverflow({ overflow: TextOverflow.Ellipsis })
              }
            }
            .alignItems(HorizontalAlign.Start)
            .layoutWeight(1)
          }
          .width('100%')
          .padding({ left: 12, right: 12, top: 8, bottom: 8 })
          .backgroundColor(this.theme().goldSoft)
          .border({ width: 0.8, color: this.theme().borderGold, radius: 10 })
        }

        // Search + locate current
        Row({ space: 8 }) {
          Column() {
            SongSearchField({
              isDarkMode: this.isDarkMode,
              language: this.language,
              confirmedQuery: this.query,
              placeholderKey: 'ui.playlist.searchPlaceholder',
              fieldId: 'playlist.searchField',
              compact: true,
              languageStore: this.languageStore,
              controller: this.searchController,
              onQueryCommit: (next: string) => {
                this.query = next;
              }
            })
          }
          .layoutWeight(1)

          if (this.playlist.currentIndex >= 0 && this.query.length === 0) {
            Button({ type: ButtonType.Normal }) {
              UiIcon({ iconName: 'target', iconSize: 15, iconColor: this.theme().goldBright })
            }
            .width(36)
            .height(36)
            .padding(0)
            .backgroundColor(this.theme().surface)
            .border({ width: 0.8, color: this.theme().borderHairline, radius: 10 })
            .id('playlist.locateCurrentBtn')
            .accessibilityText(this.languageStore.text(this.language, 'ui.playlist.locateCurrent'))
            .onClick(() => {
              this.scroller.scrollToIndex(Math.max(0, this.playlist.currentIndex), true);
            })
          }
        }
        .width('100%')
      }
      .width('100%')
      .padding({ left: 16, right: 16, bottom: 12 })
      .border({ width: { bottom: 0.8 }, color: this.theme().borderHairline })

      // Track list
      if (this.filteredEntries().length === 0) {
        Column({ space: 8 }) {
          Text(
            this.playlist.entries.length === 0
              ? this.languageStore.text(this.language, 'ui.playlist.emptyList')
              : this.languageStore.text(this.language, 'ui.playlist.emptyMatch')
          )
            .fontSize(13.5)
            .fontColor(this.theme().textSecondary)
        }
        .layoutWeight(1)
        .width('100%')
        .justifyContent(FlexAlign.Center)
        .alignItems(HorizontalAlign.Center)
      } else {
        List({ scroller: this.scroller, space: 6 }) {
          ForEach(this.filteredEntries(), (entry: UiSongItem, idx: number) => {
            ListItem() {
              Row({ space: 10 }) {
                Text(`${idx + 1}`)
                  .fontSize(11.5)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(
                    this.playlist.currentIndex >= 0 &&
                      this.playlist.entries[this.playlist.currentIndex]?.id === entry.id
                      ? this.theme().goldBright
                      : this.theme().textMuted
                  )
                  .width(26)
                  .textAlign(TextAlign.Center)

                Column({ space: 2 }) {
                  Row({ space: 6 }) {
                    Text(entry.title)
                      .fontSize(13.5)
                      .fontWeight(FontWeight.Bold)
                      .fontColor(
                        this.playlist.currentIndex >= 0 &&
                          this.playlist.entries[this.playlist.currentIndex]?.id === entry.id
                          ? this.theme().goldBright
                          : this.theme().textPrimary
                      )
                      .maxLines(1)
                      .textOverflow({ overflow: TextOverflow.Ellipsis })
                      .layoutWeight(1)

                    if (entry.isImported) {
                      Text(this.languageStore.text(this.language, 'ui.playlist.importedTag'))
                        .fontSize(9.5)
                        .fontWeight(FontWeight.Bold)
                        .fontColor(this.theme().leftHand)
                        .padding({ left: 5, right: 5, top: 1.5, bottom: 1.5 })
                        .backgroundColor(this.theme().leftHandSoft)
                        .borderRadius(999)
                    }
                  }
                  .width('100%')

                  Text(`${entry.composer} · ${entry.keySignatureLabel} · ${formatDurationSec(entry.durationSec)}`)
                    .fontSize(11.5)
                    .fontColor(this.theme().textMuted)
                    .maxLines(1)
                    .textOverflow({ overflow: TextOverflow.Ellipsis })
                }
                .alignItems(HorizontalAlign.Start)
                .layoutWeight(1)

                if (
                  this.playlist.currentIndex >= 0 &&
                  this.playlist.entries[this.playlist.currentIndex]?.id === entry.id
                ) {
                  Text(this.languageStore.text(this.language, 'ui.playlist.currentBadge'))
                    .fontSize(10)
                    .fontWeight(FontWeight.Bold)
                    .fontColor('#0A0C12')
                    .padding({ left: 7, right: 7, top: 2.5, bottom: 2.5 })
                    .backgroundColor(SELECTION_GRADIENT_START)
                    .borderRadius(999)
                }
              }
              .width('100%')
              .padding({ left: 10, right: 12, top: 9, bottom: 9 })
              .backgroundColor(
                this.playlist.currentIndex >= 0 &&
                  this.playlist.entries[this.playlist.currentIndex]?.id === entry.id
                  ? this.theme().goldSoft
                  : this.theme().surface
              )
              .border({
                width: 0.8,
                color:
                  this.playlist.currentIndex >= 0 &&
                    this.playlist.entries[this.playlist.currentIndex]?.id === entry.id
                    ? this.theme().borderGold
                    : this.theme().borderHairline,
                radius: 12
              })
              .id(`playlist.track.${entry.id}`)
              .onClick(() => {
                this.searchController.endEditing();
                this.onSelectTrack(entry);
              })
            }
          }, (entry: UiSongItem, idx: number) => `${entry.id}-${idx}`)
        }
        .layoutWeight(1)
        .width('100%')
        .padding({ left: 16, right: 16, top: 10, bottom: 20 })
        .scrollBar(BarState.Off)
        .onScrollStart(() => {
          if (this.searchController.isEditing) {
            this.searchController.endEditing();
          }
        })
      }
    }
    .width('100%')
    .height('100%')
    .backgroundColor(this.theme().background)
    .id('playlistSheet')
  }
}
