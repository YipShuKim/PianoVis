import { AdaptiveLayoutMetrics } from '../app/AdaptiveLayoutMetrics';
import { AppLanguage, AppLanguageStore } from '../app/AppLanguage';
import { PianoTheme, resolvePianoTheme, SELECTION_GRADIENT_START } from '../app/Theme';
import { LazyListDataSource } from './LazyListDataSource';
import { SongCardView } from './SongCardView';
import { SongSearchController, SongSearchField } from './SongSearchField';
import {
  PianoVisUiState,
  UiComposerFacet,
  UiSongItem,
  resolveGridColumnCount,
  resolveGridColumnSpacing,
  songMatchesQuery
} from './UiContracts';
import { UiIcon } from './UiIcons';

interface FavoriteRowItem {
  key: string;
  entries: UiSongItem[];
}

@Component
export struct FavoritesView {
  @Link state: PianoVisUiState;
  @Prop @Watch('syncRows') isDarkMode: boolean = true;
  @Prop @Watch('syncRows') language: AppLanguage = AppLanguage.SimplifiedChinese;
  @Prop @Watch('syncRows') loadingSongId: string = '';
  @Prop @Watch('syncRows') selectedSongId: string = '';
  @Prop @Watch('syncRows') feedKey: string = '';
  @Prop @Watch('syncRows') metrics: AdaptiveLayoutMetrics = new AdaptiveLayoutMetrics(390, 844);
  languageStore: AppLanguageStore = new AppLanguageStore();
  onBack: () => void = () => {};
  onSelectSong: (song: UiSongItem, filteredEntries: UiSongItem[]) => void = () => {};
  onToggleFavorite: (songId: string) => void = () => {};
  onRequestPreview: (songId: string) => void = () => {};

  @State private query: string = '';
  @State private selectedComposerKey: string = '';
  @State private resultCount: number = 0;
  private searchController: SongSearchController = new SongSearchController();
  private rowSource: LazyListDataSource<FavoriteRowItem> = new LazyListDataSource<FavoriteRowItem>();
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
    for (let i = 0; i < this.state.favoriteEntries.length; i++) {
      const entry = this.state.favoriteEntries[i];
      if (this.selectedComposerKey.length > 0 && entry.composerKey !== this.selectedComposerKey) {
        continue;
      }
      if (!songMatchesQuery(entry, this.query)) {
        continue;
      }
      filtered.push(entry);
    }
    this.lastFiltered = filtered;
    this.resultCount = filtered.length;

    const cols = this.columnCount();
    const rows: FavoriteRowItem[] = [];
    for (let i = 0; i < filtered.length; i += cols) {
      const slice = filtered.slice(i, i + cols);
      let sig = '';
      for (let j = 0; j < slice.length; j++) {
        const e = slice[j];
        const pLen = e.preview !== undefined ? e.preview.notes.length : 0;
        sig += `|${e.id}:${e.isFavorite ? 1 : 0}:${e.playCount}:${pLen}:${this.loadingSongId === e.id ? 1 : 0}:${this.selectedSongId === e.id ? 1 : 0}`;
      }
      rows.push({
        key: `frow-${i}-${cols}-${this.isDarkMode}-${this.language}${sig}`,
        entries: slice
      });
    }
    this.rowSource.replaceAll(rows);
  }

  @Builder
  private composerMenu() {
    Menu() {
      MenuItem({
        content: `${this.languageStore.text(this.language, 'ui.home.allComposers')} (${this.state.favoriteEntries.length})`,
        labelInfo: this.selectedComposerKey.length === 0 ? '✓' : ''
      })
        .selected(this.selectedComposerKey.length === 0)
        .onClick(() => {
          this.selectedComposerKey = '';
          this.syncRows();
        })

      ForEach(this.state.favoriteComposerFacets, (facet: UiComposerFacet) => {
        MenuItem({
          content: `${facet.displayName} (${facet.count})`,
          labelInfo: this.selectedComposerKey === facet.key ? '✓' : ''
        })
          .selected(this.selectedComposerKey === facet.key)
          .onClick(() => {
            this.selectedComposerKey = facet.key;
            this.syncRows();
          })
      }, (facet: UiComposerFacet) => facet.key)
    }
    .backgroundColor(this.theme().backgroundElevated)
  }

  build() {
    Column({ space: 0 }) {
      // Centered inline navigation bar matching iOS (no header count badge)
      Row({ space: 8 }) {
        Button({ type: ButtonType.Normal }) {
          UiIcon({ iconName: 'back', iconSize: 18, iconColor: this.theme().goldBright, strokeWidth: 2.2 })
        }
        .width(34)
        .height(34)
        .padding(0)
        .backgroundColor(this.theme().surface)
        .border({ width: 0.8, color: this.theme().borderHairline, radius: 17 })
        .id('favorites.backBtn')
        .accessibilityText(this.languageStore.text(this.language, 'native.back'))
        .onClick(() => {
          this.searchController.endEditing();
          this.onBack();
        })

        Text(this.languageStore.text(this.language, 'ui.home.favorites'))
          .fontSize(17.5)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.theme().textPrimary)
          .textAlign(TextAlign.Center)
          .layoutWeight(1)
          .maxLines(1)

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

      // Search & composer filter chips
      Column({ space: 8 }) {
        SongSearchField({
          isDarkMode: this.isDarkMode,
          language: this.language,
          confirmedQuery: this.query,
          placeholderKey: 'ui.home.searchFavorites',
          fieldId: 'favorites.searchField',
          compact: this.metrics.isCompactHeight,
          languageStore: this.languageStore,
          controller: this.searchController,
          onQueryCommit: (next: string) => {
            this.query = next;
            this.syncRows();
          }
        })

        if (this.state.favoriteComposerFacets.length > 0) {
          Row({ space: 6 }) {
            Scroll() {
              Row({ space: 6 }) {
                Button({ type: ButtonType.Normal }) {
                  Text(`${this.languageStore.text(this.language, 'ui.home.allComposers')} (${this.state.favoriteEntries.length})`)
                    .fontSize(11.5)
                    .fontWeight(this.selectedComposerKey.length === 0 ? FontWeight.Bold : FontWeight.Medium)
                    .fontColor(this.selectedComposerKey.length === 0 ? '#0A0C12' : this.theme().textSecondary)
                }
                .height(28)
                .padding({ left: 10, right: 10 })
                .backgroundColor(this.selectedComposerKey.length === 0 ? SELECTION_GRADIENT_START : this.theme().surface)
                .border({ width: 0.8, color: this.theme().borderHairline, radius: 999 })
                .id('favorites.composer.all')
                .onClick(() => {
                  this.selectedComposerKey = '';
                  this.syncRows();
                })

                ForEach(this.state.favoriteComposerFacets, (facet: UiComposerFacet) => {
                  Button({ type: ButtonType.Normal }) {
                    Text(`${facet.displayName} (${facet.count})`)
                      .fontSize(11.5)
                      .fontWeight(this.selectedComposerKey === facet.key ? FontWeight.Bold : FontWeight.Medium)
                      .fontColor(this.selectedComposerKey === facet.key ? '#0A0C12' : this.theme().textSecondary)
                      .maxLines(1)
                  }
                  .height(28)
                  .padding({ left: 10, right: 10 })
                  .backgroundColor(this.selectedComposerKey === facet.key ? SELECTION_GRADIENT_START : this.theme().surface)
                  .border({ width: 0.8, color: this.theme().borderHairline, radius: 999 })
                  .id(`favorites.composer.${facet.key}`)
                  .onClick(() => {
                    this.selectedComposerKey = facet.key;
                    this.syncRows();
                  })
                }, (facet: UiComposerFacet) => facet.key)
              }
            }
            .scrollable(ScrollDirection.Horizontal)
            .scrollBar(BarState.Off)
            .align(Alignment.Start)
            .layoutWeight(1)

            if (this.state.favoriteComposerFacets.length > 3) {
              Button({ type: ButtonType.Normal }) {
                UiIcon({
                  iconName: 'filter',
                  iconSize: 13,
                  iconColor: this.selectedComposerKey.length > 0 ? this.theme().goldBright : this.theme().textSecondary
                })
              }
              .width(28)
              .height(28)
              .padding(0)
              .backgroundColor(this.selectedComposerKey.length > 0 ? this.theme().goldSoft : this.theme().surface)
              .border({
                width: 0.8,
                color: this.selectedComposerKey.length > 0 ? this.theme().borderGold : this.theme().borderHairline,
                radius: 14
              })
              .bindMenu(this.composerMenu())
              .id('favorites.composer.menu')
            }
          }
          .width('100%')
          .alignItems(VerticalAlign.Center)
        }
      }
      .width('100%')
      .constraintSize({ maxWidth: this.metrics.homeMaxContentWidth ?? 9999 })
      .padding({
        left: this.metrics.safeAreaInsets.left + this.metrics.homeLeadingPadding,
        right: this.metrics.safeAreaInsets.right + this.metrics.homeTrailingPadding,
        bottom: 10
      })

      // Virtualized results grid
      if (this.resultCount === 0) {
        Text(
          this.state.favoriteEntries.length === 0
            ? this.languageStore.text(this.language, 'ui.home.favoritesEmpty')
            : this.languageStore.text(this.language, 'ui.home.noMatches')
        )
          .fontSize(14)
          .fontColor(this.theme().textSecondary)
          .padding({ left: this.metrics.safeAreaInsets.left + 12, right: this.metrics.safeAreaInsets.right + 12 })
          .width('100%')
          .layoutWeight(1)
          .textAlign(TextAlign.Center)
      } else {
        List({ space: this.metrics.homeGridSpacing }) {
          LazyForEach(this.rowSource, (row: FavoriteRowItem) => {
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
                      isSelected: this.selectedSongId === entry.id,
                      trackPrefix: 'favoriteTrack',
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
                    (idx: number) => `fpad-${idx}`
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
          }, (row: FavoriteRowItem) => row.key)
        }
        .cachedCount(4)
        .layoutWeight(1)
        .width('100%')
        .alignListItem(ListItemAlign.Center)
        .contentStartOffset(2)
        .contentEndOffset(24)
        .scrollBar(BarState.Off)
        .edgeEffect(EdgeEffect.Spring)
        .id('favorites.scrollView')
        .onScrollStart(() => {
          if (this.searchController.isEditing) {
            this.searchController.endEditing();
          }
        })
        .gesture(
          PanGesture({ direction: PanDirection.Vertical, distance: 8 })
            .onActionStart(() => {
              if (this.searchController.isEditing) {
                this.searchController.endEditing();
              }
            })
        )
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
    .id('favoritesView')
  }
}
