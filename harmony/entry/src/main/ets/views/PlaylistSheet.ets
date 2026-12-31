import { AppLanguage, AppLanguageStore } from '../app/AppLanguage';
import { PianoTheme, resolvePianoTheme, SELECTION_GRADIENT_START } from '../app/Theme';
import { SongSearchController, SongSearchField } from './SongSearchField';
import {
  UiPlayOrderMode,
  UiPlaylistState,
  UiSongItem,
  categoryBadgeI18nKey,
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
  onSkipNext: () => void = () => {};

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

  private resolveNextEntry(): UiSongItem | undefined {
    const entries = this.playlist.entries;
    if (entries.length <= 1) {
      return undefined;
    }
    if (this.playlist.nextTrackTitle.length > 0) {
      for (let i = 0; i < entries.length; i++) {
        if (entries[i].title === this.playlist.nextTrackTitle) {
          return entries[i];
        }
      }
    }
    if (this.playlist.currentIndex >= 0) {
      return entries[(this.playlist.currentIndex + 1) % entries.length];
    }
    return entries[0];
  }

  private resolveNextIndex(): number {
    const next = this.resolveNextEntry();
    if (next === undefined) {
      return -1;
    }
    for (let i = 0; i < this.playlist.entries.length; i++) {
      if (this.playlist.entries[i].id === next.id) {
        return i;
      }
    }
    return -1;
  }

  private isCurrentTrack(entry: UiSongItem): boolean {
    return this.playlist.currentIndex >= 0 && this.playlist.entries[this.playlist.currentIndex]?.id === entry.id;
  }

  private isNextTrack(entry: UiSongItem): boolean {
    const nextIdx = this.resolveNextIndex();
    return nextIdx >= 0 && this.playlist.entries[nextIdx]?.id === entry.id && !this.isCurrentTrack(entry);
  }

  private entrySubtitle(entry: UiSongItem): string {
    const badge = entry.isImported
      ? this.languageStore.text(this.language, 'ui.playlist.importedTag')
      : this.languageStore.text(this.language, categoryBadgeI18nKey(entry.category));
    return `${entry.composer} · ${badge}`;
  }

  // [3] The mode picker can wrap separately from the fixed search row.
  @Builder
  private queueControls() {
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
          Flex({ wrap: FlexWrap.Wrap }) {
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
              .flexGrow(1)
              .flexShrink(0)
              .margin(2)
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

        // Up next / single loop banner (list-loop, shuffle, and single-loop matching iOS)
        if (this.playlist.totalCount > 0 && this.playlist.mode === 'single-loop') {
          Row({ space: 10 }) {
            Stack({ alignContent: Alignment.Center }) {
              UiIcon({ iconName: 'repeatOne', iconSize: 13.5, iconColor: this.theme().goldBright })
            }
            .width(28)
            .height(28)
            .borderRadius(14)
            .backgroundColor(this.theme().goldSoft)

            Column({ space: 2 }) {
              Text(this.languageStore.text(this.language, 'ui.playlist.singleLoopBannerTitle'))
                .fontSize(12)
                .fontWeight(FontWeight.Bold)
                .fontColor(this.theme().textPrimary)
              if (this.playlist.nextTrackTitle.length > 0 && this.playlist.canStep) {
                Text(
                  this.languageStore.text(
                    this.language,
                    'native.manualNext',
                    makeSingleArgMap('p0', this.playlist.nextTrackTitle)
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

            if (this.playlist.canStep) {
              Button({ type: ButtonType.Normal }) {
                Text(this.languageStore.text(this.language, 'ui.playlist.nextBadge'))
                  .fontSize(11)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().goldBright)
              }
              .height(26)
              .padding({ left: 9, right: 9 })
              .backgroundColor(this.theme().goldSoft)
              .borderRadius(999)
              .id('playlist.singleLoopNextBtn')
              .onClick(() => {
                const next = this.resolveNextEntry();
                if (next !== undefined) {
                  this.onSelectTrack(next);
                } else {
                  this.onSkipNext();
                }
              })
            }
          }
          .width('100%')
          .padding(10)
          .backgroundColor(this.theme().surface)
          .border({ width: 0.8, color: this.theme().borderGold, radius: 12 })
        } else if (this.playlist.totalCount > 1 && this.resolveNextEntry() !== undefined) {
          Row({ space: 10 }) {
            Stack({ alignContent: Alignment.Center }) {
              UiIcon({ iconName: 'play', iconSize: 10, iconColor: this.theme().goldBright })
            }
            .width(28)
            .height(28)
            .borderRadius(14)
            .backgroundColor(this.theme().goldSoft)

            Column({ space: 2 }) {
              Row({ space: 5 }) {
                Text(this.languageStore.text(this.language, 'ui.playlist.upNextLabel'))
                  .fontSize(10.5)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().goldBright)
                Text(this.resolveNextEntry()?.title ?? '')
                  .fontSize(12.5)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().textPrimary)
                  .maxLines(1)
                  .textOverflow({ overflow: TextOverflow.Ellipsis })
                  .layoutWeight(1)
              }
              .width('100%')

              Row({ space: 6 }) {
                Text(this.resolveNextEntry()?.composer ?? '')
                  .fontSize(11)
                  .fontColor(this.theme().textMuted)
                  .maxLines(1)
                  .textOverflow({ overflow: TextOverflow.Ellipsis })
                  .layoutWeight(1)
                Text(formatDurationSec(this.resolveNextEntry()?.durationSec ?? 0))
                  .fontSize(10.5)
                  .fontColor(this.theme().textMuted)
              }
              .width('100%')
            }
            .alignItems(HorizontalAlign.Start)
            .layoutWeight(1)

            UiIcon({ iconName: 'chevronRight', iconSize: 13, iconColor: this.theme().textMuted })
          }
          .width('100%')
          .padding(10)
          .backgroundColor(this.theme().surface)
          .border({ width: 0.8, color: this.theme().borderHairline, radius: 12 })
          .id('playlist.upNextCard')
          .onClick(() => {
            const next = this.resolveNextEntry();
            if (next !== undefined) {
              this.onSelectTrack(next);
            }
          })
        }
      }
      .width('100%')
      .padding({ left: 16, right: 16, bottom: 10 })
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

      // [3] Preserve room for search and tracks in short landscape drawers.
      Scroll() {
        this.queueControls()
      }
      .constraintSize({ maxHeight: '42%' })
      .width('100%')
      .scrollBar(BarState.Auto)
      .onScrollStart(() => this.searchController.endEditing())

      Column() {
        // Search + locate current pill (always visible when totalCount > 0, clears search on tap)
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

          if (this.playlist.totalCount > 0) {
            Button({ type: ButtonType.Normal }) {
              Row({ space: 4 }) {
                UiIcon({ iconName: 'target', iconSize: 13, iconColor: this.theme().goldBright })
                Text(this.languageStore.text(this.language, 'ui.playlist.locateCurrent'))
                  .fontSize(11.5)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().goldBright)
                  .maxLines(1)
              }
            }
            .height(36)
            .padding({ left: 9, right: 10 })
            .backgroundColor(this.theme().goldSoft)
            .border({ width: 0.8, color: this.theme().borderGold, radius: 10 })
            .id('playlist.locateCurrentBtn')
            .accessibilityText(this.languageStore.text(this.language, 'ui.playlist.locateCurrent'))
            .onClick(() => {
              if (this.query.length > 0) {
                this.query = '';
                this.searchController.endEditing();
              }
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
        Column({ space: 10 }) {
          UiIcon({ iconName: 'musicNote', iconSize: 28, iconColor: this.theme().textMuted })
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
                if (this.isCurrentTrack(entry)) {
                  Stack({ alignContent: Alignment.Center }) {
                    UiIcon({ iconName: 'volume', iconSize: 13.5, iconColor: this.theme().goldBright })
                  }
                  .width(26)
                } else {
                  Text(`${idx + 1}`)
                    .fontSize(11.5)
                    .fontWeight(FontWeight.Medium)
                    .fontColor(this.theme().textMuted)
                    .width(26)
                    .textAlign(TextAlign.Center)
                }

                Column({ space: 2 }) {
                  Row({ space: 6 }) {
                    Text(entry.title)
                      .fontSize(13.5)
                      .fontWeight(this.isCurrentTrack(entry) ? FontWeight.Bold : FontWeight.Medium)
                      .fontColor(this.isCurrentTrack(entry) ? this.theme().goldBright : this.theme().textPrimary)
                      .maxLines(1)
                      .textOverflow({ overflow: TextOverflow.Ellipsis })
                      .layoutWeight(1)

                    if (this.isNextTrack(entry)) {
                      Text(this.languageStore.text(this.language, 'ui.playlist.nextBadge'))
                        .fontSize(9.5)
                        .fontWeight(FontWeight.Bold)
                        .fontColor(this.theme().goldBright)
                        .padding({ left: 5.5, right: 5.5, top: 1.5, bottom: 1.5 })
                        .backgroundColor(this.theme().goldSoft)
                        .borderRadius(999)
                    }
                  }
                  .width('100%')

                  Text(this.entrySubtitle(entry))
                    .fontSize(11.5)
                    .fontColor(this.theme().textMuted)
                    .maxLines(1)
                    .textOverflow({ overflow: TextOverflow.Ellipsis })
                }
                .alignItems(HorizontalAlign.Start)
                .layoutWeight(1)

                Text(formatDurationSec(entry.durationSec))
                  .fontSize(11)
                  .fontWeight(FontWeight.Medium)
                  .fontColor(this.isCurrentTrack(entry) ? this.theme().goldBright : this.theme().textMuted)
                  .maxLines(1)
              }
              .width('100%')
              .padding({ left: 10, right: 12, top: 9, bottom: 9 })
              .backgroundColor(this.isCurrentTrack(entry) ? this.theme().goldSoft : this.theme().surface)
              .border({
                width: 0.8,
                color: this.isCurrentTrack(entry) ? this.theme().borderGold : this.theme().borderHairline,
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
