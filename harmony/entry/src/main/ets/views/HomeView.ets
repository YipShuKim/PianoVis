import { AdaptiveLayoutMetrics } from '../app/AdaptiveLayoutMetrics';
import { AppLanguage, AppLanguageStore } from '../app/AppLanguage';
import { PianoTheme, resolvePianoTheme, SELECTION_GRADIENT_END, SELECTION_GRADIENT_START } from '../app/Theme';
import { LanguageMenu } from './LanguageMenu';
import { LazyListDataSource } from './LazyListDataSource';
import { SongCardView } from './SongCardView';
import { SongSearchController, SongSearchField } from './SongSearchField';
import {
  PianoVisUiState,
  UiCategoryItem,
  UiComposerFacet,
  UiDifficultyFilter,
  UiGroupMode,
  UiHomeFilterState,
  UiKeyFilter,
  UiSectionGroup,
  UiSongCategory,
  UiSongItem,
  UiSortMode,
  makeSingleArgMap,
  resolveGridColumnCount,
  resolveGridColumnSpacing
} from './UiContracts';
import { UiIcon } from './UiIcons';

type HomeFeedItemKind =
  | 'categories'
  | 'filters'
  | 'errorBanner'
  | 'statusBanner'
  | 'favorites'
  | 'importedHeader'
  | 'importedRow'
  | 'crossCategory'
  | 'loading'
  | 'empty'
  | 'sectionHeader'
  | 'cardRow';

interface HomeFeedItem {
  key: string;
  kind: HomeFeedItemKind;
  sectionTitle?: string;
  sectionCount?: number;
  entries?: UiSongItem[];
  importedEntry?: UiSongItem;
}

@Component
struct HomeFilterChipView {
  @Prop isDarkMode: boolean = true;
  @Prop label: string = '';
  @Prop active: boolean = false;
  @Prop compact: boolean = false;
  @Prop controlId: string = '';

  private theme(): PianoTheme {
    return resolvePianoTheme(this.isDarkMode);
  }

  build() {
    Row({ space: 2 }) {
      Text(this.label)
        .fontSize(this.compact ? 10.5 : 11.5)
        .fontWeight(this.active ? FontWeight.Bold : FontWeight.Medium)
        .fontColor(this.active ? this.theme().goldBright : this.theme().textSecondary)
        .maxLines(1)
      UiIcon({
        iconName: 'chevronDown',
        iconSize: 9.5,
        iconColor: this.active ? this.theme().goldBright : this.theme().textMuted,
        strokeWidth: 2
      })
    }
    .height(27)
    .padding({ left: this.compact ? 7 : 9, right: this.compact ? 6 : 8 })
    .backgroundColor(this.active ? this.theme().goldSoft : this.theme().surface)
    .border({ width: 0.8, color: this.active ? this.theme().borderGold : this.theme().borderHairline, radius: 999 })
    .id(this.controlId)
  }
}

@Component
export struct HomeView {
  @Link state: PianoVisUiState;
  @Prop @Watch('syncFeed') isDarkMode: boolean = true;
  @Prop @Watch('syncFeed') language: AppLanguage = AppLanguage.SimplifiedChinese;
  @Prop @Watch('syncFeed') loadingSongId: string = '';
  @Prop @Watch('syncFeed') selectedSongId: string = '';
  @Prop @Watch('syncFeed') isCatalogLoaded: boolean = true;
  @Prop @Watch('syncFeed') errorBanner: string = '';
  @Prop @Watch('syncFeed') statusBanner: string = '';
  @Prop totalCatalogCount: number = 0;
  @Prop shownCatalogCount: number = 0;
  @Prop @Watch('syncFeed') feedKey: string = '';
  @Prop @Watch('syncFeed') metrics: AdaptiveLayoutMetrics = new AdaptiveLayoutMetrics(390, 844);
  languageStore: AppLanguageStore = new AppLanguageStore();

  private categories(): UiCategoryItem[] {
    return this.state.categories;
  }

  private composerFacets(): UiComposerFacet[] {
    return this.state.composerFacets;
  }

  private homeSections(): UiSectionGroup[] {
    return this.state.homeSections;
  }

  private favoriteEntries(): UiSongItem[] {
    return this.state.favoriteEntries;
  }

  private importedEntries(): UiSongItem[] {
    return this.state.importedEntries;
  }

  private filter(): UiHomeFilterState {
    return this.state.filter;
  }

  onToggleTheme: () => void = () => {};
  onChangeLanguage: (lang: AppLanguage) => void = () => {};
  onOpenLibraryManager: () => void = () => {};
  onOpenAllFavorites: () => void = () => {};
  onSearchQueryChange: (query: string) => void = () => {};
  onSelectCategory: (category: 'all' | UiSongCategory) => void = () => {};
  onSelectComposerKey: (key: string) => void = () => {};
  onChangeSortMode: (mode: UiSortMode) => void = () => {};
  onChangeGroupMode: (mode: UiGroupMode) => void = () => {};
  onChangeKeyFilter: (filter: UiKeyFilter) => void = () => {};
  onChangeDifficultyFilter: (filter: UiDifficultyFilter, exactGrade: number) => void = () => {};
  onResetFilters: () => void = () => {};
  onSelectSong: (song: UiSongItem) => void = () => {};
  onToggleFavorite: (songId: string) => void = () => {};
  onDeleteImportedMidi: (songId: string) => void = () => {};
  onDismissBanner: (isError: boolean) => void = () => {};
  onRequestPreview: (songId: string) => void = () => {};

  @State private showExpandedFilters: boolean = false;
  @State private showAllComposers: boolean = false;
  private searchController: SongSearchController = new SongSearchController();
  private feedSource: LazyListDataSource<HomeFeedItem> = new LazyListDataSource<HomeFeedItem>();

  aboutToAppear(): void {
    this.syncFeed();
  }

  private syncFeed(): void {
    const rows: HomeFeedItem[] = [];
    rows.push({ key: `cats-${this.language}-${this.isDarkMode}-${this.filter().selectedCategory}-${this.categories().length}`, kind: 'categories' });
    rows.push({ key: `flts-${this.language}-${this.isDarkMode}-${this.showExpandedFilters}-${this.showAllComposers}-${this.filter().sortMode}-${this.filter().groupMode}-${this.filter().keyFilter}-${this.filter().difficultyFilter}-${this.filter().selectedComposerKey}`, kind: 'filters' });

    if (this.errorBanner.length > 0) {
      rows.push({ key: `err-${this.errorBanner}`, kind: 'errorBanner' });
    }
    if (this.statusBanner.length > 0) {
      rows.push({ key: `ok-${this.statusBanner}`, kind: 'statusBanner' });
    }
    if (this.filter().searchQuery.length === 0) {
      rows.push({ key: `favs-${this.language}-${this.isDarkMode}-${this.favoriteEntries().length}-${this.selectedSongId}`, kind: 'favorites' });
    }
    if (this.importedEntries().length > 0) {
      rows.push({ key: `imp-hdr-${this.importedEntries().length}`, kind: 'importedHeader' });
      for (let i = 0; i < this.importedEntries().length; i++) {
        const entry = this.importedEntries()[i];
        rows.push({ key: `imp-${entry.id}`, kind: 'importedRow', importedEntry: entry });
      }
    }
    if (this.filter().isCrossCategoryFallback) {
      rows.push({ key: `cross-${this.filter().crossCategoryCount}-${this.language}`, kind: 'crossCategory' });
    }

    if (!this.isCatalogLoaded) {
      rows.push({ key: `loading-${this.isDarkMode}-${this.language}`, kind: 'loading' });
    } else if (this.homeSections().length === 0) {
      rows.push({ key: `empty-${this.isDarkMode}-${this.language}`, kind: 'empty' });
    } else {
      const cols = this.columnCount();
      for (let s = 0; s < this.homeSections().length; s++) {
        const section = this.homeSections()[s];
        if (section.title.length > 0) {
          rows.push({
            key: `sh-${section.id}-${section.entries.length}-${this.language}-${this.isDarkMode}`,
            kind: 'sectionHeader',
            sectionTitle: section.title,
            sectionCount: section.entries.length
          });
        }
        for (let i = 0; i < section.entries.length; i += cols) {
          const slice = section.entries.slice(i, i + cols);
          let sig = '';
          for (let j = 0; j < slice.length; j++) {
            const e = slice[j];
            const pLen = e.preview !== undefined ? e.preview.notes.length : 0;
            sig += `|${e.id}:${e.isFavorite ? 1 : 0}:${e.playCount}:${pLen}:${this.loadingSongId === e.id ? 1 : 0}:${this.selectedSongId === e.id ? 1 : 0}`;
          }
          rows.push({
            key: `row-${section.id}-${i}-${cols}-${this.isDarkMode}-${this.language}${sig}`,
            kind: 'cardRow',
            entries: slice
          });
        }
      }
    }
    this.feedSource.replaceAll(rows);
  }

  private theme(): PianoTheme {
    return resolvePianoTheme(this.isDarkMode);
  }

  private columnCount(): number {
    return resolveGridColumnCount(this.metrics);
  }

  private chunkEntries(entries: UiSongItem[], cols: number): UiSongItem[][] {
    const safeCols = Math.max(1, cols);
    const rows: UiSongItem[][] = [];
    for (let i = 0; i < entries.length; i += safeCols) {
      rows.push(entries.slice(i, i + safeCols));
    }
    return rows;
  }

  private activeFilterBadgeCount(): number {
    let count = 0;
    if (this.filter().keyFilter !== 'all') {
      count++;
    }
    if (this.filter().difficultyFilter !== 'all') {
      count++;
    }
    if (this.filter().sortMode !== 'popular') {
      count++;
    }
    if (this.filter().groupMode !== 'none') {
      count++;
    }
    return count;
  }

  private nonZeroCategories(): UiCategoryItem[] {
    const out: UiCategoryItem[] = [];
    for (let i = 0; i < this.categories().length; i++) {
      const item = this.categories()[i];
      if (item.id === 'all' || item.count > 0) {
        out.push(item);
      }
    }
    return out;
  }

  private sortModeLabel(mode: UiSortMode): string {
    return this.languageStore.text(this.language, `ui.home.sortModes.${mode}`);
  }

  private groupModeLabel(mode: UiGroupMode): string {
    return this.languageStore.text(this.language, `ui.home.groupModes.${mode}`);
  }

  private keyFilterLabel(keyFilter: UiKeyFilter): string {
    return this.languageStore.text(this.language, `ui.home.keyFilters.${keyFilter}`);
  }

  @Builder
  private sortMenu() {
    Menu() {
      ForEach(
        ['popular', 'difficulty-asc', 'difficulty-desc', 'duration-asc', 'duration-desc', 'bpm-desc', 'title'] as UiSortMode[],
        (mode: UiSortMode) => {
          MenuItem({ content: this.sortModeLabel(mode), labelInfo: this.filter().sortMode === mode ? '✓' : '' })
            .selected(this.filter().sortMode === mode)
            .onClick(() => this.onChangeSortMode(mode))
        },
        (mode: UiSortMode) => mode
      )
    }
    .backgroundColor(this.theme().backgroundElevated)
  }

  @Builder
  private groupMenu() {
    Menu() {
      ForEach(
        ['category', 'artist', 'difficulty', 'key', 'none'] as UiGroupMode[],
        (mode: UiGroupMode) => {
          MenuItem({ content: this.groupModeLabel(mode), labelInfo: this.filter().groupMode === mode ? '✓' : '' })
            .selected(this.filter().groupMode === mode)
            .onClick(() => this.onChangeGroupMode(mode))
        },
        (mode: UiGroupMode) => mode
      )
    }
    .backgroundColor(this.theme().backgroundElevated)
  }

  @Builder
  private keyMenu() {
    Menu() {
      ForEach(
        ['all', 'natural', 'sharp', 'flat'] as UiKeyFilter[],
        (k: UiKeyFilter) => {
          MenuItem({ content: this.keyFilterLabel(k), labelInfo: this.filter().keyFilter === k ? '✓' : '' })
            .selected(this.filter().keyFilter === k)
            .onClick(() => this.onChangeKeyFilter(k))
        },
        (k: UiKeyFilter) => k
      )
    }
    .backgroundColor(this.theme().backgroundElevated)
  }

  @Builder
  private difficultyMenu() {
    Menu() {
      MenuItem({
        content: this.languageStore.text(this.language, 'ui.home.allGrades'),
        labelInfo: this.filter().difficultyFilter === 'all' ? '✓' : ''
      }).onClick(() => this.onChangeDifficultyFilter('all', 0))
      MenuItem({
        content: this.languageStore.text(this.language, 'ui.home.tierBeginner'),
        labelInfo: this.filter().difficultyFilter === 'beginner' ? '✓' : ''
      }).onClick(() => this.onChangeDifficultyFilter('beginner', 0))
      MenuItem({
        content: this.languageStore.text(this.language, 'ui.home.tierIntermediate'),
        labelInfo: this.filter().difficultyFilter === 'intermediate' ? '✓' : ''
      }).onClick(() => this.onChangeDifficultyFilter('intermediate', 0))
      MenuItem({
        content: this.languageStore.text(this.language, 'ui.home.tierAdvanced'),
        labelInfo: this.filter().difficultyFilter === 'advanced' ? '✓' : ''
      }).onClick(() => this.onChangeDifficultyFilter('advanced', 0))
      MenuItem({
        content: this.languageStore.text(this.language, 'ui.home.tierVirtuoso'),
        labelInfo: this.filter().difficultyFilter === 'virtuoso' ? '✓' : ''
      }).onClick(() => this.onChangeDifficultyFilter('virtuoso', 0))
    }
    .backgroundColor(this.theme().backgroundElevated)
  }

  @Builder
  private brandMark(logoSize: number) {
    Stack({ alignContent: Alignment.Center }) {
      Row({ space: 2 }) {
        Column().width(3).height(logoSize * 0.56).backgroundColor('#0A0C12').borderRadius(1.5)
        Column().width(3).height(logoSize * 0.42).backgroundColor('#0A0C12').borderRadius(1.5)
        Column().width(3).height(logoSize * 0.62).backgroundColor('#0A0C12').borderRadius(1.5)
      }
    }
    .width(logoSize)
    .height(logoSize)
    .linearGradient({
      direction: GradientDirection.Bottom,
      colors: [[SELECTION_GRADIENT_START, 0.0], [SELECTION_GRADIENT_END, 1.0]]
    })
    .borderRadius(8)
    .shadow({ radius: 6, color: '#42D4AF5A', offsetX: 0, offsetY: 1.5 })
  }

  @Builder
  private headerSection() {
    Row({ space: 8 }) {
      Row({ space: 8 }) {
        this.brandMark(this.metrics.isCompactHeight ? 28 : 30)

        Column({ space: 1 }) {
          Text('PianoVis')
            .fontSize(this.metrics.isCompactHeight ? 18 : 20)
            .fontWeight(FontWeight.Bold)
            .fontColor(this.theme().gold)
            .maxLines(1)
          if (!this.metrics.isCompactHeight || this.metrics.heightVp >= 420) {
            Text(this.languageStore.text(this.language, 'ui.home.subtitle'))
              .fontSize(10.5)
              .fontWeight(FontWeight.Medium)
              .fontColor(this.theme().textMuted)
              .maxLines(1)
              .textOverflow({ overflow: TextOverflow.Ellipsis })
          }
        }
        .alignItems(HorizontalAlign.Start)
        .layoutWeight(1)
      }
      .layoutWeight(1)
      .alignItems(VerticalAlign.Center)

      Row({ space: 6 }) {
        Button({ type: ButtonType.Normal }) {
          Row({ space: 4 }) {
            UiIcon({
              iconName: 'library',
              iconSize: 14.5,
              iconColor: this.theme().goldBright,
              strokeWidth: 1.6
            })
            if (this.metrics.widthVp >= 360) {
              Text(this.languageStore.text(this.language, 'native.library'))
                .fontSize(11.5)
                .fontWeight(FontWeight.Bold)
                .fontColor(this.theme().goldBright)
                .maxLines(1)
            }
          }
        }
        .height(30)
        .padding({ left: this.metrics.widthVp >= 360 ? 10 : 8, right: this.metrics.widthVp >= 360 ? 10 : 8 })
        .backgroundColor(this.theme().surface)
        .border({ width: 0.8, color: this.theme().borderGold, radius: 999 })
        .id('home.libraryManagerBtn')
        .accessibilityText(this.languageStore.text(this.language, 'native.openLibraryManager'))
        .onClick(() => {
          this.searchController.endEditing();
          this.onOpenLibraryManager();
        })

        LanguageMenu({
          isDarkMode: this.isDarkMode,
          language: this.language,
          buttonSize: 30,
          controlId: 'home.languageMenu',
          languageStore: this.languageStore,
          onSelectLanguage: (lang: AppLanguage) => {
            this.onChangeLanguage(lang);
          }
        })

        Button({ type: ButtonType.Normal }) {
          UiIcon({
            iconName: this.isDarkMode ? 'sun' : 'moon',
            iconSize: 14,
            iconColor: this.theme().goldBright,
            strokeWidth: 1.9
          })
        }
        .width(30)
        .height(30)
        .padding(0)
        .backgroundColor(this.theme().surface)
        .border({ width: 0.8, color: this.theme().borderHairline, radius: 999 })
        .id('home.themeToggleBtn')
        .accessibilityText(this.languageStore.text(this.language, 'native.toggleTheme'))
        .onClick(() => {
          this.onToggleTheme();
        })
      }
      .alignItems(VerticalAlign.Center)
    }
    .width('100%')
    .alignItems(VerticalAlign.Center)
  }

  @Builder
  private categoryPillsRow() {
    Scroll() {
      Row({ space: 6 }) {
        ForEach(this.nonZeroCategories(), (cat: UiCategoryItem) => {
          Button({ type: ButtonType.Normal }) {
            Row({ space: 4 }) {
              Text(cat.label)
                .fontSize(12)
                .fontWeight(this.filter().selectedCategory === cat.id ? FontWeight.Bold : FontWeight.Medium)
                .fontColor(this.filter().selectedCategory === cat.id ? '#0A0C12' : this.theme().textSecondary)
                .maxLines(1)
              Text(`${cat.count}`)
                .fontSize(10.5)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.filter().selectedCategory === cat.id ? '#C70A0C12' : this.theme().gold)
                .maxLines(1)
            }
          }
          .height(30)
          .padding({ left: 10, right: 10 })
          .backgroundColor(
            this.filter().selectedCategory === cat.id
              ? SELECTION_GRADIENT_START
              : this.theme().surface
          )
          .border({
            width: 0.8,
            color: this.filter().selectedCategory === cat.id ? SELECTION_GRADIENT_END : this.theme().borderHairline,
            radius: 999
          })
          .id(`home.category.${cat.id}`)
          .onClick(() => {
            this.searchController.endEditing();
            this.onSelectCategory(cat.id);
          })
        }, (cat: UiCategoryItem) => `${cat.id}-${cat.count}`)
      }
      .padding({ right: 4 })
    }
    .scrollable(ScrollDirection.Horizontal)
    .scrollBar(BarState.Off)
    .align(Alignment.Start)
    .width('100%')
  }

  @Builder
  private filterChip(label: string, active: boolean, controlId: string) {
    HomeFilterChipView({
      isDarkMode: this.isDarkMode,
      label: label,
      active: active,
      compact: this.metrics.widthVp < 460,
      controlId: controlId
    })
  }

  @Builder
  private filterControlsSection() {
    Column({ space: 6 }) {
      Scroll() {
        Row({ space: this.metrics.widthVp < 460 ? 4.5 : 6 }) {
          // Sort menu
          Row() {
            HomeFilterChipView({
              isDarkMode: this.isDarkMode,
              label: this.sortModeLabel(this.filter().sortMode),
              active: this.filter().sortMode !== 'popular',
              compact: this.metrics.widthVp < 460,
              controlId: 'home.filter.sort'
            })
          }
          .bindMenu(this.sortMenu())

          // Group menu
          Row() {
            HomeFilterChipView({
              isDarkMode: this.isDarkMode,
              label: this.groupModeLabel(this.filter().groupMode),
              active: this.filter().groupMode !== 'none',
              compact: this.metrics.widthVp < 460,
              controlId: 'home.filter.group'
            })
          }
          .bindMenu(this.groupMenu())

          // Key menu
          Row() {
            HomeFilterChipView({
              isDarkMode: this.isDarkMode,
              label: this.keyFilterLabel(this.filter().keyFilter),
              active: this.filter().keyFilter !== 'all',
              compact: this.metrics.widthVp < 460,
              controlId: 'home.filter.key'
            })
          }
          .bindMenu(this.keyMenu())

          // Difficulty menu
          Row() {
            HomeFilterChipView({
              isDarkMode: this.isDarkMode,
              label: this.languageStore.text(this.language, 'ui.home.difficultyLabel'),
              active: this.filter().difficultyFilter !== 'all',
              compact: this.metrics.widthVp < 460,
              controlId: 'home.filter.difficulty'
            })
          }
          .bindMenu(this.difficultyMenu())

          // Composer filter toggle
          if (this.composerFacets().length > 0) {
            Button({ type: ButtonType.Normal }) {
              Row({ space: 3 }) {
                UiIcon({
                  iconName: 'filter',
                  iconSize: 11,
                  iconColor: this.showExpandedFilters || this.filter().selectedComposerKey.length > 0
                    ? this.theme().goldBright
                    : this.theme().textSecondary
                })
                Text(this.languageStore.text(this.language, 'ui.home.filterToggle'))
                  .fontSize(11.5)
                  .fontWeight(FontWeight.Medium)
                  .fontColor(this.showExpandedFilters || this.filter().selectedComposerKey.length > 0
                    ? this.theme().goldBright
                    : this.theme().textSecondary)
              }
            }
            .height(28)
            .padding({ left: 9, right: 9 })
            .backgroundColor(this.showExpandedFilters ? this.theme().goldSoft : this.theme().surface)
            .border({
              width: 0.8,
              color: this.showExpandedFilters ? this.theme().borderGold : this.theme().borderHairline,
              radius: 999
            })
            .id('home.filter.composerToggle')
            .onClick(() => {
              this.showExpandedFilters = !this.showExpandedFilters;
              this.syncFeed();
            })
          }

          if (this.activeFilterBadgeCount() > 0 || this.filter().selectedComposerKey.length > 0) {
            Button({ type: ButtonType.Normal }) {
              Text(this.languageStore.text(this.language, 'ui.home.clearFiltersShort'))
                .fontSize(11.5)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.theme().rose)
            }
            .height(28)
            .padding({ left: 9, right: 9 })
            .backgroundColor(Color.Transparent)
            .id('home.filter.reset')
            .onClick(() => {
              this.onResetFilters();
            })
          }
        }
        .padding({ right: 4 })
      }
      .scrollable(ScrollDirection.Horizontal)
      .scrollBar(BarState.Off)
      .align(Alignment.Start)
      .width('100%')

      if (this.showExpandedFilters && this.composerFacets().length > 0) {
        Scroll() {
          Row({ space: 6 }) {
            Button({ type: ButtonType.Normal }) {
              Text(this.languageStore.text(this.language, 'ui.home.all'))
                .fontSize(11)
                .fontWeight(this.filter().selectedComposerKey.length === 0 ? FontWeight.Bold : FontWeight.Medium)
                .fontColor(this.filter().selectedComposerKey.length === 0 ? '#0A0C12' : this.theme().textSecondary)
            }
            .height(26)
            .padding({ left: 9, right: 9 })
            .backgroundColor(this.filter().selectedComposerKey.length === 0 ? SELECTION_GRADIENT_START : this.theme().surface)
            .border({ width: 0.8, color: this.theme().borderHairline, radius: 999 })
            .onClick(() => this.onSelectComposerKey(''))

            ForEach(
              this.showAllComposers ? this.composerFacets() : this.composerFacets().slice(0, 14),
              (facet: UiComposerFacet) => {
                Button({ type: ButtonType.Normal }) {
                  Text(`${facet.displayName} (${facet.count})`)
                    .fontSize(11)
                    .fontWeight(this.filter().selectedComposerKey === facet.key ? FontWeight.Bold : FontWeight.Medium)
                    .fontColor(this.filter().selectedComposerKey === facet.key ? '#0A0C12' : this.theme().textSecondary)
                    .maxLines(1)
                }
                .height(26)
                .padding({ left: 9, right: 9 })
                .backgroundColor(this.filter().selectedComposerKey === facet.key ? SELECTION_GRADIENT_START : this.theme().surface)
                .border({ width: 0.8, color: this.theme().borderHairline, radius: 999 })
                .onClick(() => this.onSelectComposerKey(facet.key))
              },
              (facet: UiComposerFacet) => facet.key
            )

            if (this.composerFacets().length > 14) {
              Button({ type: ButtonType.Normal }) {
                Text(
                  this.showAllComposers
                    ? this.languageStore.text(this.language, 'ui.home.collapseArtists')
                    : this.languageStore.text(
                      this.language,
                      'ui.home.expandAllArtists',
                      makeSingleArgMap('count', `${this.composerFacets().length}`)
                    )
                )
                  .fontSize(11)
                  .fontWeight(FontWeight.Medium)
                  .fontColor(this.theme().goldBright)
              }
              .height(26)
              .padding({ left: 8, right: 8 })
              .backgroundColor(this.theme().goldSoft)
              .border({ width: 0.8, color: this.theme().borderGold, radius: 999 })
              .onClick(() => {
                this.showAllComposers = !this.showAllComposers;
                this.syncFeed();
              })
            }
          }
        }
        .scrollable(ScrollDirection.Horizontal)
        .scrollBar(BarState.Off)
        .width('100%')
      }
    }
    .width('100%')
  }

  @Builder
  private bannerRow(message: string, isError: boolean) {
    Row({ space: 8 }) {
      UiIcon({
        iconName: isError ? 'warning' : 'check',
        iconSize: 14,
        iconColor: isError ? this.theme().rose : this.theme().emerald
      })
      Text(message)
        .fontSize(12)
        .fontColor(this.theme().textPrimary)
        .layoutWeight(1)
        .maxLines(3)
      Button({ type: ButtonType.Normal }) {
        UiIcon({ iconName: 'close', iconSize: 11, iconColor: this.theme().textMuted })
      }
      .width(24)
      .height(24)
      .padding(0)
      .backgroundColor(Color.Transparent)
      .onClick(() => this.onDismissBanner(isError))
    }
    .width('100%')
    .padding({ left: 12, right: 8, top: 8, bottom: 8 })
    .backgroundColor(this.theme().surface)
    .border({
      width: 0.9,
      color: isError ? this.theme().rose : this.theme().emerald,
      radius: 10
    })
  }

  @Builder
  private favoritesCarouselSection() {
    Column({ space: 8 }) {
      Row({ space: 6 }) {
        UiIcon({ iconName: 'heartFill', iconSize: 13, iconColor: this.theme().rose })
        Text(this.languageStore.text(this.language, 'ui.home.favorites'))
          .fontSize(16)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.theme().textPrimary)
        Text(`${this.favoriteEntries().length}`)
          .fontSize(11)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.theme().gold)
          .padding({ left: 6, right: 6, top: 1.5, bottom: 1.5 })
          .backgroundColor(this.theme().goldSoft)
          .borderRadius(999)
        Blank()
        if (this.favoriteEntries().length > 0) {
          Button({ type: ButtonType.Normal }) {
            Row({ space: 2 }) {
              Text(this.languageStore.text(this.language, 'ui.home.viewAll'))
                .fontSize(12)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.theme().goldBright)
              UiIcon({ iconName: 'chevronRight', iconSize: 12, iconColor: this.theme().goldBright })
            }
          }
          .height(26)
          .padding({ left: 8, right: 4 })
          .backgroundColor(Color.Transparent)
          .id('home.favorites.viewAll')
          .onClick(() => {
            this.searchController.endEditing();
            this.onOpenAllFavorites();
          })
        }
      }
      .width('100%')

      if (this.favoriteEntries().length === 0) {
        Text(this.languageStore.text(this.language, 'ui.home.favoritesEmpty'))
          .fontSize(12)
          .fontColor(this.theme().textMuted)
          .padding({ left: 12, right: 12, top: 12, bottom: 12 })
          .width('100%')
          .backgroundColor(this.theme().surface)
          .border({ width: 0.8, color: this.theme().borderHairline, radius: 12 })
      } else {
        Scroll() {
          Row({ space: 10 }) {
            ForEach(this.favoriteEntries().slice(0, 12), (entry: UiSongItem) => {
              Column() {
                SongCardView({
                  isDarkMode: this.isDarkMode,
                  language: this.language,
                  compact: true,
                  coverHeight: 74,
                  isLoading: this.loadingSongId === entry.id,
                  isSelected: this.selectedSongId === entry.id,
                  trackPrefix: 'homeFavorite',
                  songId: entry.id,
                  song: entry,
                  languageStore: this.languageStore,
                  onSelect: () => {
                    this.searchController.endEditing();
                    this.onSelectSong(entry);
                  },
                  onToggleFavorite: () => this.onToggleFavorite(entry.id),
                  onRequestPreview: (songId: string) => this.onRequestPreview(songId)
                })
              }
              .width(this.metrics.isWide ? 228 : 196)
            }, (entry: UiSongItem) => `fav-${entry.id}-${entry.isFavorite}-${entry.playCount}-${entry.preview !== undefined ? entry.preview.notes.length : 0}`)
          }
          .padding({ bottom: 2 })
        }
        .scrollable(ScrollDirection.Horizontal)
        .scrollBar(BarState.Off)
        .align(Alignment.Start)
        .width('100%')
      }
    }
    .width('100%')
    .id('home.favoritesSection')
  }

  @Builder
  private importedMidiSection() {
    Column({ space: 8 }) {
      Row({ space: 6 }) {
        UiIcon({ iconName: 'midi', iconSize: 13, iconColor: this.theme().leftHand })
        Text(this.languageStore.text(this.language, 'ui.home.importedSectionTitle'))
          .fontSize(16)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.theme().textPrimary)
        Text(`${this.importedEntries().length}`)
          .fontSize(11)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.theme().leftHand)
          .padding({ left: 6, right: 6, top: 1.5, bottom: 1.5 })
          .backgroundColor(this.theme().leftHandSoft)
          .borderRadius(999)
      }
      .width('100%')

      ForEach(this.importedEntries(), (entry: UiSongItem) => {
        Row({ space: 10 }) {
          Column({ space: 2 }) {
            Text(entry.title)
              .fontSize(14)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.theme().textPrimary)
              .maxLines(1)
              .textOverflow({ overflow: TextOverflow.Ellipsis })
            Text(`${entry.keySignatureLabel} · ${Math.round(entry.bpm)} BPM`)
              .fontSize(11.5)
              .fontColor(this.theme().textMuted)
          }
          .alignItems(HorizontalAlign.Start)
          .layoutWeight(1)
          .onClick(() => {
            this.searchController.endEditing();
            this.onSelectSong(entry);
          })

          Button({ type: ButtonType.Normal }) {
            UiIcon({ iconName: 'trash', iconSize: 14, iconColor: this.theme().rose })
          }
          .width(34)
          .height(34)
          .padding(0)
          .backgroundColor(this.theme().surfaceHover)
          .borderRadius(9)
          .id(`home.deleteImported.${entry.id}`)
          .onClick(() => this.onDeleteImportedMidi(entry.id))
        }
        .width('100%')
        .padding({ left: 12, right: 10, top: 9, bottom: 9 })
        .backgroundColor(this.theme().cardBackground)
        .border({ width: 0.8, color: this.theme().borderHairline, radius: 12 })
      }, (entry: UiSongItem) => entry.id)
    }
    .width('100%')
  }

  @Builder
  private responsiveCardRow(rowEntries: UiSongItem[], rowCols: number) {
    Row({ space: resolveGridColumnSpacing(this.metrics) }) {
      ForEach(rowEntries, (entry: UiSongItem) => {
        Column() {
          SongCardView({
            isDarkMode: this.isDarkMode,
            language: this.language,
            compact: this.metrics.isCompactGridCard || rowCols >= 3,
            coverHeight: this.metrics.homeCoverHeight,
            isLoading: this.loadingSongId === entry.id,
            isSelected: this.selectedSongId === entry.id,
            trackPrefix: 'libraryTrack',
            songId: entry.id,
            song: entry,
            languageStore: this.languageStore,
            onSelect: () => {
              this.searchController.endEditing();
              this.onSelectSong(entry);
            },
            onToggleFavorite: () => this.onToggleFavorite(entry.id),
            onRequestPreview: (songId: string) => this.onRequestPreview(songId)
          })
        }
        .layoutWeight(1)
      }, (entry: UiSongItem) => `${entry.id}-${entry.isFavorite}-${entry.playCount}-${entry.preview !== undefined ? entry.preview.notes.length : 0}-${this.language}`)

      if (rowEntries.length < rowCols) {
        ForEach(
          Array.from({ length: rowCols - rowEntries.length }, (_v: Object, idx: number) => idx),
          (idx: number) => {
            Column().layoutWeight(1)
          },
          (idx: number) => `pad-${idx}`
        )
      }
    }
    .width('100%')
    .alignItems(VerticalAlign.Top)
  }

  build() {
    Column({ space: 0 }) {
      // Sticky top header & search field
      Column({ space: this.metrics.isCompactHeight ? 6 : 8 }) {
        this.headerSection()

        SongSearchField({
          isDarkMode: this.isDarkMode,
          language: this.language,
          confirmedQuery: this.filter().searchQuery,
          placeholderKey: 'ui.home.searchPlaceholder',
          fieldId: 'home.searchField',
          compact: this.metrics.isCompactHeight,
          languageStore: this.languageStore,
          controller: this.searchController,
          onQueryCommit: (query: string) => {
            this.onSearchQueryChange(query);
          }
        })
      }
      .width('100%')
      .constraintSize({ maxWidth: this.metrics.homeMaxContentWidth ?? 9999 })
      .padding({
        left: this.metrics.safeAreaInsets.left + this.metrics.homeLeadingPadding,
        right: this.metrics.safeAreaInsets.right + this.metrics.homeTrailingPadding,
        top: this.metrics.safeAreaInsets.top + this.metrics.homeTopPadding,
        bottom: this.metrics.isCompactHeight ? 6 : 8
      })

      // Virtualized scrollable library (List + LazyForEach prevents eager 1,002-Canvas OOM/freeze)
      List({ space: this.metrics.isCompactHeight ? 8 : 10 }) {
        LazyForEach(this.feedSource, (item: HomeFeedItem) => {
          ListItem() {
            if (item.kind === 'categories') {
              this.categoryPillsRow()
            } else if (item.kind === 'filters') {
              this.filterControlsSection()
            } else if (item.kind === 'errorBanner') {
              this.bannerRow(this.errorBanner, true)
            } else if (item.kind === 'statusBanner') {
              this.bannerRow(this.statusBanner, false)
            } else if (item.kind === 'favorites') {
              this.favoritesCarouselSection()
            } else if (item.kind === 'importedHeader') {
              Row({ space: 6 }) {
                UiIcon({ iconName: 'midi', iconSize: 13, iconColor: this.theme().leftHand })
                Text(this.languageStore.text(this.language, 'ui.home.importedSectionTitle'))
                  .fontSize(16)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().textPrimary)
                Text(`${this.importedEntries().length}`)
                  .fontSize(11)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().leftHand)
                  .padding({ left: 6, right: 6, top: 1.5, bottom: 1.5 })
                  .backgroundColor(this.theme().leftHandSoft)
                  .borderRadius(999)
              }
              .width('100%')
            } else if (item.kind === 'importedRow' && item.importedEntry !== undefined) {
              Row({ space: 10 }) {
                Column({ space: 2 }) {
                  Text(item.importedEntry.title)
                    .fontSize(14)
                    .fontWeight(FontWeight.Bold)
                    .fontColor(this.theme().textPrimary)
                    .maxLines(1)
                    .textOverflow({ overflow: TextOverflow.Ellipsis })
                  Text(`${item.importedEntry.keySignatureLabel} · ${Math.round(item.importedEntry.bpm)} BPM`)
                    .fontSize(11.5)
                    .fontColor(this.theme().textMuted)
                }
                .alignItems(HorizontalAlign.Start)
                .layoutWeight(1)
                .onClick(() => {
                  if (item.importedEntry !== undefined) {
                    this.searchController.endEditing();
                    this.onSelectSong(item.importedEntry);
                  }
                })

                Button({ type: ButtonType.Normal }) {
                  UiIcon({ iconName: 'trash', iconSize: 14, iconColor: this.theme().rose })
                }
                .width(34)
                .height(34)
                .padding(0)
                .backgroundColor(this.theme().surfaceHover)
                .borderRadius(9)
                .id(`home.deleteImported.${item.importedEntry.id}`)
                .onClick(() => {
                  if (item.importedEntry !== undefined) {
                    this.onDeleteImportedMidi(item.importedEntry.id);
                  }
                })
              }
              .width('100%')
              .padding({ left: 12, right: 10, top: 9, bottom: 9 })
              .backgroundColor(this.theme().cardBackground)
              .border({ width: 0.8, color: this.theme().borderHairline, radius: 12 })
            } else if (item.kind === 'crossCategory') {
              Row({ space: 6 }) {
                UiIcon({ iconName: 'search', iconSize: 12, iconColor: this.theme().goldBright })
                Text(
                  this.filter().crossCategoryCount > 0
                    ? this.languageStore.text(
                      this.language,
                      'ui.home.crossCategoryBanner',
                      makeSingleArgMap('count', `${this.filter().crossCategoryCount}`)
                    )
                    : this.languageStore.text(this.language, 'native.crossCategorySearch')
                )
                  .fontSize(11.5)
                  .fontColor(this.theme().textSecondary)
                  .layoutWeight(1)
              }
              .width('100%')
              .padding({ left: 10, right: 10, top: 7, bottom: 7 })
              .backgroundColor(this.theme().surface)
              .border({ width: 0.8, color: this.theme().borderGold, radius: 10 })
            } else if (item.kind === 'loading') {
              Column({ space: 10 }) {
                LoadingProgress()
                  .width(28)
                  .height(28)
                  .color(this.theme().goldBright)
                Text(this.languageStore.text(this.language, 'ui.home.loading'))
                  .fontSize(13.5)
                  .fontColor(this.theme().textSecondary)
              }
              .width('100%')
              .padding({ top: 56, bottom: 56 })
              .alignItems(HorizontalAlign.Center)
              .id('home.loadingState')
            } else if (item.kind === 'empty') {
              Column({ space: 10 }) {
                Text(this.languageStore.text(this.language, 'ui.home.noMatches'))
                  .fontSize(14)
                  .fontColor(this.theme().textSecondary)
                Button({ type: ButtonType.Normal }) {
                  Text(this.languageStore.text(this.language, 'ui.home.clearFiltersShowAll'))
                    .fontSize(12.5)
                    .fontWeight(FontWeight.Bold)
                    .fontColor('#0A0C12')
                }
                .height(34)
                .padding({ left: 16, right: 16 })
                .backgroundColor(SELECTION_GRADIENT_START)
                .borderRadius(999)
                .onClick(() => this.onResetFilters())
              }
              .width('100%')
              .padding({ top: 48, bottom: 48 })
              .alignItems(HorizontalAlign.Center)
            } else if (item.kind === 'sectionHeader') {
              Row({ space: 7 }) {
                Text(item.sectionTitle ?? '')
                  .fontSize(this.metrics.isCompactGridCard ? 16 : 17.5)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().textPrimary)
                  .maxLines(1)
                Text(`${item.sectionCount ?? 0}`)
                  .fontSize(11)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(this.theme().gold)
                  .padding({ left: 6.5, right: 6.5, top: 1.5, bottom: 1.5 })
                  .backgroundColor(this.theme().goldSoft)
                  .borderRadius(999)
              }
              .width('100%')
              .padding({ top: 4 })
              .alignItems(VerticalAlign.Center)
            } else if (item.kind === 'cardRow' && item.entries !== undefined) {
              this.responsiveCardRow(item.entries, this.columnCount())
            }
          }
          .width('100%')
          .constraintSize({ maxWidth: this.metrics.homeMaxContentWidth ?? 9999 })
          .padding({
            left: this.metrics.safeAreaInsets.left + this.metrics.homeLeadingPadding,
            right: this.metrics.safeAreaInsets.right + this.metrics.homeTrailingPadding
          })
        }, (item: HomeFeedItem) => item.key)
      }
      .cachedCount(4)
      .layoutWeight(1)
      .width('100%')
      .alignListItem(ListItemAlign.Center)
      .contentStartOffset(2)
      .contentEndOffset(this.metrics.safeAreaInsets.bottom + 28)
      .scrollBar(BarState.Off)
      .edgeEffect(EdgeEffect.Spring)
      .id('home.scrollView')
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
    .width('100%')
    .height('100%')
    .alignItems(HorizontalAlign.Center)
    .linearGradient({
      direction: GradientDirection.Bottom,
      colors: [
        [this.theme().pageGradientTop, 0.0],
        [this.theme().pageGradientMiddle, 0.5],
        [this.theme().pageGradientBottom, 1.0]
      ]
    })
    .id('homeView')
  }
}
