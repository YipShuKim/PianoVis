import { AdaptiveLayoutMetrics } from '../app/AdaptiveLayoutMetrics';
import { AppLanguage, AppLanguageStore } from '../app/AppLanguage';
import { resolvePianoTheme } from '../app/Theme';
import { ComposerSongsView } from './ComposerSongsView';
import { FavoritesView } from './FavoritesView';
import { HomeView } from './HomeView';
import { LibraryManagerSheet } from './LibraryManagerSheet';
import { PlaylistSheet } from './PlaylistSheet';
import { SettingsSheet } from './SettingsSheet';
import { SongInfoSheet } from './SongInfoSheet';
import {
  PianoVisUiCallbacks,
  PianoVisUiState,
  UiActiveSheet,
  UiCameraPreset,
  UiDifficultyFilter,
  UiFrameRateMode,
  UiGroupMode,
  UiHandMode,
  UiKeyFilter,
  UiKeyLabelMode,
  UiLibraryImportMode,
  UiNoteBadgeMode,
  UiPlayOrderMode,
  UiSettingsPreset,
  UiSolfegeSystem,
  UiSongCategory,
  UiSongItem,
  UiSortMode,
  UiViewMode,
  UiVocalMode,
  createEmptyPianoVisUiState
} from './UiContracts';
import { VisualizerView } from './VisualizerView';

export * from './UiContracts';
export { LanguageMenu } from './LanguageMenu';
export { SongSearchField, SongSearchController } from './SongSearchField';
export { SongCardView, PianoRollCoverCanvas } from './SongCardView';
export { HomeView } from './HomeView';
export { FavoritesView } from './FavoritesView';
export { ComposerSongsView } from './ComposerSongsView';
export { PedalLyreView } from './PedalLyreView';
export { SolfegeRibbonView } from './SolfegeRibbonView';
export { ControlBarView } from './ControlBarView';
export { VisualizerView } from './VisualizerView';
export { SongInfoSheet } from './SongInfoSheet';
export { PlaylistSheet } from './PlaylistSheet';
export { SettingsSheet } from './SettingsSheet';
export { LibraryManagerSheet } from './LibraryManagerSheet';

export { LazyListDataSource } from './LazyListDataSource';

@Component
export struct PianoVisRoot {
  @Link state: PianoVisUiState;
  callbacks: PianoVisUiCallbacks = {};
  @Prop metrics: AdaptiveLayoutMetrics = new AdaptiveLayoutMetrics(390, 844);
  languageStore: AppLanguageStore = new AppLanguageStore();

  private computeHomeFeedKey(): string {
    const f = this.state.filter;
    let firstId = '';
    let sectionTotal = 0;
    let previewSum = 0;
    for (let i = 0; i < this.state.homeSections.length; i++) {
      const entries = this.state.homeSections[i].entries;
      sectionTotal += entries.length;
      if (firstId.length === 0 && entries.length > 0) {
        firstId = entries[0].id;
      }
      // Count loaded previews cheaply across visible/early cards + total count
      const limit = Math.min(entries.length, 40);
      for (let j = 0; j < limit; j++) {
        const preview = entries[j].preview;
        if (preview !== undefined && preview.notes.length > 0) {
          previewSum += preview.notes.length;
        }
      }
    }
    return `${this.state.language}|${this.state.isDarkMode ? 1 : 0}|${this.state.isCatalogLoaded ? 1 : 0}|${this.state.previewRevision ?? 0}|${this.state.homeSections.length}|${sectionTotal}|${firstId}|${previewSum}|${this.state.favoriteEntries.length}|${this.state.importedEntries.length}|${f.searchQuery}|${f.selectedCategory}|${f.selectedComposerKey}|${f.sortMode}|${f.groupMode}|${f.keyFilter}|${f.difficultyFilter}|${f.exactGrade}|${this.state.loadingSongId}|${this.state.currentSong?.id ?? ''}|${this.state.errorBanner}|${this.state.statusBanner}`;
  }

  private computeFavoritesFeedKey(): string {
    let previewSum = 0;
    const limit = Math.min(this.state.favoriteEntries.length, 40);
    for (let j = 0; j < limit; j++) {
      const preview = this.state.favoriteEntries[j].preview;
      if (preview !== undefined) {
        previewSum += preview.notes.length;
      }
    }
    return `${this.state.language}|${this.state.isDarkMode ? 1 : 0}|${this.state.previewRevision ?? 0}|${this.state.favoriteEntries.length}|${previewSum}|${this.state.loadingSongId}|${this.state.currentSong?.id ?? ''}`;
  }

  private computeComposerFeedKey(): string {
    let previewSum = 0;
    const limit = Math.min(this.state.composerEntries.length, 40);
    for (let j = 0; j < limit; j++) {
      const preview = this.state.composerEntries[j].preview;
      if (preview !== undefined) {
        previewSum += preview.notes.length;
      }
    }
    return `${this.state.language}|${this.state.isDarkMode ? 1 : 0}|${this.state.previewRevision ?? 0}|${this.state.composerName}|${this.state.composerEntries.length}|${previewSum}|${this.state.loadingSongId}|${this.state.currentSong?.id ?? ''}`;
  }

  @BuilderParam stage3dBuilder: () => void = this.defaultEmptyBuilder;
  @BuilderParam sheetMusicBuilder: () => void = this.defaultEmptyBuilder;

  @Builder
  private defaultEmptyBuilder() {
  }

  @Builder
  private renderStage3d() {
    this.stage3dBuilder()
  }

  @Builder
  private renderSheetMusic() {
    this.sheetMusicBuilder()
  }

  private cycleVocalMode(): void {
    const cur = this.state.settings.vocalMode;
    const next: UiVocalMode = cur === 'off' ? 'fixed' : (cur === 'fixed' ? 'movable' : 'off');
    if (this.callbacks.onChangeVocalMode !== undefined) {
      this.callbacks.onChangeVocalMode(next);
    }
  }

  private closeSheet(): void {
    if (this.callbacks.onOpenSheet !== undefined) {
      this.callbacks.onOpenSheet('none');
    }
  }

  private openSheet(sheet: UiActiveSheet): void {
    if (this.callbacks.onOpenSheet !== undefined) {
      this.callbacks.onOpenSheet(sheet);
    }
  }

  @Builder
  private activeSheetOverlay() {
    Column()
      .width('100%')
      .height('100%')
      .backgroundColor('#8C000000')
      .onClick(() => this.closeSheet())

    Stack({ alignContent: Alignment.Bottom }) {
      // Sheet container sized cleanly for phones, foldables, and tablets
      Column() {
        if (this.state.activeSheet === 'songInfo') {
          SongInfoSheet({
            isDarkMode: this.state.isDarkMode,
            language: this.state.language,
            composerSongCount: this.state.composerEntries.length,
            languageStore: this.languageStore,
            song: this.state.currentSong,
            onDismiss: () => this.closeSheet(),
            onToggleFavorite: () => {
              if (this.state.currentSong !== undefined && this.callbacks.onToggleFavorite !== undefined) {
                this.callbacks.onToggleFavorite(this.state.currentSong.id);
              }
            },
            onOpenComposerSongs: (song: UiSongItem) => {
              this.closeSheet();
              if (this.callbacks.onOpenComposer !== undefined) {
                this.callbacks.onOpenComposer(song);
              } else if (this.callbacks.onNavigate !== undefined) {
                this.callbacks.onNavigate('composer');
              }
            }
          })
        } else if (this.state.activeSheet === 'playlist') {
          PlaylistSheet({
            isDarkMode: this.state.isDarkMode,
            language: this.state.language,
            languageStore: this.languageStore,
            playlist: this.state.playlist,
            onDismiss: () => this.closeSheet(),
            onSetPlayOrderMode: (mode: UiPlayOrderMode) => {
              if (this.callbacks.onSetPlayOrderMode !== undefined) {
                this.callbacks.onSetPlayOrderMode(mode);
              }
            },
            onReshuffle: () => {
              if (this.callbacks.onReshufflePlaylist !== undefined) {
                this.callbacks.onReshufflePlaylist();
              }
            },
            onSelectTrack: (song: UiSongItem) => {
              this.closeSheet();
              if (this.callbacks.onSelectSong !== undefined) {
                this.callbacks.onSelectSong(song, 'visualizer', this.state.playlist.entries);
              }
            },
            onSkipNext: () => {
              this.closeSheet();
              if (this.callbacks.onNextTrack !== undefined) {
                this.callbacks.onNextTrack();
              }
            }
          })
        } else if (this.state.activeSheet === 'settings') {
          SettingsSheet({
            isDarkMode: this.state.isDarkMode,
            language: this.state.language,
            appVersion: this.state.appVersion,
            cameraAdjusted: this.state.playback.cameraAdjusted,
            samplesLoaded: this.state.playback.samplesLoaded,
            samplesTotal: this.state.playback.samplesTotal,
            dynamicSongCount: this.state.totalCatalogCount,
            languageStore: this.languageStore,
            settings: this.state.settings,
            libraryInfo: this.state.libraryInfo,
            onDismiss: () => this.closeSheet(),
            onChangeLanguage: (lang: AppLanguage) => {
              if (this.callbacks.onChangeLanguage !== undefined) {
                this.callbacks.onChangeLanguage(lang);
              }
            },
            onApplyPreset: (preset: UiSettingsPreset) => {
              if (this.callbacks.onApplyPreset !== undefined) {
                this.callbacks.onApplyPreset(preset);
              }
            },
            onResetDefaults: () => {
              if (this.callbacks.onResetSettingsDefaults !== undefined) {
                this.callbacks.onResetSettingsDefaults();
              }
            },
            onChangeCameraPreset: (preset: UiCameraPreset) => {
              if (this.callbacks.onChangeCameraPreset !== undefined) {
                this.callbacks.onChangeCameraPreset(preset);
              }
            },
            onResetCamera: () => {
              if (this.callbacks.onResetCamera !== undefined) {
                this.callbacks.onResetCamera();
              }
            },
            onChangeShowHands: (v: boolean) => {
              if (this.callbacks.onChangeShowHands !== undefined) {
                this.callbacks.onChangeShowHands(v);
              }
            },
            onChangeShowPedal: (v: boolean) => {
              if (this.callbacks.onChangeShowPedal !== undefined) {
                this.callbacks.onChangeShowPedal(v);
              }
            },
            onChangeShowDynamics: (v: boolean) => {
              if (this.callbacks.onChangeShowDynamics !== undefined) {
                this.callbacks.onChangeShowDynamics(v);
              }
            },
            onChangeFallSpeed: (speed: number) => {
              if (this.callbacks.onChangeFallSpeed !== undefined) {
                this.callbacks.onChangeFallSpeed(speed);
              }
            },
            onChangeNoteBadgeMode: (mode: UiNoteBadgeMode) => {
              if (this.callbacks.onChangeNoteBadgeMode !== undefined) {
                this.callbacks.onChangeNoteBadgeMode(mode);
              }
            },
            onChangeKeyLabelMode: (mode: UiKeyLabelMode) => {
              if (this.callbacks.onChangeKeyLabelMode !== undefined) {
                this.callbacks.onChangeKeyLabelMode(mode);
              }
            },
            onChangeFrameRateMode: (mode: UiFrameRateMode) => {
              if (this.callbacks.onChangeFrameRateMode !== undefined) {
                this.callbacks.onChangeFrameRateMode(mode);
              }
            },
            onChangeShowLyricsBar: (v: boolean) => {
              if (this.callbacks.onChangeShowLyricsBar !== undefined) {
                this.callbacks.onChangeShowLyricsBar(v);
              }
            },
            onChangeSolfegeSystem: (sys: UiSolfegeSystem) => {
              if (this.callbacks.onChangeSolfegeSystem !== undefined) {
                this.callbacks.onChangeSolfegeSystem(sys);
              }
            },
            onChangeVocalMode: (mode: UiVocalMode) => {
              if (this.callbacks.onChangeVocalMode !== undefined) {
                this.callbacks.onChangeVocalMode(mode);
              }
            },
            onChangeVocalVolume: (vol: number) => {
              if (this.callbacks.onChangeVocalVolume !== undefined) {
                this.callbacks.onChangeVocalVolume(vol);
              }
            },
            onChangeMasterVolume: (vol: number) => {
              if (this.callbacks.onChangeMasterVolume !== undefined) {
                this.callbacks.onChangeMasterVolume(vol);
              }
            },
            onChangeMetronome: (v: boolean) => {
              if (this.callbacks.onChangeMetronome !== undefined) {
                this.callbacks.onChangeMetronome(v);
              }
            },
            onOpenLibraryManager: () => this.openSheet('libraryManager')
          })
        } else if (this.state.activeSheet === 'libraryManager') {
          LibraryManagerSheet({
            isDarkMode: this.state.isDarkMode,
            language: this.state.language,
            isBusy: this.state.isBusy,
            errorBanner: this.state.errorBanner,
            statusBanner: this.state.statusBanner,
            fallbackSongCount: this.state.totalCatalogCount,
            languageStore: this.languageStore,
            libraryInfo: this.state.libraryInfo,
            categories: this.state.categories,
            importedEntries: this.state.importedEntries,
            onDismiss: () => this.closeSheet(),
            onDismissBanner: (isError: boolean) => {
              if (this.callbacks.onDismissBanner !== undefined) {
                this.callbacks.onDismissBanner(isError);
              }
            },
            onImportLibrary: (mode: UiLibraryImportMode) => {
              if (this.callbacks.onImportLibrary !== undefined) {
                this.callbacks.onImportLibrary(mode);
              }
            },
            onExportLibrary: () => {
              if (this.callbacks.onExportLibrary !== undefined) {
                this.callbacks.onExportLibrary();
              }
            },
            onImportMidi: () => {
              if (this.callbacks.onImportMidi !== undefined) {
                this.callbacks.onImportMidi();
              }
            },
            onDeleteImportedMidi: (songId: string) => {
              if (this.callbacks.onDeleteImportedMidi !== undefined) {
                this.callbacks.onDeleteImportedMidi(songId);
              }
            },
            onResetToBuiltIn: () => {
              if (this.callbacks.onResetToBuiltInLibrary !== undefined) {
                this.callbacks.onResetToBuiltInLibrary();
              }
            }
          })
        }
      }
      // [1] Center within the usable rectangle, including asymmetric landscape cutouts.
      .width(this.metrics.isWide ? '72%' : '100%')
      .constraintSize({ maxWidth: 680 })
      .height(this.metrics.isCompactHeight ? '94%' : '88%')
      .backgroundColor(resolvePianoTheme(this.state.isDarkMode).background)
      .borderRadius({ topLeft: 20, topRight: 20 })
      .clip(true)
      .padding({ bottom: this.metrics.safeAreaInsets.bottom })
      .shadow({ radius: 24, color: '#80000000', offsetX: 0, offsetY: -6 })
    }
    .width('100%')
    .height('100%')
    .padding({
      top: this.metrics.safeAreaInsets.top,
      left: this.metrics.safeAreaInsets.left,
      right: this.metrics.safeAreaInsets.right
    })
  }

  build() {
    Stack({ alignContent: Alignment.TopStart }) {
      // Zero-size focus sink used by SongSearchController.endEditing() on scroll
      Row()
        .width(0)
        .height(0)
        .focusable(true)
        .id('pianoVisRootFocusSink')

      if (this.state.route === 'home') {
        HomeView({
          state: $state,
          isDarkMode: this.state.isDarkMode,
          language: this.state.language,
          loadingSongId: this.state.loadingSongId,
          selectedSongId: this.state.currentSong?.id ?? '',
          isCatalogLoaded: this.state.isCatalogLoaded ?? true,
          errorBanner: this.state.errorBanner,
          statusBanner: this.state.statusBanner,
          totalCatalogCount: this.state.totalCatalogCount,
          shownCatalogCount: this.state.shownCatalogCount,
          feedKey: this.computeHomeFeedKey(),
          metrics: this.metrics,
          languageStore: this.languageStore,
          onToggleTheme: () => {
            if (this.callbacks.onToggleTheme !== undefined) {
              this.callbacks.onToggleTheme();
            }
          },
          onChangeLanguage: (lang: AppLanguage) => {
            if (this.callbacks.onChangeLanguage !== undefined) {
              this.callbacks.onChangeLanguage(lang);
            }
          },
          onOpenLibraryManager: () => this.openSheet('libraryManager'),
          onOpenAllFavorites: () => {
            if (this.callbacks.onNavigate !== undefined) {
              this.callbacks.onNavigate('favorites');
            }
          },
          onSearchQueryChange: (q: string) => {
            if (this.callbacks.onSearchQueryChange !== undefined) {
              this.callbacks.onSearchQueryChange(q);
            }
          },
          onSelectCategory: (cat: 'all' | UiSongCategory) => {
            if (this.callbacks.onSelectCategory !== undefined) {
              this.callbacks.onSelectCategory(cat);
            }
          },
          onSelectComposerKey: (k: string) => {
            if (this.callbacks.onSelectComposerKey !== undefined) {
              this.callbacks.onSelectComposerKey(k);
            }
          },
          onChangeSortMode: (m: UiSortMode) => {
            if (this.callbacks.onChangeSortMode !== undefined) {
              this.callbacks.onChangeSortMode(m);
            }
          },
          onChangeGroupMode: (m: UiGroupMode) => {
            if (this.callbacks.onChangeGroupMode !== undefined) {
              this.callbacks.onChangeGroupMode(m);
            }
          },
          onChangeKeyFilter: (f: UiKeyFilter) => {
            if (this.callbacks.onChangeKeyFilter !== undefined) {
              this.callbacks.onChangeKeyFilter(f);
            }
          },
          onChangeDifficultyFilter: (f: UiDifficultyFilter, exact: number) => {
            if (this.callbacks.onChangeDifficultyFilter !== undefined) {
              this.callbacks.onChangeDifficultyFilter(f, exact);
            }
          },
          onResetFilters: () => {
            if (this.callbacks.onResetFilters !== undefined) {
              this.callbacks.onResetFilters();
            }
          },
          onSelectSong: (song: UiSongItem) => {
            if (this.callbacks.onSelectSong !== undefined) {
              this.callbacks.onSelectSong(song, 'home');
            }
          },
          onToggleFavorite: (songId: string) => {
            if (this.callbacks.onToggleFavorite !== undefined) {
              this.callbacks.onToggleFavorite(songId);
            }
          },
          onDeleteImportedMidi: (songId: string) => {
            if (this.callbacks.onDeleteImportedMidi !== undefined) {
              this.callbacks.onDeleteImportedMidi(songId);
            }
          },
          onDismissBanner: (isError: boolean) => {
            if (this.callbacks.onDismissBanner !== undefined) {
              this.callbacks.onDismissBanner(isError);
            }
          },
          onRequestPreview: (songId: string) => {
            if (this.callbacks.onRequestPreview !== undefined) {
              this.callbacks.onRequestPreview(songId);
            }
          }
        })
      } else if (this.state.route === 'favorites') {
        FavoritesView({
          state: $state,
          isDarkMode: this.state.isDarkMode,
          language: this.state.language,
          loadingSongId: this.state.loadingSongId,
          selectedSongId: this.state.currentSong?.id ?? '',
          feedKey: this.computeFavoritesFeedKey(),
          metrics: this.metrics,
          languageStore: this.languageStore,
          onBack: () => {
            if (this.callbacks.onNavigate !== undefined) {
              this.callbacks.onNavigate('home');
            }
          },
          onSelectSong: (song: UiSongItem, filtered: UiSongItem[]) => {
            if (this.callbacks.onSelectSong !== undefined) {
              this.callbacks.onSelectSong(song, 'favorites', filtered);
            }
          },
          onToggleFavorite: (songId: string) => {
            if (this.callbacks.onToggleFavorite !== undefined) {
              this.callbacks.onToggleFavorite(songId);
            }
          },
          onRequestPreview: (songId: string) => {
            if (this.callbacks.onRequestPreview !== undefined) {
              this.callbacks.onRequestPreview(songId);
            }
          }
        })
      } else if (this.state.route === 'composer') {
        ComposerSongsView({
          state: $state,
          isDarkMode: this.state.isDarkMode,
          language: this.state.language,
          composerName: this.state.composerName,
          loadingSongId: this.state.loadingSongId,
          isPlaying: this.state.playback.isPlaying,
          feedKey: this.computeComposerFeedKey(),
          currentSong: this.state.currentSong,
          metrics: this.metrics,
          languageStore: this.languageStore,
          onBack: () => {
            if (this.callbacks.onNavigate !== undefined) {
              this.callbacks.onNavigate(this.state.currentSong !== undefined ? 'visualizer' : 'home');
            }
          },
          onSelectSong: (song: UiSongItem, filtered: UiSongItem[]) => {
            if (this.callbacks.onSelectSong !== undefined) {
              this.callbacks.onSelectSong(song, 'composer', filtered);
            }
          },
          onToggleFavorite: (songId: string) => {
            if (this.callbacks.onToggleFavorite !== undefined) {
              this.callbacks.onToggleFavorite(songId);
            }
          },
          onTogglePlay: () => {
            if (this.callbacks.onTogglePlay !== undefined) {
              this.callbacks.onTogglePlay();
            }
          },
          onReturnToPlayer: () => {
            if (this.callbacks.onNavigate !== undefined) {
              this.callbacks.onNavigate('visualizer');
            }
          },
          onNextTrack: () => {
            if (this.callbacks.onNextTrack !== undefined) {
              this.callbacks.onNextTrack();
            }
          },
          onRequestPreview: (songId: string) => {
            if (this.callbacks.onRequestPreview !== undefined) {
              this.callbacks.onRequestPreview(songId);
            }
          }
        })
      } else {
        VisualizerView({
          isDarkMode: this.state.isDarkMode,
          language: this.state.language,
          metrics: this.metrics,
          languageStore: this.languageStore,
          song: this.state.currentSong,
          playback: this.state.playback,
          settings: this.state.settings,
          playlist: this.state.playlist,
          stage3dBuilder: () => {
            this.renderStage3d()
          },
          sheetMusicBuilder: () => {
            this.renderSheetMusic()
          },
          onBack: () => {
            if (this.callbacks.onNavigate !== undefined) {
              this.callbacks.onNavigate('home');
            }
          },
          onToggleTheme: () => {
            if (this.callbacks.onToggleTheme !== undefined) {
              this.callbacks.onToggleTheme();
            }
          },
          onChangeLanguage: (lang: AppLanguage) => {
            if (this.callbacks.onChangeLanguage !== undefined) {
              this.callbacks.onChangeLanguage(lang);
            }
          },
          onOpenSongInfo: () => this.openSheet('songInfo'),
          onOpenSettings: () => this.openSheet('settings'),
          onOpenPlaylist: () => this.openSheet('playlist'),
          onChangeViewMode: (mode: UiViewMode) => {
            if (this.callbacks.onChangeViewMode !== undefined) {
              this.callbacks.onChangeViewMode(mode);
            }
          },
          onChangeSolfegeSystem: (sys: UiSolfegeSystem) => {
            if (this.callbacks.onChangeSolfegeSystem !== undefined) {
              this.callbacks.onChangeSolfegeSystem(sys);
            }
          },
          onChangeShowLyricsBar: (visible: boolean) => {
            if (this.callbacks.onChangeShowLyricsBar !== undefined) {
              this.callbacks.onChangeShowLyricsBar(visible);
            }
          },
          onResetCamera: () => {
            if (this.callbacks.onResetCamera !== undefined) {
              this.callbacks.onResetCamera();
            }
          },
          onTogglePlay: () => {
            if (this.callbacks.onTogglePlay !== undefined) {
              this.callbacks.onTogglePlay();
            }
          },
          onRestart: () => {
            if (this.callbacks.onRestart !== undefined) {
              this.callbacks.onRestart();
            }
          },
          onSeekBeat: (beat: number) => {
            if (this.callbacks.onSeekBeat !== undefined) {
              this.callbacks.onSeekBeat(beat);
            }
          },
          onToggleLoop: () => {
            if (this.callbacks.onTogglePracticeLoop !== undefined) {
              this.callbacks.onTogglePracticeLoop();
            }
          },
          onToggleFavorite: () => {
            if (this.state.currentSong !== undefined && this.callbacks.onToggleFavorite !== undefined) {
              this.callbacks.onToggleFavorite(this.state.currentSong.id);
            }
          },
          onPrevTrack: () => {
            if (this.callbacks.onPrevTrack !== undefined) {
              this.callbacks.onPrevTrack();
            }
          },
          onNextTrack: () => {
            if (this.callbacks.onNextTrack !== undefined) {
              this.callbacks.onNextTrack();
            }
          },
          onCyclePlayOrderMode: () => {
            if (this.callbacks.onCyclePlayOrderMode !== undefined) {
              this.callbacks.onCyclePlayOrderMode();
            }
          },
          onManualPedalChange: (active: boolean) => {
            if (this.callbacks.onManualPedalChange !== undefined) {
              this.callbacks.onManualPedalChange(active);
            }
          },
          onChangeTempoScale: (scale: number) => {
            if (this.callbacks.onChangeTempoScale !== undefined) {
              this.callbacks.onChangeTempoScale(scale);
            }
          },
          onChangeMasterVolume: (vol: number) => {
            if (this.callbacks.onChangeMasterVolume !== undefined) {
              this.callbacks.onChangeMasterVolume(vol);
            }
          },
          onChangeHandMode: (mode: UiHandMode) => {
            if (this.callbacks.onChangeHandMode !== undefined) {
              this.callbacks.onChangeHandMode(mode);
            }
          },
          onChangeNoteBadgeMode: (mode: UiNoteBadgeMode) => {
            if (this.callbacks.onChangeNoteBadgeMode !== undefined) {
              this.callbacks.onChangeNoteBadgeMode(mode);
            }
          },
          onChangeMetronome: (enabled: boolean) => {
            if (this.callbacks.onChangeMetronome !== undefined) {
              this.callbacks.onChangeMetronome(enabled);
            }
          },
          onChangeVocalMode: () => this.cycleVocalMode(),
          onChangeCameraPreset: (preset: UiCameraPreset) => {
            if (this.callbacks.onChangeCameraPreset !== undefined) {
              this.callbacks.onChangeCameraPreset(preset);
            }
          }
        })
      }

      if (this.state.activeSheet !== 'none') {
        this.activeSheetOverlay()
      }
    }
    .width('100%')
    .height('100%')
    .id('pianoVisRoot')
  }
}
