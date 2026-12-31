import { AdaptiveLayoutMetrics } from '../app/AdaptiveLayoutMetrics';
import { AppLanguage, AppLanguageStore } from '../app/AppLanguage';
import { PianoTheme, resolvePianoTheme, SELECTION_GRADIENT_START } from '../app/Theme';
import { LazyListDataSource } from './LazyListDataSource';
import { SongCardView } from './SongCardView';
import { SongSearchController, SongSearchField } from './SongSearchField';
import {
  PianoVisUiState,
  UiSongItem,
  makeSingleArgMap,
  resolveGridColumnCount,
  resolveGridColumnSpacing,
  songMatchesQuery
} from './UiContracts';
import { UiIcon } from './UiIcons';

interface ComposerRowItem {
  key: string;
  entries: UiSongItem[];
}

@Component
export struct ComposerSongsView {
  @Link state: PianoVisUiState;
  @Prop @Watch('syncRows') isDarkMode: boolean = true;
  @Prop @Watch('syncRows') language: AppLanguage = AppLanguage.SimplifiedChinese;
  @Prop composerName: string = '';
  @Prop @Watch('syncRows') loadingSongId: string = '';
  @Prop isPlaying: boolean = false;
  @Prop @Watch('syncRows') feedKey: string = '';
  @Prop currentSong: UiSongItem | undefined = undefined;
  @Prop @Watch('syncRows') metrics: AdaptiveLayoutMetrics = new AdaptiveLayoutMetrics(390, 844);
  languageStore: AppLanguageStore = new AppLanguageStore();
  onBack: () => void = () => {};
  onSelectSong: (song: UiSongItem, filteredEntries: UiSongItem[]) => void = () => {};
  onToggleFavorite: (songId: string) => void = () => {};
  onTogglePlay: () => void = () => {};
  onReturnToPlayer: () => void = () => {};
  onNextTrack: () => void = () => {};
  onRequestPreview: (songId: string) => void = () => {};

  @State private query: string = '';
  @State private resultCount: number = 0;
  private searchController: SongSearchController = new SongSearchController();
  private rowSource: LazyListDataSource<ComposerRowItem> = new LazyListDataSource<ComposerRowItem>();
  private lastFiltered: UiSongItem[] = [];

  aboutToAppear(): void {
    this.syncRows();
  }

  private theme(): PianoTheme {
    return resolvePianoTheme(this.isDarkMode);
  }

  private columnCount(): number {
    return resolveGridColumnCount(this.metrics);
  }

  private syncRows(): void {
    const filtered: UiSongItem[] = [];
    for (let i = 0; i < this.state.composerEntries.length; i++) {
      if (songMatchesQuery(this.state.composerEntries[i], this.query)) {
        filtered.push(this.state.composerEntries[i]);
      }
    }
    this.lastFiltered = filtered;
    this.resultCount = filtered.length;

    const cols = this.columnCount();
    const curId = this.currentSong !== undefined ? this.currentSong.id : '';
    const rows: ComposerRowItem[] = [];
    for (let i = 0; i < filtered.length; i += cols) {
      const slice = filtered.slice(i, i + cols);
      let sig = '';
      for (let j = 0; j < slice.length; j++) {
        const e = slice[j];
        const pLen = e.preview !== undefined ? e.preview.notes.length : 0;
        sig += `|${e.id}:${e.isFavorite ? 1 : 0}:${e.playCount}:${pLen}:${this.loadingSongId === e.id ? 1 : 0}:${curId === e.id ? 1 : 0}`;
      }
      rows.push({
        key: `crow-${i}-${cols}-${this.isDarkMode}-${this.language}${sig}`,
        entries: slice
      });
    }
    this.rowSource.replaceAll(rows);
  }

  build() {
    Column({ space: 0 }) {
      // Centered inline header matching iOS
      Row({ space: 8 }) {
        Button({ type: ButtonType.Normal }) {
          UiIcon({ iconName: 'back', iconSize: 18, iconColor: this.theme().goldBright, strokeWidth: 2.2 })
        }
        .width(34)
        .height(34)
        .padding(0)
        .backgroundColor(this.theme().surface)
        .border({ width: 0.8, color: this.theme().borderHairline, radius: 17 })
        .id('composer.backBtn')
        .accessibilityText(this.languageStore.text(this.language, 'native.back'))
        .onClick(() => {
          this.searchController.endEditing();
          this.onBack();
        })

        Text(this.composerName)
          .fontSize(17.5)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.theme().textPrimary)
          .textAlign(TextAlign.Center)
          .layoutWeight(1)
          .maxLines(1)
          .textOverflow({ overflow: TextOverflow.Ellipsis })

        Row().width(34).height(34)
      }
      .width('100%')
      .constraintSize({ maxWidth: this.metrics.homeMaxContentWidth ?? 9999 })
      .padding({
        left: this.metrics.safeAreaInsets.left + this.metrics.homeLeadingPadding,
        right: this.metrics.safeAreaInsets.right + this.metrics.homeTrailingPadding,
        top: this.metrics.safeAreaInsets.top + this.metrics.homeTopPadding,
        bottom: 8
      })

      // Search input + song count suffix beside search bar matching iOS
      Row({ space: 8 }) {
        Column() {
          SongSearchField({
            isDarkMode: this.isDarkMode,
            language: this.language,
            confirmedQuery: this.query,
            placeholderKey: 'ui.home.searchComposer',
            fieldId: 'composer.searchField',
            compact: this.metrics.isCompactHeight,
            languageStore: this.languageStore,
            controller: this.searchController,
            onQueryCommit: (next: string) => {
              this.query = next;
              this.syncRows();
            }
          })
        }
        .layoutWeight(1)

        Text(
          this.languageStore.text(
            this.language,
            'ui.home.songCountSuffix',
            makeSingleArgMap('count', `${this.resultCount}`)
          )
        )
          .fontSize(11.5)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.theme().goldBright)
          .padding({ left: 9, right: 9, top: 5, bottom: 5 })
          .backgroundColor(this.theme().goldSoft)
          .border({ width: 0.7, color: this.theme().borderGold, radius: 999 })
      }
      .width('100%')
      .alignItems(VerticalAlign.Center)
      .constraintSize({ maxWidth: this.metrics.homeMaxContentWidth ?? 9999 })
      .padding({
        left: this.metrics.safeAreaInsets.left + this.metrics.homeLeadingPadding,
        right: this.metrics.safeAreaInsets.right + this.metrics.homeTrailingPadding,
        bottom: 10
      })

      // Virtualized track grid
      if (this.resultCount === 0) {
        Text(this.languageStore.text(this.language, 'ui.home.noMatches'))
          .fontSize(14)
          .fontColor(this.theme().textSecondary)
          .padding({ left: this.metrics.safeAreaInsets.left + 12, right: this.metrics.safeAreaInsets.right + 12 })
          .width('100%')
          .layoutWeight(1)
          .textAlign(TextAlign.Center)
      } else {
        List({ space: this.metrics.homeGridSpacing }) {
          LazyForEach(this.rowSource, (row: ComposerRowItem) => {
            ListItem() {
              Row({ space: resolveGridColumnSpacing(this.metrics) }) {
                ForEach(row.entries, (entry: UiSongItem) => {
                  Column() {
                    SongCardView({
                      isDarkMode: this.isDarkMode,
                      language: this.language,
                      compact: this.metrics.isCompactGridCard || this.columnCount() >= 3,
                      coverHeight: this.metrics.homeCoverHeight,
                      isLoading: this.loadingSongId === entry.id,
                      isSelected: this.currentSong?.id === entry.id,
                      trackPrefix: 'composerTrack',
                      songId: entry.id,
                      song: entry,
                      languageStore: this.languageStore,
                      onSelect: () => {
                        this.searchController.endEditing();
                        this.onSelectSong(entry, this.lastFiltered);
                      },
                      onToggleFavorite: () => this.onToggleFavorite(entry.id),
                      onRequestPreview: (songId: string) => this.onRequestPreview(songId)
                    })
                  }
                  .layoutWeight(1)
                }, (entry: UiSongItem) => `${entry.id}-${entry.isFavorite}-${entry.playCount}-${entry.preview !== undefined ? entry.preview.notes.length : 0}`)

                if (row.entries.length < this.columnCount()) {
                  ForEach(
                    Array.from({ length: this.columnCount() - row.entries.length }, (_v: Object, idx: number) => idx),
                    (idx: number) => {
                      Column().layoutWeight(1)
                    },
                    (idx: number) => `cpad-${idx}`
                  )
                }
              }
              .width('100%')
              .alignItems(VerticalAlign.Top)
            }
            .width('100%')
            .constraintSize({ maxWidth: this.metrics.homeMaxContentWidth ?? 9999 })
            .padding({
              left: this.metrics.safeAreaInsets.left + this.metrics.homeLeadingPadding,
              right: this.metrics.safeAreaInsets.right + this.metrics.homeTrailingPadding
            })
          }, (row: ComposerRowItem) => row.key)
        }
        .cachedCount(4)
        .layoutWeight(1)
        .width('100%')
        .alignListItem(ListItemAlign.Center)
        .contentStartOffset(2)
        .contentEndOffset(this.currentSong !== undefined ? 8 : 24)
        .scrollBar(BarState.Off)
        .edgeEffect(EdgeEffect.Spring)
        .id('composer.scrollView')
        .onScrollStart(() => {
          if (this.searchController.isEditing) {
            this.searchController.endEditing();
          }
        })
      }

      // Unified elevated Mini-Player strip (whole-bar tap target, MusicNote + Title/Composer + Play/Pause + SkipNext)
      if (this.currentSong !== undefined) {
        Column() {
          Row({ space: 10 }) {
            Stack({ alignContent: Alignment.Center }) {
              UiIcon({ iconName: 'musicNote', iconSize: 15, iconColor: this.theme().goldBright })
            }
            .width(34)
            .height(34)
            .borderRadius(10)
            .backgroundColor(this.theme().goldSoft)

            Column({ space: 1.5 }) {
              Text(this.currentSong.title)
                .fontSize(13.5)
                .fontWeight(FontWeight.Bold)
                .fontColor(this.theme().textPrimary)
                .maxLines(1)
                .textOverflow({ overflow: TextOverflow.Ellipsis })
              Text(this.currentSong.composer)
                .fontSize(11.5)
                .fontColor(this.theme().gold)
                .maxLines(1)
                .textOverflow({ overflow: TextOverflow.Ellipsis })
            }
            .alignItems(HorizontalAlign.Start)
            .layoutWeight(1)

            Button({ type: ButtonType.Normal }) {
              UiIcon({
                iconName: this.isPlaying ? 'pause' : 'play',
                iconSize: 14,
                iconColor: '#0A0C12'
              })
            }
            .width(32)
            .height(32)
            .padding(0)
            .backgroundColor(SELECTION_GRADIENT_START)
            .borderRadius(16)
            .id('composer.miniPlayer.playPause')
            .onClick(() => this.onTogglePlay())

            Button({ type: ButtonType.Normal }) {
              UiIcon({
                iconName: 'next',
                iconSize: 14,
                iconColor: this.theme().textPrimary
              })
            }
            .width(32)
            .height(32)
            .padding(0)
            .backgroundColor(this.theme().surfaceHover)
            .border({ width: 0.7, color: this.theme().borderHairline, radius: 16 })
            .id('composer.miniPlayer.next')
            .onClick(() => this.onNextTrack())
          }
          .width('100%')
          .padding({ left: 10, right: 10, top: 8, bottom: 8 })
          .backgroundColor(this.theme().backgroundElevated)
          .border({ width: 0.9, color: this.theme().borderGold, radius: 14 })
          .shadow({ radius: 12, color: this.theme().isDark ? '#70000000' : '#24000000', offsetX: 0, offsetY: 3 })
          .onClick(() => this.onReturnToPlayer())
        }
        .width('100%')
        .constraintSize({ maxWidth: this.metrics.homeMaxContentWidth ?? 9999 })
        .padding({
          left: this.metrics.safeAreaInsets.left + this.metrics.homeLeadingPadding,
          right: this.metrics.safeAreaInsets.right + this.metrics.homeTrailingPadding,
          top: 6,
          bottom: 10
        })
        .backgroundColor(this.theme().pageGradientBottom)
        .id('composer.miniPlayer')
      }
    }
    .width('100%')
    .height('100%')
    .alignItems(HorizontalAlign.Center)
    // [1] Keep the gesture area outside the scrolling viewport.
    .padding({ bottom: this.metrics.safeAreaInsets.bottom })
    .linearGradient({
      direction: GradientDirection.Bottom,
      colors: [
        [this.theme().pageGradientTop, 0.0],
        [this.theme().pageGradientMiddle, 0.5],
        [this.theme().pageGradientBottom, 1.0]
      ]
    })
    .id('composerSongsView')
  }
}
