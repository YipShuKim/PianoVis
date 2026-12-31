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
import { UiIcon, UiIconName } from './UiIcons';

type HomeFeedItemKind =
  | 'categories'
  | 'composerStrip'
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
}

@Component
struct HomeFilterChipView {
  @Prop isDarkMode: boolean = true;
  @Prop label: string = '';
  @Prop active: boolean = false;
  @Prop compact: boolean = false;
  @Prop leadingIcon: UiIconName = 'grid';
  @Prop showLeadingIcon: boolean = false;
  @Prop controlId: string = '';

  private theme(): PianoTheme {
    return resolvePianoTheme(this.isDarkMode);
  }

  build() {
    Row({ space: 3.5 }) {
      if (this.showLeadingIcon) {
        UiIcon({
          iconName: this.leadingIcon,
          iconSize: this.compact ? 10 : 11,
          iconColor: this.active ? this.theme().goldBright : this.theme().textMuted,
          strokeWidth: 1.9
        })
      }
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

  @State private showAllComposers: boolean = false;
  private searchController: SongSearchController = new SongSearchController();
  private feedSource: LazyListDataSource<HomeFeedItem> = new LazyListDataSource<HomeFeedItem>();

  aboutToAppear(): void {
    this.syncFeed();
  }

  private syncFeed(): void {
    const rows: HomeFeedItem[] = [];
    const f = this.filter();
    rows.push({
      key: `cats-${this.language}-${this.isDarkMode}-${f.selectedCategory}-${this.categories().length}`,
      kind: 'categories'
    });
    if (this.composerFacets().length > 0) {
      rows.push({
        key: `comps-${this.language}-${this.isDarkMode}-${f.selectedCategory}-${f.selectedComposerKey}-${this.showAllComposers}-${this.composerFacets().length}`,
        kind: 'composerStrip'
      });
    }
    rows.push({
      key: `flts-${this.language}-${this.isDarkMode}-${f.groupMode}-${f.sortMode}-${f.keyFilter}-${f.difficultyFilter}-${f.exactGrade}-${f.selectedComposerKey}`,
      kind: 'filters'
    });

    if (this.errorBanner.length > 0) {
      rows.push({ key: `err-${this.errorBanner}`, kind: 'errorBanner' });
    }
    if (this.statusBanner.length > 0) {
      rows.push({ key: `ok-${this.statusBanner}`, kind: 'statusBanner' });
    }
    if (f.searchQuery.length === 0) {
      rows.push({
        key: `favs-${this.language}-${this.isDarkMode}-${this.favoriteEntries().length}-${this.selectedSongId}`,
        kind: 'favorites'
      });
    }
    const cols = this.columnCount();
    if (this.importedEntries().length > 0) {
      rows.push({ key: `imp-hdr-${this.importedEntries().length}-${this.language}`, kind: 'importedHeader' });
      for (let i = 0; i < this.importedEntries().length; i += cols) {
        const slice = this.importedEntries().slice(i, i + cols);
        let sig = '';
        for (let j = 0; j < slice.length; j++) {
          const e = slice[j];
          sig += `|${e.id}:${e.isFavorite ? 1 : 0}:${this.selectedSongId === e.id ? 1 : 0}`;
        }
        rows.push({
          key: `imp-row-${i}-${cols}-${this.isDarkMode}-${this.language}${sig}`,
          kind: 'importedRow',
          entries: slice
        });
      }
    }
    if (f.isCrossCategoryFallback) {
      rows.push({ key: `cross-${f.crossCategoryCount}-${this.language}`, kind: 'crossCategory' });
    }

    if (!this.isCatalogLoaded) {
      rows.push({ key: `loading-${this.isDarkMode}-${this.language}`, kind: 'loading' });
    } else if (this.homeSections().length === 0) {
      rows.push({ key: `empty-${this.isDarkMode}-${this.language}`, kind: 'empty' });
    } else {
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

  private gradeFilterLabel(): string {
    const f = this.filter();
    if (f.exactGrade >= 1 && f.exactGrade <= 10) {
      return this.languageStore.text(
        this.language,
        'ui.home.gradeLabel',
        makeSingleArgMap('grade', `${f.exactGrade}`)
      );
    }
    return this.languageStore.text(this.language, 'ui.home.allGrades');
  }

  private isGradeFilterActive(): boolean {
    const f = this.filter();
    return f.difficultyFilter !== 'all' || (f.exactGrade >= 1 && f.exactGrade <= 10);
  }

  private allArtistFilterLabel(): string {
    return this.filter().selectedCategory === 'pop'
      ? this.languageStore.text(this.language, 'ui.home.allArtists')
      : this.languageStore.text(this.language, 'ui.home.allComposers');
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
        ['none', 'category', 'difficulty', 'key', 'artist'] as UiGroupMode[],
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
        labelInfo: !this.isGradeFilterActive() ? '✓' : ''
      })
        .selected(!this.isGradeFilterActive())
        .onClick(() => this.onChangeDifficultyFilter('all', 0))

      ForEach([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], (grade: number) => {
        MenuItem({
          content: this.languageStore.text(
            this.language,
            'ui.home.gradeLabel',
            makeSingleArgMap('grade', `${grade}`)
          ),
          labelInfo: this.filter().exactGrade === grade ? '✓' : ''
        })
          .selected(this.filter().exactGrade === grade)
          .onClick(() => this.onChangeDifficultyFilter('exact', grade))
      }, (grade: number) => `grade-${grade}`)
    }
    .backgroundColor(this.theme().backgroundElevated)
  }

  @Builder
  private composerMenu() {
    Menu() {
      MenuItem({
        content: this.allArtistFilterLabel(),
        labelInfo: this.filter().selectedComposerKey.length === 0 ? '✓' : ''
      })
        .selected(this.filter().selectedComposerKey.length === 0)
        .onClick(() => this.onSelectComposerKey(''))

      ForEach(this.composerFacets(), (facet: UiComposerFacet) => {
        MenuItem({
          content: `${facet.displayName} (${facet.count})`,
          labelInfo: this.filter().selectedComposerKey === facet.key ? '✓' : ''
        })
          .selected(this.filter().selectedComposerKey === facet.key)
          .onClick(() => this.onSelectComposerKey(facet.key))
      }, (facet: UiComposerFacet) => facet.key)
    }
    .backgroundColor(this.theme().backgroundElevated)
  }

  @Builder
  private brandMark(logoSize: number) {
    Image($r('app.media.icon'))
      .width(logoSize)
      .height(logoSize)
      .borderRadius(8)
      .clip(true)
      .objectFit(ImageFit.Cover)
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
            // [3] Leave room for the brand and actions on narrow phones.
            if (this.metrics.widthVp >= 400) {
              Text(this.languageStore.text(this.language, 'native.library'))
                .fontSize(11.5)
                .fontWeight(FontWeight.Bold)
                .fontColor(this.theme().goldBright)
                .maxLines(1)
            }
          }
        }
        .height(30)
        .padding({ left: this.metrics.widthVp >= 400 ? 10 : 8, right: this.metrics.widthVp >= 400 ? 10 : 8 })
        .backgroundColor(this.theme().surface)
        .border({ width: 0.8, color: this.theme().borderHairline, radius: 999 })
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
                .fontColor(
                  this.filter().selectedCategory === cat.id
                    ? '#C70A0C12'
                    : this.theme().textMuted
                )
                .maxLines(1)
            }
          }
          .height(30)
          .padding({ left: 10, right: 10 })
          .backgroundColor(Color.Transparent)
          .linearGradient(
            this.filter().selectedCategory === cat.id
              ? {
                direction: GradientDirection.Right,
                colors: [[SELECTION_GRADIENT_START, 0.0], [SELECTION_GRADIENT_END, 1.0]]
              }
              : {
                direction: GradientDirection.Right,
                colors: [[this.theme().surface, 0.0], [this.theme().surface, 1.0]]
              }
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
  private composerStripSection() {
    Row({ space: 6 }) {
      Scroll() {
        Row({ space: 6 }) {
          Button({ type: ButtonType.Normal }) {
            Text(this.allArtistFilterLabel())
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
      .align(Alignment.Start)
      .layoutWeight(1)

      if (this.composerFacets().length > 3) {
        Button({ type: ButtonType.Normal }) {
          UiIcon({
            iconName: 'filter',
            iconSize: 12,
            iconColor: this.filter().selectedComposerKey.length > 0 ? this.theme().goldBright : this.theme().textSecondary
          })
        }
        .width(26)
        .height(26)
        .padding(0)
        .backgroundColor(this.filter().selectedComposerKey.length > 0 ? this.theme().goldSoft : this.theme().surface)
        .border({
          width: 0.8,
          color: this.filter().selectedComposerKey.length > 0 ? this.theme().borderGold : this.theme().borderHairline,
          radius: 13
        })
        .bindMenu(this.composerMenu())
        .id('home.composer.menu')
      }
    }
    .width('100%')
    .alignItems(VerticalAlign.Center)
  }

  @Builder
  private filterControlsSection() {
    Stack({ alignContent: Alignment.End }) {
      Scroll() {
        Row({ space: this.metrics.widthVp < 460 ? 5 : 6 }) {
          // 1. Group menu (leading grid icon)
          Row() {
            HomeFilterChipView({
              isDarkMode: this.isDarkMode,
              label: this.groupModeLabel(this.filter().groupMode),
              active: this.filter().groupMode !== 'none',
              compact: this.metrics.widthVp < 460,
              leadingIcon: 'grid',
              showLeadingIcon: true,
              controlId: 'home.filter.group'
            })
          }
          .bindMenu(this.groupMenu())

          // 2. Sort menu (leading sortArrows icon)
          Row() {
            HomeFilterChipView({
              isDarkMode: this.isDarkMode,
              label: this.sortModeLabel(this.filter().sortMode),
              active: this.filter().sortMode !== 'popular',
              compact: this.metrics.widthVp < 460,
              leadingIcon: 'sortArrows',
              showLeadingIcon: true,
              controlId: 'home.filter.sort'
            })
          }
          .bindMenu(this.sortMenu())

          // 3. Key menu (leading musicNote icon)
          Row() {
            HomeFilterChipView({
              isDarkMode: this.isDarkMode,
              label: this.keyFilterLabel(this.filter().keyFilter),
              active: this.filter().keyFilter !== 'all',
              compact: this.metrics.widthVp < 460,
              leadingIcon: 'musicNote',
              showLeadingIcon: true,
              controlId: 'home.filter.key'
            })
          }
          .bindMenu(this.keyMenu())

          // 4. Grade 1-10 menu (leading bars icon)
          Row() {
            HomeFilterChipView({
              isDarkMode: this.isDarkMode,
              label: this.gradeFilterLabel(),
              active: this.isGradeFilterActive(),
              compact: this.metrics.widthVp < 460,
              leadingIcon: 'bars',
              showLeadingIcon: true,
              controlId: 'home.filter.difficulty'
            })
          }
          .bindMenu(this.difficultyMenu())

          // Circular 26x26 gold icon-only reset button matching iOS
          if (this.activeFilterBadgeCount() > 0 || this.filter().selectedComposerKey.length > 0) {
            Button({ type: ButtonType.Normal }) {
              UiIcon({
                iconName: 'restart',
                iconSize: 11.5,
                iconColor: this.theme().goldBright,
                strokeWidth: 2.2
              })
            }
            .width(26)
            .height(26)
            .padding(0)
            .backgroundColor(this.theme().goldSoft)
            .border({ width: 0.8, color: this.theme().borderGold, radius: 13 })
            .id('home.filter.reset')
            .accessibilityText(this.languageStore.text(this.language, 'ui.home.clearFiltersShort'))
            .onClick(() => {
              this.onResetFilters();
            })
          }
        }
        .padding({ right: 18 })
      }
      .scrollable(ScrollDirection.Horizontal)
      .scrollBar(BarState.Off)
      .align(Alignment.Start)
      .width('100%')

      // Right-edge fade mask matching iOS
      Row()
        .width(16)
        .height(28)
        .linearGradient({
          direction: GradientDirection.Right,
          colors: [
            [this.theme().isDark ? '#000A0C12' : '#00F4F1EA', 0.0],
            [this.theme().pageGradientTop, 1.0]
          ]
        })
        .hitTestBehavior(HitTestMode.None)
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
      // Glass card header with rose count badge (including 0) and always-tappable "View all >" matching iOS
      Row({ space: 7 }) {
        UiIcon({ iconName: 'heartFill', iconSize: 13, iconColor: this.theme().rose })
        Text(this.languageStore.text(this.language, 'ui.home.favorites'))
          .fontSize(15)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.theme().textPrimary)
        Text(`${this.favoriteEntries().length}`)
          .fontSize(11)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.theme().rose)
          .padding({ left: 6.5, right: 6.5, top: 1.5, bottom: 1.5 })
          .backgroundColor('#29FB7185')
          .border({ width: 0.7, color: '#59FB7185', radius: 999 })
        Blank()
        Row({ space: 2 }) {
          Text(this.languageStore.text(this.language, 'ui.home.viewAll'))
            .fontSize(12)
            .fontWeight(FontWeight.Medium)
            .fontColor(this.theme().goldBright)
          UiIcon({ iconName: 'chevronRight', iconSize: 12, iconColor: this.theme().goldBright })
        }
      }
      .width('100%')
      .padding({ left: 12, right: 10, top: 9, bottom: 9 })
      .backgroundColor(this.theme().surface)
      .border({ width: 0.8, color: this.theme().borderHairline, radius: 12 })
      .id('home.favorites.viewAll')
      .onClick(() => {
        this.searchController.endEditing();
        this.onOpenAllFavorites();
      })

      if (this.favoriteEntries().length === 0) {
        Text(this.languageStore.text(this.language, 'ui.home.favoritesEmpty'))
          .fontSize(12)
          .fontColor(this.theme().textMuted)
          .padding({ left: 12, right: 12, top: 10, bottom: 10 })
          .width('100%')
          .backgroundColor(this.theme().surface)
          .border({ width: 0.8, color: this.theme().borderHairline, radius: 12 })
      } else {
        Scroll() {
          Row({ space: 10 }) {
            ForEach(this.favoriteEntries(), (entry: UiSongItem) => {
              Column() {
                SongCardView({
                  isDarkMode: this.isDarkMode,
                  language: this.language,
                  compact: true,
                  coverHeight: 60,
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
              .width(184)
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
  private importedCardRow(rowEntries: UiSongItem[], rowCols: number) {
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
            trackPrefix: 'homeImported',
            songId: entry.id,
            song: entry,
            showDeleteButton: true,
            languageStore: this.languageStore,
            onSelect: () => {
              this.searchController.endEditing();
              this.onSelectSong(entry);
            },
            onToggleFavorite: () => this.onToggleFavorite(entry.id),
            onDelete: () => this.onDeleteImportedMidi(entry.id),
            onRequestPreview: (songId: string) => this.onRequestPreview(songId)
          })
        }
        .layoutWeight(1)
      }, (entry: UiSongItem) => `imp-${entry.id}-${entry.isFavorite}-${this.language}`)

      if (rowEntries.length < rowCols) {
        ForEach(
          Array.from({ length: rowCols - rowEntries.length }, (_v: Object, idx: number) => idx),
          (idx: number) => {
            Column().layoutWeight(1)
          },
          (idx: number) => `ipad-${idx}`
        )
      }
    }
    .width('100%')
    .alignItems(VerticalAlign.Top)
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
            } else if (item.kind === 'composerStrip') {
              this.composerStripSection()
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
                  .fontColor(this.theme().leftHandBright)
                  .padding({ left: 6, right: 6, top: 1.5, bottom: 1.5 })
                  .backgroundColor(this.theme().leftHandSoft)
                  .borderRadius(999)
              }
              .width('100%')
            } else if (item.kind === 'importedRow' && item.entries !== undefined) {
              this.importedCardRow(item.entries, this.columnCount())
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
                  .flexShrink(1)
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
      .contentEndOffset(28)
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
    .id('homeView')
  }
}
